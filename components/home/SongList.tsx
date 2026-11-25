"use client";
import Link from "next/link";
import { CATALOG } from "@/lib/catalog";

const TINTS = ["lav", "sky", "mint", "cream"];

export default function SongList({ query, yt }: { query: string; yt: string | null }) {
  const q = yt ? "" : query.trim().toLowerCase();
  const songs = CATALOG.filter((s) => !q || (s.title + " " + s.subtitle).toLowerCase().includes(q));
  const groups = (["Indian", "International"] as const).map((g) => ({ g, songs: songs.filter((s) => s.group === g) }));
  if (!songs.length)
    return (
      <p className="muted" style={{ marginTop: 18 }}>
        No starter song matches “{query}”. Upload its MusicXML or MIDI score instead.
      </p>
    );
  return (
    <>
      {groups.map(({ g, songs }) =>
        songs.length ? (
          <section key={g}>
            <div className="section-title">
              <h2>{g === "Indian" ? "Indian" : "International"}</h2>
              <span className="muted">{songs.length} ready to play</span>
            </div>
            <div className="song-grid">
              {songs.map((s, i) => (
                <Link key={s.id} href={`/play/${s.id}${yt ? `?yt=${yt}` : ""}`} className={`card song-card ${TINTS[(i + (g === "Indian" ? 2 : 0)) % 4]}`}>
                  <span className="tag">{s.format === "midi" ? "MIDI" : "MusicXML"}</span>
                  <h3>{s.title}</h3>
                  <span className="muted">{s.subtitle}</span>
                  <span className="pill on play">▶ Play on violin</span>
                </Link>
              ))}
            </div>
          </section>
        ) : null,
      )}
    </>
  );
}
