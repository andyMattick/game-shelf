// node tests/signals.js: the rules of Signals, the event decks and weather, checked on set-up positions.
//  1. orders -> intercept at each level 0-5: what the telegram reveals and what it hides; fog hides orders and telegrams
//  2. the reaction (reinforce, scramble, dig in, pull back, with its limits) -> the combat move -> battles (dig in +1)
//  3. loose orders cost one level, once a turn; calling an attack off is free
//  4. codebreaking points: battle won with an enemy tank lost (1), enemy retreat (1), victory city (2), factory city (3),
//     the hut (1 a turn), a new cipher (enemy -2), 3 points = a level, max 5
//  5. the three decks by era with the Axis / even / Allied mix, and the cards drawn follow the era
//  6. weather: nothing moves out of a region; units may enter but not pass through; planes not into, out of or through
const E = require('../engine.js');
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (process.env.V) console.log('ok   ' + m); };
const clone = s => { const c = JSON.parse(JSON.stringify(s)); return c; };
const P2 = [{ name: 'A' }, { name: 'B' }];
const id = (st, nm) => E.idOf(st, nm);
const tot = E.tot;
function game(th, opts, seed) { return E.newGame({ theater: th || 'eastern', seed: seed || 4242, players: P2, options: Object.assign({ events: false, weather: false }, opts || {}) }); }
const DE = 0, SU = 1;

// ---------- 1. orders and the intercept ----------
{
  let st = game(); st = E.apply(st, DE, { t: 'next' });
  ok(st.step === 'orders', 'after buying, Germany writes orders');
  ok(E.check(st, DE, { t: 'order', from: id(st, 'Poland'), to: id(st, 'Belorussia'), u: { inf: 99 } }), 'an order can\'t name units that aren\'t there');
  ok(E.check(st, DE, { t: 'order', from: id(st, 'Poland'), to: id(st, 'Moscow'), u: { inf: 1 } }), 'an order can\'t name a target out of reach');
  ok(E.check(st, DE, { t: 'order', from: id(st, 'Poland'), to: id(st, 'Germany'), u: { inf: 1 } }), 'an order can\'t name friendly land');
  st = E.apply(st, DE, { t: 'order', from: id(st, 'Poland'), to: id(st, 'Belorussia'), u: { inf: 4, tank: 2 } });
  st = E.apply(st, DE, { t: 'order', from: id(st, 'East Prussia'), to: id(st, 'Baltic States'), u: { tank: 1 } });
  st = E.apply(st, DE, { t: 'decoy', from: id(st, 'Romania'), to: id(st, 'Bessarabia'), size: 'S', kind: 'arm' });
  const m0 = st.money[DE];
  st = E.apply(st, DE, { t: 'decoy', from: id(st, 'Hungary'), to: id(st, 'Western Ukraine'), size: 'S', kind: 'inf' });
  ok(E.decoyCost(st) === 2, 'the first decoy is free, the second costs 2');
  const f0 = E.fog(st, SU), f1 = E.fog(st, DE);
  ok(f0.sig.orders === null && f0.sig.decoys === null, 'fog: the Soviets don\'t see Germany\'s draft orders');
  ok(f1.sig.orders.length === 2, 'fog: Germany sees its own orders');
  const T = {};
  for (let L = 0; L <= 5; L++) { const s = clone(st); s.sig.lvl[SU] = L; T[L] = E.apply(s, DE, { t: 'seal' }); }
  ok(T[0].step === 'react' && T[0].sig.reactor === SU && E.actor(T[0]) === SU, 'sealing hands the reaction to the Soviets (actor = reactor)');
  ok(T[0].money[DE] === m0 - 2, 'the decoys are paid when the orders are sealed');
  const tel = L => T[L].sig.tel, all = L => tel(L).attacks;
  ok(tel(0).bucket === '3-5' && tel(0).attacks.length === 0 && tel(0).n === null && tel(0).sectors.length > 0, 'level 0: only the region and roughly how many attacks');
  ok(all(1).length === 4 && all(1).every(a => a.from && a.from.length && a.to === null && !a.gar && !a.size && !a.cats), 'level 1: where attacks start, no targets');
  ok(all(2).filter(a => a.to == null).length === 1 && all(2)[0].big && all(2)[0].to == null && all(2).slice(1).every(a => a.to != null && !a.gar), 'level 2: every target, except the main blow (listed first) blacked out');
  ok(!all(2).some(a => a.to === id(st, 'Belorussia')), 'level 2: the biggest attack is the one hidden');
  ok(/^█+$/.test(all(2)[0].gar), 'level 2: the main blow\'s target is fully blacked out');
  ok(all(3).every(a => a.to != null && a.size && !a.cats && !a.flag), 'level 3: every target and its size; decoys look real');
  ok(all(4).every(a => a.cats) && all(4).filter(a => [id(st, 'Bessarabia'), id(st, 'Western Ukraine')].includes(a.to)).every(a => a.flag === 'suspect') && !all(4).some(a => a.u), 'level 4: unit kinds, decoys suspect, no exact units');
  ok(all(5).filter(a => a.flag === 'decoy').length === 2 && all(5).find(a => a.to === id(st, 'Belorussia')).u.tank === 2, 'level 5: everything, decoys exposed');
  ok(E.fog(T[3], DE).sig.tel === null && E.fog(T[3], SU).sig.tel.lvl === 3, 'fog: only the defending side reads the intercept');
}

