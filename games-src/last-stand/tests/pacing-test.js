// NODE_PATH=$(npm root -g) node tests/pacing-test.js [desktop|phone|online|all] [rounds]: what the others did can always
// be watched. Every plan stays sealed until all are done; then the round plays back one thing at a time, in the order it
// happened, on every screen: the moves as arrows, each battle as who and why > each volley's dice > the result, with a
// caption, long enough to read, and the place in view. A tap on a space of the map, Skip or Esc plays the rest through; Pause holds
// it where it is; Fast bots makes it shorter; and two screens in one room see the same thing in the same order.
//   desktop and phone: a war of [rounds] rounds (default 2), then tap, Skip, Pause and Fast bots at full speed
//   online: two tabs of one browser in a room (the kit's "this browser only" rooms: no server is ever contacted)
// The lengths are the game's own, read as each step starts; the page then waits a small part of them (the skip and pause
// checks run at full speed). It serves the game folder itself. LS_SHOTS=1: pictures in tests/shots/.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.resolve(__dirname, '..'), WHICH = process.argv[2] || 'all', ROUNDS = +process.argv[3] || 2, FAST = 0.03;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => { const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const waitFor = async (p, fn, arg, ms) => { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(40); } };
const click = (p, sel) => p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetWidth > 0); if (!e) throw new Error('nothing to click: ' + s); e.click(); }, sel);

// in the page: log each thing the round plays back as it comes off the queue ({ fx }), and each step it holds on screen
// ({ hold: its length in ms, and what is on screen }). __K: how much of each length is really waited
const INSTALL = () => {
  const real = window.setTimeout.bind(window); window.__K = 1; const L = window.__log = []; let open = 0, cur = null;
  localStorage.setItem('ls:tour', '"done"'); localStorage.setItem('ls:coach', '"done"'); localStorage.setItem('ls:learn', '"off"');
  const text = s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  // is the place a step is about on the screen (on the map's part of it), in the city shown?
  const inView = b => { const S = window.__ls.S; if (S.city !== b.c) return false; const g = document.querySelector(`#svgBox [data-x="${b.at}"] circle`), m = document.querySelector('#stage').getBoundingClientRect(); if (!g) return false; const r = g.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return x >= m.left && x <= m.right && y >= m.top && y <= m.bottom; };
  window.setTimeout = (f, ms, ...a) => {
    const I = window.__ls, from = new Error().stack; if (!I || !I.S) return real(f, ms, ...a);
    if (/\bpump\b/.test(from) && I.S.game && !I.S.playing) window.__pump = Math.max(window.__pump || 0, ms || 0);
    if (!I.S.playing || !/\bsleep\b/.test(from) || !/\bT\b/.test(from)) return real(f, (ms || 0) * window.__K, ...a);
    const S = I.S, b = S.beat && S.beat.at != null ? { c: S.beat.c, at: S.beat.at } : null;
    if (window.__watch && cur && cur.k === window.__watch) { window.__watch = null; window.__K = 1; }   // from here on, at full speed
    const e = { hold: ms, k: cur && cur.k, n: cur && cur.n, hint: text('#hint'), stage: text('#hint .txt'), panel: text('#panel').slice(0, 400), banner: document.querySelector('#banner.show') ? text('#banner') : '', arrows: S.arrows ? S.arrows.list.length : 0, c: S.arrows ? S.arrows.c : S.city, at: b && b.at, together: open, t0: performance.now() }; L.push(e); open++;
    // (the map glides there: it has until the step's own end to arrive)
    const end = () => { e.t1 = performance.now(); if (b) { e.inView = inView(b); if (!e.inView && window.__settle && e.t1 - e.t0 < ms) return real(end, 50); e.zoom = document.querySelector('#svgBox svg').getBoundingClientRect().width / document.querySelector('#stage').clientWidth; } open--; f(...a); };
    return real(end, ms * window.__K);
  };
  document.addEventListener('DOMContentLoaded', () => real(() => {
    const S = window.__ls.S; let q = S.fxq || [];
    const hook = v => { v.shift = function () { const f = Array.prototype.shift.call(this); if (f) { cur = f; L.push({ fx: f.k, n: f.n, r: f.r, f: JSON.parse(JSON.stringify(f)) }); } return f; }; return v; };
    Object.defineProperty(S, 'fxq', { get: () => q, set: v => { q = hook(v); } }); S.fxq = q; window.__hooked = true;
  }, 0));
};
// press Done on this tab's step with the game's own Auto; `true` once it is sealed
const myStep = (p, ms) => waitFor(p, () => { const w0 = document.querySelector('.overlay.summary [data-close]'); if (w0) { w0.click(); return false; } const S = window.__ls.S, w = S.game && S.game.wait; return !!w && S.game.phase === 'play' && !S.playing && !S.acting && !S.fxq.length && ['place', 'plan'].includes(w.kind) && !w.opening && w.who.includes(S.viewer) && w.seal[S.viewer] == null; }, null, ms || 40000);
// (looked at again in the same moment: online, the others can move the war on between two calls)
const done = p => p.evaluate(async () => { const I = window.__ls, me = I.S.viewer, w = I.S.game.wait; if (w.opening || !['place', 'plan'].includes(w.kind) || w.seal[me] != null || I.S.acting || I.S.playing) return; I.auto(me); window.__log.push({ mine: 1 }); await I.seal(me); });
const log = (p, from) => p.evaluate(n => window.__log.slice(n), from || 0);
const size = p => p.evaluate(() => window.__log.length);
// the war every screen starts from: the same seed, so the same rounds
const start = p => p.evaluate(() => { const w = window.__ls.E.newWar({ seed: 21, seats: [0, 1, 2, 3].map(i => ({ name: 'Seat ' + i, bot: i > 0 })), dealKey: 'pace', tight: true }); window.__ls.load(w.st, w.vaults, 0); });

