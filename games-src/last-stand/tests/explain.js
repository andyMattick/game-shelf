// node tests/explain.js [games]: the game explains itself (help.js), checked without a browser.
// - the 💡 advice line in staged states (US: tower, card, place, retake, an empty city, lasers, battles, the advance;
//   invader: landing, supply, taking a city; and while the others move), and its lines stay short;
// - advice, intents and the territory status read only the seat's view: shuffling what the seat can't see (the deck
//   order, the US hand for an invader, the dice to come, the rivals' personalities) changes nothing;
// - every checklist agrees with LS.check over 60 real bot wars (the bot's own order and a spread of other orders);
// - the supply warning agrees with the engine: the units it says are cut off are exactly the ones that surrender;
// - the resource-flow toasts carry the right numbers (cities held, cards drawn, reinforcements, towers, surrenders);
// - intents come from the engine's bot ("Next Pacific turn: ...") and the real choices list every attack;
// - "while you were away" sums up the others' turns; the tour has 8 steps a side, each with a title, text and target.
const LS = require('../engine.js'), Help = require('../help.js');
const { N, NT, tot, Z, KINDS } = LS;
const GAMES = +process.argv[2] || 60;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const G = (seed, nInv, opts, human) => {
  const players = [{ name: 'US', bot: human !== 0 }]; for (let i = 0; i < (nInv || 1); i++) players.push({ name: 'Inv' + i, bot: human !== i + 1 });
  return LS.newGame({ seed, players, options: opts });
};
const step = st => LS.apply(st, st.turn, LS.botAction(st, st.turn));
const until = (st, pred, max) => { let k = 0; while (st.phase === 'play' && !pred(st) && k++ < (max || 20000)) st = step(st); return st; };
const V = (st, pid) => Help.view(st, pid);
const top = (st, pid, o) => Help.advice(V(st, pid), pid, o)[0] || { k: 'none', text: '' };
const clone = s => JSON.parse(JSON.stringify(s));
const cityId = name => N.findIndex(n => n.name === name);

