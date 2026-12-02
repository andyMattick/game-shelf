// node tests/explain.js [runs]: the game explains itself (help.js), checked without a browser.
// - the 💡 advice line in staged states on every screen (map, plan, heist, getaway, hideout, town);
// - it reads only the gang's view: shuffle what the gang can't see (the Marshal's spread, unscouted catches, the real
//   takes, unknown places, the dice, the law still to come, the draw pile) and the advice, intents and job tags stay put;
// - every checklist (Ride in, a scout's look, hiring, a retainer) agrees with the engine itself over 60 real bot runs;
// - the money beats carry the right numbers (a bag grabbed, a bag dropped, the fence and the wages, "since your last town");
// - intents come from the bots' own state (a guard's next stop on his round, an alerted lawman's target);
// - the tour has its 6 to 10 steps, each with a screen, a title, a target and short text, and one "try it now" step.
const OT = require('../engine.js'), H = require('../help.js'), B = require('../bots.js'), Sc = require('../scene.js'), C = require('../content.js');
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (c) pass++; else fail++; };
const RUNS = +process.argv[2] || 60;
const clone = o => JSON.parse(JSON.stringify(o));
const adv = st => H.advice(H.view(st));
const top = st => adv(st)[0] || {};
// play the bot until a test says stop (or the run ends)
function until(st, f, max) { let k = 0; while (st.phase !== 'over' && !f(st) && k++ < (max || 20000)) OT.apply(st, B.botAct(st, 'smart')); return f(st); }

