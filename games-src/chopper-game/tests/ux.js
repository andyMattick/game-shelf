// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
// A first battle against one bot:
//   1. the guided tour starts by itself on the first turn and highlights each step's target (on a phone the card never
//      covers its target); Back works; "Try it now" moves on by itself when you give an order; Skip ends it for good;
//   2. the 💡 advice line shows with numbers; tapping it picks the unit it names and shows that unit's choices side by
//      side; ✕ turns it off and the ☰ menu turns it back on;
//   3. cards: hovering (mouse) or tapping a rival unit shows its card with "Next <fleet> turn:" and an arrow on the
//      board; a long press looks without picking; tapping empty space closes the card;
//   4. a blocked action explains itself: a square the picked unit can't reach, and the greyed Fire button;
//   5. a resource beat: a hit shows its toast with the numbers, the rival's ⚓ counter waits for the beat then ticks
//      down, and the battle log keeps it;
//   6. "While you were away" at the start of the next turn; the tour replays from the menu and from How to play.
// Tap targets in the new UI are at least 44 px; no page errors. Screenshots: tests/shots/ux-<size>-*.jpg.
// It serves the game folder itself on a free port (or uses SS_URL).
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
// visible elements of the new UI smaller than 44 px
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
const myTurn = (p, ms) => waitFor(p, () => { const { S, R } = window.__ss, st = S.game; return st && st.phase === 'play' && st.turn === S.viewer && !R.busy() && !S.acting && !document.querySelector('.overlay'); }, null, ms || 180000);
const lastChk = p => p.evaluate(() => [...document.querySelectorAll('#toasts .toast.chk')].map(t => t.innerText).pop() || '');

