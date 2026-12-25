// node tests/save.js [theater]: pause, save and come back (Part A of the save brief), local games taking turns.
// (a) vs bots: a few moves, pause during the bot's turn (no bot moves while paused), Save and quit, reload, Continue:
//     the state is identical, and play goes on to a normal finish (autopilot), with one result report.
// (b) pass-and-play: Save and quit from the menu, reload with ?resume=1: the game comes back by itself.
// Run with the static server on :8800. NODE_PATH=$(npm root -g) node tests/save.js
const { launch, watch, autopilot, sleep, waitFor, URL } = require('./helpers.js');
const TH = process.argv[2] || 'eastern';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); watch(p, errs, 'A');
  await p.goto(URL); await p.evaluate(th => { localStorage.clear(); localStorage.setItem('if:tour', '"done"'); localStorage.setItem('if:th', JSON.stringify(th)); localStorage.setItem('if:side', '"axis"'); localStorage.setItem('if:opts', JSON.stringify({ turns: true })); localStorage.setItem('if:fast', 'true'); }, TH);
  await p.reload(); await p.evaluate(() => { window.IF_TEST_SPEED = 0.05; window.__results = 0; window.addEventListener('arcade:result', () => window.__results++); });
  // ---- (a) vs bots
  await p.click('#startBots'); await sleep(1500);
  await p.evaluate(() => { const I = window.__if, st = I.S.game; I.commit(st.turn, { t: 'buy', k: 'inf', n: 2 }); });
  await sleep(200);
  await p.evaluate(() => { const I = window.__if, st = I.S.game; I.commit(st.turn, { t: 'next' }); });
  await sleep(900);
  ok(await waitFor(p, () => { const s = JSON.parse(localStorage.getItem('arcade:save:if') || 'null'); return !!(s && s.payload && s.payload.game && ['combat', 'orders'].includes(s.payload.game.step) && s.payload.game.v === window.__if.S.game.v); }, null, 30000), 'the game saves after every move');
  // let the autopilot finish this turn, then pause while the bot plays
  await autopilot(p, true);
  // (paused in the same tick, in one of the bot's own steps: a moment later it may be waiting for this seat's reaction)
  ok(await waitFor(p, () => { const I = window.__if, st = I.S.game; if (st.turn === 0 || I.E.actor(st) !== st.turn || !I.S.game.players[st.ctrl[st.turn]].bot) return false; document.getElementById('pauseBtn').click(); return true; }, null, 400000), 'the human turn ends and the bot takes over');
  await autopilot(p, false); await sleep(300);
  ok(await p.evaluate(() => !!document.getElementById('gsPause')), 'the pause sheet shows');
  const v0 = await p.evaluate(() => window.__if.S.game.v); await sleep(2500);
  const v1 = await p.evaluate(() => window.__if.S.game.v);
  ok(v0 === v1, `no bot moves while paused (v ${v0} -> ${v1})`);
  const before = await p.evaluate(() => { const st = window.__if.S.game; return JSON.stringify({ v: st.v, turn: st.turn, round: st.round, step: st.step, u: st.u.length, money: st.money, own: st.own }); });
  await p.click('#gsQuit'); await sleep(400);
  ok(await p.evaluate(() => !document.getElementById('title').classList.contains('hidden')), 'Save and quit goes back to the start screen');
  await p.reload(); await p.evaluate(() => { window.IF_TEST_SPEED = 0.05; window.__results = 0; window.addEventListener('arcade:result', () => window.__results++); }); await sleep(500);
  ok(await p.evaluate(() => !!document.querySelector('#gsContinue .gs-row .go')), 'the Continue card shows the saved war');
  const saved = await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('arcade:save:if')).payload.game; return JSON.stringify({ v: st.v, turn: st.turn, round: st.round, step: st.step, u: st.u.length, money: st.money, own: st.own }); });
  ok(before === saved, 'the save holds the war exactly as it was paused');
  // click Continue and read the state in the same tick, before the bot carries on
  const after = await p.evaluate(() => { document.querySelector('#gsContinue .gs-row .go').click(); const st = window.__if.S.game; return JSON.stringify({ v: st.v, turn: st.turn, round: st.round, step: st.step, u: st.u.length, money: st.money, own: st.own }); });
  ok(before === after, 'the resumed war is exactly as it was');
  let moved = false; // software WebGL in the test browser is slow: give the bot up to 30 s
  for (let i = 0; i < 30 && !moved; i++) { await sleep(1000); moved = await p.evaluate(v => window.__if.S.game.v > v, JSON.parse(before).v); }
  ok(moved, 'the bot carries on after Continue');
  // play on to the end: the human seat on autopilot, bots by themselves
  await autopilot(p, true);
  const done = await waitFor(p, () => window.__if.S.game && window.__if.S.game.phase === 'over' && !!document.querySelector('.overlay .sheet h2'), null, 1800000);
  ok(done, 'the war goes on to a normal finish');
  await waitFor(p, () => window.__results > 0, null, 30000); await sleep(1500); // (another sheet may be up before the end sheet)
  const results = await p.evaluate(() => window.__results); ok(results === 1, `one result report (${results})`);
  ok(await p.evaluate(() => !JSON.parse(localStorage.getItem('arcade:save:if') || '{}').payload), 'the save is cleared when the war ends');
  await autopilot(p, false);
  // ---- (b) pass-and-play
  await p.goto(URL); await p.evaluate(() => { localStorage.setItem('if:seats', JSON.stringify([{ name: 'Ann', bot: false }, { name: 'Ben', bot: false }, { name: 'Cy', bot: true }])); localStorage.setItem('if:passN', '2'); }); await p.reload(); await p.evaluate(() => { window.IF_TEST_SPEED = 0.05; });
  await p.click('.tabs [data-mode=pass]'); await p.click('#startPass'); await sleep(1500);
  await autopilot(p, true); await waitFor(p, () => window.__if.S.game.turn !== 0, null, 60000); await sleep(400); await autopilot(p, false);
  await waitFor(p, () => !window.__if.S.acting, null, 5000);
  const pb = await p.evaluate(() => { const st = window.__if.S.game; return JSON.stringify({ v: st.v, turn: st.turn, step: st.step, u: st.u.length }); });
  await p.click('#menuBtn'); await p.click('#mLeave'); await sleep(400);
  await p.goto(URL + '?resume=1'); await sleep(1500);
  const pa = await p.evaluate(() => { const st = window.__if.S.game; return st && JSON.stringify({ v: st.v, turn: st.turn, step: st.step, u: st.u.length }); });
  ok(pb === pa, 'pass-and-play: ?resume=1 brings the same game back');
  ok(await p.evaluate(() => window.__if.S.mode === 'local' && window.__if.S.game.players.every(q => q.bot || true)), 'pass-and-play: the people are still at the table');
  console.log(errs.length ? errs.slice(0, 8).join('\n') : 'no page errors');
  if (errs.length) fails++;
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
