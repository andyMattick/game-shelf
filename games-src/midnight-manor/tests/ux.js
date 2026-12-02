// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
// A first game against 2 bots:
//   1. the guided tour starts by itself on your first turn and highlights each step's target (the card never covers
//      its own target); Back works; "Try it now" moves on by itself when you open a door; Skip ends it for good;
//   2. the 💡 advice line shows with numbers, opens its card when tapped, turns off with ✕ and back on from the menu;
//      ⚖ lists your choices side by side;
//   3. a blocked action shows its checklist (furniture you hold no card for; End turn on someone else's turn);
//   4. a resource beat: a search that finds a key shows its toast with the numbers, and your 🔑 counter waits for the
//      beat, then ticks up;
//   5. cards: hover (desktop) or a long press (phone) shows a card and acts on nothing; a bot's card says what it will
//      likely do next turn;
//   6. "While you were away" at the start of your next turn; the tour replays from the ☰ menu and from How to play.
// Tap targets in the new UI are at least 44 px; no page errors. Screenshots: tests/shots/ux-<size>-*.jpg.
// It serves the game folder itself on a free port (or uses MM_URL).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOT = n => path.join(__dirname, 'shots', `ux-${n}.jpg`);
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => { const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const SIZES = { desktop: { viewport: { width: 1280, height: 800 } }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
// visible elements smaller than 44 px
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
// my turn, nothing moving, no sheet open
const myTurn = (p, ms) => waitFor(p, () => { const I = window.__mm, st = I.S.game; return !!st && st.phase === 'play' && st.turn === I.S.viewer && !I.R.busy() && !document.querySelector('#overlayRoot .overlay:not(.peek)'); }, null, ms || 180000);
// a tap on the board, the way the renderer reports one (hits + the pointer event)
const tap = (p, hits, xy) => p.evaluate(([hits, xy]) => { const r = document.getElementById('stage').getBoundingClientRect(); window.__mm.onTap(hits, { clientX: r.left + xy[0], clientY: r.top + xy[1] }); }, [hits, xy || [200, 200]]);

async function run(kind, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::|supabase/i.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('mm:fastBots', 'true'); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa', pet: 'dog' })); });
    await p.reload(); await sleep(400);
    await p.click('#startBots');

    // ---- 1. the guided tour starts by itself on the first turn ----
    ok(await waitFor(p, () => { const c = document.getElementById('coach'); return !c.classList.contains('hidden') && c.dataset.step === 'goal'; }, null, 180000), `${kind}: the guided tour starts by itself on your first turn`);
    await sleep(900);
    ok(await p.evaluate(() => !!document.querySelector('#coachSpot.coachHi') && !document.getElementById('coachSpot').classList.contains('hidden')), `${kind}: step 1 lights the Foyer and its front door on the house`);
    await p.screenshot({ path: SHOT(`${kind}-1-tour-start`), type: 'jpeg', quality: 80 });
    const seen = [], covered = [];
    const look = async () => p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'); let cover = false; if (hi) { const a = c.getBoundingClientRect(), r = hi.getBoundingClientRect(); cover = a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom; } return { id: c.dataset.step, hi: !!hi, cover, hidden: c.classList.contains('hidden') }; });
    const note = s => { seen.push(s.id + (s.hi ? '*' : '')); if (s.cover) covered.push(s.id); };
    let s = await look(); note(s);
    await p.click('#coach [data-next]'); await sleep(250); s = await look(); note(s);
    ok(s.id === 'actions' && s.hi && await p.evaluate(() => document.getElementById('pips').classList.contains('coachHi')), `${kind}: step 2 highlights the action dots`);
    await p.click('#coach [data-back]'); await sleep(200); ok((await look()).id === 'goal', `${kind}: Back goes to the step before`);
    await p.click('#coach [data-next]'); await sleep(150); await p.click('#coach [data-next]'); await sleep(900); s = await look(); note(s);
    ok(s.id === 'door' && s.hi && /Try it now/.test(await p.textContent('#coach')), `${kind}: step 3 says "Try it now" and lights your room`);
    await p.screenshot({ path: SHOT(`${kind}-2-tour-try-it`), type: 'jpeg', quality: 80 });
    const sm0 = await small(p, '#coach button');
    ok(!sm0.length, `${kind}: tour buttons are at least 44 px${sm0.length ? ' ' + JSON.stringify(sm0) : ''}`);
    // the real action: tap a door of your room (as the renderer reports a tap on it)
    const door = await p.evaluate(() => { const I = window.__mm, st = I.S.game, me = st.players[I.S.viewer]; const a = I.MM.legal(st, I.S.viewer).find(x => x.t === 'open'); return a ? { room: me.room, side: a.side } : null; });
    await tap(p, [{ kind: 'door', data: door }]);
    ok(await waitFor(p, () => document.getElementById('coach').dataset.step === 'search', null, 8000), `${kind}: opening a door moves the tour on by itself`);
    await myTurn(p, 30000); await sleep(400);
    s = await look(); note(s);
    for (let i = 0; i < 5; i++) { await p.click('#coach [data-next]'); await sleep(300); s = await look(); note(s); }
    ok(seen.length === 9 && seen.filter(x => x.endsWith('*')).length >= 8, `${kind}: the tour's 9 steps, each highlighting its target (${seen.join(' ')}; * = highlighted)`);
    ok(!covered.length, `${kind}: the coach card never covers its own target${covered.length ? ' (covered: ' + covered.join(', ') + ')' : ''}`);
    if (kind === 'phone') await p.screenshot({ path: SHOT(`${kind}-2b-tour-help-step`), type: 'jpeg', quality: 80 });
    await p.click('#coach [data-skip]'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('mm:tour') === '"done"'), `${kind}: Skip tour ends it, and it won't start again`);

    // ---- 2. the advice line ----
    await myTurn(p, 60000); await sleep(300);
    let line = await p.evaluate(() => { const c = document.getElementById('coachLine'); return !c.classList.contains('hidden') && c.querySelector('.go2').textContent; });
    ok(!!line && /^💡 /.test(line) && /\d/.test(line), `${kind}: the advice line shows with numbers: "${line}"`);
    const top = await p.evaluate(() => window.__mm.S.adviceTop);
    await p.click('#coachLine .go2'); await sleep(900);
    const opened = await p.evaluate(() => ({ card: !document.getElementById('card').classList.contains('hidden') && document.querySelector('#card h4').textContent, sheet: document.querySelector('#overlayRoot .sheet h2') && document.querySelector('#overlayRoot .sheet h2').textContent }));
    ok(!!(opened.card || opened.sheet), `${kind}: tapping it opens its place's card (${top.k}: ${opened.card || opened.sheet})`);
    await p.screenshot({ path: SHOT(`${kind}-3-advice-line`), type: 'jpeg', quality: 80 });
    await p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); window.__mm.hideCard(); });
    const sm1 = await small(p, '#coachLine button');
    ok(!sm1.length, `${kind}: the advice line's buttons are at least 44 px${sm1.length ? ' ' + JSON.stringify(sm1) : ''}`);
    await p.click('#coachLine .cmp'); await sleep(400);
    const ch = await p.evaluate(() => [...document.querySelectorAll('#overlayRoot .choiceGrid .choice')].map(b => b.textContent));
    ok(ch.length >= 2 && ch.every(t => /＋/.test(t) && /－/.test(t)), `${kind}: ⚖ lists ${ch.length} choices side by side, each with a gain and a cost: ${ch.slice(0, 2).join(' | ')}`);
    await p.screenshot({ path: SHOT(`${kind}-4-choices`), type: 'jpeg', quality: 80 });
    await p.click('#overlayRoot [data-close]'); await sleep(200);
    await p.click('#coachLine .x'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('mm:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await p.click('#menuBtn'); await p.click('#mCoach'); await sleep(300);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);

    // ---- 3. a blocked action explains itself ----
    const obj = await p.evaluate(() => { const I = window.__mm, st = I.S.game, me = st.players[I.S.viewer], room = me.room === 'out' ? 0 : me.room, o = I.MM.TILES[st.rooms[room].tile].objects[0]; me.hand = me.hand.filter(c => c !== 'o:' + o && c !== 's:magnifier'); if (me.hand.length < 2) me.hand.push('s:pounce'); I.renderHUD(); return { room, obj: o, name: I.MM.OBJECTS[o] }; });
    const v0 = await p.evaluate(() => window.__mm.S.game.v);
    await tap(p, [{ kind: 'obj', data: { room: obj.room, obj: obj.obj } }, { kind: 'room', data: { room: obj.room } }], [160, 160]); await sleep(300);
    const blk = await p.evaluate(() => ({ card: document.querySelector('#card .chk') && document.querySelector('#card .chk').innerText, toast: [...document.querySelectorAll('#toasts .toast.chk')].map(t => t.textContent).pop() || '', v: window.__mm.S.game.v }));
    await p.screenshot({ path: SHOT(`${kind}-5-blocked-checklist`), type: 'jpeg', quality: 80 });
    ok(!!blk.card && blk.card.includes(`Can't search the ${obj.name} yet`) && blk.card.includes(`✗ no ${obj.name} card (or 🔍 Magnifying Glass) in your hand`) && blk.card.includes('✓ your turn'), `${kind}: tapping furniture with no card shows the checklist: "${(blk.card || '').replace(/\n/g, ' | ')}"`);
    ok(blk.v === v0, `${kind}: and nothing happened (the game didn't move)`);
    await tap(p, [], [30, 30]); await sleep(150);
    ok(await p.evaluate(() => document.getElementById('card').classList.contains('hidden')), `${kind}: tapping empty space closes the card`);

    // ---- 4. a resource beat: a search that finds a key ----
    const before = await p.evaluate(() => { const I = window.__mm, st = I.S.game, me = st.players[I.S.viewer]; me.hand.push('o:' + I.MM.TILES[st.rooms[me.room].tile].objects[0]); st.clueDeck.push('key7'); I.renderHUD(); return { clues: me.clues.length, chip: document.querySelector('.pchip.me [data-g="clues"]').textContent }; });
    await p.evaluate(() => { window.__chip = []; window.__mmFlowShown = []; clearInterval(window.__ck); window.__ck = setInterval(() => { const e = document.querySelector('.pchip.me [data-g="clues"]'); const t = e ? e.textContent + (e.classList.contains('up') ? '^' : '') : '-'; if (window.__chip[window.__chip.length - 1] !== t) window.__chip.push(t); }, 40); });
    await tap(p, [{ kind: 'obj', data: { room: obj.room, obj: obj.obj } }], [160, 160]);
    ok(await waitFor(p, () => (window.__mmFlowShown || []).some(f => f.kind === 'key'), null, 20000), `${kind}: the search finds Key #7 and its beat plays`);
    await sleep(300);
    const beat = await p.evaluate(() => ({ flow: window.__mmFlowShown.find(f => f.kind === 'key'), toasts: [...document.querySelectorAll('#toasts .toast.flow')].map(t => t.textContent), clues: window.__mm.S.game.players[window.__mm.S.viewer].clues.length, log: window.__mm.S.game.log.some(l => /pockets something/.test(l.t)), floats: document.querySelectorAll('.floatFx').length }));
    await p.screenshot({ path: SHOT(`${kind}-6-resource-beat`), type: 'jpeg', quality: 80 });
    ok(!!beat.flow && /^🔑 \+1 Key #7 \(\d+ keys? in hand\)$/.test(beat.flow.text), `${kind}: the note says "${beat.flow && beat.flow.text}"`);
    ok(beat.toasts.some(t => t.startsWith('🔑 +1 Key #7')), `${kind}: the key note is on screen as a toast`);
    ok(beat.log, `${kind}: the log keeps it ("pockets something" for the others; your own line names the key)`);
    await sleep(1600);
    const seq = await p.evaluate(() => { clearInterval(window.__ck); return window.__chip; });
    const after = await p.evaluate(() => document.querySelector('.pchip.me [data-g="clues"]').textContent);
    ok(seq[0].startsWith(before.chip) && after === '🔑' + beat.clues && seq.some(t => t.endsWith('^')), `${kind}: the 🔑 counter waits for the beat, then ticks up with a pulse (${seq.slice(0, 6).join(' → ')})`);

    // ---- 5. cards: hover on desktop, a long press on a phone; a bot's next turn ----
    const bot = await p.evaluate(() => window.__mm.S.game.players.find(q => q.bot).id);
    if (kind === 'desktop') {
      const xy = await p.evaluate(() => { const I = window.__mm, me = I.S.game.players[I.S.viewer], r = document.getElementById('stage').getBoundingClientRect(), q = I.R.roomScreen(me.room === 'out' ? 0 : me.room); return q ? [r.left + q.x, r.top + q.y + 30] : null; });
      if (xy) { await p.mouse.move(xy[0] - 30, xy[1]); await sleep(100); await p.mouse.move(xy[0], xy[1]); await sleep(700); }
      const hv = await p.evaluate(() => !document.getElementById('card').classList.contains('hidden') && document.querySelector('#card h4').textContent);
      ok(!!hv, `${kind}: hovering the house shows a card ("${hv}")`);
      await p.mouse.move(5, 790); await sleep(400);
    } else {
      const res = await p.evaluate(async () => {
        const I = window.__mm, st = I.S.game, me = st.players[I.S.viewer], q = I.R.roomScreen(me.room === 'out' ? 0 : me.room), cv = document.querySelector('#stage canvas:last-of-type'), r = document.getElementById('stage').getBoundingClientRect();
        if (!q) return { err: 'off screen' };
        const o = { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, clientX: r.left + q.x, clientY: r.top + q.y + 20, button: 0, buttons: 1 }, v0 = st.v;
        cv.dispatchEvent(new PointerEvent('pointerdown', o)); await new Promise(z => setTimeout(z, 750)); cv.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, o, { buttons: 0 }))); await new Promise(z => setTimeout(z, 300));
        return { card: !document.getElementById('card').classList.contains('hidden') && document.querySelector('#card h4').textContent, acted: I.S.game.v !== v0 };
      });
      ok(!!res.card && !res.acted, `${kind}: a long press shows a card and acts on nothing ("${res.card}"${res.err ? ' ' + res.err : ''})`);
      await p.screenshot({ path: SHOT(`${kind}-7-long-press-card`), type: 'jpeg', quality: 80 });
    }
    const bc = await p.evaluate(b => { window.__mm.showCard({ kind: 'pawn', data: { pid: b } }, 40, 40); return document.getElementById('card').innerText; }, bot);
    ok(/Next turn:/.test(bc) && /Search cards? and \d+ clue cards?/.test(bc), `${kind}: a bot's card says what it will likely do next turn: "${bc.replace(/\n/g, ' | ')}"`);
    if (kind === 'desktop') await p.screenshot({ path: SHOT(`${kind}-7-bot-card`), type: 'jpeg', quality: 80 });
    await p.evaluate(() => window.__mm.hideCard());

    // ---- 6. while you were away; End turn greyed explains itself; the tour comes back ----
    await p.evaluate(() => { const I = window.__mm; I.commit(I.S.viewer, { t: 'end' }); });
    ok(await waitFor(p, () => { const I = window.__mm; return I.S.game.turn !== I.S.viewer; }, null, 10000), `${kind}: my turn ends`);
    await sleep(300);
    await p.click('#endTurn', { force: true }); await sleep(250);
    const et = await p.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent).pop() || '');
    ok(/it is .+'s turn|others are still moving/.test(et), `${kind}: the greyed End turn says why: "${et}"`);
    ok(await myTurn(p, 240000), `${kind}: back to my turn`);
    await sleep(500);
    const away = await p.evaluate(() => { const a = [document.getElementById('away'), document.getElementById('awaySide')].find(e => e.offsetWidth > 0); return !!a && a.innerText; });
    ok(!!away && /While you were away/.test(away), `${kind}: "While you were away" sums up the bots' turns: "${(away || '').replace(/\n/g, ' | ').slice(0, 200)}"`);
    await p.screenshot({ path: SHOT(`${kind}-8-while-you-were-away`), type: 'jpeg', quality: 80 });
    const sm2 = await small(p, '#away button, #awaySide button');
    ok(!sm2.length, `${kind}: its close button is at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);
    if (away) { await p.click(kind === 'desktop' ? '#awaySide h5 button' : '#away h5 button'); await sleep(150); ok(await p.evaluate(() => document.getElementById('away').classList.contains('hidden') && document.getElementById('awaySide').classList.contains('hidden')), `${kind}: ✕ closes it`); }
    await p.click('#menuBtn'); await p.click('#mTour'); await sleep(400);
    ok(await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal'), `${kind}: the tour replays from the ☰ menu`);
    await p.click('#coach [data-skip]'); await sleep(150);
    await p.click('#topbar [data-open="rules"]'); await sleep(300);
    ok(await p.evaluate(() => /Help on screen/.test(document.getElementById('overlayRoot').textContent) && /💡 line/.test(document.getElementById('overlayRoot').textContent)), `${kind}: How to play explains the help on screen`);
    await p.click('#rTour'); await sleep(400);
    ok(await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal'), `${kind}: How to play replays the tour`);
    await p.click('#coach [data-skip]'); await sleep(150);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  let srv = null, url = process.env.MM_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  try { for (const k of which === 'both' ? ['desktop', 'phone'] : [which]) await run(k, url); } finally { if (srv) srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
