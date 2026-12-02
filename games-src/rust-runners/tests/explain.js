// node tests/explain.js [games]: the game explains itself (help.js), checked without a browser.
// - the 💡 advice line in staged states: a rig that can reach Haven, the storm about to swallow a rig (with and without
//   a die that escapes, and a rig that already drove), a ram you'd likely win (a rival that already drove stays put), a
//   shot, a wreck and a pair, the drone on a rival near Haven and at the end of a stretch, a rival that can ram you,
//   locked in and waiting, nothing to drive;
// - advice reads only the seat's view: shuffling what the seat can't see (rivals' dice and picks, the dice still to come,
//   the game id) never changes the view, the advice, the compare sheet, the checklists or any card, over real bot
//   games; and no help function changes the view it is given (every view is deep-frozen);
// - every checklist agrees with the engine's RR.checkOrders (and with repairable / droneTargets / moveOptions) over
//   50+ real bot games, 2 to 4 drivers, for legal and broken orders alike;
// - the resource-flow events fire with the right numbers: each "+N rows" is the rig's real gain, the storm's rows, the
//   drone and ram rolls; over whole games the rows in the notes add up to how far each rig got;
// - intents: a rival that already drove "stays put" (and it does); a bot's guessed share covers its real pick every
//   time (its real dice are one of the rolls it tries) and the shares add up to 1;
// - the tour has 6 to 10 steps, each with a title, text and a target that exists on the page, one "Try it now".
const RR = require('../engine.js'), Help = require('../help.js');
const fs = require('fs'), path = require('path');
const GAMES = Math.max(50, +process.argv[2] || 52);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('  ok  ' + m); } else { fail++; console.log('FAIL ' + m); } };
const quiet = []; const okq = (c, m) => { if (c) pass++; else { fail++; if (quiet.length < 12) quiet.push(m); } };
const clone = o => JSON.parse(JSON.stringify(o));
const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); } return o; };

// ======================================================================================================
// staged states: me (pid 0, a person) against two bots on a cleared highway
// ======================================================================================================
function stage(o) {
  const st = RR.newGame({ seed: 4242, players: [{ name: 'Rosa', pet: 'dog' }, { name: 'Ember (bot)', pet: 'fox', bot: true }, { name: 'Clover (bot)', pet: 'bunny', bot: true }] });
  st.hulks = []; st.track = st.track.map(() => 'DDRRRDD'); // a straight road in lanes 3 to 5, no rocks
  for (const c of st.cars) Object.assign(c, { row: c.pid === 0 ? 9 + c.id : 2 + c.id, col: c.pid === 0 ? 1 + c.id : c.id % 7, state: 'run', moved: false, stun: false });
  st.storm = -3; st.round = 2; st.sub = 1; st.turn = 4; st.leg = 0; st.orders = {}; st.log = [];
  for (const p of st.players) p.droneLeg = 0; // drones used this stretch (staged cases turn them on)
  st.hands = { 0: { dice: [2, 3, 5], road: null }, 1: { dice: [1, 1, 1], road: null }, 2: { dice: [1, 1, 1], road: null } };
  if (o) o(st);
  return st;
}
const mineC = (st, size) => st.cars.find(c => c.pid === 0 && c.size === size);
const theirs = (st, pid, size) => st.cars.find(c => c.pid === pid && c.size === size);
const put = (c, row, col, extra) => Object.assign(c, { row, col, state: 'run', moved: false, stun: false }, extra || {});
const away = st => { for (const c of st.cars) if (c.pid !== 0) put(c, 12 + c.id, c.id % 2 ? 0 : 6, { moved: true }); }; // rivals on the dirt at the edges, already driven
const top = (st, pid) => Help.advice(Help.view(st, pid || 0), pid || 0)[0] || { k: null, text: '' };
const adv = (st, k) => Help.advice(Help.view(st, 0), 0).find(a => a.k === k);

