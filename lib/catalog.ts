import type { CatalogEntry } from "./types";

/**
 * Built-in songs. Every melody here is public domain (traditional, or the composer
 * died long ago) and the notation was written for this app (see CREDITS.md).
 * Film / pop songs are NOT bundled: their melodies are copyrighted. Import your own
 * licensed score, MIDI or recording for those.
 *
 * Notation format: see lib/notation.ts (pitch:beats, "|" bar lines, "( )" slurs).
 */
const PD_ARR = "Public domain melody; notation written for this app";

export const CATALOG: CatalogEntry[] = [
  // ---------------- International ----------------
  {
    id: "twinkle",
    title: "Twinkle Twinkle Little Star",
    subtitle: "Traditional (French, 1761) · G major · G & D strings",
    group: "International",
    file: "twinkle.musicxml",
    format: "musicxml",
    licence: PD_ARR,
    level: "beginner",
    tags: ["kids", "nursery"],
  },
  {
    id: "mary-lamb",
    title: "Mary Had a Little Lamb",
    subtitle: "Traditional (1830) · D major · D & A strings",
    group: "International",
    format: "notation",
    bpm: 100,
    notation:
      "F#4:1v E4:1 D4:1 E4:1 | F#4:1 F#4:1 F#4:2 | E4:1 E4:1 E4:2 | F#4:1 A4:1 A4:2 | F#4:1 E4:1 D4:1 E4:1 | F#4:1 F#4:1 F#4:1 F#4:1 | E4:1 E4:1 F#4:1 E4:1 | D4:4",
    licence: PD_ARR,
    level: "beginner",
    tags: ["kids", "nursery"],
  },
  {
    id: "lightly-row",
    title: "Lightly Row",
    subtitle: "German folk song · A major · A & E strings",
    group: "International",
    format: "notation",
    bpm: 100,
    notation:
      "E5:1v C#5:1 C#5:2 | D5:1 B4:1 B4:2 | A4:1 B4:1 C#5:1 D5:1 | E5:1 E5:1 E5:2 | E5:1 C#5:1 C#5:2 | D5:1 B4:1 B4:2 | A4:1 C#5:1 E5:1 E5:1 | C#5:4 | B4:1 B4:1 B4:1 B4:1 | B4:1 C#5:1 D5:2 | C#5:1 C#5:1 C#5:1 C#5:1 | C#5:1 D5:1 E5:2 | E5:1 C#5:1 C#5:2 | D5:1 B4:1 B4:2 | A4:1 C#5:1 E5:1 E5:1 | A4:4",
    licence: PD_ARR,
    level: "beginner",
    tags: ["folk", "suzuki"],
  },
  {
    id: "frere-jacques",
    title: "Frère Jacques",
    subtitle: "French traditional round · D major · D & A strings",
    group: "International",
    format: "notation",
    bpm: 104,
    notation:
      "D4:1v E4:1 F#4:1 D4:1 | D4:1 E4:1 F#4:1 D4:1 | F#4:1 G4:1 A4:2 | F#4:1 G4:1 A4:2 | A4:0.5 B4:0.5 A4:0.5 G4:0.5 F#4:1 D4:1 | A4:0.5 B4:0.5 A4:0.5 G4:0.5 F#4:1 D4:1 | D4:1 A3:1 D4:2 | D4:1 A3:1 D4:2",
    licence: PD_ARR,
    level: "beginner",
    tags: ["kids", "round"],
  },
  {
    id: "au-clair",
    title: "Au Clair de la Lune",
    subtitle: "French traditional · D major · G, D & A strings",
    group: "International",
    format: "notation",
    bpm: 96,
    notation:
      "D4:1v D4:1 D4:1 E4:1 | F#4:2 E4:2 | D4:1 F#4:1 E4:1 E4:1 | D4:4 | D4:1 D4:1 D4:1 E4:1 | F#4:2 E4:2 | D4:1 F#4:1 E4:1 E4:1 | D4:4 | E4:1 E4:1 E4:1 E4:1 | B3:2 B3:2 | E4:1 D4:1 C#4:1 B3:1 | A3:4 | D4:1 D4:1 D4:1 E4:1 | F#4:2 E4:2 | D4:1 F#4:1 E4:1 E4:1 | D4:4",
    licence: PD_ARR,
    level: "beginner",
    tags: ["folk"],
  },
  {
    id: "london-bridge",
    title: "London Bridge Is Falling Down",
    subtitle: "English traditional · D major · D & A strings",
    group: "International",
    format: "notation",
    bpm: 104,
    notation:
      "A4:1.5v B4:0.5 A4:1 G4:1 | F#4:1 G4:1 A4:2 | E4:1 F#4:1 G4:2 | F#4:1 G4:1 A4:2 | A4:1.5 B4:0.5 A4:1 G4:1 | F#4:1 G4:1 A4:2 | E4:2 A4:2 | F#4:1 D4:3",
    licence: PD_ARR,
    level: "beginner",
    tags: ["kids", "nursery"],
  },
  {
    id: "ode-to-joy",
    title: "Ode to Joy",
    subtitle: "Beethoven, Symphony No. 9 (1824) · A major · A & E strings",
    group: "International",
    file: "ode-to-joy.mid",
    format: "midi",
    licence: "Public domain melody; MIDI written for this app",
    level: "beginner",
    tags: ["classical"],
  },
  {
    id: "jingle-bells",
    title: "Jingle Bells (chorus)",
    subtitle: "James Lord Pierpont (1857) · D major · D & A strings",
    group: "International",
    format: "notation",
    bpm: 112,
    notation:
      "F#4:1v F#4:1 F#4:2 | F#4:1 F#4:1 F#4:2 | F#4:1 A4:1 D4:1.5 E4:0.5 | F#4:4 | G4:1 G4:1 G4:1.5 G4:0.5 | G4:1 F#4:1 F#4:1 F#4:0.5 F#4:0.5 | F#4:1 E4:1 E4:1 F#4:1 | E4:2 A4:2 | F#4:1 F#4:1 F#4:2 | F#4:1 F#4:1 F#4:2 | F#4:1 A4:1 D4:1.5 E4:0.5 | F#4:4 | G4:1 G4:1 G4:1.5 G4:0.5 | G4:1 F#4:1 F#4:1 F#4:0.5 F#4:0.5 | A4:1 A4:1 G4:1 E4:1 | D4:4",
    licence: PD_ARR,
    level: "elementary",
    tags: ["festive"],
  },
  {
    id: "happy-birthday",
    title: "Happy Birthday",
    subtitle: "Hill sisters' melody (1893) · D major · 3/4",
    group: "International",
    format: "notation",
    bpm: 100,
    notation:
      "A3:0.75v A3:0.25 | B3:1 A3:1 D4:1 | C#4:2 A3:0.75 A3:0.25 | B3:1 A3:1 E4:1 | D4:2 A3:0.75 A3:0.25 | A4:1 F#4:1 D4:1 | C#4:1 B3:2 G4:0.75 G4:0.25 | F#4:1 D4:1 E4:1 | D4:3",
    licence: "Public domain melody (US court ruling, 2015); notation written for this app",
    level: "elementary",
    tags: ["party"],
  },
  {
    id: "amazing-grace",
    title: "Amazing Grace",
    subtitle: "Hymn tune “New Britain” (1829) · G major · 3/4",
    group: "International",
    format: "notation",
    bpm: 84,
    notation:
      "D4:1v | G4:2 (B4:0.5 G4:0.5) | B4:2 A4:1 | G4:2 E4:1 | D4:2 D4:1 | G4:2 (B4:0.5 G4:0.5) | B4:2 A4:1 | D5:5 B4:1 | D5:2 (B4:0.5 G4:0.5) | B4:2 A4:1 | G4:2 E4:1 | D4:2 D4:1 | G4:2 (B4:0.5 G4:0.5) | B4:2 A4:1 | G4:3",
    licence: PD_ARR,
    level: "elementary",
    tags: ["hymn", "slurs"],
  },
  {
    id: "minuet-g",
    title: "Minuet in G",
    subtitle: "Christian Petzold (c. 1725), Anna Magdalena notebook · G major · 3/4",
    group: "International",
    format: "notation",
    bpm: 108,
    notation:
      "D5:1v G4:0.5 A4:0.5 B4:0.5 C5:0.5 | D5:1 G4:1 G4:1 | E5:1v C5:0.5 D5:0.5 E5:0.5 F#5:0.5 | G5:1 G4:1 G4:1 | C5:1v D5:0.5 C5:0.5 B4:0.5 A4:0.5 | B4:1 C5:0.5 B4:0.5 A4:0.5 G4:0.5 | F#4:1 G4:0.5 A4:0.5 B4:0.5 G4:0.5 | A4:3 | D5:1v G4:0.5 A4:0.5 B4:0.5 C5:0.5 | D5:1 G4:1 G4:1 | E5:1v C5:0.5 D5:0.5 E5:0.5 F#5:0.5 | G5:1 G4:1 G4:1 | C5:1v D5:0.5 C5:0.5 B4:0.5 A4:0.5 | B4:1 C5:0.5 B4:0.5 A4:0.5 G4:0.5 | A4:1 B4:0.5 A4:0.5 G4:0.5 F#4:0.5 | G4:3",
    licence: PD_ARR,
    level: "intermediate",
    tags: ["classical", "baroque"],
  },
  {
    id: "greensleeves",
    title: "Greensleeves",
    subtitle: "English traditional (16th c.) · A minor · 6/8",
    group: "International",
    format: "notation",
    bpm: 90,
    notation:
      "A4:0.5^ | C5:1v D5:0.5 E5:0.75 F5:0.25 E5:0.5 | D5:1 B4:0.5 G4:0.75 A4:0.25 B4:0.5 | C5:1 A4:0.5 A4:0.75 G#4:0.25 A4:0.5 | B4:1 G#4:0.5 E4:1 A4:0.5 | C5:1 D5:0.5 E5:0.75 F5:0.25 E5:0.5 | D5:1 B4:0.5 G4:0.75 A4:0.25 B4:0.5 | C5:0.75 B4:0.25 A4:0.5 G#4:0.75 F#4:0.25 G#4:0.5 | A4:1.5 A4:1",
    licence: PD_ARR,
    level: "intermediate",
    tags: ["folk", "minor"],
  },
  // ---------------- Indian ----------------
  {
    id: "sarali-varisai",
    title: "Sarali Varisai (Mayamalavagowla)",
    subtitle: "Traditional Carnatic exercise · Sa = D · D & A strings",
    group: "Indian",
    file: "sarali-varisai.musicxml",
    format: "musicxml",
    licence: "Traditional (public domain); notation written for this app",
    level: "beginner",
    tags: ["carnatic", "exercise"],
    tonic: 2,
  },
  {
    id: "janta-varisai",
    title: "Janta Varisai (Mayamalavagowla)",
    subtitle: "Traditional Carnatic exercise in pairs · Sa = D · great re-bow practice",
    group: "Indian",
    format: "notation",
    bpm: 92,
    tonic: 2,
    notation:
      "D4:1v D4:1 Eb4:1 Eb4:1 | F#4:1 F#4:1 G4:1 G4:1 | A4:1 A4:1 Bb4:1 Bb4:1 | C#5:1 C#5:1 D5:1 D5:1 | D5:1 D5:1 C#5:1 C#5:1 | Bb4:1 Bb4:1 A4:1 A4:1 | G4:1 G4:1 F#4:1 F#4:1 | Eb4:1 Eb4:1 D4:2",
    licence: "Traditional (public domain); notation written for this app",
    level: "beginner",
    tags: ["carnatic", "exercise"],
  },
  {
    id: "alankar-bilawal",
    title: "Alankar in threes (Bilawal)",
    subtitle: "Hindustani practice pattern · Sa Re Ga, Re Ga Ma… · Sa = D",
    group: "Indian",
    format: "notation",
    bpm: 96,
    tonic: 2,
    notation:
      "D4:1v E4:1 F#4:1 | E4:1 F#4:1 G4:1 | F#4:1 G4:1 A4:1 | G4:1 A4:1 B4:1 | A4:1 B4:1 C#5:1 | B4:1 C#5:1 D5:1 | D5:1 C#5:1 B4:1 | C#5:1 B4:1 A4:1 | B4:1 A4:1 G4:1 | A4:1 G4:1 F#4:1 | G4:1 F#4:1 E4:1 | F#4:1 E4:1 D4:1",
    licence: "Traditional (public domain); notation written for this app",
    level: "beginner",
    tags: ["hindustani", "exercise"],
  },
  {
    id: "raag-bhupali",
    title: "Raag Bhupali: aroha, avaroha & pakad",
    subtitle: "Hindustani pentatonic raag (Sa Re Ga Pa Dha) · Sa = D",
    group: "Indian",
    format: "notation",
    bpm: 80,
    tonic: 2,
    notation:
      "D4:1v E4:1 F#4:1 A4:1 | B4:1 D5:3 | D5:1 B4:1 A4:1 F#4:1 | E4:1 D4:3 | F#4:1 E4:1 D4:1 B3:1 | D4:1 E4:1 F#4:2 | A4:1 F#4:1 R:2 | B4:1 A4:1 F#4:1 E4:1 | D4:4",
    licence: "Traditional raag phrases (public domain); notation written for this app",
    level: "elementary",
    tags: ["hindustani", "raag"],
  },
  {
    id: "raag-yaman",
    title: "Raag Yaman: aroha, avaroha & pakad",
    subtitle: "Hindustani evening raag with tivra Ma · Sa = D",
    group: "Indian",
    format: "notation",
    bpm: 80,
    tonic: 2,
    notation:
      "C#4:1v E4:1 F#4:1 G#4:1 | B4:1 C#5:1 D5:2 | D5:1 C#5:1 B4:1 A4:1 | G#4:1 F#4:1 E4:1 D4:1 | C#4:1 E4:1 F#4:1 E4:1 | A4:2 E4:2 | C#4:1 E4:1 D4:2",
    licence: "Traditional raag phrases (public domain); notation written for this app",
    level: "intermediate",
    tags: ["hindustani", "raag"],
  },
];

export const getCatalogEntry = (id: string) => CATALOG.find((c) => c.id === id);

export const LEVEL_LABEL = { beginner: "Beginner", elementary: "Elementary", intermediate: "Intermediate", advanced: "Advanced" } as const;
