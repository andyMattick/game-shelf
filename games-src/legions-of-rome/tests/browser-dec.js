// NODE_PATH=$(npm root -g) node tests/browser-dec.js: Andy's Dec 2026 asks in the browser (static server on :8800, LR_URL).
// The ×1/×3/×5/Max picker buys several troops in one tap; generals show their names in the muster sheet; while a bot
// is buying, you can open your camp and muster (and save) before your turn. No page errors. Shots: tests/shots/dec-*.jpg.
const { chromium } = require('playwright');
const path = require('path');
const URL = process.env.LR_URL || 'http://localhost:8800/legions-of-rome/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOT = n => path.join(__dirname, 'shots', `dec-${n}.jpg`);
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
const myTurn = (p, ms) => waitFor(p, () => { const L = window.__lr, st = L.S.game; if (!st || L.R.busy()) return false; return st.phase !== 'play' || !st.players[st.turn].bot; }, null, ms || 240000);

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  try {
    const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Marcus' })); localStorage.setItem('lr:fastBots', 'true'); localStorage.setItem('lr:battleView', JSON.stringify('map')); localStorage.setItem('lr:bots', '2'); localStorage.setItem('lr:tour', JSON.stringify('done')); });
    await p.reload(); await sleep(500);
    await p.$eval('#startBots', e => e.click());
    ok(await myTurn(p, 600000), 'my first turn');
    await p.evaluate(() => { const L = window.__lr; if (L.endTour) L.endTour(); });

    // ---- buying several at a time ----
    await p.evaluate(() => { const L = window.__lr, st = L.S.game, me = st.turn; st.step = 'buy'; st.players[me].gold = 100; L.S.vCache = null; L.R.setState(null); L.onState(); });
    await sleep(600);
    ok(await p.isVisible('.shop .buyQty'), 'the buy panel has a ×1 ×3 ×5 Max picker');
    const me = await p.evaluate(() => window.__lr.S.game.turn);
    const before = await p.evaluate(me => { const L = window.__lr, st = L.S.game; return { i: L.LR.units(st, st.players[me].home, me).i, gold: st.players[me].gold, each: L.LR.price(st, 'i') }; }, me);
    await p.click('.shop .buyQty button:has-text("×5")'); await sleep(300);
    ok(/5 for \d+ T/.test(await p.textContent('.shop button[data-item="i"]')), 'the Infantry button shows the price of five');
    await p.screenshot({ path: SHOT('buy-x5'), type: 'jpeg', quality: 80 });
    await p.click('.shop button[data-item="i"]'); await sleep(1500);
    const after = await p.evaluate(me => { const L = window.__lr, st = L.S.game; return { i: L.LR.units(st, st.players[me].home, me).i, gold: st.players[me].gold }; }, me);
    ok(after.i === before.i + 5 && after.gold === before.gold - before.each * 5, `one tap bought five infantry (${before.i} → ${after.i}, ${before.gold} → ${after.gold} talents)`);
    // ---- new troops can join a general ----
    ok(!!(await p.waitForSelector('.shop .buyTo select', { state: 'attached', timeout: 8000 }).catch(() => null)), 'the buy panel asks which leader new troops join');
    const gid = await p.evaluate(me => { const L = window.__lr, st = L.S.game; return L.LR.leadersAt(st, st.players[me].home, me).find(l => l.kind === 'general' && L.LR.count(l.u || {}) < 5).id; }, me);
    await p.selectOption('.shop .buyTo select', String(gid)); await sleep(300);
    const led0 = await p.evaluate(g => window.__lr.LR.count(window.__lr.S.game.leaders[g].u || {}), gid);
    await p.click('.shop .buyQty button:has-text("×1")'); await sleep(200);
    await p.click('.shop button[data-item="i"]'); await sleep(1500);
    const led1 = await p.evaluate(g => window.__lr.LR.count(window.__lr.S.game.leaders[g].u || {}), gid);
    ok(led1 === led0 + 1, `the infantry joined the general's legion straight away (${led0} → ${led1})`);
    await p.screenshot({ path: SHOT('buy-join'), type: 'jpeg', quality: 80 });
    // ---- the arrow pad moves the map ----
    const c0 = await p.evaluate(() => { const c = window.__lr.R.cam; return JSON.stringify(c.ty || [c.tx, c.ty]); });
    await p.click('#panPad [data-pan="1,0"]'); await sleep(400);
    const c1 = await p.evaluate(() => { const c = window.__lr.R.cam; return JSON.stringify(c.ty || [c.tx, c.ty]); });
    ok(await p.isVisible('#panPad') && c0 !== c1, 'the ◀ arrow moves the map');
    await p.click('.shop .buyQty button:has-text("Max")'); await sleep(200);
    await p.click('.shop button[data-item="i"]'); await sleep(1500);
    const g2 = await p.evaluate(me => window.__lr.S.game.players[me].gold, me);
    ok(g2 < before.each, `Max spends what's left on infantry (${g2} talents left)`);

    // ---- hire a general; the Deals sheet ----
    ok(/General/.test(await p.textContent('.shop button[data-item="gen"]')), 'the buy panel offers a General');
    await p.evaluate(() => { const L = window.__lr, st = L.S.game, me = st.turn, other = st.order.find(q => q !== me);
      st.players[me].gold = 300; const G = st.leaders.find(l => l.pid === me && l.kind === 'general' && l.alive && l.loc !== st.players[me].home) || st.leaders.find(l => l.pid === me && l.kind === 'general' && l.alive);
      G.alive = false; G.held = other; G.u = { i: 0, c: 0, k: 0 }; L.S.vCache = null; L.R.setState(null); L.onState(); });
    await sleep(500);
    const n0 = await p.evaluate(() => window.__lr.LR.genCount(window.__lr.S.game, window.__lr.S.game.turn));
    await p.click('.shop button[data-item="gen"]'); await sleep(1500);
    ok(await p.evaluate(n0 => window.__lr.LR.genCount(window.__lr.S.game, window.__lr.S.game.turn) === n0 + 1, n0), 'hiring adds a general');
    await p.evaluate(() => { const L = window.__lr; document.querySelector('#diploBtn, [data-act="diplo"], button[aria-label*="iplomacy"]') ; });
    const db = await p.$('button:has-text("Diplomacy")'); if (db) await db.click(); await sleep(500);
    const deal = await p.$('.overlay [data-deal]'); ok(!!deal, 'Diplomacy has a 🤝 Deals button for each rival');
    if (deal) { await deal.click(); await sleep(500); }
    ok(await p.isVisible('.dealSheet'), 'the Deals sheet opens');
    ok((await p.$$('.dealSheet [data-ransom]')).length >= 1, 'it offers a ransom for the general they hold');
    await p.screenshot({ path: SHOT('deals'), type: 'jpeg', quality: 80 });
    const rb = await p.$('.dealSheet [data-ransom]'); if (rb) { await rb.click(); await sleep(1500); }
    const back = await p.evaluate(() => { const st = window.__lr.S.game; return st.log ? st.log.slice(0, 4).map(x => x.text || x).join(' | ') : ''; });
    console.log('      log:', back.slice(0, 300));
    await p.keyboard.press('Escape'); await sleep(300);

    // ---- the mercenary market ----
    await p.evaluate(() => { const L = window.__lr, st = L.S.game; st.players[st.turn].gold = 400; L.S.vCache = null; L.onState(); }); await sleep(500);
    await p.click('.shop button[data-item="merc"]'); await sleep(500);
    ok(await p.isVisible('.mercSheet'), 'the Mercenaries market opens');
    ok((await p.$$('.mercSheet .mercRow')).length >= 1, 'it lists the bands for hire');
    await p.screenshot({ path: SHOT('mercs'), type: 'jpeg', quality: 80 });
    const hb = await p.$('.mercSheet [data-merc]:not([disabled])');
    if (hb) { const g0 = await p.evaluate(() => window.__lr.S.game.players[window.__lr.S.game.turn].gold); await hb.click(); await sleep(1500); const g1 = await p.evaluate(() => window.__lr.S.game.players[window.__lr.S.game.turn].gold); ok(g1 < g0, `hiring a band is paid for (${g0} → ${g1})`); }
    else { await p.keyboard.press('Escape'); }

    // ---- mustering early, while a bot buys ----
    const st0 = await p.evaluate(() => { const L = window.__lr, st = L.S.game, me = L.S.viewer, bot = st.order.find(q => st.players[q].bot && !st.players[q].out);
      st.turn = bot; st.oi = st.order.indexOf(bot); st.step = 'buy'; st.players[bot].gold = 0; L.S.vCache = null; L.R.setState(null); L.onState(); clearTimeout(L.S.botT); setTimeout(() => clearTimeout(L.S.botT), 0); return { me, bot }; });
    await sleep(800); await p.evaluate(() => clearTimeout(window.__lr.S.botT));
    ok(await p.isVisible('#earlyMuster'), 'while a bot buys, the hint offers "Muster my camp"');
    await p.screenshot({ path: SHOT('early-hint'), type: 'jpeg', quality: 80 });
    await p.evaluate(() => clearTimeout(window.__lr.S.botT));
    await p.click('#earlyMuster'); await sleep(700);
    const sheet = await p.evaluate(() => { const o = document.querySelector('.overlay'); return o ? o.textContent : ''; });
    ok(/General [A-Z][a-z]+/.test(sheet), 'the muster sheet names the generals: ' + (sheet.match(/General [A-Z][a-z]+/g) || []).slice(0, 3).join(', '));
    ok(!/General \d/.test(sheet), 'no "General 1, 2…" left');
    ok(!(await p.$('.overlay [data-march]')), 'no March button before your turn');
    await p.screenshot({ path: SHOT('early-muster'), type: 'jpeg', quality: 80 });
    const fill = await p.$('.overlay [data-fill]');
    ok(!!fill, 'Fill up works before your turn');
    if (fill) { await fill.click(); await sleep(200); }
    await p.evaluate(() => clearTimeout(window.__lr.S.botT));
    const saveB = await p.$('.overlay button:has-text("Save armies")');
    ok(!!saveB, 'Save armies is offered');
    if (saveB) { await saveB.click(); await sleep(800); }
    const led = await p.evaluate(me => { const L = window.__lr, st = L.S.game; return st.leaders.filter(l => l.pid === me && l.alive).reduce((s, l) => s + L.LR.count(l.u || {}), 0); }, st0.me);
    ok(led > 0, `the early muster saved (${led} troops now led)`);
    // (the bot carries on with its turn once the muster is saved; the engine test checks a muster never changes the turn)
  } finally { await b.close(); }
  ok(!errs.length, 'no page errors ' + JSON.stringify(errs.slice(0, 3)));
  console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
