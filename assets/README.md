# Assets

- `fonts/archivo-latin.woff2`, `fonts/archivo-latin-ext.woff2`: Archivo (variable), SIL Open Font License, fetched from Google Fonts and served locally so the app works offline.
- `fonts/inter-latin.woff2`, `fonts/inter-latin-ext.woff2`: Inter (variable), copyright 2020 The Inter Project Authors, SIL Open Font License, from the npm package `@fontsource-variable/inter`.
- `voice.js`: the metronome's spoken counts ("one" to "sixteen", "e", "and", "a", "trip", "let") as 16 kHz mono WAV, base64-encoded in a script so they load even from a local file. Generated offline with Pico TTS (`pico2wave`, en-US), trimmed to start at the attack, sped up 1.3× and limited with ffmpeg. No recordings of real people.