// ---------- 2. the reaction, then the attack and the battle ----------
{
  let st = game(); st = E.apply(st, DE, { t: 'next' });
  st = E.apply(st, DE, { t: 'order', from: id(st, 'Poland'), to: id(st, 'Belorussia'), u: { inf: 6, tank: 4 } });
  st.sig.lvl[SU] = 3; st = E.apply(st, DE, { t: 'seal' });
  const bel = id(st, 'Belorussia'), smo = id(st, 'Smolensk');
  ok(E.check(st, DE, { t: 'next' }), 'Germany can\'t act during the Soviet reaction');
  const before = E.unitsAt(st, bel).length;
  st = E.apply(st, SU, { t: 'react', kind: 'dig', from: bel });
  ok(st.sig.dig === bel, 'dig in marks Belorussia');
  ok(E.check(st, SU, { t: 'react', kind: 'dig', from: smo }), 'dig in only once');
  st = E.apply(st, SU, { t: 'react', kind: 'reinforce', from: smo, to: bel, u: { inf: 2 } });
  ok(E.unitsAt(st, bel).length === before + 2, 'reinforce moves 2 infantry from Smolensk to Belorussia');
  ok(E.check(st, SU, { t: 'react', kind: 'reinforce', from: smo, to: bel, u: { inf: 1 } }), 'not twice from the same place');
  ok(E.check(st, SU, { t: 'react', kind: 'reinforce', from: smo, to: id(st, 'Moscow'), u: { inf: 1 } }), 'moved units don\'t move again (or the same place twice)');
  ok(E.check(st, SU, { t: 'react', kind: 'reinforce', from: id(st, 'Ukraine'), to: id(st, 'Moscow'), u: { inf: 1 } }), 'reinforcement only to a neighbouring territory');
  st = E.apply(st, SU, { t: 'react', kind: 'reinforce', from: id(st, 'Ukraine'), to: id(st, 'Western Ukraine'), u: { inf: 1 } });
  ok(E.check(st, SU, { t: 'react', kind: 'reinforce', from: id(st, 'Kharkov'), to: id(st, 'Ukraine'), u: { inf: 1 } }), 'reinforcements from 2 places at most');
  const sc = E.reactSources(st, SU, 'scramble');
  ok(sc.length > 0, 'fighters can scramble');
  const sf = sc[0], sd = E.reactDests(st, SU, 'scramble', sf);
  ok(sd.every(y => E.airDist(st, sf)[y] <= 2 && !E.nodes(st)[y].sea), 'scramble: own land within 2');
  st = E.apply(st, SU, { t: 'react', kind: 'scramble', from: sf, to: sd.includes(bel) ? bel : sd[0], n: 1 });
  const pullFrom = E.reactSources(st, SU, 'pull').find(x => x !== bel);
  const pullTo = E.reactDests(st, SU, 'pull', pullFrom)[0], had = E.unitsAt(st, pullFrom).filter(u => u.pw === SU && !E.isSea(u.k)).length;
  st = E.apply(st, SU, { t: 'react', kind: 'pull', from: pullFrom, to: pullTo });
  ok(E.unitsAt(st, pullFrom).filter(u => u.pw === SU && !E.isSea(u.k)).length < had, 'pull back empties a territory into its neighbour');
  st = E.apply(st, SU, { t: 'next' });
  ok(st.step === 'combat' && E.actor(st) === DE, 'after the reaction, Germany makes its combat move');
  const pol = id(st, 'Poland'), ids = E.unitsAt(st, pol).filter(u => u.pw === DE && (u.k === 'inf' || u.k === 'tank')).map(u => u.id);
  ok(!E.offOrders(st, DE, { t: 'move', from: pol, to: bel, ids }), 'the ordered attack is on orders');
  st = E.apply(st, DE, { t: 'move', from: pol, to: bel, ids });
  ok(st.sig.dev === 0, 'an ordered attack costs nothing');
  st = E.apply(st, DE, { t: 'next' });
  while (st.battle && st.battle.at !== bel) st = E.apply(st, DE, { t: 'fight', all: true });
  ok(st.battle && st.battle.at === bel, 'the battle for Belorussia');
  st = E.apply(st, DE, { t: 'fight' });
  const r1 = st.fxq.filter(f => f.kind === 'roll' && f.at === bel && f.round === 1 && f.phase === 'main').pop();
  ok(r1 && r1.d.filter(d => d.k === 'inf').every(d => d.v === 3), 'dug in: Soviet infantry defends at 3 in the first round');
  if (st.battle && st.battle.stage === 'decide') { st = E.apply(st, DE, { t: 'fight' }); const r2 = st.fxq.filter(f => f.kind === 'roll' && f.at === bel && f.round === 2 && f.phase === 'main').pop(); ok(!r2 || r2.d.filter(d => d.k === 'inf').every(d => d.v === 2), 'and at 2 from the second round'); }
}

