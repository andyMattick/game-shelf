// NODE_PATH=$(npm root -g) node tests/shots.js [desktop|phone|both] [scene,scene]: the screenshots in tests/shots/
// (shot-<device>-NN-<scene>.jpg). Each scene is staged from a real game: a 4-fleet standard game fast-forwarded a few
// rounds, then the state set up for the moment (your base with defences, a hive mother, a suppressed base, a rival
// in your system) and the real beat played: the jump, the landing, the surface battle, the space battle, the
// infestation card and an outbreak chain, then the end sheet.
const H = require('./helpers.js');
const path = require('path');
// review sizes: NODE_PATH=$(npm root -g) LF_SHOT=review-after node tests/shots.js desk1280,desk1920,lap1366,tab1024,phone390,phone844 [scenes]
const which = process.argv[2] || 'both', only = process.argv[3] ? process.argv[3].split(',') : null, PFX = process.env.LF_SHOT || 'shot';
const SIZES = { desk1280: { viewport: { width: 1280, height: 800 } }, desk1920: { viewport: { width: 1920, height: 1080 } }, lap1366: { viewport: { width: 1366, height: 768 } }, tab1024: { viewport: { width: 1024, height: 768 }, hasTouch: true }, phone390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, phone844: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const shot = (p, dev, n, name) => p.screenshot({ path: path.join(__dirname, 'shots', `${PFX}-${dev}-${String(n).padStart(2, '0')}-${name}.jpg`), type: 'jpeg', quality: 82 });
async function stage(p, fn, arg) { await p.evaluate(([src, arg]) => { const L = window.__lf, st = JSON.parse(JSON.stringify(L.S.game)); (new Function('st', 'L', 'arg', src))(st, L, arg); L.S.game = st; L.R.setState(null); L.onState(); }, [fn.toString().replace(/^[^{]*{/, '').replace(/}\s*$/, ''), arg]); await H.sleep(600); }
async function waitArena(p, ms) { return H.waitFor(p, () => window.__lf.R.arenaOn(), null, ms || 30000); }
async function run(dev) {
  const cfg = SIZES[dev] || (dev === 'phone' ? H.PHONE : H.DESK), phone = cfg.viewport.width < 560 || (cfg.viewport.height < 500), b = await H.launch(), errs = [];
  try {
    const ctx = await b.newContext(cfg), p = await ctx.newPage(); H.watch(p, errs, dev);
    await p.addInitScript(() => { window.LF_TEST_SPEED = 0.2; });
    await H.start(p, 4, 'standard', { 'lf:fastBots': true }); await H.myTurn(p, 120000);
    await H.ffwd(p, 'st.round >= 5 && LF.actor(st) === 0 && st.turn.step === "jump"'); await H.idle(p);
    await p.evaluate(() => { window.LF_TEST_SPEED = undefined; document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); });
    const want = k => !only || only.includes(k);
    // stage the Reach: my active station in a ring system with my base (and defences), a hive mother next to it, a
    // suppressed base of mine elsewhere, the other stations of my relay spread round the ring
    await stage(p, () => {
      const LF = L.LF, me = st.players[0], s = st.stations[st.turn.sid]; const sys = LF.reach(st, s.sys).find(o => o.d === 1 && o.to !== 0).to;
      const ps = LF.planetsIn(st, sys).filter(LF.isGround); const bp = ps.find(q => q.site) || ps[0]; bp.site = true; const q = st.pl[bp.id];
      Object.assign(q, { holder: 0, trp: 2, min: 3, pik: 2, sct: 0, bugs: 0, hive: 0, ore: 6, base: { owner: 0, def: { gun: 2, shd: 1, sil: 1, mine: 1, plat: 1 } } });
      const hv = ps.find(x => x.id !== bp.id); if (hv) Object.assign(st.pl[hv.id], { bugs: 9, hive: 12, holder: null, trp: 0, min: 0, pik: 0, sct: 0, base: null });
      for (const x of ps) if (!me.known.includes(x.id)) me.known.push(x.id);
      const other = LF.planetsIn(st, ((sys + 2) % st.map.ringN) + 1).filter(x => LF.isGround(x) && x.site)[0];
      if (other) { Object.assign(st.pl[other.id], { holder: 0, trp: 0, min: 0, pik: 0, bugs: 4, hive: 0, base: { owner: 0, def: { gun: 0, shd: 0, sil: 0, mine: 0, plat: 0 }, down: true } }); if (!me.known.includes(other.id)) me.known.push(other.id); }
      s.ships.trp = Math.max(6, s.ships.trp); s.ships.min = Math.max(2, s.ships.min); s.ships.gun = Math.max(3, s.ships.gun); s.ships.car = Math.max(1, s.ships.car);
      me.credits = 40; window.__shot = { sys, base: bp.id, hive: hv && hv.id, sup: other && other.id };
    });
    const info = await p.evaluate(() => window.__shot);
    if (want('galaxy')) { await p.evaluate(() => window.__lf.R.home()); await H.sleep(4000); await shot(p, dev, 1, 'galaxy-map'); }
    if (want('relay')) { await p.evaluate(() => { const R = window.__lf.R; R.home(); R._debug.view(R._debug.cam().ty.yaw, 0.85, R._debug.fitDist() * 0.9, 0, 0); }); await H.sleep(3000); await shot(p, dev, 8, 'relay-of-4'); await p.evaluate(() => window.__lf.R._debug.release()); }
    // jump into the staged system and look at it
    await p.evaluate(async sys => { const L = window.__lf; await L.commit(0, { t: 'jump', to: sys }); }, info.sys); await H.idle(p);
    if (want('system')) { await p.evaluate(sys => window.__lf.R.flySys(sys), info.sys); await H.sleep(4500); await shot(p, dev, 2, 'system-orbiting-planets'); }
    if (want('base')) { await p.evaluate(id => { const R = window.__lf.R; R.flyPlanet(id); R.zoom(1.7); }, info.base); await H.sleep(4500); await shot(p, dev, 6, 'base-with-defences'); }
    if (want('hive') && info.hive != null) { await p.evaluate(id => { const R = window.__lf.R; R.flyPlanet(id); R.zoom(1.3); }, info.hive); await H.sleep(4500); await shot(p, dev, 10, 'hive-mother-world'); }
    if (want('suppressed') && info.sup != null) { await p.evaluate(id => { window.__lf.R.flyPlanet(id); }, info.sup); await H.sleep(4500); await p.evaluate(([id, phone]) => { const L = window.__lf, q = L.R._debug.planetXY(id); L.showCard(L.planetCard(id), phone ? null : q[0] + 140, phone ? null : q[1], true); if (!phone) Object.assign(document.getElementById('card').style, { left: '12px', top: '12px' }); }, [info.sup, phone]); await H.sleep(500); await shot(p, dev, 12, 'suppressed-base'); await p.evaluate(() => window.__lf.hideCard()); }
    // a landing: the dropships in flight
    if (want('drop')) {
      const target = await p.evaluate(sys => { const L = window.__lf, st = L.S.game; return L.LF.planetsIn(st, sys).filter(L.LF.isGround).find(q => st.pl[q.id].bugs === 0 && st.pl[q.id].holder == null && !st.pl[q.id].base) || L.LF.planetsIn(st, sys).filter(L.LF.isGround).find(q => st.pl[q.id].holder === 0); }, info.sys);
      await p.evaluate(sys => { const R = window.__lf.R; R.flySys(sys); R.zoom(1.35); }, info.sys); await H.sleep(3000);
      await p.evaluate(id => window.__lf.commit(0, { t: 'drop', planet: id, ships: { min: 2, sct: 1 } }), target.id); await H.sleep(phone ? 1800 : 1500); await shot(p, dev, 3, 'station-dropping-ships'); await H.idle(p);
    }
    // a surface battle on the hive mother's world (watched in the arena)
    if (want('surface') && info.hive != null) {
      await p.evaluate(id => window.__lf.commit(0, { t: 'drop', planet: id, ships: { trp: 4 }, order: 'raid' }), info.hive);
      if (await waitArena(p)) { await H.sleep(phone ? 3500 : 4000); await shot(p, dev, 4, 'surface-battle'); await p.evaluate(() => window.__lf.R.arenaSkip()); }
      await H.idle(p);
    }
    // a space battle: a rival station arrives and we attack it
    if (want('space')) {
      await stage(p, () => { const s = st.stations[st.turn.sid], T = st.stations.find(x => x.pid === 1 && x.alive); T.sys = s.sys; T.ships.des = Math.max(2, T.ships.des); T.ships.car = Math.max(1, T.ships.car); st.turn.attacked = false; });
      await p.evaluate(() => { const L = window.__lf, st = L.S.game, T = st.stations.find(x => x.pid === 1 && x.alive && x.sys === st.stations[st.turn.sid].sys); L.commit(0, { t: 'attack', station: T.id, stance: 'aggressive', aim: 'war' }); });
      if (await waitArena(p)) { await H.sleep(phone ? 5500 : 6500); await shot(p, dev, 5, 'space-battle'); await p.evaluate(() => window.__lf.R.arenaSkip()); }
      await H.idle(p);
    }
    // a bot's turn: what the dock shows while the others move
    if (want('botturn')) {
      await p.evaluate(() => { localStorage.setItem('lf:fastBots', 'false'); localStorage.setItem('lf:scenes', 'false'); window.__lfSeqLog = []; });
      await p.evaluate(() => window.__lf.commit(0, { t: 'end' }));
      await H.waitFor(p, () => (window.__lfSeqLog || []).some(x => x.stage === 'move' && x.pid !== 0), null, 90000); await H.sleep(700); await shot(p, dev, 13, 'bot-turn');
      await p.evaluate(() => { localStorage.setItem('lf:scenes', 'true'); localStorage.setItem('lf:fastBots', 'true'); });
      await H.myTurn(p, 300000); await p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); });
    }
    // the infestation card and an outbreak chain: my base's neighbour, a hive mother, is the next card
    if (want('card') || want('outbreak')) {
      await stage(p, arg => { st.deck = st.deck.filter(x => x !== arg.hive); st.deck.unshift(arg.hive); st.pl[arg.hive].hive = 12; st.pl[arg.hive].bugs = 9; st.acc = 0.99; st.surgeAt = st.surgeAt.filter(x => x > st.draws + 3); }, info);
      await p.evaluate(sys => { window.__lf.R.flySys(sys); localStorage.setItem('lf:scenes', 'false'); localStorage.setItem('lf:fastBots', 'false'); document.getElementById('icard').classList.remove('show'); window.__lfSeqLog = []; }, info.sys); await H.sleep(2000);
      await p.evaluate(() => window.__lf.commit(0, { t: 'end' }));
      await H.waitFor(p, () => document.getElementById('icard').classList.contains('show'), null, 30000); await H.sleep(900); if (want('card')) await shot(p, dev, 7, 'infestation-card');
      await H.waitFor(p, () => (window.__lfSeqLog || []).some(x => x.stage === 'outbreak'), null, 60000); await H.sleep(phone ? 900 : 700); if (want('outbreak')) await shot(p, dev, 11, 'outbreak-chain');
      await p.evaluate(() => { localStorage.setItem('lf:scenes', 'true'); localStorage.setItem('lf:fastBots', 'true'); });
      await H.myTurn(p, 300000);
    }
    // the end
    if (want('over')) { await p.evaluate(() => { window.LF_TEST_SPEED = 0.2; }); await H.ffwd(p, 'st.phase === "over"', 80000); await H.idle(p); await H.waitFor(p, () => /Who you fought/.test(document.querySelector('#overlayRoot').textContent), null, 30000); await H.sleep(800); await shot(p, dev, 9, 'game-over-who-you-fought'); }
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${dev}: no page errors`);
}
(async () => { for (const d of which === 'both' ? ['desktop', 'phone'] : which.split(',')) await run(d); })();
