// Regression (Andy, 2026-12-24): "I asked for a table that shows the rankings of each person for each seat and make it clear
// what they need to do to get it. The NOT phrases are telling me who is disqualified, not why it ultimately went to the
// person it went to." and, on the election sheet, "I'm not sure what the steps away means, it would be better with a visual,
// and if two are on the dotted line, does it go to the one closest or farthest from the middle?"
//   1. every seat given out carries the table it was decided by; the winner is on top and beats the next one on the reason named
//   2. what a leader is told to change is exactly enough: with it they fit, with one less they do not; the place in line is true
//   3. a Czar who stops fitting loses the seat, and the screen says so
//   4. on the dotted line, the leader further from the middle leads the side
//   5. on screen (desk and phone): the seat's table and your to-do list, the grid of all seats, the seat you gain with its table,
//      the election sheet as a picture with no "steps away"
//   node tests/regress-seats.js            (rules only: --rules; needs CG_URL and Playwright for the rest)
const { CG, D: X } = require('./volcano-lib'), Tl = CG.tell || require('../tell.js'), fails = [];
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const done = () => { console.log(fails.length ? `FAIL: ${fails.length}` : 'ok: seats'); process.exit(fails.length ? 1 : 0); };
const S = ['s0', 's1', 's2', 's3'], SE = X.CZ.filter(c => c !== 'president'), cl = o => JSON.parse(JSON.stringify(o));
const has = ['seatRank', 'seatPlan'].every(k => typeof CG[k] === 'function'); ok(has, 'the game can rank every leader for a seat');
if (has) {
  let n = 0, bad = [], pn = 0, pbad = [], by = {};
  for (let g = 0; g < 6; g++) {
    let st = CG.newGame(900 + g, {}), i = 0, last = 0;
    while (!st.over && i++ < 4000) {
      if (!st.step) break; st = CG.apply(st, st.step.who, CG.botAction(st, st.step.who));
      for (const e of st.ev || []) if (e.t === 'czar' && e.how === 'appointed' && !e._s) { e._s = 1; n++; by[e.by] = 1 + (by[e.by] || 0);
        const T = e.tbl, a = T && T[0], b = T && T[1]; if (!a || T.length !== 4 || a.s !== e.s || !a.ok) { bad.push('table'); continue; }
        const w = !b.ok ? 'only' : a.seats !== b.seats ? 'seats' : a.like !== b.like ? 'like' : a.total !== b.total ? 'total' : 'order';
        if (w !== e.by || (w === 'seats' && a.seats > b.seats) || (w === 'like' && a.like < b.like) || (w === 'total' && a.total > b.total)) bad.push(`${e.cz} ${w}/${e.by}`); }
      if (st.round !== last && st.cz.president) { last = st.round; for (const cz of SE) for (const s of S) {
        const p = CG.seatPlan(st, cz, s); if (p.first && p.by === 'only') pbad.push(`${cz} ${s} no reason for the place`);
        { const u = cl(st); u.noHold[s] = Object.assign({}, u.noHold[s], { [cz]: u.round }); const q = CG.seatPlan(u, cz, s); if (q.first && q.by === 'only') pbad.push(`${cz} ${s} barred: no reason for the place`); }
        if (p.holds || p.bar) continue; pn++;
        const t = cl(st), mv = (u, k) => { for (const x of p.need) u.P[s].tr[x.k] += (x.dir === 'up' ? 1 : -1) * (x.n - (x === k ? 1 : 0)); return u; };
        if (!CG.eligible(mv(cl(t)), cz, s)) pbad.push(`${cz} ${s} still out`);
        for (const x of p.need) if (CG.eligible(mv(cl(t), x), cz, s)) pbad.push(`${cz} ${s} too much`);
      } }
    }
  }
  ok(n > 20 && !bad.length, `${n} seats given out: the table's top leader got it, for the reason named ${JSON.stringify(by)} ${bad.slice(0, 3)}`);
  ok(pn > 100 && !pbad.length, `${pn} to-do lists are exactly enough ${pbad.slice(0, 4)}`);
  for (const cz of SE) ok(/lowest|highest/.test(Tl.slip ? Tl.slip(cz) : ''), `${X.czars[cz].name}: says that not fitting any more loses the seat`);
}
{ // the dotted line
  const st = CG.newGame(3, {}), col = {}, put = (id, s, z, d) => { col[id] = Object.assign(cl(Object.values(st.col)[0]), { id, owner: s, state: 'awake', loyal: 'zenith', bel: { zenith: z, dusk: d, verdant: 0, forge: 0 } }); };
  put('a', st.prio[0], 2, 2); put('b', st.prio[1], 4, 4); st.col = col;
  ok(CG.candidates(st).zenith.s === st.prio[1] && CG.candidates(st).dusk.s === st.prio[1], 'two on the dotted line: the one further from the middle leads');
}
if (process.argv.includes('--rules')) done();
(async () => {
  const H = require('./helpers'), b = await H.launch(), shot = process.env.SHOTS;
  await Promise.all([[390, 664, true], [1280, 800, false]].map(async ([w, h, m]) => {
    const pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m })).newPage(), errs = [], t = `${w}x${h}`, seen = {}; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(H.URL + '?seed=5'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); }); await pg.reload(); await pg.click('#tNew');
    const pic = async n => { if (shot) await pg.screenshot({ path: `${shot}/${n}-${t}.png` });
      // the same sheet on a phone held sideways: it fits across, and the button can be reached
      if (!m) { await pg.setViewportSize({ width: 844, height: 390 }); await pg.waitForTimeout(60); const q = await pg.evaluate(() => { const x = document.getElementById('mbox'), r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1 && x.scrollWidth <= x.clientWidth + 1; }); if (shot) await pg.screenshot({ path: `${shot}/${n}-844x390.png` }); if (!q) ok(0, `844x390: ${n} does not fit`); await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(60); } };
    const look = () => pg.evaluate(() => { const x = document.getElementById('mbox'), T = x.querySelector('.seatt'), W = document.documentElement.scrollWidth; return { h: (x.querySelector('h2') || {}).textContent, text: x.innerText, rows: T ? T.rows.length : 0, by: x.querySelectorAll('.seatt .by').length, plan: x.querySelectorAll('.plan .pl').length, grid: x.querySelectorAll('.seatg tr').length, cells: x.querySelectorAll('.seatg td').length, tags: x.querySelectorAll('.belmap .lead').length,
      // a solid line starts where that leader truly stands: inside the quarter it points to
      off: x.querySelector('.belmap .lead') && !x.querySelector('.belmap line.ln') ? 99 : [...x.querySelectorAll('.belmap line.ln')].filter(l => { const a = +l.getAttribute('x1'), b = +l.getAttribute('y1'), c = +l.getAttribute('x2'); return c ? Math.abs(a) <= Math.abs(b) || a * c < 0 : Math.abs(b) <= Math.abs(a); }).length, wide: x.scrollWidth > x.clientWidth + 1 || W > innerWidth }; });
    const t0 = Date.now();
    while (Date.now() - t0 < 200000 && !(seen.el && seen.gain && seen.sheet)) {
      const I = await H.info(pg); if (!I || I.over) break;
      if (I.modal) { const L = await look();
        if (/^Election: who/.test(L.h) && !seen.el) { seen.el = 1; await pic('election'); ok(L.tags === 4 && L.off === 0 && !/steps away/.test(L.text) && !L.wide, `${t}: who leads each side is on the picture: ${L.tags} names, no "steps away", ${L.off} drawn in a quarter they are not in`); }
        else if (/You are (?!President)/.test(L.h) && L.rows && !seen.gain) { seen.gain = 1; await pic('gain'); ok(L.rows === 5 && L.by === 1 && !/not lowest|appointed by/i.test(L.text) && !L.wide, `${t}: a seat you gain shows the table, with what decided it marked (${L.h})`); } }
      if (!I.modal && !I.busy && I.who === I.me && I.k === 'commit' && !seen.sheet) {
        seen.sheet = 1;
        for (const cz of ['energy', 'pitboss', 'admin', 'supply', 'president']) { await pg.evaluate(c => { const x = document.createElement('i'); x.dataset.a = 'czinfo'; x.dataset.cz = c; document.getElementById('app').appendChild(x); x.click(); x.remove(); }, cz); await pg.waitForTimeout(80); const L = await look(); await pic('seat-' + cz);
          ok((cz === 'president' || (L.rows === 5 && L.plan >= 1)) && !/not lowest/i.test(L.text) && !L.wide, `${t}: the ${cz} sheet ranks all four and says what you need (${L.rows} rows, ${L.plan} lines)`);
          if (cz === 'president') { await pg.click('#mbox [data-a=seats]'); await pg.waitForTimeout(200); const G = await look(); await pic('grid'); ok(G.grid === 6 && G.cells === 20 && !G.wide, `${t}: one table has every leader's place for every seat (${G.grid} rows, ${G.cells} places)`); }
          for (let i = 0; i < 4 && (await H.info(pg)).modal; i++) { await pg.evaluate(() => { const q = document.querySelector('[data-mb]'); if (q) q.click(); }); await pg.waitForTimeout(60); } }
        // made-up standings: you just lost the seat but fit; and two level at the bottom, where the order drawn at the start decides
        const odd = await pg.evaluate(() => { const st = window.__cg.st, keep = JSON.stringify([st.P.s0.tr, st.P.s1.tr, st.P.s2.tr, st.P.s3.tr, st.noHold, st.cz]), I = c => { const x = document.createElement('i'); x.dataset.a = 'czinfo'; x.dataset.cz = c; document.getElementById('app').appendChild(x); x.click(); x.remove(); return document.getElementById('mbox'); };
          const T = (s, z, d, v, f) => { st.P[s].tr = { zenith: z, dusk: d, verdant: v, forge: f }; }; T('s0', 3, 3, 5, 5); T('s1', 3, 4, 6, 9); T('s2', 8, 5, 7, 4); T('s3', 9, 6, 8, 6); st.cz.pitboss = null; st.cz.energy = 's1'; st.noHold = { s0: { energy: st.round } };
          const m = I('pitboss').querySelector('.seatt'), ticks = [...m.querySelectorAll('td.yes')].length, tied = [...m.querySelectorAll('td small')].filter(e => e.textContent === 'tied').length, order = /Order/.test(m.textContent), bar = I('energy').innerText;
          const k = JSON.parse(keep); ['s0', 's1', 's2', 's3'].forEach((s, i) => { st.P[s].tr = k[i]; }); st.noHold = k[4]; st.cz = k[5]; return { ticks, tied, order, bar }; });
        ok(odd.ticks === 2 && odd.tied === 2 && odd.order, `${t}: two level at the bottom are both marked tied, one gets the tick, and the order that decides is shown ${JSON.stringify([odd.ticks, odd.tied, odd.order])}`);
        ok(/wait/i.test(odd.bar) && !/undefined|You fit/.test(odd.bar), `${t}: just lost it: says to wait, and why you are not first`);
        for (let i = 0; i < 6 && (await H.info(pg)).modal; i++) { await pg.evaluate(() => { const q = document.querySelector('[data-mb]'); if (q) q.click(); }); await pg.waitForTimeout(60); }
        continue;
      }
      await H.move(pg, m && w <= 760); await pg.waitForTimeout(20);
    }
    ok(seen.el && seen.sheet && seen.gain, `${t}: saw them all ${JSON.stringify(seen)}`); ok(!errs.length, `${t}: no page errors ${errs.slice(0, 2)}`);
  }));
  await b.close(); done();
})();
