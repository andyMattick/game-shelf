// (Andy, 2026-12-24: "switch the location of the nose up/down throttle up/down if I am flying left to right versus right to
// left") node tests/mirror.js : flying right the nose is on the left; flying left the two trade sides, A and D too
const { chromium } = require('playwright'), path = require('path'), URL = 'file://' + path.join(__dirname, '..', 'index.html'), OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(), bad = [], ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) bad.push(m); };
  await Promise.all([['phone', 390, 664, 1], ['side', 844, 390, 1], ['desk', 1280, 800, 0]].map(async ([tag, w, h, touch]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch })).newPage(); p.on('pageerror', e => ok(false, tag + ' ' + e.message)); await p.goto(URL); await p.waitForTimeout(300);
    const at = () => p.evaluate(() => { const r = k => { const q = document.querySelector(`[data-k=${k}]`).getBoundingClientRect(); return { x: q.x, r: q.right, y: q.y, b: q.bottom }; }; return { up: r('up'), more: r('more'), turn: r('turn'), lab: document.querySelector('[data-k=up] small').textContent, w: innerWidth, h: innerHeight }; });
    const fit = q => ['up', 'more', 'turn'].every(k => q[k].x >= 0 && q[k].r <= q.w + 1 && q[k].b <= q.h + 1), elev = async key => { await p.evaluate(() => { const f = StickPilot.flight; f.y += 150; f.vy = 0; f.th = 0; f.om = 0; f.turn = 0; }); await p.keyboard.down(key); await p.waitForTimeout(160); const e = await p.evaluate(() => [document.querySelector('[data-k=up]').classList.contains('on'), document.querySelector('[data-k=down]').classList.contains('on')]); await p.keyboard.up(key); return e.join(); };
    await p.evaluate(() => StickPilot.exam(2)); await p.click('#b1'); await p.waitForTimeout(400);
    const a = await at(); ok(a.up.x < a.more.x && a.lab === 'A' && fit(a), `${tag}: flying right, nose on the left, power on the right`);
    if (!touch) { ok(await elev('a') === 'true,false' && await elev('d') === 'false,true', `${tag}: flying right, A lifts the nose and D lowers it`); }
    // hold nose up through a turn: the button in your hand keeps its job
    await p.evaluate(() => { const f = StickPilot.flight; f.y += 300; }); await p.keyboard.down('ArrowUp'); await p.keyboard.up('ArrowUp');
    if (!touch) { await p.keyboard.down('d'); }
    await p.evaluate(() => { const f = StickPilot.flight; f.y += 200; f.turn = .02; f.dc = .05; }); await p.waitForTimeout(400);
    const dir = await p.evaluate(() => StickPilot.flight.dir); ok(dir === -1, `${tag}: turned round`);
    if (!touch) { const still = await p.evaluate(() => document.querySelector('[data-k=down]').classList.contains('on') && !document.querySelector('[data-k=up]').classList.contains('on')); await p.keyboard.up('d'); const off = await p.evaluate(() => !document.querySelector('.pair .on')); ok(still && off, `${tag}: a key held through the turn keeps doing the same thing and lets go cleanly`); }
    const c = await at(); ok(c.more.x < c.up.x && c.lab === 'D' && fit(c), `${tag}: flying left, power on the left, nose on the right`);
    if (OUT) await p.screenshot({ path: `${OUT}/mirror-${tag}.png` });
    if (!touch) { ok(await elev('d') === 'true,false' && await elev('a') === 'false,true' && await elev('ArrowUp') === 'true,false', `${tag}: flying left, D lifts the nose, A lowers it, the arrows stay the same`); }
  }));
  await b.close(); if (bad.length) { console.error('FAIL ' + bad.length); process.exit(1); } console.log('ok');
})();
