// node tests/rules.js: the engine's rules, one by one: deck counts, every defender card, every bug and boss ability,
// mech actions (move, brawl, block, disable/tow, repair, XP, gear), raids and the Hive Mother's phases, the Hive's
// quota/boss/evolution rules, winning and losing, determinism, and legal() agreeing with check().
const BL = require('../engine.js');
const Bots = require('../bots.js');
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const D = BL.DCARDS;
const cardOf = (k, ring, col) => D.find(c => c.k === k && (ring == null || c.ring === ring) && (col == null || c.col === col)).id;
// a calm test state: one defender (human), the Hive a bot; no bugs; we place what each test needs
function fresh(o) {
  const st = BL.newGame(Object.assign({ seed: 42, players: [{ name: 'A', side: 'def' }, { name: 'B', side: 'def' }, { name: 'H', side: 'hive', bot: true }] }, o || {}));
  st.mons = []; st.fxq = [];
  return st;
}
const bug = (st, kind, s, r, extra) => { const d = BL.BUG[kind]; const m = Object.assign({ id: st.nid++, kind, boss: false, s, r, hp: d.hp, max: d.hp, frozen: 0, curled: !!d.curl, power: 0, claw: d.claw }, extra || {}); st.mons.push(m); return m; };
const boss = (st, kind, s, r, extra) => { const d = BL.BOSS[kind]; const m = Object.assign({ id: st.nid++, kind, boss: true, s, r, hp: d.hp, max: d.hp, frozen: 0, curled: false, power: 0, claw: d.claw }, extra || {}); st.mons.push(m); return m; };
const give = (st, pid, id) => { for (const k in st.hands) { const i = st.hands[k].indexOf(id); if (i >= 0) st.hands[k].splice(i, 1); } let i = st.deck.indexOf(id); if (i >= 0) st.deck.splice(i, 1); i = st.discard.indexOf(id); if (i >= 0) st.discard.splice(i, 1); st.hands[pid].push(id); };
const play = (st, a) => { const e = BL.check(st, st.turn.pid, a); if (e) throw new Error(JSON.stringify(a) + ': ' + e); return BL.apply(st, st.turn.pid, a); };
const mon = (st, id) => st.mons.find(m => m.id === id);
// the Hive's move without its card play: end the defender turn and look at the result
const endTurn = st => BL.apply(st, st.turn.pid, { t: 'end' });

// ---------- decks ----------
ok(D.length === 61, 'defender deck has 61 cards (' + D.length + ')');
ok(D.filter(c => c.k === 'hit').length === 27, '27 hit cards');
for (let r = 1; r <= 3; r++) for (let c = 0; c < 3; c++) ok(D.filter(x => x.k === 'hit' && x.ring === r && x.col === c).length === 3, `3 ${BL.COLS[c]} ${BL.RING[r]} cards`);
const counts = k => D.filter(c => c.k === k).length;
ok(counts('wing') === 6 && counts('flak') === 2 && counts('rebuild') === 3 && counts('foam') === 1 && counts('lance') === 1 && counts('freeze') === 1 && counts('repel') === 1 && counts('sonar') === 1 && counts('resupply') === 2, 'special card counts');
ok(counts('charge') === 4 && counts('grapple') === 3 && counts('plasma') === 3 && counts('jets') === 2 && counts('tow') === 2 && counts('dock') === 2, 'mech card counts');
{
  const st = BL.newGame({ seed: 7, players: [{ side: 'def' }] });
  const H = st.hive, all = H.deck.map(id => st.hc[id]);
  const T = BL.TIDES; const want = T.reduce((a, t) => a + Object.keys(t).reduce((b, k) => b + t[k], 0), 0);
  ok(H.deck.length === want, `hive deck holds the four tides (${H.deck.length} = ${want})`);
  ok(all.filter(c => c.k === 'boss').length === 3 && all.filter(c => c.k === 'twin').length === 1, 'three boss cards and one Twin Brood');
  // one boss card per tide, the twin in tide 3, each in the back half of its tide
  let start = 0; const sizes = T.map(t => Object.keys(t).reduce((b, k) => b + t[k], 0));
  sizes.forEach((sz, ti) => { const part = H.deck.slice(start, start + sz).map(id => st.hc[id]); const bi = part.findIndex(c => c.k === 'boss' || c.k === 'twin'); ok(bi >= Math.floor((sz - 1) * 0.45), `tide ${ti + 1}: the boss comes in the back half (${bi}/${sz})`); ok(part[bi].k === (ti === 2 ? 'twin' : 'boss'), `tide ${ti + 1} has its ${ti === 2 ? 'twin' : 'boss'}`); start += sz; });
  const keys = all.filter(c => c.boss).flatMap(c => c.k === 'twin' ? [c.boss, c.boss2] : [c.boss]);
  ok(new Set(keys).size === keys.length, 'no boss repeats in the first four tides');
  ok(st.mons.length === 6 && st.mons.every(m => m.kind === 'crawler'), 'six crawlers to start');
  ok(st.walls.every(Boolean) && st.cities.every(c => c === 2), 'walls up, cities whole');
  ok(st.mechs.map(m => [m.s, m.r].join()).join(' ') === '0,3 2,3 4,3', 'mechs start in the Shallows of sectors 1, 3, 5');
  ok(st.hands[0].length === 7, 'a lone defender holds 7');
  const st4 = BL.newGame({ seed: 7, players: [1, 2, 3, 4].map(() => ({ side: 'def' })) });
  ok(BL.defenders(st4).every(p => st4.hands[p.id].length === 5), 'four defenders hold 5 each');
}

