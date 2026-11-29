"use client";
/**
 * Everything the app remembers lives in localStorage under "vt-*" and
 * "violin-tutor:*" keys. This module backs it up (JSON export / import) and,
 * when the server has a database configured, syncs it to the cloud with a
 * private sync code (no account or password needed).
 */
const PREFIXES = ["vt-", "violin-tutor:"];
const PRIVATE = new Set(["vt-sync-code"]);

export interface Backup {
  app: "violin-tutor";
  v: 1;
  exportedAt: string;
  data: Record<string, string>;
}

export function exportAll(): Backup {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (PREFIXES.some((p) => k.startsWith(p)) && !PRIVATE.has(k)) data[k] = localStorage.getItem(k)!;
  }
  return { app: "violin-tutor", v: 1, exportedAt: new Date().toISOString(), data };
}

export function importAll(b: unknown, mode: "merge" | "replace" = "merge"): number {
  const bk = b as Backup;
  if (!bk || bk.app !== "violin-tutor" || typeof bk.data !== "object") throw new Error("This isn't a Violin Tutor backup file.");
  if (mode === "replace") {
    const del: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (PREFIXES.some((p) => k.startsWith(p)) && !PRIVATE.has(k)) del.push(k);
    }
    del.forEach((k) => localStorage.removeItem(k));
  }
  let n = 0;
  for (const [k, v] of Object.entries(bk.data)) {
    if (!PREFIXES.some((p) => k.startsWith(p)) || PRIVATE.has(k) || typeof v !== "string") continue;
    if (mode === "merge" && k === "vt-progress") {
      localStorage.setItem(k, mergeProgress(localStorage.getItem(k), v));
    } else localStorage.setItem(k, v);
    n++;
  }
  window.dispatchEvent(new Event("vt-settings"));
  window.dispatchEvent(new Event("vt-progress"));
  return n;
}

/** Merge two progress blobs: union of sessions (by date), summed heat, max minutes per day. */
function mergeProgress(a: string | null, b: string): string {
  try {
    const A = a ? JSON.parse(a) : null;
    const B = JSON.parse(b);
    if (!A) return b;
    const seen = new Set(A.sessions.map((s: { date: string }) => s.date));
    const sessions = [...A.sessions, ...B.sessions.filter((s: { date: string }) => !seen.has(s.date))].sort((x, y) => x.date.localeCompare(y.date));
    const heat = { ...A.heat };
    for (const [k, c] of Object.entries(B.heat as Record<string, { n: number; miss: number; cents: number }>)) {
      const h = heat[k];
      heat[k] = h ? { n: Math.max(h.n, c.n), miss: Math.max(h.miss, c.miss), cents: Math.max(h.cents, c.cents) } : c;
    }
    const days = { ...A.days };
    for (const [d, m] of Object.entries(B.days as Record<string, number>)) days[d] = Math.max(days[d] ?? 0, m);
    return JSON.stringify({ v: 1, sessions, heat, days });
  } catch {
    return b;
  }
}

export function downloadBackup() {
  const blob = new Blob([JSON.stringify(exportAll(), null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `violin-tutor-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------------- cloud sync (optional) ----------------
export interface CloudAdapter {
  status(): Promise<{ enabled: boolean; message?: string }>;
  push(code: string, b: Backup): Promise<void>;
  pull(code: string): Promise<Backup | null>;
}

/** Talks to /api/sync (Neon Postgres when DATABASE_URL is set on the server). */
export const httpCloud: CloudAdapter = {
  async status() {
    try {
      const r = await fetch("/api/sync", { method: "GET" });
      const j = await r.json();
      return { enabled: !!j.enabled, message: j.message };
    } catch {
      return { enabled: false, message: "Offline" };
    }
  },
  async push(code, b) {
    const r = await fetch("/api/sync", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, data: b }) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `Upload failed (${r.status})`);
  },
  async pull(code) {
    const r = await fetch("/api/sync", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `Download failed (${r.status})`);
    return (await r.json()).data as Backup;
  },
};

const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function getSyncCode(create = false): string | null {
  let c = localStorage.getItem("vt-sync-code");
  if (!c && create) {
    const r = crypto.getRandomValues(new Uint8Array(16));
    c = Array.from(r, (x) => ALPHA[x % ALPHA.length]).join("").replace(/(.{4})(?!$)/g, "$1-");
    localStorage.setItem("vt-sync-code", c);
  }
  return c;
}
export function setSyncCode(c: string) {
  localStorage.setItem("vt-sync-code", c.trim().toUpperCase());
}
