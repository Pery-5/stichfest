// Holt neue Spielvorschläge aus Firebase und schickt sie an ntfy. Läuft auf GitHub (.github/workflows/vorschlaege.yml).
// Nötig, weil ntfy.sh nichts annimmt, was direkt von einer Webseite kommt: https://docs.ntfy.sh/publish/#publishing-from-a-website
import { CONFIG } from "../config.js";
const DB = process.env.DB_URL || CONFIG.dbUrl, NTFY = process.env.NTFY_URL || CONFIG.ntfyServer;
const MAX = 5; // höchstens so viele je Durchlauf, damit niemand den Kanal fluten kann. Der Rest kommt beim nächsten Mal.
const url = (path, query = {}) => { const u = new URL(DB); u.pathname = u.pathname.replace(/\/$/, "") + `/tables/${CONFIG.wishCode}/log${path}.json`; for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v); return u; };
const call = async (u, opt) => { const r = await fetch(u, { ...opt, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${new URL(u).host}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`); return r.json(); };
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

const all = (await call(url("", { orderBy: '"$key"', limitToLast: 300 }))) || {};
// Zu jedem verschickten Vorschlag liegt daneben ein Vermerk mit derselben Kennung und einem „z“ am Ende.
const neu = Object.entries(all).filter(([id, e]) => e.t === "wish" && id.length < 24 && !all[id + "z"] && e.ts > Date.now() - 7 * 864e5).sort((a, b) => a[1].ts - b[1].ts);
for (const [id, e] of neu.slice(0, MAX)) {
  let p = {}; try { p = JSON.parse(e.p) || {}; } catch { /* leer lassen */ }
  const game = text(p.game, 60);
  if (game) await call(NTFY, { method: "POST", body: JSON.stringify({ topic: CONFIG.ntfyTopic, title: `Spielvorschlag: ${game}`, message: `${text(p.text, 600) || "Ohne weitere Wünsche"}\n\nVon ${text(e.n, 30) || "jemandem"}`, tags: ["game_die"] }) });
  await call(url("/" + id + "z"), { method: "PUT", body: JSON.stringify({ t: "sent", at: Date.now(), n: "Postbote", d: "POST", p: "{}", ts: { ".sv": "timestamp" } }) });
}
console.log(`${Math.min(neu.length, MAX)} verschickt, ${Math.max(0, neu.length - MAX)} warten noch`);
