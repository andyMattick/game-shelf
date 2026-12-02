// node tests/explain.js: the game explains itself (help.js and the engine's ore events), checked without a browser.
// - the lift Andy was missing: land miners on a clear world, end rounds, come back with a station: the ore is dug every
//   round, lifted on arrival (event, cargo, stockpile, the private log line, the station's "last lift"), and sold;
// - the base checklist: each requirement's tick or cross with its numbers, and it agrees with LF.check over real games;
// - the shipyard: open at the Core and your working bases, closed (with the reason) at ports, rival and suppressed bases;
// - the advice line in several states, and it reads only what the seat may see;
// - "while you were away"; rivals' ore events and last lifts stay hidden; the tour's 8 steps; 25 ₵ to start.
const LF = require('../engine.js'), Help = require('../help.js'), Bots = require('../bots.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const G = (n, seed, len) => LF.newGame({ players: Array.from({ length: n || 3 }, (_, i) => ({ name: 'P' + i, bot: i > 0 })), len: len || 'standard', seed: seed || 4242 });
const ground = (st, sys) => st.map.systems[sys].planets.filter(id => LF.isGround(st.map.planets[id]));
const V = (st, pid) => LF.view(st, pid == null ? 0 : pid);
// put the actor's station in sys, ready to act
function at(st, sys) { const s = st.stations[st.turn.sid]; s.sys = sys; st.turn.step = 'act'; return s; }
const texts = c => c.items.map(i => i.text);

// ---- start ----
{ const st = G(3); ok(LF.START_CREDITS === 25 && st.players.every(p => p.credits === 25), 'fleets start with 25 ₵'); }

// ---- the lift: land, dig, come back, lift, sell ----
{
  let st = G(3, 4242); const s0 = st.turn.sid, o = LF.reach(st, st.stations[s0].sys).find(x => x.d === 1 && x.to !== 0 && !st.map.systems[x.to].port);
  st = LF.apply(st, 0, { t: 'jump', to: o.to }); const sys = o.to, pl = ground(st, sys)[0], rich = st.map.planets[pl].rich;
  st.pl[pl].bugs = 0; st.pl[pl].hive = 0; for (const id of ground(st, sys)) if (st.pl[id].holder != null && st.pl[id].holder !== 0) { st.pl[id].holder = null; st.pl[id].trp = st.pl[id].min = st.pl[id].pik = st.pl[id].sct = 0; }
  st = LF.apply(st, 0, { t: 'drop', planet: pl, ships: { trp: 2, min: 2 } });
  ok(st.pl[pl].holder === 0 && st.pl[pl].min === 2 && st.pl[pl].trp === 2, 'miners and troopers land on a clear world');
  const ws0 = Help.worldStatus(V(st), 0, pl); ok(ws0.kind === 'mine' && ws0.level === 'ok' && ws0.rate === 2 * rich && ws0.text === `⛏ +${2 * rich}/round · stockpile 0`, `the world says it digs +${2 * rich} a round (${ws0.text})`);
  st = LF.apply(st, 0, { t: 'end' });
  // the bots play; my stations steer for the system; the cards are kept off this world so the test is about lifting
  let lifted = null, dug = [], guard = 0, lastRound = st.round;
  while (st.phase === 'play' && guard++ < 4000 && !lifted) {
    st.pl[pl].bugs = 0; st.pl[pl].hive = 0;
    if (st.round !== lastRound) { dug.push(st.pl[pl].ore); lastRound = st.round; }
    const a = LF.actor(st); if (a !== 0) { st = LF.apply(st, a, Bots.botAction(st, a)); continue; }
    const s = st.stations[st.turn.sid];
    if (st.turn.step !== 'jump') { st = LF.apply(st, 0, { t: 'end' }); continue; }
    const opts = LF.reach(st, s.sys).filter(x => !LF.check(st, 0, { t: 'jump', to: x.to })), go = opts.find(x => x.to === sys) || opts.sort((x, y) => Help.sysDist(st, x.to, sys) - Help.sysDist(st, y.to, sys))[0];
    const before = { ore: st.pl[pl].ore, cargo: s.cargo, seq: st.fx.seq };
    st = LF.apply(st, 0, go ? { t: 'jump', to: go.to } : { t: 'coast', to: LF.reach(st, s.sys)[0].to });
    if (go && go.to === sys) lifted = { before, sid: s.id, after: st };
  }
  ok(dug.length >= 1 && dug[0] === Math.min(LF.STOCK_CAP, 2 * rich), `round end: 2 miners dug ${2 * rich} ore into the stockpile (${dug.join(', ')})`);
  ok(!!lifted, 'one of my stations came back to the system');
  if (lifted) {
    const A = lifted.after, s = A.stations[lifted.sid], f = A.fxq.find(x => x.seq > lifted.before.seq && x.kind === 'collect');
    const n = Math.min(lifted.before.ore, LF.liftCap(s));
    ok(n > 0 && s.cargo === lifted.before.cargo + n && A.pl[pl].ore === lifted.before.ore - n, `arriving lifts ${n} ore: cargo ${lifted.before.cargo} → ${s.cargo}, stockpile ${lifted.before.ore} → ${A.pl[pl].ore}`);
    ok(!!f && f.ore === n && f.cargo === s.cargo && f.sys === sys && f.from[0][0] === pl, 'the collect event carries the ore, the world, the system and the cargo after');
    ok(A.log.some(l => l.priv === 0 && l.text.includes(`lifts ${n} ore`) && l.text.includes(A.map.planets[pl].name) && l.text.includes(`cargo ${s.cargo}`)), 'the log says who lifted how much from where, and the cargo (privately)');
    ok(s.last && s.last.lift && s.last.lift.n === n && s.last.lift.from[0] === pl && s.last.lift.r === A.round, "the station remembers its last lift (the station card's LIFTED row)");
    const v1 = LF.view(A, 1), f1 = v1.fxq.find(x => x.kind === 'collect' && x.pid === 0);
    ok(f1 && f1.ore == null && f1.cargo == null && f1.from == null && v1.stations[lifted.sid].cargo == null && v1.stations[lifted.sid].last === undefined, "rivals see the lift happen but not the ore, the cargo or the station's last lift");
    ok(!v1.log.some(l => l.text.includes(`lifts ${n} ore`)), "rivals' logs don't carry the lift");
    // sell: the laden station is moved next to the Core and jumps in on its next turn
    let B = JSON.parse(JSON.stringify(A)); const sb = B.stations[lifted.sid], cg = sb.cargo; sb.sys = B.map.coreTo[0]; sb.fuel = 6;
    B = LF.apply(B, 0, { t: 'end' }); let g2 = 0; while (B.phase === 'play' && g2++ < 2000 && !(LF.actor(B) === 0 && B.turn.sid === lifted.sid && B.turn.step === 'jump')) { const a = LF.actor(B); B = LF.apply(B, a, a === 0 ? (B.turn.step === 'jump' ? Bots.botAction(B, 0) : { t: 'end' }) : Bots.botAction(B, a)); }
    if (B.phase === 'play' && B.stations[lifted.sid].alive) {
      const c0 = B.players[0].credits, cargo = B.stations[lifted.sid].cargo; B = LF.apply(B, 0, { t: 'jump', to: 0 });
      const sf = B.fxq.filter(x => x.kind === 'sell').pop();
      ok(cargo > 0 && sf && sf.ore === cargo && sf.where === 'Meridian Yards' && sf.credits === c0 + cargo && B.players[0].credits === c0 + cargo && B.stations[lifted.sid].cargo === 0, `jumping into the Core sells the cargo: +${cargo} ₵ at Meridian Yards`);
      ok(B.log.some(l => l.priv === 0 && l.text.includes(`sells ${cargo} ore at Meridian Yards: +${cargo} ₵`)), 'the log says the sale');
      ok(B.stations[lifted.sid].last.sell.n === cargo && B.stations[lifted.sid].last.sell.at === 'Meridian Yards', 'the station remembers its last sale');
      void cg;
    } else ok(true, 'sale skipped (the station was lost)');
  }
}
// the traps: miners on a world with bugs don't dig; alone with bugs they are wiped (and the stockpile is no longer yours)
{ let st = G(3, 77); const sys = 1, s = at(st, sys), pl = ground(st, sys)[0]; Object.assign(st.pl[pl], { bugs: 0, hive: 0, holder: 0, min: 2, trp: 1, ore: 4, base: null }); st.players[0].known.push(pl);
  st.pl[pl].bugs = 3; let w = Help.worldStatus(V(st), 0, pl); ok(w.level === 'warn' && w.text === '⛏ not digging: 3 bugs' && w.rate === 0, `bugs and troopers: "${w.text}"`);
  st.pl[pl].trp = 0; w = Help.worldStatus(V(st), 0, pl); ok(w.level === 'danger' && w.text === '⚠ miners in danger: bugs and no troopers', `bugs and no troopers: "${w.text}"`);
  st.pl[pl].bugs = 0; w = Help.worldStatus(V(st), 0, pl); ok(w.level === 'warn' && /no troopers/.test(w.text) && w.rate > 0, `digging with no troopers: "${w.text}"`);
  st.pl[pl].trp = 1; st.pl[pl].ore = LF.STOCK_CAP; w = Help.worldStatus(V(st), 0, pl); ok(/stockpile full/.test(w.text), `a full stockpile: "${w.text}"`);
  st.pl[pl].min = 0; st.pl[pl].ore = 6; w = Help.worldStatus(V(st), 0, pl); ok(w.kind === 'ore' && w.text === '◆ stockpile 6 waiting', `no miners but ore waiting: "${w.text}"`);
  void s; }

// ---- the base checklist ----
{ let st = G(3, 77); const sys = 1, s = at(st, sys), pl = ground(st, sys)[0], p = st.map.planets[pl]; p.site = true; st.players[0].known.push(pl);
  Object.assign(st.pl[pl], { bugs: 3, hive: 0, holder: 0, min: 1, trp: 2, ore: 9, base: null }); st.players[0].credits = 4; s.cargo = 0;
  let c = Help.baseChecklist(V(st), 0, pl, V(st).stations[s.id]);
  const T = texts(c); ok(T.includes('✗ 3 bugs left') && T.includes('✓ you hold it') && T.includes('✗ 1 of 2 miners') && T.includes('✓ 9 of 8 ore (stockpile)') && T.includes('✗ 4 of 6 ₵') && T.includes('✓ a base site'), `the checklist: ${T.join(' | ')}`);
  ok(!c.ok && c.first === '✗ 3 bugs left' && c.missing.join() === 'bugs,miners,credits', 'it lists what is missing, in order');
  st.pl[pl].bugs = 0; st.pl[pl].min = 2; st.pl[pl].ore = 3; s.cargo = 5; st.players[0].credits = 6;
  c = Help.baseChecklist(V(st), 0, pl, V(st).stations[s.id]); ok(c.ok && texts(c).includes('✓ 8 of 8 ore (stockpile 3 + cargo 5)') && !LF.check(st, 0, { t: 'base', planet: pl }), 'stockpile plus cargo: ready, and LF.check agrees');
  st.pl[pl].holder = null; st.pl[pl].min = 0; st.pl[pl].trp = 0; c = Help.baseChecklist(V(st), 0, pl, V(st).stations[s.id]); ok(texts(c).includes('✗ nobody holds it: land ships') && texts(c).includes('✗ 0 of 2 miners'), 'nobody holds it');
  st.pl[pl].holder = 1; st.pl[pl].trp = 1; c = Help.baseChecklist(V(st), 0, pl, V(st).stations[s.id]); ok(texts(c).includes(`✗ held by ${st.players[1].short}`), 'held by a rival');
  p.site = false; st.pl[pl].holder = 0; c = Help.baseChecklist(V(st), 0, pl, V(st).stations[s.id]); ok(texts(c)[0] === '✗ no base site on this world', 'no site');
  p.site = true; c = Help.baseChecklist(V(st), 0, pl, null); ok(texts(c).includes('✗ one of your stations must be here, on your turn'), 'no station of yours here');
  const v2 = LF.view(st, 1), unk = v2.map.planets.find(q => LF.isGround(q) && v2.pl[q.id].bugs == null); if (unk) ok(texts(Help.baseChecklist(v2, 1, unk.id, null)).includes('✗ not scouted: bugs unknown') || !unk.site, 'unscouted: bugs unknown');
}
// the checklist agrees with the rules everywhere bots go
{ let agree = 0, dis = 0; const bad = [];
  for (const seed of [3, 9, 27]) { let st = G(4, seed, 'short'), k = 0;
    while (st.phase === 'play' && k++ < 1500) { const a = LF.actor(st);
      if (st.turn.step === 'act' && st.turn.sid != null) { const v = LF.view(st, a), s = v.stations[st.turn.sid];
        for (const id of ground(st, s.sys)) { const c = Help.baseChecklist(v, a, id, s), e = LF.check(st, a, { t: 'base', planet: id }); if (c.ok === !e) agree++; else { dis++; if (bad.length < 3) bad.push(`${e} vs ${texts(c).join(',')}`); } } }
      st = LF.apply(st, a, Bots.botAction(st, a)); } }
  ok(dis === 0 && agree > 200, `the base checklist agrees with LF.check (${agree} checks${dis ? `; ${dis} disagree: ${bad.join(' / ')}` : ''})`); }

// ---- the shipyard ----
{ let st = G(3, 77); const s = at(st, 0); let y = Help.shipyard(V(st), 0, V(st).stations[s.id]);
  ok(y.open && y.where === 'Meridian Yards' && y.ships.length === 8 && y.ships.every(x => !x.err) && y.caps.trp[1] === 10 && y.caps.min[1] === 10 && y.caps.trp[0] === 8 && y.caps.min[0] === 8, 'the Core: open, 8 ships, Troopers 8/10, Miners 8/10');
  ok(y.ships.find(x => x.k === 'min').blurb.length > 10 && y.ships.find(x => x.k === 'des').cost === 7, 'each ship has its price and what it does');
  const port = st.map.systems.find(S => S.port && !S.core); s.sys = port.id; y = Help.shipyard(V(st), 0, V(st).stations[s.id]);
  ok(!y.open && y.port && y.why === 'Ships are sold at the Core or your bases' && y.ships.every(x => x.err === y.why) && y.near && y.near.d >= 1, `a trade port: closed, "${y.why}", nearest yard ${y.near && y.near.name}`);
  ok(LF.check(st, 0, { t: 'buy', ship: 'gun', n: 1 }) != null, 'and the rules agree');
  const sys = 1, pl = ground(st, sys)[0]; s.sys = sys; st.players[0].known.push(pl); Object.assign(st.pl[pl], { bugs: 0, hive: 0, holder: 0, min: 2, trp: 1, base: { owner: 0, def: { gun: 0, shd: 0, sil: 0, mine: 0, plat: 0 } } });
  y = Help.shipyard(V(st), 0, V(st).stations[s.id]); ok(y.open && y.where === `your base on ${st.map.planets[pl].name}`, `your base: "${y.where}"`);
  ok(Help.yardSystems(V(st), 0).includes(sys) && Help.yardSystems(V(st), 0).includes(0), 'the map marks your base system and the Core as yards');
  st.pl[pl].bugs = 2; y = Help.shipyard(V(st), 0, V(st).stations[s.id]); ok(!y.open && !!LF.check(st, 0, { t: 'buy', ship: 'gun', n: 1 }), 'a suppressed base sells nothing');
  st.pl[pl].bugs = 0; st.pl[pl].base.owner = 1; st.pl[pl].holder = 1; y = Help.shipyard(V(st), 0, V(st).stations[s.id]); ok(!y.open, "a rival's base sells you nothing");
  st.pl[pl].base.owner = 0; st.pl[pl].holder = 0; st.players[0].credits = 3; y = Help.shipyard(V(st), 0, V(st).stations[s.id]);
  ok(y.ships.find(x => x.k === 'gun').err === 'Needs 4 ₵ (you have 3)' && !y.ships.find(x => x.k === 'sct').err, 'not enough credits: says so, cheaper ships still sell');
  st.players[0].credits = 50; s.ships.min += 10 - LF.crew(st, 0, 'min'); y = Help.shipyard(V(st), 0, V(st).stations[s.id]); ok(/^You have 10 of 10 already: pick some up/.test(y.ships.find(x => x.k === 'min').err), 'at the miners cap: says so');
  // the shipyard agrees with LF.check over real games
  let agree = 0, dis = 0; for (const seed of [5, 15]) { let g = G(3, seed, 'short'), k = 0; while (g.phase === 'play' && k++ < 1200) { const a = LF.actor(g); if (g.turn.step === 'act' && g.turn.sid != null) { const v = LF.view(g, a), yy = Help.shipyard(v, a, v.stations[g.turn.sid]); for (const x of yy.ships) { const e = LF.check(g, a, { t: 'buy', ship: x.k, n: 1 }); if (!x.err === !e) agree++; else dis++; } } g = LF.apply(g, a, Bots.botAction(g, a)); } }
  ok(dis === 0 && agree > 100, `the shipyard agrees with LF.check (${agree} checks, ${dis} disagree)`);
}

// ---- the advice line ----
{ const adv = st => Help.advice(V(st), 0);
  let st = G(3, 77); ok(adv(st)[0].k === 'jump' && /must jump/.test(adv(st)[0].text), `jump step: "${adv(st)[0].text}"`);
  const sys = 1, s = at(st, sys), ids = ground(st, sys), A = ids[0], p = st.map.planets[A];
  for (const id of ids) Object.assign(st.pl[id], { bugs: 9, hive: 0, holder: null, min: 0, trp: 0, pik: 0, sct: 0, ore: 0, base: null });
  Object.assign(st.pl[A], { bugs: 0 }); p.site = true; p.rich = 3; st.players[0].known.push(...ids); s.ships.min = 2; s.ships.trp = 2; s.fuel = 6; s.cargo = 0;
  let a = adv(st)[0]; ok(a.k === 'land' && a.text === `${p.name} is clear: land 2 miners and a trooper company to guard them` && a.pl === A, `a clear site: "${a.text}"`);
  Object.assign(st.pl[A], { holder: 0, min: 2, trp: 1, ore: 8 }); st.players[0].credits = 9;
  a = adv(st)[0]; ok(a.k === 'base' && a.text === `${p.name} has 8 ore and 2 miners: build a base (6 ₵)`, `base ready: "${a.text}"`);
  st.players[0].credits = 4; a = adv(st).find(x => x.k === 'credits'); ok(!!a && a.text === `${p.name} is ready for a base but you need 6 ₵ (you have 4)`, 'short of credits: says how short');
  st.players[0].credits = 9; st.pl[A].min = 1; st.pl[A].ore = 8; a = adv(st)[0]; ok(a.k === 'miners' && a.text === `${p.name} needs 1 more miner for a base: land 1`, `one miner short: "${a.text}"`);
  st.pl[A].min = 2; st.pl[A].trp = 0; a = adv(st)[0]; ok(a.k === 'guard' && a.text === `Your miners on ${p.name} are unguarded: land troopers`, `unguarded miners: "${a.text}"`);
  st.pl[A].trp = 1; st.pl[A].ore = 0; s.fuel = 1; a = adv(st)[0]; ok(a.k === 'fuel' && a.text === 'Low fuel: refuel at a base, port or the Core', `low fuel, none here: "${a.text}"`);
  const B = ids[1]; if (B != null) { s.fuel = 6; Object.assign(st.pl[A], { holder: null, min: 0, trp: 0 }); st.pl[A].bugs = 9; st.pl[B].bugs = 3; s.ships.min = 0; a = adv(st).find(x => x.k === 'clear' && x.pl === B); ok(!!a && a.text === `${st.map.planets[B].name} has 3 bugs: land 1+ trooper company to clear it`, `bugs to clear: "${a && a.text}"`); }
  s.sys = 0; s.fuel = 2; st.players[0].credits = 20; s.ships.min = 0; a = adv(st); ok(a.some(x => x.k === 'fuel' && x.text === 'Low fuel (2): refuel here (4 ₵)') && a.some(x => x.k === 'buy' && /Shipyard here: buy miners/.test(x.text)), `at the Core with low fuel: ${a.slice(0, 2).map(x => x.text).join(' / ')}`);
  s.cargo = 5; s.sys = sys; s.fuel = 6; a = adv(st).find(x => x.k === 'sell'); ok(!!a && /^Cargo 5 ore: it sells at your base, a trade port or the Core \(/.test(a.text), `cargo to sell: "${a && a.text}"`);
  // jump step: ore waiting next door
  let g = G(3, 77); const sg = g.stations[g.turn.sid], nb = LF.reach(g, sg.sys).find(o => o.d === 1 && o.to !== 0).to, w = ground(g, nb)[0]; Object.assign(g.pl[w], { holder: 0, min: 2, trp: 1, bugs: 0, hive: 0, ore: 6 }); g.players[0].known.push(w);
  a = Help.advice(V(g), 0)[0]; ok(a.k === 'collect' && a.text === `Jump to ${g.map.systems[nb].name}: 6 ore waiting on your worlds` && a.sys === nb, `jump step with ore next door: "${a.text}"`);
  // only public information: changing what the seat can't see changes nothing
  let same = 0, diff = 0; for (const seed of [8, 18]) { let h = G(3, seed, 'short'), k = 0; while (h.phase === 'play' && k++ < 800) { const ac = LF.actor(h); if (ac === 0) { const h2 = JSON.parse(JSON.stringify(h)); const kn = new Set(h2.players[0].known); for (const q of h2.pl) if (!kn.has(q.id)) { q.bugs = (q.bugs + 5) % 11; q.hive = 0; } h2.deck.reverse(); for (const x of h2.stations) if (x.pid !== 0) x.cargo += 3; const t1 = JSON.stringify(Help.advice(LF.view(h, 0), 0)), t2 = JSON.stringify(Help.advice(LF.view(h2, 0), 0)); if (t1 === t2) same++; else diff++; } h = LF.apply(h, ac, Bots.botAction(h, ac)); } }
  ok(diff === 0 && same > 50, `advice reads only the seat's view (${same} states, ${diff} changed by hidden information)`);
  // every advice line is short enough for the dock
  let longest = ''; for (const seed of [2, 12]) { let h = G(4, seed), k = 0; while (h.phase === 'play' && k++ < 1500) { const ac = LF.actor(h); for (const x of Help.advice(LF.view(h, ac), ac)) if (x.text.length > longest.length) longest = x.text; h = LF.apply(h, ac, Bots.botAction(h, ac)); } }
  ok(longest.length <= 110, `advice lines stay short (longest ${longest.length}: "${longest}")`);
}

// ---- while you were away ----
{ const st = G(3, 77), v = V(st), pl = ground(st, 1)[0], nm = st.map.planets[pl].name;
  const fxs = [{ kind: 'round', mined: [{ pl, ore: 4, pid: 0 }, { pl, ore: 9, pid: 1 }], tax: { 0: 2 } }, { kind: 'refuel', pid: 1, to: 0, cost: 5 }, { kind: 'wiped', pid: 0, pl, min: 2, trp: 0 }, { kind: 'card', card: {} }];
  const L = Help.away(fxs, v, 0);
  ok(L[0] === `🪲 Bugs wiped out 2 miners on ${nm}` && L.includes(`⛏ Your miners dug 4 ore (${nm} +4): your next station into each system lifts it`) && L.includes('🏠 Your bases paid 2 ₵') && L.includes(`⛽ Rivals paid you 5 ₵ to refuel (${st.players[1].short} 5)`), `the summary: ${L.join(' / ')}`);
  ok(Help.away([{ kind: 'card', card: {} }, { kind: 'round', mined: [], tax: {} }], v, 0).length === 0, 'a quiet round says nothing'); }

// ---- the tour ----
ok(Help.TOUR.length === 8 && Help.TOUR.every(t => t.id && t.title && t.text.length > 60 && t.text.length < 420), 'the tour has 8 steps, each with a title and a short text');
ok(['relay', 'jump', 'troops', 'miners', 'ore', 'base', 'buy', 'swarm'].join() === Help.TOUR.map(t => t.id).join(), 'the steps: relay, jump, troopers, miners, ore, base, buy, the Swarm and winning');

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