// ---------- the advice line, staged ----------
{
  let st = until(G(11, 1, null, 0), s => s.turn === 0 && s.step === 'reinforce');
  let a = top(st, 0); ok(a.k === 'tower' && /^Build a laser tower in .+ \(12 of 12 left\): /.test(a.text) && a.at != null && N[a.at].city, `US first turn: "${a.text}"`);
  const T = Help.towerOptions(V(st, 0), 0);
  ok(T.length >= 3 && T[0].at === a.at && T.every(t => / from the invaders|far from the front/.test(t.text) && /guard/.test(t.text)), `tower choices side by side: ${T.slice(0, 3).map(t => t.text).join(' | ')}`);
  ok(Help.advice(V(st, 0), 0, { skipTower: true })[0].k !== 'tower', 'after "No tower this turn" the advice moves on');
  st = LS.apply(st, 0, { t: 'laserBuild', at: a.at });
  a = top(st, 0); ok(['card', 'retake', 'keep', 'next', 'bare'].includes(a.k), `after the tower: "${a.text}"`);
  // a card in play: where to place its next unit
  st = LS.apply(st, 0, { t: 'play', card: st.hand[0] });
  if (st.pending) { a = top(st, 0); ok(a.k === 'place' && /^Place an? .+ in .+ \(\d+ units? left on "/.test(a.text) || /Nowhere useful/.test(a.text), `a card in play: "${a.text}"`); }
  // a card that retakes an empty occupied city
  let s2 = clone(st); s2.pending = null; const den = cityId('Denver'); s2.own[den] = 1; s2.n[den] = Z(); s2.laser[den] = 0;
  const card = LS.CARDS.findIndex(c => c.title === 'Major airlift!'); s2.hand = [card]; s2.deck = s2.deck.filter(c => c !== card);
  a = top(s2, 0); ok(a.k === 'retake' && a.text.startsWith('Play "Major airlift!": it can retake') && a.card === card, `a card can retake an empty city: "${a.text}"`);
  // an empty US city with invaders next door
  let s3 = clone(st); s3.pending = null; s3.step = 'move'; const c3 = N.find(n => n.city && n.adj.some(y => !N[y].zone && s3.own[y] === 0) && s3.own[n.id] === 0 && n.adj.some(y => !N[y].zone && s3.own[y] === 0 && !N[y].city)).id;
  const y3 = N[c3].adj.find(y => !N[y].zone && s3.own[y] === 0 && !N[y].city); s3.own[y3] = 1; s3.n[y3] = Object.assign(Z(), { i: 2, t: 1 }); s3.n[c3] = Z();
  const all3 = Help.advice(V(s3, 0), 0); a = all3.find(x => x.k === 'bare');
  const k3 = Help.nextDoor(V(s3, 0), c3); a = all3.find(x => x.k === 'bare' && x.at === c3) || a;
  ok(!!a && a.text === `${N[c3].name} is empty with ${k3} invader units next door: move a unit in` && a.at === c3 && k3 >= 3, `an empty city under threat: "${a && a.text}"`);
  ok(Help.statusOf(V(s3, 0), 0, c3).level === 'danger' && Help.statusOf(V(s3, 0), 0, c3).text === `⚠ empty, ${k3} invader units next door: they can walk in`, `its card says so: "${Help.statusOf(V(s3, 0), 0, c3).text}"`);
}
{ // the US advance: walk into an empty occupied city
  let st = until(G(21, 1, null, 0), s => s.turn === 0 && s.step === 'reinforce');
  st = clone(st); st.pending = null; st.step = 'advance'; st.mv = N.map(() => Z()); st.lk = N.map(() => Z());
  const c = N.find(n => n.city && n.adj.some(y => !N[y].zone && st.own[y] === 0 && tot(st.n[y]) > 0)).id, from = N[c].adj.find(y => !N[y].zone && st.own[y] === 0 && tot(st.n[y]) > 0);
  st.own[c] = 2; st.n[c] = Z(); st.laser[c] = 0; st.n[from] = Object.assign(Z(), { i: 1, t: 1, m: 1 });
  const all = Help.advice(V(st, 0), 0), a = all[0];
  ok(a.k === 'retake' && /^Walk into .+: it's empty, so it's American again/.test(a.text), `US advance: "${a.text}"`);
}
{ // battles and lasers
  let st = until(G(33, 2, null, 0), s => s.turn === 0 && s.step === 'battle' && Help.attackOptions(V(s, 0), 0).length > 1, 30000);
  if (st.phase === 'play') {
    const a = Help.advice(V(st, 0), 0), opts = Help.attackOptions(V(st, 0), 0);
    ok(a.some(x => x.k === 'attack' && /^Attack .+ with \d+ units? against \d+: about \d+% to clear it/.test(x.text)) || a.some(x => x.k === 'noattack'), `US battle step: "${a[0].text}"`);
    ok(opts.every(o => /: (a city|mountains|open land), \d+ vs \d+, \d+% to clear, hits on [56]\+$/.test(o.text)), `attack choices side by side: ${opts.slice(0, 3).map(o => o.text).join(' | ')}`);
    // every option is a legal attack with all the fresh units next to it
    ok(opts.every(o => !LS.check(st, 0, { t: 'attack', at: o.at, u: o.pool })), 'every attack choice is a legal order');
  } else ok(false, 'no US battle step found');
  st = until(G(44, 1, null, 0), s => s.turn === 0 && s.step === 'laser', 40000);
  if (st.phase === 'play') { const a = top(st, 0); ok(a.k === 'fire' && /^Fire the .+ tower at .+ \(.+\): 5\+ on a d10/.test(a.text), `laser step: "${a.text}"`); }
}
{ // invaders: landing, a city to take, supply
  let st = G(55, 1, null, 1); let a = top(st, 1);
  ok(a.k === 'land' && /^Land 20 units: .+ is a good zone/.test(a.text) && N[a.at].zone && N[a.at].power === 1, `invader landing: "${a.text}"`);
  st = until(st, s => s.turn === 1 && s.step === 'advance' && s.round === 1);
  st = clone(st); const c = N.find(n => n.city && st.own[n.id] === 0 && n.adj.some(y => !N[y].zone && !N[y].city && st.own[y] === 0)).id, y = N[c].adj.find(q => !N[q].zone && !N[q].city && st.own[q] === 0);
  st.own[y] = 1; st.n[c] = Z(); st.laser[c] = 0; st.n[y] = Object.assign(Z(), { t: 2, i: 1 }); st.mv[y] = Z();
  a = Help.advice(V(st, 1), 1).find(x => x.k === 'take'); const held = LS.invCities(st);
  ok(!!a && /^Walk into .+: it's empty/.test(a.text) && (!N[a.at].city || a.text.includes(`the invaders would hold ${held + 1} of 18`)), `invader advance: "${a && a.text}"`);
  // cut a stack off: the warning names it, and ending the turn surrenders exactly those units
  const s2 = clone(st), deep = N.find(n => !n.zone && s2.own[n.id] === 0 && !n.adj.some(q => s2.own[q] !== 0) && !n.city).id;
  s2.own[deep] = 1; s2.n[deep] = Object.assign(Z(), { h: 2, t: 1 });
  const w = Help.advice(V(s2, 1), 1).find(x => x.k === 'supply'), cut = Help.cutOff(V(s2, 1), 1);
  ok(!!w && w.pri >= 88 && w.text.includes(N[deep].name) && /are cut off from your zones: they surrender at the end of your turn/.test(w.text), `supply warning: "${w && w.text}"`);
  ok(/cut off from its zones/.test(Help.statusOf(V(s2, 1), 1, deep).text), "the stack's card says it is cut off");
  const after = LS.apply(s2, 1, { t: 'next' }), sf = after.fxq.find(f => f.kind === 'supply' && f.pw === 1);
  const lost = sf ? Object.values(sf.lost).reduce((s, u) => s + tot(u), 0) : 0, said = cut.reduce((s, q) => s + q.n, 0);
  ok(sf && lost === said && Object.keys(sf.lost).map(Number).sort().join() === cut.map(q => q.x).sort().join(), `the engine surrenders what the warning said (${said} said, ${lost} surrendered)`);
  // while the others move
  let s3 = until(G(66, 1, null, 0), s => s.turn !== 0 && s.round === 2);
  a = top(s3, 0); ok(a.k === 'watch' && /moves now/.test(a.text), `while the invaders move: "${a.text}"`);
}

// ---------- no peeking, checklists, flows, supply, over real wars ----------
function shuffleHidden(st, seatPw, seed) {
  const s = clone(st); let x = seed | 0 || 7; const rnd = () => ((x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  const sh = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } };
  const pool = s.deck.concat(seatPw === 0 ? [] : s.hand); sh(pool);
  if (seatPw === 0) s.deck = pool; else { s.hand = pool.slice(0, s.hand.length); s.deck = pool.slice(s.hand.length); }
  s.seed = (s.seed ^ 0x5bd1e995) | 0;
  s.players.forEach((p, i) => { if (s.ctrl[seatPw] !== i) p.persona = p.side === 'us' ? LS.US_PERSONAS[(i + seed) % 3] : LS.INV_PERSONAS[(i + seed) % 4]; });
  return s;
}
// a spread of orders to check: the bot's own, and others of every kind at random places
function candidates(st, a, k) {
  const out = [a], h = n => (k * 2654435761 + n * 40503) >>> 0, pick = (arr, n) => arr[h(n) % arr.length];
  const x = h(1) % N.length, y = h(2) % N.length, mine = []; for (let q = 0; q < N.length; q++) if (st.own[q] === st.turn && tot(st.n[q])) mine.push(q);
  out.push({ t: 'laserBuild', at: x }, { t: 'attack', at: y, u: LS.attackPool(st, st.turn, y) }, { t: 'attack', at: x, u: { i: 1 } }, { t: 'next' });
  if (mine.length) { const f = pick(mine, 3), fr = LS.free(st, f); out.push({ t: 'move', from: f, to: pick(N[f].adj, 4), u: fr }, { t: 'move', from: f, to: pick(N[f].adj, 5), u: Object.assign(Z(), { i: fr.i, p: fr.p }) }, { t: 'move', from: f, to: y, u: fr });
    const r = [...LS.reach(st, st.turn, f, fr).keys()]; if (r.length) out.push({ t: 'move', from: f, to: pick(r, 6), u: fr }); }
  const towers = N.filter(n => st.laser[n.id]).map(n => n.id); if (towers.length) out.push({ t: 'fire', from: pick(towers, 7), at: x }, { t: 'fire', from: pick(towers, 8), at: pick(N.map(n => n.id).filter(q => LS.isInv(st.own[q])), 9) });
  out.push({ t: 'fire', from: x, at: y }, { t: 'place', at: x }, { t: 'play', card: h(10) % 32 }, { t: 'land', at: pick(N.filter(n => n.zone).map(n => n.id), 11), k: pick(KINDS, 12) }, { t: 'landAll' }, { t: 'skip' });
  if (st.hand.length) out.push({ t: 'play', card: pick(st.hand, 13) });
  if (st.pending) { const ts = LS.cardTargets(st, LS.cardArea(st.pending.card)); if (ts.length) out.push({ t: 'place', at: pick(ts, 14) }); }
  return out;
}
{
  let agree = 0, dis = 0, same = 0, diff = 0, flows = 0, flowBad = 0, sup = 0, supBad = 0, cheq = 0, intentN = 0, intentBad = 0, longest = '';
  const bad = [], fbad = [], perKind = {};
  for (let g = 0; g < GAMES; g++) {
    const nInv = 1 + (g % 3), opts = { hand: g % 4 !== 1, supply: g % 5 !== 2, turnLimit: g % 9 === 4 ? 0 : 10, shortLasers: g % 6 === 3 };
    const players = [{ name: 'US', bot: true }]; for (let i = 0; i < nInv; i++) players.push({ name: 'I' + i, bot: true });
    let st = LS.newGame({ seed: g * 104729 + 3, players, options: opts }), k = 0, seen = st.fx.seq;
    while (st.phase === 'play' && k++ < 6000) {
      const pw = st.turn, seat = st.ctrl[pw], a = LS.botAction(st, pw), v = V(st, seat);
      // checklists against the rules
      for (const c of candidates(st, a, k + g * 7919)) { const e = LS.check(st, pw, c), cl = Help.checklist(v, seat, c); cheq++; perKind[c.t] = (perKind[c.t] || 0) + 1; if (cl.ok === !e) agree++; else { dis++; if (bad.length < 6) bad.push(`${JSON.stringify(c)} step ${st.step}: check "${e}" vs ${cl.items.map(i => i.text).join(', ')}`); } }
      // another seat's view: it isn't their turn, so every order is blocked
      if (k % 9 === 0) { const other = (seat + 1) % st.players.length, c = Help.checklist(V(st, other), other, a); if (!c.ok && c.missing[0] === 'turn') agree++; else { dis++; if (bad.length < 6) bad.push('other seat ' + JSON.stringify(c.items)); } }
      // no peeking: advice, intents and statuses don't change when the hidden parts do
      if (k % 7 === 3) for (const sid of [0, Math.min(1, st.players.length - 1)]) {
        const h = shuffleHidden(st, st.players[sid].powers[0], k + g), vv = V(st, sid), vh = V(h, sid);
        const t1 = JSON.stringify([Help.advice(vv, sid), k % 21 === 3 ? Help.intents(vv, sid) : 0, [0, 5, 17, 40, 63].map(x => Help.statusOf(vv, sid, x))]);
        const t2 = JSON.stringify([Help.advice(vh, sid), k % 21 === 3 ? Help.intents(vh, sid) : 0, [0, 5, 17, 40, 63].map(x => Help.statusOf(vh, sid, x))]);
        if (t1 === t2) same++; else { diff++; if (diff < 3) console.log('peek diff', t1.slice(0, 300), '\n', t2.slice(0, 300)); }
      }
      if (k % 5 === 0) for (const x of Help.advice(v, seat)) if (x.text.length > longest.length) longest = x.text;
      if (k % 40 === 0) for (const i of Help.intents(v, seat)) { intentN++; if (!/^Next (Pacific|Sierra|Atlantic|USA) turn: /.test(i.text) || (i.at != null && LS.check(Object.assign(clone(st), { turn: i.pw, step: 'battle', attacked: {}, sp: N.map(() => Z()) }), i.pw, { t: 'attack', at: i.at, u: i.u }))) intentBad++; }
      // the supply warning, checked as an invader ends its turn
      const cut = LS.isInv(pw) && a.t === 'next' && st.step === 'advance' ? Help.cutOff(v, pw) : null;
      const before = st; st = LS.apply(st, pw, a);
      if (cut) { const f = st.fxq.find(q => q.seq > before.fx.seq && q.kind === 'supply' && q.pw === pw), n = f ? Object.values(f.lost).reduce((s, u) => s + tot(u), 0) : 0; sup++; if (n !== cut.reduce((s, q) => s + q.n, 0)) supBad++; }
      // resource-flow toasts with the right numbers
      for (const f of st.fxq) if (f.seq > seen) {
        seen = f.seq; const fl = Help.flow(f, V(st, 0), 0, st.own); if (!fl) continue; flows++;
        const held = LS.invCities(st); let good = true;
        if (f.kind === 'move' && N[f.to].city) good = fl.text.includes(`invaders hold ${held} of 18`);
        if (f.kind === 'place' && N[f.at].city) good = fl.text.includes(`invaders hold ${held} of 18`);
        if (f.kind === 'draw') good = fl.text.startsWith(`📻 +${f.n} card`) && fl.text.endsWith(`(hand ${st.hand.length})`) && (f.n <= 2 || fl.text.includes(`+ ${f.n - 2} for`));
        if (f.kind === 'wave') good = fl.text.includes(`+${tot(f.u)} `) && fl.text.includes(`(${tot(st.reserve[f.pw])} still in reserve)`);
        if (f.kind === 'supply') good = fl.text.startsWith(`✂️ ${Object.values(f.lost).reduce((s, u) => s + tot(u), 0)} `);
        if (f.kind === 'laserBuilt') good = fl.text.includes(`(${12 - st.lasersLeft} of 12 built)`);
        if (f.kind === 'laser') good = fl.text.includes(`: ${f.r}, `) && (f.hit === /destroyed/.test(fl.text));
        if (!good) { flowBad++; if (fbad.length < 4) fbad.push(f.kind + ': ' + fl.text); }
      }
    }
  }
  ok(dis === 0 && agree > 20000, `checklists agree with LS.check over ${GAMES} wars (${agree} checks${dis ? `; ${dis} disagree: ${bad.join(' / ')}` : ''}; by order: ${Object.entries(perKind).map(([a, b]) => a + ' ' + b).join(', ')})`);
  ok(diff === 0 && same > 500, `advice, intents and statuses read only the seat's view (${same} states with the hidden parts shuffled, ${diff} changed)`);
  ok(flowBad === 0 && flows > 1000, `resource-flow toasts carry the right numbers (${flows} beats${flowBad ? `; wrong: ${fbad.join(' / ')}` : ''})`);
  ok(supBad === 0 && sup > 100, `the supply warning matches the engine's surrenders (${sup} turn ends, ${supBad} differ)`);
  ok(intentBad === 0 && intentN > 200, `intents say "Next <power> turn:" and are attacks the engine allows (${intentN} intents, ${intentBad} bad)`);
  ok(longest.length <= 160, `advice lines stay short (longest ${longest.length}: "${longest}")`);
}

// ---------- checklists, staged ----------
{
  let st = until(G(77, 1, null, 0), s => s.turn === 0 && s.step === 'reinforce'), v = V(st, 0);
  const usCity = N.find(n => n.city && st.own[n.id] === 0).id, inv = N.find(n => !n.zone && LS.isInv(st.own[n.id])), zone = N.find(n => n.zone).id;
  let c = Help.checklist(v, 0, { t: 'laserBuild', at: usCity }); ok(c.ok && c.items.map(i => i.text).includes('✓ 0 of 12 towers built'), `tower checklist, ready: ${c.items.map(i => i.text).join(' | ')}`);
  const s2 = LS.apply(st, 0, { t: 'laserBuild', at: usCity }); c = Help.checklist(V(s2, 0), 0, { t: 'laserBuild', at: usCity });
  ok(!c.ok && c.missing.join() === 'one,free' && c.first === '✗ one tower a turn: built already', `a second tower: ${c.items.map(i => i.text).join(' | ')}`);
  if (inv) { c = Help.checklist(v, 0, { t: 'laserBuild', at: inv.id }); ok(!c.ok && c.items.some(i => /occupied by the/.test(i.text) && !i.ok), 'a tower in an occupied city: "occupied by the ..."'); }
  c = Help.checklist(v, 0, { t: 'attack', at: usCity, u: {} }); ok(!c.ok && c.first === '✗ the battle step' || /battles happen in the battle step/.test(c.first), `attack in the wrong step: ${c.first}`);
  c = Help.checklist(V(st, 1), 1, { t: 'land', at: zone, k: 'i' }); ok(!c.ok && c.first.startsWith('✗ not your turn: the USA'), `the other seat: ${c.first}`);
  // moving foot without carriers
  let s3 = until(G(88, 1, null, 0), q => q.turn === 0 && q.step === 'move'); s3 = clone(s3);
  const x = N.find(n => !n.zone && s3.own[n.id] === 0 && n.adj.some(y => s3.own[y] === 0 && tot(s3.n[y]) < 3)).id, y = N[x].adj.find(q => s3.own[q] === 0 && tot(s3.n[q]) < 3);
  s3.n[x] = Object.assign(Z(), { i: 2, m: 1 }); s3.mv[x] = Z();
  c = Help.checklist(V(s3, 0), 0, { t: 'move', from: x, to: y, u: { i: 2, m: 1 } });
  ok(!c.ok && c.items.find(i => i.key === 'carry').text === '✗ 2 foot units, 1 mobile unit to carry them (one each; foot walks in the advance)' && !!LS.check(s3, 0, { t: 'move', from: x, to: y, u: { i: 2, m: 1 } }), `foot needs a ride: ${c.first}`);
  c = Help.checklist(V(s3, 0), 0, { t: 'move', from: x, to: y, u: { i: 1, m: 1 } }); ok(c.ok === !LS.check(s3, 0, { t: 'move', from: x, to: y, u: { i: 1, m: 1 } }), 'one foot per mobile unit: agrees with the rules');
}

// ---------- while you were away ----------
{
  const st = G(5, 1, null, 0), v = V(st, 0), den = cityId('Denver'), sea = cityId('Seattle');
  const s2 = clone(st); s2.own[den] = 1; s2.own[sea] = 1;
  const fx = [{ kind: 'wave', pw: 1, u: Object.assign(Z(), { i: 8, t: 4, m: 3, h: 3, b: 2 }) }, { kind: 'move', pw: 1, to: den, cap: { prev: 0, city: true, laser: true } }, { kind: 'move', pw: 1, to: sea, cap: { prev: 0, city: true, laser: false } },
    { kind: 'battle', pw: 1, def: 0, at: den, aLost: Object.assign(Z(), { i: 1 }), dLost: Object.assign(Z(), { i: 2, t: 1 }) }, { kind: 'supply', pw: 3, lost: { [sea]: Object.assign(Z(), { i: 2 }) } }];
  const L = Help.away(fx, V(s2, 0), 0);
  ok(L[0] === `🏙 You lost Denver and Seattle: the invaders hold 2 of 18 cities` && L.includes('🗼 Laser tower lost at Denver') && L.includes('✂️ Cut off from supply: 2 Atlantic units surrendered') && L.includes('⚔️ Battles: you lost 3 units and destroyed 1') && L.includes('🛬 Landed: Pacific 20'), `the summary: ${L.join(' / ')}`);
  ok(Help.away([{ kind: 'turn', pw: 1 }, { kind: 'round', round: 2 }], v, 0).length === 0, 'a quiet turn says nothing');
  const Li = Help.away([{ kind: 'laser', from: den, at: sea, hit: true }, { kind: 'laser', hit: false }, { kind: 'card' }, { kind: 'place', at: sea, k: 'p', cap: { prev: 1, city: true } }], V(s2, 1), 1);
  ok(Li.includes('🗽 America retook Seattle') && Li.includes('🔆 US towers fired 2 times: 1 hit') && Li.includes('📻 America played 1 card: 1 unit dropped in'), `the invaders' summary: ${Li.join(' / ')}`);
}

// ---------- the tour ----------
for (const side of ['us', 'inv']) {
  const T = Help.tourFor(side);
  ok(T.length === 8 && T.every(t => t.id && t.title && t.target && t.text.length > 60 && t.text.length < 420), `${side}: the tour has 8 steps, each with a title, a target and a short text`);
  ok(T.filter(t => t.wait === 'act').length === 1, `${side}: one step waits for the real action ("Try it now")`);
  console.log(`  ${side} tour: ${T.map(t => t.id).join(', ')}`);
}

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
