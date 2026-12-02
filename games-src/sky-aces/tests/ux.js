// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
// A first battle against a bot (1 on 1), from the start screen's Scramble! button:
//   1. the guided tour starts by itself on your first turn and highlights each step's target (the board steps fly the
//      camera to a plane or a flak gun and ring it); the card never covers its own target; Back works; "Try it now"
//      moves on by itself when you take off; Skip ends it for good (a new battle doesn't start it again);
//   2. a resource beat: taking off shows "+4 cards" in a note, the hand counter appears, and the flight log keeps it;
//   3. the 💡 advice line shows with numbers, ✕ turns it off and the ☰ menu turns it back on;
//   4. a blocked action shows its checklist (the greyed Take off once a squadron is all up; a square out of reach);
//   5. your choices for the picked plane side by side, each with its die and what it costs;
//   6. cards: hover (desktop) or tap (phone) a square or a plane; an enemy plane's card says "Next <squadron> turn:";
//   7. after the bot's turn: "While you were away", and a victory or bombing makes its note and its counter tick;
//   8. the tour replays from the ☰ menu and from How to play.
// Tap targets in the new UI are at least 44 px; no page errors. Screenshots: tests/shots/ux-<size>-*.jpg.
// It serves the game folder itself on a free port (or uses SA_URL), so the static server on :8800 isn't needed.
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
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
const idle = (p, ms) => waitFor(p, () => { const A = window.__sa; return !!A.S.game && !A.R.busy(); }, null, ms || 60000);
const lastChk = p => p.evaluate(() => [...document.querySelectorAll('#toasts .toast.chk')].map(t => t.innerText.replace(/\n/g, ' | ')).pop() || '');
// fly this seat with the game's own bot until pred holds (through the UI's commit, like taps)
async function playUntil(p, predSrc, ms) {
  await p.evaluate(src => { const pred = new Function('st', 'A', 'return (' + src + ')'); clearInterval(window.__ap); window.__ap = setInterval(() => { const A = window.__sa, S = A.S, st = S.game; if (!st || st.phase !== 'play' || S.acting || A.R.busy() || pred(st, A)) return; const pid = st.step === 'fight' && st.fight ? st.fight.waiting : st.turn; if (st.players[pid].bot) return; const a = window.SA.botAction(st, pid); if (a) A.commit(pid, a); }, 120); }, predSrc);
  const r = await waitFor(p, src => { const A = window.__sa; return !!A.S.game && (A.S.game.phase !== 'play' || new Function('st', 'A', 'return (' + src + ')')(A.S.game, A)) && !A.R.busy(); }, predSrc, ms || 120000);
  await p.evaluate(() => clearInterval(window.__ap)); return r;
}
async function run(kind, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(60000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::|supabase/i.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.addInitScript(() => { window.SA_TEST_SPEED = 0.25; window.__saFlowLog = []; });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); localStorage.setItem('sa:fastBots', 'true'); localStorage.setItem('sa:side', '0'); });
    await p.reload();
    await p.click('#startBots');

    // ---- 1. the guided tour starts by itself on your first turn ----
    ok(await waitFor(p, () => { const c = document.getElementById('coach'); return !c.classList.contains('hidden') && c.dataset.step === 'goal'; }, null, 90000), `${kind}: the guided tour starts by itself in a first battle`);
    ok(await p.evaluate(() => window.__sa.S.game.step === 'start' && !!document.querySelector('.team.foe .tgts.coachHi')), `${kind}: step 1 highlights the enemy's hidden targets`);
    await sleep(500); await p.screenshot({ path: SHOT(`${kind}-1-tour-start`), type: 'jpeg', quality: 80 });
    const seen = [], covered = [], spots = [];
    const look = async () => p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'); let cover = false; if (hi) { const a = c.getBoundingClientRect(), r = hi.getBoundingClientRect(); cover = a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom; } return { id: c.dataset.step, hi: !!hi, cover, text: c.textContent }; });
    const note = s => { seen.push(s.id + (s.hi ? '*' : '')); if (s.cover) covered.push(s.id); };
    let s = await look(); note(s);
    await p.click('#coach [data-next]'); await sleep(250); s = await look(); note(s);
    ok(s.id === 'planes' && s.hi, `${kind}: step 2 highlights your squadrons`);
    await p.click('#coach [data-back]'); await sleep(200); ok((await look()).id === 'goal', `${kind}: Back goes to the step before`);
    await p.click('#coach [data-next]'); await sleep(200); await p.click('#coach [data-next]'); await sleep(250); s = await look(); note(s);
    ok(s.id === 'try' && s.hi && /Try it now/.test(s.text), `${kind}: step 3 says "Try it now" on the Take off buttons`);
    if (kind === 'phone') await p.screenshot({ path: SHOT(`${kind}-1b-tour-try`), type: 'jpeg', quality: 80 });
    const sm0 = await small(p, '#coach button');
    ok(!sm0.length, `${kind}: tour buttons are at least 44 px${sm0.length ? ' ' + JSON.stringify(sm0) : ''}`);

    // ---- 2. a resource beat: the take-off (from inside the tour's "Try it now") ----
    ok(await p.evaluate(() => !document.getElementById('handN')), `${kind}: no cards in hand before taking off`);
    await p.click('#tools .btn:not(.off)'); await sleep(300);
    s = await look(); ok(s.id === 'cards', `${kind}: taking off moves the tour on by itself (to "${s.id}")`); note(s);
    ok(await waitFor(p, () => window.__saFlowLog.some(f => f.kind === 'launch' && /^🛫 Falcons/.test(f.text)), null, 20000), `${kind}: the take-off beat plays`);
    const beat = await p.evaluate(() => ({ flow: window.__saFlowLog.find(f => f.kind === 'launch' && /^🛫 Falcons/.test(f.text)), toast: [...document.querySelectorAll('#toasts .toast.flow')].map(t => t.textContent), hand: (document.getElementById('handN') || {}).textContent, real: window.__sa.S.game.planes.find(q => q.state === 'air' && q.sq === 0).hand.length, log: [...document.querySelectorAll('#log div.flow')].map(d => d.textContent) }));
    ok(beat.flow && /^🛫 Falcons \d takes off: \+4 cards \(hand 4\)$/.test(beat.flow.text) && beat.toast.some(t => t === beat.flow.text), `${kind}: the note says "${beat.flow && beat.flow.text}"`);
    ok(beat.hand === String(beat.real) && beat.real === 4, `${kind}: the hand counter shows ${beat.hand} cards`);
    ok(kind === 'phone' || beat.log.some(t => /takes off: \+4 cards/.test(t)), `${kind}: the flight log keeps it${kind === 'phone' ? ' (the log panel is for wide screens)' : ''}`);
    await sleep(400); await p.screenshot({ path: SHOT(`${kind}-2-takeoff-beat`), type: 'jpeg', quality: 80 });
    // the rest of the tour, step by step
    for (let i = 0; i < 6; i++) { await p.click('#coach [data-next]'); await sleep(i === 1 || i === 3 ? 900 : 300); s = await look(); note(s); if (s.id === 'fight' || s.id === 'flak') { if (await p.evaluate(() => !document.getElementById('tourSpot').classList.contains('hidden') && !!document.querySelector('#tourSpot.coachHi'))) spots.push(s.id); await p.screenshot({ path: SHOT(`${kind}-1c-tour-${s.id}`), type: 'jpeg', quality: 80 }); } }
    ok(seen.length === 10 && seen.filter(x => x.endsWith('*')).length === 10, `${kind}: the tour's 10 steps, each highlighting its target (${seen.join(' ')}; * = highlighted)`);
    ok(spots.join() === 'fight,flak', `${kind}: the board steps fly the camera and ring their spot (${spots.join(', ')})`);
    ok(!covered.length, `${kind}: the coach card never covers its own target${covered.length ? ' (covered: ' + covered.join(', ') + ')' : ''}`);
    await p.click('#coach [data-skip]'); await sleep(250);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('sa:tour') === '"done"'), `${kind}: Skip tour ends it, and it is remembered`);

    // ---- 3. the advice line ----
    await idle(p);
    const line = await p.evaluate(() => { const c = document.getElementById('coachLine'); return !c.classList.contains('hidden') && c.textContent; });
    ok(!!line && /^💡 /.test(line) && /\d/.test(line), `${kind}: the advice line shows with numbers: "${(line || '').slice(0, 140)}"`);
    await p.click('#coachLine .x'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('sa:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await p.click('#menuBtn'); await p.click('#mCoach'); await sleep(250);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);

    // ---- 4. a blocked action explains itself ----
    for (let i = 0; i < 3; i++) { const bt = await p.$('#tools .btn:not(.off)'); const t = bt && await bt.textContent(); if (!bt || !/Falcons/.test(t)) break; await bt.click(); await sleep(300); await idle(p); }
    const off = await p.$('#tools .btn.off');
    ok(!!off && /Take off: Falcons/.test(await off.textContent()) && await off.getAttribute('aria-disabled') === 'true', `${kind}: with all three Falcons up, their Take off button is greyed`);
    const up0 = await p.evaluate(() => window.__sa.S.game.planes.filter(q => q.state === 'air').length);
    if (off) { await off.click({ force: true }); await sleep(250); }   // aria-disabled: a person can still tap it and is told why
    const chk = await lastChk(p);
    await p.screenshot({ path: SHOT(`${kind}-3-blocked-takeoff`), type: 'jpeg', quality: 80 });
    ok(/Can't take off: Falcons/i.test(chk) && /✗ no Falcons plane on the airfield \(3 flying\)/.test(chk) && /✓ your turn/.test(chk), `${kind}: tapping it shows the checklist: "${chk}"`);
    ok(await p.evaluate(n => window.__sa.S.game.planes.filter(q => q.state === 'air').length === n, up0), `${kind}: and nothing takes off`);
    const smOff = await small(p, '#tools .btn');
    ok(!smOff.length, `${kind}: the Take off buttons are at least 44 px${smOff.length ? ' ' + JSON.stringify(smOff) : ''}`);
    // roll, then tap a square out of reach
    await p.click('#mainBtn'); await idle(p);
    ok(await waitFor(p, () => window.__sa.S.game.step === 'move' && window.__sa.canAct(), null, 30000), `${kind}: rolled: ${await p.evaluate(() => (window.__sa.S.game.dice || []).join(' and '))}`);
    const far = await p.evaluate(() => { const A = window.__sa, st = A.S.game, pl = st.planes[A.S.sel], max = Math.max(...st.dice); for (let x = 15; x >= 0; x--) for (let y = 0; y < 12; y++) if (Math.abs(x - pl.x) + Math.abs(y - pl.y) > max && !window.SA.planeAt(st, x, y)) return { x, y }; return null; });
    await p.evaluate(c => window.__sa.onTap([{ kind: 'cell', data: c }], 200, 200), far); await sleep(250);
    const chk2 = await lastChk(p);
    await p.screenshot({ path: SHOT(`${kind}-4-out-of-reach`), type: 'jpeg', quality: 80 });
    ok(/Can't fly to/i.test(chk2) && /✗ \d+ squares away: your dice are/.test(chk2), `${kind}: tapping a square out of reach says why: "${chk2}"`);

    // ---- 5. the choices for the picked plane, side by side ----
    const cho = await p.evaluate(() => [...document.querySelectorAll('#choices .cho')].map(b => b.innerText.replace(/\n/g, ' — ')));
    ok(cho.length >= 1 && cho.every(t => /—/.test(t)), `${kind}: ${cho.length} choices side by side: ${cho.join(' | ')}`);
    const sm1 = await small(p, '#choices .cho, #coachLine button');
    ok(!sm1.length, `${kind}: the choices and the advice buttons are at least 44 px${sm1.length ? ' ' + JSON.stringify(sm1) : ''}`);
    await p.screenshot({ path: SHOT(`${kind}-5-choices`), type: 'jpeg', quality: 80 });
    if (cho.length) { await p.click('#choices .cho'); await sleep(300); const pk = await p.evaluate(() => !!window.__sa.S.pick || window.__sa.S.game.v > 0); ok(pk, `${kind}: tapping a choice picks its square (you still choose the facing)`); }

    // ---- 6. cards on hover (desktop) or press and hold (phone) ----
    await p.evaluate(() => { const A = window.__sa; A.S.pick = null; A.refresh(); }); await sleep(1200);
    const target = await p.evaluate(() => { const A = window.__sa, R = A.R, C = R.CELL, cv = document.getElementById('stage').getBoundingClientRect(); for (const y of [6, 5, 7, 4, 8, 3, 9, 2, 10]) for (const x of [7, 8]) { const q = R.toScreen(x * C + C / 2, y * C + C / 2); if (q.x > 60 && q.y > 60 && q.x < cv.width - 70 && q.y < cv.height - 60 && !A.R.hitTest(q.x, q.y).some(h => h.kind === 'plane')) return { x: cv.left + q.x, y: cv.top + q.y }; } return { x: cv.left + cv.width / 2, y: cv.top + cv.height / 2 }; });
    if (kind === 'desktop') { await p.mouse.move(target.x, target.y); await sleep(250); await p.mouse.move(target.x + 2, target.y + 1); }
    else {
      // press and hold a square with a finger: its card, without acting
      const v0 = await p.evaluate(() => window.__sa.S.game.v);
      await p.evaluate(t => { const cv = document.querySelector('#stage canvas.ov3d') || document.getElementById('cv'); const o = { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: t.x, clientY: t.y }; cv.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => cv.dispatchEvent(new PointerEvent('pointerup', o)), 800); }, target);
      await sleep(1000);
      ok(await p.evaluate(v0 => window.__sa.S.game.v === v0 && !window.__sa.S.pick, v0), `${kind}: pressing and holding doesn't act`);
    }
    await sleep(350);
    const card = await p.evaluate(() => { const c = document.getElementById('card'); return !c.classList.contains('hidden') && c.innerText; });
    ok(!!card && /^[A-P]\d+\n/.test(card) && /No Man's Land|side of the lines|Enemy ground|Hazy|flak|airfield|target|factory|bridge/i.test(card), `${kind}: ${kind === 'desktop' ? 'hovering' : 'pressing and holding'} a square shows its card: "${(card || '').replace(/\n/g, ' / ').slice(0, 120)}"`);
    await p.screenshot({ path: SHOT(`${kind}-6-card`), type: 'jpeg', quality: 80 });
    if (kind === 'phone') { await p.evaluate(() => window.__sa.onTap([], 10, 10)); await sleep(150); ok(await p.evaluate(() => document.getElementById('card').classList.contains('hidden')), `${kind}: tapping empty space closes the card`); }
    else await p.evaluate(() => window.__sa.hideCard());

    // ---- 7. the bot's turn: while you were away, enemy intents, a victory or a bombing ticks its counter ----
    await p.evaluate(() => { window.__cnt = []; clearInterval(window.__ck); window.__ck = setInterval(() => { const t = ['vic0', 'vic1', 'bmb0', 'bmb1'].map(i => (document.getElementById(i) || {}).textContent).join(','); if (window.__cnt[window.__cnt.length - 1] !== t) window.__cnt.push(t); if (document.querySelector('.cnt.up')) window.__cntUp = (window.__cntUp || 0) + 1; }, 40); });
    ok(await playUntil(p, "st.turn === 0 && st.step === 'start' && st.round >= 2", 150000), `${kind}: back to my turn after the bot's`);
    const away = await p.evaluate(() => { const a = document.getElementById('away'); return !a.classList.contains('hidden') && a.innerText; });
    ok(!!away && /While you were away/i.test(away), `${kind}: "While you were away" sums up the bot's turn: "${(away || '').replace(/\n/g, ' / ').slice(0, 200)}"`);
    await p.screenshot({ path: SHOT(`${kind}-7-while-you-were-away`), type: 'jpeg', quality: 80 });
    const sm2 = await small(p, '#away button'); ok(!sm2.length, `${kind}: its close button is at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);
    if (away) { await p.click('#away h5 button'); await sleep(150); ok(await p.evaluate(() => document.getElementById('away').classList.contains('hidden')), `${kind}: ✕ closes it`); }
    const intent = await p.evaluate(() => { const A = window.__sa, st = A.S.game, q = st.planes.find(q => q.state === 'air' && window.SA.sideOf(q) === 1); if (!q) return null; A.showCard({ kind: 'plane', data: q }, 160, 140, true); return document.getElementById('card').innerText; });
    ok(!!intent && /Next (Ravens|Hornets) turn:/.test(intent), `${kind}: an enemy plane's card says what it may do next: "${(intent || '').replace(/\n/g, ' / ').slice(0, 160)}"`);
    await sleep(500); await p.screenshot({ path: SHOT(`${kind}-7b-enemy-intent`), type: 'jpeg', quality: 80 });
    await p.evaluate(() => window.__sa.hideCard());
    // fly on until somebody scores; the counter waits for the beat, then ticks
    ok(await playUntil(p, "st.kills[0] + st.kills[1] + st.bombed[0] + st.bombed[1] > 0", 200000), `${kind}: a victory or a bombing happens`);
    await idle(p); await sleep(300);
    const sc = await p.evaluate(() => { clearInterval(window.__ck); const st = window.__sa.S.game; return { seq: window.__cnt, up: window.__cntUp || 0, now: ['vic0', 'vic1', 'bmb0', 'bmb1'].map(i => document.getElementById(i).textContent).join(','), real: [st.kills[0], st.kills[1], st.bombed[0], st.bombed[1]].join(','), flows: window.__saFlowLog.filter(f => f.k === 'victory' || f.k === 'bomb').map(f => f.text) }; });
    ok(sc.now === sc.real && sc.seq.length >= 2 && sc.up > 0 && sc.flows.length > 0, `${kind}: its note ("${sc.flows[0]}") and the counters tick to ${sc.real} on the beat (${sc.seq.slice(-3).join(' → ')})`);

    // ---- 8. the tour replays from the menu and from How to play; a new battle doesn't start it ----
    await p.click('#menuBtn'); await p.click('#mTour'); await sleep(300);
    ok(await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal'), `${kind}: the tour replays from the ☰ menu`);
    await p.click('#coach [data-skip]'); await sleep(150);
    await p.click('#menuBtn'); await p.click('#mRules'); await sleep(250);
    ok(await p.evaluate(() => /Help on screen/.test(document.getElementById('overlayRoot').textContent) && /💡 line/.test(document.getElementById('overlayRoot').textContent)), `${kind}: How to play explains the help on screen`);
    await p.click('#rTour'); await sleep(250);
    ok(await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal'), `${kind}: How to play replays the tour`);
    await p.click('#coach [data-skip]'); await sleep(150);
    await p.evaluate(() => window.__sa.startLocal([{ name: 'Rosa' }, { name: 'Iron Hawks (bot)', bot: true }], true, { first: 0 })); await sleep(2500);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${kind}: a new battle doesn't start the tour again`);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  let srv = null, url = process.env.SA_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  try { for (const k of which === 'both' ? ['desktop', 'phone'] : [which]) await run(k, url); } finally { if (srv) srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
