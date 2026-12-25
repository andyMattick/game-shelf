// node tests/skills.js [flights of each, default 24]: a plain test pilot flies every skill mission, half the time carefully
// and half the time badly (slow to react, and yanks the nose up on takeoff; off the mountain it never lets go). Fails on a page error, a bad number,
// (the refuelling one is in activities.js, the other worlds' tests are in world-tests.js) or a mission the pilot never passes (impossible), or when the hard landings are all passed (no test at all). Needs Playwright.
const { chromium } = require('playwright'), path = require('path');
const N = +process.argv[2] || 24, PAGES = 4;
(async () => {
  const b = await chromium.launch(), errs = [], tot = {};
  await Promise.all(Array.from({ length: PAGES }, async (_, w) => {
    const p = await b.newPage({ viewport: { width: 900, height: 640 } }); p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
    const keys = await p.evaluate(() => Object.keys(StickPilot.SK).filter(k => k !== 'refuel' && !StickPilot.SK[k].w));
    for (let i = w; i < N * keys.length; i += PAGES) {
      const id = keys[i % keys.length], r = await p.evaluate(({ id, sloppy }) => {
        const G = StickPilot, sk = G.SK[id], k = G.keys; G.manual(true); G.state = { exam: 3, level: 6 }; G.exam(id); document.getElementById('b1').click();
        const f = G.flight, D = G.STRIPS[f.to], lag = sloppy ? 36 : 12, lift = sloppy ? 26 : 32; let n = 0, low = 999, off = null;
        while (!f.over && n < 120 * 240) {
          if (n % lag === 0) {
            k.up = k.down = k.more = k.less = 0; const agl = f.y - G.ground(f.x), key = (e, a, b, t) => { if (e > t) k[a] = 1; else if (e < -t) k[b] = 1; };
            if (sk.loops) { k.more = 1; if (Math.abs(f.rot) > .5 || f.V > (sloppy ? 25 : 40)) k.up = 1; else key((f.V < 34 ? -.08 : .04) - f.th - f.om * .45, 'up', 'down', .02); }
            else if (sk.up) { k.more = 1; const th = sloppy && id === 'topUp' && !f.onG ? 9 : sloppy && f.V >= lift ? .42 : f.V < lift && f.onG ? .02 : f.V < 30 ? -.03 : Math.min(.24, .1 + (f.V - 34) * .015); key(th - f.th - f.om * .45, 'up', 'down', .02); }
            else {
              const from = D.x - D.len / 2, gone = from - f.x, V = 32 - f.wx.wind * .12, alt = D.e + Math.max(0, gone * .075) + 2;
              if (f.onG) k.less = 1;
              else if (gone < 25 && agl < 9) { k.less = 1; key(.09 + Math.max(0, -1 - f.vy) * .05 - f.th - f.om * .45, 'up', 'down', .02); }
              else {
                const vy = Math.max(-6, Math.min(3, -f.vf * .075 + (alt - f.y) * .3)); key((vy < -1 ? .35 : .5) + (vy - f.vy) * .17 + (V - f.V) * .06 - f.thr, 'more', 'less', .05);
                key(Math.max(-.2, Math.min(.24, .03 + (f.V - V) * .012 + (vy - f.vy) * .012)) - f.th - f.om * .45, 'up', 'down', .02);
              }
            }
          }
          G.step(1 / 120); n++; if (off === null && !f.onG && f.y - D.e > 2) off = Math.round(f.x - D.x - D.len / 2); if (f.flown) low = Math.min(low, f.y - D.e);
        }
        const o = f.over || {}, bad = ![f.x, f.y, f.V, f.fuel].every(Number.isFinite); if (f.over) G.finish();
        return { pass: !!o.pass, edge: sk.up ? 'off' + off : f.onG || o.pass ? Math.round(f.x - D.x) : null, low: Math.round(low), why: o.pass ? 'pass' : o.cause || o.fail || 'timeout', bad: bad || /undefined|NaN/.test(document.getElementById('panel').innerHTML), strips: G.STRIPS.length };
      }, { id, sloppy: Math.floor(i / keys.length) % 2 });
      const t = tot[id] = tot[id] || { careful: 0, sloppy: 0, why: {} }, s = Math.floor(i / keys.length) % 2 ? 'sloppy' : 'careful'; if (r.pass) t[s]++; else t.why[r.why] = (t.why[r.why] || 0) + 1;
      (t.at = t.at || []).push(r.edge + '/' + r.low); if (r.bad) errs.push('bad number or text in ' + id); if (r.why !== 'timeout' && r.strips !== 5) errs.push('the mission strip is still in the world after ' + id);
    }
  }));
  await b.close(); for (const k in tot) console.log(k.padEnd(10), 'careful', tot[k].careful, 'sloppy', tot[k].sloppy, 'of', N / 2, JSON.stringify(tot[k].why), process.env.WHERE ? tot[k].at.join(' ') : '');
  for (const k in tot) { const n = tot[k].careful + tot[k].sloppy; if (!n) errs.push(k + ' was never passed'); if (n === N && ['tailDown', 'shortDown', 'topDown', 'topUp'].includes(k)) errs.push(k + ' was never failed'); }
  console.log(errs.length ? 'FAIL ' + [...new Set(errs)].join('; ') : 'PASS skills'); process.exit(errs.length ? 1 : 0);
})();
