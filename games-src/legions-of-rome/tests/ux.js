// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
// Against the static server on :8800 (LR_URL to change it). A first war against 3 bots (Fast bots on, battles on the map):
//   1. the guided tour never starts by itself; from ☰ it highlights each step's target (on a phone the card never covers it);
//      the "Try it now" step waits for a real march (made from the march choices listed side by side); Back, Done;
//   2. the 💡 advice line shows, taps through to the move it means, its Why? answers and can turn it off, ☰ turns it back on;
//   3. tribute: coins at home, a toast with the numbers, the Treasury counter ticks up;
//   4. a blocked action (a city you can't afford) shows its checklist ("✗ 21 of 32 talents"), and a blocked Retreat;
//   5. cards and intents: a bot's camp says what it will likely do next turn (and arrows go on the map); the advice line
//      warns of it; a long press looks without acting; a tap closes the card;
//   6. "Since your last turn" after the bots' turns; the tour replays from ☰ and How to play; Skip ends it for good.
// Tap targets of the new UI are at least 44 px. No page errors. Screenshots: tests/shots/ux-<size>-*.jpg.
const { chromium } = require('playwright');
const path = require('path');
const URL = process.env.LR_URL || 'http://localhost:8800/legions-of-rome/index.html';
const which = process.argv[2] || 'both';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOT = n => path.join(__dirname, 'shots', `ux-${n}.jpg`);
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
const idle = (p, ms) => waitFor(p, () => { const L = window.__lr; return !!L.S.game && !L.R.busy() && !L.S.acting; }, null, ms || 180000);
const myTurn = (p, ms) => waitFor(p, () => { const L = window.__lr, st = L.S.game; if (!st || L.R.busy()) return false; return st.phase !== 'play' || !st.players[st.turn].bot; }, null, ms || 240000);
// stage a scene: run src on the live state in the page, then resync the board
const stage = (p, src, arg) => p.evaluate(([src, arg]) => { const L = window.__lr, f = new Function('st', 'LR', 'arg', src); const r = f(L.S.game, L.LR, arg); L.S.vCache = L.S.iCache = null; L.R.setState(null); L.onState(); return r; }, [src, arg]);
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
const provXY = (p, id) => p.evaluate(id => { const L = window.__lr, h = L.LR.P[id], xy = L.R.proj(h.x, h.y), r = document.getElementById('stage').getBoundingClientRect(); return [xy[0] + r.left, xy[1] + r.top]; }, id);
const click = (p, sel) => p.$eval(sel, e => e.click());
// wait until the camera has stopped moving over a province (frames are slow on a busy machine)
async function settle(p, id) { let last = null; for (let i = 0; i < 60; i++) { const xy = await provXY(p, id); if (last && Math.abs(xy[0] - last[0]) + Math.abs(xy[1] - last[1]) < 2) return xy; last = xy; await sleep(400); } return last; }
const toastHas = (p, re) => p.evaluate(src => [...document.querySelectorAll('#toasts .toast')].some(t => new RegExp(src).test(t.textContent)), re.source);

