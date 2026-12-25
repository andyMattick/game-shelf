// Regression (Andy, 2026-12-24): "the rings should be on every mission to show the ideal flight. and if you fly through them, you calm
// the nerves of the passenger (missing would make them more nervous)". node tests/regress-rings-everywhere.js. Needs Playwright.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), bad = [], ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) bad.push(m); };
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => bad.push(e.message)); await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(300);
  // every kind of fare, every pair of neighbours, every world, every weather, from the very first flight
  const laid = await p.evaluate(() => {
    const G = StickPilot, out = []; G.manual(true);
    for (let w = 0; w < 4; w++) for (const type of ['nervous', 'thrill', 'hurry', 'star', 'parcel', 'heavy', 'drop', 'rescue', 'show', 'busy']) for (const [from, to] of [[0, 1], [1, 0], [1, 2], [2, 3], [3, 2], [3, 4], [4, 3], [0, 2], [4, 2]]) for (const wx of ['breezy', 'ice', 'storm']) {
      const plane = type === 'drop' ? 5 : type === 'rescue' ? 6 : type === 'show' ? 7 : 0, busy = type === 'busy' ? 3 : 0;
      G.state = { exam: 3, flights: 0, level: 5, plane, world: w, at: from, fuel: 90, cash: 3000 }; G.world(w);
      G.begin({ from, to, wx: G.weather(wx, from, to), job: { who: 'Ada Reed', type: busy ? 'boss' : type, to, wx, con: null, party: 0, pay: 200, limit: 999, busy } });
      const f = G.flight, a = G.STRIPS[from], z = G.STRIPS[to], d = Math.sign(z.x - a.x), h = f.hoops, id = `${w} ${type} ${from}-${to} ${wx}`;
      const last = h[h.length - 1], end = last && (z.x - last.x) * d - z.len / 2;
      out.push({ id, n: h.length, end, first: h[0] && (h[0].x - a.x) * d - a.len / 2, len: Math.abs(z.x - a.x), under: h.filter(o => o.y - o.r < G.ground(o.x) + 2).length, steep: type !== 'rescue' && h.some((o, i) => i && Math.abs(o.y - h[i - 1].y) > Math.abs(o.x - h[i - 1].x) * .17), lastUp: last && last.y - (z.e0 || z.e) });
    } return out; });
  const none = laid.filter(l => l.n < 3); ok(!none.length, `every fare has rings, the first flight too (${laid.length} looked at)` + (none.length ? `: ${none.length} without, like ${none.slice(0, 3).map(l => l.id).join(', ')}` : ''));
  const off = laid.filter(l => l.n && !(l.end > 60 && l.end < 420)); ok(!off.length && !none.length, 'and they lead all the way down to the runway' + (off.length ? `: ${off.length} stop short, like ${JSON.stringify(off[0])}` : ''));
  const late = laid.filter(l => l.n && l.first > 1200); ok(!late.length, 'the first one is soon after takeoff' + (late.length ? `: ${late.length} late, like ${JSON.stringify(late[0])}` : ''));
  const low = laid.filter(l => l.under || l.steep); ok(!low.length, 'none is in the ground, and no two ask (the helicopter can hover) for more climb or dive than a plane has' + (low.length ? `: ${low.length}, like ${JSON.stringify(low.slice(0, 3))}` : ''));
  // the nerves: through one, past one, and never thrown out by rings alone
  const nerve = await p.evaluate(() => { const out = {}, G = StickPilot; for (const type of ['nervous', 'hurry', 'heavy', 'parcel', 'star']) for (const miss of [0, 1]) {
    G.state = { exam: 3, flights: 9, level: 3, at: 0, fuel: 90, cash: 3000 }; G.world(0); G.begin({ from: 0, to: 2, wx: G.weather('breezy', 0, 2), job: { who: 'Ada Reed', type, to: 2, wx: 'breezy', con: null, party: 0, pay: 200, limit: 999 } });
    const f = G.flight; f.ev = []; f.end = 'none'; f.alien = 0; f.bug = null; f.nerve = 60; const one = h => { f.x = h.x - h.d * .2; f.y = h.y - 1.5 + (miss ? h.r + 6 : 0); f.comfort = f.cw = 90; f.vy = 0; f.th = .04; f.om = 0; f.vf = 43; f.onG = false; f.flown = true; G.step(1 / 120); };
    if (!f.hoops.length) { out[type + miss] = { d: 0 }; continue; } one(f.hoops[0]); const d = f.nerve - 60, pop = (f.pops[f.pops.length - 1] || {}).s || ''; for (const h of f.hoops.slice(1)) one(h); out[type + miss] = { d: Math.round(d * 10) / 10, pop, end: f.nerve, jumped: f.jumped }; } return out; });
  for (const t of ['nervous', 'hurry', 'heavy', 'parcel', 'star']) { ok(nerve[t + 0].d >= 5, `${t}: through a ring calms them (${nerve[t + 0].d})`); ok(nerve[t + 1].d <= -4, `${t}: past a ring makes them more nervous (${nerve[t + 1].d})`); }
  ok(nerve.nervous1.d < nerve.parcel1.d, 'somebody terrified of flying minds a missed ring most'); ok(/[Cc]alm/.test(nerve.nervous0.pop) && /nervous/i.test(nerve.nervous1.pop), 'both are written on the screen where it happens'); ok(!nerve.nervous1.jumped && nerve.nervous1.end > 0, 'missing every ring frightens them, but it takes a rough ride as well to make them jump');
  // trouble moves the line: a closed runway and a new level
  const moved = await p.evaluate(() => { const G = StickPilot, out = {}, job = { who: 'Ada Reed', type: 'boss', to: 2, wx: 'breezy', con: null, party: 0, pay: 200, limit: 999 };
    G.state = { exam: 3, flights: 9, level: 3, at: 1, fuel: 90, cash: 3000 }; G.world(0); G.begin({ from: 1, to: 2, wx: G.weather('breezy', 1, 2), job }); let f = G.flight; f.ev = []; f.end = 'divert'; f.alien = 0; f.bug = null; Object.assign(f, { onG: false, flown: true, x: 4500, y: 130, vf: 43, th: .04 }); G.step(1 / 120); const D = G.STRIPS[f.target], l = f.hoops[f.hoops.length - 1]; out.divert = { closed: f.closed, left: f.hoops.filter(h => !h.ok).length, near: l ? Math.abs(l.x - D.x) : 1e9 };
    G.begin({ from: 0, to: 2, wx: G.weather('breezy', 0, 2), job: { ...job, busy: 2 } }); f = G.flight; f.ev = []; f.end = 'none'; f.alien = 0; f.bug = null; const l0 = f.lv.y; out.on = f.hoops.filter(h => Math.abs(h.y - 1.5 - l0) < 4).length; f.change = .5; Object.assign(f, { onG: false, flown: true, x: 3050, y: l0, vf: 43, th: .04 }); f.planes = []; G.step(1 / 120); out.to = f.lv.y !== l0 && f.hoops.filter(h => !h.ok && Math.abs(h.y - 1.5 - f.lv.y) < 4).length; return out; });
  ok(moved.divert.closed >= 0 && moved.divert.left > 0 && moved.divert.near < 900, 'runway closed: the rings lead to the new one ' + JSON.stringify(moved.divert)); ok(moved.on > 0, 'busy sky: rings on the level you were given'); ok(moved.to > 0, 'and on the new level when mission command changes it');
  // the skill missions and tests
  const tests = await p.evaluate(() => { const G = StickPilot, out = {}; for (const e of [1, 2, 3, 'storm', 'night', ...Object.keys(G.SK)]) { G.state = { exam: 3, flights: 9, level: 5, cash: 3000, at: 0 }; G.exam(e); document.getElementById('b1').click(); const f = G.flight; out[e] = G.SK[e] && G.SK[e].tank ? (f.tanker ? 1 : 0) : f.hoops.length; } G.world(0); return out; });
  const bare = Object.keys(tests).filter(k => !tests[k]); ok(!bare.length, 'every test and skill mission shows its line too' + (bare.length ? `, but not ${bare.join(', ')}` : ''));
  await b.close(); console.log(bad.length ? 'FAIL ' + bad.length : 'PASS rings everywhere'); process.exit(bad.length ? 1 : 0);
})();
