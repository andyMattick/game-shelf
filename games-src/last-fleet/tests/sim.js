// node tests/sim.js [games per setup] [lens] [counts]: all-bot games for 2 to 5 fleets on every length preset. Every
// action must pass LF.check (a rule error otherwise), invariants are checked after every action, every game must end.
// Prints the balance report (the README's Balance section): seats, personalities, length, endings, eliminations,
// lead changes, close finishes, bases, jumps and ambushes, the Swarm (outbreaks, hive mothers, bases lost), traitor.
const LF = require('../engine.js');
const Bots = require('../bots.js');
const per = +(process.argv[2] || 45), LENS = (process.argv[3] || 'short,standard,long').split(','), COUNTS = (process.argv[4] || '2,3,4,5').split(',').map(Number);
let errors = 0; const errLog = [];
function inv(st) {
  const bad = [];
  for (const p of st.players) { if (p.credits < 0) bad.push(`credits ${p.id} ${p.credits}`); if (!p.out && (LF.crew(st, p.id, 'trp') > LF.CAPS.trp + 4 || LF.crew(st, p.id, 'min') > LF.CAPS.min + 4)) bad.push('crew cap'); }
  for (const s of st.stations) { if (!s.alive) continue; if (s.fuel < 0 || s.fuel > LF.STATION.fuel) bad.push('fuel ' + s.fuel); if (s.hull <= 0 || s.hull > LF.STATION.hull) bad.push('hull ' + s.hull); if (s.cargo < 0) bad.push('cargo'); for (const k of LF.SHIP_KEYS) if (s.ships[k] < 0) bad.push('ships<0'); if (LF.sumShips(s.ships) > LF.STATION.cap) bad.push('over capacity'); if (!st.players[s.pid].relay.includes(s.id)) bad.push('station out of relay'); }
  for (const q of st.pl) { if (q.bugs < 0 || q.hive < 0 || q.ore < 0) bad.push('planet negative'); for (const k of ['trp', 'min', 'pik', 'sct']) if (q[k] < 0) bad.push('planet units'); if (q.holder == null && q.trp + q.min + q.pik + q.sct > 0) bad.push('units with no holder'); if (q.holder != null && st.players[q.holder].out) bad.push('holder out'); if (q.base && q.base.def && LF.defCount(q.base) > LF.MAX_DEFS) bad.push('defs'); }
  if (st.outbreaks > LF.obMax(st)) bad.push('outbreaks over the max');
  return bad;
}
const R = {}; const T0 = Date.now();
for (const len of LENS) for (const n of COUNTS) {
  const key = `${len} ${n}p`, r = R[key] = { games: 0, rounds: 0, acts: 0, why: {}, seatWin: Array(n).fill(0), persona: {}, outs: 0, gamesWithOut: 0, lead: 0, close: 0, gapSum: 0, bases: 0, jumps: 0, ambush: 0, swarms: 0, outbreaks: 0, hivesBorn: 0, hivesKilled: 0, basesLost: 0, suppressed: 0, invasions: 0, stationsLost: 0, traitorGames: 0, traitorWins: 0, ms: 0, tolls: 0, cleared: 0, wealth: 0 };
  for (let g = 0; g < per; g++) {
    const traitor = g % 3 === 2, t0 = Date.now();
    let st = LF.newGame({ players: Array.from({ length: n }, (_, i) => ({ name: 'B' + i, bot: true })), len, seed: 1 + g * 7919 + n * 104729 + len.length * 13, traitor });
    let k = 0;
    while (st.phase === 'play' && k < 60000) {
      const a = LF.actor(st), act = Bots.botAction(st, a), e = LF.check(st, a, act);
      if (e) { errors++; if (errLog.length < 8) errLog.push(`${key} g${g} ${e} ${JSON.stringify(act)}`); break; }
      st = LF.apply(st, a, act, { mut: true }); k++;
      if (k % 7 === 0 || st.phase !== 'play') { const bad = inv(st); if (bad.length) { errors++; if (errLog.length < 8) errLog.push(`${key} g${g} invariant: ${bad.slice(0, 3).join(', ')}`); break; } }
    }
    if (st.phase !== 'over') { errors++; if (errLog.length < 8) errLog.push(`${key} g${g} did not end`); continue; }
    r.games++; r.rounds += Math.min(st.round, st.rounds); r.acts += k; r.ms += Date.now() - t0; r.why[st.why] = (r.why[st.why] || 0) + 1;
    r.seatWin[st.winner]++; for (const p of st.players) { const P = r.persona[p.persona] = r.persona[p.persona] || { n: 0, w: 0 }; P.n++; if (p.id === st.winner) P.w++; }
    r.outs += st.stats.outs.length; if (st.stats.outs.length) r.gamesWithOut++; r.lead += st.stats.leadChanges;
    const f = st.final.filter(x => !st.players[x.pid].out).slice().sort((a, b) => b.total - a.total); if (f.length >= 2) { const gap = (f[0].total - f[1].total) / Math.max(1, f[0].total); r.gapSum += gap; if (gap <= 0.1) r.close++; }
    for (const k2 of ['bases', 'jumps', 'ambush', 'swarms', 'outbreaks', 'hivesBorn', 'basesLost', 'suppressed', 'invasions', 'stationsLost', 'tolls', 'cleared']) r[k2] += st.stats[k2];
    r.hivesKilled += st.stats.hives; r.wealth += st.final.reduce((s, x) => s + x.total, 0) / n;
    if (traitor) { r.traitorGames++; if (st.traitorWon) r.traitorWins++; }
  }
}
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
const f1 = (a, b) => b ? (a / b).toFixed(1) : '-';
let total = 0; const rows = [];
for (const key in R) {
  const r = R[key]; total += r.games;
  rows.push(`| ${key} | ${r.games} | ${f1(r.rounds, r.games)} | ${Object.entries(r.why).map(([k, v]) => `${k === 'deck' ? 'last round' : k === 'fallen' ? 'Reach fell' : 'last fleet'} ${pct(v, r.games)}`).join(', ')} | ${f1(r.outs, r.games)} (${pct(r.gamesWithOut, r.games)}) | ${f1(r.lead, r.games)} | ${pct(r.close, r.games)} (${Math.round(100 * r.gapSum / Math.max(1, r.games))}%) | ${f1(r.bases, r.games)} | ${f1(r.basesLost, r.games)} / ${f1(r.suppressed, r.games)} | ${f1(r.jumps, r.games)} / ${f1(r.ambush, r.games)} / ${f1(r.swarms, r.games)} | ${f1(r.outbreaks, r.games)} | ${f1(r.hivesBorn, r.games)} / ${f1(r.hivesKilled, r.games)} | ${r.seatWin.join(' ')} | ${pct(r.traitorWins, r.traitorGames)} | ${f1(r.ms, r.games)} ms |`);
}
console.log(`\n${total} games, ${errors} rule errors, ${((Date.now() - T0) / 1000).toFixed(0)} s\n`);
console.log('| setup | games | rounds | how it ended | eliminations a game (games with one) | lead changes | close finish: top two within 10% (avg gap) | bases built | bases lost / suppressed | jumps / ambushes / bug swarms | outbreaks | hive mothers born / killed | wins by seat | traitor won | sim time |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
console.log(rows.join('\n'));
const pers = {}; for (const key in R) for (const k in R[key].persona) { const P = pers[k] = pers[k] || { n: 0, w: 0 }; P.n += R[key].persona[k].n; P.w += R[key].persona[k].w; }
const exp = {}; for (const key in R) { const n = +key.split(' ')[1][0]; for (const k in R[key].persona) exp[k] = (exp[k] || 0) + R[key].persona[k].n / n; }
console.log('\nPersonalities (won / played, and won divided by an even share):');
console.log(Object.keys(pers).map(k => `${LF.PERSONAS[k].name}: ${pct(pers[k].w, pers[k].n)} of games played, ${(pers[k].w / exp[k]).toFixed(2)}x an even share`).join('\n'));
if (errLog.length) console.log('\n' + errLog.join('\n'));
process.exit(errors ? 1 : 0);
