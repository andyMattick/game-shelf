// Regression (red first). Andy, Dec 22, 2026: "I'll have to move them out of the chick training area with the mother that
// is raising them into their own area. Maybe make that an easier option... move the mother to her own area with her chicks."
//   1. from the mother's card or her chick's, one tap builds a brood pen and moves the whole family; the reason is shown
//   2. a coop with room is offered the same way; every chick stays with her
//   3. grown, the group settles or sells in one tap (two from home: the button drives to market and sells)
//   4. a brood pen is only for mothers and young, and nobody is dropped when she is moved into too small a place
// node tests/regress-brood-move.js [url] [shots dir]
const load = require('./load'), pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8817/games-src/chicken-math/index.html', SHOTS = process.argv[3];
const { CM } = load(); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) bad++; };
{
  const st = CM.newGame(5, { farms: 2, years: 3 }); st.turn = 0; const F = st.farms[0]; let s2 = st; pw.FAMILY(st, F, CM, { n: 6 });
  const h = F.birds.find(b => b.nm === 'Clover'), hen = F.birds.find(b => b.s === 'h' && b !== h), at = CM.key(4, 0);
  const why = CM.actor(st) === 0 ? CM.check(st, 0, { t: 'build', k: 'pen', at, id: h.id }) : 'not my turn';
  if (why) ok(false, 'no brood pen for a mother and her chicks: ' + why);
  else {
    s2 = CM.apply(st, 0, { t: 'build', k: 'pen', at, id: h.id }); const G = s2.farms[0], kids = G.birds.filter(b => b.m === h.id);
    ok(kids.length === 6 && kids.every(b => b.h === at) && G.birds.find(b => b.id === h.id).h === at, 'Clover and all 6 chicks moved into the pen');
    ok(!!CM.check(s2, 0, { t: 'move', ids: [hen.id], to: at }), 'a hen with no young can\'t live there');
  }
}
(async () => {
  const br = await pw.launch(), errs = [];
  for (const [w, h] of [[393, 672], [375, 505]]) {
    const t = `${w}x${h}`, pg = await pw.page(br, w, h, true, errs); await pw.newFarm(pg, URL);
    const where = () => pg.evaluate(() => { const F = CM_UI.S.st.farms[0], c = F.birds.find(b => b.nm === 'Clover'); return { mum: c && c.h, kids: F.birds.filter(b => ['Pip', 'Dot', 'Bean', 'Fern'].includes(b.nm)).map(b => b.h), cash: F.cash, fm: F.birds.filter(b => b.fm).length }; });
    await pw.stage(pg, pw.FAMILY, { n: 4 }); const a = await where();
    await pw.thumb(pg, '#nav [data-tab="flock"]'); const open = await pw.thumb(pg, '#main [data-a="family"]');
    const sh = await pw.text(pg, '#sheet'), why = (sh.match(/Why move\?[^\n]*/) || [''])[0];
    ok(open.ok && /needs .* in (Summer|Fall)/.test(why), `${t}: the family card says why: ${why || 'nothing'}`);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/family-${t}.png` });
    const mv = await pw.thumb(pg, '#sheet [data-a="famPen"]'); const b = await where();
    ok(mv.ok && mv.swipes <= 1 && b.mum !== a.mum && b.kids.length === 4 && b.kids.every(k => k === b.mum), `${t}: one tap moved the whole family to their own pen (${mv.swipes} swipes)`);
    // back to a coop with room, from the pen
    await pw.thumb(pg, '#nav [data-tab="flock"]'); await pw.thumb(pg, '#main [data-a="family"]'); const mv2 = await pw.thumb(pg, `#sheet [data-a="famMove"][data-to="${a.mum}"]`), c = await where();
    ok(mv2.ok && c.mum === a.mum && c.kids.every(k => k === a.mum), `${t}: one tap moved them all to a coop with room`);
    // grown up: settle, or sell the group
    await pw.stage(pg, (st, F) => { const h = F.birds.find(b => b.nm === 'Clover'); for (const b of F.birds) if (b.m === h.id) { b.s = 'h'; b.a = 1; delete b.m; b.fm = h.id; } });
    await pw.thumb(pg, '#main [data-a="family"]'); const st1 = await pw.thumb(pg, '#sheet [data-a="settle"]'), d = await where();
    ok(st1.ok && d.kids.length === 4 && d.fm === 0, `${t}: grown, they settle in one tap`);
    await pw.stage(pg, (st, F) => { const h = F.birds.find(b => b.nm === 'Clover'); for (const b of F.birds) if (['Pip', 'Dot', 'Bean', 'Fern'].includes(b.nm)) b.fm = h.id; });
    await pw.thumb(pg, '#main [data-a="family"]'); const s = await pw.thumb(pg, '#sheet [data-a="famSell"]'), e = await where();
    ok(s.ok && /\$\d+/.test(s.v.text) && e.kids.length === 0 && e.cash > d.cash, `${t}: or sell as a group in one tap ("${(s.v || {}).text || ''}")`);
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 2).join(' | ')); await br.close();
  console.log(bad ? `${bad} failed` : 'regress-brood-move: all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL: crashed ' + e.message.split('\n')[0]); process.exit(1); });
