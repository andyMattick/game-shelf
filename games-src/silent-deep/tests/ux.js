// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
// The Nautilus against a bot fleet, then the fleet against a bot sub, on desktop 1280x800 and a phone 390x844:
//   1. the guided tour starts by itself in a first game and highlights each step's target (the card never covers it);
//      Back works; "Try it now" moves on by itself when you plot a course with a real tap; Done ends it; it replays
//      from ☰ and from How to play; Skip ends it for good (a new game doesn't start it again);
//   2. the 💡 advice line names the squid hunting you; tapping it flies there and opens the squid's card with its
//      "Next turn:" intent; ✕ turns the line off and the ☰ menu turns it back on;
//   3. a long press on the squid shows its card without acting (the course stays as it was);
//   4. blocked actions explain themselves: tapping the grey Flank button (while deep) shows its ✓/✗ checklist;
//   5. a resource beat: Cruise shallow from 4⚡ pops "+1⚡ from the dynamos" (a toast, a float on the board), the
//      battery gauge ticks from 4 to 5, the log keeps it, and "while you planned" sums up the turn;
//   6. the fleet: its own tour starts; a grey Ping says the sonar is recharging; ⚖ Compare shows a hunter's choices side
//      by side; dropping a probe pops "−1 probe" and the stores counter ticks from 6 to 5;
//   7. tap targets in the new UI are at least 44 px; no page errors. Screenshots: tests/shots/ux-<size>-*.jpg.
// It serves the game folder itself on a free port (or uses SD_UX_URL). (Under browser automation the tour stays off
// unless a test sets sd:tour / sd:tourFleet to "", as this one does.)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOT = n => path.join(__dirname, 'shots', `ux-${n}.jpg`);
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.css': 'text/css' };
const serve = () => new Promise(res => { const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const SIZES = { desktop: { viewport: { width: 1280, height: 800 } }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
// elements of the new UI smaller than 44 px
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0 && !e.closest('.hidden')).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
const coach = p => p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'); const a = c.getBoundingClientRect(), b = hi && hi.getBoundingClientRect(); return { vis: !c.classList.contains('hidden'), step: c.dataset.step, hi: hi ? (hi.id || hi.className.split(' ')[0] || hi.tagName) : null, covers: !!b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1 }; });
const toasts = p => p.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent));
const idle = p => waitFor(p, () => { const T = window.__sdTest; return !!(T && T.canPlan() && !__sd.flowsBusy && !__sd.pendFlows); }, null, 120000);
// put the game in a staged state (src runs with st = a copy of the game, SD), then show it as a resumed game
const stage = (p, src) => p.evaluate(src => { const S = window.__sd, SD = window.SD, st = JSON.parse(JSON.stringify(S.game)); for (const s of st.subs) if (!s.card && S.plan && S.plan.card && st.players[s.owner] && !st.players[s.owner].bot) s.card = S.plan.card; new Function('st', 'SD', src)(st, SD); window.__sdTest.resumeLocal({ game: st, setup: S.setup, seen: S.seen }); }, src);
// a screen point (page coordinates) where the renderer's own picking finds this piece, or open water near a point
const pickPoint = (p, want) => p.evaluate(want => {
  const R = window.__sdTest.R(), v = window.__sd.view, SD = window.SD, st = document.getElementById('stage').getBoundingClientRect(), co = document.getElementById('coach').getBoundingClientRect();
  const pY = v.side === 'sub' && window.__sd.plan ? (window.__sd.plan.depth === 'shallow' ? -0.36 : -0.92) : 0;
  const free = (x, y) => { const e = document.elementFromPoint(st.left + x, st.top + y); return e && (e.id === 'cv' || e.tagName === 'CANVAS') && !(document.getElementById('coach').offsetWidth && st.left + x >= co.left && st.left + x <= co.right && st.top + y >= co.top && st.top + y <= co.bottom); };
  if (want.kind === 'sea') {
    // (a tap anywhere on open water works: the game clamps it to the reach, so only the clamped line must be clear)
    const me = want.from, reach = want.reach || 15; for (const d of [9, 12, 16, 20, 25, 30, 7, 5]) for (const a of [2, 6, 0, 1, 7, 3, 5, 4]) {
      const q = { x: Math.round(me.x + SD.CVEC[a][0] * d), y: Math.round(me.y + SD.CVEC[a][1] * d) }, k = Math.min(1, reach / d), e = { x: Math.round(me.x + (q.x - me.x) * k), y: Math.round(me.y + (q.y - me.y) * k) };
      if (q.x < 2 || q.y < 2 || q.x > 87 || q.y > 87 || !SD.lineClear(v, me, e, v.side !== 'sub') || SD.terr(v, q) === 'R' || SD.isHarbourSq(v, SD.sqOf(q).c, SD.sqOf(q).r)) continue;
      const sc = R.project(q.x, q.y, v.side === 'sub' ? window.__sd.plan.depth : null); if (!sc || sc[0] < 10 || sc[1] < 10 || sc[0] > st.width - 10 || sc[1] > st.height - 10 || !free(sc[0], sc[1])) continue;
      const h = R.hitAt(sc[0], sc[1], pY); if (h && h.kind === 'sea') return { x: st.left + sc[0], y: st.top + sc[1] };
    }
    return null;
  }
  for (let r = 0; r < 140; r += 5) for (let a = 0; a < 16; a++) { const x = Math.round(want.sx + Math.cos(a / 8 * Math.PI) * r), y = Math.round(want.sy + Math.sin(a / 8 * Math.PI) * r); if (x < 4 || y < 4 || x > st.width - 4 || y > st.height - 4 || !free(x, y)) continue; const h = R.hitAt(x, y, pY); if (h && h.kind === want.kind && h.id === want.id) return { x: st.left + x, y: st.top + y }; }
  return null;
}, want);
const gaugeBars = p => p.evaluate(() => { const g = document.querySelector('[data-g="battery"] span'); return g ? (g.textContent.match(/▮/g) || []).length : -1; });

