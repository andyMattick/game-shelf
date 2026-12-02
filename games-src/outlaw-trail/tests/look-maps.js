// Screenshots of the bigger banks (rooms, closed doors, hiding spots, patrols) and the ride out of town (Main Street,
// the freight train at the crossing, the bridge over the arroyo): tests/shots/map-*.jpg. Also checks a rider in a hiding
// spot isn't seen from across the room, and the train closes and reopens the crossing.
//   NODE_PATH=$(npm root -g) node tests/look-maps.js
const { chromium } = require('playwright');
const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  for (const kind of ['desktop', 'phone']) {
    const phone = kind === 'phone';
    const p = await b.newPage(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    p.on('pageerror', e => errors.push(e.message));
    await p.goto('http://localhost:8800/outlaw-trail/index.html'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ot:keysHint', 'true'); localStorage.setItem('ot:tour', '"done"'); }); await p.reload(); await sleep(400);
    for (const map of ['bank', 'citybank']) {
      await p.evaluate(m => { const o = window.__ot, OT = o.OT, Sc = o.Sc; const st = OT.newRun({ seed: 4, char: 'nobodies', gang: 'quiet' });
        for (let i = 0; i < 2; i++) st.crew.push(OT.mkOutlaw(st, ['bulk', 'doc'][i]));
        const t = { i: 0, type: m, size: m === 'bank' ? 'medium' : 'big', map: m, loot: 6000, men: ['deputy', 'pink'], posted: ['deputy', 'pink'], waves: ['deputy'], req: null, reqKnown: true, town: 'Abilene' };
        st.job = { rec: { crew: st.crew.map(c => c.id), kills: { guard: 0, law: 0, civ: 0 } }, target: t }; st.phase = 'heist'; Sc.newHeist(st, t, st.crew.slice(0, m === 'bank' ? 4 : 5).map(c => c.id));
        o.S.st = st; o.S.paused = false; o.show(); }, map);
      await sleep(2500); await p.evaluate(() => window.__ot.setPaused(true)); await p.evaluate(() => window.__ot.R.fit(true)); await sleep(300);
      await p.screenshot({ path: path.join(__dirname, 'shots', `map-${kind}-${map}.jpg`), type: 'jpeg', quality: 80 });
    }
    if (!phone) {
      // hiding: a rider in a closet isn't seen by a guard across the room, but is from right up close
      const hid = await p.evaluate(() => { const o = window.__ot, Sc = o.Sc, sc = o.S.st.scene; const g = Sc.gang(sc)[0];
        let spot = null; for (let y = 0; y < sc.h && !spot; y++) for (let x = 0; x < sc.w; x++) if (Sc.tile(sc, x, y) === 'h') { spot = [x, y]; break; }
        g.x = spot[0] + 0.5; g.y = spot[1] + 0.5; const far = { x: spot[0] + 3.5, y: spot[1] + 0.5, face: Math.PI, st: 'calm', sight: 6 }, near = { x: spot[0] + 1.5, y: spot[1] + 0.5, face: Math.PI, st: 'calm', sight: 6 };
        far.face = Math.atan2(g.y - far.y, g.x - far.x); near.face = Math.atan2(g.y - near.y, g.x - near.x);
        const pass = o.Sc.walk(sc, Math.floor(far.x), Math.floor(far.y)); return { far: Sc.canSee(sc, far, g), near: Sc.canSee(sc, near, g), pass }; });
      ok(!hid.far && hid.near, `a rider hiding in a nook is unseen from 3 squares (${hid.far}) but seen from right up close (${hid.near})`);
      const door = await p.evaluate(() => { const o = window.__ot, Sc = o.Sc, sc = o.S.st.scene; let d = null; for (let y = 1; y < sc.h - 1 && !d; y++) for (let x = 1; x < sc.w - 1; x++) if (Sc.tile(sc, x, y) === 'd' && Sc.tile(sc, x - 1, y) !== '#' && Sc.tile(sc, x + 1, y) !== '#') { d = [x, y]; break; } return d ? Sc.los(sc, d[0] - 1, d[1], d[0] + 1, d[1]) : null; });
      ok(door === false, 'a closed door blocks the line of sight through it');
    }
    // the ride out of town
    await p.evaluate(() => { const o = window.__ot, OT = o.OT, Sc = o.Sc; const st = OT.newRun({ seed: 8, gang: 'hard' }); st.crew.push(OT.mkOutlaw(st, 'doc'));
      const town = st.map.nodes.find(n => n.type === 'town'); st.at = town.id;
      const t = { i: 0, type: 'bank', size: 'medium', map: 'bank', loot: 4000, men: [], posted: [], waves: [], req: null };
      st.job = { rec: { crew: st.crew.map(c => c.id), kills: { guard: 0, law: 0, civ: 0 }, shots: 0, dyn: 0 }, target: t, riders: st.crew.map(c => ({ id: c.id, bags: 1, loot: 900 })), waveLeft: ['deputy', 'deputy'] };
      st.phase = 'chase'; Sc.newChase(st, { alarm: true }); o.S.st = st; o.S.paused = false; o.show(); });
    const sp = await p.evaluate(() => { const sc = window.__ot.S.st.scene; return { town: !!sc.town, name: sc.name, train: sc.train && sc.train.at, bridge: sc.tiles.some(r => r.includes('b')), wagon: sc.tiles.some(r => r.slice(0, 15).includes('w')) }; });
    ok(sp.town && sp.bridge && sp.wagon && sp.train > 0, `${kind}: a town getaway starts on Main Street (${sp.name}): a wagon across the street, a rail crossing (train at ${(sp.train / 20).toFixed(1)} s), a bridge over the arroyo`);
    await sleep(1200); await p.screenshot({ path: path.join(__dirname, 'shots', `map-${kind}-mainstreet.jpg`), type: 'jpeg', quality: 80 });
    await p.waitForFunction(() => { const sc = window.__ot.S.st.scene; return !sc || (sc.train && sc.train.state === 1); }, null, { timeout: 15000 }).catch(() => {});
    const tr = await p.evaluate(() => { const sc = window.__ot.S.st.scene; return sc && sc.train && { state: sc.train.state, ys: sc.tiles.filter(r => r[17] === 'Y').length }; });
    ok(tr && tr.state === 1 && tr.ys > 0, `${kind}: the freight train closes the crossing (${tr && tr.ys} squares)`);
    await sleep(600); await p.screenshot({ path: path.join(__dirname, 'shots', `map-${kind}-train.jpg`), type: 'jpeg', quality: 80 });
    await p.waitForFunction(() => { const sc = window.__ot.S.st.scene; return !sc || (sc.train && sc.train.state === 2); }, null, { timeout: 15000 }).catch(() => {});
    ok(await p.evaluate(() => { const sc = window.__ot.S.st.scene; return !sc || (sc.train.state === 2 && !sc.tiles.some(r => r[17] === 'Y')); }), `${kind}: ...and opens it again when it has passed`);
    await p.close();
  }
  ok(!errors.length, 'no page errors ' + JSON.stringify(errors.slice(0, 3)));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
