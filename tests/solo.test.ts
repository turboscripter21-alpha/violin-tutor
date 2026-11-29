// Run: npx tsx tests/solo.test.ts <wav 44.1k mono>
import fs from "node:fs";
import { runSolo } from "../lib/soloTrack";
import { songFromEvents } from "../lib/importSong";
const buf = fs.readFileSync(process.argv[2] ?? "/workspace/vt-test/twinkle-solo.wav");
const pcm = new Int16Array(buf.buffer, buf.byteOffset + 44, (buf.length - 44) / 2);
const sr = buf.readUInt32LE(24);
// naive resample to 22050
const ratio = sr / 22050;
const audio = new Float32Array(Math.floor(pcm.length / ratio));
for (let i = 0; i < audio.length; i++) audio[i] = pcm[Math.floor(i * ratio)] / 32768;
const ev = runSolo(audio);
console.log("events", ev.length, ev.slice(0, 12).map((e) => `${e.midi}@${e.time.toFixed(2)}+${e.duration.toFixed(2)}`).join(" "));
const s = songFromEvents(ev, { id: "x", title: "x", source: "t" });
console.log("song", s.notes.length, "bpm", s.bpm, s.notes.slice(0, 16).map((n) => n.name).join(" "));
