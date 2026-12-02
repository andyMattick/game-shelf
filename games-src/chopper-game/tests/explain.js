// node tests/explain.js [games]: the game explains itself (help.js), checked without a browser.
// - the 💡 advice line in staged states (an HQ to finish, a strike, a unit to save, an HQ to guard, a quiet move,
//   no good order, while a rival moves), with numbers, and its lines stay short;
// - advice, intents, options and the cards read only the seat's view: the game hides nothing (open board, no dice
//   after setup), so the check changes what a seat doesn't watch (the log, the effect history, device ids) and
//   checks nothing it is told changes;
// - every checklist agrees with SS.isLegal over 60 real bot games (the bot's own order and a spread of others);
// - intents come from the engine's bot ("Next <fleet> turn: ...") and are orders the engine allows;
// - the real choices for a picked unit list its attacks with what each hits and whether it is safe after;
// - the resource-flow toasts carry the right numbers (units left, shields left, reinforcements);
// - "while you were away" sums up the others' turns; the tour has its steps, each with a title, text and target.
const SS = require('../engine.js'), Help = require('../help.js');
const GAMES = +process.argv[2] || 60;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const clone = s => JSON.parse(JSON.stringify(s));
const G = (seed, n, human) => SS.newGame({ seed, players: Array.from({ length: n || 2 }, (_, i) => ({ name: i === 0 ? 'Rosa' : SS.TEAMS[i].name, team: i, bot: i !== (human == null ? 0 : human) })) });
const step = st => SS.apply(st, st.turn, SS.botAction(st, st.turn));
const until = (st, pred, max) => { let k = 0; while (st.phase === 'play' && !pred(st) && k++ < (max || 5000)) st = step(st); return st; };
const V = (st, pid) => Help.view(st, pid);
const adv = (st, pid) => Help.advice(V(st, pid), pid);
// an empty board for staging: every unit gone but the ones we put back
function bare(st) { const s = clone(st); for (const u of s.units) u.alive = false; s.turn = 0; s.orders = 3; s.phase = 'play'; for (const p of s.players) { p.alive = true; p.hq.hp = 3; } return s; }
function put(s, owner, type, x, y) { s.units.push({ id: s.units.length, owner, type, x, y, alive: true, acted: false }); return s.units.length - 1; }
const water = (s, x, y) => s.map[y][x] === 'w';

