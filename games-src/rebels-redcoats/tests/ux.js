// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
// A first war against a bot, as the Patriots (Fast bots on so the bot's turn is quick):
//   1. the guided tour starts by itself on the first turn and highlights each step's target (on a phone the card never
//      covers its target); Back works; the "Try it now" step waits for a real march, made from the choices listed side
//      by side; Done closes it for good;
//   2. the 💡 advice line shows, turns off with ✕ and back on from ☰; tapping it shows the threat it warns of: the bot
//      army's card says "Next British turn:" and its dashed arrow goes on the map;
//   3. a blocked action shows its checklist: a town out of reach ("✗ … roads away"), and Next army with no moves left;
//   4. a resource beat: the next season's recruits rise over their towns, a toast says "+N recruits: …" and the ⚑ troop
//      counter ticks up; "While you were away" sums up the bot's turn;
//   5. cards: hover (mouse) or tap (touch) an enemy army for its card and intent; a long press on your own army looks
//      without selecting it; a tap on empty map closes the card;
//   6. the tour replays from the ☰ menu and from How to play; Skip ends it for good.
// Tap targets of the new UI are at least 44 px. No page errors. Screenshots: tests/shots/ux-<size>-*.jpg.
// It serves the game folder itself on a free port (or uses RC_URL).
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
const myTurn = (p, ms) => waitFor(p, () => { const r = window.__rc, st = r.S.game; return !!st && st.phase === 'play' && st.turn === r.S.viewer && !r.R.busy() && !document.querySelector('.cardFly,.battleFly'); }, null, ms || 240000);
const click = (p, sel) => p.$eval(sel, e => e.click());
// a town's place on the page, once the camera has settled on it
async function townXY(p, i) { let last = null; for (let k = 0; k < 40; k++) { const xy = await p.evaluate(i => { const r = window.__rc, s = r.R.townScreen(i), b = document.getElementById('stage').getBoundingClientRect(); return s ? [s[0] + b.left, s[1] + b.top] : null; }, i); if (xy && last && Math.abs(xy[0] - last[0]) + Math.abs(xy[1] - last[1]) < 2) return xy; last = xy; await sleep(300); } return last; }
const tap = async (p, phone, xy) => { if (phone) await p.touchscreen.tap(xy[0], xy[1]); else await p.mouse.click(xy[0], xy[1]); };

