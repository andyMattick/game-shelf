// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
// Each scene is staged from a real war (the engine and bots fast-forward, a few fields are set, then the real UI path):
//   1. the guided tour starts by itself in a first war (the invaders move first, so it explains what you are watching),
//      highlights each target and never covers it; Back and Next work; the "Try it now" tower step moves on by itself
//      when a tower is built from the dock's side-by-side choices, and the tower beat ticks the towers counter;
//      Skip tour ends it for good; it replays from the ☰ menu and from How to play;
//   2. the 💡 advice line shows, flies to its place when tapped, and turns off (✕) and on (menu);
//   3. a blocked order explains itself: tapping a target you can't attack, and Attack! with no attackers, say why
//      with the checklist (✓ / ✗ and the numbers), on the card too; the targets are listed side by side with odds;
//   4. a resource beat: you walk into an empty occupied city: "Denver is free! +1 card next turn", the cities
//      counter ticks down; at your next turn the draw says "+3 cards: 2 a turn + 1 for 1 city retaken" and the
//      📻 counter ticks up; "While you were away" sums up the invaders' turns;
//   5. intents: a territory's card says "Next Pacific turn: likely attacks ..." (arrows on the map);
//   6. an invader's first war: the invader tour, and its "Try it now" landing step.
// Tap targets in the new UI are at least 44 px; no page errors. Screenshots: tests/shots/ux-<size>-*.jpg.
// The page is served from this folder through Playwright's routing when the shelf's static server isn't up.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.resolve(__dirname, '..'), URL = 'http://localhost:8800/last-stand/index.html';
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const DESK = { viewport: { width: 1280, height: 800 } }, PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const which = process.argv[2] || 'both';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOT = n => path.join(__dirname, 'shots', `ux-${n}.jpg`);
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serverUp = () => new Promise(res => { const r = http.get(URL, x => { x.resume(); res(x.statusCode === 200); }); r.on('error', () => res(false)); r.setTimeout(1500, () => { r.destroy(); res(false); }); });
async function serveFolder(ctx) {
  await ctx.route('http://localhost:8800/**', route => {
    const u = new globalThis.URL(route.request().url()); const rel = decodeURIComponent(u.pathname).replace(/^\/last-stand\//, '');
    const f = path.join(ROOT, rel); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: 'not found' });
    route.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
}
const waitFor = async (p, fn, arg, ms) => { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 30000)) return false; await sleep(150); } };
const idle = (p, ms) => waitFor(p, () => { const L = window.__ls; return !!L.S.game && !!L.R && !L.R.busy(); }, null, ms || 300000);
const click = (p, sel) => p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetWidth > 0) || document.querySelector(s); if (!e) throw new Error('no ' + s); e.click(); }, sel);
// run the engine and bots inside the page until pred holds, then show the result (no replay of what was skipped)
const ffwd = (p, src, max) => p.evaluate(([src, max]) => {
  const L = window.__ls, pred = new Function('st', 'LS', 'return (' + src + ')'); let st = L.S.game, n = 0;
  while (st.phase === 'play' && n++ < (max || 20000) && !pred(st, L.LS)) st = L.LS.apply(st, st.turn, L.LS.botAction(st, st.turn));
  L.S.game = st; L.R.setState(null); L.onState(); return pred(st, L.LS);
}, [src, max]);
const stage = (p, src, arg) => p.evaluate(([src, arg]) => { const L = window.__ls, st = JSON.parse(JSON.stringify(L.S.game)); const r = new Function('st', 'LS', 'arg', src)(st, L.LS, arg); st.v++; L.S.game = st; L.R.setState(null); L.onState(); return r; }, [src, arg]);
const coach = p => p.evaluate(() => { const c = document.getElementById('coach'); const hi = [...document.querySelectorAll('.coachHi')]; const a = c.getBoundingClientRect(); const over = hi.some(e => { const b = e.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }); return { vis: !c.classList.contains('hidden'), step: c.dataset.step, hi: hi.map(e => e.id || e.className).join(','), over, wait: !!c.querySelector('.wait') }; });
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
const toasts = p => p.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent));

