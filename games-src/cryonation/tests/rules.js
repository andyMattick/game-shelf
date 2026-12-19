// The bible's unbreakable rules, as tests. node tests/rules.js [seeds=60]
//   1 the Escalation Ladder never skips a rung (and a skip throws)
//   2 Doctrine Bleed is always on (every cycle, whatever the player does; no action can touch it)
//   3 a started schism can't be stopped (it ends exactly when it was going to, whatever the player does)
//   4 the Overbuild can't be prevented (it strikes on schedule, whatever the player does)
//   5 the Sovereign rate is about one per campaign, and rises with rewrite operations
//   + replay and save: the same seed and actions give the same state; a JSON save mid-session continues exactly
//   + Sovereigns: ANGEL never acts on one; relic rule: holding every relic brings a surface crisis
//   + variety: colonist names never repeat back to back
const { API: COLONY_API, CN, ctx } = require('../tools/load.cjs')();
const API = COLONY_API.stack; // the Dec 18 stack slice, which runs under the Colony as st.world
const D = ctx.CN_DATA;
const N = +(process.argv[2] || 60);
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('  FAIL', m); } };
const J = x => JSON.stringify(x);

// every action the player could try this cycle, valid or not, so the fuzz also hammers the refusals
function candidates(st) {
  const civs = CN.ORDER, out = [];
  for (const t of civs) for (const type of ['envoy', 'pact', 'endPact', 'aid', 'embargo', 'squeeze', 'survey', 'requestAuth', 'backFaction']) {
    out.push({ type, target: t, worm: 'barrow', side: 'reform' }, { type, target: t, worm: 'core', side: 'orthodoxy' });
  }
  for (const w of ['thread', 'barrow', 'core', 'drift', 'vault']) out.push({ type: 'synthesize', worm: w });
  for (const it of st.me.worms) for (const t of civs) for (const mode of ['erase', 'implant', 'back-reform', 'back-orthodoxy']) out.push({ type: 'deploy', item: it.id, target: t, mode, doctrine: 'mercantile' });
  for (const k of st.conflicts) out.push({ type: 'mediate', conflict: k.id });
  for (const n of ['heliostat', 'spire', 'quarry']) out.push({ type: 'invest', node: n });
  for (const r of D.overbuild.relics) out.push({ type: 'salvage', relic: r.id });
  out.push({ type: 'reclassify', on: true }, { type: 'reclassify', on: false });
  for (const k of ['doublewrit', 'sovereign']) for (const c of D.narrative[k].choices) out.push({ type: 'encounter', kind: k, choice: c.id });
  // things that must not exist
  out.push({ type: 'stopSchism', target: 'warrens' }, { type: 'bleed', on: false }, { type: 'delayOverbuild' }, { type: 'setRung', target: 'midsole', rung: 0 }, { type: 'embed', target: 'abyss', doctrine: 'mercantile' });
  return out;
}
function lcg(s) { return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
// one session with a fuzzing player: up to k random tries a cycle. Returns every state.
function fuzzRun(seed, k, hook) {
  const r = lcg(seed ^ 0xabcdef); let st = API.newGame(seed); const states = [st];
  while (!st.over) {
    for (let i = 0; i < k; i++) { const c = candidates(st); const a = c[Math.floor(r() * c.length)]; const s2 = API.apply(st, st.player, a); if (hook) hook(st, s2, a); st = s2; }
    const s2 = API.apply(st, st.player, { type: 'tick' }); if (hook) hook(st, s2, { type: 'tick' }); st = s2; states.push(st);
  }
  return states;
}

console.log('1. The Escalation Ladder never skips a rung');
{
  let steps = 0, maxSeen = 0;
  for (let s = 1; s <= N; s++) {
    const last = fuzzRun(s * 31 + 1, s % 3 + 1).pop();
    for (const id of CN.ORDER) {
      const h = last.angel.hist[id];
      for (let i = 0; i < h.length; i++) {
        steps++; maxSeen = Math.max(maxSeen, h[i].to);
        ok(Math.abs(h[i].to - h[i].from) === 1, `seed ${s} ${id}: ${h[i].from} -> ${h[i].to}`);
        if (i) ok(h[i].from === h[i - 1].to, `seed ${s} ${id}: rung jumped between records`);
        if (i) ok(h[i].t - h[i - 1].t >= D.angel.ladder.minDwell || h[i].to < h[i].from || h[i - 1].to < h[i - 1].from, `seed ${s} ${id}: two steps up inside the dwell time`);
      }
      if (h.length) ok(h[0].from === 0, `seed ${s} ${id}: first step not from 0`);
    }
  }
  // even with a pile of escalations pending, one cycle moves one rung
  let st = API.newGame(5); for (let i = 0; i < 10; i++) CN.angel.escalate(st, 'abyss', 'test');
  st = API.apply(st, 'midsole', { type: 'tick' }); ok(st.angel.rung.abyss === 1, 'ten pending escalations moved more than one rung in a cycle');
  for (let i = 0; i < 40; i++) st = API.apply(st, 'midsole', { type: 'tick' });
  ok(st.angel.hist.abyss.every(h => Math.abs(h.to - h.from) === 1), 'pending pile skipped');
  ok(st.angel.hist.abyss.some(h => h.to === 5), 'the ladder never reached interdiction with ten pending');
  let threw = false; try { CN.angel._setRung(API.newGame(1), 'crown', 2, 'skip'); } catch (e) { threw = true; } ok(threw, 'a direct skip 0 -> 2 did not throw');
  console.log(`   ${steps} steps checked, highest rung reached ${maxSeen}`);
}

console.log('2. Doctrine Bleed is always on');
{
  let cyc = 0;
  for (let s = 1; s <= N; s++) {
    fuzzRun(s * 17 + 3, 2, (a, b, act) => {
      if (act.type !== 'tick') { ok(J(a.civs.warrens.exposure) === J(b.civs.warrens.exposure) && J(a.civs.abyss.exposure) === J(b.civs.abyss.exposure) || act.type === 'deploy', `a player action (${act.type}) changed bleed exposure`); return; }
      cyc++;
      const differ = CN.neighbours(b).some(([x, y]) => CN.doc(b, b.civs[x].doctrine).immutability !== CN.doc(b, b.civs[y].doctrine).immutability);
      if (differ) ok(b.bleedLast > 0, `seed ${s} cycle ${b.t}: no bleed with differing immutability`);
    });
  }
  const st = API.newGame(3);
  ok(!CN.ACTION_TYPES.some(t => /bleed/i.test(t)), 'an action type mentions bleed');
  ok(!/bleed\w*\s*[:=]\s*(false|0)/i.test(J(st)), 'the state carries a bleed switch');
  const s2 = API.apply(st, 'midsole', { type: 'bleed', on: false }); ok(s2.lastRefused && s2.lastRefused.why[0] === 'no such action', 'a bleed switch action was accepted');
  console.log(`   ${cyc} cycles checked`);
}

console.log('3. A started schism cannot be stopped, only shaped');
{
  let found = 0;
  for (let s = 1; s <= N; s++) {
    const st0 = API.newGame(s * 13 + 7); let st = st0;
    while (!st.over && !st.civs.warrens.schism) st = API.apply(st, 'midsole', { type: 'tick' });
    if (!st.civs.warrens.schism) continue;
    found++;
    const sch = st.civs.warrens.schism, endAt = sch.start + sch.len;
    // a fuzzing player throws everything at it, including the actions that should not exist
    const r = lcg(s);
    while (st.t < endAt) {
      for (let i = 0; i < 4; i++) { const c = candidates(st); st = API.apply(st, 'midsole', c[Math.floor(r() * c.length)]); ok(st.civs.warrens.schism && st.civs.warrens.schism.id === sch.id, `seed ${s}: schism gone after a player action at ${st.t}`); }
      st = API.apply(st, 'midsole', { type: 'tick' });
      if (st.t < endAt) ok(st.civs.warrens.stage === 4 && st.civs.warrens.schism.len === sch.len, `seed ${s}: schism ended or changed length early at ${st.t}`);
    }
    ok(st.civs.warrens.stage === 5, `seed ${s}: schism did not reach Stage 5 on schedule (cycle ${st.t})`);
    while (st.civs.warrens.stage === 5) st = API.apply(st, 'midsole', { type: 'tick' });
    const done = st.schisms.find(x => x.civ === 'warrens');
    ok(done && done.derived && st.doctrines[done.derived], `seed ${s}: no Derived Construct`);
    ok(done && st.civs.warrens.residual.length > 0, `seed ${s}: no Residual Sect`);
    ok(done && st.doctrines[done.derived].lineageTag && st.doctrines[done.derived].novel.length > 0, `seed ${s}: Derived Construct without lineage or novel property`);
  }
  ok(found >= N * 0.9, `only ${found} of ${N} sessions reached a Warrens schism`);
  console.log(`   ${found} schisms hammered`);
}

console.log('4. The Overbuild cannot be prevented');
{
  for (let s = 1; s <= N; s++) {
    let announced = null;
    const states = fuzzRun(s * 101 + 5, 3, (a, b) => { if (!announced && b.overbuild.announced) announced = b.t; ok(b.overbuild.strikeAt === D.overbuild.strikeAt && b.overbuild.announceAt === D.overbuild.announceAt, 'schedule moved'); });
    const last = states[states.length - 1], ob = last.overbuild;
    ok(announced === D.overbuild.announceAt, `seed ${s}: announced at ${announced}`);
    ok(ob.struck && ob.struckAt === D.overbuild.strikeAt, `seed ${s}: struck ${ob.struck} at ${ob.struckAt}`);
    ok(!last.civs[ob.nodeCiv].nodes.find(n => n.id === ob.node).alive, `seed ${s}: node survived`);
    ok(last.civs.crown.territories.find(t => t.id === ob.territory).lost, `seed ${s}: Layer 1 territory survived`);
    ok(D.overbuild.strikeAt - D.overbuild.announceAt >= 15, 'announced less than 15 cycles ahead');
  }
}

console.log('5. Sovereigns: about one a campaign, rising with rewrites; ANGEL never acts on one');
{
  const M = Math.max(N, 200);
  const mean = style => { let n = 0; for (let s = 1; s <= M; s++) { let st = API.newGame(s * 7 + 1); while (!st.over) st = API.apply(st, 'midsole', CN.botAction(st, 'midsole', style)); n += st.stats.sovereigns; if (style === 'passive' && s <= 50) for (const e of st.angel.log) if (st.notables.some(x => x.kind === 'sovereign' && x.id === e.notable)) ok(e.kind === 'sovereign_no_action', 'ANGEL acted on a Sovereign: ' + e.kind); } return n / M; };
  const p = mean('passive'), q = mean('play');
  ok(p >= 0.6 && p <= 1.6, `passive mean ${p}`); ok(q >= 0.6 && q <= 1.8, `play mean ${q}`); ok(q > p, 'more rewrites did not raise the rate');
  console.log(`   mean per campaign: ${p.toFixed(2)} with no player, ${q.toFixed(2)} with the stand-in player`);
}

console.log('+ Replay, save and continue');
{
  for (let s = 1; s <= 8; s++) {
    const acts = []; let st = API.newGame(s), mid = null;
    while (!st.over) { const a = API.botAction(st, 'midsole'); acts.push(a); st = API.apply(st, 'midsole', a); if (acts.length === 60) mid = JSON.stringify(st); }
    let r = API.newGame(s); for (const a of acts) r = API.apply(r, 'midsole', a);
    ok(J(r) === J(st), `seed ${s}: replay differs`);
    let c = JSON.parse(mid); for (const a of acts.slice(60)) c = API.apply(c, 'midsole', a);
    ok(J(c) === J(st), `seed ${s}: save and continue differs`);
  }
}

console.log('+ Relics: no full collection without a surface crisis');
{
  let st = API.newGame(9); st.civs.midsole.stock = { raw: 500, heat: 500, credit: 400 };
  st.relics.weathervane = null; st.pacts.push(CN.pairKey('midsole', 'abyss'));
  for (const r of D.overbuild.relics) st = API.apply(st, 'midsole', { type: 'salvage', relic: r.id });
  ok(D.overbuild.relics.every(r => st.relics[r.id] === 'midsole'), 'could not collect all relics in the test');
  ok(st.overbuild.crisis, 'all relics held, no surface crisis');
}

console.log('+ Variety: no colonist name twice in a row (50 draws)');
{
  const st = API.newGame(4); let prev = null, rep = 0;
  for (let i = 0; i < 50; i++) { const n = CN.addNotable(st, 'warrens', 'doublewrit', 'compact', 'mercantile', 'crown'); if (n.name === prev) rep++; prev = n.name; }
  ok(rep === 0, `${rep} back-to-back repeats`);
}

console.log(`\n${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
