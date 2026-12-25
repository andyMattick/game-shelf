// node tests/explain.js [games]: the game explains itself (help.js, words.js, advisors.js), checked without a browser.
// - the 💡 advice line in staged states (US: Reinforcements, a tower lost, people held in a pod, a beacon, a pen, a nest,
//   walls, hijacked gear, a hauler, the Field Guide; alien: its goal, what the humans know), and its lines stay short;
// - the advisors' suggestions, side by side: each says what and why, sets up a legal move, and goes away once done;
// - advice, suggestions, intents and warnings read only what the seat may see: shuffling what it can't (the deck order,
//   the dice to come, the sealed plans, the other vaults), or dealing other races, changes nothing;
// - every checklist agrees with the engine over real bot wars (the bot's own orders and a spread of other orders), and
//   the reasons "why can't they go there" agree with the engine's reach;
// - the countdown warning agrees with the engine: the people it says are shipped off are exactly the ones that go;
// - the end-of-round lines carry the right numbers (battles, dice, progress, people taken, held and shipped off, traits,
//   the hold-out count), and so do the cards;
// - intents are places the race's real goal wants, with its units in reach, and only once its goal is confirmed;
// - the round summary says what happened, city by city; the tour has 7 steps, each with a title, text and target.
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
// the content files the page loads, in its order, then the rules and the words
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
for (const m of HTML.matchAll(/<script src="(content\/[^"?]+)/g)) require(path.join(ROOT, m[1]));
const LS = require('../engine.js'), Bots = require('../bots.js'), Help = require('../help.js'), Words = require('../words.js'), Adv = require('../advisors.js');
const R = LS.R(), HUMAN = 0;
const GAMES = +process.argv[2] || 24;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const clone = s => JSON.parse(JSON.stringify(s)), J = JSON.stringify;
// a war all bots play: G.st, and the vaults (each alien seat's secrets, kept off the state)
const newWar = (seed, o) => { const w = LS.newWar(Object.assign({ seed, seats: [{ name: 'US', bot: true }, {}, {}, {}], dealKey: 'explain:' + seed }, o || {})); return { st: w.st, V: w.vaults, made: {} }; };
// the next thing the bots do: { s, a, plan }. A seat's plan is made once, when it seals, and the same plan is opened
function nextAct(G) {
  const st = G.st, s = LS.actor(st), w = st.wait;
  if (w.kind === 'answer' || w.kind === 'audit') { const d = Bots.decide(st, s, G.V[s]); return { s, a: d.a, pend: d.pend }; }
  if (!w.opening) { const p = s === HUMAN ? Bots.humanPlan(st, w.kind) : Bots.alienPlan(st, s, G.V[s], w.kind); G.made[s] = p; return { s, a: { t: 'seal', h: LS.simHash(p.plan, p.salt) } }; }
  const p = G.made[s]; return { s, a: { t: 'open', plan: p.plan, salt: p.salt }, pend: p.pend };
}
function doAct(G, d) { if (d.pend) G.V[d.s] = Object.assign({}, G.V[d.s], { pend: d.pend }); G.st = LS.apply(G.st, d.s, d.a); for (const q in G.V) G.V[q] = LS.vaultSync(G.st, G.V[q]); return G.st.fx; }
const until = (G, pred, max) => { let k = 0; while (G.st.phase === 'play' && !pred(G.st) && k++ < (max || 3000)) doAct(G, nextAct(G)); return G; };
const fresh = (st, kind) => st.wait.kind === kind && !st.wait.opening && !Object.keys(st.wait.seal).length;   // nobody has pressed Done yet
const adviceText = (st, seat, V) => (Help.advice(st, seat, V) || { text: '' }).text;
const nm = (st, c, x) => LS.CITY(st, c).spaces[x].name;
const low = t => t.replace(/^The /, 'the ');

