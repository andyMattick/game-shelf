// NODE_PATH=$(npm root -g) node tests/regress-plan-idle.js: on a phone (393x672), against the static server on :8800 (LR_URL).
// Andy, Dec 22, 2026: "fix the Legions idle unit and planned marches".
//   1. "Next idle unit" counts and visits only leaders who can go somewhere with troops (or a hero), never an empty general;
//   2. planning while a rival moves: every place shows what it does to you with a Why?, a tap plans it, the list keeps the
//      effect, a second plan is told on top of the first, and on your own turn the list is there before you send them.
const { chromium } = require('playwright'), path = require('path');
const URL = process.env.LR_URL || 'http://localhost:8800/legions-of-rome/index.html', sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOT = n => path.join(process.env.SHOTS || path.join(__dirname, 'shots'), `plan-${n}.png`);
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const p = await (await b.newContext({ viewport: { width: 393, height: 672 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', e => errs.push(e.message));
  try {
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Marcus' })); localStorage.setItem('lr:fastBots', 'true'); localStorage.setItem('lr:battleView', '"map"'); localStorage.setItem('lr:opts3', JSON.stringify({ years: 5 })); }); await p.reload(); await sleep(400);
    await p.tap('#startBots');
    await p.waitForFunction(() => { const L = window.__lr, st = L && L.S.game; return !!st && !L.R.busy() && !L.S.acting && !st.players[st.turn].bot; }, null, { timeout: 90000 }); await sleep(2000);
    const stage = src => p.evaluate(src => { const L = window.__lr, st = L.S.game; document.getElementById('overlayRoot').innerHTML = ''; L.S.offerOpen = false; L.S.sel = L.S.leader = null; const r = new Function('st', 'LR', 'me', 'L', src)(st, L.LR, L.S.viewer, L); st.v++; L.S.vCache = L.S.iCache = L.S.mCache = null; L.R.setState(null); L.onState(); return r; }, src);
    // ---- 1. an empty general beside a full one, and another alone abroad ----
    const s1 = await stage(`const h = LR.P.filter(x => !st.players.some(z => z.home === x.id)).sort((a, b) => b.adj.length - a.adj.length)[0].id, near = LR.P[h].adj; for (const x of [h, ...near]) { st.army[x] = {}; st.own[x] = -1; st.weather.land[x] = 0; for (const l of st.leaders) if (l.loc === x) l.loc = st.players[l.pid].home; } st.own[h] = me; const mine = st.leaders.filter(l => l.alive && l.pid === me), g = mine.filter(l => l.kind === 'general'), q = near[0]; while (g.length < 3) { const x = Object.assign({}, g[0], { id: st.leaders.length }); st.leaders.push(x); g.push(x); }
      for (const l of mine) { l.loc = h; l.moved = false; l.u = { i: 0, c: 0, k: 0 }; } g.forEach(l => { l.loc = h; l.moved = false; l.u = { i: 0, c: 0, k: 0 }; }); g[0].u = { i: 3, c: 0, k: 0 }; g[2].loc = q; st.own[q] = me; st.army[h] = { [me]: { i: 3, c: 0, k: 0, ti: 0, tc: 0, tk: 0 } }; for (let i = 0; i < st.army.length; i++) if (i !== h && st.army[i][me]) delete st.army[i][me]; return { full: g[0].id, h };`);
    ok(/\(1\)/.test(await p.textContent('#nextIdle')), `one legion has troops, two generals have none: "${await p.textContent('#nextIdle')}"`);
    const seen = []; for (let i = 0; i < 3; i++) { await p.evaluate(() => { const L = window.__lr; L.S.sel = L.S.leader = null; L.refresh(); document.getElementById('nextIdle').click(); }); seen.push(await p.evaluate(() => window.__lr.S.leader)); }
    ok(seen.every(x => x === s1.full), `it picks the general who leads troops, every time (${seen} of ${s1.full})`);
    await stage(`st.leaders[${s1.full}].moved = true;`);
    ok(await p.$eval('#nextIdle', e => e.disabled && /\(0\)/.test(e.textContent)), 'once he has marched, nobody is idle');
    // ---- 2. a rival is on turn: plan ----
    await p.evaluate(() => { window.__lr.S.paused = true; clearTimeout(window.__lr.S.botT); }); // hold the bots
    await stage(`const g = st.leaders.filter(l => l.alive && l.pid === me && l.kind === 'general'); st.leaders[${s1.full}].moved = false; const e = g.find(l => l.id !== ${s1.full} && l.loc === ${s1.h}); e.u = { i: 2, c: 0, k: 0 }; const a = st.army[${s1.h}][me]; a.i = 5; st.turn = st.players.find(x => x.id !== me && !x.out).id; st.step = 'buy';`);
    await p.waitForSelector('#planBtn', { timeout: 8000 }); await p.evaluate(() => document.getElementById('planBtn').click()); await sleep(400);
    const rows = () => p.evaluate(() => [...document.querySelectorAll('.mopt')].map(m => { const b = m.querySelector('button[data-to]'), w = m.querySelector('.whyb'), r = b.getBoundingClientRect(), q = w && w.getBoundingClientRect(); return { to: +b.dataset.to, t: b.textContent, eff: (b.querySelector('small') || {}).textContent || '', cut: r.right > innerWidth + 0.5 || b.scrollWidth > b.clientWidth + 1, why: !!q && q.width >= 43.5 && q.height >= 43.5 }; }));
    const A = await rows(); await p.screenshot({ path: SHOT('choices') });
    ok(A.length > 0 && A.every(x => x.eff && x.why && !x.cut), `planning: ${A.length} places, each with what it does and a Why? (${A.length ? A[0].t : 'none'})`);
    const ms = await p.evaluate(() => { const L = window.__lr, t = performance.now(); L.S.vCache = L.S.aCache = null; L.refresh(); return Math.round(performance.now() - t); });
    ok(ms < 400, `drawing the plans takes ${ms} ms`);
    if (A.length) {
      await p.evaluate(() => document.querySelector('.mopt .whyb').click()); await sleep(200);
      ok(await p.evaluate(() => !!document.querySelector('.whySheet button.effL') && document.querySelector('#tellGo').textContent === 'Plan it'), 'Why? opens, and can plan it from there');
      await p.evaluate(() => document.querySelector('#tellGo').click()); await sleep(400);
      const L1 = await p.evaluate(() => [...document.querySelectorAll('.planItem')].map(e => ({ t: e.textContent, eff: (e.querySelector('small') || {}).textContent }))); await p.screenshot({ path: SHOT('list') });
      ok(L1.length === 1 && !!L1[0].eff, `the list keeps what it does: ${JSON.stringify(L1)}`);
      const pts = t => (/(\d+) → (\d+) points/.exec(t) || []).slice(1).map(Number), B = await rows(), claim = B.find(x => /^Take/.test(x.t) && pts(x.eff).length), a0 = pts(A[0].eff);
      ok(!!claim && a0.length && pts(claim.eff)[0] === a0[1], `the next plan starts where the first ends: "${A[0].eff}", then "${claim && claim.eff}"`);
      await stage(`st.turn = me; st.step = 'move'; for (const l of st.leaders) if (l.pid === me) l.moved = false;`); await sleep(500); await p.screenshot({ path: SHOT('send') });
      ok(await p.evaluate(() => !!document.querySelector('#sendPlans') && document.querySelectorAll('.planItem small').length === 1 && !!document.querySelector('.planItem .whyb')), 'on your turn the plan and what it does are there before you send it');
      const to = A[0].to; await p.evaluate(() => { window.__lr.S.paused = false; document.querySelector('#sendPlans').click(); }); await sleep(3500);
      ok(await p.evaluate(to => { const st = window.__lr.S.game; return st.leaders.some(l => l.pid === window.__lr.S.viewer && l.moved && l.loc === to); }, to), 'and it marches where you planned');
    }
    ok(!errs.length, `no page errors ${errs.slice(0, 2).join(' | ')}`);
  } catch (e) { ok(false, 'stopped: ' + e.message.split('\n')[0]); }
  await b.close(); console.log(fails ? `${fails} failed` : 'plan-idle passed'); process.exit(fails ? 1 : 0);
})();
