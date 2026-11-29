"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { youtubeId, loadYouTubeApi, type YTPlayer } from "@/lib/youtube";
import { decodeToMono, transcribe, type TranscribeMode } from "@/lib/transcribe";
import { matchCatalog, songFromEvents } from "@/lib/importSong";
import { deleteFromLibrary, listLibrary, parseScoreFile, saveUploadedSong } from "@/lib/songs";
import type { Song } from "@/lib/types";
import RollPreview from "./RollPreview";

type Tab = "youtube" | "audio" | "score";
type Busy = { label: string; p: number } | null;

const newId = () => `lib-${Date.now().toString(36)}`;

export default function ImportClient() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("youtube");
  const [mode, setMode] = useState<TranscribeMode>("ai");
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Song | null>(null);
  const [lib, setLib] = useState<Song[]>([]);
  const cancelRef = useRef<(() => void) | null>(null);

  // YouTube
  const [url, setUrl] = useState("");
  const vid = youtubeId(url);
  const [info, setInfo] = useState<{ title: string; author: string } | null>(null);
  const [source, setSource] = useState<"tab" | "mic">("tab");
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const recRef = useRef<{ rec: MediaRecorder; stream: MediaStream; startVideo: number; chunks: Blob[]; timer: number } | null>(null);
  const ytHost = useRef<HTMLDivElement>(null);
  const ytPlayer = useRef<YTPlayer | null>(null);

  useEffect(() => {
    setLib(listLibrary());
    const qs = new URLSearchParams(location.search);
    const yt = qs.get("yt");
    if (yt) setUrl(`https://youtu.be/${yt}`);
    if (qs.get("tab") === "audio") setTab("audio");
  }, []);

  useEffect(() => {
    setInfo(null);
    if (!vid) return;
    let alive = true;
    fetch(`/api/yt-info?id=${vid}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && j && !j.error && setInfo(j))
      .catch(() => {});
    // embed the video (official IFrame API)
    let player: YTPlayer | null = null;
    loadYouTubeApi()
      .then(() => {
        if (!alive || !ytHost.current || !window.YT) return;
        ytHost.current.innerHTML = "";
        const el = document.createElement("div");
        ytHost.current.appendChild(el);
        player = new window.YT.Player(el, { videoId: vid, playerVars: { playsinline: 1, rel: 0, modestbranding: 1 } });
        ytPlayer.current = player;
      })
      .catch(() => {});
    return () => {
      alive = false;
      try {
        player?.destroy();
      } catch {}
      ytPlayer.current = null;
    };
  }, [vid]);

  const finishWithEvents = useCallback(
    async (audio: Float32Array, title: string, extra: { youtube?: string; recordStartVideoTime?: number }, sourceLabel: string) => {
      setBusy({ label: mode === "ai" ? "Loading the AI model…" : "Tracking the melody…", p: 0 });
      const job = transcribe(audio, mode, (p, label) => setBusy({ label, p }));
      cancelRef.current = job.cancel;
      try {
        const events = await job.promise;
        const song = songFromEvents(events, { id: newId(), title, source: sourceLabel, ...extra });
        setResult(song);
      } finally {
        cancelRef.current = null;
        setBusy(null);
      }
    },
    [mode],
  );

  async function onAudioFile(f: File) {
    setError(null);
    setResult(null);
    try {
      setBusy({ label: "Decoding audio…", p: 0 });
      const { audio } = await decodeToMono(await f.arrayBuffer());
      await finishWithEvents(audio, f.name.replace(/\.[^.]+$/, ""), {}, mode === "ai" ? "Audio · AI transcription" : "Audio · solo melody");
    } catch (e) {
      setBusy(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function onScoreFile(f: File) {
    setError(null);
    try {
      const song = await parseScoreFile(f.name, await f.arrayBuffer(), newId());
      setResult({ ...song, youtube: vid ?? undefined, videoOffset: vid ? 0 : undefined });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function startRecording() {
    setError(null);
    setResult(null);
    try {
      let stream: MediaStream;
      if (source === "tab") {
        if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("This browser can't capture tab audio (it works in desktop Chrome / Edge). Choose “Microphone” instead.");
        const ds = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
          // Chrome hints: offer this tab first
          preferCurrentTab: true,
          selfBrowserSurface: "include",
        } as DisplayMediaStreamOptions);
        const a = ds.getAudioTracks();
        ds.getVideoTracks().forEach((t) => t.stop());
        if (!a.length) throw new Error("No audio was shared. When Chrome asks, pick “This tab” and turn on “Also share tab audio”.");
        stream = new MediaStream(a);
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      }
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const p = ytPlayer.current;
      const startVideo = p ? p.getCurrentTime() : 0;
      rec.start(250);
      p?.playVideo();
      const t0 = performance.now();
      const timer = window.setInterval(() => {
        const s = (performance.now() - t0) / 1000;
        setRecSecs(s);
        if (s > 300) stopRecording();
        try {
          if (p && p.getPlayerState() === 0) stopRecording(); // video ended
        } catch {}
      }, 250);
      recRef.current = { rec, stream, startVideo, chunks, timer };
      setRecording(true);
    } catch (e) {
      const name = (e as { name?: string })?.name;
      setError(name === "NotAllowedError" ? "Capture was cancelled or blocked." : e instanceof Error ? e.message : String(e));
    }
  }

  function stopRecording() {
    const r = recRef.current;
    if (!r) return;
    recRef.current = null;
    clearInterval(r.timer);
    setRecording(false);
    try {
      ytPlayer.current?.pauseVideo();
    } catch {}
    r.rec.onstop = async () => {
      r.stream.getTracks().forEach((t) => t.stop());
      try {
        const blob = new Blob(r.chunks, { type: r.rec.mimeType || "audio/webm" });
        setBusy({ label: "Decoding the recording…", p: 0 });
        const { audio } = await decodeToMono(await blob.arrayBuffer());
        await finishWithEvents(audio, info?.title || "YouTube song", { youtube: vid ?? undefined, recordStartVideoTime: r.startVideo }, mode === "ai" ? "YouTube · AI transcription" : "YouTube · solo melody");
      } catch (e) {
        setBusy(null);
        setError(e instanceof Error ? e.message : String(e));
      }
    };
    r.rec.stop();
  }

  function save(open: "play" | "edit" | null) {
    if (!result) return;
    saveUploadedSong(result);
    setLib(listLibrary());
    if (open) router.push(open === "play" ? `/play/${result.id}` : `/edit/${result.id}`);
    else setResult(null);
  }

  const matches = info ? matchCatalog(info.title) : [];
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  return (
    <>
      <div className="seg card" role="tablist" aria-label="Import from" style={{ display: "inline-flex", marginBottom: 14 }}>
        {(
          [
            ["youtube", "🎬 YouTube link"],
            ["audio", "🎧 MP3 / WAV"],
            ["score", "📄 MIDI / MusicXML"],
          ] as [Tab, string][]
        ).map(([t, l]) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`pill ${tab === t ? "on" : ""}`} onClick={() => setTab(t)}>
            {l}
          </button>
        ))}
      </div>

      {(tab === "youtube" || tab === "audio") && (
        <div className="mode-row">
          <span className="label">Transcription:</span>
          <button className={`pill ${mode === "ai" ? "on" : ""}`} onClick={() => setMode("ai")} aria-pressed={mode === "ai"} title="Spotify Basic Pitch neural network, runs in your browser">
            🧠 Full song (AI)
          </button>
          <button className={`pill ${mode === "solo" ? "on" : ""}`} onClick={() => setMode("solo")} aria-pressed={mode === "solo"} title="Fast pitch tracking for one instrument or voice">
            🎻 Solo melody (fast)
          </button>
          <span className="muted">Everything runs on your device: nothing is uploaded.</span>
        </div>
      )}

      {tab === "youtube" && (
        <div className="import-grid">
          <div className="card">
            <span className="label">1 · Paste a YouTube link</span>
            <input className="input" placeholder="https://www.youtube.com/watch?v=…" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="YouTube link" />
            {url && !vid && <p className="error">That doesn&apos;t look like a YouTube link.</p>}
            <div className="yt-embed" ref={ytHost} aria-label="YouTube video">
              {!vid && <span className="muted">The video appears here.</span>}
            </div>
            {info && (
              <p className="muted">
                <b>{info.title}</b> · {info.author}
              </p>
            )}
          </div>
          <div className="card">
            <span className="label">2 · Get the notes</span>
            {!vid ? (
              <p className="muted">Paste a link first.</p>
            ) : (
              <>
                {matches.length > 0 && (
                  <div className="opt">
                    <b>✅ Ready-made notes found</b>
                    <div className="pills">
                      {matches.slice(0, 3).map((m) => (
                        <Link key={m.id} className="pill on" href={`/play/${m.id}?yt=${vid}`}>
                          ▶ {m.title} + this video
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
                <div className="opt">
                  <b>A · Find the sheet music (most accurate)</b>
                  <span className="muted">Search a free score, download MIDI or MusicXML, then upload it here: it stays linked to this video.</span>
                  <div className="pills">
                    <a className="pill" target="_blank" rel="noreferrer" href={`https://musescore.com/sheetmusic?text=${encodeURIComponent((info?.title ?? "") + " violin")}`}>
                      MuseScore ↗
                    </a>
                    <a className="pill" target="_blank" rel="noreferrer" href={`https://www.google.com/search?q=${encodeURIComponent((info?.title ?? "") + " violin midi OR musicxml free")}`}>
                      Search MIDI ↗
                    </a>
                    <label className="pill" style={{ cursor: "pointer" }}>
                      📄 Upload score for this video
                      <input type="file" hidden accept=".mid,.midi,.musicxml,.xml,.mxl" onChange={(e) => e.target.files?.[0] && onScoreFile(e.target.files[0])} />
                    </label>
                  </div>
                </div>
                <div className="opt">
                  <b>B · Let the app listen while the video plays</b>
                  <span className="muted">
                    Records the song as it plays, then transcribes the melody in your browser. Play the part you want (up to 5 minutes).
                  </span>
                  <div className="pills">
                    <button className={`pill ${source === "tab" ? "on" : ""}`} onClick={() => setSource("tab")} aria-pressed={source === "tab"}>
                      🖥 This tab&apos;s audio (desktop Chrome/Edge)
                    </button>
                    <button className={`pill ${source === "mic" ? "on" : ""}`} onClick={() => setSource("mic")} aria-pressed={source === "mic"}>
                      🎤 Microphone (phones)
                    </button>
                  </div>
                  {!recording ? (
                    <button className="btn btn-lime" onClick={startRecording} disabled={!!busy}>
                      ⏺ Start: play video &amp; record
                    </button>
                  ) : (
                    <button className="btn rec" onClick={stopRecording}>
                      ⏹ Stop &amp; transcribe ({fmt(recSecs)})
                    </button>
                  )}
                  {source === "tab" && <span className="muted">When asked, choose “This tab” and switch on “Also share tab audio”.</span>}
                  {source === "mic" && <span className="muted">Turn the volume up and keep the phone near the speaker.</span>}
                </div>
                <div className="opt">
                  <b>C · Sync by hand</b>
                  <span className="muted">Open any song with this video, then use “Tap at first note” and the ± nudge buttons under the video to line it up.</span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === "audio" && (
        <div className="card">
          <span className="label">Upload a recording (MP3, WAV, M4A, OGG · up to 10 minutes)</span>
          <p className="muted">Use music you own or are allowed to use. “Full song (AI)” picks the melody out of a whole mix; “Solo melody” is faster for a single instrument or singing.</p>
          <label className="btn btn-lime" style={{ display: "inline-block", cursor: "pointer" }}>
            Choose audio file
            <input type="file" hidden accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac" onChange={(e) => e.target.files?.[0] && onAudioFile(e.target.files[0])} data-testid="audio-input" />
          </label>
        </div>
      )}

      {tab === "score" && (
        <div className="card">
          <span className="label">Upload a score (MIDI .mid, MusicXML .musicxml / .xml / .mxl)</span>
          <p className="muted">Scores give perfect notes. The top melody line is used; you can fix anything in the editor.</p>
          <label className="btn btn-lime" style={{ display: "inline-block", cursor: "pointer" }}>
            Choose score file
            <input type="file" hidden accept=".mid,.midi,.musicxml,.xml,.mxl" onChange={(e) => e.target.files?.[0] && onScoreFile(e.target.files[0])} />
          </label>
        </div>
      )}

      {busy && (
        <div className="card busy" role="status" aria-live="polite">
          <b>{busy.label}</b>
          <div className="progress-bar">
            <i style={{ width: `${Math.round(busy.p * 100)}%` }} />
          </div>
          <button
            className="pill"
            onClick={() => {
              cancelRef.current?.();
              setBusy(null);
            }}
          >
            Cancel
          </button>
        </div>
      )}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      {result && (
        <div className="card result-card mint">
          <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
            <div>
              <span className="eyebrow">Transcribed</span>
              <input className="input title-input" value={result.title} onChange={(e) => setResult({ ...result, title: e.target.value })} aria-label="Song title" />
              <p className="muted">
                {result.notes.length} notes · ~{result.bpm} bpm · {Math.round(result.duration)} s{result.transposed ? ` · moved ${result.transposed > 0 ? "up" : "down"} to fit the violin` : ""}
                {result.youtube ? " · linked to the video" : ""}
              </p>
            </div>
            <div className="row">
              <button className="btn btn-lime" onClick={() => save("play")}>
                ▶ Save &amp; play
              </button>
              <button className="btn" onClick={() => save("edit")}>
                ✏️ Save &amp; fix notes
              </button>
              <button className="pill" onClick={() => save(null)}>
                Save to library
              </button>
            </div>
          </div>
          <RollPreview song={result} />
          <p className="muted">Machine transcription is a starting point: check it by ear and fix wrong notes in the editor.</p>
        </div>
      )}

      <section>
        <div className="section-title">
          <h2>My library</h2>
          <span className="muted">{lib.length} saved on this device</span>
        </div>
        {lib.length === 0 ? (
          <p className="muted">Imported and edited songs show up here.</p>
        ) : (
          <div className="lib-list">
            {lib.map((s) => (
              <div key={s.id} className="card lib-item">
                <div style={{ minWidth: 0 }}>
                  <b className="ellipsis">{s.title}</b>
                  <span className="muted">
                    {s.source} · {s.notes.length} notes{s.youtube ? " · 🎬" : ""}
                  </span>
                </div>
                <div className="row">
                  <Link className="pill on" href={`/play/${s.id}`}>
                    ▶ Play
                  </Link>
                  <Link className="pill" href={`/edit/${s.id}`}>
                    ✏️ Edit
                  </Link>
                  <button
                    className="pill"
                    aria-label={`Delete ${s.title}`}
                    onClick={() => {
                      if (confirm(`Delete “${s.title}” from this device?`)) {
                        deleteFromLibrary(s.id);
                        setLib(listLibrary());
                      }
                    }}
                  >
                    🗑
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
