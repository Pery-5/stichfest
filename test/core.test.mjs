import { test } from "node:test";
import assert from "node:assert/strict";
import { score, autoTriggers, missing, defaultActive, PRESETS } from "../js/doko.js";
import { reduce, standings, pflichtOpen, nextDealer, currentSession, series } from "../js/state.js";
import { highlights } from "../js/rueckblick.js";

const cfg = PRESETS.turnier.cfg;
const base = { kind: "normal", re: ["a", "b"], active: ["a", "b", "c", "d"], winner: "re", low: 0, ansage: { re: 0, kontra: 0 }, sp: {}, extra: 0 };
const sum = (o) => Object.values(o).reduce((x, y) => x + y, 0);

test("einfaches gewonnenes Spiel zählt 1", () => {
  assert.deepEqual(score(base, cfg).scores, { a: 1, b: 1, c: -1, d: -1 });
});
test("Kontra gewinnt gegen die Alten: 2", () => {
  assert.equal(score({ ...base, winner: "kontra" }, cfg).value, 2);
  assert.equal(score({ ...base, winner: "kontra" }, { ...cfg, on: [] }).value, 1);
});
test("Re, keine 90 abgesagt, unter 60 gespielt, ein Fuchs: 1+2+2+1+1 = 7", () => {
  const r = score({ ...base, low: 2, ansage: { re: 2, kontra: 0 }, sp: { fuchs: { re: 1 } } }, cfg);
  assert.equal(r.value, 7);
  assert.equal(r.items.reduce((s, i) => s + i.pts, 0), 7);
});
test("Re und Kontra zusammen geben +4", () => {
  assert.equal(score({ ...base, ansage: { re: 1, kontra: 1 } }, cfg).value, 5);
});
test("Sonderpunkte der Verlierer werden abgezogen, Ergebnis darf kippen", () => {
  const g = { ...base, sp: { fuchs: { kontra: 2 } } };
  assert.equal(score(g, cfg).scores.a, -1);
  assert.deepEqual(score(g, { ...cfg, count: "plus" }).scores, { a: 0, b: 0, c: 1, d: 1 });
});
test("ausgeschaltete Sonderpunkte zählen nicht", () => {
  assert.equal(score({ ...base, sp: { klabauter: { re: 2 } } }, cfg).value, 1);
});
test("Solo zählt dreifach, ohne Sonderpunkte und ohne 'gegen die Alten'", () => {
  const g = { ...base, kind: "solo", solo: "damen", re: ["a"], sp: { fuchs: { re: 1 } } };
  assert.deepEqual(score(g, cfg).scores, { a: 3, b: -1, c: -1, d: -1 });
  assert.deepEqual(score({ ...g, winner: "kontra" }, cfg).scores, { a: -3, b: 1, c: 1, d: 1 });
});
test("Plus-Minus geht immer auf null auf", () => {
  for (const kind of ["normal", "solo"]) for (const winner of ["re", "kontra"]) for (let low = 0; low < 5; low++) for (const bock of [false, true]) {
    const g = { ...base, kind, solo: "buben", re: kind === "solo" ? ["c"] : ["a", "d"], winner, low, bock, ansage: { re: low, kontra: 1 } };
    assert.equal(sum(score(g, cfg).scores), 0);
  }
});
test("Bock verdoppelt, Ansagen können verdoppeln", () => {
  assert.equal(score({ ...base, bock: true }, cfg).value, 2);
  assert.equal(score({ ...base, low: 1, ansage: { re: 1, kontra: 1 } }, { ...cfg, ansage: "doppelt" }).value, 8);
});
test("Selbst eingetragener Wert", () => {
  assert.deepEqual(score({ ...base, direct: true, value: 6 }, cfg).scores, { a: 6, b: 6, c: -6, d: -6 });
});
test("Bock-Auslöser", () => {
  const on = { ...cfg, on: ["bsolo", "bansage", "bnull"] };
  assert.deepEqual(autoTriggers({ ...base, kind: "solo", re: ["a"], winner: "kontra", ansage: { re: 1 } }, 5, on), ["bsolo", "bansage"]);
  assert.deepEqual(autoTriggers(base, 0, on), ["bnull"]);
  assert.deepEqual(autoTriggers(base, 0, cfg), []);
});
test("fehlende Angaben und wer aussetzt", () => {
  assert.ok(missing({ ...base, re: ["a"] }));
  assert.ok(missing({ ...base, winner: null }));
  assert.equal(missing(base), null);
  assert.deepEqual(defaultActive(["a", "b", "c", "d", "e"], "b"), ["a", "c", "d", "e"]);
  assert.deepEqual(defaultActive(["a", "b", "c", "d"], "b"), ["a", "b", "c", "d"]);
});

