# Assets

- `fonts/archivo-latin.woff2`, `fonts/archivo-latin-ext.woff2`: Archivo (variable), SIL Open Font License, fetched from Google Fonts and served locally so the app works offline.
- `fonts/inter-latin.woff2`, `fonts/inter-latin-ext.woff2`: Inter (variable), copyright 2020 The Inter Project Authors, SIL Open Font License, from the npm package `@fontsource-variable/inter`.
- `voice.js`: the metronome's spoken counts ("one" to "sixteen", "e", "and", "a", "trip", "let") as 16 kHz mono WAV, base64-encoded in a script so they load even from a local file. Generated offline with Pico TTS (`pico2wave`, en-US), trimmed to start at the attack, sped up 1.3× and limited with ffmpeg. No recordings of real people.
- `sounds.js`: the metronome's recorded sounds, 44.1 kHz mono, one byte a sample, base64-encoded in a script so they load even from a local file. Each hit was cut out of its recording, shortened, and adjusted in pitch, tone and level. They come from:
  - pendulum tick, also the plain beats of the accent bell: "Ticking_clock.wav" by Adam_N on Freesound, CC0 (public domain), taken from the ESC-10 part of ESC-50 by Karol J. Piczak, CC BY 3.0.
  - woodblock, claves and the accent bell: FluidR3 GM, copyright 2000-2002, 2008 Frank Wen, MIT License. The licence asks for its notice in every copy, so it is at the top of the file, and Sound credits in the metronome's settings names it.
  - rimshot, kick and snare: Big Rusty Drums by Karoryfer Samples, CC0.
  - cowbell and shaker: Versilian Community Sample Library (VCSL) by Versilian Studios, CC0.
  - hi-hat: Virtuosity Drums by Versilian Studios and Karoryfer Samples, CC0.