async function run(kind, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const phone = kind === 'phone';
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::/.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.addInitScript(() => { window.SD_TEST_SPEED = 0.25; });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); localStorage.setItem('sd:tour', '""'); localStorage.setItem('sd:tourFleet', '""'); }); await p.reload();
    await p.click('#startBots');
    await p.waitForSelector('.cards button'); await p.click('.cards button');

    // ---- 1. the guided tour (the Nautilus) ----
    ok(await waitFor(p, () => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal' && !!document.querySelector('#dock .card.coachHi'), null, 20000), `${kind}: the tour starts by itself in a first game, the objective card highlighted`);
    await p.screenshot({ path: SHOT(`${kind}-1-tour-start`), type: 'jpeg', quality: 80 });
    const steps = [];
    for (let i = 0; i < 9; i++) {
      const c = await coach(p); steps.push(c.step + (c.hi ? '*' : '') + (c.covers ? '!' : ''));
      ok(c.vis && !!c.hi && !c.covers, `${kind}: tour step ${i + 1} "${c.step}": its target (${c.hi}) glows and the card keeps off it`);
      if (i === 1) { await p.click('#coach [data-back]'); await sleep(150); ok((await coach(p)).step === 'goal', `${kind}: tour Back works`); await p.click('#coach [data-next]'); await sleep(150); }
      if (c.step === 'try') {
        await p.screenshot({ path: SHOT(`${kind}-2-tour-try-it`), type: 'jpeg', quality: 80 });
        const me = await p.evaluate(() => ({ x: __sd.view.me.x, y: __sd.view.me.y }));
        const pt = await pickPoint(p, { kind: 'sea', from: me });
        ok(!!pt, `${kind}: found open water within reach to tap`);
        if (pt) { if (phone) await p.touchscreen.tap(pt.x, pt.y); else await p.mouse.click(pt.x, pt.y); }
        const moved = await waitFor(p, () => document.getElementById('coach').dataset.step === 'hear', null, 8000); ok(moved, `${kind}: a real tap that plots a course moves the tour on by itself`);
        if (!moved) await p.click('#coach [data-next]');
        ok(await p.evaluate(() => __sd.plan.legs.length === 1), `${kind}: ...and the course is plotted`);
        ok(await p.evaluate(() => !!__sd.tour && !document.getElementById('coach').classList.contains('hidden')), `${kind}: the tap that moved the tour on didn't also press a button on the moved card`);
        await sleep(800); continue;
      }
      if (c.step === 'advice') await p.screenshot({ path: SHOT(`${kind}-3-tour-advice`), type: 'jpeg', quality: 80 });
      await p.click('#coach [data-next]'); await sleep(150);
    }
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('sd:tour') === '"done"'), `${kind}: the tour runs through 9 steps and Done closes it (${steps.join(' ')}; * = a glowing target)`);
    await p.click('#menuBtn'); await p.click('#mTour'); await sleep(250);
    ok((await coach(p)).step === 'goal', `${kind}: ☰ replays the tour`);
    const sm1 = await small(p, '#coach button'); ok(!sm1.length, `${kind}: tour buttons are at least 44 px${sm1.length ? ' ' + JSON.stringify(sm1) : ''}`);
    await p.click('#coach [data-skip]'); await sleep(150);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('sd:tour') === '"done"'), `${kind}: Skip tour closes it`);
    await p.click('#menuBtn'); await p.click('#mRules'); await sleep(200);
    ok(await p.evaluate(() => /Help on screen/.test(document.getElementById('overlayRoot').textContent) && /💡 line/.test(document.getElementById('overlayRoot').textContent)), `${kind}: How to play explains the help on screen`);
    await p.click('#rTour'); await sleep(250);
    ok((await coach(p)).step === 'goal', `${kind}: How to play replays the tour`);
    await p.click('#coach [data-skip]'); await sleep(150);

    // ---- 2. the 💡 advice line: a squid hunting you; its card and intent ----
    await stage(p, `const me = st.subs[0]; for (const m of st.monsters) m.alive = false; for (const s of st.ships) if (Math.hypot(s.x - me.x, s.y - me.y) < 40) { s.x = me.x > 45 ? 5 : 84; s.y = 5; }
      Object.assign(st.monsters[0], { alive: true, x: me.x + (me.x < 70 ? 6 : -6), y: me.y, depth: 'deep', flee: 0, angry: null, hp: 3 }); me.charge = 6;`);
    await idle(p); await sleep(300);
    const line = await p.evaluate(() => { const b = document.getElementById('coachLine'); return { vis: !b.classList.contains('hidden'), t: b.textContent, k: b.dataset.k }; });
    ok(line.vis && line.k === 'mon' && /A giant squid is 6 away and hunting: it bites within 7 \(−1 hull\)\. Shock \(2⚡\) throws it off and wounds it, Flare \(1⚡\) scares it\./.test(line.t), `${kind}: the 💡 line: "${line.t}"`);
    await p.click('#coachLine .go2'); await sleep(900);
    const cardT = await p.evaluate(() => { const c = document.getElementById('infoCard'); return !c.classList.contains('hidden') && c.textContent; });
    ok(!!cardT && /Giant squid/.test(cardT) && /Next turn: Hunts you: it feels prey within 12/.test(cardT), `${kind}: tapping it flies to the squid and opens its card with its intent: "${cardT && cardT.slice(0, 120)}"`);
    await p.screenshot({ path: SHOT(`${kind}-4-advice-squid-card`), type: 'jpeg', quality: 80 });
    await p.evaluate(() => __sdTest.hideCard());
    await p.click('#coachLine .x'); await sleep(150);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('sd:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await p.click('#menuBtn'); await p.click('#mCoach'); await sleep(200);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);

    // ---- 3. a long press looks without acting ----
    await p.evaluate(() => { __sd.plan.legs = []; __sdTest.refresh(); });
    const sq = await p.evaluate(() => { const v = __sd.view, c = v.contacts.find(x => x.what === 'mon'); const sc = __sdTest.R().project(c.x, c.y, c.depth); return sc && { sx: sc[0], sy: sc[1] }; });
    const lp = sq && await pickPoint(p, { kind: 'mon', id: 0, sx: sq.sx, sy: sq.sy });
    ok(!!lp, `${kind}: the squid can be picked on screen`);
    if (lp) {
      await p.mouse.move(lp.x, lp.y); await p.mouse.down(); await sleep(800); await p.mouse.up(); await sleep(250);
      const r = await p.evaluate(() => ({ card: !document.getElementById('infoCard').classList.contains('hidden') && document.getElementById('infoCard').dataset.kind, legs: __sd.plan.legs.length }));
      ok(r.card === 'mon' && r.legs === 0, `${kind}: a long press on the squid shows its card and plots nothing (card: ${r.card}, legs: ${r.legs})`);
      if (!phone) { await p.mouse.move(lp.x + 200, lp.y + 200); await p.mouse.click(10, 10).catch(() => {}); }
    }
    await p.evaluate(() => __sdTest.hideCard());

    // ---- 4. blocked actions explain themselves ----
    await p.evaluate(() => { __sd.plan.depth = 'deep'; __sd.plan.drive = 'cruise'; __sdTest.refresh(); });
    const fl = await p.$('#dock [data-drive="flank"]');
    ok(!!fl && await fl.getAttribute('aria-disabled') === 'true', `${kind}: Flank is grey while deep`);
    await fl.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(150); await fl.click({ force: true }); await sleep(250); // (a grey button is aria-disabled: still tappable, it explains itself)
    const chk = await p.evaluate(() => [...document.querySelectorAll('#dock .chk span')].map(s => s.textContent));
    ok(chk.includes('✗ deep: Flank only works shallow. Pick Shallow first (a ram may start deep)') && (await toasts(p)).some(t => /Flank can't be used yet/.test(t)), `${kind}: tapping it shows its checklist: ${chk.join(' | ')}`);
    await p.screenshot({ path: SHOT(`${kind}-5-blocked-checklist`), type: 'jpeg', quality: 80 });
    const sm2 = await small(p, '#coachLine button, #dock .opt, #readyBtn, .cmpBtn'); ok(!sm2.length, `${kind}: advice, action and compare buttons are at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2.slice(0, 4)) : ''}`);
    await p.click('#cmpBtn'); await sleep(200);
    const cmp = await p.evaluate(() => [...document.querySelectorAll('.sheet .cmp > div b')].map(b => b.textContent));
    ok(cmp.join() === 'Stop,Silent,Cruise,Flank,Shallow,Deep', `${kind}: ⚖ Compare shows the speeds and depths side by side (${cmp.join(', ')})`);
    await p.screenshot({ path: SHOT(`${kind}-6-compare-speeds`), type: 'jpeg', quality: 80 });
    await p.click('.sheet [data-close]'); await sleep(150);

    // ---- 5. a resource beat: Cruise shallow recharges the battery ----
    await stage(p, `const me = st.subs[0]; for (const m of st.monsters) m.alive = false; me.charge = 4; me.depth = 'shallow'; for (const s of st.ships) if (Math.hypot(s.x - me.x, s.y - me.y) < 40) { s.x = me.x > 45 ? 5 : 84; s.y = 5; }`);
    await idle(p);
    ok(await gaugeBars(p) === 4, `${kind}: the battery gauge reads 4`);
    await p.evaluate(() => { __sd.plan.drive = 'cruise'; __sd.plan.depth = 'shallow'; __sd.plan.legs = []; __sd.plan.act = null; __sdTest.refresh(); });
    await p.click('#readyBtn');
    ok(await waitFor(p, () => __sdTest.R().busy(), null, 20000), `${kind}: the turn plays out`);
    ok(await gaugeBars(p) === 4, `${kind}: during the replay the gauge still reads 4 (it ticks on its beat)`);
    // (looked at in the same moment the beat is first seen: the toast and the float only stay a second or two)
    ok(await waitFor(p, () => { const seen = __sd.flowLog.some(f => f.kind === 'battery'); if (seen && !window.__beat) window.__beat = { toast: [...document.querySelectorAll('#toasts .toast')].some(t => /\+1⚡ from the dynamos/.test(t.textContent)), float: [...document.querySelectorAll('#stage .float')].some(f => f.textContent === '+1⚡') }; return seen; }, null, 120000), `${kind}: the battery beat plays`);
    const ft = await p.evaluate(() => __sd.flowLog.filter(f => f.kind === 'battery').map(f => f.t));
    ok(ft[0] === '+1⚡ from the dynamos at Cruise (battery 5 of 6)', `${kind}: it says "${ft[0]}"`);
    const beat = await p.evaluate(() => window.__beat); ok(beat && beat.toast && beat.float, `${kind}: a toast and a +1⚡ float on the board (${JSON.stringify(beat)})`);
    await p.screenshot({ path: SHOT(`${kind}-7-battery-beat`), type: 'jpeg', quality: 80 });
    await idle(p); await sleep(200);
    ok(await gaugeBars(p) === 5, `${kind}: the battery gauge ticked to 5`);
    if (!phone) ok(await p.evaluate(() => [...document.querySelectorAll('#sideLog .flow')].some(d => d.textContent === '+1⚡ from the dynamos at Cruise (battery 5 of 6)')), `${kind}: the log keeps it`);
    const aw = await p.evaluate(() => { const b = document.getElementById('away'); return !b.classList.contains('hidden') && b.textContent; });
    ok(!!aw && /while you planned/.test(aw), `${kind}: "while you planned" sums up the turn: ${aw && aw.slice(0, 110)}`);
    await p.screenshot({ path: SHOT(`${kind}-8-while-away`), type: 'jpeg', quality: 80 });
    const sm3 = await small(p, '#away button'); ok(!sm3.length, `${kind}: its ✕ is at least 44 px`);
    await p.click('#away button'); ok(await p.evaluate(() => document.getElementById('away').classList.contains('hidden')), `${kind}: ✕ closes it`);

    // ---- Skip ends the tour for good: a new game doesn't start it ----
    await p.evaluate(() => { localStorage.removeItem('arcade:save:silent-deep'); }); await p.goto(url); await sleep(300);
    await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^arcade:save/.test(k)) localStorage.removeItem(k); }); await p.reload();
    await p.click('#startBots'); await p.waitForSelector('.cards button'); await p.click('.cards button'); await idle(p); await sleep(1500);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('sd:tour') === '"done"'), `${kind}: after the tour is done or skipped, a new game doesn't start it again`);

    // ---- 6. the fleet ----
    await p.goto(url); await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^arcade:save/.test(k)) localStorage.removeItem(k); }); await p.reload();
    await p.click('#sidePick [data-s=alien]'); await p.click('#startBots');
    ok(await waitFor(p, () => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal', null, 20000), `${kind}: the fleet's own tour starts by itself`);
    const fsteps = [];
    for (let i = 0; i < 7; i++) {
      const c = await coach(p); fsteps.push(c.step + (c.hi ? '*' : '') + (c.covers ? '!' : ''));
      ok(c.vis && !!c.hi && !c.covers, `${kind}: fleet tour step ${i + 1} "${c.step}": its target (${c.hi}) glows and the card keeps off it`);
      if (c.step === 'try') {
        const s = await p.evaluate(() => { const v = __sd.view, s = v.ships.find(x => x.id === __sd.sel); return { x: s.x, y: s.y, reach: s.kind === 'spire' ? 8 : 20 }; });
        const pt = await pickPoint(p, { kind: 'sea', from: s, reach: s.reach }); ok(!!pt, `${kind}: open water near the selected ship`);
        if (pt) { if (phone) await p.touchscreen.tap(pt.x, pt.y); else await p.mouse.click(pt.x, pt.y); }
        const moved = await waitFor(p, () => document.getElementById('coach').dataset.step === 'weapons', null, 8000); ok(moved, `${kind}: moving a ship moves the fleet tour on`);
        if (!moved) await p.click('#coach [data-next]');
        ok(await p.evaluate(() => !!__sd.tour && !document.getElementById('coach').classList.contains('hidden')), `${kind}: the tap that moved the fleet tour on didn't also press a button on the moved card`);
        await p.screenshot({ path: SHOT(`${kind}-9-fleet-tour`), type: 'jpeg', quality: 80 });
        await sleep(800); continue;
      }
      await p.click('#coach [data-next]'); await sleep(150);
    }
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('sd:tourFleet') === '"done"'), `${kind}: the fleet tour runs through 7 steps (${fsteps.join(' ')})`);
    await stage(p, `st.ships[1].pingAt = st.turn + 2;`); await idle(p);
    await p.click('#dock [data-ship="1"]'); await sleep(150);
    await p.$eval('#dock [data-act="ping"]', e => e.scrollIntoView({ block: 'center' })); await sleep(150); await p.click('#dock [data-act="ping"]', { force: true }); await sleep(250);
    const fchk = await p.evaluate(() => [...document.querySelectorAll('#dock .chk span')].map(s => s.textContent));
    ok(fchk.some(t => /^✗ sonar recharging: ready on turn \d+ \(2 more turns\)$/.test(t)), `${kind}: a grey Ping says why: ${fchk.join(' | ')}`);
    await p.click('#cmpBtn'); await sleep(200);
    const fcmp = await p.evaluate(() => [...document.querySelectorAll('.sheet .cmp > div b')].map(b => b.textContent));
    ok(fcmp.join() === 'Salvo,Deep charge,Ping,Probe,Tow buoy', `${kind}: ⚖ Compare shows Vexa's choices side by side (${fcmp.join(', ')})`);
    await p.screenshot({ path: SHOT(`${kind}-10-fleet-compare`), type: 'jpeg', quality: 80 });
    await p.click('.sheet [data-close]'); await sleep(150);
    const fl0 = await p.evaluate(() => document.querySelector('[data-g="stores"]').textContent);
    ok(/^🛰 6 probes/.test(fl0), `${kind}: the stores read "${fl0}"`);
    await p.click('#dock [data-act="probe"]'); await sleep(150);
    await p.click('#readyBtn');
    ok(await waitFor(p, () => __sd.flowLog.some(f => f.kind === 'probes'), null, 120000), `${kind}: the probe beat plays`);
    const pf = await p.evaluate(() => __sd.flowLog.filter(f => f.kind === 'probes').map(f => f.t));
    ok(pf.includes('−1 probe: Vexa dropped one (5 probes left)'), `${kind}: it says "${pf.join('", "')}"`);
    await p.screenshot({ path: SHOT(`${kind}-11-fleet-probe-beat`), type: 'jpeg', quality: 80 });
    await idle(p);
    ok(await p.evaluate(() => /^🛰 5 probes/.test(document.querySelector('[data-g="stores"]').textContent)), `${kind}: the stores counter ticked to 5 probes`);
    const fline = await p.evaluate(() => document.getElementById('coachLine').textContent);
    ok(/^💡 .{20,}/.test(fline), `${kind}: the fleet's 💡 line: "${fline}"`);
    await p.screenshot({ path: SHOT(`${kind}-12-fleet-advice`), type: 'jpeg', quality: 80 });
    const sm4 = await small(p, '#coachLine button, #dock .opt, #dock .shipc, #readyBtn, .cmpBtn, #away button'); ok(!sm4.length, `${kind}: the fleet's buttons are at least 44 px${sm4.length ? ' ' + JSON.stringify(sm4.slice(0, 4)) : ''}`);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => {
  let srv = null, url = process.env.SD_UX_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  try { for (const k of which === 'both' ? ['desktop', 'phone'] : [which]) await run(k, url); }
  finally { if (srv) srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
