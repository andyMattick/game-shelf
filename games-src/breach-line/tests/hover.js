// NODE_PATH=$(npm root -g) node tests/hover.js [shots]: hovering (mouse) or tapping (touch) a bug, a boss, a mech, a wall or
// a city shows its card with the right "next Hive turn" intent, computed from the engine's own move on what the defenders
// can see. Also: a long press shows a card without acting; a tap elsewhere closes it; with a card selected a tap on its
// target still plays the card; the intent markers toggle. With "shots" it saves tests/shots/hover-*.jpg.
const H = require('./helpers.js');
const path = require('path');
const SHOTS = process.argv[2] === 'shots';
const bad = [];
const ok = (c, m) => { if (!c) bad.push(m); console.log((c ? 'ok   ' : 'FAIL ') + m); };
const STAGE_A = `st.mons = []; st.hive.incoming = []; const add = (kind, s, r, hp, x) => { const m = Object.assign({ id: st.nid++, kind, boss: false, s, r, hp, max: hp, frozen: 0, curled: false, power: 0, claw: kind === 'blister' ? 2 : 1 }, x || {}); st.mons.push(m); return m.id; };
  window.__ids = { crawler: add('crawler', 1, 2, 1), blister: add('blister', 0, 1, 1), swarm: add('crawler', 1, 1, 1), spitter: add('spitter', 2, 2, 2), tumbler: add('tumbler', 3, 1, 2, { curled: true }), razor: add('razor', 4, 3, 2), dart: add('dart', 5, 3, 1) };
  for (let i = 0; i < 4; i++) add('crawler', 1, 1, 1);
  st.walls = [1, 1, 1, 1, 1, 1]; st.fort = [0, 0, 0, 0, 0, 0]; st.cities = [2, 2, 2, 2, 2, 2];
  Object.assign(st.mechs[0], { s: 0, r: 2, down: false, diving: false, armor: 6 }); Object.assign(st.mechs[1], { s: 2, r: 3, down: false, diving: false, armor: 4 }); Object.assign(st.mechs[2], { s: 3, r: 3, down: false, diving: false, armor: 5, gear: ['pods'], level: 1, xp: 7 }); st.used = {};`;
const STAGE_B = `st.mons = []; st.hive.incoming = []; const add = (kind, s, r, hp, x) => { const m = Object.assign({ id: st.nid++, kind, boss: false, s, r, hp, max: hp, frozen: 0, curled: false, power: 0, claw: 1 }, x || {}); st.mons.push(m); return m.id; };
  window.__ids = { boss: add('iron', 3, 1, 7, { boss: true, power: 1, claw: 2 }), guard: add('crawler', 3, 1, 1), escort: add('crawler', 0, 2, 1) };
  for (let i = 0; i < 4; i++) add('crawler', 3, 1, 1);
  Object.assign(st.mechs[0], { s: 0, r: 4, down: false, diving: false }); Object.assign(st.mechs[1], { s: 1, r: 4, down: false, diving: false }); Object.assign(st.mechs[2], { s: 5, r: 4, down: false, diving: false }); st.used = {};`;
