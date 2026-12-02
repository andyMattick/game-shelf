// node tests/nopeek.js [games]: bots never peek. Hidden in this game: the other bots' secret personalities, the dice
// seed (the future rolls) and envoys between two other Caesars. For states across real bot games, the acting bot's
// move must not change when those hidden parts are shuffled (its own personality is its own to know).
// Also: the 💡 advice and the intents (help.js) read only LRHelp.view, which hides the same things.
const LR = require('../engine.js'), H = require('../help.js');
const GAMES = +(process.argv[2] || 40);
let same = 0, diff = 0; const bad = [];
const ks = LR.PERSONA_KEYS;
for (let g = 0; g < GAMES; g++) {
  const n = 3 + (g % 4);
  let st = LR.newGame({ players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, bot: true })), options: { years: g % 2 ? 2 : 0, weather: g % 3 !== 0 }, seed: 500 + g * 13 });
  let k = 0;
  while (st.phase === 'play' && k++ < 1500) {
    const a = st.turn, act = LR.botAction(st, a);
    if (k % 2 === 0) {
      const s2 = JSON.parse(JSON.stringify(st));
      s2.players.forEach((p, i) => { if (p.id !== a) p.persona = ks[(ks.indexOf(p.persona) + 1 + i) % ks.length]; });
      s2.seed = (s2.seed * 31 + 7) | 0;
      const o = s2.players.filter(p => p.id !== a).map(p => p.id); if (o.length >= 2) s2.offers = s2.offers.concat([{ from: o[0], to: o[1], years: 2, round: s2.round }]);
      const act2 = LR.botAction(s2, a);
      if (JSON.stringify(act) === JSON.stringify(act2)) same++; else { diff++; if (bad.length < 3) bad.push(`game ${g} round ${st.round} ${st.step}: ${JSON.stringify(act)} vs ${JSON.stringify(act2)}`); }
    }
    st = LR.apply(st, a, act);
  }
}
const okBots = diff === 0 && same > 2000;
console.log(`${okBots ? 'ok  ' : 'FAIL'} bots never peek: ${same} decisions, ${diff} changed by another bot's secret personality, the dice or others' envoys${bad.length ? ': ' + bad.join(' / ') : ''}`);
// the view hides exactly those things
const st = LR.newGame({ players: [{ name: 'Me' }, { name: 'B1', bot: true }, { name: 'B2', bot: true }], seed: 9 });
st.offers.push({ from: 1, to: 2, years: 1, round: 1 });
const v = H.view(st, 0), okView = v.players.every(p => p.persona == null) && v.seed === 0 && v.offers.length === 0;
console.log(`${okView ? 'ok  ' : 'FAIL'} LRHelp.view hides the personalities, the dice and others' envoys`);
process.exit(okBots && okView ? 0 : 1);
