// node tests/regress-tell-me.js [games]: every choice says what it does to you, and Why? ends at how you win (tell.js).
// Over whole bot wars, in both theaters, taking turns and in simultaneous rounds, short and to the finish, every seat:
//  1. every Why? ladder takes 1 to 5 steps, ends at how that side wins, repeats no line, no sentence is over 15 words,
//     and every step has its own question (written on the link, so it has to follow from the answer before it);
//     plain facts (money spent, money in, rounds left) have no Why?;
//  2. what a choice says it will do is what the engine then does: a capture's cities, income and owner, a purchase's
//     price, a placement's and a move's new chance to fall, the round a unit can reach a city, and how the war ends;
//  3. no leak: shuffle all the seat can't see (dice, deck, personalities, sealed orders and plans): no word changes;
//  4. every recap line is checked against the board before and after, and the engine's own events.
const E = require('../engine.js'), Bots = require('../bots.js'), H = require('../help.js'), T = require('../tell.js');
const NG = +process.argv[2] || 12, { K, tot } = E;
let pass = 0; const bad = {}, n = {};
const ok = (c, m, more) => { if (c) pass++; else { bad[m] = (bad[m] || 0) + 1; if (bad[m] <= 3) console.log('FAIL ' + m + (more ? ': ' + more : '')); } };
const hit = k => { n[k] = (n[k] || 0) + 1; };
const clone = x => JSON.parse(JSON.stringify(x));
const pairs = new Set(), FACT = /^Your money goes|came in from what you hold|rounds left, with this one|^This is the last round|^Event cards|your friend\.$|no place to put it now/;
const lens = {}, words = l => ok(T.count(l).every(c => c <= T.WORDS), 'a sentence is over 15 words', l);
function ladder(v, pw, w) {
  const Q = T.steps(v, pw, w[0], w[1]), c = Q.map(x => x.t), at = `${w[0]}: ${c.join(' > ')}`; lens[c.length] = (lens[c.length] || 0) + 1; hit('ladders');
  ok(c.length >= 1 && c.length <= 5, 'a ladder is not 1 to 5 steps', at); ok(Q.every(x => /^[^?]{3,48}\?$/.test(x.q || '') && x.q !== 'Why?'), 'a step has no question of its own', JSON.stringify(Q)); ok(new Set(Q.map(x => x.q)).size === Q.length, 'a question is asked twice', JSON.stringify(Q)); Q.forEach(x => pairs.add(x.q + '  ' + x.t)); ok(c[c.length - 1] === T.win(v, pw), 'a ladder does not end at how you win', at);
  ok(new Set(c).size === c.length, 'a ladder repeats a line', at); c.forEach(words); ok(!/undefined|NaN|null|\[object/.test(c.join(' ')), 'a hole in the words', at); return c;
}
const say = (v, pw, ls) => { for (const l of ls) { if (!l) continue; words(l.t); ok(!/undefined|NaN|null|\[object/.test(l.t), 'a hole in the words', l.t); ok(FACT.test(l.t) ? !l.why : l.why && T.topics.includes(l.why[0]), 'a choice has no Why?, or a plain fact has one', l.t); if (l.why) ladder(v, pw, l.why); } };
// everything a seat can be told right now: buying, attacking, moving up, placing, the battle, the cracked orders, its place
function all(v0, pw, talk) {
  const v = v0, out = [], b = E.board(v.th), add = ls => { out.push(ls.map(l => l.t)); if (talk) say(v, pw, ls); };
  const pl = T.place(v, pw); add([{ t: `${pl.a}. ${pl.b}.`, why: pl.why }]);
  for (const k of E.KINDS.concat(['fac', 'stn', 'hut', 'cipher'])) { const a = T.buy(v, pw, k); add(a.lines); out.push(a.short, a.helpShort); if (talk) { words(a.short); words(a.helpShort); } }
  const c = Object.assign({}, v, { turn: pw, step: 'combat', sr: null, battle: null }), from = []; for (let x = 0; x < b.NL; x++) if (E.unitsAt(v, x).some(u => u.pw === pw && E.isLand(u.k) && u.k !== 'aa')) from.push(x);
  for (const x of from.slice(0, 40).filter((_, i) => i % 5 === v.round % 5).slice(0, 3)) {
    const u = E.count(E.unitsAt(v, x).filter(q => q.pw === pw && E.isLand(q.k) && q.k !== 'aa' && q.on == null)); if (!tot(u)) continue;
    for (const o of H.attackOptions(c, pw, x, u).slice(0, 3)) { const a = T.attack(v, pw, x, u, o); add(a.lines); out.push(a.gain, a.warn); hit('attacks'); }
    const to = b.N[x].adj.filter(y => !b.N[y].sea); for (const o of T.spots(v, pw, x, u, to)) { add(o.lines); hit('moves'); }
  }
  if (v.battle) { const s = v.battle.A === pw ? pw : v.battle.D === pw ? pw : -1; if (s >= 0) { add(T.battle(v, pw, v.battle).lines); hit('battles'); } }
  if (v.sr) for (const o of v.sr.intel || []) if (E.isEnemy(v, o.pw, pw)) { const l = T.cracked(v, pw, o); add([l]); hit('cracked'); if (o.to == null) ok(!b.N.some(q => q.vc && l.t.includes(q.vc)), 'a cracked order with a hidden target names a place', l.t); }
  for (const x of b.vcs) { const t = T.mapLine(v, pw, x); out.push(t); if (talk) words(t); }
  return JSON.stringify(out);
}
// what this seat can't see, shuffled (the same list as tests/sim.js, and the other side's sealed plan)
function hide(st, pw) {
  const s = clone(st); s.seed = 987654; s.players.forEach((p, i) => { if (i !== st.ctrl[pw]) p.persona = Object.keys(Bots.PERSONAS)[(i + 3) % 5]; });
  if (s.ev) s.ev.deck = s.ev.deck.slice().reverse();
  const foe = !E.friendly(st, st.turn, pw);
  if (s.sig) { if (foe && s.sig.orders) { s.sig.orders = []; s.sig.decoys = []; } if (!foe) s.sig.tel = null; }
  if (s.sr) { s.sr.plans = null; s.sr.leak = {}; s.sr.s1 = {}; if (s.sr.wait) { s.sr.wait.seal = {}; s.sr.wait.open = {}; } }
  return s;
}
// steps on foot, worked out here by hand, not with the engine's table
function steps(st, pw, from) { const N = E.nodes(st), d = { [from]: 0 }, q = [from]; while (q.length) { const x = q.shift(); for (const y of N[x].adj) if (!N[y].sea && d[y] == null) { d[y] = d[x] + 1; q.push(y); } } return d; }
const worth = u => Object.keys(u || {}).reduce((s, k) => s + (K[k] ? K[k].cost * u[k] : 0), 0);

for (let g = 0; g < NG; g++) {
  const th = g % 2 ? 'pacific' : 'eastern', simul = !!(g & 2), length = g % 3 === 2 ? 'finish' : 'short', seats = th === 'pacific' && g % 4 === 1 ? 3 : 2, target = ['standard', 'easier', 'harder'][g % 3];
  let st = E.newGame({ theater: th, seed: 7100 + g * 31, players: Array.from({ length: seats }, (_, i) => ({ name: 'B' + i, bot: true })), options: { simul, length, target, factories: g % 2 === 0 } });
  const rec = {}; let seq = 0, i = 0, capAt = null;
  const mark = seat => { rec[seat] = { r: st.round, ax: E.vcCount(st, 'axis'), own: st.own.slice(), fx: [] }; };
  for (; i < 30000 && st.phase === 'play'; i++) {
    const pw = E.actor(st), a = Bots.botAction(st, pw), v = E.fog(st, pw);
    if (i % 37 === 0) for (const p of st.players[st.ctrl[pw]].powers.concat(E.POW(st).map(q => q.id)).filter((q, j, l) => l.indexOf(q) === j && E.alive(st, q)).slice(0, 2)) {
      const vv = E.fog(st, p), one = all(vv, p, true); if (i % 3 === 0) { hit('peek checks'); ok(one === all(E.fog(hide(st, p), p), p), 'hidden things change the words', `${th} ${st.step}`); }
      ok(['buy', 'orders', 'react', 'combat', 'noncombat', 'placing', 'battle', 'plan', 'revise', 'reinf'].includes(T.stepTopic(st)), 'a step has no Why?', st.step); ladder(vv, p, [T.stepTopic(st)]); for (const t of ['rounds', 'labels', 'pull', 'cas', 'pick', 'wire', 'mines', 'clash', 'income', 'raid', 'card', 'lostcity']) if (t !== 'lostcity') ladder(vv, p, [t]);
    }
    // 4. the recap at each seat's own buy
    if (st.step === 'buy' || st.step === 'sbuy') for (const s of st.sr ? st.players.map(p => p.id) : [st.ctrl[st.turn]]) {
      const q = rec[s]; if (q && q.r === st.round) continue;
      if (q && q.r === st.round - 1) {
        const pws = st.players[s].powers, me = pws.find(p => E.alive(st, p)); if (me != null) {
          const vv = E.fog(st, me), R = T.recap(vv, me, pws, q.fx), H2 = R.happened; words(R.head); say(vv, me, H2.concat(R.next)); hit('recaps');
          const arrows = H2.map(l => /cities go (\d+) → (\d+)/.exec(l.t)).filter(Boolean).map(m => [+m[1], +m[2]]);
          if (arrows.length && arrows.length < 3) { ok(arrows[0][0] === q.ax && arrows[arrows.length - 1][1] === E.vcCount(st, 'axis'), 'the recap counts cities wrong', JSON.stringify(arrows)); hit('recap cities'); }
          for (let x = 0; x < E.board(th).vcs.length; x++) { const c = E.board(th).vcs[x]; if (E.team(st, q.own[c]) !== E.team(st, st.own[c]) && arrows.length < 3) ok(H2.some(l => l.t.includes('★ ' + E.nodes(st)[c].vc)), 'the recap misses a city that changed hands'); }
          let got = 0, gone = 0; for (let x = 0; x < st.own.length; x++) { if (E.nodes(st)[x].sea || E.nodes(st)[x].vc) continue; const w = pws.includes(q.own[x]), h = pws.includes(st.own[x]); if (!w && h) got++; if (w && !h) gone++; }
          const G = H2.find(l => l.got != null); let dv = 0; for (let x = 0; x < st.own.length; x++) if (!E.nodes(st)[x].sea && !E.nodes(st)[x].vc) dv += (pws.includes(st.own[x]) - pws.includes(q.own[x])) * E.nodes(st)[x].value; ok((G ? G.got : 0) === got && (G ? G.gone : 0) === gone && (G ? G.d : 0) === dv, 'the recap counts land wrong', `${G && G.t} ${got} ${gone} ${dv}`);
          const inc = q.fx.filter(f => f.kind === 'income' && pws.includes(f.pw)).reduce((t, f) => t + f.n, 0), I = H2.find(l => l.inc != null); if (I) ok(I.inc === inc, 'the recap counts income wrong');
          const B = H2.find(l => l.a != null); if (B) { let a1 = 0, d1 = 0; for (const f of q.fx) if (f.kind === 'battleEnd') { if (pws.includes(f.A)) { a1 += worth(f.aLost); d1 += worth(f.dLost); } else if (pws.includes(f.D)) { a1 += worth(f.dLost); d1 += worth(f.aLost); } } ok(B.a === a1 && B.d === d1, 'the recap counts battle losses wrong'); hit('recap battles'); }
        }
      }
      mark(s);
    }
    // 2. what is said against what happens
    let said = null;
    if (st.step === 'buy' && !st.sr) for (const k of ['inf', 'tank', 'ftr']) { if (E.check(st, pw, { t: 'buy', k, n: 1 })) continue; const b = T.buy(v, pw, k), m = /\$(\d+) → \$(\d+)/.exec(b.lines[0].t), s1 = E.apply(st, pw, { t: 'buy', k, n: 1 }); ok(m && +m[1] === st.money[pw] && +m[2] === s1.money[pw], 'a purchase costs something else than it said', b.lines[0].t); hit('buys'); }
    if (i % 11 === 0 && (st.step === 'buy' || st.step === 'sbuy')) for (const k of ['inf', 'tank']) { const r = T.reach(v, pw, k); if (r) { const d = steps(st, pw, r.from)[r.x]; ok(d === r.steps && r.at === st.round + Math.ceil(d / K[k].mv), 'the round a unit reaches a city is wrong', `${d} ${JSON.stringify(r)}`); ok(E.isEnemy(st, st.own[r.x], pw) && !!E.nodes(st)[r.x].vc, 'it names a city the enemy does not hold'); hit('reach'); } }
    if (a.t === 'place' && !st.sr && K[a.k] && !E.isSea(a.k)) { const o = T.spots(v, pw, null, { [a.k]: 1 }, [a.at])[0]; if (o && o.p1 != null && (a.n || 1) === 1) said = s2 => { const f = T.fall(E.fog(s2, pw), pw, a.at); ok(Math.abs(f.p - o.p1) < 1e-9, 'a placement changes the danger by something else', `${o.p1} ${f.p}`); hit('placements'); }; }
    if (!st.sr && (st.step === 'combat' || st.step === 'noncombat') && i % 3 === 0) for (let x = 0; x < E.board(th).NL; x++) {   // walk a whole stack off a place, and look back at it
      const u = {}; for (const q of E.unitsAt(st, x)) if (q.pw === pw && ['inf', 'art', 'tank'].includes(q.k) && q.on == null && E.mvLeft(q) > 0 && !q.cm) u[q.k] = (u[q.k] || 0) + 1; if (!tot(u) || x % 4 !== i % 4) continue;
      if (st.step === 'combat') { const o = H.attackOptions(v, pw, x, u)[0], t = o && T.attack(v, pw, x, u, o), mv = o && { t: 'move', from: x, to: o.to, u }; if (t && t.left && !E.check(st, pw, mv)) { const s1 = E.apply(st, pw, mv), f = T.fall(E.fog(s1, pw), pw, x); if (!s1.fxq.some(q => q.seq > st.fx.seq && q.kind === 'capture')) { ok(Math.abs(f.p - t.left.p1) < 0.12, 'what you leave behind is not as it said', `${t.left.p1} ${f.p}`); hit('left behind'); } } }
      else { const o = T.spots(v, pw, x, u, E.nodes(st)[x].adj.filter(y => !E.nodes(st)[y].sea)).find(q => q.p1 != null), mv = o && { t: 'move', from: x, to: o.x, u }; if (o && !E.check(st, pw, mv)) { const f = T.fall(E.fog(E.apply(st, pw, mv), pw), pw, o.x); ok(Math.abs(f.p - o.p1) < 0.12, 'a move changes the danger by something else', `${o.p1} ${f.p}`); hit('moved up'); } }
    }
    const s2 = E.apply(st, pw, a), news = s2.fxq.filter(f => f.seq > seq); seq = s2.fx.seq; if (said) said(s2);
    const caps = news.filter(f => f.kind === 'capture');
    if (caps.length === 1 && !news.some(f => f.kind === 'income' || f.kind === 'over')) {
      const f = caps[0], t = T.take(E.fog(st, f.by), f.by, f.at); hit('captures');
      ok(t.n0 === E.vcCount(st, 'axis') && t.n1 === E.vcCount(s2, 'axis') && t.to === s2.own[f.at], 'a capture changes the cities by something else than it said', `${JSON.stringify(t)} ${E.vcCount(s2, 'axis')}`);
      const sea = news.some(q => q.kind === 'cas' || q.kind === 'battleEnd') && E.nodes(st)[f.at].sea; if (!sea) ok(t.inc1 === E.incomeOf(s2, f.by).total, 'a capture changes the income by something else than it said', `${t.inc1} ${E.incomeOf(s2, f.by).total}`);
      ok(t.loot === (f.plunder || 0), 'the money grabbed with a capital is wrong'); if (t.ends) { hit('capitals'); capAt = { x: f.at, by: E.team(st, f.by), r: st.round, turn: st.turn }; }
    }
    if (caps.length) for (const f of caps) if (f.at === (capAt || {}).x && E.team(s2, f.by) !== capAt.by) capAt = null;
    for (const s in rec) rec[s].fx.push(...news);
    // a capital held when the turn (or the round) ends is the end of the war, as it said
    if (capAt && s2.phase === 'play' && (s2.round > capAt.r || (!s2.sr && s2.turn !== capAt.turn))) { ok(false, 'a capital was held and the war went on'); capAt = null; }
    st = s2;
  }
  ok(st.phase === 'over', 'a war never ended'); if (st.phase !== 'over') continue;
  // how it ended is one of the ways the last answer names
  const o = T.goal(E.fog(st, 0), 0), byCap = /lost its capital/.test(st.reason), ax = E.vcCount(st, 'axis'); hit('wars');
  if (byCap) ok(o.mine.concat(o.theirs).some(c => st.reason.includes(c)) || capAt, 'the war ended by a capital Why? does not name', st.reason);
  else if (!/army is gone/.test(st.reason)) ok(o.short ? st.round === o.last && (st.winner === 'axis') === (ax >= o.need) : ax >= o.need ? st.winner === 'axis' : st.round === o.last && (st.winner === 'axis') === (ax >= o.late), 'the war ended in a way Why? does not name', st.reason);
}
// each theater, length, mode and side names its own way to win
const seen = new Set(); for (const th of ['eastern', 'pacific']) for (const simul of [false, true]) for (const length of ['short', 'finish']) {
  const st = E.newGame({ theater: th, seed: 3, players: [{ name: 'a' }, { name: 'b' }], options: { simul, length } }), V = E.vic(th, st.opts);
  for (const pw of [0, 1]) { const w = T.win(E.fog(st, pw), pw); words(w); seen.add(w); if (process.env.VERBOSE) console.log(`     ${th} ${simul ? 'rounds' : 'turns'} ${length} ${E.POW(st)[pw].name}: ${w}`); ok(w.includes(String(length === 'short' ? V.axisShort : V.axisFinish)) && w.includes(String(length === 'short' ? V.shortRounds : V.finishCap)), 'how you win misses its own numbers', w); }
  ok(/Moscow/.test(T.win(E.fog(st, 0), 0)) === (th === 'eastern'), 'only a capital that ends the war is named'); ok((th === 'eastern' ? /Berlin/ : /Tokyo/).test(T.win(E.fog(st, 1), 1)), 'the Allies are not told which capital ends the war');
}
for (const k of ['wars', 'ladders', 'attacks', 'moves', 'battles', 'cracked', 'buys', 'reach', 'placements', 'moved up', 'left behind', 'captures', 'capitals', 'recaps', 'recap cities', 'recap battles', 'peek checks']) ok(n[k] > 0, 'nothing checked: ' + k);
console.log(JSON.stringify(n)); console.log('ladder lengths ' + JSON.stringify(lens));
if (process.env.PAIRS) [...pairs].sort().forEach(x => console.log('   ', x));
const nb = Object.values(bad).reduce((a, b) => a + b, 0); console.log(nb ? `${nb} FAILED ${JSON.stringify(bad)}` : `all passed (${pass} checks)`); process.exit(nb ? 1 : 0);
