# Terzo

Terzo is a polyphonic tuner and a metronome for string players. The tuner tunes single notes and two strings at once (double stops), and shows how far the interval between them is from pure and from equal temperament, along with the beat rate.

- Detects any one or two notes, open or fingered, on any instrument, from about E1 (41 Hz) to C7 (2.1 kHz). There's no instrument to pick. A 1 / 2 switch tells it whether to expect a single note or a double stop, so it never has to guess.
- Each note gets its own scrolling pitch graph (newest at the top, in tune at the centre line) and its own color.
- **Tolerance:** choose how close counts as in tune: Wide ±10, Medium ±5, Fine ±2 or Ultra fine ±1 cents.
- **Layouts:** one note can show a graph, a needle gauge or a simple slider; two notes can show two graphs, both on one overlaid graph, two needles or two sliders. The interval is named, with its distance from pure and from equal temperament and its beat rate.
- A reference-tone pad, always at the bottom of the tuner: 12 note keys, an octave selector and a sustain toggle. Tap a note to hear it in the chosen octave, or turn on Sustain to hold one or more tones to tune against.
- Tuning: equal temperament or Pythagorean, set separately for one note (starts on equal) and two notes (starts on Pythagorean). Pythagorean builds every note from pure 3:2 fifths with A4 fixed, so each note's target moves about 2¢ per step around the circle of fifths (E +2¢, C −5.9¢), and intervals are measured against Pythagorean ratios (major third 81:64). In a Pythagorean double stop (thirds, fourths, fifths, sixths, octaves and minor sevenths) the two targets are a pure interval apart, and each note is measured from its own, so a note that is out never makes the other look out. A minor seventh is right at 9:5 or, a comma narrower, at 16:9, whichever the playing is closer to. An open string keeps its target and the other note is placed from it. If neither is an open string, the anchor is a note carried over from the double stop just before, then the note closest to an open string beside the one it is played on (an octave, then a fifth, then a fourth from it), then the lower note, unless what is played clearly fits another right place better. In equal temperament black keys go by their more common name (C♯, E♭, F♯, A♭, B♭), with the other one small on the note keys. In Pythagorean C♯ and D♭ are two notes 23.5¢ apart, and there is no key to set: the tuner measures from whichever one the playing is closer to and shows its name, the sharp for the higher place and the flat for the lower. Beside a white key the name is the one that fits the interval (C♯ + E, C + E♭), wherever the note is. The note keys play C♯, E♭, F♯, G♯ and B♭.
- Record and replay: the record button in the top bar keeps the last 10, 20 or 30 seconds of your playing (or stop it sooner). Playback scrolls the pitch ribbons, note readouts and interval panel in step with the sound, with pause, a scrubber, and Save as a .wav file.
- Feedback: a box in Settings sends a message to a private Google Form without leaving the app. It asks for no name or email.
- First open: one question, violin, viola or cello, before the microphone question. The tutorials are only in Settings: five cards for the tuner, and five for the metronome in its own settings.
- Settings: adjustable A4 (400–480 Hz), tuning, recording length, interval analysis (off to start with), and the theme: six light presets or Custom (your own six colors), each in light or dark mode, applied across the tuner and the metronome, with a warning when a combination is hard to read

## Metronome

