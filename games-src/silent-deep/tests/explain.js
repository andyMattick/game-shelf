// node tests/explain.js [games]: the game explains itself (help.js), checked without a browser.
// - the 💡 advice line in staged states, for the Nautilus (no objective yet, found by a ping, a charge in your square, a
//   hunting squid, a shadowing probe, one turn from docking or exploring, a raid ram that wins, a cable to cut, a flat
//   battery, the wake forecast) and for the fleet (the first turn, a ship struck from below, a sighting, a ping blip, a
//   salvo with no square, the reckoning, a ping that covers the cloud);
// - advice reads only the seat's view: changing what the seat can't see never changes the view or the advice (real bot
//   games), and no help function changes the view it is given (every view is deep-frozen);
// - every checklist agrees with the engine's SD.checkOrders over 50+ real bot games (all modes, 1 to 3 commanders);
// - the resource-flow events fire with the right numbers (battery, hull, raid points, docking, probes, buoys, struck
//   ships), and over real games their running totals end on the view's own counters;
// - intents: a hunting squid's card comes true (it bites if you stay, not if you go); each hunter's ping recharge, worked
//   out from the pings the sub heard, matches the engine; the while-you-were-away lines; the compare sheets; the tour.
const SD = require('../engine.js'), Help = require('../help.js');
const GAMES = Math.max(50, +process.argv[2] || 56);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('  ok  ' + m); } else { fail++; console.log('FAIL ' + m); } };
const clone = o => JSON.parse(JSON.stringify(o));
const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); } return o; };
const N = SD.N, C = (c, r) => SD.sqCentre(c, r);
// a calm staged game: the Nautilus (pid 0, a person) against one bot commander (pid 1); monsters out of the way
function fresh(o) {
  const st = SD.newGame(Object.assign({ seed: 42, players: [{ name: 'Rosa', side: 'sub' }, { name: 'Vey', side: 'alien', bot: true }] }, o || {}));
  for (const m of st.monsters) m.alive = false;
  return st;
}
// an open square away from rocks, harbours, the city and the current
function openSq(st, rows, skip) {
  for (const r of rows || [6, 5, 7, 4, 3]) for (const c of [4, 3, 5, 2, 6, 1, 7]) {
    if (r === st.current.r0 || r === st.current.r0 + 1) continue; if (SD.terrSq(st, c, r) !== '.' || SD.isHarbourSq(st, c, r)) continue;
    if (skip && skip.some(q => q.c === c && q.r === r)) continue; return { c, r };
  }
  throw new Error('no open square');
}
const putSub = (st, q, depth, extra) => Object.assign(st.subs[0], C(q.c, q.r), { depth: depth || 'deep' }, extra || {});
const SV = (turn, o) => Object.assign({ turn, weather: { kind: 'clear', band: null }, path: [], pings: [], splashes: [], hits: [], seen: [], events: [], shadowers: [], ram: null, cut: null, drive: 'cruise', depth: 'deep', lvl: 1, surprise: false, shipMoves: [] }, o || {});
const AH = (turn, o) => Object.assign({ turn, weather: { kind: 'clear', band: null }, moves: [], salvos: [], pings: [], drops: [], lays: [], tows: [], shields: [], readings: [], probeReports: [], probeMoves: [], struck: [], buoysLost: [], probesLost: [], probesExpired: [], sightings: [], glows: [], wrecks: [] }, o || {});
const shipsFar = (st, from, d) => { for (const s of st.ships) { if (SD.dist(s, from) > d) continue; s.x = from.x > 45 ? 5 : 84; s.y = 5; } };
const subAdv = (st, plan) => Help.advice(SD.subView(st, 0), 0, plan);
const top = (st, plan) => subAdv(st, plan)[0] || { k: null, text: '' };
const hold = st => { const o = { t: 'alien', ships: {} }; for (const s of st.ships) if (s.alive && s.owner === 1) o.ships[s.id] = { to: { x: s.x, y: s.y }, act: null }; return o; };
function turnWith(st, subO, fleetO) { // both sides give orders; the turn resolves
  const pv = SD.subView(st, 0), av = SD.alienView(st);
  st = SD.apply(st, 0, Object.assign({ t: 'sub', legs: [], act: null }, subO)); st = SD.apply(st, 1, fleetO || hold(st));
  return { st, sub: Help.flows(pv, SD.subView(st, 0)), fleet: Help.flows(av, SD.alienView(st)) };
}

