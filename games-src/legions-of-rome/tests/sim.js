// node tests/sim.js [games] [options-json] [offset] — all-bot games: rules hold, games end, everyone can win.
// A war of N years ('{"years":5}'): every war ends by its last round, the final points add up and match the live
// scoreboard, the winner tops the standings (or captured every rival Caesar), and wins by personality are printed so
// no personality runs away with the points game.
const LR = require('../engine.js');
const N = +process.argv[2] || 300, OPT = JSON.parse(process.argv[3] || "{}"), OFF = +process.argv[4] || 0;
let err = 0, rounds = [], acts = 0, ends = {}, seatWins = {}, battles = 0, caesars = 0, infl = 0, perWin = {}, perPlay = {}, margins = [], ties = 0, cats = {};
const YEARS = OPT.years != null ? OPT.years : OPT.roundLimit ? Math.ceil(OPT.roundLimit / 4) : 0;
const fail = (m, st) => { err++; if (err < 6) console.error('FAIL', m, 'game', st && st.gid, 'round', st && st.round); };
for (let g = OFF; g < OFF + N; g++) {
  const n = 2 + (g % 5);
  let st = LR.newGame({ seed: g * 977 + 3, players: Array.from({ length: n }, (_, i) => ({ name: 'B' + i, bot: true })), options: OPT });
  let k = 0, seen = 0;
  try {
    while (st.phase === 'play' && k++ < 60000) {
      // Simultaneous orders (on by default since Dec 6, 2026): whoever still has a secret choice acts, then the reveal's beats
      const nx = st.sim && LR.simNext ? LR.simNext(st) : null, who = nx ? nx.pid : st.turn;
      const a = nx ? nx.a : LR.botAction(st, st.turn);
      if (!a) throw new Error('no action at ' + st.step);
      const e = LR.check(st, who, a); if (e) throw new Error('illegal ' + JSON.stringify(a) + ': ' + e);
      st = LR.apply(st, who, a); acts++;
      for (const f of st.fxq) if (f.seq > seen) { seen = f.seq; if (f.kind === 'battle') battles++; if (f.kind === 'eliminated') caesars++; if (f.kind === 'inflation') infl++; }
      // invariants
      for (let p = 0; p < LR.P.length; p++) {
        for (const pid in st.army[p]) { const a2 = st.army[p][pid]; if (a2.i < 0 || a2.c < 0 || a2.k < 0 || a2.ti > a2.i) throw new Error('bad army counts'); }
        if (st.step === 'move' || st.step === 'buy') { const pids = LR.presentPids(st, p); const armed = pids.filter(q => LR.count(LR.units(st, p, q))); if (armed.length > 1 && st.step === 'buy') throw new Error('two armies share ' + LR.P[p].name + ' after battles'); }
      }
      for (const pl of st.players) if (pl.gold < 0) throw new Error('negative gold');
      if (st.players.filter(p => !p.out).length < 1) throw new Error('nobody left');
    }
    if (st.phase !== 'over') throw new Error('did not finish (' + k + ' actions, round ' + st.round + ')');
    // the points ending
    if (YEARS && st.round > YEARS * 4 + 1) throw new Error('a war of ' + YEARS + ' years ran to round ' + st.round);
    if (st.opts.years !== YEARS || st.opts.roundLimit !== YEARS * 4) throw new Error('years option not kept: ' + JSON.stringify(st.opts));
    for (const pl of st.players) { const pt = LR.points(st, pl.id); const sum = Object.keys(LR.VP).reduce((a, c) => a + pt[c], 0); if (Math.abs(sum - pt.total) > 1e-9) throw new Error('points do not add up'); if (pl.out && pt.total) throw new Error('a captured Caesar scores'); }
    if (st.final) {
      if (!YEARS && st.round <= LR.MAX_ROUNDS) throw new Error('points ending before the safety net');
      const rows = st.final.rows, top = rows[0];
      if (top.pid !== st.winner) throw new Error('winner is not top of the standings');
      if (rows.some(r => !r.out && r.pts.total > top.pts.total)) throw new Error('someone outscored the winner');
      for (const r of rows) { const live = LR.points(st, r.pid); if (live.total !== r.pts.total) throw new Error('final table differs from live points'); for (const c of Object.keys(LR.VP)) cats[c] = (cats[c] || 0) + r.pts[c]; }
      const sec = rows.find((r, i) => i > 0 && !r.out); if (sec) margins.push(top.pts.total - sec.pts.total); if (st.final.tie) ties++;
    } else if (st.players.filter(p => !p.out).length !== 1) throw new Error('ended without points and with more than one Caesar left');
    for (const pl of st.players) if (pl.persona) perPlay[pl.persona] = (perPlay[pl.persona] || 0) + 1;
    const wp = st.players[st.winner].persona; perWin[wp] = (perWin[wp] || 0) + 1;
    rounds.push(st.round);
    const why = st.final ? 'points' : 'caesar'; ends[why] = (ends[why] || 0) + 1;
    const key = n + 'p'; seatWins[key] = seatWins[key] || Array(n).fill(0); seatWins[key][st.winner]++;
  } catch (e) { fail(e.message, st); }
}
rounds.sort((a, b) => a - b);
console.log(`${N} games ${JSON.stringify(OPT)} | rounds median ${rounds[rounds.length >> 1]} p90 ${rounds[Math.floor(rounds.length * 0.9)]} | ends ${JSON.stringify(ends)} | actions/game ${(acts / N).toFixed(0)} | battles/game ${(battles / N).toFixed(1)} caesars captured ${caesars} inflations ${infl} | seat wins ${JSON.stringify(seatWins)} | errors ${err}`);
if (Object.keys(perWin).length) {
  // a fair share: a personality's wins against the games it played, scaled by the number of seats in each game
  const share = Object.keys(perPlay).sort().map(k => `${k} ${((perWin[k] || 0) / perPlay[k] * 100).toFixed(0)}%`).join(', ');
  console.log(`win rate by personality (wins / games played): ${share}`);
  if (margins.length) { margins.sort((a, b) => a - b); console.log(`points margin winner - 2nd: median ${margins[margins.length >> 1]} p90 ${margins[Math.floor(margins.length * 0.9)]} | tie-breaks ${ties} | points by category (all players, all wars): ${JSON.stringify(cats)}`); }
}
process.exit(err ? 1 : 0);
