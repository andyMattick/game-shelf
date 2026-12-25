// Regression (red first): keeping the coops clean.
// Andy, Dec 21, 2026: "I also want an annual fee to clean out my coop or a mini game where I sweep, wash, etc and how
// good I do will affect how [clean] it is. Or pay someone." Before, a coop was never dirty: only the bedding bill.
// The rules this test holds the game to:
//   1. Each coop has a cleanliness level, 0 to 5 (CM.cleanOf(F, k).lvl), shown as a bar on its card. It drops every
//      night, faster when the coop is crowded, with ducks at a pond next to it, in the wet seasons (Spring and Fall)
//      and when its bedding was skipped.
//   2. Clean (4 or more): laying a little up, hearts settle higher, less illness. Dirty (under 2): fewer eggs,
//      hearts down, more illness. Flies over a dirty coop on the lot.
//   3. { t: 'clean', k, how: 'self', score } (the mini game, score 0 to 1) sets the level from the score, never
//      lower than it was; a perfect job (1) is 5 and a sparkle: no dirt the next night. { t: 'clean', k, how: 'crew' }
//      pays the crew (CM.CLEAN.fee) for a 4. Once a season a coop; not when it is clean and its clean-out is done.
//   4. The yearly clean-out is due by the end of Fall: the to-do list says so, the Fall bills carry the crew's fee
//      for a coop still due, and a coop that misses it is overdue (news) and gets dirty twice as fast until cleaned.
//   5. A coop cleaner (CM.HELP.cleaner) keeps every coop at 3 or better and does the yearly clean-out.
//   6. Bots keep their coops clean by style, and play no illegal move.
//   7. Old saves (coops with no level) load as a 4 with this year's clean-out done.
//   8. On screen: "Clean it out" on the coop card opens a mini game in 4 steps (sweep by dragging, scrub by rubbing,
//      wash by tapping, lay straw by tapping), each responding to drag or tap; a score card; Skip pays the crew;
//      the to-do line "Coop A is dirty: clean it"; sounds for sweep, splash and sparkle; the hired-help sheet lists
//      the coop cleaner.
// node tests/regress-coop-clean.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8861/games-src/chicken-math/index.html';
const SHOTS = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/chores';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.message || e)); } };
function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
function night(st, o) { o = o || {}; const t0 = st.t; let n = 0; while (st.t === t0 && !st.over && n++ < 2000) { const pid = CM.actor(st); if (pid === 0) { const F = st.farms[0]; F.next = null; F.dens = []; F.cash = Math.max(F.cash, 200); F.feed = Math.max(F.feed, 14); if (o.before) o.before(st, F); st = CM.apply(st, 0, { t: 'end', skip: o.skip ? o.skip(CM.bills(st, F)) : [] }); } else st = CM.apply(st, pid, Bot.act(st, pid)); } return toMe(st); }
const A = CM.key(1, 2);
// the bills without the clean-out crew (paid, the crew would clean the coop before the night)
const noCrew = { skip: bl => bl.filter(x => /^crew:/.test(x.id)).map(x => x.id) };
function setup(seed) { const st = toMe(CM.newGame(seed, { farms: 2, years: 3 })), F = st.farms[0]; F.cash = 300; F.lot[CM.key(0, 5)] = { k: 'shed', lock: 0 }; F.feed = 14; for (const b of F.birds) b.q = b.q.filter(q => q !== 'bossy'); return st; }
const lvl = (st, k) => CM.cleanOf(st.farms[0], k || A).lvl;
// to a season s (0 Spring .. 3 Winter) of the first year it comes round
function toSeason(st, s) { let n = 0; while (st.t % 4 !== s && n++ < 8) st = night(st); return st; }

