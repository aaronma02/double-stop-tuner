# Tritone

Tritone is a polyphonic tuner for stringed instruments. It tunes single notes and two strings at once (double stops). It also shows how far the interval between them is from pure and from equal temperament, along with the beat rate.

- Detects any one or two notes, open or fingered, on any instrument, from about E1 (41 Hz) to C7 (2.1 kHz). There's no instrument to pick.
- Each note gets its own scrolling pitch graph (newest at the top, in tune at the centre line) and its own color. The interval is named, with its distance from pure and from equal temperament and its beat rate.
- A reference-tone pad: 12 note buttons in a ring around an octave selector and a sustain toggle. Tap a note to hear it in the chosen octave, or turn on Sustain to hold one or more tones to tune against.
- Tuning: equal temperament or Pythagorean. Pythagorean builds every note from pure 3:2 fifths with A4 fixed, so each note's target moves about 2¢ per step around the circle of fifths (E +2¢, C −5.9¢), and intervals are measured against Pythagorean ratios (major third 81:64). A key setting decides sharps and flats, which matters here because G♯ and A♭ are 23.5¢ apart.
- Settings: adjustable A4 (400–480 Hz), tuning and key, and a demo that steps through different intervals

It's one self-contained `index.html` with no build step. The microphone needs a secure page (https or a local file), so GitHub Pages works.

Octaves, twelfths and double octaves are detected too. Every partial of the upper note sits almost on a partial of the lower one, so the tuner fits one and two sine waves to each shared partial and finds the faint second one, using the partials the notes don't share as a control against vibrato. These intervals show up once they're about 1–2 cents out. When one is dead in tune it holds and reads in tune.

Known limit: unisons read as one note. Tune those by ear using the beats.
