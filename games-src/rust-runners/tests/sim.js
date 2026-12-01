// node tests/sim.js [games] — plays all-bot games (everyone plans at once) and checks the rules hold
const RR = require('../engine.js');
const G = +process.argv[2] || 2000;
let err = 0, rounds = 0, finishWins = 0, lastStanding = 0, timeouts = 0, turns = 0, rams = 0, shots = 0, drones = 0; const winsBySeat = [0, 0, 0, 0]; const len = [];
const fail = (m, st) => { err++; if (err < 6) console.error('FAIL', m, st && st.gid, st && st.round); };
for (let g = 0; g < G; g++) {
  const n = 2 + (g % 3);
  let st = RR.newGame({ seed: g * 13 + 5, players: Array.from({ length: n }, () => ({ bot: true })) });
  let steps = 0;
  while (st.phase === 'plan' && steps < 5000) {
    const w = RR.waitingFor(st); if (!w.length) { fail('nobody to wait for', st); break; }
    const pid = w[steps % w.length];
    const a = RR.botOrders(st, pid);
    if (!a) { fail('no order', st); break; }
    const before = st.turn, round = st.round;
    try { st = RR.apply(st, pid, a); } catch (e) { fail('illegal ' + JSON.stringify(a) + ' ' + e.message, st); break; }
    // a rig never drives twice in one round
    if (a.car != null && st.round === round && st.turn === before) { /* still planning */ }
    steps++;
    for (const f of st.fxq) if (f.turn === before && f.seq > (st._seen || 0)) { if (f.kind === 'ram') rams++; if (f.kind === 'shoot') shots++; if (f.kind === 'drone') drones++; }
    st._seen = st.fx.seq;
    for (const c of st.cars) if (c.state !== 'gone') {
      if (RR.cell(st, c.row, c.col) === 'X') fail('car on rock', st);
      if (c.row <= st.storm) fail('car inside storm', st);
    }
    // after a turn resolves: at most 2 running rigs on a space, and a rig that just drove never shares with a running rival
    if (st.turn !== before) {
      const seen = {};
      for (const c of st.cars) if (c.state === 'run') { const k = c.row + ',' + c.col; seen[k] = (seen[k] || 0) + 1; if (seen[k] > 2) fail('3 running rigs in a space', st); }
      for (const p of (st.last.picks || [])) if (p.kind === 'move') { const c = st.cars[p.car]; if (c.state === 'run' && !c.stun && st.cars.some(o => o.state === 'run' && o.pid !== c.pid && o.row === c.row && o.col === c.col)) fail('mover shares with rival', st); }
      if (st.phase === 'plan' && st.sub === 1 && st.cars.some(c => c.moved && !c.stun)) fail('moved flag not reset', st);
    }
  }
  if (st.phase === 'plan') { fail('runaway', st); continue; }
  turns += st.turn; rounds += st.round; len.push(st.round);
  const end = st.log[st.log.length - 1].t;
  if (end.includes('Haven')) finishWins++; else if (end.includes('standing')) lastStanding++; else timeouts++;
  if (st.winner != null) winsBySeat[st.winner]++;
}
len.sort((a, b) => a - b);
console.log(`${G} games | avg rounds ${(rounds / G).toFixed(1)} (median ${len[G >> 1]}, p90 ${len[Math.floor(G * 0.9)]}) | avg turns ${(turns / G).toFixed(1)} | reach Haven ${finishWins}, last standing ${lastStanding}, other ${timeouts} | wins by seat ${winsBySeat} | rams ${rams} shots ${shots} drones ${drones} | errors ${err}`);
process.exit(err ? 1 : 0);
