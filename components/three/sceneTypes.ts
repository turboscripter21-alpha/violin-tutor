import type { Note } from "@/lib/types";

export interface SceneProps {
  notes: Note[];
  /** Master clock: song seconds at 100% tempo. */
  getTime: () => number;
}
export type CameraPreset = "player" | "side" | "closeup" | "bridge";
