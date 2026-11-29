"use client";
import type { Note, Song } from "@/lib/types";
import { noteStateAt } from "@/lib/timeline";
import { midiToName } from "@/lib/fingering";
import { noteNames, useSettings } from "@/lib/settings";
import { FEEDBACK_COLORS, pitchHint, type PracticeView } from "@/lib/practiceView";

const FINGER_TEXT = ["Open string", "1st finger", "2nd finger", "3rd finger", "4th finger"];
const STRING_COLORS = ["#9b7bd8", "#4aa3df", "#3bbf8f", "#f0a030"];

/** The note to show now: the sounding note, or the upcoming one during a rest. Shared with the 2D strip. */
export function focusNotes(song: Song, time: number, focusIndex?: number) {
  const st = noteStateAt(song.notes, time);
  if (focusIndex !== undefined) {
    // practice: the note being asked for, even if the clock hasn't reached it yet
    const shown: Note | null = song.notes[focusIndex] ?? null;
    const after = shown ? song.notes[shown.index + 1] ?? null : null;
    const sounding = !!shown && time >= shown.time - 0.005;
    const progress = shown && sounding ? Math.min(1, (time - shown.time) / shown.duration) : 0;
    return { st: { ...st, progress }, shown, after, sounding };
  }
  const shown: Note | null = st.current ?? song.notes[st.index + 1] ?? null;
  const after = shown ? song.notes[shown.index + 1] ?? null : null;
  return { st, shown, after, sounding: !!st.current };
}

/** Small ±50¢ needle. */
function CentsNeedle({ cents, tol }: { cents: number | null; tol: number }) {
  const c = cents === null ? 0 : Math.max(-50, Math.min(50, cents));
  return (
    <svg width="120" height="22" viewBox="0 0 120 22" aria-hidden className="hu-needle">
      <rect x="4" y="9" width="112" height="4" rx="2" className="hu-needle-track" />
      <rect x={60 - (tol / 50) * 56} y="7" width={(tol / 50) * 112} height="8" rx="3" className="hu-needle-ok" />
      <line x1="60" x2="60" y1="3" y2="19" className="hu-needle-mid" />
      {cents !== null && <circle cx={60 + (c / 50) * 56} cy="11" r="6" className="hu-needle-dot" />}
    </svg>
  );
}

