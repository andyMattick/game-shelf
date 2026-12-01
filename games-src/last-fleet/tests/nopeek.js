// node tests/nopeek.js [games]: bots never use hidden information. At every bot decision in all-bot games, we scramble
// what that seat can't see (the deck order and the surge schedule, the dice, rivals' cargo, other bots'
// personalities, who the traitor is, other players' scouting, and the bugs, hive mothers and richness of every world
// the seat hasn't scouted) and the bot's move must not change. Also checks that LF.view hides those things.
const LF = require('../engine.js');
const Bots = require('../bots.js');
const G = +(process.argv[2] || 24);
let fails = 0, checks = 0; const ok = (c, m) => { checks++; if (!c) { fails++; if (fails < 10) console.log('FAIL ' + m); } };
let rs = 4242; const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
const clone = o => JSON.parse(JSON.stringify(o));
function scramble(st, seat) {
  const s = clone(st), known = new Set(st.players[seat].known);
  s.rng = (s.rng * 7 + 99) | 0; s.seed += 17;
  for (let i = s.deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [s.deck[i], s.deck[j]] = [s.deck[j], s.deck[i]]; }
  s.surgeAt = s.surgeAt.map(x => x + Math.floor(rnd() * 5));
  for (const p of s.players) { if (p.id === seat) continue; if (p.persona) p.persona = LF.PERSONA_KEYS[Math.floor(rnd() * LF.PERSONA_KEYS.length)]; p.traitor = rnd() < 0.3; p.known = p.known.filter(() => rnd() < 0.5); }
  for (const x of s.stations) if (x.pid !== seat) x.cargo = Math.floor(rnd() * 20);
  for (const pl of s.map.planets) { if (!LF.isGround(pl) || known.has(pl.id)) continue; const q = s.pl[pl.id]; pl.rich = 1 + Math.floor(rnd() * 3); if (q.holder !== seat) { q.bugs = Math.floor(rnd() * 12); q.hive = rnd() < 0.2 ? 10 : 0; } }
  return s;
}
const strip = a => JSON.stringify(a);
for (let g = 0; g < G; g++) {
  const n = 2 + (g % 4), len = ['short', 'standard', 'long'][g % 3];
  let st = LF.newGame({ players: Array.from({ length: n }, (_, i) => ({ name: 'B' + i, bot: true })), len, seed: 900 + g * 13, traitor: g % 2 === 1 });
  let k = 0;
  while (st.phase === 'play' && k < 40000) {
    const a = LF.actor(st), act = Bots.botAction(st, a);
    if (k % 3 === 0) {
      const v = LF.view(st, a);
      ok(v.deck.every(x => x === null) && v.surgeAt.length === 0 && v.rng === 0, 'the view hides the deck and the dice');
      ok(v.stations.every(x => x.pid === a || x.cargo === null), "the view hides rivals' cargo");
      ok(v.players.every(p => p.id === a || (p.persona === null && p.traitor === null)), 'the view hides personalities and the traitor');
      const alt = Bots.botAction(scramble(st, a), a);
      ok(strip(alt) === strip(act), `game ${g} action ${k}: the bot's move changed when hidden things changed (${strip(act)} vs ${strip(alt)})`);
    }
    st = LF.apply(st, a, act, { mut: true }); k++;
  }
}
console.log(`${checks - fails}/${checks} checks passed over ${G} games`); process.exit(fails ? 1 : 0);
