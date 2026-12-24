// The Tempo reviewer's numbers (pipeline/briefs/11-less-waiting.md): which choices a leader makes while the others can choose
// too, and which are made alone while everybody watches.   node tests/waiting.js [games=20]
const { CG } = require('../tools/load.cjs')(), N = +(process.argv[2] || 20), SOLO = {}, ALL = {}; let rounds = 0, worst = 0;
for (let g = 1; g <= N; g++) {
  const st = CG.newGame(g * 7919 + 13, { noPlayer: true }); let n = 0, run = 0;
  while (!st.over && n++ < 20000) {
    const k = st.step.k, t = CG.together(st) ? ALL : SOLO; t[k] = (t[k] || 0) + 1; run = t === SOLO ? run + 1 : 0; worst = Math.max(worst, run);
    CG.applyInPlace(st, st.step.who, CG.botAction(st, st.step.who));
  }
  rounds += st.round;
}
const sum = o => Object.values(o).reduce((a, b) => a + b, 0), show = o => Object.keys(o).sort((a, b) => o[b] - o[a]).map(k => `${k} ${(o[k] / rounds).toFixed(1)}`).join(', ');
console.log(`${N} games: ${Math.round(100 * sum(ALL) / (sum(ALL) + sum(SOLO)))}% of choices are made with everybody choosing at once (a round: ${show(ALL)}).`);
console.log(`Made alone, ${(sum(SOLO) / rounds).toFixed(1)} a round: ${show(SOLO)}. Most in a row: ${worst}.`);
if (sum(ALL) < 3 * sum(SOLO)) { console.log('FAIL: less than 3 in 4 choices are made at once'); process.exit(1); }
console.log('ok');
