import type { RawNote } from "./types";

export interface NoteEventIn {
  midi: number;
  time: number;
  duration: number;
  amp: number;
}

/**
 * Turn (possibly polyphonic) note events into one singable melody line:
 * drop quiet notes and bass, keep the top note when notes overlap ("skyline"),
 * merge tiny gaps between repeated pitches, drop blips.
 */
export function extractMelody(events: NoteEventIn[], opts: { minMidi?: number; maxMidi?: number; minDur?: number } = {}): RawNote[] {
  const minMidi = opts.minMidi ?? 50;
  const maxMidi = opts.maxMidi ?? 100;
  const minDur = opts.minDur ?? 0.08;
  if (!events.length) return [];
  const maxAmp = Math.max(...events.map((e) => e.amp));
  const ev = events
    .filter((e) => e.midi >= minMidi && e.midi <= maxMidi && e.duration >= minDur * 0.75 && e.amp >= maxAmp * 0.18)
    .sort((a, b) => a.time - b.time || b.midi - a.midi);
  // drop overtone "ghosts": a quieter note an octave / 12th / 2 octaves / 17th… above a
  // louder note sounding at the same time
  const HARM = [12, 19, 24, 28, 31, 34, 36];
  const overlap = (a: NoteEventIn, b: NoteEventIn) => Math.min(a.time + a.duration, b.time + b.duration) - Math.max(a.time, b.time);
  const clean = ev.filter(
    (n) => !ev.some((m) => m !== n && m.amp > n.amp * 1.2 && overlap(n, m) > n.duration * 0.6 && HARM.some((h) => Math.abs(n.midi - m.midi - h) <= 1)),
  );
  // skyline: a note survives unless a higher note covers most of it
  const keep: NoteEventIn[] = [];
  for (const n of clean) {
    let covered = false;
    for (const m of clean) {
      if (m === n || m.midi <= n.midi) continue;
      const ov = Math.min(n.time + n.duration, m.time + m.duration) - Math.max(n.time, m.time);
      if (ov > n.duration * 0.5 && m.amp > n.amp * 0.5) {
        covered = true;
        break;
      }
    }
    if (!covered) keep.push(n);
  }
  // make monophonic: trim overlaps (later onset wins), merge repeated pitch with tiny gap
  keep.sort((a, b) => a.time - b.time);
  const out: RawNote[] = [];
  for (const n of keep) {
    const prev = out[out.length - 1];
    if (prev) {
      if (Math.abs(n.time - prev.time) < 0.04) {
        if (n.midi > prev.midi) Object.assign(prev, { midi: n.midi });
        continue;
      }
      if (prev.time + prev.duration > n.time) prev.duration = n.time - prev.time;
      if (prev.midi === n.midi && n.time - (prev.time + prev.duration) < 0.025 && n.amp < 0.3) {
        prev.duration = n.time + n.duration - prev.time;
        continue;
      }
    }
    out.push({ midi: n.midi, time: n.time, duration: n.duration });
  }
  return out.filter((n) => n.duration >= minDur);
}

/** Best tempo (bpm) and phase for a list of onsets: maximize how many land near an 8th-note grid. */
export function estimateTempo(onsets: number[]): { bpm: number; phase: number } {
  if (onsets.length < 4) return { bpm: 90, phase: onsets[0] ?? 0 };
  let best = { bpm: 90, phase: 0, score: -1 };
  for (let bpm = 56; bpm <= 176; bpm += 1) {
    const grid = 60 / bpm / 2;
    for (let k = 0; k < 12; k++) {
      const phase = onsets[0] + (k / 12 - 0.5) * grid;
      let score = 0;
      for (const t of onsets) {
        const d = (t - phase) / grid;
        const err = Math.abs(d - Math.round(d)) * grid; // seconds off the grid
        score += Math.exp(-((err / 0.035) ** 2));
      }
      // mild preference for moderate tempi (avoid double/half time picks)
      score *= 1 - Math.abs(bpm - 100) / 400;
      if (score > best.score) best = { bpm, phase, score };
    }
  }
  return { bpm: best.bpm, phase: best.phase };
}

/** Snap a melody to a 16th-note grid of the given tempo. */
export function quantizeMelody(notes: RawNote[], bpm: number, phase = 0, division = 4): RawNote[] {
  const g = 60 / bpm / division;
  const out: RawNote[] = [];
  let lastK = -1;
  for (const n of notes) {
    let k = Math.round((n.time - phase) / g);
    if (k <= lastK) k = lastK + 1;
    const len = Math.max(1, Math.round(n.duration / g));
    out.push({ ...n, time: Math.max(0, k * g), duration: len * g * 0.97 });
    lastK = k;
  }
  // trim overlaps created by snapping
  for (let i = 0; i < out.length - 1; i++) {
    const room = out[i + 1].time - out[i].time;
    if (out[i].duration > room) out[i].duration = room * 0.97;
  }
  return out;
}
