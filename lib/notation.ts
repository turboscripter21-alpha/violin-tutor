import type { BowDir, RawNote } from "./types";

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "F#4" / "Bb3" -> MIDI number. */
export function pitchToMidi(p: string): number {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(p);
  if (!m) throw new Error(`Bad pitch "${p}"`);
  return (Number(m[3]) + 1) * 12 + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
}

/**
 * Compact melody text used for the built-in tunes and lessons.
 * Tokens are separated by spaces; "|" (bar lines) are ignored.
 *   D4:1      D4 for one beat (quarter note when the beat is a quarter)
 *   F#4:0.5   F sharp, half a beat     R:2   a two-beat rest
 *   (D4:1 E4:1)  slur: notes inside the brackets share one bow
 *   D4:2v / D4:2^   down-bow / up-bow mark
 */
export function parseNotation(text: string, bpm: number): RawNote[] {
  const beat = 60 / bpm;
  const out: RawNote[] = [];
  let t = 0;
  let slur = 0;
  let inSlur = false;
  for (let tok of text.split(/\s+/)) {
    if (!tok || tok === "|") continue;
    let open = false;
    let close = false;
    if (tok.startsWith("(")) {
      open = true;
      tok = tok.slice(1);
    }
    if (tok.endsWith(")")) {
      close = true;
      tok = tok.slice(0, -1);
    }
    let bowMark: BowDir | undefined;
    if (tok.endsWith("v")) {
      bowMark = "down";
      tok = tok.slice(0, -1);
    } else if (tok.endsWith("^")) {
      bowMark = "up";
      tok = tok.slice(0, -1);
    }
    const [p, b = "1"] = tok.split(":");
    const beats = Number(b);
    if (!Number.isFinite(beats) || beats <= 0) throw new Error(`Bad duration in "${tok}"`);
    if (open) {
      slur++;
      inSlur = true;
    }
    if (p !== "R") {
      out.push({ midi: pitchToMidi(p), time: t * beat, duration: beats * beat * 0.97, slur: inSlur ? slur : undefined, bowMark });
    }
    t += beats;
    if (close) inSlur = false;
  }
  return out;
}
