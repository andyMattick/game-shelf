// node tests/explain.js [games]: the game explains itself (help.js), checked without a browser.
// - the 💡 advice line in staged states (buy, combat, battle, non-combat, place, react, someone else's turn), with numbers;
// - it reads only what the seat may see: the dice to come, the event deck, the rivals' personalities and the other
//   side's sealed orders (or the defender's telegram) are shuffled, and the advice and the intents must not change;
// - every checklist (buy, place, move, retreat) agrees with IFE.check over real all-bot games (default 50);
// - the resource flows: every income, plunder, raid and card-money event carries the right numbers;
// - intents come from the bots' planner and read "Next <power> turn:"; "while you were away"; the tour's steps.
const E = require('../engine.js'), Bots = require('../bots.js'), H = require('../help.js');
const { fork } = require('child_process');
const PART = process.argv[2] === '--games', NG = PART ? 0 : +process.argv[2] || 50; // --games from to, or --games hidden: a helper process
let pass = 0, fail = 0; const VERBOSE = process.env.VERBOSE !== '0';
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const info = m => console.log('     ' + m);
const G = (th, seed, humanSeat, options) => E.newGame({ theater: th || 'eastern', seed: seed || 4242, players: [0, 1].map(i => ({ name: 'P' + i, bot: i !== (humanSeat == null ? 0 : humanSeat) })), options: Object.assign({ signals: false, events: false, weather: false }, options || {}) });
const V = (st, pw) => E.fog(st, pw);
const adv = (st, pw) => { H.clearCache(); return H.advice(V(st, pw), pw); };
const id = (st, n) => E.idOf(st, n);
const texts = c => c.items.map(i => i.text);
const clearUnits = (st, x) => { st.u = st.u.filter(u => u.at !== x); st._m = undefined; touch(st); };
const touch = st => { Object.defineProperty(st, '_m', { value: Math.random(), enumerable: false, configurable: true, writable: true }); };
function addU(st, k, pw, at, n) { for (let i = 0; i < (n || 1); i++) st.u.push({ id: st.nid++, k, pw, at, mv: 0, hit: 0, on: null, from: null, cm: 0, ul: 0, bomb: 0, amph: null, raid: 0 }); touch(st); }
// play bots until power pw must act at the step wanted
function until(st, pred, cap) { let k = 0; while (st.phase === 'play' && !pred(st) && k++ < (cap || 3000)) { const a = E.actor(st); st = E.apply(st, a, Bots.botAction(st, a)); } return st; }

// ---------- the advice reads only what the seat may see ----------
function shuffleHidden(st, pw, seed) {
  const s = JSON.parse(JSON.stringify(st)); s.seed = (s.seed ^ 0x5bd1e995 ^ seed) | 0;
  const pers = Object.keys(Bots.PERSONAS); s.players.forEach((p, i) => { if (s.ctrl[pw] !== i) p.persona = pers[(i + seed) % pers.length]; });
  if (s.ev) s.ev.deck = s.ev.deck.slice().reverse().concat(['ghost-card']);
  if (s.sig) { const mine = E.friendly(s, pw, s.turn), N = E.nodes(s); if (!mine) { for (const o of s.sig.orders || []) o.to = (o.to + 1 + seed) % N.length; s.sig.decoys = (s.sig.decoys || []).concat([{ from: 0, to: 1, size: 'L', kind: 'arm' }]); } else if (s.sig.tel) { s.sig.tel.lvl = 5 - s.sig.tel.lvl; s.sig.tel.attacks = s.sig.tel.attacks.slice().reverse(); } }
  return s;
}
function checkHidden() {
  let same = 0, diff = 0, ints = 0; const bad = [];
  for (const [th, seed, opt] of [['eastern', 8, { signals: true, events: true, weather: true }], ['pacific', 18, { signals: true, events: true, weather: true }], ['eastern', 28, {}]]) {
    let st = G(th, seed, 0, opt), k = 0;
    while (st.phase === 'play' && k++ < 700) {
      const a = E.actor(st);
      if (k % 4 === 0) for (const pw of st.players[0].powers.slice(0, 2)) {
        H.clearCache(); const A1 = JSON.stringify(H.advice(V(st, pw), pw)), I1 = JSON.stringify(H.intents(V(st, pw), pw));
        const s2 = shuffleHidden(st, pw, k); H.clearCache(); const A2 = JSON.stringify(H.advice(V(s2, pw), pw)), I2 = JSON.stringify(H.intents(V(s2, pw), pw));
        if (A1 === A2 && I1 === I2) same++; else { diff++; if (bad.length < 2) bad.push(`${st.step}: ${A1.slice(0, 120)} / ${A2.slice(0, 120)}`); }
        if (I1 !== '[]') ints++;
      }
      st = E.apply(st, a, Bots.botAction(st, a));
    }
  }
  return { same, diff, ints, bad };
}