// ---------- the advice line, screen by screen ----------
{ // the map: ride to a town; the front close; enough money; the border
  const st = OT.newRun({ seed: 4242, gang: 'quiet' });
  let a = top(st); ok(a.k === 'ride' && /^Ride to .+: three jobs there\. You need \$11,700 more and have about 12 rides left\.$/.test(a.text) && a.node != null, `map: "${a.text}"`);
  const h = OT.here(st); st.front = h.col - 0.8; a = top(st); ok(a.k === 'front' && a.text === `The Marshal's front is 0.8 days behind: keep riding (each ride adds ${OT.frontStep(st).toFixed(2)}).`, `map, the front close: "${a.text}"`);
  st.front = -1.6; st.cash = 12500; a = top(st); ok(a.k === 'safe' && /^You have the \$12,000: ride for the border/.test(a.text), `map, the goal in hand: "${a.text}"`);
  const b = OT.newRun({ seed: 4242, gang: 'quiet' }); const last = b.map.nodes.filter(n => n.col === OT.COLS - 2)[0]; b.at = last.id; for (const n of b.map.nodes) n.known = true; b.cash = 5000; b.front = last.col - 3;
  a = top(b); ok(a.k === 'border' && a.text === 'The border is next, but you have $5,000 of $12,000: crossing now loses the run.', `map, broke at the border: "${a.text}"`);
}
{ // the plan: scout first, then look deeper, then rob; too small a gang
  const st = OT.newRun({ seed: 77, gang: 'quiet' }); until(st, s => s.phase === 'plan');
  let a = top(st); ok(a.k === 'scout' && /^Scout the .+ first: send \w+ \(\d+% to be spotted\)\. You can scout 2 of the 3\.$/.test(a.text) && /^\[data-look="\d"\]$/.test(a.target), `plan, looks left: "${a.text}"`);
  const t = st.plan.targets.find(x => H.view(st).plan.targets[x.i] && x.crewMin <= 3); OT.apply(st, { t: 'look', target: t.i, by: st.crew.find(o => o.role !== 'scout').id });
  st.plan.looks = 0; a = top(st); ok(a.k === 'rob' && /^Rob the .+: pick it, pick \d–\d riders, then Ride in\.$/.test(a.text), `plan, no looks left: "${a.text}"`);
  const s2 = clone(st); s2.crew.forEach((o, i) => { if (i) o.status = 'dead'; }); a = top(s2); ok(a.k === 'small' && a.text === 'Your gang of 1 is too small for these jobs: ride on and hire in town.', `plan, a gang of 1: "${a.text}"`);
}
{ // the hideout: a retainer before someone walks; lie low when hot and the front is far; ride on when it is close
  const st = OT.newRun({ seed: 9, gang: 'quiet' }); until(st, s => s.phase === 'hideout' && !s.event && !s.spoils);
  if (st.phase === 'hideout') {
    for (const x of st.crew) x.offer = null;
    const o = st.crew.find(x => x.status === 'ok' && x.trait !== 'loyal') || st.crew.find(x => x.status === 'ok'); o.unpaid = OT.patience(o) - 1; st.cash = 2000; for (const x of st.crew) if (x !== o) x.unpaid = 0;
    let a = top(st); ok(a.k === 'retain' && a.text === `Pay ${o.name.split(' ')[0]} a $60 retainer: unpaid ${o.unpaid} of ${OT.patience(o)}. At ${OT.patience(o)} they want out.`, `hideout, unpaid: "${a.text}"`);
    o.unpaid = 0; st.heat = 50; st.front = OT.here(st).col - 3; a = top(st); ok(a.k === 'laylow' && /^Lie low a day: heat 50 → 38/.test(a.text) && /The front gains 0\.35 \(it is 3\.0 days behind\)\.$/.test(a.text), `hideout, hot: "${a.text}"`);
    st.front = OT.here(st).col - 1; a = top(st); ok(a.k === 'go' && a.text === 'Heat is 50, but the front is only 1.0 days behind: don\'t lie low, ride into town.', `hideout, hot but the front close: "${a.text}"`);
  } else ok(false, 'reached the hideout');
}
{ // town: hire when the gang is small
  const st = OT.newRun({ seed: 5, gang: 'quiet' }); until(st, s => s.phase === 'town' && !s.event && !s.spoils && s.town.recruits.length && !s.crew.some(o => o.offer && o.offer.length));
  st.crew.forEach((o, i) => { if (i > 2) o.status = 'dead'; else o.status = 'ok'; }); st.cash = 3000;
  const a = top(st), r = st.town.recruits.slice().sort((x, y) => x.cost - y.cost)[0];
  ok(a.k === 'hire' && a.text === `Hire ${r.name.split(' ')[0]} (${C.ROLES[r.role].name}) for ${H.money(r.cost)}: you have 3 riders, and big jobs need 4.`, `town, a gang of 3: "${a.text}"`);
}
{ // a heist: an open drawer, a downed outlaw, the alarm with money in the bags, high suspicion
  const st = OT.newRun({ seed: 31, gang: 'quiet' }); until(st, s => s.phase === 'heist');
  const sc = st.scene, g = Sc.activeGang(sc);
  for (const L of sc.loot) { L.open = L.c === '$'; if (!L.open) L.bags = 0; }
  const D = sc.loot.find(L => L.c === '$');
  let a = top(st); if (D) ok(a.k === 'grab' && a.text === `The cash drawer is open: grab its 1 bag (${H.money(D.val)}). Right-click it.` && a.x === D.x, `heist, an open drawer: "${a.text}"`);
  sc.susp = 80; a = top(st); ok(a.k === 'susp' && /^Suspicion is 80 of 100/.test(a.text), `heist, suspicion 80: "${a.text}"`);
  sc.susp = 0; g[0].down = true; g[0].hp = 0; a = top(st); ok(a.k === 'down' && a.text.startsWith(`${g[0].name.split(' ')[0]} is down:`) && a.uid === g[0].id, `heist, a rider down: "${a.text}"`);
  g[0].down = false; g[0].hp = 1; sc.alarm = true; sc.nextWave = sc.t + 3 * Sc.TPS; g[1].bags = 2; g[1].loot = 1200;
  a = top(st); ok(a.k === 'ride' && a.text === 'The alarm is up and you carry $1,200: ride out from the horses (R) before the next law in 3 s.', `heist, the alarm: "${a.text}"`);
}
{ // a getaway: a heavy rider with the posse close
  const st = OT.newRun({ seed: 31, gang: 'quiet' }); until(st, s => s.phase === 'chase' && !!s.scene && s.scene.units.some(u => Sc.hostile(u) && u.st === 'alert'));
  if (st.phase === 'chase') {
    const sc = st.scene, g = Sc.activeGang(sc), p = sc.units.find(u => Sc.hostile(u) && u.st === 'alert'); g[0].bags = 4; g[0].loot = 2400; p.x = g[0].x - 2; p.y = g[0].y;
    const a = top(st); ok(a.k === 'drop' && a.text === `${g[0].name.split(' ')[0]} carries 4 bags and is slowed: drop one (B) and a lawman may stop for it.`, `getaway, heavy: "${a.text}"`);
  } else ok(false, 'reached a getaway with the posse riding');
}

