// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
// A first race against two bots:
//   1. the guided tour starts by itself in a first race and highlights each step's target (the card never covers its
//      own target); Back works; "Try it now" moves on by itself when you pick where a rig goes; Skip ends it for good;
//   2. the 💡 advice line shows with numbers; tapping it picks that rig and die; ✕ turns it off, the ☰ menu back on;
//   3. a rival rig's card (hover on desktop, tap on a phone) says what it can do this turn ("This turn: ... bot");
//      a long press looks without acting; a tap on empty road closes the card;
//   4. ⚖ Compare puts every rig with every die side by side, and picks one;
//   5. a blocked action shows its checklist (the drone once it's used; a rig that already drove);
//   6. a resource beat: after the reveal a note says "+N rows: your <rig> drove to row R", the row counter in the
//      strip ticks from the old row to the new one, the road log keeps it, and "What just happened" sums up the turn;
//   7. the tour replays from the ☰ menu and from How to play.
// Tap targets in the new UI are at least 44 px; no page errors. Screenshots: tests/shots/ux-<size>-*.jpg.
// It serves the game folder itself on a free port (or uses RR_URL).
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
// elements of the new UI smaller than 44 px
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
const myTurn = p => waitFor(p, () => { const r = window.__rr; return !!r.S.game && r.canPlan(); }, null, 120000);
// a rig's place on screen (3D: the renderer's own projection; 2D: none, the tests call the card directly)
const carXY = (p, id) => p.evaluate(id => { const r = window.__rr, D = r.R._debug; if (!D || !D.project) return null; const s = D.shown[id]; const q = D.project([s.x, 0.25, s.z]); if (!q) return null; const b = document.getElementById('cv').getBoundingClientRect(); return { x: b.left + q[0], y: b.top + q[1], sx: q[0], sy: q[1], w: b.width, h: b.height }; }, id);

