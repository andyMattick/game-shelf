// Regression (red first). Andy, Dec 22, 2026: "I'm spending most of my time selling chickens that no one wants and
// processing them a season later."
//   1. a new player's spare birds are never processed for want of a buyer: they all sell, the season they are spare
//   2. what the game says about demand is true: a bird it calls wanted sells on the spot at today's price, and is
//      likelier (half again at least) to sell when listed than one it calls unwanted; the farms want at least 1 bird a season on average
//   3. on a phone, before listing: her card and price sheet say who wants her and what the dealer pays now
//   4. a group sells in one tap at market, and in one tap from the Flock tab's Select, with the total shown first
// node tests/regress-demand.js [url] [shots dir]
const load = require('./load'), pw = require('./pw'), play = require('./new-player');
const URL = process.argv[2] || 'http://localhost:8817/games-src/chicken-math/index.html', SHOTS = process.argv[3];
const { CM, Bot } = load(); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) bad++; };
const r = play(40, 'advice'); ok(!r.tot.processed, `a new player, 6 seasons: ${r.tot.statSold} sold, ${r.tot.processed} processed${r.tot.listed ? `, ${r.tot.listed} listings` : ''}`);
if (!CM.demandFor) ok(false, 'the game can\'t say who wants a bird');
else {
  const R = { t: [0, 0], f: [0, 0] }; let open = 0, seasons = 0, spot = 0, spotN = 0;
  for (let g = 0; g < 40; g++) {
    let st = CM.newGame(700 + g, { years: 3, farms: 4, allBots: true }), n = 0, t = -1, track = null;
    while (!st.over && n++ < 20000) {
      const p = CM.actor(st);
      if (p === 0 && st.t !== t) {
        t = st.t; seasons++; const F = st.farms[0]; open += CM.wantsOf(st, 0).reduce((s, w) => s + w.n, 0);
        track = F.birds.find(b => b.s === 'h' && CM.stageOf(b) === 'hen' && !b.br && !b.fs && !CM.isDuck(b));
        if (track) {
          const d = CM.demandFor(st, 0, track), want = d.farms.length > 0;
          if (want) { spotN++; const o = CM.offers(st, 0, [track.id]).list[0]; if (typeof o.to === 'number' && o.p === CM.birdValue(track, st)) spot++; }
          st = CM.apply(st, 0, { t: 'mark', ids: [track.id], on: true, p: CM.suggestPrice(st, track).p }); track = { id: track.id, want };
        }
        // my own day ends here: the hen waits on the list for the other farms
        if (st.farms[0].cash < 20) st.farms[0].cash = 20;
        st = CM.apply(st, 0, { t: 'end', skip: CM.bills(st, st.farms[0]).map(x => x.id) });
      } else st = CM.apply(st, p, Bot.act(st, p));
      if (track && st.t !== t) { const x = R[track.want ? 't' : 'f']; x[1]++; if (st.farms.some(G => G.id && G.birds.some(b => b.id === track.id))) x[0]++; const b = st.farms[0].birds.find(b => b.id === track.id); if (b) { delete b.fs; delete b.ask; delete b.lw; } track = null; }
    }
  }
  const pc = x => Math.round(100 * x[0] / Math.max(1, x[1]));
  ok(spotN >= 30 && spot === spotN, `wanted hens sold on the spot at today's full price: ${spot} of ${spotN}`);
  ok(pc(R.t) >= 1.5 * pc(R.f) && R.t[1] >= 30, `listed and left: wanted ${R.t[0]} of ${R.t[1]} sold (${pc(R.t)}%), not wanted ${R.f[0]} of ${R.f[1]} (${pc(R.f)}%)`);
  ok(open / seasons >= 1, `the other farms look for ${(open / seasons).toFixed(1)} birds a season`);
}
(async () => {
  const br = await pw.launch(), errs = [];
  for (const [w, h] of [[393, 672], [375, 505]]) {
    const t = `${w}x${h}`, pg = await pw.page(br, w, h, true, errs); await pw.newFarm(pg, URL);
    await pw.stage(pg, pw.FAMILY, { n: 5 });
    await pw.stage(pg, (st, F) => { const r = F.birds.find(b => b.s === 'r'); r.nm = 'Rex'; F.birds.push(Object.assign({}, r, { id: ++st.nid, nm: 'Ned' })); for (const G of st.farms) if (G.id) G.birds.push(Object.assign({}, r, { id: ++st.nid, nm: 'Gus', h: G.birds[0].h })); st.market.wants = [{ f: 1, k: 'hen', n: 2 }]; st.farms[1].cash = 90; st.farms[1].birds.splice(0, 3); });
    await pw.thumb(pg, '#nav [data-tab="flock"]');
    const card = async nm => { const id = await pg.evaluate(n => CM_UI.S.st.farms[0].birds.find(b => b.nm === n).id, nm); await pw.thumb(pg, `#main [data-a="bird"][data-id="${id}"]`); const x = await pw.text(pg, '#sheet .demand'); if (SHOTS && nm === 'Ned') { await pg.evaluate(() => { const e = document.querySelector('#sheet .demand'); if (e) e.scrollIntoView({ block: 'center' }); }); await pg.screenshot({ path: `${SHOTS}/demand-${t}.png` }); } await pg.evaluate(() => document.querySelector('#sheet [data-a="close"]').click()); return x; };
    const hen = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.find(b => b.s === 'h' && b.nm !== 'Clover').nm);
    const c1 = await card(hen), c2 = await card('Ned');
    ok(/looking for a hen: \$\d+ on the spot/.test(c1), `${t}: a wanted hen's card: ${c1 || 'nothing'}`);
    ok(/No farm is looking for a rooster.*dealer pays \$\d+/.test(c2), `${t}: an unwanted rooster's card: ${c2 || 'nothing'}`);
    // Select two, sell both: one tap, the total on the button
    await pw.thumb(pg, '#main [data-a="flockSel"]'); const ids = await pg.evaluate(() => ['Ned', 'Pip'].map(n => CM_UI.S.st.farms[0].birds.find(b => b.nm === n).id));
    for (const id of ids) await pw.thumb(pg, `#main [data-a="pick"][data-id="${id}"], #main [data-a="pickBird"][data-id="${id}"]`);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/select-${t}.png` });
    const g = await pw.thumb(pg, '#main [data-a="pickSell"]'); const left = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.filter(b => ['Ned', 'Pip'].includes(b.nm)).length);
    ok(g.ok && /\$\d+/.test(g.v.text) && left === 0, `${t}: two picked birds sold in one tap ("${(g.v || {}).text || ''}")`);
    await pw.unfoldAll(pg);   // 2026-12-25: the market's sections are folded shut; open them as a tap on each heading does
    const s = await pw.thumb(pg, '#main [data-a="groupSell"]'); const ch = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.filter(b => b.s === 'c').length);
    ok(s.ok && ch === 0, `${t}: at market, all the chicks in one tap ("${(s.v || {}).text || ''}")`);
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 2).join(' | ')); await br.close();
  console.log(bad ? `${bad} failed` : 'regress-demand: all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL: crashed ' + e.message.split('\n')[0]); process.exit(1); });
