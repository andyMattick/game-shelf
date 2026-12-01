// NODE_PATH=$(npm root -g) node tests/hover.js: info cards on everything. Desktop: hovering a planet, a station and a
// system shows its card, from three camera angles (the ray-picks follow the camera). Phone: a tap opens a card, a long
// press too, tapping empty space closes it.
const H = require('./helpers.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const cardText = p => p.evaluate(() => { const c = document.getElementById('card'); return c.classList.contains('hidden') ? '' : c.textContent; });
(async () => {
  const b = await H.launch(), errs = [];
  try {
    const ctx = await b.newContext(H.DESK), p = await ctx.newPage(); H.watch(p, errs, 'desk');
    await p.addInitScript(() => { window.LF_TEST_SPEED = 0.15; });
    await H.start(p, 3, 'standard', { 'lf:fastBots': true }); await H.myTurn(p, 120000);
    const st = await p.evaluate(() => { const L = window.__lf, g = L.S.game, s = g.stations[g.turn.sid]; const pl = g.map.systems[s.sys === 0 ? 1 : s.sys].planets.find(id => L.LF.isGround(g.map.planets[id])); return { sid: s.id, sys: s.sys === 0 ? 1 : s.sys, pl }; });
    const angles = [[0, 1.0, 12], [1.3, 0.6, 11], [-2.2, 1.35, 13]];   // systems are drawn bigger since the graphics review
    for (const [i, [yaw, pitch, dist]] of angles.entries()) {
      await p.evaluate(([yaw, pitch, dist, sys]) => { const L = window.__lf, S = L.R._debug.map().systems[sys]; L.R._debug.view(yaw, pitch, dist, S.x, S.z); }, [yaw, pitch, dist, st.sys]); await H.sleep(2500);
      for (const [kind, id, re] of [['planet', st.pl, /BUGS|ORE/], ['station', st.sid, /FUEL|HULL/], ['sys', st.sys, /LANES/]]) {
        const xy = await H.pt(p, kind, id); if (!xy) { ok(false, `angle ${i}: ${kind} on screen`); continue; }
        await p.mouse.move(xy[0] + 40, xy[1] + 40); await H.sleep(150); await p.mouse.move(xy[0], xy[1]); await H.sleep(500);
        let txt = await cardText(p); if (!re.test(txt)) { const xy2 = await H.pt(p, kind, id); await p.mouse.move(xy2[0] + 30, xy2[1] + 30); await H.sleep(300); await p.mouse.move(xy2[0], xy2[1]); await H.sleep(700); txt = await cardText(p); } if (kind === 'sys' && !re.test(txt)) { await p.mouse.move(xy[0] + 3, xy[1] - 3); await H.sleep(400); txt = await cardText(p); }
        ok(re.test(txt), `angle ${i}: hovering the ${kind} shows its card`);
      }
      if (i === 0) await p.screenshot({ path: `${__dirname}/shots/hover-desk-planet.jpg`, quality: 78 });
    }
    await p.evaluate(() => window.__lf.R._debug.release());
    await ctx.close();
    const c2 = await b.newContext(H.PHONE), q = await c2.newPage(); H.watch(q, errs, 'phone');
    await q.addInitScript(() => { window.LF_TEST_SPEED = 0.15; });
    await H.start(q, 3, 'standard', { 'lf:fastBots': true }); await H.myTurn(q, 120000);
    const s2 = await q.evaluate(() => { const L = window.__lf, g = L.S.game, s = g.stations[g.turn.sid]; const sys = s.sys === 0 ? 1 : s.sys; return { sid: s.id, sys, pl: g.map.systems[sys].planets.find(id => L.LF.isGround(g.map.planets[id])) }; });
    await q.evaluate(sys => window.__lf.R.flySys(sys), s2.sys); await H.sleep(2500);
    let xy = await H.pt(q, 'planet', s2.pl); await q.touchscreen.tap(xy[0], xy[1]); await H.sleep(600);
    ok(/BUGS/.test(await cardText(q)), 'phone: tapping a planet opens its card');
    await q.screenshot({ path: `${__dirname}/shots/hover-phone-tap.jpg`, quality: 78 });
    const close = await q.$('#card [data-x]'); if (close) await close.tap(); await H.sleep(300);
    ok(!(await cardText(q)), 'phone: the card closes');
    xy = await H.pt(q, 'station', s2.sid);
    const cdp = await c2.newCDPSession(q);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: xy[0], y: xy[1] }] }); await H.sleep(800); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await H.sleep(500);
    ok(/FUEL|HULL/.test(await cardText(q)), 'phone: a long press on a station shows its card');
    await q.evaluate(() => window.__lf.hideCard());
    const empty = await q.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(), R = window.__lf.R; for (let y = 60; y < r.height - 120; y += 23) for (let x = 20; x < r.width - 20; x += 31) if (!R.hitAt(x, y)) return [r.left + x, r.top + y]; return [r.left + 20, r.top + 140]; });
    await q.touchscreen.tap(xy[0], xy[1]); await H.sleep(400); await q.touchscreen.tap(empty[0], empty[1]); await H.sleep(400);
    ok(!(await cardText(q)), 'phone: tapping empty space closes the card');
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
