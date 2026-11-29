"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { mic, type MicState } from "@/lib/mic";

export type { MicState };
export interface PitchReading {
  freq: number;
  clarity: number;
  level: number;
}

/** React view of the shared mic pipeline (UI updates ~25 fps). */
export function useMicState() {
  const [state, setState] = useState<MicState>(mic.state);
  const [error, setError] = useState(mic.error);
  useEffect(
    () =>
      mic.onState(() => {
        setState(mic.state);
        setError(mic.error);
      }),
    [],
  );
  return { state, error };
}

export function usePitch() {
  const { state, error } = useMicState();
  const [reading, setReading] = useState<PitchReading>({ freq: 0, clarity: 0, level: 0 });
  const held = useRef(false);

  useEffect(() => {
    let last = 0;
    return mic.onSnapshot((s) => {
      if (s.t - last < 40) return;
      last = s.t;
      setReading({ freq: s.voiced ? s.freq : 0, clarity: s.clarity, level: s.rms });
    });
  }, []);

  const start = useCallback(async () => {
    if (held.current) mic.release();
    held.current = true;
    await mic.acquire();
  }, []);
  const stop = useCallback(() => {
    if (held.current) mic.release();
    held.current = false;
    setReading({ freq: 0, clarity: 0, level: 0 });
  }, []);
  useEffect(
    () => () => {
      if (held.current) mic.release();
    },
    [],
  );
  return { mic: held.current || state !== "on" ? state : ("idle" as MicState), error, reading, start, stop };
}
