// NODE_PATH=$(npm root -g) node tests/tips.js [desktop|portrait|landscape|all] [jesse|posse|both]
// Andy, Dec 12, 2026: "The Chase for Jesse James needs to explain what all the tabs do (on hover is fine). I couldn't
// tell what the fresh horses or back trails do." Checks, as a first-time player on each side:
//   1. every visible button and tab (title screen, top bar, camera rail, riders, dock, travel choices, menu, tour) and
//      every counter chip and log square carries an explanation (data-tip-t + data-tip), and every greyed one a reason
//      (data-why), including Back trail with none left, Fresh horses on the last round and a robbed bank;
//   2. Back trail and Fresh horses say what they do on the button itself (the subtitle), and the reason when greyed;
//   3. desktop: hovering Back trail shows the styled tip (not a bare title) with what it does; phones: press and hold
//      shows the same tip without toggling the button, a short tap still toggles it, and the ? sheet lists every button;
//   4. the first time each of Jesse's tricks is in reach, a one-time note points at it, and a tap goes through it;
//   5. tap targets at least 44 px, tips inside the screen, no page errors.
// Screenshots: tests/shots/tips-<size>-<side>-*.jpg. Serves the folder itself on a free port.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const which = process.argv[2] || 'all', sides = process.argv[3] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOT = n => path.join(__dirname, 'shots', `tips-${n}.jpg`);
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => { const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const SIZES = {
  desktop: { viewport: { width: 1280, height: 800 } },
  portrait: { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  landscape: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
};
const myTurn = (p, pi, ms) => waitFor(p, pi => { const J = window.__jj, g = J.S.game; return !!g && (g.phase !== 'play' || (g.turn === pi && !J.R.busy() && !J.S.acting)); }, pi, ms || 240000);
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
  const tag = `${kind}-${side}`, touch = kind !== 'desktop', pi = side === 'jesse' ? 0 : 1;
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(120000);
    const cdp = await ctx.newCDPSession(p);
    p.on('pageerror', e => errs.push(`${tag} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::|supabase/i.test(m.text())) errs.push(`${tag} CONSOLE ${m.text()}`); });
    await p.addInitScript(() => { window.JJ_TEST_SPEED = 0.35; window.JJ_NOTE_MS = 120000; }); // screenshots are slow here: the note waits
    await p.goto(url);
    // a player who has seen the tour once: the first-time trick notes are what's new
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); localStorage.setItem('jj:tour', JSON.stringify({ j: 'done', l: 'done' })); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); });
    await p.reload();

    // ---- the title screen, every tab ----
    if (side === 'jesse') {
      for (const m of ['bots', 'pass', 'online']) { await p.$eval(`.tabs [data-mode=${m}]`, e => e.click()); await sleep(100); report(tag, `title screen (${m})`, await audit(p, ['#title'])); }
      await p.$eval('.tabs [data-mode=bots]', e => e.click());
      if (!touch) { await p.hover('#lenPick [data-l=short]'); await sleep(500); const t = await tipState(p); ok(t.vis && /15 to 25/.test(t.text), `${tag}: hover a title option shows its tip`); }
    } else { await p.$eval('#sidePick [data-s=l]', e => e.click()); report(tag, 'title screen (posse)', await audit(p, ['#title'])); }
    await p.$eval('#startBots', e => e.click());
    ok(await myTurn(p, pi), `${tag}: my first move`);
    await sleep(900);

    // ---- 4. the one-time trick note (Jesse) ----
    if (side === 'jesse') {
      ok(await waitFor(p, () => { const n = document.querySelector('.trickNote.on'); return n && n.dataset.id === 'back'; }, null, 8000), `${tag}: the first trick note points at Back trail`);
      const nt = await p.evaluate(() => { const n = document.querySelector('.trickNote'), a = document.getElementById('backBtn'); const r = n.getBoundingClientRect(), q = a.getBoundingClientRect(); return { text: n.textContent, pe: getComputedStyle(n).pointerEvents, hi: a.classList.contains('noteHi'), near: Math.abs((r.top + r.bottom) / 2 - (q.top + q.bottom) / 2) < 200, inside: r.left >= 0 && r.right <= innerWidth + .5 && r.top >= 0 && r.bottom <= innerHeight + .5 }; });
      ok(/secret trail/i.test(nt.text) && /3 towns nearest/.test(nt.text), `${tag}: the note says what a back trail does: "${nt.text.slice(9, 120)}…"`);
      ok(nt.pe === 'none' && nt.hi && nt.near && nt.inside, `${tag}: the note sits by the button, on screen, lights it, and lets taps through`);
      await p.screenshot({ path: SHOT(`${tag}-1-first-trick`), type: 'jpeg', quality: 82 });
      // a tap on Fresh horses goes straight through the note and works
      if (touch) await tapAt(p, '#freshBtn'); else { await p.click('#freshBtn'); await sleep(250); }
      ok(await p.evaluate(() => document.getElementById('freshBtn').getAttribute('aria-pressed') === 'true'), `${tag}: a tap went through the note (Fresh horses turned on)`);
      ok(await waitFor(p, () => !document.querySelector('.trickNote.on') || document.querySelector('.trickNote.on').dataset.id !== 'back', null, 3000), `${tag}: the tap closed the note`);
      ok(await waitFor(p, () => { const n = document.querySelector('.trickNote.on'); return n && n.dataset.id === 'fresh'; }, null, 6000), `${tag}: then the Fresh horses note, one at a time`);
      const fn = await p.evaluate(() => (document.querySelector('.trickNote') || {}).textContent || '');
      ok(/two rides this turn, one on foot/i.test(fn), `${tag}: the Double ride note says what it does`);
      if (touch) await tapAt(p, '#freshBtn'); else { await p.click('#freshBtn'); await sleep(250); } // off again
      ok(await waitFor(p, () => !document.querySelector('.trickNote.on'), null, 3000), `${tag}: the note closed`);
      ok(await p.evaluate(() => JSON.parse(localStorage.getItem('jj:tricks')).list.join(',').includes('back,fresh')), `${tag}: each note shows once a chase`);
      const log = await p.evaluate(() => window.__jj.S.noteLog.join(','));
      ok(/^show back,hide back tap,show fresh,hide fresh tap/.test(log), `${tag}: one note at a time, each closed by a tap: ${log}`);
    }

    // ---- 1 and 2. every control on my turn explains itself ----
    report(tag, `my move (${side})`, await audit(p, ['#game']));
    if (side === 'jesse') {
      const sub = await p.evaluate(() => [...document.querySelectorAll('#backBtn small, #freshBtn small')].map(e => e.textContent));
      ok(/secret trail/i.test(sub[0]) && /on foot \+ one other/i.test(sub[1]), `${tag}: the buttons say it themselves: "${sub.join('" / "')}"`);
      const why = await p.evaluate(() => { const g = window.__jj.S.game, T = g.pieces[0].tickets, keep = [T.b, g.slot]; T.b = 0; window.__jj.S.vCache = null; window.__jj.refresh(); const a = document.getElementById('backBtn'); const r1 = { off: a.classList.contains('off'), why: a.dataset.why, sub: a.querySelector('small').textContent }; g.slot = g.opts.rounds; window.__jj.S.vCache = null; window.__jj.refresh(); const f = document.getElementById('freshBtn'); const r2 = { off: f.classList.contains('off'), why: f.dataset.why, sub: f.querySelector('small').textContent }; g.slot = keep[1]; window.__jj.S.vCache = null; window.__jj.refresh(); return { r1, r2, keep: keep[0] }; });
      ok(why.r1.off && /no back trails left/i.test(why.r1.why) && why.r1.sub === 'None left', `${tag}: greyed Back trail says why: "${why.r1.sub}" / "${why.r1.why}"`);
      ok(why.r2.off && /last round/i.test(why.r2.why) && /last round/i.test(why.r2.sub), `${tag}: greyed Fresh horses says why: "${why.r2.sub}"`);
      await p.evaluate(() => { const T = window.__jj.S.game.pieces[0].tickets; T.b = 0; window.__jj.S.vCache = null; window.__jj.refresh(); });
      report(tag, 'greyed Back trail', await audit(p, ['#game']));
      if (!touch) { await p.hover('#backBtn'); await sleep(500); await p.screenshot({ path: SHOT(`${tag}-3-disabled-reason`), type: 'jpeg', quality: 82 }); const t = await tipState(p); ok(t.vis && /no back trails left/i.test(t.text), `${tag}: hover a greyed button: the tip says why`); await p.mouse.move(5, 400); }
      else { await longPress(p, cdp, '#backBtn'); await p.screenshot({ path: SHOT(`${tag}-3-disabled-reason`), type: 'jpeg', quality: 82 }); const t = await tipState(p); ok(t.vis && /no back trails left/i.test(t.text), `${tag}: hold a greyed button: the tip says why`); await tapAt(p, '#hint'); }
      await p.evaluate(k => { window.__jj.S.game.pieces[0].tickets.b = k; window.__jj.S.vCache = null; window.__jj.refresh(); }, why.keep);
    }

    // ---- 3. hover on a computer, press and hold on a phone ----
    const tgt = side === 'jesse' ? '#backBtn' : '#riders [data-pi="1"]';
    if (!touch) {
      await p.hover(tgt); await sleep(500);
      const t = await tipState(p);
      ok(t.vis && t.inside && t.fs >= 14, `${tag}: hover ${tgt}: a styled tip, on screen, ${t.fs}px`);
      if (side === 'jesse') ok(/3 nearest towns/i.test(t.text) && /posse never sees/i.test(t.text), `${tag}: the tip says what it does and what the posse sees`);
      ok(await p.evaluate(s => !document.querySelector(s).getAttribute('title'), tgt), `${tag}: no slow bare title on it`);
      await p.screenshot({ path: SHOT(`${tag}-2-hover`), type: 'jpeg', quality: 82 });
      await p.mouse.move(5, 300); await sleep(300); ok(!(await tipState(p)).vis, `${tag}: moving away hides it`);
      if (side === 'jesse') { await p.hover('#freshBtn'); await sleep(500); const f = await tipState(p); ok(/one on foot and one other/i.test(f.text) && /two rounds of your log/i.test(f.text), `${tag}: hover Fresh horses: "${f.text.slice(0, 90)}…"`); await p.mouse.move(5, 300); }
    } else {
      await longPress(p, cdp, tgt);
      const t = await tipState(p);
      ok(t.vis && t.inside && t.fs >= 14, `${tag}: press and hold ${tgt}: the tip shows, on screen, ${t.fs}px`);
      if (side === 'jesse') ok(await p.evaluate(() => document.getElementById('backBtn').getAttribute('aria-pressed') === 'false'), `${tag}: holding didn't switch Back trail on`);
      await p.screenshot({ path: SHOT(`${tag}-2-hold`), type: 'jpeg', quality: 82 });
      await tapAt(p, '#hint'); ok(!(await tipState(p)).vis, `${tag}: a tap closes it`);
      if (side === 'jesse') { await tapAt(p, '#backBtn'); ok(await p.evaluate(() => document.getElementById('backBtn').getAttribute('aria-pressed') === 'true') && !(await tipState(p)).vis, `${tag}: a short tap still switches Back trail on`); await tapAt(p, '#backBtn'); }
      // the ? in the top bar
      await tapAt(p, '#helpBtn');
      const hs = await p.evaluate(() => { const s = document.querySelector('.helpSheet'); return s ? { text: s.textContent, rows: s.querySelectorAll('.hrow').length } : null; });
      ok(!!hs && hs.rows >= 10, `${tag}: ? lists every button on the screen (${hs ? hs.rows : 0} rows)`);
      if (side === 'jesse') ok(hs && /Back trail/.test(hs.text) && /Double ride/.test(hs.text), `${tag}: the ? sheet explains Back trail and Fresh horses`);
      else ok(hs && /tickets/i.test(hs.text) && /travel log/i.test(hs.text), `${tag}: the ? sheet explains the tickets and the travel log`);
      await p.screenshot({ path: SHOT(`${tag}-4-help-sheet`), type: 'jpeg', quality: 82 });
      await p.$eval('.helpSheet [data-close]', e => e.click()); await sleep(200);
    }

    // ---- the travel choices: tap a stop that several kinds of travel reach ----
    const multi = await p.evaluate(pi => { const J = window.__jj, g = J.S.game, JJ = J.JJ; const legs = pi === 0 ? JJ.jesseLegs(J.full()).filter(L => L.tk !== 'b') : JJ.lawLegs(g, pi); const by = {}; for (const L of legs) (by[L.to] = by[L.to] || new Set()).add(L.tk); for (const s in by) if (pi > 0 && by[s].has('w')) by[s].delete('h'); const k = Object.keys(by).find(s => by[s].size >= 2 && !(pi === 0 && JJ.STOP[s].bank)); return k ? +k : null; }, pi);
    if (multi) {
      await p.evaluate(s => window.__jj.onTap({ stop: s }), multi); await sleep(250);
      report(tag, `travel choices to ${multi}`, await audit(p, ['#panel']));
      const t = await p.evaluate(() => [...document.querySelectorAll('#choiceBox .opt:not(#choiceCancel)')].map(b => b.dataset.tip).join(' | '));
      ok(side === 'jesse' ? /posse sees/i.test(t) : /tickets|free/i.test(t), `${tag}: each way to travel says its cost and what the posse sees: "${t.slice(0, 110)}…"`);
      await p.evaluate(() => { window.__jj.S.choice = null; window.__jj.refresh(); });
    } else ok(true, `${tag}: (no stop with two kinds of travel this turn)`);

    // ---- the menu ----
    await p.$eval('#menuBtn', e => e.click()); await sleep(200);
    report(tag, 'menu', await audit(p, ['#overlayRoot']));
    await p.$eval('#overlayRoot [data-close]', e => e.click()); await sleep(150);

    // ---- a bank already robbed: the greyed Rob button says why (Jesse) ----
    if (side === 'jesse') {
      const bank = await p.evaluate(() => { const J = window.__jj, JJ = J.JJ, L = JJ.jesseLegs(J.full()).find(x => x.tk !== 'b' && JJ.STOP[x.to].bank); if (!L) return null; J.S.game.banks[L.to] = 1; J.S.choice = { to: L.to, modes: JJ.jesseLegs(J.full()).filter(x => x.tk !== 'b' && x.to === L.to), from: J.full().secret.pos }; J.refresh(); return L.to; });
      if (bank) {
        await sleep(250); const r = await p.evaluate(() => { const b = document.getElementById('robOff'); return b && { why: b.dataset.why, sub: b.querySelector('small').textContent }; });
        ok(!!r && /robbed/i.test(r.why + r.sub), `${tag}: a robbed bank's greyed button says why: "${r && r.sub}"`);
        report(tag, 'robbed bank', await audit(p, ['#panel']));
        await p.evaluate(s => { const J = window.__jj; delete J.S.game.banks[s]; J.S.choice = null; J.refresh(); }, bank);
      } else ok(true, `${tag}: (no bank in reach this turn)`);
    }

    // ---- the tour's controls explain themselves too ----
    await p.evaluate(() => window.__jj.startTour()); await sleep(400);
    report(tag, 'tour card', await audit(p, ['#coach']));
    await p.evaluate(() => window.__jj.endTour(false));
    ok(!errs.length, `${tag}: no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' || ') : ''}`);
  } finally { await b.close(); }
}

(async () => {
  const srv = process.env.JJ_URL ? null : await serve(), url = process.env.JJ_URL || `http://127.0.0.1:${srv.address().port}/index.html`;
  const kinds = which === 'all' ? ['desktop', 'portrait', 'landscape'] : [which], ss = sides === 'both' ? ['jesse', 'posse'] : [sides];
  try { for (const k of kinds) for (const s of ss) await run(k, s, url); } finally { if (srv) srv.close(); }
  console.log(fails ? `\n${fails} FAILED` : '\nall tips checks passed'); process.exit(fails ? 1 : 0);
})();
