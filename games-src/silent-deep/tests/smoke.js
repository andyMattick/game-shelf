// Smoke: desktop and phone (portrait and landscape), both sides, a turn each, menus, no page errors.
const { launch, page, wait, until, ok, done, URL } = require('./_util');
(async () => {
  const b = await launch();
  for (const [vp, name] of [[{ width: 1280, height: 800 }, 'desktop'], [{ width: 390, height: 844 }, 'phone'], [{ width: 844, height: 390 }, 'phone landscape']]) {
    for (const side of ['sub', 'alien']) {
      const p = await page(b, vp, 0.15);
      await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
      ok(await p.isVisible('#title h1'), `${name} ${side}: the title shows`);
      await p.click('#rulesBtn'); ok(await p.isVisible('.sheet h2'), `${name}: How to play opens`); await p.click('[data-close]');
      if (side === 'alien') await p.click('#sidePick [data-s=alien]');
      await p.click('#cmdPick [data-n="2"]');
      await p.click('#startBots');
      await until(p, () => !!window.__sd.view, null, 20000, 'game view');
      if (side === 'sub') { await until(p, () => !!document.querySelector('.cards button'), null, 10000, 'card sheet'); ok(true, `${name}: the secret objective sheet`); await p.click('.cards button'); }
      await until(p, () => __sdTest.canPlan(), null, 20000, 'can plan');
      // plot with a real tap on the stage, then the bot's choice for the rest
      const box = await (await p.$('#stage')).boundingBox();
      await p.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await wait(200);
      const dock = await p.evaluate(() => { const r = document.querySelector('#readyBtn'); if (!r) return null; const b2 = r.getBoundingClientRect(); return { h: b2.height, w: b2.width }; });
      ok(dock && dock.h >= 40, `${name} ${side}: Orders ready is a big tap target (${dock && Math.round(dock.h)}px)`);
      const t0 = await p.evaluate(() => __sd.view.turn);
      await p.evaluate(() => __sdTest.playBot());
      await until(p, t => __sd.view.turn > t && !__sdTest.R().busy(), t0, 90000, 'the turn played');
      ok(true, `${name} ${side}: a turn resolved and replayed`);
      // tap targets in the rail and toolbar
      const small = await p.evaluate(() => [...document.querySelectorAll('#camBar button:not(.hidden), #hud button')].filter(b2 => { const r = b2.getBoundingClientRect(); return r.width && (r.width < 40 || r.height < 40); }).length);
      ok(!small, `${name} ${side}: camera and toolbar buttons at least 40px`);
      const fits = await p.evaluate(() => { const g = document.querySelector('#game').getBoundingClientRect(); return [...document.querySelectorAll('#hud .turn, #pauseBtn, #menuBtn, #camHome')].every(e => { const r = e.getBoundingClientRect(); return r.right <= g.right + 1 && r.bottom <= g.bottom + 1 && r.left >= -1; }); });
      ok(fits, `${name} ${side}: toolbar and rail fit the screen`);
      await p.click('#menuBtn'); ok(await p.isVisible('#mPause'), `${name}: the menu opens`); await p.click('[data-close]');
      if (side === 'sub') { const inView = await p.evaluate(() => { const r = document.querySelector('#camPort').getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth; }); ok(inView, `${name}: the viewport button is on screen`); await p.click('#camPort'); await wait(600); ok(await p.evaluate(() => __sdTest.R().portholeOn()), `${name}: the viewport opens`); await p.click('#camPort'); }
      ok(!p.errs.length, `${name} ${side}: no page errors ${p.errs.slice(0, 2).join(' | ')}`);
      await p.close();
    }
  }
  await b.close(); done('smoke');
})().catch(e => { console.error(e); process.exit(1); });