// ---------- the advice line and the advisors, staged ----------
{ // placing: Reinforcements go to the city under the most pressure, whose radio tower you hold
  let st = null; for (let seed = 11; !st; seed++) { const s = newWar(seed).st; if (LS.humanPools(s).some(p => p.kind === 'rally')) st = s; }
  st = clone(st); const add = (o, c, at, k, n) => { for (let i = 0; i < n; i++) LS.test.addUnit(st, o, c, at, k); };
  const free = c => LS.CITY(st, c).spaces.findIndex((p, x) => p.kind === 'big' && !LS.unitsAt(st, c, x).length); add(2, 1, free(1), 'g', 9);
  let a = Help.advice(st, HUMAN); ok(a.c === 1 && a.text === `💡 ${LS.CITY(st, 1).name} is under the most pressure: put your Rally troops there.`, `US first round: "${a.text}"`);
  const A = Adv.advise(st), P = A.filter(q => q.act && q.act.t === 'place');
  ok(P.length >= 1 && A.every(q => q.text.length > 12 && q.why.length > 12 && Adv.member(q.who).name) && P.every(q => !LS.placeError(st, HUMAN, { place: q.act.list })), `placing ideas side by side, each with a reason: ${P.map(q => `${q.text} (${q.why})`).join(' | ')}`);
  ok(P.some(q => q.c === 1 && LS.humanPools(st).find(p => p.i === q.act.list[0][4]).kind === 'rally'), 'the advisor sends Reinforcements to that city too');
  ok(!Adv.advise(st, { skip: new Set([P[0].id]) }).some(q => q.id === P[0].id), 'after "Not now" the advisors move on');
  ok(!Adv.advise(st, { placed: P.flatMap(q => q.act.list) }).some(q => P.some(p => p.id === q.id)), 'once those troops are placed the idea is gone');
  // the tower of that city lost: the troops go elsewhere; every tower lost: nowhere to go
  const s2 = clone(st); s2.cities[1].sp[LS.CITY(s2, 1).relay].own = 2; a = Help.advice(s2, HUMAN); ok(a.c != null && a.c !== 1 && LS.rallyOk(s2, a.c) && Adv.advise(s2).filter(q => q.act && q.act.t === 'place' && LS.humanPools(s2).find(p => p.i === q.act.list[0][4]).kind === 'rally').every(q => q.c !== 1), `that city's tower lost: "${a.text}"`);
  s2.cities.forEach((cs, c) => { cs.sp[LS.CITY(s2, c).relay].own = c + 1; }); a = Help.advice(s2, HUMAN); ok(/^💡 You hold no radio tower: Rally troops have nowhere to go/.test(a.text) && !s2.cities.some((x, c) => LS.rallyOk(s2, c)), `no tower at all: "${a.text}"`);
  const s3 = clone(st); s3.cards.guer = s3.cards.guer.map(g => Object.assign(g, { kind: 'tactic', u: {} })); ok(/^💡 Nothing to place but your cards/.test(adviceText(s3, HUMAN)), `no troops to place: "${adviceText(s3, HUMAN)}"`);
}
{ // orders: one staged state for each kind of advice, the most pressing thing first
  const G = until(newWar(21), s => fresh(s, 'plan')), base = clone(G.st); base.caps = []; base.hauls = []; base.flk = []; base.cities.forEach(cs => cs.sp.forEach(s => { s.t = 'ok'; })); for (const s of base.seats.slice(1)) s.nk = [];
  const st0 = () => clone(base), at = (st, c, kind) => LS.CITY(st, c).spaces.findIndex(p => p.kind === kind), sn = (st, c, x) => LS.sname(st, c, x);
  let st = st0(), a = Help.advice(st, HUMAN); ok(/^💡 Strike where you are strong/.test(a.text), `nothing special: "${a.text}"`);
  st = st0(); const relay = LS.CITY(st, 1).relay; st.cities[1].sp[relay].own = 2; a = Help.advice(st, HUMAN);
  ok(a.c === 1 && a.at === relay && a.text === `💡 ${LS.CITY(st, 1).name} has lost its radio tower: no Rally troops and no shared notes there. Retake it.`, `a tower to retake: "${a.text}"`);
  st = st0(); st.guide[0][1] = Object.assign(LS.guideEntry(st, 0, 1), { seen: 1 }); const five = st.seats[1].fields.filter(f => f !== 'marks').slice(0, R.KNOW.share); for (const f of five) st.guide[0][1].fo[f] = R.FIELDS[f].values.slice(1); a = Help.advice(st, HUMAN);
  ok(a.guide === 0 && a.text.includes(`your clues pin down ${five.length} traits. Share intel to verify them?`), `the Field Guide: "${a.text}"`);
  st = st0(); st.flk.push({ c: 0, r: st.round }); a = Help.advice(st, HUMAN); ok(a.c === 0 && a.text.includes('flickered') && a.text.includes('Going dark'), `a flicker: "${a.text}"`);
  st = st0(); const hood = at(st, 0, 'hood'); st.cities[0].sp[hood].t = 'nest'; a = Help.advice(st, HUMAN); ok(a.at === hood && a.text.startsWith(`💡 A nest at ${sn(st, 0, hood)} breeds`), `a nest: "${a.text}"`);
  st = st0(); st.hauls.push({ id: 1, s: 2, c: 1, at: at(st, 1, 'big'), n: 1, r: st.round }); a = Help.advice(st, HUMAN); ok(a.c === 1 && /^💡 A salvage hauler is on the road at .+ to ambush it\.$/.test(a.text), `a hauler: "${a.text}"`);
  st = st0(); const u = st.u.find(q => q.o === HUMAN && q.k === 'h'); u.hj = { s: u.c + 1, r: st.round, tell: R.TELLS[0].id }; a = Help.advice(st, HUMAN); ok(a.c === u.c && a.at === u.at && a.text.startsWith(`💡 Your technical at ${sn(st, u.c, u.at)} is hijacked`), `hijacked gear: "${a.text}"`);
  st = st0(); const ring = LS.CITY(st, 2).ring, need = LS.wallNeed(st, 2); ring.slice(0, need - 2).forEach(i => { st.cities[2].wall[i] = 3; }); a = Help.advice(st, HUMAN); ok(LS.ringWalls(st, 3) === need - 2 && a.c === 2 && a.text.includes(`${need - 2} of ${need} roads into your tower and gateways are walled`), `walls closing: "${a.text}"`);
  st = st0(); const big = at(st, 0, 'big'); Object.assign(st.cities[0].sp[big], { t: 'pen', own: 1, go: 1, pris: 3, po: 1 }); a = Help.advice(st, HUMAN); ok(a.at === big && a.text === `💡 3 prisoners in the pen at ${sn(st, 0, big)}. Break it open: they join you.`, `a pen: "${a.text}"`);
  st = st0(); st.seats[3].nk = [{ i: 0, at: hood }]; st.seats[3].nd = []; a = Help.advice(st, HUMAN); ok(a.c === 2 && a.at === hood && /^💡 A link node is known at /.test(a.text), `a beacon to destroy: "${a.text}"`);
  // people held come first, the soonest to go first
  st.caps = [{ id: 1, s: 1, c: 0, at: big, n: 1, f: 0, r: 1, due: st.round + 2 }, { id: 2, s: 2, c: 1, at: at(st, 1, 'big'), n: 2, f: 0, r: 1, due: st.round }]; a = Help.advice(st, HUMAN);
  ok(a.c === 1 && a.text === `💡 2 people are held at ${sn(st, 1, a.at)}: shipped off for good at the end of this round. Win that space to get them out.`, `people held come first, the soonest first: "${a.text}"`);
  // a fully known race's pods run a round longer: the advice and the advisor count that round too, like the map does
  { const s2 = clone(st), e = LS.guideEntry(s2, 1, 2); s2.guide[1][2] = e; e.seen = 1; e.mk = ['sig', 'g']; e.id = 'grapes'; for (const f of s2.seats[2].fields) if (f !== 'marks') e.ver[f] = 'x'; const q = s2.caps[1]; for (let i = 0; i < 6; i++) LS.test.addUnit(s2, HUMAN, 1, LS.adjAll(s2, 1, q.at)[0], 'g'); s2.u = s2.u.filter(z => z.o === HUMAN); s2.caps = [q];
    const adv = Adv.advise(s2).find(z => z.id.startsWith('pod:')); a = Help.advice(s2, HUMAN); ok(LS.knowledge(s2, 1, 2).weak === 'pods' && a.text.includes('shipped off for good in 2 rounds') && !!adv && adv.text.includes('shipped off in 2 rounds'), `fully known, one more round: "${a.text}" / "${adv && adv.text}"`); }
  // an empty city space under threat: the warning before Done names it, with the strengths a player can add up
  st = st0(); const c0 = 0, big0 = at(st, c0, 'big'), sp = LS.CITY(st, c0).spaces, near = LS.adjAll(st, c0, big0).find(x => !LS.hideSpace(st, c0, x) && sp[x].kind !== 'under') ?? LS.adjAll(st, c0, big0)[0];
  st.cities[c0].sp[near].t = 'shell'; st.cities[c0].sp[near].own = null; st.u = st.u.filter(q => q.c !== c0); LS.test.addUnit(st, HUMAN, c0, near, 'h'); for (let i = 0; i < 5; i++) LS.test.addUnit(st, 1, c0, big0, 'g'); st.storm = {};
  const T = Help.threats(st, c0, null)[0], str = us => us.reduce((n, q) => n + (7 - LS.UT(q).hit) * q.hp, 0);
  ok(!!T && T.at === near && T.mine === str(LS.humansAt(st, c0, near)) && T.theirs === str(LS.aliensAt(st, c0, big0)) && T.text === `⚠ ${nm(st, c0, near)} ${/s$/.test(nm(st, c0, near).replace(/ on .*/, '')) ? 'look' : 'looks'} exposed: 1 alien group (about ⚔${T.theirs}) can reach your ⚔${T.mine} there this round.`, `troops under threat: "${T && T.text}"`);
  // an attack, before you send it: the odds in words, from both strengths
  const foes = LS.aliensAt(st, c0, big0), us = LS.humansAt(st, c0, near), pv = Help.attackPreview(st, us, c0, big0);
  ok(pv.mine === str(us) && pv.theirs === str(foes) && pv.verdict === 'likely loss' && pv.line.startsWith(`Your ⚔${pv.mine} vs their ~⚔${pv.theirs}: likely loss.`), `an attack compared: "${pv.line}"`);
  for (let i = 0; i < 4; i++) LS.test.addUnit(st, HUMAN, c0, near, 'h'); ok(Help.attackPreview(st, LS.humansAt(st, c0, near), c0, big0).verdict === 'likely win', 'four more technicals make it a likely win');
  ok(Help.reachInfo(st, us).reach.includes(big0) && !LS.planError(st, HUMAN, { orders: [{ ids: us.map(q => q.id), to: big0, act: 'move' }] }), 'and it is a legal order');
}
{ // aliens: the goal and what to do about it, then what the humans know; and nothing while the others answer
  let lands = 0, goals = [], plans = 0, answers = 0;
  for (const [i, trio] of [['takers', 'architects', 'swarm'], ['chorus', 'grapes', 'reef'], ['annihilators', 'unseen', 'takers']].entries()) {
    const G = newWar(55 + i, { races: trio }); const st = G.st;
    for (const s of [1, 2, 3]) {
      const D = R.races[G.V[s].race], a = Help.advice(st, s, G.V[s]), todo = { strip: 'Lay your build site first.', nest: 'Grow a nest each round.', wire: 'Wire a block, and reach their gear.', pod: 'Keep a pod near the people you take.' }[(D.acts || []).find(x => ['strip', 'nest', 'wire', 'pod'].includes(x))] || (D.motive.goal.type === 'enclose' ? 'Wall the roads into their tower and gateways (🧱).' : 'Land near your targets.');
      const good = a.text === `💡 ${D.motive.line || D.motive.text} ${todo}`; if (good) lands++; else console.log(`  ${D.name}: "${a.text}" should end "${todo}"`); goals.push(D.name);
      const cc = Adv.alienCouncil(st, s, G.V[s]); if (!cc.length || !cc.every(q => q.text && q.why)) lands -= 9;
    }
    until(G, q => fresh(q, 'plan'));
    for (const s of [1, 2, 3]) { const k = LS.knowledge(G.st, s - 1, s); if (adviceText(G.st, s, G.V[s]).startsWith(`💡 The humans here have verified ${k.count} of your ${k.total} traits`)) plans++; }
    until(G, q => q.wait.kind === 'answer'); if (G.st.wait.kind === 'answer' && [0, 1, 2, 3].every(s => Help.advice(G.st, s, G.V[s]) === null) && !Adv.advise(G.st).length) answers++;
  }
  ok(lands === 9, `every alien race's advice says its goal and what to do, whole (${goals.join(', ')})`);
  ok(plans === 9, 'when the aliens plan, it says how many of their traits the humans know');
  ok(answers === 3, 'no advice while the aliens answer (nothing to decide)');
}