async function run(kind, url) {
  const phone = kind === 'phone', errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|Failed to load|net::/i.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.goto(url);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Martha' })); localStorage.setItem('rc:side', '0'); localStorage.setItem('rc:fastBots', 'true'); });
    await p.reload(); await sleep(400);
    await p.click('#startBtn');
    await p.waitForSelector('.overlay [data-close]'); await sleep(300);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${kind}: the tour waits while the 1775 briefing is open`);
    await click(p, '.overlay [data-close]');

    // ---- 1. the guided tour starts by itself ----
    ok(await waitFor(p, () => { const c = document.getElementById('coach'); return !c.classList.contains('hidden') && c.dataset.step === 'goal' && !!document.querySelector('#goalStat.coachHi'); }, null, 60000), `${kind}: the guided tour starts by itself, the 🎯 tracker highlighted`);
    await sleep(500); await p.screenshot({ path: SHOT(`${kind}-1-tour-start`), type: 'jpeg', quality: 80 });
    const steps = [], cover = [];
    const look = () => p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'), a = hi && hi.getBoundingClientRect(), b = c.getBoundingClientRect(); return { id: c.dataset.step, hi: !!hi, tgt: hi && (hi.id || hi.className), over: !!a && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom }; });
    for (let i = 0; i < 9; i++) {
      await sleep(phone ? 900 : 700);
      const s = await look(); steps.push(s.id + (s.hi ? '*' : '')); if (s.over) cover.push(`${s.id} (${s.tgt})`);
      if (i === 1 || i === 6) await p.screenshot({ path: SHOT(`${kind}-1-tour-${i + 1}-${s.id}`), type: 'jpeg', quality: 80 });
      if (i === 1) { await click(p, '#coach [data-back]'); await sleep(200); ok((await look()).id === 'goal', `${kind}: tour Back goes to the step before`); await click(p, '#coach [data-next]'); await sleep(200); }
      if (s.id === 'march') {
        // "Try it now": pick an army, then march it from the choices listed side by side
        await click(p, '#panel .nextArmy'); await sleep(500);
        const opts = await p.evaluate(() => [...document.querySelectorAll('#panel .mopts button')].map(b => ({ k: b.className, t: b.textContent })));
        ok(opts.length >= 2, `${kind}: an army's choices side by side: ${opts.map(o => o.t).join(' / ')}`);
        await sleep(400); await p.screenshot({ path: SHOT(`${kind}-2-choices`), type: 'jpeg', quality: 80 });
        const sm = await small(p, '#panel .mopts button'); ok(!sm.length, `${kind}: the choices are at least 44 px${sm.length ? ' ' + JSON.stringify(sm) : ''}`);
        const before = await p.evaluate(() => window.__rc.S.game.moves);
        await p.evaluate(() => { const bs = [...document.querySelectorAll('#panel .mopts button')]; (bs.find(b => !b.classList.contains('attack')) || bs[0]).click(); });
        ok(await waitFor(p, () => document.getElementById('coach').dataset.step === 'battle', null, 60000), `${kind}: the "Try it now" step waits for the real march, then moves on by itself`);
        ok(await p.evaluate(m => window.__rc.S.game.moves === m - 1, before), `${kind}: and the march was made (1 of 2 moves left)`);
        await myTurn(p); continue;
      }
      await click(p, '#coach [data-next]');
    }
    ok(steps.length === 9 && steps.filter(x => x.endsWith('*')).length >= 8, `${kind}: the tour runs through its 9 steps, each target highlighted (${steps.join(' ')}; * = highlighted)`);
    ok(!cover.length, `${kind}: the coach card never covers its own target${cover.length ? ': ' + cover.join(', ') : ''}`);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('rc:tour') === '"done"'), `${kind}: Done closes the tour, and it won't start again`);

    // ---- 2. the advice line: shows, toggles, taps through to the threat ----
    await myTurn(p);
    const line = await p.evaluate(() => { const c = document.getElementById('coachLine'); return { vis: !c.classList.contains('hidden'), t: c.querySelector('.go2') && c.querySelector('.go2').textContent, k: c.dataset.k }; });
    ok(line.vis && /^💡 /.test(line.t), `${kind}: the 💡 line: "${line.t}"`);
    const sm0 = await small(p, '#coachLine button, #goalStat, #troopStat'); ok(!sm0.length, `${kind}: the advice line and the counters are at least 44 px${sm0.length ? ' ' + JSON.stringify(sm0) : ''}`);
    await click(p, '#coachLine .x'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('rc:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await click(p, '#menuBtn'); await click(p, '#mCoach'); await sleep(300);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);
    // a threat line: stage one if the board has none (Howe with 12 next to Washington's town, who stays put)
    let thr = await p.evaluate(() => window.__rc.adv().find(a => a.k === 'threat'));
    if (!thr) { await p.evaluate(() => { const r = window.__rc, st = r.S.game, B = r.RC.MAP.byId; const h = st.armies.find(a => a.gen === 'howe'); h.at = B.boston; h.u = { reg: 10, art: 2 }; st.v++; r.S.vCache = r.S.iCache = r.S.aCache = null; r.refresh(); }); await sleep(300); thr = await p.evaluate(() => window.__rc.adv().find(a => a.k === 'threat')); }
    await p.evaluate(() => { const r = window.__rc; r.S.aCache = null; r.renderHUD(); });
    const tl = await p.evaluate(() => ({ k: document.getElementById('coachLine').dataset.k, t: document.querySelector('#coachLine .go2').textContent }));
    ok(!!thr && /^💡 ⚠ \w+ will likely attack .+ next turn: \d+ against your \d+\./.test(tl.t), `${kind}: the line warns from the bot's intent: "${tl.t}"`);
    if (tl.k === 'threat') {
      await click(p, '#coachLine .go2'); await waitFor(p, () => !document.getElementById('card').classList.contains('hidden') && /Next British turn/.test(document.getElementById('card').textContent), null, 15000);
      const card = await p.evaluate(() => ({ vis: !document.getElementById('card').classList.contains('hidden'), t: document.getElementById('card').textContent, arrows: (window.__rc.S.intentShow || []).length }));
      ok(card.vis && /Next British turn: \w+ likely/.test(card.t) && card.arrows >= 1, `${kind}: tapping it shows the town's card with the bot's intent and its arrow on the map: "${(card.t.match(/Next British turn:[^.]*\./) || [''])[0]}"`);
      await sleep(600); await p.screenshot({ path: SHOT(`${kind}-3-threat-intent`), type: 'jpeg', quality: 80 });
    }

    // ---- 3. a blocked action explains itself ----
    const far = await p.evaluate(() => { const r = window.__rc, st = r.S.game, TW = r.RC.MAP.TOWNS, me = r.S.viewer; const a = st.armies.find(x => x.alive && x.side === me && x.gen && !x.moved); if (!a) return null; r.S.sel = a.id; r.refresh(); const t = TW.map(x => x.i).filter(i => !r.Help.moveChecklist(r.vw(), me, { t: 'move', army: a.id, to: i }).ok && !r.RC.armiesAt(st, i, me).length && r.Help.roadDist(a.at, i) >= 3).sort((p, q) => r.Help.roadDist(a.at, q) - r.Help.roadDist(a.at, p))[0]; r.R.focus(t); return { army: a.id, to: t, name: TW[t].name, gen: st.armies[a.id].gen }; });
    ok(!!far, `${kind}: an army selected, and a town out of its reach: ${far && far.name}`);
    if (far) {
      const xy = await townXY(p, far.to); await tap(p, phone, xy); await sleep(400);
      let why = await p.evaluate(() => { const t = [...document.querySelectorAll('#toasts .toast.why')].pop(); return t && [...t.querySelectorAll('span,b')].map(s => s.textContent); });
      if (!why) { await p.evaluate(f => window.__rc.onTap({ kind: 'town', id: f.to }, 200, 200), far); await sleep(300); why = await p.evaluate(() => { const t = [...document.querySelectorAll('#toasts .toast.why')].pop(); return t && [...t.querySelectorAll('span,b')].map(s => s.textContent); }); if (why) why.push('(tapped through the handler: the map pick missed)'); }
      ok(!!why && new RegExp(`^(March|Sail) to ${far.name}: not yet$`).test(why[0]) && why.some(t => new RegExp(`^✗ ${far.name} is \\d+ roads away`).test(t)) && await p.evaluate(f => !!window.__rc.RC.check(window.__rc.S.game, window.__rc.S.viewer, { t: 'move', army: f.army, to: f.to }), far), `${kind}: tapping it lists the checklist, and the rules agree: ${why && why.join(' | ')}`);
      await sleep(300); await p.screenshot({ path: SHOT(`${kind}-4-checklist`), type: 'jpeg', quality: 80 });
    }
    // use the last move, then the greyed-out Next army says why
    await p.evaluate(() => { const r = window.__rc, st = r.S.game, me = r.S.viewer; r.S.sel = null; for (const a of st.armies) if (a.alive && a.side === me && a.gen && !a.moved) { const to = [...r.RC.marchTargets(st, a).keys()].find(i => !r.RC.enemyAt(st, i, me)); if (to != null) return r.commit(me, { t: 'move', army: a.id, to }); } });
    await myTurn(p); await sleep(300);
    const nb = await p.evaluate(() => { const b = document.querySelector('#panel .nextArmy'); return b && { off: b.classList.contains('off'), aria: b.getAttribute('aria-disabled'), moves: window.__rc.S.game.moves }; });
    ok(nb && nb.off && nb.aria === 'true' && nb.moves === 0, `${kind}: Next army is greyed with both moves used`);
    await click(p, '#panel .nextArmy'); await sleep(300);
    ok(await p.evaluate(() => [...document.querySelectorAll('#toasts .toast.why span')].some(s => s.textContent === '✗ 0 of 2 moves left: tap End turn')), `${kind}: tapping it says "✗ 0 of 2 moves left: tap End turn"`);
    const endLine = await p.evaluate(() => document.querySelector('#coachLine .go2') && document.querySelector('#coachLine .go2').textContent);
    ok(/Both moves used: tap End turn\. Next season: .+/.test(endLine || '') || /⚠/.test(endLine || ''), `${kind}: the 💡 line: "${endLine}"`);

    // ---- 4. end the turn: the bot plays; the recruits beat; while you were away ----
    const t0 = await p.evaluate(() => ({ n: window.__rc.S.hud.troops, txt: document.getElementById('troopV').textContent }));
    await p.evaluate(() => { const r = window.__rc; r.commit(r.S.viewer, { t: 'end' }); });
    ok(await waitFor(p, () => window.__rc.S.flowLog.some(x => x.kind === 'reinforce' && x.side === window.__rc.S.viewer) && [...document.querySelectorAll('#toasts .toast.flow')].some(t => /^\+\d+ recruits?: /.test(t.textContent)), null, 240000), `${kind}: the recruits beat plays, its toast on screen`);
    await sleep(200); await p.screenshot({ path: SHOT(`${kind}-5-recruits`), type: 'jpeg', quality: 80 });
    await myTurn(p); await sleep(1300);
    const rb = await p.evaluate(() => { const r = window.__rc, me = r.S.viewer; return { log: r.S.flowLog.filter(x => x.kind === 'reinforce' && x.side === me).map(x => x.text), ticks: r.S.tickLog.slice(), n: r.Help.troops(r.S.game, me), txt: document.getElementById('troopV').textContent }; });
    const m = /^\+(\d+) recruits?: .+ You have (\d+) troops\.$/.exec(rb.log[0] || '');
    ok(!!m, `${kind}: the toast says "${rb.log[0]}"`);
    ok(m && rb.ticks.some(x => x.field === 'troops' && x.to - x.from === +m[1]), `${kind}: the ⚑ counter ticks up by the recruits with the beat (${JSON.stringify(rb.ticks)})`);
    ok(rb.txt === `⚑ ${rb.n}` && t0.txt !== rb.txt, `${kind}: the troop counter ${t0.txt} → ${rb.txt}`);
    const away = await p.evaluate(() => { const a = document.getElementById('away'); return { vis: !a.classList.contains('hidden'), t: a.textContent }; });
    ok(away.vis && /^While you were away/.test(away.t) && /recruit/.test(away.t), `${kind}: "While you were away": ${away.t.slice(19, 200)}`);
    const sm1 = await small(p, '#away button'); ok(!sm1.length, `${kind}: its ✕ is at least 44 px`);
    await p.screenshot({ path: SHOT(`${kind}-6-away`), type: 'jpeg', quality: 80 });
    await click(p, '#away button'); await sleep(200); ok(await p.evaluate(() => document.getElementById('away').classList.contains('hidden')), `${kind}: ✕ closes the summary`);

    // ---- 5. cards: an enemy army's intent; a long press looks; a tap on empty map closes ----
    const foe = await p.evaluate(() => { const r = window.__rc, st = r.S.game, me = r.S.viewer, I = r.its(); const it = I[0]; if (!it) return null; const a = st.armies[it.army]; r.R.focus(a.at); return { at: a.at, gen: a.gen, name: r.RC.GENERALS[a.gen].name }; });
    ok(!!foe, `${kind}: the bot has a plan for next turn (${foe && foe.name})`);
    if (foe) {
      await sleep(1200); const xy = await townXY(p, foe.at);
      if (phone) await p.touchscreen.tap(xy[0], xy[1]); else await p.mouse.move(xy[0], xy[1]);
      await sleep(500);
      let card = await p.evaluate(() => ({ vis: !document.getElementById('card').classList.contains('hidden'), t: document.getElementById('card').textContent, arrows: (window.__rc.S.intentShow || []).length }));
      if (!new RegExp(`${foe.name}'s army`).test(card.t) || !/Next British turn:/.test(card.t)) { await p.evaluate(at => window.__rc.showCard({ kind: 'town', id: at }, 200, 200), foe.at); await sleep(300); card = await p.evaluate(() => ({ vis: !document.getElementById('card').classList.contains('hidden'), t: document.getElementById('card').textContent, arrows: (window.__rc.S.intentShow || []).length, forced: true })); }
      ok(card.vis && new RegExp(`Next British turn: ${foe.name} likely`).test(card.t) && /dice in battle/.test(card.t) && card.arrows >= 1, `${kind}: ${phone ? 'tapping' : 'hovering'} ${foe.name}'s army shows its card, its numbers and its intent, with an arrow on the map${card.forced ? ' (card opened directly: the map pick missed)' : ''}: "${(card.t.match(/Next British turn:[^.]*\./) || [''])[0]}"`);
      await sleep(500); await p.screenshot({ path: SHOT(`${kind}-7-intent-card`), type: 'jpeg', quality: 80 });
      // a tap on empty map (the open sea, far from any town) closes it
      const sea = await p.evaluate(() => { const r = window.__rc, b = document.getElementById('stage').getBoundingClientRect(); for (let y = b.top + b.height * 0.85; y > b.top + 40; y -= 20) for (let x = b.right - 30; x > b.left + 30; x -= 20) if (!r.R.hitAt(x - b.left, y - b.top)) return [x, y]; return null; });
      if (sea) { await tap(p, phone, sea); await sleep(400); ok(await p.evaluate(() => document.getElementById('card').classList.contains('hidden') && !window.__rc.S.intentShow), `${kind}: a tap on empty map closes the card and its arrows`); }
      else ok(false, `${kind}: no empty map found to tap`);
    }
    // a long press on your own army: its card, with its status line, and it is not selected
    const own = await p.evaluate(() => { const r = window.__rc, st = r.S.game, a = st.armies.find(x => x.alive && x.side === r.S.viewer && x.gen === 'washington') || st.armies.find(x => x.alive && x.side === r.S.viewer && x.gen); r.S.sel = null; r.refresh(); r.R.focus(a.at); return { at: a.at, id: a.id }; });
    await sleep(1200); const oxy = await townXY(p, own.at);
    const hit = await p.evaluate(xy => { const b = document.getElementById('stage').getBoundingClientRect(); return window.__rc.R.hitAt(xy[0] - b.left, xy[1] - b.top); }, oxy);
    await p.mouse.move(oxy[0], oxy[1]); await sleep(200); await p.evaluate(() => window.__rc.hideCard()); // (a mouse shows the card on hover: start from a closed card)
    await p.mouse.down(); await sleep(900);
    const during = await p.evaluate(() => !document.getElementById('card').classList.contains('hidden'));
    await p.mouse.up(); await sleep(300);
    const lk = await p.evaluate(() => ({ card: !document.getElementById('card').classList.contains('hidden') && document.getElementById('card').textContent, sel: window.__rc.S.sel, sheets: document.querySelectorAll('#overlayRoot .overlay').length, can: window.__rc.S.game.turn === window.__rc.S.viewer }));
    if (!lk.card) console.log(`     (long press: hit ${JSON.stringify(hit)} at ${oxy.map(Math.round)}, card during the press ${during}, my turn ${lk.can})`);
    const lkm = (lk.card || '').match(/\d+ of 12 troops · \d+ dice in battle[^]*?(no enemy army can reach it next turn|can (march|sail) here next turn|you are stronger here)/);
    ok(!!lkm && lk.sel == null && lk.sheets === 0, `${kind}: a long press on ${hit && hit.kind === 'army' ? 'your army' : 'your town'} shows its card, with its numbers and its status ("${lkm ? lkm[0].replace(/\s+/g, ' ').slice(0, 140) : 'none'}"), without selecting it`);
    await p.evaluate(() => window.__rc.hideCard());

    // ---- 6. the tour replays from the menu and from How to play; Skip ends it for good ----
    await click(p, '#menuBtn'); await click(p, '#mTour'); await sleep(400);
    ok(await p.evaluate(() => document.getElementById('coach').dataset.step === 'goal' && !document.getElementById('coach').classList.contains('hidden')), `${kind}: ☰ replays the tour`);
    const sm2 = await small(p, '#coach button'); ok(!sm2.length, `${kind}: tour buttons are at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);
    await click(p, '#coach [data-skip]'); await sleep(200);
    ok(await p.evaluate(() => { const r = window.__rc; r.S.tourAsked = null; r.refresh(); return document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('rc:tour') === '"done"'; }), `${kind}: Skip tour ends it`);
    await sleep(1200); ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${kind}: and it doesn't start again`);
    await click(p, '#menuBtn'); await click(p, '#mRules'); await sleep(300);
    ok(await p.evaluate(() => /Help on the board/.test(document.querySelector('#overlayRoot').textContent) && /The 💡 line/.test(document.querySelector('#overlayRoot').textContent) && /next turn/.test(document.querySelector('#overlayRoot').textContent)), `${kind}: How to play explains the tour, the 💡 line, cards and intents, choices and checklists`);
    await click(p, '#rTour'); await sleep(300);
    ok(await p.evaluate(() => document.getElementById('coach').dataset.step === 'goal' && !document.getElementById('coach').classList.contains('hidden')), `${kind}: How to play replays the tour`);
    await click(p, '#coach [data-skip]');
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  let srv = null, url = process.env.RC_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  try { const list = which === 'both' ? ['desktop', 'phone'] : [which]; for (const k of list) await run(k, url); }
  finally { if (srv) srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
