// NODE_PATH=$(npm root -g) node tests/make-cover.js: cover.jpg (480x640) from a real in-game render of the colonies in
// 3D, with the title set on top, then copied to the shelf (game-shelf/covers/rebels-redcoats.jpg). Made Dec 6, 2026 for
// the new name, Patriots' Road (Andy: "Patriots Road"). The title font is the game's own IM Fell English when the
// machine has it, otherwise Cardo, a close old-style serif. It serves the game folder itself on a free port.
const { chromium } = require('playwright');
const sharp = require('sharp');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(200); } }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => {
  const srv = http.createServer((q, r) => {
    let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
    const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT) || !fs.existsSync(fp)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); fs.createReadStream(fp).pipe(r);
  });
  srv.listen(0, '127.0.0.1', () => res(srv));
});
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const TITLE = "Patriots’ Road", SUB = 'The War of Independence, 1775–1783';

(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await (await b.newContext({ viewport: { width: 480, height: 640 }, deviceScaleFactor: 2 })).newPage(); p.setDefaultTimeout(60000);
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rc:tour', '"done"'); localStorage.setItem('rc:side', '0'); });
    await p.reload();
    await waitFor(p, () => { const s = document.querySelector('#startBtn'); return !!s && s.offsetWidth > 0; }, null, 30000);
    await p.click('#startBtn');
    await waitFor(p, () => !!(window.__rc && window.__rc.S.game), null, 60000);
    await sleep(1500);
    // only the board: hide the panels, banners and sheets, give the canvas the whole page
    await p.addStyleTag({ content: '#hud,#side,#dock,#banner,#toasts,#card,#coach,#coachSpot,#overlayRoot{display:none!important}#game{display:block!important}#stage{position:fixed!important;inset:0!important}' });
    await p.evaluate(() => window.dispatchEvent(new Event('resize')));
    for (let i = 0; i < Number(process.env.ZOOM || 5); i++) { await p.evaluate(() => document.getElementById('zoomIn').click()); await sleep(250); }
    for (let i = 0; i < Number(process.env.ROT || 2); i++) { await p.evaluate(() => document.getElementById('rotR').click()); await sleep(400); }
    await sleep(2500);
    const raw = path.join(__dirname, 'cover-raw.png'); await p.screenshot({ path: raw });
    const fell = require('child_process').execSync('fc-list', { encoding: 'utf8' }).includes('IM FELL') ? 'IM FELL English' : 'Cardo';
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640">
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10160c" stop-opacity=".88"/><stop offset=".2" stop-color="#10160c" stop-opacity=".7"/><stop offset=".34" stop-color="#10160c" stop-opacity="0"/></linearGradient></defs>
      <rect width="480" height="640" fill="url(#g)"/>
      <text x="240" y="82" text-anchor="middle" font-family="${fell}, serif" font-size="58" fill="#f6ecd2" stroke="#2a1d0e" stroke-width="1" paint-order="stroke">${esc(TITLE)}</text>
      <text x="240" y="118" text-anchor="middle" font-family="${fell}, serif" font-style="italic" font-size="21" fill="#f6ecd2" stroke="#10160c" stroke-width="3" paint-order="stroke">${esc(SUB)}</text>
    </svg>`);
    const out = path.join(ROOT, 'cover.jpg');
    await sharp(raw).resize(480, 640).composite([{ input: svg, top: 0, left: 0 }]).jpeg({ quality: 86 }).toFile(out);
    fs.unlinkSync(raw);
    const shelf = path.join(ROOT, '..', '..', 'game-shelf', 'covers', 'rebels-redcoats.jpg');
    if (fs.existsSync(path.dirname(shelf))) fs.copyFileSync(out, shelf);
    console.log(`cover.jpg written (title font: ${fell})`);
  } finally { await b.close(); srv.close(); }
})();
