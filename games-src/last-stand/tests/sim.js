// node tests/sim.js [wars] [mode] [difficulty] [offset]: all-bot wars. Rules hold, wars end, both sides can win, bots
// never peek, secrets never leak, and the balance numbers are printed next to their targets.
//   node tests/sim.js                       20 "Hold the line, medium" wars, and 1 of each other mode and difficulty (about half a minute)
//   node tests/sim.js 150 hold medium       150 wars of one kind: what the balance targets are measured with (a few minutes)
//   node tests/sim.js 50 hold medium 100    wars 100 to 149 of those (to run a long measurement in parts)
// Mode: hold, last or total. Difficulty: easy, medium or hard. Tighter movement is on, as in the game; LS_TIGHT=0: Open.
// A number outside its target is reported, never an error: a small sample swings (20 wars: about 22 points either way).
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
for (const m of fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="(content\/[^"?]+)/g)) require(path.join(ROOT, m[1]));
const LS = require('../engine.js'), Bots = require('../bots.js');
const R = LS.R(), HUMAN = 0, J = JSON.stringify, sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
const [, , aN, MODE, aDiff, aOff] = process.argv, N = +aN || (MODE ? 150 : 20), DIFF = aDiff || 'medium', OFF = +aOff || 0, TIGHT = process.env.LS_TIGHT !== '0';
if ((MODE && !R.MODES[MODE]) || !R.DIFF[DIFF]) { console.error('node tests/sim.js [wars] [hold|last|total] [easy|medium|hard] [offset]'); process.exit(2); }
// docs/ADDING-CONTENT.md: humans 40-60%, about 15 rounds; docs/CLARITY.md: the other kinds as last measured (150 wars, Tighter movement)
const TARGET = { 'hold medium': 'target 40-60%, median about 15 rounds' }, LAST = { 'hold easy': '81%, 14 rounds', 'hold medium': '49%, 15 rounds', 'hold hard': '27%, 14 rounds', 'last medium': '55%, 14 rounds', 'total medium': '48%, 12 rounds' };

