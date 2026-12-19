// The Colony bots never peek: at every decision of many bot games, shuffle everything a seat can't see (the cryo,
// mission, building and planet deck orders, the next planet card, the danger hidden in the deep, what ANGEL is
// withholding, the dice state) and check the bot's choice doesn't change.  node tests/colony-nopeek.js [games=40]
const { API, CN } = require('../tools/load.cjs')();
const C = CN.colony, N = +(process.argv[2] || 40);
const J = x => JSON.stringify(x);
let checks = 0, diffs = 0;
function scramble(st, k) {
  const s = JSON.parse(J(st)), r = (i) => CN.hash01('scr', k, i);
  const sh = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r(i + a.length) * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } };
  sh(s.deck); sh(s.mdeck); sh(s.bdeck); sh(s.planet.deck);
  s.planet.next = s.planet.deck[0] || s.planet.next;
  for (const m of Object.values(s.missions)) m.hid = Math.floor(r(m.iid.length) * 9) - 4;
  for (const t of s.tsp) if (!t.revealed) { t.withheld = 'scrambled'; t.card = 'storm'; }
  s.rng = (s.rng ^ 0x9e3779b9) >>> 0; s.world.rng = (s.world.rng ^ 0x85ebca6b) >>> 0;
  return s;
}
for (let g = 1; g <= N; g++) {
  const st = C.newGame(g * 131 + 7, { noPlayer: true }); let n = 0;
  while (!st.over && n++ < 6000) {
    const w = API.actor(st), a = C.botAction(st, w);
    if (n % 3 === 0) { checks++; const b = C.botAction(scramble(st, n), w); if (J(a) !== J(b)) { diffs++; if (diffs < 5) console.log('  peek at', st.step.k, J(a), J(b)); } }
    C.applyInPlace(st, w, a);
  }
}
console.log(`${checks} decisions checked, ${diffs} changed when hidden information was shuffled`);
process.exit(diffs ? 1 : 0);
