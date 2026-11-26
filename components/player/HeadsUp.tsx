"use client";
import type { Note, Song } from "@/lib/types";
import { noteStateAt } from "@/lib/timeline";
import { sargamName } from "@/lib/fingering";

const FINGER_TEXT = ["Open string", "1st finger", "2nd finger", "3rd finger", "4th finger"];
const STRING_COLORS = ["#9b7bd8", "#4aa3df", "#3bbf8f", "#f0a030"];

/** The note to show now: the sounding note, or the upcoming one during a rest. Shared with the 2D strip. */
export function focusNotes(song: Song, time: number) {
  const st = noteStateAt(song.notes, time);
  const shown: Note | null = st.current ?? song.notes[st.index + 1] ?? null;
  const after = shown ? song.notes[shown.index + 1] ?? null : null;
  return { st, shown, after, sounding: !!st.current };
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
export default function HeadsUp({ song, time, rate }: { song: Song; time: number; rate: number }) {
  const { st, shown, after, sounding } = focusNotes(song, time);
  if (!shown) return null;
  // Countdown ring: progress through the note, or time until it starts during a rest/before the song
  const remaining = sounding ? (shown.time + shown.duration - time) / rate : Math.max(0, (shown.time - time) / rate);
  const frac = sounding ? 1 - st.progress : Math.min(1, remaining / 1.5);
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <div className={`headsup card ${sounding ? "" : "waiting"}`} aria-live="polite">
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
            {shown.name.replace(/\d+$/, "")}
            <sub>{shown.name.match(/\d+$/)?.[0]}</sub>
            <span className="hu-sargam">{sargamName(shown.midi, song.tonic)}</span>
            {shown.position > 1 && <span className="hu-pos">{shown.position}th pos</span>}
          </div>
          <div className={`hu-bow ${shown.bow}`}>
            <BowArrow dir={shown.bow} size={22} />
            {shown.bow === "down" ? "Down-bow ⊓" : "Up-bow V"}
            {shown.slur !== undefined && <span className="hu-slur">slur</span>}
          </div>
        </div>
      </div>
      <div className="hu-count">{sounding ? `hold ${remaining.toFixed(1)}s` : `starts in ${remaining.toFixed(1)}s`}</div>
      {after && (
        <div className="hu-then">
          <span className="hu-then-label">Then</span>
          <span className="hu-then-dot">{after.finger}</span>
          <span className="hu-string sm" style={{ background: STRING_COLORS[after.stringIndex] }}>
            {after.string}
          </span>
          <span>
            {after.name} · {sargamName(after.midi, song.tonic)}
          </span>
          <span className={`hu-then-bow ${after.bow}`}>
            <BowArrow dir={after.bow} size={16} />
          </span>
        </div>
      )}
    </div>
  );
}
