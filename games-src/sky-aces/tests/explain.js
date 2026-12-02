// node tests/explain.js [games]: the game explains itself (help.js), checked without a browser.
// - the 💡 advice line in staged states (on the ground, a target in reach, out of Bursts, a tail attack, a bombing run,
//   a dogfight, a head-on reply, someone else's turn), with its numbers;
// - no peeking: the enemy's unspotted targets, which enemy flak guns are real, other pilots' cards, the decks and the
//   dice seed are shuffled, and the seat's view, the advice, the choices and the intents must not change; the bots
//   don't peek either (SA.botAction gives the same move with the other side's hidden things shuffled);
// - every checklist (take off; fly, land and bomb on every square near each plane) agrees with the rules over real
//   all-bot games (default 60), and a bombing run the checklist allows really bombs;
// - the resource flows (cards on take-off, targets spotted and bombed, victories, cards spent) carry the right numbers;
// - intents come from the bots' own move picker and read "Next <squadron> turn:"; "while you were away"; the tour.
const SA = require('../engine.js'), H = require('../help.js');
const NG = +process.argv[2] || 60;
let pass = 0, fail = 0; const VERBOSE = process.env.VERBOSE !== '0';
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const info = m => console.log('     ' + m);
const G = (seed, first) => SA.newGame({ seed, first: first == null ? 0 : first, players: [{ name: 'Rosa' }, { name: 'Bot', bot: true }] });
const actor = s => s.step === 'fight' && s.fight ? s.fight.waiting : s.turn;
const adv = (st, pid) => { H.clearCache(); return H.advice(H.view(st, pid), pid); };
const clear = st => { for (const p of st.planes) if (p.state !== 'down') { p.state = 'ground'; } };
const mk = (st, id, o) => Object.assign(st.planes[id], o);
// move every plane far out of the way (parked on its own airfield) so a staged scene has only what it needs
function park(st) { for (const p of st.planes) { const c = SA.landingCells(SA.SQUADRONS[p.sq])[p.id % 3]; Object.assign(p, { x: c[0], y: c[1], state: 'ground', hand: [], fought: false, crossed: false }); } }
function bots(st, pred, cap) { let k = 0; while (st.phase === 'play' && !pred(st) && k++ < (cap || 2000)) { const a = actor(st); st = SA.apply(st, a, SA.botAction(st, a)); } return st; }

