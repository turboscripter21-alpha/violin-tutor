"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { youtubeId } from "@/lib/youtube";
import { parseScoreFile, saveUploadedSong } from "@/lib/songs";

export default function HeroSearch({ query, onQuery }: { query: string; onQuery: (q: string) => void }) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const yt = youtubeId(query);

  async function onFile(f: File) {
    setError(null);
    setBusy(true);
    try {
      const id = `upload-${Date.now().toString(36)}`;
      const song = await parseScoreFile(f.name, await f.arrayBuffer(), id);
      saveUploadedSong(song);
      router.push(`/play/${id}${yt ? `?yt=${yt}` : ""}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="search-row">
        <input
          className="input"
          placeholder="Paste a YouTube link or search a song…"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          aria-label="YouTube link or song name"
        />
        <button className="btn btn-lime" onClick={() => file.current?.click()} disabled={busy}>
          {busy ? "Reading…" : "Upload score"}
        </button>
        <input
          ref={file}
          type="file"
          hidden
          accept=".mid,.midi,.musicxml,.xml,.mxl"
          onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
        />
      </div>
      {yt ? (
        <p className="muted" style={{ marginTop: 10 }}>
          🎬 YouTube video found. Now pick a starter song below or upload its MusicXML / MIDI score; the video will play
          picture-in-picture beside the violin.
        </p>
      ) : (
        <p className="muted" style={{ marginTop: 10 }}>
          Notes come from sheet music (MusicXML .musicxml/.mxl or MIDI .mid). Only upload scores you are allowed to use.
        </p>
      )}
      {error && <div className="error">{error}</div>}
    </div>
  );
}