function BowArrow({ dir, size = 34 }: { dir: "down" | "up"; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {dir === "down" ? (
        <path d="M4 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M20 12H6M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

/**
 * Heads-up card over the 3D view: everything needed for the current move at a glance
 * (finger, string, note + sargam, bow direction, a countdown ring) plus a "then" preview.
 */
export default function HeadsUp({ song, time, rate, practice, micNote }: { song: Song; time: number; rate: number; practice?: PracticeView | null; micNote?: string | null }) {
  const { st, shown, after, sounding } = focusNotes(song, time, practice?.focus);
  const cfg = useSettings();
  const nn = (m: number) => noteNames(m, cfg, song.tonic);
  if (micNote)
    return (
      <div className="headsup card mic-note" role="status">
        <b>🎤 Microphone</b>
        <span className="muted">{micNote}</span>
      </div>
    );
  if (!shown) return null;
  const fb = practice?.feedback;
  const fbColor = fb ? FEEDBACK_COLORS[fb.state] : undefined;
  // Countdown ring: progress through the note, or time until it starts during a rest/before the song
  const remaining = sounding ? (shown.time + shown.duration - time) / rate : Math.max(0, (shown.time - time) / rate);
  const frac = sounding ? 1 - st.progress : Math.min(1, remaining / 1.5);
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <div
      className={`headsup card ${sounding || practice ? "" : "waiting"} ${practice ? `fb-${fb!.state}` : ""}`}
      aria-live="polite"
      style={fbColor && practice ? { boxShadow: `0 0 0 3px ${fbColor}, var(--shadow)` } : undefined}
    >
      <div className="hu-main">
        <div className="hu-finger">
          <svg width="84" height="84" viewBox="0 0 84 84" className="hu-ring" aria-hidden>
            <circle cx="42" cy="42" r={R} className="hu-ring-bg" />
            <circle cx="42" cy="42" r={R} className="hu-ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} />
          </svg>
          <span className={shown.finger === 0 ? "open" : ""}>{shown.finger === 0 ? "0" : shown.finger}</span>
        </div>
        <div className="hu-text">
          <div className="hu-line1">
            <span className="hu-string" style={{ background: STRING_COLORS[shown.stringIndex] }}>
              {shown.string}
            </span>
            <b>{FINGER_TEXT[shown.finger]}</b>
          </div>
          <div className="hu-line2">
            {cfg.sargam ? (
              <>
                {nn(shown.midi).primary}
                <span className="hu-sargam">{shown.name}</span>
              </>
            ) : (
              <>
                {shown.name.replace(/\d+$/, "")}
                <sub>{shown.name.match(/\d+$/)?.[0]}</sub>
                <span className="hu-sargam">{nn(shown.midi).secondary}</span>
              </>
            )}
            {shown.position > 1 && <span className="hu-pos">{shown.position}th pos</span>}
          </div>
          <div className={`hu-bow ${shown.bow}`}>
            <BowArrow dir={shown.bow} size={22} />
            {shown.bow === "down" ? "Down-bow ⊓" : "Up-bow V"}
            {shown.slur !== undefined && <span className="hu-slur">slur</span>}
          </div>
        </div>
      </div>
      {practice ? (
        <div className="hu-listen">
          {practice.countIn > 0 ? (
            <div className="hu-countin">Get ready… {Math.ceil(practice.countIn)}</div>
          ) : (
            <>
              <div className="hu-you">
                <span className="hu-you-label" style={{ color: fbColor }}>
                  {fb!.detectedMidi !== null ? `You: ${cfg.sargam ? nn(Math.round(fb!.detectedMidi)).primary : midiToName(Math.round(fb!.detectedMidi))}` : "You: —"}
                </span>
                <CentsNeedle cents={fb!.cents !== null && Math.abs(fb!.cents) <= 50 ? fb!.cents : fb!.cents === null ? null : Math.sign(fb!.cents) * 50} tol={practice.tolerance} />
                <span className="hu-you-c" style={{ color: fbColor }}>
                  {fb!.cents === null ? "" : `${fb!.cents > 0 ? "+" : ""}${Math.round(fb!.cents)}¢`}
                </span>
              </div>
              <div className="hu-hint" style={{ color: fbColor }}>
                {fb!.needsReattack
                  ? "Same note again: lift or change the bow and play it again"
                  : fb!.cents === null
                    ? practice.waitMode
                      ? practice.waiting
                        ? `Waiting for you: play ${nn(shown.midi).primary}`
                        : `Next: ${nn(shown.midi).primary}`
                      : "Play along…"
                    : pitchHint(fb!.cents, practice.tolerance, shown.finger === 0)}
              </div>
              {fb!.holdFrac > 0 && (
                <div className="hu-holdbar">
                  <i style={{ width: `${fb!.holdFrac * 100}%` }} />
                </div>
              )}
            </>
          )}
          <div className="hu-count">
            {practice.waitMode ? "Wait mode" : "Play-along"} · {practice.live.hits}/{practice.live.done} {practice.waitMode ? "first try" : "in tune"}
          </div>
        </div>
      ) : (
        <div className="hu-count">{sounding ? `hold ${remaining.toFixed(1)}s` : `starts in ${remaining.toFixed(1)}s`}</div>
      )}
      {after && (
        <div className="hu-then">
          <span className="hu-then-label">Then</span>
          <span className="hu-then-dot">{after.finger}</span>
          <span className="hu-string sm" style={{ background: STRING_COLORS[after.stringIndex] }}>
            {after.string}
          </span>
          <span>
            {nn(after.midi).primary} · {nn(after.midi).secondary}
          </span>
          <span className={`hu-then-bow ${after.bow}`}>
            <BowArrow dir={after.bow} size={16} />
          </span>
        </div>
      )}
    </div>
  );
}
