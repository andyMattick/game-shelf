// Plays whole runs through the API with random choices: no errors, no dead ends.
const load = require('./load');
const N = +process.argv[2] || 200;
let errs = 0, stuck = 0, days = 0, legs = 0, ends = {}, won = 0;
for (let r = 0; r < N; r++) {
  const D = load(); const A = D.api; D.G.ui = { render() {}, save() {}, onEnd() {} };
  let x = 7 + r; const rand = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; };
  try {
    A.newGame({ seed: 5000 + r, name: 'T' });
    let n = 0;
    while (!A.isOver() && n < 4000) {
      const sc = A.scene(); if (!sc) { stuck++; console.log('no scene', 5000 + r); break; }
      const ok = sc.choices.filter(c => !c.off);
      if (!ok.length) { stuck++; console.log('no choice', 5000 + r, sc.head, sc.text.slice(0, 80)); break; }
      // lean toward moving on, like a real player
      let pick = ok[Math.floor(rand() * ok.length)];
      if (sc.hub) { const mv = ok.filter(c => c.grp === 'map'); if (mv.length && rand() < 0.7) pick = mv[Math.floor(rand() * mv.length)]; }
      A.apply(pick.i); n++;
    }
    if (A.isOver()) { const res = A.result(); days += res.days; ends[res.ending] = 1; if (res.won) won++; legs += D.S.map ? D.S.map.leg : 0; } else { stuck++; console.log('too long', 5000 + r, D.S.day); }
  } catch (e) { errs++; if (errs < 5) console.log('ERR', 5000 + r, e.stack.split('\n').slice(0, 4).join(' | ')); }
}
console.log({ runs: N, errs, stuck, won, avgDays: (days / N).toFixed(1), avgLegs: (legs / N).toFixed(1), endings: Object.keys(ends).length });
