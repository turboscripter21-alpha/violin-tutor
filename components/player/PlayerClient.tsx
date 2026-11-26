"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { loadSong } from "@/lib/songs";
import { PlaybackEngine } from "@/lib/engine";
import { youtubeId, type YTPlayer } from "@/lib/youtube";
import type { Song } from "@/lib/types";
import type { CameraPreset } from "@/components/three/sceneTypes";
import ThemeToggle, { useTheme } from "@/components/ThemeToggle";
import TransportBar from "./TransportBar";
import NowPanel from "./NowPanel";
import YouTubeSync from "./YouTubeSync";
import FingerboardStrip from "./FingerboardStrip";
import HeadsUp from "./HeadsUp";
import TunerButton from "@/components/tuner/TunerButton";

const ViolinScene = dynamic(() => import("@/components/three/ViolinScene"), {
  ssr: false,
  loading: () => <div className="loading">Tuning the violin…</div>,
});

const PRESET_LABELS: Record<Exclude<CameraPreset, "bridge">, string> = { player: "Player view", side: "Side view", closeup: "Fingerboard" };
const ALL_PRESETS: CameraPreset[] = ["player", "side", "closeup", "bridge"];

export default function PlayerClient({ songId }: { songId: string }) {
  const [song, setSong] = useState<Song | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [rate, setRate] = useState(1);
  const [muted, setMuted] = useState(false);
  const [preset, setPreset] = useState<CameraPreset>("player");
  const [tick, setTick] = useState(0);
  const [ytId, setYtId] = useState<string | null>(null);
  const [ytInput, setYtInput] = useState("");
  const [ytNote, setYtNote] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [guide, setGuide] = useState(false);
  const [violinGlb, setViolinGlb] = useState(false);
  const [showStrip, setShowStrip] = useState(true);
  const [showSide, setShowSide] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem("vt-strip") === "0") setShowStrip(false);
      if (localStorage.getItem("vt-side") === "0") setShowSide(false);
    } catch {}
  }, []);
  const toggleSide = useCallback(() => {
    setShowSide((v) => {
      try {
        localStorage.setItem("vt-side", v ? "0" : "1");
      } catch {}
      return !v;
    });
    setTick((k) => k + 1);
  }, []);
  const toggleStrip = useCallback(() => {
    setShowStrip((v) => {
      try {
        localStorage.setItem("vt-strip", v ? "0" : "1");
      } catch {}
      return !v;
    });
    setTick((k) => k + 1);
  }, []);
  const engine = useRef<PlaybackEngine | null>(null);
  const dark = useTheme();

  // Load song + URL options (?yt=<id>&t=<seconds>&cam=side)
  useEffect(() => {
    let alive = true;
    const qs = new URLSearchParams(window.location.search);
    const yt = qs.get("yt");
    if (yt && youtubeId(yt)) setYtId(youtubeId(yt));
    const cam = qs.get("cam") as CameraPreset | null;
    if (cam && ALL_PRESETS.includes(cam)) setPreset(cam);
    loadSong(songId)
      .then((s) => {
        if (!alive) return;
        engine.current?.dispose();
        const e = new PlaybackEngine(s);
        engine.current = e;
        e.preload();
        const t0 = Number(qs.get("t"));
        if (t0 > 0) {
          e.seek(t0);
          setTime(t0);
        }
        setSong(s);
        setTick((k) => k + 1);
        (window as unknown as { __violinTutor?: unknown }).__violinTutor = { engine: e, song: s };
      })
      .catch((err) => alive && setError(err instanceof Error ? err.message : String(err)));
    return () => {
      alive = false;
      engine.current?.dispose();
      engine.current = null;
    };
  }, [songId]);

  // UI clock (~20 fps) + end of song
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      const e = engine.current;
      if (e) {
        const t = e.getTime();
        if (now - last > 50) {
          setTime(t);
          last = now;
        }
        if (t >= e.song.duration + 0.4) {
          e.pause();
          e.seek(0);
          setPlaying(false);
          setTime(0);
          setTick((k) => k + 1);
          return;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const togglePlay = useCallback(async () => {
    const e = engine.current;
    if (!e) return;
    if (e.playing) {
      e.pause();
      setPlaying(false);
      setTime(e.getTime());
      setTick((k) => k + 1);
    } else {
      try {
        (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.("landscape")?.catch(() => {});
      } catch {}
      await e.play();
      setPlaying(true);
    }
  }, []);

  const seek = useCallback((t: number) => {
    engine.current?.seek(t);
    setTime(t);
    setTick((k) => k + 1);
  }, []);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.target as HTMLElement)?.tagName === "INPUT") return;
      if (document.querySelector(".modal-backdrop")) return; // tuner open
      if (ev.code === "Space") {
        ev.preventDefault();
        togglePlay();
      }
      if (ev.code === "KeyF" && !ev.metaKey && !ev.ctrlKey && !ev.altKey) toggleStrip();
      if (ev.code === "KeyP" && !ev.metaKey && !ev.ctrlKey && !ev.altKey) toggleSide();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, toggleStrip, toggleSide]);

  const getTime = useCallback(() => engine.current?.getTime() ?? 0, []);

  const onYtReady = useCallback(
    (p: YTPlayer) => {
      setPlaying(false);
      engine.current?.attachVideo(p, offset);
      setYtNote(null);
    },
    [offset],
  );
  const onYtState = useCallback((isPlaying: boolean) => {
    const e = engine.current;
    if (!e || !e.videoMaster) return;
    // keep UI in sync when the user uses the video's own controls
    if (isPlaying !== e.playing) {
      e.playing = isPlaying;
      setPlaying(isPlaying);
      setTick((k) => k + 1);
    }
  }, []);
  const closeVideo = useCallback(() => {
    engine.current?.attachVideo(null);
    setYtId(null);
    setPlaying(false);
  }, []);

  useEffect(() => {
    if (engine.current?.videoMaster) engine.current.videoOffset = offset;
  }, [offset]);
  useEffect(() => engine.current?.setGuideWithVideo(guide), [guide]);

  if (error)
    return (
      <main className="home">
        <div className="card" style={{ maxWidth: 560 }}>
          <h2>Couldn&apos;t open this song</h2>
          <p className="muted">{error}</p>
          <Link className="btn btn-lime" href="/">
            Back to songs
          </Link>
        </div>
      </main>
    );

  return (
    <main className={`player ${showStrip ? "" : "no-strip"} ${showSide ? "" : "no-side"} ${ytId ? "has-pip" : ""}`}>
      <div className="player-canvas">
        {song && (
          <ViolinScene
            notes={song.notes}
            getTime={getTime}
            preset={preset}
            playing={playing}
            tick={tick}
            dark={dark}
            onViolinGlb={setViolinGlb}
            panel={showSide ? 310 : 0}
          />
        )}
        {!song && <div className="loading">Loading song…</div>}
      </div>

      <header className="player-top">
        <Link href="/" className="icon-btn" aria-label="Back to songs" title="Songs">
          ←
        </Link>
        <div className="card song-chip">
          <h1>{song?.title ?? "…"}</h1>
          <span className="muted">
            {song
              ? `${song.source} · ${song.notes.length} notes${song.transposed ? ` · moved ${song.transposed > 0 ? "up" : "down"} ${Math.abs(song.transposed / 12)} octave(s) to fit the violin` : ""}`
              : ""}
          </span>
        </div>
        <div style={{ flex: 1 }} />
        <div className="pills card" style={{ padding: 6, borderRadius: 999 }}>
          {(Object.keys(PRESET_LABELS) as (keyof typeof PRESET_LABELS)[]).map((p) => (
            <button key={p} className={`pill ${preset === p ? "on" : ""}`} onClick={() => setPreset(p)}>
              {PRESET_LABELS[p]}
            </button>
          ))}
        </div>
        <TunerButton
          className="btn"
          label="🎚 Tuner"
          onOpen={() => {
            if (engine.current?.playing) {
              engine.current.pause();
              setPlaying(false);
            }
          }}
        />
        <button
          className={`icon-btn ${showSide ? "" : "attn"}`}
          onClick={toggleSide}
          aria-pressed={showSide}
          aria-label={showSide ? "Hide side panel" : "Show side panel"}
          title={showSide ? "Hide side panel (P)" : "Show side panel (P)"}
        >
          {showSide ? "⇥" : "⇤"}
        </button>
        <ThemeToggle />
      </header>

      {song && <HeadsUp song={song} time={time} rate={rate} />}

      {song && showSide && (
        <aside className="side">
          <NowPanel song={song} time={time} />
          <div className="card">
            <span className="label">Play along with YouTube (optional)</span>
            {ytId ? (
              <>
                <label className="toggle">
                  <input type="checkbox" checked={guide} onChange={(e) => setGuide(e.target.checked)} /> Play violin audio
                  with video
                </label>
                <p className="muted" style={{ margin: "6px 0 0" }}>
                  The video is the clock. Set “Notes start at” to the second where the melody begins.
                </p>
              </>
            ) : (
              <div className="row">
                <input
                  className="input"
                  style={{ padding: "9px 12px", fontSize: 13 }}
                  placeholder="YouTube link"
                  value={ytInput}
                  onChange={(e) => setYtInput(e.target.value)}
                />
                <button
                  className="pill on"
                  onClick={() => {
                    const id = youtubeId(ytInput);
                    if (id) {
                      setYtId(id);
                      setYtNote(null);
                    } else setYtNote("That doesn't look like a YouTube link.");
                  }}
                >
                  Add
                </button>
              </div>
            )}
            {ytNote && <div className="error">{ytNote}</div>}
          </div>
          <div className="card">
            <span className="label">Legend</span>
            <p className="muted" style={{ margin: 0 }}>
              <b style={{ color: "#e0a000" }}>●</b> gold dot = press here now · faint dots = next notes · gold ring = open
              string. Drag to orbit, scroll to zoom.
            </p>
          </div>
        </aside>
      )}

      {ytId && (
        <YouTubeSync
          videoId={ytId}
          offset={offset}
          onOffset={setOffset}
          onReady={onYtReady}
          onState={onYtState}
          onError={(m) => {
            setYtNote(m);
            engine.current?.attachVideo(null);
          }}
          onClose={closeVideo}
        />
      )}

      {song && (
        <TransportBar
          song={song}
          time={time}
          playing={playing}
          rate={rate}
          muted={muted}
          strip={showStrip}
          onStrip={toggleStrip}
          onPlay={togglePlay}
          onRestart={() => seek(0)}
          onSeek={seek}
          onRate={(r) => {
            setRate(r);
            engine.current?.setRate(r);
          }}
          onMute={() => {
            setMuted(!muted);
            engine.current?.setMuted(!muted);
          }}
        />
      )}
      {song && showStrip && <FingerboardStrip song={song} time={time} />}
      <div className="credit">
        {violinGlb ? (
          <>
            Violin model: “Violin” by Voldepreuss (
            <a href="https://sketchfab.com/3d-models/violin-0162dea1b1044cd281c57af5e5fc2046" target="_blank" rel="noreferrer">
              Sketchfab
            </a>
            , CC BY 4.0) ·{" "}
          </>
        ) : (
          <>Placeholder violin (procedural) · </>
        )}
        Bow: 3DAssets.dev (CC0) · Violin samples: VSO2 via tonejs-instruments (CC BY 3.0)
      </div>
    </main>
  );
}
