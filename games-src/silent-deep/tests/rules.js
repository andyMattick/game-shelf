// Engine rules: movement, ripples and the buoys, salvos, deep charges, pings, rams, cables, the surprise turn,
// monsters, objectives, the end, determinism. Usage: node tests/rules.js
const SD = require('../engine.js');
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL:', msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
// a quiet sea to stage things in: open water, no monsters, no storm, no current
function quiet(seed, extra) {
  const st = SD.newGame(Object.assign({ seed: seed || 7, players: [{ name: 'Nemo', side: 'sub' }, { name: 'Vey', side: 'alien' }] }, extra || {}));
  st.terr = st.terr.map(t => (t === 'C' ? 'C' : '.')); st.monsters.forEach(m => { m.alive = false; });
  st.weatherPlan = st.weatherPlan.map(() => ({ kind: 'clear', band: null })); st.weather = st.weatherPlan[1]; st.current = { r0: 20, dir: 1 };
  st.subs[0].card = 'raid';
  return st;
}
const hold = st => { const o = { t: 'alien', ships: {} }; for (const s of st.ships) if (s.alive) o.ships[s.id] = { to: { x: s.x, y: s.y }, act: null }; return o; };
const stay = (st, extra) => Object.assign({ t: 'sub', drive: 'stop', depth: st.subs[0].depth, legs: [], act: null }, extra || {});
function turn(st, sub, fleet) { st = SD.apply(st, 0, sub); return SD.apply(st, 1, fleet || hold(st)); }
const lastA = st => st.ahist[st.ahist.length - 1], lastS = st => st.shist[0][st.shist[0].length - 1];
const parkShips = st => { st.ships.forEach((s, i) => { s.x = 72 + i * 4; s.y = 86; }); };

