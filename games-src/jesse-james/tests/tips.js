// NODE_PATH=$(npm root -g) node tests/tips.js [desktop|portrait|landscape|all] [gang|posse|both]
// Andy, Dec 12, 2026: "The Chase for Jesse James needs to explain what all the tabs do (on hover is fine). I couldn't
// tell what the fresh horses or back trails do." Checks, as a first-time player on each side of the game setup offers
// (Gang v Gang, rival gangs: Andy, Dec 20):
//   1. every visible button and tab (title screen, top bar, camera rail, riders, dock, travel choices, menu, tour) and
//      every counter chip and log square carries an explanation (data-tip-t + data-tip), and every greyed one a reason
//      (data-why), including Back trail and Double ride with none left and a job the band is too small for;
//   2. Back trail and Double ride say what they do on the button itself (the subtitle), and the reason when greyed;
//   3. desktop: hovering Back trail shows the styled tip (not a bare title) with what it does; phones: press and hold
//      shows the same tip without toggling the button, a short tap still toggles it, and the ? sheet lists every button;
//   4. a choice of how to go says what it does on the choice itself, with a Why? (Gang v Gang has no pop-up trick notes);
//   5. a band whose only legal rides are back trails: the hint, the 💡 line and a lit Back trail button say so;
//   6. tap targets at least 40 px, tips inside the screen, no page errors.
// SHOTS=<dir> saves pictures there: tips-<size>-<side>-*.jpg. It serves the game folder itself (or uses JJ_URL), on the
// flat map; GL=1 runs it on the 3D board. The three sizes run side by side.
const { chromium } = require('playwright');
const path = require('path');
const which = process.argv[2] || 'all', sides = process.argv[3] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
const SIZES = {
  desktop: { viewport: { width: 1280, height: 800 } },
  portrait: { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  landscape: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
};
// my move (never true once the chase is over), with the board quiet and any newspaper or first-time card read and closed
const myTurn = (p, ms) => waitFor(p, () => { const J = window.__jj, g = J.S.game; if (!g) return false; document.querySelectorAll('#overlayRoot .overlay [data-close]').forEach(b => b.click()); return g.phase === 'play' && J.canAct() && !J.S.acting && !J.R.busy() && !document.querySelector('#overlayRoot .overlay'); }, null, ms || 60000);
// every visible control in the given roots, and what is missing
const audit = (p, roots) => p.evaluate(roots => {
  const vis = e => e.offsetWidth > 0 && e.offsetHeight > 0 && !e.closest('.hidden');
  const out = { n: 0, noTip: [], noWhy: [], small: [] };
  for (const sel of roots) for (const root of document.querySelectorAll(sel)) for (const e of root.querySelectorAll('button, [role=tab], .chip, .lc, #roundBox')) {
    if (!vis(e) || e.closest('.gs-cont') || e.closest('.gs-pause')) continue;
    out.n++; const name = (e.id ? '#' + e.id + ' ' : '') + (e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    if (!(e.dataset.tipT || '').trim() || (e.dataset.tip || '').trim().length < 8) out.noTip.push(name);
    const off = e.disabled || e.getAttribute('aria-disabled') === 'true' || e.classList.contains('off');
    if (off && !(e.dataset.why || '').trim()) out.noWhy.push(name);
    if (e.tagName === 'BUTTON' && !e.classList.contains('lnk')) { /* a place or lawman link inside a report's text is as tall as its line (30 px on touch) */ const r = e.getBoundingClientRect(); if (r.height < 39.5 || r.width < 39.5) out.small.push(`${name} ${Math.round(r.width)}x${Math.round(r.height)}`); }
  }
  return out;
}, roots);
const tipState = p => p.evaluate(() => { const t = document.getElementById('tipBox'), r = t.getBoundingClientRect(); return { vis: !t.classList.contains('hidden'), text: t.textContent, fs: parseFloat(getComputedStyle(t).fontSize), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 }; });
const center = async (p, sel) => { await p.$eval(sel, e => e.scrollIntoView({ block: 'center', inline: 'center' })); await sleep(150); return p.$eval(sel, e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); };
async function longPress(p, cdp, sel) { const [x, y] = await center(p, sel); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(750); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(250); }
async function tapAt(p, sel) { const [x, y] = await center(p, sel); await p.touchscreen.tap(x, y); await sleep(250); }
const report = (tag, what, a) => { ok(a.n > 0 && !a.noTip.length, `${tag}: ${what}: all ${a.n} controls explain themselves${a.noTip.length ? ' (missing: ' + a.noTip.join(' | ') + ')' : ''}`); ok(!a.noWhy.length, `${tag}: ${what}: every greyed control says why${a.noWhy.length ? ' (missing: ' + a.noWhy.join(' | ') + ')' : ''}`); ok(!a.small.length, `${tag}: ${what}: tap targets 40 px or more${a.small.length ? ' (' + a.small.join(', ') + ')' : ''}`); };

async function run(kind, side, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const tag = `${kind}-${side}`, touch = kind !== 'desktop', gang = side === 'gang'; let p;
  const shot = n => process.env.SHOTS && p.screenshot({ path: path.join(process.env.SHOTS, `tips-${tag}-${n}.jpg`), type: 'jpeg', quality: 82 });
  try {
    const ctx = await b.newContext(SIZES[kind]); p = await ctx.newPage(); p.setDefaultTimeout(60000);
    const cdp = await ctx.newCDPSession(p);
    p.on('pageerror', e => errs.push(`${tag} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::|supabase/i.test(m.text())) errs.push(`${tag} CONSOLE ${m.text()}`); });
    await p.addInitScript(() => { window.JJ_TEST_SPEED = 0.2; });
    await p.goto(url);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); });
    await p.reload();
    const tipOn = () => waitFor(p, () => !document.getElementById('tipBox').classList.contains('hidden'), null, 5000);
    const tipOff = () => waitFor(p, () => document.getElementById('tipBox').classList.contains('hidden'), null, 5000);

    // ---- the title screen, every tab ----
    if (gang) {
      for (const m of ['bots', 'pass', 'online']) { await p.$eval(`.tabs [data-mode=${m}]`, e => e.click()); await waitFor(p, m => !document.getElementById('sub-' + m).classList.contains('hidden'), m, 5000); report(tag, `title screen (${m})`, await audit(p, ['#title'])); }
      await p.$eval('.tabs [data-mode=bots]', e => e.click());
      if (!touch) { await p.hover('#lenPick [data-l=short]'); await tipOn(); const t = await tipState(p); ok(t.vis && /20 to 30 minutes/.test(t.text), `${tag}: hover a title option shows its tip: "${t.text.slice(0, 60)}…"`); await p.mouse.move(5, 5); await tipOff(); }
    } else { await p.$eval('#sidePick [data-s=l]', e => e.click()); report(tag, 'title screen (posse)', await audit(p, ['#title'])); }
    await p.$eval('#startBots', e => e.click());
    ok(await myTurn(p), `${tag}: my first move`);

    // ---- 1 and 2. every control on my turn explains itself ----
    report(tag, `my move (${side})`, await audit(p, ['#game']));
    if (gang) {
      const sub = await p.evaluate(() => [...document.querySelectorAll('#backBtn small, #freshBtn small')].map(e => e.textContent));
      ok(/secret trail/i.test(sub[0]) && /on foot \+ one other/i.test(sub[1]), `${tag}: the buttons say it themselves: "${sub.join('" / "')}"`);
      // none left: each greyed button says why (the riders' own counts, put back after)
      const why = await p.evaluate(() => { const J = window.__jj, sec = J.S.game.secret, who = J.gsel().who, keep = who.map(r => Object.assign({}, sec.tk[r])), re = () => { J.S.vCache = null; J.refresh(); };
        for (const r of who) sec.tk[r].b = 0; re(); const a = document.getElementById('backBtn'), r1 = { off: a.classList.contains('off'), why: a.dataset.why, sub: a.querySelector('small').textContent };
        who.forEach((r, i) => { sec.tk[r].b = keep[i].b; sec.tk[r].f = 0; }); re(); const f = document.getElementById('freshBtn'), r2 = { off: f.classList.contains('off'), why: f.dataset.why, sub: f.querySelector('small').textContent };
        who.forEach((r, i) => { sec.tk[r].f = keep[i].f; sec.tk[r].b = 0; }); re(); return { r1, r2, keep: keep.map(k => k.b) }; });
      ok(why.r1.off && /no back trails left/i.test(why.r1.why) && why.r1.sub === 'None left', `${tag}: greyed Back trail says why: "${why.r1.sub}" / "${why.r1.why}"`);
      ok(why.r2.off && /no double rides left/i.test(why.r2.why) && why.r2.sub === 'None left', `${tag}: greyed Double ride says why: "${why.r2.sub}" / "${why.r2.why}"`);
      report(tag, 'greyed Back trail', await audit(p, ['#game']));
      if (!touch) { await p.hover('#backBtn'); await tipOn(); await shot('3-disabled-reason'); const t = await tipState(p); ok(t.vis && /no back trails left/i.test(t.text), `${tag}: hover a greyed button: the tip says why`); await p.mouse.move(5, 400); await tipOff(); }
      else { await longPress(p, cdp, '#backBtn'); await shot('3-disabled-reason'); const t = await tipState(p); ok(t.vis && /no back trails left/i.test(t.text), `${tag}: hold a greyed button: the tip says why`); await tapAt(p, '#hint'); await tipOff(); }
      await p.evaluate(k => { const J = window.__jj, sec = J.S.game.secret; J.gsel().who.forEach((r, i) => { sec.tk[r].b = k[i]; }); J.S.vCache = null; J.refresh(); }, why.keep);
    }

    // ---- 3. hover on a computer, press and hold on a phone ----
    const tgt = gang ? '#backBtn' : '#riders [data-pi="1"]';
    if (!touch) {
      await p.hover(tgt); await tipOn();
      const t = await tipState(p);
      ok(t.vis && t.inside && t.fs >= 14, `${tag}: hover ${tgt}: a styled tip, on screen, ${t.fs}px`);
      if (gang) ok(/3 towns nearest/i.test(t.text) && /posse never sees/i.test(t.text), `${tag}: the tip says what it does and what the posse sees`);
      ok(await p.evaluate(s => !document.querySelector(s).getAttribute('title'), tgt), `${tag}: no slow bare title on it`);
      await shot('2-hover');
      await p.mouse.move(5, 300); ok(await tipOff(), `${tag}: moving away hides it`);
      if (gang) { await p.hover('#freshBtn'); await tipOn(); const f = await tipState(p); ok(/one ride on foot and one other/i.test(f.text) && /never two trains/i.test(f.text), `${tag}: hover Double ride: "${f.text.slice(0, 90)}…"`); await p.mouse.move(5, 300); await tipOff(); }
    } else {
      await longPress(p, cdp, tgt);
      const t = await tipState(p);
      ok(t.vis && t.inside && t.fs >= 14, `${tag}: press and hold ${tgt}: the tip shows, on screen, ${t.fs}px`);
      if (gang) ok(await p.evaluate(() => document.getElementById('backBtn').getAttribute('aria-pressed') === 'false'), `${tag}: holding didn't switch Back trail on`);
      await shot('2-hold');
      await tapAt(p, '#hint'); ok(!(await tipState(p)).vis, `${tag}: a tap closes it`);
      if (gang) { await tapAt(p, '#backBtn'); ok(await p.evaluate(() => document.getElementById('backBtn').getAttribute('aria-pressed') === 'true') && !(await tipState(p)).vis, `${tag}: a short tap still switches Back trail on`); await tapAt(p, '#backBtn'); }
      // the ? in the top bar
      await tapAt(p, '#helpBtn');
      const hs = await p.evaluate(() => { const s = document.querySelector('.helpSheet'); return s ? { text: s.textContent, rows: s.querySelectorAll('.hrow').length } : null; });
      ok(!!hs && hs.rows >= 10, `${tag}: ? lists every button on the screen (${hs ? hs.rows : 0} rows)`);
      if (gang) ok(hs && /Back trail/.test(hs.text) && /Double ride/.test(hs.text), `${tag}: the ? sheet explains Back trail and Double ride`);
      else ok(hs && /tickets/i.test(hs.text) && /travel log/i.test(hs.text), `${tag}: the ? sheet explains the tickets and the travel log`);
      await shot('4-help-sheet');
      await p.$eval('.helpSheet [data-close]', e => e.click()); await waitFor(p, () => !document.querySelector('.helpSheet'), null, 5000);
    }

    // ---- 4. the travel choices: tap a stop that several kinds of travel reach ----
    const multi = await p.evaluate(gang => { const J = window.__jj, g = J.S.game, JJ = J.JJ, JG = window.JJG; const legs = gang ? JG.groupLegs(J.full(), J.full().secret, J.gsel().who).filter(L => L.tk !== 'b') : JJ.lawLegs(g, g.turn); const by = {}; for (const L of legs) (by[L.to] = by[L.to] || new Set()).add(L.tk); for (const s in by) if (!gang && by[s].has('w')) by[s].delete('h'); const k = Object.keys(by).find(s => by[s].size >= 2 && !(gang && JG.jobAt(g, +s))); return k ? +k : null; }, gang);
    if (multi) {
      await p.evaluate(s => window.__jj.onTap({ stop: s }), multi);
      ok(await waitFor(p, () => !!window.__jj.S.choice && document.querySelectorAll('#panel .opt.two[data-tip]').length >= 2, null, 5000), `${tag}: tapping a stop two kinds of travel reach asks how to go`);
      report(tag, `travel choices to ${multi}`, await audit(p, ['#panel']));
      const t = await p.evaluate(() => { const c = document.querySelector('#panel .ct'); return { tips: [...c.parentElement.querySelectorAll('.opt.two:not(#choiceCancel)')].map(b => b.dataset.tip).join(' | '), head: c.textContent, why: !!c.querySelector('button'), effs: (c.parentElement.querySelector('.effs') || {}).textContent || '' }; });
      ok(gang ? /posse sees/i.test(t.tips) : /tickets|free/i.test(t.tips), `${tag}: each way to travel says its cost and what the posse sees: "${t.tips.slice(0, 110)}…"`);
      ok(t.why && t.effs.length > 8, `${tag}: the choice says what it does, with a Why?: "${t.head.slice(0, 50)}" / "${t.effs.slice(0, 80)}…"`);
      await p.evaluate(() => { window.__jj.S.choice = null; window.__jj.refresh(); });
    } else ok(true, `${tag}: (no stop with two kinds of travel this turn)`);

    // ---- the menu ----
    await p.$eval('#menuBtn', e => e.click()); await waitFor(p, () => !!document.querySelector('#overlayRoot [data-close]'), null, 5000);
    report(tag, 'menu', await audit(p, ['#overlayRoot']));
    await p.$eval('#overlayRoot [data-close]', e => e.click()); await waitFor(p, () => !document.querySelector('#overlayRoot .overlay'), null, 5000);

    if (gang) {
      // ---- a job the band is too small for: the greyed Rob button says why (one rider beside a job for a bigger crew) ----
      const job = await p.evaluate(() => { const J = window.__jj, g = J.S.game, JG = window.JJG, sec = g.secret, who = J.gsel().who;
        for (const s of J.JJ.MAP.stops) { for (const r of who) sec.pos[r] = s.id; const L = JG.groupLegs(g, sec, [who[0]]).filter(x => x.tk !== 'b'), hit = L.find(x => { const j = JG.jobAt(g, x.to); return j && j.crew >= 2 && JG.jobOpen(g, x.to); });
          if (hit) { J.S.gsel = { at: s.id, who: [who[0]] }; J.S.gplan = null; J.S.vCache = null; J.S.choice = { to: hit.to, modes: L.filter(x => x.to === hit.to), from: s.id }; J.refresh(); return hit.to; } }
        return null; });
      ok(!!job && await waitFor(p, () => !!document.getElementById('robOff'), null, 5000), `${tag}: one rider beside a job for a bigger crew: a greyed Rob button`);
      const r = await p.evaluate(() => { const b = document.getElementById('robOff'); return b && { why: b.dataset.why, sub: b.querySelector('small').textContent }; });
      ok(!!r && /needs a crew of/i.test(r.why) && /needs a crew of/i.test(r.sub), `${tag}: the greyed Rob button says why: "${r && r.sub}"`);
      report(tag, 'a job too big for the band', await audit(p, ['#panel']));

      // ---- Double ride never offers a first ride with no second ride after it (on foot, no tickets: every walk is one) ----
      const dd = await p.evaluate(() => { const J = window.__jj, g = J.S.game, JG = window.JJG, sec = g.secret, who = [0, 1, 2];
        for (const s of J.JJ.MAP.stops) { for (const r of who) { sec.pos[r] = s.id; sec.mt[r] = false; sec.tk[r] = { h: 0, s: 0, t: 0, b: 0, f: 1 }; }
          const L = JG.groupLegs(g, sec, who); if (L.length < 2 || !L.every(x => x.tk === 'w')) continue;
          if (L.some(x => JG.groupLegs(g, sec, who, x.to, who.map(() => ({ h: 0, s: 0, t: 0, b: 0, f: 0 })), null, who.map(() => false), 'w').length)) continue; // a landing: the riverboat is a second ride
          J.S.gsel = null; J.S.gplan = null; J.S.choice = null; J.S.vCache = null; J.refresh(); return { at: J.JJ.STOP[s.id].name, walks: L.length }; }
        return null; });
      ok(!!dd, `${tag}: a band on foot with no tickets, ${dd ? dd.walks : 0} walks from ${dd && dd.at}`);
      if (touch) await tapAt(p, '#freshBtn'); else await p.click('#freshBtn');
      ok(await waitFor(p, () => !!document.querySelector('#panel .note.dbl'), null, 5000), `${tag}: Double ride on`);
      const d1 = await p.evaluate(() => ({ lit: (window.__jj.uiNow().dests || []).length, rides: document.querySelectorAll('#panel .ropts button').length, hint: document.querySelector('#hint .now').textContent, note: document.querySelector('#panel .note.dbl').textContent }));
      ok(d1.lit === 0 && d1.rides === 0, `${tag}: Double ride lights no walk that ends with no second ride (${d1.lit} lit, ${d1.rides} listed)`);
      ok(/no double ride from/i.test(d1.hint) && /turn it off/i.test(d1.hint) && !/pick the first ride/.test(d1.hint), `${tag}: and the hint says why: "${d1.hint}"`);
      ok(/horse, then/.test(d1.note) && !/🚶 \+ horse/.test(d1.note), `${tag}: the Double ride note says a horse ride goes first: "${d1.note.slice(0, 110)}…"`);
      if (touch) await tapAt(p, '#freshBtn'); else await p.click('#freshBtn');
      ok(await waitFor(p, n => (window.__jj.uiNow().dests || []).length === n, dd ? dd.walks : -1, 5000), `${tag}: Double ride off: the walks are lit again`);

      // ---- 5. only back trails are legal (on foot, no tickets, a lawman on each stop next door) ----
      const bo = await p.evaluate(() => { const J = window.__jj, g = J.S.game, JG = window.JJG, sec = g.secret, who = [0, 1, 2];
        for (const s of J.JJ.MAP.stops) { for (const r of who) { sec.pos[r] = s.id; sec.mt[r] = false; sec.tk[r] = { h: 0, s: 0, t: 0, b: 2, f: 0 }; }
          const base = JG.groupLegs(g, sec, who), nb = [...new Set(base.filter(L => L.tk !== 'b').map(L => L.to))], bk = base.filter(L => L.tk === 'b').map(L => L.to);
          if (!nb.length || nb.length > g.pieces.length - 1 || !bk.some(t => !nb.includes(t))) continue;
          const keep = g.pieces.map(q => q.pos); nb.forEach((t, i) => { g.pieces[i + 1].pos = t; });
          const L2 = JG.groupLegs(g, sec, who); if (L2.length && L2.every(L => L.tk === 'b')) { J.S.gsel = null; J.S.gplan = null; J.S.choice = null; J.S.vCache = null; J.refresh(); return { at: s.id, back: L2.length }; }
          g.pieces.forEach((q, i) => { q.pos = keep[i]; }); }
        return null; });
      ok(!!bo, `${tag}: a band whose only legal rides are back trails (${bo ? bo.back : 0} of them)`);
      const inDock = () => { const a = document.getElementById('backBtn'), d = document.getElementById('dock'); if (!a || !d) return false; const r = a.getBoundingClientRect(), q = d.getBoundingClientRect(); return r.top >= q.top - 1 && r.bottom <= Math.min(q.bottom, innerHeight) + 1; };
      const seen = await waitFor(p, inDock, null, 5000);
      const s1 = await p.evaluate(() => ({ hint: document.querySelector('#hint .now').textContent, rides: document.querySelectorAll('#panel .ropts button').length, lit: (window.__jj.uiNow().dests || []).length, hi: document.getElementById('backBtn').classList.contains('needHi'), coach: document.getElementById('coachLine').textContent, cap: document.getElementById('capText').textContent }));
      ok(s1.rides === 0 && s1.lit === 0, `${tag}: nothing is lit and no ride is listed (${s1.lit} lit, ${s1.rides} listed)`);
      ok(!/lit stop|Best rides/i.test(s1.hint) && /Back trail/.test(s1.hint), `${tag}: the hint says what the player can do: "${s1.hint}"`);
      ok(s1.hi && seen, `${tag}: the Back trail button is lit${s1.hi ? '' : ' (it is not)'} and in view${seen ? '' : ' (it is not)'}`);
      ok(!/lit stop/i.test(s1.cap) && /Back trail/.test(s1.cap), `${tag}: the line under the map says the same: "${s1.cap}"`);
      ok(/Back trail/.test(s1.coach) && !/0 rides/.test(s1.coach), `${tag}: the 💡 line points at Back trail: "${s1.coach.slice(0, 110)}"`);
      await shot('5-only-back-trails');
      if (touch) await tapAt(p, '#backBtn'); else await p.click('#backBtn');
      ok(await waitFor(p, n => (window.__jj.uiNow().dests || []).length === n && document.querySelectorAll('#panel .ropts button:not(.more)').length > 0, bo ? bo.back : -1, 5000), `${tag}: a tap on Back trail lights its stops and lists its rides`);
      const s2 = await p.evaluate(() => ({ hint: document.querySelector('#hint .now').textContent, hi: document.getElementById('backBtn').classList.contains('needHi') }));
      ok(/lit stop/.test(s2.hint) && !s2.hi, `${tag}: then the hint is the usual one and the button's light is off: "${s2.hint}"`);
    }

    // ---- the tour's controls explain themselves too ----
    await p.evaluate(() => window.__jj.startTour()); await waitFor(p, () => !document.getElementById('coach').classList.contains('hidden'), null, 5000);
    report(tag, 'tour card', await audit(p, ['#coach']));
    await p.evaluate(() => window.__jj.endTour(false));
    ok(!errs.length, `${tag}: no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' || ') : ''}`);
  } finally { await b.close(); }
}

(async () => {
  const url = process.env.JJ_URL || require('./serve.js').url + (process.env.GL ? '' : '?flat=1');
  const kinds = which === 'all' ? ['desktop', 'portrait', 'landscape'] : [which], ss = sides === 'both' ? ['gang', 'posse'] : [sides];
  await Promise.all(kinds.map(async k => { for (const s of ss) await run(k, s, url).catch(e => { fails++; console.log(`FAIL ${k}-${s}: stopped: ${e.stack || e}`); }); }));
  console.log(fails ? `\n${fails} FAILED` : '\nall tips checks passed'); process.exit(fails ? 1 : 0);
})();
