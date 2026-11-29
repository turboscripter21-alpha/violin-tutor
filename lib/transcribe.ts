"use client";
import type { NoteEventIn } from "./melody";

const TARGET_SR = 22050;

/** Decode any audio the browser understands (mp3, wav, m4a, ogg, webm) to mono 22.05 kHz. */
export async function decodeToMono(data: ArrayBuffer, maxSeconds = 600): Promise<{ audio: Float32Array; duration: number }> {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(data.slice(0));
  } catch {
    throw new Error("This file couldn't be decoded. Try an MP3, WAV, M4A or OGG file.");
  } finally {
    ctx.close().catch(() => {});
  }
  const dur = Math.min(decoded.duration, maxSeconds);
  const off = new OfflineAudioContext(1, Math.ceil(dur * TARGET_SR), TARGET_SR);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination); // channels are down-mixed to mono by the 1-channel context
  src.start();
  const rendered = await off.startRendering();
  return { audio: rendered.getChannelData(0).slice(), duration: dur };
}

export type TranscribeMode = "ai" | "solo";

/** Run the transcription worker. Resolves with raw note events (seconds). */
export function transcribe(audio: Float32Array, mode: TranscribeMode, onProgress: (p: number, label: string) => void): { promise: Promise<NoteEventIn[]>; cancel: () => void } {
  const worker =
    mode === "ai" ? new Worker(new URL("../workers/ai.worker.ts", import.meta.url)) : new Worker(new URL("../workers/solo.worker.ts", import.meta.url));
  const promise = new Promise<NoteEventIn[]>((resolve, reject) => {
    worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === "progress") onProgress(m.value, m.label);
      else if (m.type === "done") {
        resolve(m.notes);
        worker.terminate();
      } else if (m.type === "error") {
        reject(new Error(m.message));
        worker.terminate();
      }
    };
    worker.onerror = (e) => {
      reject(new Error(e.message || "The transcription worker crashed."));
      worker.terminate();
    };
    const copy = audio.slice();
    worker.postMessage({ audio: copy, mode, modelUrl: `${location.origin}/models/basic-pitch/model.json` }, [copy.buffer]);
  });
  return { promise, cancel: () => worker.terminate() };
}
