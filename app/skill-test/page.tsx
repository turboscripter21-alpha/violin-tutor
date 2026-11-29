"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import AppNav from "@/components/AppNav";
import { mic, MIC_MESSAGES } from "@/lib/mic";
import { useMicState } from "@/components/tuner/usePitch";
import { levelProfile, setSkill } from "@/lib/levels";
import { CATALOG, LEVEL_LABEL } from "@/lib/catalog";
import { LESSONS } from "@/lib/lessons";
import { midiToName } from "@/lib/fingering";
import type { SkillLevel } from "@/lib/types";

const QUESTIONS: { q: string; options: string[] }[] = [
  { q: "How long have you been playing the violin?", options: ["Never / just got one", "A few weeks", "Some months", "A year or more"] },
  { q: "Can you play the four open strings with a clean sound?", options: ["Not yet", "Sometimes scratchy", "Mostly clean", "Yes, easily"] },
  { q: "Which fingers can you place in tune in first position?", options: ["None yet", "1st and 2nd", "All four", "All four + other positions"] },
  { q: "Can you read notes and rhythms?", options: ["No", "A little", "Simple songs", "Yes, comfortably"] },
  { q: "Do you use slurs, shifting or vibrato?", options: ["What's that?", "Slurs a little", "Slurs yes, shifting a bit", "Yes, all of them"] },
];

// Optional playing check: open A, then 1st, 2nd and 3rd finger on the A string.
const TARGETS = [69, 71, 73, 74];