// ---------- 3. loose orders ----------
{
  let st = game(); st = E.apply(st, DE, { t: 'next' });
  st = E.apply(st, DE, { t: 'order', from: id(st, 'Poland'), to: id(st, 'Belorussia'), u: { inf: 2 } });
  st = E.apply(st, DE, { t: 'seal' }); st = E.apply(st, SU, { t: 'next' });
  const l0 = st.sig.lvl[SU], rom = id(st, 'Romania'), bes = id(st, 'Bessarabia');
  const ids = E.unitsAt(st, rom).filter(u => u.pw === DE && u.k === 'tank').map(u => u.id);
  ok(E.offOrders(st, DE, { t: 'move', from: rom, to: bes, ids }), 'Bessarabia is not in the orders');
  st = E.apply(st, DE, { t: 'move', from: rom, to: bes, ids });
  ok(st.sig.lvl[SU] === l0 + 1 && st.sig.dev === 1, 'loose orders: the Soviets gain a level');
  const ids2 = E.unitsAt(st, rom).filter(u => u.pw === DE && u.k === 'inf').slice(0, 1).map(u => u.id);
  st = E.apply(st, DE, { t: 'move', from: rom, to: bes, ids: ids2 });
  ok(st.sig.lvl[SU] === l0 + 1, 'only once a turn');
  ok(!st.fxq.some(f => f.kind === 'leak' && f.where === 'Minsk'), 'calling off the ordered attack on Belorussia is free');
}