// group a log: what came off the queue, each with the steps it held on screen
const group = l => { const out = []; for (const e of l) { if (e.fx) out.push({ k: e.fx, n: e.n, f: e.f, st: [] }); else if (e.hold && out.length) out[out.length - 1].st.push(e); } return out; };
const stageOf = e => (/ · (.+)$/.exec(e.stage) || [, 'who and why'])[1].replace(/:.*/, '');
// a battle's steps, from the battle itself: who and why, each volley (the dice, then what they did), a chase, the result
const WANT = f => ['who and why', ...f.rounds.flatMap((r, i) => (r.chase ? ['chase'] : [`volley ${i + 1}`, `volley ${i + 1}`])), 'result'];
function battleOK(b) {
  const st = b.st.map(e => (/They give chase/.test(e.panel) ? 'chase' : stageOf(e)));
  return st.join('>') === WANT(b.f).join('>') && /⚔\d+/.test(b.st[0].panel) && b.st.filter(e => /volley/.test(e.stage)).every(e => /hits?/.test(e.panel)) && /lost/.test(b.st[b.st.length - 1].panel);
}
function sequence(kind, l, where) {
  const G = group(l), holds = l.filter(e => e.hold), B = G.filter(g => g.k === 'battle'), M = G.filter(g => g.k === 'move'), kinds = [...new Set(G.filter(g => g.st.length).map(g => g.k))], sec = ms => (ms / 1000).toFixed(1);
  const total = g => g.st.reduce((n, e) => n + e.hold, 0), range = a => `${sec(Math.min(...a))}-${sec(Math.max(...a))} s`;
  ok(M.length > 20 && B.length >= 3 && kinds.length >= 6, `${kind}: ${where}: the whole round is played back (${M.length} moves, ${B.length} battles; shown: ${kinds.join(', ')})`);
  let inOrder = true, all = true; G.forEach((g, i) => { if (i && g.n <= G[i - 1].n) inOrder = false; if (i && g.n !== G[i - 1].n + 1) all = false; }); ok(inOrder && all, `${kind}: ...everything that happened, once, in the order it happened (${G.length} events)`);
  ok(holds.every(e => !e.together), `${kind}: ...one thing at a time, never two at once (${holds.length} steps)`);
  const badB = B.filter(b => !battleOK(b)); ok(!badB.length, `${kind}: ...each battle plays as who and why > each volley's dice > the result${badB.length ? ': ' + badB.slice(0, 3).map(b => b.st.map(stageOf).join('>') + ' not ' + WANT(b.f).join('>')).join(' | ') : ''}`);
  // moves: all of a reveal's together, as arrows in the city on screen
  const runs = []; G.forEach((g, i) => { if (g.k !== 'move') return; if (i && G[i - 1].k === 'move') runs[runs.length - 1].push(g); else runs.push([g]); });
  ok(runs.length && runs.every(r => { const h = r.flatMap(g => g.st); return h.length === 1 && h[0].arrows > 0 && h[0].arrows === r.filter(g => g.f.c === h[0].c).length; }), `${kind}: ...the moves show as arrows, all of the city on screen's (${runs.map(r => r.flatMap(g => g.st).map(h => h.arrows)).join(', ')} arrows)`);
  // lengths: never just the result, and never a long wait
  const arrows = runs.flatMap(r => r.flatMap(g => g.st)).map(e => e.hold), open = B.map(b => b.st[0].hold), end = B.map(b => b.st[b.st.length - 1].hold), vol = B.flatMap(b => { const v = {}; for (const e of b.st) if (/volley/.test(e.stage)) v[stageOf(e)] = (v[stageOf(e)] || 0) + e.hold; return Object.values(v); });
  ok([...arrows, ...open, ...vol, ...end].every(m => m >= 600) && B.every(b => total(b) >= 2400), `${kind}: ...long enough to read: the arrows ${range(arrows)}, who and why ${range(open)}, a volley ${range(vol)}, the result ${range(end)}, a whole battle ${range(B.map(total))} (at least 0.6 s a step, 2.4 s a battle)`);
  ok(holds.every(e => e.hold <= 3200), `${kind}: ...and no step waits longer than 3.2 s (the longest: ${sec(Math.max(...holds.map(e => e.hold)))} s, ${holds.reduce((a, e) => (e.hold > a.hold ? e : a)).k})`);
  ok(holds.every(e => e.hint.length > 5), `${kind}: ...every step has a caption`);
  const v = holds.filter(e => e.inView != null); ok(v.length > 12 && v.every(e => e.inView), `${kind}: ...and its place is in view on a zoomed-in map (${v.filter(e => e.inView).length} of ${v.length})${v.every(e => e.inView) ? '' : ': not ' + [...new Set(v.filter(e => !e.inView).map(e => e.k))].join(', ')}`);
  const deal = G.filter(g => g.k === 'cards' && g.st.length); ok(deal.length >= 1 && deal.every(g => g.st[0].hold >= 1200 && g.st[0].stage.startsWith(`Round ${g.f.round}`) && /You play/.test(g.st[0].stage) && g.st[0].panel.length > 40), `${kind}: ...the new round opens with its cards for ${deal.length ? sec(deal[0].st[0].hold) : '?'} s ("${deal.length ? deal[0].st[0].stage : ''}")`);
  // nothing of any plan, yours or theirs, shows before all are open: a seal is silent
  const seals = G.filter(g => g.k === 'sealed'); ok(seals.length >= 8 && seals.every(g => !g.st.length), `${kind}: ...a sealed plan shows nothing until everyone's opens, yours too (${seals.length} seals)`);
}

