// Das Log ist die Wahrheit: Eine Tabelle ist nichts als die Summe ihrer Einträge.
// Einträge werden nie geändert oder gelöscht, nur durch neue ergänzt.
import { isPflichtSolo } from "./doko.js";

const LATER = 8e15; // noch nicht hochgeladene Einträge stehen immer hinten
const key = (e) => (e.ts ? e.ts : LATER + e.at);
export const byTime = (a, b) => key(a) - key(b) || (a.id < b.id ? -1 : 1);

const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const num = (v) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1e6 ? Math.round(v * 100) / 100 : 0);
export const cleanAv = (v) => (typeof v === "string" && ((v.length <= 15000 && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(v)) || /^k:(n?[KDB][cshd]|z([1-9]|1[0-2]))$/.test(v)) ? v : null);
const ids = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === "string" && x.length <= 24))].slice(0, 24) : []);
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});

export function cleanCfg(c) {
  c = obj(c);
  return {
    count: c.count === "plus" ? "plus" : "pm",
    ansage: c.ansage === "doppelt" ? "doppelt" : "plus2",
    pflicht: Math.min(3, Math.max(0, Math.round(num(c.pflicht)))),
    per: c.per === "gesamt" ? "gesamt" : "abend",
    on: ids(c.on),
    mode: ["high", "low", "wins"].includes(c.mode) ? c.mode : "high",
  };
}

export function reduce(events) {
  const evs = [...events].sort(byTime);
  const st = {
    name: "", game: "doko", title: "Doppelkopf", cfg: cleanCfg({}), players: new Map(),
    sessions: [], games: [], log: evs, dead: new Map(), byId: new Map(), info: new Map(), byDev: new Map(), created: false,
  };
  const sessions = new Map();
  const pos = new Map();
  const games = new Map();
  // av: Profilbild, u: Profil (Person mit eigener App), zu dem dieser Platz gehört
  const upsert = (p, dev) => {
    const id = str(p?.id, 24), name = str(p?.name, 30), u = str(p?.u, 24);
    if (!id || !name) return;
    let q = st.players.get(id);
    if (!q) st.players.set(id, (q = { id, name, slot: st.players.size, av: null, u: null }));
    q.name = name;
    if ("av" in p) q.av = cleanAv(p.av);
    if (u) {
      for (const o of st.players.values()) if (o.u === u) o.u = null;
      q.u = u;
      if (dev) st.byDev.set(dev, id);
    }
  };

  evs.forEach((e, i) => {
    const p = obj(e.p);
    st.byId.set(e.id, e);
    if (e.t === "create" && !st.created) {
      st.created = true;
      st.game = p.game === "custom" ? "custom" : "doko";
      st.name = str(p.name, 40) || "Tabelle";
      st.title = st.game === "doko" ? "Doppelkopf" : str(p.title, 40) || "Eigenes Spiel";
      st.cfg = cleanCfg(p.cfg);
      if (Array.isArray(p.players)) p.players.slice(0, 24).forEach((x) => upsert(x, e.d));
    } else if (e.t === "player") {
      const o = st.players.get(str(p.id, 24));
      st.info.set(e.id, { old: o && { ...o } });
      upsert(p, e.d);
      // sit: setzt sich gleich an diesen Tisch. Eigener Eintrag je Person, damit sich zwei Leute nicht gegenseitig überschreiben.
      const s = sessions.get(p.sit), id = str(p.id, 24);
      if (s && st.players.has(id) && !s.lineup.includes(id)) s.lineup = [...s.lineup, id];
    } else if (e.t === "cfg") {
      st.info.set(e.id, { cfg: st.cfg, name: st.name });
      if (p.cfg) st.cfg = cleanCfg({ ...st.cfg, ...obj(p.cfg) });
      if (str(p.name, 40)) st.name = str(p.name, 40);
      Object.assign(st.info.get(e.id), { cfg2: st.cfg, name2: st.name });
    } else if (e.t === "session") {
      const s = { id: e.id, date: /^\d{4}-\d\d-\d\d$/.test(p.date) ? p.date : null, at: e.at, lineup: ids(p.lineup), games: [], bockLeft: 0 };
      sessions.set(e.id, s);
      st.sessions.push(s);
    } else if (e.t === "lineup") {
      const s = sessions.get(p.s);
      if (s) s.lineup = ids(p.lineup);
    } else if (e.t === "void") {
      if (games.has(p.ref)) st.dead.set(p.ref, e);
    } else if (e.t === "restore") {
      st.dead.delete(p.ref);
    } else if (e.t === "game") {
      const scores = new Map();
      for (const [id, v] of Object.entries(obj(p.scores)).slice(0, 24)) scores.set(id, num(v));
      games.set(e.id, { ...p, id: e.id, e, scores, win: ids(p.win), re: ids(p.re), active: ids(p.active), note: str(p.note, 120) });
      pos.set(e.id, i);
      if (p.replaces && games.has(p.replaces)) {
        // Haben zwei Leute gleichzeitig dasselbe Spiel korrigiert, gilt die spätere Korrektur.
        let r = p.replaces;
        while (st.dead.get(r)?.t === "game") r = st.dead.get(r).id;
        if (r !== e.id) st.dead.set(r, e);
        pos.set(e.id, pos.get(p.replaces));
      }
    }
  });

  st.games = [...games.values()].filter((g) => !st.dead.has(g.id)).sort((a, b) => pos.get(a.id) - pos.get(b.id) || byTime(a.e, b.e));
  for (const s of st.sessions) s.lineup = s.lineup.filter((id) => st.players.has(id));
  for (const g of st.games) {
    for (const id of [...g.scores.keys()]) if (!st.players.has(id)) g.scores.delete(id);
    const s = sessions.get(g.s) || st.sessions[0];
    g.sess = s;
    if (!s) continue;
    s.games.push(g);
    g.no = s.games.length;
    if (g.bock && s.bockLeft > 0) s.bockLeft--;
    s.bockLeft += (Array.isArray(g.trig) ? Math.min(5, g.trig.length) : 0) * (Math.min(8, num(g.tn)) || 4);
  }
  st.games = st.sessions.flatMap((s) => s.games);
  return st;
}

