"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { PitchDetector } from "pitchy";

export type MicState = "idle" | "asking" | "on" | "denied" | "nomic" | "insecure" | "error";

export interface PitchReading {
  freq: number; // Hz, 0 when nothing clear is heard
  clarity: number;
  level: number; // RMS 0..1
}

/**
 * Microphone pitch detection with pitchy (McLeod Pitch Method).
 * Smoothing: a median of the last 5 clear readings, then light exponential smoothing.
 */
export function usePitch() {
  const [mic, setMic] = useState<MicState>("idle");
  const [error, setError] = useState<string>("");
  const [reading, setReading] = useState<PitchReading>({ freq: 0, clarity: 0, level: 0 });
  const stopRef = useRef<() => void>(() => {});

  const start = useCallback(async () => {
    if (typeof window === "undefined") return;
    if (!window.isSecureContext) {
      setMic("insecure");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMic("nomic");
      return;
    }
    setMic("asking");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      await ctx.resume();
      const src = ctx.createMediaStreamSource(stream);
      const hp = ctx.createBiquadFilter(); // cut rumble below the G string
      hp.type = "highpass";
      hp.frequency.value = 150;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(hp).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      const detector = PitchDetector.forFloat32Array(analyser.fftSize);
      detector.minVolumeDecibels = -45;
      const recent: number[] = [];
      let smooth = 0;
      let lastClear = 0;
      let raf = 0;
      let lastUi = 0;
      const loop = (now: number) => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        const [pitch, clarity] = detector.findPitch(buf, ctx.sampleRate);
        if (clarity > 0.9 && rms > 0.006 && pitch > 150 && pitch < 1500) {
          recent.push(pitch);
          if (recent.length > 5) recent.shift();
          const med = [...recent].sort((a, b) => a - b)[recent.length >> 1];
          // jump straight to a new note, smooth small wobbles
          smooth = !smooth || Math.abs(1200 * Math.log2(med / smooth)) > 80 ? med : smooth + (med - smooth) * 0.35;
          lastClear = now;
        } else if (now - lastClear > 450) {
          recent.length = 0;
          smooth = 0;
        }
        if (now - lastUi > 40) {
          setReading({ freq: smooth, clarity, level: rms });
          lastUi = now;
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      stopRef.current = () => {
        cancelAnimationFrame(raf);
        stream.getTracks().forEach((t) => t.stop());
        ctx.close().catch(() => {});
      };
      setMic("on");
    } catch (e) {
      const name = (e as { name?: string })?.name;
      if (name === "NotAllowedError" || name === "SecurityError") setMic("denied");
      else if (name === "NotFoundError" || name === "OverconstrainedError") setMic("nomic");
      else {
        setMic("error");
        setError(e instanceof Error ? e.message : String(e));
      }
    }
  }, []);

  const stop = useCallback(() => {
    stopRef.current();
    stopRef.current = () => {};
    setMic("idle");
    setReading({ freq: 0, clarity: 0, level: 0 });
  }, []);

  useEffect(() => () => stopRef.current(), []);
  return { mic, error, reading, start, stop };
}
