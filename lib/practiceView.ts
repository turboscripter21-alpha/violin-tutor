import type { Feedback } from "./practice";

/** Snapshot of the practice session for the UI (updated ~20 fps). */
export interface PracticeView {
  focus: number; // index of the note being asked for / scored
  feedback: Feedback;
  waiting: boolean;
  waitMode: boolean;
  countIn: number;
  tolerance: number;
  live: { done: number; hits: number };
  running: boolean;
}

export const FEEDBACK_COLORS = { silent: "#9aa6c8", good: "#2fb36b", close: "#e8b100", off: "#e5484d" } as const;

/** Plain-language hint for a pitch error on violin. */
export function pitchHint(cents: number, tol: number, open: boolean): string {
  if (Math.abs(cents) <= tol) return "In tune!";
  if (Math.abs(cents) > 80) return cents > 0 ? "Too high: wrong note?" : "Too low: wrong note?";
  if (open) return cents > 0 ? "Open string is sharp: check tuning" : "Open string is flat: check tuning";
  return cents > 0 ? "Too high: move the finger back (towards the scroll)" : "Too low: move the finger forward (towards the bridge)";
}
