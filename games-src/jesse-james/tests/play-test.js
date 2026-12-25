// Full games in the browser vs bots, as setup offers them (Gang v Gang, rival gangs; Dec 20): riding both gangs
// against the bot posse, and riding the posse against two bot gangs. The posse's screen must never draw a gang rider
// or a safehouse; the chase ends on the result sheet with the sealed trail checked; the save is cleared.
//   NODE_PATH=$(npm root -g) node tests/play-test.js [gangs|posse|all] [width height]
// The short chase on the flat map (GL=1: the 3D board). SHOTS=<dir> saves the end screens there: after-end-<side>-<w>.jpg.
const { chromium } = require('playwright');
const kit = require('./play-kit.js');
const ONLY = process.argv[2] || 'all', W = +process.argv[3] || 1280, H = +process.argv[4] || 800;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const browser = await kit.launch(chromium);
  for (const side of ['gangs', 'posse']) {
    if (ONLY !== 'all' && ONLY !== side) continue;
    const ctx = await browser.newContext({ viewport: { width: W, height: H } }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await kit.start(p, { side: side === 'posse' ? 'l' : 'j', short: true, speed: 0.05, fast: true });
    const seats = await p.evaluate(() => __jj.S.game.players.filter(q => !q.bot).map(q => q.side).join(''));
    ok(seats === (side === 'posse' ? 'l' : 'jj') && await p.evaluate(() => !!__jj.S.game.opts.rivals), `${side}: setup starts rival gangs with me on ${side === 'posse' ? 'the posse' : 'both gangs'}`);
    let peek = 0, polls = 0, moves = 0, rendErr = null; const t0 = Date.now(), seen = [];
    while (Date.now() - t0 < 200000) {
      const r = await p.evaluate(() => {
        const S = __jj.S, g = S.game, R = __jj.R, v = __jj.view(), G = window.JJG;
        // what the posse's screen holds: no rider of either gang on the board, no safehouse
        const bad = []; if (v === 'l' && g.phase !== 'over') { R._debug.disp().slice(100, 106).forEach((x, i) => { if (x != null) bad.push('rider ' + i); }); if ((__jj.uiNow().safe || []).length) bad.push('a safehouse'); }
        let acted = false;
        document.querySelectorAll('#overlayRoot .overlay:not(.curtain) [data-close]').forEach(b => b.click()); // a paper or a robbery card: read and closed
        if (g.phase === 'play' && !R.busy() && !S.paused && !S.acting && __jj.canAct() && !document.querySelector('#overlayRoot .overlay')) { if (g.turn === 0) { const F = __jj.full(); if (F) { __jj.commit(0, G.botAction(F, 0)); acted = true; } } else { __jj.commit(g.turn, G.botAction(G.strip(g), g.turn)); acted = true; } }
        return { over: g.phase === 'over', bad, acted, err: R._debug.err(), sheet: !!document.querySelector('#overlayRoot .sheet .tierBadge') }; // the result sheet (a robbery card can still be open for a moment when the chase ends)
      });
      polls++; if (r.bad.length) { peek++; if (seen.length < 3) seen.push(r.bad.join(', ')); } if (r.acted) moves++;
      if (r.err) { rendErr = r.err; break; }
      if (r.over && r.sheet) break;
      await sleep(60);
    }
    ok(!rendErr, side + ': no renderer error ' + (rendErr || ''));
    const end = await p.evaluate(() => { const s = [...document.querySelectorAll('#overlayRoot .sheet')].find(x => x.querySelector('.tierBadge')), g = __jj.S.game; return { phase: g.phase, reason: g.reason, title: s && s.querySelector('h2').textContent, text: s ? s.textContent : '', verified: g.phase === 'over' && window.JJG.verify(g).ok, save: !!(JSON.parse(localStorage.getItem('arcade:save:jj') || '{}').payload) }; });
    ok(end.phase === 'over' && !!end.title, `${side}: game finished on the result sheet ("${end.title}": ${end.reason}; ${moves} of my moves, ${Math.round((Date.now() - t0) / 1000)} s)`);
    ok(end.verified && /sealed trail was opened and checked: every ride was honest/.test(end.text), side + ': the sealed trail was opened and checked on the result sheet');
    ok(!end.save, side + ': the save is cleared at the end');
    ok(peek === 0, `${side}: the posse's screen never drew a gang rider or a safehouse (${polls} looks${side === 'posse' ? '' : ', none of them a posse screen: I ride the gangs'}) ${seen.join(' | ')}`);
    ok(errs.length === 0, side + ': no page errors ' + errs.join(' | '));
    await kit.shooter(p, '')(`after-end-${side}-${W}`);
    await ctx.close();
  }
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