// ---------- defender cards ----------
{
  let st = fresh(); const m = bug(st, 'razor', 0, 2); const id = cardOf('hit', 2, 0); give(st, 0, id);
  ok(BL.legal(st, 0).some(a => a.t === 'play' && a.card === id && a.mon === m.id), 'a Red Railgun can hit a red bug in the Shelf');
  const g = bug(st, 'crawler', 2, 2); ok(!BL.legal(st, 0).some(a => a.t === 'play' && a.card === id && a.mon === g.id), '...but not a green one');
  const t = bug(st, 'crawler', 1, 1); ok(!BL.legal(st, 0).some(a => a.t === 'play' && a.card === id && a.mon === t.id), '...nor one in the Trench');
  const c = bug(st, 'crawler', 1, 4); ok(BL.legal(st, 0).some(a => a.t === 'play' && a.card === id && a.mon === c.id), '...but any red bug on the Coast');
  const deep = bug(st, 'crawler', 0, 0); ok(!BL.legal(st, 0).some(a => a.t === 'play' && a.mon === deep.id && a.card === id), 'nothing hits the Deep');
  st = play(st, { t: 'play', card: id, mon: m.id }); ok(mon(st, m.id).hp === 1 && st.discard.includes(id), 'Railgun: 1 damage, card discarded');
}
{
  let st = fresh(); const m = bug(st, 'razor', 4, 1); const id = cardOf('wing', null, 2); give(st, 0, id);
  st = play(st, { t: 'play', card: id, mon: m.id }); ok(!mon(st, m.id), 'Strike Wing: 2 damage kills a Razorback anywhere in its colour');
}
{
  let st = fresh(); const a = bug(st, 'dart', 0, 2), b = bug(st, 'dart', 1, 3), c = bug(st, 'crawler', 0, 2); const id = cardOf('flak'); give(st, 0, id);
  st = play(st, { t: 'play', card: id, col: 0 }); ok(!mon(st, a.id) && !mon(st, b.id) && mon(st, c.id), 'Flak Burst: every red flyer takes 1, not the crawler');
}
{
  let st = fresh(); st.walls[3] = 0; const id = cardOf('rebuild'); give(st, 0, id);
  st = play(st, { t: 'play', card: id, sector: 3 }); ok(st.walls[3] === 1, 'Seawall Crew rebuilds a wall');
  const f = cardOf('foam'); give(st, 0, f); st = play(st, { t: 'play', card: f, sector: 3 }); ok(st.fort[3] === 1, 'Barrier Foam fortifies a wall');
  const m = bug(st, 'razor', 3, 3); st.mechs.forEach(mc => { mc.r = 4; }); st = endTurn(st);
  ok(st.walls[3] === 1 && st.fort[3] === 0 && mon(st, m.id).hp === 1, 'a foamed wall absorbs the hit; the bug still takes 1');
}
{
  let st = fresh(); const m = bug(st, 'shell', 2, 0), b = boss(st, 'iron', 4, 1); const id = cardOf('lance'); give(st, 0, id);
  ok(BL.legal(st, 0).some(a => a.card === id && a.mon === m.id), 'Orbital Lance reaches the Deep');
  const st2 = play(st, { t: 'play', card: id, mon: b.id }); ok(mon(st2, b.id).hp === BL.BOSS.iron.hp - 3, 'Lance: a boss takes 3');
  st = play(st, { t: 'play', card: id, mon: m.id }); ok(!mon(st, m.id), 'Lance kills a small bug');
}
{
  let st = fresh(); const m = bug(st, 'razor', 1, 2); const id = cardOf('freeze'); give(st, 0, id);
  st = play(st, { t: 'play', card: id, mon: m.id }); st.mechs.forEach(mc => { mc.r = 4; }); st = endTurn(st); ok(mon(st, m.id).r === 2, 'Flash Freeze: it skips its move');
  const t = boss(st, 'tide', 3, 1); ok(!BL.legal(st, st.turn.pid).some(a => a.t === 'play' && a.mon === t.id && BL.DCARDS[a.card].k === 'freeze'), 'Vorrak shrugs off Flash Freeze');
}
{
  let st = fresh(); const m = bug(st, 'razor', 1, 3); const id = cardOf('repel'); give(st, 0, id);
  st = play(st, { t: 'play', card: id, mon: m.id }); ok(mon(st, m.id).r === 0, 'Repel pushes a bug back to the Deep');
}
{
  let st = fresh(); const m = bug(st, 'shell', 0, 2); give(st, 0, cardOf('sonar')); const h = cardOf('hit', 2, 0); give(st, 0, h);
  st = play(st, { t: 'play', card: cardOf('sonar') }); st = play(st, { t: 'play', card: h, mon: m.id }); ok(!mon(st, m.id) && !st.sonar, 'Sonar Lock: the next hit kills');
}
{
  let st = fresh(); const id = cardOf('resupply'); give(st, 0, id); const before = st.hands[0].length;
  st = play(st, { t: 'play', card: id }); ok(st.hands[0].length === before + 1, 'Resupply: play 1, draw 2');
}
{
  let st = fresh(); const mc = st.mechs[0]; mc.s = 0; mc.r = 3; const m = bug(st, 'razor', 1, 2); const id = cardOf('charge'); give(st, 0, id);
  st = play(st, { t: 'play', card: id, mech: 0, mon: m.id }); ok(st.mechs[0].s === 1 && st.mechs[0].r === 2 && !mon(st, m.id), 'Charge: Anvil moves 2 and brawls with +1 (3 damage)');
  const far = bug(st, 'razor', 4, 1); give(st, 0, cardOf('charge')); ok(!BL.legal(st, 0).some(a => a.mon === far.id && a.mech === 0 && BL.DCARDS[a.card].k === 'charge'), 'Charge reach is 2 (Kestrel 3)');
}
{
  let st = fresh(); const mc = st.mechs[1]; mc.s = 2; mc.r = 2; const m = bug(st, 'shell', 2, 2); const id = cardOf('grapple'); give(st, 0, id); const arm = mc.armor;
  st = play(st, { t: 'play', card: id, mech: 1, mon: m.id }); ok(mon(st, m.id).hp === 2 && mon(st, m.id).frozen === 1 && st.mechs[1].armor === arm, 'Grapple: damage, held, no hit back');
  const tb = bug(st, 'tumbler', 2, 2); give(st, 0, cardOf('grapple')); st = play(st, { t: 'play', card: cardOf('grapple'), mech: 1, mon: tb.id }); ok(!mon(st, tb.id) || mon(st, tb.id).curled === false, 'Grapple flips a curled Tumbler');
}
{
  let st = fresh(); st.mechs[2].s = 4; st.mechs[2].r = 3; const m = bug(st, 'shell', 4, 1); const id = cardOf('plasma'); give(st, 0, id);
  ok(BL.legal(st, 0).some(a => a.card === id && a.mech === 2 && a.mon === m.id), 'Lantern blasts 2 spaces away');
  ok(!BL.legal(st, 0).some(a => a.card === id && a.mech === 0 && a.mon === m.id), 'Anvil can\'t (1 space)');
  st = play(st, { t: 'play', card: id, mech: 2, mon: m.id }); ok(!mon(st, m.id), 'Lantern\'s Plasma Blast deals 3');
}
{
  let st = fresh(); const id = cardOf('jets'); give(st, 0, id); st.mechs[1].s = 2; st.mechs[1].r = 3;
  ok(BL.legal(st, 0).some(a => a.t === 'play' && D[a.card].k === 'jets' && a.mech === 1 && a.to.s === 5 && a.to.r === 2), 'Kestrel jumps 4 spaces');
  st = play(st, { t: 'play', card: id, mech: 1, to: { s: 2, r: 0 } }); ok(st.mechs[1].r === 0, 'Jump Jets moves the mech');
}
{
  let st = fresh(); st.walls[1] = 0; const id = cardOf('tow'); give(st, 0, id); st.mechs[0].s = 0; st.mechs[0].r = 3;
  st = play(st, { t: 'play', card: id, mech: 0, sector: 1 }); ok(st.walls[1] === 1, 'Tow Wall: a neighbouring wall section dragged into place');
}
{
  let st = fresh(); const mc = st.mechs[0]; mc.armor = 1; mc.s = 1; mc.r = 4; const id = cardOf('dock'); give(st, 0, id);
  st = play(st, { t: 'play', card: id, mech: 0 }); ok(st.mechs[0].armor === BL.maxArmor(st.mechs[0]), 'Dock Repair at a dock: full');
  st.mechs[0].r = 2; st.mechs[0].armor = 1; give(st, 0, cardOf('dock')); st = play(st, { t: 'play', card: cardOf('dock'), mech: 0 }); ok(st.mechs[0].armor === 3, 'elsewhere: +2');
}
// discard, trade, offers
{
  let st = fresh(); const x = st.hands[0][0]; st = play(st, { t: 'discard', card: x }); ok(st.discard.includes(x) && st.hands[0].length === 6 && !BL.legal(st, 0).some(a => a.t === 'discard'), 'discard and draw once a turn');
  const give0 = st.hands[0][0], take1 = st.hands[1][0];
  st = play(st, { t: 'trade', to: 1, give: give0, take: take1 }); ok(st.turn.step === 'offer' && BL.actor(st) === 1, 'a trade with a person waits for their answer');
  st = BL.apply(st, 1, { t: 'reply', yes: true }); ok(st.hands[0].includes(take1) && st.hands[1].includes(give0) && BL.actor(st) === 0 && st.used.trade, 'accepted: the cards swap, the turn comes back');
}
{
  let st = BL.newGame({ seed: 4, players: [{ side: 'def' }, { side: 'def', bot: true }, { side: 'hive', bot: true }] });
  const g = st.hands[0][0], tk = st.hands[1][0]; st = BL.apply(st, 0, { t: 'trade', to: 1, give: g, take: tk }); ok(st.hands[1].includes(g) && st.turn.step === 'act', 'a bot teammate always says yes');
}

