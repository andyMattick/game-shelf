// NODE_PATH=$(npm root -g) node regress-watch-onion.js   State of the Onion: a watcher in a five-person room on this browser's own storage.
const { chromium } = require('playwright'); const BASE = process.env.BASE || 'http://localhost:8734', SHOTS = process.env.SHOTS, url = BASE + '/state-of-the-onion/index.html';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; }, sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: process.env.PHONE ? 390 : 1100, height: 760 } }), errs = []; await ctx.route(u => !u.href.startsWith(BASE), r => r.abort());
  const A = await ctx.newPage(); await A.goto(url);
  await A.evaluate(() => {
    const O = ONION, B = ONION_BOTS; window.KEY = GAME_CONFIG.prefix + '-room-WATCH'; window.get = () => JSON.parse(localStorage.getItem(KEY)); window.put = d => { d.rev++; d.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(d)); };
    const seats = ['Ann', 'Ben', 'Cat', 'Dan', 'Eve'].map(n => ({ cid: 'id-' + n, name: n, bot: false }));
    window.begin = () => { const d = get(); d.status = 'play'; d.game = O.newGame({ seed: 7, roomCode: 'WATCH', players: seats.map(s => ({ id: s.cid, name: s.name, isBot: false })), chair: 'id-Ann', at: 1 }); d.game.gid = 7; put(d); };
    window.step = n => { let r; const t = Date.now(); do r = step1(n); while (n > 50 && !r.over && r.k && Date.now() - t < 8000); return r; }; window.step1 = n => { const d = get(); let k = 0; for (; k < n && !O.isOver(d.game); k++) { let g = null; const w = O.waiting(d.game); for (const id of w) { const a = B.botAction(d.game, id); if (a) try { g = O.apply(d.game, id, Object.assign(a, { at: 1 })); break; } catch (e) { /* next */ } }
      if (!g) for (const t of ['toCardplay', 'consolidate', 'finalize', 'proceed']) { try { g = O.apply(d.game, d.game.chair, { t, at: 1 }); if (g) break; } catch (e) { /* not now */ } }
      if (!g) break; d.game = g; } put(d); return { k, over: O.isOver(d.game), s: O.stageOf(d.game), r: d.game.round }; };
    localStorage.setItem(KEY, JSON.stringify({ code: 'WATCH', rev: 1, host: 'id-Ann', at: Date.now(), status: 'lobby', opts: {}, game: null, seats }));
  });
  const W = await ctx.newPage(); W.on('pageerror', e => errs.push(e.message.slice(0, 200) + ' @' + (String(e.stack).match(/[\w.]+js[^)]*:\d+:\d+/g) || []).slice(0, 3).join(' < '))); await W.goto(url); await sleep(500);
  for (let i = 0; i < 3; i++) await W.evaluate(() => { const b = [...document.querySelectorAll('button')].find(q => /online|continue|enter|begin/i.test(q.textContent) && q.offsetParent && !(document.getElementById('watchRoom') || {}).offsetParent); if (b) b.click(); }).then(() => sleep(250));
  if (SHOTS) await W.screenshot({ path: SHOTS + '/onion-title.png' });
  await W.fill('#joinCode', 'WATCH'); await W.click('#watchRoom'); await sleep(1200);
  ok(await W.evaluate(() => document.querySelectorAll('#watchRoom').length === 1), 'onion: one Watch button'); ok(await W.evaluate(() => /not started yet/.test((document.getElementById('watchWait') || {}).textContent || '')), 'onion: the Watch button waits for the start'); ok(await A.evaluate(() => (get().watch || []).length === 1), 'onion: the room is told');
  await A.evaluate(() => begin()); await sleep(1700);
  const st = () => W.evaluate(() => { const g = window.__soo && __soo.game(); return g && { r: g.round, s: ONION.stageOf(g), over: ONION.isOver(g), hands: g.players.reduce((n, p) => n + (p.hand || []).length, 0), plays: ONION.stageOf(g) === 'cardplay' ? g.states.reduce((n, s) => n + Object.keys(s.plays || {}).length, 0) : 0, bar: document.querySelector('#watchBar .t').textContent }; });
  let s = await st(), leak = 0, over = false, sw = 0; ok(s && /Ann/.test(s.bar), 'onion: the game shows (' + JSON.stringify(s) + ')'); const t0 = Date.now(), seen = new Set();
  const v0 = await A.evaluate(() => JSON.stringify(get().game)); await W.evaluate(() => { for (const x of document.querySelectorAll('button')) if (x.offsetParent && !x.closest('#watchBar') && !/menu|leave|quit|pause|end/i.test(x.textContent)) x.click(); }); await sleep(600);
  ok(await A.evaluate(v => JSON.stringify(get().game) === v, v0), 'onion: nothing a watcher taps changes the game');
  while (Date.now() - t0 < 34000 && !over) {
    const r = await A.evaluate(() => step(6)); over = r.over; await sleep(1100); s = await st(); if (s && !s.over) leak += s.hands + s.plays; if (s && SHOTS && !seen.has(s.s)) await W.screenshot({ path: `${SHOTS}/onion-${s.s}.png` }); if (s) seen.add(s.s);
    if (!r.k && !over) { console.log('     bots stopped', JSON.stringify(r)); break; } if (sw++ < 3) { await W.evaluate(() => document.querySelector('#watchBar [data-w=next]').click()); await sleep(200); }
  }
  if (!over) { const r = await A.evaluate(() => step(200)); over = r.over; if (!over) console.log('     ', JSON.stringify(r)); await sleep(1500); }
  ok(over && (await st()).over, `onion: the watcher sees it through to the end (${[...seen]}; ${JSON.stringify(await st())})`); ok(leak === 0, 'onion: no hand or face-down card reaches a watcher'); ok(!errs.length, `onion: no errors (${errs.length}: ${[...new Set(errs)].slice(0, 3).join(' | ')})`);
  await b.close(); console.log(fails ? 'FAIL: ' + fails : 'ok: watch onion'); process.exit(fails ? 1 : 0);
})();
