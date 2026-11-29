"use client";
import { useEffect, useRef, useState } from "react";
import type { Note, Song } from "@/lib/types";
import { focusNotes } from "./HeadsUp";
import { fingerNote, midiToName, OPEN_MIDI, sargamName } from "@/lib/fingering";
import { noteNames, useSettings } from "@/lib/settings";
import { FEEDBACK_COLORS, type PracticeView } from "@/lib/practiceView";

/**
 * Primary 2D fingering view: a flat fingerboard map that is readable at a glance.
 * Nut on the left, strings drawn as violin tab (E on top, G at the bottom),
 * 1st-position finger spots, the current note as a big gold dot with its finger
 * number, the next notes as fading ghost dots, and the bow direction on the right.
 */
const ROWS = [3, 2, 1, 0]; // stringIndex per row, top to bottom: E A D G
const STRING_NAMES = ["G", "D", "A", "E"];
const STRING_COLORS = ["#9b7bd8", "#4aa3df", "#3bbf8f", "#f0a030"];
const SPAN = 12; // semitones shown (an octave = half the string)
const SPOTS: { n: number; label: string }[] = [
  { n: 1, label: "low 1" },
  { n: 2, label: "1" },
  { n: 3, label: "low 2" },
  { n: 4, label: "high 2" },
  { n: 5, label: "3" },
  { n: 6, label: "high 3" },
  { n: 7, label: "4" },
];
const FINGER_TEXT = ["Open", "1st", "2nd", "3rd", "4th"];
const d = (n: number) => 1 - Math.pow(2, -n / 12); // fraction of the string from the nut

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 1000, h: 150 });
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