if (typeof CM.cleanOf !== 'function') fail('CM.cleanOf is missing: coops have no cleanliness');
else {
  tryIt('the level and how it drops', () => {
    let st = setup(801);
    const c0 = CM.cleanOf(st.farms[0], A);
    if (!(c0.lvl >= 0 && c0.lvl <= 5) || !c0.word) fail(`coop A's level isn't 0 to 5 with a word: ${JSON.stringify(c0)}`); else ok(`a new game's coop A: ${c0.lvl} (${c0.word})${c0.due ? ', yearly clean-out due' : ''}`);
    if (!CM.CLEAN || !(CM.CLEAN.fee > 0)) fail('no CM.CLEAN.fee (the crew)');
    const drop = (setUp, season) => { let s = toSeason(setup(802), season); s.farms[0].lot[A].cl = 5; if (setUp) setUp(s); const before = lvl(s); s = night(s); return before - lvl(s); };
    const plain = drop(null, 1), wet = drop(null, 0), crowd = drop(s => { const F = s.farms[0]; for (let i = 0; i < 4; i++) F.birds.push(Object.assign(JSON.parse(JSON.stringify(F.birds[0])), { id: 900 + i, nm: 'Extra' + i })); }, 1);
    const ducks = drop(s => { const F = s.farms[0]; F.lot[CM.key(3, 2)] = { k: 'pond' }; F.birds.push(Object.assign(JSON.parse(JSON.stringify(F.birds[0])), { id: 950, nm: 'Puddles', b: 'duck', h: CM.key(3, 2) })); }, 1);
    const bare = (() => { let s = toSeason(setup(802), 1); s.farms[0].lot[A].cl = 5; s = night(s, { skip: bl => bl.filter(x => x.id === 'bed:' + A).map(x => x.id) }); return 5 - lvl(s); })();
    ok(`one night's drop: Summer ${plain}, Spring ${wet}, crowded ${crowd}, ducks next door ${ducks}, no bedding ${bare}`);
    if (!(plain > 0)) fail('a coop doesn\'t get dirtier over a night');
    if (!(wet > plain)) fail('Spring (wet) doesn\'t make a coop dirtier than Summer');
    if (!(crowd > plain)) fail('a crowded coop doesn\'t get dirty faster');
    if (!(ducks > plain)) fail('ducks next door don\'t make a coop dirty faster');
    if (!(bare > plain)) fail('skipping the bedding doesn\'t make a coop dirty faster');
  });

  tryIt('clean and dirty coops', () => {
    // one night in Summer: the same flock at 3 hearts in a spotless, a middling and a filthy coop
    const run = (cl, seed) => { let s = toSeason(setup(seed || 810), 1); const F = s.farms[0]; F.lot[A].cl = cl; F.lot[A].cy = CM.yearOf(s.t); for (const b of F.birds) { b.c = 3; b.sick = 0; b.vx = 0; } const t0 = s.t; s = night(s, noCrew); const e = s.ev.find(x => x.k === 'lay' && x.f === 0 && x.t === t0); return { eggs: e ? e.eggs : 0, hearts: s.farms[0].birds.filter(b => b.s !== 'c').map(b => b.c) }; };
    const c = run(5), m = run(3), d = run(0.5);
    ok(`eggs: spotless ${c.eggs}, fine ${m.eggs}, filthy ${d.eggs}; hearts after: ${c.hearts.join('')} / ${m.hearts.join('')} / ${d.hearts.join('')}`);
    if (!(c.eggs > m.eggs)) fail('a clean coop doesn\'t lay more');
    if (!(d.eggs < m.eggs)) fail('a dirty coop doesn\'t lay less');
    if (!(Math.max(...c.hearts) > 3)) fail('hearts don\'t settle higher in a clean coop');
    if (!(Math.max(...d.hearts) < 3)) fail('hearts don\'t fall in a dirty coop');
    // illness over many nights
    const sick = cl => { let n = 0; for (let g = 0; g < 240; g++) { let s = setup(8200 + g); const F = s.farms[0]; F.lot[A].cl = cl; for (const b of F.birds) { b.sick = 0; b.vx = 0; } const t0 = s.t; s = night(s, noCrew); n += s.ev.filter(e => e.k === 'sick' && e.f === 0 && e.t === t0).length; } return n; };
    const sc = sick(5), sm = sick(3), sd = sick(0.5);
    ok(`fell ill in 240 nights: spotless ${sc}, fine ${sm}, filthy ${sd}`);
    if (!(sd > sm && sm > sc)) fail('illness isn\'t more likely in a dirty coop and less in a clean one');
  });

  tryIt('cleaning it out', () => {
    let st = toSeason(setup(830), 1); const F = st.farms[0]; F.lot[A].cl = 1; F.lot[A].cy = 0;
    const tries = [[{ t: 'clean', k: A, how: 'self', score: 0.6 }, 3], [{ t: 'clean', k: A, how: 'self', score: 1 }, 5], [{ t: 'clean', k: A, how: 'crew' }, 4]];
    for (const [a, want] of tries) {
      const why = CM.check(st, 0, a); if (why) { fail(`${JSON.stringify(a)} refused: ${why}`); continue; }
      const s2 = CM.apply(st, 0, a), c = CM.cleanOf(s2.farms[0], A);
      if (c.lvl !== want) fail(`${JSON.stringify(a)} left it at ${c.lvl}, expected ${want}`); else ok(`${a.how}${a.score != null ? ' ' + a.score : ''}: ${c.lvl} (${c.word})`);
      if (c.due) fail('a clean-out didn\'t count as the yearly clean-out');
      if (a.how === 'crew' && s2.farms[0].cash !== F.cash - CM.CLEAN.fee) fail(`the crew cost $${F.cash - s2.farms[0].cash}, not $${CM.CLEAN.fee}`);
      if (!CM.check(s2, 0, { t: 'clean', k: A, how: 'self', score: 1 })) fail('a coop was cleaned twice in a season');
      if (a.score === 1) { if (!c.sparkle) fail('a perfect job has no sparkle'); const s3 = night(s2); if (lvl(s3) !== 5) fail(`the sparkle didn't keep it spotless the next night (${lvl(s3)})`); else ok('sparkle: still 5 after the night'); }
    }
    const s4 = CM.apply(st, 0, { t: 'clean', k: A, how: 'self', score: 0 });
    if (CM.cleanOf(s4.farms[0], A).lvl < 1) fail('a poor job made the coop dirtier than it was');
    // a clean coop whose clean-out is done can't be cleaned again
    const s5 = toSeason(setup(831), 1); s5.farms[0].lot[A].cl = 4.5; s5.farms[0].lot[A].cy = CM.yearOf(s5.t);
    if (!CM.check(s5, 0, { t: 'clean', k: A, how: 'self', score: 1 })) fail('a clean coop with its clean-out done could be cleaned again');
  });

  tryIt('the yearly clean-out', () => {
    let st = toSeason(setup(840), 1); const F = st.farms[0]; F.lot[A].cl = 4; F.lot[A].cy = 0;
    const rem = CM.reminders(st, F).find(r => /clean-out/.test(r.txt));
    if (!rem || !/due by the end of Fall/.test(rem.txt)) fail(`no Summer to-do "yearly clean-out is due by the end of Fall": ${JSON.stringify(CM.reminders(st, F).map(r => r.txt))}`); else ok(`to-do: "${rem.txt}"`);
    st = night(st);   // to Fall
    const bill = CM.bills(st, st.farms[0]).find(x => /^crew:/.test(x.id));
    if (!bill || bill.cost !== CM.CLEAN.fee) fail(`no crew line in the Fall bills for a coop still due: ${JSON.stringify(CM.bills(st, st.farms[0]).map(x => x.n))}`); else ok(`Fall bill: "${bill.n}" $${bill.cost} (skip: ${bill.skip})`);
    // skip it: overdue
    const t0 = st.t;
    const s2 = night(st, { skip: bl => bl.filter(x => /^crew:/.test(x.id)).map(x => x.id) });
    const e = s2.ev.find(x => x.k === 'overdue' && x.f === 0 && x.t === t0);
    if (!e || !/yearly clean-out/.test(e.txt)) fail(`no news that coop A missed its yearly clean-out: ${e && e.txt}`); else ok(`news: "${e.txt}"`);
    if (!CM.cleanOf(s2.farms[0], A).overdue) fail('coop A isn\'t overdue');
    // overdue: dirtier twice as fast than a twin that isn't
    const a = JSON.parse(JSON.stringify(s2)), b = JSON.parse(JSON.stringify(s2));
    a.farms[0].lot[A].cl = 5; b.farms[0].lot[A].cl = 5; b.farms[0].lot[A].od = 0; b.farms[0].lot[A].cy = CM.yearOf(b.t);
    const da = 5 - lvl(night(a, noCrew)), db = 5 - lvl(night(b, noCrew));
    if (!(da >= 2 * db && db > 0)) fail(`overdue drop ${da}, not twice ${db}`); else ok(`overdue: ${da} a night, against ${db}`);
    // paying it: done
    const s3 = night(st);
    if (CM.cleanOf(s3.farms[0], A).overdue || CM.cleanOf(s3.farms[0], A).lvl < 3) fail('paying the crew in the Fall bills didn\'t clean the coop');
  });

  tryIt('the coop cleaner', () => {
    const H = CM.HELP && CM.HELP.cleaner;
    if (!H) { fail('no CM.HELP.cleaner'); return; }
    if (!(H.wage > 0) || !H.names || !H.look || typeof H.work !== 'function' || ['dawn', 'chores', 'night'].indexOf(H.when) < 0) fail(`the cleaner isn't a full helper entry: ${JSON.stringify(H)}`); else ok(`${H.n}: $${H.wage} a season. ${H.d}`);
    let st = setup(850); st = CM.apply(st, 0, { t: 'hire', k: 'cleaner' }); st.farms[0].lot[A].cl = 1; st.farms[0].lot[A].cy = 0;
    const nm = st.farms[0].help.find(x => x.k === 'cleaner').nm, t0 = st.t;
    st = night(st);
    const c = CM.cleanOf(st.farms[0], A);
    if (c.lvl < 3 || c.due) fail(`with ${nm} hired, coop A is at ${c.lvl}${c.due ? ', clean-out still due' : ''}`); else ok(`${nm} kept coop A at ${c.lvl}`);
    const line = st.ev.filter(e => e.k === 'helper' && e.f === 0 && e.t === t0).map(e => e.txt).join(' ');
    if (!new RegExp(nm).test(line)) fail(`no news from ${nm}: "${line}"`); else ok(`news: "${line}"`);
  });

  tryIt('bots keep their coops', () => {
    const by = {}; let overdue = 0, coopYears = 0;
    for (let g = 0; g < 12; g++) {
      let st = CM.newGame(8600 + g, { allBots: true, farms: 2 + (g % 3), years: 3 }), n = 0, lastT = -1;
      while (!st.over && n++ < 30000) {
        const p = CM.actor(st), a = Bot.act(st, p), why = CM.check(st, p, a);
        if (why) throw new Error(`bot chose an illegal action: ${why} ${JSON.stringify(a)}`);
        if (a.t === 'clean') { const s = by[st.farms[p].style] || (by[st.farms[p].style] = { self: 0, crew: 0, lv: [], paid: 0 }); s[a.how]++; }
        if (a.t === 'end') { const s = by[st.farms[p].style] || (by[st.farms[p].style] = { self: 0, crew: 0, lv: [], paid: 0 }); s.paid += CM.bills(st, st.farms[p]).filter(x => /^crew:/.test(x.id) && (a.skip || []).indexOf(x.id) < 0).length; }
        st = CM.apply(st, p, a);
        if (st.t !== lastT) { lastT = st.t; for (const F of st.farms) { const s = by[F.style] || (by[F.style] = { self: 0, crew: 0, lv: [], paid: 0 }); for (const k of CM.coops(F)) if (CM.birdsIn(F, k).length) s.lv.push(CM.cleanOf(F, k).lvl); } }
      }
      overdue += st.ev.filter(e => e.k === 'overdue').length;
      for (const F of st.farms) coopYears += CM.coops(F).length * st.years;
    }
    for (const k in by) { const s = by[k], avg = s.lv.reduce((x, y) => x + y, 0) / Math.max(1, s.lv.length); ok(`${k}: cleaned by hand ${s.self}, paid the crew ${s.crew} + ${s.paid} on the bills; average level ${avg.toFixed(1)}`); if (avg < 2.5) fail(`${k} bots let their coops get dirty (average ${avg.toFixed(1)})`); if (!s.self && !s.crew && !s.paid) fail(`${k} bots never clean`); }
    if (overdue > coopYears * 0.1) fail(`bots missed ${overdue} yearly clean-outs in ${coopYears} coop-years`); else ok(`bots missed ${overdue} yearly clean-outs in about ${coopYears} coop-years (events also count coops built late)`);
  });

  tryIt('old saves', () => {
    let st = setup(860); const old = JSON.parse(JSON.stringify(st)), T = old.farms[0].lot[A];
    delete T.cl; delete T.cy; delete T.od; delete T.ct; delete T.sh;
    const c = CM.cleanOf(old.farms[0], A);
    if (c.lvl !== 4 || c.due) fail(`an old save's coop reads ${c.lvl}${c.due ? ', due' : ''}: expected 4, clean-out done`); else ok('an old save\'s coop: 4, this year\'s clean-out done');
    try { night(old); ok('an old save plays a night'); } catch (e) { fail('an old save crashed: ' + e.message); }
  });
}