// ---------- bugs ----------
{
  let st = fresh(); st.mechs.forEach(mc => { mc.r = 0; mc.s = 3; });
  const m = bug(st, 'razor', 2, 3); st = endTurn(st); ok(!st.walls[2] && mon(st, m.id).hp === 1 && mon(st, m.id).r === 3, 'a bug in the Shallows smashes the wall, takes 1, stays');
  st = fresh(); st.mechs.forEach(mc => { mc.r = 0; mc.s = 3; }); st.walls[2] = 0; const c = bug(st, 'razor', 2, 3); st = endTurn(st); ok(st.cities[2] === 1 && mon(st, c.id).r === 4 && mon(st, c.id).hp === 1, 'no wall: onto the Coast, the city is hit (half dark), the bug takes 1');
  st = fresh(); st.mechs.forEach(mc => { mc.r = 0; mc.s = 3; }); st.cities[3] = 1; const r = bug(st, 'shell', 2, 4); st = endTurn(st); ok(mon(st, r.id).s === 3 && st.cities[3] === 0, 'on the Coast bugs rampage clockwise; a second hit flattens a city');
}
{
  let st = fresh(); st.mechs.forEach(mc => { mc.r = 0; mc.s = 3; }); const d = bug(st, 'dart', 0, 2);
  st = endTurn(st); ok(st.walls[0] === 1 && st.cities[0] === 1 && !mon(st, d.id), 'Dartwing flies 2 rings, over the wall, straight into the city (and dies on it)');
  st = fresh(); const d2 = bug(st, 'dart', 0, 1); st.mechs[0].s = 0; st.mechs[0].r = 1; st = endTurn(st); ok(mon(st, d2.id).r === 3, 'mechs can\'t block a flyer');
}
{
  let st = fresh(); st.mechs.forEach(mc => { mc.r = 4; mc.s = 5; }); const s = bug(st, 'spitter', 1, 2); st = endTurn(st);
  ok(!st.walls[1] && mon(st, s.id).r === 2, 'Spitter in the Shelf spits its wall down instead of moving');
  st = fresh(); const s2 = bug(st, 'spitter', 0, 1); st.mechs[0].s = 0; st.mechs[0].r = 2; const arm = st.mechs[0].armor; st = endTurn(st); ok(st.mechs[0].armor === arm - 1 && mon(st, s2.id).r === 1, 'Spitter spits a mech 1 space away (1) instead of moving');
}
{
  let st = fresh(); st.mechs[0].s = 0; st.mechs[0].r = 2; const b = bug(st, 'blister', 0, 1); const arm = st.mechs[0].armor; st = endTurn(st);
  ok(!mon(st, b.id) && st.mechs[0].armor === arm - 2, 'Blister explodes next to a mech: 2 damage');
  st = fresh(); st.mechs.forEach(mc => { mc.r = 0; mc.s = 3; }); const b2 = bug(st, 'blister', 1, 3); st = endTurn(st); ok(!st.walls[1] && !mon(st, b2.id), 'Blister blows up the wall and itself');
  st = fresh(); st.mechs[0].s = 0; st.mechs[0].r = 2; const b3 = bug(st, 'blister', 0, 2); const a0 = st.mechs[0].armor; st = play(st, { t: 'pilot', mech: 0, kind: 'brawl', mon: b3.id }); ok(!mon(st, b3.id) && st.mechs[0].armor === a0 - 1, 'a Blister killed by a brawl bursts on the brawler (1)');
}
{
  let st = fresh(); const tb = bug(st, 'tumbler', 0, 1); const h = cardOf('hit', 1, 0); give(st, 0, h);
  st = play(st, { t: 'play', card: h, mon: tb.id }); ok(mon(st, tb.id).hp === 2 && !mon(st, tb.id).curled, 'a card only flips a curled Tumbler open');
  give(st, 0, cardOf('hit', 1, 0)); st = play(st, { t: 'play', card: cardOf('hit', 1, 0), mon: tb.id }); ok(mon(st, tb.id).hp === 1, 'open, it takes damage');
  st.mechs.forEach(mc => { mc.r = 4; mc.s = 3; }); st = endTurn(st); ok(mon(st, tb.id).r === 3 && mon(st, tb.id).curled, 'Tumblers roll 2 rings and curl up again');
  st = fresh(); const t2 = bug(st, 'tumbler', 0, 2); st.mechs[0].s = 0; st.mechs[0].r = 2; st = play(st, { t: 'pilot', mech: 0, kind: 'brawl', mon: t2.id }); ok(!mon(st, t2.id), 'mechs crack a curled Tumbler (Anvil 2)');
}
{
  let st = fresh(); const mc = st.mechs[1]; mc.s = 2; mc.r = 2; const sh = bug(st, 'shell', 2, 2); const a0 = mc.armor;
  st = play(st, { t: 'pilot', mech: 1, kind: 'brawl', mon: sh.id }); ok(mon(st, sh.id).hp === 2 && st.mechs[1].armor === a0 - 1, 'brawling a big bug: it hits back');
  st = endTurn(st); ok(mon(st, sh.id).r === 2 && st.mechs[1].armor === a0 - 2, 'blocked: a bug in a mech\'s space claws it instead of moving');
}
// bosses
{
  let st = fresh(); for (let i = 0; i < 9; i++) bug(st, 'crawler', i % 6, 1);
  ok(BL.bossPower(st) === 2, '9 small bugs up = +2 power');
  st.hive.incoming = [{ id: st.hc.findIndex(c => c.k === 'boss'), due: 0 }]; st.hc[st.hive.incoming[0].id] = { k: 'boss', boss: 'brood', id: st.hive.incoming[0].id };
  st.turn = { side: 'hive', step: 'hive', pid: 2, n: 1 }; st.hive.turns = 1;
  ok(BL.legal(st, 2).every(a => a.t === 'boss'), 'a boss that is due must come up first');
  st = BL.apply(st, 2, { t: 'boss', sector: 3 }); const b = st.mons.find(m => m.boss);
  ok(b.hp === BL.BOSS.brood.hp + 2 && b.power === 2 && b.claw === 3, 'the boss gets +2 health and +1 claw');
  ok(st.mons.filter(m => !m.boss && m.r === 0 && (m.s === 2 || m.s === 4)).length === 2, 'it arrives with two crawler escorts');
}
{
  let st = fresh(); const b = boss(st, 'iron', 0, 2), e = bug(st, 'crawler', 0, 2); const h = cardOf('hit', 2, 0); give(st, 0, h);
  ok(!BL.legal(st, 0).some(a => a.card === h && a.mon === b.id), 'escorts in its space shield a boss from cards');
  st.mons = st.mons.filter(m => m.id !== e.id); st = play(st, { t: 'play', card: cardOf('wing', null, 0) === h ? h : (give(st, 0, cardOf('wing', null, 0)), cardOf('wing', null, 0)), mon: b.id });
  ok(mon(st, b.id).hp === BL.BOSS.iron.hp - 1, 'Old Ironjaw is plated: a Strike Wing deals only 1');
  st.mechs[0].s = 0; st.mechs[0].r = 2; st = play(st, { t: 'pilot', mech: 0, kind: 'brawl', mon: b.id }); ok(mon(st, b.id).hp === BL.BOSS.iron.hp - 3, 'mechs hit Ironjaw for full');
}
{
  let st = fresh(); const b = boss(st, 'brood', 1, 1); st.mechs.forEach(mc => { mc.r = 4; mc.s = 5; });
  const n0 = st.mons.length; st = endTurn(st); ok(st.mons.length === n0 + 1 && st.mons.some(m => m.kind === 'crawler' && m.s === 1 && m.r === mon(st, b.id).r), 'Skarn lays a crawler in its space each Hive turn');
}
{
  let st = fresh(); const b = boss(st, 'mire', 2, 1); const hurt = bug(st, 'shell', 4, 0, { hp: 1 }); st.mechs.forEach(mc => { mc.r = 4; mc.s = 1; });
  st = endTurn(st); ok(mon(st, hurt.id).hp >= 2, 'Mirevenom heals every bug 1 each Hive turn');
  st = fresh(); boss(st, 'mire', 3, 2); st.mechs.forEach(mc => { mc.r = 4; mc.s = 0; }); st = endTurn(st); ok(!st.walls[3], 'Mirevenom spits walls down from the Shelf');
}
{
  let st = fresh(); const w = boss(st, 'wing', 0, 1); st.mechs[0].s = 0; st.mechs[0].r = 1; st = endTurn(st); ok(mon(st, w.id).r === 3, 'Hollowwing flies 2 rings and isn\'t blocked');
}
{
  let st = fresh(); const b = boss(st, 'brood', 0, 1); const c = bug(st, 'crawler', 3, 2); st.mechs.forEach(mc => { mc.r = 4; mc.s = 5; });
  st = endTurn(st); const c2 = mon(st, c.id); ok(c2.r === 2 && c2.s !== 3 || c2.r < 2, 'while a boss is up, small bugs escort it instead of advancing');
  st = fresh(); boss(st, 'queen', 0, 1); const q = bug(st, 'crawler', 3, 1); st.mechs.forEach(mc => { mc.r = 4; mc.s = 5; }); st = endTurn(st); ok(mon(st, q.id).r === 3, 'under Queen Ssareth the swarm rampages at double pace');
}
{
  let st = fresh(); const before = bug(st, 'crawler', 0, 1);
  st.hive.incoming = [{ id: 0, due: 0 }]; st.hc[0] = { id: 0, k: 'boss', boss: 'tide' }; st.turn = { side: 'hive', step: 'hive', pid: 2, n: 1 }; st.hive.turns = 1;
  st = BL.apply(st, 2, { t: 'boss', sector: 2 }); ok(mon(st, before.id).r === 2, 'Vorrak: every bug moves a ring when it comes up');
}
// ---------- mechs ----------
{
  let st = fresh(); st = play(st, { t: 'pilot', mech: 1, kind: 'move', to: { s: 2, r: 1 } }); ok(st.mechs[1].r === 1, 'Kestrel steps 2');
  ok(!BL.legal(st, 0).some(a => a.t === 'pilot' && a.mech === 1), 'one order per mech a turn');
  ok(BL.legal(st, 0).some(a => a.t === 'pilot' && a.mech === 0), '...the others still have theirs');
}
{
  let st = fresh(); const mc = st.mechs[1]; mc.armor = 1; mc.s = 3; mc.r = 2; bug(st, 'razor', 3, 2); st = endTurn(st);
  ok(st.mechs[1].down && st.mechs[1].r === 4 && st.cities[st.mechs[1].s] > 0, 'at 0 armour a mech is disabled and towed to a dock');
  ok(!BL.legal(st, st.turn.pid).some(a => a.t === 'pilot' && a.mech === 1), 'a disabled mech takes no orders');
  let k = 0; while (st.mechs[1].down && k++ < 10) { st.mons = []; st = endTurn(st); if (st.turn.side === 'hive') st = BL.apply(st, 2, { t: 'hiveEnd' }); }
  ok(!st.mechs[1].down && st.mechs[1].armor >= 2, 'dock crews bring it back at 2 armour');
}
{
  let st = fresh(); const mc = st.mechs[0]; mc.s = 0; mc.r = 2; mc.xp = 5;
  const m = bug(st, 'razor', 0, 2); st = play(st, { t: 'pilot', mech: 0, kind: 'brawl', mon: m.id });
  ok(st.mechs[0].level === 1 && st.turn.step === 'level', 'XP from a kill: level 1, gear to pick');
  const L = BL.legal(st, 0); ok(L.length === 3 && L.every(a => a.t === 'gear'), 'three gear choices');
  st = play(st, L[0]); ok(st.mechs[0].gear.includes(L[0].gear) && st.turn.step === 'act', 'gear fitted');
}
{
  let st = fresh(); const mc = st.mechs[0]; mc.gear = ['sword', 'pods', 'cable', 'shield']; mc.s = 0; mc.r = 2;
  ok(BL.punch(mc) === 3, 'Chain Sword: punch +1');
  const far = bug(st, 'crawler', 1, 2), fl = bug(st, 'dart', 0, 3, { hp: 1 });
  ok(BL.legal(st, 0).some(a => a.kind === 'brawl' && a.mon === far.id), 'Grapple Cable: brawl reaches 1 space');
  st = play(st, { t: 'pilot', mech: 0, kind: 'missiles', mons: [far.id, fl.id] }); ok(!mon(st, far.id) && !mon(st, fl.id), 'Missile Pods hit two bugs');
  bug(st, 'razor', 0, 2); bug(st, 'razor', 0, 2); const a0 = st.mechs[0].armor; st = endTurn(st); ok(st.mechs[0].armor === a0 - 1, 'Energy Shield ignores the first point each Hive turn');
  const p2 = { id: 0, armor: 6, gear: ['plate'] }; ok(BL.maxArmor(p2) === 8, 'Reinforced Plating: max armour +2');
}
// ---------- raids ----------
function raidState() { const st = fresh(); st.breach = 1; st.mechs[0].s = 3; st.mechs[0].r = 0; return st; }
{
  let st = fresh(); st.mechs[0].s = 3; st.mechs[0].r = 0;
  ok(!BL.legal(st, 0).some(a => a.kind === 'dive'), 'no dive until a boss is beaten');
  st.breach = 1; ok(BL.legal(st, 0).some(a => a.kind === 'dive' && a.mech === 0), 'a boss down opens the rift: a mech in the Deep can dive');
  bug(st, 'crawler', 3, 0); ok(!BL.legal(st, 0).some(a => a.kind === 'dive'), '...not with a bug in its space');
  st = fresh(); const b = boss(st, 'brood', 2, 2, { hp: 1 }); st.mechs[0].s = 2; st.mechs[0].r = 2; st = play(st, { t: 'pilot', mech: 0, kind: 'brawl', mon: b.id });
  ok(st.breach === 1, 'killing a boss opens the rift for one raid');
}
{
  let st = raidState(); st = play(st, { t: 'pilot', mech: 0, kind: 'dive' });
  ok(st.raid && st.mechs[0].diving && BL.actor(st) === 2 && st.turn.step === 'raidHive' && st.breach === 0, 'the dive: the Hive picks a defence first');
  ok(BL.legal(st, 2).length === 4, 'four defences');
  st = BL.apply(st, 2, { t: 'defend', d: 'claw' }); ok(BL.actor(st) === 0 && st.turn.step === 'raid', 'then the diver shoots');
  const v = BL.view(st, 0); ok(v.raid.def === 'hidden', 'the defence stays secret from the defenders');
  const a0 = st.mechs[0].armor; st = BL.apply(st, 0, { t: 'shot', part: 'wp0' });
  ok(st.mother.wp[0].plates === 0 && st.mother.wp[0].hp === 0 && st.mother.wp[1].plates === 0, 'a strike (punch + 1 = 3) breaks the plate and claw, and carries on to the next claw');
  ok(st.mechs[0].armor === a0 - 2 && st.raid.way === 1 && st.turn.step === 'raidGo', 'Claw: 2 after the shot; the way out closes 1');
  st = BL.apply(st, 0, { t: 'stay' }); ok(st.turn.step === 'raidHive' && st.raid.round === 2, 'greed: another round');
  st = BL.apply(st, 2, { t: 'defend', d: 'seal' }); st = BL.apply(st, 0, { t: 'shot', part: 'wp1' }); ok(st.raid.way === 4, 'Seal closes the way out by 3');
  const a1 = st.mechs[0].armor; st = BL.apply(st, 0, { t: 'rise' }); ok(!st.raid && st.mechs[0].armor === a1 - 2 && !st.mechs[0].diving && st.mechs[0].r === 0 && st.hive.ret === 1, 'coming up at way 4 costs 2; back in the Deep; the Hive earns a retaliation');
  ok((st.turn.step === 'act' || st.turn.step === 'level') && BL.actor(st) === 0, 'the turn goes on (a level-up first if the raid earned one)');
}
{
  let st = raidState(); st.mechs[0].gear = ['core']; st.mechs[0].id = 0; give(st, 0, cardOf('plasma'));
  st = play(st, { t: 'pilot', mech: 0, kind: 'dive' }); st = BL.apply(st, 2, { t: 'defend', d: 'harden' });
  st = BL.apply(st, 0, { t: 'shot', part: 'wp2', card: cardOf('plasma') }); ok(st.mother.wp[2].hp === 0 && st.mother.wp[2].plates === 0, 'Harden regrows a plate first; Plasma with the Overcharge Core punches through');
}
{
  let st = raidState(); st.mother.wp.forEach(w => { w.plates = 0; w.hp = 0; }); st.mother.wp[1].hp = 1;
  st = play(st, { t: 'pilot', mech: 0, kind: 'dive' }); st = BL.apply(st, 2, { t: 'defend', d: 'brood' }); st = BL.apply(st, 0, { t: 'shot', part: 'wp1' });
  ok(st.mother.phase === 2 && st.mother.guards === BL.MOTHER.guards + 2 && st.hive.offer, 'phase 2: the brood heart; guards; the Hive evolves; Brood adds two guards');
  ok(BL.motherParts(st)[0] === 'guard', 'guards must die before the heart');
}
{
  let st = raidState(); Object.assign(st.mother, { phase: 3, core: 1 });
  st = play(st, { t: 'pilot', mech: 0, kind: 'dive' }); st = BL.apply(st, 2, { t: 'defend', d: 'claw' }); st = BL.apply(st, 0, { t: 'shot', part: 'core' });
  ok(st.phase === 'over' && st.winner === 'def' && st.why === 'mother', 'killing the core seals the rift: the defenders win');
}
{
  let st = raidState(); st.mechs[0].armor = 2; st = play(st, { t: 'pilot', mech: 0, kind: 'dive' }); st = BL.apply(st, 2, { t: 'defend', d: 'claw' }); st = BL.apply(st, 0, { t: 'shot', part: 'wp0' });
  ok(!st.raid && st.mechs[0].down && st.mechs[0].r === 4 && !st.mechs[0].diving, 'a diver wrecked below is hauled up to a dock');
}
// ---------- the Hive's turn ----------
{
  let st = fresh(); st = endTurn(st);
  ok(st.turn.side === 'hive' && st.turn.step === 'hive' && st.hive.hand.length === BL.hiveHand(st), 'the Hive draws up to its hand');
  ok(!BL.legal(st, 2).some(a => a.t === 'hiveEnd'), 'it must play its quota');
  let k = 0; while (st.turn.side === 'hive' && k++ < 10) { const L = BL.legal(st, 2); const a = L.find(x => x.t === 'spawn' && x.sector === 0) || L.find(x => x.t === 'spawn') || L.find(x => x.t === 'event') || L.find(x => x.t === 'hiveEnd'); if (a.t === 'hiveEnd') break; st = BL.apply(st, 2, a); }
  ok(st.hive.played === BL.quota(st) && BL.legal(st, 2).every(a => a.t === 'hiveEnd' || a.t === 'retaliate'), 'then nothing more (exactly the quota)');
  ok((st.hive.perSector[0] || 0) <= 2, 'at most 2 new bugs a sector');
  st = BL.apply(st, 2, { t: 'hiveEnd' }); ok(st.turn.side === 'def' && st.turn.pid === 1, 'then the next defender');
}
{
  let st = fresh(); st.hive.ret = 1; st = endTurn(st); const n0 = st.mons.length; st = BL.apply(st, 2, { t: 'retaliate', sector: 4 });
  ok(st.mons.length === n0 + 3 && st.hive.ret === 0, 'retaliation: three crawlers erupt');
}
{
  let st = fresh(); for (let i = 0; i < 8; i++) bug(st, 'crawler', i % 6, 2, { hp: 1 });
  const h = cardOf('wing', null, 0);
  for (const m of st.mons.slice()) { if (BL.colOf(m.s) !== 0) continue; give(st, 0, h); st = play(st, { t: 'play', card: h, mon: m.id }); }
  st.hive.biomass = 7; give(st, 0, cardOf('wing', null, 1)); const m2 = st.mons.find(m => BL.colOf(m.s) === 1); st = play(st, { t: 'play', card: cardOf('wing', null, 1), mon: m2.id });
  ok(st.hive.offer && st.hive.offer.length === 3, 'biomass: the Hive evolves at 8');
  st = endTurn(st); ok(st.turn.step === 'evolve', 'it picks at the start of its turn');
  const e = st.hive.offer[0]; st = BL.apply(st, 2, { t: 'evolve', evo: e }); ok(st.hive.evo.includes(e) && st.turn.step === 'hive', 'evolution kept');
}
{
  // a boss drawn is announced and must come up the next Hive turn
  let st = fresh(); const bi = st.hive.deck.findIndex(id => st.hc[id].k === 'boss'); const [bid] = st.hive.deck.splice(bi, 1); st.hive.deck.unshift(bid);
  st = endTurn(st); ok(st.hive.incoming.length === 1 && st.fxq.some(f => f.kind === 'flare'), 'drawing a boss flares the rift for everyone');
  ok(!BL.legal(st, 2).some(a => a.t === 'boss'), '...it comes up next Hive turn, not now');
  while (st.turn.side === 'hive') { const a = Bots.botAction(st, 2); st = BL.apply(st, 2, a); }
  st = endTurn(st); ok(BL.legal(st, 2).every(a => a.t === 'boss'), 'next Hive turn the boss must come up');
}
// ---------- endings ----------
{
  let st = fresh(); st.cities = [0, 0, 0, 0, 0, 1]; st.walls[5] = 0; st.mechs.forEach(mc => { mc.r = 0; mc.s = 1; }); bug(st, 'shell', 5, 3, { hp: 3 });
  st.cities[5] = 1; st = endTurn(st); ok(st.phase === 'over' && st.winner === 'hive' && st.why === 'cities', 'the last city falls: the Hive wins');
}
// ---------- determinism and legality ----------
{
  const run = () => { let st = BL.newGame({ seed: 99, players: [{ side: 'def', bot: true }, { side: 'def', bot: true }, { side: 'hive', bot: true }] }); for (let i = 0; i < 400 && st.phase === 'play'; i++) { const a = BL.actor(st); st = BL.apply(st, a, Bots.botAction(st, a)); } st.gid = ''; return JSON.stringify(st); };
  ok(run() === run(), 'same seed, same actions: the same game');
}
{
  let bad = 0, checked = 0;
  for (let g = 0; g < 12; g++) {
    let st = BL.newGame({ seed: 500 + g, players: [{ side: 'def', bot: true }, { side: 'def', bot: true }, { side: 'hive', bot: true }] });
    for (let i = 0; i < 600 && st.phase === 'play'; i++) {
      const a = BL.actor(st), L = BL.legal(st, a);
      for (const x of L.slice(0, 60)) { checked++; if (BL.check(st, a, x)) bad++; }
      for (const p of st.players) if (p.id !== a && BL.legal(st, p.id).length) bad++;
      st = BL.apply(st, a, Bots.botAction(st, a));
    }
  }
  ok(!bad, `every legal() action passes check(), and only the actor has actions (${checked} checked, ${bad} bad)`);
}
console.log(`${n - fails}/${n} rules checks passed`);
process.exit(fails ? 1 : 0);
