// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
// Each scene goes through the real UI (clicks, taps on the map, Done), from a new war or from a staged one:
//   1. the guided tour starts by itself in a first war, highlights each target and never covers it; then the four
//      "Try it" lines move on by themselves as you do each thing (place, pick troops, pick a space, Done);
//   2. the advisors: ideas with reasons, Show me goes to the place, Not now and ▸ move on, Do it sets the order up;
//      the tips turn off and on in the ☰ menu;
//   3. a blocked order explains itself: tapping a space your troops can't reach says why, on the card's checklist too;
//      an attack shows both strengths and the odds before you send it; an order with nobody picked says so;
//   4. a resource beat: you burn a nest: "Mission: ... Help comes sooner", the Hold out counter ticks down with a pulse,
//      the radio log keeps it, and "Round 2: what happened" sums the round up; then the new cards are dealt;
//   5. intents: a space's card says "Likely target: ..." once the race's goal is confirmed; a pod's countdown reads the
//      same on the map, the card, the alerts and the city panel; the tour replays from the ☰ menu, How to play opens;
//   6. an alien player's first war: no resistance tour; its race, its council, its landing, and its 💡 advice line.
//   7. a first war whose round 1 has no new troops to place (about 1 war in 4): the tour's advisors step still
//      highlights something you can see, and "Try it (1 of 4)" still gives you something to do; the war is untouched.
// Tap targets are at least 44 px; no page errors. It serves the game folder itself on a free port (or uses LS_URL).
// Pictures only when asked: LS_SHOTS=1 (tests/shots/ux-<size>-*.jpg). Page timers run 8 times faster.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const DESK = { viewport: { width: 1280, height: 800 } }, PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const which = process.argv[2] || 'both';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => { const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const waitFor = async (p, fn, arg, ms) => { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 15000)) return false; await sleep(60); } };
const click = (p, sel) => p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetWidth > 0); if (!e) throw new Error('nothing to click: ' + s); e.click(); }, sel);
const text = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
// your turn to place or give orders, and nothing left to watch
const myStep = (p, kind, ms) => waitFor(p, k => { const S = window.__ls.S, w = S.game && S.game.wait; return !!w && !S.playing && !S.fxq.length && w.kind === k && !w.opening && w.who.includes(S.viewer) && w.seal[S.viewer] == null && !document.querySelector('.overlay.summary'); }, kind, ms || 30000);
const coach = p => p.evaluate(() => { const c = document.getElementById('coach'), hi = [...document.querySelectorAll('.coachHi')], a = c.getBoundingClientRect(); return { vis: !c.classList.contains('hidden'), title: (c.querySelector('p b') || {}).textContent, hi: hi.map(e => e.id).join(), seen: hi.every(e => e.offsetWidth > 20 && e.offsetHeight > 20), over: hi.some(e => { const b = e.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }) }; });
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
const orders = p => p.evaluate(() => [...document.querySelectorAll('#panel .olist span')].map(e => e.textContent));
const said = p => p.evaluate(() => window.__said.slice());

// in the page: the first war's seed (a round with new troops to place), 8 times faster timers, the notes shown in the
// dock's top line and the counters that pulsed; and staged wars
const INSTALL = seed0 => {
  const real = window.setTimeout.bind(window); window.setTimeout = (f, ms, ...a) => real(f, (ms || 0) / 8, ...a);
  window.LS_TOAST_MS = 4000; let first = true, x = 7; const rv = Crypto.prototype.getRandomValues;
  Crypto.prototype.getRandomValues = function (a) { if (!(a instanceof Uint32Array)) return rv.call(this, a); for (let i = 0; i < a.length; i++) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; a[i] = a.length === 1 && first ? (seed0 || 7) : x; } if (a.length === 1) first = false; return a; };
  window.__said = []; window.__bumps = [];
  document.addEventListener('DOMContentLoaded', () => new MutationObserver(() => {
    const t = document.getElementById('ticker'); if (t.classList.contains('flash')) { const s = t.textContent; if (window.__said[window.__said.length - 1] !== s) window.__said.push(s); }
    const c = document.getElementById('clockBox'); if (c.classList.contains('bump')) { const n = document.getElementById('clock').textContent; if (!window.__bumps.includes(n)) window.__bumps.push(n); }
  }).observe(document.getElementById('game'), { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] }));
  // a war at your first plan step (or place step), bots having played every seat so far, changed by `src`, then opened
  window.__stage = (o, src, viewer) => {
    const L = window.__ls, E = L.E, B = L.B, w = E.newWar(Object.assign({ seed: 5, seats: [0, 1, 2, 3].map(i => ({ name: ['Rosa', 'Alien bot 1', 'Alien bot 2', 'Alien bot 3'][i], bot: true })), dealKey: 'ux', fixedDeal: true, tight: true }, o.war)), V = w.vaults; let st = w.st, n = 0;
    while (st.phase === 'play' && n++ < 200 && !(st.wait.kind === o.at && !st.wait.opening)) { const s = E.actor(st), d = B.decide(st, s, V[s]); if (d.pend) V[s] = Object.assign({}, V[s], { pend: d.pend }); st = E.apply(st, s, d.a); for (const k in V) V[k] = E.vaultSync(st, V[k]); }
    st = JSON.parse(JSON.stringify(st)); const r = new Function('st', 'E', 'R', 'V', src)(st, E, L.R, V); document.querySelectorAll('#overlayRoot .overlay').forEach(q => q.remove()); window.__said = []; window.__bumps = [];
    L.load(st, V, viewer || 0); return r;
  };
};
// staged: city 0 is quiet ground (no aliens on show, nothing built), with one group of yours where the scene wants it
const QUIET = `const c = 0, C = E.CITY(st, 0), cs = st.cities[0], kind = k => C.spaces.findIndex(p => p.kind === k); st.u = st.u.filter(u => u.c !== 0); st.caps = []; st.hauls = []; st.storm = {}; cs.sp.forEach(s => { s.t = 'ok'; s.bar = 0; }); cs.wall = cs.wall.map(() => null); cs.cut = cs.cut.map(() => null); const add = (o, at, k, n) => { for (let i = 0; i < (n || 1); i++) E.test.addUnit(st, o, 0, at, k); };`;