// ---------- every checklist against the rules, over real games ----------
function checkGames(from, to) {
  const tally = { buy: [0, 0], place: [0, 0], move: [0, 0], retreat: [0, 0] }, bad = []; let rule = 0, reasons = 0;
  for (let g = from; g < to; g++) {
    const th = g % 3 === 2 ? 'pacific' : 'eastern', n = th === 'pacific' && g % 2 ? 3 : 2;
    let st = E.newGame({ theater: th, seed: 1000 + g * 37, players: Array.from({ length: n }, (_, i) => ({ name: 'B' + i, bot: true })), options: { length: 'short', rounds: 6, signals: g % 2 === 0, events: g % 4 < 2, weather: g % 3 === 0 } }), k = 0;
    while (st.phase === 'play' && k++ < 4000) {
      const a = E.actor(st), v = ['buy', 'place', 'combat', 'noncombat', 'battle'].includes(st.step) ? V(st, a) : null, cmp = (key, c, e, what) => { const agree = c.ok === !e; tally[key][agree ? 0 : 1]++; if (!agree && bad.length < 6) bad.push(`${key} ${what}: rules "${e}" vs ${texts(c).join(', ')}`); };
      if (st.step === 'buy' && k % 2 === 0) for (const kk of E.KINDS.concat(['hut', 'cipher'])) cmp('buy', H.buyChecklist(v, a, kk), E.check(st, a, { t: 'buy', k: kk, n: 1 }), kk);
      if (st.step === 'place') { const h = st.held[a]; for (const kk of Object.keys(h).filter(q => h[q] > 0)) for (let x = 0; x < E.nodes(st).length; x += (k % 3) + 1) cmp('place', H.placeChecklist(v, a, kk, x), E.check(st, a, { t: 'place', at: x, k: kk, n: 1 }), `${kk}@${x}`); }
      if ((st.step === 'combat' || st.step === 'noncombat') && k % 3 === 0) {
        const srcs = []; for (let x = 0; x < E.nodes(st).length; x++) { const mv = E.unitsAt(st, x).filter(u => u.pw === a && u.on == null && E.mvLeft(u) > 0); if (mv.length) srcs.push([x, mv]); }
        for (const [x, mv] of srcs.filter((_, i) => i % 5 === k % 5).slice(0, 2)) {
          const u = {}; for (const q of mv) if (!(st.step === 'combat' && q.k === 'aa')) u[q.k] = (u[q.k] || 0) + 1;
          const groups = [u, ...Object.keys(u).map(kk => ({ [kk]: 1 }))];
          for (const uu of groups) { if (!E.tot(uu)) continue; for (let y = 0; y < E.nodes(st).length; y++) { if (y === x) continue; const c = H.moveChecklist(v, a, x, y, uu), e = E.check(st, a, { t: 'move', from: x, to: y, u: uu }); cmp('move', c, e, `${x}>${y}`); if (!c.ok) { reasons++; if (c.missing.includes('rule')) rule++; } } }
        }
      }
      if (st.step === 'battle' && st.battle && E.actor(st) === st.battle.A) cmp('retreat', H.retreatChecklist(v, a), E.check(st, a, { t: 'retreat' }), st.battle.stage);
      st = E.apply(st, a, Bots.botAction(st, a));
    }
  }
  return { tally, bad, rule, reasons };
}
// these two take the longest: helper processes play them while this one goes on, and their answers are read at the end
if (PART) { process.send(process.argv[3] === 'hidden' ? checkHidden() : checkGames(+process.argv[3], +process.argv[4])); process.disconnect(); return; }
const t0 = Date.now(), HELP = 3, helper = (...a) => new Promise((res, rej) => {
  const c = fork(__filename, ['--games', ...a]); let got = null;
  c.on('message', m => { got = m; }); c.on('exit', code => (got ? res(got) : rej(new Error('a helper process stopped with code ' + code))));
}), helpers = [helper('hidden'), ...Array.from({ length: HELP }, (_, i) => helper(Math.floor(NG * i / HELP), Math.floor(NG * (i + 1) / HELP)))];

