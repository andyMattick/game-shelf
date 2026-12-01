// Solo Marshal balance: whole matches through vs-core.js on one "device" (as the browser's solo Marshal mode runs
// them): the bot gang (each hidden personality) through GangSide, the Marshal bot (the human's stand-in) through
// MarshalSide, sharing one room document. Reports the Marshal's win rate by personality and by lawman.
//   node tests/sim-vs.js [matches per cell] [persona|lawmen|chars|all]
const OT = require('../engine.js'), VS = require('../vs-core.js'), C = require('../content.js');
const N = +process.argv[2] || 20, MODE = process.argv[3] || 'persona';
const mem = () => { const m = new Map(); return { get: k => (m.has(k) ? JSON.parse(m.get(k)) : null), set: (k, v) => m.set(k, JSON.stringify(v)) }; };
function match(seed, o) {
  const g = VS.newSolo({ seed, mchar: o.mchar || 'county', char: o.char });
  const gang = VS.GangSide(mem(), g.gid), marsh = VS.MarshalSide(mem(), g.gid, g.mchar);
  gang.start(g, { persona: o.persona || VS.soloPersona(seed) }); gang.publish(g);
  const bm = { cards: true }; let it = 0;
  while (gang.st.phase !== 'over' && it++ < 300000) { VS.marshalBotTurn(g, marsh, bm); VS.gangBotStep(gang, g, { ticks: 10, gate: true }); }
  for (let k = 0; k < 3; k++) VS.marshalBotTurn(g, marsh, bm);
  return { st: gang.st, g, it };
}
const rows = [];
function cell(label, opts) {
  let mw = 0, n = 0, wiped = 0, broke = 0, jobs = 0, lost = 0, cash = 0, err = 0; const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const seed = 5000 + i * 7919 + label.length * 101;
    let r; try { r = match(seed, typeof opts === 'function' ? opts(i) : opts); } catch (e) { err++; if (err < 3) console.error(label, seed, e.stack); continue; }
    if (r.st.phase !== 'over') { err++; continue; }
    n++; if (!r.st.result.won) mw++; if (r.st.result.why === 'wiped') wiped++; if (r.st.result.why === 'broke') broke++;
    jobs += r.st.jobsDone; cash += r.st.cash; lost += (r.g.pub.jobs || []).reduce((a, j) => a + j.lawDead.length, 0);
  }
  const row = { label, n, marshal: Math.round(100 * mw / Math.max(1, n)), wiped: Math.round(100 * wiped / Math.max(1, n)), broke: Math.round(100 * broke / Math.max(1, n)), jobs: (jobs / Math.max(1, n)).toFixed(1), cash: Math.round(cash / Math.max(1, n)), menLost: (lost / Math.max(1, n)).toFixed(1), err, s: ((Date.now() - t0) / 1000).toFixed(0) };
  rows.push(row); console.log(JSON.stringify(row));
}
if (MODE === 'persona' || MODE === 'all') for (const p of C.PERSONA_IDS) cell('persona ' + p, { persona: p });
if (MODE === 'lawmen' || MODE === 'all') for (const m of C.LAWMAN_IDS) cell('lawman ' + m, i => ({ mchar: m, persona: C.PERSONA_IDS[i % 4] }));
if (MODE === 'chars' || MODE === 'all') for (const c of C.OUTLAW_IDS) cell('gang ' + c, i => ({ char: c, persona: C.PERSONA_IDS[i % 4] }));
console.log('\n| Cell | Matches | Marshal wins | Gang wiped | Gang broke at the border | Jobs | Gang cash | Marshal men lost |\n|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.label} | ${r.n}${r.err ? ' (' + r.err + ' errors)' : ''} | ${r.marshal}% | ${r.wiped}% | ${r.broke}% | ${r.jobs} | $${r.cash.toLocaleString()} | ${r.menLost} |`);
