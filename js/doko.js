// Punkterechner für Doppelkopf. Keine Oberfläche, nur Regeln.

export const KINDS = [
  { id: "normal", name: "Normal" },
  { id: "hochzeit", name: "Hochzeit" },
  { id: "armut", name: "Armut" },
  { id: "solo", name: "Solo" },
];
export const SOLI = [
  { id: "damen", name: "Damensolo" },
  { id: "buben", name: "Bubensolo" },
  { id: "fleischlos", name: "Fleischlos" },
  { id: "farbe", name: "Farbsolo" },
  { id: "anderes", name: "Anderes Solo" },
  { id: "still", name: "Stilles Solo", frei: false }, // zählt nicht als Pflichtsolo
];
export const LOW = ["90 oder mehr", "unter 90", "unter 60", "unter 30", "keinen Stich"];
export const ABSAGE = ["keine 90", "keine 60", "keine 30", "schwarz"];
export const SPECIALS = [
  { id: "fuchs", name: "Fuchs gefangen", max: 2 },
  { id: "doko", name: "Doppelkopf", max: 5 },
  { id: "karlchen", name: "Karlchen", max: 1 },
  { id: "karlfang", name: "Karlchen gefangen", max: 2 },
  { id: "fuchsend", name: "Fuchs am End", max: 1 },
  { id: "klabauter", name: "Klabautermann", max: 2 },
];
export const TRIGGERS = [
  { id: "herz", name: "Herz ging durch" },
  { id: "patt", name: "Genau 120 zu 120" },
  { id: "bsolo", name: "Solo verloren" },
  { id: "bansage", name: "Ansage verloren" },
  { id: "bnull", name: "Spiel mit 0 Punkten" },
];

export const PRESETS = {
  familie: {
    name: "Wohnzimmer", hint: "Mit Schweinchen, Armut und Bockrunden",
    cfg: { count: "pm", ansage: "plus2", pflicht: 1, per: "abend",
      on: ["alten", "fuchs", "doko", "karlchen", "neunen", "schweine", "armut", "herz", "patt", "bsolo", "dulle2"] },
  },
  turnier: {
    name: "Turnier", hint: "Streng, ohne Hausregeln",
    cfg: { count: "pm", ansage: "plus2", pflicht: 1, per: "abend",
      on: ["alten", "fuchs", "doko", "karlchen", "neunen"] },
  },
  schlicht: {
    name: "Ganz einfach", hint: "Nur Pluspunkte, kein Pflichtsolo",
    cfg: { count: "plus", ansage: "plus2", pflicht: 0, per: "abend", on: ["alten", "fuchs", "doko", "neunen"] },
  },
};

export const isSolo = (g) => g.kind === "solo";
export const isPflichtSolo = (g) => isSolo(g) && g.solo !== "still";

/** Rechnet ein Spiel aus. Liefert die Einzelposten, den Spielwert und die Punkte je Person. */
export function score(g, cfg) {
  const on = new Set(cfg.on || []);
  const solo = isSolo(g);
  const items = [];
  const add = (label, pts) => pts && items.push({ label, pts });
  let factor = 1;

  if (g.direct) {
    add("Selbst eingetragen", g.value || 0);
  } else {
    add("Gewonnen", 1);
    if (g.low) add(g.low === 4 ? "Schwarz gespielt" : "Verlierer " + LOW[g.low], g.low);
    if (!solo && g.winner === "kontra" && on.has("alten")) add("Gegen die Alten", 1);
    for (const side of ["re", "kontra"]) {
      const lvl = g.ansage?.[side] || 0;
      const name = side === "re" ? "Re" : "Kontra";
      if (!lvl) continue;
      if (cfg.ansage === "doppelt") factor *= 2;
      else add(name + " angesagt", 2);
      add(`${name} sagt ${ABSAGE[lvl - 2]} ab`, lvl - 1);
    }
    if (!solo) {
      for (const s of SPECIALS) {
        if (!on.has(s.id)) continue;
        const c = g.sp?.[s.id] || {};
        const win = c[g.winner] || 0;
        const lose = c[g.winner === "re" ? "kontra" : "re"] || 0;
        add(s.name + (win > 1 ? ` × ${win}` : ""), win);
        add(s.name + " der Verlierer" + (lose > 1 ? ` × ${lose}` : ""), -lose);
      }
    }
    add("Extrapunkte", g.extra || 0);
  }
  let value = items.reduce((s, i) => s + i.pts, 0) * factor;
  const mult = [];
  if (factor > 1) mult.push({ label: "Ansagen verdoppeln", x: factor });
  if (g.bock) { value *= 2; mult.push({ label: "Bockrunde", x: 2 }); }

  const re = new Set(g.re);
  const scores = {};
  for (const id of g.active) {
    const mine = re.has(id) ? "re" : "kontra";
    const weight = solo && mine === "re" ? 3 : 1;
    let pts = (mine === g.winner ? 1 : -1) * value * weight;
    if (cfg.count === "plus") pts = Math.max(0, pts);
    scores[id] = pts || 0; // macht aus -0 eine 0
  }
  return { items, mult, value, scores };
}

/** Bock-Auslöser, die sich aus den Eingaben von selbst ergeben. */
export function autoTriggers(g, value, cfg) {
  const on = new Set(cfg.on || []);
  const out = [];
  const loser = g.winner === "re" ? "kontra" : "re";
  if (on.has("bsolo") && isSolo(g) && g.winner === "kontra") out.push("bsolo");
  if (on.has("bansage") && !g.direct && (g.ansage?.[loser] || 0) > 0) out.push("bansage");
  if (on.has("bnull") && value === 0) out.push("bnull");
  return out;
}

/** Sagt, was in der Eingabe noch fehlt (oder null, wenn alles da ist). */
export function missing(g) {
  if (g.active.length !== 4) return "Wählt genau vier Leute aus, die mitgespielt haben.";
  if (isSolo(g) && !g.solo) return "Welches Solo war es?";
  if (isSolo(g) ? g.re.length !== 1 : g.re.length !== 2)
    return isSolo(g) ? "Wer hat das Solo gespielt?" : "Tippt die zwei Leute an, die Re waren.";
  if (!g.winner) return "Wer hat gewonnen?";
  return null;
}

/** Die vier, die bei diesem Geber normalerweise spielen: die nächsten vier nach dem Geber. */
export function defaultActive(lineup, dealer) {
  if (lineup.length <= 4) return [...lineup];
  const i = Math.max(0, lineup.indexOf(dealer));
  const four = new Set([1, 2, 3, 4].map((k) => lineup[(i + k) % lineup.length]));
  return lineup.filter((id) => four.has(id));
}
