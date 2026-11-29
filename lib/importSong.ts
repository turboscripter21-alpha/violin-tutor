import type { Song } from "./types";
import { buildSong } from "./songs";
import { estimateTempo, extractMelody, quantizeMelody, type NoteEventIn } from "./melody";
import { CATALOG } from "./catalog";

/** Build a playable song from transcribed note events. */
export function songFromEvents(events: NoteEventIn[], opts: { id: string; title: string; source: string; youtube?: string; recordStartVideoTime?: number }): Song {
  const melody = extractMelody(events);
  if (melody.length < 3) throw new Error("Couldn't hear a clear melody. Try a clip where the tune is louder, or use Solo mode for a single instrument.");
  const { bpm, phase } = estimateTempo(melody.map((n) => n.time));
  const q = quantizeMelody(melody, bpm, phase);
  const song = buildSong(opts.id, opts.title, opts.source, q, { bpm, noTrim: true });
  return {
    ...song,
    youtube: opts.youtube,
    videoOffset: opts.youtube !== undefined ? Math.max(0, (opts.recordStartVideoTime ?? 0) + phase) : undefined,
  };
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\b(official|video|audio|lyrics?|lyrical|full|song|hd|4k|cover|violin|piano|instrumental|version|music|ft|feat)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Built-in songs whose titles share words with a video title (best first). */
export function matchCatalog(title: string) {
  const words = new Set(norm(title).split(" ").filter((w) => w.length > 2));
  return CATALOG.map((c) => {
    const cw = norm(c.title).split(" ").filter((w) => w.length > 2);
    const hit = cw.filter((w) => words.has(w)).length;
    return { c, score: cw.length ? hit / cw.length : 0 };
  })
    .filter((x) => x.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.c);
}