let err = 0, peekChecks = 0, peeks = 0, leakChecks = 0, audits = 0;
const fail = (m, st) => { err++; if (err < 8) console.error('FAIL', m, '| war', st && st.gid, st && J(st.opts), 'round', st && st.round, 'step', st && st.step); };
// swap around everything the bot may not know: the deck order, the dice to come, the plans the others have sealed
// (the other seats' vaults are never handed to it)
function shuffleHidden(st, seat, seed) {
  const s = LS.J(st); let x = seed | 0 || 7; const rnd = () => ((x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  for (const k in s.decks) { const a = s.decks[k]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }
  s.rng = (s.rng ^ 0x5bd1e995) | 0; s.seed = (s.seed ^ 0x2f1b3) | 0;
  for (const q of s.wait.who) if (q !== seat && s.wait.seal && s.wait.seal[q] != null && !s.wait.opening) s.wait.seal[q] = 'x' + Math.floor(rnd() * 1e9).toString(36) + 'zz';
  return s;
}
const whole = n => Number.isInteger(n) && n >= 0;
const troops = st => st.u.length + sum(st.hw, h => h.units.length);
// people: in their homes, in pens, in pods, aboard a ship, or shipped off for good
const people = st => sum(st.cities, cs => sum(cs.sp, s => s.civ + s.pris)) + sum(st.caps, k => k.n) + sum(st.seats, s => (s.ship || 0) + (s.shipped || 0));
// the board after every action: nothing out of range, nothing on ground it can't be on, nobody from nowhere
function invariants(p, st, W) {
  const C = c => LS.CITY(st, c), seen = new Set();
  for (const u of st.u) {
    const D = (u.o === HUMAN || u.hj ? R.UNIT.human : R.UNIT.alien)[u.k];
    if (!D || !Number.isInteger(u.hp) || u.hp < 1 || u.hp > D.hp) throw new Error('bad unit ' + J(u));
    if (seen.has(u.id) || u.id >= st.nid || W.gone.has(u.id)) throw new Error('a unit twice, or back from the dead: ' + J(u)); seen.add(u.id);
    if (!st.cities[u.c] || !C(u.c).spaces[u.at]) throw new Error('a unit nowhere: ' + J(u));
    if (u.o !== HUMAN && st.seats[u.o].c !== u.c) throw new Error('aliens in another race\'s city: ' + J(u));
  }
  const away = new Set(); for (const h of st.hw) for (const u of h.units) { if (seen.has(u.id) || u.o !== HUMAN) throw new Error('a unit on the road and in a city'); away.add(u.id); }
  for (const u of p.u) if (!seen.has(u.id) && !away.has(u.id)) W.gone.add(u.id);
  st.cities.forEach((cs, c) => {
    if (!whole(cs.grip)) throw new Error('bad grip ' + cs.grip); if (p.cities[c].status !== 'fight' && cs.status !== p.cities[c].status) throw new Error('a decided city changed hands');
    cs.sp.forEach((s, x) => { if (![s.civ, s.pris, s.bar].every(whole) || !R.TERRAIN[s.t] || !(s.own == null || s.own === HUMAN || s.own === cs.seat)) throw new Error(`bad space ${LS.sname(st, c, x)}: ${J(s)}`); if (['nest', 'pen', 'pod', 'spire'].includes(s.t) && s.go !== cs.seat) throw new Error(`a ${s.t} nobody built at ${LS.sname(st, c, x)}`); });
    cs.wall.forEach(w => { if (w != null && w !== cs.seat) throw new Error('a wall by another race'); });
  });
  if (st.caps.some(k => !whole(k.n) || !k.n || !whole(k.f) || k.f > k.n) || st.hauls.some(h => !whole(h.n)) || st.seats.some(s => !whole(s.ship || 0) || !whole(s.taken || 0) || !whole(s.shipped || 0))) throw new Error('negative pool');
  if (st.cards.guer.length > 2 || st.cards.ev.length !== 3 || Object.keys(st.cards.land).length > 3) throw new Error('too many cards');
  // conservation: every unit that is gone was lost in a reported fight, blast or breach, slipped back out of sight, or
  // went with its city; and people only come from homes, refugees and captured fighters
  const F = k => st.fx.filter(f => f.k === k), dead = sum(F('battle'), f => f.hLoss + f.aLoss) + sum(F('breach'), f => f.lost || 0);
  const slip = p.wait && p.wait.kind === 'place' && st.step !== 'place' ? p.u.filter(u => u.sf && p.wait.who.includes(u.o) && st.cities[u.c].status === 'fight').length : 0, may = sum(F('combo'), f => f.hits || 0) + sum(F('blast'), f => f.hits || 0);
  const missing = troops(p) + (st.nid - p.nid) - troops(st) - dead - slip, ended = F('fallen').length + F('freed').length;
  if (missing < 0 || (!ended && missing > may)) throw new Error(`units don't add up: ${troops(p)} + ${st.nid - p.nid} new - ${dead} lost in fights - ${slip} hidden again = ${troops(p) + st.nid - p.nid - dead - slip}, but ${troops(st)} stand (up to ${may} more could be lost)`);
  W.captured += sum(F('battle'), f => f.captured || 0); W.refugees += st.step !== p.step && p.step === 'place' ? 2 * st.cards.ev.filter(e => e && e.id === 'refugees').length : 0;
  if (people(st) > W.people + W.captured + W.refugees) throw new Error(`people from nowhere: ${people(st)}, not up to ${W.people} + ${W.captured} captured + ${W.refugees} refugees`);
}

function war(g, mode, diff, tight, S) {
  const w = LS.newWar({ seed: g * 7919 + 13, seats: [0, 1, 2, 3].map(i => ({ name: 'Bot ' + i, bot: true })), mode, diff, tight, dealKey: 'sim:' + g }), V = w.vaults, W = { gone: new Set(), people: people(w.st), captured: 0, refugees: 0 };
  let st = w.st, k = 0;
  try {
    while (st.phase === 'play' && k++ < 6000) {
      const s = LS.actor(st), d = s < 0 ? null : Bots.decide(st, s, V[s]); if (!d) throw new Error('no action at ' + st.step);
      if (k % 23 === 5) { peekChecks++; const b = Bots.decide(shuffleHidden(st, s, k + g), s, V[s]); if (J(d) !== J(b)) { peeks++; fail(`bot ${s} peeked: ${J(d).slice(0, 200)} vs ${J(b).slice(0, 200)}`, st); } }
      const e = LS.check(st, s, d.a); if (e) throw new Error('illegal ' + J(d.a).slice(0, 300) + ': ' + e);
      if (d.pend) V[s] = Object.assign({}, V[s], { pend: d.pend });
      const p = st; st = LS.apply(st, s, d.a); S.acts++; for (const q in V) V[q] = LS.vaultSync(st, V[q]);
      invariants(p, st, W);
      for (const f of st.fx) S.fx[f.k] = (S.fx[f.k] || 0) + 1;
      // no leaks: the shared state never holds an alien seat's keys, nor where a beacon nobody found is (an answer
      // it has just opened may show one: the humans walked in and looked)
      if (st.wait.kind !== 'audit' && k % 11 === 3) { leakChecks++; const t = J(st); for (const q in V) if (t.includes(V[q].key) || (!LS.knowledge(st, st.seats[q].c, +q).full && t.includes(V[q].salt)) || !(st.wait.kind === 'answer' && st.wait.open[q]) && V[q].nodes.some((n, i) => n.salt && !st.seats[q].nk.some(z => z.i === i || z.at === n.at) && t.includes(n.salt))) throw new Error(`seat ${q}'s secrets are in the shared state`); }
    }
    if (st.phase !== 'over') throw new Error('did not finish');
    // every alien bot opened its vault at the end: none did what its race can't, or hid something
    for (let s = 1; s < 4; s++) { audits++; const a = st.audit[s]; if (!a || !a.ok) throw new Error(`the audit of seat ${s}: ${J(a)}`); }
    if (Object.keys(R.LEVELS).indexOf(st.result.level) < 0) throw new Error('no result');
    S.n++; const side = R.LEVELS[st.result.level].side; if (side === 'human') S.human++; else if (side === 'alien') S.alien++; S.levels[st.result.level] = (S.levels[st.result.level] || 0) + 1;
    S.rounds.push(st.result.round); S.fallen.push(st.result.fallen);
    st.cities.forEach((cs, c) => { for (const [T, id] of [[S.race, V[cs.seat].race], [S.city, cs.id]]) { const t = T[id] = T[id] || [0, 0, 0]; t[0]++; if (cs.status === 'fallen') t[1]++; if (cs.status === 'freed') t[2]++; } });
  } catch (e) { fail(e.message, st); }
}
const tally = () => ({ n: 0, human: 0, alien: 0, levels: {}, rounds: [], fallen: [], race: {}, city: {}, fx: {}, acts: 0 });
const pct = (a, b) => (100 * a / Math.max(1, b)).toFixed(0) + '%', med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
const t0 = Date.now(), mode = MODE || 'hold', kind = mode + ' ' + DIFF, S = tally();
for (let g = OFF; g < OFF + N; g++) war(g, mode, DIFF, TIGHT, S);
const per = k => ((S.fx[k] || 0) / Math.max(1, S.n)).toFixed(1), margin = Math.round(196 * Math.sqrt(0.25 / Math.max(1, S.n)));
console.log(`${S.n} wars, ${R.MODES[mode].name}, ${DIFF}, ${TIGHT ? 'Tighter' : 'Open'} movement: humans win ${S.human} (${pct(S.human, S.n)}, give or take ${margin} points), aliens ${S.alien}, neither ${S.n - S.human - S.alien} | median ${med(S.rounds)} rounds, cities lost: median ${med(S.fallen)}`);
console.log(`  ${TARGET[kind] || 'no target written down'}${LAST[kind] ? `; last measured ${LAST[kind]}` : ''}`);
if (TARGET[kind] && S.n) { const p = 100 * S.human / S.n; console.log(`  ${p >= 40 && p <= 60 ? 'inside' : 'OUTSIDE'} the target${(p < 40 || p > 60) && p + margin >= 40 && p - margin <= 60 ? ' (within the swing of so small a sample)' : ''}`); }
console.log('  results', J(S.levels), `| per war: actions ${(S.acts / Math.max(1, S.n)).toFixed(0)}, battles ${per('battle')}, missions ${per('mission')}, cards that pop up ${per('popup')}, cities cut off ${per('cutoff')}`);
const table = T => Object.entries(T).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).map(([k, [n, f, r]]) => `${k} ${f} of ${n}${r ? ` (${r} freed)` : ''}`).join(', ');
console.log('  cities taken, by race: ' + table(S.race)); console.log('  cities taken, by city: ' + table(S.city));
// the other modes and difficulties, once each, half of them with Open movement: the rules hold there too
if (!MODE) { const O = tally(); let i = 0; for (const m of Object.keys(R.MODES)) for (const d of Object.keys(R.DIFF)) if (m + ' ' + d !== kind) war(500 + OFF + i, m, d, i++ % 2 === 0, O); console.log(`${O.n} wars of the other modes and difficulties, 1 each: ${J(O.levels)}`); if (O.n !== 8) fail('a mode or difficulty did not finish'); }
if (S.n >= 20 && (!S.human || S.human === S.n)) fail(`only one side ever wins (${S.human} of ${S.n})`);
if (!peekChecks || !leakChecks || !audits) fail('nothing was checked');
console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s | peek checks ${peekChecks}, peeks ${peeks} | leak checks ${leakChecks} | vaults opened and checked ${audits} | errors ${err}`);
process.exit(err ? 1 : 0);
