// NODE_PATH=$(npm root -g) node tests/smoke.js [desktop|phone|both]: play End of Track by tapping like a person:
// answer the town card, tap a hex on the map and survey it from its card, build from the Build tab, order supplies,
// hire a gang, call the inspector, look at every tab, end the turn and watch the bots, open the log, the menu and How
// to play; then a few rounds on autopilot and a 2-railroad game fast-forwarded to its end sheet. No page errors.
const H = require('./helpers.js');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
async function run(kind) {
  const phone = kind === 'phone', b = await H.launch(), errs = [];
  try {
    const ctx = await b.newContext(phone ? H.PHONE : H.DESK), p = await ctx.newPage(); H.watch(p, errs, kind);
    await p.addInitScript(() => { window.ET_TEST_SPEED = 0.12; });
    await H.start(p, 4, 'E1', 'standard');
    ok(await H.waitFor(p, () => !!document.querySelector('#copts button'), null, 40000), `${kind}: the town card comes up`);
    await p.click('#copts button:not([disabled])'); await H.idle(p);
    ok(await p.evaluate(() => window.__et.S.game.turn.step === 'act'), `${kind}: the card is answered`);
    // tap the first route hex on the map: its card offers a survey
    const h0 = await p.evaluate(() => window.__et.myRoute()[0]);
    await p.evaluate(h => window.__et.R._debug.viewHex(h, 0.12), h0); await H.sleep(1500);
    const xy = await H.hexPt(p, h0); await H.tapAt(p, xy, phone); await H.sleep(500);
    ok(await p.evaluate(() => !document.getElementById('card').classList.contains('hidden')), `${kind}: tapping a hex opens its card`);
    const sv = await p.$('#card button:has-text("Survey")'); ok(!!sv, `${kind}: the card offers a survey`);
    if (sv) { await sv.click(); await H.idle(p); }
    ok(await p.evaluate(h => window.__et.S.game.survey[0].includes(h), h0), `${kind}: the hex is staked`);
    // build from the Build tab
    await p.click('#dtabs button[data-tab=build]');
    const bb = await p.$('#panel button:has-text("Build"):not([disabled])'); if (bb) { await bb.click(); await H.idle(p); }
    ok(await p.evaluate(() => { const q = window.__et.S.game.players[0]; return q.trackN > 1 || !!q.job; }), `${kind}: track goes down (or the crews start the hex)`);
    // supplies: fill and order
    await p.click('#dtabs button[data-tab=supply]'); await H.sleep(200);
    await p.click('#panel button:has-text("Fill for 3 hexes")'); await H.sleep(200);
    const ord = await p.$('#panel button:has-text("Order"):not([disabled])'); if (ord) { await ord.click(); await H.idle(p); }
    ok(await p.evaluate(() => Object.keys(window.__et.S.game.players[0].orders).length > 0), `${kind}: supplies ordered for next turn`);
    // crews: hire a grader
    await p.click('#dtabs button[data-tab=crew]'); const g0 = await p.evaluate(() => window.__et.S.game.players[0].crew.g);
    const hire = await p.$('#panel tr:has-text("graders") button:has-text("+")'); if (hire) { await hire.click(); await H.idle(p); }
    ok(await p.evaluate(g => window.__et.S.game.players[0].crew.g === g + 1, g0), `${kind}: hired a grader gang`);
    // money: call the inspector if there is new track
    await p.click('#dtabs button[data-tab=money]'); const ins = await p.$('#panel button:has-text("Call the inspector"):not([disabled])'); if (ins) { await ins.click(); await H.idle(p); }
    ok(await p.evaluate(() => { const q = window.__et.S.game.players[0]; return q.inspector || !q.uninsp.length; }), `${kind}: the inspector is called`);
    for (const t of ['towns', 'nations', 'shares', 'build']) { await p.click(`#dtabs button[data-tab=${t}]`); await H.sleep(150); }
    ok(await p.evaluate(() => document.querySelectorAll('#panel *').length > 5), `${kind}: every dock tab renders`);
    await p.screenshot({ path: `${__dirname}/shots/smoke-${kind}-turn.jpg`, type: 'jpeg', quality: 78 });
    // end the turn and watch the bots
    await p.click('#endTurn'); ok(await H.myTurn(p, 600000), `${kind}: the bots play and it comes back to you`);
    ok(await p.evaluate(() => window.__et.S.game.round === 2), `${kind}: a new round (payday passed)`);
    ok(await H.waitFor(p, () => !!document.querySelector('#copts button'), null, 30000), `${kind}: the next town card comes up`); await p.click('#copts button:not([disabled])'); await H.idle(p);
    await p.click('#logBtn'); await H.sleep(300); ok(await p.evaluate(() => document.querySelectorAll('#log div').length > 5), `${kind}: the telegraph log fills`); await p.click('#logX');
    await p.click('#menuBtn'); await p.click('#mRules'); await H.sleep(200); ok(await p.evaluate(() => /How to play/.test(document.querySelector('#overlayRoot').textContent)), `${kind}: How to play opens`);
    await p.click('#overlayRoot [data-close]');
    // autopilot a few rounds
    await H.autopilot(p, true); ok(await H.waitFor(p, () => window.__et.S.game.round >= 4, null, 600000), `${kind}: three more rounds on autopilot`); await H.autopilot(p, false);
    // a 2-railroad game to the end
    await p.evaluate(() => { localStorage.setItem('et:fastBots', 'true'); document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); });
    await H.autopilot(p, false); await H.idle(p); await p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); document.getElementById('menuBtn').click(); }); await H.waitFor(p, () => !!document.getElementById('mEnd'), null, 10000); await p.evaluate(() => document.getElementById('mEnd').click()); await p.evaluate(() => document.getElementById('yes').click()); await H.sleep(500);
    await p.evaluate(() => { localStorage.setItem('et:count', '2'); window.__results = 0; window.addEventListener('arcade:result', () => window.__results++); }); await p.reload(); await p.evaluate(() => { window.__results = 0; window.addEventListener('arcade:result', () => window.__results++); });
    await H.sleep(400); await p.click('#startBots'); await H.sleep(1500);
    await H.ffwd(p, 'st.phase === "over"', 20000);
    ok(await H.waitFor(p, () => /Wealth/.test(document.querySelector('#overlayRoot').textContent), null, 120000), `${kind}: the game ends with the wealth table`);
    ok(await p.evaluate(() => window.__results === 1), `${kind}: one result is reported`);
    await p.screenshot({ path: `${__dirname}/shots/smoke-${kind}-over.jpg`, type: 'jpeg', quality: 78 });
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  if (which !== 'phone') await run('desktop');
  if (which !== 'desktop') await run('phone');
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
