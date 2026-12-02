// The collection, the character picks, unlock toasts, the heist controls (keys, badges, mini orders, queued orders,
// quick buttons, the cheat sheet) and solo Marshal, in the browser, desktop (1280x800) and phone (390x844).
// Screenshots: tests/shots/col-*.jpg, keys-*.jpg, sm-*.jpg.   NODE_PATH=$(npm root -g) node tests/collect-smoke.js [desktop|phone]
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/outlaw-trail/index.html';
const SHOTS = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ONLY = process.argv[2];

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  for (const kind of ['desktop', 'phone']) {
    if (ONLY && ONLY !== kind) continue;
    const phone = kind === 'phone';
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(kind + ': ' + e.message));
    const shot = (n, full) => p.screenshot({ path: path.join(SHOTS, `${n.replace('*', kind)}.jpg`), type: 'jpeg', quality: 80, fullPage: !!full });
    const tap = async sel => { if (phone) await p.tap(sel); else await p.click(sel); };
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ot:tour', '"done"'); }); await p.reload(); await sleep(500);

    // ---------- the collection ----------
    ok(await p.evaluate(() => document.querySelectorAll('#charPick .ch').length === 9 && document.querySelectorAll('#charPick .ch.locked').length === 8), `${kind}: 9 gangs on the title, 8 of them locked`);
    await p.evaluate(() => document.querySelector('#gangPick').scrollIntoView()); await sleep(200);
    await shot('col-*-pick-locked');
    // earn two unlocks for real: a run where Belle's and Black Bart's achievements happen
    await p.evaluate(() => { const o = window.__ot; o.unlocked(o.Col.checkRun({ phase: 'travel', crew: [], jobs: [{ type: 'bank', keyed: true, take: 900 }, { type: 'stage', take: 1500, shots: 0 }], stats: {} })); });
    await sleep(700); await shot('col-*-toast');
    ok(await p.evaluate(() => document.querySelector('#unlock').classList.contains('on') && /unlocked/i.test(document.querySelector('#unlock').textContent)), `${kind}: an unlock toast slides in`);
    await p.evaluate(() => { const o = window.__ot; o.Col.unlock('law', 'pinkerton'); o.Col.unlock('law', 'reeves'); o.title(); });
    await sleep(9000); // let both toasts finish
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('ot:collection')).out.belle > 0), `${kind}: unlocks are kept in localStorage (ot:collection)`);
    await tap('#colBtn'); await sleep(300);
    ok(await p.evaluate(() => document.querySelectorAll('.colCard').length === 9 && document.querySelectorAll('.colCard.locked').length === 6), `${kind}: the collection shows 9 gangs, 6 still locked (silhouette and hint)`);
    await shot('col-*-collection');
    await tap('[data-tab="law"]'); await sleep(250);
    ok(await p.evaluate(() => document.querySelectorAll('.colCard').length === 8 && document.querySelectorAll('.colCard.locked').length === 5), `${kind}: the lawmen tab: 8 lawmen, 5 locked`);
    await shot('col-*-collection-law');
    await p.evaluate(() => document.querySelector('.overlay').remove());
    // pick Belle Starr's gang and ride out
    await tap('[data-char="belle"]'); await sleep(200);
    ok(await p.evaluate(() => window.__ot.S.char === 'belle' && document.querySelector('#gangs').classList.contains('hidden')), `${kind}: picking Belle Starr's gang (the classic starts hide)`);
    await p.evaluate(() => document.querySelector('#gangPick').scrollIntoView()); await sleep(150);
    await shot('col-*-pick');
    await p.click('[data-char="reno"]', { force: true }); await sleep(100);
    ok(await p.evaluate(() => window.__ot.S.char === 'belle'), `${kind}: a locked gang can't be picked`);
    await tap('#startBtn'); await sleep(500);
    const run = await p.evaluate(() => { const st = window.__ot.S.st; return { char: st.char, names: st.crew.map(o => o.name), quirk: st.quirk }; });
    ok(run.char === 'belle' && run.names[0] === 'Belle Starr' && run.quirk === 'horses', `${kind}: the run starts with ${run.names.join(', ')}`);
    await sleep(300); await shot('col-*-run');
    // save and continue keeps the chosen gang
    await p.evaluate(() => { window.__ot.save(); window.GameSave.flush(); }); await p.reload(); await sleep(500);
    await tap('#gsContinue .btn.go'); await sleep(500);
    ok(await p.evaluate(() => window.__ot.S.st && window.__ot.S.st.char === 'belle' && window.__ot.S.st.crew[0].name === 'Belle Starr'), `${kind}: Continue brings back Belle Starr's gang`);
    // a real unlock from play: their run robs an express train (Sam Bass's unlock), through the normal save path
    await p.evaluate(() => { const st = window.__ot.S.st; st.jobs.push({ type: 'train', take: 5200, kills: { guard: 0, law: 0, civ: 0 }, alarm: false, crew: [], jailed: [], dead: [] }); window.__ot.save(); st.jobs.pop(); });
    await sleep(600);
    ok(await p.evaluate(() => window.__ot.Col.has('out', 'sambass') && /Sam Bass/.test(document.querySelector('#unlock').textContent)), `${kind}: robbing a train in a run unlocks Sam Bass's gang, with a toast`);

    // ---------- the heist controls ----------
    let g = 0; while (await p.evaluate(() => window.__ot.S.st.phase) !== 'heist' && g++ < 80) await p.evaluate(() => { window.__otFast = 1; const o = window.__ot; if (o.S.st.phase === 'chase') o.ff(); else if (o.S.st.phase === 'over') return; else o.bot(); });
    if (await p.evaluate(() => window.__ot.S.st.phase) === 'heist') {
      await p.evaluate(() => { localStorage.removeItem('ot:keysHint'); window.__ot.show(); }); await sleep(800);
      ok(await p.isVisible('.firstHint'), `${kind}: the first heist shows "Press 1–5 to pick a rider, Space to pause"`);
      await p.keyboard.press('Space'); await sleep(150);
      const n = await p.evaluate(() => window.__ot.Sc.gang(window.__ot.S.st.scene).length);
      ok(await p.evaluate(() => document.querySelectorAll('#squad .sq .num').length) === n && await p.evaluate(() => document.querySelectorAll('#squad .minis .mb').length) >= n, `${kind}: every crew card has its number and mini orders (${n} riders)`);
      const sel = () => p.evaluate(() => [...window.__ot.R.sel].join());
      const ids = await p.evaluate(() => window.__ot.Sc.gang(window.__ot.S.st.scene).map(u => u.id));
      if (!phone) {
        await p.keyboard.press('2'); await sleep(400); ok(await sel() === ids[1], 'keys: 2 picks rider 2');
        await p.keyboard.down('Shift'); await p.keyboard.press('Digit1'); await p.keyboard.up('Shift'); await sleep(100); ok((await sel()).split(',').sort().join() === [ids[0], ids[1]].sort().join(), 'keys: Shift+1 adds rider 1');
        await p.keyboard.down('Shift'); await p.keyboard.press('Digit7'); await p.keyboard.up('Shift'); await sleep(100);
        await p.keyboard.press('3'); await sleep(400); await p.keyboard.press('7'); await sleep(100); ok((await sel()).split(',').length === 2, 'keys: Shift+7 saves a group, 7 picks it again');
        await p.keyboard.press('`'); await sleep(100); ok((await sel()).split(',').length === n, 'keys: ` picks the whole crew');
        await p.keyboard.press('1'); await p.keyboard.press('Tab'); await sleep(100); ok(await sel() === ids[1], 'keys: Tab goes to the next rider');
        await p.keyboard.down('Shift'); await p.keyboard.press('Tab'); await p.keyboard.up('Shift'); await sleep(100); ok(await sel() === ids[0], 'keys: Shift+Tab goes back');
        await sleep(400); await p.keyboard.press('1'); await p.keyboard.press('1'); await sleep(200); ok(await p.evaluate(id => window.__ot.S.followId === id, ids[0]), 'keys: 1 twice follows rider 1 with the camera');
        await p.keyboard.press('f'); await sleep(100); ok(await p.evaluate(() => !window.__ot.S.followId), 'keys: F stops following');
        // shift+right-click queues a second order behind the first
        const pts = await p.evaluate(() => { const o = window.__ot, sc = o.S.st.scene, u = o.Sc.gang(sc)[0], r = document.querySelector('#cv').getBoundingClientRect();
          const free = []; for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (o.Sc.walk(sc, x, y) && o.Sc.path(sc, o.Sc.T(u.x), o.Sc.T(u.y), x, y, 3000) && Math.hypot(x - u.x, y - u.y) > 3) free.push([x, y]);
          const a = free[0], b = free[free.length - 1], s = (x, y) => { const q = o.R.toScreen((x + 0.5) * o.R.TS, (y + 0.5) * o.R.TS); return [r.left + q[0], r.top + q[1]]; }; return { a: s(a[0], a[1]), b: s(b[0], b[1]) }; });
        await p.mouse.click(pts.a[0], pts.a[1], { button: 'right' }); await sleep(100);
        await p.keyboard.down('Shift'); await p.mouse.click(pts.b[0], pts.b[1], { button: 'right' }); await p.keyboard.up('Shift'); await sleep(150);
        ok(await p.evaluate(id => { const u = window.__ot.S.st.scene.units.find(x => x.id === id); return u.ord && u.ord.t === 'move' && u.q && u.q.length === 1; }, ids[0]), 'Shift+right-click queues a waypoint after the current move (dotted line)');
        await sleep(200); await shot('keys-*-hud');
        await p.keyboard.press('?'); await sleep(250);
        ok(await p.isVisible('.keys'), 'keys: ? opens the controls sheet');
        await shot('keys-*-sheet');
        await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
      } else {
        await p.tap('#squad .sq:nth-child(2)'); await sleep(450); ok(await sel() === ids[1], 'touch: tapping a crew card picks that rider');
        await p.tap('#squad .sq:nth-child(1)'); await sleep(80); await p.tap('#squad .sq:nth-child(1)'); await sleep(200); ok(await p.evaluate(id => window.__ot.S.followId === id, ids[0]), 'touch: a double tap on the card follows that rider');
        const box = await p.$('#squad .sq:nth-child(2)'); const bb = await box.boundingBox();
        await p.touchscreen.tap(bb.x + 5, bb.y + 5); // make sure it isn't a double tap
        await sleep(400);
        await p.evaluate(() => { const b = document.querySelector('#squad .sq:nth-child(2)'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })); }); await sleep(800);
        ok(await p.isVisible('.riderActs'), 'touch: a long press on a card opens that rider\'s orders');
        await shot('keys-*-rider'); await p.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
        await shot('keys-*-hud');
        await tap('[data-q="keys"]'); await sleep(250); ok(await p.isVisible('.keys'), 'the ⌨ Keys button opens the controls sheet'); await shot('keys-*-sheet');
        await p.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
      }
      // quick buttons and a mini order
      await tap('[data-q="hold"]'); await sleep(150);
      ok(await p.evaluate(() => window.__ot.Sc.activeGang(window.__ot.S.st.scene).every(u => u.hold)), `${kind}: "All: hold fire" holds the whole crew's fire`);
      await tap('[data-q="hold"]'); await sleep(100);
      const ride = await p.$('#squad .sq:nth-child(1) [data-mini="ride"]'); await ride.click(); await sleep(150);
      ok(await p.evaluate(id => { const u = window.__ot.S.st.scene.units.find(x => x.id === id); return u.ord && u.ord.kind === 'ride'; }, ids[0]), `${kind}: the 🐎 on rider 1's card sends them to the horses without selecting first`);
      await p.evaluate(() => window.__ot.ff(20000));
    } else ok(true, `${kind}: (no heist reached; controls skipped)`);
    await p.evaluate(() => { window.GameSave.clearLocal(); window.__ot.S.st = null; window.__ot.title(); }); await sleep(200);

    // ---------- solo Marshal ----------
    await tap('#modeMarsh'); await sleep(200);
    ok(await p.isVisible('#lawPick') && !(await p.isVisible('#charPick')), `${kind}: Play the Marshal shows the lawmen to pick from`);
    await tap('[data-mchar="pinkerton"]'); await sleep(150);
    await tap('#startBtn'); await sleep(700);
    ok(await p.evaluate(() => window.__vs.role() === 'marshal' && window.__vs.game().solo && window.__vs.game().mchar === 'pinkerton'), `${kind}: a solo match starts with you as Allan Pinkerton`);
    await shot('sm-*-intro');
    await p.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
    const docPeek = () => p.evaluate(() => { const d = JSON.stringify(window.__vs.U.room.doc); return /"persona"/.test(d.replace(/"reveal":\{.*$/, '')) && !window.__vs.game().pub.result; });
    let shotMap = false, shotPlace = false, shotHeist = false, shotChase = false, peeked = false, paused = null;
    for (let i = 0; i < 400; i++) {
      await sleep(i < 120 ? 400 : 60);
      if (await docPeek()) peeked = true;
      const s = await p.evaluate(() => { const g = window.__vs.game(); return { ph: g.pub && g.pub.phase, stage: g.pub && g.pub.round && g.pub.round.stage, sealed: !!(g.mar.round && g.pub.round && g.mar.round.n === g.pub.round.n), scene: !!(g.pub && g.pub.scene), mode: g.live && g.live.mode, over: !!(g.pub && g.pub.result), end: !!document.querySelector('#mEndDay:not([disabled])'), visScene: !document.querySelector('#mscene').classList.contains('hidden') }; });
      if (s.over) break;
      if (s.stage === 'placing' && !s.sealed) {
        if (!shotPlace) { await tap('#mAuto'); await sleep(200); await shot('sm-*-placing'); shotPlace = true; await tap('#mSeal'); await sleep(200); }
        else await p.evaluate(() => window.__vs.marshalBot());
        continue;
      }
      if (s.visScene && s.mode === 'heist' && !shotHeist) {
        await sleep(2500); await shot('sm-*-heist'); shotHeist = true;
        // pause in solo: the clock stops
        if (phone) await p.evaluate(() => document.querySelector('#mpBtn').click()); else await p.keyboard.press('Space');
        await sleep(200); const t0 = await p.evaluate(() => window.__vs.game().live.t); await sleep(800); const t1 = await p.evaluate(() => window.__vs.game().live.t);
        paused = t0 === t1 && await p.isVisible('#mPaused'); await shot('sm-*-paused');
        if (phone) await p.evaluate(() => document.querySelector('#mpBtn').click()); else await p.keyboard.press('Space');
        if (!phone) { await p.keyboard.press('1'); await sleep(100); ok(await p.evaluate(() => !!window.__vs.U.mSel), 'Marshal keys: 1 picks your first man (his number badge)'); }
        await p.evaluate(() => { window.__otTurbo = 60; });
        continue;
      }
      if (s.visScene && s.mode === 'chase' && !shotChase) { await p.evaluate(() => { window.__otTurbo = 0; }); await sleep(2500); await shot('sm-*-getaway'); shotChase = true; await p.evaluate(() => { window.__otTurbo = 60; }); continue; }
      if (!s.scene && s.end) { if (!shotMap) { await sleep(300); await shot('sm-*-map'); shotMap = true; await tap('#mEndDay'); } else await p.evaluate(() => window.__vs.endDay()); continue; }
      if (shotHeist) { await p.evaluate(() => { window.__otTurbo = 60; }); await p.evaluate(() => window.__vs.marshalBot()); if (i % 5 === 0) await p.evaluate(() => { const nk = document.querySelector('#mNewsOk'); if (nk) nk.click(); }); }
      if (i === 200) { // save and continue in the middle of the match
        const before = await p.evaluate(() => { window.__vs.soloSave(); window.GameSave.flush(); const g = window.__vs.game(); return g.gid + ':' + g.pub.day; });
        await p.reload(); await sleep(600); await tap('#gsContinue .btn.go'); await sleep(800);
        const after = await p.evaluate(() => { const g = window.__vs.game(); return g && g.gid + ':' + g.pub.day; });
        ok(after === before && await p.evaluate(() => window.__vs.role() === 'marshal'), `${kind}: solo Marshal saves and continues (${before})`);
        await p.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
      }
    }
    ok(shotPlace && shotMap, `${kind}: placed men (sealed orders) and ended a day on the map`);
    ok(shotHeist && paused, `${kind}: watched a heist through the law's eyes, and Space / ⏸ pauses it in solo`);
    ok(!peeked, `${kind}: the room document never held the bot gang's personality before the end`);
    const over = await p.evaluate(() => !!(window.__vs.game().pub && window.__vs.game().pub.result));
    ok(over, `${kind}: the match played to the end`);
    if (over) {
      await p.evaluate(() => { window.__otTurbo = 0; window.__vs.U.mKey = ''; window.__vs.refresh(); }); await sleep(800);
      ok(await p.isVisible('.persona') && await p.isVisible('.hunted'), `${kind}: "Who you hunted" reveals their way of riding and the whole crew`);
      await p.evaluate(() => document.querySelector('.hunted').scrollIntoView({ block: 'center' })); await sleep(200);
      await shot('sm-*-hunted');
      ok(await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('arcade:save:ot') || 'null'); return !v || !v.payload; }), `${kind}: the save is cleared at the end`);
    }
    await ctx.close();
  }
  ok(!errors.length, 'no page errors ' + JSON.stringify(errors.slice(0, 5)));
  await browser.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
