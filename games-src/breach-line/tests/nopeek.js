// node tests/nopeek.js: bots never use hidden information. At thousands of decision points in all-bot games, the bot's
// choice must not change when we scramble what its side can't see:
//  - the Hive bot: the defenders' hands, the defender deck's order, the Hive deck's order, the RNG;
//  - a defender bot: the Hive's hand (swapped with unseen deck cards), the Hive deck's order, the Hive's secret raid
//    defence, its evolution offer, the RNG.
// Also: BL.view() itself hides those things from the other side.
const BL = require('../engine.js');
const Bots = require('../bots.js');
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; if (fails < 10) console.log('FAIL ' + m); } };
let rs = 12345; const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clone = o => JSON.parse(JSON.stringify(o));
function scramble(st, seat) {
  const s = clone(st), side = s.players[seat].side;
  s.rng = (s.rng * 7 + 99) | 0;
  s.deck = shuffle(s.deck);
  s.hive.deck = shuffle(s.hive.deck);
  if (side === 'hive') {
    // swap every defender card in hand with some card from the deck or discard pile
    const pool = s.deck.concat(s.discard);
    for (const k in s.hands) s.hands[k] = s.hands[k].map(id => { if (!pool.length) return id; const j = Math.floor(rnd() * pool.length); const o = pool[j]; pool[j] = id; return o; });
    if (s.offer) s.offer = Object.assign({}, s.offer);
  } else {
    // swap the Hive's hand with unseen deck cards
    s.hive.hand = s.hive.hand.map(id => { if (!s.hive.deck.length) return id; const j = Math.floor(rnd() * s.hive.deck.length); const o = s.hive.deck[j]; s.hive.deck[j] = id; return o; });
    if (s.raid && s.raid.def) s.raid.def = ['claw', 'brood', 'harden', 'seal'][Math.floor(rnd() * 4)];
    if (s.hive.offer) s.hive.offer = shuffle(BL.EVO_KEYS.slice()).slice(0, 3);
  }
  return s;
}
const N = +process.argv[2] || 60;
for (let g = 0; g < N; g++) {
  const nd = 1 + (g % 4);
  let st = BL.newGame({ seed: 9000 + g, players: Array.from({ length: nd }, () => ({ side: 'def', bot: true })).concat([{ side: 'hive', bot: true }]) });
  let k = 0;
  while (st.phase === 'play' && k++ < 6000) {
    const a = BL.actor(st), act = Bots.botAction(st, a);
    if (k % 3 === 0 || st.turn.step === 'raid' || st.turn.step === 'raidGo' || st.turn.step === 'raidHive') {
      for (let r = 0; r < 2; r++) {
        const s2 = scramble(st, a), act2 = Bots.botAction(s2, a);
        ok(JSON.stringify(act) === JSON.stringify(act2), `game ${g} v${st.v} ${st.players[a].side} ${st.turn.step}: ${JSON.stringify(act)} vs ${JSON.stringify(act2)}`);
      }
    }
    st = BL.apply(st, a, act);
  }
}
// the view itself
{
  let st = BL.newGame({ seed: 3, players: [{ side: 'def' }, { side: 'hive' }] });
  st = BL.apply(st, 0, { t: 'end' });
  const vd = BL.view(st, 0), vh = BL.view(st, 1);
  ok(vd.hive.hand.every(x => x === -1) && vd.hive.deck.every(x => x === -1), 'a defender sees only how many cards the Hive holds');
  ok(st.hive.hand.every(id => vd.hc[id].k === 'hidden') && st.hive.deck.every(id => vd.hc[id].k === 'hidden'), 'a defender can\'t read the Hive\'s cards from the card table');
  ok(vh.hands[0].every(x => x === -1) && vh.deck.every(x => x === -1), 'the Hive sees only how many cards each defender holds');
  ok(st.hive.hand.every(id => vh.hc[id].k !== 'hidden') && st.hive.deck.every(id => vh.hc[id].k === 'hidden'), 'the Hive sees its own hand, not its deck order');
  ok(vd.rng === 0 && vh.rng === 0 && vd.seed === 0, 'nobody sees the RNG');
}
console.log(`${checks - fails}/${checks} no-peek checks passed over ${N} games`);
process.exit(fails ? 1 : 0);
