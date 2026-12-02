// Smoke test: plays a run through every phase on desktop (1280x800) and phone (390x844) with real clicks, taps and
// keys, including a heist with scripted orders (pause, select, right-click a safe, resume, watch it happen), then lets
// the bot finish the run. No page errors allowed. Screenshots go to tests/shots/.
//   NODE_PATH=$(npm root -g) node tests/smoke.js
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/outlaw-trail/index.html';
const SHOTS = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errors = [];
  for (const kind of ['desktop', 'phone']) {
    const phone = kind === 'phone';
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(kind + ': ' + e.message));
    const shot = n => p.screenshot({ path: path.join(SHOTS, `${kind}-${n}.jpg`), type: 'jpeg', quality: 82 });
    const tap = async sel => { if (phone) await p.tap(sel); else await p.click(sel); };
    const phase = () => p.evaluate(() => window.__ot.S.st ? window.__ot.S.st.phase : 'title');
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ot:tour', '"done"'); }); await p.reload(); await sleep(400);
    await shot('title');
    // pick the Charmers and ride out
    await tap('.gang:nth-child(3)'); await tap('#startBtn'); await sleep(400);
    ok(await p.isVisible('#run') && await phase() === 'travel', `${kind}: run starts on the territory map`);
    await shot('travel');
    // ---- travel until a job (answer events with real clicks)
    let guard = 0, sawEvent = false;
    while (await phase() !== 'plan' && guard++ < 30) {
      if (await p.isVisible('#ev')) { sawEvent = true; if (guard < 4) await shot('event'); const b = await p.$('#ev #evOk') || await p.$('#ev .ch:not([disabled])'); await b.click(); await sleep(150); continue; }
      const ph = await phase();
      if (ph === 'travel') { const ids = await p.evaluate(() => { const st = window.__ot.S.st; return window.__ot.OT.nextNodes(st).map(n => ({ id: n.id, job: !!window.__ot.C.NODES[n.type].jobs })); }); const pick = ids.find(n => n.job) || ids[0]; await p.evaluate(() => { window.__otFast = 1; }); await p.dispatchEvent(`.mapsvg .node.next[data-node="${pick.id}"]`, 'click'); await sleep(200); continue; }
      if (ph === 'heist' || ph === 'chase') await p.evaluate(() => window.__ot.ff()); else await p.evaluate(() => window.__ot.bot());
      await sleep(100);
    }
    ok(await phase() === 'plan', `${kind}: reached a job to plan (event card seen: ${sawEvent})`);
    // ---- plan: look once, pick a job, ride in
    await shot('plan');
    const looksBefore = await p.evaluate(() => window.__ot.S.st.plan.looks);
    await tap('[data-look]'); await sleep(150);
    ok(await p.evaluate(() => window.__ot.S.st.plan.looks) === looksBefore - 1, `${kind}: a scout look is spent and shown`);
    const best = await p.evaluate(() => { const st = window.__ot.S.st, t = st.plan.targets, n = st.crew.filter(o => o.status === 'ok').length; const i = t.findIndex(x => x.type !== 'stage' && x.crewMin <= n); return i >= 0 ? i : t.findIndex(x => x.crewMin <= n); });
    await tap(`[data-pick="${Math.max(0, best)}"]`); await sleep(100);
    await tap('#robBtn'); await sleep(800);
    ok(await phase() === 'heist' && await p.isVisible('#scene'), `${kind}: the heist scene opens`);
    await shot('heist-start');
    // ---- the heist with scripted orders
    await p.keyboard.press('Space'); await sleep(100);
    ok(await p.evaluate(() => window.__ot.S.paused) && await p.isVisible('#pausedBanner'), `${kind}: Space pauses`);
    const t0 = await p.evaluate(() => window.__ot.S.st.scene.t); await sleep(600);
    ok(await p.evaluate(() => window.__ot.S.st.scene.t) === t0, `${kind}: time stands still while paused`);
    await p.keyboard.press('1'); await sleep(100);
    const tgt = await p.evaluate(() => {
      const o = window.__ot, sc = o.S.st.scene, u = sc.units.find(x => x.id === [...o.R.sel][0]);
      const L = sc.loot.filter(l => (!l.open || l.bags) && o.Sc.besideTile(sc, u, l.x, l.y, 1)).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];
      const r = document.querySelector('#cv').getBoundingClientRect(), s = o.R.toScreen((L.x + 0.5) * o.R.TS, (L.y + 0.5) * o.R.TS);
      return { x: r.left + s[0], y: r.top + s[1], uid: u.id, loot: [L.x, L.y] };
    });
    if (phone) await p.touchscreen.tap(tgt.x, tgt.y); else await p.mouse.click(tgt.x, tgt.y, { button: 'right' });
    await sleep(150);
    const ord = await p.evaluate(id => { const u = window.__ot.S.st.scene.units.find(x => x.id === id); return u.ord && (u.ord.kind || u.ord.t); }, tgt.uid);
    ok(ord === 'crack' || ord === 'grab', `${kind}: ${phone ? 'tapping' : 'right-clicking'} the loot orders outlaw 1 to ${ord}`);
    await shot('heist-order');
    const pos0 = await p.evaluate(id => { const u = window.__ot.S.st.scene.units.find(x => x.id === id); return [u.x, u.y]; }, tgt.uid);
    await p.keyboard.press('Space'); await sleep(2500);
    const after = await p.evaluate(([id, lx, ly]) => { const sc = window.__ot.S.st.scene; if (!sc) return null; const u = sc.units.find(x => x.id === id), L = sc.loot.find(l => l.x === lx && l.y === ly); return { t: sc.t, x: u.x, y: u.y, busy: u.busy && u.busy.kind, bags: u.bags, work: L ? L.work : 0, ord: u.ord, path: u.path && u.path.length, kind: sc.kind, L: L && [L.c, L.open, L.bags], alarm: sc.alarm, log: sc.log.slice(-3).map(l => l.text) }; }, [tgt.uid, tgt.loot[0], tgt.loot[1]]);
    const did = after && (Math.hypot(after.x - pos0[0], after.y - pos0[1]) > 0.5 || after.busy || after.bags > 0 || after.work > 0);
    ok(after && after.t > t0 + 20 && did, `${kind}: the world runs in real time and the outlaw goes to work (${after && after.t} ticks, ${after && (after.busy || (after.bags ? after.bags + ' bag' : 'moved'))})` + (did ? '' : ' ' + JSON.stringify(after) + ' from ' + JSON.stringify(pos0) + ' loot ' + JSON.stringify(tgt.loot)));
    await shot('heist-live');
    if (!phone) { await p.keyboard.press('h'); await sleep(80); ok(await p.evaluate(id => window.__ot.S.st.scene.units.find(x => x.id === id).hold, tgt.uid), `${kind}: H holds fire`); await p.keyboard.press('h'); }
    // let the bot finish the heist
    await p.evaluate(() => window.__ot.ff(20000)); await sleep(500);
    let ph = await phase();
    ok(ph === 'chase' || ph === 'hideout' || ph === 'over', `${kind}: the heist ends (${ph})`);
    if (ph === 'chase') {
      await sleep(1500); await shot('chase');
      const ch = await p.evaluate(() => { const sc = window.__ot.S.st.scene; return { posse: sc.queue.length, gang: sc.units.filter(u => u.side === 'gang').length, t: sc.t }; });
      ok(ch.gang > 0 && ch.posse > 0 && ch.t > 0, `${kind}: the getaway runs with a posse coming (${ch.posse} riders)`);
      const bagged = await p.evaluate(() => { const o = window.__ot, g = o.Sc.gang(o.S.st.scene); const i = g.findIndex(u => u.bags > 0 && !u.out && !u.down); return i; });
      if (bagged >= 0 && !phone) { await p.keyboard.press(String(bagged + 1)); await p.keyboard.press('b'); await sleep(100); ok(await p.evaluate(() => window.__ot.S.st.scene && window.__ot.S.st.scene.drops.length > 0), `${kind}: B drops a bag on the trail`); }
      await sleep(1500); await shot('chase-live');
      await p.evaluate(() => window.__ot.ff(30000)); await sleep(400); ph = await phase();
    }
    if (ph === 'hideout') {
      if (await p.isVisible('#ev')) { await shot('hideout-event'); await (await p.$('#ev .ch:not([disabled])')).click(); await sleep(100); await (await p.$('#ev #evOk')).click(); await sleep(100); }
      if (await p.isVisible('#spoils')) { await shot('spoils');
        for (let k = 0; k < 4 && await p.isVisible('#spoils'); k++) { const ch = await p.$('#spoils #charmTake'); if (ch) { await ch.click(); await sleep(150); continue; } const hold = await p.$('#spoils [data-how="hold"]:not([disabled])'); if (hold) { await hold.click(); await sleep(150); } else { const sk = await p.$('#spoils #spSkip'); if (sk) { await sk.click(); await sleep(150); } } }
        ok(!(await p.isVisible('#spoils')), `${kind}: the spoils are picked (a card held for poker)`); }
      await shot('hideout');
      ok(await p.isVisible('.news'), `${kind}: the newspaper reports the job`);
      const h0 = await p.evaluate(() => window.__ot.S.st.heat);
      await tap('#lowBtn'); await sleep(100);
      ok(await p.evaluate(h => window.__ot.S.st.heat <= Math.max(0, h - 1) || h === 0, h0), `${kind}: lying low cools the heat`);
      await tap('#leaveBtn'); await sleep(200);
      ok(await phase() === 'town', `${kind}: into town`);
      await shot('town');
      // the trading counter: cash a held card in for a credit, trade the credit for bandages (money doesn't buy gear)
      if (await p.evaluate(() => window.__ot.S.st.pocket.length)) {
        const cash0 = await p.evaluate(() => window.__ot.S.st.cash), cr0 = await p.evaluate(() => window.__ot.S.st.credits.length);
        await tap('#cashBtn'); await sleep(150);
        ok(await p.evaluate(c => window.__ot.S.st.credits.length > c, cr0), `${kind}: a held card cashes in at the counter for a credit`);
        const tr = await p.$('[data-tr]:not([disabled])'); if (tr) { await tr.scrollIntoViewIfNeeded(); await tr.click(); await sleep(150); }
        ok(await p.evaluate(c => window.__ot.S.st.cash === c, cash0), `${kind}: trading costs no money`);
      }
      await tap('#trailBtn'); await sleep(200);
      ok(await phase() === 'travel' || await p.isVisible('#ev'), `${kind}: back on the trail`);
    }
    // ---- finish the run with the bot
    guard = 0;
    while (await phase() !== 'over' && guard++ < 400) { await p.evaluate(() => { window.__otFast = 1; const o = window.__ot; const ph = o.S.st.phase; if (ph === 'heist' || ph === 'chase') o.ff(); else o.bot(); }); }
    await sleep(500);
    ok(await phase() === 'over' && await p.isVisible('.endTitle'), `${kind}: the run ends with a summary (${await p.evaluate(() => window.__ot.S.st.result && window.__ot.S.st.result.why)})`);
    await shot('over');
    await ctx.close();
  }
  ok(!errors.length, 'no page errors ' + JSON.stringify(errors.slice(0, 5)));
  await browser.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
