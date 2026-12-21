// Regression (red first): defences take damage and need repair.
// Andy, Dec 21, 2026: "If they are stopped by something, I have to repair it the next day."
// The rules this test holds the game to:
//   1. When a fence, a lock or netting stops a predator it is damaged: one stop, one damage. A fence or netting
//      breaks at once; a lock is strong: the first stop bends the latch (it still holds), the second breaks it.
//      CM.defence(F, k) says what defends a tile and its state ({ kind, dm, bent, broken }). A trap that catches one
//      is sprung, as before, and reset for $2.
//   2. A broken defence doesn't work until it is repaired: the next predator walks past a broken fence, opens a
//      broken lock, dives through torn netting.
//   3. Repair is one tap: { t: 'up', k: 'repair', at } costs CM.REPAIR ($2). Nothing to repair: not allowed.
//   4. The to-do list has a line for each ("Fence by the west woods is broken: repair $2"), and it drops off once
//      repaired. The night's news says what broke.
//   5. The chore hand repairs every broken defence after the night, at no cost, and says so.
//   6. On screen: a broken fence looks broken on the lot; its card has a Repair button that mends it.
// node tests/regress-pred-repair.js [url]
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
    if (pid === 0) { const F = st.farms[0]; F.cash = Math.max(F.cash, 200); F.feed = Math.max(F.feed, 14); F.dens = []; F.next = null; if (o.before) o.before(st, F); st = CM.apply(st, 0, { t: 'end', skip: [] }); }
    else st = CM.apply(st, pid, Bot.act(st, pid));
  }
  return toMe(st);
}
const predEv = (st, t0, k) => st.ev.filter(e => e.f === 0 && e.t === t0 && e.k === 'pred' && (!k || e.pred === k));
const A = CM.key(1, 2), FENCE = CM.key(1, 0);
const def = (F, k) => (CM.defence ? CM.defence(F, k) : null) || {};

tryIt('a fence breaks and is repaired', () => {
  if (typeof CM.defence !== 'function') { fail('no CM.defence(F, k): the game can\'t say whether a defence is damaged'); return; }
  if (!(CM.REPAIR > 0) || !CM.UP.repair) fail(`no repair: CM.REPAIR ${CM.REPAIR}, CM.UP.repair ${JSON.stringify(CM.UP.repair)}`);
  let st = toMe(CM.newGame(4101, { farms: 2, years: 3 }));
  const t0 = st.t;
  st = night(st, { before: (s, F) => { F.lot[FENCE] = { k: 'fence' }; F.next = { type: 'raccoon', edge: 'woods', lane: 1 }; } });
  const e = predEv(st, t0, 'raccoon')[0], F = st.farms[0];
  if (!e || e.res !== 'fence') { fail(`the fence by the woods didn't stop the raccoon: ${e && e.res}`); return; }
  if (e.broke !== 'fence' || !/broke|broken/i.test(e.txt)) fail(`the news should say the fence broke: broke ${e.broke}, "${e.txt}"`); else ok(`news: "${e.txt}"`);
  const d = def(F, FENCE);
  if (d.kind !== 'fence' || !d.broken) fail(`the fence that stopped it should be broken: ${JSON.stringify(d)}`); else ok('the fence that stopped it is broken');
  const m = CM.wouldMeet(F, 'raccoon', 'woods', 1);
  if (!m || m.res === 'fence') fail(`a broken fence still stops a raccoon: ${JSON.stringify(m)}`); else ok(`a broken fence stops nothing: the next raccoon ${m.res === 'open' ? 'gets in' : m.res}`);
  const r = CM.reminders(st, F).find(x => /^repair/.test(x.id));
  if (!r) fail(`no to-do for the broken fence (ids ${CM.reminders(st, F).map(x => x.id).join(', ')})`);
  else if (!/fence/i.test(r.txt) || !/west woods/.test(r.txt) || !/repair/i.test(r.txt) || r.txt.indexOf('$' + CM.REPAIR) < 0) fail(`the repair to-do should say what, where and the price: "${r.txt}"`);
  else ok(`to-do: "${r.txt}"`);
  const why = CM.check(st, 0, { t: 'up', k: 'repair', at: FENCE });
  if (why) { fail(`repairing the fence isn't allowed: ${why}`); return; }
  const cash = F.cash, s2 = CM.apply(st, 0, { t: 'up', k: 'repair', at: FENCE }), G = s2.farms[0];
  if (cash - G.cash !== CM.REPAIR) fail(`the repair cost $${cash - G.cash}, not $${CM.REPAIR}`);
  if (def(G, FENCE).broken) fail('the fence is still broken after the repair');
  const m2 = CM.wouldMeet(G, 'raccoon', 'woods', 1);
  if (!m2 || m2.res !== 'fence') fail(`the repaired fence doesn't stop a raccoon: ${JSON.stringify(m2)}`); else ok('repaired: it stops them again');
  if (CM.reminders(s2, G).some(x => /^repair/.test(x.id))) fail('the repair to-do stays after the repair');
  if (!CM.check(s2, 0, { t: 'up', k: 'repair', at: FENCE })) fail('you can repair a fence that isn\'t broken');
});

