export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const icon = (id, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#${id}"/></svg>`;
export const card = ([r, s], cls = "") => `<img class="card ${cls}" src="blatt/${r}${s}.webp" alt="" width="360" height="502">`;
export const colorOf = (p) => (p && p.slot < 8 ? `var(--p${p.slot + 1})` : "var(--soft)");
const FARBE = { c: "Kreuz", s: "Pik", h: "Herz", d: "Karo" }, BILD = { B: "Bube", D: "Dame", K: "König" };
const blatt = (pre) => ["B", "D", "K"].flatMap((r) => ["c", "s", "h", "d"].map((s) => [pre + r + s, `${FARBE[s]}-${BILD[r]}`]));
/** Profilbilder zum Aussuchen: [Kennung, Beschreibung]. Die Kennung steht in den Einträgen, also nie umbenennen. */
export const HEADS = [
  ["Zum Lachen", ["Bube mit Sonnenbrille", "Dame mit Schnurrbart", "Joker", "Bube mit Clownsnase", "Dame mit Herzbrille", "Bube streckt die Zunge raus", "König mit Augenklappe", "Dame mit Kaugummi", "König mit Monokel", "Bube ganz nah", "König mit Sternenbrille", "Bube mit Lügennase"].map((t, i) => ["z" + (i + 1), t])],
  ["Altes Blatt", blatt("")],
  ["Neues Blatt", blatt("n")],
];

/** Profilbild: Foto, Kartenkopf oder Anfangsbuchstabe, immer mit Ring in der Farbe der Person. */
export function ava(p, cls = "") {
  const av = p?.av, name = p?.name || "?";
  const inner = av?.startsWith("k:") ? `<img class="hd" src="koepfe/${esc(av.slice(2))}.webp" alt="">` : av ? `<img src="${esc(av)}" alt="">` : `<b>${esc([...name][0].toUpperCase())}</b>`;
  return `<span class="av ${av ? "" : "let"} ${cls}" style="--c:${p?.slot == null ? "var(--red)" : colorOf(p)}" aria-hidden="true">${inner}</span>`;
}

export const fan = (cards, cls = "") => `<div class="fan ${cls}" aria-hidden="true">${cards.map((c, i) => `<span style="--i:${i};--k:${i - (cards.length - 1) / 2}">${card(c)}</span>`).join("")}</div>`;

// ---------- Titelbilder der Spiele, gezeichnet ----------
const hex = (x, y, r) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i + Math.PI / 6; return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`; }).join(" ");
const LAND = { w: "#2f7d3b", f: "#f2c230", b: "#c65a2c", s: "#9ccc52", o: "#8b93a1", d: "#e9d29a" };
const DECO = {
  w: '<path d="M-20 12l9-22 9 22zM2 14l8-20 8 20zM-8-6l7-17 7 17z" fill="#1d5a29"/>',
  f: '<path d="M-22-8q11-7 22 0t22 0M-22 4q11-7 22 0t22 0M-18-20q9-6 18 0t18 0" stroke="#c9930f" stroke-width="4" fill="none" stroke-linecap="round"/>',
  b: '<path d="M-20-14h18v9h-18zM2-14h18v9H2zM-10-2H8v9h-18z" fill="#97401c"/>',
  s: '<g fill="#fff"><ellipse cx="-9" cy="-9" rx="10" ry="7"/><ellipse cx="12" cy="-1" rx="10" ry="7"/></g><g fill="#33402a"><circle cx="-19" cy="-10" r="4"/><circle cx="2" cy="-2" r="4"/></g>',
  o: '<path d="M-24 8L-8-20 4 0l7-10L24 8z" fill="#646c7b"/><path d="M-8-20l5 8-5 3-5-3z" fill="#fff"/>',
  d: '<path d="M-22 0q11-9 22 0t22 0" stroke="#cfae62" stroke-width="4" fill="none"/>' };
/** Ein Landfeld mit Zahl, Mittelpunkt bei 0,0. */
export const land = (t, n, r = 46) => `<polygon points="${hex(0, 0, r - 2)}" fill="${LAND[t]}"/><g transform="translate(0 -8)">${DECO[t]}</g>${n ? `<g transform="translate(0 21)"><circle r="13" fill="#fff8e6" stroke="#0002"/><text y="5.500" text-anchor="middle" font-size="16" font-weight="800" fill="${n === 6 || n === 8 ? "#c4122f" : "#16181d"}">${n}</text></g>` : ""}`;
export const coast = (r = 46) => `<polygon points="${hex(0, 0, r + 7)}" fill="#f3dfae"/>`;
function catan() {
  const r = 46, w = r * Math.sqrt(3), at = (c, q) => `translate(${c * w} ${q * r * 1.5})`;
  const cells = [[0, 0, "w", 8], [1, 0, "f", 6], [2, 0, "s", 11], [3, 0, "o", 3], [-.5, 1, "b", 5], [.5, 1, "s", 9], [1.5, 1, "o", 10], [2.5, 1, "w", 4], [0, 2, "f", 12], [1, 2, "b", 8], [2, 2, "f", 6], [3, 2, "s", 5]];
  return `<rect width="360" height="200" fill="#1d6ea5"/><path d="M0 30q20-9 40 0t40 0M10 150q20-9 40 0t40 0" stroke="#4c97c8" stroke-width="4" fill="none" stroke-linecap="round"/><g transform="translate(112 18)">${cells.map(([c, q]) => `<g transform="${at(c, q)}">${coast()}</g>`).join("")}${cells.map(([c, q, t, n]) => `<g transform="${at(c, q)}">${land(t, n)}</g>`).join("")}</g>`;
}
/** Eine Fliese, 68 × 68. */
export const fliese = (k) => `<rect width="68" height="68" fill="${k ? "#fdfdfb" : "#1c4fa1"}"/>${k
    ? '<g fill="none" stroke="#1c4fa1" stroke-width="5"><circle cx="0" cy="0" r="24"/><circle cx="68" cy="0" r="24"/><circle cx="0" cy="68" r="24"/><circle cx="68" cy="68" r="24"/></g><path d="M34 12L42 26 56 34 42 42 34 56 26 42 12 34 26 26z" fill="#1c4fa1"/><circle cx="34" cy="34" r="6" fill="#f0a92b"/>'
    : '<path d="M34 4L64 34 34 64 4 34z" fill="#fdfdfb"/><path d="M34 14L54 34 34 54 14 34z" fill="#3f9ad6"/><path d="M34 22q3 9 12 12-9 3-12 12-3-9-12-12 9-3 12-12z" fill="#f0a92b"/>'}`;
function azul() {
  let g = ""; for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) g += `<g transform="translate(${c * 70 - 20} ${r * 70 - 4})">${fliese((r + c) % 2)}</g>`;
  return `<rect width="360" height="200" fill="#d8dfe8"/>${g}`;
}
export const star = (x, y, s, o = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-10Q1.500-1.500 10 0 1.500 1.500 0 10-1.500 1.500-10 0-1.500-1.500 0-10z" fill="#ffe9a8" opacity="${o}"/>`;
const wizard = () => `<rect width="360" height="200" fill="#16264f"/><circle cx="286" cy="60" r="150" fill="#1d3266"/><circle cx="286" cy="60" r="98" fill="#28437f"/>
  <path d="M328 26a42 42 0 1 0 12 62 48 48 0 0 1-12-62z" fill="#ffe9a8"/>${[[40, 34, .9], [88, 70, .5], [142, 26, .7], [176, 92, .45], [210, 24, 1], [30, 120, .5], [345, 150, .8], [128, 128, .5]].map((a) => star(...a)).join("")}
  <path d="M150 206C196 176 214 118 226 52q3-14 16-8c14 7 24 14 22 26-2 9-12 2-16 8 6 48 22 100 66 128z" fill="#7a2fa0"/><path d="M226 52q3-14 16-8c14 7 24 14 22 26-2 9-12 2-16 8 6 48 22 100 66 128h-40c-34-30-44-90-48-154z" fill="#5e1f80"/>
  <path d="M185 160q48 20 112 2l10 24q-70 20-138-2z" fill="#f0a92b"/>${star(222, 128, 1.1)}${star(262, 138, .7)}<ellipse cx="238" cy="206" rx="130" ry="22" fill="#4b1868"/>`;
