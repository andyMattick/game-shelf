// 500 headless all-bot Colony games (four bots, one per layer). Prints what Andy asked for: game length, the win
// spread across factions, disasters per game, Czar removals, missions succeeded and failed, collapses, and how
// often the planet helped or fought. --strict fails if the targets slip; --json prints the numbers.
//   node tests/colony-sim.js [games=500] [--strict] [--json]
const { API, CN } = require('../tools/load.cjs')();
const C = CN.colony;
const N = +(process.argv.find(a => /^\d+$/.test(a)) || 500), strict = process.argv.includes('--strict');
const FACS = C.FACS;
function run(seed) {
  const st = C.newGame(seed, { noPlayer: true }); let acts = 0, decisions = { human: 0 };
  while (!st.over) {
    const who = API.actor(st), a = C.botAction(st, who);
    C.applyInPlace(st, who, a);
    if (st.lastRefused) throw new Error(`seed ${seed}: bot action refused ${JSON.stringify(a)} ${st.lastRefused.why}`);
    if (++acts > 6000) throw new Error('runaway ' + seed);
    if (who === 'midsole') decisions.human++;
  }
  return { st, acts, mid: decisions.human };
}
const rs = [], t0 = Date.now();
for (let s = 1; s <= N; s++) { const { st, acts, mid } = run(s * 7919 + 13); rs.push({ round: st.stats.rounds, end: st.end, winner: st.winner, inf: FACS.map(f => st.f[f].inf), stats: st.stats, acts, mid, aether: st.aether, depth: st.hole.depth, creed: st.world.schisms.length, ob: st.world.overbuild.struck }); }
const avg = xs => Math.round(10 * xs.reduce((a, b) => a + b, 0) / xs.length) / 10;
const pct = f => Math.round(100 * rs.filter(f).length / rs.length);
const wins = {}; for (const f of FACS) wins[f] = pct(r => r.winner === f);
const rem = {}; for (const r of rs) for (const k of Object.keys(r.stats.removalsBy)) rem[k] = (rem[k] || 0) + r.stats.removalsBy[k];
for (const k of Object.keys(rem)) rem[k] = Math.round(100 * rem[k] / N) / 100;
const ends = {}; for (const r of rs) ends[r.end] = (ends[r.end] || 0) + 1;
const out = {
  games: N, ms: Date.now() - t0,
  roundsAvg: avg(rs.map(r => r.round)), roundsMin: Math.min(...rs.map(r => r.round)), roundsMax: Math.max(...rs.map(r => r.round)),
  actionsAvg: avg(rs.map(r => r.acts)), midsoleDecisionsAvg: avg(rs.map(r => r.mid)),
  winShare: wins, ends,
  influenceAvg: Object.fromEntries(FACS.map((f, i) => [f, avg(rs.map(r => r.inf[i]))])),
  winMarginAvg: avg(rs.map(r => { const s = r.inf.slice().sort((a, b) => b - a); return s[0] - s[1]; })),
  disastersPerGame: avg(rs.map(r => r.stats.disasters)), planetFightsPerGame: avg(rs.map(r => r.stats.planetFights)), planetHelpsPerGame: avg(rs.map(r => r.stats.planetHelps)),
  removalsPerGame: avg(rs.map(r => r.stats.removals)), atLeastOneRemoval: pct(r => r.stats.removals > 0), removalsByCzarPerGame: rem,
  missionsOkPerGame: avg(rs.map(r => r.stats.missionsOk)), missionsFailPerGame: avg(rs.map(r => r.stats.missionsFail)),
  successRate: Math.round(100 * rs.reduce((a, r) => a + r.stats.missionsOk, 0) / Math.max(1, rs.reduce((a, r) => a + r.stats.missionsOk + r.stats.missionsFail, 0))),
  hurtPerGame: avg(rs.map(r => r.stats.hurt)), killedPerGame: avg(rs.map(r => r.stats.killed)), laserPerGame: avg(rs.map(r => r.stats.laser)), builtPerGame: avg(rs.map(r => r.stats.built)),
  aetherEndAvg: avg(rs.map(r => r.aether)), holeDepthEndAvg: avg(rs.map(r => r.depth)), stackSchismsPerGame: avg(rs.map(r => r.creed)), overbuildStruck: pct(r => r.ob)
};
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
else for (const [k, v] of Object.entries(out)) console.log(`  ${k.padEnd(24)} ${typeof v === 'object' ? JSON.stringify(v) : v}`);
if (strict) {
  const fails = [];
  if (out.roundsAvg < 8 || out.roundsAvg > 14) fails.push('average game length outside 8 to 14 rounds');
  for (const f of FACS) if (wins[f] < 10 || wins[f] > 45) fails.push(`${f} wins ${wins[f]}% (outside 10 to 45)`);
  if (out.disastersPerGame < 1 || out.disastersPerGame > 5) fails.push('disasters per game outside 1 to 5');
  if (out.successRate < 50 || out.successRate > 90) fails.push('mission success rate outside 50 to 90%');
  if ((ends['collapse-aether'] || 0) + (ends['collapse-famine'] || 0) > N * 0.2) fails.push('more than 20% of colonies collapse');
  if (out.removalsPerGame < 0.5) fails.push('Czars are almost never removed');
  if (fails.length) { console.log('\nFAIL\n  ' + fails.join('\n  ')); process.exit(1); } else console.log('\nPASS: colony sim targets met');
}
