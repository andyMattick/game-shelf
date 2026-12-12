/* Campaign soak with the scripted competent player (src/autoplay.js): every campaign map, several seeds.
 *   node tools/campaign-report.js [seeds=3] [maps=all|id,id] [--json] [--cosmic=X]   (--cosmic: every run at a fixed cosmic price)
 * Prints, per map: win rate, medal rates, days to win (median / range), fail reasons, end cash and rating.
 * Takes a few minutes for all maps x 3 seeds: run it in the background (setsid nohup ... &). */
const Sim = require('../src/sim.js'), AP = require('../src/autoplay.js');
const args = process.argv.slice(2), json = args.includes('--json'), pos = args.filter(a => !a.startsWith('--'));
const cosArg = args.find(a => a.startsWith('--cosmic=')), cosmic = cosArg ? +cosArg.slice(9) : undefined; // --cosmic=3: a fixed cosmic price for every run (Dec 12 2026)
if (cosmic !== undefined) AP.fixCosmic(true);
const seeds = +(pos[0] || 3), maps = (!pos[1] || pos[1] === 'all') ? [].concat(...Sim.CHAPTERS.map(c => c.list)) : pos[1].split(',');
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
const rows = [];
for (const id of maps) {
  const sc = Sim.SCENARIOS[id], runs = [], t0 = Date.now();
  for (let k = 0; k < seeds; k++) {
    const r = AP.playScenario(1000 + 77 * k, id, cosmic !== undefined ? { cosmic } : undefined); r.quits = (r.state.stats && r.state.stats.quits) || 0; delete r.state; runs.push(r);
  }
  const wins = runs.filter(r => r.won), m = { gold: 0, silver: 0, bronze: 0 }; wins.forEach(r => m[r.medal]++);
  const why = runs.filter(r => !r.won).map(r => (r.bankrupt ? 'bankrupt' : r.failed ? 'failed d' + r.day : 'timeout') + (r.unmet.length ? ' [' + r.unmet.join('; ') + ']' : ''));
  const row = { id, name: sc.name, limit: sc.dayLimit, medals: sc.medals, runs: runs.length, win: wins.length, gold: m.gold, silver: m.silver, bronze: m.bronze,
    days: med(wins.map(r => r.day)), dmin: wins.length ? Math.min(...wins.map(r => r.day)) : null, dmax: wins.length ? Math.max(...wins.map(r => r.day)) : null,
    why, cash: med(runs.map(r => r.cash)), rating: med(runs.map(r => r.rating)), ms: Date.now() - t0, detail: runs,
    incDay: Math.round(runs.reduce((a, r) => a + r.incDay, 0) / runs.length), servedDay: Math.round(runs.reduce((a, r) => a + r.servedDay, 0) / runs.length * 10) / 10, cosmicDay: Math.round(runs.reduce((a, r) => a + r.cosmicDay, 0) / runs.length * 10) / 10 };
  rows.push(row);
  if (!json) console.log(`${id.padEnd(13)} win ${row.win}/${row.runs}  G${m.gold} S${m.silver} B${m.bronze}  days ${row.days ?? '-'} (${row.dmin ?? '-'}-${row.dmax ?? '-'}) limit ${sc.dayLimit} medals ${sc.medals.join('/')}  cash ${row.cash} rating ${row.rating} quits ${runs.map(r => r.quits).join('/')}  income/day ${row.incDay} served/day ${row.servedDay} cosmic/day ${row.cosmicDay}  ${why.join(',')}  ${Math.round(row.ms / 1000)}s`);
}
if (json) console.log(JSON.stringify(rows.map(r => Object.assign({}, r, { detail: undefined })), null, 1));
