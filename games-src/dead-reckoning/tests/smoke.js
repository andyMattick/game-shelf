// Browser smoke test: plays on a phone (upright 390x844, then sideways 844x390) by tapping like a person. On the map it
// takes a shortcut whenever one is offered (to check the hard-push card and scene are on screen), otherwise a place in
// turn; in scenes it taps the first enabled choice. Screenshots, and it fails on any page error.
// node tests/smoke.js [shots dir] [url]   (needs Playwright and a static server: python3 -m http.server 8800 from the repo)
const { chromium } = require('playwright');
const OUT = process.argv[2] || '/tmp/dr-smoke';
const URL = process.argv[3] || 'http://localhost:8800/games-src/dead-reckoning/index.html';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [], seen = { pushCard: 0, pushScene: 0, days: 0 };
  try {
    for (const [w, h, tag] of [[390, 844, 'p'], [844, 390, 'l']]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
      await ctx.route(/fonts\.(googleapis|gstatic)|supabase/, r => r.abort());
      const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(tag + ': ' + e.message));
      const shot = n => pg.screenshot({ path: `${OUT}/${tag}-${n}.png` });
      const start = async () => { await pg.goto(URL); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForTimeout(300); await pg.tap('[data-a="setup"]'); await pg.tap('[data-bg="medic"]'); await pg.tap('[data-a="begin"]'); await pg.waitForTimeout(250); };
      await start(); await shot('01-start');
      let runs = 1;
      for (let k = 0; k < 400; k++) {
        if (await pg.$('.endcard')) { await shot(`99-end-${runs}`); if (seen.pushScene || runs >= 4) break; runs++; await start(); continue; }
        const places = await pg.$$('#map [data-place]');
        if (places.length && await pg.$('.stayrow')) {
          const ids = await pg.$$eval('#map [data-place]', es => es.map(e => e.getAttribute('data-place')));
          const tapPlace = async id => { await pg.tap(`#map [data-place="${id}"]`); await pg.waitForTimeout(80); };
          let pick = null;
          for (const id of ids) { await tapPlace(id); if (await pg.$('#dock .tag.short')) { pick = id; break; } }
          if (pick && await pg.$('#dock .facts .push')) { seen.pushCard++; if (seen.pushCard === 1) await shot('20-shortcut-card'); }
          if (!pick) await tapPlace(ids[k % ids.length]);
          const walk = await pg.$('[data-walk]:not([disabled])');
          if (!walk) { const st = await pg.$$('.stayrow .choice:not([disabled])'); if (st.length) await st[0].tap(); continue; }
          await walk.tap(); await pg.waitForTimeout(1700);
          continue;
        }
        const head = await pg.$eval('#dock h2', e => e.textContent).catch(() => '');
        if (head === 'A Hard Push') { seen.pushScene++; if (seen.pushScene === 1) await shot('30-hard-push'); }
        const ch = await pg.$$('#dock .choice:not([disabled])');
        if (!ch.length) { await shot(`stuck-${k}`); errs.push(tag + ': no choice on screen at step ' + k); break; }
        await ch[0].tap(); await pg.waitForTimeout(100);
      }
      seen.days = Math.max(seen.days, await pg.evaluate(() => S && S.day));
      const over = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (over) errs.push(tag + ': the page scrolls sideways');
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log('smoke:', JSON.stringify(seen), 'page errors:', errs.length, errs.slice(0, 5));
  process.exit(errs.length ? 1 : 0);
})();
