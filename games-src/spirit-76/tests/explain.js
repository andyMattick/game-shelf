// node tests/explain.js [games]: the game explains itself (help.js), checked without a browser.
// - the 💡 advice line in staged states (fire with its dice and odds, a charge, a ★ place to take, marching off, a
//   threat from the bot's intent, no orders left, nothing worth an order, the other side's turn, the clock);
// - it reads only what the side may see (no peeking): the dice seed and the bots' secret personalities are shuffled,
//   and the advice and the intents must not change;
// - every checklist (move, fire, charge, march off) agrees with SV.check over real all-bot games (default 60);
// - the choices side by side are all legal and list every target in reach;
// - the resource flows: every point and every hit carries the right numbers, and they add up to the score;
// - intents read "Next <side> turn:" and are the bot's own plan; "while you were away"; status lines; the tour's steps.
const SV = require('../engine.js'), H = require('../help.js');
const NG = +process.argv[2] || 60;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const info = m => console.log('     ' + m);
const SCN = SV.SCENARIOS, bi = id => SCN.findIndex(s => s.id === id);
const G = (battle, seed, me) => SV.newGame({ battle, seed: seed || 5, players: [0, 1].map(i => ({ name: i ? 'Bot B' : 'Bot P', bot: i !== (me == null ? 0 : me) })) });
const adv = (st, side) => H.advice(H.view(st, side), side);
const texts = c => c.items.map(i => i.text);
const J = o => JSON.stringify(o);
const play = (st, n) => { for (let k = 0; k < n && st.phase === 'play'; k++) st = SV.apply(st, st.turn, SV.botAction(st, st.turn)); return st; };
// a fresh turn for side s: full orders, every unit ready
const fresh = (st, s) => { st.turn = s; st.orders = st.orderBase[s]; for (const u of st.units) { u.ordered = false; u.moved = 0; u.fired = false; u.charged = false; u.broke = false; } return st; };
const place = (st, id, c, r) => { st.units[id].at = SV.idx(c, r); return st.units[id]; };
const clear = (st, keep) => { for (const u of st.units) if (!keep.includes(u.id)) u.alive = false; };
// every state of a few real bot games, for searching the advice
function* states(n, every) { for (let g = 0; g < n; g++) { let st = SV.newGame({ battle: g % SCN.length, seed: 4000 + g * 17, players: [{ name: 'A', bot: true }, { name: 'B', bot: true }] }), k = 0; while (st.phase === 'play' && k++ < 600) { if (k % (every || 1) === 0) yield st; st = SV.apply(st, st.turn, SV.botAction(st, st.turn)); } } }