// ---------- the advice line, staged ----------
{ // buy: Berlin under threat, with a factory there: infantry holds it cheapest, with the count and the price
  let st = G('eastern', 77); const ger = id(st, 'Germany'), pol = id(st, 'Poland');
  clearUnits(st, pol); clearUnits(st, ger); st.own[pol] = 1; addU(st, 'tank', 1, pol, 3); addU(st, 'inf', 1, pol, 1); addU(st, 'inf', 0, ger, 2);
  const a = adv(st, 0)[0];
  ok(a.k === 'defend' && /^Berlin is outnumbered \d+ to 1: infantry holds it cheapest\. (\d+) infantry \(\$(\d+)\) placed there should hold it\.$/.test(a.text) && a.target === ger, `buy, Berlin threatened: "${a.text}"`);
  const m = /(\d+) infantry \(\$(\d+)\)/.exec(a.text); ok(m && +m[2] === 3 * +m[1] && +m[1] <= E.placeLimit(st, ger), 'the count and the price agree, and fit what the factory places');
  const n = +m[1], c = Bots.ctx(V(st, 0), 0); ok(Bots.danger(V(st, 0), c, ger, new Array(n).fill('inf')) < 0.3 && (n === 1 || Bots.danger(V(st, 0), c, ger, new Array(n - 1).fill('inf')) >= 0.3), `${n} infantry is the fewest that hold it (under 30%)`);
  const ps = H.placeStatus(V(st, 0), 0, ger); ok(ps.level === 'danger' && /⚠ \d+ could attack, 2 hold it: \d+% it falls · 🏭 places 8 a turn/.test(ps.text), `Berlin's status line: "${ps.text}"`);
}
{ // buy: nothing threatened: spend; then over capacity; then done
  let st = G('eastern', 77);
  let a = adv(st, 0); const sp = a.find(x => x.k === 'spend'); ok(!!sp && sp.text === `$${st.money[0]} to spend; your factories place ${H.capacity(st, 0).land} new units this turn. Infantry ($3) holds ground, tanks ($6) take it.`, `buy, nothing bought: "${sp && sp.text}"`);
  st.money[0] = 200; st = E.apply(st, 0, { t: 'buy', k: 'inf', n: 15 }); a = adv(st, 0); const ov = a.find(x => x.k === 'over');
  ok(!!ov && ov.text === `Your factories place 12 this turn: 3 of what you buy will wait for a later turn.`, `buy, more than the factories place: "${ov && ov.text}"`);
}
{ // the first combat move of a real game: the planner's attack with its odds; the option is legal; the forecast agrees
  let st = until(G('eastern', 11), s => s.step === 'combat' && E.actor(s) === 0);
  const a = adv(st, 0)[0], g = H.planAttacks(V(st, 0), 0)[0];
  ok(a.k === 'attack' && /^Attack .+ with \d+ units from .+: \d+% to win, you lose ~\$\d+, they lose ~\$\d+\.$/.test(a.text) && a.target === g.to, `combat: "${a.text}"`);
  ok(g.groups.every(q => Object.keys(q.u).every(k => E.unitsAt(st, q.from).filter(u => u.pw === 0 && u.k === k).length >= q.u[k])), 'each group is named by where its units stand now');
  const pa = H.planAttacks(V(st, 0), 0), lg = pa.map(x => ({ x, q: x.groups.find(q => !E.nodes(st)[q.from].sea && !E.check(st, 0, { t: 'move', from: q.from, to: x.to, u: q.u })) })).find(z => z.q);
  ok(!!lg, 'a suggested attack has a group that can move there now, over land');
  const opts = lg ? H.attackOptions(V(st, 0), 0, lg.q.from, lg.q.u) : [];
  ok(opts.length >= 2 && opts.every(o => !E.check(st, 0, o.a)) && opts.some(o => o.to === lg.x.to), `the choices for that stack: ${opts.length} targets in reach, every one legal (${opts.slice(0, 3).map(o => o.text).join(' | ')})`);
  ok(opts.every(o => o.empty || (o.win >= 0 && o.win <= 1 && o.aLoss >= 0)), 'each choice has its odds and losses');
}
{ // battle: a hopeless attack after a round of fire says to retreat; before the first round the retreat checklist says why not
  let st = until(G('eastern', 11), s => s.step === 'combat' && E.actor(s) === 0);
  const pol = id(st, 'Poland'), bel = id(st, 'Belorussia'); clearUnits(st, bel); addU(st, 'inf', 1, bel, 9); addU(st, 'art', 1, bel, 2);
  const tank = st.u.find(u => u.pw === 0 && u.at === pol && u.k === 'tank'); st = E.apply(st, 0, { t: 'move', from: pol, to: bel, ids: [tank.id] });
  st = E.apply(st, 0, { t: 'next' });   // the only battle: nothing else has moved
  if (st.battle && st.battle.at === bel) {
    const rc = H.retreatChecklist(V(st, 0), 0); ok(!rc.ok && texts(rc).includes('✗ retreat comes after a round of fire') && !!E.check(st, 0, { t: 'retreat' }), `before the first round: ${texts(rc).join(' | ')}`);
    st.seed = 5; st = E.apply(st, 0, { t: 'fight' });
    if (st.battle && st.battle.stage === 'decide') { const a = adv(st, 0)[0]; ok(a.k === 'retreat' && /^The odds have turned \(\d+% to win from here\): retreat to save what is left\.$/.test(a.text), `a lost cause: "${a.text}"`); ok(H.retreatChecklist(V(st, 0), 0).ok && !E.check(st, 0, { t: 'retreat' }), 'the retreat checklist is all ticks, and the rules agree'); }
    else ok(true, 'the tank was lost in the first round (no retreat to advise)');
  } else ok(false, 'staged battle not reached');
}
{ // non-combat: a fighter with nowhere to land says where to fly
  let st = until(G('eastern', 11), s => s.step === 'noncombat' && E.actor(s) === 0);
  const sea = id(st, 'South Baltic'); addU(st, 'ftr', 0, sea, 1); const f = st.u[st.u.length - 1]; f.mv = 2; f.cm = 1;
  const a = adv(st, 0)[0], m = /^Your fighter at (.+) has nowhere to land yet: fly it to (.+)\.$/.exec(a.text);
  const at = m ? id(st, m[1]) : -1, y = m ? id(st, m[2]) : -1, pf = st.u.find(u => u.pw === 0 && u.k === 'ftr' && u.at === at);
  ok(a.k === 'planes' && !!pf && !E.landingOK(st, 0, at, 'ftr', 0) && E.landingOK(st, 0, y, 'ftr', 1) && E.airDist(st, at)[y] <= E.mvLeft(pf), `non-combat, a fighter with nowhere to land: "${a.text}"`);
  ok(pf && !E.check(st, 0, { t: 'move', from: at, to: y, u: { ftr: 1 } }), 'and that flight is legal');
}
{ // the plane landing rule as a checklist (combat move): a fighter that would have nowhere to land
  let st = until(G('eastern', 11), s => s.step === 'combat' && E.actor(s) === 0); const ger = id(st, 'Germany'), b = E.board(st.th);
  addU(st, 'ftr', 0, ger, 1); let found = null;
  for (let y = 0; y < b.NL && !found; y++) { if (!E.isEnemy(st, st.own[y], 0) || !E.unitsAt(st, y).some(u => u.pw === 1)) continue; const d = b.DA[ger][y]; if (d < 2 || d > 4) continue; if (!E.canLandWithin(st, 0, y, 'ftr', 4 - d)) found = y; }
  if (found != null) {
    const c = H.moveChecklist(V(st, 0), 0, ger, found, { ftr: 1 }), err = E.check(st, 0, { t: 'move', from: ger, to: found, u: { ftr: 1 } });
    ok(!c.ok && c.missing.includes('land') && texts(c).some(t => /^✗ no land of yours within \d moves? after the battle: this fighter would be lost$/.test(t)) && /nowhere to land/.test(err || ''), `a fighter too far out: ${texts(c).join(' | ')} (rules: ${err})`);
  } else ok(false, 'no far target found for the plane checklist');
}
{ // place: where to put the new units; a place that isn't a factory says why; nothing left: end turn with the income
  let st = until(G('eastern', 11), s => s.step === 'place' && E.actor(s) === 0);
  const h = st.held[0], k = Object.keys(h).find(q => h[q] > 0);
  const a = adv(st, 0)[0]; ok(a.k === 'place' && /^Place your .+ at .+(: nearest the front|: it is in danger \(\d+%\))\. Or "Place the rest for me"\.$/.test(a.text), `place: "${a.text}"`);
  const pol = id(st, 'Poland'), c = H.placeChecklist(V(st, 0), 0, k === 'fac' ? 'inf' : k, pol);
  ok(!c.ok && texts(c).some(t => /^✗ (new units appear at your factories \(gold places\)|ships go into a sea zone)$/.test(t)) && !!E.check(st, 0, { t: 'place', at: pol, k, n: 1 }), `placing in Poland: ${texts(c).join(' | ')}`);
  st = E.apply(st, 0, { t: 'placeAll' });
  if (st.step === 'place' || st.turn === 0) { const e = adv(st, 0).find(x => x.k === 'end'); ok(!e || /^End turn: you collect \$\d+/.test(e.text), 'end turn with the income'); }
  const s2 = until(G('eastern', 11), s => s.step === 'place' && E.actor(s) === 0); s2.held[0] = {}; const inc = E.incomeOf(s2, 0).total, e2 = adv(s2, 0)[0];
  ok(e2.k === 'end' && e2.text === `End turn: you collect $${inc}.`, `nothing left to place: "${e2.text}"`);
}
{ // someone else's turn, and the reaction to an intercept (Signals on)
  let st = until(G('eastern', 11, 1, { signals: true }), s => s.step === 'react' && E.actor(s) === 1);
  const a = adv(st, 1)[0]; ok(a.k === 'react' && (/^The telegram names .+: dig in there \(\+1 defence in the first round\) or reinforce it\.$/.test(a.text) || /^Read the telegram/.test(a.text)), `react: "${a.text}"`);
  st = E.apply(st, 1, { t: 'next' }); const w = adv(st, 1)[0]; ok(w.k === 'wait' || w.k === 'watch', `the enemy's turn: "${w.text}"`);
}
{ // buy checklists, with numbers; China's limits; and they agree with the rules
  let st = G('eastern', 77); st.money[0] = 4;
  let c = H.buyChecklist(V(st, 0), 0, 'tank'); ok(!c.ok && texts(c).includes('✗ $4 of $6') && texts(c).includes('✓ your buy step') && !!E.check(st, 0, { t: 'buy', k: 'tank', n: 1 }), `a tank with $4: ${texts(c).join(' | ')}`);
  c = H.buyChecklist(V(st, 0), 0, 'inf'); ok(c.ok && !E.check(st, 0, { t: 'buy', k: 'inf', n: 1 }), 'infantry with $4: all ticks');
  let p = E.newGame({ theater: 'pacific', seed: 3, players: [{ name: 'A', bot: true }, { name: 'B' }], options: { signals: false, events: false, weather: false } });
  p = until(p, s => s.turn === 2 && s.step === 'buy'); c = H.buyChecklist(V(p, 2), 2, 'tank'); ok(!c.ok && texts(c).includes('✗ China buys only infantry and artillery'), `China and tanks: ${texts(c).join(' | ')}`);
  st = G('eastern', 77, 0, { signals: true }); st.money[0] = 50; st.sig.lvl[1] = 0; c = H.buyChecklist(V(st, 0), 0, 'cipher'); ok(!c.ok && texts(c).includes("✗ the enemy can't read your code at all yet"), `a cipher when nobody reads you: ${texts(c).join(' | ')}`);
}

