import fs from "node:fs";
import { songFromEvents } from "/workspace/violin-tutor/lib/importSong";
const ev = JSON.parse(fs.readFileSync("/tmp/ai-events.json", "utf8"));
const truth = JSON.parse(fs.readFileSync("/tmp/twinkle.json", "utf8")).map((n: number[]) => n[0]);
const s = songFromEvents(ev, { id: "x", title: "x", source: "t" });
const got = s.notes.map((n) => n.midi);
const lcs = (a: number[], b: number[]) => { const d = Array(b.length + 1).fill(0); for (const x of a) { let p = 0; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = x === b[j - 1] ? p + 1 : Math.max(d[j], d[j - 1]); p = t; } } return d[b.length]; };
console.log(got.length, s.bpm, Math.round((lcs(got, truth) / truth.length) * 100) + "%", got.join(" "));
