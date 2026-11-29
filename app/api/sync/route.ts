import { NextResponse } from "next/server";
import { createHash } from "node:crypto";

/**
 * Optional cloud save on Neon Postgres (free tier).
 * Enabled only when the DATABASE_URL environment variable is set on Vercel.
 * Identity = a private sync code made on the device; the server stores only its SHA-256.
 *   GET  -> { enabled }
 *   PUT  { code, data } -> save backup
 *   POST { code }       -> load backup
 * Schema is created automatically (see docs/CLOUD_SAVE.md).
 */
const MAX_BYTES = 2_000_000;

async function db() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(url);
  await sql`create table if not exists vt_sync (id text primary key, data jsonb not null, updated_at timestamptz not null default now())`;
  return sql;
}
const idOf = (code: unknown) => {
  if (typeof code !== "string" || !/^[A-Z0-9-]{16,40}$/.test(code)) return null;
  return createHash("sha256").update("violin-tutor:" + code).digest("hex");
};

export async function GET() {
  return NextResponse.json(
    process.env.DATABASE_URL ? { enabled: true } : { enabled: false, message: "Cloud save isn't switched on for this site yet. Use Export / Import backup meanwhile." },
  );
}

export async function PUT(req: Request) {
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "Cloud save is not configured." }, { status: 503 });
  const text = await req.text();
  if (text.length > MAX_BYTES) return NextResponse.json({ error: "Backup too large (2 MB max)." }, { status: 413 });
  let body: { code?: unknown; data?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
  const id = idOf(body.code);
  if (!id || typeof body.data !== "object") return NextResponse.json({ error: "Bad request" }, { status: 400 });
  await sql`insert into vt_sync (id, data, updated_at) values (${id}, ${JSON.stringify(body.data)}::jsonb, now())
            on conflict (id) do update set data = excluded.data, updated_at = now()`;
  return NextResponse.json({ ok: true });
}

export async function POST(req: Request) {
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "Cloud save is not configured." }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  const id = idOf(body.code);
  if (!id) return NextResponse.json({ error: "Bad sync code" }, { status: 400 });
  const rows = (await sql`select data from vt_sync where id = ${id}`) as { data: unknown }[];
  if (!rows.length) return NextResponse.json({ error: "No backup for this code yet." }, { status: 404 });
  return NextResponse.json({ data: rows[0].data });
}
