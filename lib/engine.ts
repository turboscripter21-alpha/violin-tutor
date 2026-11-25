"use client";
import type * as ToneNS from "tone";
import type { Song } from "./types";
import type { YTPlayer } from "./youtube";

type ToneT = typeof ToneNS;

/**
 * One master clock for the whole player.
 * - No video: Tone.js Transport is the master (song seconds at 100% tempo).
 * - Video linked: the YouTube player is the master; the synth is muted by
 *   default or slaved to the video time (drift-corrected) when "guide synth" is on.
 * Notes are scheduled in Transport ticks with a 60 bpm base (1 beat = 1 song second),
 * so the tempo slider simply scales Transport.bpm.
 */
export class PlaybackEngine {
  private Tone: ToneT | null = null;
  private synth: ToneNS.MonoSynth | null = null;
  private part: ToneNS.Part | null = null;
  private out: ToneNS.Volume | null = null;
  song: Song;
  rate = 1;
  playing = false;
  muted = false;
  private pausedAt = 0;
  // video
  yt: YTPlayer | null = null;
  videoOffset = 0;
  videoMaster = false;
  guideWithVideo = false;
  private ytLast = { t: 0, perf: 0 };
  private driftTimer: ReturnType<typeof setInterval> | null = null;

  constructor(song: Song) {
    this.song = song;
  }

  /** Fetch the Tone.js module early (no AudioContext start) so the first Play is fast. */
  preload() {
    import("tone").catch(() => {});
  }

  private async ensureTone() {
    if (this.Tone) return this.Tone;
    const Tone = await import("tone");
    await Tone.start();
    const ctx = Tone.getContext();
    ctx.lookAhead = 0.05;
    const reverb = new Tone.Reverb({ decay: 2.4, wet: 0.22 });
    const out = new Tone.Volume(-10);
    const eq = new Tone.Filter({ type: "lowpass", frequency: 4200, rolloff: -12 });
    const body = new Tone.Filter({ type: "peaking", frequency: 2800, Q: 1.2, gain: 4 } as never);
    const vib = new Tone.Vibrato({ frequency: 5.6, depth: 0.07 });
    const synth = new Tone.MonoSynth({
      oscillator: { type: "fatsawtooth", count: 2, spread: 8 } as never,
      envelope: { attack: 0.06, decay: 0.15, sustain: 0.85, release: 0.28 },
      filter: { Q: 1.5, type: "lowpass", rolloff: -24 },
      filterEnvelope: { attack: 0.08, decay: 0.3, sustain: 0.55, release: 0.4, baseFrequency: 500, octaves: 3 },
    });
    synth.chain(vib, body, eq, reverb, out, Tone.getDestination());
    this.synth = synth;
    this.out = out;
    this.Tone = Tone;
    this.schedule();
    return Tone;
  }

  private schedule() {
    const Tone = this.Tone!;
    const tr = Tone.getTransport();
    this.part?.dispose();
    tr.cancel();
    tr.bpm.value = 60 * this.rate;
    const ppq = tr.PPQ;
    const events = this.song.notes.map((n) => ({ time: `${Math.round(n.time * ppq)}i`, note: n }));
    this.part = new Tone.Part((time, ev: { note: Song["notes"][number] }) => {
      if (this.muted || (this.videoMaster && !this.guideWithVideo)) return;
      const n = ev.note;
      this.synth?.triggerAttackRelease(Tone.Frequency(n.midi, "midi").toFrequency(), Math.max(0.05, (n.duration / this.rate) * 0.97), time, 0.85);
    }, events).start(0);
  }

  setSong(song: Song) {
    this.pause();
    this.song = song;
    this.pausedAt = 0;
    if (this.Tone) this.schedule();
  }

