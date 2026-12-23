// node tests/world-tests.js [flights of each, default 12]: a plain test pilot flies the tests of the three other worlds, two times in three
// with care and one time in three with slow hands. Fails if a test can't be passed, if slow hands pass nearly all of them, on a page error, or if the
// net, the locked fares or the kept passes are wrong. Needs Playwright.
const { chromium } = require('playwright'), path = require('path');
const N = +process.argv[2] || 12, PAGES = 4;
(async () => {
  const b = await chromium.launch(), errs = [], tot = {}; let rules = [];
  await Promise.all(Array.from({ length: PAGES }, async (_, w) => {
    const c = await b.newContext(), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
    const keys = await p.evaluate(() => [1, 2, 3].flatMap(w => StickPilot.tests(w)));
    for (let i = w; i < N * keys.length; i += PAGES) {
      const id = keys[i % keys.length], sloppy = Math.floor(i / keys.length) % 3 === 2, r = await p.evaluate(({ id, sloppy }) => {
        const G = StickPilot, sk = G.SK[id], k = G.keys; G.manual(true); localStorage.removeItem('sp:ratings'); G.state = { exam: 3, level: 6, world: sk.w }; G.exam(id); document.getElementById('b1').click();
        const f = G.flight, D = G.STRIPS[f.to], lag = sloppy ? 90 : 10; let n = 0; const wo = G.WORLD, key = (e, a, b, t) => { if (e > t) k[a] = 1; else if (e < -t) k[b] = 1; };
        while (!f.over && n < 120 * 240) {
          if (n % lag === 0) {
            k.up = k.down = k.more = k.less = 0; const from = D.x - D.len / 2, gone = from - f.x, T = f.tanker && !f.tanker.bye ? f.tanker : null;
            if (sk.up) { k.more = 1; const th = f.V < 31 && f.onG ? .02 : f.V < 30 ? (sloppy ? .3 : -.02) : Math.min(.24, .08 + (f.V - 34) * .015); key(th - f.th - f.om * .45, 'up', 'down', .02); }
            else if (sk.band || sk.drops || T) {
              let alt = f.lv ? f.lv.y : sk.drops ? f.targets[0].y + 40 : f.y, V = 40;
              if (f.lv && !sloppy) for (const q of f.planes) { const o = q.at; if (!o || !o.up) continue; const dx = (o.x - f.x) * f.dir, up = o.y - f.y; if (dx > -20 && dx < 520 && o.dir !== f.dir && (up > 0 !== alt > o.y || Math.abs(up) < 12)) alt = up > 0 ? Math.min(alt, o.y - 22) : Math.max(alt, o.y + 22); }
              if (T) { const dx = (T.x - T.d * 30 - f.x) * f.dir - 4; alt = T.y - 8.6; V = 42 + Math.max(-6, Math.min(9, dx * .16)); }
              const vy = Math.max(-6, Math.min(6, (alt - f.y) * .3)); key(.5 + (vy - f.vy) * .15 + (V - f.V) * .06 - f.thr, 'more', 'less', .04); key(Math.max(-.2, Math.min(.24, .03 + (f.V - V) * .01 + (vy - f.vy) * .016)) - f.th - f.om * .45, 'up', 'down', .02);
            } else if (f.onG) { k.less = 1; if (f.missed && !sloppy) { k.less = 0; k.more = 1; if (f.V > 31) k.up = 1; } }
            else {
              const agl = f.y - D.e, over = f.x > from, V = 31 - f.wx.wind * .1, alt = D.e + Math.max(0, gone * .07) + (gone > 0 ? 3 : 0), vy = over ? -1.8 : Math.max(-6, Math.min(3, -f.vf * .07 + (alt - f.y) * .35));
              key((vy < -1 ? .35 : .5) + (vy - f.vy) * .17 + (V - f.V) * .06 - (over && agl < 6 ? .25 : 0) - f.thr, 'more', 'less', .05); key(Math.max(-.2, Math.min(.24, .03 + (f.V - V) * .012 + (vy - f.vy) * .012)) - f.th - f.om * .45, 'up', 'down', .02);
            }
          }
          if (f.cargo && f.load && n % 4 === 0) { const q = f.targets[3 - f.load], a = G.aim(f); if ((a.x - q.x) > (sloppy ? 45 : -2)) G.press('drop', 1); }
          G.step(1 / 120); n++;
        }
        const o = f.over || {}, out = { pass: !!o.pass, why: o.pass ? 'pass' : (o.cause || o.fail || 'timeout'), t: Math.round(n / 120), wo, end: [f.x, f.y].map(Math.round).join() }; if (!f.over) f.over = { fail: 'x' }; G.finish();
        out.kept = !!JSON.parse(localStorage.getItem('sp:ratings') || '{}')[id]; out.bad = /undefined|NaN/.test(document.getElementById('panel').innerHTML); return out;
      }, { id, sloppy });
      const t = tot[id] = tot[id] || { careful: 0, slow: 0, why: {}, t: [] }; if (r.pass) t[sloppy ? 'slow' : 'careful']++; else t.why[r.why] = (t.why[r.why] || 0) + 1; t.t.push(r.t); if (r.bad) errs.push('bad text after ' + id); if (r.pass !== r.kept) errs.push(id + ': a pass is not kept'); if (process.env.WHERE && !r.pass) console.log(id, sloppy, r.why, r.t, r.end);
    }
    if (w === 0) { const c2 = await b.newContext(), p2 = await c2.newPage(); p2.on('pageerror', e => errs.push(e.message)); await p2.goto(p.url()); rules = await p2.evaluate(() => {
      const G = StickPilot, K = StickKit, out = [], ok = (c, t) => out.push([!!c, t]), T = () => document.getElementById('panel').innerText; localStorage.removeItem('sp:ratings');
      const deck = (at, vf, thr) => { Object.assign(G.state = { exam: 3, level: 5, cash: 1000 }, {}); Object.assign(G.state, { world: 2, eng: 90, gear: 90, frame: 90 }); G.world(2); const wx = G.weather('breezy', 1, 2); wx.wind = 0; G.begin({ from: 1, to: 2, wx, job: { who: 'Ann', type: 'nervous', to: 2, wx: 'breezy', party: 0, pay: 200, limit: 999 } }); const f = G.flight, s = K.STRIPS[2]; f.ev = []; f.end = null; f.alien = 0; f.hoops = []; StickWorlds.bob(K.STRIPS, 60); Object.assign(f, { onG: false, flown: true, cat: 0, x: s.x - s.len / 2 + s.len * at, y: s.e + .3, vf, vy: -1.6, th: .02, thr, rpm: thr, t: 60 }); for (let i = 0; i < 1500 && !f.over; i++) { if (thr > .5 && !f.onG && f.y > s.e + 20) break; G.keys.more = thr > .5 ? 1 : 0; G.keys.up = thr > .5 && f.V > 32 && f.th < .15 ? 1 : 0; G.step(1 / 120); } return f; };
      G.state = { exam: 3, level: 5, cash: 1000, world: 2 }; G.hangar(); ok(/Nobody here knows you yet/.test(T()) && !document.querySelector('[data-j]'), 'no fares at sea before the ship landing test');
      let f = deck(.8, 29, 0); ok(f.net === 1 && f.over && f.over.kind === 'landed', 'missed the wires, power off: the net catches you'); if (f.over) G.finish(); ok(/The net caught you/.test(T()) && /-\$150|−\$150/.test(T()), 'and you pay for it');
      f = deck(.86, 38, 0); ok(f.net === 2 && !(f.over && f.over.kind === 'landed'), 'too fast: through the net, and off the end'); if (!f.over) f.over = { kind: 'field' }; G.finish(); ok(/went through the net/.test(T()) && /\$400/.test(T()), 'and that costs more');
      f = deck(.76, 33, .8); ok(!f.net && !f.over && !f.onG, 'full power: the net drops and you go round');
      localStorage.setItem('sp:ratings', JSON.stringify({ shipDown: 1 })); G.state = { exam: 3, level: 5, cash: 1000, world: 2 }; G.hangar(); ok(document.querySelector('[data-j]'), 'a new company keeps the pass, and gets fares');
      return out;
    }); }
  }));
  await b.close(); for (const k in tot) { const t = tot[k]; console.log(k.padEnd(9), 'careful', t.careful, 'slow', t.slow, 'of', N, 'about', Math.round(t.t.reduce((a, b) => a + b) / t.t.length) + 's', JSON.stringify(t.why)); if (!t.careful) errs.push(k + ' was never passed'); }
  { const slow = Object.values(tot).reduce((a, t) => a + t.slow, 0), all = Object.keys(tot).length * Math.floor(N / 3); console.log(`slow hands pass ${slow} of ${all}`); if (slow > all * .8) errs.push('slow hands pass nearly everything'); } // four slow flights each are too few to judge one test alone
  for (const [c, t] of rules) { console.log((c ? 'PASS ' : 'FAIL ') + t); if (!c) errs.push(t); }
  console.log(errs.length ? 'FAIL ' + [...new Set(errs)].join('; ') : 'PASS world tests'); process.exit(errs.length ? 1 : 0);
})();
