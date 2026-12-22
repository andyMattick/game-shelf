// Regression (Andy, 2026-12-22, the Volcano update): bots play for the new win, and no leader or side runs away with
// it. Over 300 seeded all-bot games (fewer with a number, for a quick look):
//   1. each colony leader wins 18-32% of the games
//   2. each side is pleased 35-65% of the time (the planet vs the AI, over every round's choice)
//   3. both goal sides are picked (each at least 20% of the picks)
//   4. the colour that pays nothing (last) is each of the four colours in some games (each at least 8%)
// Seeds are fixed. Do not loosen the checks to make a change pass.  node tests/regress-volcano-balance.js [games]
const { CG, D, SEATS, JOBS, play, checker, fn } = require('./volcano-lib');
const { ok, done } = checker();
const N = +(process.argv.find(a => /^\d+$/.test(a)) || 300);
const win = {}, please = { planet: 0, ai: 0 }, sides = { ai: 0, planet: 0 }, last = {}; let err = null;
for (let g = 1; g <= N && !err; g++) {
  try {
    const st = play(g * 7919 + 13, { before(st, who, a) { if (st.step.k === 'please' && a.side) please[a.side]++; if (st.step.k === 'side' && a.side) sides[a.side]++; } });
    const L = st.P[st.winner].lead; win[L] = (win[L] || 0) + 1;
    if (fn('control')) for (const j of CG.control(st).noPay || []) last[j] = (last[j] || 0) + 1;
  } catch (e) { err = String(e.message || e).slice(0, 200); }
}
const pc = (n, d) => Math.round(100 * n / Math.max(1, d));
ok(!err, 'the games play through' + (err ? ': ' + err : ''));
const ws = Object.keys(D.leaders).map(k => [k, pc(win[k] || 0, N)]);
ok(ws.every(([, p]) => p >= 18 && p <= 32), `each leader wins 18-32% (${ws.map(x => x.join(' ')).join(', ')})`);
const pt = please.planet + please.ai;
ok(pt > 0 && pc(please.planet, pt) >= 35 && pc(please.planet, pt) <= 65, `each side is pleased 35-65% of the time (planet ${pc(please.planet, pt)}%, AI ${pc(please.ai, pt)}% of ${pt})`);
const sd = sides.ai + sides.planet;
ok(sd > 0 && pc(sides.ai, sd) >= 20 && pc(sides.planet, sd) >= 20, `both goal sides are picked (AI ${pc(sides.ai, sd)}%, planet ${pc(sides.planet, sd)}%)`);
ok(JOBS.every(j => pc(last[j] || 0, N) >= 8), `the last colour is spread across all four (${JOBS.map(j => j + ' ' + pc(last[j] || 0, N) + '%').join(', ')})`);
done();