// ---------- the advice line, staged ----------
{ // the very first turn: everything on the airfield
  const st = G(5); const a = adv(st, 0)[0];
  ok(a.k === 'launch' && a.text === 'Your planes are on the airfield. Tap Take off: each goes up with 4 cards (Bursts shoot and bomb; Roll Out and Loop dodge).', `start, all on the ground: "${a.text}"`);
}
{ // a spotted enemy factory 4 squares from a plane with Bursts
  const st = G(5); park(st); st.step = 'start';
  mk(st, 0, { state: 'air', x: 9, y: 5, face: 1, hand: ['B2', 'B4', 'R', 'L'], crossed: true });
  const t = st.targets.find(t => t.side === 1); t.seen = true; const dx = Math.min(14, 9 + 4) ; Object.assign(t, { x: dx, y: 5 });
  const a = adv(st, 0)[0];
  ok(a.k === 'bomb' && a.text === `The enemy ${t.kind} at ${SA.sqName(t.x, t.y)} is 4 squares from Falcons 1. Roll, then end right on it with a Burst to bomb it.` && a.cell[0] === t.x, `start, a spotted target in reach: "${a.text}"`);
}
{ // a plane out of Bursts that has crossed No Man's Land: fly home, with the distance
  const st = G(5); park(st); st.step = 'start';
  mk(st, 0, { state: 'air', x: 6, y: 4, face: 3, hand: ['R'], crossed: true });
  const free = SA.landingCells(SA.SQUADRONS[0]).filter(([x, y]) => !SA.planeAt(st, x, y, 0)), d = Math.min(...free.map(([x, y]) => Math.abs(x - 6) + Math.abs(y - 4)));
  const a = adv(st, 0).find(x => x.k === 'home');
  ok(!!a && a.text === `Falcons 1 has no Burst cards left: fly it home and land to rearm (${d} squares to your airfield).` && a.pri >= 85, `start, out of Bursts: "${a && a.text}"`);
  mk(st, 0, { crossed: false }); const b = adv(st, 0).find(x => x.k === 'home');
  ok(!!b && /cross No Man's Land or fight first, then land at home to rearm/.test(b.text), `not allowed to land yet says why: "${b && b.text}"`);
  const ps = H.planeStatus(H.view(st, 0), 0, 0); ok(ps.level === 'danger' && /Falcons 1 · facing west · 1 card: no Burst · Roll Out · ⚠ no Burst left/.test(ps.text), `its status line: "${ps.text}"`);
}
{ // the move step: a tail attack is on; the odds in the line are the bots' own
  let st = G(5); park(st);
  mk(st, 0, { state: 'air', x: 5, y: 5, face: 1, hand: ['B1', 'B3', 'R', 'L'] });
  mk(st, 6, { state: 'air', x: 9, y: 5, face: 1, hand: ['B2', 'R', 'L'] });
  Object.assign(st, { step: 'move', dice: [3, 6], used: [false, false], toMove: [0] });
  const a = adv(st, 0)[0], odds = SA.attackOdds(st.planes[0], 'tail', 3);
  ok(a.k === 'attack' && a.text === `With the 3, Falcons 1 can get on the tail of Ravens 1: any Burst hits unless they hold a Loop: ${Math.round(odds.win * 100)}% they don't (they have 3 cards).`, `move, a tail attack: "${a.text}"`);
  ok(a.dest.x === 8 && a.dest.y === 5 && SA.isLegal(st, 0, { t: 'fly', p: 0, d: a.die, path: a.dest.path }), 'the suggested flight is legal and ends behind the enemy');
  const after = SA.apply(st, 0, { t: 'fly', p: 0, d: a.die, path: a.dest.path });
  ok(after.step === 'fight' && after.fight.kind === 'tail', 'and flying it starts a tail attack');
  const ch = H.choices(H.view(st, 0), 0, 0);
  ok(ch.length >= 2 && new Set(ch.map(c => c.k)).size === ch.length && ch.every(c => c.text && c.trade), `the choices side by side: ${ch.map(c => `${c.k}: ${c.text} (${c.trade})`).join(' | ')}`);
  ok(ch.every(c => SA.isLegal(st, 0, c.dest.turn ? { t: 'fly', p: 0, d: c.die, path: c.dest.path, face: c.dest.face } : { t: 'fly', p: 0, d: c.die, path: c.dest.path })), 'every choice is a legal flight');
  // a fight: the side shot
  const s2 = JSON.parse(JSON.stringify(st)); Object.assign(s2, { step: 'fight', fight: { a: 0, d: 6, kind: 'side', step: 'shoot', waiting: 0 } });
  const f = adv(s2, 0)[0], o2 = SA.attackOdds(st.planes[0], 'side', 3);
  ok(f.k === 'shoot' && f.text === `Side shot on Ravens 1: fire your lowest Burst (1). It hits unless they hold a Roll Out: ${Math.round(o2.win * 100)}% they don't.`, `fight, a side shot: "${f.text}"`);
  // a head-on reply: beat it if you can
  const s3 = JSON.parse(JSON.stringify(st)); s3.planes[6].hand = ['B2', 'B4']; s3.planes[0].hand = ['B3', 'B4', 'B5'];
  Object.assign(s3, { step: 'fight', fight: { a: 6, d: 0, kind: 'head', step: 'head', bid: 4, waiting: 0 } });
  const r = adv(s3, 0)[0]; ok(r.k === 'reply' && r.text === 'They fired a Burst 4. Beat it with your Burst 5 and Ravens 1 goes down.', `fight, head-on reply: "${r.text}"`);
}
{ // a bombing run: the top line, and flying it really bombs
  let st = G(5); park(st);
  mk(st, 0, { state: 'air', x: 9, y: 2, face: 1, hand: ['B2', 'B5'], crossed: true });
  const t = st.targets.find(t => t.side === 1); t.seen = true; Object.assign(t, { x: 11, y: 4 });
  for (const o of st.targets.filter(o => o.side === 1 && o !== t)) if (Math.abs(o.x - 11) + Math.abs(o.y - 4) < 2) Object.assign(o, { x: 14, y: 11 });
  Object.assign(st, { step: 'move', dice: [4, 1], used: [false, false], toMove: [0] });
  const a = adv(st, 0)[0];
  ok(a.k === 'bomb' && a.text === `With the 4, Falcons 1 can bomb the ${t.kind} at L5: uses your Burst 2; 2 enemy targets left after it.`, `move, a bombing run: "${a.text}"`);
  const after = SA.apply(st, 0, { t: 'fly', p: 0, d: a.die, path: a.dest.path });
  ok(after.targets[t.id].dead && after.bombed[0] === 1, 'flying it bombs the target');
  const c = H.flyChecklist(H.view(st, 0), 0, 0, 11, 4); ok(c.ok && c.kind === 'bomb' && c.items.map(i => i.text).join(' | ') === '✓ your flight | ✓ Falcons 1 still has its flight | ✓ L5 is clear | ✓ 4 squares away: a die of 4 reaches (your dice: 1 and 4) | ✓ a Burst to drop (Burst 2)', `its checklist: ${c.items.map(i => i.text).join(' | ')}`);
  st.planes[0].hand = ['R']; const c2 = H.flyChecklist(H.view(st, 0), 0, 0, 11, 4);
  ok(!c2.ok && c2.missing.join() === 'burst' && c2.first === '✗ no Burst card left to drop', `with no Burst: "${c2.first}"`);
  const c3 = H.flyChecklist(H.view(st, 0), 0, 0, 15, 11); ok(!c3.ok && c3.first === '✗ 15 squares away: your dice are 1 and 4', `too far: "${c3.first}"`);
}
{ // someone else's turn: wait and watch, and what the enemy may do next
  const st = bots(G(21), s => s.round >= 3 && s.turn === 1 && s.step === 'move');
  const a = adv(st, 0); ok(a.length === 1 && a[0].k === 'wait' && /^Bot is flying\. Tap an enemy plane to see what it may do next\.$/.test(a[0].text), `another pilot's turn: "${a.map(x => x.text).join(' | ')}"`);
}

// ---------- no peeking ----------
function shuffleHidden(st, pid, rnd) {
  const s = JSON.parse(JSON.stringify(st)), side = s.players[pid].side;
  const deck = SA.DECK, pick = () => deck[Math.floor(rnd() * deck.length)];
  for (const p of s.planes) if (!s.players[pid].sq.includes(p.sq)) p.hand = p.hand.map(pick);
  for (const q of s.sq) { q.deck = q.deck.map(pick); q.discard = q.discard.map(pick); if (SA.SQUADRONS[q.id].side !== side) for (const a of q.aa) if (!a.shown) a.hit = rnd() < 0.5; }
  s.seed = Math.floor(rnd() * 1e9);
  // the unspotted enemy targets: anywhere on enemy ground nobody on this side has seen
  const m = s.scout[side], used = new Set(s.targets.filter(t => !(t.side !== side && !t.seen && !t.dead)).map(t => t.x + ',' + t.y));
  for (const t of s.targets) if (t.side !== side && !t.seen && !t.dead) {
    const cells = []; for (let y = 0; y < SA.H; y++) for (let x = 0; x < SA.W; x++) if (m[y * SA.W + x] === '0' && !used.has(x + ',' + y) && (t.side === 0 ? x < 7 : x > 8)) cells.push([x, y]);
    if (!cells.length) continue; const c = cells[Math.floor(rnd() * cells.length)]; t.x = c[0]; t.y = c[1]; t.kind = rnd() < 0.5 ? 'bridge' : 'factory'; used.add(c.join(','));
  }
  return s;
}
{
  let rs = 99; const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x80000000; };
  let checked = 0, same = 0, botSame = 0, botN = 0, intentsN = 0;
  for (let g = 0; g < 12; g++) {
    let st = G(1000 + g, g % 2);
    for (let k = 0; k < 400 && st.phase === 'play'; k++) {
      const a = actor(st);
      if (k % 4 === 0) for (const pid of [0, 1]) {
        const s2 = shuffleHidden(st, pid, rnd);
        const v1 = JSON.stringify(H.view(st, pid)), v2 = JSON.stringify(H.view(s2, pid));
        H.clearCache(); const a1 = JSON.stringify(H.advice(H.view(st, pid), pid)), i1 = JSON.stringify(H.intents(H.view(st, pid), pid)), c1 = st.step === 'move' && st.turn === pid ? JSON.stringify(st.toMove.map(id => H.choices(H.view(st, pid), pid, id))) : '';
        H.clearCache(); const a2 = JSON.stringify(H.advice(H.view(s2, pid), pid)), i2 = JSON.stringify(H.intents(H.view(s2, pid), pid)), c2 = st.step === 'move' && st.turn === pid ? JSON.stringify(s2.toMove.map(id => H.choices(H.view(s2, pid), pid, id))) : '';
        checked++; if (v1 === v2 && a1 === a2 && i1 === i2 && c1 === c2) same++; else if (checked - same < 3) info(`differs at game ${g} action ${k} seat ${pid}: view ${v1 === v2} advice ${a1 === a2} intents ${i1 === i2} choices ${c1 === c2}`);
        intentsN += JSON.parse(i1).length;
      }
      // the bot to move: the other side's hidden things shuffled, the same move
      if (k % 2 === 0) { const s3 = shuffleHidden(st, a, rnd); botN++; if (JSON.stringify(SA.botAction(st, a)) === JSON.stringify(SA.botAction(s3, a))) botSame++; else if (botN - botSame < 3) info(`bot peeks at game ${g} action ${k}`); }
      st = SA.apply(st, a, SA.botAction(st, a));
    }
  }
  ok(checked > 400 && same === checked, `no-peek: the view, the advice, the choices and the intents are the same with the hidden things shuffled (${same}/${checked} states, ${intentsN} intents)`);
  ok(botN > 400 && botSame === botN, `no-peek: the bots make the same move with the other side's hidden things shuffled (${botSame}/${botN})`);
  const v = H.view(G(7), 0); ok(v.targets.filter(t => t.side === 1).every(t => t.x === -1 && t.kind === null) && v.sq[2].aa.every(a => a.hit === null) && v.sq[0].aa.every(a => a.hit !== null) && v.seed === 0, 'the view hides the enemy targets and which enemy guns are real, keeps your own guns, drops the seed');
}

