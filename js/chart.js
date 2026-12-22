// Punkteverlauf als Liniendiagramm. Antippen zeigt den Stand nach diesem Spiel.
import { esc, colorOf, ava } from "./art.js";
const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString("de-DE").replace("-", "−");
const nice = (span) => { const p = 10 ** Math.floor(Math.log10(span)); return [1, 2, 5, 10].map((k) => k * p).find((s) => span / s <= 5) || p * 10; };

export function drawChart(box, players, data, labels, anim) {
  const svg = box.querySelector(".plot"), tip = box.querySelector(".tip");
  const ids = [...data.keys()];
  const n = data.get(ids[0]).length - 1;
  const all = ids.flatMap((id) => data.get(id));
  let lo = Math.min(0, ...all), hi = Math.max(0, ...all);
  if (lo === hi) hi = lo + 1;
  const step = Math.max(1, nice(hi - lo));
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const W = svg.clientWidth || 320, H = 240, L = 38, B = 26, T = 10;
  const ends = ids.length <= 4;
  const names = ids.map((id) => players.get(id).name);
  const R = ends ? Math.min(98, 18 + Math.max(...names.map((s) => Math.min(10, s.length))) * 8) : 12;
  const x = (i) => L + (i / n) * (W - L - R), y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  let g = "";
  for (let v = lo; v <= hi + step / 2; v += step) g += `<line class="${v === 0 ? "zero" : "grid"}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 7}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  const xs = [...new Set([1, Math.round(n / 2), n].filter((v) => v >= 1))];
  for (const i of xs) g += `<text x="${x(i)}" y="${H - 5}" text-anchor="middle">${i}</text>`;
  const lab = ids.map((id, k) => ({ id, name: names[k], y: y(data.get(id)[n]) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < lab.length; k++) lab[k].y = Math.max(lab[k].y, lab[k - 1].y + 18);
  let over = lab.length ? lab.at(-1).y - (H - B) : 0;
  for (let k = lab.length - 1; k >= 0 && over > 0; k--) { lab[k].y -= over; over = k ? lab[k - 1].y + 18 - lab[k].y : 0; }
  for (const id of ids) {
    const c = colorOf(players.get(id)), d = data.get(id);
    g += `<path d="M${d.map((v, i) => x(i).toFixed(1) + " " + y(v).toFixed(1)).join("L")}" fill="none" stroke="${c}" stroke-width="3.5" class="ln" pathLength="1" stroke-linejoin="round" stroke-linecap="round"/><circle class="dot" cx="${x(n)}" cy="${y(d[n])}" r="6" fill="${c}"/>`;
  }
  if (ends) for (const l of lab) g += `<text class="end" x="${W - R + 10}" y="${l.y + 4}">${esc(l.name.length > 10 ? l.name.slice(0, 9) + "…" : l.name)}</text>`;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = g + `<line class="cross" y1="${T}" y2="${H - B}" visibility="hidden"/>`;
  svg.classList.toggle("anim", !!anim);
  const cross = svg.querySelector(".cross");
  const show = (i) => {
    cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible");
    tip.innerHTML = `<b>${esc(labels[i - 1] || "Start")}</b>` + [...ids].sort((a, b) => data.get(b)[i] - data.get(a)[i]).map((id) => `<span>${ava(players.get(id))}${esc(players.get(id).name)} <b>${fmt(data.get(id)[i])}</b></span>`).join("");
    tip.hidden = false;
  };
  let cur = n;
  const at = (e) => { const r = svg.getBoundingClientRect(); cur = Math.min(n, Math.max(0, Math.round(((e.clientX - r.left - L) / (W - L - R)) * n))); show(cur); };
  svg.onpointerdown = at;
  svg.onpointermove = (e) => { if (e.pointerType === "mouse" || e.buttons) at(e); };
  svg.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); cur = Math.min(n, Math.max(0, cur + d)); show(cur); } };
}
