// Regression (play report, 2026-12-21): full Trust (the AI's harvest) never happened in 300 games, and pot metal sat
// at 0 from round 2. Holds, over 200 seeded all-bot games:
//   - a harvest happens in at least 10% of games
//   - pot metal averages at least 2 at the start of rounds 4 to 10
// Do not loosen the bands or change the seeds to make a change pass.  node tests/regress-harvest-pot.js
const { CG } = require('../tools/load.cjs')();
const N = 200, MIN_HARVEST = 0.10, MIN_POT = 2;
let harvestGames = 0; const pot = [];
for (let g = 1; g <= N; g++) {
  const st = CG.newGame(g * 7919 + 13, { noPlayer: true }); let r = 0, acts = 0;
  while (!st.over) {
    const who = st.step.who; CG.applyInPlace(st, who, CG.botAction(st, who));
    if (++acts > 20000) throw new Error('runaway game ' + g);
    if (st.round !== r) { r = st.round; if (r >= 4 && r <= 10) pot.push(st.pot.metal); }
  }
  if (st.stats.harvests > 0) harvestGames++;
}
const hv = harvestGames / N, avgPot = pot.reduce((a, b) => a + b, 0) / pot.length;
console.log(`harvest in ${(100 * hv).toFixed(1)}% of games; pot metal averages ${avgPot.toFixed(2)} in rounds 4-10 (${N} seeded games)`);
const bad = [];
if (hv < MIN_HARVEST) bad.push(`harvest in ${(100 * hv).toFixed(1)}% of games, under ${100 * MIN_HARVEST}%`);
if (avgPot < MIN_POT) bad.push(`pot metal averages ${avgPot.toFixed(2)}, under ${MIN_POT}`);
if (bad.length) { console.error('FAIL: ' + bad.join('; ')); process.exit(1); }
console.log('ok');
