---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# Surface brief: Tritone tuner screen (index.html)

## Scope
Redesign of the whole tuner screen and its settings sheet. Mockup round first: three user-pinned directions, one to be chosen before the build.

## Mode
Operate. The player is mid-task (tuning while playing); scanability at arm's length leads.

## Audience and job
Students, advanced players, teachers and ensembles (see PRODUCT.md). Job: play one or two notes, see which is off and by how much, and how far the interval is from pure.

## First-viewport content (every direction)
Two note readouts (name, octave, cents, Hz), one pitch graph per note, the interval strip (name, from pure, from selected tuning, beats), the reference-tone pad (12 notes, octave, Sustain), settings and start/pause.

## Constraints
Every current feature stays. Works offline: the build self-hosts its fonts (font-fetch), no runtime network. Phone, tablet and desktop all matter: drafts show phone (390x844) and desktop (1280x800).

## Scene
Practice rooms, lesson studios and rehearsal halls: mostly ordinary indoor light, sometimes a dim pit or stage. The screen sits 50-80 cm away on a stand, read in glances.

## Open decision
Which pinned direction to build (user's words, quoted):
1. "A futuristic cyberpunk like UI"
2. "a paper themed ui with paper elements and ink test"
3. "a classic plain tuner app ui"
Direction contract (seed: none (pinned)) is written once one is chosen.

## Round 2 (12 directions)
Asked: notes and interval read with equal weight. Must not be hard to read at a distance, busy, gimmicky, or plain.
Roll: SEED REFERENCE seed:00f545280005f352, assigned index 5.
Grounded list (string players' world, by resonance): 1 Henle urtext cover, 2 luthier's maker label, 3 Chladni plates, 4 string-envelope silk windings, 5 velvet violin case lining (assigned), 6 orchestra pit stand lights, 7 riso-printed practice log.
Challengers: metro typographic tiles (competitive), labanotation score (competitive), Saville pulsar sleeve (competitive), character goods catalog (declined: audience), boarding pass and gate board (declined: both axes), Ikeda datamatics (declined: both axes; raise kept: strict black-white data density for numerals).
User-pinned: "anime", "sketchbook", "modern".
Round shown on the Tritone UI drafts canvas (decision page is unreachable from the cloud session).

## Round 3 (14 directions)
User asked for more after round 2 (recorded as a re-roll); asked for Japan-, China- and Korea-inspired directions.
Re-roll 1, assigned index 5. New grounded list: 1 flamed maple back, 2 bow frog (ebony, pearl eye), 3 rosin cake, 4 practice-room door, 5 ebony fingerboard with finger tapes (assigned), 6 festival programme, 7 etude book.
Challengers: split-flap board (competitive), Crouwel grid specimen (competitive), star atlas (competitive), cassette j-card (competitive), Japanese high-density web (declined: user rules out busy), vertical video feed (declined: both axes).
User-pinned: Japan (aizome and sashiko), China (blue-and-white porcelain), Korea (bojagi patchwork).
Extra directions: jazz sleeve, stained glass, Art Deco hall, 8-bit game, Talavera tile, herbarium sheet.

## Decision
User chose round 2, grounded candidate 7, riso-printed practice log ("ok lets go with riso practice log implement it pls").

## Direction contract
THESIS: A tuner printed like a riso practice log: two pitch lines overprinted in blue and red on cream stock, under fluorescent pink fields, with readouts big enough to read from the music stand.
OWN-WORLD: Riso zine and practice-log printing. The world supplies the type (Archivo, heavy 800 for anything read at a distance), a limited ink palette (midnight #1d1d4f, blue #006aa8, red #d0303a, fluorescent pink #ff48b0 on cream #f3efe6), paper grain, halftone dot fields, square corners and 2px ink rules. Layout and controls stay standard Operate: nothing is hidden behind the world.
STORY: Open, play: the note names land in blue and red, each graph draws its pitch line as a two-ink overprint, the pink interval panel names the interval and how far it is from pure and from the tuning. Tap a key on the pad to hear a reference tone.
FIRST VIEWPORT: Pink masthead (wordmark, status, settings, start/pause); the two note readouts; two halftone graphs; the pink interval panel; the 12-key pad with octave and Sustain. Desktop (≥900px): readouts and interval panel side by side, graphs full width, pad in one row.
FORM: Grounded list position 7 (riso-printed practice log), round 2, seed:00f545280005f352. Signature move: misregistered two-ink overprint on each pitch line (main ink plus a thin second ink offset 2px by 1.5px, multiply). Light only: a riso print has no dark edition.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
