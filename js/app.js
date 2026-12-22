import { CONFIG } from "../config.js";
import { esc, icon, card, ava, fan, cover, kindOf, colorOf, HEADS } from "./art.js";
import { KINDS, SOLI, LOW, ABSAGE, SPECIALS, TRIGGERS, PRESETS, score, autoTriggers, missing, defaultActive, isSolo } from "./doko.js";
import { reduce, standings, pflichtOpen, nextDealer, currentSession, winners, series } from "./state.js";
import { highlights, drawRecap } from "./rueckblick.js";
import { RULES, CATS, rule, switches, GAMES, MODES } from "./rules.js";
import { Store, disk, newCode, shortId, showCode, parseCode } from "./sync.js";
import { drawChart } from "./chart.js";
import { setWelt, hero, winIcon, die } from "./welt.js";
import { burst, celebrate, countUp, flip, snapshot, CALM } from "./motion.js";
import qrcode from "./qrcode.js";

const $ = (s, r = document) => r.querySelector(s);
const root = $("#app"), sheet = $("#sheet"), toastEl = $("#toast"), file = $("#photo");
const PREVIEW = "claude" in window || /claude/.test(location.hostname); // Vorschau bei Claude: kein Netz nach außen
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const INSTALLED = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;

// Profil: Name, Bild (av) und eine feste Kennung (id). dev ist das Gerätekürzel im Log.
let me = { name: "", av: null, id: shortId(10), dev: shortId(4).toUpperCase(), ...disk.get("me", {}) };
disk.set("me", me);
const V = { screen: "home", code: null, tab: "stand", range: "all", metric: "main", form: null, draft: null, step: 0, q: "", acc: null, fresh: [] };
const store = new Store({ dbUrl: PREVIEW ? "" : CONFIG.dbUrl, me: () => me, onChange: changed, onStatus: () => live() });

// ---------- Kleinkram ----------
const cache = new Map();
const state = (code = V.code) => {
  if (!cache.has(code)) cache.set(code, reduce([...store.events(code).values()].filter((e) => !e.bad)));
  return cache.get(code);
};
const n1 = (n) => (Math.round(n * 10) / 10).toLocaleString("de-DE").replace("-", "−");
const plus = (n) => (n > 0 ? "+" : "") + n1(n);
const signed = (st) => st.game === "doko" && st.cfg.count === "pm";
const show = (st, n) => (signed(st) ? plus(n) : n1(n));
const tone = (st, n) => (signed(st) ? (n > 0 ? "pos" : n < 0 ? "neg" : "") : "");
const who = (st, id) => st.players.get(id)?.name ?? "?";
const P = (st, id) => st.players.get(id);
const and = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " und " + a.at(-1));
const names = (st, ids) => and(ids.map((id) => who(st, id)));
const DAY = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long" });
const TIME = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dayOf = (t) => (new Date(t).toDateString() === new Date().toDateString() ? "Heute" : DAY.format(t));
const sDay = (s) => { if (!s?.date) return dayOf(s?.at || Date.now()); const [y, m, d] = s.date.split("-"); return dayOf(new Date(y, m - 1, d)); };
const when = (t) => `${dayOf(t)}, ${TIME.format(t)} Uhr`;
const word = (st) => (st.game === "doko" ? "Spiel" : "Partie");
const words = (st, n) => `${n} ${st.game === "doko" ? (n === 1 ? "Spiel" : "Spiele") : n === 1 ? "Partie" : "Partien"}`;
const wins = (st) => st.game === "custom" && st.cfg.mode === "wins";
const kind = (st) => (st.game === "doko" ? "doko" : kindOf(st.title));

// Bausteine: B = alles, was man antippen kann
const B = (a, v, inner, cls = "", extra = "") => `<button type="button" class="${cls}" data-a="${a}"${v == null ? "" : ` data-v="${esc(v)}"`} ${extra}>${inner}</button>`;
const chip = (a, v, on, inner) => B(a, v, inner, "chip", `aria-pressed="${!!on}"`);
const seg = (a, cur, opts, cls = "") => `<div class="seg ${cls}">${opts.map(([v, l]) => B(a, v, esc(l), "", `aria-pressed="${cur === v}"`)).join("")}</div>`;
const go1 = icon("i-go", "go");
const row = (a, v, left, title, sub, right = go1, extra = "") => B(a, v, `${left}<span class="g"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span>${right}`, "row", extra);
const bar = (back, mid = "", right = '<span class="round ghost"></span>') => `<header class="bar">${B(back, null, icon("i-back"), "round", 'aria-label="Zurück"')}<div class="mid">${mid}</div>${right}</header>`;
const steps = (n, i, a, labels) => `<div class="steps" ${labels ? "" : `role="img" aria-label="Schritt ${i + 1} von ${n}"`}>${Array.from({ length: n }, (_, k) => (labels ? B(a, k, labels[k], k < i ? "done" : "", k === i ? 'aria-current="step"' : "") : `<i class="${k < i ? "done" : k === i ? "on" : ""}"></i>`)).join("")}</div>`;
const nameForm = (f, id, label, btn, ph = "") => `<form class="addrow" data-f="${f}"><input type="text" id="${id}" maxlength="30" autocomplete="off" autocapitalize="words" enterkeyhint="done" aria-label="${label}" placeholder="${ph || label}"><button class="btn2">${btn}</button></form>`;

let toastT;
function toast(text, ms = text.length < 20 ? 1700 : 3400) { toastEl.textContent = text; toastEl.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), ms); }
function openSheet(title, html, cls = "") {
  sheet.className = cls;
  sheet.innerHTML = `<div class="sh"><div class="hd"><h2>${esc(title)}</h2>${B("close", null, icon("i-x"), "round", 'aria-label="Schließen"')}</div>${html}</div>`;
  sheet.append(toastEl); // Hinweise liegen sonst hinter dem Fenster
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function closeSheet() {
  if (!sheet.open) return;
  if (CALM()) return sheet.close();
  sheet.classList.add("bye"); setTimeout(() => { sheet.classList.remove("bye"); sheet.close(); }, 170);
}
async function copy(text, ok) { try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast("Kopieren ging nicht. Text gedrückt halten und kopieren."); } }
async function share(data, ok) {
  if (navigator.share && !PREVIEW) { try { await navigator.share(data); return; } catch (e) { if (e.name === "AbortError") return; } }
  copy([data.text, data.url].filter(Boolean).join("\n"), ok);
}
function go(screen, code = V.code, dir = "in") {
  const inTable = ["table", "entry", "rules", "lexikon"].includes(screen);
  V.screen = screen; V.code = inTable ? code : null;
  if (store.dbUrl && store.watching !== V.code) V.code ? store.watch(V.code) : (store.watching = null, store.unwatch());
  render(dir); scrollTo(0, 0);
}
function live() { const el = $("#sync"); if (V.screen === "table" && el) el.innerHTML = syncHtml(); }
function syncHtml() {
  const n = store.pending(V.code).length;
  const [c, t] = store.full ? ["bad", "Speicher voll, Neues geht verloren"] : { local: ["", "Nur auf diesem Gerät"], wait: ["", "Verbinde …"], ok: ["ok", n ? "Wird hochgeladen …" : "Für alle aktuell"], offline: ["bad", n ? `Offline, ${n} ${n === 1 ? "Eintrag wartet" : "Einträge warten"}` : "Offline"] }[store.status];
  return `<i class="${c}"></i>${t}`;
}

/** Neue Einträge sind da, von hier oder von einem anderen Handy. */
function changed(code, fresh) {
  cache.delete(code);
  const other = fresh.filter((e) => e.d !== me.dev);
  if (other.length && code === V.code && other.length < 4 && V.loaded === code) { const e = other.at(-1); toast(`${e.n} ${describe(e, state(code)).what}`, 4500); }
  if (code === V.code) V.loaded = code;
  if (V.screen === "home" || (V.screen === "table" && code === V.code)) render();
}
function add(t, p, code = V.code) { const e = store.add(code, t, p); cache.delete(code); return e; }
const seen = (code) => disk.get("seen." + code, 0);
const unread = (code) => { const s = seen(code); return [...store.events(code).values()].filter((e) => e.ts > s && e.d !== me.dev); };
const markSeen = (code) => disk.set("seen." + code, Math.max(seen(code), ...[...store.events(code).values()].map((e) => e.ts || 0)));

// ---------- Texte zu Spielen und Log ----------
function gameTitle(g, st) {
  if (st.game !== "doko") return g.win.length ? `${names(st, g.win)} ${g.win.length > 1 ? "gewinnen" : "gewinnt"}` : word(st);
  if (isSolo(g)) return `${who(st, g.re[0])} ${g.winner === "re" ? "gewinnt" : "verliert"} ${g.solo === "fleischlos" ? "Fleischlos" : "ein " + (SOLI.find((s) => s.id === g.solo)?.name || "Solo").replace("Stilles", "stilles")}`;
  return `${names(st, winners(g, st))} gewinnen`;
}
const gameSub = (g, st) => [st.game === "doko" ? (g.winner === "re" ? "Re" : "Kontra") : "", g.kind === "hochzeit" ? "Hochzeit" : g.kind === "armut" ? "Armut" : "", g.low ? LOW[g.low] : "", g.bock ? "Bock" : ""].filter(Boolean).join(" · ");
const ptsText = (g, st) => [...g.scores].map(([id, v]) => `${who(st, id)} ${show(st, v)}`).join(", ");
const ptsHtml = (g, st) => `<div class="pts">${[...g.scores].sort((a, b) => b[1] - a[1]).map(([id, v]) => `<div>${ava(P(st, id))}<span>${esc(who(st, id))}</span><b class="${tone(st, v)}">${show(st, v)}</b></div>`).join("")}</div>`;
function asGame(e, st) {
  const s = e?.p && typeof e.p === "object" ? e.p : {};
  const scores = new Map(Object.entries(s.scores || {}).filter(([id, v]) => st.players.has(id) && Number.isFinite(v)));
  const l = (v) => (Array.isArray(v) ? v.filter((id) => st.players.has(id)) : []);
  return { ...s, scores, re: l(s.re), active: l(s.active), win: l(s.win) };
}
function cfgDiff(i) {
  const a = i.cfg, b = i.cfg2, out = [];
  if (!a || !b) return "";
  if (i.name !== i.name2) out.push(`Name: ${i.name2}`);
  const label = (id) => rule(id)?.name || id;
  for (const id of b.on) if (!a.on.includes(id)) out.push(label(id) + " an");
  for (const id of a.on) if (!b.on.includes(id)) out.push(label(id) + " aus");
  if (a.count !== b.count) out.push(b.count === "pm" ? "Plus-Minus" : "nur Pluspunkte");
  if (a.ansage !== b.ansage) out.push(b.ansage === "doppelt" ? "Ansagen verdoppeln" : "Ansagen bringen 2 Punkte");
  if (a.pflicht !== b.pflicht) out.push(`Pflichtsoli: ${b.pflicht}`);
  if (a.per !== b.per) out.push(b.per === "gesamt" ? "Pflichtsolo insgesamt" : "Pflichtsolo pro Abend");
  if (a.mode !== b.mode) out.push(MODES.find((m) => m.id === b.mode).name);
  return out.join(", ");
}
function describe(e, st) {
  const p = e.p && typeof e.p === "object" ? e.p : {};
  const line = (g) => `${gameTitle(g, st)}: ${ptsText(g, st)}`;
  const ref = () => { const r = st.byId.get(p.ref); return r ? line(asGame(r, st)) : ""; };
  const ln = () => names(st, (Array.isArray(p.lineup) ? p.lineup : []).filter((id) => st.players.has(id)));
  switch (e.t) {
    case "create": return { what: "hat die Spielrunde angelegt" };
    case "join": return { what: "ist beigetreten" };
    case "player": {
      const old = st.info.get(e.id)?.old;
      if (!old) return { what: p.u && p.name === e.n ? "spielt jetzt mit" : `hat ${p.name} dazugeholt` };
      if (p.u && p.u !== old.u) return { what: old.name === p.name ? `spielt hier als ${old.name}` : `spielt hier als ${old.name} und heißt jetzt ${p.name}` };
      const out = [];
      if (old.name !== p.name) out.push(`hat ${old.name} in ${p.name} umbenannt`);
      if ("av" in p && (p.av ?? null) !== old.av) out.push(out.length ? "das Bild geändert" : `hat das Bild von ${p.name} geändert`);
      return { what: out.join(" und ") || `hat ${p.name} bearbeitet` };
    }
    case "session": return { what: "hat einen neuen Abend gestartet", more: ln() };
    case "lineup": return { what: "hat geändert, wer am Tisch sitzt", more: ln() };
    case "cfg": return { what: st.game === "doko" ? "hat die Regeln geändert" : "hat Einstellungen geändert", more: cfgDiff(st.info.get(e.id) || {}) };
    case "game": {
      const it = st.game === "doko" ? "ein Spiel" : "eine Partie", old = p.replaces && st.byId.get(p.replaces);
      return { what: `hat ${it} ${old ? "korrigiert" : "eingetragen"}`, more: old ? `Vorher: ${line(asGame(old, st))}. Jetzt: ${line(asGame(e, st))}` : line(asGame(e, st)), game: true };
    }
    case "void": return { what: "hat einen Eintrag gelöscht", more: ref() };
    case "restore": return { what: "hat einen Eintrag wiederhergestellt", more: ref() };
    default: return { what: "hat etwas gemacht, das diese App-Version nicht kennt" };
  }
}

