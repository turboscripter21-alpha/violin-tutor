"use client";
import type { Song } from "@/lib/types";
import { noteStateAt } from "@/lib/timeline";
import { STRING_COLORS } from "./TransportBar";
import { noteNames, useSettings } from "@/lib/settings";

const FINGER_NAMES = ["Open", "1st", "2nd", "3rd", "4th"];

export default function NowPanel({ song, time }: { song: Song; time: number }) {
  const st = noteStateAt(song.notes, time);
  const cfg = useSettings();
  const nn = (m: number) => noteNames(m, cfg, song.tonic);
  const n = st.current ?? song.notes[Math.max(0, st.index)] ?? null;
  const upcoming = song.notes.slice(st.index + 1, st.index + 6);
  return (
    <div className="card">
      <span className="eyebrow">{st.current ? "Now playing" : st.index < 0 ? "First note" : "Rest"}</span>
      {n && (
        <div className="now" style={{ marginTop: 8 }}>
          <div className={`now-finger ${n.finger === 0 ? "open" : ""}`}>{n.finger === 0 ? `Open\n${n.string}` : n.finger}</div>
          <div className="now-meta">
            <span className="big">
              {nn(n.midi).primary} · {n.string} string
            </span>
            <span className="muted">
              {FINGER_NAMES[n.finger]} finger{n.finger === 0 ? " (no finger)" : ""}
              {n.position > 1 ? ` · ${n.position}th position` : " · 1st position"}
            </span>
            <span className="bow-badge">
              {n.bow === "down" ? "⬇ Down-bow" : "⬆ Up-bow"}
              {n.slur !== undefined ? " · slur" : ""}
            </span>
          </div>
        </div>
      )}
      <div className="strings-row">
        {["G", "D", "A", "E"].map((s, i) => (
          <div key={s} className={`string-cell ${st.current?.stringIndex === i ? "on" : ""}`} style={st.current?.stringIndex === i ? undefined : { color: STRING_COLORS[i] }}>
            {s}
          </div>
        ))}
      </div>
      {upcoming.length > 0 && (
        <>
          <span className="label" style={{ marginTop: 12 }}>
            Up next
          </span>
          <div className="upnext">
            {upcoming.map((u) => (
              <span key={u.index} style={{ borderColor: STRING_COLORS[u.stringIndex] }}>
                {u.string}
                {u.finger === 0 ? "0" : u.finger} · {nn(u.midi).primary}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
