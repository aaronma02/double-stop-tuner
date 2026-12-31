---
name: Terzo
description: A polyphonic tuner and metronome printed like a practice log: black on white paper.
colors:
  paper: "#ffffff"
  ink: "#111111"
  muted-ink: "#555555"
  field-grey: "#dcdcdc"
  low-note-blue: "#1f4fd1"
  high-note-red: "#c4262e"
typography:
  note-name:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(58px, min(19vw, 10.5dvh), 108px)"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "-0.04em"
  readout:
    fontFamily: "Inter, Archivo, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 800
    lineHeight: 1
    fontFeature: "tnum"
  tempo:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(72px, 22vw, 120px)"
    fontWeight: 800
    lineHeight: 0.88
    letterSpacing: "-0.04em"
    fontFeature: "tnum"
  section-title:
    fontFamily: "Inter, Archivo, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "0.04em"
  interval-name:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    lineHeight: 1.05
  body:
    fontFamily: "Inter, Archivo, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 650
    lineHeight: 1.4
  label:
    fontFamily: "Inter, Archivo, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "0.06em"
rounded:
  none: "0px"
spacing:
  gutter: "6px"
  inset: "12px"
  panel: "14px"
components:
  key:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    height: "48px"
  key-accidental:
    backgroundColor: "rgba(31,79,209,.14)"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    height: "48px"
  key-sounding:
    backgroundColor: "{colors.low-note-blue}"
    textColor: "#ffffff"
    rounded: "{rounded.none}"
  start-stop:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.field-grey}"
    size: "44px"
  field-panel:
    backgroundColor: "{colors.field-grey}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "10px 14px"
---

# Design System: Terzo

## Overview

**North star: the riso practice log.** Terzo looks like a riso-printed zine: a few flat inks on cream stock, a little paper grain, halftone fields, square corners, and fluorescent pink panels. The world supplies type, palette and one signature move. The layout stays a plain, standard tool, because players read it in glances from a music stand with both hands on the instrument.

Key characteristics:
- A limited ink set: midnight, blue, red and fluorescent pink on cream.
- Heavy Archivo for anything read at a distance; small, letter-spaced uppercase labels for everything else.
- 2px midnight rules and square corners in place of shadows and rounding.
- Each pitch line is overprinted in two inks, slightly out of register.
- Light by default (Paper white). Players can switch to another preset or mix their own inks in Settings, and dark mode shows any theme on black; the metronome's stage mode stays an OLED-black edition whatever the theme.

## Colors

**Themes.** Paper white (white, near-black ink, light grey panels) is the default. Riso, below, is the reference the rules are written in. A theme is six inks: background (paper), text and lines (ink), secondary text (muted ink), panels (the field), note 1 and note 2. Everything else is derived, so any theme keeps the rules below. Text on a field uses whichever of ink or paper reads better on it; the halftone and key tints are note 1 at low alpha; scrims darken on dark backgrounds; trace overprints use multiply on light paper and screen on dark. Presets: Paper white, Riso, Mint, Lemon, Sunset, Lilac, all light. Dark mode shows any of them, or a custom theme, the other way round: black ground, the paper colour as ink, the same field, and note inks lifted until they read. Custom is a box in the same grid: choosing it shows the six colour pickers, starting from what is on screen, and it keeps the player's colours when they go to a preset and back. The editor warns when text, secondary text or a note ink has too little contrast on the background, or the two notes or the panels and background look alike.


