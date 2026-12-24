// a whole game against bots only, on this device: taxi days and an air race, in every world. Usage: node tests/bots.js [shots folder]
const { chromium } = require('playwright'), path = require('path'), assert = require('assert');
const shots = process.argv[2];
(async () => {
  const b = await chromium.launch(), errs = [], net = []; let lvs = 0;
  await Promise.all([0, 1, 2, 3].map(async w => {
    const p = await b.newPage({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 1.5 }); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(w + ' ' + e.stack.slice(0, 300)));
    p.on('request', r => { if (/^http/.test(r.url())) net.push(r.url()); });
    const shot = async n => { if (shots) await p.screenshot({ path: `${shots}/bt-${w}-${n}.png` }); };
    await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.click('#net');
    if (w) await p.click(`#netWorld [data-v="${w}"]`);
    await p.click('#netDays [data-v="4"]'); if (w === 1) await shot('lobby0');
    await p.click('#botGame'); await p.waitForSelector('#lgo');
    await p.click('#lbot'); await p.waitForTimeout(150); if (w === 1) await shot('lobby');
    await p.click('#lgo');
    const st = () => p.evaluate(() => { const g = StickOnline.doc && StickOnline.doc.game; return g && { day: g.day, phase: g.phase, kind: g.kind, world: g.today.world, bad: g.players.some(q => !Number.isFinite(q.worth)), place: g.place }; });
    const show = x => p.waitForFunction(x => StickOnline.shown === x, x, { timeout: 6000 });
    let levels = 0, sky = 0, races = 0; const out = [];
    for (let day = 1; day <= 4; day++) {
      await show('pick'); const g = await st(); assert.deepStrictEqual([g.day, g.world, g.bad], [day, w, false]); if (day < 4) await shot(day + '-pick');
      if (g.kind === 'race') { races++; await p.click('#b1'); } else await p.locator('[data-j]:not([disabled])').nth(day === 1 ? 0 : 1).click();
      await show('fly'); await p.waitForFunction(() => StickPilot.flight);
      // put me in the middle of the way, 45 seconds in, and look at who else is there
      await p.evaluate(() => { const f = StickPilot.flight, D = StickKit.STRIPS[f.to]; Object.assign(f, { hold: 0, ev: [], alien: 0, onG: false, flown: true, cat: 0, x: f.x + (D.x - f.x) * .5, vf: 42, thr: .6, t: 45 }); f.y = f.lv ? f.lv.y : f.y + 90; });
      await p.waitForTimeout(500); const m = await p.evaluate(() => { const f = StickPilot.flight; return { lv: f.lv && f.lv.n, riv: StickOnline.rivals().map(r => [r.px, r.py, r.up]) }; }); await shot(day + '-fly');
      if (m.lv) levels++; sky += m.riv.filter(r => r[2]).length; assert.strictEqual(m.riv.length, 4); assert(m.riv.every(r => Number.isFinite(r[0]) && Number.isFinite(r[1])), 'a bot is nowhere');
      // then down: on the last two days so broke that a company would close. The bill must still come up and the day must still end
      if (day > 2) await p.evaluate(() => { StickPilot.state.cash = -5000; });
      out.push(await p.evaluate(() => { const G = StickPilot, f = G.flight, s = StickKit.STRIPS[f.to]; if (f.over) return f.over.kind; Object.assign(f, { x: s.x + 20 * f.dir, vf: 0, vy: 0, th: 0, onG: true, thr: 0, wire: 0 }); f.y = StickKit.ground(f.x); G.manual(true); for (let n = 0; n < 600 && !f.over; n++) G.step(1 / 120); G.manual(false); G.finish(); return f.over && f.over.kind; }));
      await p.waitForSelector('#b1:visible'); if (day === 1) await shot('bill'); if (await p.evaluate(() => StickOnline.shown === 'fly')) await p.click('#b1'); await show('results'); await shot(day + '-results');
      if (day === 1 && w === 1) { await p.reload(); await p.click('#net'); await p.click('#botOn'); await show('results'); }
      await p.click('#b1');
    }
    await show('over'); await shot('over'); const e = await st(); console.log('world', w, out.join(','), 'level days', levels, 'bots seen', sky, 'races', races);
    assert(e.phase === 'over' && sky > 3 && races === 1); lvs += levels;
  }));
  await b.close(); assert(lvs > 1, 'mission command never spoke'); assert.deepStrictEqual(net, [], 'a game against bots must not call any server'); assert.deepStrictEqual(errs, []); console.log('bots ok');
})().catch(e => { console.error(e.stack || e); process.exit(1); });