tryIt('a lock holds twice', () => {
  let st = toMe(CM.newGame(4102, { farms: 2, years: 3 }));
  const res = [];
  for (let i = 0; i < 3; i++) {
    const t0 = st.t;
    st = night(st, { before: (s, F) => { if (i === 0) F.lot[A].lock = 1; F.next = { type: 'raccoon', edge: 'woods', lane: 1 }; } });
    const e = predEv(st, t0, 'raccoon')[0]; res.push(e ? e.res : 'none');
    const d = def(st.farms[0], A);
    if (i === 0 && (d.kind !== 'lock' || !d.bent || d.broken)) fail(`after one stop the lock should be bent, still holding: ${JSON.stringify(d)}`);
    if (i === 0 && !CM.reminders(st, st.farms[0]).some(x => /^repair/.test(x.id) && /lock/i.test(x.txt) && /coop A/.test(x.txt))) fail('no to-do for the bent lock on coop A');
    if (i === 1 && !d.broken) fail(`after two stops the lock should be broken: ${JSON.stringify(d)}`);
    if (i === 1 && e && e.broke !== 'lock') fail(`the second stop's news doesn't say the lock broke (broke ${e.broke})`);
  }
  if (res[0] !== 'lock' || res[1] !== 'lock' || res[2] !== 'ate') fail(`a lock should hold twice, then give: ${res.join(', ')}`); else ok(`the lock: ${res.join(', ')}`);
});

tryIt('netting tears', () => {
  let st = toMe(CM.newGame(4103, { farms: 2, years: 3 }));
  const runs = CM.runsOf(st.farms[0], A);
  let t0 = st.t;
  st = night(st, { before: (s, F) => { for (const k of runs) F.lot[k].net = 1; F.next = { type: 'hawk' }; } });
  const e = predEv(st, t0, 'hawk')[0];
  if (!e || e.res !== 'net') { fail(`the netting didn't keep the hawk off: ${e && e.res}`); return; }
  const torn = runs.filter(k => def(st.farms[0], k).broken);
  if (torn.length !== 1 || torn[0] !== e.at || e.broke !== 'net') fail(`one stop should tear the netting of that run only: torn ${JSON.stringify(torn)}, at ${e.at}, broke ${e.broke}`); else ok(`the hawk tore the netting it hit: "${e.txt}"`);
  t0 = st.t;
  st = night(st, { before: (s, F) => { for (const k of runs) { F.lot[k].net = 1; F.lot[k].dm = 1; } F.next = { type: 'hawk' }; } });
  const e2 = predEv(st, t0, 'hawk')[0];
  if (!e2 || e2.res === 'net') fail(`torn netting still keeps a hawk off (${e2 && e2.res})`); else ok(`torn netting keeps nothing off: ${e2.res}`);
});

