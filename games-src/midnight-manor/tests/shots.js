// Screenshots for the graphics review. NODE_PATH=$(npm root -g) node tests/shots.js <before|after>
const { chromium } = require('playwright');
const tag = process.argv[2] || 'after';
const URL = process.env.MM_URL || 'http://localhost:8800/midnight-manor/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = n => __dirname + '/shots/' + tag + '-' + n + '.jpg';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [dev, vp, mobile] of [['desktop', { width: 1280, height: 800 }, false], ['phone', { width: 390, height: 844 }, true]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1200);
    await page.screenshot({ path: out(dev + '-title'), quality: 82 });
    await page.click('#startBots'); await sleep(2600);
    await page.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    await page.screenshot({ path: out(dev + '-start'), quality: 82 });
    // mid-game: a bot-played game with a grown mansion, resumed on this screen at the human's turn
    await page.evaluate(() => { const { MM, resumeLocal } = __mm; let st = MM.newGame({ seed: 4242, players: [{ name: 'You', pet: 'dog' }, { name: 'Cat 🤖', pet: 'cat', bot: true }, { name: 'Bunny 🤖', pet: 'bunny', bot: true }] }); let n = 0; while (n++ < 4000 && (st.rooms.length < 14 || st.turn !== 0 || st.actions < 3 || st.pending || !MM.legal(st, 0).some(a => a.t === 'open')) && st.phase === 'play') st = MM.apply(st, st.turn, MM.botAction(st, st.turn)); resumeLocal({ v: 1, game: st, viewer: 0 }); });
    await sleep(2500); await page.evaluate(() => document.querySelectorAll('#overlayRoot .overlay,.toast').forEach(o => o.remove()));
    await page.screenshot({ path: out(dev + '-mid'), quality: 82 });
    // key moment: open a door (dice, then the new room appears)
    await page.evaluate(() => { const { S, MM, commit } = __mm; const a = MM.legal(S.game, 0).find(x => x.t === 'open'); commit(0, a); });
    await sleep(250); await page.screenshot({ path: out(dev + '-door-dice'), quality: 82 });
    { const t0 = Date.now(); await sleep(2500); while (Date.now() - t0 < 40000 && await page.evaluate(() => __mm.R.busy())) await sleep(200); }
    await sleep(300); await page.screenshot({ path: out(dev + '-door-room'), quality: 82 });
    // finish the game
    await page.evaluate(() => { const { S, MM, commit } = __mm; S.paused = true; let st = S.game, n = 0; while (st.phase === 'play' && n++ < 30000) { const a = MM.botAction(st, st.turn); const nx = MM.apply(st, st.turn, a); if (nx.phase === 'over') break; st = nx; } S.game = st; S.paused = false; commit(st.turn, MM.botAction(st, st.turn)); });
    await sleep(5500);
    await page.screenshot({ path: out(dev + '-over'), quality: 82 });
    console.log(dev, errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
    await ctx.close();
  }
  await browser.close();
})();
