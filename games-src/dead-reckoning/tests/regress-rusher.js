// Regression (weekly report, 2026-12-21): the Rusher style reached the goal 40% of the time, more than the Careful
// style, because shortcuts saved a full day of food and water. Fixed by the "hard push" rule.
// Holds: over 600 seeded runs the Rusher wins at most 33%, and less often than Careful.
// Do not loosen the band or change the seeds to make a change pass.  node tests/regress-rusher.js
const load = require('./load'); const { botPick } = require('./bots');
const N = 600, MAX_RUSH = 0.33;
function winRate(style) {
  let won = 0;
  for (let r = 0; r < N; r++) {
    const D = load(); const A = D.api; D.G.ui = { render() {}, save() {}, onEnd() {} };
    let x = 99 + r * 7; const rand = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; };
    A.newGame({ seed: 20000 + r, len: 'standard' });
    let n = 0;
    while (!A.isOver() && n++ < 6000) {
      const sc = A.scene(); if (!sc) break;
      const sup = A.supplies(); sup.hurt = D.S.hp < 50 || D.S.crew.some(c => c.hp < 40);
      const c = botPick(style, sc, sup, rand); if (!c) break;
      A.apply(c.i);
    }
    if (A.isOver() && A.result().won) won++;
  }
  return won / N;
}
const rush = winRate('rusher'), careful = winRate('careful');
const pct = v => (100 * v).toFixed(1) + '%';
console.log(`rusher wins ${pct(rush)}, careful wins ${pct(careful)} (${N} seeded runs each)`);
const bad = [];
if (rush > MAX_RUSH) bad.push(`rusher wins ${pct(rush)}, above ${pct(MAX_RUSH)}`);
if (rush >= careful) bad.push(`rusher (${pct(rush)}) wins at least as often as careful (${pct(careful)})`);
if (bad.length) { console.error('FAIL: ' + bad.join('; ')); process.exit(1); }
console.log('ok');