{ // a rig that can reach Haven
  const st = stage(s => { away(s); put(mineC(s, 6), RR.FINISH - 4, 3); s.hands[0] = { dice: [2, 4, 1], road: null }; });
  const a = top(st); ok(a.k === 'haven' && a.text === 'Your Big Rig can reach Haven with the 4! Drive it in: the furthest rig past the gate wins.' && a.car === mineC(st, 6).id && a.die === 1, `Haven in reach: "${a.text}"`);
}
{ // the storm: last turn of the round, a die that escapes (the smallest one that does)
  const st = stage(s => { away(s); s.sub = 3; s.storm = 10; put(mineC(s, 4), 11, 1); put(mineC(s, 5), 30, 1, { moved: true }); put(mineC(s, 6), 31, 2, { moved: true }); s.hands[0] = { dice: [6, 2, 3], road: null }; });
  // (the leader at row 31 pulls the storm to row 11 at the end of this turn)
  const a = top(st); ok(a.k === 'storm' && a.pri === 92 && a.text === '⚡ The storm swallows your Buggy (row 11) at the end of this turn. Drive it with the 2: to row 13, 2 rows clear of the stripes. It\'s the last chance this round.' && a.die === 1, `the storm, last chance, smallest die that escapes: "${a.text}"`);
  const st2 = stage(s => { away(s); s.sub = 1; s.storm = 10; put(mineC(s, 4), 11, 1); put(mineC(s, 5), 24, 1, { moved: true }); put(mineC(s, 6), 25, 2, { moved: true }); s.hands[0] = { dice: [6, 4, 5], road: null }; });
  const b = top(st2); ok(b.k === 'storm' && b.pri === 72 && /at the end of this round \(3 turns left\)\. Drive it with the 4: to row 15, 4 rows clear of the stripes\.$/.test(b.text), `the storm, earlier in the round: "${b.text}"`);
  // its stripes reach further than any die: say so, and use the turn elsewhere
  const st3 = stage(s => { away(s); s.sub = 3; s.storm = 10; put(mineC(s, 4), 11, 1); put(mineC(s, 5), 30, 1, { moved: true }); put(mineC(s, 6), 32, 2, { moved: true }); s.hands[0] = { dice: [1, 1, 1], road: null }; });
  // the leader at row 32 pulls the storm to row 12 this turn: a 1 only reaches row 12
  const c3 = adv(st3, 'storm-far') || adv(st3, 'storm'); ok(c3 && c3.k === 'storm-far' && c3.text === 'The storm reaches your Buggy (row 11) at the end of this turn, and none of your dice (1, 1, 1) gets it past row 12. Use this turn for another rig.', `the storm, no die escapes: "${c3 && c3.text}"`);
  const st4 = stage(s => { away(s); s.sub = 2; s.storm = 10; put(mineC(s, 4), 11, 1, { moved: true }); put(mineC(s, 5), 24, 1, { moved: true }); put(mineC(s, 6), 25, 2, { moved: true }); });
  const d = adv(st4, 'storm-lost'); ok(d && /already drove this round\. Keep your other rigs ahead of the stripes\.$/.test(d.text), `the storm, a rig that already drove: "${d && d.text}"`);
}
{ // a ram you'd likely win: your Big Rig on Ember's Buggy, which already drove (so it stays put)
  const st = stage(s => { away(s); put(mineC(s, 6), 20, 3); put(theirs(s, 1, 4), 23, 3, { moved: true }); s.hands[0] = { dice: [3, 1, 1], road: null }; });
  const a = top(st); ok(a.k === 'ram' && a.text === 'Ram Ember\'s Buggy at row 23: your Big Rig with the 3. You add 6, it adds 4: 72% to win (it already drove, so it will still be there).', `a ram: "${a.text}"`);
  const st2 = stage(s => { away(s); put(mineC(s, 6), 20, 3); put(theirs(s, 1, 4), 23, 3); s.hands[0] = { dice: [3, 1, 1], road: null }; });
  ok(/72% to win, if it stays put\.$/.test(top(st2).text), `a ram on a rig that may move: "${top(st2).text}"`);
  // a ram you'd likely lose is never suggested
  const st3 = stage(s => { away(s); put(mineC(s, 4), 20, 3); put(theirs(s, 1, 6), 23, 3, { moved: true }); s.hands[0] = { dice: [3, 1, 1], road: null }; });
  ok(!adv(st3, 'ram'), 'a ram you\'d likely lose (28%) is not suggested');
}
{ // a shot: stop right behind a rival
  const st = stage(s => { away(s); put(mineC(s, 5), 20, 3); put(theirs(s, 1, 4), 24, 3, { moved: true }); s.hands[0] = { dice: [3, 1, 1], road: null }; });
  const a = adv(st, 'shot'); ok(a && a.text === 'Stop your Pickup right behind Ember\'s Buggy with the 3 (row 23). It fires by itself: a 5+ wrecks it (33%).', `a shot: "${a && a.text}"`);
}
{ // a wreck and a pair
  const st = stage(s => { away(s); put(mineC(s, 5), 20, 3, { state: 'wreck' }); s.hands[0] = { dice: [3, 3, 1], road: null }; for (const c of s.cars) if (c.pid === 0 && c.size !== 5) c.moved = true; });
  const a = top(st); ok(a.k === 'fix' && a.text === 'You rolled a pair of 3s: tap Fix to get your Pickup running again (row 20, 23 ahead of the storm). It drives again next round.', `a wreck and a pair: "${a.text}"`);
}
{ // the drone: a rival rig near Haven, and the end of a stretch
  const st = stage(s => { away(s); s.players[0].droneLeg = -1; put(theirs(s, 2, 4), RR.FINISH - 9, 2, { moved: false }); for (const c of s.cars) if (c.pid === 0) put(c, 66 + c.id, 1 + c.id, { moved: true }); });
  const a = top(st); ok(a.k === 'drone' && a.pri === 80 && a.text === 'Clover\'s Buggy is 9 rows from Haven. Add the drone to stun it: a 4+ (50%) and it loses its drive.', `the drone, a rival near Haven: "${a.text}"`);
  const st2 = stage(s => { for (const c of s.cars) put(c, 5 + c.id, c.id % 7, { moved: c.pid !== 0 }); s.players[0].droneLeg = -1; put(theirs(s, 1, 5), 21, 3, { moved: true }); });
  const b = adv(st2, 'drone'); ok(b && b.pri === 42 && /^Your drone recharges when the leader reaches row 24, and the leader is at row 21\. Use it now or lose it: /.test(b.text), `the drone, end of a stretch: "${b && b.text}"`);
}
{ // a rival that can ram one of yours
  const st = stage(s => { away(s); put(mineC(s, 4), 20, 3); put(theirs(s, 1, 6), 17, 3); s.hands[0] = { dice: [1, 1, 1], road: null }; });
  const a = adv(st, 'threat'); ok(a && a.text === 'Watch out: Ember\'s Big Rig can ram your Buggy by driving 3 (72% for it). Moving your Buggy gets it out of the way.', `a threat: "${a && a.text}"`);
}
{ // locked in; nothing to drive; a strong pick
  const st = stage(s => { away(s); }); const st2 = RR.apply(st, 0, RR.botOrders(st, 0));
  const a = top(st2); ok(a.k === 'wait' && a.text === 'Locked in. Waiting for Ember, Clover; then everyone\'s pick is shown and all rigs drive at once.', `locked in: "${a.text}"`);
  const st3 = stage(s => { away(s); for (const c of s.cars) if (c.pid === 0) c.moved = true; });
  ok(top(st3).k === 'none' && /^None of your rigs can drive this turn\. Tap Ready to sit it out/.test(top(st3).text), `nothing to drive: "${top(st3).text}"`);
  const st4 = stage(s => { away(s); for (const c of s.cars) if (c.pid === 0) put(c, 30 + c.id, 2 + c.id); s.hands[0] = { dice: [2, 3, 5], road: null }; });
  const b = top(st4); ok(b.k === 'best' && /^A strong pick: your (Buggy|Pickup|Big Rig) with the [235], \+\d to row \d+\.$/.test(b.text), `a strong pick (the engine's own bot on what you can see): "${b.text}"`);
}
{ // the checklists, staged
  const st = stage(s => { s.hands[0] = { dice: [2, 4, 5], road: null }; put(mineC(s, 5), 20, 3, { state: 'wreck' }); });
  const v = Help.view(st, 0), f = Help.fixChecklist(v, 0);
  ok(!f.ok && f.items.map(i => i.text).join(' | ') === '✓ the race is on | ✓ you still have rigs | ✓ not locked in yet | ✓ 1 wrecked rig to fix | ✗ a pair: two dice that match (you rolled 2, 4, 5) | ✓ room to start it (a space holds 2 running rigs)', `fix without a pair: ${f.items.map(i => i.text).join(' | ')}`);
  const d = Help.droneChecklist(v, 0); ok(!d.ok && d.first === '✗ drone used on this stretch: it recharges when the leader reaches row 24', `drone used: ${d.first}`);
  const m = mineC(st, 4); m.moved = true; const dc = Help.driveChecklist(Help.view(st, 0), 0, m.id, 0);
  ok(!dc.ok && dc.first === '✗ it already drove this round (each rig drives once a round)', `a rig that drove: ${dc.first}`);
  const c = Help.choices(Help.view(st, 0), 0); ok(c.length === 3 && c.every(r => r.cells.length === 3) && c.find(r => r.car === m.id).cells.every(x => !x.ok && /already drove/.test(x.text)) && c.find(r => r.name === 'Big Rig').cells.every(x => x.ok && /^\+\d to row \d+/.test(x.text)), `compare: 3 rigs × 3 dice, the driven rig says why (${c.map(r => r.name + ': ' + r.cells.map(x => x.text).join(' / ')).join(' ‖ ').slice(0, 220)})`);
}
{ // intents: a rival that already drove stays put, and does
  let st = stage(s => { put(theirs(s, 1, 6), 10, 3, { moved: true }); });
  const I = Help.intents(Help.view(st, 0), 0).find(x => x.car === theirs(st, 1, 6).id);
  ok(I && I.lines[0] === 'Already drove this round: it stays put this turn.', `a rig that drove: "${I && I.lines[0]}"`);
  for (const q of [1, 2, 0]) st = RR.apply(st, q, RR.botOrders(st, q));
  ok(st.cars[I.car].row === 10, 'and it did stay put');
  const card = Help.card(Help.view(stage(), 0), 0, theirs(stage(), 1, 4).id);
  ok(card.title === 'Ember\'s Buggy (bot)' && card.lines[0] === 'Size 4: adds 4 to its ram roll · a shot wrecks it on 5+ · a drone stuns it on 4+ (50%)' && card.lines.some(l => /^This turn: Ember \(a bot\) drives this rig (on about \d+% of rolls|almost never|on almost every roll)\.$/.test(l)), `a bot rig's card: ${card.lines.join(' / ')}`);
}

