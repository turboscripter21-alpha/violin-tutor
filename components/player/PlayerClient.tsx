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
import ResultsModal from "./ResultsModal";
import SceneBoundary from "@/components/SceneBoundary";
import { mic, MIC_MESSAGES } from "@/lib/mic";
import { useMicState } from "@/components/tuner/usePitch";
import { LEVELS, loadBest, PracticeSession, saveBest, type Level, type PracticeSummary } from "@/lib/practice";
import type { PracticeView } from "@/lib/practiceView";
import { getReferenceSampler } from "@/lib/violinSampler";
import { midiToName } from "@/lib/fingering";
import { arrange, ARRANGEMENTS, type Arrangement } from "@/lib/arrange";
import { getSkill, levelProfile } from "@/lib/levels";
import { LEVEL_LABEL } from "@/lib/catalog";
import { markLessonDone } from "@/lib/lessons";
import { recordSession } from "@/lib/progress";
import { setSettings, useSettings } from "@/lib/settings";

const LEVEL_ORDER: Level[] = ["easy", "normal", "strict"];
const COUNT_IN_SEC = 3;

const ViolinScene = dynamic(() => import("@/components/three/ViolinScene"), {
  ssr: false,
  loading: () => <div className="loading">Tuning the violin…</div>,
});

const PRESET_LABELS: Record<Exclude<CameraPreset, "bridge">, string> = { player: "Player view", side: "Side view", closeup: "Fingerboard" };
const ALL_PRESETS: CameraPreset[] = ["player", "side", "closeup", "bridge"];

