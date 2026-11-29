import type { SkillLevel } from "./types";
import type { Arrangement } from "./arrange";
import type { Level } from "./practice";

export interface LevelProfile {
  id: SkillLevel;
  label: string;
  blurb: string;
  arrangement: Arrangement;
  tolerance: Level;
  tempo: number;
  waitMode: boolean;
}

export const SKILL_LEVELS: LevelProfile[] = [
  { id: "beginner", label: "Beginner", blurb: "New to violin or still finding the notes. Easy versions, wait mode, slower tempo, gentle ±50¢.", arrangement: "easy", tolerance: "easy", tempo: 0.7, waitMode: true },
  { id: "elementary", label: "Elementary", blurb: "You know first position. Medium versions, wait mode, ±50¢ at 85% tempo.", arrangement: "medium", tolerance: "easy", tempo: 0.85, waitMode: true },
  { id: "intermediate", label: "Intermediate", blurb: "Comfortable in first position and reading rhythms. Medium/Original, play-along, ±30¢.", arrangement: "medium", tolerance: "normal", tempo: 1, waitMode: false },
  { id: "advanced", label: "Advanced", blurb: "Shifting, vibrato, fast passages. Original scores, play-along, strict ±15¢.", arrangement: "original", tolerance: "strict", tempo: 1, waitMode: false },
];
export const levelProfile = (id: SkillLevel) => SKILL_LEVELS.find((l) => l.id === id) ?? SKILL_LEVELS[0];

const KEY = "vt-skill";
export function getSkill(): SkillLevel | null {
  try {
    const v = localStorage.getItem(KEY) as SkillLevel | null;
    return v && SKILL_LEVELS.some((l) => l.id === v) ? v : null;
  } catch {
    return null;
  }
}
/** Save the player's level and apply its practice defaults (tolerance, wait mode). */
export function setSkill(id: SkillLevel) {
  const p = levelProfile(id);
  try {
    localStorage.setItem(KEY, id);
    localStorage.setItem("vt-level", p.tolerance);
    localStorage.setItem("vt-wait", p.waitMode ? "1" : "0");
    window.dispatchEvent(new Event("vt-settings"));
  } catch {}
}