(async () => {
  const b = await H.launch(), errs = [];
  try {
    // ---- desktop: hover with the mouse ----
    const p = await (await b.newContext(H.DESK)).newPage(); H.watch(p, errs, 'desk');
    await p.addInitScript(() => { window.BL_TEST_SPEED = 0.15; });
    await p.goto(H.URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Andy' })); }); await p.reload(); await H.sleep(500);
    await p.click('#startDef'); await H.myTurn(p);
    await H.stage(p, STAGE_A); await H.idle(p); await H.sleep(1200);
    const ids = await p.evaluate(() => window.__ids);
    const hover = async (kind, id, shot) => {
      await p.mouse.move(5, 5); await H.sleep(150);
      const xy = await H.screenOf(p, kind, id); if (!xy) return '';
      await p.mouse.move(xy[0], xy[1]); await H.sleep(350);
      const txt = await p.evaluate(() => { const c = document.getElementById('card'); return c.classList.contains('hidden') ? '' : c.innerText.replace(/\s+/g, ' '); });
      if (SHOTS && shot) await p.screenshot({ path: path.join(__dirname, 'shots', `hover-${shot}.jpg`), type: 'jpeg', quality: 80 });
      return txt;
    };
    let t = await hover('mon', ids.crawler, 'crawler'); ok(/Crawler/.test(t) && /Next Hive turn: Moves to the Shallows, right under the Saltmere wall/.test(t), 'crawler: moves to the Shallows (' + t.slice(0, 160) + ')');
    ok(/Red Shelf/.test(t) && /Red Railgun/.test(t), 'crawler: ring, sector and the cards that reach it');
    t = await hover('mon', ids.spitter, 'spitter'); ok(/Spitter/.test(t) && /Spits acid at Kestrel from range: 1 damage/.test(t), 'spitter: spits at Kestrel (' + t.slice(-120) + ')');
    t = await hover('mon', ids.tumbler, 'tumbler'); ok(/Tumbler/.test(t) && /curled: cards can't hurt it/.test(t) && /Moves to the Shallows \(2 rings: it rolls\)/.test(t), 'curled tumbler: curled, rolls 2 (' + t.slice(-140) + ')');
    t = await hover('mon', ids.razor); ok(/Smashes the Velis wall down/.test(t), 'razorback in the Shallows: smashes the wall');
    t = await hover('mon', ids.dart); ok(/Flies over the Northmouth wall onto the Coast/.test(t) && /Smashes Northmouth: half its lights go out/.test(t), 'dartwing: flies over the wall and hits the city (' + t.slice(-150) + ')');
    t = await hover('mon', ids.blister, 'blister'); ok(/Blister/.test(t) && /Explodes on Anvil: 2 damage to every mech there/.test(t), 'blister: explodes on Anvil (' + t.slice(0, 40) + ' … ' + t.slice(-80) + ')');
    t = await hover('mon', ids.swarm); ok(/Crawler swarm ×5/.test(t) && /Moves to the Shelf/.test(t), 'crowded crawlers: one swarm ×5 (' + t.slice(0, 60) + ')');
    t = await hover('mech', 1, 'mech'); ok(/Kestrel/.test(t) && /Armour 4\/4/.test(t) && /Spitter spits at it for 1/.test(t), 'mech: armour and who hurts it next turn (' + t.slice(-120) + ')');
    t = await hover('mech', 2); ok(/Lantern/.test(t) && /fire missiles/.test(t) && /Missile Pods/.test(t) && /XP 7\/16/.test(t), 'mech: gear, XP and what it can do');
    // a city and a wall: hover their places on the board
    const cityXY = await p.evaluate(() => { const R = window.__bl.R, r = document.getElementById('stage').getBoundingClientRect(); const h = R._debug.hits().find(x => x.kind === 'city' && x.id === 5); return h && [(h.x0 + h.x1) / 2 + r.left, (h.y0 + h.y1) / 2 + r.top]; });
    await p.mouse.move(5, 5); await H.sleep(120); await p.mouse.move(cityXY[0], cityXY[1]); await H.sleep(350);
    t = await p.evaluate(() => document.getElementById('card').innerText.replace(/\s+/g, ' '));
    ok(/Northmouth/.test(t) && /Dartwing: smashes Northmouth/.test(t), 'city: who threatens it (' + t.slice(-100) + ')');
    if (SHOTS) await p.screenshot({ path: path.join(__dirname, 'shots', 'hover-city.jpg'), type: 'jpeg', quality: 80 });
    const wallXY = await p.evaluate(() => { const R = window.__bl.R, r = document.getElementById('stage').getBoundingClientRect(); for (let y = 0; y < r.height; y += 3) for (let x = 0; x < r.width; x += 3) { const h = R.hitAt(x, y); if (h && h.kind === 'space' && h.wall === 4) return [x + r.left, y + r.top]; } return null; });
    await p.mouse.move(5, 5); await H.sleep(120); await p.mouse.move(wallXY[0], wallXY[1]); await H.sleep(350);
    t = await p.evaluate(() => document.getElementById('card').innerText.replace(/\s+/g, ' '));
    ok(/Velis sea wall/.test(t) && /Razorback: smashes the Velis wall down/.test(t), 'wall: who threatens it (' + t.slice(-90) + ')');
    // intent markers: on by default, the eye button turns them off
    ok(await p.evaluate(() => !!window.__bl.intents() && document.getElementById('intentBtn').getAttribute('aria-pressed') === 'true'), 'intent markers on by default');
    await p.click('#intentBtn'); ok(await p.evaluate(() => document.getElementById('intentBtn').getAttribute('aria-pressed') === 'false'), 'the eye button turns the markers off'); await p.click('#intentBtn');
    // a boss with its escort
    await H.stage(p, STAGE_B); await H.idle(p); await H.sleep(1200);
    const idb = await p.evaluate(() => window.__ids);
    t = await hover('mon', idb.boss, 'boss'); ok(/Old Ironjaw/.test(t) && /\+1 power/.test(t) && /Shielded by its escorts/.test(t) && /Heading out toward the Corran Bay wall/.test(t), 'boss: power, shield and where it heads (' + t.slice(-160) + ')');
    t = await hover('mon', idb.guard); ok(/swarm ×5/.test(t) && /Escorting Ironjaw: follows it to the Green Shelf and stays at its side/.test(t), 'escort swarm at the boss: guards it (' + t.slice(-90) + ')');
    t = await hover('mon', idb.escort, 'escort'); ok(/Escorting Ironjaw: moves to the/.test(t), 'a far escort: steps toward the boss (' + t.slice(-90) + ')');
    // follow the action goes to the boss; 🎯 goes home
    await p.click('#followBtn'); await H.sleep(1500);
    const fol = await p.evaluate(() => { const R = window.__bl.R; return { on: document.getElementById('followBtn').getAttribute('aria-pressed'), dist: R.cam.ty.dist / R.cam.fitDist }; });
    ok(fol.on === 'true' && fol.dist < 0.85, 'follow the action zooms in (' + JSON.stringify(fol) + ')');
    if (SHOTS) await p.screenshot({ path: path.join(__dirname, 'shots', 'hover-follow.jpg'), type: 'jpeg', quality: 80 });
    await p.click('#homeBtn'); await H.sleep(300);
    ok(await p.evaluate(() => { const R = window.__bl.R; return R.cam.home && Math.abs(R.cam.ty.dist - R.cam.fitDist) < 0.01 && document.getElementById('followBtn').getAttribute('aria-pressed') === 'false'; }), '🎯 resets to the home view');

    // ---- phone: tap shows, tap elsewhere closes, a selected card still plays on its target, long press ----
    const q = await (await b.newContext(H.PHONE)).newPage(); H.watch(q, errs, 'phone');
    await q.addInitScript(() => { window.BL_TEST_SPEED = 0.15; });
    await q.goto(H.URL); await q.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Andy' })); }); await q.reload(); await H.sleep(500);
    await q.click('#startDef'); await H.myTurn(q);
    await H.stage(q, STAGE_A + `; const rail = BL.DCARDS.find(c => c.k === 'hit' && c.ring === 2 && c.col === 0).id; st.hands[0] = [rail].concat(st.hands[0].filter(x => x !== rail)).slice(0, 7);`); await H.idle(q); await H.sleep(1200);
    const qi = await q.evaluate(() => window.__ids);
    let xy = await H.screenOf(q, 'mon', qi.spitter); await q.touchscreen.tap(xy[0], xy[1]); await H.sleep(400);
    t = await q.evaluate(() => { const c = document.getElementById('card'); return c.classList.contains('hidden') ? '' : c.innerText.replace(/\s+/g, ' '); });
    ok(/Spits acid at Kestrel/.test(t), 'phone: a tap on a bug shows its card');
    if (SHOTS) await q.screenshot({ path: path.join(__dirname, 'shots', 'hover-phone-tap.jpg'), type: 'jpeg', quality: 80 });
    const empty = await H.spacePt(q, 4, 1); await q.touchscreen.tap(empty[0], empty[1]); await H.sleep(300);
    ok(await q.evaluate(() => document.getElementById('card').classList.contains('hidden')), 'phone: a tap elsewhere closes it');
    // long press on the crawler (a touch pointer held down) shows its card and plays nothing
    xy = await H.screenOf(q, 'mon', qi.crawler);
    await q.evaluate(([x, y]) => { const ov = document.querySelector('.ov3d'), o = { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: true }; ov.dispatchEvent(new PointerEvent('pointerdown', o)); window.__lpUp = () => ov.dispatchEvent(new PointerEvent('pointerup', o)); }, xy);
    await H.sleep(700); await q.evaluate(() => window.__lpUp());
    t = await q.evaluate(() => { const c = document.getElementById('card'); return c.classList.contains('hidden') ? '' : c.innerText.replace(/\s+/g, ' '); });
    ok(/Crawler/.test(t) && /Moves to the Shallows/.test(t), 'phone: a long press shows the card');
    // with the Red Railgun selected, a tap on the crawler plays it (the card never blocks a play)
    const n0 = await q.evaluate(() => window.__bl.S.game.mons.length);
    await q.click('#panel .hand .card >> nth=0'); await H.sleep(300);
    xy = await H.screenOf(q, 'mon', qi.crawler); await q.touchscreen.tap(xy[0], xy[1]);
    await H.waitFor(q, n => window.__bl.S.game.mons.length < n, n0, 15000);
    ok(await q.evaluate(([id]) => !window.__bl.S.game.mons.some(m => m.id === id), [qi.crawler]), 'phone: with a card selected, a tap on its target plays it');
    ok(await q.evaluate(() => document.getElementById('card').classList.contains('hidden')), 'phone: no card left open after playing');
  } finally { await b.close(); }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(bad.length ? `\n${bad.length} FAILED` : '\nall hover checks passed');
  process.exitCode = bad.length ? 1 : 0;
})();