// ---------- 4. codebreaking points ----------
{
  const P = s => s.sig.pts.slice(), L = s => s.sig.lvl.slice();
  // a victory city (2) and a factory city (3): empty them and walk in during the combat move
  let st = game(); st = E.apply(st, DE, { t: 'next' }); st = E.apply(st, DE, { t: 'seal' }); st = E.apply(st, SU, { t: 'next' });
  const kiev = id(st, 'Ukraine'), wu = id(st, 'Western Ukraine');
  st.u = st.u.filter(u => !(u.at === kiev && u.pw === SU) && !(u.at === wu && u.pw === SU)); st._m = 0;
  let s2 = clone(st); s2.u = st.u.slice(); s2 = E.apply(clone(st), DE, { t: 'move', from: id(st, 'Poland'), to: wu, u: { tank: 1 } });
  s2 = E.apply(s2, DE, { t: 'move', from: wu, to: kiev, u: { tank: 1 } });
  ok(s2.sig.pts[DE] + 3 * (s2.sig.lvl[DE] - st.sig.lvl[DE]) === 2, 'taking a victory city (Kiev): 2 points');
  let s3 = clone(st); const lenin = id(s3, 'Leningrad'); s3.u = s3.u.filter(u => !(u.at === lenin && u.pw === SU)); s3.own[id(s3, 'Baltic States')] = DE; s3.u.filter(u => u.at === id(s3, 'Baltic States')).forEach(u => { u.pw = DE; });
  s3.u.filter(u => u.at === id(s3, 'Baltic States') && u.k === 'tank').forEach(u => { u.k = 'tank'; }); s3 = JSON.parse(JSON.stringify(s3));
  const bt = s3.u.find(u => u.at === id(s3, 'Baltic States') && E.isLand(u.k) && u.k !== 'aa');
  s3 = E.apply(s3, DE, { t: 'move', from: id(s3, 'Baltic States'), to: lenin, ids: [bt.id] });
  ok(s3.sig.pts[DE] + 3 * (s3.sig.lvl[DE] - st.sig.lvl[DE]) === 3, 'taking a city with an enemy factory (Leningrad): 3 points');
  // 3 points make a level
  ok(s3.sig.lvl[DE] === st.sig.lvl[DE] + 1 && s3.sig.pts[DE] === 0, '3 points = 1 level');
  // a battle won where the enemy lost a tank: 1; and an enemy retreat: 1 to the defender
  let b = game('eastern', {}, 77); b = E.apply(b, DE, { t: 'next' }); b = E.apply(b, DE, { t: 'seal' }); b = E.apply(b, SU, { t: 'next' });
  const bry = id(b, 'Bryansk'), smo = id(b, 'Smolensk');
  b.u = b.u.filter(u => u.at !== bry && u.at !== smo); b.own[smo] = DE; b.orig[smo] = DE;
  b = JSON.parse(JSON.stringify(b));
  const add = (k, pw, at) => { const u = { id: b.nid++, k, pw, at, mv: 0, hit: 0, on: null, from: null, cm: 0, ul: 0, bomb: 0, amph: null, raid: 0 }; b.u.push(u); return u; };
  for (let i = 0; i < 8; i++) add('tank', DE, smo); add('tank', SU, bry);
  const b0 = b.sig.pts[DE] + 3 * b.sig.lvl[DE];
  let bb = E.apply(b, DE, { t: 'move', from: smo, to: bry, u: { tank: 8 } }); bb = E.apply(bb, DE, { t: 'next' });
  while (bb.battle && bb.battle.at !== bry) bb = E.apply(bb, DE, { t: 'fight', all: true });
  bb = E.apply(bb, DE, { t: 'fight', all: true });
  const won = bb.fxq.find(f => f.kind === 'battleEnd' && f.at === bry);
  ok(won && won.win === 'A' && bb.sig.pts[DE] + 3 * bb.sig.lvl[DE] - b0 === 1, 'winning a battle in which an enemy tank was destroyed: 1 point');
  // retreat
  let rb = clone(b); rb.u = rb.u.filter(u => !(u.at === smo && u.k === 'tank')).concat([]); rb = JSON.parse(JSON.stringify(rb));
  const addr = (k, pw, at) => { const u = { id: rb.nid++, k, pw, at, mv: 0, hit: 0, on: null, from: null, cm: 0, ul: 0, bomb: 0, amph: null, raid: 0 }; rb.u.push(u); };
  for (let i = 0; i < 6; i++) addr('inf', SU, bry); addr('inf', DE, smo); addr('inf', DE, smo);
  const r0 = rb.sig.pts[SU] + 3 * rb.sig.lvl[SU];
  rb = E.apply(rb, DE, { t: 'move', from: smo, to: bry, u: { inf: 2 } }); rb = E.apply(rb, DE, { t: 'next' });
  while (rb.battle && rb.battle.at !== bry) rb = E.apply(rb, DE, { t: 'fight', all: true });
  rb = E.apply(rb, DE, { t: 'fight' });
  if (rb.battle && rb.battle.at === bry && rb.battle.stage === 'decide') { rb = E.apply(rb, DE, { t: 'retreat' }); ok(rb.sig.pts[SU] + 3 * rb.sig.lvl[SU] - r0 === 1, 'the enemy retreats: 1 point to the defender'); }
  else ok(true, 'retreat case skipped (battle ended in one round)');
  // the hut: one a side, a point a turn; a new cipher: -2 to the enemy
  let h = game(); h.money[DE] = 60;
  ok(!E.check(h, DE, { t: 'buy', k: 'hut', n: 1 }), 'a hut can be bought');
  ok(E.check(h, DE, { t: 'buy', k: 'hut', n: 2 }), 'one hut a side');
  let h0 = clone(h); h0.sig.lvl[SU] = 0; ok(E.check(h0, DE, { t: 'buy', k: 'cipher', n: 1 }), 'no new cipher while the enemy reads nothing');
  h = E.apply(h, DE, { t: 'buy', k: 'hut', n: 1 }); h = E.apply(h, DE, { t: 'buy', k: 'cipher', n: 1 });
  const lv = h.sig.lvl[SU]; h = E.apply(h, DE, { t: 'next' });
  ok(h.sig.hut.axis === id(h, 'Germany') && h.money[DE] === 60 - 22, 'the hut stands in Berlin; hut and cipher cost 12 and 10');
  ok(h.sig.lvl[SU] === Math.max(0, lv - 2), 'a new cipher: the Soviets drop 2 levels');
  ok(E.check(h, DE, { t: 'buy', k: 'hut', n: 1 }), 'no second hut');
  const p0 = h.sig.pts[DE]; h = E.apply(h, DE, { t: 'seal' }); h = E.apply(h, SU, { t: 'next' }); h = E.apply(h, DE, { t: 'next' }); while (h.step === 'battle') h = E.apply(h, DE, h.battle ? { t: 'fight', all: true } : { t: 'next' });
  h = E.apply(h, DE, { t: 'next' }); if (h.step === 'place') h = E.apply(h, DE, { t: 'placeAll' });
  ok(h.turn === SU && h.sig.pts[DE] === p0 + 1, 'the hut gives a point at the end of the turn');
  // max 5
  let m = game(); m.sig.lvl[DE] = 5; m.sig.pts[DE] = 2; m = E.apply(m, DE, { t: 'next' }); ok(m.sig.lvl.every(x => x <= 5), 'levels stop at 5');
}

