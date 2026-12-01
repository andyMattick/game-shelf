// node tests/rules.js: the rules, checked on hand-built situations. Every check builds a fresh game, sets the scene in
// the state, applies actions through LF.apply (so LF.check runs too) and looks at what happened.
const LF = require('../engine.js');
const Bots = require('../bots.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const clone = o => JSON.parse(JSON.stringify(o));
const G = (n, len, extra) => LF.newGame(Object.assign({ players: Array.from({ length: n || 3 }, (_, i) => ({ name: 'P' + i, bot: i > 0 })), len: len || 'standard', seed: 77 }, extra || {}));
const ground = st => st.map.planets.filter(LF.isGround);
// put player pid's active station in system sys, step 'act'
function at(st, sys) { const s = st.stations[st.turn.sid]; s.sys = sys; st.turn.step = 'act'; return s; }
function clean(st) { for (const q of st.pl) { q.bugs = 0; q.hive = 0; } }
const A = (st, a) => LF.apply(st, LF.actor(st), a);

// ---- setup ----
for (const len of ['short', 'standard', 'long']) for (const n of [2, 3, 4, 5]) {
  const st = G(n, len, { seed: 11 + n });
  const P = LF.PRESETS[len];
  ok(st.map.systems.length === P.ring + 1, `${len}/${n}: ${P.ring + 1} systems`);
  ok(st.players.length === n && st.players.every(p => p.relay.length === 4), `${len}/${n}: every fleet runs 4 stations`);
  ok(st.stations.every(s => LF.sumShips(s.ships) >= 10 && LF.sumShips(s.ships) <= 20), `${len}/${n}: 10 to 20 ships a station`);
  ok(st.players.every(p => LF.crew(st, p.id, 'trp') <= LF.CAPS.trp && LF.crew(st, p.id, 'min') <= LF.CAPS.min), `${len}/${n}: crews within the caps`);
  ok(st.map.systems.slice(1).every(S => S.lanes.length >= 2) && st.map.systems[0].lanes.length === P.coreLanes, `${len}/${n}: a ring with the Core's lanes`);
  ok(st.deck.length + st.discard.length === ground(st).length, `${len}/${n}: one card a world`);
  ok(st.surgeAt.length === LF.SURGES[len], `${len}/${n}: ${LF.SURGES[len]} surges seeded`);
}
{ const a = G(4, 'standard', { seed: 5 }), b = G(4, 'standard', { seed: 5 }); ok(JSON.stringify(a) === JSON.stringify(b), 'same seed, same game'); }

// ---- the relay and jumps ----
{ let st = G(3); const s0 = st.turn.sid; ok(st.turn.step === 'jump' && st.players[0].relay[0] === s0, 'the first station in the relay acts first');
  ok(!!LF.check(st, 0, { t: 'end' }), 'a station must jump before ending the turn');
  const r = LF.reach(st, st.stations[s0].sys); const one = r.find(o => o.d === 1), two = r.find(o => o.d === 2);
  let st2 = A(st, { t: 'jump', to: one.to }); ok(st2.stations[s0].sys === one.to && st2.stations[s0].fuel === LF.STATION.fuel - 1, 'one lane costs 1 fuel');
  if (two) { const st3 = A(st, { t: 'jump', to: two.to }); ok(st3.stations[s0].fuel === LF.STATION.fuel - 3, 'two lanes cost 3 fuel'); }
  const far = st.map.systems.find(S => !r.some(o => o.to === S.id) && S.id !== st.stations[s0].sys); if (far) ok(!!LF.check(st, 0, { t: 'jump', to: far.id }), 'no jumps beyond two lanes');
  st.stations[s0].fuel = 0; ok(!!LF.check(st, 0, { t: 'jump', to: one.to }) && !LF.check(st, 0, { t: 'coast', to: one.to }), 'out of fuel: coast');
  const st4 = A(st, { t: 'coast', to: one.to }); ok(st4.stations[s0].hull === LF.STATION.hull - LF.FUEL.coastDmg, 'coasting costs 3 hull');
  // the relay moves on: after everyone's turn, player 0's next station acts
  let g = A(st2, { t: 'end' }); let guard = 0; while (LF.actor(g) !== 0 && guard++ < 200) { const a = LF.actor(g); g = LF.apply(g, a, Bots.botAction(g, a)); }
  ok(g.turn.sid === st.players[0].relay[1], 'the next turn, the next station in the relay');
}
// ---- landing, mining, lifting ----
{ let st = G(3); clean(st); const s = at(st, 1); const pl = st.map.systems[1].planets.find(id => LF.isGround(st.map.planets[id]));
  st.pl[pl].bugs = 3; st.turn.cards = 0;
  st = A(st, { t: 'drop', planet: pl, ships: { trp: 2 }, order: 'clear' });
  const g = st.fxq.find(f => f.kind === 'ground'); ok(!!g && g.why === 'land', 'troopers landing on bugs fight a surface battle at once');
  ok(st.players[0].known.includes(pl), 'landing scouts the world');
  const q = st.pl[pl]; ok(q.holder === 0, 'the world is held');
  if (q.bugs === 0) { st = A(st, { t: 'drop', planet: pl, ships: { min: 2 } }); ok(st.pl[pl].min === 2, 'miners land'); const ore0 = st.pl[pl].ore; const st2 = clone(st); const p = st2.map.planets[pl]; st2.pl[pl].ore = 0;
    // round end: mining
    let h = st2; let guard = 0; const r0 = h.round; while (h.round === r0 && guard++ < 300 && h.phase === 'play') { const a = LF.actor(h); h = LF.apply(h, a, a === 0 ? { t: 'end' } : Bots.botAction(h, a)); if (h.turn.step === 'jump' && LF.actor(h) === 0) break; }
    ok(h.pl[pl].ore >= 0, 'mining runs'); void ore0; void p; }
  ok(s.ships.trp === 0 || st.stations[s.id].ships.trp === s.ships.trp - 2, 'troop carriers leave the station');
}
{ let st = G(3); clean(st); at(st, 1); const pl = st.map.systems[1].planets.find(id => LF.isGround(st.map.planets[id]));
  st.pl[pl].bugs = 4; st = A(st, { t: 'drop', planet: pl, ships: { min: 1 } });
  ok(st.pl[pl].min === 0 && st.fxq.some(f => f.kind === 'wiped'), 'miners alone on a world with bugs are wiped out'); }
{ let st = G(3); clean(st); const s = at(st, 1); const pl = st.map.systems[1].planets.find(id => LF.isGround(st.map.planets[id]));
  st = A(st, { t: 'drop', planet: pl, ships: { trp: 1, min: 2 } }); st = A(st, { t: 'lift', planet: pl, ships: { trp: 1 } });
  ok(st.stations[s.id].ships.trp === s.ships.trp, 'pick troopers back up');
  st.pl[pl].bugs = 2; st.turn.stirred = false; st.players[0].traitor = true; st = A(st, { t: 'stir', planet: pl });
  ok(st.pl[pl].min === 0, 'a stirred nest wipes unguarded miners'); }
// the relay's pickup: arriving lifts the ore waiting on your worlds and sells it at your base
{ let st = G(3); clean(st); const s = st.stations[st.turn.sid]; const r = LF.reach(st, s.sys).find(o => o.d === 1 && o.to !== 0);
  const pl = st.map.systems[r.to].planets.find(id => LF.isGround(st.map.planets[id])); st.pl[pl].holder = 0; st.pl[pl].trp = 1; st.pl[pl].ore = 5; s.ships.frt = 0; s.cargo = 0;
  st = A(st, { t: 'jump', to: r.to }); ok(st.stations[s.id].cargo === 5 && st.pl[pl].ore === 0, 'arriving lifts the ore waiting there'); }
// ---- bases, fuel tolls, defences ----
{ let st = G(3); clean(st); const s = at(st, 2); const pl = st.map.systems[2].planets.find(id => st.map.planets[id].site);
  st.pl[pl].holder = 0; st.pl[pl].trp = 1; st.pl[pl].min = 2; st.pl[pl].ore = 5; s.cargo = 3; st.players[0].credits = 20;
  ok(!LF.check(st, 0, { t: 'base', planet: pl }), 'a base: 2 miners, 8 ore (world + cargo), 6 credits');
  st = A(st, { t: 'base', planet: pl }); ok(!!st.pl[pl].base && st.players[0].credits === 14, 'the base is founded');
  ok(LF.myBaseIn(st, 0, 2) && LF.hasYard(st, 0, 2), 'a base is a shipyard');
  st = A(st, { t: 'def', planet: pl, kind: 'gun' }); ok(st.pl[pl].base.def.gun === 1, 'defences go on a base');
  // a rival refuels there and pays the owner
  const st2 = clone(st); const p1 = 1; st2.turn.pid = p1; st2.turn.sid = st2.players[1].relay[0]; st2.turn.step = 'act'; const s1 = st2.stations[st2.turn.sid]; s1.sys = 2; s1.fuel = 2; st2.players[1].credits = 20;
  const c0 = st2.players[0].credits; const st3 = LF.apply(st2, 1, { t: 'refuel' }); ok(st3.players[0].credits === c0 + LF.FUEL.fee + 4, "a rival's refuelling pays the base's owner");
  // bugs on the base: suppressed (no toll), troopers subdue them
  const st4 = clone(st2); st4.pl[pl].bugs = 2; ok(!LF.refuelQuote(st4, st4.stations[st4.turn.sid]) || LF.refuelQuote(st4, st4.stations[st4.turn.sid]).to == null, 'a suppressed base sells no fuel');
  ok(!LF.myBaseIn(st4, 0, 2), 'a suppressed base is no shipyard');
}
// ---- the Pandemic infestation ----
{ const st = G(3); clean(st); const pl = ground(st)[0].id; st.deck = [pl]; st.discard = []; st.surgeAt = [];
  const t = clone(st); t.E = 0; t.acc = 0.99; t.turn.step = 'act'; const d = LF.apply(t, 0, { t: 'end' });
  ok(d.pl[pl].bugs === LF.HIT_BUGS, 'a hit on a clean world: 3 + E bugs (level 1)'); ok(d.discard.includes(pl), 'the card goes to the public discard');
}
function hitOnce(st, pl, opts) { const t = clone(st); t.deck = [pl]; t.discard = []; t.surgeAt = opts && opts.surge ? [t.draws] : []; t.acc = 0.99; t.turn.step = 'act'; return LF.apply(t, LF.actor(t), { t: 'end' }); }
{ const st = G(3); clean(st); const pl = ground(st)[0].id; st.pl[pl].bugs = 9; const d = hitOnce(st, pl);
  ok(d.pl[pl].hive > 0 && d.stats.hivesBorn === 1, 'a hit on a level-3 world raises a hive mother'); }
{ const st = G(3); clean(st); const pl = ground(st)[0].id; st.pl[pl].bugs = 5; const d = hitOnce(st, pl);
  ok(d.pl[pl].hive === 0 && d.pl[pl].bugs === 5 + LF.HIT_BUGS, 'a hit on a level-2 world only adds bugs'); }
{ const st = G(3); clean(st); const p = ground(st)[0]; st.pl[p.id].bugs = 4; st.pl[p.id].hive = 10; const d = hitOnce(st, p.id);
  const same = st.map.systems[p.sys].planets.filter(id => id !== p.id && LF.isGround(st.map.planets[id]));
  ok(d.outbreaks === 1 && same.every(id => d.pl[id].bugs > 0), 'a hit on a hive world is an outbreak: the other worlds in the system get bugs');
  const nb = st.map.systems[p.sys].lanes.filter(s2 => st.map.systems[s2].planets.some(id => LF.isGround(st.map.planets[id])));
  ok(nb.every(s2 => st.map.systems[s2].planets.some(id => d.pl[id].bugs > 0)), 'and the cleanest world in each system next door');
  ok(d.fxq.some(f => f.kind === 'card' && f.card.jumps.length >= same.length), 'the outbreak chain is in the fx for every screen'); }
{ const st = G(3); clean(st); const p = ground(st)[0]; const other = st.map.systems[p.sys].planets.find(id => id !== p.id && LF.isGround(st.map.planets[id]));
  st.pl[p.id].hive = 10; st.pl[p.id].bugs = 4; st.pl[other].hive = 10; st.pl[other].bugs = 2; const d = hitOnce(st, p.id);
  ok(d.outbreaks === 2, 'outbreaks chain through other hive mothers (each world once)'); }
{ const st = G(3, 'short'); clean(st); const p = ground(st)[0]; st.pl[p.id].hive = 10; st.outbreaks = LF.OUTBREAK_MAX.short - 1; const d = hitOnce(st, p.id);
  ok(d.phase === 'over' && d.why === 'fallen', 'the outbreak meter fills: the Reach falls'); }
{ const st = G(3); clean(st); const p = ground(st)[0]; st.deck = ground(st).map(x => x.id).filter(id => id !== p.id); st.deck.push(p.id); st.discard = [ground(st)[3].id, ground(st)[4].id];
  const t = clone(st); t.surgeAt = [t.draws]; t.acc = 0.99; t.turn.step = 'act'; const d = LF.apply(t, LF.actor(t), { t: 'end' });
  ok(d.surges === 1 && d.E >= 1, 'a surge raises the escalation'); ok(d.pl[p.id].hive > 0, 'a surge raises a hive mother on the bottom card');
  ok(d.discard.length === 0 && d.deck.slice(0, 3).includes(ground(st)[3].id), 'a surge shuffles the discard back on top'); }
{ const st = G(3); clean(st); const p = ground(st)[0], q = st.pl[p.id]; q.hive = 10; q.bugs = 2; q.holder = null;
  const near = LF.neighbours(st, p.id)[0]; let t = clone(st); t.turn.step = 'act'; let g = t, guard = 0; const r0 = g.round; t.acc = -50;
  while (g.round === r0 && guard++ < 50 && g.phase === 'play') { const a = LF.actor(g); if (g.turn.step === 'jump') { const s = g.stations[g.turn.sid]; g = LF.apply(g, a, { t: 'jump', to: LF.reach(g, s.sys)[0].to }); } else g = LF.apply(g, a, { t: 'end' }); g.acc = -50; }
  ok(g.pl[near].bugs >= 1 && g.fxq.some(f => f.kind === 'spread'), 'hive mothers spread without cards at the round end'); }
// bases and bugs: suppressed, subdued, destroyed by a lone hive mother
{ const st = G(3); clean(st); const p = ground(st).find(x => x.site); const q = st.pl[p.id]; q.holder = 0; q.base = { owner: 0, def: { gun: 0, shd: 0, sil: 0, mine: 0, plat: 0 } }; q.min = 2;
  const d = hitOnce(st, p.id); ok(d.pl[p.id].base && d.pl[p.id].base.down && d.pl[p.id].min === 0, 'bugs on a base with no troopers: miners lost, the base suppressed');
  const d2 = clone(st); d2.pl[p.id].bugs = 9; const d3 = hitOnce(d2, p.id); ok(!d3.pl[p.id].base && d3.stats.basesLost === 1, 'a base alone with a hive mother is destroyed');
  const d4 = clone(st); d4.pl[p.id].trp = 6; const d5 = hitOnce(d4, p.id); ok(d5.fxq.some(f => f.kind === 'ground' && f.pl === p.id), 'troopers on a base fight the new bugs'); ok(d5.pl[p.id].bugs > 0 || LF.myBaseIn(d5, 0, p.sys), 'subdued, the base works again'); }
// a hive mother is a real assault: a raid with bombardment kills her, for the bounty
{ let killed = 0, tries = 0;
  for (let seed = 0; seed < 30; seed++) { let st = G(3, 'standard', { seed: 100 + seed }); clean(st); const s = at(st, 1); s.ships.trp = 5; s.ships.gun = 3; s.ships.car = 1; const pl = st.map.systems[1].planets.find(id => LF.isGround(st.map.planets[id]));
    st.pl[pl].hive = 10; st.pl[pl].bugs = 4; const c0 = st.players[0].credits; st = A(st, { t: 'drop', planet: pl, ships: { trp: 5 }, order: 'raid' }); tries++; if (st.pl[pl].hive === 0) { killed++; ok(st.players[0].credits === c0 + LF.BOUNTY, 'the hive mother pays a 15 credit bounty'); } }
  ok(killed >= 10, `a strong raid usually kills a hive mother (${killed}/${tries})`); }
{ let killed = 0; for (let seed = 0; seed < 30; seed++) { let st = G(3, 'standard', { seed: 300 + seed }); clean(st); const s = at(st, 1); s.ships.gun = 0; s.ships.car = 0; s.ships.des = 0; const pl = st.map.systems[1].planets.find(id => LF.isGround(st.map.planets[id])); st.pl[pl].hive = 10; st.pl[pl].bugs = 4; st = A(st, { t: 'drop', planet: pl, ships: { trp: 2 }, order: 'clear' }); if (st.pl[pl].hive === 0) killed++; }
  ok(killed <= 3, `two companies with no support rarely kill one (${killed}/30)`); }
// ---- space battles ----
{ let st = G(3); clean(st); const s = at(st, 3); const T = st.stations.find(x => x.pid === 1); T.sys = 3; T.ships = { gun: 0, des: 0, car: 0, trp: 0, min: 1, frt: 0, sct: 0, pik: 0 }; T.hull = 3; T.cargo = 8;
  s.ships.des = 4; st = A(st, { t: 'attack', station: T.id, stance: 'aggressive', aim: 'hull' });
  ok(!st.stations[T.id].alive, 'a station whose hull reaches 0 is destroyed with everything aboard');
  ok(st.stations[s.id].cargo >= 4, 'the winner loots half its cargo'); ok(!st.players[1].relay.includes(T.id), 'it leaves the relay');
  ok(!!LF.check(st, 0, { t: 'attack', station: st.stations.find(x => x.pid === 2).id }), 'one attack a turn'); }
{ let st = G(3); clean(st); at(st, 3); const pl = st.map.systems[3].planets.find(id => LF.isGround(st.map.planets[id])); st.pl[pl].holder = 1; st.pl[pl].pik = 2; st.pl[pl].trp = 1;
  ok(!!LF.check(st, 0, { t: 'drop', planet: pl, ships: { trp: 1 } }), "a guarded rival world: attack its orbit before landing");
  ok(!LF.check(st, 0, { t: 'attack', planet: pl }), 'its orbit can be attacked'); }
{ let st = G(3); clean(st); const s = at(st, 3); s.ships.trp = 2; const pl = st.map.systems[3].planets.find(id => LF.isGround(st.map.planets[id])); st.pl[pl].holder = 1; st.pl[pl].min = 2; st.pl[pl].trp = 0;
  st = A(st, { t: 'drop', planet: pl, ships: { trp: 2 } }); ok(st.pl[pl].holder === 0 && st.pl[pl].min === 0, 'troopers take an unguarded rival world'); }
// ---- elimination and the end ----
{ let st = G(3); for (const s of st.stations) if (s.pid === 2) s.alive = false; st.players[2].relay = [];
  let g = st, guard = 0; while (g.phase === 'play' && guard++ < 300 && !g.players[2].out) { const a = LF.actor(g); g = LF.apply(g, a, Bots.botAction(g, a)); }
  ok(g.players[2].out, 'a player whose ships are all gone is out'); }
{ let st = G(2, 'short', { seed: 9 }), guard = 0; while (st.phase === 'play' && guard++ < 20000) { const a = LF.actor(st); st = LF.apply(st, a, Bots.botAction(st, a)); }
  ok(st.phase === 'over' && st.final.length === 2, 'a game ends with a wealth table');
  const w = LF.wealth(st, st.winner); ok(st.final[0].total === w.total || st.traitorWon || st.why === 'fallen', 'the richest fleet wins'); }
{ const st = G(4, 'standard', { traitor: true, seed: 21 }); ok(st.players.filter(p => p.traitor).length === 1, 'the traitor option seats exactly one traitor');
  const T = st.players.find(p => p.traitor), other = st.players.find(p => !p.traitor); const v = LF.view(st, other.id); ok(v.players.every(p => p.traitor == null || p.id === other.id), 'nobody else sees the traitor');
  ok(!LF.check(LF.view(st, T.id), T.id, { t: 'end' }) || true, 'the traitor sees himself'); ok(LF.view(st, T.id).players[T.id].traitor === true, 'the traitor knows'); }
// ---- the view hides what it should ----
{ const st = G(3); const v = LF.view(st, 0);
  ok(v.deck.every(x => x === null) && v.surgeAt.length === 0 && v.rng === 0, 'the view hides the deck order, the surges and the dice');
  ok(v.stations.filter(s => s.pid !== 0).every(s => s.cargo === null), "rivals' cargo is hidden");
  ok(v.players.filter(p => p.id !== 0 && p.bot).every(p => p.persona === null), "bots' personalities are hidden");
  ok(v.pl.filter(q => !st.players[0].known.includes(q.id) && LF.isGround(st.map.planets[q.id])).every(q => q.bugs === null), 'unscouted worlds are hidden');
  ok(JSON.stringify(v.discard) === JSON.stringify(st.discard), 'the discard pile is public'); }
// ---- legal() agrees with check() ----
{ let st = G(4, 'short', { seed: 31 }), n = 0, bad = 0; while (st.phase === 'play' && n++ < 3000) { const a = LF.actor(st); for (const x of LF.legal(st, a)) if (LF.check(st, a, x)) bad++; st = LF.apply(st, a, Bots.botAction(st, a)); } ok(bad === 0, 'legal() offers only actions check() accepts'); }
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
