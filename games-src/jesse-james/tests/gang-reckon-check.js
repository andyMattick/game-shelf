// Gang v Gang: the posse's reckoning always holds every free rider (and Jesse when known). node tests/gang-reckon-check.js <game dir>
const JG = require((process.argv[2] || require('path').join(__dirname, '..')) + '/gang.js'); let checks = 0, miss = 0, jmiss = 0;
for (let g = 0; g < 120; g++) {
  let st = JG.newGame({ players: [{ name: 'G', bot: true, side: 'j' }, { name: 'L', bot: true, side: 'l' }], seed: 500 + g, secretSeed: 900 + g }); let k = 0;
  while (st.phase === 'play' && k++ < 5000) {
    if (st.turn > 0) { const pub = JG.strip(st), P = JG.possible(pub), sec = st.secret;
      for (const r of JG.freeRiders(st, sec)) { checks++; if (!P.gang.has(sec.pos[r])) { miss++; if (miss < 5) console.log('miss rider', g, st.slot, r, sec.pos[r]); } }
      if (P.jesseKnown && JG.onMap(st, sec, 0) && P.jesse.size && !P.jesse.has(sec.pos[0])) { jmiss++; if (jmiss < 5) console.log('miss jesse', g, st.slot); } }
    const a = JG.botAction(st, st.turn); st = JG.apply(st, st.turn, a);
  }
}
console.log({ checks, miss, jmiss });
