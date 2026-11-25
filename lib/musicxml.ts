import JSZip from "jszip";
import type { BowDir, RawNote, StringName } from "./types";

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const STRING_BY_NUMBER: Record<string, StringName> = { "1": "E", "2": "A", "3": "D", "4": "G" };

/** Unzip a compressed .mxl and return the main score XML. */
export async function unzipMxl(data: ArrayBuffer): Promise<string> {
  const zip = await JSZip.loadAsync(data);
  const container = zip.file("META-INF/container.xml");
  let path: string | undefined;
  if (container) {
    const xml = await container.async("string");
    path = /full-path="([^"]+)"/.exec(xml)?.[1];
  }
  if (!path) path = Object.keys(zip.files).find((f) => /\.(xml|musicxml)$/i.test(f) && !f.startsWith("META-INF"));
  if (!path) throw new Error("No MusicXML score inside this .mxl file.");
  return zip.file(path)!.async("string");
}

const kids = (el: Element, name: string) => Array.from(el.children).filter((c) => c.tagName === name);
const kid = (el: Element, name: string) => Array.from(el.children).find((c) => c.tagName === name);
const num = (el: Element | undefined, name: string, d = 0) => {
  const t = el ? kid(el, name)?.textContent : undefined;
  return t != null && t !== "" ? Number(t) : d;
};

/**
 * Minimal MusicXML (partwise) reader: first part, first voice, ties merged,
 * slurs, bow marks, string/fingering hints and tempo changes.
 */
export function parseMusicXml(xml: string): { notes: RawNote[]; title?: string; composer?: string; bpm?: number } {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Could not read this MusicXML file.");
  const root = doc.documentElement;
  if (root.tagName === "score-timewise") throw new Error("Timewise MusicXML is not supported yet; export as partwise.");
  const title =
    root.getElementsByTagName("work-title")[0]?.textContent?.trim() ||
    root.getElementsByTagName("movement-title")[0]?.textContent?.trim() ||
    undefined;
  const composer =
    Array.from(root.getElementsByTagName("creator")).find((c) => c.getAttribute("type") === "composer")?.textContent?.trim() ||
    undefined;
  const part = root.getElementsByTagName("part")[0];
  if (!part) throw new Error("This MusicXML file has no parts.");

  // Events in quarter-note units first, then convert with the tempo map.
  type Ev = RawNote & { q: number; dq: number; tieStop?: boolean; tieStart?: boolean };
  const evs: Ev[] = [];
  const tempos: { q: number; bpm: number }[] = [];
  let divisions = 1;
  let q = 0; // cursor in quarters
  let voice1: string | null = null;
  let slurId = 0;
  let lastDq = 0;
  const openSlurs = new Map<string, number>();

  for (const measure of kids(part, "measure")) {
    for (const el of Array.from(measure.children)) {
      switch (el.tagName) {
        case "attributes": {
          const d = num(el, "divisions", 0);
          if (d) divisions = d;
          break;
        }
        case "direction": {
          const snd = kid(el, "sound");
          const pm = el.getElementsByTagName("per-minute")[0]?.textContent;
          const bpm = Number(snd?.getAttribute("tempo") ?? pm ?? NaN);
          if (bpm > 0) tempos.push({ q, bpm });
          break;
        }
        case "sound": {
          const bpm = Number(el.getAttribute("tempo"));
          if (bpm > 0) tempos.push({ q, bpm });
          break;
        }
        case "backup":
          q -= num(el, "duration") / divisions;
          break;
        case "forward":
          q += num(el, "duration") / divisions;
          break;
        case "note": {
          if (kid(el, "grace")) break;
          const dq = num(el, "duration") / divisions;
          const isChord = !!kid(el, "chord");
          const voice = kid(el, "voice")?.textContent ?? "1";
          if (voice1 === null) voice1 = voice;
          const start = isChord ? q - lastDq : q;
          if (!isChord) {
            lastDq = dq;
            q += dq;
          }
          if (voice !== voice1) break;
          const pitch = kid(el, "pitch");
          if (!pitch || kid(el, "rest")) break;
          const midi =
            (num(pitch, "octave", 4) + 1) * 12 + STEP[kid(pitch, "step")?.textContent ?? "C"] + num(pitch, "alter", 0);
          const ev: Ev = { midi: Math.round(midi), time: 0, duration: 0, q: start, dq };
          for (const t of kids(el, "tie")) {
            if (t.getAttribute("type") === "start") ev.tieStart = true;
            if (t.getAttribute("type") === "stop") ev.tieStop = true;
          }
          const notations = kid(el, "notations");
          if (notations) {
            for (const s of kids(notations, "slur")) {
              const n = s.getAttribute("number") ?? "1";
              if (s.getAttribute("type") === "start") {
                openSlurs.set(n, ++slurId);
                ev.slur = slurId;
              } else if (s.getAttribute("type") === "stop") {
                ev.slur = openSlurs.get(n);
                openSlurs.delete(n);
              }
            }
            if (ev.slur === undefined && openSlurs.size) ev.slur = Array.from(openSlurs.values())[0];
            const tech = kid(notations, "technical");
            if (tech) {
              if (kid(tech, "down-bow")) ev.bowMark = "down" as BowDir;
              if (kid(tech, "up-bow")) ev.bowMark = "up" as BowDir;
              const s = kid(tech, "string")?.textContent?.trim();
              if (s && STRING_BY_NUMBER[s]) ev.stringHint = STRING_BY_NUMBER[s];
              const f = kid(tech, "fingering")?.textContent?.trim();
              if (f && /^[0-4]$/.test(f)) ev.fingerHint = Number(f);
            }
          } else if (openSlurs.size) {
            ev.slur = Array.from(openSlurs.values())[0];
          }
          if (isChord) {
            // keep the top note of a chord as the melody
            const prev = evs[evs.length - 1];
            if (prev && prev.q === start && prev.midi < ev.midi) evs[evs.length - 1] = { ...ev, slur: prev.slur };
            break;
          }
          // merge ties
          const prev = evs[evs.length - 1];
          if (ev.tieStop && prev && prev.midi === ev.midi && Math.abs(prev.q + prev.dq - start) < 1e-6) {
            prev.dq += dq;
            break;
          }
          evs.push(ev);
          break;
        }
      }
    }
  }

  if (!tempos.length || tempos[0].q > 0) tempos.unshift({ q: 0, bpm: tempos[0]?.bpm ?? 100 });
  tempos.sort((a, b) => a.q - b.q);
  const toSec = (x: number) => {
    let sec = 0;
    for (let i = 0; i < tempos.length; i++) {
      const a = tempos[i];
      const b = tempos[i + 1];
      const end = b ? Math.min(b.q, x) : x;
      if (end > a.q) sec += ((end - a.q) * 60) / a.bpm;
      if (!b || x <= b.q) break;
    }
    return sec;
  };
  const notes: RawNote[] = evs.map((e) => {
    const time = toSec(e.q);
    return {
      midi: e.midi,
      time,
      duration: Math.max(0.05, toSec(e.q + e.dq) - time),
      slur: e.slur,
      bowMark: e.bowMark,
      stringHint: e.stringHint,
      fingerHint: e.fingerHint,
    };
  });
  return { notes, title, composer, bpm: tempos[0].bpm };
}
