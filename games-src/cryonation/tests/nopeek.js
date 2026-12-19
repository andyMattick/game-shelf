// Bots never peek: the stand-in player must decide only from what the Midsole can see. At many states of many
// sessions, scramble what ANGEL withholds or the Midsole can't know (the Overbuild's target before it is named, the
// truth behind every withheld TSP record, which colonists are what, the Relic Hive's plan, the game's dice) and check
// the bot's move doesn't change.  node tests/nopeek.js
const { API: COLONY_API, CN } = require('../tools/load.cjs')();
const API = COLONY_API.stack; // the stack slice on its own
let n = 0, bad = 0;
function scramble(st, salt) {
  const s2 = JSON.parse(JSON.stringify(st));
  s2.rng = (s2.rng ^ (0x5bd1e995 + salt)) | 0;
  if (!s2.overbuild.revealed) { s2.overbuild.node = salt % 2 ? 'spire' : 'skyfoundry'; s2.overbuild.nodeCiv = salt % 2 ? 'crown' : 'midsole'; s2.overbuild.territory = salt % 2 ? 'chancel' : 'terraces'; }
  for (const r of s2.angel.tsp) if (!r.revealed) { r.withheld = 'scrambled ' + salt; r.outcome = null; }
  for (const x of s2.notables) if (!x.met && x.civ !== s2.player) x.kind = ['doublewrit', 'shock', 'sovereign'][(salt + x.id) % 3];
  s2.hive.at = (s2.hive.at + salt) % 90; s2.hive.fires = !s2.hive.fires;
  for (const id of CN.ORDER) if (s2.civs[id].coreworm && s2.civs[id].coreworm.by !== s2.player) s2.civs[id].coreworm = null;
  return s2;
}
for (let seed = 1; seed <= 40; seed++) {
  let st = API.newGame(seed * 3 + 2);
  while (!st.over) {
    const a = API.botAction(st, 'midsole');
    if (st.t % 3 === 0) for (const salt of [1, 2]) {
      const s2 = scramble(st, salt); n++;
      if (JSON.stringify(API.botAction(s2, 'midsole')) !== JSON.stringify(a)) { bad++; if (bad < 5) console.log('peek at seed', seed, 'cycle', st.t, JSON.stringify(a), 'vs', JSON.stringify(API.botAction(s2, 'midsole'))); }
    }
    st = API.apply(st, 'midsole', a);
  }
}
console.log(`no-peek: ${n} scrambled states, ${bad} changed the bot's move`);
process.exit(bad ? 1 : 0);
