// Jedes der vier Spiele hat seine eigene Welt: Farben und Schrift stehen in welten.css, hier leben Szene, Feier und Konfetti.
import { icon, land, coast, fliese, star } from "./art.js";

const rnd = (n) => Math.floor(Math.random() * n), range = (n) => Array.from({ length: n }, (_, i) => i);
const svg = (box, inner, cls = "") => `<svg class="${cls}" viewBox="${box}">${inner}</svg>`;

// ---------- Bausteine ----------
const RING = [["f", 6], ["w", 8], ["o", 3], ["s", 11], ["b", 9], ["f", 4]];
const hexSvg = (t, n, cls = "") => svg("-54 -56 108 112", coast() + land(t, n), cls);
const ship = '<path d="M31 6v42M31 9c17 3 22 14 21 26H31zM28 14C16 18 12 26 12 35h16z" fill="#fff8e6" stroke="#5b3413" stroke-width="2.500" stroke-linejoin="round"/><path d="M4 46h56l-9 15H14z" fill="#8a4b1f" stroke="#5b3413" stroke-width="2.500" stroke-linejoin="round"/><path d="M31 5l12-3-12-1z" fill="#c2431a"/>';
const hat = '<path d="M20 78C38 62 44 38 48 12q1-8 8-5c8 4 14 8 13 15-1 5-7 1-9 5 4 20 12 38 30 51z" fill="#8a35b5"/><path d="M48 12q1-8 8-5c8 4 14 8 13 15-1 5-7 1-9 5 4 20 12 38 30 51H66C52 64 48 36 48 12z" fill="#6a2391"/><path d="M34 62q20 9 44 1l5 10q-28 9-55-1z" fill="#ffd056"/><ellipse cx="55" cy="80" rx="50" ry="9" fill="#54197a"/>' + star(50, 46, .55) + star(64, 52, .35);
const circle = () => `<g fill="none" stroke="#ffd056"><circle r="96" stroke-width="2.500"/><circle r="88" stroke-width="1"/><circle r="60" stroke-width="1.500"/><path d="M0-88L76 44H-76zM0 88L-76-44H76z" stroke-width="1.500"/></g>${range(12).map((i) => `<g transform="rotate(${i * 30}) translate(0 -74)">${star(0, 0, i % 3 ? .4 : .75)}</g>`).join("")}`;
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const TURN = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
/** Räumlicher Würfel, der auf der Zahl n liegen bleibt. */
export const die = (n, cls = "", style = "") => `<span class="die ${cls}" style="--rx:${TURN[n][0]}deg;--ry:${TURN[n][1]}deg;${style}"><span class="cube">${range(6).map((k) => `<i class="f${k + 1}">${range(9).map((j) => `<b${PIPS[k + 1].includes(j) ? ' class="p"' : ""}></b>`).join("")}</i>`).join("")}</span></span>`;
const troop = (c) => `<path d="M0-13a4.500 4.500 0 1 1-.1 0zM-6-3h12l2 11H4l1 9h-10l1-9h-4z" fill="${c}" stroke="#2e1d0b" stroke-width="1.500" stroke-linejoin="round"/>`;
const plane = '<path d="M2 20l15-3 9-15h5l-4 14 16-2 5-6h4l-2 9 2 9h-4l-5-6-16-1 4 14h-5l-9-14-15-2q-3-1 0-3z" fill="#a5142a" stroke="#2e1d0b" stroke-width="1.500" stroke-linejoin="round" transform="matrix(-1 0 0 1 54 0)"/>';
const LANDS = [["#e0a23a", "M-20 150q40-40 96-22t70-4q26 8 14 38t-52 40-60 44-92-8z"], ["#7f9f45", "M196 118q50-28 110-12t100-6v96q-46 22-84 6t-88 8-48-46 10-46z"], ["#c9603c", "M-10 300q52-26 92 0t46 66-52 78-96 6z"], ["#5b84a8", "M246 262q50-26 96 0t60 6v150q-60 26-104-8t-74-60 22-88z"]];