export const currentSession = (st) => st.sessions.at(-1) || null;

/** Wer in einem Spiel gewonnen hat. */
export function winners(g, st) {
  if (st.game === "doko") return g.active.filter((id) => g.re.includes(id) === (g.winner === "re"));
  return g.win;
}

export function standings(st, games = st.games, metric = "main") {
  const rows = new Map();
  const row = (id) => {
    if (!rows.has(id)) rows.set(id, { id, ...st.players.get(id), pts: 0, games: 0, wins: 0, soli: 0, soliWon: 0 });
    return rows.get(id);
  };
  for (const id of st.players.keys()) row(id);
  for (const g of games) {
    for (const [id, v] of g.scores) { const r = row(id); r.pts += v; r.games++; }
    const w = winners(g, st);
    for (const id of w) if (g.scores.has(id)) row(id).wins++;
    if (st.game === "doko" && g.kind === "solo" && g.re.length === 1 && g.scores.has(g.re[0])) {
      const r = row(g.re[0]); r.soli++; if (w.includes(r.id)) r.soliWon++;
    }
  }
  const low = st.game === "custom" && st.cfg.mode === "low";
  const main = st.game === "custom" && st.cfg.mode === "wins" ? "wins" : "pts";
  const m = metric === "main" ? main : metric;
  const list = [...rows.values()];
  for (const r of list) {
    r.pts = Math.round(r.pts * 100) / 100;
    r.avg = r.games ? r.pts / r.games : 0;
    r.val = m === "avg" ? r.avg : r[m];
  }
  const dir = low && m !== "wins" ? 1 : -1;
  list.sort((a, b) => (b.games > 0) - (a.games > 0) || dir * (a.val - b.val) || dir * (a.pts - b.pts) * (low && m === "wins" ? -1 : 1) || a.name.localeCompare(b.name, "de"));
  list.forEach((r, i) => { const q = list[i - 1]; r.rank = !r.games ? null : q && q.games && q.val === r.val ? q.rank : i + 1; });
  return list;
}

/** Wer muss noch wie viele Pflichtsoli spielen? */
export function pflichtOpen(st) {
  const s = currentSession(st);
  if (st.game !== "doko" || !st.cfg.pflicht || !s) return [];
  const all = st.cfg.per === "gesamt";
  const games = all ? st.games : s.games;
  const who = all ? [...st.players.keys()] : s.lineup;
  return who.map((id) => ({ id, left: Math.max(0, st.cfg.pflicht - games.filter((g) => isPflichtSolo(g) && g.re[0] === id).length) }));
}

/** Nächster Geber. Nach einem Pflichtsolo gibt dieselbe Person noch einmal. */
export function nextDealer(st, s = currentSession(st)) {
  if (!s || !s.lineup.length) return null;
  const last = s.games.at(-1);
  if (!last || !s.lineup.includes(last.dealer)) return s.lineup[0];
  if (st.cfg.pflicht && isPflichtSolo(last)) {
    const pool = st.cfg.per === "gesamt" ? st.games : s.games;
    const n = pool.filter((g) => isPflichtSolo(g) && g.re[0] === last.re[0]).length;
    if (n <= st.cfg.pflicht) return last.dealer;
  }
  return s.lineup[(s.lineup.indexOf(last.dealer) + 1) % s.lineup.length];
}

/** Punkteverlauf für das Diagramm: je Person die laufende Summe. */
export function series(st, games) {
  const wins = st.game === "custom" && st.cfg.mode === "wins";
  const sum = new Map(), out = new Map();
  for (const g of games) for (const id of g.scores.keys()) if (!out.has(id)) { out.set(id, [0]); sum.set(id, 0); }
  for (const g of games) {
    const w = winners(g, st);
    for (const [id, arr] of out) {
      if (g.scores.has(id)) sum.set(id, sum.get(id) + (wins ? +w.includes(id) : g.scores.get(id)));
      arr.push(Math.round(sum.get(id) * 100) / 100);
    }
  }
  return out;
}
