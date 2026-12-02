// node tests/explain.js: the game explains itself (help.js and the engine's resource events), checked without a browser.
// - the 💡 advice line in staged states: a wall or city about to be smashed (with the card, block or freeze that stops
//   it), a mech about to be disabled, the rift open (dive now, or step in), a boss coming (the swarm feeds it), a boss
//   shielded by its escort, a dead hand, a level-up, a raid shot, greed or go, the Hive's own seat;
// - advice reads only the seat's view: shuffling what the seat can't see never changes it (real bot games);
// - the Dive and card checklists agree with BL.check / BL.legal in every state of 50+ real bot games;
// - the resource events fire with the right numbers: XP (with its running total), dock repairs, the rift opening;
// - "while you were away" says what the Hive did; the status lines; the tour has its 9 steps.
const BL = require('../engine.js'), Bots = require('../bots.js'), Help = require('../help.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const D = BL.DCARDS, cardOf = (k, ring, col) => D.find(c => c.k === k && (ring == null || c.ring === ring) && (col == null || c.col === col)).id;
// a calm test state: two defenders (A is us), the Hive a bot; no bugs; we place what each test needs
function fresh() { const st = BL.newGame({ seed: 42, players: [{ name: 'A', side: 'def' }, { name: 'B', side: 'def' }, { name: 'H', side: 'hive', bot: true }] }); st.mons = []; st.fxq = []; st.hands[0] = []; st.hands[1] = []; return st; }
const bug = (st, kind, s, r, extra) => { const d = BL.BUG[kind]; const m = Object.assign({ id: st.nid++, kind, boss: false, s, r, hp: d.hp, max: d.hp, frozen: 0, curled: !!d.curl, power: 0, claw: d.claw }, extra || {}); st.mons.push(m); return m; };
const boss = (st, kind, s, r, extra) => { const d = BL.BOSS[kind]; const m = Object.assign({ id: st.nid++, kind, boss: true, s, r, hp: d.hp, max: d.hp, frozen: 0, curled: false, power: 0, claw: d.claw }, extra || {}); st.mons.push(m); return m; };
const hand = (st, ...ids) => { st.hands[0] = ids; };
const adv = (st, pid) => Help.advice(BL.view(st, pid == null ? 0 : pid), pid == null ? 0 : pid);
const top = st => adv(st)[0] || { k: null, text: '' };
const away = (st, pid) => { st.mechs.forEach(mc => { mc.s = (mc.id * 2 + 3) % 6; mc.r = 0; }); return st; };

// ---------- the advice line ----------
{ // a wall about to be smashed: the card that kills the bug
  const st = fresh(); const m = bug(st, 'razor', 1, 3); hand(st, cardOf('hit', 3, 0), cardOf('wing', null, 0));
  const a = top(st); ok(a.k === 'wall' && a.text === 'The Razorback in the red Shallows smashes the Saltmere wall next turn: your Red Strike Wing kills it (2 health)' && a.mon === m.id, `wall threat, a card kills it: "${a.text}"`);
}
{ // ...no card kills it, but a mech can step in and block it
  const st = fresh(); bug(st, 'razor', 1, 3); hand(st, cardOf('hit', 3, 0));
  const a = top(st); ok(a.k === 'wall' && a.text === 'The Razorback in the red Shallows smashes the Saltmere wall next turn: step Anvil into its space to block it', `wall threat, block it: "${a.text}"`);
}
{ // ...nothing stops it: say what would
  const st = fresh(); away(st); bug(st, 'razor', 1, 3); hand(st, cardOf('hit', 1, 2));
  const a = top(st); ok(a.k === 'wall' && /nothing in hand reaches it \(a Red Shore Battery or Red Strike Wing would/.test(a.text), `wall threat, nothing in reach: "${a.text}"`);
}
{ // Flash Freeze holds it
  const st = fresh(); away(st); bug(st, 'razor', 1, 3); hand(st, cardOf('freeze'));
  const a = top(st); ok(a.k === 'wall' && /: Flash Freeze holds it for a turn$/.test(a.text), `wall threat, freeze it: "${a.text}"`);
}
{ // a city about to fall outranks a wall
  const st = fresh(); away(st); st.walls[1] = 0; st.cities[1] = 1; bug(st, 'crawler', 1, 3); bug(st, 'razor', 4, 3); hand(st, cardOf('hit', 3, 0), cardOf('hit', 3, 2));
  const A = adv(st); ok(A[0].k === 'city' && A[0].text === 'The Crawler in the red Shallows smashes Saltmere (it would fall) next turn: your Red Shore Battery kills it' && A[1].k === 'wall', `city threat first: "${A[0].text}"`);
}
{ // a flyer goes over the wall
  const st = fresh(); away(st); bug(st, 'dart', 0, 2); hand(st, cardOf('hit', 2, 0));
  const a = top(st); ok(a.k === 'city' && a.text === 'The Dartwing in the red Shelf smashes Port Halden next turn: your Red Railgun kills it', `a flyer: "${a.text}"`);
}
{ // a mech about to be disabled
  const st = fresh(); st.mechs[1].armor = 1; const m = bug(st, 'shell', 2, 3); hand(st);
  const a = adv(st).find(x => x.k === 'mech'); ok(!!a && a.text === 'Kestrel takes 1 next turn with 1 armour: step it out of reach' && a.mech === 1, `a mech in danger: "${a && a.text}"`); void m;
}
{ // the rift: dive now
  const st = fresh(); st.breach = 1; st.mechs[1].r = 1; hand(st);
  const a = top(st); ok(a.k === 'dive' && a.text === 'The rift is open: Kestrel can dive now (tap it, then 🌀 Dive) and strike the Mother' && a.mech === 1, `dive now: "${a.text}"`);
}
{ // the rift: step in to dive next turn
  const st = fresh(); st.breach = 1; hand(st);
  const a = top(st); ok(a.k === 'rift' && a.text === 'The rift is open: step Kestrel into the Green Trench and it can dive next turn', `step in: "${a.text}"`);
}
{ // a boss coming: the swarm feeds it
  const st = fresh(); hand(st); for (let i = 0; i < 9; i++) bug(st, 'crawler', i % 6, 0);
  const id = st.hive.deck.find(i => st.hc[i].k === 'boss'); st.hive.deck.splice(st.hive.deck.indexOf(id), 1); st.hive.incoming = [{ id, due: 99 }];
  const nm = BL.BOSS[st.hc[id].boss].short, a = adv(st).find(x => x.k === 'power');
  ok(!!a && a.text === `${nm} rises next Hive turn: 9 bugs up = +2 power. Kill 2 and it rises with +1`, `boss coming: "${a && a.text}"`);
}
{ // a boss shielded by its escort
  const st = fresh(); away(st); boss(st, 'tide', 3, 2); bug(st, 'crawler', 3, 2); hand(st, cardOf('wing', null, 1));
  const a = adv(st).find(x => x.k === 'shield'); ok(!!a && a.text === 'Vorrak (5 health) is shielded by 1 escort in the green Shelf: kill it, or send a mech into its space to brawl', `shielded boss: "${a && a.text}"`);
  st.mons = st.mons.filter(m => m.boss); const b = adv(st).find(x => x.k === 'boss'); ok(!!b && b.text === 'Vorrak has 5 health: your Green Strike Wing hits it for 2', `open boss: "${b && b.text}"`);
}
{ // nothing in hand has a target
  const st = fresh(); hand(st, cardOf('rebuild'), cardOf('foam')); st.fort = [1, 1, 1, 1, 1, 1];
  const a = top(st); ok(a.k === 'discard' && a.text === 'None of your cards has a target now: Discard & draw swaps one (once a turn)', `dead hand: "${a.text}"`);
  const st2 = fresh(); hand(st2); ok(top(st2).k === 'order' && /Anvil has no order yet/.test(top(st2).text), `idle mechs: "${top(st2).text}"`);
  st2.used = { m0: true, m1: true, m2: true }; ok(top(st2).k === 'end' && /^Done\? End turn: the bugs move, then the Hive plays 2 cards$/.test(top(st2).text), `the last word: "${top(st2).text}"`);
}
{ // a level-up, a raid shot, greed or go
  const st = fresh(); st.pendingLevel = [{ mech: 2, level: 1, offer: ['sword', 'pods', 'shield'] }]; st.turn.step = 'level';
  ok(top(st).k === 'level' && top(st).text === 'Lantern reached level 1: pick one piece of gear below (it keeps it all game)', `level: "${top(st).text}"`);
  let r = fresh(); r.breach = 1; r.mechs[0].s = 0; r.mechs[0].r = 0; hand(r);
  r = BL.apply(r, 0, { t: 'pilot', mech: 0, kind: 'dive' }); r = BL.apply(r, 2, { t: 'defend', d: 'brood' });
  ok(top(r).k === 'raid' && top(r).text === 'Round 1 of 4: strike the Red claw for 3: that breaks it', `raid shot: "${top(r).text}"`);
  r.hands[0] = [cardOf('plasma')]; r.mother.wp[0].plates = 3; r.mother.wp[1].plates = 3; r.mother.wp[2].plates = 3;
  ok(top(r).text === 'Round 1 of 4: strike the Red claw with Plasma Blast for 5: that breaks it', `raid shot with a card (3 plates and 1 health: a plain strike of 3 isn't enough): "${top(r).text}"`);
  r.mother.wp.forEach(w => { w.plates = 2; }); ok(top(r).text === 'Round 1 of 4: strike the Red claw for 3: that breaks it', 'a plain strike that breaks it keeps the card for later');
  r.mother.wp.forEach(w => { w.plates = 3; });
  r.hands[0] = []; r = BL.apply(r, 0, { t: 'shot', part: 'wp0' });
  ok(r.turn.step === 'raidGo' && top(r).k === 'greed' && top(r).text === 'Way out at 1, Anvil has 5 armour: one more shot is safe (her claw hits for 2)', `greed: "${top(r).text}"`);
  r.mechs[0].armor = 2; ok(top(r).text === 'Her claw (2) could disable Anvil (2 armour): shoot back up now (+3 XP, and her damage stays)', `go: "${top(r).text}"`);
  const g = Help.greedOptions(BL.view(r, 0)); ok(/^About 3 damage\. Then she answers \(her claw hits for 2\) and the way out goes to 2\.$/.test(g.stayText) && /^Now, with 2 armour: \+3 XP, and her damage stays for the next raid\.$/.test(g.goText), 'the greed-or-go choices carry their numbers');
}
{ // the Hive's seat, and waiting
  const st = BL.newGame({ seed: 5, players: [{ name: 'D', side: 'def', bot: true }, { name: 'H', side: 'hive' }] });
  let g = st; while (BL.actor(g) !== 1) g = BL.apply(g, BL.actor(g), Bots.botAction(g, BL.actor(g)));
  const a = adv(g, 1)[0]; ok(a && (a.k === 'play' || a.k === 'evolve' || a.k === 'boss') && a.text.length > 10, `the Hive seat: "${a && a.text}"`);
  ok(adv(g, 0)[0].k === 'wait', 'a defender waiting is told what to look at');
}

// ---------- only what the seat can see ----------
{ let same = 0, diff = 0; const bad = [];
  for (const seed of [8, 18, 28]) {
    let st = BL.newGame({ seed, players: [{ name: 'A', side: 'def', bot: true }, { name: 'B', side: 'def', bot: true }] }), k = 0;
    while (st.phase === 'play' && k++ < 900) {
      const a = BL.actor(st), side = st.players[a].side, s2 = JSON.parse(JSON.stringify(st));
      // scramble what this seat can't see: the decks' order, the Hive's hand, the boss pool, the secret raid defence;
      // for the Hive, the defenders' hands
      s2.deck.reverse(); s2.hive.deck.reverse(); s2.hive.bossPool.reverse();
      if (side === 'def') { const h = s2.hive.hand, d = s2.hive.deck; if (h.length && d.length) { const x = h[0]; h[0] = d[0]; d[0] = x; } if (s2.raid && s2.raid.def) s2.raid.def = s2.raid.def === 'claw' ? 'seal' : 'claw'; }
      else for (const pid in s2.hands) { const h = s2.hands[pid]; if (h.length && s2.deck.length) { const x = h[0]; h[0] = s2.deck[0]; s2.deck[0] = x; } }
      const t1 = JSON.stringify(Help.advice(BL.view(st, a), a)), t2 = JSON.stringify(Help.advice(BL.view(s2, a), a));
      if (t1 === t2) same++; else { diff++; if (bad.length < 2) bad.push(t1.slice(0, 120) + ' / ' + t2.slice(0, 120)); }
      st = BL.apply(st, a, Bots.botAction(st, a));
    }
  }
  ok(diff === 0 && same > 500, `advice reads only the seat's view (${same} states${diff ? `, ${diff} changed: ${bad.join(' | ')}` : ''})`);
  // every advice line is short enough for one or two lines under the board
  let longest = ''; for (const seed of [2, 12]) { let st = BL.newGame({ seed, players: [{ name: 'A', side: 'def', bot: true }] }), k = 0; while (st.phase === 'play' && k++ < 1200) { const a = BL.actor(st); for (const x of Help.advice(BL.view(st, a), a)) if (x.text.length > longest.length) longest = x.text; st = BL.apply(st, a, Bots.botAction(st, a)); } }
  ok(longest.length <= 170, `advice lines stay short (longest ${longest.length}: "${longest}")`);
}

// ---------- the checklists agree with the rules over 50+ real games ----------
{ let dA = 0, dD = 0, cA = 0, cD = 0, games = 0; const bad = [];
  for (let seed = 100; seed < 152; seed++) {
    const n = 1 + (seed % 4); let st = BL.newGame({ seed, diff: ['easy', 'normal', 'hard'][seed % 3], players: Array.from({ length: n }, (_, i) => ({ name: 'D' + i, side: 'def', bot: true })) }), k = 0; games++;
    while (st.phase === 'play' && k++ < 700) {
      const a = BL.actor(st);
      if (st.players[a].side === 'def' && st.turn.step === 'act' && k % 2 === 0) {
        const v = BL.view(st, a), L = BL.legal(st, a);
        for (const mc of st.mechs) { const c = Help.diveChecklist(v, a, mc.id), e = BL.check(st, a, { t: 'pilot', mech: mc.id, kind: 'dive' }); if (c.ok === !e) dA++; else { dD++; if (bad.length < 3) bad.push(`dive ${e} vs ${c.items.map(i => i.text)}`); } }
        for (const id of st.hands[a]) {
          const c = Help.cardChecklist(v, a, id), opt = L.find(x => x.t === 'play' && Help.sameCard(x.card, id));
          const rules = !!opt && !BL.check(st, a, Object.assign({}, opt, { card: id })); // (no option: the rules refuse every play of it)
          if (c.ok === rules) cA++; else { cD++; if (bad.length < 6) bad.push(`${D[id].name}: rules ${rules} vs ${c.items.map(i => i.text)}`); }
        }
      }
      st = BL.apply(st, a, Bots.botAction(st, a));
    }
  }
  ok(dD === 0 && dA > 3000, `the Dive checklist agrees with BL.check (${dA} checks over ${games} games${dD ? `; ${dD} disagree: ${bad.join(' / ')}` : ''})`);
  ok(cD === 0 && cA > 3000, `the card checklists agree with the rules (${cA} checks${cD ? `; ${cD} disagree: ${bad.join(' / ')}` : ''})`);
}
{ // the Dive checklist's items and numbers
  const st = fresh(); st.breach = 0; st.mechs[0].r = 2; st.mechs[0].armor = 1; bug(st, 'crawler', 0, 2); st.used = { m0: true };
  const c = Help.diveChecklist(BL.view(st, 0), 0, 0), T = c.items.map(i => i.text);
  ok(!c.ok && T.join('|') === '✓ your turn for orders|✗ the rift is shut: beat a boss to open it|✗ its order is used this turn|✗ in the Shelf: dive from the Deep or Trench (1 ring further in)|✗ 1 armour (needs 2)|✗ 1 bug in its space: clear it first', `the Dive checklist: ${T.join(' | ')}`);
  st.breach = 2; st.mechs[0].r = 1; st.mechs[0].armor = 4; st.mons = []; st.used = {};
  const c2 = Help.diveChecklist(BL.view(st, 0), 0, 0); ok(c2.ok && c2.items.some(i => i.text === '✓ the rift is open (2 dives ready)') && !BL.check(st, 0, { t: 'pilot', mech: 0, kind: 'dive' }), 'all ticked: the rules agree it can dive');
  const c3 = Help.cardChecklist(BL.view(st, 0), 0, cardOf('hit', 2, 0)); ok(!c3.ok && c3.first === '✗ no red bug in the Shelf or on the Coast', `a card with no target: "${c3.first}"`);
  boss(st, 'brood', 0, 2); bug(st, 'crawler', 0, 2); const c4 = Help.cardChecklist(BL.view(st, 0), 0, cardOf('hit', 2, 0)); ok(c4.ok && c4.items[1].text === '✓ 1 bug in reach', 'the escort is in reach, its boss is not');
  st.mons = st.mons.filter(m => m.boss); const c5 = Help.cardChecklist(BL.view(st, 0), 0, cardOf('hit', 2, 0)); ok(c5.ok, 'an unescorted boss is in reach');
}

// ---------- the resource events ----------
{ // XP: each gain is an event with the mech, the amount and the running total
  let st = fresh(); const m = bug(st, 'crawler', 0, 3); hand(st); st.fxq = [];
  st = BL.apply(st, 0, { t: 'pilot', mech: 0, kind: 'brawl', mon: m.id });
  const xs = st.fxq.filter(f => f.kind === 'xp');
  ok(xs.length === 2 && xs[0].mech === 0 && xs[0].n === 1 && xs[0].xp === 1 && xs[1].n === 1 && xs[1].xp === 2 && st.mechs[0].xp === 2, `a brawl that kills: +1 XP (damage) then +1 XP (kill), total 2 (${xs.map(f => `+${f.n}=${f.xp}`).join(', ')})`);
  ok(xs.every(f => Object.values(f).every(x => x !== undefined)), 'the XP events have no undefined fields');
  // a boss kill: +4 for the kill, the rift opens (n = dives ready)
  let b = fresh(); const B = boss(b, 'brood', 0, 3, { hp: 2 }); hand(b); b.fxq = [];
  b = BL.apply(b, 0, { t: 'pilot', mech: 0, kind: 'brawl', mon: B.id });
  const bx = b.fxq.filter(f => f.kind === 'xp'), br = b.fxq.find(f => f.kind === 'breach');
  ok(bx.map(f => f.n).join() === '2,4' && bx[1].xp === 6 && b.mechs[0].xp === 6, `a boss kill: +2 damage, +4 kill = 6 XP (${bx.map(f => f.n)})`);
  ok(br && br.n === 1 && b.breach === 1, 'the rift opens: the breach event says 1 dive ready');
  ok(b.fxq.findIndex(f => f.kind === 'level') > b.fxq.findIndex(f => f.kind === 'xp' && f.xp === 6), 'the XP event comes before the level-up it causes');
  // dock crews: a hurt mech on the Coast in front of a standing city repairs 1 at the start of the turn
  let d = fresh(); d.mechs[1].s = 3; d.mechs[1].r = 4; d.mechs[1].armor = 2; hand(d); d.fxq = [];
  d = BL.apply(d, 0, { t: 'end' }); let g = 0; while (d.turn.side !== 'def' && g++ < 50) { const a = BL.actor(d); d = BL.apply(d, a, Bots.botAction(d, a)); }
  const rp = d.fxq.find(f => f.kind === 'repair' && f.mech === 1);
  ok(rp && rp.n === 1 && rp.how === 'dock' && d.mechs[1].armor >= 3 - 1, `dock crews repair +1 (${rp && JSON.stringify(rp)})`);
  // raid XP: +3 for coming home
  let r = fresh(); r.breach = 1; r.mechs[2].s = 4; r.mechs[2].r = 1; hand(r);
  r = BL.apply(r, 0, { t: 'pilot', mech: 2, kind: 'dive' }); r = BL.apply(r, 2, { t: 'defend', d: 'harden' }); r = BL.apply(r, 0, { t: 'shot', part: 'wp1' }); const x0 = r.mechs[2].xp, s0 = r.fx.seq;
  r = BL.apply(r, 0, { t: 'rise' }); const rx = r.fxq.filter(f => f.seq > s0 && f.kind === 'xp');
  ok(rx.length === 1 && rx[0].n === 3 && rx[0].xp === x0 + 3, 'shooting back up: +3 XP');
}

// ---------- while you were away ----------
{ let st = fresh(); away(st); st.mechs[1].armor = 4; st.mechs[1].s = 4; st.mechs[1].r = 2; bug(st, 'razor', 1, 3); st.walls[3] = 0; bug(st, 'crawler', 3, 3); bug(st, 'shell', 4, 2); hand(st);
  const seq0 = st.fx.seq; st = BL.apply(st, 0, { t: 'end' }); let g = 0; while (!(st.turn.side === 'def' && st.turn.pid === 0) && g++ < 60) { const a = BL.actor(st); st = BL.apply(st, a, Bots.botAction(st, a)); }
  const v = BL.view(st, 0), fx = v.fxq.filter(f => f.seq > seq0 && !(f.kind === 'turn' && f.pid === 0)), L = Help.away(fx, v, 0);
  ok(L.includes('🧱 The Saltmere wall fell') && L.includes('🔥 Corran Bay was hit: one more hit and it falls') && L.some(l => /^🦾 Kestrel took 1 damage \(\d\/4 armour left\)$/.test(l)) && L.some(l => /^🐜 \d+ new bugs? came up/.test(l)), `the summary: ${L.join(' / ')}`);
  ok(L.indexOf('🔥 Corran Bay was hit: one more hit and it falls') < L.indexOf('🧱 The Saltmere wall fell'), 'cities first');
  ok(Help.away([], v, 0).length === 0, 'a quiet turn says nothing');
}

// ---------- status lines ----------
{ const st = fresh(); bug(st, 'shell', 0, 3); st.mechs[0].armor = 1; const v = BL.view(st, 0);
  ok(Help.mechStatus(v, 0).text === '⚠ takes 1 next Hive turn with 1 armour: it would be disabled' && Help.mechStatus(v, 0).level === 'danger', `mech in danger: "${Help.mechStatus(v, 0).text}"`);
  ok(Help.mechStatus(v, 1).text === '⚙ ready for an order · 4/4 armour · XP 0/6', `mech ready: "${Help.mechStatus(v, 1).text}"`);
  st.walls[2] = 0; st.cities[2] = 1; const ss = Help.sectorStatus(BL.view(st, 0), 2);
  ok(ss.wall.text === '🧱 wall down: bugs walk through to the city' && ss.city.text === '🏙 Greywick: hit once, one more hit and it falls', `sector status: ${ss.wall.text} / ${ss.city.text}`);
}

// ---------- the tour ----------
ok(Help.TOUR.length === 9 && Help.TOUR.every(t => t.id && t.title && t.target && t.text.length > 60 && t.text.length < 420), 'the tour has 9 steps, each with a title, a target and a short text');
ok(Help.TOUR.map(t => t.id).join() === 'goal,intents,cards,try,mechs,xp,boss,dive,advice', `the steps in DESIGN.md's order: ${Help.TOUR.map(t => t.id).join(', ')}`);
ok(Help.TOUR.filter(t => t.wait === 'act').length === 1 && Help.TOUR.find(t => t.wait === 'act').title === 'Try it now', 'one step waits for the real action ("Try it now")');

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
