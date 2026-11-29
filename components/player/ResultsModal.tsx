"use client";
import { useEffect } from "react";
import type { Song } from "@/lib/types";
import { LEVELS, type PracticeSummary } from "@/lib/practice";
import { noteNames, useSettings } from "@/lib/settings";

const FINGER = ["open", "1st finger", "2nd finger", "3rd finger", "4th finger"];

export default function ResultsModal({
  song,
  summary,
  best,
  isBest,
  onRetry,
  onSlower,
  onClose,
}: {
  song: Song;
  summary: PracticeSummary;
  best: { accuracy: number; timing: number | null } | null;
  isBest: boolean;
  onRetry: () => void;
  onSlower: () => void;
  onClose: () => void;
}) {
  const cfg = useSettings();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const s = summary;
  const tips: string[] = [];
  if (s.accuracy < 70) tips.push(`Slow down: try ${Math.round(Math.max(0.25, s.rate * 0.8) * 100)}% tempo, or loop the hard bar (A-B).`);
  if (s.avgCents > 20) tips.push("Your notes are a bit off on average. Check your tuning with the Tuner, then watch the green ring.");
  if (s.timing !== null && s.timing < 70) tips.push("Timing slipped: use Wait mode first, then come back to Play-along.");
  if (s.mode === "wait" && s.avgWaitMs !== null && s.avgWaitMs > 1500) tips.push("Lots of waiting: look at the “Then” card to prepare the next finger early.");
  if (s.accuracy >= 90 && (s.timing ?? 100) >= 85) tips.push(s.rate < 1 ? "Great! Try a faster tempo." : s.level !== "strict" ? "Great! Try a stricter level." : "Excellent! Try Play-along at full speed.");

  return (
    <div className="modal-backdrop results-backdrop" onClick={onClose}>
      <div className="card results" role="dialog" aria-label="Practice results" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>{isBest ? "🏆 New best!" : "Practice done"}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <p className="muted" style={{ margin: "4px 0 10px" }}>
          {song.title} · {s.mode === "wait" ? "Wait mode" : "Play-along"} · {LEVELS[s.level].label} · {Math.round(s.rate * 100)}% tempo · {s.played}/{s.total} notes
        </p>
        <div className="res-stats">
          <div>
            <b className="res-big">{s.accuracy}%</b>
            <span className="muted">{s.mode === "wait" ? "right first try" : "pitch accuracy"}</span>
          </div>
          <div>
            <b className="res-big">{s.timing === null ? "—" : `${s.timing}%`}</b>
            <span className="muted">{s.timing === null ? "timing (play-along only)" : "on time"}</span>
          </div>
          <div>
            <b className="res-big">{s.avgCents}¢</b>
            <span className="muted">average pitch error</span>
          </div>
          {best && (
            <div>
              <b className="res-big">{best.accuracy}%</b>
              <span className="muted">best{best.timing !== null ? ` · ${best.timing}% timing` : ""}</span>
            </div>
          )}
        </div>
        {s.hardest.length > 0 && (
          <>
            <span className="label">Hardest notes</span>
            <ul className="res-hard">
              {s.hardest.map((r) => {
                const n = song.notes[r.index];
                const bits = [];
                if (r.tries) bits.push(`${r.tries} wrong tr${r.tries > 1 ? "ies" : "y"}`);
                if (r.cents === null) bits.push("missed");
                else if (Math.abs(r.cents) > 5) bits.push(`${r.cents > 0 ? "+" : ""}${Math.round(r.cents)}¢ ${r.cents > 0 ? "sharp" : "flat"}`);
                if (r.timingMs !== null && Math.abs(r.timingMs) > 60) bits.push(`${Math.round(Math.abs(r.timingMs))} ms ${r.timingMs > 0 ? "late" : "early"}`);
                return (
                  <li key={r.index}>
                    <b>
                      #{r.index + 1} {noteNames(n.midi, cfg, song.tonic).primary}
                    </b>{" "}
                    <span className="muted">
                      ({noteNames(n.midi, cfg, song.tonic).secondary}, {n.string} string, {FINGER[n.finger] ?? `finger ${n.finger}`})
                    </span>{" "}
                    · {bits.join(", ") || "slow"}
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {tips.length > 0 && (
          <ul className="res-tips">
            {tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          <button className="btn btn-lime" onClick={onRetry}>
            ↻ Retry
          </button>
          <button className="btn" onClick={onSlower} disabled={s.rate <= 0.25}>
            🐢 Retry slower ({Math.round(Math.max(0.25, s.rate * 0.8) * 100)}%)
          </button>
          <button className="btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
