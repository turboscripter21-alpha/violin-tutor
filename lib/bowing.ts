import type { BowDir, Note, RawNote } from "./types";
import { fingerNote, midiToName } from "./fingering";

/** Usable hair as a 0..1 fraction (0 = frog, 1 = tip). */
const FROG = 0.06;
const TIP = 0.94;
/** Bow travel per second of note at 100% tempo (fraction of the bow). */
const SPEED = 0.42;
const MIN_STROKE = 0.1;
const MAX_STROKE = 0.85;
/** A gap longer than this (seconds) counts as a rest and resets to down-bow. */
const REST_GAP = 0.3;

/**
 * Bowing rules (Stage 1):
 * 1. A down-bow / up-bow mark in the score wins.
 * 2. Notes in the same slur share one bow direction (one continuous stroke).
 * 3. Otherwise alternate per note, starting down-bow after a rest / at a phrase start.
 * Stroke length is proportional to duration (whole slur for slurred groups).
 */
export function mapNotes(raw: RawNote[]): Note[] {
  // Group into bow strokes
  const strokes: { notes: RawNote[]; dir: BowDir }[] = [];
  let lastDir: BowDir = "up";
  let prevEnd = -Infinity;
  for (let i = 0; i < raw.length; i++) {
    const n = raw[i];
    const prev = raw[i - 1];
    const afterRest = n.time - prevEnd > REST_GAP;
    const sameSlur =
      prev && n.slur !== undefined && prev.slur === n.slur && !afterRest && !n.bowMark;
    if (sameSlur) {
      strokes[strokes.length - 1].notes.push(n);
    } else {
      let dir: BowDir = n.bowMark ?? (afterRest ? "down" : lastDir === "down" ? "up" : "down");
      if (i === 0 && !n.bowMark) dir = "down";
      strokes.push({ notes: [n], dir });
      lastDir = dir;
    }
    prevEnd = n.time + n.duration;
  }

  const out: Note[] = [];
  let pos = FROG + 0.02; // bow contact point
  for (const s of strokes) {
    const total = s.notes.reduce((a, n) => a + n.duration, 0);
    let len = Math.min(MAX_STROKE, Math.max(MIN_STROKE, total * SPEED));
    // Keep strokes inside the hair: re-centre the bow if we'd run out.
    if (s.dir === "down") {
      if (pos + len > TIP) {
        if (len > TIP - FROG) len = TIP - FROG;
        pos = Math.max(FROG, TIP - len);
      }
    } else {
      if (pos - len < FROG) {
        if (len > TIP - FROG) len = TIP - FROG;
        pos = Math.min(TIP, FROG + len);
      }
    }
    const sign = s.dir === "down" ? 1 : -1;
    for (const r of s.notes) {
      const part = total > 0 ? (len * r.duration) / total : len / s.notes.length;
      const f = fingerNote(r.midi, { string: r.stringHint, finger: r.fingerHint });
      out.push({
        ...r,
        index: out.length,
        name: midiToName(r.midi),
        string: f.string,
        stringIndex: f.stringIndex,
        finger: f.finger,
        position: f.position,
        semitones: f.semitones,
        outOfRange: f.outOfRange,
        bow: s.dir,
        bowStart: pos,
        bowEnd: pos + sign * part,
      });
      pos += sign * part;
    }
  }
  return out;
}

/** Keep one melody line: sort, keep the highest of simultaneous notes, trim overlaps. */
export function monophonic(notes: RawNote[]): RawNote[] {
  const sorted = [...notes].sort((a, b) => a.time - b.time || b.midi - a.midi);
  const out: RawNote[] = [];
  for (const n of sorted) {
    const prev = out[out.length - 1];
    if (prev && Math.abs(n.time - prev.time) < 0.02) continue; // chord: keep top note
    if (prev && prev.time + prev.duration > n.time) prev.duration = Math.max(0.03, n.time - prev.time);
    if (n.duration < 0.03) continue;
    out.push({ ...n });
  }
  return out;
}
