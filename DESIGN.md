---
name: Tritone
description: A polyphonic tuner and metronome printed like a riso practice log.
colors:
  paper: "#f3efe6"
  midnight-ink: "#1d1d4f"
  muted-ink: "#4f4f7c"
  fluoro-pink: "#ff48b0"
  low-note-blue: "#006aa8"
  high-note-red: "#d0303a"
typography:
  note-name:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(56px, min(16vw, 9dvh), 96px)"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "-0.04em"
  wordmark:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "23px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.02em"
  readout:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    lineHeight: 1
    fontFeature: "tnum"
  tempo:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(72px, 24vw, 128px)"
    fontWeight: 800
    lineHeight: 0.88
    letterSpacing: "-0.04em"
    fontFeature: "tnum"
  section-title:
    fontFamily: "Archivo, system-ui, sans-serif"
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
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.4
  label:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0.1em"
rounded:
  none: "0px"
spacing:
  gutter: "6px"
  inset: "12px"
  panel: "14px"
components:
  key:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.midnight-ink}"
    rounded: "{rounded.none}"
    height: "48px"
  key-accidental:
    backgroundColor: "rgba(0,120,191,.14)"
    textColor: "{colors.midnight-ink}"
    rounded: "{rounded.none}"
    height: "48px"
  key-sounding:
    backgroundColor: "{colors.low-note-blue}"
    textColor: "#ffffff"
    rounded: "{rounded.none}"
  start-stop:
    backgroundColor: "{colors.midnight-ink}"
    textColor: "{colors.fluoro-pink}"
    size: "44px"
  field-panel:
    backgroundColor: "{colors.fluoro-pink}"
    textColor: "{colors.midnight-ink}"
    rounded: "{rounded.none}"
    padding: "10px 14px"
---

# Design System: Tritone

## Overview

**North star: the riso practice log.** Tritone looks like a riso-printed zine: a few flat inks on cream stock, a little paper grain, halftone fields, square corners, and fluorescent pink panels. The world supplies type, palette and one signature move. The layout stays a plain, standard tool, because players read it in glances from a music stand with both hands on the instrument.

Key characteristics:
- A limited ink set: midnight, blue, red and fluorescent pink on cream.
- Heavy Archivo for anything read at a distance; small, letter-spaced uppercase labels for everything else.
- 2px midnight rules and square corners in place of shadows and rounding.
- Each pitch line is overprinted in two inks, slightly out of register.
- Light only. A riso print has no dark edition, and the scene is an ordinarily lit practice room.

## Colors

