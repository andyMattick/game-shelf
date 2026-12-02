// node tests/explain.js [games]: the game explains itself (help.js), checked without a browser.
// - the 💡 advice line in staged states (a threat from the bot's intent, Washington in danger, an attack with its odds,
//   a muster, a key city to take, the Royal Navy sailing, quiet turns, both moves used, the other side's turn);
// - it reads only what the side may see: the dice seed, the skirmish deck and the bots' secret personalities are
//   shuffled, and the advice and the intents must not change;
// - every checklist (march, sail, muster, Next army) agrees with RC.check over real all-bot games (default 60);
// - the choices side by side are all legal and cover every place in reach;
// - the resource flows: every recruit, arrival and battle effect carries the right numbers, and the words say them;
// - intents read "Next <side> turn:" and are the bot's own plan; "while you were away"; the tour's steps.
const RC = require('../engine.js'), H = require('../help.js');
const NG = +process.argv[2] || 60;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const info = m => console.log('     ' + m);
const T = id => RC.MAP.byId[id], TW = RC.MAP.TOWNS;
const G = (seed, me) => RC.newGame({ seed: seed || 5, players: [0, 1].map(i => ({ name: i ? 'Bot B' : 'Bot P', bot: i !== (me == null ? 0 : me) })) });
const adv = (st, side) => { H.clearCache(); return H.advice(H.view(st, side), side); };
const gen = (st, g) => st.armies.find(a => a.alive && a.gen === g);
const texts = c => c.items.map(i => i.text);
const troops = (st, s) => st.armies.filter(a => a.alive && a.side === s).reduce((n, a) => n + RC.count(a.u), 0);
const clearTown = (st, i) => { for (const a of st.armies) if (a.alive && a.at === i && !a.gen) a.alive = false; };
const place = (st, g, at, u) => { const a = gen(st, g); a.at = at; a.u = Object.assign({}, u); return a; };

