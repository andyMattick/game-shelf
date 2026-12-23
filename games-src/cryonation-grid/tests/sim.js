// Headless all-bot games: win share per colony leader, sides pleased, goal sides, last colour, collapses, score gap, economy.
//   node tests/sim.js [games=300] [--strict] [--seek]
const { CG, D } = require('../tools/load.cjs')();
const N = +(process.argv.find(a => /^\d+$/.test(a)) || 300), strict = process.argv.includes('--strict');
function run(seed) {
  const st = CG.newGame(seed, { noPlayer: true }); let acts = 0; const byR = [], tally = {};
  while (!st.over) {
    const who = st.step.who, a = CG.botAction(st, who);
    const r = st.round;
    CG.applyInPlace(st, who, a);
    if (st.lastRefused) throw new Error(`seed ${seed}: bot refused ${JSON.stringify(a)}: ${st.lastRefused.why} at ${st.step && st.step.k}`);
    for (const e of st.ev) { if (e.t === 'answer2') tally['ai ' + e.str] = (tally['ai ' + e.str] || 0) + 1; if (e.t === 'tevent') tally['aether ' + e.str] = (tally['aether ' + e.str] || 0) + 1; if (e.t === 'give') tally['prize tied'] = (tally['prize tied'] || 0) + 1; if (e.t === 'prize') tally.prize = (tally.prize || 0) + 1; if (e.t === 'mission' && !e.empty) tally['crew'] = (tally.crew || 0) + e.rolls.length; }
    if (++acts > 20000) throw new Error('runaway ' + seed);
    if (st.round !== r && r > 0) byR[r] = { pot: Object.assign({}, st.pot), doubt: st.doubt, alive: CG.living(st).length, built: CG.SEATS.map(s => CG.blds(st, s).length).reduce((a, b) => a + b, 0), aeth: CG.SEATS.map(s => CG.gridAeth(st, s)).reduce((a, b) => a + b, 0) };
  }
  return { st, acts, byR, tally };
}
const rs = [], t0 = Date.now();
for (let s = 1; s <= N; s++) rs.push(run(s * 7919 + 13));
const avg = xs => Math.round(10 * xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)) / 10;
const pct = f => Math.round(100 * rs.filter(f).length / rs.length);
const med = xs => { const a = xs.slice().sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
const leadOf = (st, s) => st.P[s].lead;
const win = {}, seatWin = {}, scores = {};
for (const r of rs) { const w = r.st.winner; win[leadOf(r.st, w)] = (win[leadOf(r.st, w)] || 0) + 1; seatWin[w] = (seatWin[w] || 0) + 1; for (const s of CG.SEATS) (scores[leadOf(r.st, s)] = scores[leadOf(r.st, s)] || []).push(r.st.final.find(x => x.s === s).score); }
const out = { games: N, ms: Date.now() - t0, acts: avg(rs.map(r => r.acts)),
  winShare: Object.fromEntries(Object.keys(win).sort().map(k => [k, Math.round(100 * win[k] / N)])),
  seatShare: Object.fromEntries(Object.keys(seatWin).sort().map(k => [k, Math.round(100 * seatWin[k] / N)])),
  scoreAvg: Object.fromEntries(Object.keys(scores).sort().map(k => [k, avg(scores[k])])),
  // how HALCYON answered each draw, which goal side each leader picked, and which colour paid nothing
  answers: rs.reduce((a, r) => { for (const k of Object.keys(r.tally)) a[k] = (a[k] || 0) + r.tally[k]; return a; }, {}),
  goalSide: rs.reduce((a, r) => { for (const s of CG.SEATS) { const k = r.st.P[s].side || 'none'; a[k] = (a[k] || 0) + 1; } return a; }, {}),
  lastColour: rs.reduce((a, r) => { for (const j of CG.control(r.st).noPay) a[j] = (a[j] || 0) + 1; return a; }, {}),
  collapse: pct(r => r.st.collapsed),
  gapMedian: med(rs.map(r => r.st.final[0].score - r.st.final[3].score)),
  gapMedianBase: med(rs.map(r => { const b = r.st.final.map(x => x.base).sort((a, b) => b - a); return b[0] - b[3]; })),
  built: avg(rs.map(r => r.st.stats.built)), alive: avg(rs.map(r => CG.living(r.st).length)), killed: avg(rs.map(r => r.st.stats.killed)), hurt: avg(rs.map(r => r.st.stats.hurt)),
  trained: avg(rs.map(r => r.st.stats.trained)), techs: avg(rs.map(r => r.st.stats.techs)), stopped: avg(rs.map(r => r.st.stats.stopped)), dry: avg(rs.map(r => r.st.stats.dry)),
  missions: { ok: avg(rs.map(r => r.st.stats.ok)), great: avg(rs.map(r => r.st.stats.great)), fail: avg(rs.map(r => r.st.stats.fail)) },
  short: { o2: avg(rs.map(r => r.st.stats.short.o2)), food: avg(rs.map(r => r.st.stats.short.food)), energy: avg(rs.map(r => r.st.stats.short.energy)) },
  finds: avg(rs.map(r => r.st.stats.finds)), shared: avg(rs.map(r => r.st.stats.shared)), exposed: avg(rs.map(r => r.st.stats.exposed)), 
  laws: rs.reduce((a, r) => { for (const l of r.st.stats.laws) a[l] = (a[l] || 0) + 1; return a; }, {}),
  byRound: [2, 4, 6, 8, 10].map(R => ({ R, o2: avg(rs.map(r => r.byR[R] ? r.byR[R].pot.o2 : 0)), food: avg(rs.map(r => r.byR[R] ? r.byR[R].pot.food : 0)), energy: avg(rs.map(r => r.byR[R] ? r.byR[R].pot.energy : 0)), metal: avg(rs.map(r => r.byR[R] ? r.byR[R].pot.metal : 0)), doubt: avg(rs.map(r => r.byR[R] ? r.byR[R].doubt : 0)), alive: avg(rs.map(r => r.byR[R] ? r.byR[R].alive : 0)), built: avg(rs.map(r => r.byR[R] ? r.byR[R].built : 0)), aeth: avg(rs.map(r => r.byR[R] ? r.byR[R].aeth : 0)) })),
  bldMix: (() => { const m = {}; for (const r of rs) for (const b of Object.values(r.st.B)) m[b.id] = (m[b.id] || 0) + 1; for (const k of Object.keys(m)) m[k] = Math.round(10 * m[k] / N) / 10; return m; })()
};
console.log(JSON.stringify(out, null, 1).replace(/\n\s+(?=[^\s{\[])/g, ' '));
if (strict) {
  const bad = [];
  for (const k of Object.keys(D.leaders)) if ((out.winShare[k] || 0) < 15 || (out.winShare[k] || 0) > 35) bad.push(`${k} wins ${out.winShare[k] || 0}%`);
  if (out.collapse > 3) bad.push(`collapse ${out.collapse}%`);
  if (bad.length) { console.error('STRICT FAIL: ' + bad.join('; ')); process.exit(1); }
  console.log('strict ok');
}
