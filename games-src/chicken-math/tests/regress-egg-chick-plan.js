// Regression (red first). Andy, Dec 22, 2026: "all I'm doing is selling chicks ... the goal of my farm is selling eggs and
// chicks I don't intend on making my own flock".
//   1. chicks hatched here sell for real money ($2 or more each), and the town says how many it wants before you hatch
//   2. an egg-and-chick farm and an eggs-only farm are each worth within 10% of the farm that follows all the advice
//   3. chicks bought in to sell on never make a profit; past what the town wants, the price drops
//   4. not hatching: one switch on the Flock tab, then no hen stops laying to brood and no chick appears; one broody hen
//      can be lifted off her nest from her card. Nothing ever hatches that the player did not set.
// node tests/regress-egg-chick-plan.js [url] [shots dir]
const load = require('./load'), pw = require('./pw'), play = require('./new-player');
const URL = process.argv[2] || 'http://localhost:8817/games-src/chicken-math/index.html', SHOTS = process.argv[3];
const { CM, Bot } = load(); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) bad++; };
const A = play(40, 'advice'), C = play(40, 'chicks'), E = play(40, 'eggs');
const each = C.tot['chick$'] / C.tot.chicksSold;
ok(each >= 2, `egg-and-chick farm: ${C.tot.chicksSold} chicks sold at $${each.toFixed(2)} each, worth $${C.tot.worth}, cash $${C.tot.cash}`);
const best = Math.max(A.tot.worth, C.tot.worth, E.tot.worth);
ok(C.tot.worth >= best * 0.9 && E.tot.worth >= best * 0.9, `six seasons on: advice $${A.tot.worth}, eggs and chicks $${C.tot.worth}, eggs only $${E.tot.worth}`);
if (!CM.townPrice) ok(false, 'nobody in town wants chicks');
else {
  const st = CM.newGame(5, { farms: 2, years: 3 }), F = st.farms[0]; pw.FAMILY(st, F, CM, { n: 6 });
  const ids = F.birds.filter(b => b.s === 'c').map(b => b.id), full = CM.offers(st, 0, ids).total; for (const b of F.birds) if (b.s === 'c') b.fam = null; const inn = CM.offers(st, 0, ids).total;
  ok(inn / 6 < CM.buyPrice(st, 'chick', 'red') && inn < full, `6 chicks hatched here $${full}; bought in, $${inn} (they cost $${6 * CM.buyPrice(st, 'chick', 'red')})`);
  for (const b of F.birds) if (b.s === 'c') b.fam = { m: 'x' }; F.chs = 99; ok(CM.offers(st, 0, ids).total < full, 'once the town has had its fill, chicks fetch less');
  let hatched = 0, off = 0, n = 0;
  for (let g = 0; g < 12; g++) { let s = CM.newGame(80 + g, { farms: 2, years: 3 }), k = 0; while (CM.actor(s) !== 0 && k++ < 500) s = CM.apply(s, CM.actor(s), Bot.act(s, CM.actor(s))); s = CM.apply(s, 0, { t: 'plan', hatch: false });
    while (s.t < 6 && !s.over && k++ < 6000) { const p = CM.actor(s); if (p) { s = CM.apply(s, p, Bot.act(s, p)); continue; } const F = s.farms[0]; n++; F.cash += 30; off += F.birds.filter(b => b.br).length; s = CM.apply(s, 0, { t: 'end', skip: [] }); } hatched += s.farms[0].stats.hatched; }
  ok(!off && !hatched, `hatching off, ${n} seasons: ${off} hens off laying to brood, ${hatched} chicks`);
}
(async () => {
  const br = await pw.launch(), errs = [];
  for (const [w, h] of [[393, 672], [375, 505]]) {
    const t = `${w}x${h}`, pg = await pw.page(br, w, h, true, errs); await pw.newFarm(pg, URL);
    await pw.stage(pg, (st, F) => { const b = F.birds.find(x => x.s === 'h'); b.br = 1; b.nm = 'Clover'; });
    await pw.thumb(pg, '#nav [data-tab="market"]'); const m = await pw.seen(pg, '#main .buyers li');
    ok(/\d+ chicks you hatched, .*\$\d/.test(m.text || '') && m.on, `${t}: before driving, no scrolling, the market says what the town wants: ${m.text || 'nothing'}`);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/market-${t}.png` });
    await pw.thumb(pg, '#nav [data-tab="flock"]'); const id = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.find(b => b.nm === 'Clover').id);
    await pw.thumb(pg, `#main [data-a="bird"][data-id="${id}"]`); const l = await pw.thumb(pg, '#sheet [data-a="unbrood"]');
    ok(l.ok && await pg.evaluate(() => !CM_UI.S.st.farms[0].birds.find(b => b.nm === 'Clover').br), `${t}: a broody hen is lifted off her nest from her card`);
    await pg.evaluate(() => { const x = document.querySelector('#sheet:not([hidden]) [data-a="close"]'); if (x) x.click(); });
    const s = await pw.thumb(pg, '#main [data-a="plan"]'); ok(s.ok && await pg.evaluate(() => !!CM_UI.S.st.farms[0].noh), `${t}: one tap turns hatching off (${s.swipes} swipes)`);
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 2).join(' | ')); await br.close();
  console.log(bad ? `${bad} failed` : 'regress-egg-chick-plan: all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL: crashed ' + e.message.split('\n')[0]); process.exit(1); });
