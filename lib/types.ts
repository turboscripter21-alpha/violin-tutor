export type StringName = "G" | "D" | "A" | "E";
export type BowDir = "down" | "up";

/** A raw melody note as parsed from MIDI or MusicXML (song time in seconds at 100% tempo). */
export interface RawNote {
  midi: number;
  time: number;
  duration: number;
  /** Slur group id from MusicXML (notes sharing an id are slurred into one bow). */
  slur?: number;
  /** Explicit bow mark from the score. */
  bowMark?: BowDir;
  /** Explicit string / finger from the score (MusicXML <technical>). */
  stringHint?: StringName;
  fingerHint?: number;
}

/** A fully mapped note: fingering + bowing ready for the 3D scene. */
export interface Note extends RawNote {
  index: number;
  name: string;
  string: StringName;
  stringIndex: number; // 0=G .. 3=E
  finger: number; // 0 = open, 1..4
  position: number; // 1 = first position, 3 = third, ...
  semitones: number; // semitones above the open string
  bow: BowDir;
  bowStart: number; // bow contact point (0..1 along usable hair) at note start
  bowEnd: number; // ... at note end
  outOfRange?: boolean; // above first position (higher position used)
}

export interface Song {
  id: string;
  title: string;
  composer?: string;
  source: string; // "MusicXML" | "MIDI" | file name
  bpm?: number;
  transposed?: number; // semitones the melody was shifted to fit the violin
  tonic?: number; // pitch class (0-11) used as Sa for sargam names
  duration: number;
  notes: Note[];
  arrangement?: "easy" | "medium" | "original";
  savedAt?: number;
  /** YouTube video this song was made from / synced to. */
  youtube?: string;
  videoOffset?: number;
  level?: SkillLevel;
}

export type SkillLevel = "beginner" | "elementary" | "intermediate" | "advanced";

export interface CatalogEntry {
  id: string;
  title: string;
  subtitle: string;
  group: "Indian" | "International";
  file?: string; // under /songs
  format: "musicxml" | "midi" | "notation";
  /** Inline melody (see lib/notation.ts) instead of a file. */
  notation?: string;
  bpm?: number;
  /** Sa (pitch class) for Indian pieces. */
  tonic?: number;
  level: SkillLevel;
  tags?: string[];
  licence: string;
  youtube?: string;
}
