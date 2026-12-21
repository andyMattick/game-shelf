// Regression (red first): predators come from a side, not down a column you are told.
// Andy, Dec 21, 2026: "I think it's too easy to stop them when they say which columns they are coming through."
// "For predators, we aren't giving columns anymore, right? Just the animal and the direction? And let's add
// east/west if we can."
// The rules this test holds the game to:
//   1. Ground predators come from any of 4 sides: the field (north), the east hedge, the west woods and the road
//      (south). CM.EDGES lists them; CM.EDGE_N names each in words. Each animal has favourite sides
//      (PRED[k].sides): fox the woods and the field, raccoon the road and the hedge, possum the hedge, snake the
//      field and the woods. Over many dawns every side is used, and an animal only comes from its own sides.
//   2. The dawn warning (CM.threats, CM.reminders) names the animal and the side only ("Fox tracks near the west
//      woods"): never a column or row, and the threat carries no hidden path (no lane, col, lo or hi) unless it is a
//      den (the way in was seen last night). Hawks and owls say "overhead".
//   3. A predator walks a straight line in from its side (F.next = { type, edge, lane }: a column from the field or
//      the road, a row from the woods or the hedge). The first fence or set trap on its line, before it reaches
//      food, stops it: a fence by the west woods stops a raccoon from the woods, not one from the hedge.
//      Old saves (F.next = { edge: 'field', col }) still play.
//   4. The night's news and replay say where it came from (the side, in words, no column) and carry the path.
//   5. Looking for tracks ({ t: 'tracks' }) spends one of the season's visits and narrows the side to a half,
//      in words ("nearer the road"), never a number.
//   6. On screen: the warning chip and the threat card name the side, no columns; the lot has a hedge on the east
//      and woods on the west; no column numbers along the field; the lot looks the same whichever way in the
//      predator will really take; a "Look for tracks" button. Screenshots on a phone and a desktop.
// node tests/regress-pred-sides.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8881/games-src/chicken-math/index.html';
const SHOTS = process.env.SHOTS || require('path').join(require('os').tmpdir(), 'cm-shots-predators');
require('fs').mkdirSync(SHOTS, { recursive: true });
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.stack || e.message || e).toString().split('\n').slice(0, 3).join(' | ')); } };
function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
function night(st, o) {
  o = o || {}; const t0 = st.t; let n = 0;
  while (st.t === t0 && !st.over && n++ < 4000) {
    const pid = CM.actor(st);
    if (pid === 0) { const F = st.farms[0]; F.cash = Math.max(F.cash, 200); F.feed = Math.max(F.feed, 14); F.dens = []; if (o.before) o.before(st, F); st = CM.apply(st, 0, { t: 'end', skip: [] }); }
    else st = CM.apply(st, pid, Bot.act(st, pid));
  }
  return toMe(st);
}
const NO_COLS = /\bcol(umn)?s?\b|\brows?\b/i;
const mine = (st, t0) => st.ev.filter(e => e.f === 0 && e.t === t0);
const EXPECT = { fox: ['woods', 'field'], raccoon: ['road', 'hedge'], possum: ['hedge'], snake: ['field', 'woods'] };

