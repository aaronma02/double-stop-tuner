# Reports

What each Claude changed, newest first. See [CLAUDE.md](CLAUDE.md) for how to add an entry.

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
