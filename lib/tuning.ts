/** Violin open strings as MIDI numbers: G3 D4 A4 E5. */
export const TUNER_STRINGS = [
  { name: "G", label: "G3", midi: 55 },
  { name: "D", label: "D4", midi: 62 },
  { name: "A", label: "A4", midi: 69 },
  { name: "E", label: "E5", midi: 76 },
] as const;

export const freqOf = (midi: number, a4 = 440) => a4 * Math.pow(2, (midi - 69) / 12);
export const centsOff = (f: number, target: number) => 1200 * Math.log2(f / target);

/** Index of the open string closest to a detected frequency (in cents). */
export function nearestString(f: number, a4 = 440) {
  let best = 0;
  let bestAbs = Infinity;
  TUNER_STRINGS.forEach((s, i) => {
    const c = Math.abs(centsOff(f, freqOf(s.midi, a4)));
    if (c < bestAbs) {
      bestAbs = c;
      best = i;
    }
  });
  return best;
}

export const IN_TUNE_CENTS = 5;
/** Beyond this, the fine tuner usually can't reach: use the peg. */
export const PEG_CENTS = 50;

export type Advice = { action: "ok" | "tighten" | "loosen"; tool: "fine" | "peg"; text: string };
export function advice(cents: number): Advice {
  const abs = Math.abs(cents);
  if (abs <= IN_TUNE_CENTS) return { action: "ok", tool: "fine", text: "In tune! Hold it…" };
  const tool = abs > PEG_CENTS ? "peg" : "fine";
  const amount = abs > PEG_CENTS ? "" : abs > 20 ? "" : " a little";
  if (cents < 0)
    return { action: "tighten", tool, text: `Too low (flat): tighten${amount}${tool === "peg" ? " with the peg" : " with the fine tuner"}` };
  return { action: "loosen", tool, text: `Too high (sharp): loosen${amount}${tool === "peg" ? " with the peg" : " with the fine tuner"}` };
}
