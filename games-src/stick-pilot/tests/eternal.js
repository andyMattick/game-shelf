// Eternal flight: node tests/eternal.js [shots folder]. Needs Playwright. A test pilot flies it many times and meets every kind of trouble; what the hook, the
// poles and the tanker do; landing and crashing both end it and cost the company nothing; and the one record is shared by everybody,
// through a pretend server inside this test (nothing here ever talks to the real one).
const { chromium } = require('playwright'), path = require('path'), URL = 'file://' + path.join(__dirname, '..', 'index.html'), pilot = require('./pilot-eternal.js'), OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(), errs = []; let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  const page = async (o = {}, cfg) => { const c = await b.newContext(o); if (cfg) await cfg(c); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL); await p.evaluate(pilot); return p; };
  // ui.js hands its parts to online.js and eternal.js through StickKit. Losing one (it happened to `meet` while this mode was built) only shows when somebody flies online
  const parts = (async () => { const fs = require('fs'), used = [...new Set(['online.js', 'eternal.js'].flatMap(f => { const s = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), d = /const \{ ([^}]+) \} = K,/.exec(s); return [...s.matchAll(/\bK\.(\w+)/g)].map(m => m[1]).concat(d ? d[1].split(', ').map(x => x.split(':')[0]) : []); }))];
    const p = await page(), gone = await p.evaluate(u => u.filter(k => !(k in StickKit)), used); ok(used.length > 40 && !gone.length, `all ${used.length} parts that the other files borrow from ui.js are there ${gone}`); })();
  // ---------- the pilot ----------
  const flights = (async () => {
    const out = []; await Promise.all([0, 1, 2, 3].map(async w => { const p = await page(); for (let i = 0; i < 9; i++) out.push(await p.evaluate(s => eternalPilot({ skill: s, max: 60 }), (w + i) % 2 ? 'good' : 'new')); }));
    const seen = {}, mi = out.map(r => r.mi).sort((x, y) => x - y), mid = mi[mi.length >> 1]; out.forEach(r => Object.keys(r.seen).forEach(k => { seen[k] = 1; }));
    const want = ['breezy', 'windy', 'fog', 'ice', 'storm', 'night', 'birds', 'plane', 'pack', 'saucer', 'tanker', 'rings', 'gusts', 'fault', 'engine', 'mech', 'carp', 'gran', 'bros'], none = want.filter(k => !seen[k]);
    ok(!none.length, `every weather, trouble and passenger turned up in ${out.length} flights ${none}`); ok(!out.some(r => r.bad), 'no bad numbers');
    ok(mid > 5 && mid < 35, `a steady pilot gets ${mid.toFixed(1)} miles in the middle flight (${mi[0].toFixed(1)} to ${mi[mi.length - 1].toFixed(1)}): it ends, but not at once`);
    ok(out.reduce((n, r) => n + r.hooked, 0) > 15 && out.reduce((n, r) => n + r.sips, 0) > 25 && out.some(r => r.home > 1), 'people are hooked, dropped off, and tankers met'); })();
  // ---------- the rules ----------
  const rules = (async () => {
    const p = await page(); const r = await p.evaluate(() => {
      const G = StickPilot, ET = StickEternal, out = {}; G.manual(true); G.state = { exam: 9, level: 5, plane: 4, up: { tank: 1, gear: 1 }, cash: 777, fares: 9, flights: 12, eng: 50, gear: 50, frame: 50, fuel: 33 }; const co = JSON.stringify(G.state);
      const start = () => { ET.go(); const f = G.flight; f.en.at = f.en.hookAt = f.en.tankAt = f.en.saucerAt = 1e9; f.wx.turb = 0; f.wx.wind = 0; return f; };
      const run = (f, s, each) => { for (let i = 0; i < s * 120 && !f.over; i++) { if (each) each(i); G.step(1 / 120); } };
      let f = start(); out.plane = f.P.n; out.full = f.fuel; out.air = !f.onG;
      // wear, and nothing but a tanker puts fuel in
      const hold = f => () => { f.y = 200; f.vy = 0; f.vf = 43; f.th = .03; f.om = 0; f.thr = .5; }; let up = 0, last = f.fuel; run(f, 60, i => { hold(f)(); if (f.fuel > last) up = 1; last = f.fuel; }); out.wear = [90 - f.wE, 90 - f.wF]; out.up = up; out.used = 100 - f.fuel; out.per = f.en.mi;
      // a pole: level, too high, into it
      const pass = d => { const f = start(); f.wE = f.wF = 50; ET.place(); const p = f.en.pick; p.kind = 'mech'; f.x = p.x - 60; let caught = 0; run(f, 5, () => { f.y = p.y + ET.HOOK + d; f.vy = 0; f.vf = 43; f.th = .03; f.om = 0; caught = p.got; }); return { got: !!caught, wE: Math.round(f.wE), wF: Math.round(f.wF), aboard: f.en.riders.length, over: !!f.over, low: Math.min(...Array.from({ length: 58 }, (_, i) => p.y - G.ground(p.x - 300 + i * 10))) }; };
      out.level = pass(0); out.edge = pass(4.5); out.high = pass(9); out.pole = pass(-9);
      // luck: Granny's clover takes the next goose
      f = start(); f.en.luck = 1; f.birds = { x: f.x + 60, y: f.y, v: -9, s: 0 }; const y = f.y; run(f, 3, () => { f.y = y; f.vy = 0; if (f.birds) f.birds.y = y; }); out.luck = [f.en.luck, f.eng, Math.round(f.wE)];
      // touching down softly ends it, and so does a crash. The company has not lost a cent
      f = start(); f.y = G.ground(f.x) + 1; f.vy = -.6; f.th = .05; run(f, 4); out.soft = f.over && f.over.kind; out.said = f.maxSink; G.finish(); out.end = document.getElementById('panel').innerText;
      f = start(); f.y = G.ground(f.x) + 40; f.vy = -25; f.th = -.6; run(f, 8); out.hard = f.over && f.over.kind; G.finish(); out.co = JSON.stringify(G.state) === co; out.world = G.STRIPS.length;
      ET.go(); G.finish = 0; return out; });
    ok(r.plane === 'The Beater' && r.full === 100 && r.air, 'everybody starts in the air in the same plane, whatever the company owns');
    ok(!r.up && r.used > 15 && r.wear[0] > 3 && r.wear[1] > 1, `in a minute (${r.per.toFixed(1)} miles) fuel ${r.used.toFixed(0)}, engine ${r.wear[0].toFixed(1)}, wings ${r.wear[1].toFixed(1)} used up, and none of it comes back by itself`);
    ok(r.level.got && r.edge.got && r.level.wE > 80 && r.level.aboard === 1, `level with the loop: hooked, engine 50 to ${r.level.wE}`); ok(!r.high.got && r.high.wE <= 50 && r.high.wF <= 50, 'too high: they wave you goodbye');
    ok(!r.pole.got && r.pole.wF < 33 && !r.pole.over, `into the pole: wings 50 to ${r.pole.wF}`); ok(r.level.low > 4, 'the way past a pole is clear of the ground'); ok(!r.luck[0] && r.luck[1] === 'ok' && r.luck[2] > 85, 'the clover takes one goose');
    ok(r.soft === 'landed' && /You landed/.test(r.end) && r.hard === 'crash', 'a soft landing ends it, and so does a crash'); ok(r.co && r.world === 5, 'the company, its money and its runways are as they were'); })();
  // ---------- the screens, by hand ----------
  const hands = [['phone', { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }], ['side', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }], ['desk', { viewport: { width: 1280, height: 800 } }]].map(async ([n, o]) => {
    const p = await page(o), hit = s => (o.hasTouch ? p.tap(s) : p.click(s)), fits = () => p.evaluate(() => { const s = document.querySelector('.sheet'); return document.documentElement.scrollWidth <= innerWidth && s.scrollWidth <= s.clientWidth; }), clear = () => p.evaluate(() => { const f = StickPilot.flight, v = document.getElementById('view').getBoundingClientRect(), x = StickKit.X(f.x), y = StickKit.Y(f.y + 2), q = document.getElementById('radio'), r = q.getBoundingClientRect(); return y > 98 && y < v.height - 40 && (q.hidden || !(x + 20 > r.left - v.left && x - 20 < r.right - v.left && y + 12 > r.top - v.top && y - 12 < r.bottom - v.top)); }), shot = k => OUT && p.screenshot({ path: `${OUT}/${n}-${k}.png` });
    await shot('title'); await hit('#far'); await p.waitForFunction(() => !/Looking/.test(document.getElementById('farRec').textContent)); let good = await fits(); await shot('card'); await p.fill('#farName', '<b>Ada</b>'); await hit('#b1'); await p.waitForTimeout(900); await shot('up');
    good = good && await p.evaluate(() => StickPilot.flight.en.mi > .005 && document.getElementById('goalt').textContent.startsWith('Tanker in')); good = good && await clear();
    await hit('#pause'); await hit('#gsQuit'); await p.waitForFunction(() => /That is the record on this device/.test(document.getElementById('panel').textContent)); good = good && await fits() && /You called it a day/.test(await p.innerText('#panel')) && !await p.$('#panel #farRec b b'); await shot('end');
    await hit('#b1'); await p.waitForTimeout(200); await p.evaluate(() => { const f = StickPilot.flight; f.y = StickPilot.ground(f.x) + 25; f.vy = -25; f.th = -.7; }); await p.waitForFunction(() => StickPilot.flight && StickPilot.flight.overT > 1.3); const sz = p.viewportSize(); await (o.hasTouch ? p.touchscreen.tap(sz.width / 2, sz.height * .4) : p.mouse.click(sz.width / 2, sz.height * .4)); await p.waitForSelector('#panel .big', { timeout: 1500 }); await shot('crash');
    await hit('#b2'); ok(good && await p.$('#far'), `${n}: read the card, fly, pause and end it, crash, tap past the smoke, back to the start`); });
  // ---------- one record for everybody ----------
  const shared = (async () => {
    const db = {}; let down = false, puts = 0, race = null;
    const net = async c => { await c.addInitScript(() => { window.GAME_CONFIG = { supabaseUrl: 'http://pretend.test', supabaseAnonKey: 'sb_publishable_test', prefix: 'sp' }; }); await c.route('http://**/*', async q => { if (down) return q.abort(); const u = q.request().url(), a = q.request().postDataJSON() || {}, h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (q.request().method() === 'OPTIONS') return q.fulfill({ status: 204, headers: h });
      if (!u.startsWith('http://pretend.test/')) return q.abort(); if (/room_get$/.test(u)) return q.fulfill({ json: db[a.p_key] || null, headers: h }); if (/room_put$/.test(u)) { if (race) { race(); race = null; } const cur = db[a.p_key], fine = (cur ? cur.rev : 0) === a.p_expect && /^[a-z0-9]{1,12}-room-[A-Z0-9]{4,8}$/.test(a.p_key); if (fine) { db[a.p_key] = a.p_doc; puts++; } return q.fulfill({ json: fine, headers: h }); } return q.fulfill({ json: [], headers: h }); }); };
    const A = await page({}, net), B = await page({}, net), K = 'sp-room-FARTHEST';
    const fly = (p, n, mi) => p.evaluate(async ([n, mi]) => { StickPilot.manual(true); StickFar.setName(n); StickEternal.go(); const f = StickPilot.flight; f.en.mi = mi; f.over = { kind: 'landed' }; StickPilot.finish(); for (let i = 0; i < 80 && /Looking/.test(document.getElementById('farRec').textContent); i++) await new Promise(r => setTimeout(r, 50)); return document.getElementById('panel').innerText; }, [n, mi]);
    const card = p => p.evaluate(async () => { StickEternal.open(); for (let i = 0; i < 80 && /Looking/.test(document.getElementById('farRec').textContent); i++) await new Promise(r => setTimeout(r, 50)); return document.getElementById('farRec').textContent; });
    let t = await fly(A, 'Ada', 5); ok(/record, for everybody/.test(t) && db[K].far.mi === 5, 'the first flight is the record'); t = await card(B); ok(/Ada, 5\.0 miles/.test(t) && !/you/.test(t), 'somebody else sees it: ' + t);
    t = await fly(B, 'Bo', 3); ok(/2\.0 miles short/.test(t) && db[K].far.n === 'Ada' && puts === 1, 'a shorter flight leaves it alone'); t = await fly(B, 'Bo', 7.4); ok(/You took it from Ada/.test(t) && db[K].far.n === 'Bo', 'a longer one takes it'); t = await card(A); ok(/Bo, 7\.4/.test(t), 'and everybody sees that');
    race = () => { db[K] = Object.assign({}, db[K], { rev: db[K].rev + 1, far: { n: 'Cy', mi: 9, id: 'cy' } }); }; t = await fly(A, 'Ada', 8); ok(/Cy/.test(t) && db[K].far.mi === 9, 'two landing at once: the farther one stays');
    down = true; t = await fly(A, 'Ada', 12); ok(/board does not answer/.test(t) && db[K].far.mi === 9 && await A.evaluate(() => StickFar.mine()) === 12, 'no connection: your best is kept'); down = false; t = await card(A); ok(/Ada, 12\.0 miles \(you\)/.test(t) && db[K].far.mi === 12, 'and sent the next time');
    delete db[K]; t = await card(B); ok(/Bo, 7\.4|Cy, 9/.test(t), 'a wiped board gets back what a device remembers'); await card(A); ok(db[K].far.mi === 12, 'the farthest one wins again');
    db[K].far = { n: '<img src=x onerror=boom()>', mi: 1e9, id: {} }; t = await card(B); ok(!/img/.test(t), 'a nonsense record is ignored'); ok(!JSON.stringify(db).match(/@|email/), 'only a name and a number are shared: ' + Object.keys(db[K].far)); })();
  const all = await Promise.allSettled([parts, flights, rules, shared, ...hands]); for (const a of all) if (a.status === 'rejected') ok(false, String(a.reason).split('\n')[0]);
  await b.close(); ok(!errs.length, 'no page errors ' + [...new Set(errs)].slice(0, 3)); process.exit(bad ? 1 : 0);
})();
