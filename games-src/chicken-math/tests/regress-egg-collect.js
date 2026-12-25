// Regression (red first): collecting the eggs.
// Andy, Dec 21, 2026: "I want a mini game where I click the coop and have to tap to collect the eggs. Or hire someone
// to do that." Before, the night's eggs went straight into a basket nobody had to fill.
// The rules this test holds the game to:
//   1. The night's eggs wait in each home's nest boxes (CM.nestN, CM.nestPiles) until collected; the basket
//      (CM.eggTotal) holds only collected eggs. The lay news counts what went into the nest boxes.
//   2. { t: 'collect', k, how: 'game', lost: [pile indices] } moves every egg but the lost piles into the basket.
//      Fertile eggs stay fertile (set aside for hatching). { t: 'collect', how: 'all' } (every home, one tap) loses
//      1 egg in CM.COLLECT.all (10) to cracks, exactly, carried over from coop to coop and season to season.
//   3. Eggs nobody collects are lost at night, said plainly: pecked by the hens, cracked (news 'nestlost').
//   4. An egg collector (CM.HELP.collector, 'dawn') collects every home each night at a wage and misses
//      1 egg in CM.COLLECT.helper (20); the season report says so by name.
//   5. Bots collect on their own, with their own loss rate by style (CM.COLLECT.bot), and never leave eggs waiting.
//   6. The to-do list says "Collect eggs (coop A, 12)" with the one-tap loss in it.
//   7. Old saves (no nest boxes) load and play: their eggs count as collected.
//   8. On screen: an egg basket on the coop opens a short mini game (nest boxes, an egg button for each pile, 40px or
//      more, a hen to shoo, a first-time hint); tapping eggs collects them; Skip takes the one-tap option; a score
//      card says "Collected 23 of 24 eggs"; sounds are asked for; the menu has an always-collect option.
// node tests/regress-egg-collect.js [url]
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
// end farm 0's season (bills paid, no predator), let the rivals play, back to farm 0's turn
function night(st) { const t0 = st.t; let n = 0; while (st.t === t0 && !st.over && n++ < 2000) { const pid = CM.actor(st); if (pid === 0) { const F = st.farms[0]; F.next = null; F.dens = []; F.cash = Math.max(F.cash, 200); F.feed = Math.max(F.feed, 14); st = CM.apply(st, 0, { t: 'end', skip: [] }); } else st = CM.apply(st, pid, Bot.act(st, pid)); } return toMe(st); }
const A = CM.key(1, 2);
function setup(seed) { const st = toMe(CM.newGame(seed, { farms: 2, years: 3 })), F = st.farms[0]; F.cash = 300; F.lot[CM.key(0, 5)] = { k: 'shed', lock: 0 }; F.feed = 14; return st; }
const lastEv = (st, k, f) => st.ev.slice().reverse().find(e => e.k === k && (f == null || e.f === f));
const has = (name, f) => { if (typeof f !== 'function') { fail(`CM.${name} is missing`); return false; } return true; };

