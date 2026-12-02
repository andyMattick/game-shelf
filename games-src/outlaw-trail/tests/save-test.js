// Save and continue: (a) mid-heist: pause, Save and quit, reload, Continue -> the same scene, still paused, then it runs on;
// (b) in town: reload with ?resume=1 -> the same town, the same cash. (c) the run's end clears the save.
//   NODE_PATH=$(npm root -g) node tests/save-test.js
const { chromium } = require('playwright');
const URL = 'http://localhost:8800/outlaw-trail/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const snap = p => p.evaluate(() => { const st = window.__ot.S.st; return JSON.stringify({ phase: st.phase, cash: st.cash, heat: st.heat, t: st.scene && st.scene.t, susp: st.scene && st.scene.susp, units: st.scene && st.scene.units.map(u => [u.id, u.x.toFixed(3), u.y.toFixed(3), u.hp, u.st, u.bags]), rng: st.rng, crew: st.crew.map(o => [o.id, o.ups, o.gear, o.earned, o.retire, o.offer]), stash: st.stash, deck: st.deck, pocket: st.pocket, credits: st.credits, nerve: st.scene && st.scene.cards && [st.scene.cards.nerve, st.scene.cards.hand.map(c => c.id)] }); });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errors = [];
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(e.message));
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ot:tour', '"done"'); }); await p.reload(); await sleep(300);
  await p.click('#startBtn'); await sleep(300);
  // (a) to the first heist
  let g = 0; while (await p.evaluate(() => window.__ot.S.st.phase) !== 'heist' && g++ < 60) await p.evaluate(() => { window.__otFast = 1; const o = window.__ot; if (o.S.st.phase === 'chase') o.ff(); else o.bot(); });
  ok(await p.evaluate(() => window.__ot.S.st.phase) === 'heist', 'a: in a heist');
  await p.evaluate(() => window.__ot.show()); await sleep(1500);
  await p.keyboard.press('Space'); await sleep(200);
  const before = await snap(p);
  ok(JSON.parse(before).t > 0, 'a: the heist has been running (' + JSON.parse(before).t + ' ticks)');
  ok(JSON.parse(before).crew.some(c => c[2].length), 'a: riders are carrying gear into the heist');
  await p.click('#smBtn'); await sleep(100); await p.click('#mQ'); await sleep(300);
  ok(await p.isVisible('#title'), 'a: Save and quit goes to the title');
  await p.reload(); await sleep(400);
  ok(await p.isVisible('#gsContinue'), 'a: a Continue card on the title');
  await p.click('#gsContinue .btn.go'); await sleep(400);
  ok(await p.isVisible('#scene') && await snap(p) === before, 'a: Continue brings back the same heist, to the tick');
  ok(await p.evaluate(() => window.__ot.S.paused), 'a: it comes back paused');
  await p.keyboard.press('Space'); await sleep(1200);
  ok(JSON.parse(await snap(p)).t > JSON.parse(before).t, 'a: Space and it runs on');
  // (b) on to town, then reload with ?resume=1
  g = 0; while (await p.evaluate(() => window.__ot.S.st.phase) !== 'town' && g++ < 200) { const ph = await p.evaluate(() => window.__ot.S.st.phase); if (ph === 'over') break; await p.evaluate(() => { const o = window.__ot; const ph = o.S.st.phase; if (ph === 'heist' || ph === 'chase') o.ff(); else o.bot(); }); }
  if (await p.evaluate(() => window.__ot.S.st.phase) === 'town') {
    // give a rider a skill and some gear so we can see them come back
    await p.evaluate(() => { const o = window.__ot, st = o.S.st, r = st.crew.find(c => c.status === 'ok'); if (!r.ups.includes('thick')) r.ups.push('thick'); st.cash = Math.max(st.cash, 500); r.gear = r.gear.slice(0, 1); o.OT.giveGear(r, 'rope'); st.pocket.push(window.OTDeck.mkCard(st, 'joker')); st.credits.push('rare'); o.save(); });
    await p.evaluate(() => window.__ot.show()); await sleep(100);
    const t0 = await snap(p);
    ok(JSON.parse(t0).crew.some(c => c[1].includes('thick') && c[2].some(g => g.k === 'rope')), 'b: a rider has a skill upgrade and a piece of gear');
    await p.evaluate(() => window.GameSave.flush());
    await p.goto(URL + '?resume=1'); await sleep(600);
    ok(await snap(p) === t0 && await p.isVisible('#trailBtn'), 'b: ?resume=1 reopens the same town with the same cash, gear, skills and shares');
  } else ok(true, 'b: (run ended before a town; skipped)');
  // (c) finish and check the save is cleared
  g = 0; while (await p.evaluate(() => window.__ot.S.st.phase) !== 'over' && g++ < 400) await p.evaluate(() => { const o = window.__ot; const ph = o.S.st.phase; if (ph === 'heist' || ph === 'chase') o.ff(); else o.bot(); });
  await p.evaluate(() => window.__ot.show()); await sleep(700);
  ok(await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('arcade:save:ot') || 'null'); return !v || !v.payload; }), 'c: the save is cleared when the run ends');
  ok(!errors.length, 'no page errors ' + JSON.stringify(errors.slice(0, 3)));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
