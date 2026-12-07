/* The autopilot gap (Dec 7 2026): does an owner who plays a good start and then walks away still win?
 *   node tools/walkaway-report.js [seeds=3] [maps=all|id,id]   campaign: the scripted player plays days 1-2 (desk and all),
 *                                                               hires a Desk Clerk on day 3, then touches nothing
 *   node tools/walkaway-report.js --free [days=20]              free play, seed 1: the scripted player against an owner
 *                                                               who makes the same day-1 build and then touches nothing
 *                                                               (the desk checks parties in by itself, kinder than the game)
 * Slow (minutes): run it in the background. */
const Sim = require('../src/sim.js'), AP = require('../src/autoplay.js');
const args = process.argv.slice(2), pos = args.filter(a => !a.startsWith('--'));

function scripted(s) { const a = AP.decide(s); const r = AP.apply(s, a); s.events.length = 0; if (a.t !== 'run' && (!r || r.ok === false)) { AP.apply(s, { t: 'run', sec: 5 }); s.events.length = 0; } }
function idle(s) { AP.apply(s, { t: 'run', sec: 10 }); s.events.length = 0; }

if (args.includes('--free')) {
  const days = +(pos[0] || 20), rows = {};
  for (const who of ['attentive', 'idle']) {
    const s = Sim.newGame(1); s.humanDesk = who === 'attentive'; const out = rows[who] = {}; let n = 0;
    while (s.day <= days && !s.bankrupt && n++ < 60000) {
      const d0 = s.day; if (who === 'attentive' || s.day === 1) scripted(s); else idle(s);
      if (s.day !== d0) out[s.day] = { income: s.lastReport ? Math.round(s.lastReport.income) : 0, buzz: Math.round(s.buzz), rating: Math.round(s.rating), closed: s.objects.filter(o => o.closed).length,
        atts: s.objects.filter(o => Sim.DEFS[o.type].kind === 'attraction').length, staff: s.staff.length, quits: (s.stats.quits || 0) };
    }
    out.late = s.hist.filter(h => h.day >= 11 && h.day <= 20).reduce((a, h) => a + h.income, 0); out.served = s.served;
  }
  console.log('| Day | Attentive: income / buzz / rating / closed / attractions / staff / quits so far | Idle: income / buzz / rating / closed |');
  console.log('|---|---|---|');
  for (const d of [3, 5, 10, 15, 20]) { const a = rows.attentive[d], i = rows.idle[d]; if (!a || !i) continue;
    console.log(`| ${d} | $${a.income} / ${a.buzz} / ${a.rating} / ${a.closed} / ${a.atts} / ${a.staff} / ${a.quits} | $${i.income} / ${i.buzz} / ${i.rating} / ${i.closed} |`); }
  console.log(`Income days 11-20: attentive $${Math.round(rows.attentive.late)}, idle $${Math.round(rows.idle.late)}; served by day ${days}: ${rows.attentive.served} vs ${rows.idle.served}`);
  process.exit(0);
}

const seeds = +(pos[0] || 3), maps = (!pos[1] || pos[1] === 'all') ? [].concat(...Sim.CHAPTERS.map(c => c.list)) : pos[1].split(',');
let won = 0, mapsWon = 0;
for (const id of maps) {
  const res = [];
  for (let k = 0; k < seeds; k++) {
    const s = Sim.newGame(1000 + 77 * k, id); s.humanDesk = true; const lim = ((Sim.SCENARIOS[id].dayLimit) || 40) + 2; let n = 0, hired = false;
    while (!s.bankrupt && !s.scDone && !s.scFailed && s.day <= lim && n++ < 60000) {
      if (s.day < 3) { scripted(s); continue; }
      if (!hired) { hired = true; if (!s.staff.some(q => q.type === 'clerk')) Sim.hire(s, 'clerk', 0); }
      idle(s);
    }
    const unmet = Sim.SCENARIOS[id].reqs.filter(r => Sim.goalValue(s, r.id) < r.target).map(r => r.id + ' ' + Math.round(Sim.goalValue(s, r.id)) + '/' + r.target);
    res.push(s.scDone ? 'WON d' + s.day : (s.bankrupt ? 'bankrupt' : s.scFailed ? 'failed d' + s.day : 'timeout') + ' [' + unmet.join('; ') + ']' + ' staff ' + s.staff.length + ' quits ' + ((s.stats.quits) || 0));
    if (s.scDone) won++;
  }
  if (res.some(r => r.startsWith('WON'))) mapsWon++;
  console.log(id.padEnd(13) + ' ' + res.join(' | '));
}
console.log(`walk-away owner: ${won} of ${maps.length * seeds} runs won, ${mapsWon} of ${maps.length} maps won at least once`);
