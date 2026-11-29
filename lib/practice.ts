import type { Note } from "./types";
import type { MicSnapshot } from "./mic";

export type Level = "easy" | "normal" | "strict";
export const LEVELS: Record<Level, { label: string; cents: number; timingMs: number }> = {
  easy: { label: "Easy ±50¢", cents: 50, timingMs: 220 },
  normal: { label: "Normal ±30¢", cents: 30, timingMs: 150 },
  strict: { label: "Strict ±15¢", cents: 15, timingMs: 90 },
};
/** A correct pitch must be held this long to count (wait mode). */
export const HOLD_MS = 150;
/** Wait mode accepts the target this many song-seconds before its start. */
const EARLY_WINDOW = 0.25;

interface PlayAttempt {
  seg: number;
  cents: number[];
  start: number; // song time of the attack
}

export interface NoteResult {
  index: number;
  hit: boolean; // pitch within tolerance
  cents: number | null; // median cents error of the attempt
  timingMs: number | null; // play-along: + late / - early (real ms)
  tries: number; // wait mode: wrong attempts before the right one
  waitedMs: number; // wait mode: how long the song waited
}

export type FeedbackState = "silent" | "good" | "close" | "off";
export interface Feedback {
  state: FeedbackState;
  cents: number | null; // vs the focus note
  detectedMidi: number | null;
  holdFrac: number; // 0..1 progress of the 150 ms hold
  needsReattack: boolean; // right pitch, but it's the same bow as the last note
}

const median = (a: number[]) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[s.length >> 1];
};
const centsBetween = (midiFloat: number, target: number) => (midiFloat - target) * 100;

/**
 * Practice clock + scoring while listening to the mic.
 * - Wait mode: time flows at the practice tempo but stops at each note until it
 *   is played in tune (held HOLD_MS, on a fresh bow stroke if the previous note
 *   had the same pitch). Rests simply flow by.
 * - Play-along: time never stops; each note is matched to the first new note
 *   attack near its start and scored on pitch (cents) and timing (ms).
 */
export class PracticeSession {
  notes: Note[];
  duration: number;
  time = 0;
  rate = 1;
  running = false;
  waitMode = true;
  level: Level = "normal";
  loop: { a: number; b: number } | null = null;
  countIn = 0; // seconds left in the play-along count-in
  finished = false;
  passes = 0; // completed loop passes

  target = 0; // wait mode: next note to satisfy
  waiting = false;
  waitStartReal = 0;
  results: (NoteResult | undefined)[] = [];
  feedback: Feedback = { state: "silent", cents: null, detectedMidi: null, holdFrac: 0, needsReattack: false };

  private lastAcceptedSeg = -1;
  private holdSeg = -1;
  private holdStart = 0;
  private holdCents: number[] = [];
  private tries = 0;
  private triedSegs = new Set<number>();
  // play-along
  private segSong = new Map<number, number>(); // segId -> song time it started
  private usedSegs = new Set<number>();
  private pa: (PlayAttempt | undefined)[] = []; // per note attempt
  private nextToScore = 0;

  constructor(notes: Note[], duration: number) {
    this.notes = notes;
    this.duration = duration;
  }

  get tolerance() {
    return LEVELS[this.level].cents;
  }

  reset(t = 0) {
    this.results = [];
    this.finished = false;
    this.passes = 0;
    this.seek(t);
  }

  seek(t: number) {
    this.time = Math.max(0, Math.min(t, this.duration));
    this.finished = false;
    const i = this.notes.findIndex((n) => n.time >= this.time - 0.01);
    this.target = i < 0 ? this.notes.length : i;
    this.nextToScore = this.target;
    for (let k = this.target; k < this.notes.length; k++) {
      this.results[k] = undefined;
      this.pa[k] = undefined;
    }
    this.waiting = false;
    this.holdSeg = -1;
    this.tries = 0;
    this.triedSegs.clear();
  }

  /** Index of the note to show/score now. */
  focusIndex() {
    if (this.waitMode) return this.target;
    let i = this.notes.findIndex((n) => n.time + n.duration > this.time);
    if (i < 0) i = this.notes.length;
    return i;
  }

  start(countInSec = 0) {
    if (this.finished) this.reset(this.loop?.a ?? 0);
    this.running = true;
    this.countIn = this.waitMode ? 0 : countInSec;
  }

