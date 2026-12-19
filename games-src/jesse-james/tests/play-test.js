// Full games in the browser vs bots, as Jesse and as a lawman; the posse's screen must never hold Jesse's stop.
//   NODE_PATH=$(npm root -g) node tests/play-test.js [jesse|posse|all] [width height]
const { chromium } = require('playwright');
const ONLY = process.argv[2] || 'all', W = +process.argv[3] || 1280, H = +process.argv[4] || 800;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });
  for (const side of ['jesse', 'posse']) {
    if (ONLY !== 'all' && ONLY !== side) continue;
    const ctx = await browser.newContext({ viewport: { width: W, height: H } }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(require('./serve.js').url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); }); await p.reload();
    await p.evaluate(() => { window.JJ_TEST_SPEED = 0.05; });
    await p.click('#lenPick [data-l=short]'); await p.click('#lawPick [data-n="3"]');
    if (side === 'posse') await p.click('#sidePick [data-s=l]');
    await p.click('#startBots');
    let peek = 0, polls = 0, t0 = Date.now(), moves = 0;
    while (Date.now() - t0 < 600000) {
      const r = await p.evaluate(() => {
        const S = __jj.S, g = S.game, R = __jj.R, v = __jj.view();
        const peek = v === 'l' && g.phase !== 'over' && R._debug.disp()[0] != null;
        let acted = false;
        if (g.phase === 'play' && !R.busy() && !__jj.S.paused) { const pi = g.turn, pl = g.players.find(q => q.pieces.includes(pi)); if (!pl.bot) { __jj.commit(pi, __jj.JJ.botAction(g, pi)); acted = true; } }
        return { over: g.phase === 'over', peek, acted, err: R._debug.err(), sheet: !!document.querySelector('#overSheet h2') }; // the end sheet (a robbery card can still be open for a moment when the chase ends)
      });
      polls++; if (r.peek) peek++; if (r.acted) moves++;
      if (r.err) { ok(false, side + ': renderer error ' + r.err); break; }
      if (r.over && r.sheet) break;
      await sleep(150);
    }
    const end = await p.evaluate(() => ({ phase: __jj.S.game.phase, winner: __jj.S.game.winner, title: (document.querySelector('#overSheet h2') || {}).textContent, honest: /checked/.test((document.querySelector('#overSheet') || {}).textContent || ''), save: !!(JSON.parse(localStorage.getItem('arcade:save:jj') || '{}').payload) }));
    ok(end.phase === 'over', `${side}: game finished (${end.winner}, "${end.title}", ${moves} of my moves)`);
    ok(end.honest, side + ': the sealed log was opened and checked on the end sheet');
    ok(!end.save, side + ': the save is cleared at the end');
    ok(peek === 0, `${side}: the posse's screen never held Jesse's stop (${polls} looks)`);
    ok(errs.length === 0, side + ': no page errors ' + errs.join(' | '));
    await p.screenshot({ path: `${__dirname}/shots/after-end-${side}-${W}.jpg`, quality: 80 });
    await ctx.close();
  }
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
