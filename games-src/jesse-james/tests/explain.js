// node tests/explain.js [games]: the game explains itself (help.js), checked without a browser.
// - the tour: 6 to 10 steps for each side (Jesse and the posse), each with a title, short text and a target; one per
//   side says "Try it now" and waits for a real ride;
// - the advice line in staged states, for Jesse (danger, every ride in reach, show-yourself round, a safe bank, the
//   errands, the hideout) and for the posse (the stops he could be on, a catch, a show-yourself round, the hideouts,
//   someone else's turn); the posse's advice reads only the posse's view (move his secret, flip his errands, change
//   the bots' personalities: nothing the posse is shown changes);
// - intents: the bot lawmen's likely next moves, from the engine's own lawman bot on the public view; never change
//   the state;
// - every checklist (a ride by each kind of travel, back trail, fresh horses, robbing a bank) agrees with JJ.check
//   over 50+ real bot games;
// - the resource flows: replaying every move's flows on the counters gives exactly the next state's tickets and loot;
// - the rides side by side, the cards, the status lines and "while you were away".
const JJ = require('../engine.js'), H = require('../help.js');
const GAMES = +(process.argv[2] || 54);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; if (process.env.V) console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const clone = s => JSON.parse(JSON.stringify(s)), STOP = JJ.STOP, D = JJ.D;
// players: me as Jesse vs bot lawmen (side 'j'), or a bot Jesse vs me as lawman 1 with bot partners (side 'l')
function G(k, seed, side, short) {
  const players = side === 'l' ? [{ name: 'Jesse James', side: 'j', bot: true }, { name: 'Me', side: 'l' }] : [{ name: 'Me', side: 'j' }];
  const assign = [];
  if (side === 'l') { assign.push(1); for (let i = 2; i <= k; i++) { players.push({ name: 'Bot ' + i, side: 'l', bot: true }); assign.push(players.length - 1); } }
  else for (let i = 1; i <= k; i++) { players.push({ name: 'Bot ' + i, side: 'l', bot: true }); assign.push(i); }
  return JJ.newGame({ players, lawmen: k, short: !!short, lawAssign: assign, seed: seed || 11, secretSeed: (seed || 11) * 7 + 3 });
}
const VJ = st => H.view(st, 'j'), VL = st => H.view(st, 'l');
const texts = c => c.items.map(i => i.text);
const step = st => JJ.apply(st, st.turn, JJ.botAction(st, st.turn));
// play bots until pred(st) or the end
function until(st, pred, max) { for (let k = 0; k < (max || 400) && st.phase === 'play' && !pred(st); k++) st = step(st); return st; }

// ---- the tour ----
for (const side of ['j', 'l']) {
  const T = H.tourFor(side), who = side === 'j' ? 'Jesse' : 'the posse';
  ok(T.length >= 6 && T.length <= 10, `${who}: the tour has ${T.length} steps (6 to 10)`);
  ok(T.every(t => t.id && t.title && t.target && t.text.length > 60 && t.text.length < 300), `${who}: each step has an id, a title, a target and a short text`);
  ok(T.filter(t => t.wait === 'act').length === 1 && /Try it now/.test(T.find(t => t.wait === 'act').text), `${who}: one step says "Try it now" and waits for a real ride`);
  ok(new Set(T.map(t => t.id)).size === T.length, `${who}: step ids are unique`);
}
ok(H.tourFor('j').map(t => t.id).join() === 'goal,secret,log,travel,banks,recog,tricks,try,advice', `Jesse's steps: ${H.tourFor('j').map(t => t.id).join(', ')}`);
ok(H.tourFor('l').map(t => t.id).join() === 'goal,log,cloud,riders,try,news,advice', `the posse's steps: ${H.tourFor('l').map(t => t.id).join(', ')}`);
ok(H.TOUR.length === H.tourFor('j').length + H.tourFor('l').length, 'TOUR holds both sides');

// ---- the view ----
{ const st = G(4, 11, 'l'), vl = VL(st), vj = VJ(st);
  ok(!vl.secret && !!vj.secret && vj.secret.pos === st.secret.pos, 'the posse\'s view has no secret; Jesse\'s view keeps his own');
  ok(vl.players.every(p => p.persona == null) && vj.players.every(p => p.persona == null) && st.players.some(p => p.persona), 'neither view shows the bots\' personalities');
  const s2 = clone(st); s2.phase = 'over'; ok(VL(s2).players.some(p => p.persona), 'they show at the end'); }

