// The arena online: two tabs in one room both open the arena for the same battle and show the same beats, in the
// same order, replayed from the room's fx queue.   NODE_PATH=$(npm root -g) node tests/arena-online.js
const { chromium } = require('playwright');
const URL = 'http://localhost:8800/legions-of-rome/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1000, height: 720 } });
  const A = await ctx.newPage(), B = await ctx.newPage(); const errs = [];
  for (const [P, tag] of [[A, 'A'], [B, 'B']]) { P.setDefaultTimeout(120000); P.on('pageerror', e => errs.push(tag + ': ' + e.message)); }
  await A.goto(URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); localStorage.setItem('lr:opts3', JSON.stringify({ weather: true, years: 5, arena: true, olympics: false })); }); await A.reload(); await B.goto(URL); await sleep(600);
  await A.bringToFront(); await A.fill('#myName', 'Alba'); await A.click('.tabs [data-mode=online]'); await A.click('#createRoom'); await sleep(800);
  const code = await A.$eval('#lobbyCode', e => e.textContent.trim());
  await B.bringToFront(); await B.fill('#myName', 'Brutus'); await B.click('.tabs [data-mode=online]'); await B.fill('#joinCode', code); await B.click('#joinRoom'); await sleep(1500);
  await A.bringToFront(); await A.click('#startOnline'); await sleep(2500);
  ok(await A.evaluate(() => window.__lr.S.game.opts.arena === true && window.__lr.S.game.opts.years === 5), 'the room\'s war has arena battles and 5 years');
  // find the next land battle the bot brains would start, put the room just before it, then make the move
  const staged = await A.evaluate(async () => { const L = window.__lr, LR = L.LR; let st = L.S.game;
    for (let k = 0; k < 30000 && st.phase === 'play'; k++) { const a = LR.botAction(st, st.turn); const s2 = LR.apply(st, st.turn, a); if (s2.step === 'battle' && st.step !== 'battle' && s2.battle && !s2.battle.sea) { const pre = st; await L.S.room.edit(d => { d.game = pre; }); window.__stagedMove = { pid: pre.turn, a }; return { at: LR.P[s2.battle.at].name, att: s2.battle.att, def: s2.battle.def }; } st = s2; }
    return null; });
  ok(!!staged, 'staged a land battle between the two players ' + JSON.stringify(staged));
  for (const P of [A, B]) { await P.bringToFront(); await sleep(2500); await P.evaluate(() => { window.__lrArenaLog = []; }); }
  await A.bringToFront(); await A.evaluate(async () => { const L = window.__lr, m = window.__stagedMove; await L.S.room.edit(d => { d.game = L.LR.apply(d.game, m.pid, m.a); }); });
  // each tab plays the battle (background tabs don't animate: take turns at the front); the attacker fights 2 rounds
  const opened = { A: false, B: false }; let fought = 0; const t0 = Date.now();
  while (Date.now() - t0 < 900000) {
    for (const [P, tag] of [[A, 'A'], [B, 'B']]) {
      await P.bringToFront();
      for (let i = 0; i < 12; i++) { const s = await P.evaluate(() => ({ on: window.__lr.R.arena(), busy: window.__lr.R.busy() })); if (s.on) opened[tag] = true; if (!s.busy) break; await P.evaluate(() => window.__lr.R.skip(false)); await sleep(250); }
    }
    const st = await A.evaluate(() => { const g = window.__lr.S.game; return { step: g.step, battle: !!g.battle, turn: g.turn, rounds: g.battle ? g.battle.rounds : -1 }; });
    const idle = (await A.evaluate(() => !window.__lr.R.busy())) && (await B.evaluate(() => !window.__lr.R.busy()));
    if (st.step === 'battle' && st.battle && idle && fought < 2) { await A.evaluate(async n => { const L = window.__lr, g = L.S.game; await L.S.room.edit(d => { if (d.game.step === 'battle') d.game = L.LR.apply(d.game, g.turn, { t: 'fight', all: n >= 1 }); }); }, fought); fought++; await sleep(1500); continue; }
    if ((st.step !== 'battle' || fought >= 2) && idle && fought > 0) { const done = await A.evaluate(() => !window.__lr.R.arena()) && await B.evaluate(() => !window.__lr.R.arena()); if (done || st.step !== 'battle') break; if (fought >= 2 && st.step === 'battle') { await A.evaluate(async () => { const L = window.__lr, g = L.S.game; await L.S.room.edit(d => { if (d.game.step === 'battle') d.game = L.LR.apply(d.game, g.turn, { t: 'fight', all: true }); }); }); await sleep(1500); } }
  }
  ok(opened.A && opened.B, `both screens opened the arena (A ${opened.A}, B ${opened.B})`);
  const la = await A.evaluate(() => (window.__lrArenaLog || []).map(x => x.text)), lb = await B.evaluate(() => (window.__lrArenaLog || []).map(x => x.text));
  console.log(`   A: ${la.length} arena beats, B: ${lb.length}; first: ${la.slice(0, 4).join(' > ')}`);
  ok(la.length > 4 && la.join('|') === lb.join('|'), 'both screens showed the same arena beats in the same order');
  ok(!errs.length, 'no page errors ' + errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
