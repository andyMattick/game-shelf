// NODE_PATH=$(npm root -g) node regress-watch-locked.js <jesse-james | last-stand | silent-deep>
// The games whose secrets are locked on a player's own device. Ann hosts a room on this browser's own storage and plays with bots; a second tab
// watches. Checks: the watcher sees the public side only, taps change nothing, the game goes on, no error, no result reported.
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8734', SHOTS = process.env.SHOTS, RUN = +(process.env.MS || 25000);
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; }, sleep = ms => new Promise(r => setTimeout(r, ms));
const G = {
  'jesse-james': { before: () => { window.JJ_TEST_SPEED = .1; const b = document.querySelector('#lenPick [data-l=short]'); if (b) b.click(); },
    lobby: () => { const j = [...document.querySelectorAll('#lobby button')].filter(b => /bot/i.test(b.textContent) && !b.disabled); if (j[0]) j[0].click(); },
    play: () => { const S = __jj.S, g = S.game; if (!g || g.phase !== 'play' || __jj.R.busy() || S.acting) return; const pl = g.players.find(q => q.pieces.includes(g.turn)); if (pl.bot) return; const F = __jj.full(); __jj.commit(g.turn, (g.mode === 'gang' ? JJG : JJ).botAction(g.turn === 0 ? F : g, g.turn)); },
    at: () => { const g = window.__jj.S.game; return g && { n: g.fx.seq, over: g.phase === 'over' }; },
    leak: () => { const g = __jj.S.game; return !!(g.secret || g.lsec || __jj.full() || __jj.view() !== 'l' || (__jj.R && __jj.R._debug.disp()[0] != null && g.phase !== 'over' && !g.seen && false)); } },
  'silent-deep': { side: '#joinSide [data-s=sub]', before: () => { window.SD_TEST_SPEED = .1; }, lobby: () => { if (document.querySelectorAll('#lobbySeats .seat').length < 3) document.getElementById('addBotAlien').click(); },
    play: () => { const c = document.querySelector('.cards button'); if (c) c.click(); if (__sdTest.canPlan()) __sdTest.playBot(); },
    at: () => { const v = window.__sd && __sd.view; return v && { n: v.turn, over: v.phase === 'over' }; }, leak: () => { const v = __sd.view; return v.side !== 'alien' || !!v.me && !!v.me.card || !!v.subs && v.phase !== 'over'; } },
  'last-stand': { before: () => {}, lobby: () => {}, play: () => { const L = __ls, S = L.S, g = S.game; if (!g || S.playing || S.acting || !g.wait || !g.wait.who.includes(0)) return; const r = L.B.decide(g, 0, null); if (r) L.commit(0, r.a, r.pend); },
    at: () => { const g = window.__ls.S.game; return g && { n: g.fxn || 0, over: g.phase !== 'play' }; }, leak: () => Object.keys(__ls.S.vaults || {}).length > 0 }
};
(async () => {
  const name = process.argv[2], c = G[name], b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 1100, height: 720 } }), errs = [], aerr = [];
  await ctx.route(u => !u.href.startsWith(BASE), r => r.abort());
  const url = BASE + '/' + name + '/index.html', A = await ctx.newPage(); A.on('pageerror', e => aerr.push(e.message.slice(0, 200)));
  await A.goto(url); await A.evaluate(c.before); await A.evaluate(() => { const t = document.querySelector('[data-mode=online],[data-tab=online]') || [...document.querySelectorAll('#title button')].find(q => /online/i.test(q.textContent)); t.click(); const n = document.getElementById('myName'); if (n) { n.value = 'Ann'; n.dispatchEvent(new Event('change')); n.dispatchEvent(new Event('input')); } });
  if (c.side) await A.click(c.side);
  await A.click('#createRoom'); await A.waitForFunction(() => /^[A-Z0-9]{5}$/.test(document.getElementById('lobbyCode').textContent), null, { timeout: 10000 }); const code = await A.textContent('#lobbyCode');
  await A.evaluate(c.lobby); await sleep(400); await A.evaluate(c.lobby); await sleep(400);
  const W = await ctx.newPage(); if (process.env.PHONE) await W.setViewportSize({ width: 390, height: 760 }); W.on('pageerror', e => errs.push(e.message.slice(0, 120) + ' @' + (String(e.stack).match(/[\w.]+js[^)]*:\d+:\d+/g) || []).slice(0, 3).join(' < '))); W.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load/.test(m.text())) errs.push('log ' + m.text().slice(0, 300)); });
  await W.goto(url + '?room=' + code + '&watch=1'); await W.evaluate(() => { window.__res = 0; window.addEventListener('arcade:result', () => window.__res++); }); await sleep(1500);
  ok(await W.evaluate(() => /not started yet/.test((document.getElementById('watchWait') || {}).textContent || '')), `${name}: the link opens straight into watching, and says it has not started`);
  await A.bringToFront(); if (SHOTS) await A.screenshot({ path: `${SHOTS}/${name}-lobby.png` }); await A.click('#startOnline'); await A.waitForFunction(c.at, null, { timeout: 25000 });
  await W.bringToFront(); let seen = await W.waitForFunction(c.at, null, { timeout: 25000 }).then(() => 1, () => 0); ok(seen, `${name}: the game shows when it starts (${await W.textContent('#watchBar .t')})`);
  let leak = false, first = await W.evaluate(c.at), last = first, t0 = Date.now();
  const doc = () => A.evaluate(k => { const d = JSON.parse(localStorage.getItem(Object.keys(localStorage).find(x => x.endsWith('-room-' + k)))); return d; }, code);
  while (Date.now() - t0 < RUN) {
    await A.bringToFront(); for (let i = 0; i < 4; i++) { await A.evaluate(c.play); await sleep(350); }
    await W.bringToFront(); await sleep(1300); last = await W.evaluate(c.at); if (!last.over && await W.evaluate(c.leak)) leak = true; if (last.over) break;
  }
  if (SHOTS) await W.screenshot({ path: `${SHOTS}/${name}-play.png` });
  ok(last && last.n > first.n, `${name}: the watcher sees the game move along (${JSON.stringify(first)} to ${JSON.stringify(last)})`); ok(!leak, `${name}: no secret on the watcher's screen`);
  await W.evaluate(() => { for (const x of document.querySelectorAll('#game button')) if (!/menu|leave|quit|pause|title/i.test(x.id + x.textContent)) x.click(); });
  for (let i = 0; i < 12; i++) await W.mouse.click(160 + 65 * i, 200 + (i * 97) % 420); await sleep(900);
  const d = await doc(); ok(!/"writer":"undefined/.test(JSON.stringify(d)) && !d.paused && (d.watch || []).length === 1 && !String(d.writer).startsWith(d.watch[0].cid), `${name}: a watcher's taps write nothing to the room (last writer ${d.writer}; watching: ${(d.watch || []).map(x => x.name)})`);
  ok(await W.evaluate(() => window.__res) === 0, `${name}: a watcher reports no result`); ok(!errs.length, `${name}: no errors for the watcher (${errs.length}: ${[...new Set(errs)].slice(0, 4).join(' | ')})`); ok(!aerr.length, `${name}: none for the player (${[...new Set(aerr)].slice(0, 3).join(' | ')})`);
  await b.close(); console.log(fails ? 'FAIL: ' + fails : 'ok: watch locked'); process.exit(fails ? 1 : 0);
})();
