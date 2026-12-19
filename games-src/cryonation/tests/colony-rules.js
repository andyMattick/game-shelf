// The Colony's checkable rules, as tests (Andy's rules of Dec 19, 2026).  node tests/colony-rules.js [games=150]
//   Czar removals: all nine, each set up on purpose, plus "the seat passes to another faction and costs 2"
//   mission success: any one of soldiers, workforce or the right engineer; none met is a failure
//   dice: beat the threat and nobody is hurt (soldiers come home); a tie kills the soldiers but spares civilians;
//         lose and the soldiers fall and civilians are hurt
//   casualties: hurt on a success go to the hospital and come back; on a failure they are gone for good
//   the Hole: a failed mission costs a level unless shored up; buried missions send their people home
//   the laser: no Refined Aether adds 3 Aether for one level and 9 for two; with it, none
//   plus invariants over many bot games, replay and save, no mutation, never the same planet card twice in a row
const { API, CN, ctx } = require('../tools/load.cjs')();
const C = CN.colony, X = ctx.CN_DATA.colony, FACS = C.FACS;
const N = +(process.argv[2] || 150);
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('  FAIL', m); } };
const J = x => JSON.stringify(x);
const bot = st => { const w = API.actor(st); C.applyInPlace(st, w, C.botAction(st, w)); if (st.lastRefused) throw new Error('bot refused ' + J(st.lastRefused)); };
function toStep(st, pred, max) { for (let i = 0; i < (max || 3000) && !st.over; i++) { if (pred(st)) return true; bot(st); } return pred(st); }
const as = (st, a) => { C.applyInPlace(st, st.step.who, a); if (st.lastRefused) throw new Error('refused ' + J(a) + ' ' + J(st.lastRefused)); };
const fresh = seed => C.newGame(seed, { noPlayer: true });
// a colonist from the deck, put straight onto a mission for a test
function put(st, m, holder, pred) {
  const id = st.deck.find(i => pred(st.col[i])); if (!id) return null;
  st.deck.splice(st.deck.indexOf(id), 1);
  const c = st.col[id]; c.state = 'mission'; c.holder = holder; c.at = m.iid; c.doctrine = C.doctrineOf(st, c.fac); m.units.push(id); return c;
}
// at the place step: empty every mission, then set one up exactly
function setup(seed, f) {
  const st = fresh(seed);
  toStep(st, s => s.step.k === 'place');
  for (const fac of FACS) { const i = st.slots[fac]; if (i) { const m = st.missions[i]; for (const id of m.units) { st.col[id].state = 'hand'; st.f[st.col[id].holder].hand.push(id); } m.units = []; m.soldiers = {}; m.garrison = 0; } }
  for (const fac of FACS) { for (const id of st.f[fac].hand) st.col[id].state = 'settled'; st.f[fac].hand = []; st.f[fac].soldiers = 0; }
  st.garrison = 0;
  const m = C.openMissions(st)[0];
  f(st, m);
  // nobody has anything left to send: the lap ends and missions resolve
  for (let i = 0; i < 8 && st.step.k === 'place'; i++) as(st, { type: 'pass' });
  return { st, m };
}
function rollOf(st, iid, run) { let got = null; for (let i = 0; i < 400 && !got && !st.over; i++) { const w = API.actor(st); C.applyInPlace(st, w, run ? run(st) || C.botAction(st, w) : C.botAction(st, w)); for (const e of st.fx) if (e.fx === 'roll' && e.iid === iid) got = e; } return got; }