async function solo(b, kind, url, errors) {
  const phone = kind === 'phone', ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } }), p = await ctx.newPage();
  p.on('pageerror', e => errors.push(kind + ': ' + e.message)); await p.addInitScript(INSTALL);
  const shot = async n => { if (process.env.LS_SHOTS) await p.screenshot({ path: path.join(__dirname, 'shots', `pacing-${kind}-${n}.jpg`), type: 'jpeg', quality: 80 }); };
  const K = k => p.evaluate(k => { window.__K = k; }, k), idle = () => waitFor(p, () => !window.__ls.S.playing && !window.__ls.S.fxq.length, null, 40000);
  await p.goto(url); await waitFor(p, () => window.__hooked); await K(FAST); await start(p);
  // zoomed in, so a step's place is only in view if the map goes there
  await myStep(p); await p.evaluate(() => { window.__settle = true; const z = document.querySelector('[aria-label="Zoom in"]') || [...document.querySelectorAll('#stage button')].find(e => e.textContent.trim() === '+'); document.querySelectorAll('#cityTabs .ctab').forEach((t, i) => { if (i < 3) { t.click(); z.click(); z.click(); } }); document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); });
  await sleep(700); const n0 = await size(p);
  for (let r = 0; r < ROUNDS; r++) { await myStep(p); await done(p); await myStep(p); await done(p); }
  await myStep(p); const l1 = await log(p, n0), zs = l1.filter(e => e.zoom).map(e => e.zoom); ok(zs.filter(z => z > 1.3).length > zs.length / 2, `${kind}: the map stays zoomed in while it plays (${Math.min(...zs).toFixed(1)} to ${Math.max(...zs).toFixed(1)} times the screen's width)`); sequence(kind, l1, `${ROUNDS} rounds`);
  await p.evaluate(() => { window.__settle = false; }); const slow = await p.evaluate(() => window.__pump);

  // a tap on a space while a battle plays: the step on screen ends, and the rest plays through with no step held at all
  // (the seconds allowed after it are for a busy machine; watched, those events take 15 to 60)
  const toBattle = async () => { for (let i = 0; i < 10; i++) { await K(FAST); if (!await myStep(p)) return false; const was = await p.evaluate(() => { const st = window.__ls.S.game; window.__watch = st.wait.kind === 'plan' ? 'battle' : null; return st.round + st.wait.kind; }); await done(p);
    if (await waitFor(p, was => { const l = window.__log, e = l[l.length - 1], S = window.__ls.S, w = S.game.wait; return (e.hold && e.t1 == null && e.k === 'battle' && window.__K === 1) || (S.game.round + w.kind !== was && ['place', 'plan'].includes(w.kind) && !S.playing && !S.fxq.length); }, was, 20000) && await p.evaluate(() => window.__K === 1)) return true; } return false; };
  const skips = async (name, act) => {
    if (!await toBattle()) return ok(false, `${kind}: ${name}: no battle to watch`);
    const n = await size(p), at = await p.evaluate(() => { const e = window.__log[window.__log.length - 1]; return { left: e.hold - (performance.now() - e.t0), stage: e.stage, queue: window.__ls.S.fxq.length }; }), t0 = Date.now();
    await act(); const end = await idle(), t = Date.now() - t0, rest = (await log(p, n)).filter(e => e.hold);
    ok(end && !rest.length && at.queue > 0 && t < Math.max(0, at.left) + 6000, `${kind}: ${name} plays the rest through (from "${at.stage}", ${at.queue} more events, over after ${(t / 1000).toFixed(1)} s)`);
  };
  await skips('a tap on a space of the map', async () => { const spot = () => p.evaluate(() => { const S = window.__ls.S, m = document.querySelector('#stage').getBoundingClientRect(); for (const g of document.querySelectorAll('#svgBox [data-x] circle')) { const r = g.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (x > m.left + 20 && x < m.right - 90 && y > m.top + 20 && y < m.bottom - 90 && (document.elementFromPoint(x, y) || {}).closest && document.elementFromPoint(x, y).closest('[data-x]')) return [x, y]; } return [0, 0]; }); let [x, y] = await spot(); for (let i = 0, same = 0; i < 20 && same < 3; i++) { await sleep(60); const [a, c] = await spot(); same = a === x && c === y ? same + 1 : 0; [x, y] = [a, c]; } /* the map glides to the battle first */ if (phone) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); });
  let btn = null; await skips('the Skip button', async () => {
    btn = await p.evaluate(() => { const b = [...document.querySelectorAll('#panel button')].find(e => /^Skip/.test(e.textContent)); if (!b) return null; const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), fits: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.top >= document.querySelector('#stage').getBoundingClientRect().top }; }); await shot('skip');
    await p.evaluate(() => [...document.querySelectorAll('#panel button')].find(e => /^Skip/.test(e.textContent)).click()); });
  ok(btn && btn.w >= 40 && btn.h >= 40 && btn.fits, `${kind}: the Skip button shows while it plays, on the screen and at least 40 px (${btn && btn.w} x ${btn && btn.h})`);
  if (!phone) await skips('Esc', () => p.keyboard.press('Escape'));

  // Pause holds the sequence where it is, and Resume picks it up
  if (await toBattle()) {
    await click(p, '#menuBtn'); await click(p, '#mPause'); await sleep(200); const a0 = await size(p), s0 = await p.evaluate(() => [window.__ls.S.game.fxn, window.__ls.S.fxq.length]); await sleep(3600); const a1 = await size(p), s1 = await p.evaluate(() => [window.__ls.S.game.fxn, window.__ls.S.fxq.length, window.__ls.S.playing]);
    ok(a0 === a1 && s0[1] === s1[1] && s0[0] === s1[0] && s1[2], `${kind}: Pause holds the sequence where it is (${a1 - a0} steps went by behind the sheet in 3.6 s, ${s1[1]} events still to come)`); await shot('paused');
    await click(p, '#gsResume'); ok(await waitFor(p, n => window.__log.length > n, a1, 5000), `${kind}: Resume picks it up again`); await K(FAST); await idle();
  } else ok(false, `${kind}: no battle to pause`);

  // Fast bots: shorter, remembered on this device, and still every step
  await myStep(p); await click(p, '#menuBtn'); await click(p, '#mFast'); ok(await p.evaluate(() => localStorage.getItem('ls:fast') === 'true' && /Fast bots: on/.test(document.querySelector('#mFast').textContent)), `${kind}: Fast bots turns on in the ☰ menu and is remembered`);
  await click(p, '#overlayRoot [data-close]'); await p.evaluate(() => { window.__pump = 0; }); const n2 = await size(p); for (let i = 0; i < 4; i++) { await myStep(p); await done(p); } await myStep(p);
  const F = group(await log(p, n2)), fb = F.filter(g => g.k === 'battle'), fast = await p.evaluate(() => window.__pump), B0 = group(l1).filter(g => g.k === 'battle').map(b => b.st[0].hold), first = fb.map(b => b.st[0].hold);
  ok(fb.length && fb.every(battleOK) && Math.max(...first) <= Math.min(...B0) * 0.4 && fast < slow / 3, `${kind}: with it on, the bots decide faster (${slow} > ${fast} ms) and each step is about a third as long (who and why: ${Math.min(...B0)} > ${Math.max(...first)} ms), none missing`);
  await click(p, '#menuBtn'); await click(p, '#mFast'); ok(await p.evaluate(() => localStorage.getItem('ls:fast') === 'false'), `${kind}: and off again`); await click(p, '#overlayRoot [data-close]');
  await click(p, '#menuBtn'); await click(p, '#mRules'); ok(await p.evaluate(() => { const t = document.querySelector('#overlayRoot').innerText; return /Skip/.test(t) && /Fast bots/.test(t); }), `${kind}: How to play tells you about Skip and Fast bots`);
  await ctx.close();
}

