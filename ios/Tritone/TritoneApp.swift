import AVFoundation
import SwiftUI
import UniformTypeIdentifiers
import WebKit

// The tuner itself is the web app one folder up (index.html, metronome.js, assets), bundled and run offline.
@main
struct TritoneApp: App {
    init() {
        // Measurement mode turns off iOS voice processing, which would bend the pitch;
        // defaultToSpeaker keeps reference tones from going to the quiet earpiece.
        try? AVAudioSession.sharedInstance().setCategory(
            .playAndRecord, mode: .measurement, options: [.defaultToSpeaker, .allowBluetoothA2DP])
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