// ---------- Hintergrund: ruhiges Muster, dazu ein paar Darsteller neben dem Treppchen ----------
const SCENE = {
  catan: () => `<div class="drift"></div><div class="act ship">${svg("0 0 66 64", ship)}</div><div class="act isle">${[["s", 5], ["w", 9]].map(([t, n], i) => `<span style="--i:${i}">${hexSvg(t, n)}</span>`).join("")}</div>`,
  azul: () => `<div class="shine"></div><div class="act tiles l">${range(4).map((i) => `<span style="--i:${i}">${svg("0 0 68 68", fliese(i % 2))}</span>`).join("")}</div><div class="act tiles r">${range(4).map((i) => `<span style="--i:${i + 2.5}">${svg("0 0 68 68", fliese((i + 1) % 2))}</span>`).join("")}</div>`,
  wizard: () => `${range(46).map((i) => `<i class="stern" style="left:${(i * 61.8) % 100}%;top:${(i * 37.7) % 100}%;--s:${1.5 + (i * 7 % 5) * .6}px;--d:${(i * 1.7) % 5}s"></i>`).join("")}<i class="fall"></i><div class="act rune">${svg("-100 -100 200 200", circle())}</div><div class="act moon">${svg("0 0 80 80", '<path d="M50 6a35 35 0 1 0 24 50A40 40 0 0 1 50 6z" fill="#ffe9a8"/>')}</div>`,
  risiko: () => `${svg("0 0 390 480", `${LANDS.map(([c, d]) => `<path d="${d}" fill="${c}" class="land"/>`).join("")}<g class="act"><path class="raid" d="M66 226Q120 176 196 190T322 232"/><g transform="translate(46 236)">${troop("#a5142a")}</g><g transform="translate(66 246)">${troop("#a5142a")}</g><g transform="translate(26 250)">${troop("#a5142a")}</g><g transform="translate(340 238)">${troop("#2559b0")}</g><g transform="translate(362 248)">${troop("#2559b0")}</g><g transform="translate(330 226)"><g class="boom">${star(0, 0, 2.2)}<circle r="6" fill="#ff7a2f"/></g></g></g>`, "map")}<div class="act plane">${svg("0 0 56 40", plane)}</div>`,
};
const BAR = { catan: "#0d3f66", azul: "#d5e2f0", wizard: "#110b38", risiko: "#cfae6c" };
let now = null;
/** Schaltet die Welt um. Alles außer den vier Spielen spielt auf dem grünen Filz. */
export function setWelt(kind, stage) {
  const k = SCENE[kind] ? kind : "", root = document.documentElement;
  root.dataset.stage = stage ? "1" : "";
  if (k === now) return;
  now = k; root.dataset.welt = k;
  document.getElementById("scene").innerHTML = k ? SCENE[k]() : "";
  document.querySelector('meta[name="theme-color"]').content = BAR[k] || "#12583f";
}

/** Bild für eine Runde, in der noch nichts eingetragen ist. */
export const hero = (kind) => ({
  catan: () => `<div class="hero-w isl">${[["w", 8], ["f", 6], ["b", 5], ["o", 10], ["s", 9]].map(([t, n], i) => `<span style="--i:${i}">${hexSvg(t, n)}</span>`).join("")}</div>`,
  azul: () => `<div class="hero-w tls">${range(8).map((i) => `<span style="--i:${i % 4 + Math.floor(i / 4)}">${svg("0 0 68 68", fliese((i + Math.floor(i / 4)) % 2))}</span>`).join("")}</div>`,
  wizard: () => `<div class="hero-w wiz">${svg("-100 -100 200 200", circle(), "ring")}${svg("0 0 110 92", hat, "hat")}</div>`,
  risiko: () => `<div class="hero-w dc">${[6, 5, 3].map((n, i) => die(n, i < 2 ? "rot" : "blau", `--i:${i};--x:${i < 2 ? -260 : 260}px`)).join("")}</div>`,
}[kind]?.() || "");
export const winIcon = (kind) => (kind === "wizard" ? svg("0 0 110 92", hat, "crown hut") : icon("i-crown", "crown"));

