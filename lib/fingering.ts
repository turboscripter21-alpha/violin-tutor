import type { RawNote, StringName } from "./types";

export const STRINGS: StringName[] = ["G", "D", "A", "E"];
/** Open string MIDI numbers: G3, D4, A4, E5. */
export const OPEN_MIDI = [55, 62, 69, 76];
export const LOWEST = 55;
/** Highest note playable in first position (4th finger on the E string). */
export const FIRST_POSITION_MAX = 83; // B5

const NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export function midiToName(midi: number): string {
  return `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

/** First-position finger for n semitones above an open string (0..7). */
export function firstPositionFinger(n: number): number {
  if (n <= 0) return 0;
  if (n <= 2) return 1; // low/high 1
  if (n <= 4) return 2; // low/high 2
  if (n <= 6) return 3; // 3 / high 3
  return 4; // n = 7 (only used on the E string, B5)
}

/**
 * Semitone of finger 1 in each position, relative to the open string.
 * 1st pos: 1st finger = whole tone, 3rd pos: a 4th, 5th pos: an octave - 3, 7th: octave.
 */
const POSITION_BASE: Record<number, number> = { 1: 2, 2: 3, 3: 5, 4: 7, 5: 8, 6: 10, 7: 12, 8: 14 };

export interface Fingering {
  stringIndex: number;
  string: StringName;
  finger: number;
  position: number;
  semitones: number;
  outOfRange: boolean;
}

/**
 * Map a pitch to a violin string + finger.
 * Rule: first position on the highest string whose open pitch is <= the note
 * (which makes unisons like D4/A4/E5 use the open string). Notes above B5 go to
 * the E string in the lowest higher position that reaches them.
 */
export function fingerNote(midi: number, hint?: { string?: StringName; finger?: number }): Fingering {
  if (hint?.string) {
    const si = STRINGS.indexOf(hint.string);
    const n = midi - OPEN_MIDI[si];
    if (n >= 0) {
      const finger = hint.finger ?? (n <= 7 ? firstPositionFinger(n) : higherPosition(n).finger);
      const position = n <= 7 ? 1 : higherPosition(n).position;
      return { stringIndex: si, string: hint.string, finger, position, semitones: n, outOfRange: n > 7 };
    }
  }
  let si = 0;
  for (let i = 0; i < 4; i++) if (OPEN_MIDI[i] <= midi) si = i;
  const n = midi - OPEN_MIDI[si];
  if (si < 3 || n <= 7) {
    return { stringIndex: si, string: STRINGS[si], finger: firstPositionFinger(n), position: 1, semitones: n, outOfRange: false };
  }
  const hp = higherPosition(n);
  return { stringIndex: 3, string: "E", finger: hp.finger, position: hp.position, semitones: n, outOfRange: true };
}

function higherPosition(n: number): { position: number; finger: number } {
  for (const pos of [2, 3, 4, 5, 6, 7, 8]) {
    const base = POSITION_BASE[pos];
    const off = n - base; // 0 => finger 1
    if (off <= 5) {
      const finger = off <= 0 ? 1 : off <= 2 ? 2 : off <= 3 ? 3 : 4;
      return { position: pos, finger };
    }
  }
  return { position: 8, finger: 4 };
}

/** Shift a melody by whole octaves so its lowest note is not below open G. */
export function fitToViolin(notes: RawNote[]): { notes: RawNote[]; shift: number } {
  if (!notes.length) return { notes, shift: 0 };
  const min = Math.min(...notes.map((n) => n.midi));
  const max = Math.max(...notes.map((n) => n.midi));
  let shift = 0;
  while (min + shift < LOWEST) shift += 12;
  // If the tune sits very high (beyond 5th position) bring it down while it still fits.
  while (max + shift > 95 && min + shift - 12 >= LOWEST) shift -= 12;
  return { notes: shift ? notes.map((n) => ({ ...n, midi: n.midi + shift })) : notes, shift };
}

const SARGAM = ["Sa", "Re♭", "Re", "Ga♭", "Ga", "Ma", "Ma♯", "Pa", "Dha♭", "Dha", "Ni♭", "Ni"];
/** Indian sargam name relative to the tonic (Sa); komal notes shown with ♭, tivra Ma with ♯. */
export function sargamName(midi: number, tonic = 0): string {
  return SARGAM[(((midi - tonic) % 12) + 12) % 12];
}
