// node tests/art.js: plane pictures through the kit's art.js (arcade-kit/ART.md), in the browser.
// The game ships an empty art/manifest.json, so it must look exactly as it did before pictures existed. This test:
//   1. as shipped ({}): no page errors, no picture loaded, nothing fetched from art/ but the manifest, and the
//      side-pick, seat and HUD plane icons are the same pixels as with ?noart=1 (the code-drawn path);
//   2. with a made-up manifest and four test pictures (made in the browser and served from memory, never written to
//      the art folder): the side-pick and HUD plane icons are the pictures (their test colour shows), the flat map
//      (?flat=1) draws them, shadows included, and the 3D view still runs with its own plane meshes;
//   3. the same made-up manifest with ?noart=1: nothing fetched, and the icons are the code-drawn ones again.
// Screenshots: tests/shots/art-*.jpg. It serves the game folder itself on a free port.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => { const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const SHOT = n => path.join(__dirname, 'shots', `art-${n}.jpg`);
fs.mkdirSync(path.join(__dirname, 'shots'), { recursive: true });

// a test colour per squadron, nothing like the game's own
const TEST = { falcons: [255, 0, 255], kestrels: [0, 255, 255], ravens: [255, 255, 0], hornets: [120, 0, 255] };

// counts drawImage calls that draw a picture from art/ (the plane pictures)
const SPY = () => {
  window.__artDraws = 0;
  const d = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (im) { if (im && im.src && /\/art\//.test(im.src)) window.__artDraws++; return d.apply(this, arguments); };
};
// does a data URL / image src show this colour (at least a few pixels)?
const HAS_COLOUR = async ([src, rgb]) => {
  const im = new Image(); im.src = src; await im.decode();
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && Math.abs(d[i] - rgb[0]) < 12 && Math.abs(d[i + 1] - rgb[1]) < 12 && Math.abs(d[i + 2] - rgb[2]) < 12) n++;
  return n;
};
const icons = p => p.evaluate(() => ({
  sides: [...document.querySelectorAll('#sidePick img')].map(i => i.src),
  seats: [...document.querySelectorAll('#passSeats img')].map(i => i.src),
  hud: [...document.querySelectorAll('.sqs .sq i')].map(i => i.style.backgroundImage.slice(5, -2))
}));

(async () => {
  const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  try {
    // the test pictures: a top-down plane shape, nose pointing right, on a transparent 128x128
    const mk = await browser.newPage();
    const pics = {};
    for (const [sq, [r, g, b]] of Object.entries(TEST)) {
      const b64 = await mk.evaluate(([r, g, b]) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(48, 8, 26, 112); x.beginPath(); x.moveTo(8, 52); x.lineTo(118, 64); x.lineTo(8, 76); x.fill(); x.fillRect(6, 44, 14, 40); return c.toDataURL('image/png').split(',')[1]; }, [r, g, b]);
      pics[`plane-${sq}.png`] = Buffer.from(b64, 'base64');
    }
    await mk.close();
    const MANIFEST = JSON.stringify(Object.fromEntries(Object.keys(TEST).map(sq => [`plane-${sq}`, `plane-${sq}.png`])));

    async function run(name, query, withArt) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage(), errs = [], artReqs = [];
      p.on('pageerror', e => errs.push(e.message));
      p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|net::/i.test(m.text())) errs.push(m.text()); });
      p.on('request', q => { if (/\/art\//.test(q.url())) artReqs.push(q.url().replace(/^.*\/art\//, 'art/')); });
      if (withArt) await p.route('**/art/**', rt => { const f = rt.request().url().replace(/\?.*$/, '').replace(/^.*\/art\//, ''); if (f === 'manifest.json') return rt.fulfill({ contentType: 'application/json', body: MANIFEST }); if (pics[f]) return rt.fulfill({ contentType: 'image/png', body: pics[f] }); return rt.fulfill({ status: 404, body: '' }); });
      await p.addInitScript(SPY);
      await p.addInitScript(() => { window.SA_TEST_SPEED = 0.25; try { localStorage.setItem('sa:tour', '"done"'); localStorage.setItem('sa:fastBots', 'true'); localStorage.setItem('sa:side', '0'); localStorage.setItem('sa:coach', 'false'); localStorage.setItem('arcade:profile', '{"name":"Rosa"}'); } catch (e) { /* none */ } });
      await p.goto(base + query);
      await p.evaluate(() => window.Art.ready);
      await sleep(300);
      const title = await icons(p);
      await p.screenshot({ path: SHOT(name + '-title'), type: 'jpeg', quality: 75 });
      await p.click('#startBots');
      await waitFor(p, () => !!(window.__sa && window.__sa.S.game) && document.querySelectorAll('.sqs .sq i').length === 12, null, 60000);
      await sleep(1500);
      const game = await icons(p);
      const out = { errs, artReqs, title, hud: game.hud, ids: await p.evaluate(() => window.Art.ids()), draws: await p.evaluate(() => window.__artDraws), three: await p.evaluate(() => !!(window.__sa.R && window.__sa.R.three)) };
      out.colour = async (src, sq) => p.evaluate(HAS_COLOUR, [src, TEST[sq]]);
      out.page = p; out.ctx = ctx;
      await p.screenshot({ path: SHOT(name + '-game'), type: 'jpeg', quality: 75 });
      return out;
    }

    // 1. as shipped, and the code-drawn path (?noart=1), flat map
    const shipped = await run('shipped', '?flat=1', false);
    const plain = await run('noart', '?flat=1&noart=1', true);
    ok(!shipped.errs.length && !plain.errs.length, `as shipped: no page errors${shipped.errs.concat(plain.errs).length ? ': ' + shipped.errs.concat(plain.errs).join(' | ') : ''}`);
    ok(shipped.ids.length === 0 && shipped.draws === 0, 'as shipped: no pictures loaded or drawn');
    ok(shipped.artReqs.join() === 'art/manifest.json', `as shipped: only the manifest was fetched (${shipped.artReqs.join(', ')})`);
    ok(plain.artReqs.length === 0 && plain.ids.length === 0 && plain.draws === 0, '?noart=1 with pictures on offer: nothing fetched, nothing drawn');
    const same = (a, b) => a.length > 0 && a.length === b.length && a.every((s, i) => s === b[i]);
    ok(same(shipped.title.sides, plain.title.sides) && same(shipped.title.seats, plain.title.seats), `as shipped: side-pick and seat icons are the code-drawn pixels (${shipped.title.sides.length + shipped.title.seats.length} icons)`);
    ok(same(shipped.hud, plain.hud), `as shipped: HUD plane icons are the code-drawn pixels (${shipped.hud.length} icons)`);
    ok(!shipped.three && !plain.three, 'flat map in use (?flat=1)');

    // 2. with test pictures, flat map
    const art = await run('pictures-flat', '?flat=1', true);
    ok(!art.errs.length, `with pictures: no page errors${art.errs.length ? ': ' + art.errs.join(' | ') : ''}`);
    ok(art.ids.sort().join() === 'plane-falcons,plane-hornets,plane-kestrels,plane-ravens', `with pictures: all four loaded (${art.ids.join(', ')})`);
    ok(art.title.sides.length === 2 && await art.colour(art.title.sides[0], 'falcons') > 50 && await art.colour(art.title.sides[1], 'ravens') > 50, 'with pictures: the side-pick icons are the Falcons and Ravens pictures');
    ok(await art.colour(art.title.seats[0], 'falcons') > 30, 'with pictures: the seat icons use the pictures');
    const hudOk = [];
    for (const [i, sq] of [[0, 'falcons'], [3, 'kestrels'], [6, 'ravens'], [9, 'hornets']]) hudOk.push(await art.colour(art.hud[i], sq) > 20);
    ok(art.hud.length === 12 && hudOk.every(Boolean), `with pictures: every squadron's HUD icons are its picture (${hudOk.join(', ')})`);
    ok(!same(art.hud, plain.hud), 'with pictures: the HUD icons differ from the code-drawn ones');
    ok(art.draws > 12, `with pictures: the flat map draws them (${art.draws} picture draws)`);
    // the map itself shows the test colours where the planes are parked
    const mapPx = await art.page.evaluate(() => { const c = document.getElementById('cv'); const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; const n = [0, 0]; for (let i = 0; i < d.length; i += 16) { if (d[i] > 240 && d[i + 1] < 20 && d[i + 2] > 240) n[0]++; if (d[i] > 240 && d[i + 1] > 240 && d[i + 2] < 20) n[1]++; } return n; });
    ok(mapPx[0] > 20 && mapPx[1] > 20, `with pictures: Falcons and Ravens pictures are on the flat map (${mapPx.join(' and ')} sampled pixels)`);
    await art.ctx.close();

    // 3. the 3D view keeps its meshes; the HUD still uses the pictures
    const art3 = await run('pictures-3d', '', true);
    ok(!art3.errs.length, `3D with pictures: no page errors${art3.errs.length ? ': ' + art3.errs.join(' | ') : ''}`);
    ok(await art3.colour(art3.hud[0], 'falcons') > 20, `3D with pictures: HUD icons use the pictures (3D view: ${art3.three ? 'yes' : 'no WebGL here, flat map'})`);
    await art3.ctx.close(); await shipped.ctx.close(); await plain.ctx.close();
  } finally {
    await browser.close(); srv.close();
  }
  console.log(fails ? `${fails} FAILED` : 'all Sky Aces art checks passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