export default function PlayerClient({ songId }: { songId: string }) {
  const [song, setSong] = useState<Song | null>(null);
  const [arrReq, setArrReq] = useState<Arrangement | null>(null);
  const [arrUsed, setArrUsed] = useState<Arrangement>("original");
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [rate, setRate] = useState(1);
  const rateRef = useRef(1);
  rateRef.current = rate;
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
      const side = localStorage.getItem("vt-side");
      // Phones in landscape: start with the side panel closed so the violin stays visible.
      if (side === "0" || (side === null && window.innerHeight < 460)) setShowSide(false);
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
  const cfg = useSettings();

  // ---- practice (mic) state ----
  const session = useRef<PracticeSession | null>(null);
  const listeningRef = useRef(false);
  const [listening, setListening] = useState(false);
  const [waitMode, setWaitMode] = useState(true);
  const [level, setLevel] = useState<Level>("normal");
  const [loop, setLoop] = useState<{ a: number | null; b: number | null }>({ a: null, b: null });
  const loopRef = useRef<{ a: number; b: number } | null>(null);
  const [pview, setPview] = useState<PracticeView | null>(null);
  const [summary, setSummary] = useState<{ s: PracticeSummary; isBest: boolean; best: { accuracy: number; timing: number | null } | null } | null>(null);
  const { state: micState } = useMicState();
  const [micAsked, setMicAsked] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem("vt-wait") === "0") setWaitMode(false);
      const l = localStorage.getItem("vt-level") as Level | null;
      if (l && l in LEVELS) setLevel(l);
    } catch {}
  }, []);
  useEffect(() => {
    if (session.current) session.current.waitMode = waitMode;
    try {
      localStorage.setItem("vt-wait", waitMode ? "1" : "0");
    } catch {}
  }, [waitMode]);
  useEffect(() => {
    if (session.current) session.current.level = level;
    try {
      localStorage.setItem("vt-level", level);
    } catch {}
  }, [level]);
  useEffect(() => {
    loopRef.current = loop.a !== null && loop.b !== null && loop.b - loop.a > 0.2 ? { a: loop.a, b: loop.b } : null;
    if (session.current) session.current.loop = loopRef.current;
  }, [loop]);

  // Load song + URL options (?yt=<id>&t=<seconds>&cam=side)
  useEffect(() => {
    let alive = true;
    const qs = new URLSearchParams(window.location.search);
    const yt = qs.get("yt");
    if (yt && youtubeId(yt)) setYtId(youtubeId(yt));
    const cam = qs.get("cam") as CameraPreset | null;
    if (cam && ALL_PRESETS.includes(cam)) setPreset(cam);
    loadSong(songId)
      .then((base) => {
        if (!alive) return;
        const skill = getSkill();
        const qv = qs.get("v") as Arrangement | null;
        const want: Arrangement =
          arrReq ?? (qv && ARRANGEMENTS.some((a) => a.id === qv) ? qv : songId.startsWith("lesson-") || !skill ? "original" : levelProfile(skill).arrangement);
        const s = arrange(base, want);
        setArrUsed(want);
        if (!arrReq && skill && !qs.get("tempo")) {
          const r = levelProfile(skill).tempo;
          setRate(r);
          queueMicrotask(() => engine.current?.setRate(r));
        }
        const qt = Number(qs.get("tempo"));
        if (qt >= 0.25 && qt <= 1.5) {
          setRate(qt);
          queueMicrotask(() => engine.current?.setRate(qt));
        }
        engine.current?.dispose();
        const e = new PlaybackEngine(s);
        engine.current = e;
        if (rateRef.current !== 1) e.setRate(rateRef.current);
        e.preload();
        const t0 = Number(qs.get("t"));
        if (t0 > 0) {
          e.seek(t0);
          setTime(t0);
        }
        setSong(s);
        if (!yt && s.youtube) {
          setYtId(s.youtube);
          setOffset(s.videoOffset ?? 0);
        }
        setTick((k) => k + 1);
        (window as unknown as { __violinTutor?: unknown }).__violinTutor = {
          engine: e,
          song: s,
          get session() {
            return session.current;
          },
          mic,
        };
      })
      .catch((err) => alive && setError(err instanceof Error ? err.message : String(err)));
    return () => {
      alive = false;
      engine.current?.dispose();
      engine.current = null;
      if (listeningRef.current) {
        listeningRef.current = false;
        mic.release();
      }
      session.current = null;
    };
  }, [songId, arrReq]);

  const chooseArrangement = useCallback((a: Arrangement) => {
    const u = new URL(window.location.href);
    u.searchParams.set("v", a);
    u.searchParams.delete("t");
    window.history.replaceState(null, "", u.toString());
    setPlaying(false);
    setArrReq(a);
  }, []);

  // UI clock (~20 fps) + end of song
  useEffect(() => {
    if (!playing && !listening) return;
    let raf = 0;
    let last = 0;
    // the practice clock + scoring run on every mic frame (~50 Hz, independent of rendering)
    let prevSnap = 0;
    const offSnap = listening
      ? mic.onSnapshot((snap) => {
          const ps = session.current;
          const e = engine.current;
          if (!ps || !e) return;
          const dt = prevSnap ? (snap.t - prevSnap) / 1000 : 0;
          prevSnap = snap.t;
          ps.rate = e.rate;
          ps.tick(dt, snap);
        })
      : null;
    const loop = (now: number) => {
      const e = engine.current;
      const ps = session.current;
      if (listening && ps && e) {
        if (now - last > 50) {
          setTime(ps.time);
          setPview({
            focus: ps.focusIndex(),
            feedback: ps.feedback,
            waiting: ps.waiting,
            waitMode: ps.waitMode,
            countIn: ps.countIn,
            tolerance: ps.tolerance,
            live: ps.live(),
            running: ps.running,
          });
          last = now;
        }
        if (ps.finished) {
          const sm = ps.summary();
          const isBest = saveBest(e.song.id, sm);
          recordSession(e.song, sm, ps.results);
          if (e.song.id.startsWith("lesson-") && sm.accuracy >= 80) markLessonDone(e.song.id);
          const b = loadBest(e.song.id)[sm.mode];
          setSummary({ s: sm, isBest, best: b ? { accuracy: b.accuracy, timing: b.timing } : null });
          setPlaying(false);
          ps.seek(loopRef.current?.a ?? 0);
          setTime(ps.time);
          setTick((k) => k + 1);
          if (!ps.running) return void (raf = requestAnimationFrame(loop));
        }
        raf = requestAnimationFrame(loop);
        return;
      }
      if (e) {
        const t = e.getTime();
        if (now - last > 50) {
          setTime(t);
          last = now;
        }
        const lp = loopRef.current;
        if (lp && e.playing && t >= lp.b) {
          e.seek(lp.a);
          setTick((k) => k + 1);
        } else if (t >= e.song.duration + 0.4) {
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
    return () => {
      cancelAnimationFrame(raf);
      offSnap?.();
    };
  }, [playing, listening]);

  const togglePlay = useCallback(async () => {
    const e = engine.current;
    if (!e) return;
    const ps = session.current;
    if (listeningRef.current && ps) {
      if (ps.running) {
        ps.running = false;
        setPlaying(false);
      } else {
        setSummary(null);
        ps.rate = e.rate;
        ps.start(ps.waitMode ? 0 : COUNT_IN_SEC);
        setPlaying(true);
      }
      setTick((k) => k + 1);
      return;
    }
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
    session.current?.seek(t);
    setTime(t);
    setTick((k) => k + 1);
  }, []);


  const getTime = useCallback(() => (listeningRef.current && session.current ? session.current.time : engine.current?.getTime() ?? 0), []);

  // ---- Listen toggle ----
  const toggleListen = useCallback(async () => {
    const e = engine.current;
    if (!e) return;
    if (listeningRef.current) {
      listeningRef.current = false;
      setListening(false);
      setPlaying(false);
      const t = session.current?.time ?? 0;
      if (session.current) session.current.running = false;
      mic.release();
      e.seek(Math.min(t, e.song.duration));
      setPview(null);
      setTick((k) => k + 1);
      return;
    }
    // the app must stay quiet while it listens: stop playback (and the video)
    if (e.playing) e.pause();
    try {
      e.yt?.pauseVideo?.();
    } catch {}
    setPlaying(false);
    setMicAsked(true);
    const ps = new PracticeSession(e.song.notes, e.song.duration);
    ps.waitMode = waitMode;
    ps.level = level;
    ps.rate = e.rate;
    ps.loop = loopRef.current;
    ps.reset(Math.min(e.getTime(), e.song.duration));
    session.current = ps;
    await mic.acquire();
    if (mic.state !== "on") {
      session.current = null;
      return;
    }
    listeningRef.current = true;
    setListening(true);
    setTick((k) => k + 1);
  }, [waitMode, level]);

  // Release the mic if it is turned off/blocked elsewhere
  useEffect(() => {
    if (listeningRef.current && micState !== "on" && micState !== "asking") {
      listeningRef.current = false;
      setListening(false);
      setPlaying(false);
      setPview(null);
    }
  }, [micState]);

  const cycleLoop = useCallback(() => {
    const t = listeningRef.current && session.current ? session.current.time : engine.current?.getTime() ?? 0;
    setLoop((l) => (l.a === null ? { a: t, b: null } : l.b === null ? (t > l.a + 0.2 ? { a: l.a, b: t } : { a: t, b: null }) : { a: null, b: null }));
  }, []);

  /** Play the next few notes as a reference, with the mic deaf meanwhile. */
  const hearNext = useCallback(async () => {
    const e = engine.current;
    if (!e) return;
    const ps = session.current;
    const from = ps ? ps.focusIndex() : e.song.notes.findIndex((n) => n.time + n.duration > e.getTime());
    const notes = e.song.notes.slice(Math.max(0, from), Math.max(0, from) + 4);
    if (!notes.length) return;
    if (ps) {
      ps.running = false;
      setPlaying(false);
    }
    const { Tone, sampler } = await getReferenceSampler();
    const r = e.rate;
    const t0 = notes[0].time;
    const now = Tone.now() + 0.05;
    let end = 0;
    for (const n of notes) {
      const st = (n.time - t0) / r;
      const d = Math.max(0.12, n.duration / r);
      sampler.triggerAttackRelease(midiToName(n.midi).replace("♯", "#"), d, now + st, 0.8);
      end = Math.max(end, st + d);
    }
    mic.ignoreFor(end * 1000 + 700);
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
      if (ev.code === "KeyL" && !ev.metaKey && !ev.ctrlKey && !ev.altKey) toggleListen();
      if (ev.code === "KeyB" && !ev.metaKey && !ev.ctrlKey && !ev.altKey) cycleLoop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, toggleStrip, toggleSide, toggleListen, cycleLoop]);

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
    // remember the sync for songs saved in My library
    const s = engine.current?.song;
    if (s && ytId && (s.id.startsWith("lib-") || s.id.startsWith("upload-")) && (s.youtube !== ytId || s.videoOffset !== offset)) {
      const t = setTimeout(() => {
        try {
          const k = "violin-tutor:upload:" + s.id;
          const stored = JSON.parse(localStorage.getItem(k) || "null");
          if (stored) localStorage.setItem(k, JSON.stringify({ ...stored, youtube: ytId, videoOffset: offset }));
        } catch {}
      }, 400);
      return () => clearTimeout(t);
    }
  }, [offset, ytId]);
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
          <SceneBoundary>
          <ViolinScene
            notes={song.notes}
            getTime={getTime}
            preset={preset}
            playing={playing || listening}
            tick={tick}
            dark={dark}
            onViolinGlb={setViolinGlb}
            panel={showSide ? 310 : 0}
          />
          </SceneBoundary>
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
              ? `${song.level ? LEVEL_LABEL[song.level] + " · " : ""}${song.notes.length} notes${song.transposed ? ` · ${song.transposed % 12 === 0 ? `moved ${Math.abs(song.transposed / 12)} octave(s) ${song.transposed > 0 ? "up" : "down"}` : `transposed ${song.transposed > 0 ? "+" : ""}${song.transposed}`}` : ""}`
              : ""}
          </span>
        </div>
        <Link className="icon-btn" href={`/edit/${songId}`} title="Fix notes in the editor" aria-label="Edit notes">
          ✏️
        </Link>
        <div className="seg card" role="group" aria-label="Version">
          {ARRANGEMENTS.map((a) => (
            <button key={a.id} className={`pill ${arrUsed === a.id ? "on" : ""}`} onClick={() => chooseArrangement(a.id)} title={a.hint} aria-pressed={arrUsed === a.id}>
              {a.label}
            </button>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        <div className="pills card" style={{ padding: 6, borderRadius: 999 }}>
          {(Object.keys(PRESET_LABELS) as (keyof typeof PRESET_LABELS)[]).map((p) => (
            <button key={p} className={`pill ${preset === p ? "on" : ""}`} onClick={() => setPreset(p)}>
              {PRESET_LABELS[p]}
            </button>
          ))}
        </div>
        <button
          className={`pill sargam-pill ${cfg.sargam ? "on" : ""}`}
          onClick={() => setSettings({ sargam: !cfg.sargam })}
          aria-pressed={cfg.sargam}
          title={cfg.sargam ? "Showing sargam (Sa Re Ga). Click for C D E names." : "Show Indian sargam names (Sa Re Ga)"}
        >
          {cfg.sargam ? "Sa Re Ga" : "C D E"}
        </button>
        <TunerButton
          className="btn"
          label="🎚 Tuner"
          onOpen={() => {
            if (engine.current?.playing) {
              engine.current.pause();
              setPlaying(false);
            }
            if (listeningRef.current) toggleListen();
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

      {song && (
        <HeadsUp
          song={song}
          time={time}
          rate={rate}
          practice={listening ? pview : null}
          micNote={!listening && micAsked && micState !== "idle" && micState !== "on" ? (micState === "error" && mic.error ? `${MIC_MESSAGES.error} ${mic.error}` : MIC_MESSAGES[micState]) : null}
        />
      )}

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
          firstNote={song?.notes[0]?.time ?? 0}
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
          loop={loop}
          onPlay={togglePlay}
          onRestart={() => seek(0)}
          onSeek={seek}
          onRate={(r) => {
            setRate(r);
            engine.current?.setRate(r);
            if (session.current) session.current.rate = r;
          }}
          onMute={() => {
            setMuted(!muted);
            engine.current?.setMuted(!muted);
          }}
        >
          <div className="practice-ctl">
            <button
              className={`pill listen-pill ${listening ? "on live" : ""}`}
              onClick={toggleListen}
              aria-pressed={listening}
              disabled={micState === "asking"}
              title="Listen to my violin through the microphone (L)"
            >
              🎤<span className="lbl"> {micState === "asking" ? "Allow mic…" : listening ? "Listening" : "Listen"}</span>
            </button>
            {listening && (
              <>
                <button
                  className={`pill ${waitMode ? "on" : ""}`}
                  onClick={() => setWaitMode((w) => !w)}
                  aria-pressed={waitMode}
                  title={waitMode ? "Wait mode: the song waits for each right note. Click for Play-along (scored at tempo)." : "Play-along: the song keeps tempo and scores pitch + timing. Click for Wait mode."}
                >
                  {waitMode ? "⏸ Wait" : "▶ Along"}
                </button>
                <button
                  className="pill"
                  onClick={() => setLevel((l) => LEVEL_ORDER[(LEVEL_ORDER.indexOf(l) + 1) % 3])}
                  title={`Pitch tolerance: ${LEVELS[level].label}. Click to change.`}
                >
                  {level === "easy" ? "±50¢" : level === "normal" ? "±30¢" : "±15¢"}
                </button>
                <button className="pill" onClick={hearNext} title="Hear the next notes first (the mic ignores them)">
                  👂<span className="lbl"> Hear</span>
                </button>
              </>
            )}
            <button
              className={`pill ${loop.a !== null ? "on" : ""}`}
              onClick={cycleLoop}
              title={loop.a === null ? "Loop: set A here (B)" : loop.b === null ? "Loop: set B here (B)" : "Clear the A-B loop (B)"}
            >
              🔁<span className="lbl"> {loop.a === null ? "A-B" : loop.b === null ? "set B" : "A-B ✕"}</span>
            </button>
          </div>
        </TransportBar>
      )}
      {song && showStrip && <FingerboardStrip song={song} time={time} practice={listening ? pview : null} />}
      {song && summary && (
        <ResultsModal
          song={song}
          summary={summary.s}
          best={summary.best}
          isBest={summary.isBest}
          onClose={() => setSummary(null)}
          onRetry={() => {
            setSummary(null);
            togglePlay();
          }}
          onSlower={() => {
            const r = Math.max(0.25, Math.round(summary.s.rate * 0.8 * 20) / 20);
            setRate(r);
            engine.current?.setRate(r);
            if (session.current) session.current.rate = r;
            setSummary(null);
            togglePlay();
          }}
        />
      )}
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
