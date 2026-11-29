import { NextResponse } from "next/server";

/** Title + channel of a public YouTube video via YouTube's free oEmbed endpoint (no API key). */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[\w-]{11}$/.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, {
      next: { revalidate: 86400 },
    });
    if (!r.ok) return NextResponse.json({ error: r.status === 401 || r.status === 403 ? "embedding disabled" : "not found" }, { status: 404 });
    const j = (await r.json()) as { title?: string; author_name?: string };
    return NextResponse.json({ title: j.title ?? "", author: j.author_name ?? "" }, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch {
    return NextResponse.json({ error: "lookup failed" }, { status: 502 });
  }
}
