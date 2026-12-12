/* Starting situations: are they fair? (Dec 11 2026)
 *   node tools/situation-report.js [seeds=3] [maps=all|id,id] [sits=all|id,id] [--json] [--part=k/n]
 * Plays every campaign map with every situation it can draw, with the scripted player (src/autoplay.js), and prints the
 * win rate, gold rate and the median winning day per situation (and per map x situation with --detail). League HQ also
 * reports how many of the last owner's bookings were ready on their day. Slow: run it in the background, split with --part. */
const Sim = require('../src/sim.js'), AP = require('../src/autoplay.js');
const args = process.argv.slice(2), json = args.includes('--json'), detail = args.includes('--detail'), pos = args.filter(a => !a.startsWith('--'));
const part = (args.find(a => a.startsWith('--part=')) || '--part=0/1').slice(7).split('/').map(Number);
const seeds = +(pos[0] || 3), maps = (!pos[1] || pos[1] === 'all') ? [].concat(...Sim.CHAPTERS.map(c => c.list)) : pos[1].split(','), sits = (!pos[2] || pos[2] === 'all') ? Sim.SIT_IDS : pos[2].split(',');
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
const runs = []; let k = 0;
for (const id of maps) for (const sit of sits.concat(args.includes('--base') ? ['none'] : [])) {
  if (sit !== 'none' && !Sim.sitFits(sit, id)) continue;
  for (let i = 0; i < seeds; i++) {
    if ((k++ % part[1]) !== part[0]) continue;
    const r = AP.playScenario(1000 + 77 * i, id, sit === 'none' ? {} : { situation: sit }), st = r.state, H = st.sit && st.sit.hq;
    runs.push({ map: id, sit, seed: 1000 + 77 * i, won: r.won, medal: r.medal, day: r.day, failed: r.failed, bankrupt: r.bankrupt, unmet: r.unmet, cash: r.cash,
      hq: H ? { asked: H.asked || 0, done: H.done, booked: (st.contracts && st.contracts.log || []).length } : null, loan: st.sit && st.sit.loan ? { paid: st.sit.loan.paid, called: !!st.sit.loan.called } : null });
    if (!json) process.stderr.write('.');
  }
}
if (json) { console.log(JSON.stringify(runs)); process.exit(0); }
console.log('');
const by = {}; for (const r of runs) (by[r.sit] = by[r.sit] || []).push(r);
for (const [sit, L] of Object.entries(by)) {
  const w = L.filter(r => r.won), g = w.filter(r => r.medal === 'gold');
  console.log(sit.padEnd(10), 'win', w.length + '/' + L.length, Math.round(100 * w.length / L.length) + '%', 'gold', g.length, 'median win day', med(w.map(r => r.day)), 'median gold day', med(g.map(r => r.day)));
  if (detail) { const bm = {}; for (const r of L) (bm[r.map] = bm[r.map] || []).push(r); for (const [m, M] of Object.entries(bm)) { const ww = M.filter(r => r.won); if (ww.length < M.length) console.log('   ', m.padEnd(13), ww.length + '/' + M.length, M.filter(r => !r.won).map(r => (r.bankrupt ? 'bankrupt' : r.failed ? 'failed d' + r.day : 'timeout') + ' [' + r.unmet.join('; ') + ']').join(', ')); } }
}
