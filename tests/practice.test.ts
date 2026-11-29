// Run: npx tsx tests/practice.test.ts
import { PracticeSession } from "../lib/practice";
import type { Note } from "../lib/types";
import type { MicSnapshot } from "../lib/mic";

const mk = (midis: number[], d = 0.5): Note[] =>
  midis.map((m, i) => ({ midi: m, time: i * d, duration: d, index: i } as unknown as Note));

function simulate(notes: Note[], opts: { wait: boolean; cents?: number; lateMs?: number; gapMs?: number; skip?: number[] }) {
  const ps = new PracticeSession(notes, notes.at(-1)!.time + notes.at(-1)!.duration);
  ps.waitMode = opts.wait;
  ps.start(0);
  let seg = 0, segStart = 0, t = 1000;
  const dt = 20;
  const end = (ps.duration + 1) * 1000;
  for (let ms = 0; ms < end * 2 && !ps.finished; ms += dt) {
    t += dt;
    const songMs = ms - (opts.lateMs ?? 0);
    const idx = notes.findIndex((n) => songMs >= n.time * 1000 && songMs < (n.time + n.duration) * 1000 - (opts.gapMs ?? 60));
    let s: MicSnapshot;
    if (idx >= 0 && !opts.skip?.includes(idx)) {
      const startMs = notes[idx].time * 1000;
      if (songMs - startMs < dt) { seg++; segStart = t; }
      const m = notes[idx].midi + (opts.cents ?? 0) / 100;
      s = { t, voiced: true, freq: 440 * 2 ** ((m - 69) / 12), midi: m, clarity: 0.95, rms: 0.1, segId: seg, segStart };
    } else s = { t, voiced: false, freq: 0, midi: 0, clarity: 0, rms: 0, segId: seg, segStart };
    ps.tick(dt / 1000, s);
  }
  return ps.summary();
}
let fail = 0;
const check = (name: string, ok: boolean, info: unknown) => { console.log(ok ? "PASS" : "FAIL", name, JSON.stringify(info)); if (!ok) fail++; };
const notes = mk([55, 55, 62, 62, 64, 64, 62, 60]);
let s = simulate(notes, { wait: false });
check("play-along perfect", s.accuracy === 100 && (s.timing ?? 0) >= 85, { acc: s.accuracy, timing: s.timing });
s = simulate(notes, { wait: false, cents: 45 });
check("play-along 45c sharp misses at normal", s.accuracy === 0, { acc: s.accuracy, avg: s.avgCents });
s = simulate(notes, { wait: false, lateMs: 300 });
check("play-along 300ms late -> timing poor", (s.timing ?? 100) < 50, { acc: s.accuracy, timing: s.timing });
s = simulate(notes, { wait: false, skip: [2, 3] });
check("play-along skipped notes missed", s.accuracy === 75, { acc: s.accuracy });
s = simulate(notes, { wait: true });
check("wait mode repeated notes all accepted", s.played === 8 && s.accuracy === 100, s);
{
  // one long G with no re-bow must not satisfy two repeated G notes
  const ps = new PracticeSession(mk([55, 55, 62]), 1.5);
  ps.waitMode = true; ps.start(0);
  for (let ms = 0, t = 1000; ms < 3000; ms += 20, t += 20)
    ps.tick(0.02, { t, voiced: true, freq: 196, midi: 55, clarity: 0.95, rms: 0.1, segId: 1, segStart: 1000 });
  check("held note needs re-bow for repeat", ps.target === 1 && ps.feedback.needsReattack, { target: ps.target, re: ps.feedback.needsReattack });
}
process.exit(fail ? 1 : 0);
