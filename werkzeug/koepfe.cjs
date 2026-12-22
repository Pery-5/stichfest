// Erzeugt die Profilbilder in koepfe/ aus drei Quellen. Braucht Playwright.
// Aufruf: node werkzeug/koepfe.cjs <svg-cards.svg> <Ordner "cards" aus @younestouati/playing-cards-standard-deck>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const [, , ALT, NEU] = process.argv, OUT = path.join(__dirname, '..', 'koepfe'), PX = 280;
const S = { c: 'club', s: 'spade', h: 'heart', d: 'diamond' }, R = { K: 'king', D: 'queen', B: 'jack' }, NR = { K: 13, D: 12, B: 11 };
// Ausschnitte in Karteneinheiten: Mitte x, Mitte y, Breite
const A = { Kc: [86, 38.5, 66], Ks: [89, 38.5, 66], Kh: [88, 38.5, 66], Kd: [85, 38.5, 66], Dc: [90, 39, 62], Ds: [88, 39, 64], Dh: [78, 39, 62], Dd: [88, 39, 62], Bc: [81, 41, 60], Bs: [81, 40, 62], Bh: [82, 40, 62], Bd: [82, 40, 62] };
const N = { Kc: [120, 66, 68], Ks: [122, 66, 70], Kh: [118, 66, 68], Kd: [116, 66, 70], Dc: [122, 68, 66], Ds: [138, 66, 68], Dh: [126, 66, 68], Dd: [122, 66, 68], Bc: [126, 68, 68], Bs: [126, 66, 68], Bh: [118, 66, 68], Bd: [122, 66, 68] };
const glanz = (x, y) => `<path d="M${x} ${y}l3.500-3.500M${x + 2.6} ${y + .6}l2-2" stroke="#fff" stroke-width="1.100" stroke-linecap="round" opacity=".9"/>`;
const herz = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 7C-6 2.500-8.500-.5-8.500-3.600-8.500-6.300-6.400-8-4.200-8-2.400-8-.8-7 0-5.300.8-7 2.400-8 4.200-8 6.400-8 8.500-6.300 8.500-3.600 8.500-.5 6 2.500 0 7z" fill="#ff5c8d" fill-opacity=".88" stroke="#7a0f35" stroke-width="1.300"/>`;
const stern = (x, y, r) => `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 5 * i - Math.PI / 2, q = i % 2 ? r * .5 : r; return `${(x + q * Math.cos(a)).toFixed(2)} ${(y + q * Math.sin(a)).toFixed(2)}`; }).join('L')}z" fill="#ffd23e" stroke="#7a4b00" stroke-width="1.300" stroke-linejoin="round"/>`;
// Zum Lachen: Karte, Ausschnitt und was dazugemalt wird
const Z = [
  ['Bc', [81, 41, 60], `<g transform="rotate(-2 80 28)"><path d="M58 23.500h43" stroke="#111" stroke-width="2.200"/><path d="M62.500 23h15.500v5.500c0 5-3 7.800-7.500 7.800s-8-2.800-8-7.800zM81.500 23H97v5.500c0 5-3.500 7.800-8 7.800s-7.500-2.800-7.500-7.800z" fill="#111"/>${glanz(66, 30)}${glanz(85, 30)}</g>`],
  ['Dd', [88, 39, 62], '<g transform="translate(88.300 42.800) rotate(-3)"><path d="M0-1.500C-3-4.600-8-4.200-10.500-.8-12.500 1.800-15.500 2-17.500-.6-17.500 4.300-13.500 6.400-9.500 5.600-5.500 4.800-2 3.200 0 1 2 3.200 5.500 4.800 9.500 5.600 13.500 6.400 17.500 4.300 17.500-.6 15.500 2 12.500 1.800 10.500-.8 8-4.200 3-4.600 0-1.500z" fill="#1a1210"/></g>'],
  ['joker', [108, 83, 58], ''],
  ['Bh', [82, 40, 62], '<circle cx="77.500" cy="39" r="5.400" fill="#e8152b" stroke="#6d0512" stroke-width="1"/><ellipse cx="75.700" cy="37" rx="1.700" ry="1.200" fill="#fff" opacity=".85"/>'],
  ['Dc', [90, 39, 62], `<path d="M89.500 35.500q2.400-1.600 4.800 0M76 33.500l-7-3M107.500 33.500l7-3" fill="none" stroke="#7a0f35" stroke-width="1.800"/>${herz(83, 36.8, .92)}${herz(100.4, 36.6, .92)}${glanz(79, 36)}${glanz(96.500, 36)}`],
  ['Bs', [81, 40, 62], '<path d="M77.500 42.300q4 1.700 7.800-.4l.6 5.600c.4 4.600-1.800 6.900-4.200 6.900s-4.600-2.300-4.500-6.600z" fill="#ff6f86" stroke="#7c1024" stroke-width="1.100"/><path d="M81.500 44.500l.2 5.500" stroke="#b92b47" stroke-width="1.100" stroke-linecap="round"/><path d="M76 42.300q5 2.200 10.300-.6" fill="none" stroke="#111" stroke-width="1.300" stroke-linecap="round"/><g fill="#ff7d92" opacity=".55"><ellipse cx="70.500" cy="38" rx="3.800" ry="2.500"/><ellipse cx="91.500" cy="36" rx="3.300" ry="2.500"/></g>'],
  ['Ks', [89, 38.5, 66], '<path d="M62 21l54 13" stroke="#111" stroke-width="1.700"/><path d="M74 24.500q9-1.500 16.500 3-.5 9.500-8.300 10.300-8.200-2-8.200-13.300z" fill="#111"/>'],
  ['Dh', [78, 39, 62], '<circle cx="67" cy="51" r="10.500" fill="#ff8fc0" fill-opacity=".94" stroke="#a52b66" stroke-width="1.100"/><path d="M60.500 48.500a7.500 7.500 0 0 1 5-4.800" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>'],
  ['Kc', [86, 38.5, 66], '<circle cx="96.800" cy="33.300" r="7.200" fill="#bfe3ff" fill-opacity=".35" stroke="#c98b12" stroke-width="2"/><path d="M103.500 36.500c5 6 3 16 7 24" fill="none" stroke="#c98b12" stroke-width="1.200" stroke-dasharray="1.800 1.300"/><path d="M75.500 27l11.500 2.500" stroke="#111" stroke-width="2" stroke-linecap="round"/>' + glanz(93.5, 34.5)],
  ['Bc', [79.5, 34, 33], ''],
  ['Kh', [88, 38.5, 66], `<path d="M86 32.500q2.500-1.500 5-.3" fill="none" stroke="#7a4b00" stroke-width="1.800"/>${stern(80.7, 33.6, 8.800)}${stern(96.6, 31.8, 8.800)}<circle cx="80.700" cy="33.600" r="3.300" fill="#1c1c1c"/><circle cx="96.600" cy="31.800" r="3.300" fill="#1c1c1c"/>`],
  ['Bd', [90, 40, 66], '<path d="M99.500 32.200C106 32.600 113 33 118.500 33.400c2.600.3 2.700 4.300 0 4.600C113 38.600 106 39.300 100 40z" fill="#fff"/><path d="M99.800 32.200C106 32.600 113 33 118.500 33.400c2.600.3 2.700 4.300 0 4.600C113 38.600 106 39.300 100.500 40" fill="none" stroke="#111" stroke-width="1.300" stroke-linecap="round"/><path d="M112 33c.5-3 2-5 5-6.500 1 3-.5 5.500-5 6.500z" fill="#3f9b46" stroke="#17451b" stroke-width=".9"/>'],
];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1120, height: 1120 } });
  const src = fs.readFileSync(ALT, 'utf8').replace(/<\?xml.*?\?>|<!DOCTYPE[^>]*>/g, '');
  await p.setContent(`<style>body{margin:0}#c{width:1120px;height:1120px;background:#fff;overflow:hidden;position:relative}#c svg,#c img{display:block}#c img{position:absolute}</style><div style="position:absolute;width:0;height:0;overflow:hidden">${src}</div><div id="c"></div>`);
  const shot = async (html, file) => {
    await p.evaluate(async (h) => { document.getElementById('c').innerHTML = h; await Promise.all([...document.images].map((i) => i.decode())); }, html);
    const png = (await p.screenshot()).toString('base64');
    const url = await p.evaluate(async ([s, n]) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); let c = i, z = 1120; while (z > n) { z /= 2; const d = document.createElement('canvas'); d.width = d.height = z; const x = d.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, z, z); c = d; } return c.toDataURL('image/webp', .84); }, [png, PX]);
    fs.writeFileSync(path.join(OUT, file + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
  };
  const alt = (id, [x, y, w], plus = '') => `<svg viewBox="${x - w / 2} ${y - w / 2} ${w} ${w}" width="1120" height="1120"><use href="#${id}"/>${plus}</svg>`;
  const neu = (f, [x, y, w]) => { const k = 1120 / w; return `<img src="data:image/svg+xml;base64,${fs.readFileSync(path.join(NEU, f)).toString('base64')}" style="width:${225 * k}px;height:${314 * k}px;left:${-(x - w / 2) * k}px;top:${-(y - w / 2) * k}px">`; };
  const id = (k) => `${S[k[1]]}_${R[k[0]]}`;
  for (const k of Object.keys(A)) { await shot(alt(id(k), A[k]), k); await shot(neu(`${NR[k[0]]}${k[1]}.svg`, N[k]), 'n' + k); }
  for (const [i, [k, box, plus]] of Z.entries()) await shot(alt(k === 'joker' ? 'joker_black' : id(k), box, plus), 'z' + (i + 1));
  await b.close();
})();
