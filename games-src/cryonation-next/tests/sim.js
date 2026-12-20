// Headless all-bot games: win share by faction, game length, resources, Aether, deaths, shortages.
//   node tests/sim.js [games=300] [--strict] [--json]
const { CX, D } = require('../tools/load.cjs')();
const N = +(process.argv.find(a => /^\d+$/.test(a)) || 300), strict = process.argv.includes('--strict');
const FACS = CX.FACS;
function run(seed) {
  const st = CX.newGame(seed, { noPlayer: true }); let acts = 0;
  const res = []; let lastR = st.round;
  while (!st.over) {
    const who = st.step.who, a = CX.botAction(st, who);
    CX.applyInPlace(st, who, a);
    if (st.lastRefused) throw new Error(`seed ${seed}: refused ${JSON.stringify(a)} ${st.lastRefused.why} at ${st.step && st.step.k}`);
    if (++acts > 5000) throw new Error('runaway ' + seed);
    if (st.round !== lastR || st.over) { lastR = st.round; const at = st.over ? st.round : st.round - 1; if (!res[at] && at > 0) res[at] = { o2: st.pot.o2, food: st.pot.food, energy: st.pot.energy, metal: st.pot.metal, aether: st.aether, alive: CX.living(st).length }; }
  }
  return { st, acts, res };
}
const rs = [], t0 = Date.now();
for (let s = 1; s <= N; s++) { const r = run(s * 7919 + 13); rs.push(r); }
const avg = xs => Math.round(10 * xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)) / 10;
const pct = f => Math.round(100 * rs.filter(f).length / rs.length);
const out = { games: N, ms: Date.now() - t0, actsAvg: avg(rs.map(r => r.acts)), rounds: avg(rs.map(r => r.st.round)),
  winShare: Object.fromEntries(FACS.map(f => [f, pct(r => r.st.winner === f)])),
  ends: rs.reduce((a, r) => (a[r.st.end] = (a[r.st.end] || 0) + 1, a), {}),
  scoreAvg: Object.fromEntries(FACS.map(f => [f, avg(rs.map(r => CX.score(r.st, f)))])),
  trackAvg: Object.fromEntries(FACS.map(f => [f, Object.fromEntries(CX.TRACKS.map(k => [k, avg(rs.map(r => r.st.f[f].track[k]))]))])),
  aliveEnd: avg(rs.map(r => CX.living(r.st).length)), podsLeft: avg(rs.map(r => CX.podsLeft(r.st))), killed: avg(rs.map(r => r.st.stats.killed)), hurt: avg(rs.map(r => r.st.stats.hurt)),
  aetherEnd: avg(rs.map(r => r.st.aether)), aetherPeak: avg(rs.map(r => r.st.stats.aetherPeak)), attacks: avg(rs.map(r => r.st.stats.attacks)),
  built: avg(rs.map(r => r.st.stats.built)), ok: avg(rs.map(r => r.st.stats.missionsOk)), full: avg(rs.map(r => r.st.stats.missionsFull)), fail: avg(rs.map(r => r.st.stats.missionsFail)),
  shortO2: avg(rs.map(r => r.st.stats.shortages.o2)), shortFood: avg(rs.map(r => r.st.stats.shortages.food)), shortEnergy: avg(rs.map(r => r.st.stats.shortages.energy)),
  potEnd: Object.fromEntries(['o2', 'food', 'energy', 'metal', 'rare'].map(k => [k, avg(rs.map(r => r.st.pot[k]))])),
  potByRound: [3, 6, 9, 12].map(R => ({ R, o2: avg(rs.map(r => r.res[R] ? r.res[R].o2 : 0)), food: avg(rs.map(r => r.res[R] ? r.res[R].food : 0)), energy: avg(rs.map(r => r.res[R] ? r.res[R].energy : 0)), metal: avg(rs.map(r => r.res[R] ? r.res[R].metal : 0)), aether: avg(rs.map(r => r.res[R] ? r.res[R].aether : 0)), alive: avg(rs.map(r => r.res[R] ? r.res[R].alive : 0)) })),
  depth: avg(rs.map(r => r.st.hole.depth)), collapse: pct(r => CX.living(r.st).length < 8)
};
if (CX.simExtra) Object.assign(out, CX.simExtra(rs));
console.log(JSON.stringify(out, null, 1));
if (strict) {
  const bad = [];
  for (const f of FACS) if (out.winShare[f] < 15 || out.winShare[f] > 35) bad.push(`${f} wins ${out.winShare[f]}%`);
  if (out.collapse > 10) bad.push(`collapse ${out.collapse}%`);
  if (out.endings && (out.endings.ruin || 0) > N * 0.25) bad.push(`the Next Ruin in ${out.endings.ruin} of ${N}`);
  if (out.nobodyWins > 10) bad.push(`nobody wins ${out.nobodyWins}%`);
  if (bad.length) { console.error('FAIL', bad.join('; ')); process.exit(1); }
}
