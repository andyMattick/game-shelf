// node tests/sim.js [runs] [style] — plays whole runs with the gang autoplayer; checks rules and reports balance
//   styles: smart (default), clean, loud, all (compare the three)
const OT = require('../engine.js'); require('../bots.js'); const Bots = require('../bots.js'); const C = require('../content.js');
const N = +process.argv[2] || 200;
const STYLE = process.argv[3] || 'smart';
const GANGS = ['quiet', 'hard', 'charm', 'random'];
function runOne(seed, style, gang) {
  const st = OT.newRun({ seed, gang, style });
  let err = null;
  try { Bots.playRun(st, style, 400000); } catch (e) { err = e; }
  return { st, err };
}
function report(style) {
  const winRole = {}, winGear = {}, sizes = {}, reqs = {}; let quits = 0, unpaidLeft = 0, winRuns = 0, winJobs = 0; const spent = {}, jobRole = {}, jobGear = {};
  let wins = 0, errors = 0, jobs = 0, broke = 0, wiped = 0, jumps = 0, cash = 0, notor = 0, heat = 0, ambush = 0, dead = 0, jailed = 0, ticks = 0, alarms = 0, kills = 0, recs = 0;
  const byGang = {}, role = {}; const t0 = Date.now();
  const cs = { played: {}, offered: {}, picked: {}, cashed: {}, held: 0, credits: {}, charms: {}, deckEnd: 0, upg: 0 }, cardWin = {};
  for (let i = 0; i < N; i++) {
    const gang = GANGS[i % GANGS.length];
    const { st, err } = runOne(1000 + i * 7919, style, gang);
    if (err || st.phase !== 'over') { errors++; if (errors < 4) console.error('ERR', gang, 1000 + i * 7919, st.phase, err && err.stack); continue; }
    const won = st.result.won; if (won) wins++; else if (st.result.why === 'broke') broke++; else wiped++;
    jobs += st.jobsDone; jumps += st.jumps; cash += st.cash; notor += st.notor; heat += st.heat; ambush += st.stats.ambushes; dead += st.stats.dead.length; jailed += st.stats.jailed.length;
    for (const r of st.jobs) { recs++; if (r.alarm) alarms++; kills += r.kills.guard + r.kills.law + r.kills.civ; sizes[r.size] = (sizes[r.size] || 0) + 1;
      if (r.req) { const q = reqs[r.req] = reqs[r.req] || { n: 0, known: 0, beaten: 0, take: 0 }; q.n++; if (r.reqKnown) q.known++; if (r.reqBeaten) q.beaten++; } }
    { const X = st.stats.cards || {}; for (const k of ['played', 'offered', 'picked', 'cashed']) for (const id in X[k] || {}) cs[k][id] = (cs[k][id] || 0) + X[k][id]; cs.held += X.held || 0; cs.deckEnd += (st.deck || []).length; cs.upg += (st.deck || []).filter(c => c.up).length;
      for (const c of st.charms || []) cs.charms[c] = (cs.charms[c] || 0) + 1;
      for (const id in X.picked || {}) { const w = cardWin[id] = cardWin[id] || [0, 0]; w[0]++; if (won) w[1]++; } }
    quits += (st.stats.retired || []).length; unpaidLeft += (st.stats.unpaidLeft || []).length; for (const k in st.stats.spent || {}) spent[k] = (spent[k] || 0) + st.stats.spent[k]; spent.fenced = (spent.fenced || 0) + st.stats.fenced; spent.taken = (spent.taken || 0) + st.stats.taken;
    if (won) for (const j of st.jobs) { winJobs++; for (const r of new Set(j.roles || [])) jobRole[r] = (jobRole[r] || 0) + 1; for (const g of j.gear || []) jobGear[g] = (jobGear[g] || 0) + 1; }
    if (won) { winRuns++; const rs = new Set(st.jobs.flatMap(j => j.roles || [])), gs = new Set(st.jobs.flatMap(j => j.gear || [])); for (const r of rs) winRole[r] = (winRole[r] || 0) + 1; for (const g of gs) winGear[g] = (winGear[g] || 0) + 1; }
    (byGang[gang] = byGang[gang] || [0, 0])[0]++; if (won) byGang[gang][1]++;
    const roles = new Set(st.crew.map(o => o.role)); // anyone who rode with the gang this run
    for (const r of C.ROLE_IDS) { const k = roles.has(r) ? 'with' : 'without'; role[r] = role[r] || { with: [0, 0], without: [0, 0] }; role[r][k][0]++; if (won) role[r][k][1]++; }
  }
  const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
  const ok = N - errors;
  console.log(`\n== ${style}: ${N} runs in ${((Date.now() - t0) / 1000).toFixed(1)}s, errors ${errors}`);
  console.log(`win ${pct(wins, ok)} | broke at the border ${pct(broke, ok)} | wiped out ${pct(wiped, ok)} | avg jobs ${(jobs / ok).toFixed(1)} | jumps ${(jumps / ok).toFixed(1)} | final cash $${Math.round(cash / ok)} | notoriety ${(notor / ok).toFixed(0)} | heat ${(heat / ok).toFixed(0)}`);
  console.log(`per run: ambushes ${(ambush / ok).toFixed(2)}, dead ${(dead / ok).toFixed(2)}, jailed ${(jailed / ok).toFixed(2)} | jobs with alarm ${pct(alarms, recs)} | kills per job ${(kills / Math.max(1, recs)).toFixed(2)}`);
  console.log('by starting gang: ' + Object.entries(byGang).map(([g, [n, w]]) => `${g} ${pct(w, n)}`).join(', '));
  console.log(`jobs by size: ${Object.entries(sizes).map(([k, n]) => `${k} ${pct(n, recs)}`).join(', ')} | riders who quit with their cut, per run ${(quits / ok).toFixed(2)} | riders who left unpaid, per run ${(unpaidLeft / ok).toFixed(2)}`);
  console.log('money per run: ' + Object.entries(spent).map(([k, n]) => `${k} $${Math.round(n / ok)}`).join(', '));
  console.log('catches (jobs with one: known before / beaten): ' + Object.entries(reqs).map(([k, q]) => `${k} ${q.n} (${pct(q.known, q.n)} / ${pct(q.beaten, q.n)})`).join(', '));
  console.log(`in winning runs (${winRuns}), rode on a job: ` + C.ROLE_IDS.map(r => `${r} ${pct(winRole[r] || 0, winRuns)}`).join(', '));
  console.log('gear carried on a job in winning runs: ' + C.GEAR_IDS.map(g => `${g} ${pct(winGear[g] || 0, winRuns)}`).join(', '));
  console.log(`job crews in winning runs (${winJobs} jobs) that had: ` + C.ROLE_IDS.map(r => `${r} ${pct(jobRole[r] || 0, winJobs)}`).join(', '));
  console.log('  ...and that carried: ' + C.GEAR_IDS.map(g => `${g} ${pct(jobGear[g] || 0, winJobs)}`).join(', '));
  const P = cs, keys = Object.keys(P.offered).sort((a, b) => (P.picked[b] || 0) / P.offered[b] - (P.picked[a] || 0) / P.offered[a]);
  console.log('cards: picked / offered (pick rate) · played per run · win % of runs that picked it: ' + keys.map(k => `${k} ${P.picked[k] || 0}/${P.offered[k]} (${pct(P.picked[k] || 0, P.offered[k])}) · ${((P.played[k] || 0) / ok).toFixed(2)} · ${cardWin[k] ? pct(cardWin[k][1], cardWin[k][0]) : '-'}`).join(' | '));
  console.log('cards played per run (all): ' + Object.entries(P.played).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / ok).toFixed(2)}`).join(', '));
  console.log(`poker: cards held per run ${(P.held / ok).toFixed(1)} | hands cashed (per 100 runs): ` + Object.entries(P.cashed).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(100 * n / ok).toFixed(0)}`).join(', '));
  console.log(`deck at the end: ${(P.deckEnd / ok).toFixed(1)} cards, ${(P.upg / ok).toFixed(1)} upgraded | charms (runs that had one): ` + Object.entries(P.charms).map(([k, n]) => `${k} ${pct(n, ok)}`).join(', '));
  console.log('role in the gang (win % with / without): ' + Object.entries(role).map(([r, v]) => `${r} ${pct(v.with[1], v.with[0])}/${pct(v.without[1], v.without[0])}`).join(', '));
  return errors;
}
// role effect, controlled: gangs of 3 built as [role + 2 random others] vs [3 random without that role]
function roles() {
  const R = (s => () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)(7);
  const out = []; let errors = 0;
  for (const role of C.ROLE_IDS) {
    let w1 = 0, w0 = 0, j1 = 0, j0 = 0, d1 = 0, d0 = 0;
    for (let i = 0; i < N; i++) {
      const others = C.ROLE_IDS.filter(r => r !== role).sort(() => R() - 0.5);
      for (const withIt of [true, false]) {
        const rs = withIt ? [role].concat(others.slice(0, 2)) : others.slice(0, 3);
        const st = OT.newRun({ seed: 50000 + i * 104729, roles: rs, style: 'smart' });
        try { Bots.playRun(st, 'smart', 400000); } catch (e) { errors++; console.error('ERR', role, i, e.message); continue; }
        if (st.phase !== 'over') { errors++; console.error('STUCK', JSON.stringify(rs), 50000 + i * 104729, st.phase, st.scene && st.scene.t); continue; }
        if (withIt) { w1 += st.result.won ? 1 : 0; j1 += st.jobsDone; d1 += st.stats.dead.length + st.stats.jailed.length; } else { w0 += st.result.won ? 1 : 0; j0 += st.jobsDone; d0 += st.stats.dead.length + st.stats.jailed.length; }
      }
    }
    out.push(`${role.padEnd(9)} win ${Math.round(100 * w1 / N)}% vs ${Math.round(100 * w0 / N)}% without | jobs ${(j1 / N).toFixed(1)} vs ${(j0 / N).toFixed(1)} | lost outlaws ${(d1 / N).toFixed(1)} vs ${(d0 / N).toFixed(1)}`);
  }
  console.log(`\n== role effect (${N} paired runs each, same seeds, smart bot)\n` + out.join('\n') + `\nerrors ${errors}`);
  return errors;
}
// the cards: one more copy of a card in the starting deck vs the plain deck (same seeds, smart bot): which cards are strong
//   node tests/sim.js 40 cards
function cardsEffect() {
  const D = require('../deck.js'), out = []; let errors = 0;
  const run = (k, i) => { const st = OT.newRun({ seed: 90000 + i * 104729, gang: ['quiet', 'hard', 'charm', 'random'][i % 4], style: 'smart' }); if (k) st.deck.push(D.mkCard(st, k)); try { Bots.playRun(st, 'smart', 400000); } catch (e) { errors++; return null; } return st; };
  const base = []; for (let i = 0; i < N; i++) base.push(run(null, i));
  const bw = base.filter(s => s && s.result.won).length / N;
  for (const k of C.CARD_IDS.filter(k => C.CARDS[k].rarity !== 'signature')) {
    let w = 0, pl = 0; for (let i = 0; i < N; i++) { const st = run(k, i); if (!st) continue; if (st.result.won) w++; pl += ((st.stats.cards || {}).played || {})[k] || 0; }
    out.push([k, w / N - bw, pl / N]);
  }
  out.sort((a, b) => b[1] - a[1]);
  console.log(`\n== card effect (${N} paired runs, smart bot): win with one more copy in the starting deck, vs ${Math.round(100 * bw)}% without\n` + out.map(([k, d, p]) => `${k.padEnd(11)} ${(d >= 0 ? '+' : '') + Math.round(100 * d)} points · played ${p.toFixed(1)} a run`).join('\n') + `\nerrors ${errors}`);
  return errors;
}
// the collection: each named gang vs the Marshal bot (solo), smart bot, same seeds for every gang
//   node tests/sim.js 100 chars
function chars() {
  const out = []; let errors = 0, base = null;
  for (const ch of C.OUTLAW_IDS) {
    let w = 0, n = 0, jobs = 0, lost = 0, cash = 0;
    for (let i = 0; i < N; i++) {
      const st = OT.newRun({ seed: 70000 + i * 104729, char: ch, gang: ['quiet', 'hard', 'charm', 'random'][i % 4], style: 'smart' });
      try { Bots.playRun(st, 'smart', 400000); } catch (e) { errors++; console.error('ERR', ch, i, e.message); continue; }
      if (st.phase !== 'over') { errors++; continue; }
      n++; if (st.result.won) w++; jobs += st.jobsDone; cash += st.cash; lost += st.stats.dead.length + st.stats.jailed.length;
    }
    const r = { ch, win: Math.round(100 * w / n), jobs: (jobs / n).toFixed(1), cash: Math.round(cash / n), lost: (lost / n).toFixed(1) }; if (ch === 'nobodies') base = r;
    out.push(r);
  }
  console.log(`\n== named gangs (${N} runs each, smart bot vs the Marshal bot)\n| Gang | Win | Jobs | Cash at the end | Outlaws lost |\n|---|---|---|---|---|\n` + out.map(r => `| ${C.OUTLAWS[r.ch].name} | ${r.win}% | ${r.jobs} | $${r.cash.toLocaleString()} | ${r.lost} |`).join('\n') + `\nerrors ${errors}`);
  return errors;
}
let errs = 0;
if (STYLE === 'cards') process.exit(cardsEffect() ? 1 : 0);
if (STYLE === 'chars') errs += chars();
else if (STYLE === 'roles') errs += roles();
else for (const s of STYLE === 'all' ? ['smart', 'clean', 'loud'] : [STYLE]) errs += report(s);
process.exit(errs ? 1 : 0);
