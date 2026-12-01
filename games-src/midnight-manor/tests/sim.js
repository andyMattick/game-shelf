// Plays many all-bot games and checks the rules never break.
// node tests/sim.js [games]
const MM = require('../engine.js');
const GAMES = +process.argv[2] || 2000;
let wins = 0, midnight = 0, totalRounds = 0, errors = 0, maxRooms = 0, totalActs = 0;
const fail = (msg, st) => { errors++; if (errors < 5) console.error('FAIL', msg, st && st.seed); };

// content checks
const counts = {};
for (const t of MM.TILES) for (const o of t.objects) counts[o] = (counts[o] || 0) + 1;
for (const o of Object.keys(MM.OBJECTS)) if ((counts[o] || 0) < 2) fail('object in fewer than 2 rooms: ' + o);

for (let g = 0; g < GAMES; g++) {
  const n = 2 + (g % 3);
  let st = MM.newGame({ seed: g * 7 + 1, players: Array.from({ length: n }, (_, i) => ({ bot: true, pet: ['dog', 'cat', 'bunny', 'fox'][i] })) });
  let steps = 0;
  while (st.phase === 'play' && steps < 20000) {
    const pid = st.turn;
    const act = MM.botAction(st, pid);
    if (!act) { fail('no action', st); break; }
    if (act.target != null && act.t !== 'resolve' && st.players[act.target].room !== st.players[pid].room) fail('card used on an explorer in another room', st);
    try { st = MM.apply(st, pid, act); } catch (e) { fail('illegal bot action ' + JSON.stringify(act) + ' ' + e.message, st); break; }
    steps++;
    // invariants
    const carried = st.chests.filter(c => c.state === 'carried');
    for (const c of carried) if (st.players.filter(p => p.carrying === c.id).length !== 1) fail('chest carrier mismatch', st);
    for (const p of st.players) if (p.carrying != null && st.chests[p.carrying].state !== 'carried') fail('carrying non-carried', st);
    const pos = new Set(st.rooms.map(r => r.x + ',' + r.y + ',' + r.f));
    if (pos.size !== st.rooms.length) fail('two rooms in one cell', st);
    for (const r of st.rooms) for (const s of MM.SIDES) { const d = r.doors[s]; if (typeof d === 'number' && st.rooms[d].doors[MM.OPP[s]] !== r.id) fail('one-way door', st); }
    const keysOut = st.players.flatMap(p => p.clues).filter(c => c.startsWith('key')).length + st.clueDeck.filter(c => c.startsWith('key')).length + st.clueDiscard.filter(c => c.startsWith('key')).length + st.chests.filter(c => c.key != null).length;
    if (keysOut !== 10) fail('keys lost/duplicated: ' + keysOut, st);
  }
  totalActs += steps;
  if (st.phase === 'play') fail('runaway game', st);
  if (st.winner != null) wins++; else midnight++;
  totalRounds += st.round; maxRooms = Math.max(maxRooms, st.rooms.length);
}
console.log(`${GAMES} games: ${wins} won, ${midnight} hit midnight, avg rounds ${(totalRounds / GAMES).toFixed(1)}, avg actions ${(totalActs / GAMES).toFixed(0)}, max rooms ${maxRooms}, errors ${errors}`);
process.exit(errors ? 1 : 0);