tryIt('the chore hand repairs', () => {
  let st = toMe(CM.newGame(4104, { farms: 2, years: 3 }));
  const t0 = st.t;
  st = night(st, { before: (s, F) => { F.help = [{ k: 'hand', nm: 'Sam' }]; F.lot[FENCE] = { k: 'fence' }; F.lot[A].lock = 1; F.lot[A].dm = 1; F.next = { type: 'raccoon', edge: 'woods', lane: 1 }; } });
  const F = st.farms[0], e = predEv(st, t0, 'raccoon')[0];
  if (!e || e.res !== 'fence') fail(`the fence didn't stop the raccoon (${e && e.res})`);
  if (def(F, FENCE).broken || def(F, A).bent || def(F, A).broken) fail(`the chore hand didn't repair the fence and the lock: ${JSON.stringify([def(F, FENCE), def(F, A)])}`); else ok('the chore hand mended the fence and the lock');
  const h = st.ev.find(x => x.f === 0 && x.t === t0 && x.k === 'helper' && x.help === 'hand');
  if (!h || !/fence/i.test(h.txt) || !/mend|repair|fix/i.test(h.txt)) fail(`the chore hand's line should say what was mended: "${h && h.txt}"`); else ok(`hand: "${h.txt}"`);
});

async function screen() {
  const br = await pw.launch(); if (!br) { fail('Playwright not found (NODE_PATH=$(npm root -g))'); return; }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    try { await pw.newFarm(pg, URL); } catch (e) { fail(`${tag}: the game didn't start: ${e.message}`); continue; }
    await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; F.cash = 100; F.lot['2,0'] = { k: 'fence', dm: 1 }; F.lot['1,2'].lock = 1; F.lot['1,2'].dm = 1; CM_UI.render(); });
    const brk = await pg.$('#main .lotsvg [data-broken]');
    if (!brk) fail(`${tag}: a broken fence doesn't look broken on the lot`); else ok(`${tag}: the broken fence shows on the lot`);
    await pw.press(pg, '#sub [data-a="todoOpen"]', mobile);
    const todo = await pw.text(pg, '#sub .todo');
    if (!/repair/i.test(todo)) fail(`${tag}: no repair line in the to-do list: "${todo.replace(/\s+/g, ' ').slice(0, 200)}"`); else ok(`${tag}: the to-do list has the repairs`);
    await pg.screenshot({ path: `${SHOTS}/repair-${tag}-broken.png` });
    await pg.evaluate(() => CM_UI.tileSheet ? CM_UI.tileSheet('2,0') : null);
    if (!(await pg.$('#sheet:not([hidden])'))) { const t = await pg.$('#main .lotsvg rect.tap[data-k="2,0"]'); if (t) { await t.click({ force: true }); await pg.waitForTimeout(150); } }
    const rep = await pg.$('#sheet [data-a="up"][data-k="repair"]');
    if (!rep) fail(`${tag}: the broken fence's card has no Repair button`);
    else {
      await pg.screenshot({ path: `${SHOTS}/repair-${tag}-card.png` });
      if (mobile) await rep.tap(); else await rep.click(); await pg.waitForTimeout(200);
      const r = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; return { dm: F.lot['2,0'].dm || 0, cash: F.cash }; });
      if (r.dm || r.cash !== 100 - 2) fail(`${tag}: Repair didn't mend the fence for $2: ${JSON.stringify(r)}`); else ok(`${tag}: one tap mended it ($2)`);
      await pg.evaluate(() => { const s = document.getElementById('sheet'); if (s && !s.hidden) { const c = s.querySelector('[data-a="close"]'); if (c) c.click(); } });
      await pg.screenshot({ path: `${SHOTS}/repair-${tag}-mended.png` });
    }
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
