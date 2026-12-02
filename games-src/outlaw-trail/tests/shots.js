// Screenshots of the best moments for review: tests/shots/best-*.jpg (desktop 1280x800; a few at phone size)
//   NODE_PATH=$(npm root -g) node tests/shots.js
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/outlaw-trail/index.html';
const SHOTS = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  for (const kind of ['desktop', 'phone']) {
    const p = await b.newPage(kind === 'phone' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    p.on('pageerror', e => errors.push(e.message));
    const shot = n => p.screenshot({ path: path.join(SHOTS, `best-${kind}-${n}.jpg`), type: 'jpeg', quality: 85 });
    const ff = () => p.evaluate(() => { window.__otFast = 1; const o = window.__ot, ph = o.S.st.phase; if (ph === 'heist' || ph === 'chase') o.ff(); else o.bot(); });
    const phase = () => p.evaluate(() => window.__ot.S.st.phase);
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ot:tour', '"done"'); }); await p.reload(); await sleep(300);
    await p.evaluate(() => window.__ot.startRun('charm', 4242)); await sleep(200);
    // the first heist, a few seconds in, cones visible
    let g = 0; while (await phase() !== 'heist' && g++ < 60) await ff();
    await p.evaluate(() => { const o = window.__ot; o.show(); }); await sleep(300);
    await p.evaluate(() => { const o = window.__ot, st = o.S.st; for (let i = 0; i < 40; i++) { o.Bots.botHeist(st, 'clean'); o.OT.apply(st, { t: 'step', n: 10 }); if (!st.scene || st.scene.susp > 25) break; } });
    await sleep(700); await shot('heist-stealth');
    // set off the alarm and watch the shootout
    await p.evaluate(() => { const o = window.__ot, st = o.S.st; if (st.scene) { o.Sc.raiseAlarm(st, st.scene, 'shot'); o.setPaused(false); for (let i = 0; i < 12; i++) { o.Bots.botHeist(st, 'smart'); o.OT.apply(st, { t: 'step', n: 10 }); if (!st.scene || st.scene.units.some(u => u.side === 'gang' && u.out)) break; } } });
    await sleep(900); if (await phase() === 'heist') { await p.evaluate(() => { const o = window.__ot; o.setPaused(false); }); await sleep(1200); await p.evaluate(() => window.__ot.setPaused(true)); await sleep(200); await shot('heist-shootout'); }
    g = 0; while (await phase() === 'heist' && g++ < 5) await ff();
    if (await phase() === 'chase') {
      await p.evaluate(() => { const o = window.__ot; o.show(); o.setPaused(false); const st = o.S.st; for (let i = 0; i < 30; i++) { o.Bots.botChase(st, 'smart'); o.OT.apply(st, { t: 'step', n: 10 }); if (!st.scene || st.scene.units.some(u => o.Sc.hostile(u) && st.scene.units.some(gg => gg.side === 'gang' && !gg.out && Math.hypot(gg.x - u.x, gg.y - u.y) < 6))) break; } });
      await sleep(1200); await shot('chase');
    }
    g = 0; while (await phase() !== 'hideout' && g++ < 10) await ff();
    await p.evaluate(() => { const o = window.__ot; o.S.st.event = null; o.show(); }); await sleep(300); await shot('newspaper');
    g = 0; while (await phase() !== 'town' && g++ < 10) await ff();
    await sleep(200); await shot('town');
    // a few jobs on: the map with the Marshal's front
    g = 0; let jobs = 0; while (g++ < 300) { const s = await p.evaluate(() => [window.__ot.S.st.phase, window.__ot.S.st.jobsDone, !!window.__ot.S.st.event]); if (s[0] === 'over') break; if (s[1] >= 4 && s[0] === 'travel' && !s[2]) break; await ff(); }
    await p.evaluate(() => window.__ot.show()); await sleep(300); await shot('map-later');
    if (kind === 'desktop') { await p.click('#marshBtn'); await sleep(200); await shot('notebook'); await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove())); }
    g = 0; while (await phase() !== 'plan' && g++ < 40) { if (await phase() === 'over') break; await ff(); }
    if (await phase() === 'plan') { await p.evaluate(() => { const o = window.__ot; for (let i = 0; i < 3; i++) if (o.S.st.plan.looks > 0) o.act(o.Bots.botAct(o.S.st)); }); await sleep(200); await shot('plan-scouted'); }
    g = 0; while (await phase() !== 'over' && g++ < 400) await ff();
    await p.evaluate(() => window.__ot.show()); await sleep(500); await shot('over');
    // ---- the new systems: a plan with a revealed catch, a heist with dynamite, the level-up choice, the gear shop
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ot:tour', '"done"'); });
    const seed = await p.evaluate(() => { // a Hard Cases run whose first plan has a catch the bot's looks turn up
      const o = window.__ot;
      for (let s = 1; s < 400; s++) { const st = o.OT.newRun({ seed: s, gang: 'hard' }); let n = 0; while (st.phase !== 'plan' && st.phase !== 'over' && n++ < 500) o.OT.apply(st, o.Bots.botAct(st));
        if (st.phase !== 'plan') continue; while (st.plan.looks > 0) o.OT.apply(st, o.Bots.botAct(st));
        if (st.plan.targets.some(t => t.req && t.reqKnown && t.crewMin <= 3 && t.req === 'timelock')) return s; }
      return 1; });
    await p.evaluate(s => window.__ot.startRun('hard', s), seed); await sleep(200);
    g = 0; while (await phase() !== 'plan' && g++ < 60) await ff();
    await p.evaluate(() => { const o = window.__ot; while (o.S.st.plan.looks > 0) o.act(o.Bots.botAct(o.S.st)); });
    const ti = await p.evaluate(() => window.__ot.S.st.plan.targets.findIndex(t => t.req && t.reqKnown && t.crewMin <= 3));
    if (ti >= 0) await p.evaluate(i => document.querySelector(`[data-pick="${i}"]`).click(), ti);
    await sleep(200);
    await p.evaluate(i => { const el = document.querySelector(`.tgt[data-t="${Math.max(0, i)}"]`); if (el) el.scrollIntoView({ block: 'center' }); }, ti); await sleep(150);
    await shot('plan-catch');
    // ride in and let the loud bot work until the Demolitions man's fuse is lit
    if (ti >= 0) {
      await p.evaluate(() => document.querySelector('#robBtn').click()); await sleep(600);
      if (await phase() === 'heist') {
        await p.evaluate(() => { const o = window.__ot, st = o.S.st; o.setPaused(false); for (let i = 0; i < 400; i++) { o.Bots.botHeist(st, 'smart'); const sc = st.scene; const u = sc && sc.units.find(x => x.k === 'demo' && !x.out); const safe = sc && sc.loot.find(L => L.lock === 'dyn'); if (u && safe && !(u.ord && u.ord.kind === 'blast') && !u.busy && !sc.bombs.length) o.Sc.order(st, { who: u.id, t: 'act', kind: 'blast', x: safe.x, y: safe.y }); o.OT.apply(st, { t: 'step', n: 2 }); if (!st.scene || st.scene.bombs.some(b => !b.done && b.at - st.scene.t < 25)) break; } o.R.sel = new Set(); });
        await sleep(400);
        await p.evaluate(() => { const o = window.__ot, st = o.S.st; o.setPaused(true); o.R.setState(null); o.R.setState(st); const d = st.scene && st.scene.units.find(x => x.k === 'demo'); if (d) o.R.sel = new Set([d.id]); }); await sleep(500);
        await shot('heist-dynamite');
        await p.evaluate(() => { const o = window.__ot; o.setPaused(false); }); await sleep(1600);
        await p.evaluate(() => window.__ot.setPaused(true)); await sleep(200); await shot('heist-dynamite-boom');
      }
    }
    g = 0; while (await phase() !== 'hideout' && g++ < 10) { if (await phase() === 'over') break; await ff(); }
    if (await phase() === 'hideout') {
      await p.evaluate(() => { const o = window.__ot, st = o.S.st; st.event = null; if (!o.OT.alive(st).some(x => x.offer && x.offer.length)) { const r = o.OT.alive(st).find(x => x.role === 'demo') || o.OT.alive(st)[0]; o.OT.gainXp(r, Math.max(1, o.OT.LEVEL_XP[r.level] - r.xp)); o.OT.rollOffers(st); } o.show(); });
      await sleep(300); await shot('upgrade');
      await p.evaluate(() => { const o = window.__ot; let n = 0; while (o.S.st.phase === 'hideout' && n++ < 20) { const a = o.Bots.botAct(o.S.st); o.OT.apply(o.S.st, a); } o.S.st.cash = Math.max(o.S.st.cash, 900); o.show(); });
      await sleep(300);
      if (await phase() === 'town') { await p.evaluate(() => { const el = document.querySelector('.gearItem'); if (el) el.closest('.sheet').scrollIntoView({ block: 'start' }); }); await sleep(200); await shot('town-gear'); }
    }
    await p.close();
  }
  console.log('errors', JSON.stringify(errors)); await b.close();
})();
