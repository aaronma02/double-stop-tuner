# Reports

What each Claude changed, newest first. See [CLAUDE.md](CLAUDE.md) for how to add an entry.

## 2026-12-24 · aaronma02 · 0e7d76e
**Changed:** In Pythagorean tuning, a note whose centre moved to fit one double stop keeps that centre in the next one. In G+E then E+B (the opening of the Elgar cello concerto), the E stays 21.5 cents low and so the B is judged low too. New setting: Instrument (Violin, Viola, Cello; starts on Violin; hidden in Equal), which decides which notes count as open strings. Code: `index.html` (`readPair` now takes a memory from `newCtx()` and a time in ms; `readLive`, `liveRd`, `OPEN`, `S.inst`; `buildRHist` keeps each frame's reading in `f.rd`).
**Why:** Aaron pointed out that E+B put the E back on its usual centre, so a correctly low E read 21.5 cents flat. The cello's open strings were also missing, and its open A3 is a fingered note on violin and viola, so the tuner cannot tell by pitch alone.
**Tested:** 50 checks of `readPair` in Node, and the page in headless Chrome with synthetic tones: the Elgar chords live and in a recording, and thirds and sixths under A3 on Violin and Cello. Saved setting and layout at 320px wide. Not tested on a phone, in the iPhone app or with a real instrument.
**Open / watch out:** The anchor is the open string, then a note shared with a double stop in the last second, then the lower note. Double stops with no shared note still start from the lower note's usual centre. A carried centre is dropped if it would move the other note more than about a comma. Call `readPair` once per reading, in time order, because it updates its memory; `render` uses the stored result. Only two notes are read at a time, and one test still showed the E about 29 cents flat 0.7 s after a chord change, as before this change.

## 2026-12-24 · aaronma02 · 9ea2a95
**Changed:** New icon for the website and the iPhone app: a blue and a red wave crossing, solid colours, no gaps, on white. It replaces the pink and blue T. Files: `assets/icon-180.png` and `AppIcon.png` in `ios/Tritone/Assets.xcassets/AppIcon.appiconset/`.
**Why:** Aaron picked it from a set of drafts. It is based on a perfect fifth (three waves against two), with uneven heights, in the Paper white theme's blue `#1f4fd1` and red `#c4262e`.
**Tested:** The iPhone app builds, opens and shows the icon on the iPhone 18 Pro simulator's home screen. Not tested on a real iPhone.
**Open / watch out:** Anyone who already added the site to their home screen must delete it and add it again to get the new icon, and browsers may keep showing the old tab icon for a while.

## 2026-12-24 · aaronma02 · 0af5c60
**Changed:** The app is now called Terzo ("Terzo — Double Stop Tuner & Metronome" in full). Locking the phone on the tuner no longer leaves a media player on the lock screen; a playing metronome keeps its controls there. The page no longer pinch-zooms. "Add to Home Screen" uses the T icon. Code: `index.html` (title and icon tags, viewport, `touch-action` on `html`, `gesturestart`, a `visibilitychange` listener that suspends the audio context when nothing is meant to sound or record), `metronome.js` (new `lockPlayer`, used by `start` and `stop`), `assets/icon-180.png`, the display name and mic text in `ios/`, and the name in the docs.
**Why:** Aaron chose the name, after Tartini's *terzo suono*, the third tone of a pure double stop; an app called duoTune: Double Stop Tuner already exists. A playtester reported the lock screen player and the zoom, and Aaron the missing icon.
**Tested:** Safari in the iPhone 18 Pro simulator. The old page showed the player and zoomed; the new one did neither over two locks, and recording worked after unlocking. The metronome kept counting while locked. The icon and name showed in the Add to Home Screen preview (before the rename), and the iPhone app shows Terzo. Not tested on a real iPhone or on Android.
**Open / watch out:** Keep "Tritone" as the interval name, and in the code names and storage keys (`tritone-metro`, `tritone-theme`, the `tritone` database): changing the keys wipes saved settings. The logo set as lock screen artwork did not show in the simulator. A small speaker icon can still appear in the Dynamic Island while the tuner is open. Anyone who already added the site to their home screen must add it again to get the icon. The name has not been checked for trademarks.

## 2026-12-25 · mjayl0508 · 008401c
**Changed:** A metronome setting changed just before the page closes, reloads or goes to the background is now kept. Code: `metronome.js` (`saveNow`, `saveWaiting`, on `pagehide` and `visibilitychange`).
**Why:** `save()` waits 250 ms, so a change made just before leaving was lost.
**Tested:** Desktop Chromium: reloading, closing the tab and going to another page 0, 50, 150 and 300 ms after a change, three times each, plus a simulated switch to the background. Not tested on a phone or in the iPhone app.
**Open / watch out:** The one test run where all saved metronome settings were missing (see b20efc6) is still unexplained.

## 2026-12-25 · mjayl0508 · b20efc6
**Changed:** In stage mode the tempo no longer runs into the + button. It shrinks to fit the space, up to 1200, and − and + are narrower on phones (64px, was 88) so it stays large. Code: `index.html` (`.sgbpm`), `metronome.js` (`showTempo` sets `--d`, the number of digits).
**Why:** At 390px wide, 100 touched the + button and 1200 ran 62px past its edge.
**Tested:** Desktop Chromium at nine sizes, 320 to 1280px wide, upright and sideways, at 88, 100 and 1200 BPM: at least 11px clear on both sides. Not tested on a phone.
**Open / watch out:** Needs container query units (Safari 16 or later); an older browser shows the tempo at ordinary text size. Separate and older: a metronome change made less than about 250 ms before the page closes or reloads is lost, because `save()` waits. One UI test run also found no saved metronome settings after a reload; it did not happen again in 8 more runs, and the cause is not known.

## 2026-12-25 · mjayl0508 · fe168d8
**Changed:** In Paper white, the metronome's sounding beat is now blue instead of light grey: bars, subdivision squares, ring, the pendulum's downbeat and the downbeat screen flash, in stage mode too. The other presets look the same. Code: `index.html` (new `--now` colour, and a `greyfield` class set by the theme's `apply` when the panel colour is a grey), `metronome.js` (`flash`), `DESIGN.md`.
**Why:** The grey beat looked switched off once Paper white became the default (572647e).
**Tested:** Desktop Chromium at phone size: bars, ring, pendulum, stage mode and flash colour in Paper white, plus bars in Riso and OLED. Not tested on a phone.
**Open / watch out:** A custom theme with grey panels gets its note 1 colour for the beat too. Polyrhythm voice 2 uses the same blue. In stage mode at 390px wide, a three-digit tempo touches the + button; that was there before.

## 2026-12-25 · mjayl0508 · 572647e
**Changed:** The app now starts in the Paper white theme instead of Riso. Paper white is first in the theme list, and the reset button under "Your own colours" returns to it. Anyone who already picked a theme keeps it; Riso is still there. Code: `index.html` (the preset list, `cur`, the `:root` colours, `theme-color`, `thReset`), three wording changes in `DESIGN.md`.
**Why:** mjayl0508 asked for it.
**Tested:** Desktop Chromium at phone size: first visit, a saved Riso theme, reset, tuner, settings and metronome. Not tested on a phone.
**Open / watch out:** The metronome marks the sounding beat in the panel colour, which is light grey in this theme, so it is much quieter than Riso's pink. The optional downbeat screen flash is light grey on white and hard to see. The iPhone app picks up the new default at its next build; its icon still uses the Riso colours.

## 2026-12-24 · aaronma02 · 7697be8
**Changed:** In Pythagorean tuning, a double stop is now judged by its pure interval. One note anchors on its usual target; the other's cents, arrow and graph show how far it is from pure against the anchor as it sounds. The anchor is the open string (C3, G3, D4, A4, E5) if exactly one note is one, otherwise the lower note. This covers thirds, fourths, fifths, sixths and octaves, also compound; seconds, sevenths and tritones keep the fixed targets. Single notes and Equal tuning are unchanged. Code: `index.html`, new `readPair` (used by `render`, the main loop and `buildRHist`) and the Tuning subtitle; `README.md`.
**Why:** Aaron found that every note had one fixed target. A pure D5+F♯5 showed the F♯ 21.5¢ flat, and first-finger E had the same target with open A as with open G, though pure puts them 21.5¢ apart.
**Tested:** `readPair` on 15 note pairs, and the full app in headless Chrome with synthetic tones: D5+F♯5, E4+A4 and G3+E4, each pure and 21.5¢ off. Not tested with a real violin or viola, on a phone, or in a replayed recording.
**Open / watch out:** A held note's line can jump about 20¢ when a second note joins, because its target changes. Open strings are recognised by note name, so a fingered D4 also counts as open.

## 2026-12-23 · aaronma02 · b1114f7
**Changed:** The metronome uses whole numbers only: tempo, tap tempo, trainers, swing, drift and metric modulation. Decimals saved earlier are rounded when the app opens, and vibration strength now reads as a percentage. "Your own grouping" applies as soon as the numbers add up, says under the controls what is wrong, and reads "322" as 3+2+2; the Reset accents button no longer touches the box. Code: `metronome.js` (`fmt`, the settings load, `setBpm`, `numBind`, `tapTempo`, the sliders, new `readGroups`), `index.html` (`.msave`), one line in `README.md`.
**Why:** Aaron asked for no decimals. A correct 3+2+2 looked rejected: the box was only checked on Enter or on leaving it, so it stayed red from an earlier entry, and the message was hidden behind the sheet.
**Tested:** Desktop Chromium, the grouping box at phone size: old saved decimals, typing, ÷2 and ×2, tap tempo, a trainer, modulation, and right and wrong groupings. Not tested on a phone.
**Open / watch out:** Halving then doubling an odd tempo can land 1 BPM off (101, 51, 102), and modulation results are rounded. A smooth trainer or drift still moves the real tempo in fractions; only the readout is whole.

## 2026-12-22 · aaronma02 · 7bacdee
**Changed:** Added an iPhone app in `ios/`, with a new icon: a pink and a blue line that cross to form a T. The website is unchanged. The app shows this repo's own web files in a web view, so tuner and metronome changes reach it at the next Xcode build. Code: `ios/Tritone/TritoneApp.swift` (serves the bundled files from `tritone://app/`, allows the mic, sends a saved recording to the share sheet), `ios/Tritone.xcodeproj`, `ios/Tritone/Assets.xcassets`.
**Why:** Aaron wants Tritone on iPhone, and possibly the App Store later. He picked the icon.
**Tested:** iPhone 18 Pro simulator. With 4f24feb included: it builds, opens, and the mic comes back on when returning from the metronome tab. Before 4f24feb: recording, replay and the share sheet. Not tested: a real iPhone or violin, pitch detection (the simulator's mic is fake), metronome sound, iPad.
**Open / watch out:** The app bundles only `index.html`, `metronome.js` and `assets/`; any new web file outside `assets/` must also be added to the Xcode project. To run it on a phone, choose your own team under Signing & Capabilities, and leave the `DEVELOPMENT_TEAM` line out of commits. The simulator showed a blank screen for a few seconds on one launch. Nothing has been submitted to the App Store, and the name and icon haven't been checked against existing apps or trademarks.

## 2026-12-22 · mjayl0508 · 4f24feb
**Changed:** The tuner's microphone is off on the metronome tab and comes back on when you return to the tuner. Opening the app on the metronome no longer asks for the mic, and neither do taps there. Leaving mid-recording stops the recording and keeps it, paused, for when you come back. The metronome's own accuracy mic still works. Code: `index.html` (`closeListen`, `showTab`, `openListen`, the `pointerdown` listener, `MIC.live`; the start-up `startListen()` now runs from `showTab`), `metronome.js` (`start`'s audio mode, `_reset`, `micOpen`), one line in `DESIGN.md`.
**Why:** Since 14edec7 the mic stayed on in the metronome with no way to stop it, and refusing it meant every tap asked again.
**Tested:** Desktop Chromium with synthetic tones and a simulated iPhone audio mode: switching tabs (also quickly, and while the permission prompt is open), opening on the metronome, refusal, leaving while recording, metronome playing across tabs, accuracy mic. Not tested on a phone or with a real violin.
**Open / watch out:** Each return to the tuner opens the mic again, so Safari may ask for permission again unless the site is set to Allow. Refusing the mic while on the tuner tab still asks again on each tap. If the audio engine has to be rebuilt on the way back, a running metronome stops and the accuracy check returns to touch.

## 2026-12-19 · aaronma02 · 5a87265
**Changed:** The lower note is always on the left graph and the higher note on the right; a single note always sits on the left. Each graph keeps its own history: when notes swap sides, only the live note moves, and the line already drawn stays put (so a graph's line can step from one note to another). Note-name labels on the graphs are gone; the big readout above each graph still names the note. Code: `index.html`, `assign` (no `hist.reverse()`, no age limit on the swap) and `drawG` (label drawing removed).
**Why:** Aaron wants the lower note on the left at all times, and found it confusing that whole histories swapped graphs. He also didn't want the labels.
**Tested:** Synthetic tones in desktop Chrome. A alone went left; adding a lower D gave D left and A right; dropping the D put A back on the left; the histories stayed on their own graphs, with no labels. Not tested on a phone or with a real violin.
**Open / watch out:** This replaces the earlier rule from 137db52 (a note keeps its graph, and only a just-started double stop reorders).

## 2026-12-19 · aaronma02 · b1fb190
**Changed:** Added [TUNABLE.md](TUNABLE.md): research on Tunable, the tuner Aaron is modelling Tritone on. It covers its screen, every documented setting with defaults, the tone generator, the practice score, and five ideas for Tritone. No code changed.
**Why:** Aaron asked for the research to be shared so both sides work from the same picture.
**Tested:** Nothing to test. The sources are Tunable's official guide and App Store listing, read 2026-12-19, plus Aaron's screen recording.
**Open / watch out:** Tunable's docs say nothing about how its pitch detection works or how it decides to show nothing. Aaron also wants the lower note always on the left graph; that change is ready locally and not pushed yet.

## 2026-12-19 · aaronma02 · aa7715c
**Changed:** Ghost notes from room noise (F1, A1, F♯1 and so on) no longer appear. Like Tunable, the tuner now shows nothing when it isn't sure. The detector counts each note's sharp partials: partials that stand 10× above the spectrum right around them (`lt`, and `ltu` for the ones the other note doesn't share). The main loop drops a note with fewer than 3, and a second note with fewer than 2 of its own. An octave's hidden upper note goes with its lower note. Code: `index.html`, the end of `analyze` (`localMed`, `sharp`) and the loop just before `track`.
**Why:** Aaron's graphs filled with ghost low notes while he played single notes. They were low pitches whose high partials landed on the real note's partials, with random noise peaks filling in the rest.
**Tested:** The detector alone, on synthetic tones in pink and brown noise. Noise gave 0 sharp partials in all 72 samples, ghosts 0–1, real notes G3 and up 3–12; each note of a double stop usually had 3+ of its own. The full app in desktop Chrome with noise mixed in: noise alone showed nothing for 6 s; A4 showed alone on the left; D4+A4 showed both; a quiet A4 was still detected. Not tried with a real violin, in a real room, or on a phone.
**Open / watch out:** The thresholds (10×, 3, 2) come from synthetic sound only. If real playing drops out, especially soft or very high notes, or notes under heavy vibrato, lower the 3 to 2 first. Notes below about 150 Hz (cello and bass range) under heavy rumble can now drop out. A pure mains hum (50/60 Hz) is a clean harmonic series and will still read as a note.

## 2026-12-19 · aaronma02 · 14edec7, a92b77f, 137db52
**Changed:** The tuner now behaves more like Tunable. There's no start/stop button: it listens as soon as the page opens, and a tap wakes the audio where the browser needs one. The graph only moves while a note sounds, so silence freezes it, and the line no longer breaks when the note name changes. A single note always uses the left graph. Each note keeps its graph while it sounds; only a double stop that has just started (left note under about 0.6 s old) reorders to lower-left. A second note must last about a quarter second before it gets a graph. While a note holds in tune, its band widens outward. A large ▲/▼ after the cents and Hz says which way to move the note. New defaults: A4 441, Pythagorean, Medium (±5¢). Code: `index.html` (startListen/openListen, the loop's graph clock `vt`/`heard`, `track`, `assign`, `drawG`, `render`, the `.ar` header element and its CSS, defaults in `S`); `DESIGN.md` (Start button removed).
**Why:** Aaron compared Tritone with Tunable and asked for each of these.
**Tested:** Synthetic bowed-like tones fed in place of the mic in desktop Chrome: readings within 0.1¢, the arrows, single notes staying left, the freeze, the widening band. Not tested on a phone or with a real violin.
**Open / watch out:** Room noise still shows up as ghost low notes (F1, A1 and so on, all below a violin's range), mostly on the right graph. They come from low pitches whose overtones line up with the real note's. A fix is in progress (not pushed): the detector reports how much of the sound each note explains (`ex`, `uq` on each note), so weak notes can be dropped. Saved settings in a browser override the new defaults. The replay graph still uses the old gap rules.
