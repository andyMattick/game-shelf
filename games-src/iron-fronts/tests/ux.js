// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
// A first war against a bot (Eastern Front, Germany, taking turns):
//   1. no tour starts by itself; from the menu it highlights each step's target (on a phone the card never
//      covers its target); Back works; "Try it now" moves on by itself when you buy; Skip ends it for good;
//   2. the 💡 advice line shows, flies to its place when tapped, turns off with ✕ and back on from the menu; the
//      enemy's plans show on its stacks' cards ("Next Soviet Union turn:");
//   3. a blocked action shows its checklist (a tank with $4: "✗ $4 of $6"; a place the selected stack can't reach);
//   4. the combat move lists every target in reach with its odds, side by side;
//   5. a resource beat: income at the end of the turn shows its toast with the numbers and the treasury counter ticks;
//   6. the round recap at the start of the next turn; the tour replays from the menu and from How to play.
// Tap targets in the new UI are at least 44 px; no page errors. With SHOTS=1, screenshots: tests/shots/ux-<size>-*.jpg.
// Desktop and phone play side by side.
// It serves the game folder itself on a free port (or uses IF_URL).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOT = n => path.join(__dirname, 'shots', `ux-${n}.jpg`);
const shot = (p, n) => (process.env.SHOTS ? p.screenshot({ path: SHOT(n), type: 'jpeg', quality: 80 }) : null); // SHOTS=1: also save the pictures
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => { const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const SIZES = { desktop: { viewport: { width: 1280, height: 800 } }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
// elements of the new UI smaller than 44 px
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
// a tap on a button that must be on screen with nothing over it (the software 3D board draws a frame or two a second, too slow for Playwright's own click)
const tap = async (p, sel) => { const there = s => { const e = document.querySelector(s); if (!e || !e.offsetWidth) return false; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!t && e.contains(t); }; if (!(await waitFor(p, there, sel))) throw new Error(sel + ' is not on screen, or covered'); return p.evaluate(s => document.querySelector(s).click(), sel); };
const idle = p => waitFor(p, () => { const I = window.__if; return !!I.S.game && !I.R.busy(); }, null, 120000);
// play this tab's seat with the game's own bot until pred holds (through the UI's commit, like taps)
async function playUntil(p, predSrc, ms, noIdle) {
  await p.evaluate(v => { window.IF_TEST_SPEED = v; }, noIdle ? 0.25 : 0.05); // fast through what nobody checks; the beats that are checked at the pace of the rest
  await p.evaluate(src => { const pred = new Function('st', 'I', 'return (' + src + ')'); clearInterval(window.__ap); window.__ap = setInterval(() => { const I = window.__if, S = I.S, st = S.game; if (!st || st.phase !== 'play' || S.acting || I.R.busy() || pred(st, I)) return; const pw = I.E.actor(st); if (pw < 0 || st.players[st.ctrl[pw]].bot) return; document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); const a = window.IFBots.botAction(st, pw); if (a) I.commit(pw, a, true); }, 70); }, predSrc);
  const r = await waitFor(p, src => { const I = window.__if; return new Function('st', 'I', 'return (' + src[0] + ')')(I.S.game, I) && (src[1] || !I.R.busy()); }, [predSrc, !!noIdle], ms || 240000);
  await p.evaluate(() => { clearInterval(window.__ap); window.IF_TEST_SPEED = 0.25; }); return r;
}
async function run(kind, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::/.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('if:th', '"eastern"'); localStorage.setItem('if:side', '"axis"'); localStorage.setItem('if:opts', JSON.stringify({ turns: true })); localStorage.setItem('if:fast', 'true'); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); });
    await p.reload(); await p.addInitScript(() => { window.IF_TEST_SPEED = 0.25; }); await p.evaluate(() => { window.IF_TEST_SPEED = 0.25; });
    await tap(p, '#startBots');

    // ---- 1. no tour by itself; the guided tour from the menu ----
    await waitFor(p, () => { const I = window.__if; return !!I.S.game && !!I.R && !I.R.busy(); }, null, 60000); await sleep(1500);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && !document.querySelector('.overlay')), `${kind}: a first game starts no tour by itself`);
    await tap(p, '#menuBtn'); await tap(p, '#mTour');
    ok(await waitFor(p, () => { const c = document.getElementById('coach'); return !c.classList.contains('hidden') && c.dataset.step === 'goal'; }, null, 60000), `${kind}: the guided tour starts from the menu`);
    ok(await p.evaluate(() => window.__if.S.game.step === 'buy' && !!document.querySelector('#meterBox.coachHi')), `${kind}: step 1 highlights the victory-cities bar`);
    await sleep(600); await shot(p, `${kind}-1-tour-start`);
    const seen = [], covered = [];
    const look = async () => p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'); let cover = false; if (hi) { const a = c.getBoundingClientRect(), r = hi.getBoundingClientRect(); cover = a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom; } return { id: c.dataset.step, hi: !!hi, cover }; });
    let s = await look(); seen.push(s.id + (s.hi ? '*' : '')); if (s.cover) covered.push(s.id);
    await tap(p, '#coach [data-next]'); await sleep(200); s = await look(); seen.push(s.id + (s.hi ? '*' : '')); if (s.cover) covered.push(s.id);
    ok(s.id === 'steps' && s.hi && await p.evaluate(() => document.querySelector('#hint .step').classList.contains('coachHi')), `${kind}: step 2 highlights the step tag (Buy)`);
    await tap(p, '#coach [data-back]'); await sleep(150); ok((await look()).id === 'goal', `${kind}: Back goes to the step before`);
    await tap(p, '#coach [data-next]'); await sleep(150); await tap(p, '#coach [data-next]'); await sleep(200); s = await look(); seen.push(s.id + (s.hi ? '*' : '')); if (s.cover) covered.push(s.id);
    ok(s.id === 'buy' && s.hi, `${kind}: step 3 highlights the shop`);
    await tap(p, '#coach [data-next]'); await sleep(200); s = await look(); seen.push(s.id + (s.hi ? '*' : '')); if (s.cover) covered.push(s.id);
    ok(s.id === 'try' && s.hi && /Try it now/.test(await p.textContent('#coach')), `${kind}: step 4 says "Try it now" on the first unit`);
    if (kind === 'phone') await shot(p, `${kind}-1b-tour-try`);
    await tap(p, '#panel .buy .q button[aria-label="One more"]'); await sleep(400);
    s = await look(); ok(s.id === 'orders' && await p.evaluate(() => window.__if.S.game.cart.inf === 1), `${kind}: buying moves the tour on by itself (to "${s.id}")`);
    seen.push(s.id + (s.hi ? '*' : '')); if (s.cover) covered.push(s.id);
    for (let i = 0; i < 5; i++) { await tap(p, '#coach [data-next]'); await sleep(150); s = await look(); seen.push(s.id + (s.hi ? '*' : '')); if (s.cover) covered.push(s.id); }
    ok(seen.map(x => x.replace('*', '')).join() === await p.evaluate(() => window.__if.Help.tourSteps(window.__if.S.game.opts).map(t => t.id).join()) && seen.length === 10 && seen.filter(x => x.endsWith('*')).length >= 9, `${kind}: the tour's 10 steps, each highlighting its target (${seen.join(' ')}; * = highlighted)`);
    ok(!covered.length, `${kind}: the coach card never covers its own target${covered.length ? ' (covered: ' + covered.join(', ') + ')' : ''}`);
    const sm0 = await small(p, '#coach button');
    ok(!sm0.length, `${kind}: tour buttons are at least 44 px${sm0.length ? ' ' + JSON.stringify(sm0) : ''}`);
    await tap(p, '#coach [data-skip]'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('if:tour') === '"done"'), `${kind}: Skip tour ends it`);

    // ---- 2. the advice line and the enemy's plans ----
    const line = await p.evaluate(() => { const c = document.getElementById('coachLine'); return !c.classList.contains('hidden') && c.textContent; });
    ok(!!line && /^💡 /.test(line) && /\d/.test(line), `${kind}: the advice line shows with numbers: "${(line || '').slice(0, 120)}"`);
    const tgt = await p.evaluate(() => { const I = window.__if, st = I.S.game; const a = I.Help.advice(I.E.fog(st, 0), 0)[0]; return a && a.target; });
    if (tgt != null) { await tap(p, '#coachLine .go2'); await sleep(1200); ok(await p.evaluate(t => !document.getElementById('card').classList.contains('hidden') && document.querySelector('#card h4').textContent === window.__if.E.nodes(window.__if.S.game)[t].name, tgt), `${kind}: tapping the advice line flies to its place and opens its card`); }
    const intent = await p.evaluate(() => { const I = window.__if, st = I.S.game, list = I.Help.intents(I.E.fog(st, 0), 0); if (!list.length) return null; const g = list[0]; I.showCard(g.from[0], 200, 120, true); return { n: list.length, card: document.getElementById('card').textContent, text: g.text }; });
    ok(!!intent && /Next Soviet Union turn: likely attacks/.test(intent.card), `${kind}: an enemy stack's card says what it will do next turn (${intent ? intent.n + ' intents; "' + intent.text.slice(0, 90) + '"' : 'none'})`);
    await p.evaluate(() => window.__if.hideCard());
    await p.evaluate(() => window.__if.R.overview()); await sleep(1500);
    await shot(p, `${kind}-2-advice-and-enemy-plans`);
    await tap(p, '#coachLine .x'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('if:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await tap(p, '#menuBtn'); await tap(p, '#mCoach'); await sleep(200);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);

    // ---- 3. a blocked action explains itself ----
    await p.evaluate(() => { const I = window.__if; I.S.game.money[0] = 4; I.refresh(); }); await sleep(200);
    const tank = await p.$('#panel .buy:nth-child(3) .q button[aria-label="One more"]');
    ok(!!tank && await tank.getAttribute('aria-disabled') === 'true', `${kind}: the tank's + is greyed with $4`);
    await tank.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(200); await tank.click({ force: true }); await sleep(150);   // aria-disabled: a person can still tap it and is told why
    const chk = await p.evaluate(() => [...document.querySelectorAll('#toasts .toast.chk')].map(t => t.textContent).pop() || '');
    await shot(p, `${kind}-3-blocked-checklist`);
    ok(/Can't buy tank/.test(chk) && /✗ \$4 of \$6/.test(chk) && /✓ your buy step/.test(chk), `${kind}: tapping it shows the checklist: "${chk}"`);
    ok(await p.evaluate(() => window.__if.S.game.cart.tank == null), `${kind}: and buys nothing`);
    await p.evaluate(() => { const I = window.__if; I.S.game.money[0] = 40; I.refresh(); });

    // ---- 4. the combat move: every target in reach, with its odds, side by side ----
    ok(await playUntil(p, "st.step === 'combat' && I.E.actor(st) === 0"), `${kind}: on to the combat move`);
    const pick = await p.evaluate(() => { const I = window.__if, st = I.S.game, pa = I.Help.planAttacks(I.E.fog(st, 0), 0); for (const g of pa) for (const q of g.groups) if (!I.E.nodes(st)[q.from].sea && !I.E.check(st, 0, { t: 'move', from: q.from, to: g.to, u: q.u })) return { from: q.from, to: g.to, u: q.u }; return null; });
    if (pick) {
      // tap the stack, then keep the units the planner would send (the steppers do this by hand)
      await p.evaluate(x => window.__if.onTap(x, 200, 200), pick.from); await sleep(300);
      await p.evaluate(u => { const I = window.__if; if (I.S.selU) { I.S.selU.u = Object.assign({}, u); I.renderDock(); } }, pick.u); await sleep(300);
      const opts = await p.evaluate(() => [...document.querySelectorAll('#panel .aopt')].map(b => b.textContent));
      ok(opts.length >= 2 && opts.some(t => /\d+% to win/.test(t)) && opts.every(t => /to win|take it|sink/.test(t)), `${kind}: the dock lists ${opts.length} targets side by side: ${opts.slice(0, 3).join(' | ')}`);
      const sm1 = await small(p, '#panel .aopt, #coachLine button');
      ok(!sm1.length, `${kind}: the choices and the advice buttons are at least 44 px${sm1.length ? ' ' + JSON.stringify(sm1) : ''}`);
      await p.evaluate(() => { const e = document.querySelector('#panel .aopts'); if (e) e.scrollIntoView({ block: 'nearest' }); });
      await shot(p, `${kind}-4-attack-choices`);
      // a place the stack can't reach explains why
      const far = await p.evaluate(from => { const I = window.__if, st = I.S.game, D = I.E.board(st.th).DA[from]; for (let y = 0; y < D.length; y++) if (D[y] >= 4 && !I.E.nodes(st)[y].sea && I.E.isEnemy(st, st.own[y], 0) && !I.E.unitsAt(st, y).some(u => u.pw === 0)) return y; return -1; }, pick.from);
      if (far >= 0) { await p.evaluate(x => window.__if.onTap(x, 200, 200), far); await sleep(150); const t = await p.evaluate(() => [...document.querySelectorAll('#toasts .toast.chk')].map(t => t.textContent).pop() || ''); await shot(p, `${kind}-4b-out-of-reach`); ok(/Can't go to/.test(t) && /✗ out of reach/.test(t), `${kind}: tapping a place out of reach shows why: "${t}"`); }
      await p.evaluate(x => window.__if.onTap(x, 200, 200), pick.from); await sleep(200);
    } else ok(false, `${kind}: no attack to stage`);

    // ---- 5. the income beat at the end of the turn: a toast with the numbers, the counter ticks ----
    const before = await p.evaluate(() => ({ shown: document.getElementById('bank').textContent, money: window.__if.S.game.money[0], log: window.__if.S.flowLog.length }));
    await p.evaluate(() => { window.__bankSeen = []; clearInterval(window.__bk); window.__bankUp = 0; window.__bk = setInterval(() => { const t = document.getElementById('bank').textContent; if (window.__bankSeen[window.__bankSeen.length - 1] !== t) window.__bankSeen.push(t); if (document.getElementById('bankBox').classList.contains('up')) window.__bankUp++; }, 30); });
    ok(await playUntil(p, "(st.step === 'noncombat' || st.step === 'place') && I.E.actor(st) === 0"), `${kind}: the battles are over, on to the end of my turn`);
    ok(await playUntil(p, "I.S.flowLog.some(f => f.kind === 'income')", 300000, true), `${kind}: my turn ends and the income beat plays`);
    const inc = await p.evaluate(() => { const I = window.__if, f = I.S.flowLog.find(q => q.kind === 'income'), fx = I.S.game.fxq.find(q => q.kind === 'income' && q.pw === 0 && q.seq === f.seq); return { text: f.text, n: fx ? fx.n : null, toast: [...document.querySelectorAll('#toasts .toast.money')].map(t => t.textContent), log: I.S.game.log.some(l => l.who === 0 && /collects/.test(l.t)) }; });
    await shot(p, `${kind}-5-income-beat`);
    ok(inc.n > 0 && inc.text.startsWith(`💰 +$${inc.n} income for Germany`), `${kind}: the note says "${inc.text}"`);
    ok(inc.toast.some(t => t.startsWith('💰 +$')), `${kind}: the money note is on screen`);
    ok(inc.log, `${kind}: the war diary keeps it ("Germany collects ...")`);
    await idle(p); await sleep(800);
    const seq = await p.evaluate(() => { clearInterval(window.__bk); return window.__bankSeen; }), up = await p.evaluate(() => window.__bankUp);
    const fin = await p.evaluate(() => ({ text: document.getElementById('bank').textContent, money: window.__if.S.game.money[0] }));
    ok(fin.text === '$' + fin.money && seq.length >= 2 && seq[seq.length - 1] === '$' + fin.money && up > 0, `${kind}: the treasury counter waits for the beat, then ticks up to $${fin.money} with a gold pulse (${seq.slice(-6).join(' → ')})`);

    // ---- 6. while you were away; the tour comes back from the menu and How to play ----
    ok(await playUntil(p, "st.turn === 0 && st.step === 'buy' && st.round === 2", 300000), `${kind}: back to my turn`);
    const came = await waitFor(p, () => !!document.querySelector('.recap'), null, 30000), rec = came && await p.evaluate(() => document.querySelector('.recap').textContent);
    ok(!!rec && /Round 2/.test(rec) && /What happened/.test(rec) && /\$\d+/.test(rec), `${kind}: the recap sums up the round: "${(rec || '').slice(0, 260)}"`);
    await shot(p, `${kind}-6-recap`);
    const sm2 = await small(p, '.recap button, #coachLine button');
    ok(!sm2.length, `${kind}: its buttons are at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);
    ok(await p.evaluate(() => document.getElementById('away').classList.contains('hidden')), `${kind}: and nothing says it twice`);
    if (came) await tap(p, '.recap [data-close]'); await sleep(150); ok(await p.evaluate(() => !document.querySelector('.recap')), `${kind}: Go! closes it`);
    await tap(p, '#menuBtn'); await tap(p, '#mTour'); await sleep(250);
    ok(await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal'), `${kind}: the tour replays from the ☰ menu`);
    await tap(p, '#coach [data-skip]'); await sleep(150);
    await tap(p, '#menuBtn'); await tap(p, '#mRules'); await sleep(250);
    ok(await p.evaluate(() => /Help on screen/.test(document.getElementById('overlayRoot').textContent) && /💡 line/.test(document.getElementById('overlayRoot').textContent)), `${kind}: How to play explains the help on screen`);
    await tap(p, '#rTour'); await sleep(250);
    ok(await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal'), `${kind}: How to play replays the tour`);
    await tap(p, '#coach [data-skip]'); await sleep(150);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  let srv = null, url = process.env.IF_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  try { await Promise.all((which === 'both' ? ['desktop', 'phone'] : [which]).map(k => run(k, url).catch(e => ok(false, `${k}: stopped: ${e.message.split('\n')[0]}`)))); } finally { if (srv) srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
