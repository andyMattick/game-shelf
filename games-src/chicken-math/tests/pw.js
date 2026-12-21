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
async function press(pg, sel, mobile) { const el = await pg.$(sel); if (!el) return false; await el.scrollIntoViewIfNeeded().catch(() => {}); if (mobile) await el.tap(); else await el.click(); await pg.waitForTimeout(120); return true; }
const text = (pg, sel) => pg.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }, sel);
// no sideways scroll, and the tap targets in this part of the screen are 40px or more
async function layout(pg, scope) {
  return pg.evaluate(sc => {
    const over = document.documentElement.scrollWidth > innerWidth + 1;
    const small = [...document.querySelectorAll(`${sc} button, ${sc} [role=button]:not(g), ${sc} summary, ${sc} label`)].filter(e => e.offsetParent && e.getBoundingClientRect().height < 40 && !e.closest('svg')).map(e => (e.textContent || '').trim().slice(0, 24));
    return { over, small };
  }, scope);
}
module.exports = { SIZES, launch, page, newFarm, toMyTurn, press, text, layout };
