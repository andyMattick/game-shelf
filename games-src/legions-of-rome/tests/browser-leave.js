// NODE_PATH=$(npm root -g) node tests/browser-leave.js, against the static server on :8800: leave a war in the middle of a
// bot's animation, twice (the second war has its own map, so the page opens it anew). It waits on Continue, comes back as
// it was left, can be ended for good, and there are no page errors.
const { chromium } = require('playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, ms) { const t0 = Date.now(); for (;;) { const r = await p.evaluate(fn).catch(() => null); if (r) return r; if (Date.now() - t0 > (ms || 30000)) return null; await sleep(60); } } // evaluate fails while the page reloads into a new map
// a tap on a button that must be on screen with nothing over it (the software 3D board draws a frame or two a second, too slow for Playwright's own click)
const tap = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e || !e.offsetWidth) throw new Error('no ' + s + ' on screen'); e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (!t || !e.contains(t)) throw new Error(s + ' is covered'); e.click(); }, sel);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const onBoard = p => waitFor(p, () => { const L = window.__lr; return !!(L && L.S.game && L.R && !document.querySelector('#game').classList.contains('hidden')); }, 60000);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 480, height: 400 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  await p.goto('http://localhost:8800/legions-of-rome/index.html'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); localStorage.setItem('lr:mapView', '"classic"'); }); await p.reload(); await p.waitForTimeout(400);
  for (let round = 1; round <= 2; round++) {
    if (round === 2) await p.evaluate(() => localStorage.removeItem('lr:mapView')); // the first war on the classic 3D map, the second on the default one
    await tap(p, '#startBots'); ok(await onBoard(p), `war ${round}: starts`); await sleep(500);
    // let the human play a move so bots start animating, then quit in the middle of their animations
    const mid = await waitFor(p, () => { const L = window.__lr, st = L.S.game; if (!st.players[st.turn].bot && !L.R.busy() && !L.S.acting) L.commit(st.turn, L.LR.botAction(st, st.turn)); return L.R.busy() && st.players[st.turn].bot; }, 60000);
    await tap(p, '#menuBtn'); await tap(p, '#mLeave');
    ok(mid, `war ${round}: left in the middle of a bot's animation`);
    const left = await p.evaluate(() => { return JSON.stringify(JSON.parse(localStorage.getItem('arcade:save:lr')).payload.game); }), g = JSON.parse(left), at = `round ${g.round}, ${g.v} actions in`; await p.waitForTimeout(1500);
    ok(await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('arcade:save:lr')).payload.game)) === left, `war ${round}: nothing moves in it after leaving (${at})`);
    const back = await p.evaluate(() => { document.querySelector('#gsContinue .gs-row .go').click(); return JSON.stringify(window.__lr.S.game); });
    const shown = await onBoard(p); if (back !== left) { const x = JSON.parse(left), y = JSON.parse(back) || {}; console.log('     differs: ' + Object.keys(x).filter(k => JSON.stringify(x[k]) !== JSON.stringify(y[k])).join(', ')); }
    ok(shown && back === left, `war ${round}: Continue brings it back as it was left, to the last detail`); await p.waitForTimeout(1000);
    await tap(p, '#menuBtn'); await tap(p, '#mEnd'); await tap(p, '#overlayRoot #yes'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => !document.querySelector('#title').classList.contains('hidden') && !document.querySelector('#gsContinue .gs-row')), `war ${round}: End this game throws it away`);
  }
  ok(!errs.length, errs.length ? 'page errors:\n' + errs.slice(0, 5).join('\n') : 'no page errors when leaving mid-animation');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
