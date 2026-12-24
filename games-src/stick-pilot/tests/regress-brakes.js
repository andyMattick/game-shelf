// Regression (Andy, 2026-12-24): "Powering down isn't stopping as quickly as we need [...] The main issue is slowing down on
// the runway, not the landing itself." With the power at zero the brakes took nearly 9 seconds and 130 metres from 60 knots, longer
// than sliding in with no wheels. Holds, for every plane: from 60 knots to stopped in 5 to 7 seconds; wheels stop you no
// slower than a belly slide does by more than 1.5 seconds; with the power on there is no brake.
// node tests/regress-brakes.js   Needs Playwright.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
  const r = await p.evaluate(() => { const G = StickPilot, out = []; G.manual(true);
    const roll = (plane, power, belly) => { G.state = { exam: 9, level: 6, plane, eng: 90, gear: 90, frame: 90, fuel: 100 }; G.begin({ to: 2, from: 0, wx: Object.assign(G.weather('breezy', 0, 2), { wind: 0, turb: 0 }) }); const f = G.flight, D = G.STRIPS[2]; f.x = D.x - D.len / 2 + 10; f.y = D.e; f.onG = true; f.flown = true; f.th = 0; f.om = 0; f.vf = 31; f.vy = 0; f.dir = 1; f.thr = power; f.rpm = power; f.noGear = !!belly; let n = 0; const x = f.x; while (f.vf > .5 && !f.over && n < 120 * 20) { f.thr = power; G.step(1 / 120); n++; } return { t: n / 120, d: Math.abs(f.x - x), v: f.vf, name: f.P.n, kind: f.kind, over: f.over && f.over.t }; };
    for (const i of [0, 1, 2, 3, 4, 5]) out.push({ w: roll(i, 0), b: roll(i, 0, 1), on: roll(i, .3) }); return out; });
  await b.close(); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const { w, b, on } of r) ok(w.name === b.name && w.v <= .5 && w.t >= 5 && w.t <= 7 && w.t <= b.t + 1.5 && on.v > 20, `${w.name}: 60 knots to stopped in ${w.t.toFixed(1)} s and ${w.d.toFixed(0)} m (no wheels ${b.t.toFixed(1)} s); at 30% power still ${on.v.toFixed(0)} m/s`);
  ok(!errs.length, 'no page errors ' + errs.slice(0, 2)); process.exit(bad ? 1 : 0);
})();