// ---------- intents ----------
{ let st = G('eastern', 11); H.clearCache(); const I = H.intents(V(st, 0), 0);
  ok(I.length > 0 && I.every(g => g.pw === 1 && /^Next Soviet Union turn: likely attacks .+ with \d+ units? from .+ \(\d+% to win if nothing changes\)$/.test(g.text) && g.n === E.tot(g.u)), `Germany's first turn: ${I.length} Soviet intents ("${I[0] && I[0].text}")`);
  // they are the bots' own plan: playing the Soviet turn from this board attacks the first intent's target
  const c = JSON.parse(JSON.stringify(st)); Object.assign(c, { turn: 1, step: 'combat', battles: [], battle: null, capT: {}, cart: {} }); for (const u of c.u) Object.assign(u, { mv: 0, from: null, cm: 0 });
  const plan = Bots.makePlan(c, 1); ok(plan.orders.some(o => o.to === I[0].to), 'the top intent is a target of the Soviet bot\'s own plan from this board');
  st = until(st, s => s.turn === 1 && s.step === 'combat'); H.clearCache(); ok(H.intents(V(st, 0), 0).length === 0, 'no intents while the enemy is moving (its real moves are on the map)');
}

// ---------- resource flows: every gain and loss of money carries its numbers ----------
{ let inc = 0, incBad = 0, plu = 0, pluBad = 0, raid = 0, raidBad = 0, card = 0, cardBad = 0, statusBad = 0;
  for (const [th, seed] of [['eastern', 5], ['pacific', 6], ['eastern', 7], ['pacific', 8], ['eastern', 9]]) {
    let st = E.newGame({ theater: th, seed, players: [{ name: 'A', bot: true }, { name: 'B', bot: true }] }), k = 0;
    while (st.phase === 'play' && k++ < 3000) {
      const a = E.actor(st), before = st, act = Bots.botAction(st, a), seq = st.fx.seq;
      const status = st.step === 'place' ? H.powerStatus(V(st, st.turn), st.turn) : null;
      st = E.apply(st, a, act);
      const fresh = st.fxq.filter(f => f.seq > seq);
      for (const f of fresh) {
        if (f.kind === 'income') { inc++; const exp = E.incomeOf(before, f.pw); if (f.n !== exp.total || (!f.capLost && f.parts.reduce((s, p) => s + p[1], 0) !== f.n)) incBad++; if (status && f.pw === before.turn && status.income !== f.n) statusBad++; }
        if (f.kind === 'capture' && f.plunder) { plu++; if (before.money[f.prev] !== f.plunder) pluBad++; }
        if (f.kind === 'raid') { raid++; if (before.money[f.def] - st.money[f.def] !== f.dmg || f.dmg < 0) raidBad++; }
        if (f.kind === 'money') { card++; if (!(Number.isInteger(f.n))) cardBad++; }
      }
      // the money of the power that collected: before + income (+ plunder it took) = after
      for (const f of fresh.filter(q => q.kind === 'income')) { const pl = fresh.filter(q => q.kind === 'capture' && q.plunder && q.by === f.pw).reduce((s, q) => s + q.plunder, 0); if (st.money[f.pw] !== before.money[f.pw] + f.n + pl && !fresh.some(q => q.kind === 'raid' || q.kind === 'money')) incBad++; }
    }
  }
  ok(inc > 100 && incBad === 0, `income events: ${inc}, each with the right total, its parts adding up, and the treasury rising by it (${incBad} wrong)`);
  ok(statusBad === 0, 'the place step\'s "+$N a turn" status matches the income collected at the end of the turn');
  ok(pluBad === 0, `captured treasuries: ${plu} events with the right amount`);
  ok(raidBad === 0, `bombing raids: ${raid} events, the money lost matches the damage`);
  ok(cardBad === 0, `event-card money: ${card} events with whole amounts`);
  info(`flows seen: ${inc} incomes, ${plu} treasuries seized, ${raid} raids, ${card} card payments`);
}

