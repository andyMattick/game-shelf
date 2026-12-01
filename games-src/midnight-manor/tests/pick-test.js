// Taps land on the right thing from every camera angle (ray-picked 3D board). NODE_PATH=$(npm root -g) node tests/pick-test.js
const { chromium } = require('playwright');
const URL = process.env.MM_URL || 'http://localhost:8800/midnight-manor/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [dev, vp] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
    const page = await (await browser.newContext({ viewport: vp, hasTouch: dev === 'phone' })).newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(500);
    ok(await page.evaluate(() => { __mm.startLocal([{ name: 'You', pet: 'dog' }, { name: 'Cat 🤖', pet: 'cat', bot: true }], true); return !!__mm.R.is3D; }), dev + ': 3D renderer in use');
    // a grown house, my turn, in a room with a door to open
    await page.evaluate(() => { const { MM, resumeLocal } = __mm; let st = MM.newGame({ seed: 99, players: [{ name: 'You', pet: 'dog' }, { name: 'Cat 🤖', pet: 'cat', bot: true }] }); let n = 0; while (n++ < 6000 && (st.rooms.length < 9 || st.turn !== 0 || st.actions < 3 || st.pending || !MM.legal(st, 0).some(a => a.t === 'open') || !MM.legal(st, 0).some(a => a.t === 'move')) && st.phase === 'play') st = MM.apply(st, st.turn, MM.botAction(st, st.turn)); resumeLocal({ v: 1, game: st, viewer: 0 }); __mm.S.paused = true; });
    await sleep(1200); await page.evaluate(() => document.querySelectorAll('#overlayRoot .overlay,.toast').forEach(o => o.remove()));
    for (const [yaw, pitch] of [[0, 0.98], [0.9, 0.7], [2.3, 1.1], [3.4, 0.62], [-1.6, 1.32], [4.8, 0.45]]) {
      const r = await page.evaluate(async ([yaw, pitch]) => {
        const R = __mm.R, c = R._debug.cam; c.t.yaw = yaw; c.t.pitch = pitch; await new Promise(r => setTimeout(r, 1300));
        const rect = document.querySelector('#cv').getBoundingClientRect();
        let tested = 0, missed = [];
        for (const t of R._debug.targets()) {
          let p;
          if (t.box) { const b = t.box; p = R.project([(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]); }
          else { const q = t.plane; p = R.project([(q[0] + q[2]) / 2, t.y, (q[1] + q[3]) / 2]); }
          if (!p || p[0] < 30 || p[1] < 30 || p[0] > rect.width - 70 || p[1] > rect.height - 30) continue;
          tested++;
          const hits = R.hitAt(p[0], p[1]);
          if (!hits.some(h => h.kind === t.kind && JSON.stringify(h.data) === JSON.stringify(t.data))) missed.push(t.kind + JSON.stringify(t.data));
        }
        return { tested, missed };
      }, [yaw, pitch]);
      ok(r.tested > 5 && r.missed.length === 0, `${dev} yaw ${yaw} pitch ${pitch}: ${r.tested} targets hit where they are drawn${r.missed.length ? ' MISSED ' + r.missed.join(' ') : ''}`);
    }
    // a real click on the glowing door from a turned camera opens it
    await page.evaluate(() => { __mm.S.paused = false; const c = __mm.R._debug.cam; c.t.yaw = 2.2; c.t.pitch = 0.9; }); await sleep(1400);
    const door = await page.evaluate(() => { const { S, MM, R } = __mm; const a = MM.legal(S.game, 0).find(x => x.t === 'open'); const t = R._debug.targets().find(t => t.kind === 'door' && t.data.room === S.game.players[0].room && t.data.side === a.side); const b = t.box, p = R.project([(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]); const rc = document.querySelector('#cv').getBoundingClientRect(); return { x: rc.left + p[0], y: rc.top + p[1], v: S.game.v }; });
    if (dev === 'phone') await page.touchscreen.tap(door.x, door.y); else await page.mouse.click(door.x, door.y);
    await sleep(400);
    ok(await page.evaluate(v => __mm.S.game.v === v + 1 && __mm.S.game.fx.kind === 'roll', door.v), dev + ': clicking the glowing door from a turned camera rolls the door die');
    { const t0 = Date.now(); while (Date.now() - t0 < 45000 && await page.evaluate(() => __mm.R.busy())) await sleep(200); ok(!(await page.evaluate(() => __mm.R.busy())), dev + ': the door animation finishes (' + (Date.now() - t0) + ' ms)'); }
    // walk: click a room you can move to
    const probe = () => page.evaluate(() => { const { S, MM, R } = __mm; document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); const st = S.game; if (st.turn !== 0 || st.actions < 1) return null; const a = MM.legal(st, 0).find(x => x.t === 'move' && x.to !== 'out' && st.rooms[x.to].f === R.floor) || MM.legal(st, 0).find(x => x.t === 'move' && x.to !== 'out'); if (!a) return null; const r = st.rooms[a.to]; if (r.f !== R.floor) return { floor: r.f }; const p = R.project([r.x + 0.5, (r.f - 1) * 1.15, r.y + 0.62]); const rc = document.querySelector('#cv').getBoundingClientRect(); return { x: rc.left + p[0], y: rc.top + p[1], v: st.v, to: a.to }; });
    let mv = await probe(); if (mv && mv.floor != null) { await page.evaluate(f => __mm.R.setFloor(f), mv.floor); await sleep(4000); mv = await probe(); }
    console.log('   move probe:', JSON.stringify(mv), await page.evaluate(() => JSON.stringify({ turn: __mm.S.game.turn, act: __mm.S.game.actions, busy: __mm.R.busy(), floor: __mm.R.floor, pend: __mm.S.game.pending })));
    if (mv) { console.log('   hits:', JSON.stringify(await page.evaluate(m => { const rc = document.querySelector('#cv').getBoundingClientRect(); return __mm.R.hitAt(m.x - rc.left, m.y - rc.top); }, mv))); await page.mouse.click(mv.x, mv.y); await sleep(400); console.log('   toasts:', await page.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' / '))); ok(await page.evaluate(m => __mm.S.game.v === m.v + 1 && __mm.S.game.players[0].room === m.to, mv), dev + ': clicking a room walks there'); }
    ok(!errs.length, dev + ': no page errors' + (errs.length ? ' ' + errs.join(' | ') : ''));
  }
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