// ---------- no peeking: what the gang can't see changes nothing ----------
function scramble(st, k) {
  const s = clone(st); s.rng = (s.rng * 7 + 13 + k) | 0;
  if (s.plan) for (const t of s.plan.targets) { t.loot = t.loot * 2 + 999; if (!t.exact) { t.men = t.men && t.men.concat(['pink', 'hunter']); t.posted = (t.posted || []).concat(['pink']); t.waves = (t.waves || []).concat(['cav']); } if (!t.reqKnown) t.req = t.req ? null : 'timelock'; }
  for (const n of s.map.nodes) if (!n.known && n.type !== 'border') { n.type = n.type === 'town' ? 'canyon' : 'town'; n.name = 'Nowhere' + k; }
  if (s.scene) { s.scene.waves = (s.scene.waves || []).map(() => 'hunter'); if (s.scene.queue) for (const q of s.scene.queue) q.k = 'cav'; if (s.scene.cards) s.scene.cards.draw.reverse(); }
  return s;
}
{ let same = 0, diff = 0; const bad = [];
  for (let seed = 100; seed < 112; seed++) { const st = OT.newRun({ seed, gang: seed % 2 ? 'quiet' : 'random' }); let k = 0;
    while (st.phase !== 'over' && k++ < 6000) {
      const scene = st.phase === 'heist' || st.phase === 'chase';
      if (!scene || k % 15 === 0) {
        const s2 = scramble(st, k), v1 = H.view(st), v2 = H.view(s2);
        const a = JSON.stringify([H.advice(v1), H.compareTags(v1), H.intents(v1)]), b = JSON.stringify([H.advice(v2), H.compareTags(v2), H.intents(v2)]);
        if (a === b) same++; else { diff++; if (bad.length < 2) bad.push(`${st.phase}: ${a.slice(0, 160)} / ${b.slice(0, 160)}`); }
      }
      OT.apply(st, B.botAct(st, 'smart'));
    } }
  ok(diff === 0 && same > 400, `advice, job tags and intents read only the gang's view (${same} states, ${diff} changed by hidden information)${bad.length ? ': ' + bad.join(' | ') : ''}`);
  const st = OT.newRun({ seed: 3, gang: 'quiet' }); until(st, s => s.phase === 'plan'); const v = H.view(st);
  ok(v.plan.targets.every(t => t.loot === null && (t.exact || (t.posted === null && t.waves === null && t.men === null)) && (t.reqKnown || t.req === null)) && v.rng === 0 && v.map.nodes.filter(n => !n.known).every(n => n.type === '?'), 'the view hides the Marshal\'s spread, unscouted catches, the real takes, unknown places and the dice');
}

