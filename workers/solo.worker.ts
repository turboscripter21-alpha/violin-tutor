/// <reference lib="webworker" />
/** Off-main-thread solo-melody transcription (see lib/soloTrack.ts). */
import { runSolo } from "../lib/soloTrack";

const post = (m: unknown) => (self as unknown as Worker).postMessage(m);
self.onmessage = (e: MessageEvent<{ audio: Float32Array }>) => {
  try {
    const notes = runSolo(e.data.audio, (p) => post({ type: "progress", value: p, label: "Tracking the melody…" }));
    post({ type: "done", notes });
  } catch (err) {
    post({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
