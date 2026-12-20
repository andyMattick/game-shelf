// Tap cards on everything on the lot: every bird opens her own card (name, breed, hearts, quirks, story), every
// building opens a card that says what it does and who lives there, an empty square lists what can go there,
// tonight's predator at the edge opens a card that says what stops it, and a marker for a lost bird opens her
// memorial. On a desktop the same cards open with a click. node tests/hover.js [url]
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8812/games-src/chicken-math/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  const errs = [];
  for (const [w, h, mobile] of [[390, 844, true], [1280, 800, false]]) {
    const pg = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile })).newPage();
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(URL); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); }); await pg.reload();
    await pg.click('[data-a="setup"]'); await pg.click('[data-a="begin"]');
    for (let i = 0; i < 60 && await pg.$('#big:not([hidden])'); i++) { await pg.click('#big [data-a="next"]').catch(() => {}); await pg.waitForTimeout(80); }
    const tag = mobile ? 'phone' : 'desktop';
    const open = async sel => { await pg.evaluate(s => document.querySelector(s).dispatchEvent(new MouseEvent('click', { bubbles: true })), sel); await pg.waitForTimeout(80); };
    const close = async () => { await pg.click('#sheet [data-a="close"]').catch(() => {}); await pg.waitForTimeout(60); };
    // every bird on the lot
    const ids = await pg.$$eval('#main svg [data-a="bird"]', els => els.map(e => e.dataset.id));
    let birdsOk = 0;
    for (const id of ids) {
      await open(`#main svg [data-a="bird"][data-id="${id}"]`);
      const card = await pg.evaluate(id => { const s = document.getElementById('sheet'); const b = CM_UI.S.st.farms[0].birds.find(x => x.id === +id); return !s.hidden && s.textContent.includes(b.nm) && !!s.querySelector('.hearts') && !!s.querySelector('.life li'); }, id);
      if (card) birdsOk++;
      await close();
    }
    ok(ids.length > 0 && birdsOk === ids.length, `${tag}: every bird on the lot opens her own card (${birdsOk} of ${ids.length})`);
    // every building and an empty square
    const tiles = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; return Object.keys(F.lot); });
    let tOk = 0;
    for (const k of tiles) { await open(`#main svg [data-a="tile"][data-k="${k}"]`); if (await pg.$('#sheet:not([hidden]) h3, #sheet:not([hidden]) h2')) tOk++; await close(); }
    ok(tOk === tiles.length, `${tag}: every building opens a card (${tOk} of ${tiles.length})`);
    await open('#main svg [data-a="tile"][data-k="4,4"]');
    ok((await pg.$$('#sheet .opt')).length >= 6, `${tag}: an empty square lists what can be built there`); await close();
    // tonight's predator at the edge (force one)
    await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; F.next = { type: 'raccoon', edge: 'road', roll: 2, col: 1, lo: 1, hi: 2 }; CM_UI.render(); });
    await open('#main svg [data-a="threat"]');
    ok(await pg.$('#sheet p:has-text("What stops it")'), `${tag}: tonight's predator at the edge opens a card that says what stops it`); await close();
    // a memorial marker (lose a bird for the test)
    await pg.evaluate(() => { const s = CM_UI.S.st, F = s.farms[0], b = F.birds[0]; F.birds.splice(0, 1); F.graves.push({ id: b.id, nm: b.nm, b: b.b, s: b.s, lk: b.lk, t: s.t, how: 'taken by a fox', at: b.h, eg: 40, rb: 0, a: b.a }); CM_UI.render(); });
    await open('#main svg [data-a="grave"]');
    ok(await pg.$('#sheet h2:has-text("In memory of")'), `${tag}: a marker on the lot opens the lost bird's memorial`); await close();
    await pg.close();
  }
  await b.close();
  console.log('page errors:', errs.length, errs.slice(0, 3));
  process.exit(fail || errs.length ? 1 : 0);
})();
