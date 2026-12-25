// node tests/online-signals.js: two tabs online, taking turns with Signals on (rooms through localStorage).
// Alice (Germany) writes orders and seals them; Bob (the Soviets) is now the one the room waits on (GameSave.whoMoves),
// gets the "Signal intercepted" alert and the telegram, while Alice's screen shows no telegram. Alice pauses during the
// reaction: Bob's reaction is refused; Bob resumes and reacts (dig in + reinforce). Alice attacks, the battles are fought
// (each side on its own screen says fight on: Bob is asked too whether to pull back);
// both screens see the same sequence (same state version, the reaction's moves and the dig-in in both fx queues).
const { launch, watch, sleep, waitFor, URL } = require('./helpers.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await launch(), errs = [], ctx = await b.newContext({ viewport: { width: 1000, height: 720 } });
  const A = await ctx.newPage(), B = await ctx.newPage(); watch(A, errs, 'Alice'); watch(B, errs, 'Bob');
  await A.goto(URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('if:tour', '"done"'); localStorage.setItem('if:th', '"eastern"'); localStorage.setItem('if:opts', JSON.stringify({ turns: true })); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Alice' })); });
  await A.reload(); await B.goto(URL);
  for (const p of [A, B]) await p.evaluate(() => { window.IF_TEST_SPEED = 0.05; });
  await B.evaluate(() => { const pr = document.getElementById('myName'); pr.value = 'Bob'; pr.dispatchEvent(new Event('input')); });
  await A.bringToFront(); await A.click('.tabs [data-mode=online]'); await A.click('#createRoom'); await sleep(800);
  const code = await A.evaluate(() => document.getElementById('lobbyCode').textContent);
  await B.bringToFront(); await B.click('.tabs [data-mode=online]'); await B.fill('#joinCode', code); await B.click('#joinRoom'); await sleep(1500);
  await A.bringToFront(); await sleep(1200); await A.click('#startOnline'); await sleep(2500);
  ok(await A.evaluate(() => { const g = window.__if.S.game; return !!g && g.opts.signals && g.opts.events && g.opts.weather; }), 'the war starts with Signals, event cards and weather on');
  const go = async (p, fn, arg) => { await p.bringToFront(); return p.evaluate(fn, arg); };
  // one action through the UI's commit, then wait until the other screen has it too; a refused action is a failure
  const act = async (p, fn) => {
    const v = await p.evaluate(() => window.__if.S.game.v); await go(p, fn);
    const q = p === A ? B : A, on = async x => waitFor(x, v => window.__if.S.game.v > v, v, 20000);
    if (!(await on(p))) return ok(false, 'an action was refused: ' + String(fn).slice(0, 160)); await q.bringToFront(); if (!(await on(q))) ok(false, 'the other screen never got: ' + String(fn).slice(0, 160)); await p.bringToFront();
  };
  // Alice buys nothing and writes two orders and a decoy
  await act(A, () => window.__if.commit(0, { t: 'next' }));
  ok(await waitFor(A, () => window.__if.S.game.step === 'orders' && window.__if.canAct(), null, 60000), 'Alice writes orders');
  await act(A, () => { const I = window.__if, st = I.S.game, E = I.E; I.commit(0, { t: 'order', from: E.idOf(st, 'Poland'), to: E.idOf(st, 'Belorussia'), u: { inf: 6, tank: 4 } }); });
  await act(A, () => { const I = window.__if, st = I.S.game, E = I.E; I.commit(0, { t: 'decoy', from: E.idOf(st, 'Romania'), to: E.idOf(st, 'Bessarabia'), size: 'L', kind: 'arm' }); });
  await B.bringToFront(); await sleep(1500);
  ok(await B.evaluate(() => { const st = window.__if.S.game; return st.step === 'orders' && document.querySelectorAll('#tele').length === 0 && !/Belorussia|Minsk/.test(document.getElementById('hint').textContent); }), "Bob's screen shows Alice writing orders, but not what they are");
  await act(A, () => window.__if.commit(0, { t: 'seal' }));
  ok(await A.evaluate(() => { const S = window.__if.S, d = S.doc; return d.game.step === 'react' && JSON.stringify(window.GameSave.whoMoves(d)) === JSON.stringify([d.game.players[1].cid]); }), 'during the reaction the room waits on Bob (whoMoves)');
  await B.bringToFront();
  ok(await waitFor(B, () => !!document.getElementById('tele') && window.__if.canAct(), null, 60000), 'Bob gets the telegram');
  await sleep(1500);
  const tb = await B.evaluate(() => ({ text: document.querySelector('#tele .teleBody').textContent, banner: document.getElementById('banner').textContent }));
  ok(/ATTACK/.test(tb.text), 'the telegram decodes (' + tb.text.split('\n').slice(0, 2).join(' / ') + ')');
  ok(/intercepted/i.test(tb.banner), 'Bob gets the "Signal intercepted" alert (' + tb.banner + ')');
  if (process.env.SHOTS) await B.screenshot({ path: `${__dirname}/shots/signals-online-telegram-bob.jpg`, quality: 85 }); // SHOTS=1: also save the picture
  ok(await go(A, () => !document.getElementById('tele') && window.__if.S.game.step === 'react'), "Alice's screen has no telegram");
  // pause mid-reaction
  await go(A, () => document.getElementById('pauseBtn').click()); await sleep(1500);
  await B.bringToFront(); await sleep(1500);
  const v0 = await B.evaluate(() => window.__if.S.game.v);
  await B.evaluate(() => { const I = window.__if, st = I.S.game, E = I.E; I.commit(1, { t: 'react', kind: 'dig', from: E.idOf(st, 'Belorussia') }); }); await sleep(1500);
  ok(await B.evaluate(v => window.__if.S.game.v === v && !!document.getElementById('gsPause'), v0), "paused mid-reaction: Bob's reaction is refused");
  await B.evaluate(() => document.getElementById('gsResume').click()); for (const p of [B, A]) { await p.bringToFront(); ok(await waitFor(p, () => !document.getElementById('gsPause')), (p === A ? 'Alice' : 'Bob') + ' is back after Bob resumes'); }
  await act(B, () => { const I = window.__if, st = I.S.game, E = I.E; I.commit(1, { t: 'react', kind: 'dig', from: E.idOf(st, 'Belorussia') }); });
  await act(B, () => { const I = window.__if, st = I.S.game, E = I.E; I.commit(1, { t: 'react', kind: 'reinforce', from: E.idOf(st, 'Smolensk'), to: E.idOf(st, 'Belorussia'), u: { inf: 2 } }); });
  await act(B, () => window.__if.commit(1, { t: 'next' }));
  ok(await waitFor(A, () => window.__if.S.game.step === 'combat', null, 30000), 'after the reaction, Alice attacks');
  await A.bringToFront(); await sleep(1500);
  ok(await A.evaluate(() => { const q = window.__if.S.game.fxq; return q.some(f => f.kind === 'dig') && q.some(f => f.kind === 'move' && f.mode === 'react'); }), "Alice's screen replays Bob's dig-in and reinforcement");
  // Alice attacks Belorussia with what she ordered, then fights
  await act(A, () => { const I = window.__if, st = I.S.game, E = I.E; I.commit(0, { t: 'move', from: E.idOf(st, 'Poland'), to: E.idOf(st, 'Belorussia'), u: { inf: 6, tank: 4 } }); });
  await act(A, () => window.__if.commit(0, { t: 'next' }));
  let asked = 0;
  for (let i = 0; i < 80 && await A.evaluate(() => window.__if.S.game.step === 'battle'); i++) for (const [p, pw] of [[A, 0], [B, 1]]) {
    const did = await go(p, pw => { const I = window.__if, st = I.S.game; if (st.step !== 'battle' || !I.canAct() || I.E.actor(st) !== pw) return null; const stage = st.battle ? st.battle.stage : 'next'; I.commit(pw, st.battle ? { t: 'fight', all: true } : { t: 'next' }); return stage; }, pw);
    if (did === 'ddecide' && pw === 1) asked++; await sleep(300);
  }
  ok(asked > 0, `Bob is asked on his own screen whether to fight on or pull back (${asked} times)`);
  ok(await A.evaluate(() => window.__if.S.game.fxq.some(f => f.kind === 'battleEnd')), 'the battles are fought');
  let va = 0, vb = -1; for (let i = 0; i < 8 && va !== vb; i++) { for (const p of [A, B]) { await p.bringToFront(); await sleep(2000); } va = await A.evaluate(() => window.__if.S.doc.game.v); vb = await B.evaluate(() => window.__if.S.game.v); }
  ok(va === vb, `both screens in sync (v ${va} / ${vb})`);
  ok(await B.evaluate(() => window.__if.S.game.fxq.some(f => f.kind === 'battleEnd' && f.at === window.__if.E.idOf(window.__if.S.game, 'Belorussia'))), "Bob's screen sees the battle for Belorussia");
  console.log(errs.length ? errs.slice(0, 8).join('\n') : 'no page errors'); if (errs.length) fails++;
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