// ---------- Bildschirme ----------
const HERO = [["B", "c"], ["10", "h"], ["D", "c"], ["D", "s"], ["A", "d"]];
const screens = {
  home() {
    const codes = store.codes();
    if (!me.name) return `<div class="hero">${fan(HERO, "deal")}<h1 class="xl">Stichfest</h1><p class="lead">Der Punktezettel für Doppelkopf und eure anderen Spiele.</p>${B("profile", null, "Los geht’s", "btn")}</div>`;
    const boxes = codes.map((code) => {
      const st = state(code), s = currentSession(st), nw = unread(code).length, c = cover(kind(st), st.title);
      const crew = (s?.lineup || []).slice(0, 6).map((id) => ava(P(st, id))).join("");
      return B("open", code, `${c.html}<span class="in"><span class="t">${esc(st.name || "Spielrunde")}</span><span class="s">${esc([st.name === st.title ? "" : st.title, st.games.length ? words(st, st.games.length) : "Noch kein Spiel"].filter(Boolean).join(" · "))}</span><span class="crew">${crew}</span></span>${nw ? `<span class="new">${nw} neu</span>` : ""}`, "box", `style="--bg:${c.bg}"`);
    }).join("");
    return `<header class="bar home"><span class="logo">Stichfest</span>${B("profile", null, `<span>${esc(me.name)}</span>${ava(me)}`, "me", 'aria-label="Dein Profil"')}</header>
      ${codes.length ? `<h1>Eure Spielrunden</h1><div class="boxes">${boxes}</div>` : `<div class="hero">${fan(HERO, "deal")}<h1 class="xl">Hallo ${esc(me.name)}!</h1><p class="lead">Leg eure erste Spielrunde an.</p></div>`}
      ${B("new", null, icon("i-plus") + "Neue Spielrunde", "btn")}
      ${B("code", null, "Ich habe einen Einladungscode", "btn2 wide")}
      ${IOS && !INSTALLED && !PREVIEW ? B("install", null, `${icon("i-share")}<span class="g"><b>Als App auf den Home-Bildschirm</b><small>Sonst löscht Safari nach einiger Zeit alles.</small></span>${go1}`, "row solo") : ""}
      ${B("wish", null, "Ein Spiel für die App vorschlagen", "link light")}`;
  },

  profil() {
    const p = V.prof, first = !me.name;
    return `${bar("home")}<h1>${first ? "Wer bist du?" : "Dein Profil"}</h1><p class="lead">${first ? "Name und Bild gelten für alle deine Spielrunden." : "Änderungen gelten in allen deinen Spielrunden."}</p>
      <div class="bigav">${ava({ name: p.name || "?", av: p.av }, "huge")}</div>
      <form data-f="profil"><div class="panel"><label for="p-me">Name</label><input type="text" id="p-me" maxlength="30" value="${esc(p.name)}" autocomplete="given-name" autocapitalize="words" enterkeyhint="done" placeholder="Zum Beispiel Anna">
      <label style="margin-top:22px">Bild</label>${avPicker(p.av)}</div><button class="btn">${first ? "Fertig" : "Speichern"}</button></form>`;
  },

  join() {
    const c = V.join, first = IOS && !INSTALLED;
    return `${bar("home")}<h1>Du bist eingeladen!</h1>
      ${first ? `<p class="lead">Leg die App zuerst auf den Home-Bildschirm, dann bleibt alles gespeichert.</p><div class="panel">${installSteps()}<p class="sub" style="margin-top:16px">Falls die App dort nach dem Code fragt:</p><div class="code">${showCode(c)}</div></div>${B("join", c, "Lieber hier im Browser beitreten", "btn2 wide")}`
        : `<p class="lead">Du kannst dann mitlesen und selbst eintragen. Dein Name steht bei allem dabei.</p>${B("join", c, "Mitmachen", "btn")}`}`;
  },

  new() {
    const f = V.form, s = f.steps[V.step];
    return `${bar("f-back", steps(f.steps.length, V.step))}${newSteps[s](f)}`;
  },

  rules() {
    const f = V.form, st = state();
    return `${bar("table")}<h1>${st.game === "doko" ? "Eure Regeln" : "Einstellungen"}</h1><p class="lead">Schon eingetragene ${st.game === "doko" ? "Spiele" : "Partien"} behalten ihre Punkte.</p>
      ${st.game === "doko" ? rulesEditor(f.cfg) : `<h2>Wer liegt vorne?</h2>${modePick(f.cfg.mode, st.title)}`}
      <div class="panel"><label for="f-name">Name der Spielrunde</label><input type="text" id="f-name" maxlength="40" value="${esc(f.name)}"></div>${B("rules-save", null, "Speichern", "btn")}`;
  },

  lexikon() {
    return `${bar("table")}<h1>Regel-Lexikon</h1><div class="search">${icon("i-search")}<input type="text" id="q" value="${esc(V.q)}" placeholder="Zum Beispiel Fuchs" aria-label="Regel suchen" autocomplete="off"></div><div id="hits">${lexHits()}</div>`;
  },

  table() {
    const st = state(), nw = unread(V.code).length;
    const tab = (id, ic, l, badge = "") => B("tab", id, `<span class="pill">${icon(ic)}</span>${l}${badge}`, "", V.tab === id ? 'aria-current="page"' : "");
    const h = { stand: st.name, hist: "Verlauf", log: "Log", more: "Mehr" }[V.tab];
    return `${bar("home", `<span id="sync" class="sync">${syncHtml()}</span>`, B("invite", null, icon("i-invite") + "Einladen", "invite"))}
      <h1 class="${h.length > 16 ? "long" : ""}">${esc(h)}</h1>${tabs[V.tab](st)}
      <nav aria-label="Bereiche"><div>${tab("stand", "i-rank", "Tabelle")}${tab("hist", "i-hist", "Verlauf")}${B("entry", null, icon("i-plus"), "add", `aria-label="${word(st)} eintragen"`)}${tab("log", "i-log", "Log", nw && V.tab !== "log" ? `<span class="badge">${nw}</span>` : "")}${tab("more", "i-more", "Mehr")}</div></nav>`;
  },

  entry() { return state().game === "doko" ? entryDoko() : entryCustom(); },
};

const avPicker = (av) => `<div class="heads">${B("av-photo", null, icon("i-cam") + "Foto", "photo")}${B("av", "", "Aa", "aa", `aria-pressed="${!av}" aria-label="Anfangsbuchstabe"`)}${HEADS.map(([t, l]) => `<h3>${t}</h3>${l.map(([h, name]) => B("av", "k:" + h, `<img src="koepfe/${h}.webp" alt="">`, "", `aria-pressed="${av === "k:" + h}" aria-label="${name}"`)).join("")}`).join("")}</div>`;
/** Bei fertigen Spielen ist „wenig ist gut“ nie richtig. Nur wer es früher schon gewählt hat, sieht es noch. */
const modePick = (m, title) => `<div class="choices">${MODES.filter((x) => x.id !== "low" || m === "low" || !GAMES.some((g) => g.title === title)).map((x) => B("f-mode", x.id, `<span class="g"><b>${esc(x.name)}</b><small>${esc(x.hint)}</small></span><i class="dot"></i>`, "choice", `aria-pressed="${m === x.id}"`)).join("")}</div>`;
const installSteps = () => `<ol class="how"><li>In Safari auf <b>Teilen</b> tippen, das Kästchen mit dem Pfeil. Bei neueren iPhones steckt es hinter den drei Punkten.</li><li><b>Zum Home-Bildschirm</b> wählen, dann <b>Hinzufügen</b>.</li><li>Die App ab jetzt über das neue Symbol öffnen.</li></ol>`;

// ---------- Neue Spielrunde, Schritt für Schritt ----------
const STEPS = { doko: ["game", "rules"], own: ["game", "title", "finish"], known: ["game", "finish"] };
const newSteps = {
  game: () => { const d = cover("doko"); return `<h1>Was spielt ihr?</h1><div class="boxes">
      ${B("f-game", "doko", `${d.html}<span class="in"><span class="t">Doppelkopf</span><span class="s">Mit Regeln, Solo und Bockrunde</span></span>`, "box", `style="--bg:${d.bg}"`)}</div>
      <div class="boxes grid">${GAMES.map((g) => { const c = cover(g.id); return B("f-game", g.id, `${c.html}<span class="in"><span class="t">${esc(g.title)}</span></span>`, "box small", `style="--bg:${c.bg}"`); }).join("")}</div>
      ${B("f-game", "own", icon("i-plus") + "Ein anderes Spiel", "btn2 wide")}`; },
  title: (f) => `<h1>Wie heißt das Spiel?</h1><form data-f="title"><div class="panel"><label for="f-title">Name des Spiels</label><input type="text" id="f-title" maxlength="40" value="${esc(f.title)}" autocomplete="off" enterkeyhint="next"></div><button class="btn">Weiter</button></form>`,
  rules: (f) => `<h1>Welche Regeln gelten?</h1><div class="choices">${Object.entries(PRESETS).map(([k, p]) => B("f-preset", k, `<span class="g"><b>${esc(p.name)}</b><small>${esc(p.hint)}</small></span><i class="dot"></i>`, "choice", `aria-pressed="${f.preset === k}"`)).join("")}</div>
      ${B("f-more", null, `${icon(f.more ? "i-up" : "i-down")}${f.more ? "Einzelheiten ausblenden" : "Regeln einzeln einstellen"}`, "link light")}${f.more ? rulesEditor(f.cfg) : ""}${finishName(f, "Zum Beispiel Freitagsrunde")}`,
  finish: (f) => `<h1>Wer liegt vorne?</h1><p class="lead">So wird die Tabelle sortiert.</p>${modePick(f.cfg.mode, f.title)}${finishName(f, f.title)}`,
};
const finishName = (f, ph) => `<div class="panel"><label for="f-name">Name der Spielrunde</label><input type="text" id="f-name" maxlength="40" value="${esc(f.name)}" placeholder="${esc(ph)}"></div>${B("f-save", null, "Spielrunde anlegen", "btn")}`;
/** Leute aus anderen Spielrunden, damit man sie nicht neu tippen muss. */
function recent() { const m = new Map(); for (const c of store.codes()) for (const p of state(c).players.values()) if (p.u !== me.id && (!m.has(p.name.toLowerCase()) || p.av)) m.set(p.name.toLowerCase(), { name: p.name, av: p.av }); return [...m.values()]; }

