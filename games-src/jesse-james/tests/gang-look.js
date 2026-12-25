// NODE_PATH=$(npm root -g) node tests/gang-look.js [w h] [side j|l]: a quick look at Gang v Gang as setup offers it
// (rival gangs: j rides both gangs, l the posse), played with clicks on the ride list and the first way to go.
// SHOTS=<dir> saves title, start, mid, later (and end, endmap with END=1) there, on the 3D board; without SHOTS nothing
// is written and the look runs on the flat map. STEPS=<n> rides (30), SP=<speed> (0.3), END=1 plays to the result.
// Fails if a click on a ride does nothing, the board reports an error, or the page does.
const { chromium } = require('playwright');
const kit = require('./play-kit.js');
const W = +process.argv[2] || 1280, H = +process.argv[3] || 800, SIDE = process.argv[4] || 'j';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await kit.launch(chromium);
  const phone = W < 900;
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | '))); p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|net::|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  // (the test server has no favicon: the browser's own request for one is not the game's)
  const shot = kit.shooter(p, '');
  await kit.start(p, { side: SIDE, speed: +process.env.SP || 0.3, fast: true, touch: phone, gl: !!kit.SHOTS, title: () => shot(`title-${W}`) });
  ok(await kit.myTurn(p), 'my first move comes'); await shot(`start-${SIDE}-${W}`);
  // one step: the way to go if a choice is open (the job first), else the first ride listed; then the state must change
  const KEY = () => { const g = __jj.S.game, F = __jj.full(); return [g.phase, g.fx.seq, F && F.secret && F.secret.gfx ? F.secret.gfx.seq : '', __jj.S.choice ? __jj.S.choice.to : ''].join(':'); };
  const step = async () => { const k0 = await p.evaluate(KEY); const did = await p.evaluate(() => { const c = document.querySelector('#choiceBox [data-rob]') || document.querySelector('#choiceBox .opt.two:not(.off):not(#choiceCancel)') || document.querySelector('#rideList button:not(.more)'); if (!c) return ''; c.click(); return c.textContent.slice(0, 50); }); if (!did) return null;
    const moved = await p.waitForFunction(([f, k]) => new Function('return (' + f + ')()')() !== k, [KEY.toString(), k0], { timeout: 10000 * kit.SLOW, polling: 50 }).then(() => true).catch(() => false); return { did, moved }; };
  let rides = 0, dead = [];
  const N = +process.env.STEPS || 30; for (let k = 0; k < N; k++) {
    if (!await kit.myTurn(p, 90000)) { if (!await p.evaluate(() => __jj.S.game.phase === 'over')) dead.push('my move never came, round ' + await p.evaluate(() => __jj.S.game.slot)); break; }
    const r = await step(); if (!r) { dead.push('nothing to click, round ' + await p.evaluate(() => __jj.S.game.slot)); break; } if (!r.moved) dead.push(r.did); else rides++;
    if (k === 4) await shot(`mid-${SIDE}-${W}`);
  }
  ok(rides > 0 && !dead.length, `${rides} clicks on rides and ways to go, each did something ${dead.slice(0, 3).join(' | ')}`);
  await shot(`later-${SIDE}-${W}`);
  if (process.env.END) {
    await kit.auto(p, true);
    ok(await p.waitForFunction(() => __jj.S.game.phase === 'over' && !!document.querySelector('#overlayRoot .sheet .tierBadge'), null, { timeout: 200000 * kit.SLOW, polling: 200 }).then(() => true).catch(() => false), 'played to the result sheet');
    await shot(`end-${SIDE}-${W}`); await p.evaluate(() => { const x = [...document.querySelectorAll('#overlayRoot .sheet button')].find(q => /Look at the map/.test(q.textContent)); if (x) x.click(); });
    ok(await p.waitForFunction(() => !document.querySelector('#overlayRoot .overlay') && !__jj.R.busy(), null, { timeout: 20000 * kit.SLOW }).then(() => true).catch(() => false), 'Look at the map closes the result'); await shot(`endmap-${SIDE}-${W}`);
  }
  const s = await p.evaluate(() => ({ err: __jj.R._debug.err(), turn: __jj.S.game.turn, slot: __jj.S.game.slot, phase: __jj.S.game.phase }));
  console.log(JSON.stringify(s)); ok(!s.err, 'no board error ' + (s.err || ''));
  ok(!errs.length, 'no page errors ' + errs.slice(0, 8).join(' / '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