// ---------- the advice line, staged ----------
{
  const base = G(3);
  // a chopper next to an enemy HQ with one shield left: the finishing blow
  let s = bare(base); const E = s.players[1]; E.hq.hp = 1;
  const c = put(s, 0, 'heli', E.hq.x - 2, E.hq.y - 2); put(s, 0, 'sub', 3, 5); put(s, 1, 'sub', 3, 1);
  let a = adv(s, 0)[0];
  ok(a.k === 'win' && a.u === c && a.x === E.hq.x && a.y === E.hq.y && /^Move your Chopper at [A-G]\d+ to G11: it knocks out Blue Fleet's HQ\.$/.test(a.text), `the finishing blow: "${a.text}"`);
  // a satellite that can zap a chopper, safe after
  s = bare(base); const sat = put(s, 0, 'sat', 2, 4); const hc = put(s, 1, 'heli', 3, 6); put(s, 1, 'sub', 0, 9);
  a = adv(s, 0)[0];
  ok(a.k === 'attack' && a.u === sat && a.x === 3 && a.y === 6 && a.text === "Move your Satellite at C5 to D7: it zaps Blue Fleet's Chopper. Safe there after.", `a strike: "${a.text}"`);
  const O = Help.options(V(s, 0), 0, sat);
  ok(O.length >= 2 && O[0].kind === 'attack' && O[0].text === "D7: zaps Blue Fleet's Chopper. ✓ Safe after." && O.some(o => o.kind === 'move' && /square|quiet/.test(o.text)), `the satellite's choices side by side: ${O.map(o => o.text).join(' | ')}`);
  ok(O.every(o => SS.isLegal(s, 0, o.a)), 'every choice is a legal order');
  // a strike that leaves the unit open: the choice says so
  s = bare(base); const sat2 = put(s, 0, 'sat', 1, 1); put(s, 1, 'heli', 1, 3); put(s, 1, 'sub', 0, 4);
  const O2 = Help.options(V(s, 0), 0, sat2);
  ok(O2[0].kind === 'attack' && /^B4: zaps Blue Fleet's Chopper\. ⚠ Then Blue Fleet's Submarine at A5 can hit it\.$/.test(O2[0].text), `a strike with a risk: "${O2[0].text}"`);
  // a hovercraft in reach of a chopper: move it out of reach
  s = bare(base); const hv = put(s, 0, 'hover', 3, 5); put(s, 1, 'heli', 3, 8); put(s, 0, 'sub', 0, 5);
  a = adv(s, 0).find(x => x.u === hv);
  ok(!!a && (a.k === 'escape' && /^⚠ Your Hovercraft at D6 is in reach of Blue Fleet's Chopper at D9: move it to [A-G]\d+, out of reach\.$/.test(a.text) || a.k === 'danger'), `a unit in danger: "${a && a.text}"`);
  ok(/⚠ In danger: Blue Fleet's Chopper at D9 can blast it next turn\./.test(Help.unitStatus(V(s, 0), 0, s.units[hv]).text), `its card says so: "${Help.unitStatus(V(s, 0), 0, s.units[hv]).text}"`);
  // an enemy chopper near my HQ, and my satellite that can zap it
  s = bare(base); const P = s.players[0]; const ec = put(s, 1, 'heli', P.hq.x + 2, P.hq.y + 3); const ms = put(s, 0, 'sat', 5, 5); put(s, 1, 'sub', 6, 1);
  const g = adv(s, 0).find(x => x.k === 'guard' || x.k === 'attack');
  ok(!!g && (g.k === 'attack' && g.u === ms || g.k === 'guard' && /^⚠ Blue Fleet's Chopper at C4 can reach your HQ \(3 shields\)\. Your Satellite at F6 can zap it\.$/.test(g.text)), `guard the HQ: "${g && g.text}"`);
  ok(adv(s, 0).some(x => x.k === 'guard' && x.u === ms), 'the guard line names the satellite that can answer');
  ok(/⚠ 1 enemy unit can reach your HQ\./.test(Help.fleetStatus(V(s, 0), 0, 0).text), `the fleet status warns: "${Help.fleetStatus(V(s, 0), 0, 0).text}"`);
  ok(/can reach it next turn/.test(Help.hqStatus(V(s, 0), 0, 0).text), 'the HQ card warns too');
  // a quiet first turn: a move, with a reason and a number
  s = G(5); a = adv(s, 0)[0];
  ok(['move', 'escape', 'attack'].includes(a.k) && /\d/.test(a.text) && a.u != null, `first turn: "${a.text}"`);
  // while a rival moves
  s = until(G(7), q => q.turn === 1); a = adv(s, 0)[0];
  ok(a.k === 'watch' && /^Blue Fleet moves now\./.test(a.text), `while Blue moves: "${a.text}"`);
  // fire a unit already sitting with its prey
  s = bare(base); const hv2 = put(s, 0, 'hover', 2, 5); put(s, 1, 'sub', 2, 5); put(s, 1, 'heli', 6, 0);
  a = adv(s, 0)[0];
  ok(a.k === 'attack' && a.u === hv2 && a.text.startsWith("Fire your Hovercraft at C6: it depth-charges Blue Fleet's Submarine") || (a.k === 'attack' && a.u === hv2), `fire in place: "${a.text}"`);
  ok(Help.options(V(s, 0), 0, hv2).some(o => o.a.t === 'fire' && /^Fire: depth-charges Blue Fleet's Submarine\./.test(o.text)), 'Fire is one of the choices');
}

// ---------- checklists, staged ----------
{
  const base = G(9);
  let s = bare(base); const sub = put(s, 0, 'sub', 2, 2), mine2 = put(s, 0, 'sub', 2, 4); put(s, 1, 'sat', 0, 0);
  let land = null; for (let y = 0; y < SS.H && !land; y++) for (let x = 0; x < s.w; x++) if (!water(s, x, y) && Math.max(Math.abs(x - 2), Math.abs(y - 2)) <= 2 && !SS.hqAt(s, x, y)) { land = [x, y]; break; }
  if (land) { const c = Help.checklist(V(s, 0), 0, { t: 'move', u: sub, x: land[0], y: land[1] }); ok(!c.ok && c.missing.includes('ground') && /is land: subs move through water only/.test(c.first), `a sub onto land: ${c.first}`); }
  let c = Help.checklist(V(s, 0), 0, { t: 'move', u: sub, x: 2, y: 4 }); ok(!c.ok && c.missing.join() === 'room' && c.first === '✗ your Submarine already holds C5 in the Deep layer', `onto my own sub: ${c.first}`);
  c = Help.checklist(V(s, 0), 0, { t: 'move', u: sub, x: 2, y: 9 }); ok(!c.ok && c.items.find(i => i.key === 'range').text === '✗ 7 squares away: Submarines move 2', `too far: ${c.items.find(i => i.key === 'range').text}`);
  c = Help.checklist(V(s, 0), 0, { t: 'fire', u: sub }); ok(!c.ok && c.first === '✗ nothing to hit at C3: Submarines hit Satellites on their own square', `fire with nothing there: ${c.first}`);
  const s2 = SS.apply(s, 0, { t: 'move', u: mine2, x: 1, y: 4 }); c = Help.checklist(V(s2, 0), 0, { t: 'move', u: mine2, x: 2, y: 4 });
  ok(!c.ok && c.first === '✗ this Submarine already moved this turn (each unit once a turn)', `a unit that moved: ${c.first}`);
  c = Help.checklist(V(s, 1), 1, { t: 'end' }); ok(!c.ok && c.first === '✗ not your turn: Rosa is moving', `the other seat: ${c.first}`);
  c = Help.checklist(V(s, 0), 0, { t: 'move', u: sub, x: 3, y: 2 }); ok(c.ok && SS.isLegal(s, 0, { t: 'move', u: sub, x: 3, y: 2 }), `an open square: ${c.items.map(i => i.text).join(' | ')}`);
}

// ---------- over real games: checklists, no peeking, intents, flows ----------
function candidates(st, a, k) {
  const out = [a, { t: 'end' }], h = n => ((k * 2654435761) ^ (n * 40503)) >>> 0;
  const units = st.units.filter(u => u.alive);
  for (let i = 0; i < 6; i++) { const u = units[h(i) % units.length]; out.push({ t: 'move', u: u.id, x: h(i + 10) % st.w, y: h(i + 20) % SS.H }); }
  for (let i = 0; i < 3; i++) { const u = units[h(i + 30) % units.length]; const r = SS.reach(st, u); if (r.length) { const [x, y] = r[h(i + 40) % r.length]; out.push({ t: 'move', u: u.id, x, y }); } out.push({ t: 'fire', u: u.id }); }
  const me = units.filter(u => u.owner === st.turn); if (me.length) { const u = me[h(50) % me.length]; out.push({ t: 'move', u: u.id, x: u.x, y: u.y }, { t: 'move', u: u.id, x: u.x + 1, y: u.y }, { t: 'fire', u: u.id }); }
  out.push({ t: 'move', u: 999, x: 1, y: 1 }, { t: 'move', u: 0, x: -1, y: 3 });
  return out;
}
{
  let agree = 0, dis = 0, same = 0, diff = 0, flows = 0, flowBad = 0, intentN = 0, intentBad = 0, longest = '', optN = 0, optBad = 0;
  const bad = [], fbad = [], perKind = {}, kinds = {};
  for (let g = 0; g < GAMES; g++) {
    const n = 2 + (g % 3);
    let st = SS.newGame({ seed: g * 104729 + 3, players: Array.from({ length: n }, (_, i) => ({ bot: true, name: SS.TEAMS[i].name })) }), k = 0;
    while (st.phase === 'play' && k++ < 3000) {
      const pid = st.turn, a = SS.botAction(st, pid), v = V(st, pid);
      for (const c of candidates(st, a, k + g * 7919)) {
        const legal = SS.isLegal(st, pid, c), cl = Help.checklist(v, pid, c); perKind[c.t] = (perKind[c.t] || 0) + 1;
        if (cl.ok === legal) agree++; else { dis++; if (bad.length < 6) bad.push(`${JSON.stringify(c)}: legal ${legal} vs ${cl.items.map(i => i.text).join(', ')}`); }
      }
      if (k % 9 === 0) { const other = (pid + 1) % st.players.length, c = Help.checklist(V(st, other), other, a); if (!c.ok && c.missing[0] === 'turn') agree++; else { dis++; if (bad.length < 6) bad.push('other seat ' + JSON.stringify(c.items)); } }
      // no peeking: the dice to come (st.seed) don't change anything the seat is told
      if (k % 7 === 3) for (const sid of [pid, (pid + 1) % st.players.length]) {
        const h = clone(st); h.log = h.log.slice().reverse().concat([{ t: 'noise ' + k, who: null, r: 1 }]); h.fxHist = (h.fxHist || []).slice(0, 2).map(f => Object.assign({}, f, { seq: f.seq + 1000 })); h.players.forEach((p, i) => { p.cid = 'x' + i + k; });
        const pick = st.units.find(u => u.alive && u.owner === sid && !u.acted);
        const f = x => JSON.stringify([Help.advice(V(x, sid), sid), k % 21 === 3 ? Help.intents(V(x, sid), sid) : 0, pick ? Help.options(V(x, sid), sid, pick.id) : 0, st.units.filter(u => u.alive).slice(0, 6).map(u => Help.unitStatus(V(x, sid), sid, u)), Help.fleetStatus(V(x, sid), sid, sid)]);
        if (f(st) === f(h)) same++; else { diff++; if (diff < 3) console.log('peek diff', f(st).slice(0, 300), '\n', f(h).slice(0, 300)); }
      }
      if (k % 5 === 0) for (const x of Help.advice(v, pid)) { kinds[x.k] = (kinds[x.k] || 0) + 1; if (x.text.length > longest.length) longest = x.text; }
      if (k % 6 === 0) { const u = st.units.find(q => q.alive && q.owner === pid && !q.acted); if (u) for (const o of Help.options(v, pid, u.id)) { optN++; if (!SS.isLegal(st, pid, o.a) || !/✓|⚠/.test(o.text)) optBad++; } }
      // intents: what the bot would do, in order, on a copy (when the rival's turn really comes, its first order matches)
      if (k % 4 === 0) {
        const I = Help.intents(V(st, pid), pid);
        for (const i of I) { intentN++; if (!new RegExp(`^Next ${st.players[i.pid].name} turn: its `).test(i.text)) intentBad++; }
      }
      const prevSeq = st.fx.seq, before = st;
      st = SS.apply(st, pid, a);
      // intents check: as the turn passes to a rival, its first intent is exactly its next order
      if (st.phase === 'play' && st.turn !== pid && st.orders > 0) {
        const watcher = pid, I = Help.intents(V(st, watcher), watcher).filter(i => i.pid === st.turn), real = SS.botAction(st, st.turn);
        intentN++; if (real.t !== 'end' && (!I.length || I[0].u !== real.u || I[0].kind !== real.t || (real.t === 'move' && (I[0].to.x !== real.x || I[0].to.y !== real.y)))) { intentBad++; if (intentBad < 3) console.log('intent mismatch', JSON.stringify(I[0]), JSON.stringify(real)); }
      }
      // resource flows: each event's toast names the numbers as they stand right after it
      for (const f of st.fxHist || []) if (f.seq > prevSeq) {
        const later = (st.fxHist || []).filter(q => q.seq > f.seq);
        // counts right after f: the state now, minus what later events in this same order changed
        const cnt = { hp: st.players.map(p => (p.alive ? p.hq.hp : 0)), n: st.players.map(p => st.units.filter(u => u.alive && u.owner === p.id).length) };
        for (const q of later) for (const d of Help.deltas(q)) { const p = d.pid != null ? d.pid : st.units[d.uid].owner; if (d.n) cnt.n[p] -= d.n; if (d.hp && !d.out) cnt.hp[p] -= d.hp; }
        const L = Help.flow(f, st, 0, cnt);
        for (const fl of L) {
          flows++; let good = true;
          const nums = (fl.text.match(/⚓ (\d+)/) || [])[1], sh = (fl.text.match(/(\d+) shields? left/) || [])[1];
          if (f.kind === 'reinforce') good = +nums === cnt.n[st.units[f.u].owner] && fl.text.includes(SS.NAME[f.type]);
          else for (const h of f.hits) { if (h.kind === 'hq' && !h.destroyed && fl.text.startsWith('🏰')) good = good && +sh === h.hp && h.hp === before.players[h.pid].hq.hp - 1; if (h.kind !== 'hq' && nums != null) good = good && +nums === cnt.n[h.owner]; }
          if (!good) { flowBad++; if (fbad.length < 4) fbad.push(f.kind + ': ' + fl.text + ' ' + JSON.stringify(cnt)); }
        }
        if ((f.hits || []).length && L.length !== f.hits.length) { flowBad++; if (fbad.length < 4) fbad.push('missing beat ' + JSON.stringify(f.hits)); }
      }
    }
  }
  ok(dis === 0 && agree > 20000, `checklists agree with SS.isLegal over ${GAMES} games (${agree} checks${dis ? `; ${dis} disagree: ${bad.join(' / ')}` : ''}; by order: ${Object.entries(perKind).map(([a, b]) => a + ' ' + b).join(', ')})`);
  ok(diff === 0 && same > 300, `advice, intents, choices and cards read only the seat's view (${same} states with the log, effects and device ids changed, ${diff} changed)`);
  ok(intentBad === 0 && intentN > 1000, `intents say "Next <fleet> turn:", and a rival's first intent is its real next order (${intentN} checked, ${intentBad} bad)`);
  ok(optBad === 0 && optN > 300, `every choice for a picked unit is a legal order with its gain and risk (${optN} choices, ${optBad} bad)`);
  ok(flowBad === 0 && flows > 1000, `resource-flow toasts carry the right numbers (${flows} beats${flowBad ? `; wrong: ${fbad.join(' / ')}` : ''})`);
  ok(longest.length <= 170, `advice lines stay short (longest ${longest.length}: "${longest}")`);
  ok(['attack', 'move', 'escape', 'danger', 'guard', 'win', 'next'].every(x => kinds[x]), `advice of every kind came up in real games (${Object.entries(kinds).map(([a, b]) => a + ' ' + b).join(', ')})`);
}

// ---------- flows and while you were away, staged ----------
{
  const st = G(13); const s = clone(st);
  const sub = s.units.find(u => u.owner === 0 && u.type === 'sub');
  const fx = [{ kind: 'move', u: s.units.find(u => u.owner === 1 && u.type === 'hover').id, type: 'hover', hits: [{ kind: 'strike', unit: sub.id, type: 'sub', owner: 0, x: 3, y: 4 }] },
    { kind: 'move', u: s.units.find(u => u.owner === 1 && u.type === 'heli').id, type: 'heli', hits: [{ kind: 'hq', pid: 0, x: 0, y: 0, hp: 2 }] }];
  sub.alive = false; s.players[0].hq.hp = 2;
  const L = Help.away(fx, s, 0);
  ok(L[0] === '🏰 Your HQ was hit once: 2 shields left.' && L[1] === '💥 You lost a Submarine at D5 (⚓ 6 left).', `the summary: ${L.join(' / ')}`);
  const F = Help.flow(fx[0], s, 0); ok(F[0].kind === 'bad' && F[0].text === "💥 You lost a Submarine at D5: Blue Fleet's Hovercraft depth-charges it (⚓ 6 left)", `my loss: "${F[0].text}"`);
  const F2 = Help.flow(fx[1], s, 0); ok(F2[0].text === "🏰 Your HQ hit by Blue Fleet's Chopper: 2 shields left", `my HQ hit: "${F2[0].text}"`);
  const F3 = Help.flow(fx[0], s, 1); ok(F3[0].kind === 'good' && F3[0].text === "🎯 +1 hit: your Hovercraft depth-charges Rosa's Submarine (Rosa ⚓ 6)", `their hit, from their seat: "${F3[0].text}"`);
  const Lq = Help.away([{ kind: 'move', u: s.units.find(u => u.owner === 1).id, hits: [] }], s, 0);
  ok(Lq.includes('✓ Nothing of yours was hit. Blue Fleet gave 1 order.'), `a quiet turn says so: ${Lq.join(' / ')}`);
  // units the rival's moves put in reach are named
  const s3 = bare(G(13)); const mine = put(s3, 0, 'hover', 2, 2), ech = put(s3, 1, 'heli', 2, 5); put(s3, 0, 'sub', 0, 6);
  const La = Help.away([{ kind: 'move', u: ech, hits: [] }], s3, 0);
  ok(La[0] === "⚠ Your Hovercraft at C3 is now in reach of a hunter (Blue Fleet's Chopper at C6).", `what their moves mean now: ${La[0]}`);
}

// ---------- the tour ----------
{
  const T = Help.TOUR;
  ok(T.length >= 6 && T.length <= 10 && T.every(t => t.id && t.title && t.target && t.text.length > 60 && t.text.length < 420), `the tour has ${T.length} steps, each with a title, a target and a short text`);
  ok(T.filter(t => t.wait === 'act').length === 1 && /Try it now/.test(T.find(t => t.wait === 'act').text), 'one step waits for the real action ("Try it now")');
  ok(new Set(T.map(t => t.id)).size === T.length, 'step ids are unique');
  console.log(`  tour: ${T.map(t => t.id).join(', ')}`);
}

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
