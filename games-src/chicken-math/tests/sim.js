// All-bot games: no rule errors, no stalls, and the economy stays sane: careful farms grow and rarely go broke,
// a careless farm (no defences, no bedding or vet, birds before feed) can. Also: does the lot fill up?
// node tests/sim.js [games=1000] [years=3]
const load = require('./load');
const N = +process.argv[2] || 1000, YEARS = +process.argv[3] || 3;
const { CM, Bot } = load();
const avg = a => a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : 0;
const pct = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length * p)] || 0; };
function run(careless) {
  const S = { err: 0, stuck: 0, acts: 0, styleWin: {}, styleN: {}, styleScore: {}, score: [], cash: [], birds: [], minCash: 1e9, broke: 0, lowCash: 0, seasons: 0, skipped: 0,
    eggs: 0, prizes: 0, ctr: 0, ribbons: 0, lost: 0, stopped: 0, caught: 0, fill: [], fillMid: [], strip: 0, crowdEv: 0, hungerEv: 0, predEv: 0, predAte: 0, sick: 0, ill: 0, cScore: [], cBroke: 0, cLost: 0, owed: 0 };
  for (let g = 0; g < N; g++) {
    const farms = 2 + (g % 3);
    let st;
    try {
      st = CM.newGame(1000 + g, { allBots: true, years: YEARS, farms, style0: careless ? 'careless' : undefined });
      let n = 0, lastT = -1;
      while (!st.over && n < 30000) {
        const p = CM.actor(st), a = Bot.act(st, p);
        const why = CM.check(st, p, a);
        if (why) throw new Error(`bot chose an illegal action: ${why} ${JSON.stringify(a)}`);
        if (a.t === 'end' && a.skip && a.skip.length && !(careless && p === 0)) S.skipped++;
        st = CM.apply(st, p, a); n++;
        if (st.t !== lastT) {
          lastT = st.t;
          for (const F of st.farms) { if (careless && F.id === 0) continue; S.seasons++; if (F.cash < 12) S.lowCash++; }
          if (st.t === Math.floor(st.end / 2)) for (const F of st.farms) S.fillMid.push(Object.keys(F.lot).length / (CM.W * F.H));
        }
        for (const F of st.farms) if (F.cash < S.minCash) S.minCash = F.cash;
      }
      if (!st.over) { S.stuck++; continue; }
      S.acts += n;
      const win = st.final[0].f;
      for (const F of st.farms) {
        const sc = st.final.find(r => r.f === F.id).score;
        if (careless && F.id === 0) { S.cScore.push(sc); S.cLost += F.stats.lost; if (sc < 60 || (F.cash < 12 && F.birds.length < 4)) S.cBroke++; continue; }
        S.styleN[F.style] = (S.styleN[F.style] || 0) + 1; S.styleScore[F.style] = (S.styleScore[F.style] || 0) + sc;
        if (F.id === win) S.styleWin[F.style] = (S.styleWin[F.style] || 0) + 1;
        S.score.push(sc); S.cash.push(F.cash); S.birds.push(F.birds.length); S.owed += F.owed;
        if (sc < 60 || (F.cash < 12 && F.birds.length < 4)) S.broke++;
        S.eggs += F.stats.eggs; S.ribbons += F.ribbons.length; S.lost += F.stats.lost; S.stopped += F.stats.stopped; S.caught += F.stats.caught;
        S.prizes += F.books.prizes || 0; S.ctr += F.books.contracts || 0;
        S.fill.push(Object.keys(F.lot).length / (CM.W * F.H)); if (F.strip) S.strip++;
      }
      for (const e of st.ev) { if (careless && e.f === 0) continue; if (e.k === 'crowd') S.crowdEv++; if (e.k === 'hunger') S.hungerEv++; if (e.k === 'sick') S.sick++; if (e.k === 'ill') S.ill++; if (e.k === 'pred') { S.predEv++; if (e.res === 'ate') S.predAte++; } }
    } catch (e) { S.err++; if (S.err <= 3) console.log('ERROR game', g, e.stack.split('\n').slice(0, 4).join(' | ')); }
  }
  return S;
}
const S = run(false);
const F = S.score.length;
console.log(`${N} all-bot games, ${YEARS} years, 2-4 farms: errors ${S.err}, stalled ${S.stuck}, actions/game ${Math.round(S.acts / Math.max(1, N - S.err - S.stuck))}`);
console.log(`final worth: avg $${avg(S.score)}, 10th pct $${pct(S.score, 0.1)}, 90th $${pct(S.score, 0.9)}, max $${pct(S.score, 0.999)} (a new farm is worth about $${CM.worth(null, CM.newGame(1).farms[0])})`);
console.log(`end cash avg $${avg(S.cash)}; lowest cash ever $${S.minCash}; seasons begun with under $12: ${(100 * S.lowCash / Math.max(1, S.seasons)).toFixed(0)}%; seasons a bill was skipped: ${(100 * S.skipped / Math.max(1, S.seasons)).toFixed(0)}%; owed at the end avg $${(S.owed / F).toFixed(1)}`);
console.log(`birds at the end avg ${avg(S.birds)} (10th ${pct(S.birds, 0.1)}, 90th ${pct(S.birds, 0.9)}); careful farms broke (worth under $60): ${S.broke} of ${F}`);
console.log(`lot used: mid-game ${avg(S.fillMid.map(x => x * 100))}%, at the end ${avg(S.fill.map(x => x * 100))}% (10th ${Math.round(pct(S.fill, 0.1) * 100)}%, 90th ${Math.round(pct(S.fill, 0.9) * 100)}%); bought the back strip: ${(100 * S.strip / F).toFixed(0)}%`);
console.log(`per farm per game: eggs ${Math.round(S.eggs / F)}, prize money $${Math.round(S.prizes / F)}, contract money $${Math.round(S.ctr / F)}, ribbons ${(S.ribbons / F).toFixed(1)}, birds lost ${(S.lost / F).toFixed(1)}, predators stopped ${(S.stopped / F).toFixed(1)}, caught ${(S.caught / F).toFixed(1)}`);
console.log(`predator visits ${(S.predEv / F).toFixed(1)} a farm, ${(100 * S.predAte / Math.max(1, S.predEv)).toFixed(0)}% ate something; crowded-coop nights ${(S.crowdEv / F).toFixed(1)}, out-of-feed nights ${(S.hungerEv / F).toFixed(2)}, fell ill ${(S.sick / F).toFixed(1)}, died ill ${(S.ill / F).toFixed(2)}`);
for (const k in S.styleN) console.log(`  ${k.padEnd(8)} wins ${(100 * (S.styleWin[k] || 0) / S.styleN[k]).toFixed(0)}% of the games it plays, avg worth $${Math.round(S.styleScore[k] / S.styleN[k])}`);
const C = run(true);
console.log(`careless farmer (seat 0: no defences, bedding or vet, birds before feed): avg worth $${avg(C.cScore)}, 10th pct $${pct(C.cScore, 0.1)}, birds lost ${(C.cLost / Math.max(1, C.cScore.length)).toFixed(1)}; broke (worth under $60) ${C.cBroke} of ${C.cScore.length}; errors ${C.err}, stalled ${C.stuck}`);
if (S.err || S.stuck || C.err || C.stuck) process.exit(1);
