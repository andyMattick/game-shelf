// node tests/regress-gang-balance.js
// Regression test for the weekly report of Dec 20, 2026 (written before the fix, and not changed after):
//   1. Gang v Gang with one gang (Jesse and five riders against the posse): the gang won only 17% of all-bot games
//      after the Dec 20 getaway fund. A fixed set of seeded games, the same mix as tests/gang-sim.js (every seat setup:
//      1 or 2 gang players x 1 or 2 posse players, 1 game in 5 the short chase, job luck off, seeds 0..59 of its
//      formula), must give the gang 35-60% of the wins.
//   2. gang-help.js orderFlow must not crash on the gang's Dec 20 records that have no legs (a bribe, money handed
//      over, a horse): tests/gang-explain.js crashed with "Cannot read properties of undefined (reading 'forEach')".
'use strict';
const G = require('../gang.js'), H = require('../gang-help.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

// ---- 2. orderFlow on records without legs ----
{
  const st = G.newGame({ players: [{ name: 'G', bot: true, side: 'j' }, { name: 'L', bot: true, side: 'l' }], seed: 4242, secretSeed: 99 });
  const v = H.view(st, 'j'), at = st.secret.pos[0];
  const recs = [
    { kind: 'bribe', bribe: 'hush', who: [0, 1], at, cost: 80, slot: 1, gseq: 1 },
    { kind: 'bribe', bribe: 'lie', who: [0], at, cost: 100, slot: 1, gseq: 2 },
    { kind: 'give', who: [1, 0], from: 1, to: 0, n: 150, slot: 1, gseq: 3 },
    { kind: 'horse', how: 'steal', who: [2], at, slot: 1, gseq: 4 }
  ];
  for (const e of recs) { let out, err = null; try { out = H.orderFlow(e, v); } catch (x) { err = x.message; } ok(!err && Array.isArray(out), `orderFlow on a '${e.kind}' record${e.bribe ? ' (' + e.bribe + ')' : ''}: ${err ? 'crashed: ' + err : JSON.stringify(out)}`); }
}

// ---- 1. the one-gang win rate ----
const N = 60, SETUPS = [[1, 1], [2, 1], [1, 2], [2, 2]];
let games = 0, gang = 0, errs = 0; const by = {}; const t0 = Date.now();
for (const [gp, lp] of SETUPS) for (let g = 0; g < N; g++) {
  const short = g % 5 === 4, seed = 5000 + g * 7 + gp * 1000 + lp * 100, players = [];
  for (let i = 0; i < gp; i++) players.push({ name: 'G' + i, bot: true, side: 'j' });
  for (let i = 0; i < lp; i++) players.push({ name: 'L' + i, bot: true, side: 'l' });
  let st = G.newGame({ players, short, seed, secretSeed: 77 + g, opts: { luck: false } }), k = 0;
  while (st.phase === 'play' && k++ < 6000) { const pi = st.turn, a = G.botAction(st, pi), e = G.check(st, pi, a); if (e) { errs++; break; } st = G.apply(st, pi, a); }
  if (st.phase !== 'over') { errs++; continue; }
  games++; const key = `${gp}g${lp}l`; by[key] = by[key] || [0, 0]; by[key][1]++;
  if (st.winner === 'gang') { gang++; by[key][0]++; }
}
const pct = Math.round(1000 * gang / games) / 10;
console.log(`one gang vs the posse: ${games} games, gang wins ${gang} (${pct}%); ` + Object.entries(by).map(([k, [w, n]]) => `${k} ${Math.round(100 * w / n)}%`).join(', ') + `; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
ok(errs === 0, `every game legal and finished (${errs} errors)`);
ok(pct >= 35 && pct <= 60, `the gang wins 35-60% of one-gang games (got ${pct}%)`);
console.log(`regress-gang-balance: ${fails ? fails + ' failed' : 'all passed'}`);
process.exit(fails ? 1 : 0);