// ---------- Log ----------
let n = 0;
const ev = (t, p, x = {}) => ({ id: "e" + String(++n).padStart(4, "0"), t, p, ts: 1000 + n, at: 1000 + n, n: "Anna", d: "AAAA", ...x });
const P = (s) => [...s].map((id) => ({ id, name: id.toUpperCase() }));
const setup = (c = cfg, lineup = "abcd") => {
  const s = ev("session", { date: "2026-12-22", lineup: [...lineup] });
  return [ev("create", { game: "doko", name: "Familie", cfg: c, players: P("abcd") }), s, s.id];
};
const game = (s, over = {}, x) => { const g = { ...base, s, dealer: "a", tn: 4, ...over }; return ev("game", { ...g, scores: score(g, cfg).scores }, x); };

test("E kommt am zweiten Abend dazu und steht in derselben Tabelle wie D", () => {
  const [c, s1, id1] = setup();
  const e = ev("player", { id: "e", name: "E" });
  const s2 = ev("session", { date: "2026-12-29", lineup: ["a", "b", "c", "e"] });
  const st = reduce([c, s1, game(id1), e, s2, game(s2.id, { active: ["a", "b", "c", "e"] })]);
  const rows = Object.fromEntries(standings(st).map((r) => [r.id, r]));
  assert.equal(rows.a.pts, 2); assert.equal(rows.d.pts, -1); assert.equal(rows.d.games, 1); assert.equal(rows.e.pts, -1);
  assert.equal(st.sessions[1].games.length, 1);
});
test("Pflichtsolo: offen, erledigt, stilles Solo zählt nicht, neuer Abend beginnt von vorn", () => {
  const [c, s, id] = setup();
  const solo = game(id, { kind: "solo", solo: "damen", re: ["b"] });
  const still = game(id, { kind: "solo", solo: "still", re: ["c"] });
  const left = (evs) => pflichtOpen(reduce(evs)).filter((x) => x.left).map((x) => x.id).join("");
  assert.equal(left([c, s]), "abcd");
  assert.equal(left([c, s, solo, still]), "acd");
  assert.equal(left([c, s, solo, ev("session", { lineup: ["a", "b", "c", "d"] })]), "abcd");
});
test("Geber wandert, nach dem Pflichtsolo gibt dieselbe Person noch einmal", () => {
  const [c, s, id] = setup();
  assert.equal(nextDealer(reduce([c, s])), "a");
  assert.equal(nextDealer(reduce([c, s, game(id)])), "b");
  const solo = (d) => game(id, { kind: "solo", solo: "buben", re: ["c"], dealer: d });
  assert.equal(nextDealer(reduce([c, s, solo("b")])), "b");
  assert.equal(nextDealer(reduce([c, s, solo("b"), solo("b")])), "c");
});
test("Rückgängig und Wiederherstellen; das Log behält alles", () => {
  const [c, s, id] = setup();
  const g = game(id), v = ev("void", { ref: g.id }), v2 = ev("void", { ref: g.id }), r = ev("restore", { ref: g.id });
  assert.equal(reduce([c, s, g, v]).games.length, 0);
  assert.equal(reduce([c, s, g, v]).log.length, 4);
  assert.equal(reduce([c, s, g, v, v2, r]).games.length, 1);
});
test("Korrektur ersetzt an derselben Stelle; zwei gleichzeitige Korrekturen verdoppeln nichts", () => {
  const [c, s, id] = setup();
  const g1 = game(id), g2 = game(id);
  const k1 = game(id, { low: 1, replaces: g1.id }), k2 = game(id, { low: 2, replaces: g1.id });
  const st = reduce([c, s, g1, g2, k1, k2]);
  assert.deepEqual(st.games.map((g) => g.id), [k2.id, g2.id]);
});
test("Bockrunde: vier Spiele, wird abgebaut und hängt sich hinten an", () => {
  const [c, s, id] = setup();
  const t = game(id, { trig: ["herz"] });
  assert.equal(currentSession(reduce([c, s, t])).bockLeft, 4);
  assert.equal(currentSession(reduce([c, s, t, game(id, { bock: true })])).bockLeft, 3);
  assert.equal(currentSession(reduce([c, s, t, game(id, { bock: true, trig: ["patt"] })])).bockLeft, 7);
});
test("Reihenfolge der Ankunft ist egal, Unhochgeladenes steht hinten", () => {
  const [c, s, id] = setup();
  const a = game(id), b = game(id, {}, { ts: null, at: 1 });
  assert.deepEqual(reduce([b, a, s, c]).games.map((g) => g.id), [a.id, b.id]);
});
test("kaputte oder böswillige Einträge legen nichts lahm", () => {
  const [c, s, id] = setup();
  const junk = [ev("game", { s: id, scores: { __proto__: 5, constructor: 9, a: "NaN", b: Infinity } }), ev("game", null), ev("xyz", 3),
    ev("lineup", { s: id, lineup: ["zzz", "a", "b", "c", "d"] }), ev("player", { id: 5 }), ev("void", {}), ev("create", { name: "Gekapert", players: [] })];
  const st = reduce([c, s, ...junk]);
  assert.equal(st.name, "Familie");
  assert.equal(standings(st).find((r) => r.id === "a").pts, 0);
  assert.deepEqual(currentSession(st).lineup, ["a", "b", "c", "d"]);
  assert.equal(standings(st).length, 4);
});
test("Eigene Spiele: hoch, niedrig, Siege; gleiche Werte teilen den Platz", () => {
  const mk = (mode) => {
    const s = ev("session", { lineup: ["a", "b", "c"] });
    const r = (scores, win) => ev("game", { s: s.id, scores, win });
    return reduce([ev("create", { game: "custom", name: "x", title: "Catan", cfg: { mode }, players: P("abcd") }), s,
      r({ a: 10, b: 7, c: 5 }, ["a"]), r({ a: 4, b: 10, c: 9 }, ["b"]), r({ a: 3, b: 0, c: 10 }, ["c"])]);
  };
  assert.deepEqual(standings(mk("high")).map((r) => r.id), ["c", "a", "b", "d"]);
  assert.deepEqual(standings(mk("low")).map((r) => r.id), ["a", "b", "c", "d"]);
  const w = standings(mk("wins"));
  assert.deepEqual(w.map((r) => [r.id, r.rank]), [["c", 1], ["a", 1], ["b", 1], ["d", null]]);
  assert.deepEqual(series(mk("high"), mk("high").games).get("a"), [0, 10, 14, 17]);
});
test("Profil: Bild und Name wandern mit, fremder Unsinn im Bild wird verworfen, ein Profil hat nur einen Platz", () => {
  const [c, s] = setup();
  const jpg = "data:image/jpeg;base64,AAAA";
  const a = ev("player", { id: "a", name: "Annika", av: jpg, u: "u1" }), b = ev("player", { id: "b", name: "B", av: 'data:image/svg+xml,<svg onload="x">', u: "u1" });
  const st1 = reduce([c, s, a]);
  assert.deepEqual([st1.players.get("a").name, st1.players.get("a").av, st1.players.get("a").u, st1.byDev.get("AAAA")], ["Annika", jpg, "u1", "a"]);
  const st2 = reduce([c, s, a, b, ev("player", { id: "a", name: "Anna" })]);
  assert.deepEqual([st2.players.get("a").u, st2.players.get("b").u, st2.players.get("b").av], [null, "u1", null]);
  assert.equal(st2.players.get("a").av, jpg);
  assert.equal(reduce([c, s, ev("player", { id: "c", name: "C", av: "k:Dc" })]).players.get("c").av, "k:Dc");
});
test("Rückblick Doppelkopf: bestes Spiel, Serie, Traumpaar, Solo, Aufholjagd, Trostpreis", () => {
  const s = ev("session", { lineup: ["a", "b", "c", "d"] });
  const g = (re, winner, v, x = {}) => { const act = ["a", "b", "c", "d"], solo = re.length === 1; return ev("game", { s: s.id, active: act, re, winner, kind: solo ? "solo" : "normal", scores: Object.fromEntries(act.map((id) => [id, (re.includes(id) === (winner === "re") ? 1 : -1) * v * (solo && re.includes(id) ? 3 : 1)])), ...x }); };
  const mk = (l) => reduce([ev("create", { name: "x", players: P("abcd") }), s, ...l]);
  const st = mk([g(["a", "b"], "re", 4), g(["c", "d"], "kontra", 2), g(["a", "b"], "re", 1), g(["c"], "re", 5, { solo: "damen" })]);
  const h = Object.fromEntries(highlights(st, st.games).map((x) => [x.k, x]));
  assert.deepEqual([h.best.ids, h.best.v, h.best.g.no], [["c"], 15, 4]);
  assert.deepEqual([h.serie.ids, h.serie.n], [["a", "b"], 3]);
  assert.deepEqual([h.paar.ids, h.paar.n], [["a", "b"], 3]);
  assert.deepEqual([h.solo.ids, h.solo.n], [["c"], 1]);
  assert.deepEqual([h.jagd.ids, h.jagd.von, h.jagd.auf], [["c"], -7, 8]);
  assert.deepEqual([h.trost.ids, h.trost.n], [["d"], 4]);
  assert.deepEqual(highlights(mk([]), []), []);
});
test("Rückblick andere Spiele: beste und knappste Partie, reine Siege ohne Punkte, wenig ist gut", () => {
  const s = ev("session", { lineup: ["a", "b", "c"] });
  const mk = (mode, l) => { const st = reduce([ev("create", { game: "custom", name: "x", title: "T", cfg: { mode }, players: P("abc") }), s, ...l.map(([sc, win]) => ev("game", { s: s.id, scores: { a: sc[0], b: sc[1], c: sc[2] }, win }))]); return Object.fromEntries(highlights(st, st.games).map((x) => [x.k, x])); };
  const h = mk("high", [[[50, 48, 10], ["a"]], [[20, 70, 30], ["b"]], [[5, 60, 9], ["b"]]]);
  assert.deepEqual([h.best.ids, h.best.v], [["b"], 70]);
  assert.deepEqual([h.knapp.ids, h.knapp.n, h.knapp.vor], [["a"], 2, ["b"]]);
  assert.deepEqual([h.serie.ids, h.serie.n], [["b"], 2]);
  const w = mk("wins", [[[0, 0, 0], ["a"]], [[0, 0, 0], ["b"]]]);
  assert.deepEqual(Object.keys(w), []);
  const l = mk("low", [[[50, 48, 10], ["c"]], [[20, 70, 30], ["a"]]]);
  assert.deepEqual([l.best.ids, l.best.v, l.knapp.ids, l.knapp.n], [["c"], 10, ["a"], 10]);
});

test("Wer beitritt, setzt sich selbst an den Tisch, auch wenn zwei gleichzeitig kommen", () => {
  const c = ev("create", { game: "doko", cfg, players: [{ id: "a", name: "Anna", u: "ua" }] }), s = ev("session", { lineup: ["a"] });
  const b = ev("player", { id: "b", name: "Papa", u: "ub", sit: s.id }), d = ev("player", { id: "d", name: "Mama", u: "ud", sit: s.id });
  assert.deepEqual(currentSession(reduce([c, s, b, d])).lineup, ["a", "b", "d"]);
  // noch mal gesetzt oder an einen Tisch, den es nicht gibt: ändert nichts
  assert.deepEqual(currentSession(reduce([c, s, b, ev("player", { id: "b", name: "Papa", sit: s.id }), ev("player", { id: "x", name: "X", sit: "weg" }), ev("player", { id: "y", sit: s.id })])).lineup, ["a", "b"]);
});
