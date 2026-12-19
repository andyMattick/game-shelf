const { API: COLONY_API, CN } = require('../tools/load.cjs')();
const API = COLONY_API.stack; // the stack slice on its own
const seed = +(process.argv[2] || 7), style = process.argv[3] || 'passive';
let st = API.newGame(seed);
while (!st.over) { const a = CN.botAction(st, st.player, style); st = API.apply(st, st.player, a); }
for (const f of st.feed.filter(f => f.big || f.kind === 'schism')) console.log(f.t, f.kind, f.text);
console.log(JSON.stringify(st.stats));
for (const id of CN.ORDER) { const c = st.civs[id]; console.log(id, c.doctrine, 'stage', c.stage, 'pop', c.pop, 'strain', c.strain, 'scar', c.scarcity, JSON.stringify(c.stressParts)); }
console.log('rel', JSON.stringify(st.rel));
console.log('rungs', JSON.stringify(st.angel.rung), 'tsp', st.angel.tsp.length, 'notables', st.notables.map(n => n.kind + '@' + n.civ).join(','));
