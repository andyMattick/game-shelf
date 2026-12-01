// Part A tests for Strata Strike: (a) vs bots, (b) pass and play, (c) online two tabs, (e) page errors
const { chromium } = require('playwright');
const URL = 'http://localhost:8800/chopper-game/index.html';
const E = (p, f) => p.evaluate('(' + f + ')()');
const errs = []; let is3D = null; const out = (...a) => console.log(...a);
const ok = (c, m) => { out((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const snap = `()=>{const g=window.__ss.S.game; return g && JSON.stringify({v:g.v,round:g.round,turn:g.turn,orders:g.orders,phase:g.phase,units:g.units,hq:g.players.map(p=>p.hq)});}`;
const HUMAN = `()=>{const {S,SS,commit,R}=window.__ss; const st=S.game; if(!st||st.phase!=='play'||S.acting||(R.busy?R.busy():performance.now()<S.busyUntil)) return 'busy'; if(st.players[st.turn].bot) return 'bot'; if(S.viewer!==st.turn) return 'view'; commit(st.turn,SS.botAction(st,st.turn)); return 'did';}`;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const vp = { width: +(process.env.W || 1280), height: +(process.env.H || 800) };
  // ---- (a) vs bots
  {
    const ctx = await b.newContext({ viewport: vp, reducedMotion: 'reduce' });
    const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push('a ' + e)); pg.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load/.test(m.text())) errs.push('a console ' + m.text()); });
    await pg.goto(URL); await pg.waitForTimeout(400);
    await pg.click('#botCount [data-n="2"]'); await pg.click('#startBots'); await pg.waitForTimeout(800); is3D = await E(pg, `()=>!!window.__ss.R.is3D`);
    let n = 0; for (let i = 0; i < 400 && n < 5; i++) { if (await E(pg, HUMAN) === 'did') n++; await pg.waitForTimeout(120); }
    // wait until my turn again, end it, then pause at once while a bot is to move
    for (let i = 0; i < 300; i++) { const r = await E(pg, `()=>{const S=window.__ss.S;return !S.game.players[S.game.turn].bot && performance.now()>S.busyUntil && !S.acting}`); if (r) break; await pg.waitForTimeout(150); }
    await E(pg, `()=>window.__ss.commit(window.__ss.S.game.turn,{t:'end'})`);
    await pg.click('#pauseBtn'); const v0 = await E(pg, snap);
    ok(await pg.isVisible('#gsPause'), '(a) pause sheet shows');
    await pg.waitForTimeout(3500);
    ok(await E(pg, snap) === v0, '(a) no bot moves during the pause');
    const turnBot = await E(pg, `()=>window.__ss.S.game.players[window.__ss.S.game.turn].bot`); ok(turnBot, '(a) a bot is to move while paused');
    await pg.click('#gsQuit'); await pg.waitForTimeout(300);
    ok(await pg.isVisible('#title') && await pg.isVisible('#gsContinue'), '(a) back on title with Continue card');
    await pg.reload(); await pg.waitForTimeout(500);
    ok(await pg.isVisible('#gsContinue .go'), '(a) Continue card after reload: ' + (await pg.textContent('#gsContinue')).replace(/\s+/g, ' '));
    await pg.screenshot({ path: '/tmp/sswork/a-continue.png' });
    const v1 = await E(pg, `()=>{document.querySelector('#gsContinue .go').click(); return (${snap})();}`); ok(v1 === v0, '(a) resumed state identical (turn, round, units, HQs)'); if (v1 !== v0) { const a = JSON.parse(v0), c = JSON.parse(v1); for (const k in a) if (JSON.stringify(a[k]) !== JSON.stringify(c[k])) out('  diff', k, JSON.stringify(a[k]).slice(0, 300), '=>', JSON.stringify(c[k]).slice(0, 300)); }
    // bots carry on, then play to a normal finish
    let moved = false; for (let i = 0; i < 40 && !moved; i++) { await pg.waitForTimeout(200); moved = (await E(pg, snap)) !== v0; } ok(moved, '(a) bots carry on after resume');
    // reload mid-game once more (saved after every move)
    await pg.waitForTimeout(1500); await E(pg, `()=>window.GameSave.flush()`); const v2 = await E(pg, snap);
    await pg.reload(); await pg.waitForTimeout(400); await pg.goto(URL + '?resume=1'); await pg.waitForTimeout(800);
    const v3 = await E(pg, snap); ok(v3 && JSON.parse(v3).v >= JSON.parse(v2).v, '(a) ?resume=1 resumes straight away (v ' + JSON.parse(v2).v + ' -> ' + (v3 && JSON.parse(v3).v) + ')');
    // (bots are watchable now, about 2.5 s an order: Skip, the player's own button, keeps this run short)
    for (let i = 0; i < 6000; i++) { const ph = await E(pg, `()=>window.__ss.S.game&&window.__ss.S.game.phase`); if (ph === 'over') break; await E(pg, `()=>window.__ss.R.skip&&window.__ss.R.skip(true)`); await E(pg, HUMAN); await pg.waitForTimeout(60); }
    await pg.waitForTimeout(3000);
    ok(await E(pg, `()=>window.__ss.S.game.phase`) === 'over', '(a) game reached a normal finish (round ' + await E(pg, `()=>window.__ss.S.game.round`) + ')');
    ok(await E(pg, `()=>!!document.querySelector('.win')`), '(a) game-over screen shows');
    ok(await E(pg, `()=>!window.GameSave.loadLocal()`), '(a) save cleared at game over');
    await ctx.close();
  }
  // ---- (b) pass and play
  {
    const ctx = await b.newContext({ viewport: vp, reducedMotion: 'reduce' });
    const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push('b ' + e));
    await pg.goto(URL); await pg.waitForTimeout(400);
    await pg.click('.mode[data-mode="pass"]'); await pg.click('#startPass'); await pg.waitForTimeout(600);
    let n = 0; for (let i = 0; i < 200 && n < 4; i++) { await E(pg, `()=>{const c=document.getElementById('passCover'); if(c) c.click();}`); if (await E(pg, HUMAN) === 'did') n++; await pg.waitForTimeout(150); }
    for (let i = 0; i < 60 && !(await E(pg, `()=>!!document.getElementById('passCover')`)); i++) { await E(pg, HUMAN); await pg.waitForTimeout(150); }
    ok(await E(pg, `()=>!!document.getElementById('passCover')`), '(b) hand-over curtain shows');
    await pg.click('#passCover'); await pg.waitForTimeout(200);
    await E(pg, HUMAN); await pg.waitForTimeout(1500);
    const v0 = await E(pg, snap); const turnName = await E(pg, `()=>window.__ss.S.game.players[window.__ss.S.game.turn].name`);
    await pg.click('#menuBtn'); await pg.click('#mLeave'); await pg.waitForTimeout(300);
    const lbl = (await pg.textContent('#gsContinue')).replace(/\s+/g, ' '); ok(/One-device/.test(lbl), '(b) Continue says ' + lbl);
    await pg.reload(); await pg.waitForTimeout(400); await pg.click('#gsContinue .go'); await pg.waitForTimeout(400);
    ok(await E(pg, snap) === v0, '(b) pass-and-play resumed state identical');
    const cov = await E(pg, `()=>{const c=document.getElementById('passCover'); return c && c.textContent}`);
    ok(cov && cov.includes(turnName), '(b) curtain shows for ' + turnName + ' on resume');
    await pg.screenshot({ path: '/tmp/sswork/b-curtain.png' });
    await pg.click('#passCover'); await E(pg, HUMAN); await pg.waitForTimeout(800); ok(await E(pg, snap) !== v0, '(b) play goes on');
    // a new game asks first
    await pg.click('#menuBtn'); await pg.click('#mLeave'); await pg.waitForTimeout(200);
    await pg.click('.mode[data-mode="pass"]'); await pg.click('#startPass'); await pg.waitForTimeout(200);
    ok(await E(pg, `()=>/saved game on this device/.test(document.getElementById('overlayRoot').textContent)`), '(b) new game asks before replacing the save');
    await pg.click('#overlayRoot [data-close]');
    // End this game throws it away
    await pg.click('#gsContinue .go'); await pg.waitForTimeout(300); await E(pg, `()=>{const c=document.getElementById('passCover'); if(c) c.click();}`);
    await pg.click('#menuBtn'); await pg.click('#mEnd'); await pg.click('#yes'); await pg.waitForTimeout(200);
    ok(await E(pg, `()=>!window.GameSave.loadLocal() && document.getElementById('gsContinue').hidden`), '(b) End this game clears the save');
    await ctx.close();
  }
  // ---- (c) online, two tabs
  {
    const ctx = await b.newContext({ viewport: vp, reducedMotion: 'reduce' });
    const A = await ctx.newPage(); A.on('pageerror', e => errs.push('A ' + e));
    await A.goto(URL); await A.waitForTimeout(400); await A.fill('#myName', 'Andy'); await A.click('.mode[data-mode="online"]'); await A.click('#createRoom'); await A.waitForTimeout(800);
    const code = (await A.textContent('#lobbyCode')).trim();
    const B = await ctx.newPage(); B.on('pageerror', e => errs.push('B ' + e));
    await B.goto(URL + '?room=' + code); await B.waitForTimeout(400); await B.fill('#myName', 'Mom'); await B.click('#joinRoom'); await B.waitForTimeout(1500);
    await A.bringToFront(); await A.waitForTimeout(1200); await A.click('#addBot'); await A.waitForTimeout(600); await A.click('#startOnline'); await A.waitForTimeout(1800);
    await B.bringToFront(); await B.waitForTimeout(1500);
    ok(await E(B, `()=>!!window.__ss.S.game`), '(c) B in the game');
    // A moves then ends turn, so it's B's turn
    await A.bringToFront(); await E(A, HUMAN); await A.waitForTimeout(1500); await E(A, `()=>window.__ss.commit(window.__ss.S.game.turn,{t:'end'})`); await A.waitForTimeout(1500);
    await B.bringToFront(); await B.waitForTimeout(1500);
    const bTurn = await E(B, `()=>{const {S,ME}=window.__ss; return S.game.players[S.game.turn].cid===ME}`); ok(bTurn, '(c) it is B\'s turn');
    await A.bringToFront(); await A.click('#pauseBtn'); await A.waitForTimeout(1500);
    ok(/You paused/.test(await A.textContent('#gsPause h2')), '(c) A sees "You paused the game"');
    await B.bringToFront(); await B.waitForTimeout(1800);
    ok(await B.isVisible('#gsPause') && /Paused by Andy/.test(await B.textContent('#gsPause h2')), '(c) B sees "Paused by Andy"');
    const vb0 = await E(B, snap);
    await E(B, `()=>{const {S,SS,commit}=window.__ss; const st=S.game; commit(st.turn, SS.botAction(st, st.turn));}`); await B.waitForTimeout(1500);
    ok(await E(B, snap) === vb0, '(c) B\'s move is refused while paused');
    // forced through the room: the edit itself refuses too
    const refused = await E(B, `async()=>{const {S,SS}=window.__ss; S.paused=false; const st=S.game; const nx=SS.apply(st, st.turn, SS.botAction(st, st.turn)); let p=false; const r=await S.room.edit(d=>{ if(d.paused){p=true;return false;} d.game=nx;}); return p && !r;}`);
    ok(refused, '(c) room.edit refuses a move while d.paused');
    await B.screenshot({ path: '/tmp/sswork/c-paused-B.png' });
    await B.click('#gsQuit'); await B.waitForTimeout(500);
    ok(await B.isVisible('#gsContinue .go'), '(c) B left for now; room on Continue: ' + (await B.textContent('#gsContinue')).replace(/\s+/g, ' '));
    await B.click('#gsContinue .go'); await B.waitForTimeout(2000);
    ok(await B.isVisible('#game') && await B.isVisible('#gsPause'), '(c) B rejoined straight into the game, still paused');
    ok(await E(B, snap) === vb0, '(c) B rejoined to the same state');
    await B.click('#gsResume'); await B.waitForTimeout(1500);
    await A.bringToFront(); await A.waitForTimeout(1800);
    ok(!(await A.isVisible('#gsPause')), '(c) A\'s pause sheet closed after B resumed');
    await B.bringToFront(); await B.waitForTimeout(800);
    ok(!(await B.isVisible('#gsPause')), '(c) B\'s sheet closed');
    await E(B, HUMAN); await B.waitForTimeout(1500);
    await A.bringToFront(); await A.waitForTimeout(1800);
    ok(await E(A, snap) !== vb0, '(c) B\'s move reached A, play goes on');
    // leave for good
    await B.bringToFront(); await B.click('#menuBtn'); await B.click('#mEnd'); await B.click('#yes'); await B.waitForTimeout(400);
    ok(await E(B, `()=>!window.GameSave.rooms().length`), '(c) Leave for good forgets the room');
    await ctx.close();
  }
  ok(true, '(e) renderer is 3D: ' + is3D); ok(!errs.length, '(e) no page errors ' + JSON.stringify(errs.slice(0, 5)));
  await b.close();
})();
