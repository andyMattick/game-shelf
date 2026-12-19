// node tests/rival-split-sim.js [games]: rival gangs online (opts.split), all bots, without a browser.
// Each gang keeps its own secret: Jesse's gang's device holds only its riders, the Youngers' only theirs. The test plays
// the protocol the UI runs: each gang hides itself (Jesse's gang hands the safehouses over), rides its half of the round,
// Jesse's gang hands its part (and its witness reports) to the Youngers, who publish the round; after each lawman's
// move both gangs referee their own riders; at the end both secrets open and are merged.
// Checks: every action legal; neither gang's secret ever holds a rival rider (stop, loot, tickets, escape ticket); what
// passes between the gangs is only what becomes public (a round's part, witness reports, the safehouses); the public
// state never holds a secret; the posse's reckoning always holds every free rider; seals verify; balance printed.
'use strict';
const JG = require('../gang.js'), JJ = require('../engine.js');
const N = +process.argv[2] || 120, clone = o => JSON.parse(JSON.stringify(o));
let err = 0, checks = { act: 0, mask: 0, reckon: 0, pub: 0, hand: 0 }; const fail = (m, st) => { err++; if (err < 15) console.log('FAIL', m, st && st.gid, st && st.slot); };
const res = { n: 0, law: 0, top: [0, 0, 0], money: [0, 0], jobs: 0, caught: 0 };
const PUBBAD = /"secret"|"carry"|"stashLog"|"dest"|"gfx"|"outPart"|"inPart"|"outWit"|"inWit"/;
for (let g = 0; g < N; g++) {
  const players = [{ name: 'G1', bot: true, side: 'j' }, { name: 'G2', bot: true, side: 'j' }, { name: 'L', bot: true, side: 'l' }];
  let pub = JG.newGame({ players, short: g % 5 === 4, seed: 7100 + g, secretless: true, opts: { rivals: true, split: true } });
  const sec = [null, null]; let pend = null, wit = [];
  const F = k => Object.assign(clone(pub), { secret: clone(sec[k]) });
  // a state came back from gang k's device: keep its secret there, publish the rest, hand over what the other gang gets
  const take = (k, n) => {
    const s = n.secret; if (k === 0) { if (s.outPart) { pend = { slot: n.slot - (n.turn === 0 ? 0 : 1), part: s.outPart }; checks.hand++; if (JSON.stringify(s.outPart).match(/"carry"|"dest"|"pos"|"safe"|"stash"/)) fail('the part handed over holds more than the round', n); delete s.outPart; } if (s.outWit) { wit = wit.concat(s.outWit); delete s.outWit; } }
    sec[k] = s; pub = JG.strip(n); if (n.phase === 'judge' || n.phase === 'over') { sec[k] = s; return; } // the end: both secrets open
    checks.pub++; if (PUBBAD.test(JSON.stringify(pub).replace(/"reveal":\{.*$/, ''))) fail('a secret in the public state', pub);
    for (const kk of [0, 1]) if (sec[kk]) { checks.mask++; const other = JG.RIVALS[1 - kk].riders; for (const r of other) if (!sec[kk].away[r] || sec[kk].carry[r] || sec[kk].dest[r] || sec[kk].tk[r].s || sec[kk].tk[r].t) fail('gang ' + kk + '\'s secret holds a rival rider', pub); }
  };
  const ref = k => { const s = F(k); if (k === 1) { s.secret.inWit = wit; if (pend) s.secret.inPart = pend.part, s.secret.inPart = { slot: pend.slot, part: pend.part }; } const n = JG.referee(s); if (n) { if (k === 1 && n.secret.inPart == null && pend) pend = null; delete n.secret.inWit; take(k, n); return true; } return false; };
  // hiding: each gang on its own device
  { let n = JG.hideHalf(pub, 0, 1000 + g); take(0, n); const safe = sec[0].safe; n = JG.hideHalf(pub, 1, 2000 + g, safe); take(1, n); }
  let steps = 0;
  while (pub.phase !== 'over' && steps++ < 8000) {
    if (pub.phase === 'judge') { ref(0); if (pub.phase !== 'over') ref(1); continue; }
    if (pub.turn === 0) {
      const k = pub.half || 0; if (ref(k)) continue;
      const s = F(k); if (k === 1 && pend) s.secret.inPart = { slot: pend.slot, part: pend.part };
      const a = JG.botAction(s, 0), e = JG.check(s, 0, a); checks.act++; if (e) { fail('illegal gang order: ' + e, pub); break; }
      const n = JG.apply(s, 0, a); if (k === 1 && n.turn !== 0) pend = null; if (n.secret.inPart) delete n.secret.inPart; take(k, n); continue;
    }
    const pi = pub.turn, a = JG.botAction(pub, pi), e = JG.check(pub, pi, a); checks.act++; if (e) { fail('illegal lawman move: ' + e, pub); break; }
    pub = JG.apply(pub, pi, a);
    ref(0); ref(1); wit = wit.filter(w => w.slot >= pub.slot - 1);
    // the posse's reckoning holds every free rider
    if (pub.phase === 'play' && steps % 4 === 0) { const P = JG.possible(pub); for (const k of [0, 1]) for (const r of sec[k].mine) if (JG.onMap(pub, sec[k], r)) { checks.reckon++; if (!(P.gang.get(sec[k].pos[r]) > 0)) fail('the reckoning lost a rider', pub); } }
  }
  if (pub.phase !== 'over') { fail('did not end (' + pub.phase + ')', pub); continue; }
  const v = JG.verify(pub); if (!v.ok) fail('verify: ' + v.why, pub);
  const R = pub.result; res.n++; res.jobs += pub.jobs.filter(j => j.robbed).length; res.caught += pub.captures.length;
  if (pub.winner === 'posse') res.law++; else if (R.rivals) { res.top[R.rivals.top < 0 ? 2 : R.rivals.top]++; } else fail('no rival result', pub);
  if (R.rivals) { res.money[0] += R.rivals.money[0]; res.money[1] += R.rivals.money[1]; }
}
console.log(`rival gangs online (split secrets): ${res.n} games: law wins ${Math.round(100 * res.law / Math.max(1, res.n))}%; when the gangs win: Jesse's gang ${res.top[0]}, the Youngers ${res.top[1]}, dead heats ${res.top[2]}; money a game ${(res.money[0] / res.n).toFixed(1)} v ${(res.money[1] / res.n).toFixed(1)}; jobs ${(res.jobs / res.n).toFixed(1)}, catches ${(res.caught / res.n).toFixed(1)}`);
console.log(`rule errors ${err}; checks ${JSON.stringify(checks)}`);
process.exit(err ? 1 : 0);
