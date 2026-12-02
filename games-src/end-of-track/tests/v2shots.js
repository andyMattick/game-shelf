// NODE_PATH=$(npm root -g) node tests/v2shots.js [desktop|phone|both]: the v2 pictures (route choices, the land, the
// money panel, the advice line, the tour) in tests/shots/v2-<size>-*.jpg, and checks that each view is on screen.
const H = require('./helpers.js');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const shot = (p, kind, name) => p.screenshot({ path: `${__dirname}/shots/v2-${kind}-${name}.jpg`, type: 'jpeg', quality: 80 });
async function run(kind) {
  const phone = kind === 'phone', b = await H.launch(), errs = [];
  try {
    const ctx = await b.newContext(phone ? H.PHONE : H.DESK), p = await ctx.newPage(); H.watch(p, errs, kind);
    await p.addInitScript(() => { window.ET_TEST_SPEED = 0.1; });
    await H.start(p, 4, 'E1', 'standard', { 'et:fastBots': true });
    await H.waitFor(p, () => !!document.querySelector('#copts button'), null, 40000);
    // play on to the high plains below the Rockies, then forget the route so the choices show
    await H.ffwd(p, 'st.round >= 7 && ET.actor(st) === 0 && st.turn.step === "act" && !st.players[0].job', 8000);
    await p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); const L = window.__et, st = L.S.game; st.players[0].plan = null; st.v++; L.S.tab = 'build'; L.S.showRoutes = false; L.onState(); L.renderTabs(); });
    await H.idle(p);
    const ro = await p.evaluate(() => { const r = window.__et.myOptions(); return r && r.opts.map(o => ({ id: o.id, hexes: o.hexes, unsc: o.unscouted, name: o.name })); });
    ok(ro && ro.length >= 2, `${kind}: route choices on the board (${ro && ro.map(o => o.id + ' ' + o.name).join('; ')})`);
    // scout the route with most unscouted hexes: the finds show as icons
    const tgt = ro.slice().sort((a, b) => b.unsc - a.unsc)[0];
    await p.evaluate(h => { const L = window.__et; L.S.game.turn.sp = Math.max(L.S.game.turn.sp, 4); L.commit(0, { t: 'scout', hex: h }); }, tgt.hexes[Math.min(tgt.hexes.length - 1, 5)]);
    await H.idle(p); await H.sleep(300);
    await p.evaluate(hs => { const L = window.__et; L.R.focusTurn(hs); }, ro.flatMap(o => o.hexes)); await H.sleep(2200);
    ok(await p.evaluate(() => !!document.getElementById('routeBox') && document.querySelectorAll('#routeBox .ropt').length >= 2), `${kind}: the Build tab lists the route choices`);
    await shot(p, kind, '01-route-choices');
    // the land close up: grade colours and feature icons along the routes
    await p.evaluate(([h, f]) => window.__et.R._debug.viewHex(h, f, 0.5, 0.95), [tgt.hexes[Math.min(tgt.hexes.length - 1, 4)], phone ? 0.16 : 0.12]); await H.sleep(2500);
    await shot(p, kind, '02-terrain-close');
    // a hover card with the cost breakdown
    const hx = tgt.hexes[Math.min(tgt.hexes.length - 1, 3)];
    await p.evaluate(h => { const L = window.__et; L.showCard(L.hexCard(h), null, null, true); }, hx); await H.sleep(300);
    ok(await p.evaluate(() => /To build, about/.test(document.getElementById('card').textContent) && /Grade/.test(document.getElementById('card').textContent)), `${kind}: the hex card shows grade, ground, water and the cost breakdown`);
    await shot(p, kind, '03-hex-card');
    await p.evaluate(() => window.__et.hideCard());
    // the comparison
    await p.evaluate(() => window.__et.compareSheet()); await H.sleep(300);
    ok(await p.evaluate(() => /Compare the routes/.test(document.getElementById('overlayRoot').textContent) && document.querySelectorAll('.tbl.cmp th').length >= 10), `${kind}: the route comparison sheet`);
    await shot(p, kind, '04-route-compare');
    await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    // the money panel
    await p.click('#dtabs button[data-tab=money]'); await H.sleep(300);
    ok(await p.evaluate(() => /Payday at the end of this round/.test(document.getElementById('moneyBox').textContent) && document.querySelectorAll('#waysBox .btn.way').length >= 3), `${kind}: the money panel: forecast, sources, ways to raise money`);
    if (phone) await p.evaluate(() => { document.getElementById('dock').scrollTop = 0; });
    await shot(p, kind, '05-money-panel');
    if (phone) { await p.evaluate(() => document.getElementById('waysBox').scrollIntoView()); await H.sleep(200); await shot(p, kind, '05b-money-ways'); }
    // the advice line
    await p.click('#dtabs button[data-tab=build]'); await H.sleep(300);
    const adv = await p.evaluate(() => { const e = document.getElementById('coachLine'); return e && !e.classList.contains('hidden') ? e.textContent : ''; });
    ok(/💡/.test(adv), `${kind}: the advice line (${adv.slice(0, 90)})`);
    await p.evaluate(() => window.__et.R.home()); await H.sleep(1500);
    await shot(p, kind, '06-advice-line');
    // a tour step
    await p.evaluate(() => window.__et.startTour()); await H.sleep(200);
    for (let i = 0; i < 3; i++) { await p.click('#coach [data-next]'); await H.sleep(250); }
    await H.sleep(1800);
    ok(await p.evaluate(() => document.getElementById('coach').dataset.step === 'routes' && !!document.querySelector('.coachHi')), `${kind}: a tour step with its target lit`);
    await shot(p, kind, '07-tour-step');
    // the rest of the tour (steps 4 to 10), to the end: every step opens its tab and lights something, no errors
    const seen = [];
    for (let i = 0; i < 12; i++) { const id = await p.evaluate(() => { const c = document.getElementById('coach'); return c.classList.contains('hidden') ? null : c.dataset.step; }); if (!id) break; seen.push(id + (await p.evaluate(() => document.querySelector('.coachHi') ? '' : '(no target)'))); await p.click('#coach [data-next]'); await H.sleep(250); }
    ok(seen.join() === (await p.evaluate(() => window.__et.Help.TOUR.slice(3).map(t => t.id).join())) && !seen.some(x => /no target/.test(x)) && await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && JSON.parse(localStorage.getItem('et:tour')) === 'done'), `${kind}: the tour runs through all its steps and closes (${seen.join(', ')})`);
    // a new player: the tour starts by itself on the first game (and can be skipped)
    const q = await ctx.newPage(); H.watch(q, errs, kind + '-new');
    await q.addInitScript(() => { window.ET_TEST_SPEED = 0.1; });
    await q.goto(H.URL); await q.evaluate(() => { localStorage.clear(); localStorage.setItem('et:count', '2'); }); await q.reload(); await H.sleep(400); await q.click('#startBots');
    await H.waitFor(q, () => !!document.querySelector('#copts button'), null, 40000); await q.click('#copts button:not([disabled])');
    ok(await H.waitFor(q, () => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'railhead', null, 30000), `${kind}: a new player's first game opens the guided tour`);
    await q.click('#coach [data-skip]'); await H.sleep(300);
    ok(await q.evaluate(() => document.getElementById('coach').classList.contains('hidden') && JSON.parse(localStorage.getItem('et:tour')) === 'done'), `${kind}: Skip tour closes it for good (☰ and How to play still offer it)`);
    await q.click('#menuBtn'); await H.sleep(200); ok(await q.evaluate(() => !!document.getElementById('mTour') && !!document.getElementById('mCoach') && !!document.getElementById('mSuggest')), `${kind}: the menu offers the tour, the advice line and the suggestion`);
    await q.close();
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 6).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  if (which !== 'phone') await run('desktop');
  if (which !== 'desktop') await run('phone');
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
