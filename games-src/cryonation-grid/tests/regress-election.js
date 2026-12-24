// Regression (Andy, 2026-12-24): "the players should not be the one running for president. What we should be doing is looking at our
// people and putting up our best blue, red, green, whatever... all of the people then vote when they're closest to those people, not
// necessarily to me... We are electing President Jim, who happens to be on Andy's colony." "I don't want you picking who's running
// for red. I want to be picking who's running for red. I might pick a more moderate to try to go across, or a more zealot." And the
// average of a leader's people: "we're only allowed to be mean to people if they are the farthest away from us... I can only pick
// the 2 people that I like the least."
//   1. before each election every leader puts up any one of their own people, all at the same time, unseen until the count
//   2. everybody votes by steps to the person running, not to a leader; the winner's side rules; the leader they live with is President
//   3. if the President dies, the next in the vote takes over
//   4. whoever hurts, blames or sabotages picks from the two leaders farthest away; the closest is safe
//   5. on screen: you pick from all your people, the map shows them, the sheets name the people
//   node tests/regress-election.js   (rules only: --rules)
const { CG, D: X, SEATS } = require('./volcano-lib'), Tl = CG.tell || require('../tell.js'), fails = [];
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const done = () => { console.log(fails.length ? `FAIL: ${fails.length}` : 'ok: election'); process.exit(fails.length ? 1 : 0); };
const N = x => Math.round(x * 10) / 10, cl = o => JSON.parse(JSON.stringify(o));
{
  let el = 0, noms = 0, bad = [], mean = 0, mbad = [], heirs = 0, kinds = {}, forced = 0;
  for (let g = 0; g < 10; g++) {
    let st = CG.newGame(700 + g * 31, {}), i = 0;
    while (!st.over && st.step && i++ < 9000) {
      const sp = st.step, who = sp.who;
      if (sp.k === 'nominate') { noms++; if (!CG.together(st)) bad.push('not at the same time'); const mine = CG.awake(st, who).map(c => c.id).sort().join(); if (sp.opts.slice().sort().join() !== mine) bad.push('not all of your people'); }
      const foe = CG.foes && CG.foes(st, who), three = SEATS.filter(s => s !== who).sort((a, b) => N(CG.gap(st, who, a, who)) - N(CG.gap(st, who, b, who)));
      const near = three[0], clear = N(CG.gap(st, who, three[0], who)) < N(CG.gap(st, who, three[1], who));
      if (['hit', 'reply'].includes(sp.k) && !sp.gift) { mean++; if (sp.opts.length === 1) forced++; if (clear && sp.opts.some(o => o.split('.').includes(near))) mbad.push(`${sp.k} the closest`); if (!foe) mbad.push('no rule'); }
      if (sp.k === 'hurt' && clear && sp.pool.some(c => st.col[c].owner === near) && sp.pool.some(c => st.col[c].owner !== near)) mbad.push('hurt the closest');
      const a = CG.botAction(st, who);
      if (sp.k === 'sabotage' && clear) { const b = Object.values(st.B).find(b => b.owner === near); if (b) { const t = CG.apply(cl(st), who, { type: 'sabotage', iid: b.iid }); if (!t.lastRefused) mbad.push('sabotage the closest'); } }
      st = CG.apply(st, who, a); if (st.lastRefused) { bad.push('bot refused: ' + st.lastRefused.why); break; }
      for (const e of st.ev || []) if (e.t === 'election') {
        el++; if (!e.run) { bad.push('nobody ran'); continue; }
        for (const s of SEATS) { const c = e.run[s] && st.col[e.run[s].cid]; if (!c || c.owner !== s) { bad.push('not their own person'); continue; } const v = e.book.find(v => v.id === c.id); if (!v || Math.hypot(v.p[0] - e.at[s][0], v.p[1] - e.at[s][1]) > .1) bad.push('does not stand where the person stands'); kinds[e.run[s].k] = 1 + (kinds[e.run[s].k] || 0); }
        for (const v of e.book) { const l = SEATS.filter(s => !v.no.includes(s)).sort((a, b) => v.d[a] - v.d[b])[0]; if (l && v.d[v.v[0]] !== v.d[l]) bad.push('a vote not for the closest'); }
        if (e.fac !== e.run[e.s].k || st.cz.president !== e.s || !st.pres || st.pres.cid !== e.run[e.s].cid) bad.push('the wrong side or leader rules');
      }
    }
  }
  ok(el >= 50 && noms >= 200 && !bad.length, `${el} elections, ${noms} picks: everybody puts up one of their own, votes go to the closest person ${JSON.stringify(kinds)} ${[...new Set(bad)].slice(0, 4)}`);
  ok(mean > 80 && !mbad.length, `${mean} times somebody was hurt by the Volcano or HALCYON: never the closest leader (${forced} with only one way) ${[...new Set(mbad)].slice(0, 4)}`);
}
{ // the President dies: second place takes over
  let st = CG.newGame(5, {}), i = 0; while (st.round < 2 && i++ < 900) st = CG.apply(st, st.step.who, CG.botAction(st, st.step.who));
  while (!st.over && st.step && st.todo.indexOf('seats') < 0 && i++ < 1800) st = CG.apply(st, st.step.who, CG.botAction(st, st.step.who));
  const two = st.pres && st.pres.line && st.pres.line[1]; if (st.pres) st.col[st.pres.cid].state = 'dead';
  const r = st.round; while (!st.over && st.round < r + 1 && i++ < 2700) st = CG.apply(st, st.step.who, CG.botAction(st, st.step.who));
  if (two && st.cz.president !== two.s) { while (!st.over && st.todo.indexOf('seats') >= 0 && i++ < 2800) st = CG.apply(st, st.step.who, CG.botAction(st, st.step.who)); }
  ok(two && (st.pres.cid === two.cid || X.game.elections.includes(st.round)), 'the President dies: whoever came second in the vote takes over');
}
if (process.argv.includes('--rules')) done();
(async () => {
  const H = require('./helpers'), b = await H.launch(), shot = process.env.SHOTS;
  await Promise.all([[390, 664, true], [1280, 800, false]].map(async ([w, h, m]) => {
    const pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m })).newPage(), errs = [], t = `${w}x${h}`, seen = {}; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(H.URL + '?seed=5'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); }); await pg.reload(); await pg.click('#tNew');
    const pic = async n => { if (shot) await pg.screenshot({ path: `${shot}/${n}-${t}.png` }); }, t0 = Date.now();
    while (Date.now() - t0 < 90000 && !(seen.pick && seen.run && seen.count && seen.safe)) {
      const I = await H.info(pg); if (!I || I.over) break;
      if (I.modal) { const L = await pg.evaluate(() => { const x = document.getElementById('mbox'); return { h: (x.querySelector('h2') || {}).textContent, text: x.innerText, wide: x.scrollWidth > x.clientWidth + 1, names: x.querySelectorAll('.runs .rn').length }; });
        if (/who is running/i.test(L.h) && !seen.run) { seen.run = 1; await pic('running'); ok(L.names === 4 && !L.wide && !/undefined|steps away/.test(L.text), `${t}: the four people running are shown, with whose they are`); }
        else if (/^(★ )?President \w+/.test(L.h) && !seen.count) { seen.count = 1; await pic('count'); ok(!L.wide && !/undefined/.test(L.text) && /colony/.test(L.text), `${t}: the count names the person who won, and whose colony they live in (${L.h})`); } }
      if (!I.modal && !I.busy && I.who === I.me && I.k === 'nominate' && !seen.pick) {
        seen.pick = 1; await pg.waitForTimeout(200); await pic('pick0');
        const o = await pg.evaluate(() => { const st = window.__cg.st, n = Object.values(st.col).filter(c => c.owner === st.player && c.state === 'awake').length; return { n, rows: document.querySelectorAll('[data-a=runsel]').length }; });
        ok(o.rows >= o.n, `${t}: every one of your ${o.n} people can be put up (${o.rows} to tap)`);
        const q = await pg.$$('[data-a=runsel]'); if (q[2]) await q[2].click(); await pg.waitForTimeout(120); await pic('pick1');
        const p = await pg.evaluate(() => { const g = document.querySelector('[data-a=rungo]'), r = g && g.getBoundingClientRect(); return g && { t: g.textContent, in: r.bottom <= innerHeight && r.right <= innerWidth }; }); ok(p && /Put up \w+/.test(p.t), `${t}: then one button puts them up: ${p && p.t}`);
      }
      if (!I.modal && !I.busy && seen.count && !seen.safe) { seen.safe = 1; await pg.evaluate(() => { const x = document.createElement('i'); x.dataset.a = 'ldrs'; document.getElementById('app').appendChild(x); x.click(); x.remove(); }); await pg.waitForTimeout(100); await pic('leaders'); ok(await pg.evaluate(() => /can't hurt/.test(document.getElementById('mbox').innerText)), `${t}: where the leaders stand says who you can't hurt, and who can't hurt you`); continue; }
      await H.move(pg, m); await pg.waitForTimeout(20);
    }
    ok(seen.pick && seen.run && seen.count && seen.safe, `${t}: saw them all ${JSON.stringify(seen)}`); ok(!errs.length, `${t}: no page errors ${errs.slice(0, 2)}`);
  }));
  await b.close(); done();
})();
