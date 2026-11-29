"use client";
import { PitchDetector } from "pitchy";

/**
 * One shared microphone + pitch pipeline (pitchy / McLeod Pitch Method) used by
 * the tuner and the practice player. Reference counted: the mic stays open while
 * anyone holds it.
 *
 * Besides pitch it does simple note segmentation so practice can tell a repeated
 * note from one long held note. A new "segment" starts when:
 *  - sound starts after a short silence (> 60 ms), or
 *  - the volume dips below 40% of the segment's peak and comes back (a re-bow), or
 *  - the pitch moves by more than ~70 cents for a few frames (a new note).
 */
export type MicState = "idle" | "asking" | "on" | "denied" | "nomic" | "insecure" | "error";

export interface MicSnapshot {
  t: number; // performance.now() of this frame
  voiced: boolean; // a clear pitch is heard right now
  freq: number; // median-smoothed Hz (0 when not voiced)
  midi: number; // fractional MIDI of freq (0 when not voiced)
  clarity: number;
  rms: number;
  segId: number; // increments on each new note attack
  segStart: number; // performance.now() when the current segment started
}

const RMS_MIN = 0.006;
const CLARITY_MIN = 0.88;
const GAP_MS = 60;

type Listener = (s: MicSnapshot) => void;

class MicPitch {
  state: MicState = "idle";
  error = "";
  snap: MicSnapshot = { t: 0, voiced: false, freq: 0, midi: 0, clarity: 0, rms: 0, segId: 0, segStart: 0 };
  private refs = 0;
  private listeners = new Set<Listener>();
  private stateListeners = new Set<() => void>();
  private stopFn: (() => void) | null = null;
  private starting: Promise<void> | null = null;
  private ignoreUntil = 0;

  onSnapshot(fn: Listener) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }
  onState(fn: () => void) {
    this.stateListeners.add(fn);
    return () => void this.stateListeners.delete(fn);
  }
  private setState(s: MicState, err = "") {
    this.state = s;
    this.error = err;
    this.stateListeners.forEach((f) => f());
  }

  /** Treat everything as silence for a while (e.g. while the app plays a reference tone). */
  ignoreFor(ms: number) {
    this.ignoreUntil = Math.max(this.ignoreUntil, performance.now() + ms);
  }

  async acquire() {
    this.refs++;
    if (this.state === "on") return;
    if (!this.starting) this.starting = this.open().finally(() => (this.starting = null));
    return this.starting;
  }

  release() {
    this.refs = Math.max(0, this.refs - 1);
    if (this.refs === 0) this.close();
  }

  private close() {
    this.stopFn?.();
    this.stopFn = null;
    this.snap = { ...this.snap, voiced: false, freq: 0, midi: 0, rms: 0 };
    if (this.state === "on" || this.state === "asking") this.setState("idle");
  }

  private async open() {
    if (typeof window === "undefined") return;
    if (!window.isSecureContext) return this.setState("insecure");
    if (!navigator.mediaDevices?.getUserMedia) return this.setState("nomic");
    this.setState("asking");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      if (this.refs === 0) {
        stream.getTracks().forEach((t) => t.stop());
        return this.setState("idle");
      }
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      await ctx.resume();
      const src = ctx.createMediaStreamSource(stream);
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 150; // below the G string: rumble only
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048; // ~43 ms window: fast enough for note onsets, fine for G3 (196 Hz)
      src.connect(hp).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      const detector = PitchDetector.forFloat32Array(analyser.fftSize);
      detector.minVolumeDecibels = -45;

      let recent: number[] = [];
      let lastVoicedT = -1e9;
      let segId = 0;
      let segStart = 0;
      let segRef = 0; // reference midi of the segment
      let segPeak = 0;
      let dipped = false;
      let jumpFrames = 0;
      let timer = 0;
      let prevT = 0;
      let dtEma = 20;

      const loop = () => {
        const now = performance.now();
        if (prevT) dtEma += (Math.min(500, now - prevT) - dtEma) * 0.2;
        prevT = now;
        // on slow devices frames arrive less often: widen the "silence gap" accordingly
        const gapMs = Math.max(GAP_MS, dtEma * 2.5);
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        const [pitch, clarity] = detector.findPitch(buf, ctx.sampleRate);
        const ignoring = now < this.ignoreUntil;
        const clear = !ignoring && clarity > CLARITY_MIN && rms > RMS_MIN && pitch > 150 && pitch < 1600;

        // amplitude dip (re-bow) tracking within a segment
        if (segPeak > 0 && rms < segPeak * 0.4) dipped = true;

        if (clear) {
          const m = 69 + 12 * Math.log2(pitch / 440);
          let newSeg = false;
          if (now - lastVoicedT > gapMs) newSeg = true;
          else if (dipped && rms > segPeak * 0.7) newSeg = true;
          else if (Math.abs(m - segRef) > 0.7) {
            jumpFrames++;
            if (jumpFrames >= 3) newSeg = true;
          } else jumpFrames = 0;
          if (newSeg) {
            segId++;
            segStart = now;
            segRef = m;
            segPeak = rms;
            dipped = false;
            jumpFrames = 0;
            recent = [];
          }
          segPeak = Math.max(segPeak, rms);
          recent.push(pitch);
          if (recent.length > 5) recent.shift();
          const med = [...recent].sort((a, b) => a - b)[recent.length >> 1];
          const medMidi = 69 + 12 * Math.log2(med / 440);
          segRef += (medMidi - segRef) * 0.2;
          lastVoicedT = now;
          this.snap = { t: now, voiced: true, freq: med, midi: medMidi, clarity, rms, segId, segStart };
        } else {
          const stillVoiced = now - lastVoicedT <= gapMs && !ignoring;
          this.snap = stillVoiced
            ? { ...this.snap, t: now, clarity, rms }
            : { t: now, voiced: false, freq: 0, midi: 0, clarity, rms, segId, segStart };
          if (!stillVoiced) segPeak = 0;
        }
        this.listeners.forEach((f) => f(this.snap));
      };
      // a timer (not requestAnimationFrame) so detection keeps a steady ~50 Hz
      // even when the 3D scene is busy or the tab is in the background
      timer = window.setInterval(loop, 20);
      this.stopFn = () => {
        clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
        ctx.close().catch(() => {});
      };
      this.setState("on");
    } catch (e) {
      const name = (e as { name?: string })?.name;
      if (name === "NotAllowedError" || name === "SecurityError") this.setState("denied");
      else if (name === "NotFoundError" || name === "OverconstrainedError") this.setState("nomic");
      else this.setState("error", e instanceof Error ? e.message : String(e));
      this.refs = 0;
    }
  }
}

export const mic = new MicPitch();

export const MIC_MESSAGES: Record<MicState, string> = {
  idle: "Microphone off.",
  asking: "Waiting for microphone permission… check the prompt near the address bar.",
  on: "Listening.",
  denied: "Microphone blocked. Click the 🔒 / mic icon in the address bar, allow the microphone for this site, then try again.",
  nomic: "No microphone found. Plug one in (or use a device with a built-in mic) and try again.",
  insecure: "The microphone only works on a secure (https) page.",
  error: "Couldn't start the microphone.",
};
