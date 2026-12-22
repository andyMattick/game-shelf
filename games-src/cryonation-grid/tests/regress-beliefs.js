// Regression (Andy, 2026-12-22): people are not loyal to one leader for good. Each holds four beliefs (0 to 10), drawn
// as a shape; the middle of the shape is where they fall. Good trips and friends pull them; hurting a side makes others
// sorry for it; 5 or more is a zealot. The nearest line is their first vote, the other axis their second. Opposites
// argue on a trip. Whoever picks who gets hurt sees how far each leader stands from them, and the game says why a
// belief moved.   node tests/regress-beliefs.js [--engine]
const { CG, D, SEATS, play, checker } = require('./volcano-lib');
const { ok, done } = checker(), X = D, TR = X.TR, T = CG.tell || require('../tell.js');
const has = ['bel', 'centroid', 'pulled', 'votes', 'ballots', 'mood', 'apart', 'hard'].every(k => typeof CG[k] === 'function');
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
{ // votes 2 and 1
  const s = st0(); s.col = { a: mk('a', 'zenith', B(6, 1, 0, 3)), b: mk('b', 'forge', B(2, 0, 1, 5)), c: Object.assign(mk('c', 'dusk', B(0, 5, 1, 1)), { state: 'dead' }) };
  const n = CG.ballots(s); ok(n.zenith === 3 && n.forge === 3 && !n.dusk && !n.verdant, `everyone awake gives 2 votes and 1 (${JSON.stringify(n)})`);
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
{ // trips: opposites argue, friends don't, one side gets along
  const s = st0(); s.col = { a: mk('a', 'zenith', B(4, 0, 0, 1)), b: mk('b', 'verdant', B(0, 1, 4, 0)), c: mk('c', 'zenith', B(4, 0, 0, 1)), d: mk('d', 'forge', B(0, 0, 1, 4)) };
  ok(CG.mood(s, ['a', 'b']).n === -X.beliefs.argue && CG.mood(s, ['a', 'c']).n === X.beliefs.agree && CG.mood(s, ['a', 'd']).n === 0, 'opposites argue, one side gets along, neighbours are neither');
  s.col.a.pals = { b: 2 }; ok(CG.mood(s, ['a', 'b']).n === 0, 'friends from opposite sides don\'t argue');
  s.col.b.owner = SEATS[1]; s.col.b.lk = false; s.col.a.pals = {}; ok(CG.mood(s, ['a', 'b'], SEATS[0]).n === 0, 'the odds don\'t give away a side you have not seen');
}
{ // leaders: how far they stand
  const s = st0(); s.col = { a: mk('a', 'zenith', B(5, 0, 0, 2)), b: mk('b', 'verdant', B(0, 2, 5, 0), SEATS[1]), c: mk('c', 'forge', B(2, 0, 0, 5), SEATS[2]) };
  ok(CG.apart(s, SEATS[0], SEATS[1]) === 2 && CG.apart(s, SEATS[0], SEATS[2]) === 0, 'the opposite quarter is far, your own is near');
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
    while (Date.now() - t0 < 150000 && !(seen.woke && seen.sheet && seen.cap && seen.stand)) {
      const I = await H.info(pg); if (!I || I.over) break;
      const f = await pg.evaluate(() => ({ woke: !!document.querySelector('#mbox .woke .bel.big'), cap: !!document.querySelector('.belcap .bel.big animate'), stand: [...document.querySelectorAll('.stand')].some(e => e.getClientRects().length) }));
      for (const k of Object.keys(f)) if (f[k]) seen[k] = 1;
      if (!I.modal && !I.busy && I.who === I.me && I.k === 'assign' && I.r >= 2 && !seen.sheet) {
        await pg.click('[data-a=belmap]'); const dots = await pg.evaluate(() => document.querySelectorAll('.belmap g[data-a=bel]').length); await pg.click('.belmap g[data-a=bel] circle', { force: true }); await pg.waitForTimeout(150); await close(); await pg.waitForTimeout(300);
        const s = await pg.evaluate(() => { const e = document.querySelector('.belbox .bel.big'), r = e && e.getBoundingClientRect(), x = document.getElementById('mbox'); return e && { in: r.left >= 0 && r.right <= innerWidth, w: r.width, votes: /Votes: 2/.test(x.textContent), why: !!x.querySelector('[data-a=why],.whyb') }; });
        seen.sheet = dots > 2 && s && s.in && s.w > 150 && s.votes && s.why ? 1 : 0; ok(seen.sheet, `${t}: the compass shows your people, and a tap opens one's shape, votes and Why? (${dots} dots, ${JSON.stringify(s)})`); if (!seen.sheet) seen.sheet = 2; await close();
      }
      await H.move(pg, m); await pg.waitForTimeout(30);
    }
    ok(seen.woke, `${t}: a shape shows when someone wakes`); ok(seen.cap, `${t}: changing sides is shown, the shape moving`); ok(seen.stand, `${t}: who gets hurt shows how far each leader stands`); ok(!errs.length, `${t}: no page errors ${errs.slice(0, 2).join(' | ')}`);
  }
  await b.close(); done();
})();
