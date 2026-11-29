"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import AppNav from "@/components/AppNav";
import HeroSearch from "@/components/home/HeroSearch";
import SongList from "@/components/home/SongList";
import { useTheme } from "@/components/ThemeToggle";
import { youtubeId } from "@/lib/youtube";
import SceneBoundary from "@/components/SceneBoundary";

const ScrollViolin = dynamic(() => import("@/components/home/ScrollViolin"), { ssr: false, loading: () => <div className="sv-loading">🎻</div> });

const STORY = [
  { eyebrow: "See it", title: "Golden dots show every finger", text: "Each note lights up exactly where to press: string, finger and position, on a 3D violin and on a flat fingering map you can read at a glance." },
  { eyebrow: "Bow it", title: "The bow moves the real way", text: "Down-bow, up-bow, how much bow and which string: slurs stay in one stroke, just like your teacher shows you." },
  { eyebrow: "Play it", title: "It listens and waits for you", text: "Turn on the mic: wait mode pauses until you play the right note in tune, then scores your pitch and timing with friendly hints." },
  { eyebrow: "Any song", title: "Paste a YouTube link or an MP3", text: "AI in your browser turns the melody into violin notes. Fix anything in the note editor, at Easy, Medium or Original level, with Sa Re Ga names if you like." },
];

export default function Home() {
  const [query, setQuery] = useState("");
  const yt = youtubeId(query);
  const dark = useTheme();
  const progress = useRef(0);
  const story = useRef<HTMLDivElement>(null);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(matchMedia("(prefers-reduced-motion: reduce)").matches);
    const on = () => {
      const el = story.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.4;
      progress.current = Math.min(1, Math.max(0, (window.innerHeight * 0.35 - r.top) / Math.max(1, total)));
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);

  return (
    <main className="home landing">
      <AppNav />
      <div className="sv-stage" aria-hidden>
        {!reduced ? (
          <SceneBoundary>
            <ScrollViolin progress={progress} dark={dark} />
          </SceneBoundary>
        ) : <div className="sv-loading">🎻</div>}
      </div>

      <section className="land-hero">
        <span className="eyebrow">Free · in your browser · every level</span>
        <h1>
          Learn any song
          <br />
          on the violin.
        </h1>
        <p>A 3D violin shows each finger and bow stroke, then listens while you play. Search a song, paste a YouTube link, or start with a lesson.</p>
        <HeroSearch query={query} onQuery={setQuery} />
        <div className="row" style={{ marginTop: 14, flexWrap: "wrap" }}>
          <a href="#songs" className="btn btn-lime">
            🎵 Browse songs
          </a>
          <Link href="/skill-test" className="btn">
            🎯 Find my level
          </Link>
          <Link href="/learn" className="btn">
            🎓 Lessons
          </Link>
        </div>
        <span className="scroll-hint" aria-hidden>
          Scroll to see how it works ↓
        </span>
      </section>

      <div className="story" ref={story}>
        {STORY.map((s) => (
          <section key={s.title} className="story-step">
            <div className="card">
              <span className="eyebrow">{s.eyebrow}</span>
              <h2>{s.title}</h2>
              <p>{s.text}</p>
            </div>
          </section>
        ))}
      </div>

      <div id="songs" className="songs-area">
        <SongList query={query} yt={yt} />
      </div>

      <p className="foot">
        Built-in songs are public-domain melodies written out for this app. Film and pop songs aren&apos;t bundled because their notes are copyrighted: import a recording or score
        you&apos;re allowed to use. <Link href="/credits">Credits &amp; licences</Link>.
      </p>
    </main>
  );
}