// ---------- Konfetti ----------
const box = (c, inner = "") => svg("0 0 24 24", `<rect x="2" y="2" width="20" height="20" rx="3" fill="${c}"/>${inner}`, "bit");
const PART = {
  catan: [box("#c65a2c", '<path d="M2 9h20M2 15h20M9 2v7M15 9v6M9 15v7" stroke="#8a3a16" stroke-width="1.500"/>'), svg("0 0 24 24", '<ellipse cx="13" cy="12" rx="9" ry="6.500" fill="#fff"/><circle cx="5" cy="10" r="3.500" fill="#33402a"/><path d="M9 17v4M17 17v4" stroke="#33402a" stroke-width="2"/>', "bit"), svg("0 0 24 24", '<path d="M12 23V9" stroke="#b9820e" stroke-width="2"/><g fill="#f7c948"><ellipse cx="12" cy="5" rx="3" ry="4.500"/><ellipse cx="7.500" cy="11" rx="3" ry="4.500" transform="rotate(-30 7.500 11)"/><ellipse cx="16.500" cy="11" rx="3" ry="4.500" transform="rotate(30 16.500 11)"/></g>', "bit"), svg("0 0 24 24", '<path d="M2 14l7-9 7 2 6 8-6 6H7z" fill="#9aa4b3"/><path d="M9 5l2 8-9 1M11 13l5 8M11 13l11 2" stroke="#6d7685" stroke-width="1.500" fill="none"/>', "bit"), svg("0 0 24 24", '<rect x="1" y="8" width="20" height="8" rx="4" fill="#7a4a20"/><ellipse cx="19" cy="12" rx="3.500" ry="4" fill="#e2b97c"/>', "bit")],
  azul: ["#1c4fa1", "#2a8fa8", "#f0a92b", "#c8452f", "#1d2433"].map((c) => box(c, '<path d="M12 5l7 7-7 7-7-7z" fill="#fff" opacity=".75"/>')),
  wizard: [svg("-11 -11 22 22", star(0, 0, 1.050), "bit"), svg("-11 -11 22 22", star(0, 0, 1.050).replace("#ffe9a8", "#c58bff"), "bit"), svg("-11 -11 22 22", star(0, 0, .7).replace("#ffe9a8", "#8fd0ff"), "bit")],
  risiko: [svg("-9 -15 18 34", troop("#c81f3a"), "bit"), svg("-11 -11 22 22", star(0, 0, 1.050).replace("#ffe9a8", "#ff9a3d"), "bit"), svg("-9 -15 18 34", troop("#2559b0"), "bit"), svg("-11 -11 22 22", '<circle r="5" fill="#5b4a30" opacity=".6"/>', "bit")],
};
export const bits = () => PART[now] || [["s-c", "wt"], ["s-h", "rd"], ["s-s", "wt"], ["s-d", "rd"]].map(([s, c]) => icon(s, c));

// ---------- Siegerfeier: html ist die Bühne, ms ihre Dauer, pop der Moment fürs Konfetti ----------
const FEST = {
  catan: () => ({ ms: 2500, pop: 1000, html: `<div class="fest insel">${RING.map(([t, n], i) => `<span class="feld" style="--i:${i};--a:${i * 60}deg">${hexSvg(t, n)}</span>`).join("")}<div class="face"></div></div>` }),
  azul: () => ({ ms: 2500, pop: 1000, html: `<div class="fest wand">${range(35).map((i) => { const c = i % 5, r = Math.floor(i / 5); return `<span style="--i:${c + r}">${svg("0 0 68 68", fliese((c + r) % 2))}</span>`; }).join("")}<div class="face"></div></div>` }),
  wizard: () => ({ ms: 2700, pop: 950, html: `<div class="fest zauber">${svg("-100 -100 200 200", circle(), "ring")}<i class="blitz"></i><div class="face">${svg("0 0 110 92", hat, "hat")}</div></div>` }),
  risiko: () => { // Angriff mit drei Würfeln, der Verteidiger hat keine Chance
    const a = [6, 4 + rnd(3), 2 + rnd(4)], d = [1 + rnd(3), 1 + rnd(2)];
    return { ms: 3200, pop: 1650, html: `<div class="fest schlacht"><div class="wurf">${a.map((n, i) => die(n, "rot", `--i:${i};--x:-320px`)).join("")}</div><div class="wurf">${d.map((n, i) => die(n, "blau tot", `--i:${i + 1};--x:320px`)).join("")}</div><div class="face"></div></div>` };
  },
};
export const fest = () => FEST[now]?.() || { ms: 2100, pop: 520, html: '<div class="flipper"><img src="blatt/back.webp" alt=""><div class="face"></div></div>' };
/** Zwei Bilder, die beim Rückblick links und rechts neben dem Gewinner stehen. */
export const deko = (kind) => {
  const pic = (box, w, h, inner) => svg(box, inner).replace("<svg", `<svg width="${w * 4}" height="${h * 4}"`);
  return {
    doko: () => ["blatt/Dc.webp", "blatt/Kh.webp"],
    catan: () => [["w", 8], ["f", 6]].map(([t, n]) => hexSvg(t, n).replace("<svg", '<svg width="432" height="448"')),
    azul: () => [0, 1].map((i) => pic("0 0 68 68", 68, 68, fliese(i))),
    wizard: () => [pic("0 0 80 80", 80, 80, '<path d="M50 6a35 35 0 1 0 24 50A40 40 0 0 1 50 6z" fill="#ffe9a8"/>'), pic("-13 -13 26 26", 80, 80, star(0, 0, 1.05))],
    risiko: () => ["#a5142a", "#2559b0"].map((c) => pic("-10 -16 20 36", 50, 90, troop(c))),
  }[kind]?.() || [];
};