// ---------- the advice line, staged ----------
// with the battle's objectives set aside for a staging, so the bot weighs only the units on the field
const noObj = (st, fn) => { const S = SCN[st.bi], o = S.obj; S.obj = []; try { return fn(); } finally { S.obj = o; } };
{ // a volley: a Continental cannon facing a lone British line across open ground at range 2 (guns fire where they stand)
  const st = fresh(G(bi('monmouth'), 5, 0), 0); const a = st.units.find(u => u.side === 0 && u.type === 'cannon'), t = st.units.find(u => u.side === 1 && u.type === 'line');
  clear(st, [a.id, t.id]); place(st, a.id, 6, 4); place(st, t.id, 6, 2); a.o = false; st.map = st.map.split('').map(() => '.').join(''); SV.score(st);
  const L = noObj(st, () => adv(st, 0)), f = L.find(x => x.k === 'fire'), n = SV.fireDice(st, a, t.at), pb = Math.round(H.atLeast(n, t.str) * 100);
  ok(!!f && f === L[0] && new RegExp(`^Fire with your Continental cannon at the British line: ${n} dice, about ${H.hitsWord(n).replace('.', '\\.')} on strength ${t.str}( \\(${pb}% to break it, \\+1 point\\))?\\.$`).test(f.text) && f.act.t === 'fire' && f.act.u === a.id && f.act.at === t.at && !SV.check(st, 0, f.act), `a volley: "${f && f.text}"`);
  // the odds agree with real volleys: hits on average, and how often the target breaks
  t.str = 2; const n2 = SV.fireDice(st, a, t.at), want = H.atLeast(n2, 2); let br = 0, hits = 0; const N = 1500;
  for (let k = 0; k < N; k++) { const s = JSON.parse(J(st)); s.seed = 7919 * k + 13; const r = SV.apply(s, 0, { t: 'fire', u: a.id, at: t.at }); if (!r.units[t.id].alive) br++; hits += r.fxq.filter(e => e.kind === 'fire').pop().dice.filter(x => x >= 5).length; }
  ok(Math.abs(br / N - want) < 0.06 && Math.abs(hits / N - n2 / 3) < 0.08, `the odds agree with ${N} real volleys: ${Math.round(want * 100)}% to break said, ${Math.round(br / N * 100)}% broke; ${(n2 / 3).toFixed(2)} hits said, ${(hits / N).toFixed(2)} rolled`);
}
{ // a charge: dragoons next to weak militia in the open, with no shot to take
  const st = fresh(G(bi('cowpens'), 5, 1), 1); const d = st.units.find(u => u.side === 1 && u.type === 'dragoon'), m = st.units.find(u => u.side === 0 && u.nat === 'mil');
  clear(st, [d.id, m.id]); st.map = st.map.split('').map(() => '.').join(''); place(st, d.id, 6, 4); place(st, m.id, 7, 4); m.str = 1; SV.score(st); d.ordered = true; d.moved = 3; // it has ridden up already: now the charge
  const a = noObj(st, () => adv(st, 1))[0], n = SV.meleeDice(st, d, m.at);
  ok(a.k === 'charge' && a.text.startsWith(`Charge the militia with your British dragoons: ${n} dice on strength 1, ${Math.round(H.atLeast(n, 1) * 100)}% to break it. If it stands, it strikes back. It is already ordered: no order needed.`) && !SV.check(st, 1, a.act), `a charge: "${a.text}"`);
}
{ // a ★ place to take: a British line one hex from the Concord stores, nobody in the way
  const st = fresh(G(bi('lexington'), 5, 1), 1); const u = st.units.find(x => x.side === 1 && x.type === 'line' && x.o);
  clear(st, [u.id, st.units.find(x => x.side === 0).id]); place(st, st.units.find(x => x.side === 0).id, 0, 0); place(st, u.id, 6, 6); st.map = st.map.split('').map((c, i) => i === SV.idx(6, 6) ? 'f' : c === 'r' ? 'r' : '.').join(''); SV.score(st);
  const a = adv(st, 1)[0];
  ok(a.k === 'take' && /^March your British line to Concord stores ★2 \(\d hex(es)?\): \+2 points \(2 of 5\)\./.test(a.text) && !SV.check(st, 1, a.act), `a ★ place to take: "${a.text}"`);
}
{ // marching off: Long Island, a Patriot unit on the Brooklyn edge row
  const st = fresh(G(bi('longisland'), 5, 0), 0), o = SCN[bi('longisland')].obj.find(x => x.type === 'exit'), u = st.units.find(x => x.side === 0 && x.alive);
  place(st, u.id, 3, o.edge); for (const x of st.units) if (x.side === 1) x.at = SV.idx(x.at % 13, 0) === u.at ? x.at : x.at; SV.score(st);
  const L = adv(st, 0), a = L.find(x => x.k === 'exit');
  ok(!!a && a === L[0] && new RegExp(`^March your .+ off the field by ${o.label}: \\+1 \\(\\d+ of \\d+ points\\)\\.`).test(a.text) && !SV.check(st, 0, a.act), `marching off: "${a && a.text}"`);
}
{ // no orders left, every ordered unit done: End turn, with next turn's orders
  const st = fresh(G(bi('trenton'), 5, 0), 0); st.orders = 0; const a = adv(st, 0)[0];
  ok(a.k === 'end' && a.text === `No orders left: tap End turn. Next turn you get ${st.orderBase[0]} orders again.` && a.tab === 'end', `no orders left: "${a.text}"`);
}
{ // nothing worth an order: two units far apart with no objectives in reach
  const st = fresh(G(bi('monmouth'), 5, 0), 0); const c = st.units.find(u => u.side === 0 && u.type === 'cannon') || st.units.find(u => u.side === 0), e = st.units.find(u => u.side === 1);
  clear(st, [c.id, e.id]); place(st, c.id, 0, 8); place(st, e.id, 12, 0); c.type = 'cannon'; c.str = c.max = 2; st.map = st.map.split('').map(() => 'w').join(''); SCN[st.bi]._obj = SCN[st.bi].obj; SCN[st.bi].obj = []; c.fired = true; c.ordered = true; st.orders = 2;
  const a = adv(st, 0)[0]; SCN[st.bi].obj = SCN[st.bi]._obj; delete SCN[st.bi]._obj;
  ok(a.k === 'hold' && a.tab === 'end' && /^Nothing worth an order right now\. Tap End turn/.test(a.text), `nothing worth an order: "${a.text}"`);
}
{ // the other side's turn
  const st = G(bi('lexington'), 5, 0); const a = adv(st, 0)[0];
  ok(st.turn === 1 && a.k === 'wait' && a.text === 'Bot B is giving orders to the British. Hover or tap any unit for its card.', `the other side's turn: "${a.text}"`);
}
{ // the clock: who wins at nightfall, for each kind of battle
  const lex = adv(fresh(G(bi('lexington'), 5, 0), 0), 0).find(x => x.k === 'time'), pr = adv(fresh(G(bi('princeton'), 5, 0), 0), 0).find(x => x.k === 'time'), lx1 = adv(fresh(G(bi('lexington'), 5, 1), 1), 1).find(x => x.k === 'time');
  ok(/^Time is on your side: if neither side reaches its goal by the end of round 10 \(\d+ more rounds\), the Patriots win\.$/.test(lex.text) && /^You need 5 more points by the end of round 10, or the Patriots win\.$/.test(lx1.text) && (SCN[bi('princeton')].time !== 'vp' || /^At nightfall \(after round \d+\) more points wins: you 0, the British 0\.$/.test(pr.text)), `the clock: "${lex.text}" / "${lx1.text}" / "${pr.text}"`);
}
{ // a threat from the bot's intent: the bot's plan hits one of your units hard
  let found = null;
  for (const st of states(30, 3)) { const me = 1 - st.turn; if (st.turn !== me) { const s = JSON.parse(J(st)); s.turn = me; fresh(s, me); s.players[1 - me].bot = true; s.players[me].bot = false; const L = adv(s, me), t = L.find(x => x.k === 'threat' && x.foe != null && x.u != null); if (t) { found = { s, t, me }; break; } } }
  ok(!!found && /^⚠ Next turn the .+ will likely (fire at|charge) your .+: \d+ dice? on strength \d \(\d+% to break it\)\. Pull it back, or hit them first\.$/.test(found.t.text), `a threat from the bot's plan: "${found && found.t.text}"`);
  if (found) { const it = found.t.intent, st = found.t; const a = it.steps.find(x => x.kind === 'fire' || x.kind === 'charge'); ok(a && a.t === st.u && new RegExp(`: ${a.dice} dic?e`).test(st.text), 'its numbers are the intent\'s own dice and target'); }
}

