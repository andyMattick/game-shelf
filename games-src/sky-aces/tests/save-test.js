// Pause, save and come back: vs bots, one device, and two tabs online.
// NODE_PATH=$(npm root -g) node tests/save-test.js   (static server on :8800 serving /home/claude)
const { chromium } = require('playwright');
const URL = 'http://localhost:8800/sky-aces/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const ok = (name, cond, extra) => { results.push([cond ? 'PASS' : 'FAIL', name, extra || '']); console.log(cond ? 'PASS' : 'FAIL', name, extra || ''); };

// in the page: let my own turns be flown by the bot brain
const AUTO = () => {
  window.SA_TEST_SPEED = 0.2; // this test is about saving, not pacing: the bots' watch-me beats (tests/pacing-test.js) play quickly here
  window.__auto = setInterval(() => {
    const { S, R, commit } = window.__sa, st = S.game; if (!st || st.phase !== 'play' || S.acting || (R && R.busy()) || S.paused || (S.doc && S.doc.paused)) return;
    const pid = st.step === 'fight' && st.fight ? st.fight.waiting : st.turn, p = st.players[pid];
    const mine = S.mode === 'local' ? !p.bot : p.cid === window.__sa.ME;
    if (!mine) return;
    const a = window.SA.botAction(st, pid); if (a) commit(pid, a);
  }, 120);
};
const stopAuto = () => clearInterval(window.__auto);
const snap = () => { const g = window.__sa.S.game; return g && JSON.stringify({ v: g.v, round: g.round, turn: g.turn, step: g.step, planes: g.planes, targets: g.targets, dice: g.dice, used: g.used, fight: g.fight, scout: g.scout, kills: g.kills, bombed: g.bombed }); };

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errors = [];
  const watch = (pg, tag) => pg.on('pageerror', e => errors.push(tag + ': ' + e.message));

  // ---------- (a) vs bots ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const pg = await ctx.newPage(); watch(pg, 'bots');
    await pg.goto(URL); await pg.fill('#myName', 'Ace');
    await pg.click('#startBots'); await sleep(500);
    await pg.evaluate(AUTO);
    await pg.waitForFunction(() => window.__sa.S.game.round >= 3, null, { timeout: 240000 });
    await pg.evaluate(stopAuto);
    // pause while a bot is due to fly
    await pg.waitForFunction(() => { const { S, R } = window.__sa, st = S.game; const a = st.step === 'fight' && st.fight ? st.fight.waiting : st.turn; return st.players[a].bot && !R.busy(); }, null, { timeout: 120000 }).catch(() => {});
    await pg.evaluate(() => window.__sa.pause());
    const v0 = await pg.evaluate(() => window.__sa.S.game.v);
    await sleep(3000);
    const v1 = await pg.evaluate(() => window.__sa.S.game.v);
    ok('(a) pause sheet shows', await pg.isVisible('#gsPause'));
    ok('(a) no bot move during pause', v0 === v1, `v ${v0} -> ${v1}`);
    const before = await pg.evaluate(snap);
    await pg.click('#gsQuit'); await sleep(300);
    ok('(a) back on the start screen', await pg.isVisible('#title'));
    await pg.reload(); await sleep(600);
    ok('(a) Continue card after reload', await pg.isVisible('#gsContinue'), await pg.textContent('#gsContinue'));
    const after = await pg.evaluate(`(() => { document.querySelector('#gsContinue .btn.go').click(); return (${snap})(); })()`);
    await sleep(1500);
    const botDue = await pg.evaluate(() => { const st = window.__sa.S.game; return st.players[st.step === 'fight' && st.fight ? st.fight.waiting : st.turn].bot; });
    ok('(a) the bot carries on after resume (or it is my turn)', await pg.evaluate(v => window.__sa.S.game.v > v, JSON.parse(after).v) || !botDue, 'bot due: ' + botDue);
    ok('(a) resumed state identical', before === after, JSON.parse(after).round + ' round, v' + JSON.parse(after).v);
    // carries on: the bot flies, then finish quickly
    await pg.evaluate(AUTO);
    await pg.waitForFunction(() => window.__sa.S.game.phase === 'over', null, { timeout: 480000 }).catch(() => {});
    const ph = await pg.evaluate(() => window.__sa.S.game.phase);
    ok('(a) game plays on to the finish', ph === 'over', 'round ' + await pg.evaluate(() => window.__sa.S.game.round));
    await sleep(1200);
    ok('(a) save cleared at game over', await pg.evaluate(() => !window.GameSave.loadLocal()));
    await ctx.close();
  }

  // ---------- (b) one device (pass and play) ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const pg = await ctx.newPage(); watch(pg, 'pass');
    await pg.goto(URL); await pg.fill('#myName', 'Ann');
    await pg.click('.tabs [data-mode=pass]'); await pg.click('#startPass'); await sleep(500);
    await pg.evaluate(AUTO);
    await pg.waitForFunction(() => window.__sa.S.game.round >= 2 && window.__sa.S.game.turn === 1, null, { timeout: 240000 });
    await pg.evaluate(stopAuto); await sleep(800);
    const before = await pg.evaluate(snap), viewer = await pg.evaluate(() => window.__sa.S.viewer);
    await pg.click('#menuBtn'); await pg.click('#mLeave'); await sleep(300);
    await pg.goto(URL + '?resume=1'); await sleep(1000);
    ok('(b) ?resume=1 goes straight back in', await pg.isVisible('#game'));
    const after = await pg.evaluate(snap), viewer2 = await pg.evaluate(() => window.__sa.S.viewer);
    ok('(b) one-device state identical', before === after);
    ok('(b) same pilot at the controls', viewer === viewer2, 'viewer ' + viewer2);
    await pg.evaluate(AUTO);
    await pg.waitForFunction(v => window.__sa.S.game.v > v + 3, JSON.parse(after).v, { timeout: 120000 }).catch(() => {});
    ok('(b) play goes on', await pg.evaluate(v => window.__sa.S.game.v > v + 3, JSON.parse(after).v));
    await pg.evaluate(stopAuto);
    // a new game asks first
    await pg.click('#menuBtn'); await pg.click('#mLeave'); await sleep(300);
    await pg.click('.tabs [data-mode=pass]'); await pg.click('#startPass'); await sleep(300);
    ok('(b) new game asks before replacing the save', (await pg.textContent('#overlayRoot')).includes('replaces it'));
    await ctx.close();
  }

  // ---------- (c) two tabs online ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const A = await ctx.newPage(), B = await ctx.newPage(); watch(A, 'A'); watch(B, 'B');
    await A.goto(URL); await A.fill('#myName', 'Alpha');
    await A.click('.tabs [data-mode=online]'); await A.click('#createRoom'); await sleep(800);
    const code = (await A.textContent('#lobbyCode')).trim();
    // B is the same browser (one localStorage), so give it its own client id
    await B.goto(URL + '?room=' + code); await B.fill('#myName', 'Bravo');
    await B.bringToFront(); await B.click('#joinRoom'); await sleep(1500);
    await A.bringToFront(); await sleep(1200);
    await A.click('#startOnline'); await sleep(1500);
    await B.bringToFront(); await sleep(1500);
    ok('(c) both tabs in the game', await A.isVisible('#game') && await B.isVisible('#game'));
    await A.bringToFront(); await A.evaluate(() => window.__sa.pause()); await sleep(1500);
    ok('(c) A sees "You paused the game"', (await A.textContent('#gsPause').catch(() => '')).includes('You paused'));
    await B.bringToFront(); await sleep(1600);
    ok('(c) B sees "Paused by Alpha"', (await B.textContent('#gsPause').catch(() => '')).includes('Paused by Alpha'));
    // B tries to fly: refused
    const vB = await B.evaluate(() => window.__sa.S.game.v);
    await B.evaluate(() => { const { S, commit } = window.__sa, st = S.game; const a = window.SA.botAction(st, st.turn); commit(st.turn, a); });
    await sleep(1200);
    ok('(c) move refused while paused', await B.evaluate(v => window.__sa.S.game.v === v && window.__sa.S.doc.game.v === v, vB));
    // B leaves for now, then rejoins from Continue
    await B.click('#gsQuit'); await sleep(500);
    ok('(c) B on the start screen with Continue', await B.isVisible('#title') && (await B.textContent('#gsContinue')).includes(code));
    await B.click('#gsContinue .gs-row .btn.go'); await sleep(2000);
    ok('(c) B rejoins straight into the game', await B.isVisible('#game'));
    ok('(c) B still sees the pause', await B.isVisible('#gsPause'));
    await B.click('#gsResume'); await sleep(1500);
    await A.bringToFront(); await sleep(1800);
    ok("(c) A's sheet closes", !(await A.isVisible('#gsPause')));
    // play goes on: each tab flies its own turns
    const v0 = await A.evaluate(() => window.__sa.S.game.v);
    for (const pg of [A, B]) await pg.evaluate(AUTO);
    for (let i = 0; i < 10; i++) { await A.bringToFront(); await sleep(1200); await B.bringToFront(); await sleep(1200); }
    const v1 = await A.evaluate(() => window.__sa.S.game.v);
    ok('(c) play goes on after resume', v1 > v0 + 3, `v ${v0} -> ${v1}`);
    await ctx.close();
  }
  ok('(e) no page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  await browser.close();
  console.log(results.filter(r => r[0] === 'FAIL').length ? 'SOME FAILED' : 'ALL PASSED');
})();
