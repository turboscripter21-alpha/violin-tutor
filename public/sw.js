/* Violin Tutor service worker: installable PWA + offline practice.
 * - Precache the app shell, violin samples, bow model and built-in scores.
 * - Cache-first for static assets (/_next/static, samples, models, songs, icons).
 * - Network-first for pages, falling back to the cached copy when offline.
 * API routes are never cached. */
const VERSION = "vt-v6-2";
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;
const SAMPLES = ["G3", "A3", "C4", "E4", "G4", "A4", "C5", "E5", "G5", "A5", "C6", "E6", "G6", "A6", "C7"].map((n) => `/samples/violin/${n}.mp3`);
const PRECACHE = ["/", "/learn", "/tuner", "/import", "/progress", "/settings", "/credits", "/offline", "/offline.html", "/models/bow.glb", "/songs/twinkle.musicxml", "/songs/ode-to-joy.mid", "/songs/sarali-varisai.musicxml", "/icons/icon-192.png", ...SAMPLES];

self.addEventListener("install", (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(STATIC);
      await Promise.all(PRECACHE.map((u) => c.add(u).catch(() => {})));
      self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (!k.startsWith(VERSION)) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

const isStatic = (url) => url.pathname.startsWith("/_next/static/") || /^\/(samples|models|songs|icons)\//.test(url.pathname) || /\.(woff2?|png|svg|ico|glb|mp3|json|bin)$/.test(url.pathname);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (isStatic(url)) {
    e.respondWith(
      (async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok && res.status === 200) (await caches.open(STATIC)).put(req, res.clone());
        return res;
      })(),
    );
    return;
  }
  if (req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html") || url.searchParams.has("_rsc")) {
    e.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          if (res.ok) (await caches.open(PAGES)).put(req, res.clone());
          return res;
        } catch {
          const hit = (await caches.match(req, { ignoreSearch: req.mode === "navigate" })) || (await caches.match(url.pathname));
          if (hit) return hit;
          if (req.mode === "navigate") return (await caches.match("/offline.html")) || Response.error();
          return Response.error();
        }
      })(),
    );
  }
});
