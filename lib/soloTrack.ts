import { PitchDetector } from "pitchy";

export interface NoteEvent {
  midi: number;
  time: number;
  duration: number;
  amp: number;
}
const SR = 22050;

/** Monophonic pitch tracking (pitchy / McLeod) + note segmentation. Input: mono 22.05 kHz. */
export function runSolo(audio: Float32Array, onProgress: (p: number) => void = () => {}): NoteEvent[] {
  const WIN = 2048;
  const HOP = 256; // ~11.6 ms
  const det = PitchDetector.forFloat32Array(WIN);
  det.minVolumeDecibels = -50;
  const frames: { midi: number; rms: number; short: number }[] = [];
  const buf = new Float32Array(WIN);
  const total = Math.max(0, Math.floor((audio.length - WIN) / HOP));
  for (let i = 0; i < total; i++) {
    buf.set(audio.subarray(i * HOP, i * HOP + WIN));
    let s = 0;
    for (let k = 0; k < WIN; k += 4) s += buf[k] * buf[k];
    const rms = Math.sqrt(s / (WIN / 4));
    // short-window energy (centre 512 samples, ~23 ms) to catch re-bows on the same pitch
    let s2 = 0;
    for (let k = WIN / 2 - 256; k < WIN / 2 + 256; k++) s2 += buf[k] * buf[k];
    const short = Math.sqrt(s2 / 512);
    const [f, clarity] = det.findPitch(buf, SR);
    frames.push({ midi: clarity > 0.85 && rms > 0.01 && f > 150 && f < 2100 ? 69 + 12 * Math.log2(f / 440) : 0, rms, short });
    if (i % 400 === 0) onProgress(i / total);
  }
  // median-smooth the pitch track (5 frames)
  const sm = frames.map((_, i) => {
    const w = frames.slice(Math.max(0, i - 2), i + 3).map((x) => x.midi);
    if (frames[i].midi === 0) return 0;
    const v = w.filter((x) => x > 0).sort((a, b) => a - b);
    return v[v.length >> 1] ?? 0;
  });
  const out: NoteEvent[] = [];
  let cur: { start: number; pitches: number[]; peak: number } | null = null;
  const flush = (endFrame: number) => {
    if (!cur) return;
    const dur = ((endFrame - cur.start) * HOP) / SR;
    if (dur >= 0.07) {
      const p = [...cur.pitches].sort((a, b) => a - b);
      out.push({ midi: Math.round(p[p.length >> 1]), time: (cur.start * HOP) / SR, duration: dur, amp: Math.min(1, cur.peak * 8) });
    }
    cur = null;
  };
  let peakRms = 0;
  for (let i = 0; i < sm.length; i++) {
    const m = sm[i];
    const rms = frames[i].rms;
    if (!m) {
      flush(i);
      continue;
    }
    if (!cur) {
      cur = { start: i, pitches: [m], peak: rms };
      peakRms = frames[i].short;
      continue;
    }
    const ref = cur.pitches[cur.pitches.length >> 1];
    const jumped = Math.abs(m - ref) > 0.6 && Math.abs((sm[i + 1] || m) - ref) > 0.6 && Math.abs((sm[i + 2] || m) - ref) > 0.6;
    // re-bow: the short-window energy dipped well below this note's level and came back
    let dip = Infinity;
    for (let k = Math.max(cur.start + 2, i - 6); k < i; k++) dip = Math.min(dip, frames[k].short);
    const rebow = frames[i].short > peakRms * 0.6 && dip < peakRms * 0.3 && i - cur.start > 6;
    if (jumped || rebow) {
      flush(i);
      cur = { start: i, pitches: [m], peak: rms };
      peakRms = frames[i].short;
    } else {
      cur.pitches.push(m);
      cur.peak = Math.max(cur.peak, rms);
      peakRms = Math.max(peakRms * 0.995, frames[i].short);
    }
  }
  flush(sm.length);
  // drop decay blips: very short events right next to a longer note
  return out.filter((e, i) => {
    if (e.duration >= 0.1) return true;
    const prev = out[i - 1];
    const next = out[i + 1];
    const nearPrev = prev && e.time - (prev.time + prev.duration) < 0.06 && prev.duration > e.duration;
    const nearNext = next && next.time - (e.time + e.duration) < 0.06 && next.duration > e.duration;
    return !(nearPrev || nearNext);
  });
}
