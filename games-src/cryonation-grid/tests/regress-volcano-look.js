// Reported Dec 22, 2026: "Is the volcano visible? I might have been playing an old version?" It was a thin row of dots
// with no name. Band: at every step the Volcano is named on screen, drawn as a mountain at least 60x36 px, holds one
// drawn cube per cube in the bag, and fits; and the round-end event shows it erupt with its 2 cubes.
const H = require('./helpers.js'), OUT = process.env.SHOTS || '/tmp';
(async () => {
  const b = await H.launch(), bad = [], say = (ok, t) => { console.log((ok ? 'ok   ' : 'FAIL: ') + t); if (!ok) bad.push(t); };
  try {
    for (const [w, h] of [[393, 672], [390, 844], [1280, 800]]) {
      const m = w < 700, pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m })).newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
      await pg.goto(H.URL + '?seed=5'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); }); await pg.reload(); await pg.click('#tNew'); await pg.waitForTimeout(400);
      let looks = 0, miss = [], ev = 0, evBad = 0, shot = 0; const t0 = Date.now();
      while (Date.now() - t0 < 60000) {
        const I = await H.info(pg); if (!I || I.over || I.r > 4) break;
        if (!I.modal && !I.busy) {
          const v = await pg.evaluate(() => { const t = document.getElementById('tower'), s = t && t.querySelector('svg.volc'), n = (window.__cg.st.bag || []).length; if (!t || !t.getClientRects().length) return innerWidth < 700 && innerHeight < 760 && document.body.classList.contains('sending') ? { ok: 1 } : { why: 'hidden' }; /* v20: a short phone gives the room to your people while you send them */ if (!s) return { why: 'no mountain', txt: t.textContent }; const r = s.getBoundingClientRect(), f = t.querySelector('.vtx'), d = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); const p = [];
            if (r.width < 60 || r.height < 36) p.push('small'); if (!/Volcano/.test(t.textContent)) p.push('no name'); if (s.querySelectorAll('.tc').length !== n) p.push('cubes ' + s.querySelectorAll('.tc').length + '/' + n); if (!t.contains(d)) p.push('covered');
            for (const e of [f, t.querySelector('.twf')]) if (e.scrollWidth > e.clientWidth + 1) p.push('cut off'); return { why: p.join(','), n }; });
          looks++; if (v.why) miss.push(`r${I.r} ${I.k} ${v.why}`);
          if (I.r >= 2 && I.k === 'draft' && !shot) { shot = 1; await pg.screenshot({ path: `${OUT}/volcano-${w}.png` }); }
        }
        const e = await pg.evaluate(() => { const t = document.querySelector('#mbox .tevent'); if (!t || !t.getClientRects().length) return null; const r = t.getBoundingClientRect(); return t.querySelectorAll('svg.volc .fly').length === 2 ? 2 : 1; });
        if (e) { ev++; if (e < 2) evBad++; else if (ev === 1) { await pg.waitForTimeout(700); await pg.screenshot({ path: `${OUT}/volcano-${w}-erupt.png` }); } }
        await H.move(pg, m); await pg.waitForTimeout(30);
      }
      say(looks > 10 && !miss.length, `${w}x${h}: the Volcano is a named mountain with every cube drawn (${looks} looks, ${miss.length} wrong; ${[...new Set(miss)].slice(0, 2).join(' | ')})`);
      say(ev > 0 && !evBad, `${w}x${h}: the event shows it erupt with 2 cubes (${ev} looks, ${evBad} without)`); say(!errs.length, `${w}x${h}: no page errors ${errs.slice(0, 1)}`);
      await pg.context().close();
    }
  } finally { await b.close(); }
  process.exit(bad.length ? 1 : 0);
})();
