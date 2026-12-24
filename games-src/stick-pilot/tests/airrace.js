// node tests/airrace.js [races, default 32]: a plain test pilot races the three bots in the trick plane, checkpoints and loops, in every world.
// Every other race has slow hands. Fails on a page error, bad text, loops nobody can do, bots nobody or everybody beats, or a sky full of crashes.
const { chromium } = require('playwright'), path = require('path');
const N = +process.argv[2] || 32, PAGES = 4;
(async () => {
  const b = await chromium.launch(), errs = [], all = [];
  await Promise.all(Array.from({ length: PAGES }, async (_, w) => {
    const p = await b.newPage({ viewport: { width: 700, height: 500 } }); p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
    for (let i = w; i < N; i += PAGES) all.push(await p.evaluate(i => {
      const G = StickPilot, k = G.keys, slow = i % 2, world = (i >> 1) % 4, [from, to] = [[0, 2], [2, 0], [1, 3], [2, 4], [3, 1], [4, 2], [0, 2], [2, 4]][(i >> 3) % 8]; G.manual(true);
      G.state = { exam: 3, flights: 9, fares: 9, level: 5, plane: 7, at: from, world, fuel: 110, cash: 3000 }; G.world(world); G.state.eng = G.state.gear = G.state.frame = 100;
      G.begin({ from, to, wx: G.weather('breezy', from, to), job: { who: 'Ada Reed', type: 'show', to, wx: 'breezy', con: null, party: 0, pay: 300, limit: 999 } });
      const f = G.flight; f.ev = []; f.end = 'none'; f.bug = null; f.hold = 0; const hoops = f.hoops, lag = slow ? 30 : 12; let n = 0, looping = 0;
      while (!f.over && n < 120 * 200) {
        const h = hoops.find(o => !o.ok); if (!h || f.sp.length === f.stage.length) break;
        if (n % lag === 0) {
          k.up = k.down = k.more = k.less = 0; k.more = 1; if (f.due && f.V > 36) looping = 1; if (looping && !f.due) looping = 0;
          if (looping) k.up = 1;
          else if (f.onG) { if (f.V > 33) k.up = 1; }
          else {
            const dx = Math.max(60, (h.x - f.x) * f.dir), sl = Math.max(-.25, Math.min(.3, (h.y - 1.5 - f.y) / dx * 1.5)), vy = sl * Math.max(30, f.vf);
            const e = Math.max(-.3, Math.min(.35, sl + .02 + (vy - f.vy) * .012)) - f.th - f.om * .4; if (e > .02) k.up = 1; else if (e < -.02) k.down = 1; if (f.V > 90) { k.more = 0; k.less = 1; }
          }
        }
        G.step(1 / 120); n++;
      }
      const out = { slow, world, id: from + '-' + to, n: f.stage.length, hit: f.hit, want: f.stage.filter(h => h.loop).length, loops: f.loopsOk, pen: f.pen, me: f.sp[f.stage.length - 1] || 0, t1: f.sp[0], them: f.planes.map(p => (p.crash ? 'x' : p.marks[p.marks.length - 1].t) + '@' + p.marks[0].t), why: f.over ? f.over.cause || f.over.kind : '' };
      if (!f.over) f.over = { kind: 'landed', strip: to }; f.maxSink = 2; G.finish(); out.bill = document.getElementById('panel').innerText; out.place = f.over.kind === 'landed' ? f.place || 0 : 0; out.bad = /undefined|NaN|null/.test(out.bill); return out;
    }, i));
  }));
  // and one start as a person sees it, clock and radio running: whatever is said has words in it
  const p = await b.newPage({ viewport: { width: 390, height: 664 } }); p.on('pageerror', e => errs.push('at the start: ' + e.message)); await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await p.evaluate(() => { const G = StickPilot; G.state = { exam: 3, flights: 9, fares: 9, level: 5, plane: 7, at: 0, world: 0, fuel: 90, cash: 3000 }; G.begin({ from: 0, to: 2, wx: G.weather('breezy', 0, 2), job: { who: 'Ada Reed', type: 'show', to: 2, wx: 'breezy', con: null, party: 0, pay: 300, limit: 999 } }); });
  const said = []; for (let i = 0; i < 24; i++) { await p.waitForTimeout(250); said.push(await p.evaluate(() => document.getElementById('radio') ? document.getElementById('radio').innerText : document.body.innerText)); }
  if (said.some(t => /undefined/.test(t))) errs.push('the radio says undefined'); if (!said.some(t => /first over the line/i.test(t))) errs.push('nobody says what the race is about');
  await b.close(); const sum = (l, k) => l.reduce((a, r) => a + r[k], 0), out = {};
  if (process.env.WHY) for (const r of all) console.log(r.slow ? 'slow' : 'good', r.world, r.id, `rings ${r.hit}/${r.n} loops ${r.loops}/${r.want} pen ${r.pen} place ${r.place} time ${r.me}@${r.t1} them`, r.them.join(' '), r.why);
  for (const s of [0, 1]) { const l = all.filter(r => r.slow === s), n = k => l.filter(r => r.place === k).length; out[s] = n(1) / l.length; console.log(s ? 'slow hands' : 'careful   ', `${l.length} races, places ${[1, 2, 3, 4].map(n).join('/')}, rings ${Math.round(sum(l, 'hit') / sum(l, 'n') * 100)}%, loops ${sum(l, 'loops')} of ${sum(l, 'want')}, crashed ${l.filter(r => r.why).length}, into somebody ${l.filter(r => /flew into the back|coming the other/.test(r.why)).length}`); }
  if (all.some(r => r.bad)) errs.push('bad text on the bill'); if (all.some(r => r.n < 4 || !r.want)) errs.push('a race without checkpoints or loops'); if (sum(all, 'loops') < sum(all, 'want') * .5) errs.push('the loops are out of reach');
  if (out[0] < .2) errs.push('nobody can win'); if (out[1] > .7) errs.push('the bots are no challenge'); if (all.filter(r => r.why).length > N / 3) errs.push('too many crashes');
  console.log(errs.length ? 'FAIL ' + [...new Set(errs)].join('; ') : 'PASS air races'); process.exit(errs.length ? 1 : 0);
})();
