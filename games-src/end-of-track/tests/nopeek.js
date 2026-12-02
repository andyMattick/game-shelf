// node tests/nopeek.js [games]: bots never use hidden information. At thousands of decision points in all-bot games
// the bot's choice must not change when we scramble what its seat can't see: the other players' secret land (moved to
// other hexes, added, removed), their hidden finds, the town deck's order, the dice (rng and seed), the other bots'
// personalities, the others' skimming, the others' sealed auction bids, the others' committed routes and scouting, and
// the hidden features (quicksand, gold, washouts, easy grades) this seat has not found. Also checks that ET.view() hides them.
const ET = require('../engine.js');
const Bots = require('../bots.js');
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; if (fails < 10) console.log('FAIL ' + m); } };
let rs = 4242; const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clone = o => JSON.parse(JSON.stringify(o));
function scramble(st, seat) {
  const s = clone(st);
  s.rng = (s.rng * 7 + 99) | 0; s.seed = s.seed + 17; s.deck = shuffle(s.deck);
  for (const p of s.players) {
    if (p.id === seat) continue;
    s.land[p.id] = s.land[p.id].map(L => ({ hex: Math.floor(rnd() * ET.NH), paid: L.paid + 1 })); if (rnd() < 0.5) s.land[p.id].push({ hex: Math.floor(rnd() * ET.NH), paid: 3 });
    s.found[p.id] = rnd() < 0.5 ? [] : [Math.floor(rnd() * ET.MAP.sites.length)];
    if (p.persona) p.persona = ET.PERSONA_KEYS[Math.floor(rnd() * ET.PERSONA_KEYS.length)];
    p.scandal = Math.floor(rnd() * 4);
    // their committed route and where their scouts have looked
    if (rnd() < 0.7) { const h0 = Math.floor(rnd() * ET.NH); p.plan = { hexes: [h0].concat(ET.NBR[h0].slice(0, 1)), name: 'decoy', round: 1 }; } else p.plan = null;
    if (s.scouted) s.scouted[p.id] = Array.from({ length: Math.floor(rnd() * 30) }, () => Math.floor(rnd() * ET.NH));
  }
  // the land's secrets this seat has not found: move them, add some, take some away
  if (s.hidden) {
    const known = new Set((s.scouted[seat] || []).concat(s.pub || [])), h = {};
    const free = () => { for (;;) { const i = Math.floor(rnd() * ET.NH); if (!known.has(i)) return i; } };
    for (const k in s.hidden) if (known.has(+k)) h[k] = s.hidden[k]; else if (rnd() < 0.5) h[free()] = s.hidden[k];
    for (let n = 0; n < 6; n++) h[free()] = ET.HIDDEN_KINDS[Math.floor(rnd() * 4)];
    s.hidden = h;
  }
  if (s.auction) for (const k in s.auction.bids) if (+k !== seat) s.auction.bids[k] = { 0: 99 };
  return s;
}
const N = +process.argv[2] || 24;
for (let g = 0; g < N; g++) {
  const np = g % 3 === 0 ? 2 : 4;
  let st = ET.newGame({ seed: 7000 + g, players: Array.from({ length: np }, () => ({ bot: true })), gid: 'np' + g });
  let k = 0;
  while (st.phase === 'play' && k++ < 6000) {
    const a = ET.actor(st), act = Bots.botAction(st, a);
    if (k % 4 === 0 || st.turn.step === 'auction' || ['buyLand', 'sellLand', 'plan', 'scout', 'survey'].includes(act.t)) {
      for (let r = 0; r < 2; r++) { const s2 = scramble(st, a), act2 = Bots.botAction(s2, a); ok(JSON.stringify(act) === JSON.stringify(act2), `game ${g} v${st.v} ${st.players[a].short} ${st.turn.step}: ${JSON.stringify(act)} vs ${JSON.stringify(act2)}`); }
    }
    st = ET.apply(st, a, act);
  }
}
// the view itself
{
  let st = ET.newGame({ seed: 5, players: [{ bot: true }, { bot: true }, { bot: true }, { bot: true }], gid: 'v' });
  for (let k = 0; k < 600 && st.phase === 'play'; k++) { const a = ET.actor(st); st = ET.apply(st, a, Bots.botAction(st, a)); }
  st.land[0].push({ hex: 100, paid: 3 }); st.found[0].push(3); st.players[0].scandal = 2;
  const v = ET.view(st, 1);
  ok(v.land[0].length === 0 && v.found[0].length === 0, "a seat's view holds no one else's land or finds");
  ok(v.players[0].scandal === 0 && v.players[0].persona === null, "nor their skimming or personality");
  ok(v.rng === 0 && v.seed === 0 && v.deck.every(x => x === -1), 'nor the dice or the deck order');
  st.players[0].plan = { hexes: [100, 101], name: 'x', round: 1 }; st.scouted[0].push(500); const v2 = ET.view(st, 1), known1 = new Set(st.scouted[1].concat(st.pub));
  ok(v2.players[0].plan === null && v2.scouted[0].length === 0, "nor their committed route or where their scouts looked");
  ok(Object.keys(v2.hidden).every(k => known1.has(+k)) && Object.keys(st.hidden).some(k => !known1.has(+k)), "nor what the land hides that this seat has not found");
  ok(v.fxq.every(f => f.priv == null || f.priv === 1) && v.log.every(l => l.priv == null || l.priv === 1), 'private events and log lines stay private');
  const own = ET.view(st, 0); ok(own.land[0].length === st.land[0].length && own.players[0].scandalSeen === 2, 'each seat sees its own secrets');
}
console.log(`${checks - fails}/${checks} no-peek checks passed over ${N} games`);
process.exit(fails ? 1 : 0);