The Metronome tab schedules every click on the audio hardware clock (Web Audio's `currentTime`) with a lookahead scheduler: a worker timer queues whatever falls in the next 150 ms (1.2 s while the page is in the background). Click times are computed from a fixed anchor rather than added up, so there is no drift however long it runs, and each click lands on an exact sample.

- **One calm screen:** the beat, the tempo, meter, subdivision and polyrhythm, Tap and Play, with Stage mode and Record at the top. Everything else (volume, sounds, beat display, timing) is behind the settings button. When swing is on or a sound is muted, the main screen says so under the tempo.
- **Loud:** every click peaks close to full scale, so it carries over an instrument from a phone speaker. It sounds the same on the tuner page, where the tuner takes the clicks out of what it hears, the ringing accent bell included.
- **Record:** the record button works here too. It records you with the click, and the recording plays back under the metronome (or on the tuner tab, with its graphs).
- **Hear it, see it, feel it:** sound, a screen flash, the camera light and vibration, in any mix, at the top of the metronome's settings. The light and vibration need the iPhone app or an Android browser that allows them. Above 180 beats a minute only the downbeat flashes, so it stays under three flashes a second.
- **Beat columns and the bar under them:** each beat is a column of three boxes filled up to its level, and a tap changes it. The bar under them lights on every click, or shows a pendulum (tap it to switch); accents, normal and soft beats have their own colors, which can be turned off in Settings.
- **While you tune:** a play button on the tuner tab starts and stops it. The tuner takes the clicks out of what it hears: short bursts, the ring of the accent bell, and the metronome's own tones echoing in the room, so it does not read them as notes.
- **Beat display:** bars with subdivision orbs, a radial ring (handy for polyrhythms and compound meters) or a classic pendulum. Tap any beat to change its accent.
- **Tempo:** 10–1200 BPM in whole numbers, one click a beat in every meter, a ruler to scroll, drag the number to scrub or tap it to type, − and + (hold to repeat) and the Italian marking.
- **Smart tap tempo:** averages the last 3–8 taps, drops outliers, and starts afresh after a pause.
- **Flash and vibration:** a full-screen flash (pink on the downbeat), the phone's camera light on Android, and vibration (long on the downbeat, short on beats, optional ticks on subdivisions), all timed to what you hear.
- **Stage mode:** full screen on black, a giant tempo and oversized keys, a touch lock (hold to unlock), and the screen kept on.
- **Keys, pedals and MIDI:** Space start/stop, arrows ±1/±5, T tap, F a fill, S stage mode. Every key can be reassigned (page-turner pedals send keys), and MIDI notes or controllers can be learned for each action.
- **Meter:** any N/M up to 32 beats, presets for odd and compound meters, additive groupings (7/8 as 2+2+3, 3+2+2 or your own), and a per-beat accent row: Accent, Silent, Soft, Normal.
- **Subdivision and feel:** 2 to 8 per beat, split again by 2 or 3 for nested tuplets, swing from 50% to 75%, and a push or lay-back offset for each subdivision position.
- **Polyrhythm:** up to three extra voices spread evenly across the bar (3:4, 5:4, 3:4:5…), each with its own sound, pitch, level and pan. Eleven ready-made ones to tap and hear, from Hot cup of tea (2:3) to Total chaos (7:11:13:16); Off puts the meter back.
- **Sound and mixer:** woodblock, claves, cowbell, hi-hat, accent bell, sine click, square chirp, spoken counting ("1 2 3", "1 e & a", "1 trip let") and imported .wav or .mp3 samples. The first five are real recordings, the sine and the square are exact waves. Level, pan, mute and solo for downbeat, beats, subdivisions and each poly voice.
- **Screen:** it can be kept on while playing.
- **Latency:** an offset from −200 to +200 ms with tap-to-calibrate, plus a speaker loopback measurement for the microphone.
- **Interruptions:** it stops cleanly, rather than carrying on loudly, when the audio is interrupted (a call) or the output device changes (headphones unplugged). It asks the browser to keep playing in the background; how long a locked phone allows that is up to the browser.
- **Metric modulation:** pick an old and a new note value (a triplet eighth becomes the new quarter) and apply the new tempo.

It's a static page with no build step: `index.html`, `metronome.js` and `assets/` (fonts, the recorded sounds and the spoken-count samples). The microphone needs a secure page (https or a local file), so GitHub Pages works.

`about.html` and `support.html` are the website the App Store page links to, with their style and pictures in `site/`. The iPhone app does not include them. `terzo.html` (with `site/terzo.css` and `site/terzo.js`) is the marketing page, with a playable demo of the tuner. `support.html` and `privacy.html` share its styles, and `about.html` uses `site/site.css`. The message box on the support page posts to the same form as the one in Settings.

Octaves, twelfths and double octaves are detected too. Every partial of the upper note sits almost on a partial of the lower one, so the tuner first looks for shared partials that split in two. When they don't, because the interval is in tune or played with vibrato, it follows the lower note, takes its movement out of every partial, and checks whether the shared ones still move: two strings never stay exactly together. Two tones locked together, like those from a tone generator, still read as one note.

Known limit: unisons read as one note. Tune those by ear using the beats.
