// node tests/net-rules.js [games, default 2000]: whole online games by random pilots, checking the rules all the way.
const N = require('../net-rules.js'), G = +process.argv[2] || 2000; let bad = 0, steps = 0; const no = m => { bad++; if (bad < 9) console.log('FAIL ' + m); }, R = n => Math.floor(Math.random() * n);
const make = { taxi: (d, n) => ({ field: 0, wx: 'breezy', jobs: Array.from({ length: Math.max(4, n + 2) }, () => ({ to: 1 })) }), race: () => ({ field: 0, to: 2, rings: Array.from({ length: 8 }, () => ({})) }) };
for (let i = 0; i < G; i++) {
  const n = 2 + R(5), mode = R(2) ? 'race' : 'taxi', days = 3 + R(5); let g = N.newGame({ seats: Array.from({ length: n }, (_, k) => ({ cid: 'c' + k, name: 'P' + k })), mode, days }, make), guard = 0; const bank = g.players.map(() => 1500), seen = [];
  while (g.phase !== 'over' && guard++ < 5000) {
    g = JSON.parse(JSON.stringify(g)); const w = N.waitingOn(g), before = g.phase + g.day; steps++; if (!w.length) { no('nobody to wait for in ' + before); break; }
    if (g.kind !== (mode === 'race' || g.day % 3 === 0 ? 'race' : 'taxi')) no('wrong kind of day');
    const c = w[R(w.length)], p = N.who(g, c), k = +c.slice(1);
    if (R(60) === 0) N.goOn(g, make); else if (R(150) === 0 && g.players.filter(q => !q.gone).length > 2) N.quit(g, c, make);
    else if (g.phase === 'hangar') { if (R(12) === 0 && p.ready) N.unready(g, c); N.ready(g, c, R(8) ? { job: R(4) } : { sit: true }, bank[k] + (p.adjAll || 0)); }
    else if (g.phase === 'fly') { const paid = R(4) > 0, sum = paid ? 200 : -300; if (g.kind === 'taxi') bank[k] += sum; if (!N.landed(g, c, g.kind === 'race' ? { kind: 'landed', home: R(3) ? 60 + R(50) : 0, rings: g.today.rings.map(() => (R(3) ? 1 + R(90) : 0)) } : { kind: 'landed', sum, paid, pay: 200, air: 60 + R(40) }, bank[k] + (p.adjAll || 0))) no('landing refused'); if (N.landed(g, c, {}, 0)) no('landed twice'); }
    else { if (g.phase === 'results' && !seen.includes(g.day)) { seen.push(g.day);
      if (g.kind === 'race') { const rings = g.players.reduce((a, q) => a + (g.lines[q.cid] || []).filter(l => /rings/.test(l[0])).reduce((x, l) => x + l[1], 0), 0); if (rings > 8 * N.RING) no('paid for more rings than there are'); }
      else { const by = {}; g.players.forEach(q => { if (q.res.paid) (by[q.ready.job] = by[q.ready.job] || []).push(q); }); for (const j in by) { const full = by[j].filter(q => q.adj === 0); if (full.length !== 1) no('one customer, ' + full.length + ' full fares'); if (full[0] && by[j].some(q => q.res.air < full[0].res.air)) no('the slower pilot kept the fare'); } } }
      N.next(g, c, make); }
  }
  if (g.phase !== 'over') no('a game never ended'); const l = N.standings(g); for (let k = 1; k < l.length; k++) if (l[k].worth > l[k - 1].worth) no('standings out of order');
}
console.log(bad ? bad + ' problems' : `PASS net rules: ${G} games, ${steps} steps`); process.exit(bad ? 1 : 0);
