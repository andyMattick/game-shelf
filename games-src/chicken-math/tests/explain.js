// The game explains itself: the first-game tour, the 💡 advice line, How to play, reasons on blocked buttons,
// predator cards, and the end-of-season checklist. node tests/explain.js [url]
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8812/games-src/chicken-math/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(URL); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); }); await pg.reload();
  let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  await pg.tap('[data-a="help"]'); ok(await pg.$('#sheet h2:has-text("How to play")'), 'How to play opens from the title'); await pg.tap('#sheet [data-a="close"]');
  await pg.tap('[data-a="setup"]'); await pg.tap('[data-a="begin"]');
  for (let i = 0; i < 100 && !(await pg.$('.endbtn')); i++) { await pg.evaluate(() => CM_UI.skipAll()); await pg.waitForTimeout(50); }
  ok(await pg.$('#coach:not([hidden]) .coachbox'), 'the tour starts on the first game');
  let steps = 0; while (await pg.$('#coach:not([hidden])') && steps < 10) { await pg.tap('[data-a="tourNext"]'); steps++; }
  ok(steps === 5, `the tour has 5 steps (${steps})`);
  const adv = await pg.textContent('.advice'); ok(/💡/.test(adv) && adv.length > 10, 'advice line: ' + adv.trim().slice(0, 70));
  await pg.tap('[data-a="tab"][data-tab="sell"]');
  const why = await pg.$$eval('#main .why', xs => xs.map(x => x.textContent));
  await pg.tap('[data-a="tab"][data-tab="farm"]');
  ok(why.length > 0, `blocked buttons say why (${why.length}): ${why[0] || ''}`);
  await pg.evaluate(() => CM_UI.U.sheet = null);
  await pg.tap('[data-a="improve"]'); ok(await pg.$('#sheet .improw small'), 'improvements explain what they stop'); await pg.tap('#sheet [data-a="close"]');
  await pg.tap('#main [data-a="flock"]'); ok(await pg.$('#sheet h3:has-text("Merge"), #sheet h3:has-text("Sell")'), 'a flock card lists what you can do'); await pg.tap('#sheet [data-a="close"]');
  // a predator card (make one appear if none is about)
  await pg.evaluate(() => { if (!CM_UI.S.st.predators.length) CM_UI.S.st.predators.push({ type: 'fox' }); CM_UI.render(); });
  await pg.tap('[data-a="pred"]'); ok(await pg.$('#sheet .pred'), 'a predator card shows what stops it'); await pg.tap('#sheet [data-a="close"]');
  await pg.tap('[data-a="end"]');
  ok(await pg.$('#sheet [data-a="endNow"]') || !(await pg.$('#sheet:not([hidden])')), 'ending the season lists what will go wrong first (when something will)');
  await b.close();
  console.log('page errors:', errs.length, errs.slice(0, 3));
  process.exit(fail || errs.length ? 1 : 0);
})();
