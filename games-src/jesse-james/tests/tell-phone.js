// NODE_PATH=$(npm root -g) [PART=j|l|pass] node tests/tell-phone.js [shots folder]: about 3 minutes in all
// Gang v Gang explains itself (tell.js) on a phone (393x672, touch): how you stand is always on screen; every kind of
// choice (a safehouse, a job, a bribe, a horse, a hand-over of money, a way out, a lawman's ride, an officer) shows what
// it does and a Why? that is uncut, 44 px or more and really tappable; each Why? ends at how you win; no tour starts by
// itself; and on one device nothing of the last seat's words (an open Why? too) is there after a hand-over.
const { chromium } = require('playwright'); const URL = require('./serve.js').url, OUT = process.argv[2];
let fails = 0, n = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; }, sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: { width: 393, height: 672 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const shot = async t => { if (OUT) await p.screenshot({ path: `${OUT}/${String(n++).padStart(2, '0')}-${t}.png` }); };
  const quiet = async () => { for (let i = 0; i < 100; i++) { if (await p.evaluate(() => { if (__jj.R.busy()) { __jj.R.skip(true); return false; } return true; })) return; await sleep(80); } };
  const start = async (players, solo) => { await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); localStorage.setItem('jj:wanted:g', 'true'); }); await p.reload(); await p.evaluate(a => { window.JJ_TEST_SPEED = 0.05; __jj.startLocal({ gm: 'gang', rivals: true, solo: a.solo, players: a.players, label: 'tell' }); }, { players, solo }); await sleep(900); await quiet(); };
  // on screen, not cut, big enough, and the thing a finger would hit
  const seen = (sel, tap) => p.evaluate(([sel, tap]) => { const e = document.querySelector(sel); if (!e) return 'missing'; const r = e.getBoundingClientRect(), d = e.closest('#dock'), q = d && d.getBoundingClientRect(); if (!r.width) return 'hidden'; if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1 || (q && (r.top < q.top - 1 || r.bottom > q.bottom + 1))) return `off screen ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`; if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') return 'cut'; if (tap && (r.width < 43.5 || r.height < 43.5)) return `small ${r.width}x${r.height}`; const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h && (e === h || e.contains(h)) ? null : 'covered by ' + (h && (h.id || h.className)); }, [sel, tap]);
  const show = sel => p.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, sel);
  const why = async (sel, tag, win) => { const w = await seen(sel, true); ok(!w, `${tag}: its Why? is on screen and tappable${w ? ': ' + w : ''}`); if (w) return; await p.tap(sel); await sleep(120); await shot(tag + '-why');
    if (await p.$('.whySheet .wrow')) { const m = await seen('.whySheet .wrow .whyb', true); ok(!m, `${tag}: each line has its own Why? ${m || ''}`); await p.tap('.whySheet .wrow .whyb'); await sleep(120); }
    let k = 0; while (k++ < 9 && await p.isVisible('#whyMore')) { const m = await seen('#whyMore', true); if (m) { ok(false, `${tag}: the next Why? ${m}`); break; } await p.tap('#whyMore'); await sleep(60); }
    const t = await p.evaluate(() => { const e = document.querySelector('.whySheet p.now').cloneNode(true), b = e.querySelector('b'); if (b) b.remove(); return e.textContent; }); ok(win.test(t), `${tag}: the last answer is how you win: ${t}`); await shot(tag + '-why-end'); await p.tap('.whySheet [data-close]'); await sleep(80); };
  const GWIN = /gang with more safe money wins/, LWIN = /You win if neither Jesse nor Bob Younger gets away/;
  const text = sel => p.evaluate(s => [...document.querySelectorAll(s)].map(e => e.innerText).join(' | '), sel);
  const place = async tag => { const a = await seen('#place .pt'), w = await seen('#place .whyb', true); ok(!a && !w, `${tag}: how you stand is on screen: ${(await text('#place .pt')).replace(/\n/g, ' / ')} ${a || ''} ${w || ''}`); };
  // put a gang's band somewhere, with money, then pick a stop (the state only; the screen is the game's own)
  const put = async (fn, arg) => { await p.evaluate(([f, a]) => { const g = __jj.S.game, G = window.JJG, J = window.JJ, D = J.D; document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); __jj.S.choice = null; __jj.S.gsel = null; __jj.S.vCache = null; (new Function('g', 'G', 'J', 'D', 'a', f))(g, G, J, D, a); g.fx.seq++; __jj.refresh(); }, [fn, arg]); await quiet(); await sleep(250); };
  const pick = async to => { await p.evaluate(s => __jj.onTap({ stop: s }), to); await sleep(600); };
  const box = async (tag, re, win) => { const e = await p.$$eval('#choiceBox .eff', a => a.map(x => x.innerText)); ok(e.length && re.test(e.join(' ')), `${tag}: says ${e.join(' ')}`); for (let i = 1; i <= Math.min(2, e.length); i++) { const w = await seen(`#choiceBox .eff:nth-child(${i})`); ok(!w, `${tag}: line ${i} is on screen ${w || ''}`); } const o = await seen('#choiceBox .opt', true); ok(!o, `${tag}: the first way to go is on screen with it ${o || ''}`); await shot(tag); await why('#choiceBox .whyb', tag, win); };

  const PART = process.env.PART; if (!PART || PART === 'j') {
  // ---- a gang ----
  await start([{ name: 'A', side: 'j' }, { name: 'A', side: 'j' }, { name: 'L', side: 'l', bot: true }], true); await sleep(1200);
  ok(await p.evaluate(() => document.querySelector('#coach').classList.contains('hidden') && !document.querySelector('.trickNote')), 'gang: no tour or note starts by itself'); await place('gang'); await shot('gang-first'); await why('#place .whyb', 'stand', GWIN);
  const AT = 'const q = g.secret; const mv = s => { for (const r of [0, 1, 2]) { q.pos[r] = s; q.moved[r] = false; q.mt[r] = true; } }; const law = new Set(g.pieces.slice(1).map(x => x.pos)); const from = (t, bad) => J.MAP.stops.find(s => J.ADJ.h[s.id].includes(t) && !law.has(s.id) && !(bad && bad(s))).id;';
  await put(AT + 'q.carry = [450, 400, 300, 100, 100, 100]; const t = q.safe.find(s => !law.has(s)); window.__to = t; mv(from(t));'); await pick(await p.evaluate(() => window.__to)); await box('safehouse', /You stash \$1,000\. The fund goes \$0 → \$1,000.*The fund buys a way out for Jesse, Frank and Jim/, GWIN);
  await put(AT + 'const j = g.jobs.find(x => x.crew === 3 && !x.robbed && !law.has(x.stop)); window.__to = j.stop; mv(from(j.stop));'); await pick(await p.evaluate(() => window.__to)); await box('job', /Posted pay: \$1,[25]00, or about \$[45]00 each.*the fund is full/, GWIN);
  await put(AT + 'const e = G.EXITS.canada.stops.find(s => !law.has(s)); q.dest[0] = "canada"; window.__to = e; mv(from(e));'); await pick(await p.evaluate(() => window.__to)); await box('way-out', /Jesse gets away with \$450\. Nobody can catch him now\. With Jesse out, the law can't win/, GWIN);
  await put(AT + 'q.dest[0] = null; mv(J.MAP.stops.find(s => s.town && s.stables && !law.has(s.id)).id); q.mt[0] = false; q.nc[1] = true;');
  for (const [sel, tag, re] of [['#bribeBox', 'bribe', /\$120 · leaves \$1,030/], ['#horseBox', 'horse', /\$100 · leaves \$1,050/], ['#giveBox', 'give', /Jesse \$450 → \$400, Frank \$400 → \$450/], ['#bandBox', 'band', /Ride together/], ['#wanted', 'recognized', /New clothes for Frank/]]) { await show(sel + ' .whyb'); await sleep(100); const t = await text(sel); ok(re.test(t), `${tag}: ${re}`); await shot(tag); await why(sel + ' .whyb', tag, GWIN); }
  { await show('#rideList button'); await sleep(100); const w = await seen('#rideList button small'); ok(!w, `rides: the list says what each ride does: ${await text('#rideList button small')} ${w || ''}`); await shot('rides'); }
  // the round that follows: a recap, with a Why?
  await p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); });
  for (let k = 0; k < 400; k++) { const s = await p.evaluate(() => { const S = __jj.S, g = S.game; document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); if (g.phase === 'over') return 'over'; if (!document.querySelector('#away').classList.contains('hidden') && __jj.canAct() && !__jj.R.busy()) return 'recap'; if (__jj.canAct() && !__jj.R.busy()) { const a = window.JJG.botAction(__jj.full(), 0); __jj.commit(0, a); } return ''; }); if (s) break; await quiet(); await sleep(60); }
  await show('#away'); await sleep(100); ok(/^Round \d+: what changed/.test(await text('#away')), 'recap: ' + (await text('#away')).replace(/\n/g, ' ')); await shot('recap'); await why('#away .whyb', 'recap', GWIN); await place('gang, later');

  } if (!PART || PART === 'l') {
  // ---- the posse ----
  await start([{ name: 'J', side: 'j', bot: true }, { name: 'Y', side: 'j', bot: true }, { name: 'A', side: 'l' }]);
  for (let k = 0; k < 100 && !await p.evaluate(() => __jj.canAct() && !__jj.R.busy()); k++) { await quiet(); await sleep(100); } await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove())); await sleep(300);
  await place('posse'); await shot('posse-first'); await why('#place .whyb', 'posse-stand', LWIN);
  await p.evaluate(() => { const g = __jj.S.game; for (const r of [3, 4, 5]) g.tracked[r] = { why: 'rob', until: 3, since: 1 }; __jj.S.vCache = null; __jj.refresh(); }); /* three tracked riders: the tallest status card */ await pick(await p.evaluate(() => __jj.uiNow().dests.find(d => d.modes.some(m => m === 'h')).to)); await box('law-ride', /(could be here|Nobody can be here now).*one ride away/i, LWIN); ok(/horse tickets (\d+) → \d+/.test(await text('#choiceBox')), 'law-ride: what the ticket costs');
  await p.tap('#choiceCancel'); await show('#copBtn'); await p.tap('#copBtn'); await sleep(200); ok(/you catch one of them 2 times in 6/.test(await text('.copSheet')), 'officer: says what it can catch'); await shot('officer'); { const w = await seen('.copSheet .whyb', true); ok(!w, 'officer: Why? ' + (w || 'tappable')); await p.tap('.copSheet .whyb'); await sleep(100); while (await p.isVisible('#whyMore')) await p.tap('#whyMore'); ok(LWIN.test(await text('.whySheet p.now')), 'officer: ends at how you win'); }

  } if (!PART || PART === 'pass') {
  // ---- one device: the hand-overs, gang to gang and gang to posse ----
  // (three people on one device can't be driven here: the game itself stops at that seating's first curtain, see DECISIONS Dec 22)
  const words = () => text('#place, #away:not(.hidden), #dock, #coachLine, .whySheet'), curtain = () => p.evaluate(() => !!document.querySelector('.overlay.curtain'));
  const secretMoney = () => p.evaluate(() => { const q = __jj.S.game.secret; q.carry[0] = 777; q.stashLog = [{ slot: 1, at: q.safe[0], bags: 333, dep: 333, fares: 0, give: { 0: 333 }, who: [0], dest: null, to: [] }]; q.stash = 333; __jj.S.vCache = null; __jj.refresh(); });
  const unveil = async () => { for (let k = 0; k < 60; k++) { if (await curtain()) await p.evaluate(() => document.querySelector('.curtain #cOK').click()); else if (await p.evaluate(() => __jj.canAct() && !__jj.R.busy())) break; await sleep(250); } await quiet(); await sleep(300); };
  // ride on, with a Why? left open each time, until the next curtain
  const toCurtain = async () => { for (let k = 0; k < 60 && !await curtain(); k++) { await p.evaluate(() => { if (!__jj.canAct() || __jj.R.busy()) return; const w = document.querySelector('#place .whyb'); if (w && !document.querySelector('.whySheet')) w.click(); __jj.commit(0, window.JJG.botAction(__jj.full(), 0)); }); await sleep(200); } return curtain(); };
  for (const [tag, players] of [['gang to gang', [{ name: 'Ann', side: 'j' }, { name: 'Ben', side: 'j' }, { name: 'L', side: 'l', bot: true }]], ['gang to posse', [{ name: 'Ann', side: 'j' }, { name: 'Y', side: 'j', bot: true }, { name: 'Cal', side: 'l' }]]]) {
    await start(players); ok(await curtain() && !/Why\?/.test(await text('#place, .whySheet')), `${tag}: a curtain first, and no words behind it`); await unveil(); await secretMoney();
    ok(/333/.test(await text('#place')), `${tag}: Ann sees her own stash`); ok(await toCurtain() && !await p.$('.whySheet'), `${tag}: Ann's open Why? closes when the curtain goes up`); ok(!await p.isVisible('#place'), `${tag}: how Ann stands is off the screen`); await shot('curtain');
    await unveil(); const t = await words(); ok(!/333|777/.test(t) && (tag === 'gang to gang' ? /\$0 of \$900/ : /To win, stop Jesse/).test(t), `${tag}: the next player sees none of Ann's money: ${(await text('#place .pt')).replace(/\n/g, ' / ')}`); await shot('after');
  }
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 2).join(' | ')); await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