async function run(kind, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS }), errs = [];
  const shot = async (p, n) => { if (process.env.LS_SHOTS) await p.screenshot({ path: path.join(__dirname, 'shots', `ux-${kind}-${n}.jpg`), type: 'jpeg', quality: 80 }); };
  try {
    const ctx = await b.newContext(kind === 'phone' ? PHONE : DESK), p = await ctx.newPage(); p.setDefaultTimeout(30000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::|supabase|404/i.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    // a real tap (phone) or click (desktop) on a space of the map
    const spot = x => p.evaluate(x => { const r = document.querySelector(`#svgBox [data-x="${x}"] circle`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, x);
    // (the mouse first leaves the map, Escape closes a card, and the map's glide ends, so the card of the space it was resting on is not in the way)
    // A second tap on the same spot within the map's double-tap time (400 ms, ui.js) is a double-tap: it zooms in and is
    // not a tap on the space (unless you are placing troops or marking spaces). Two taps the test means as two taps
    // are kept apart by that much, as a player's are.
    let last = null;
    const tapMap = async x => { if (kind === 'desktop') { await p.mouse.move(2, 2); await sleep(50); await p.keyboard.press('Escape'); } let [a, c] = await spot(x); for (let i = 0, same = 0; i < 40 && same < 2; i++) { await sleep(50); const [d, e] = await spot(x); same = d === a && e === c ? same + 1 : 0; [a, c] = [d, e]; }
      if (last && Math.hypot(a - last.a, c - last.c) < 34 && await p.evaluate(() => { const S = window.__ls.S; return !S.placeK && !S.aMode && S.wallFrom == null; })) while (Date.now() - last.t < 450) await sleep(20);
      if (kind === 'phone') await p.touchscreen.tap(a, c); else await p.mouse.click(a, c); last = { t: Date.now(), a, c }; await sleep(120); };
    // open a staged war, and let the map settle (its zoom glides back)
    const stage = async (o, src, viewer) => { const r = await p.evaluate(([o, src, v]) => window.__stage(o, src, v), [o, src, viewer || 0]); await sleep(450); return r; };
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); localStorage.setItem('ls:fast', 'true'); });
    await p.addInitScript(INSTALL); await p.reload();
    await click(p, '#startBots');

    // ---- 1. the tour starts by itself ----
    ok(await waitFor(p, () => !document.getElementById('coach').classList.contains('hidden')), `${kind}: the guided tour starts by itself in a first war`);
    const TOUR = await p.evaluate(() => window.__ls.H.TOUR.map(t => ({ t: t.t, at: t.at.slice(1) }))), miss = [];
    const smT = [];
    for (let i = 0; i < TOUR.length; i++) {
      const c = await coach(p); if (!(c.vis && c.title === TOUR[i].t && c.hi === TOUR[i].at && c.seen && (!c.over || TOUR[i].at === 'stage'))) miss.push(JSON.stringify(c)); if (i === 1) await shot(p, '1-tour');
      smT.push(...await small(p, '#coach button')); await click(p, '#tNext'); await sleep(60);
    }
    ok(!miss.length, `${kind}: its ${TOUR.length} steps each highlight their target and don't cover it (${TOUR.map(t => t.t).join(', ')})${miss.length ? ': ' + miss.join(' ') : ''}`);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('ls:tour') === '"done"'), `${kind}: the last step ends it, and it is remembered`);
    // the "Try it" lines: 1 of 4, placing
    let hint = await text(p, '#hint .txt'); ok(/Try it \(1 of 4\)/.test(hint), `${kind}: then you try it: "${hint}"`);
    const idea = await p.evaluate(() => ({ say: document.querySelector('#advisors .say').textContent, why: document.querySelector('#advisors .why').textContent, chips: [...document.querySelectorAll('#panel .uchip')].map(e => e.textContent) }));
    ok(/^Put the \d+ new troops at .+ in .+\.$/.test(idea.say) && /^Why: .{10,}/.test(idea.why) && idea.chips.length === 2, `${kind}: an advisor says where and why, beside the troops to place: "${idea.say}" ${idea.why} (${idea.chips.join(', ')})`);
    await shot(p, '2-place');
    const smP = await small(p, '#panel .uchip, #advisors button, #mainRow button, #hint button');
    const total = await p.evaluate(() => { const u = window.__ls.E.humanPools(window.__ls.S.game)[0].u; return (u.g || 0) + (u.h || 0) + (u.f || 0); });
    await click(p, '#panel .uchip'); hint = await text(p, '#hint .txt'); ok(/Now tap a green space on the map/.test(hint), `${kind}: a troop picked: "${hint}"`);
    const at = await p.evaluate(() => { const L = window.__ls, st = L.S.game, c = L.S.city; const x = L.E.placeSpots(st, 0, c, 'rally')[0]; return { x, c, name: L.E.CITY(st, c).spaces[x].name, n: st.u.filter(u => u.o === 0 && u.c === c && u.at === x).length }; });
    const n0 = +(/\d+/.exec(idea.chips[0])[0]); await tapMap(at.x);
    const chip = await text(p, '#panel .uchip'); ok(+(/\d+/.exec(chip)[0]) === n0 - 1 && (await orders(p)).join() === `1 fighter → ${at.name}`, `${kind}: one placed: the count ticks from ${n0} to ${n0 - 1} and the list says "${(await orders(p)).join()}"`);
    for (let i = 1; i < total; i++) { if (!await p.evaluate(() => !!window.__ls.S.placeK)) await click(p, '#panel .uchip'); await tapMap(at.x); }
    ok(/All placed. Press Done/.test(await text(p, '#hint .txt')), `${kind}: "${await text(p, '#hint .txt')}"`);
    await click(p, '#doneBtn'); ok(/Done\. Waiting/.test(await text(p, '#hint .txt')) || await p.evaluate(() => window.__ls.S.game.wait.opening || window.__ls.S.playing), `${kind}: Done, and it waits for the others`);
    ok(await myStep(p, 'plan'), `${kind}: the bots place too, and it is time for orders`);
    ok(await p.evaluate(a => window.__ls.S.game.u.filter(u => u.o === 0 && u.c === a.c && u.at === a.x).length, at) >= at.n + total, `${kind}: your ${total} troops are there`);
    // 2 to 4 of 4: pick troops, pick a space, Done
    hint = await text(p, '#hint .txt'); ok(/Try it \(2 of 4\)/.test(hint) && /gold/.test(hint), `${kind}: the tutorial moves on by itself: "${hint}"`);
    await p.evaluate(c => { const S = window.__ls.S; if (S.city !== c) document.querySelectorAll('#cityTabs .ctab')[c].click(); }, at.c); await tapMap(at.x);
    hint = await text(p, '#hint .txt'); ok(/Try it \(3 of 4\)/.test(hint), `${kind}: troops picked: "${hint}"`);
    const go = await p.evaluate(a => { const L = window.__ls, st = L.S.game, us = st.u.filter(u => u.o === 0 && u.c === a.c && u.at === a.x), I = L.H.reachInfo(st, us); return I.reach.find(x => !L.E.aliensAt(st, a.c, x).length); }, at);
    await tapMap(go); hint = await text(p, '#hint .txt'); ok(/Try it \(4 of 4\)/.test(hint) && (await orders(p)).length === 1, `${kind}: an order set (${(await orders(p)).join()}): "${hint}"`);
    const smO = await small(p, '#panel button, #mainRow button, #hint button'); await shot(p, '3-orders');
    await click(p, '#doneBtn');
    ok(await waitFor(p, () => !!document.querySelector('.overlay.summary'), null, 40000), `${kind}: the round plays out and is summed up`);
    const sum = await text(p, '.overlay.summary .sheet'), left = await p.evaluate(() => window.__ls.W.holdOut(window.__ls.S.game));
    ok(sum.startsWith(`Round 1: what happenedHold out ${left} more rounds until help arrives.`) && await p.evaluate(() => window.__ls.S.game.cities.every((x, c) => document.querySelector('.overlay.summary').textContent.includes(window.__ls.E.CITY(window.__ls.S.game, c).name))), `${kind}: "${sum.slice(0, 130)}..."`);
    await click(p, '.overlay.summary [data-close]'); await myStep(p, 'place');
    ok(!/Try it/.test(await text(p, '#hint .txt')) && await p.evaluate(() => localStorage.getItem('ls:coach') === '"done"'), `${kind}: the tutorial is over and stays over`);

    // ---- 2. the advisors, and the tips ----
    await stage({ at: 'plan' }, 'return 0');
    const L0 = await p.evaluate(() => window.__ls.advise().map(a => ({ id: a.id, text: a.text, c: a.c, at: a.at, act: a.act && a.act.t }))), say = () => text(p, '#advisors .say');
    ok(L0.length >= 2 && await say() === L0[0].text, `${kind}: ${L0.length} ideas side by side, the first: "${L0[0].text}"`);
    await click(p, '#advisors .nav'); ok(await say() === L0[1].text, `${kind}: ▸ shows the next: "${L0[1].text}"`);
    const far = L0.findIndex((a, i) => i && a.c != null && a.at != null); await p.evaluate(i => { window.__ls.S.advI = i; window.__ls.refresh(); }, far);
    await p.evaluate(() => [...document.querySelectorAll('#advisors button')].find(e => e.textContent === 'Show me').click());
    ok(await p.evaluate(a => window.__ls.S.city === a.c && !!window.__ls.S.flash[a.c + ':' + a.at], L0[far]), `${kind}: Show me goes to the place it talks about`);
    await sleep(300); await p.evaluate(() => { document.querySelector('#card .x') && document.querySelector('#card .x').click(); window.__ls.S.advI = 0; window.__ls.refresh(); });
    await p.evaluate(() => [...document.querySelectorAll('#advisors button')].find(e => e.textContent === 'Not now').click());
    ok(!await p.evaluate(id => window.__ls.advise().some(a => a.id === id), L0[0].id) && await say() !== L0[0].text, `${kind}: Not now puts it away`);
    const doI = await p.evaluate(() => { const L = window.__ls, l = L.advise(), i = l.findIndex(a => a.act && a.act.t === 'order'); L.S.advI = i; L.refresh(); return i; });
    await click(p, '#advDo'); await sleep(250); ok(doI >= 0 && (await orders(p)).length === 1 && await p.evaluate(() => window.__ls.S.game.wait.seal[0] == null), `${kind}: Do it sets the order up (${(await orders(p)).join()}); you still press Done`);
    await click(p, '#menuBtn'); await waitFor(p, () => !!document.getElementById('mLearn')); const was = await text(p, '#mLearn'); await click(p, '#mLearn');
    ok(/: on$/.test(was) && /: off$/.test(await text(p, '#mLearn')) && await p.evaluate(() => localStorage.getItem('ls:learn') === '"off"' && document.getElementById('tip').classList.contains('hidden')), `${kind}: the ☰ menu turns the tips off`);
    await click(p, '#mLearn'); ok(/: on$/.test(await text(p, '#mLearn')) && await p.evaluate(() => localStorage.getItem('ls:learn') === '"on"'), `${kind}: ...and back on`);
    await click(p, '#overlayRoot [data-close]');

    // ---- 3. blocked orders explain themselves; an attack shows the odds ----
    const sc = await stage({ at: 'plan', war: { races: ['swarm', 'takers', 'grapes'] } }, QUIET + `
      const at = C.relay, foe = E.adjAll(st, 0, at).find(x => C.edges.some(e => e.t === 'road' && ((e.a === at && e.b === x) || (e.b === at && e.a === x)))), far = C.spaces.findIndex((p, x) => E.dist(st, 0, at, x) >= 3);
      add(0, at, 'h', 2); add(1, foe, 'g', 3); return { at, foe, far, foeName: C.spaces[foe].name };`);
    await tapMap(sc.at); ok(/⚔12/.test(await text(p, '#panel .selinfo')), `${kind}: troops picked: "${await text(p, '#panel .selinfo span')}"`);
    const why = await p.evaluate(s => { const L = window.__ls, st = L.S.game; return L.H.moveWhy(st, st.u.find(u => u.o === 0 && u.c === 0), s.far); }, sc);
    await tapMap(sc.far); ok(!!why && (await said(p)).includes(why) && !(await orders(p)).length, `${kind}: tapping a space they can't reach says why: "${why}"`);
    // (a mouse over the map; a phone has no hover, so there the reason in the dock's top line is all)
    if (kind === 'desktop') { const [x, y] = await spot(sc.far); await p.mouse.move(2, 2); await p.mouse.move(x, y); await sleep(120);
      const chk = await p.evaluate(() => [...document.querySelectorAll('#card .chk > *')].map(e => e.textContent)); ok(chk[0] === 'Checklist: move here' && /^✗ .{12,}/.test(chk[1] || ''), `${kind}: the card lists it: ${chk.join(' | ')}`); }
    await shot(p, '4-blocked');
    const pv = await p.evaluate(s => { const L = window.__ls, st = L.S.game; return L.H.attackPreview(st, L.E.humansAt(st, 0, s.at), 0, s.foe); }, sc);
    await tapMap(sc.foe); const ask = await text(p, '#card');
    ok(ask.startsWith(`⚔ Attack ${sc.foeName}?`) && ask.includes(`You: 2 technicals, ⚔${pv.mine}`) && ask.includes(`~⚔${pv.theirs}`) && /Likely win|Close fight|Likely loss/.test(ask) && !(await orders(p)).length, `${kind}: an attack shows both sides and the odds before you send it: "${ask.slice(0, 150)}"`); await shot(p, '5-attack');
    const smA = await small(p, '#atkGo, #atkNo'); await click(p, '#atkNo'); ok(!(await orders(p)).length && await p.evaluate(() => window.__ls.S.attackAsk == null && !(document.getElementById('atkGo') || {}).offsetWidth), `${kind}: Cancel gives no order`);
    // take every one off: the order explains itself instead of doing nothing
    await click(p, '#panel .acts .uchip'); const dig = await p.evaluate(() => { const b = [...document.querySelectorAll('#panel .acts .btn')].find(e => /Dig in/.test(e.textContent)); const g = b.getAttribute('aria-disabled'); b.click(); return g; }); await sleep(60);
    ok(dig === 'true' && (await said(p)).includes('Pick units first.') && !(await orders(p)).length, `${kind}: with nobody picked an order looks greyed out, and tapping it says "Pick units first."`);
    await click(p, '#panel .acts .uchip'); await click(p, '#panel .acts .uchip'); await tapMap(sc.foe); ok(await waitFor(p, () => { const b = document.getElementById('atkGo'); return !!b && b.offsetWidth > 0 && !b.disabled && window.__ls.zoom.z === 1; }, null, 3000), `${kind}: a second tap on the enemy asks again, and doesn't zoom the map`); await click(p, '#atkGo'); ok((await orders(p)).length === 1 && (await orders(p))[0].endsWith(`→ ${sc.foeName}`), `${kind}: Attack sets the order: "${(await orders(p)).join()}"`);

    // ---- 4. a resource beat: burn a nest ----
    const ns = await stage({ at: 'plan', war: { races: ['swarm', 'takers', 'reef'] } }, QUIET + `
      const at = kind('hood'); Object.assign(cs.sp[at], { t: 'nest', go: 1, own: 1 }); add(0, at, 'h', 3); return { at, name: C.spaces[at].name.replace(/^The /, 'the '), left: st.clock - st.round + 1, grip: cs.grip };`);
    const clock = () => p.evaluate(() => +document.getElementById('clock').textContent);
    ok(await clock() === ns.left, `${kind}: Hold out reads ${ns.left} before`); await click(p, '#doneBtn');
    ok(await waitFor(p, () => !!document.querySelector('.overlay.summary'), null, 40000), `${kind}: the round plays`);
    const af = await p.evaluate(() => { const L = window.__ls, st = L.S.game; return { left: st.clock - st.round + 1, clock: st.clock, cut: st.cutoffs, m: st.missions, log: st.log.filter(l => l.k === 'mission' && l.c === 0).map(l => L.W.plain(l.t, st)), sum: [...document.querySelectorAll('.overlay.summary .city')][0].textContent }; });
    const note = (await said(p)).find(t => /^🎯 Mission: /.test(t));
    ok(!!note && /nest burned at .+\. Help comes sooner\.$/.test(note), `${kind}: the note says "${note}"`);
    ok(await clock() === af.left && af.left < ns.left && await p.evaluate(n => window.__bumps.includes(String(n)), af.left), `${kind}: Hold out ticks from ${ns.left} to ${af.left} with a pulse`);
    ok(af.log.some(t => /Mission: a nest burned at .+ Help comes \d rounds? sooner \(hold out until round \d+\)/.test(t)), `${kind}: the radio log keeps it: "${af.log[0]}"`);
    ok(/Mission: a nest burned at .+\. Help comes sooner\./.test(af.sum), `${kind}: "what happened" tells it: "${af.sum.slice(0, 160)}"`); await shot(p, '6-summary');
    const smS = await small(p, '.overlay.summary button'); await click(p, '.overlay.summary [data-close]'); await myStep(p, 'place');
    const deal = await p.evaluate(() => { const st = window.__ls.S.game; return { n: st.cards.guer.length + st.cards.ev.filter(Boolean).length + Object.keys(st.cards.land).length, t: document.getElementById('cardStack').textContent }; });
    ok(deal.t.includes(`${deal.n} new`), `${kind}: the new round's cards: "${deal.t.trim()}"`); await click(p, '#cardStack');
    const cd = await text(p, '.readerov .cfacts'); ok(/^(Your move|Plays itself)/.test(cd) && /When:/.test(cd) && /(Helps|Hurts|Either|Nobody)/.test(cd) && (await text(p, '.readerov .count')) === `Card 1 of ${deal.n}`, `${kind}: a card says whose move it is, when, and whom it helps: "${cd}"`);
    await click(p, '#crAll'); ok((await text(p, '.roundlist')).startsWith(`This round: ${deal.n} cards`), `${kind}: ...and "This round" lists them all`); await click(p, '.roundlist [data-close]');

    // ---- 5. intents on a card, one countdown everywhere ----
    const it = await stage({ at: 'plan', war: { races: ['grapes', 'takers', 'swarm'] } }, QUIET + `
      const hood = kind('hood'), e = E.guideEntry(st, 0, 1); st.guide[0][1] = e; e.seen = 1; e.mk = ['g', 'h']; e.id = 'grapes'; for (const f of st.seats[1].fields) if (f !== 'marks') e.ver[f] = V[1].vals[f];
      cs.sp[hood].civ = 3; add(0, C.relay, 'h', 2); add(1, E.adjAll(st, 0, hood)[0], 'g', 2);
      const pod = C.spaces.findIndex((p, x) => p.kind === 'big' && x !== E.adjAll(st, 0, hood)[0]); Object.assign(cs.sp[pod], { t: 'pod', go: 1, own: 1 }); st.caps = [{ id: 1, s: 1, c: 0, at: pod, n: 2, f: 0, r: st.round, due: st.round }];
      return { hood, pod, hoodName: C.spaces[hood].name };`);
    await tapMap(it.hood); let card = await text(p, '#card'); const st = await text(p, '#card .st');
    ok(card.includes('Likely target: 3 civilians to take or protect'), `${kind}: a space's card says what they are after: "${card.slice(0, 260)}"`); ok(/^Held by |^Nobody holds it/.test(st || ''), `${kind}: ...and its status: "${st}"`); await shot(p, '7-intents');
    // this race is fully known, so its pods run a round longer: 2 rounds, on the map, the card, the alerts and the panel
    const onMap = await p.evaluate(() => (document.querySelector('#map .cap text') || {}).textContent);
    if (kind === 'phone') await click(p, '#card .x'); await tapMap(it.pod); card = await text(p, '#card'); const smC = await small(p, '#card button'); await click(p, '#alertBtn'); const al = await text(p, '.alerts'); await click(p, '#overlayRoot [data-close]'); await click(p, '#cityTabs [aria-selected="true"]'); const pan = await text(p, '.cpanel'); await click(p, '#overlayRoot [data-close]');
    ok(onMap === '2👤 ⏳2' && /shipped off for good in 2 rounds/.test(card) && /2 people held at .+, shipped off in 2 rounds\./.test(al) && /In pods2 at .+ \(2 rounds\)/.test(pan), `${kind}: a countdown reads the same everywhere: map "${onMap}", card "${(/shipped off[^.]*/.exec(card) || [])[0]}", alert "${(/[^.]*shipped off[^.]*/.exec(al) || [])[0]}", panel "${(/In pods.*?\)/.exec(pan) || [])[0]}"`);
    // ---- the tour replays from the menu; How to play and the glossary ----
    await click(p, '#menuBtn'); await click(p, '#mTour'); const c = await coach(p); ok(c.vis && c.title === TOUR[0].t && c.hi === 'stage', `${kind}: the ☰ menu replays the tour`);
    await click(p, '#tSkip'); await sleep(60); ok(!(await coach(p)).vis && /Try it/.test(await text(p, '#hint .txt')), `${kind}: Skip tour ends it, and the tutorial lines are back`);
    await click(p, '#coachSkip'); await sleep(60); ok(!/Try it/.test(await text(p, '#hint .txt')) && await p.evaluate(() => localStorage.getItem('ls:tour') === '"done"' && localStorage.getItem('ls:coach') === '"done"'), `${kind}: Skip tutorial ends those too`);
    await click(p, '#menuBtn'); await click(p, '#mRules'); const ru = await text(p, '#overlayRoot'); ok(/^How to play/.test(ru) && /the map shows a 2 on each tunnel and bridge and a ✋/.test(ru) && /The Field Guide/.test(ru) && /⏳/.test(ru), `${kind}: How to play explains what the screen shows`); await click(p, '#overlayRoot [data-close]');
    await click(p, '#menuBtn'); await click(p, '#mGlos'); const gl = await text(p, '#overlayRoot'); ok(/Hold out/.test(gl) && /Advisors/.test(gl) && /Alien hold/.test(gl), `${kind}: the glossary explains the words`); await click(p, '#overlayRoot [data-close]');
    // a new war after the tour was skipped: it stays away
    await click(p, '#menuBtn'); await click(p, '#mQuit'); await click(p, '#startBots'); await click(p, '#yes'); await myStep(p, 'place'); await sleep(400);
    ok(!(await coach(p)).vis && !/Try it/.test(await text(p, '#hint .txt')), `${kind}: after Skip, a new war doesn't start the tour again`);

    // ---- 6. an alien player's first war ----
    await click(p, '#menuBtn'); await click(p, '#mQuit'); await p.evaluate(() => { localStorage.removeItem('ls:tour'); localStorage.removeItem('ls:coach'); }); await p.evaluate(() => document.querySelectorAll('#sidePick .pick')[1].click()); await click(p, '#startBots'); await click(p, '#yes'); await myStep(p, 'place'); await sleep(400);
    hint = await text(p, '#hint .txt'); ok(await p.evaluate(() => window.__ls.S.viewer === 1) && !(await coach(p)).vis && /^Place You are The .+ link nodes.+land your units/.test(hint), `${kind}: an alien player's first war says who you are and what to do, without the resistance's tour: "${hint}"`);
    const ld = await stage({ at: 'place', war: { races: ['chorus', 'takers', 'swarm'] } }, 'return E.placeSpots(st, 1, 0)', 1);
    const cn = await p.evaluate(() => window.__ls.advise().length); ok(cn >= 1 && /^Land \d+ units? at /.test(await say()), `${kind}: its council advises the landing: "${await say()}"`);
    const chips = () => p.evaluate(() => [...document.querySelectorAll('#panel .pool .uchip')].map(e => +e.textContent)); const c0 = await chips(); await click(p, '#panel .pool .uchip'); await tapMap(ld[0]); const c1 = await chips(); ok(c1[0] === c0[0] - 1, `${kind}: landing one by hand ticks the count from ${c0[0]} to ${c1[0]}`);
    for (let i = 0; i < 12 && await p.evaluate(() => { const b = [...document.querySelectorAll('#advisors button')].find(e => e.id === 'advDo' || e.textContent === 'Not now'); if (b) b.click(); return !!b; }); i++) await sleep(250);
    const adv = await p.evaluate(() => { const b = document.querySelector('#advice button'), r = b && b.getBoundingClientRect(); return b && !document.getElementById('advice').classList.contains('hidden') && r.height >= 43.5 && b.scrollWidth <= b.clientWidth + 1 ? b.textContent : null; });
    ok(/^💡 It takes the city when .+ Wire a block, and reach their gear\.$/.test(adv || ''), `${kind}: with the council heard, the 💡 line says the goal, whole: "${adv}"`); await shot(p, '8-alien');
    ok((await chips()).every(n => n === 0) && !await p.evaluate(() => document.getElementById('doneBtn').getAttribute('aria-disabled')), `${kind}: everything landed, Done is ready`);
    await click(p, '#doneBtn'); ok(await myStep(p, 'plan'), `${kind}: ...and the war goes on to the orders`);
    const sm = [].concat(smT, smP, smO, smA, smS, smC); ok(!sm.length, `${kind}: tour, advisor, troop, order and card buttons are at least 44 px${sm.length ? ' ' + JSON.stringify(sm.slice(0, 6)) : ''}`);
  } catch (e) { ok(false, `${kind}: the test threw: ${e.message.split('\n')[0]} ${(e.stack.match(/ux\.js:\d+/) || [''])[0]}`); }
  finally { await b.close(); }
  ok(!errs.length, `${kind}: no page errors${errs.length ? ': ' + errs.slice(0, 6).join(' | ') : ''}`);
}
// ---- 7. a first war with no new troops in round 1 (seed 5): the tour and the tutorial still hold ----
async function noTroops(kind, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS }), errs = [];
  try {
    const ctx = await b.newContext(kind === 'phone' ? PHONE : DESK), p = await ctx.newPage(); p.setDefaultTimeout(30000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message}`));
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); localStorage.setItem('ls:fast', 'true'); });
    await p.addInitScript(INSTALL, 5); await p.reload();
    await click(p, '#startBots');
    ok(await waitFor(p, () => !document.getElementById('coach').classList.contains('hidden')), `${kind}, no new troops: the guided tour starts by itself`);
    // (the bots place while the tour shows; once only you are left to press Done, the war must stay as it is)
    ok(await waitFor(p, () => { const w = window.__ls.S.game.wait; return w.kind === 'place' && !w.opening && w.who.every(s => s === 0 || w.seal[s] != null) && w.seal[0] == null; }), `${kind}, no new troops: the bots have placed; the war waits for you`);
    const war = () => p.evaluate(() => JSON.stringify(window.__ls.S.game)), w0 = await war();
    ok(await p.evaluate(() => { const L = window.__ls, st = L.S.game; return st.round === 1 && st.wait.kind === 'place' && !L.E.humanPools(st).length && !L.advise().length; }), `${kind}, no new troops: round 1 has no troops to place, and no advisor has an idea yet`);
    const TOUR = await p.evaluate(() => window.__ls.H.TOUR.map(t => ({ t: t.t, at: t.at.slice(1) }))), miss = []; let note = null, sm = [];
    for (let i = 0; i < TOUR.length; i++) {
      const c = await coach(p); if (!(c.vis && c.title === TOUR[i].t && c.hi === TOUR[i].at && c.seen && (!c.over || TOUR[i].at === 'stage'))) miss.push(JSON.stringify(c));
      if (TOUR[i].at === 'advisors') { note = await p.evaluate(() => { const e = document.getElementById('advisors'), r = e.getBoundingClientRect(); return { text: e.textContent.replace(/\s+/g, ' ').trim(), on: r.width > 20 && r.height > 20 && r.top >= 0 && r.bottom <= innerHeight + 1 }; }); sm = await small(p, '#advisors button'); }
      await click(p, '#tNext'); await sleep(60);
    }
    ok(!miss.length, `${kind}, no new troops: its ${TOUR.length} steps each highlight their target and don't cover it${miss.length ? ': ' + miss.join(' ') : ''}`);
    ok(!!note && note.on && /advisors/i.test(note.text) && /No new troops/.test(note.text) && /orders/.test(note.text) && !sm.length, `${kind}, no new troops: the advisors' panel is on screen and says what they will do, and when: "${note && note.text}"`);
    ok(await text(p, '#advisors') === '' && await p.evaluate(() => document.getElementById('advisors').offsetHeight === 0), `${kind}, no new troops: after the tour that note is gone`);
    let hint = await text(p, '#hint .txt');
    ok(/Try it \(1 of 4\)/.test(hint) && /No new troops/i.test(hint) && /Done/.test(hint) && await p.evaluate(() => { const d = document.getElementById('doneBtn'); return !!d && d.offsetWidth > 0 && !d.disabled && !d.getAttribute('aria-disabled'); }), `${kind}, no new troops: then you try it, and there is something to do: "${hint}"`);
    ok(await war() === w0, `${kind}, no new troops: the tour changed nothing in the war`);
    await click(p, '#doneBtn'); ok(await myStep(p, 'plan'), `${kind}, no new troops: Done, and it is time for orders`);
    hint = await text(p, '#hint .txt'); const say = await text(p, '#advisors .say');
    ok(/Try it \(2 of 4\)/.test(hint) && !!say, `${kind}, no new troops: the tutorial moves on, and the advisors speak up as promised: "${hint}" / "${say}"`);
  } catch (e) { ok(false, `${kind}, no new troops: the test threw: ${e.message.split('\n')[0]} ${(e.stack.match(/ux\.js:\d+/) || [''])[0]}`); }
  finally { await b.close(); }
  ok(!errs.length, `${kind}, no new troops: no page errors${errs.length ? ': ' + errs.slice(0, 6).join(' | ') : ''}`);
}
// whatever happens, it ends
setTimeout(() => { console.log('FAIL the test took more than 4 minutes'); process.exit(1); }, 240000).unref();
(async () => {
  let srv = null, url = process.env.LS_URL; if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  for (const k of which === 'both' ? ['desktop', 'phone'] : [which]) { if (process.env.LS_ONLY !== '7') await run(k, url); await noTroops(k, url); }
  if (srv) srv.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
