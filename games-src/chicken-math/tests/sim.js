// All-bot games: no rule errors, no stalls, and the economy stays sane (money and flocks neither run away nor die out).
// node tests/sim.js [games=1000] [years=3]
const load = require('./load');
const N = +process.argv[2] || 1000, YEARS = +process.argv[3] || 3;
const { CM, Bot } = load();
const S = { err: 0, stuck: 0, acts: 0, styleWin: {}, styleN: {}, styleScore: {}, seatWin: [0, 0, 0, 0], score: [], cash: [], birds: [], birdsMid: [], minCash: 1e9, maxBirds: 0, broke: 0, empty: 0, eggs: 0, prizes: 0, lost: {}, ribbons: 0, contracts: 0, sales: 0 };
for (let g = 0; g < N; g++) {
  const farms = 2 + (g % 3);
  let st;
  try {
    st = CM.newGame(1000 + g, { allBots: true, years: YEARS, farms: farms + 0 });
    let n = 0;
    while (!st.over && n < 20000) {
      const p = CM.actor(st), a = Bot.act(st, p);
      const why = CM.check(st, p, a);
      if (why) throw new Error(`bot chose an illegal action: ${why} ${JSON.stringify(a)}`);
      st = CM.apply(st, p, a); n++;
      if (st.t === Math.floor(st.end / 2) && !S._mid) { S._mid = 1; for (const F of st.farms) S.birdsMid.push(CM.totalBirds(F)); }
      for (const F of st.farms) { if (F.cash < S.minCash) S.minCash = F.cash; const b = CM.totalBirds(F); if (b > S.maxBirds) S.maxBirds = b; }
    }
    S._mid = 0;
    if (!st.over) { S.stuck++; continue; }
    S.acts += n;
    const win = st.final[0].f;
    S.seatWin[win]++;
    for (const F of st.farms) {
      const sc = st.final.find(r => r.f === F.id).score;
      S.styleN[F.style] = (S.styleN[F.style] || 0) + 1; S.styleScore[F.style] = (S.styleScore[F.style] || 0) + sc;
      if (F.id === win) S.styleWin[F.style] = (S.styleWin[F.style] || 0) + 1;
      S.score.push(sc); S.cash.push(F.cash); S.birds.push(CM.totalBirds(F));
      if (F.cash < 10 && CM.totalBirds(F) < 5) S.broke++;
      if (!F.flocks.length) S.empty++;
      S.eggs += F.stats.eggs; S.prizes += F.stats.prizes; S.ribbons += F.ribbons.length;
    }
    for (const e of st.ev) { if (e.k === 'contract') S.contracts++; if (e.k === 'sell') S.sales++; }
    for (const F of st.farms) for (const k in F.stats) if (k === 'lost') S.lost.total = (S.lost.total || 0) + F.stats.lost;
  } catch (e) { S.err++; if (S.err <= 3) console.log('ERROR game', g, e.stack.split('\n').slice(0, 4).join(' | ')); }
}
const avg = a => a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : 0;
const pct = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length * p)] || 0; };
const F = S.score.length;
console.log(`${N} games, ${YEARS} years, 2-4 farms: errors ${S.err}, stalled ${S.stuck}, actions/game ${Math.round(S.acts / Math.max(1, N - S.err - S.stuck))}`);
console.log(`final score: avg $${avg(S.score)}, 10th pct $${pct(S.score, 0.1)}, 90th $${pct(S.score, 0.9)}, max $${pct(S.score, 0.999)}`);
console.log(`end cash avg $${avg(S.cash)}; lowest cash ever $${S.minCash}; birds mid-game avg ${avg(S.birdsMid)}, end avg ${avg(S.birds)} (10th ${pct(S.birds, 0.1)}, 90th ${pct(S.birds, 0.9)}), most ever ${S.maxBirds}`);
console.log(`farms broke at the end (<$10 and <5 birds): ${S.broke} of ${F}; farms with no flock: ${S.empty}`);
console.log(`per farm per game: eggs ${Math.round(S.eggs / F)}, prize money $${Math.round(S.prizes / F)}, ribbons ${(S.ribbons / F).toFixed(1)}, birds lost ${Math.round(S.lost.total / F)}, orders filled ${(S.contracts / F).toFixed(1)}`);
for (const k in S.styleN) console.log(`  ${k.padEnd(8)} wins ${(100 * (S.styleWin[k] || 0) / S.styleN[k]).toFixed(0)}% of the games it plays, avg score $${Math.round(S.styleScore[k] / S.styleN[k])}`);
console.log('wins by seat', S.seatWin.join(' / '));
if (S.err || S.stuck) process.exit(1);
