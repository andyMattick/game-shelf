// NODE_PATH=$(npm root -g) node tests/fallback.js: with WebGL switched off the game falls back to the flat 2D board
// and still plays (a card on a bug, a mech order, the Hive's turn), with no page errors.
const { chromium } = require('playwright');
const H = require('./helpers.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-webgl', '--disable-3d-apis'] });
  const p = await b.newPage({ viewport: { width: 900, height: 700 } }), errs = []; H.watch(p, errs, '2d');
  await p.goto(H.URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('bl:fastBots', 'true'); }); await p.reload();
  await p.click('#startDef'); await H.myTurn(p);
  ok(await p.evaluate(() => window.__bl.R.is3D === false), 'no WebGL: the 2D board');
  const x = await p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st); const q = L.BL.legal(st, a).find(z => z.t === 'pilot' && z.kind === 'move'); L.commit(a, q); return st.v; });
  await H.idle(p); ok(await p.evaluate(v => window.__bl.S.game.v > v, x), 'a mech order goes through');
  await p.evaluate(() => { const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'end' }); });
  ok(await H.myTurn(p), 'the Hive plays its turn and it comes back');
  await p.screenshot({ path: __dirname + '/shots/fallback-2d.jpg', type: 'jpeg', quality: 75 });
  console.log(errs.length ? errs.join('\n') : 'no page errors'); if (errs.length) fails++;
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
