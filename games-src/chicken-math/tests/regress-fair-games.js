// Regression (red first): mini games at the county fair.
// Andy, Dec 21, 2026: "If we're adding mini games, let's add some for the fair? Best guess for rooster, find the most
// eggs for broody, chicken hide and seek, etc? These don't decide the winner, but they go toward the decision."
// The rules this test holds the game to:
//   1. CM.FAIR_GAMES has three games, each for one class: guess (Guess the rooster: rooster), hunt (Egg hunt for the
//      broody hen: hen) and seek (Chicken hide and seek: young bird). Each is worth 0 to CM.FAIRG_MAX (2) points,
//      added to that class's entry in the ring. The cap keeps the ring score (show score + the judge's die) in charge.
//   2. { t: 'fairgame', g, pts } records a game once per fair, in Summer only, points clamped to 0..FAIRG_MAX.
//      { t: 'fairgame', g, skip: true } skips it: no points, and it can't be played again this fair.
//   3. Judging adds the points: each row has mini (0..FAIRG_MAX) and score = show + the die + mini.
//   4. Bots play too, by style: the showman scores best on average.
//   5. On screen: the Fair tab in Summer has the three games; each plays in a short overlay (tap and mouse) with a
//      score card; Skip forfeits; the judge's sheet shows the points as their own line ("+2 from the egg hunt");
//      the games have their own sounds.
// node tests/regress-fair-games.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8891/games-src/chicken-math/index.html';
const SHOTS = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/fair';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.message || e)); } };
function toSummer(seed, o) { let st = CM.newGame(seed, Object.assign({ farms: 3, years: 3 }, o || {})), n = 0; while (!st.over && n++ < 6000 && !(st.t === 1 && CM.actor(st) === 0)) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
function judge(st) { const t0 = st.t; let n = 0; while (!st.over && st.t === t0 && n++ < 3000) { const p = CM.actor(st); st = CM.apply(st, p, p === 0 && !st.farms[0].bot ? { t: 'end', skip: [] } : Bot.act(st, p)); } return st; }

const G = CM.FAIR_GAMES;
if (!G) fail('CM.FAIR_GAMES is missing: no fair games');
else tryIt('the games', () => {
  const want = { guess: 'rooster', hunt: 'hen', seek: 'young' };
  for (const k in want) if (!G[k] || G[k].cls !== want[k] || !G[k].n) fail(`no ${k} game for the ${want[k]} class: ${JSON.stringify(G[k])}`);
  if (!(CM.FAIRG_MAX >= 1 && CM.FAIRG_MAX <= 2)) fail(`the bonus cap CM.FAIRG_MAX should be 1 or 2 (it is ${CM.FAIRG_MAX})`);
  ok(`games: ${Object.keys(G).map(k => `${G[k].n} (${G[k].cls})`).join(', ')}; up to +${CM.FAIRG_MAX} each`);
  // Spring: not yet
  const sp = CM.newGame(6100, { farms: 3, years: 3 }); let s0 = sp, n = 0; while (CM.actor(s0) !== 0 && n++ < 2000) { const p = CM.actor(s0); s0 = CM.apply(s0, p, Bot.act(s0, p)); }
  if (!CM.check(s0, 0, { t: 'fairgame', g: 'hunt', pts: 2 })) fail('a fair game can be played in Spring');
  let st = toSummer(6101);
  if (CM.check(st, 0, { t: 'fairgame', g: 'hunt', pts: 9 })) fail('the egg hunt can\'t be played in Summer: ' + CM.check(st, 0, { t: 'fairgame', g: 'hunt', pts: 9 }));
  st = CM.apply(st, 0, { t: 'fairgame', g: 'hunt', pts: 9 });
  if (!CM.check(st, 0, { t: 'fairgame', g: 'hunt', pts: 1 })) fail('the egg hunt can be played twice in one fair');
  st = CM.apply(st, 0, { t: 'fairgame', g: 'seek', skip: true });
  if (!CM.check(st, 0, { t: 'fairgame', g: 'seek', pts: 2 })) fail('a skipped game can still be played');
  st = CM.apply(st, 0, { t: 'fairgame', g: 'guess', pts: 1 });
  const before = st.farms[0];
  const ent = CM.entriesOf(before);
  st = judge(st);
  const fr = st.fairs[st.fairs.length - 1];
  if (!fr) { fail('no fair was judged'); return; }
  const mine = c => { const cl = fr.classes.find(x => x.c === c); return cl && cl.rows.find(r => r.f === 0); };
  for (const cl of fr.classes) for (const r of cl.rows) {
    if (typeof r.mini !== 'number') fail(`${cl.c}: ${r.nm}'s row has no mini-game points`);
    else if (r.score !== r.show + r.eff + r.mini) fail(`${cl.c}: ${r.nm}: score ${r.score} isn't show ${r.show} + die ${r.eff} + games ${r.mini}`);
    if (r.mini > CM.FAIRG_MAX || r.mini < 0) fail(`${cl.c}: ${r.nm} got ${r.mini} from the games, over the cap`);
  }
  const h = mine('hen'), y = mine('young'), r = mine('rooster');
  if (ent.hen && (!h || h.mini !== CM.FAIRG_MAX)) fail(`the hen's egg hunt (sent 9) should count ${CM.FAIRG_MAX}: ${h && h.mini}`); else ok(`the egg hunt sent 9, counted ${h && h.mini} (capped)`);
  if (ent.young && (!y || y.mini !== 0 || !y.skip)) fail(`the skipped hide and seek should count 0 and say skipped: ${JSON.stringify(y && { mini: y.mini, skip: y.skip })}`); else ok('skipping hide and seek forfeits its points');
  if (ent.rooster && (!r || r.mini !== 1)) fail(`the rooster guess (1) should count 1: ${r && r.mini}`);
  // the games are used up: next Summer starts fresh
  if (st.farms[0].fg && Object.keys(st.farms[0].fg).length) fail('the fair games are not reset after the fair');
});

// bots play by style: the showman best
tryIt('bots', () => {
  const by = { grower: [], guard: [], showman: [] };
  for (let g = 0; g < 40; g++) {
    let st = toSummer(6200 + g, { allBots: true });
    st = judge(st);
    const fr = st.fairs[st.fairs.length - 1]; if (!fr) continue;
    for (const cl of fr.classes) for (const r of cl.rows) if (typeof r.mini === 'number') by[st.farms[r.f].style].push(r.mini);
  }
  const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN;
  const A = {}; for (const k in by) A[k] = avg(by[k]);
  ok(`bots' average fair-game points: ${Object.keys(A).map(k => `${k} ${A[k].toFixed(2)}`).join(', ')}`);
  if (!(A.showman > A.guard && A.showman > A.grower)) fail('the showman bot should score best at the fair games');
  if (!(A.grower > 0)) fail('the bots don\'t play the fair games');
});

async function screen() {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); return; }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    await pw.newFarm(pg, URL);
    const ready = await pg.evaluate(() => {
      let st = CM.newGame(5150, { farms: 3, years: 3, name: 'Sunny Side Farm' }), n = 0;
      while (!st.over && n++ < 6000 && !(st.t === 1 && CM.actor(st) === 0)) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); }
      CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.U.tab = 'fair'; CM_UI.render();
      return st.t === 1 && CM.actor(st) === 0;
    });
    if (!ready) { fail(`${tag}: couldn't reach the Summer fair`); continue; }
    await pg.waitForTimeout(150);
    const btns = await pg.$$eval('#main [data-a="fgPlay"]', xs => xs.map(x => x.dataset.g));
    if (btns.length < 3) { fail(`${tag}: the Fair tab in Summer doesn't offer the three fair games (${btns.join(',')})`); await pg.screenshot({ path: `${SHOTS}/nogames-${tag}.png` }); continue; }
    ok(`${tag}: games on the Fair tab: ${btns.join(', ')}`);
    await pg.screenshot({ path: `${SHOTS}/games-tab-${tag}.png` });
    const card = async () => pg.evaluate(() => { const c = document.querySelector('#fairgame .scorecard'); return c ? c.innerText : ''; });
    const pts = g => pg.evaluate(g => (CM_UI.S.st.farms[0].fg || {})[g], g);
    // the egg hunt: find every egg
    await pw.press(pg, '#main [data-a="fgPlay"][data-g="hunt"]', mobile);
    if (!(await pg.$('#fairgame:not([hidden]) .mgcard'))) { fail(`${tag}: the egg hunt doesn't open`); continue; }
    await pw.press(pg, '#fairgame [data-a="fgStart"]', mobile);
    await pg.waitForTimeout(300);
    const eggsN = await pg.$$eval('#fairgame [data-egg]', xs => xs.length);
    if (!eggsN) fail(`${tag}: no hidden eggs to find`);
    let i = 0;
    while (i++ < 20) { const el = await pg.$('#fairgame [data-egg]:not(.found)'); if (!el) break; if (i === 2) await pg.screenshot({ path: `${SHOTS}/hunt-play-${tag}.png` }); const bx = await el.boundingBox(); if (!bx) break; if (mobile) await pg.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); else await pg.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); await pg.waitForTimeout(80); }
    await pg.waitForTimeout(400);
    const hc = await card(), hp = await pts('hunt');
    if (!hc || hp !== CM.FAIRG_MAX) fail(`${tag}: finding all ${eggsN} eggs should score +${CM.FAIRG_MAX} with a score card: ${hp}, "${hc.slice(0, 80)}"`); else ok(`${tag}: egg hunt: ${hc.replace(/\s+/g, ' ').slice(0, 100)}`);
    await pg.screenshot({ path: `${SHOTS}/hunt-result-${tag}.png` });
    await pw.press(pg, '#fairgame [data-a="mgClose"]', mobile);
    // hide and seek: tap bales until she's found
    await pw.press(pg, '#main [data-a="fgPlay"][data-g="seek"]', mobile);
    await pw.press(pg, '#fairgame [data-a="fgStart"]', mobile);
    for (let k = 0; k < 16 && !(await card()); k++) {
      const sp = pg.locator('#fairgame [data-a="seek"]:not([disabled])').first(); if (!(await sp.count())) break;
      if (k === 1) await pg.screenshot({ path: `${SHOTS}/seek-play-${tag}.png` });
      if (mobile) await sp.tap({ timeout: 2000 }).catch(() => {}); else await sp.click({ timeout: 2000 }).catch(() => {}); await pg.waitForTimeout(150);
    }
    await pg.waitForTimeout(400);
    const sc = await card(), sp2 = await pts('seek');
    if (!sc || !(sp2 >= 0 && sp2 <= CM.FAIRG_MAX)) fail(`${tag}: hide and seek ended without a score card or points: ${sp2}`); else ok(`${tag}: hide and seek: ${sc.replace(/\s+/g, ' ').slice(0, 100)}`);
    await pg.screenshot({ path: `${SHOTS}/seek-result-${tag}.png` });
    await pw.press(pg, '#fairgame [data-a="mgClose"]', mobile);
    // guess the rooster: skip it (forfeits)
    await pw.press(pg, '#main [data-a="fgPlay"][data-g="guess"]', mobile);
    await pw.press(pg, '#fairgame [data-a="fgStart"]', mobile);
    await pg.waitForTimeout(200);
    if (!(await pg.$('#fairgame input[type="range"]'))) fail(`${tag}: guess the rooster has no weight to set`);
    await pg.screenshot({ path: `${SHOTS}/guess-play-${tag}.png` });
    await pw.press(pg, '#fairgame [data-a="fgSkip"]', mobile);
    await pg.waitForTimeout(200);
    const gp = await pts('guess'), gcard = await card();
    if (gp == null || gp > 0) fail(`${tag}: skipping guess the rooster should forfeit (recorded ${gp})`); else ok(`${tag}: skipped guess the rooster: ${gcard.replace(/\s+/g, ' ').slice(0, 80)}`);
    await pw.press(pg, '#fairgame [data-a="mgClose"]', mobile);
    const again = await pg.$('#main [data-a="fgPlay"][data-g="guess"]:not([disabled])');
    if (again) fail(`${tag}: a skipped game can be played again`);
    if (tag === 'phone') { const snd = await pg.evaluate(() => window.CMSound ? CMSound.count : {}); if (!snd.fgfind || !snd.fgdone) fail(`${tag}: the fair games make no sound (fgfind, fgdone): ${JSON.stringify(snd)}`); else ok(`${tag}: sounds ${JSON.stringify(snd)}`); }
    // judging: the points on the judge's sheet, their own line
    await pg.evaluate(() => {
      let st = CM_UI.S.st, n = 0; const t0 = st.t;
      while (!st.over && st.t === t0 && n++ < 3000) { const p = CM.actor(st); st = CM.apply(st, p, p === 0 ? { t: 'end', skip: [] } : CMBot.act(st, p)); }
      CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.U.tab = 'fair'; CM_UI.render();
    });
    await pg.waitForTimeout(150);
    const lines = await pg.$$eval('#main .entrant .minib', xs => xs.map(x => x.textContent.trim()));
    if (!lines.some(l => /\+2 from the egg hunt/.test(l))) fail(`${tag}: the judge's sheet has no "+2 from the egg hunt" line: ${JSON.stringify(lines)}`); else ok(`${tag}: judge's sheet: ${lines.slice(0, 4).join(' | ')}`);
    await pg.screenshot({ path: `${SHOTS}/judge-sheet-${tag}.png` });
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
  }
  await br.close();
}
screen().then(() => { console.log(fails.length ? `${fails.length} failed` : 'all ok'); process.exit(fails.length ? 1 : 0); }, e => { console.log('FAIL: crashed', e); process.exit(1); });
