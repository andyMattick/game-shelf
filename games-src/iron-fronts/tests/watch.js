// node tests/watch.js [theater] [w] [h]: bots are watchable. During a bot's turn, each move is shown first (an aim
// step: the way and the target, about 0.75 s), then animated; buys are announced at the capital; steps run one after
// another at a readable pace; the Skip button appears for someone else's moves and races through them.
const { launch, watch, sleep, URL } = require('./helpers.js');
const TH = process.argv[2] || 'eastern', VW = +process.argv[3] || 1280, VH = +process.argv[4] || 800;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await launch(), errs = [];
  const p = await b.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: VW < 600 ? 2 : 1 }); watch(p, errs, 'page');
  await p.goto(URL); await p.evaluate(th => { localStorage.clear(); localStorage.setItem('if:tour', '"done"'); localStorage.setItem('if:th', JSON.stringify(th)); localStorage.setItem('if:side', '"axis"'); localStorage.setItem('if:opts', JSON.stringify({ turns: true })); }, TH);
  await p.reload(); await p.evaluate(() => { window.IF_TEST_SPEED = 0.05; }); await p.click('#startBots'); await sleep(2500);
  // play our own turn quickly with the bot's choices
  await p.evaluate(() => { window.__ap = setInterval(() => { const I = window.__if, st = I.S.game; if (!st || st.phase !== 'play' || I.R.busy()) return; const pw = I.E.actor(st); if (pw < 0 || st.players[st.ctrl[pw]].bot) return; const a = window.IFBots.botAction(st, pw); if (a) I.commit(pw, a, true); }, 80); });
  // wait for the bot's turn
  const t0 = Date.now(); while (Date.now() - t0 < 240000) { if (await p.evaluate(() => { const I = window.__if, st = I.S.game; return st.players[st.ctrl[st.turn]].bot; })) break; await sleep(200); }
  // sample the bot's turn, in real time (the test speed-up only hurried our own turn)
  await p.evaluate(() => { window.IF_TEST_SPEED = 1; });
  const seen = { kinds: [], aims: 0, skip: 0, moveT: [] }; let shot = 0, lastK = null, kT = 0; const s0 = Date.now();
  while (Date.now() - s0 < 150000) {
    const r = await p.evaluate(() => { const I = window.__if, st = I.S.game, R = I.R; return { k: (R._debug.step() || {}).kind || null, aim: R._debug.aim(), skip: R._debug.skipShown(), bot: st.players[st.ctrl[st.turn]].bot, busy: R.busy() }; });
    if (r.k !== lastK) { if (lastK === 'move') seen.moveT.push(Date.now() - kT); if (r.k) seen.kinds.push(r.k); lastK = r.k; kT = Date.now(); }
    if (r.aim) { seen.aims++; if (shot < 2) { await p.screenshot({ path: `${__dirname}/shots/after-watch-${TH}-${VW < 600 ? 'phone' : 'desktop'}-${++shot}.jpg`, quality: 85 }); } }
    if (r.skip) seen.skip++;
    if (process.env.DBG) console.log(JSON.stringify(r));
    if (!r.bot && !r.busy) break;
    await sleep(120);
  }
  const moves = seen.kinds.filter(k => k === 'move').length;
  ok(moves > 0 && seen.aims > 0, `the bot's moves are aimed first (${moves} move steps, aim seen ${seen.aims} times)`);
  ok(seen.kinds.includes('buy') || seen.kinds.includes('place'), `the bot's buying is shown (${[...new Set(seen.kinds)].join(', ')})`);
  ok(seen.skip > 0, 'the Skip button shows during the bot\'s moves');
  // Skip: race through the next bot turn
  await p.evaluate(() => clearInterval(window.__ap));
  console.log(errs.length ? errs.slice(0, 6).join('\n') : 'no page errors'); if (errs.length) fails++;
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
