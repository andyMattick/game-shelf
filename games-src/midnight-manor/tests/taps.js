// NODE_PATH=$(npm root -g) node tests/taps.js [3d|2d|both]: tap targets you can hit (Andy, Dec 12, 2026: "The rooms are
// often too small and difficult to click on what I want").
// On a phone held upright (390x664) and sideways (844x390), with touch, and on desktop (1280x800), in the 3D view and
// the 2D view (?flat=1): at the start of a game, mid-game at the starting zoom, and mid-game zoomed out, it taps every
// point of the house (every 3-4 px) and checks that
//  - every thing the current step can use (rooms you can walk to, doors you can open, furniture you can search,
//    chests, the front door) is on screen and can be hit over at least 44 x 44 px (on its own, or through the chooser);
//  - every room you can walk to shows at least 44 x 44 px of floor;
//  - where two usable things could be meant, the tap always opens the chooser: it never guesses silently;
//  - a tap on a usable thing never does something else instead.
// Then, with real touch events on a phone: a pinch zooms and is never a tap, one finger slides the house and is never a
// tap, a double-tap on empty floor zooms in, a tap on two things at once opens the chooser and its button acts.
// It serves the game folder itself on a free port (or uses MM_URL).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => { const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const VIEWS = [
  ['phone upright', { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ['phone sideways', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ['desktop', { viewport: { width: 1280, height: 800 } }],
];
const P3 = `[{ name: 'You', pet: 'dog' }, { name: 'Cat 🤖', pet: 'cat', bot: true }, { name: 'Bunny 🤖', pet: 'bunny', bot: true }]`;
const SCEN = {
  start: `(() => { const { MM, resumeLocal } = __mm; let st = MM.newGame({ seed: 31, players: ${P3} }); let n = 0; while (n++ < 400 && (st.turn !== 0 || st.pending) && st.phase === 'play') st = MM.apply(st, st.turn, MM.botAction(st, st.turn)); resumeLocal({ v: 1, game: st, viewer: 0 }); })()`,
  mid: `(() => { const { MM, resumeLocal } = __mm; let st = MM.newGame({ seed: 4242, players: ${P3} }); let n = 0; while (n++ < 4000 && (st.rooms.length < 12 || st.turn !== 0 || st.actions < 3 || st.pending || st.players[0].room === 'out' || !MM.legal(st, 0).some(a => a.t === 'open') || MM.legal(st, 0).filter(a => a.t === 'move').length < 2) && st.phase === 'play') st = MM.apply(st, st.turn, MM.botAction(st, st.turn)); resumeLocal({ v: 1, game: st, viewer: 0 }); })()`,
};
// in the page: tap every point (without acting), and sum up what each tap would do
const SWEEP = `(step => {
  const I = __mm, R = I.R, S = I.S, st = S.game, MM = I.MM, v = S.viewer, L = MM.legal(st, v);
  const cv = document.querySelector('#cv'), box = cv.getBoundingClientRect(), surface = R.is3D ? cv.nextSibling : cv;
  const key = a => a.t === 'move' || a.t === 'passage' ? 'walk to the ' + MM.roomName(st, a.to) : a.t === 'enter' ? 'walk to the Foyer' : a.t === 'open' ? 'open the ' + a.side + ' door' : a.t === 'search' ? 'search the ' + a.obj : a.t === 'exit' ? 'the front door' : a.t === 'clue' && a.chest != null ? 'chest ' + (a.chest + 1) : null;
  const wanted = [...new Set(L.map(key).filter(Boolean))];
  const reach = {}, foot = {}; let samples = 0, ambiguous = 0, silent = 0, wrong = 0; const wrongs = {};
  const add = (o, k, x, y) => (o[k] = o[k] || []).push([x, y]);
  for (let y = step / 2; y < box.height; y += step) for (let x = step / 2; x < box.width; x += step) {
    if (document.elementFromPoint(box.left + x, box.top + y) !== surface) continue; samples++;
    const hits = R.hitAt(x, y), c = I.tapCandidates(hits), r = I.resolveTap(hits);
    for (const h of hits) if (h.kind === 'room' && h.d === 0 && !h.top) add(foot, MM.roomName(st, h.data.room), x, y);
    const core = c.valid.filter(q => q.h.d === 0), top = core.filter(q => q.h.top);
    const amb = (core.length > 1 && top.length !== 1) || (core.length === 0 && c.valid.length > 1 && !c.thing);
    if (amb) { ambiguous++; if (!(r && r.choose)) silent++; }
    const got = r && r.act ? key(r.act) : null;
    if (got) add(reach, got, x, y);
    if (r && r.choose) for (const q of r.choose) add(reach, key(q.act), x, y);
    if (c.valid.length && !(r && (r.act || r.choose)) && !c.thing) { wrong++; wrongs[r ? (r.h ? r.h.kind : '?') : 'nothing'] = 1; }
  }
  // the size of a region: the side of the biggest square that fits inside it (a finger needs a 44 x 44 px square)
  const runs = pts => { const set = new Set(pts.map(p => Math.round(p[0] / step) + ',' + Math.round(p[1] / step))); const dp = {}; let best = 0; const xs = pts.map(p => Math.round(p[0] / step)), ys = pts.map(p => Math.round(p[1] / step)); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!set.has(x + ',' + y)) continue; const v = 1 + Math.min(dp[(x - 1) + ',' + y] || 0, dp[x + ',' + (y - 1)] || 0, dp[(x - 1) + ',' + (y - 1)] || 0); dp[x + ',' + y] = v; if (v > best) best = v; } return [best * step, best * step]; };
  const sizes = {}; for (const k of wanted) sizes[k] = reach[k] ? runs(reach[k]) : null;
  const walk = L.filter(a => a.t === 'move' && a.to !== 'out' && st.rooms[a.to].f === R.floor).map(a => MM.roomName(st, a.to)), feet = {};
  for (const n of walk) feet[n] = foot[n] ? runs(foot[n]) : null;
  return { renderer: R.is3D ? '3D' : '2D', samples, ambiguous, silent, wrong, wrongs: Object.keys(wrongs), sizes, feet, roomPx: Math.round(R.roomPx ? R.roomPx() : 0) };
})`;

async function view(browser, url, flat, name, opts) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), errs = [];
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(url + (flat ? '?flat=1' : '')); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mm:tour', '"done"'); }); await page.reload(); await sleep(700);
  const tag = `${flat ? '2D' : '3D'} ${name}`; let startPx = 0;
  for (const sc of ['start', 'mid', 'mid zoomed out']) {
    if (sc === 'mid zoomed out') { await page.evaluate(() => __mm.R.zoom(0.5)); await sleep(1500); } else { await page.evaluate(SCEN[sc]); await sleep(300); await page.evaluate(() => { __mm.S.paused = true; }); await sleep(2600); }
    await page.evaluate(() => document.querySelectorAll('#overlayRoot .overlay,.toast,#passCover').forEach(o => o.remove()));
    const m = await page.evaluate(`${SWEEP}(${name === 'desktop' ? 4 : 3})`);
    if (sc === 'mid') startPx = m.roomPx;
    const small = Object.entries(m.sizes).filter(([, s]) => !s || s[0] < 44 || s[1] < 44).map(([k, s]) => `${k} ${s ? s.join('x') : 'off screen'}`);
    ok(!small.length, `${tag}, ${sc}: every usable thing has a 44 x 44 px spot or bigger that hits it (${Object.entries(m.sizes).map(([k, s]) => `${k} ${s ? s.join('x') : '-'}`).join(', ')})${small.length ? ' SMALL: ' + small.join(', ') : ''}`);
    const tiny = Object.entries(m.feet).filter(([, s]) => !s || s[0] < 44 || s[1] < 44);
    ok(!tiny.length, `${tag}, ${sc}: rooms you can walk to show a 44 x 44 px patch of floor or bigger (${Object.entries(m.feet).map(([k, s]) => `${k} ${s ? s.join('x') : '-'}`).join(', ')}; a room is ${m.roomPx} px across)`);
    ok(m.silent === 0, `${tag}, ${sc}: overlapping targets always open the chooser (${m.ambiguous} of ${m.samples} tap points could mean two things; ${m.silent} guessed silently)`);
    ok(m.wrong === 0, `${tag}, ${sc}: a tap near a usable thing never does something else${m.wrong ? ' (' + m.wrong + ' points: ' + m.wrongs.join(', ') + ')' : ''}`);
  }
  // real touch on the phones
  if (opts.hasTouch) {
    await page.evaluate(SCEN.mid); await sleep(300); await page.evaluate(() => { __mm.S.paused = true; }); await sleep(2600);
    await page.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay,.toast,#passCover').forEach(o => o.remove()); __mm.S.paused = false; clearTimeout(__mm.S.botT); });
    const cdp = await ctx.newCDPSession(page);
    const rc = await page.evaluate(() => { const r = document.querySelector('#cv').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const touch = (type, ps) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: ps.map((p, i) => ({ x: p[0], y: p[1], id: i })) });
    const state = () => page.evaluate(() => ({ v: __mm.S.game.v, px: __mm.R.roomPx(), pick: !!document.getElementById('tapPick') }));
    const cx = rc.x + rc.w / 2, cy = rc.y + rc.h / 2;
    // pinch out
    let s0 = await state();
    await touch('touchStart', [[cx - 30, cy], [cx + 30, cy]]); for (let k = 1; k <= 8; k++) { await touch('touchMove', [[cx - 30 - k * 10, cy], [cx + 30 + k * 10, cy]]); await sleep(16); }
    // lift one finger; the one left over slides a little and is never a tap
    await touch('touchMove', [[cx - 110, cy]]); await touch('touchMove', [[cx - 100, cy + 4]]); await touch('touchEnd', []); await sleep(500);
    let s1 = await state();
    ok(s1.px > s0.px * 1.6 && s1.v === s0.v && !s1.pick, `${tag}: a pinch zooms in (room ${Math.round(s0.px)} → ${Math.round(s1.px)} px) and is never a tap`);
    // one finger slides the house, never a tap
    const before = await page.evaluate(() => { const c = __mm.R._debug && __mm.R._debug.cam; return c ? [c.t.tx, c.t.tz] : null; });
    await touch('touchStart', [[cx, cy]]); for (let k = 1; k <= 6; k++) { await touch('touchMove', [[cx + k * 12, cy + k * 6]]); await sleep(16); } await touch('touchEnd', []); await sleep(400);
    const after = await page.evaluate(() => { const c = __mm.R._debug && __mm.R._debug.cam; return c ? [c.t.tx, c.t.tz] : null; });
    s1 = await state();
    ok(s1.v === s0.v && !s1.pick && (!before || Math.hypot(after[0] - before[0], after[1] - before[1]) > 0.05), `${tag}: one finger slides the house and is never a tap`);
    // 🎯 fits my area again
    await page.click('#recenter'); await sleep(1500); const s2 = await state();
    ok(Math.abs(s2.px - startPx) < startPx * 0.3, `${tag}: 🎯 brings back the starting zoom (${Math.round(s2.px)} px a room)`);
    // a tap where two usable things meet opens the chooser, and its button acts
    for (let k = 0; k < 80 && await page.evaluate(() => __mm.R.busy()); k++) await sleep(250);
    const amb = await page.evaluate(() => { const R = __mm.R, cv = document.querySelector('#cv').getBoundingClientRect(); for (let y = 10; y < cv.height; y += 4) for (let x = 10; x < cv.width; x += 4) { if (document.elementFromPoint(cv.left + x, cv.top + y) !== (R.is3D ? document.querySelector('#cv').nextSibling : document.querySelector('#cv'))) continue; const r = __mm.resolveTap(R.hitAt(x, y)); if (r && r.choose) return { x: cv.left + x, y: cv.top + y, n: r.choose.length }; } return null; });
    if (amb) {
      await page.touchscreen.tap(amb.x, amb.y); await sleep(400);
      const pk = await page.evaluate(() => { const b = document.getElementById('tapPick'); return b ? [...b.querySelectorAll('button:not(.cx)')].map(x => ({ t: x.textContent, w: x.offsetWidth, h: x.offsetHeight })) : null; });
      const why = pk ? '' : await page.evaluate(() => JSON.stringify({ busy: __mm.R.busy(), turn: __mm.S.game.turn, paused: __mm.S.paused, sel: __mm.S.select, picks: window.__mmPicks, card: document.getElementById('card').innerText.slice(0, 80), toasts: [...document.querySelectorAll('.toast')].map(t => t.textContent) }));
      ok(pk && pk.length === amb.n && pk.every(b => b.h >= 44), `${tag}: a tap on two things at once opens the chooser (${pk ? pk.map(b => b.t).join(' / ') : 'none ' + why + ' n=' + amb.n})`);
      await page.screenshot({ path: path.join(__dirname, 'shots', `taps-${flat ? '2d' : '3d'}-${name.replace(' ', '-')}-chooser.png`) });
      const v0 = (await state()).v;
      await page.evaluate(() => { const b = document.querySelector('#tapPick button:not(.cx)'); if (b) b.click(); }); await sleep(600);
      await page.evaluate(() => document.querySelectorAll('#overlayRoot .overlay [data-close]').length && 0);
      const s3 = await state(), sheet = await page.evaluate(() => !!document.querySelector('#overlayRoot .overlay'));
      ok(!s3.pick && (s3.v === v0 + 1 || sheet), `${tag}: the chooser's button does what it says`);
    } else ok(true, `${tag}: (no spot where two things meet in this house: chooser checked in the other views)`);
    // double-tap on empty floor zooms in (sent in the page: this test browser takes half a second per touch event)
    await page.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); clearTimeout(__mm.S.botT); });
    for (let k = 0; k < 60 && await page.evaluate(() => __mm.R.busy()); k++) await sleep(250);
    await page.evaluate(() => { __mm.S.paused = true; document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); }); await sleep(300);
    const empty = await page.evaluate(() => { const R = __mm.R, cv = document.querySelector('#cv').getBoundingClientRect(); for (let y = 20; y < cv.height - 20; y += 6) for (let x = 20; x < cv.width - 20; x += 6) { if (document.elementFromPoint(cv.left + x, cv.top + y) !== (R.is3D ? document.querySelector('#cv').nextSibling : document.querySelector('#cv'))) continue; if (!R.hitAt(x, y).length) return { x: cv.left + x, y: cv.top + y }; } return null; });
    if (empty) { const a = await state(); await page.evaluate(e => { const R = __mm.R, t = R.is3D ? document.querySelector('#cv').nextSibling : document.querySelector('#cv'); const ev = type => t.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: e.x, clientY: e.y, bubbles: true })); ev('pointerdown'); ev('pointerup'); ev('pointerdown'); ev('pointerup'); }, empty); await sleep(800); const b = await state(); ok(b.px > a.px * 1.5 && b.v === a.v, `${tag}: a double-tap on empty floor zooms in (${Math.round(a.px)} → ${Math.round(b.px)} px)${b.px > a.px * 1.5 ? '' : ' taps ' + JSON.stringify(await page.evaluate(() => [__mm.R.busy(), !!__mm.S.tapPick, __mm.S.game.turn]))}`); }
  }
  ok(!errs.length, `${tag}: no page errors${errs.length ? ' ' + errs.slice(0, 3).join(' | ') : ''}`);
  await ctx.close();
}

(async () => {
  let srv = null, url = process.env.MM_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  fs.mkdirSync(path.join(__dirname, 'shots'), { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try { for (const flat of which === 'both' ? [false, true] : [which === '2d']) for (const [n, o] of VIEWS) await view(browser, url, flat, n, o); }
  catch (e) { ok(false, 'tap test threw: ' + e.message); }
  finally { await browser.close(); if (srv) srv.close(); }
  console.log(fails ? `\n${fails} failed` : '\ntap test passed');
  process.exit(fails ? 1 : 0);
})();
