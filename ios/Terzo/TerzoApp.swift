import AVFoundation
import CoreHaptics
import SwiftUI
import UniformTypeIdentifiers
import WebKit

// The tuner itself is the web app one folder up (index.html, metronome.js, assets), bundled and run offline.
@main
struct TerzoApp: App {
    init() {
        // Measurement mode turns off iOS voice processing, which would bend the pitch;
        // defaultToSpeaker keeps reference tones from going to the quiet earpiece.
        try? AVAudioSession.sharedInstance().setCategory(
            .playAndRecord, mode: .measurement, options: [.defaultToSpeaker, .allowBluetoothA2DP])
        // iOS silences vibration while the microphone is open unless asked not to.
        try? AVAudioSession.sharedInstance().setAllowHapticsAndSystemSoundsDuringRecording(true)
    }

    var body: some Scene {
        WindowGroup {
            TunerView()
                .ignoresSafeArea() // the page pads itself with env(safe-area-inset-*)
                .onAppear { UIApplication.shared.isIdleTimerDisabled = true } // screen stays on while tuning
        }
    }
}

struct TunerView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        // An app scheme, unlike file://, counts as secure, which the microphone requires.
        config.setURLSchemeHandler(BundleFiles(), forURLScheme: "tritone")
        // The metronome's light and vibration, which a web page on iOS cannot reach by itself.
        let signals = BeatSignals()
        config.userContentController.add(signals, name: "terzo")
        config.userContentController.addUserScript(WKUserScript(
            source: "window.TerzoNative={torch:\(signals.hasTorch),haptic:\(signals.hasHaptics)}",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))

        let web = WKWebView(frame: .zero, configuration: config)
        web.uiDelegate = context.coordinator
        web.navigationDelegate = context.coordinator
        web.isOpaque = false
        web.backgroundColor = .systemBackground
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.load(URLRequest(url: URL(string: "tritone://app/index.html")!))
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate {
        private var saved: [ObjectIdentifier: URL] = [:]

        // iOS already asked for the microphone once; don't show a second web prompt.
        func webView(
            _ webView: WKWebView,
            requestMediaCapturePermissionFor origin: WKSecurityOrigin,
            initiatedByFrame frame: WKFrameInfo,
            type: WKMediaCaptureType,
            decisionHandler: @escaping (WKPermissionDecision) -> Void
        ) {
            decisionHandler(type == .microphone ? .grant : .deny)
        }

        // Saving a recording is a web download; hand the file to the share sheet.
        func webView(
            _ webView: WKWebView,
            decidePolicyFor action: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            decisionHandler(action.shouldPerformDownload ? .download : .allow)
        }

        func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
            download.delegate = self
        }

        func download(
            _ download: WKDownload,
            decideDestinationUsing response: URLResponse,
            suggestedFilename: String,
            completionHandler: @escaping (URL?) -> Void
        ) {
            // A fresh folder each time: a download fails if its file already exists.
            let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            do {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            } catch {
                return completionHandler(nil) // cancels, which reports through didFailWithError
            }
            let file = folder.appendingPathComponent(suggestedFilename)
            saved[ObjectIdentifier(download)] = file
            completionHandler(file)
        }

        func downloadDidFinish(_ download: WKDownload) {
            guard let file = saved.removeValue(forKey: ObjectIdentifier(download)), let web = download.webView else { return }
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = web // iPad needs an anchor
            sheet.popoverPresentationController?.sourceRect = CGRect(x: web.bounds.midX, y: web.bounds.maxY - 60, width: 1, height: 1)
            web.window?.rootViewController?.present(sheet, animated: true)
        }

        func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
            saved[ObjectIdentifier(download)] = nil
            let box = UIAlertController(title: "Couldn't save the recording", message: error.localizedDescription, preferredStyle: .alert)
            box.addAction(UIAlertAction(title: "OK", style: .default))
            download.webView?.window?.rootViewController?.present(box, animated: true)
        }
    }
}

/// Flashes the camera light and vibrates when the metronome asks: {light: ms}, or {vibrate: ms, wait: ms until the beat}.
/// {warm: 1} starts the vibration motor's engine early, so the first beat is not late.
final class BeatSignals: NSObject, WKScriptMessageHandler {
    private let camera = AVCaptureDevice.default(for: .video) // only its light is used, so no camera permission
    private let lightQueue = DispatchQueue(label: "terzo.light", qos: .userInteractive) // switching it can block
    private var engine: CHHapticEngine?

    var hasTorch: Bool { camera?.hasTorch ?? false }
    var hasHaptics: Bool { CHHapticEngine.capabilitiesForHardware().supportsHaptics }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let ask = message.body as? [String: Double] else { return }
        if let ms = ask["light"] { flash(min(ms, 200) / 1000) }
        if let ms = ask["vibrate"] { vibrate(min(ms, 300) / 1000, wait: min(ask["wait"] ?? 0, 500) / 1000) }
        if ask["warm"] != nil { _ = try? startEngine() }
    }

    private func flash(_ seconds: Double) {
        guard let camera, camera.hasTorch else { return }
        lightQueue.async { Self.light(camera, on: true) }
        lightQueue.asyncAfter(deadline: .now() + seconds) { Self.light(camera, on: false) }
    }

    private static func light(_ camera: AVCaptureDevice, on: Bool) {
        guard camera.isTorchAvailable || !on, (try? camera.lockForConfiguration()) != nil else { return }
        camera.torchMode = on ? .on : .off
        camera.unlockForConfiguration()
    }

    private func startEngine() throws -> CHHapticEngine {
        if let engine {
            try engine.start() // does nothing if it is running; iOS stops it in the background
            return engine
        }
        // Its own audio session: sharing the app's makes iOS interrupt the web page, and the metronome stops.
        let new = try CHHapticEngine()
        new.playsHapticsOnly = true
        new.isAutoShutdownEnabled = true
        try new.start()
        engine = new
        return new
    }

    private func vibrate(_ seconds: Double, wait: Double) {
        guard hasHaptics else { return }
        let beat = CACurrentMediaTime() + wait
        do {
            let engine = try startEngine()
            // A sharp knock marks the beat exactly; the buzz after it makes it strong enough to feel while playing.
            let full = CHHapticEventParameter(parameterID: .hapticIntensity, value: 1)
            let sharp = CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.5)
            let knock = CHHapticEvent(eventType: .hapticTransient, parameters: [full, sharp], relativeTime: 0)
            let buzz = CHHapticEvent(eventType: .hapticContinuous, parameters: [full, sharp], relativeTime: 0, duration: seconds)
            let player = try engine.makePlayer(with: CHHapticPattern(events: [knock, buzz], parameters: []))
            let left = beat - CACurrentMediaTime()
            try player.start(atTime: left > 0 ? engine.currentTime + left : CHHapticTimeImmediate)
        } catch {
            engine = nil // built again on the next beat
        }
    }
}

/// Serves tritone://app/<path> from the app bundle.
final class BundleFiles: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url,
              let data = try? Data(contentsOf: Bundle.main.bundleURL.appendingPathComponent(url.path)) else {
            return task.didFailWithError(URLError(.fileDoesNotExist))
        }
        let type = UTType(filenameExtension: url.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil, headerFields: [
            "Content-Type": type.hasPrefix("text/") ? type + "; charset=utf-8" : type,
            "Content-Length": String(data.count),
        ])!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
