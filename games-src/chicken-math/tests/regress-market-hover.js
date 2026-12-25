// Regression (red first): info cards on the market's birds.
// Andy, Dec 21, 2026: "and mousing over chickens at the market should give info as well".
// The rules this test holds the game to:
//   1. Desktop: hovering a bird row's portrait or name shows an info card (#hovercard) with the breed's name and the
//      eggs a season; it stays on screen and never covers that row's buy buttons; moving to the next row swaps the card
//      without it closing in between; keyboard focus on the row's ⓘ shows it too.
//   2. Hovering a bird in the tab's picture shows a card for that bird.
//   3. Phone: a tap on a row's ⓘ shows the card and buys nothing; a second tap, or a tap away, closes it.
// node tests/regress-market-hover.js [url]
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8827/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const overlap = (a, b) => a && b && !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);

(async () => {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); return end(); }
  const shots = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/farmhands';
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    await pw.newFarm(pg, URL);
    await pg.evaluate(() => { CM_UI.S.st.farms[0].cash = 200; CM_UI.render(); });
    await pw.press(pg, '[data-a="tab"][data-tab="market"]', mobile);
    await pw.press(pg, '#main [data-a="go"]', mobile);
    await pw.press(pg, '[data-a="btab"][data-btab="hens"]', mobile);
    const rows = await pg.$$('#main .birds .buyrow');
    if (!rows.length) { fail(`${tag}: no bird rows on the Hens tab`); await pg.close(); continue; }
    await rows[0].scrollIntoViewIfNeeded();
    const card = () => pg.evaluate(() => { const c = document.getElementById('hovercard'); if (!c || c.hidden || getComputedStyle(c).display === 'none') return null; const r = c.getBoundingClientRect(); return { txt: c.innerText, x: r.x, y: r.y, width: r.width, height: r.height }; });
    const breedOf = i => pg.evaluate(i => document.querySelectorAll('#main .birds .buyrow')[i].dataset.breed, 0);
    if (!mobile) {
      const hv0 = await rows[0].$('.hv'); if (hv0) await hv0.hover(); else fail(`${tag}: a bird row has no portrait or name to hover (.hv)`);
      await pg.waitForTimeout(150);
      const c = await card(), br0 = await breedOf(0);
      if (!c) fail(`${tag}: hovering a bird row's portrait shows no card`);
      else {
        const bn = await pg.evaluate(k => CM.BREED[k] && CM.BREED[k].n, br0);
        if (!bn || c.txt.indexOf(bn) < 0) fail(`${tag}: the card doesn't name the breed (${bn}): ${c.txt.slice(0, 80)}`);
        if (!/eggs? a season/i.test(c.txt)) fail(`${tag}: the card doesn't give eggs a season: ${c.txt.slice(0, 120)}`);
        if (c.x < 0 || c.y < 0 || c.x + c.width > w || c.y + c.height > h) fail(`${tag}: the card runs off the screen (${JSON.stringify(c)})`);
        const btns = await pg.evaluate(() => { const r = document.querySelector('#main .birds .buyrow .btns').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
        if (overlap(c, btns)) fail(`${tag}: the card covers the row's buy buttons`);
        else ok(`${tag}: hover shows ${bn}, eggs a season, on screen, clear of the buttons`);
        await pg.screenshot({ path: `${shots}/market-hover-${tag}-row.png` });
      }
      // to the next row: the card swaps, it doesn't close between
      if (rows.length > 1) {
        await pg.evaluate(() => { window.__hcClosed = 0; const c = document.getElementById('hovercard'); if (c) new MutationObserver(() => { if (c.hidden) window.__hcClosed++; }).observe(c, { attributes: true }); });
        const hv1 = await rows[1].$('.hv'); if (hv1) { await hv1.scrollIntoViewIfNeeded(); await hv1.hover(); } await pg.waitForTimeout(150);
        const flick = await pg.evaluate(() => window.__hcClosed), c2 = await card();
        if (!c2) fail(`${tag}: no card on the second row`); else if (flick) fail(`${tag}: the card closed between rows (${flick} times)`); else ok(`${tag}: row to row, the card swaps without closing`);
      }
      // a bird in the picture
      const sb = await pg.$('#main .bpic [data-hv]');
      if (!sb) fail(`${tag}: the birds in the tab's picture have no info`);
      else { await sb.hover(); await pg.waitForTimeout(150); const c3 = await card(); if (!c3) fail(`${tag}: hovering a bird in the picture shows no card`); else ok(`${tag}: a bird in the picture shows its card`); await pg.screenshot({ path: `${shots}/market-hover-${tag}-scene.png` }); }
      // keyboard focus
      await pg.mouse.move(2, h - 2); await pg.waitForTimeout(150);
      if (await pg.$('#main .birds .buyrow [data-a="info"]')) await pg.focus('#main .birds .buyrow [data-a="info"]'); await pg.waitForTimeout(150);
      if (!(await card())) fail(`${tag}: keyboard focus on ⓘ shows no card`); else ok(`${tag}: keyboard focus shows the card`);
    } else {
      const cash0 = await pg.evaluate(() => CM_UI.S.st.farms[0].cash), n0 = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.length);
      if (!(await pw.press(pg, '#main .birds .buyrow [data-a="info"]', mobile))) fail(`${tag}: no ⓘ on a bird row`);
      await pg.waitForTimeout(150);
      const c = await card();
      const cash1 = await pg.evaluate(() => CM_UI.S.st.farms[0].cash), n1 = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.length);
      if (!c) fail(`${tag}: tapping ⓘ shows no card`);
      else if (!/eggs? a season/i.test(c.txt)) fail(`${tag}: the card doesn't give eggs a season`);
      else if (c.x < 0 || c.x + c.width > w || c.y < 0 || c.y + c.height > h) fail(`${tag}: the card runs off the screen`);
      else ok(`${tag}: tapping ⓘ shows the card`);
      if (cash1 !== cash0 || n1 !== n0) fail(`${tag}: tapping ⓘ bought something (cash ${cash0} → ${cash1})`); else ok(`${tag}: and buys nothing`);
      await pg.screenshot({ path: `${shots}/market-hover-${tag}-tap.png` });
      await pw.press(pg, '#main .birds .buyrow [data-a="info"]', mobile); await pg.waitForTimeout(150);
      if (await card()) fail(`${tag}: a second tap on ⓘ doesn't close the card`); else ok(`${tag}: a second tap closes it`);
      await pw.press(pg, '#main .birds .buyrow [data-a="info"]', mobile); await pg.waitForTimeout(100);
      await pg.touchscreen.tap(w / 2, 60); await pg.waitForTimeout(150);
      if (await card()) fail(`${tag}: a tap away doesn't close the card`);
    }
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
  end();
})();
function end() { console.log(fails.length ? `\nregress-market-hover: ${fails.length} failed` : '\nregress-market-hover: all passed'); process.exit(fails.length ? 1 : 0); }
