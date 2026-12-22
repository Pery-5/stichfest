// Wandelt die Karten in blatt/ von SVG nach WebP um, ohne sie zu verändern.
// Aufruf: node werkzeug/karten.cjs <Ordner "cards" aus dem npm-Paket @younestouati/playing-cards-standard-deck>   (braucht Playwright)
// Das Blatt hat keine Rückseite, die ist hier selbst gezeichnet.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, '..', 'blatt'), W = 360, H = 502;
const RANK = { A: 1, K: 13, D: 12, B: 11, 10: 10, 9: 9 }; // Dateinamen: D = Queen, B = Jack
const BACK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 225 314"><defs><pattern id="r" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="translate(112.500 157) rotate(45)"><rect width="18" height="18" fill="#b5121b"/><path d="M0 0h18v18H0z" fill="none" stroke="#fff" stroke-width="2.200"/><circle cx="9" cy="9" r="2.800" fill="#fff"/></pattern></defs><rect width="225" height="314" fill="#fff"/><rect x="13" y="13" width="199" height="288" rx="7" fill="url(#r)" stroke="#b5121b" stroke-width="3"/><rect x="18" y="18" width="189" height="278" rx="4" fill="none" stroke="#fff" stroke-width="2.500"/></svg>`;
const svg = (s) => 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1506 } });
  const shot = async (file, clip, w, h, q, type = 'image/webp') => { // aufnehmen, im Browser verkleinern
    await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    const png = (await p.screenshot({ clip })).toString('base64');
    const url = await p.evaluate(async ([s, w, h, q, type]) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, w, h); return c.toDataURL(type, q); }, [png, w, h, q, type]);
    fs.writeFileSync(path.join(OUT, file), Buffer.from(url.split(',')[1], 'base64'));
  };
  const full = { x: 0, y: 0, width: 1080, height: 1506 };
  const put = (src) => p.setContent(`<style>body{margin:0}img{display:block;width:1080px;height:1506px}</style><img src="${src}">`);
  for (const s of 'cshd') for (const [r, n] of Object.entries(RANK)) {
    await put(svg(fs.readFileSync(path.join(process.argv[2], `${n}${s}.svg`)))); await shot(`${r}${s}.webp`, full, W, H, .84);
  }
  await put(svg(BACK)); await shot('back.webp', full, W, H, .8);
  // App-Symbol: Rückseite und Kreuz-Dame auf grünem Filz
  const b64 = (f) => 'data:image/webp;base64,' + fs.readFileSync(path.join(OUT, f)).toString('base64');
  await p.setContent(`<style>body{margin:0}div{position:relative;width:512px;height:512px;overflow:hidden;background:radial-gradient(circle at 50% 30%,#17694e,#0a3a2b)}img{position:absolute;width:300px;border-radius:19px;box-shadow:0 12px 26px #0009}</style><div><img src="${b64('back.webp')}" style="left:52px;top:62px;transform:rotate(-15deg)"><img src="${b64('Dc.webp')}" style="left:158px;top:52px;transform:rotate(9deg)"></div>`);
  for (const n of [512, 192, 180]) await shot(`../icons/icon-${n}.png`, { x: 0, y: 0, width: 512, height: 512 }, n, n, 1, 'image/png');
  await b.close();
})();
