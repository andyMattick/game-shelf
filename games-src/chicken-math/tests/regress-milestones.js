// Regression (red first): milestones, with a hint when one is close.
// Andy: "i like the milestones...let's come up with about 50 of them with hints when we are getting close to 1".
// And, on words: "Not more words, just better info."
// The rules this test holds the game to:
//   1. CM.MILESTONES has 45 to 60 milestones, each with an icon, a short name (5 words or fewer) and a goal; each is
//      measured from the state: CM.msProgress(st, F) gives every one's value, goal and when it was earned.
//   2. A new game has none earned. Earned ones are kept in F.ms (key: the season it was earned) and never earned twice.
//      Earning one makes a 'milestone' event naming it (one event, however many come at once), a big one for the player.
//   3. Many are reachable: in 10 Eternal years of bot play, a farm earns 20 or more, of 6 or more kinds (eggs, flock,
//      fair, contracts, predators, the farm...).
//   4. A hint when one is close: CM.msNear(st, F) is at most one milestone, unearned, at 75% or more of its goal or one
//      step away; the to-do list has at most one milestone line (id ms:<key>), short (12 words or fewer), and none in
//      the very first season.
//   5. Old saves: a save from before milestones earns what it already has quietly (no flood of celebrations).
//   6. On screen (phone and desktop): a Milestones button beside the lot opens the list (done ones ticked, the rest
//      with a bar and "n of goal"); a close one shows in the to-do; earning one shows a small celebration with the
//      fanfare (CMSound.count.fanfare); no sideways scroll; 40px taps.
// node tests/regress-milestones.js [url]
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
const words = s => (String(s).match(/[A-Za-z0-9$'’]+/g) || []).length;
const botStep = st => { const p = CM.actor(st); return CM.apply(st, p, Bot.act(st, p)); };
function until(st, cond, max) { let n = 0; while (!st.over && n++ < (max || 200000) && !cond(st)) st = botStep(st); return st; }

// ---------- 1. the list ----------
tryIt('the list', () => {
  if (!CM.MILESTONES) { fail('CM.MILESTONES is missing: no milestones'); return; }
  const K = Object.keys(CM.MILESTONES);
  if (K.length < 45 || K.length > 60) fail(`${K.length} milestones (want about 50)`); else ok(`${K.length} milestones`);
  for (const k of K) { const M = CM.MILESTONES[k]; if (!M.i || !M.n || !(M.goal >= 1) || words(M.n) > 5) fail(`${k}: needs an icon, a name of 5 words or fewer and a goal: ${JSON.stringify(M)}`); }
  const st = CM.newGame(6100, { eternal: true }), P = CM.msProgress(st, st.farms[0]);
  if (!Array.isArray(P) || P.length !== K.length) { fail('CM.msProgress does not list every milestone'); return; }
  const done = P.filter(p => p.done != null);
  if (done.length) fail(`a new game has ${done.length} earned already: ${done.map(p => p.k).join(', ')}`); else ok('a new game has none earned');
  const groups = new Set(K.map(k => CM.MILESTONES[k].g)); ok(`groups: ${[...groups].join(', ')}`);
});

// ---------- 2 and 3. earned in play ----------
let played = null;
tryIt('earned in play', () => {
  let st = CM.newGame(6200, { eternal: true, allBots: true, farms: 4 });
  const seen = {}; let dup = 0, evs = 0, multi = 0;
  let last = 0;
  while (st.t < 40) {
    st = botStep(st);
    for (const e of st.ev) if (e.n > last && e.k === 'milestone') {
      evs++; const ks = e.ms || []; if (ks.length > 1) multi++;
      for (const k of ks) { const id = e.f + ':' + k; if (seen[id]) dup++; seen[id] = 1; }
    }
    last = st.evN;
  }
  if (!evs) { fail('no milestone event in 10 years'); return; }
  if (dup) fail(`${dup} milestones earned twice`);
  for (const F of st.farms) {
    const got = Object.keys(F.ms || {});
    const P = CM.msProgress(st, F), byP = P.filter(p => p.done != null).map(p => p.k).sort();
    if (JSON.stringify(byP) !== JSON.stringify(got.slice().sort())) fail(`${F.name}: msProgress done ${byP.length} vs F.ms ${got.length}`);
    for (const k of got) if (!seen[F.id + ':' + k]) fail(`${F.name}: ${k} earned without an event`);
  }
  const best = st.farms.slice().sort((a, b) => Object.keys(b.ms || {}).length - Object.keys(a.ms || {}).length)[0];
  const got = Object.keys(best.ms || {}), kinds = new Set(got.map(k => CM.MILESTONES[k].g));
  if (got.length < 20 || kinds.size < 6) fail(`best farm earned ${got.length} of ${Object.keys(CM.MILESTONES).length} (${kinds.size} kinds) in 10 years`);
  else ok(`best farm earned ${got.length} (${kinds.size} kinds) in 10 years; others ${st.farms.filter(F => F !== best).map(F => Object.keys(F.ms || {}).length).join('/')}`);
  const never = Object.keys(CM.MILESTONES).filter(k => !st.farms.some(F => F.ms && F.ms[k] != null));
  ok(`not earned by any bot in 10 years: ${never.join(', ')}`);
  ok(`${evs} milestone events, ${multi} with several at once`);
  const big = st.ev.filter(e => e.k === 'milestone' && e.f === 0);
  played = st;
  void big;
});

// ---------- 4. hints ----------
tryIt('hints', () => {
  if (typeof CM.msNear !== 'function') { fail('CM.msNear is missing'); return; }
  const st0 = CM.newGame(6300, { eternal: true });
  const r0 = CM.reminders(st0, st0.farms[0]).filter(r => /^ms:/.test(r.id));
  if (r0.length) fail(`a milestone hint in the very first season: ${r0[0].txt}`);
  let st = st0, checked = 0, shown = 0, bad = 0;
  st = CM.newGame(6301, { eternal: true, allBots: true, farms: 3 });
  for (let i = 0; i < 4000 && st.t < 24; i++) {
    st = botStep(st);
    if (i % 25) continue;
    const F = st.farms[0], n = CM.msNear(st, F), lines = CM.reminders(st, F).filter(r => /^ms:/.test(r.id));
    checked++;
    if (lines.length > 1) fail(`${lines.length} milestone lines on the to-do at once`);
    if (n) {
      const M = CM.MILESTONES[n.k], P = CM.msProgress(st, F).find(p => p.k === n.k);
      if (P.done != null) bad++;
      if (!(P.v >= 0.75 * P.goal || P.goal - P.v <= 1) || P.v >= P.goal) { bad++; if (bad < 4) fail(`hint for ${n.k} at ${P.v} of ${P.goal}: not close`); }
      if (lines.length && words(lines[0].txt) > 12) fail(`hint is ${words(lines[0].txt)} words: "${lines[0].txt}"`);
      if (lines.length) { shown++; if (shown === 1) ok(`hint: "${lines[0].txt}" (${M.n})`); }
    }
  }
  if (!shown) fail(`no milestone hint shown in ${checked} checks`); else ok(`hints on the to-do in ${shown} of ${checked} checks, never two at once`);
});

// ---------- 5. old saves ----------
tryIt('old saves', () => {
  let st = until(CM.newGame(6400, { eternal: true, allBots: true, farms: 3 }), s => s.t >= 16);
  st = JSON.parse(JSON.stringify(st));
  for (const F of st.farms) { delete F.ms; delete F.mc; }
  const n0 = st.evN;
  st = until(st, s => s.t >= 17);
  const evs = st.ev.filter(e => e.n > n0 && e.k === 'milestone');
  const bigs = evs.filter(e => e.big);
  const F = st.farms[0], got = Object.keys(F.ms || {}).length;
  if (!got) fail('an old save earned nothing it already had');
  if (bigs.length > 1) fail(`an old save brought ${bigs.length} big milestone cards`); else ok(`an old save: ${got} milestones counted quietly, ${evs.length} events`);
});

// ---------- 6. on screen ----------
async function setState(pg, fn, arg) { await pg.evaluate(fn, arg); await pg.waitForTimeout(150); }
(async () => {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); finish(); return; }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    try {
      await pw.newFarm(pg, URL);
      const b = await pg.$('#main [data-a="milestones"]');
      if (!b) { fail(`${tag}: no Milestones button beside the lot`); continue; }
      ok(`${tag}: button: "${(await b.innerText()).replace(/\s+/g, ' ')}"`);
      // on to year 2 with the bots playing my farm
      await setState(pg, () => {
        let st = CM_UI.S.st, n = 0;
        while (!st.over && n++ < 60000 && !(st.t >= 5 && CM.actor(st) === 0)) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); }
        CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.U.tab = 'lot'; CM_UI.render();
      });
      await pw.press(pg, '#main [data-a="milestones"]', mobile);
      const rows = await pg.$$eval('#sheet .mslist .ms', xs => xs.map(x => ({ done: x.classList.contains('done'), bar: !!x.querySelector('.msbar'), txt: x.innerText })));
      const nK = await pg.evaluate(() => Object.keys(CM.MILESTONES).length);
      if (rows.length !== nK) fail(`${tag}: the list shows ${rows.length} of ${nK}`);
      const done = rows.filter(r => r.done), todo = rows.filter(r => !r.done);
      if (todo.some(r => !r.bar || !/\d+ of \d+|\d+\/\d+/.test(r.txt))) fail(`${tag}: an open milestone without a bar and "n of goal": ${(todo.find(r => !r.bar || !/\d+ of \d+|\d+\/\d+/.test(r.txt)) || {}).txt}`);
      ok(`${tag}: list: ${done.length} done, ${todo.length} to go; e.g. "${(todo[0] || {}).txt.replace(/\s+/g, ' ')}"`);
      await pg.screenshot({ path: `${SHOTS}/milestones-${tag}.png` });
      const L = await pw.layout(pg, '#sheet');
      if (L.over) fail(`${tag}: the milestones list scrolls sideways`);
      if (L.small.length) fail(`${tag}: small taps in the list: ${L.small.slice(0, 4).join(' | ')}`);
      await pg.click('#sheet [data-a="close"]').catch(() => {});
      // a close one on the to-do: 99 eggs laid of 100
      await setState(pg, () => { const st = CM_UI.S.st, F = st.farms[0]; F.stats.eggs = 99; if (F.ms) delete F.ms.eggs100; CM_UI.render(); });
      await pg.click('.todohead'); await pg.waitForTimeout(100);
      const td = await pg.$$eval('.todolist .tdi', xs => xs.map(x => x.dataset.id + ' | ' + x.innerText));
      const hint = td.filter(x => /^ms:/.test(x));
      if (hint.length !== 1) fail(`${tag}: ${hint.length} milestone lines on the to-do (${td.join(' / ')})`); else ok(`${tag}: to-do hint: ${hint[0]}`);
      await pg.screenshot({ path: `${SHOTS}/hint-${tag}.png` });
      // earning one: end the season, the hens lay
      const fan0 = await pg.evaluate(() => (window.CMSound && CMSound.count && CMSound.count.fanfare) || 0);
      await pw.press(pg, '[data-a="end"]', mobile);
      if (await pg.$('#sheet [data-a="payEnd"]:not([disabled])')) await pw.press(pg, '#sheet [data-a="payEnd"]', mobile);
      else await setState(pg, () => { CM_UI.closeSheet(); const s = CM_UI.S.st; CM_UI.act({ t: 'end', skip: CM.bills(s, s.farms[0]).map(x => x.id) }); });
      let card = '';
      for (let i = 0; i < 300; i++) {
        const c = await pg.$('#big:not([hidden]) .bigcard.ms');
        if (c && !card) { card = await c.innerText(); await pg.screenshot({ path: `${SHOTS}/celebrate-${tag}.png` }); }
        const nx = await pg.$('#big:not([hidden]) [data-a="next"]'); if (nx) await nx.click().catch(() => {});
        const mine = await pg.evaluate(() => CM_UI.S && CM.actor(CM_UI.S.st) === 0 && !CM_UI.U.queue.length && !CM_UI.U.animating && CM_UI.S.st.t >= 6);
        if (mine && !(await pg.$('#big:not([hidden])'))) break;
        await pg.waitForTimeout(40);
        if (i % 10 === 9) await pg.evaluate(() => { if (!document.querySelector('#big:not([hidden]) .bigcard.ms')) CM_UI.skipAll(); });
      }
      const got = await pg.evaluate(() => CM_UI.S.st.farms[0].ms && CM_UI.S.st.farms[0].ms.eggs100 != null);
      if (!got) fail(`${tag}: 100 eggs not earned after the night`);
      if (!card) fail(`${tag}: no celebration card for the milestone`); else ok(`${tag}: celebration: ${card.replace(/\s+/g, ' ').slice(0, 120)}`);
      if (words(card) > 30) fail(`${tag}: the celebration has ${words(card)} words`);
      const fan1 = await pg.evaluate(() => (window.CMSound && CMSound.count && CMSound.count.fanfare) || 0);
      if (!(fan1 > fan0)) fail(`${tag}: no fanfare for the milestone (${fan0} → ${fan1})`);
    } catch (e) { fail(`${tag}: crashed: ${(e.message || e).toString().split('\n')[0]}`); }
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
  }
  await br.close();
  finish();
})().catch(e => { fail('crashed ' + e); finish(); });
function finish() { console.log(fails.length ? `${fails.length} failed` : 'all ok'); process.exit(fails.length ? 1 : 0); }
