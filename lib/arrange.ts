import type { Note, RawNote, Song } from "./types";
import { mapNotes } from "./bowing";
import { FIRST_POSITION_MAX, LOWEST } from "./fingering";

export type Arrangement = "easy" | "medium" | "original";
export const ARRANGEMENTS: { id: Arrangement; label: string; hint: string }[] = [
  { id: "easy", label: "Easy", hint: "Simple rhythm (one note per beat), first position, friendly key, no slurs" },
  { id: "medium", label: "Medium", hint: "Real rhythm on an 8th-note grid, first position, friendly key" },
  { id: "original", label: "Original", hint: "Every note exactly as written" },
];

/** Major keys that sit well under the fingers in first position, with a small preference order. */
const FRIENDLY_KEYS: { pc: number; cost: number }[] = [
  { pc: 2, cost: 0 }, // D major: open D & A strings, 1st finger pattern
  { pc: 7, cost: 0.05 }, // G major
  { pc: 9, cost: 0.1 }, // A major
  { pc: 0, cost: 0.35 }, // C major
];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];

/** Seconds per beat: the score tempo, or a guess from the most common gap between notes. */
export function beatSeconds(song: Song): number {
  if (song.bpm && song.bpm > 20) return 60 / song.bpm;
  const iois = song.notes.slice(1).map((n, i) => n.time - song.notes[i].time).filter((d) => d > 0.08);
  if (!iois.length) return 0.6;
  const sorted = [...iois].sort((a, b) => a - b);
  let b = sorted[sorted.length >> 1];
  while (b < 0.4) b *= 2;
  while (b > 1.1) b /= 2;
  return b;
}

/** Cost of playing these pitches in first position, in a friendly key. */
function keyCost(midis: number[], shift: number, easy: boolean): number {
  let cost = Math.abs(shift) * 0.02;
  const max = easy ? 81 : FIRST_POSITION_MAX; // easy: avoid the stretched 4th finger on E (B5)
  for (const m0 of midis) {
    const m = m0 + shift;
    if (m < LOWEST) return Infinity;
    if (m > max) cost += 4;
  }
  // best friendly key for the shifted melody (major, or its relative minor)
  let best = Infinity;
  for (const k of FRIENDLY_KEYS) {
    for (const [scale, rel] of [
      [MAJOR, 0],
      [MINOR, 9],
    ] as const) {
      const tonic = (k.pc + rel) % 12;
      let out = 0;
      for (const m0 of midis) if (!scale.includes((((m0 + shift - tonic) % 12) + 12) % 12)) out++;
      best = Math.min(best, k.cost * midis.length * 0.1 + out);
    }
  }
  return cost + best;
}

/** Transpose (in semitones) that puts the tune in a friendly first-position key. */
export function friendlyShift(notes: RawNote[], easy = false): number {
  const midis = notes.map((n) => n.midi);
  let bestShift = 0;
  let best = keyCost(midis, 0, easy) - 0.5; // small bias towards leaving the tune where it is
  for (let s = -36; s <= 24; s++) {
    if (s === 0) continue;
    const c = keyCost(midis, s, easy);
    if (c < best) {
      best = c;
      bestShift = s;
    }
  }
  return bestShift;
}

const toRaw = (n: Note): RawNote => ({ midi: n.midi, time: n.time, duration: n.duration, slur: n.slur, bowMark: n.bowMark });

/**
 * Snap a melody to a grid of `grid` seconds, one note per slot.
 * With `shiftCollisions` a note that lands on a taken slot moves to the next free one
 * (so a dotted-8th + 16th pair becomes two 8ths); otherwise it is dropped (simpler).
 */
function quantize(notes: RawNote[], grid: number, keepSlurs: boolean, shiftCollisions: boolean): RawNote[] {
  const placed: { k: number; n: RawNote }[] = [];
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    let k = Math.round(n.time / grid);
    const last = placed[placed.length - 1];
    if (last && k <= last.k) {
      if (!shiftCollisions) continue;
      k = last.k + 1;
      const next = notes[i + 1];
      if (next && Math.round(next.time / grid) < k) continue; // no room: drop it
    }
    placed.push({ k, n });
  }
  return placed.map(({ k, n }, i) => {
    const next = placed[i + 1]?.k;
    const endK = Math.max(k + 1, Math.round((n.time + n.duration) / grid));
    const len = Math.max(1, (next !== undefined ? Math.min(next, endK) : endK) - k);
    return { midi: n.midi, time: k * grid, duration: len * grid * 0.97, slur: keepSlurs ? n.slur : undefined, bowMark: n.bowMark };
  });
}

/** Bring notes above `max` down an octave (and below open G up an octave). */
function foldRange(notes: RawNote[], max: number): RawNote[] {
  return notes.map((n) => {
    let m = n.midi;
    while (m > max && m - 12 >= LOWEST) m -= 12;
    while (m < LOWEST) m += 12;
    return m === n.midi ? n : { ...n, midi: m };
  });
}

/**
 * Build an Easy / Medium version of a song.
 * - Easy: one note per beat (the note on each beat wins), first position without the
 *   stretched 4th finger, a friendly key (D/G/A/C major), separate bows (no slurs).
 * - Medium: rhythm kept on an 8th-note grid, first position, friendly key, slurs kept.
 */
export function arrange(song: Song, kind: Arrangement): Song {
  if (kind === "original" || !song.notes.length) return song;
  const easy = kind === "easy";
  const beat = beatSeconds(song);
  let raw = song.notes.map(toRaw);
  const shift = friendlyShift(raw, easy);
  if (shift) raw = raw.map((n) => ({ ...n, midi: n.midi + shift }));
  raw = foldRange(raw, easy ? 81 : FIRST_POSITION_MAX);
  raw = quantize(raw, easy ? beat : beat / 2, !easy, !easy);
  if (easy) {
    // merge a run of 3+ identical quick repeats into longer notes? keep it simple:
    // just drop notes shorter than one beat that the grid may have created
    raw = raw.filter((n) => n.duration > beat * 0.5);
  }
  const notes = mapNotes(raw);
  const last = notes[notes.length - 1];
  return {
    ...song,
    id: song.id,
    notes,
    duration: last.time + last.duration,
    transposed: (song.transposed ?? 0) + shift,
    tonic: song.tonic !== undefined ? (((song.tonic + shift) % 12) + 12) % 12 : undefined,
    arrangement: kind,
  };
}