// ---------- the checklists agree with the engine over real bot runs ----------
{ const tally = { rob: [0, 0], look: [0, 0], hire: [0, 0], retain: [0, 0] }, bad = [];
  const cmp = (k, c, st, a) => { const e = H.engineCheck(st, a); if (c.ok === !e) tally[k][0]++; else { tally[k][1]++; if (bad.length < 4) bad.push(`${k}: engine "${e}" vs ${c.items.map(i => i.text).join(', ')}`); } };
  for (let seed = 1; seed <= RUNS; seed++) {
    const st = OT.newRun({ seed: 9000 + seed, gang: ['quiet', 'talk', 'hard', 'random'][seed % 4] }); let k = 0;
    while (st.phase !== 'over' && k++ < 8000) {
      const v = H.view(st), al = st.crew.filter(o => o.status === 'ok');
      if (st.phase === 'plan' && !st.event && !st.spoils) {
        for (const t of st.plan.targets) {
          for (let n = 1; n <= Math.min(5, al.length); n++) { const ids = al.slice(0, n).map(o => o.id); cmp('rob', H.robChecklist(v, t.i, ids), st, { t: 'rob', target: t.i, crew: ids }); }
          cmp('look', H.lookChecklist(v, t.i, al[0].id), st, { t: 'look', target: t.i, by: al[0].id });
        }
        cmp('rob', H.robChecklist(v, null, al.map(o => o.id)), st, { t: 'rob', target: null, crew: al.map(o => o.id) });
      }
      if (st.phase === 'town' && st.town && !st.event && !st.spoils) st.town.recruits.forEach((r, i) => cmp('hire', H.hireChecklist(v, i), st, { t: 'recruit', i }));
      if (st.phase === 'hideout' && !st.event && !st.spoils) for (const o of al) cmp('retain', H.retainChecklist(v, o.id), st, { t: 'retain', who: o.id });
      OT.apply(st, B.botAct(st, 'smart'));
    } }
  for (const k in tally) ok(tally[k][1] === 0 && tally[k][0] > 40, `the ${k} checklist agrees with the engine over ${RUNS} bot runs (${tally[k][0]} checks, ${tally[k][1]} disagree)`);
  if (bad.length) console.log(bad.join('\n'));
  ok(tally.rob[0] > 1000, `plenty of Ride in checks (${tally.rob[0]})`);
}
{ // the numbers on the checklists
  const st = OT.newRun({ seed: 77, gang: 'quiet' }); until(st, s => s.phase === 'plan'); const v = H.view(st), al = st.crew.filter(o => o.status === 'ok');
  const t = st.plan.targets.find(x => x.crewMin >= 2) || st.plan.targets[0];
  let c = H.robChecklist(v, t.i, [al[0].id]); ok(!c.ok && c.items.some(i => i.text === `✗ 1 of ${t.crewMin}–${t.crewMax} riders picked`), `Ride in, one rider: ${c.items.map(i => i.text).join(' | ')}`);
  c = H.robChecklist(v, null, []); ok(!c.ok && c.first === '✗ pick one of the three jobs', 'Ride in, no job: "✗ pick one of the three jobs"');
  st.plan.looked = [0, 1]; c = H.lookChecklist(H.view(st), 2, al[0].id); ok(!c.ok && c.items.some(i => i.text === '✗ you scouted 2 of 2 jobs: only deeper looks at those now') && !!H.engineCheck(st, { t: 'look', target: 2, by: al[0].id }), 'a third job can\'t be scouted, and the engine agrees');
  const s3 = OT.newRun({ seed: 5, gang: 'quiet' }); until(s3, s => s.phase === 'town' && !s.event && !s.spoils && s.town.recruits.length); s3.cash = 230;
  const r = s3.town.recruits[0]; c = H.hireChecklist(H.view(s3), 0); ok(!c.ok && c.items[0].text === `✗ $230 of ${H.money(r.cost)}`, `hiring short of money: "${c.items[0].text}"`);
}

