// node tests/regress-chutes-aliens.js: a rough ride makes passengers jump, a smooth one does not; the saucer's beam takes
// the plane if you stay in it, and lets go if you get out. Needs Playwright. Fails on the version before these rules.
const { chromium } = require('playwright'), path = require('path'); let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + t); };
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
  const r = await p.evaluate(() => {
    const G = StickPilot, out = {}; G.manual(true);
    const start = type => { Object.assign(G.state, { eng: 95, gear: 95, frame: 95, fuel: 100, flights: 9, plane: 0, bugs: [], cash: 1000, rep: 3, exam: 3, level: 3 }); G.begin({ from: 1, to: 2, wx: { ...G.weather('breezy', 1, 2), wind: 0 }, job: { who: 'Ann Test', type, to: 2, wx: 'breezy', party: 0, pay: 200, limit: 99, friends: 0 } }); const f = G.flight; Object.assign(f, { ev: [], alien: 0, hoops: [], onG: false, flown: true, y: 260, vf: 40, vy: 0, thr: .55, rpm: .55 }); return f; };
    const hold = (f, s, each) => { for (let i = 0; i < s * 120 && !f.over; i++) { f.y = 260; f.vy = 0; f.th = .03; f.om = 0; f.vf = 40; each && each(i); G.step(1 / 120); } };
    let f = start('nervous'); hold(f, 6); out.calm = f.jumped;
    f = start('nervous'); hold(f, 20, i => { if (!f.jumped) f.comfort -= .15; }); out.rough = f.jumped; out.chutes = f.chutes.length; f.over = { kind: 'landed', strip: 2 }; f.overT = 9; G.finish(); out.bill = document.getElementById('panel').innerText; out.cash = G.state.cash;
    f = start('thrill'); hold(f, 20, () => { f.comfort = Math.max(0, f.comfort - .15); }); out.thrill = f.jumped;
    const beam = s => { f = start('hurry'); f.ufo = { x: f.x, y: 330, v: 0, t: 0, g: 0, bye: 0 }; hold(f, s, () => { f.ufo.x = f.x; }); };
    beam(6); out.taken = f.over && f.over.taken; out.alive = f.over && !f.over.dead; const g0 = G.state.graves.length; f.overT = 9; G.finish(); out.tale = document.getElementById('panel').innerText; out.noGrave = G.state.graves.length === g0;
    beam(1); const held = f.ufo.g; f.ufo.x = f.x + 400; hold(f, 1, () => { f.ufo.x = f.x + 400; }); out.free = !f.over && held > .3 && f.ufo.g < held; out.esc = f.esc; return out;
  });
  ok(r.calm === false, 'a smooth flight keeps a nervous passenger aboard'); ok(r.rough && r.chutes === 1, 'a rough one makes them jump'); ok(/left by parachute/.test(r.bill), 'the bill says so, with no fare'); ok(r.thrill === false, 'a thrill seeker stays');
  ok(r.taken && r.alive, 'staying in the beam loses the plane, not the pilot'); ok(/field three days later/.test(r.tale) && r.noGrave, 'the story says they came back, and there is no grave'); ok(r.free && r.esc, 'getting out of the beam sets you free'); ok(!errs.length, 'no page errors ' + errs.slice(0, 2));
  await b.close(); process.exit(bad ? 1 : 0);
})();
