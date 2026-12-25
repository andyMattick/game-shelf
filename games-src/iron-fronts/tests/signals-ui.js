// NODE_PATH=$(npm root -g) node tests/signals-ui.js [w] [h]: Signals in the browser, local games taking turns.
// (a) vs bots as the Soviets: the telegram opens in the reaction step; pause and Save and quit mid-reaction, Continue:
//     the same reaction step comes back (telegram again); react with the buttons and the map; then the Soviets' own
//     orders: pause and Save and quit mid-orders, Continue: the draft orders are still there; seal.
// (b) pass-and-play: the hand-over curtain hides the telegram until the defender says it's them, and comes back
//     when the attacker takes the device again.
const { launch, watch, sleep, waitFor, URL } = require('./helpers.js');
const VW = +process.argv[2] || 1280, VH = +process.argv[3] || 800, TAG = VW < 600 ? 'phone' : 'desktop';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await launch(), errs = [];
  const p = await b.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: VW < 600 ? 2 : 1 }); watch(p, errs, TAG);
  const prep = async () => p.evaluate(() => { window.IF_TEST_SPEED = 0.05; });
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('if:tour', '"done"'); localStorage.setItem('if:th', '"eastern"'); localStorage.setItem('if:opts', JSON.stringify({ turns: true })); localStorage.setItem('if:side', '"allies"'); localStorage.setItem('if:fast', 'true'); });
  await p.reload(); await prep();
  await p.click('#startBots');
  ok(await waitFor(p, () => { const I = window.__if, st = I.S.game; return st && st.step === 'react' && I.canAct(); }, null, 400000), 'the Soviets react to Germany\'s first orders');
  ok(await waitFor(p, () => !!document.getElementById('tele'), null, 30000), 'the telegram opens');
  await sleep(1500); await p.screenshot({ path: `${__dirname}/shots/signals-${TAG}-telegram.jpg`, quality: 85 });
  // pause mid-reaction, save and quit, continue
  await p.click('#pauseBtn'); await sleep(500);
  ok(await p.evaluate(() => !!document.getElementById('gsPause')), 'the pause sheet shows mid-reaction');
  const before = await p.evaluate(() => { const st = window.__if.S.game; return JSON.stringify({ v: st.v, turn: st.turn, round: st.round, step: st.step, u: st.u.length, money: st.money, sig: st.sig }); });
  await p.click('#gsQuit'); await sleep(500); await p.reload(); await prep(); await sleep(800);
  const after = await p.evaluate(() => { document.querySelector('#gsContinue .gs-row .go').click(); const st = window.__if.S.game; return JSON.stringify({ v: st.v, turn: st.turn, round: st.round, step: st.step, u: st.u.length, money: st.money, sig: st.sig }); });
  ok(before === after, 'Continue brings back the same reaction step (orders, telegram, levels)');
  ok(await waitFor(p, () => !!document.getElementById('tele'), null, 30000), 'the telegram is there again');
  await p.evaluate(() => document.querySelector('#tele .teleEnds button').click());
  // react with the buttons and the map: dig in where the dock offers
  await p.evaluate(() => [...document.querySelectorAll('.rbtn')].find(x => /Dig in/.test(x.textContent)).click()); await sleep(400);
  const marks = await p.evaluate(() => { const I = window.__if, st = I.S.game; return I.E.reactSources(st, I.actorPw(), 'dig'); });
  await sleep(600); await p.screenshot({ path: `${__dirname}/shots/signals-${TAG}-react.jpg`, quality: 85 });
  await p.evaluate(x => window.__if.onTap(x, 200, 200), marks[0]); await sleep(1000);
  ok(await p.evaluate(x => window.__if.S.game.sig.dig === x, marks[0]), 'dig in from the dock and a tap on the map');
  await p.evaluate(() => [...document.querySelectorAll('#panel .btn.go')].pop().click()); await sleep(800);
  ok(await p.evaluate(() => window.__if.S.game.step !== 'react'), 'Done: let them come');
  // on to the Soviets' own orders (the autopilot plays the rest of the turn for the human seat)
  await p.evaluate(() => { window.__ap = setInterval(() => { const I = window.__if, st = I.S.game; if (!st || st.phase !== 'play' || I.R.busy() || I.S.paused) return; const pw = I.E.actor(st); if (pw < 0 || st.players[st.ctrl[pw]].bot) return; if (st.step === 'orders' && st.turn === 1) return; const a = window.IFBots.botAction(st, pw); if (a) I.commit(pw, a, true); }, 80); });
  ok(await waitFor(p, () => { const I = window.__if, st = I.S.game; return st.step === 'orders' && st.turn === 1 && I.canAct(); }, null, 400000), 'the Soviets write their orders');
  await p.evaluate(() => { const I = window.__if, st = I.S.game, E = I.E; for (let x = 0; x < E.nodes(st).length; x++) { const pool = E.orderPool(st, 1, x); const t = Object.keys(pool).length ? E.orderTargets(st, 1, x, pool) : []; if (t.length) { I.commit(1, { t: 'order', from: x, to: t[0], u: pool }); break; } } });
  await sleep(800);
  await p.click('#pauseBtn'); await sleep(400); const b2 = await p.evaluate(() => JSON.stringify(window.__if.S.game.sig.orders));
  await p.click('#gsQuit'); await sleep(400); await p.reload(); await prep(); await sleep(800);
  await p.evaluate(() => document.querySelector('#gsContinue .gs-row .go').click()); await sleep(1500);
  ok(await p.evaluate(o => { const st = window.__if.S.game; return st.step === 'orders' && JSON.stringify(st.sig.orders) === o && st.sig.orders.length === 1; }, b2), 'pause mid-orders: the draft orders survive Save and quit / Continue');
  await p.evaluate(() => window.__if.commit(1, { t: 'seal' })); await sleep(800);
  ok(await p.evaluate(() => window.__if.S.game.step === 'react'), 'sealed: the German bot reacts');
  // ---- (b) pass-and-play: the curtain
  await p.evaluate(() => clearInterval(window.__ap));
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('if:tour', '"done"'); localStorage.setItem('if:th', '"eastern"'); localStorage.setItem('if:opts', JSON.stringify({ turns: true })); localStorage.setItem('if:seats', JSON.stringify([{ name: 'Ann', bot: false }, { name: 'Ben', bot: false }])); localStorage.setItem('if:passN', '2'); }); await p.reload(); await prep();
  await p.click('.tabs [data-mode=pass]'); await p.click('#startPass'); await sleep(2500);
  ok(await p.evaluate(() => !document.querySelector('.curtainO')), 'no curtain for the first player');
  await p.evaluate(() => window.__if.commit(0, { t: 'next' })); await sleep(600);
  await p.evaluate(() => { const I = window.__if, st = I.S.game, E = I.E; I.commit(0, { t: 'order', from: E.idOf(st, 'Poland'), to: E.idOf(st, 'Belorussia'), u: { inf: 2 } }); }); await sleep(600);
  await p.evaluate(() => window.__if.commit(0, { t: 'seal' }));
  ok(await waitFor(p, () => !!document.querySelector('.curtainO'), null, 30000), 'the curtain comes down when Ben must react');
  await sleep(800);
  ok(await p.evaluate(() => !document.getElementById('tele') && !window.__if.canAct()), 'behind the curtain: no telegram, no actions');
  await p.screenshot({ path: `${__dirname}/shots/signals-${TAG}-curtain.jpg`, quality: 85 });
  await p.click('#cOk');
  ok(await waitFor(p, () => !!document.getElementById('tele'), null, 30000), 'Ben says it\'s him: the telegram opens');
  await p.evaluate(() => window.__if.commit(1, { t: 'next' }));
  ok(await waitFor(p, () => !!document.querySelector('.curtainO'), null, 30000), 'and the curtain comes down again for Ann\'s attack');
  console.log(errs.length ? errs.slice(0, 8).join('\n') : 'no page errors'); if (errs.length) fails++;
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
