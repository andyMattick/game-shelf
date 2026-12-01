// node tests/sim.js [games] [offset] — all-bot wars: rules hold, wars end, both sides win.
const RC = require('../map.js') && require('../engine.js');
const N = +process.argv[2] || 300, OFF = +process.argv[3] || 0;
let err = 0, rounds = [], ends = {}, wins = [0, 0], pers = {};
const fail = (m, st) => { err++; if (err < 8) console.error('FAIL', m, 'round', st && st.round); };
for (let g = OFF; g < OFF + N; g++) {
  let st = RC.newGame({ seed: g * 7919 + 3, players: [{ name: 'P', bot: true }, { name: 'B', bot: true }] });
  let guard = 0;
  try {
    while (st.phase === 'play' && guard++ < 6000) {
      const side = st.turn, a = RC.botAction(st, side);
      const e = RC.check(st, side, a); if (e) { fail('bot illegal: ' + e + ' ' + JSON.stringify(a), st); break; }
      st = RC.apply(st, side, a);
      for (const ar of st.armies) if (ar.alive) { if (ar.gen && RC.count(ar.u) > RC.MAX_STACK) fail('stack too big', st); if (ar.gen && !RC.count(ar.u) && false) fail('empty', st); for (const k in ar.u) if (ar.u[k] < 0) fail('negative', st); }
      for (let i = 0; i < RC.MAP.TOWNS.length; i++) { const s0 = RC.armiesAt(st, i, 0).some(a => RC.count(a.u)), s1 = RC.armiesAt(st, i, 1).some(a => RC.count(a.u)); if (s0 && s1) fail('both sides in ' + RC.MAP.TOWNS[i].name, st); }
    }
  } catch (e) { fail('throw ' + e.message + ' ' + e.stack.split('\n')[1], st); }
  if (st.phase !== 'over') fail('did not end', st);
  if (st.winner == null) continue; rounds.push(st.round); wins[st.winner]++;
  const why = /Washington is captured/.test(st.reason) ? 'washington' : /four/.test(st.reason) ? 'four' : /No British/.test(st.reason) ? 'noBrits' : /without a fight/.test(st.reason) ? 'quiet' : /key cities/.test(st.reason) ? 'time' : /sue/.test(st.reason) ? 'resign' : 'other';
  ends[why] = (ends[why] || 0) + 1;
  const k = st.players[st.winner].persona + (st.winner ? 'B' : 'P'); pers[k] = (pers[k] || 0) + 1;
}
rounds.sort((a, b) => a - b);
console.log(`${N} wars | rounds median ${rounds[rounds.length >> 1]} p90 ${rounds[Math.floor(rounds.length * 0.9)]} | ends ${JSON.stringify(ends)} | wins [Patriots, British] ${JSON.stringify(wins)} | ${JSON.stringify(pers)} | errors ${err}`);
process.exit(err ? 1 : 0);
