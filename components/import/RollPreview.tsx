"use client";
import type { Song } from "@/lib/types";

const STRING_COLORS = ["#9b7be0", "#3e9be0", "#2fb36b", "#e0a43e"];

/** Small read-only piano-roll of a song (colour = string). */
export default function RollPreview({ song, height = 120 }: { song: Song; height?: number }) {
  if (!song.notes.length) return null;
  const lo = Math.min(...song.notes.map((n) => n.midi)) - 1;
  const hi = Math.max(...song.notes.map((n) => n.midi)) + 1;
  const W = 1000;
  const sx = W / Math.max(1, song.duration);
  const sy = height / Math.max(1, hi - lo);
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="roll-preview" preserveAspectRatio="none" role="img" aria-label={`Melody preview: ${song.notes.length} notes`}>
      {song.notes.map((n) => (
        <rect key={n.index} x={n.time * sx} y={(hi - n.midi - 1) * sy} width={Math.max(2, n.duration * sx)} height={Math.max(2, sy - 1)} rx={2} fill={STRING_COLORS[n.stringIndex]} />
      ))}
    </svg>
  );
}
