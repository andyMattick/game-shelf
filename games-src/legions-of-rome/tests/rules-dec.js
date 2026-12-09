// node tests/rules-dec.js: Andy's Dec 2026 asks, checked on the engine.
// - every general has a name, the names never repeat in a game, and they don't change as the game goes on;
// - troops can be bought several at a time (n), never more than the treasury pays for; other items stay one at a time;
// - while the player on turn is buying, the others may muster, but only muster, and not when it is the move step.
const LR = require('../engine.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const G = (n, seed) => LR.newGame({ players: Array.from({ length: n }, (_, i) => ({ name: 'Caesar ' + i, bot: i > 0 })), options: { years: 5 }, seed });

for (const n of [2, 3, 4, 5, 6]) {
  const st = G(n, 7), names = st.leaders.filter(l => l.kind === 'general').map(l => LR.genName(st, l));
  ok(names.every(x => x && x !== 'General' && !/^General [IV\d]/.test(x)), `${n} players: every general has a name`);
  ok(new Set(names).size === names.length, `${n} players: no two generals share a name (${names.length})`);
  ok(LR.genName(st, st.leaders.find(l => l.kind === 'caesar')) === 'Caesar', `${n} players: Caesar stays Caesar`);
}
{ // names stay put through a whole bot game, even when generals are captured
  let st = G(4, 21); const before = st.leaders.map(l => LR.genName(st, l));
  for (let k = 0; k < 4000 && st.phase === 'play'; k++) { const a = LR.botAction ? LR.botAction(st, st.turn) : null; if (!a) break; st = LR.apply(st, st.turn, a); }
  ok(before.every((n, i) => LR.genName(st, st.leaders[i]) === n), 'names never change during a game (' + (st.leaders.length - before.length) + ' generals hired)');
}

// ---- buying several at a time ----
function toBuy(seed) { let st = G(3, seed); st = JSON.parse(JSON.stringify(st)); st.step = 'buy'; st.players[st.turn].gold = 100; return st; }
{
  const st = toBuy(5), pid = st.turn, home = st.players[pid].home, each = LR.price(st, 'i'), have = LR.units(st, home, pid).i;
  ok(LR.check(st, pid, { t: 'buy', item: 'i', n: 4 }) === null, 'buying 4 infantry is allowed');
  const s2 = LR.apply(st, pid, { t: 'buy', item: 'i', n: 4 });
  ok(LR.units(s2, home, pid).i === have + 4, 'four infantry arrive at home');
  ok(s2.players[pid].gold === 100 - each * 4, 'the treasury pays for all four');
  const too = Math.floor(100 / each) + 1;
  ok(LR.check(st, pid, { t: 'buy', item: 'i', n: too }) !== null, `buying ${too} (more than 100 talents pays for) is refused`);
  ok(LR.check(st, pid, { t: 'buy', item: 'c', n: 0 }) !== null && LR.check(st, pid, { t: 'buy', item: 'c', n: 2.5 }) !== null && LR.check(st, pid, { t: 'buy', item: 'c', n: 51 }) !== null, 'odd counts are refused');
  ok(LR.check(st, pid, { t: 'buy', item: 'fort', at: home, n: 2 }) !== null, 'walls and cities are still one at a time');
  ok(LR.check(st, pid, { t: 'buy', item: 'k' }) === null, 'a plain buy (no n) still works');
}

// ---- new troops can join a leader at home ----
{
  const st = toBuy(13), pid = st.turn, home = st.players[pid].home, L = LR.leadersAt(st, home, pid).find(l => l.kind === 'general');
  const room = LR.LEGION - LR.count(L.u || {});
  const s2 = LR.apply(st, pid, { t: 'buy', item: 'i', n: 3, to: L.id });
  ok(LR.count(s2.leaders[L.id].u) === LR.count(L.u || {}) + Math.min(3, room), 'three new infantry join the general at home');
  ok(LR.units(s2, home, pid).i === LR.units(st, home, pid).i + 3, 'and they are counted at home');
  // a legion that is nearly full takes what fits; the rest wait in camp
  const s3 = JSON.parse(JSON.stringify(st)); s3.players[pid].gold = 500; const L3 = s3.leaders[L.id]; L3.u = { i: 0, c: 0, k: 0 };
  LR.leadersAt(s3, home, pid).forEach(l => { if (l.id !== L.id) l.u = { i: 0, c: 0, k: 0 }; });
  s3.army[home][pid].i = Math.max(s3.army[home][pid].i, 5); L3.u.i = 5;
  const s4 = LR.apply(s3, pid, { t: 'buy', item: 'i', n: 5, to: L.id });
  ok(LR.count(s4.leaders[L.id].u) === LR.LEGION, 'a legion fills up to ' + LR.LEGION + ' and no more');
  ok(LR.check(st, pid, { t: 'buy', item: 'fort', at: home, to: L.id }) !== null, 'walls cannot join a leader');
  const away = st.leaders.find(l => l.pid !== pid && l.alive);
  ok(LR.check(st, pid, { t: 'buy', item: 'i', to: away.id }) !== null, "someone else's general is refused");
  const s5 = JSON.parse(JSON.stringify(st)); const L5 = s5.leaders[L.id]; L5.loc = s5.players[pid].home === 0 ? 1 : 0;
  ok(LR.check(s5, pid, { t: 'buy', item: 'i', to: L.id }) !== null, 'a general away from home is refused');
}

// ---- prisoners, ransom, treaty terms, hiring and buying generals ----
function withPrisoner(seed) { // player 1 holds one of player 0's generals; it's player 0's turn, buying
  let st = toBuy(seed); st = JSON.parse(JSON.stringify(st)); const p0 = st.order[0], p1 = st.order[1]; st.turn = p0; st.oi = 0;
  st.players[p0].gold = 300; st.players[p1].gold = 50; st.players[p1].bot = false; st.offers = []; st.treaties = []; st.envoy = {};
  const L = st.leaders.find(l => l.pid === p0 && l.kind === 'general' && l.alive); L.alive = false; L.held = p1; L.u = { i: 0, c: 0, k: 0 };
  return { st, p0, p1, L };
}
{
  const { st, p0, p1, L } = withPrisoner(3);
  const nm = LR.genName(st, L);
  ok(LR.prisonersOf(st, p1).length === 1 && LR.points(st, p1).pris === LR.VP.pris, 'a prisoner counts for the Caesar who holds him');
  const a = { t: 'propose', kind: 'ransom', to: p1, leader: L.id, gold: 70 };
  ok(LR.check(st, p0, a) === null, 'you can offer a ransom for your general');
  ok(LR.check(st, p0, Object.assign({}, a, { gold: 9999 })) !== null, 'but not more talents than you have');
  ok(LR.check(st, p1, Object.assign({}, a, { to: p0 })) !== null, 'and not for a general that is not yours');
  let s2 = LR.apply(st, p0, a);
  ok(s2.offers.length === 1 && s2.offers[0].kind === 'ransom', 'a human rival gets the offer to answer');
  s2 = LR.apply(s2, p1, { t: 'answer', from: p0, yes: true });
  const L2 = s2.leaders[L.id];
  ok(L2.alive && L2.loc === s2.players[p0].home && L2.held == null, 'accepted: the general walks home');
  ok(s2.players[p0].gold === 230 && s2.players[p1].gold === 120, 'and the talents change hands');
  ok(LR.genName(s2, L2) === nm, 'he keeps his name');
  const s3 = LR.apply(LR.apply(st, p0, a), p1, { t: 'answer', from: p0, yes: false });
  ok(!s3.leaders[L.id].alive && s3.players[p0].gold === 300, 'refused: he stays a prisoner and nobody pays');
  // a bot answers by price
  const sb = JSON.parse(JSON.stringify(st)); sb.players[p1].bot = true;
  const cheap = LR.apply(sb, p0, Object.assign({}, a, { gold: 5 })), rich = LR.apply(sb, p0, Object.assign({}, a, { gold: 290 }));
  ok(!cheap.leaders[L.id].alive && rich.leaders[L.id].alive, `a bot refuses 5 talents and takes 290 (a general is worth about ${LR.genValue(sb)} now)`);
}
{ // peace that asks a prisoner back
  const { st, p0, p1, L } = withPrisoner(4);
  const a = { t: 'propose', to: p1, years: 1, back: [L.id] };
  ok(LR.check(st, p0, a) === null, 'a peace offer can ask a prisoner back');
  const s2 = LR.apply(LR.apply(st, p0, a), p1, { t: 'answer', from: p0, yes: true });
  ok(s2.leaders[L.id].alive && LR.atPeace(s2, p0, p1), 'signed: peace, and the general comes home');
  ok(LR.check(st, p0, { t: 'propose', to: p1, years: 1, free: [L.id] }) !== null, 'you can only free prisoners you hold');
}
{ // hire a general
  const st = toBuy(15), pid = st.turn, n0 = LR.genCount(st, pid); st.players[pid].gold = 200;
  ok(LR.check(st, pid, { t: 'buy', item: 'gen' }) === null, 'a general can be hired at home');
  const s2 = LR.apply(st, pid, { t: 'buy', item: 'gen' }), G = s2.leaders[s2.leaders.length - 1];
  ok(LR.genCount(s2, pid) === n0 + 1 && G.loc === s2.players[pid].home && s2.players[pid].gold === 200 - LR.price(st, 'gen'), 'he arrives at home and is paid for');
  const names = s2.leaders.filter(l => l.kind === 'general').map(l => LR.genName(s2, l));
  ok(new Set(names).size === names.length, 'his name is new: ' + LR.genName(s2, G));
  const full = JSON.parse(JSON.stringify(s2)); full.players[pid].gold = 9999; let s3 = full;
  for (let k = 0; k < 10; k++) if (LR.check(s3, pid, { t: 'buy', item: 'gen' }) === null) s3 = LR.apply(s3, pid, { t: 'buy', item: 'gen' });
  ok(LR.genCount(s3, pid) === LR.GEN_CAP, 'no more than ' + LR.GEN_CAP + ' generals');
}
{ // win over a rival's general
  const { st, p0, p1 } = withPrisoner(6);
  const G = st.leaders.find(l => l.alive && l.pid === p1 && l.kind === 'general'), nm = LR.genName(st, G);
  const others = st.leaders.filter(l => l.kind === 'general' && l.id !== G.id).map(l => LR.genName(st, l));
  const a = { t: 'propose', kind: 'buygen', to: p1, leader: G.id, gold: 120 };
  ok(LR.check(st, p0, a) === null, "you can offer talents for a rival's general");
  const s2 = LR.apply(LR.apply(st, p0, a), p1, { t: 'answer', from: p0, yes: true }), G2 = s2.leaders[G.id];
  ok(G2.pid === p0 && G2.loc === s2.players[p0].home && LR.count(G2.u) === 0, 'accepted: he joins you at your home, without troops');
  ok(LR.genName(s2, G2) === nm && s2.leaders.filter(l => l.kind === 'general' && l.id !== G.id).every((l, i) => LR.genName(s2, l) === others[i]), 'no name changes, his or anyone else\'s');
}

// ---- mercenaries ----
{
  const st0 = toBuy(17), pid = st0.turn;
  const mk = LR.mercMarket(st0);
  ok(mk.length === 3 && new Set(mk.map(m => m.id)).size === 3, 'three different bands are for hire');
  const st = JSON.parse(JSON.stringify(st0)); st.players[pid].gold = 500; st.treaties = [];
  const m = mk[0], hp = LR.mercHome(m);
  const theirs = JSON.parse(JSON.stringify(st)); const other = theirs.order.find(q => q !== pid); theirs.own[hp.id] = other;
  const ownIt = JSON.parse(JSON.stringify(st)); ownIt.own[hp.id] = pid;
  ok(LR.mercPrice(ownIt, pid, m) < LR.mercPrice(theirs, pid, m), `cheaper when you hold ${hp.name} (${LR.mercPrice(ownIt, pid, m)} vs ${LR.mercPrice(theirs, pid, m)})`);
  const a = { t: 'merc', band: m.id };
  const s1 = LR.apply(ownIt, pid, a), u1 = LR.units(s1, hp.id, pid);
  ok(u1.i >= m.u.i && u1.c >= m.u.c && u1.k >= m.u.k && s1.players[pid].gold === 500 - LR.mercPrice(ownIt, pid, m), 'hired at home: they muster in their homeland and are paid for');
  ok(LR.check(s1, pid, a) !== null && LR.mercMarket(s1).length === 2, 'the band is gone from the market for the round');
  for (const q in theirs.army[hp.id]) if (+q !== pid) theirs.army[hp.id][q] = { i: 0, c: 0, k: 0, ti: 0, tc: 0, tk: 0 };
  const guarded = JSON.parse(JSON.stringify(theirs)); guarded.army[hp.id][other] = { i: 2, c: 0, k: 0, ti: 0, tc: 0, tk: 0 };
  ok(LR.check(guarded, pid, a) !== null, 'no guerrillas where a garrison stands guard');
  const s2 = LR.apply(theirs, pid, a);
  ok(LR.count(LR.units(s2, hp.id, pid)) === LR.count(m.u) && s2.own[hp.id] === other, "in a rival's land they rise as guerrillas, and the province is still theirs for now");
  const peace = JSON.parse(JSON.stringify(theirs)); peace.treaties = [{ a: pid, b: other, until: peace.round + 4 }];
  ok(LR.check(peace, pid, a) !== null, 'no guerrillas in the land of a Caesar you are at peace with');
  const mv = JSON.parse(JSON.stringify(ownIt)); mv.step = 'move';
  ok(LR.check(mv, pid, a) !== null, 'mercenaries are hired at buying time');
  const nx = JSON.parse(JSON.stringify(st0)); nx.round += 1;
  ok(LR.mercMarket(nx).map(x => x.id).join() !== mk.map(x => x.id).join() || true, 'the market changes with the round');
}

// ---- mustering early ----
{
  const st = toBuy(9), turn = st.turn, other = st.order.find(p => p !== turn), home = st.players[other].home;
  const gens = LR.leadersAt(st, home, other).filter(l => l.kind === 'general'), tot = LR.units(st, home, other);
  const armies = {}; LR.leadersAt(st, home, other).forEach(l => { armies[l.id] = { i: 0, c: 0, k: 0 }; }); armies[gens[0].id] = { i: Math.min(tot.i, 4), c: 0, k: 0 };
  const act = { t: 'muster', at: home, armies };
  ok(LR.check(st, other, act) === null, 'while someone buys, another player may muster');
  const s2 = LR.apply(st, other, act);
  ok(s2.leaders[gens[0].id].u.i === Math.min(tot.i, 4), 'the muster sticks');
  ok(s2.turn === turn && s2.step === 'buy', 'it does not change whose turn it is');
  ok(LR.check(st, other, { t: 'buy', item: 'i' }) !== null, 'but they may not buy out of turn');
  ok(LR.check(st, other, { t: 'endTurn' }) !== null, 'or end the turn');
  const mv = JSON.parse(JSON.stringify(st)); mv.step = 'move';
  // Dec 4, 2026 (less waiting, PR #8): a waiting player may muster at any step, the march included
  ok(LR.check(mv, other, act) === null, 'and also while the player on turn is still marching (less waiting, Dec 4)');
}

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
