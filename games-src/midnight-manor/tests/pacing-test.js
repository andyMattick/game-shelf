// Bots are always watchable (Andy, Nov 29, 2026): every action by another explorer shows what it picked (ring + bubble),
// then its target (dotted line + ring), then plays out (walk, dice, search), one action after another with sane gaps.
// A tap skips a step and Skip ▸▸ the rest; Fast bots (menu) turns the beats off and is remembered; ⏸️ holds the
// sequence; the 2D view plays the same beats; two tabs online see the same sequence.
//   NODE_PATH=$(npm root -g) node tests/pacing-test.js [shots-tag]
const { chromium } = require('playwright');
const path = require('path');
const URL = process.env.MM_URL || 'http://localhost:8800/midnight-manor/index.html';
const TAG = process.argv[2] || 'pacing';
const PARTS = (process.argv[3] || 'desktop,phone,flat,online').split(','); // run only some parts
const SHOTS = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'];
const errors = [];
const watchErr = (p, tag) => p.on('pageerror', e => errors.push(tag + ': ' + e.message));
// the human's turn, played with the bot brain (only when it's this screen's turn and nothing is moving)
const humanStep = page => page.evaluate(() => { const { S, MM, R, commit } = __mm; const st = S.game; if (!st || st.phase !== 'play' || R.busy() || S.acting) return false; if (st.turn !== S.viewer || st.players[st.turn].bot) return false; document.querySelectorAll('#passCover').forEach(e => e.remove()); document.querySelectorAll('#overlayRoot .overlay:not(.peek)').forEach(o => o.remove()); const a = MM.botAction(st, st.turn); commit(st.turn, a); return true; });
const log = p => p.evaluate(() => (window.__mmSeqLog || []).slice());
function checkBeats(L, me) {
  let s = L.filter(Boolean); const first = s.findIndex(x => x.stage === 'pick'); s = first < 0 ? [] : s.slice(first); // an action already under way when the log started doesn't count
  const acts = [], bad = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i].stage !== 'pick') continue;
    const a = s[i + 1], g = s[i + 2];
    if (i + 2 >= s.length && (!a || a.stage === 'aim')) continue; // the run stopped mid-action
    if (!(a && a.stage === 'aim' && a.pid === s[i].pid && a.t === s[i].t && g && g.stage === 'go' && g.pid === s[i].pid)) { bad.push('order@' + i); continue; }
    acts.push({ pid: s[i].pid, t: s[i].t, pickMs: a.at - s[i].at, aimMs: g.at - a.at });
  }
  if (s.some(x => x.pid === me)) bad.push('my own actions got beats');
  const short = acts.filter(a => a.pickMs < 700 || a.aimMs < 700);
  return { acts, bad, short };
}
const range = (xs, k) => xs.length ? `${Math.min(...xs.map(x => x[k]))}-${Math.max(...xs.map(x => x[k]))} ms` : 'none';

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });

  for (const kind of ['desktop', 'phone', 'flat'].filter(k => PARTS.includes(k))) {
    const phone = kind === 'phone';
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); p.setDefaultTimeout(240000); watchErr(p, kind);
    const shot = name => p.screenshot({ path: path.join(SHOTS, `${TAG}-${kind}-${name}.jpg`), type: 'jpeg', quality: 78 });
    await p.goto(URL + (kind === 'flat' ? '?flat=1' : '')); await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.click('.mode[data-mode="bots"]'); await p.click('#botCount [data-n="2"]'); await p.click('#startBots', { noWaitAfter: true }); await sleep(1200);
    await p.evaluate(() => { window.__mmSeqLog = []; });
    const me = await p.evaluate(() => __mm.S.viewer);
    if (kind === 'flat') ok(await p.evaluate(() => !__mm.R.rotate), 'flat: the 2D view is in use');
    // ---- play two full rounds
    const shots = new Set(), kinds = new Set(); const t0 = Date.now();
    while (Date.now() - t0 < (kind === 'flat' ? 150000 : 240000)) {
      await humanStep(p);
      const [stage, round, t] = await p.evaluate(() => [__mm.S.seq && __mm.S.seq.stage, __mm.S.game.round, __mm.S.seq && __mm.S.seq.t]);
      if (t) kinds.add(t);
      if (stage && !shots.has(stage) && kind !== 'flat') { shots.add(stage); await shot('bot-' + stage); }
      if (round >= 3) break;
      await sleep(50);
    }
    const c = checkBeats(await log(p), me);
    console.log(`   ${kind}: ${c.acts.length} watched bot actions (${[...new Set(c.acts.map(a => a.t))].join(', ')}); pick ${range(c.acts, 'pickMs')}, target ${range(c.acts, 'aimMs')}`);
    ok(c.acts.length >= 4 && !c.bad.length, `${kind}: every bot action plays pick > target > action, one at a time, never for my own ${c.bad.slice(0, 3).join(', ')}`);
    ok(!c.short.length, `${kind}: each pick and target beat stays at least 0.7 s (code: 0.9 s each) ${JSON.stringify(c.short.slice(0, 2))}`);
    if (kind === 'flat') { await p.screenshot({ path: path.join(SHOTS, `${TAG}-flat-bot.jpg`), type: 'jpeg', quality: 75 }); await ctx.close(); continue; }
    // ---- the dock says what the bot picked and offers Skip; pause holds; a tap skips a beat; Skip the rest
    await p.evaluate(() => { window.__mmSeqLog = []; });
    let seen = false; const t1 = Date.now();
    // a pick that started after the log was cleared (one already under way can end before the pause lands: a test race)
    while (Date.now() - t1 < 600000) { await humanStep(p); if (await p.evaluate(() => { const L = (window.__mmSeqLog || []).filter(Boolean); return __mm.R.beat() === 'pick' && L.length > 0 && L[L.length - 1].stage === 'pick'; })) { seen = true; break; } await sleep(30); }
    if (seen) {
      // hold first (screenshots are slow on this machine), then look
      const before = (await log(p)).length;
      await p.evaluate(() => __mm.pause()); await sleep(2500);
      const held = (await log(p)).length, beat = await p.evaluate(() => __mm.R.beat());
      ok(held === before && beat === 'pick', `${kind}: ⏸️ holds the sequence on its beat (${before} -> ${held} steps, beat ${beat})`);
      await p.evaluate(() => { const g = document.getElementById('gsPause'); if (g) g.style.display = 'none'; });
      const info = await p.evaluate(() => { const b = document.querySelector('#seqSkip'), r = b.getBoundingClientRect(); return { h: document.querySelector('#hint').innerText, w: r.width, hh: r.height, vis: !b.classList.contains('hidden') }; });
      ok(info.vis && info.h.length > 4 && !/Watching the others/.test(info.h) && info.w >= 40 && info.hh >= 40, `${kind}: the dock says what the bot is doing and shows Skip (“${info.h.slice(0, 60)}”, ${Math.round(info.w)}x${Math.round(info.hh)})`);
      await shot('bot-hint');
      const cv = await p.evaluate(() => { const b = document.querySelector('#cv').getBoundingClientRect(); return { x: b.left + b.width * 0.5, y: b.top + b.height * 0.47 }; }); // clear of the floor buttons on a phone
      ok(!(await p.evaluate(() => __mm.R.beatDone())), `${kind}: the held beat still has time left`);
      if (phone) await p.touchscreen.tap(cv.x, cv.y); else await p.mouse.click(cv.x, cv.y);
      await sleep(300);
      ok(await p.evaluate(() => __mm.R.beatDone()), `${kind}: a tap on the house skips the rest of that beat`);
      await p.evaluate(() => { const g = document.getElementById('gsPause'); if (g) g.style.display = ''; });
      await p.click('#gsResume'); await p.waitForFunction(n => (window.__mmSeqLog || []).length > n, held, { timeout: 120000, polling: 200 }).catch(() => {});
      ok((await log(p)).length > held, `${kind}: resume carries on from the same beat`);
      // a held picture of the target beat (screenshots are too slow here to catch it live)
      if (await p.waitForFunction(() => __mm.R.beat() === 'aim', null, { timeout: 120000, polling: 30 }).then(() => true).catch(() => false)) { await p.evaluate(() => { __mm.S.paused = true; }); await sleep(1500); await shot('bot-aim-held'); await p.evaluate(() => { __mm.S.paused = false; }); }
      const ts = Date.now(); await p.evaluate(() => { const b = document.querySelector('#seqSkip'); if (b && !b.classList.contains('hidden')) b.click(); else __mm.R.skip(true); }); await p.waitForFunction(() => !__mm.R.busy(), null, { timeout: 60000, polling: 50 }).catch(() => {});
      ok(Date.now() - ts < 60000, `${kind}: (one unskipped beat takes up to ~60 s on this loaded software-GL machine) Skip ▸▸ finishes the queued steps (${((Date.now() - ts) / 1000).toFixed(1)} s)`);
    } else ok(false, `${kind}: saw no bot pick to test skipping`);
    // ---- Fast bots
    await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    await p.click('#menuBtn'); await p.click('#mFast');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('mm:fastBots')) === true), `${kind}: Fast bots turns on and is remembered on the device`);
    await p.evaluate(() => { window.__mmSeqLog = []; });
    { const r0 = await p.evaluate(() => __mm.S.game.round); const t2 = Date.now(); while (Date.now() - t2 < 120000) { await humanStep(p); if (await p.evaluate(r => __mm.S.game.round > r || __mm.S.game.phase !== 'play', r0)) break; await sleep(60); } }
    ok((await log(p)).filter(Boolean).length === 0, `${kind}: with Fast bots on, the bots act with no beats`);
    await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    await p.click('#menuBtn'); await p.click('#mFast');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('mm:fastBots')) === false), `${kind}: Fast bots turns off again (off by default)`);
    await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    await p.evaluate(() => { const b = document.createElement('button'); b.dataset.open = 'rules'; document.body.appendChild(b); b.click(); b.remove(); }); await sleep(200);
    ok(await p.evaluate(() => { const r = document.querySelector('.sheet.rules'); return !!r && /Fast bots/.test(r.innerText) && /Skip/.test(r.innerText); }), `${kind}: How to play explains watching, Skip and Fast bots`);
    await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    await ctx.close();
  }

  // ---- online: two tabs, the bot's beats in the same order on both
  if (PARTS.includes('online')) { const ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } });
    const A = await ctx.newPage(), B = await ctx.newPage(); A.setDefaultTimeout(240000); B.setDefaultTimeout(240000); watchErr(A, 'A'); watchErr(B, 'B');
    await A.goto(URL); await A.evaluate(() => localStorage.clear()); await A.reload(); await B.goto(URL);
    await A.bringToFront(); await A.fill('#myName', 'Ann'); await A.click('.mode[data-mode="online"]'); await A.click('#createRoom'); await sleep(800);
    const code = (await A.textContent('#lobbyCode')).trim();
    await A.click('#addBot'); await sleep(400);
    await B.bringToFront(); await B.fill('#myName', 'Bea'); await B.click('.mode[data-mode="online"]'); await B.fill('#joinCode', code); await B.click('#joinRoom'); await sleep(1500);
    await A.bringToFront(); await A.click('#startOnline'); await sleep(1800);
    await B.bringToFront(); await sleep(1500);
    for (const P of [A, B]) await P.evaluate(() => { window.__mmSeqLog = []; });
    const botPid = await A.evaluate(() => __mm.S.game.players.findIndex(q => q.bot));
    const beats = P => P.evaluate(b => (window.__mmSeqLog || []).filter(s => s && s.pid === b).map(s => s.stage + ':' + s.t + ':' + (s.room ?? '') + (s.side || '') + (s.obj || '')), botPid);
    const t0 = Date.now();
    for (let i = 0; Date.now() - t0 < 240000; i++) {
      const P = i % 2 ? A : B; await P.bringToFront();
      for (let k = 0; k < 10; k++) { await humanStep(P); await sleep(200); }
      if (await A.evaluate(() => __mm.S.game.round >= 3)) break;
    }
    for (const P of [A, B]) { await P.bringToFront(); await P.waitForFunction(() => !__mm.R.busy(), null, { timeout: 60000, polling: 100 }).catch(() => {}); }
    const fromPick = l => l.slice(Math.max(0, l.findIndex(x => x.startsWith('pick:'))));
    const la = fromPick(await beats(A)), lb = fromPick(await beats(B)); const n = Math.min(la.length, lb.length);
    console.log('   A: ' + la.join(' ') + '\n   B: ' + lb.join(' '));
    console.log(`   A: ${la.length} bot beats, B: ${lb.length} bot beats`);
    ok(n >= 6 && la.slice(0, n).join(' ') === lb.slice(0, n).join(' '), 'online: both screens show the same bot beats in the same order');
    const cross = await A.evaluate(() => (window.__mmSeqLog || []).some(s => s && s.pid !== __mm.S.viewer && !__mm.S.game.players[s.pid].bot));
    ok(cross, 'online: each screen also watches the other person\'s actions step by step');
    await B.bringToFront(); await B.screenshot({ path: path.join(SHOTS, `${TAG}-online-B.jpg`), type: 'jpeg', quality: 75 });
    await ctx.close(); }

  ok(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
