// Watching an online game (Andy, 2026-12-24: "I want a way for people to be able to join a room as an observer (even games in progress)").
//   1. a game in progress: Join says it has started and offers Watch; Watch opens it at the round it is in
//   2. a watcher takes no seat, has no choices and moves nothing, not even the bots; the players play on to the end
//   3. nothing secret shows: no hand, no secret goal, nobody's beliefs unless everybody has read them
//   4. a watcher picks whose colony they look at; a refresh brings them back to watching
//   5. the players are told who watches; a link opens the game to watch
//   6. a full room, or one that has not started, can be watched too: it opens when the host starts
//   7. the end shows no "you", and no result goes into the watcher's records
// Two sizes of watcher: a desk and a phone. SHOTS=dir saves pictures. PART=desk, phone or end runs one part (they can run side by side).
const H = require('./helpers'), fs = require('fs'); let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const PART = process.env.PART, SH = process.env.SHOTS; if (SH) fs.mkdirSync(SH, { recursive: true });
(async () => {
  const b = await H.launch(), errs = [], ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const open = async (url, size) => { const pg = await ctx.newPage(); if (size) await pg.setViewportSize(size); pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errs.push(m.text()); }); await pg.goto(url || H.URL); return pg; };
  const shot = (pg, n) => SH ? pg.screenshot({ path: `${SH}/${n}.png` }) : null, wait = (pg, f, a, t) => pg.waitForFunction(f, a, { timeout: t || 6000 }).then(() => true, () => false);
  const host = await open(); await host.evaluate(() => { localStorage.clear(); for (const [k, v] of [['speed', '4'], ['fast', 'on'], ['toured', '1'], ['guide', 'done']]) localStorage.setItem('cg:' + k, v); }); await host.reload();
  await host.click('#tOnline'); await host.fill('#onName', 'Pat'); await host.click('#createRoom'); await host.waitForSelector('#lobby:not([hidden])'); const code = await host.textContent('#lobbyCode');
  const has = await host.$('#watchRoom'); ok(!!has, 'the Online page has a Watch button'); if (!has) { console.log('FAIL: 1'); process.exit(1); }
  // 6. before it starts
  const early = await open(); await early.click('#tOnline'); await early.fill('#onName', 'Early'); await early.fill('#joinCode', code); await early.click('#watchRoom');
  ok(await wait(early, () => /watch/i.test(document.getElementById('lobbyNote').textContent)) && await wait(host, () => /Early/.test(document.getElementById('lobby').textContent)), 'a room that has not started can be watched: the watcher waits, and the host sees them');
  const guest = await open(); await guest.click('#tOnline'); await guest.fill('#onName', 'Sam'); await guest.fill('#joinCode', code); await guest.click('#joinRoom'); await wait(host, () => /Sam/.test(document.getElementById('lobbySeats').textContent));
  await host.bringToFront(); await host.click('#startOnline'); await wait(host, () => window.__cg.st);
  await early.bringToFront(); ok(await wait(early, () => window.__cg.net && window.__cg.net.watch && window.__cg.st), 'it opens for the watcher when the host starts'); await early.close();
  const finish = async () => { ok(!errs.length, 'no errors (' + errs.slice(0, 3).join(' | ') + ')'); await b.close(); console.log(bad ? `FAIL: ${bad}` : 'ok: watch'); process.exit(bad ? 1 : 0); };
  const people = [host, guest], play = async (until, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const I = await Promise.all(people.map(p => H.info(p))); if (I.every(x => x && (x.over || until(x)))) return true; for (const p of people) { await p.bringToFront(); await H.move(p, false); } } return false; };
  await play(x => x.r >= 2, 90000);
  // 1. in progress
  const look = pg => pg.evaluate(() => { const U = window.__cg, st = U.st, raw = U.raw(), X = window.CG_DATA, out = [];
    if (raw.over) return []; for (const el of document.querySelectorAll('[data-card]')) out.push('card ' + el.dataset.card); if (document.querySelector('[data-goal]')) out.push('goal');
    for (const s of Object.keys(st.P)) { const g = X.goals[st.P[s].goal]; if (g && new RegExp('\\b' + g.name + ' goal\\b').test(document.body.innerText)) out.push('goal of ' + s); }
    for (const c of Object.values(raw.col)) if (!c.lk && window.CG.knows(st, c, U.me())) out.push('unread ' + c.id);
    if (document.querySelector('#pbody .opt, #pbody .dcard, #pbody .go')) out.push('a choice');
    { const m = U.modal && document.getElementById('mbox').innerText.match(/.{0,20}\b(Your people|your colony|you do|You do|happened to you|You picked)\b.{0,20}/); if (m) out.push('a sheet says you: ' + m[0]); }
    { const you = (document.getElementById('app') || document.body).innerText.replace(/You are watching\.?/g, '').match(/.{0,20}\b([Yy]ou lead|[Yy]ou are|Yours)\b.{0,20}|^You$/m); if (you && !U.modal) out.push('says you: ' + you[0].replace(/\s+/g, ' ')); const w = document.querySelector('[data-a="watchsee"]'), r = w && w.getBoundingClientRect(); if (!U.modal && (!r || !r.width || r.bottom > innerHeight)) out.push('no way to look at another colony in sight'); }
    if (st.step && st.step.who === U.me()) out.push('a move'); return out; });
  for (const [name, size] of [['desk', { width: 1280, height: 800 }], ['phone', { width: 390, height: 664 }]].filter(x => !PART || PART === x[0] || (PART === 'end' && x[0] === 'desk'))) {
    const w = await open(null, size); await w.click('#tOnline'); await w.fill('#onName', 'Wat' + name); if (name === 'desk') await shot(w, 'online-page'); await w.fill('#joinCode', code); await w.click('#joinRoom');
    ok(await wait(w, () => /started/.test(document.getElementById('onMsg').textContent) && /Watch/.test(document.getElementById('onMsg').textContent)), `${name}: Join says the game has started and can be watched`);
    await w.click('#watchRoom'); ok(await wait(w, () => window.__cg.st && window.__cg.net.watch), `${name}: Watch opens the game in progress`); await w.waitForTimeout(900);
    const A = await H.info(w), B = await H.info(host); ok(A.r === B.r && A.r >= 2, `${name}: at the round it is in (${A.r})`); await shot(w, 'watch-' + name);
    ok(await wait(host, n => (window.__cg.net.room.doc.watch || []).some(x => x.name === n), 'Wat' + name), `${name}: the players' screens know who watches`);
    const seen = [], leads = []; for (const s of ['s0', 's1', 's2', 's3']) { await w.evaluate(() => { while (window.__cg.modal) { const x = document.querySelector('#mbox [data-mb]'); if (!x) break; x.click(); } }); await w.click(`[data-a="watchsee"][data-s="${s}"]`); await w.waitForTimeout(150); leads.push(await w.evaluate(() => window.__cg.me())); seen.push(...await look(w)); for (const t of ['crew', 'colony', 'do']) if (name === 'phone') { await w.click(`#tabs [data-t="${t}"]`); if (t === 'colony') await shot(w, 'watch-phone-colony'); seen.push(...await look(w)); } }
    ok(leads.join() === 's0,s1,s2,s3', `${name}: a tap looks at any leader's colony (${leads})`); ok(!seen.length, `${name}: no hand, goal, unread belief or choice shows (${[...new Set(seen)].slice(0, 5)})`);
    const sq = await w.evaluate(async () => { const N = window.__cg.net, r = N.room, s0 = r.doc.seq, p = JSON.stringify(r.doc.people); return { p, s0 }; });
    const w2 = await w.evaluate(() => { const d = window.__cg.net.room.doc; return { n: d.people.length, me: d.people.some(p => p.cid === sessionStorage.getItem('cn:cid') || /Wat/.test(p.name)) }; }); ok(w2.n === 2 && !w2.me && sq.p, `${name}: a watcher takes no seat`);
    if (name === 'phone') { const over = await w.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); ok(!over, 'phone: nothing runs off the side'); }
    await w.reload(); ok(await wait(w, () => window.__cg.st && window.__cg.net && window.__cg.net.watch, null, 8000), `${name}: a refresh goes back to watching`);
    if (name === 'phone') await w.close(); else people.w = w;
  }
  if (PART && PART !== 'end') return finish();
  await host.bringToFront(); ok(/Came to watch: .*Watdesk/.test(await host.evaluate(async () => { for (let i = 0; i < 40; i++) { const m = document.getElementById('mbox'); if (window.__cg.modal && /^Menu/.test(m.innerText.trim())) return m.textContent; if (window.__cg.modal) { const x = document.querySelector('#mbox [data-mb]'); if (x) x.click(); } else document.getElementById('menuBtn').click(); await new Promise(r => setTimeout(r, 200)); } return ''; })), 'the menu says who is watching, and has a link to share'); await shot(host, 'menu'); await host.evaluate(() => document.querySelector('#mbox [data-mb="ok"]').click());
  const link = await open(H.URL + '?room=' + code + '&watch=1'); ok(await wait(link, () => window.__cg.st && window.__cg.net.watch, null, 8000), 'a link opens the game to watch'); await link.close();
  // 2, 7. on to the end (the bots' moves come from the players' screens only)
  await people.w.evaluate(() => { window.__res = 0; window.addEventListener('arcade:result', () => window.__res++); });
  // (two more rounds are played by hand, then the engine plays the room on to its last 8 moves, so this test stays short)
  let R0 = (await H.info(host)).r; const leak = []; await play(x => x.r > R0, 60000); leak.push(...await look(people.w));
  await host.evaluate(async () => { const N = window.__cg.net, C = window.CG; await N.q; await N.room.edit(d => { const run = to => { let g = d.game, n = 0; while (!g.over && n < to) { const w = g.step.who; g = C.apply(g, w, C.botAction(g, w)); n++; } return { g, n }; }, g = run(run(9000).n - 8).g; g.ev = []; d.game = g; d.seq += 1; d.evlog = [{ n: d.seq, nonce: 'jump', s: 's0', ev: [] }]; }); });
  const t0 = Date.now(); let end = false;
  while (!end && Date.now() - t0 < 5 * 60e3) { const r = (await H.info(host)).r; end = await play(x => x.r > r, 120000) && (await H.info(host)).over; await people.w.bringToFront(); await people.w.waitForTimeout(300); leak.push(...await look(people.w)); await people.w.evaluate(() => { const x = document.querySelector('#mbox [data-mb]'); if (window.__cg.modal && x) x.click(); }); }
  ok(end, 'with a watcher in the room the game plays to its end'); ok(!leak.length, `nothing secret showed on the way (${[...new Set(leak)].slice(0, 5)})`);
  await people.w.bringToFront(); ok(await wait(people.w, () => { const U = window.__cg; if (U.ended && U.modal && /leads the colony/.test(document.getElementById('mbox').innerText)) return true; const x = document.querySelector('#mbox [data-mb]'); if (U.modal && x && !U.ended) x.click(); return false; }, null, 25000), 'the watcher sees how it ended'); await shot(people.w, 'end');
  const E = await people.w.evaluate(() => ({ t: document.getElementById('mbox').innerText, res: window.__res })); ok(!/\b[Yy]ou(r)?\b/.test(E.t) && !E.res, `the end speaks of the leaders, not of "you", and records nothing (${(E.t.match(/.{0,25}\b[Yy]ou(r)?\b.{0,25}/) || [''])[0]}, ${E.res} results)`);
  await finish();
})();
