// Regression (Andy, 2026-12-21): "it's kind of stupid that we start off with 12 votes for each faction and zenith always
// wins... let's do a better job of randomizing who we are waking up". Every leader woke the same five specialists with
// 3 on every track, so the round-1 election was a four-way tie at 12 that list order gave to Zenith; names barely
// changed between games. Holds, over 200 seeded games:
//   1. starting standing differs between leaders (in at least 90% of games) and between games (the player's starting
//      tracks take at least 20 different shapes), and a leader's standing follows their crew: the track most of their
//      crew are loyal to is never below the track fewest are loyal to
//   2. starting specialists differ (the player's crew takes at least 8 different mixes)
//   3. every leader starts with at least one farmer (the Hydroponic Farm needs one) and at least one engineer or second
//      farmer for the Extractor
//   4. each of the four factions wins the round-1 election in at least 10% and at most 50% of games
//   5. starting names vary: no name is among the starting crews in more than 30% of games; no name repeats within a
//      whole game (checked over 40 full bot games)
//   6. when the round-1 vote is tied, the election event says which rule broke the tie (e.tie.rule, e.tie.text), and the
//      President's reason says it too; ties must actually occur, so the check is not empty
//   7. (browser) the opening sheet names the player's five starting colonists and gives each track's starting number
//      with the reason ("Dusk 4"), at 1280x800 and 390x844
// Seeds are fixed. Do not loosen the bands or change the seeds to make a change pass.
//   node tests/regress-varied-start.js            (engine checks, then the browser check: needs CG_URL and Playwright)
//   node tests/regress-varied-start.js --engine   (engine checks only)
const { CG, D } = require('../tools/load.cjs')();
const TR = D.TR, N = 200;
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const seedOf = g => g * 7919 + 13;
const crewOf = (st, s) => Object.values(st.col).filter(c => c.owner === s && c.woke === 0);

let differLeaders = 0; const shapes = new Set(), mixes = new Set(), nameGames = {};
let foodBad = [], extBad = [], followBad = [];
const winner = {}; let ties = 0; const tieBad = [];
for (let g = 1; g <= N; g++) {
  const st = CG.newGame(seedOf(g), { noPlayer: true });
  const tv = CG.SEATS.map(s => TR.map(k => st.P[s].tr[k]).join(','));
  if (new Set(tv).size > 1) differLeaders++;
  const mine = CG.newGame(seedOf(g), {});
  shapes.add(TR.map(k => mine.P.s0.tr[k]).join(','));
  mixes.add(crewOf(mine, 's0').map(c => c.spec).sort().join(','));
  const seen = new Set();
  for (const s of CG.SEATS) {
    const crew = crewOf(st, s);
    for (const c of crew) seen.add(c.name);
    const n = sp => crew.filter(c => c.spec === sp).length;
    if (n('farmer') < 1) foodBad.push(g + ':' + s);
    if (n('farmer') + n('engineer') < 2 || (n('engineer') < 1 && n('farmer') < 2)) extBad.push(g + ':' + s);
    const cnt = {}; for (const k of TR) cnt[k] = crew.filter(c => c.loyal === k).length;
    const hi = TR.slice().sort((a, b) => cnt[b] - cnt[a])[0], lo = TR.slice().sort((a, b) => cnt[a] - cnt[b])[0];
    if (cnt[hi] > cnt[lo] && st.P[s].tr[hi] < st.P[s].tr[lo]) followBad.push(g + ':' + s);
  }
  for (const nm of seen) nameGames[nm] = (nameGames[nm] || 0) + 1;
  // play to the round-1 election
  let acts = 0, e = null, presWhy = null;
  while (!st.over && st.round <= 1) {
    const who = st.step.who; CG.applyInPlace(st, who, CG.botAction(st, who));
    for (const x of st.ev || []) { if (x.t === 'election' && !e) e = x; if (x.t === 'czar' && x.cz === 'president' && x.how === 'elected' && !presWhy) presWhy = x.why; }
    if (st.ruling && !e && st.round === 1) e = { fac: st.ruling, votes: null };
    if (++acts > 5000) throw new Error('runaway ' + g);
  }
  if (!e) { tieBad.push(g + ': no election in round 1'); continue; }
  winner[e.fac] = (winner[e.fac] || 0) + 1;
  if (e.stages && e.stages.length) { // people run now (version 22), so a tie is one in the final (it was: leaders level in the only count)
    const V = e.stages[e.stages.length - 1].votes, mx = Math.max(...Object.values(V)), top = Object.keys(V).filter(s => V[s] === mx);
    if (top.length > 1) {
      ties++;
      if (!e.tie || !e.tie.rule || !e.tie.text) tieBad.push(`${g}: tie between ${top.join('/')} with no rule on the event`);
      else if (!presWhy || presWhy.indexOf(e.tie.text) < 0) tieBad.push(`${g}: the President's reason does not say how the tie was broken`);
    }
  }
}
ok(differLeaders >= 0.9 * N, `starting standing differs between leaders in ${differLeaders}/${N} games (need 90%)`);
ok(shapes.size >= 20, `the player's starting tracks take ${shapes.size} shapes over ${N} games (need 20)`);
ok(!followBad.length, `standing follows the crew's loyalty (${followBad.length} leaders start lowest on the track most of their crew follow${followBad.length ? ': ' + followBad.slice(0, 5).join(' ') : ''})`);
ok(mixes.size >= 8, `the player's starting crew takes ${mixes.size} specialist mixes (need 8)`);
ok(!foodBad.length, `every leader starts with a farmer (${foodBad.length} without${foodBad.length ? ': ' + foodBad.slice(0, 5).join(' ') : ''})`);
ok(!extBad.length, `every leader can staff the Extractor and the Farm (${extBad.length} cannot)`);
const share = Object.fromEntries(TR.map(k => [k, Math.round(1000 * (winner[k] || 0) / N) / 10]));
console.log('round-1 election winners (%):', JSON.stringify(share));
for (const k of TR) ok(share[k] >= 10 && share[k] <= 50, `${D.tracks[k].name} wins the round-1 election in ${share[k]}% of games (need 10-50%)`);
const top = Object.entries(nameGames).sort((a, b) => b[1] - a[1])[0];
ok(top[1] <= 0.3 * N, `the most common starting name (${top[0]}) is in ${top[1]}/${N} games (need at most 30%)`);
ok(ties > 0, `round-1 ties happen (${ties} of ${N}), so the tie check is not empty`);
ok(!tieBad.length, `every tied election says which rule broke the tie (${tieBad.length} do not${tieBad.length ? ': ' + tieBad.slice(0, 3).join('; ') : ''})`);
// no repeats within a whole game
let rep = [];
for (let g = 1; g <= 40; g++) {
  const st = CG.newGame(seedOf(g), { noPlayer: true }); let acts = 0;
  while (!st.over) { const who = st.step.who; CG.applyInPlace(st, who, CG.botAction(st, who)); if (++acts > 20000) throw new Error('runaway'); }
  const names = Object.values(st.col).map(c => c.name), dup = names.filter((n, i) => names.indexOf(n) !== i);
  if (dup.length) rep.push(`${g}: ${[...new Set(dup)].slice(0, 3).join(', ')} (${names.length} colonists)`);
}
ok(!rep.length, `no name repeats within a game (${rep.length}/40 games repeat${rep.length ? ': ' + rep.slice(0, 3).join('; ') : ''})`);

