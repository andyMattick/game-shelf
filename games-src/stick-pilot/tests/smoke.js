// Browser smoke test: node tests/smoke.js [shots dir]. Taps through on a phone (upright and sideways) and a desktop. Needs Playwright.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const OUT = process.argv[2] || '/tmp/stick-pilot-shots', URL = 'file://' + path.join(__dirname, '..', 'index.html'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch(), errs = [];
  for (const [tag, w, h, touch] of [['phone', 390, 664, 1], ['side', 844, 390, 1], ['desk', 1280, 800, 0]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(tag + ' ' + e.message));
    const hit = s => (touch ? p.tap(s) : p.click(s)), ok = (v, m) => v || errs.push(tag + ': ' + m), shot = n => p.screenshot({ path: `${OUT}/${tag}-${n}.png` });
    const fits = async n => ok(await p.evaluate(() => { const s = document.querySelector('.sheet'); return document.documentElement.scrollWidth <= innerWidth && (!s || s.scrollWidth <= s.clientWidth); }), n + ' overflows sideways');
    await p.goto(URL); await p.waitForTimeout(400); await fits('title'); await shot('1-title');
    await hit('#b1'); await p.waitForTimeout(300); await shot('2-test-card'); await hit('#b1'); await p.waitForTimeout(700); await shot('3-first-flight');
    ok(await p.evaluate(() => !!StickPilot.flight), 'the license test did not start');
    await p.waitForFunction(() => document.getElementById('msg').textContent, null, { timeout: 5000 }).catch(() => errs.push(tag + ': the examiner says nothing'));
    if (touch) ok(await p.evaluate(() => !/\bW\b|arrow/.test(document.getElementById('msg').textContent) && [...document.querySelectorAll('.pair small')].every(e => !e.offsetParent)), 'keyboard names on a touch screen');
    await p.evaluate(() => StickPilot.exam(2)); await hit('#b1'); await p.waitForTimeout(300); await hit('#pause'); await p.waitForTimeout(200); await shot('4-pause'); const x = await p.evaluate(() => StickPilot.flight.x); await p.waitForTimeout(400);
    ok(x === await p.evaluate(() => StickPilot.flight.x), 'pause does not stop the flight'); await hit('#gsResume'); await p.waitForTimeout(400);
    ok(x < await p.evaluate(() => StickPilot.flight.x), 'resume does not go on'); await hit('#pause'); await hit('#gsQuit'); ok(await p.evaluate(() => !StickPilot.flight), 'leaving the flight');
    await p.evaluate(() => { StickPilot.state = { exam: 3, flights: 9, fares: 9, level: 3, cash: 3000 }; StickPilot.hangar(); });
    for (const t of ['jobs', 'shop', 'skills', 'career', 'people']) { await hit(`[data-tab=${t}]`); await fits(t); await shot('5-' + t); }
    await hit('[data-tab=jobs]'); await hit('#selfie'); await p.waitForTimeout(150); if (!await p.$('[data-part]')) await hit('#b1'); await hit('[data-part]'); await fits('part'); await shot('6-part');
    ok(!/undefined|NaN/.test(await p.innerText('#panel')), 'broken text'); await ctx.close();
  }
  await b.close(); console.log(errs.length ? 'FAIL ' + errs.join('\n') : 'PASS smoke'); process.exit(errs.length ? 1 : 0);
})();
