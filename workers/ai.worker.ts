/// <reference lib="webworker" />
/**
 * Off-main-thread AI transcription with Spotify Basic Pitch (Apache-2.0), a small
 * polyphonic note-transcription network running on TensorFlow.js. Best for full mixes.
 * Input: mono Float32Array at 22050 Hz. Output: note events in seconds.
 * (Static imports only: dynamic import() chunk loading is not available in this worker.)
 */
import "./worker-shim";
import * as tf from "@tensorflow/tfjs";
import { BasicPitch, outputToNotesPoly, addPitchBendsToNoteEvents, noteFramesToTime } from "@spotify/basic-pitch";

type Msg = { audio: Float32Array; modelUrl: string };
const post = (m: unknown) => (self as unknown as Worker).postMessage(m);

self.onmessage = async (e: MessageEvent<Msg>) => {
  const { audio, modelUrl } = e.data;
  try {
    post({ type: "progress", value: 0, label: "Loading the AI model…" });
    try {
      // WebGL in a worker needs OffscreenCanvas; otherwise use the CPU backend.
      if (typeof OffscreenCanvas === "undefined" || !(await tf.setBackend("webgl"))) await tf.setBackend("cpu");
    } catch {
      await tf.setBackend("cpu");
    }
    await tf.ready();
    const bp = new BasicPitch(modelUrl);
    const frames: number[][] = [];
    const onsets: number[][] = [];
    const contours: number[][] = [];
    await bp.evaluateModel(
      audio,
      (f, o, c) => {
        frames.push(...f);
        onsets.push(...o);
        contours.push(...c);
      },
      (p) => post({ type: "progress", value: p, label: `Listening to the song with AI (${tf.getBackend()})…` }),
    );
    // onset 0.5, frame 0.3, min ~128 ms, melodia trick: cleaner melody notes
    const events = noteFramesToTime(addPitchBendsToNoteEvents(contours, outputToNotesPoly(frames, onsets, 0.5, 0.3, 11, true, null, null, true)));
    post({ type: "done", notes: events.map((n) => ({ midi: n.pitchMidi, time: n.startTimeSeconds, duration: n.durationSeconds, amp: n.amplitude })) });
  } catch (err) {
    post({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