async function run(kind) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS }), errs = [];
  try {
    const ctx = await b.newContext(kind === 'phone' ? PHONE : DESK); if (!(await serverUp())) await serveFolder(ctx);
    const p = await ctx.newPage(); p.setDefaultTimeout(240000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::|supabase|404/i.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.addInitScript(() => { window.LS_TEST_SPEED = 0.05; window.LS_TOAST_MS = 30000; window.LS_CARD_MS = 30000; });
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); localStorage.setItem('ls:fast', 'true'); }); await p.reload();
    await p.evaluate(() => { window.__bumps = []; new MutationObserver(ms => { for (const m of ms) if (m.target.classList && m.target.classList.contains('bump')) window.__bumps.push(m.target.id); }).observe(document.getElementById('game'), { subtree: true, attributes: true, attributeFilter: ['class'] }); });
    await p.evaluate(() => window.__ls.startLocal([{ name: 'Rosa' }, { name: 'Gen. Bot', bot: true }]));

    // ---- 1. the tour starts by itself while the invaders move first ----
    ok(await waitFor(p, () => { const c = document.getElementById('coach'); return !c.classList.contains('hidden') && c.dataset.step === 'goal'; }, null, 30000), `${kind}: the guided tour starts by itself in a first war`);
    let c = await coach(p); ok(c.hi.includes('citiesBox') && !c.over, `${kind}: step 1 highlights the cities counter and doesn't cover it (${c.hi})`);
    await sleep(600); await p.screenshot({ path: SHOT(`${kind}-1-tour-start`), type: 'jpeg', quality: 80 });
    const seen = ['goal'];
    await click(p, '#coach [data-next]'); c = await coach(p); seen.push(c.step); ok(c.step === 'order' && c.hi.includes('who') && !c.over, `${kind}: Next: "${c.step}", the power chips highlighted`);
    await click(p, '#coach [data-back]'); c = await coach(p); ok(c.step === 'goal', `${kind}: Back returns to "${c.step}"`);
    await click(p, '#coach [data-next]'); await click(p, '#coach [data-next]'); c = await coach(p); seen.push(c.step); ok(c.step === 'away' && !!c.hi && !c.over, `${kind}: "${c.step}" highlights ${c.hi}`);
    await click(p, '#coach [data-next]'); c = await coach(p); seen.push(c.step);
    ok(c.step === 'tower' && c.wait, `${kind}: the "Try it now" tower step waits for your turn while the invaders move`);
    // to your first turn (the invaders' moves are fast-forwarded)
    ok(await ffwd(p, 'st.turn === 0 && st.step === "reinforce"'), `${kind}: your first turn`); await idle(p);
    await waitFor(p, () => !document.querySelector('#coach .wait'), null, 10000);
    c = await coach(p); ok(c.step === 'tower' && !c.wait && c.hi.includes('panel') && !c.over, `${kind}: on your turn the tower step highlights the dock (${c.hi})`);
    const tw = await p.evaluate(() => [...document.querySelectorAll('#panel .choices .ch')].map(e => e.textContent));
    ok(tw.length >= 2 && tw.every(t => /from the invaders|far from the front/.test(t) && /guard/.test(t)), `${kind}: tower sites side by side: ${tw.slice(0, 3).join(' | ')}`);
    const advT = await p.evaluate(() => document.querySelector('#coachLine .go2') && document.querySelector('#coachLine .go2').textContent);
    ok(/^💡 Build a laser tower in .+ \(12 of 12 left\)/.test(advT || ''), `${kind}: the advice line: "${advT}"`);
    await p.screenshot({ path: SHOT(`${kind}-2-tour-tower-step`), type: 'jpeg', quality: 80 });
    const lasers0 = await p.evaluate(() => document.getElementById('lasers').textContent);
    await click(p, '#panel .choices .ch.best'); await idle(p); await sleep(400);
    c = await coach(p); ok(c.step === 'cards', `${kind}: building the tower moves the tour on by itself (now "${c.step}")`);
    const fl = await p.evaluate(() => window.__ls.S.flowLog.map(x => x.text));
    ok(fl.some(t => /^🗼 A tower rises over .+ \(1 of 12 built\)$/.test(t)), `${kind}: the tower beat's toast: "${fl.find(t => /tower rises/.test(t))}"`);
    ok(await p.evaluate(l0 => document.getElementById('lasers').textContent !== l0 && /1$/.test(document.getElementById('lasers').textContent.trim()), lasers0) && await p.evaluate(() => window.__bumps.includes('lasers')), `${kind}: the towers counter ticks from 0 to 1 with a pulse`);
    await p.screenshot({ path: SHOT(`${kind}-3-tower-built-toast`), type: 'jpeg', quality: 80 });
    const sm1 = await small(p, '#coach button, #coachLine button, #panel .choices .ch');
    ok(!sm1.length, `${kind}: tour, advice and choice buttons are at least 44 px${sm1.length ? ' ' + JSON.stringify(sm1.slice(0, 4)) : ''}`);
    await click(p, '#coach [data-skip]'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('ls:tour') === '"done"'), `${kind}: Skip tour ends it and it won't start again (tour seen: ${seen.join(', ')}, cards)`);

    // ---- 2. the advice line: tap, off, on ----
    await click(p, '#panel button.go'); await idle(p); // On to movement
    const adv = await p.evaluate(() => ({ step: window.__ls.S.game.step, k: document.getElementById('coachLine').dataset.k, t: document.querySelector('#coachLine .go2').textContent }));
    ok(adv.step === 'move' && ['move', 'retake', 'bare', 'cut', 'next'].includes(adv.k) && adv.t.length > 12, `${kind}: the advice line follows the game into the ${adv.step} step: "${adv.t}"`);
    await click(p, '#coachLine .x'); await sleep(150);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('ls:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await click(p, '#menuBtn'); await click(p, '#mCoach'); await sleep(150);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);

    // ---- 3. battles: the targets side by side, and blocked orders explain themselves ----
    await ffwd(p, 'st.turn === 0 && st.step === "battle"', 50); await idle(p);
    const sc = await stage(p, `
      const N = LS.N, Z = LS.Z; st.attacked = {}; st.sp = N.map(() => Z());
      // an invader stack with no US units next to it, and one the US can reach
      const far = N.find(n => !n.zone && LS.isInv(st.own[n.id]) && LS.tot(st.n[n.id]) && !n.adj.some(y => st.own[y] === 0)) || N.find(n => !n.zone && !n.city && st.own[n.id] === 0 && n.adj.every(y => !N[y].zone));
      if (st.own[far.id] === 0) { st.own[far.id] = 1; st.n[far.id] = Object.assign(Z(), { i: 2 }); for (const y of far.adj) if (st.own[y] === 0) { st.own[y] = 1; } }
      const near = N.find(n => !n.zone && n.id !== far.id && !far.adj.includes(n.id) && st.own[n.id] === 0 && n.adj.some(y => !N[y].zone && y !== far.id && !far.adj.includes(y) && st.own[y] === 0 && LS.tot(st.n[y])));
      st.own[near.id] = 1; st.n[near.id] = Object.assign(Z(), { i: 1, t: 1 }); st.laser[near.id] = 0;
      return { far: far.id, farName: far.name, near: near.id, nearName: near.name };`);
    await idle(p);
    const opts = await p.evaluate(() => [...document.querySelectorAll('#panel .choices .ch')].map(e => e.textContent));
    ok(opts.length >= 1 && opts.every(t => /\d+% to clear/.test(t) && /hits on [56]\+/.test(t)), `${kind}: attack targets side by side with odds: ${opts.slice(0, 3).join(' | ')}`);
    await p.evaluate(() => { document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); });
    await p.evaluate(([id]) => { const r = document.getElementById('stage').getBoundingClientRect(); window.__ls.onTap(id, r.width / 2, r.height / 2); }, [sc.far]);
    await sleep(200);
    const tb = await toasts(p), card = await p.evaluate(() => [...document.querySelectorAll('#card .chk span')].map(s => s.textContent));
    ok(tb.some(t => t.startsWith(`Can't attack ${sc.farName}: no fresh units of yours next to it`)), `${kind}: tapping a target you can't reach says why: "${tb.find(t => /Can't/.test(t))}"`);
    ok(card.includes('✓ your turn') && card.includes('✓ the battle step') && card.includes('✗ no fresh units of yours next to it'), `${kind}: the card lists the checklist: ${card.join(' | ')}`);
    await p.screenshot({ path: SHOT(`${kind}-4-blocked-attack-checklist`), type: 'jpeg', quality: 80 });
    // pick a real target, take every attacker off: Attack! explains itself instead of doing nothing
    await p.evaluate(id => { const L = window.__ls; L.hideCard(); L.S.atkAt = id; L.S.atkU = L.LS.Z(); L.refresh(); }, sc.near); await sleep(200);
    ok(await p.evaluate(() => { const b = [...document.querySelectorAll('#panel .btn.war')][0]; return b && b.getAttribute('aria-disabled') === 'true'; }), `${kind}: with no attackers picked, Attack! looks greyed out`);
    await click(p, '#panel .btn.war'); await sleep(200);
    ok((await toasts(p)).some(t => t.startsWith(`Can't attack ${sc.nearName}:`) && /pick attackers \(\d+ fresh units? next to it\)/.test(t)), `${kind}: ...and tapping it says "pick attackers" with the count`);
    ok(await p.evaluate(() => window.__ls.S.game.step === 'battle' && !window.__ls.S.game.attacked[window.__ls.S.atkAt]), `${kind}: no order was given`);
    await p.evaluate(() => { const L = window.__ls; L.S.atkAt = null; L.S.atkU = null; L.refresh(); });

    // ---- 4. a resource beat: retake an empty city in the advance ----
    await click(p, '#panel button.go'); await idle(p); // Done with battles -> advance
    const rc = await stage(p, `
      const N = LS.N, Z = LS.Z, den = N.find(n => n.name === 'Denver').id, y = N[den].adj.find(q => !N[q].zone);
      st.own[den] = 1; st.n[den] = Z(); st.laser[den] = 0; st.own[y] = 0; st.n[y] = Object.assign(Z(), { i: 1, t: 1, m: 1 }); st.mv = N.map(() => Z()); st.lk = N.map(() => Z());
      return { den, y, held: LS.invCities(st), hand: st.hand.length };`);
    await idle(p);
    ok(await p.evaluate(h => document.getElementById('cities').textContent === `${h}/18`, rc.held), `${kind}: the cities counter reads ${rc.held}/18 before`);
    await p.evaluate(() => { window.__bumps = []; });
    await p.evaluate(([y, d]) => { const L = window.__ls, r = document.getElementById('stage').getBoundingClientRect(); L.onTap(y, r.width / 2, r.height / 2); L.onTap(d, r.width / 2, r.height / 2); }, [rc.y, rc.den]);
    ok(await waitFor(p, () => window.__ls.S.flowLog.some(x => x.kind === 'move'), null, 60000), `${kind}: the capture beat plays`);
    await sleep(150);
    const cap = await p.evaluate(() => window.__ls.S.flowLog.filter(x => x.kind === 'move').pop().text);
    ok(cap === `🗽 Denver is free! +1 card next turn (invaders hold ${rc.held - 1} of 18)`, `${kind}: the toast says "${cap}"`);
    ok((await toasts(p)).some(t => t === cap), `${kind}: the toast is on screen`);
    await p.screenshot({ path: SHOT(`${kind}-5-city-retaken-toast`), type: 'jpeg', quality: 80 });
    await idle(p); await sleep(300);
    ok(await p.evaluate(h => document.getElementById('cities').textContent === `${h}/18` && window.__bumps.includes('citiesBox'), rc.held - 1), `${kind}: the cities counter ticks to ${rc.held - 1}/18 with a pulse`);
    ok(await p.evaluate(() => window.__ls.S.game.log.some(l => /The United States retakes Denver \(a bonus card next turn\)/.test(l.t))), `${kind}: the war log keeps it`);
    // end the turn; the invaders move (fast-forwarded to the Atlantic's last step, then played out); the draw beat
    await click(p, '#panel button.go'); await sleep(300);
    ok(await ffwd(p, 'st.turn === 3 && st.step === "advance"'), `${kind}: the invaders' turns`);
    await p.evaluate(() => { window.__bumps = []; });
    ok(await waitFor(p, () => { const L = window.__ls; return L.S.game.turn === 0 && L.S.game.step === 'reinforce' && !L.R.busy(); }, null, 400000), `${kind}: back to your turn`);
    await sleep(300);
    const dr = await p.evaluate(() => window.__ls.S.flowLog.filter(x => x.kind === 'draw').pop());
    const hand1 = await p.evaluate(() => window.__ls.S.game.hand.length);
    ok(!!dr && dr.text === `📻 +3 cards: 2 a turn + 1 for 1 city retaken (hand ${hand1})`, `${kind}: the draw: "${dr && dr.text}"`);
    ok(await p.evaluate(h => document.getElementById('handN').textContent === `📻${h}` && window.__bumps.includes('handN'), hand1), `${kind}: the 📻 counter ticks up to ${hand1}`);
    const away = await p.evaluate(() => !document.getElementById('away').classList.contains('hidden') && document.getElementById('away').textContent);
    ok(!!away && /While you were away/.test(away) && /(Landed|Battles|You lost|No cities lost|retook|Cut off)/.test(away), `${kind}: "While you were away": ${away && away.slice(19, 200)}`);
    await p.screenshot({ path: SHOT(`${kind}-6-while-you-were-away`), type: 'jpeg', quality: 80 });
    const sm2 = await small(p, '#away button, #coachLine button');
    ok(!sm2.length, `${kind}: the away box and advice buttons are at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);

    // ---- 5. intents on a card, arrows on the map ----
    const it = await p.evaluate(() => { const L = window.__ls, I = L.Help.intents(L.vw(), 0).filter(i => i.at != null); return I[0] ? { at: I[0].at, text: I[0].text } : null; });
    if (it) {
      await p.evaluate(at => { const L = window.__ls, r = document.getElementById('stage').getBoundingClientRect(); L.R.focusNode(at, 2.2); L.onHover(at, r.width * 0.62, r.height * 0.2); }, it.at);
      await sleep(2500);
      const nx = await p.evaluate(() => [...document.querySelectorAll('#card .nx')].map(e => e.textContent));
      ok(nx.length > 0 && nx.every(t => /^Next (Pacific|Sierra|Atlantic) turn: likely attacks .+ from .+ \(\d+ against \d+, about \d+% to clear it\)$/.test(t)), `${kind}: hovering a territory shows its intents: "${nx[0]}"`);
      const st = await p.evaluate(() => (document.querySelector('#card .st') || {}).textContent);
      ok(!!st, `${kind}: the card has the territory's status: "${st}"`);
      await p.screenshot({ path: SHOT(`${kind}-7-intents-card`), type: 'jpeg', quality: 80 });
      await p.evaluate(() => window.__ls.onHover(-1));
    } else ok(false, `${kind}: no intents to show`);

    // ---- the tour replays from the menu and from How to play ----
    await click(p, '#menuBtn'); await click(p, '#mTour'); await sleep(200);
    c = await coach(p); ok(c.vis && c.step === 'goal' && !c.over, `${kind}: the ☰ menu replays the tour`);
    await click(p, '#coach [data-skip]'); await sleep(100);
    await click(p, '#menuBtn'); await click(p, '#mRules'); await sleep(200);
    ok(await p.evaluate(() => /Help on screen/.test(document.getElementById('overlayRoot').textContent) && /While you were away/.test(document.getElementById('overlayRoot').textContent) && /Next Pacific turn/.test(document.getElementById('overlayRoot').textContent)), `${kind}: How to play explains the help on screen`);
    await click(p, '#rTour'); await sleep(200);
    c = await coach(p); ok(c.vis && c.step === 'goal', `${kind}: How to play replays the tour`);
    await click(p, '#coach [data-skip]');

    // ---- 6. an invader's first war: its own tour, and the landing step waits for the real landing ----
    if (kind === 'desktop') {
      await p.evaluate(() => { localStorage.setItem('ls:tour', '""'); window.__ls.startLocal([{ name: 'Gen. Bot', bot: true }, { name: 'Rosa' }]); });
      ok(await waitFor(p, () => { const c = document.getElementById('coach'); return !c.classList.contains('hidden') && c.dataset.step === 'goal' && /You lead the invasion/.test(c.textContent); }, null, 30000), `${kind}: an invader's first war starts the invader tour`);
      await click(p, '#coach [data-next]'); await click(p, '#coach [data-next]'); await idle(p); await sleep(300);
      c = await coach(p); ok(c.step === 'land' && c.hi.includes('wave') && !c.over, `${kind}: the landing step highlights the wave (${c.hi})`);
      const advI = await p.evaluate(() => document.querySelector('#coachLine .go2').textContent);
      ok(/^💡 Land 20 units: .+ is a good zone/.test(advI), `${kind}: the invader's advice line: "${advI}"`);
      await p.screenshot({ path: SHOT(`${kind}-8-invader-tour-landing`), type: 'jpeg', quality: 80 });
      const z = await p.evaluate(() => { const L = window.__ls; return L.LS.N.find(n => n.zone && n.power === 1).id; });
      await p.evaluate(z => { const r = document.getElementById('stage').getBoundingClientRect(); window.__ls.onTap(z, r.width / 2, r.height / 2); }, z);
      ok(await waitFor(p, () => document.getElementById('coach').dataset.step === 'move', null, 30000), `${kind}: landing a unit moves the invader tour on by itself`);
      await click(p, '#coach [data-skip]');
      // a new war after Skip: the tour stays away
      await p.evaluate(() => window.__ls.startLocal([{ name: 'Rosa' }, { name: 'Gen. Bot', bot: true }])); await sleep(2500);
      ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${kind}: after Skip, a new war doesn't start the tour again`);
    }
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => { for (const k of which === 'both' ? ['desktop', 'phone'] : [which]) await run(k); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0); })();