async function run(kind, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::|supabase/i.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); localStorage.setItem('ss:fastBots', 'true'); });
    await p.reload(); await p.addInitScript(() => { window.SS_TEST_SPEED = 0.3; }); await p.evaluate(() => { window.SS_TEST_SPEED = 0.3; });
    await p.click('#startBots');

    // ---- 1. the guided tour starts by itself in a first game ----
    ok(await waitFor(p, () => { const c = document.getElementById('coach'); return !c.classList.contains('hidden') && c.dataset.step === 'goal'; }, null, 60000), `${kind}: the guided tour starts by itself in a first game`);
    ok(await p.evaluate(() => !!document.querySelector('#fleets.coachHi')), `${kind}: step 1 highlights the fleet chips (shields and units)`);
    await sleep(500); await p.screenshot({ path: SHOT(`${kind}-1-tour-start`), type: 'jpeg', quality: 80 });
    const seen = [], covered = [];
    const look = async () => p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'); let cover = false; if (hi) { const a = c.getBoundingClientRect(), r = hi.getBoundingClientRect(); cover = a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom; } return { id: c.dataset.step, hi: !!hi, cover, hidden: c.classList.contains('hidden') }; });
    const note = s => { seen.push(s.id + (s.hi ? '*' : '')); if (s.cover) covered.push(s.id); };
    let s = await look(); note(s);
    await p.click('#coach [data-next]'); await sleep(200); s = await look(); note(s);
    ok(s.id === 'layers' && await p.evaluate(() => document.getElementById('gauge').classList.contains('coachHi')), `${kind}: step 2 highlights the depth gauge`);
    await p.click('#coach [data-back]'); await sleep(150); ok((await look()).id === 'goal', `${kind}: Back goes to the step before`);
    await p.click('#coach [data-next]'); await sleep(150);
    for (let i = 0; i < 3; i++) { await p.click('#coach [data-next]'); await sleep(200); s = await look(); note(s); }
    ok(s.id === 'try' && s.hi && /Try it now/.test(await p.textContent('#coach')), `${kind}: step 5 says "Try it now"`);
    if (kind === 'phone') await p.screenshot({ path: SHOT(`${kind}-1b-tour-try`), type: 'jpeg', quality: 80 });
    // the real action, through the board's own tap handler: pick a unit, then tap one of its blue or red squares
    const mv = await p.evaluate(() => { const { S, SS } = window.__ss, st = S.game; let a = SS.botAction(st, S.viewer); if (a.t !== 'move') a = SS.legal(st, S.viewer).find(q => q.t === 'move'); return { u: a.u, x: a.x, y: a.y }; });
    await p.evaluate(m => { const { S, onTap } = window.__ss, u = S.game.units[m.u]; onTap({ unit: u, x: u.x, y: u.y, inside: true }); }, mv); await sleep(300);
    ok(await p.evaluate(() => window.__ss.S.sel != null && !document.getElementById('opts').classList.contains('hidden')), `${kind}: picking a unit shows its choices side by side`);
    await p.evaluate(m => window.__ss.onTap({ unit: null, x: m.x, y: m.y, inside: true }), mv);
    ok(await waitFor(p, () => document.getElementById('coach').dataset.step === 'hq', null, 8000), `${kind}: giving the order moves the tour on by itself (to "hq")`);
    s = await look(); note(s);
    for (let i = 0; i < 3; i++) { await p.click('#coach [data-next]'); await sleep(200); s = await look(); note(s); }
    ok(s.id === 'advice', `${kind}: the last step is the 💡 line`);
    ok(seen.length === 9 && seen.filter(x => x.endsWith('*')).length >= 8, `${kind}: the tour's 9 steps, each highlighting its target (${seen.join(' ')}; * = highlighted)`);
    ok(!covered.length, `${kind}: the coach card never covers its own target${covered.length ? ' (covered: ' + covered.join(', ') + ')' : ''}`);
    const sm0 = await small(p, '#coach button');
    ok(!sm0.length, `${kind}: tour buttons are at least 44 px${sm0.length ? ' ' + JSON.stringify(sm0) : ''}`);
    await p.click('#coach [data-skip]'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('ss:tour') === '"done"'), `${kind}: Skip tour ends it, and it won't start again`);

    // ---- 2. the advice line, and the choices for the unit it names ----
    await myTurn(p);
    const line = await p.evaluate(() => { const c = document.getElementById('coachLine'); return !c.classList.contains('hidden') && c.textContent; });
    ok(!!line && /^💡 /.test(line) && /\d/.test(line), `${kind}: the advice line shows with numbers: "${(line || '').slice(0, 130)}"`);
    const adv = await p.evaluate(() => { const { S, Help } = window.__ss; return Help.advice(Help.view(S.game, S.viewer), S.viewer)[0]; });
    await p.click('#coachLine .go2'); await sleep(600);
    const picked = await p.evaluate(() => ({ sel: window.__ss.S.sel, opts: [...document.querySelectorAll('#opts .ch')].map(b => b.textContent) }));
    ok(adv.u != null && picked.sel === adv.u, `${kind}: tapping it picks the unit it names (unit ${adv.u})`);
    ok(picked.opts.length >= 1 && picked.opts.every(t => /✓|⚠/.test(t)), `${kind}: its choices, side by side with their risk: ${picked.opts.join(' | ')}`);
    const sm1 = await small(p, '#opts .ch, #coachLine button, #fireBtn, #endTurn');
    ok(!sm1.length, `${kind}: the choices, advice and dock buttons are at least 44 px${sm1.length ? ' ' + JSON.stringify(sm1) : ''}`);
    await p.screenshot({ path: SHOT(`${kind}-2-advice-and-choices`), type: 'jpeg', quality: 80 });
    await p.evaluate(() => { const { S, refresh } = window.__ss; S.sel = null; refresh(); });
    await p.click('#coachLine .x'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('ss:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await p.click('#menuBtn'); await p.click('#mCoach'); await sleep(250);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);

    // ---- 3. cards and intents ----
    const tgt = await p.evaluate(() => { const { S, Help } = window.__ss, I = Help.intents(Help.view(S.game, S.viewer), S.viewer); const i = I.find(q => q.kind === 'move') || I[0]; return i ? { u: i.u, text: i.text } : null; });
    if (tgt) {
      const sp = await p.evaluate(id => { const { R } = window.__ss, q = R.unitScreen && R.unitScreen(id), r = document.getElementById('cv').getBoundingClientRect(); return q ? { x: r.left + q[0], y: r.top + q[1] } : null; }, tgt.u);
      if (kind === 'desktop' && sp) { await p.mouse.move(sp.x, sp.y); await sleep(500); }
      if (kind === 'phone' && sp) { await p.touchscreen.tap(sp.x, sp.y); await sleep(500); }
      let card = await p.evaluate(() => document.getElementById('unitCard').innerText);
      const real = /Next .+ turn:/.test(card);
      if (!real) { await p.evaluate(id => { const { S, onHover } = window.__ss, u = S.game.units[id]; onHover({ unit: u, x: u.x, y: u.y, inside: true }); }, tgt.u); await sleep(300); card = await p.evaluate(() => document.getElementById('unitCard').innerText); }
      ok(/Next Red Fleet turn: its .+ likely/.test(card), `${kind}: ${kind === 'desktop' ? 'hovering' : 'tapping'} a rival unit${real ? '' : ' (by its hook)'} shows its card with what it will do next turn: "${(card.match(/Next .*/) || [''])[0].slice(0, 110)}"`);
      ok(await p.evaluate(() => (window.__ss.R.marks || []).length > 0), `${kind}: and an arrow on the board for it`);
      await sleep(400); await p.screenshot({ path: SHOT(`${kind}-3-card-and-intent`), type: 'jpeg', quality: 80 });
      if (kind === 'desktop') { await p.mouse.move(5, 5); await sleep(200); }
      await p.evaluate(() => window.__ss.onHover(null));
    } else ok(false, `${kind}: no rival intent to show`);
    // a long press looks without picking; tapping empty space closes the card
    await p.evaluate(() => { const { S, onTap } = window.__ss, u = S.game.units.find(q => q.alive && q.owner === S.viewer && !q.acted); onTap({ unit: u, x: u.x, y: u.y, inside: true }, true); });
    ok(await p.evaluate(() => window.__ss.S.sel == null && document.getElementById('unitCard').dataset.card === 'unit'), `${kind}: a long press on my unit shows its card without picking it`);
    await p.evaluate(() => { const { S, onTap } = window.__ss, st = S.game; let c = null; for (let y = 3; y < 8 && !c; y++) for (let x = 0; x < st.w; x++) if (![0, 1, 2, 3].some(L => window.__ss.SS.unitAt(st, x, y, L)) && !window.__ss.SS.hqAt(st, x, y)) { c = { x, y }; break; } onTap({ unit: null, x: c.x, y: c.y, inside: true }); });
    ok(await p.evaluate(() => document.getElementById('unitCard').dataset.card === 'fleet'), `${kind}: tapping empty water closes the card (back to the fleet status)`);

    // ---- 4. blocked actions explain themselves ----
    const blk = await p.evaluate(() => {
      const { S, SS, onTap } = window.__ss, st = S.game, u = st.units.find(q => q.alive && q.owner === S.viewer && !q.acted && q.type === 'sub') || st.units.find(q => q.alive && q.owner === S.viewer && !q.acted);
      onTap({ unit: u, x: u.x, y: u.y, inside: true });
      let far = null; for (let y = 0; y < SS.H && !far; y++) for (let x = 0; x < st.w; x++) if (Math.max(Math.abs(x - u.x), Math.abs(y - u.y)) >= 5 && ![0, 1, 2, 3].some(L => SS.unitAt(st, x, y, L))) { far = { x, y }; break; }
      return { u: u.id, type: SS.NAME[u.type], far };
    });
    await sleep(200);
    // the greyed Fire button: tap it anyway and it says why
    const fire = await p.evaluate(() => { const b = document.getElementById('fireBtn'); return { shown: !b.classList.contains('hidden'), off: b.classList.contains('off'), aria: b.getAttribute('aria-disabled') }; });
    if (fire.shown && fire.off) { await p.click('#fireBtn', { force: true }); await sleep(200); const t = await lastChk(p); ok(/can't fire/.test(t) && /✗ nothing to hit at/.test(t) && /✓/.test(t), `${kind}: the greyed Fire button shows its checklist: "${t.replace(/\n/g, ' / ')}"`); await p.screenshot({ path: SHOT(`${kind}-4a-fire-checklist`), type: 'jpeg', quality: 80 }); }
    else ok(fire.shown && fire.aria === 'false', `${kind}: Fire is shown for the picked unit (it has a target: ${JSON.stringify(fire)})`);
    await p.evaluate(f => window.__ss.onTap({ unit: null, x: f.x, y: f.y, inside: true }), blk.far); await sleep(250);
    const chk = await lastChk(p);
    await p.screenshot({ path: SHOT(`${kind}-4b-blocked-checklist`), type: 'jpeg', quality: 80 });
    ok(new RegExp(`Can't move your ${blk.type} to [A-I]\\d+`).test(chk) && /✗ \d+ squares away: \w+ move [23]/.test(chk), `${kind}: a square out of reach shows the checklist: "${chk.replace(/\n/g, ' / ')}"`);
    ok(await p.evaluate(u => window.__ss.S.game.units[u].acted === false, blk.u), `${kind}: and gives no order`);

    // ---- 5. a resource beat: a hit lands, with a toast, and the counter ticks down when it lands ----
    await myTurn(p);
    const staged = await p.evaluate(() => {
      const { S, SS, refresh } = window.__ss, st = S.game, me = S.viewer, rv = st.players.find(q => q.id !== me).id;
      for (const m of st.units.filter(q => q.alive && q.owner === me && !q.acted)) {
        const prey = st.units.find(q => q.alive && q.owner === rv && q.type === SS.PREY[m.type]); if (!prey) continue;
        const cell = SS.reach(st, m).find(([x, y]) => !SS.unitAt(st, x, y, SS.LAYER[prey.type]) && (prey.type !== 'sub' || st.map[y][x] === 'w') && (prey.type !== 'hover' || !SS.hqAt(st, x, y)) && !SS.unitAt(st, x, y, SS.LAYER[m.type]));
        if (!cell) continue;
        prey.x = cell[0]; prey.y = cell[1]; S.lastState = null; refresh(); // stage: put the rival's prey where my unit can reach it
        return { m: m.id, x: cell[0], y: cell[1], rv, n: st.units.filter(q => q.alive && q.owner === rv).length, name: st.players[rv].name };
      }
      return null;
    });
    if (staged) {
      await sleep(400);
      await p.evaluate(() => { window.__chipSeen = []; clearInterval(window.__ck); window.__bumped = 0; window.__ck = setInterval(() => { const c = [...document.querySelectorAll('#fleets .fchip:not(.me) .stat')].map(e => e.textContent).join(' '); if (window.__chipSeen[window.__chipSeen.length - 1] !== c) window.__chipSeen.push(c); if (document.querySelector('#fleets .fchip:not(.me) .stat.bump')) window.__bumped++; }, 30); });
      await p.evaluate(m => { const { S, onTap } = window.__ss, u = S.game.units[m.m]; onTap({ unit: u, x: u.x, y: u.y, inside: true }); onTap({ unit: null, x: m.x, y: m.y, inside: true }); }, staged);
      const during = await p.evaluate(() => ({ busy: window.__ss.R.busy(), chips: document.querySelector('#fleets .fchip:not(.me)').textContent }));
      ok(await waitFor(p, () => window.__ss.S.flowLog.some(f => f.key === 'units'), null, 30000), `${kind}: the hit's beat lands`);
      const fl = await p.evaluate(() => { const { S } = window.__ss, f = S.flowLog.filter(q => q.key === 'units').pop(); return { text: f.text, toasts: [...document.querySelectorAll('#toasts .toast.flow')].map(t => t.textContent), log: S.game.log.slice(-4).map(l => l.t) }; });
      await sleep(150); await p.screenshot({ path: SHOT(`${kind}-5-hit-beat`), type: 'jpeg', quality: 80 });
      ok(fl.text.startsWith(`🎯 +1 hit: your `) && fl.text.endsWith(`(${staged.name} ⚓ ${staged.n - 1})`), `${kind}: the note has the numbers: "${fl.text}"`);
      ok(fl.toasts.some(t => t.startsWith('🎯 +1 hit')), `${kind}: the note is on screen as a toast`);
      ok(fl.log.some(l => /🎯 .+ (zaps|blasts|depth-charges|fires a missile at) /.test(l)), `${kind}: the battle log keeps it ("${fl.log.find(l => /🎯/.test(l))}")`);
      await sleep(1200);
      const seq = await p.evaluate(() => { clearInterval(window.__ck); return { seen: window.__chipSeen, bumped: window.__bumped }; });
      ok(during.busy && seq.seen.length >= 2 && seq.seen[0].includes(`⚓ ${staged.n}`) && seq.seen[seq.seen.length - 1].includes(`⚓ ${staged.n - 1}`) && seq.bumped > 0, `${kind}: the rival's ⚓ counter waits for the beat, then ticks down with a pulse (${seq.seen.join(' → ')})`);
    } else ok(false, `${kind}: could not stage a hit`);

    // ---- 6. while you were away; the tour comes back from the menu and How to play ----
    await myTurn(p);
    await p.evaluate(() => { const { S, commit } = window.__ss; commit(S.viewer, { t: 'end' }); });
    ok(await waitFor(p, () => { const { S, R } = window.__ss, st = S.game; return st.turn === S.viewer && st.round >= 2 && !R.busy(); }, null, 240000), `${kind}: the bot's turn plays, and it's my turn again`);
    await sleep(400);
    const away = await p.evaluate(() => { const a = document.getElementById('away'); return !a.classList.contains('hidden') && a.innerText; });
    ok(!!away && /While you were away/.test(away) && /Red Fleet|Your HQ|You lost/.test(away), `${kind}: "While you were away" sums up the bot's turn: "${(away || '').replace(/\n/g, ' / ').slice(0, 200)}"`);
    await p.screenshot({ path: SHOT(`${kind}-6-while-you-were-away`), type: 'jpeg', quality: 80 });
    const sm2 = await small(p, '#away button');
    ok(!sm2.length, `${kind}: its close button is at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);
    await p.click('#away h5 button'); await sleep(150); ok(await p.evaluate(() => document.getElementById('away').classList.contains('hidden')), `${kind}: ✕ closes it`);
    await p.click('#menuBtn'); await p.click('#mTour'); await sleep(250);
    ok(await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal'), `${kind}: the tour replays from the ☰ menu`);
    await p.click('#coach [data-skip]'); await sleep(150);
    await p.click('#topbar [data-open="rules"]'); await sleep(250);
    ok(await p.evaluate(() => /Help on screen/.test(document.getElementById('overlayRoot').textContent) && /💡 line/.test(document.getElementById('overlayRoot').textContent)), `${kind}: How to play explains the help on screen`);
    await p.click('#rTour'); await sleep(250);
    ok(await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal'), `${kind}: How to play replays the tour`);
    await p.click('#coach [data-skip]'); await sleep(150);
    // a fresh game doesn't start the tour again
    await p.evaluate(() => { const { S, startLocal } = window.__ss; startLocal(S.game.players.map(q => ({ name: q.name, team: q.team, bot: q.bot })), true); });
    await sleep(2500);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${kind}: a new battle doesn't start the tour again`);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  let srv = null, url = process.env.SS_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  try { for (const k of which === 'both' ? ['desktop', 'phone'] : [which]) await run(k, url); } finally { if (srv) srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