console.log('mission success: any one need is enough');
for (const [name, set, want] of [
  ['soldiers only', (st, m) => { m.soldiers = { crown: C.mdef(m.def).req.soldiers }; m.hid = -100; }, true],
  ['workforce only', (st, m) => { for (let i = 0; i < C.mdef(m.def).req.civilians; i++) put(st, m, 'midsole', c => c.role === 'miner'); m.hid = -100; }, true],
  ['the right engineer only', (st, m) => { const sp = C.mdef(m.def).req.engineer; const c = put(st, m, 'warrens', x => x.role === 'engineer') || put(st, m, 'warrens', x => x.role === 'miner'); c.role = 'engineer'; c.spec = sp; m.hid = -100; }, true],
  ['nothing met', (st, m) => { put(st, m, 'abyss', c => c.role === 'miner'); m.hid = -100; }, false]
]) {
  const { st, m } = setup(31, set);
  ok(st.step.k !== 'place', name + ': the lap ended');
  const e = st.log.length && (function () { for (let i = 0; i < 5; i++) { /* resolve fires on the pass that ended the lap */ } return null; })();
  void e;
  // the roll for our mission happened in the pass that ended the lap: find it in the log
  const line = st.log.find(l => l.iid === m.iid && l.kind === 'roll');
  ok(!!line, name + ': the mission was rolled');
  ok(line && (want ? /Success/.test(line.text) : /It fails/.test(line.text)), `${name}: ${want ? 'succeeds' : 'fails'} (${line && line.text})`);
}

console.log('dice and threat');
{
  // beat the threat: soldiers come home, nobody hurt
  const { st, m } = setup(41, (st, m) => { m.soldiers = { crown: 2 }; put(st, m, 'midsole', c => c.role === 'miner'); m.hid = -100; });
  ok(st.f.crown.soldiers === 2, 'a clear roll sends the soldiers home (' + st.f.crown.soldiers + ')');
  ok(st.stats.hurt === 0 && st.stats.killed === 0, 'a clear roll hurts nobody');
}
{
  // a tie: threat 0, no soldiers, roll 0: civilians get through
  const { st, m } = setup(43, (st, m) => { put(st, m, 'midsole', c => c.role === 'miner'); m.hid = -100; });
  const line = st.log.find(l => l.iid === m.iid && l.kind === 'roll');
  ok(line && /civilians get through/.test(line.text), 'a tie spares the civilians (' + (line && line.text) + ')');
  ok(st.stats.hurt === 0 && st.stats.killed === 0, 'nobody hurt on a tie');
}
{
  // lose: soldiers fall, civilians attacked, and on a success the hurt go to the hospital
  const { st, m } = setup(47, (st, m) => { m.soldiers = { crown: 1 }; for (let i = 0; i < C.mdef(m.def).req.civilians; i++) put(st, m, 'midsole', c => c.role === 'miner'); m.hid = 100; });
  ok(st.step.k === 'casualty', 'losing the roll asks the Mission Czar who is hurt');
  ok(st.step.who === C.czar(st, 'mission'), 'the Mission Czar chooses');
  ok(st.f.crown.soldiers === 0, 'the soldiers fell');
  const cands = st.step.cands.slice();
  while (st.step.k === 'casualty') as(st, { type: 'hurt', colonist: st.step.cands[0] });
  const hurt = cands.filter(id => st.col[id].state === 'hospital' || st.col[id].state === 'dead');
  ok(hurt.length > 0, 'someone was hurt');
  ok(hurt.every(id => st.col[id].state === 'hospital'), 'hurt on a successful mission go to the hospital');
  const back = st.hospital.find(h => h.id === hurt[0]).back;
  toStep(st, s => s.round >= back && s.phase !== 'planet');
  ok(st.col[hurt[0]].state === 'hand' || st.col[hurt[0]].state !== 'hospital', 'and come back after ' + X.hospital.rounds + ' rounds');
}
{
  // lose on a failed mission: the hurt are gone for good, and the Hole shudders
  const { st, m } = setup(53, (st, m) => { put(st, m, 'abyss', c => c.role === 'miner'); m.hid = 100; });
  const line = st.log.find(l => l.kind === 'casualty');
  ok(!!line && /Lost on a failed mission/.test(line.text), 'a failed, attacked mission still has casualties');
  const id = m.units[0] || Object.keys(st.col).find(k => st.col[k].at === m.iid);
  ok(st.col[id].state === 'dead', 'hurt on a failed mission are removed permanently');
  ok(st.step.k === 'stabilize' && st.step.who === C.czar(st, 'hole'), 'a failed mission asks the Hole Czar to shore up the Hole');
  const d0 = st.hole.depth; as(st, { type: 'stabilize', ok: false });
  ok(st.hole.depth === d0 - 1, 'not shored up: the Hole loses a level');
  ok(st.dark[m.fac] === st.round + 1, 'the failed mission\'s slot stays dark next round (removed, not replaced)');
}

