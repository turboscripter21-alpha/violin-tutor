// Run: npx tsx tests/ai.test.ts <wav>   (needs the app on localhost:3210 for the model)
import fs from "node:fs";
import * as tf from "@tensorflow/tfjs";
import { BasicPitch, outputToNotesPoly, addPitchBendsToNoteEvents, noteFramesToTime } from "@spotify/basic-pitch";
import { extractMelody } from "../lib/melody";
import { songFromEvents } from "../lib/importSong";
(async () => {
  await tf.setBackend("cpu");
  const buf = fs.readFileSync(process.argv[2] ?? "/workspace/vt-test/twinkle-mix.wav");
  const pcm = new Int16Array(buf.buffer, buf.byteOffset + 44, (buf.length - 44) / 2);
  const ratio = buf.readUInt32LE(24) / 22050;
  const audio = new Float32Array(Math.floor(pcm.length / ratio));
  for (let i = 0; i < audio.length; i++) audio[i] = pcm[Math.floor(i * ratio)] / 32768;
  const bp = new BasicPitch(tf.loadGraphModel("http://localhost:3210/models/basic-pitch/model.json"));
  const F: number[][] = [], O: number[][] = [], C: number[][] = [];
  await bp.evaluateModel(audio, (f, o, c) => { F.push(...f); O.push(...o); C.push(...c); }, () => {});
  const ev = noteFramesToTime(addPitchBendsToNoteEvents(C, outputToNotesPoly(F, O, 0.5, 0.3, 11, true, null, null, true))).map((n) => ({ midi: n.pitchMidi, time: n.startTimeSeconds, duration: n.durationSeconds, amp: n.amplitude }));
  fs.writeFileSync("/tmp/ai-events.json", JSON.stringify(ev));
  ev.sort((a, b) => a.time - b.time);
  console.log("events", ev.length, ev.slice(0, 30).map((e) => `${e.midi}@${e.time.toFixed(2)}+${e.duration.toFixed(2)}a${e.amp.toFixed(2)}`).join(" "));
  const mel = extractMelody(ev);
  console.log("melody", mel.length, mel.slice(0, 20).map((n) => n.midi).join(" "));
  const s = songFromEvents(ev, { id: "x", title: "x", source: "t" });
  console.log("song", s.notes.length, s.bpm, s.notes.map((n) => n.midi).join(" "));
})();