tryIt('eggs wait in the nest boxes', () => {
  if (!has('nestN', CM.nestN) || !has('nestPiles', CM.nestPiles)) return;
  let st = setup(901); const t0 = st.t;
  st = night(st);
  const F = st.farms[0], lay = st.ev.find(e => e.k === 'lay' && e.f === 0 && e.t === t0);
  const waiting = CM.nestN(F), basket = CM.eggTotal(F);
  if (!(waiting > 0)) fail(`no eggs waiting in the nest boxes after the night (${waiting})`); else ok(`${waiting} eggs waiting in the nest boxes`);
  if (basket !== 0) fail(`the basket already has ${basket} eggs nobody collected`); else ok('the basket is empty until you collect');
  if (!lay || lay.eggs !== waiting) fail(`the lay news says ${lay && lay.eggs} eggs, the nest boxes hold ${waiting}`);
  const piles = CM.nestPiles(F, A);
  if (!piles.length || piles.reduce((s, p) => s + p.n, 0) !== CM.nestN(F, A)) fail(`coop A's piles don't add up to its eggs: ${JSON.stringify(piles).slice(0, 200)}`);
  else ok(`coop A: ${CM.nestN(F, A)} eggs in ${piles.length} piles (${piles.map(p => p.n).join(',')})`);
  if (piles.length > 16) fail(`${piles.length} piles: too many to tap in a short game (16 at most)`);
  if (!piles.some(p => p.fert)) fail('coop A has a grown rooster, but no pile is marked fertile');
  const rem = CM.reminders(st, F).find(r => /^eggs/.test(r.id) && /coop A/.test(r.txt));
  if (!rem || !new RegExp(`Collect eggs \\(coop A, ${CM.nestN(F, A)}\\)`).test(rem.txt)) fail(`no to-do "Collect eggs (coop A, ${CM.nestN(F, A)})": ${JSON.stringify(CM.reminders(st, F).map(r => r.txt))}`);
  else ok(`to-do: "${rem.txt}"`);
  if (rem && !/\d+ (crack|lost)|lose \d|cracks?/.test(rem.txt)) fail(`the to-do doesn't show what the one-tap collect costs: "${rem.txt}"`);
  // the game: every pile but the first
  const fert0 = CM.fertN(F), lostN = piles[0].n, why = CM.check(st, 0, { t: 'collect', k: A, how: 'game', lost: [0] });
  if (why) { fail('collect (game) refused: ' + why); return; }
  const st2 = CM.apply(st, 0, { t: 'collect', k: A, how: 'game', lost: [0] }), F2 = st2.farms[0];
  if (CM.nestN(F2, A) !== 0) fail('coop A still has eggs after collecting');
  if (CM.eggTotal(F2) !== CM.nestN(F, A) - lostN) fail(`basket ${CM.eggTotal(F2)}, expected ${CM.nestN(F, A)} - ${lostN} lost`); else ok(`the game collected ${CM.eggTotal(F2)} of ${CM.nestN(F, A)}, 1 pile (${lostN}) cracked`);
  if (!(CM.fertN(F2) > fert0)) fail('no fertile eggs reached the basket from a coop with a rooster'); else ok(`${CM.fertN(F2)} fertile eggs set aside for hatching`);
  const e = lastEv(st2, 'collect', 0);
  if (!e || !/Collected \d+ of \d+ eggs/.test(e.txt)) fail(`no "Collected X of Y eggs" news: ${e && e.txt}`); else ok(`news: "${e.txt}"`);
  if (!CM.check(st2, 0, { t: 'collect', k: A, how: 'game', lost: [] })) fail('collecting an empty nest was allowed');
  // a perfect game gets every egg
  const st3 = CM.apply(st, 0, { t: 'collect', k: A, how: 'game', lost: [] });
  if (CM.eggTotal(st3.farms[0]) !== CM.nestN(F, A)) fail('a perfect game lost eggs'); else ok('a perfect game gets every egg');
});

tryIt('collect all: 1 in 10 cracks', () => {
  if (!CM.COLLECT || !CM.COLLECT.all) { fail('no CM.COLLECT.all (the one-tap loss rate)'); return; }
  let st = setup(902), got = 0, lost = 0, laid = 0;
  for (let i = 0; i < 4; i++) {
    st = night(st);
    const n = CM.nestN(st.farms[0]); laid += n;
    const before = CM.eggTotal(st.farms[0]) - 0;
    st = CM.apply(st, 0, { t: 'collect', how: 'all' });
    const F = st.farms[0]; got += CM.eggTotal(F) - before; lost += n - (CM.eggTotal(F) - before);
    if (CM.nestN(F)) fail('collect all left eggs in a nest box');
  }
  const want = Math.floor(laid / CM.COLLECT.all);
  if (lost !== want) fail(`collect all lost ${lost} of ${laid}; 1 in ${CM.COLLECT.all} is ${want}`); else ok(`collect all, 4 seasons: ${got} of ${laid}, ${lost} cracked (1 in ${CM.COLLECT.all})`);
});