  tick(dtReal: number, s: MicSnapshot) {
    const dt = Math.min(dtReal, 0.1);
    if (s.voiced && !this.segSong.has(s.segId)) {
      // map the attack time into song time
      const lagSong = ((s.t - s.segStart) / 1000) * this.rate;
      this.segSong.set(s.segId, this.time - (this.running && this.countIn <= 0 && !this.waiting ? lagSong : 0));
      if (this.segSong.size > 400) this.segSong.delete(this.segSong.keys().next().value as number);
    }

    // ---- clock ----
    if (this.running && !this.finished) {
      if (this.countIn > 0) {
        this.countIn -= dt;
      } else {
        let nt = this.time + dt * this.rate;
        if (this.waitMode) {
          const tgt = this.notes[this.target];
          if (tgt && nt >= tgt.time && !this.results[this.target]?.hit) {
            nt = tgt.time;
            if (!this.waiting) this.waitStartReal = s.t;
            this.waiting = true;
          } else this.waiting = false;
        }
        this.time = nt;
        if (this.loop && this.time >= this.loop.b) {
          this.passes++;
          this.seek(this.loop.a);
        } else if (this.time >= this.duration + 0.3) {
          this.finished = true;
          this.running = false;
        }
      }
    }

    // ---- detection ----
    const fi = this.focusIndex();
    const focus = this.notes[fi];
    const tol = this.tolerance;
    let fb: Feedback = { state: "silent", cents: null, detectedMidi: s.voiced ? s.midi : null, holdFrac: 0, needsReattack: false };
    if (focus && s.voiced) {
      const c = centsBetween(s.midi, focus.midi);
      fb = { ...fb, cents: c, state: Math.abs(c) <= tol ? "good" : Math.abs(c) <= tol * 2 ? "close" : "off" };
    }

    if (this.waitMode) {
      const tgt = this.notes[this.target];
      if (tgt && this.time >= tgt.time - EARLY_WINDOW && s.voiced) {
        const c = centsBetween(s.midi, tgt.midi);
        const fresh = s.segId !== this.lastAcceptedSeg;
        if (Math.abs(c) <= tol && fresh) {
          if (this.holdSeg !== s.segId) {
            this.holdSeg = s.segId;
            this.holdStart = s.t;
            this.holdCents = [];
          }
          this.holdCents.push(c);
          fb.holdFrac = Math.min(1, (s.t - this.holdStart) / HOLD_MS);
          if (s.t - this.holdStart >= HOLD_MS) this.accept(s);
        } else {
          this.holdSeg = -1;
          if (Math.abs(c) <= tol && !fresh) fb.needsReattack = true;
          else if (fresh && this.waiting && s.t - s.segStart > 200 && !this.triedSegs.has(s.segId) && Math.abs(c) > tol) {
            // (the tail of the previous, accepted note is not a wrong try)
            this.triedSegs.add(s.segId);
            this.tries++;
          }
        }
      } else this.holdSeg = -1;
    } else if (this.running && this.countIn <= 0) {
      this.scorePlayAlong(s);
    }
    this.feedback = fb;
  }

  private accept(s: MicSnapshot) {
    const i = this.target;
    this.results[i] = {
      index: i,
      hit: true,
      cents: median(this.holdCents),
      timingMs: null,
      tries: this.tries,
      waitedMs: this.waiting ? s.t - this.waitStartReal : 0,
    };
    this.lastAcceptedSeg = s.segId;
    this.target++;
    this.waiting = false;
    this.holdSeg = -1;
    this.tries = 0;
    this.triedSegs.clear();
  }

