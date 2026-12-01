// Bot-vs-bot games: no errors, games end, both sides can win, every fight kind happens.
const SA = require('../engine.js');
const N = +process.argv[2] || 400;
let rounds = 0, over = 0, timeUp = 0, errors = 0, wins = [0, 0, 0], acts = 0;
const byN = { 2: [0, 0, 0], 3: [0, 0, 0], 4: [0, 0, 0] };
const kinds = {}, flak = { hit: 0, miss: 0 }, ev = {};
for (let g = 0; g < N; g++) {
  const n = 2 + (g % 3);
  let st = SA.newGame({ seed: g * 7919 + 1, players: Array.from({ length: n }, (_, i) => ({ name: 'Bot ' + i, bot: true })) });
  let guard = 0, seen = 0;
  try {
    while (st.phase === 'play' && guard++ < 5000) {
      const pid = st.step === 'fight' ? st.fight.waiting : st.turn;
      const a = SA.botAction(st, pid);
      if (!a) throw new Error('bot had no action at step ' + st.step);
      if (!SA.isLegal(st, pid, a)) throw new Error('bot picked an illegal action ' + JSON.stringify(a));
      st = SA.apply(st, pid, a); acts++;
      for (const f of st.fxq) if (f.seq > seen) { seen = f.seq; ev[f.kind] = (ev[f.kind] || 0) + 1; if (f.kind === 'engage') kinds[f.angle] = (kinds[f.angle] || 0) + 1; if (f.kind === 'fly') for (const x of f.flak) flak[x.hit ? 'hit' : 'miss']++; }
      // sanity: no two live planes share a square
      const seenSq = new Set();
      for (const p of st.planes) if (p.state !== 'down') { const k = p.x + ',' + p.y; if (seenSq.has(k)) throw new Error('two planes on ' + k); seenSq.add(k); }
    }
    if (st.phase !== 'over') throw new Error('did not finish');
    over++; rounds += st.round; if (st.log[st.log.length - 1].t.startsWith('Out of fuel')) timeUp++;
    wins[st.winnerSide == null ? 2 : st.winnerSide]++; byN[n][st.winnerSide == null ? 2 : st.winnerSide]++;
  } catch (e) { errors++; if (errors < 4) console.log('game', g, e.message); }
}
console.log(`${N} games: finished ${over}, on time ${timeUp}, avg rounds ${(rounds / Math.max(1, over)).toFixed(1)}, actions/game ${(acts / N).toFixed(0)}, wins Dawn/Hawks/even ${wins.join('/')}, flak ${JSON.stringify(flak)}, events ${JSON.stringify(ev)}, angles ${JSON.stringify(kinds)}, by players ${JSON.stringify(byN)}, errors ${errors}`);
