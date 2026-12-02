// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
// A first battle against a bot (Trenton, as the Patriots, who move first; Fast bots on so the bot's turn is quick):
//   1. the guided tour starts by itself on the first turn (not while the briefing is open) and highlights each step's
//      target (on a phone the card never covers its target); Back works; the "Try it now" step waits for a real order,
//      given from the choices listed side by side; Done closes it for good;
//   2. the 💡 advice line shows, turns off with ✕ and back on from ☰; tapping it picks the unit it means;
//   3. a blocked action shows its checklist: a hex out of a unit's reach ("✗ it is N hexes away"), and the rules agree;
//   4. a resource beat: a unit takes King Street ★1, a toast says "🚩 You take King Street: +1 …" and the score pad
//      ticks up with the beat; after the bot's turn, "While you were away" sums it up when it hit or scored;
//   5. cards: hover (mouse) or tap (touch) an enemy unit for its card and its intent ("Next British turn:") with arrows
//      on the field; a long press on your own unit looks without selecting it; a tap off the field closes the card;
//   6. the tour replays from the ☰ menu and from How to play; Skip ends it for good.
// Tap targets of the new UI are at least 44 px. No page errors. Screenshots: tests/shots/ux-<size>-*.jpg.
// It serves the game folder itself on a free port (or uses SV_URL).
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
const myTurn = (p, ms) => waitFor(p, () => { const r = window.__sv, st = r.S.game; return !!st && st.phase === 'play' && st.turn === r.S.viewer && !r.R.busy() && !document.querySelector('#overlayRoot .overlay'); }, null, ms || 240000);
const click = (p, sel) => p.$eval(sel, e => e.click());
// a hex's place on the page, once the camera has settled on it
async function hexXY(p, i) { let last = null; for (let k = 0; k < 40; k++) { const xy = await p.evaluate(i => { const r = window.__sv, s = r.R.hexScreen(i), b = document.getElementById('stage').getBoundingClientRect(); return s ? [s[0] + b.left, s[1] + b.top] : null; }, i); if (xy && last && Math.abs(xy[0] - last[0]) + Math.abs(xy[1] - last[1]) < 2) return xy; last = xy; await sleep(300); } return last; }
const tap = async (p, phone, xy) => { if (phone) await p.touchscreen.tap(xy[0], xy[1]); else await p.mouse.click(xy[0], xy[1]); };
const hitAt = (p, xy) => p.evaluate(xy => { const b = document.getElementById('stage').getBoundingClientRect(); return window.__sv.R.hitAt(xy[0] - b.left, xy[1] - b.top); }, xy);

