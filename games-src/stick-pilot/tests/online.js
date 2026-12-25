// node tests/online.js [taxi|race|both] [shots folder]: three separate browsers play whole online games through a pretend room server on
// this machine (never the live one). The test pilot flies about eight times faster than life. Needs Playwright.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..'), ONLY = process.argv[2] || 'both', SHOTS = process.argv[3], rooms = {}, types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
let bad = 0, clash = 0; const ok = (c, t) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + t); }, wait = ms => new Promise(r => setTimeout(r, ms));
const rpc = { arcade_room_get: b => rooms[b.p_key] || null, arcade_room_list: () => [], arcade_room_put: b => { const d = rooms[b.p_key]; if ((d ? d.rev : 0) !== b.p_expect) { clash++; return false; } rooms[b.p_key] = b.p_doc; return true; } };
let at; const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]), m = /rpc\/(\w+)$/.exec(u);
  if (m) { let t = ''; q.on('data', c => { t += c; }); q.on('end', () => { const f = rpc[m[1]]; s.writeHead(f ? 200 : 404, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(f ? f(JSON.parse(t)) : [])); }); return; }
  fs.readFile(path.join(DIR, u.endsWith('/') ? u + 'index.html' : u), (e, b) => { if (e) { s.writeHead(404); return s.end(); } if (/config\.js$/.test(u)) b = String(b).replace(/supabaseUrl: '[^']*'/, `supabaseUrl: '${at}'`).replace(/supabaseAnonKey: '[^']*'/, "supabaseAnonKey: 'sb_test'"); s.writeHead(200, { 'Content-Type': types[path.extname(u)] || (u.endsWith('/') ? 'text/html' : 'application/octet-stream') }); s.end(b); });
});
// the plain test pilot from sim.js, made to fly the flight the game started, without holding up the page
const src = fs.readFileSync(path.join(__dirname, 'sim.js'), 'utf8'), a = src.indexOf('let ga=0'), z = src.indexOf('const q=f.over||');
const PILOT = 'const G=StickPilot,skill=1;G.manual(true);const f=G.flight;' + src.slice(a, z).replace('let ga=0,turned=0,n=0,f=G.flight,D;', 'let ga=0,turned=0,n=0,D;').replace('{alt=Math.max(ahead,D.e)+75;V=44}', '{alt=h?h.y-1.5:Math.max(ahead,D.e)+75;V=44}').replace('G.step(1/120);n++}', 'if(!f.over)G.step(1/120);n++;if(n%60===0)await new Promise(r=>setTimeout(r,45))}') + 'if(!f.over)f.over={kind:"field"};G.manual(false);if(StickPilot.flight===f)G.finish();return f.over.kind';
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); at = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), errs = [], P = [];
  for (const [i, n] of ['Ann', 'Ben', 'Cy'].entries()) {
    const phone = i === 0, c = await b.newContext(phone ? { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1000, height: 700 } });
    await c.route('**/*', r => (r.request().url().startsWith(at) ? r.continue() : r.abort())); const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(n + ': ' + (e.stack || e.message).split('\n').slice(0, 3).join(' '))); await p.goto(at);
    await p.evaluate(() => localStorage.setItem('sp:license', JSON.stringify(3))); p.n = n; P.push(p);
  }
  const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + n + '.png' }); }, phase = c => rooms['sp-room-' + c].game, all = f => Promise.all(P.map(f));
  const text = p => p.evaluate(() => document.getElementById('panel').innerText);
  const until = async (f, t, ms = 60000) => { const e = Date.now() + ms; while (Date.now() < e) { if (await f()) return true; await wait(150); } ok(false, 'timed out: ' + t); for (const p of P) console.log(p.n, await p.evaluate(() => StickOnline.shown + ' ' + document.getElementById('panel').innerText.slice(0, 200))); throw 0; };
  const gather = async (mode, days) => {
    const p = P[0]; await p.click('#net'); await p.fill('#netName', 'Ann'); if (mode === 'race') await p.click('#netMode [data-v=race]'); await p.click(`#netDays [data-v="${days}"]`); await shot(p, mode + '-0-start'); await p.click('#createRoom'); await p.waitForSelector('#lobby h2');
    const code = (await p.textContent('#lobby h2')).split(' ')[1]; for (const q of P.slice(1)) { await q.goto(at + '?x=1'); await q.click('#net'); await q.fill('#netName', q.n); await q.fill('#joinCode', code.toLowerCase()); await q.click('#joinRoom'); await q.waitForSelector('#lobby h2'); }
    await p.waitForFunction(() => /3 pilots/.test(document.getElementById('lobby').innerText)); await shot(p, mode + '-1-lobby'); await p.click('#lgo'); await until(() => phase(code), 'the start'); return code;
  };
  const fly = async () => { await all(p => p.waitForFunction(() => StickPilot.flight && StickPilot.flight.job)); return all(p => p.evaluate(s => new Function('return (async()=>{' + s + '})()')(), PILOT)); };
  try {
    let code;
    // ---- a taxi game ----
    if (ONLY !== 'race') {
    code = await gather('taxi', 4); let seenRival = 0, shared = 0;
    for (let day = 1; day <= 4; day++) {
      const g = phase(code); ok(g.day === day && g.kind === (day === 3 ? 'race' : 'taxi'), `day ${day} is a ${g.kind} day`);
      if (g.kind === 'taxi') {
        await all(p => p.waitForSelector('[data-j]')); const sets = await all(p => p.evaluate(() => StickPilot.state.at + ':' + StickKit.S.jobs.map(j => j.who + j.to).join())); ok(new Set(sets).size === 1, 'everybody sees the same fares at the same field');
        if (day === 1) { await shot(P[0], 'taxi-2-hangar'); await P[1].click('[data-tab=shop]'); await P[1].waitForSelector('[data-fix]'); await wait(1200); ok(await P[1].$('[data-fix]'), 'your open tab stays open while the others choose'); await P[1].click('[data-tab=jobs]'); }
        const can = await P[0].$$eval('[data-j]:not([disabled])', l => l.map(e => +e.dataset.j)), pick = day === 1 ? [can[0], can[0], can[1]] : [can[1], can[0], can[day === 2 ? 1 : 0]];
        await P[0].evaluate(() => document.getElementById('fuel').disabled || document.getElementById('fuel').click()); await P[0].click(`[data-j="${pick[0]}"]`); await P[0].waitForSelector('#nstat');
        if (day === 1) { await P[0].waitForSelector('#nback'); await P[0].click('#nback'); await P[0].waitForSelector('[data-j]'); await P[0].click(`[data-j="${pick[0]}"]`); ok(true, 'you can change your mind before everybody is ready'); await shot(P[0], 'taxi-3-ready'); }
        for (const i of [1, 2]) { await P[i].evaluate(() => { const f = document.getElementById('fuel'); if (!f.disabled) f.click(); }); await P[i].click(`[data-j="${pick[i]}"]`); }
        if (pick[0] === pick[1] || pick[0] === pick[2]) shared++;
      } else { await all(p => p.waitForSelector('#b1')); await shot(P[0], 'taxi-5-racecard'); await all(p => p.click('#b1')); }
      await until(() => phase(code).phase === 'fly', 'take off'); const flying = fly();
      if (day === 1) { await wait(2500); await P[1].evaluate(() => 1); }
      const poll = setInterval(async () => { for (const p of P) try { if (await p.evaluate(() => [...StickOnline.tracks.values()].some(r => r.s && r.s.length))) seenRival++; } catch (e) { /* page busy */ } }, 700);
      console.log('  day ' + day + ':', (await flying).join(', ')); clearInterval(poll);
      await wait(700); if (day === 1) await shot(P[0], 'taxi-4-bill'); await all(async p => { if (await p.$('#b1') && !/Next|Final/.test(await p.textContent('#b1'))) await p.click('#b1'); });
      await until(() => phase(code).phase === 'results', 'results'); await all(p => p.waitForSelector('#nwait', { state: 'attached' })); const G = phase(code);
      ok((await all(async p => { const t = await text(p); return G.players.every(q => t.includes(q.name)); })).every(Boolean), 'everybody sees everybody\'s day'); if (day < 4) await shot(P[0], 'taxi-6-results' + day);
      const cash = await all(p => p.evaluate(() => Math.round(StickPilot.state.cash + StickKit.P().c / 2))), told = P.map(p => Math.round(G.players.find(q => q.name === p.n).worth)); ok(cash.every((c, i) => Math.abs(c - told[i]) < 3), 'the table matches each company: ' + told.join(', ') + (cash.join() === told.join() ? '' : ' / ' + cash.join(', ')));
      if (day === 2) { await P[1].reload(); await P[1].waitForSelector('#cont button'); await P[1].click('#cont button.go, #cont button'); await P[1].waitForSelector('#nwait', { state: 'attached' }); ok(true, 'a reload comes back through Continue'); ok(await P[1].evaluate(() => Math.round(StickPilot.state.cash + StickKit.P().c / 2)) === cash[1], 'with the same company'); }
      await all(p => p.click('#b1')); if (day < 4) await until(() => phase(code).day === day + 1, 'next day');
    }
    ok(seenRival > 0, 'the other planes were seen in the sky, ' + seenRival + ' looks'); ok(shared > 0, 'two pilots took the same customer at least once');
    await until(() => phase(code).phase === 'over', 'the end'); await all(p => p.waitForFunction(() => StickOnline.shown === 'over')); await shot(P[0], 'taxi-7-over'); ok((await text(P[0])).includes('win'), 'somebody wins');
    ok(await P[0].evaluate(() => { StickOnline.leave(); return !document.getElementById('b1').hidden && /company|Start|test/.test(document.getElementById('b1').textContent); }), 'leaving goes back to the title'); await P[1].evaluate(() => StickOnline.leave()); await P[2].evaluate(() => StickOnline.leave());
    }
    // ---- an air race, watched at real speed for a few seconds, then somebody goes away ----
    if (ONLY !== 'taxi') {
    code = await gather('race', 3); await all(p => p.waitForSelector('#b1')); await shot(P[1], 'race-2-card'); await all(p => p.click('#b1')); await all(p => p.waitForFunction(() => StickPilot.flight && StickPilot.flight.race));
    await wait(1500); await shot(P[0], 'race-3-count'); await all(p => p.evaluate(() => { StickPilot.keys.more = 1; })); await wait(8500); await all(p => p.evaluate(() => { StickPilot.keys.up = 1; })); await wait(1200); await all(p => p.evaluate(() => { StickPilot.keys.up = 0; })); await wait(2500); await shot(P[0], 'race-4-sky'); await shot(P[1], 'race-5-sky');
    const near = await P[1].evaluate(() => [...StickOnline.tracks.values()].map(r => Math.round(Math.abs(r.px - StickPilot.flight.x)))); ok(near.length === 2 && near.every(d => d < 400), 'both rivals are drawn near where they are: ' + near.join(', ') + ' m off');
    // Ann flies a loop at a safe height. The others see her go round, close to where she really is, though they only hear from her about once a second
    await all(p => p.evaluate(() => { const f = StickPilot.flight; if (f.over) f.over = null; Object.assign(f, { t: 40, hold: 0, ev: [], onG: false, flown: true, x: 9000, vf: 60 * f.dir * f.dir, vy: 0, th: 0, om: 0, rot: 0, y: StickKit.high(9000, -1500, 1500) + 220, thr: 1, rpm: 1 }); StickPilot.keys.up = 0; }));
    await wait(2500); await P[0].evaluate(() => { StickPilot.keys.up = 1; }); const off = [];
    for (let i = 0; i < 14; i++) { await wait(300); const me = await P[0].evaluate(() => { const f = StickPilot.flight; return { t: f.t, y: f.y, x: f.x, loops: f.loops, th: f.th }; }), r = await P[1].evaluate(() => { const r = [...StickOnline.tracks.values()].find(r => r.p.name === 'Ann'); return { t: StickPilot.flight.t, x: r.px, y: r.py }; }); off.push([Math.round(r.y - me.y), Math.round(me.th * 10) / 10, Math.round((r.t - me.t) * 10) / 10]); if (i === 6) await shot(P[1], 'race-6-loop'); }
    await P[0].evaluate(() => { StickPilot.keys.up = 0; }); const mid = off.map(o => Math.abs(o[0])).sort((a, b) => a - b)[7]; console.log('  height off, her pitch, clock off:', off.join(' | ')); ok(mid < 40, 'a loop is drawn as a loop: usually within ' + mid + ' m of the real height');
    }
    ok(errs.length === 0, 'no page errors ' + errs.slice(0, 3).join(' | ')); console.log('  room writes that lost a race and were retried: ' + clash);
  } catch (e) { bad++; console.log('STOPPED', e && e.message, errs.slice(0, 4)); }
  await b.close(); srv.close(); console.log(bad ? bad + ' problems' : 'all good'); process.exit(bad ? 1 : 0);
})();
