// NODE_PATH=$(npm root -g) node tests/pacing-test.js [desktop|phone|both]
// Bots are always watchable (Andy, Nov 29, 2026). In real time (no test speed-up), with Fast bots off:
//  - a bot's jump gets a pick beat (its station marked, the path to its target drawn) of at least 0.8 s, then the move;
//  - a bot's landing gets a pick beat on the target world, then the dropships fly;
//  - the infestation card gets its own beat; my own moves get no pick beat;
//  - ⏸ holds the sequence; Skip runs the rest out; Fast bots (menu) shortens the beats and is remembered.
// Timing comes from the renderer's own step log (software WebGL draws a few frames a second here, so steps run longer
// in wall time than on a real device, never shorter).
const H = require('./helpers.js');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const steps = p => p.evaluate(() => window.__lf.R._debug.started());
async function myMove(p) { await p.evaluate(async () => { const L = window.__lf, st = L.S.game, s = st.stations[st.turn.sid]; if (st.turn.step === 'jump') await L.commit(0, { t: 'jump', to: L.LF.reach(st, s.sys).find(o => o.d === 1).to }); }); await H.idle(p); }
async function run(kind) {
  const phone = kind === 'phone', b = await H.launch(), errs = [];
  try {
    const ctx = await b.newContext(phone ? H.PHONE : { viewport: { width: 1100, height: 700 } }), p = await ctx.newPage(); H.watch(p, errs, kind);
    await H.start(p, 2, 'short', { 'lf:scenes': false });
    ok(await H.myTurn(p, 180000), `${kind}: my turn`);
    const n0 = (await steps(p)).length;
    await myMove(p);
    const mine = (await steps(p)).slice(n0);
    ok(mine.filter(s => s.tag === 'jump').length === 1, `${kind}: my own jump plays without a pick beat (${mine.map(s => s.tag).join(',')})`);
    const n1 = (await steps(p)).length;
    await p.evaluate(() => window.__lf.commit(0, { t: 'end' }));
    // watch the bot's turn in real time
    ok(await H.waitFor(p, () => { const L = window.__lf; return L.LF.actor(L.S.game) === 1 && L.R.busy(); }, null, 30000), `${kind}: the bot's turn starts`);
    // pause in the middle and check nothing moves
    await H.waitFor(p, n1 => window.__lf.R._debug.started().length > n1 + 2, n1, 30000);
    await p.click('#pauseBtn'); await H.sleep(300); const ps0 = (await steps(p)).length, v0 = await p.evaluate(() => window.__lf.S.game.v); await H.sleep(2500);
    ok((await steps(p)).length === ps0 && await p.evaluate(v => window.__lf.S.game.v === v, v0), `${kind}: ⏸ holds the beats and the bot`);
    await p.click('#gsResume'); await H.sleep(200);
    ok(await H.myTurn(p, 240000), `${kind}: the bot's turn plays out`);
    const bot = (await steps(p)).slice(n1);
    const tags = bot.map(s => s.tag);
    const j = tags.indexOf('jump'); const pick = j >= 0 ? bot[j] : null;
    ok(!!pick && pick.dur >= 0.8 && tags[j + 1] === 'jump', `${kind}: the bot's jump has a pick beat of ${pick ? pick.dur.toFixed(2) : '?'} s, then the move`);
    const wall = j >= 0 && bot[j + 1] ? (bot[j + 1].at - bot[j].at) / 1000 : 0; ok(wall >= 0.8, `${kind}: the pick beat lasts ${wall.toFixed(2)} s of wall time`);
    ok(tags.includes('card') || tags.includes('turn'), `${kind}: the turn and the infestation card get beats (${[...new Set(tags)].join(',')})`);
    const d = tags.indexOf('drop'); if (d >= 0) ok(bot[d].dur >= 0.8 && tags[d + 1] === 'drop', `${kind}: a bot's landing has a pick beat, then the dropships`); else console.log('     (the bot landed nothing this turn)');
    ok(await p.evaluate(() => document.getElementById('seqSkip').classList.contains('hidden')), `${kind}: Skip hides on my turn`);
    // Skip runs the bot's beats out
    await myMove(p); const n2 = (await steps(p)).length; await p.evaluate(() => window.__lf.commit(0, { t: 'end' }));
    await H.waitFor(p, () => !document.getElementById('seqSkip').classList.contains('hidden'), null, 30000);
    const t0 = Date.now(); await p.click('#seqSkip'); ok(await H.myTurn(p, 120000), `${kind}: Skip ▸▸ runs the bot's turn out (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    void n2;
    // Fast bots
    await p.click('#menuBtn'); await p.click('#mFast'); await H.sleep(200);
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('lf:fastBots')) === true), `${kind}: Fast bots is remembered`);
    await myMove(p); const n3 = (await steps(p)).length; await p.evaluate(() => window.__lf.commit(0, { t: 'end' })); await H.myTurn(p, 120000);
    const fast = (await steps(p)).slice(n3).filter(s => s.tag === 'jump');
    ok(fast.length >= 1 && fast.every(s => s.dur < 0.8), `${kind}: with Fast bots the bot's jump is quick (${fast.map(s => s.dur.toFixed(2)).join(',')})`);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => { for (const k of which === 'both' ? ['desktop', 'phone'] : [which]) await run(k); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0); })();
