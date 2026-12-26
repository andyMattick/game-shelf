// A first-time player's game on a phone, 2026-12-25 (findings L8, L9, L10, L11, L15, L17, L20; the picture judge's 1 and 16):
//   L8  the market trip is the same four presses on one page about fifteen screens long, and the fixed rows above and
//       below it take half the phone. Words never explained: pullet, sexed, Sex-link, broody, cockerel, Barnyard mix.
//   L9  the market said "room for 10 chicks in the brooder"; at home they needed coop room that night.
//   L10 "Process her ($3)": paid or earned? What happens to her?
//   L11 "at $6 –; after that $2": a stray dash.
//   L15 the fair never says what a ribbon pays.
//   L17 "+3" offered with fewer than 3 left; the tip "Tap a bird to meet her" stays on the Market tab.
//   L20 "Hatching: on / off": which is better for me?
// The rule each became (red first, pipeline/briefs/13), on a phone of 390x844:
//   usual   one button on the first screen of the market sells the eggs and buys the feed tonight needs
//   short   the market page is 5 screens or fewer, with "Sell eggs" and "Feed" open
//   room    the page gets 60% or more of the screen height at the market
//   dash    no "–;" and no " ;" in the market's words
//   words   a word list a tap away explains the six words
//   chicks  where chicks are sold, the page says how much coop room they need tonight and how much there is
//   plus3   no "+N" button for more than are left
//   process the button says what happens and that you get the money
//   prize   the Fair tab names what 1st and 2nd pay
//   hatch   the hatching switch says which to pick in a first game
//   tip     the "Tap a bird" tip is not on the Market tab
// node tests/regress-market-trip.js [shots dir]
const pw = require('./pw'), { serve } = require('./serve');
const SHOTS = process.argv[2];
let fails = 0; const ok = (k, c, m) => { if (!c) { fails++; console.log(`FAIL: ${k}: ${m}`); } else console.log(`ok    ${k}`); };
(async () => {
  const srv = await serve(), br = await pw.launch(), errs = [];
  try {
    const pg = await pw.page(br, 390, 844, true, errs);
    const shot = async n => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${n}.png` }); };
    // a first game, as a new player gets it (the first-game notes are on)
    await pg.goto(srv.url); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); }); await pg.reload();
    await pg.tap('[data-a="setup"]'); await pg.tap('[data-a="begin"]'); await pg.waitForSelector('#big [data-a="next"]'); await pg.tap('#big [data-a="next"]');
    await pg.waitForFunction(() => CM_UI.myTurn(), null, { timeout: 30000 });
    const tour = await pg.$('#coach:not([hidden]) [data-a="tourEnd"]'); if (tour) await tour.tap();
    await pg.evaluate(() => CM_UI.act({ t: 'collect', how: 'all' }));
    // the Fair tab and the Flock tab
    await pg.tap('#nav [data-tab="fair"]'); await pg.waitForTimeout(100);
    const fair = await pw.text(pg, '#main');
    ok('prize: the Fair tab names what a ribbon pays', /1st[^.]{0,20}\$\d+/.test(fair) && /2nd[^.]{0,20}\$\d+/.test(fair), 'no "1st … $" and "2nd … $"');
    await pg.tap('#nav [data-tab="flock"]'); await pg.waitForTimeout(100);
    const plan = await pw.text(pg, '#main .plan');
    ok('hatch: which to pick', /first game/i.test(plan), `"${plan.replace(/\s+/g, ' ').slice(0, 120)}"`);
    const bird = await pg.evaluate(() => { const b = CM_UI.S.st.farms[0].birds.find(b => b.s === 'h'); b.a = 3; CM_UI.render(); return b.id; });
    await pg.evaluate(id => document.querySelector(`[data-a="bird"][data-id="${id}"]`).click(), bird); await pg.waitForTimeout(150);
    const proc = await pw.text(pg, '#sheet [data-a="processAsk"]');
    ok('process: what happens, and who pays', /you get \$\d+/i.test(proc) && /table|meat|pot/i.test(proc), `"${proc}"`);
    await pg.evaluate(() => CM_UI.closeSheet());
    // the market
    await pg.tap('#nav [data-tab="market"]'); await pg.waitForTimeout(100);
    ok('tip: not on the Market tab', !/Tap a bird to meet her/.test(await pw.text(pg, '#sub')), 'the tip "Tap a bird to meet her" is above the market');
    await pg.tap('[data-a="go"]'); await pg.waitForTimeout(200); await shot('market');
    const m = await pg.evaluate(() => { const e = document.getElementById('main'); return { h: e.clientHeight, page: e.scrollHeight, txt: e.innerText }; });
    ok('room: the page gets 60% of the screen', m.h >= 0.6 * 844, `${m.h} of 844 px (${Math.round(100 * m.h / 844)}%)`);
    ok('short: 5 screens or fewer', m.page <= 5 * m.h, `${m.page} px is ${(m.page / m.h).toFixed(1)} screens of ${m.h} px`);
    const open = await pg.evaluate(() => ['Sell eggs', 'Feed'].map(t => { const h = [...document.querySelectorAll('#main h3, #main summary')].find(x => x.textContent.indexOf(t) >= 0); const d = h && h.closest('details'); return !!h && (!d || d.open); }));
    ok('short: Sell eggs and Feed are open', open.every(Boolean), JSON.stringify(open));
    ok('dash: no stray dash', !/–;| ;/.test(m.txt), (m.txt.match(/.{20}(–;| ;).{12}/) || [''])[0]);
    const w = await pg.$('#main [data-a="words"]'); if (w) { await w.scrollIntoViewIfNeeded(); await w.tap(); await pg.waitForTimeout(150); }
    const words = await pw.text(pg, '#sheet'), miss = ['pullet', 'cockerel', 'broody', 'Sex-link', 'sexed', 'Barnyard mix'].filter(x => !new RegExp(x, 'i').test(words));
    ok('words: a word list', !!w && !miss.length, w ? `missing: ${miss.join(', ')}` : 'no word list button on the market page');
    await pg.evaluate(() => CM_UI.closeSheet());
    const plus = await pg.evaluate(() => { const bad = []; document.querySelectorAll('#main details').forEach(d => { d.open = true; }); for (const r of document.querySelectorAll('#main .buyrow')) { const left = +((r.textContent.match(/(\d+) left/) || [])[1] || 99); for (const b of r.querySelectorAll('button[data-a="buy"]')) if (+b.dataset.n > left) bad.push(`${b.textContent} with ${left} left`); } return bad; });
    ok('plus3: never more than are left', !plus.length, plus.slice(0, 3).join('; '));
    // chicks: a brooder at home, the coop nearly full
    await pg.evaluate(() => { const st = CM_UI.S.st, F = st.farms[0]; F.lot['0,0'] = { k: 'brooder', lock: 0 }; F.cash = 90; CM_UI.U.btab = 'chick'; CM_UI.render(); });
    const ch = await pg.evaluate(() => { const e = document.querySelector('#main .chickroom'); return e ? e.textContent : ''; });
    ok('chicks: coop room tonight is said where they are sold', /tonight/i.test(ch) && /place/i.test(ch) && /coop/i.test(ch), `"${ch.slice(0, 120)}"`);
    // the usual trip in one press, on the first screen
    await pg.evaluate(() => { document.getElementById('main').scrollTop = 0; });
    const u = await pw.seen(pg, '#main [data-a="usual"]');
    const before = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; return { eggs: CM.eggTotal(F), feed: F.feed, need: CM.feedNeed(F, CM_UI.S.st.t), cash: F.cash }; });
    if (u.on) await pg.tap('#main [data-a="usual"]'); await pg.waitForTimeout(200);
    const after = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; return { eggs: CM.eggTotal(F), feed: F.feed, need: CM.feedNeed(F, CM_UI.S.st.t), cash: F.cash }; });
    ok('usual: one press on the first screen', u.there && u.on && u.h >= 44 && before.eggs >= 12 && after.eggs < 12 && after.feed >= after.need, `button ${JSON.stringify({ there: u.there, on: u.on })}; eggs ${before.eggs} → ${after.eggs}, feed ${after.feed} of ${after.need}`); await shot('market-after-usual');
    ok('no page errors', !errs.length, errs.join('; '));
  } finally { await br.close(); srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
