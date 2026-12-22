// Regression (red first). Andy, Dec 22, 2026: "it's hard to find contracts and the new properties for sale."
//   1. from Spring of year 1 the Board is on the bottom bar of every tab, on screen without scrolling, marked "new"
//   2. one tap opens it: contracts, farms for sale and who's buying each have a button at the top; signing works there
//   3. it always says where farms for sale are: only in Eternal, from Spring of year 2; then it lists them, buyable
//   4. once looked at, the mark is a count of what is still open; it is "new" again next Spring, and after a reload
// node tests/regress-board.js [url] [shots dir]
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8817/games-src/chicken-math/index.html', SHOTS = process.argv[3];
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) bad++; };
const TAB = '#nav [data-tab="board"]';
(async () => {
  const br = await pw.launch(), errs = [];
  for (const [w, h] of [[393, 672], [375, 505]]) {
    const t = `${w}x${h}`, pg = await pw.page(br, w, h, true, errs); await pw.newFarm(pg, URL);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/lot-${t}.png` });
    const off = []; for (const k of ['lot', 'flock', 'market', 'rivals']) { await pw.thumb(pg, `#nav [data-tab="${k}"]`); const v = await pw.seen(pg, TAB); if (!v.on || !/new/.test(v.text)) off.push(k); }
    ok(!off.length, `${t}: the Board, marked new, is on screen on every tab${off.length ? ' (not on: ' + off + ')' : ''}`);
    const go = await pw.thumb(pg, TAB); if (!go.ok) { ok(false, `${t}: no Board to open`); continue; }
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/board-${t}.png` });
    const top = await pg.evaluate(() => [...document.querySelectorAll('.boardtop .btn')].map(e => { const r = e.getBoundingClientRect(); return { t: e.innerText.replace(/\s+/g, ' '), on: r.bottom <= document.getElementById('main').getBoundingClientRect().bottom && r.height >= 40 }; }));
    ok(top.length === 3 && top.every(x => x.on) && /Contracts: \d/.test(top[0].t), `${t}: on top, without scrolling: ${top.map(x => x.t).join(' | ')}`);
    ok(/only in an Eternal game.*each Spring from year 2/.test((await pw.text(pg, '#farmsale')).replace(/\s+/g, ' ')), `${t}: a 3-year game says where farms for sale are`);
    const sg = await pw.thumb(pg, '#ctrs [data-a="ctrSign"]:not([disabled])'); ok(sg.ok && await pg.evaluate(() => CM.signedN(CM_UI.S.st, CM_UI.S.st.farms[0])) === 1, `${t}: signed a contract there (${sg.swipes} swipes)`);
    const v = await pw.seen(pg, TAB); ok(/1/.test(v.text) && !/new/.test(v.text), `${t}: looked at, the mark counts what is open ("${v.text}")`);
    // Eternal, Spring of year 2: two farms come up
    await pw.stage(pg, (st, F, CM) => { st.eternal = true; st.end = 9999; });
    ok(/first run-down farms come up for sale in Spring of year 2/.test(await pw.text(pg, '#farmsale')), `${t}: Eternal, year 1: it says when the first come`);
    for (let i = 0; i < 4; i++) { await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; F.cash = 400; F.next = null; F.dens = []; F.feed = 8; CM_UI.act({ t: 'end', skip: [] }); }); await pw.toMyTurn(pg); await pg.evaluate(() => { const x = document.querySelector('#sheet:not([hidden]) [data-a="close"]'); if (x) x.click(); }); }
    const n = await pw.seen(pg, TAB); ok(n.on && /new/.test(n.text), `${t}: Spring of year 2, the Board is new again ("${n.text}")`);
    await pw.thumb(pg, TAB); await pw.thumb(pg, '.boardtop [data-to="farmsale"]'); const buy = await pw.seen(pg, '#farmsale');
    ok(/Farms for sale 2 now/.test(buy.text), `${t}: two farms listed (${(buy.text || 'nothing').slice(0, 60)})`);
    const f = await pw.thumb(pg, '#farmsale .deal .btn:not([disabled])'); ok(f.ok, `${t}: a farm can be bought from here`);
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 2).join(' | ')); await br.close();
  console.log(bad ? `${bad} failed` : 'regress-board: all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL: crashed ' + e.message.split('\n')[0]); process.exit(1); });