function rulesEditor(cfg) {
  const q = (id) => B("info", id, "?", "q", `aria-label="Was heißt das?"`);
  const line = (r) => `<div class="rule">${B("info", r.id, `${card(r.card)}<span class="g"><b>${esc(r.name)}</b><small>${esc(r.short)}</small></span><span class="q">?</span>`, "", `aria-label="${esc(r.name)} erklären"`)}${B("f-rule", r.id, '<span class="sw"></span>', "", `role="switch" aria-checked="${cfg.on.includes(r.id)}" aria-label="${esc(r.name)}"`)}</div>`;
  return `<div class="panel opts"><div><b>Punkte ${q("pm")}</b>${seg("f-count", cfg.count, [["pm", "Plus und Minus"], ["plus", "Nur Plus"]])}</div>
      <div><b>Re und Kontra ${q("verdoppeln")}</b>${seg("f-ansage", cfg.ansage, [["plus2", "Je 2 Punkte"], ["doppelt", "Verdoppeln"]])}</div>
      <div><b>Pflichtsoli je Person ${q("pflicht")}</b>${seg("f-pflicht", String(cfg.pflicht), [["0", "0"], ["1", "1"], ["2", "2"], ["3", "3"]])}${cfg.pflicht ? seg("f-per", cfg.per, [["abend", "Jeden Abend"], ["gesamt", "Insgesamt"]]) : ""}</div></div>
    ${CATS.filter((c) => c.hint).map((c) => { const l = switches(c.id), n = l.filter((r) => cfg.on.includes(r.id)).length, open = V.acc === c.id; return `<div class="panel acc">${B("acc", c.id, `<span class="g"><b>${c.name}</b><small>${c.hint}</small></span><span class="count">${n} an</span>${icon(open ? "i-up" : "i-down", "go")}`, "row", `aria-expanded="${open}"`)}${open ? l.map(line).join("") : ""}</div>`; }).join("")}`;
}
function lexHits() {
  const q = V.q.trim().toLowerCase();
  const hit = RULES.filter((r) => !q || (r.name + r.short + r.text).toLowerCase().includes(q));
  if (!hit.length) return `<p class="lead">Dazu steht hier nichts. Versuch ein anderes Wort.</p>`;
  return ["grund", "wertung", "sonder", "bock", "spiel"].map((c) => {
    const l = hit.filter((r) => r.cat === c);
    return l.length ? `<h2>${CATS.find((x) => x.id === c).name}</h2><div class="panel list">${l.map((r) => row("info", r.id, card(r.card), r.name, r.short)).join("")}</div>` : "";
  }).join("");
}

// ---------- Warteraum: solange noch nichts gespielt ist ----------
const LEAST = (st) => (st.game === "doko" ? 4 : 2), MOST = (st) => (st.game === "doko" ? 8 : 24);
const waiting = (st) => !st.games.length && st.sessions.length === 1;
const inviteUrl = (code) => `${location.origin}${location.pathname}#T-${code}`;
/** Setzt jemanden ohne eigenes Handy an den Tisch. */
function seat(p) {
  const st = state(), s = currentSession(st);
  if (s.lineup.length >= MOST(st)) return toast(`Mehr als ${MOST(st)} Leute passen nicht an den Tisch.`);
  add("player", { id: shortId(), name: p.name, ...(p.av ? { av: p.av } : {}), sit: s.id }); render();
}
function lobby(st, s) {
  const doko = st.game === "doko", n = s.lineup.length, need = LEAST(st) - n, free = doko ? Math.max(0, need) : n < 6 ? 1 : 0, dealer = doko && need <= 0 ? nextDealer(st, s) : null, net = !!store.dbUrl;
  const have = new Set([...st.players.values()].map((p) => p.name.toLowerCase())), known = recent().filter((p) => !have.has(p.name.toLowerCase())).slice(0, 8);
  const hint = need > 0 && doko ? `Noch ${need === 1 ? "ein Platz" : `${need} Plätze`} frei. ` : "";
  const byHand = `<div class="panel hand"><h3>${net ? "Jemand ohne Handy dabei?" : "Wer ist dabei?"}</h3>${nameForm("seat", "l-name", "Name eingeben", "Dazu")}${known.length ? `<div class="chips">${known.map((p) => B("l-known", p.name, ava(p) + esc(p.name), "chip")).join("")}</div>` : ""}</div>`;
  const invite = net ? `${B("inv-share", inviteUrl(V.code), need > 0 ? icon("i-share") + "Link verschicken" : "Link schicken", need > 0 ? "btn" : "btn2 wide")}${B("invite", null, "QR-Code zeigen", "btn2 wide")}` : B("invite", null, icon("i-invite") + "Leute einladen", "btn2 wide");
  return `<section class="felt lobby"><div class="sech"><h2>Wer spielt mit?</h2>${n > 1 ? B("session", "edit", "Ändern", "btn3") : ""}</div>
      <div class="tisch">${s.lineup.map((id) => `<div data-flip="${esc(id)}">${ava(P(st, id), "l")}${id === dealer ? '<span class="tag gold">gibt</span>' : ""}<b>${esc(who(st, id))}</b></div>`).join("")}${'<div class="frei"><span class="av l" aria-hidden="true"></span><b>frei</b></div>'.repeat(free)}</div>
      <p class="sub">${need > 0 ? hint + (net ? "Wer dem Link folgt, sitzt automatisch hier." : "") : doko ? "Alle da! Über „Ändern“ stellt ihr ein, wer nach wem gibt." : "Ihr könnt loslegen. Später dürfen noch mehr dazukommen."}</p>
      ${doko || n < 2 ? "" : B("losen", null, icon("i-dice") + "Wer fängt an?", "btn3 mid")}</section>
    ${need > 0 ? "" : B("entry", null, doko ? "Erstes Spiel eintragen" : "Erste Partie eintragen", "btn")}
    ${net ? (need > 0 ? invite + byHand : `<div class="duo">${invite}</div>${byHand}`) : byHand + invite}`;
}

// ---------- Reiter einer Spielrunde ----------
const rangeGames = (st) => (V.range === "now" ? currentSession(st)?.games || [] : st.games);
const rangeSeg = (st) => (st.sessions.length > 1 ? seg("range", V.range, [["all", "Gesamt"], ["now", "Dieser Abend"]], "dark") : "");
const tabs = {
  stand(st) {
    const s = currentSession(st), games = rangeGames(st), doko = st.game === "doko";
    if (waiting(st)) return lobby(st, s);
    const last = s?.games.at(-1)?.e.at || s?.at || 0, old = s && s.games.length && Date.now() - last > 8 * 36e5;
    const open = new Map(pflichtOpen(st).map((o) => [o.id, o.left])), dealer = doko ? nextDealer(st, s) : null;
    const rows = standings(st, games, V.metric).filter((r) => r.games || V.range === "all");
    const played = rows.filter((r) => r.games), asWins = V.metric === "wins" || (wins(st) && V.metric === "main");
    const fv = (r) => (asWins ? n1(r.val) : show(st, r.val)), tn = (r) => (asWins ? "" : tone(st, r.val));
    const num = (r) => `<b class="num ${tn(r)}" data-num="${r.val}" data-key="${esc(r.id)}" data-sign="${!asWins && signed(st) ? 1 : ""}">${fv(r)}</b>`;
    const n = Math.min(3, played.length), pod = played.slice(0, n), rest = rows.filter((r) => !pod.includes(r));
    const lone = pod.filter((r) => r.rank === 1).length === 1;
    const place = (r) => B("person", r.id, `<span class="who">${r.rank === 1 && lone ? winIcon(kind(st)) : ""}${ava(r, "xl")}<span class="nm">${esc(r.name)}</span></span><span class="blk">${num(r)}<i>${r.rank}</i></span>`, `pl r${r.rank}`, `data-flip="${esc(r.id)}"`);
    const table = s ? `<section class="felt"><div class="sech"><h2>${esc(sDay(s))} am Tisch</h2>${B("session", "edit", "Ändern", "btn3")}</div>
      <div class="tisch">${s.lineup.map((id) => `<div>${ava(P(st, id), "l")}${id === dealer ? '<span class="tag gold">gibt</span>' : ""}<b>${esc(who(st, id))}</b>${open.get(id) ? `<span class="solo">Solo fehlt${open.get(id) > 1 ? " " + open.get(id) + "×" : ""}</span>` : ""}</div>`).join("")}</div>
      ${doko && st.cfg.pflicht && ![...open.values()].some(Boolean) ? '<p class="sub">Alle Pflichtsoli sind gespielt.</p>' : ""}${doko || s.lineup.length < 2 ? "" : B("losen", null, icon("i-dice") + "Wer fängt an?", "btn3 mid")}</section>` : "";
    return `${old ? `<div class="banner">${icon("i-moon")}<span class="g"><b>Neuer Abend?</b><small>Zuletzt gespielt: ${esc(sDay(s))}</small></span>${B("session", "new", "Starten", "btn3 dark")}</div>` : ""}
      ${doko && !old && s?.bockLeft ? `<div class="banner bock"><span class="x2">×2</span><span class="g"><b>Bockrunde</b><small>${s.bockLeft === 1 ? "Noch 1 Spiel zählt" : `Die nächsten ${s.bockLeft} Spiele zählen`} doppelt</small></span></div>` : ""}
      ${games.length ? `${rangeSeg(st)}<div class="tabs2">${(wins(st) ? [["main", "Siege"], ["pts", "Punkte"], ["avg", "Schnitt"]] : [["main", "Punkte"], ["avg", "Schnitt"], ["wins", "Siege"]]).map(([v, l]) => B("metric", v, l, "", `aria-pressed="${V.metric === v}"`)).join("")}</div>
        <div class="podium n${n}">${pod.map(place).join("")}</div>
        ${rest.length ? `<div class="panel list">${rest.map((r) => B("person", r.id, `<span class="rk">${r.rank ?? "–"}</span>${ava(r)}<span class="g"><b>${esc(r.name)}</b><small>${r.games ? `${words(st, r.games)}, ${r.wins} gewonnen` : "noch nicht dabei"}</small></span>${r.games ? num(r) : ""}`, "row st", `data-flip="${esc(r.id)}"`)).join("")}</div>` : ""}`
      : `<div class="empty">${doko ? fan([["9", "d"], ["K", "h"], ["A", "s"]], "sm") : hero(kind(st))}<p class="lead">${V.range === "now" ? "Heute steht hier noch nichts." : `Noch ${doko ? "kein Spiel" : "keine Partie"} eingetragen.`}</p><p class="sub">Das rote Plus unten trägt ${doko ? "ein Spiel" : "eine Partie"} ein.</p></div>${V.range === "now" ? rangeSeg(st) : ""}`}
      ${table}${games.length ? `<div class="duo">${B("recap", null, icon("i-crown") + "Rückblick", "btn2 wide")}${B("share-stand", null, icon("i-share") + "Verschicken", "btn2 wide")}</div>` : ""}`;
  },

  hist(st) {
    const games = rangeGames(st);
    if (!st.games.length) return `<p class="lead">Hier seht ihr nach ${st.game === "doko" ? "dem ersten Spiel" : "der ersten Partie"} eine Kurve und alle Ergebnisse.</p>`;
    const ss = (V.range === "now" ? [currentSession(st)] : st.sessions).filter((s) => s.games.length).reverse(), data = games.length ? series(st, games) : new Map();
    const val = (g) => (st.game === "doko" ? n1(Math.abs(+g.value || 0)) : wins(st) ? icon("i-crown") : n1(Math.max(...g.scores.values())));
    return `${rangeSeg(st)}${games.length ? `<div class="panel chart" id="chart"><div class="legend">${[...data.keys()].map((id) => `<span><i style="background:${colorOf(P(st, id))}"></i>${esc(who(st, id))}</span>`).join("")}</div><svg class="plot" tabindex="0" role="img" aria-label="Punkteverlauf. Mit den Pfeiltasten durch die Spiele gehen."></svg><div class="tip" hidden></div></div>` : ""}
      ${ss.map((s) => `<h2>${esc(sDay(s))}</h2><div class="panel list">${[...s.games].reverse().map((g) => B("game", g.id, `<span class="tile ${g.bock ? "gold" : ""}">${val(g)}</span><span class="g"><b>${esc(gameTitle(g, st))}</b><small>${esc([`${word(st)} ${g.no}`, gameSub(g, st), g.note ? `„${g.note}“` : ""].filter(Boolean).join(" · "))}</small></span><span class="crew">${winners(g, st).slice(0, 3).map((id) => ava(P(st, id))).join("")}</span>`, "row")).join("")}</div>`).join("")}`;
  },

  log(st) {
    const list = [...[...store.events(V.code).values()].filter((e) => e.bad), ...[...st.log].reverse()];
    let day = "", out = "";
    for (const e of list) {
      const d = describe(e, st), dead = d.game && st.dead.get(e.id), t = e.ts || e.at, dd = dayOf(t);
      if (dd !== day) { out += `${day ? "</div>" : ""}<h2>${esc(dd)}</h2><div class="panel list log">`; day = dd; }
      const author = P(st, st.byDev.get(e.d)) || [...st.players.values()].find((p) => p.name === e.n) || { name: e.n };
      const inner = `${ava(author)}<span class="g"><span class="what"><b>${esc(e.n)}</b> ${esc(d.what)}</span>${d.more ? `<small>${esc(d.more)}</small>` : ""}${dead ? `<span class="tag line">${dead.t === "game" ? "später korrigiert" : "gelöscht"}</span>` : ""}${V.fresh.includes(e.id) ? '<span class="tag red">neu</span>' : ""}${e.bad ? '<span class="tag red">vom Server abgelehnt</span>' : ""}</span><time>${TIME.format(t)}</time>`;
      out += d.game && !e.bad ? B("logged", e.id, inner, `row${dead ? " dead" : ""}`) : `<div class="row flat">${inner}</div>`;
    }
    return `<p class="lead">Wer hat wann was eingetragen? Hier lässt sich nichts entfernen.</p>${out}</div>`;
  },

  more(st) {
    const doko = st.game === "doko";
    return `<h2>Leute</h2><div class="panel list">${row("invite", null, icon("i-invite", "sq"), "Leute einladen", "Link, Code oder QR-Code")}${row("session", "edit", icon("i-chair", "sq"), "Wer sitzt am Tisch?", "Dazuholen oder aussetzen lassen")}${row("session", "new", icon("i-moon", "sq"), "Neuen Abend starten", "Die Punkte laufen weiter")}</div>
      <h2>${doko ? "Doppelkopf" : esc(st.title)}</h2><div class="panel list">${row("rules", null, icon("i-sliders", "sq"), doko ? "Eure Regeln" : "Name und Wertung", doko ? `${RULES.filter((r) => r.sw && st.cfg.on.includes(r.id)).length} Regeln eingeschaltet` : MODES.find((m) => m.id === st.cfg.mode).name)}${doko ? row("lexikon", null, icon("i-book", "sq"), "Regel-Lexikon", "Was war noch mal ein Fuchs?") : ""}</div>
      ${B("leave", null, "Von diesem Handy entfernen", "link light")}`;
  },
};
// ---------- Eintragen ----------
function newDraft(st, g) {
  const s = g ? g.sess : currentSession(st);
  const base = { s: s.id, lu: s.lineup.join(), base: s.games.at(-1)?.id || null, known: s.games.map((x) => x.id), note: g?.note || "", replaces: g?.id || null };
  if (st.game === "doko") {
    if (g) return { ...base, tn: g.tn || 4, dealer: g.dealer, active: [...g.active], kind: g.kind, solo: g.solo || null, re: [...g.re], winner: g.winner, low: g.low || 0, ansage: { re: 0, kontra: 0, ...g.ansage }, sp: structuredClone(g.sp || {}), extra: g.extra || 0, direct: !!g.direct, value: g.value0 ?? 1, bock: !!g.bock, trigSet: Object.fromEntries((g.trig || []).map((t) => [t, true])) };
    const dealer = nextDealer(st, s);
    return { ...base, tn: s.lineup.length, dealer, active: defaultActive(s.lineup, dealer), kind: "normal", solo: null, re: [], winner: null, low: 0, ansage: { re: 0, kontra: 0 }, sp: {}, extra: 0, direct: false, value: 1, bock: s.bockLeft > 0, trigSet: {} };
  }
  const pts = {}, inn = {};
  for (const id of g ? new Set([...g.scores.keys(), ...s.lineup]) : s.lineup) { pts[id] = g?.scores.has(id) ? String(g.scores.get(id)).replace(".", ",") : ""; inn[id] = g ? g.scores.has(id) : true; }
  return { ...base, pts, inn, win: g ? [...g.win] : [], manual: !!g };
}
const keepDraft = () => disk.set("draft." + V.code, V.draft);
function calc(d, st) {
  const r = score(d, st.cfg);
  const auto = d.winner ? autoTriggers(d, r.value, st.cfg) : [];
  const trig = TRIGGERS.map((t) => t.id).filter((id) => st.cfg.on.includes(id) && (d.trigSet[id] ?? auto.includes(id)));
  return { ...r, trig };
}
const whoMissing = (d) => { const w = d.winner; d.winner = "re"; const m = missing(d); d.winner = w; return m; };
const entryNo = (d, st) => { const s = st.sessions.find((x) => x.id === d.s), g = d.replaces && st.games.find((x) => x.id === d.replaces); return g ? `${word(st)} ${g.no} korrigieren` : `${word(st)} ${(s?.games.length || 0) + 1}`; };