// ---------- while you were away ----------
{ let st = G('eastern', 11, 1); st = until(st, s => s.turn === 0 && s.step === 'buy' && s.round === 2, 6000);
  // gather the events from the end of the Soviets' first turn to the start of their second
  let s0 = G('eastern', 11, 1); s0 = until(s0, s => s.turn === 1 && s.step === 'place'); const buf = []; let seq = s0.fx.seq;
  while (s0.phase === 'play' && !(s0.turn === 1 && s0.round === 2)) { const a = E.actor(s0); s0 = E.apply(s0, a, Bots.botAction(s0, a)); for (const f of s0.fxq) if (f.seq > seq) buf.push(f); seq = s0.fx.seq; }
  const L = H.away(buf, V(s0, 1), [1]);
  ok(L.length >= 2 && L.some(l => /^💰 You collected \$\d+/.test(l)) && L.some(l => /^(⚔|🚩|🛒)/.test(l)), `the Soviets' summary: ${L.slice(0, 4).join(' / ')}`);
  const inc = buf.find(f => f.kind === 'income' && f.pw === 1); ok(!!inc && L.some(l => l.startsWith(`💰 You collected $${inc.n}`)), 'the summary\'s income is the income event\'s');
  ok(H.away([{ kind: 'turn', pw: 0 }, { kind: 'round', round: 2 }], V(s0, 1), [1]).length === 0, 'a quiet stretch says nothing');
}

