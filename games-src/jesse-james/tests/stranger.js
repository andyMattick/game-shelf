// A first game as a stranger, with real touch taps only, in today's game (Gang v Gang, rival gangs, as setup offers
// it): the guided tour found in the ☰ menu (Next to the end, with its "Try it now" ride), then every turn the top Best
// ride and the first way to go, closing each card with its own button.
//   NODE_PATH=$(npm root -g) node tests/stranger.js [gangs|posse|land] [turns|long]
// gangs: both gangs on a phone (390x664); posse: the posse on a phone; land: both gangs on a phone held sideways
// (844x390). No second argument: the first 10 turns (about a minute); a number: that many; long: the whole chase, to
// the result sheet. Every turn is played and checked the same way however many there are: each tap has to do something.
// SHOTS=<dir> saves a picture every few turns there (stranger-<who>-*.jpg); without it nothing is written.
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const kit = require('./play-kit.js');
const WHO = { jesse: 'gangs', gang: 'land' }[process.argv[2]] || process.argv[2] || 'gangs', LONG = process.argv[3] === 'long', MAX = LONG ? 1e9 : +process.argv[3] || 10;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await kit.launch(chromium);
  const land = WHO === 'land', W = land ? 844 : 390, H = land ? 390 : 664, errs = [], notes = []; const note = x => { console.log(x); notes.push(x); };
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const shot = kit.shooter(p, `stranger-${WHO}-`);
  await kit.start(p, { side: WHO === 'posse' ? 'l' : 'j', speed: 0.3, touch: true, gl: !!kit.SHOTS, title: () => shot('00-setup') });
  // what a tap can change: the sheet on top, the tour's step, the open choice, the menu, and the chase itself
  const KEY = () => { const g = __jj.S.game, F = __jj.full(), c = document.querySelector('#coach'), ov = [...document.querySelectorAll('#overlayRoot .overlay')]; return [g.phase, g.turn, g.fx.seq, F && F.secret && F.secret.gfx ? F.secret.gfx.seq : '', __jj.S.choice ? __jj.S.choice.to : '', c && !c.classList.contains('hidden') ? c.dataset.step : '', ov.length, ov.length ? ov[ov.length - 1].textContent.length : '', document.querySelectorAll('.trickNote').length, __jj.S.gsel ? __jj.S.gsel.who.join('') + '@' + __jj.S.gsel.at : ''].join(':'); };
  const changed = k0 => p.waitForFunction(([f, k]) => new Function('return (' + f + ')()')() !== k, [KEY.toString(), k0], { timeout: 8000, polling: 50 }).then(() => true).catch(() => false);
  const tap = async (el, what) => { const k0 = await p.evaluate(KEY); await el.scrollIntoViewIfNeeded().catch(() => {}); const hit = await el.tap({ timeout: 5000 }).then(() => true).catch(e => (note(`tap blocked on ${what}: ` + (e.message.match(/<[^>]+>[^\n]*intercepts/) || [e.message.split('\n')[0]])[0].slice(0, 140)), false)); if (!hit) return false; const did = await changed(k0); if (!did) note(`tapped ${what} but nothing happened`); return did; };
  const first = await p.waitForFunction(() => { const g = __jj.S.game; return g.phase === 'play' && __jj.canAct() && !__jj.R.busy(); }, null, { timeout: 60000 }).then(() => true).catch(() => false);
  ok(first, `${WHO}: my first move comes`);
  // the tour doesn't start by itself (Dec 22): a stranger finds it in the menu
  let dead = 0, tour = [];
  ok(await tap(await p.$('#menuBtn'), '☰') && await tap(await p.$('#mTour'), 'the guided tour in the menu') && await p.evaluate(() => !document.querySelector('#coach').classList.contains('hidden')), `${WHO}: the guided tour starts from ☰`);
  await shot('01-tour');
  let turn = 0, last = '', tries = 0;
  for (let k = 0; k < 6000 && turn < MAX; k++) {
    const st = await p.evaluate(() => { const g = __jj.S.game; if (!g) return { s: 'none' }; if (g.phase === 'over') return { s: 'over' };
      const ovs = document.querySelectorAll('#overlayRoot .overlay'), ov = ovs[ovs.length - 1]; if (ov) { const t = ov.querySelector('h2'); return { s: 'overlay', t: t ? t.textContent : ov.textContent.slice(0, 60) }; }
      const nw = document.querySelector('.trickNote'); if (nw) return { s: 'note' };
      const co = document.querySelector('#coach'); if (co && !co.classList.contains('hidden') && co.dataset.step !== 'try') return { s: 'coach', step: co.dataset.step };
      if (!__jj.canAct() || __jj.R.busy() || __jj.S.acting) return { s: 'wait' };
      const now = [...document.querySelectorAll('#hint *')].map(x => x.textContent).find(t => /Now:/.test(t)) || '';
      return { s: 'act', now: now.slice(0, 160), round: g.slot, choice: !!document.querySelector('#choiceBox'), trying: !!co && !co.classList.contains('hidden') }; });
    if (st.s === 'over') break;
    if (st.s === 'overlay') { if (st.t !== last) { note('card: ' + st.t); last = st.t; await shot(String(turn).padStart(2, '0') + '-card'); }
      const bt = await p.$('#overlayRoot .overlay:last-child [data-close]') || await p.$('#overlayRoot .overlay:last-child .ends button') || await p.$('#overlayRoot .overlay:last-child button'); if (!bt || !await tap(bt, 'the button of "' + st.t + '"')) { dead++; if (++tries > 3) break; } else tries = 0; continue; }
    if (st.s === 'coach') { if (!tour.includes(st.step)) { tour.push(st.step); await shot('01-tour-' + st.step); } const n = await p.$('#coach [data-next]'); if (!n || !await tap(n, 'the tour\'s Next on ' + st.step)) { dead++; if (++tries > 3) break; } else tries = 0; continue; }
    if (st.s === 'note') { const n = await p.$('.trickNote'); if (n) await tap(n, 'a pop-up note'); continue; }
    if (st.s !== 'act') { await sleep(150); continue; }
    if (st.choice) { const o = await p.$('#choiceBox .opt.two:not(#choiceCancel):not([data-rob]):not([data-brk]):not(.off)') || await p.$('#choiceBox .opt.two:not(#choiceCancel):not(.off)') /* a way to go, not the box's Why? */; if (turn % 4 === 0) await shot(String(turn).padStart(2, '0') + '-confirm');
      if (!await tap(o, 'a way to go')) { dead++; if (++tries > 3) break; } else { tries = 0; turn++; } continue; }
    if (turn % 4 === 0) { await shot(String(turn).padStart(2, '0') + '-turn'); note(`round ${st.round}: ${st.now}`); }
    const r = await p.$('#rideList button[data-to]'); if (!r) { note('no ride list: ' + st.now); dead++; if (++tries > 3) break; await sleep(300); continue; }
    if (st.trying && !tour.includes('try')) { tour.push('try'); await shot('02-tour-try'); }
    if (!await tap(r, 'the top ride')) { dead++; if (++tries > 3) break; } else tries = 0;
  }
  const n = await p.evaluate(s => window.JJGHelp.tourFor(s).length, WHO === 'posse' ? 'l' : 'j');
  ok(tour.length === n, `${WHO}: the tour was walked to its end with taps: ${tour.join(' ')} (${tour.length} of ${n} steps)`);
  ok(!dead, `${WHO}: every tap did something (${turn} turns)${dead ? ': ' + dead + ' did not, see above' : ''}`);
  if (LONG) { ok(await p.waitForSelector('#overlayRoot .sheet .tierBadge', { timeout: 60000 }).then(() => true).catch(() => false), `${WHO}: the chase ends on the result sheet`); }
  else ok(turn >= MAX || await p.evaluate(() => __jj.S.game.phase === 'over'), `${WHO}: ${MAX} turns played, or the chase ended first`);
  await shot('99-end');
  console.log('END:', await p.evaluate(() => { const o = [...document.querySelectorAll('#overlayRoot .sheet')].find(x => x.querySelector('.tierBadge')), g = __jj.S.game; return o ? o.innerText.replace(/\s+/g, ' ').slice(0, 400) : `(no result sheet) ${g.phase}, round ${g.slot}`; }));
  ok(!errs.length, `${WHO}: no page errors ${errs.slice(0, 4).join(' / ')}`);
  await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
