// Determinism: (1) the same seed and the same choices give the same run; (2) a heist and a getaway replay exactly
// from their starting state plus the orders logged by tick (what a save, a replay or a later online mode relies on).
//   node tests/replay.js
const OT = require('../engine.js'), Bots = require('../bots.js'), Sc = require('../scene.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const strip = st => JSON.stringify(st, (k, v) => (k === 'fx' ? undefined : v));
// (1) whole runs
for (const seed of [11, 222, 3333]) {
  const a = Bots.playRun(OT.newRun({ seed, gang: 'random' }), 'smart'), b = Bots.playRun(OT.newRun({ seed, gang: 'random' }), 'smart');
  ok(strip(a) === strip(b), `seed ${seed}: two bot runs are identical (${a.result.why}, ${a.jobsDone} jobs, $${a.cash})`);
}
// (2) scenes replay from start + orders
for (const seed of [5, 77, 909]) {
  const st = OT.newRun({ seed, gang: 'charm' });
  while (st.phase !== 'heist') OT.apply(st, Bots.botAct(st));
  for (const mode of ['heist', 'chase']) {
    if (st.phase !== mode) break;
    const start = JSON.stringify(st), sc = st.scene;
    let n = 0; while (st.phase === mode && n++ < 5000) { if (mode === 'heist') Bots.botHeist(st, 'smart'); else Bots.botChase(st, 'smart'); OT.apply(st, { t: 'step', n: 10 }); }
    const end = strip(st), orders = sc.orders;
    const re = JSON.parse(start); let k = 0;
    while (re.phase === mode && k < 200000) { const t = re.scene.t; for (const o of orders) if (o.t === t) Sc.order(re, o.o); OT.apply(re, { t: 'step', n: 1 }); k++; }
    ok(strip(re) === end, `seed ${seed}: the ${mode} replays exactly from its start and ${orders.length} logged orders (${sc.t} ticks)`);
  }
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
