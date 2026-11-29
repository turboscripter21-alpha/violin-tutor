import type { RawNote, Song } from "./types";
import { parseMidi } from "./midi";
import { parseMusicXml, unzipMxl } from "./musicxml";
import { fitToViolin } from "./fingering";
import { mapNotes, monophonic } from "./bowing";
import { getCatalogEntry } from "./catalog";
import { getLesson } from "./lessons";
import { parseNotation } from "./notation";

export function buildSong(
  id: string,
  title: string,
  source: string,
  raw: RawNote[],
  extra: { composer?: string; bpm?: number; tonic?: number; noTrim?: boolean } = {},
): Song {
  const mono = monophonic(raw);
  if (!mono.length) throw new Error("No playable melody notes found.");
  const t0 = !extra.noTrim && mono[0].time > 2 ? mono[0].time - 0.5 : 0; // trim long silent intros
  const shifted = mono.map((n) => ({ ...n, time: n.time - t0 }));
  const { notes, shift } = fitToViolin(shifted);
  const mapped = mapNotes(notes);
  const last = mapped[mapped.length - 1];
  return {
    id,
    title,
    source,
    composer: extra.composer,
    bpm: extra.bpm,
    transposed: shift,
    tonic: extra.tonic ?? mapped[mapped.length - 1].midi % 12, // melodies usually end on the tonic
    duration: last.time + last.duration,
    notes: mapped,
  };
}

export async function parseScoreFile(name: string, data: ArrayBuffer, id: string): Promise<Song> {
  const lower = name.toLowerCase();
  if (lower.endsWith(".mid") || lower.endsWith(".midi")) {
    const m = parseMidi(data);
    return buildSong(id, m.title || stripExt(name), "MIDI", m.notes, { bpm: m.bpm });
  }
  let xml: string;
  if (lower.endsWith(".mxl")) xml = await unzipMxl(data);
  else xml = new TextDecoder().decode(data);
  const x = parseMusicXml(xml);
  return buildSong(id, x.title || stripExt(name), "MusicXML", x.notes, { composer: x.composer, bpm: x.bpm });
}

const stripExt = (n: string) => n.replace(/\.[^.]+$/, "");

const UPLOAD_PREFIX = "violin-tutor:upload:";

export function saveUploadedSong(song: Song) {
  localStorage.setItem(UPLOAD_PREFIX + song.id, JSON.stringify({ ...song, savedAt: Date.now() }));
}

export async function loadSong(id: string): Promise<Song> {
  if (id.startsWith("upload-") || id.startsWith("lib-")) {
    const raw = localStorage.getItem(UPLOAD_PREFIX + id);
    if (!raw) throw new Error("This song is not saved on this device any more. Import it again from the home page.");
    return JSON.parse(raw) as Song;
  }
  if (id.startsWith("lesson-")) {
    const l = getLesson(id);
    if (!l) throw new Error(`Unknown lesson "${id}".`);
    const s = buildSong(id, l.title, "Lesson", parseNotation(l.notation, l.bpm), { bpm: l.bpm, tonic: l.tonic });
    return { ...s, level: l.level };
  }
  const entry = getCatalogEntry(id);
  if (!entry) throw new Error(`Unknown song "${id}".`);
  if (entry.notation) {
    const s = buildSong(id, entry.title, "Built-in", parseNotation(entry.notation, entry.bpm ?? 90), { bpm: entry.bpm, tonic: entry.tonic });
    return { ...s, level: entry.level };
  }
  const res = await fetch(`/songs/${entry.file}`);
  if (!res.ok) throw new Error(`Could not load ${entry.file}`);
  const song = await parseScoreFile(entry.file!, await res.arrayBuffer(), id);
  return { ...song, title: entry.title, level: entry.level, tonic: entry.tonic ?? song.tonic };
}

/** All songs saved on this device (uploads, imports, edited copies), newest first. */
export function listLibrary(): Song[] {
  const out: Song[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k?.startsWith(UPLOAD_PREFIX)) continue;
      try {
        out.push(JSON.parse(localStorage.getItem(k)!) as Song);
      } catch {}
    }
  } catch {}
  return out.sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
}
export function deleteFromLibrary(id: string) {
  localStorage.removeItem(UPLOAD_PREFIX + id);
}
