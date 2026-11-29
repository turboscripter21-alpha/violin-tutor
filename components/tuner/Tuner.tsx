"use client";
import { useEffect, useRef, useState } from "react";
import { usePitch } from "./usePitch";
import { advice, centsOff, freqOf, IN_TUNE_CENTS, nearestString, TUNER_STRINGS } from "@/lib/tuning";
import { getReferenceSampler } from "@/lib/violinSampler";
import { mic as micPipe } from "@/lib/mic";

const HOLD_MS = 1000; // must stay in tune this long to count as tuned
const STRING_COLORS = ["#9b7bd8", "#4aa3df", "#3bbf8f", "#f0a030"];

function Gauge({ cents, active }: { cents: number | null; active: boolean }) {
  const c = cents === null ? 0 : Math.max(-50, Math.min(50, cents));
  const angle = (c / 50) * 70; // ±50 cents -> ±70°
  const inTune = cents !== null && Math.abs(cents) <= IN_TUNE_CENTS;
  const ticks = [];
  for (let t = -50; t <= 50; t += 5) {
    const a = ((t / 50) * 70 * Math.PI) / 180;
    const r1 = t % 25 === 0 ? 118 : 126;
    ticks.push(
      <line key={t} x1={160 + Math.sin(a) * r1} y1={170 - Math.cos(a) * r1} x2={160 + Math.sin(a) * 136} y2={170 - Math.cos(a) * 136} className="tu-tick" strokeWidth={t % 25 === 0 ? 3 : 1.5} />,
    );
  }
  const arc = (from: number, to: number, r: number) => {
    const a1 = ((from / 50) * 70 * Math.PI) / 180;
    const a2 = ((to / 50) * 70 * Math.PI) / 180;
    return `M ${160 + Math.sin(a1) * r} ${170 - Math.cos(a1) * r} A ${r} ${r} 0 0 1 ${160 + Math.sin(a2) * r} ${170 - Math.cos(a2) * r}`;
  };
  return (
    <svg viewBox="0 0 320 190" className="tu-gauge" role="img" aria-label={cents === null ? "No note heard" : `${Math.round(cents)} cents`}>
      <path d={arc(-50, 50, 145)} className="tu-arc" />
      <path d={arc(-IN_TUNE_CENTS, IN_TUNE_CENTS, 145)} className="tu-arc-ok" />
      {ticks}
      <text x={40} y={182} className="tu-scale">♭ low</text>
      <text x={280} y={182} className="tu-scale" textAnchor="end">high ♯</text>
      <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "160px 170px", transition: "transform 90ms linear" }} opacity={active ? 1 : 0.25}>
        <line x1={160} y1={170} x2={160} y2={38} className={`tu-needle ${inTune ? "ok" : ""}`} />
      </g>
      <circle cx={160} cy={170} r={9} className={`tu-hub ${inTune ? "ok" : ""}`} />
    </svg>
  );
}

/** Which way to turn: fine tuner (screw) or peg, with a plain arrow diagram. */
function TurnDiagram({ action, tool }: { action: "tighten" | "loosen" | "ok"; tool: "fine" | "peg" }) {
  if (action === "ok") return <div className="tu-diagram ok">✓</div>;
  const cw = action === "tighten";
  return (
    <div className="tu-diagram">
      <svg viewBox="0 0 120 120" width="110" height="110" aria-hidden>
        {tool === "fine" ? (
          <>
            <circle cx="60" cy="60" r="20" className="tu-screw" />
            <line x1="46" y1="60" x2="74" y2="60" className="tu-slot" />
          </>
        ) : (
          <>
            <ellipse cx="60" cy="60" rx="16" ry="30" className="tu-screw" />
            <rect x="54" y="54" width="12" height="12" rx="3" className="tu-slot-fill" />
          </>
        )}
        <path
          d={cw ? "M 60 18 A 42 42 0 1 1 22 46" : "M 60 18 A 42 42 0 1 0 98 46"}
          className="tu-turn"
          markerEnd="url(#tuArrow)"
        />
        <defs>
          <marker id="tuArrow" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" className="tu-arrowhead" />
          </marker>
        </defs>
      </svg>
      <span>
        {tool === "fine" ? (cw ? "Fine tuner: turn clockwise (screw in)" : "Fine tuner: turn anticlockwise (screw out)") : cw ? "Peg: wind the string on, pushing in gently" : "Peg: let the string unwind a little"}
      </span>
    </div>
  );
}

