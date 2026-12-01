// NODE_PATH=$(npm root -g) node tests/pacing-test.js [desktop|phone|both]
// Bots are always watchable (Andy, Nov 29, 2026). In real time (no test speed-up), with Fast bots off:
//  - the Hive bot's turn: its bugs move first, then every card it plays gets its own pick beat (the card named over
//    the sector it picked) of at least 0.8 s before the bug comes up, one after another;
//  - defender bots (when you play the Hive): every card gets a pick beat, every mech move a pick beat and a path beat;
//  - your own moves get no pick beat (they're quick);
//  - ⏸ holds the sequence; Skip runs it out; Fast bots (menu) shortens the beats and is remembered.
// Timing is read from the renderer's own step log (each step tagged with its fx), not from screenshots: software
// WebGL here draws a few frames a second, so steps run longer in wall time than on a real device, never shorter.
const H = require('./helpers.js');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const steps = p => p.evaluate(() => window.__bl.R._debug.started());
// durations of each step = time until the next step started
const withDur = L => L.map((s, i) => Object.assign({}, s, { wall: i + 1 < L.length ? L[i + 1].at - s.at : null }));
async function run(kind) {
  const phone = kind === 'phone';
  const b = await H.launch(), ctx = await b.newContext(phone ? H.PHONE : { viewport: { width: 900, height: 640 } }), p = await ctx.newPage(), errs = []; H.watch(p, errs, kind);
  await p.goto(H.URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('#startDef'); await H.myTurn(p);
  // ---- own moves: no pick beat
  await p.evaluate(() => { window.__blSeqLog = []; });
  const n0 = (await steps(p)).length;
  const played = await p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st); const x = L.BL.legal(st, a).find(q => q.t === 'play' && q.mon != null) || L.BL.legal(st, a).find(q => q.t === 'pilot' && q.kind === 'move'); if (x) L.commit(a, x); return !!x; });
  await H.idle(p);
  const own = withDur((await steps(p)).slice(n0));
  const ownSeq = await p.evaluate(() => window.__blSeqLog.filter(s => s.stage === 'pick'));
  ok(played && !ownSeq.length && !own.some(s => s.tag === 'card' && s.dur >= 0.8) /* a hit card's shot is a 0.5 s result step, not a pick beat (picks are 0.8 s+) */ && !own.some((s, i) => s.tag === 'mmove' && own[i + 1] && own[i + 1].tag === 'mmove'), `${kind}: my own move plays without a pick beat (${own.map(s => s.tag + ':' + s.dur).join(' ')})`);
  // ---- the Hive bot's turn
  const n1 = (await steps(p)).length;
  await p.evaluate(() => { window.__blSeqLog = []; const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'end' }); });
  await H.myTurn(p);
  const hv = withDur((await steps(p)).slice(n1)).filter(s => s.wall != null);
  const picks = hv.filter(s => s.tag === 'hcard'), adv = hv.findIndex(s => s.tag === 'advance'), firstPick = hv.findIndex(s => s.tag === 'hcard');
  console.log(`   ${kind}: Hive turn steps (declared s / wall ms): ${hv.map(s => s.tag + ':' + s.dur.toFixed(2) + '/' + Math.round(s.wall)).join(' ')}`);
  ok(picks.length >= 2, `${kind}: the Hive's cards each get a pick beat (${picks.length})`);
  ok(picks.every(s => s.dur >= 0.8 && s.wall >= 800), `${kind}: each pick beat lasts at least 0.8 s (${picks.map(s => Math.round(s.wall)).join(', ')} ms)`);
  ok(adv >= 0 && adv < firstPick, `${kind}: the bugs move first, then the Hive plays`);
  ok(picks.every(s => { const i = hv.indexOf(s); return hv[i + 1] && ['spawn', 'advance', 'heal', 'wall', 'boss', 'flare'].includes(hv[i + 1].tag); }), `${kind}: each pick is followed by its result (the bug comes up, the tide moves...)`);
  const seqP = await p.evaluate(() => window.__blSeqLog.filter(s => s.stage === 'pick').length);
  ok(seqP >= picks.length, `${kind}: the dock names each pick as it happens (${seqP})`);
  // ---- pause holds the sequence
  await p.evaluate(() => { const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'end' }); });
  await H.waitFor(p, () => window.__bl.R._debug.cur() === 'hcard', null, 120000);
  await p.evaluate(() => window.__bl.pause());
  const c0 = (await steps(p)).length; await H.sleep(2500); const c1 = (await steps(p)).length;
  ok(c0 === c1 && await p.evaluate(() => !!document.getElementById('gsPause')), `${kind}: ⏸ holds the beats (${c0} -> ${c1})`);
  await p.click('#gsResume'); await H.waitFor(p, n => window.__bl.R._debug.started().length > n, c1, 30000);
  ok((await steps(p)).length > c1, `${kind}: Resume carries on`);
  // ---- skip runs the rest out
  await H.myTurn(p);
  await p.evaluate(() => { const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'end' }); });
  await H.waitFor(p, () => window.__bl.R._debug.cur() === 'hcard', null, 120000);
  ok(await p.isVisible('#seqSkip'), `${kind}: a Skip button shows during the beats`);
  const t0 = Date.now(); await p.click('#seqSkip');
  await H.myTurn(p); const skipMs = Date.now() - t0;
  ok(skipMs < 30000, `${kind}: Skip runs the turn out (${skipMs} ms)`);
  // ---- Fast bots
  await p.click('#menuBtn'); await p.click('#mFast'); await H.sleep(300);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('bl:fastBots')) === true), `${kind}: Fast bots is remembered on the device`);
  const n2 = (await steps(p)).length;
  await p.evaluate(() => { const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'end' }); });
  await H.myTurn(p);
  const fast = withDur((await steps(p)).slice(n2)).filter(s => s.tag === 'hcard');
  ok(fast.length && fast.every(s => s.dur < 0.5), `${kind}: with Fast bots, no long pick beats (${fast.map(s => s.dur.toFixed(2)).join(', ')} s)`);
  await p.click('#menuBtn'); await p.click('#mFast'); await H.sleep(300);
  // ---- defender bots, watched by the Hive player
  await p.click('#menuBtn'); await p.click('#mLeave'); await H.sleep(400);
  await p.click('.tabs [data-mode=hive]'); await p.click('#startHive'); await H.sleep(300); if (await p.isVisible('#yes')) await p.click('#yes');
  const n3 = (await steps(p)).length;
  await H.myTurn(p);
  // play two Hive turns quickly with the bot brain, watching the defenders in between
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 12; i++) { const more = await p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st); if (a < 0 || st.players[a].bot || L.R.busy()) return false; L.commit(a, L.Bots.botAction(st, a)); return true; }); if (!more) break; await H.sleep(150); await H.idle(p); }
    await H.myTurn(p);
  }
  const dv = withDur((await steps(p)).slice(n3)).filter(s => s.wall != null);
  const cardPicks = dv.filter(s => s.tag === 'card' && s.dur >= 0.8 && s.wall >= 800);
  console.log(`   ${kind}: defender bot steps (declared s): ${dv.filter(s => ['card', 'mmove', 'brawl', 'hurt', 'kill', 'blast'].includes(s.tag)).slice(0, 30).map(s => s.tag + ':' + s.dur.toFixed(2)).join(' ')}`);
  ok(cardPicks.length >= 1, `${kind}: defender bots' cards get a pick beat (${cardPicks.length})`);
  // mech moves: pick (>=0.8 s), path (>=0.8 s), then the walk
  let triples = 0, badT = 0; for (let i = 0; i + 2 < dv.length; i++) if (dv[i].tag === 'mmove' && dv[i + 1].tag === 'mmove' && dv[i + 2].tag === 'mmove') { triples++; if (dv[i].dur < 0.8 || dv[i + 1].dur < 0.8 || dv[i].wall < 800 || dv[i + 1].wall < 800) badT++; i += 2; }
  ok(triples >= 1 && !badT, `${kind}: each bot mech move shows pick, path, then the walk (${triples} moves, ${badT} too quick)`);
  // a bot mech's brawl, missiles or dive: an order beat (the mech and its target) first
  const br = dv.map((s, i) => [s, i]).filter(([s]) => s.tag === 'brawl' || s.tag === 'missiles');
  const brOk = br.every(([, i]) => dv.slice(Math.max(0, i - 6), i).some(q => (q.tag === 'order' || q.tag === 'card' || q.tag === 'mmove') && q.dur >= 0.8));
  ok(brOk, `${kind}: every bot brawl or missile strike gets its pick beat first (${br.length})`);
  console.log(errs.length ? errs.slice(0, 6).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
  await b.close();
}
(async () => {
  if (which !== 'phone') await run('desktop');
  if (which !== 'desktop') await run('phone');
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
