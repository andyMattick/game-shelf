// NODE_PATH=$(npm root -g) node tests/smoke.js [desktop|phone|both]: the main flows by tapping, with no page errors.
// Defend: play a hit card on a bug (tap the card, tap the bug on the 3D board), give a mech a move order (tap the mech
// chip, tap a lit space), end the turn, watch the Hive's turn. A raid: dive (Dive button), tap a claw in the cavern,
// strike, shoot back up. Be the Hive: tap a bug card, tap a sector, play the quota, end the Hive's turn.
const H = require('./helpers.js');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
async function run(kind) {
  const phone = kind === 'phone';
  const b = await H.launch(), ctx = await b.newContext(phone ? H.PHONE : H.DESK), p = await ctx.newPage(), errs = []; H.watch(p, errs, kind);
  await p.goto(H.URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('bl:fastBots', 'true'); }); await p.reload();
  await p.evaluate(() => { window.BL_TEST_SPEED = 0.15; });
  ok(await p.isVisible('#startDef'), `${kind}: the title shows`);
  await p.click('#startDef'); await H.myTurn(p);
  ok(await p.evaluate(() => !document.getElementById('game').classList.contains('hidden')), `${kind}: the game starts`);
  // a hit card: find one with a bug target and tap it, then the bug
  const plan = await p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st); const x = L.BL.legal(st, a).find(q => q.t === 'play' && q.mon != null && ['hit', 'wing'].includes(L.BL.DCARDS[q.card].k)); return x ? { card: x.card, mon: x.mon, idx: st.hands[a].indexOf(x.card), v: st.v } : null; });
  if (plan) {
    await p.click(`#panel .hand .card >> nth=${plan.idx}`); await H.sleep(500);
    ok(await p.evaluate(() => !!window.__bl.S.sel), `${kind}: tapping a card selects it`);
    const xy = await H.screenOf(p, 'mon', plan.mon); ok(!!xy, `${kind}: the target bug is on screen`);
    if (xy) { await H.tapAt(p, xy, phone); await H.sleep(800); }
    ok(await p.evaluate(v => window.__bl.S.game.v > v, plan.v), `${kind}: tapping the bug plays the card`);
  } else ok(true, `${kind}: (no hit card had a target this hand)`);
  await H.idle(p);
  // a mech order: tap its chip, then a lit space
  const mv = await p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st); const x = L.BL.legal(st, a).find(q => q.t === 'pilot' && q.kind === 'move'); return x ? { mech: x.mech, to: x.to, v: st.v } : null; });
  if (mv) {
    await p.click(`#mechBox .mchip >> nth=${mv.mech}`); await H.sleep(500);
    ok(await p.evaluate(() => window.__bl.S.sel && window.__bl.S.sel.kind === 'mech'), `${kind}: tapping a mech chip selects the mech`);
    const xy = await H.spacePt(p, mv.to.s, mv.to.r); await H.tapAt(p, xy, phone); await H.sleep(900);
    const st = await p.evaluate(m => { const mc = window.__bl.S.game.mechs[m.mech]; return [mc.s, mc.r]; }, mv);
    ok(await p.evaluate(v => window.__bl.S.game.v > v, mv.v), `${kind}: tapping a lit space moves the mech (now at ${st})`);
  }
  await H.idle(p);
  // end turn; the Hive bot plays; it comes back to us
  await p.click('#panel .btn.go:has-text("End turn")'); await H.sleep(500);
  ok(await p.evaluate(() => window.__bl.S.game.turn.side === 'hive' || window.__bl.S.game.turn.n > 1), `${kind}: End turn hands over to the Hive`);
  ok(await H.myTurn(p), `${kind}: the Hive plays and it's our turn again`);
  // a raid, staged: the rift open and Anvil in the Deep with no bug beside it
  await H.stage(p, 'st.breach = 1; st.mons = st.mons.filter(m => !(m.s === 3 && m.r <= 1)); st.mons.forEach(m => { if (m.boss) m.hp = 0; }); st.mons = st.mons.filter(m => m.hp > 0); st.mechs[0].s = 3; st.mechs[0].r = 0; st.mechs[0].armor = BL.maxArmor(st.mechs[0]); st.mechs[0].down = false; st.used = {};');
  await H.idle(p);
  await p.click('#mechBox .mchip >> nth=0'); await H.sleep(400);
  ok(await p.isVisible('#panel button:has-text("Dive")'), `${kind}: the Dive button shows for a mech in the open rift`);
  await p.click('#panel button:has-text("Dive")'); await p.click('#yes');
  ok(await H.waitFor(p, () => { const L = window.__bl; return L.S.game.turn.step === 'raid' && !L.R.busy(); }, null, 200000), `${kind}: the Hive defends and it's our shot`);
  ok(await p.evaluate(() => window.__bl.R.cavern()), `${kind}: the raid cuts to the hive cavern`);
  const part = await H.screenOf(p, 'part', 'wp2'); if (part) { await H.tapAt(p, part, phone); await H.sleep(500); }
  ok(await p.evaluate(() => window.__bl.S.raidPart === 'wp2'), `${kind}: tapping a claw aims at it`);
  const v0 = await p.evaluate(() => window.__bl.S.game.v);
  await p.click('#panel .acts button.haz');
  ok(await H.waitFor(p, v => { const L = window.__bl; return L.S.game.v > v && !L.R.busy(); }, v0, 200000), `${kind}: the strike lands`);
  ok(await p.evaluate(() => window.__bl.S.game.mother.wp[2].plates + window.__bl.S.game.mother.wp[2].hp < 3), `${kind}: the blue claw is hurt`);
  if (await p.evaluate(() => window.__bl.S.game.turn.step === 'raidGo')) { await p.click('#panel button:has-text("Shoot back up")'); }
  ok(await H.waitFor(p, () => { const L = window.__bl; return !L.S.game.raid && !L.R.busy(); }, null, 200000), `${kind}: back up from the rift`);
  ok(await p.evaluate(() => !window.__bl.R.cavern() && !window.__bl.S.game.mechs[0].diving), `${kind}: the board is back and the mech is on the surface`);
  // Be the Hive
  await p.click('#menuBtn'); await p.click('#mLeave'); await H.sleep(500);
  await p.click('.tabs [data-mode=hive]'); await p.click('#startHive'); await H.sleep(300);
  if (await p.isVisible('#yes')) await p.click('#yes');
  ok(await H.myTurn(p), `${kind}: as the Hive, the defender bots play and it comes to us`);
  ok(await p.evaluate(() => window.__bl.S.game.turn.side === 'hive'), `${kind}: it's the Hive's turn`);
  for (let i = 0; i < 4; i++) {
    const h = await p.evaluate(() => { const L = window.__bl, st = L.S.game; if (st.turn.side !== 'hive' || st.turn.step !== 'hive') return null; const L2 = L.BL.legal(st, L.BL.actor(st)); if (L2.some(x => x.t === 'boss')) return { boss: true }; const x = L2.find(q => q.t === 'spawn'); return x ? { idx: st.hive.hand.indexOf(x.card), s: x.sector, v: st.v } : null; });
    if (!h) break;
    if (h.boss) { await H.tapAt(p, await H.spacePt(p, 2, 0), phone); await H.sleep(600); await H.idle(p); continue; }
    await p.click(`#panel .hand .card >> nth=${h.idx}`); await H.sleep(300);
    await H.tapAt(p, await H.spacePt(p, h.s, 0), phone); await H.sleep(700);
    ok(await p.evaluate(v => window.__bl.S.game.v > v, h.v), `${kind}: tap a bug card, tap a sector: it comes up`);
    await H.idle(p);
  }
  const canEnd = await p.evaluate(() => !document.querySelector('#panel button.hive:last-child') || !document.querySelector('#panel .acts button:last-child').disabled);
  if (await p.isVisible('#panel button:has-text("End the Hive turn")')) await p.click('#panel button:has-text("End the Hive turn")');
  ok(canEnd && await H.waitFor(p, () => window.__bl.S.game.turn.side === 'def', null, 30000), `${kind}: the Hive's turn ends, the defender bots go`);
  if (phone) { const bad = await p.evaluate(() => [...document.querySelectorAll('#game button')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 36 || b.getBoundingClientRect().width < 36)).map(b => b.textContent.trim().slice(0, 12))); ok(!bad.length, `phone: tap targets at least 36px ${bad.join('|')}`); const over = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1); ok(!over, 'phone: nothing spills sideways'); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
  await b.close();
}
(async () => {
  if (which !== 'phone') await run('desktop');
  if (which !== 'desktop') await run('phone');
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
