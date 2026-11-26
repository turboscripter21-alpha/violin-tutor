"use client";
import type * as ToneNS from "tone";
import type { Song } from "./types";
import type { YTPlayer } from "./youtube";

type ToneT = typeof ToneNS;

/**
 * Real violin samples (VSO2 via tonejs-instruments, see CREDITS.md), self-hosted
 * in /public/samples/violin. Tone.Sampler pitch-shifts between them.
 */
const SAMPLE_BASE = "/samples/violin/";
const VIOLIN_SAMPLES: Record<string, string> = Object.fromEntries(
  ["G3", "A3", "C4", "E4", "G4", "A4", "C5", "E5", "G5", "A5", "C6", "E6", "G6", "A6", "C7"].map((n) => [n, `${n}.mp3`]),
);

/**
 * One master clock for the whole player.
 * - No video: Tone.js Transport is the master (song seconds at 100% tempo).
 * - Video linked: the YouTube player is the master; the violin audio is muted by
 *   default or slaved to the video time (drift-corrected) when "guide audio" is on.
 * Notes are scheduled in Transport ticks with a 60 bpm base (1 beat = 1 song second),
 * so the tempo slider simply scales Transport.bpm.
 */
export class PlaybackEngine {
  private Tone: ToneT | null = null;
  private sampler: ToneNS.Sampler | null = null;
  private vib: ToneNS.Vibrato | null = null;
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

  /** Fetch Tone.js and the violin samples early (no AudioContext start) so the first Play is fast. */
  preload() {
    import("tone").catch(() => {});
    for (const n of Object.values(VIOLIN_SAMPLES)) fetch(SAMPLE_BASE + n).catch(() => {});
  }

  private async ensureTone() {
    if (this.Tone) return this.Tone;
    const Tone = await import("tone");
    await Tone.start();
    const ctx = Tone.getContext();
    ctx.lookAhead = 0.05;
    const reverb = new Tone.Reverb({ decay: 2.2, preDelay: 0.02, wet: 0.24 });
    const out = new Tone.Volume(4);
    const eq = new Tone.EQ3({ low: -1, mid: 0, high: -2.5, lowFrequency: 250, highFrequency: 5200 });
    const vib = new Tone.Vibrato({ frequency: 5.6, depth: 0 });
    const sampler = new Tone.Sampler({
      urls: VIOLIN_SAMPLES,
      baseUrl: SAMPLE_BASE,
      attack: 0.035, // bow "bite" without a click
      release: 0.32,
      curve: "exponential",
    });
    sampler.chain(vib, eq, reverb, out, Tone.getDestination());
    await Tone.loaded();
    await reverb.ready;
    this.sampler = sampler;
    this.vib = vib;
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
    const notes = this.song.notes;
    this.part = new Tone.Part((time, ev: { note: Song["notes"][number] }) => {
      if (this.muted || (this.videoMaster && !this.guideWithVideo)) return;
      const n = ev.note;
      const next = notes[n.index + 1];
      const prev = notes[n.index - 1];
      const slurredToNext = n.slur !== undefined && next?.slur === n.slur;
      const slurredFromPrev = n.slur !== undefined && prev?.slur === n.slur;
      // Legato: slurred notes overlap slightly so there is no gap in the bow.
      let dur = (n.duration / this.rate) * (slurredToNext ? 1 : 0.96) + (slurredToNext ? 0.06 : 0);
      dur = Math.max(0.06, dur);
      // Bow attack: softer re-attack inside a slur, a little more weight on down-bows.
      const vel = slurredFromPrev ? 0.6 : n.bow === "down" ? 0.85 : 0.78;
      this.sampler?.triggerAttackRelease(Tone.Frequency(n.midi, "midi").toFrequency(), dur, time, vel + Math.random() * 0.05);
      // Expressive vibrato: none on short notes, grows in on long ones.
      if (this.vib) {
        const d = this.vib.depth;
        d.cancelScheduledValues(time);
        d.setValueAtTime(0, time);
        if (dur > 0.45) d.linearRampToValueAtTime(0.07, time + Math.min(0.6, dur * 0.45));
      }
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
      this.sampler?.releaseAll();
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
    this.sampler?.releaseAll();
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
    if (m) this.sampler?.releaseAll();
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
    this.sampler?.dispose();
    this.vib?.dispose();
    this.out?.dispose();
    if (this.Tone) this.Tone.getTransport().cancel();
  }
}
