// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]: the game explains itself, in the browser.
//   1. the guided tour starts by itself in a first game, highlights each step's target (and never covers it), Back
//      works, "Try it now" waits for a real card play, Done ends it; it replays from ☰ and from How to play; Skip ends
//      it for good (a new game doesn't start it again);
//   2. the 💡 advice line names the bug about to smash a wall and the card that kills it; tapping it opens that bug's
//      card; ✕ turns it off and the ☰ menu turns it back on;
//   3. blocked actions explain themselves: a dim card's tap lists why, and the Dive button shows its ✓/✗ checklist;
//   4. resource beats: a brawl pops "+1 XP" (a toast with the total, the chip's XP counter ticks, the radio keeps it);
//      a boss kill says the rift is open;
//   5. "While you were away" sums up the Hive's turn; greed or go shows both choices with their numbers;
//   6. tap targets at least 44 px; no page errors. Screenshots: tests/shots/ux-<size>-*.jpg.
// (Under browser automation the tour stays off unless a test sets bl:tour to "", as this one does.)
const H = require('./helpers.js');
const path = require('path');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOT = n => path.join(__dirname, 'shots', `ux-${n}.jpg`);
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
const coach = p => p.evaluate(() => { const c = document.getElementById('coach'), hi = document.querySelector('.coachHi'); const a = c.getBoundingClientRect(), b = hi && hi.getBoundingClientRect(); return { vis: !c.classList.contains('hidden'), step: c.dataset.step, hi: hi ? (hi.id || hi.className.split(' ')[0]) : null, covers: !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom }; });
const toasts = p => p.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent));
async function newGame(p, tour) {
  await p.goto(H.URL); await p.evaluate(tour => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); localStorage.setItem('bl:fastBots', 'true'); if (tour) localStorage.setItem('bl:tour', '""'); }, tour); await p.reload(); await H.sleep(400);
  await p.click('#startDef'); return H.myTurn(p);
}
async function run(kind) {
  const phone = kind === 'phone', b = await H.launch(), errs = [];
  try {
    const ctx = await b.newContext(phone ? H.PHONE : H.DESK), p = await ctx.newPage(); H.watch(p, errs, kind);
    await p.addInitScript(() => { window.BL_TEST_SPEED = 0.3; });
    ok(await newGame(p, true), `${kind}: my turn`);

    // ---- 1. the guided tour ----
    ok(await H.waitFor(p, () => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'goal' && !!document.querySelector('#cityRow.coachHi'), null, 15000), `${kind}: the tour starts by itself in a first game, the cities highlighted`);
    await p.screenshot({ path: SHOT(`${kind}-1-tour-start`), type: 'jpeg', quality: 80 });
    const steps = [];
    for (let i = 0; i < 9; i++) {
      const c = await coach(p); steps.push(c.step + (c.hi ? '*' : '') + (c.covers ? '!' : ''));
      ok(c.vis && !!c.hi && !c.covers, `${kind}: tour step ${i + 1} "${c.step}": its target (${c.hi}) glows and the card keeps off it`);
      if (i === 1) { await p.click('#coach [data-back]'); await H.sleep(120); ok((await coach(p)).step === 'goal', `${kind}: tour Back works`); await p.click('#coach [data-next]'); await H.sleep(120); }
      if (c.step === 'try') {
        // "Try it now": a real card play moves the tour on by itself
        await p.screenshot({ path: SHOT(`${kind}-2-tour-try-it`), type: 'jpeg', quality: 80 });
        await H.idle(p);
        const idx = await p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st), lg = L.BL.legal(st, a); return st.hands[a].findIndex(id => lg.some(q => q.t === 'play' && q.mon != null && L.Help.sameCard(q.card, id))); });
        if (idx >= 0) {
          await p.click(`#panel .hand .card >> nth=${idx}`); await H.sleep(300);
          const lit = await p.evaluate(() => { const L = window.__bl, ui = L.S.sel && L.S.sel.kind === 'card'; if (!ui) return null; const a = L.BL.actor(L.S.game), x = L.BL.legal(L.S.game, a).find(q => q.t === 'play' && L.Help.sameCard(q.card, L.S.sel.card) && q.mon != null && (q.mech == null || L.S.selMech == null || q.mech === L.S.selMech)); return x ? { mon: x.mon, mech: x.mech } : null; });
          ok(!!lit, `${kind}: picking a bright card lights a bug it can hit`);
          if (lit && lit.mech != null) await p.evaluate(m => { const L = window.__bl; if (L.S.selMech == null) L.onTap({ kind: 'mech', id: m, sx: 100, sy: 100 }); }, lit.mech);
          if (lit) await p.evaluate(id => window.__bl.onTap({ kind: 'mon', id, sx: 100, sy: 100 }), lit.mon);
        } else {
          // no card has a bug in reach this deal: give a mech an order instead (the step waits for either)
          await p.click('#mechBox .mchip >> nth=0'); await H.sleep(250);
          const to = await p.evaluate(() => { const L = window.__bl, a = L.BL.actor(L.S.game), x = L.BL.legal(L.S.game, a).find(q => q.t === 'pilot' && q.mech === 0 && q.kind === 'move'); return x && x.to; });
          ok(!!to, `${kind}: no card has a target this deal, so a mech steps instead`);
          await p.evaluate(q => window.__bl.onTap({ kind: 'space', s: q.s, r: q.r, sx: 100, sy: 100 }), to);
        }
        ok(await H.waitFor(p, () => document.getElementById('coach').dataset.step === 'mechs', null, 30000), `${kind}: playing the card moves the tour on to the mechs`);
        await H.idle(p); continue;
      }
      if (c.step === 'xp' && !phone) await p.screenshot({ path: SHOT(`${kind}-3-tour-mechs`), type: 'jpeg', quality: 80 });
      if (c.step === 'advice') await p.screenshot({ path: SHOT(`${kind}-4-tour-advice`), type: 'jpeg', quality: 80 });
      await p.click('#coach [data-next]'); await H.sleep(150);
    }
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('bl:tour') === '"done"'), `${kind}: the tour runs through 9 steps and Done closes it (${steps.join(' ')}; * = a glowing target)`);
    await p.click('#menuBtn'); await p.click('#mTour'); await H.sleep(200);
    ok((await coach(p)).step === 'goal', `${kind}: ☰ replays the tour`);
    const sm0 = await small(p, '#coach button'); ok(!sm0.length, `${kind}: tour buttons are at least 44 px${sm0.length ? ' ' + JSON.stringify(sm0) : ''}`);
    await p.click('#coach [data-skip]'); await H.sleep(150);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('bl:tour') === '"done"'), `${kind}: Skip tour closes it`);
    await p.click('#menuBtn'); await p.click('#mRules'); await H.sleep(200);
    ok(await p.evaluate(() => /Help on screen/.test(document.getElementById('overlayRoot').textContent) && /💡 line/.test(document.getElementById('overlayRoot').textContent)), `${kind}: How to play explains the help on screen`);
    await p.click('#rTour'); await H.sleep(200);
    ok((await coach(p)).step === 'goal', `${kind}: How to play replays the tour`);
    await p.click('#coach [data-skip]'); await H.sleep(150);

    // ---- 2. the 💡 advice line ----
    await H.stage(p, `st.mons = []; st.mechs.forEach(mc => { mc.s = (mc.id * 2 + 3) % 6; mc.r = 0; mc.armor = BL.maxArmor(mc); mc.down = false; }); st.used = {}; st.breach = 0;
      st.mons.push({ id: st.nid++, kind: 'razor', boss: false, s: 1, r: 3, hp: 2, max: 2, frozen: 0, curled: false, power: 0, claw: 1 });
      const me = st.turn.pid, pick = (k, ring, col) => BL.DCARDS.find(c => c.k === k && (ring == null || c.ring === ring) && (col == null || c.col === col)).id;
      const want = [pick('wing', null, 0), pick('hit', 2, 0), pick('rebuild')]; for (const k in st.hands) st.hands[k] = st.hands[k].filter(id => !want.includes(id)); st.deck = st.deck.filter(id => !want.includes(id)); st.discard = st.discard.filter(id => !want.includes(id)); st.hands[me] = want;`);
    await H.idle(p); await H.sleep(300);
    const line = await p.evaluate(() => { const b = document.getElementById('coachLine'); return { vis: !b.classList.contains('hidden'), t: b.textContent, k: b.dataset.k }; });
    ok(line.vis && line.k === 'wall' && line.t.includes('The Razorback in the red Shallows smashes the Saltmere wall next turn: your Red Strike Wing kills it'), `${kind}: the 💡 line: "${line.t}"`);
    await p.click('#coachLine .go2'); await H.sleep(phone ? 1600 : 1200);
    ok(await p.evaluate(() => !document.getElementById('card').classList.contains('hidden') && /Razorback/.test(document.getElementById('card').textContent) && /Next Hive turn:/.test(document.getElementById('card').textContent)), `${kind}: tapping it flies to the bug and opens its card`);
    await p.screenshot({ path: SHOT(`${kind}-5-advice-line`), type: 'jpeg', quality: 80 });
    await p.evaluate(() => window.__bl.hideCard());
    await p.click('#coachLine .x'); await H.sleep(150);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('bl:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await p.click('#menuBtn'); await p.click('#mCoach'); await H.sleep(150);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the ☰ menu turns it back on`);

    // ---- 3. blocked actions explain themselves ----
    const dead = await p.$('#panel .hand .card.dead:has-text("Seawall")');
    ok(!!dead, `${kind}: Seawall Crew is dim (every wall is standing)`);
    if (dead) { await dead.click(); await H.sleep(200); const T = await toasts(p); ok(T.some(t => /Seawall Crew: nothing to use it on yet/.test(t) && /✗ every wall is standing/.test(t)), `${kind}: tapping a dim card says why: ${JSON.stringify(T.slice(-1))}`); }
    await H.stage(p, `st.breach = 1; st.mechs[0].s = 1; st.mechs[0].r = 2; st.mechs[0].armor = 1; st.used = {};`); await H.idle(p);
    await p.click('#mechBox .mchip >> nth=0'); await H.sleep(300);
    const dv = await p.evaluate(() => { const b = [...document.querySelectorAll('#panel .acts button')].find(x => /Dive/.test(x.textContent)); return { off: b && b.getAttribute('aria-disabled'), chk: [...document.querySelectorAll('#panel .chk span')].map(s => s.textContent) }; });
    ok(dv.off === 'true' && dv.chk.includes('✓ the rift is open (1 dive ready)') && dv.chk.includes('✗ in the Shelf: dive from the Deep or Trench (1 ring further in)') && dv.chk.includes('✗ 1 armour (needs 2)'), `${kind}: the Dive button is grey with its checklist: ${dv.chk.join(' | ')}`);
    await p.screenshot({ path: SHOT(`${kind}-6-dive-checklist`), type: 'jpeg', quality: 80 });
    await p.click('#panel .acts button:has-text("Dive")', { force: true }); await H.sleep(200);
    ok((await toasts(p)).some(t => /Anvil can't dive yet/.test(t) && /✗ 1 armour \(needs 2\)/.test(t)), `${kind}: tapping it lists what is missing`);
    const sm1 = await small(p, '#panel .acts .btn, #coachLine button, #mechBox .mchip');
    ok(!sm1.length, `${kind}: buttons are at least 44 px${sm1.length ? ' ' + JSON.stringify(sm1.slice(0, 4)) : ''}`);
    await p.click('#panel .acts button:has-text("Done")'); await H.sleep(150);

    // ---- 4. resource beats: XP and the rift ----
    await H.stage(p, `st.mons = st.mons.filter(m => !(m.s === 0 && m.r === 3)); st.mechs[0].s = 0; st.mechs[0].r = 3; st.mechs[0].armor = 6; st.mechs[0].xp = 2; st.used = {};
      st.mons.push({ id: 9001, kind: 'crawler', boss: false, s: 0, r: 3, hp: 1, max: 1, frozen: 0, curled: false, power: 0, claw: 1 });`);
    await H.idle(p);
    ok(await p.evaluate(() => /XP 2\/6/.test(document.querySelector('#mechBox .mchip').textContent)), `${kind}: Anvil's chip reads XP 2/6`);
    await p.click('#mechBox .mchip >> nth=0'); await H.sleep(250);
    await p.evaluate(() => window.__bl.onTap({ kind: 'mon', id: 9001, sx: 100, sy: 100 }));
    ok(await H.waitFor(p, () => (window.__bl.S.flowLog || []).filter(x => x.kind === 'xp').length >= 2, null, 30000), `${kind}: the XP beats play`);
    const fl = await p.evaluate(() => window.__bl.S.flowLog.filter(x => x.kind === 'xp').map(x => x.t));
    ok(fl[0] === '+1 XP for Anvil (3 of 6 to level 1)' && fl[1] === '+1 XP for Anvil (4 of 6 to level 1)', `${kind}: the toasts say "${fl.join('", "')}"`);
    ok((await toasts(p)).some(t => /\+1 XP for Anvil/.test(t)), `${kind}: the XP toast is on screen`);
    await p.screenshot({ path: SHOT(`${kind}-7-xp-beat`), type: 'jpeg', quality: 80 });
    await H.idle(p); await H.sleep(300);
    ok(await p.evaluate(() => /XP 4\/6/.test(document.querySelector('#mechBox .mchip').textContent) && parseFloat(document.querySelector('#mechBox .mchip .xpb i').style.width) > 60), `${kind}: the chip's XP counter ticks to 4/6 and its bar fills`);
    ok(await p.evaluate(() => [...document.querySelectorAll('#log .flow')].some(d => d.textContent === '+1 XP for Anvil (4 of 6 to level 1)')), `${kind}: the radio keeps it`);
    await H.stage(p, `st.mechs[0].s = 0; st.mechs[0].r = 3; st.mechs[0].armor = 6; st.used = {}; st.breach = 0; st.mons = st.mons.filter(m => !(m.s === 0 && m.r === 3));
      st.mons.push({ id: 9002, kind: 'brood', boss: true, s: 0, r: 3, hp: 1, max: 5, frozen: 0, curled: false, power: 0, claw: 2 });`);
    await H.idle(p);
    await p.click('#mechBox .mchip >> nth=0'); await H.sleep(250);
    await p.evaluate(() => window.__bl.onTap({ kind: 'mon', id: 9002, sx: 100, sy: 100 }));
    ok(await H.waitFor(p, () => (window.__bl.S.flowLog || []).some(x => x.kind === 'breach'), null, 40000), `${kind}: a boss kill: the rift-open beat plays`);
    ok(await p.evaluate(() => window.__bl.S.flowLog.some(x => x.t === '🌀 The rift is open: 1 dive ready. A mech in the Deep or Trench can dive.')), `${kind}: it says "The rift is open: 1 dive ready"`);
    await H.idle(p); await H.sleep(300);
    if (await p.evaluate(() => window.__bl.S.game.turn.step === 'level')) { await p.click('#panel .choice button >> nth=0'); await H.idle(p); }

    // ---- 5. while you were away; greed or go ----
    await H.stage(p, `st.walls[1] = 1; st.mons.push({ id: 9003, kind: 'razor', boss: false, s: 1, r: 3, hp: 2, max: 2, frozen: 0, curled: false, power: 0, claw: 1 }); st.mechs.forEach(mc => { if (mc.s === 1 && mc.r === 3) mc.r = 2; });`);
    await H.idle(p);
    await p.click('#panel .btn.go:has-text("End turn")');
    ok(await H.myTurn(p), `${kind}: back to my turn`); await H.sleep(400);
    const aw = await p.evaluate(() => { const b = document.getElementById('away'); return !b.classList.contains('hidden') && b.textContent; });
    ok(!!aw && /While you were away/.test(aw) && /The Saltmere wall fell/.test(aw), `${kind}: "While you were away": ${aw && aw.slice(19, 160)}`);
    await p.screenshot({ path: SHOT(`${kind}-8-while-away`), type: 'jpeg', quality: 80 });
    const sm2 = await small(p, '#away button'); ok(!sm2.length, `${kind}: its ✕ is at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);
    await p.click('#away button'); await H.sleep(150); ok(await p.evaluate(() => document.getElementById('away').classList.contains('hidden')), `${kind}: ✕ closes it`);
    // a raid: greed or go, side by side
    await H.stage(p, `st.breach = 1; st.mons = st.mons.filter(m => !(m.s === 3 && m.r <= 1)); st.mechs[0].s = 3; st.mechs[0].r = 0; st.mechs[0].armor = BL.maxArmor(st.mechs[0]); st.mechs[0].down = false; st.used = {};`);
    await H.idle(p);
    await p.click('#mechBox .mchip >> nth=0'); await H.sleep(300);
    await p.click('#panel button:has-text("Dive into the rift")'); await p.click('#yes');
    ok(await H.waitFor(p, () => { const L = window.__bl; return L.S.game.turn.step === 'raid' && !L.R.busy(); }, null, 200000), `${kind}: the dive: our shot`);
    const rl = await p.evaluate(() => document.getElementById('coachLine').textContent);
    ok(/Round 1 of 4: strike/.test(rl), `${kind}: the 💡 line in the cavern: "${rl}"`);
    await p.click('#panel .acts button.haz');
    ok(await H.waitFor(p, () => { const L = window.__bl; return (L.S.game.turn.step === 'raidGo' || !L.S.game.raid) && !L.R.busy(); }, null, 200000), `${kind}: the strike lands`);
    if (await p.evaluate(() => window.__bl.S.game.turn.step === 'raidGo')) {
      const ch = await p.evaluate(() => [...document.querySelectorAll('#panel .choice button')].map(b => b.textContent));
      ok(ch.length === 2 && /One more shot/.test(ch[0]) && /her claw hits for \d/.test(ch[0]) && /Shoot back up/.test(ch[1]) && /\+3 XP/.test(ch[1]), `${kind}: greed or go, side by side with the numbers`);
      await p.screenshot({ path: SHOT(`${kind}-9-greed-or-go`), type: 'jpeg', quality: 80 });
      const sm3 = await small(p, '#panel .choice button'); ok(!sm3.length, `${kind}: the choices are at least 44 px`);
      await p.click('#panel .choice button:has-text("Shoot back up")');
      ok(await H.waitFor(p, () => { const L = window.__bl; return !L.S.game.raid && !L.R.busy(); }, null, 200000), `${kind}: back up from the rift`);
      ok(await p.evaluate(() => window.__bl.S.flowLog.some(x => /^\+3 XP for Anvil/.test(x.t))), `${kind}: coming home pops +3 XP`);
    }

    // ---- Skip ends the tour for good: a new game doesn't start it ----
    if (!phone) {
      await p.evaluate(() => { const g = window.__bl.S; g.game = null; }); await p.goto(H.URL); await H.sleep(300);
      await p.evaluate(() => localStorage.removeItem('arcade:save:bl')); await p.reload(); await H.sleep(300);
      await p.click('#startDef'); await H.myTurn(p); await H.sleep(2500);
      ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('bl:tour') === '"done"'), `${kind}: after the tour is done or skipped, a new game doesn't start it again`);
    }
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => { const list = which === 'both' ? ['desktop', 'phone'] : [which]; for (const k of list) await run(k); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0); })();
