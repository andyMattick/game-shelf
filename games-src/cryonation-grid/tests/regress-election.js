// Regression (Andy, 2026-12-24): "the players should not be the one running for president. What we should be doing is looking at our
// people and putting up our best blue, red, green, whatever... all of the people then vote when they're closest to those people, not
// necessarily to me... We are electing President Jim, who happens to be on Andy's colony." "I don't want you picking who's running
// for red. I want to be picking who's running for red. I might pick a more moderate to try to go across, or a more zealot." And the
// average of a leader's people: "we're only allowed to be mean to people if they are the farthest away from us... I can only pick
// the 2 people that I like the least."
// And: "we'll start with the 16 candidates... cutting it down to the top 8, and then we lose the bottom 4, and then the bottom 2, and we're
// left with the last one... we could show the results... even in the top 2 it could be where they're both my candidates."
//   1. before each election every leader picks one of their own people for each side they have, all at the same time, unseen until the count
//   2. everybody votes by steps to the people running, not to leaders; the lower half goes out each time: 16, 8, 4, 2, 1; the winner's side rules; the leader they live with is President
//   3. if the President dies, the next in the vote takes over
//   4. whoever hurts, blames or sabotages picks from the two leaders farthest away; the closest is safe
//   And (same day): "I also can't make negative effects on people who have the same faction as I do... I've got to have other option first, and
//   ultimately I guess I can hurt them, but it's going to push them away, even if they were zealots. That would flip someone":
//   hurting somebody of your own side turns them to the opposite side, zealot or not; others are offered, and hit, first
//   5. on screen: you pick from all your people, the map shows them, the sheets name the people
//   node tests/regress-election.js   (rules only: --rules)
const { CG, D: X, SEATS } = require('./volcano-lib'), Tl = CG.tell || require('../tell.js'), fails = [];
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const done = () => { console.log(fails.length ? `FAIL: ${fails.length}` : 'ok: election'); process.exit(fails.length ? 1 : 0); };
const N = x => Math.round(x * 10) / 10, cl = o => JSON.parse(JSON.stringify(o));
{
  let el = 0, noms = 0, bad = [], mean = 0, mbad = [], heirs = 0, kinds = {}, wins = {}, size = {}, same = 0, forced = 0;
  for (let g = 0; g < 10; g++) {
    let st = CG.newGame(700 + g * 31, {}), i = 0;
    while (!st.over && st.step && i++ < 9000) {
      const sp = st.step, who = sp.who;
      if (sp.k === 'nominate') { noms++; if (!CG.together(st)) bad.push('not at the same time'); const mine = CG.awake(st, who).map(c => c.id).sort().join(); if (Object.values(sp.opts).flat().sort().join() !== mine || Object.keys(sp.opts).some(k => sp.opts[k].some(id => st.col[id].loyal !== k))) bad.push('not all of your people'); }
      const foe = CG.foes && CG.foes(st, who), three = SEATS.filter(s => s !== who).sort((a, b) => N(CG.gap(st, who, a, who)) - N(CG.gap(st, who, b, who)));
      const near = three[0], clear = N(CG.gap(st, who, three[0], who)) < N(CG.gap(st, who, three[1], who));
      if (['hit', 'reply'].includes(sp.k) && !sp.gift) { mean++; if (sp.opts.length === 1) forced++; if (clear && sp.opts.some(o => o.split('.').includes(near))) mbad.push(`${sp.k} the closest`); if (!foe) mbad.push('no rule'); }
      if (sp.k === 'hurt' && clear && sp.pool.some(c => st.col[c].owner === near) && sp.pool.some(c => st.col[c].owner !== near)) mbad.push('hurt the closest');
      if (sp.k === 'punish' && clear && sp[sp.opts[0]] === near && sp.opts.length < 2) mbad.push('blame the closest');
      if (sp.k === 'punish' && clear && sp.opts.length > 1 && sp.opts.some(o => sp[o] === near) && !sp.opts.some(o => sp[o] === who || sp[o] === near && sp.low === sp.high)) mbad.push('may blame the closest');
      const a = CG.botAction(st, who);
      if (sp.k === 'sabotage' && clear) { const b = Object.values(st.B).find(b => b.owner === near); if (b) { const t = CG.apply(cl(st), who, { type: 'sabotage', iid: b.iid }); if (!t.lastRefused) mbad.push('sabotage the closest'); } }
      st = CG.apply(st, who, a); if (st.lastRefused) { bad.push('bot refused: ' + st.lastRefused.why); break; }
      for (const e of st.ev || []) if (e.t === 'election') {
        el++; if (!e.run) { bad.push('nobody ran'); continue; }
        size[e.run.length] = 1 + (size[e.run.length] || 0); const R = Object.fromEntries(e.run.map(c => [c.cid, c]));
        for (const c of e.run) { const q = st.col[c.cid], v = e.book.find(v => v.id === c.cid); if (!q || q.owner !== c.s) bad.push('not their own person'); if (!v || Math.hypot(v.p[0] - c.at[0], v.p[1] - c.at[1]) > .1) bad.push('does not stand where the person stands'); }
        // count every round again by hand
        let left = e.run.slice(); for (const g of e.stages) {
          const n = Object.fromEntries(left.map(c => [c.cid, 0])), ds = [];
          for (const v of e.book) { const l = left.filter(c => !X.beliefs.axes.some(([x, y], i) => (v.h.includes(x) && c.at[i] < 0) || (v.h.includes(y) && c.at[i] > 0))).map(c => ({ c, d: N(Math.hypot(v.p[0] - c.at[0], v.p[1] - c.at[1]) + X.greed.step * e.greed[c.s]) })).sort((a, b) => a.d - b.d || a.c.r - b.c.r); if (l[0]) n[l[0].c.cid] += 2; if (l[1]) n[l[1].c.cid] += 1; }
          if (left.some(c => n[c.cid] !== g.votes[c.cid])) bad.push('a count is off');
          const keep = left.length > 8 ? 8 : left.length > 4 ? 4 : left.length > 2 ? 2 : 1, inn = left.filter(c => !g.out.includes(c.cid)); if (inn.length !== keep || Math.min(...inn.map(c => n[c.cid])) < Math.max(...g.out.map(id => n[id]))) bad.push('the wrong half went out'); left = inn;
        }
        if (left.length !== 1 || left[0].cid !== e.win) bad.push('the wrong one won'); if (e.rank.length !== e.run.length) bad.push('the order'); if (R[e.rank[0]].s === R[e.rank[1]].s) same++; kinds[e.fac] = 1 + (kinds[e.fac] || 0); wins[st.P[e.s].lead] = 1 + (wins[st.P[e.s].lead] || 0);
        if (e.fac !== R[e.win].k || e.s !== R[e.win].s || st.cz.president !== e.s || !st.pres || st.pres.cid !== e.win) bad.push('the wrong side or leader rules');
      }
    }
  }
  ok(el >= 50 && noms >= 200 && !bad.length, `${el} elections, ${noms} picks: everybody puts up one of their own, votes go to the closest people, half go out each time. Ran: ${JSON.stringify(size)}, won: ${JSON.stringify(kinds)}, ${JSON.stringify(wins)}, both finalists from one colony ${same} times ${[...new Set(bad)].slice(0, 4)}`);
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
{ // you hurt one of your own side
  const st = CG.newGame(8, {}), me = SEATS[0], o = SEATS[1], mk = (id, owner, loyal, n) => { st.col[id] = Object.assign(cl(Object.values(st.col)[0]), { id, name: id + ' X', owner, loyal, state: 'awake', health: 2, bel: Object.assign({ zenith: 0, dusk: 0, verdant: 0, forge: 0 }, { [loyal]: n, dusk: 1 }), hist: [] }); };
  st.col = Object.fromEntries([Object.entries(st.col)[0]]); mk('m1', me, 'verdant', 6); mk('m2', me, 'verdant', 6); mk('z', o, 'verdant', 8); mk('w', o, 'zenith', 4); mk('q', SEATS[2], 'forge', 4); mk('q2', SEATS[3], 'dusk', 4); delete st.col[Object.keys(st.col)[0]];
  st.cz.pitboss = me; st.step = { k: 'hurt', who: me, mid: null, pool: ['w', 'z'] }; const a = CG.apply(cl(st), me, { type: 'hurt', cid: 'z' }), b = CG.apply(cl(st), me, { type: 'hurt', cid: 'w' });
  ok(CG.sideOf && CG.sideOf(st, me) === 'verdant' && a.col.z.loyal === 'zenith' && a.col.z.bel.zenith >= 8 && a.ev.some(e => e.t === 'belief' && e.cid === 'z' && e.away), 'a zealot of your own side you pick to be hurt flips to the opposite side');
  ok(b.col.w.loyal === 'zenith' && !b.ev.some(e => e.away), 'somebody from another side does not');
  ok(CG.botAction(st, me).cid === 'w', 'a bot picks somebody from another side first');
}
{ // Andy (2026-12-24): "I like the likes you less, but if there are other people on the mission who would move, mention them too? Maybe the
  // top 3 reactions?": each choice says who else would move, at most 3 lines, and what it says is what happens
  let n = 0, trip = 0, moved = 0, bad = {}; const put = (k, x) => { (bad[k] = bad[k] || []).push(x); };
  for (let g = 0; g < 16 && CG.reactions; g++) { const st = CG.newGame(700 + g, {}); let i = 0; while (!st.over && i++ < 9000) { const sp = st.step, who = sp.who;
    if (sp.k === 'hurt') for (const cid of sp.pool) { n++; const l = CG.reactions(st, who, cid), nx = CG.preview(st, who, { type: 'hurt', cid }), mv = nx.ev.filter(e => e.t === 'belief');
      if (!l.length || l.length > 3) put('count', l.length);
      if (st.col[cid].owner !== who && !l.some(x => x.t === 'rel' && x.s === st.col[cid].owner)) put('their leader is left out', cid);
      for (const x of l.filter(x => x.cid)) { moved++; if (!CG.knows(st, st.col[x.cid], who)) put('told about somebody nobody has read', x.cid); const e = mv.find(e => e.cid === x.cid); if (!e || e.to !== x.to || e.from !== x.from) put('not what happens', x.cid); if (x.trip) trip++; }
      if (l.length < 3) for (const e of mv) if (CG.knows(st, st.col[e.cid], who) && !l.some(x => x.cid === e.cid)) put('somebody left out', e.cid);
      // whoever was on the trip feels it first
      for (const e of mv.filter(e => e.sorry)) { const on = c => (st.plan[c.owner] || {})[c.id] === 'm:' + sp.mid, c = st.col[e.cid]; if (!on(c) && CG.awake(st, c.owner).some(o => o.id !== c.id && on(o) && o.id !== cid && CG.wouldPity(st, o, st.col[cid].loyal))) put('somebody at home moved before the crew', e.cid); }
    }
    CG.applyInPlace(st, who, CG.botAction(st, who)); } }
  ok(n > 40 && trip > 5 && !Object.keys(bad).length, `an accident choice says the top 3 reactions, and they come true (${n} choices, ${moved} people moved, ${trip} of them on the trip) ${JSON.stringify(Object.fromEntries(Object.entries(bad).map(([k, v]) => [k, v.length])))}`);
}
{ // the Volcano's hurt lands on the other sides first
  let own = 0, free = 0, n = 0; for (let g = 0; g < 12; g++) { let st = CG.newGame(300 + g, {}), i = 0; while (!st.over && i++ < 9000) { const p = st, sp = st.step; st = CG.apply(st, sp.who, CG.botAction(st, sp.who)); if ((sp.k === 'hit' || sp.k === 'reply') && CG.sideOf) { const k = CG.sideOf(p, sp.who), H = (st.ev || []).filter(e => e.t === 'hitfx' && (e.what === 'hurt' || e.what === 'confined')); for (const e of H) { n++; const c = p.col[e.cid]; if (c.loyal === k) { own++; const hit = H.map(x => x.cid); if (CG.awake(p, c.owner).some(x => x.health === 2 && x.loyal !== k && !hit.includes(x.id))) free++; } } } } }
  ok(n > 10 && !free, `the Volcano and HALCYON hurt the President's leader's own side only when nobody else is left (${n} people, ${own} of them)`);
}
{ // found by the first-time-player check: a guess at a vote is never told as if it were known, and the default pick has the most voters near
  const src = require('fs').readFileSync(__dirname + '/../tell.js', 'utf8') + require('fs').readFileSync(__dirname + '/../ui.js', 'utf8'); ok(!/same people ran again|If we voted now/.test(src), 'no guess at who would win the next vote');
  let st = CG.newGame(5, {}), i = 0, bad = 0, n = 0; while (st.round < 4 && i++ < 3000) { if (st.step.k === 'nominate' && CG.nearVoters) for (const k of Object.keys(st.step.opts)) { n++; const g = CG.bestRun(st, st.step.who, k), m = Math.max(...st.step.opts[k].map(id => CG.nearVoters(st, id, st.step.who))); if (CG.nearVoters(st, g, st.step.who) !== m) bad++; } st = CG.apply(st, st.step.who, CG.botAction(st, st.step.who)); }
  ok(n > 20 && !bad, `the first person marked has the most voters near (${n})`);
  ok(st.vote && st.vote.r === 3 && st.vote.run.length > 7 && st.vote.win === st.pres.line[0].cid, 'the last vote is kept, to look back at');
}
if (process.argv.includes('--rules')) done();
(async () => {
  const H = require('./helpers'), b = await H.launch(), shot = process.env.SHOTS;
  await Promise.all([[390, 664, true], [1280, 800, false]].map(async ([w, h, m]) => {
    const pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m })).newPage(), errs = [], t = `${w}x${h}`, seen = {}; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', q => { if (q.type() === 'error' && !/Failed to load/.test(q.text())) errs.push(q.text()); });
    await pg.goto(H.URL + '?seed=5'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); }); await pg.reload(); await pg.click('#tNew');
    const pic = async n => { if (shot) await pg.screenshot({ path: `${shot}/${n}-${t}.png` }); }, t0 = Date.now();
    while (Date.now() - t0 < 90000 && !(seen.pick && seen.run && seen.count && seen.safe)) {
      const I = await H.info(pg); if (!I || I.over) break;
      if (I.modal) { const L = await pg.evaluate(() => { const x = document.getElementById('mbox'); return { h: (x.querySelector('h2') || {}).textContent, text: x.innerText, wide: x.scrollWidth > x.clientWidth + 1, names: x.querySelectorAll('.runs .rn').length }; });
        if (/people run/i.test(L.h) && !seen.run) { seen.run = 1; await pic('running'); ok(L.names >= 8 && !L.wide && !/undefined|steps away/.test(L.text), `${t}: everybody running is on the board, with how far they got (${L.names})`); }
        else if (/^The votes are in/.test(L.h) && !seen.count) { seen.count = 1; await pic('count'); ok(!L.wide && !/undefined/.test(L.text) && /colony/.test(L.text), `${t}: the count ends with the person who won, whose colony they live in, and how your own people did`); ok(/President \w+/.test(L.text) && /Your people/.test(L.text) && L.text.indexOf('Out first') < L.text.indexOf('President '), `${t}: the winner comes last, not in the headline`); } }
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
