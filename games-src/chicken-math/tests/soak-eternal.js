// Eternal mode, a long soak: all-bot games for many years. No rule errors, no stalls, the save stays small (what
// grows forever is trimmed), and the money stays sensible. In half the games farm 0 also buys a run-down farm
// each Spring it can (sells the last one first), and leaves it as it is: two lots, two nights, every night.
// node tests/soak-eternal.js [games=12] [years=15]
const load = require('./load');
const N = +process.argv[2] || 12, YEARS = +process.argv[3] || 15;
const { CM, Bot } = load();
const avg = a => a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : 0;
const kb = st => Math.round(JSON.stringify(st).length / 1024);
const fails = [];
const S = { err: 0, stuck: 0, acts: 0, kbByYear: {}, cashByYear: {}, worthByYear: {}, birdsByYear: {}, ms: [], bought: 0, fixed: 0, sold: 0, broke: 0, maxEv: 0, maxKb: 0 };
const push = (o, y, v) => (o[y] = o[y] || []).push(v);
for (let g = 0; g < N; g++) {
  const farms = 2 + (g % 3), buyer = g % 2 === 1;
  let st;
  try {
    st = CM.newGame(9000 + g, { eternal: true, allBots: true, farms });
    let n = 0, lastT = 0, sinceT = 0;
    while (st.t < YEARS * 4) {
      if (st.over) throw new Error(`the game ended at t=${st.t}`);
      const p = CM.actor(st);
      // farm 0 (in a buyer game) buys a run-down farm at the start of its Spring turn
      if (buyer && p === 0 && st.t % 4 === 0 && st.acts === 0 && st.deals) {
        const F = st.farms[0];
        if (F.farm2 && !CM.check(st, 0, { t: 'sellFarm' })) { st = CM.apply(st, 0, { t: 'sellFarm' }); S.sold++; }
        const i = st.deals.list.findIndex((d, j) => !CM.check(st, 0, { t: 'buyFarm', i: j }) && d.p <= st.farms[0].cash - 40);
        if (i >= 0) { st = CM.apply(st, 0, { t: 'buyFarm', i }); S.bought++; }
      }
      const a = Bot.act(st, p), why = CM.check(st, p, a);
      if (why) throw new Error(`bot chose an illegal action: ${why} ${JSON.stringify(a)}`);
      st = CM.apply(st, p, a); n++; sinceT++;
      if (sinceT > 20000) { S.stuck++; throw new Error(`stalled at t=${st.t}`); }
      if (st.t !== lastT) {
        lastT = st.t; sinceT = 0;
        if (st.ev.length > S.maxEv) S.maxEv = st.ev.length;
        if (st.t % 4 === 0) {
          const y = st.t / 4, size = kb(st);
          push(S.kbByYear, y, size); if (size > S.maxKb) S.maxKb = size;
          for (const F of st.farms) { push(S.cashByYear, y, F.cash); push(S.worthByYear, y, CM.worth(st, F)); push(S.birdsByYear, y, F.birds.length + (F.away ? F.away.birds.length : 0)); }
        }
      }
    }
    S.acts += n;
    for (const F of st.farms) { S.ms.push(Object.keys(F.ms || {}).length); if (CM.worth(st, F) < 60) S.broke++; if (F.farm2 && F.farm2.fixed != null) S.fixed++; }
    // a save made now still loads and plays on
    let s2 = JSON.parse(JSON.stringify(st));
    for (let i = 0; i < 400 && s2.t < st.t + 1; i++) { const p = CM.actor(s2); s2 = CM.apply(s2, p, Bot.act(s2, p)); }
  } catch (e) { S.err++; fails.push(`game ${g}: ${(e.stack || e).toString().split('\n').slice(0, 3).join(' | ')}`); }
}
const ys = Object.keys(S.kbByYear).map(Number).sort((a, b) => a - b);
console.log(`${N} Eternal all-bot games, ${YEARS} years, 2-4 farms (farm 0 buys run-down farms in half): errors ${S.err}, stalled ${S.stuck}, actions/game ${Math.round(S.acts / Math.max(1, N - S.err))}`);
console.log(`save size (KB, avg by year): ${ys.map(y => `${y}:${avg(S.kbByYear[y])}`).join(' ')}; largest ${S.maxKb} KB; news kept at most ${S.maxEv}`);
console.log(`cash avg by year: ${ys.map(y => `${y}:$${avg(S.cashByYear[y])}`).join(' ')}`);
console.log(`worth avg by year: ${ys.map(y => `${y}:$${avg(S.worthByYear[y])}`).join(' ')}`);
console.log(`birds avg by year: ${ys.map(y => `${y}:${avg(S.birdsByYear[y])}`).join(' ')}`);
console.log(`milestones a farm: avg ${avg(S.ms)} of ${Object.keys(CM.MILESTONES).length} (min ${Math.min(...S.ms)}, max ${Math.max(...S.ms)}); broke at the end (worth under $60): ${S.broke}; run-down farms bought ${S.bought}, sold ${S.sold}`);
// the rules for a pass
if (S.err) fail(`${S.err} games errored`);
if (S.maxKb > 400) fail(`a save reached ${S.maxKb} KB`);
const late = ys.filter(y => y >= YEARS - 3).map(y => avg(S.kbByYear[y])), mid = ys.filter(y => y >= Math.floor(YEARS / 2) - 1 && y <= Math.floor(YEARS / 2) + 1).map(y => avg(S.kbByYear[y]));
if (late.length && mid.length && Math.max(...late) > 1.35 * Math.max(...mid)) fail(`the save keeps growing: mid ${Math.max(...mid)} KB, late ${Math.max(...late)} KB`);
const lastCash = avg(S.cashByYear[ys[ys.length - 1]] || []);
if (!(lastCash > 50 && lastCash < 100000)) fail(`cash in the last year averages $${lastCash}`);
for (const f of fails) console.log('FAIL: ' + f);
console.log(fails.length ? `${fails.length} failed` : 'all ok');
process.exit(fails.length ? 1 : 0);
function fail(m) { fails.push(m); }
