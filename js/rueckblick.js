// Rückblick auf einen Abend: wer hat gewonnen, was war besonders. Dazu ein Bild zum Verschicken.
import { winners, standings } from "./state.js";

import { deko, winIcon } from "./welt.js";

/** Besonderheiten aus einer Reihe von Spielen, höchstens sechs. Bei zu vielen Gleichen fällt eine weg. */
export function highlights(st, games) {
  if (games.length < 2) return [];
  const doko = st.game === "doko", low = !doko && st.cfg.mode === "low", out = [], per = new Map(), pair = new Map();
  for (const g of games) {
    const w = winners(g, st);
    for (const [id, v] of g.scores) { if (!per.has(id)) per.set(id, []); per.get(id).push({ v, win: w.includes(id) }); }
    if (doko && w.length === 2) { const k = [...w].sort().join("|"); pair.set(k, (pair.get(k) || 0) + 1); }
  }
  const run = (l, win) => { let n = 0, max = 0; for (const x of l) max = Math.max(max, (n = x.win === win ? n + 1 : 0)); return max; };
  const top = (m, min, many = 2) => { const n = Math.max(0, ...m.values()), ids = [...m.keys()].filter((k) => m.get(k) === n); return n >= min && ids.length <= many ? { ids, n } : null; };
  const each = (f) => new Map([...per].map(([id, l]) => [id, f(l, id)]));
  const push = (k, x) => x && out.push({ k, ...x });

  // Beste Partie: die erste mit dem besten Wert, damit nicht fünf Leute gleichzeitig dastehen
  const has = games.some((g) => [...g.scores.values()].some(Boolean));
  if (has) {
    const val = (g) => (low ? Math.min(...g.scores.values()) : Math.max(...g.scores.values())), v = low ? Math.min(...games.map(val)) : Math.max(...games.map(val)), g = games.find((x) => val(x) === v);
    const ids = [...g.scores].filter(([, x]) => x === v).map(([id]) => id);
    if (ids.length <= 3) push("best", { ids, v, g });
  }
  push("serie", top(each((l) => run(l, true)), doko ? 3 : 2));
  if (doko) {
    const p = top(pair, 2, 1);
    push("paar", p && { ids: p.ids[0].split("|"), n: p.n });
    push("solo", top(each((_, id) => games.filter((g) => g.kind === "solo" && g.re.length === 1 && g.re[0] === id && g.winner === "re").length), 1));
    const jagd = [...per].map(([id, l]) => { let s = 0, min = 0; for (const x of l) min = Math.min(min, (s += x.v)); return { ids: [id], von: min, auf: s }; }).filter((x) => x.von <= -4 && x.auf > 0).sort((a, b) => b.auf - b.von - a.auf + a.von)[0];
    push("jagd", jagd);
    push("trost", top(each((l) => run(l, false)), 3, 1));
  } else if (has) {
    const l = games.map((g) => { const s = [...g.scores.values()].sort((a, b) => (low ? a - b : b - a)), n = Math.abs(s[0] - s[1]), at = (v) => [...g.scores].filter((x) => x[1] === v).map((x) => x[0]); return { ids: at(s[0]), vor: at(s[1]), n, g }; }).filter((x) => x.n > 0).sort((a, b) => a.n - b.n)[0];
    push("knapp", l);
  }
  return out;
}

