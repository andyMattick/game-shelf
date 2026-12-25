// Save and resume in the browser: play a few rounds, pause, Save and quit, reload, Continue from the title,
// and check the colony is exactly where it was; then the shelf's ?resume=1 link. node tests/save-test.js
const H = require('./helpers');
(async () => {
  const b = await H.launch(); const errs = []; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(H.URL + '?seed=11'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); localStorage.setItem('cg:toured', '1'); }); await pg.reload();
  await pg.click('#tNew');
  for (let i = 0; i < 3000; i++) { const I = await H.info(pg); if (I && I.r >= 3 && I.who === I.me && !I.busy && !I.modal && I.k === 'build') break; await H.move(pg, false); await pg.waitForTimeout(40); }
  await pg.click('#pauseBtn'); await pg.waitForTimeout(1500);
  const before = await pg.evaluate(() => JSON.stringify(window.__cg.st)); ok(await pg.$('#gsPause'), 'the pause sheet opens');
  const paused = await pg.evaluate(() => window.__cg.paused); ok(paused, 'the game stops while paused');
  await pg.click('#gsQuit'); await pg.waitForTimeout(300);
  ok(await pg.isVisible('#tNew'), 'Save and quit goes back to the title');
  await pg.reload(); await pg.waitForTimeout(300);
  ok(await pg.$('#gsContinue:not([hidden]) button'), 'the title offers Continue after a reload');
  // (read in the same breath as the tap: everybody builds at the same time now, so the bots go on at once)
  const after = await pg.evaluate(() => { document.querySelector('#gsContinue button').click(); return JSON.stringify(window.__cg.st); });

  ok(after === before, 'the colony continues exactly where it was (round ' + JSON.parse(after).round + ')');
  const p2 = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); p2.on('pageerror', e => errs.push(e.message));
  await p2.goto(H.URL); await p2.evaluate(s => { for (const k of Object.keys(s)) localStorage.setItem(k, s[k]); }, await pg.evaluate(() => Object.assign({}, localStorage)));
  await p2.goto(H.URL + '?resume=1'); await p2.waitForTimeout(600);
  const r2 = await p2.evaluate(() => window.__cg.st && window.__cg.st.round);
  ok(r2 === JSON.parse(before).round, '?resume=1 opens the saved colony straight away');
  await p2.goto(H.URL); await p2.evaluate(() => { const k = Object.keys(localStorage).find(x => /^arcade:save:/.test(x)); const v = JSON.parse(localStorage.getItem(k)); v.payload.st.game = 'something-else'; localStorage.setItem(k, JSON.stringify(v)); });
  await p2.goto(H.URL + '?resume=1'); await p2.waitForTimeout(400);
  ok(!(await p2.evaluate(() => window.__cg.st)), 'a save from another game is not loaded');
  await b.close();
  console.log('page errors:', errs.length, errs.slice(0, 3));
  process.exit(fail || errs.length ? 1 : 0);
})();
