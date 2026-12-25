// Regression (red first): Eternal mode, a farm that goes on.
// Andy, after a 3-year game ended: "this was actually kind of sad. lets make an eternal mode that just let's me raise
// my chickens?" Design calls are ours (DECISIONS.md, "Eternal mode").
// The rules this test holds the game to:
//   1. Season mode stays the default and unchanged: CM.newGame(seed) with no options is a 3-year game (st.end 12),
//      st.eternal is not set, and it ends.
//   2. CM.newGame(seed, { eternal: true }) is Eternal: st.eternal is true, there is no final season: after 12 years it
//      is still going (st.over false), with no rule errors and no stalls.
//   3. The year goes on: a contract board every Spring (st.ctr.y is the year), the county fair every Summer, and the
//      rivals keep playing (they lay eggs and sell in year 12 too).
//   4. Saves stay small over many years: what grows forever is capped or trimmed (graves, names used, fairs, egg
//      sales by season, price history, past contracts); the save after 12 years is under 400 KB, and years 8 to 12
//      add less than years 1 to 4 did.
//   5. CM.story(st, F) is the farm's story so far: years farmed, eggs laid, ribbons, Best in Show, and best birds
//      (most eggs, most ribbons), alive or gone.
//   6. Old saves load: a season-mode state from before (no eternal fields) plays to its end as before.
//   7. On screen (phone and desktop): the new-game screen offers Eternal; an Eternal game's top bar says "Year N" with
//      no "of"; the menu has Our story (years, ribbons, best birds) and Save and quit; Save and quit, then Continue,
//      brings the same Eternal farm back; past the old 3-year end there is no end screen.
// node tests/regress-eternal.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const fs = require('fs');
const URL = process.argv[2] || 'http://localhost:8941/games-src/chicken-math/index.html';
const SHOTS = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/eternal';
try { fs.mkdirSync(SHOTS, { recursive: true }); } catch (e) { /* */ }
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); } };
const botStep = st => { const p = CM.actor(st); const a = Bot.act(st, p); const why = CM.check(st, p, a); if (why) throw new Error(`bot chose an illegal action: ${why} ${JSON.stringify(a)}`); return CM.apply(st, p, a); };
function until(st, cond, max) { let n = 0; while (!st.over && n++ < (max || 200000) && !cond(st)) st = botStep(st); return st; }
const kb = st => Math.round(JSON.stringify(st).length / 1024);

// ---------- 1. season mode unchanged ----------
tryIt('season mode', () => {
  const st = CM.newGame(5100);
  if (st.eternal) fail('a plain new game is Eternal: season mode should stay the default');
  if (st.end !== 12) fail(`a plain new game ends at t=${st.end}, not 12`);
  const done = until(CM.newGame(5101, { allBots: true, farms: 3 }), s => s.over);
  if (!done.over) fail('a season-mode game did not end'); else ok(`season mode: ends after ${done.t} seasons, winner ${done.farms[done.final[0].f].name}`);
});

