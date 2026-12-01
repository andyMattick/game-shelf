// The graphics review's screenshots: title, Jesse's screen, a lawman's screen with the cloud and last-seen, a bot's
// route beat, the wanted-poster reveal, a robbery, recognized, game over; desktop 1280x800 and phone 390x844.
//   NODE_PATH=$(npm root -g) node tests/review-shots.js <prefix: before|after> [desktop|phone]
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = 'http://localhost:8800/jesse-james/index.html', OUT = __dirname + '/shots/', PRE = process.argv[2] || 'after';
const ONLY = process.argv[3];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  for (const [W, H, tag] of [[1280, 800, 'desktop'], [390, 844, 'phone']]) {
    if (ONLY && ONLY !== tag) continue;
    const shot = async (p, name) => { await p.screenshot({ path: OUT + `${PRE}-${tag}-${name}.jpg`, quality: 80 }); console.log(tag, name); };
    const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(500);
    await shot(p, '1-title');
    // Jesse vs 4 bot lawmen
    await p.click('#startBots');
    await p.waitForFunction(() => { const g = __jj.S.game; return g && g.turn === 0 && g.phase === 'play' && !__jj.R.busy(); }, null, { timeout: 60000 });
    await sleep(2500); await shot(p, '2-jesse-start');
    await p.evaluate(() => { window.JJ_TEST_SPEED = 0.6; });
    const want = { route: 0, show: 0, rob: 0, recog: 0 };
    for (let k = 0; k < 900 && (want.route + want.show + want.recog < 3); k++) {
      const r = await p.evaluate(() => { const g = __jj.S.game, R = __jj.R, s = R._debug.step(); if (g.phase === 'over') return 'over'; if (s.kind) return s.kind; if (g.turn === 0 && !R.busy() && g.phase === 'play') { if (g.recog) return 'recog'; __jj.commit(0, __jj.JJ.botAction(g, 0)); } return ''; });
      if (r === 'over') break;
      if (r === 'route' && !want.route) { want.route = 1; await sleep(300); await shot(p, '3-jesse-bot-route'); }
      if (r === 'show' && !want.show) { want.show = 1; await sleep(700); await shot(p, '4-poster'); }
      if (r === 'rob' && !want.rob) { want.rob = 1; await sleep(500); await shot(p, '5-robbery'); }
      if (r === 'recog' && !want.recog) { want.recog = 1; await sleep(1500); await shot(p, '6-recognized'); await p.evaluate(() => { const g = __jj.S.game; __jj.commit(0, __jj.JJ.botAction(g, 0)); }); }
      await sleep(120);
    }
    // to the end quickly
    await p.evaluate(() => { window.JJ_TEST_SPEED = 0.05; localStorage.setItem('jj:fast', 'true'); });
    for (let k = 0; k < 3000; k++) { const r = await p.evaluate(() => { const g = __jj.S.game; if (g.phase === 'over') return 'over'; if (g.turn === 0 && !__jj.R.busy() && g.phase === 'play') __jj.commit(0, __jj.JJ.botAction(g, 0)); return ''; }); if (r) break; await sleep(100); }
    await p.waitForSelector('.overlay .sheet h2', { timeout: 30000 }).catch(() => {}); await sleep(1200); await shot(p, '7-gameover');
    await p.evaluate(() => { const b2 = [...document.querySelectorAll('.overlay button')].find(x => /Look at the map/.test(x.textContent)); if (b2) b2.click(); }); await sleep(2500); await shot(p, '8-gameover-map');
    // the posse's screen
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await sleep(300);
    await p.click('#sidePick [data-s=l]'); await p.click('#posseHow [data-p=all]'); await p.click('#startBots');
    const lawTurn = () => p.waitForFunction(() => { const g = __jj.S.game; if (!g || g.phase !== 'play' || __jj.R.busy()) return false; const pl = g.players.find(q => q.pieces.includes(g.turn)); return !pl.bot; }, null, { timeout: 120000, polling: 200 });
    await lawTurn(); await sleep(2500); await shot(p, '9-posse-start');
    await p.evaluate(() => { window.JJ_TEST_SPEED = 0.6; });
    let gotLog = 0, gotSeen = 0;
    for (let k = 0; k < 900 && !gotSeen; k++) {
      const r = await p.evaluate(() => { const g = __jj.S.game, R = __jj.R, s = R._debug.step(); if (g.phase === 'over') return 'over'; if (s.kind) return s.kind; const pl = g.players.find(q => q.pieces.includes(g.turn)); if (!R.busy() && g.phase === 'play' && !pl.bot) { if (g.sightings.length && g.turn === 1) return 'seen'; __jj.commit(g.turn, __jj.JJ.botAction(__jj.JJ.fog ? __jj.JJ.fog(g) : g, g.turn)); } return ''; });
      if (r === 'over') break;
      if (r === 'log' && !gotLog) { gotLog = 1; await sleep(300); await shot(p, '10-posse-logbeat'); }
      if (r === 'show') { await sleep(700); await shot(p, '11-posse-poster'); }
      if (r === 'seen') { gotSeen = 1; await sleep(2000); await shot(p, '12-posse-cloud'); }
      await sleep(120);
    }
    await p.close();
  }
  console.log('page errors', errs); await b.close();
})();
