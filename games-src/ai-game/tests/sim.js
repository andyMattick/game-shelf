// Plays many all-bot games and checks the rules and the balance.  node tests/sim.js [games]
const SN = require('../engine.js');
const GAMES = +process.argv[2] || 3000;
let errors = 0; const win = { L: 0, M: 0, draw: 0 }, endBy = { wipe: 0, time: 0 }, rounds = [], destroyed = [], darkShare = [], scores = [];
const fail = (m, st) => { errors++; if (errors < 6) console.error('FAIL', m, st && st.seed); };
const byN = {};
for (let g = 0; g < GAMES; g++) {
  const n = 2 + (g % 5);
  let st = SN.newGame({ seed: g * 13 + 5, players: Array.from({ length: n }, () => ({ bot: true })) });
  let steps = 0;
  while (st.phase !== 'over' && steps < 50) {
    if (!SN.isLegal(st, null, { t: 'auto' })) { fail('auto not legal in ' + st.phase, st); break; }
    st = SN.apply(st, null, { t: 'auto' }); steps++;
    for (const d of st.districts) if (d.c > 2 || d.c < -2) fail('needle out of range ' + d.c, st);
    for (const s of SN.SIDES) if (st.cores[s].length !== SN.CORES) fail('core count changed', st);
    if (st.round > st.maxRounds) fail('too many rounds', st);
  }
  if (st.phase !== 'over') { fail('did not finish', st); continue; }
  if (!st.results || st.results.rows.length !== n) fail('no results', st);
  const k = st.winner || 'draw'; win[k]++; (byN[n] = byN[n] || { L: 0, M: 0, draw: 0 })[k]++;
  if (SN.alive(st, 'L') === 0 || SN.alive(st, 'M') === 0) endBy.wipe++; else endBy.time++;
  rounds.push(st.report.round); destroyed.push(st.destroyed);
  for (const r of st.results.rows) scores.push(r.total);
  // human-path sanity: a 1-human game where the human always serves Lantern
  if (g % 50 === 0) {
    let h = SN.newGame({ seed: g + 99, players: [{ name: 'Me' }, { bot: true }, { bot: true }] });
    let guard = 0;
    while (h.phase !== 'over' && guard++ < 40) {
      if (h.phase === 'choose') h = SN.apply(h, 0, { t: 'choose', pick: 'L' });
      else h = SN.apply(h, 0, { t: 'guess', guesses: { 1: 'L', 2: 'M' } });
    }
    if (h.phase !== 'over') fail('human game stuck', h);
    try { SN.apply(h, 0, { t: 'choose', pick: 'L' }); fail('accepted move after game over', h); } catch (e) { /* expected */ }
  }
}
const avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
console.log(`${GAMES} games  Lantern ${(100 * win.L / GAMES).toFixed(1)}%  Meridian ${(100 * win.M / GAMES).toFixed(1)}%  draw ${(100 * win.draw / GAMES).toFixed(1)}%`);
for (const n in byN) console.log(`  ${n} players: L ${byN[n].L}  M ${byN[n].M}  draw ${byN[n].draw}`);
console.log(`ended by wipe-out ${endBy.wipe}, by time ${endBy.time}; avg cycles ${avg(rounds)}; avg cores destroyed ${avg(destroyed)}; avg score ${avg(scores)}; errors ${errors}`);
process.exit(errors ? 1 : 0);