// ---- the advice line, staged: Jesse ----
{ // the first turn: a safe ride, with the numbers
  const st = G(4, 11, 'j'), a = H.advice(VJ(st), 'j');
  ok(a.length && ['ride', 'rob'].includes(a[0].k) && a.some(x => x.k === 'ride' && /^Ride (on foot|by \w+) to .+: \d moves? from the nearest lawman, \w+$/.test(x.text)), `first turn: "${a[0].text}" / "${(a.find(x => x.k === 'ride') || {}).text}"`);
  ok(a.every(x => x.to == null || STOP[x.to]), 'every line that names a place has a stop to fly to');
}
{ // a lawman next door: danger, and the safe rides counted
  const st = G(4, 11, 'j'), me = st.secret.pos, nb = JJ.ADJ.h[me][0]; st.pieces[1].pos = nb;
  const a = H.advice(VJ(st), 'j'), d = a.find(x => x.k === 'danger' || x.k === 'risk' || x.k === 'fresh');
  ok(!!d && (/^⚠ Cole can reach your stop next move\. Ride away: \d+ rides? of yours (is|are) safe$/.test(d.text) || d.k !== 'danger'), `a lawman next door: "${d && d.text}"`);
  ok(H.jesseStatus(VJ(st)).level === 'danger' && /⚠ Cole can reach your stop/.test(H.jesseStatus(VJ(st)).text), `status: "${H.jesseStatus(VJ(st)).text}"`);
}
{ // every ride within reach: fresh horses (found in real games)
  let found = null;
  for (let g = 0; g < 80 && !found; g++) { let st = G(5, 300 + g, 'j', true); for (let k = 0; k < 300 && st.phase === 'play'; k++) { if (st.turn === 0 && st.pieces[0].tickets.f > 0 && st.slot + 1 <= st.opts.rounds) { const o = H.rideOptions(VJ(st), 0); if (o.length && o.every(x => x.danger)) { found = st; break; } } st = step(st); } }
  if (found) { const a = H.advice(VJ(found), 'j'); ok(a[0].k === 'fresh' || a[0].k === 'escape' && true, `every ride in reach: "${a[0].text}"`); ok(/^Every ride lands within a lawman's reach: use a Double ride \(\d left\): on foot plus one other ride$/.test((a.find(x => x.k === 'fresh') || {}).text || '') && a.find(x => x.k === 'fresh').target === '#freshBtn', 'it points at the Double ride button'); }
  else ok(false, 'no state with every ride in reach was found');
}
{ // a show-yourself round
  let st = until(G(4, 12, 'j'), s => s.turn === 0 && JJ.isReveal(s, s.slot));
  const a = H.advice(VJ(st), 'j').find(x => x.k === 'show');
  ok(!!a && new RegExp(`^Round ${st.slot}: you show yourself after this ride\\. .+ is \\d moves? from the posse$`).test(a.text), `show-yourself round: "${a && a.text}"`);
}
{ // a safe bank: rob it, with the bags
  let st = G(4, 11, 'j'); const bank = JJ.BANKS.find(b => JJ.ADJ.h[b].length); const from = JJ.ADJ.h[bank][0];
  st.secret.pos = from; st.pieces.slice(1).forEach((p, i) => { p.pos = [1, 14, 186, 200, 120][i]; });
  const a = H.advice(VJ(st), 'j').find(x => x.k === 'rob');
  ok(!!a && /^Rob the bank at .+: \+\d bags? \(\d carried.*\), and no lawman can reach it next move$/.test(a.text) && a.text.startsWith(`Rob the bank at ${STOP[a.to].name}: +${STOP[a.to].bank} `), `a safe bank: "${a && a.text}"`);
  st.banks[a.to] = 3; ok(!H.advice(VJ(st), 'j').some(x => x.k === 'rob' && x.to === a.to), 'a robbed bank is not suggested again');
}
{ // recognized: the errands
  const st = G(4, 11, 'j'); st.secret.needClothes = true; st.secret.needHorse = true;
  const a = H.advice(VJ(st), 'j'), c = a.find(x => x.k === 'clothes'), h = a.find(x => x.k === 'horse');
  ok(!!c && /^(Get new clothes at .+, one safe ride: until then no train or stagecoach|Recognized: head for new clothes\. The nearest store is .+, \d+ trails? away\. Until then no train or stagecoach)$/.test(c.text), `new clothes: "${c && c.text}"`);
  ok(!!h && /^(Your horse is known: ride to the stables at .+ \(one safe ride\) and change horses next turn|Your horse is known: horse rides show a direction\. The nearest stables are .+, \d trails? away|Stables here: steal a new horse)/.test(h.text), `a fresh horse: "${h && h.text}"`);
  ok(/⚠ recognized: needs new clothes \(a store\) and a new horse \(stables\)/.test(H.jesseStatus(VJ(st)).text), 'the status says so too');
}
{ // the loot is in: the hideout
  const st = G(4, 11, 'j'); st.loot = 3; const h = JJ.HIDEOUTS[0]; st.secret.pos = JJ.ADJ.h[h][0]; st.pieces.slice(1).forEach((p, i) => { p.pos = [1, 14, 186, 200, 120][i] === h ? 2 : [1, 14, 186, 200, 120][i]; });
  const a = H.advice(VJ(st), 'j')[0];
  ok(a.k === 'escape' && /: your hideout\. You get away with 3 bags: A clean getaway/.test(a.text), `the hideout in reach: "${a.text}"`);
  st.secret.pos = 100; const b = H.advice(VJ(st), 'j').find(x => x.k === 'hideout' || x.k === 'escape');
  ok(!!b && /^You carry 3 bags \(A clean getaway\): the hideout at .+ is \d moves? away$|You get away with/.test(b.text), `the hideout further off: "${b && b.text}"`);
}
{ // not his turn
  let st = G(4, 11, 'j'); st = step(st); const a = H.advice(VJ(st), 'j');
  ok(a.length === 1 && a[0].k === 'wait' && /^The posse is riding\./.test(a[0].text), `the posse's turn: "${a[0].text}"`);
}

// ---- the advice line, staged: the posse ----
{ let st = G(4, 11, 'l'); st = until(st, s => s.turn === 1);
  const v = VL(st), n = JJ.possible(v).size, a = H.advice(v, 'l', { mine: [1] });
  ok(['net', 'catch'].includes(a[0].k) && new RegExp(`^He (took a \\w+|went on foot|took a back trail) last(, heading [\\w-]+)?: ${n} stops are possible\\. Ride (on foot|by \\w+) to .+: (\\d+ of them (is|are) within one ride|he could be there \\(.+\\))$`).test(a[0].text), `the net: "${a[0].text}"`);
  ok(a[0].to && JJ.lawLegs(st, 1).some(L => L.to === a[0].to), 'it names a stop lawman 1 can ride to');
  const w = H.advice(v, 'l', { mine: [] }); ok(w.length === 1 && w[0].k === 'wait' && /^Cole is riding\. \d+ stops are possible$/.test(w[0].text), `not my lawman: "${w[0].text}"`);
  const st0 = G(4, 11, 'l'); const j = H.advice(VL(st0), 'l', { mine: [1] }); ok(j[0].k === 'wait' && /^Jesse is riding\./.test(j[0].text), `Jesse's turn: "${j[0].text}"`);
}
{ // a catch: few stops possible, one in reach (found in real games)
  let found = null;
  for (let g = 0; g < 60 && !found; g++) { let st = G(4, 500 + g, 'l', true); for (let k = 0; k < 300 && st.phase === 'play'; k++) { if (st.turn === 1) { const P = JJ.possible(JJ.strip(st)); if (P.size <= 6 && JJ.lawLegs(st, 1).some(L => P.has(L.to))) { found = st; break; } } st = step(st); } }
  if (found) { const a = H.advice(VL(found), 'l', { mine: [1] })[0]; ok(a.k === 'catch' && /: he could be there \((1 in \d|very likely)\)$/.test(a.text) && JJ.possible(JJ.strip(found)).has(a.to), `a catch: "${a.text}"`); }
  else ok(false, 'no catch state found');
}
{ // a show-yourself round next, and the hideouts when he's near the loot
  let st = until(G(4, 13, 'l'), s => s.turn === 1 && JJ.isReveal(s, s.slot));
  const a = H.advice(VL(st), 'l', { mine: [1] }).find(x => x.k === 'show');
  ok(!!a && new RegExp(`^He shows himself on his next ride \\(round ${st.slot}\\)\\. .+ is a station: from there you reach far$`).test(a.text), `show-yourself round next: "${a && a.text}"`);
  st = clone(st); st.loot = 2; const h = H.advice(VL(st), 'l', { mine: [1] }).find(x => x.k === 'hideout');
  ok(!h || /^He could carry 2 of the 3 bags a hideout needs: guard the hideout at .+\. (He could be \d+ moves? from it|He could be right there)$/.test(h.text), `near the loot: "${h ? h.text : '(the posse already guards them)'}"`);
}

// ---- no peeking, the shortest lines, intents ----
{ let states = 0, same = 0, changed = [], longest = '', its = 0, itBad = 0, optBad = 0, nadv = 0;
  for (const seed of [21, 22, 23, 24]) { let st = G(3 + (seed % 3), seed, 'l'), k = 0;
    while (st.phase === 'play' && k++ < 300) {
      if (k % 2 === 0) {
        states++;
        const v1 = VL(st);
        // hide him somewhere else he could be, flip his errands, change every bot's personality: the posse sees the same
        const st2 = clone(st), P = [...JJ.possible(JJ.strip(st)).keys()]; st2.secret.pos = P[(P.indexOf(st.secret.pos) + 1) % P.length] || st.secret.pos; st2.secret.needClothes = !st2.secret.needClothes; st2.secret.needHorse = !st2.secret.needHorse;
        st2.players.forEach(p => { if (p.bot) p.persona = p.side === 'j' ? (p.persona === 'bold' ? 'ghost' : 'bold') : (p.persona === 'cutter' ? 'steady' : 'cutter'); });
        const v2 = VL(st2), side = 'l', mine = [1];
        const show = v => JSON.stringify([H.advice(v, side, { mine }), H.intents(v, side), H.rideOptions(v, v.turn > 0 ? v.turn : 1), H.jesseStatus(v), v.pieces.slice(1).map((_, i) => H.lawStatus(v, i + 1)), [20, 40, 60, 80, 100, 120, 140, 160, 180].map(s => H.stopCard(v, s, side, H.intents(v, side))), H.pieceCard(v, 0, side), H.pieceCard(v, 2, side, H.intents(v, side)), H.whyNotRide(v, 1, 77)]);
        if (show(v1) === show(v2)) same++; else if (changed.length < 3) changed.push(`seed ${seed} k ${k}`);
        for (const x of H.advice(v1, side, { mine })) { nadv++; if (x.text.length > longest.length) longest = x.text; }
        // intents: the engine's lawman bot on the public view, unchanged state
        const before = JSON.stringify(st), I = H.intents(VL(st), 'l'); if (JSON.stringify(st) !== before) itBad++;
        for (const it of I) { its++; let a = JJ.lawBot(VL(st), it.pi); if (a.t === 'cop') { const p2 = JJ.clone(VL(st)); p2.cops.round = p2.slot; a = JJ.lawBot(p2, it.pi); } /* the ride after any hidden officer */ if (!(a.t === 'stay' ? it.to == null : a.to === it.to && a.tk === it.tk)) itBad++; }
        if (st.turn > 0) for (const o of H.rideOptions(VL(st), st.turn)) if (JJ.check(st, st.turn, { t: 'ride', to: o.to, tk: o.tk, via: o.via })) optBad++;
      }
      if (st.turn === 0) { for (const o of H.rideOptions(VJ(st), 0).slice(0, 8)) if (JJ.check(st, 0, { t: 'ride', legs: [{ to: o.to, tk: o.tk, mode: o.mode }] })) optBad++; for (const o of H.rideOptions(VJ(st), 0, { back: true }).slice(0, 4)) if (JJ.check(st, 0, { t: 'ride', legs: [{ to: o.to, tk: o.tk, mode: o.mode }] })) optBad++; }
      st = step(st);
    } }
  ok(!changed.length && same > 100, `the posse's advice, cards, options and intents read only the posse's view (${same} states; changed by his secret or the bots' personalities: ${changed.length ? changed.join(', ') : 'none'})`);
  ok(longest.length <= 170, `advice lines stay short (${nadv} lines, longest ${longest.length}: "${longest}")`);
  ok(its > 100 && itBad === 0, `intents match the engine's own lawman bot on the public view and change nothing (${its} intents, ${itBad} wrong)`);
  ok(optBad === 0, 'every ride listed side by side is a legal ride');
}
{ // Jesse's view: the bots' personalities don't change his intents or his advice
  let st = G(4, 31, 'j'); st = until(st, s => s.slot === 4 && s.turn === 0); const st2 = clone(st); st2.players.forEach(p => { if (p.bot) p.persona = p.persona === 'cutter' ? 'steady' : 'cutter'; });
  ok(JSON.stringify([H.intents(VJ(st), 'j'), H.advice(VJ(st), 'j')]) === JSON.stringify([H.intents(VJ(st2), 'j'), H.advice(VJ(st2), 'j')]) && H.intents(VJ(st), 'j').length === 4, 'Jesse sees each bot lawman\'s likely move; their secret personalities change nothing');
}

// ---- checklists agree with JJ.check over real games ----
{ const agree = { ride: 0, back: 0, fresh: 0, rob: 0, turn: 0 }, bad = [];
  const cmp = (kind, c, err, what) => { if (c.ok === !err) agree[kind]++; else bad.push(`${kind} ${what}: check "${err}" vs ${texts(c).join(', ')}`); };
  let games = 0, states = 0;
  for (let g = 0; g < GAMES; g++) {
    const side = g % 2 ? 'l' : 'j', k = 2 + (g % 4);
    let st = G(k, 1000 + g * 7, side, g % 3 !== 0); games++; let n = 0;
    while (st.phase === 'play' && n++ < 400) {
      const pi = st.turn; states++;
      if (pi === 0) {
        const v = VJ(st), a = st.secret.pos, near = new Set(); for (let s = 1; s <= JJ.NS; s++) if (D[a][s] <= 2) near.add(s); near.add(((a * 37) % JJ.NS) + 1);
        const full = n % 3 === 0;
        for (const to of near) {
          for (const tk of ['w', 'h', 's', 't', 'r', 'b']) cmp('ride', H.rideChecklist(v, 0, { to, tk, mode: tk }), JJ.check(st, 0, { t: 'ride', legs: [{ to, tk, mode: tk }] }), `J ${a}->${to} ${tk}`); /* Dec 18: a back trail and the riverboat are kinds of their own */
        }
        const legs = JJ.jesseLegs(st);
        cmp('back', H.backChecklist(v), legs.some(L => L.tk === 'b') ? null : 'none', 'back');
        // fresh horses: allowed means some two-ride turn goes through; not allowed means the engine refuses one
        const L1 = legs[0], s1 = L1 && JJ.dryLeg(st, L1), L2 = s1 && s1.phase !== 'over' && JJ.jesseLegs(s1, null, null, L1.tk)[0]; /* a double ride: a walk plus one other */
        if (L1 && L2) cmp('fresh', H.freshChecklist(v, false), JJ.check(st, 0, { t: 'ride', legs: [{ to: L1.to, tk: L1.tk, mode: L1.mode }, { to: L2.to, tk: L2.tk, mode: L2.mode }] }), 'fresh');
        for (const L of legs.filter(x => STOP[x.to].bank).slice(0, 4)) cmp('rob', H.robChecklist(v, L.to), JJ.check(st, 0, { t: 'ride', legs: [{ to: L.to, tk: L.tk, mode: L.mode, rob: true }] }), `rob ${L.to}`);
        // a lawman asking on Jesse's turn: not his move, as the rules say
        cmp('turn', H.rideChecklist(VL(st), 1, { to: JJ.ADJ.h[st.pieces[1].pos][0], tk: 'w' }), JJ.check(st, 1, { t: 'ride', to: JJ.ADJ.h[st.pieces[1].pos][0], tk: 'w' }), 'turn');
      } else {
        const v = VL(st), a = st.pieces[pi].pos, near = new Set(); for (let s = 1; s <= JJ.NS; s++) if (D[a][s] <= 1 || (D[a][s] === 2 && s % 3 === 0)) near.add(s);
        for (const to of near) for (const tk of ['w', 'h', 's', 't', 'b']) cmp('ride', H.rideChecklist(v, pi, { to, tk, mode: tk }), JJ.check(st, pi, { t: 'ride', to, tk }), `L${pi} ${a}->${to} ${tk}`);
        cmp('turn', H.rideChecklist(VJ(st), 0, { to: JJ.ADJ.h[st.secret.pos][0], tk: 'w', mode: 'w' }), JJ.check(st, 0, { t: 'ride', legs: [{ to: JJ.ADJ.h[st.secret.pos][0], tk: 'w', mode: 'w' }] }), 'turn');
      }
      st = step(st);
    }
  }
  const tot = Object.values(agree).reduce((a, b) => a + b, 0);
  ok(!bad.length && games >= 50 && agree.ride > 20000 && agree.back > 300 && agree.fresh > 300 && agree.rob > 50 && agree.turn > 1000, `every checklist agrees with JJ.check over ${games} bot games, ${states} states (${Object.entries(agree).map(([k, n]) => `${k} ${n}`).join(', ')}; ${tot} checks)${bad.length ? '; DISAGREE: ' + bad.slice(0, 5).join(' / ') + ` (${bad.length})` : ''}`);
}
// the checklists' words and numbers, staged
{ const st = G(4, 11, 'j'), v = VJ(st), a = st.secret.pos;
  const rail = JJ.MAP.stops.find(s => s.rail && s.id !== a && !JJ.ADJ.t[a].includes(s.id)).id;
  let c = H.rideChecklist(v, 0, { to: rail, tk: 't', mode: 't' }); ok(!c.ok && c.missing.includes('link') && texts(c).includes(`✗ no rail line from ${STOP[a].name} to ${STOP[rail].name}`) && texts(c).includes('✓ 1 train ticket left'), `no rail line: ${texts(c).join(' | ')}`);
  st.secret.needClothes = true; const tr = JJ.ADJ.s[a][0] || JJ.ADJ.t[a][0];
  if (tr) { c = H.rideChecklist(VJ(st), 0, { to: tr, tk: JJ.ADJ.s[a][0] ? 's' : 't', mode: JJ.ADJ.s[a][0] ? 's' : 't' }); ok(!c.ok && c.first === '✗ recognized: no train, stagecoach or riverboat until new clothes at a general store', `recognized: ${c.first}`); }
  st.pieces[0].tickets.b = 0; c = H.backChecklist(VJ(st)); ok(!c.ok && c.first === '✗ no back trails left', `back trail: ${c.first}`);
  st.pieces[0].tickets.f = 0; c = H.freshChecklist(VJ(st)); ok(c.first === '✗ no double rides left', `double rides: ${c.first}`);
  const s3 = clone(st); s3.pieces[0].tickets.f = 1; s3.slot = s3.opts.rounds; c = H.freshChecklist(VJ(s3)); ok(c.first === '✗ the last round: no time for two rides', `fresh horses, last round: ${c.first}`);
  c = H.freshChecklist(VJ(G(4, 11, 'j')), true); ok(c.first === '✗ turn it on before your first ride', 'fresh horses after the first ride');
  const b = JJ.BANKS[0]; st.banks[b] = 4; c = H.robChecklist(VJ(st), b); ok(c.first === '✗ robbed already, in round 4 (once per bank)', `a robbed bank: ${c.first}`);
  c = H.robChecklist(VJ(st), 1); ok(c.first === `✗ no bank at ${STOP[1].name}`, `no bank: ${c.first}`);
  const s4 = G(4, 11, 'j'), nb = JJ.ADJ.h[s4.secret.pos][0]; s4.pieces[2].pos = nb; c = H.rideChecklist(VJ(s4), 0, { to: nb, tk: 'w', mode: 'w' });
  ok(c.first === `✗ Ford is at ${STOP[nb].name}: Jesse can't ride onto a lawman`, `onto a lawman: ${c.first}`);
  const s5 = G(4, 11, 'l'); s5.turn = 1; const L = s5.pieces[1]; L.tickets.t = 0; const r2 = JJ.ADJ.t[L.pos][0];
  if (r2) { c = H.rideChecklist(VL(s5), 1, { to: r2, tk: 't' }); ok(c.first === '✗ no train tickets left', `a lawman out of train tickets: ${c.first}`); }
  const far = JJ.MAP.stops.find(s => D[L.pos][s.id] >= 4).id, w = H.whyNotRide(VL(s5), 1, far);
  ok(/^✗ not one ride from .+: \d+ moves away$/.test(w.c.first), `a stop too far: ${w.title}: ${w.c.first}`);
  c = H.rideChecklist(VL(s5), 1, { to: JJ.ADJ.h[L.pos][0], tk: 'b', mode: 'w' }); ok(c.first === '✗ only outlaws ride back trails and the riverboat', 'a lawman can\'t take a back trail');
}

// ---- the resource flows: replaying each move's flows on the counters gives the next state exactly ----
{ let moves = 0, flows = 0, robs = 0, bad = [];
  for (const seed of [41, 42, 43, 44, 45, 46, 47, 48]) { let st = G(2 + (seed % 4), seed, seed % 2 ? 'l' : 'j'), k = 0;
    while (st.phase === 'play' && k++ < 400) {
      const C = { tk: st.pieces.map(p => Object.assign({}, p.tickets)), loot: st.loot }, seq = st.fx.seq, n = step(st), v = VJ(n);
      for (const e of n.fx.ev.filter(x => x.seq > seq)) {
        for (const f of [H.flowOf(e, C, 'l', v), e.rob ? H.flowOf({ kind: 'rob', rob: e.rob, bags: e.bags }, C, 'l', v) : null]) {
          if (!f) continue; if (f.text) { flows++; if (!/\d → \d/.test(f.text)) bad.push('no numbers: ' + f.text); }
          for (const d of f.d) C.tk[d.pi][d.k] += d.n; C.loot += f.loot; if (f.loot) robs++;
        }
      }
      moves++;
      const want = JSON.stringify({ tk: n.pieces.map(p => p.tickets), loot: n.loot }), got = JSON.stringify(C);
      if (want !== got) bad.push(`seed ${seed} move ${k}: flows ${got} vs state ${want}`);
      st = n;
    } }
  ok(!bad.length && flows > 250 && robs > 0, `every ticket and bag shows as a flow with its numbers: replaying ${flows} flows over ${moves} moves (${robs} robberies) gives each next state's tickets and loot exactly${bad.length ? ': ' + bad.slice(0, 3).join(' / ') : ''}`);
  const st = G(4, 11, 'j'), C = { tk: st.pieces.map(p => Object.assign({}, p.tickets)), loot: 0 }, v = VJ(st);
  let f = H.flowOf({ kind: 'law', piece: 1, tk: 't', to: 20 }, C, 'j', v);
  ok(f.text === `Cole rode by train: train tickets ${C.tk[1].t} → ${C.tk[1].t - 1}`, `Jesse sees (no tickets come to him, Dec 18): "${f.text}"`);
  f = H.flowOf({ kind: 'law', piece: 1, tk: 't', to: 20 }, C, 'l', v);
  ok(f.text === `Cole rode by train: train tickets ${C.tk[1].t} → ${C.tk[1].t - 1}`, `the posse sees: "${f.text}"`);
  f = H.flowOf({ kind: 'rob', rob: 20, bags: 2 }, C, 'j', v);
  ok(f.text === '+2 bags of loot from St. Joseph (you carry 0 → 2: A clean getaway; 2 more for A famous getaway). The bank posts a reward: every lawman +1 horse, stage and train ticket' && f.loot === 2 && f.d.length === 12, `a robbery: "${f.text}"`);
  f = H.flowOf({ kind: 'jesse', slot: 3, tk: 'b', double: true }, C, 'l', v);
  ok(f.text === `Round 3: Jesse rode by a back trail: his back trails 2 → 1, double rides ${C.tk[0].f} → ${C.tk[0].f - 1}`, `his back trail on the posse's screen: "${f.text}"`);
  const store = JJ.MAP.stops.find(s => s.store), stab = JJ.MAP.stops.find(s => s.stables);
  ok(H.errandFlow(store.id, { nc: true, nh: false }, false)[0] === `🧥 New clothes at ${store.name}: trains and stagecoaches are open again. The posse isn't told` && !H.errandFlow(stab.id, { nc: false, nh: true }, false).length /* a new horse is bought or stolen at the start of a turn now */ && H.errandFlow(store.id, { nc: true, nh: true }, true)[0].startsWith('⚠ Recognized!') && !H.errandFlow(store.id, { nc: false, nh: false }, false).length, 'his errands, on his own screen');
}

// ---- cards, status lines, while you were away ----
{ let st = G(4, 11, 'l'); st = until(st, s => s.turn === 1); const v = VL(st), P = JJ.possible(v), inC = [...P.keys()][0], out = JJ.MAP.stops.find(s => !P.has(s.id)).id;
  ok(H.stopCard(v, inC, 'l').lines.some(l => /^He could be here \(/.test(l)) && H.stopCard(v, out, 'l').lines.includes('He can\'t be here (from his log and your moves).'), 'a stop\'s card says if he could be there');
  const c20 = H.stopCard(v, 20, 'l'); ok(c20.title === 'St. Joseph' && /train station/.test(c20.sub) && c20.lines.some(l => /^🏦 Bank: 2 bags/.test(l)), `St. Joseph's card: ${c20.sub}`);
  const pc = H.pieceCard(v, 2, 'l', H.intents(v, 'l')); ok(/^rides (on foot|by \w+)|^walks to/.test(pc.intent) && /\d+ of \d+ possible stops within one ride/.test(pc.status.text), `a bot partner's card: "${pc.intent}" / "${pc.status.text}"`);
  const pj = H.pieceCard(v, 0, 'l'); ok(/could be on \d+ stops/.test(pj.status.text), `his public card: "${pj.status.text}"`);
  const vj = VJ(st), sc = H.stopCard(vj, st.secret.pos, 'j'); ok(sc.lines.includes('You are here.'), 'Jesse\'s own stop card says "You are here."');
  const evs = st.fx.ev.filter(e => e.kind === 'jesse' || e.kind === 'law'), aw = H.away(evs, v, 'l', [1]);
  ok(aw.some(l => /^Round 1: Jesse rode /.test(l)) && /^He could be on \d+ stops now$/.test(aw[aw.length - 1]), `while you were away (posse): ${aw.join(' / ')}`);
  let s2 = G(4, 11, 'j'); const seq = s2.fx.seq; s2 = until(s2, s => s.turn === 0 && s.slot === 2);
  const aj = H.away(s2.fx.ev.filter(e => e.seq > seq), VJ(s2), 'j', [0]);
  ok(aj.length >= 3 && aj.some(l => /^\w+ rode (on foot|by \w+) to [A-Z]/.test(l)) && /^Nearest lawman to your stop now: \w+, \d moves? away$/.test(aj[aj.length - 1]), `while you were away (Jesse): ${aj.join(' / ')}`);
  ok(H.away([], v, 'l', [1]).length === 0, 'a quiet stretch says nothing');
  ok(/^horse \d+ · stage \d+ · train \d+ · \d+ moves? from you$/.test(H.lawStatus(vj, 1).text), `a lawman's status on Jesse's screen: "${H.lawStatus(vj, 1).text}"`);
}

// ---- every trick button says what it does, and a greyed one says why (Andy, Dec 12, 2026) ----
{
  let checked = 0, bad = [], notes = new Set();
  for (let gi = 0; gi < 12; gi++) {
    let st = G(2 + (gi % 4), 300 + gi, 'j', gi % 3 === 0);
    for (let k = 0; k < 400 && st.phase === 'play'; k++) {
      if (st.turn === 0) {
        const v = VJ(st), T = st.pieces[0].tickets, bt = H.trickTip(v, 'back'), ft = H.trickTip(v, 'fresh');
        const backOK = T.b > 0, freshOK = T.f > 0 && st.slot + 1 <= st.opts.rounds;
        checked++;
        if (!/3 nearest towns/i.test(bt.text) || !/posse never sees/.test(bt.text)) bad.push('back text');
        if (!/one on foot and one other/i.test(ft.text) || !/two rounds of your log/.test(ft.text)) bad.push('fresh text');
        if (!!bt.why === backOK || !!ft.why === freshOK) bad.push(`why vs rules at ${st.gid}:${st.slot} (back ${T.b}, fresh ${T.f})`);
        // a greyed Fresh horses agrees with the engine: two legs refused exactly when the tip gives a reason
        const legs = JJ.jesseLegs(st); const L1 = legs.find(L => L.tk === 'w'), L2 = L1 && JJ.jesseLegs(JJ.dryLeg(st, L1), null, null, 'w')[0]; if (L1 && L2) { const err = JJ.check(st, 0, { t: 'ride', legs: [L1, L2] }); if (!!err !== !!ft.why) bad.push(`fresh vs JJ.check: ${err} / ${ft.why}`); }
        if (!bt.sub || !ft.sub || bt.sub.length > 30 || ft.sub.length > 26) bad.push(`subtitle too long: ${bt.sub} / ${ft.sub}`);
        for (const L of legs.slice(0, 6)) { const m = H.modeTip(v, 0, L); if (!m.text || !m.sub || !/posse (sees|can't see)/.test(m.text)) bad.push('mode ' + L.tk + L.mode); if (L.tk === 'b' && /direction \(/.test(m.text)) bad.push('back trail shows a direction'); }
        for (const n of H.trickNotes(v)) { notes.add(n.id); if (!n.text || !n.anchor) bad.push('note ' + n.id); }
      } else {
        const v = VL(JJ.strip(st)); for (const L of JJ.lawLegs(st, st.turn).slice(0, 4)) { const m = H.modeTip(v, st.turn, L); if (!m.text || !m.sub) bad.push('law mode ' + L.tk); }
      }
      st = step(st);
    }
  }
  ok(!bad.length, `trick tips: what Back trail and Fresh horses do, and why when greyed, agree with the rules on ${checked} of Jesse's turns${bad.length ? ': ' + [...new Set(bad)].slice(0, 5).join('; ') : ''}`);
  ok(notes.has('back') && notes.has('fresh') && notes.has('bank'), `first-time notes come up in bot games: ${[...notes].join(', ')}`);
  const st0 = G(4, 5, 'j'), v0 = VJ(st0); v0.pieces[0].tickets.b = 0; v0.slot = v0.opts.rounds;
  ok(H.trickTip(v0, 'back').sub === 'None left' && /no back trails left/i.test(H.trickTip(v0, 'back').why), 'greyed Back trail: "None left"');
  ok(H.trickTip(v0, 'fresh').sub === 'Not on your last round', 'greyed Fresh horses on the last round: "Not on your last round"');
  ok(H.trickTip(VJ(st0), 'fresh', { firstDone: true }).sub === 'Only before your first ride' && H.trickTip(VJ(st0), 'fresh', { on: true, firstDone: true }).why === null, 'Fresh horses after a first ride: greyed with a reason when off, fine when on');
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
