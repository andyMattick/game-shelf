// Balance: who wins over whole bot games, and how often each event decides anything.
// node tests/sim-events.js [games] [chaos|coalition]
const O = require('../engine.js'), B = require('../bots.js');
const N = +process.argv[2] || 600, chaos = process.argv[3] === 'chaos', W = {}, C = {}; let solo = 0, region = 0, bad = 0;
for (let i = 0; i < N; i++) {
  let g = O.newGame({ seed: 9000 + i * 31, noMerge: chaos }), k = 0;
  while (!O.isOver(g) && k++ < 500) { const w = O.waiting(g)[0]; g = O.apply(g, w, B.botAction(g, w)); }
  if (!O.isOver(g)) { bad++; continue; }
  const r = g.results, p = r.cabinet[0]; W[p.name] = (W[p.name] || 0) + 1; C[r.winnerColor] = (C[r.winnerColor] || 0) + 1; if (g.coalitions[r.winnerColor].members.length === 1) solo++;
  region += g.coalitions[r.winnerColor].finalTotal - g.coalitions[r.winnerColor].total;
}
const pc = (o) => Object.entries(o).sort().map(([a, n]) => `${a} ${(100 * n / N).toFixed(1)}%`).join(', ');
console.log(`${chaos ? 'chaos' : 'coalition'}, ${N} games, ${bad} stuck\n  President: ${pc(W)}\n  color: ${pc(C)}\n  solo winner ${(100 * solo / N).toFixed(1)}%, winner's Region bonus ${(region / N).toFixed(1)}`);
