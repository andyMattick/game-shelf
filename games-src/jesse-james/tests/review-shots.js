// The graphics review's screens in today's game (Gang v Gang, rival gangs), desktop 1280x800 and phone 390x844: title,
// the gangs' screen, a bot lawman's route beat, the show-yourself beat, a robbery, a recognized band, the result and
// the map after it; then the posse's screen: its start, the gangs' travel-log beat, the show-yourself beat, and the
// riders seen on its own move.
//   NODE_PATH=$(npm root -g) node tests/review-shots.js [prefix: before|after] [desktop|phone]
// SHOTS=<dir> saves <prefix>-<size>-<n>-<name>.jpg there, on the 3D board; without it nothing is written and the run
// only says whether each screen was reached (on the flat map, quicker beats). Up to three chases a side are played to
// reach them all. The two sizes run side by side.
const { chromium } = require('playwright');
const kit = require('./play-kit.js');
const PRE = process.argv[2] || 'after', ONLY = process.argv[3];
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
// the show-yourself beat itself (a witness, a hidden officer and a closed safehouse are 'show' steps too)
const SHOW = () => window.__jj.R._debug.step().kind === 'show' && /^Show-yourself/.test(window.__jj.R.caption() || '');
const errs = [];
async function size(W, H, tag) {
  const b = await kit.launch(chromium);
  try {
    const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
    const snap = kit.shooter(p, `${PRE}-${tag}-`), got = [], shot = name => async () => { got.push(name); await snap(name); console.log(tag, name); };
    const speed = v => p.evaluate(x => { window.JJ_TEST_SPEED = x; }, v);
    // a side's chases, until every wanted screen was reached once (three at most)
    const chases = async (side, first, wants) => { let left = wants; for (let n = 0; n < 3 && left.length; n++) {
      await kit.start(p, { side, speed: kit.SHOTS ? 0.3 : 0.1, gl: !!kit.SHOTS, title: n || !first.title ? null : first.title });
      if (!n) { ok(await kit.myTurn(p), `${tag}: ${side === 'j' ? 'the gangs' : 'the posse'}: my first move`); await first.start(); }
      await kit.auto(p, false); const miss = await kit.hunt(p, left, 150000); left = left.filter(w => miss.includes(w.name)); } return left.map(w => w.name); };
    // ---- both gangs against the bot posse ----
    const REC = kit.mine('(() => { const F = J.full(), w = J.S.gsel && J.S.gsel.who; return !!F && !!w && w.some(r => F.secret.nc[r]) && !!document.querySelector("#wanted"); })()');
    let miss = await chases('j', { title: async () => { ok(await p.isVisible('#title'), `${tag}: the title shows`); await shot('1-title')(); }, start: shot('2-gangs-start') },
      [{ name: '3-bot-route', when: kit.beat('route'), then: shot('3-bot-route') }, { name: '4-show-yourself', when: SHOW, then: shot('4-show-yourself') }, { name: '5-robbery', when: kit.beat('rob'), then: shot('5-robbery') }, { name: '6-recognized', when: REC, then: shot('6-recognized') }]);
    ok(!miss.length, `${tag}: the gangs' screens were all reached${miss.length ? ': not ' + miss.join(', ') : ''}`);
    // to the end quickly
    await speed(0.05); await p.evaluate(() => { localStorage.setItem('jj:fast', 'true'); window.__skip = true; });
    ok(await p.waitForSelector('#overlayRoot .sheet .tierBadge', { timeout: 120000 * kit.SLOW }).then(() => true).catch(() => false), `${tag}: the result sheet`); await shot('7-gameover')();
    await p.evaluate(() => { const b2 = [...document.querySelectorAll('#overlayRoot .sheet button')].find(x => /Look at the map/.test(x.textContent)); if (b2) b2.click(); });
    ok(await p.waitForFunction(() => !document.querySelector('#overlayRoot .overlay') && !!document.querySelector('#overAgain'), null, { timeout: 20000 * kit.SLOW }).then(() => true).catch(() => false), `${tag}: Look at the map shows the map, with the way back to the result`); await shot('8-gameover-map')();
    // ---- the posse against two bot gangs ----
    const SEEN = kit.mine('(J.uiNow().sights || []).length > 0');
    miss = await chases('l', { start: shot('9-posse-start') },
      [{ name: '10-posse-logbeat', when: kit.beat('log'), then: shot('10-posse-logbeat') }, { name: '11-posse-show-yourself', when: SHOW, then: shot('11-posse-show-yourself') }, { name: '12-posse-riders-seen', when: SEEN, then: shot('12-posse-riders-seen') }]);
    ok(!miss.length, `${tag}: the posse's screens were all reached${miss.length ? ': not ' + miss.join(', ') : ''}`);
  } finally { await b.close(); }
}
(async () => {
  // the two sizes side by side, a browser each
  await Promise.all([[1280, 800, 'desktop'], [390, 844, 'phone']].filter(a => !ONLY || ONLY === a[2]).map(a => size(...a).catch(e => { fails++; console.log(`FAIL ${a[2]}: stopped: ${e.stack || e}`); })));
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
