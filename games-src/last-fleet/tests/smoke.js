// NODE_PATH=$(npm root -g) node tests/smoke.js [desktop|phone|both]: play Last Fleet by tapping like a person: tap a
// gold-ringed system on the map and jump from its card, land troopers from the Worlds tab (the landing sheet), look at
// the Station and Rivals tabs, end the turn and watch the bots, open the log, the Swarm sheet, the menu and How to
// play; then a few rounds on autopilot, and a game fast-forwarded to its end sheet (one result). No page errors.
const H = require('./helpers.js');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
async function run(kind) {
  const phone = kind === 'phone', b = await H.launch(), errs = [];
  try {
    const ctx = await b.newContext(phone ? H.PHONE : H.DESK), p = await ctx.newPage(); H.watch(p, errs, kind);
    await p.addInitScript(() => { window.LF_TEST_SPEED = 0.15; window.__results = 0; window.addEventListener('arcade:result', () => window.__results++); });
    await H.start(p, 3, 'short', { 'lf:fastBots': true });
    ok(await H.myTurn(p, 120000), `${kind}: the game starts and comes to my turn`);
    ok(await p.evaluate(() => window.__lf.S.game.turn.step === 'jump' && document.querySelectorAll('.jumps button').length > 1), `${kind}: the dock offers jumps`);
    // tap the target system on the map, then Jump from its card
    const to = await p.evaluate(() => { const L = window.__lf, st = L.S.game, s = st.stations[st.turn.sid]; return L.LF.reach(st, s.sys).find(o => o.d === 1 && o.to !== 0).to; });
    await p.evaluate(to => window.__lf.R.flySys(to), to); await H.sleep(2500);
    const xy = await H.pt(p, 'sys', to); await H.tapAt(p, xy, phone); await H.sleep(600);
    let jumped = false; const jb = await p.$('#card button:has-text("Jump here")');
    if (jb) { await jb.click(); jumped = true; } else { await p.click(`.jumps button:not([disabled])`); }
    await H.idle(p);
    ok(await p.evaluate(() => window.__lf.S.game.turn.step === 'act'), `${kind}: the station jumped (${jumped ? 'from the system card' : 'from the dock'})`);
    // land troopers from the Worlds tab
    const land = await p.$('#panel .prow button:has-text("Land"):not([disabled])');
    ok(!!land, `${kind}: the Worlds tab offers a landing`);
    if (land) { await land.click(); await H.sleep(300); ok(await p.evaluate(() => !!document.querySelector('#overlayRoot .ctr')), `${kind}: the landing sheet has counters`); const go = await p.$('#dgo:not([disabled])'); if (go) await go.click(); else await p.click('#overlayRoot [data-close]'); await H.idle(p); }
    ok(await p.evaluate(() => window.__lf.S.game.fxq.some(f => f.kind === 'drop' && f.pid === 0)), `${kind}: ships landed`);
    for (const t of ['station', 'worlds']) { const tb = await p.$(`#dtabs button[data-tab=${t}]`); if (tb) { await tb.click(); await H.sleep(200); } }
    ok(await p.evaluate(() => document.querySelectorAll('#panel *').length > 5), `${kind}: the dock tabs render`);
    // a world's card from its info button
    const info = await p.$('#panel .prow button:has-text("ⓘ")'); if (info) { await info.click(); await H.sleep(800); ok(await p.evaluate(() => !document.getElementById('card').classList.contains('hidden')), `${kind}: a world's info card opens`); await p.evaluate(() => window.__lf.hideCard()); }
    await p.screenshot({ path: `${__dirname}/shots/smoke-${kind}-turn.jpg`, type: 'jpeg', quality: 78 });
    await p.click('#endTurn'); ok(await H.myTurn(p, 600000), `${kind}: the bots play and it comes back to me`);
    await p.click('#logBtn'); await H.sleep(300); ok(await p.evaluate(() => document.querySelectorAll('#log div').length > 5), `${kind}: the fleet log fills`); await p.click('#logX');
    await p.click('#statSwarm'); await H.sleep(200); ok(await p.evaluate(() => /Outbreaks/.test(document.querySelector('#overlayRoot').textContent) && /Discard/.test(document.querySelector('#overlayRoot').textContent)), `${kind}: the Swarm sheet shows the outbreak meter and the discard pile`); await p.click('#overlayRoot [data-close]');
    await p.click('#menuBtn'); await p.click('#mRules'); await H.sleep(200); ok(await p.evaluate(() => /How to play/.test(document.querySelector('#overlayRoot').textContent)), `${kind}: How to play opens`); await p.click('#overlayRoot [data-close]');
    // a few rounds on autopilot
    await H.autopilot(p, true); const r0 = await p.evaluate(() => window.__lf.S.game.round);
    ok(await H.waitFor(p, r0 => window.__lf.S.game.round >= r0 + 2 || window.__lf.S.game.phase !== 'play', r0, 600000), `${kind}: two more rounds play out`);
    await H.autopilot(p, false); await H.idle(p);
    // fast-forward to the end
    await H.ffwd(p, 'st.phase === "over"', 60000); await H.idle(p);
    ok(await H.waitFor(p, () => /Wealth/.test(document.querySelector('#overlayRoot').textContent), null, 30000), `${kind}: the end sheet shows the wealth table`);
    ok(await p.evaluate(() => /Who you fought/.test(document.querySelector('#overlayRoot').textContent)), `${kind}: "Who you fought" names the bots' personalities`);
    await p.screenshot({ path: `${__dirname}/shots/smoke-${kind}-over.jpg`, type: 'jpeg', quality: 78 });
    ok(await p.evaluate(() => window.__results === 1), `${kind}: one arcade:result`);
    ok(await p.evaluate(() => !localStorage.getItem('arcade:save:lf') || !JSON.parse(localStorage.getItem('arcade:save:lf')).payload), `${kind}: the save is cleared at the end`);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => { for (const k of which === 'both' ? ['desktop', 'phone'] : [which]) await run(k); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0); })();
