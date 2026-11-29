"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { buildSong, loadSong, saveUploadedSong } from "@/lib/songs";
import { mapNotes } from "@/lib/bowing";
import { midiToName, OPEN_MIDI, sargamName, STRINGS } from "@/lib/fingering";
import { getReferenceSampler } from "@/lib/violinSampler";
import { useSettings } from "@/lib/settings";
import type { BowDir, RawNote, Song, StringName } from "@/lib/types";

interface EdNote extends RawNote {
  id: number;
}
const LO = 55; // G3
const HI = 93; // A6
const ROW = 16;
const STRING_COLORS = ["#9b7be0", "#3e9be0", "#2fb36b", "#e0a43e"];
let nextId = 1;

/**
 * Piano-roll note editor: drag notes to move (time + pitch), drag the right edge to
 * resize, double-click to add, Delete to remove, arrows to nudge, Ctrl+Z / Ctrl+Y.
 * The inspector overrides string, finger and bow; slur joins a note to the next one.
 */
export default function NoteEditor({ songId }: { songId: string }) {
  const router = useRouter();
  const { sargam, tonic: tonicPref } = useSettings();
  const [orig, setOrig] = useState<Song | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [bpm, setBpm] = useState(90);
  const [notes, setNotes] = useState<EdNote[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [zoom, setZoom] = useState(140); // px per second
  const [snap, setSnap] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [playhead, setPlayhead] = useState<number | null>(null);
  const past = useRef<EdNote[][]>([]);
  const future = useRef<EdNote[][]>([]);
  const drag = useRef<{ id: number; kind: "move" | "resize"; x0: number; y0: number; start: EdNote; before: EdNote[] } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    loadSong(songId)
      .then((s) => {
        setOrig(s);
        setTitle(s.title);
        setBpm(Math.round(s.bpm ?? 90));
        setNotes(s.notes.map((n) => ({ id: nextId++, midi: n.midi, time: n.time, duration: n.duration, slur: n.slur, bowMark: n.bowMark, stringHint: n.stringHint, fingerHint: n.fingerHint })));
        // scroll so the melody is in view
        requestAnimationFrame(() => {
          const top = Math.max(0, (HI - Math.max(...s.notes.map((n) => n.midi)) - 4) * ROW);
          scroller.current?.scrollTo({ top });
        });
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [songId]);

  const grid = 60 / Math.max(30, bpm) / 4; // 16th note
  const snapT = useCallback((t: number) => (snap ? Math.round(t / grid) * grid : Math.round(t * 100) / 100), [snap, grid]);

  const commit = useCallback((next: EdNote[], before?: EdNote[]) => {
    past.current.push(before ?? notesRef.current);
    if (past.current.length > 200) past.current.shift();
    future.current = [];
    setNotes(next);
    setDirty(true);
    setSaved(null);
  }, []);
  const notesRef = useRef(notes);
  notesRef.current = notes;

  const undo = useCallback(() => {
    const p = past.current.pop();
    if (!p) return;
    future.current.push(notesRef.current);
    setNotes(p);
    setDirty(true);
  }, []);
  const redo = useCallback(() => {
    const f = future.current.pop();
    if (!f) return;
    past.current.push(notesRef.current);
    setNotes(f);
    setDirty(true);
  }, []);

  // computed fingering / bowing for display
  const sorted = useMemo(() => [...notes].sort((a, b) => a.time - b.time), [notes]);
  const mapped = useMemo(() => {
    const m = sorted.length ? mapNotes(sorted) : [];
    const byId = new Map<number, (typeof m)[number]>();
    sorted.forEach((n, i) => byId.set(n.id, m[i]));
    return byId;
  }, [sorted]);
  const duration = sorted.length ? Math.max(...sorted.map((n) => n.time + n.duration)) : 4;
  const W = Math.max(900, (duration + 4) * zoom);
  const H = (HI - LO + 1) * ROW;
  const tonic = tonicPref ?? orig?.tonic ?? 0;
  const label = (m: number) => (sargam ? sargamName(m, tonic) : midiToName(m));

  const selNote = notes.find((n) => n.id === sel) ?? null;
  const update = (id: number, patch: Partial<EdNote>) => commit(notes.map((n) => (n.id === id ? { ...n, ...patch } : n)));

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
        return;
      }
      const n = notesRef.current.find((x) => x.id === sel);
      if (!n) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        commit(notesRef.current.filter((x) => x.id !== n.id));
        setSel(null);
      } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        const d = (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 12 : 1);
        const m = Math.min(HI, Math.max(LO, n.midi + d));
        commit(notesRef.current.map((x) => (x.id === n.id ? { ...x, midi: m, stringHint: undefined, fingerHint: undefined } : x)));
        preview(m);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const d = (e.key === "ArrowRight" ? 1 : -1) * grid;
        commit(notesRef.current.map((x) => (x.id === n.id ? { ...x, time: Math.max(0, x.time + d) } : x)));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, grid, undo, redo, commit]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function preview(m: number) {
    try {
      const { sampler } = await getReferenceSampler();
      sampler.triggerAttackRelease(midiToName(m), 0.35, undefined, 0.7);
    } catch {}
  }

  async function togglePlay() {
    if (stopRef.current) {
      stopRef.current();
      return;
    }
    const { Tone, sampler } = await getReferenceSampler();
    const from = selNote ? selNote.time : 0;
    const list = [...notesRef.current].sort((a, b) => a.time - b.time).filter((n) => n.time >= from - 1e-6);
    const t0 = Tone.now() + 0.08;
    for (const n of list) sampler.triggerAttackRelease(midiToName(n.midi), Math.max(0.08, n.duration), t0 + (n.time - from), 0.75);
    const end = list.length ? list[list.length - 1].time + list[list.length - 1].duration - from : 0;
    let raf = 0;
    const tick = () => {
      const t = Tone.now() - t0;
      if (t > end + 0.3) return stop();
      setPlayhead(from + Math.max(0, t));
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      sampler.releaseAll();
      setPlayhead(null);
      stopRef.current = null;
    };
    stopRef.current = stop;
    raf = requestAnimationFrame(tick);
  }
  useEffect(() => () => stopRef.current?.(), []);

  // pointer editing
  const svgPoint = (e: React.PointerEvent | React.MouseEvent) => {
    const r = (e.currentTarget as SVGElement).closest("svg")!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function onNoteDown(e: React.PointerEvent, n: EdNote) {
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setSel(n.id);
    const { x } = svgPoint(e);
    const right = (n.time + n.duration) * zoom;
    drag.current = { id: n.id, kind: right - x < 7 ? "resize" : "move", x0: e.clientX, y0: e.clientY, start: { ...n }, before: notes };
  }
  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dt = (e.clientX - d.x0) / zoom;
    const dm = -Math.round((e.clientY - d.y0) / ROW);
    setNotes((ns) =>
      ns.map((n) => {
        if (n.id !== d.id) return n;
        if (d.kind === "resize") return { ...n, duration: Math.max(grid * 0.9, snapT(d.start.time + d.start.duration + dt) - d.start.time) };
        const midi = Math.min(HI, Math.max(LO, d.start.midi + dm));
        return { ...n, time: Math.max(0, snapT(d.start.time + dt)), midi, ...(midi !== d.start.midi ? { stringHint: undefined, fingerHint: undefined } : {}) };
      }),
    );
  }
  function onUp() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const now = notesRef.current.find((n) => n.id === d.id);
    if (now && (now.time !== d.start.time || now.midi !== d.start.midi || now.duration !== d.start.duration)) {
      commit(notesRef.current, d.before);
      if (now.midi !== d.start.midi) preview(now.midi);
    }
  }
  function onBgDouble(e: React.MouseEvent) {
    const { x, y } = svgPoint(e);
    const midi = HI - Math.floor(y / ROW);
    const n: EdNote = { id: nextId++, midi, time: Math.max(0, snapT(x / zoom)), duration: grid * 4 * 0.97 };
    commit([...notes, n]);
    setSel(n.id);
    preview(midi);
  }

  function save(open: boolean) {
    if (!orig || !sorted.length) return;
    const reuse = songId.startsWith("upload-") || songId.startsWith("lib-");
    const id = reuse ? songId : `lib-${Date.now().toString(36)}`;
    const raw: RawNote[] = sorted.map((n) => ({ midi: n.midi, time: n.time, duration: n.duration, slur: n.slur, bowMark: n.bowMark, stringHint: n.stringHint, fingerHint: n.fingerHint }));
    const s = buildSong(id, title || "Untitled", reuse ? orig.source : `Edited copy of ${orig.title}`, raw, { bpm, noTrim: true, tonic: orig.tonic });
    // the song was already in violin range; buildSong may shift octaves only if notes fell below G3
    saveUploadedSong({ ...s, youtube: orig.youtube, videoOffset: orig.videoOffset, level: orig.level });
    setDirty(false);
    setSaved(id);
    if (open) router.push(`/play/${id}`);
    else if (!reuse) router.replace(`/edit/${id}`);
  }

  if (error)
    return (
      <div className="card">
        <h2>Couldn&apos;t open this song</h2>
        <p className="muted">{error}</p>
        <Link href="/import" className="btn btn-lime">
          Back
        </Link>
      </div>
    );

  const mSel = selNote ? mapped.get(selNote.id) : undefined;
  const validStrings = selNote ? STRINGS.filter((_, i) => OPEN_MIDI[i] <= selNote.midi) : [];

  return (
    <div className="editor">
      <div className="ed-toolbar card">
        <input className="input" value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} aria-label="Title" style={{ maxWidth: 260, fontWeight: 800 }} />
        <button className="pill" onClick={undo} title="Undo (Ctrl+Z)" aria-label="Undo">↶</button>
        <button className="pill" onClick={redo} title="Redo (Ctrl+Y)" aria-label="Redo">↷</button>
        <button className={`pill ${playhead !== null ? "on" : ""}`} onClick={togglePlay} title="Play from the selected note (Space)">
          {playhead !== null ? "⏹ Stop" : "▶ Listen"}
        </button>
        <label className="toggle">
          <input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> Snap 1/16
        </label>
        <label className="toggle">
          BPM
          <input className="input" type="number" min={30} max={240} value={bpm} onChange={(e) => { setBpm(Math.max(30, Math.min(240, Number(e.target.value) || 90))); setDirty(true); }} style={{ width: 70, padding: "6px 8px" }} />
        </label>
        <label className="toggle" title="Zoom">
          🔍
          <input type="range" min={50} max={400} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" />
        </label>
        <div style={{ flex: 1 }} />
        <span className="muted">{notes.length} notes{dirty ? " · unsaved" : saved ? " · saved ✓" : ""}</span>
        <button className="btn" onClick={() => save(false)} disabled={!notes.length}>💾 Save</button>
        <button className="btn btn-lime" onClick={() => save(true)} disabled={!notes.length}>▶ Save &amp; play</button>
      </div>

      <div className="ed-main">
        <div className="ed-roll card" ref={scroller}>
          <div className="ed-keys" style={{ height: H }}>
            {Array.from({ length: HI - LO + 1 }, (_, i) => HI - i).map((m) => (
              <div key={m} className={`ed-key ${[1, 3, 6, 8, 10].includes(m % 12) ? "black" : ""} ${OPEN_MIDI.includes(m) ? "open" : ""}`} style={{ height: ROW }}>
                {label(m)}
              </div>
            ))}
          </div>
          <svg width={W} height={H} className="ed-svg" onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp} onDoubleClick={onBgDouble} onPointerDown={() => setSel(null)} role="application" aria-label="Piano roll: double-click to add a note">
            {Array.from({ length: HI - LO + 1 }, (_, i) => (
              <rect key={i} x={0} y={i * ROW} width={W} height={ROW} className={[1, 3, 6, 8, 10].includes((HI - i) % 12) ? "ed-row black" : "ed-row"} />
            ))}
            {Array.from({ length: Math.ceil(W / zoom / (grid * 4)) }, (_, i) => (
              <line key={i} x1={i * grid * 4 * zoom} x2={i * grid * 4 * zoom} y1={0} y2={H} className={i % 4 === 0 ? "ed-bar" : "ed-beat"} />
            ))}
            {OPEN_MIDI.map((m, i) => (
              <line key={m} x1={0} x2={W} y1={(HI - m + 1) * ROW} y2={(HI - m + 1) * ROW} stroke={STRING_COLORS[i]} strokeOpacity={0.5} strokeDasharray="4 4" />
            ))}
            {sorted.map((n) => {
              const mm = mapped.get(n.id);
              const x = n.time * zoom;
              const w = Math.max(6, n.duration * zoom);
              const y = (HI - n.midi) * ROW;
              return (
                <g key={n.id} onPointerDown={(e) => onNoteDown(e, n)} className={`ed-note ${sel === n.id ? "sel" : ""}`} onDoubleClick={(e) => e.stopPropagation()}>
                  <rect x={x} y={y + 1} width={w} height={ROW - 2} rx={4} fill={STRING_COLORS[mm?.stringIndex ?? 0]} />
                  <rect x={x + w - 6} y={y + 1} width={6} height={ROW - 2} rx={2} className="ed-handle" />
                  {w > 22 && (
                    <text x={x + 4} y={y + ROW - 4} className="ed-label">
                      {mm ? `${mm.finger}${mm.bow === "down" ? "⊓" : "V"}` : ""}
                    </text>
                  )}
                  {n.slur !== undefined && <path d={`M${x + 2},${y - 1} q${w / 2},-6 ${w},0`} className="ed-slur" />}
                </g>
              );
            })}
            {playhead !== null && <line x1={playhead * zoom} x2={playhead * zoom} y1={0} y2={H} className="ed-playhead" />}
          </svg>
        </div>

        <aside className="ed-side card">
          {!selNote ? (
            <div className="muted">
              <b>How to edit</b>
              <ul className="tips">
                <li>Click a note to select it; drag to move (left/right = time, up/down = pitch).</li>
                <li>Drag the right edge to make it longer or shorter.</li>
                <li>Double-click an empty spot to add a note.</li>
                <li>Delete removes it · ↑/↓ change pitch (Shift = octave) · ←/→ nudge.</li>
                <li>Ctrl+Z undo · Ctrl+Y redo · Space plays from the selected note.</li>
              </ul>
              <p>Colours show the string: <span style={{ color: STRING_COLORS[0] }}>G</span> · <span style={{ color: STRING_COLORS[1] }}>D</span> · <span style={{ color: STRING_COLORS[2] }}>A</span> · <span style={{ color: STRING_COLORS[3] }}>E</span>. The number is the finger, ⊓/V the bow.</p>
            </div>
          ) : (
            <>
              <span className="label">Selected note</span>
              <h2 style={{ margin: "0 0 6px" }}>
                {midiToName(selNote.midi)} <span className="muted">{sargamName(selNote.midi, tonic)}</span>
              </h2>
              <p className="muted">
                {mSel ? `${mSel.string} string · ${mSel.finger === 0 ? "open" : `finger ${mSel.finger}`} · position ${mSel.position} · ${mSel.bow}-bow` : ""}
              </p>
              <label className="field">
                String
                <select value={selNote.stringHint ?? ""} onChange={(e) => update(selNote.id, { stringHint: (e.target.value || undefined) as StringName | undefined, fingerHint: undefined })}>
                  <option value="">Auto</option>
                  {validStrings.map((s) => (
                    <option key={s} value={s}>
                      {s} string
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Finger
                <select value={selNote.fingerHint ?? ""} onChange={(e) => update(selNote.id, { fingerHint: e.target.value === "" ? undefined : Number(e.target.value) })}>
                  <option value="">Auto</option>
                  {[0, 1, 2, 3, 4].map((f) => (
                    <option key={f} value={f}>
                      {f === 0 ? "Open (0)" : `Finger ${f}`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Bow
                <select value={selNote.bowMark ?? ""} onChange={(e) => update(selNote.id, { bowMark: (e.target.value || undefined) as BowDir | undefined })}>
                  <option value="">Auto</option>
                  <option value="down">Down-bow ⊓</option>
                  <option value="up">Up-bow V</option>
                </select>
              </label>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={selNote.slur !== undefined}
                  onChange={(e) => {
                    const idx = sorted.findIndex((n) => n.id === selNote.id);
                    const nxt = sorted[idx + 1];
                    if (!e.target.checked) return update(selNote.id, { slur: undefined });
                    const g = selNote.slur ?? nxt?.slur ?? Date.now() % 100000;
                    commit(notes.map((n) => (n.id === selNote.id || n.id === nxt?.id ? { ...n, slur: g } : n)));
                  }}
                />{" "}
                Slur with the next note
              </label>
              <div className="row" style={{ marginTop: 8 }}>
                <label className="field" style={{ flex: 1 }}>
                  Start (s)
                  <input className="input" type="number" step={0.05} value={Math.round(selNote.time * 1000) / 1000} onChange={(e) => update(selNote.id, { time: Math.max(0, Number(e.target.value) || 0) })} />
                </label>
                <label className="field" style={{ flex: 1 }}>
                  Length (s)
                  <input className="input" type="number" step={0.05} value={Math.round(selNote.duration * 1000) / 1000} onChange={(e) => update(selNote.id, { duration: Math.max(0.05, Number(e.target.value) || 0.1) })} />
                </label>
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <button className="pill" onClick={() => preview(selNote.midi)}>🔊 Hear</button>
                <button
                  className="pill"
                  onClick={() => {
                    commit(notes.filter((n) => n.id !== selNote.id));
                    setSel(null);
                  }}
                >
                  🗑 Delete
                </button>
              </div>
            </>
          )}
          {orig && !songId.startsWith("upload-") && !songId.startsWith("lib-") && <p className="muted" style={{ marginTop: 12 }}>Saving makes your own copy in My library; the built-in song stays unchanged.</p>}
        </aside>
      </div>
    </div>
  );
}
