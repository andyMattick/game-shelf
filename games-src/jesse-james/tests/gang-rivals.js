// node tests/gang-rivals.js [games]: Gang v Gang with rival gangs (Andy, Dec 14, #18), all bots, 2 gangs x 2 posse.
// Checks: every action legal; each gang's bot sees only its own riders (its order doesn't change when the rival's secret
// is moved around); the masked view never holds a rival rider's stop, loot, ticket or tickets; show-yourself rounds take
// turns (1st: Jesse's gang, 2nd: the Youngers...); the richer gang wins when the law doesn't; seals verify.
'use strict';
const JG = require('../gang.js'), JJ = require('../engine.js'), GH = require('../gang-help.js');
const N = +process.argv[2] || 120;
let err = 0, screenChecks = 0, peekChecks = 0, maskChecks = 0, revChecks = 0; const fail = (m, st) => { err++; if (err < 12) console.log('FAIL', m, st && st.gid, st && st.slot); };
const res = { n: 0, law: 0, top: [0, 0, 0], money: [0, 0] };
for (let g = 0; g < N; g++) {
  const players = [{ name: 'G1', bot: true, side: 'j' }, { name: 'G2', bot: true, side: 'j' }, { name: 'L1', bot: true, side: 'l' }, { name: 'L2', bot: true, side: 'l' }];
  let st = JG.newGame({ players, short: g % 5 === 4, seed: 9100 + g, secretSeed: 31 + g, opts: { rivals: true } });
  let k = 0;
  while (st.phase === 'play' && k++ < 6000) {
    const pi = st.turn, a = JG.botAction(st, pi), e = JG.check(st, pi, a); if (e) { fail('illegal: ' + e, st); break; }
    if (pi === 0 && k % 3 === 0) { // no peeking at the rival: shuffle the rival's riders around and ask again
      const r0 = JG.nextRider(st), mine = JG.RIVALS[JG.rivalOf(r0)].riders, other = [0, 1, 2, 3, 4, 5].filter(r => !mine.includes(r));
      const st2 = JJ.clone(st); for (const r of other) if (JG.onMap(st2, st2.secret, r)) { st2.secret.pos[r] = 1 + ((st2.secret.pos[r] * 37 + r * 11) % 200); st2.secret.carry[r] += 2; st2.secret.dest[r] = st2.secret.dest[r] ? null : 'mexico'; }
      peekChecks++; if (JSON.stringify(JG.botAction(st2, 0)) !== JSON.stringify(a)) fail('a rival bot peeked', st);
      // what a gang's screen shows (reports, game log, the 💡 advice, its rides, the Recognized card) never changes with the rival's secret
      const scr = s0 => { const v = GH.view(JG.maskFor(s0, mine), 'j'), who = mine.filter(r => JG.onMap(s0, s0.secret, r) && s0.secret.pos[r] === s0.secret.pos[r0]); return JSON.stringify([GH.newsItems(v), GH.gameLog(v), who.length ? GH.rideOptions(v, who, {}) : null, who.length ? GH.wantedCard(v, who) : null, [0, 1, 2, 3, 4, 5].map(r => GH.riderStatus(v, r).text)]); };
      if (JG.onMap(st, st.secret, r0)) { screenChecks++; if (scr(st) !== scr(st2)) fail('a gang\'s screen changed with the rival\'s secret', st); }
      const M = JG.maskFor(st, mine); maskChecks++;
      for (const r of other) if (!M.secret.away[r] || M.secret.carry[r] || M.secret.dest[r] || (JG.onMap(st, st.secret, r) && M.secret.pos[r] === st.secret.pos[r] && !mine.some(q => st.secret.pos[q] === st.secret.pos[r]))) fail('the mask shows a rival rider', st);
      if (M.secret.stashLog.some(x => !mine.includes(x.who[0]))) fail('the mask shows the rival stash', st);
    }
    const before = st.log.length; st = JG.apply(st, pi, a);
    if (st.log.length > before) { const L = st.log[st.log.length - 1], ri = st.opts.reveal.indexOf(L.slot);
      if (ri >= 0 && L.shown.length) { revChecks++; const P = st.secret.path[st.secret.path.length - 1].pos; const turnG = ri % 2; const back = new Set([...(L.released || []).map(x => x.r), ...(L.brk || []).flatMap(b => b.freed)]); const fromTurn = [0, 1, 2, 3, 4, 5].filter(r => JG.rivalOf(r) === turnG && r !== 0 && r !== 3 && JG.onMap(st, st.secret, r) && !back.has(r)); // riders let out after the draw weren't in it
        if (fromTurn.length && !L.shown.every(s0 => fromTurn.some(r => P[r] === s0))) fail('a show-yourself round showed the wrong gang', st); } }
  }
  if (st.phase !== 'over') { fail('did not end', st); continue; }
  const v = JG.verify(st); if (!v.ok) fail('verify: ' + v.why, st);
  const R = st.result; res.n++;
  if (st.winner === 'posse') res.law++; else { if (!R.rivals) fail('no rival result', st); else { res.top[R.rivals.top < 0 ? 2 : R.rivals.top]++; const m = R.rivals.money; if (R.rivals.top >= 0 && m[R.rivals.top] < m[1 - R.rivals.top]) fail('the poorer gang won', st); } }
  if (R.rivals) { res.money[0] += R.rivals.money[0]; res.money[1] += R.rivals.money[1]; }
}
console.log(`rival gangs: ${res.n} games: law wins ${Math.round(100 * res.law / res.n)}%; when the gangs win: Jesse's gang ${res.top[0]}, the Youngers ${res.top[1]}, dead heats ${res.top[2]}; money a game: ${(res.money[0] / res.n).toFixed(1)} v ${(res.money[1] / res.n).toFixed(1)}`);
console.log(`rule errors ${err}; peek checks ${peekChecks}; screen checks ${screenChecks}; mask checks ${maskChecks}; show-yourself checks ${revChecks}`);
process.exit(err ? 1 : 0);
