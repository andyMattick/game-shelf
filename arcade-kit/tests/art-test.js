// node arcade-kit/tests/art-test.js: the kit's art.js in a real browser (arcade-kit/ART.md).
// Serves made-up pages from memory (nothing is written to disk) and checks: no manifest, an empty manifest, a listed
// file that 404s, listed files that load (an image, its URL, WebGL textures for power-of-two and other sizes),
// bad manifest entries skipped without fetching, a broken manifest, files that aren't listed are never fetched,
// ?noart=1 fetches nothing, and Art.ready resolves within about 2 s even when a picture is slow (the slow picture
// still arrives later and Art.changed hears about it).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ART_JS = fs.readFileSync(path.join(__dirname, '..', 'art.js'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

const PAGE = `<!doctype html><meta charset="utf-8"><title>art</title><canvas id="gl" width="8" height="8"></canvas>
<script src="art.js"></script>
<script>window.T0 = performance.now(); window.HEARD = 0; Art.changed(() => window.HEARD++);
Art.ready.then(() => { window.READY_MS = performance.now() - window.T0; }, () => { window.REJECTED = true; });</script>`;

// one folder per case: what its art/ folder holds
let png = {};
const CASES = {
  missing: {},
  empty: { 'art/manifest.json': '{}' },
  broken: { 'art/manifest.json': '{"a": ' },
  gone: { 'art/manifest.json': JSON.stringify({ 'plane-a': 'plane-a.png' }) },
  loads: () => ({
    'art/manifest.json': JSON.stringify({ 'plane-a': 'plane-a.png', 'card-b': 'cards/card-b.png', 'gone-c': 'gone-c.png', 'Bad Id': 'x.png', 'up': '../secret.png', 'abs': 'https://example.com/x.png' }),
    'art/plane-a.png': png.pot, 'art/cards/card-b.png': png.npot, 'art/not-listed.png': png.pot, 'art/x.png': png.pot
  }),
  slow: () => ({ 'art/manifest.json': JSON.stringify({ 'slow-a': 'slow-a.png' }), 'art/slow-a.png': png.pot })
};
const log = [];
function serve() {
  return new Promise(res => {
    const srv = http.createServer((q, r) => {
      const u = decodeURIComponent(q.url.split('?')[0]); log.push(u);
      const [, name, ...rest] = u.split('/'); const file = rest.join('/');
      const c = typeof CASES[name] === 'function' ? CASES[name]() : CASES[name];
      if (!c) { r.writeHead(404); return r.end(); }
      const send = (type, body) => { r.writeHead(200, { 'Content-Type': type }); r.end(body); };
      if (file === '' || file === 'index.html') return send('text/html', PAGE);
      if (file === 'art.js') return send('text/javascript', ART_JS);
      if (!(file in c)) { r.writeHead(404); return r.end(); }
      const body = c[file], type = file.endsWith('.json') ? 'application/json' : 'image/png';
      if (name === 'slow' && file.endsWith('.png')) return setTimeout(() => send(type, body), 3500);
      send(type, body);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

(async () => {
  const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch();
  try {
    const pg = await browser.newPage();
    const errors = []; pg.on('pageerror', e => errors.push(e.message));
    // test pictures, made in the browser: 64x32 (power of two) and 30x20 (not), nose pointing right
    await pg.goto(base + '/empty/');
    const made = await pg.evaluate(() => [[64, 32], [30, 20]].map(([w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#e0f'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h / 2); g.lineTo(0, h); g.fill(); return c.toDataURL('image/png').split(',')[1]; }));
    png = { pot: Buffer.from(made[0], 'base64'), npot: Buffer.from(made[1], 'base64') };

    async function open(name, query) {
      log.length = 0;
      await pg.goto(`${base}/${name}/${query || ''}`);
      await pg.waitForFunction(() => window.READY_MS != null || window.REJECTED, null, { timeout: 5000 });
      return pg.evaluate(() => ({ ms: window.READY_MS, rejected: !!window.REJECTED, ids: Art.ids(), off: Art.off, heard: window.HEARD }));
    }
    const fetched = () => log.filter(u => u.includes('/art/'));

    let r = await open('missing');
    ok(!r.rejected && r.ids.length === 0 && r.ms < 2100, `no manifest: ready, no art (${Math.round(r.ms)} ms)`);
    ok(fetched().length === 1, `no manifest: only the manifest was asked for (${fetched().join(', ')})`);

    r = await open('empty');
    ok(!r.rejected && r.ids.length === 0 && fetched().length === 1, 'empty manifest: ready, no art, nothing else fetched');
    ok(await pg.evaluate(() => Art.has('x') === false && Art.img('x') === null && Art.url('x') === null && Art.texture(document.getElementById('gl').getContext('webgl'), 'x') === null), 'empty manifest: has/img/url/texture all say no file');

    r = await open('broken');
    ok(!r.rejected && r.ids.length === 0, 'broken manifest: ready, no art, no error');

    r = await open('gone');
    ok(!r.rejected && r.ids.length === 0 && r.ms < 2100, 'listed file that 404s: ready, behaves as no file');
    ok(await pg.evaluate(() => !Art.has('plane-a') && Art.img('plane-a') === null && Art.url('plane-a') === null), 'listed file that 404s: has false, img and url null');

    r = await open('loads');
    ok(!r.rejected && r.ids.sort().join() === 'card-b,plane-a', `listed files load: ${r.ids.join(', ')}`);
    ok(r.heard === 2, `Art.changed heard each picture (${r.heard})`);
    const f = fetched().sort();
    ok(f.join() === ['/loads/art/cards/card-b.png', '/loads/art/gone-c.png', '/loads/art/manifest.json', '/loads/art/plane-a.png'].join(), `only listed, valid files were fetched (${f.join(', ')})`);
    const d = await pg.evaluate(() => {
      const im = Art.img('plane-a'), gl = document.getElementById('gl').getContext('webgl', { premultipliedAlpha: false });
      const t1 = Art.texture(gl, 'plane-a'), t1b = Art.texture(gl, 'plane-a'), t2 = Art.texture(gl, 'card-b'), t3 = Art.texture(gl, 'gone-c'), tp = Art.texture(gl, 'plane-a', { premultiply: true });
      return { w: im && im.naturalWidth, isImg: im instanceof HTMLImageElement, url: Art.url('card-b'), t1: !!t1, same: t1 === t1b, t2: !!t2, t3, other: tp !== t1 && !!tp, err: gl.getError(), bound: gl.getParameter(gl.TEXTURE_BINDING_2D) };
    });
    ok(d.isImg && d.w === 64, 'Art.img gives the loaded image');
    ok(/\/loads\/art\/cards\/card-b\.png$/.test(d.url || ''), 'Art.url gives its URL');
    ok(d.t1 && d.same && d.t2 && d.t3 === null && d.other, 'Art.texture: power-of-two and other sizes, cached, null for no file, separate premultiplied copy');
    ok(d.err === 0 && d.bound === null, 'Art.texture leaves no GL error and restores the bound texture');

    r = await open('loads', '?noart=1');
    ok(!r.rejected && r.off === true && r.ids.length === 0 && fetched().length === 0, '?noart=1: ready, no art, nothing fetched');

    r = await open('slow');
    ok(!r.rejected && r.ids.length === 0 && r.ms >= 1900 && r.ms < 2600, `slow picture: ready after about 2 s without it (${Math.round(r.ms)} ms)`);
    await pg.waitForFunction(() => Art.has('slow-a'), null, { timeout: 5000 }).catch(() => {});
    ok(await pg.evaluate(() => Art.has('slow-a') && window.HEARD === 1), 'slow picture: arrives later and Art.changed hears it');

    ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join('; ') : ''}`);
  } finally {
    await browser.close(); srv.close();
  }
  console.log(fails ? `${fails} FAILED` : 'all art.js checks passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