  private scorePlayAlong(s: MicSnapshot) {
    const W_EARLY = 0.3 * this.rate; // song seconds
    // attach the current segment to the note whose window it started in
    if (s.voiced && !this.usedSegs.has(s.segId)) {
      const st = this.segSong.get(s.segId) ?? this.time;
      for (let i = this.nextToScore; i < this.notes.length; i++) {
        const n = this.notes[i];
        if (n.time - W_EARLY > st) break;
        const lateLimit = n.time + Math.min(n.duration * 0.6, 0.45 * this.rate);
        if (st <= lateLimit && !this.pa[i]) {
          this.pa[i] = { seg: s.segId, cents: [], start: st };
          this.usedSegs.add(s.segId);
          break;
        }
      }
    }
    // collect pitch while the note sounds
    for (let i = this.nextToScore; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.time > this.time) break;
      const a = this.pa[i];
      if (a && s.voiced && s.segId === a.seg && this.time <= n.time + n.duration + 0.05) a.cents.push(centsBetween(s.midi, n.midi));
    }
    // finalize notes whose time has passed
    while (this.nextToScore < this.notes.length) {
      const n = this.notes[this.nextToScore];
      if (this.time < n.time + n.duration + 0.06) break;
      const a = this.pa[this.nextToScore];
      const cents = a && a.cents.length ? median(a.cents) : null;
      this.results[this.nextToScore] = {
        index: this.nextToScore,
        hit: cents !== null && Math.abs(cents) <= this.tolerance,
        cents,
        timingMs: a ? ((a.start - n.time) / this.rate) * 1000 : null,
        tries: 0,
        waitedMs: 0,
      };
      this.nextToScore++;
    }
  }

  /** Live score so far. */
  live() {
    const done = this.results.filter(Boolean) as NoteResult[];
    const hits = done.filter((r) => (this.waitMode ? r.tries === 0 : r.hit)).length;
    return { done: done.length, hits };
  }

  summary(): PracticeSummary {
    const done = this.results.filter(Boolean) as NoteResult[];
    const total = this.notes.length;
    const tolT = LEVELS[this.level].timingMs;
    const accurate = this.waitMode ? done.filter((r) => r.tries === 0 && r.hit).length : done.filter((r) => r.hit).length;
    const timed = done.filter((r) => r.timingMs !== null && Math.abs(r.timingMs) <= tolT).length;
    const avgCents = done.filter((r) => r.cents !== null).reduce((a, r) => a + Math.abs(r.cents!), 0) / Math.max(1, done.filter((r) => r.cents !== null).length);
    const hardest = [...done]
      .map((r) => ({
        r,
        score: this.waitMode ? r.tries * 100 + Math.abs(r.cents ?? 0) + r.waitedMs / 50 : (r.cents === null ? 300 : 0) + Math.abs(r.cents ?? 0) + Math.abs(r.timingMs ?? 0) / 5,
      }))
      .filter((x) => x.score > (this.waitMode ? 40 : 30))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((x) => x.r);
    return {
      mode: this.waitMode ? "wait" : "play",
      level: this.level,
      rate: this.rate,
      total,
      played: done.length,
      accuracy: Math.round((accurate / Math.max(1, total)) * 100),
      timing: this.waitMode ? null : Math.round((timed / Math.max(1, total)) * 100),
      avgCents: Math.round(avgCents),
      avgWaitMs: this.waitMode ? Math.round(done.reduce((a, r) => a + r.waitedMs, 0) / Math.max(1, done.length)) : null,
      hardest,
    };
  }
}

export interface PracticeSummary {
  mode: "wait" | "play";
  level: Level;
  rate: number;
  total: number;
  played: number;
  accuracy: number;
  timing: number | null;
  avgCents: number;
  avgWaitMs: number | null;
  hardest: NoteResult[];
}

const BEST_KEY = "vt-best";
export function loadBest(songId: string): Partial<Record<"wait" | "play", { accuracy: number; timing: number | null; level: Level; rate: number; date: string }>> {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) || "{}")[songId] ?? {};
  } catch {
    return {};
  }
}
/** Saves if better; returns true when it's a new best. */
export function saveBest(songId: string, s: PracticeSummary): boolean {
  try {
    const all = JSON.parse(localStorage.getItem(BEST_KEY) || "{}");
    const cur = all[songId]?.[s.mode];
    const score = s.accuracy + (s.timing ?? 0);
    const curScore = cur ? cur.accuracy + (cur.timing ?? 0) : -1;
    if (score > curScore) {
      all[songId] = { ...(all[songId] ?? {}), [s.mode]: { accuracy: s.accuracy, timing: s.timing, level: s.level, rate: s.rate, date: new Date().toISOString() } };
      localStorage.setItem(BEST_KEY, JSON.stringify(all));
      return true;
    }
  } catch {}
  return false;
}