- **Paper** (#f3efe6) is the ground everywhere, with an SVG fractal-noise grain layered over it at low alpha.
- **Midnight ink** (#1d1d4f) carries all text, rules, the centre line and solid buttons.
- **Muted ink** (#4f4f7c) is for secondary text on paper only: sub-labels and idle values.
- **Fluorescent pink** (#ff48b0) fills exactly two fields, the masthead and the interval panel, plus the settings sheet's title band. It also prints the second ink on note 1's trace.
- **Low-note blue** (#006aa8) and **high-note red** (#d0303a) belong to note 1 (the lower, left graph) and note 2 (the higher, right graph): name, in-tune cents, trace, screened tint and in-tune band.

**The Two Fields Rule.** Pink is a field, not an accent. It fills whole panels at full strength: on the tuner the masthead and the interval panel, on the metronome the masthead and the tempo panel. The one small use is the beat that is sounding now, printed pink in the accent row, and the solo key in the mixer.

**The Voice Ink Rule.** Blue and red only ever mark a voice: note 1 and note 2 on the tuner, poly voices 2 and 3 on the metronome (voice 4 is pink). Nothing else may use them, except the pressed reference key, which is printed in blue.

Red on paper measures 4.4:1, so it is used for large text only: note names and bold readouts of 22px or more.

## Typography

One family, Archivo (variable, self-hosted in `assets/fonts`, no network at runtime), in two weights: 800 for anything that must read from a stand, 500 for body text and labels.
- **Note name:** 56–96px at 800, tight tracking (-0.04em). The octave sits as a subscript in midnight ink.
- **Readouts:** cents and Hz at 22px/800 with tabular numerals, so digits don't jitter.
- **Interval name:** uppercase 22px/800 (30px on desktop).
- **Labels:** 11px uppercase, letter-spaced 0.1em.
- **Wordmark:** "Tritone" set uppercase at 23px/800.

## Layout

- **Phone portrait:** stacked rows of masthead, two readouts side by side, two graphs (these take all the spare height), interval panel, then the pad (6×2 keys plus a row with octave and Sustain).
- **900px and wider:** columns of 1fr 1fr 420px. The readouts span the first two columns, with the interval panel beside them. The graphs run full width, and the pad sits in one row of 12 keys plus a 400px row for octave and Sustain.
- **Short landscape (height ≤ 560px):** readouts and graphs on the left; interval panel and pad stacked in a right column of 40% width, at least 280px.
- **Spacing:** 6px gutters between keys, a 12px inset from the screen edge, and 14px padding inside panels.

## Elevation & Depth

The interface is flat: depth comes from overprinting, not light. The only shadow is the settings sheet's soft upward shadow (0 -10px 30px, midnight at 25%), which separates a loose page laid over the log.

**The Overprint Rule.** Each pitch line is drawn twice with multiply blending. The main ink is 3.2px. A second ink is 1.6px, offset 2px right and 1.5px down: pink over note 1's blue, blue over note 2's red. The area between the line and the centre is printed as a 5px halftone screen in the note's ink. Keep the offset small, so it reads as misregistration rather than as a glow or a double line.

## Shapes

Every corner is square (0px): keys, panels, inputs, buttons and the sheet. Containers are separated by 2px midnight rules (graph frames, keys, the octave box, the sheet's top edge and the lines between its rows), never by tinted cards. Small marks are squares too: the beat dot and the Sustain marker.

## Components

- **Key:** paper with a 2px midnight frame and an 800-weight note name. Accidentals carry a pale blue tint (rgba(0,120,191,.14)). A key that is sounding fills blue with white text.
- **Octave stepper:** a framed box holding SVG minus and plus buttons (44px targets) around the octave number and an uppercase "octave" label.
- **Sustain:** a framed toggle with a square marker. When on, it fills midnight with paper text and the marker turns solid pink.
- **Start/stop:** a 44px midnight square with a pink play or stop glyph, at the right end of the masthead.
- **Graph:** a 2px midnight frame around a 5px blue halftone ground. It has faint cent rules every 10, an in-tune band of ±2 cents in the note's ink, a 2px midnight centre line with triangle end marks, and the overprinted trace.
- **Interval panel:** a pink field. The interval name comes first, then three columns (Pure, Equal or Pythagorean, Beats). A value within 2 cents is knocked out as a paper chip with blue text.
- **Tab row:** Tuner and Metronome as a framed two-part switch (the current tab filled midnight), with the tuner's 1 / 2 note switch at the right. On the metronome a 2px rule closes the row, so scrolled content passes under a clean edge.
- **Tempo panel:** the metronome's pink field. The BPM, set as the tempo face, is an editable number; beside it sit the beat lamp (a midnight square that fills on each beat, with a ring on the downbeat), the Italian marking and the unit. Under it: six framed tempo steps, the slider, the beat-unit switch drawn as SVG notes, and Tap tempo.
- **Accent row:** one framed column per beat, its height showing the level (accent tall, normal medium, ghost short, silent a dashed outline). A gap separates additive groups, and the beat sounding now prints pink. Poly voices run underneath as squares on a dotted line.
- **Transport:** a 56px midnight Play/Stop with a pink glyph. On phones it is pinned to the bottom edge above a 2px rule; on desktop it sits under the accent row.
- **Metronome sections:** settings fold into ruled sections, each with an uppercase title and a one-line summary of its current setting on the right, so a closed section still says what it is set to.
- **Settings sheet:** a cream page sliding up from the bottom, with a sticky pink title band, 2px rules between rows, square and segmented controls (the selected option filled midnight).

## Do's and Don'ts

- Do keep pink to whole fields at full strength.
- Do use tabular numerals for every changing number.
- Do keep touch targets at 44px or more, and keys at 48px (56px on desktop).
- Don't add rounded corners, soft cards or tinted card grids.
- Don't use blue or red for anything other than the two notes.
- Don't add a glow, blur or zero-offset halo to the traces; misregistration is the only effect.
- Don't load fonts or assets from the network; the app must work offline.
- Don't make a dark theme for this world.