// ---------- the advice reads only what the side may see (no peeking) ----------
function shuffleHidden(st, side, k) {
  const s = JSON.parse(J(st)); s.seed = (s.seed ^ 0x5bd1e995 ^ (k * 7919)) | 0;
  const P = SV.PERSONA_KEYS; s.players.forEach((p, i) => { if (p.bot) p.persona = P[(P.indexOf(p.persona) + 1 + k) % P.length]; });
  return s;
}
{ let same = 0, diff = 0, ints = 0; const bad = [];
  for (let g = 0; g < 10; g++) for (const me of [0, 1]) {
    let st = G(g, 11 + g, me), k = 0;
    while (st.phase === 'play' && k++ < 220) {
      if (k % 3 === 0) {
        const v1 = H.view(st, me), A1 = J(H.advice(v1, me)), I1 = J(H.intents(v1, me));
        const s2 = shuffleHidden(st, me, k), v2 = H.view(s2, me), A2 = J(H.advice(v2, me)), I2 = J(H.intents(v2, me));
        if (A1 === A2 && I1 === I2) same++; else { diff++; if (bad.length < 2) bad.push(`${A1.slice(0, 100)} / ${A2.slice(0, 100)}`); }
        if (I1 !== '[]') ints++;
      }
      st = SV.apply(st, st.turn, SV.botAction(st, st.turn));
    }
  }
  ok(diff === 0 && same > 300 && ints > 100, `no peeking: advice and intents read only the side's view, not the dice seed or the bots' personalities (${same} states, ${ints} with intents, ${diff} changed by hidden information${bad.length ? ': ' + bad.join(' // ') : ''})`);
  const v = H.view(G(0, 5, 0), 0); ok(v.seed === 0 && v.players.every(p => p.persona === null), 'the view has no dice seed and no bot personality in it');
}