// ---------- checklists agree with the rules over real games ----------
{
  let flakDown = 0, launchN = 0, launchBad = 0, flyN = 0, flyBad = 0, okN = 0, landOk = 0, bombOk = 0, bombHit = 0, kinds = {}, bad = [];
  for (let g = 0; g < NG; g++) {
    let st = G(5000 + g, g % 2);
    for (let k = 0; k < 600 && st.phase === 'play'; k++) {
      const a = actor(st);
      if (st.step === 'start') for (const pid of [0, 1]) for (const s of [0, 1, 2, 3]) {
        H.clearCache(); const c = H.launchChecklist(H.view(st, pid), pid, s), truth = SA.legal(st, pid).some(x => x.t === 'launch' && st.planes[x.p].sq === s);
        launchN++; if (c.ok !== truth) { launchBad++; if (bad.length < 4) bad.push(`launch g${g} k${k} pid${pid} sq${s}: ${c.ok} vs ${truth} ${c.items.map(i => i.text).join(' | ')}`); }
      }
      if (st.step === 'move' && k % 2 === 0) {
        const pid = st.turn, L = SA.legal(st, pid).filter(x => x.t === 'fly');
        H.clearCache(); const v = H.view(st, pid);
        for (const p of st.planes.filter(q => q.state === 'air' && st.players[pid].sq.includes(q.sq))) {
          for (let y = 0; y < SA.H; y++) for (let x = 0; x < SA.W; x++) {
            if (Math.abs(x - p.x) + Math.abs(y - p.y) > 7) continue;
            const c = H.flyChecklist(v, pid, p.id, x, y);
            const ends = L.filter(o => o.p === p.id && o.path[o.path.length - 1][0] === x && o.path[o.path.length - 1][1] === y);
            const land = o => { const r = SA.validRoute(st, p, st.dice[o.d], o.path, o.face); return !!(r && r.land); };
            const truth = c.kind === 'land' ? ends.some(land) : c.kind === 'bomb' ? ends.some(o => !land(o)) && SA.bursts(p).length > 0 : ends.length > 0;
            flyN++; kinds[c.kind] = (kinds[c.kind] || 0) + 1; if (c.ok) okN++;
            if (c.ok !== truth) { flyBad++; if (bad.length < 8) bad.push(`${c.kind} g${g} k${k} plane ${p.id} → ${SA.sqName(x, y)}: checklist ${c.ok}, rules ${truth}: ${c.items.map(i => i.text).join(' | ')}`); }
            if (c.ok && c.kind === 'land') landOk++;
            if (c.ok && c.kind === 'bomb') { bombOk++; const o = ends.find(o => !land(o)); const after = SA.apply(st, pid, o); const t = st.targets.find(t => t.x === x && t.y === y && t.side !== SA.sideOf(p)); if (after.targets[t.id].dead) bombHit++; else if (after.planes[p.id].state === 'down') flakDown++; }
          }
        }
      }
      st = SA.apply(st, a, SA.botAction(st, a));
    }
  }
  bad.forEach(info);
  ok(launchN > 1000 && !launchBad, `the take-off checklist agrees with the rules in ${launchN - launchBad} of ${launchN} checks over ${NG} games`);
  ok(flyN > 20000 && !flyBad, `the fly / land / bomb checklist agrees with the rules on ${flyN - flyBad} of ${flyN} squares (${Object.entries(kinds).map(([k, n]) => k + ' ' + n).join(', ')}; ${okN} allowed)`);
  ok(landOk > 20 && bombOk > 0 && bombHit + flakDown === bombOk, `landings allowed by the checklist: ${landOk}; bombing runs allowed: ${bombOk}: every one bombs (${bombHit}) unless a hidden real flak gun on the way shoots the plane down first (${flakDown})`);
}
{ // the take-off checklist's words
  let st = G(5); st = SA.apply(st, 0, { t: 'launch', p: 0 }); st = SA.apply(st, 0, { t: 'launch', p: 1 }); st = SA.apply(st, 0, { t: 'launch', p: 2 });
  const c = H.launchChecklist(H.view(st, 0), 0, 0);
  ok(!c.ok && c.items.map(i => i.text).join(' | ') === '✓ your turn | ✓ before you roll | ✓ the Falcons are yours | ✗ no Falcons plane on the airfield (3 flying)', `all the Falcons are up: ${c.items.map(i => i.text).join(' | ')}`);
  const c2 = H.launchChecklist(H.view(st, 0), 0, 1); ok(c2.ok && c2.items[3].text === '✓ 3 planes on the airfield', 'the Kestrels can still go');
}