  /** Song time in seconds (100% tempo timeline). */
  getTime(): number {
    if (this.videoMaster && this.yt) {
      let t = 0;
      try {
        t = this.yt.getCurrentTime();
      } catch {
        return this.pausedAt;
      }
      const now = performance.now();
      if (t !== this.ytLast.t) this.ytLast = { t, perf: now };
      const extra = this.playing ? Math.min(0.5, ((now - this.ytLast.perf) / 1000) * this.rate) : 0;
      return Math.max(0, this.ytLast.t + extra - this.videoOffset);
    }
    if (!this.Tone || !this.playing) return this.pausedAt;
    const tr = this.Tone.getTransport();
    return tr.getTicksAtTime(this.Tone.getContext().currentTime) / tr.PPQ;
  }

  async play() {
    const Tone = await this.ensureTone();
    const tr = Tone.getTransport();
    if (this.pausedAt >= this.song.duration) this.pausedAt = 0;
    if (this.videoMaster && this.yt) {
      this.yt.seekTo(this.pausedAt + this.videoOffset, true);
      this.yt.playVideo();
      if (this.guideWithVideo) {
        tr.ticks = Math.round(this.pausedAt * tr.PPQ);
        tr.start();
        this.startDriftCorrection();
      }
    } else {
      tr.ticks = Math.round(this.pausedAt * tr.PPQ);
      tr.start("+0.03");
    }
    this.playing = true;
  }

  pause() {
    const t = this.getTime();
    this.playing = false;
    this.pausedAt = Math.min(t, this.song.duration);
    if (this.Tone) {
      this.Tone.getTransport().pause();
      this.synth?.triggerRelease();
    }
    if (this.videoMaster && this.yt) {
      try {
        this.yt.pauseVideo();
      } catch {}
    }
    this.stopDriftCorrection();
  }

  seek(t: number) {
    t = Math.max(0, Math.min(t, this.song.duration));
    this.pausedAt = t;
    this.synth?.triggerRelease();
    if (this.Tone) this.Tone.getTransport().ticks = Math.round(t * this.Tone.getTransport().PPQ);
    if (this.videoMaster && this.yt) {
      try {
        this.yt.seekTo(t + this.videoOffset, true);
        this.ytLast = { t: t + this.videoOffset, perf: performance.now() };
      } catch {}
    }
  }

  setRate(rate: number) {
    this.rate = rate;
    if (this.Tone) this.Tone.getTransport().bpm.value = 60 * rate;
    if (this.yt) {
      try {
        const rates = this.yt.getAvailablePlaybackRates();
        const best = rates.reduce((a, b) => (Math.abs(b - rate) < Math.abs(a - rate) ? b : a), 1);
        this.yt.setPlaybackRate(best);
      } catch {}
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (m) this.synth?.triggerRelease();
  }

  attachVideo(yt: YTPlayer | null, offset = 0) {
    const t = this.getTime();
    const wasPlaying = this.playing;
    if (wasPlaying) this.pause();
    this.yt = yt;
    this.videoOffset = offset;
    this.videoMaster = !!yt;
    this.pausedAt = t;
    if (yt) this.setRate(this.rate);
  }

  setGuideWithVideo(on: boolean) {
    this.guideWithVideo = on;
  }

  private startDriftCorrection() {
    this.stopDriftCorrection();
    this.driftTimer = setInterval(() => {
      if (!this.Tone || !this.yt || !this.playing) return;
      const tr = this.Tone.getTransport();
      const vt = this.getTime();
      const at = tr.getTicksAtTime(this.Tone.getContext().currentTime) / tr.PPQ;
      if (Math.abs(vt - at) > 0.12) tr.ticks = Math.round(vt * tr.PPQ);
    }, 500);
  }
  private stopDriftCorrection() {
    if (this.driftTimer) clearInterval(this.driftTimer);
    this.driftTimer = null;
  }

  dispose() {
    this.pause();
    this.part?.dispose();
    this.synth?.dispose();
    this.out?.dispose();
    if (this.Tone) this.Tone.getTransport().cancel();
  }
}
