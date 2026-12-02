// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
// A first battle against a bot (2 armies, no options):
//   1. the guided tour starts by itself while you hide your army and highlights each step's target (on a phone the card
//      never covers its target); Back works; "Try it now" moves on by itself when you place pieces; Skip ends it for good;
//   2. a blocked action explains itself: Lock it in with pieces left shows its checklist ("✗ 0 of 40 placed");
//   3. the 💡 advice line shows with numbers, opens the square it names when tapped, turns off with ✕ and back on from ☰;
//   4. hover (mouse) or tap (touch) an enemy piece: its card says what it could be and what it can do next turn
//      ("Next Gen. … turn:"); tapping empty ground closes it; a long press looks without picking the piece (desktop);
//   5. in play, a bomb and an unreachable square say why with a checklist;
//   6. a selected piece shows its choices side by side, each attack with its odds;
//   7. a fight is a beat: a note with the numbers, the piece counter in the top strip ticks, the dispatches keep it;
//   8. the tour replays from ☰ and from How to play, which explains the help on screen;
//   9. a 4-army battle: the tour doesn't start again, and "While you were away" sums up the three rivals' moves.
// Tap targets in the new UI are at least 44 px; no page errors. Screenshots: tests/shots/ux-<size>-*.jpg.
// It serves the game folder itself on a free port (or uses IV_URL).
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
const lastChk = p => p.evaluate(() => [...document.querySelectorAll('#toasts .toast.chk')].map(t => t.textContent).pop() || '');
const myTurn = (p, ms) => waitFor(p, () => { const I = window.__iv; return I.canAct() && !I.R.busy(); }, null, ms || 240000);
// the page position of a square's middle (for real mouse and touch events)
const cellAt = (p, c) => p.evaluate(c => { const [x, y] = window.__iv.R.cellScreen(c), r = document.getElementById('fieldWrap').getBoundingClientRect(); return [r.left + x, r.top + y]; }, c);
// the page position of a piece's top face (a press on the ground under a tall block can land on the block in front)
const pieceAt = (p, c) => p.evaluate(c => { const R = window.__iv.R, r = document.getElementById('fieldWrap').getBoundingClientRect(), t = R._debug && R._debug.blockTop(c); const q = t ? R._debug.project(t) : R.cellScreen(c); return [r.left + q[0], r.top + q[1]]; }, c);

