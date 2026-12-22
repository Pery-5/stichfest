// Macht die App offline nutzbar: erst das Netz (kurz), sonst die gespeicherte Fassung.
const CACHE = "stichfest-8";
const KARTEN = ["c", "s", "h", "d"].flatMap((f) => ["A", "K", "D", "B", "10", "9"].map((w) => `blatt/${w}${f}.webp`).concat(["K", "D", "B"].flatMap((w) => ["", "n"].map((v) => `koepfe/${v}${w}${f}.webp`)))).concat(Array.from({ length: 12 }, (_, i) => `koepfe/z${i + 1}.webp`));
const FILES = ["./", "index.html", "style.css", "welten.css", "config.js", "manifest.webmanifest", ...["app", "art", "chart", "doko", "motion", "qrcode", "rueckblick", "rules", "state", "sync", "welt"].map((n) => `js/${n}.js`),
  ...["grenze-gotisch-700", "vollkorn-900", "federo-400", "almendra-700", "stardos-stencil-700"].map((n) => `fonts/${n}.woff2`), ...[400, 500, 700, 800, 900].map((w) => `fonts/alegreya-sans-${w}.woff2`), "icons/icon-180.png", "icons/icon-192.png", "blatt/back.webp", "blatt/filz.png", ...["azulejo", "erz", "fliese1", "fliese2", "fliese3", "gradnetz", "lehm", "orden", "sechseck", "weizen", "wellen"].map((n) => `welten/${n}.svg`), ...KARTEN];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && /^(stichfest|doko)-\d/.test(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(e.request, { cache: "no-cache" }).then((r) => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    net.catch(() => {});
    try { return await Promise.race([net, new Promise((_, no) => setTimeout(no, 3000))]); }
    catch { return (await cache.match(e.request, { ignoreSearch: true })) || net; }
  })());
});
