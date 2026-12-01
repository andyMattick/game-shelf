// NODE_PATH=$(npm root -g) node tests/shots.js [desktop|phone|land] [tag]: screenshots of the key moments into tests/shots/:
// the start, bugs mid-ring, a mech brawl, a boss arriving, a wall breach, a city falling, the dive, a raid in the cavern,
// the shoot back up, the Hive player's screen, and game over with "Who you fought". Moments are staged (the game state
// set up for them), then played by the real renderer, and caught while their beat is on screen.
const H = require('./helpers.js');
const path = require('path');
const kind = process.argv[2] || 'desktop', TAG = process.argv[3] || 'shot', phone = kind !== 'desktop';
const OUT = path.join(__dirname, 'shots');
(async () => {
  const b = await H.launch(), ctx = await b.newContext(kind === 'land' ? H.LAND : phone ? H.PHONE : H.DESK), p = await ctx.newPage(), errs = []; H.watch(p, errs, kind);
  if (process.env.BL_SPEED) await p.addInitScript(k => { window.BL_TEST_SPEED = +k; }, process.env.BL_SPEED); // optional: shorter beats under software GL
  const shot = name => p.screenshot({ path: path.join(OUT, `${TAG}-${kind}-${name}.jpg`), type: 'jpeg', quality: 80 });
  const waitTag = async (tag, after) => { const ok = await H.waitFor(p, t => window.__bl.R._debug.cur() === t, tag, 120000); await H.sleep(after || 350); return ok; };
  await p.goto(H.URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Andy' })); }); await p.reload(); await H.sleep(1200);
  await shot('00-title');
  await p.evaluate(() => { window.__stageKeepCities = true; });
  await p.click('#startDef'); await H.myTurn(p); await H.sleep(1500); await shot('01-start');
  // bugs mid-ring
  await H.ffwd(p, 'st.mons.filter(m=>m.r>=1&&m.r<=3).length >= 7 && st.turn.side === "def" && st.turn.step === "act" && !st.players[BL.actor(st)].bot', 400);
  await H.idle(p); await H.sleep(1500); await shot('02-mid-ring');
  // a mech brawl: Anvil wades into an Ironshell in the front sector
  await H.stage(p, 'st.mons = st.mons.filter(m => !(m.s === 3 && m.r === 2)); st.mons.push({ id: st.nid++, kind: "shell", boss: false, s: 3, r: 2, hp: 3, max: 3, frozen: 0, curled: false, power: 0, claw: 1 }); st.mons.push({ id: st.nid++, kind: "razor", boss: false, s: 3, r: 2, hp: 2, max: 2, frozen: 0, curled: false, power: 0, claw: 1 }); const mc = st.mechs[0]; mc.s = 3; mc.r = 2; mc.down = false; mc.armor = 6; mc.gear = ["sword", "pods"]; mc.level = 2; st.used = {};');
  await H.idle(p); await H.sleep(800);
  await p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st); const x = L.BL.legal(st, a).find(q => q.t === 'pilot' && q.mech === 0 && q.kind === 'brawl' && st.mons.find(m => m.id === q.mon).kind === 'shell'); L.commit(a, x); });
  await waitTag('brawl', 260); await shot('03-mech-brawl');
  await H.idle(p);
  // a boss arrives (the camera pulls in, the rift flares)
  await H.stage(p, 'const id = st.hc.length; st.hc.push({ id, k: "boss", boss: "iron" }); st.hive.incoming = [{ id, due: 0 }]; st.hive.turns = st.hive.turns || 1; for (let i = 0; i < 5; i++) st.mons.push({ id: st.nid++, kind: "crawler", boss: false, s: i, r: 1, hp: 1, max: 1, frozen: 0, curled: false, power: 0, claw: 1 });');
  await H.idle(p);
  await p.evaluate(() => { const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'end' }); });
  await waitTag('boss', 1100); await shot('04-boss-arrives');
  await H.myTurn(p); await H.sleep(600);
  // a wall breach at the front
  await H.stage(p, 'st.mons = st.mons.filter(m => !m.boss); st.walls[3] = 1; st.fort[3] = 0; st.mons.push({ id: st.nid++, kind: "razor", boss: false, s: 3, r: 3, hp: 2, max: 2, frozen: 0, curled: false, power: 0, claw: 1 }); st.mechs.forEach((mc, i) => { mc.s = [0, 1, 5][i]; mc.r = 1; mc.diving = false; mc.down = false; }); st.hive.incoming = [];');
  await H.idle(p);
  await p.evaluate(() => { const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'end' }); });
  await waitTag('wall', 380); await shot('05-wall-breach');
  await H.myTurn(p); await H.sleep(400);
  // a city falls
  await H.stage(p, 'st.mons = st.mons.filter(m => !(m.s === 3 || m.s === 2) && !m.boss); st.walls[3] = 0; st.cities[3] = 1; st.mons.push({ id: st.nid++, kind: "shell", boss: false, s: 3, r: 3, hp: 3, max: 3, frozen: 0, curled: false, power: 0, claw: 1 }); st.mechs.forEach((mc, i) => { mc.s = [0, 1, 5][i]; mc.r = 1; }); st.hive.incoming = [];');
  await H.idle(p);
  await p.evaluate(() => { const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'end' }); });
  await waitTag('city', 500); await shot('06-city-falls');
  await H.myTurn(p); await H.sleep(400);
  // the dive
  await H.stage(p, 'st.breach = 1; st.mons = st.mons.filter(m => !(m.s === 3 && m.r <= 1) && !m.boss); const mc = st.mechs[1]; mc.s = 3; mc.r = 0; mc.armor = 4; mc.down = false; mc.diving = false; mc.gear = ["thrust", "shield"]; mc.level = 2; st.used = {}; st.mother = { phase: 1, wp: [{ plates: 1, hp: 1 }, { plates: 0, hp: 1 }, { plates: 1, hp: 1 }], guards: 0, heart: BL.MOTHER.heart, core: BL.MOTHER.core };');
  await H.idle(p); await H.sleep(500);
  await p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st); L.commit(a, { t: 'pilot', mech: 1, kind: 'dive' }); });
  await waitTag('dive', 700); await shot('07-dive');
  await H.waitFor(p, () => { const L = window.__bl; return L.S.game.turn.step === 'raid' && !L.R.busy(); }, null, 200000); await H.sleep(1200);
  await p.evaluate(() => { window.__bl.S.raidPart = 'wp2'; window.__bl.refresh(); window.__bl.onState(); }); await H.sleep(600);
  await shot('08-raid-cavern');
  await p.evaluate(() => { const L = window.__bl, st = L.S.game; const part = L.BL.legal(st, L.BL.actor(st)).find(x => x.t === 'shot' && x.part === 'wp2' && x.card == null) || L.BL.legal(st, L.BL.actor(st)).find(x => x.t === 'shot'); L.commit(L.BL.actor(st), part); });
  await waitTag('strike', 300); await shot('09-raid-strike');
  await H.waitFor(p, () => { const L = window.__bl; return L.S.game.turn.step !== 'raid' && !L.R.busy(); }, null, 200000); await H.sleep(400);
  await shot('10-raid-greed');
  if (await p.evaluate(() => window.__bl.S.game.turn.step === 'raidGo')) {
    await p.evaluate(() => { const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'rise' }); });
    await waitTag('rise', 700); await shot('11-shoot-back-up');
  }
  await H.idle(p);
  // the Mother's phase 2 (brood heart and guards) and phase 3 (the burning core): stage a raid on each
  for (const [ph, name] of [[2, '08b-raid-heart'], [3, '08c-raid-core']]) {
    await H.myTurn(p);
    await H.stage(p, `st.breach = 1; st.mons = st.mons.filter(m => !(m.s === 3 && m.r <= 1) && !m.boss); const mc = st.mechs[0]; mc.s = 3; mc.r = 0; mc.armor = 6; mc.down = false; mc.diving = false; mc.gear = ['sword', 'pods']; mc.level = 2; st.used = {}; st.mother = { phase: ${ph}, wp: [{ plates: 0, hp: 0 }, { plates: 0, hp: 0 }, { plates: 0, hp: 0 }], guards: ${ph === 2 ? 2 : 0}, heart: ${ph === 2 ? 4 : 0}, core: 3 };`);
    await H.idle(p); await H.sleep(300);
    await p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st); L.commit(a, { t: 'pilot', mech: 0, kind: 'dive' }); });
    await H.waitFor(p, () => { const L = window.__bl; return L.S.game.turn.step === 'raid' && !L.R.busy(); }, null, 200000); await H.sleep(1500);
    await shot(name);
    await p.evaluate(() => { const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'rise' }); });
    await H.idle(p);
  }
  // the Hive player's screen
  await p.click('#menuBtn'); await p.click('#mLeave'); await H.sleep(500);
  await p.click('.tabs [data-mode=hive]'); await p.click('#startHive'); await H.sleep(300); if (await p.isVisible('#yes')) await p.click('#yes');
  await H.myTurn(p);
  await H.ffwd(p, 'st.turn.side === "hive" && st.turn.step === "hive" && st.hive.played === 0 && st.mons.length >= 8 && !BL.legal(st, BL.actor(st)).some(x => x.t === "boss") && st.hive.hand.some(id => st.hc[id].k === "bug")', 3000);
  await H.idle(p); await H.sleep(800);
  const idx = await p.evaluate(() => { const st = window.__bl.S.game; return st.hive.hand.findIndex(id => st.hc[id].k === 'bug'); });
  await p.click(`#panel .hand .card >> nth=${idx}`); await H.sleep(1200); await shot('12-hive-player');
  // game over with "Who you fought": a defender's loss to the Hive bot
  if (await p.isVisible('#panel button:has-text("Cancel")')) await p.click('#panel button:has-text("Cancel")'); await p.click('#menuBtn'); await p.click('#mLeave'); await H.sleep(400);
  await p.evaluate(() => { window.__stageKeepCities = false; }); await p.click('.tabs [data-mode=def]'); await p.click('#defAdd'); await p.click('#startDef'); await H.sleep(300); if (await p.isVisible('#yes')) await p.click('#yes');
  await H.myTurn(p);
  await H.stage(p, 'st.cities = [0, 0, 0, 1, 0, 0]; st.walls[3] = 0; st.mons.push({ id: st.nid++, kind: "shell", boss: false, s: 3, r: 3, hp: 3, max: 3, frozen: 0, curled: false, power: 0, claw: 1 }); st.mechs.forEach((mc, i) => { mc.s = [0, 1, 5][i]; mc.r = 1; mc.level = i + 1; mc.gear = [["sword"], ["shield", "pods"], ["core", "drones", "plate"]][i]; }); st.raids = 3; st.stats.motherDmg = 11; st.stats.bossKills = 4;');
  await H.idle(p);
  await p.evaluate(() => { const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'end' }); });
  await H.waitFor(p, () => !!document.querySelector('#overlayRoot .big2'), null, 200000); await H.sleep(900);
  await shot('13-game-over');
  console.log(errs.length ? errs.slice(0, 8).join('\n') : 'no page errors');
  await b.close();
})();