function entryDoko() {
  const st = state(), d = V.draft, solo = isSolo(d), m0 = whoMissing(d), miss = missing(d), r = calc(d, st);
  const kontra = d.active.filter((id) => !d.re.includes(id));
  const save = B("e-save", null, d.replaces ? "Korrektur speichern" : "Speichern", "btn", miss ? "disabled" : "");
  const winIds = d.winner === "re" ? d.re : kontra;
  const total = miss ? "" : `<div class="sum"><b class="num" data-num="${r.value}" data-key="sum" data-sign="1">${plus(r.value)}</b><span class="g"><b>${esc(solo && d.winner === "re" ? `${who(st, d.re[0])} bekommt das Dreifache` : `für ${names(st, winIds)}`)}</b><small>${esc(r.items.map((i) => `${i.label} ${plus(i.pts)}`).join(", ") + r.mult.map((m) => `, ${m.label} × ${m.x}`).join(""))}</small></span></div>`;
  const foot = [
    B("e-step", 1, m0 && d.re.length ? m0 : "Weiter", "btn", m0 ? "disabled" : ""),
    total + B("e-step", 2, "Weiter", "btn", miss ? "disabled" : ""),
    total + save,
  ][V.step];
  return `<div class="entry">${bar(V.step ? "e-back" : "entry-close", steps(3, V.step, "e-step", ["Wer", "Ergebnis", "Extras"]), "")}
    <p class="kick">${esc(entryNo(d, st))}${d.bock ? ' <span class="tag gold">Bock, zählt doppelt</span>' : ""}</p>${entrySteps[V.step](st, d, { solo, kontra, r })}</div><div class="save"><div>${foot}</div></div>`;
}
const stepper = (a, v) => `<div class="step">${B(a, -1, icon("i-minus"), "", 'aria-label="weniger"')}<output>${plus(v)}</output>${B(a, 1, icon("i-plus"), "", 'aria-label="mehr"')}</div>`;
const entrySteps = [
  (st, d, { solo }) => {
    const s = st.sessions.find((x) => x.id === d.s), pool = [...new Set([...s.lineup, ...d.active])], out = pool.filter((id) => !d.active.includes(id));
    const open = new Set(pflichtOpen(st).filter((o) => o.left).map((o) => o.id));
    const K = { normal: ["D", "c"], hochzeit: ["K", "h"], armut: ["9", "d"], solo: ["D", "s"] };
    return `<h1>${solo ? "Wer spielt solo?" : "Wer war Re?"}</h1>
      <div class="kinds">${KINDS.map((k) => B("e-kind", k.id, `${card(K[k.id])}<b>${k.name}</b>`, "", `aria-pressed="${d.kind === k.id}"`)).join("")}</div>
      ${solo ? `<div class="chips">${SOLI.map((x) => chip("e-solo", x.id, d.solo === x.id, esc(x.name))).join("")}</div>${d.solo === "still" ? '<p class="sub">Ein stilles Solo zählt nicht als Pflichtsolo.</p>' : ""}` : ""}
      <div class="folk">${d.active.map((id) => { const on = d.re.includes(id); return B("e-re", id, `${ava(P(st, id), "l")}<b>${esc(who(st, id))}</b><small>${on ? "Re" : solo && open.has(id) ? "Solo fehlt noch" : d.re.length === (solo ? 1 : 2) ? "Kontra" : "&nbsp;"}</small>${on ? card(solo ? ["D", "s"] : ["D", "c"], "given") : ""}`, "", `aria-pressed="${on}"`); }).join("")}</div>
      ${pool.length > 4 ? `<h2>Wer hat ausgesetzt?</h2><div class="chips">${pool.map((id) => chip("e-act", id, out.includes(id), ava(P(st, id)) + esc(who(st, id)))).join("")}</div>` : ""}
      <label class="inline" for="dealer">Gegeben hat<select id="dealer" data-c="dealer">${pool.map((id) => `<option value="${esc(id)}"${id === d.dealer ? " selected" : ""}>${esc(who(st, id))}</option>`).join("")}</select></label>
      ${B("info", solo ? "soli" : "reko", solo ? "Welche Soli gibt es?" : "Was heißt Re?", "link light")}`;
  },
  (st, d, { solo, kontra }) => `<h1>Wer hat gewonnen?</h1>
      <div class="duel">${[["re", "Re", d.re], ["kontra", "Kontra", kontra]].map(([w, l, ids]) => B("e-win", w, `<span class="crew">${ids.map((id) => ava(P(st, id), "l")).join("")}</span><b>${solo && w === "re" ? "Solo" : l}</b><small>${esc(names(st, ids))}</small>${d.winner === w ? icon("i-crown", "crown") : ""}`, "", `aria-pressed="${d.winner === w}"`)).join("")}</div>
      ${d.direct ? `<div class="panel line"><span class="g"><b>Spielwert</b><small>Ohne Bock${solo ? " und ohne das Dreifache fürs Solo" : ""}</small></span>${stepper("e-val", d.value)}</div>${B("e-direct", "0", "Doch lieber ausrechnen lassen", "link light")}`
      : `<h2>Wie viele Augen hatten die Verlierer?</h2><div class="low">${[["ab", "90"], ["unter", "90"], ["unter", "60"], ["unter", "30"], ["kein", "Stich"]].map(([a, b], i) => B("e-low", i, `<small>${a}</small><b>${b}</b>`, "", `aria-pressed="${d.low === i}"`)).join("")}</div>${B("e-direct", "1", "Punkte selbst eintragen", "link light")}`}`,
  (st, d, { solo, r }) => {
    const sp = SPECIALS.filter((x) => st.cfg.on.includes(x.id)), tr = TRIGGERS.filter((t) => st.cfg.on.includes(t.id));
    const cnt = (x, w) => { const v = d.sp[x.id]?.[w] || 0; return B("e-sp", x.id + ":" + w, v || "0", v ? "on" : "", `aria-label="${esc(x.name)} für ${w === "re" ? "Re" : "Kontra"}: ${v}. Antippen zählt hoch."`); };
    const ans = (w, l) => `<label for="ans-${w}">${l}<select id="ans-${w}" data-c="ans:${w}">${["nichts", l, ...ABSAGE].map((t, i) => `<option value="${i}"${d.ansage[w] === i ? " selected" : ""}>${t}</option>`).join("")}</select></label>`;
    return `<h1>Gab es Extras?</h1><p class="lead">Wenn nicht, einfach speichern.</p>
      ${d.direct ? "" : `<h2>Angesagt ${B("info", "ansagen", "?", "q", 'aria-label="Ansagen erklären"')}</h2><div class="panel two">${ans("re", "Re")}${ans("kontra", "Kontra")}</div>
      ${!solo && sp.length ? `<h2>Sonderpunkte</h2><div class="panel sps"><div class="sp"><small>Antippen zählt hoch</small><small>Re</small><small>Kontra</small></div>${sp.map((x) => `<div class="sp">${B("info", x.id, `${card(rule(x.id).card)}<b>${esc(x.name)}</b>`, "nm")}${cnt(x, "re")}${cnt(x, "kontra")}</div>`).join("")}</div>` : ""}
      <div class="panel line"><span class="g"><b>Extrapunkte</b><small>Für eigene Hausregeln</small></span>${stepper("e-ex", d.extra)}</div>`}
      <h2>Bockrunde ${B("info", "bockrunde", "?", "q", 'aria-label="Bockrunde erklären"')}</h2>${tr.length ? `<p class="sub">Was davon ist passiert? Dann zählen die nächsten ${d.tn} Spiele doppelt.</p><div class="chips">${tr.map((t) => chip("e-trig", t.id, r.trig.includes(t.id), esc(t.name))).join("")}</div>` : ""}
      <button type="button" class="panel line" data-a="e-bock" role="switch" aria-checked="${d.bock}"><span class="g"><b>Dieses Spiel zählt doppelt</b></span><span class="sw"></span></button>
      <div class="panel"><label for="note">Notiz</label><input type="text" id="note" maxlength="120" value="${esc(d.note)}" autocomplete="off" placeholder="Wenn ihr wollt"></div>`;
  },
];