// ---------- no peeking, checklists, flows, countdowns, over real wars ----------
// change everything a seat may not know: the deck order, the dice to come, the plans others have sealed
function shuffleHidden(st, seat, seed) {
  const s = clone(st); let x = seed | 0 || 7; const rnd = () => ((x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  for (const k in s.decks) { const a = s.decks[k]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }
  s.rng = (s.rng ^ 0x5bd1e995) | 0; s.seed = (s.seed ^ 0x2f1b3) | 0;
  for (const q of s.wait.who) if (q !== seat) s.wait.seal[q] = 'x' + Math.floor(rnd() * 1e9).toString(36) + 'zz';
  return s;
}
const bare = st => { const s = clone(st); for (const p of s.seats) { delete p.rh; delete p.fh; delete p.fields; } return J(s); };   // without the seals and the trait names (both public, dealt with the race)
const seen = (st, seat, V) => J([Help.advice(st, seat, seat ? V[seat] : null), seat ? Adv.alienCouncil(st, seat, V[seat]) : Adv.advise(st), st.cities.map((x, c) => [Help.intents(st, c), seat ? 0 : Help.threats(st, c, null)])]);
{ // the same war with other races dealt: the resistance sees, and is told, exactly the same
  let same = 0, other = 0; for (let g = 0; g < 12; g++) { const a = newWar(900 + g, { dealKey: 'one' + g }), b = newWar(900 + g, { dealKey: 'two' + g }); if (bare(a.st) === bare(b.st) && seen(a.st, 0) === seen(b.st, 0)) same++; if ([1, 2, 3].some(s => a.V[s].race !== b.V[s].race)) other++; }
  ok(same === 12 && other >= 10, `other races dealt, the same screen for the resistance (${same} of 12 wars, ${other} with other races)`);
}
// a spread of orders to check: a few of the bot's own, and others of every kind at random places
function candidates(st, seat, own, k) {
  const out = own.slice(0, 4), h = n => (k * 2654435761 + n * 40503) >>> 0, pick = (arr, n) => arr[h(n) % arr.length], mine = st.u.filter(u => u.o === seat); if (!mine.length) return out;
  const acts = seat === HUMAN ? ['dig', 'blow', 'barricade', 'rig', 'collapse', 'summit', 'dark', 'survivors'] : ['dig', 'blow'];
  for (let i = 0; i < 5; i++) {
    const u = pick(mine, i * 9 + 1), pals = mine.filter(q => q.c === u.c && q.at === u.at).map(q => q.id), adj = LS.adjAll(st, u.c, u.at);
    out.push({ ids: [u.id], act: 'move', to: h(i * 9 + 2) % LS.CITY(st, u.c).spaces.length }, { ids: pals, act: 'move', to: pick(adj, i * 9 + 3) }, { ids: i % 2 ? pals : [u.id], act: pick(acts, i * 9 + 4) });
    if (seat === HUMAN) out.push({ ids: pals, act: 'breach', to: pick(adj, i * 9 + 5) }, { ids: [u.id], act: 'hwy', to: h(i * 9 + 6) % 3 });
    else out.push({ ids: pals, act: pick(['search', 'snatch', 'flatten', 'strip', 'crater'], i * 9 + 5), to: pick(adj, i * 9 + 6) });
  }
  out.push({ ids: [mine[0].id, mine[0].id], act: 'dig' }, { ids: [], act: 'dig' }, { ids: [mine[0].id], act: 'nap' }, { ids: [mine[0].id, pick(mine, 77).id], act: 'dig' });
  return out;
}
{
  let agree = 0, dis = 0, same = 0, diff = 0, flows = 0, flowBad = 0, shipN = 0, shipBad = 0, intentN = 0, intentBad = 0, early = 0, ideas = 0, ideaBad = 0, reachN = 0, reachBad = 0, longH = '', longA = '', holdN = 0, holdBad = 0, codes = 0;
  const bad = [], fbad = [], ibad = [], perKind = {}, perFlow = {};
  const line = (name, good, text) => { flows++; perFlow[name] = (perFlow[name] || 0) + 1; if (!good) { flowBad++; if (fbad.length < 4) fbad.push(name + ': ' + text); } };
  for (let g = 0; g < GAMES; g++) {
    const G = newWar(g * 104729 + 3, Object.assign({ mode: ['hold', 'last', 'total'][g % 3], diff: ['easy', 'medium', 'hard'][(g / 3 | 0) % 3] }, g % 4 === 1 ? {} : { tight: true })); let k = 0, soon = null, prev = null;
    while (G.st.phase === 'play' && k++ < 6000) {
      const st = G.st, w = st.wait, start = fresh(st, w.kind) && (w.kind === 'place' || w.kind === 'plan'), d = nextAct(G);
      if (start) {
        prev = st;
        for (const s of w.who) { const t = adviceText(st, s, G.V[s]); if (s ? t.length > longA.length : t.length > longH.length) { if (s) longA = t; else longH = t; } if (Words.SPACE_CODE.test(Words.plain(t, st))) codes++; }
        // no peeking: advice, suggestions, intents and warnings don't change when the hidden parts do
        if ((st.round + g) % 3 === 0) for (const s of [0, 1 + (st.round + g) % 3]) if (w.who.includes(s)) { const a = seen(st, s, G.V), b = seen(shuffleHidden(st, s, k + g), s, { [s]: G.V[s] }); if (a === b) same++; else { diff++; if (diff < 3) console.log('peek diff', a.slice(0, 300), '\n', b.slice(0, 300)); } }
        // what the count at the top says, and the cards' numbers
        holdN++; if (Words.holdOut(st) !== Math.max(0, st.clock - st.round + 1)) holdBad++;
        if (w.kind === 'place') { const F = Help.cardFacts(st, 0), P = Help.cardsPlayed(st); line('cards', F.length === P.length && F.length === st.cards.guer.length + st.cards.ev.filter(Boolean).length + Object.keys(st.cards.land).length, `${F.length} facts, ${P.length} cards`);
          for (const p of P.filter(q => q.who === 'aliens')) { const u = st.cards.land[p.s].u, n = u.g + u.h + u.f, said = (p.effect.match(/\d+(?= \w)/g) || []).slice(0, 3).reduce((a, b) => a + +b, 0); line('landing', said === n && F[P.indexOf(p)].helps.includes(`${n} more aliens in ${LS.CITY(st, p.c).name}`), `${p.effect} (${n})`); }
          st.cards.guer.forEach((q, i) => { if (q.kind === 'rally') line('rally', F[i].yours && ['g', 'h', 'f'].every(z => !q.u[z] || F[i].tag.includes(`${q.u[z]} `)), F[i].tag); }); }
        // every advisor's idea is a move the engine takes, and says why
        for (const q of Adv.advise(st)) { ideas++; const x = q.act, e = !x ? null : x.t === 'order' ? LS.planError(st, HUMAN, { orders: [x.o] }) : x.t === 'place' ? LS.placeError(st, HUMAN, { place: x.list }) : null; if (e || !q.text || !q.why || /undefined|NaN/.test(q.text + q.why)) { ideaBad++; if (ibad.length < 3) ibad.push(q.text + ' ' + e); } }
        // intents: only with the goal confirmed, and only what that race really goes for, with its units in reach
        st.cities.forEach((cs, c) => { const kn = LS.knowledge(st, c, cs.seat); if (cs.status !== 'fight') return; const I = Help.intents(st, c); if (!kn.ver.motive) { if (I.length) early++; return; }
          const goal = R.GOAL_TARGETS[R.races[G.V[cs.seat].race].motive.goal.type]; for (const i of I) { intentN++; const p = LS.CITY(st, c).spaces[i.at], sp = st.cities[c].sp[i.at], reach = LS.within(st, c, i.at, 2); if (!goal.includes(p.kind) || !i.why || !(st.seats[cs.seat].hidden || st.u.some(u => u.o === cs.seat && u.c === c && reach.includes(u.at))) || (p.kind === 'hood' && sp.civ && !i.why.startsWith(`${sp.civ} civilian${sp.civ === 1 ? "" : "s"} `))) intentBad++; } });
        if (w.kind === 'plan') {
          soon = (st.caps || []).length ? Help.advice(st, HUMAN) : null;
          // checklists against the rules: whyNot against what the engine takes when the plan opens
          for (const s of w.who) { if (s && st.seats[s].hidden) continue; const own = s === HUMAN ? Bots.humanPlan(st, 'plan').plan.orders : [];
            for (const o of candidates(st, s, own, k + g * 7919 + s)) { const e = LS.planError(st, s, { orders: [o] }), cl = Help.whyNot(st, s, o); perKind[o.act] = (perKind[o.act] || 0) + 1; if (cl.ok === !e && (cl.ok ? !cl.lines.length : cl.lines[0] === e && e.length > 8)) agree++; else { dis++; if (bad.length < 6) bad.push(`${J(o)}: engine "${e}" vs ${J(cl)}`); }
              // another seat can't give that order
              if (o.ids.length) { const c2 = Help.whyNot(st, (s + 1) % 4, o); if (!c2.ok) agree++; else { dis++; if (bad.length < 6) bad.push('other seat ' + J(o)); } } } }
          // where can they go, and why not there: the same answer as the engine, with a reason for every no
          if (st.round % 3 === 1) for (const u of st.u.filter(q => q.o === HUMAN).slice(0, 5)) { const I = Help.reachInfo(st, [u]), E = LS.reach(st, u).filter(x => x !== u.at).sort((a, b) => a - b); reachN++; const n = LS.CITY(st, u.c).spaces.length; if (J(I.reach.slice().sort((a, b) => a - b)) !== J(E) || I.reach.length + Object.keys(I.why).length !== n - 1 || Object.values(I.why).some(t => t.length < 12 || /undefined|NaN|\b99\b/.test(t))) reachBad++; }
        }
      }
      const before = G.st, fx = doAct(G, d), after = G.st;
      // what the round's lines say, against what the engine did
      for (const f of fx) {
        const fn = Words.SUMMARY[f.k], r = fn && f.c != null ? fn(after, f) : null, t = r ? r[0] : ''; if (/undefined|NaN|null/.test(t) || Words.SPACE_CODE.test(t)) line('words', false, t);
        if (f.k === 'battle') { const M = Help.battleModel(after, f), str = l => l.reduce((n, u) => n + (7 - u.need) * u.hp, 0); line('battle', t.includes(`(you lost ${f.hLoss}, they lost ${f.aLoss})`) && M.line.includes(`they lost ${f.aLoss}.`) && M.losses.startsWith(`You lost ${f.hLoss}`) && M.you.count === f.hu.length && M.them.count === f.au.length && M.you.str === str(f.hu) && M.them.str === str(f.au), t); for (const v of M.volleys) if (!v.chase) line('dice', v.you.filter(q => q.hit).length === v.youHits && v.them.filter(q => q.hit).length === v.themHits, J(v)); }
        if (f.k === 'prog' && t) { const ph = after.seats[f.s].ph; line('progress', t.includes(`${ph[ph.length - 1].p}% of the way`) && (f.d < 0) === /pushed back/.test(t), t); }
        if (f.k === 'snatch') line('taken', t.startsWith(`${f.num} ${f.num === 1 ? 'civilian' : 'civilians'} taken from ${low(nm(after, f.c, f.at))}`) && f.num > 0, t);
        if (f.k === 'held') line('held', t.startsWith(`${f.num} `) && t.includes(`${f.due - f.r} rounds to get them out`), t);
        if (f.k === 'unlocked') line('traits', f.count >= R.KNOW.counters && t.startsWith(`${f.count} traits confirmed`), t);
        if (f.k === 'intel') line('share', f.ok ? t === `Share intel worked: ${f.fields.length} trait${f.fields.length === 1 ? '' : 's'} confirmed.` : t.includes(`(${f.wrong} wrong)`), t);
        if (f.k === 'mission') { const l = after.log.filter(q => q.k === 'mission' && q.c === f.c && q.t.includes(`(now round ${f.clock})`)).pop(); line('mission', !!l && Words.plain(l.t).includes(`(hold out until round ${f.clock})`), l && Words.plain(l.t)); }
        if (f.k === 'shipOff') { shipN++; const was = before.caps.concat(after.caps).find(q => q.c === f.c && q.at === f.at && q.s === f.s && q.n === f.num); if (!was || was.due > f.r || !soon || !/shipped off for good at the end of this round/.test(soon.text) || !t.startsWith(`${f.num} shipped off for good`)) shipBad++; }
      }
      // and the other way round: whoever the advice said would go is no longer held once the round is over
      if (soon && after.round > prev.round) { if (/at the end of this round/.test(soon.text)) { const n = +/\d+/.exec(soon.text)[0], q0 = prev.caps.find(q => q.c === soon.c && q.at === soon.at && q.n === n); shipN++; if (!q0 || (after.caps.some(q => q.id === q0.id) && !(LS.knowledge(prev, q0.c, q0.s).weak !== 'pods' && LS.knowledge(after, q0.c, q0.s).weak === 'pods'))) shipBad++; } soon = null; }
    }
  }
  ok(dis === 0 && agree > 20000, `checklists agree with the engine over ${GAMES} wars (${agree} checks${dis ? `; ${dis} disagree: ${bad.join(' / ')}` : ''}; by order: ${Object.entries(perKind).map(([a, b]) => a + ' ' + b).join(', ')})`);
  ok(reachBad === 0 && reachN > 300, `where they can go, and why not elsewhere, agrees with the engine (${reachN} groups, ${reachBad} differ)`);
  ok(ideaBad === 0 && ideas > 1000, `every advisor's idea is a legal move with a reason (${ideas} ideas, ${ideaBad} bad${ibad.length ? ': ' + ibad.join(' / ') : ''})`);
  ok(diff === 0 && same > 300, `advice, ideas, intents and warnings read only what the seat may see (${same} states with the hidden parts shuffled, ${diff} changed)`);
  ok(flowBad === 0 && flows > 1000 && Object.keys(perFlow).length >= 11, `the round's lines carry the right numbers (${Object.entries(perFlow).map(([a, b]) => a + ' ' + b).join(', ')}${flowBad ? `; ${flowBad} wrong: ${fbad.join(' / ')}` : ''})`);
  ok(holdBad === 0 && holdN > 300, `the hold-out count is the rounds left (${holdN} checks)`);
  ok(shipBad === 0 && shipN > 20, `the countdown warning matches who the engine ships off (${shipN} checks, ${shipBad} differ)`);
  ok(intentBad === 0 && early === 0 && intentN > 200, `intents are what the race really goes for, within its reach, and only once its goal is confirmed (${intentN} intents, ${intentBad} bad, ${early} too early)`);
  ok(longH.length <= 160 && codes === 0, `the resistance's advice stays short and plain (longest ${longH.length}: "${longH}")`);
  ok(longA.length <= 190 && /[.!)]$/.test(longA), `an alien's advice is never cut off (longest ${longA.length}: "${longA}")`);
}

// ---------- checklists, staged ----------
{
  const G = until(newWar(77), s => fresh(s, 'plan')), st = clone(G.st), rel = LS.CITY(st, 0).relay; st.u = st.u.filter(u => u.c !== 0);
  const g1 = LS.test.addUnit(st, HUMAN, 0, rel, 'g'), g2 = LS.test.addUnit(st, HUMAN, 0, rel, 'g'), f1 = LS.test.addUnit(st, HUMAN, 0, rel, 'f'); const why = o => Help.whyNot(st, HUMAN, o);
  let c = why({ ids: [g1.id], act: 'barricade' }); ok(c.ok && !c.lines.length, 'a barricade, ready');
  c = why({ ids: [f1.id], act: 'barricade' }); ok(!c.ok && c.lines[0] === 'Fighters do that.', `a scout can't: ${c.lines[0]}`);
  st.cities[0].sp[rel].bar = 3; c = why({ ids: [g1.id], act: 'barricade' }); ok(!c.ok && c.lines[0] === 'Already barricaded.', `a second one: ${c.lines[0]}`);
  const to = LS.adjAll(st, 0, rel)[0], ei = LS.CITY(st, 0).edges.findIndex(e => (e.a === rel && e.b === to) || (e.b === rel && e.a === to));
  c = why({ ids: [g1.id, g2.id], act: 'breach', to }); ok(!c.ok && c.lines[0] === 'There is no wall on that road.', `no wall there: ${c.lines[0]}`);
  st.cities[0].wall[ei] = 1; c = why({ ids: [g1.id], act: 'breach', to }); ok(!c.ok && c.lines[0] === `It takes ${R.WALL.crew} fighters, or a Technical, to knock a wall down.`, `one fighter is not enough: ${c.lines[0]}`);
  ok(why({ ids: [g1.id, g2.id], act: 'breach', to }).ok, 'two are');
  ok(Help.whyNot(st, 1, { ids: [g1.id], act: 'dig' }).lines[0] === 'Those aren\'t your units.', 'another seat can\'t order them');
  // the wrong step: before the plan step, no plan opens; a seat that is done can't seal again
  const p0 = newWar(77).st, bot = Bots.humanPlan(p0, 'place'); ok(LS.check(p0, 0, { t: 'open', plan: bot.plan, salt: bot.salt }) === 'Not everyone is done yet.' && LS.check(LS.apply(p0, 0, { t: 'seal', h: LS.simHash(bot.plan, bot.salt) }), 0, { t: 'seal', h: 'abcdef' }) === 'Already done.', 'out of turn: "Not everyone is done yet.", "Already done."');
  // walls, cost and enemies on the way: the reason names the real one
  const tr = LS.test.addUnit(st, HUMAN, 0, rel, 'h'), far = LS.CITY(st, 0).spaces.findIndex((p, x) => LS.dist(st, 0, rel, x) > 3); ok(far < 0 || /^Too far: \d+ roads away, and technicals move 2 a round\.$/.test(Help.moveWhy(st, tr, far)), `too far: ${far < 0 ? 'nothing is' : Help.moveWhy(st, tr, far)}`);
}

// ---------- the round's summary ----------
{
  const st = clone(newWar(5).st), hood = LS.CITY(st, 0).spaces.findIndex(p => p.kind === 'hood'), big = LS.CITY(st, 0).spaces.findIndex(p => p.kind === 'big'), H = low(nm(st, 0, hood)), B = low(nm(st, 0, big)), up = t => t[0].toUpperCase() + t.slice(1);
  const fx = [{ k: 'cards', c: 0 }, { k: 'snatch', c: 0, at: hood, num: 2 }, { k: 'pod', c: 0, at: big }, { k: 'held', c: 0, at: big, num: 2 }, { k: 'battle', c: 0, at: hood, win: 'h', hLoss: 1, aLoss: 3 }, { k: 'mission', c: 0, what: 'The nest burned' }, { k: 'prog', c: 0, s: 1, d: -1, p: 20 }, { k: 'cutoff', c: 1 }, { k: 'mission', c: 1, what: 'old news', r: 0 }].map(f => Object.assign({ r: 1 }, f));
  const S = Words.summary(st, fx, 1);
  ok(S[0].lines.join('|') === [`A pod grew at ${B}, and 2 civilians taken from ${H} were sealed inside: ${R.POD.timer} rounds to get them out.`, `Battle at ${H}: you won (you lost 1, they lost 3).`, 'Mission: the nest burned. Help comes sooner.'].join('|') && S[0].more.join() === 'The aliens are pushed back: now 20% of the way to taking the city.', `the summary, 3 lines and the rest under details: ${S[0].lines.join(' / ')} (+ ${S[0].more.join(' / ')})`);
  ok(S[1].lines.join() === 'The city is cut off: help comes a round later.', `another city: ${S[1].lines.join(' / ')}`);
  ok(S[2].lines.join() === 'A quiet round.' && !S[2].more.length, 'a quiet city says so');
  // an alien player's side of the same battle, and of the cards
  const f = { k: 'battle', r: 1, c: 0, at: hood, s: 1, kind: 'hood', defender: 'h', hu: [{ k: 'g', hp: 1, need: 5 }], au: [{ k: 'g', hp: 1, need: 5 }], rounds: [], win: 'a', hLoss: 1, aLoss: 0 };
  const M = Help.battleModel(st, f, { neutral: true }); ok(/^The resistance's 1 fighter /.test(M.line) && /The resistance lost 1, they lost 0\.$/.test(M.line) && !/\byour?\b/i.test(M.line + M.why.line), `an alien player reads: "${M.line}"`);
  const A = Help.cardFacts(st, 1); ok(A.filter(q => q.yours).length === 1 && A.find(q => q.yours).tag.startsWith('Your move: land ') && !A.some(q => /^Helps you: (clues|you strike)/.test(q.helps)), `an alien player's own card: "${A.find(q => q.yours).tag}"`);
}

// ---------- grammar: one prisoner, a sentence that ends at "Washington D.C.", places with plural names ----------
{
  const PL = [...new Set(Object.values(R.cities).flatMap(C => C.spaces.map(p => p.name)))].filter(n => /s( (on|over|across|of|by) .+)?$/.test(n) && !/^(The )?(\w+ )?(fort|station|tower|tunnel|bridge) /i.test(n) && /s$/.test(n.replace(/ (on|over|across|of|by) .+$/, '')));
  const oneMany = /(^|[^\d.⚔,])1 (more )?(prisoners|civilians|people|captives|rounds|fighters|technicals|scouts|troops|traits|walls|nests|hits|units|aliens|haulers|missions) (?!→)/, plural = new RegExp(`(^|[^a-z ] ?)(${PL.map(n => n.replace(/^The /, '[Tt]he ')).join('|')}) (is|was|looks|has) `);
  const slip = t => /[^.]\.\.(?!\.)/.test(t) ? 'two full stops' : oneMany.test(t) ? 'one of many' : plural.test(t) ? 'a plural place' : null;
  ok(PL.length > 20 && slip('Go dark in Washington D.C..') && slip('1 prisoners in the pen') && slip('⚠ The stone museums on the lawn looks exposed') && !slip('⚠ The old fort looks exposed. Hold on...'), `the grammar check knows a slip when it sees one (${PL.length} plural places: ${PL.slice(0, 6).join(', ')}...)`);
  // each slip staged
  const st = until(newWar(3, { cities: ['dc', 'sa', 'chi'], tight: true }), s => fresh(s, 'plan')).st, S = clone(st), sp = (n) => LS.CITY(S, 0).spaces.findIndex(p => p.name === n), mus = sp('The stone museums on the lawn'), hall = sp('The great domed hall');
  S.u = S.u.filter(u => u.c !== 0); S.caps = []; S.hauls = []; for (const q of S.seats.slice(1)) q.nk = []; S.cities.forEach(cs => cs.sp.forEach(q => { q.t = 'ok'; }));
  LS.test.addUnit(S, HUMAN, 0, mus, 'h'); LS.test.addUnit(S, 1, 0, LS.adjAll(S, 0, mus)[0], 'h'); LS.test.addUnit(S, 1, 0, LS.adjAll(S, 0, mus)[0], 'h');
  const T = Help.threats(S, 0, null).find(t => t.at === mus); ok(!!T && T.text.startsWith('⚠ The stone museums on the lawn look exposed: '), `troops at a plural place: "${T && T.text}"`);
  Object.assign(S.cities[0].sp[hall], { t: 'pen', own: 1, go: 1, pris: 1, po: 1 }); let a = adviceText(S, HUMAN); ok(a.startsWith('💡 1 prisoner in the pen at ') && a.endsWith('Break it open: they join you.'), `one prisoner: "${a}"`);
  S.cities[0].sp[hall].t = 'ok'; const u = LS.test.addUnit(S, HUMAN, 0, mus, 'h'); u.hj = { s: 1, r: S.round, tell: R.TELLS[0].id }; a = adviceText(S, HUMAN); ok(a.endsWith('or go dark in Washington D.C.'), `a sentence that ends with the city: "${a}"`);
  const L = Words.summary(S, [{ k: 'snatch', at: mus, num: 1 }, { k: 'terrain', at: mus, to: 'rubble' }, { k: 'strip', at: mus }, { k: 'wire', at: mus }].map(f => Object.assign({ c: 0, r: 1, s: 1 }, f)), 1)[0]; const all = L.lines.concat(L.more);
  ok(all.length === 4 && !all.some(slip) && all.some(t => t.startsWith('1 civilian taken from')), `the round's lines: ${all.join(' ')}`);
  ok(Words.plain('1 prisoners escape the wreck. The Takers carry off 1 civilians from Midtown. 11 prisoners escape.', S) === '1 prisoner escapes the wreck. The Takers carry off 1 civilian from Midtown. 11 prisoners escape.', 'the radio log says "1 prisoner", "1 civilian"');
  { const Q = clone(st), h = LS.CITY(Q, 0).spaces.findIndex(p => p.kind === 'hood'), e = LS.guideEntry(Q, 0, 1); Q.guide[0][1] = e; e.ver.motive = 'taken'; Q.cities[0].sp[h].civ = 1; LS.test.addUnit(Q, 1, 0, LS.adjAll(Q, 0, h)[0], 'g'); const I = Help.intents(Q, 0).find(i => i.at === h); ok(!!I && I.why === '1 civilian to take or protect', `one civilian left: "${I && I.why}"`); }
  // and everything said over real wars in cities with such names
  const bad = new Map(); let n = 0, dc = 0; const say = (t, from) => { if (!t) return; n++; if (t.includes('D.C.')) dc++; const q = slip(t); if (q && !bad.has(q + from)) bad.set(q + from, `${from}: ${q}: "${t.slice(0, 160)}"`); };
  for (let g = 0; g < 3; g++) { const G = newWar(4000 + g, { cities: ['dc', 'sa', 'chi'], tight: true }); let k = 0, logged = 0;
    while (G.st.phase === 'play' && k++ < 6000) {
      const s0 = G.st, w = s0.wait;
      if (fresh(s0, w.kind)) for (const s of w.who) { say(Words.plain(adviceText(s0, s, G.V[s]), s0), 'advice'); for (const q of s ? Adv.alienCouncil(s0, s, G.V[s]) : Adv.advise(s0)) { say(q.text, 'advisor'); say(q.why, 'advisor why'); }
        for (const q of Help.cardFacts(s0, s)) for (const f of ['tag', 'when', 'helps', 'effect']) say(q[f], 'card ' + f); if (!s) s0.cities.forEach((x, c) => { for (const q of Help.threats(s0, c, null)) say(q.text, 'warning'); for (const q of Help.intents(s0, c)) say(q.why, 'intent'); }); }
      for (const f of doAct(G, nextAct(G))) { const fn = Words.SUMMARY[f.k], r = fn && f.c != null ? fn(G.st, f) : null; if (r) say(r[0][0].toUpperCase() + r[0].slice(1), 'summary ' + f.k); }
      for (const l of G.st.log.filter(q => q.r === G.st.round).slice(logged)) say(Words.plain(l.t, G.st), 'radio log'); logged = 0;
    } }
  ok(!bad.size && n > 5000 && dc > 200, `no slips in ${n} lines over 3 wars (${dc} name Washington D.C.)${bad.size ? ': ' + [...bad.values()].slice(0, 14).join('\n       ') : ''}`);
  // the lines only the screens say: none ends a sentence with a bare city name, or says "is" after a place's name
  const ui = fs.readFileSync(path.join(ROOT, 'ui.js'), 'utf8'), raw = ui.match(/in \$\{cityName\([^`}]*\)\}\./g) || [], verb = ui.match(/\$\{P\(st, f\.c, f\.at\)\.name\} (is|was|looks) (now|stripped|overgrown)/g) || [], one = ui.match(/\$\{sp\.(civ|pris)\} (civilians|prisoners)/g) || [];
  ok(!raw.length && !verb.length && !one.length, `nor in the screens' own lines${raw.length + verb.length + one.length ? ': ' + raw.concat(verb, one).join(' | ') : ''}`);
}

// ---------- the tour ----------
{
  const T = Help.TOUR, ui = HTML + fs.readFileSync(path.join(ROOT, 'ui.js'), 'utf8');
  ok(T.length === 7 && T.every(t => t.t && t.at && t.x.length > 60 && t.x.length < 420), 'the tour has 7 steps, each with a title, a target and a short text');
  ok(T.every(t => ui.includes(`id="${t.at.slice(1)}"`) || ui.includes(`id = '${t.at.slice(1)}'`)), `every target is on the game screen: ${T.map(t => t.at).join(', ')}`);
  ok(T.filter(t => /try it yourself/.test(t.x)).length === 1, 'one step says you will try it yourself (the "Try it" lines after the tour: tests/ux.js)');
}

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
