// NODE_PATH=$(npm root -g) node regress-watch.js <game ...>   (BASE=http://localhost:PORT, SHOTS=dir)
// A room on this browser's own storage (never the live service): two seated people played by bots, and a third tab that watches.
// Checks: watching starts before or during a game, the room is never changed by a watcher (only their name is added), no secret reaches
// the watcher's game, both players can be looked at, the game plays on to its end with no error, no result is reported, and the players are told.
const { chromium } = require('playwright'), fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8734', SHOTS = process.env.SHOTS, MAXMS = +(process.env.MS || 40000);
const G = { // T: test handle, E: engine, who(st): seats that must act, secrets(g, w): anything here means a leak
  'last-fleet': { p: 'lf', T: '__lf', E: 'LF', who: '[LF.actor(g)]', bot: 'LFBots.botAction(g,s)', opt: '{len:"short"}', leak: 'g.players.some(p=>p.persona||p.known.length)||g.deck.some(x=>x)||g.stations.some(s=>s.cargo!=null)' },
  'breach-line': { p: 'bl', T: '__bl', E: 'BL', who: '[BL.actor(g)]', bot: 'BLBots.botAction(g,s)', def: 1, leak: 'g.hive.hand.concat(g.deck).some(x=>x!==-1)||Object.values(g.hands).some(h=>h.some(x=>x!==-1))' },
  'end-of-track': { p: 'et', T: '__et', E: 'ET', who: '[ET.actor(g)]', bot: 'ETBots.botAction(g,s)', leak: 'g.land.some(l=>l.length)||g.players.some(p=>p.persona||p.plan)' },
  'spirit-76': { p: 'sv', T: '__sv', E: 'SV', who: '[g.turn]', bot: 'SV.botAction(g,s)', new: 'SV.newGame({battle:0,players})', leak: 'g.seed||g.players.some(p=>p.persona)' },
  'rebels-redcoats': { p: 'rc', T: '__rc', E: 'RC', who: '[g.turn]', bot: 'RC.botAction(g,s)', leak: 'g.seed||g.deck.length||g.players.some(p=>p.persona)' },
  'sky-aces': { p: 'sa', T: '__sa', E: 'SA', who: '[g.step==="fight"&&g.fight?g.fight.waiting:g.turn]', bot: 'SA.botAction(g,s)', leak: 'g.planes.some(p=>(p.hand||[]).some(c=>c!=="?"))||g.targets.some(t=>!t.seen&&!t.dead&&t.x>=0)' },
  'rust-runners': { p: 'rr', T: '__rr', E: 'RR', who: 'RR.waitingFor(g)', bot: 'RR.botOrders(g,s)', leak: 'Object.keys(g.hands||{}).length||Object.values(g.orders||{}).some(x=>x&&!x.hidden)' },
  'midnight-manor': { p: 'mm', T: '__mm', E: 'MM', who: '[g.pending&&g.pending.pid!=null?g.pending.pid:g.turn]', bot: 'MM.botAction(g,s)', leak: 'g.players.some(p=>p.hand.concat(p.clues).some(c=>c!=="?"))' },
  'iron-veil': { p: 'iv', T: '__iv', E: 'IV', who: '(g.phase==="setup"?g.players.filter(p=>!g.ready[p.id]).map(p=>p.id):[g.turn])', bot: 'IV.botAction(g,s)', leak: 'g.pieces.some(p=>p.alive&&p.r!==-1&&!(IV.memoryLeft(g,p)>0))' },
  'legions-of-rome': { p: 'lr', T: '__lr', E: 'LR', who: '(g.opts.simul&&LR.simDeciders?LR.simDeciders(g):[g.turn])', bot: 'LR.botAction(g,s)', leak: 'g.seed||g.players.some(p=>p.persona)' },
  'ai-game': { p: 'CFG', T: '__sn', E: 'SN', who: '(SN.waitingAll?SN.waitingAll(g):g.players.filter(p=>g.phase==="choose"?p.choice==null:!p.guesses).map(p=>p.id))', bot: 'g.phase==="choose"?{t:"choose",pick:SN.botChoose(g,s)}:{t:"guess",guesses:SN.botGuess(g,s)}', leak: 'g.players.some(p=>p.choice||p.guesses||p.agenda||p.intel.length)||["L","M"].some(k=>g.cores[k].some(c=>c.alive&&!c.known&&c.d>=0))' },
  'chopper-game': { p: 'CFG', T: '__ss', E: 'SS', who: '[g.turn]', bot: 'SS.botAction(g,s)', leak: 'g.seed' },
  'iron-fronts': { p: 'if', T: '__if', E: 'IFE', who: '[IFE.actor(g)].map(q=>q<0?null:g.ctrl[q])', pw: 1, bot: 'IFBots.botAction(g,IFE.actor(g))', leak: 'g.seed||g.players.some(p=>p.persona)||(g.sig&&g.sig.orders)' }
};
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; }, sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const name of process.argv.slice(2)) {
    const c = G[name], errs = [], ctx = await b.newContext({ viewport: { width: process.env.PHONE ? 390 : 1100, height: process.env.PHONE ? 760 : 700 } });
    await ctx.route(u => !u.href.startsWith(BASE), r => r.abort());
    const url = BASE + '/' + name + '/index.html', A = await ctx.newPage(); // A only drives the room; it stays on the title screen
    await A.goto(url);
    const mk = await A.evaluate(({ c }) => {
      if (c.p === 'CFG') c.p = window.GAME_CONFIG.prefix; const E = window[c.E], players = [{ name: 'Ann', cid: 'ann', bot: false }, { name: 'Ben', cid: 'ben', bot: false }].map((p, i) => Object.assign(p, { team: i, color: ['#d22', '#28d'][i] }, c.def ? { side: i ? 'hive' : 'def' } : {}));
      window.KEY = c.p + '-room-WATCH'; window.get = () => JSON.parse(localStorage.getItem(KEY)); window.put = d => { d.rev++; d.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(d)); };
      window.begin = () => { const d = get(); d.status = 'play'; d.game = c.new ? new Function('players', 'return ' + c.new)(players) : E.newGame({ players, options: {}, len: 'short', diff: 'normal' }); put(d); };
      const who = new Function('g', 'return ' + c.who), bot = new Function('g', 's', 'return ' + c.bot);
      window.step = n => { let d = get(), k = 0; for (; k < n && d.game.phase !== 'over'; k++) { const g = d.game, s = who(g).find(x => x != null && x >= 0); if (s == null) break; const a = bot(g, s); if (!a) break; const pid = c.pw ? E.actor(g) : s; d.game = E.apply(g, pid, a); } put(d); return { k, over: d.game.phase === 'over', v: d.game.v }; };
      localStorage.setItem(KEY, JSON.stringify({ code: 'WATCH', rev: 1, host: 'ann', at: Date.now(), status: 'lobby', options: {}, game: null, seats: players }));
      return true;
    }, { c });
    const W = await ctx.newPage(); W.on('pageerror', e => errs.push(e.message.slice(0, 120) + " @" + (String(e.stack).match(/[\w.]+js[^)]*:\d+:\d+/g) || []).slice(0, 4).map(x => x.replace(/\?[^:]*/, "")).join(" < "))); W.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load/.test(m.text())) errs.push('log ' + m.text().slice(0, 200)); });
    await W.goto(url); await W.evaluate(() => { window.__res = 0; window.addEventListener('arcade:result', () => window.__res++); });
    const vis = await W.evaluate(() => { const t = [...document.querySelectorAll('[data-mode=online],[data-tab=online],[data-p=online]')][0] || [...document.querySelectorAll('.tabs button,#title button')].find(q => /online/i.test(q.textContent)); if (t) t.click(); const w = document.getElementById('watchRoom'); document.getElementById('joinCode').value = 'watch'; const r = w.getBoundingClientRect(); const p = w.parentElement.getBoundingClientRect(); return { w: r.width, h: r.height, r: r.right, out: Math.round(r.right - p.right) }; });
    ok(mk && vis.w > 30 && vis.h > 20 && vis.out <= 1 && vis.r <= (process.env.PHONE ? 390 : 1100), `${name}: a Watch button sits beside Join (${JSON.stringify(vis)})`);
    if (SHOTS) await W.screenshot({ path: `${SHOTS}/${name}-title.png` });
    await W.click('#watchRoom'); await sleep(1300);
    ok(await W.evaluate(() => /not started yet/.test((document.getElementById('watchWait') || {}).textContent || '')), `${name}: before the start, it says the game has not started`);
    ok(await A.evaluate(() => (get().watch || []).length === 1), `${name}: the room is told who came`);
    await A.evaluate(() => begin()); await sleep(1800);
    const st = () => W.evaluate(({ c }) => { const S = window[c.T].S, g = S.game; return { on: Watch.on, game: !document.getElementById('game').classList.contains('hidden'), v: g && g.v, phase: g && g.phase, leak: g && g.phase !== 'over' ? !!new Function('g', 'return ' + c.leak)(g) : false, bar: document.querySelector('#watchBar .t').textContent }; }, { c });
    let s = await st(); for (let i = 0; i < 30 && !s.game; i++) { await sleep(500); s = await st(); } // (some boards load a 3D library first)
    ok(s.game && /Ann/.test(s.bar), `${name}: the game shows when it starts (${JSON.stringify(s)})`);
    let leak = s.leak, sw = 0, over = false; const t0 = Date.now();
    const close = () => W.evaluate(() => { const x = [...document.querySelectorAll('.overlay button,.modal button')].find(q => /ok|start|got it|close|to the|to arms|begin|skip/i.test(q.textContent)); if (x) x.click(); });
    await close(); await A.evaluate(() => step(4)); await sleep(1500); if (SHOTS) await W.screenshot({ path: `${SHOTS}/${name}-play.png` });
    // whatever a watcher taps, the room's game stays as it is
    const v0 = await A.evaluate(() => JSON.stringify(get().game)), box = W.viewportSize();
    for (let i = 0; i < 12; i++) { await W.mouse.click(box.width * (.15 + .07 * (i % 10)), box.height * (.25 + .07 * ((i * 7) % 10))); await sleep(60); }
    await W.evaluate(() => { for (const x of document.querySelectorAll('#game button')) if (!/menu|leave|quit|pause/i.test(x.id + x.textContent)) try { x.click(); } catch (e) { throw e; } }); await sleep(700);
    ok(await A.evaluate(v => JSON.stringify(get().game) === v, v0), `${name}: nothing a watcher taps changes the game`);
    await W.keyboard.press('Escape');
    while (Date.now() - t0 < MAXMS && !over) {
      const r = await A.evaluate(n => step(n), 6 + sw * 4); over = r.over; await sleep(500); s = await st(); leak = leak || s.leak; if (!r.k && !over) { console.log('     bots stopped at', JSON.stringify(r)); break; }
      if (sw < 30 && await W.isVisible('#watchBar [data-w=next]')) { await W.evaluate(() => document.querySelector('#watchBar [data-w=next]').click()); sw++; await sleep(250); const q = await st(); if (sw === 1) ok(!(await W.evaluate(() => /to arms/i.test((document.querySelector('.overlay') || {}).textContent || ''))), `${name}: looking at another player does not open the first card again`); if (sw === 1) ok(/Ben/.test(q.bar), `${name}: Next player shows Ben (${q.bar})`); leak = leak || q.leak; }
    }
    if (!over) over = await A.evaluate(() => { for (let i = 0; i < 60; i++) { const r = step(200); if (r.over) return true; if (!r.k) return false; } return false; });
    for (let i = 0; i < 40; i++) { await sleep(500); s = await st(); if (s.phase === 'over' && i > 3) break; } // (a slow machine needs longer to draw it)
    { const c = await W.evaluate(() => { const o = [...document.querySelectorAll('.overlay')].filter(e => e.offsetHeight), h = document.getElementById('watchBar').offsetHeight; return o.map(e => [...e.children].filter(k => k.offsetHeight).map(k => { const q = k.getBoundingClientRect(); return [Math.round(q.top), Math.round(q.bottom)]; })).flat().filter(q => q[0] < h || q[1] > innerHeight + 1); }); ok(!c.length, `${name}: no card slides under the bar or off the screen ${JSON.stringify(c)}`); }
    { const t = await W.evaluate(() => { const e = document.querySelector('#watchBar .s'), r = e && e.getBoundingClientRect(), g = document.getElementById('game').getBoundingClientRect(); return { t: e ? e.textContent : '', w: r && r.width, cut: e ? e.scrollWidth > e.clientWidth + 1 : true, under: g.top >= document.getElementById('watchBar').offsetHeight - 1 }; }); ok(/only watching/i.test(t.t) && /“You” is/.test(t.t) && /over/i.test(t.t) && !t.cut && t.under, `${name}: the bar always says you only watch, who "you" is and that it is over, all of it readable`, t); if (process.env.V) console.log(JSON.stringify(t)); }
    ok(over && s.phase === 'over', `${name}: the watcher sees the game through to its end (${sw} switches; ${JSON.stringify(s)})`);
    if (SHOTS) await W.screenshot({ path: `${SHOTS}/${name}-end.png` });
    ok(!leak, `${name}: no secret reaches a watcher before the end`);
    ok(await W.evaluate(() => window.__res) === 0, `${name}: a watcher reports no result`);
    ok(!errs.length, `${name}: no errors (${errs.length}: ${[...new Set(errs)].slice(0, 4).join(' | ')})`);
    // a seated player is told, and cannot watch their own game
    await A.evaluate(({ p }) => { p = window.GAME_CONFIG.prefix; const d = get(); d.status = 'lobby'; d.game = null; d.watch = []; d.seats = [{ name: 'Me', cid: sessionStorage.getItem(p + ':cid') || 'x', bot: false, side: 'def' }]; d.host = d.seats[0].cid; put(d); }, { p: c.p });
    await A.evaluate(() => Watch.start('WATCH')); await sleep(400);
    ok(await A.evaluate(() => !Watch.on), `${name}: somebody with a seat is sent to Join instead`);
    await ctx.close();
  }
  await b.close(); console.log(fails ? 'FAIL: ' + fails : 'ok: watch'); process.exit(fails ? 1 : 0);
})();
