// Regression (red first). Dec 22, 2026: inside the shelf, with the browser's own bars, a phone gives the game about
// 393x672, not the 844 the other checks use; the smallest is 375x505. At both, on your turn:
//   1. the whole page never scrolls or spills sideways; the season button and every tab are fully on screen
//   2. the part between the bars is at least 40% of the screen, and the coop on your lot is in it without scrolling
//   3. each tab starts with its heading, and something to do or read on it, on screen
//   4. at market the way home is on screen; a bird's card opens on screen with its close button
// Measured on screen: nothing is scrolled into view first.  node tests/regress-phone-fit.js [url] [shots dir]
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8817/games-src/chicken-math/index.html', SHOTS = process.argv[3];
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) bad++; };
const fits = pg => pg.evaluate(() => { const out = []; for (const s of ['#endbar .btn', ...[...document.querySelectorAll('#nav button')].map(b => `#nav [data-tab="${b.dataset.tab}"]`)]) { const e = document.querySelector(s); if (!e) continue; const r = e.getBoundingClientRect(); if (r.bottom > innerHeight + 1 || r.top < 0 || r.right > innerWidth + 1 || r.height < 44 || e.scrollWidth > e.clientWidth + 1) out.push(s); }
  const d = document.documentElement; if (d.scrollWidth > innerWidth + 1) out.push('sideways'); if (d.scrollHeight > innerHeight + 1) out.push('page scrolls'); return out; });
(async () => {
  const br = await pw.launch(), errs = [];
  for (const [w, h] of [[393, 672], [375, 505]]) {
    const t = `${w}x${h}`, pg = await pw.page(br, w, h, true, errs); await pw.newFarm(pg, URL);
    const cut = [];
    const lot = await pg.evaluate(() => { const m = document.getElementById('main').getBoundingClientRect(), S = CM_UI.S.st, F = S.farms[0], k = CM.homes(F)[0].key, svg = document.querySelector('#main .lotbox svg'), e = svg.querySelector(`[data-k="${k}"]`), r = (e || svg).getBoundingClientRect(); return { share: m.height / innerHeight, coop: !!e && r.top >= m.top - 1 && r.bottom <= m.bottom + 1, size: Math.round(r.width) }; });
    ok(lot.share >= 0.4, `${t}: ${Math.round(100 * lot.share)}% of the screen is the farm`); ok(lot.coop && lot.size >= 40, `${t}: your coop is on screen without scrolling (${lot.size}px)`);
    for (const k of ['lot', 'flock', 'market', 'fair', 'board', 'rivals']) { await pg.evaluate(k => { const b = document.querySelector(`#nav [data-tab="${k}"]`); if (b) b.click(); }, k); await pg.waitForTimeout(80); for (const x of await fits(pg)) cut.push(`${k} ${x}`); if (k !== 'lot') { const hd = await pw.seen(pg, '#main h2'); if (!hd.on) cut.push(k + ' heading'); } }
    ok(!cut.length, `${t}: the bars, tabs and headings are whole on every tab${cut.length ? ' (not: ' + cut.slice(0, 6).join(', ') + ')' : ''}`);
    await pg.evaluate(() => document.querySelector('#nav [data-tab="market"]').click()); const d = await pw.seen(pg, '#main [data-a="go"]'); ok(d.on, `${t}: Drive to market is on screen on the Market tab`);
    await pg.evaluate(() => document.querySelector('#main [data-a="go"]').click()); await pg.waitForTimeout(300); const a = await pw.seen(pg, '#endbar [data-a="driveHome"], #endbar .btn'); ok(a.on && /home/i.test(a.text), `${t}: at market, the way home is on screen`);
    await pg.evaluate(() => document.querySelector('#endbar .btn').click()); await pw.toMyTurn(pg);
    await pg.evaluate(() => { document.querySelector('#nav [data-tab="flock"]').click(); document.querySelector('#main [data-a="bird"]').click(); }); await pg.waitForTimeout(350); const c = await pw.seen(pg, '#sheet [data-a="close"]'); ok(c.on, `${t}: a bird's card opens with its close button on screen`);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/card-${t}.png` });
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 2).join(' | ')); await br.close();
  console.log(bad ? `${bad} failed` : 'regress-phone-fit: all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL: crashed ' + e.message.split('\n')[0]); process.exit(1); });
