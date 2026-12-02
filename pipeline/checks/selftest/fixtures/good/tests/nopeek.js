// node tests/nopeek.js: the bot never peeks. Shuffle what its seat can't see (the dice to come, the other player's
// personality) and check its move doesn't change.
const PB = require('../engine.js');
const shuffleHidden = (st, pid, k) => { const s = JSON.parse(JSON.stringify(st)); s.rng = (s.rng ^ 0x5bd1e995 ^ k) | 0; s.players.forEach(p => { if (p.id !== pid) p.persona = 'wild'; }); return s; };
let same = 0, peeks = 0;
for (let g = 0; g < 50; g++) {
  let st = PB.newGame({ seed: g, players: [{ bot: true }, { bot: true }] });
  while (st.phase === 'play') {
    const pid = st.turn, a = PB.botAction(st, pid), b = PB.botAction(shuffleHidden(st, pid, g), pid);
    if (JSON.stringify(a) === JSON.stringify(b)) same++; else peeks++;
    st = PB.apply(st, pid, a);
  }
}
console.log(peeks ? `FAIL the bot peeked ${peeks} times` : `ok  ${same} moves unchanged`);
process.exit(peeks ? 1 : 0);