// --- setup ---
{
  for (let seed = 1; seed <= 40; seed++) {
    const st = SD.newGame({ seed, players: [{ side: 'sub' }, { side: 'alien' }, { side: 'alien' }] });
    ok(st.harbours.length === 3 && st.harbours.some(h => h.c === 0) && st.harbours.some(h => h.c === 8) && st.harbours.some(h => h.r === 0), 'three harbours on the west, north and east edges');
    ok(st.subs[0].y >= 82 && st.subs[0].depth === 'deep', 'the sub starts deep on the south edge');
    ok(st.ships.every(s => SD.terr(st, s) !== 'R'), 'no ship starts on rocks');
    ok(st.buoys.length >= 12 && st.buoys.length <= 16, 'buoys on the lattice');
    ok(st.terr.filter(t => t === 'C').length === 1, 'one sunken city');
    ok(st.ships.filter(s => s.owner === 1).length === 2 && st.ships.filter(s => s.owner === 2).length === 2, 'ships dealt between two commanders');
  }
  const two = SD.newGame({ seed: 3, mode: 'coop', players: [{ side: 'sub' }, { side: 'sub' }, { side: 'alien' }] });
  ok(two.ships.length === 5 && two.subs.every(s => s.hull === 2), 'two subs: a fourth hunter, hull 2 each');
}
// --- orders are checked ---
{
  const st = quiet(); const s = st.subs[0]; s.x = 45; s.y = 70; s.depth = 'deep';
  ok(!SD.checkOrders(st, 0, stay(st, { drive: 'cruise', legs: [{ x: 45, y: 55 }] })), 'cruise 15 is fine');
  ok(!!SD.checkOrders(st, 0, stay(st, { drive: 'cruise', legs: [{ x: 45, y: 54 }] })), 'cruise 16 is too far');
  ok(!!SD.checkOrders(st, 0, stay(st, { drive: 'cruise', depth: 'shallow', legs: [{ x: 45, y: 55 }] })), 'changing depth costs 4');
  ok(!SD.checkOrders(st, 0, stay(st, { drive: 'cruise', depth: 'shallow', legs: [{ x: 45, y: 59 }] })), '11 + 4 for the depth change is fine');
  ok(!!SD.checkOrders(st, 0, stay(st, { drive: 'flank', depth: 'deep', legs: [{ x: 45, y: 55 }] })), 'no flank speed deep');
  ok(!!SD.checkOrders(st, 0, stay(st, { drive: 'stop', legs: [{ x: 45, y: 65 }] })), 'all stop has no course');
  s.charge = 0; ok(!!SD.checkOrders(st, 0, stay(st, { drive: 'silent', legs: [{ x: 45, y: 65 }] })), 'silent drive needs charge'); s.charge = 6;
  st.terr[6 * 9 + 4] = 'R'; ok(!!SD.checkOrders(st, 0, stay(st, { drive: 'cruise', legs: [{ x: 45, y: 58 }] })), 'rocks block'); st.terr[6 * 9 + 4] = '.';
  ok(!!SD.checkOrders(st, 0, stay(st, { drive: 'cruise', legs: [{ x: 40, y: 60 }, { x: 40, y: 50 }] })), 'two legs share the range');
  const sh = st.ships[1]; ok(!!SD.checkOrders(st, 1, Object.assign(hold(st), { ships: Object.assign(hold(st).ships, { [sh.id]: { to: { x: sh.x + 21, y: sh.y }, act: null } }) })), 'hunters move at most 20');
  ok(!!SD.checkOrders(st, 1, Object.assign(hold(st), { ships: Object.assign(hold(st).ships, { 0: { to: { x: st.ships[0].x, y: st.ships[0].y }, act: { k: 'charge', sq: 'E5' } } }) })), 'the Spire carries no deep charges');
  ok(!!SD.checkOrders(st, 1, Object.assign(hold(st), { ships: Object.assign(hold(st).ships, { [sh.id]: { to: { x: sh.x, y: sh.y }, act: { k: 'charge', sq: 'A9' } } }) })), 'deep charges reach 25');
  const h = st.harbours[0]; const near = SD.sqCentre(h.c + 1, h.r); st.ships[1].x = near.x; st.ships[1].y = near.y;
  ok(!!SD.checkOrders(st, 1, Object.assign(hold(st), { ships: Object.assign(hold(st).ships, { 1: { to: SD.sqCentre(h.c, h.r), act: null } }) })), 'ships can\'t enter a harbour');
}
// --- ripples and the buoys ---
{
  const rip = (setup, sub) => { let st = quiet(11); parkShips(st); const s = st.subs[0]; setup(st, s); st = turn(st, Object.assign({ t: 'sub', depth: s.depth, legs: [], act: null }, sub)); return { st, A: lastA(st), s: st.subs[0] }; };
  const at = (st, s, x, y) => { st.buoys.forEach(b => { b.alive = false; }); st.buoys[0].alive = true; st.buoys[0].x = x; st.buoys[0].y = y; };
  let r = rip((st, s) => { s.x = 40; s.y = 60; s.depth = 'shallow'; at(st, s, 40, 50); }, { drive: 'cruise', depth: 'shallow', legs: [{ x: 40, y: 45 }] });
  ok(r.s.lastLvl === 2 && r.A.readings.length === 1 && r.A.readings[0].mag === 2, 'cruising shallow: a moderate ripple, heard');
  eq(r.A.readings[0].head, 0, 'heading north');
  r = rip((st, s) => { s.x = 40; s.y = 60; s.depth = 'deep'; at(st, s, 40, 44); }, { drive: 'cruise', depth: 'deep', legs: [{ x: 40, y: 45 }] });
  ok(r.s.lastLvl === 1 && r.A.readings.length === 0, 'cruising deep: faint, and a buoy 7.5 away hears nothing');
  r = rip((st, s) => { s.x = 40; s.y = 60; s.depth = 'deep'; at(st, s, 40, 54); }, { drive: 'cruise', depth: 'deep', legs: [{ x: 40, y: 45 }] });
  ok(r.A.readings.length === 1 && r.A.readings[0].mag === 1, 'a buoy within 7 hears a faint ripple');
  r = rip((st, s) => { s.x = 35; s.y = 55; s.depth = 'deep'; st.terr[5 * 9 + 3] = 'T'; at(st, s, 35, 55); }, { drive: 'cruise', depth: 'deep', legs: [{ x: 35, y: 51 }] });
  ok(r.s.lastLvl === 0 && r.A.readings.length === 0, 'deep in a trench: silent');
  r = rip((st, s) => { s.x = 35; s.y = 55; s.depth = 'deep'; st.terr[5 * 9 + 3] = 'W'; at(st, s, 36, 55); }, { drive: 'stop', depth: 'deep' });
  ok(r.s.lastLvl === 0, 'stopped deep in a wreck: no ripple');
  r = rip((st, s) => { s.x = 40; s.y = 60; s.depth = 'shallow'; at(st, s, 40, 50); st.weatherPlan[1] = { kind: 'storm', band: [3, 5] }; }, { drive: 'flank', depth: 'shallow', legs: [{ x: 40, y: 40 }] });
  ok(r.A.readings.length === 0, 'a buoy inside a storm hears nothing');
  r = rip((st, s) => { s.x = 40; s.y = 60; s.depth = 'shallow'; at(st, s, 40, 50); st.terr[4 * 9 + 4] = 'K'; }, { drive: 'flank', depth: 'shallow', legs: [{ x: 45, y: 45 }] });
  ok(r.A.readings.length === 1 && r.A.readings[0].head == null && r.A.readings[0].at.x === 45 && r.A.readings[0].at.y === 45, 'kelp: no heading, only the square');
  r = rip((st, s) => { s.x = 40; s.y = 60; s.depth = 'shallow'; at(st, s, 40, 50); st.terr[4 * 9 + 4] = 'V'; }, { drive: 'flank', depth: 'shallow', legs: [{ x: 45, y: 45 }] });
  ok(!r.A.readings.some(x => x.mag === 3), 'the vents\' rumble hides a ripple that ends there');
  // two buoys: a point between them
  let st = quiet(12); parkShips(st); const s = st.subs[0]; s.x = 30; s.y = 60; s.depth = 'shallow';
  st.buoys.forEach(b => { b.alive = false; }); st.buoys[0].alive = true; st.buoys[0].x = 25; st.buoys[0].y = 55; st.buoys[1].alive = true; st.buoys[1].x = 45; st.buoys[1].y = 55;
  st = turn(st, { t: 'sub', drive: 'flank', depth: 'shallow', legs: [{ x: 30, y: 40 }], act: null });
  const rd = lastA(st).readings[0]; ok(rd && rd.buoys.length === 2 && rd.sure === 6 && rd.mag === 3, 'two buoys: named, a closer estimate');
  ok(rd && SD.readingText(SD.alienView(st), rd).startsWith('A large mass passed between buoys'), 'the reading in words: ' + (rd && SD.readingText(SD.alienView(st), rd)));
}
// --- salvos, deep charges, the cliffs ---
{
  const fire = (depth, act, shipAt) => { let st = quiet(13); parkShips(st); const s = st.subs[0]; s.x = 44; s.y = 64; s.depth = depth; const sh = st.ships[1]; if (shipAt) { sh.x = shipAt.x; sh.y = shipAt.y; } const fl = hold(st); fl.ships[1].act = act; st = turn(st, stay(st, { depth }), fl); return { st, A: lastA(st), s: st.subs[0], S: lastS(st) }; };
  let r = fire('shallow', { k: 'salvo', sq: 'E7' });
  ok(r.s.hull === 2 && r.A.salvos[0].result === 'hit' && r.S.hits[0].cause === 'salvo', 'a salvo hits a shallow sub in the square');
  ok(r.S.splashes.length === 1 && r.S.splashes[0].c === 4 && r.S.splashes[0].r === 6 && r.S.splashes[0].ship === undefined, 'the sub hears the splash, never the shooter');
  r = fire('deep', { k: 'salvo', sq: 'E7' }); ok(r.s.hull === 3 && r.A.salvos[0].result === 'miss', 'a salvo can\'t reach a deep sub');
  r = fire('deep', { k: 'charge', sq: 'E7' }, { x: 45, y: 50 }); ok(r.s.hull === 2 && r.A.salvos[0].result === 'hit', 'a deep charge hits a deep sub');
  r = fire('shallow', { k: 'charge', sq: 'E7' }, { x: 45, y: 50 }); ok(r.s.hull === 3, 'a deep charge misses a shallow sub');
  r = fire('shallow', { k: 'salvo', sq: 'D7' }); ok(r.s.hull === 3 && r.A.salvos[0].result === 'miss', 'the wrong square misses');
  // the cliffs at a harbour: about half the salvos burst on them
  let cl = 0; for (let k = 0; k < 200; k++) { let st = quiet(100 + k); parkShips(st); const h = st.harbours[0]; const fl = hold(st); fl.ships[1].act = { k: 'salvo', sq: SD.sqName(h) }; st = turn(st, stay(st), fl); if (lastA(st).salvos[0].cliff) cl++; }
  ok(cl > 70 && cl < 130, 'harbour cliffs stop about half the salvos (' + cl + '/200)');
}
// --- pings: the one-ping rule ---
{
  let st = quiet(14); parkShips(st); const s = st.subs[0]; s.x = 50; s.y = 60; s.depth = 'deep'; const sh = st.ships[1]; sh.x = 50; sh.y = 48;
  const fl = hold(st); fl.ships[1].act = { k: 'ping' }; st = turn(st, stay(st), fl);
  const A = lastA(st), S = lastS(st);
  ok(A.pings[0].contacts.length === 1 && A.pings[0].contacts[0].x === 50 && A.pings[0].contacts[0].y === 60 && A.pings[0].contacts[0].depth === 'deep', 'a ping gives an exact fix with depth');
  ok(Object.keys(A.pings[0].contacts[0]).sort().join() === 'depth,kelp,x,y', 'a ping blip says nothing about what it is');
  ok(S.pings[0].found && S.pings[0].x === 50 && S.pings[0].y === 48, 'the sub hears the ping, where it came from, and that it was found');
  ok(!!SD.checkOrders(st, 1, Object.assign(hold(st), { ships: Object.assign(hold(st).ships, { 1: { to: { x: sh.x, y: sh.y }, act: { k: 'ping' } } }) })), 'then the sonar recharges for 3 turns');
  let st2 = quiet(14); parkShips(st2); st2.subs[0].x = 50; st2.subs[0].y = 70; st2.subs[0].depth = 'deep'; st2.ships[1].x = 50; st2.ships[1].y = 48;
  const f2 = hold(st2); f2.ships[1].act = { k: 'ping' }; st2 = turn(st2, stay(st2), f2);
  ok(lastA(st2).pings[0].contacts.length === 0 && !lastS(st2).pings[0].found, 'deep contacts only show within 15');
}
// --- rams, the shield, cutting a cable, probes ---
{
  let st = quiet(15); parkShips(st); const s = st.subs[0]; s.x = 50; s.y = 60; s.depth = 'deep'; const h = st.ships[1]; h.x = 50; h.y = 45;
  const fl = hold(st); fl.ships[1].to = { x: 55, y: 42 };
  st = turn(st, stay(st, { drive: 'flank', act: { k: 'ram', what: 'ship', id: 1 } }), fl);
  ok(lastS(st).ram.hit && st.ships[1].hull === 1 && st.subs[0].score === 1 && st.subs[0].depth === 'shallow', 'the ram homes on where the hunter ends and hits');
  ok(lastA(st).struck.length === 1 && Object.keys(lastA(st).struck[0]).sort().join() === 'dmg,ship,sunk,x,y', 'the fleet sees "struck from below", not by whom');
  st = turn(st, stay(st, { drive: 'flank', act: { k: 'ram', what: 'ship', id: 1 } }), hold(st));
  ok(!st.ships[1].alive && st.subs[0].score === 4, 'a second ram sinks it: 1 + 1 + 2');
  let st2 = quiet(16); parkShips(st2); st2.subs[0].x = 45; st2.subs[0].y = 40; st2.ships[0].x = 45; st2.ships[0].y = 25;
  const f2 = hold(st2); f2.ships[0].act = { k: 'shield' };
  st2 = turn(st2, stay(st2, { drive: 'flank', act: { k: 'ram', what: 'ship', id: 0 } }), f2);
  ok(lastS(st2).ram.bounced && st2.subs[0].hull === 2 && st2.ships[0].hull === 4, 'the shield dome throws a ram back');
  let st3 = quiet(17); parkShips(st3); const b = st3.buoys[5]; st3.subs[0].x = b.x - 10; st3.subs[0].y = b.y; st3.subs[0].depth = 'shallow';
  st3 = turn(st3, { t: 'sub', drive: 'cruise', depth: 'shallow', legs: [{ x: b.x - 4, y: b.y }], act: { k: 'cut', buoy: b.id } });
  ok(!st3.buoys[5].alive && lastA(st3).buoysLost.includes(b.id) && st3.subs[0].score === 1, 'cutting a cable');
  ok(!!SD.checkOrders(st3, 0, { t: 'sub', drive: 'stop', depth: 'deep', legs: [], act: { k: 'cut', buoy: st3.buoys[6].id } }), 'cutting needs shallow and within 6');
}
// --- the surprise turn ---
{
  let st = quiet(18); parkShips(st); const s = st.subs[0]; s.x = 45; s.y = 60; s.depth = 'deep';
  st.probes.push({ id: 900, x: 45, y: 68, ttl: 4, alive: true, ship: 1, blind: 0 });
  st = turn(st, { t: 'sub', drive: 'cruise', depth: 'deep', legs: [{ x: 45, y: 53 }, { x: 45, y: 61 }], act: null });
  const S = lastS(st);
  ok(S.surprise && S.shadowers.some(x => x.what === 'probe' && x.id === 900), 'the surprise turn catches a shadowing probe');
  ok(S.shadowers[0].snagged && lastA(st).probesLost.includes(900), 'a probe close behind is snagged');
  let st2 = quiet(18); parkShips(st2); st2.subs[0].x = 45; st2.subs[0].y = 60; st2.subs[0].depth = 'shallow'; st2.buoys.forEach(b => { b.alive = false; }); st2.buoys[0].alive = true; st2.buoys[0].x = 45; st2.buoys[0].y = 52;
  st2 = turn(st2, { t: 'sub', drive: 'cruise', depth: 'shallow', legs: [{ x: 45, y: 52 }, { x: 45, y: 58 }], act: null });
  const rd = lastA(st2).readings[0]; ok(rd && (rd.head === 0 || rd.head === 1 || rd.head === 7), 'the buoys read the wake of the first leg (north), not the turn (south)');
}
// --- monsters ---
{
  let bitten = 0, shocked = 0;
  for (let k = 0; k < 30; k++) {
    let st = quiet(200 + k); parkShips(st); const s = st.subs[0]; s.x = 45; s.y = 60; s.depth = 'deep';
    const m = st.monsters[0]; m.alive = true; m.x = 45; m.y = 63; m.flee = 0; m.depth = 'deep';
    const sh = k % 2 === 1;
    st = turn(st, stay(st, sh ? { act: { k: 'shock' } } : {}));
    if (!sh && st.subs[0].hull === 2 && lastS(st).hits[0].cause === 'squid') bitten++;
    if (sh && st.subs[0].hull === 3 && st.monsters[0].hp === 2) shocked++;
  }
  ok(bitten >= 13, 'a squid next to the sub attacks it (' + bitten + '/15)');
  ok(shocked >= 13, 'the electrified hull throws it off and wounds it (' + shocked + '/15)');
  let st = quiet(19); parkShips(st); const s = st.subs[0]; s.x = 45; s.y = 60; const m = st.monsters[0]; m.alive = true; m.x = 45; m.y = 65; m.flee = 0;
  st = turn(st, stay(st, { act: { k: 'flare' } }));
  ok(st.subs[0].hull === 3 && st.subs[0].charge === 5, 'a lamp flare drives it off');
  ok(lastA(st).glows.length >= 1, 'the fleet sees a glow under the water');
}
// --- objectives and the end ---
{
  let st = quiet(20); parkShips(st); const s = st.subs[0]; s.card = 'h0'; const h = st.harbours[0], c = SD.sqCentre(h.c, h.r); s.x = c.x; s.y = c.y; s.depth = 'shallow';
  st = turn(st, stay(st, { depth: 'shallow' })); ok(st.subs[0].dock === 1 && st.phase === 'plan', 'docking: one turn');
  const fl = hold(st); fl.ships[1].act = { k: 'salvo', sq: SD.sqName(h) };
  let hitOnce = null; for (let k = 0; k < 20 && !hitOnce; k++) { let t2 = SD.clone(st); t2.rs = k * 777; t2 = turn(t2, stay(t2, { depth: 'shallow' }), fl); if (t2.subs[0].hull === 2) hitOnce = t2; }
  ok(hitOnce && hitOnce.subs[0].dock === 0 && hitOnce.phase === 'plan', 'a hit tears the moorings: docking starts again');
  st = turn(st, stay(st, { depth: 'shallow' })); ok(st.phase === 'over' && st.winner === 'sub', 'two turns docked: the sub wins');
  let st2 = quiet(21); parkShips(st2); const s2 = st2.subs[0]; s2.card = 'city'; const cc = SD.sqCentre(st2.city.c, st2.city.r); s2.x = cc.x; s2.y = cc.y; s2.depth = 'deep';
  st2 = turn(st2, stay(st2, { drive: 'silent', legs: [{ x: cc.x + 3, y: cc.y }] })); st2 = turn(st2, stay(st2));
  ok(st2.phase === 'over' && st2.winner === 'sub', 'two turns exploring the city deep: the sub wins');
  let st3 = quiet(22); parkShips(st3); st3.subs[0].score = 7; const b = st3.buoys[3]; st3.subs[0].x = b.x - 3; st3.subs[0].y = b.y; st3.subs[0].depth = 'shallow';
  st3 = turn(st3, { t: 'sub', drive: 'stop', depth: 'shallow', legs: [], act: { k: 'cut', buoy: b.id } }); ok(st3.phase === 'over' && st3.winner === 'sub', 'the raid: 8 points wins');
  let st4 = quiet(23); parkShips(st4); st4.subs[0].hull = 1; st4.subs[0].x = 44; st4.subs[0].y = 64; st4.subs[0].depth = 'shallow';
  const f4 = hold(st4); f4.ships[1].act = { k: 'salvo', sq: 'E7' }; st4 = turn(st4, stay(st4, { depth: 'shallow' }), f4);
  ok(st4.phase === 'over' && st4.winner === 'alien' && lastA(st4).wrecks.length === 1, 'sunk: the fleet wins, wreckage rises');
  let st5 = quiet(24); parkShips(st5); st5.opts.turns = 2; st5 = turn(st5, stay(st5)); st5 = turn(st5, stay(st5));
  ok(st5.phase === 'over' && st5.winner === 'alien' && st5.reason.includes('last turn'), 'the last turn ends: the fleet wins');
}
// --- determinism: the same seed and orders give the same game ---
{
  const play = () => { let st = SD.newGame({ seed: 99, players: [{ side: 'sub', bot: true }, { side: 'alien', bot: true }, { side: 'alien', bot: true }] }); const pers = SD.personasOf(st); while (st.phase === 'plan') for (const pid of SD.waitingFor(st)) st = SD.apply(st, pid, SD.botOrders(SD.viewFor(st, pid), pid, pers)); return JSON.stringify(st); };
  ok(play() === play(), 'deterministic replay');
  const a = SD.newGame({ seed: 5, players: [{ side: 'sub', bot: true }, { side: 'alien', bot: true }] }), b = SD.newGame({ seed: 5, players: [{ side: 'sub', bot: true, persona: 'raider' }, { side: 'alien', bot: true, persona: 'warden' }] });
  eq(b.terr.join(''), a.terr.join(''), 'known personas don\'t change the sea (the online replay depends on it)');
}
console.log(`rules: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
