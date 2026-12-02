// Taps land on the right square from every camera angle, plus camera-view screenshots.
// (These play as a returning player: the guided first-race tour is marked done. tests/ux.js covers the tour.)
//   NODE_PATH=$(npm root -g) node tests/pick-test.js
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/rust-runners/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
// wait for the camera to stop gliding (software GL in the test browser is slow)
const still = p => p.waitForFunction(() => { const c = window.__rr.R._debug.cam, T = c.ty; return Math.abs(c.tx - T.tx) + Math.abs(c.tz - T.tz) + Math.abs(c.yaw - T.yaw) + Math.abs(c.pitch - T.pitch) + Math.abs(c.dist - T.dist) < 0.01; }, null, { timeout: 30000, polling: 200 }).catch(() => {});
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const kind of ['desktop', 'phone']) {
    const phone = kind === 'phone';
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rr:tour', '"done"'); }); await p.reload();
    await p.evaluate(() => window.__rr.startLocal([{ name: 'You', pet: 'dog' }, { name: 'Mittens (bot)', pet: 'cat', bot: true }, { name: 'Clover (bot)', pet: 'bunny', bot: true }], true));
    await sleep(2500);
    ok(await p.evaluate(() => !!window.__rr.R.is3D), kind + ': 3D renderer is on');
    const views = [['chase', 0, 1], ['rotated', Math.PI / 4, 1], ['side', -Math.PI / 2, 1], ['low', Math.PI / 5, 0], ['high', -0.3, 2]];
    for (const [name, yaw, ang] of views) {
      await p.evaluate(([yaw, ang]) => { const R = window.__rr.R; R.recenter(); R.setAngle(ang); R.rotate(yaw); window.__rr.S.pick = null; window.__rr.refresh(); }, [yaw, ang]);
      await sleep(1500); await still(p); await still(p);
      await p.screenshot({ path: path.join(__dirname, 'shots', `after-${kind}-view-${name}.jpg`), type: 'jpeg', quality: 80 });
      // tap the centre of every destination square that's on screen; the pick must be that square
      const res = await p.evaluate(() => { const r = window.__rr, R = r.R, st = r.S.game, D = R._debug, out = [];
        const marks = r.RR.moveOptions(st, r.S.sel, r.S.die); for (const m of marks) { const q = D.project([m.col - 3, 0.03, -m.row]); if (q && q[0] > 60 && q[0] < innerWidth - 40 && q[1] > 10) out.push({ m, x: q[0], y: q[1] }); } return out; });
      let good = 0, tried = 0;
      for (const { m, x, y } of res.slice(0, 5)) {
        const box = await p.evaluate(() => { const b = document.querySelector('#cv').getBoundingClientRect(); return { x: b.left, y: b.top, h: b.height }; });
        if (y > box.h - 4) continue;
        await p.mouse.click(box.x + x, box.y + y); await sleep(120); tried++;
        const pk = await p.evaluate(() => window.__rr.S.pick && [window.__rr.S.pick.row, window.__rr.S.pick.col]);
        if (pk && pk[0] === m.row && pk[1] === m.col) good++; else console.log('   miss', name, 'wanted', m.row, m.col, 'got', pk);
      }
      ok(tried > 0 && good === tried, `${kind} ${name}: ${good}/${tried} taps picked the right square`);
      // tapping one of my rigs selects it
      await still(p);
      const car = await p.evaluate(() => { const r = window.__rr, st = r.S.game, D = r.R._debug; const mine = st.cars.filter(c => c.pid === r.S.viewer && c.state === 'run' && !c.moved && r.RR.moveOptions(st, c.id, r.S.die).length && c.id !== r.S.sel); for (const c of mine) { const s = D.shown[c.id], q = D.project([s.x, 0.25, s.z]); if (q && q[0] > 60 && q[0] < innerWidth - 40 && q[1] > 20 && q[1] < innerHeight) return { id: c.id, x: q[0], y: q[1] }; } return null; });
      if (car) { const box = await p.evaluate(() => { const b = document.querySelector('#cv').getBoundingClientRect(); return { x: b.left, y: b.top }; }); await p.evaluate(() => { window.__rr.S.pick = null; }); await p.mouse.click(box.x + car.x, box.y + car.y); await sleep(150); ok(await p.evaluate(id => window.__rr.S.sel === id, car.id), `${kind} ${name}: tapping a rig selects it`); }
    }
    ok(!errs.length, kind + ': no page errors ' + errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  // the 2D fallback still runs
  { const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL + '?view=2d'); await p.evaluate(() => window.__rr.startLocal([{ name: 'You', pet: 'dog' }, { name: 'B', pet: 'cat', bot: true }], true)); await sleep(1500);
    ok(await p.evaluate(() => !window.__rr.R.is3D && document.querySelectorAll('.cam3d.hidden').length === 3), '2D fallback runs and hides the 3D camera buttons');
    await p.evaluate(() => { const r = window.__rr, st = r.S.game; r.commit(r.S.viewer, r.RR.botOrders(st, r.S.viewer)); }); await sleep(3000);
    ok(!errs.length && await p.evaluate(() => window.__rr.S.game.turn === 2), '2D fallback plays a turn ' + errs.join('|'));
    await ctx.close(); }
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
