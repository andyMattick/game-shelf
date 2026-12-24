// Regression (Andy, 2026-12-24): "make sure I'm seeing less numbers (unless I want to) and more of the actual game. And I
// don't get what the dice rolls mean. Most of the time what I roll doesn't match what the score is and I don't know why...
// have a button that shows the math there too". Do not loosen.  node tests/regress-numbers.js
const H = require('./helpers'), { ok, done } = require('./volcano-lib.js').checker();
const digits = () => { // the numbers a player can see right now
  let n = 0; const w = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const e = w.currentNode.parentElement, m = w.currentNode.textContent.match(/\d+/g); if (!m || !e.getClientRects().length) continue; const r = e.getBoundingClientRect(); if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth || getComputedStyle(e).visibility === 'hidden') continue; n += m.length; } return n; };
(async () => {
  const b = await H.launch();
  await Promise.all([[1280, 800, false], [390, 844, true]].map(async ([w, h, m]) => {
    const t = m ? 'phone' : 'desk', pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m })).newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(H.URL + '?seed=9'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); }); await pg.reload(); await pg.click('#tNew');
    const less = [], bad = [], seen = {}; let boxes = 0, maths = 0, planet = 0, votes = 0; const t0 = Date.now();
    while (Date.now() - t0 < 90000 && !(less.length >= 6 && boxes >= 4 && maths >= 2)) {
      const I = await H.info(pg); if (!I || I.over) break;
      const k = I.r + I.k; if (/^(draft|commit|build)$/.test(I.k) && I.who === I.me && !I.busy && !I.modal && !seen[k]) {
        seen[k] = 1; if (I.k === 'draft' && !m) { votes++; if (await pg.evaluate(() => document.getElementById('mapView').classList.contains('on'))) planet++; }
        const a = await pg.evaluate(digits); await pg.click('#numBtn'); const c = await pg.evaluate(digits), wide = await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('numBtn').getBoundingClientRect().right <= innerWidth); await pg.click('#numBtn'); less.push([I.k, a, c]); if (!wide) bad.push('too wide with numbers on');
      }
      const d = await pg.evaluate(() => { const q = document.querySelector('.dicebox .deq'); if (!q || q.dataset.seen) return null; q.dataset.seen = 1; const r = document.querySelector('.dicebox').getBoundingClientRect(), v = document.getElementById('mapView').getBoundingClientRect(); return { t: q.textContent, dice: [...document.querySelectorAll('.dicebox .die')].map(x => '⚀⚁⚂⚃⚄⚅'.indexOf(x.textContent) + 1), cut: r.bottom > v.bottom + 1 || r.top < v.top - 1 || r.left < -1 || r.right > innerWidth + 1 }; });
      if (d) { boxes++; const g = (re, s) => { const x = d.t.match(re); return x ? s * +x[1] : 0; }, sum = g(/Dice (\d+)/, 1) + g(/People \+(\d+)/, 1) + g(/Hungry −(\d+)/, -1) + g(/along \+(\d+)/, 1) + g(/Argued −(\d+)/, -1); if (sum !== +(d.t.match(/= (-?\d+)/) || [])[1]) bad.push('does not add up: ' + d.t); if (d.dice.reduce((x, y) => x + y, 0) !== g(/Dice (\d+)/, 1)) bad.push(`the dice shown are ${d.dice}, the line says ${d.t}`); if (d.cut) bad.push('dice box cut off'); }
      if (await pg.$('#modal.on [data-a=math]')) {
        const n = await pg.$$('#modal.on [data-a=math]'); await n[maths % n.length].click(); await pg.waitForTimeout(60); maths++;
        const s = await pg.evaluate(() => { const q = document.querySelector('.whybox.math'), rows = q ? [...q.querySelectorAll('.mrow')] : []; const num = x => +x.replace('−', '-').replace('+', ''); return q && { n: rows.length, sum: rows.reduce((a, r) => a + num(r.querySelector('.mt').textContent), 0), tot: +q.querySelector('.tot b').textContent, each: rows.filter(r => r.querySelector('.die') && r.querySelector('.mp').children.length).every(r => [...r.querySelector('.mp').children].reduce((a, x) => a + num(x.textContent.match(/[+−]?\d+/)[0]), 0) === num(r.querySelector('.mt').textContent)) }; });
        if (!s || !s.n || s.sum !== s.tot || !s.each) bad.push('the math sheet: ' + JSON.stringify(s)); await pg.click('[data-a=whyx]');
      }
      await H.move(pg, m); await pg.waitForTimeout(25);
    }
    const A = less.reduce((x, y) => x + y[1], 0), B = less.reduce((x, y) => x + y[2], 0);
    ok(less.length >= 2 && A <= B * 0.5, `${t}: at most half the numbers until you tap 123 (${less.map(x => `${x[0]} ${x[1]} of ${x[2]}`).join(', ')})`);
    ok(boxes >= 3 && maths >= 1 && !bad.length, `${t}: what you roll plus what is added is the score, on the dice and in the math (${boxes} rolls, ${maths} sheets; ${bad.slice(0, 3).join(' | ')})`);
    if (!m) ok(votes && planet === votes, `${t}: the planet is on screen while you vote where to go (${planet}/${votes})`);
    await pg.evaluate(() => window.__cg.setNums(true)); await pg.reload(); ok(await pg.evaluate(() => document.body.classList.contains('nums')), `${t}: your choice is kept`); ok(!errs.length, `${t}: no page errors ${errs.slice(0, 2)}`);
  }));
  await b.close(); done();
})();