// ---------- resource flows ----------
{
  let n = 0, bad = [], kinds = {};
  for (let g = 0; g < 20; g++) {
    let st = G(7000 + g, g % 2);
    for (let k = 0; k < 600 && st.phase === 'play'; k++) {
      const a = actor(st), prev = st.fx.seq; st = SA.apply(st, a, SA.botAction(st, a));
      const fresh = st.fxq.filter(f => f.seq > prev);
      for (const f of fresh) for (const pid of [0, 1]) {
        const fl = H.flow(f, H.view(st, pid), pid); if (!fl) continue; n++; kinds[f.kind] = (kinds[f.kind] || 0) + 1;
        const side = st.players[pid].side; let good = true;
        if (f.kind === 'launch') good = fl.n === st.planes[f.p].hand.length && fl.n === SA.handSize(st.planes[f.p]) && fl.text.includes(`${fl.n} cards`);
        if (f.kind === 'spot') { const finder = st.players[f.pid].side; good = finder !== side || (fl.n === st.targets.filter(t => t.side !== finder && (t.seen || t.dead)).length && fl.text.includes(`${fl.n} of 3 enemy targets found`)); }
        if (f.kind === 'bomb') { const t = st.targets[f.target]; const m = 3 - SA.targetsLeft(st, t.side); good = fl.n === m && (fl.mine ? fl.text.includes(`${m} of 3 enemy targets down`) : fl.text.includes(`${3 - m} of your 3 targets left`)); }
        if (f.kind === 'down') { const s = SA.sideOf(st.planes[f.by]); good = fl.n === st.kills[s] && fl.text.includes(`${st.kills[s]} victor`); }
        if (f.kind === 'shot' && fl.mine) good = fresh.filter(q => q.seq > f.seq && (q.kind === 'shot' && q.a === f.a)).length > 0 || fl.cards === st.planes[f.a].hand.length || st.planes[f.a].state === 'down';
        if (f.kind === 'fly' && f.flak && f.flak.length) good = f.flak.every(q => fl.text.includes(`Flak at ${SA.sqName(q.x, q.y)}`));
        if (!good && bad.length < 5) bad.push(`${f.kind} seat ${pid}: "${fl.text}"`);
        if (!good) n = -1e9;
      }
    }
  }
  bad.forEach(info);
  ok(n > 500 && ['launch', 'spot', 'bomb', 'down', 'shot', 'fly'].every(k => kinds[k] > 0), `every gain and loss carries the right numbers (${Math.max(0, n)} notes: ${Object.entries(kinds).map(([k, c]) => k + ' ' + c).join(', ')})`);
  let st = G(5); const prev = st.fx.seq; st = SA.apply(st, 0, { t: 'launch', p: 0 });
  ok(H.flow(st.fxq.find(f => f.seq > prev), st, 0).text === '🛫 Falcons 1 takes off: +4 cards (hand 4)', 'take-off: "🛫 Falcons 1 takes off: +4 cards (hand 4)"');
}