tryIt('the sides', () => {
  if (!Array.isArray(CM.EDGES) || CM.EDGES.length !== 4) { fail(`CM.EDGES should list the 4 sides, got ${JSON.stringify(CM.EDGES)}`); return; }
  for (const e of ['field', 'hedge', 'woods', 'road']) if (CM.EDGES.indexOf(e) < 0) fail(`no side "${e}" in CM.EDGES`);
  if (!CM.EDGE_N || !/west woods/.test(CM.EDGE_N.woods || '') || !/east hedge/.test(CM.EDGE_N.hedge || '')) fail(`CM.EDGE_N should name the west woods and the east hedge: ${JSON.stringify(CM.EDGE_N)}`);
  for (const k in EXPECT) { const P = CM.PRED[k]; for (const e of EXPECT[k]) if (!P.sides || P.sides.indexOf(e) < 0) fail(`${k} should come from ${e} (sides ${JSON.stringify(P.sides)})`); }
  // many dawns in all-bot games: which sides tonight's visitor comes from, and what the warning says
  const seen = {}, byType = {}; let dawns = 0, ground = 0, sky = 0;
  for (let g = 0; g < 40; g++) {
    let st = CM.newGame(3300 + g, { allBots: true, farms: 4, years: 2 }), lastT = -1, n = 0;
    while (!st.over && n++ < 20000) {
      if (st.t !== lastT) {
        lastT = st.t;
        for (const F of st.farms) {
          const x = F.next; if (!x) continue; dawns++;
          const P = CM.PRED[x.type];
          const th = CM.threats(st, F).filter(t => t.when === 'tonight' && CM.PRED[t.k] && !t.den);
          for (const t of th) {
            if (NO_COLS.test(t.txt) || NO_COLS.test(t.stop || '') || /\d/.test(t.txt) || /\d/.test(t.stop || '')) fail(`a dawn warning gives a column or number: "${t.txt}" / "${t.stop}"`);
            for (const k of ['lane', 'col', 'lo', 'hi', 'roll']) if (t[k] != null) { fail(`the ${t.k} warning carries its hidden way in (${k}: ${t[k]})`); break; }
          }
          if (!P.ground) { sky++; if (!th.some(t => /overhead/i.test(t.txt))) fail(`the ${x.type} warning doesn't say "overhead": ${JSON.stringify(th.map(t => t.txt))}`); continue; }
          ground++;
          seen[x.edge] = (seen[x.edge] || 0) + 1; (byType[x.type] = byType[x.type] || {})[x.edge] = 1;
          if (!P.sides || P.sides.indexOf(x.edge) < 0) fail(`a ${x.type} came from ${x.edge}, not one of its sides ${JSON.stringify(P.sides)}`);
          const lanes = x.edge === 'field' || x.edge === 'road' ? CM.W : F.H, lane = x.lane != null ? x.lane : x.col;
          if (!(lane >= 0 && lane < lanes)) fail(`a ${x.type} from ${x.edge} has lane ${lane} (0 to ${lanes - 1})`);
          const w = th.find(t => t.k === x.type);
          if (!w) fail(`no warning for tonight's ${x.type}`);
          else if (!CM.EDGE_N || w.txt.indexOf(CM.EDGE_N[x.edge]) < 0 || w.txt.indexOf(P.n) < 0) fail(`the warning should name the animal and the side: "${w.txt}" (${x.type}, ${x.edge})`);
        }
      }
      const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p));
    }
  }
  ok(`${dawns} dawns: ${ground} ground visitors, ${sky} overhead; sides ${JSON.stringify(seen)}`);
  for (const e of ['field', 'hedge', 'woods', 'road']) if (!seen[e]) fail(`no predator ever came from the ${e}`);
  ok(`sides by animal: ${JSON.stringify(byType)}`);
});

tryIt('a straight line in from the side', () => {
  let st = toMe(CM.newGame(3401, { farms: 2, years: 3 }));
  const F = st.farms[0], A = CM.key(1, 2);
  // the starting coop A (1,2) with runs at (1,1), (1,3) and (2,2)
  const m0 = CM.wouldMeet(F, 'raccoon', 'woods', 1);
  if (!m0 || m0.res !== 'open' || m0.at !== A) fail(`a raccoon from the woods along coop A's row should reach the open coop: ${JSON.stringify(m0)}`); else ok('a raccoon from the west woods along coop A\'s row reaches coop A');
  const mh = CM.wouldMeet(F, 'raccoon', 'hedge', 1);
  if (!mh || mh.res !== 'open' || mh.at !== A) fail(`a raccoon from the hedge along coop A's row should reach the open coop: ${JSON.stringify(mh)}`); else ok('a raccoon from the east hedge along coop A\'s row reaches coop A');
  F.lot[CM.key(1, 0)] = { k: 'fence' };
  const m1 = CM.wouldMeet(F, 'raccoon', 'woods', 1), m2 = CM.wouldMeet(F, 'raccoon', 'hedge', 1);
  if (!m1 || m1.res !== 'fence' || m1.at !== CM.key(1, 0)) fail(`a fence by the west woods should stop a raccoon from the woods: ${JSON.stringify(m1)}`); else ok('a fence by the west woods stops a raccoon from the woods');
  if (!m2 || m2.res !== 'open') fail(`a fence by the west woods should not stop a raccoon from the hedge: ${JSON.stringify(m2)}`); else ok('...but not one from the east hedge');
  F.lot[CM.key(1, 5)] = { k: 'fence' };
  const m3 = CM.wouldMeet(F, 'raccoon', 'hedge', 1);
  if (!m3 || m3.res !== 'fence' || m3.at !== CM.key(1, 5)) fail(`a fence by the east hedge should stop a raccoon from the hedge: ${JSON.stringify(m3)}`); else ok('a fence by the east hedge stops one from the hedge');
  // the night: a raccoon from the woods along row 1, fenced
  const t0 = st.t;
  const s1 = night(st, { before: (s, G) => { G.lot[CM.key(1, 0)] = { k: 'fence' }; G.next = { type: 'raccoon', edge: 'woods', lane: 1 }; } });
  const e = mine(s1, t0).find(x => x.k === 'pred' && x.pred === 'raccoon');
  if (!e) fail('no news of the raccoon from the woods');
  else {
    if (e.edge !== 'woods') fail(`the raccoon's news doesn't say it came from the woods (edge ${e.edge})`);
    if (e.res !== 'fence') fail(`the fence by the woods didn't stop it (res ${e.res})`);
    if (!e.path || e.path[0] !== CM.key(1, 0)) fail(`its path should start at the woods edge of its row: ${JSON.stringify(e.path)}`);
    if (!/west woods/.test(e.txt) || NO_COLS.test(e.txt)) fail(`the news should say where it came from in words, no column: "${e.txt}"`);
    else ok(`news: "${e.txt}"`);
  }
  // an old save: the field, down a column
  const t1 = s1.t;
  const s2 = night(s1, { before: (s, G) => { G.next = { type: 'raccoon', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 }; } });
  const e2 = mine(s2, t1).find(x => x.k === 'pred' && x.pred === 'raccoon');
  if (!e2 || e2.edge !== 'field' || !e2.path || e2.path[0] !== CM.key(s2.farms[0].H - 1, 2)) fail(`an old save's raccoon down column 3 from the field didn't play: ${JSON.stringify(e2 && { edge: e2.edge, path: e2.path })}`);
  else ok('an old save\'s predator (edge field, col) still plays');
});

