// The words that say what a choice does, and Why? (pipeline brief 14; Andy, 2026-12-22: "explaining the game to a 5 year
// old who can't stop asking why, why, why"). Whole bot games through the engine, checking tell.js at every step:
//   1. every Why? ladder ends at how you win in 5 steps or fewer, repeats nothing, no sentence is over 15 words, and
//      every step has its own question (written on the link, so it has to follow from the answer before it)
//   2. what a choice says is what happens: nudges, pulling out, the merge, Debate gains, a card's most votes, the results
//   3. no leak: shuffle everything the seat can't see (hands, face-down cards, the dice) and no word changes
//   4. Good / Fair / Long shot means something: cards called Good win more of their votes than Fair, and Fair than Long shot
// node tests/regress-tell-me.js [games]
const O = require('../engine.js'), B = require('../bots.js'), T = require('../tell.js');
const N = +process.argv[2] || 60, clone = O.clone, bad = {}, cnt = {};
const ok = (k, c, m) => { cnt[k] = (cnt[k] || 0) + 1; if (!c) (bad[k] = bad[k] || []).push(m); };
let R = 7; const rnd = (n) => { R = (Math.imul(R, 1103515245) + 12345) >>> 0; return (R >>> 8) % n; };
const NAMES = O.REGIONS.concat(Object.values(O.ISSUES), O.EVENTS.map((e) => e.name), O.DEBATE_EFFECTS.map((e) => e.name), ['Spud Bot', 'Auto-Artichoke', 'Mecha-Marrow']).sort((a, b) => b.length - a.length);
const words = (s) => { NAMES.forEach((n) => { s = s.split(n).join('X'); }); return s.split(/(?<=[.!?])\s+/).map((x) => x.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length); };
const say = (t) => { if (t == null) return; ok('words', Math.max(...words(t)) <= 15 && !/undefined|NaN|null|\[object/.test(t), t); };

// everything the screens can say to this seat now
function all(g, me) {
  const s = O.stageOf(g), out = [], ask = [{ topic: 'place' }, { topic: 'token' }, { topic: 'win' }, { topic: 'help' }]; if (g.event) ask.push({ topic: 'event' });
  const p = g.players.find((x) => x.id === me); out.push(T.place(g, me).text, T.ahead(T.place(g, me)), T.strip(g, me), T.event(g, me), T.help(g, me));
  if (s === 'cardplay' && !(g.submitted || {})[me]) { ask.push({ topic: 'hold' }); p.hand.forEach((c) => T.options(g, me, c).forEach((o) => { out.push(JSON.stringify(o)); ask.push({ topic: 'card', cid: c, sid: o.sid }); })); const a = {}; p.hand.slice(0, 3).forEach((c, i) => { a[c] = g.states[i].id; }); out.push(T.plan(g, me, a).t, T.plan(g, me, {}).t); }
  if (s === 'debate' && !g.debateResolved) { const d = T.debate(g, me); ask.push({ topic: 'debate' }); out.push(d.passT); d.list.forEach((o) => out.push(o.t)); if (d.look) out.push(d.look.keep, d.look.swap); }
  if (s === 'results') { const r = T.results(g, me); out.push(r.t, r.end); r.rows.forEach((x) => { r.rows && x.lines.forEach((l) => out.push(l)); }); g.states.forEach((x) => ask.push({ topic: 'state', sid: x.id }));
    const n = T.nudges(g, me); n.list.forEach((o) => { out.push(T.nudgeText(o)); ask.push({ topic: 'nudge', sid: o.sid, idx: o.idx, dir: o.dir }); }); ask.push({ topic: 'pass' }); const c = T.caught(g, me); if (c) { out.push(c.go, c.quit); ask.push({ topic: 'quit' }); } }
  if (s === 'consolidation') { const m = T.merge(g, me); if (m) out.push(m.t, m.more); ask.push({ topic: 'merge' }); }
  if (s === 'end') { out.push(T.final(g, me)); ask.push({ topic: 'final' }); ask.splice(0, 5, { topic: 'place' }); }
  return { out: out.filter((x) => x != null), ask };
}
// the same game with everything this seat can't see mixed up
function mixed(g, me) {
  const t = clone(g), s = O.stageOf(g); t.rng = rnd(1e9);
  t.players.forEach((p) => { if (p.id !== me) p.hand = p.hand.map(() => O.DECK[rnd(60)].id); });
  if (s === 'cardplay') t.states.forEach((x) => Object.keys(x.plays).forEach((k) => { if (k !== me) x.plays[k].cardId = O.DECK[rnd(60)].id; }));
  if (t.redraw && t.redraw.playerId !== me) t.redraw.card = clone(O.DECK[rnd(60)]);
  return t;
}
const votes = (g, me) => T.place(g, me).votes;
const chains = new Map(); // CHAINS=1 prints one of each, to read aloud
const grade = [[0, 0], [0, 0], [0, 0]];
for (let i = 0; i < N; i++) {
  const names = ['You', 'Auto-Artichoke', 'Radbot', 'Cybercelery', 'Spud Bot'];
  let g = O.newGame({ seed: 100 + i * 17, noMerge: i % 5 === 4, noDebate: i % 7 === 6, players: names.map((n, k) => ({ id: 's' + k, name: n, isBot: !!k })) }), guard = 0;
  const me = 's0'; let pred = null;
  while (!O.isOver(g) && guard++ < 400) {
    const s = O.stageOf(g), w = O.waiting(g)[0], mine = w === me || s === 'consolidation';
    if (mine || rnd(6) === 0) {
      const A = all(g, me);
      A.out.forEach((t) => { if (t[0] !== '{') say(t); });
      ok('leak', JSON.stringify(A) === JSON.stringify(all(mixed(g, me), me)), `${s} r${g.round}`);
      A.ask.forEach((a) => {
        const L = T.ladder(g, me, a), last = L[L.length - 1]; ok('ends', last.topic === 'win' && last.t.startsWith(T.GOAL), JSON.stringify(a) + ' ' + L.map((x) => x.topic).join('>'));
        ok('repeat', new Set(L.map((x) => x.t)).size === L.length, L.map((x) => x.t).join(' | ')); ok('steps', L.length <= 5, L.map((x) => x.topic).join('>')); ok('question', L.every((x) => /^[^?]{3,60}\?$/.test(x.q || '')) && new Set(L.map((x) => x.q)).size === L.length && L.slice(0, -1).every((x) => x.next.q), JSON.stringify(L.map((x) => x.q))); if (process.env.CHAINS) { const k = L.map((x) => x.topic).join('>') + (a.topic === 'event' ? g.event.type : a.topic === 'debate' ? g.debateActionId : ''); if (!chains.has(k)) chains.set(k, L.map((x) => `[${x.q}] ${x.t}`).join(' ')); } L.forEach((x) => { say(x.t); say(x.q); });
      });
    }
    let a = B.botAction(g, w);
    if (w === me) {
      if (s === 'results' && (g.tokenTurnIdx || 0) < 5 && !g.pendingCatch && !g.withdrawn) { const n = T.nudges(g, me); if (n.can && n.list.length && rnd(3)) { const o = n.list[rnd(n.list.length)]; a = { t: 'nudge', stateId: o.sid, issueIdx: o.idx, dir: o.dir }; const h = O.apply(g, me, a); if (!h.pendingCatch) { const v0 = votes(T.scored(g), me), v1 = votes(T.scored(h), me); ok('nudge', v1 - v0 === o.d, `${v1 - v0} not ${o.d}`); } } }
      if (g.pendingCatch) { const c = T.caught(g, me), h = O.apply(g, me, { t: 'withdraw' }); ok('withdraw', votes(T.scored(h), me) === c.out.b.votes && c.quit.includes(`→ ${c.out.b.votes}`), c.quit); if (!c.can || rnd(2)) a = { t: 'withdraw' }; else a = { t: 'doubleDown' }; }
      if (s === 'debate' && !g.debateResolved) { const d = T.debate(g, me);
        if (d.look) a = { t: 'redrawDecide', swap: d.look.can && !!rnd(2) };
        else { d.list.forEach((o) => { const act = Object.assign({ t: o.look ? 'redrawDraw' : 'debateAct' }, o.a), e = O.check(g, me, act); ok('debate', o.can ? !e : /token/.test(e || ''), `${d.id} ${JSON.stringify(o.a)} ${e}`); if (o.can && !e && !o.look) { const h = O.apply(g, me, act), q = h.players.find((p) => p.id === me); ok('debate', g.players.find((p) => p.id === me).tokens - q.tokens === (d.id === 'tokengrab' ? -1 : o.cost), 'cost ' + d.id); if (d.id === 'votegrab') ok('debate', o.t.includes(`→ ${votes(h, me)} votes`), o.t); } });
          const c = d.list.filter((o) => o.can); a = c.length && rnd(4) ? Object.assign({ t: d.id === 'redraw' ? 'redrawDraw' : 'debateAct' }, c[rnd(c.length)].a) : { t: 'debatePass' }; } }
    }
    if (s === 'cardplay' && a.t === 'submit') {
      const p = w; Object.entries(a.plays).forEach(([c, sid]) => { const k = T.card(g, p, c, sid), t = clone(O.apply(g, p, a)), st = t.states.find((x) => x.id === sid); st.plays = { [p]: st.plays[p] }; ok('up', (O.resolveState(t, st).totals[p] || 0) === k.up && k.up === k.issues.reduce((n, x) => n + x.w, 0), `${k.up}`); pred = pred || []; pred.push([g.round, p, sid, k]); });
    }
    if (s === 'consolidation' && a.t === 'consolidate') { const m = T.merge(g, me), h = O.apply(g, w, a), q = T.place(h, me); ok('merge', !m || (/join up/.test(m.t) ? m.t.includes(`→ ${q.votes} votes`) && q.team : !q.team) && m.t.includes(q.text), m && m.t); }
    if (s === 'results' && a.t === 'finalize') {
      const r = T.results(g, me), h = O.apply(g, w, a), q = h.players.find((p) => p.id === me); if (!O.isOver(h)) ok('results', q.personalVotes === r.after.mine && r.rows.reduce((n, x) => n + x.votes, 0) === r.got, r.t);
      if (O.isOver(h)) ok('end count', h.coalitions[q.coalition].finalTotal === r.after.end.votes && T.place(h, me).text === r.after.end.text, `${r.end} vs ${T.place(h, me).text}`);
      pred.forEach(([, p, sid, k]) => { const st = g.states.find((x) => x.id === sid), z = st.plays[p] && O.resolveState(g, st); if (!z) return; k.issues.forEach((x) => { grade[k.k][1] += x.w; if (z.issueResults[x.idx].winnerId === p) grade[k.k][0] += x.w; }); }); pred = null;
      if (!O.isOver(h) && h.round > g.round) say(T.recap(g, h, me));
    }
    g = O.apply(g, w, a);
  }
  ok('finish', O.isOver(g), 'stuck'); { const A = all(g, me); A.out.forEach(say); A.ask.forEach((a) => T.ladder(g, me, a).forEach((x) => say(x.t))); }
}
const pc = grade.map(([a, b]) => Math.round(100 * a / b));
ok('grade', pc[0] > pc[1] + 5 && pc[1] > pc[2] + 5, `Good wins ${pc[0]}% of its votes, Fair ${pc[1]}%, Long shot ${pc[2]}%`);
console.log(`cards: Good wins ${pc[0]}% of its votes, Fair ${pc[1]}%, Long shot ${pc[2]}%`);
let f = 0; Object.keys(cnt).forEach((k) => { const b = [...new Set(bad[k] || [])]; if (b.length) f++; console.log(`${b.length ? 'FAIL' : 'ok  '} ${k} (${cnt[k]} checked)${b.length ? ': ' + (bad[k].length) + '\n     ' + b.slice(0, 6).join('\n     ') : ''}`); });
for (const c of chains.values()) console.log('  ' + c);
console.log(f ? `FAIL: ${f} check(s)` : 'ok'); process.exit(f ? 1 : 0);
