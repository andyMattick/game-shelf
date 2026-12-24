// you cannot fly through another plane: bots online, bots in a busy sky, from behind, head on, and being overtaken. Usage: node tests/bump.js
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(); let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
  await Promise.all([[390, 664], [1280, 720]].map(async ([w, h]) => {
    const p = await b.newPage({ viewport: { width: w, height: h } }); p.setDefaultTimeout(8000); p.on('pageerror', e => ok(false, e.message));
    await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.click('#net'); await p.click('#netDays [data-v="4"]'); await p.click('#botGame'); await p.click('#lgo');
    await p.waitForFunction(() => StickOnline.shown === 'pick'); await p.locator('[data-j]:not([disabled])').first().click(); await p.waitForFunction(() => StickPilot.flight && StickOnline.shown === 'fly');
    const r = await p.evaluate(() => {
      const G = StickPilot, f0 = G.flight; G.manual(true); const keep = JSON.stringify(f0, (k, v) => (k === 'P' ? undefined : v)), P = f0.P, out = {};
      // fly level beside a bot in the air; dx in front of it (its way), v my speed, dir with it or against it
      const go = (n, dx, v, same, secs) => {
        const f = Object.assign(JSON.parse(keep), { P }); StickKit.F = f; Object.assign(f, { t: 38, hold: 0, ev: [], alien: 0, ufo: null, lv: null, flown: true, onG: false, cat: 0, closed: -1, hoops: [] });
        const t = StickOnline.rivals().filter(r => r.bot && r.up && r.left > 1200).sort((a, b) => b.left - a.left)[0]; if (!t) return (out[n] = 'no bot');
        f.dir = f.dc = same ? t.dir : -t.dir; f.x = t.px + t.dir * dx; let gap = 999, seen = 0;
        for (let i = 0; i < secs * 60 && !f.over; i++) { const r = StickOnline.rivals().find(r => r.p.cid === t.p.cid); if (i === 0 || n !== 'pass') f.y = r.py - (n === 'pass' ? 0 : 0); f.vf = v; f.vy = 0; f.th = 0; if (n === 'pass') f.y = r.py - ((r.meet && r.meet.lift) || 0); const a = Math.abs(r.px - f.x); if (a < 9) { seen = 1; gap = Math.min(gap, Math.abs(r.py - f.y)); } G.step(1 / 60); }
        out[n] = { over: f.over && f.over.cause, gap: Math.round(gap), seen };
      };
      go('behind', -80, 62, true, 12); go('head', 260, 40, false, 6); go('pass', 100, 30, true, 16);
      // but not on takeoff: straight through another one 300 metres after leaving the ground, and again once well clear of the runway
      for (const [n, far] of [['off', 300], ['clear', 900]]) {
        const f = Object.assign(JSON.parse(keep), { P }), D = StickKit.STRIPS[f.to]; f.dir = f.dc = Math.sign(D.x - f.x); StickKit.F = f; Object.assign(f, { hold: 0, ev: [], alien: 0, ufo: null, lv: null, flown: true, onG: false, cat: 0, gx: f.x, x: f.x + f.dir * far, hoops: [] });
        const o = { clear: 1 }; f.y = StickKit.ground(f.x) + 40; f.vf = 40; f.vy = 0; f.th = 0; G.step(1 / 120); StickKit.meet(o, { x: f.x + f.dir * 2, y: f.y, dir: f.dir }, 'Bob', 1 / 60, 0); out[n] = f.over && f.over.cause;
      }
      return out;
    });
    ok(/flew into the back of/.test(r.behind.over), `${w}: from behind: ${r.behind.over}`); ok(/coming the other way/.test(r.head.over), `${w}: head on: ${r.head.over}`);
    ok(!r.off && /back of Bob/.test(r.clear), `${w}: nobody is hit on takeoff (${r.off || 'no crash'}), and it counts once you are clear (${r.clear})`);
    ok(!r.pass.over && r.pass.seen && r.pass.gap >= 9, `${w}: a faster bot goes over or under you (${r.pass.gap} metres), ${r.pass.over || 'no crash'}`);
  }));
  // an air race: everybody starts on the same runway at the same moment, and nobody is hit for that
  const p = await b.newPage({ viewport: { width: 390, height: 664 } }); p.setDefaultTimeout(8000); await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.click('#net'); await p.click('#netMode [data-v="race"]').catch(() => {}); await p.click('#botGame'); await p.click('#lgo');
  await p.waitForFunction(() => StickOnline.shown === 'pick'); await p.click('#b1'); await p.waitForFunction(() => StickPilot.flight && StickOnline.shown === 'fly');
  const s = await p.evaluate(() => { const G = StickPilot, f = G.flight; G.manual(true); f.hold = 0; for (let i = 0; i < 9 * 60 && !f.over; i++) { G.keys.pu = 1; G.step(1 / 60); } return { over: f.over && f.over.cause, n: StickOnline.rivals().length }; });
  ok(!/flew into the back|coming the other/.test(s.over || ''), `race start with ${s.n} others: ${s.over || 'clean'}`);
  await b.close(); console.log(bad ? 'FAIL bump' : 'PASS bump'); process.exit(bad ? 1 : 0);
})();