// ---------- intents ----------
{ const st = fresh(G(bi('saratoga'), 5, 0), 0), v = H.view(st, 0), I = H.intents(v, 0);
  ok(I.length >= 2 && I.every(it => it.side === 1 && /^Next British turn: the .+ will likely .+\.$/.test(H.intentText(v, it, 0))), `the Patriots' turn at Saratoga: ${I.length} British intents ("${H.intentText(v, I[0], 0)}")`);
  ok(H.intents(H.view(fresh(G(bi('saratoga'), 5, 0), 0), 1), 1).length === 0, 'no intents for a human opponent (people move when they choose)');
  ok(H.intents(H.view(G(bi('lexington'), 5, 0), 0), 0).length === 0, 'no intents while the bot is moving (its real orders are on the field)');
  // the first intent is the bot's real first order, played from the real state with its real personality and dice
  let hit = 0, tot = 0;
  for (let g = 0; g < 40; g++) { let st = SV.newGame({ battle: g % 10, seed: 300 + g, players: [{ name: 'A', bot: true }, { name: 'B', bot: true }] }); st = play(st, 6 + (g % 7) * 3); if (st.phase !== 'play') continue;
    const me = 1 - st.turn; if (st.turn === me) continue; const s = JSON.parse(J(st)); s.players[me].bot = false; while (s.turn !== me && s.phase === 'play') Object.assign(s, SV.apply(s, s.turn, SV.botAction(s, s.turn))); if (s.phase !== 'play') continue;
    const it = H.intents(H.view(s, me), me)[0]; if (!it) continue; const s3 = SV.apply(s, me, { t: 'end' }); const a = SV.botAction(s3, 1 - me); tot++; if (a && a.u === it.u) hit++; }
  ok(tot >= 20 && hit / tot >= 0.4, `the top intent names the unit the real bot orders first, secret personality and all (${hit} of ${tot})`);
}

