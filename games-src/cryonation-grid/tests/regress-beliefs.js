// Regression (Andy, 2026-12-22): people are not loyal to one leader for good. Each holds four beliefs (0 to 10), drawn
// as a shape; the middle of the shape is where they fall. Good trips and friends pull them; hurting a side makes others
// sorry for it; 5 or more is a zealot. The nearest line is their side, the other axis where they lean next. In an
// election (every 2 rounds) each votes for the leader closest to them, and you first see who leads each side and how far
// they stand from you. The crew's average distance changes a trip's roll. Whoever picks who gets hurt sees how far each leader stands from them, and the game says why a
// belief moved.   node tests/regress-beliefs.js [--engine]
const { CG, D, SEATS, play, checker } = require('./volcano-lib');
const { ok, done } = checker(), X = D, TR = X.TR, T = CG.tell || require('../tell.js');
const has = ['bel', 'centroid', 'pulled', 'votes', 'ballot', 'candidates', 'steps', 'mood', 'apart', 'hard'].every(k => typeof CG[k] === 'function');
ok(has, 'the engine knows beliefs'); if (!has) { done(); process.exit(1); }
const mk = (id, loyal, bel, owner) => ({ id, name: id + ' X', owner: owner || SEATS[0], spec: 'farmer', skill: 1, xp: 0, health: 2, state: 'awake', loyal, bel, lk: true, trait: 'none', rest: 0 });
const st0 = () => { const s = CG.newGame(3, {}); s.col = {}; s.ev = []; return s; }, B = (z, d, v, f) => ({ zenith: z, dusk: d, verdant: v, forge: f });
{ // the shape and its middle
  ok(CG.OPP.zenith === 'verdant' && CG.OPP.dusk === 'forge', 'Zenith is opposite Verdant, Dusk opposite Forge');
  const poly = b => { const p = [[0, b.zenith], [b.dusk, 0], [0, -b.verdant], [-b.forge, 0]]; let A = 0, x = 0, y = 0; p.forEach((q, i) => { const r = p[(i + 1) % 4], c = q[0] * r[1] - r[0] * q[1]; A += c; x += (q[0] + r[0]) * c; y += (q[1] + r[1]) * c; }); return [y / (3 * A), x / (3 * A)]; };
  const bad = [[7, 2, 1, 4], [1, 1, 9, 3], [5, 6, 4, 1]].filter(a => { const b = B(...a), p = poly(b), c = CG.centroid(b); return Math.hypot(p[0] - c[0], p[1] - c[1]) > 1e-9; });
  ok(!bad.length, 'the middle is the true centroid of the drawn shape');
  const s = st0(), v = CG.votes(s, mk('a', 'zenith', B(6, 1, 0, 3))); ok(v.first === 'zenith' && v.second === 'forge', 'first vote the nearest line, second the other axis');
}
{ // the vote: 2 to the closest leader, 1 to the next; candidates; every 2 rounds
  const s = st0(), [P, Q, R, Z] = SEATS; s.col = { a: mk('a', 'zenith', B(8, 0, 0, 0), P), b: mk('b', 'dusk', B(0, 8, 0, 0), Q), c: mk('c', 'verdant', B(0, 0, 8, 0), R), d: mk('d', 'forge', B(0, 0, 0, 8), Z), e: Object.assign(mk('e', 'dusk', B(0, 8, 0, 0), P), { state: 'dead' }) };
  const k = CG.candidates(s); ok(k.zenith.s === P && k.dusk.s === Q && k.verdant.s === R && k.forge.s === Z, 'each side is led by the leader deepest in its quarter');
  { const u = JSON.parse(JSON.stringify(s)); u.col.a.bel = B(2, 0, 0, 0); u.col.b.loyal = 'zenith'; u.col.b.bel = B(8, 7, 0, 0); ok(CG.candidates(u).zenith.s === P, 'far out but close to the diagonal does not lead: 2 along and none off beats 8 along and 7 off'); u.col.b.bel = B(8, 3, 0, 0); ok(CG.candidates(u).zenith.s === Q, 'further out leads when it is clear of the diagonal'); }
  ok(Math.abs(CG.steps(s.col.a.bel, s.col.c.bel) - 16) < 1e-9 && Math.abs(CG.steps(s.col.a.bel, s.col.b.bel) - Math.hypot(8, 8)) < 1e-9, 'distance is counted in steps: opposites 16, neighbours 11.3');
  s.col.f = mk('f', 'forge', B(1, 0, 0, 7), P); // P's own person, but closest to Z
  const b = CG.ballot(s), n = Object.values(b.votes).reduce((x, y) => x + y, 0); ok(b.who.f === Z && b.who.a === P, 'people vote for the closest leader, even against their own'); ok(n === 15 && b.votes[b.pres] === Math.max(...Object.values(b.votes)), `everyone awake gives 2 votes and 1, and the most votes wins (${JSON.stringify(b.votes)})`);
  ok(JSON.stringify(X.game.elections) === '[1,3,5,7,9]', 'an election every 2 rounds');
}
{ // a good trip pulls; a friend pulls harder; a zealot only listens to a friend
  const s = st0(), soft = mk('a', 'zenith', B(3, 0, 0, 2)), mate = mk('b', 'forge', B(1, 0, 2, 4)); s.col = { a: soft, b: mate };
  const w = CG.company(s, soft, [soft, mate]); ok(w && w.k === 'forge' && w.n === 1, 'a good trip pulls toward the side of who you went with');
  soft.pals = { b: 2 }; ok(CG.company(s, soft, [soft, mate]).n === 2, 'a friend pulls twice as hard');
  CG.pull(s, soft, 'forge', 2, 'a good trip to Vents with b, a friend'); ok(soft.loyal === 'forge' && s.ev.some(e => e.t === 'belief' && e.from === 'zenith' && e.to === 'forge'), 'enough pull and they change sides');
  const z = mk('z', 'zenith', B(6, 0, 0, 1)); s.col.z = z; ok(CG.hard(s, z) && !CG.company(s, z, [z, mate]), 'a zealot ignores a stranger'); z.pals = { b: 2 }; const y = CG.company(s, z, [z, mate]); ok(y && y.n === 1, 'and a friend moves a zealot by 1');
  const c = T.chain(s, SEATS[0], 'person', 'a').join(' '); ok(/a good trip to Vents with b/.test(c) && /left Zenith for Forge/.test(c), 'Why? tells what moved them, and that they changed sides');
}
{ // sorry for a hurt side: only those who lean its way, never a zealot
  const s = st0(); s.col = { a: mk('a', 'zenith', B(4, 0, 0, 3)), b: mk('b', 'zenith', B(6, 0, 0, 3), SEATS[1]), c: mk('c', 'zenith', B(4, 2, 0, 0), SEATS[2]) };
  CG.sorry(s, 'forge', 'x died'); ok(s.col.a.bel.forge === 4 && s.col.b.bel.forge === 3 && s.col.c.bel.forge === 0, 'someone who leans to a hurt side feels sorry; a zealot does not');
}
{ // trips: the average distance between everyone who goes, friends half
  const s = st0(); s.col = { a: mk('a', 'zenith', B(5, 0, 0, 0)), b: mk('b', 'verdant', B(0, 0, 5, 0)), c: mk('c', 'zenith', B(4, 0, 0, 0)), d: mk('d', 'zenith', B(5, 0, 0, 1)) };
  const m = CG.mood(s, ['a', 'b']), n = CG.mood(s, ['a', 'c']), q = CG.mood(s, ['a', 'b', 'c', 'd']);
  ok(m.d === 10 && m.n < 0 && n.n > 0, `people far apart argue, people close get along (${m.d}: ${m.n}, ${n.d}: ${n.n})`);
  ok(q.d > n.d && q.d < m.d && q.n > m.n, `a bigger crew goes by its average (${q.d} steps: ${q.n})`);
  s.col.a.pals = { b: 2 }; ok(CG.mood(s, ['a', 'b']).d === 5, 'friends count as half as far');
  s.col.b.owner = SEATS[1]; s.col.b.lk = false; s.col.a.pals = {}; ok(CG.mood(s, ['a', 'b'], SEATS[0]).n === 0, 'the odds don\'t give away a side you have not seen');
}
{ // leaders: how far they stand
  const s = st0(); s.col = { a: mk('a', 'zenith', B(5, 0, 0, 2)), b: mk('b', 'verdant', B(0, 2, 5, 0), SEATS[1]), c: mk('c', 'forge', B(2, 0, 0, 5), SEATS[2]) };
  ok(CG.apart(s, SEATS[0], SEATS[1]) === 2 && CG.gap(s, SEATS[0], SEATS[2]) < CG.gap(s, SEATS[0], SEATS[1]), 'the opposite side is far, a neighbour is nearer');
}
{ // over real games: the side always matches the shape, beliefs stay 0-10, sides do change but not wildly, rolls add up
  let bad = '', flips = 0, G = 12, hit = 0, far = [0, 0, 0], opt = [0, 0, 0], roll = '';
  for (let g = 1; g <= G; g++) play(g * 71 + 5, { before(st, who, a) {
    for (const c of Object.values(st.col)) { const b = CG.bel(st, c); if (TR.some(k => !(b[k] >= 0 && b[k] <= X.beliefs.max))) bad = 'out of range'; if (CG.sidesOf(b, c.loyal).first !== c.loyal) bad = 'side and shape differ'; }
    for (const e of st.ev || []) if (!e._b) { e._b = 1; if (e.t === 'belief') { if (!e.why) bad = 'no reason'; if (e.from !== e.to) flips++; } if (e.t === 'mission' && e.rolls && e.mood && e.sum !== e.rolls.reduce((x, r) => x + r.d + r.b, 0) + e.extra.reduce((x, r) => x + r.d, 0) + e.mood.n) roll = 'sum off'; }
    if (st.step.k === 'hit') { for (const o of st.step.opts) for (const x of o.split('.')) opt[CG.apart(st, who, x, who)]++; for (const x of a.to.split('.')) far[CG.apart(st, who, x, who)]++; hit++; }
  } });
  ok(!bad && !roll, `beliefs hold together through ${G} games${bad || roll ? ': ' + bad + roll : ''}`);
  ok(flips / G >= 6 && flips / G <= 32, `people change sides, not wildly (${(flips / G).toFixed(1)} a game)`);
  const r = i => far[i] / Math.max(1, opt[i]); ok(r(2) > r(0), `leaders hurt the far ones more (picked ${far.map((n, i) => Math.round(100 * r(i)) + '%').join(' / ')} near / between / far, ${hit} picks)`);
}
{ // an older save: people without beliefs
  const s = CG.newGame(9, {}); for (const c of Object.values(s.col)) delete c.bel; let n = 0; while (!s.over && n++ < 400) CG.applyInPlace(s, s.step.who, CG.botAction(s, s.step.who)); ok(!s.lastRefused, 'an older save plays on');
}
if (process.argv.includes('--engine')) done(); else (async () => {
  const H = require('./helpers'), b = await H.launch();
  for (const [w, h, m] of [[393, 672, true], [1280, 800, false]]) {
    const pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m })).newPage(), errs = [], t = `${w}x${h}`; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(H.URL + '?seed=5'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); }); await pg.reload(); await pg.click('#tNew');
    const seen = {}, t0 = Date.now(), close = () => pg.evaluate(() => { const q = document.querySelector('[data-mb]'); if (q) q.click(); });
    while (Date.now() - t0 < 150000 && !(seen.cands && seen.woke && seen.sheet && seen.cap && seen.stand)) {
      const I = await H.info(pg); if (!I || I.over) break;
      const f = await pg.evaluate(() => ({ cands: document.querySelectorAll('#mbox .cands>div').length === 4 && /steps away/.test(document.getElementById('mbox').textContent), woke: !!document.querySelector('#mbox .woke .bel.big'), cap: !!document.querySelector('.belcap .bel.big animate'), stand: [...document.querySelectorAll('.stand')].some(e => e.getClientRects().length) }));
      for (const k of Object.keys(f)) if (f[k]) seen[k] = 1;
      if (!I.modal && !I.busy && I.who === I.me && I.k === 'assign' && I.r >= 2 && !seen.sheet) {
        await pg.click('[data-a=belmap]'); const dots = await pg.evaluate(() => document.querySelectorAll('.belmap g[data-a=bel]').length); await pg.click('.belmap g[data-a=bel] circle', { force: true }); await pg.waitForTimeout(150); await close(); await pg.waitForTimeout(300);
        const s = await pg.evaluate(() => { const e = document.querySelector('.belbox .bel.big'), r = e && e.getBoundingClientRect(), x = document.getElementById('mbox'); return e && { in: r.left >= 0 && r.right <= innerWidth, w: r.width, votes: /Would vote for .* steps away/.test(x.textContent), why: !!x.querySelector('[data-a=why],.whyb') }; });
        seen.sheet = dots > 2 && s && s.in && s.w > 150 && s.votes && s.why ? 1 : 0; ok(seen.sheet, `${t}: the compass shows your people, and a tap opens one's shape, votes and Why? (${dots} dots, ${JSON.stringify(s)})`); if (!seen.sheet) seen.sheet = 2; await close();
      }
      await H.move(pg, m); await pg.waitForTimeout(30);
    }
    ok(seen.cands, `${t}: before the count you see who leads each side and how far they stand from you`); ok(seen.woke, `${t}: a shape shows when someone wakes`); ok(seen.cap, `${t}: changing sides is shown, the shape moving`); ok(seen.stand, `${t}: who gets hurt shows how far each leader stands`); ok(!errs.length, `${t}: no page errors ${errs.slice(0, 2).join(' | ')}`);
  }
  await b.close(); done();
})();