const die = (x, y, c, d, n, rot) => { const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[n]; return `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-31" y="-25" width="62" height="62" rx="13" fill="${d}"/><rect x="-31" y="-31" width="62" height="62" rx="13" fill="${c}"/>${P.map(([a, b]) => `<circle cx="${a * 15}" cy="${b * 15}" r="6" fill="#fff"/>`).join("")}</g>`; };
const risiko = () => `<rect width="360" height="200" fill="#7fb3bf"/><path d="M-10 60Q40 10 110 34T190 20Q250 10 262 58T200 120Q170 130 160 170T60 190Q0 170-10 60z" fill="#e2b04a"/><path d="M110 34q-14 40 10 70t40 66M-6 104q60-20 126 0t80 16M190 20q-12 50 10 100" stroke="#b98423" stroke-width="3" fill="none"/><path d="M250 150q40-30 120-14v80H230q-10-40 20-66z" fill="#7fa04a"/>
  <path d="M60 84q70-54 150 4" stroke="#a5102b" stroke-width="6" stroke-dasharray="12 9" fill="none" stroke-linecap="round"/><path d="M200 68l22 28-34 0z" fill="#a5102b"/>${die(196, 142, "#cf1f3b", "#8e0c21", 6, -12)}${die(268, 74, "#cf1f3b", "#8e0c21", 5, 14)}${die(312, 148, "#2559b0", "#173c7a", 3, -8)}`;
const own = (k) => { const bg = [["#1d6a72", "#175760"], ["#b5501a", "#9a4214"], ["#75305f", "#602450"], ["#2c5596", "#22457c"]][k]; const m = (x, y, s, c, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" style="color:${c}"><use href="#meeple" x="-12" y="-12" width="24" height="24"/></g>`; return `<rect width="360" height="200" fill="${bg[0]}"/><path d="M0 200L200 0h160v200z" fill="${bg[1]}"/>${m(180, 116, 5, "#f2c230", -8)}${m(262, 74, 4, "#fff", 10)}${m(320, 132, 4.600, "#e8455c", 6)}${die(232, 164, "#c4122f", "#7d0a1d", 5, 12)}`; };
const FILL = { catan: "#1d6ea5", azul: "#1c4fa1", wizard: "#16264f", risiko: "#2f6470", doko: "#0b3d2d" };
export const kindOf = (title) => { const t = String(title).toLowerCase(); return ["catan", "azul", "wizard", "risiko"].find((k) => t.includes(k)) || "own"; };
export function cover(kind, title = "") {
  if (kind === "doko") return { bg: FILL.doko, html: `<span class="art doko">${fan([["10", "h"], ["D", "c"], ["A", "d"]], "sm")}</span>` };
  const k = [...String(title)].reduce((s, c) => s + c.codePointAt(0), 0) % 4;
  const svg = { catan, azul, wizard, risiko }[kind]?.() || own(k);
  return { bg: FILL[kind] || ["#1d6a72", "#b5501a", "#75305f", "#2c5596"][k], html: `<span class="art"><svg viewBox="0 0 360 200" preserveAspectRatio="xMaxYMid slice">${svg}</svg></span>` };
}
