import type { SkillLevel } from "./types";

export interface Lesson {
  id: string; // song id: "lesson-<slug>"
  unit: string;
  title: string;
  goal: string;
  tips: string[];
  bpm: number;
  notation: string;
  level: SkillLevel;
  tonic?: number;
}

/**
 * A short path from the very first bow strokes to one-octave scales. Each lesson is a
 * playable exercise (opens in the player with Listen + Wait mode) and counts as done
 * once you finish it with 80%+ right first try.
 */
export const LESSONS: Lesson[] = [
  {
    id: "lesson-bow-open-d",
    unit: "1 · Bow basics",
    title: "Long bows on the open D string",
    goal: "Pull a straight, even sound from frog to tip and back.",
    tips: [
      "Keep the bow halfway between the bridge and the fingerboard.",
      "Down-bow (⊓) pulls towards the tip; up-bow (V) pushes back to the frog.",
      "Use the whole bow over 4 slow counts and keep the speed even.",
    ],
    bpm: 72,
    notation: "D4:4v D4:4^ D4:4v D4:4^ | D4:2v D4:2^ D4:2v D4:2^ | D4:1v D4:1^ D4:1v D4:1^ D4:4v",
    level: "beginner",
  },
  {
    id: "lesson-bow-open-a",
    unit: "1 · Bow basics",
    title: "Even strokes on the open A string",
    goal: "Same sound on down- and up-bows, with crisp changes.",
    tips: ["Let the arm weight sink into the string; don't squeeze.", "Change direction without a bump or a gap.", "Watch the golden bow bar: try to match its length."],
    bpm: 80,
    notation: "A4:2v A4:2^ A4:2v A4:2^ | A4:1v A4:1^ A4:1v A4:1^ | A4:1v A4:1^ A4:2v | A4:1^ A4:1v A4:2^ | A4:4v",
    level: "beginner",
  },
  {
    id: "lesson-open-strings",
    unit: "2 · Open strings",
    title: "All four open strings: G D A E",
    goal: "Find each string by changing the height of your bow arm.",
    tips: ["Lower arm = E string, higher arm = G string.", "Play one string cleanly without touching its neighbours.", "Pause your bow briefly before each new string."],
    bpm: 76,
    notation: "G3:2v G3:2^ D4:2v D4:2^ | A4:2v A4:2^ E5:2v E5:2^ | E5:2v E5:2^ A4:2v A4:2^ | D4:2v D4:2^ G3:4v",
    level: "beginner",
  },
  {
    id: "lesson-string-crossing",
    unit: "2 · Open strings",
    title: "Crossing between D and A",
    goal: "Smooth string crossings with small arm movements.",
    tips: ["Move from the elbow, not the wrist only.", "Stay close to the next string so the crossing is tiny.", "Keep counting: crossings shouldn't slow you down."],
    bpm: 84,
    notation: "D4:1v A4:1^ D4:1v A4:1^ | D4:1v D4:1^ A4:1v A4:1^ | A4:1v D4:1^ A4:1v D4:1^ | D4:2v A4:2^ | D4:4v",
    level: "beginner",
  },
  {
    id: "lesson-fingers-a",
    unit: "3 · Finger patterns",
    title: "First fingers on A: A B C♯ D",
    goal: "Place fingers 1, 2 and 3 in the major pattern (2 and 3 close together).",
    tips: ["Tap fingers from the knuckle; keep them curved.", "Fingers 2 and 3 touch (a half step) in this pattern.", "Leave fingers down as you go up the string."],
    bpm: 72,
    notation: "A4:2v B4:2^ C#5:2v D5:2^ | D5:2v C#5:2^ B4:2v A4:2^ | A4:1v B4:1^ C#5:1v D5:1^ | C#5:1v B4:1^ A4:2v",
    level: "beginner",
  },
  {
    id: "lesson-fingers-d",
    unit: "3 · Finger patterns",
    title: "Same pattern on D: D E F♯ G",
    goal: "Move the same hand shape to the D string.",
    tips: ["Your hand shape doesn't change, only the string does.", "Check G against the open G string: they should ring together.", "Listen for F♯: high 2nd finger."],
    bpm: 72,
    notation: "D4:2v E4:2^ F#4:2v G4:2^ | G4:2v F#4:2^ E4:2v D4:2^ | D4:1v E4:1^ F#4:1v G4:1^ | F#4:1v E4:1^ D4:2v",
    level: "beginner",
  },
  {
    id: "lesson-low-2",
    unit: "3 · Finger patterns",
    title: "Low 2nd finger: A B C D",
    goal: "Hear the difference between C♯ (high 2) and C (low 2).",
    tips: ["Low 2 sits right next to the 1st finger.", "Play C♯ then C to feel the half-step move.", "This pattern appears in G major and minor keys."],
    bpm: 72,
    notation: "A4:2v B4:2^ C#5:2v B4:2^ | A4:2v B4:2^ C5:2v B4:2^ | A4:1v B4:1^ C5:1v D5:1^ | C5:1v B4:1^ A4:2v",
    level: "elementary",
  },
  {
    id: "lesson-scale-d",
    unit: "4 · Scales",
    title: "D major scale (one octave)",
    goal: "Connect the D and A strings in one smooth scale.",
    tips: ["Same finger pattern on both strings.", "Open A is the bridge between the two halves.", "Up and down, then try it in Play-along mode."],
    bpm: 80,
    notation: "D4:1v E4:1^ F#4:1v G4:1^ | A4:1v B4:1^ C#5:1v D5:1^ | D5:1v C#5:1^ B4:1v A4:1^ | G4:1v F#4:1^ E4:1v D4:1^ | D4:4v",
    level: "elementary",
    tonic: 2,
  },
  {
    id: "lesson-scale-g",
    unit: "4 · Scales",
    title: "G major scale (one octave)",
    goal: "Use the low G string and land the 3rd finger G on the D string.",
    tips: ["G string: fingers 2 and 3 close together (B, C).", "D string: high 2nd finger for F♯.", "Keep the bow arm high enough for the G string."],
    bpm: 80,
    notation: "G3:1v A3:1^ B3:1v C4:1^ | D4:1v E4:1^ F#4:1v G4:1^ | G4:1v F#4:1^ E4:1v D4:1^ | C4:1v B3:1^ A3:1v G3:1^ | G3:4v",
    level: "elementary",
    tonic: 7,
  },
  {
    id: "lesson-scale-a",
    unit: "4 · Scales",
    title: "A major scale (one octave)",
    goal: "Cross to the E string and use the high 2nd finger G♯.",
    tips: ["A string: high 2 for C♯. E string: high 2 for G♯.", "Open E is bright: don't press too hard.", "Try strict ±15¢ when it feels easy."],
    bpm: 80,
    notation: "A4:1v B4:1^ C#5:1v D5:1^ | E5:1v F#5:1^ G#5:1v A5:1^ | A5:1v G#5:1^ F#5:1v E5:1^ | D5:1v C#5:1^ B4:1v A4:1^ | A4:4v",
    level: "intermediate",
    tonic: 9,
  },
  {
    id: "lesson-slurs",
    unit: "5 · Bowing",
    title: "Two notes in one bow (slurs)",
    goal: "Change fingers in the middle of a bow without stopping it.",
    tips: ["Divide the bow: half for each note.", "The finger moves, the bow keeps going.", "Watch the bow: one direction per slur bracket."],
    bpm: 72,
    notation: "(D4:1v E4:1) (F#4:1^ G4:1) (A4:1v B4:1) (C#5:1^ D5:1) | (D5:1v C#5:1) (B4:1^ A4:1) (G4:1v F#4:1) (E4:1^ D4:1) | D4:4v",
    level: "intermediate",
    tonic: 2,
  },
];

export const getLesson = (id: string) => LESSONS.find((l) => l.id === id);

const DONE_KEY = "vt-lessons-done";
export function lessonsDone(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(DONE_KEY) || "{}");
  } catch {
    return {};
  }
}
export function markLessonDone(id: string) {
  try {
    const d = lessonsDone();
    if (!d[id]) d[id] = new Date().toISOString();
    localStorage.setItem(DONE_KEY, JSON.stringify(d));
  } catch {}
}