// ======================================================================================================
// real bot games: no peeking, checklists = checkOrders, flows with the right numbers, intents that hold
// ======================================================================================================
function rnd(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// the same game with everything the seat can't see changed: rivals' dice and picks, the seed, the game id
function shuffleHidden(st, pid, R) {
  const s = clone(st); s.seed = (R() * 2 ** 31) | 0; s.gid = (R() * 2 ** 31) | 0;
  for (const k in s.hands) if (+k !== pid) s.hands[k] = { dice: [1, 2, 3].map(() => 1 + Math.floor(R() * 6)), road: R() < 0.5 ? 1 + Math.floor(R() * 6) : null };
  for (const k in s.orders) if (+k !== pid) s.orders[k] = R() < 0.5 ? { pass: true } : { car: s.cars.find(c => c.pid === +k).id, die: 0, row: 99, col: 1, bonus: false, path: [] };
  return s;
}
// (cards hold the bots' guesses, the slow part: they are compared on the first 40 shuffles)
const helpAll = (v, pid, cards) => JSON.stringify([Help.advice(v, pid), Help.choices(v, pid), Help.fixChecklist(v, pid), Help.droneChecklist(v, pid), Help.driverStatus(v, pid),
  cards ? v.cars.map(c => Help.card(v, pid, c.id)) : null, v.cars.filter(c => c.pid === pid).map(c => [0, 1, 2].map(i => Help.driveChecklist(v, pid, c.id, i))), v.cars.map(c => Help.rigStatus(v, pid, c.id))]);
// orders to try: every legal one (a sample) and broken ones
function tryActs(st, pid, R) {
  const L = RR.legal(st, pid), out = [];
  for (let i = 0; i < Math.min(6, L.length); i++) out.push(L[Math.floor(R() * L.length)]);
  const n = st.cars.length, any = () => Math.floor(R() * (n + 2)) - 1;
  for (let i = 0; i < 9; i++) {
    const a = { t: 'order' }, k = Math.floor(R() * 6);
    if (k === 0) a.pass = true;
    else if (k === 1) a.repair = any();
    else { const base = L.find(x => x.car != null) || { car: any(), die: 0, row: 5, col: 3, bonus: false }; Object.assign(a, base); delete a.drone; if (R() < 0.4) a.car = any(); if (R() < 0.3) a.die = Math.floor(R() * 5) - 1; if (R() < 0.4) a.row += Math.floor(R() * 5) - 2; if (R() < 0.3) a.col = Math.floor(R() * 9) - 1; if (R() < 0.3) a.bonus = !a.bonus; }
    if (R() < 0.35) a.drone = any();
    if (R() < 0.05) a.t = 'move';
    out.push(a);
  }
  return out;
}
let states = 0, acts = 0, flowsN = 0, guesses = 0, peekRuns = 0, t0 = Date.now(), adviceMs = 0, adviceN = 0;
const kinds = {}, flowKinds = {};
for (let g = 0; g < GAMES; g++) {
  const n = 2 + (g % 3), R = rnd(g * 977 + 13);
  let st = RR.newGame({ seed: g * 31 + 7, players: Array.from({ length: n }, (_, i) => ({ bot: true, name: 'Bot ' + i })) });
  const start = st.cars.map(c => c.row), driven = st.cars.map(() => 0);
  let steps = 0;
  while (st.phase === 'plan' && steps < 4000) {
    const w = RR.waitingFor(st), pid = w[steps % w.length];
    states++;
    // checklists vs the engine, for every waiting seat (and one that's locked in)
    for (const q of st.players.map(p => p.id)) {
      const v = Help.view(st, q);
      if (q !== pid && (steps % 4 !== 0 || (!RR.waitingFor(st).includes(q) && R() > 0.2))) continue;
      for (const a of tryActs(st, q, R)) { acts++; const c = Help.orderChecklist(v, q, a), e = RR.checkOrders(st, q, a); okq(c.ok === !e, `game ${g} turn ${st.turn} seat ${q}: checklist ${c.ok ? 'ok' : c.first} vs checkOrders ${e} for ${JSON.stringify(a)}`); }
      const wait = RR.waitingFor(st).includes(q);
      okq(Help.fixChecklist(v, q).ok === (wait && RR.repairable(st, q).length > 0), `game ${g}: fix checklist vs repairable`);
      okq(Help.droneChecklist(v, q).ok === (wait && RR.droneTargets(st, q).length > 0), `game ${g}: drone checklist vs droneTargets`);
      if (wait) for (const c of st.cars) for (let i = 0; i < 3; i++) okq(Help.driveChecklist(v, q, c.id, i).ok === (c.pid === q && RR.moveOptions(st, c.id, i).length > 0), `game ${g}: drive checklist vs moveOptions (car ${c.id}, die ${i})`);
    }
    // no peeking: the seat's view and every help answer are the same whatever is hidden
    if (steps % 3 === 0 && peekRuns < 200) {
      peekRuns++;
      const cards = peekRuns <= 40, v = deepFreeze(Help.view(st, pid)); const ta = Date.now(); const base = helpAll(v, pid, cards); adviceMs += Date.now() - ta; adviceN++;
      for (let k = 0; k < 2; k++) { const s2 = shuffleHidden(st, pid, R), v2 = Help.view(s2, pid); const vs = x => { const y = clone(x); delete y.gid; return JSON.stringify(y); }; okq(vs(v2) === vs(v), `game ${g} turn ${st.turn}: the view changed with hidden things`); okq(helpAll(v2, pid, cards) === base, `game ${g} turn ${st.turn}: help changed with hidden things`); }
      for (const a of Help.advice(v, pid)) kinds[a.k] = (kinds[a.k] || 0) + 1;
    }
    // a bot's guess covers its real pick (its real dice are one of the rolls the guess tries)
    if (steps % 5 === 0 && guesses < 80) {
      const other = st.players.find(p => p.id !== pid && RR.waitingFor(st).includes(p.id));
      if (other) {
        guesses++;
        const gs = Help.botGuess(Help.view(st, pid), other.id), real = RR.botOrders(clone(st), other.id);
        const sum = Object.values(gs.car).reduce((a, b) => a + b, 0) + gs.fix + gs.pass;
        okq(Math.abs(sum - 1) < 1e-9, `game ${g}: guess shares add to ${sum}`);
        if (real && real.car != null) okq((gs.car[real.car] || 0) > 0, `game ${g} turn ${st.turn}: the bot's real rig ${real.car} has no share in the guess ${JSON.stringify(gs.car)}`);
        if (real && real.repair != null) okq(gs.fix > 0, `game ${g}: the bot's real fix has no share`);
      }
    }
    // play, then check the flows of seat 0 against what happened
    const prev = Help.view(st, 0), before = st.cars.map(c => c.row), storm0 = st.storm;
    st = RR.apply(st, pid, RR.botOrders(st, pid)); steps++;
    if (st.fx.seq !== prev.fx.seq) {
      const next = Help.view(st, 0), F = Help.flows(prev, next, 0); flowsN += F.length;
      for (const f of F) flowKinds[f.kind] = (flowKinds[f.kind] || 0) + 1;
      for (const f of F.filter(x => x.kind === 'drive')) { okq(f.n === st.cars[f.car].row - before[f.car] && f.text === `+${f.n} rows: your ${RR.RIG_NAMES[st.cars[f.car].size]} drove to row ${st.cars[f.car].row}` + (f.text.includes('⚡') ? f.text.slice(f.text.indexOf(' (⚡')) : '.'), `game ${g}: drive note ${f.text} vs row ${before[f.car]} → ${st.cars[f.car].row}`); driven[f.car] += f.n; }
      const sf = F.filter(x => x.kind === 'storm'); okq(sf.reduce((a, x) => a + x.n, 0) === st.storm - storm0 && sf.every(x => x.text.includes(`moved up ${x.n} row`)), `game ${g}: storm notes ${sf.map(x => x.text).join(' ')} vs ${storm0} → ${st.storm}`); // (a turn nobody can drive in resolves straight away, so one order can end two turns)
      for (const f of F.filter(x => x.kind === 'drone')) { const fx = st.fxq.find(q => q.kind === 'drone' && q.pid === 0 && q.seq > prev.fx.seq); okq(fx && f.n === fx.roll && f.text.includes(`rolled ${fx.roll}`) && f.text.includes(fx.hit ? 'stunned' : 'missed'), `game ${g}: drone note ${f.text}`); }
      for (const f of F.filter(x => x.kind === 'ram-won' || x.kind === 'ram-lost')) { const fx = st.fxq.find(q => q.kind === 'ram' && q.seq > prev.fx.seq && q.rolls.some(r => r.car === f.car)); const me = fx && fx.rolls.find(r => r.car === f.car); okq(me && f.n === me.total && (f.kind === 'ram-won') === (fx.winner === f.car || st.cars[fx.winner].pid === 0), `game ${g}: ram note ${f.text}`); }
      okq(F.filter(f => f.kind === 'swallowed').every(f => st.cars[f.car].state === 'gone' && st.cars[f.car].pid === 0), `game ${g}: swallowed note`);
      const L = Help.away(prev, next, 0); okq(L.length >= st.last.picks.filter(p => p.pid !== 0).length, `game ${g}: what just happened has a line for each rival (${L.length})`);
    }
  }
  // over the whole game, the rows in the notes add up to how far each of seat 0's rigs got
  for (const c of st.cars) if (c.pid === 0) okq(driven[c.id] === c.row - start[c.id], `game ${g}: ${RR.RIG_NAMES[c.size]} notes add to ${driven[c.id]}, it went ${c.row - start[c.id]}`);
}
for (const m of quiet) console.log('FAIL ' + m);
ok(!quiet.length, `real games: ${GAMES} games, ${states} states, ${acts} orders checked against RR.checkOrders, ${peekRuns} no-peek shuffles, ${guesses} bot guesses, ${flowsN} flow notes (${Object.entries(flowKinds).map(([k, n]) => k + ' ' + n).join(', ')}) in ${Math.round((Date.now() - t0) / 1000)} s`);
ok(Object.keys(kinds).length >= 6, `advice kinds seen in real games: ${Object.entries(kinds).map(([k, n]) => k + ' ' + n).join(', ')}`);
ok(adviceMs / adviceN < 400, `help for one state takes ${(adviceMs / adviceN).toFixed(1)} ms on average (advice, compare, checklists, statuses; every card on the first 40)`);

// ======================================================================================================
// the tour
// ======================================================================================================
{
  const T = Help.TOUR, html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), ui = fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8');
  const exists = sel => sel.split(',').some(x => { const m = /#([\w-]+)/.exec(x.trim()); return m && (html.includes(`id="${m[1]}"`) || ui.includes(`'#${m[1]}'`)); });
  ok(T.length >= 6 && T.length <= 10, `the tour has ${T.length} steps (6 to 10)`);
  ok(T.every(s => s.id && s.title && s.text && s.text.length > 40 && s.target && exists(s.target)), 'every step has a title, text and a target on the page');
  ok(T.filter(s => s.wait === 'act').length === 1 && /Try it now/.test(T.find(s => s.wait === 'act').title), 'one step says "Try it now" and waits for the real action');
  ok(new Set(T.map(s => s.id)).size === T.length, 'step ids are unique');
  const words = T.map(s => s.text.replace(/<[^>]+>/g, '')).join(' ');
  ok(['storm', 'drone', 'wreck', 'secret', 'Ready', 'Fix', 'pair', 'Haven'].every(w => words.includes(w) || T.some(s => s.title.includes(w))), 'it covers the storm, the drone, wrecks and fixes, and secret picks until everyone is Ready (AUDIT.md)');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
