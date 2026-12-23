// Regression (Andy, 2026-12-22, a real iPhone screenshot): "This is what I see on phone. I think the bottom is cut off."
// Inside the shelf, with the browser's own bars, a phone gives the game about 393x672, not the full 844 the other tests
// use. The board took all of it and the choices got no room. Browser drivers scroll hidden buttons into view by
// themselves, which a person can't do, so this test measures what is really on screen before every tap:
//   1. nothing scrolls the whole app, and the tabs row is fully on screen at every step
//   2. your move: the choices have real room (100px with the board, 200px without; smallest phone 80 and 150)
//   3. landing, building, sending: the whole board is on screen, with plots at least 30px wide
//   4. waiting: Skip is on screen; the Crew, You, Tech and Seats tabs have room to read
// Do not loosen the checks to make a change pass.  node tests/regress-phone-fit.js [shots dir]
const H = require('./helpers.js'), fs = require('fs');
const OUT = process.argv[2]; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const BOARD = ['place', 'build', 'assign'];
const LOOK = () => {
  const box = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, h: r.height, w: r.width, seen: Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top)) }; };
  const U = window.__cg, st = U.st, c = box('#grid .cell');
  return { H: innerHeight, scroll: document.getElementById('app').scrollTop, tabs: box('#tabs'), body: box('#pbody'), grid: box('#grid'), cell: c ? c.w : 0, skip: box('#pbody [data-a="skip"]'),
    k: st.step && st.step.k, mine: !!st.step && st.step.who === U.me(), busy: /^…$/.test(document.getElementById('pbody').textContent.trim()), modal: !!U.modal, over: st.over };
};
async function play(b, w, h, seed) {
  const small = h < 600, t = `${w}x${h}`, bad = { scroll: [], tabs: [], room: [], board: [], skip: [], tab: [] }, seen = {}, errs = [];
  const pg = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(H.URL + '?seed=' + seed); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); }); await pg.reload(); await pg.click('#tNew');
  const put = (k, s) => { if (bad[k].indexOf(s) < 0) bad[k].push(s); };
  const t0 = Date.now(); let tabsDone = 0;
  while (Date.now() - t0 < 55e3 || (!BOARD.every(k => seen[k]) && Date.now() - t0 < 150e3)) { // (a round has more steps now: go on until each board step was seen)
    const I = await H.info(pg); if (!I || I.over) break;
    if (!I.modal && I.k) {
      const L = await pg.evaluate(LOOK), k = (L.mine ? '' : 'wait ') + L.k;
      if (!L.modal && !L.busy && L.k && !L.over) {
        if (L.scroll) put('scroll', k);
        if (!L.tabs || L.tabs.t < 0 || L.tabs.b > L.H + 1) put('tabs', k);
        const board = BOARD.indexOf(L.k) >= 0;
        if (L.mine) { const need = board ? (small ? 80 : 100) : (small ? 150 : 200); if (L.body.seen < need) put('room', `${k} ${Math.round(L.body.seen)}px`); }
        if (L.mine && board && (L.grid.t < 0 || L.grid.b > L.H || L.cell < 30)) put('board', `${k} ${Math.round(L.cell)}px`);
        if (!L.mine && L.skip && (L.skip.b > L.H || L.skip.t < 0)) put('skip', k);
        if (!seen[k]) { seen[k] = 1; if (OUT) await pg.screenshot({ path: `${OUT}/${k.replace(' ', '-')}-${t}.png` }); }
        if (L.mine && L.k === 'assign' && !tabsDone) {
          tabsDone = 1;
          for (const n of ['crew', 'colony', 'tech', 'seats']) {
            await pg.evaluate(n => document.querySelector(`#tabs [data-t="${n}"]`).click(), n); const M = await pg.evaluate(LOOK);
            if (M.body.seen < (small ? 150 : 200)) put('tab', `${n} ${Math.round(M.body.seen)}px`); if (OUT) await pg.screenshot({ path: `${OUT}/tab-${n}-${t}.png` });
          }
          await pg.evaluate(() => document.querySelector('#tabs [data-t="do"]').click());
          const M = await pg.evaluate(LOOK); if (M.cell < 30) put('board', `back from the tabs ${Math.round(M.cell)}px`);
        }
      }
    }
    await H.move(pg, true); await pg.waitForTimeout(25);
  }
  const say = (k, m) => ok(!bad[k].length, `${t}: ${m}${bad[k].length ? ' (not at: ' + bad[k].slice(0, 6).join(', ') + ')' : ''}`);
  ok(BOARD.every(k => seen[k]) && Object.keys(seen).filter(k => !/^wait/.test(k)).length >= 6, `${t}: the test reached landing, building, sending and other choices (${Object.keys(seen).filter(k => !/^wait/.test(k)).join(' ')})`);
  say('scroll', 'the screen itself never scrolls'); say('tabs', 'the tabs are on screen at every step'); say('room', 'your choices have room at every step');
  say('board', 'the whole board is on screen when you need it'); say('skip', 'Skip is on screen while you wait'); say('tab', 'Crew, You, Tech and Seats have room');
  ok(tabsDone && !errs.length, `${t}: tabs opened, no page errors ${errs.slice(0, 2).join(' | ')}`);
}
(async () => {
  const b = await H.launch();
  await Promise.all([[393, 672, 62], [375, 505, 27], [390, 844, 42]].map(a => play(b, ...a)));
  await b.close(); console.log(fails.length ? `FAIL: ${fails.length} check(s)` : 'ok'); process.exit(fails.length ? 1 : 0);
})();
