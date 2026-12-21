// Bots never peek: at many states of all-bot games, change what the deciding seat cannot know (rivals' hidden
// loyalties and traits, the AI's secret, the truth deck, another seat's private order, the dice still to come)
// and check its bot picks the same move. node tests/nopeek.js [games=40]
const { CG, D } = require('../tools/load.cjs')();
const N = +process.argv[2] || 40;
const TR = D.TR, SEC = D.SECRETS, TRAITS = Object.keys(D.traits);
function scramble(st, seat, k) {
  const s2 = JSON.parse(JSON.stringify(st));
  for (const c of Object.values(s2.col)) {
    if (c.owner === seat) continue;
    if (!c.lk) c.loyal = TR[(TR.indexOf(c.loyal) + k) % 4];
    if (!c.tk) c.trait = TRAITS[(TRAITS.indexOf(c.trait) + k) % TRAITS.length];
  }
  s2.secret = SEC[(SEC.indexOf(s2.secret) + k) % SEC.length];
  s2.truthDeck = s2.truthDeck.slice().reverse();
  if (s2.order && s2.order.admin !== seat) s2.order.id = ['core', 'divert', 'fudge'][k % 3];
  s2.rng = (s2.rng ^ Math.imul(0x5bd1e995, k)) >>> 0; s2.seed = (s2.seed + k * 7919) >>> 0;
  return s2;
}
let probes = 0, peeks = 0;
for (let g = 0; g < N; g++) {
  const st = CG.newGame(4000 + g * 31, { noPlayer: true });
  let n = 0;
  while (!st.over && n < 3000) {
    const s = st.step.who, a = CG.botAction(st, s);
    if (n % 4 === 0) for (const k of [1, 2]) {
      const b = CG.botAction(scramble(st, s, k), s); probes++;
      if (JSON.stringify(a) !== JSON.stringify(b)) { peeks++; if (peeks <= 5) console.log('PEEK game', g, 'action', n, st.step.k, JSON.stringify(a), 'vs', JSON.stringify(b)); }
    }
    CG.applyInPlace(st, s, a); n++;
  }
}
console.log(`${probes} probes, ${peeks} peeks`);
process.exit(peeks ? 1 : 0);
