// NODE_PATH=$(npm root -g) node tests/gang-play.js [desktop|phone|land|all] [gang|posse|both]
//   no argument: the phone, both sides (two whole chases side by side, about a minute); all: the three sizes, both
//   sides (six chases, the long run: about three minutes). Every chase is played and checked the same way.
// Gang v Gang as a first-time player, in the browser, on a computer (1280x800), a phone (390x664) and a phone held
// sideways (844x390), with touch on the phones:
//   1. setup: pick Gang v Gang, the seats on one device (gang 1 and 2, posse 1 and 2), the map-marks option (off);
//   2. no tour starts by itself; from the menu, every step lights its target; the first ride is a
//      real tap ("Try it now"), then the tour moves on;
//   3. the gang's side: the band box (ride together, untick to split), the safehouses on the gang's own map, a job's card
//      with its crew, an escape ticket after a stash; the posse's side: the riders seen this round (unnamed), and the
//      posse's map never draws a gang rider or a safehouse;
//   4. play to the end and the result screen; no page errors; the new buttons are 44 px or more.
// On the flat map (GL=1: the 3D board, much slower without a graphics card). SHOTS=<dir> saves the pictures there
// (gang-<size>-<side>-*.jpg); without it nothing is written.
const { chromium } = require('playwright');
const path = require('path');
const URL = require('./serve.js').url + (process.env.GL ? '' : '?flat=1');
const which = process.argv[2] || 'phone', sides = process.argv[3] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = process.env.SHOTS || null; if (SHOTS) require('fs').mkdirSync(SHOTS, { recursive: true });
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg).catch(() => false)) return true; if (Date.now() - t0 > (ms || 30000)) return false; await sleep(150); } }
// a picture, and the wait for the camera to come to rest before it, only when pictures are asked for
const cam = ms => (SHOTS ? sleep(ms) : null);
const snap = async (p, n, ms) => { if (!SHOTS) return; if (ms) await sleep(ms); await p.screenshot({ path: path.join(SHOTS, `gang-${n}.jpg`), type: 'jpeg', quality: 70 }); };
const SIZES = { desktop: [1280, 800], phone: [390, 664], land: [844, 390] };
async function run(size, side) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try { {
    const [W, H] = SIZES[size], touch = size !== 'desktop', tag = `${size}-${side}`;
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|net::|404/.test(m.text())) errs.push('console: ' + m.text()); });
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); }); await p.reload();
    const tap = async sel => { if (touch) await p.tap(sel); else await p.click(sel); };
    // 1. setup
    // (Dec 20) setup offers rival gangs only now; this test keeps covering the one-gang game through the hidden buttons
    await p.evaluate(() => { document.querySelector('#modePick [data-g=gang]').click(); document.querySelector('#rivalPick [data-r=one]').click(); });
    ok(await p.isHidden('#lawRow'), `${tag}: Gang v Gang hides the number of lawmen (always 5)`);
    ok((await p.textContent('#modeNote')).includes('Anyone still on the map at the end is caught'), `${tag}: the setup says the end rule`);
    ok(await p.evaluate(() => document.querySelector('#cloudPick [data-c=off]').getAttribute('aria-pressed') === 'true'), `${tag}: map marks start off (a handicap option)`);
    await tap('.tabs [data-mode=pass]'); await sleep(200);
    ok(await p.evaluate(() => document.querySelectorAll('#passSeats .seat').length === 4), `${tag}: one device has 4 seats (2 a side)`);
    if (side === 'gang') { await p.evaluate(() => document.querySelector('#passSeats').scrollIntoView({ block: 'end' })); await snap(p, `${tag}-setup-seats`, 200); }
    await tap('.tabs [data-mode=bots]');
    if (side === 'posse') await tap('#sidePick [data-s=l]');
    ok((await p.textContent('#sideNote')).includes(side === 'gang' ? 'all six' : 'all five lawmen'), `${tag}: you ride your whole side`);
    await p.evaluate(() => { window.JJ_TEST_SPEED = 0.15; });
    await tap('#startBots');
    // 2. the tour on your first move
    // (Dec 22) every choice explains itself now (tell.js), so the tour no longer starts by itself: it waits in the menu
    ok(await waitFor(p, () => { document.querySelectorAll('#overlayRoot .overlay:not(.curtain) [data-close]').forEach(b => b.click()); /* a first-round newspaper: the player reads it and closes it */ return __jj.canAct() && !__jj.R.busy(); }, null, 40000), `${tag}: your first move comes`); await sleep(2500);
    ok(await p.evaluate(() => document.querySelector('#coach').classList.contains('hidden')), `${tag}: no tour starts by itself`);
    await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove())); await tap('#menuBtn'); await sleep(200);
    await p.evaluate(() => [...document.querySelectorAll('#overlayRoot button')].find(b => /guided tour/i.test(b.textContent)).click());
    ok(await waitFor(p, () => !document.querySelector('#coach').classList.contains('hidden'), null, 8000), `${tag}: the guided tour starts from the menu`);
    const steps = await p.evaluate(() => __jj.S.tour && __jj.S.tour.steps.length);
    ok(steps >= 7, `${tag}: ${steps} tour steps`);
    for (let i = 0; i < steps; i++) {
      const st = await p.evaluate(() => { const t = __jj.S.tour; if (!t) return null; const s = t.steps[t.i], c = document.querySelector('#coach').getBoundingClientRect(), hi = document.querySelector('.coachHi'); const r = hi && hi.getBoundingClientRect(); return { id: s.id, wait: s.wait, hi: !!hi, covered: !!(r && r.width && c.left < r.right && r.left < c.right && c.top < r.bottom && r.top < c.bottom && !hi.closest('#coach')) }; });
      if (!st) break;
      ok(st.hi, `${tag}: tour step ${st.id} lights its target`);
      ok(!st.covered || size === 'land', `${tag}: tour step ${st.id}: the card doesn't cover its target`);
      if (['band', 'safe', 'jobs', 'exits', 'log', 'goal'].includes(st.id)) { await snap(p, `${tag}-tour-${st.id}`, 900); }
      if (st.wait === 'act') {
        // a real tap on the first ride listed (and its first way to travel when it asks)
        await p.evaluate(() => document.querySelector('#side').scrollTo(0, 9999));
        const b = await p.$('.ropts button:not(.more)'); ok(!!b, `${tag}: the rides are listed side by side`);
        if (b) { await b.scrollIntoViewIfNeeded(); if (touch) await b.tap(); else await b.click(); }
        await sleep(400);
        const opt = await p.$('#panel .opts:not(.tricks) .opt.two:not(.off)'); if (opt) { await opt.scrollIntoViewIfNeeded(); if (touch) await opt.tap(); else await opt.click(); }
        ok(await waitFor(p, id => !__jj.S.tour || __jj.S.tour.steps[__jj.S.tour.i].id !== id, st.id, 15000), `${tag}: "Try it now" moves on after a real ride`);
        continue;
      }
      await p.evaluate(() => document.querySelector('#coach [data-next]').click()); await sleep(200);
    }
    ok(await waitFor(p, () => !__jj.S.tour, null, 5000), `${tag}: the tour ends`);
    // tap targets of the new controls
    const small = await p.evaluate(() => [...document.querySelectorAll('#bandBox button, #panel .tricks .opt, .ropts button, #coachLine button')].filter(e => e.offsetWidth && (e.offsetHeight < 43.5 || e.offsetWidth < 43.5)).map(e => e.textContent.slice(0, 30)));
    ok(!small.length, `${tag}: the new buttons are 44 px or more ${small.join(' | ')}`);
    // 3. play: on your move, do what the bot would (through the UI's own commit), with checks along the way
    const act = () => p.evaluate(() => { const S = __jj.S, g = S.game; if (!g || g.phase !== 'play' || __jj.R.busy() || S.acting) return; document.querySelectorAll('#overlayRoot .overlay').forEach(o => { if (!o.classList.contains('curtain')) o.remove(); }); if (g.turn === 0) { const F = __jj.full(); if (!F || !__jj.canAct()) return; const a = window.JJG.botAction(F, 0); if (a) __jj.commit(0, a); } else { if (!__jj.canAct()) return; __jj.commit(g.turn, window.JJG.botAction(window.JJG.strip(g), g.turn)); } });
    let shots = { safe: false, job: false, ticket: false, sight: false, band: false }, gangSeen = 0, safeSeen = 0;
    // (a look every 60 ms, was 140: the same looks at every move, more of them; the others' beats are skipped at every second look)
    for (let k = 0; k < 2400; k++) {
      await act(); await sleep(60);
      if (k % 2 === 0) await p.evaluate(() => { if (__jj.R.busy()) __jj.R.skip(true); });
      const info = await p.evaluate(() => { const S = __jj.S, g = S.game, ui = __jj.uiNow(); return { phase: g.phase, slot: g.slot, turn: g.turn, busy: __jj.R.busy(), can: __jj.canAct(), sights: (ui.sights || []).length, safe: (ui.safe || []).length, gangDrawn: __jj.R._debug.disp().slice(100, 106).filter(x => x != null).length, tickets: g.secret ? g.secret.dest.filter(Boolean).length : 0 }; });
      if (process.env.V && k % 100 === 0) console.log(tag, k, JSON.stringify(info), await p.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent).slice(-2).join(' / ')));
      if (info.phase === 'over') break;
      if (side === 'posse') { if (info.gangDrawn) gangSeen++; if (info.safe) safeSeen++; }
      if (side === 'gang' && !shots.band && info.can && info.turn === 0 && info.slot >= 2 && await p.evaluate(() => { const F = __jj.full(), g = __jj.gsel(); return !!g && F.secret.pos.filter((x, r) => x === g.at && !F.secret.moved[r]).length > 1; })) { shots.band = true; await p.evaluate(() => document.querySelector('#side').scrollTo(0, 0)); await snap(p, `${tag}-band`, 300);
        // Ride together / Split up (Andy, Dec 13): real taps on both buttons
        if (await p.$('#togetherBtn')) {
          const n0 = await p.evaluate(() => __jj.gsel().who.length);
          const tapB = async sel => { await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay:not(.curtain)').forEach(o => o.remove())); /* a first-time card (recognized) may have opened */ const e = await p.$(sel); await e.scrollIntoViewIfNeeded(); if (touch) await e.tap(); else await e.click(); await sleep(300); };
          const sz = await p.evaluate(() => ['#togetherBtn', '#splitBtn'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return Math.min(r.width, r.height); }));
          ok(sz.every(x => x >= 43.5), `${tag}: Ride together and Split up are 44 px or more (${sz.map(Math.round)})`);
          await tapB('#splitBtn');
          const sp = await p.evaluate(() => ({ who: __jj.gsel().who.slice(), next: !!document.querySelector('#nextRiderBtn'), head: document.querySelector('#bandBox .bh').textContent }));
          ok(sp.who.length === 1 && sp.next && /Split up/.test(sp.head), `${tag}: Split up: one rider at a time, with Next rider (${sp.head})`);
          await snap(p, `${tag}-band-split`);
          await tapB('#nextRiderBtn');
          ok(await p.evaluate(w => __jj.gsel().who.length === 1 && __jj.gsel().who[0] !== w, sp.who[0]), `${tag}: Next rider gives the order to the next rider`);
          await tapB('#togetherBtn');
          ok(await p.evaluate(n => __jj.gsel().who.length === n, n0), `${tag}: Ride together selects all ${n0} again`);
          const tip = await p.evaluate(() => document.querySelector('#splitBtn').dataset.tip || ''); ok(/remembers/.test(tip), `${tag}: Split up explains itself`);
          await snap(p, `${tag}-band-together`);
        } else ok(false, `${tag}: a band of two or more to try Ride together and Split up`);
      }
      if (side === 'gang' && !shots.safe && info.can && info.turn === 0) { shots.safe = true; await p.evaluate(() => { const F = __jj.full(); __jj.R.flyTo(F.secret.safe[0], 3); }); await snap(p, `${tag}-safehouse`, 1400); ok(await p.evaluate(() => (__jj.uiNow().safe || []).length === 3), `${tag}: the gang's map shows its 3 safehouses`); }
      if (!shots.job && info.can) { shots.job = true; const r = await p.evaluate(() => { const j = __jj.S.game.jobs.find(x => !x.robbed); __jj.R.flyTo(j.stop, 2.6); return j.stop; }); await cam(1400); await p.evaluate(s => { const xy = __jj.R._debug.stopXY(s); __jj.showCard({ stop: s }, xy[0], xy[1], true); }, r); await sleep(300); const txt = await p.textContent('#card'); ok(/crew of \d/.test(txt), `${tag}: a job's card says its crew (${txt.slice(0, 80)}…)`); await snap(p, `${tag}-jobcard`); await p.evaluate(() => __jj.hideCard()); }
      if (side === 'gang' && !shots.ticket && info.tickets > 0 && !info.busy) { shots.ticket = true; const r = await p.evaluate(() => { const F = __jj.full(); const r = F.secret.dest.findIndex((d, i) => d && window.JJG.onMap(F, F.secret, i)); if (r < 0) return -1; __jj.R.flyTo(F.secret.pos[r], 2.6); return r; }); if (r >= 0) { await cam(1300); await p.evaluate(r2 => { const h = { piece: 100 + r2 }; const xy = __jj.R._debug.pieceXY(100 + r2) || [200, 200]; __jj.showCard(h, xy[0], xy[1], true); }, r); await sleep(300); const txt = await p.textContent('#card'); ok(/(ticket|fare paid) to (Mexico|Canada|San Francisco|New York)/.test(txt), `${tag}: a rider's card shows the escape ticket (${txt.slice(0, 90)}…)`); await snap(p, `${tag}-ticket`); await p.evaluate(() => __jj.hideCard()); } }
      if (side === 'posse' && !shots.sight && info.sights && !info.busy) { shots.sight = true; await p.evaluate(() => { const ui = __jj.uiNow(); __jj.R.flyTo(ui.sights[0].stop, 2.4); }); await snap(p, `${tag}-sighting`, 1400); ok(true, `${tag}: the posse sees ${info.sights} unnamed rider(s) seen this round`); }
    }
    if (side === 'posse') { ok(!gangSeen, `${tag}: the posse's map never drew a gang rider`); ok(!safeSeen, `${tag}: the posse's map never showed a safehouse`); ok(shots.sight, `${tag}: a show-yourself round happened`); }
    if (side === 'gang') ok(shots.safe && shots.band, `${tag}: the gang's band and safehouse shots`);
    ok(await waitFor(p, () => __jj.S.game.phase === 'over' && !!document.querySelector('#overlayRoot .sheet .tierBadge'), null, 60000), `${tag}: the chase ends with the result sheet`);
    await snap(p, `${tag}-result`, 800);
    const res = await p.evaluate(() => ({ text: document.querySelector('#overlayRoot .sheet').textContent, reason: __jj.S.game.reason }));
    ok(/Each rider/.test(res.text) && /checked/.test(res.text), `${tag}: the result lists each rider and the checked trail: ${res.reason}`);
    ok(!errs.length, `${tag}: no page errors ${errs.slice(0, 3).join(' | ')}`);
    await ctx.close();
  } } finally { await browser.close(); }
}
(async () => {
  // a browser for each chase: a size's two sides play side by side, the sizes one after another
  for (const size of which === 'all' ? Object.keys(SIZES) : [which]) await Promise.all((sides === 'both' ? ['gang', 'posse'] : [sides]).map(side => run(size, side).catch(e => { fails++; console.log(`FAIL ${size}-${side}: stopped: ${e.stack || e}`); })));
  console.log(fails ? `${fails} FAILED` : 'all passed');
  process.exit(fails ? 1 : 0);
})();
