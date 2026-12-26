// A first-time player's game on a phone, 2026-12-25 (findings L2 and L3, two of the three worst):
//   L2  "The coop-cleaning game ran out before I had read it, and my one clean was wasted": four jobs, each with its own
//       clock of a few seconds that ran while the job was still being read; the second time there was no Start card at
//       all; a poor result used up the season's one clean, and the result said "or pay the crew" with that button off.
//       A finger drag did nothing on Scrub.
//   L3  "Taps meant for the cleaning game built a $15 brooder": the result's button sits where the straw was, the next
//       taps landed on the lot, opened Empty ground and bought a brooder. No question, no undo.
// The rule each became (red first, pipeline/briefs/13), on a phone of 390x844:
//   start   the Start card comes every time, also the second time
//   clock   a job's clock does not run before the first touch of that job (waited: the job's whole time and a second)
//   finger  a finger drag across the roost rubs grime off (touch events, not a mouse)
//   again   after a poor job (below Clean, 4 of 5) the coop can still be cleaned this season, by hand or by the crew:
//           the poor job is not sent until you keep it (a coop is cleaned once a season, tests/regress-coop-clean.js);
//           the result card has Try again, Pay the crew and Keep it, all working, and Keep it does clean the coop
//   taps    a dozen more taps, 60 ms apart, where the straw patches were: cash and the lot do not change, and the
//           result card is still up
//   undo    a building says "Undo" for a few seconds, and Undo gives the money and the square back
// node tests/regress-chore-taps.js [shots dir]
const pw = require('./pw'), { serve } = require('./serve');
const SHOTS = process.argv[2];
let fails = 0; const ok = (k, c, m) => { if (!c) { fails++; console.log(`FAIL: ${k}: ${m}`); } else console.log(`ok    ${k}`); };
(async () => {
  const srv = await serve(), br = await pw.launch(), errs = [];
  try {
    const pg = await pw.page(br, 390, 844, true, errs), cdp = await pg.context().newCDPSession(pg);
    const shot = async n => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${n}.png` }); };
    await pw.newFarm(pg, srv.url);
    const coop = await pg.evaluate(() => CM.homes(CM_UI.S.st.farms[0])[0].key);
    const farm = () => pg.evaluate(k => { const F = CM_UI.S.st.farms[0]; return { cash: F.cash, tiles: Object.keys(F.lot).length, lvl: CM.cleanOf(F, k).lvl, self: CM.check(CM_UI.S.st, 0, { t: 'clean', k, how: 'self', score: 1 }), crew: CM.check(CM_UI.S.st, 0, { t: 'clean', k, how: 'crew' }) }; }, coop);
    const step = () => pg.evaluate(() => { const j = document.querySelector('#minigame .job'); return j ? j.dataset.step : document.querySelector('#minigame .scorecard') ? 'result' : document.querySelector('#minigame [data-a="mgStart"]') ? 'start' : 'none'; });
    const bar = () => pg.evaluate(() => { const b = document.querySelector('#minigame .mgbar i'); return b ? parseFloat(b.style.width) : -1; });
    const centre = sel => pg.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
    const openGame = () => pg.evaluate(k => Chores.clean(k), coop);
    // ---- the Start card, and the clock
    await pg.evaluate(() => localStorage.setItem('cm.hint.clean', 'true'));   // as on a second clean
    await openGame(); await pg.waitForTimeout(200);
    ok('start: the Start card comes every time', await step() === 'start', `the sheet opened on "${await step()}"`); await shot('job-start');
    if (await step() === 'start') await pg.tap('#minigame [data-a="mgStart"]');
    await pg.waitForTimeout(9000);   // Sweep has 8 seconds
    ok('clock: it waits for the first touch', await step() === 'sweep' && await bar() > 95, `after 9 s untouched: job "${await step()}", clock at ${Math.round(await bar())}%`); await shot('job');
    // ---- one touch a job, then let its clock run out: a poor clean. A finger drag on Scrub.
    const waitStep = async (from, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms && await step() === from) await pg.waitForTimeout(150); };
    if (await step() === 'sweep') { const c = await centre('#minigame .clump'); await pg.mouse.move(c.x, c.y); await pg.mouse.down(); await pg.mouse.up(); await waitStep('sweep', 10000); }
    if (await step() === 'scrub') {
      await pg.waitForTimeout(450);
      const a = await centre('#minigame .grime[data-spot="0"]'), b = await centre('#minigame .grime[data-spot="1"]');
      const op = () => pg.evaluate(() => +document.querySelector('#minigame .grime[data-spot="0"]').style.opacity);
      const before = await op(), pt = p => [{ x: Math.round(p.x), y: Math.round(p.y), id: 1 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(a) });
      for (let i = 0; i < 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(i % 2 ? a : b) }); await pg.waitForTimeout(40); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const after = await op();
      ok('finger: a finger drag rubs the grime', after < before, `the spot's grime went ${before} → ${after}`);
      await waitStep('scrub', 10000);
    } else ok('finger: a finger drag rubs the grime', false, `never reached Scrub (at "${await step()}")`);
    if (await step() === 'wash') { await pg.waitForTimeout(450); await pg.tap('#minigame [data-a="wash"]'); await waitStep('wash', 8000); }
    // ---- Straw: every patch, then six more taps on the same spot, 60 ms apart
    const f0 = await farm();
    let last = null;
    if (await step() === 'straw') {
      await pg.waitForTimeout(450);
      const spots = await pg.evaluate(() => [...document.querySelectorAll('#minigame button.patch')].map(e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }));
      for (const c of spots) { last = c; await pg.touchscreen.tap(c.x, c.y); }
      for (let n = 0; n < 2; n++) for (const c of spots) { await pg.waitForTimeout(60); await pg.touchscreen.tap(c.x, c.y); }   // a script's taps, or a quick thumb's: a dozen more where the straw was
    }
    await pg.waitForTimeout(700);
    const f1 = await farm(), at = await step(), sheet = await pg.evaluate(() => { const s = document.getElementById('sheet'); return s.hidden ? '' : (s.querySelector('h2') || {}).textContent || 'a sheet'; });
    ok('taps: more taps where the straw was change nothing', !!last && at === 'result' && f1.cash === f0.cash && f1.tiles === f0.tiles && !sheet, `screen "${at}"${sheet ? `, sheet "${sheet}"` : ''}; cash $${f0.cash} → $${f1.cash}; ${f0.tiles} → ${f1.tiles} things on the lot`); await shot('job-result');
    // ---- a poor clean leaves the season's clean open
    ok('again: a poor clean can be done again', f1.lvl < 4 && !f1.self && !f1.crew, `coop at ${f1.lvl} of 5; by hand: ${f1.self || 'allowed'}; the crew: ${f1.crew || 'allowed'}`);
    const btns = await pg.evaluate(() => [...document.querySelectorAll('#minigame .mgcard button')].filter(b => !b.disabled).map(b => b.dataset.a));
    // 2026-12-26, a judge of the pictures: "A bad result dressed as a good one ... in large green type"
    const title = await pg.evaluate(() => { const h = document.querySelector('#minigame .scorecard h3'), m = /(\d+), (\d+), (\d+)/.exec(getComputedStyle(h).color); return { t: h.textContent, r: +m[1], g: +m[2] }; });
    ok('title: a poor result is not under a green title', title.r > title.g && /not clean/i.test(title.t), `"${title.t}" in rgb with red ${title.r}, green ${title.g}`);
    ok('again: the result card offers all three', btns.indexOf('mgAgain') >= 0 && btns.indexOf('mgSkip') >= 0 && btns.indexOf('mgKeep') >= 0, `working buttons: ${btns.join(', ')}`);
    await pg.waitForTimeout(700); await pg.evaluate(() => document.querySelector('#minigame [data-a="mgKeep"]').click()); await pg.waitForTimeout(200);
    const f2 = await farm(); ok('again: Keep it cleans the coop, once', f2.lvl >= f1.lvl && !!f2.self, `coop ${f1.lvl} → ${f2.lvl} of 5; by hand again: ${f2.self || 'allowed'}`);
    await pg.evaluate(() => Chores.close()); await pg.waitForTimeout(700); await pg.evaluate(() => CM_UI.closeSheet());
    // ---- Undo on a building
    const g0 = await farm();
    const free = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; for (let r = 0; r < F.H; r++) for (let c = 0; c < CM.W; c++) { const k = r + ',' + c; if (!F.lot[k] && !CM.check(CM_UI.S.st, 0, { t: 'build', k: 'brooder', at: k })) return k; } return null; });
    await pg.evaluate(k => CM_UI.tileSheet(k), free); await pg.waitForTimeout(150);
    await pg.evaluate(() => document.querySelector('#sheet [data-a="build"][data-k="brooder"]').click()); await pg.waitForTimeout(250);
    const g1 = await farm(), undo = await pw.seen(pg, '[data-a="undo"]'); await shot('undo');
    if (undo.on) await pg.tap('[data-a="undo"]'); await pg.waitForTimeout(200);
    const g2 = await farm();
    ok('undo: a building can be undone', g1.cash < g0.cash && undo.there && undo.on && undo.h >= 40 && g2.cash === g0.cash && g2.tiles === g0.tiles, `Undo button ${JSON.stringify({ there: undo.there, on: undo.on, h: undo.h })}; cash $${g0.cash} → $${g1.cash} → $${g2.cash}`);
    ok('no page errors', !errs.length, errs.join('; '));
  } finally { await br.close(); srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
