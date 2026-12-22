// Regression (Andy, 2026-12-21: "make sure you can see all the words on the cards for a phone too"). On a phone
// (390x844 and 360x740) the draft hand must show everything the desktop shows, with nothing cut off:
//   1. every card in the hand has as many chips as the same hand gets when the page is widened to 1280x800
//   2. no text inside a card or the tower is clipped: each chip, the place name and the tower's forecast sit wholly
//      inside their card / box, and no element is wider than it shows (scrollWidth > clientWidth)
//   3. the cards and the tower fit the screen width (no sideways scroll)
//   4. the whole hand is on screen at once on a phone: every card wholly inside the window, no scrolling needed
// Screenshots of each phone hand go to the shots dir.  node tests/regress-phone-cards.js [shots dir]
const H = require('./helpers'), fs = require('fs');
const OUT = process.argv[2] || '/tmp/cg-shots/phone-cards'; fs.mkdirSync(OUT, { recursive: true });
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const SEEDS = [11, 12, 13];

async function firstHand(b, w, h, seed) {
  const mobile = w < 500;
  const pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(H.URL + '?seed=' + seed); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); }); await pg.reload();
  await pg.click('#tNew'); await pg.waitForTimeout(600);
  let found = null;
  for (let i = 0; i < 3000 && !found; i++) {
    const I = await H.info(pg); if (!I || I.over) break;
    if (!I.modal && !I.busy && I.who === I.me && (await pg.$('.dcard'))) {
      await pg.waitForTimeout(250);
      found = await pg.evaluate(() => {
        const inside = (r, b) => r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
        const clipped = [];
        const cards = [...document.querySelectorAll('.dcard')].map(c => {
          const b = c.getBoundingClientRect();
          const parts = [...c.querySelectorAll('.chip, .loc')];
          for (const p of parts) {
            const r = p.getBoundingClientRect();
            if (!inside(r, b) || p.scrollWidth > p.clientWidth + 1) clipped.push(`${c.dataset.card}: "${p.textContent.trim()}"`);
          }
          const onScreen = b.top >= 0 && b.bottom <= innerHeight + 1 && b.left >= 0 && b.right <= innerWidth + 1;
          return { onScreen, id: c.dataset.card, chipTxt: [...c.querySelectorAll('.chip')].map(x => x.textContent.trim()).join(' '), chips: c.querySelectorAll('.chip').length, loc: (c.querySelector('.loc') || {}).textContent };
        });
        const tw = document.getElementById('tower');
        if (tw) { const b = tw.getBoundingClientRect(); for (const p of tw.querySelectorAll('.twf, .chip')) { const r = p.getBoundingClientRect(); if (r.width && (!inside(r, b) || p.scrollWidth > p.clientWidth + 1)) clipped.push(`tower: "${p.textContent.trim()}"`); } }
        return { cards, clipped, hscroll: document.documentElement.scrollWidth > innerWidth + 1 };
      });
      await pg.screenshot({ path: `${OUT}/hand-${w}x${h}-s${seed}.png` });   // what the player sees
      if (mobile) {   // the same hand, same state, on a desktop-width screen: how many chips does each card get there?
        await pg.setViewportSize({ width: 1280, height: 800 }); await pg.evaluate(() => { const U = window.__cg; if (U.render) U.render(); }); await pg.waitForTimeout(400);
        found.wide = await pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('.dcard')].map(c => [c.dataset.card, c.querySelectorAll('.chip').length])));
      }
      break;
    }
    await H.move(pg, mobile);
  }
  await pg.context().close();
  return { found, errs };
}

(async () => {
  const b = await H.launch();
  for (const seed of SEEDS) {
    for (const [w, h] of [[390, 844], [360, 740]]) {
      const P = await firstHand(b, w, h, seed); const f = P.found;
      ok(!!f && f.cards.length >= 2, `seed ${seed} ${w}x${h}: reached the hand`); if (!f) continue;
      ok(f.wide && Object.keys(f.wide).length === f.cards.length, `seed ${seed} ${w}x${h}: the same hand at desktop width`);
      const short = f.cards.filter(c => f.wide && c.chips < (f.wide[c.id] || 0)).map(c => `${c.id} ${c.chips} vs ${f.wide[c.id]}`);
      ok(!short.length, `seed ${seed} ${w}x${h}: every card shows all its chips (${short.join('; ') || 'all'})`);
      ok(!f.clipped.length, `seed ${seed} ${w}x${h}: nothing cut off on the cards or the tower (${f.clipped.slice(0, 4).join('; ') || 'none'})`);
      const off = f.cards.filter(c => !c.onScreen).map(c => c.id);
      ok(!off.length, `seed ${seed} ${w}x${h}: the whole hand is on screen (${off.length ? 'cut off: ' + off.join(', ') : 'all ' + f.cards.length})`);
      ok(!f.hscroll, `seed ${seed} ${w}x${h}: no sideways scroll`);
      ok(!P.errs.length, `seed ${seed} ${w}x${h}: no page errors ${P.errs.slice(0, 2).join(' | ')}`);
    }
  }
  await b.close();
  console.log(fails.length ? `FAIL: ${fails.length} check(s)` : 'ok'); process.exit(fails.length ? 1 : 0);
})();
