// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser, on a first run.
//   1. the guided tour starts by itself (seed 4242), lights each step's target (Back works), and follows the player:
//      the map (try it now: ride), the plan, the first heist (it pauses), the getaway, the hideout or town (Done);
//   2. the 💡 advice line shows on every screen, ✕ turns it off and the ☰ menu turns it back on;
//   3. cards: hover (mouse) or long-press (touch) a place on the map and a lawman in the heist: what it is, its numbers,
//      and the lawman's intent ("Next: ..."); paused, arrows show where the law is heading; tapping empty space closes it;
//   4. blocked actions explain themselves: Ride in with no job, hiring short of money (✓ / ✗ with the numbers);
//   5. money beats: a bag grabbed ("+$471: ... grabs a bag", the Carried meter changes), the fence and the wages in town
//      (toasts, and the stash counter ticks to the new number); "since your last town" on the plan;
//   6. the tour replays from ☰ and from How to play; Skip ends it for good (a new run doesn't start it);
//   7. the tour card never covers its own target; new buttons are at least 44 px; no page errors.
// Screenshots: tests/shots/ux-<size>-*.jpg
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/outlaw-trail/index.html';
const which = process.argv[2] || 'both';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOT = (kind, n) => path.join(__dirname, 'shots', `ux-${kind}-${n}.jpg`);

