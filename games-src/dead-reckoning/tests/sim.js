// All-bot runs: every style, no errors, the balance numbers. node tests/sim.js [runs per style]
const load = require('./load'); const { STYLES, botPick } = require('./bots');
const N = +process.argv[2] || 200, LEN = process.argv[3] || 'standard';
const allEnds = {}; let totalErr = 0;
for (const style of Object.keys(STYLES)) {
  const T = { won: 0, days: 0, alive: 0, lost: 0, quests: 0, fac: 0, err: 0, stuck: 0, arriveWithCrew: 0, cats: {} };
  for (let r = 0; r < N; r++) {
    const D = load(); const A = D.api; D.G.ui = { render() {}, save() {}, onEnd() {} };
    let x = 99 + r * 7; const rand = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; };
    try {
      A.newGame({ seed: 20000 + r, len: LEN });
      let n = 0;
      while (!A.isOver() && n < 6000) {
        const sc = A.scene(); if (!sc) { T.stuck++; break; }
        const sup = A.supplies(); sup.hurt = D.S.hp < 50 || D.S.crew.some(c => c.hp < 40);
        const c = botPick(style, sc, sup, rand); if (!c) { T.stuck++; break; }
        if (sc.hub && c.grp === 'quest') T.quests++;
        if (/^(The Toll|The Test|Errand)$/.test(sc.head) || /Ferrymen|Congregation|Tollmen|Remnant|Seed Folk/.test(sc.head)) T.fac++;
        A.apply(c.i); n++;
      }
      if (!A.isOver()) { T.stuck++; continue; }
      const res = A.result(); T.cats[res.grade] = (T.cats[res.grade] || 0) + 1; allEnds[res.ending] = (allEnds[res.ending] || 0) + 1;
      if (res.won) { T.won++; if (res.alive > 0) T.arriveWithCrew++; }
      T.days += res.days; T.alive += res.alive; T.lost += res.lost;
    } catch (e) { T.err++; totalErr++; if (T.err < 3) console.log(style, 'ERR', 20000 + r, e.stack.split('\n').slice(0, 3).join(' | ')); }
  }
  console.log(`${style.padEnd(9)} won ${(100 * T.won / N).toFixed(0).padStart(3)}%  days ${(T.days / N).toFixed(1).padStart(5)}  quests ${(T.quests / N).toFixed(1)}  faction scenes ${(T.fac / N).toFixed(1)}  lost ${(T.lost / N).toFixed(1)}  winners with crew ${T.won ? (100 * T.arriveWithCrew / T.won).toFixed(0) : '-'}%  err ${T.err} stuck ${T.stuck}  ${JSON.stringify(T.cats)}`);
}
console.log('endings reached:', Object.keys(allEnds).length, 'errors:', totalErr);
