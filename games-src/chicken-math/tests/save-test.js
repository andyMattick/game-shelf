// Save and come back: play into the game, pause, Save and quit, reload, Continue: the same farm, season and money.
// Then the hard way: reopen with ?resume=1 while the old page never unloaded, and it carries on.
// node tests/save-test.js [url]
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8812/games-src/chicken-math/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const errs = []; let fail = 0;
  const open = async u => { const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message)); await pg.goto(u); await pg.waitForTimeout(300); return pg; };
  let pg = await open(URL);
  await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); });
  await pg.reload(); await pg.waitForTimeout(200);
  await pg.click('[data-a="setup"]'); await pg.click('[data-a="begin"]');
  const toMyTurn = async p => { for (let i = 0; i < 200 && !(await p.evaluate(() => CM_UI.S && CM.actor(CM_UI.S.st) === 0 && !CM_UI.U.queue.length && !CM_UI.U.animating)); i++) { await p.evaluate(() => { CM_UI.skipAll(); document.getElementById('big').hidden = true; }); await p.waitForTimeout(50); } await p.evaluate(() => { CM_UI.U.queue.length = 0; }); };
  await toMyTurn(pg);
  // a few moves, then end two seasons
  for (let k = 0; k < 2; k++) {
    await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; CM_UI.act({ t: 'pet', id: F.birds[0].id }); CM_UI.act({ t: 'name', id: F.birds[1].id, nm: 'Saved Sally' }); });
    await pg.evaluate(() => CM_UI.act({ t: 'end', skip: [] })); await toMyTurn(pg);
  }
  const snap = p => p.evaluate(() => { const s = CM_UI.S.st; return JSON.stringify({ t: s.t, cash: s.farms.map(F => F.cash), birds: s.farms.map(F => CM.totalBirds(F)), names: s.farms[0].birds.map(b => b.nm + b.c), turn: s.turn, rng: s.rng }); });
  const before = await snap(pg);
  // pause, save and quit
  await pg.click('[data-a="pause"]'); await pg.waitForTimeout(200);
  const quit = await pg.$('.gs-btns button:has-text("Save and quit")'); if (quit) await quit.click(); else { console.log('no Save and quit button'); fail++; }
  await pg.waitForTimeout(200);
  await pg.reload(); await pg.waitForTimeout(300);
  const cont = await pg.$('#contHere button'); if (!cont) { console.log('no Continue card'); fail++; } else await cont.click();
  await pg.waitForTimeout(300);
  const after = await snap(pg);
  if (before !== after) { console.log('MISMATCH after Continue\n', before, '\n', after); fail++; } else console.log('Continue: same state', before);
  // carry on, then kill the page with no unload events and come back with ?resume=1
  await pg.evaluate(() => CM_UI.act({ t: 'end', skip: [] })); await toMyTurn(pg);
  const mid = await snap(pg);
  const old = pg; pg = await open(URL + '?resume=1');   // reopened while the old page never got to unload
  await old.close({ runBeforeUnload: false }).catch(() => {});
  const back = await snap(pg).catch(() => null);
  if (back !== mid) { console.log('MISMATCH after crash and ?resume=1\n', mid, '\n', back); fail++; } else console.log('Crash and ?resume=1: same state');
  await toMyTurn(pg);
  await pg.evaluate(() => CM_UI.act({ t: 'end', skip: [] })); await toMyTurn(pg);
  const t = await pg.evaluate(() => CM_UI.S.st.t); console.log('play went on to season', t);
  await b.close();
  console.log('page errors:', errs.length, errs.slice(0, 3));
  process.exit(fail || errs.length ? 1 : 0);
})();
