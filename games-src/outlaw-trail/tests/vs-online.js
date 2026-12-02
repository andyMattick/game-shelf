// 1-v-1 online in two tabs of one browser (the "this browser only" room storage, as on a machine with no Supabase):
// tab A rides the gang, tab B plays the Marshal, each driven by its bot through the same code paths as the screens.
// Checks: lobby (create, join by code, start); a whole match to the end; pause on one screen shows on both and blocks
// the other side; leave for now and rejoin from Continue; no page errors; the Marshal's screen re-ran every scene to
// the same result; every seal checked out; the room document never held an unscouted placement or the gang's hidden
// position. Screenshots: tests/shots/vs-*.jpg (desktop; run with "phone" for the phone set).
//   NODE_PATH=$(npm root -g) node tests/vs-online.js [phone]
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/outlaw-trail/index.html';
const SHOTS = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const PHONE = process.argv[2] === 'phone';
const SHORT = PHONE || process.argv[2] === 'short';

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext(PHONE ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
  const errors = [];
  const A = await ctx.newPage(), B = await ctx.newPage();
  for (const [n, p] of [['A', A], ['B', B]]) { p.on('pageerror', e => errors.push(n + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/fonts|Failed to load resource|net::/.test(m.text())) errors.push(n + ' console: ' + m.text()); }); }
  const kind = PHONE ? 'phone' : 'desktop';
  const shot = async (p, name) => { await p.bringToFront(); await sleep(350); await p.screenshot({ path: path.join(SHOTS, `vs-${kind}-${name}.jpg`), type: 'jpeg', quality: 80 }); };
  const tap = async (p, sel) => { if (PHONE) await p.tap(sel); else await p.click(sel); };
  await A.goto(URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('ot:tour', '"done"'); }); await A.reload(); await sleep(400);
  await B.goto(URL); await sleep(400);
  // ---- lobby ----
  await A.bringToFront(); await tap(A, '#modeVs'); await A.fill('#vsName', 'Andy'); await tap(A, '[data-role="gang"]'); await tap(A, '#vsCreate'); await sleep(900);
  const code = (await A.textContent('.lobby .code')).trim();
  ok(/^[A-Z0-9]{5}$/.test(code), 'A creates a room: ' + code);
  await shot(A, 'lobby');
  await B.bringToFront(); await tap(B, '#modeVs'); await B.fill('#vsName', 'Caleb'); await tap(B, '[data-role="marshal"]'); await B.fill('#joinCode', code); await tap(B, '#joinRoom'); await sleep(900);
  ok(/Caleb/.test(await B.textContent('#vsLobby')), 'B joins by the code as the Marshal');
  await A.bringToFront(); await A.evaluate(() => window.__vs.refresh()); await sleep(500);
  await tap(A, '#vsStart'); await sleep(900);
  await B.bringToFront(); await B.evaluate(() => window.__vs.refresh()); await sleep(700);
  ok(await A.evaluate(() => window.__vs.role()) === 'gang' && await B.evaluate(() => window.__vs.role()) === 'marshal', 'the match starts: A is the gang, B the Marshal');
  const docOf = p => p.evaluate(() => { const k = Object.keys(localStorage).find(k => /^ot-room-/.test(k)); return localStorage.getItem(k); });
  // ---- the match ----
  const shotsTaken = new Set();
  let it = 0, phase = '', paused = false, rejoined = false, peekBad = [], peekN = 0;
  const T0 = Date.now(), LIMIT = SHORT ? 150e3 : 900e3;
  while (Date.now() - T0 < LIMIT) {
    it++;
    await A.bringToFront(); await A.evaluate(() => window.__vs.refresh());
    phase = await A.evaluate(() => window.__vs.gangBot(80));
    if (phase === 'over') break;
    await B.bringToFront(); await B.evaluate(() => window.__vs.refresh()); await sleep(60);
    const g = await B.evaluate(() => { const g = window.__vs.game(); return g && g.pub ? { stage: g.pub.round && g.pub.round.stage, sealed: !!(g.mar.round && g.pub.round && g.mar.round.n === g.pub.round.n), scene: g.pub.scene && g.pub.scene.mode, alarm: g.live && g.live.alarm, jobs: g.pub.jobsDone, news: !!g.pub.news, gangVis: g.live ? g.live.units.filter(u => u.side === 'gang').length : 0 } : null; });
    // screenshots of the Marshal's screens as they come up
    if (g && g.stage === 'placing' && !g.sealed && !shotsTaken.has('place') && g.jobs >= 1) { shotsTaken.add('place'); await B.evaluate(() => { document.querySelector('#mAuto') && document.querySelector('#mAuto').click(); }); await sleep(200); await shot(B, 'place'); await shot(A, 'gang-waiting'); }
    if (g && !g.scene && g.jobs >= 1 && g.news && !shotsTaken.has('map')) { shotsTaken.add('map'); await shot(B, 'map-news'); await B.evaluate(() => { const b = document.querySelector('#mNewsOk'); if (b) b.click(); }); await sleep(200); await shot(B, 'map'); await B.evaluate(() => document.querySelector('#view').scrollTo(0, 99999)); await shot(B, 'hire-hand'); }
    if (g && g.scene === 'heist' && !g.alarm && g.jobs >= 1 && !shotsTaken.has('heist')) { for (let k = 0; k < 6; k++) { await A.bringToFront(); await A.evaluate(() => window.__vs.gangBot(20)); } await B.bringToFront(); await B.evaluate(() => window.__vs.refresh()); await sleep(700); shotsTaken.add('heist'); await shot(B, 'heist-live'); await shot(A, 'gang-heist'); }
    if (g && g.scene === 'heist' && g.alarm && !shotsTaken.has('alarm')) { shotsTaken.add('alarm'); await B.evaluate(() => { const w = document.querySelector('[data-m="wave"]'); if (w && !w.disabled) w.click(); }); await sleep(300); await shot(B, 'heist-orders'); await B.evaluate(() => { window.__vs.U.armed = null; }); }
    if (g && g.scene === 'chase' && g.gangVis && !shotsTaken.has('chase') && g.jobs >= 1) { shotsTaken.add('chase'); await B.evaluate(() => { const w = document.querySelector('[data-m="road"]'); if (w && !w.disabled) w.click(); }); await sleep(300); await shot(B, 'getaway-orders'); await B.evaluate(() => { window.__vs.U.armed = null; }); }
    await B.evaluate(() => window.__vs.marshalBot());
    // the pause, leave and rejoin check, once, between jobs
    if (!paused && g && g.jobs >= 2 && !g.scene) {
      paused = true;
      await A.bringToFront(); await A.evaluate(() => window.__vs.U.room.edit(d => { d.paused = { by: 'Andy', cid: window.__vs.U.room.me, at: Date.now() }; }));
      await sleep(300); await A.evaluate(() => window.__vs.refresh()); await sleep(300);
      ok(await A.isVisible('#gsPause'), 'pause: the gang\'s screen shows the pause sheet');
      await B.bringToFront(); await B.evaluate(() => window.__vs.refresh()); await sleep(600);
      ok(await B.isVisible('#gsPause') && /Andy/.test(await B.textContent('#gsPause')), 'pause: the Marshal\'s screen shows "Paused by Andy"');
      ok(await B.evaluate(() => window.__vs.marshalBot()) === null, 'pause: the Marshal can\'t act while paused');
      await A.bringToFront(); const ph0 = await A.evaluate(() => JSON.stringify([window.__ot.S.st.phase, window.__ot.S.st.jumps])); ok(await A.evaluate(() => window.__vs.gangBot(40)) !== 'go' && await A.evaluate(() => JSON.stringify([window.__ot.S.st.phase, window.__ot.S.st.jumps])) === ph0, 'pause: nor can the gang');
      await shot(B, 'paused');
      await B.bringToFront(); await tap(B, '#gsQuit'); await sleep(500);
      ok(await B.isVisible('#title') && await B.isVisible('#gsContinue'), 'leave for now: B is on the title with a Continue card');
      await B.reload(); await sleep(700);
      const rows = await B.$$('#gsContinue .gs-row'); let btn = null; for (const r of rows) if (/1-v-1/.test(await r.textContent())) btn = await r.$('.btn.go');
      ok(!!btn, 'after a reload the room is on the Continue card');
      if (btn) { await btn.click(); await sleep(1200); await B.evaluate(() => window.__vs.refresh()); await sleep(500); }
      rejoined = await B.evaluate(() => window.__vs.role()) === 'marshal';
      ok(rejoined, 'rejoin: B is back in as the Marshal');
      ok(await B.isVisible('#gsPause'), 'rejoin: still paused');
      await tap(B, '#gsResume'); await sleep(500);
      await A.bringToFront(); await A.evaluate(() => window.__vs.refresh()); await sleep(500);
      ok(!(await A.isVisible('#gsPause')), 'resume: the sheet closes on the gang\'s screen and play goes on');
    }
    // no-peek on the room document, now and then
    if (it % 9 === 0) {
      peekN++;
      const doc = await docOf(A);
      const sec = await B.evaluate(() => { const g = window.__vs.game(), R = g.pub.round, L = window.__vs.U.side.local, mine = R && L.rounds[R.n]; return mine && mine.texts && !(g.mar.round && g.mar.round.open) ? mine.texts.map(t => JSON.parse(t).salt) : []; });
      const opened = await A.evaluate(() => { const g = window.__vs.game(), R = g && g.pub.round, L = window.__vs.U.side.local; return R ? Object.keys((L.opened || {})[R.n] || {}).map(Number) : []; });
      sec.forEach((s, i) => { if (!opened.includes(i) && doc.includes(s)) peekBad.push('placement ' + i); });
      const pos = await A.evaluate(() => { const st = window.__ot.S.st, s = st.vs.sights; return s.length && s[s.length - 1].node === st.at ? null : st.at; });
      if (pos != null && new RegExp('"node":' + pos + '[,}]').test(doc)) peekBad.push('position ' + pos);
    }
  }
  const end = await A.evaluate(() => { const st = window.__ot.S.st; return { phase: st.phase, result: st.result, jobs: st.jobsDone, fair: window.__vs.U.side.local.fair }; });
  if (!SHORT) ok(end.phase === 'over', `the match plays to the end in ${it} turns (${end.result && end.result.why}, ${end.jobs} jobs)`);
  else ok(end.jobs >= 1, `short run: ${end.jobs} jobs done`);
  ok(!end.fair.length, 'the gang\'s screen checked every seal the Marshal opened' + (end.fair.length ? ': ' + end.fair.join('; ') : ''));
  await B.bringToFront(); for (let k = 0; k < 4; k++) { await B.evaluate(() => window.__vs.refresh()); await sleep(400); }
  const ver = await B.evaluate(() => Object.values(window.__vs.U.side.local.verified));
  ok(ver.length >= Math.min(end.jobs, 2) && ver.every(v => v.ok), `the Marshal's screen re-ran ${ver.length} heists and getaways from their start and orders: all matched`);
  ok(!peekBad.length, `the room document never held an unscouted placement or the gang's hidden position (${peekN} checks)${peekBad.length ? ': ' + peekBad.slice(0, 4).join(', ') : ''}`);
  if (!SHORT) { await shot(B, 'over'); await shot(A, 'gang-over'); }
  ok(!errors.length, 'no page errors ' + JSON.stringify(errors.slice(0, 4)));
  await browser.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
