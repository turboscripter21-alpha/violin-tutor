"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import AppNav from "@/components/AppNav";
import { dayKey, loadProgress, streak, type Progress } from "@/lib/progress";
import { OPEN_MIDI, STRINGS } from "@/lib/fingering";
import { noteNames, useSettings } from "@/lib/settings";

const MAX_SEMI = 9; // show up to 9 semitones above each open string
const heatColor = (miss: number) => {
  // 0 = green, 0.5 = amber, 1 = red
  const h = 140 - Math.min(1, miss) * 140;
  return `hsl(${h} 70% 48%)`;
};

export default function ProgressPage() {
  const [p, setP] = useState<Progress | null>(null);
  const cfg = useSettings();
  useEffect(() => {
    const read = () => setP(loadProgress());
    read();
    window.addEventListener("vt-progress", read);
    return () => window.removeEventListener("vt-progress", read);
  }, []);
  if (!p)
    return (
      <main className="home">
        <AppNav />
      </main>
    );
  const st = streak(p);
  const minutes = Object.values(p.days).reduce((a, b) => a + b, 0);
  const recent = [...p.sessions].reverse().slice(0, 12);
  const avgAcc = p.sessions.length ? Math.round(p.sessions.slice(-20).reduce((a, s) => a + s.accuracy, 0) / Math.min(20, p.sessions.length)) : null;
  // last 12 weeks calendar
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - 83);
  const days = Array.from({ length: 84 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return { k: dayKey(d), m: p.days[dayKey(d)] ?? 0, d };
  });
  // heatmap cells
  const cells = Object.entries(p.heat).map(([k, c]) => {
    const [si, semi] = k.split(":").map(Number);
    return { si, semi, ...c, rate: c.miss / Math.max(1, c.n), avgC: c.cents / Math.max(1, c.n) };
  });
  const worst = [...cells].filter((c) => c.n >= 3).sort((a, b) => b.rate - a.rate || b.avgC - a.avgC).slice(0, 5);
  const W = 860;
  const cw = (W - 60) / (MAX_SEMI + 1);

  return (
    <main className="home">
      <AppNav />
      <h1 style={{ margin: "4px 0 14px" }}>Your progress</h1>
      <div className="stat-grid">
        <div className="card cream stat">
          <span className="eyebrow">Practice streak</span>
          <b>🔥 {st.current} day{st.current === 1 ? "" : "s"}</b>
          <span className="muted">{st.today ? "Practised today ✓" : st.current ? "Play today to keep it going!" : "Play a song with Listen on to start one."} Best: {st.best}</span>
        </div>
        <div className="card sky stat">
          <span className="eyebrow">Time practised</span>
          <b>{minutes >= 60 ? `${Math.floor(minutes / 60)} h ${Math.round(minutes % 60)} min` : `${Math.round(minutes)} min`}</b>
          <span className="muted">{Object.keys(p.days).length} days in total</span>
        </div>
        <div className="card mint stat">
          <span className="eyebrow">Sessions</span>
          <b>{p.sessions.length}</b>
          <span className="muted">{avgAcc !== null ? `Recent accuracy ${avgAcc}%` : "Finish a song with Listen on"}</span>
        </div>
        <div className="card lav stat">
          <span className="eyebrow">Notes played</span>
          <b>{p.sessions.reduce((a, s) => a + s.notes, 0)}</b>
          <span className="muted">scored by the app</span>
        </div>
      </div>

      <div className="progress-grid">
        <div className="card">
          <span className="label">Mistake map · where your fingers miss</span>
          {cells.length === 0 ? (
            <p className="muted">Play songs with 🎤 Listen on; spots where you play out of tune or need extra tries light up here.</p>
          ) : (
            <svg viewBox={`0 0 ${W} 200`} width="100%" role="img" aria-label="Mistake heatmap on the fingerboard">
              <rect x={50} y={10} width={W - 55} height={176} rx={10} className="fb-wood" />
              {Array.from({ length: MAX_SEMI + 1 }, (_, n) => (
                <text key={n} x={58 + n * cw + cw / 2} y={198} textAnchor="middle" className="hm-axis">
                  {n === 0 ? "open" : `+${n}`}
                </text>
              ))}
              {[3, 2, 1, 0].map((si, row) => {
                const y = 32 + row * 42;
                return (
                  <g key={si}>
                    <text x={22} y={y + 5} textAnchor="middle" className="hm-string">
                      {STRINGS[si]}
                    </text>
                    <line x1={52} x2={W - 6} y1={y} y2={y} className="fb-string" strokeWidth={1 + (3 - si) * 0.4} />
                    {cells
                      .filter((c) => c.si === si && c.semi <= MAX_SEMI)
                      .map((c) => {
                        const r = 8 + Math.min(10, Math.sqrt(c.n) * 2);
                        const nm = noteNames(OPEN_MIDI[si] + c.semi, cfg);
                        return (
                          <g key={c.semi}>
                            <circle cx={58 + c.semi * cw + cw / 2} cy={y} r={r} fill={heatColor(c.rate * 1.6)} stroke="#fff" strokeWidth={2}>
                              <title>{`${nm.primary} (${STRINGS[si]} string): ${c.n} notes, ${Math.round(c.rate * 100)}% missed, avg ${Math.round(c.avgC)}¢ off`}</title>
                            </circle>
                            <text x={58 + c.semi * cw + cw / 2} y={y + 4} textAnchor="middle" className="hm-label">
                              {nm.primary.replace(/\d+$/, "")}
                            </text>
                          </g>
                        );
                      })}
                  </g>
                );
              })}
            </svg>
          )}
          {worst.length > 0 && (
            <p className="muted">
              Practise these spots: {worst.map((c) => `${noteNames(OPEN_MIDI[c.si] + c.semi, cfg).primary} on ${STRINGS[c.si]} (${Math.round(c.rate * 100)}% missed)`).join(" · ")}.{" "}
              <Link href="/play/lesson-fingers-a">Finger-pattern lessons →</Link>
            </p>
          )}
        </div>
        <div className="card">
          <span className="label">Last 12 weeks</span>
          <div className="cal" role="img" aria-label="Practice calendar">
            {days.map((d) => (
              <i key={d.k} title={`${d.d.toDateString()}: ${Math.round(d.m)} min`} style={{ background: d.m ? `rgba(47, 179, 107, ${Math.min(1, 0.25 + d.m / 30)})` : undefined }} />
            ))}
          </div>
          <p className="muted">Each square is a day; greener = more minutes.</p>
        </div>
      </div>

      <section>
        <div className="section-title">
          <h2>Recent sessions</h2>
        </div>
        {recent.length === 0 ? (
          <p className="muted">No sessions yet.</p>
        ) : (
          <div className="sessions">
            {recent.map((s) => (
              <Link key={s.date} href={`/play/${s.songId}`} className="card session">
                <b className="ellipsis">{s.title}</b>
                <span className="muted">
                  {new Date(s.date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · {s.mode === "wait" ? "Wait mode" : "Play-along"}
                  {s.arrangement && s.arrangement !== "original" ? ` · ${s.arrangement}` : ""}
                </span>
                <span className={`score ${s.accuracy >= 80 ? "good" : s.accuracy >= 50 ? "ok" : "low"}`}>{s.accuracy}%</span>
              </Link>
            ))}
          </div>
        )}
      </section>
      <p className="muted" style={{ marginTop: 20 }}>
        Progress is saved on this device. Back it up or move it to another device in <Link href="/settings">Settings</Link>.
      </p>
    </main>
  );
}
