import type { CatalogEntry } from "./types";

/**
 * Bundled starter songs. Every score here was written for this project from
 * public-domain melodies (see CREDITS.md). Famous film songs are NOT bundled:
 * upload your own licensed MusicXML / MIDI for those.
 */
export const CATALOG: CatalogEntry[] = [
  {
    id: "twinkle",
    title: "Twinkle Twinkle Little Star",
    subtitle: "Traditional (French, 1761) · G major · G & D strings",
    group: "International",
    file: "twinkle.musicxml",
    format: "musicxml",
    licence: "Public domain melody; arrangement written for this app",
  },
  {
    id: "ode-to-joy",
    title: "Ode to Joy",
    subtitle: "Beethoven, Symphony No. 9 (1824) · A major · A & E strings",
    group: "International",
    file: "ode-to-joy.mid",
    format: "midi",
    licence: "Public domain melody; MIDI written for this app",
  },
  {
    id: "sarali-varisai",
    title: "Sarali Varisai (Mayamalavagowla)",
    subtitle: "Traditional Carnatic exercise · Sa = D · D & A strings",
    group: "Indian",
    file: "sarali-varisai.musicxml",
    format: "musicxml",
    licence: "Traditional (public domain); notation written for this app",
  },
];

export const getCatalogEntry = (id: string) => CATALOG.find((c) => c.id === id);