// two tabs in one room: both see the same round, the same way
async function online(b, url, errors) {
  const ctx = await b.newContext({ viewport: { width: 900, height: 760 } }), A = await ctx.newPage(), B = await ctx.newPage(), out = [];
  for (const [P, n] of [[A, 'A'], [B, 'B']]) { P.on('pageerror', e => errors.push(`online ${n}: ${e.message}`)); P.on('request', r => { if (!r.url().startsWith(url.replace(/index\.html$/, '')) && !/^(data|blob):/.test(r.url())) out.push(r.url()); }); await P.addInitScript(INSTALL); await P.goto(url); await waitFor(P, () => window.__hooked); }
  const kind0 = await A.evaluate(() => window.GameNet.detect().kind); ok(kind0 === 'local', `online: the room stays in this browser (${kind0})`); if (kind0 !== 'local') return ctx.close();
  await click(A, '.tabs [data-mode=online]'); await click(A, '#createRoom'); await waitFor(A, () => /^[A-Z0-9]{4,8}$/.test(document.getElementById('lobbyCode').textContent)); const code = await A.evaluate(() => document.getElementById('lobbyCode').textContent);
  await click(B, '.tabs [data-mode=online]'); await B.fill('#joinCode', code); await click(B, '#joinRoom'); await waitFor(A, () => document.querySelectorAll('#lobbySeats .btn').length < 3 || !/Waiting for players/.test(document.getElementById('lobbyNote').textContent));
  await click(A, '#startOnline'); let go = true; for (const P of [A, B]) { go = await waitFor(P, () => !!window.__ls.S.game && !document.querySelector('#game').classList.contains('hidden')) && go; await P.evaluate(k => { window.__K = k; }, FAST); }
  const seats = [await A.evaluate(() => window.__ls.S.viewer), await B.evaluate(() => window.__ls.S.viewer)]; ok(go && seats[0] !== seats[1], `online: two tabs in room, seats ${seats.join(' and ')}, bots in the rest`);
  // play until both have shown enough of the war
  const seen = P => P.evaluate(() => window.__log.filter((e, i, l) => e.fx === 'cards' && l.slice(0, i).filter(q => q.fx === 'battle').length >= 3).length > 0), t0 = Date.now();
  const play = async P => { while (Date.now() - t0 < 120000 && !(await seen(A) && await seen(B))) if (await myStep(P, 1500)) await done(P); };
  await Promise.all([play(A), play(B)]);
  await sleep(1500); const la = group(await log(A)), lb = group(await log(B)), from = Math.max(la[0].n, lb[0].n), to = Math.min(la[la.length - 1].n, lb[lb.length - 1].n) - 1, cut = l => l.filter(g => g.n >= from && g.n <= to);
  const ga = cut(la), gb = cut(lb), key = l => l.map(g => g.n + ':' + g.k).join(' '), beats = l => l.filter(g => g.k === 'battle').map(g => g.n + ':' + g.st.map(stageOf).join('>')).join(' '), nb = ga.filter(g => g.k === 'battle').length;
  ok(ga.length >= 40 && key(ga) === key(gb), `online: both screens show the same ${ga.length} events in the same order`);
  ok(nb >= 3 && beats(ga) === beats(gb) && ga.filter(g => g.k === 'battle').every(battleOK), `online: ...and the same steps of each battle (${nb} battles)`);
  ok(ga.filter(g => g.k === 'sealed').length >= 8 && ga.concat(gb).filter(g => g.k === 'sealed').every(g => !g.st.length), 'online: ...and nothing of a plan the other has sealed');
  // two tabs writing at the same instant can put the room back a step (one overwrites the other): nobody may wait forever
  const at = P => P.evaluate(() => window.__ls.S.game.round + window.__ls.S.game.wait.kind); for (let i = 0; i < 20; i++) { const [a, c] = await Promise.all([myStep(A, 1500), myStep(B, 1500)]); if (a && c) break; if (a) await done(A); if (c) await done(B); } const step = await at(A);
  const back = await A.evaluate(code => localStorage.getItem('ls-room-' + code), code); await done(A); await sleep(400);
  const revs = await A.evaluate(([code, old]) => { const k = 'ls-room-' + code, now = JSON.parse(localStorage.getItem(k)).rev, d = JSON.parse(old); d.writer = 'late:1'; localStorage.setItem(k, JSON.stringify(d)); return [now, d.rev]; }, [code, back]); await done(B);
  let on = false; for (const t1 = Date.now(); !on && Date.now() - t1 < 25000;) { if (await myStep(B, 500)) await done(B); on = (await at(A)) !== step && (await at(B)) !== step; }
  ok(revs[1] < revs[0] && on, `online: a write lost between the tabs (the room goes back from ${revs[0]} to ${revs[1]}) doesn't leave everyone waiting`);
  ok(out.every(u => /fonts\.(googleapis|gstatic)\.com/.test(u)), `online: no server was asked for anything but the page's fonts`); await ctx.close();
}

// whatever happens, it ends
setTimeout(() => { console.log('FAIL the test took more than 5 minutes'); process.exit(1); }, 300000).unref();
(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/index.html`, errors = [];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] });
  // the three side by side (they are mostly waiting): about a minute instead of two
  const run = (k, fn) => (WHICH === 'all' || WHICH === k ? fn().catch(e => ok(false, `${k}: the test threw: ${e.message.split('\n')[0]} ${(e.stack.match(/pacing-test\.js:\d+/) || [''])[0]}`)) : null);
  try { await Promise.all([run('desktop', () => solo(b, 'desktop', url, errors)), run('phone', () => solo(b, 'phone', url, errors)), run('online', () => online(b, url, errors))]); }
  finally { await b.close(); srv.close(); }
  ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
