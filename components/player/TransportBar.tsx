"use client";
import { memo, type ReactNode } from "react";
import type { Song } from "@/lib/types";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const STRING_COLORS = ["#9b7bd8", "#4aa3df", "#3bbf8f", "#f0a030"];

const NoteStrip = memo(function NoteStrip({ song }: { song: Song }) {
  return (
    <div className="notes-strip" aria-hidden>
      {song.notes.map((n) => (
        <i
          key={n.index}
          style={{
            left: `${(n.time / song.duration) * 100}%`,
            width: `${Math.max(0.3, (n.duration / song.duration) * 100 - 0.15)}%`,
            background: STRING_COLORS[n.stringIndex],
          }}
        />
      ))}
    </div>
  );
});

export default function TransportBar({
  song,
  time,
  playing,
  rate,
  muted,
  onPlay,
  onRestart,
  onSeek,
  onRate,
  onMute,
  strip,
  onStrip,
  loop,
  children,
}: {
  song: Song;
  time: number;
  playing: boolean;
  rate: number;
  muted: boolean;
  onPlay: () => void;
  onRestart: () => void;
  onSeek: (t: number) => void;
  onRate: (r: number) => void;
  onMute: () => void;
  strip: boolean;
  onStrip: () => void;
  loop?: { a: number | null; b: number | null };
  children?: ReactNode;
}) {
  return (
    <div className="transport" role="toolbar" aria-label="Playback">
      <button className="play-btn" onClick={onPlay} aria-label={playing ? "Pause" : "Play"} title="Play / pause (Space)">
        {playing ? (
          <svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5" /><rect x="14" y="5" width="4" height="14" rx="1.5" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>
        )}
      </button>
      <button className="t-btn" onClick={onRestart} aria-label="Restart" title="Restart">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 4v6h6" /><path d="M20 12a8 8 0 1 1-2.3-5.7L4 10" /></svg>
      </button>
      <button className="t-btn" onClick={() => onSeek(Math.max(0, time - 5))} aria-label="Back 5 seconds" title="Back 5 s">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M11 6v12l-8.5-6L11 6zm9 0v12l-8.5-6L20 6z" /></svg>
      </button>
      <div className="timeline">
        <NoteStrip song={song} />
        {loop && loop.a !== null && (
          <div
            className="loop-range"
            aria-hidden
            style={{
              left: `${(loop.a / song.duration) * 100}%`,
              width: loop.b !== null ? `${((loop.b - loop.a) / song.duration) * 100}%` : 0,
            }}
          >
            <span className="loop-m a">A</span>
            {loop.b !== null && <span className="loop-m b">B</span>}
          </div>
        )}
        <input
          type="range"
          min={0}
          max={song.duration}
          step={0.01}
          value={Math.min(time, song.duration)}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Seek"
        />
        <div className="time-row">
          <span>{fmt(time / rate)}</span>
          <span>{fmt(song.duration / rate)}</span>
        </div>
      </div>
      <div className="tempo">
        <div className="time-row">
          <span>Tempo</span>
          <span>{Math.round(rate * 100)}%</span>
        </div>
        <input type="range" min={0.25} max={1.5} step={0.05} value={rate} onChange={(e) => onRate(Number(e.target.value))} aria-label="Tempo" />
      </div>
      {children}
      <button
        className={`pill strip-pill ${strip ? "on" : ""}`}
        onClick={onStrip}
        aria-pressed={strip}
        title="Show / hide the 2D fingering map (F)"
      >
        Fingering map
      </button>
      <button className="t-btn" onClick={onMute} aria-label={muted ? "Unmute" : "Mute"} title={muted ? "Unmute violin" : "Mute violin"}>
        {muted ? "🔇" : "🔊"}
      </button>
    </div>
  );
}
