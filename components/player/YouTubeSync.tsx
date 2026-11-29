"use client";
import { useEffect, useRef, useState } from "react";
import { loadYouTubeApi, type YTPlayer } from "@/lib/youtube";

/**
 * Picture-in-picture YouTube player using the official IFrame API.
 * When ready, the player becomes the master clock (see PlaybackEngine).
 * Errors 101/150 mean the owner blocked embedding: we report it and fall back to the violin audio.
 */
export default function YouTubeSync({
  videoId,
  offset,
  onOffset,
  onReady,
  onState,
  onError,
  onClose,
  firstNote = 0,
}: {
  firstNote?: number;
  videoId: string;
  offset: number;
  onOffset: (s: number) => void;
  onReady: (p: YTPlayer) => void;
  onState: (playing: boolean) => void;
  onError: (msg: string) => void;
  onClose: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("Loading video…");
  const cbs = useRef({ onReady, onState, onError });
  const playerRef = useRef<YTPlayer | null>(null);
  cbs.current = { onReady, onState, onError };

  useEffect(() => {
    let player: YTPlayer | null = null;
    let alive = true;
    loadYouTubeApi()
      .then(() => {
        if (!alive || !host.current || !window.YT) return;
        const el = document.createElement("div");
        host.current.appendChild(el);
        player = new window.YT.Player(el, {
          videoId,
          playerVars: { playsinline: 1, rel: 0, modestbranding: 1, controls: 1 },
          events: {
            onReady: () => {
              setStatus("");
              playerRef.current = player;
              cbs.current.onReady(player!);
            },
            onStateChange: (e: { data: number }) => {
              if (e.data === 1) cbs.current.onState(true);
              if (e.data === 2 || e.data === 0) cbs.current.onState(false);
            },
            onError: (e: { data: number }) => {
              const msg =
                e.data === 101 || e.data === 150
                  ? "The video owner doesn't allow embedding. Playing the violin audio instead."
                  : "This video can't be played here. Playing the violin audio instead.";
              setStatus(msg);
              cbs.current.onError(msg);
            },
          },
        });
      })
      .catch((err) => {
        setStatus(String(err.message ?? err));
        cbs.current.onError("Could not load the YouTube player. Playing the violin audio instead.");
      });
    return () => {
      alive = false;
      try {
        player?.destroy();
      } catch {}
    };
  }, [videoId]);

  return (
    <div className="card pip">
      <div className="pip-frame" ref={host} />
      {status && <p className="muted" style={{ margin: "6px 4px 0" }}>{status}</p>}
      <div className="row" style={{ marginTop: 8, justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
        <label className="toggle" title="Video time (seconds) where the song's first beat is">
          Notes start at
          <input
            type="number"
            min={0}
            step={0.05}
            value={Math.round(offset * 100) / 100}
            onChange={(e) => onOffset(Math.max(0, Number(e.target.value) || 0))}
            className="input"
            style={{ width: 76, padding: "6px 8px", fontSize: 13 }}
            aria-label="Video offset in seconds"
          />
          s
        </label>
        <div className="row" style={{ gap: 4 }}>
          <button className="pill" onClick={() => onOffset(Math.max(0, offset - 0.1))} title="Notes earlier by 0.1 s" aria-label="Nudge notes earlier">
            −0.1
          </button>
          <button className="pill" onClick={() => onOffset(offset + 0.1)} title="Notes later by 0.1 s" aria-label="Nudge notes later">
            +0.1
          </button>
        </div>
      </div>
      <div className="row" style={{ marginTop: 6, justifyContent: "space-between", gap: 6 }}>
        <button
          className="pill on"
          title="Play the video and tap exactly when the first note of the tune is heard"
          onClick={() => {
            const p = playerRef.current;
            if (!p) return;
            const vt = p.getCurrentTime();
            onOffset(Math.max(0, Math.round((vt - firstNote - 0.12) * 100) / 100)); // ~120 ms reaction time
          }}
        >
          👆 Tap at first note
        </button>
        <button className="pill" onClick={onClose}>
          Close video
        </button>
      </div>
    </div>
  );
}