async function run(kind, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = [];
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(60000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::/.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rr:fastBots', 'true'); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa', pet: 'dog' })); });
    await p.reload();
    await p.click('#startBots');

    // ---- 1. the guided tour starts by itself in a first race ----
    ok(await waitFor(p, () => { const c = document.getElementById('coach'); return !c.classList.contains('hidden') && c.dataset.step === 'goal'; }, null, 60000), `${kind}: the guided tour starts by itself in a first race`);
    ok(await p.evaluate(() => !!document.querySelector('#myRigs.coachHi')), `${kind}: step 1 highlights my three rigs`);
    await sleep(700); await p.screenshot({ path: SHOT(`${kind}-1-tour-start`), type: 'jpeg', quality: 80 });
    const seen = [], covered = [];
    const look = async () => { const s = await p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'); let cover = false; if (hi) { const a = c.getBoundingClientRect(), r = hi.getBoundingClientRect(); cover = a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom; } return { id: c.dataset.step, hi: !!hi, cover, hidden: c.classList.contains('hidden') }; }); if (!seen.length || seen[seen.length - 1].replace('*', '') !== s.id) { seen.push(s.id + (s.hi ? '*' : '')); if (s.cover) covered.push(s.id); } return s; };
    let s = await look();
    await p.click('#coach [data-next]'); await sleep(200); s = await look();
    ok(s.id === 'dice' && s.hi && await p.evaluate(() => document.getElementById('dice').classList.contains('coachHi')), `${kind}: step 2 highlights the dice`);
    await p.click('#coach [data-back]'); await sleep(150); ok((await p.evaluate(() => document.getElementById('coach').dataset.step)) === 'goal', `${kind}: Back goes to the step before`);
    await p.click('#coach [data-next]'); await sleep(150); await p.click('#coach [data-next]'); await sleep(200); s = await look();
    ok(s.id === 'rigs' && s.hi, `${kind}: step 3 is "one drive each round" on the rigs strip`);
    await p.click('#coach [data-next]'); await sleep(200); s = await look();
    ok(s.id === 'try' && s.hi && /Try it now/.test(await p.textContent('#coach')), `${kind}: step 4 says "Try it now" and waits`);
    if (kind === 'phone') await p.screenshot({ path: SHOT(`${kind}-1b-tour-try`), type: 'jpeg', quality: 80 });
    // a real pick: tap one of the glowing spaces (through the game's own tap handler, as the board does)
    await p.evaluate(() => { const r = window.__rr, st = r.S.game, o = r.RR.moveOptions(st, r.S.sel, r.S.die)[0]; r.onTap([{ kind: 'mark', data: { row: o.row, col: o.col, bonus: o.bonus, crashes: o.crashes, path: o.path, ram: 0 } }]); });
    await sleep(400); s = await look();
    ok(s.id === 'secret' && await p.evaluate(() => !!window.__rr.S.pick), `${kind}: picking a space moves the tour on by itself (to "${s.id}")`);
    for (let i = 0; i < 4; i++) { await p.click('#coach [data-next]'); await sleep(250); s = await look(); if (s.id === 'storm' && kind === 'desktop') await p.screenshot({ path: SHOT(`${kind}-1c-tour-storm`), type: 'jpeg', quality: 80 }); }
    ok(s.id === 'advice', `${kind}: the last step is the 💡 line`);
    ok(seen.length === 9 && seen.filter(x => x.endsWith('*')).length === 9, `${kind}: the tour's 9 steps, each highlighting its target (${seen.join(' ')}; * = highlighted)`);
    ok(!covered.length, `${kind}: the coach card never covers its own target${covered.length ? ' (covered: ' + covered.join(', ') + ')' : ''}`);
    const sm0 = await small(p, '#coach button');
    ok(!sm0.length, `${kind}: tour buttons are at least 44 px${sm0.length ? ' ' + JSON.stringify(sm0) : ''}`);
    await p.screenshot({ path: SHOT(`${kind}-1d-tour-advice`), type: 'jpeg', quality: 80 });
    await p.click('#coach [data-skip]'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('rr:tour') === '"done"'), `${kind}: Skip tour ends it, and it won't start again`);

    // ---- 2. the advice line ----
    await p.evaluate(() => { window.__rr.S.pick = null; window.__rr.refresh(); }); await sleep(200);
    const line = await p.evaluate(() => { const c = document.getElementById('coachLine'); return !c.classList.contains('hidden') && c.textContent; });
    ok(!!line && /^💡 /.test(line) && /\d/.test(line), `${kind}: the advice line shows with numbers: "${(line || '').slice(0, 140)}"`);
    const adv = await p.evaluate(() => { const r = window.__rr; return r.Help.advice(r.myView(), r.S.viewer)[0]; });
    await p.click('#coachLine .go2'); await sleep(500);
    if (adv && adv.car != null && adv.die != null) ok(await p.evaluate(a => window.__rr.S.sel === a.car && window.__rr.S.die === a.die, adv), `${kind}: tapping it picks that rig and die (${adv.k})`);
    else ok(await p.evaluate(() => !document.getElementById('card').classList.contains('hidden') || window.__rr.S.droneMode || !!window.__rr.S.pick), `${kind}: tapping it acts on its advice (${adv && adv.k})`);
    await p.screenshot({ path: SHOT(`${kind}-2-advice`), type: 'jpeg', quality: 80 });
    await p.click('#coachLine .x'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('rr:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await p.click('#menuBtn'); await p.click('#mCoach'); await sleep(250);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);

    // ---- 3. a rival rig's card: what it can do this turn ----
    const foe = await p.evaluate(() => { const r = window.__rr, st = r.S.game; const c = st.cars.filter(k => k.pid === 1 && k.state === 'run' && !k.moved).sort((a, b) => b.row - a.row)[0] || st.cars.find(k => k.pid === 1 && k.state !== 'gone'); return c.id; });
    const xy = await carXY(p, foe);
    if (kind === 'desktop' && xy && xy.sx > 20 && xy.sx < xy.w - 20 && xy.sy > 20 && xy.sy < xy.h - 20) { await p.mouse.move(xy.x, xy.y); await sleep(400); }
    let card = await p.evaluate(() => { const c = document.getElementById('card'); return !c.classList.contains('hidden') ? { id: +c.dataset.car, t: c.textContent } : null; });
    if (!card || card.id !== foe) { await p.evaluate(id => { const r = window.__rr; r.R.focusCar && r.R.focusCar(id); r.showCard(id, 160, 120, true); }, foe); await sleep(300); card = await p.evaluate(() => { const c = document.getElementById('card'); return !c.classList.contains('hidden') ? { id: +c.dataset.car, t: c.textContent, how: 'tap' } : null; }); }
    ok(!!card && card.id === foe && /Size \d/.test(card.t) && /This turn: .*\(a bot\) drives this rig (on about \d+% of rolls|almost never|on almost every roll)|Already drove|Stunned/.test(card.t), `${kind}: a rival rig's card says what it can do this turn${card && card.how ? ' (shown directly)' : ' (hover)'}: "${card ? card.t.slice(0, 230) : ''}"`);
    await p.screenshot({ path: SHOT(`${kind}-3-rival-card`), type: 'jpeg', quality: 80 });
    await p.evaluate(() => window.__rr.onTap([])); await sleep(150);
    ok(await p.evaluate(() => document.getElementById('card').classList.contains('hidden')), `${kind}: a tap on empty road closes the card`);
    // a long press on one of my rigs: its card, and nothing picked
    const mineId = await p.evaluate(() => { const r = window.__rr, st = r.S.game; return st.cars.find(c => c.pid === r.S.viewer && c.state === 'run' && c.id !== r.S.sel).id; });
    await p.evaluate(id => window.__rr.R.focusCar && window.__rr.R.focusCar(id), mineId); await sleep(1500);
    // wait until the camera has settled with the rig under the finger (the renderer's own hit test says so)
    let mxy = null;
    for (let k = 0; k < 8; k++) { const q = await carXY(p, mineId); if (q && q.sx > 30 && q.sx < q.w - 30 && q.sy > 30 && q.sy < q.h - 30 && await p.evaluate(a => window.__rr.R._debug.hitsAt(a[0], a[1]).some(h => h.kind === 'car' && h.data.id === a[2]), [q.sx, q.sy, mineId])) { mxy = q; break; } await sleep(400); }
    if (mxy) {
      const sel0 = await p.evaluate(() => window.__rr.S.sel);
      await p.mouse.move(mxy.x, mxy.y); await p.mouse.down(); await waitFor(p, () => !!(window.__rr.S.card && window.__rr.S.card.pinned), null, 5000); await p.mouse.up(); await sleep(200);
      const lp = await p.evaluate(() => ({ card: document.getElementById('card').classList.contains('hidden') ? null : document.getElementById('card').textContent, sel: window.__rr.S.sel }));
      ok(!!lp.card && /^Your /.test(lp.card) && lp.sel === sel0, `${kind}: a long press on my rig shows its card and picks nothing: "${(lp.card || '').slice(0, 120)}"`);
      await p.evaluate(() => window.__rr.hideCard());
    } else console.log(`skip ${kind}: my rig isn't on screen for the long press`);
    await p.click('#snapBtn'); await sleep(600);

    // ---- 4. ⚖ Compare: every rig with every die ----
    await p.click('#tools [data-cmp]'); await sleep(300);
    const cmp = await p.evaluate(() => ({ rows: document.querySelectorAll('.cmp tr').length - 1, cells: [...document.querySelectorAll('.cmp td button')].map(b => b.textContent) }));
    ok(cmp.rows === 3 && cmp.cells.length === 9 && cmp.cells.filter(t => /to row \d+|Haven/.test(t)).length >= 3, `${kind}: Compare shows 3 rigs × 3 dice side by side: ${cmp.cells.slice(0, 3).join(' | ')}`);
    const sm1 = await small(p, '.cmp td button');
    ok(!sm1.length, `${kind}: the compare cells are at least 44 px${sm1.length ? ' ' + JSON.stringify(sm1.slice(0, 3)) : ''}`);
    await p.screenshot({ path: SHOT(`${kind}-4-compare`), type: 'jpeg', quality: 80 });
    const pick = await p.evaluate(() => { const b = [...document.querySelectorAll('.cmp td button')].find(x => !x.classList.contains('no')); b.click(); return { car: +b.dataset.car, die: +b.dataset.die }; });
    await sleep(200);
    ok(await p.evaluate(q => window.__rr.S.sel === q.car && window.__rr.S.die === q.die && !document.querySelector('.cmp'), pick), `${kind}: tapping a cell picks that rig and die`);

    // ---- 5. a blocked action explains itself: the drone once it's used ----
    const legSave = await p.evaluate(() => { const r = window.__rr, P = r.S.game.players[r.S.viewer], was = P.droneLeg; P.droneLeg = r.S.game.leg; r.refresh(); return was; });
    await sleep(200);
    const dr = await p.$('#tools [data-drone]');
    ok(!!dr && await dr.getAttribute('aria-disabled') === 'true', `${kind}: the drone button is greyed once the drone is used`);
    if (dr) await dr.click({ force: true }); await sleep(200); // aria-disabled: a person can still tap it and is told why
    const chk = await p.evaluate(() => [...document.querySelectorAll('#toasts .toast.chk')].map(t => t.innerText.replace(/\n/g, ' | ')).pop() || '');
    await p.screenshot({ path: SHOT(`${kind}-5-blocked-checklist`), type: 'jpeg', quality: 80 });
    ok(/Can't send the drone/.test(chk) && /✗ drone used on this stretch: it recharges when the leader reaches row \d+/.test(chk) && /✓ \d rigs? of yours running/.test(chk), `${kind}: tapping it shows the checklist: "${chk}"`);
    await p.evaluate(was => { const r = window.__rr; r.S.game.players[r.S.viewer].droneLeg = was; r.refresh(); }, legSave);
    const sm2 = await small(p, '#tools .btn, #coachLine button');
    ok(!sm2.length, `${kind}: the tool and advice buttons are at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);

    // ---- 6. a resource beat: lock in a drive and watch it land (again next turn if a drone or a ram stops it) ----
    await p.evaluate(() => { const r = window.__rr; window.__rowsSeen = {}; clearInterval(window.__rk); window.__rk = setInterval(() => { document.querySelectorAll('#myRigs .tx [data-row]').forEach(e => { const id = e.dataset.row, L = window.__rowsSeen[id] || (window.__rowsSeen[id] = []); if (L[L.length - 1] !== e.textContent) L.push(e.textContent); }); }, 25); });
    let beat = null, go = null;
    for (let tries = 0; tries < 4 && !beat; tries++) {
      if (tries) { ok(await myTurn(p), `${kind}: my turn again (try ${tries + 1})`); await p.evaluate(() => { const r = window.__rr, st = r.S.game, a = r.RR.botOrders(JSON.parse(JSON.stringify(st)), r.S.viewer); if (a && a.car != null) { r.S.sel = a.car; r.S.die = a.die; r.refresh(); } }); }
      go = await p.evaluate(() => { const r = window.__rr, st = r.S.game; if (r.S.sel == null) return { pass: true, turn: st.turn }; const o = r.RR.moveOptions(st, r.S.sel, r.S.die).sort((a, b) => a.crashes - b.crashes || b.row - a.row)[0]; r.onTap([{ kind: 'mark', data: { row: o.row, col: o.col, bonus: o.bonus, crashes: o.crashes, path: o.path, ram: 0 } }]); return { car: r.S.sel, from: st.cars[r.S.sel].row, to: o.row, turn: st.turn }; });
      const pre = await p.evaluate(() => ({ pick: window.__rr.S.pick && { car: window.__rr.S.pick.car, row: window.__rr.S.pick.row }, can: window.__rr.canPlan() }));
      await p.click('#mainBtn'); await sleep(300);
      await p.evaluate(() => { const y = document.getElementById('yes'); if (y) y.click(); }); // "Sit this turn out?" if no pick was made
      const resolved = await waitFor(p, t => { const r = window.__rr; return r.S.game.turn > t && !r.R.busy(); }, go.turn, 120000);
      ok(resolved, `${kind}: everyone is in, the reveal plays and the rigs drive`);
      if (!resolved) console.log('  debug', JSON.stringify(pre), JSON.stringify(await p.evaluate(() => { const r = window.__rr, st = r.S.game; return { turn: st.turn, orders: Object.keys(st.orders), wait: r.RR.waitingFor(st), busy: r.R.busy(), overlay: document.getElementById('overlayRoot').innerText.slice(0, 120), main: document.getElementById('mainBtn').textContent, hint: document.getElementById('hint').innerText.slice(0, 160) }; })));
      await sleep(1500);
      beat = await p.evaluate(c => { const r = window.__rr, st = r.S.game, f = r.S.flowLog.filter(x => x.kind === 'drive' && x.car === c).pop(); if (!f) return null; return { f, row: st.cars[c].row, shown: document.querySelector(`#myRigs .tx [data-row="${c}"]`).textContent, toast: [...document.querySelectorAll('#toasts .toast.flow')].map(t => t.textContent), log: st.log.some(l => l.who === r.S.viewer && / drives \d+ to row \d+/.test(l.t)), away: document.getElementById('away').classList.contains('hidden') ? null : document.getElementById('away').innerText }; }, go.car);
      if (!beat) console.log(`  (${kind}: no drive this turn: ${(await p.evaluate(() => window.__rr.S.flowLog.map(f => f.text).slice(-4).join(' / ')))})`);
    }
    const rowsSeen = await p.evaluate(c => { clearInterval(window.__rk); return window.__rowsSeen[c] || []; }, go.car);
    ok(!!beat && beat.f.n === beat.row - go.from && beat.f.text.startsWith(`+${beat.f.n} rows: your `), `${kind}: the note says "${beat ? beat.f.text : '(no drive)'}"`);
    ok(!!beat && beat.toast.some(t => /^\+\d+ rows: your /.test(t)), `${kind}: the note pops up on the board: ${beat ? beat.toast.join(' / ') : ''}`);
    ok(!!beat && rowsSeen.length >= 2 && rowsSeen.includes(String(Math.max(0, go.from))) && rowsSeen[rowsSeen.length - 1] === String(beat.row) && beat.shown === String(beat.row), `${kind}: the row counter waits for the drive, then ticks up to ${beat && beat.row} (${rowsSeen.slice(0, 8).join(" → ")}${rowsSeen.length > 8 ? ' …' : ''})`);
    ok(!!beat && beat.log, `${kind}: the road log keeps it ("drives N to row R")`);
    ok(!!beat && !!beat.away && /What just happened/.test(beat.away) && /rolled \d/.test(beat.away), `${kind}: "What just happened" sums up the turn: "${beat && beat.away ? beat.away.replace(/\n+/g, ' | ').slice(0, 240) : ''}"`);
    await p.screenshot({ path: SHOT(`${kind}-6-resource-beat`), type: 'jpeg', quality: 80 });
    const sm3 = await small(p, '#away button');
    ok(!sm3.length, `${kind}: its close button is at least 44 px${sm3.length ? ' ' + JSON.stringify(sm3) : ''}`);
    // the rig that just drove can't drive again this round, and says so
    await myTurn(p);
    const moved = await p.evaluate(() => { const r = window.__rr, st = r.S.game; const c = st.cars.find(k => k.pid === r.S.viewer && k.state === 'run' && k.moved); if (!c) return null; r.onTap([{ kind: 'car', data: c }]); return c.id; });
    if (moved != null) { await sleep(200); const t = await p.evaluate(() => [...document.querySelectorAll('#toasts .toast.chk')].map(t => t.innerText.replace(/\n/g, ' | ')).pop() || ''); ok(/can't drive with the \d/.test(t) && /✗ (it already drove this round|a drone stunned it)/.test(t), `${kind}: tapping a rig that already drove shows why: "${t}"`); }
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${kind}: the tour didn't come back by itself`);

    // ---- 7. the tour replays from the menu and How to play ----
    await p.click('#menuBtn'); await p.click('#mTour'); await sleep(300);
    ok(await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal'), `${kind}: the tour replays from the ☰ menu`);
    await p.click('#coach [data-skip]'); await sleep(200);
    await p.click('#topbar [data-open=rules]'); await sleep(300);
    ok(await p.evaluate(() => /Help on screen/.test(document.getElementById('overlayRoot').textContent) && /💡 line/.test(document.getElementById('overlayRoot').textContent)), `${kind}: How to play explains the help on screen`);
    await p.click('#rTour'); await sleep(300);
    ok(await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal'), `${kind}: How to play replays the tour`);
    await p.click('#coach [data-skip]'); await sleep(200);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  let srv = null, url = process.env.RR_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  try { for (const k of which === 'both' ? ['desktop', 'phone'] : [which]) await run(k, url); } catch (e) { fails++; console.log('FAIL the test stopped: ' + (e && e.stack || e)); } finally { if (srv) srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
