// The clues are good enough to fly by: a pilot who knows nothing but the clue on the goal line, and reacts a third of a second late, puts it down
// and drops crates. Usage: node tests/clues.js [flights each, default 24]. WHY=1 prints the flights that went wrong. Needs Playwright.
const { chromium } = require('playwright'), path = require('path'), N = +process.argv[2] || 24;
(async () => {
  const b = await chromium.launch(); let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; }, all = [];
  await Promise.all([0, 1, 2, 3].map(async w => {
    const p = await b.newPage({ viewport: { width: 390, height: 664 } }); p.on('pageerror', e => ok(false, e.message)); await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
    all.push(...await p.evaluate(({ w, N }) => {
      const G = StickPilot, k = G.keys, out = []; G.manual(true); let seed = 77 + w * 1000; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const routes = [[1, 2], [2, 3], [2, 1], [0, 1]], kinds = ['breezy', 'windy', 'breezy'];
      for (let i = w; i < N * 3; i += 4) {
        const what = ['land', 'drop', 'ship'][i % 3], world = what === 'ship' ? 2 : 0, r = routes[(i / 3 | 0) % 4], wx = kinds[(i / 12 | 0) % 3], pl = what === 'land' ? [0, 1, 2, 3][(i / 6 | 0) % 4] : 0;
        Object.assign(G.state, { eng: 95, gear: 95, frame: 95, fuel: 90, exam: 3, level: 5, plane: pl, world, bugs: [] }); G.world(world);
        G.begin({ from: r[0], to: r[1], wx: G.weather(wx, ...r), job: { who: 'A', type: what === 'drop' ? 'drop' : 'heavy', to: r[1], wx, party: 0, pay: 200, limit: 999 } });
        const f = G.flight, D = G.STRIPS[f.to]; f.ev = []; f.end = null; f.alien = 0; f.bug = null; f.meet = false; f.hoops = [];
        const gap = Math.min(2300, Math.abs(D.x - f.x) * .75) * (.8 + .2 * Math.random()), x = what === 'drop' ? f.targets.slice().sort((a, b) => (a.x - b.x) * f.dir)[0].x - f.dir * 700 : D.x - f.dir * gap; let hi = 0; for (let q = 0; q < 900; q += 40) hi = Math.max(hi, G.ground(x + f.dir * q));
        Object.assign(f, { onG: false, flown: true, cat: 0, wire: 0, x, y: Math.max(hi + (what === 'drop' ? 60 : 75), D.e + 60 + Math.random() * 60), vf: 42, vy: 0, th: .05, thr: .55, rpm: .55, gx: null, t: 20 }); G.step(1 / 120);
        let cur = null, n = 0, thr = .55, lvl = f.y, seen = {}, log = [], was; const q = [];
        while (!f.over && n < 120 * 150) {
          if (n % 12 === 0) { const c = G.clue(); q.push(c && [c.k, c.t]); const now = q.length > 3 ? q.shift() : null; cur = now && now[0]; const txt = now ? now[1] : ''; if (cur) seen[cur] = (seen[cur] || 0) + 1; if (what === 'drop' && f.load < 1 && f.crates.every(c => c.down)) break;
            const v = f.P.vn, V = Math.sqrt(f.mass / f.P.wing); let vy = 0, sp = 40 * V; if (!cur || /soon|wait|count|drop|lower/.test(cur)) lvl = Math.max(lvl, G.ground(f.x) + 30); if (n % 240 === 0) log.push([Math.round((D.x - f.x) * f.dir), Math.round(f.y - D.e), Math.round(f.V), +f.vy.toFixed(1), +f.thr.toFixed(2), cur].join(' '));
            if (cur === 'round') break;
            const ap = /^(start|good|high|highfast|low|slow|fast)$/.test(cur || ''); if (ap) sp = (cur === 'slow' ? 35 : 31) * V;
            if (!cur && lvl != null || /soon|wait|count|drop|lower|hill/.test(cur || '')) { if (cur === 'lower') lvl = Math.max(lvl - .6, hi + 55); vy = Math.max(-4, Math.min(5, (lvl - f.y) * .25)); } else if (cur) lvl = f.y;
            k.up = k.down = k.more = k.less = 0; let want = .5 + (vy - f.vy) * .13 + (sp - f.V) * .05, th = ap ? .02 + (f.V - sp) * .016 - f.vy * .004 : .03 + (f.V - sp) * .012 + (vy - f.vy) * .013;
            // word for word: 30% means 30%, less means less, more means more
            if (ap) { const m = /(\d+)%/.exec(txt); want = m ? +m[1] / 100 : { start: 0, high: 0, highfast: 0, low: .7, slow: .85, fast: f.thr }[cur]; }
            if (cur === 'hill') { want = 1; th = .16; lvl = f.y + 5; } if (cur === 'flare' || cur === 'hard') { want = 0; th = /still/.test(txt) ? .05 + Math.max(0, -3 - f.vy) * .04 : .08 + Math.max(0, -1.2 - f.vy) * .05; } if (f.onG) { want = 0; th = 0; }
            if (want > f.thr + .05) k.more = 1; if (want < f.thr - .05) k.less = 1; const e = Math.max(-.2, Math.min(.22, th)) - f.th - f.om * .45; if (e > .02) k.up = 1; if (e < -.02) k.down = 1;
            if (cur === 'drop' && was !== 'drop' && f.load) G.press('drop', 1); was = cur; }
          G.step(1 / 120); n++;
        }
        k.up = k.down = k.more = k.less = 0; const o = f.over, good = what === 'drop' ? f.targets.filter(t => t.got > .6).length / 3 : o && o.kind === 'landed' && o.strip === f.to ? 1 : 0;
        out.push({ what, wx, pl, r: r.join('>'), good, end: o ? o.kind + ' ' + (o.cause || '') : cur || 'time', sink: +(f.maxSink || 0).toFixed(1), seen, log, x: Math.round((D.x - f.x) * f.dir) }); if (!f.over) f.over = { kind: 'field' };
      } return out; }, { w, N }));
  }));
  for (const what of ['land', 'drop', 'ship']) {
    const l = all.filter(r => r.what === what), s = Math.round(l.reduce((a, r) => a + r.good, 0) / l.length * 100); const c = Math.round(l.filter(r => /^crash/.test(r.end)).length / l.length * 100), g = Math.round(l.filter(r => r.end === 'round').length / l.length * 100);
    ok(s >= { land: 60, drop: 70, ship: 45 }[what] && c <= 15, `${what}: ${s}% good of ${l.length} at the first try by the clues alone, told to go round ${g}%, crashed ${c}%`); if (process.env.WHY) for (const r of l) if (r.good < 1) console.log('  ', JSON.stringify(Object.assign({}, r, { log: process.env.WHY > 1 ? r.log : 0 }))); }
  await b.close(); console.log(bad ? 'FAIL clues' : 'PASS clues'); process.exit(bad ? 1 : 0);
})();
