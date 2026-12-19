// The headless sims: N seeds of a whole 120-cycle session, with no player input ("passive": the Midsole only lets
// time run) and with the stand-in player ("play"). Prints what the design needs to hit:
//   the Warrens schism arc completes inside the window (element 3), an emergent outcome with no player input
//   (criterion 2), two or more civilizations in conflict with no player instigation (criterion 5), about one
//   Sovereign a campaign, and ANGEL's stance mix (criterion 3 can't be simmed, but a lopsided mix is a red flag).
//   node tests/sim.js [seeds=500] [--json] [--strict]
const { API: COLONY_API, CN } = require('../tools/load.cjs')();
const API = COLONY_API.stack; // the stack slice on its own
const N = +(process.argv.find(a => /^\d+$/.test(a)) || 500), strict = process.argv.includes('--strict');
function run(seed, style) {
  let st = API.newGame(seed), steps = 0;
  while (!st.over) { const a = CN.botAction(st, st.player, style); st = CN.apply(st, st.player, a); if (++steps > 4000) throw new Error('runaway ' + seed); }
  const w = st.schisms.filter(s => s.civ === 'warrens');
  const unexpected = st.schisms.some(s => s.civ !== 'warrens') || st.stats.nullAdopted != null;
  const npcConf = st.conflicts.filter(k => !k.instigated && !k.playerInvolved);
  const log = CN.angel.exportLog(st);
  return {
    arc: w.length > 0, arcEnd: w.length ? w[0].end : null, arcStart: w.length ? w[0].start : null, collapse: w.length ? w[0].collapse : null,
    emergent: st.stats.sovereigns > 0 || st.stats.derived > 0 || unexpected, unexpected,
    conflict: npcConf.length > 0, firstConflict: npcConf.length ? npcConf[0].start : null, conflicts: st.conflicts.length,
    preOverbuildConflict: npcConf.some(k => k.start < 80),
    sov: st.stats.sovereigns, dw: st.notables.some(n => n.kind === 'doublewrit'), derived: st.stats.derived,
    stance: log.summary.stance, tsp: log.summary.tspWithheld, tspAff: log.summary.tspDecisionsAffected,
    maxRung: Math.max(...Object.values(log.summary.ladder).map(x => x.max)), midSchism: st.schisms.some(s => s.civ === 'midsole'),
    nullAdopt: st.stats.nullAdopted != null, rewrites: st.rewrites, overbuild: st.overbuild.struck
  };
}
const pct = (rs, f) => Math.round(100 * rs.filter(f).length / rs.length);
const avg = (xs) => xs.length ? Math.round(10 * xs.reduce((a, b) => a + b, 0) / xs.length) / 10 : null;
const out = {};
for (const style of ['passive', 'play']) {
  const rs = []; const t0 = Date.now();
  for (let s = 1; s <= N; s++) rs.push(run(s * 7919 + 13, style));
  const st = { protective: 0, coercive: 0, neutral: 0, ambiguous: 0 };
  for (const r of rs) for (const k of Object.keys(st)) st[k] += r.stance[k];
  const tot = Object.values(st).reduce((a, b) => a + b, 0);
  out[style] = {
    runs: N, ms: Date.now() - t0,
    warrensArc: pct(rs, r => r.arc), arcEndAvg: avg(rs.filter(r => r.arc).map(r => r.arcEnd)), arcStartAvg: avg(rs.filter(r => r.arc).map(r => r.arcStart)), collapseShare: pct(rs.filter(r => r.arc), r => r.collapse),
    emergent: pct(rs, r => r.emergent), unexpectedSchism: pct(rs, r => r.unexpected), nullAdopted: pct(rs, r => r.nullAdopt),
    unprovokedConflict: pct(rs, r => r.conflict), beforeOverbuild: pct(rs, r => r.preOverbuildConflict), firstConflictAvg: avg(rs.filter(r => r.conflict).map(r => r.firstConflict)), conflictsAvg: avg(rs.map(r => r.conflicts)),
    sovereignMean: Math.round(100 * rs.reduce((a, r) => a + r.sov, 0) / N) / 100, sovereignAtLeastOne: pct(rs, r => r.sov > 0), doublewrit: pct(rs, r => r.dw),
    midsoleSchism: pct(rs, r => r.midSchism), tspPerRun: avg(rs.map(r => r.tsp)), tspDecisionAffected: pct(rs, r => r.tspAff > 0), maxRungAvg: avg(rs.map(r => r.maxRung)),
    overbuild: pct(rs, r => r.overbuild), rewritesAvg: avg(rs.map(r => r.rewrites)),
    angelStance: Object.fromEntries(Object.entries(st).map(([k, v]) => [k, Math.round(100 * v / tot)]))
  };
}
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
else for (const [k, v] of Object.entries(out)) { console.log(`\n== ${k} (${v.runs} seeds, ${v.ms} ms)`); for (const [a, b] of Object.entries(v)) if (a !== 'runs' && a !== 'ms') console.log(`  ${a.padEnd(22)} ${typeof b === 'object' ? JSON.stringify(b) : b}`); }
if (strict) {
  const p = out.passive, fails = [];
  if (p.warrensArc < 70) fails.push('Warrens arc completes in under 70% of passive runs');
  if (p.emergent < 70) fails.push('emergent outcome in under 70% of passive runs');
  if (p.unprovokedConflict < 60) fails.push('unprovoked conflict in under 60% of passive runs');
  if (p.overbuild !== 100) fails.push('the Overbuild did not strike in every run');
  for (const s of ['passive', 'play']) if (out[s].sovereignMean < 0.6 || out[s].sovereignMean > 1.6) fails.push(`${s}: Sovereign mean ${out[s].sovereignMean} outside 0.6 to 1.6`);
  if (fails.length) { console.log('\nFAIL\n  ' + fails.join('\n  ')); process.exit(1); } else console.log('\nPASS: all sim targets met');
}