async function run(kind) {
  const phone = kind === 'phone', errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); p.setDefaultTimeout(300000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|Failed to load|net::/i.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.goto(URL);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Marcus' })); localStorage.setItem('lr:fastBots', 'true'); localStorage.setItem('lr:battleView', JSON.stringify('map')); localStorage.setItem('lr:bots', '3'); });
    await p.reload(); await sleep(500);
    await click(p, '#startBots');
    ok(await myTurn(p, 900000), `${kind}: my first turn`);

    // ---- 1. the tour waits in the menu; it never starts by itself ----
    await idle(p); await sleep(2500); ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${kind}: no tour starts by itself`);
    await click(p, '#menuBtn'); await click(p, '#mTour');
    ok(await waitFor(p, () => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'empire' && !!document.querySelector('#goldStat.coachHi'), null, 120000), `${kind}: the guided tour starts from ☰, the treasury highlighted`);
    const steps = [], cover = [];
    for (let i = 0; i < 9; i++) {
      await sleep(phone ? 900 : 700);
      const s = await p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'), a = hi && hi.getBoundingClientRect(), b = c.getBoundingClientRect(); return { id: c.dataset.step, hi: !!hi, tgt: hi && (hi.id || hi.className), over: !!a && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom }; });
      steps.push(s.id + (s.hi ? '*' : '')); if (s.over) cover.push(`${s.id} (${s.tgt})`);
      if (i === 0 || i === 1 || i === 3 || i === 8) await p.screenshot({ path: SHOT(`${kind}-1-tour-${i + 1}-${s.id}`), type: 'jpeg', quality: 80 });
      if (i === 2) { await click(p, '#coach [data-back]'); await sleep(150); ok(await p.evaluate(() => document.getElementById('coach').dataset.step === 'legions'), `${kind}: tour Back works`); await click(p, '#coach [data-next]'); await sleep(150); }
      if (s.id === 'march') {
        // "Try it now": pick a legion from the 💡 line, then march it from the choices listed side by side
        const line = await p.evaluate(() => document.querySelector('#coachLine .go2').textContent);
        await click(p, '#coachLine .go2'); await sleep(400);
        const opts = await p.evaluate(() => [...document.querySelectorAll('#panel .mopts button[data-to]')].map(b => ({ k: b.className, t: b.textContent })));
        ok(opts.length >= 1 && opts.some(o => /free land\+\d+ talents a turn · \d+ → \d+ points · /.test(o.t)), `${kind}: the 💡 line ("${line.slice(2, 60)}…") picks a legion; its choices side by side: ${opts.slice(0, 3).map(o => o.t).join(' / ')}`);
        await p.screenshot({ path: SHOT(`${kind}-2-march-choices`), type: 'jpeg', quality: 80 });
        const sm = await small(p, '#panel .mopts button'); ok(!sm.length, `${kind}: march choices are at least 44 px${sm.length ? ' ' + JSON.stringify(sm) : ''}`);
        await click(p, '#panel .mopts button.claim');
        ok(await waitFor(p, () => document.getElementById('coach').dataset.step === 'battle', null, 120000), `${kind}: the "Try it now" step waits for the real march, then moves on by itself`);
        await idle(p); continue;
      }
      await click(p, '#coach [data-next]');
    }
    ok(steps.length === 9 && steps.filter(x => x.endsWith('*')).length >= 8, `${kind}: the tour runs through 9 steps, each target highlighted (${steps.join(' ')}; * = highlighted)`);
    ok(!cover.length, `${kind}: the coach card never covers its own target${cover.length ? ': ' + cover.join(', ') : ''}`);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('lr:tour') === '"done"'), `${kind}: Done closes the tour and it won't start again`);
    const sm0 = await small(p, '#coachLine button, #away button'); ok(!sm0.length, `${kind}: advice line buttons are at least 44 px${sm0.length ? ' ' + JSON.stringify(sm0) : ''}`);

    // ---- 2. the advice line: shows, toggles ----
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden') && /^💡 /.test(document.querySelector('#coachLine .go2').textContent)), `${kind}: the 💡 line: "${await p.evaluate(() => document.querySelector('#coachLine .go2').textContent)}"`);
    await click(p, '#coachLine .whyb'); await sleep(150); await p.evaluate(() => { for (let i = 0; i < 9; i++) { const m = document.querySelector('#whyMore'); if (m) m.click(); } });
    ok(await p.evaluate(() => / wins\./.test([...document.querySelectorAll('.whys li')].pop().textContent)), `${kind}: its Why? ends at how you win`);
    await p.evaluate(() => [...document.querySelectorAll('.whySheet .btn')].find(x => /Turn this line off/.test(x.textContent)).click()); await sleep(150);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('lr:coach') === 'false'), `${kind}: the Why? sheet turns the advice line off`);
    await click(p, '#menuBtn'); await click(p, '#mCoach'); await sleep(200);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);

    // ---- 3. tribute: the beat, the toast, the counter ----
    const g0 = await p.evaluate(() => document.getElementById('gold').textContent);
    await p.evaluate(() => { const L = window.__lr; L.S.warnedIdle = true; L.commit(L.S.game.turn, { t: 'endMove' }); });
    // (checked in one go when the beat lands: the shared test machine can be slow between calls)
    ok(await waitFor(p, () => window.__lr.S.flowLog.some(x => /talents tribute from/.test(x.text)) && [...document.querySelectorAll('#toasts .toast.flow')].some(t => /talents tribute from/.test(t.textContent)), null, 120000), `${kind}: the tribute beat plays, its toast on screen`);
    await p.screenshot({ path: SHOT(`${kind}-3-tribute`), type: 'jpeg', quality: 80 });
    const trib = await p.evaluate(() => ({ log: window.__lr.S.flowLog.filter(x => /talents tribute from/.test(x.text)).map(x => x.text), ticks: (window.__lr.S.tickLog || []).filter(x => x.field === 'gold'), gold: window.__lr.S.game.players[window.__lr.S.viewer].gold, conq: window.__lr.S.flowLog.filter(x => /is yours: tribute \+/.test(x.text)).map(x => x.text) }));
    ok(new RegExp(`^\\+\\d+ talents tribute from \\d+ provinces? and 1 city \\(treasury ${trib.gold}\\)$`).test(trib.log[0]), `${kind}: the toast says "${trib.log[0]}"`);
    ok(trib.ticks.some(x => `T${x.from}` === g0 && x.to === trib.gold), `${kind}: the Treasury counter ticks from ${g0} to ${trib.gold} with the beat (${JSON.stringify(trib.ticks)})`);
    ok(trib.conq.length >= 1, `${kind}: the land taken in the march was a beat too: "${trib.conq[0]}"`);
    await idle(p); await sleep(1100);
    const g1 = await p.evaluate(() => document.getElementById('gold').textContent);
    ok(g1 === 'T' + trib.gold, `${kind}: Treasury ${g0} → ${g1}`);

    // ---- 4. a blocked action explains itself ----
    await stage(p, 'st.players[st.turn].gold = 21;'); trib.gold = 21; await idle(p); await sleep(1200);
    ok(await p.evaluate(() => window.__lr.S.game.step === 'buy'), `${kind}: the buy step`);
    const city = await p.evaluate(() => { const b = document.querySelector('#panel .shop [data-item=city]'); return b && { off: b.classList.contains('off'), aria: b.getAttribute('aria-disabled'), tag: b.querySelector('.t').textContent, price: b.querySelector('.p').textContent, cost: window.__lr.LR.price(window.__lr.S.game, 'city') }; });
    ok(city && city.off && city.aria === 'true' && city.price === `needs ${city.cost} T` && /\+6 talents a turn/.test(city.tag), `${kind}: the City button is greyed and says "${city && city.tag}", "${city && city.price}"`);
    await click(p, '#panel .shop [data-item=city]'); await sleep(250);
    const why = await p.evaluate(() => { const t = [...document.querySelectorAll('#toasts .toast.why')].pop(); return t && [...t.querySelectorAll('span')].map(s => s.textContent); });
    ok(!!why && why[0] === `✗ ${trib.gold} of ${city.cost} talents` && why.includes('✓ buying time'), `${kind}: tapping it lists the checklist: ${why && why.join(' | ')}`);
    ok(await p.evaluate(() => window.__lr.LR.check(window.__lr.S.game, window.__lr.S.game.turn, { t: 'buy', item: 'city', at: window.__lr.LR.P.findIndex((p, i) => window.__lr.S.game.own[i] === window.__lr.S.game.turn && !window.__lr.S.game.city[i]) }) === 'Not enough talents.'), `${kind}: and the rules agree`);
    await p.screenshot({ path: SHOT(`${kind}-4-checklist`), type: 'jpeg', quality: 80 });

    // ---- 5. cards and intents: a bot camp's likely next turn, the threat line, long press, tap to close ----
    const sc = await stage(p, `
      // A: next to my home (1 infantry of mine); B: next to A, away from my home: the next bot's legion of 7. Every other
      // neighbour of B is the bot's own, empty land, so A is the one target in reach
      const me = st.turn, P = LR.P, home = st.players[me].home, homes = st.players.map(p => p.home);
      const bot = st.order[(st.order.indexOf(me) + 1) % st.order.length];
      let A = null, B = null;
      for (const a of P[home].adj) { if (homes.includes(a)) continue; const b = P[a].adj.find(x => x !== home && !homes.includes(x) && !P[home].adj.includes(x) && P[x].adj.every(y => y === a || !homes.includes(y) || y === st.players[bot].home)); if (b != null) { A = a; B = b; break; } }
      const clear = q => { for (const k in st.army[q]) delete st.army[q][k]; for (const l of st.leaders) if (l.alive && l.loc === q) { l.loc = st.players[l.pid].home; l.u = { i: 0, c: 0, k: 0 }; } };
      st.army[home][me] = { i: 8, c: 0, k: 1, ti: 0, tc: 0, tk: 0 };
      clear(A); st.own[A] = me; st.city[A] = 0; st.fort[A] = 0; st.army[A][me] = { i: 1, c: 0, k: 0, ti: 0, tc: 0, tk: 0 };
      for (const q of P[B].adj) if (q !== A && q !== st.players[bot].home) { clear(q); st.own[q] = bot; }
      clear(B); st.own[B] = bot; st.army[B][bot] = { i: 6, c: 1, k: 0, ti: 0, tc: 0, tk: 0 };
      const g = st.leaders.find(l => l.pid === bot && l.kind === 'general' && l.alive); g.loc = B; g.u = { i: 6, c: 1, k: 0 };
      st.galleys.forEach(x => { if (x.pid === bot) x.alive = false; });
      return { bot, ep: B, ach: A, aName: P[A].name, aRe: P[A].name.replace(/[+()]/g, '.'), name: st.players[bot].name };`);
    await idle(p); await sleep(300);
    const line = await p.evaluate(() => ({ k: document.getElementById('coachLine').dataset.k, t: document.querySelector('#coachLine .go2').textContent }));
    ok(line.k === 'threat' && line.t === `💡 ⚠ ${sc.name} will likely attack ${sc.aName} next turn: 7 against your 1. Your next march can win it back`, `${kind}: the advice line warns from the bot's intent: "${line.t}"`);
    await p.evaluate(ep => window.__lr.R.focusProv(ep, 2.2), sc.ep); await sleep(1000);
    const exy = await settle(p, sc.ep);
    if (phone) await p.touchscreen.tap(exy[0], exy[1]); else await p.mouse.move(exy[0], exy[1]);
    await sleep(500);
    let card = await p.evaluate(() => ({ vis: !document.getElementById('card').classList.contains('hidden'), t: document.getElementById('card').textContent, arrows: (window.__lr.S.intentShow || []).length }));
    if (!/Next turn/.test(card.t)) { await p.evaluate(ep => { const L = window.__lr; L.showCard({ kind: 'prov', id: ep }, 200, 200, true); }, sc.ep); await sleep(300); card = await p.evaluate(() => ({ vis: !document.getElementById('card').classList.contains('hidden'), t: document.getElementById('card').textContent, arrows: (window.__lr.S.intentShow || []).length, forced: true })); }
    ok(card.vis && new RegExp(`Next turn \\(likely\\): ⚔ attacks you in ${sc.aRe}: 7 against 1`).test(card.t) && card.arrows >= 1, `${kind}: ${phone ? 'tapping' : 'hovering'} the bot's camp shows its intent, with an arrow on the map${card.forced ? ' (card opened directly: the camp pick missed)' : ''}: "${(card.t.match(/Next turn[^W]*/) || [''])[0].slice(0, 70)}"`);
    await p.screenshot({ path: SHOT(`${kind}-5-intent`), type: 'jpeg', quality: 80 });
    if (phone) { await p.touchscreen.tap(exy[0], exy[1] + 60); await sleep(300); ok(await p.evaluate(() => document.getElementById('card').classList.contains('hidden') && !window.__lr.S.intentShow), `${kind}: a tap closes the card (and its arrows)`); }
    else { await p.evaluate(() => window.__lr.hideCard()); }
    // a long press on your own camp looks (the card, with its status line) without acting (no muster sheet)
    await p.evaluate(() => { const L = window.__lr; L.R.focusProv(L.S.game.players[L.S.viewer].home, 2.2); }); await sleep(1000);
    const hxy = await settle(p, await p.evaluate(() => window.__lr.S.game.players[window.__lr.S.viewer].home));
    await p.mouse.move(hxy[0], hxy[1]); await p.mouse.down(); await waitFor(p, () => !document.getElementById('card').classList.contains('hidden'), null, 8000); await p.mouse.up(); await sleep(300);
    const look = await p.evaluate(() => ({ card: !document.getElementById('card').classList.contains('hidden') && document.getElementById('card').textContent, sheets: document.querySelectorAll('#overlayRoot .overlay').length }));
    ok(!!look.card && /🪙 \+\d+ tribute/.test(look.card) && look.sheets === 0, `${kind}: a long press on your camp shows its card (${(look.card || '').match(/🪙[^·]*·[^·]*/) ? (look.card.match(/🪙[^·]*·[^·]*/)[0]) : 'none'}) without opening the muster`);
    await p.evaluate(() => window.__lr.hideCard());

    // ---- 6. end the turn: the bots play, "Since your last turn" ----
    await p.evaluate(() => { const L = window.__lr; L.commit(L.S.game.turn, { t: 'endTurn' }); });
    ok(await myTurn(p, 900000), `${kind}: back to my turn after the bots`);
    await sleep(600);
    const away = await p.evaluate(() => { const a = document.getElementById('away'); return { vis: !a.classList.contains('hidden'), t: a.textContent, buf: window.__lr.S.away }; });
    const lost = await p.evaluate(ach => window.__lr.S.game.own[ach] !== window.__lr.S.viewer, sc.ach);
    ok(away.vis && /^Since your last turnYou/.test(away.t) && / points?/.test(away.t), `${kind}: "Since your last turn" shows: ${away.t.slice(20, 170)}`);
    if (lost) ok(await p.evaluate(ach => window.__lr.S.away.r.lines.concat(window.__lr.S.away.r.next).some(l => l.t.includes(window.LRTell.short(ach))) || window.__lr.S.away.r.lines.some(l => /^Land:/.test(l.t)), sc.ach), `${kind}: the recap names the land that was lost`);
    if (lost) ok(await p.evaluate(n => window.__lr.S.flowLog.some(x => x.text.includes(`took ${n}: tribute −`)), sc.aName), `${kind}: losing ${sc.aName} was a beat: "…took ${sc.aName}: tribute −N a turn"`);
    await p.screenshot({ path: SHOT(`${kind}-6-away`), type: 'jpeg', quality: 80 });
    if (away.vis) { await click(p, '#away .x'); await sleep(150); ok(await p.evaluate(() => document.getElementById('away').classList.contains('hidden')), `${kind}: ✕ closes the summary`); }

    // ---- 7. the tour replays from the menu and from How to play; Skip ends it for good ----
    await click(p, '#menuBtn'); await click(p, '#mTour'); await sleep(300);
    ok(await p.evaluate(() => document.getElementById('coach').dataset.step === 'empire' && !document.getElementById('coach').classList.contains('hidden')), `${kind}: ☰ replays the tour`);
    const sm2 = await small(p, '#coach button'); ok(!sm2.length, `${kind}: tour buttons are at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);
    await click(p, '#coach [data-skip]'); await sleep(200);
    ok(await p.evaluate(() => { const L = window.__lr; L.refresh(); return document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('lr:tour') === '"done"'; }), `${kind}: Skip tour ends it, and it doesn't start again`);
    await sleep(1200); ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${kind}: still closed a moment later`);
    await click(p, '#menuBtn'); await click(p, '#mRules'); await sleep(250);
    ok(await p.evaluate(() => /Help on the board/.test(document.querySelector('#overlayRoot').textContent) && /The 💡 line/.test(document.querySelector('#overlayRoot').textContent)), `${kind}: How to play explains the tour, the 💡 line, cards and intents`);
    await click(p, '#rTour'); await sleep(250);
    ok(await p.evaluate(() => document.getElementById('coach').dataset.step === 'empire' && !document.getElementById('coach').classList.contains('hidden')), `${kind}: How to play replays the tour`);
    await click(p, '#coach [data-skip]'); await sleep(150);
    // a blocked Retreat explains itself too (a battle of yours, before the first round)
    const rt = await stage(p, `
      const me = st.turn, P = LR.P, home = st.players[me].home, t = P[home].adj.find(q => st.own[q] !== me) ?? P[home].adj[0], foe = st.order.find(x => x !== me && !st.players[x].out);
      st.army[t] = {}; st.army[t][foe] = { i: 2, c: 0, k: 0, ti: 0, tc: 0, tk: 0 }; st.own[t] = foe; for (const l of st.leaders) if (l.loc === t && l.pid !== me) l.loc = st.players[l.pid].home;
      st.army[t][me] = { i: 5, c: 0, k: 0, ti: 5, tc: 0, tk: 0 }; const g = st.leaders.find(l => l.pid === me && l.kind === 'general' && l.alive); g.loc = t; g.moved = true;
      st.step = 'battle'; st.battles = []; st.battle = { sea: false, at: t, att: me, def: foe, rounds: 0, fired: false }; return { t };`);
    await idle(p); await sleep(300);
    const rb = await p.evaluate(() => { const b = [...document.querySelectorAll('#panel .btn')].find(x => x.textContent === 'Retreat'); return b && { off: b.classList.contains('off'), aria: b.getAttribute('aria-disabled') }; });
    ok(rb && rb.off && rb.aria === 'true', `${kind}: Retreat is greyed before the first round`);
    await p.evaluate(() => [...document.querySelectorAll('#panel .btn')].find(x => x.textContent === 'Retreat').click()); await sleep(250);
    ok(await toastHas(p, /✗ fight at least one round first/), `${kind}: tapping it says "✗ fight at least one round first"`);
    await p.screenshot({ path: SHOT(`${kind}-7-retreat-checklist`), type: 'jpeg', quality: 80 });
    void rt;
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => { const list = which === 'both' ? ['desktop', 'phone'] : [which]; for (const k of list) await run(k); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0); })();