// ---------- the tour ----------
const steps = o => H.tourSteps(o).map(t => t.id).join(), SIM = { simul: true, signals: true }, TURNS = { simul: false, signals: true };
for (const [mode, o] of [['simultaneous rounds', SIM], ['taking turns', TURNS]]) {
  const T = H.tourSteps(o);
  ok(T.length >= 6 && T.length <= 10 && T.every(t => t.id && t.title && t.target && t.text.length > 60 && t.text.length < 420), `${mode}: the tour has ${T.length} steps, each with a title, a target and a short text (longest ${Math.max(...T.map(t => t.text.length))})`);
  ok(new Set(T.map(t => t.id)).size === T.length, `${mode}: no step comes twice`);
  ok(T.filter(t => t.wait === 'act').length === 1 && /Try it now/.test(T.find(t => t.wait === 'act').title), `${mode}: one step says "Try it now" and waits for the real action`);
}
ok(H.TOUR.every(t => H.tourSteps(SIM).includes(t) || H.tourSteps(TURNS).includes(t)), 'every step belongs to a tour somebody sees');
ok(H.tourSteps({ signals: false }).length === H.tourSteps(TURNS).length - 1 && !steps({ signals: false }).split(',').includes('orders') && steps(TURNS).split(',').includes('orders'), 'taking turns, the Signals step shows only when Signals is on');
ok(steps({ simul: true, signals: false }) === steps(SIM), 'in simultaneous rounds the codebreakers work with Signals off too, so their steps always show');
ok(steps(TURNS) === 'goal,steps,buy,try,orders,attack,enemy,land,defences,income', 'taking turns, the steps follow a first turn: goal, the five steps, buying, try it, orders, attack, enemy plans, landing planes, wire and mines, income');
ok(steps(SIM) === 'goal,round,buy,try,code,plan,labels,enemy,defences,clash', 'in simultaneous rounds they follow a first round: goal, everyone at once, buying, try it, orders in code, planning, labels, enemy plans, wire and mines, battles and Reinforce');

