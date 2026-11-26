"use client";
import type * as ToneNS from "tone";

/** Self-hosted violin samples (VSO2 via tonejs-instruments, CC BY 3.0 — see CREDITS.md). */
export const SAMPLE_BASE = "/samples/violin/";
export const VIOLIN_SAMPLES: Record<string, string> = Object.fromEntries(
  ["G3", "A3", "C4", "E4", "G4", "A4", "C5", "E5", "G5", "A5", "C6", "E6", "G6", "A6", "C7"].map((n) => [n, `${n}.mp3`]),
);

let refSampler: Promise<{ Tone: typeof ToneNS; sampler: ToneNS.Sampler }> | null = null;

/** A small shared sampler for reference tones (tuner). */
export function getReferenceSampler() {
  if (!refSampler) {
    refSampler = (async () => {
      const Tone = await import("tone");
      await Tone.start();
      const reverb = new Tone.Reverb({ decay: 1.6, wet: 0.15 });
      const sampler = new Tone.Sampler({ urls: VIOLIN_SAMPLES, baseUrl: SAMPLE_BASE, attack: 0.05, release: 0.5 });
      sampler.chain(reverb, new Tone.Volume(2), Tone.getDestination());
      await Tone.loaded();
      return { Tone, sampler };
    })();
  }
  return refSampler;
}