export default function Tuner({ onClose }: { onClose?: () => void }) {
  const { mic, error, reading, start, stop } = usePitch();
  const [a4, setA4] = useState(440);
  const [mode, setMode] = useState<"auto" | "guided">("guided");
  const [target, setTarget] = useState(0); // guided: string index
  const [tuned, setTuned] = useState([false, false, false, false]);
  const [refPlaying, setRefPlaying] = useState<number | null>(null);
  const holdStart = useRef<number | null>(null);
  const muteUntil = useRef(0);
  const [, force] = useState(0);

  const heard = reading.freq > 0;
  const si = mode === "guided" ? target : heard ? nearestString(reading.freq, a4) : target;
  const goal = freqOf(TUNER_STRINGS[si].midi, a4);
  const cents = heard ? centsOff(reading.freq, goal) : null;
  // In guided mode a note an octave/fifth away isn't "this string": show it as way off.
  const tooFar = cents !== null && Math.abs(cents) > 350;
  const adv = cents !== null && !tooFar ? advice(cents) : null;

  // Success hold timer
  useEffect(() => {
    const now = performance.now();
    if (cents !== null && Math.abs(cents) <= IN_TUNE_CENTS && now > muteUntil.current) {
      if (holdStart.current === null) holdStart.current = now;
      else if (now - holdStart.current > HOLD_MS && !tuned[si]) {
        const next = [...tuned];
        next[si] = true;
        setTuned(next);
        holdStart.current = null;
        if (mode === "guided") {
          const nxt = next.findIndex((t, i) => !t && i > si);
          const any = next.findIndex((t) => !t);
          if (nxt >= 0) setTarget(nxt);
          else if (any >= 0) setTarget(any);
        }
      }
    } else holdStart.current = null;
  }, [cents, si, tuned, mode]);

  // Re-render while holding so the hold bar fills smoothly
  useEffect(() => {
    if (holdStart.current === null) return;
    const id = setInterval(() => force((x) => x + 1), 60);
    return () => clearInterval(id);
  });

  const holdFrac = holdStart.current ? Math.min(1, (performance.now() - holdStart.current) / HOLD_MS) : 0;
  const allDone = tuned.every(Boolean);

  async function playRef(i: number) {
    setRefPlaying(i);
    muteUntil.current = performance.now() + 2600; // don't let the speaker "tune" the string
    micPipe.ignoreFor(2600);
    try {
      const { Tone, sampler } = await getReferenceSampler();
      sampler.triggerAttackRelease(freqOf(TUNER_STRINGS[i].midi, a4), 2, Tone.now(), 0.8);
    } catch {}
    setTimeout(() => setRefPlaying(null), 2200);
  }

  const micMessage: Record<string, string> = {
    idle: "Tap “Start tuner” and allow the microphone. Play one open string at a time.",
    asking: "Waiting for microphone permission… check the prompt near your address bar.",
    denied: "Microphone blocked. Click the 🔒/mic icon in the address bar, allow the microphone for this site, then press “Try again”.",
    nomic: "No microphone found. Plug one in (or use a laptop/phone with a built-in mic) and try again.",
    insecure: "The tuner needs a secure (https) page to use the microphone.",
    error: `Couldn't start the microphone. ${error}`,
  };

  return (
    <div className="tuner card" role="dialog" aria-modal="true" aria-label="Violin tuner">
      <header className="tu-head">
        <div>
          <span className="eyebrow">Violin tuner</span>
          <h2>{allDone ? "All four strings tuned 🎉" : mode === "guided" ? `Tune the ${TUNER_STRINGS[si].name} string` : "Play any open string"}</h2>
        </div>
        <div className="row">
          <div className="pills">
            <button className={`pill ${mode === "guided" ? "on" : ""}`} onClick={() => setMode("guided")}>
              Guided G→D→A→E
            </button>
            <button className={`pill ${mode === "auto" ? "on" : ""}`} onClick={() => setMode("auto")}>
              Auto-detect
            </button>
          </div>
          {onClose && (
            <button className="icon-btn" onClick={onClose} aria-label="Close tuner">
              ✕
            </button>
          )}
        </div>
      </header>

      <div className="tu-body">
        <div className="tu-strings">
          {TUNER_STRINGS.map((s, i) => (
            <div key={s.name} className={`tu-string ${i === si ? "on" : ""} ${tuned[i] ? "done" : ""}`}>
              <button
                className="tu-sbtn"
                onClick={() => {
                  setMode("guided");
                  setTarget(i);
                }}
                style={{ borderColor: STRING_COLORS[i] }}
                aria-label={`Tune ${s.name} string`}
              >
                <b>{s.name}</b>
                <small>{s.label}</small>
                {tuned[i] && <span className="tu-check">✓</span>}
              </button>
              <button className="tu-ref" onClick={() => playRef(i)} title={`Play reference ${s.label}`} aria-label={`Play reference ${s.label}`}>
                {refPlaying === i ? "♪…" : "▶"}
              </button>
            </div>
          ))}
          <label className="tu-a4">
            A = {a4} Hz
            <input type="range" min={415} max={446} step={1} value={a4} onChange={(e) => setA4(Number(e.target.value))} aria-label="Reference pitch A4" />
          </label>
        </div>

        <div className="tu-center">
          <Gauge cents={tooFar ? (cents! < 0 ? -50 : 50) : cents} active={heard} />
          <div className={`tu-readout ${adv?.action === "ok" ? "ok" : ""}`}>
            {mic !== "on" ? (
              <span className="muted">{micMessage[mic]}</span>
            ) : !heard ? (
              <span className="muted">Listening… bow the {TUNER_STRINGS[si].name} string steadily.</span>
            ) : (
              <>
                <span className="tu-cents">
                  {tooFar ? "Way off" : `${cents! > 0 ? "+" : ""}${Math.round(cents!)}¢`}
                </span>
                <span className="muted">
                  {reading.freq.toFixed(1)} Hz · target {goal.toFixed(1)} Hz
                </span>
              </>
            )}
          </div>
          {holdFrac > 0 && (
            <div className="tu-hold">
              <i style={{ width: `${holdFrac * 100}%` }} />
            </div>
          )}
          <div className="row" style={{ justifyContent: "center", gap: 10 }}>
            {mic === "on" ? (
              <button className="btn" onClick={stop}>
                Stop mic
              </button>
            ) : (
              <button className="btn btn-lime" onClick={start}>
                {mic === "idle" ? "🎤 Start tuner" : "Try again"}
              </button>
            )}
            {allDone && (
              <button className="btn" onClick={() => { setTuned([false, false, false, false]); setTarget(0); }}>
                Tune again
              </button>
            )}
          </div>
        </div>

        <div className="tu-help">
          {allDone ? (
            <div className="tu-success">
              <b>Great, you&apos;re in tune!</b>
              <span className="muted">Strings drift as you play, so check again every practice session.</span>
              {onClose && (
                <button className="btn btn-lime" onClick={onClose}>
                  Start playing
                </button>
              )}
            </div>
          ) : tooFar ? (
            <>
              <b>That sounds like a different note.</b>
              <span className="muted">
                Make sure you&apos;re bowing the {TUNER_STRINGS[si].name} string. If the string is very loose, turn the peg slowly until the needle appears. Press ▶ to hear the right note.
              </span>
            </>
          ) : adv ? (
            <>
              <b className={`tu-adv ${adv.action}`}>{adv.text}</b>
              <TurnDiagram action={adv.action} tool={adv.tool} />
              <span className="muted">
                {adv.tool === "peg" ? "More than about 50¢ off: use the peg in small steps, then finish with the fine tuner." : "Small changes: use the fine tuner on the tailpiece."}
              </span>
            </>
          ) : (
            <>
              <b>How to use</b>
              <span className="muted">
                1. Press ▶ to hear the note. 2. Bow the open string. 3. Follow the needle: left = too low, right = too high. Green = in tune.
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
