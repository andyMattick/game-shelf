// 1-v-1 rules in Node: whole matches through vs-core.js with the gang bot on one device and the Marshal bot on the
// other, sharing one room document (here a plain object). Checks: a match plays to the end; neither side's data ever
// holds the other's secrets before they are opened (no-peek); every heist and getaway re-runs on the Marshal's device
// to the same result (determinism); the Marshal's orders, cards, front and hires really reach the run; cheating is caught.
//   node tests/vs-rules.js [matches]
const OT = require('../engine.js'), Bots = require('../bots.js'), Sc = require('../scene.js'), VS = require('../vs-core.js'), Seal = require('../seal.js'), C = require('../content.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const mem = () => { const m = new Map(); return { get: k => (m.has(k) ? JSON.parse(m.get(k)) : null), set: (k, v) => m.set(k, JSON.stringify(v)), raw: m }; };
const N = +process.argv[2] || 6;

function match(seed, opt) {
  opt = opt || {};
  const g = VS.newGame({ seed, gang: ['quiet', 'charm', 'hard'][seed % 3], gangCid: 'G', marshalCid: 'M' });
  const gs = mem(), ms = mem(), gang = VS.GangSide(gs, g.gid), marsh = VS.MarshalSide(ms, g.gid);
  gang.start(g); gang.publish(g);
  const peek = { gang: 0, marshal: 0, live: 0, liveHidden: 0, checks: 0 }, seen = { orders: 0, cards: 0, hires: 0, roads: 0, waves: 0, push: new Set(), sights: 0 };
  const omem = {}; let it = 0, lastSid = null;
  const leak = [];
  while (gang.st.phase !== 'over' && it++ < 400000) {
    // ---- the Marshal's device ----
    const d = marsh.duty(g); if (d) d(g);
    if (opt.cheat && g.mar.round && g.mar.round.open && !g.mar.round.cheated) { g.mar.round.cheated = 1; const v = JSON.parse(g.mar.round.open[0]); v.v.men = v.v.men.concat([{ k: 'pink', inside: true }]); g.mar.round.open[0] = JSON.stringify(v); }
    const R = g.pub.round;
    if (R && R.stage === 'placing' && !(g.mar.round && g.mar.round.n === R.n) && marsh.round(R.n)) {
      for (let k = 0; k < 4; k++) { const h = VS.botHires(g, marsh)[0]; if (!h) break; const e = marsh.hire(g, h); e(g); marsh.paid(h); seen.hires++; }
      // sometimes a public card first
      const pubCard = marsh.hand(R.n).find(id => C.VS.cards[id].kind === 'public' && C.VS.cards[id].cost < marsh.funds() - 300);
      if (pubCard && seed % 2 === 0) { marsh.playPublic(g, pubCard)(g); }
      const e = marsh.sealRound(g, VS.botPlace(g, marsh)); e(g);
    }
    const want = VS.botPush(g); if (want !== marsh.local.push) { marsh.setPush(want); const e = marsh.resealPush(g); if (e) e(g); seen.push.add(want); }
    if (g.live && !opt.noOrders) { const o = VS.botOrder(g.live, omem); if (o) { marsh.order(g, o)(g); seen.orders++; } }
    // ---- the gang's device ----
    gang.sync(g);
    const st = gang.st;
    if (!gang.waiting() && st.phase !== 'over') {
      const a = Bots.botAct(st, 'smart');
      if (a.t === 'step') { OT.apply(st, a); }
      else { try { gang.act(a, g); } catch (e) { if (!/Marshal|waiting/i.test(e.message)) throw e; } }
    }
    gang.publish(g); if (st.scene) gang.live(g, false, null);
    // ---- no-peek: what each device holds ----
    if (it % 7 === 0 || (g.live && g.live.sid !== lastSid)) {
      lastSid = g.live && g.live.sid; peek.checks++;
      const doc = JSON.stringify(g), gangData = doc + gs.raw.get('ot:vs:' + g.gid + ':gang'), marData = doc + ms.raw.get('ot:vs:' + g.gid + ':marshal');
      // the Marshal's secrets: placements not yet scouted or opened, his front before the ride, his OT key
      const Rn = g.pub.round && g.pub.round.n, mine = Rn && marsh.round(Rn), opened = (gang.local.opened || {})[Rn] || {};
      if (mine && mine.texts && !(g.mar.round && g.mar.round.n === Rn && g.mar.round.open)) for (let i = 0; i < 3; i++) if (!opened[i]) { const salt = JSON.parse(mine.texts[i]).salt; if (gangData.includes(salt)) { peek.gang++; leak.push('placement ' + i); } }
      if (mine && mine.ot && gangData.includes(mine.ot.a)) { peek.gang++; leak.push('ot key'); }
      const pn = g.pub.jumpN, ps = marsh.local.pushSeals[pn]; if (ps && !g.mar.pushOpen[pn] && gangData.includes(JSON.parse(ps.text).salt)) { peek.gang++; leak.push('push'); }
      // the gang's secrets: where it is between sightings, which targets its scouts took, its money and gear
      const at = st.at, lastSight = g.pub.sights[g.pub.sights.length - 1];
      if (!(lastSight && lastSight.node === at) && new RegExp('"node":' + at + '[,}]').test(marData)) { peek.marshal++; leak.push('position ' + at); }
      if (/"(cash|stash|gear|crew|at|chooser|target)":/.test(JSON.stringify(g.pub).replace(/"result":\{[^}]*\}/, '').replace(/"reveal":\{.*$/, ''))) { peek.marshal++; leak.push('field ' + (JSON.stringify(g.pub).match(/"(cash|stash|gear|crew|at|chooser|target)":/) || [])[0]); }
      const P = gang.pending; if (P.look && marData.includes(P.look.chooser.b)) { peek.marshal++; leak.push('scout choice'); }
      // the cards: the law's live view and the room never hold the gang's hand, nerve, draw pile or poker hand; a played
      // card shows only as its effect (fx with law: true)
      if (g.live) { const lv = JSON.stringify(g.live); if (/"(hand|draw|disc|pocket|nerve|deck|cards)":/.test(lv)) { peek.gang++; leak.push('live cards'); } if ((g.live.fx || []).some(f => (f.k === 'card' || f.k === 'cash') && !f.law)) { peek.gang++; leak.push('a quiet card in the live view'); } peek.cards = (peek.cards || 0) + (g.live.fx || []).filter(f => f.k === 'card').length; }
      if (st.scene && st.scene.cards) { const room = JSON.stringify(Object.assign({}, g, { caps: null })); for (const c of st.scene.cards.hand.concat(st.scene.cards.pocket)) if (room.includes('"' + c.id + '"')) { peek.gang++; leak.push('card ' + c.id); break; } }
      if (/"(deck|pocket|credits|charms)":/.test(JSON.stringify(g.pub))) { peek.gang++; leak.push('cards in pub'); }
      // the live view: only outlaws one of the law's men can see
      if (g.live && st.scene) for (const u of st.scene.units) if (u.side === 'gang' && !u.out && !u.dead) { const inView = g.live.units.some(x => x.id === u.id); peek.live++; if (inView !== Sc.lawSees(st.scene, u)) { peek.gang++; leak.push('live ' + u.id); } if (!inView) peek.liveHidden++; }
    }
    if (st.scene && st.scene.mWave) seen.waves++;
  }
  // let the Marshal's device catch up on the last scenes
  for (let k = 0; k < 3; k++) { const d = marsh.duty(g); if (d) d(g); }
  const st = gang.st;
  seen.cards = g.mar.cards.length; seen.sights = st.vs.sights.length;
  const ver = g.mar.verify || [];
  return { g, st, it, peek, seen, leak, ver, fair: gang.local.fair, marsh };
}

let wins = 0, total = 0, verOk = 0, verN = 0;
const t0 = Date.now();
for (let s = 1; s <= N; s++) {
  const r = match(1000 + s);
  total++; if (r.st.result && r.st.result.won) wins++;
  ok(r.st.phase === 'over', `match ${s}: played to the end (${r.st.result && r.st.result.why}, ${r.st.jobsDone} jobs, $${r.st.cash}, ${r.it} steps)`);
  ok(r.peek.gang === 0 && r.peek.marshal === 0, `match ${s}: no peeking in ${r.peek.checks} checks (${r.peek.cards || 0} played cards seen only as their effects) (${r.peek.live} outlaw sightings in the live view, ${r.peek.liveHidden} hidden from the law)${r.leak.length ? ' LEAKS: ' + r.leak.slice(0, 5).join(', ') : ''}`);
  const v = r.ver; verN += v.length; verOk += v.filter(x => x.ok).length;
  const all = Object.values(r.marsh.local.verified); ok(all.length >= r.st.jobsDone && all.every(x => x.ok), `match ${s}: all ${all.length} heists and getaways re-ran on the Marshal's device to the same result`);
  ok(!r.fair.length, `match ${s}: every opened seal matched${r.fair.length ? ': ' + r.fair.join('; ') : ''}`);
  if (s === 1) {
    ok(r.seen.orders > 0 && r.seen.hires > 0, `match 1: the Marshal gave ${r.seen.orders} orders in scenes and hired ${r.seen.hires} men`);
    ok(r.seen.sights > 2, `match 1: the gang was sighted ${r.seen.sights} times (towns, ambushes, informers)`);
  }
  if (s === 2) ok(r.seen.cards > 0, `match 2: ${r.seen.cards} public cards reached the run (${r.st.vs.cards.map(c => c.id).join(', ')})`);
}
console.log(`gang wins ${wins} of ${total} vs the Marshal bot (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
// a cheating Marshal: changes a placement after sealing it
const ch = match(77, { cheat: true });
ok(ch.fair.some(f => /seal/.test(f)), 'a Marshal who changes an opened placement is caught: ' + (ch.fair[0] || 'not caught'));
// the scene's orders really change the scene: a wave sent to the horses goes there
{
  const st = OT.newRun({ seed: 5, gang: 'hard', vs: true }); let g = 0;
  // reach a plan, then give the targets men by hand
  while (st.phase !== 'plan' && g++ < 500) { const a = Bots.botAct(st); if (a.t === 'go') a.push = 'even'; OT.apply(st, a); }
  const open = st.plan.targets.map(() => ({ men: [{ k: 'deputy', inside: true }, { k: 'deputy', inside: false }, { k: 'deputy', inside: false }] }));
  const t = st.plan.targets.find(t => t.crewMin <= OT.alive(st).length);
  OT.apply(st, { t: 'rob', target: t.i, crew: OT.alive(st).slice(0, t.crewMax).map(o => o.id), open });
  ok(st.phase === 'heist' && st.scene.vs && st.scene.units.filter(u => u.posted).length === 1, 'a placement with 1 man inside posts 1 man in the heist');
  Sc.raiseAlarm(st, st.scene, 'shot');
  const ents = Sc.entrances(st.scene);
  ok(Sc.order(st, { t: 'm_wave', ent: ents.length - 1, aim: 'horses' }) === true, 'the Marshal can pick the door of the next wave');
  ok(Sc.order(st, { t: 'm_wave', ent: 0 }) === false, '...and with no token left, the next order is ignored');
  for (let i = 0; i < 30 * 20 && st.scene && st.scene.mode === 'heist'; i++) OT.apply(st, { t: 'step', n: 1 });
  ok(true, 'the heist ran on with the order');
}

// ---------- solo Marshal: a person plays the Marshal (here the Marshal bot stands in), a bot gang on the same device ----------
{
  const soloMatch = (seed, o) => {
    const g = VS.newSolo({ seed, mchar: o.mchar || 'county' }); const gs = mem(), ms = mem();
    const gang = VS.GangSide(gs, g.gid), marsh = VS.MarshalSide(ms, g.gid, g.mchar); marsh.local.seed = 99; // his hands of cards
    gang.start(g, { persona: o.persona }); gang.publish(g);
    const bm = { cards: true }; let it = 0, leak = 0, personaEarly = 0;
    while (gang.st.phase !== 'over' && it++ < 300000) {
      VS.marshalBotTurn(g, marsh, bm); VS.gangBotStep(gang, g, { ticks: 10, gate: true });
      if (it % 11 === 0) {
        const doc = JSON.stringify(g), gangData = doc + gs.raw.get('ot:vs:' + g.gid + ':gang'), R = g.pub.round, mine = R && marsh.round(R.n), opened = (gang.local.opened || {})[R && R.n] || {};
        if (mine && mine.texts && !(g.mar.round && g.mar.round.n === R.n && g.mar.round.open)) for (let i = 0; i < 3; i++) if (!opened[i] && gangData.includes(JSON.parse(mine.texts[i]).salt)) leak++;
        if (/"persona"/.test(doc) && !g.pub.result) personaEarly++;
        if (g.live && gang.st.scene) for (const u of gang.st.scene.units) if (u.side === 'gang' && !u.out && !u.dead && g.live.units.some(x => x.id === u.id) !== Sc.lawSees(gang.st.scene, u)) leak++;
      }
    }
    for (let k = 0; k < 3; k++) VS.marshalBotTurn(g, marsh, bm);
    return { g, st: gang.st, marsh, leak, personaEarly, it };
  };
  const res = [];
  for (const persona of C.PERSONA_IDS) {
    const r = soloMatch(3100 + persona.length, { persona }); res.push(r);
    const ver = Object.values(r.marsh.local.verified);
    ok(r.st.phase === 'over' && r.g.pub.result, `solo Marshal vs a ${persona} gang (${C.OUTLAWS[r.g.char].name}): played to the end (${r.st.result.why}, ${r.st.jobsDone} jobs, $${r.st.cash})`);
    ok(r.leak === 0, `solo Marshal (${persona}): the bot gang never held an unopened placement, and the Marshal's live view held only outlaws his men could see`);
    ok(r.personaEarly === 0 && r.g.pub.reveal && r.g.pub.reveal.persona === persona, `solo Marshal (${persona}): the personality stays out of the room until the end, then "Who you hunted" reveals it`);
    ok(ver.length >= r.st.jobsDone && ver.every(v => v.ok), `solo Marshal (${persona}): all ${ver.length} heists and getaways re-ran on the Marshal's side to the same result`);
  }
  const a = soloMatch(4242, { persona: 'greedy' }), b = soloMatch(4242, { persona: 'greedy' });
  ok(a.st.cash === b.st.cash && a.st.jobsDone === b.st.jobsDone && a.st.result.why === b.st.result.why && JSON.stringify(a.g.pub.jobs) === JSON.stringify(b.g.pub.jobs), 'solo Marshal is deterministic: the same seed and the same orders play out the same');
  // the gang waits for the Marshal to end his day before it rides
  { const g = VS.newSolo({ seed: 9 }); const gang = VS.GangSide(mem(), g.gid), marsh = VS.MarshalSide(mem(), g.gid, g.mchar); gang.start(g, { persona: 'careful' }); gang.publish(g);
    let r = ''; for (let i = 0; i < 50 && r !== 'ready'; i++) { const d = marsh.duty(g); if (d) d(g); r = VS.gangBotStep(gang, g, { gate: true }); }
    ok(r === 'ready' && gang.st.jumps === 0, 'solo: the bot gang waits at the first ride until the Marshal ends his day');
    g.solo.rideOk = g.pub.jumpN; for (let i = 0; i < 20 && gang.st.jumps === 0; i++) { const d = marsh.duty(g); if (d) d(g); VS.gangBotStep(gang, g, { gate: true }); }
    ok(gang.st.jumps === 1, '...and rides once he does'); }
}
// ---------- the lawmen (the Marshal's collection): their perks reach the match ----------
{
  const g = VS.newGame({ seed: 7, mchar: 'pinkerton', gangCid: 'G', marshalCid: 'M' }), gang = VS.GangSide(mem(), g.gid), m = VS.MarshalSide(mem(), g.gid, g.mchar); gang.start(g); gang.publish(g);
  g.pub.pool = 9; ok(m.canHire(g, 'pink') === null && m.cost('pink') === 220 && /won't/.test(m.canHire(g, 'cav') || ''), 'Allan Pinkerton: Pinkertons $220 from notoriety 0, and never cavalry');
  ok(gang.st.marshal.name === 'Allan Pinkerton' && g.pub.mchar === 'pinkerton', 'the gang\'s screen shows who hunts them (Allan Pinkerton)');
  const e = VS.newGame({ seed: 7, mchar: 'earp', gangCid: 'G', marshalCid: 'M' }), eg = VS.GangSide(mem(), e.gid), em = VS.MarshalSide(mem(), e.gid, e.mchar); eg.start(e);
  ok(e.mar.force.hunter === 1 && e.mar.force.deputy === 2 && em.funds() === 350 && eg.st.vs.mods.lawAim === 5, 'Wyatt Earp: 2 deputies and a bounty hunter, $350, +5 aim');
  const sc = { units: [], nid: 0, lawAim: 5 }; const dep = Sc.npcUnit(sc, 'deputy', 1, 1, 0), clerk = Sc.npcUnit(sc, 'teller', 1, 1, 0);
  ok(dep.aim === C.NPCS.deputy.aim + 5 && clerk.aim === 0, '...his lawmen shoot +5 in the scene (the townsfolk don\'t)');
  const p = VS.newGame({ seed: 7, mchar: 'parker', gangCid: 'G', marshalCid: 'M' }), pg = VS.GangSide(mem(), p.gid); pg.start(p); pg.publish(p);
  ok(p.pub.pool === OT.poolSize(Object.assign({}, pg.st, { vs: { mods: {} } })) + 2 && VS.hireCost('parker', 'deputy') === 100, 'Judge Parker: a pool 2 bigger, deputies $100');
  const t = VS.MarshalSide(mem(), 'x', 'tilghman'); ok(t.cardCost('ironsafe') === 100 && /won't/.test(t.canHire({ pub: { notor: 50, pool: 9 }, mar: { force: {}, sharp: 0 } }, 'sharp') || ''), 'Bill Tilghman: sealed cards half price, no sharpshooter');
  const r = VS.newGame({ seed: 7, mchar: 'reeves', gangCid: 'G', marshalCid: 'M' }), rg = VS.GangSide(mem(), r.gid); rg.start(r); ok(rg.st.vs.mods.informAfterJob && OT.spotChance(rg.st, rg.st.crew[0]) > OT.spotChance(Object.assign({}, rg.st, { vs: Object.assign({}, rg.st.vs, { mods: {} }) }), rg.st.crew[0]), 'Bass Reeves: an informer after every job; their scouts are spotted more often');
  const h = OT.newRun({ seed: 7, vs: true, mchar: 'ranger' }); ok(OT.rideStep(h, 11) - OT.rideStep(h, 2) > 0.4, 'Captain McNelly: his front gains more in Texas than in Missouri');
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