export default function SkillTest() {
  const [answers, setAnswers] = useState<number[]>([]);
  const [phase, setPhase] = useState<"q" | "play" | "done">("q");
  const [results, setResults] = useState<(number | null)[]>([]);
  const [idx, setIdx] = useState(0);
  const [live, setLive] = useState<{ cents: number | null; hold: number }>({ cents: null, hold: 0 });
  const { state: micState } = useMicState();
  const held = useRef(false);

  const qi = answers.length;
  const qScore = answers.reduce((a, b) => a + b, 0); // 0..15

  // pitch listening for the play phase
  useEffect(() => {
    if (phase !== "play" || idx >= TARGETS.length) return;
    const target = TARGETS[idx];
    let start = 0;
    let cents: number[] = [];
    const off = mic.onSnapshot((s) => {
      if (!s.voiced) {
        start = 0;
        cents = [];
        setLive({ cents: null, hold: 0 });
        return;
      }
      const c = (s.midi - target) * 100;
      if (Math.abs(c) > 100) {
        start = 0;
        cents = [];
        setLive({ cents: c, hold: 0 });
        return;
      }
      if (!start) start = s.t;
      cents.push(c);
      const hold = Math.min(1, (s.t - start) / 600);
      setLive({ cents: c, hold });
      if (hold >= 1) {
        const sorted = [...cents].sort((a, b) => a - b);
        const med = sorted[sorted.length >> 1];
        setResults((r) => [...r, med]);
        setIdx((i) => i + 1);
        mic.ignoreFor(350);
      }
    });
    return off;
  }, [phase, idx]);
  useEffect(() => {
    if (phase === "play" && idx >= TARGETS.length) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, phase]);
  useEffect(
    () => () => {
      if (held.current) mic.release();
    },
    [],
  );

  async function startPlay() {
    setPhase("play");
    setIdx(0);
    setResults([]);
    if (!held.current) {
      held.current = true;
      await mic.acquire();
    }
  }
  function skipNote() {
    setResults((r) => [...r, null]);
    setIdx((i) => i + 1);
  }
  function finish() {
    if (held.current) {
      mic.release();
      held.current = false;
    }
    setPhase("done");
  }

  // ---- scoring ----
  const played = results.filter((r): r is number => r !== null);
  const avg = played.length ? played.reduce((a, c) => a + Math.abs(c), 0) / played.length : null;
  const playScore = avg === null ? null : avg < 10 ? 3 : avg < 20 ? 2 : avg < 35 ? 1 : 0;
  const total = qScore + (playScore ?? Math.round(qScore / 5)); // 0..18
  const level: SkillLevel = total <= 4 ? "beginner" : total <= 9 ? "elementary" : total <= 14 ? "intermediate" : "advanced";
  const prof = levelProfile(level);
  const songs = CATALOG.filter((c) => c.level === level).slice(0, 3);
  const firstLesson = LESSONS.find((l) => l.level === level) ?? LESSONS[0];

  return (
    <main className="home">
      <AppNav />
      <div className="card test-card">
        {phase === "q" && qi < QUESTIONS.length && (
          <>
            <span className="eyebrow">
              Skill test · question {qi + 1} of {QUESTIONS.length}
            </span>
            <div className="progress-bar" aria-hidden>
              <i style={{ width: `${(qi / (QUESTIONS.length + 1)) * 100}%` }} />
            </div>
            <h2>{QUESTIONS[qi].q}</h2>
            <div className="answer-grid">
              {QUESTIONS[qi].options.map((o, i) => (
                <button key={o} className="answer" onClick={() => setAnswers((a) => [...a, i])}>
                  {o}
                </button>
              ))}
            </div>
            {qi > 0 && (
              <button className="pill" onClick={() => setAnswers((a) => a.slice(0, -1))}>
                ← Back
              </button>
            )}
          </>
        )}
        {phase === "q" && qi >= QUESTIONS.length && (
          <>
            <span className="eyebrow">Optional · playing check (30 seconds)</span>
            <h2>Play 4 notes on the A string so the app can hear your intonation</h2>
            <p className="muted">Open A, then 1st finger B, 2nd finger C♯ and 3rd finger D. Hold each one until the bar fills. Needs your microphone.</p>
            <div className="row" style={{ gap: 10, marginTop: 14 }}>
              <button className="btn btn-lime" onClick={startPlay}>
                🎤 Start playing check
              </button>
              <button className="btn" onClick={finish}>
                Skip, show my result
              </button>
            </div>
          </>
        )}
        {phase === "play" && idx < TARGETS.length && (
          <>
            <span className="eyebrow">
              Playing check · note {idx + 1} of {TARGETS.length}
            </span>
            <h2 style={{ fontSize: 44, margin: "8px 0" }}>
              {midiToName(TARGETS[idx])} <span className="muted" style={{ fontSize: 18 }}>{["open A string", "1st finger on A", "2nd finger (high) on A", "3rd finger on A"][idx]}</span>
            </h2>
            {micState !== "on" ? (
              <p className="muted">{MIC_MESSAGES[micState]}</p>
            ) : (
              <>
                <p style={{ fontSize: 20, fontWeight: 800, color: live.cents === null ? "var(--ink-soft)" : Math.abs(live.cents) <= 15 ? "#2fb36b" : Math.abs(live.cents) <= 35 ? "#c99400" : "#e5484d" }}>
                  {live.cents === null ? "Play when ready…" : `${live.cents > 0 ? "+" : ""}${Math.round(live.cents)}¢`}
                </p>
                <div className="progress-bar" aria-label="Hold progress">
                  <i style={{ width: `${live.hold * 100}%` }} />
                </div>
              </>
            )}
            <div className="row" style={{ gap: 10, marginTop: 14 }}>
              <button className="pill" onClick={skipNote}>
                Skip this note
              </button>
              <button className="pill" onClick={finish}>
                Finish now
              </button>
            </div>
          </>
        )}
        {phase === "done" && (
          <>
            <span className="eyebrow">Your result</span>
            <h1 style={{ margin: "6px 0" }}>{prof.label}</h1>
            <p className="muted" style={{ maxWidth: 620 }}>{prof.blurb}</p>
            {avg !== null && (
              <p>
                Intonation check: average {Math.round(avg)}¢ off over {played.length} note{played.length === 1 ? "" : "s"}{" "}
                {avg < 10 ? "(excellent)" : avg < 20 ? "(good)" : avg < 35 ? "(getting there)" : "(keep using the tuner and wait mode)"}.
              </p>
            )}
            <div className="row" style={{ gap: 10, flexWrap: "wrap", marginTop: 12 }}>
              <button
                className="btn btn-lime"
                onClick={() => {
                  setSkill(level);
                  window.location.href = `/play/${firstLesson.id}`;
                }}
              >
                Save level &amp; start: {firstLesson.title}
              </button>
              <Link
                href="/learn"
                className="btn"
                onClick={() => {
                  setSkill(level);
                }}
              >
                Save level &amp; see lessons
              </Link>
              <button className="pill" onClick={() => { setAnswers([]); setResults([]); setPhase("q"); }}>
                Retake
              </button>
            </div>
            {songs.length > 0 && (
              <>
                <h3 style={{ marginTop: 18 }}>Songs to start with ({LEVEL_LABEL[level]})</h3>
                <div className="pills">
                  {songs.map((s) => (
                    <Link key={s.id} className="pill" href={`/play/${s.id}?v=${prof.arrangement}`}>
                      ▶ {s.title}
                    </Link>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
