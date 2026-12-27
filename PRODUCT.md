# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
String players at every level: students learning to tune double stops and hear pure intervals, advanced amateurs and professionals who care about pure versus equal intervals and beat rates, teachers showing a student what is out during a lesson, and ensembles (quartets, orchestra sections) checking intonation together. The job is the same for all of them: play one or two notes, see at a glance which note is off and by how much, and hear or see how far the interval is from pure.

## Product Purpose
Terzo is a polyphonic tuner for stringed instruments. It tunes single notes and two strings at once (double stops), names the interval between them, and shows how far that interval is from pure and from the selected tuning, along with its beat rate. Success is a player fixing a double stop faster than they could by ear alone, and learning to hear pure intervals in the process.

## Positioning
Most tuners hear one note. Terzo hears two at once, open or fingered, on any instrument with no instrument to pick, and tells the player about the interval between them, not only each note. It also finds octaves, twelfths and double octaves, where one note's partials hide inside the other's.

## Operating Context
Used while playing, so both hands are busy and the screen is read at a distance. It is open on a phone or tablet on a music stand, or on a laptop or desktop nearby; no single device dominates, so every layout has to work well. Used in practice rooms, lessons and rehearsals, alone or with others.

## Capabilities and Constraints
- Detects any one or two notes from about E1 (41 Hz) to C7 (2.1 kHz); a 1 / 2 switch sets whether it listens for a single note or a double stop.
- Each note has its own scrolling pitch graph (newest at the top, in tune at the centre line) and its own color, or a needle or slider if preferred (two notes can also share one overlaid graph). How close counts as in tune is adjustable from ±10 to ±1 cents.
- Interval strip: interval name, distance from pure, distance from the selected tuning, beat rate.
- Reference-tone pad: 12 notes, an octave selector and a Sustain toggle that holds one or more tones.
- Tuning: equal temperament or Pythagorean (built from pure 3:2 fifths with A4 fixed); a key setting decides sharps and flats.
- Record and replay: 10, 20 or 30 seconds of playing, played back with the pitch ribbons, readouts and interval panel in step, scrubbable, savable as .wav.
- Settings: A4 from 400 to 480 Hz, tuning and key, recording length, and a theme (presets or six custom colours, applied across the whole app).
- Metronome tab: sample-accurate lookahead scheduling, any meter with groupings and per-beat accents, subdivisions with swing and feel, polyrhythm voices, sound packs with spoken counting and imported samples, a mixer, speed and gap trainers, drift and displacement, tap or microphone accuracy readings, count-in and auto-stop, latency calibration and metric modulation; bar, ring and pendulum displays, screen and torch flash, vibration, smart tap tempo, a lockable stage mode on black, and key, pedal and MIDI control, laid out as one glanceable screen with sheets from the bottom and panels from the top for the rest.
- Known limit: unisons read as one note.
- Every current feature must stay in any redesign.
- Must work offline: no dependence on outside servers at runtime, fonts included.
- The microphone needs a secure page (https or a local file); GitHub Pages hosting works.

## Brand Commitments
Name: Terzo ("Terzo — Double Stop Tuner & Metronome" in full; before 2026-12-24 it was Tritone, and code names and storage keys still say so), from Tartini's *terzo suono*, the third tone of a pure double stop. The app itself does not show the name; the web pages do.

## Evidence on Hand
README.md describes the product. No testimonials, user numbers or press exist; do not invent any.

## Product Principles
1. Readable at arm's length while both hands are playing.
2. Each note is unmistakable: its own color, its own graph, its own readout.
3. Tell the truth about the interval: pure, tempered and beats, never a vague "close enough".
4. Nothing to set up before playing: no instrument picker, start and play.
5. Works anywhere, offline, on any device.
