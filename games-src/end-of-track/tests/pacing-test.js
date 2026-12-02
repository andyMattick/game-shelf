// NODE_PATH=$(npm root -g) node tests/pacing-test.js [desktop|phone|both]
// Bots are always watchable (Andy, Nov 29, 2026). In real time (no test speed-up), with Fast bots off:
//  - a bot laying track gets a pick beat (the hex marked, its terrain named) of at least 0.8 s, then the rails go down;
//  - a bot's paperwork (orders, hiring, money) shows as a ledger beat naming each action;
//  - your own moves get no pick beat;
//  - ⏸ holds the sequence; Skip runs it out; Fast bots (menu) shortens the beats and is remembered.
// Timing is read from the renderer's own step log, not from screenshots: software WebGL here draws a few frames a
// second, so steps run longer in wall time than on a real device, never shorter.
const H = require('./helpers.js');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const steps = p => p.evaluate(() => window.__et.R._debug.started());
// end my turn, answering the town card first if this turn's is still open
// (if the card's sheet was closed, answer the card directly: otherwise End turn is refused and no bot ever moves)
async function endMine(p) { if (await H.waitFor(p, () => !!document.querySelector('#copts button'), null, 8000)) { await p.click('#copts button:not([disabled])'); await H.idle(p); } await p.evaluate(async () => { const L = window.__et, st = L.S.game; if (st.turn.step === 'card' && L.ET.actor(st) === 0) await L.commit(0, { t: 'card', opt: L.ET.cardOpts(st, 0).findIndex(o => o.ok) }); }); await H.idle(p); await p.evaluate(() => window.__et.commit(0, { t: 'end' })); }
// end my turns until a bot's beats are playing (with the first player rotating, I can move twice in a row)
async function toBotBeats(p, tags) {
  for (let k = 0; k < 4; k++) {
    await endMine(p);
    if (await H.waitFor(p, tags => { const L = window.__et, c = L.R._debug.cur(); return (c && tags.includes(c)) || (L.ET.actor(L.S.game) === 0 && L.S.game.turn.step === 'card' && !L.R.busy()); }, tags, 120000)) {
      const c = await p.evaluate(() => window.__et.R._debug.cur()); if (c && tags.includes(c)) return true;
    }
    await H.myTurn(p, 600000);
  }
  return false;
}
const withWall = L => L.map((s, i) => Object.assign({}, s, { wall: i + 1 < L.length ? L[i + 1].at - s.at : null }));
async function run(kind) {
  const phone = kind === 'phone', b = await H.launch(), errs = [];
  try {
    const ctx = await b.newContext(phone ? H.PHONE : { viewport: { width: 1000, height: 680 } }), p = await ctx.newPage(); H.watch(p, errs, kind);
    await H.start(p, 2, 'E1', 'short');
    await H.waitFor(p, () => !!document.querySelector('#copts button'), null, 40000); await p.click('#copts button:not([disabled])'); await H.idle(p);
    // own moves: survey and build the first hex: no pick beats
    const n0 = (await steps(p)).length;
    await p.evaluate(async () => { const L = window.__et, h = L.myRoute()[0]; await L.commit(0, { t: 'survey', hex: h }); });
    await H.idle(p);
    await p.evaluate(async () => { const L = window.__et, h = L.myRoute()[0]; const a = { t: 'build', hex: h }; if (L.ET.check(L.S.game, 0, a)) a.buy = true; await L.commit(0, a); });
    await H.idle(p);
    const own = (await steps(p)).slice(n0);
    ok(own.length && !own.some(s => s.tag === 'pick'), `${kind}: my own survey and track play without a pick beat (${own.map(s => s.tag + ':' + s.dur.toFixed(2)).join(' ')})`);
    // the bot's turn
    const n1 = (await steps(p)).length;
    await p.evaluate(() => window.__et.commit(0, { t: 'end' }));
    await H.myTurn(p, 600000);
    const bt = withWall((await steps(p)).slice(n1)).filter(s => s.wall != null);
    console.log(`   ${kind}: bot turn steps (declared s / wall ms): ${bt.slice(0, 40).map(s => s.tag + ':' + s.dur.toFixed(2) + '/' + Math.round(s.wall)).join(' ')}`);
    const picks = bt.filter(s => s.tag === 'pick');
    ok(picks.length >= 1, `${kind}: the bot's track gets pick beats (${picks.length})`);
    ok(picks.every(s => s.dur >= 0.8 && s.wall >= 800), `${kind}: each pick beat lasts at least 0.8 s (${picks.map(s => Math.round(s.wall)).join(', ')} ms)`);
    ok(picks.every(s => { const i = bt.indexOf(s); return bt[i + 1] && (bt[i + 1].tag === 'lay' || bt[i + 1].tag === 'town'); }), `${kind}: every pick is followed by the work (the rails go down)`);
    ok(bt.some(s => s.tag === 'ledger' && s.dur >= 0.6), `${kind}: the bot's paperwork shows as a ledger beat`);
    ok(bt.some(s => s.tag === 'turn'), `${kind}: the camera goes to the bot's railhead first`);
    // pause holds the beats (answer this turn's town card first)
    await toBotBeats(p, ['pick', 'lay', 'ledger', 'survey', 'turn']);
    await p.evaluate(() => window.__et.pause());
    const c0 = (await steps(p)).length; await H.sleep(2500); const c1 = (await steps(p)).length;
    ok(c0 === c1 && await p.evaluate(() => !!document.getElementById('gsPause')), `${kind}: ⏸ holds the beats (${c0} -> ${c1})`);
    await p.click('#gsResume'); ok(await H.waitFor(p, n => window.__et.R._debug.started().length > n, c1, 60000), `${kind}: Resume carries on`);
    // Skip
    await H.myTurn(p, 600000);
    await toBotBeats(p, ['pick', 'lay', 'ledger', 'survey', 'turn', 'card']);
    await H.waitFor(p, () => !document.getElementById('seqSkip').classList.contains('hidden'), null, 120000);
    ok(await p.isVisible('#seqSkip'), `${kind}: a Skip button shows during the beats`);
    const t0 = Date.now(); await p.click('#seqSkip'); await H.myTurn(p, 600000);
    ok(Date.now() - t0 < 60000, `${kind}: Skip runs the turn out (${Date.now() - t0} ms)`);
    // Fast bots
    if (await H.waitFor(p, () => !!document.querySelector('#copts button'), null, 8000)) { await p.click('#copts button:not([disabled])'); await H.idle(p); }
    await p.click('#menuBtn'); await p.click('#mFast'); await H.sleep(300);
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('et:fastBots')) === true), `${kind}: Fast bots is remembered on the device`);
    const n2 = (await steps(p)).length;
    await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    let fast = [];
    for (let k = 0; k < 3 && !fast.length; k++) { await endMine(p); await H.myTurn(p, 600000); fast = (await steps(p)).slice(n2).filter(s => s.tag === 'pick'); }
    ok(fast.length && fast.every(s => s.dur <= 0.36), `${kind}: with Fast bots the pick beats are short (${fast.map(s => s.dur.toFixed(2)).join(', ')} s)`);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 6).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  if (which !== 'phone') await run('desktop');
  if (which !== 'desktop') await run('phone');
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