// ---------- the advice line, staged ----------
{ // the first turn: the bot's intent says Howe sails on Philadelphia; the line warns of it with the numbers
  const st = G(5, 0), a = adv(st, 0)[0];
  ok(a.k === 'threat' && /^⚠ Howe will likely attack Philadelphia ★ next turn: (\d+) against your (\d+)\. Muster more troops there, or pull back\.$/.test(a.text), `first turn: "${a.text}"`);
  const m = /: (\d+) against your (\d+)/.exec(a.text), howe = gen(st, 'howe');
  ok(m && +m[1] === RC.count(howe.u) && +m[2] === RC.armiesAt(st, T('philadelphia'), 0).reduce((n, x) => n + RC.count(x.u), 0), 'the numbers are Howe\'s troops and the troops in Philadelphia');
  const s2 = JSON.parse(JSON.stringify(st)); s2.turn = 1; s2.seed = 0; s2.deck = []; s2.players[1].persona = null;
  const plan = []; let s3 = s2; for (let j = 0; j < 8 && s3.turn === 1 && s3.phase === 'play'; j++) { const b = RC.botAction(s3, 1); if (b.t === 'end') break; if (b.t !== 'muster') plan.push(b); s3 = RC.apply(s3, 1, b); }
  ok(plan.some(b => b.army === howe.id && b.to === T('philadelphia') && b.t === 'sail'), `and it is in the bot's own plan from this board (${plan.map(b => `${b.t} ${RC.GENERALS[st.armies[b.army].gen].name} to ${TW[b.to].name}`).join(', ')})`);
}
{ // Washington in danger: a big British army next door that the bot will march into him
  const st = G(5, 0), w = gen(st, 'washington'), h = place(st, 'howe', T('boston'), { reg: 10, art: 2 });
  ok(TW[w.at].adj.includes(h.at), `staged: Howe with 12 in Boston, next to Washington in ${TW[w.at].name}`);
  const a = adv(st, 0)[0];
  ok(a.k === 'danger' && a.pri === 90 && a.text === `⚠ Howe (12) can reach Washington at ${TW[w.at].name} next turn, against your ${RC.count(w.u)}. Pull him back, or muster more troops to him.`, `Washington in reach of a stronger army: "${a.text}"`);
  // and when the bot's own plan is to attack him, the line says so (it comes first)
  for (const x of st.armies) if (x.alive && x.side === 1 && x.gen && x.gen !== 'howe') x.at = T('quebec'); st.armies.filter(x => x.alive && x.side === 0 && x.at === T('philadelphia')).forEach(x => { x.u = { cont: 12 }; });
  const b = adv(st, 0)[0]; ok(b.k === 'threat' && b.pri === 96 && /^⚠ Howe will likely attack Washington next turn: 12 against your \d+\. Pull Washington back, or muster more troops to him\.$/.test(b.text), `the bot's plan is Washington: "${b.text}"`);
  const st2 = H.armyStatus(H.view(st, 0), 0, w.id); ok(st2.level === 'danger' && /⚠ Howe \(12\) can march here next turn/.test(st2.text), `Washington's status line: "${st2.text}"`);
}
{ // a winning attack: Washington with 12 next to a thin Boston; the odds come from the rules themselves
  const st = G(5, 0), b = T('boston'), w = place(st, 'washington', TW[b].adj.find(i => !RC.enemyAt(st, i, 0)), { cont: 10, art: 2 });
  const h = gen(st, 'howe'); h.u = { reg: 2 }; for (const x of st.armies) if (x.alive && x.side === 1 && x.gen && x.gen !== 'howe') x.at = T('quebec');
  const L = adv(st, 0), a = L.find(x => x.k === 'attack');
  ok(!!a && /^Attack Boston ★ with Washington's army: 12 against 2, about (\d+)% to win\.$/.test(a.text) && a.army === w.id && a.to === b && !RC.check(st, 0, { t: 'move', army: w.id, to: b }), `an attack: "${a && a.text}"`);
  const p = +/about (\d+)%/.exec(a.text)[1]; let wins = 0; for (let k = 0; k < 300; k++) { const s = JSON.parse(JSON.stringify(st)); s.seed = 99991 * k + 7; const r = RC.apply(s, 0, { t: 'move', army: w.id, to: b }); if (r.armies[w.id].alive && r.armies[w.id].at === b) wins++; }
  ok(Math.abs(wins / 3 - p) <= 15, `the odds agree with 300 real battles (${p}% said, ${Math.round(wins / 3)}% won)`);
}
{ // a muster: three militia in Washington's town and room in his army
  const st = G(5, 0), w = gen(st, 'washington'); w.u = { cont: 4 }; st.armies.push({ id: st.armies.length, side: 0, gen: null, at: w.at, u: { mil: 3 }, moved: 0, alive: true });
  for (const x of st.armies) if (x.alive && x.side === 1 && x.gen) x.at = T('quebec');
  const a = adv(st, 0)[0];
  ok(a.k === 'muster' && a.text === `Muster at ${TW[w.at].name}: Washington picks up 3 more troops from the garrison (7 of 12). More troops roll more dice.` && a.at === w.at, `muster: "${a.text}"`);
}
{ // an empty key city to take
  const st = G(5, 0), ny = T('newyork'), g = gen(st, 'greene'); for (const x of st.armies) if (x.alive && x.side === 1) { if (x.gen) x.at = T('quebec'); else x.alive = false; }
  g.at = TW[ny].adj.find(i => !RC.enemyAt(st, i, 0)); const a = adv(st, 0).find(x => x.k === 'take'), m = a && /^(.+) ★ is open: march .+'s army in and take it \(★(\d) of 6\)\.$/.exec(a.text);
  ok(!!m && TW[a.to].key && TW[a.to].name === m[1] && st.ctrl[a.to] !== 0 && +m[2] === H.keysHeld(st, 0) + 1 && !RC.check(st, 0, { t: 'move', army: a.army, to: a.to }), `a key city to take: "${a && a.text}"`);
}
{ // quiet turns: the weaker side is told the clock; the stronger one too
  const st = G(5, 0); st.quiet = 7; const a = adv(st, 0)[0], s0 = troops(st, 0), s1 = troops(st, 1);
  ok(s0 < s1 ? a.k === 'quiet' && a.text === `⏳ 7 of 10 turns without a fight. At 10 the weaker side gives up: you (${s0} troops to ${s1}). Attack, or end a march next to them.` : adv(st, 0).some(x => x.k === 'quiet'), `quiet turns (Patriots ${s0}, British ${s1}): "${a.text}"`);
  const b = adv(st, 1).find(x => x.k === 'quiet') || {}; void b;
}
{ // both moves used: End turn, with the next season's recruits
  let st = G(5, 0); st.moves = 0; const a = adv(st, 0).find(x => x.k === 'end'), r = H.recruits(H.view(st, 0), 0);
  ok(!!a && a.text === `Both moves used: tap End turn. Next season: ${r.text}.` && a.tab === 'end', `moves used: "${a && a.text}"`);
  // the recruits forecast is what the engine gives next turn (nothing else changes on an empty British turn)
  const s = RC.apply(st, 0, { t: 'end' }), s2 = RC.apply(s, 1, { t: 'end' }), got = troops(s2, 0) - troops(st, 0);
  ok(got === r.total, `the forecast "${r.text}" is the ${got} recruits the next season brings`);
}
{ // the other side's turn
  const st = G(5, 1); const a = adv(st, 1)[0]; ok(a.k === 'wait' && /^Bot P is moving the Patriots\. Hover or tap any army for its card\.$/.test(a.text), `the other side's turn: "${a.text}"`);
}
{ // the Royal Navy: somewhere in real games the British line says to sail, and that sail is legal
  let found = null;
  for (let g = 0; g < 30 && !found; g++) { let st = G(900 + g, 1), k = 0; while (st.phase === 'play' && k++ < 400 && !found) { if (st.turn === 1 && k % 2 === 0) { const a = adv(st, 1).find(x => x.k === 'sail'); if (a) found = { a, st }; } st = RC.apply(st, st.turn, RC.botAction(st, st.turn)); } }
  ok(!!found && /^Sail .+'s army from .+ to .+: the Royal Navy carries it up to 2 sea zones in one move\.$/.test(found.a.text) && !RC.check(found.st, 1, { t: 'sail', army: found.a.army, to: found.a.to }), `the British sail: "${found && found.a.text}"`);
}

// ---------- the advice reads only what the side may see ----------
function shuffleHidden(st, side, k) {
  const s = JSON.parse(JSON.stringify(st)); s.seed = (s.seed ^ 0x5bd1e995 ^ (k * 7919)) | 0; s.deck = s.deck.slice().reverse().concat(['battle', 'quiet']);
  const P = RC.PERSONA_KEYS; s.players.forEach((p, i) => { if (i !== side && p.bot) p.persona = P[(P.indexOf(p.persona) + 1 + k) % P.length]; });
  return s;
}
{ let same = 0, diff = 0, ints = 0; const bad = [];
  for (const seed of [11, 22, 33, 44]) for (const me of [0, 1]) {
    let st = G(seed, me), k = 0;
    while (st.phase === 'play' && k++ < 260) {
      if (k % 3 === 0) {
        H.clearCache(); const v1 = H.view(st, me), A1 = JSON.stringify(H.advice(v1, me)), I1 = JSON.stringify(H.intents(v1, me));
        const s2 = shuffleHidden(st, me, k); H.clearCache(); const v2 = H.view(s2, me), A2 = JSON.stringify(H.advice(v2, me)), I2 = JSON.stringify(H.intents(v2, me));
        if (A1 === A2 && I1 === I2) same++; else { diff++; if (bad.length < 2) bad.push(`${A1.slice(0, 100)} / ${A2.slice(0, 100)}`); }
        if (I1 !== '[]') ints++;
      }
      st = RC.apply(st, st.turn, RC.botAction(st, st.turn));
    }
  }
  ok(diff === 0 && same > 100 && ints > 40, `advice and intents read only the side's view: no peeking at the dice seed, the deck or the bots' personalities (${same} states, ${ints} with intents, ${diff} changed by hidden information${bad.length ? ': ' + bad.join(' // ') : ''})`);
}

// ---------- intents ----------
{ const st = G(5, 0), v = H.view(st, 0), I = H.intents(v, 0);
  ok(I.length >= 1 && I.every(it => it.side === 1 && /^Next British turn: \w+ likely (marches|sails) (on|to) .+\.$/.test(H.intentText(v, it))), `the Patriots' first turn: ${I.length} British intents ("${H.intentText(v, I[0])}")`);
  ok(H.intents(H.view(st, 1), 1).length === 0, 'no intents for a human opponent (people move when they choose)');
  let s = G(5, 0); s = RC.apply(s, 0, { t: 'end' }); ok(H.intents(H.view(s, 0), 0).length === 0, 'no intents while the bot is moving (its real moves are on the map)');
  // the first intent is the move the bot makes from this board, when nothing hidden differs
  let hit = 0, tot = 0;
  for (let g = 0; g < 24; g++) { let st2 = RC.newGame({ seed: 300 + g, players: [{ name: 'A', bot: true }, { name: 'B', bot: true }] }), k = 0; const want = 1 + g % 6;
    while (st2.phase === 'play' && !(st2.turn === 0 && st2.round === want) && k++ < 400) st2 = RC.apply(st2, st2.turn, RC.botAction(st2, st2.turn)); if (st2.phase !== 'play') continue; st2.players[0].bot = false;
    const it = H.intents(H.view(st2, 0), 0)[0]; if (!it) continue; let s3 = RC.apply(st2, 0, { t: 'end' }); s3.players[1].persona = null; s3.seed = 0;
    let first = null; for (let j = 0; j < 6 && s3.turn === 1 && !first; j++) { const a = RC.botAction(s3, 1); if (a.t === 'move' || a.t === 'sail') first = a; else s3 = RC.apply(s3, 1, a); }
    tot++; if (first && first.army === it.army && first.to === it.to) hit++; }
  ok(tot >= 10 && hit / tot >= 0.6, `the top intent is the steady bot's own first move after the recruits arrive (${hit} of ${tot}; recruits can change its mind)`);
}

// ---------- checklists agree with the rules over real games ----------
{ const tally = { move: [0, 0], sail: [0, 0], muster: [0, 0], ready: [0, 0] }, bad = [], why = {};
  const t0 = Date.now();
  for (let g = 0; g < NG; g++) {
    let st = RC.newGame({ seed: 5000 + g * 31, players: [{ name: 'A', bot: true }, { name: 'B', bot: true }] }), k = 0;
    while (st.phase === 'play' && k++ < 3000) {
      const side = (k % 7 === 0) ? 1 - st.turn : st.turn, v = H.view(st, side);
      const cmp = (key, c, e, what) => { const agree = c.ok === !e; tally[key][agree ? 0 : 1]++; if (!agree && bad.length < 8) bad.push(`${key} ${what}: rules "${e}" vs ${texts(c).join(', ')}`); if (!c.ok) why[key + ':' + c.missing[0]] = (why[key + ':' + c.missing[0]] || 0) + 1; };
      if (k % 2 === 0) {
        const mine = st.armies.filter(a => a.side === side && (a.alive || k % 4 === 0));
        for (const a of mine.slice(0, 6)) for (let to = (k % 3); to < TW.length; to += 2) {
          cmp('move', H.moveChecklist(v, side, { t: 'move', army: a.id, to }), RC.check(st, side, { t: 'move', army: a.id, to }), `${a.id}>${to}`);
          if (TW[to].port || k % 6 === 0) cmp('sail', H.moveChecklist(v, side, { t: 'sail', army: a.id, to }), RC.check(st, side, { t: 'sail', army: a.id, to }), `${a.id}~>${to}`);
        }
        // the Next army button: open exactly when some army has a legal march or sail
        const any = st.armies.some(a => TW.some(t => !RC.check(st, side, { t: 'move', army: a.id, to: t.i }) || !RC.check(st, side, { t: 'sail', army: a.id, to: t.i })));
        cmp('ready', H.readyChecklist(v, side), any ? null : 'none', 'next');
        // one more of each kind into each general's army, as the muster sheet would ask the rules
        for (const a of st.armies.filter(x => x.alive && x.side === side && x.gen)) {
          const gens = RC.armiesAt(st, a.at, side).filter(x => x.gen), tot = RC.unitsAt(st, a.at, side);
          for (const kk of RC.KINDS.filter(q => tot[q])) { const plan = {}; for (const x of gens) plan[x.id] = Object.assign({}, x.u); plan[a.id][kk] = (plan[a.id][kk] || 0) + 1; cmp('muster', H.musterChecklist(v, side, a.at, a.id, kk), RC.check(st, side, { t: 'muster', at: a.at, armies: plan }), `${a.id}+${kk}`); }
        }
      }
      st = RC.apply(st, st.turn, RC.botAction(st, st.turn));
    }
  }
  info(`checklists against RC.check: ${Object.keys(tally).map(k => `${k} ${tally[k][0]} agree / ${tally[k][1]} disagree`).join('; ')} (${NG} games, ${Math.round((Date.now() - t0) / 1000)} s)`);
  info(`the first reason given when blocked: ${Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k} ${n}`).join(', ')}`);
  for (const key in tally) ok(tally[key][1] === 0 && tally[key][0] > (key === 'ready' ? 400 : 3000), `the ${key} checklist agrees with RC.check (${tally[key][0]} checks${tally[key][1] ? `, ${tally[key][1]} disagree: ${bad.filter(b => b.startsWith(key)).join(' / ')}` : ''})`);
  ok(Object.keys(why).some(k => k === 'move:reach') && Object.keys(why).some(k => k === 'sail:navy') && Object.keys(why).some(k => /sail:(range|french|dest)/.test(k)) && Object.keys(why).some(k => k === 'muster:fresh' || k === 'muster:room'), 'the checklists name real reasons: out of reach, only the British sail, too far or the French fleet, an army that marched or is full');
}
{ // checklist words, with the numbers
  const st = G(5, 0), w = gen(st, 'washington'), c = H.moveChecklist(H.view(st, 0), 0, { t: 'move', army: w.id, to: T('philadelphia') });
  ok(!c.ok && texts(c).some(t => /^✗ Philadelphia is \d+ roads away \(it marches 1 road a move\)$/.test(t)) && texts(c).includes('✓ 2 of 2 moves left'), `Washington to Philadelphia: ${texts(c).join(' | ')}`);
  const s = RC.apply(st, 0, { t: 'move', army: w.id, to: [...RC.marchTargets(st, w).keys()].find(i => !RC.enemyAt(st, i, 0)) }), c2 = H.moveChecklist(H.view(s, 0), 0, { t: 'move', army: w.id, to: TW[s.armies[w.id].at].adj[0] });
  ok(!c2.ok && texts(c2).includes('✗ it has already moved this turn') && texts(c2).includes('✓ 1 of 2 moves left'), `a second march for Washington: ${texts(c2).filter(t => t[0] === '✗' || /moves/.test(t)).join(' | ')}`);
  const r = H.readyChecklist(H.view(Object.assign(JSON.parse(JSON.stringify(st)), { moves: 0 }), 0), 0); ok(!r.ok && texts(r).includes('✗ 0 of 2 moves left: tap End turn'), `Next army with no moves: ${texts(r).join(' | ')}`);
  const sc = H.moveChecklist(H.view(st, 0), 0, { t: 'sail', army: w.id, to: T('newyork') }); ok(!sc.ok && texts(sc).includes('✗ only the British sail: the Royal Navy carries their armies'), 'a Patriot army can\'t sail: "✗ only the British sail"');
  const s3 = G(5, 1), h = gen(s3, 'howe'); s3.turn = 1; const fc = H.moveChecklist(H.view(s3, 1), 1, { t: 'sail', army: h.id, to: T('savannah') });
  ok(!fc.ok && texts(fc).some(t => /^✗ \d sea zones away \(2 at most\)$/.test(t)) && !!RC.check(s3, 1, { t: 'sail', army: h.id, to: T('savannah') }), `Howe from Boston to Savannah: ${texts(fc).filter(t => /sea|port/.test(t)).join(' | ')}`);
}

// ---------- choices side by side ----------
{ let n = 0, badOpt = 0, miss = 0, ex = null;
  for (let g = 0; g < 8; g++) { let st = G(700 + g, 0), k = 0; while (st.phase === 'play' && k++ < 200) { if (k % 3 === 0) { const v = H.view(st, st.turn); for (const a of st.armies.filter(x => x.alive && x.side === st.turn && x.gen && !x.moved)) {
    const O = H.marchOptions(v, st.turn, a.id); n += O.length; for (const o of O) if (RC.check(st, st.turn, { t: o.sea ? 'sail' : 'move', army: a.id, to: o.to })) badOpt++;
    const all = new Set([...RC.marchTargets(st, a).keys(), ...RC.sailTargets(st, a)]); if (st.moves > 0 && all.size !== O.length) miss++; if (!ex && O.length >= 3 && O.some(o => o.kind === 'attack')) ex = O.map(o => o.text); } }
    st = RC.apply(st, st.turn, RC.botAction(st, st.turn)); } }
  ok(n > 500 && badOpt === 0 && miss === 0, `march choices: ${n} listed, every one legal, every place in reach listed (${badOpt} illegal, ${miss} incomplete)`);
  ok(!!ex && ex.some(t => /^⚔ .+: \d+ vs \d+, ~\d+% to win$/.test(t)), `an army's choices side by side: ${ex && ex.join(' / ')}`);
}

// ---------- resource flows: every gain and loss carries its numbers ----------
{ let rein = 0, reinBad = 0, arr = 0, arrBad = 0, bat = 0, batBad = 0, wordsBad = 0, ex = [];
  for (let g = 0; g < 40; g++) {
    let st = RC.newGame({ seed: 8000 + g, players: [{ name: 'A', bot: true }, { name: 'B', bot: true }] }), k = 0;
    while (st.phase === 'play' && k++ < 3000) {
      const before = st, act = RC.botAction(st, st.turn), seq = st.fx.seq;
      st = RC.apply(st, st.turn, act);
      const fresh = st.fxq.filter(f => f.seq > seq);
      if (act.t === 'end' && st.phase === 'play') {
        const R = fresh.filter(f => f.kind === 'reinforce'), A = fresh.filter(f => f.kind === 'arrive');
        for (const side of [0, 1]) { const want = R.filter(f => f.side === side).reduce((s, f) => s + f.adds.reduce((t, x) => t + x.n, 0), 0) + A.filter(f => f.side === side).reduce((s, f) => s + f.n, 0); if (troops(st, side) - troops(before, side) !== want) reinBad++; }
        for (const f of R) { rein++; for (const x of f.adds) if (!st.armies[x.army] || st.armies[x.army].at !== x.at || st.armies[x.army].side !== f.side) reinBad++; const w = H.flowText(f, st, f.side); if (!w || !w.text.startsWith(`+${f.adds.reduce((s, x) => s + x.n, 0)} recruit`) || !w.text.endsWith(`You have ${troops(st, f.side)} troops.`)) wordsBad++; else if (ex.length < 2) ex.push(w.text); }
        for (const f of A) { arr++; if (RC.count(st.armies[f.army].u) !== f.n || st.armies[f.army].at !== f.at) arrBad++; }
      }
      for (const f of fresh.filter(q => q.kind === 'battle')) {
        bat++; const side = f.side, a0 = troops(before, side), d0 = troops(before, 1 - side), a1 = troops(st, side), d1 = troops(st, 1 - side);
        const extra = fresh.filter(q => q.kind === 'card' && q.seq < f.seq).length; // a skirmish that came first can cost a unit too
        if (!extra && (a0 - a1 !== f.aLost || d0 - d1 < f.dLost)) batBad++;
        const w = H.flowText(f, st, side); if (!w.text.includes(`You lost ${f.aLost}, they lost ${f.dLost}.`)) wordsBad++;
      }
    }
  }
  ok(rein > 300 && reinBad === 0, `recruit effects: ${rein}, each where the troops landed, and each side's troops rise by exactly the recruits and arrivals (${reinBad} wrong)`);
  ok(arr > 20 && arrBad === 0, `arrivals (Cornwallis, Lafayette): ${arr}, each with its army's size (${arrBad} wrong)`);
  ok(bat > 300 && batBad === 0, `battles: ${bat}, the attacker loses exactly what the effect says, the defender at least that (${batBad} wrong)`);
  ok(wordsBad === 0, `the toasts say the numbers: "${ex[0]}"`);
}

// ---------- while you were away ----------
{ let st = G(5, 0); st = RC.apply(st, 0, { t: 'end' }); const seq = st.fx.seq - 6; const buf = st.fxq.filter(f => f.seq > seq);
  while (st.phase === 'play' && st.turn === 1) { const s0 = st.fx.seq; st = RC.apply(st, 1, RC.botAction(st, 1)); buf.push(...st.fxq.filter(f => f.seq > s0)); }
  const L = H.away(buf, H.view(st, 0), 0);
  ok(L.length >= 2 && L.some(l => /^⚔ Battle of /.test(l) || /^(➜|⛵) \w+ (marched|sailed) to /.test(l)) && L.some(l => /^\+\d+ recruits?: /.test(l)), `the Patriots' summary: ${L.join(' / ')}`);
  ok(H.away([{ kind: 'turn', side: 0 }, { kind: 'season', round: 2 }], H.view(st, 0), 0).length === 0, 'a quiet stretch says nothing');
}

// ---------- status lines ----------
{ const st = G(5, 0), v = H.view(st, 0);
  const g0 = H.goalLine(v, 0), g1 = H.goalLine(v, 1); ok(g0.chip === '⛓0/4' && g1.chip === '★2/4' && /^Patriots: capture all four British generals \(0 of 4 so far\)/.test(g0.text) && /^British: hold 4 of the 6 ★ key cities/.test(g1.text), `the trackers: ${g0.chip} "${g0.text}" / ${g1.chip}`);
  const tl = H.troopLine(v, 0); ok(tl.n === troops(st, 0) && /^\d+ troops: \d+ armies and \d+ garrisons\. Next season: .+\.$/.test(tl.text), `the troop counter's card: "${tl.text}"`);
  const ts = H.townStatus(v, 0, T('philadelphia')); ok(/★ key city \(Patriots hold \d of 6\) · \d+ troops here · ⚠ Howe \(7\) can reach it next turn/.test(ts.text), `Philadelphia's status: "${ts.text}"`);
}

// ---------- the tour ----------
ok(H.TOUR.length >= 6 && H.TOUR.length <= 10 && H.TOUR.every(t => t.id && t.title && t.target && t.text.length > 60 && t.text.length < 400), `the tour has ${H.TOUR.length} steps, each with a title, a target and a short text`);
ok(H.TOUR.filter(t => t.wait === 'act').length === 1 && /Try it now/.test(H.TOUR.find(t => t.wait === 'act').text), 'one step says "Try it now" and waits for a real march');
ok(['goal', 'armies', 'march', 'battle', 'skirmish', 'muster', 'navy', 'recruits', 'help'].join() === H.TOUR.map(t => t.id).join(), 'the steps follow a first turn: how to win, your armies, march (try it), battles, skirmish cards, muster, the Royal Navy, recruits and France, help as you play');

// ---------- every advice line is short enough for the dock ----------
{ let longest = ''; for (const seed of [41, 42]) for (const me of [0, 1]) { let st = G(seed, me), k = 0; while (st.phase === 'play' && k++ < 300) { if (k % 2 === 0) { H.clearCache(); for (const x of H.advice(H.view(st, me), me)) if (x.text.length > longest.length) longest = x.text; } st = RC.apply(st, st.turn, RC.botAction(st, st.turn)); } }
  ok(longest.length <= 190, `advice lines stay short (longest ${longest.length}: "${longest}")`); }
{ // the help never changes the state it reads
  const st = G(5, 0), before = JSON.stringify(st), v = H.view(st, 0); H.advice(v, 0); H.intents(v, 0); for (const a of st.armies) H.marchOptions(v, 0, a.id);
  ok(JSON.stringify(st) === before, 'help.js reads the state and never changes it');
}

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
