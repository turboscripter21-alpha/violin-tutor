"use client";
import { useEffect, useState } from "react";
import { midiToName, sargamName } from "./fingering";

export interface Settings {
  /** Show Indian sargam (Sa Re Ga…) as the main note names. */
  sargam: boolean;
  /** Pitch class used as Sa; null = each song's own tonic. */
  tonic: number | null;
}
const KEY = "vt-settings";
const DEFAULTS: Settings = { sargam: false, tonic: null };

export function getSettings(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return DEFAULTS;
  }
}
export function setSettings(patch: Partial<Settings>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...getSettings(), ...patch }));
    window.dispatchEvent(new Event("vt-settings"));
  } catch {}
}

export function useSettings(): Settings {
  const [s, setS] = useState<Settings>(DEFAULTS);
  useEffect(() => {
    const read = () => setS(getSettings());
    read();
    window.addEventListener("vt-settings", read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener("vt-settings", read);
      window.removeEventListener("storage", read);
    };
  }, []);
  return s;
}

/** Note label honouring sargam mode: primary + secondary name. */
export function noteNames(midi: number, s: Settings, songTonic?: number): { primary: string; secondary: string } {
  const tonic = s.tonic ?? songTonic ?? 0;
  const west = midiToName(midi);
  const sar = sargamName(midi, tonic);
  return s.sargam ? { primary: sar, secondary: west } : { primary: west, secondary: sar };
}

export const PITCH_CLASSES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
