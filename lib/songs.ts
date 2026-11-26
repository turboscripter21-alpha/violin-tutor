import type { RawNote, Song } from "./types";
import { parseMidi } from "./midi";
import { parseMusicXml, unzipMxl } from "./musicxml";
import { fitToViolin } from "./fingering";
import { mapNotes, monophonic } from "./bowing";
import { getCatalogEntry } from "./catalog";

export function buildSong(
  id: string,
  title: string,
  source: string,
  raw: RawNote[],
  extra: { composer?: string; bpm?: number } = {},
): Song {
  const mono = monophonic(raw);
  if (!mono.length) throw new Error("No playable melody notes found.");
  const t0 = mono[0].time > 2 ? mono[0].time - 0.5 : 0; // trim long silent intros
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
    tonic: mapped[mapped.length - 1].midi % 12, // melodies usually end on the tonic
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
  localStorage.setItem(UPLOAD_PREFIX + song.id, JSON.stringify(song));
}

export async function loadSong(id: string): Promise<Song> {
  if (id.startsWith("upload-")) {
    const raw = localStorage.getItem(UPLOAD_PREFIX + id);
    if (!raw) throw new Error("This uploaded song is not on this device any more. Upload it again from the home page.");
    return JSON.parse(raw) as Song;
  }
  const entry = getCatalogEntry(id);
  if (!entry) throw new Error(`Unknown song "${id}".`);
  const res = await fetch(`/songs/${entry.file}`);
  if (!res.ok) throw new Error(`Could not load ${entry.file}`);
  const song = await parseScoreFile(entry.file, await res.arrayBuffer(), id);
  return { ...song, title: entry.title };
}
