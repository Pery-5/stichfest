// Bewegung: Zahlen zählen hoch, Plätze tauschen, der Gewinner wird gefeiert. Ist „Bewegung reduzieren“ an, passiert nichts davon.
import { bits, fest } from "./welt.js";
export const CALM = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmt = (v, sign) => (sign && v > 0 ? "+" : "") + (Math.round(v * 10) / 10).toLocaleString("de-DE").replace("-", "−");
function run(el, from, to, ms, delay = 0) {
  const end = el.textContent, sign = !!el.dataset.sign, whole = Number.isInteger(from) && Number.isInteger(to), t0 = performance.now() + delay;
  el.textContent = fmt(from, sign);
  const tick = (t) => { if (!el.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0) / ms)), v = from + (to - from) * (1 - (1 - k) ** 3); el.textContent = k === 1 ? end : fmt(whole ? Math.round(v) : v, sign); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
export function countUp(root) { if (!CALM()) root.querySelectorAll(".podium [data-num]").forEach((el) => run(el, 0, +el.dataset.num, 700, 250)); }
export function snapshot(root) {
  const pos = new Map(), num = new Map();
  if (CALM()) return null;
  root.querySelectorAll("[data-flip]").forEach((el) => pos.set(el.dataset.flip, el.getBoundingClientRect()));
  root.querySelectorAll("[data-num]").forEach((el) => num.set(el.dataset.key, +el.dataset.num));
  return { pos, num };
}
export function flip(root, { pos, num }) {
  if (pos.size) root.querySelectorAll("[data-flip]").forEach((el) => {
    const a = pos.get(el.dataset.flip), b = el.getBoundingClientRect();
    if (!a) return el.animate([{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
    const x = a.left + a.width / 2 - b.left - b.width / 2, y = a.top - b.top;
    if (Math.abs(x) + Math.abs(y) > 2) el.animate([{ transform: `translate(${x}px,${y}px)`, zIndex: 2 }, { transform: "none", zIndex: 2 }], { duration: 620, easing: "cubic-bezier(.3,1.3,.5,1)" });
  });
  root.querySelectorAll("[data-num]").forEach((el) => { const v = num.get(el.dataset.key); if (v != null && v !== +el.dataset.num) run(el, v, +el.dataset.num, 600); });
}
/** Lässt Konfetti aus einem Element fliegen, passend zum Spiel. */
export function burst(el, n = 14, far = 90) {
  if (CALM() || !el) return;
  const r = el.getBoundingClientRect(), box = document.createElement("div");
  box.className = "burst"; box.style.left = r.left + r.width / 2 + "px"; box.style.top = r.top + r.height / 2 + "px";
  const kinds = bits();
  box.innerHTML = Array.from({ length: n }, (_, i) => kinds[i % kinds.length]).join("");
  (document.querySelector("dialog[open]") || document.body).append(box);
  [...box.children].forEach((c, i) => {
    const a = (i / n) * Math.PI * 2 + Math.random() * .5, d = far * (.6 + Math.random() * .7), x = Math.cos(a) * d, y = Math.sin(a) * d;
    c.animate([{ transform: "translate(-50%,-50%) scale(.2)", opacity: 1 }, { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) scale(1) rotate(${Math.random() * 240 - 120}deg)`, opacity: 1, offset: .55 }, { transform: `translate(calc(-50% + ${x * 1.1}px),calc(-50% + ${y + 130}px)) scale(.8) rotate(${Math.random() * 400 - 200}deg)`, opacity: 0 }], { duration: 1100 + Math.random() * 500, easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" });
  });
  setTimeout(() => box.remove(), 1700);
}
/** Feiert, wer gewonnen hat: beim Doppelkopf dreht sich eine Karte um, die anderen Spiele haben ihre eigene Bühne. Danach läuft done. */
export function celebrate({ avatars, title, value, note }, done) {
  const fx = document.createElement("div"), { html, ms, pop } = fest(); fx.className = "fx"; fx.setAttribute("role", "status");
  fx.innerHTML = html;
  const face = fx.querySelector(".face");
  face.insertAdjacentHTML("beforeend", '<span class="crew"></span><strong></strong><span class="ttl"></span><em></em>');
  fx.querySelector(".crew").innerHTML = avatars; fx.querySelector("strong").textContent = value; fx.querySelector(".ttl").textContent = title; fx.querySelector("em").textContent = note;
  document.body.append(fx);
  let over = false;
  const end = () => { if (over) return; over = true; fx.classList.add("bye"); setTimeout(() => { fx.remove(); done(); }, 220); };
  fx.onclick = end; setTimeout(() => !over && burst(face, 26, 190), pop); setTimeout(end, ms);
}
