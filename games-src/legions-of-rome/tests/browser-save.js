// NODE_PATH=$(npm root -g) node tests/browser-save.js, against the static server on :8800
// Part A tests: (a) vs bots pause/save/resume, (b) pass-and-play resume, (c) two-tab online pause, (e) page errors
const { chromium } = require('playwright');
const URL = 'http://localhost:8800/legions-of-rome/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// waits for something on the page (evaluate fails while the page reloads into a war on another map)
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { const r = await p.evaluate(fn, arg).catch(() => null); if (r) return r; if (Date.now() - t0 > (ms || 20000)) return null; await sleep(80); } }
// a tap on a button that must be on screen with nothing over it (the software 3D board draws a frame or two a second, too slow for Playwright's own click)
const tap = async (p, sel) => { const there = s => { const e = document.querySelector(s); if (!e || !e.offsetWidth) return false; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!t && e.contains(t); }; if (!(await waitFor(p, there, sel))) throw new Error(sel + ' is not on screen, or covered'); return p.evaluate(s => document.querySelector(s).click(), sel); };
const onBoard = p => waitFor(p, () => { const L = window.__lr; return !!(L && L.S.game && L.R && !document.querySelector('#game').classList.contains('hidden')); }, null, 60000);
// saving, not pacing or the looks of the map: Fast bots, battles on the map, the flat map (tests/browser-leave.js saves and
// comes back on both 3D maps)
const SETUP = () => { localStorage.clear(); for (const [k, v] of [['lr:tour', '"done"'], ['lr:fastBots', 'true'], ['lr:battleView', '"map"'], ['lr:mapView', '"flat"']]) localStorage.setItem(k, v); };
// play the opening with the bot brain in one go (the engine's own moves, no animations), up to the start of pid's turn in
// round 2; from there on the test plays live
const opening = (p, pid) => p.evaluate(pid => { const L = window.__lr, LR = L.LR; let st = L.S.game, k = 0; while (k++ < 2000 && !(st.round >= 2 && st.turn === pid && st.step === 'move')) st = LR.apply(st, st.turn, LR.botAction(st, st.turn)); L.R.setState(null); L.S.game = st; L.onState(); }, pid); // (a clean board: none of it is replayed)
const key = st => JSON.stringify({ v: st.v, round: st.round, turn: st.turn, step: st.step, army: st.army, own: st.own, leaders: st.leaders, galleys: st.galleys, gold: st.players.map(p => p.gold) });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const watch = (p, tag) => { p.on('pageerror', e => errs.push(tag + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|Failed to load/i.test(m.text())) errs.push(tag + ': ' + m.text()); }); };
  // ---------- (a) vs bots ----------
  const vsBots = async () => {
    const ctx = await b.newContext({ viewport: { width: 900, height: 640 } }); const p = await ctx.newPage(); watch(p, 'a');
    await p.goto(URL); await p.evaluate(SETUP); await p.reload(); await sleep(400);
    ok(await p.$eval('#gsContinue', e => e.hidden).catch(() => true), 'no Continue card with nothing saved');
    await tap(p, '#startBots'); ok(await onBoard(p), 'a war vs bots starts'); await opening(p, 3); // the bot before the person
    // the human plays a few turns with the bot brain; bots answer live
    for (let i = 0; i < 400; i++) {
      const r = await p.evaluate(() => { const L = window.__lr, st = L.S.game; if (!st.players[st.turn].bot) return 'done'; if (!st.players[st.turn].bot && !L.R.busy() && !L.S.acting) { L.commit(st.turn, L.LR.botAction(st, st.turn)); } return st.round + ':' + st.turn; });
      if (r === 'done') break; await sleep(120);
    }
    // wait for a bot's turn, then pause in the middle of it
    for (let i = 0; i < 300; i++) { if (await p.evaluate(() => { const L = window.__lr, st = L.S.game; if (st.players[st.turn].bot && st.step === 'move') return true; if (!st.players[st.turn].bot && !L.R.busy() && !L.S.acting) L.commit(st.turn, L.LR.botAction(st, st.turn)); return false; })) break; await sleep(120); }
    await sleep(300);
    await tap(p, '#pauseBtn'); await sleep(200);
    ok(!!(await p.$('#gsPause')), 'pause sheet shows (vs bots)');
    await sleep(1500); // let any running animation end
    const v0 = await p.evaluate(() => window.__lr.S.game.v); await sleep(3000);
    const v1 = await p.evaluate(() => window.__lr.S.game.v);
    ok(v0 === v1, `no bot moves during the pause (v ${v0} -> ${v1})`);
    const before = await p.evaluate(() => window.__lr.S.game);
    await tap(p, '#gsQuit'); await sleep(400);
    ok(await p.evaluate(() => !document.querySelector('#title').classList.contains('hidden')), 'Save and quit goes to the start screen');
    await p.reload(); await sleep(800);
    const card = await p.$eval('#gsContinue', e => !e.hidden && e.textContent).catch(() => null);
    ok(!!card && /War vs 3 bots/.test(card), 'Continue card after reload: ' + (card || '').replace(/\s+/g, ' ').slice(0, 90));
    const after = await p.evaluate(() => { document.querySelector('#gsContinue .gs-row .go').click(); return window.__lr.S.game; });
    if (key(before) !== key(after)) { const A1 = JSON.parse(key(before)), B1 = JSON.parse(key(after)); for (const k in A1) if (JSON.stringify(A1[k]) !== JSON.stringify(B1[k])) console.log('DIFF', k, JSON.stringify(A1[k]).slice(0, 300), '||', JSON.stringify(B1[k]).slice(0, 300)); }
    ok(key(before) === key(after), `state identical after Continue (round ${after.round}, turn ${after.turn}, step ${after.step}, v ${after.v})`);
    ok(await p.evaluate(() => !document.querySelector('#game').classList.contains('hidden')), 'back on the board');
    // bots carry on by themselves
    await waitFor(p, v => window.__lr.S.game.v > v, after.v, 15000);
    const v2 = await p.evaluate(() => window.__lr.S.game.v);
    ok(v2 > after.v, `bots carry on after resume (v ${after.v} -> ${v2})`);
    // menu: Save and quit / End this game present
    await p.evaluate(() => { const st = window.__lr.S.game; }); await tap(p, '#menuBtn'); await sleep(200);
    const items = await p.$$eval('#overlayRoot .wide button', bs => bs.map(x => x.textContent));
    ok(items.join('|').includes('Pause') && items.includes('Save and quit') && items.includes('End this game'), 'menu items: ' + items.join(', '));
    await tap(p, '#overlayRoot [data-close]');
    // a new game asks first
    await p.evaluate(() => window.__lr.pause()); await tap(p, '#gsQuit'); await sleep(300);
    await tap(p, '#startBots'); await sleep(300);
    const ask = await p.$eval('#overlayRoot .sheet', e => e.textContent).catch(() => '');
    ok(/A new one replaces it/.test(ask), 'starting a new game with a save asks first');
    await tap(p, '#overlayRoot [data-close]'); await sleep(200);
    // finish the war: continue, then fast-forward with the bot brain to the end
    await tap(p, '#gsContinue .gs-row .go'); await sleep(500);
    await p.evaluate(() => { const L = window.__lr, LR = L.LR; let st = JSON.parse(JSON.stringify(L.S.game)), k = 0; const bots = st.players.map(p => p.bot);
      st.players.forEach(p => { p.bot = true; }); // the bot brain answers for the person at the Olympics too
      while (st.phase === 'play' && k++ < 80000) { const n = st.oly ? LR.olyNext(st) : { pid: st.turn, a: LR.botAction(st, st.turn) }; st = LR.apply(st, n.pid, n.a); }
      st.players.forEach((p, i) => { p.bot = bots[i]; }); L.S.game = st; L.onState(); });
    ok(!!(await waitFor(p, () => !!document.querySelector('#overBtns'), null, 20000)), 'game over screen after a normal finish');
    const who = await p.$eval('#overlayRoot .sheet', e => e.textContent).catch(() => '');
    ok(/Who you fought/.test(who), '"Who you fought" reveal still shows');
    ok(await p.evaluate(() => (v => !v || JSON.parse(v).payload == null)(localStorage.getItem('arcade:save:lr'))), 'save cleared at game over');
    // ?resume=1
    await tap(p, '#overBtns .btn.go'); ok(await waitFor(p, () => { const L = window.__lr; return !!(L && L.R && L.S.game && L.S.game.phase === 'play' && !document.querySelector('#game').classList.contains('hidden')); }, null, 60000), 'Another war starts (on its own new map)');
    const gid = await p.evaluate(() => window.__lr.S.game.gid);
    await p.evaluate(() => { window.__lr.pause(); }); await sleep(100); await tap(p, '#gsQuit'); await sleep(200);
    await p.goto(URL + '?resume=1');
    ok(await onBoard(p) && await p.evaluate(g => window.__lr.S.game.gid === g, gid), '?resume=1 resumes straight away');
    await ctx.close();
  };
  // ---------- (b) pass and play ----------
  const oneDevice = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); watch(p, 'b');
    await p.goto(URL); await p.evaluate(SETUP); await p.reload(); await sleep(400);
    await tap(p, '.tabs [data-mode=pass]'); await tap(p, '#passAdd'); // 3 seats: make the third a bot
    await tap(p, '#passSeats .seat:nth-child(3) [data-t]');
    await tap(p, '#startPass'); ok(await onBoard(p), 'a one-device war starts'); await opening(p, 0);
    for (let i = 0; i < 300; i++) {
      const r = await p.evaluate(() => { const L = window.__lr, st = L.S.game; if (st.round >= 2 && st.turn === 1 && st.step === 'buy') return 'done'; if (!st.players[st.turn].bot && !L.R.busy() && !L.S.acting) L.commit(st.turn, L.LR.botAction(st, st.turn)); return 1; });
      if (r === 'done') break; await sleep(100);
    }
    const before = await p.evaluate(() => ({ g: window.__lr.S.game, viewer: window.__lr.S.viewer }));
    await tap(p, '#menuBtn'); await sleep(200); await tap(p, '#mLeave'); await sleep(300);
    await p.reload(); await sleep(800);
    const card = await p.$eval('#gsContinue', e => e.textContent).catch(() => '');
    ok(/One-device war/.test(card), 'pass-and-play save labelled One-device war');
    await tap(p, '#gsContinue .gs-row .go'); await sleep(600);
    const after = await p.evaluate(() => ({ g: window.__lr.S.game, viewer: window.__lr.S.viewer, hint: document.querySelector('#hint').textContent }));
    ok(key(before.g) === key(after.g) && before.viewer === after.viewer, `pass-and-play state and viewer identical (turn ${after.g.turn} ${after.g.step}, viewer ${after.viewer})`);
    ok(/Spend your treasury/.test(after.hint), 'the right player gets the buy tablet: ' + after.hint.slice(0, 60));
    await ctx.close();
  };
  // ---------- (c) online, two tabs ----------
  const online = async () => {
    const ctx = await b.newContext({ viewport: { width: 800, height: 600 } });
    const A = await ctx.newPage(), B = await ctx.newPage(); watch(A, 'A'); watch(B, 'B');
    await A.goto(URL); await A.evaluate(SETUP); await A.reload(); await B.goto(URL); await sleep(400);
    await A.bringToFront(); await A.fill('#myName', 'Alba'); await tap(A, '.tabs [data-mode=online]'); await tap(A, '#createRoom'); await sleep(800);
    const code = await A.$eval('#lobbyCode', e => e.textContent.trim());
    await tap(A, '#addBot'); await sleep(500);
    await B.bringToFront(); await B.fill('#myName', 'Brutus'); await tap(B, '.tabs [data-mode=online]'); await B.fill('#joinCode', code); await tap(B, '#joinRoom'); await sleep(1500);
    await A.bringToFront(); await tap(A, '#startOnline'); await sleep(2500);
    await B.bringToFront(); await sleep(1500);
    const bIdx = await B.evaluate(() => window.__lr.S.viewer);
    // play until it's B's turn (A and B play with the bot brain; A hosts the bot)
    for (let i = 0; i < 400; i++) {
      const pg = i % 2 ? A : B; await pg.bringToFront();
      const r = await pg.evaluate(bi => { const L = window.__lr, st = L.S.game; if (!st) return 'x'; if (st.turn === bi && st.round >= 1 && st.step === 'move' && st.v > 5) return 'done'; const me = L.S.viewer; if (st.turn === me && !L.R.busy() && !L.S.acting) L.commit(st.turn, L.LR.botAction(st, st.turn)); return st.turn; }, bIdx);
      if (r === 'done') break; await sleep(250);
    }
    await sleep(1500);
    await A.bringToFront(); await tap(A, '#pauseBtn'); await sleep(1800);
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
    await tap(B, '#gsQuit'); await sleep(500);
    const card = await B.$eval('#gsContinue', e => e.textContent).catch(() => '');
    ok(card.includes(code), 'B has the room on Continue: ' + card.replace(/\s+/g, ' ').slice(0, 80));
    await tap(B, '#gsContinue .gs-row .go'); await sleep(2000);
    ok(await B.evaluate(() => !document.querySelector('#game').classList.contains('hidden')), 'B is straight back on the board');
    ok(!!(await B.$('#gsPause')), 'B still sees the pause sheet after rejoining');
    await tap(B, '#gsResume'); await sleep(1800);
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
    await B.bringToFront(); await tap(B, '#menuBtn'); await sleep(200);
    const items = await B.$$eval('#overlayRoot .wide button', bs => bs.map(x => x.textContent));
    ok(items.includes('Leave for now') && items.includes('Leave for good'), 'online menu: ' + items.join(', '));
    await tap(B, '#mEnd'); await sleep(200); await tap(B, '#overlayRoot #yes'); await sleep(500);
    ok(!(await B.$eval('#gsContinue', e => e.textContent).catch(() => '')).includes(code), 'Leave for good forgets the room');
    await ctx.close();
  };
  await Promise.all([vsBots(), oneDevice(), online()]); // each in its own browser context, so side by side
  console.log(errs.length ? 'PAGE ERRORS:\n' + errs.join('\n') : 'PASS no page errors');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close(); process.exit(fails || errs.length ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