tryIt('the to-do list', () => {
  const st = toMe(CM.newGame(3402, { farms: 2, years: 3 }));
  const F = st.farms[0]; F.dens = [];
  F.next = { type: 'fox', edge: 'woods', lane: 1 };
  const r = CM.reminders(st, F).find(x => /^pred/.test(x.id));
  if (!r) fail('no to-do for a fox that would get in tonight from the woods');
  else if (NO_COLS.test(r.txt) || !/west woods/.test(r.txt) || !/fox/i.test(r.txt)) fail(`the predator to-do should name the animal and the side, no columns: "${r.txt}"`);
  else ok(`to-do: "${r.txt}"`);
  F.next = { type: 'hawk' };
  const h = CM.reminders(st, F).find(x => /^sky/.test(x.id));
  if (h && NO_COLS.test(h.txt)) fail(`the hawk to-do names a column: "${h.txt}"`);
  for (const x of CM.reminders(st, F)) if (/col\s*\d|cols?\s+\d/i.test(x.txt)) fail(`a to-do still gives columns: "${x.txt}"`);
});

tryIt('looking for tracks', () => {
  let st = toMe(CM.newGame(3403, { farms: 2, years: 3 }));
  const F = st.farms[0]; F.dens = []; F.pets = 0;
  F.next = { type: 'fox', edge: 'woods', lane: 4 };
  const before = CM.threats(st, F).find(t => t.k === 'fox' && t.when === 'tonight');
  const why = CM.check(st, 0, { t: 'tracks' });
  if (why) { fail(`looking for tracks isn't allowed: ${why}`); return; }
  const s2 = CM.apply(st, 0, { t: 'tracks' }), G = s2.farms[0];
  if (G.pets !== 1) fail(`looking for tracks should spend one of the season's visits (pets ${G.pets})`); else ok('looking for tracks spends a visit');
  const c = G.next.clue;
  if (!Array.isArray(c) || c.length !== 2 || !(c[0] <= 4 && 4 <= c[1]) || c[1] - c[0] + 1 > Math.ceil(G.H / 2)) fail(`the tracks should narrow the woods to the half holding its way in: clue ${JSON.stringify(c)}`);
  else ok(`clue: rows ${c[0]} to ${c[1]} of ${G.H}`);
  const after = CM.threats(s2, G).find(t => t.k === 'fox' && t.when === 'tonight');
  if (!after || after.txt === (before && before.txt) || /\d/.test(after.txt) || NO_COLS.test(after.txt)) fail(`after the tracks the warning should say which half in words: "${after && after.txt}"`);
  else ok(`after the tracks: "${after.txt}"`);
  if (!CM.check(s2, 0, { t: 'tracks' })) fail('you can look for the same tracks twice');
  const s3 = JSON.parse(JSON.stringify(st)); s3.farms[0].next = { type: 'hawk' };
  if (!CM.check(s3, 0, { t: 'tracks' })) fail('you can look for tracks of a hawk');
  const s4 = JSON.parse(JSON.stringify(st)); s4.farms[0].pets = CM.PETS;
  if (!CM.check(s4, 0, { t: 'tracks' })) fail('you can look for tracks with no visits left');
});

