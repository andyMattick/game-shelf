// Screenshots of the key moments, desktop (1280x800) and phone (390x844), into tests/shots/.
// Each scene is staged from the engine: pieces placed, one turn resolved with chosen orders, then loaded so the
// screen replays that turn; the picture is taken at the tagged beat. Usage: node tests/shots.js [scene ...] [--phone|--desktop]
const { launch, page, wait, until } = require('./_util');
const URL = 'http://localhost:8800/silent-deep/index.html';
const OUT = __dirname + '/shots/';
const args = process.argv.slice(2), only = args.filter(a => !a.startsWith('--'));
// --prefix=review-after- names the files review-after-<scene>-<size>.png; --land adds the landscape phone (844x390)
const ALL = [['desktop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }], ['land', { width: 844, height: 390 }]];
const want = ALL.filter(([k]) => args.includes('--' + (k === 'land' ? 'land' : k)));
const sizes = want.length ? want : ALL.slice(0, args.includes('--all') ? 3 : 2);
const PREFIX = (args.find(a => a.startsWith('--prefix=')) || '').slice(9);
// --- staging, run inside the page ---
const STAGE = `window.__stage = function (o) {
  const players = o.players.map((side, i) => ({ name: side === 'sub' ? (i ? 'Aronnax' : 'Nemo') : ['Admiral Vey', 'Marshal Oru', 'Warden Ksa'][i % 3], side, bot: i !== o.me }));
  let st = SD.newGame({ seed: o.seed, players, mode: o.mode || 'hunt', obj: o.obj || 'card' });
  const pers = SD.personasOf(st);
  st.weatherPlan = st.weatherPlan.map(w => (w.kind === 'storm' ? { kind: 'clear', band: null } : w)); st.weather = st.weatherPlan[st.turn];
  const sub = st.subs[0];
  if (!sub.card) sub.card = o.card || 'h0';
  // play some turns with the bots, so there's history
  for (let k = 0; k < (o.warm || 0) && st.phase === 'plan'; k++) for (const pid of SD.waitingFor(st)) { st = SD.apply(st, pid, SD.botOrders(SD.viewFor(st, pid), pid, pers)); }
  if (o.open) for (let r = o.open[1]; r <= o.open[3]; r++) for (let c = o.open[0]; c <= o.open[2]; c++) if (st.terr[r * 9 + c] === 'R') st.terr[r * 9 + c] = '.';
  if (o.set) (new Function('st', 'SD', o.set))(st, SD);
  let seen = {};
  if (o.orders) {
    const ord = (new Function('st', 'SD', 'return (' + o.orders + ')'))(st, SD);
    for (const pid of SD.waitingFor(st)) st = SD.apply(st, pid, ord[pid] || SD.botOrders(SD.viewFor(st, pid), pid, pers));
  } else { const k = st.players[o.me].side === 'sub' ? 'sub' + o.me : 'alien'; seen[k] = st.ahist.length; }
  __sdTest.resumeLocal({ v: 1, game: st, setup: { players, mode: o.mode || 'hunt', obj: o.obj || 'card' }, seen });
  return true;
};`;
const hold = `(() => { const o = { t: 'alien', ships: {} }; for (const s of st.ships) if (s.alive) o.ships[s.id] = { to: { x: s.x, y: s.y }, act: null }; return o; })()`;
const SCENES = {
  // the Nautilus's instruments mid-game: the sonar scope, gauges, a course plotted
  'sub-instruments': { o: { seed: 41, players: ['sub', 'alien', 'alien'], me: 0, warm: 4, card: 'h1' }, after: async p => { await p.evaluate(() => { const v = __sd.view, me = v.me; __sd.plan.legs = [{ x: Math.round(me.x + 6), y: Math.round(me.y - 11) }]; __sd.plan.drive = 'cruise'; __sdTest.refresh(); }); } },
  // the viewport: a squid in the lamps
  'sub-viewport': { o: { seed: 42, players: ['sub', 'alien'], me: 0, warm: 2, set: "st.weatherPlan[st.turn] = st.weather = { kind: 'clear', band: null }; const s = st.subs[0]; s.x = 45; s.y = 66; s.depth = 'deep'; s.track.push({ x: 45, y: 76, depth: 'deep', turn: 0 }); const m = st.monsters[0]; m.alive = true; m.x = 45; m.y = 59; m.depth = 'deep'; st.terr = st.terr.map((t, i) => (i === 6 * 9 + 4 || i === 5 * 9 + 4) ? '.' : t);" }, after: async (p, R) => { await p.evaluate(() => { const R2 = __sdTest.R(); R2.porthole(true); }); await wait(2500); } },
  // the fleet's holographic grid with this turn's ripples
  'buoy-grid': { o: { seed: 43, players: ['sub', 'alien', 'alien'], me: 1, warm: 3 }, idle: true },
  // a salvo called on a square, then the splash and HIT
  'salvo-call': { o: { seed: 44, players: ['sub', 'alien'], me: 1, warm: 2, set: "const s = st.subs[0]; s.x = 44; s.y = 55; s.depth = 'shallow'; st.terr[5 * 9 + 4] = '.'; st.ships[2].x = 46; st.ships[2].y = 38; st.ships[1].x = 26; st.ships[1].y = 46; st.monsters.forEach(m => { if (Math.abs(m.x - 44) < 15 && Math.abs(m.y - 55) < 15) { m.x = 80; m.y = 20; } });" }, after: async p => { await p.evaluate(() => { const pl = __sd.plan; pl.ships[2].act = { k: 'salvo', sq: 'E6' }; pl.ships[2].to = { x: 50, y: 40 }; pl.ships[1].act = { k: 'salvo', sq: 'D6' }; pl.ships[1].to = { x: 30, y: 45 }; __sd.sel = 2; __sdTest.refresh(); }); } },
  'salvo-splash': { o: { seed: 44, players: ['sub', 'alien'], me: 1, warm: 2, set: "const s = st.subs[0]; s.x = 44; s.y = 55; s.depth = 'shallow'; st.terr[5 * 9 + 4] = '.'; st.ships[2].x = 46; st.ships[2].y = 38; st.ships[1].x = 26; st.ships[1].y = 46; st.monsters.forEach(m => { if (Math.abs(m.x - 44) < 15 && Math.abs(m.y - 55) < 15) { m.x = 80; m.y = 20; } });",
    orders: "{ 0: { t: 'sub', drive: 'stop', depth: 'shallow', legs: [], act: null }, 1: (() => { const o = " + hold + "; o.ships[2] = { to: { x: 50, y: 40 }, act: { k: 'salvo', sq: 'E6' } }; o.ships[1] = { to: { x: 30, y: 45 }, act: { k: 'salvo', sq: 'D6' } }; return o; })() }" }, beat: 'salvo', nth: 2, delay: 350 },
  // a ping: the fleet's blips, and the sub hearing it
  'ping-fleet': { o: { seed: 45, players: ['sub', 'alien'], me: 1, warm: 2, set: "const s = st.subs[0]; s.x = 40; s.y = 60; s.depth = 'deep'; st.ships[2].x = 46; st.ships[2].y = 50; st.ships[2].pingAt = 1; st.monsters[0].x = 58; st.monsters[0].y = 62; st.monsters[0].alive = true;",
    orders: "{ 0: { t: 'sub', drive: 'stop', depth: 'deep', legs: [], act: null }, 1: (() => { const o = " + hold + "; o.ships[2].act = { k: 'ping' }; return o; })() }" }, beat: 'ping', delay: 520 },
  'ping-sub': { o: { seed: 45, players: ['sub', 'alien'], me: 0, warm: 2, set: "const s = st.subs[0]; s.x = 40; s.y = 60; s.depth = 'deep'; st.ships[2].x = 46; st.ships[2].y = 50; st.ships[2].pingAt = 1;",
    orders: "{ 0: { t: 'sub', drive: 'stop', depth: 'deep', legs: [], act: null }, 1: (() => { const o = " + hold + "; o.ships[2].act = { k: 'ping' }; return o; })() }" }, beat: 'subping', delay: 650 },
  // the squid attacks
  'squid-attack': { o: { seed: 46, players: ['sub', 'alien'], me: 0, warm: 1, set: "const s = st.subs[0]; s.x = 40; s.y = 62; s.depth = 'deep'; const m = st.monsters[0]; m.alive = true; m.x = 43; m.y = 57; m.flee = 0; m.depth = 'deep'; st.monsters[1].x = 80; st.monsters[1].y = 15; st.terr = st.terr.map((t, i) => [5 * 9 + 3, 5 * 9 + 4, 6 * 9 + 4, 6 * 9 + 3].includes(i) ? '.' : t);",
    orders: "{ 0: { t: 'sub', drive: 'stop', depth: 'deep', legs: [], act: null } }" }, beat: 'hit', delay: 420 },
  // a surprise turn catches a probe shadowing the sub
  'surprise-turn': { o: { seed: 47, players: ['sub', 'alien'], me: 0, warm: 1, set: "const s = st.subs[0]; s.x = 45; s.y = 58; s.depth = 'deep'; st.probes.push({ id: 900, x: 45, y: 66, ttl: 3, alive: true, ship: 2, blind: 0 }); st.terr = st.terr.map((t, i) => [5 * 9 + 4, 6 * 9 + 4, 4 * 9 + 4].includes(i) ? '.' : t); st.monsters.forEach(m => { if (Math.abs(m.x - 45) < 20 && Math.abs(m.y - 60) < 20) { m.x = 10; m.y = 20; } });",
    orders: "{ 0: { t: 'sub', drive: 'cruise', depth: 'deep', legs: [{ x: 45, y: 51 }, { x: 45, y: 59 }], act: null } }" }, beat: 'shadow', delay: 500 },
  // the world from above and from below
  'world-above': { o: { seed: 48, players: ['sub', 'alien', 'alien'], me: 0, warm: 3 }, idle: true, cam: [0.25, 1.4, 0.92] },
  'world-below': { o: { seed: 48, players: ['sub', 'alien', 'alien'], me: 0, warm: 3, set: "const s = st.subs[0]; const sp = st.ships[0]; s.x = sp.x - 4; s.y = sp.y + 9; s.depth = 'deep'; st.ships[1].x = sp.x + 10; st.ships[1].y = sp.y + 6; st.terr = st.terr.map((t, i) => { const c = i % 9, r = Math.floor(i / 9); return Math.abs(c - Math.floor(sp.x / 10)) <= 1 && Math.abs(r - Math.floor(sp.y / 10)) <= 2 && t === 'R' ? '.' : t; });" }, idle: true,
    after: async p => { await p.evaluate(() => { const v = __sd.view, me = v.me, R = __sdTest.R(); R._debug.view(Math.PI + 0.35, -0.16, 0.15, (me.x - 45) / 10, (me.y - 45) / 10 - 0.7, -0.35); R._debug.snap(); }); await wait(2500); } },
  // the Nautilus close up, from below and abeam, the fleet's hulls overhead
  'sub-closeup': { o: { seed: 48, players: ['sub', 'alien', 'alien'], me: 0, warm: 3, set: "const s = st.subs[0]; const sp = st.ships[0]; s.x = sp.x - 4; s.y = sp.y + 9; s.depth = 'deep'; s.track.push({ x: s.x - 6, y: s.y + 8, depth: 'deep', turn: st.turn - 1 }); st.ships[1].x = sp.x + 10; st.ships[1].y = sp.y + 6; st.monsters.forEach(m => { if (Math.abs(m.x - s.x) < 25 && Math.abs(m.y - s.y) < 25) { m.x = s.x < 45 ? 85 : 5; m.y = 85; } }); st.terr = st.terr.map((t, i) => { const c = i % 9, r = Math.floor(i / 9); return Math.abs(c - Math.floor(sp.x / 10)) <= 2 && Math.abs(r - Math.floor(sp.y / 10)) <= 2 && (t === 'R' || t === 'K') ? '.' : t; });" }, idle: true,
    after: async p => { await p.evaluate(() => { const v = __sd.view, me = v.me, R = __sdTest.R(), f = R._debug.vis().me.face || 0; R._debug.view(f + 1.35, -0.05, 0.13, (me.x - 45) / 10, (me.y - 45) / 10, -0.85); R._debug.snap(); }); await wait(2500); } },
  'fleet-low': { o: { seed: 48, players: ['sub', 'alien', 'alien'], me: 1, warm: 3 }, idle: true, cam: [2.6, 0.42, 0.62] },
  // game over: the reveal and who you fought
  'game-over': { o: { seed: 49, players: ['sub', 'alien', 'alien'], me: 0, warm: 4, card: 'h0', set: "const s = st.subs[0]; s.card = 'h0'; const h = st.harbours[0], c = SD.sqCentre(h.c, h.r); s.x = c.x + 2; s.y = c.y; s.depth = 'shallow'; s.dock = 1; s.track.push({ x: c.x + 2, y: c.y, depth: 'shallow', turn: st.turn - 1 }); st.ships.forEach(sh => { if (Math.abs(sh.x - c.x) < 22 && Math.abs(sh.y - c.y) < 22) { sh.x = 60; sh.y = 60; } });",
    orders: "{ 0: { t: 'sub', drive: 'stop', depth: 'shallow', legs: [], act: null }, 1: " + hold.replace('st.ships) if (s.alive)', 'st.ships) if (s.alive && s.owner === 1)') + ", 2: " + hold.replace('st.ships) if (s.alive)', 'st.ships) if (s.alive && s.owner === 2)') + " }" }, sheet: true }
};
(async () => {
  const b = await launch();
  for (const [sz, vp] of sizes) for (const [name, sc] of Object.entries(SCENES)) {
    if (only.length && !only.includes(name)) continue;
    const p = await page(b, vp, sc.beat ? 1 : 0.05);
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.addScriptTag({ content: STAGE });
    try {
      await p.evaluate(o => __stage(o), Object.assign({ open: [1, 2, 7, 7] }, sc.o));
      if (sc.beat) {
        await until(p, a => { const s = __sdTest.R()._debug.started(); return s.filter(x => x.tag === a[0]).length >= a[1]; }, [sc.beat, sc.nth || 1], 120000, name + ' beat');
        await wait(sc.delay || 300); await p.evaluate(() => __sdTest.R().freeze(true));
      } else if (sc.sheet) {
        await until(p, () => !!document.querySelector('.sheet canvas'), null, 120000, name + ' sheet');
        await wait(400);
      } else {
        await until(p, () => !__sdTest.R().busy() && !!__sd.view, null, 60000, name + ' idle');
        if (sc.idle) await wait(600);
      }
      if (sc.cam) { await p.evaluate(c => { const R = __sdTest.R(); R._debug.view(c[0], c[1], c[2], c[3], c[4], c[5]); R._debug.snap(); }, sc.cam); await wait(1500); }
      if (sc.after) await sc.after(p);
      await wait(sc.beat ? 0 : 1200);
      await p.screenshot({ path: `${OUT}${PREFIX}${name}-${sz}.png` });
      console.log('shot', name, sz, p.errs.length ? 'ERRORS: ' + p.errs.slice(0, 2).join(' | ') : '');
    } catch (e) { console.log('FAILED', name, sz, e.message); await p.screenshot({ path: `${OUT}${PREFIX}${name}-${sz}-failed.png` }); }
    await p.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
