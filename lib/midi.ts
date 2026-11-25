import { Midi } from "@tonejs/midi";
import type { RawNote } from "./types";

/** Parse a MIDI file and return the melody track's notes (times already in seconds). */
export function parseMidi(data: ArrayBuffer): { notes: RawNote[]; title?: string; bpm?: number } {
  const midi = new Midi(data);
  const tracks = midi.tracks.filter((t) => t.notes.length && t.channel !== 9); // skip drums
  if (!tracks.length) throw new Error("This MIDI file has no melody notes.");
  // Prefer a track named like a melody/violin, else the one with the highest average pitch among busy tracks.
  const named = tracks.find((t) => /violin|melody|lead|solo|vocal/i.test(t.name + " " + t.instrument.name));
  const best =
    named ??
    [...tracks].sort((a, b) => score(b) - score(a))[0];
  const notes: RawNote[] = best.notes.map((n) => ({ midi: n.midi, time: n.time, duration: n.duration }));
  return {
    notes,
    title: midi.header.name || best.name || undefined,
    bpm: midi.header.tempos[0]?.bpm,
  };
}

function score(t: { notes: { midi: number }[] }) {
  const avg = t.notes.reduce((a, n) => a + n.midi, 0) / t.notes.length;
  return avg + Math.min(t.notes.length, 200) * 0.05;
}