// ---------- the money beats ----------
{ // a bag grabbed: the fx fires, and the words carry its value and the carried total
  const st = OT.newRun({ seed: 31, gang: 'quiet' }); until(st, s => s.phase === 'heist'); const sc = st.scene;
  const u = Sc.activeGang(sc)[0], L = sc.loot.slice().sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];
  L.open = true; L.lock = null; L.work = L.need; const loot0 = u.loot, val = L.val;
  Sc.order(st, { who: u.id, t: 'act', kind: 'grab', x: L.x, y: L.y }); let f = null, n = 0;
  while (!f && n++ < 1200 && st.scene) { const seq = sc.fxSeq || 0; Sc.step(st, 1); f = sc.fx.find(x => x.k === 'grab' && x.seq > seq && x.id === u.id); }
  const g = f && H.grabFlow(sc, f);
  ok(!!g && g.amount === Math.round(val) && Math.round(u.loot - loot0) === Math.round(val) && g.text === `+${H.money(val)}: ${u.name.split(' ')[0]} grabs a bag (${u.bags} bag${u.bags > 1 ? 's' : ''}, ${H.money(u.loot)} carried)`, `a grab: "${g && g.text}" (carried ${loot0} → ${u.loot})`);
}
{ // a bag dropped in a getaway, and picked up by the law
  const st = OT.newRun({ seed: 31, gang: 'quiet' }); until(st, s => s.phase === 'chase' && s.scene && Sc.activeGang(s.scene).some(u => u.bags > 0));
  if (st.phase === 'chase') {
    const sc = st.scene, u = Sc.activeGang(sc).find(x => x.bags > 0), each = u.loot / u.bags, seq = sc.fxSeq || 0;
    Sc.order(st, { who: u.id, t: 'drop' }); const f = sc.fx.find(x => x.k === 'drop' && x.seq > seq); const d = f && H.dropFlow(sc, f);
    ok(!!d && Math.abs(d.amount + Math.round(each)) <= 1 && d.text.startsWith(`−${H.money(Math.round(each))}: ${u.name.split(' ')[0]} drops a bag`), `a drop: "${d && d.text}"`);
    const D = sc.drops[sc.drops.length - 1], law = sc.units.find(x => x.side === 'law') || { id: 'zz', side: 'law', name: 'Deputy' }; if (!sc.units.includes(law)) sc.units.push(law); const fl = H.grabFlow(sc, { k: 'grab', id: law.id, x: D.x, y: D.y });
    ok(fl.amount === -Math.round(D.val) && /a lawman takes a dropped bag/.test(fl.text), `the law takes it: "${fl.text}"`);
  } else ok(false, 'a getaway with bags');
}
{ // the fence and the wages: the cash moves by exactly what the toasts say
  const st = OT.newRun({ seed: 9, gang: 'quiet' }); until(st, s => s.phase === 'hideout' && !s.event && !s.spoils && s.pendingLoot > 0);
  const cash0 = st.cash; OT.apply(st, { t: 'leave' }); const T = st.town, L = H.fenceFlow(H.view(st));
  ok(T.gross > 0 && L[0].amount === T.fenced && L[0].text === `+${H.money(T.fenced)} fenced at ${T.name} (the fence kept ${H.money(Math.round(T.gross * T.cut))}, ${Math.round(T.cut * 100)}%${T.greedy ? `; greedy hands took ${H.money(T.greedy)}` : ''})`, `the fence: "${L[0] && L[0].text}"`);
  ok(st.cash === Math.max(0, cash0 + T.fenced - (T.wages || 0)) && (!T.wages || L[1].text === `−${H.money(T.wages)} wages to the gang`), `the stash moves by the fence minus the wages (${cash0} → ${st.cash}${T.wages ? `; "${L[1].text}"` : ''})`);
}
{ // while you were away: the front, hires, heat
  const st = OT.newRun({ seed: 12, gang: 'quiet' }), before = H.snap(H.view(st)); OT.apply(st, B.botAct(st, 'smart'));
  const L = H.away(before, H.view(st)), moved = st.front - before.front;
  ok(L.some(l => l === `🐎 The Marshal's front moved +${moved.toFixed(2)}: now ${(OT.here(st).col - st.front).toFixed(1)} days behind you.`), `away: ${L.join(' / ')}`);
  const v2 = H.view(st); v2.marshal.force = Object.assign({}, v2.marshal.force, { pink: (v2.marshal.force.pink || 0) + 2 }); v2.heat += 8;
  const L2 = H.away(H.snap(H.view(st)), v2); ok(L2.includes('⭐ He hired 2 pinkertons.') && L2.some(l => /^🔥 Heat \d+ → \d+\.$/.test(l)), `away, hires and heat: ${L2.join(' / ')}`);
}

// ---------- intents ----------
{ const st = OT.newRun({ seed: 31, gang: 'quiet' }); until(st, s => s.phase === 'heist'); const v = H.view(st), I = H.intents(v), sc = st.scene;
  const g = sc.units.find(u => u.side === 'law' && u.route && u.st === 'calm' && !(u.watch > 0.05)); const ig = g && I.find(i => i.id === g.id);
  if (g) ok(ig && ig.to && ig.to.x === g.route[g.ri % g.route.length][0] + 0.5 && ig.to.y === g.route[g.ri % g.route.length][1] + 0.5 && /walks his round/.test(ig.text), `a guard on his round points at his next stop: "${ig && ig.text}"`);
  const law = sc.units.filter(u => u.side === 'law'); for (const u of law) u.st = 'alert';
  const I2 = H.intents(H.view(st)), gang = Sc.activeGang(sc);
  ok(law.every(u => { const it = I2.find(i => i.id === u.id), near = gang.slice().sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0]; return it && it.to && it.to.x === near.x && it.text.includes(near.name.split(' ')[0]); }), 'alerted lawmen aim at the nearest outlaw, as the bot does');
  const card = H.unitCard(H.view(st), law[0].id); ok(card && card.intent && card.lines.length >= 2, `a lawman's card has his numbers and his intent ("${card && card.intent}")`);
}

// ---------- the tour ----------
const T = H.TOUR;
ok(T.length >= 6 && T.length <= 10 && T.every(t => t.id && t.title && t.target && t.screen && t.text.length > 60 && t.text.length < 480), `the tour has ${T.length} steps, each with a screen, a title, a target and short text`);
ok(T.filter(t => t.wait).length === 1 && /Try it now/.test(T.find(t => t.wait).text), 'one step says "Try it now" and waits for the real action');
ok(['goal', 'law', 'ride', 'scout', 'crew', 'orders', 'alarm', 'cards', 'getaway', 'pay'].join() === T.map(t => t.id).join(), `the steps follow the run's loop: ${T.map(t => t.id).join(', ')}`);

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
