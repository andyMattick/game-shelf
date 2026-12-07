// Rules for gear, skill upgrades, catches, the scouting cap, job sizes, the roster and riders quitting.
//   node tests/rules.js
const OT = require('../engine.js'), Bots = require('../bots.js'), Sc = require('../scene.js'), C = require('../content.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// a free floor tile next to (x, y), whether or not a locked door is in the way (we teleport the outlaw there)
const nextTo = (sc, x, y) => { for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (Sc.walk(sc, x + dx, y + dy)) return [x + dx, y + dy]; return null; };
const throws = f => { try { f(); return null; } catch (e) { return e.message; } };
// ride the bot to the first plan of a run
function toPlan(seed, gang) { const st = OT.newRun({ seed, gang: gang || 'quiet' }); let n = 0; while (st.phase !== 'plan' && st.phase !== 'over' && n++ < 2000) OT.apply(st, Bots.botAct(st)); return st; }

// ---- start: a gang of 3, gear on riders
{
  for (const g of ['quiet', 'hard', 'charm', 'random']) { const st = OT.newRun({ seed: 9, gang: g }); ok(st.crew.length === 3, `${g}: starts with exactly 3 riders`); }
  const st = OT.newRun({ seed: 9, gang: 'hard' });
  const demo = st.crew.find(o => o.role === 'demo');
  ok(OT.gearN(demo, 'dynamite') === 4 && demo.gear.length === 2, 'hard: the Demolitions man carries two bundles of dynamite (4 sticks) in his 2 slots');
  ok(OT.slots(st.crew.find(o => o.role === 'bulk')) === 3, 'a Bulk has 3 gear slots');
  const st2 = OT.newRun({ seed: 9, riders: [{ id: 'jesse', role: 'brains', name: 'Jesse James', trait: 'calm', ups: ['br_slow'], gear: ['lantern'], quirk: 'Never robs a church' }, { role: 'hands' }, { role: 'scout' }] });
  ok(st2.crew[0].name === 'Jesse James' && st2.crew[0].ups.includes('br_slow') && st2.crew[0].char === 'jesse' && OT.gearN(st2.crew[0], 'lantern'), 'a named character (for the later collection) can be defined and picked at the start');
}

// ---- the scouting cap and catches
{
  let st = null, seed = 1;
  for (; seed < 400; seed++) { const s = toPlan(seed, 'quiet'); if (s.phase === 'plan' && s.plan.looks >= 4) { st = s; break; } }
  ok(!!st, `a plan with at least 4 looks (seed ${seed}, ${st && st.plan.looks} looks)`);
  const P = st.plan, by = st.crew.find(o => o.role === 'brains').id;
  OT.apply(st, { t: 'look', target: 0, by }); OT.apply(st, { t: 'look', target: 1, by });
  const err = throws(() => OT.apply(st, { t: 'look', target: 2, by }));
  ok(err && /only scout 2/.test(err), 'a third target can never be scouted: ' + err);
  ok(P.looks >= 1 && !throws(() => OT.apply(st, { t: 'look', target: 0, by })), 'the spare look goes into a deeper look at one of the two');
  ok(P.targets[0].exact && P.targets[0].reqKnown, 'a second look gives exact numbers and always finds the catch');
  ok(!P.targets[2].looks && !P.targets[2].reqKnown && !P.targets[2].est, 'the unscouted target stays unknown');
  // a Scout's single look finds the catch
  let found = 0, tried = 0;
  for (let s = 1; s < 120 && tried < 20; s++) { const q = toPlan(s, 'quiet'); if (q.phase !== 'plan') continue; tried++; const sc = q.crew.find(o => o.role === 'scout' && o.status === 'ok'); if (!sc) continue; OT.apply(q, { t: 'look', target: 1, by: sc.id }); if (q.plan.targets[1].reqKnown) found++; }
  ok(found === tried, `a Scout's first look always finds the catch (${found}/${tried})`);
  // catches turn up, and only on jobs that can have them
  let n = 0, bad = 0, total = 0;
  for (let s = 1; s < 80; s++) { const q = toPlan(s, 'charm'); if (q.phase !== 'plan') continue; for (const t of q.plan.targets) { total++; if (t.req) { n++; if (!C.REQS[t.req].jobs.includes(t.type)) bad++; } } }
  ok(n > 0 && n < total && !bad, `catches show up on some targets (${n} of ${total}), always ones that fit the job`);
}

// ---- job sizes and crew limits
{
  const st = toPlan(21, 'quiet');
  const sizes = st.plan.targets.map(t => t.size);
  ok(sizes.includes('small') && sizes.includes('medium') && sizes.includes('big'), 'a plan offers a small, a medium and a big job: ' + sizes.join(', '));
  for (const t of st.plan.targets) { const J = C.JOBS[t.type]; ok(t.crewMin === J.crew[0] && t.crewMax === J.crew[1], `${t.type}: ${t.size}, ${t.crewMin}-${t.crewMax} riders`); }
  const big = st.plan.targets.find(t => t.size === 'big'), small = st.plan.targets.find(t => t.size === 'small');
  ok(/needs 4 to 5/.test(throws(() => OT.apply(JSON.parse(JSON.stringify(st)), { t: 'rob', target: big.i, crew: st.crew.map(o => o.id) })) || ''), 'a big job needs 4 to 5 riders: a starting gang of 3 can\'t take it');
  ok(/needs 2 to 3/.test(throws(() => OT.apply(JSON.parse(JSON.stringify(st)), { t: 'rob', target: small.i, crew: [st.crew[0].id] })) || ''), 'a small job needs at least 2');
  ok(C.SIZES.small.heat < C.SIZES.medium.heat && C.SIZES.big.heat > C.SIZES.medium.heat, 'heat and notoriety scale with size');
}

// ---- gear in a heist: dynamite gets used up and opens a time-lock safe; gear is lost with a jailed rider
{
  const st = toPlan(21, 'hard'); const t = st.plan.targets.find(x => x.size !== 'big' && C.MAPS[x.map].tiles.join('').includes('S'));
  t.req = 'timelock'; t.reqKnown = true;
  const demo = st.crew.find(o => o.role === 'demo'), sticks = OT.gearN(demo, 'dynamite');
  OT.apply(st, { t: 'rob', target: t.i, crew: st.crew.slice(0, t.crewMax).map(o => o.id) });
  const sc = st.scene, safe = sc.loot.find(L => L.c === 'S');
  ok(safe.lock === 'dyn', 'the time-lock safe is marked as powder-only in the heist');
  const u = sc.units.find(x => x.oid === demo.id);
  ok(!Sc.canAct(st, sc, u, 'crack', { x: safe.x, y: safe.y }), 'nobody can crack a time-lock safe');
  ok(Sc.canAct(st, sc, u, 'blast', { x: safe.x, y: safe.y }), 'the Demolitions man can blast it');
  // walk him next to it and blast
  const spot = nextTo(sc, safe.x, safe.y); u.x = spot[0] + 0.5; u.y = spot[1] + 0.5; u.path = null;
  Sc.order(st, { who: u.id, t: 'act', kind: 'blast', x: safe.x, y: safe.y });
  for (let i = 0; i < 160 && !safe.open; i++) OT.apply(st, { t: 'step', n: 1 });
  ok(safe.open && !safe.burnt, 'his blast opens it, with none of the money burnt');
  ok(u.powder === 0 && OT.gearN(demo, 'dynamite') === sticks, `he uses his own free stick first; the ${sticks} he carries are untouched`);
  ok(Sc.dynN(st, u) === sticks && (Sc.order(st, { who: u.id, t: 'throw', x: Math.floor(u.x) - 3, y: Math.floor(u.y) }), true), 'then throws one he carries');
  for (let i = 0; i < 40; i++) OT.apply(st, { t: 'step', n: 1 });
  ok(OT.gearN(demo, 'dynamite') === sticks - 1, `a carried stick is used up (${sticks} → ${OT.gearN(demo, 'dynamite')})`);
  ok(sc.rec.dyn >= 1, 'the job record counts the dynamite (loud methods: notoriety)');
  // a rider left down in the heist is jailed and loses their gear
  const v = sc.units.find(x => x.side === 'gang' && x.oid !== demo.id); const vo = st.crew.find(o => o.id === v.oid); OT.giveGear(vo, 'rope');
  v.down = true; v.hp = 0; for (const g of sc.units) if (g.side === 'gang' && g !== v) { g.out = true; g.active = false; }
  OT.apply(st, { t: 'step', n: 1 });
  ok(vo.status === 'jailed' && vo.gear.length === 0, 'a rider jailed in a heist loses everything they carried');
}

// ---- gear lets anyone do a specialist's job, worse
{
  const st = toPlan(21, 'quiet'); const t = st.plan.targets.find(x => C.MAPS[x.map].tiles.join('').includes('S') && x.crewMin <= 3);
  const br = st.crew.find(o => o.role === 'brains'); br.gear = []; OT.giveGear(br, 'dynamite'); OT.giveGear(br, 'picks');
  OT.apply(st, { t: 'rob', target: t.i, crew: st.crew.slice(0, Math.max(t.crewMin, Math.min(3, t.crewMax))).map(o => o.id) });
  const sc = st.scene, u = sc.units.find(x => x.oid === br.id), hands = sc.units.find(x => x.k === 'hands');
  ok(Sc.canPick(st, u), 'lockpicks let a Brains pick locks');
  ok(Sc.crackRate(st, u) > Sc.CRACK.base && Sc.crackRate(st, u) < Sc.crackRate(st, Object.assign({}, hands, { oid: 'none' })) + 1, `the drill cracks faster than bare hands (${Sc.crackRate(st, u).toFixed(2)} vs ${Sc.CRACK.base})`);
  const safe = sc.loot.find(L => L.c === 'S'); const spot = nextTo(sc, safe.x, safe.y); u.x = spot[0] + 0.5; u.y = spot[1] + 0.5; u.path = null;
  const v0 = safe.val; Sc.order(st, { who: u.id, t: 'act', kind: 'blast', x: safe.x, y: safe.y });
  for (let i = 0; i < 200 && !safe.open; i++) OT.apply(st, { t: 'step', n: 1 });
  ok(safe.open && safe.burnt && safe.val < v0, `anyone else's blast opens the safe but burns some of the money ($${v0} → $${safe.val} a bag)`);
  ok(sc.alarm, 'and a non-specialist blast sets off the alarm');
}

// ---- upgrades: levelling offers a choice of up to 3 (role tree + a general one); the pick sticks
{
  const st = OT.newRun({ seed: 5, roles: ['bulk', 'sniper', 'demo'] }); const sn = st.crew.find(o => o.role === 'sniper');
  OT.gainXp(sn, 2); st.phase = 'town'; st.town = { name: 'x', recruits: [], bought: [], fenced: 0, cut: 0.3, gross: 0, greedy: 0 }; OT.rollOffers(st);
  ok(sn.level === 2 && sn.offer && sn.offer.length === 3, 'level 2 offers 3 skills: ' + (sn.offer || []).join(', '));
  ok(sn.offer.filter(id => C.UPGRADES[id].role === 'sniper').length === 2 && sn.offer.filter(id => C.UPGRADES[id].gen).length === 1, 'two from the Sniper tree and one general skill');
  ok(sn.offer.every(id => !C.UPGRADES[id].adv), 'advanced skills need a base one first');
  ok(!sn.offer.includes('marksman'), 'a Sniper is never offered Marksman (his own job)');
  ok(throws(() => OT.apply(st, { t: 'upgrade', who: sn.id, id: 'd_big' })), 'a skill that isn\'t on offer is refused');
  const pick = sn.offer.find(id => C.UPGRADES[id].role === 'sniper');
  OT.apply(st, { t: 'upgrade', who: sn.id, id: pick });
  ok(sn.ups.includes(pick) && !sn.offer && sn.picks === 0, `picked ${pick}`);
  OT.gainXp(sn, 3); OT.rollOffers(st);
  ok(sn.level === 3 && sn.offer.some(id => C.UPGRADES[id].adv), 'level 3 can offer an advanced Sniper skill: ' + sn.offer.join(', '));
  // a general skill makes a non-specialist a slower specialist
  const bulk = st.crew.find(o => o.role === 'bulk'); bulk.ups.push('safecrack');
  ok(Sc.crackRate(st, { k: 'bulk', ups: bulk.ups, oid: 'zz', level: 1 }) === Sc.CRACK.safecrack && Sc.CRACK.safecrack > Sc.CRACK.base && Sc.CRACK.safecrack < Sc.CRACK.hands, 'Safecracker: slower than Fast Hands, faster than base');
  // the bot uses its picks
  const st3 = OT.newRun({ seed: 8, gang: 'charm' }); Bots.playRun(st3, 'smart');
  ok(st3.crew.some(o => o.ups.length), 'the sim bot takes upgrades (' + st3.crew.filter(o => o.ups.length).map(o => o.role + ':' + o.ups.join('/')).join(' ') + ')');
}

// ---- the roster: more than 3 can ride with the gang; the bench rests
{
  const st = OT.newRun({ seed: 33, gang: 'quiet' }); Bots.playRun(st, 'smart');
  ok(st.crew.length > 3 && st.jobs.some(j => j.crew.length >= 4), `the gang grows past 3 by hiring (${st.crew.length} riders over the run) and takes 4+ on big jobs`);
  ok(st.jobs.every(j => j.crew.length >= C.JOBS[j.type].crew[0] && j.crew.length <= C.JOBS[j.type].crew[1]), 'every job went with a crew inside its size limits');
}

// ---- a rider with a big enough share wants out
{
  let st = null;
  for (let s = 1; s < 60 && !st; s++) { const q = OT.newRun({ seed: s, gang: 'quiet' }); let n = 0; while (q.phase !== 'over' && n++ < 300000) { OT.apply(q, Bots.botAct(q)); if (q.event && q.event.id === 'quit' && !q.event.result) { st = q; break; } } }
  ok(!!st, 'somebody asks to leave the gang with their share');
  if (st) {
    const ev = OT.eventDef(st), o = st.crew.find(x => x.id === st.event.who);
    ok(o.earned >= o.retire && o.trait !== 'loyal', `${o.name}: share $${o.earned} ≥ quit number $${o.retire}`);
    ok(ev.choices.length === 3 && /Let/.test(ev.choices[0].label) && /bonus/.test(ev.choices[1].label) && /Smooth Talker/.test(ev.choices[2].label), 'let them go / pay a bonus / talk them round');
    const a = JSON.parse(JSON.stringify(st)); const money0 = a.cash + (a.pendingLoot || 0);
    OT.apply(a, { t: 'choose', i: 0 }); const oa = a.crew.find(x => x.id === o.id);
    ok(oa.status === 'retired' && money0 - (a.cash + (a.pendingLoot || 0)) === OT.quitCut(o), `letting them go: they ride off with their cut ($${OT.quitCut(o)}) out of the stash`);
    const b = JSON.parse(JSON.stringify(st)); b.cash = 99999;
    OT.apply(b, { t: 'choose', i: 1 }); const ob = b.crew.find(x => x.id === o.id);
    ok(ob.status === 'ok' && ob.retire > o.retire && b.cash === 99999 - OT.keepCost(o), 'paying a bonus keeps them and pushes their quit number up');
  }
}

// ---- save and continue keeps gear, upgrades, shares; an old v1 save is migrated
{
  const st = OT.newRun({ seed: 77, gang: 'charm' }); let n = 0;
  while (n++ < 300000 && st.phase !== 'over' && !(st.phase === 'town' && st.crew.some(o => o.ups.length))) OT.apply(st, Bots.botAct(st));
  const copy = JSON.parse(JSON.stringify(st));
  ok(JSON.stringify(copy.crew.map(o => [o.ups, o.gear, o.earned, o.retire])) === JSON.stringify(st.crew.map(o => [o.ups, o.gear, o.earned, o.retire])) && copy.crew.some(o => o.ups.length) && copy.crew.some(o => o.gear.length), 'a save keeps every rider\'s upgrades, gear and share');
  let k = 0; while (copy.phase !== 'over' && k++ < 300000) OT.apply(copy, Bots.botAct(copy));
  ok(copy.phase === 'over', 'a reloaded run plays on to the end');
  const v1 = { v: 1, seed: 3, rng: 3, phase: 'travel', items: { horses: 1, dynamite: 2, disguise: 0, bandages: 1 }, crew: [{ id: 'o1', name: 'A B', role: 'demo', trait: 'calm', level: 2, xp: 2, hp: 4, maxHp: 4, status: 'ok' }, { id: 'o2', name: 'C D', role: 'hands', trait: 'calm', level: 1, xp: 0, hp: 3, maxHp: 3, status: 'ok' }], plan: null };
  OT.migrate(v1);
  ok(v1.v === 3 && v1.deck.length === 8 && !v1.items && OT.gearAll(v1, 'dynamite') === 2 && OT.gearAll(v1, 'horse') === 1 && OT.gearAll(v1, 'bandages') === 2 && v1.crew[0].picks === 1 && v1.crew[0].offer && v1.crew[0].offer.length, 'an old save: supplies become gear on the riders, and earned levels become skill picks');
}

// ---- the collection: named gangs, their quirks, unlocks and how they're kept ----
{
  const Col = require('../collection.js');
  for (const id of C.OUTLAW_IDS) {
    const st = OT.newRun({ seed: 21, char: id, gang: 'quiet' }), X = C.OUTLAWS[id];
    ok(st.crew.length === 3 && st.crew.every(o => o.founder) && st.char === id && (id === 'nobodies' ? st.gangName === 'The Quiet Ones' : st.gangName === X.name && st.quirk === X.quirk.id), `${id}: a gang of 3 founders, named ${st.gangName}${st.quirk ? ', quirk ' + st.quirk : ''}`);
    if (X.riders) X.riders.forEach((r, i) => { if (r.name) ok(st.crew[i].name === r.name && st.crew[i].role === r.role && st.crew[i].trait === r.trait && JSON.stringify(st.crew[i].ups) === JSON.stringify(r.ups) && st.crew[i].char === r.id, `${id}: ${r.name} is a ${C.ROLES[r.role].name} (${r.trait}${r.ups.length ? ', ' + r.ups.join(' ') : ''}) carrying ${st.crew[i].gear.map(g => g.k).join(', ') || 'nothing'}`); });
    const copy = JSON.parse(JSON.stringify(st)); ok(copy.char === id && copy.quirk === st.quirk && copy.crew.every(o => o.founder), `${id}: the chosen gang survives a save (JSON)`);
  }
  ok(OT.newRun({ seed: 3, char: 'belle' }).crew[0].she, 'Belle Starr is "she"');
  // quirks change play
  const toPlan = st => { let n = 0; while (st.phase !== 'plan' && n++ < 500) { const a = Bots.botAct(st); OT.apply(st, a); } return st; };
  { const a = toPlan(OT.newRun({ seed: 41, char: 'dalton' })), t = a.plan.targets[0]; OT.apply(a, { t: 'look', target: 0, by: a.crew.find(o => o.role === 'bulk').id }); ok(t.exact && t.reqKnown, 'Daltons (ex-lawmen): a Bulk\'s first look gives exact numbers and finds the catch'); }
  { const a = OT.newRun({ seed: 5, char: 'belle' }); a.phase = 'hideout'; a.hideout = { days: 0 }; const h0 = a.heat; OT.apply(a, { t: 'leave' }); ok(a.stash.some(g => g.k === 'horse') && a.heat === Math.min(100, h0 + 8), 'Belle Starr: a stolen fast horse in the stash in town, heat +8');
    a.phase = 'hideout'; a.hideout = { days: 0 }; OT.apply(a, { t: 'leave' }); ok(a.stash.filter(g => g.k === 'horse').length === 1, '...and no second one while one is waiting'); }
  { const a = OT.newRun({ seed: 5, char: 'wildbunch' }), b = OT.newRun({ seed: 5, char: 'nobodies' }); for (const x of [a, b]) { x.heat = 60; x.phase = 'hideout'; x.hideout = { days: 0 }; OT.apply(x, { t: 'laylow' }); }
    ok(a.heat === 35 && b.heat === 48 && Math.abs((a.front - b.front) + 0.25) < 1e-9, `Wild Bunch (Hole-in-the-Wall): a day lying low cools 25 heat (others 12) and lets the front gain 0.1 (others 0.35)`); }
  { const a = OT.newRun({ seed: 5, char: 'james' }), b = OT.newRun({ seed: 5, char: 'nobodies' }); ok(Math.abs(OT.rideStep(a, 3) - OT.rideStep(b, 3) / 2) < 1e-9 && OT.rideStep(a, 8) === OT.rideStep(b, 8), 'James-Younger (Missouri kin): the front gains half as much in the first five columns'); }
  { let trains = 0, plans = 0; for (let s = 1; s < 40; s++) { const a = toPlan(OT.newRun({ seed: s, char: 'reno' })); if (OT.here(a).type !== 'town') continue; plans++; if (a.plan.targets.some(t => t.type === 'train')) trains++; } ok(trains > 0, `Renos: the express train turns up as a town's big job (${trains} of ${plans} towns)`); }
  { const a = OT.newRun({ seed: 9, char: 'murrieta' }); ok(a.goodwill === 1, 'Murrieta: starts with goodwill'); }
  { const a = OT.newRun({ seed: 12, char: 'blackbart' }); a.job = { target: null, riders: a.crew.map(o => ({ id: o.id, bags: 0 })), rec: {}, waveLeft: [] }; const b = JSON.parse(JSON.stringify(a)); b.quirk = null;
    const S = require('../scene.js'), q = x => (S.newChase(x, { alarm: true }), x.scene.queue[0].at); ok(q(a) - q(b) === 40, 'Black Bart (the Po8): the posse stops to read his poem and rides in 2 s later'); }
  // whole runs with every named gang play to the end
  for (const id of C.OUTLAW_IDS) { const st = OT.newRun({ seed: 600 + id.length, char: id }); Bots.playRun(st, 'smart', 400000); ok(st.phase === 'over', `${id}: a whole run plays to the end (${st.result.why}, $${st.cash})`); }
  // unlocks: kept in a store, earned by what happens in a run (or in a match, for the lawmen)
  const m = new Map(), store = { get: k => (m.has(k) ? JSON.parse(m.get(k)) : null), set: (k, v) => m.set(k, JSON.stringify(v)) };
  const col = Col.make(store);
  ok(col.unlocked('out').join() === 'nobodies' && col.unlocked('law').join() === 'county', 'a new collection: only the Nobodies and the county marshal are open');
  const fake = { phase: 'travel', result: null, crew: [], jobs: [{ type: 'citybank', alarm: false, take: 7000 }, { type: 'stage', take: 1500, shots: 0 }, { type: 'bank', keyed: true, take: 100 }], stats: {} };
  const got = col.checkRun(fake).map(u => u.id).sort();
  ok(got.join() === 'belle,blackbart,wildbunch', 'a run with a quiet city bank, a stagecoach with no shots and a sweet-talked strongbox unlocks the Wild Bunch, Black Bart and Belle Starr: ' + got.join());
  ok(!col.checkRun(fake).length, '...only once');
  const col2 = Col.make(store); ok(col2.has('out', 'belle') && !col2.has('out', 'reno'), 'unlocks are kept in the store (a new page load sees them)');
  ok(col.checkRun({ phase: 'over', result: { won: true, why: 'mexico' }, crew: [1, 2, 3].map(() => ({ founder: true, status: 'ok' })), jobs: [{ type: 'train', take: 5000, demoLock: true }], stats: { cleanAmbush: 1 } }).map(u => u.id).sort().join() === 'dalton,james,murrieta,reno,sambass', 'winning with all three founders, a train, a Demolitions time lock and a clean ambush unlocks the rest');
  const pub = { result: { won: false, why: 'wiped' }, day: 14, notor: 70, kills: { law: 0 }, sights: [{ why: 'ambush' }], faces: [{ status: 'dead' }, { status: 'jailed' }, { status: 'jailed' }], jobs: [{ lawDead: [], trap: true }] };
  ok(col.checkMarshal(pub).length === 7 && C.LAWMAN_IDS.every(id => col.has('law', id)), 'a Marshal\'s perfect match unlocks all seven lawmen');
  // a real run: unlock checks against an actual finished state don't throw and agree with the record
  const real = OT.newRun({ seed: 99, char: 'nobodies' }); Bots.playRun(real, 'smart', 400000); const col3 = Col.make({ get: () => null, set: () => {} });
  ok(Array.isArray(col3.checkRun(real)), 'unlock checks run on a real finished run (' + col3.checkRun(real).length + ')');
}

// ---- unpaid riders walk out (Andy, Nov 29) ----
{
  const st = OT.newRun({ seed: 31, gang: 'quiet' }), [a, b, c] = st.crew;
  ok(OT.patience(a) === (a.trait === 'loyal' ? 5 : a.trait === 'greedy' ? 2 : 3) && OT.patience({ trait: 'loyal' }) === 5 && OT.patience({ trait: 'greedy' }) === 2, 'patience: 3 jobs or towns without pay (Loyal 5, Greedy 2)');
  // a plan they ride past: everyone goes unpaid
  let g = 0; while (st.phase !== 'plan' && g++ < 400) OT.apply(st, Bots.botAct(st));
  for (const o of st.crew) { o.trait = 'calm'; o.unpaid = 2; }
  OT.apply(st, { t: 'skip' });
  ok(st.crew.every(o => o.unpaid === 3) && st.event && st.event.id === 'unpaid', 'riding past a town\'s jobs: everyone goes unpaid, and one at their limit wants out');
  const ev = OT.eventDef(st); ok(ev.choices.length === 3 && /stipend/.test(ev.choices[1].label) && /Smooth Talker/.test(ev.choices[2].label), 'the same FTL-style card as quitting: let them go, a stipend, or a Smooth Talker');
  const who = st.crew.find(o => o.id === st.event.who), cash0 = st.cash = 1000; OT.apply(st, { t: 'choose', i: 1 });
  ok(who.unpaid === 0 && st.cash === cash0 - OT.stipend(who), `a stipend ($${OT.stipend(who)}) keeps them and clears the count`);
  OT.apply(st, { t: 'choose', i: 0 });
  // let one go: their gear goes to the stash
  const st2 = JSON.parse(JSON.stringify(st)); st2.event = { id: 'unpaid', who: st2.crew[1].id, hide: true, after: 'town', result: null }; const gear = st2.crew[1].gear.length, s0 = st2.stash.length;
  OT.apply(st2, { t: 'choose', i: 0 }); ok(st2.crew[1].status === 'left' && st2.stash.length === s0 + gear, 'letting them go: they leave, their gear stays in the stash');
  // a paid job clears it; a tiny take doesn't
  const st3 = OT.newRun({ seed: 32, gang: 'quiet' }); st3.crew.forEach(o => o.unpaid = 1);
  st3.job = { rec: { crew: [st3.crew[0].id, st3.crew[1].id], take: 300, kills: { guard: 0, law: 0, civ: 0 }, jailed: [], dead: [], type: 'store', town: 'X' } }; st3.phase = 'chase';
  const E = require('../engine.js'); // payday runs in jobDone, reached through chaseDone
  Object.assign(st3.job.rec, { alarm: false, dyn: 0, doors: 0, shots: 0 });
  st3.scene = { units: [], rec: { kills: { guard: 0, law: 0, civ: 0 }, shots: 0, dyn: 0 }, mode: 'chase' }; st3.job.target = null; st3.job.riders = [];
  st3.scene.units = [{ side: 'gang', oid: st3.crew[0].id, hp: 3, out: true, loot: 1000, bags: 1 }, { side: 'gang', oid: st3.crew[1].id, hp: 3, out: true, loot: 0, bags: 0 }];
  E.chaseDone(st3);
  ok(st3.crew[0].unpaid === 0 && st3.crew[1].unpaid === 0 && st3.crew[2].unpaid === 2, 'a job that pays a share of $60+ clears the count for everyone on it; the rider on the bench goes unpaid');
  // a retainer at the hideout
  st3.event = null; // (whatever hideout card came up)
  if (st3.phase === 'hideout') { const c0 = st3.cash = 500; OT.apply(st3, { t: 'retain', who: st3.crew[2].id }); ok(st3.crew[2].unpaid === 1 && st3.cash === c0 - OT.RETAINER, 'a $60 retainer at the hideout takes one off'); let t = ''; try { OT.apply(st3, { t: 'retain', who: st3.crew[2].id }); } catch (e) { t = e.message; } ok(/already/.test(t), '...once a stay'); }
  else ok(false, 'reached the hideout for the retainer test (' + st3.phase + ')');
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