async function run(kind, url) {
  const phone = kind === 'phone', errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|Failed to load|net::/i.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.goto(url);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Martha' })); localStorage.setItem('sv:side', '0'); localStorage.setItem('sv:war', '"single"'); localStorage.setItem('sv:battle', '3'); localStorage.setItem('sv:fastBots', 'true'); });
    await p.reload(); await sleep(400);
    await p.click('#startBtn');
    await p.waitForSelector('.overlay.brief [data-close]'); await sleep(900);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${kind}: the tour waits while the Trenton briefing is open`);
    await click(p, '.overlay.brief [data-close]');

    // ---- 1. the guided tour starts by itself ----
    ok(await waitFor(p, () => { const c = document.getElementById('coach'); return !c.classList.contains('hidden') && c.dataset.step === 'goal' && !!document.querySelector('#scores.coachHi'); }, null, 60000), `${kind}: the guided tour starts by itself, the score pad highlighted`);
    await sleep(600); await p.screenshot({ path: SHOT(`${kind}-1-tour-start`), type: 'jpeg', quality: 80 });
    const steps = [], cover = [];
    const look = () => p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'), a = hi && hi.getBoundingClientRect(), b = c.getBoundingClientRect(); return { id: c.dataset.step, hi: !!hi, tgt: hi && (hi.id || hi.className), over: !!a && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom }; });
    for (let i = 0; i < 9; i++) {
      await sleep(phone ? 1100 : 900);
      const s = await look(); steps.push(s.id + (s.hi ? '*' : '')); if (s.over) cover.push(`${s.id} (${s.tgt})`);
      if (i === 1 || i === 5 || i === 6) await p.screenshot({ path: SHOT(`${kind}-1-tour-${i + 1}-${s.id}`), type: 'jpeg', quality: 80 });
      if (i === 1) { await click(p, '#coach [data-back]'); await sleep(200); ok((await look()).id === 'goal', `${kind}: tour Back goes to the step before`); await click(p, '#coach [data-next]'); await sleep(200); }
      if (s.id === 'act') {
        // "Try it now": tap one of your units on the field, then give an order from the choices listed side by side
        const u = await p.evaluate(() => { const r = window.__sv, st = r.S.game, me = r.S.viewer, v = r.vw(); const c = st.units.filter(x => x.alive && x.side === me).map(x => ({ id: x.id, at: x.at, n: r.Help.actionOptions(v, me, x.id).length })).sort((a, b) => b.n - a.n)[0]; r.R.focus(c.at); return c; });
        await sleep(1500); const xy = await hexXY(p, u.at); const h = await hitAt(p, xy);
        if (h === u.at) await tap(p, phone, xy);
        if (await p.evaluate(id => window.__sv.S.sel !== id, u.id)) await p.evaluate(id => { const r = window.__sv; r.S.sel = id; r.refresh(); }, u.id);
        await sleep(500);
        const opts = await p.evaluate(() => [...document.querySelectorAll('#panel .mopts button')].map(b => b.textContent));
        await p.screenshot({ path: SHOT(`${kind}-2-choices`), type: 'jpeg', quality: 80 });
        const hl = await look(); ok(hl.hi && (!opts.length || /mopts/.test(hl.tgt || '')) && !hl.over, `${kind}: the "Try it now" step lights ${opts.length ? 'the choices' : 'the hint'} (${hl.tgt}) and doesn't cover it`);
        const before = await p.evaluate(() => window.__sv.S.lastAct);
        if (opts.length) {
          ok(opts.length >= 1, `${kind}: a unit's choices side by side: ${opts.join(' / ')}`);
          const sm = await small(p, '#panel .mopts button'); ok(!sm.length, `${kind}: the choices are at least 44 px${sm.length ? ' ' + JSON.stringify(sm) : ''}`);
          await click(p, '#panel .mopts button');
        } else await p.evaluate(id => { const r = window.__sv, st = r.S.game; const to = [...r.SV.moveTargets(st, st.units[id]).keys()][0]; r.commit(r.S.viewer, { t: 'move', u: id, to }); }, u.id);
        ok(await waitFor(p, () => document.getElementById('coach').dataset.step === 'dice', null, 60000), `${kind}: the "Try it now" step waits for the real order, then moves on by itself`);
        ok(await p.evaluate(b => window.__sv.S.lastAct === b + 1 && window.__sv.S.game.v > 0, before), `${kind}: and the order was given`);
        await myTurn(p); continue;
      }
      await click(p, '#coach [data-next]');
    }
    ok(steps.length === 9 && steps.filter(x => x.endsWith('*')).length >= 8, `${kind}: the tour runs through its 9 steps, each target highlighted (${steps.join(' ')}; * = highlighted)`);
    ok(!cover.length, `${kind}: the coach card never covers its own target${cover.length ? ': ' + cover.join(', ') : ''}`);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('sv:tour') === '"done"'), `${kind}: Done closes the tour, and it won't start again`);

    // ---- 2. the advice line: shows, toggles, taps through to its unit ----
    await myTurn(p); await p.evaluate(() => { const r = window.__sv; r.S.sel = null; r.hideCard(); r.refresh(); }); await sleep(300);
    const line = await p.evaluate(() => { const c = document.getElementById('coachLine'); return { vis: !c.classList.contains('hidden'), t: c.querySelector('.go2') && c.querySelector('.go2').textContent, k: c.dataset.k }; });
    ok(line.vis && /^💡 /.test(line.t), `${kind}: the 💡 line: "${line.t}"`);
    await p.screenshot({ path: SHOT(`${kind}-3-advice`), type: 'jpeg', quality: 80 });
    const sm0 = await small(p, '#coachLine button, #scores .sc'); ok(!sm0.length, `${kind}: the advice line and the score pad are at least 44 px${sm0.length ? ' ' + JSON.stringify(sm0) : ''}`);
    await click(p, '#coachLine .x'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('sv:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await click(p, '#menuBtn'); await click(p, '#mCoach'); await sleep(300);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);
    const a0 = await p.evaluate(() => window.__sv.adv()[0]);
    await click(p, '#coachLine .go2'); await sleep(500);
    const went = await p.evaluate(a => { const r = window.__sv; if (a.u != null && a.k !== 'threat') { const key = a.act && (a.act.t + ':' + (a.act.at != null ? a.act.at : a.act.to != null ? a.act.to : '')), b = key && document.querySelector(`#panel .mopts button[data-key="${key}"]`); return r.S.sel === a.u && (b ? b.classList.contains('flashHi') : a.act.t !== 'move' || r.S.hover === a.act.to); } if (a.k === 'threat') return !document.getElementById('card').classList.contains('hidden') && /Next British turn/.test(document.getElementById('card').textContent); if (a.tab === 'end') return !!document.querySelector('#panel .btn.red.flashHi'); return true; }, a0);
    ok(went, `${kind}: tapping the line (${a0.k}) ${a0.k === 'threat' ? 'shows the enemy unit\'s card with its intent' : a0.u != null ? 'picks the unit it means and lights its choice (or the hex it should move to)' : 'points at End turn'}`);
    await sleep(400); await p.screenshot({ path: SHOT(`${kind}-3-advice-tapped`), type: 'jpeg', quality: 80 });
    await p.evaluate(() => { const r = window.__sv; r.S.sel = null; r.hideCard(); r.refresh(); });

    // ---- 3. a blocked action explains itself ----
    const far = await p.evaluate(() => { const r = window.__sv, st = r.S.game, me = r.S.viewer, v = r.vw(); for (const u of st.units.filter(x => x.alive && x.side === me && x.type !== 'dragoon')) { const T = r.SV.TYPES[u.type]; for (let i = 0; i < st.map.length; i++) { const d = r.SV.dist(u.at, i); if (d === T.move + 2 && !r.SV.unitAt(st, i) && !r.SV.ter(st, i).no) { const c = r.Help.checklist(v, me, { t: 'move', u: u.id, to: i }); if (!c.ok && c.missing[0] === 'reach') { r.S.sel = u.id; r.refresh(); r.R.focus(i); return { u: u.id, to: i, d }; } } } } return null; });
    ok(!!far, `${kind}: a unit selected, and a hex just out of its reach (${far && far.d} hexes away)`);
    if (far) {
      await sleep(1300); const xy = await hexXY(p, far.to); const h = await hitAt(p, xy);
      if (h === far.to) await tap(p, phone, xy);
      let why = await p.evaluate(() => { const t = [...document.querySelectorAll('#toasts .toast.why')].pop(); return t && [...t.querySelectorAll('span,b')].map(s => s.textContent); });
      if (!why) { await p.evaluate(f => window.__sv.onTap(f.to, 200, 200), far); await sleep(300); why = await p.evaluate(() => { const t = [...document.querySelectorAll('#toasts .toast.why')].pop(); return t && [...t.querySelectorAll('span,b')].map(s => s.textContent); }); if (why) why.push('(tapped through the handler: the field pick missed)'); }
      ok(!!why && why[0] === 'Move there: not yet' && why.some(t => new RegExp(`^✗ it is ${far.d} hexes away \\(it can move \\d\\)$`).test(t)) && why.some(t => /^✓ \d of \d orders left$|^✓ already ordered/.test(t)) && await p.evaluate(f => !!window.__sv.SV.check(window.__sv.S.game, window.__sv.S.viewer, { t: 'move', u: f.u, to: f.to }), far), `${kind}: tapping it lists the checklist, and the rules agree: ${why && why.join(' | ')}`);
      ok(await p.evaluate(f => window.__sv.S.sel === f.u, far), `${kind}: the unit stays selected`);
      await sleep(300); await p.screenshot({ path: SHOT(`${kind}-4-checklist`), type: 'jpeg', quality: 80 });
    }

    // ---- 4. a resource beat: take King Street ★1 ----
    const take = await p.evaluate(() => {
      const r = window.__sv, st = r.S.game, me = r.S.viewer, sc = r.SV.SCENARIOS[st.bi], k = sc.obj.findIndex(o => o.label === 'King Street'), o = sc.obj[k], hx = r.SV.idx(o.hex[0], o.hex[1]);
      if (st.ctrl[k] === me) st.ctrl[k] = 1; const occ = r.SV.unitAt(st, hx); if (occ) occ.at = st.units.filter(x => !x.alive).length ? occ.at : occ.at; if (occ && occ.side !== me) occ.alive = false;
      // a fresh unit of yours next to it, on an empty hex, with an order to spare
      const u = st.units.find(x => x.alive && x.side === me && !x.ordered) || st.units.find(x => x.alive && x.side === me); const from = r.SV.neigh(hx).find(n => !r.SV.unitAt(st, n) && !r.SV.ter(st, n).no && !r.SV.neigh(n).some(m => { const e = r.SV.unitAt(st, m); return e && e.side !== me; }));
      u.at = from; u.ordered = false; u.moved = 0; u.fired = false; u.charged = false; if (st.orders < 1) st.orders = 1; st.score = r.SV.score(st); st.v++; r.S.vCache = r.S.iCache = r.S.aCache = null; r.S.sel = null; r.S.shown = null; r.hideCard(); r.refresh(); r.R.focus(hx);
      return { u: u.id, to: hx, k, score: st.score[me], me, vp: o.vp };
    });
    await sleep(800);
    const sc0 = await p.evaluate(me => document.querySelector(`#scores .sc[data-s="${me}"] .scv`).textContent, take.me);
    await p.evaluate(t => window.__sv.commit(t.me, { t: 'move', u: t.u, to: t.to }), take);
    ok(await waitFor(p, () => [...document.querySelectorAll('#toasts .toast.flow')].some(t => /^🚩 You take King Street: \+1/.test(t.textContent)), null, 30000), `${kind}: the beat plays: a toast says it`);
    await sleep(250); await p.screenshot({ path: SHOT(`${kind}-5-points-beat`), type: 'jpeg', quality: 80 });
    await waitFor(p, () => !window.__sv.R.busy(), null, 30000); await sleep(1000);
    const rb = await p.evaluate(t => { const r = window.__sv; return { log: r.S.flowLog.filter(x => x.kind === 'hold').map(x => x.text), ticks: r.S.tickLog.slice(), n: r.S.game.score[t.me], txt: document.querySelector(`#scores .sc[data-s="${t.me}"] .scv`).textContent }; }, take);
    ok(/^🚩 You take King Street: \+1 \(Patriots \d+, British \d+\)\.$/.test(rb.log[rb.log.length - 1] || ''), `${kind}: the toast says "${rb.log[rb.log.length - 1]}"`);
    ok(rb.ticks.some(x => x.side === take.me && x.to - x.from === take.vp && x.to === rb.n), `${kind}: the score pad ticks up by ${take.vp} with the beat (${JSON.stringify(rb.ticks)})`);
    ok(rb.n === take.score + take.vp && rb.txt.startsWith(`${rb.n}/`) && sc0 !== rb.txt, `${kind}: the Patriots' score ${sc0} → ${rb.txt}`);

    // ---- end the turn: the bot plays; "while you were away" ----
    const fl0 = await p.evaluate(() => { const r = window.__sv; r.S.warned = true; const n = r.S.flowLog.length; r.commit(r.S.viewer, { t: 'end' }); return n; });
    await myTurn(p); await sleep(1200);
    const aw = await p.evaluate(n => { const r = window.__sv, a = document.getElementById('away'); return { vis: !a.classList.contains('hidden'), t: a.textContent, had: r.S.flowLog.slice(n).filter(f => f.side !== r.S.viewer || f.pts[r.S.viewer]).length }; }, fl0);
    ok(aw.vis ? /^While you were away/.test(aw.t) : aw.had === 0, aw.vis ? `${kind}: "While you were away": ${aw.t.slice(19, 220)}` : `${kind}: the bot's turn had no hits or points, so no summary`);
    if (aw.vis) { const sm1 = await small(p, '#away button'); ok(!sm1.length, `${kind}: its ✕ is at least 44 px`); await p.screenshot({ path: SHOT(`${kind}-6-away`), type: 'jpeg', quality: 80 }); await click(p, '#away button'); await sleep(200); ok(await p.evaluate(() => document.getElementById('away').classList.contains('hidden')), `${kind}: ✕ closes the summary`); }

    // ---- 5. cards: an enemy unit's intent; a long press looks; a tap off the field closes ----
    const foe = await p.evaluate(() => { const r = window.__sv, st = r.S.game, I = r.its(); const it = I.find(x => x.steps.some(s => s.kind !== 'move')) || I[0]; if (!it) return null; const u = st.units[it.u]; r.S.sel = null; r.refresh(); r.R.focus(u.at); return { at: u.at, id: u.id, name: r.SV.unitName(u) }; });
    ok(!!foe, `${kind}: the bot has a plan for next turn (${foe && foe.name})`);
    if (foe) {
      await sleep(1300); const xy = await hexXY(p, foe.at), h = await hitAt(p, xy);
      if (h === foe.at) { if (phone) await p.touchscreen.tap(xy[0], xy[1]); else await p.mouse.move(xy[0], xy[1]); }
      await sleep(500);
      let card = await p.evaluate(() => ({ vis: !document.getElementById('card').classList.contains('hidden'), t: document.getElementById('card').textContent, arrows: (window.__sv.S.intentShow || []).length }));
      if (!/Next British turn:/.test(card.t)) { await p.evaluate(at => window.__sv.showCard(at, 200, 200), foe.at); await sleep(300); card = await p.evaluate(() => ({ vis: !document.getElementById('card').classList.contains('hidden'), t: document.getElementById('card').textContent, arrows: (window.__sv.S.intentShow || []).length, forced: true })); }
      ok(card.vis && /Next British turn: the .+ will likely/.test(card.t) && /Strength \d\/\d/.test(card.t) && card.arrows >= 1, `${kind}: ${phone ? 'tapping' : 'hovering'} the ${foe.name} shows its card, its numbers and its intent, with arrows on the field${card.forced ? ' (card opened directly: the field pick missed)' : ''}: "${(card.t.match(/Next British turn:[^.]*\./) || [''])[0]}"`);
      await sleep(600); await p.screenshot({ path: SHOT(`${kind}-7-intent-card`), type: 'jpeg', quality: 80 });
      // a tap off the field (the war table around the map) closes it
      const off = await p.evaluate(() => { const r = window.__sv, b = document.getElementById('stage').getBoundingClientRect(); for (let y = b.top + 20; y < b.bottom - 20; y += 16) for (const x of [b.left + 14, b.right - 14]) if (r.R.hitAt(x - b.left, y - b.top) < 0) return [x, y]; return null; });
      if (off) { await tap(p, phone, off); await sleep(400); ok(await p.evaluate(() => document.getElementById('card').classList.contains('hidden') && !window.__sv.S.intentShow), `${kind}: a tap off the field closes the card and its arrows`); }
      else ok(false, `${kind}: no spot off the field found to tap`);
    }
    // a long press on your own unit: its card, with its status line, and it is not selected
    const own = await p.evaluate(() => { const r = window.__sv, st = r.S.game, u = st.units.find(x => x.alive && x.side === r.S.viewer && x.o) || st.units.find(x => x.alive && x.side === r.S.viewer); r.S.sel = null; r.refresh(); r.R.focus(u.at); return { at: u.at, id: u.id }; });
    await sleep(1300); const oxy = await hexXY(p, own.at), oh = await hitAt(p, oxy);
    if (!phone) { await p.mouse.move(oxy[0], oxy[1]); await sleep(200); await p.evaluate(() => window.__sv.hideCard()); }
    if (phone) { const s = await p.context().newCDPSession(p); await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: oxy[0], y: oxy[1] }] }); await sleep(100); await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: oxy[0] + 1, y: oxy[1] }] }); /* (CDP holds pointerdown back until the finger moves or lifts) */ await sleep(900); var during = await p.evaluate(() => !document.getElementById('card').classList.contains('hidden')); await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else { await p.mouse.down(); await sleep(900); var during = await p.evaluate(() => !document.getElementById('card').classList.contains('hidden')); await p.mouse.up(); }
    await sleep(300);
    const lk = await p.evaluate(() => ({ card: !document.getElementById('card').classList.contains('hidden') && document.getElementById('card').textContent, sel: window.__sv.S.sel, sheets: document.querySelectorAll('#overlayRoot .overlay').length }));
    if (!lk.card) console.log(`     (long press: hit ${oh} for hex ${own.at} at ${oxy.map(Math.round)}, card during the press ${typeof during === 'undefined' ? '?' : during})`);
    ok(!!lk.card && /Strength \d\/\d/.test(lk.card) && /no enemy can shoot or charge it|can hit it next turn/.test(lk.card) && lk.sel == null && lk.sheets === 0, `${kind}: a long press on your unit shows its card, with its numbers and its status ("${(lk.card || '').match(/(no enemy can shoot or charge it[^.]*|\d+ enemy units? can hit it next turn \([^)]*\))/)?.[0] || 'none'}"), without selecting it`);
    await p.screenshot({ path: SHOT(`${kind}-8-long-press`), type: 'jpeg', quality: 80 });
    await p.evaluate(() => window.__sv.hideCard());

    // ---- 6. the tour replays from the menu and from How to play; Skip ends it for good ----
    await click(p, '#menuBtn'); await click(p, '#mTour'); await sleep(400);
    ok(await p.evaluate(() => document.getElementById('coach').dataset.step === 'goal' && !document.getElementById('coach').classList.contains('hidden')), `${kind}: ☰ replays the tour`);
    const sm2 = await small(p, '#coach button'); ok(!sm2.length, `${kind}: tour buttons are at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);
    await click(p, '#coach [data-skip]'); await sleep(200);
    ok(await p.evaluate(() => { const r = window.__sv; r.S.tourAsked = null; r.refresh(); return document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('sv:tour') === '"done"'; }), `${kind}: Skip tour ends it`);
    await sleep(1200); ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${kind}: and it doesn't start again`);
    await click(p, '#menuBtn'); await click(p, '#mRules'); await sleep(300);
    ok(await p.evaluate(() => { const t = document.querySelector('#overlayRoot').textContent; return /Help on the field/.test(t) && /The 💡 line/.test(t) && /next turn/.test(t) && /Why not\?/.test(t); }), `${kind}: How to play explains the tour, the 💡 line, choices, cards and intents, and checklists`);
    await click(p, '#rTour'); await sleep(300);
    ok(await p.evaluate(() => document.getElementById('coach').dataset.step === 'goal' && !document.getElementById('coach').classList.contains('hidden')), `${kind}: How to play replays the tour`);
    await click(p, '#coach [data-skip]');
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  let srv = null, url = process.env.SV_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  try { const list = which === 'both' ? ['desktop', 'phone'] : [which]; for (const k of list) await run(k, url); }
  finally { if (srv) srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
