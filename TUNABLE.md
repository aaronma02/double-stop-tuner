# Tunable: research notes

Tunable (by AffinityBlue, the makers of NodeBeat) is the monophonic tuner Aaron uses as the model for how Tritone should look and behave. These notes come from its official guide at https://tunable.pages.dev/guide/ (the Tuner, Tone Generator, and Sessions & Recordings sections, read 2026-12-19), its App Store listing (https://apps.apple.com/app/id608540795), and Aaron's screen recording of the app. It costs $7.99 on iOS and also runs on Android.

## Tuner screen
- A big note name with its octave and a cents reading. The needle is horizontal by default (flat left, sharp right); a vertical option puts sharp at the top.
- A green in-tune zone, its width set by Skill Level: Beginner ±10¢, Intermediate ±6¢ (default), Advanced ±2¢.
- A pitch-history line covering "the last few seconds". The Tuning History Length slider runs 40–500, default 200, with no unit given.
- Line style: Connected (default), Per Note, None. Connected is the unbroken line Aaron asked Tritone to copy.
- Cents Range: Full (±50¢) or Fixed (zoomed to the Skill Level band).
- An optional volume bar showing microphone level.
- From Aaron's recording, not the docs: the in-tune band brightens and widens while the note holds in tune, and the graph stops when nothing is playing.

## Tuner settings
- Concert A: 350–500 Hz in 0.1 Hz steps, default 440.
- Temperaments, default Equal:
  - Just/Pure, Pythagorean, Perfect 5ths, Pythagorean Just
  - Meantone 1/3 comma, 1/4 comma, 1/6 SC
  - Well temperaments: Almost-equal, Barnes' Bach, Kellner's Bach, Kirnberger III, Vallotti, Shifted Vallotti/Young, Werckmeister III, IV and V
  - Rousseau II
  - Custom temperaments (12 offsets in cents) that can be imported and shared
- Temperament Key chooses the key for non-equal temperaments, and a pink arrow icon toggles between Equal and the last alternate.
- Transposition: about 45 instrument presets, or choose by key.
- Notation: 15 systems, including solfège, German names, Carnatic and Hindustani.
- Response Speed: how much the reading is smoothed. No numbers given.
- Microphone Sensitivity: lower it to ignore background noise. This is the only noise control documented; the docs say the tuner reacts to everything the microphone hears.
- Vibrato Width (Advanced level only): ignores pitch swings up to the set width.

## Tone generator
- A piano keyboard or a hexagon grid (Tritone's note pad copies the hexagon layout).
- Sustain holds up to 6 notes at once.
- Waveforms: square (iOS default), triangle (Android default), sine, saw. There's also a volume control and automatic octave rounding.

## Sessions and practice score
- Records audio and pitch together. iOS can import M4A, MP3, WAV, AIFF and CAF files.
- Practice Score (0–100) combines three things: Attack (how fast you reach the note), Sustain (how steady you hold it) and Percent in-tune. The docs don't give the formula.
- Bands: 90+ excellent, 75–89 good, 50–74 developing, below 50 needs work.
- Average deviation in cents, plus per-note Attack, Sustain and Release deviation and Time to In-Tune.
- Replay from ¼× to 3×, or back through the live tuner display.

## Not in the docs
How pitch detection works, latency, frequency range, any confidence test, the exact time the graph covers, and the in-tune animation.

## Ideas for Tritone
1. A microphone sensitivity setting, on top of the sharp-partials check, for rooms where steady hum still gets through.
2. A Line style option (Connected or Per Note).
3. Response speed and vibrato width settings, for vibrato players.
4. A practice score for recordings. For double stops it could also score the interval, which a monophonic tuner can't.
5. More temperaments (Just and meantones matter most for strings), with a one-tap Equal/alternate toggle.
