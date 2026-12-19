// Phone playtest: title, setup, map, a place card, a walk, scenes; screenshots upright and sideways; no page errors.
const { chromium } = require('playwright');
const OUT = process.argv[2] || '/tmp/dr-shots';
const URL = process.argv[3] || 'http://localhost:8800/games-src/dead-reckoning/index.html';
(async () => {
  const b = await chromium.launch();
  const errs = [];
  try {
    for (const [w, h, tag] of [[390, 664, 'p'], [844, 390, 'l']]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
      await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
      const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(tag + ': ' + e.message));
      await pg.goto(URL); await pg.waitForTimeout(300);
      await pg.screenshot({ path: `${OUT}/${tag}-01-title.png` });
      await pg.tap('[data-a="setup"]'); await pg.waitForTimeout(150);
      await pg.screenshot({ path: `${OUT}/${tag}-02-setup.png` });
      await pg.tap('[data-bg="medic"]'); await pg.tap('[data-a="begin"]'); await pg.waitForTimeout(250);
      await pg.screenshot({ path: `${OUT}/${tag}-03-start.png` });
      // play: on the map pick a place and walk; in scenes tap the first enabled choice
      let shots = 0;
      for (let k = 0; k < 60; k++) {
        if (await pg.$('.endcard')) { await pg.screenshot({ path: `${OUT}/${tag}-99-end.png` }); break; }
        const place = await pg.$('#map [data-place]');
        const hub = await pg.$('.stayrow');
        if (place && hub) {
          if (shots < 2) { await pg.screenshot({ path: `${OUT}/${tag}-1${shots}-hub.png` }); }
          const all = await pg.$$('#map [data-place]'); await all[k % all.length].tap(); await pg.waitForTimeout(150);
          if (shots < 2) { await pg.screenshot({ path: `${OUT}/${tag}-2${shots}-card.png` }); }
          shots++;
          await pg.tap('[data-walk]'); await pg.waitForTimeout(1800);
          if (shots === 1) await pg.screenshot({ path: `${OUT}/${tag}-30-arrive.png` });
          continue;
        }
        const ch = await pg.$$('#dock .choice:not([disabled])');
        if (!ch.length) { await pg.screenshot({ path: `${OUT}/${tag}-stuck-${k}.png` }); break; }
        if (k === 5 || k === 14) await pg.screenshot({ path: `${OUT}/${tag}-4${k}-scene.png` });
        await ch[0].tap(); await pg.waitForTimeout(120);
      }
      const sm = await pg.$('#band .mem'); if (sm && !(await pg.$('.endcard'))) { await sm.tap(); await pg.waitForTimeout(150); await pg.screenshot({ path: `${OUT}/${tag}-50-person.png` }); }
      const over = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      console.log(tag, 'day', await pg.evaluate(() => S && S.day), 'h-overflow', over);
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log('page errors:', errs.length, errs.slice(0, 5));
})();
