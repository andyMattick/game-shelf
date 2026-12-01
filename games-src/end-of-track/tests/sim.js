// node tests/sim.js [games] [2|4|both] [short|standard|long] [seedOffset]
// All-bot games: every action passes check() before it is applied, invariants are checked after every action, every
// game ends. Prints the economy and tension numbers we balance on: bankruptcies, near-misses (a payday that left a
// line with almost nothing, or a missed payroll), lead changes, which lines connect, game length, margins.
const ET = require('../engine.js');
const Bots = require('../bots.js');
const N = +process.argv[2] || 100, WHO = process.argv[3] || 'both', LEN = process.argv[4] || 'standard', OFF = +process.argv[5] || 0;
const VERBOSE = process.env.V;
let err = 0;
const fail = (m, st) => { err++; if (err < 8) console.error('FAIL', m, 'seed', st && st.seed, 'v', st && st.v, 'round', st && st.round); };
const agg = {};
function run(n, g) {
  const players = Array.from({ length: n }, (_, i) => ({ name: 'B' + i, bot: true }));
  let st = ET.newGame({ seed: g * 7919 + 13 + n, players, len: LEN, gid: 'sim' + g });
  let k = 0; const t0 = Date.now();
  try {
    while (st.phase === 'play' && k++ < 60000) {
      const who = ET.actor(st);
      if (who < 0) throw new Error('no actor in ' + st.turn.step);
      const a = Bots.botAction(st, who);
      const e = ET.check(st, who, a); if (e) throw new Error('illegal ' + JSON.stringify(a) + ' at ' + st.turn.step + ': ' + e);
      st = ET.apply(st, who, a);
      for (const p of st.players) {
        if (p.cash < 0) throw new Error('negative cash');
        for (const g of ET.GANGS) if (p.crew[g] < 0) throw new Error('negative crew');
        for (const g of ET.GOODS) if (p.stock[g] < 0) throw new Error('negative stock ' + g + ' ' + p.stock[g]);
        if (p.morale < 0 || p.morale > 100) throw new Error('morale');
        const tot = st.players.reduce((t, q) => t + q.sh[p.id], 0) + st.market[p.id]; if (tot !== 10) throw new Error('shares ' + tot);
      }
      for (const g of ET.GANGS) if (st.pool[g] < 0) throw new Error('negative pool ' + g);
    }
    if (st.phase !== 'over') throw new Error('did not finish in ' + k + ' actions, round ' + st.round);
  } catch (e) { fail(e.message, st); return; }
  const A = agg[n] || (agg[n] = { n: 0, rounds: 0, why: {}, bank: 0, gamesBank: 0, near: 0, gamesNear: 0, missed: 0, lead: 0, raids: 0, margin: 0, close: 0, winLine: {}, persona: {}, personaWin: {}, built: 0, acts: 0, ms: 0, connectWin: 0, towns: 0, minCash: 0, scores: [] });
  A.n++; A.rounds += st.round; A.why[st.why] = (A.why[st.why] || 0) + 1; A.bank += st.stats.bankrupt; if (st.stats.bankrupt) A.gamesBank++;
  A.near += st.stats.near; if (st.stats.near > 0 || st.stats.bankrupt) A.gamesNear++; A.missed += st.stats.missed; A.lead += st.stats.leadChanges; A.raids += st.stats.raids;
  // how close the race was: the nearest losing line's railhead distance (hexes) to what it needed to reach
  if (['spike', 'pacific', 'derelict'].includes(st.why)) { let best = 1e9; for (const p of ET.active(st)) { if (st.winLines.includes(p.id)) continue; const tg = []; if (n === 2) tg.push(...ET.GOAL); else for (let i = 0; i < ET.NH; i++) { const o = st.track[i] - 1; if (o >= 0 && o !== p.id && st.players[o].dir !== p.dir) tg.push(i); } for (let i = 0; i < ET.NH; i++) if (st.track[i] === p.id + 1) for (const t of tg) { const d = ET.dist(i, t); if (d < best) best = d; } } if (best < 1e9) { A.raceN = (A.raceN || 0) + 1; A.race = (A.race || 0) + best; if (best <= 6) A.raceClose = (A.raceClose || 0) + 1; } }
  const f = st.final; const m = f[0].total - f[1].total, base = Math.max(40, (Math.abs(f[0].total) + Math.abs(f[1].total)) / 2); A.margin += m / base; if (m / base < 0.15) A.close++;
  for (const l of st.winLines || []) A.winLine[st.players[l].line] = (A.winLine[st.players[l].line] || 0) + 1;
  if ((st.winLines || []).includes(st.winner)) A.connectWin++;
  for (const p of st.players) { A.persona[p.persona] = (A.persona[p.persona] || 0) + 1; if (p.id === st.winner) A.personaWin[p.persona] = (A.personaWin[p.persona] || 0) + 1; A.built += p.stats.built; A.towns += p.stats.towns; }
  A.acts += k; A.ms += Date.now() - t0; { const mc = st.stats.minCash.filter((x, i) => !st.players[i].out && x < 999); if (mc.length) { A.minCash += Math.min(...mc); A.minN = (A.minN || 0) + 1; } }
  A.scores.push(f.map(x => x.total));
  if (VERBOSE) console.log(`game ${g} ${n}p: ${st.why} round ${st.round} lines ${(st.winLines || []).map(l => st.players[l].short)} winner ${st.players[st.winner].short} scores ${f.map(x => st.players[x.pid].short + ':' + x.total).join(' ')} bankrupt ${st.stats.bankrupt} near ${st.stats.near} missed ${st.stats.missed} raids ${st.stats.raids} built ${st.players.map(p => p.stats.built)} cash ${st.players.map(p => p.cash)} loans ${st.players.map(p => p.loans)} ${Date.now() - t0}ms`);
}
for (let g = OFF; g < OFF + N; g++) { if (WHO !== '4') run(2, g); if (WHO !== '2') run(4, g); }
const pc = (a, b) => (b ? Math.round(100 * a / b) + '%' : '-');
for (const n of Object.keys(agg)) {
  const A = agg[n];
  console.log(`\n${n} players, ${LEN}, ${A.n} games: rounds ${(A.rounds / A.n).toFixed(1)} | ends ${JSON.stringify(A.why)} | games with a bankruptcy ${pc(A.gamesBank, A.n)} (${(A.bank / A.n).toFixed(2)} a game) | games with a near-bankruptcy (missed payday survived, or broke with no credit left) ${pc(A.gamesNear, A.n)} (near-misses ${(A.near / A.n).toFixed(1)}, missed payrolls ${(A.missed / A.n).toFixed(2)} a game) | lead changes ${(A.lead / A.n).toFixed(1)} | close finishes (top two within 15%) ${pc(A.close, A.n)}, mean margin ${pc(A.margin, A.n)} | close races (a losing line within 6 hexes when it ended) ${pc(A.raceClose || 0, A.raceN || 1)}, nearest loser ${((A.race || 0) / (A.raceN || 1)).toFixed(1)} hexes away | raids ${(A.raids / A.n).toFixed(1)} | hexes built/line ${(A.built / A.n / +n).toFixed(1)} | towns/line ${(A.towns / A.n / +n).toFixed(1)} | richest is on a winning line ${pc(A.connectWin, A.n)} | lowest cash after a payday ${(A.minCash / (A.minN || 1)).toFixed(1)} | ${(A.acts / A.n).toFixed(0)} actions, ${(A.ms / A.n).toFixed(0)} ms a game`);
  console.log('   winning lines: ' + JSON.stringify(A.winLine) + ' | richest by personality: ' + Object.keys(A.persona).sort().map(k => `${k} ${pc(A.personaWin[k] || 0, A.persona[k])}`).join(', '));
}
console.log(`errors ${err}`);
process.exit(err ? 1 : 0);
