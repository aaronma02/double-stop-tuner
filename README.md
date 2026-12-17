# Double-stop tuner

A polyphonic tuner for stringed instruments. It tunes single notes and two strings at once (double stops). It also shows how far the interval between them is from pure and from equal temperament, along with the beat rate.

- **Strings mode:** violin, viola, cello, double bass, guitar, bass guitar, ukulele, mandolin, each string with its own needle
- **Chromatic mode:** any one or two notes, including fingered double stops
- **Pure fifths:** tune the violin family in beatless 3:2 fifths from the A string
- Adjustable A4 (400–480 Hz), a live spectrum with harmonics marked, and a built-in demo

It's one self-contained `index.html` with no build step. The microphone needs a secure page (https or a local file), so GitHub Pages works.

Known limit: unisons and octaves share every partial, so they read as one note. Tune those by ear using the beats.