export default function FingerboardStrip({ song, time, practice }: { song: Song; time: number; practice?: PracticeView | null }) {
  const [ref, size] = useWidth<HTMLDivElement>();
  const width = size.w;
  const cfg = useSettings();

  // Same focus logic as the heads-up card: ghost #1 is the card's "Then" note.
  const { st, shown } = focusNotes(song, time, practice?.focus);
  const fb = practice?.feedback;
  const cur = practice ? (shown && time >= shown.time - 0.005 ? shown : null) : st.current;
  const ghosts = shown ? song.notes.slice(shown.index + 1, shown.index + 4) : [];


  const H = Math.max(100, Math.min(150, size.h || 150));
  const labelW = 46;
  const x0 = labelW + 34; // nut
  const x1 = width - 12;
  const top = H < 130 ? 30 : 34;
  const gap = (H - top - 14) / 3;
  const rowY = (si: number) => top + ROWS.indexOf(si) * gap;
  const xOf = (n: number) => x0 + (d(Math.min(n, SPAN)) / d(SPAN)) * (x1 - x0);
  // dots sit in the middle of the finger cell, the same spot as the note-name labels
  const dotX = (n: Note) => (n.finger === 0 ? x0 - 18 : (xOf(n.semitones) + xOf(n.semitones - 1)) / 2);

  // Where the player actually is (from the mic), drawn as a coloured ring
  let det: { x: number; y: number } | null = null;
  if (fb && fb.detectedMidi !== null && fb.detectedMidi > 53) {
    const m = fb.detectedMidi;
    let si = shown && m >= OPEN_MIDI[shown.stringIndex] - 0.5 && m <= OPEN_MIDI[shown.stringIndex] + SPAN + 0.5 ? shown.stringIndex : fingerNote(Math.max(55, Math.round(m))).stringIndex;
    if (m < OPEN_MIDI[si] - 0.5) si = 0;
    const n = m - OPEN_MIDI[si];
    det = { x: n < 0.5 ? x0 - 18 : (xOf(n) + xOf(n - 1)) / 2, y: rowY(si) };
  }
  // Bow contact 0..1 (frog..tip) right now
  const bowPos = cur ? cur.bowStart + (cur.bowEnd - cur.bowStart) * st.progress : shown?.bowStart ?? 0;

  return (
    <div className="fb-strip card" aria-label="Fingering map">
      <div className="fb-board" ref={ref}>
        <svg width="100%" height={H} style={{ position: "absolute", inset: 0 }} viewBox={`0 0 ${width} ${H}`} role="img" aria-label={shown ? `${shown.name}: ${shown.string} string, ${FINGER_TEXT[shown.finger]} finger` : "Fingering"}>
          <defs>
            <radialGradient id="fbGold" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fff6c2" />
              <stop offset="55%" stopColor="#ffc53d" />
              <stop offset="100%" stopColor="#e09a00" />
            </radialGradient>
            <filter id="fbGlow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="6" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {/* fingerboard */}
          <rect x={x0} y={top - 16} width={x1 - x0} height={gap * 3 + 32} rx={10} className="fb-wood" />
          {/* finger spot columns + header */}
          {SPOTS.map((s) => (
            <g key={s.n}>
              <line x1={xOf(s.n)} x2={xOf(s.n)} y1={top - 16} y2={top + gap * 3 + 16} className={`fb-fret ${s.label.length === 1 ? "main" : ""}`} />
              <text x={(xOf(s.n) + xOf(s.n - 1)) / 2} y={12} className={`fb-head ${shown && shown.finger > 0 && shown.position === 1 && shown.semitones === s.n ? "on" : ""}`} textAnchor="middle">
                {s.label}
              </text>
            </g>
          ))}
          <text x={(xOf(9) + xOf(SPAN)) / 2} y={12} className="fb-head" textAnchor="middle">
            higher positions →
          </text>
          {/* nut */}
          <rect x={x0 - 4} y={top - 16} width={6} height={gap * 3 + 32} rx={2} className="fb-nut" />
          {/* strings */}
          {ROWS.map((si) => {
            const y = rowY(si);
            const active = shown?.stringIndex === si && !!cur;
            return (
              <g key={si}>
                <text x={labelW / 2} y={y + 6} textAnchor="middle" className={`fb-sname ${active ? "on" : ""}`} style={active ? undefined : { fill: STRING_COLORS[si] }}>
                  {STRING_NAMES[si]}
                </text>
                {active && <line x1={x0 - 30} x2={x1} y1={y} y2={y} stroke="#ffc53d" strokeWidth={9} strokeOpacity={0.35} strokeLinecap="round" />}
                <line x1={x0 - 30} x2={x1} y1={y} y2={y} className="fb-string" strokeWidth={active ? 3.2 : 1.2 + (3 - si) * 0.45} stroke={active ? "#ffc53d" : undefined} />
                {/* note names at 1st-position spots */}
                {SPOTS.map((s) => (
                  <text key={s.n} x={(xOf(s.n) + xOf(s.n - 1)) / 2} y={y - 6} textAnchor="middle" className="fb-spot">
                    {cfg.sargam ? sargamName(OPEN_MIDI[si] + s.n, cfg.tonic ?? song.tonic ?? 0) : midiToName(OPEN_MIDI[si] + s.n).replace(/\d+$/, "")}
                  </text>
                ))}
              </g>
            );
          })}
          {/* ghost dots: next notes, fading */}
          {ghosts.map((g, k) => (
            <g key={g.index} opacity={0.62 - k * 0.17}>
              <circle cx={dotX(g)} cy={rowY(g.stringIndex)} r={12 - k * 1.5} className="fb-ghost" />
              <text x={dotX(g)} y={rowY(g.stringIndex) + 4.5} textAnchor="middle" className="fb-ghost-t">
                {g.finger}
              </text>
              <text x={dotX(g) + 14} y={rowY(g.stringIndex) - 9} className="fb-order">
                {k + 1}
              </text>
            </g>
          ))}
          {/* detected pitch */}
          {det && (
            <g className="fb-det">
              <circle cx={det.x} cy={det.y} r={15} fill="none" stroke={FEEDBACK_COLORS[fb!.state]} strokeWidth={4} />
              <text x={det.x} y={det.y - 20} textAnchor="middle" className="fb-det-t" style={{ fill: FEEDBACK_COLORS[fb!.state] }}>
                you
              </text>
            </g>
          )}
          {/* current note */}
          {shown && (
            <g opacity={cur ? 1 : 0.55}>
              <circle cx={dotX(shown)} cy={rowY(shown.stringIndex)} r={19} fill="url(#fbGold)" filter="url(#fbGlow)" className={cur ? "fb-pulse" : ""} />
              {fb && fb.state !== "silent" && <circle cx={dotX(shown)} cy={rowY(shown.stringIndex)} r={23} fill="none" stroke={FEEDBACK_COLORS[fb.state]} strokeWidth={4} />}
              <text x={dotX(shown)} y={rowY(shown.stringIndex) + 7.5} textAnchor="middle" className="fb-cur-t">
                {shown.finger}
              </text>
              {shown.position > 1 && (
                <text x={dotX(shown)} y={rowY(shown.stringIndex) + 32} textAnchor="middle" className="fb-pos">
                  {shown.position}th pos
                </text>
              )}
            </g>
          )}
        </svg>
      </div>
      <div className="fb-info">
        {shown ? (
          <>
            <div className="fb-note">
              <span className="fb-big">
                {noteNames(shown.midi, cfg, song.tonic).primary} <span className="fb-sargam">{noteNames(shown.midi, cfg, song.tonic).secondary}</span>
              </span>
              <span className="muted">
                {shown.string} string · {shown.finger === 0 ? "open" : `${FINGER_TEXT[shown.finger]} finger`}
                {!cur && " · next"}
              </span>
            </div>
            <div className={`fb-bow ${shown.bow}`}>
              <span className="fb-bow-sym" aria-hidden>
                {shown.bow === "down" ? "⊓" : "V"}
              </span>
              <span className="fb-bow-arrow" aria-hidden>
                {shown.bow === "down" ? "→" : "←"}
              </span>
              <b>{shown.bow === "down" ? "Down-bow" : "Up-bow"}</b>
              {shown.slur !== undefined && <span className="muted"> · slur</span>}
            </div>
            <div className="fb-bowbar" title="Bow position: frog to tip">
              <span>Frog</span>
              <div className="fb-track">
                <i style={{ left: `${Math.max(0, Math.min(1, bowPos)) * 100}%` }} />
              </div>
              <span>Tip</span>
            </div>
          </>
        ) : (
          <span className="muted">Press play</span>
        )}
      </div>
    </div>
  );
}

