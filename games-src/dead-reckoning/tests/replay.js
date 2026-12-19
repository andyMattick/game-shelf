// Save mid-run, load into a fresh sandbox, and check the replayed run matches move for move.
const load = require('./load'); const { STYLES, botPick } = require('./bots');
const N = +process.argv[2] || 100; let bad = 0;
const snap = D => JSON.stringify({ day: D.S.day, hp: D.S.hp, res: D.S.res, crew: D.S.crew.map(c => [c.name, c.hp]), at: D.S.map && D.S.map.at, head: D.api.scene().head, ch: D.api.scene().choices.map(c => c.t) });
for (let r = 0; r < N; r++) {
  const A1 = load(); A1.G.ui = { render() {}, save() {}, onEnd() {} };
  let x = r + 3; const rand = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; };
  A1.api.newGame({ seed: 500 + r, len: 'standard' });
  const stop = 20 + (r * 37) % 200;
  for (let n = 0; n < stop && !A1.api.isOver(); n++) { const sup = A1.api.supplies(); A1.api.apply(botPick(Object.keys(STYLES)[r % 6], A1.api.scene(), sup, rand).i); }
  if (A1.api.isOver()) continue;
  const saved = A1.api.save();
  const A2 = load(); A2.G.ui = { render() {}, save() {}, onEnd() {} };
  A2.api.load(saved);
  if (snap(A1) !== snap(A2)) { bad++; if (bad < 3) console.log('mismatch', r, '\n', snap(A1).slice(0, 300), '\n', snap(A2).slice(0, 300)); }
}
console.log('replay mismatches:', bad, 'of', N);
