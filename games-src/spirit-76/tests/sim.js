// node tests/sim.js [games] [offset] — all-bot battles across every scenario and full campaigns: rules hold, battles end, both sides win.
const SV = require('../engine.js');
const N = +process.argv[2] || 200, OFF = +process.argv[3] || 0;
let err = 0, rounds = [], ends = {}; const per = {};
const fail = (m, st) => { err++; if (err < 8) console.error('FAIL', m, st && st.battle, 'round', st && st.round); };
function play(st) {
  let guard = 0;
  while (st.phase === 'play' && guard++ < 3000) {
    const side = st.turn, a = SV.botAction(st, side);
    const e = SV.check(st, side, a); if (e) { fail('bot illegal: ' + e + ' ' + JSON.stringify(a), st); break; }
    st = SV.apply(st, side, a);
    const seen = new Set();
    for (const u of st.units) if (u.alive) { if (seen.has(u.at)) fail('two units on one hex', st); seen.add(u.at); if (SV.TER[st.map[u.at]].no) fail('unit in a river', st); if (u.str < 1 || u.str > u.max) fail('bad strength', st); }
    if (st.orders < 0) fail('negative orders', st);
  }
  if (st.phase !== 'over') fail('did not end', st);
  return st;
}
const P = (i) => [{ name: 'Pat', bot: true, persona: SV.PERSONA_KEYS[i % 4] }, { name: 'Brit', bot: true, persona: SV.PERSONA_KEYS[(i + 1) % 4] }];
for (let g = OFF; g < OFF + N; g++) {
  const b = g % SV.SCENARIOS.length;
  let st;
  try { st = play(SV.newGame({ seed: g * 131 + 7, battle: b, players: P(g) })); } catch (e) { fail('throw ' + e.message + e.stack.split('\n')[1], st); continue; }
  const k = SV.SCENARIOS[b].id; per[k] = per[k] || [0, 0, 0]; per[k][st.winner == null ? 2 : st.winner]++;
  rounds.push(st.round); const why = /Night/.test(st.reason) ? 'time' : /victory/.test(st.reason) ? 'vp' : 'other'; ends[why] = (ends[why] || 0) + 1;
}
// a few whole campaigns with rewards
let camps = [0, 0, 0];
for (let c = 0; c < Math.max(3, Math.floor(N / 40)); c++) {
  let camp = SV.newCampaign();
  while (!camp.over) { const st = play(SV.newGame({ seed: c * 9973 + camp.i, battle: camp.i, players: P(c), campaign: camp })); camp = SV.afterBattle(camp, st, SV.REWARD_KEYS[(c + camp.i) % 6]); }
  const w = SV.campaignWinner(camp); camps[w == null ? 2 : w]++;
}
rounds.sort((a, b) => a - b);
console.log(`${N} battles | rounds median ${rounds[rounds.length >> 1]} | ends ${JSON.stringify(ends)} | wins [Patriots, British, draw] by battle ${JSON.stringify(per)} | campaigns ${JSON.stringify(camps)} | errors ${err}`);
process.exit(err ? 1 : 0);
