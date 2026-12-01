// Plays many all-bot games and checks the rules never break.  node tests/sim.js [games]
const SS = require('../engine.js');
const GAMES = +process.argv[2] || 2000;
let errors = 0, decided = 0, timeUp = 0, totalRounds = 0, totalActs = 0, hqKills = 0;
const byType = { ram: 0, strike: 0, hq: 0 }; const winsBySeat = [0, 0, 0, 0];
const fail = (m, st) => { errors++; if (errors < 6) console.error('FAIL', m, st && st.seed); };
for (let g = 0; g < GAMES; g++) {
  const n = 2 + (g % 3);
  let st = SS.newGame({ seed: g * 13 + 5, players: Array.from({ length: n }, () => ({ bot: true })) });
  let steps = 0;
  while (st.phase === 'play' && steps < 5000) {
    const pid = st.turn, a = SS.botAction(st, pid);
    try { st = SS.apply(st, pid, a); } catch (e) { fail('illegal ' + JSON.stringify(a) + ' ' + e.message, st); break; }
    steps++;
    if (st.fx.hits) for (const h of st.fx.hits) byType[h.kind]++;
    // invariants
    const seen = new Set();
    for (const u of st.units) if (u.alive) {
      const k = u.x + ',' + u.y + ',' + SS.LAYER[u.type]; if (seen.has(k)) fail('two units in one slot', st); seen.add(k);
      if (u.type === 'sub' && st.map[u.y][u.x] !== 'w') fail('sub on land', st);
      if (u.type === 'hover' && SS.hqAt(st, u.x, u.y)) fail('hover on HQ', st);
      if (!st.players[u.owner].alive) fail('unit of dead player', st);
      if (u.x < 0 || u.y < 0 || u.x >= st.w || u.y >= SS.H) fail('off map', st);
    }
    if (st.orders < 0) fail('negative orders', st);
    if (st.phase === 'play' && !st.players[st.turn].alive) fail('dead player turn', st);
  }
  if (st.phase === 'play') fail('runaway', st);
  totalActs += steps; totalRounds += st.round;
  if (st.scores) timeUp++; else decided++;
  if (st.winner != null) winsBySeat[st.winner]++;
  hqKills += st.players.filter(p => !p.alive).length;
}
console.log(`${GAMES} games: ${decided} won by knockout, ${timeUp} on time, avg rounds ${(totalRounds / GAMES).toFixed(1)}, avg orders ${(totalActs / GAMES).toFixed(0)}, HQs destroyed ${hqKills}, hits ${JSON.stringify(byType)}, wins by seat ${winsBySeat}, errors ${errors}`);
process.exit(errors ? 1 : 0);