// ---------- intents: from the bots' own move picker ----------
{
  let st = bots(G(31), s => s.round >= 3 && s.turn === 0 && s.step === 'start');
  const v = H.view(st, 0), list = H.intents(v, 0);
  ok(list.length > 0 && list.every(i => /^Next (Ravens|Hornets) turn: /.test(i.text)), `${list.length} enemy planes have an intent: ${list.map(i => '"' + i.text + '"').join('; ')}`);
  let agree = 0, tot = 0;
  for (const i of list) for (const r of i.all) {
    // the real bot, on the real state, as if it were that plane's turn with that roll (its unknown cards as Burst 3s)
    const s = JSON.parse(JSON.stringify(st)), q = s.planes[i.p]; q.hand = q.hand.map(() => 'B3');
    Object.assign(s, { turn: i.owner, step: 'move', toMove: [i.p], dice: [r.n], used: [false], fight: null });
    const a = SA.botAction(s, i.owner), e = a.path[a.path.length - 1]; tot++; if (e[0] === r.x && e[1] === r.y) agree++;
  }
  ok(tot >= 6 && agree === tot, `every roll of every intent is the bots' own pick (${agree}/${tot})`);
  // a threat: an enemy plane that can get on your tail
  const s2 = G(5); park(s2);
  mk(s2, 0, { state: 'air', x: 6, y: 5, face: 1, hand: ['B1', 'B2', 'R', 'L'] });
  mk(s2, 6, { state: 'air', x: 3, y: 5, face: 1, hand: ['B2', 'B3', 'R', 'L'], crossed: true });
  const t = H.intents(H.view(s2, 0), 0).find(i => i.p === 6);
  ok(!!t && t.threat && t.k === 'attack' && /^Next Ravens turn: on a roll of .+ Ravens 1 gets a (tail|side|head-on) shot on your Falcons 1$/.test(t.text), `a threat on your plane: "${t && t.text}"`);
  const a = adv(s2, 0).find(x => x.k === 'watch'); ok(!!a && a.text === `Watch out. ${t.text}.`, 'the advice line warns about it');
}

