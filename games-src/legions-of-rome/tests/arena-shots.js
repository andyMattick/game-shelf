// The battle arena and the points war, on screen: NODE_PATH=$(npm root -g) node tests/arena-shots.js [desktop|phone|both] [tag]
// Stages one of the human's battles, opens the arena and photographs its moments (start, the die, the strike, a hit and
// rout, the win), checks the human's orders are big buttons in the arena, the camera rail doesn't cover the armies, the
// 🎯 reset and the map view switch work, then the scoreboard and the final points table. Shots: tests/shots/<tag>-*.jpg
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/legions-of-rome/index.html';
const WHICH = process.argv[2] || 'both', TAG = process.argv[3] || 'arena';
const SHOTS = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const kind of ['desktop', 'phone']) {
    if (WHICH !== 'both' && WHICH !== kind) continue;
    const phone = kind === 'phone';
    const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); p.setDefaultTimeout(120000); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|Failed to load/i.test(m.text())) errs.push(m.text()); });
    const shot = name => p.screenshot({ path: path.join(SHOTS, `${TAG}-${kind}-${name}.jpg`), type: 'jpeg', quality: 80 });
    const info = () => p.evaluate(() => { const L = window.__lr, A = L.R._arena() && L.R._arena().debug(); return { on: L.R.arena(), busy: L.R.busy(), cap: A && A.cap ? A.cap.text : '', step: L.S.game && L.S.game.step, battle: !!(L.S.game && L.S.game.battle), phase: L.S.game && L.S.game.phase }; });
    // skip beats until the caption matches, then let the beat run a little and hold it
    async function reach(re, hold, limit) {
      const t0 = Date.now();
      while (Date.now() - t0 < (limit || 90000)) {
        // (this machine draws a few frames a second: hold the beat, then seek into it)
        const s = await info(); if (re.test(s.cap) && s.busy) { await p.evaluate(k => { window.__lr.S.paused = true; window.__lr.R._debug.seek(k); }, hold || 0); await sleep(2200); return true; }
        if (!s.busy) return false;
        await p.evaluate(() => window.__lr.R.skip(false)); await sleep(350);
      }
      return false;
    }
    const release = () => p.evaluate(() => { window.__lr.S.paused = false; });
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); localStorage.setItem('lr:bots', '2'); localStorage.setItem('lr:opts3', JSON.stringify({ weather: true, years: 5, arena: true, olympics: false })); }); await p.reload(); await sleep(800);
    await shot('setup');
    ok(await p.evaluate(() => /How the war ends/.test(document.querySelector('#optPick').innerText) && /Arena battles/.test(document.querySelector('#optPick').innerText)), `${kind}: setup offers how the war ends (last Caesar / 3 / 5 / 8 years) and arena battles`);
    await p.click('#startBots'); await sleep(2500);
    ok(await p.evaluate(() => { const st = window.__lr.S.game; return st.opts.years === 5 && st.opts.roundLimit === 20 && st.opts.arena === true; }), `${kind}: the new war keeps the options (5 years, arena)`);
    // stage the human's attack (the biggest one found in the next few rounds, so the field is full)
    const stage = () => p.evaluate(() => { const L = window.__lr, LR = L.LR; let st = L.S.game; const me = L.S.viewer; let best = null;
      for (let k = 0; k < 30000 && st.phase === 'play'; k++) { const a = LR.botAction(st, st.turn); const s2 = LR.apply(st, st.turn, a); if (st.turn === me && s2.step === 'battle' && st.step !== 'battle' && s2.battle && !s2.battle.sea) { const na = LR.count(LR.units(s2, s2.battle.at, s2.battle.att)), nd = LR.count(LR.units(s2, s2.battle.at, s2.battle.def)), n = na + nd, m = Math.min(na, nd); if (!best || m > best.m || (m === best.m && n > best.n)) best = { n, m, st, a }; if (m >= 4 && n >= 9) break; } st = s2; }
      if (!best || best.m < 3) return null; L.S.offerOpen = true; /* no peace offers popping up over the shots */ L.S.game = best.st; L.onState(); setTimeout(() => L.commit(best.st.turn, best.a), 600); return { n: best.n, round: best.st.round }; });
    let staged = await stage();
    for (let i = 0; i < 6 && !staged; i++) { await p.evaluate(() => { const L = window.__lr; L.S.game = null; document.querySelector('#menuBtn').click(); }); await p.evaluate(() => { document.getElementById('overlayRoot').innerHTML = ''; window.GameSave.clearLocal(); }); await p.reload(); await sleep(800); await p.click('#startBots'); await sleep(2500); staged = await stage(); }
    ok(!!staged, `${kind}: staged a land battle of mine (${JSON.stringify(staged)})`);
    // skip the march to the battle, then the arena opens
    for (let i = 0; i < 200; i++) { const s = await info(); if (s.on) break; if (s.busy) await p.evaluate(() => window.__lr.R.skip(false)); await sleep(300); }
    ok((await info()).on, `${kind}: the arena opens for the battle`);
    await reach(/Battle for/, 0.9); await shot('open'); await release();
    for (let i = 0; i < 200 && (await info()).busy; i++) { await p.evaluate(() => window.__lr.R.skip(false)); await sleep(250); }
    await sleep(1500);
    const ui = await p.evaluate(() => { const bs = [...document.querySelectorAll('#panel .acts .btn')].filter(x => x.offsetParent); const r = document.querySelector('#viewCtl').getBoundingClientRect(), st = document.querySelector('#stage').getBoundingClientRect(); const A = window.__lr.R._arena().debug(), D = window.__lr.R._debug; let under = 0;
      for (const S of [A.att, A.def]) for (const b of S.blocks) { const q = D.project([b.x, 0.2, b.z]); if (q && q[0] + st.left >= r.left - 4 && q[1] + st.top >= r.top - 4 && q[1] + st.top <= r.bottom + 4) under++; }
      return { labels: bs.map(x => x.textContent), minH: Math.min(...bs.map(x => x.getBoundingClientRect().height)), under, home: document.querySelector('#homeBtn').textContent }; });
    ok(ui.labels.some(t => /Fight a round/.test(t)) && ui.labels.some(t => /Fight to the end/.test(t)) && ui.minH >= 48, `${kind}: my orders in the arena are big buttons (${ui.labels.join(' | ')}; ${Math.round(ui.minH)} px)`);
    ok(ui.under === 0, `${kind}: the camera rail covers no unit (${ui.under} under it)`);
    ok(ui.home === '🎯', `${kind}: the rail's reset button is 🎯 in the arena`);
    await shot('start');
    // rotate, then 🎯 resets the view
    const y0 = await p.evaluate(() => window.__lr.R.cam.ty.yaw); await p.click('#rotL'); await sleep(300);
    const y1 = await p.evaluate(() => window.__lr.R.cam.ty.yaw); await p.click('#homeBtn'); await sleep(300); const y2 = await p.evaluate(() => window.__lr.R.cam.ty.yaw);
    ok(Math.abs(y1 - y0) > 0.5 && Math.abs(y2 - y0) < 1e-6, `${kind}: the arena turns (⟲) and 🎯 puts the view back (${y0.toFixed(2)} > ${y1.toFixed(2)} > ${y2.toFixed(2)})`);
    await sleep(1500);
    // pacing: one round, untouched: each beat (die, strike, result) stays ~1 s of game time; ⏸️ holds the arena
    await p.evaluate(() => { window.__lrArenaLog = []; const L = window.__lr; L.commit(L.S.game.turn, { t: 'fight', all: false }); });
    await p.waitForFunction(() => (window.__lrArenaLog || []).some(x => /rolls|sure hit/i.test(x.text)), null, { timeout: 120000, polling: 100 }).catch(() => {});
    const n0 = await p.evaluate(() => { window.__lr.pause(); return window.__lrArenaLog.length; }); await sleep(4000);
    const n1 = await p.evaluate(() => window.__lrArenaLog.length);
    ok(n0 === n1 && await p.evaluate(() => !!document.querySelector('#gsPause')), `${kind}: ⏸️ holds the arena on its beat (${n0} -> ${n1} beats)`);
    await p.click('#gsResume');
    await p.waitForFunction(() => !window.__lr.R.busy(), null, { timeout: 240000, polling: 300 }).catch(() => {});
    const beats = await p.evaluate(() => window.__lrArenaLog.slice());
    // (the first gap holds the pause; the win, a retreat or a capture is its own, longer beat)
    const rb = beats.slice(0, (i => i < 0 ? beats.length : i)(beats.findIndex(x => /wins the battle|falls back|captured/.test(x.text))));
    const gaps = rb.slice(1).map((b, i) => +(b.t - rb[i].t).toFixed(2)).slice(1);
    ok(rb.length >= 3 && gaps.length >= 1 && gaps.every(g => g >= 0.8 && g <= 1.3), `${kind}: each arena beat stays 0.8-1.3 s (${beats.map(b => b.text.slice(0, 18)).join(' > ')}; gaps ${gaps.join(', ')})`);
    // fight round by round until we've seen a die, a strike, a hit, and the end
    const seen = {}; let rounds = 0;
    while (rounds < 30) {
      const s = await info(); if (!s.on && !s.busy) break;
      if (!s.busy && s.battle && s.step === 'battle') { await p.evaluate(() => { const L = window.__lr; L.commit(L.S.game.turn, { t: 'fight', all: false }); }); rounds++; await sleep(500); }
      if (!seen.roll && await reach(/rolls|sure hit/i, 0.8, 40000)) { seen.roll = true; await shot('roll'); await release(); }
      if (!seen.strike && await reach(/charges|volley|stone/i, 0.62, 40000)) { seen.strike = (await info()).cap; await shot('strike'); await release(); }
      if (!seen.hit && await reach(/^Hit|hits!/, 0.25, 40000)) { seen.hit = true; await shot('hit'); await release(); }
      if (await reach(/wins the battle|falls back|captured/, 0.8, 40000)) { seen.end = (await info()).cap; await shot('victory'); await release(); break; }
      for (let i = 0; i < 100 && (await info()).busy; i++) { await p.evaluate(() => window.__lr.R.skip(false)); await sleep(200); }
    }
    ok(seen.roll && seen.strike && seen.hit && seen.end, `${kind}: the arena showed the die, a strike (${seen.strike}), a hit and the end (${seen.end}) in ${rounds} rounds`);
    for (let i = 0; i < 200 && ((await info()).busy || (await info()).on); i++) { await p.evaluate(() => window.__lr.R.skip(false)); await sleep(250); }
    ok(!(await info()).on, `${kind}: the arena closes and the map comes back after the battle`);
    // the points war: the top-bar chip and the scoreboard
    const chip = await p.evaluate(() => { const b = document.querySelector('#vpBox'); return b && !b.classList.contains('hidden') && b.innerText; });
    ok(!!chip && /\d/.test(chip), `${kind}: the top bar shows my victory points (${String(chip).replace(/\s+/g, ' ')})`);
    await p.click('#vpBox'); await sleep(800);
    ok(await p.evaluate(() => /Victory points/.test(document.querySelector('.sheet').innerText) && document.querySelectorAll('.ptab tr').length > 4), `${kind}: the scoreboard sheet opens with the points table`);
    await shot('scoreboard');
    await p.evaluate(() => { document.getElementById('overlayRoot').innerHTML = ''; });
    // the end of the war: the final table
    await p.evaluate(() => { const L = window.__lr, LR = L.LR; let st = L.S.game; let k = 0; while (st.phase === 'play' && k++ < 80000) st = LR.apply(st, st.turn, LR.botAction(st, st.turn)); L.S.game = st; L.onState(); });
    for (let i = 0; i < 120 && !(await p.$('#overBtns')); i++) { await p.evaluate(() => window.__lr.R.skip(true)); await sleep(500); }
    await sleep(1200);
    const fin = await p.evaluate(() => { const s = document.querySelector('#overlayRoot .sheet'); return s && s.innerText; });
    ok(!!fin && /Total/.test(fin) && /(points|captured every rival)/i.test(fin), `${kind}: the war ends with the final points table (${String(fin).split('\n').slice(0, 3).join(' / ')})`);
    await shot('final');
    ok(!errs.length, `${kind}: no page errors ${errs.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
