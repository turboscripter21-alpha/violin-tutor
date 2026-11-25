import type { Note } from "./types";

/** Index of the last note starting at or before t (or -1). Binary search. */
export function noteIndexAt(notes: Note[], t: number): number {
  let lo = 0;
  let hi = notes.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (notes[mid].time <= t + 0.005) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

export interface NoteState {
  index: number; // last started note (-1 before the first)
  current: Note | null; // note sounding now (null in a rest)
  next: Note | null;
  progress: number; // 0..1 through the current note
}

const GRACE = 0.04;
export function noteStateAt(notes: Note[], t: number): NoteState {
  const i = noteIndexAt(notes, t);
  const n = i >= 0 ? notes[i] : null;
  const sounding = n && t < n.time + n.duration + GRACE ? n : null;
  return {
    index: i,
    current: sounding,
    next: notes[i + 1] ?? null,
    progress: sounding ? Math.min(1, Math.max(0, (t - sounding.time) / sounding.duration)) : 0,
  };
}
