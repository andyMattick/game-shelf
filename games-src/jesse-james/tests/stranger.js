// A first game as a stranger, with real touch taps only: the tour (Next to the end, or Try it now), then every turn the
// top Best ride and the first way to go, closing each card with its own button. Screenshots every few turns.
//   NODE_PATH=/opt/npm-tools/node_modules node tests/stranger.js [jesse|posse|gang] [outdir] [maxTurns]
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = require('./serve.js').url, WHO = process.argv[2] || 'jesse', OUT = (process.argv[3] || '/tmp/jj-stranger') + '/', MAX = +process.argv[4] || 40;
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const land = WHO === 'gang', W = land ? 844 : 390, H = land ? 390 : 664, errs = [], notes = []; notes.push = (...a) => { a.forEach(x => console.log(x)); return Array.prototype.push.apply(notes, a); };
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const shot = async n => { await sleep(500); await p.screenshot({ path: OUT + WHO + '-' + n + '.png' }); };
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); window.JJ_TEST_SPEED = 0.3; }); await p.reload(); await sleep(600);
  if (WHO === 'posse') await p.tap('#sidePick [data-s=l]'); if (WHO === 'gang') await p.tap('#modePick [data-g=gang]');
  await shot('00-setup'); await p.tap('#startBots');
  // tour: Next until it asks for a real ride or ends
  for (let i = 0; i < 14; i++) { await sleep(900); const s = await p.evaluate(() => { const c = document.querySelector('#coach'); return c && c.offsetParent ? c.dataset.step : null; }); if (!s) break; if (i === 0) await shot('01-tour'); if (s === 'try') { await shot('02-tour-try'); break; } const n = await p.$('#coach [data-next]'); if (!n) break; await n.tap(); }
  let turn = 0, last = '';
  for (let k = 0; k < 6000 && turn < MAX; k++) {
    const st = await p.evaluate(() => { const g = __jj.S.game; if (!g) return { s: 'none' }; if (g.phase === 'over') return { s: 'over' };
      const ov = document.querySelector('#overlayRoot .overlay'); if (ov) { const t = ov.querySelector('h2'); return { s: 'overlay', t: t ? t.textContent : ov.textContent.slice(0, 60) }; }
      const nw = document.querySelector('.trickNote'); if (nw) return { s: 'note' };
      const co = document.querySelector('#coach'); if (co && co.getClientRects().length && getComputedStyle(co).display !== 'none' && getComputedStyle(co).visibility !== 'hidden' && co.dataset.step !== 'try') return { s: 'coach', step: co.dataset.step };
      if (!__jj.canAct() || __jj.R.busy()) return { s: 'wait' };
      const now = [...document.querySelectorAll('#hint *')].map(x => x.textContent).find(t => /Now:/.test(t)) || '';
      return { s: 'act', now: now.slice(0, 160), round: g.slot, choice: !!document.querySelector('#choiceBox') }; });
    if (st.s === 'over') break;
    if (st.s === 'overlay') { if (st.t !== last) { notes.push('card: ' + st.t); last = st.t; await shot(String(turn).padStart(2, '0') + '-card'); }
      const bt = await p.$('#overlayRoot .overlay [data-close]') || await p.$('#overlayRoot .overlay .ends button') || await p.$('#overlayRoot .overlay button'); if (bt) await bt.tap({ timeout: 5000, force: true }).catch(() => {}); await sleep(400); continue; }
    if (st.s === 'coach') { if (!notes.includes('tour ' + st.step)) { notes.push('tour ' + st.step); await shot('01-tour-' + st.step); } const n = await p.$('#coach [data-next]') || await p.$('#coach [data-done]') || await p.$('#coach .go'); if (n) await n.tap({ timeout: 5000, force: true }).catch(async e => { notes.push('tour Next tap blocked on ' + st.step + ': ' + (e.message.match(/<[^>]+>[^\n]*intercepts/) || [''])[0].slice(0, 140)); await shot('blocked-' + st.step); await n.evaluate(x => x.click()); }); else { notes.push('tour: no Next on ' + st.step); await p.evaluate(() => __jj.endTour()); } await sleep(400); continue; }
    if (st.s === 'note') { await p.tap('.trickNote').catch(() => {}); await sleep(300); continue; }
    if (st.s !== 'act') { await sleep(400); continue; }
    if (st.choice) { const o = await p.$('#choiceBox button:not(#choiceCancel):not([data-rob])') || await p.$('#choiceBox button:not(#choiceCancel)'); if (turn % 4 === 0) await shot(String(turn).padStart(2, '0') + '-confirm'); const t0 = await p.evaluate(() => __jj.S.game.fx && __jj.S.game.fx.seq + ':' + ((__jj.full() || {}).secret && __jj.full().secret.gfx ? __jj.full().secret.gfx.seq : '')); const ok = await o.tap({ timeout: 5000, force: true }).then(() => true).catch(e => (notes.push('confirm tap failed: ' + e.message.split('\n').slice(-2).join(' ').slice(0, 160)), false)); await sleep(600); const t1 = await p.evaluate(() => __jj.S.game.fx && __jj.S.game.fx.seq + ':' + ((__jj.full() || {}).secret && __jj.full().secret.gfx ? __jj.full().secret.gfx.seq : '')); if (ok && t0 === t1) notes.push('confirm tapped but nothing happened'); /* a gang's own orders are its own beats (gfx) until the round is published */ turn++; await sleep(600); continue; }
    if (/Steal a horse/.test(st.now)) { const s2 = await p.$('#stealBtn'); if (s2) { await s2.tap({ timeout: 5000, force: true }).catch(() => {}); await sleep(300); } }
    if (turn % 4 === 0) { await shot(String(turn).padStart(2, '0') + '-turn'); notes.push(`round ${st.round}: ${st.now}`); }
    const r = await p.$('#rideList button[data-to]'); if (!r) { notes.push('no ride list: ' + st.now); const r2 = await p.$('#rideList button'); if (r2) await r2.tap({ timeout: 5000, force: true }).catch(() => {}); await sleep(600); continue; }
    await r.scrollIntoViewIfNeeded().catch(() => {}); await r.tap({ timeout: 5000, force: true }).catch(() => {}); await sleep(500);
  }
  await p.waitForSelector('#overSheet', { timeout: 60000 }).catch(() => {}); await shot('99-end');
  const end = await p.evaluate(() => { const o = document.querySelector('#overSheet'); return o ? o.innerText.slice(0, 600) : '(no end sheet) phase ' + (__jj.S.game && __jj.S.game.phase); });
  console.log('END:', end); console.log('turns', turn, 'page errors:', errs.length ? errs.slice(0, 4).join(' / ') : 'none');
  await b.close();
})();
