// node tests/gang-sim.js [games per seat setup] [offset] [quiet]
// Gang v Gang, all-bot games in every seat setup (1 or 2 gang players x 1 or 2 posse players): every action is checked
// against the rules, the posse's reckoning always holds every rider still on the map (and Jesse), posse bots never
// peek (their move doesn't change when the gang's secret does), the sealed trail opens and verifies, a third of the
// games run the online split (public state + the gang's secret kept apart, referee on the gang's side), and the rules
// Andy set hold (crews, one robbery per job, loot split, stash and tickets, exits, everyone left at the end is caught).
// Prints the outcome mix.
'use strict';
const JJ = require('../engine.js'), G = require('../gang.js');
const N = +process.argv[2] || 300, OFF = +process.argv[3] || 0, QUIET = process.argv[4] === 'quiet', SHORT = process.env.JJ_SHORT;
const TUNE = process.env.JJ_TUNE ? JSON.parse(process.env.JJ_TUNE) : null;
let err = 0, peeks = 0, peekChecks = 0, knowChecks = 0, jknowChecks = 0, actions = 0;
const fail = (m, st) => { err++; if (err < 12) console.error('FAIL', m, 'game', st && st.gid, 'slot', st && st.slot); };
const SETUPS = [[1, 1], [2, 1], [1, 2], [2, 2]];
const stats = {}; const S = k => stats[k] || (stats[k] = { n: 0, tier: {}, rank: {}, score: 0, away: 0, jAway: 0, caught: 0, robs: 0, stash: 0, rounds: 0, byKind: {}, endCaught: 0, capt: 0, short: 0 });
const t0 = Date.now(); let CLOSED = 0;
for (const [gp, lp] of SETUPS) {
  for (let g = OFF; g < OFF + N; g++) {
    const short = SHORT ? true : g % 5 === 4, online = g % 3 === 1, seed = 5000 + g * 7 + gp * 1000 + lp * 100;
    const players = [];
    for (let i = 0; i < gp; i++) players.push({ name: 'G' + i, bot: true, side: 'j' });
    for (let i = 0; i < lp; i++) players.push({ name: 'L' + i, bot: true, side: 'l' });
    let st = G.newGame({ players, short, seed, secretless: online, secretSeed: 77 + g, opts: Object.assign({}, process.env.LUCK ? {} : { luck: false }, TUNE || {}) /* the split and crew checks need the luck off (it's checked by gang-luck-sim.js) */ });
    let sec = null;
    if (online) { if (JSON.stringify(st).includes('"secret"')) fail('secret in a secretless game', st); st = G.hide(st, 99 + g); sec = st.secret; st = G.strip(st); }
    const full = () => (online ? Object.assign(JJ.clone(st), { secret: JJ.clone(sec) }) : st);
    let guard = 0;
    const ST = S(gp + 'g' + lp + 'l');
    while (st.phase !== 'over' && guard++ < 900) {
      if (online) { const r = G.referee(full()); if (r) { st = G.strip(r); sec = r.secret; if (st.phase === 'over') break; continue; } if (st.phase === 'judge') { fail('judge with no referee result', st); break; } }
      const F = full();
      if (F.phase === 'play' && F.turn === 0 && !F.secret.moved.some(Boolean)) {
        // the posse's reckoning must hold every rider still on the map, and Jesse
        const R = G.reckon(G.strip(F)), s = F.secret;
        for (let r = 0; r < G.NG; r++) if (G.onMap(F, s, r)) {
          knowChecks++; const c = G.enc(s.pos[r], s.nc[r], s.nh[r]);
          if (!(R.gm.get(c) > 0)) fail(`posse lost rider ${r} at ${s.pos[r]}`, F);
          if (r === 0) { jknowChecks++; if (!R.jm || !(R.jm.get(c) > 0)) fail(`posse lost Jesse at ${s.pos[0]}`, F); }
        }
        if (R.n !== G.freeRiders(F, s).length + (s.away.filter(Boolean).length - F.awayN)) fail('rider count ' + R.n, F);
      }
      const pi = F.turn; let act; if (pi > 0 && !F.pieces[pi]) { fail('bad turn ' + pi + ' phase ' + F.phase, F); break; }
      if (pi === 0) {
        act = G.botAction(F, 0);
        if (!act) { fail('gang bot gave nothing', F); break; }
        // every rider has Jesse's limits: recognized, no train or stagecoach
        const s = F.secret; for (const r of act.who) if (s.nc[r] && act.legs[0] && ['s', 't'].includes(act.legs[0].mode || act.legs[0].tk)) fail('recognized rider took a train or coach', F);
      } else {
        act = G.botAction(F, pi);
        if (g % 4 === 0 && F.secret) { // peek check: move the riders elsewhere and flip their status; a fair lawman plays the same
          peekChecks++; const alt = JJ.clone(F); alt.secret.pos = alt.secret.pos.map(p => 1 + ((p + 37) % JJ.NS)); alt.secret.nc = alt.secret.nc.map(x => !x); alt.secret.carry = alt.secret.carry.map(x => x + 3);
          if (JSON.stringify(G.botAction(alt, pi)) !== JSON.stringify(act)) { peeks++; fail('lawman bot peeked', F); }
        }
      }
      const e = G.check(F, pi, act); if (e) { fail('illegal: ' + e + ' ' + JSON.stringify(act), F); break; }
      actions++;
      if (pi === 0) {
        const before = JJ.clone(F.secret), jobs0 = JJ.clone(F.jobs);
        const n = G.apply(F, 0, act), s2 = n.secret;
        // robbery: a crew of the right size, the loot split evenly among the crew
        const L = act.legs[act.legs.length - 1];
        if (L.rob) {
          const j = jobs0.find(x => x.stop === L.to); if (!j || j.robbed) fail('robbed a job twice or nothing', F);
          const got = act.who.filter(r => !before.away[r] && s2.carry[r] > before.carry[r]);
          const dep = s2.stash > before.stash;
          // (Dec 13: the bags go to the robbers one at a time, each to a random one, so the crew shares them, not always evenly)
          if (!dep && got.length > j.crew) fail(`${got.length} riders took loot from a job for ${j.crew}`, F);
          if (!dep && n.opts.luck === false && got.reduce((a, r) => a + s2.carry[r] - before.carry[r], 0) !== j.bags) fail('the crew did not take the posted bags', F);
          ST.robs++; ST.byKind[j.kind] = (ST.byKind[j.kind] || 0) + 1;
        }
        // a stash: every bag of the band moves into the stash and riders without a ticket get one
        if (s2.stash > before.stash) { const at2 = act.legs.map(x => x.to).find(x => s2.safe.includes(x)); if (at2 && G.closedAt(F, at2)) fail('stashed at a closed safehouse', F); if (!s2.safe.includes(s2.pos[act.who[0]]) && !act.legs.some(x => s2.safe.includes(x.to))) fail('stashed off a safehouse', F); for (const r of act.who) if (!s2.dest[r]) fail('stashed without a ticket', F); }
        // escapes only through a rider's own exit
        for (const r of act.who) if (s2.away[r] && !before.away[r] && G.EXIT_OF[s2.pos[r]] !== s2.dest[r]) fail('got away without the right ticket', F);
        if (online) { st = G.strip(n); sec = n.secret; } else st = n;
      } else {
        if (online) { st = G.apply(G.strip(F), pi, act); } else st = G.apply(F, pi, act);
      }
    }
    if (st.phase !== 'over') { fail('game did not finish', st); continue; }
    const v = G.verify(st); if (!v.ok) fail('verify: ' + v.why, st);
    // safehouses a lawman rode onto were closed (Andy, Dec 14), and only real safehouses
    for (const c of st.closedSafe || []) if (!st.reveal.safe.includes(c.at)) fail('closed a stop that was no safehouse', st);
    CLOSED += (st.closedSafe || []).length; if ((st.reveal.stashLog || []).some(x => (st.closedSafe || []).some(c => c.at === x.at && c.slot < x.slot))) fail('stashed after the safehouse closed', st);
    const R = st.result; if (R.away.length + R.caught.length !== G.NG) fail('riders unaccounted', st);
    // Andy (13:34): nobody is left free at the end; caught riders lose what they carry
    if (st.gang.some((x, r) => !x.out && !st.reveal.away[r])) fail('a rider neither caught nor away', st);
    ST.n++; ST.tier[R.tier] = (ST.tier[R.tier] || 0) + 1; if (R.rank) ST.rank[R.rank] = (ST.rank[R.rank] || 0) + 1;
    ST.score += R.score; ST.away += R.away.length; ST.jAway += R.away.includes(0) ? 1 : 0; ST.stash += R.stash; ST.rounds += Math.min(st.slot, st.opts.rounds);
    ST.endCaught += st.captures.filter(c => c.how === 'end').reduce((a, c) => a + c.who.length, 0); ST.capt += st.captures.filter(c => c.how !== 'end').reduce((a, c) => a + c.who.length, 0);
    if (short) ST.short++;
  }
}
const pct = (a, b) => (b ? Math.round(100 * a / b) + '%' : '-');
if (!QUIET) {
  console.log(`Gang v Gang: ${Object.values(stats).reduce((a, x) => a + x.n, 0)} games, ${actions} actions, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  const tiers = ['sweep', 'jesse', 'gang', 'gangwin'];
  console.log('setup     | games | law: sweep  got Jesse  broke gang | gang wins | ranks (legend/famous/clean/whisker) | riders away  Jesse away | caught in play / at the end | jobs robbed | stash');
  const all = { n: 0, tier: {}, rank: {}, away: 0, jAway: 0, capt: 0, endCaught: 0, robs: 0, stash: 0 };
  for (const [k, x] of Object.entries(stats)) {
    console.log(`${k.padEnd(9)} | ${String(x.n).padStart(5)} | ${tiers.slice(0, 3).map(t => pct(x.tier[t] || 0, x.n).padStart(9)).join(' ')} | ${pct(x.tier.gangwin || 0, x.n).padStart(9)} | ${['legend', 'famous', 'clean', 'whisker'].map(r => x.rank[r] || 0).join('/').padStart(14)} | ${(x.away / x.n).toFixed(1).padStart(10)} ${pct(x.jAway, x.n).padStart(10)} | ${(x.capt / x.n).toFixed(1)} / ${(x.endCaught / x.n).toFixed(1)} | ${(x.robs / x.n).toFixed(1)} | ${(x.stash / x.n).toFixed(1)}`);
    all.n += x.n; for (const t of tiers) all.tier[t] = (all.tier[t] || 0) + (x.tier[t] || 0); for (const r in x.rank) all.rank[r] = (all.rank[r] || 0) + x.rank[r]; all.away += x.away; all.jAway += x.jAway; all.capt += x.capt; all.endCaught += x.endCaught; all.robs += x.robs; all.stash += x.stash;
  }
  console.log(`all       | ${String(all.n).padStart(5)} | ${tiers.slice(0, 3).map(t => pct(all.tier[t] || 0, all.n).padStart(9)).join(' ')} | ${pct(all.tier.gangwin || 0, all.n).padStart(9)} | ${['legend', 'famous', 'clean', 'whisker'].map(r => all.rank[r] || 0).join('/').padStart(14)} | ${(all.away / all.n).toFixed(1).padStart(10)} ${pct(all.jAway, all.n).padStart(10)} | ${(all.capt / all.n).toFixed(1)} / ${(all.endCaught / all.n).toFixed(1)} | ${(all.robs / all.n).toFixed(1)} | ${(all.stash / all.n).toFixed(1)}`);
  console.log(`law total ${pct((all.tier.sweep || 0) + (all.tier.jesse || 0) + (all.tier.gang || 0), all.n)}, gang total ${pct(all.tier.gangwin || 0, all.n)}`);
}
console.log(`safehouses closed by the law: ${CLOSED}`);
console.log(`rule errors: ${err}; peeks: ${peeks} in ${peekChecks} checks; reckoning checks: ${knowChecks} riders, ${jknowChecks} Jesse`);
process.exit(err ? 1 : 0);
