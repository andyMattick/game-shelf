// Browser playtest: plays whole games by clicking the screen like a person, at 1280x800 and on a phone (390x844),
// with screenshots and a check for page errors. node tests/smoke.js [rounds=12] [shots dir]
// Needs Playwright and a static server on games-src (python3 -m http.server 8731), or CG_URL.
const H = require('./helpers');
const ROUNDS = +process.argv[2] || 12, OUT = process.argv[3] || '/tmp/cg-shots';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await H.launch(); const errs = []; let fail = 0;
  await Promise.all([[1280, 800, 'desk', false], [390, 844, 'phone', true]].map(async ([w, h, tag, mobile]) => { // (side by side)
    const pg = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile })).newPage();
    pg.on('pageerror', e => errs.push(tag + ': ' + e.message));
    pg.on('console', m => { if (m.type() === 'error' && !/supabase|Failed to load|ERR_/.test(m.text())) errs.push(tag + ' console: ' + m.text()); });
    await pg.goto(H.URL + '?seed=' + (tag === 'desk' ? 7 : 8)); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); }); await pg.reload();
    await pg.screenshot({ path: `${OUT}/${tag}-title.png` });
    await pg.click('#tNew');
    let lastR = 0, I = null;
    for (let i = 0; i < 9000; i++) {
      I = await H.move(pg, mobile);
      if (I && I.r !== lastR) { lastR = I.r; if ([1, 4, 8].includes(I.r)) await pg.screenshot({ path: `${OUT}/${tag}-r${I.r}.png` }); }
      if (!I || I.over || I.r > ROUNDS) break;
      await pg.waitForTimeout(40);
    }
    await pg.waitForTimeout(1500); for (let i = 0; i < 20 && !(await pg.$('#mbox .bars')); i++) { await H.move(pg, mobile); await pg.waitForTimeout(150); }
    await pg.screenshot({ path: `${OUT}/${tag}-end.png` });
    const st = await pg.evaluate(() => { const s = window.__cg.st; return { round: s.round, over: s.over, ending: s.ending, built: s.stats.built, mine: window.CG.blds(s, 's0').length }; });
    console.log(tag, JSON.stringify(st));
    if (ROUNDS >= 12 && !st.over) { console.log('FAIL: the game did not finish'); fail++; }
    if (st.mine < 3) { console.log('FAIL: the player built almost nothing'); fail++; }
  }));
  await b.close();
  console.log('page errors:', errs.length, errs.slice(0, 5));
  process.exit(fail || errs.length ? 1 : 0);
})();