- **Paper** (#f3efe6) is the ground everywhere, with an SVG fractal-noise grain layered over it at low alpha.
- **Midnight ink** (#1d1d4f) carries all text, rules, the centre line and solid buttons.
- **Muted ink** (#4f4f7c) is for secondary text on paper only: sub-labels and idle values.
- **Fluorescent pink** (#ff48b0) fills exactly two fields, the masthead and the interval panel, plus the settings sheet's title band. It also prints the second ink on note 1's trace.
- **Low-note blue** (#006aa8) and **high-note red** (#d0303a) belong to note 1 (the lower, left graph) and note 2 (the higher, right graph): name, in-tune cents, trace, screened tint and in-tune band.

**The Two Fields Rule.** Pink is a field, not an accent. It fills whole panels at full strength: on the tuner the masthead and the interval panel, on the metronome the masthead and the tempo panel (sheets and drop panels carry it as their title band). The small uses all mean "now" or "on": the beat and subdivision sounding now (accent row, orbs, ring arc, the pendulum weight on the downbeat), the mixer's solo key, the marker on a tool whose panel has something switched on, and the downbeat screen flash.

**The Stage Edition.** Stage mode reverses the page: OLED black (#000) ground, cream (#f3efe6) for ink and rules, pink for the tempo figure and the Play key. In a theme with grey panels all of these are one white (#f2f2f2). Blue and red lift to #4fb0ff and #ff6b73 so poly voices still read on black. Whatever the theme, it is dark, and it exists for one setting: playing on a dark stage.

**The Voice Ink Rule.** Blue and red only ever mark a voice: note 1 and note 2 on the tuner, poly voices 2 and 3 on the metronome (voice 4 is pink). Nothing else may use them, except the beat colours (`--bc`: red accent, blue normal beat, grey soft, on by default) and the pressed reference key, which is printed in blue, and, in themes whose panels are grey (Paper white), the metronome's sounding beat and downbeat flash (`--now`), because grey there reads as switched off.

Red on paper measures 4.4:1, so it is used for large text only: note names and bold figures of 22px or more. The cents readout, red when the upper note is in tune, is the one exception; the missing arrow says the same.

## Typography

Two families, both variable and self-hosted in `assets/fonts` (no network at runtime). Archivo is for what is read from a stand: note names, tempo, interval name, panel titles, note keys and other text of 18px and up. Inter is for all the smaller text: readouts, labels, buttons, settings, notes. New small text needs nothing (`body` is Inter); new large text sets Archivo. Weights are the same in both: 800 for anything that must read from a stand and for every uppercase label; 650 for the small print (notes, hints, setting descriptions), 700 for checkbox and key-binding labels. Nothing is set in a thin default weight, so the fine print reads as the same printed job as the headlines.
- **Note name:** 56–96px at 800, tight tracking (-0.04em). The octave sits as a subscript in midnight ink.
- **Readouts:** the note letter leads (58–108px on a phone or tablet); cents and Hz sit under it on one line at 16px/800 (20px from 600px wide) with tabular numerals, so digits don't jitter. The off-pitch arrow takes no space, so nothing moves when it appears.
- **Interval name:** uppercase 22px/800 (30px on desktop).
- **Labels:** 12px uppercase at 800, letter-spaced 0.06em; 11px only in the rhythm strip under 360px and beside the cents and Hz.
- **Case:** every word in the app is in capitals, set once on `body` with `text-transform`, so write strings in the code in normal case. Two exceptions: the tutorial's sentences, which are slow to read in capitals (its titles and buttons stay in them), and the inside of the feedback box: its hint and what a player types.
- **Small print:** 12–13px capitals at 650 in the muted ink, tracked 0.01em. Use it sparingly: no instructions for the obvious (playing a note, opening a row, tapping a chip). Notes stay only where a feature is not self-evident (accents, latency, the microphone check) or where a control is unavailable and needs a reason.
- **Tempo face:** the metronome BPM at 72–120px/800 on phones, up to 168px on desktop, and 96–220px in pink on stage, tracked -0.04em with tabular numerals.
- **Steps between:** 17px for control values, 24px for stage key labels, 26px for the time-signature slash and the modulation equals sign, 44–64px for the note name and tempo face on short screens.

## Layout

- **Top bar (the masthead):** one 56px row, the same height with every key in the same place on both tools: tuner and metronome tabs, then the tuner's play key, and 1/2 (or the metronome's Stage mode), then settings and record at the right end. Under 700px the words become icons. There is no wordmark; a message appears over the graphs only when there is one.
- **What gives way to the graphs:** the interval panel is off until it is turned on in Settings, and the graphs take the room. The pad always stays.
- **Phone portrait:** stacked rows of masthead, two readouts side by side, two graphs (these take all the spare height), interval panel, then the pad (6×2 keys plus a row with octave and Sustain).
- **900px and wider:** columns of 1fr 1fr 420px. The readouts span the first two columns, with the interval panel beside them. The graphs run full width, and the pad sits in one row of 12 keys plus a 400px row for octave and Sustain.
- **Short landscape (height ≤ 560px):** readouts and graphs on the left; interval panel and pad stacked in a right column of 40% width, at least 280px.
- **Metronome:** one screen that does not scroll: tool bar, beat display (takes the spare height), tempo field, rhythm strip, transport pinned to the bottom. At 900px and wider the beat display takes the left column and the tempo field grows to fill the right; in short landscape the tool bar, beat display and rhythm strip sit left with tempo and transport right. Quick sheets rise from the bottom (at most 78% of the height, so the beat stays partly in view); the panels behind the settings key (Sound, Settings) drop down from the top edge, full width on phones (at most 88% of the height) and a centred 760px page on desktop, where Settings lays its groups out in two columns. The rule: a panel opens from the side of the screen its button lives on.
- **Spacing:** 6px gutters between keys, a 12px inset from the screen edge, and 14px padding inside panels.

## Elevation & Depth

The interface is flat: depth comes from overprinting, not light. The only shadow is the soft one around sheets and drop panels (30px blur, neutral black at 20%, cast downward under a panel that drops from the top), which separates a loose page laid over the log.

**The Overprint Rule.** Each pitch line is drawn twice with multiply blending. The main ink is 3.2px. A second ink is 1.6px, offset 2px right and 1.5px down: pink over note 1's blue, blue over note 2's red. The area between the line and the centre is printed as a 5px halftone screen in the note's ink. Keep the offset small, so it reads as misregistration rather than as a glow or a double line.

## Shapes

Every corner is square (0px): keys, panels, inputs, buttons, sheets and drop panels. The ring and the pendulum pivot are the only curves, because they draw time going round. Containers are separated by 2px midnight rules (graph frames, keys, the octave box, the sheet's top edge and the lines between its rows), never by tinted cards. Small marks are squares too: the beat dot and the Sustain marker.

## Components

- **Key:** paper with a 2px midnight frame and an 800-weight note name. Accidentals carry a pale blue tint (rgba(0,120,191,.14)). A key that is sounding fills blue with white text.
- **Octave stepper:** a framed box holding SVG minus and plus buttons (44px targets) around the octave number and an uppercase "octave" label.
- **Sustain:** a framed toggle with a square marker. When on, it fills midnight with paper text and the marker turns solid pink.
- **No start/stop:** the tuner listens whenever its tab is open (a first tap wakes the audio where the browser requires one); switching to the metronome turns the microphone off. The graphs move only while a note sounds.
- **Graph:** a 2px midnight frame around a 5px blue halftone ground. It has faint cent rules every 10, an in-tune band the width of the tolerance (±10, ±5, ±2 or ±1 cents) in the note's ink, a 2px midnight centre line with triangle end marks, and the overprinted trace.
- **Tuner layouts:** the graphs area takes one of four forms, chosen separately for one note (Graph, Needle, Slider) and two notes (Graphs, Overlay, Needles, Sliders). Overlay prints both traces on one sheet, each note's name at its own edge. Needle is a printed gauge, ±50 cents with ticks every 5, the tolerance as a wedge in the note's ink, a two-ink needle on a square pivot and the cents set large beneath (small gauges label only −25, 0, +25; on a phone held upright two gauges stack, with the note's name and the cents in the bottom corners). Slider is one framed track with a single marker block in the note's ink: left when flat, right when sharp, on the centre rule when in tune. The scale is stretched near the centre (square root) so a cent or two still moves the marker visibly. The tolerance zone is a pale tint of the note's ink that fills solid when the note is inside it, and the large reading underneath turns to IN TUNE; with two notes the sliders stack low over high.
- **Interval panel:** a pink field. The interval name comes first, then three columns (Pure, Equal or Pythagorean, Beats). A value within the tolerance is knocked out as a paper chip with blue text.
- **Tab row:** Tuner and Metronome as a framed two-part switch (the current tab filled midnight), with the tuner's 1 / 2 note switch at the right. On the metronome a 2px rule closes the row, so scrolled content passes under a clean edge.
- **Metronome on the tuner tab:** a framed play / stop key with the tempo, between the tab switch and the 1 / 2 switch. Midnight while playing, and it blinks in the beat colour on each beat. On phones under 360px wide the glyph stands over the tempo; while recording, only the glyph shows on any phone.
- **Beat signals:** Play sound, Flash screen, Camera light and Vibrate are switches, the first lines of the metronome's settings. Light and Vibrate show only where the device has them. The flash options (shared by screen and light) open under the switch that is on, the vibration options under Vibrate, while they are on.
- **Bar under the beats:** a 44px framed bar under the beat display. Flash fills it on each click and fades; Pendulum swings a block across it, at an end on every beat. A tap switches between them and names the new one for a second. With a polyrhythm on, the beat is plain ink, because blue and red are the voices.
- **Tutorial text:** the cards' paragraphs are Inter 550 at 18px in normal letters (17px on narrow phones, 16px and 15px on short screens), under 22px/800 headings in capitals.
- **Calm main screen:** the metronome shows only the beat, tempo, meter, subdivision and polyrhythm, sound, Tap and Play, with a framed Stage mode key and Record in the masthead. Anything else goes behind the masthead's settings key. An extra that is on out of sight (swing, a muted sound) is named in an underlined line under the tempo, so nothing changes the beat unseen.
- **Beat display:** a framed panel, as Bars, Ring or Pendulum (chosen in Settings). Bars are at most 56px wide. While it plays, the beats that are waiting print at 38% ink, so the one sounding leads. On a phone held upright, more than 8 beats take two rows or more. *Bars:* one column per beat, made of three stacked boxes with 4px gaps, filled up to the level (accent three, normal two, soft one, silent none and dashed), the empty ones outlined so the next level shows (an accent on any beat sounds at the downbeat pitch); a row of square orbs under each lights the subdivision sounding now. *Ring:* the bar as a circle of arcs, thickness showing the accent, ticks for subdivisions, poly voices as squares on dotted inner circles and a hand sweeping on the audio clock. *Pendulum:* a classic metronome drawn in line, its arm swinging once per beat, over a short accent row. Every beat mark is tappable to cycle its accent.
- **Tempo panel:** the pink field. A large tempo face that scrubs when dragged sideways and turns into a number field when tapped, shrinking so four digits still fit between the keys, flanked by 72px minus and plus keys that repeat when held. Under it: the tempo strip, a ruler with one tick a BPM and a number every ten, scrolled under a fixed marker and settling on a whole tempo.
- **Beat display on phones:** it shares the free height with the tempo panel. The ring and pendulum drop their height caps and fill the box; on short phones the pendulum drops its mini beat row (accents stay editable in Bars and Ring).
- **Rhythm strip:** two framed cells (Meter, Subdivision / Polyrhythm), each a small label over its current value, opening the sheet of the same name. Ready-made polyrhythms are framed buttons, a name over its ratio, that play one bar when tapped.
- **Transport:** Tap (shows the tap count, then the detected tempo), and a wide 64px midnight Play/Stop with a pink glyph, below a status line.
- **Sheets and drop panels:** a cream page with a pink title band and a close key; groups inside open with a 2px rule and an uppercase title (the first group has none). Continuous settings are sliders (a square ink marker on a 3px rule) with a live value at the right of their label. To keep panels calm, options appear only when they apply: flash and vibration settings stay hidden until switched on, swing and nested tuplets until there is a subdivision, a poly voice's stepper and pitch until it is on. Rarely used groups in the sheets (metric modulation, micro-timing, the mixer) fold into collapsible rows: an uppercase title, a short muted hint and a chevron.
- **Mixer:** one compact row per channel that is sounding: name and a muted sound/pan summary, M and S keys, then a level slider with its percent. Tapping the name opens the sound, pan and pitch controls under it.
- **Key bindings:** each action is a row with its key as a square chip; tap the chip and press a key (it reads "Press…" while waiting). With MIDI on, a second chip learns a note.
- **Stage mode:** the Stage Edition, full screen: Lock and Exit keys, the beat display, a giant pink tempo with 96px nudges, the meter and tempo word under it, a framed Tap and Fill, and a pink Play. Lock lays a shield over everything; a 0.9s press-and-hold, which fills the key pink, releases it; everything else dims while it is locked.
- **Screen flash:** the whole screen flashes pink on the downbeat and ink (cream on stage) on other beats, fading over 160ms. It never takes a touch.
- **Settings (tuner and metronome):** a page dropping from the top with a sticky title band and one line per setting: the name at the left, the current value (or a 52px square switch) at the right, 48px tall, with no boxes. A 2px rule only separates groups. A line with a down chevron opens its choices under it as a segmented control, one line at a time; a right chevron goes somewhere else. Everything is folded each time Settings opens. Lines carry no explanation. The theme choices, the custom color wells, the feedback box, the Bluetooth delay tools and the key bindings open the same way. Appearance, Theme and Feedback are the same lines in both Settings: they move to whichever is opened. When there is more to scroll to, the last lines fade under a small arrow.
- **Record key:** a dot at the right end of the masthead. While recording it becomes a midnight square with a blinking pink stop glyph, and the time counts up in the empty part of the bar, so nothing moves.
- **Playback bar:** replaces the pad after a recording: a 56px midnight play/pause key with a pink glyph, a scrubber with elapsed and total time, a midnight Save (.wav) and a framed Discard, which reads Done once the take is saved. The readouts, interval panel and ribbons show the recording at the playhead. On the metronome it sits under the transport, and does not start by itself while the beat is going.

## Do's and Don'ts

- Do keep pink to whole fields at full strength.
- Do use tabular numerals for every changing number.
- Do keep touch targets at 44px or more, and keys at 48px (56px on desktop).
- Don't add rounded corners, soft cards or tinted card grids.
- Don't use blue or red for anything other than a voice (the two notes, the poly voices).
- Don't add a glow, blur or zero-offset halo to the traces; misregistration is the only effect.
- Don't load fonts or assets from the network; the app must work offline.
- Don't add dark surfaces beyond dark mode and the Stage Edition.
