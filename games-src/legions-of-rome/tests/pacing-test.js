// Bots are always watchable (Andy, Nov 29, 2026): each other Caesar's march shows as pick -> path -> march, one at a
// time, with sane gaps; buy phases end with a summary; a tap skips a step and Skip the rest; Fast bots (menu) turns the
// beats off and is remembered; ⏸️ holds the sequence; the 2D fallback plays the same beats; two tabs online see the
// same sequence.   NODE_PATH=$(npm root -g) node tests/pacing-test.js [shots-tag]
// (Battles here use the map view: the arena's own beats, pause and sizes are checked by tests/arena-shots.js.)
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/legions-of-rome/index.html';
const TAG = process.argv[2] || 'pacing';
const PARTS = (process.argv[3] || 'desktop,phone,2d,online').split(','); // run only some parts: desktop,phone,2d,online
const SHOTS = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const errors = [];
const watchErr = (p, tag) => p.on('pageerror', e => errors.push(tag + ': ' + e.message));
// the human plays with the bot brain whenever it's their turn and the board is still
const humanStep = p => p.evaluate(() => { const L = window.__lr, st = L.S.game; if (!st || st.phase !== 'play') return 'over'; if (!st.players[st.turn].bot && !L.R.busy() && !L.S.acting) { const a = L.LR.botAction(st, st.turn); if (a) L.commit(st.turn, a); } return st.players[st.turn].bot ? 'bot' : 'me'; });
const log = p => p.evaluate(() => (window.__lrSeqLog || []).slice());
// a quick human turn (this machine renders WebGL in software, a few fps): just end moving, fight with the bot brain, end buying
const quickStep = p => p.evaluate(() => { const L = window.__lr, st = L.S.game; if (!st || st.phase !== 'play') return 'over'; if (!st.players[st.turn].bot && !L.R.busy() && !L.S.acting) { const a = st.step === 'move' ? { t: 'endMove' } : st.step === 'buy' ? { t: 'endTurn' } : L.LR.botAction(st, st.turn); if (a) L.commit(st.turn, a); } return st.players[st.turn].bot ? 'bot' : 'me'; });
// every march by someone else: pick, then aim, then go, for the same move, with each beat on screen long enough
function checkBeats(L, me) {
  let steps = L.filter(Boolean); const first = steps.findIndex(s => s.stage === 'pick'); steps = first < 0 ? [] : steps.slice(first); // a march already under way when the log started doesn't count
  const moves = []; let bad = [];
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]; if (s.stage !== 'pick') continue;
    const a = steps[i + 1], g = steps[i + 2];
    const same = x => x && x.pid === s.pid && x.from === s.from && x.to === s.to;
    if (i + 2 >= steps.length && (!a || a.stage === 'aim')) continue; // the run stopped mid-move
    if (!(a && a.stage === 'aim' && same(a) && g && g.stage === 'go' && same(g))) { bad.push('order@' + i); continue; }
    moves.push({ pid: s.pid, kind: s.kind, pickMs: a.at - s.at, aimMs: g.at - a.at });
  }
  if (steps.some(s => s.pid === me && /pick|aim|go/.test(s.stage))) bad.push('own moves got beats');
  const gos = steps.filter(s => s.stage === 'go').length;
  if (gos !== moves.length) bad.push(`go without pick/aim (${gos} vs ${moves.length})`);
  const short = moves.filter(m => m.pickMs < 700 || m.aimMs < 700);
  return { moves, bad, short };
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });

  for (const kind of ['desktop', 'phone'].filter(k => PARTS.includes(k))) {
    const phone = kind === 'phone';
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); p.setDefaultTimeout(240000); watchErr(p, kind);
    const shot = name => p.screenshot({ path: path.join(SHOTS, `${TAG}-${kind}-${name}.jpg`), type: 'jpeg', quality: 78 });
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); localStorage.setItem('lr:battleView', '"map"'); localStorage.setItem('lr:bots', '2'); }); await p.reload(); await sleep(500);
    await p.click('#startBots', { noWaitAfter: true }); await sleep(2000);
    await p.evaluate(() => { window.__lrSeqLog = []; });
    const me = await p.evaluate(() => window.__lr.S.viewer);
    // ---- play until every bot has had a full turn (and at least one bot march with a summary seen)
    const shots = new Set(); const t0 = Date.now(); let botTurns = 0, lastTurn = null;
    while (Date.now() - t0 < 900000) {
      const r = await humanStep(p);
      const [stage, turn, round] = await p.evaluate(() => { const L = window.__lr; return [L.S.seq && L.S.seq.stage, L.S.game.turn, L.S.game.round]; });
      if (turn !== lastTurn) { if (lastTurn != null && lastTurn !== me) botTurns++; lastTurn = turn; }
      if (stage && !shots.has(stage) && /pick|aim|go|summary/.test(stage)) { shots.add(stage); await shot('bot-' + stage); }
      const L = await log(p);
      if (botTurns >= 2 && L.some(s => s && s.stage === 'summary') && L.some(s => s && s.stage === 'go') && r === 'me') break;
      if (round > 4 && botTurns >= 2 && r === 'me') break;
      await sleep(60);
    }
    const L = await log(p), c = checkBeats(L, me);
    console.log(`   ${kind}: ${c.moves.length} watched marches; pick beat ${Math.min(...c.moves.map(m => m.pickMs))}-${Math.max(...c.moves.map(m => m.pickMs))} ms, path beat ${Math.min(...c.moves.map(m => m.aimMs))}-${Math.max(...c.moves.map(m => m.aimMs))} ms`);
    ok(c.moves.length > 0 && !c.bad.length, `${kind}: every bot march plays pick > path > march, one at a time, never for my own moves ${c.bad.join(', ')}`);
    ok(!c.short.length, `${kind}: each pick and path beat stays at least 0.7 s (code: 0.9 s each) ${JSON.stringify(c.short.slice(0, 2))}`);
    const sum = L.filter(s => s && s.stage === 'summary');
    ok(sum.length > 0, `${kind}: a bot's buy phase ends with a "bought" summary (${sum.length} seen)`);
    ok(L.filter(s => s && s.stage === 'buy').length > 0, `${kind}: each thing a bot buys shows on its own (${L.filter(s => s && s.stage === 'buy').length} buys)`);
    // the hint describes the beat and offers Skip; tap targets are at least 40 px
    // ---- skip: during a bot march, a tap on the map skips one beat; Skip ▸▸ the rest
    await p.evaluate(() => { window.__lrSeqLog = []; });
    let seen = false; const t1 = Date.now();
    while (Date.now() - t1 < 900000) { await quickStep(p); const st = await p.evaluate(() => window.__lr.S.seq && window.__lr.S.seq.stage); if (st === 'pick' && await p.evaluate(() => window.__lr.R.beat() === 'pick')) { seen = true; break; } await sleep(30); }
    if (seen) {
      // hold first (screenshots are slow on this machine), then look
      const before = (await log(p)).length;
      await p.evaluate(() => window.__lr.pause()); await sleep(2500);
      const held = (await log(p)).length, beatHeld = await p.evaluate(() => window.__lr.R.beat && window.__lr.R.beat());
      ok(held === before && beatHeld === 'pick', `${kind}: ⏸️ holds the sequence on its beat (${before} -> ${held} steps, beat ${beatHeld})`);
      await p.evaluate(() => { const g = document.getElementById('gsPause'); if (g) g.style.display = 'none'; });
      const info = await p.evaluate(() => { const h = document.querySelector('#hint').innerText, b = document.querySelector('#seqSkip'); const r = b && b.getBoundingClientRect(); return { h, w: r ? r.width : 0, hh: r ? r.height : 0 }; });
      ok(/picks/.test(info.h) && info.w >= 40 && info.hh >= 40, `${kind}: the dock says what the bot picked and shows Skip (${info.h.slice(0, 70)}; ${Math.round(info.w)}x${Math.round(info.hh)})`);
      await shot('bot-hint');
      // a tap on the map, still held, finishes the beat it's on
      const cv = await p.evaluate(() => { const b = document.querySelector('#cv').getBoundingClientRect(); return { x: b.left + b.width * 0.4, y: b.top + b.height * 0.4 }; });
      ok(!(await p.evaluate(() => window.__lr.R.beatDone())), `${kind}: the held beat still has time left`);
      if (phone) await p.touchscreen.tap(cv.x, cv.y); else await p.mouse.click(cv.x, cv.y);
      await sleep(300);
      ok(await p.evaluate(() => window.__lr.R.beatDone()), `${kind}: a tap on the map skips the rest of that beat`);
      await p.evaluate(() => { const g = document.getElementById('gsPause'); if (g) g.style.display = ''; });
      await p.click('#gsResume'); await p.waitForFunction(n => (window.__lrSeqLog || []).length > n, held, { timeout: 120000, polling: 200 }).catch(() => {});
      ok((await log(p)).length > held, `${kind}: resume carries on from the same beat`);
      // a held picture of the target beat (screenshots are too slow here to catch it live)
      if (await p.waitForFunction(() => window.__lr.R.beat() === 'aim', null, { timeout: 120000, polling: 30 }).then(() => true).catch(() => false)) { await p.evaluate(() => { window.__lr.S.paused = true; }); await sleep(1500); await shot('bot-aim-held'); await p.evaluate(() => { window.__lr.S.paused = false; }); }
      const ts = Date.now(); await p.evaluate(() => { const b = document.querySelector('#seqSkip'); if (b) b.click(); else window.__lr.R.skip(true); }); await p.waitForFunction(() => !window.__lr.R.busy(), null, { timeout: 60000, polling: 50 }).catch(() => {});
      ok(Date.now() - ts < 60000, `${kind}: (one unskipped beat takes up to ~60 s on this loaded software-GL machine) Skip ▸▸ finishes the rest of the queued steps (${((Date.now() - ts) / 1000).toFixed(1)} s)`);
    } else ok(false, `${kind}: saw no bot pick to test skipping`);
    // ---- Fast bots in the menu: remembered, and no beats
    await p.click('#menuBtn'); await p.click('#mFast');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('lr:fastBots')) === true), `${kind}: Fast bots turns on and is remembered on the device`);
    await p.evaluate(() => { window.__lrSeqLog = []; });
    { let turns = 0, last = null; const t2 = Date.now(); while (Date.now() - t2 < 600000 && turns < 3) { await quickStep(p); const t = await p.evaluate(() => window.__lr.S.game.turn); if (t !== last) { turns++; last = t; } await sleep(60); } }
    const fl = (await log(p)).filter(s => s && /pick|aim|go|summary|buy/.test(s.stage));
    ok(fl.length === 0, `${kind}: with Fast bots on, bots move with no beats (${fl.length} beats)`);
    await p.click('#menuBtn'); await p.click('#mFast');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('lr:fastBots')) === false), `${kind}: Fast bots turns off again (off by default)`);
    await p.click('#menuBtn'); await p.click('#mRules');
    ok(await p.evaluate(() => /Fast bots/.test(document.querySelector('.sheet').innerText) && /Skip/.test(document.querySelector('.sheet').innerText)), `${kind}: How to play explains watching, Skip and Fast bots`);
    await ctx.close();
  }

  // ---- the 2D fallback (no WebGL) plays the same beats
  if (PARTS.includes('2d')) { const ctx = await browser.newContext({ viewport: { width: 1000, height: 720 } });
    await ctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { if (/webgl/.test(k)) return null; return g.call(this, k, o); }; });
    const p = await ctx.newPage(); p.setDefaultTimeout(240000); watchErr(p, '2d');
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); localStorage.setItem('lr:battleView', '"map"'); localStorage.setItem('lr:bots', '1'); }); await p.reload(); await sleep(400);
    await p.click('#startBots', { noWaitAfter: true }); await sleep(1500); await p.evaluate(() => { window.__lrSeqLog = []; });
    const me = await p.evaluate(() => window.__lr.S.viewer); let shotDone = false;
    const t0 = Date.now(); while (Date.now() - t0 < 600000) { const r = await quickStep(p); const L = await log(p); const st = await p.evaluate(() => window.__lr.S.seq && window.__lr.S.seq.stage); if (st === 'aim' && !shotDone) { shotDone = true; await p.screenshot({ path: path.join(SHOTS, `${TAG}-2d-bot-aim.jpg`), type: 'jpeg', quality: 75 }); } if (L.some(s => s && s.stage === 'summary') && checkBeats(L, me).moves.length && r === 'me') break; await sleep(50); } // (a march already under way when the log started doesn't count: wait for a whole one)
    const c = checkBeats(await log(p), me);
    ok(await p.evaluate(() => !window.__lr.R.is3D) && c.moves.length > 0 && !c.bad.length && !c.short.length, `2D fallback: the same pick > path > march beats (${c.moves.length} marches ${c.bad.join(',')})`);
    await ctx.close(); }

  // ---- online: two tabs see the same sequence of the bot's beats
  if (PARTS.includes('online')) { const ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } });
    const A = await ctx.newPage(), B = await ctx.newPage(); A.setDefaultTimeout(240000); B.setDefaultTimeout(240000); watchErr(A, 'A'); watchErr(B, 'B');
    await A.goto(URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); localStorage.setItem('lr:battleView', '"map"'); }); await A.reload(); await B.goto(URL); await sleep(600);
    await A.bringToFront(); await A.fill('#myName', 'Alba'); await A.click('.tabs [data-mode=online]'); await A.click('#createRoom'); await sleep(800);
    const code = await A.$eval('#lobbyCode', e => e.textContent.trim());
    await A.click('#addBot'); await sleep(500);
    await B.bringToFront(); await B.fill('#myName', 'Brutus'); await B.click('.tabs [data-mode=online]'); await B.fill('#joinCode', code); await B.click('#joinRoom'); await sleep(1500);
    await A.bringToFront(); await A.click('#startOnline'); await sleep(2500);
    for (const P of [A, B]) { await P.bringToFront(); await sleep(800); await P.evaluate(() => { window.__lrSeqLog = []; }); }
    const botPid = await A.evaluate(() => window.__lr.S.game.players.findIndex(q => q.bot));
    const botBeats = P => P.evaluate(b => (window.__lrSeqLog || []).filter(s => s && s.pid === b).map(s => s.stage + ':' + (s.from ?? '') + '>' + (s.to ?? '')), botPid);
    // play two rounds: each tab plays its own turns with the bot brain; both tabs take turns at the front
    let rounds = 0; const t0 = Date.now();
    for (let i = 0; Date.now() - t0 < 1500000; i++) {
      const pg = i % 2 ? A : B; await pg.bringToFront();
      const r = await pg.evaluate(() => { const L = window.__lr, st = L.S.game; if (!st) return 0; const me = L.S.viewer; if (st.turn === me && !L.R.busy() && !L.S.acting) { const a = st.round > 1 && st.step === 'move' ? { t: 'endMove' } : st.round > 1 && st.step === 'buy' ? { t: 'endTurn' } : L.LR.botAction(st, st.turn); if (a) L.commit(st.turn, a); } return st.round; });
      rounds = r; if (r >= 3) break; await sleep(1500);
    }
    for (const P of [A, B]) { await P.bringToFront(); await P.waitForFunction(() => !window.__lr.R.busy(), null, { timeout: 300000, polling: 300 }).catch(() => {}); }
    const la = await botBeats(A), lb = await botBeats(B);
    console.log(`   A: ${la.length} bot beats, B: ${lb.length} bot beats (round ${rounds})`);
    const n = Math.min(la.length, lb.length);
    ok(n > 3 && la.slice(0, n).join(' ') === lb.slice(0, n).join(' ') && Math.abs(la.length - lb.length) <= 3, 'online: both screens show the same bot beats in the same order');
    await A.screenshot({ path: path.join(SHOTS, `${TAG}-online-A.jpg`), type: 'jpeg', quality: 75 });
    await ctx.close(); }

  ok(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
