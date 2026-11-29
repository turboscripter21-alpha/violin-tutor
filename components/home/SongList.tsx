"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CATALOG, LEVEL_LABEL } from "@/lib/catalog";
import { listLibrary } from "@/lib/songs";
import { getSkill } from "@/lib/levels";
import type { SkillLevel, Song } from "@/lib/types";

const TINTS = ["lav", "sky", "mint", "cream"];
type Group = "All" | "Indian" | "International";
const LEVELS = Object.keys(LEVEL_LABEL) as SkillLevel[];

/** Song search across the built-in catalog + this device's library, with filters. */
export default function SongList({ query, yt }: { query: string; yt: string | null }) {
  const [group, setGroup] = useState<Group>("All");
  const [level, setLevel] = useState<SkillLevel | "any">("any");
  const [lib, setLib] = useState<Song[]>([]);
  const [skill, setSkill] = useState<SkillLevel | null>(null);
  useEffect(() => {
    setLib(listLibrary());
    setSkill(getSkill());
  }, []);
  const q = yt ? "" : query.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  const match = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  const songs = CATALOG.filter(
    (s) => (group === "All" || s.group === group) && (level === "any" || s.level === level) && (!words.length || match(`${s.title} ${s.subtitle} ${s.group} ${(s.tags ?? []).join(" ")} ${LEVEL_LABEL[s.level]}`)),
  );
  const mine = lib.filter((s) => !words.length || match(`${s.title} ${s.source}`));
  const ytq = yt ? `?yt=${yt}` : "";

  return (
    <>
      <div className="section-title" style={{ flexWrap: "wrap", gap: 10 }}>
        <h2>Songs</h2>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <div className="seg card" role="radiogroup" aria-label="Filter by origin">
            {(["All", "Indian", "International"] as Group[]).map((g) => (
              <button key={g} role="radio" aria-checked={group === g} className={`pill ${group === g ? "on" : ""}`} onClick={() => setGroup(g)}>
                {g}
              </button>
            ))}
          </div>
          <div className="seg card" role="radiogroup" aria-label="Filter by level">
            <button role="radio" aria-checked={level === "any"} className={`pill ${level === "any" ? "on" : ""}`} onClick={() => setLevel("any")}>
              Any level
            </button>
            {LEVELS.filter((l) => CATALOG.some((c) => c.level === l)).map((l) => (
              <button key={l} role="radio" aria-checked={level === l} className={`pill ${level === l ? "on" : ""}`} onClick={() => setLevel(l)}>
                {LEVEL_LABEL[l]}
                {skill === l ? " ★" : ""}
              </button>
            ))}
          </div>
        </div>
      </div>

      {mine.length > 0 && (
        <section>
          <div className="section-title">
            <h3>My library</h3>
            <Link href="/import" className="muted">
              Manage →
            </Link>
          </div>
          <div className="song-grid">
            {mine.slice(0, 8).map((s, i) => (
              <Link key={s.id} href={`/play/${s.id}${ytq}`} className={`card song-card ${TINTS[i % 4]}`}>
                <span className="tag">{s.youtube ? "🎬 Imported" : "Imported"}</span>
                <h3>{s.title}</h3>
                <span className="muted">
                  {s.source} · {s.notes.length} notes
                </span>
                <span className="pill on play">▶ Play</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {songs.length === 0 && mine.length === 0 ? (
        <div className="card" style={{ marginTop: 10 }}>
          <b>No built-in song matches “{query}”.</b>
          <p className="muted">Import it instead: paste its YouTube link, or upload an MP3 / MIDI / MusicXML.</p>
          <Link href="/import" className="btn btn-lime">
            ➕ Import a song
          </Link>
        </div>
      ) : (
        (["Indian", "International"] as const).map((g) => {
          const list = songs.filter((s) => s.group === g);
          return list.length ? (
            <section key={g}>
              <div className="section-title">
                <h3>{g}</h3>
                <span className="muted">{list.length} ready to play</span>
              </div>
              <div className="song-grid">
                {list.map((s, i) => (
                  <Link key={s.id} href={`/play/${s.id}${ytq}`} className={`card song-card ${TINTS[(i + (g === "Indian" ? 2 : 0)) % 4]}`}>
                    <span className="tag">
                      {LEVEL_LABEL[s.level]}
                      {skill === s.level ? " ★" : ""}
                    </span>
                    <h3>{s.title}</h3>
                    <span className="muted">{s.subtitle}</span>
                    <span className="pill on play">▶ Play on violin</span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null;
        })
      )}
    </>
  );
}