async function screen() {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); return; }
  const tapTile = (pg, k) => pg.evaluate(k => { const r = document.querySelector(`#main svg rect[data-a="tile"][data-k="${k}"]`); if (r) r.dispatchEvent(new MouseEvent('click', { bubbles: true })); return !!r; }, k);
  const step = pg => pg.evaluate(() => { const e = document.querySelector('#minigame [data-step]'); return e ? e.dataset.step : ''; });
  async function drag(pg, sel, passes) {
    const box = await (await pg.$(sel)).boundingBox(); if (!box) return;
    for (let p = 0; p < passes; p++) {
      for (const y of [0.25, 0.5, 0.75]) {
        await pg.mouse.move(box.x + 4, box.y + box.height * y); await pg.mouse.down();
        await pg.mouse.move(box.x + box.width - 4, box.y + box.height * y, { steps: 14 }); await pg.mouse.move(box.x + 4, box.y + box.height * y, { steps: 14 });
        await pg.mouse.up();
      }
    }
  }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    await pw.newFarm(pg, URL);
    await pg.evaluate(() => { CM_UI.S.st.farms[0].cash = 300; CM_UI.render(); });
    await tapTile(pg, '1,2'); await pg.waitForTimeout(200);
    const card = await pw.text(pg, '#sheet');
    if (!(await pg.$('#sheet .cleanbar'))) fail(`${tag}: no cleanliness bar on coop A's card`); else ok(`${tag}: the card: "${(card.match(/[^\n]*(clean|Clean)[^\n]*/) || [''])[0].slice(0, 120)}"`);
    if (!/yearly clean-out/i.test(card)) fail(`${tag}: the card doesn't mention the yearly clean-out`);
    await pg.screenshot({ path: `${SHOTS}/clean-${tag}-card.png` });
    await pw.press(pg, '#sheet [data-a="close"]', mobile);
    // a dirty coop: flies on the lot and a to-do line
    await pg.evaluate(() => { const T = CM_UI.S.st.farms[0].lot['1,2']; T.cl = 1; CM_UI.render(); });
    if (!(await pg.$('#main svg .flies'))) fail(`${tag}: no flies over the dirty coop`); else ok(`${tag}: flies over the dirty coop`);
    await pw.press(pg, '[data-a="todoOpen"]', mobile);
    const todo = await pw.text(pg, '.todo');
    if (!/Coop A is dirty: clean it/.test(todo)) fail(`${tag}: no to-do line "Coop A is dirty: clean it": ${todo.slice(0, 200)}`); else ok(`${tag}: to-do "Coop A is dirty: clean it"`);
    await pg.screenshot({ path: `${SHOTS}/clean-${tag}-dirty.png` });
    await pw.press(pg, '[data-a="todoOpen"]', mobile);
    await tapTile(pg, '1,2'); await pg.waitForTimeout(200);
    if (!(await pw.press(pg, '#sheet [data-a="cleanGame"]', mobile))) { fail(`${tag}: no "Clean it out" on the coop card`); await pg.close(); continue; }
    if (!(await pg.$('#minigame:not([hidden])'))) { fail(`${tag}: the cleaning game didn't open`); await pg.close(); continue; }
    if (!(await pg.$('#minigame .mghint'))) fail(`${tag}: no first-time hint`);
    await pw.press(pg, '#minigame [data-a="mgStart"]', mobile);
    const lay = await pw.layout(pg, '#minigame');
    if (lay.over) fail(`${tag}: sideways scroll in the cleaning game`);
    if (lay.small.length) fail(`${tag}: small tap targets: ${JSON.stringify(lay.small)}`);
    if (tag === 'phone') {
      if (await step(pg) !== 'sweep') fail(`${tag}: the first step isn't sweeping (${await step(pg)})`);
      await drag(pg, '#minigame .mgzone', 2); await pg.waitForTimeout(200);
      await pg.screenshot({ path: `${SHOTS}/clean-${tag}-play.png` });
      if (await step(pg) !== 'scrub') fail(`${tag}: sweeping by dragging didn't finish the step (${await step(pg)})`); else ok(`${tag}: swept by dragging`);
      await drag(pg, '#minigame .mgzone', 3); await pg.waitForTimeout(200);
      if (await step(pg) !== 'wash') fail(`${tag}: rubbing didn't scrub the roosts (${await step(pg)})`); else ok(`${tag}: scrubbed by rubbing`);
      for (let i = 0; i < 12 && await step(pg) === 'wash'; i++) await pw.press(pg, '#minigame [data-a="wash"]', mobile);
      if (await step(pg) !== 'straw') fail(`${tag}: tapping the waterer didn't wash it (${await step(pg)})`); else ok(`${tag}: washed by tapping`);
      for (let i = 0; i < 12 && await step(pg) === 'straw'; i++) await pw.press(pg, '#minigame [data-a="straw"]', mobile);
      await pg.waitForTimeout(300);
    } else {
      if (!(await pw.press(pg, '#minigame [data-a="mgSkip"]', mobile))) fail(`${tag}: no Skip (pay the crew)`);
      await pg.waitForTimeout(300);
    }
    const sc = await pw.text(pg, '#minigame .scorecard');
    if (!/\d(\.5)? of 5/.test(sc)) fail(`${tag}: no score card with the new level ("4 of 5"): "${sc}"`); else ok(`${tag}: score card "${sc.replace(/\s+/g, ' ').slice(0, 140)}"`);
    await pg.screenshot({ path: `${SHOTS}/clean-${tag}-result.png` });
    const after = await pg.evaluate(() => CM.cleanOf(CM_UI.S.st.farms[0], '1,2').lvl);
    if (!(after >= 4)) fail(`${tag}: coop A is at ${after} after cleaning`);
    if (tag === 'phone') { const snd = await pg.evaluate(() => window.CMSound ? CMSound.count : {}); if (!snd.sweep || !snd.splash || !snd.sparkle) fail(`${tag}: sounds missing (sweep, splash, sparkle): ${JSON.stringify(snd)}`); else ok(`${tag}: sounds ${JSON.stringify(snd)}`); }
    await pw.press(pg, '#minigame [data-a="mgClose"]', mobile);
    if (await pg.$('#main svg .flies')) fail(`${tag}: still flies after cleaning`);
    await pg.screenshot({ path: `${SHOTS}/clean-${tag}-clean.png` });
    await pw.press(pg, '[data-a="helpers"]', mobile);
    if (!/Coop cleaner/.test(await pw.text(pg, '#sheet'))) fail(`${tag}: the hired-help sheet has no coop cleaner`);
    await pg.screenshot({ path: `${SHOTS}/helpers-${tag}-cleaner.png` });
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
}
(async () => {
  await screen();
  console.log(fails.length ? `regress-coop-clean: ${fails.length} failed` : 'regress-coop-clean: all passed');
  process.exit(fails.length ? 1 : 0);
})();
