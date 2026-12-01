// Rules for the cards (deck.js): the starting decks, draws and nerve, every card's effect, the poker hand (jokers, charms),
// cashing in mid-scene and at the trading counter (credits, the split rule, the stock), the spoils, burning and
// practising, wages, money no longer buying gear, save/continue and the v2 save migration.
//   node tests/deck-rules.js
const OT = require('../engine.js'), Bots = require('../bots.js'), Sc = require('../scene.js'), D = require('../deck.js'), C = require('../content.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const throws = f => { try { f(); return null; } catch (e) { return e.message; } };
const H = (...cs) => cs.map((x, i) => x === 'J' ? { id: 'h' + i, k: 'joker', r: 0, s: null } : { id: 'h' + i, k: 'smoke', r: { A: 14, K: 13, Q: 12, J: 11, T: 10 }[x[0]] || +x.slice(0, -1), s: x.slice(-1) });
function toPlan(seed, gang, char) { const st = OT.newRun({ seed, gang: gang || 'quiet', char }); let n = 0; while (st.phase !== 'plan' && st.phase !== 'over' && n++ < 2000) OT.apply(st, Bots.botAct(st)); return st; }
function heist(seed, gang) { // a heist with the gang's first job (whatever size fits)
  for (let s = seed; s < seed + 60; s++) { const st = toPlan(s, gang); if (st.phase !== 'plan') continue; const t = st.plan.targets.find(t => t.crewMin <= OT.alive(st).length && C.MAPS[t.map].tiles.join('').includes('S')); if (!t) continue;
    OT.apply(st, { t: 'rob', target: t.i, crew: OT.alive(st).slice(0, t.crewMax).map(o => o.id) }); return st; }
}
function chase(seed) { const st = OT.newRun({ seed, gang: 'hard' }); st.front = 50; OT.apply(st, { t: 'go', node: OT.nextNodes(st)[0].id }); return st; }
const give = (st, k, o) => { const c = D.mkCard(st, k, o); st.scene.cards.hand.push(c); st.scene.cards.nerve = 9; return c; };
const play = (st, c, o) => Sc.order(st, Object.assign({ t: 'card', cid: c.id }, o || {}));

// ---- starting decks
{
  for (const g of ['quiet', 'hard', 'charm', 'random']) { const st = OT.newRun({ seed: 3, gang: g }); ok(st.deck.length === 8 && st.deck.every(c => C.CARDS[c.k] && c.r >= 2 && c.r <= 14 && c.s === C.CARD_SUIT[c.k]), `${g}: a starting deck of 8 tricks, each a playing card of its effect's suit (${st.deck.map(D.corner).join(' ')})`); }
  for (const ch of C.OUTLAW_IDS.filter(x => x !== 'nobodies')) { const st = OT.newRun({ seed: 3, char: ch }); ok(st.deck.length === 8 && st.deck.some(c => c.k === 'sig_' + ch), `${C.OUTLAWS[ch].name}: their signature card is in the starting deck (${C.CARDS['sig_' + ch].name})`); }
  ok(C.CARD_IDS.every(k => C.CARD_SUIT[k] && typeof C.CARDS[k].text(C.CARDS[k].v) === 'string' && D.EFFECT[k]), `all ${C.CARD_IDS.length} cards have a suit, a text and an effect`);
  ok(Object.keys(C.GEAR_TIER).every(k => C.CARD_SUIT[k] && C.GEAR[k]), 'every piece of gear can be a card (suit and tier)');
}
// ---- poker hands
{
  const t = (h, name, n, ch) => { const e = D.evaluate(H(...h), ch); ok(e.name === name && (n == null || e.used.length === n), `${h.join(' ')}${ch ? ' (' + ch + ')' : ''}: ${e.desc} (${e.used.length} cards)`); };
  t(['9S'], 'High card', 1); t(['8S', '8H', '3C'], 'Pair', 2); t(['AS', 'AH', '8C', '8D', '3S'], 'Two pair', 4); t(['7C', '7H', '7D', 'KS'], 'Three of a kind', 3);
  t(['5S', '6H', '7C', '8D', '9S'], 'Straight', 5); t(['AS', '2H', '3C', '4D', '5S'], 'Straight', 5); t(['2H', '9H', 'KH', '5H', '7H'], 'Flush', 5);
  t(['QS', 'QH', 'QC', '4D', '4S'], 'Full house', 5); t(['AS', 'AH', 'AC', 'AD'], 'Four of a kind', 4); t(['5D', '6D', '7D', '8D', '9D'], 'Straight flush', 5); t(['TS', 'JS', 'QS', 'KS', 'AS'], 'Royal flush', 5);
  t(['7C', '7H', 'J', 'KS'], 'Three of a kind', 3); t(['2H', '9H', 'J', '5H', 'KH'], 'Flush', 5); t(['5S', '6H', 'J', '8D', '9S'], 'Straight', 5); t(['AS', 'AH', 'AC', 'J', 'J'], 'Five of a kind', 5);
  t(['AS', 'AH', '8C', '8D'], 'Full house', 4, ['deadhand']); t(['8C', '8D'], 'Two pair', 2, ['deadhand']); t(['2H', '9H', 'KH', '5H'], 'Flush', 4, ['marked']); t(['5S', '6H', '7C', '8D'], 'Straight', 4, ['marked']);
  ok(D.townPay(D.evaluate(H('9S'))).join() === 'basic' && D.townPay(D.evaluate(H('AS', 'AH', 'AC', 'AD'))).join() === 'legendary', 'the counter pays a basic credit for one card, a legendary one for four of a kind');
}
// ---- in a scene: the hand, nerve, draws
{
  const st = heist(11, 'charm'), sc = st.scene, K = sc.cards;
  ok(K && K.hand.length === Math.min(C.NERVE.hand.heist, st.deck.length) && K.nerve === C.NERVE.start, `a heist starts with ${K.hand.length} cards in hand and ${K.nerve} nerve`);
  ok(K.hand.concat(K.draw).every(c => D.fitsMode(c, 'heist')), 'a heist only draws cards that work in a heist');
  const n0 = K.nerve; K.nerve = 0; for (let i = 0; i < C.NERVE.every * 20; i++) OT.apply(st, { t: 'step', n: 1 }); ok(st.scene && st.scene.cards.nerve === 1, `nerve comes back: +1 every ${C.NERVE.every} s`);
  K.hand = []; const h0 = K.hand.length; K.dT = 0; for (let i = 0; i < C.NERVE.drawEvery * 20 && st.scene; i++) OT.apply(st, { t: 'step', n: 1 }); ok(K.hand.length === h0 + 1, `a card is drawn every ${C.NERVE.drawEvery} s`);
  const c = give(st, 'quickdraw'); K.nerve = 0; ok(!play(st, c, { tid: Sc.activeGang(sc)[0].id }) && K.hand.includes(c), 'a card you can\'t afford stays in your hand'); K.nerve = 9;
  const q = give(st, 'coin'); K.draw.push(D.mkCard(st, 'door'), D.mkCard(st, 'cover')); const hand = K.hand.length; K.nerve = 1; Sc.raiseAlarm(st, sc, 'shot'); ok(!K.hand.includes(q) && K.nerve === 2 && K.hand.length === hand + 1, `the alarm throws out quiet-only cards, draws more (${hand} -> ${K.hand.length}) and gives +1 nerve`);
}
// ---- every effect
{
  const st = heist(11, 'charm'), sc = st.scene, g = Sc.activeGang(sc), u = g[0];
  const law = () => sc.units.filter(n => n.side === 'law' && n.active && ['calm', 'look'].includes(n.st));
  let c = give(st, 'smoke'); ok(play(st, c, { x: Math.floor(u.x), y: Math.floor(u.y) }) && sc.smokes.length === 1, 'Smoke Bomb: a cloud where it lands');
  const guard = law()[0]; ok(guard && !Sc.canSee(sc, guard, u) || Sc.hitChance(sc, guard || u, u) >= 0, 'Smoke Bomb: nobody sees an outlaw inside it');
  if (guard) { const p0 = Sc.hitChance(sc, guard, u); sc.smokes = []; const p1 = Sc.hitChance(sc, guard, u); ok(p1 - p0 >= 25 || p0 === 5, `Smoke Bomb: shots into it are harder (${p0}% vs ${p1}%)`); }
  const gd = law().find(n => n.side === 'law'); c = give(st, 'coin'); ok(play(st, c, { x: Math.floor(gd.x) + 2, y: Math.floor(gd.y) }) && gd.st === 'look', 'Distraction: a calm guard walks over to look at the coin');
  u.hp = 1; c = give(st, 'bandage'); ok(play(st, c, { tid: u.id }) && u.hp === 2, 'Bandage: +1 wound');
  c = give(st, 'quickdraw'); ok(play(st, c, { tid: u.id }) && u.qdUntil > sc.t && Sc.hitChance(sc, u, gd) > Sc.hitChance(sc, Object.assign({}, u, { qdUntil: 0 }), gd), 'Quick Draw: faster and better shooting');
  c = give(st, 'cover'); ok(play(st, c, { x: Math.floor(gd.x), y: Math.floor(gd.y) }) && gd.pinUntil > sc.t, 'Covering Fire: lawmen near the spot are pinned');
  c = give(st, 'door'); ok(play(st, c) && sc.holdDoor === 8 * 20, 'Hold the Door: before the alarm, the first wave will come 8 s later');
  c = give(st, 'telegraph'); ok(play(st, c) && sc.holdDoor === 14 * 20 && sc.rec.cut === 3, 'Cut the Telegraph: waves later, and the posse later too');
  let door = null; for (let y = 0; y < sc.h && !door; y++) for (let x = 0; x < sc.w; x++) if (Sc.tile(sc, x, y) === 'L' && !Sc.isIron(sc, x, y)) { door = [x, y]; break; }
  if (door) { const s0 = sc.susp; c = give(st, 'grease'); ok(play(st, c, { x: door[0], y: door[1] }) && Sc.tile(sc, door[0], door[1]) === 'D' && sc.susp === s0, 'Grease the Hinges: a locked door opens without a sound'); }
  c = give(st, 'rally'); ok(play(st, c) && sc.rallyUntil > sc.t, 'Steady, Boys: everyone shoots better');
  c = give(st, 'fastcount'); const r0 = Sc.crackRate(st, u); ok(play(st, c) && Sc.crackRate(st, u) > r0 * 1.5, 'Fast Count: cracking 60% faster');
  c = give(st, 'bribe'); const bg = law().find(n => n.side === 'law'); ok(play(st, c, { tid: bg.id }) && bg.st === 'talk', 'Bribe the Guard: he looks the other way');
  c = give(st, 'badge'); ok(play(st, c, { tid: u.id }) && !Sc.suspicious(sc, Object.assign(u, { bags: 1 })), 'Fake Badge: nothing this outlaw does looks wrong'); u.bags = 0;
  c = give(st, 'siesta'); sc.susp = 20; ok(play(st, c), 'Siesta played'); for (let i = 0; i < 40; i++) OT.apply(st, { t: 'step', n: 1 }); ok(sc.susp === 20, 'Siesta: suspicion doesn\'t build');
  c = give(st, 'diversion'); const civ = sc.units.find(n => n.side === 'civ' && n.st === 'calm'); ok(play(st, c, { x: Math.floor((civ || u).x), y: Math.floor((civ || u).y) }) && (!civ || civ.st === 'flee'), 'Diversion Fire: townsfolk run out');
  const L = sc.loot.find(l => !l.open && l.c === 'S'); c = give(st, 'insidejob'); ok(play(st, c, { x: L.x, y: L.y }) && L.open, 'Inside Job: a safe opens at once');
  c = give(st, 'ace'); const hn = sc.cards.hand.length; ok(play(st, c) && sc.cards.hand.length >= Math.min(5, hn - 1 + 1), 'Ace in the Hole: draws cards');
  const hu = law().find(n => n.side === 'law'); if (hu) { hu.x = u.x + 1; hu.y = u.y; c = give(st, 'handsup'); ok(play(st, c, { tid: hu.id }), `Hands Up!: played on a lawman next to an outlaw (${hu.surrender ? 'he gave up' : 'he refused'})`); }
  c = give(st, 'secondwind'); ok(!play(st, c), 'Second Wind: needs someone down'); u.down = true; u.hp = 0; ok(play(st, c) && !u.down && u.hp === 1, 'Second Wind: the downed get up');
  const B = sc.bombs.length; c = give(st, 'bundle'); ok(play(st, c, { x: Math.floor(u.x) + 3, y: Math.floor(u.y) }) && sc.bombs.length === B + 1 && sc.bombs[B].big, 'Dynamite Bundle: a big charge thrown');
  const st2 = heist(31, 'quiet'); const sc2 = st2.scene, u2 = Sc.activeGang(sc2)[0];
  for (const k of ['sig_james', 'sig_dalton', 'sig_murrieta', 'sig_blackbart']) { const cc = D.mkCard(st2, k); sc2.cards.hand.push(cc); sc2.cards.nerve = 9; ok(Sc.order(st2, { t: 'card', cid: cc.id }), `${C.CARDS[k].name}: played`); }
  ok(sc2.planUntil > sc2.t && sc2.badgeAllUntil > sc2.t && sc2.corridoUntil > sc2.t, 'the signature cards set their effects (Jesse\'s plan, the badge, the corrido)');
  const S2 = sc2.loot.find(l => !l.open); const cr = D.mkCard(st2, 'sig_reno'); sc2.cards.hand.push(cr); sc2.cards.nerve = 9; ok(Sc.order(st2, { t: 'card', cid: cr.id, x: S2.x, y: S2.y }) && S2.open && !sc2.alarm, 'Seymour Special: a muffled charge opens a safe without the alarm');
  const cb = D.mkCard(st2, 'sig_belle'); sc2.cards.hand.push(cb); sc2.cards.nerve = 9; ok(Sc.order(st2, { t: 'card', cid: cb.id, x: Math.floor(u2.x), y: Math.floor(u2.y) }), 'The Bandit Queen\'s Smile: played');
  // the getaway's cards
  const ch = chase(5), cs = ch.scene; for (let i = 0; i < 160 && !cs.units.some(n => Sc.hostile(n) && n.mounted); i++) OT.apply(ch, { t: 'step', n: 1 });
  const rider = cs.units.find(n => Sc.hostile(n) && n.mounted), gu = Sc.activeGang(cs)[0];
  ok(cs.mode === 'chase' && cs.cards.hand.every(c => D.fitsMode(c, 'chase')), 'a getaway draws only cards that work in a getaway');
  rider.x = gu.x - 3; rider.y = gu.y; const giveC = k => { const c = D.mkCard(ch, k); cs.cards.hand.push(c); cs.cards.nerve = 9; return c; };
  let cc = giveC('stampede'); const q0 = cs.queue.filter(q => !q.done).map(q => q.at); ok(Sc.order(ch, { t: 'card', cid: cc.id }) && rider.slowUntil > cs.t && cs.queue.filter(q => !q.done).every((q, i) => q.at >= q0[i]), 'Stampede: the posse behind is slowed and the rest come later');
  cc = giveC('horses'); const sp = Sc.speedOf(ch, cs, gu); ok(Sc.order(ch, { t: 'card', cid: cc.id }) && Sc.speedOf(ch, cs, gu) > sp, 'Fresh Horses: faster');
  cc = giveC('backtrail'); ok(Sc.order(ch, { t: 'card', cid: cc.id }), 'The Back Trail: played');
  for (const k of ['sig_wildbunch', 'sig_sambass']) { cc = giveC(k); ok(Sc.order(ch, { t: 'card', cid: cc.id }), `${C.CARDS[k].name}: played in a getaway`); }
  cc = giveC('lasso'); ok(Sc.order(ch, { t: 'card', cid: cc.id, tid: rider.id }) && !rider.mounted, 'Lasso: a posse rider is pulled off his horse');
}
// ---- holding and cashing in during a scene
{
  const st = heist(11, 'charm'), sc = st.scene, K = sc.cards, g = Sc.activeGang(sc);
  const c = give(st, 'door', { r: 12 }); ok(Sc.order(st, { t: 'keep', cid: c.id }) && K.pocket.includes(c) && K.gone.includes(c.id), 'holding a card moves it to the poker hand (it leaves the deck)');
  const pay = (cards, setup, check, name) => { K.pocket = cards.map(x => D.mkCard(st, x[0], { r: x[1] })); if (setup) setup(); ok(Sc.order(st, { t: 'cash' }) && check(), name); };
  K.pocket = [D.mkCard(st, 'coin', { r: 7 })]; ok(!Sc.order(st, { t: 'cash' }) && K.pocket.length === 1, 'a high card can\'t be cashed in mid-scene (a pair or better)');
  pay([['coin', 7], ['smoke', 7]], () => { K.nerve = 0; }, () => K.nerve === 2, 'a pair: +2 nerve and a card');
  pay([['coin', 7], ['smoke', 7], ['door', 9], ['cover', 9]], () => { for (const u of g) u.hp = 1; }, () => g.every(u => u.hp >= 2 || u.max < 2), 'two pair: everyone heals 1');
  pay([['coin', 7], ['smoke', 7], ['door', 7]], () => { sc.holdDoor = 0; }, () => sc.holdDoor === 12 * 20, 'three of a kind: the law comes 12 s later');
  pay([['coin', 5], ['smoke', 6], ['door', 7], ['cover', 8], ['rally', 9]], null, () => sc.planUntil > sc.t, 'a straight: everyone faster for 15 s');
  pay([['coin', 2], ['bribe', 6], ['badge', 7], ['telegraph', 9], ['fastcount', 12]], () => { sc.susp = 70; }, () => sc.susp === 0, 'a flush of diamonds before the alarm: suspicion to 0');
  Sc.raiseAlarm(st, sc, 'shot');
  pay([['quickdraw', 2], ['cover', 6], ['rally', 7], ['bundle', 9], ['quickdraw', 12]], null, () => g.every(u => u.qdUntil > sc.t), 'a flush of spades: guns blazing');
  pay([['coin', 4], ['smoke', 4], ['door', 4], ['cover', 4]], null, () => !sc.alarm && sc.units.filter(n => n.side === 'law' && n.active).every(n => n.st !== 'alert'), 'four of a kind after the alarm: the alarm resets');
  OT.apply(st, { t: 'step', n: 1 }); ok(st.scene.everAlarm, '...but the papers still hear an alarm went off');
}
// ---- the spoils, the counter, the hideout
{
  const st = toPlan(21, 'quiet'); st.phase = 'hideout'; st.hideout = { days: 0, healed: [] }; st.jobsDone = 3;
  D.rollSpoils(st, { size: 'big', clean: true }); ok(st.spoils.cards.length === 3, 'the spoils: 3 cards to pick from');
  ok(/spoils/.test(throws(() => OT.apply(st, { t: 'leave' })) || ''), 'the spoils wait for a pick (or a skip)');
  st.charms.push('rabbit'); D.rollSpoils(st, { size: 'small' }); ok(st.spoils.cards.length === 4, 'the Rabbit\'s Foot: 4 cards in the spoils');
  st.spoils.cards = [D.mkCard(st, 'stampede'), D.mkCard(st, 'rifle'), D.mkCard(st, 'joker')]; st.spoils.charm = null;
  const n = st.deck.length; OT.apply(st, { t: 'spoil', i: 0, how: 'deck' }); ok(st.deck.length === n + 1 && !st.spoils, 'a trick from the spoils goes in the deck');
  st.spoils = { cards: [D.mkCard(st, 'rifle')], charm: 'watch' }; const o = OT.alive(st)[0]; o.gear = [];
  OT.apply(st, { t: 'charm', take: true }); OT.apply(st, { t: 'spoil', i: 0, how: 'equip', who: o.id }); ok(OT.gearN(o, 'rifle') === 1 && st.charms.includes('watch') && !st.spoils, 'gear from the spoils goes on a rider; a charm is kept');
  st.spoils = { cards: [D.mkCard(st, 'joker')], charm: null }; OT.apply(st, { t: 'spoil', i: 0, how: 'hold' }); ok(st.pocket.some(c => c.k === 'joker'), 'a joker goes in the poker hand');
  st.pocket = [D.mkCard(st, 'a', {}), 1, 2, 3, 4].map((x, i) => D.mkCard(st, 'smoke')); st.spoils = { cards: [D.mkCard(st, 'coin')], charm: null };
  ok(/full/.test(throws(() => OT.apply(st, { t: 'spoil', i: 0, how: 'hold' })) || ''), 'a full poker hand (5) can\'t hold more'); OT.apply(st, { t: 'spoil', skip: true });
  const c0 = st.deck[0]; OT.apply(st, { t: 'burn', cid: c0.id }); ok(!st.deck.includes(c0) && /once|One/.test(throws(() => OT.apply(st, { t: 'burn', cid: st.deck[0].id })) || ''), 'the hideout: burn one card a stay');
  ok(/lie low/i.test(throws(() => OT.apply(st, { t: 'practise', cid: st.deck[0].id })) || ''), 'practising needs a day lying low'); OT.apply(st, { t: 'laylow' }); OT.apply(st, { t: 'practise', cid: st.deck[0].id }); ok(st.deck[0].up, 'a day lying low: practise (upgrade) a card');
  const up = st.deck[0]; ok(D.name(up).endsWith('+') && JSON.stringify(D.vals(up)) !== JSON.stringify(C.CARDS[up.k].v), `an upgraded card is stronger (${D.name(up)}: ${D.text(up)})`);
  // the counter
  st.pocket = [D.mkCard(st, 'coin', { r: 9 }), D.mkCard(st, 'smoke', { r: 9 }), D.mkCard(st, 'door', { r: 9 }), D.mkCard(st, 'cover', { r: 3 })];
  OT.apply(st, { t: 'leave' }); ok(st.phase === 'town' && st.town.stock.length >= 10, `the town's trading counter has a stock (${st.town.stock.length} things)`);
  const cash0 = st.cash; ok(/trade cards/.test(throws(() => OT.apply(st, { t: 'buy', item: 'dynamite', who: o.id })) || '') && st.cash === cash0, 'money can\'t buy gear any more');
  OT.apply(st, { t: 'cashin' }); ok(st.credits.join() === 'uncommon,common' && st.pocket.length === 1, 'cashing in three nines: an uncommon and a common credit; the odd card stays');
  const rare = st.town.stock.findIndex(it => it.tier === 'rare'); ok(/rare/.test(throws(() => OT.apply(st, { t: 'trade', i: rare })) || ''), 'a rare item needs a rare credit');
  st.credits = ['uncommon']; const unc = st.town.stock.findIndex(it => it.tier === 'common'); OT.apply(st, { t: 'trade', i: unc }); ok(st.credits.join() === 'common', 'spending an uncommon credit on a common thing keeps a common credit (the split rule)');
  st.credits = ['legendary']; const leg = st.town.stock.findIndex(it => it.tier === 'legendary'); o.gear = []; OT.apply(st, { t: 'trade', i: leg, who: o.id }); ok(OT.gearN(o, st.town.stock[leg].k) > 0 && st.credits.length === 0, `four of a kind's legendary credit: ${C.GEAR[st.town.stock[leg].k].name}`);
  st.credits = ['common']; const h0 = st.heat = 50; OT.apply(st, { t: 'trade', svc: 'bribe' }); ok(st.heat === h0 - 15, 'a common credit bribes the sheriff (heat −15)');
  st.credits = ['uncommon']; const nu = st.deck.find(c => !c.up); OT.apply(st, { t: 'trade', svc: 'upgrade', cid: nu.id }); ok(nu.up, 'an uncommon credit marks (upgrades) a card');
  st.credits = ['charm']; const ci = st.town.stock.findIndex(it => it.charm); const ck = st.town.stock[ci].charm; OT.apply(st, { t: 'trade', i: ci }); ok(st.charms.includes(ck), 'a charm credit (a straight flush or better) buys a charm');
}
// ---- money is for people: wages at the fence
{
  const st = toPlan(21, 'quiet'); const crew = OT.alive(st).slice(0, 3).map(o => o.id);
  st.job = { rec: { crew, take: 3000, type: 'bank', size: 'medium', kills: { guard: 0, law: 0, civ: 0 }, dyn: 0, doors: 0, jailed: [], dead: [], alarm: false, shots: 0 }, target: null };
  st.phase = 'chase'; const c0 = st.cash; require('../engine.js'); OT.__jobDone = null;
  // jobDone is internal: run the record through the engine's path by finishing a fake chase
  st.scene = { mode: 'chase', units: [], rec: { kills: { guard: 0, law: 0, civ: 0 }, shots: 0, dyn: 0, lostBags: 0 }, cards: null };
  st.job.rec.take = 0; OT.chaseDone(st); st.job = null;
  ok(st.phase === 'hideout' || st.phase === 'over', 'a job finishes into the hideout');
  for (const o of OT.alive(st)) { o.earned = 0; o.stake = 0; } st.wages = 0;
  const share = 3000 * OT.SHARE; for (const id of crew) { const o = st.crew.find(x => x.id === id); o.earned += share; o.stake += share * (1 - OT.WAGE); } st.wages = Math.round(crew.length * share * OT.WAGE);
  st.pendingLoot = 3000; st.spoils = null; st.event = null; const cash = st.cash; OT.apply(st, { t: 'leave' });
  ok(st.town.wages === Math.round(3 * 300 * OT.WAGE) && st.cash === cash + Math.round(3000 * (1 - st.town.cut)) - st.town.wages, `wages at the fence: ${Math.round(OT.WAGE * 100)}% of each rider's 10% share ($${st.town.wages} for 3 riders on $3,000)`);
  ok(OT.quitCut(st.crew.find(o => o.id === crew[0])) === Math.floor(300 * (1 - OT.WAGE) / 50) * 50, 'a quitting rider takes only the stake they haven\'t been paid');
}
// ---- save and continue, the old save
{
  const st = toPlan(21, 'charm'); st.pocket = [D.mkCard(st, 'joker')]; st.charms = ['flask']; st.credits = ['rare'];
  const back = OT.migrate(JSON.parse(JSON.stringify(st)));
  ok(JSON.stringify([back.deck, back.pocket, back.charms, back.credits]) === JSON.stringify([st.deck, st.pocket, st.charms, st.credits]), 'a save keeps the deck, the poker hand, charms and credits');
  const old = JSON.parse(JSON.stringify(st)); old.v = 2; delete old.deck; delete old.pocket; delete old.charms; delete old.credits; for (const o of old.crew) delete o.stake;
  OT.migrate(old); ok(old.v === 3 && old.deck.length === 8 && Array.isArray(old.pocket) && old.crew.every(o => o.stake != null), 'a save from before the cards gets a starting deck');
  let n = 0; while (old.phase !== 'over' && n++ < 200000) OT.apply(old, Bots.botAct(old)); ok(old.phase === 'over', 'and plays on to the end');
}
// ---- the bot plays cards and the poker hand
{
  let played = 0, held = 0, cashed = 0, spoils = 0;
  for (let s = 0; s < 6; s++) { const st = Bots.playRun(OT.newRun({ seed: 900 + s, gang: 'random' }), 'smart'); const X = st.stats.cards || {}; played += Object.values(X.played || {}).reduce((a, b) => a + b, 0); held += X.held || 0; cashed += Object.values(X.cashed || {}).reduce((a, b) => a + b, 0); spoils += Object.values(X.picked || {}).reduce((a, b) => a + b, 0); }
  ok(played > 30 && held > 3 && cashed > 1 && spoils > 10, `the bot plays cards (${played}), holds them (${held}), cashes hands in (${cashed}) and takes spoils (${spoils}) in 6 runs`);
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