// ======================================================================================================
// the advice line: the Nautilus
// ======================================================================================================
{ const st = fresh(); ok(top(st).k === 'card' && /^Pick your secret objective first/.test(top(st).text), `no objective yet: "${top(st).text}"`); }
{ // a ping found you: go deep, change course
  const st = fresh(); st.turn = 3; st.subs[0].card = 'h0'; const q = openSq(st); putSub(st, q, 'shallow');
  shipsFar(st, st.subs[0], 40); Object.assign(st.ships[1], { x: st.subs[0].x + 20, y: st.subs[0].y });
  st.shist[0] = [SV(2, { pings: [{ ship: 1, kind: 'hunter', x: st.ships[1].x, y: st.ships[1].y, found: true }] })];
  const a = top(st); ok(a.k === 'found' && a.text === `A ping from Vexa found you in ${SD.sqName(q)}: the fleet knows. Go deep and move 15+ away before the charges come.`, `found by a ping from a ship you can hear: "${a.text}"`);
  // a pinger beyond 35 is only a place: its name stays hidden
  Object.assign(st.ships[1], { x: st.subs[0].x > 45 ? 3 : 86, y: 3 }); st.shist[0][0].pings[0] = { ship: 1, kind: 'hunter', x: st.ships[1].x, y: st.ships[1].y, found: true };
  const b = top(st); ok(b.text === `A ping from a hunter in ${SD.sqName(SD.sqOf(st.ships[1]))} found you in ${SD.sqName(q)}: the fleet knows. Go deep and move 15+ away before the charges come.` && !/Vexa/.test(b.text), `a pinger out of hearing is not named: "${b.text}"`);
}
{ // a deep charge in your square outranks a salvo next door while you are deep
  const st = fresh(); st.turn = 4; st.subs[0].card = 'h0'; const q = openSq(st); putSub(st, q, 'deep');
  st.shist[0] = [SV(3, { splashes: [{ c: q.c + 1, r: q.r, kind: 'salvo', cliff: false }, { c: q.c, r: q.r, kind: 'charge', cliff: false }] })];
  const a = top(st); ok(a.k === 'splash' && a.text === `A deep charge burst in ${SD.sqName(q)}, your square: they are close. Leave the square: charges hit deep (Cruise goes 15).`, `a charge in your square: "${a.text}"`);
  st.shist[0][0].splashes = [{ c: q.c + 1, r: q.r, kind: 'salvo', cliff: false }];
  const b = subAdv(st).find(x => x.k === 'splash'); ok(b && b.pri < 60 && /Stay deep: salvos only hit shallow\.$/.test(b.text), `a salvo next door while deep is only a note: "${b && b.text}"`);
}
{ // a hunting squid in the lamps
  const st = fresh(); st.subs[0].card = 'h0'; st.turn = 2; const q = openSq(st); putSub(st, q, 'deep'); shipsFar(st, st.subs[0], 40);
  const sq = st.monsters[0]; Object.assign(sq, { alive: true, x: st.subs[0].x + 5, y: st.subs[0].y, depth: 'deep', flee: 0, angry: null });
  const a = top(st); ok(a.k === 'mon' && a.text === 'A giant squid is 5 away and hunting: it bites within 7 (−1 hull). Shock (2⚡) throws it off and wounds it, Flare (1⚡) scares it.' && a.hit.kind === 'mon' && a.hit.id === 0, `a hunting squid: "${a.text}"`);
  st.subs[0].charge = 1; ok(top(st).text === 'A giant squid is 5 away and hunting: it bites within 7 (−1 hull). Flare (1⚡) scares it off.', `with 1⚡ only the flare: "${top(st).text}"`);
  const I = Help.subIntents(SD.subView(st, 0)); ok(/^Hunts you: it feels prey within 12 and swims up to 15 toward where you are now$/.test(I.mons[0][0]), `its intent: "${I.mons[0].join('. ')}"`);
  // ...and the card comes true: stay and it bites; go 15 away and it doesn't
  st.subs[0].charge = 6;
  const stay = turnWith(clone(st), { drive: 'stop', depth: 'deep' }); ok(stay.st.subs[0].hull === 2 && stay.sub.some(f => f.text === '−1 hull: the giant squid bit (hull 2 of 3)'), `stay put: the squid bites (${stay.sub.map(f => f.text).join(' / ')})`);
  const away = clone(st); const me = away.subs[0], to = { x: me.x - 15 >= 2 ? me.x - 15 : me.x + 15, y: me.y };
  if (SD.lineClear(away, me, to, false)) { const go = turnWith(away, { drive: 'cruise', depth: 'deep', legs: [to] }); ok(go.st.subs[0].hull === 3, 'go 15 away: no bite'); }
  const shock = turnWith(clone(st), { drive: 'stop', depth: 'deep', act: { k: 'shock' } }); ok(shock.st.subs[0].hull === 3 && shock.sub.some(f => f.text === '−2⚡ to electrify the hull (battery 4 of 6)'), `Shock: no bite, −2⚡ (${shock.sub.map(f => f.text).join(' / ')})`);
}
{ // a probe shadowing you
  const st = fresh(); st.subs[0].card = 'h0'; st.turn = 2; const q = openSq(st); putSub(st, q, 'deep'); shipsFar(st, st.subs[0], 40);
  st.probes.push({ id: 99, x: st.subs[0].x + 9, y: st.subs[0].y, ttl: 3, alive: true, ship: 1, blind: 0 });
  const a = top(st); ok(a.k === 'probe' && a.text === 'An alien probe is 9 away, following your ripples: double back past 120° to snag it, or Ram it (+1 point).', `a probe: "${a.text}"`);
}
{ // one turn from docking / exploring
  const st = fresh(); st.turn = 6; st.subs[0].card = 'h0'; const h = st.harbours[0]; putSub(st, h, 'shallow', { dock: 1 }); shipsFar(st, st.subs[0], 40);
  const a = top(st); ok(a.k === 'dock' && a.text === `Docked 1 of 2 at ${h.name}: stay shallow in ${SD.sqName(h)} one more turn and you win.`, `docking: "${a.text}"`);
  const c = fresh(); c.turn = 6; c.subs[0].card = 'city'; putSub(c, c.city, 'deep', { explore: 1 }); shipsFar(c, c.subs[0], 40);
  const b = top(c); ok(b.k === 'explore' && b.text === `Explored 1 of 2: one more turn deep in ${SD.sqName(c.city)}, stopped or Silent, and you win.`, `exploring: "${b.text}"`);
  const far = fresh(); far.turn = 2; far.subs[0].card = 'h0'; const fh = far.harbours[0], me = far.subs[0], d = Math.round(SD.dist(me, C(fh.c, fh.r)));
  ok(top(far).text === `${fh.name} (${SD.sqName(fh)}) is ${d} away to the ${SD.COMPASS[SD.compass(C(fh.c, fh.r).x - me.x, C(fh.c, fh.r).y - me.y)]}: about ${Math.ceil(d / 15)} turns at Cruise, ${Math.ceil(d / 8)} at Silent.`, `the way to the harbour: "${top(far).text}"`);
}
{ // a raid: the ram that wins, then a cable to cut
  const st = fresh({ obj: 'raid' }); st.turn = 5; const q = openSq(st); putSub(st, q, 'shallow', { score: 5 }); shipsFar(st, st.subs[0], 60);
  const v = st.ships[1]; Object.assign(v, { x: st.subs[0].x + 12, y: st.subs[0].y, hull: 1 });
  const a = top(st); ok(a.k === 'raid' && a.text === '5 of 8 points. Vexa is 12 away (hull 1): Ram it for +3: that wins.', `a winning ram: "${a.text}"`);
  const b = st.subs[0].buoys.filter(x => x.alive)[0]; Object.assign(st.subs[0], { x: b.x - 9, y: b.y, score: 7 }); shipsFar(st, st.subs[0], 60);
  if (SD.terr(st, st.subs[0]) === '.') { const c = top(st); ok(c.k === 'cut' && c.text === `7 of 8 points. Buoy ${b.name} is 9 away: Cut cable for +1: that wins, and the fleet hears less.`, `a cable to cut: "${c.text}"`); }
}
{ // a flat battery; the wake forecast
  const st = fresh(); st.turn = 3; st.subs[0].card = 'h0'; st.subs[0].charge = 1; const q = openSq(st); putSub(st, q, 'deep'); shipsFar(st, st.subs[0], 40);
  ok(subAdv(st).some(x => x.k === 'battery' && x.text === 'Battery 1 of 6: Stop, or Cruise shallow, recharges +1. Silent costs 1.'), 'a low battery');
  const me = st.subs[0], b = me.buoys.filter(x => x.alive).sort((x, y) => SD.dist(x, me) - SD.dist(y, me))[0];
  const plan = { drive: 'cruise', depth: 'deep', legs: [{ x: Math.round(me.x + (b.x - me.x) * 0.5), y: Math.round(me.y + (b.y - me.y) * 0.5) }], act: null };
  const w = Help.wake(SD.subView(st, 0), plan), t = Help.wakeText(SD.subView(st, 0), plan);
  ok(/^At Cruise deep your wake is faint: buoys within 7 hear it\. (No known buoy is in range|\d+ known buoys? in range \([A-I]\d)/.test(t), `the wake forecast: "${t}"`);
  const flank = Help.wakeText(SD.subView(st, 0), Object.assign({}, plan, { drive: 'flank', depth: 'shallow' }));
  ok(/^At Flank shallow your wake is strong: buoys within 19 hear it\./.test(flank) && Help.wake(SD.subView(st, 0), Object.assign({}, plan, { drive: 'flank', depth: 'shallow' })).buoys.length >= w.buoys.length, `louder is heard by more buoys: "${flank}"`);
  ok(Help.wakeText(SD.subView(st, 0), { drive: 'stop', depth: 'deep', legs: [], act: null }) === 'At Stop deep you make no wake: no buoy can hear you.', 'All stop: no wake');
}

// ======================================================================================================
// the advice line: the fleet
// ======================================================================================================
const fleetGame = o => { const st = SD.newGame(Object.assign({ seed: 9, players: [{ name: 'Nemo', side: 'sub', bot: true }, { name: 'Rosa', side: 'alien' }] }, o || {})); return st; };
{ const st = fleetGame(); const a = Help.advice(SD.alienView(st), 1)[0]; ok(a.k === 'start' && a.text === 'The Nautilus starts deep somewhere on the south edge (row 9). Spread the hunters south and let the buoys listen.', `the fleet's first turn: "${a.text}"`);
  const plan = { t: 'alien', ships: {} }; for (const s of st.ships) plan.ships[s.id] = { to: { x: s.x, y: s.y }, act: null }; plan.ships[1].act = { k: 'salvo', sq: null };
  const b = Help.advice(SD.alienView(st), 1, plan)[0]; ok(b.k === 'aim' && b.text === "Pick a square for Vexa's salvo: tap the grid.", `a salvo with no square: "${b.text}"`);
  delete plan.ships[1].act; plan.ships[1].act = null; ok(Help.advice(SD.alienView(st), 1, plan).some(x => x.k === 'idle' && x.text === 'The Spire has no action yet: tap it, then Salvo, Shield or Probe.'), 'a ship with no action');
}
{ const st = fleetGame(); st.turn = 3; const sk = st.ships[2];
  st.ahist = [AH(1), AH(2, { struck: [{ ship: 2, dmg: 1, sunk: false, x: sk.x, y: sk.y }] })];
  const a = Help.advice(SD.alienView(st), 1)[0], sq = SD.sqName(SD.sqOf(sk)); ok(a.k === 'struck' && a.text === `Skarn was struck from below in ${sq}: the Nautilus or a beast was within 6. Salvo ${sq} and the squares next to it.`, `struck from below: "${a.text}"`);
  st.ahist = [AH(1), AH(2, { sightings: [{ x: 35, y: 65 }] })]; ok(Help.advice(SD.alienView(st), 1)[0].text === 'A dark shape in D7 last turn, shallow: salvo D7, or the square it was heading for.', 'a sighting');
  st.ahist = [AH(1), AH(2, { pings: [{ ship: 1, at: { x: st.ships[1].x, y: st.ships[1].y }, contacts: [{ x: st.ships[1].x + 4, y: st.ships[1].y + 10, depth: 'deep', kelp: false }] }] })];
  const c = Help.advice(SD.alienView(st), 1)[0]; ok(c.k === 'blip' && /^Vexa's ping found 1 contact: [A-I]\d \(deep\)\. Deep: a deep charge from (Vexa|Skarn|Ixil)\.$/.test(c.text), `a ping blip: "${c.text}"`);
}
{ // the reckoning in a real game, and a ping that covers much of it
  let st = fleetGame({ seed: 31 }); const pers = SD.personasOf(st);
  for (let t = 0; t < 3 && st.phase === 'plan'; t++) for (const pid of SD.waitingFor(st)) st = SD.apply(st, pid, SD.botOrders(SD.viewFor(st, pid), pid, pers));
  const A = Help.advice(SD.alienView(st), 1), r = A.find(x => x.k === 'reckon');
  ok(!!r && /^The buoys point to [A-I]\d \(\d+%\)( and [A-I]\d \(\d+%\))?, (probably deep|maybe shallow): .+\. Monsters ripple too\.$/.test(r.text), `the reckoning: "${r && r.text}"`);
  const R = Help.reckon(SD.alienView(st)), sum = R.top.reduce((a, x) => a + x.p, 0); ok(Math.abs(sum - 1) < 1e-6 && R.top[0].p >= R.top[R.top.length - 1].p, `the reckoning's shares add up to 100% (${R.top.slice(0, 3).map(x => `${x.sq} ${Math.round(x.p * 100)}%`).join(', ')})`);
  const pg = A.find(x => x.k === 'ping'); if (pg) ok(/^(Vexa|Skarn|Ixil)'s sonar is ready: a ping from where it is covers \d+% of where the sub could be\./.test(pg.text), `a ping that covers the cloud: "${pg.text}"`);
}

// ======================================================================================================
// only what the seat can see; nothing changes the view
// ======================================================================================================
{ let same = 0, diff = 0, viewMoved = 0, frozenOk = 0; const bad = [];
  for (const seed of [3, 13, 23, 33]) {
    const mode = ['hunt', 'coop', 'duel', 'hunt'][seed % 4];
    let st = SD.newGame({ seed, mode, players: [{ name: 'S', side: 'sub', bot: true }].concat(mode === 'hunt' ? [] : [{ name: 'T', side: 'sub', bot: true }]).concat([{ name: 'A', side: 'alien', bot: true }, { name: 'B', side: 'alien', bot: true }]) });
    const pers = SD.personasOf(st); let prev = {};
    for (let g = 0; st.phase === 'plan' && g < 20; g++) {
      for (const p of st.players) {
        const v1 = SD.viewFor(st, p.id); if (!v1) continue;
        const s2 = clone(st), R = SD.hashRng(seed, g, p.id);
        // change what this seat can't see
        s2.rs ^= 0x5f3759df; s2.noise = []; s2.orders = {}; s2.players.forEach(q => { q.persona = q.side === 'sub' ? 'trickster' : 'warden'; });
        for (let t = s2.turn + 2; t < s2.weatherPlan.length; t++) s2.weatherPlan[t] = { kind: 'fog', band: null };
        if (p.side === 'sub') {
          const me = s2.subs.find(s => s.owner === p.id);
          s2.ahist = []; for (const sh of s2.ships) { sh.shield = !sh.shield; sh.acted = null; }
          for (const m of s2.monsters) { Object.assign(m, { mood: 'roam', tgt: null, flee: 3, angry: null, home: { x: 45, y: 45 } }); if (SD.dist(m, me) > 25) for (let k = 0; k < 20; k++) { const q = { x: 2 + Math.floor(R() * 86), y: 2 + Math.floor(R() * 86) }; if (SD.dist(q, me) > 30) { m.x = q.x; m.y = q.y; break; } } }
          for (const pr of s2.probes) if (SD.dist(pr, me) > 15) { pr.ttl = 1; pr.blind = 1; }
          for (const o of s2.subs) if (o !== me && s2.opts.mode !== 'coop') { o.card = 'raid'; o.charge = 0; o.score = 7; }
        } else {
          for (const s of s2.subs) { s.card = s.card === 'raid' ? 'h1' : 'raid'; s.charge = 2; s.score = 3; s.decoys = 0; for (let k = 0; k < 20; k++) { const q = { x: 2 + Math.floor(R() * 86), y: 2 + Math.floor(R() * 86) }; if (SD.terr(s2, q) === '.') { s.x = q.x; s.y = q.y; break; } } }
          for (const m of s2.monsters) { m.x = 2 + Math.floor(R() * 86); m.y = 2 + Math.floor(R() * 86); m.mood = 'hunt'; }
          s2.shist = {}; s2.decoys = [];
        }
        const v2 = SD.viewFor(s2, p.id); if (JSON.stringify(v1) !== JSON.stringify(v2)) { viewMoved++; continue; }
        const plan = SD.botOrders(v1, p.id, pers);
        const t1 = JSON.stringify([Help.advice(v1, p.id, plan), Help.intents(v1), Help.away(v1)]), t2 = JSON.stringify([Help.advice(v2, p.id, plan), Help.intents(v2), Help.away(v2)]);
        if (t1 === t2) same++; else { diff++; if (bad.length < 2) bad.push(t1.slice(0, 100) + ' / ' + t2.slice(0, 100)); }
        // no help function changes the view it is given
        const fz = deepFreeze(clone(v1)), fp = prev[p.id] ? deepFreeze(clone(prev[p.id])) : null;
        try {
          Help.advice(fz, p.id, plan); Help.intents(fz); Help.away(fz); if (fp) Help.flows(fp, fz);
          if (fz.side === 'sub') { if (fz.me.alive) { for (const k of ['silent', 'flank', 'flare', 'shock', 'decoy', 'ram', 'cut']) Help.subChecklist(fz, k, plan); Help.readyChecklist(fz, p.id, plan); Help.compareSpeeds(fz, plan); Help.subStatus(fz); for (const s of fz.ships) Help.card(fz, { kind: 'ship', id: s.id }); for (const c of fz.contacts) Help.card(fz, { kind: c.what === 'sub' ? 'rival' : c.what, id: c.id }); Help.card(fz, { kind: 'me', id: 0 }); Help.card(fz, { kind: 'sea', pt: { x: 45, y: 45 } }); } }
          else { for (const s of SD.shipsOf(fz, p.id)) { for (const k of ['salvo', 'charge', 'ping', 'probe', 'tow', 'lay', 'shield']) Help.fleetChecklist(fz, p.id, s.id, k, plan); Help.compareActions(fz, p.id, s.id, plan); Help.card(fz, { kind: 'ship', id: s.id }); } Help.readyChecklist(fz, p.id, plan); Help.fleetStatus(fz, p.id); for (const b of fz.buoys) Help.card(fz, { kind: 'buoy', id: b.id }); Help.card(fz, { kind: 'sea', pt: { x: 45, y: 45 } }); }
          frozenOk++;
        } catch (e) { fail++; console.log('FAIL a help function changed a frozen view: ' + e.message); }
        prev[p.id] = v1;
      }
      for (const pid of SD.waitingFor(st)) { st = SD.apply(st, pid, SD.botOrders(SD.viewFor(st, pid), pid, pers)); if (st.phase !== 'plan') break; }
    }
  }
  ok(diff === 0 && same > 120 && viewMoved === 0, `advice, intents and the away lines read only the seat's view (${same} seat-states with hidden things changed; ${viewMoved} views moved${diff ? `; ${diff} changed: ${bad.join(' | ')}` : ''})`);
  ok(frozenOk === same + diff, `no help function changes the view it is given (${frozenOk} deep-frozen views)`);
}

// ======================================================================================================
// the checklists agree with the engine's SD.checkOrders over 50+ real bot games
// ======================================================================================================
{ const n = { sub: 0, fleet: 0, ready: 0 }, nd = { sub: 0, fleet: 0, ready: 0 }, dis = []; let games = 0, longest = '';
  for (let seed = 500; seed < 500 + GAMES; seed++) {
    const mode = ['hunt', 'hunt', 'coop', 'duel'][seed % 4], cmd = 1 + (seed % (mode === 'hunt' ? 3 : 2));
    const players = [{ name: 'S', side: 'sub', bot: true }].concat(mode === 'hunt' ? [] : [{ name: 'T', side: 'sub', bot: true }]);
    for (let i = 0; i < cmd; i++) players.push({ name: 'A' + i, side: 'alien', bot: true });
    let st = SD.newGame({ seed, mode, obj: ['card', 'harbour', 'raid'][seed % 3], players }); const pers = SD.personasOf(st); games++;
    const agree = (what, mine, rules) => { if (mine === rules) n[what]++; else { nd[what]++; if (dis.length < 8) dis.push(`${what}: checklist ${mine} vs rules ${rules}`); } };
    for (let g = 0; st.phase === 'plan' && g < 20; g++) {
      for (const pid of SD.waitingFor(st)) {
        const p = st.players[pid], v = SD.viewFor(st, pid), o = SD.botOrders(v, pid, pers);
        const check = x => !SD.checkOrders(v, pid, x); // the engine's own check, on the seat's view
        if (p.side === 'sub') {
          const me = v.me, base = { t: 'sub', card: o.card, drive: o.drive, depth: o.depth, legs: [], act: null };
          if (o.drive === 'flank' && o.depth === 'deep') base.drive = 'cruise';
          agree('sub', Help.subChecklist(v, 'silent', base).ok, check(Object.assign({}, base, { drive: 'silent' })));
          agree('sub', Help.subChecklist(v, 'flank', base).ok, check(Object.assign({}, base, { drive: 'flank' })));
          for (const k of ['flare', 'shock']) agree('sub', Help.subChecklist(v, k, base).ok, check(Object.assign({}, base, { act: { k } })));
          agree('sub', Help.subChecklist(v, 'decoy', base).ok, check(Object.assign({}, base, { act: { k: 'decoy', dir: g % 8 } })));
          // ram: every ship, beast, probe and boat id in the sea; the rules accept it only for one you can see
          const ids = [].concat(st.ships.map(s => ['ship', s.id]), st.monsters.map(m => ['mon', m.id]), st.probes.map(q => ['probe', q.id]), st.subs.filter(s => s.owner !== pid).map(s => ['sub', s.id]));
          agree('sub', Help.subChecklist(v, 'ram', base).ok, ids.some(([what, id]) => check(Object.assign({}, base, { drive: 'flank', depth: what === 'ship' ? 'shallow' : base.depth, act: { k: 'ram', what, id } }))));
          // cut: the UI aims as help.cutPlan does; the checklist says yes exactly when one of those aims passes the rules
          const cp = { drive: 'cruise', depth: base.depth, legs: [], act: null, card: o.card };
          agree('sub', Help.subChecklist(v, 'cut', cp).ok, me.buoys.some(b => { const c = Help.cutPlan(v, 'cruise', b.id); return c && check(Object.assign({}, base, { drive: c.drive, depth: 'shallow', legs: c.legs, act: { k: 'cut', buoy: b.id } })); }));
          // the whole order, and broken versions of it
          const brk = [o, Object.assign({}, o, { legs: (o.legs || []).map(q => ({ x: Math.max(1, Math.min(88, me.x + (q.x - me.x) * 3)), y: Math.max(1, Math.min(88, me.y + (q.y - me.y) * 3)) })) }), Object.assign({}, o, { drive: 'flank', depth: 'deep', act: null }), Object.assign({}, o, { drive: 'stop', legs: [{ x: me.x, y: Math.max(1, me.y - 5) }] }), Object.assign({}, o, { card: undefined })];
          for (const x of brk) { const c = Help.readyChecklist(v, pid, x); agree('ready', c.ok, check(x)); for (const i of c.items) if (i.text.length > longest.length) longest = i.text; }
        } else {
          for (const s of SD.shipsOf(v, pid)) {
            const q0 = o.ships[s.id], near = v.buoys.filter(b => b.alive).sort((a, b) => SD.dist(a, s) - SD.dist(b, s))[0], at = SD.sqName(SD.sqOf(q0.to));
            const acts = { salvo: { k: 'salvo', sq: 'E5' }, charge: { k: 'charge', sq: at }, ping: { k: 'ping' }, probe: { k: 'probe' }, tow: near ? { k: 'tow', buoy: near.id } : null, lay: { k: 'lay' }, shield: { k: 'shield' } };
            for (const k in acts) { if (!acts[k]) continue; const x = clone(o); x.ships[s.id].act = acts[k]; const c = Help.fleetChecklist(v, pid, s.id, k, x); agree('fleet', c.ok, check(x)); agree('ready', Help.readyChecklist(v, pid, x).ok, check(x)); for (const i of c.items) if (i.text.length > longest.length) longest = i.text; }
          }
          agree('ready', Help.readyChecklist(v, pid, o).ok, check(o));
        }
      }
      for (const pid of SD.waitingFor(st)) { st = SD.apply(st, pid, SD.botOrders(SD.viewFor(st, pid), pid, pers)); if (st.phase !== 'plan') break; }
    }
  }
  ok(!nd.sub && n.sub > 3000, `the Nautilus's checklists agree with SD.checkOrders (${n.sub} checks over ${games} games${dis.length ? '; disagree: ' + dis.join(' / ') : ''})`);
  ok(!nd.fleet && n.fleet > 3000, `the fleet's checklists agree with SD.checkOrders (${n.fleet} checks${nd.fleet ? '; disagree: ' + dis.join(' / ') : ''})`);
  ok(!nd.ready && n.ready > 3000, `the Orders ready checklist agrees with SD.checkOrders (${n.ready} checks, broken orders included${nd.ready ? '; disagree: ' + dis.join(' / ') : ''})`);
  ok(longest.length <= 130, `checklist lines stay short (longest ${longest.length}: "${longest}")`);
}
{ // the items and their numbers
  const st = fresh(); st.subs[0].card = 'h0'; st.turn = 2; st.subs[0].charge = 0; st.subs[0].decoys = 0; const v = SD.subView(st, 0), p = { drive: 'cruise', depth: 'deep', legs: [], act: null };
  ok(Help.subChecklist(v, 'silent', p).first === '✗ battery flat: Stop, or Cruise shallow, recharges +1', 'Silent with a flat battery');
  ok(Help.subChecklist(v, 'flank', p).first === '✗ deep: Flank only works shallow. Pick Shallow first (a ram may start deep)', 'Flank while deep');
  ok(Help.subChecklist(v, 'shock', p).first === '✗ battery 0: a shock needs 2', 'Shock with no battery');
  ok(Help.subChecklist(v, 'decoy', p).first === '✗ no decoys left (you had 2)', 'no decoys');
  shipsFar(st, st.subs[0], 40); ok(/^✗ nothing in sight to ram/.test(Help.subChecklist(SD.subView(st, 0), 'ram', p).first), 'nothing to ram');
  const f = fleetGame(); f.ships[1].pingAt = 4; f.turn = 2; f.probeStock = 0; const av = SD.alienView(f);
  ok(Help.fleetChecklist(av, 1, 1, 'ping').first === '✗ sonar recharging: ready on turn 4 (2 more turns)', 'a ping recharging');
  ok(Help.fleetChecklist(av, 1, 1, 'probe').first === '✗ no probes left (the fleet had 6)', 'no probes');
  ok(Help.fleetChecklist(av, 1, 0, 'ping').first === '✗ only hunters can ping', 'the Spire cannot ping');
  const far = Help.fleetChecklist(av, 1, 1, 'tow'); ok(far.ok || /^✗ no buoy within 10 \(nearest [A-I]\d'?, \d+ away\)/.test(far.first), `tow: ${far.first || 'a buoy in reach'}`);
}

// ======================================================================================================
// resource flows: the right numbers
// ======================================================================================================
{ // the battery: the dynamos, Silent, a flare
  let st = fresh(); st.subs[0].card = 'h0'; st.subs[0].charge = 4; const q = openSq(st); putSub(st, q, 'shallow'); shipsFar(st, st.subs[0], 40);
  let r = turnWith(clone(st), { drive: 'cruise', depth: 'shallow', card: 'h0' }); ok(r.sub.map(f => f.text).join() === '+1⚡ from the dynamos at Cruise (battery 5 of 6)' && r.st.subs[0].charge === 5, `Cruise shallow: ${r.sub.map(f => f.text)}`);
  r = turnWith(clone(st), { drive: 'silent', depth: 'shallow', card: 'h0', act: { k: 'flare' } }); ok(r.sub.map(f => f.text).join(' | ') === '−1⚡ for Silent drive (battery 3 of 6) | −1⚡ for the lamp flare (battery 2 of 6)' && r.st.subs[0].charge === 2, `Silent and a flare: ${r.sub.map(f => f.text).join(' | ')}`);
  ok(r.sub.every(f => f.kind === 'battery' && f.gauge === 'battery' && f.at && f.at.x === r.st.subs[0].x), 'each battery beat has its gauge and its place on the board');
}
{ // a salvo hits the shallow Nautilus: both screens
  const st = fresh(); st.subs[0].card = 'h0'; const q = openSq(st); putSub(st, q, 'shallow'); shipsFar(st, st.subs[0], 40);
  const o = hold(st); o.ships[0].act = { k: 'salvo', sq: SD.sqName(q) };
  const r = turnWith(st, { drive: 'stop', depth: 'shallow', card: 'h0' }, o);
  ok(r.sub.some(f => f.text === '−1 hull: a salvo (hull 2 of 3)') && r.st.subs[0].hull === 2, `the sub: ${r.sub.map(f => f.text).join(' | ')}`);
  ok(r.fleet.some(f => f.text === `Salvo ${SD.sqName(q)}: HIT (something shallow was there)`), `the fleet: ${r.fleet.map(f => f.text).join(' | ')}`);
}
{ // a raid: ram a hunter (+1 point; the fleet sees Vexa struck), cut a cable (+1)
  const st = fresh({ obj: 'raid' }); const q = openSq(st); putSub(st, q, 'shallow'); shipsFar(st, st.subs[0], 60);
  Object.assign(st.ships[1], { x: st.subs[0].x + 10, y: st.subs[0].y });
  if (SD.lineClear(st, st.subs[0], st.ships[1], false)) {
    const r = turnWith(st, { drive: 'flank', depth: 'shallow', act: { k: 'ram', what: 'ship', id: 1 } });
    ok(r.sub.some(f => f.text === '+1 raid point: rammed Vexa (1 of 8)') && r.st.subs[0].score === 1, `a ram: ${r.sub.map(f => f.text).join(' | ')}`);
    ok(r.fleet.some(f => f.text === '−1 hull: Vexa struck from below (1 of 2)' && f.gauge === 'ship1' && f.total === 1), `the fleet: ${r.fleet.map(f => f.text).join(' | ')}`);
  }
  const c = fresh({ obj: 'raid' }); const b = c.subs[0].buoys.find(x => x.alive && SD.terr(c, { x: x.x - 8, y: x.y }) === '.'); Object.assign(c.subs[0], { x: b.x - 8, y: b.y, depth: 'shallow' }); shipsFar(c, c.subs[0], 40);
  const cp = Help.cutPlan(SD.subView(c, 0), 'cruise', b.id); ok(cp.ok, 'the cut aim reaches the buoy');
  const r2 = turnWith(c, { drive: cp.drive, depth: 'shallow', legs: cp.legs, act: { k: 'cut', buoy: b.id } });
  ok(r2.sub.some(f => f.text === `+1 raid point: cut buoy ${b.name}'s cable (1 of 8)`), `a cable: ${r2.sub.map(f => f.text).join(' | ')}`);
  ok(r2.fleet.some(f => f.kind === 'buoy' && f.text === `−1 buoy: lost contact with ${b.name} (15 listening)`), `the fleet loses the buoy: ${r2.fleet.map(f => f.text).join(' | ')}`);
}
{ // docking, then a probe and a buoy from the fleet's stores
  const st = fresh(); st.subs[0].card = 'h0'; const h = st.harbours[0]; putSub(st, h, 'shallow'); shipsFar(st, st.subs[0], 40);
  const o = hold(st); o.ships[1].act = { k: 'probe' }; o.ships[0].act = { k: 'lay' };
  const r = turnWith(st, { drive: 'stop', depth: 'shallow', card: 'h0' }, o);
  ok(r.sub.some(f => f.text === '⚓ Docked 1 of 2 turns'), `docking: ${r.sub.map(f => f.text).join(' | ')}`);
  const lay = r.fleet.find(f => f.kind === 'lay');
  ok(r.fleet.some(f => f.text === '−1 probe: Vexa dropped one (5 probes left)') && lay && /^\+1 buoy [A-I]\d' laid by The Spire \(3 spares left\)$/.test(lay.text), `the fleet's stores: ${r.fleet.map(f => f.text).join(' | ')}`);
}
{ // over real games the running totals end on the view's own counters
  let turns = 0, bad = 0, beats = 0; const why = [];
  for (let seed = 900; seed < 916; seed++) {
    let st = SD.newGame({ seed, obj: ['card', 'raid'][seed % 2], players: [{ name: 'S', side: 'sub', bot: true }, { name: 'A', side: 'alien', bot: true }, { name: 'B', side: 'alien', bot: true }] }); const pers = SD.personasOf(st);
    while (st.phase === 'plan') {
      const ps = SD.subView(st, 0), pa = SD.alienView(st);
      for (const pid of SD.waitingFor(st)) { st = SD.apply(st, pid, SD.botOrders(SD.viewFor(st, pid), pid, pers)); if (st.phase !== 'plan') break; }
      const vs = SD.subView(st, 0), va = SD.alienView(st), fs = Help.flows(ps, vs), fa = Help.flows(pa, va); turns++; beats += fs.length + fa.length;
      const last = (L, k) => { const x = L.filter(f => f.kind === k); return x.length ? x[x.length - 1].total : null; };
      const chk = (name, got, want) => { if (got != null && got !== want) { bad++; if (why.length < 4) why.push(`${name} ${got} vs ${want} (seed ${seed})`); } };
      chk('battery', last(fs, 'battery'), vs.me.charge); chk('hull', last(fs, 'hull'), vs.me.hull); chk('score', last(fs, 'score'), vs.me.score); chk('probes', last(fa, 'probes'), va.probeStock);
      if (fs.some(f => f.text.includes('after the turn'))) { bad++; if (why.length < 4) why.push('a battery change the beats could not explain'); }
    }
  }
  ok(!bad && beats > 40, `over ${turns} real turns, ${beats} beats end on the view's counters${bad ? ': ' + why.join(' / ') : ''}`);
}

// ======================================================================================================
// intents and the rest
// ======================================================================================================
{ // each hunter's ping recharge, from the pings the sub heard, matches the engine
  let n = 0, bad = 0;
  for (let seed = 40; seed < 52; seed++) {
    let st = SD.newGame({ seed, players: [{ name: 'S', side: 'sub', bot: true }, { name: 'A', side: 'alien', bot: true, persona: 'listener' }] }); const pers = SD.personasOf(st);
    while (st.phase === 'plan') { const v = SD.subView(st, 0); for (const s of st.ships) if (s.kind === 'hunter' && s.alive) { n++; if (Help.pingReady(v, s.id) !== s.pingAt) bad++; } for (const pid of SD.waitingFor(st)) { st = SD.apply(st, pid, SD.botOrders(SD.viewFor(st, pid), pid, pers)); if (st.phase !== 'plan') break; } }
  }
  ok(!bad && n > 200, `the sub's ping-recharge line matches the engine for every hunter (${n} checks)`);
  const st = fresh(); st.subs[0].card = 'h0'; st.turn = 5; const q = openSq(st); putSub(st, q, 'deep'); Object.assign(st.ships[2], { x: st.subs[0].x + 20, y: st.subs[0].y });
  st.shist[0] = [SV(4, { pings: [{ ship: 2, kind: 'hunter', x: st.ships[2].x, y: st.ships[2].y, found: false }] })];
  const I = Help.subIntents(SD.subView(st, 0)); ok(I.ships[2] && I.ships[2].includes('Ping recharging until turn 7 (it pinged on turn 4)') && I.ships[2].includes('Deep charge: a square within 25 of where it ends (you are 20 away now)'), `a hunter's card: ${I.ships[2] && I.ships[2].join(' / ')}`);
  const c = Help.card(SD.subView(st, 0), { kind: 'ship', id: 2 }); ok(c.title === 'Skarn' && /^Alien hunter · hull 2 of 2 · 20 away$/.test(c.kind) && JSON.stringify(c.intent) === JSON.stringify(I.ships[2]), `the card: ${c.title} / ${c.kind}`);
  const f = fleetGame(); f.probes.push({ id: 77, x: 40, y: 40, ttl: 2, alive: true, ship: 1, blind: 0 }); const fi = Help.fleetIntents(SD.alienView(f)); ok(fi.probes[77].join(' / ') === 'Swims 12 toward the nearest ripple it hears (within 20) and reports it / 2 turns left', `a probe's intent: ${fi.probes[77].join(' / ')}`);
  const sq = Help.card(SD.alienView(f), { kind: 'sea', pt: C(f.city.c, f.city.r) }); ok(sq.title === `${SD.sqName(f.city)}: The sunken city` && /burst on the ruins/.test(sq.lines.join(' ')), `a square's card: ${sq.title}`);
}
{ // status lines; the away lines; the compare sheets
  const st = fresh(); st.subs[0].card = 'h0'; st.subs[0].hull = 1; st.subs[0].charge = 3; const S = Help.subStatus(SD.subView(st, 0));
  ok(S[0].text === '⚠ hull 1 of 3: one more hit sinks the Nautilus' && S[0].level === 'danger' && S[1].text === '⚡ battery 3 of 6 · Stop, or Cruise shallow: +1' && /^⚓ .+ \([A-I]\d\): \d+ away to the [a-z-]+$/.test(S[2].text) && S[3].text === '◎ 2 decoys left', `status lines: ${S.map(s => s.text).join(' / ')}`);
  const v = SD.subView(fresh(), 0); v.me.card = 'h0'; const cs = Help.compareSpeeds(v, { drive: 'cruise', depth: 'deep', legs: [], act: null });
  ok(cs.map(c => `${c.k}:${c.reach}:${c.wake}:${c.ok}`).join(' ') === 'stop:0:no:true silent:8:no:true cruise:15:faint:true flank:22:moderate:false' && cs.find(c => c.k === 'flank').why === '✗ deep: Flank only works shallow. Pick Shallow first (a ram may start deep)', `speeds side by side (deep): ${cs.map(c => `${c.name} ${c.reach} ${c.wake}`).join(', ')}`);
  const ca = Help.compareActions(SD.alienView(fleetGame()), 1, 1); ok(ca.map(c => c.k).join() === 'salvo,charge,ping,probe,tow' && ca.every(c => c.gain && c.cost), `a hunter's choices side by side: ${ca.map(c => c.k).join(', ')}`);
  const a = fresh(); a.subs[0].card = 'h0'; a.turn = 3; a.shist[0] = [SV(1), SV(2, { hits: [{ cause: 'charge' }], pings: [{ ship: 1, x: 30, y: 50, found: true }], splashes: [{ c: 3, r: 5, kind: 'charge', cliff: false }, { c: 3, r: 5, kind: 'charge', cliff: false }] })];
  const L = Help.away(SD.subView(a, 0)); ok(L[0] === '💥 Hit by a deep charge (hull 3)' && L[1] === '📡 A ping found you (from D6)' && L.includes('💣 Explosions at D6'), `while you were away: ${L.join(' / ')}`);
  ok(Help.away(SD.subView(fresh(), 0)).length === 0, 'nothing to say before the first turn');
}

// ---------- the tour ----------
for (const [nm, T, n, ids] of [['the Nautilus', Help.TOUR, 9, 'goal,wake,deep,battery,try,hear,danger,actions,advice'], ['the fleet', Help.TOUR_FLEET, 7, 'goal,buoys,ships,try,weapons,reckon,advice']]) {
  ok(T.length === n && T.every(t => t.id && t.title && t.target && t.text.length > 60 && t.text.length < 420), `${nm}'s tour has ${n} steps, each with a title, a target and a short text`);
  ok(T.map(t => t.id).join() === ids, `${nm}'s steps in DESIGN.md's order: ${T.map(t => t.id).join(', ')}`);
  ok(T.filter(t => t.wait === 'act').length === 1 && T.find(t => t.wait === 'act').title === 'Try it now', `${nm}: one step waits for the real action ("Try it now")`);
}

console.log(`explain: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
