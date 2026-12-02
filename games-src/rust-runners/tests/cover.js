// Makes cover.jpg (480x640) from the game itself: NODE_PATH=$(npm root -g) node tests/cover.js
// (These play as a returning player: the guided first-race tour is marked done. tests/ux.js covers the tour.)
const { chromium } = require('playwright');
const sharp = require('sharp');
const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await browser.newContext({ viewport: { width: 480, height: 880 }, deviceScaleFactor: 2 })).newPage();
  await p.goto('http://localhost:8800/rust-runners/index.html'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rr:tour', '"done"'); });
  await p.evaluate(() => { window.__rr.startLocal([{ name: 'You', pet: 'dog', bot: true }, { name: 'Mittens', pet: 'cat', bot: true }, { name: 'Clover', pet: 'bunny', bot: true }, { name: 'Ember', pet: 'fox' }], true); });
  await p.addStyleTag({ content: '#zoomBtns,#toasts,#banner,#rollTray,.overlay{display:none!important}#stage canvas+canvas{opacity:0}' });
  // a few rounds in, so the pack is spread out with a wreck or two
  await p.evaluate(() => { const r = window.__rr, RR = r.RR; let st = r.S.game, n = 0; while (st.phase === 'plan' && st.round < 3 && n++ < 500) { const w = RR.waitingFor(st); st = RR.apply(st, w[0], RR.botOrders(st, w[0])); } r.S.game = st; r.R.forget(); r.onState(); r.R.resize(); });
  await sleep(1500);
  await p.evaluate(() => { const R = window.__rr.R; R.setAngle(0); R.rotate(0.42); R.zoom(1.5); });
  await sleep(4000);
  await p.evaluate(() => { const r = window.__rr, st = r.S.game; r.commit(r.S.viewer, r.RR.botOrders(st, r.S.viewer)); });
  for (let i = 0; i < 100; i++) { await sleep(80); if (await p.evaluate(() => window.__rr.R.debugKind && window.__rr.R.debugKind() === 'moves')) break; }
  await sleep(700);
  const raw = path.join(__dirname, 'shots', 'cover-raw.png');
  await (await p.$('#stage')).screenshot({ path: raw });
  await browser.close();
  const title = Buffer.from(`<svg width="480" height="640" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1430" stop-opacity=".85"/><stop offset="1" stop-color="#1c1430" stop-opacity="0"/></linearGradient>
    <linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1018" stop-opacity="0"/><stop offset="1" stop-color="#1c1018" stop-opacity=".8"/></linearGradient></defs>
    <rect width="480" height="190" fill="url(#t)"/><rect y="520" width="480" height="120" fill="url(#b)"/>
    <g transform="rotate(-3 240 90)" font-family="Impact, 'Arial Black', 'DejaVu Sans', sans-serif" font-weight="900" text-anchor="middle">
      <text x="240" y="84" font-size="66" fill="#5a240a">RUST</text><text x="240" y="80" font-size="66" fill="#f2e6cf">RUST</text>
      <text x="240" y="150" font-size="66" fill="#5a240a">RUNNERS</text><text x="240" y="146" font-size="66" fill="#ffb06a">RUNNERS</text></g>
    <text x="240" y="612" font-family="'DejaVu Sans', Arial, sans-serif" font-size="14" font-weight="700" letter-spacing="2" fill="#f2e6cf" text-anchor="middle">THREE RIGS · ONE HIGHWAY · THE STORM</text></svg>`);
  await sharp(raw).resize(480, 640, { fit: 'cover', position: 'centre' }).composite([{ input: title }]).jpeg({ quality: 86 }).toFile(path.join(__dirname, '..', 'cover.jpg'));
  console.log('cover.jpg written');
})();
