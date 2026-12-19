const load = require('./load');
const N = +process.argv[2] || 200;
let errs = 0, days = 0, ends = {}, stuck = 0;
for (let r = 0; r < N; r++) {
  const D = load(); const G = D.G;
  G.ui = { render() {}, save() {}, onEnd() {} };
  let seed = 1000 + r; let x = seed;
  const rand = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; };
  try {
    D.rollRun('Test', null, seed); D.startRun();
    let steps = 0;
    while (!D.S.over && steps < 5000) {
      const sc = G.cur; if (!sc) { stuck++; break; }
      const ok = sc.choices.map((c, i) => i).filter(i => !D.disabled(sc.choices[i]));
      if (!ok.length) { stuck++; break; }
      D.choose(ok[Math.floor(rand() * ok.length)]); steps++;
    }
    if (D.S.over) { days += D.S.day; ends[D.S.ending] = (ends[D.S.ending] || 0) + 1; } else stuck++;
  } catch (e) { errs++; if (errs < 4) console.log('ERR seed', seed, e.stack.split('\n').slice(0, 3).join(' | ')); }
}
console.log({ runs: N, errs, stuck, avgDays: (days / N).toFixed(1), endings: Object.keys(ends).length });