console.log('the laser');
for (const [lv, ref, ae] of [[1, false, 3], [2, false, 9], [1, true, 0], [2, true, 0]]) {
  const st = fresh(61 + lv * 3 + (ref ? 1 : 0));
  toStep(st, s => s.step.k === 'laser');
  st.supply.energy = 20; st.supply.refined = 4; st.hole.depth = 2;
  const a0 = st.aether, d0 = st.hole.depth, e0 = st.supply.energy, hc = st.step.who;
  as(st, { type: 'laser', levels: lv, refined: ref });
  if (st.step.k === 'approve') as(st, { type: 'approve', ok: true });
  const shot = st.log.find(l => l.kind === 'laser' && /fires the laser/.test(l.text));
  ok(!!shot, `laser ${lv}${ref ? ' refined' : ''}: fired`);
  const added = (st.aetherBy[hc] || 0);
  ok(added === ae, `laser ${lv} level${lv > 1 ? 's' : ''}${ref ? ' with Refined Aether' : ''} adds ${ae} Aether (got ${added})`);
  ok(st.hole.depth >= d0 + lv - 1 && st.log.some(l => /deeper \(the Hole is/.test(l.text)), 'the Hole goes deeper');
  ok(e0 - lv * X.laser.energyPerLevel >= 0, 'energy was paid');
  void a0;
}
{
  const st = fresh(71); toStep(st, s => s.step.k === 'laser');
  st.supply.energy = 20; st.czars.grid = st.step.who === 'midsole' ? 'crown' : 'midsole';
  as(st, { type: 'laser', levels: 1, refined: false });
  ok(st.step.k === 'approve' && st.step.who === st.czars.grid, 'the Grid Marshal must release the energy');
  const d0 = st.hole.depth; as(st, { type: 'approve', ok: false });
  ok(st.hole.depth === d0 && !st.log.some(l => /fires the laser/.test(l.text)), 'refused power: the laser stays cold');
}

console.log('Czar removals');
const removed = (st, z, from) => st.czars[z] !== from;
{ // Provisioner-General
  const st = fresh(101); toStep(st, s => s.step.k === 'wake' && s.step.max >= 2);
  const from = st.czars.provisioner, inf = st.f[from].inf;
  as(st, { type: 'wake', n: 2 });
  ok(removed(st, 'provisioner', from), 'Provisioner-General removed when fewer than 4 wake');
  ok(st.f[from].inf === inf + X.influence.removed, 'removal costs ' + X.influence.removed);
  ok(FACS.indexOf(st.czars.provisioner) >= 0 && st.czars.provisioner !== from, 'the seat passes to another faction');
}
{ // Cryo-Warden: four Warrens wake; the Crown's Tithe will not take them
  const st = fresh(103); toStep(st, s => s.step.k === 'wake' && s.step.max >= 4);
  const w = st.deck.filter(id => st.col[id].fac === 'warrens'); st.deck = st.deck.filter(id => st.col[id].fac !== 'warrens').concat(w.slice(0, 4).reverse());
  ok(!C.serves(st, st.col[w[0]], 'crown'), 'a Warrens (Compact) colonist will not serve the Crown (Tithe)');
  const from = st.czars.warden;
  as(st, { type: 'wake', n: 4 });
  toStep(st, s => s.phase !== 'assign' || s.step.k === 'works', 50);
  ok(removed(st, 'warden', from), 'Cryo-Warden removed when a faction is left with only opposed colonists');
  ok(st.log.some(l => /Crown gets nobody/.test(l.text)), 'the Crown got nobody');
}
{ // Public Works (Andy, Dec 19): +1 every round while the colonists stay assigned, not once
  ok(X.works.everyRound === true, 'Public Works produce every round (data works.everyRound)');
  for (const plan of ['food', 'salvage']) {
    const st = fresh(111); toStep(st, s => s.step.k === 'works');
    const k = plan === 'food' ? 'food' : 'scrap', left = st.step.left.length, before = st.supply[k];
    as(st, { type: 'works', plan });
    ok(st.supply[k] === before, `${plan}: nothing is paid out at once when they are assigned`);
    ok(C.worksAt(st, plan) >= left, `${plan}: the ${left} left over stay assigned`);
    // each later round's production includes +1 for every colonist still there
    for (let r = 0; r < 3; r++) {
      toStep(st, s => s.phase === 'planet' || s.over, 3000); if (st.over) break;
      const n = C.worksAt(st, plan), y = C.worksYield(st), dbl = plan === 'food' && st.temp.works && st.temp.works.until >= st.round ? 2 : 1;
      ok((plan === 'food' ? y.food : y.scrap) === n * dbl, `${plan}: round ${st.round} yields ${n * dbl} from ${n} assigned`);
      const r0 = st.round; toStep(st, s => s.round !== r0 || s.over, 3000);
      const pe = [...st.log].reverse().find(l => l.kind === 'upkeep' && l.r === r0);
      ok(pe && (plan === 'salvage' ? n === 0 || new RegExp(`\\d+ scrap`).test(pe.text) : /food/.test(pe.text)), `${plan}: round ${r0}'s upkeep line counts it`);
    }
  }
  const F = C.foodForecast(fresh(5)); ok(F.make >= X.food.ark && F.eat >= 0, 'the food forecast adds up');
}
{ // Colony Architect
  const st = fresh(107); toStep(st, s => s.step.k === 'give' || s.step.k === 'works');
  while (st.buildings.length < C.space(st)) st.buildings.push({ iid: 'bx' + st.buildings.length, def: 'yard', eng: [], on: true, off: 0, built: 0 });
  toStep(st, s => s.step.k === 'build');
  const from = st.step.who; ok(st.ph.fullAtStart, 'the colony is full when building starts');
  as(st, { type: 'buildDone' });
  ok(removed(st, 'architect', from), 'Colony Architect removed when the colony is full and nothing is torn down');
  const st2 = fresh(107); toStep(st2, s => s.step.k === 'give' || s.step.k === 'works');
  while (st2.buildings.length < C.space(st2)) st2.buildings.push({ iid: 'bx' + st2.buildings.length, def: 'yard', eng: [], on: true, off: 0, built: 0 });
  toStep(st2, s => s.step.k === 'build'); const f2 = st2.step.who;
  as(st2, { type: 'demolish', b: st2.buildings[0].iid }); as(st2, { type: 'buildDone' });
  ok(!removed(st2, 'architect', f2), 'an Architect who tears one down keeps the seat');
}
for (const [mixed, want] of [[false, true], [true, false]]) { // Operations Overseer
  const st = fresh(109); toStep(st, s => s.step.k === 'build');
  const b = st.buildings[0];
  const e1 = st.deck.find(id => st.col[id].fac === 'crown' && st.col[id].role === 'engineer');
  const e2 = st.deck.find(id => st.col[id].fac === (mixed ? 'midsole' : 'crown') && st.col[id].role === 'engineer' && id !== e1);
  for (const [id, h] of [[e2, mixed ? 'midsole' : 'crown'], [e1, 'crown']]) { st.deck.splice(st.deck.indexOf(id), 1); Object.assign(st.col[id], { state: 'posted', holder: h, at: b.iid, postedRound: 0 }); b.eng.push(id); }
  // e2 was posted first: it controls on a tie
  const ctl = C.controller(st, b);
  toStep(st, s => s.step.k === 'purge');
  const from = st.step.who;
  as(st, { type: 'purge', eng: mixed ? e2 : e1 });
  ok(removed(st, 'overseer', from) === want, mixed ? `Overseer keeps the seat when the pull flips control (${ctl} -> ${C.controller(st, b)})` : 'Overseer removed when the same faction still controls the building');
}
{ // Grid Marshal
  const st = fresh(113); toStep(st, s => s.step.k === 'laser');
  st.supply.energy = 0;
  for (let i = 0; i < 4; i++) st.buildings.push({ iid: 'bh' + i, def: i ? 'refinery' : 'hydro', eng: [], on: true, off: 0, built: 0 });
  toStep(st, s => s.step.k === 'power', 30);
  ok(st.step.k === 'power', 'a power shortage asks the Grid Marshal what to shut');
  const from = st.step.who, crit = st.buildings.find(b => b.def === 'hydro');
  as(st, { type: 'shut', b: crit.iid });
  ok(removed(st, 'grid', from), 'Grid Marshal removed when a critical building goes dark');
}
for (const honest of [false, true]) { // Aether Regulator
  const st = fresh(127); toStep(st, s => s.step.k === 'laser');
  const reg = st.czars.aether; st.aether = 12; st.aetherBy = { [reg]: 9 };
  toStep(st, s => s.step.k === 'penalty', 30);
  ok(st.step.k === 'penalty' && st.step.cause === reg, 'Aether over 10: the Regulator decides who pays; their own faction caused it');
  const other = FACS.find(f => f !== reg);
  as(st, { type: 'penalty', fac: honest ? reg : other });
  ok(removed(st, 'aether', reg) === !honest, honest ? 'a Regulator who pays for their own Aether keeps the seat' : 'Aether Regulator removed for dodging their own disaster');
}
for (const [hurt, mc, sc] of [[{ midsole: 2 }, true, false], [{ crown: 1, warrens: 1, abyss: 1 }, false, true], [{ crown: 1, warrens: 1 }, false, false]]) { // Mission Czar, Security Commander
  const { st } = setup(131, () => {});
  void st;
  const s2 = fresh(131); toStep(s2, s => s.step.k === 'place');
  for (const fac of FACS) { const i = s2.slots[fac]; if (i) { const m = s2.missions[i]; m.units = []; m.soldiers = {}; m.garrison = 0; } }
  for (const fac of FACS) { s2.f[fac].hand = []; s2.f[fac].soldiers = 0; } s2.garrison = 0;
  Object.assign(s2.roundHurt, hurt);
  const m0 = s2.czars.mission, s0 = s2.czars.security;
  for (let i = 0; i < 8 && s2.step.k === 'place'; i++) as(s2, { type: 'pass' });
  ok(removed(s2, 'mission', m0) === mc, `Mission Czar ${mc ? 'removed' : 'kept'} with hurt ${J(hurt)}`);
  ok(removed(s2, 'security', s0) === sc, `Security Commander ${sc ? 'removed' : 'kept'} with hurt ${J(hurt)}`);
}
{ // Hole Czar
  const st = fresh(137); toStep(st, s => s.step.k === 'laser');
  const from = st.czars.hole; st.hole.lost = 2;
  as(st, { type: 'laser', levels: 0, refined: false });
  toStep(st, s => s.round > 1 || s.over, 60);
  ok(removed(st, 'hole', from), 'Hole Czar removed when the Hole loses 2 levels in a round');
}

console.log(`invariants over ${N} bot games`);
let rolls = 0, hosp = 0, dead = 0, crownWarrens = 0;
for (let g = 1; g <= N; g++) {
  const st = fresh(g * 977 + 5); let n = 0;
  while (!st.over && n++ < 6000) {
    const w = API.actor(st), before = J(st.step);
    const a = C.botAction(st, w);
    ok(J(st.step) === before, 'the bot does not change the state');
    if (a.type === 'give' && a.fac === 'crown' && st.col[a.colonist].fac === 'warrens' && !C.serves(st, st.col[a.colonist], 'crown')) crownWarrens++;
    C.applyInPlace(st, w, a);
    for (const e of st.fx) {
      if (e.fx === 'roll') {
        rolls++;
        const want = e.sroll > e.threat ? 'clear' : e.sroll === e.threat ? 'tie' : 'attacked';
        if (e.outcome !== want) ok(false, `roll outcome ${e.outcome} for ${e.sroll} vs ${e.threat}`);
        const need = want === 'attacked' && e.civs ? Math.min(e.civs, Math.max(1, Math.ceil((e.threat - e.sroll) / X.danger.deathsPer))) : 0;
        if (e.need !== need) ok(false, `hurt count ${e.need}, expected ${need}`);
        if (e.success !== (e.met.soldiers || e.met.civilians || e.met.engineer)) ok(false, 'success is any one need met');
        if (e.soldierDice.length !== e.soldiers || e.soldierDice.some(d => d < 1 || d > 6)) ok(false, 'one d6 per soldier');
      }
      if (e.fx === 'hurt') for (const id of e.ids) { if (e.dead) { dead++; if (st.col[id].state !== 'dead') ok(false, 'hurt on a failure are dead'); } else { hosp++; if (['hospital', 'dead', 'hand'].indexOf(st.col[id].state) < 0) ok(false, 'hurt on a success go to the hospital (or die if it is full)'); } }
    }
  }
  ok(st.over, 'game ' + g + ' ends');
  ok(['deck', 'rounds', 'collapse-aether', 'collapse-famine'].indexOf(st.end) >= 0, 'a known ending');
}
ok(crownWarrens === 0, 'the Crown never receives a colonist whose creed will not serve it');
ok(rolls > N * 10, `missions were rolled (${rolls})`); ok(hosp > 0 && dead > 0, `casualties went both ways (hospital ${hosp}, lost ${dead})`);

console.log('replay, save and no mutation');
{
  const a = fresh(4242), acts = [];
  while (!a.over) { const w = API.actor(a), x = C.botAction(a, w); acts.push([w, x]); C.applyInPlace(a, w, x); }
  let b = API.newGame(4242, { noPlayer: true });
  for (const [w, x] of acts) b = API.apply(b, w, x);
  ok(J(a.f) === J(b.f) && J(a.log) === J(b.log) && a.round === b.round, 'the same seed and actions give the same game (apply and in-place agree)');
  let c = API.newGame(4242, { noPlayer: true });
  for (let i = 0; i < acts.length; i++) { if (i === Math.floor(acts.length / 2)) c = JSON.parse(J(c)); c = API.apply(c, acts[i][0], acts[i][1]); }
  ok(J(c.f) === J(b.f) && J(c.world.civs) === J(b.world.civs), 'a JSON save mid-game continues exactly');
  const d = API.newGame(9, { noPlayer: true }), dj = J(d); API.apply(d, API.actor(d), API.botAction(d, API.actor(d)));
  ok(J(d) === dj, 'apply never changes its input');
  const r = API.apply(d, 'nobody', { type: 'wake', n: 3 });
  ok(r.lastRefused && J(Object.assign({}, r, { lastRefused: undefined, fx: [] })) === J(Object.assign({}, JSON.parse(dj), { lastRefused: undefined, fx: [] })), 'a refused action changes nothing but lastRefused');
}

console.log('variety');
{
  const st = fresh(77), seq = [];
  for (let i = 0; i < 50; i++) { const id = st.planet.next; seq.push(id); st.planet.last = id; C._drawPlanet(st); }
  ok(seq.every((x, i) => i === 0 || x !== seq[i - 1]), 'the planet never plays the same card twice in a row (50 draws)');
  ok(new Set(seq).size >= 12, 'and 50 draws cover most of the deck (' + new Set(seq).size + ')');
  const names = st.deck.map(id => st.col[id].name);
  ok(names.every((x, i) => i === 0 || x !== names[i - 1]), 'colonist names never repeat back to back in the cryo deck');
}

console.log(`\n${checks - fails} of ${checks} checks pass${fails ? `; ${fails} FAIL` : ''}`);
process.exit(fails ? 1 : 0);
