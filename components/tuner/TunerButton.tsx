"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const Tuner = dynamic(() => import("./Tuner"), { ssr: false });

/** Opens the tuner as a full-screen modal. Pass `onOpen` to pause playback first. */
export default function TunerButton({ className = "btn", onOpen, label = "🎚 Tuner" }: { className?: string; onOpen?: () => void; label?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button
        className={className}
        onClick={() => {
          onOpen?.();
          setOpen(true);
        }}
        title="Tune your violin"
      >
        {label}
      </button>
      {open && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <Tuner onClose={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}
