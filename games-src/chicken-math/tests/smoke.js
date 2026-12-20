// Browser playtest: plays real seasons by tapping the screen like a person (buy chicks, improve, fill orders, sell,
// end the season), on a phone (390x844) and a desktop (1280x800), screenshots, and page errors.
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
    pg.on('console', m => { if (m.type() === 'error') errs.push(tag + ' console: ' + m.text()); });
    await pg.goto(URL); await pg.waitForTimeout(300);
    await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); });
    await pg.reload(); await pg.waitForTimeout(300);
    const tap = async sel => { try { const el = await pg.$(sel); if (!el) return false; if (await el.isDisabled()) return false; await el.scrollIntoViewIfNeeded({ timeout: 1500 }); if (mobile) await el.tap({ timeout: 1500 }); else await el.click({ timeout: 1500 }); await pg.waitForTimeout(120); return true; } catch (e) { return false; } };
    const shot = async name => pg.screenshot({ path: `${OUT}/${tag}-${name}.png` });
    await shot('01-title');
    await tap('[data-a="setup"]'); await tap('[data-a="opt"][data-k="years"][data-v="2"]'); await tap('[data-a="begin"]');
    await pg.waitForTimeout(300); await shot('02-dawn');
    let sawPred = false, seasons = 0, guard = 0, ended = false;
    while (seasons < SEASONS && guard++ < 600) {
      // let the news and rival turns play (tap Next on big cards to move along, sometimes Skip)
      if (await pg.$('#big:not([hidden])')) {
        const isPred = await pg.$('#big .pred');
        if (isPred && !sawPred) { sawPred = true; await shot('05-predator'); }
        await tap('#big [data-a="next"]'); continue;
      }
      if (!(await pg.$('.endbtn'))) {
        if (await pg.$('#title .end')) { await shot('14-end'); ended = true; break; }
        if (guard % 7 === 0) await tap('#news [data-a="skip"]');
        await pg.waitForTimeout(250); continue;
      }
      if (await pg.$('#coach:not([hidden])')) { await tap('[data-a="tourNext"]'); await tap('[data-a="tourNext"]'); await tap('[data-a="tourEnd"]'); }
      const S = await pg.evaluate(() => { const s = CM_UI.S.st; return { t: s.t, cash: s.farms[0].cash }; });
      // Farm: improve the first coop (clean and a heater), give spare birds a home or process them
      await tap('[data-a="tab"][data-tab="farm"]');
      if (seasons === 0) await shot('03-farm');
      if (await tap('[data-a="improve"]')) {
        if (seasons === 0) await shot('04-improve');
        await tap('[data-a="imp"][data-k="clean"]'); await tap('[data-a="imp"][data-k="heater"]'); await tap('[data-a="imp"][data-k="fence"][data-lv="1"]');
        await tap('#sheet [data-a="close"]');
      }
      while (await tap('#main [data-a="spare"][data-how="process"]')) { /* process spares */ }
      if (await tap('#main [data-a="grad"]')) { await tap('#sheet .opt:not([disabled])'); }
      // Market: build chick training in the first spring, then buy pullets into it
      await tap('[data-a="tab"][data-tab="market"]');
      if (seasons === 0) await shot('06-market');
      if (S.t === 0) { await tap('[data-a="tab"][data-tab="farm"]'); await tap('[data-a="build"][data-k="trainer"]'); await tap('[data-a="tab"][data-tab="market"]'); }
      if (await tap('[data-a="buyChicks"][data-src="pullet"]')) { if (seasons === 0) await shot('07-chickdest'); await tap('#sheet .opt:not([disabled])'); if (await pg.$('#sheet:not([hidden])')) await tap('#sheet [data-a="close"]'); }
      // Sell: fill orders, sell eggs and meat
      await tap('[data-a="tab"][data-tab="sell"]');
      while (await tap('#main [data-a="contract"]')) { /* fill */ }
      while (await tap('#main [data-a="sellEggs"]')) { /* sell */ }
      await tap('#main [data-a="sellMeat"]');
      if (seasons === 1) await shot('08-sell');
      // a flock sheet
      await tap('[data-a="tab"][data-tab="farm"]');
      if (await tap('#main [data-a="flock"]')) { if (seasons === 1) await shot('09-flock'); await tap('#sheet [data-a="close"]'); }
      if (seasons === 2) { await tap('[data-a="tab"][data-tab="fair"]'); await shot('10-fair'); await tap('[data-a="tab"][data-tab="rivals"]'); await shot('11-rivals'); }
      await tap('[data-a="end"]');
      if (await pg.$('#sheet:not([hidden]) [data-a="endNow"]')) { if (seasons === 0) await shot('12-checklist'); await tap('[data-a="endNow"]'); }
      seasons++;
      await pg.waitForTimeout(200);
    }
    const st = await pg.evaluate(() => CM_UI.S ? { t: CM_UI.S.st.t, cash: CM_UI.S.st.farms[0].cash, birds: CM.totalBirds(CM_UI.S.st.farms[0]) } : null);
    const over = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 || document.getElementById('main').scrollWidth > document.getElementById('main').clientWidth + 1);
    // small tap targets on the game screen
    const small = await pg.evaluate(() => [...document.querySelectorAll('#app button, #app [role=button]')].filter(e => e.offsetParent && (e.getBoundingClientRect().height < 32)).map(e => e.textContent.trim().slice(0, 20)).slice(0, 8));
    await shot('13-after');
    if (SEASONS >= 8 && !ended) { for (let i = 0; i < 300 && !(await pg.$('#title .end')); i++) { await tap('#big [data-a="next"]'); await pg.waitForTimeout(100); } ended = !!(await pg.$('#title .end')); if (ended) await shot('14-end'); }
    console.log(tag, 'seasons played', seasons, 'reached the end screen', ended, 'state', JSON.stringify(st), 'h-overflow', over, 'small targets', JSON.stringify(small), 'saw a predator card', sawPred);
    if (seasons < SEASONS || over) ok = false;
    await ctx.close();
  }
  await b.close();
  console.log('page errors:', errs.length, errs.slice(0, 6));
  process.exit(ok && !errs.length ? 0 : 1);
})();