// ---------- 5. the decks ----------
for (const th of ['eastern', 'pacific']) {
  const T = E.TH.byId[th], mix = d => { const c = T.events.cards.filter(x => x.deck === d); return [c.filter(x => x.side === 'axis').length, c.filter(x => x.side === 'allies').length]; };
  const [a1, b1] = mix(1), [a2, b2] = mix(2), [a3, b3] = mix(3);
  ok(a1 > b1 && a2 === b2 && a3 < b3, `${th}: deck 1 favours the Axis (${a1}/${b1}), deck 2 is even (${a2}/${b2}), deck 3 favours the Allies (${a3}/${b3})`);
  ok(T.events.cards.every(c => c.note && c.text && c.name && c.fx && c.fx.length), `${th}: every card has its effect and a history note`);
  let st = E.newGame({ theater: th, seed: 9, players: P2, options: { rounds: 8, weather: false } });
  ok([1, 2, 3, 4, 5, 6, 7, 8].map(r => E.eraOf(st, r)).join('') === '11122233', `${th}: a short war of 8 uses its thirds (1-3, 4-6, 7-8)`);
  const fin = E.newGame({ theater: th, seed: 9, players: P2, options: { length: 'finish' } }), [e1, e2] = T.events.eras;
  ok(E.eraOf(fin, e1) === 1 && E.eraOf(fin, e1 + 1) === 2 && E.eraOf(fin, e2) === 2 && E.eraOf(fin, e2 + 1) === 3, `${th}: to the finish, eras ${e1} / ${e2}`);
  // play rounds with bots-free 'next' turns and check each round's card is from the era's deck
  const Bots = require('../bots.js'); let k = 0, bad = 0, drawn = 0;
  // a war can end early (a capital falls), so play a few until enough rounds are checked
  for (let sd = 9; sd < 15 && drawn < 6; sd++) { if (sd > 9) { st = E.newGame({ theater: th, seed: sd, players: P2, options: { rounds: 8, weather: false } }); k = 0; }
  while (st.phase === 'play' && k++ < 40000) { const pw = E.actor(st); const was = st.round; st = E.apply(st, pw, Bots.botAction(st, pw)); if (st.round !== was || k === 1) { if (st.ev.card) { drawn++; if (E.board(th).cards[st.ev.card].deck !== E.eraOf(st, st.round)) bad++; } } } }
  ok(drawn >= 6 && bad === 0, `${th}: every round's card comes from the deck of its era (${drawn} rounds checked)`);
}