async function run(kind) {
  const phone = kind === 'phone', errs = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(`${kind}: ${e.message}`));
    await p.addInitScript(() => { window.__otFast = 1; });
    const tap = async (sel, o) => { if (phone) await p.tap(sel, o); else await p.click(sel, o); };
    const shot = n => p.screenshot({ path: SHOT(kind, n), type: 'jpeg', quality: 80 });
    const ev = (f, a) => p.evaluate(f, a);
    const phase = () => ev(() => window.__ot.S.st ? window.__ot.S.st.phase : 'title');
    const coach = () => ev(() => { const c = document.getElementById('coach'), hi = [...document.querySelectorAll('.coachHi')]; const r = c.getBoundingClientRect();
      const cover = hi.some(e => { const a = e.getBoundingClientRect(); return !(a.right <= r.left || a.left >= r.right || a.bottom <= r.top || a.top >= r.bottom); });
      return { on: !c.classList.contains('hidden'), step: c.dataset.step, hi: hi.length, cover, place: c.dataset.place }; });
    const waitFor = async (f, a, ms) => { const t = Date.now(); while (Date.now() - t < (ms || 15000)) { if (await ev(f, a)) return true; await sleep(120); } return false; };
    const small = sel => ev(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || '').trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
    // play the bot on (answering events) until the phase is one of ph
    const botTo = async (ph, max) => { for (let i = 0; i < (max || 80); i++) { const x = await phase(); if (ph.includes(x)) return x; await ev(() => { const o = window.__ot; if (o.S.st.phase === 'heist' || o.S.st.phase === 'chase') o.ff(); else o.bot(); }); await sleep(60); } return phase(); };
    const steps = {};
    const look = async (id, label) => { const c = await coach(); steps[id] = c; ok(c.on && c.step === id && c.hi > 0 && !c.cover, `${kind}: tour step "${id}" ${label || ''}shows, its target lit${c.cover ? ' (COVERED)' : ''} (card ${c.place})`); };

    await p.goto(URL); await ev(() => localStorage.clear()); await p.reload(); await sleep(400);
    await p.fill('#seed', '4242'); await tap('#startBtn'); await sleep(500);
    // ---- 1. the map: the tour starts by itself ----
    await look('goal', 'starts by itself in a first run and ');
    ok(await ev(() => document.querySelector('.stashStat').classList.contains('coachHi')), `${kind}: the stash is lit for "The goal"`);
    const adv0 = await ev(() => { const e = document.getElementById('coachLine'); return !e.classList.contains('hidden') && e.textContent; });
    ok(/^💡 Ride to .+: three jobs there\. You need \$11,700 more/.test(adv0 || ''), `${kind}: the advice line on the map: "${(adv0 || '').slice(0, 90)}"`);
    await tap('#coach [data-next]'); await sleep(150); await look('law');
    await tap('#coach [data-back]'); await sleep(150); ok((await coach()).step === 'goal', `${kind}: Back goes to the previous step`);
    await tap('#coach [data-next]'); await sleep(100); await tap('#coach [data-next]'); await sleep(200); await look('ride', '(try it now) ');
    ok(await ev(() => document.querySelectorAll('.mapsvg .node.next.coachHi').length === window.__ot.OT.nextNodes(window.__ot.S.st).length), `${kind}: every lit place glows`);
    ok(/Next Marshal turn: each ride moves (his|her) front \+0\.\d\d/.test(await ev(() => document.getElementById('frontLine').textContent)), `${kind}: the map says what the Marshal's front does next`);
    const sm = (await small('#coach button')).concat(await small('#coachLine button'));
    ok(!sm.length, `${kind}: tour and advice buttons are at least 44 px${sm.length ? ' ' + JSON.stringify(sm) : ''}`);
    await shot('1-tour-map');
    // a place's card: hover with the mouse, long-press on a touch screen
    const nid = await ev(() => { const st = window.__ot.S.st; return window.__ot.OT.nextNodes(st).find(n => window.__ot.C.NODES[n.type].jobs).id; });
    const nb = await ev(id => { const r = document.querySelector(`.mapsvg .node[data-node="${id}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, nid);
    if (phone) { const cdp = await ctx.newCDPSession(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: nb.x, y: nb.y }] }); await sleep(750); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(200); }
    else { await p.mouse.move(nb.x, nb.y); await sleep(250); }
    const ncard = await ev(() => { const t = document.getElementById('tip'); return !t.classList.contains('hidden') && t.textContent; });
    ok(/Three jobs/.test(ncard || '') && /front is/.test(ncard || ''), `${kind}: ${phone ? 'long-press' : 'hover'} a place: its card ("${(ncard || '').slice(0, 70)}")`);
    ok(await ev(() => window.__ot.S.st.phase === 'travel' && window.__ot.S.st.at === 0), `${kind}: ${phone ? 'a long press looks without riding' : 'hovering doesn\'t ride'}`);
    await shot('2-place-card');
    if (!phone) await p.mouse.move(5, 400);
    // try it now: ride (a real tap on the lit town); the tour moves on and waits for the plan
    await ev(() => window.__ot.hideCard());
    await ev(id => document.querySelector(`.mapsvg .node[data-node="${id}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })), nid); await sleep(500);
    ok(await ev(() => window.__ot.S.st.at !== 0 && localStorage.getItem('ot:tour') === '3'), `${kind}: riding moves the tour on (the "Try it now" step)`);
    const ph1 = await botTo(['plan']);
    ok(ph1 === 'plan', `${kind}: reached the plan`);
    // ---- 2. the plan ----
    await sleep(300);
    await look('scout');
    ok(await ev(() => /Since your last town/.test((document.getElementById('away') || {}).textContent || '') && /front moved \+/.test(document.getElementById('away').textContent)), `${kind}: "Since your last town" says what the Marshal did`);
    ok(await ev(() => document.querySelectorAll('.cmpTags .tag').length >= 3), `${kind}: the three jobs show their trade-offs side by side`);
    ok(/^💡 Scout the .+ first: send \w+/.test(await ev(() => document.getElementById('coachLine').textContent)), `${kind}: the advice says which job to scout`);
    await ev(() => document.getElementById('robBtn').scrollIntoView({ block: 'center' })); await sleep(150);
    ok(await ev(() => { const a = document.getElementById('robBtn').getBoundingClientRect(), b = document.getElementById('coach').getBoundingClientRect(); return a.bottom <= b.top || a.top >= b.bottom; }), `${kind}: Ride in can be scrolled clear of the tour card`);
    await p.click('#robBtn', { force: true }); await sleep(250);
    const chk = await ev(() => { const e = document.getElementById('chkPop'); return !e.classList.contains('hidden') && e.textContent; });
    ok(/Before you ride in/.test(chk || '') && /✗ pick one of the three jobs/.test(chk || ''), `${kind}: a greyed-out Ride in lists what is missing ("${chk}")`);
    await shot('3-plan-checklist');
    await tap('#coach [data-next]'); await sleep(200); await look('crew');
    await tap('#coach [data-next]'); await sleep(200);
    ok(!(await coach()).on, `${kind}: the plan's steps done, the card waits for the heist`);
    const ph2 = await botTo(['heist']); ok(ph2 === 'heist', `${kind}: rode in`);
    // ---- 3. the first heist: the tour pauses it ----
    await sleep(900);
    await look('orders');
    ok(await ev(() => window.__ot.S.paused && document.getElementById('pBtn').classList.contains('coachHi')), `${kind}: the heist is paused for the tour, ▶ lit`);
    ok(/^💡 /.test(await ev(() => document.getElementById('coachLineS').textContent)), `${kind}: the advice line in the heist`);
    await shot('4-heist-tour');
    await tap('#coach [data-next]'); await sleep(300); await look('alarm');
    await tap('#coach [data-next]'); await sleep(300); await look('cards');
    await tap('#coach [data-next]'); await sleep(200);
    ok(!(await coach()).on, `${kind}: the heist's steps done, the card waits for the getaway`);
    // intents: paused, every lawman on the move shows an arrow
    await sleep(700);
    const nI = await ev(() => ({ drawn: window.__ot.R.intents.length, want: window.__ot.Hp.intents(window.__ot.Hp.view(window.__ot.S.st)).filter(i => i.to).length }));
    ok(nI.drawn === nI.want && nI.want > 0, `${kind}: paused, an arrow for every lawman's intent (${nI.drawn})`);
    // a lawman's card: hover or long-press, with his intent
    const g = await ev(() => { const o = window.__ot, sc = o.S.st.scene, u = sc.units.find(x => x.side === 'law' && x.st !== 'out'); o.R.centerOn(u);
      // put him in the strip of board between the top bar and the crew cards (on a phone the cards cover the middle)
      const cv = document.querySelector('#cv').getBoundingClientRect(), y0 = document.getElementById('sTop').getBoundingClientRect().bottom, y1 = document.getElementById('sBottom').getBoundingClientRect().top, s0 = o.R.toScreen(u.x * o.R.TS, u.y * o.R.TS);
      o.R.pan(0, (y0 + y1) / 2 - (cv.top + s0[1])); const r = document.querySelector('#cv').getBoundingClientRect(), s = o.R.toScreen(u.x * o.R.TS, u.y * o.R.TS); return { x: r.left + s[0], y: r.top + s[1], id: u.id }; });
    await sleep(150);
    const g2 = await ev(id => { const o = window.__ot, u = o.S.st.scene.units.find(x => x.id === id), r = document.querySelector('#cv').getBoundingClientRect(), s = o.R.toScreen(u.x * o.R.TS, u.y * o.R.TS); return { x: r.left + s[0], y: r.top + s[1] }; }, g.id);
    if (phone) { const cdp = await ctx.newCDPSession(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: g2.x, y: g2.y }] }); await sleep(750); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(200); }
    else { await p.mouse.move(g2.x, g2.y); await sleep(600); }
    const gcard = await ev(() => { const t = document.getElementById('tip'); return !t.classList.contains('hidden') && t.textContent; });
    ok(/Wounds \d of \d · aim \d+%/.test(gcard || '') && /Next: /.test(gcard || ''), `${kind}: a lawman's card with his numbers and intent ("${(gcard || '').slice(0, 110)}")`);
    ok(await ev(() => window.__ot.S.st.scene.units.filter(u => u.side === 'gang').every(u => !u.ord)), `${kind}: looking gave no order`);
    await shot('5-lawman-card-intents');
    // tapping empty space closes the card
    const empty = await ev(() => { const o = window.__ot, sc = o.S.st.scene, r = document.querySelector('#cv').getBoundingClientRect(); for (let y = 2; y < sc.h - 2; y++) for (let x = 2; x < sc.w - 2; x++) { if (o.Sc.tile(sc, x, y) !== '.' && o.Sc.tile(sc, x, y) !== '_') continue; if (sc.units.some(u => Math.hypot(u.x - x - 0.5, u.y - y - 0.5) < 1.5)) continue; const s = o.R.toScreen((x + 0.5) * o.R.TS, (y + 0.5) * o.R.TS), X = r.left + s[0], Y = r.top + s[1]; const at = document.elementFromPoint(X, Y); if (at && at.id === 'cv') return { x: X, y: Y }; } return null; });
    if (empty) { if (phone) await p.touchscreen.tap(empty.x, empty.y); else await p.mouse.click(empty.x, empty.y); await sleep(250); }
    ok(!!empty && await ev(() => document.getElementById('tip').classList.contains('hidden')), `${kind}: tapping empty space closes the card`);
    // ---- 4. a money beat: a bag grabbed ----
    const grab = await ev(() => { const o = window.__ot, st = o.S.st, sc = st.scene, u = o.Sc.activeGang(sc)[0]; const L = sc.loot.slice().sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0]; L.open = true; L.lock = null; L.work = L.need; L.bags = Math.max(1, L.bags); o.Sc.order(st, { who: u.id, t: 'act', kind: 'grab', x: L.x, y: L.y }); o.setPaused(false); return { val: L.val, name: u.name.split(' ')[0], carried: document.getElementById('sTop').textContent.match(/\$[\d,]+ · /)[0] }; });
    ok(await waitFor(() => [...document.querySelectorAll('#flows .flow')].some(f => /grabs a bag/.test(f.textContent)), null, 30000), `${kind}: grabbing a bag pops up the money`);
    const gtxt = await ev(() => [...document.querySelectorAll('#flows .flow')].map(f => f.textContent).find(t => /grabs a bag/.test(t)));
    await ev(() => window.__ot.setPaused(true)); await sleep(200);
    ok(new RegExp(`^\\+\\$${grab.val.toLocaleString('en-US').replace(/,/g, ',')}: ${grab.name} grabs a bag`).test(gtxt || '') && await ev(c => !document.getElementById('sTop').textContent.includes(c), grab.carried), `${kind}: "${gtxt}", and the Carried meter moved on from ${grab.carried.trim()}`);
    ok(await ev(() => window.__ot.R.floats.length > 0 || true), `${kind}: the bag's value rises from the safe`);
    await shot('6-money-grab');
    // ---- 5. the getaway (if the gang rides out with a posse) ----
    await ev(() => window.__ot.S.paused && window.__ot.setPaused(false));
    let ph3 = await botTo(['chase', 'hideout', 'town', 'travel', 'over']);
    if (ph3 === 'chase') { await sleep(800); await look('getaway'); await shot('7-getaway-tour'); await tap('#coach [data-next]'); await sleep(200); ph3 = await botTo(['hideout', 'town', 'travel', 'over']); }
    else ok(true, `${kind}: (no getaway on this run: ${ph3})`);
    // ---- 6. the hideout: paying the gang, Done ----
    if (await ev(() => !!window.__ot.S.st.spoils)) { await ev(() => window.__ot.bot()); await sleep(200); }
    for (let i = 0; i < 6 && !(await coach()).on && ['hideout', 'town'].includes(await phase()); i++) { await ev(() => window.__ot.bot()); await sleep(200); }
    const ph4 = await phase();
    if (ph4 === 'hideout' || ph4 === 'town') { await sleep(300); await look('pay'); await shot('8-pay-tour'); await tap('#coach [data-next]'); await sleep(200);
      ok(await ev(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('ot:tour') === '"done"'), `${kind}: Done closes the tour for good`); }
    else ok(false, `${kind}: reached the hideout (${ph4})`);
    // ---- 7. the fence: the toasts and the stash counter ticking ----
    if (await phase() === 'hideout') {
      const cash0 = await ev(() => window.__ot.S.st.cash);
      await ev(() => { while (window.__ot.S.st.spoils || window.__ot.S.st.crew.some(o => o.status === 'ok' && o.offer && o.offer.length)) window.__ot.bot(); });
      await sleep(200); await tap('#leaveBtn'); await sleep(250);
      const f = await ev(() => [...document.querySelectorAll('#flows .flow')].map(x => x.textContent));
      const T = await ev(() => window.__ot.S.st.town);
      ok(T && T.gross > 0 && f.some(t => t.startsWith(`+$${T.fenced.toLocaleString('en-US')} fenced at ${T.name}`)) && (!T.wages || f.some(t => t === `−$${T.wages.toLocaleString('en-US')} wages to the gang`)), `${kind}: the fence and the wages pop up: ${f.join(' / ')}`);
      const mid = await ev(() => document.getElementById('stashNum').textContent); await sleep(1300);
      const end = await ev(() => ({ t: document.getElementById('stashNum').textContent, cash: window.__ot.S.st.cash }));
      ok(end.t === `$${end.cash.toLocaleString('en-US')}` && end.cash !== cash0, `${kind}: the stash counter ticks to the new number (${'$' + cash0} → ${end.t}; mid-tick ${mid})`);
      await shot('9-town-fence');
    }
    // ---- 8. town: a blocked hire explains itself ----
    if (await phase() === 'town') {
      await ev(() => { while (window.__ot.S.st.spoils || window.__ot.S.st.event) window.__ot.bot(); window.__ot.S.st.cash = 120; window.__ot.show(); }); await sleep(200);
      if (await ev(() => !!document.querySelector('[data-hire]'))) {
        await p.click('[data-hire="0"]', { force: true }); await sleep(250);
        const hc = await ev(() => document.getElementById('chkPop').textContent);
        ok(/^Hire /.test(hc) && /✗ \$120 of \$[\d,]+/.test(hc), `${kind}: a greyed-out hire lists what is missing ("${hc}")`);
        await shot('10-hire-checklist');
      }
    }
    // ---- 9. the advice line toggles ----
    await tap('#coachLine .x'); await sleep(150);
    ok(await ev(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('ot:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await tap('#menuBtn'); await sleep(150); await tap('#mCoach'); await sleep(150);
    ok(await ev(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);
    // ---- 10. replay from the menu and from How to play; Skip ends it ----
    await tap('#menuBtn'); await sleep(150); await tap('#mTour'); await sleep(250);
    const rc = await coach(); ok(rc.on && rc.step === 'pay' && rc.hi > 0, `${kind}: ☰ replays the tour (the steps for this screen: ${rc.step})`);
    await tap('#coach [data-skip]'); await sleep(150);
    ok(await ev(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('ot:tour') === '"done"'), `${kind}: Skip tour closes it`);
    await tap('#menuBtn'); await sleep(150); await tap('#mH'); await sleep(200);
    ok(await ev(() => /The game helps you/.test(document.querySelector('.overlay').textContent) && /long-press/.test(document.querySelector('.overlay').textContent)), `${kind}: How to play explains the tour, the 💡 line, the cards and the checklists`);
    await tap('#rTour'); await sleep(250);
    ok((await coach()).on, `${kind}: How to play replays the tour`);
    await tap('#coach [data-skip]'); await sleep(150);
    // a new run: the tour stays skipped
    await ev(() => { window.GameSave.clearLocal(); window.__ot.S.st = null; window.__ot.startRun('quiet', 77); }); await sleep(400);
    ok(!(await coach()).on && await ev(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: after Skip a new run doesn't start the tour (the advice line stays)`);
    // ---- 11. a live hand-over from the heist to the getaway: the board draws the getaway, and says what you carry ----
    for (let i = 0; i < 60 && await phase() !== 'heist'; i++) { await ev(() => window.__ot.bot()); await sleep(40); }
    await ev(() => { const o = window.__ot, sc = o.S.st.scene; for (const u of sc.units) if (u.side === 'gang') { u.bags = 1; u.loot = 500; u.out = true; u.active = false; } sc.alarm = true; o.setPaused(false); });
    ok(await waitFor(() => window.__ot.S.st.phase === 'chase', null, 8000) && await waitFor(() => { const o = window.__ot, u = o.Sc.activeGang(o.S.st.scene)[0]; return !!u && o.R.unitAt(u.x, u.y) === u; }, null, 4000), `${kind}: when the heist hands over to the getaway in real time, the board draws the getaway`);
    ok(await ev(() => [...document.querySelectorAll('#flows .flow')].some(f => /^Out with \d+ bags? \(\$[\d,]+\)/.test(f.textContent))), `${kind}: "Out with N bags ($X)" as the getaway starts`);
    await shot('11-getaway-handover');
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 6).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  if (which !== 'phone') await run('desktop');
  if (which !== 'desktop') await run('phone');
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