// ---------- every advice line is short enough for the dock ----------
{ let longest = ''; for (const th of ['eastern', 'pacific']) { let st = G(th, 31, 0, { signals: true, events: true, weather: true }), k = 0; while (st.phase === 'play' && k++ < 900) { const a = E.actor(st); if (k % 3 === 0) { H.clearCache(); for (const x of H.advice(V(st, a), a)) if (x.text.length > longest.length) longest = x.text; } st = E.apply(st, a, Bots.botAction(st, a)); } }
  ok(longest.length <= 190, `advice lines stay short (longest ${longest.length}: "${longest}")`); }

// ---------- every checklist agrees with the rules over real games ----------
Promise.all(helpers).then(([hid, ...parts]) => {
  { const { same, diff, ints, bad } = hid;
  ok(diff === 0 && same > 150 && ints > 20, `advice and intents read only the seat's view (${same} states, ${ints} with intents, ${diff} changed by hidden information${bad.length ? ': ' + bad.join(' // ') : ''})`); }
  const tally = { buy: [0, 0], place: [0, 0], move: [0, 0], retreat: [0, 0] }, bad = []; let rule = 0, reasons = 0;
  for (const q of parts) { for (const k in tally) { tally[k][0] += q.tally[k][0]; tally[k][1] += q.tally[k][1]; } bad.push(...q.bad); rule += q.rule; reasons += q.reasons; }
  info(`checklists against IFE.check: ${Object.keys(tally).map(k => `${k} ${tally[k][0]} agree / ${tally[k][1]} disagree`).join('; ')}`);
  for (const key in tally) ok(tally[key][1] === 0 && tally[key][0] > (key === 'retreat' ? 100 : 1000), `the ${key} checklist agrees with IFE.check (${tally[key][0]} checks${tally[key][1] ? `, ${tally[key][1]} disagree: ${bad.filter(b => b.startsWith(key)).join(' / ')}` : ''})`);
  info(`${NG} games in ${Math.round((Date.now() - t0) / 1000)} s; the move checklist named the reason itself in ${reasons - rule} of ${reasons} refusals (${Math.round((reasons - rule) / Math.max(1, reasons) * 100)}%), and gave the rules' own words for the rest`);
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
}, e => { console.log('FAIL ' + e.message); process.exit(1); });