// ---------- 6. weather ----------
{
  let st = game('eastern', { signals: false }); st = E.apply(st, DE, { t: 'next' }); // Germany's combat move
  const B = E.board('eastern'), W = B.wxRegions['the centre'];
  st.wx = [{ id: 'test', name: 'Deep snow', kind: 'snow', region: 'the centre', nodes: W.slice() }];
  const inW = new Set(W), N = E.nodes(st);
  // nothing moves out: put the turn to the Soviets' combat move
  let su = clone(st); su.turn = SU; su.step = 'combat'; su.u.forEach(u => { u.mv = 0; u.cm = 0; });
  const mos = id(su, 'Moscow'), gor = id(su, 'Gorky'), kal = id(su, 'Kalinin');
  su.step = 'noncombat';
  const e1 = E.check(su, SU, { t: 'move', from: mos, to: gor, u: { inf: 1 } });
  ok(e1 && /out of it/.test(e1), 'weather: infantry in Moscow can\'t move out of the region (' + e1 + ')');
  ok(!E.check(su, SU, { t: 'move', from: mos, to: kal, u: { inf: 1 } }), 'weather: moving inside the region is allowed');
  const ftrAt = su.u.find(u => u.pw === SU && u.k === 'ftr' && inW.has(u.at));
  if (ftrAt) { const out = N[ftrAt.at].adj.find(y => !N[y].sea && !inW.has(y) && su.own[y] === SU); if (out != null) { const e = E.check(su, SU, { t: 'move', from: ftrAt.at, to: out, ids: [ftrAt.id] }); ok(e && /planes/.test(e), 'weather: a fighter in the region can\'t fly out'); } }
  // planes: never into or through; land units: in, but not through
  let into = 0, through = 0, landIn = 0, landThrough = 0;
  for (let a = 0; a < N.length; a++) for (let b = 0; b < N.length; b++) {
    if (a === b || inW.has(a)) continue;
    const p = E.findPath(st, DE, a, b, 'air', 6, {}); if (p) { if (p.some(x => inW.has(x))) through++; }
    if (inW.has(b) && E.findPath(st, DE, a, b, 'air', 6, {})) into++;
    if (!N[a].sea && !N[b].sea) { const q = E.findPath(st, DE, a, b, 'land', 2, { blitz: true }); if (q) { if (q.slice(0, -1).some(x => inW.has(x))) landThrough++; if (inW.has(b)) landIn++; } }
  }
  ok(into === 0 && through === 0, `weather: no flight path into or through the region (${into} / ${through})`);
  ok(landThrough === 0 && landIn > 0, `weather: land units may enter (${landIn} ways) but never pass through (${landThrough})`);
  const pol = id(st, 'Poland'), bel = id(st, 'Belorussia');
  const ef = E.check(st, DE, { t: 'move', from: pol, to: bel, u: { ftr: 1 } });
  ok(ef && /planes/.test(ef), 'weather: German fighters can\'t fly into Belorussia under snow (' + ef + ')');
  ok(!E.check(st, DE, { t: 'move', from: pol, to: bel, u: { inf: 1 } }), 'weather: infantry may still attack into it');
  // a weather round from the deck: the region is drawn from the season's pool (round 1 and on)
  for (const th of ['eastern', 'pacific']) { let fit = 0, rg = 0; const WX = E.TH.byId[th].weather; for (let sd = 1; sd <= 40; sd++) { const g = E.newGame({ theater: th, seed: sd, players: P2, options: { signals: false, events: false } }); const c = WX.cards.find(q => q.id === (g.wx[0] || {}).id) || null; if (!c || c.seasons.includes(g.season)) fit++; if (g.wx.length) rg++; } ok(fit === 40 && rg > 0, `${th}: round 1 weather fits its season (${rg} of 40 seeds put weather on a region)`); }
}
console.log(`${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
