import fs from "node:fs";
import path from "node:path";
import AppNav from "@/components/AppNav";

export const metadata = { title: "Credits & licences · Violin Tutor" };
export const dynamic = "force-static";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s: string) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(/(https?:\/\/[^\s)|<]+)/g, '<a href="$1" target="_blank" rel="noreferrer">$1</a>');

/** Tiny Markdown renderer for CREDITS.md (headings, tables, lists, paragraphs). */
function render(md: string) {
  const out: string[] = [];
  const lines = md.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        if (!/^\|[-| ]+\|$/.test(lines[i])) rows.push(lines[i].slice(1, -1).split("|").map((c) => c.trim()));
        i++;
      }
      i--;
      out.push(`<table><thead><tr>${rows[0].map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
    } else if (l.startsWith("## ")) out.push(`<h2>${inline(l.slice(3))}</h2>`);
    else if (l.startsWith("# ")) out.push(`<h1>${inline(l.slice(2))}</h1>`);
    else if (l.startsWith("- ")) {
      let item = l.slice(2);
      while (lines[i + 1]?.startsWith("  ")) item += " " + lines[++i].trim();
      out.push(`<ul><li>${inline(item)}</li></ul>`);
    } else if (l.trim()) {
      let para = l;
      while (lines[i + 1]?.trim() && !/^(#|\||- )/.test(lines[i + 1])) para += " " + lines[++i];
      out.push(`<p>${inline(para)}</p>`);
    }
  }
  return out.join("\n");
}

export default function Credits() {
  const md = fs.readFileSync(path.join(process.cwd(), "CREDITS.md"), "utf8");
  return (
    <main className="home">
      <AppNav />
      <article className="card credits-md" dangerouslySetInnerHTML={{ __html: render(md) }} />
    </main>
  );
}
