// The graphics review's three screens in today's game (Gang v Gang, rival gangs), desktop and phone: the title, the 3D
// board with a recognized rider (after a robbery: the wanted note, the rider's tags), and the flat fallback (?flat=1).
//   NODE_PATH=$(npm root -g) node tests/shots.js [desktop|phone]
// SHOTS=<dir> saves after-title-<size>.jpg, after-recognized-<size>.jpg and after-flat-<size>.jpg there; without it
// nothing is written, and the run only says whether each screen was reached, on which board, with no board error.
const { chromium } = require('playwright');
const kit = require('./play-kit.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await kit.launch(chromium), errs = [];
  for (const [W, H, tag] of [[1280, 800, 'desktop'], [390, 844, 'phone']]) {
    if (process.argv[2] && process.argv[2] !== tag) continue;
    const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
    const shot = kit.shooter(p, 'after-');
    // the 3D board: ride (bot's choice) until one of my riders is recognized and it is my move again
    await kit.start(p, { side: 'j', speed: 0.05, fast: true, gl: true, title: async () => { ok(await p.isVisible('#title') && await p.isVisible('#startBots'), `${tag}: the title shows`); await shot(`title-${tag}`); } });
    await kit.auto(p, true);
    const REC = kit.mine('(() => { const F = J.full(), w = J.S.gsel && J.S.gsel.who; return !!F && !!w && w.some(r => F.secret.nc[r]); })()');
    let st = {}; // read while the chase stands still there
    const miss = await kit.hunt(p, [{ name: 'recognized', when: REC, then: async () => { st = await p.evaluate(() => ({ flat: __jj.R.flat, err: __jj.R._debug.err(), round: __jj.S.game.slot, wanted: (document.querySelector('#wanted') || {}).textContent || '' })); await shot(`recognized-${tag}`); } }], 90000);
    ok(!miss.length, `${tag}: a rider of the band to move is recognized (round ${st.round})`);
    ok(!miss.length && /New clothes for /.test(st.wanted), `${tag}: and the dock's wanted note says what they need: ${(st.wanted || '').slice(0, 110)}`);
    ok(st.flat === false && !st.err, `${tag}: drawn on the 3D board, no board error ${st.err || ''}`);
    // the flat fallback
    await kit.start(p, { side: 'j', url: kit.url(true) + '?flat=1' }); ok(await kit.myTurn(p), `${tag}: flat map: my first move`);
    const fl = await p.evaluate(() => ({ flat: __jj.R.flat, err: __jj.R._debug.err() })); ok(fl.flat === true && !fl.err, `${tag}: ?flat=1 draws the flat map, no board error ${fl.err || ''}`);
    await shot(`flat-${tag}`);
    await p.close();
  }
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
