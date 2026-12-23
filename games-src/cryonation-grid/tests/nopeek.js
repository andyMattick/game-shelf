// Bots never peek: at many states of all-bot games, change what the deciding seat cannot know (rivals' hidden
// loyalties and traits, the AI's secret, rivals' secret goals and sides (Volcano update; was the truth deck), another seat's private order, the dice still to come, and in the draft
// other leaders' hands and unrevealed plays) and check its bot picks the same move. node tests/nopeek.js [games=40]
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
  // rivals' secret goals (unless this seat tapped the line on them) and the side each picked
  for (const o of Object.keys(s2.P)) if (o !== seat) {
    const P = s2.P[o];
    if ((s2.P[seat].peek || []).indexOf(o) < 0) P.goal = D.GOALS[(D.GOALS.indexOf(P.goal) + k) % D.GOALS.length];
    if (P.side) P.side = P.side === 'ai' ? 'planet' : 'ai';
  }
  if (s2.order && s2.order.admin !== seat) s2.order.id = ['core', 'divert', 'fudge'][k % 3];
  // the draft: other leaders' hands and their unrevealed plays (a card keeps its id; its place and colour change)
  if (s2.draft && D.LOCS) {
    const turn = c => { const l = D.LOCS[(D.LOCS.indexOf(c.loc) + k) % D.LOCS.length]; c.loc = l; c.job = D.locs[l].job; };
    for (const o of Object.keys(s2.draft.hands || {})) if (o !== seat) { s2.draft.hands[o].forEach(turn); s2.draft.hands[o].reverse(); }
    for (const o of Object.keys(s2.draft.pend || {})) if (o !== seat && s2.draft.pend[o]) turn(s2.draft.pend[o]);
  }
  s2.rng = (s2.rng ^ Math.imul(0x5bd1e995, k)) >>> 0; s2.seed = (s2.seed + k * 7919 * 3) >>> 0; // ×3 keeps the round's Hole vein ((round + seed) % 3), which everybody's odds on screen already use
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
