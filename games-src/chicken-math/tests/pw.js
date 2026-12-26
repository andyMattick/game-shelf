// Shared helpers for the browser checks: open the game on a phone and a desktop, start a farm, wait for your turn.
const SIZES = [[390, 844, true, 'phone'], [1280, 800, false, 'desktop']];
async function launch() {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { return null; }
  return chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
}
async function page(br, w, h, mobile, errs) {
  const pg = await (await br.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile })).newPage();
  pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  return pg;
}
// a fresh farm, past the morning card, on your turn
async function newFarm(pg, url) {
  await pg.goto(url);
  await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); });
  await pg.reload(); await pg.waitForTimeout(150);
  await pg.click('[data-a="setup"]'); await pg.click('[data-a="begin"]'); await pg.waitForTimeout(150);
  await toMyTurn(pg);
}
async function toMyTurn(pg) {
  for (let i = 0; i < 300; i++) {
    const mine = await pg.evaluate(() => CM_UI.S && !CM_UI.S.st.over && CM.actor(CM_UI.S.st) === 0 && !CM_UI.U.queue.length && !CM_UI.U.animating);
    const big = await pg.$('#big:not([hidden]) [data-a="next"]');
    if (big) { await big.click().catch(() => {}); await pg.waitForTimeout(60); continue; }
    if (mine) return true;
    await pg.evaluate(() => CM_UI.skipAll()); await pg.waitForTimeout(60);
  }
  return false;
}
// tap on a phone, click on a desktop
// (a market section that is folded shut is opened first, as a player opens it with a tap on its heading)
// (since 2026-12-26 "Drive to market" asks first when eggs in the nest boxes would crack; a press on it answers
// "Drive now", as a player in a hurry would, so an older test still gets to the market)
async function press(pg, sel, mobile) { const el = await pg.$(sel); if (!el) return false; await unfold(pg, sel); await el.scrollIntoViewIfNeeded().catch(() => {}); if (mobile) await el.tap(); else await el.click(); await pg.waitForTimeout(120); if (/data-a="go"/.test(sel)) await driveNow(pg, mobile); return true; }
async function driveNow(pg, mobile) { const b = await pg.$('#sheet:not([hidden]) .goask [data-sure]'); if (!b) return false; if (mobile) await b.tap(); else await b.click(); await pg.waitForTimeout(120); return true; }
const unfold = (pg, sel) => pg.evaluate(s => { let e = document.querySelector(s); let n = 0; for (e = e && e.parentElement; e; e = e.parentElement) if (e.tagName === 'DETAILS' && e.classList.contains('fold') && !e.open) { e.open = true; n++; } return n; }, sel);
const text = (pg, sel) => pg.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }, sel);
// no sideways scroll, and the tap targets in this part of the screen are 40px or more
async function layout(pg, scope) {
  return pg.evaluate(sc => {
    const over = document.documentElement.scrollWidth > innerWidth + 1;
    const small = [...document.querySelectorAll(`${sc} button, ${sc} [role=button]:not(g), ${sc} summary, ${sc} label`)].filter(e => e.offsetParent && e.getBoundingClientRect().height < 40 && !e.closest('svg')).map(e => (e.textContent || '').trim().slice(0, 24));
    return { over, small };
  }, scope);
}
// At market, since 2026-12-25, everything but eggs and feed is folded shut under a heading. A player taps the heading;
// this opens every folded section the same way (a click on its heading), so an older test finds what it looks for.
const unfoldAll = async pg => { for (let i = 0; i < 12; i++) { const n = await pg.evaluate(() => { const d = document.querySelector('#main details.fold:not([open]) > summary'); if (!d) return 0; d.click(); return 1; }); if (!n) break; await pg.waitForTimeout(60); } };
module.exports = { SIZES, launch, page, newFarm, toMyTurn, press, driveNow, text, layout, unfold, unfoldAll };
// ---- what a person really sees: a browser driver scrolls hidden buttons into view by itself, which a person can't do
// is this element on the screen, not under a bar and not cut off, and big enough to tap?
const seen = (pg, sel) => pg.evaluate(s => {
  const e = typeof s === 'string' ? document.querySelector(s) : s; if (!e) return { there: false, on: false };
  const r = e.getBoundingClientRect(), hit = (x, y) => { const q = document.elementFromPoint(x, y); return !!q && (e === q || e.contains(q)); };
  return { there: true, on: r.width > 0 && r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1 && hit(r.left + r.width / 2, r.top + 4) && hit(r.left + r.width / 2, r.bottom - 4), h: Math.round(r.height), y: Math.round(r.top), b: Math.round(r.bottom), text: (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim() };
}, sel);
// tap it only where it can be seen, scrolling as a thumb does: { ok, swipes }
async function thumb(pg, sel) {
  let swipes = 0, v = await seen(pg, sel);
  while (v.there && !v.on && swipes < 25) {
    await pg.evaluate(s => { const e = document.querySelector(s); let p = e.parentElement; while (p && !(p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement; if (!p) return; const r = e.getBoundingClientRect(), q = p.getBoundingClientRect(); if (r.top >= q.top && r.bottom <= q.bottom) { p.scrollTop -= 60; return; }   /* under a bar that stays at the top */ p.scrollTop += (r.top < q.top ? -1 : 1) * Math.min(p.clientHeight * 0.7, Math.max(20, r.top < q.top ? q.top - r.top + 10 : r.bottom - q.bottom + 10)); }, sel);
    swipes++; v = await seen(pg, sel);
  }
  if (!v.on) return { ok: false, swipes, v };
  const b = await (await pg.$(sel)).boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await pg.waitForTimeout(150);
  return { ok: true, swipes, v };
}
// change my farm by hand, then draw it: fn(st, F, CM, arg) runs in the page
const stage = (pg, fn, arg) => pg.evaluate(([f, a]) => { const st = CM_UI.S.st; (0, eval)('(' + f + ')')(st, st.farms[0], CM, a); CM_UI.render(); }, [fn.toString(), arg]);
// a hen with n young of her own in her coop
const FAMILY = (st, F, CM, o) => {
  const h = F.birds.find(b => b.s === 'h' && !b.br); h.a = 4; h.nm = 'Clover'; F.cash = o.cash == null ? 80 : o.cash;
  for (let i = 0; i < o.n; i++) { st.nid++; F.birds.push(Object.assign({ id: st.nid, nm: ['Pip', 'Dot', 'Bean', 'Fern', 'Moss', 'Jory'][i], b: 'red', s: 'c', a: 0, h: h.h, m: h.id, c: 2, q: [], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: { m: h.nm }, log: [[st.t, 'hatched']], eg: 0, rb: [], pt: -9 }, o.grown ? { s: 'h', a: 1, m: undefined, fm: h.id } : {})); }
};
Object.assign(module.exports, { seen, thumb, stage, FAMILY });