// ---------- Bild zum Verschicken ----------
const W = 1080, PAD = 64;
const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const svgImg = (s) => load("data:image/svg+xml;charset=utf-8," + encodeURIComponent(s.includes("xmlns") ? s : s.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"')));
const PATTERN = { catan: ["sechseck", 2.4], azul: ["azulejo", 2.2], risiko: ["gradnetz", 2.4] };

/** d: { kind, name, sub, title, value, win: [Person], rows: [{ rank, p, name, value }], high: [{ people, title, who, text }], foot } */
export async function drawRecap(d) {
  const probe = document.createElement("i"); document.body.append(probe);
  const col = (v) => { probe.style.color = v.startsWith("--") ? `var(${v})` : v; return getComputedStyle(probe).color; };
  const C = Object.fromEntries(["glow", "felt", "felt2", "onfelt", "onfelt2", "accent", "card", "ink", "soft", "line", "gold", "red"].map((k) => [k, col("--" + k)]));
  const slot = (p) => col(p && p.slot < 8 ? `--p${p.slot + 1}` : "--soft");
  const ring = new Map([...d.win, ...d.rows.map((r) => r.p), ...d.high.flatMap((h) => h.people)].map((p) => [p.id, slot(p)]));
  probe.remove();
  const title = getComputedStyle(document.documentElement).getPropertyValue("--title").trim(), sans = '"Alegreya Sans",sans-serif';
  const pics = new Map();
  await Promise.all([
    ...[`700 90px ${title}`, `500 40px ${sans}`, `700 40px ${sans}`, `800 40px ${sans}`, `900 40px ${sans}`].map((f) => document.fonts.load(f).catch(() => {})),
    ...[...new Set([...d.win, ...d.rows.map((r) => r.p), ...d.high.flatMap((h) => h.people)])].map(async (p) => p.av && pics.set(p.id, await load(p.av.startsWith("k:") ? `koepfe/${p.av.slice(2)}.webp` : p.av))),
  ]);
  const side = await Promise.all(deko(d.kind).map((s) => (s.startsWith("<") ? svgImg(s) : load(s)))), pat = PATTERN[d.kind] && (await load(`welten/${PATTERN[d.kind][0]}.svg`));
  const hut = d.kind === "wizard" ? await svgImg(winIcon("wizard").replace("<svg", '<svg width="220" height="184"')) : null;

  const cv = document.createElement("canvas"), x = cv.getContext("2d");
  const font = (w, s, f = sans) => { x.font = `${w} ${s}px ${f}`; };
  const wrap = (t, max) => { const out = []; let l = ""; for (const w of t.split(" ")) { if (l && x.measureText(l + " " + w).width > max) { out.push(l); l = w; } else l = l ? l + " " + w : w; } return [...out, l]; };
  const cut = (t, max) => { if (x.measureText(t).width <= max) return t; while (t && x.measureText(t + "…").width > max) t = t.slice(0, -1); return t.trimEnd() + "…"; };
  let hs = 118; font(700, hs, title);
  let head = wrap(d.title, W - 2 * PAD);
  while ((head.length > 2 || head.some((l) => x.measureText(l).width > W - 2 * PAD)) && hs > 60) { hs -= 8; font(700, hs, title); head = wrap(d.title, W - 2 * PAD); }
  const ROW = 104, AW = 118, ay = hut ? 424 : 372, hy = ay + 200 + hs * .5, ry = hy + (head.length - 1) * hs + 138, rh = d.rows.length * ROW + 24, wy = ry + rh + 36, wh = d.high.length ? d.high.length * AW + 24 : -36;
  cv.width = W; cv.height = Math.round(wy + wh + 118);
  const H = cv.height;

  const bg = x.createRadialGradient(W / 2, 0, 0, W / 2, 0, H * .95); bg.addColorStop(0, C.glow); bg.addColorStop(.5, C.felt); bg.addColorStop(1, C.felt2);
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  if (pat) { const k = PATTERN[d.kind][1], t = document.createElement("canvas"); t.width = pat.naturalWidth * k; t.height = pat.naturalHeight * k; t.getContext("2d").drawImage(pat, 0, 0, t.width, t.height); x.fillStyle = x.createPattern(t, "repeat"); x.fillRect(0, 0, W, H); }
  if (d.kind === "wizard") for (let i = 0; i < 150; i++) { x.globalAlpha = .25 + (i * 7 % 10) / 14; x.fillStyle = "#fff"; x.beginPath(); x.arc((i * 667.4) % W, (i * 407.1) % H, 1.5 + (i * 5 % 4), 0, 7); x.fill(); }
  x.globalAlpha = 1;

  const shadow = (on) => { x.shadowColor = on ? "rgba(0,0,0,.4)" : "transparent"; x.shadowBlur = on ? 26 : 0; x.shadowOffsetY = on ? 10 : 0; };
  side.forEach((im, i) => { if (!im) return; const m = i ? 1 : -1, h = im.naturalHeight > im.naturalWidth * 1.2 ? 300 : 230, w = h * im.naturalWidth / im.naturalHeight; x.save(); x.translate(W / 2 + m * 292, ay + 6); x.rotate(m * .16); shadow(true); if (d.kind === "doko" || d.kind === "own") { x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, 14); x.fillStyle = "#fff"; x.fill(); shadow(false); x.clip(); } x.drawImage(im, -w / 2, -h / 2, w, h); x.restore(); });
  const face = (p, cx, cy, s) => {
    const c = ring.get(p.id), im = pics.get(p.id), r = s / 2, b = s * .065; x.save(); shadow(s > 150);
    x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = c; x.fill(); shadow(false);
    x.beginPath(); x.arc(cx, cy, r - b, 0, 7);
    if (im) { x.fillStyle = "#fffefb"; x.fill(); x.clip(); const k = Math.max((s - 2 * b) / im.naturalWidth, (s - 2 * b) / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; x.drawImage(im, cx - w / 2, cy - h / 2, w, h); }
    else { x.fillStyle = "rgba(0,0,0,.22)"; x.fill(); x.fillStyle = "#fff"; font(900, s * .5); x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillText([...p.name][0].toUpperCase(), cx, cy + s * .165); }
    x.restore();
  };
  const crew = (l, cx, cy, s, left) => { const st = s * .72, w = s + (l.length - 1) * st; l.forEach((p, i) => face(p, (left ? cx : cx - w / 2) + s / 2 + i * st, cy, s)); return w; };

  x.textAlign = "center"; x.fillStyle = C.accent; font(800, 44); x.fillText(cut(d.name, W - 2 * PAD), W / 2, 92);
  x.fillStyle = C.onfelt2; font(500, 38); x.fillText(cut(d.sub, W - 2 * PAD), W / 2, 146);
  const big = d.win.length > 2 ? 190 : 260;
  crew(d.win.slice(0, 4), W / 2, ay, big);
  if (d.win.length === 1) {
    if (hut) x.drawImage(hut, W / 2 - 100, ay - big / 2 - 112, 200, 167);
    else { x.save(); x.translate(W / 2 - 66, ay - big / 2 - 88); x.scale(5.5, 5.5); x.fillStyle = C.gold; x.strokeStyle = C.gold; x.lineWidth = 2; x.lineJoin = "round"; const p = new Path2D(document.querySelector("#i-crown path").getAttribute("d")); x.fill(p); x.stroke(p); x.restore(); }
  }
  x.fillStyle = C.onfelt; font(700, hs, title); x.textAlign = "center"; head.forEach((l, i) => x.fillText(l, W / 2, hy + i * hs));
  x.fillStyle = C.accent; font(800, 50); x.fillText(d.value, W / 2, hy + (head.length - 1) * hs + 86);

  const panel = (y, h) => { shadow(true); x.fillStyle = C.card; x.beginPath(); x.roundRect(PAD, y, W - 2 * PAD, h, 34); x.fill(); shadow(false); };
  const line = (y) => { x.fillStyle = C.line; x.fillRect(PAD + 34, y, W - 2 * PAD - 68, 2); };
  panel(ry, rh);
  d.rows.forEach((r, i) => {
    const y = ry + 12 + i * ROW, m = y + ROW / 2; if (i) line(y);
    x.textAlign = "center"; x.fillStyle = C.soft; font(800, 42); x.fillText(r.rank ?? "–", PAD + 58, m + 14);
    face(r.p, PAD + 142, m, 78);
    x.textAlign = "right"; x.fillStyle = C.ink; font(900, 56); x.fillText(r.value, W - PAD - 40, m + 19); const vw = x.measureText(r.value).width;
    x.textAlign = "left"; font(800, 46); x.fillText(cut(r.name, W - 2 * PAD - 270 - vw), PAD + 206, m + 15);
  });
  if (d.high.length) panel(wy, wh);
  d.high.forEach((h, i) => {
    const y = wy + 12 + i * AW, m = y + AW / 2; if (i) line(y);
    const w = crew(h.people.slice(0, 3), PAD + 34, m, 76, true), lx = PAD + 34 + Math.max(w, 131) + 26;
    x.textAlign = "left"; x.fillStyle = C.ink; font(800, 40); x.fillText(cut(h.title, W - PAD - 40 - lx), lx, m - 6);
    x.fillStyle = C.soft; font(500, 36); x.fillText(cut(`${h.who}: ${h.text}`, W - PAD - 34 - lx), lx, m + 38);
  });
  x.textAlign = "center"; x.fillStyle = C.onfelt2; font(700, 36); x.fillText(d.foot, W / 2, H - 46);
  const url = cv.toDataURL("image/jpeg", .9), bin = atob(url.split(",")[1]);
  return { url, file: new File([Uint8Array.from(bin, (c) => c.charCodeAt(0))], "stichfest.jpg", { type: "image/jpeg" }) };
}

