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
