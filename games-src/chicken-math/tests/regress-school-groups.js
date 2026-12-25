// Regression (red first): chick school in groups, with more lessons.
// Andy, Dec 21, 2026: "chick school seems to only teach mothering and guarding" and "some of the interface is a little
// clunky, like having to click every chick at the training school". Before: a pullet's only lesson was Motherly, a
// cockerel's Guard, and each lesson was a tap on each chick's own card.
// The rules this test holds the game to:
//   1. Seven lessons (CM.LESSONS), one a bird: pullets Motherly, Show manners, Good forager, Brave; cockerels Guard,
//      Gentle, Show strut. { t: 'school', what: 'train', lesson, ids } teaches many at once; with no lesson named a
//      pullet still learns to mother and a cockerel to guard (older saves and tests).
//   2. Each lesson does one thing you can see:
//      Show manners: a judge's die of 1 or 2 counts as 3 for her (CM.ringScore). Show strut: +1 show score.
//      Good forager: half a share of feed in Spring, Summer and Fall (a full share in Winter).
//      Brave: no longer Timid or an Escape artist, and never bolts from a run, even a flighty Leghorn (CM.bolts).
//      Gentle: never Bossy, and a bossy hen in his coop can't boss the others (they keep their hearts).
//   3. A lesson for the wrong sex, or a second lesson, is refused with a reason.
//   4. On screen: tapping the school opens one screen with every chick, checkboxes, "Sex all" and "Vaccinate all" with
//      the cost as a sum first ("7 chicks × $1 = $7"), and each lesson for all the picked pullets or cockerels.
// node tests/regress-school-groups.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8827/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.message || e)); } };
function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
function night(st) { const t0 = st.t; let n = 0; while (st.t === t0 && !st.over && n++ < 2000) { const pid = CM.actor(st); if (pid === 0) { const F = st.farms[0]; F.next = null; F.dens = []; F.cash = Math.max(F.cash, 200); F.feed = Math.max(F.feed, 12); st = CM.apply(st, 0, { t: 'end', skip: [] }); } else st = CM.apply(st, pid, Bot.act(st, pid)); } return toMe(st); }
let nid = 0;
const bird = (st, F, o) => { st.nid++; const b = Object.assign({ id: st.nid, nm: 'B' + (++nid), b: 'red', s: 'c', a: 0, h: CM.key(0, 0), c: 2, q: ['early'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came']], eg: 0, rb: [], pt: -9 }, o); F.birds.push(b); return b; };
function setup(seed) {
  const st = toMe(CM.newGame(seed, { farms: 2, years: 3 })), F = st.farms[0];
  F.cash = 300; F.lot[CM.key(0, 5)] = { k: 'shed', lock: 0 }; F.feed = 8;
  F.lot[CM.key(0, 0)] = { k: 'brooder', lock: 0 }; F.lot[CM.key(0, 1)] = { k: 'school' };
  return st;
}
const train = (st, lesson, ids) => { const a = { t: 'school', what: 'train', lesson, ids }; const why = CM.check(st, 0, a); if (why) throw new Error(`${lesson}: ${why}`); return CM.apply(st, 0, a); };
const find = (st, id) => st.farms[0].birds.find(b => b.id === id);

tryIt('the lessons', () => {
  if (!CM.LESSONS) { fail('no CM.LESSONS: chick school only teaches mothering and guarding'); return; }
  const want = { h: ['mother', 'manners', 'forager', 'brave'], r: ['guard', 'gentle', 'strut'] };
  for (const sx in want) for (const k of want[sx]) { const L = CM.LESSONS[k]; if (!L) fail(`no lesson "${k}"`); else if (L.sx !== sx) fail(`lesson ${k} is for ${L.sx}, expected ${sx}`); else ok(`${sx === 'h' ? 'pullet' : 'cockerel'} lesson: ${L.n}: ${L.d}`); }
  let st = setup(611); const F = st.farms[0];
  const p = [1, 2, 3, 4].map(() => bird(st, F, { sx: 'h' })), c = [1, 2, 3].map(() => bird(st, F, { sx: 'r' }));
  // many at once: Show manners for two pullets
  const cash0 = F.cash;
  st = train(st, 'manners', [p[0].id, p[1].id]);
  if (cash0 - st.farms[0].cash !== 2 * CM.SCHOOL.train.p) fail(`two lessons cost $${cash0 - st.farms[0].cash}`); else ok('two pullets learned Show manners in one go');
  // wrong sex, second lesson
  if (!CM.check(st, 0, { t: 'school', what: 'train', lesson: 'strut', ids: [p[2].id] })) fail('a pullet could take Show strut (a cockerel\'s lesson)'); else ok(`wrong sex: "${CM.check(st, 0, { t: 'school', what: 'train', lesson: 'strut', ids: [p[2].id] })}"`);
  if (!CM.check(st, 0, { t: 'school', what: 'train', lesson: 'forager', ids: [p[0].id] })) fail('a pullet took a second lesson'); else ok('one lesson a bird');
  st = train(st, 'forager', [p[2].id]); st = train(st, 'brave', [p[3].id]);
  st = train(st, 'guard', [c[0].id]); st = train(st, 'gentle', [c[1].id]); st = train(st, 'strut', [c[2].id]);
  // no lesson named: the old lessons
  { let s2 = setup(612); const G = s2.farms[0], x = bird(s2, G, { sx: 'h' }), y = bird(s2, G, { sx: 'r' }); s2 = CM.apply(s2, 0, { t: 'school', what: 'train', ids: [x.id] }); s2 = CM.apply(s2, 0, { t: 'school', what: 'train', ids: [y.id] }); if (!CM.has(find(s2, x.id), 'broody') || !CM.has(find(s2, y.id), 'guard')) fail('with no lesson named, a pullet no longer learns to mother or a cockerel to guard'); else ok('no lesson named: Motherly and Guard, as before'); }
  // grow them up: lessons stay
  st = night(night(st));
  const g = id => find(st, id);
  // Show manners: a die of 1 counts as 3
  if (typeof CM.ringScore !== 'function') fail('no CM.ringScore(bird, roll)');
  else { const m = g(p[0].id), plain = g(p[2].id); if (CM.ringScore(m, 1) !== CM.showScore(m) + 3) fail(`Show manners: a 1 scores ${CM.ringScore(m, 1)}, expected ${CM.showScore(m) + 3}`); else ok('Show manners: the judge\'s 1 counts as 3'); if (CM.ringScore(plain, 1) !== CM.showScore(plain) + 1) fail('a bird without manners gets the manners bonus'); }
  // Show strut: +1 show score
  { const s = g(c[2].id), o = Object.assign({}, s, { q: s.q.filter(q => q !== 'strut') }); if (CM.showScore(s) !== CM.showScore(o) + 1) fail(`Show strut: show score ${CM.showScore(s)}, without it ${CM.showScore(o)}`); else ok('Show strut: +1 show score'); }
  // Good forager: half a share, not in Winter
  { const f = g(p[2].id), o = Object.assign({}, f, { q: f.q.filter(q => q !== 'forager') }); const sp = CM.feedUnits([f], 0), wi = CM.feedUnits([f], 3), pl = CM.feedUnits([o], 0);
    if (!(sp < pl)) fail(`Good forager eats ${sp} of a share in Spring, a plain bird ${pl}`); else if (wi !== pl) fail(`Good forager eats ${wi} in Winter, expected a full share ${pl}`); else ok(`Good forager: ${sp} of a share in Spring, ${wi} in Winter`); }
  // Brave: never bolts
  if (typeof CM.bolts !== 'function') fail('no CM.bolts(bird)');
  else { const lg = Object.assign({}, g(p[3].id), { b: 'leghorn', q: ['brave', 'escape', 'timid'] }); if (CM.bolts(lg)) fail('a Brave Leghorn still bolts from runs'); else ok('Brave: a Leghorn who learned it never bolts'); if (!CM.bolts(Object.assign({}, lg, { q: [] }))) fail('a plain Leghorn no longer bolts'); }
  { let s2 = setup(613); const G = s2.farms[0], x = bird(s2, G, { sx: 'h', q: ['timid', 'escape'] }); s2 = train(s2, 'brave', [x.id]); const q = find(s2, x.id).q; if (q.indexOf('timid') >= 0 || q.indexOf('escape') >= 0) fail(`Brave left her Timid or Escape artist: ${q}`); else ok(`Brave takes away Timid and Escape artist: ${q}`); }
  // Gentle: a bossy hen in his coop bosses nobody
  { let s2 = setup(614); const G = s2.farms[0]; const A = CM.key(1, 2);
    for (const b of G.birds.slice()) if (b.h === A) G.birds.splice(G.birds.indexOf(b), 1);
    const boss = bird(s2, G, { nm: 'Bossy', s: 'h', a: 4, h: A, c: 2, q: ['bossy'] }), mate = bird(s2, G, { nm: 'Meek', s: 'h', a: 4, h: A, c: 3, q: ['early'] });
    const ck = bird(s2, G, { sx: 'r', q: ['bossy'] }); s2 = train(s2, 'gentle', [ck.id]);
    if (CM.has(find(s2, ck.id), 'bossy')) fail('Gentle left him Bossy'); else ok('Gentle: never Bossy');
    const roo = find(s2, ck.id); roo.s = 'r'; roo.a = 3; roo.h = A; delete roo.sx;
    s2 = night(s2); const m = find(s2, mate.id); if (!m || m.c < 3) fail(`with a Gentle rooster in her coop, Meek lost a heart to the bossy hen (hearts ${m && m.c})`); else ok('a Gentle rooster keeps a bossy hen in line: nobody lost a heart'); void boss; }
});

async function screen() {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); return; }
  const shots = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/farmhands';
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    try { await pw.newFarm(pg, URL); } catch (e) { fail(`${tag}: the game didn't start`); continue; }
    await pg.evaluate(() => {
      const st = CM_UI.S.st, F = st.farms[0]; F.cash = 200; F.lot['0,0'] = { k: 'brooder', lock: 0 }; F.lot['0,1'] = { k: 'school' };
      for (let i = 0; i < 7; i++) { st.nid++; F.birds.push({ id: st.nid, nm: 'Chick' + i, b: 'red', s: 'c', a: 0, h: '0,0', c: 2, q: ['early'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came']], eg: 0, rb: [], pt: -9 }); }
      CM_UI.render();
    });
    await pg.locator('#main svg [data-a="tile"][data-k="0,1"]').click({ force: true }); await pg.waitForTimeout(150);
    const scr = await pg.$('#sheet .schoolscreen');
    if (!scr) { fail(`${tag}: tapping the school doesn't open one screen with every chick (.schoolscreen)`); await pg.close(); continue; }
    const picks = await pg.$$('#sheet [data-a="schoolPick"]');
    if (picks.length !== 7) fail(`${tag}: the school screen has ${picks.length} chick checkboxes, expected 7`); else ok(`${tag}: 7 chicks with checkboxes`);
    const t = await pw.text(pg, '#sheet');
    if (!/7 chicks × \$1 = \$7/.test(t)) fail(`${tag}: the cost isn't shown as a sum first ("7 chicks × $1 = $7")`); else ok(`${tag}: the cost is shown as a sum`);
    await pg.screenshot({ path: `${shots}/school-${tag}-screen.png` });
    const cash0 = await pg.evaluate(() => CM_UI.S.st.farms[0].cash);
    await pw.press(pg, '#sheet [data-a="schoolDo"][data-what="sex"]', mobile);
    const after = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; return { cash: F.cash, sexed: F.birds.filter(b => b.s === 'c' && b.sx).length }; });
    if (after.sexed !== 7 || cash0 - after.cash !== 7) fail(`${tag}: "Sex all" sexed ${after.sexed} for $${cash0 - after.cash}`); else ok(`${tag}: one tap sexed all 7 for $7`);
    if (!(await pg.$('#sheet .schoolscreen'))) fail(`${tag}: the school screen closed after "Sex all"`);
    // a lesson for all the picked pullets
    const btn = await pg.$('#sheet [data-a="schoolDo"][data-what="train"][data-lesson="manners"]');
    if (!btn) fail(`${tag}: no "Show manners" lesson button for the pullets`);
    else { await pw.press(pg, '#sheet [data-a="schoolDo"][data-what="train"][data-lesson="manners"]', mobile); const n = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.filter(b => b.s === 'c' && b.q.indexOf('manners') >= 0).length); const p = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.filter(b => b.s === 'c' && b.sx === 'h').length); if (n !== p) fail(`${tag}: Show manners went to ${n} of ${p} pullets`); else ok(`${tag}: one tap taught Show manners to all ${p} pullets`); }
    await pg.screenshot({ path: `${shots}/school-${tag}-after.png` });
    const lay = await pw.layout(pg, '#sheet');
    if (lay.over) fail(`${tag}: the school screen scrolls sideways`);
    if (lay.small.length) fail(`${tag}: small tap targets on the school screen: ${JSON.stringify(lay.small)}`);
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
}
(async () => {
  await screen();
  console.log(fails.length ? `regress-school-groups: ${fails.length} failed` : 'regress-school-groups: all passed');
  process.exit(fails.length ? 1 : 0);
})();