tryIt('eggs nobody collects', () => {
  let st = setup(903);
  st = night(st); const n = CM.nestN(st.farms[0]), t1 = st.t;
  st = night(st);
  const e = st.ev.find(x => x.k === 'nestlost' && x.f === 0 && x.t === t1);
  if (!e) { fail('no news of the eggs left in the nest boxes overnight'); return; }
  if ((e.pecked || 0) + (e.cracked || 0) + (e.rats || 0) !== n) fail(`pecked ${e.pecked} + cracked ${e.cracked} isn't the ${n} left`);
  if (!/peck/.test(e.txt) || !/crack/.test(e.txt)) fail(`the news doesn't say plainly what happened: "${e.txt}"`); else ok(`news: "${e.txt}"`);
});

tryIt('the egg collector', () => {
  const H = CM.HELP && CM.HELP.collector;
  if (!H) { fail('no CM.HELP.collector'); return; }
  if (H.when !== 'dawn' || !(H.wage > 0) || !H.names || !H.look || typeof H.work !== 'function') fail(`the collector isn't a full helper entry: ${JSON.stringify(H)}`); else ok(`${H.n}: $${H.wage} a season. ${H.d}`);
  let st = setup(904); st = CM.apply(st, 0, { t: 'hire', k: 'collector' });
  const nm = st.farms[0].help.find(x => x.k === 'collector').nm;
  let laid = 0, got = 0;
  for (let i = 0; i < 4; i++) {
    const t0 = st.t; st = night(st);
    const F = st.farms[0], lay = st.ev.find(e => e.k === 'lay' && e.f === 0 && e.t === t0);
    if (CM.nestN(F)) fail(`the collector left ${CM.nestN(F)} eggs in the nest boxes`);
    laid += lay.eggs; got += CM.eggTotal(F);
    const line = st.ev.filter(e => e.k === 'helper' && e.f === 0 && e.t === t0).map(e => e.txt).join(' ');
    if (i === 0) { if (!new RegExp(`${nm} collected`).test(line)) fail(`no news "${nm} collected ...": "${line}"`); else ok(`news: "${line}"`); }
  }
  const want = laid - Math.floor(laid / CM.COLLECT.helper);
  if (got !== want) fail(`the collector got ${got} of ${laid}; missing 1 in ${CM.COLLECT.helper} is ${want}`); else ok(`the collector got ${got} of ${laid} (1 in ${CM.COLLECT.helper} cracked)`);
  if (!(CM.COLLECT.helper > CM.COLLECT.all)) fail('the helper should lose fewer eggs than collect all');
});

tryIt('bots collect', () => {
  if (!CM.COLLECT || !CM.COLLECT.bot) { fail('no CM.COLLECT.bot (each style\'s loss rate)'); return; }
  const by = {};
  for (let g = 0; g < 9; g++) {
    let st = CM.newGame(9300 + g, { allBots: true, farms: 2 + (g % 3), years: 2 }), n = 0;
    while (!st.over && n++ < 30000) {
      const p = CM.actor(st), a = Bot.act(st, p), why = CM.check(st, p, a);
      if (why) throw new Error(`bot chose an illegal action: ${why} ${JSON.stringify(a)}`);
      st = CM.apply(st, p, a);
      if (st.acts === 0 && !st.over) for (const F of st.farms) if (CM.nestN(F)) { fail(`${F.name} (${F.style}) has ${CM.nestN(F)} eggs waiting on its turn`); return; }
    }
    for (const F of st.farms) { const s = by[F.style] || (by[F.style] = { laid: 0, cracked: 0 }); s.laid += F.stats.eggs; s.cracked += F.stats.cracked || 0; }
  }
  for (const k in by) {
    const r = by[k].cracked / Math.max(1, by[k].laid), want = 1 / CM.COLLECT.bot[k];
    if (!(Math.abs(r - want) < 0.02)) fail(`${k}: cracked ${by[k].cracked} of ${by[k].laid} (${(r * 100).toFixed(1)}%), its rate is 1 in ${CM.COLLECT.bot[k]}`);
    else ok(`${k}: cracked ${by[k].cracked} of ${by[k].laid} (1 in ${CM.COLLECT.bot[k]})`);
  }
});