async function screen() {
  const br = await pw.launch(); if (!br) { fail('Playwright not found (NODE_PATH=$(npm root -g))'); return; }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    try { await pw.newFarm(pg, URL); } catch (e) { fail(`${tag}: the game didn't start: ${e.message}`); continue; }
    const set = lane => pg.evaluate(l => { const F = CM_UI.S.st.farms[0]; F.dens = []; F.pets = 0; F.next = { type: 'fox', edge: 'woods', lane: l }; CM_UI.render(); }, lane);
    await set(1);
    const chips = await pw.text(pg, '#sub .chips');
    if (!/west woods/i.test(chips) || NO_COLS.test(chips)) fail(`${tag}: the warning chip should name the side, no columns: "${chips.replace(/\s+/g, ' ')}"`); else ok(`${tag}: chip "${chips.replace(/\s+/g, ' ').slice(0, 80)}"`);
    const edges = await pg.evaluate(() => ['woods', 'hedge'].map(e => !!document.querySelector(`#main .lotsvg [data-edge="${e}"]`)));
    if (!edges[0] || !edges[1]) fail(`${tag}: the lot should have the west woods and the east hedge drawn (${edges})`); else ok(`${tag}: woods and hedge on the lot`);
    const nums = await pg.evaluate(() => { const by = {}; for (const t of document.querySelectorAll('#main .lotsvg text')) { const s = t.textContent.trim(); if (/^[1-6]$/.test(s)) (by[t.getAttribute('y')] = by[t.getAttribute('y')] || new Set()).add(s); } return Object.values(by).some(x => x.size >= 6); });
    if (nums) fail(`${tag}: column numbers 1-6 still run along the field`); else ok(`${tag}: no column numbers on the lot`);
    const marks = await pg.$$('#main .lotsvg [data-a="threat"][data-edge="woods"]');
    if (!marks.length) fail(`${tag}: no marker for tonight's fox at the woods edge`);
    const svg1 = await pg.evaluate(() => document.querySelector('#main .lotsvg').outerHTML);
    await set(4);
    const svg4 = await pg.evaluate(() => document.querySelector('#main .lotsvg').outerHTML);
    if (svg1 !== svg4) fail(`${tag}: the lot looks different depending on the fox's hidden way in (it gives the row away)`); else ok(`${tag}: the lot doesn't give the way in away`);
    await pg.screenshot({ path: `${SHOTS}/sides-${tag}-dawn.png` });
    const chip = await pg.$('#sub [data-a="threatI"]');
    if (chip) { if (mobile) await chip.tap(); else await chip.click(); await pg.waitForTimeout(150); }
    const card = await pw.text(pg, '#sheet');
    if (!/west woods/i.test(card) || /\bcol(umn)?s?\b/i.test(card)) fail(`${tag}: the threat card should name the side, no columns: "${card.replace(/\s+/g, ' ').slice(0, 160)}"`); else ok(`${tag}: the threat card names the side`);
    await pg.screenshot({ path: `${SHOTS}/sides-${tag}-card.png` });
    const tr = await pg.$('#sheet [data-a="tracks"]');
    if (!tr) fail(`${tag}: the threat card has no "Look for tracks" button`);
    else {
      if (mobile) await tr.tap(); else await tr.click(); await pg.waitForTimeout(200);
      const pets = await pg.evaluate(() => CM_UI.S.st.farms[0].pets);
      const chips2 = await pw.text(pg, '#sub .chips');
      if (pets !== 1) fail(`${tag}: looking for tracks didn't spend a visit (${pets})`);
      else if (NO_COLS.test(chips2)) fail(`${tag}: the clue gives a column: "${chips2}"`);
      else ok(`${tag}: after looking: "${chips2.replace(/\s+/g, ' ').slice(0, 100)}"`);
      await pg.evaluate(() => { const s = document.getElementById('sheet'); if (s && !s.hidden) { const c = s.querySelector('[data-a="close"]'); if (c) c.click(); } });
      await pg.screenshot({ path: `${SHOTS}/sides-${tag}-tracks.png` });
    }
    const lay = await pw.layout(pg, '#sub');
    if (lay.over) fail(`${tag}: the screen scrolls sideways`);
    if (errs.length) fail(`${tag}: page errors: ${errs.join(' | ')}`);
    await pg.close();
  }
  await br.close();
}

(async () => {
  if (!process.env.NOSCREEN) await screen().catch(e => fail('the browser check crashed: ' + e.message));
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
})();
