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
}: {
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
      <div className="row" style={{ marginTop: 8, justifyContent: "space-between" }}>
        <label className="toggle" title="Seconds of intro before the first note">
          Notes start at
          <input
            type="number"
            min={0}
            step={0.1}
            value={offset}
            onChange={(e) => onOffset(Math.max(0, Number(e.target.value) || 0))}
            className="input"
            style={{ width: 76, padding: "6px 8px", fontSize: 13 }}
          />
          s
        </label>
        <button className="pill" onClick={onClose}>
          Close video
        </button>
      </div>
    </div>
  );
}