tryIt('old saves', () => {
  let st = setup(905); st = night(st);
  const old = JSON.parse(JSON.stringify(st)), F = old.farms[0];
  delete F.nest; delete F.crk; F.eggs.p = 30;
  if (CM.nestN(F) !== 0) fail('an old save shows eggs in nest boxes');
  if (CM.eggTotal(F) < 30) fail('an old save lost its eggs');
  try { const s2 = night(old); if (!(CM.nestN(s2.farms[0]) > 0)) fail('an old save never fills its nest boxes'); else ok('an old save plays on: its eggs count as collected, and the next night fills the nest boxes'); } catch (e) { fail('an old save crashed: ' + e.message); }
});

async function screen() {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); return; }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    await pw.newFarm(pg, URL);
    // end the first season so the hens lay into the nest boxes
    await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; F.cash = 300; F.feed = Math.max(F.feed, 6); F.next = null; F.dens = []; CM_UI.render(); });
    await pw.press(pg, '[data-a="end"]', mobile); await pw.press(pg, '[data-a="payEnd"]', mobile);
    await pw.toMyTurn(pg);
    const n0 = await pg.evaluate(() => CM.nestN ? CM.nestN(CM_UI.S.st.farms[0]) : 0);
    if (!n0) { fail(`${tag}: no eggs waiting after the first night`); await pg.close(); continue; }
    // the to-do line
    await pw.press(pg, '[data-a="todoOpen"]', mobile);
    const todo = await pw.text(pg, '.todo');
    if (!/Collect eggs \(coop A, \d+\)/.test(todo)) fail(`${tag}: no to-do line "Collect eggs (coop A, n)": ${todo.slice(0, 200)}`); else ok(`${tag}: to-do shows "${(todo.match(/Collect eggs \(coop A[^\n]*/) || [''])[0]}"`);
    await pg.screenshot({ path: `${SHOTS}/eggs-${tag}-todo.png` });
    await pw.press(pg, '[data-a="todoOpen"]', mobile);
    // the basket on the coop opens the game
    const badge = await pg.$('#main svg [data-a="eggs"]');
    if (!badge) { fail(`${tag}: no egg basket on the coop to tap`); await pg.close(); continue; }
    await pg.screenshot({ path: `${SHOTS}/eggs-${tag}-lot.png` });
    await pg.locator('#main svg [data-a="eggs"]').first().click({ force: true }); await pg.waitForTimeout(250);
    if (!(await pg.$('#minigame:not([hidden])'))) { fail(`${tag}: tapping the coop's eggs didn't open the mini game`); await pg.close(); continue; }
    if (!(await pg.$('#minigame .mghint'))) fail(`${tag}: no first-time hint`); else ok(`${tag}: first-time hint: "${(await pw.text(pg, '#minigame .mghint')).slice(0, 90)}"`);
    await pw.press(pg, '#minigame [data-a="mgStart"]', mobile);
    const eggs = await pg.$$('#minigame [data-a="egg"]');
    if (!eggs.length) { fail(`${tag}: no eggs to tap`); await pg.close(); continue; }
    const lay = await pw.layout(pg, '#minigame');
    if (lay.over) fail(`${tag}: sideways scroll in the mini game`);
    if (lay.small.length) fail(`${tag}: small tap targets: ${JSON.stringify(lay.small)}`);
    const small = await pg.evaluate(() => [...document.querySelectorAll('#minigame [data-a="egg"], #minigame [data-a="shoo"]')].filter(e => { const r = e.getBoundingClientRect(); return r.width < 40 || r.height < 40; }).length);
    if (small) fail(`${tag}: ${small} eggs or hens are under 40px`);
    // shoo the hen off her pile
    if (await pg.$('#minigame [data-a="shoo"]')) { await pw.press(pg, '#minigame [data-a="shoo"]', mobile); ok(`${tag}: shooed the hen`); } else fail(`${tag}: no hen sitting on a pile to shoo`);
    const tapEgg = async () => { const e = await pg.$('#minigame [data-a="egg"]:not(.got):not(.cracked):not(.under)'); if (!e) return false; if (mobile) await e.tap(); else await e.click(); await pg.waitForTimeout(40); return true; };
    await tapEgg(); await tapEgg();
    const got2 = await pg.evaluate(() => document.querySelectorAll('#minigame [data-a="egg"].got').length);
    if (got2 < 2) fail(`${tag}: tapping eggs didn't collect them (${got2} collected)`); else ok(`${tag}: tapping eggs collects them`);
    await pg.screenshot({ path: `${SHOTS}/eggs-${tag}-play.png` });
    if (tag === 'phone') {
      for (let i = 0; i < 40 && await tapEgg(); i++);
    } else {
      // desktop: skip the rest (the one-tap option)
      if (!(await pw.press(pg, '#minigame [data-a="mgSkip"]', mobile))) fail(`${tag}: no Skip button`);
    }
    await pg.waitForTimeout(400);
    const card = await pw.text(pg, '#minigame .scorecard');
    if (!/Collected \d+ of \d+ eggs/.test(card)) fail(`${tag}: no score card "Collected X of Y eggs": "${card}"`); else ok(`${tag}: score card "${card.replace(/\s+/g, ' ').slice(0, 120)}"`);
    await pg.screenshot({ path: `${SHOTS}/eggs-${tag}-result.png` });
    const left = await pg.evaluate(() => CM.nestN(CM_UI.S.st.farms[0], '1,2')), basket = await pg.evaluate(() => CM.eggTotal(CM_UI.S.st.farms[0]));
    if (left) fail(`${tag}: ${left} eggs still in coop A's nest boxes after the game`);
    if (!basket) fail(`${tag}: the basket is still empty`); else ok(`${tag}: ${basket} eggs in the basket`);
    const snd = await pg.evaluate(() => window.CMSound ? CMSound.count : {});
    if (!snd.eggpick) fail(`${tag}: no egg pick-up sound asked for`); else ok(`${tag}: sounds ${JSON.stringify(snd)}`);
    await pw.press(pg, '#minigame [data-a="mgClose"]', mobile);
    if (await pg.$('#minigame:not([hidden])')) fail(`${tag}: the mini game doesn't close`);
    // the second time there is no hint
    // the menu has an always-collect option
    await pw.press(pg, '[data-a="menu"]', mobile);
    if (!(await pg.$('#sheet [data-a="autoCollect"]'))) fail(`${tag}: no "always collect" option in the menu`); else ok(`${tag}: the menu has "${(await pw.text(pg, '#sheet [data-a="autoCollect"]')).slice(0, 80)}"`);
    await pw.press(pg, '#sheet [data-a="close"]', mobile);
    // the hired-help sheet lists the egg collector
    await pw.press(pg, '[data-a="helpers"]', mobile);
    if (!/Egg collector/.test(await pw.text(pg, '#sheet'))) fail(`${tag}: the hired-help sheet has no egg collector`);
    await pg.screenshot({ path: `${SHOTS}/helpers-${tag}.png` });
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
}
(async () => {
  await screen();
  console.log(fails.length ? `regress-egg-collect: ${fails.length} failed` : 'regress-egg-collect: all passed');
  process.exit(fails.length ? 1 : 0);
})();
