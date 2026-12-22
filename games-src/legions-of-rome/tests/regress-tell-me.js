// node tests/regress-tell-me.js [games]: the game explains itself (tell.js), checked over whole bot games, no browser.
// - every "Why?" ladder ends at how you win, repeats no line, has 5 steps or fewer, no sentence over 15 words, and its own
//   question on every step (written on the link, so it has to follow from the answer before it); plain facts have no Why?;
// - what a march, a purchase, a deal or a battle says it does to you is what happens when it is played;
// - a march planned while someone else is on turn is told from the same board the map shows, on top of earlier plans;
// - battle odds agree with fights rolled from other dice, and nothing changes the game or reads what a seat can't see;
// - the round's recap adds up to your real change, and every cause it names is in the engine's own events.
const LR = require('../engine.js'), H = require('../help.js');
let T = null; try { T = require('../tell.js'); } catch (e) { console.log('FAIL tell.js is missing: ' + e.message.split('\n')[0]); process.exit(1); }
const GAMES = +(process.argv[2] || 14), LIMIT = 15;
let pass = 0; const bad = {}; const ok = (c, k, m) => { if (c) pass++; else (bad[k] = bad[k] || []).push(m); };
const clone = s => JSON.parse(JSON.stringify(s)), NAMES = ['Marcus', 'Caesar Livia', 'Caesar Galba', 'Caesar Varus', 'Caesar Otho', 'Caesar Flavia'];
const OPTS = [{ years: 5 }, { years: 3, sieges: true }, { years: 0 }, { years: 5, resources: true }, { years: 5, bigBattles: true, richStart: true }, { years: 5, resources: true, sieges: true }, { years: 3, simul: true, sieges: true }];
const words = t => t.replace(/[→·]/g, ' ').split(/\s+/).filter(w => /[\w×+−]/.test(w)).length;
const sentences = t => t.split(/(?<=[.!?])\s+/).filter(Boolean);
let longest = '', maxW = 0;
const said = (t, where) => { ok(typeof t === 'string' && t && !/undefined|NaN|null|\[object/.test(t), 'text', `${where}: ${t}`); for (const s of sentences(String(t))) { const n = words(s); if (n > maxW) { maxW = n; longest = s; } ok(n <= LIMIT, 'words', `${where}: ${n} words: ${s}`); } };
const FACT = /^Nothing changes for you now|^Your points stay the same today|^You stay \d\w\w with|^Say no, and nothing changes|rounds are left\.$|^This is the last round|slows the next march/;
let ladders = 0; const lens = {};
function ladder(v, me, why, where) {
  const Q = T.steps(v, me, why[0], why[1]), c = Q.map(x => x.t); ladders++;
  ok(Q.every(x => /^[^?]{3,48}\?$/.test(x.q || '') && x.q !== 'Why?') && new Set(Q.map(x => x.q)).size === Q.length, 'question', `${why[0]}: ${JSON.stringify(Q)}`); lens[c.length] = (lens[c.length] || 0) + 1;
  ok(T.topics.includes(why[0]), 'topic', `${where}: unknown topic ${why[0]}`);
  ok(c.length >= 1 && c.length <= 5 && (why[0] === 'win' || c.length > 1), 'length', `${where} ${why[0]}: ${c.length} steps`);
  ok(new Set(c).size === c.length, 'repeat', `${where} ${why[0]}: ${c.join(' | ')}`);
  ok(/ wins\./.test(c[c.length - 1]), 'ends', `${where} ${why[0]}: ${c[c.length - 1]}`);
  c.forEach(t => said(t, `why ${why[0]}`));
}
const lines = (v, me, ls, where, deep) => { ok(ls.length > 0, 'empty', where); ls.forEach(l => { said(l.t, where); ok(FACT.test(l.t) ? !l.why : Array.isArray(l.why), 'nowhy', `${where}: ${l.t}`); if (deep && l.why) ladder(v, me, l.why, where); }); };
const rowsOf = (st, me) => T.tab(st, me);
const noTribute = (t, me) => { const f = t.fxq.filter(x => x.kind === 'tribute' && x.pid === me).pop(), s = clone(t); if (f) s.players[me].gold -= f.amount; return s; };
const same = (d, st, me) => { const r = rowsOf(st, me).my; return r && d.to === r.n && d.p1 === r.place && d.land1 === r.land; };
let plans = 0, stacked = 0, marches = 0, wins = 0, losses = 0, buys = 0, deals = 0, recaps = 0, causes = 0, odd = [], battles = 0, lineSum = 0;

for (let g = 0; g < GAMES; g++) {
  const o = OPTS[g % OPTS.length], n = 2 + g % 5, me = g % n;
  let st = LR.newGame({ players: Array.from({ length: n }, (_, i) => ({ name: NAMES[i], bot: true })), options: Object.assign({}, o), seed: 500 + g * 7 });
  let was = null, buf = [], seq = st.fx.seq, step = 0;
  while (st.phase === 'play' && step < 2600) {
    step++;
    const sim = !!st.opts.simul, act = sim ? LR.simNext(st) : st.oly ? LR.olyNext(st) : { pid: st.turn, a: LR.botAction(st, st.turn) }; if (!act || !act.a) break;
    const alive = !st.players[me].out, before = st;
    if (alive && !st.oly && step % 9 === 0) { // every topic, from this seat, now and then
      const v = H.view(st, me), q = v.players.find(p => p.id !== me && !p.out).id, own = LR.P.findIndex((_, i) => v.own[i] === me);
      said(T.now(v, me), 'now'); for (const k of T.topics) ladder(v, me, [k, T.needsArg[k] === 'pid' ? q : T.needsArg[k] === 'prov' ? Math.max(0, own) : undefined], 'topic');
      for (const p of v.players) if (p.id !== me && !p.out) { said(T.rival(v, me, p.id), 'rival'); lines(v, me, T.peace(v, me, p.id, 1 + step % 2), 'peace', true); said(T.refuse(v, me, p.id).t, 'refuse'); lines(v, me, T.betray(v, me, p.id), 'betray', true); }
      if (LR.count(LR.units(v, v.players[me].home, me)) && LR.ownsHome(v, me)) lines(v, me, T.promote(v, me, v.players[me].home), 'promote', true);
      if (!sim) for (const a of H.advice(v, me, { intents: [] })) ladder(v, me, T.adviceWhy(v, me, a), 'advice ' + a.k);
    }
    // the recap at the start of my turn (or of the round), against the real change since the last one
    const fresh = st.fxq.filter(f => f.seq > seq); seq = st.fx.seq; buf.push(...fresh);
    if (alive && !st.oly && (sim ? st.round !== (was ? was.round : 0) && st.step === 'sdiplo' : st.turn === me && st.step === 'move' && (!was || was.round !== st.round))) {
      const v = H.view(st, me);
      if (was) {
        const r = T.recap(v, me, was, buf, st.round % 3 ? [] : H.intents(v, me)); recaps++; said(r.head, 'recap head'); if (r.lines.length) lines(v, me, r.lines, 'recap', true); if (r.next.length) lines(v, me, r.next, 'recap next', true);
        const a = was.rows.find(x => x.pid === me), b = rowsOf(v, me).my;
        if (T.years(v)) { let s = 0; for (const l of r.lines) { const m = /: ([+−])(\d+) points?\.$/.exec(l.t); if (m && !/passed you/.test(l.t)) s += (m[1] === '−' ? -1 : 1) * m[2]; } ok(s === b.n - a.n, 'recapsum', `${s} said, ${b.n - a.n} real: ${r.lines.map(l => l.t).join(' ')}`); lineSum++; }
        for (const l of r.lines) { // each named cause is an event that happened
          const has = f => buf.some(f), P2 = p => T.short(p); let m;
          if ((m = /^You took (.+?): /.exec(l.t))) { causes++; ok(has(f => f.kind === 'conquer' && f.pid === me && P2(f.at) === m[1]), 'cause', l.t); }
          else if ((m = /^(.+) took your (.+?)[:.]/.exec(l.t))) { causes++; ok(has(f => f.kind === 'conquer' && f.was === me && P2(f.at) === m[2]), 'cause', l.t); }
          else if (/^You won a battle/.test(l.t)) { causes++; ok(has(f => f.kind === 'won' && f.winner === me), 'cause', l.t); }
          else if (/ caught your general/.test(l.t)) { causes++; ok(has(f => f.kind === 'captured' && v.leaders[f.leader].pid === me), 'cause', l.t); }
          else if (/ beat you /.test(l.t)) { causes++; ok(has(f => f.kind === 'won' && f.loser === me), 'cause', l.t); }
        }
      }
      was = T.mark(v, me); buf = [];
    }
    const mineNow = alive && act.pid === me && !st.oly && !sim, a = act.a;
    // planning while someone else is on turn: the same words, as if my march began now, and the next plan told on top of the first
    if (alive && !st.oly && !sim && st.turn !== me && step % 7 === 0) {
      const v = H.view(st, me), key = JSON.stringify(v), A = T.ahead(v, me, []); let first = null; ok(!!A, 'ahead', 'no board to plan on');
      if (A) for (const L of v.leaders.filter(l => l.alive && l.pid === me)) {
        const u = L.u && LR.count(L.u) ? { i: L.u.i, c: L.u.c, k: L.u.k } : { i: 0, c: 0, k: 0 }, r = LR.planReach(st, L.id, u), opts = H.marchOptions(A, me, L.id, u);
        ok(opts.length === r.size && opts.every(o => r.has(o.to)), 'aheadreach', `${opts.length} told, ${r.size} on the map`);
        for (const o of opts.slice(0, 2)) { const m = T.march(A, me, L.id, u, o); plans++; ok(!!m && !!m.eff, 'ahead', o.text); if (m) { said(m.head, 'plan'); lines(A, me, m.lines, 'plan ' + m.head, plans % 9 === 0); if (!first && m.d && !m.chance && !/^(Attack|Break)/.test(m.head)) first = { leader: L.id, to: o.to, u, d: m.d }; } }
      }
      if (first) { const B = T.ahead(v, me, [first]), L = B.leaders.find(l => l.alive && l.pid === me && !l.moved && H.marchOptions(B, me, l.id, { i: 0, c: 0, k: 0 }).length); ok(B.leaders[first.leader].loc === first.to, 'aheadmove', 'the first plan is not made');
        if (L) { const o = H.marchOptions(B, me, L.id, { i: 0, c: 0, k: 0 }).find(x => B.own[x.to] === me), m = o && T.march(B, me, L.id, { i: 0, c: 0, k: 0 }, o); if (m && m.d) { stacked++; ok(m.d.from === first.d.to, 'stack', `the second plan starts from ${m.d.from}, the first ends at ${first.d.to}`); } } }
      ok(JSON.stringify(v) === key, 'mutate', 'planning changed the view');
    }
    if (mineNow) {
      const v = H.view(st, me), key = JSON.stringify(v);
      if (st.step === 'move' && a.t === 'move') {
        const L = v.leaders[a.leader], u = { i: a.i | 0, c: a.c | 0, k: a.k | 0 }, opts = H.marchOptions(v, me, a.leader, u);
        for (const op of (step % 3 ? opts.filter(x => x.to === a.to) : opts.slice(0, 8))) {
          const m = T.march(v, me, a.leader, u, op); ok(!!m, 'march', `no words for ${op.text}`); if (!m) continue; marches++;
          said(m.head, 'march'); ok(!!m.eff, 'eff', m.head); lines(v, me, m.lines, 'march ' + m.head, marches % 5 === 0);
          if (!m.d) continue;
          // play it for real (a second copy, the game's own state) and look
          let t = LR.apply(st, me, { t: 'move', leader: a.leader, i: u.i, c: u.c, k: u.k, to: op.to }); const treason = m.head.startsWith('Break'); void treason; void L;
          t = LR.apply(t, me, { t: 'endMove' }); if (t.battles.length) continue; // other fights too: their results would mix in
          if (t.step !== 'battle') { if (t.turn === me) ok(same(m.d, noTribute(t, me), me), 'marchtrue', `${m.head}: said ${m.d.from}→${m.d.to} #${m.d.p1}, real ${JSON.stringify(rowsOf(noTribute(t, me), me).my.n)}`); continue; }
          if (t.battle.at !== op.to || t.battle.sea || m.chance == null) continue;
          let w = 0; const N = 40;
          for (let k = 0; k < N; k++) {
            const s = clone(t); s.seed = 77777 * (k + 3); const e = LR.apply(s, me, { t: 'fight', all: true }), won = e.fxq.filter(f => f.kind === 'won').pop();
            if (won.winner === me) { w++; if (k < 4 && (e.phase === 'over' || e.turn === me) && !e.fxq.some(f => f.kind === 'promote' && f.pid === me)) { wins++; if (e.phase !== 'over') ok(same(m.d, noTribute(e, me), me), 'wintrue', `${m.head}: said ${m.d.to} #${m.d.p1}, real ${rowsOf(noTribute(e, me), me).my.n} #${rowsOf(noTribute(e, me), me).my.place}`); } }
            else if (k < 4) { losses++; const l = m.lines.find(x => /^Lose/.test(x.t)); ok(!!l, 'loseline', m.head); if (l && /You are out/.test(l.t)) ok(e.players[me].out, 'losetrue', l.t); else if (l && T.years(v) && e.turn === me) { const x = /: (\d+) points? less/.exec(l.t); ok(rowsOf(noTribute(e, me), me).my.n - m.d.from === (x ? -x[1] : 0), 'losetrue', `${l.t} real ${rowsOf(noTribute(e, me), me).my.n - m.d.from}`); } }
          }
          odd.push(Math.abs(w / N - m.chance));
        }
      }
      if (st.step === 'battle' && st.battle && a.t !== 'endMove') { const b = T.battle(v, me); battles++; ok(!!b && b.lines.length > 0, 'battle', 'no words'); if (b) lines(v, me, b.lines, 'battle', true); }
      if (st.step === 'buy' && (a.t === 'buy' || step % 5 === 0)) {
        const kinds = ['i', 'c', 'k', 'gen', 'hero', 'galley', 'city', 'fort', 'road'].concat(LR.resOn(v) ? ['fortS', 'worker', 'mine'] : []).concat(LR.resOn(v) && LR.deepOn(v) ? ['fortR'] : []);
        for (const k of kinds) for (const q of k === 'i' ? [1, 3] : [1]) {
          const b = T.buy(v, me, k, { n: q, wood: 99, stone: 99 }); buys++; lines(v, me, b.lines, 'buy ' + k, buys % 7 === 0); if (b.short != null) { said(b.short, 'buy ' + k); ok(b.short.length > 0 && b.short.length < 44, 'short', `${k}: "${b.short}"`); }
          if (b.none || b.poor) continue; const t = LR.apply(st, me, b.act), r = rowsOf(t, me).my; ok(r.n === b.d.to && r.place === b.d.p1 && t.players[me].gold === b.d.gold[1], 'buytrue', `${k}: said ${b.d.to} #${b.d.p1}, real ${r.n} #${r.place}`);
        }
        for (const m of LR.mercMarket(v)) lines(v, me, T.merc(v, me, m, LR.mercPrice(v, me, m)), 'merc', true);
        said(T.keep(v, me), 'keep');
      }
      ok(JSON.stringify(v) === key, 'changed', 'the words changed the game they read');
      if (step % 4 === 0) { // no leak: other personalities, other dice, other Caesars' envoys and secrets
        const x = clone(st); x.seed = (x.seed ^ 0x5bd1e995) | 0; x.players.forEach((p, i) => { if (i !== me) p.persona = LR.PERSONA_KEYS[(i * 3 + step) % LR.PERSONA_KEYS.length]; }); x.offers = x.offers.concat([{ from: (me + 1) % n, to: (me + 2) % n, years: 1, round: x.round }]);
        const say = s => { const w = H.view(s, me), out = [T.now(w, me)]; for (const l of w.leaders) if (w.step === 'move' && l.alive && !l.moved && l.pid === me && LR.count(l.u)) for (const op of H.marchOptions(w, me, l.id, l.u).slice(0, 3)) out.push(T.march(w, me, l.id, l.u, op)); if (w.step === 'buy') out.push(T.buy(w, me, 'city'), T.buy(w, me, 'gen')); if (w.step === 'battle') out.push(T.battle(w, me)); return JSON.stringify(out); };
        ok(n < 3 || say(st) === say(x), 'leak', 'the words changed with something hidden');
      }
    }
    // an offer made to me: the words, then the real answer
    for (const of of alive && !sim && !st.oly ? [{ from: (me + 1) % n, to: me, years: 1, round: st.round }] : []) if (step % 23 === 0 && !st.players[of.from].out && !LR.atPeace(st, me, of.from)) {
      const v = H.view(st, me), ls = T.deal(v, me, of), t0 = clone(st); t0.offers = [of]; const t = LR.apply(t0, me, { t: 'answer', from: of.from, yes: true }); deals++; lines(v, me, ls, 'deal', true);
      ok(rowsOf(t, me).my.n === rowsOf(st, me).my.n === ls.some(l => /stay the same/.test(l.t)), 'dealtrue', ls.map(l => l.t).join(' '));
    }
    if (alive && !sim && step % 17 === 0) for (const l of st.leaders.filter(x => !x.alive && x.held === me && !st.players[x.pid].out).slice(0, 1)) { // a ransom for my prisoner
      const of = { kind: 'ransom', from: l.pid, to: me, leader: l.id, gold: Math.min(60, st.players[l.pid].gold), round: st.round }; if (of.gold < 1 || st.oly) continue;
      const v = H.view(st, me), ls = T.deal(v, me, of), t0 = clone(st); t0.offers = [of]; const t = LR.apply(t0, me, { t: 'answer', from: of.from, yes: true }), r = rowsOf(t, me).my.n; deals++; lines(v, me, ls, 'ransom', true);
      const m = /^You: (?:land pays )?(\d+) → (\d+)/.exec((ls.find(x => /^You:/.test(x.t)) || {}).t || ''); ok(m ? +m[2] === r : r === rowsOf(st, me).my.n, 'dealtrue', ls.map(x => x.t).join(' ') + ' real ' + r);
    }
    if (alive && st.oly && st.step === 'olyEnter') { const v = H.view(st, me), gs = v.leaders.filter(l => l.alive && l.pid === me && l.kind === 'general').slice(0, 2).map(l => l.id), hm = LR.P.findIndex((_, p) => LR.count(LR.units(v, p, me)) > 0); lines(v, me, T.games(v, me, { from: hm < 0 ? [] : [{ at: hm, i: LR.units(v, hm, me).i ? 1 : 0, c: 0, k: 0 }], gens: gs }), 'games', true); }
    if (alive && st.oly && st.step === 'olyPick' && st.oly.pickers[st.oly.pi] === me) { const v = H.view(st, me); v.oly.bundles.forEach((b, i) => { if (b.taken != null || LR.olyBundleBlock(v, me, b)) return; const ls = T.prize(v, me, i), t = LR.apply(st, me, { t: 'olyPick', b: i }), m = /→ (\d+) point/.exec((ls.find(x => /^You:/.test(x.t)) || {}).t || ''); lines(v, me, ls, 'prize', true); if (T.years(v)) ok((m ? +m[1] : rowsOf(st, me).my.n) === rowsOf(t, me).my.n, 'prizetrue', b.kind + ': ' + ls.map(x => x.t).join(' ')); }); }
    // simultaneous orders: my own secret turn, read as the screen reads it
    if (alive && sim && act.pid === me && !st.oly && (st.step === 'sbuy' || st.step === 'sorders')) {
      const v = H.view(LR.simProj(st, me, st.step === 'sbuy' ? 'buy' : 'move'), me);
      if (st.step === 'sbuy') for (const k of ['i', 'gen', 'city', 'fort', 'galley']) { const b = T.buy(v, me, k); buys++; lines(v, me, b.lines, 'sim buy ' + k); }
      else if (a.t === 'order' && a.leader != null) { const u = { i: a.i | 0, c: a.c | 0, k: a.k | 0 }; for (const op of H.marchOptions(v, me, a.leader, u).slice(0, 3)) { const m = T.march(v, me, a.leader, u, op); ok(!!m, 'march', 'sim ' + op.text); if (m) { marches++; ok(m.chance == null, 'simodds', m.head); said(m.head, 'sim march'); lines(v, me, m.lines, 'sim march', true); } } }
    }
    st = LR.apply(st, act.pid, act.a); void before;
  }
}
const avg = odd.length ? odd.reduce((a, b) => a + b, 0) / odd.length : 0; ok(!odd.length || avg < 0.09, 'odds', `average gap ${avg.toFixed(3)}`);
ok(marches > 50 && buys > 50 && recaps > 20 && wins > 5 && losses > 5 && causes > 10 && plans > 50 && stacked > 5, 'coverage', JSON.stringify({ plans, stacked, marches, buys, recaps, wins, losses, causes }));
for (const k in bad) console.log(`FAIL ${k} (${bad[k].length}): ${[...new Set(bad[k])].slice(0, 4).join('\n       ')}`);
console.log(`${GAMES} games: ${ladders} ladders (steps ${JSON.stringify(lens)}), longest sentence ${maxW} words ("${longest}")`);
console.log(`${plans} planned marches told, ${stacked} on top of another; ${marches} marches, ${wins} wins and ${losses} losses played out, ${odd.length} odds checked (average gap ${avg.toFixed(3)}), ${battles} battles, ${buys} purchases, ${deals} deals, ${recaps} recaps with ${causes} causes`);
console.log(`${pass} passed, ${Object.values(bad).reduce((a, b) => a + b.length, 0)} failed`); process.exit(Object.keys(bad).length ? 1 : 0);
