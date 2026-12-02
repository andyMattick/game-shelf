// Part A tests: (a) vs bots pause/save/resume, (b) pass-and-play resume, (c) two-tab online pause, (e) page errors
const { chromium } = require('playwright');
const URL = 'http://localhost:8800/legions-of-rome/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const key = st => JSON.stringify({ v: st.v, round: st.round, turn: st.turn, step: st.step, army: st.army, own: st.own, leaders: st.leaders, galleys: st.galleys, gold: st.players.map(p => p.gold) });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const watch = (p, tag) => { p.on('pageerror', e => errs.push(tag + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|Failed to load/i.test(m.text())) errs.push(tag + ': ' + m.text()); }); };
  // ---------- (a) vs bots ----------
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); watch(p, 'a');
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); localStorage.setItem('lr:fastBots', 'true'); }); await p.reload(); /* saving, not pacing: Fast bots */ await sleep(600);
    ok(await p.$eval('#gsContinue', e => e.hidden).catch(() => true), 'no Continue card with nothing saved');
    await p.click('#startBots', { noWaitAfter: true, timeout: 240000 }); await sleep(1500);
    // the human plays a few turns with the bot brain; bots answer live
    for (let i = 0; i < 400; i++) {
      const r = await p.evaluate(() => { const L = window.__lr, st = L.S.game; if (st.round >= 2 && !st.players[st.turn].bot) return 'done'; if (!st.players[st.turn].bot && !L.R.busy() && !L.S.acting) { L.commit(st.turn, L.LR.botAction(st, st.turn)); } return st.round + ':' + st.turn; });
      if (r === 'done') break; await sleep(120);
    }
    // wait for a bot's turn, then pause in the middle of it
    for (let i = 0; i < 300; i++) { if (await p.evaluate(() => { const L = window.__lr, st = L.S.game; if (st.players[st.turn].bot && st.step === 'move') return true; if (!L.R.busy() && !L.S.acting) L.commit(st.turn, L.LR.botAction(st, st.turn)); return false; })) break; await sleep(120); }
    await sleep(300);
    await p.click('#pauseBtn'); await sleep(200);
    ok(!!(await p.$('#gsPause')), 'pause sheet shows (vs bots)');
    await sleep(1500); // let any running animation end
    const v0 = await p.evaluate(() => window.__lr.S.game.v); await sleep(3000);
    const v1 = await p.evaluate(() => window.__lr.S.game.v);
    ok(v0 === v1, `no bot moves during the pause (v ${v0} -> ${v1})`);
    const before = await p.evaluate(() => window.__lr.S.game);
    await p.click('#gsQuit'); await sleep(400);
    ok(await p.evaluate(() => !document.querySelector('#title').classList.contains('hidden')), 'Save and quit goes to the start screen');
    await p.reload(); await sleep(800);
    const card = await p.$eval('#gsContinue', e => !e.hidden && e.textContent).catch(() => null);
    ok(!!card && /War vs 3 bots/.test(card), 'Continue card after reload: ' + (card || '').replace(/\s+/g, ' ').slice(0, 90));
    const after = await p.evaluate(() => { document.querySelector('#gsContinue .gs-row .go').click(); return window.__lr.S.game; });
    if (key(before) !== key(after)) { const A1 = JSON.parse(key(before)), B1 = JSON.parse(key(after)); for (const k in A1) if (JSON.stringify(A1[k]) !== JSON.stringify(B1[k])) console.log('DIFF', k, JSON.stringify(A1[k]).slice(0, 300), '||', JSON.stringify(B1[k]).slice(0, 300)); }
    ok(key(before) === key(after), `state identical after Continue (round ${after.round}, turn ${after.turn}, step ${after.step}, v ${after.v})`);
    ok(await p.evaluate(() => !document.querySelector('#game').classList.contains('hidden')), 'back on the board');
    // bots carry on by themselves
    await sleep(4000);
    const v2 = await p.evaluate(() => window.__lr.S.game.v);
    ok(v2 > after.v, `bots carry on after resume (v ${after.v} -> ${v2})`);
    // menu: Save and quit / End this game present
    await p.evaluate(() => { const st = window.__lr.S.game; }); await p.click('#menuBtn'); await sleep(200);
    const items = await p.$$eval('#overlayRoot .wide button', bs => bs.map(x => x.textContent));
    ok(items.join('|').includes('Pause') && items.includes('Save and quit') && items.includes('End this game'), 'menu items: ' + items.join(', '));
    await p.click('#overlayRoot [data-close]');
    // a new game asks first
    await p.evaluate(() => window.__lr.pause()); await p.click('#gsQuit'); await sleep(300);
    await p.click('#startBots', { noWaitAfter: true, timeout: 240000 }); await sleep(300);
    const ask = await p.$eval('#overlayRoot .sheet', e => e.textContent).catch(() => '');
    ok(/A new one replaces it/.test(ask), 'starting a new game with a save asks first');
    await p.click('#overlayRoot [data-close]'); await sleep(200);
    // finish the war: continue, then fast-forward with the bot brain to the end
    await p.click('#gsContinue .gs-row .go'); await sleep(500);
    await p.evaluate(() => { const L = window.__lr, LR = L.LR; let st = L.S.game; let k = 0; while (st.phase === 'play' && k++ < 80000) st = LR.apply(st, st.turn, LR.botAction(st, st.turn)); L.S.game = st; L.onState(); });
    await sleep(3500);
    ok(!!(await p.$('#overBtns')), 'game over screen after a normal finish');
    const who = await p.$eval('#overlayRoot .sheet', e => e.textContent).catch(() => '');
    ok(/Who you fought/.test(who), '"Who you fought" reveal still shows');
    ok(await p.evaluate(() => (v => !v || JSON.parse(v).payload == null)(localStorage.getItem('arcade:save:lr'))), 'save cleared at game over');
    // ?resume=1
    await p.click('#overBtns .btn.go'); await sleep(800); // another war
    await p.evaluate(() => { window.__lr.pause(); }); await sleep(100); await p.click('#gsQuit'); await sleep(200);
    await p.goto(URL + '?resume=1'); await sleep(1200);
    ok(await p.evaluate(() => !document.querySelector('#game').classList.contains('hidden') && !!window.__lr.S.game), '?resume=1 resumes straight away');
    await ctx.close();
  }
  // ---------- (b) pass and play ----------
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); watch(p, 'b');
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); localStorage.setItem('lr:fastBots', 'true'); }); await p.reload(); /* saving, not pacing: Fast bots */ await sleep(600);
    await p.click('.tabs [data-mode=pass]'); await p.click('#passAdd'); // 3 seats: make the third a bot
    await p.click('#passSeats .seat:nth-child(3) [data-t]');
    await p.click('#startPass'); await sleep(1200);
    for (let i = 0; i < 300; i++) {
      const r = await p.evaluate(() => { const L = window.__lr, st = L.S.game; if (st.round >= 2 && st.turn === 1 && st.step === 'buy') return 'done'; if (!st.players[st.turn].bot && !L.R.busy() && !L.S.acting) L.commit(st.turn, L.LR.botAction(st, st.turn)); return 1; });
      if (r === 'done') break; await sleep(100);
    }
    const before = await p.evaluate(() => ({ g: window.__lr.S.game, viewer: window.__lr.S.viewer }));
    await p.click('#menuBtn'); await sleep(200); await p.click('#mLeave'); await sleep(300);
    await p.reload(); await sleep(800);
    const card = await p.$eval('#gsContinue', e => e.textContent).catch(() => '');
    ok(/One-device war/.test(card), 'pass-and-play save labelled One-device war');
    await p.click('#gsContinue .gs-row .go'); await sleep(600);
    const after = await p.evaluate(() => ({ g: window.__lr.S.game, viewer: window.__lr.S.viewer, hint: document.querySelector('#hint').textContent }));
    ok(key(before.g) === key(after.g) && before.viewer === after.viewer, `pass-and-play state and viewer identical (turn ${after.g.turn} ${after.g.step}, viewer ${after.viewer})`);
    ok(/Spend your treasury/.test(after.hint), 'the right player gets the buy tablet: ' + after.hint.slice(0, 60));
    await ctx.close();
  }
  // ---------- (c) online, two tabs ----------
  {
    const ctx = await b.newContext({ viewport: { width: 1000, height: 760 } });
    const A = await ctx.newPage(), B = await ctx.newPage(); watch(A, 'A'); watch(B, 'B');
    await A.goto(URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); localStorage.setItem('lr:fastBots', 'true'); }); await A.reload(); /* saving, not pacing: Fast bots */ await B.goto(URL); await sleep(600);
    await A.bringToFront(); await A.fill('#myName', 'Alba'); await A.click('.tabs [data-mode=online]'); await A.click('#createRoom'); await sleep(800);
    const code = await A.$eval('#lobbyCode', e => e.textContent.trim());
    await A.click('#addBot'); await sleep(500);
    await B.bringToFront(); await B.fill('#myName', 'Brutus'); await B.click('.tabs [data-mode=online]'); await B.fill('#joinCode', code); await B.click('#joinRoom'); await sleep(1500);
    await A.bringToFront(); await A.click('#startOnline'); await sleep(2500);
    await B.bringToFront(); await sleep(1500);
    const bIdx = await B.evaluate(() => window.__lr.S.viewer);
    // play until it's B's turn (A and B play with the bot brain; A hosts the bot)
    for (let i = 0; i < 400; i++) {
      const pg = i % 2 ? A : B; await pg.bringToFront();
      const r = await pg.evaluate(bi => { const L = window.__lr, st = L.S.game; if (!st) return 'x'; if (st.turn === bi && st.round >= 1 && st.step === 'move' && st.v > 5) return 'done'; const me = L.S.viewer; if (st.turn === me && !L.R.busy() && !L.S.acting) L.commit(st.turn, L.LR.botAction(st, st.turn)); return st.turn; }, bIdx);
      if (r === 'done') break; await sleep(250);
    }
    await sleep(1500);
    await A.bringToFront(); await A.click('#pauseBtn'); await sleep(1800);
    ok(!!(await A.$('#gsPause')) && /You paused/.test(await A.$eval('#gsPause', e => e.textContent)), 'A sees "You paused the war"');
    await B.bringToFront(); await sleep(1800);
    const bt = await B.$eval('#gsPause h2', e => e.textContent).catch(() => '');
    ok(bt === 'Paused by Alba', 'B sees the sheet: ' + bt);
    const vB0 = await B.evaluate(() => window.__lr.S.game.v);
    await B.evaluate(() => { const L = window.__lr, st = L.S.game; L.commit(st.turn, L.LR.botAction(st, st.turn)); });
    await sleep(1500);
    const vB1 = await B.evaluate(() => window.__lr.S.game.v), vA = await A.evaluate(() => window.__lr.S.game.v);
    ok(vB0 === vB1 && vA === vB0, `B's move is refused while paused (v ${vB0} -> ${vB1}, A ${vA})`);
    // B leaves for now and rejoins from Continue
    await B.click('#gsQuit'); await sleep(500);
    const card = await B.$eval('#gsContinue', e => e.textContent).catch(() => '');
    ok(card.includes(code), 'B has the room on Continue: ' + card.replace(/\s+/g, ' ').slice(0, 80));
    await B.click('#gsContinue .gs-row .go'); await sleep(2000);
    ok(await B.evaluate(() => !document.querySelector('#game').classList.contains('hidden')), 'B is straight back on the board');
    ok(!!(await B.$('#gsPause')), 'B still sees the pause sheet after rejoining');
    await B.click('#gsResume'); await sleep(1800);
    ok(!(await B.$('#gsPause')), 'B resumed: sheet closed');
    await A.bringToFront(); await sleep(2000);
    ok(!(await A.$('#gsPause')), "A's sheet closed after B resumed");
    await B.bringToFront(); await sleep(500);
    const v3 = await B.evaluate(() => window.__lr.S.game.v);
    await B.evaluate(() => { const L = window.__lr, st = L.S.game; L.commit(st.turn, L.LR.botAction(st, st.turn)); }); await sleep(1800);
    const v4 = await B.evaluate(() => window.__lr.S.game.v); await A.bringToFront(); await sleep(1800);
    const v5 = await A.evaluate(() => window.__lr.S.game.v);
    ok(v4 > v3 && v5 >= v4, `play goes on after resume (B ${v3} -> ${v4}, A sees ${v5})`);
    // leave for good
    await B.bringToFront(); await B.click('#menuBtn'); await sleep(200);
    const items = await B.$$eval('#overlayRoot .wide button', bs => bs.map(x => x.textContent));
    ok(items.includes('Leave for now') && items.includes('Leave for good'), 'online menu: ' + items.join(', '));
    await B.click('#mEnd'); await sleep(200); await B.click('#overlayRoot #yes'); await sleep(500);
    ok(!(await B.$eval('#gsContinue', e => e.textContent).catch(() => '')).includes(code), 'Leave for good forgets the room');
    await ctx.close();
  }
  console.log(errs.length ? 'PAGE ERRORS:\n' + errs.join('\n') : 'PASS no page errors');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
