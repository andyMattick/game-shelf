// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both] [gang|posse|both]: the game explains itself, in the browser.
// A first chase (Gang v Gang, rival gangs, as setup offers it) on each side: as the outlaws against a bot posse, and as a
// lawman with a bot partner against two bot gangs.
//   1. no guided tour starts by itself (Dec 22: every choice explains itself); it starts from ☰ and highlights each
//      step's target (the card never covers it); a ring on the board marks the stop a step is about; Back; the "Try it
//      now" step waits for a real ride (picked from the rides listed side by side), then moves on; Done;
//   2. the 💡 advice line shows, taps through to the ride it means, turns off with ✕ and back on from ☰;
//   3. a resource beat: a ride that spends a ticket shows its toast with the numbers, and the counter ticks;
//   4. the round's recap after the others' moves ("Round 1: what changed"), with its Why?;
//   5. blocked actions explain themselves: a greyed Back trail and an unlit stop show their checklists;
//   6. cards and intents: a bot lawman's card says where he will likely ride next, with an arrow on the map; a long
//      press looks without riding; tapping empty ground closes the card;
//   7. the tour replays from ☰ and from How to play; Skip ends it for good.
// Tap targets of the new UI are at least 44 px. No page errors. SHOTS=<dir> saves pictures there: ux-<size>-<side>-*.jpg.
// It serves the game folder itself (or uses JJ_URL). The two sizes run side by side, on the flat map (about a minute in
// all); GL=1 runs the same on the 3D board, much slower without a graphics card.
const { chromium } = require('playwright');
const path = require('path');
const which = process.argv[2] || 'both', sides = process.argv[3] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
const SIZES = { desktop: { viewport: { width: 1280, height: 800 } }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
const click = (p, sel) => p.$eval(sel, e => e.click());
// my move (never true once the chase is over), with the board quiet and any newspaper or first-time card read and closed
const myTurn = (p, ms) => waitFor(p, () => { const J = window.__jj, g = J.S.game; if (!g) return false; document.querySelectorAll('#overlayRoot .overlay [data-close]').forEach(b => b.click()); return g.phase === 'play' && (J.canAct() && !J.S.acting && !document.querySelector('#overlayRoot .overlay')); }, null, ms || 60000);
const coach = p => p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'), a = hi && hi.getBoundingClientRect(), b = c.getBoundingClientRect(); return { vis: !c.classList.contains('hidden'), id: c.dataset.step, hi: !!hi, tgt: hi && (hi.id || hi.className.split(' ')[0] || hi.tagName), over: !!a && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom }; });
const ring = p => waitFor(p, () => !document.getElementById('coachSpot').classList.contains('hidden'), null, 15000);
const cardUp = p => waitFor(p, () => window.__jj.S.cardSticky && !document.getElementById('card').classList.contains('hidden'), null, 5000); // the card a press leaves standing, not the one a mouse passing over shows
// ride from the list of rides side by side: the first one that spends a ticket; then its way to go
const RIDES = '#panel .ropts button:not(.more)';
async function rideListed(p, side) {
  await p.evaluate(() => { const m = document.getElementById('showAllBtn'); if (m && /Show all/.test(m.textContent)) m.click(); }); await sleep(100);
  const want = side === 'gang' ? /^(Stagecoach|Train)/ : /^(Horse|Stagecoach|Train)/;
  const k = await p.evaluate(([sel, gang]) => { const re = gang ? /by (train|stagecoach)/ : /by (horse|train|stagecoach)/, b = [...document.querySelectorAll(sel)], i = b.findIndex(x => re.test(x.firstChild.textContent)); if (i >= 0) b[i].click(); return i; }, [RIDES, side === 'gang']);
  if (k < 0) return false;
  await sleep(300);
  await p.evaluate(src => { const re = new Function('return ' + src)(), bs = [...document.querySelectorAll('#panel .choiceBox .opt.two:not(.off):not([data-rob]):not([data-brk]), #choiceBox .opt.two:not(.off):not([data-rob]):not([data-brk])')], lab = x => x.querySelector('.lab').textContent.replace('Just ride there: ', ''), b = bs.find(x => re.test(lab(x))) || bs[0]; if (b) b.click(); }, want.toString());
  return true;
}
// wait until the camera has stopped moving over a stop or a piece (frames are slow with software WebGL)
async function settle(p, src, arg) { let last = null; for (let i = 0; i < 60; i++) { const xy = await p.evaluate(([src, arg]) => new Function('J', 'arg', 'return ' + src)(window.__jj, arg), [src, arg]); if (xy && last && Math.abs(xy[0] - last[0]) + Math.abs(xy[1] - last[1]) < 1.5) return xy; last = xy; await sleep(350); } return last; }
const stageXY = (p, xy) => p.evaluate(xy => { const r = document.getElementById('stage').getBoundingClientRect(); return [xy[0] + r.left, xy[1] + r.top]; }, xy);

async function run(kind, side, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const tag = `${kind}-${side}`, phone = kind === 'phone', gang = side === 'gang', shot = n => process.env.SHOTS && p.screenshot({ path: path.join(process.env.SHOTS, `ux-${tag}-${n}.jpg`), type: 'jpeg', quality: 80 }); let p;
  try {
    const ctx = await b.newContext(SIZES[kind]); p = await ctx.newPage(); p.setDefaultTimeout(60000);
    p.on('pageerror', e => errs.push(`${tag} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::|supabase/i.test(m.text())) errs.push(`${tag} CONSOLE ${m.text()}`); });
    await p.addInitScript(() => { window.JJ_TEST_SPEED = 0.2; });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); });
    await p.reload();
    // the posse side checks the help with lawmen of ours and a bot partner's (so a bot lawman's intent can be shown); setup
    // gives the player the whole posse, so this seating is made through the test hook
    if (!gang) await p.evaluate(() => window.__jj.startLocal({ gm: 'gang', rivals: true, players: [{ name: 'Jesse bot', side: 'j', bot: true }, { name: 'Younger bot', side: 'j', bot: true }, { name: 'Rosa', side: 'l' }, { name: 'Agent Silas Ford', side: 'l', bot: true }], short: false, label: 'test' }));
    else await click(p, '#startBots');
    ok(await myTurn(p), `${tag}: my first move`);

    // Jesse's gang starts where a stagecoach is on the list, away from the lawmen: which rides a random start
    // offers is luck, and riding on until one came up could outlast the chase. Jesse has one stagecoach ticket and nothing
    // else, so his ride leaves him with none (see "the screen turns" below)
    if (gang) ok(await p.evaluate(() => { const J = window.__jj, g = J.S.game, D = J.JJ.D, law = g.pieces.slice(1).map(q => q.pos), put = at => { for (const r of [0, 1, 2]) g.secret.pos[r] = at; J.S.gsel = null; J.S.vCache = null; };
      g.secret.tk[0] = { h: 0, s: 1, t: 0, b: 0, f: 0 };
      const far = J.JJ.MAP.stops.map(s => s.id).filter(id => Math.min(...law.map(l => D[l][id])) >= 3);
      for (const id of far) { put(id); if (window.JJGHelp.rideOptions(J.hv(), [0, 1, 2], {}).some(o => /by stagecoach/.test(o.text))) { J.refresh(); return J.gsel().at === id; } } return false; }), `${tag}: Jesse's gang starts at a station`);

    // ---- 1. the tour waits in the menu ----
    await sleep(1200); ok(!(await coach(p)).vis, `${tag}: no tour starts by itself`);
    await click(p, '#menuBtn'); await click(p, '#mTour');
    ok(await waitFor(p, () => { const c = document.getElementById('coach'); return !c.classList.contains('hidden') && c.dataset.step === 'goal' && !!document.querySelector('#roundBox.coachHi'); }, null, 10000), `${tag}: ☰ starts the guided tour, the round box highlighted`);
    const n = await p.evaluate(s => window.JJGHelp.tourFor(s).length, gang ? 'j' : 'l');
    const seen = [], covered = []; let paid = false, before = null, beat = null;
    // the tickets now, and after a ride: what the beat has to say
    const tickets = () => p.evaluate(() => { const g = window.__jj.S.game, F = window.__jj.full(); return { law: g.pieces.map(q => Object.assign({}, q.tickets)), gang: g.secret && F ? g.secret.tk.map(q => Object.assign({}, q)) : null, turn: g.turn, vg: window.__jj.S.vGang, flow: window.__jj.S.flowLog.length, ticks: window.__jj.S.tickLog.length }; });
    const readBeat = async () => { await sleep(150); await waitFor(p, () => !window.__jj.R.busy(), null, 15000); return p.evaluate(b => { const g = window.__jj.S.game; return { log: window.__jj.S.flowLog.slice(b.flow).map(x => x.text), ticks: window.__jj.S.tickLog.slice(b.ticks), law: g.pieces.map(q => Object.assign({}, q.tickets)), gang: g.secret ? g.secret.tk.map(q => Object.assign({}, q)) : null }; }, before); };
    for (let i = 0; i < n; i++) {
      await sleep(phone ? 500 : 350);
      const s = await coach(p); seen.push(s.id + (s.hi ? '*' : '')); if (s.over) covered.push(`${s.id} (${s.tgt})`);
      if (i === 0 || i === 2 || i === n - 1) await shot(`1-tour-${i + 1}-${s.id}`);
      if (i === 1) { await click(p, '#coach [data-back]'); await sleep(150); ok((await coach(p)).id === 'goal', `${tag}: tour Back works`); await click(p, '#coach [data-next]'); await sleep(150); }
      if (['jobs', 'safe', 'exits'].includes(s.id)) { ok(await ring(p), `${tag}: "${s.id}": a ring on the board marks the stop it is about`); await sleep(400); const s1 = await coach(p); if (s1.over) covered.push(`${s1.id} once the ring stands (${s1.tgt})`); }
      if (s.id === 'try') {
        // "Try it now": ride from the list of rides side by side (one that spends a ticket, for the beat below)
        const opts = await p.evaluate(sel => [...document.querySelectorAll(sel)].map(b => b.firstChild.textContent), RIDES);
        ok(opts.length >= 2 && opts.every(t => gang ? /: .*(safe: \d+ moves? from \w+|⚠ .+ can reach it)/.test(t) : /: (Jesse could be here|a rider could be here, one of our best guesses|\d+ of the \d+ likeliest stops? within one ride)/.test(t)), `${tag}: the best rides: ${opts.slice(0, 3).join(' / ')}`);
        await shot('2-rides-side-by-side');
        const sm = await small(p, RIDES); ok(!sm.length, `${tag}: the ride buttons are at least 44 px${sm.length ? ' ' + JSON.stringify(sm) : ''}`);
        before = await tickets(); paid = await rideListed(p, side);
        ok(await waitFor(p, id => document.getElementById('coach').dataset.step !== id, s.id, 20000), `${tag}: the "Try it now" step waits for the real ride, then moves on by itself (to "${(await coach(p)).id}")`);
        beat = await readBeat(); continue;
      }
      await click(p, '#coach [data-next]');
    }
    ok(seen.length === n && new Set(seen).size === n && seen.every(x => x.endsWith('*')), `${tag}: the tour runs through ${n} steps, each target highlighted (${seen.join(' ')}; * = highlighted)`);
    ok(!covered.length, `${tag}: the coach card never covers its own target${covered.length ? ': ' + covered.join(', ') : ''}`);
    ok(await waitFor(p, s => document.getElementById('coach').classList.contains('hidden') && JSON.parse(localStorage.getItem('jj:tour') || '{}')[s] === 'done', gang ? 'gj' : 'gl', 5000), `${tag}: Done closes the tour, and it is marked as taken for this side`);

    // ---- 3. the resource beat from that ride: a toast with the numbers, the counter ticks ----
    // (Jesse's gang gave its last order of the round with it: the one the screen used to swallow)
    ok(paid, `${tag}: the ride taken spends a ticket`);
    if (gang) { // horses, walking and the riverboat are free: a train or a stagecoach takes a ticket from each rider
      const own = beat.log.find(t => /rode by (train|stagecoach): \d (train|stagecoach) tickets? spent/.test(t)), m = own && own.match(/^(.+) rode by (train|stagecoach): (\d)/), k = m && { train: 't', stagecoach: 's' }[m[2]];
      const spent = before.gang.map((q, r) => (k ? q[k] - beat.gang[r][k] : 0));
      ok(!!own && spent.filter(x => x === 1).length === +m[3] && spent.every(x => x === 0 || x === 1), `${tag}: the ride's beat says it with the numbers, and the riders' counters went down by it: "${own || beat.log.slice(0, 2).join(' / ')}" (${spent})`);
      // the advice, the rides and the cards are worked out from one kept view: it has to be the Youngers' now
      const v = await myTurn(p) && await p.evaluate(() => ({ vg: window.__jj.S.vGang, same: [3, 4, 5].every(r => window.__jj.hv().secret.pos[r] === window.__jj.S.game.secret.pos[r]) }));
      ok(v && v.vg === 1 && v.same, `${tag}: the screen turns to the Younger gang, and so does what its help knows, also when Jesse has no tickets left`);
    } else {
      const own = beat.log.find(t => /^\w+ rode by (horse|train|stagecoach): \w+ tickets \d+ → \d+$/.test(t)), m = own && own.match(/by (horse|train|stagecoach): \w+ tickets (\d+) → (\d+)/), k = m && { horse: 'h', train: 't', stagecoach: 's' }[m[1]];
      ok(!!own, `${tag}: the ride's beat says it with the numbers: "${own || beat.log.slice(0, 2).join(' / ')}"`);
      ok(!!m && beat.ticks.some(t => t.pi === before.turn && t.k === k && t.from === +m[2] && t.to === +m[3]) && before.law[before.turn][k] === +m[2] && +m[3] === +m[2] - 1, `${tag}: the counter ticks with the beat`);
      ok(!await p.evaluate(() => window.__jj.S.tickLog.some(t => t.pi === 0 && t.k !== 'loot' && t.to > t.from)), `${tag}: the gang's counters don't go up (Dec 18: spent tickets never go to them)`);
    }

    // ---- 4. the round that follows: what changed, and why ----
    const away = () => p.evaluate(() => { const a = document.getElementById('away'); return { vis: !a.classList.contains('hidden'), head: (a.querySelector('h5 span') || {}).textContent || '', lines: [...a.querySelectorAll('.eff')].map(x => x.textContent), slot: window.__jj.S.game.slot }; });
    let aw = null; for (let k = 0; k < 20; k++) { if (!await myTurn(p)) break; aw = await away(); if (aw.vis) break; await p.evaluate(() => { const g = window.__jj.S.game, G = window.JJG; window.__jj.commit(g.turn, g.turn === 0 ? G.botAction(window.__jj.full(), 0) : G.botAction(G.strip(g), g.turn)); }); await sleep(120); }
    ok(aw && aw.vis && aw.head === (gang ? `Round ${aw.slot - 1}: what changed` : `Round ${aw.slot - 1}: what the riders did`) && aw.lines.length && aw.lines.every(t => t.length > 12) && (gang || aw.lines.length > 4 || aw.lines.some(t => /Our best guess: they are on \d+ stops? now/.test(t))), `${tag}: the recap of the others' moves: ${aw && [aw.head].concat(aw.lines).join(' / ').slice(0, 190)}`);
    await click(p, '#away .whyb'); await sleep(200); ok(await p.evaluate(() => !!document.querySelector('.whySheet')), `${tag}: the recap's Why? opens`); await p.evaluate(() => document.querySelector('.whySheet [data-close]').click()); await sleep(150);

    // ---- 2. the advice line: shows, toggles ----
    const line = await p.evaluate(() => ({ vis: !document.getElementById('coachLine').classList.contains('hidden'), t: (document.querySelector('#coachLine .go2') || {}).textContent || '' }));
    ok(line.vis && /^💡 /.test(line.t) && (gang ? /moves? (from|away)|reach|Rob |safehouse|crew|clothes|exit|rounds? left|Last round/ : /could be|most likely on \d+ stops?|within one ride|exit|Show-yourself|tickets left|\d+ stops? now|Bob Younger was at/).test(line.t), `${tag}: the 💡 line: "${line.t}"`);
    const sm0 = await small(p, '#coachLine button, #away button'); ok(!sm0.length, `${tag}: advice line and recap buttons are at least 44 px${sm0.length ? ' ' + JSON.stringify(sm0) : ''}`);
    await shot('3-recap-and-advice');
    // tap the line: it opens the ride it means (its ways to travel), on the board
    const adv = await p.evaluate(() => { const J = window.__jj, g = J.S.game, F = g.turn === 0 ? J.gsel() : null; const a = window.JJGHelp.advice(J.hv(), J.view(), { mine: [g.turn], who: F && F.who })[0]; return a && { to: a.to, target: a.target, text: a.text }; });
    ok(adv && line.t === '💡 ' + adv.text, `${tag}: the line is the top advice of this moment`);
    await click(p, '#coachLine .go2');
    // a ride in reach opens at once; a stop further off flies there and opens its card after 0.8 s; a trick lights its button
    ok(await p.waitForFunction(a => { const J = window.__jj; return a.to ? (J.S.choice && J.S.choice.to === a.to) || (J.S.cardFor && J.S.cardFor.stop === a.to && !document.getElementById('card').classList.contains('hidden')) : !!a.target && !!document.querySelector(a.target + '.flashHi'); }, adv, { timeout: 15000, polling: 100 }).then(() => true).catch(() => false), `${tag}: tapping the 💡 line opens the ride it means (${adv.to ? 'stop ' + adv.to : adv.target})`);
    await p.evaluate(() => { const J = window.__jj; J.S.choice = null; J.hideCard(); J.refresh(); });
    await click(p, '#coachLine .x'); await sleep(150);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('jj:coach') === 'false'), `${tag}: ✕ turns the advice line off`);
    await click(p, '#menuBtn'); await click(p, '#mCoach'); await sleep(200);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${tag}: the ☰ menu turns it back on`);

    // ---- 5. blocked actions explain themselves ----
    const far = await p.evaluate(() => { const J = window.__jj, g = J.S.game, from = g.turn === 0 ? J.gsel().at : g.pieces[g.turn].pos, mine = g.turn === 0 ? J.full().secret.pos : []; return J.JJ.MAP.stops.find(s => J.JJ.D[from][s.id] >= 3 && !g.pieces.some(q => q.pos === s.id) && !mine.includes(s.id)).id; });
    const why = await p.evaluate(to => { window.__jj.onTap({ stop: to }); /* the note leaves by itself: read it at once */ const t = [...document.querySelectorAll('#toasts .toast.why')].pop(); return t && t.textContent; }, far);
    ok(!!why && new RegExp(`^To ${require('../map.js').stops[far - 1].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}✗ not one ride from .+: \\d+ moves away$`).test(why), `${tag}: tapping an unlit stop says why: "${why}"`);
    if (gang) {
      const who = await p.evaluate(() => { const J = window.__jj, w = J.gsel().who; for (const r of w) J.S.game.secret.tk[r].b = 0; J.S.vCache = null; J.refresh(); return w.map(r => window.JJG.GANG[r].short); });
      const bb = await p.evaluate(() => { const b = document.getElementById('backBtn'); return b && { off: b.classList.contains('off'), aria: b.getAttribute('aria-disabled') }; });
      ok(bb && bb.off && bb.aria === 'true', `${tag}: with no back trails left, the Back trail button is greyed`);
      const w2 = await p.evaluate(() => { document.querySelector('#backBtn').click(); const t = [...document.querySelectorAll('#toasts .toast.why')].pop(); return t && !document.querySelector('#backBtn[aria-pressed=true]') && [...t.querySelectorAll('span')].map(s => s.textContent); });
      ok(!!w2 && w2.some(t => /^✗ .+ (has|have) no back trails left$/.test(t) && who.every(x => t.includes(x))), `${tag}: tapping it lists its checklist: ${w2 && w2.join(' | ')}`);
    }
    await shot('4-checklist');

    // ---- 6. cards and intents ----
    const bot = await p.evaluate(() => { const g = window.__jj.S.game; return g.players.find(q => q.side === 'l' && q.bot).pieces[0]; }); // a bot's lawman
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
    await sleep(300); await shot('5-intent');
    await p.evaluate(() => window.__jj.onTap(null)); await sleep(200);
    ok(await p.evaluate(() => document.getElementById('card').classList.contains('hidden') && !window.__jj.S.intentShow), `${tag}: tapping empty ground closes the card (and its arrow)`);
    // a long press on a lit stop looks (its card) without riding
    const lit = await p.evaluate(() => { const u = window.__jj.uiNow().dests; return u && u.length ? u[0].to : null; });
    await p.evaluate(id => window.__jj.R.flyTo(id, 2.6), lit); await sleep(800);
    await settle(p, 'J.R._debug.stopXY(arg)', lit);
    const seq0 = await p.evaluate(() => window.__jj.S.game.fx.seq), sxy = await stageXY(p, await p.evaluate(id => window.__jj.R._debug.stopXY(id), lit));
    if (phone) { await p.dispatchEvent('canvas.ov3d', 'pointerdown', { pointerId: 7, pointerType: 'touch', clientX: sxy[0], clientY: sxy[1], button: 0, isPrimary: true }); await cardUp(p); await p.dispatchEvent('canvas.ov3d', 'pointerup', { pointerId: 7, pointerType: 'touch', clientX: sxy[0], clientY: sxy[1], button: 0, isPrimary: true }); }
    else { await p.mouse.move(sxy[0], sxy[1]); await p.mouse.down(); await cardUp(p); await p.mouse.up(); }
    await sleep(300);
    const look = await p.evaluate(b => ({ card: !document.getElementById('card').classList.contains('hidden') && document.getElementById('card').textContent, rode: window.__jj.S.game.fx.seq !== b, choice: !!window.__jj.S.choice }), seq0);
    ok(!!look.card && !look.rode && !look.choice, `${tag}: a long press on a lit stop shows its card without riding: "${(look.card || '').slice(0, 90)}"`);
    await shot('6-long-press');
    await p.evaluate(() => window.__jj.hideCard());

    // ---- 7. the tour replays from the menu and from How to play; Skip ends it for good ----
    await click(p, '#menuBtn'); await click(p, '#mTour'); await sleep(300);
    ok((await coach(p)).id === 'goal' && (await coach(p)).vis, `${tag}: ☰ replays the tour`);
    const sm2 = await small(p, '#coach button'); ok(!sm2.length, `${tag}: tour buttons are at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);
    await click(p, '#coach [data-skip]'); await sleep(200);
    ok(await p.evaluate(() => { const t = JSON.parse(localStorage.getItem('jj:tour') || '{}'); return document.getElementById('coach').classList.contains('hidden') && t.gj === 'done' && t.gl === 'done'; }), `${tag}: Skip tour ends it (for both sides)`);
    await p.evaluate(() => { window.__jj.S.tourAsked = null; window.__jj.refresh(); }); await sleep(1200);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${tag}: and it doesn't start again`);
    await click(p, '#menuBtn'); await click(p, '#mRules'); await sleep(250);
    ok(await p.evaluate(() => ((t => /Help on the board/.test(t) && /guided tour/i.test(t) && /The 💡 line/.test(t) && /Hover a stop or rider \(or tap it\) for its card/.test(t) && /Why\?/.test(t))(document.querySelector('#overlayRoot').textContent))), `${tag}: How to play explains the tour, the 💡 line, the cards and Why?`);
    await click(p, '#rTour'); await sleep(250);
    ok((await coach(p)).id === 'goal' && (await coach(p)).vis, `${tag}: How to play replays the tour`);
    await click(p, '#coach [data-skip]'); await sleep(150);
    const sm3 = await small(p, '#backBtn, #freshBtn, #panel .ropts button, #riders .rc'); ok(!sm3.length, `${tag}: dock buttons are at least 44 px${sm3.length ? ' ' + JSON.stringify(sm3) : ''}`);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${tag}: no page errors`); if (errs.length) fails++;
}
(async () => {
  const url = process.env.JJ_URL || require('./serve.js').url + (process.env.GL ? '' : '?flat=1');
  const list = which === 'both' ? ['desktop', 'phone'] : [which], ss = sides === 'both' ? ['gang', 'posse'] : [sides];
  await Promise.all(list.map(async k => { for (const s of ss) await run(k, s, url).catch(e => { fails++; console.log(`FAIL ${k}-${s}: stopped: ${e.stack || e}`); }); }));
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
