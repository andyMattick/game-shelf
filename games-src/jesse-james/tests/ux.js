// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both] [jesse|posse|both]: the game explains itself, in the browser.
// A first chase on each side: as Jesse against 4 bot lawmen, and as a lawman with 3 bot partners against a bot Jesse.
//   1. the guided tour starts by itself and highlights each step's target (on a phone the card never covers it); Back;
//      the "Try it now" step waits for a real ride (picked from the rides listed side by side), then moves on; Done;
//   2. the 💡 advice line shows, taps through to the ride it means, turns off with ✕ and back on from ☰;
//   3. a resource beat: a ride that spends a ticket shows its toast with the numbers, and the counter ticks;
//   4. "While you were away" after the others' moves;
//   5. blocked actions explain themselves: a greyed Back trail and an unlit stop show their checklists;
//   6. cards and intents: a bot lawman's card says where he will likely ride next, with an arrow on the map; a long
//      press looks without riding; tapping empty ground closes the card;
//   7. the tour replays from ☰ and from How to play; Skip ends it for good.
// Tap targets of the new UI are at least 44 px. No page errors. Screenshots: tests/shots/ux-<size>-<side>-*.jpg.
// It serves the game folder itself on a free port (or uses JJ_URL).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const which = process.argv[2] || 'both', sides = process.argv[3] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOT = n => path.join(__dirname, 'shots', `ux-${n}.jpg`);
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => { const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const SIZES = { desktop: { viewport: { width: 1280, height: 800 } }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
const click = (p, sel) => p.$eval(sel, e => e.click());
// my move, with the board quiet (pi: the piece I play)
const myTurn = (p, pi, ms) => waitFor(p, pi => { const J = window.__jj, g = J.S.game; return !!g && (g.phase !== 'play' || (g.turn === pi && !J.R.busy() && !J.S.acting)); }, pi, ms || 240000);
const coach = p => p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'), a = hi && hi.getBoundingClientRect(), b = c.getBoundingClientRect(); return { vis: !c.classList.contains('hidden'), id: c.dataset.step, hi: !!hi, tgt: hi && (hi.id || hi.className.split(' ')[0] || hi.tagName), over: !!a && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom }; });
// wait until the camera has stopped moving over a stop or a piece (frames are slow with software WebGL)
async function settle(p, src, arg) { let last = null; for (let i = 0; i < 60; i++) { const xy = await p.evaluate(([src, arg]) => new Function('J', 'arg', 'return ' + src)(window.__jj, arg), [src, arg]); if (xy && last && Math.abs(xy[0] - last[0]) + Math.abs(xy[1] - last[1]) < 1.5) return xy; last = xy; await sleep(350); } return last; }
const stageXY = (p, xy) => p.evaluate(xy => { const r = document.getElementById('stage').getBoundingClientRect(); return [xy[0] + r.left, xy[1] + r.top]; }, xy);

async function run(kind, side, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const tag = `${kind}-${side}`, phone = kind === 'phone', pi = side === 'jesse' ? 0 : 1;
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(`${tag} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::|supabase/i.test(m.text())) errs.push(`${tag} CONSOLE ${m.text()}`); });
    await p.addInitScript(() => { window.JJ_TEST_SPEED = 0.35; });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); });
    await p.reload();
    // the posse side checks the help with one lawman of ours and bot partners (so a bot lawman's intent can be shown);
    // since Dec 12 the setup screen gives the player the whole posse, so this seating is made through the test hook
    if (side === 'posse') await p.evaluate(() => window.__jj.startLocal({ players: [{ name: 'Jesse James', side: 'j', bot: true }, { name: 'Rosa', side: 'l', bot: false }, { name: 'Agent Silas Ford', side: 'l', bot: true }, { name: 'Deputy Ruth Hale', side: 'l', bot: true }, { name: 'Agent Eli Moss', side: 'l', bot: true }], lawmen: 4, short: false, lawAssign: [1, 2, 3, 4], label: 'test' }));
    else await click(p, '#startBots');
    ok(await myTurn(p, pi), `${tag}: my first move`);

    // ---- 1. the tour starts by itself in a first game ----
    ok(await waitFor(p, () => { const c = document.getElementById('coach'); return !c.classList.contains('hidden') && c.dataset.step === 'goal' && !!document.querySelector('#roundBox.coachHi'); }, null, 60000), `${tag}: the guided tour starts by itself, the round box highlighted`);
    const n = await p.evaluate(s => window.__jj.Help.tourFor(s).length, side === 'jesse' ? 'j' : 'l');
    const seen = [], covered = []; let flowRide = null;
    for (let i = 0; i < n; i++) {
      await sleep(phone ? 700 : 450);
      const s = await coach(p); seen.push(s.id + (s.hi ? '*' : '')); if (s.over) covered.push(`${s.id} (${s.tgt})`);
      if (i === 0 || i === 2 || i === n - 1) await p.screenshot({ path: SHOT(`${tag}-1-tour-${i + 1}-${s.id}`), type: 'jpeg', quality: 80 });
      if (i === 1) {
        if (side === 'jesse') ok(await waitFor(p, () => !document.getElementById('coachSpot').classList.contains('hidden'), null, 5000), `${tag}: "${s.id}": a ring on the board marks his own stop`);
        await click(p, '#coach [data-back]'); await sleep(150); ok((await coach(p)).id === 'goal', `${tag}: tour Back works`); await click(p, '#coach [data-next]'); await sleep(150);
      }
      if (s.id === 'cloud') { ok(await waitFor(p, () => !document.getElementById('coachSpot').classList.contains('hidden'), null, 5000), `${tag}: "cloud": a ring on the board marks where he could be`); await p.screenshot({ path: SHOT(`${tag}-1-tour-cloud`), type: 'jpeg', quality: 80 }); }
      if (s.id === 'try') {
        // "Try it now": ride from the list of rides side by side (one that spends a ticket, for the beat below)
        const opts = await p.evaluate(() => [...document.querySelectorAll('#panel .ropts button:not(.more)')].map(b => ({ k: b.className, t: b.textContent })));
        ok(opts.length >= 2 && opts.every(o => side === 'jesse' ? /: (safe: \d moves? from \w+|⚠ .+ can reach it)/.test(o.t) : /(he could be here|possible stops? within one ride)/.test(o.t)), `${tag}: the best rides: ${opts.slice(0, 3).map(o => o.t).join(' / ')}`);
        await p.screenshot({ path: SHOT(`${tag}-2-rides-side-by-side`), type: 'jpeg', quality: 80 });
        const sm = await small(p, '#panel .ropts button:not(.more)'); ok(!sm.length, `${tag}: the ride buttons are at least 44 px${sm.length ? ' ' + JSON.stringify(sm) : ''}`);
        flowRide = await p.evaluate(() => { const J = window.__jj, g = J.S.game; return { tk: g.pieces.map(q => Object.assign({}, q.tickets)), seq: g.fx.seq }; });
        const k = opts.findIndex(o => /by (horse|train|stagecoach)/.test(o.t) && !/🏦/.test(o.t));
        if (k >= 0) await p.evaluate(k => document.querySelectorAll('#panel .ropts button:not(.more)')[k].click(), k);
        else { // none listed spends a ticket: tap a lit stop a horse reaches, then pick Horse from its ways to travel
          const to = await p.evaluate(pi => { const J = window.__jj, o = J.Help.rideOptions(J.hv(), pi); const x = o.find(q => q.tk === 'h' && !J.JJ.STOP[q.to].bank) || o.find(q => q.tk !== 'w') || o[0]; return x.to; }, pi);
          await p.evaluate(to => window.__jj.onTap({ stop: to }), to); await sleep(250);
        }
        await sleep(300);
        await p.evaluate(() => { const bs = [...document.querySelectorAll('#panel .opts .opt')], b = bs.find(x => /^(Horse|Stagecoach|Train)/.test(x.textContent.trim())) || bs.find(x => /^On foot/.test(x.textContent.trim())); if (b) b.click(); });
        ok(await waitFor(p, id => document.getElementById('coach').dataset.step !== id, s.id, 30000), `${tag}: the "Try it now" step waits for the real ride, then moves on by itself (to "${(await coach(p)).id}")`);
        const s2 = await coach(p); seen.push(s2.id + (s2.hi ? '*' : '')); if (s2.over) covered.push(`${s2.id} (${s2.tgt})`); i++;
        if (i === n - 1) { await sleep(400); await p.screenshot({ path: SHOT(`${tag}-1-tour-${i + 1}-${s2.id}`), type: 'jpeg', quality: 80 }); }
        if (i < n - 1) { await click(p, '#coach [data-next]'); }
        else await click(p, '#coach [data-next]');
        continue;
      }
      await click(p, '#coach [data-next]');
    }
    const want = n - 1; // the step right after "Try it now" is counted once
    ok(seen.length >= want && seen.filter(x => x.endsWith('*')).length >= seen.length - 1, `${tag}: the tour runs through ${n} steps, each target highlighted (${seen.join(' ')}; * = highlighted)`);
    ok(!covered.length, `${tag}: the coach card never covers its own target${covered.length ? ': ' + covered.join(', ') : ''}`);
    ok(await waitFor(p, s => document.getElementById('coach').classList.contains('hidden') && JSON.parse(localStorage.getItem('jj:tour') || '{}')[s] === 'done', side === 'jesse' ? 'j' : 'l', 5000), `${tag}: Done closes the tour and it won't start again for this side`);

    // ---- 3. the resource beat from that ride: a toast with the numbers, the counter ticks ----
    const fl = await p.evaluate(() => ({ log: window.__jj.S.flowLog.map(x => x.text), ticks: window.__jj.S.tickLog.slice() }));
    const own = side === 'jesse' ? fl.log.find(t => /^You rode by (horse|train|stagecoach|a back trail): [\w ]+ \d+ → \d+/.test(t)) : fl.log.find(t => /^Cole rode by (horse|train|stagecoach): \w+ tickets \d+ → \d+$/.test(t));
    const freeRide = side === 'jesse' && !own && !fl.ticks.some(t => t.pi === 0 && t.to < t.from); // Dec 18: his own horse and walking are free: no ticket beat
    ok(!!own || freeRide, `${tag}: the ride's beat says it with the numbers: "${own || fl.log.slice(0, 2).join(' / ')}"`);
    if (own && /by (horse|train|stagecoach): (\w+) tickets/.test(own)) {
      const m = own.match(/by (horse|train|stagecoach): (\w+) tickets (\d+) → (\d+)/), k = { horse: 'h', train: 't', stagecoach: 's' }[m[1]];
      ok(fl.ticks.some(t => t.pi === pi && t.k === k && t.from === +m[3] && t.to === +m[4]) && flowRide.tk[pi][k] === +m[3], `${tag}: the ${m[1]} counter ticks ${m[3]} → ${m[4]} with the beat`);
      if (side === 'posse') ok(!fl.ticks.some(t => t.pi === 0 && t.k !== 'loot' && t.to > t.from), `${tag}: Jesse's counters don't go up (Dec 18: spent tickets never go to him)`);
    }
    await sleep(phone ? 1200 : 600);

    // ---- 2. the advice line: shows, toggles ----
    ok(await myTurn(p, pi), `${tag}: back to my move after the others`);
    await sleep(500);
    const line = await p.evaluate(() => ({ vis: !document.getElementById('coachLine').classList.contains('hidden'), t: (document.querySelector('#coachLine .go2') || {}).textContent || '' }));
    ok(line.vis && /^💡 /.test(line.t) && (side === 'jesse' ? /moves? from|reach|Rob the bank|clothes|horse|show yourself|hideout/.test(line.t) : /stops? (is|are) possible|shows himself on his next ride|guard the hideout|no tickets left/.test(line.t)), `${tag}: the 💡 line: "${line.t}"`);
    const sm0 = await small(p, '#coachLine button, #away button'); ok(!sm0.length, `${tag}: advice line buttons are at least 44 px${sm0.length ? ' ' + JSON.stringify(sm0) : ''}`);

    // ---- 4. while you were away ----
    const away = await p.evaluate(() => { const a = document.getElementById('away'); return { vis: !a.classList.contains('hidden'), t: a.textContent }; });
    ok(away.vis && /^While you were away/.test(away.t) && (side === 'jesse' ? /rode (on foot|by \w+) to [A-Z]/.test(away.t) && /Nearest lawman to your stop now: \w+, \d moves? away/.test(away.t) : /Round \d+: Jesse rode/.test(away.t) && /He could be on \d+ stops? now/.test(away.t)), `${tag}: "While you were away": ${away.t.slice(19, 170)}`);
    await p.screenshot({ path: SHOT(`${tag}-3-away-and-advice`), type: 'jpeg', quality: 80 });
    // tap the line: it opens the ride it means (its ways to travel), on the board
    const aTo = await p.evaluate(() => { const J = window.__jj; const a = J.Help.advice(J.hv(), J.view(), { mine: [J.S.game.turn] })[0]; return a && a.to; });
    await click(p, '#coachLine .go2');
    // a ride in reach opens at once; a stop further off (guard the hideout) flies there and opens its card after 0.8 s
    ok(await p.waitForFunction(to => { const J = window.__jj; return (J.S.choice && J.S.choice.to === to) || !document.getElementById('card').classList.contains('hidden') || !to; }, aTo, { timeout: 2500, polling: 100 }).then(() => true).catch(() => false), `${tag}: tapping the 💡 line opens the ride it means (stop ${aTo})`);
    await p.evaluate(() => { const J = window.__jj; J.S.choice = null; J.refresh(); });
    await click(p, '#coachLine .x'); await sleep(150);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('jj:coach') === 'false'), `${tag}: ✕ turns the advice line off`);
    await click(p, '#menuBtn'); await click(p, '#mCoach'); await sleep(200);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${tag}: the ☰ menu turns it back on`);

    // ---- 5. blocked actions explain themselves ----
    const far = await p.evaluate(pi => { const J = window.__jj, g = J.S.game, from = pi === 0 ? J.full().secret.pos : g.pieces[pi].pos; return J.JJ.MAP.stops.find(s => J.JJ.D[from][s.id] >= 3 && !g.pieces.some(q => q.pos === s.id)).id; }, pi);
    await p.evaluate(to => window.__jj.onTap({ stop: to }), far); await sleep(250);
    const why = await p.evaluate(() => { const t = [...document.querySelectorAll('#toasts .toast.why')].pop(); return t && t.textContent; });
    ok(!!why && new RegExp(`^To ${require('../map.js').stops[far - 1].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}✗ not one ride from .+: \\d+ moves away$`).test(why), `${tag}: tapping an unlit stop says why: "${why}"`);
    if (side === 'jesse') {
      await p.evaluate(() => { const J = window.__jj; J.S.game.pieces[0].tickets.b = 0; J.S.vCache = null; J.refresh(); });
      const bb = await p.evaluate(() => { const b = document.getElementById('backBtn'); return b && { off: b.classList.contains('off'), aria: b.getAttribute('aria-disabled') }; });
      ok(bb && bb.off && bb.aria === 'true', `${tag}: with no back trails left, the Back trail button is greyed`);
      await click(p, '#backBtn'); await sleep(250);
      const w2 = await p.evaluate(() => { const t = [...document.querySelectorAll('#toasts .toast.why')].pop(); return t && !document.querySelector('#backBtn[aria-pressed=true]') && [...t.querySelectorAll('span')].map(s => s.textContent); });
      ok(!!w2 && w2[0] === '✗ no back trails left', `${tag}: tapping it lists its checklist: ${w2 && w2.join(' | ')}`);
    }
    await p.screenshot({ path: SHOT(`${tag}-4-checklist`), type: 'jpeg', quality: 80 });

    // ---- 6. cards and intents ----
    const bot = 2; // lawman 2 is a bot on both sides
    await p.evaluate(bot => { const J = window.__jj; J.R.flyTo(J.S.game.pieces[bot].pos, 2.2); }, bot); await sleep(800);
    const bxy = await settle(p, 'J.R._debug.pieceXY(arg) || J.R._debug.stopXY(J.S.game.pieces[arg].pos)', bot);
    const gxy = await stageXY(p, bxy);
    if (phone) await p.touchscreen.tap(gxy[0], gxy[1]); else await p.mouse.move(gxy[0], gxy[1]);
    await sleep(600);
    let card = await p.evaluate(() => ({ vis: !document.getElementById('card').classList.contains('hidden'), t: document.getElementById('card').textContent, arrows: (window.__jj.S.intentShow || []).length }));
    let forced = false;
    if (!/Next move \(likely\)/.test(card.t)) { forced = true; await p.evaluate(bot => window.__jj.showCard({ piece: bot }, 120, 120, true), bot); await sleep(400); card = await p.evaluate(() => ({ vis: !document.getElementById('card').classList.contains('hidden'), t: document.getElementById('card').textContent, arrows: (window.__jj.S.intentShow || []).length })); }
    const intent = await p.evaluate(bot => (window.__jj.its().find(i => i.pi === bot) || {}).text, bot);
    ok(card.vis && card.t.includes('Next move (likely): ' + intent) && (card.arrows >= 1 || /stays put/.test(intent)), `${tag}: ${phone ? 'tapping' : 'hovering'} a bot lawman shows where he will likely ride, with an arrow on the map${forced ? ' (card opened directly: the pick missed)' : ''}: "${intent}"`);
    await sleep(300); await p.screenshot({ path: SHOT(`${tag}-5-intent`), type: 'jpeg', quality: 80 });
    await p.evaluate(() => window.__jj.onTap(null)); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('card').classList.contains('hidden') && !window.__jj.S.intentShow), `${tag}: tapping empty ground closes the card (and its arrow)`);
    // a long press on a lit stop looks (its card) without riding
    const lit = await p.evaluate(pi => { const J = window.__jj, g = J.S.game, v = J.hv(); const o = J.Help.rideOptions(v, pi); return o.length ? o[0].to : null; }, pi);
    await p.evaluate(id => window.__jj.R.flyTo(id, 2.6), lit); await sleep(800);
    await settle(p, 'J.R._debug.stopXY(arg)', lit);
    const before = await p.evaluate(() => window.__jj.S.game.fx.seq), sxy = await stageXY(p, await p.evaluate(id => window.__jj.R._debug.stopXY(id), lit));
    if (phone) { await p.dispatchEvent('canvas.ov3d', 'pointerdown', { pointerId: 7, pointerType: 'touch', clientX: sxy[0], clientY: sxy[1], button: 0, isPrimary: true }); await sleep(800); await p.dispatchEvent('canvas.ov3d', 'pointerup', { pointerId: 7, pointerType: 'touch', clientX: sxy[0], clientY: sxy[1], button: 0, isPrimary: true }); }
    else { await p.mouse.move(sxy[0], sxy[1]); await p.mouse.down(); await sleep(800); await p.mouse.up(); }
    await sleep(300);
    const look = await p.evaluate(b => ({ card: !document.getElementById('card').classList.contains('hidden') && document.getElementById('card').textContent, rode: window.__jj.S.game.fx.seq !== b, choice: !!window.__jj.S.choice }), before);
    ok(!!look.card && !look.rode && !look.choice, `${tag}: a long press on a lit stop shows its card without riding: "${(look.card || '').slice(0, 90)}"`);
    await p.screenshot({ path: SHOT(`${tag}-6-long-press`), type: 'jpeg', quality: 80 });
    await p.evaluate(() => window.__jj.hideCard());

    // ---- 7. the tour replays from the menu and from How to play; Skip ends it for good ----
    await click(p, '#menuBtn'); await click(p, '#mTour'); await sleep(300);
    ok((await coach(p)).id === 'goal' && (await coach(p)).vis, `${tag}: ☰ replays the tour`);
    const sm2 = await small(p, '#coach button'); ok(!sm2.length, `${tag}: tour buttons are at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);
    await click(p, '#coach [data-skip]'); await sleep(200);
    ok(await p.evaluate(() => { const t = JSON.parse(localStorage.getItem('jj:tour') || '{}'); return document.getElementById('coach').classList.contains('hidden') && t.j === 'done' && t.l === 'done'; }), `${tag}: Skip tour ends it (for both sides)`);
    await p.evaluate(() => { window.__jj.S.tourAsked = null; window.__jj.refresh(); }); await sleep(1200);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${tag}: and it doesn't start again`);
    await click(p, '#menuBtn'); await click(p, '#mRules'); await sleep(250);
    ok(await p.evaluate(() => /Help on the board/.test(document.querySelector('#overlayRoot').textContent) && /The 💡 line/.test(document.querySelector('#overlayRoot').textContent)), `${tag}: How to play explains the tour, the 💡 line, cards and intents`);
    await click(p, '#rTour'); await sleep(250);
    ok((await coach(p)).id === 'goal' && (await coach(p)).vis, `${tag}: How to play replays the tour`);
    await click(p, '#coach [data-skip]'); await sleep(150);
    const sm3 = await small(p, '#backBtn, #freshBtn, #panel .ropts button, #riders .rc'); ok(!sm3.length, `${tag}: dock buttons are at least 44 px${sm3.length ? ' ' + JSON.stringify(sm3) : ''}`);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${tag}: no page errors`); if (errs.length) fails++;
}
(async () => {
  const srv = process.env.JJ_URL ? null : await serve();
  const url = process.env.JJ_URL || `http://127.0.0.1:${srv.address().port}/index.html`;
  try {
    const list = which === 'both' ? ['desktop', 'phone'] : [which], ss = sides === 'both' ? ['jesse', 'posse'] : [sides];
    for (const k of list) for (const s of ss) await run(k, s, url);
  } finally { if (srv) srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
