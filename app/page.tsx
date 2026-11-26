"use client";
import { useState } from "react";
import HeroSearch from "@/components/home/HeroSearch";
import SongList from "@/components/home/SongList";
import ThemeToggle from "@/components/ThemeToggle";
import TunerButton from "@/components/tuner/TunerButton";
import { youtubeId } from "@/lib/youtube";

export default function Home() {
  const [query, setQuery] = useState("");
  const yt = youtubeId(query);
  return (
    <main className="home">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">𝄞</span> Violin Tutor
        </div>
        <div className="row">
          <TunerButton className="btn btn-lime" label="🎚 Tune my violin" />
          <ThemeToggle />
        </div>
      </header>

      <section className="hero">
        <div className="card hero-copy">
          <span className="eyebrow">Stage 1 · 3D song player</span>
          <h1>Watch a 3D violin play your song.</h1>
          <p>
            Golden dots show exactly where each finger goes, and the bow moves the real way: which string, down or up,
            and how long. Pick a song, press play, and follow along.
          </p>
          <HeroSearch query={query} onQuery={setQuery} />
        </div>
        <div className="card lav hero-art">
          <div className="violin-emoji" aria-hidden>
            🎻
          </div>
          <div className="steps" style={{ position: "absolute", left: 16, right: 16, bottom: 16 }}>
            <div className="step">
              <b>1 · Pick</b>a starter song or upload a score
            </div>
            <div className="step">
              <b>2 · Watch</b>gold dots + bow in 3D
            </div>
            <div className="step">
              <b>3 · Slow it</b>down with the tempo slider
            </div>
          </div>
        </div>
      </section>

      <SongList query={query} yt={yt} />

      <p className="foot">
        Starter songs are public-domain melodies written out for this app. Film and pop songs aren&apos;t bundled because
        their scores are copyrighted: upload a MusicXML or MIDI you&apos;re allowed to use. Bow model: “Violin Bow” from
        3DAssets.dev (CC0).
      </p>
    </main>
  );
}
