// Generates the bundled starter scores in public/songs.
// All melodies are public domain; these files were written for this project.
// Run: node scripts/make-songs.mjs
import fs from "node:fs";
import path from "node:path";
import tonejsMidi from "@tonejs/midi";
const { Midi } = tonejsMidi;

const OUT = path.join(process.cwd(), "public", "songs");
fs.mkdirSync(OUT, { recursive: true });

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "F#4" -> { step, alter, octave, midi } */
function pitch(p) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(p);
  const alter = m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0;
  const octave = Number(m[3]);
  return { step: m[1], alter, octave, midi: (octave + 1) * 12 + PC[m[1]] + alter };
}
const TYPE = { 1: "eighth", 2: "quarter", 3: "quarter", 4: "half", 6: "half", 8: "whole" }; // divisions=2
const DOT = { 3: true, 6: true };

/**
 * Song spec: measures of [pitch, eighths, opts] where opts may contain
 * slur: "start"|"stop"|"cont", bow: "down"|"up".
 */
function musicXml({ title, composer, bpm, key, beats, measures }) {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
  <work><work-title>${title}</work-title></work>
  <identification><creator type="composer">${composer}</creator><rights>Public domain melody. Notation written for Violin Tutor.</rights></identification>
  <part-list><score-part id="P1"><part-name>Violin</part-name></score-part></part-list>
  <part id="P1">\n`;
  measures.forEach((m, i) => {
    xml += `    <measure number="${i + 1}">\n`;
    if (i === 0) {
      xml += `      <attributes><divisions>2</divisions><key><fifths>${key}</fifths></key><time><beats>${beats}</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
      <direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome></direction-type><sound tempo="${bpm}"/></direction>\n`;
    }
    for (const [p, d, o = {}] of m) {
      if (p === "R") {
        xml += `      <note><rest/><duration>${d}</duration><voice>1</voice><type>${TYPE[d]}</type>${DOT[d] ? "<dot/>" : ""}</note>\n`;
        continue;
      }
      const { step, alter, octave } = pitch(p);
      let notations = "";
      if (o.slur === "start" || o.slur === "stop") notations += `<slur type="${o.slur}" number="1"/>`;
      if (o.bow) notations += `<technical>${o.bow === "down" ? "<down-bow/>" : "<up-bow/>"}</technical>`;
      xml += `      <note><pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ""}<octave>${octave}</octave></pitch><duration>${d}</duration><voice>1</voice><type>${TYPE[d]}</type>${DOT[d] ? "<dot/>" : ""}${notations ? `<notations>${notations}</notations>` : ""}</note>\n`;
    }
    xml += `    </measure>\n`;
  });
  xml += `  </part>\n</score-partwise>\n`;
  return xml;
}

const q = (p, o) => [p, 2, o];
const h = (p, o) => [p, 4, o];
const e = (p, o) => [p, 1, o];

// 1. Twinkle Twinkle Little Star — G major, G & D strings.
const twinkle = musicXml({
  title: "Twinkle Twinkle Little Star",
  composer: "Traditional",
  bpm: 96,
  key: 1,
  beats: 4,
  measures: [
    [q("G3", { bow: "down" }), q("G3"), q("D4"), q("D4")], [q("E4"), q("E4"), h("D4")],
    [q("C4", { bow: "down" }), q("C4"), q("B3"), q("B3")], [q("A3"), q("A3"), h("G3")],
    [q("D4", { bow: "down" }), q("D4"), q("C4"), q("C4")], [q("B3"), q("B3"), h("A3")],
    [q("D4", { bow: "down" }), q("D4"), q("C4"), q("C4")], [q("B3"), q("B3"), h("A3")],
    [q("G3", { bow: "down" }), q("G3"), q("D4"), q("D4")], [q("E4"), q("E4"), h("D4")],
    // last line: slurred pairs to show one-bow slurs
    [q("C4", { bow: "down", slur: "start" }), q("C4", { slur: "stop" }), q("B3", { slur: "start" }), q("B3", { slur: "stop" })],
    [q("A3"), q("A3"), h("G3")],
  ],
});
fs.writeFileSync(path.join(OUT, "twinkle.musicxml"), twinkle);

// 2. Sarali Varisai 1-3 in Mayamalavagowla, Sa = D4 (D Eb F# G A Bb C# D).
const SW = { S: "D4", R: "Eb4", G: "F#4", M: "G4", P: "A4", D: "Bb4", N: "C#5", "S'": "D5" };
const line = (s, slurPairs = false) =>
  s.split(" ").map((sw, i) => e(SW[sw], slurPairs ? { slur: i % 2 === 0 ? "start" : "stop" } : {}));
const bar = (a, b, slur) => [...line(a, slur), ...line(b, slur)];
const sarali = musicXml({
  title: "Sarali Varisai (Mayamalavagowla)",
  composer: "Traditional Carnatic",
  bpm: 72,
  key: 0,
  beats: 4,
  measures: [
    bar("S R G M", "P D N S'"), bar("S' N D P", "M G R S", true),
    bar("S R S R", "S R G M"), bar("S R G M", "P D N S'"), bar("S' N S' N", "S' N D P"), bar("S' N D P", "M G R S", true),
    bar("S R G S", "R G S R"), bar("S R G M", "P D N S'"), bar("S' N D S'", "N D S' N"), bar("S' N D P", "M G R S", true),
    [h("D4", { bow: "down" }), "R4"].map((x) => (x === "R4" ? ["R", 4] : x)),
  ],
});
fs.writeFileSync(path.join(OUT, "sarali-varisai.musicxml"), sarali);

// 3. Ode to Joy — A major, A & E strings (+ E4 on the D string). Written as MIDI.
const ode = [
  // [pitch, beats]
  ["C#5", 1], ["C#5", 1], ["D5", 1], ["E5", 1], ["E5", 1], ["D5", 1], ["C#5", 1], ["B4", 1],
  ["A4", 1], ["A4", 1], ["B4", 1], ["C#5", 1], ["C#5", 1.5], ["B4", 0.5], ["B4", 2],
  ["C#5", 1], ["C#5", 1], ["D5", 1], ["E5", 1], ["E5", 1], ["D5", 1], ["C#5", 1], ["B4", 1],
  ["A4", 1], ["A4", 1], ["B4", 1], ["C#5", 1], ["B4", 1.5], ["A4", 0.5], ["A4", 2],
  ["B4", 1], ["B4", 1], ["C#5", 1], ["A4", 1], ["B4", 1], ["C#5", 0.5], ["D5", 0.5], ["C#5", 1], ["A4", 1],
  ["B4", 1], ["C#5", 0.5], ["D5", 0.5], ["C#5", 1], ["B4", 1], ["A4", 1], ["B4", 1], ["E4", 2],
  ["C#5", 1], ["C#5", 1], ["D5", 1], ["E5", 1], ["E5", 1], ["D5", 1], ["C#5", 1], ["B4", 1],
  ["A4", 1], ["A4", 1], ["B4", 1], ["C#5", 1], ["B4", 1.5], ["A4", 0.5], ["A4", 2],
];
const midi = new Midi();
midi.header.setTempo(108);
midi.header.name = "Ode to Joy";
const track = midi.addTrack();
track.name = "Violin";
track.instrument.number = 40; // violin
const spb = 60 / 108;
let t = 0;
for (const [p, beats] of ode) {
  track.addNote({ midi: pitch(p).midi, time: t, duration: beats * spb * 0.95, velocity: 0.8 });
  t += beats * spb;
}
fs.writeFileSync(path.join(OUT, "ode-to-joy.mid"), Buffer.from(midi.toArray()));
console.log("wrote", fs.readdirSync(OUT));
