// NODE_PATH=$(npm root -g) node regress-watch-outlaw.js   Outlaw Trail: two bots play a 1-v-1 while a third tab watches, on this browser's own storage. SECS=how long (45); it need not reach the border.
const { chromium } = require('playwright'); const BASE = process.env.BASE || 'http://localhost:8734', SHOTS = process.env.SHOTS, url = BASE + '/outlaw-trail/index.html';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; }, sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1100, height: 760 } }), errs = []; await ctx.route(u => !u.href.startsWith(BASE), r => r.abort());
  const A = await ctx.newPage(), B = await ctx.newPage(), W = await ctx.newPage(); if (process.env.PHONE) await W.setViewportSize({ width: 390, height: 760 });
  for (const [n, p] of [['gang', A], ['marshal', B], ['watcher', W]]) p.on('pageerror', e => errs.push(n + ': ' + e.message.slice(0, 200)));
  await A.goto(url); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('ot:tour', '"done"'); }); await A.reload(); await B.goto(url); await W.goto(url); await sleep(400);
  await A.click('#modeVs'); await A.fill('#vsName', 'Ann'); await A.click('[data-role="gang"]'); await A.click('#vsCreate'); await sleep(700); const code = (await A.textContent('.lobby .code')).trim();
  await B.click('#modeVs'); await B.fill('#vsName', 'Ben'); await B.click('[data-role="marshal"]'); await B.fill('#joinCode', code); await B.click('#joinRoom'); await sleep(600);
  await W.click('#modeVs'); await W.fill('#vsName', 'Wes'); if (SHOTS) await W.screenshot({ path: SHOTS + '/outlaw-title.png' });
  ok(await W.evaluate(() => { const r = document.querySelector('#watchRoom').getBoundingClientRect(); return r.width > 40 && r.right <= innerWidth; }), 'outlaw: the Watch button shows');
  await W.fill('#joinCode', code); await W.click('#watchRoom'); await sleep(900);
  ok(await W.evaluate(() => /not started yet/.test((document.getElementById('watchWait') || {}).textContent || '')), 'outlaw: watching waits for the start');
  await A.evaluate(() => __vs.refresh()); await A.click('#vsStart'); await sleep(700);
  const seen = new Set(), bad = new Set(), t0 = Date.now(), SECS = +(process.env.SECS || 45); let taps = 0, over = false, wn = 0;
  while (Date.now() - t0 < SECS * 1000 && !over) {
    for (const p of [A, B]) await p.evaluate(() => { __vs.refresh(); for (const x of document.querySelectorAll('.overlay [data-close]')) x.click(); });
    over = await A.evaluate(() => __vs.gangBot(60)) === 'over'; await B.evaluate(() => __vs.marshalBot()); await sleep(80);
    const s = await W.evaluate(async () => { await __vs.refresh(); const g = __vs.game(); if (!g || !g.pub) return null; const t = document.querySelector('#run').innerText + document.querySelector('#mscene').innerText, bad = [];
      if (!g.pub.result) { if (Object.keys(g.mar.force).length || g.mar.sharp) bad.push('men in the copy'); if (/Hire men|Your hand|Push your front/.test(t)) bad.push('the Marshal\'s controls'); }
      if (document.querySelector('#mActs').children.length) bad.push('order buttons');
      const R = g.pub.round; return { bad, k: g.pub.result ? 'over' : !document.querySelector('#mscene').classList.contains('hidden') ? 'scene-' + (g.pub.scene || {}).mode : R && R.stage !== 'done' ? (g.mar.round && g.mar.round.n === R.n ? 'sealed' : 'placing') : 'map', top: Math.min(...[...document.querySelectorAll('#run,#mscene')].filter(x => x.offsetHeight).map(x => x.getBoundingClientRect().top)), wide: document.documentElement.scrollWidth > innerWidth }; });
    if (!s) continue; wn++; s.bad.forEach(x => bad.add(x)); if (s.top < 39) bad.add('the bar covers the game'); if (s.wide) bad.add('wider than the screen');
    if (!seen.has(s.k)) { seen.add(s.k); if (SHOTS) { await sleep(500); await W.screenshot({ path: `${SHOTS}/outlaw-${s.k}.png` }); } }
    if (taps++ % 5 === 2) await W.evaluate(() => { for (const x of document.querySelectorAll('#view button,#mscene button')) if (!/menu/i.test(x.getAttribute('aria-label') || '') && !/title|again/i.test(x.textContent)) x.click(); });
  }
  if (!over) await B.evaluate(() => __vs.U.room.edit(d => { d.game.live = null; d.game.pub.scene = null; d.game.pub.result = { won: false, why: 'broke', cash: 100 }; })); // bots rarely finish in time: call the match, to see its last page
  await sleep(300); await W.evaluate(() => __vs.refresh()); await sleep(500); if (SHOTS) await W.screenshot({ path: SHOTS + '/outlaw-over.png' });
  ok(await W.evaluate(() => /Broke at the border|They got away|You got them all/.test(document.querySelector('#view').innerText)), 'outlaw: the watcher sees how it ended');
  const end = await A.evaluate(() => { const k = Object.keys(localStorage).find(k => /^ot-room-/.test(k)), d = JSON.parse(localStorage.getItem(k)); return { watch: (d.watch || []).map(w => w.name), seats: d.seats.length, fair: d.game.pub.fair, marshals: Object.keys(localStorage).filter(k => /:marshal$/.test(k)).length }; });
  ok(wn > 5 && seen.has('sealed') && [...seen].some(k => /scene/.test(k)), `outlaw: the watcher sees the match (${[...seen]}${over ? '' : '; stopped after ' + SECS + ' s'})`);
  ok(end.watch.join() === 'Wes' && end.seats === 2 && !end.fair.length, 'outlaw: the room is told, and the match is untouched (' + JSON.stringify(end) + ')'); ok(end.marshals === 1, 'outlaw: watching saves no Marshal on this device');
  ok(!bad.size, 'outlaw: nothing secret, nothing to press, nothing covered (' + [...bad] + ')'); ok(!errs.length, 'outlaw: no errors (' + [...new Set(errs)].slice(0, 3).join(' | ') + ')');
  await b.close(); console.log(fails ? 'FAIL: ' + fails : 'ok: watch outlaw'); process.exit(fails ? 1 : 0);
})();