async function browser() {
  const H = require('./helpers');
  const b = await H.launch(); const errs = [];
  for (const [w, h, seed] of [[1280, 800, 31], [390, 844, 32]]) {
    const pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500 })).newPage();
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(H.URL + '?seed=' + seed); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:toured', '1'); }); await pg.reload();
    await pg.click('#tNew'); await pg.waitForTimeout(500);
    const r = await pg.evaluate(() => {
      const st = window.__cg.st, X = window.CG_DATA, box = document.getElementById('mbox');
      const crew = Object.values(st.col).filter(c => c.owner === st.player && c.woke === 0).map(c => c.name);
      const asleep = st.step && st.step.open ? st.step.opts : [], up = Object.values(st.col).filter(c => c.owner === st.player && c.woke === 0 && asleep.indexOf(c.id) < 0); // the picks are asleep: their side is not told yet (Andy, Dec 22)
      const tr = X.TR.map(k => [X.tracks[k].name, X.start.base + up.filter(c => c.loyal === k).length]);
      return { text: box ? box.textContent.replace(/\s+/g, ' ') : '', crew, tr };
    });
    const missing = r.crew.filter(n => r.text.indexOf(n) < 0);
    ok(r.crew.length === 10 && !missing.length, `${w}x${h}: the opening names your ten starting colonists${missing.length ? ' (missing ' + missing.join(', ') + ')' : ''}`);
    const noNum = r.tr.filter(([n, v]) => r.text.indexOf(`${n} ${v}`) < 0);
    ok(!noNum.length, `${w}x${h}: the opening gives each track's number from the people already up ("${r.tr.map(x => x.join(' ')).join(', ')}")${noNum.length ? ', missing ' + noNum.map(x => x[0]).join(', ') : ''}`);
    ok(/loyal/i.test(r.text) && /standing/i.test(r.text), `${w}x${h}: the opening says the standing comes from who is loyal to what`);
  }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
}
(async () => {
  if (!process.argv.includes('--engine')) await browser();
  if (fails.length) { console.error(`FAIL: ${fails.length} check(s)`); process.exit(1); }
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
