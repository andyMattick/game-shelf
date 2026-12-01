// node tests/sim.js [games] [offset] — all-bot battles in every mode: rules hold, battles end, and bots never peek.
const IV = require('../engine.js');
const N = +process.argv[2] || 400, OFF = +process.argv[3] || 0;
let err = 0, peeks = 0, peekChecks = 0, plies = [], ends = {}, wins = {}, modes = {};
const fail = (m, st) => { err++; if (err < 8) console.error('FAIL', m, 'game', st && st.gid, 'ply', st && st.ply); };
function shuffleHidden(st, pid, seed) {
  // swap the ranks of enemy pieces the bot hasn't seen: a peeking bot would play differently
  const s = JSON.parse(JSON.stringify(st)); let x = seed;
  const rnd = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (const owner of s.players.map(p => p.id)) {
    if (IV.allied(s, owner, pid)) continue;
    const hid = s.pieces.filter(p => p.alive && p.o === owner && !IV.knows(s, pid, p) && !p.moved);
    const rs = hid.map(p => p.r); for (let i = rs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rs[i], rs[j]] = [rs[j], rs[i]]; } hid.forEach((p, i) => (p.r = rs[i]));
    const mv = s.pieces.filter(p => p.alive && p.o === owner && !IV.knows(s, pid, p) && p.moved);
    const ms = mv.map(p => p.r); for (let i = ms.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ms[i], ms[j]] = [ms[j], ms[i]]; } mv.forEach((p, i) => (p.r = ms[i]));
  }
  return s;
}
for (let g = OFF; g < OFF + N; g++) {
  const four = g % 3 === 2, n = four ? 4 : 2;
  const options = { quick: g % 7 === 3, movingBombs: g % 4 === 1, powers: g % 5 >= 3, teams: four && g % 2 === 0, fade: g % 6 >= 4 };
  const key = `${n}p${options.teams ? ' teams' : ''}${options.quick ? ' quick' : ''}${options.movingBombs ? ' crawl' : ''}${options.powers ? ' powers' : ''}${options.fade ? ' fade' : ''}`;
  modes[key] = (modes[key] || 0) + 1;
  let st = IV.newGame({ seed: g * 7919 + 1, players: Array.from({ length: n }, (_, i) => ({ name: 'B' + i, bot: true, persona: IV.PERSONA_KEYS[(g + i) % 4] })), options });
  try {
    for (let pid = 0; pid < n; pid++) st = IV.apply(st, pid, IV.botAction(st, pid));
    if (st.phase !== 'play') fail('did not start', st);
    let guard = 0;
    while (st.phase === 'play' && guard++ < 4000) {
      const pid = st.turn, a = IV.botAction(st, pid);
      if (!a) { fail('no action', st); break; }
      if (st.ply % 37 === 5) { peekChecks++; const b = IV.botAction(shuffleHidden(st, pid, st.ply + g), pid); if (JSON.stringify(a) !== JSON.stringify(b)) { peeks++; fail('bot peeked at hidden ranks', st); } }
      const e = IV.check(st, pid, a); if (e) { fail('bot illegal: ' + e + ' ' + JSON.stringify(a), st); break; }
      st = IV.apply(st, pid, a);
      // invariants
      st.board.forEach((id, i) => { if (id >= 0 && (!st.pieces[id].alive || st.pieces[id].pos !== i)) fail('board/piece mismatch', st); });
      for (const p of st.pieces) if (p.alive && st.board[p.pos] !== p.id) fail('piece off board', st);
      for (const p of st.pieces) if (p.alive && st.players[p.o].out) fail('piece of an out player', st);
      if (st.phase === 'play' && st.players[st.turn].out) fail('turn of an out player', st);
    }
    if (st.phase !== 'over') fail('did not end', st);
  } catch (e) { fail('throw ' + e.message, st); }
  plies.push(st.ply);
  const why = /flag/.test(st.reason) ? 'flag' : /move/.test(st.reason) && !/Time/.test(st.reason) ? 'stuck' : /Time/.test(st.reason) ? 'time' : 'other';
  ends[why] = (ends[why] || 0) + 1;
  for (const w of st.winners) { const k = st.players[w].persona; wins[k] = (wins[k] || 0) + 1 / st.winners.length; }
}
plies.sort((a, b) => a - b);
console.log(`${N} games | modes ${JSON.stringify(modes)} | plies median ${plies[plies.length >> 1]} p90 ${plies[Math.floor(plies.length * 0.9)]} | ends ${JSON.stringify(ends)} | wins by persona ${JSON.stringify(Object.fromEntries(Object.entries(wins).map(([k, v]) => [k, Math.round(v)])))} | peek checks ${peekChecks}, peeks ${peeks} | errors ${err}`);
process.exit(err ? 1 : 0);
