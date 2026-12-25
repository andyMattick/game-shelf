// Regression (Andy, 2026-12-24): "The report names who was at fault." A playtest then found the report blaming the Supply Czar for a trip HALCYON
// sent by itself, "keeps the seat" with no reason, a prize that said it gave something else, and packs set out against the adviser's own advice.
// node tests/regress-blame.js
const { CG, play } = require('./volcano-lib.js'), T = CG.tell, fs = require('fs'), path = require('path');
let bad = 0; const ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) bad++; };
let own = 0, wrong = 0, noWhy = 0, keeps = 0, over = 0, sup = 0;
for (let g = 1; g <= 40; g++) play(g, {
  before(st) { if (st.step.k === 'supply') { sup++; const G = T.packs(st, st.step.who, st.step), t = Object.values(G).reduce((a, b) => a + b, 0); if (t > T.safePacks(st, st.step)) over++; } },
  after(st) {
    for (const e of st.ev.filter(e => e.t === 'tripreport' && e.rows && e.rows.length)) {
      for (const r of e.rows) if (r.halcyon && !r.ok) { own++; if (r.who || r.fault === 'supply' || r.fault === 'mission' || !/HALCYON/.test(T.fault(st, 's0', r).t)) wrong++; }
      if (st.ann && st.ann.by && !e.lost && e.fail * 2 > e.rows.length) { keeps++; if (!/HALCYON/.test(T.czarSeat(st, 's0', e))) noWhy++; }
    }
  } });
ok(own > 5 && !wrong, `a trip HALCYON sent by itself is nobody's fault here (${own} failed, ${wrong} blamed on somebody)`);
ok(keeps > 0 && !noWhy, `a Mission Czar who keeps the seat after failures is told why (${keeps}, ${noWhy} without a reason)`);
ok(sup > 50 && !over, `the packs set out for you are never more than your adviser calls safe (${sup}, ${over} over)`);
const ui = fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8');
ok(/const key = [^\n]*step\.mid/.test(ui), 'what a prize gives is worked out again for each trip');
ok(!/they have to learn a job before they can go/.test(ui), 'nothing says a Civilian can\'t go on a trip');
if (bad) process.exit(1);