// ---------- 2 to 5. an Eternal game, 12 years ----------
let long = null;
tryIt('eternal', () => {
  let st = CM.newGame(5200, { eternal: true, allBots: true, farms: 4 });
  if (!st.eternal) { fail('CM.newGame(seed, { eternal: true }) is not Eternal (st.eternal)'); return; }
  const boards = {}, fairs = {}, size = {};
  let errs = 0;
  for (let y = 1; y <= 12; y++) {
    // the news keeps the last 400 events, so look for the fair just after Summer, not at the end of the year
    try { st = until(st, s => s.t >= (y - 1) * 4 + 2); } catch (e) { errs++; fail(`year ${y}: ${e.message.slice(0, 200)}`); break; }
    for (let t = (y - 1) * 4; t < y * 4; t++) if (st.ev.some(e => e.k === 'fair' && e.t === t)) fairs[y] = 1;
    try { st = until(st, s => s.t >= y * 4); } catch (e) { errs++; fail(`year ${y}: ${e.message.slice(0, 200)}`); break; }
    if (st.over) { fail(`the Eternal game ended in year ${y} (t=${st.t})`); break; }
    size[y] = kb(st);
  }
  // boards: each Spring's board is the year's
  let s2 = CM.newGame(5201, { eternal: true, allBots: true, farms: 3 });
  for (let y = 1; y <= 7; y++) { s2 = until(s2, s => s.t >= (y - 1) * 4 + 1); if (s2.ctr && s2.ctr.y === y) boards[y] = 1; }
  if (!errs && st.t >= 48) ok(`Eternal: t=${st.t} (year ${CM.yearOf(st.t)}), still going`);
  const nb = Object.keys(boards).length; if (nb < 7) fail(`contract boards in only ${nb} of 7 Springs: ${JSON.stringify(boards)}`); else ok('a contract board every Spring, years 1 to 7');
  const nf = Object.keys(fairs).length; if (nf < 11) fail(`fairs in ${nf} of 12 years`); else ok(`a fair every Summer (${nf} of 12 years seen in the news)`);
  // rivals keep playing in year 12
  const late = st.ev.filter(e => e.t >= 44);
  const layers = new Set(late.filter(e => e.k === 'lay' && e.eggs > 0).map(e => e.f)), goers = new Set(late.filter(e => e.k === 'go').map(e => e.f));
  if (layers.size < 3 || goers.size < 3) fail(`year 12: only ${layers.size} farms laid and ${goers.size} went to market`); else ok(`year 12: ${layers.size} farms laying, ${goers.size} driving to market`);
  const money = st.farms.map(F => `${F.style} $${CM.worth(st, F)}`);
  ok(`after 12 years: ${money.join(', ')}`);
  // 4. bounded
  ok(`save size by year (KB): ${Object.keys(size).map(y => `${y}:${size[y]}`).join(' ')}`);
  if (size[12] > 400) fail(`the save is ${size[12]} KB after 12 years (keep it under 400)`);
  if (size[12] - size[8] > size[4]) fail(`years 8 to 12 added ${size[12] - size[8]} KB, more than years 1 to 4 (${size[4]} KB): something grows without a cap`);
  for (const F of st.farms) {
    if ((F.graves || []).length > 60) fail(`${F.name}: ${F.graves.length} graves kept (cap them)`);
    if ((F.used || []).length > 400) fail(`${F.name}: ${F.used.length} names in F.used`);
    if (F.es && Object.keys(F.es).length > 8) fail(`${F.name}: ${Object.keys(F.es).length} seasons of egg sales kept`);
  }
  const heavy = (st.fairs || []).filter(fr => fr.classes && fr.classes.some(c => c.rows.some(r => r.lk))).length;
  if (heavy > 6) fail(`${heavy} fairs kept in full (keep the last few in full, older ones short)`);
  if ((st.px && st.px.hist.length) > 12) fail('price history not capped');
  long = st;
});

// ---------- 5. the story so far ----------
tryIt('story', () => {
  if (!long) return;
  if (typeof CM.story !== 'function') { fail('CM.story is missing'); return; }
  const F = long.farms[0], s = CM.story(long, F);
  if (!s || s.years !== CM.yearOf(long.t)) fail(`story years ${s && s.years}, want ${CM.yearOf(long.t)}`);
  if (s.eggs !== F.stats.eggs) fail(`story eggs ${s.eggs}, farm laid ${F.stats.eggs}`);
  if (s.ribbons !== F.ribbons.length) fail(`story ribbons ${s.ribbons}, farm has ${F.ribbons.length}`);
  if (!Array.isArray(s.best) || !s.best.length) fail('the story has no best birds');
  else ok(`story: ${JSON.stringify({ years: s.years, eggs: s.eggs, ribbons: s.ribbons, bis: s.bis, best: s.best.slice(0, 3).map(b => `${b.nm} (${b.why})`) })}`);
});

// ---------- 6. old saves ----------
tryIt('old saves', () => {
  let st = until(CM.newGame(5300, { allBots: true, farms: 3 }), s => s.t === 5);
  st = JSON.parse(JSON.stringify(st));
  delete st.eternal; delete st.deals;
  for (const F of st.farms) { delete F.ms; delete F.mc; delete F.farm2; delete F.away; delete F.at; }
  st = until(st, s => s.over);
  if (!st.over) fail('an old season-mode save did not play to its end'); else ok(`an old save plays to its end (t=${st.t})`);
});