const val = (s) => { const v = parseFloat(String(s).replace("−", "-").replace(",", ".")); return Number.isFinite(v) ? v : null; };
function calcCustom(d, st) {
  const mode = st.cfg.mode, ids = Object.keys(d.pts).filter((id) => d.inn[id] && st.players.has(id));
  const vals = ids.map((id) => val(d.pts[id])), have = vals.filter((v) => v != null);
  let win = d.win.filter((id) => ids.includes(id));
  if (!d.manual || mode !== "wins") { const best = mode === "low" ? Math.min(...have) : Math.max(...have); win = have.length ? ids.filter((id, i) => vals[i] === best) : win; }
  let miss = null;
  if (ids.length < 2) miss = "Mindestens zwei Leute müssen mitspielen";
  else if (mode !== "wins" && have.length < ids.length) miss = `Punkte fehlen: ${names(st, ids.filter((id, i) => vals[i] == null))}`;
  else if (!win.length) miss = "Wer hat gewonnen? Krone antippen";
  return { ids, win, miss, scores: Object.fromEntries(ids.map((id, i) => [id, vals[i] ?? 0])) };
}
const customLabel = (r, st, d) => r.miss || (d.replaces ? "Korrektur speichern" : "Speichern");
function entryCustom() {
  const st = state(), d = V.draft, r = calcCustom(d, st), w = wins(st);
  return `<div class="entry">${bar("entry-close", `<span class="sync">${esc(st.title)}</span>`)}<p class="kick">${esc(entryNo(d, st))}</p><h1>Wie ging es aus?</h1>
    <p class="lead">${w ? "Krone antippen für den Sieg. Punkte dürft ihr dazuschreiben." : "Tragt die Punkte aus dieser Partie ein."}</p>
    <div class="crs">${Object.keys(d.pts).filter((id) => st.players.has(id)).map((id) => { const on = d.inn[id], nm = esc(who(st, id)); return `<div class="cr${on ? "" : " out"}" data-id="${esc(id)}"${r.win.includes(id) ? " data-win" : ""}>${B("c-in", id, `${ava(P(st, id), "l")}<span><b>${nm}</b><small>${on ? "" : "setzt aus"}</small></span>`, "nm", `aria-pressed="${on}" aria-label="${nm} ${on ? "spielt mit" : "setzt aus"}"`)}
      ${on ? `<span class="field">${B("c-neg", id, "±", "", `aria-label="Vorzeichen für ${nm} wechseln"`)}<input id="pt-${esc(id)}" data-pt="${esc(id)}" inputmode="decimal" autocomplete="off" value="${esc(d.pts[id])}" placeholder="0" aria-label="Punkte für ${nm}"></span>${w ? B("c-win", id, icon("i-crown"), "cw", `aria-label="${nm} hat gewonnen" aria-pressed="${r.win.includes(id)}"`) : ""}` : B("c-in", id, "Mitspielen", "btn3")}</div>`; }).join("")}</div>
    <p class="sub">Wer ausgesetzt hat: auf den Namen tippen.</p>
    <div class="panel"><label for="note">Notiz</label><input type="text" id="note" maxlength="120" value="${esc(d.note)}" autocomplete="off" placeholder="Wenn ihr wollt"></div></div>
    <div class="save"><div>${B("e-save", null, esc(customLabel(r, st, d)), "btn", r.miss ? "disabled" : "")}</div></div>`;
}
function patchCustom() { // beim Tippen nur Kronen und Knopf auffrischen, das Feld bleibt in Ruhe
  const st = state(), r = calcCustom(V.draft, st);
  root.querySelectorAll(".cr").forEach((c) => c.toggleAttribute("data-win", r.win.includes(c.dataset.id)));
  root.querySelectorAll('[data-a="c-win"]').forEach((b) => b.setAttribute("aria-pressed", r.win.includes(b.dataset.v)));
  const b = $('[data-a="e-save"]'); b.disabled = !!r.miss; b.textContent = customLabel(r, st, V.draft);
}
function saveEntry(force) {
  const st = state(), d = V.draft, s = st.sessions.find((x) => x.id === d.s);
  const extra = s.games.filter((g) => !d.known.includes(g.id) && g.e.d !== me.dev);
  if (!force && !d.replaces && extra.length) {
    const g = extra.at(-1);
    return openSheet(`Ist das ${st.game === "doko" ? "dasselbe Spiel" : "dieselbe Partie"}?`, `<p>Während du getippt hast, hat <b>${esc(g.e.n)}</b> schon etwas eingetragen: ${esc(gameTitle(g, st))}.</p>${ptsHtml(g, st)}${B("e-force", null, "Nein, meins ist neu", "btn")}${B("e-drop", null, "Ja, meins verwerfen", "btn2 wide")}`);
  }
  let p, fx;
  if (st.game === "doko") {
    if (missing(d)) return;
    const r = calc(d, st);
    p = { s: d.s, tn: d.tn, dealer: d.dealer, active: d.active, kind: d.kind, re: d.re, winner: d.winner, scores: r.scores, value: r.value, items: r.items, mult: r.mult, trig: r.trig };
    if (isSolo(d)) p.solo = d.solo;
    if (d.bock) p.bock = true;
    if (d.direct) Object.assign(p, { direct: true, value0: d.value });
    else { p.low = d.low; p.ansage = d.ansage; if (!isSolo(d)) p.sp = d.sp; if (d.extra) p.extra = d.extra; }
    const w = d.active.filter((id) => d.re.includes(id) === (d.winner === "re"));
    fx = { avatars: w.map((id) => ava(P(st, id), "xl")).join(""), title: names(st, w), value: show(st, r.scores[w[0]]), note: r.trig.length ? "Bockrunde!" : "" };
  } else {
    const r = calcCustom(d, st);
    if (r.miss) return;
    p = { s: d.s, scores: r.scores, win: r.win };
    fx = { avatars: r.win.slice(0, 4).map((id) => ava(P(st, id), "xl")).join(""), title: names(st, r.win), value: wins(st) ? "Sieg!" : n1(r.scores[r.win[0]]), note: "" };
  }
  if (d.note.trim()) p.note = d.note.trim();
  if (d.replaces) p.replaces = d.replaces;
  if (sheet.open) sheet.close();
  // Erst die alte Tabelle zeigen, dann den Eintrag buchen: so sieht man, wer nach oben rutscht.
  V.tab = d.replaces ? "hist" : "stand"; V.draft = null; disk.del("draft." + V.code);
  go("table", V.code, "none");
  const code = V.code, book = () => { add("game", p, code); if (V.code === code && V.screen === "table") render(); };
  if (d.replaces || CALM()) { book(); toast("Gespeichert"); } else celebrate(fx, book);
}

// ---------- Fenster ----------
function sessionSheet(mode) {
  const st = state(), s = currentSession(st);
  V.sess = { mode, pick: [...(s?.lineup || st.players.keys())], was: s?.lineup || [], added: [] };
  drawSession();
}
function drawSession() {
  const st = state(), S = V.sess, all = [...st.players.values(), ...S.added.map((p, i) => ({ ...p, slot: st.players.size + i }))];
  const min = waiting(st) ? 1 : LEAST(st), max = MOST(st), n = S.pick.length;
  openSheet(S.mode === "new" ? "Neuer Abend" : "Wer sitzt am Tisch?", `<p class="sub">${st.game === "doko" ? "Die Zahlen zeigen, wer nacheinander gibt." : S.mode === "new" ? "Die Punkte laufen einfach weiter." : "Antippen zum Dazuholen oder Aussetzen."}</p>
    <div class="folk three">${all.map((p) => { const i = S.pick.indexOf(p.id); return B("s-pick", p.id, `${ava(p, "l")}<b>${esc(p.name)}</b>${i >= 0 ? `<span class="no">${i + 1}</span>` : ""}`, "", `aria-pressed="${i >= 0}"`); }).join("")}</div>
    ${nameForm("s-add", "s-name", "Jemand Neues", "Dazu")}
    ${B("s-save", null, n < min ? `Noch ${min - n} ${min - n === 1 ? "Person" : "Leute"}` : n > max ? `Höchstens ${max} Leute` : S.mode === "new" ? "Abend starten" : "Fertig", "btn", n >= min && n <= max ? "" : "disabled")}`);
}
const wishSheet = () => openSheet("Ein Spiel vorschlagen", `<p>Mitzählen geht schon mit jedem Spiel. Schlag hier eins vor, für das die App auch die Regeln kennen soll, so wie beim Doppelkopf.</p>
    <form data-f="wish"><label for="w-game">Welches Spiel?</label><input type="text" id="w-game" maxlength="60" required autocomplete="off"><label for="w-text">Was soll die App dabei können?</label><textarea id="w-text" maxlength="600"></textarea><button class="btn">Abschicken</button></form><p class="sub">Geht mit deinem Namen über den Dienst ntfy.sh raus und kommt nach ein paar Minuten an.</p>`);
