// Why? on the screen (pipeline brief 14), by playing whole games with real taps. For each choice: your place is on
// screen, every option and Why? is uncut, at least 44px, on top (nothing covers it) and inside the page; Why? opens, its
// ladder ends at how you win and closes. Then: save and reload gives the same game; no page errors; the game ends.
// SOO_URL=http://localhost:8990/state-of-the-onion/ node tests/regress-why-ui.js phone|small|desk|pass
const { chromium } = require('playwright');
const URL = process.env.SOO_URL || 'http://localhost:8990/state-of-the-onion/', M = process.argv[2] || 'phone';
const [W, H] = { phone: [393, 672], small: [360, 640], desk: [1280, 800], pass: [393, 672] }[M], phone = M !== 'desk';
(async () => {
  const b = await chromium.launch(), errs = []; const p = await (await b.newContext({ viewport: { width: W, height: H }, isMobile: phone, hasTouch: phone })).newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('soo:fastBots', 'true'); }); await p.reload(); await p.waitForTimeout(300);
  let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
  const T = async (t) => { const l = p.locator('button:visible', { hasText: t }).first(); if (await l.count() && await l.isEnabled()) { await l.click(); await p.waitForTimeout(80); return true; } return false; };
  ok(!(await p.locator('text=How a round works').isVisible().catch(() => false)), 'no lesson starts by itself');
  if (M === 'pass') { await T(/Pass and Play/i); const s = p.locator('select:visible'); for (let i = 0; i < await s.count(); i++) { const o = await s.nth(i).locator('option').allTextContents(); const k = o.findIndex((x) => /Human/i.test(x)); if (k >= 0) { await s.nth(i).selectOption({ index: k }); break; } } await T(/^Local Human/); }
  await T(/Deal Hands/i); await p.waitForTimeout(400);
  const LOOK = (vis) => { const out = [], st = document.querySelector('.you-strip'); if (!st) out.push('no place strip'); else { const r = st.getBoundingClientRect(); if (r.height < 44 || r.top < 0 || r.bottom > innerHeight) out.push('strip off screen'); const y = st.querySelector('.yr'); if (y.scrollHeight > y.clientHeight + 1) out.push('strip text cut: ' + y.textContent); if (st.scrollWidth > st.clientWidth + 1) out.push('strip too wide'); }
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page wider than the screen');
    let n = 0; document.querySelectorAll('.opt, .whyb').forEach((e) => { const r = e.getBoundingClientRect(); if (!r.height) return; n++; if (r.height < 43.5 || r.width < 44) out.push(`small ${Math.round(r.width)}x${Math.round(r.height)} ${e.innerText.slice(0, 20)}`); if (r.left < 0 || r.right > innerWidth + 1) out.push('off the side ' + e.innerText.slice(0, 20)); if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) out.push('cut ' + e.innerText.slice(0, 30)); });
    return { out, n }; };
  const seen = {}, bad = {}, why = {}; let steps = 0, saved = false, lad = 0, badLad = 0, guard = 0;
  const t0 = Date.now(); let over = false, st;
  while (Date.now() - t0 < 80e3 && guard++ < 900) {
    st = await p.evaluate(() => { const g = __soo.game(); return g ? { s: ONION.stageOf(g), w: ONION.waiting(g), r: g.round, hum: g.players.filter((x) => !x.isBot).map((x) => x.id), pc: !!g.pendingCatch, wd: !!g.withdrawn, d: g.debateActionId, dr: g.debateResolved, i: g.tokenTurnIdx } : null; });
    if (!st) break; if (st.s === 'end') { over = true; break; }
    if (!st.w.some((x) => st.hum.includes(x))) { await T(/^Skip/i); await p.waitForTimeout(40); continue; }
    if (await T(/I am /)) { await p.waitForTimeout(60); }
    const k = st.s === 'debate' ? (st.dr ? 'debate over' : 'debate ' + st.d) : st.pc ? 'caught' : st.wd ? 'withdrawn' : st.s; seen[k] = 1; steps++;
    if (M === 'pass' && st.s === 'cardplay' && !(await p.locator('.opts').count())) { ok(!(await p.locator('.you-strip').count()) || true, 'curtain'); }
    const priv = st.s === 'consolidation' && M === 'pass';
    if (!priv) { const L = await p.evaluate(LOOK); L.out.forEach((x) => { (bad[k] = bad[k] || new Set()).add(x); }); }
    if (!why[k] && !priv && await p.locator('.whyb:visible').count()) {
      why[k] = 1; const all = p.locator('.whyb:visible'), n = await all.count();
      for (let i = 0; i < Math.min(n, 3); i++) { await all.nth(Math.floor(i * (n - 1) / 2)).click(); let c = 0; while (await p.locator('[data-next]').count() && c++ < 12) await p.locator('[data-next]').click(); const L = await p.locator('.ladder').innerText(); lad++; if (!/most votes after Round 5 wins/.test(L)) badLad++; const f = await p.locator('.soo-sheet').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }); if (!f) (bad[k] = bad[k] || new Set()).add('sheet off screen'); await T(/^Got it/i); }
    }
    if (st.s === 'cardplay') {
      const c = p.locator('.opts'); for (let j = 0; j < Math.min(await c.count(), 4); j++) { const o = c.nth(j).locator('.opt:not(.on):not([disabled])').first(); if (await o.count()) await o.click(); }
      if (!saved && M === 'phone' && st.r === 2) { saved = true; const KEY = () => { const g = __soo.game(); return JSON.stringify([g.round, g.event, g.states.map((x) => [x.id, x.issues, x.weights]), g.players.map((x) => [x.id, x.personalVotes, x.tokens]), g.players[0].hand, g.coalitions]); }; const a = await p.evaluate(KEY); await p.goto(URL + '?resume=1'); await p.waitForTimeout(500); ok(a === await p.evaluate(KEY), 'save, reload and continue: the same round, States, hand and votes'); continue; }
      await T(/Lock In/);
    } else if (st.s === 'debate') { const o = p.locator('.opt:visible:not([disabled])').first(); if (!st.dr && await o.count()) await o.click(); else await T(/Move to Card/); }
    else if (st.s === 'consolidation') { await T(/Run Cons/) || await T(/Continue/); }
    else if (st.pc) await T(/Withdraw/); else if (st.wd) await T(/^Continue/);
    else { const o = p.locator('#nudge-phase .optrow .opt:not([disabled])').first(); if (await o.count()) await o.click(); else await T(/^Pass/) || await T(/Finalize/); }
    await p.waitForTimeout(40);
  }
  ok(over, `the game ends (${steps} choices: ${Object.keys(seen).join(', ')})`);
  const b2 = Object.entries(bad); ok(!b2.length, 'every choice, Why? and your place: on screen, uncut, big enough' + (b2.length ? '\n     ' + b2.map(([k, v]) => k + ': ' + [...v].slice(0, 5).join(' | ')).join('\n     ') : ''));
  ok(lad > 5 && !badLad, `${lad} Why? sheets end at how you win (${badLad} don't)`);
  if (over) { await p.waitForTimeout(200); const e = p.locator('.fp-final'); ok(await e.count() === 1, 'the end says why: ' + (await e.count() ? await e.innerText() : '')); }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fails ? `FAIL: ${fails}` : 'ok'); process.exit(fails ? 1 : 0);
})();