// ---------- while you were away; status lines; the tour ----------
{
  let st = bots(G(41), s => s.round >= 2 && s.turn === 1 && s.step === 'start'); const lines = []; let prev = st.fx.seq;
  st = bots(st, s => s.turn === 0 && s.step === 'start');
  for (const f of st.fxq.filter(f => f.seq > prev)) { const fl = H.flow(f, H.view(st, 0), 0); if (fl) lines.push(fl); }
  const aw = H.away(lines, H.view(st, 0), 0);
  ok(aw.length > 0 && aw.every(l => typeof l === 'string' && l.length < 160), `while you were away: ${aw.slice(0, 4).map(l => '"' + l + '"').join('; ')}`);
  const sl = H.statusLines(H.view(st, 0), 0);
  ok(sl.filter(l => l.what === 'plane').length === 6 && sl.filter(l => l.what === 'target').length === 3 && /^Your flak: 4 real guns and 4 duds/.test(sl.find(l => l.what === 'flak').text), `a status line for each thing you own: ${sl.slice(0, 2).map(l => l.text).join('; ')} … ${sl[sl.length - 1].text}`);
}
{
  const T = H.TOUR, ids = new Set(T.map(t => t.id));
  ok(T.length >= 6 && T.length <= 10 && ids.size === T.length && T.every(t => t.title && t.text && t.text.length > 40 && /^[#.]/.test(t.target)), `the tour has ${T.length} steps, each with a title, words and a target (${T.map(t => t.id).join(', ')})`);
  ok(T.filter(t => t.wait === 'act').length === 1 && /Take off/.test(T.find(t => t.wait === 'act').text) && T.find(t => t.wait === 'act').title === 'Try it now', 'one step says "Try it now" and waits for a real take-off');
  const words = T.map(t => t.text).join(' ');
  ok(['roll', 'card', 'Burst', 'target', 'flak', 'dud', 'land', '💡'].every(w => words.toLowerCase().includes(w.toLowerCase())), 'it covers rolls and cards, finding and bombing targets, flak and duds, landing to rearm, and the 💡 line');
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