function inviteSheet() {
  const code = V.code;
  if (!store.dbUrl) return openSheet("Leute einladen", PREVIEW
    ? "<p>Das hier ist die Vorschau, sie speichert nur auf deinem Gerät.</p><p>In der fertigen App stehen hier ein Link und ein QR-Code. Wer damit beitritt, sieht dieselbe Tabelle und kann selbst eintragen.</p>"
    : "<p>Der gemeinsame Speicher ist noch nicht eingerichtet. Bis dahin bleibt alles nur auf diesem Handy.</p><p>Wie das geht, steht in der Anleitung (README). Danach werden deine Spielrunden von selbst hochgeladen.</p>");
  const url = inviteUrl(code), qr = qrcode(0, "M"); qr.addData(url); qr.make();
  openSheet("Leute einladen", `<div class="qr" role="img" aria-label="QR-Code zum Beitreten">${qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div>${B("inv-share", url, icon("i-share") + "Link verschicken", "btn")}
    <p class="sub" style="text-align:center;margin-top:18px">Oder diesen Code eintippen:</p><div class="code">${showCode(code)}</div>${B("inv-copy", code, "Code kopieren", "btn2 wide")}<p class="sub">Wer den Code hat, kann eintragen. Gebt ihn nur Leuten, denen ihr vertraut.</p>`);
}
const facts = (l) => `<dl>${l.filter(Boolean).map(([a, b, c]) => `<div${c ? ' class="tot"' : ""}><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>`;
function gameSheet(id) {
  const st = state(), g = st.games.find((x) => x.id === id);
  if (!g) return;
  const it = (Array.isArray(g.items) ? g.items : []).filter((i) => i && typeof i.pts === "number"), mu = (Array.isArray(g.mult) ? g.mult : []).filter(Boolean);
  openSheet(`${word(st)} ${g.no}`, `<p class="lead">${esc(gameTitle(g, st))}</p>${ptsHtml(g, st)}
    ${it.length ? facts([...it.map((i) => [i.label, plus(i.pts)]), ...mu.map((m) => [m.label, "× " + m.x]), ["Spielwert", plus(+g.value || 0), 1]]) : ""}${g.note ? `<p>„${esc(g.note)}“</p>` : ""}
    <p class="sub">${g.dealer && st.players.has(g.dealer) ? `Gegeben hat ${esc(who(st, g.dealer))}. ` : ""}Eingetragen von ${esc(g.e.n)}, ${esc(when(g.e.at))}.</p>${B("edit", g.id, "Korrigieren", "btn")}${B("void", g.id, "Löschen", "btn2 wide")}`);
}
function loggedSheet(id) {
  const st = state(), e = st.byId.get(id), dead = st.dead.get(id);
  if (!e) return;
  if (!dead) return gameSheet(id);
  const g = asGame(e, st);
  openSheet(dead.t === "game" ? "Später korrigiert" : "Gelöscht", `<p class="lead">${esc(gameTitle(g, st))}</p>${ptsHtml(g, st)}<p class="sub">Eingetragen von ${esc(e.n)}, ${esc(when(e.at))}. ${dead.t === "game" ? "Korrigiert" : "Gelöscht"} von ${esc(dead.n)}, ${esc(when(dead.at))}.</p>${dead.t === "void" ? B("restore", id, "Wiederherstellen", "btn") : ""}`);
}
function personSheet(id) {
  const st = state(), p = P(st, id), r = standings(st).find((x) => x.id === id);
  if (!p) return;
  const mine = st.games.filter((g) => g.scores.has(id)).map((g) => g.scores.get(id)), foreign = p.u && p.u !== me.id;
  openSheet("", `<div class="bigav">${ava(p, "huge")}<h2 class="xl">${esc(p.name)}</h2></div>
    <div class="trio"><div><b>${show(st, r.pts)}</b><small>Punkte</small></div><div><b>${r.wins}</b><small>gewonnen</small></div><div><b>${r.games}</b><small>gespielt</small></div></div>
    ${mine.length ? facts([["Schnitt", show(st, r.avg)], ["Bestes Ergebnis", show(st, st.cfg.mode === "low" && st.game === "custom" ? Math.min(...mine) : Math.max(...mine))], st.game === "doko" && ["Soli", r.soli ? `${r.soli}, davon ${r.soliWon} gewonnen` : "noch keins"]]) : ""}
    ${p.u === me.id ? B("profile", null, "Mein Profil ändern", "btn2 wide") : foreign ? `<p class="sub">${esc(p.name)} hat ein eigenes Profil und kann Name und Bild selbst ändern.</p>` : `${B("p-edit", id, "Name und Bild ändern", "btn2 wide")}${B("claim", id, "Das bin ich", "btn2 wide")}`}`);
}
// ---------- Rückblick ----------
const HIGH = {
  best: (st, h) => [st.game === "doko" ? "Bestes Spiel" : "Beste Partie", `${show(st, h.v)} in ${word(st)} ${h.g.no}${V.range === "all" && st.sessions.length > 1 ? `, ${sDay(h.g.sess)}` : ""}`],
  serie: (st, h) => ["Längste Serie", `${words(st, h.n)} am Stück gewonnen`],
  paar: (st, h) => ["Traumpaar", `${h.n}-mal zusammen gewonnen`],
  solo: (st, h) => ["Solo-Trumpf", h.n === 1 ? "Ein Solo gewonnen" : `${h.n} Soli gewonnen`],
  jagd: (st, h) => ["Aufholjagd", `Von ${show(st, h.von)} auf ${show(st, h.auf)}`],
  knapp: (st, h) => ["Knappste Partie", `Nur ${h.n === 1 ? "1 Punkt" : n1(h.n) + " Punkte"} vor ${names(st, h.vor)}`],
  trost: (st, h) => ["Trostpreis", `${words(st, h.n)} am Stück verloren`],
};
/** Alles, was der Rückblick zeigt. Fenster und Bild nutzen dieselben Angaben. */
function recapData(st) {
  const games = rangeGames(st), one = V.range === "now" || st.sessions.length < 2, s = currentSession(st), rows = standings(st, games).filter((r) => r.games), win = rows.filter((r) => r.rank === 1);
  const sieg = (n) => `${n} ${n === 1 ? "Sieg" : "Siege"}`, val = (r) => (wins(st) ? sieg(r.wins) : `${show(st, r.pts)} ${Math.abs(r.pts) === 1 ? "Punkt" : "Punkte"}`);
  const min = one ? Math.round((games.at(-1).e.at - s.at) / 6e4) : 0, dauer = min >= 10 && min < 720 ? ` in ${min < 60 ? `${min} Minuten` : `${Math.floor(min / 60)} Std.${min % 60 ? ` ${min % 60} Min.` : ""}`}` : "";
  const all = win.length === rows.length && rows.length > 1;
  return { kind: kind(st), name: st.name, sub: one ? (s.date ? DAY.format(new Date(s.date + "T12:00")) : DAY.format(s.at)) : `Gesamtstand nach ${st.sessions.length} Abenden`, win,
    title: all ? "Alle gleichauf!" : win.length === 1 ? `${win[0].name} ${one ? "gewinnt" : "liegt vorn"}!` : `${and(win.map((r) => r.name))} ${one ? "gewinnen" : "liegen vorn"}!`, value: val(win[0]),
    rows: rows.slice(0, 8).map((r) => ({ rank: r.rank, p: P(st, r.id), name: r.name, value: wins(st) ? n1(r.wins) : show(st, r.pts) })),
    high: highlights(st, games).map((h) => { const [title, text] = HIGH[h.k](st, h); return { people: h.ids.map((id) => P(st, id)), title, who: names(st, h.ids), text }; }), foot: `${words(st, games.length)}${dauer} · Stichfest` };
}
function recapSheet() {
  const st = state(), d = recapData(st);
  openSheet("", `<div class="bigav rb">${d.win.length === 1 ? winIcon(d.kind) : ""}<span class="crew">${d.win.slice(0, 4).map((r) => ava(r, d.win.length > 1 ? "xl" : "huge")).join("")}</span><h2 class="xl">${esc(d.title)}</h2><p class="sub">${esc(d.value)} · ${esc(d.foot.split(" · ")[0])}</p></div>
    ${d.high.length ? `<div class="high">${d.high.map((h, i) => `<div style="--i:${i}"><span class="crew">${h.people.slice(0, 3).map((p) => ava(p)).join("")}</span><span class="g"><small>${esc(h.title)}</small><b>${esc(h.who)}</b><span>${esc(h.text)}</span></span></div>`).join("")}</div>` : `<p class="sub" style="text-align:center">Nach ein paar ${st.game === "doko" ? "Spielen" : "Partien"} stehen hier die Höhepunkte: beste ${st.game === "doko" ? "Spiele" : "Partien"}, Serien und mehr.</p>`}
    ${B("recap-pic", null, icon("i-share") + "Als Bild verschicken", "btn")}`, "recap");
  // Das Bild entsteht sofort: iOS öffnet das Teilen-Menü nur direkt nach dem Antippen.
  V.pic = null; V.picJob = drawRecap(d).then((r) => (V.pic = r)).catch(() => null);
  setTimeout(() => sheet.open && burst(sheet.querySelector(".rb .crew"), 18, 130), 380);
}
async function sharePic() {
  const r = V.pic || (await V.picJob);
  if (!r) return toast("Das Bild ließ sich nicht erstellen.");
  if (!PREVIEW && navigator.canShare?.({ files: [r.file] })) { try { return await navigator.share({ files: [r.file] }); } catch (e) { if (e.name === "AbortError") return; } }
  openSheet("Euer Bild", `<p class="sub">Bild gedrückt halten, dann sichern oder teilen.</p><img class="bild" src="${r.url}" alt="Rückblick als Bild">${PREVIEW ? "" : `<a class="btn" href="${r.url}" download="stichfest.jpg">Bild speichern</a>`}`);
}

// ---------- Wer fängt an? ----------
const zufall = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
/** Bei Catan und Risiko würfeln alle, die höchste Zahl beginnt. Sonst wandert ein Licht um den Tisch. */
function losSheet() {
  const st = state(), l = currentSession(st).lineup, k = kind(st), dice = (k === "catan" || k === "risiko") && l.length <= 6;
  let w = [], win = zufall(l.length);
  if (dice) { do w = l.map(() => 1 + zufall(6)); while (w.filter((n) => n === Math.max(...w)).length > 1); win = w.indexOf(Math.max(...w)); }
  openSheet("Wer fängt an?", `<div class="los n${l.length}">${l.map((id, i) => `<div>${ava(P(st, id), "xl")}<b>${esc(who(st, id))}</b>${dice ? die(w[i], k === "risiko" ? (i % 2 ? "blau" : "rot") : i % 2 ? "gelb" : "rot", `--i:${i};--x:${i % 2 ? 180 : -180}px`) : ""}</div>`).join("")}</div><p class="ruf" role="status"></p>${B("losen", null, "Noch mal", "btn2 wide")}`);
  const box = sheet.querySelector(".los"), cells = [...box.children];
  const end = () => { if (!box.isConnected) return; cells.forEach((c, i) => (c.className = i === win ? "hit" : "aus")); sheet.querySelector(".ruf").textContent = `${who(st, l[win])} fängt an!`; burst(cells[win].firstElementChild, 16, 110); };
  if (CALM()) return end();
  if (dice) return setTimeout(end, 1150 + l.length * 90);
  const n = l.length * Math.ceil(12 / l.length) + win;
  const hop = (i) => { if (!box.isConnected) return; cells.forEach((c, j) => (c.className = j === i % l.length ? "hit" : "")); if (i === n) return setTimeout(end, 260); setTimeout(hop, 55 + 230 * (i / n) ** 3, i + 1); };
  hop(0);
}
function editPerson() {
  const p = V.pers;
  openSheet("Name und Bild", `<form data-f="p-name"><div class="bigav">${ava({ ...p, slot: P(state(), p.id).slot }, "huge")}</div><label for="p-name">Name</label><input type="text" id="p-name" maxlength="30" value="${esc(p.name)}" autocomplete="off"><label style="margin-top:20px">Bild</label>${avPicker(p.av)}<button class="btn">Speichern</button></form>`);
}
const codeSheet = () => openSheet("Einladungscode", store.dbUrl ? `<p>Den Code zeigt euch jemand, der schon dabei ist, über „Einladen“. Ihr könnt auch den ganzen Link einfügen.</p><form data-f="code"><label for="j-code">Code oder Link</label><input type="text" id="j-code" autocomplete="off" autocapitalize="characters" spellcheck="false" required placeholder="XXXX-XXXX-XXXX"><button class="btn">Beitreten</button></form>`
  : `<p>${PREVIEW ? "Das geht in der fertigen App. Diese Vorschau speichert nur auf deinem Gerät." : "Der gemeinsame Speicher ist noch nicht eingerichtet, deshalb gibt es noch keine Codes."}</p>`);
async function join(code) {
  if (store.codes().includes(code)) { closeSheet(); V.tab = "stand"; return go("table", code); }
  toast("Suche die Spielrunde …");
  const ok = await store.fetch(code);
  if (!ok) return toast(ok === false ? "Zu diesem Code gibt es nichts. Stimmt er genau?" : "Gerade keine Verbindung. Versuch es gleich noch mal.", 5000);
  store.remember(code); markSeen(code); add("join", {}, code);
  V.join = null; V.tab = "stand"; V.range = "all"; if (sheet.open) sheet.close();
  go("table", code);
  const st = state(code), free = [...st.players.values()].filter((p) => !p.u);
  if ([...st.players.values()].some((p) => p.u === me.id)) return toast("Willkommen zurück!");
  if (waiting(st) && !free.length && currentSession(st).lineup.length < MOST(st)) return A.claim("");
  const same = free.find((p) => p.name.toLowerCase() === me.name.toLowerCase());
  openSheet("Wer bist du hier?", `<p class="sub">Dann steht dein Bild an der richtigen Stelle.</p><div class="folk three">${[...(same ? [same] : []), ...free.filter((p) => p !== same)].map((p) => B("claim", p.id, `${ava(p, "l")}<b>${esc(p.name)}</b>`)).join("")}</div>${B("claim", "", "Ich bin neu dabei", free.length ? "btn2 wide" : "btn")}${B("close", null, "Ich schaue nur zu", "link")}`);
}

// ---------- Foto zuschneiden ----------
let crop = null;
async function openCrop(f) {
  const img = new Image();
  try { img.src = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }); await img.decode(); } catch { return toast("Dieses Bild lässt sich nicht öffnen."); }
  crop = { img, z: 1, x: 0, y: 0 };
  openSheet("Bild zuschneiden", `<div class="cropper"><canvas id="crop" width="560" height="560"></canvas></div><label for="zoom" class="sub" style="text-align:center">Verschieben mit dem Finger, Größe mit dem Regler</label><input type="range" id="zoom" min="1" max="4" step="0.01" value="1">${B("crop-ok", null, "Übernehmen", "btn")}`);
  const c = $("#crop"); let last = null;
  c.onpointerdown = (e) => { last = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); };
  c.onpointermove = (e) => { if (!last) return; const k = 560 / c.clientWidth; crop.x += (e.clientX - last[0]) * k; crop.y += (e.clientY - last[1]) * k; last = [e.clientX, e.clientY]; drawCrop(); };
  c.onpointerup = c.onpointercancel = () => (last = null);
  $("#zoom").oninput = (e) => { const z = +e.target.value; crop.x *= z / crop.z; crop.y *= z / crop.z; crop.z = z; drawCrop(); };
  drawCrop();
}
function drawCrop(c = $("#crop")) {
  const { img, z } = crop, S = c.width, k = (S / Math.min(img.naturalWidth, img.naturalHeight)) * z, w = img.naturalWidth * k, h = img.naturalHeight * k, f = S / 560;
  const mx = (w / f - 560) / 2, my = (h / f - 560) / 2;
  crop.x = Math.max(-mx, Math.min(mx, crop.x)); crop.y = Math.max(-my, Math.min(my, crop.y));
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, S, S); x.imageSmoothingQuality = "high"; x.drawImage(img, (S - w) / 2 + crop.x * f, (S - h) / 2 + crop.y * f, w, h);
}
function takeCrop() { // klein genug, dass es in einen Log-Eintrag passt
  for (const s of [208, 160, 120]) { const c = document.createElement("canvas"); c.width = c.height = s; drawCrop(c); for (let q = .82; q > .4; q -= .1) { const u = c.toDataURL("image/jpeg", q); if (u.length <= 14000) return u; } }
  return null;
}
/** Setzt das Bild dort, wo gerade eins ausgesucht wird: im Profil oder bei einer Person. */
function setAv(av) { if (V.pers) { V.pers.name = $("#p-name")?.value ?? V.pers.name; V.pers.av = av; editPerson(); } else { V.prof.av = av; render(); } }
/** Schreibt das eigene Profil in alle Spielrunden, in denen man mitspielt. */
function spreadProfile(old) {
  for (const c of store.codes()) {
    const all = [...state(c).players.values()], p = all.find((x) => x.u === me.id) || all.find((x) => !x.u && old && x.name === old); // Runden aus der Zeit vor den Profilen
    if (p && (p.u !== me.id || p.name !== me.name || p.av !== me.av)) add("player", { id: p.id, name: me.name, av: me.av, u: me.id }, c);
  }
}
// ---------- Aktionen ----------
const F = () => V.form;
const redraft = () => { keepDraft(); render(); };
const step = (n) => { const dir = n > V.step ? "fwd" : "back"; V.step = n; render(dir); scrollTo(0, 0); };
const A = {
  close: closeSheet,
  home: () => { V.form = null; go("home", null, "back"); },
  table: () => { V.form = null; go("table", V.code, "back"); },
  open: (c) => { V.tab = "stand"; V.range = "all"; V.metric = "main"; go("table", c); },
  install: () => openSheet("Als App speichern", installSteps()),
  lexikon: () => { V.q = ""; go("lexikon"); },
  code: codeSheet, wish: wishSheet, invite: inviteSheet,
  join: (c) => { V.join = c; if (me.name) return join(c); A.profile(); },
  profile: () => { if (sheet.open) sheet.close(); V.pers = null; V.prof = { name: me.name, av: me.av }; go("profil"); },
  av: (v) => setAv(v || null),
  "av-photo": () => file.click(),
  "crop-ok": () => { const u = takeCrop(); crop = null; if (!V.pers) closeSheet(); if (u) setAv(u); },
  claim: (id) => {
    const st = state(), s = currentSession(st), da = s?.lineup.includes(id), sit = !da && waiting(st) && s.lineup.length < MOST(st);
    add("player", { id: id || shortId(), name: me.name, av: me.av, u: me.id, ...(sit ? { sit: s.id } : {}) }); closeSheet(); render();
    da || sit ? toast(`Hallo ${me.name}! Du sitzt mit am Tisch.`) : toast(`Hallo ${me.name}! Zum Mitspielen tippe unten bei „am Tisch“ auf „Ändern“.`, 5000);
  },
  "p-edit": (id) => { const p = P(state(), id); V.pers = { id, name: p.name, av: p.av }; editPerson(); },
  info: (id) => { const r = rule(id); if (!r) return; const on = V.code && r.sw && V.screen !== "rules" && state().game === "doko" ? state().cfg.on.includes(id) : null; openSheet(r.name, `<div class="lex">${card(r.card)}<div><p>${esc(r.text)}</p>${on == null ? "" : `<span class="tag ${on ? "gold" : "line"}">${on ? "gilt bei euch" : "gilt bei euch nicht"}</span>`}</div></div>`); },

  new: () => { V.form = { game: "doko", steps: STEPS.doko, title: "", name: "", preset: "familie", more: false, cfg: { ...structuredClone(PRESETS.familie.cfg), mode: "wins" } }; V.step = 0; V.acc = null; go("new"); },
  "f-back": () => (V.step ? step(V.step - 1) : A.home()),
  "f-game": (g) => { const f = F(), k = GAMES.find((x) => x.id === g); f.game = g === "doko" ? "doko" : "custom"; f.steps = g === "doko" ? STEPS.doko : k ? STEPS.known : STEPS.own; f.title = k ? k.title : g === "own" ? (GAMES.some((x) => x.title === f.title) ? "" : f.title) : ""; if (k) f.cfg.mode = k.mode; step(1); },
  "f-mode": (m) => { F().cfg.mode = m; render(); },
  "f-preset": (k) => { F().preset = k; F().cfg = { ...structuredClone(PRESETS[k].cfg), mode: F().cfg.mode }; render(); },
  "f-more": () => { F().more = !F().more; render(); },
  acc: (id) => { V.acc = V.acc === id ? null : id; render(); },
  "f-count": (v) => { F().cfg.count = v; render(); },
  "f-ansage": (v) => { F().cfg.ansage = v; render(); },
  "f-pflicht": (v) => { F().cfg.pflicht = +v; render(); },
  "f-per": (v) => { F().cfg.per = v; render(); },
  "f-rule": (id) => { const c = F().cfg; c.on = c.on.includes(id) ? c.on.filter((x) => x !== id) : [...c.on, id]; render(); },
  "f-save": () => {
    const f = F(), code = newCode(), title = f.game === "doko" ? "Doppelkopf" : f.title.trim();
    // Ein Foto kommt einzeln hinterher, damit der erste Eintrag klein genug für den Server bleibt
    const p = { id: shortId(), name: me.name, u: me.id }, foto = me.av?.startsWith("data:");
    store.remember(code);
    add("create", { game: f.game, name: f.name.trim() || title, title, cfg: f.cfg, players: [me.av && !foto ? { ...p, av: me.av } : p] }, code);
    if (foto) add("player", { ...p, av: me.av }, code);
    add("session", { date: today(), lineup: [p.id] }, code);
    V.form = null; A.open(code);
  },
  rules: () => { const st = state(); V.form = { game: st.game, name: st.name, cfg: structuredClone(st.cfg) }; V.acc = null; go("rules"); },
  "rules-save": () => { const f = F(), st = state(); if (f.name.trim() !== st.name || JSON.stringify(f.cfg) !== JSON.stringify(st.cfg)) add("cfg", { name: f.name.trim() || st.name, cfg: f.cfg }); A.table(); toast("Gespeichert"); },

  tab: (t) => { if (t === V.tab) return scrollTo({ top: 0, behavior: "smooth" }); V.fresh = t === "log" ? unread(V.code).map((e) => e.id) : []; V.tab = t; if (t === "log") markSeen(V.code); render("in"); scrollTo(0, 0); },
  range: (r) => { V.range = r; render(); },
  metric: (m) => { V.metric = m; render(); },
  person: (id) => { V.pers = null; personSheet(id); }, game: gameSheet, logged: loggedSheet, session: sessionSheet,
  recap: recapSheet, "recap-pic": sharePic, losen: losSheet,
  "share-stand": () => { const st = state(), rows = standings(st, rangeGames(st), V.metric).filter((r) => r.games); share({ text: `${st.name}, ${V.range === "now" ? sDay(currentSession(st)) : "Gesamtstand"}\n` + rows.map((r) => `${r.rank}. ${r.name}: ${wins(st) ? `${r.wins} ${r.wins === 1 ? "Sieg" : "Siege"}` : show(st, r.pts)}`).join("\n") }, "Stand kopiert"); },
  "s-pick": (id) => { const p = V.sess.pick; p.includes(id) ? p.splice(p.indexOf(id), 1) : p.push(id); const t = sheet.scrollTop; drawSession(); sheet.scrollTop = t; },
  "s-save": () => {
    const S = V.sess, st = state(), s = currentSession(st);
    for (const p of S.added) if (S.pick.includes(p.id)) add("player", p);
    if (S.mode === "new" || !s) { add("session", { date: today(), lineup: S.pick }); V.range = "all"; toast("Viel Spaß heute Abend!"); }
    else {
      S.pick.push(...s.lineup.filter((id) => !S.was.includes(id) && !S.pick.includes(id))); // wer sich inzwischen selbst dazugesetzt hat
      if (S.pick.join() !== s.lineup.join()) add("lineup", { s: s.id, lineup: S.pick });
    }
    closeSheet(); V.tab = "stand"; render();
  },
  "l-known": (n) => { const p = recent().find((x) => x.name === n); if (p) seat(p); },
  "inv-share": (url) => store.pending(V.code).some((e) => e.t === "create") ? toast("Die Runde ist noch nicht hochgeladen, der Link ginge ins Leere. Hast du Netz?", 5000) : share({ title: "Stichfest", text: `Spiel mit in „${state().name}“:`, url }, "Link kopiert"),
  "inv-copy": (c) => copy(showCode(c), "Code kopiert"),
  leave: () => openSheet("Von diesem Handy entfernen?", `<p>${store.dbUrl ? `Für alle anderen bleibt die Spielrunde bestehen. Mit dem Code kommst du jederzeit zurück:</p><div class="code">${showCode(V.code)}</div>` : "Diese Spielrunde gibt es nur auf diesem Handy. Danach ist sie weg.</p>"}${B("leave-yes", null, "Entfernen", "btn")}${B("close", null, "Behalten", "btn2 wide")}`),
  "leave-yes": () => { if (store.dbUrl && store.pending(V.code).length) return toast("Es sind noch Einträge nicht hochgeladen. Warte, bis du wieder Netz hast.", 5000); const c = V.code; closeSheet(); go("home", null, "back"); store.forget(c); cache.delete(c); disk.del("draft." + c); disk.del("seen." + c); render(); },
  void: (id) => { const st = state(), g = st.byId.get(id); openSheet("Wirklich löschen?", `<p class="lead">${esc(gameTitle(asGame(g, st), st))}</p><p>Die Punkte zählen dann nicht mehr. Im Log bleibt stehen, dass du das gelöscht hast, und jeder kann es wiederherstellen.</p>${B("void-yes", id, "Löschen", "btn")}${B("close", null, "Behalten", "btn2 wide")}`); },
  "void-yes": (ref) => { add("void", { ref }); closeSheet(); render(); toast("Gelöscht. Im Log könnt ihr das zurückholen."); },
  restore: (ref) => { add("restore", { ref }); closeSheet(); render(); toast("Wieder da"); },

  entry: () => {
    const st = state(), s = currentSession(st), old = disk.get("draft." + V.code, null);
    if ((s?.lineup.length || 0) < LEAST(st)) {
      toast(st.game === "doko" ? "Zum Doppelkopf braucht ihr vier Leute." : "Dafür braucht ihr mindestens zwei Leute.");
      if (!waiting(st)) return sessionSheet("edit");
      V.tab = "stand"; render(); return scrollTo(0, 0);
    }
    V.draft = old && !old.replaces && old.s === s.id && old.base === (s.games.at(-1)?.id || null) && old.lu === s.lineup.join() ? old : newDraft(st);
    V.step = 0; go("entry", V.code, "up");
  },
  edit: (id) => { const st = state(), g = st.games.find((x) => x.id === id); if (sheet.open) sheet.close(); V.draft = newDraft(st, g); V.step = 0; go("entry", V.code, "up"); },
  "entry-close": () => go("table", V.code, "back"),
  "e-back": () => step(V.step - 1),
  "e-step": (n) => { n = +n; if (n === V.step || (n > 0 && whoMissing(V.draft)) || (n > 1 && missing(V.draft))) return; step(n); },
  "e-kind": (k) => { const d = V.draft; if (isSolo(d) !== (k === "solo")) d.re = []; d.kind = k; redraft(); },
  "e-solo": (x) => { V.draft.solo = x; redraft(); },
  "e-act": (id) => { const d = V.draft; if (d.active.includes(id)) d.active = d.active.filter((x) => x !== id); else { const s = state().sessions.find((x) => x.id === d.s); d.active = s.lineup.filter((x) => x === id || d.active.includes(x)); } d.re = d.re.filter((x) => d.active.includes(x)); redraft(); },
  "e-re": (id) => { const d = V.draft, max = isSolo(d) ? 1 : 2; d.re = d.re.includes(id) ? d.re.filter((x) => x !== id) : [...d.re, id].slice(-max); redraft(); },
  "e-win": (w) => { V.draft.winner = w; redraft(); },
  "e-low": (i) => { V.draft.low = +i; redraft(); },
  "e-direct": (v) => { V.draft.direct = v === "1"; redraft(); },
  "e-val": (x) => { V.draft.value += +x; redraft(); },
  "e-ex": (x) => { V.draft.extra += +x; redraft(); },
  "e-sp": (v) => { const [id, w] = v.split(":"), d = V.draft, max = SPECIALS.find((s) => s.id === id).max, c = (d.sp[id] ||= {}), o = w === "re" ? "kontra" : "re"; c[w] = ((c[w] || 0) + 1) % (max + 1); if (c[w] + (c[o] || 0) > max) c[o] = max - c[w]; redraft(); },
  "e-trig": (id) => { const d = V.draft; d.trigSet[id] = !calc(d, state()).trig.includes(id); redraft(); },
  "e-bock": () => { V.draft.bock = !V.draft.bock; redraft(); },
  "e-save": () => saveEntry(false), "e-force": () => saveEntry(true),
  "e-drop": () => { disk.del("draft." + V.code); V.draft = null; closeSheet(); go("table", V.code, "back"); },
  "c-in": (id) => { V.draft.inn[id] = !V.draft.inn[id]; redraft(); },
  "c-neg": (id) => { const d = V.draft, v = String(d.pts[id]).trim(); d.pts[id] = /^[-−]/.test(v) ? v.slice(1) : "-" + v; redraft(); const el = document.getElementById("pt-" + id); el.focus(); el.setSelectionRange(9, 9); },
  "c-win": (id) => { const d = V.draft, now = calcCustom(d, state()).win; d.manual = true; d.win = now.includes(id) ? now.filter((x) => x !== id) : [...(Object.values(d.pts).some((x) => val(x) != null) ? now : []), id]; redraft(); if (d.win.includes(id)) burst($(`[data-a="c-win"][data-v="${CSS.escape(id)}"]`)); },
};
const taken = (list, v) => list.some((p) => p.name.toLowerCase() === v.toLowerCase());
const forms = {
  profil: () => { const v = $("#p-me").value.trim(); if (!v) { $("#p-me").focus(); return toast("Wie heißt du?"); } const old = me.name; me = { ...me, name: v, av: V.prof.av }; disk.set("me", me); spreadProfile(old); if (V.join && !old) { go("join"); return join(V.join); } go("home"); toast("Gespeichert"); },
  title: () => { const v = $("#f-title").value.trim(); if (!v) return toast("Wie heißt das Spiel?"); F().title = v; step(V.step + 1); },
  seat: () => { const v = $("#l-name").value.trim(); if (!v) return; if (taken([...state().players.values()], v)) return toast(`${v} ist schon dabei.`); $("#l-name").value = ""; seat(recent().find((p) => p.name.toLowerCase() === v.toLowerCase()) || { name: v }); $("#l-name")?.focus(); },
  "s-add": () => { const v = $("#s-name").value.trim(), S = V.sess; if (!v) return; const has = [...state().players.values(), ...S.added].find((p) => p.name.toLowerCase() === v.toLowerCase()); if (has) { if (!S.pick.includes(has.id)) S.pick.push(has.id); } else { const p = { id: shortId(), name: v }; S.added.push(p); S.pick.push(p.id); } drawSession(); },
  "p-name": () => { const p = V.pers, old = P(state(), p.id), v = $("#p-name").value.trim() || p.name; if (v !== old.name || p.av !== old.av) add("player", { id: p.id, name: v, av: p.av }); V.pers = null; closeSheet(); render(); },
  code: () => { const c = parseCode($("#j-code").value); c ? join(c) : toast("Der Code hat 12 Zeichen. Schau noch mal genau hin."); },
  async wish(f) {
    const b = $("button", f), game = $("#w-game").value.trim(), text = $("#w-text").value.trim();
    if (!game) return;
    if (PREVIEW) return toast("Verschicken geht erst in der fertigen App, nicht in der Vorschau.", 4500);
    if (!store.dbUrl) return toast("Dafür muss erst der gemeinsame Speicher eingerichtet sein.", 4500);
    b.disabled = true; b.textContent = "Wird verschickt …";
    try {
      await store.post(CONFIG.wishCode, "wish", { game, text });
      closeSheet(); toast("Danke! Dein Vorschlag ist raus.");
    } catch { b.disabled = false; b.textContent = "Noch mal versuchen"; toast("Das Verschicken hat nicht geklappt. Hast du Netz?", 4500); }
  },
};

/** Zeichnet den Bildschirm neu. dir: wie er hereinkommt (in, fwd, back, up); ohne dir bewegt sich nur, was sich geändert hat. */
let enterT;
function render(dir) {
  const el = document.activeElement, back = el && root.contains(el) ? (el.id ? "#" + CSS.escape(el.id) : el.dataset.a ? `[data-a="${el.dataset.a}"]${el.dataset.v ? `[data-v="${CSS.escape(el.dataset.v)}"]` : ""}` : null) : null;
  const before = dir ? null : snapshot(root), typed = dir ? "" : $("#l-name", root)?.value;
  const f = V.form, inRound = ["table", "entry", "rules", "lexikon"].includes(V.screen);
  setWelt(inRound ? kind(state()) : V.screen === "new" && V.step ? (f.game === "doko" ? "doko" : kindOf(f.title)) : "", V.screen === "table" && V.tab === "stand" && state().games.length);
  root.innerHTML = `<div class="scr is-${V.screen}">${screens[V.screen]()}</div>`;
  if (dir && dir !== "none") { root.dataset.dir = dir; clearTimeout(enterT); enterT = setTimeout(() => delete root.dataset.dir, 1100); }
  else delete root.dataset.dir;
  if (typed && $("#l-name", root)) $("#l-name", root).value = typed;
  if (back) $(back, root)?.focus({ preventScroll: true });
  if (before) flip(root, before); else if (dir !== "none") countUp(root);
  const box = $("#chart");
  if (box) { const st = state(), games = rangeGames(st); drawChart(box, st.players, series(st, games), games.map((g) => `Nach ${word(st)} ${g.no}${st.sessions.length > 1 ? ", " + sDay(g.sess) : ""}`), !!dir && !CALM()); }
}
document.addEventListener("click", (e) => {
  if (e.target === sheet) return closeSheet();
  const b = e.target.closest("[data-a]");
  if (b && !b.disabled && Object.hasOwn(A, b.dataset.a)) A[b.dataset.a](b.dataset.v);
});
sheet.addEventListener("close", () => document.body.append(toastEl));
sheet.addEventListener("cancel", (e) => { e.preventDefault(); closeSheet(); });
document.addEventListener("submit", (e) => { e.preventDefault(); const f = e.target; if (Object.hasOwn(forms, f.dataset.f)) forms[f.dataset.f](f); });
file.addEventListener("change", () => { const f = file.files[0]; file.value = ""; if (f) { if (V.pers) V.pers.name = $("#p-name")?.value ?? V.pers.name; openCrop(f); } });
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.id === "f-title") F().title = t.value;
  else if (t.id === "f-name") F().name = t.value;
  else if (t.id === "p-me") { V.prof.name = t.value; if (!V.prof.av) $(".bigav").innerHTML = ava({ name: t.value.trim() || "?" }, "huge"); }
  else if (t.id === "q") { V.q = t.value; $("#hits").innerHTML = lexHits(); }
  else if (t.id === "note") { V.draft.note = t.value; keepDraft(); }
  else if (t.dataset.pt) { V.draft.pts[t.dataset.pt] = t.value; keepDraft(); patchCustom(); }
});
document.addEventListener("change", (e) => {
  const c = e.target.dataset.c, d = V.draft;
  if (!c) return;
  if (c === "dealer") { d.dealer = e.target.value; const s = state().sessions.find((x) => x.id === d.s); if (s.lineup.length > 4 && !d.replaces) { d.active = defaultActive(s.lineup, d.dealer); d.re = d.re.filter((x) => d.active.includes(x)); } }
  else if (c.startsWith("ans:")) d.ansage[c.slice(4)] = +e.target.value;
  redraft();
});
let rs; addEventListener("resize", () => { clearTimeout(rs); rs = setTimeout(() => $("#chart") && render(), 150); });
addEventListener("hashchange", start);

// ---------- Start ----------
function start() {
  const c = parseCode(location.hash.startsWith("#T-") ? location.hash : "");
  if (c && store.dbUrl) {
    if (store.codes().includes(c)) { if (me.name) return A.open(c); }
    else { V.join = c; return go("join"); }
  }
  go("home");
}
window.claude?.hot?.snapshot?.(() => ({ screen: V.screen, code: V.code, tab: V.tab, range: V.range, metric: V.metric, form: V.form, draft: V.draft, step: V.step, prof: V.prof }));
const boot = (d) => { start(); if (d?.screen && screens[d.screen] && d.screen !== "join" && (!d.code || store.codes().includes(d.code))) { Object.assign(V, d); try { render(); } catch { V.form = V.draft = null; start(); } } };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
if (store.dbUrl) { store.flush(); for (const c of store.codes()) store.fetch(c); }
if ("serviceWorker" in navigator && !PREVIEW && isSecureContext) navigator.serviceWorker.register("sw.js").catch(() => {});