// ---------- 7. on screen ----------
async function jump(pg, t) {
  await pg.evaluate(t => {
    let st = CM_UI.S.st, n = 0;
    while (!st.over && n++ < 60000 && !(st.t >= t && CM.actor(st) === 0)) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); }
    CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.U.tab = 'lot'; CM_UI.render();
  }, t);
  await pg.waitForTimeout(200);
}
(async () => {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); finish(); return; }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    try {
      await pg.goto(URL);
      await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); });
      await pg.reload(); await pg.waitForTimeout(150);
      await pg.click('[data-a="setup"]'); await pg.waitForTimeout(100);
      const et = await pg.$('[data-a="opt"][data-k="years"][data-v="0"]');
      if (!et) { fail(`${tag}: the new-game screen has no Eternal choice`); await pg.screenshot({ path: `${SHOTS}/setup-${tag}.png` }); continue; }
      ok(`${tag}: setup: "${(await et.innerText()).replace(/\s+/g, ' ')}"`);
      await pw.press(pg, '[data-a="opt"][data-k="years"][data-v="0"]', mobile);
      await pg.screenshot({ path: `${SHOTS}/setup-${tag}.png` });
      await pw.press(pg, '[data-a="begin"]', mobile);
      await pw.toMyTurn(pg);
      if (!(await pg.evaluate(() => !!CM_UI.S.st.eternal))) fail(`${tag}: choosing Eternal did not start an Eternal game`);
      const top = await pw.text(pg, '#top .season');
      if (!/Year 1/.test(top) || / of /.test(top)) fail(`${tag}: top bar says "${top.replace(/\s+/g, ' ')}" (want "Year 1", no "of")`); else ok(`${tag}: top bar: ${top.replace(/\s+/g, ' ')}`);
      // past the old end
      await jump(pg, 13 * 1 + 4);
      const t = await pg.evaluate(() => CM_UI.S.st.t), over = await pg.evaluate(() => CM_UI.S.st.over);
      if (over || await pg.$('#title:not([hidden]) .end')) fail(`${tag}: the game ended at t=${t}`); else ok(`${tag}: year ${Math.floor(t / 4) + 1}, still farming`);
      await pg.screenshot({ path: `${SHOTS}/year5-${tag}.png` });
      // the story
      await pw.press(pg, '[data-a="menu"]', mobile);
      const sb = await pg.$('#sheet [data-a="story"]');
      if (!sb) fail(`${tag}: the menu has no Our story`);
      else {
        await pw.press(pg, '#sheet [data-a="story"]', mobile);
        const s = await pw.text(pg, '#sheet');
        if (!/year/i.test(s) || !/ribbon/i.test(s) || !(await pg.$('#sheet .story'))) fail(`${tag}: the story sheet lacks years or ribbons: ${s.replace(/\s+/g, ' ').slice(0, 200)}`);
        else ok(`${tag}: story: ${s.replace(/\s+/g, ' ').slice(0, 160)}`);
        if (!(await pg.$('#sheet .story .best'))) fail(`${tag}: the story shows no best birds`);
        await pg.screenshot({ path: `${SHOTS}/story-${tag}.png` });
        const L = await pw.layout(pg, '#sheet');
        if (L.over) fail(`${tag}: the story scrolls sideways`);
        await pg.click('#sheet [data-a="close"]').catch(() => {});
      }
      // Save and quit, then Continue
      const t0 = await pg.evaluate(() => CM_UI.S.st.t);
      await pw.press(pg, '[data-a="menu"]', mobile);
      await pw.press(pg, '#sheet [data-a="savequit"]', mobile);
      await pg.waitForTimeout(200);
      const cont = await pg.$('#title [data-a], #contHere button');
      const cb = await pg.$('#contHere button');
      if (!cb) fail(`${tag}: no Continue after Save and quit`);
      else {
        await cb.click(); await pg.waitForTimeout(300); await pw.toMyTurn(pg);
        const back = await pg.evaluate(() => CM_UI.S && { t: CM_UI.S.st.t, e: !!CM_UI.S.st.eternal });
        if (!back || back.t !== t0 || !back.e) fail(`${tag}: Continue brought back ${JSON.stringify(back)} (want t=${t0}, Eternal)`); else ok(`${tag}: Save and quit, Continue: back at t=${back.t}, Eternal`);
      }
      void cont;
    } catch (e) { fail(`${tag}: crashed: ${(e.message || e).toString().split('\n')[0]}`); }
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
  }
  await br.close();
  finish();
})().catch(e => { fail('crashed ' + e); finish(); });
function finish() { console.log(fails.length ? `${fails.length} failed` : 'all ok'); process.exit(fails.length ? 1 : 0); }
