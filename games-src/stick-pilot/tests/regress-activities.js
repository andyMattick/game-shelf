// node tests/regress-activities.js: rings that suit the customer, and refuelling from a tanker. Needs Playwright.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), bad = [], ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) bad.push(m); };
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => bad.push(e.message)); await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(300);
  // fly: put the plane through (or under) each ring by hand, land it, read the bill
  const fly = (type, o = {}) => p.evaluate(({ type, o }) => {
    const G = StickPilot, to = o.to ?? 1; G.manual(true); const job = { who: 'Ada Reed', type, to, wx: 'breezy', con: null, party: 0, pay: 200, limit: 999 };
    G.state = { exam: 3, flights: o.flights ?? 9, fares: 9, level: 3, cash: 3000, at: 0, fuel: 60, skill: o.skill || {}, jobs: [job] }; G.hangar(); const card = document.getElementById('panel').innerText; document.querySelector('[data-j="0"]').click();
    const f = G.flight; f.ev = []; const meet = f.meet; f.meet = false; /* the tanker comes after the rings here */ f.end = 'none'; f.alien = 0; const n = f.hoops.length, step = () => { f.vy = 0; f.th = .04; f.om = 0; f.vf = 43; f.onG = false; f.flown = true; G.step(1 / 120); };
    f.comfort = f.cw = 50; f.time = 100; let hits = 0; const ys = f.hoops.filter(h => !h.down).map(h => Math.round(h.y - G.ground(h.x)));
    f.hoops.forEach((h, i) => { f.x = h.x - h.d * .2; f.y = h.y - 1.5 + (o.miss?.includes(i) ? h.r + 4 : 0); step(); if (h.ok > 0) hits++; });
    const at = { n, hits, comfort: f.comfort, thrill: f.thrill, time: f.time, ys }; let T = null; f.meet = meet; const share = f.share; at.share = share;
    if (o.tank) { f.x = G.STRIPS[to].x - 3400; f.y = G.ground(f.x) + 120; step(); T = f.tanker; at.met = !!T; if (T) { const f0 = f.fuel; let k = 0; while (f.tanker && !f.tanker.bye && k++ < 4000) { f.x = T.x - 34 - .3; f.y = T.y - 8.6; step(); } at.got = f.fuel - f0; at.secs = k / 120; } }
    if (o.ram) { f.x = G.STRIPS[to].x - 3400; f.y = G.ground(f.x) + 120; step(); f.x = f.tanker.x - 3; f.y = f.tanker.y; step(); at.over = f.over; if (o.ram) return { ...at, card }; }
    f.over = { kind: 'landed', strip: to }; f.maxSink = 2; G.finish(); return { ...at, card, bill: document.getElementById('panel').innerText };
  }, { type, o });
  let r = await fly('nervous'); ok(r.n >= 2 && r.hits === r.n && /gentle line/.test(r.card) && /\$10 each/.test(r.card) && /calm down/.test(r.card), 'a nervous passenger gets a gentle line, and the card says so with the pay'); ok(r.comfort >= 50 + 6 * r.n * r.share - 2, 'and each ring settles them'); ok(r.bill.includes(`Rings: ${r.n} of ${r.n}, every one, paid double`) && r.bill.includes('$' + r.n * 20), 'the whole set pays double');
  r = await fly('nervous', { miss: [0] }); ok(r.hits === r.n - 1 && r.bill.includes(`Rings: ${r.n - 1} of ${r.n}\n`) && r.bill.includes('$' + (r.n - 1) * 10), 'one missed: single pay and nothing worse');
  r = await fly('thrill', { to: 2 }); ok(r.thrill >= 6 * r.n * r.share - .5 && r.n > 6 && Math.max(...r.ys) - Math.min(...r.ys) > 35, 'a thrill seeker gets up and down, and each ring is a stomach drop');
  r = await fly('hurry'); ok(r.time < 100 - 3 * r.n + 1 && Math.max(...r.ys) < 60 && /3 seconds off the clock/.test(r.card), 'someone in a hurry gets a low line, and each ring takes 3 seconds off the clock');
  r = await fly('nervous', { flights: 0 }); ok(r.n > 2 && /rings show the way/.test(r.card), 'rings from the very first flight (they used to start on the third)');
  r = await fly('nervous', { to: 2, tank: 1 }); ok(!r.met && /Pass Refuel in the air/.test(r.card), 'without the skill there is no tanker, and the card says how to get one');
  r = await fly('nervous', { to: 2, tank: 1, skill: { refuel: 1 } }); ok(r.met && r.got > 38 && r.secs < 12 && /A tanker meets you/.test(r.card), `with it the tanker fills you up (${Math.round(r.got)} in ${Math.round(r.secs)}s)`); ok(/Tanker fuel, half price/.test(r.bill), 'and bills half price');
  r = await fly('nervous', { to: 2, ram: 1, skill: { refuel: 1 } }); ok(r.over && r.over.kind === 'crash', 'flying into the tanker is a crash');
  const s = await p.evaluate(() => { const G = StickPilot; G.state = { exam: 3, flights: 9, level: 3, cash: 0 }; G.exam('refuel'); document.getElementById('b1').click(); const f = G.flight, a = f.fuel, on = !!f.tanker; f.over = { pass: 1 }; G.finish(); return { a, on, cash: G.state.cash, sk: G.state.skill.refuel }; });
  ok(s.on && s.a === 30 && s.cash === 200 && s.sk, 'the refuelling skill starts low on fuel behind a tanker and pays $200');
  await b.close(); console.log(bad.length ? 'FAIL ' + bad.join('; ') : 'PASS activities rules'); process.exit(bad.length ? 1 : 0);
})();
