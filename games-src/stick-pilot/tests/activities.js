// node tests/activities.js [flights, default 60]: a plain test pilot flies fares through the rings, then the tanker skill and a tanker fare.
// Fails on a page error, bad text, rings nobody could fly, or a tanker nobody could catch. Needs Playwright.
const { chromium } = require('playwright'), path = require('path');
const N = +process.argv[2] || 60, PAGES = 4, TYPES = ['nervous', 'thrill', 'hurry', 'shady', 'star', 'film'];
(async () => {
  const b = await chromium.launch(), errs = [], tot = {};
  await Promise.all(Array.from({ length: PAGES }, async (_, w) => {
    const p = await b.newPage({ viewport: { width: 900, height: 640 } }); p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
    for (let i = w; i < N; i += PAGES) {
      const r = await p.evaluate(({ i, TYPES }) => {
        const G = StickPilot, k = G.keys; G.manual(true); const kind = i % 5 === 4 ? 'refuel' : i % 5 === 3 ? 'tanker fare' : TYPES[i % TYPES.length], pl = i % 2 ? 0 : 1 + i % 4;
        const [from, to] = kind === 'tanker fare' ? [[0, 2], [2, 0], [2, 4], [4, 2]][(i >> 2) % 4] : [[0, 1], [1, 0], [2, 3], [3, 2], [1, 3], [3, 4], [1, 2]][i % 7];
        G.state = { exam: 3, flights: 9, fares: 9, level: 3, plane: pl, at: from, fuel: 90, skill: { refuel: 1 }, cash: 3000 }; G.state.eng = G.state.gear = G.state.frame = 100;
        if (kind === 'refuel') { G.exam('refuel'); document.getElementById('b1').click(); }
        else G.begin({ from, to, wx: G.weather(['breezy', 'windy', 'fog'][i % 3], from, to), job: { who: 'Ada Reed', type: TYPES[i % TYPES.length], to, wx: 'breezy', con: null, party: 0, pay: 200, limit: 999 } });
        const f = G.flight, vs = Math.sqrt(f.mass / f.P.wing); f.ev = []; f.end = 'none'; let n = 0, seen = 0, wait = 0;
        const start = f.fuel, rings = f.hoops.length;
        while (!f.over && n < 120 * 200) {
          if (n % 12 === 0) {
            k.up = k.down = k.more = k.less = 0; const h = f.hoops.find(o => !o.ok), T = f.tanker && !f.tanker.bye ? f.tanker : null; if (T) seen = 1;
            if (!T && !h && (kind !== 'tanker fare' || seen)) break;
            let ahead = 0; for (let q = 0; q < 1100; q += 50) ahead = Math.max(ahead, G.ground(f.x + f.dir * q));
            let alt = h ? h.y - 1.5 : ahead + 75, V = 43;
            if (T) { const dx = (T.x - T.d * 30 - f.x) * f.dir - 4; alt = T.y - 7 - 1.6; if (dx > 25 && Math.abs(alt - f.y) > 12) alt = alt; V = 42 + Math.max(-6, Math.min(9, dx * .16)); }
            if (f.onG) { k.more = 1; if (f.V > 31 * vs) k.up = 1; }
            else {
              const vy = Math.max(-6, Math.min(7, (alt - f.y) * .3)); let wt = .5 + (vy - f.vy) * .15 + (V - f.V) * .06; if (f.V < 27 * vs) wt = 1; if (f.eng === 'dead') wt = f.armed ? 1 : 0;
              if (f.thr < wt - .04) k.more = 1; else if (f.thr > wt + .04) k.less = 1;
              const e = Math.max(-.2, Math.min(.24, .03 + (f.V - V) * .01 + (vy - f.vy) * .016)) - f.th - f.om * .45; if (e > .02) k.up = 1; else if (e < -.02) k.down = 1;
            }
          }
          G.step(1 / 120); n++;
        }
        const out = { kind, rings, hit: f.hit, drank: f.drank, low: f.fuel, pass: !!(f.over && f.over.pass), why: f.over ? f.over.cause || f.over.fail || 'pass' : 'done', t: Math.round(n / 120), wx: f.wx.k };
        if (!f.over) f.over = { kind: 'landed', strip: to }; G.finish(); out.bad = /undefined|NaN/.test(document.getElementById('panel').innerHTML); return out;
      }, { i, TYPES });
      const t = tot[r.kind] = tot[r.kind] || { n: 0, rings: 0, hit: 0, full: 0, why: {} }; t.n++; t.rings += r.rings; t.hit += r.hit; if (r.kind === 'refuel' ? r.pass : r.drank > 15) t.full++; t.why[r.why] = (t.why[r.why] || 0) + 1; if (r.bad) errs.push('bad text after ' + r.kind);
    }
  }));
  await b.close(); for (const k in tot) { const t = tot[k]; console.log(k.padEnd(12), t.n + ' flights', `rings ${t.hit} of ${t.rings}`, `tanker ${t.full}`, JSON.stringify(t.why)); if (k !== 'refuel' && t.hit < t.rings * .35) errs.push(k + ' rings are out of reach'); if (/refuel|tanker/.test(k) && !t.full) errs.push(k + ': nobody could fill up'); }
  console.log(errs.length ? 'FAIL ' + [...new Set(errs)].join('; ') : 'PASS activities'); process.exit(errs.length ? 1 : 0);
})();