// ---------- checklists agree with the rules over real games ----------
{ const tally = { move: [0, 0], fire: [0, 0], charge: [0, 0], exit: [0, 0] }, bad = [], why = {}; const t0 = Date.now();
  for (let g = 0; g < NG; g++) {
    let st = SV.newGame({ battle: g % SCN.length, seed: 5000 + g * 31, players: [{ name: 'A', bot: true }, { name: 'B', bot: true }] }), k = 0;
    while (st.phase === 'play' && k++ < 800) {
      if (k % 2 === 0) {
        const side = k % 10 === 0 ? 1 - st.turn : st.turn, v = H.view(st, side);
        const cmp = (key, a) => { const c = H.checklist(v, side, a), e = SV.check(st, side, a), agree = c.ok === !e; tally[key][agree ? 0 : 1]++; if (!agree && bad.length < 8) bad.push(`${key} ${J(a)}: rules "${e}" vs ${texts(c).join(', ')}`); if (!c.ok) why[key + ':' + c.missing[0]] = (why[key + ':' + c.missing[0]] || 0) + 1; };
        const us = st.units.filter(u => u.side === side && (u.alive || k % 8 === 0)).slice(0, 7);
        for (const u of us) {
          for (let i = k % 3; i < st.map.length; i += 3) cmp('move', { t: 'move', u: u.id, to: i });
          for (const e of st.units) if (e.alive && (e.side !== side || k % 6 === 0)) { cmp('fire', { t: 'fire', u: u.id, at: e.at }); cmp('charge', { t: 'charge', u: u.id, at: e.at }); }
          cmp('fire', { t: 'fire', u: u.id, at: (k * 7) % st.map.length }); cmp('charge', { t: 'charge', u: u.id, at: (k * 5) % st.map.length });
          cmp('exit', { t: 'exit', u: u.id });
        }
      }
      st = SV.apply(st, st.turn, SV.botAction(st, st.turn));
    }
  }
  info(`checklists against SV.check: ${Object.keys(tally).map(k => `${k} ${tally[k][0]} agree / ${tally[k][1]} disagree`).join('; ')} (${NG} games, ${Math.round((Date.now() - t0) / 1000)} s)`);
  info(`the first reason given when blocked: ${Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, n]) => `${k} ${n}`).join(', ')}`);
  for (const key in tally) ok(tally[key][1] === 0 && tally[key][0] > (key === 'exit' ? 3000 : 20000), `the ${key} checklist agrees with SV.check (${tally[key][0]} checks${tally[key][1] ? `, ${tally[key][1]} disagree: ${bad.filter(b => b.startsWith(key)).join(' / ')}` : ''})`);
  const reasons = Object.keys(why);
  ok(['move:reach', 'move:dest', 'move:fought', 'fire:range', 'fire:los', 'fire:gun', 'fire:still', 'charge:next', 'charge:fired', 'exit:edge', 'exit:exit', 'move:order'].every(r => reasons.includes(r) || (r === 'move:order' && reasons.some(x => x.endsWith(':order')))), `the checklists name real reasons: out of reach, blocked, taken, out of range, no clear line, dragoons, guns that moved, not next to it, fired already, off the edge row, no way off, no orders (${reasons.length} kinds seen)`);
}
{ // checklist words, with the numbers
  const st = fresh(G(bi('monmouth'), 5, 0), 0), u = st.units.find(x => x.side === 0 && x.type === 'line'), far = SV.idx(u.at % 13, u.at < 50 ? 8 : 0);
  const c = H.checklist(H.view(st, 0), 0, { t: 'move', u: u.id, to: far });
  ok(!c.ok && texts(c).includes(`✓ ${st.orders} of ${st.orderBase[0]} orders left`) && texts(c).some(t => /^✗ it is \d+ hexes away \(it can move 1\)$/.test(t) || /^✗ an empty hex/.test(t)), `a line infantry move too far: ${texts(c).join(' | ')}`);
  const s0 = JSON.parse(J(st)); s0.orders = 0; const c0 = H.checklist(H.view(s0, 0), 0, { t: 'move', u: u.id, to: [...SV.moveTargets(st, u).keys()][0] });
  ok(!c0.ok && texts(c0).includes(`✗ 0 of ${st.orderBase[0]} orders left: tap End turn`), `no orders left: ${texts(c0).join(' | ')}`);
  const dr = st.units.find(x => x.type === 'dragoon'); if (dr) { const s1 = fresh(JSON.parse(J(st)), dr.side); const e = s1.units.find(x => x.side !== dr.side && x.alive); const cd = H.checklist(H.view(s1, dr.side), dr.side, { t: 'fire', u: dr.id, at: e.at }); ok(!cd.ok && texts(cd).includes('✗ dragoons never fire: charge instead'), 'dragoons: "✗ dragoons never fire: charge instead"'); }
  const ex = H.checklist(H.view(st, 0), 0, { t: 'exit', u: u.id }); ok(!ex.ok && /^✗ a way off the field: in this battle the Patriots don't march off$/.test(texts(ex).pop()), `no exit at Monmouth: "${texts(ex).pop()}"`);
  const lx = fresh(G(bi('lexington'), 5, 1), 1), bu = lx.units.find(x => x.side === 1), cx = H.checklist(H.view(lx, 1), 1, { t: 'exit', u: bu.id });
  ok(!cx.ok && texts(cx).pop() === '✗ first reach Concord stores: then units can march off', `Lexington before the stores burn: "${texts(cx).pop()}"`);
}

// ---------- choices side by side ----------
{ let n = 0, badOpt = 0, miss = 0, ex = null;
  for (const st of states(20, 2)) { const v = H.view(st, st.turn); for (const u of st.units.filter(x => x.alive && x.side === st.turn)) {
    const O = H.actionOptions(v, st.turn, u.id); n += O.length; for (const o of O) if (SV.check(st, st.turn, o.act)) badOpt++;
    const can = u.ordered || st.orders > 0, keys = O.map(o => J(o.act)); if (can && O.length < 6 && (SV.fireTargets(st, u).some(at => !keys.includes(J({ t: 'fire', u: u.id, at }))) || SV.chargeTargets(st, u).some(at => !keys.includes(J({ t: 'charge', u: u.id, at }))))) miss++;
    if (!ex && O.length >= 2 && O.some(o => o.kind === 'fire') && O.some(o => o.kind === 'charge')) ex = O.map(o => o.text); } }
  ok(n > 1000 && badOpt === 0 && miss === 0, `a unit's choices: ${n} listed, every one legal, every target in reach listed (${badOpt} illegal, ${miss} incomplete)`);
  ok(!!ex && ex.some(t => /^◎ Fire at .+ (at .+|in the .+|on the .+|\d hex(es)? off): \d+ dic?e, ~[\d.]+ hits? on \d/.test(t)) && ex.some(t => /^⚔ Charge .+ (at .+|in the .+|on the .+|1 hex off): \d+ dic?e on \d, \d+% to break; (it strikes back with \d|no strike back)$/.test(t)), `side by side: ${ex && ex.join(' / ')}`);
}

// ---------- resource flows: every point and every hit carries its numbers ----------
{ let acts = 0, sumBad = 0, broke = 0, brokeBad = 0, pts = 0, hold = 0, obj = 0, exits = 0, hitBad = 0, words = 0, cap = 0; const ex = {};
  for (let g = 0; g < 50; g++) {
    let st = SV.newGame({ battle: g % SCN.length, seed: 8000 + g, players: [{ name: 'A', bot: true }, { name: 'B', bot: true }] }), k = 0;
    while (st.phase === 'play' && k++ < 900) {
      const prev = st, me = g % 2; st = SV.apply(st, st.turn, SV.botAction(st, st.turn)); acts++;
      const F = H.flows(prev, st, me), d = [0, 1].map(s => st.score[s] - prev.score[s]), got = [0, 1].map(s => F.reduce((a, f) => a + f.pts[s], 0));
      if (d[0] !== got[0] || d[1] !== got[1]) { sumBad++; if (sumBad < 3) info(`score ${J(prev.score)} -> ${J(st.score)} but flows say ${J(got)}: ${F.map(f => f.text).join(' / ')}`); }
      const fx = st.fxq.filter(e => e.seq > prev.fx.seq);
      broke += fx.filter(e => e.kind === 'broken').length; if (F.filter(f => f.kind === 'broken').length !== fx.filter(e => e.kind === 'broken').length) brokeBad++;
      for (const f of F) {
        if (f.pts[0] || f.pts[1]) pts++; if (f.kind === 'hold') hold++; if (f.kind === 'objective') obj++; if (f.kind === 'exit') exits++; if (/officer is (captured|taken)/.test(f.text)) cap++;
        if (f.minor) { const e = fx.find(x => x.seq === f.seq && /fire|charge|back/.test(x.kind)); if (!e || f.hits !== e.dice.filter(x => x >= 5).length || !new RegExp(f.hits ? `: ${f.hits} hits?` : ': no hits').test(f.text)) hitBad++; }
        else { const n = f.pts[f.side]; if (n && !new RegExp(`\\+${n}`).test(f.text)) words++; if (!/\d+ of \d+|Patriots \d+, British \d+/.test(f.text)) words++; }
        if (!ex[f.kind]) ex[f.kind] = f.text;
      }
    }
  }
  ok(sumBad === 0 && acts > 3000, `the flows add up to the score after every one of ${acts} orders (${sumBad} wrong)`);
  ok(broke > 200 && brokeBad === 0 && cap > 0, `every broken unit is a flow of +1 (+2 with its officer captured): ${broke} broken, ${cap} officers captured (${brokeBad} wrong)`);
  ok(hold > 20 && obj >= 1 && exits > 10, `places held (${hold}), places reached (${obj}) and units marched off (${exits}) are flows too`);
  ok(hitBad === 0 && words === 0, `every toast says its numbers: hits from the dice, points and the new score (${hitBad + words} wrong)`);
  for (const k of ['fire', 'charge', 'broken', 'hold', 'objective', 'exit']) info(`${k}: "${ex[k]}"`);
}

// ---------- while you were away ----------
{ let st = fresh(G(bi('saratoga'), 9, 0), 0); const prev = st; st = SV.apply(st, 0, { t: 'end' }); const buf = [];
  while (st.phase === 'play' && st.turn === 1) { const p = st; st = SV.apply(st, 1, SV.botAction(st, 1)); buf.push(...H.flows(p, st, 0)); }
  const L = H.away(buf, 0); void prev;
  ok(L.length >= 1 && L.every(l => typeof l === 'string' && l.length < 200), `the Patriots' summary after a British turn at Saratoga: ${L.join(' / ')}`);
  ok(H.away([], 0).length === 0, 'a quiet turn says nothing');
}

// ---------- status lines ----------
{ let st = play(G(bi('bunker'), 21, 0), 40); const v = H.view(st, 0);
  for (const side of [0, 1]) { const s = H.scoreLine(v, side), nums = [...s.text.matchAll(/(\d+) for /g)].map(m => +m[1]).reduce((a, b) => a + b, 0);
    ok(s.n === st.score[side] && nums === st.score[side] && new RegExp(`^${SV.SIDES[side]}: ${st.score[side]} of ${s.need} points`).test(s.text), `${SV.SIDES[side]}' score line adds up: "${s.text}"`); }
  const u = st.units.find(x => x.alive && x.side === 0), us = H.unitStatus(v, 0, u.id);
  ok(/^strength \d of \d · at .+/.test(us.text) && /enemy (unit|units) can hit it next turn \(\d+ dic?e, about [\d.]+ hits?\)|no enemy can shoot or charge it/.test(us.text), `a unit's status line: "${us.text}"`);
  const ol = H.orderLine(H.view(fresh(G(bi('trenton'), 5, 0), 0), 0), 0); ok(/^\d of \d orders left\./.test(ol.text), `the order line: "${ol.text}"`);
}

// ---------- the tour ----------
ok(H.TOUR.length >= 6 && H.TOUR.length <= 10 && H.TOUR.every(t => t.id && t.title && t.target && t.text.length > 60 && t.text.length < 400), `the tour has ${H.TOUR.length} steps, each with a title, a target and a short text`);
ok(H.TOUR.filter(t => t.wait === 'act').length === 1 && /Try it now/.test(H.TOUR.find(t => t.wait === 'act').text), 'one step says "Try it now" and waits for a real order');
ok(['goal', 'units', 'orders', 'act', 'dice', 'terrain', 'objectives', 'campaign', 'help'].join() === H.TOUR.map(t => t.id).join(), 'the steps follow a first turn: how to win, your regiments, orders and officers, move then fight (try it), dice, ground that ends a move, ★ objectives, campaign rewards, help as you play');

// ---------- every advice line is short enough for the dock ----------
{ let longest = ''; for (const st of states(20, 3)) for (const me of [0, 1]) for (const x of H.advice(H.view(st, me), me)) if (x.text.length > longest.length) longest = x.text;
  ok(longest.length <= 220, `advice lines stay short (longest ${longest.length}: "${longest}")`); }
{ // the help never changes the state it is given
  let st = play(G(bi('cowpens'), 3, 0), 30); const before = J(st), v = H.view(st, st.turn), vb = J(v);
  H.advice(v, st.turn); H.intents(v, st.turn); H.intents(H.view(st, 1 - st.turn), 1 - st.turn); for (const u of st.units) { H.unitStatus(v, st.turn, u.id); H.actionOptions(v, st.turn, u.id); H.checklist(v, st.turn, { t: 'move', u: u.id, to: 40 }); }
  const nx = SV.apply(st, st.turn, SV.botAction(st, st.turn)); H.flows(st, nx, 0);
  ok(J(st) === before && J(v) === vb, 'the help functions never change the state or the view they read');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
