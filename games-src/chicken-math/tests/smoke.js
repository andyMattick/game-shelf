// Browser playtest: plays real seasons by tapping the screen like a person (tap a bird and spend time with her,
// tap an empty square and build, drive to market, sell eggs, buy feed, drive home, end the season and pay the
// bills), on a phone (390x844) and a desktop (1280x800), with screenshots and page errors.
// node tests/smoke.js [seasons=5] [shots dir] [url]   (needs Playwright and a static server; see README)
const { chromium } = require('playwright');
const SEASONS = +process.argv[2] || 5;
const OUT = process.argv[3] || '/tmp/cm-shots';
const URL = process.argv[4] || 'http://localhost:8812/games-src/chicken-math/index.html';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  let ok = true;
  for (const [w, h, tag, mobile] of [[390, 844, 'phone', true], [1280, 800, 'desk', false]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile });
    const pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(tag + ': ' + e.message));
    pg.on('console', m => { if (m.type() === 'error' && !/supabase|ERR_|Failed to load/.test(m.text())) errs.push(tag + ' console: ' + m.text()); });
    pg.on('dialog', d => d.accept());
    await pg.goto(URL); await pg.waitForTimeout(300);
    await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); });
    await pg.reload(); await pg.waitForTimeout(300);
    const tap = async sel => { try { const el = await pg.$(sel); if (!el) return false; if (await el.isDisabled()) return false; await el.scrollIntoViewIfNeeded({ timeout: 1500 }); if (mobile) await el.tap({ timeout: 1500 }); else await el.click({ timeout: 1500 }); await pg.waitForTimeout(120); return true; } catch (e) { return false; } };
    const shot = async name => pg.screenshot({ path: `${OUT}/${tag}-${name}.png` });
    await shot('01-title');
    await tap('[data-a="setup"]'); await tap('[data-a="opt"][data-k="years"][data-v="2"]'); await tap('[data-a="begin"]');
    await pg.waitForTimeout(300); await shot('02-dawn');
    let seasons = 0, guard = 0, ended = false, sawNight = false;
    while (seasons < SEASONS && guard++ < 800) {
      if (await pg.$('#title .end')) { await shot('14-end'); ended = true; break; }
      if (await pg.$('#big:not([hidden])')) { await tap('#big [data-a="next"]'); continue; }
      if (await pg.$('#coach:not([hidden])')) { await tap('[data-a="tourEnd"]'); continue; }
      const mine = await pg.evaluate(() => CM_UI.S && !CM_UI.S.st.over && CM.actor(CM_UI.S.st) === 0 && !CM_UI.U.queue.length && !CM_UI.U.animating);
      if (!mine) {
        if (!sawNight && await pg.evaluate(() => CM_UI.U.night)) { sawNight = true; await shot('10-night'); }
        if (guard % 9 === 0) await tap('#news [data-a="skip"]');
        await pg.waitForTimeout(200); continue;
      }
      if (await pg.$('#sheet:not([hidden])')) { await tap('#sheet [data-a="keep"]'); await tap('#sheet [data-a="close"]'); }
      // the lot: meet a bird and spend time with her
      await tap('[data-a="tab"][data-tab="lot"]');
      if (seasons === 0) await shot('03-lot');
      const birds = await pg.$$('#main svg [data-a="bird"]');
      for (let i = 0; i < Math.min(3, birds.length); i++) {
        const ids = await pg.$$eval('#main svg [data-a="bird"]', els => els.map(e => e.dataset.id));
        if (await tap(`#main svg [data-a="bird"][data-id="${ids[i * 2] || ids[i]}"]`)) {
          if (seasons === 0 && i === 0) await shot('04-bird');
          await tap('#sheet [data-a="pet"]'); await tap('#sheet [data-a="close"]');
        }
      }
      // build: net the runs, and a fence on the field edge
      for (const k of await pg.$$eval('#main svg [data-a="tile"]', els => els.map(e => e.dataset.k))) {
        const isRun = await pg.evaluate(k => { const T = CM_UI.S.st.farms[0].lot[k]; return T && T.k === 'run' && !T.net; }, k);
        if (isRun) { await tap(`#main svg [data-a="tile"][data-k="${k}"]`); if (seasons === 0) await shot('05-tile'); await tap('#sheet [data-a="up"]'); await tap('#sheet [data-a="close"]'); break; }
      }
      if (seasons === 1) { await tap('#main svg [data-a="tile"][data-k="5,2"]'); await shot('06-build'); await tap('#sheet [data-a="build"][data-k="fence"]'); await tap('#sheet [data-a="close"]'); }
      // market: sell eggs, buy feed, drive home
      await tap('[data-a="tab"][data-tab="market"]');
      if (await tap('#main [data-a="go"]')) {
        await tap('#sheet .goask [data-sure]');   // since 2026-12-26 it asks first when eggs in the nests would crack: "Drive now"
        if (seasons === 0) await shot('07-market');
        await tap('#main [data-a="sellEggs"]');
        const need = await pg.evaluate(() => { const s = CM_UI.S.st, F = s.farms[0]; return Math.max(0, Math.min(CM.feedNeed(F, s.t) - F.feed, CM.storeCap(F) - F.feed)); });
        for (let i = 1; i < need; i++) await tap('#main [data-a="q"][data-key="bags"][data-d="1"]');
        if (need) await tap('#main [data-a="buyFeed"]');
        await tap('[data-a="driveHome"]');
      }
      if (seasons === 1) { await tap('[data-a="tab"][data-tab="flock"]'); await shot('08-flock'); await tap('[data-a="tab"][data-tab="fair"]'); await shot('09-fair'); await tap('[data-a="tab"][data-tab="rivals"]'); await shot('11-rivals'); }
      // end the season: the bills sheet
      if (await tap('[data-a="end"]')) { if (seasons === 0) await shot('12-bills'); await tap('#sheet [data-a="payEnd"]'); }
      seasons++;
      await pg.waitForTimeout(200);
    }
    const st = await pg.evaluate(() => CM_UI.S ? { t: CM_UI.S.st.t, cash: CM_UI.S.st.farms[0].cash, birds: CM.totalBirds(CM_UI.S.st.farms[0]) } : null);
    const over = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 || document.getElementById('main').scrollWidth > document.getElementById('main').clientWidth + 1);
    const small = await pg.evaluate(() => [...document.querySelectorAll('#app button, #app [role=button]:not(g)')].filter(e => e.offsetParent && (e.getBoundingClientRect().height < 32)).map(e => e.textContent.trim().slice(0, 20)).slice(0, 8));
    await shot('13-after');
    if (SEASONS >= 8 && !ended) { for (let i = 0; i < 400 && !(await pg.$('#title .end')); i++) { await tap('#big [data-a="next"]'); await tap('#news [data-a="skip"]'); await pg.waitForTimeout(100); } ended = !!(await pg.$('#title .end')); if (ended) await shot('14-end'); }
    console.log(tag, 'seasons played', seasons, 'reached the end screen', ended, 'state', JSON.stringify(st), 'h-overflow', over, 'small targets', JSON.stringify(small), 'saw the night on the lot', sawNight);
    if (seasons < SEASONS || over) ok = false;
    await ctx.close();
  }
  await b.close();
  console.log('page errors:', errs.length, errs.slice(0, 6));
  process.exit(ok && !errs.length ? 0 : 1);
})();
