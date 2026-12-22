// Speichert jede Tabelle als Liste von Einträgen: sofort auf dem Handy, und sobald Netz da ist in Firebase.
// Die Datenbankregeln erlauben nur neue Einträge. Ändern und Löschen lehnt der Server ab.
const ALPHA = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // ohne I, L, O, U: gut abzulesen
const rnd = (n, a) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => a[b % 32]).join("");
export const newCode = () => rnd(12, ALPHA);
export const shortId = (n = 6) => rnd(n, ALPHA).toLowerCase();
let tick = 0;
const eventId = () => Date.now().toString(36).padStart(9, "0") + (tick++ % 1296).toString(36).padStart(2, "0") + shortId(8);
export const showCode = (c) => c.replace(/(.{4})(?=.)/g, "$1-");
export function parseCode(text) {
  let t = String(text || "").toUpperCase();
  const m = t.match(/#T-([0-9A-Z]{12})/);
  t = (m ? m[1] : t).replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  return /^[0-9A-HJKMNP-TV-Z]{12}$/.test(t) ? t : null;
}

const mem = new Map();
export const disk = {
  get(k, d) { try { const v = localStorage.getItem("dk." + k); return v == null ? (mem.has(k) ? mem.get(k) : d) : JSON.parse(v); } catch { return mem.has(k) ? mem.get(k) : d; } },
  set(k, v) { mem.set(k, v); try { localStorage.setItem("dk." + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { mem.delete(k); try { localStorage.removeItem("dk." + k); } catch { /* egal */ } },
};

function fromCloud(id, r) {
  if (!r || typeof r !== "object" || !/^[0-9a-z]{16,24}$/.test(id)) return null;
  let p; try { p = JSON.parse(r.p); } catch { p = null; }
  if (typeof r.ts !== "number" || typeof r.t !== "string") return null;
  return { id, t: r.t, ts: r.ts, at: typeof r.at === "number" ? r.at : r.ts, n: String(r.n ?? "?").slice(0, 30), d: String(r.d ?? "????").slice(0, 12), p };
}

export class Store {
  constructor({ dbUrl, me, onChange, onStatus }) {
    Object.assign(this, { dbUrl, me, onChange, onStatus });
    this.tables = new Map(); // code -> Map(id -> event)
    this.status = dbUrl ? "wait" : "local";
    this.pushing = new Set();
    if (dbUrl) {
      addEventListener("online", () => this.wake());
      addEventListener("offline", () => this.setStatus("offline"));
      document.addEventListener("visibilitychange", () => (document.hidden ? this.unwatch() : this.wake()));
      setInterval(() => { if (!document.hidden) this.flush(); }, 20000);
    }
  }
  setStatus(s) { if (s !== this.status) { this.status = s; this.onStatus?.(s); } }
  url(path) { const u = new URL(this.dbUrl); u.pathname = u.pathname.replace(/\/$/, "") + path; return u.href; }

  codes() { return disk.get("tables", []); }
  events(code) {
    if (!this.tables.has(code)) this.tables.set(code, new Map(disk.get("t." + code, []).map((e) => [e.id, e])));
    return this.tables.get(code);
  }
  save(code) { this.full = !disk.set("t." + code, [...this.events(code).values()]); }
  remember(code) { const c = this.codes(); if (!c.includes(code)) disk.set("tables", [code, ...c]); }
  forget(code) { disk.set("tables", this.codes().filter((c) => c !== code)); disk.del("t." + code); this.tables.delete(code); if (this.watching === code) { this.watching = null; this.unwatch(); } }

  /** Neuer Eintrag. Erscheint sofort, wird im Hintergrund hochgeladen. */
  add(code, t, p) {
    const me = this.me();
    const e = { id: eventId(), t, ts: null, at: Date.now(), n: me.name, d: me.dev, p };
    this.events(code).set(e.id, e);
    this.save(code);
    this.flush(code);
    return e;
  }
  /** Legt einen Eintrag nur auf dem Server ab, ohne ihn hier zu speichern (Briefkasten für Vorschläge). */
  async post(code, t, p) {
    const me = this.me(), res = await fetch(this.url(`/tables/${code}/log/${eventId()}.json`), { method: "PUT", body: JSON.stringify({ t, at: Date.now(), n: me.name || "Jemand", d: me.dev, p: JSON.stringify(p), ts: { ".sv": "timestamp" } }) });
    if (!res.ok) throw new Error("HTTP " + res.status);
  }
  pending(code) { return [...this.events(code).values()].filter((e) => !e.ts && !e.bad); }

  merge(code, map) {
    const evs = this.events(code), fresh = [];
    for (const [id, raw] of Object.entries(map || {})) {
      const e = fromCloud(id, raw);
      if (!e) continue;
      const old = evs.get(id);
      if (old?.ts === e.ts) continue;
      evs.set(id, e);
      if (!old) fresh.push(e);
    }
    this.save(code);
    this.onChange?.(code, fresh);
  }

  async flush(only) {
    if (!this.dbUrl) return;
    for (const code of only ? [only] : this.codes()) {
      if (this.pushing.has(code)) continue;
      this.pushing.add(code);
      try {
        let e; // nacheinander, damit die Reihenfolge stimmt
        while ((e = this.pending(code).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))[0])) {
          const path = this.url(`/tables/${code}/log/${e.id}.json`);
          const res = await fetch(path, { method: "PUT", body: JSON.stringify({ t: e.t, at: e.at, n: e.n, d: e.d, p: JSON.stringify(e.p), ts: { ".sv": "timestamp" } }) });
          if (res.ok) this.merge(code, { [e.id]: await res.json() });
          else if (res.status === 401 || res.status === 400) {
            // Entweder ist der Eintrag schon angekommen (Antwort ging verloren) oder der Server lehnt ihn ab.
            const there = await fetch(path).then((r) => (r.ok ? r.json() : null));
            if (there) this.merge(code, { [e.id]: there });
            else { e.bad = true; this.save(code); this.onChange?.(code, []); }
          } else throw new Error("HTTP " + res.status);
        }
        this.setStatus("ok");
      } catch { this.setStatus("offline"); }
      this.pushing.delete(code);
    }
  }

  /** Holt eine Tabelle einmal ab. false = gibt es nicht, null = kein Netz. */
  async fetch(code) {
    if (!this.dbUrl) return null;
    try {
      const res = await fetch(this.url(`/tables/${code}/log.json`));
      if (!res.ok) throw new Error("HTTP " + res.status);
      const map = await res.json();
      this.setStatus("ok");
      if (!map) return false;
      this.merge(code, map);
      return true;
    } catch { this.setStatus("offline"); return null; }
  }

  /** Hält eine Tabelle live aktuell, solange sie offen ist. */
  watch(code) {
    this.watching = code;
    this.unwatch();
    if (!this.dbUrl || !code || document.hidden) return;
    const es = (this.es = new EventSource(this.url(`/tables/${code}/log.json`)));
    const take = (ev) => {
      const m = JSON.parse(ev.data);
      this.setStatus("ok");
      if (!m) return;
      if (m.path === "/") this.merge(code, m.data);
      else { const id = m.path.slice(1); if (!id.includes("/")) this.merge(code, { [id]: m.data }); }
    };
    es.addEventListener("put", take);
    es.addEventListener("patch", take);
    es.onerror = () => { this.setStatus("offline"); if (es.readyState === 2) { clearTimeout(this.retry); this.retry = setTimeout(() => this.es === es && this.watch(code), 5000); } };
  }
  unwatch() { clearTimeout(this.retry); this.es?.close(); this.es = null; }
  wake() { if (this.watching) this.watch(this.watching); this.flush(); }
}
