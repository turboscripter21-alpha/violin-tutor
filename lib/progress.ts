import type { Song } from "./types";
import type { NoteResult, PracticeSummary } from "./practice";

/** Local practice history: sessions, a per-fingerboard-spot mistake map and practice days. */
export interface SessionRecord {
  songId: string;
  title: string;
  date: string; // ISO
  mode: "wait" | "play";
  arrangement?: string;
  accuracy: number;
  timing: number | null;
  notes: number;
  minutes: number;
}
export interface HeatCell {
  n: number; // notes played on this spot
  miss: number; // wrong first tries / out of tune
  cents: number; // sum of |cents| (for the average)
}
export interface Progress {
  v: 1;
  sessions: SessionRecord[];
  heat: Record<string, HeatCell>; // "<stringIndex>:<semitones above open>"
  days: Record<string, number>; // "YYYY-MM-DD" (local) -> minutes
}

const KEY = "vt-progress";
const empty = (): Progress => ({ v: 1, sessions: [], heat: {}, days: {} });

export function loadProgress(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || "null");
    return p && p.v === 1 ? { ...empty(), ...p } : empty();
  } catch {
    return empty();
  }
}
export function saveProgress(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    window.dispatchEvent(new Event("vt-progress"));
  } catch {}
}

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function recordSession(song: Song, sm: PracticeSummary, results: (NoteResult | undefined)[]) {
  if (!sm.played) return;
  const p = loadProgress();
  const minutes = Math.max(0.2, (song.duration / Math.max(0.25, sm.rate) + ((sm.avgWaitMs ?? 0) * sm.played) / 1000) / 60);
  p.sessions.push({
    songId: song.id,
    title: song.title,
    date: new Date().toISOString(),
    mode: sm.mode,
    arrangement: song.arrangement,
    accuracy: sm.accuracy,
    timing: sm.timing,
    notes: sm.played,
    minutes: Math.round(minutes * 10) / 10,
  });
  if (p.sessions.length > 500) p.sessions = p.sessions.slice(-500);
  for (const r of results) {
    if (!r) continue;
    const n = song.notes[r.index];
    if (!n) continue;
    const k = `${n.stringIndex}:${n.semitones}`;
    const c = (p.heat[k] ??= { n: 0, miss: 0, cents: 0 });
    c.n++;
    const missed = sm.mode === "wait" ? r.tries > 0 || !r.hit : !r.hit;
    if (missed) c.miss++;
    c.cents += Math.abs(r.cents ?? 50);
  }
  const d = dayKey();
  p.days[d] = Math.round(((p.days[d] ?? 0) + minutes) * 10) / 10;
  saveProgress(p);
}

/** Consecutive practice days ending today (or yesterday, so the streak survives until tonight). */
export function streak(p: Progress): { current: number; best: number; today: boolean } {
  const has = (d: Date) => (p.days[dayKey(d)] ?? 0) > 0;
  const d = new Date();
  const today = has(d);
  if (!today) d.setDate(d.getDate() - 1);
  let current = 0;
  while (has(d)) {
    current++;
    d.setDate(d.getDate() - 1);
  }
  const keys = Object.keys(p.days).filter((k) => p.days[k] > 0).sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const k of keys) {
    const [y, m, dd] = k.split("-").map(Number);
    const cur = new Date(y, m - 1, dd);
    run = prev && Math.round((cur.getTime() - prev.getTime()) / 86400000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = cur;
  }
  return { current, best: Math.max(best, current), today };
}