async function run(kind, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::/.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); localStorage.setItem('iv:fastBots', 'true'); });
    await p.reload(); await p.click('#startBots');

    // ---- 1. the guided tour starts by itself in a first battle ----
    ok(await waitFor(p, () => { const c = document.getElementById('coach'); return !c.classList.contains('hidden') && c.dataset.step === 'goal'; }, null, 60000), `${kind}: the guided tour starts by itself while you hide your army`);
    ok(await p.evaluate(() => !!document.querySelector('#chips.coachHi')), `${kind}: step 1 highlights the armies strip`);
    await sleep(500); await p.screenshot({ path: SHOT(`${kind}-1-tour-start`), type: 'jpeg', quality: 80 });
    const seen = [], covered = [];
    const look = async () => p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'); let cover = false; if (hi) { const a = c.getBoundingClientRect(), r = hi.getBoundingClientRect(); cover = a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom; } return { id: c.dataset.step, hi: !!hi, cover }; });
    const note = s => { seen.push(s.id + (s.hi ? '*' : '')); if (s.cover) covered.push(s.id); };
    let s = await look(); note(s);
    await p.click('#coach [data-next]'); await sleep(200); s = await look(); note(s);
    ok(s.id === 'home' && s.hi && await p.evaluate(() => document.getElementById('hint').classList.contains('coachHi')), `${kind}: step 2 highlights the orders line (your home rows)`);
    await p.click('#coach [data-back]'); await sleep(150); ok((await look()).id === 'goal', `${kind}: Back goes to the step before`);
    await p.click('#coach [data-next]'); await sleep(150); await p.click('#coach [data-next]'); await sleep(200); s = await look(); note(s);
    ok(s.id === 'ranks' && s.hi && await p.evaluate(() => document.querySelector('#panel .tray').classList.contains('coachHi')), `${kind}: step 3 highlights your pieces`);
    await p.click('#coach [data-next]'); await sleep(200); s = await look(); note(s);
    ok(s.id === 'try' && s.hi && /Try it now/.test(await p.textContent('#coach')), `${kind}: step 4 says "Try it now" and highlights Fill the rest`);
    if (kind === 'phone') await p.screenshot({ path: SHOT(`${kind}-1b-tour-try`), type: 'jpeg', quality: 80 });
    await p.click('#fillBtn'); await sleep(400);
    s = await look(); ok(s.id === 'lock' && await p.evaluate(() => window.__iv.S.draft.size === 40), `${kind}: placing pieces moves the tour on by itself (to "${s.id}")`);
    note(s);
    for (let i = 0; i < 4; i++) { await p.click('#coach [data-next]'); await sleep(200); s = await look(); note(s); }
    ok(seen.length === 9 && seen.filter(x => x.endsWith('*')).length === 9 && s.id === 'advice', `${kind}: the tour's 9 steps, each highlighting its target (${seen.join(' ')}; * = highlighted)`);
    ok(!covered.length, `${kind}: the coach card never covers its own target${covered.length ? ' (covered: ' + covered.join(', ') + ')' : ''}`);
    const sm0 = await small(p, '#coach button');
    ok(!sm0.length, `${kind}: tour buttons are at least 44 px${sm0.length ? ' ' + JSON.stringify(sm0) : ''}`);
    await p.click('#coach [data-skip]'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('iv:tour') === '"done"'), `${kind}: Skip tour ends it, and it won't start again`);

    // ---- 2. Lock it in with pieces left explains itself ----
    await p.click('#panel button:has-text("Clear")'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('lockBtn').getAttribute('aria-disabled') === 'true'), `${kind}: Lock it in is greyed with nothing placed`);
    await p.click('#lockBtn', { force: true }); await sleep(200); // aria-disabled: a person can still tap it and is told why
    let chk = await lastChk(p);
    ok(/Not ready to lock it in/.test(chk) && /✗ 0 of 40 placed/.test(chk) && /✗ 0 of 1 Flag/.test(chk) && await p.evaluate(() => !window.__iv.S.game.ready[0]), `${kind}: tapping it shows the checklist and locks nothing: "${chk.slice(0, 90)}…"`);
    await p.screenshot({ path: SHOT(`${kind}-2-blocked-setup`), type: 'jpeg', quality: 80 });
    const advSetup = await p.evaluate(() => document.getElementById('coachLine').textContent);
    ok(/^💡 Hide your 40 pieces/.test(advSetup), `${kind}: the 💡 line helps while you set up: "${advSetup.slice(0, 80)}…"`);
    // a sound layout with a Scout in the open lane on the left of your front row, then Lock it in
    await p.evaluate(() => { const I = window.__iv, S = I.S, IV = I.IV, cells = IV.makeSetup(S.game, 0, 'balanced', [], Math.random), m = new Map(cells), front = 60, sc = cells.find(x => x[1] === 2)[0], r = m.get(front); m.set(front, 2); m.set(sc, r); S.draft = m; I.refresh(); });
    await p.click('#lockBtn');
    ok(await myTurn(p, 60000), `${kind}: locked in; the battle starts on your move`);

    // ---- 3. the advice line ----
    const line = await p.evaluate(() => { const c = document.getElementById('coachLine'); return !c.classList.contains('hidden') && c.textContent; });
    ok(!!line && /^💡 /.test(line) && /\d/.test(line), `${kind}: the advice line shows with numbers: "${(line || '').slice(0, 120)}"`);
    await p.screenshot({ path: SHOT(`${kind}-3-advice`), type: 'jpeg', quality: 80 });
    const a0 = await p.evaluate(() => { const I = window.__iv, a = I.Help.advice(I.IV.fog(I.S.game, 0), 0)[0]; return { cell: a.cell, sel: a.sel, k: a.k }; });
    await p.click('#coachLine .go2'); await sleep(1200);
    if (a0.cell != null) ok(await p.evaluate(a => !document.getElementById('card').classList.contains('hidden') && window.__iv.S.cardCell === a.cell && (a.sel == null || window.__iv.S.sel === a.sel), a0), `${kind}: tapping the advice line (${a0.k}) looks at its square, opens its card and picks the piece it names`);
    else ok(await p.evaluate(() => document.querySelectorAll('#toasts .toast').length > 0), `${kind}: tapping the advice line (${a0.k}) repeats it as a note`);
    await p.evaluate(() => { window.__iv.S.sel = null; window.__iv.hideCard(); window.__iv.refresh(); });
    const sm1 = await small(p, '#coachLine button');
    ok(!sm1.length, `${kind}: the advice buttons are at least 44 px${sm1.length ? ' ' + JSON.stringify(sm1) : ''}`);
    await p.click('#coachLine .x'); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('iv:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await p.click('#menuBtn'); await p.click('#mCoach'); await sleep(200);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);

    // ---- 4. cards and intents: hover or tap an enemy piece ----
    const foe = await p.evaluate(() => { const st = window.__iv.S.game; return st.pieces.find(q => q.alive && q.o === 1 && Math.floor(q.pos / 10) === 3 && q.pos % 10 === 0).pos; });
    const [fx, fy] = await cellAt(p, foe);
    if (kind === 'desktop') await p.mouse.move(fx, fy, { steps: 4 }); else await p.touchscreen.tap(fx, fy);
    ok(await waitFor(p, c => window.__iv.S.cardCell === c && !document.getElementById('card').classList.contains('hidden'), foe, 5000), `${kind}: ${kind === 'desktop' ? 'hovering' : 'tapping'} an enemy piece opens its card`);
    const card = await p.evaluate(() => document.getElementById('card').innerText);
    ok(/unknown piece/.test(card) && /Could be: /.test(card) && /Next Gen\. \w+ turn:/.test(card), `${kind}: the card says what it could be and what it can do next turn: "${card.replace(/\n/g, ' · ').slice(0, 220)}"`);
    await p.screenshot({ path: SHOT(`${kind}-4-card-and-intent`), type: 'jpeg', quality: 80 });
    const [ex, ey] = await cellAt(p, 54); // open ground in the middle
    if (kind === 'desktop') { await p.mouse.move(ex, ey, { steps: 3 }); await p.mouse.click(ex, ey); } else await p.touchscreen.tap(ex, ey);
    await sleep(300);
    ok(await p.evaluate(() => document.getElementById('card').classList.contains('hidden')), `${kind}: tapping empty ground closes the card`);
    if (kind === 'desktop') { // a long press on your own piece looks without picking it
      const [mx, my] = await pieceAt(p, 61); await p.mouse.move(mx, my); await p.mouse.down(); await sleep(750); await p.mouse.up(); await sleep(300);
      ok(await p.evaluate(() => window.__iv.S.cardCell === 61 && !document.getElementById('card').classList.contains('hidden') && window.__iv.S.sel == null), `${kind}: a long press on your piece opens its card without picking it`);
      await p.evaluate(() => window.__iv.hideCard());
    }

    // ---- 5. blocked actions in play explain themselves ----
    const bomb = await p.evaluate(() => window.__iv.S.game.pieces.find(q => q.alive && q.o === 0 && q.r === 11).pos);
    await p.evaluate(c => window.__iv.onTap(c), bomb); await sleep(200);
    chk = await lastChk(p);
    ok(/Can't move your Bomb/.test(chk) && /✓ your move/.test(chk) && /✗ bombs don't move/.test(chk), `${kind}: tapping a bomb says why it can't move: "${chk}"`);
    await p.evaluate(() => window.__iv.onTap(60)); await sleep(150);
    await p.evaluate(() => window.__iv.onTap(59)); await sleep(200);
    chk = await lastChk(p);
    ok(/Can't go there/.test(chk) && /✓ your Scout \(2\)/.test(chk) && /✗ no diagonals/.test(chk) && await p.evaluate(() => window.__iv.S.sel === 60), `${kind}: a square your Scout can't reach says why, and the Scout stays picked: "${chk}"`);
    await p.screenshot({ path: SHOT(`${kind}-5-blocked-in-play`), type: 'jpeg', quality: 80 });

    // ---- 6. the real choices of the selected Scout, side by side ----
    const opts = await p.evaluate(() => [...document.querySelectorAll('#panel .aopt')].map(b => b.textContent));
    ok(opts.length >= 2 && opts.some(t => /^⚔ Attack the unknown \(run 3\)win \d+% · lose \d+%/.test(t)) && opts.some(t => /^Run \d forward/.test(t)), `${kind}: the Scout's choices side by side: ${opts.join(' | ')}`);
    const sm2 = await small(p, '#panel .aopt');
    ok(!sm2.length, `${kind}: the choices are at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);
    await p.evaluate(() => { const e = document.querySelector('#panel .aopts'); if (e) e.scrollIntoView({ block: 'nearest' }); });
    await p.screenshot({ path: SHOT(`${kind}-6-choices`), type: 'jpeg', quality: 80 });

    // ---- 7. a fight is a beat: the note with its numbers, the counter ticks, the dispatches keep it ----
    const before = await p.evaluate(() => [...document.querySelectorAll('#chips .chip')].map(c => +c.dataset.n));
    await p.evaluate(() => { window.__chips = []; clearInterval(window.__ck); window.__ck = setInterval(() => { const t = [...document.querySelectorAll('#chips .chip')].map(c => c.dataset.n + (c.classList.contains('tick') ? '!' : '')).join('/'); if (window.__chips[window.__chips.length - 1] !== t) window.__chips.push(t); }, 40); });
    await p.click('#panel .aopt.atk');
    ok(await waitFor(p, () => window.__iv.S.flowLog.length > 0, null, 60000), `${kind}: the fight plays and its beat comes`);
    await sleep(150);
    const fl = await p.evaluate(() => ({ log: window.__iv.S.flowLog[0], toast: [...document.querySelectorAll('#toasts .toast.flow')].map(t => t.textContent), floater: !!document.querySelector('#stage .floater'), dispatch: document.getElementById('log').textContent }));
    await p.screenshot({ path: SHOT(`${kind}-7-fight-beat`), type: 'jpeg', quality: 80 });
    ok(/^(⚔ \+1: your Scout \(2\) beat their \w+ \(\d+\)\. They have 39 of 40 left\.|💥 −1: your Scout \(2\) hit a bomb\. You have 39 of 40 left\.|−1: your Scout \(2\) fell to their \w+ \(\d+\)\. You have 39 of 40 left\.|Both fall: your Scout \(2\) and their Scout \(2\)\. You have 39 of 40 left\. They have 39 of 40 left\.|🏁)/.test(fl.log.text), `${kind}: the note has the numbers: "${fl.log.text}"`);
    ok(fl.toast.some(t => t === fl.log.text) && fl.floater, `${kind}: it shows as a note and a mark rises from the square`);
    ok(/scout/i.test(fl.dispatch) && /(beats|falls|hits a bomb|both fall)/.test(fl.dispatch), `${kind}: the dispatches keep it`);
    await sleep(400);
    const seq = await p.evaluate(() => { clearInterval(window.__ck); return window.__chips; }), after = await p.evaluate(() => [...document.querySelectorAll('#chips .chip')].map(c => +c.dataset.n));
    ok(after.some((n, i) => n === before[i] - 1) && seq.some(t => /!/.test(t)), `${kind}: the piece counter ticks down and pulses (${seq.slice(0, 4).join(' → ')}; ! = pulsing)`);

    // ---- 8. the tour comes back from the menu and How to play ----
    ok(await myTurn(p), `${kind}: back to my move after the bot's`);
    await p.click('#menuBtn'); await p.click('#mTour'); await sleep(250);
    ok(await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal'), `${kind}: the tour replays from the ☰ menu`);
    await p.click('#coach [data-skip]'); await sleep(150);
    await p.click('#menuBtn'); await p.click('#mRules'); await sleep(250);
    ok(await p.evaluate(() => /Help on screen/.test(document.getElementById('overlayRoot').textContent) && /💡 line/.test(document.getElementById('overlayRoot').textContent)), `${kind}: How to play explains the help on screen`);
    await p.click('#rTour'); await sleep(250);
    ok(await p.evaluate(() => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal'), `${kind}: How to play replays the tour`);
    await p.click('#coach [data-skip]'); await sleep(150);

    // ---- 9. a 4-army battle: no tour this time, and "While you were away" after the three rivals move ----
    await p.evaluate(() => localStorage.setItem('iv:opts', JSON.stringify({ n: 4, teams: false, quick: false, movingBombs: false, powers: false, fade: false })));
    await p.reload(); await p.click('#startBots'); await sleep(300);
    if (await p.$('.overlay #yes')) await p.click('.overlay #yes');
    ok(await waitFor(p, () => window.__iv.S.game && window.__iv.S.game.players.length === 4 && window.__iv.S.game.phase === 'setup', null, 30000), `${kind}: a 4-army battle starts`);
    await sleep(1500);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${kind}: the tour doesn't start again after Skip`);
    await p.evaluate(() => { const I = window.__iv, S = I.S; I.commit(S.viewer, { t: 'setup', cells: I.IV.makeSetup(S.game, S.viewer, 'balanced', [], Math.random) }); });
    ok(await myTurn(p, 60000), `${kind}: my first move`);
    await p.evaluate(() => { const I = window.__iv; I.commit(0, I.IV.botAction(I.S.game, 0)); });
    await sleep(500);
    ok(await myTurn(p), `${kind}: the three rivals move, then it is my move again`);
    await sleep(300);
    // (on a phone the box shows its first lines; the rest are in the dispatches)
    const away = await p.evaluate(() => { const a = document.getElementById('away'), S = window.__iv.S; return { shown: !a.classList.contains('hidden') && a.innerText, lines: S.away ? S.away.lines : [] }; });
    ok(!!away.shown && /While you were away/.test(away.shown) && away.lines.some(l => /^👣 .*moved once/.test(l)) && away.lines.some(l => /^You have \d+ of 28 pieces left\.$/.test(l)) && away.shown.includes(away.lines[0]), `${kind}: "While you were away" sums up the rivals' turns: ${away.lines.join(' / ').slice(0, 260)}`);
    await p.screenshot({ path: SHOT(`${kind}-8-while-you-were-away`), type: 'jpeg', quality: 80 });
    const sm3 = await small(p, '#away button');
    ok(!sm3.length, `${kind}: its close button is at least 44 px${sm3.length ? ' ' + JSON.stringify(sm3) : ''}`);
    await p.click('#away h5 button'); await sleep(150); ok(await p.evaluate(() => document.getElementById('away').classList.contains('hidden')), `${kind}: ✕ closes it`);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  let srv = null, url = process.env.IV_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  try { for (const k of which === 'both' ? ['desktop', 'phone'] : [which]) await run(k, url); } finally { if (srv) srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
