// Run: npx tsx tests/arrange.test.ts
import { CATALOG } from "../lib/catalog";
import { LESSONS } from "../lib/lessons";
import { parseNotation } from "../lib/notation";
import { buildSong } from "../lib/songs";
import { arrange } from "../lib/arrange";
import { midiToName } from "../lib/fingering";

let fail = 0;
const items = [...CATALOG.filter((c) => c.notation).map((c) => ({ id: c.id, n: c.notation!, bpm: c.bpm ?? 90, tonic: c.tonic })), ...LESSONS.map((l) => ({ id: l.id, n: l.notation, bpm: l.bpm, tonic: l.tonic }))];
for (const it of items) {
  try {
    const s = buildSong(it.id, it.id, "t", parseNotation(it.n, it.bpm), { bpm: it.bpm, tonic: it.tonic });
    const e = arrange(s, "easy"), m = arrange(s, "medium");
    const hi = Math.max(...e.notes.map((n) => n.midi));
    const ok = e.notes.every((n) => n.position === 1) && m.notes.every((n) => n.position === 1) && e.notes.length <= s.notes.length && hi <= 81;
    if (!ok) fail++;
    console.log(ok ? "PASS" : "FAIL", it.id.padEnd(24), `orig ${s.notes.length} notes ${s.duration.toFixed(1)}s · medium ${m.notes.length} (shift ${m.transposed}) · easy ${e.notes.length} (shift ${e.transposed}, top ${midiToName(hi)})`);
  } catch (err) {
    fail++;
    console.log("FAIL", it.id, String(err));
  }
}
// a fast, high, awkward-key line must come out simpler
const raw = parseNotation("Eb6:0.25 F6:0.25 G6:0.25 Ab6:0.25 Bb6:1 Ab6:0.5 G6:0.5 F6:1 Eb6:2", 120);
const s = buildSong("x", "x", "t", raw, { bpm: 120 });
const e = arrange(s, "easy");
const ok = e.notes.length < s.notes.length && e.notes.every((n) => n.position === 1);
console.log(ok ? "PASS" : "FAIL", "hard line simplified", s.notes.map((n) => n.name).join(" "), "->", e.notes.map((n) => n.name).join(" "), "shift", e.transposed);
if (!ok) fail++;
process.exit(fail ? 1 : 0);
