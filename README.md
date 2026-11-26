# Violin Tutor: Stage 1 (3D violin that plays real songs)

A landscape-only web app. Load a song (bundled MusicXML/MIDI or your own upload) and watch a 3D violin play it:
**golden dots** show the finger on the right string, and the **bow** tilts to the sounding string and moves
down-bow or up-bow, with a stroke length that matches each note. Audio is a real sampled violin (VSO2 samples via tonejs-instruments, CC BY 3.0) played through `Tone.Sampler`. You can also link
a YouTube video to play picture-in-picture.

## Run

```bash
npm install
npm run dev            # http://localhost:3000
# or
npm run build && npm start
```

Handy URL options for the player: `/play/<songId>?t=12.5&cam=side|closeup|player&yt=<youtube id or url>`.
To regenerate the starter scores, run `node scripts/make-songs.mjs`.

## How it works

- `lib/musicxml.ts`, `lib/midi.ts`: parse scores into one melody line. MusicXML supports ties, slurs, down-bow
  and up-bow marks, string and fingering hints, tempo changes, chords (top note kept) and `.mxl` zips.
- `lib/fingering.ts`: maps each note to the G/D/A/E string and finger 0 to 4 in 1st position. Unisons use the open
  string. Notes above B5 go to higher positions on E and are labelled with the position. Melodies below G3 are moved
  up by octaves.
- `lib/bowing.ts`: score bow marks win. Slurred notes share one bow. Otherwise the bow alternates, starting with a
  down-bow after a rest. Stroke length is proportional to duration and stays inside the hair.
- `lib/engine.ts`: a single master clock. With no video, the Tone.js Transport is the clock: notes are scheduled
  in ticks at a 60 bpm base, so the tempo slider just scales `bpm`. When a video is linked, the YouTube player's
  `getCurrentTime()` minus the "notes start at" offset is the clock. The violin audio is muted, or kept in sync with the
  video when "play violin audio with video" is on.
- `components/three/FingerboardMath.ts`: model-space constants (L = 328 mm) and the dot formula
  `d = L·(1 − 2^(−n/12))`.
- `components/three/*`: the procedural violin, strings (the sounding string glows), golden and ghost dots, the bow
  (`/models/bow.glb` with a procedural fallback) and the camera presets.

## Swapping in the Sketchfab violin

1. Download "Violin" by Voldepreuss (CC BY 4.0) as glTF/GLB from Sketchfab (you need an account).
2. Compress it: `npx gltf-transform optimize in.glb public/models/violin.glb --compress draco --texture-compress webp`
3. Restart `npm run dev` or rebuild. `next.config.ts` detects the file and the player loads it. The CC BY credit
   appears in the player automatically.
4. Adjust `VIOLIN_GLB_FIT` in `components/three/ViolinModel.tsx` so its strings line up with `FingerboardMath`
   (bridge at y = 0, nut at y = 0.328, top plate facing +Z).

## Known limits (Stage 1)

- The violin is a procedural placeholder until `violin.glb` is added.
- YouTube sync is basic: a manual intro offset, the video as the clock, and playback rates limited to what YouTube
  offers. Videos that block embedding fall back to the violin audio. Nothing is downloaded from YouTube.
- No mic or wait mode yet (that's Stage 2). Uploaded songs are kept in this browser's localStorage only.
