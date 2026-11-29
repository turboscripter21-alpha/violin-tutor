"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import AppNav from "@/components/AppNav";
import { LESSONS } from "@/lib/lessons";
import { lessonsDone } from "@/lib/lessons";
import { getSkill, levelProfile, setSkill, SKILL_LEVELS } from "@/lib/levels";
import { CATALOG, LEVEL_LABEL } from "@/lib/catalog";
import type { SkillLevel } from "@/lib/types";

export default function LearnPage() {
  const [done, setDone] = useState<Record<string, string>>({});
  const [skill, setSkillState] = useState<SkillLevel | null>(null);
  useEffect(() => {
    setDone(lessonsDone());
    setSkillState(getSkill());
  }, []);
  const units = [...new Set(LESSONS.map((l) => l.unit))];
  const next = LESSONS.find((l) => !done[l.id]);
  const count = LESSONS.filter((l) => done[l.id]).length;
  const suggested = skill ? CATALOG.filter((c) => c.level === skill).slice(0, 4) : [];

  return (
    <main className="home">
      <AppNav />
      <section className="learn-head">
        <div className="card">
          <span className="eyebrow">Your level</span>
          <h1 style={{ margin: "6px 0 8px" }}>{skill ? levelProfile(skill).label : "Not set yet"}</h1>
          <p className="muted" style={{ maxWidth: 520 }}>
            {skill
              ? levelProfile(skill).blurb
              : "Take the 2-minute skill test and the app sets the right song versions, tempo and pitch tolerance for you."}
          </p>
          <div className="pills" style={{ marginTop: 12 }} role="radiogroup" aria-label="Choose your level">
            {SKILL_LEVELS.map((l) => (
              <button
                key={l.id}
                role="radio"
                aria-checked={skill === l.id}
                className={`pill ${skill === l.id ? "on" : ""}`}
                onClick={() => {
                  setSkill(l.id);
                  setSkillState(l.id);
                }}
              >
                {l.label}
              </button>
            ))}
            <Link href="/skill-test" className="btn btn-lime">
              {skill ? "Retake skill test" : "Take the skill test"}
            </Link>
          </div>
        </div>
        <div className="card lav">
          <span className="eyebrow">Lesson path</span>
          <h2 style={{ margin: "6px 0" }}>
            {count}/{LESSONS.length} lessons done
          </h2>
          <div className="progress-bar" aria-hidden>
            <i style={{ width: `${(count / LESSONS.length) * 100}%` }} />
          </div>
          {next ? (
            <Link href={`/play/${next.id}`} className="btn btn-lime" style={{ marginTop: 12, display: "inline-block" }}>
              ▶ Next: {next.title}
            </Link>
          ) : (
            <p>🎉 All lessons done. Try the songs at your level!</p>
          )}
          <p className="muted" style={{ marginTop: 10 }}>
            A lesson counts as done when you finish it with Listen on and 80%+ right first try.
          </p>
        </div>
      </section>

      {units.map((u) => (
        <section key={u}>
          <div className="section-title">
            <h2>{u}</h2>
          </div>
          <div className="song-grid">
            {LESSONS.filter((l) => l.unit === u).map((l) => (
              <Link key={l.id} href={`/play/${l.id}`} className={`card song-card lesson ${done[l.id] ? "mint" : ""}`}>
                <span className="tag">{done[l.id] ? "✓ Done" : LEVEL_LABEL[l.level]}</span>
                <h3>{l.title}</h3>
                <span className="muted">{l.goal}</span>
                <ul className="tips">
                  {l.tips.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                <span className="pill on play">▶ Start lesson</span>
              </Link>
            ))}
          </div>
        </section>
      ))}

      {suggested.length > 0 && (
        <section>
          <div className="section-title">
            <h2>Songs for your level</h2>
          </div>
          <div className="song-grid">
            {suggested.map((s) => (
              <Link key={s.id} href={`/play/${s.id}`} className="card song-card sky">
                <span className="tag">{LEVEL_LABEL[s.level]}</span>
                <h3>{s.title}</h3>
                <span className="muted">{s.subtitle}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
