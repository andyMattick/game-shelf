// node tests/regress-tell-me.js [games]: Gang v Gang explains itself (tell.js), checked over whole bot games.
//  1. every Why? ladder ends at how that side wins, in 5 steps or fewer, repeats nothing, 15 words a sentence or fewer,
//     and every step has its own question (written on the link, so it has to follow from the answer before it);
//  2. what a ride, a job, a bribe, a horse or a hand-over says it will do is what the engine then does (not the luck);
//  3. "no lawman can reach you" and "nobody can be here" are never wrong;
//  4. no leaks: change everything a seat can't see, and its words stay the same (posse, each rival gang);
//  5. every recap line is checked against the engine's own records;
//  6. the safe money on the strip is the money the result counts.
'use strict';
const JJ = require('../engine.js'), G = require('../gang.js'), H = require('../gang-help.js'), T = require('../tell.js');
const N = +process.argv[2] || 24, count = {}, seen = new Set(); let fails = 0;
const ok = (k, c, m) => { count[k] = (count[k] || 0) + 1; if (!c) { fails++; if (fails < 25) console.log('FAIL', k, m); } };
const words = s => s.split(/\s+/).filter(w => /[A-Za-z0-9$]/.test(w)).length, sentences = t => t.split(/(?<=[.!?])\s+/);
const text = t => { if (seen.has(t)) return; seen.add(t); ok('words', typeof t === 'string' && t && !/undefined|NaN|\[object|\$-/.test(t), 'bad text: ' + t); for (const s of sentences(t)) ok('words', words(s) <= 15, `${words(s)} words: ${s}`); };
const linesOK = L => { for (const l of L) { text(l.t); ok('words', /rounds? left\. Riders still/.test(l.t) ? !l.why : l.why && T.TOPICS.includes(l.why[0]), 'no Why?, or one on a plain fact: ' + l.t); } };
const GANG = ['win', 'told', 'rival', 'money', 'end', 'exit', 'fare', 'fund', 'stash', 'step', 'closed', 'luck', 'officers', 'jail', 'seen', 'clothes', 'caught', 'talk', 'ticket', 'horse', 'steal', 'band', 'give', 'hush', 'lie', 'fast', 'reveal'];
const LAW = ['lwin', 'lexit', 'lplace', 'lfund', 'laway', 'catch', 'guess', 'cover', 'guard', 'robbed', 'ltick', 'officer', 'ask', 'track', 'talk'];
ok('ladder', [...new Set(GANG.concat(LAW))].sort().join() === T.TOPICS.slice().sort().join(), 'a topic is not tested');
function ladders(v, seat) {
  for (const k of seat.side === 'j' ? GANG : LAW) { const Q = T.steps(v, seat, k, seat.side), c = Q.map(x => x.t), end = T.chain(v, seat, seat.side === 'j' ? 'win' : 'lwin')[0];
    ok('ladder', c[c.length - 1] === end, `${k} does not end at the win: ${c.join(' / ')}`); ok('ladder', new Set(c).size === c.length, `${k} repeats`); ok('ladder', Q.every(x => /^[^?]{3,48}\?$/.test(x.q || '') && x.q !== 'Why?') && new Set(Q.map(x => x.q)).size === Q.length, `${k}: a step has no question of its own: ${JSON.stringify(Q)}`); ok('ladder', c.length <= 5, `${k} is ${c.length} steps`); c.forEach(text); }
}
const lines = (v, seat, who, o) => { const j = G.jobAt(v, o.to); return T.ride(v, seat, who, o).concat(j && G.jobOpen(v, o.to) && who.length >= j.crew ? T.rob(v, seat, who, o) : []); };
// everything one seat could be told right now, as one string
function allWords(v, seat, st, who) {
  const out = [T.place(v, seat), T.recap(v, seat)]; for (const k of seat.side === 'j' ? GANG : LAW) out.push(T.chain(v, seat, k, seat.side));
  if (seat.side === 'l' && st.turn > 0) for (const L of JJ.lawLegs(v, st.turn).slice(0, 12)) out.push(T.law(v, seat, st.turn, L.to), T.lawTicket(v, st.turn, L.tk), T.officer(v, st.turn, st.jobs[0].stop));
  if (seat.side === 'j' && who) { for (const L of G.groupLegs(v, v.secret, who).slice(0, 14)) out.push(lines(v, seat, who, L)); for (const k of Object.keys(G.BRIBES)) out.push(T.bribe(v, seat, who, k)); out.push(T.horse(v, seat, who, 'buy')); }
  return JSON.stringify(out);
}
const gangView = (st, mine) => H.view(G.maskFor(st, mine), 'j');
for (let g = 0; g < N; g++) {
  const one = g % 8 === 7, players = [{ name: 'A', bot: true, side: 'j' }].concat(one ? [] : [{ name: 'B', bot: true, side: 'j' }], [{ name: 'L', bot: true, side: 'l' }]);
  let st = G.newGame({ players, seed: 4100 + g, secretSeed: 77 + g, short: g % 3 === 2, opts: Object.assign({ rivals: !one }, g % 4 === 1 ? { luck: false } : {}) }), k = 0, safe = new Map(), saidShown = null;
  const seats = one ? [{ side: 'j', mine: [0, 1, 2, 3, 4, 5] }] : G.RIVALS.map(x => ({ side: 'j', mine: x.riders }));
  while (st.phase !== 'over' && k++ < 900) {
    const act = G.botAction(st, st.turn);
    if (st.turn === 0) {
      const r0 = G.nextRider(st), seat = seats.find(s => s.mine.includes(r0)), v = gangView(st, seat.mine), sec = st.secret;
      const band = seat.mine.filter(r => G.onMap(st, sec, r) && !sec.moved[r] && sec.pos[r] === sec.pos[r0]);
      if (k % 3 === 0) ladders(v, seat); const pl = T.place(v, seat); text(pl.top.replace(/ · /g, '. ')); text(pl.sub);
      // 4. a gang's words don't move with the rivals, the officers, or the luck to come
      { const alt = JJ.clone(st), a = alt.secret; for (let r = 0; r < 6; r++) if (!seat.mine.includes(r)) { a.pos[r] = 1 + ((a.pos[r] + 57) % 200); a.carry[r] += 340; a.dest[r] = a.dest[r] ? null : 'mexico'; a.nc[r] = !a.nc[r]; a.hot[r] = 1; a.tk[r] = { h: 0, s: 5, t: 5, b: 5, f: 5 }; }
        a.stashLog = a.stashLog.concat(one ? [] : [{ slot: st.slot - 1, at: a.safe[0], bags: 700, dep: 700, fares: 0, give: {}, who: [seats.find(s => s !== seat).mine[0]], dest: null, to: [] }]); a.stash += one ? 0 : 700; a.rs = 12345; a.lost += 999; a.spent = 999; if (alt.lsec) { const n = JJ.copsWaiting(st); alt.lsec.at = {}; const j = alt.jobs.filter(x => !x.robbed); if (n && j.length) alt.lsec.at[j[g % j.length].stop] = n; alt.lsec.salt = 'other'; }
        ok('leak-gang', allWords(v, seat, st, band) === allWords(gangView(alt, seat.mine), seat, alt, band), `round ${st.slot}: a gang's words changed with what it can't see`); }
      // 5. the recap
      const rc = T.recap(v, seat); if (rc) { text(rc.head); linesOK(rc.lines); const S = rc.lines.map(x => x.t).join(' '), prev = st.slot - 1, dep = sec.stashLog.filter(x => x.slot === prev && seat.mine.includes(x.who[0])).reduce((a, x) => a + (x.dep || 0), 0);
        ok('recap', !!dep === /You stashed/.test(S) && (!dep || S.includes(`You stashed ${G.money(dep)}.`)), 'stash: ' + S);
        const c = st.captures.filter(x => x.slot === st.slot && x.how !== 'prison' && x.how !== 'end'); ok('recap', c.filter(x => x.how === 'caught').length === (S.match(/ landed on /g) || []).length, 'catches: ' + S);
        const lost = c.filter(x => seat.mine.includes(x.who[0])).reduce((a, x) => a + x.bags, 0); ok('recap', !!lost === /You lost \$/.test(S), 'lost: ' + S);
        const m = /will see (\d) of your riders/.exec(S); if (/show-yourself round\. /.test(S) && G.isReveal(st, st.slot)) saidShown = { slot: st.slot, seat, n: m ? +m[1] : 0 }; else ok('recap', !m, 'a show-yourself round that is not one'); }
      // 2 and 3. every ride the band could take: said, then done on a copy
      const legs = G.groupLegs(st, sec, band), tryIt = (o, a) => {
        if (G.check(st, 0, a)) return; const said = lines(v, seat, band, o); linesOK(said); const S = T.sim(v, seat, band, o), n = G.apply(st, 0, a), ev = n.secret.gfx.ev[n.secret.gfx.ev.length - 1]; if (ev.kind !== 'order') return; const L = ev.legs[a.legs.length - 1]; if (!L) return;
        ok('ride', !!L.stash === !!(S.stash && (S.stash.dep || S.stash.paid.length)), 'stash or not at ' + o.to); if (L.stash && S.stash) ok('ride', L.stash.bags === S.stash.dep && L.stash.before === S.stash.before && L.stash.after === S.stash.after && L.stash.to.join() === S.stash.paid.join(), `stash ${JSON.stringify(L.stash)} said ${JSON.stringify(S.stash)}`);
        ok('ride', (L.away || []).join() === S.away.join(), 'away'); ok('ride', (L.clothes || []).join() === S.clothes.join() && (L.broke || []).join() === S.broke.join(), 'clothes');
        if (!L.away && n.phase === 'play') ok('ride', band.reduce((x, r) => x + n.secret.carry[r], 0) === S.purse, `purse ${S.purse}`); };
      const pick = legs.filter((L, i) => G.safeOpen(st, sec, L.to) || G.EXIT_OF[L.to] || i % 5 === k % 5);
      for (const L of pick) { const o = { to: L.to, tk: L.tk }, a = { t: 'ride', who: band, legs: [{ to: L.to, tk: L.tk, mode: L.mode, via: L.via }] }; tryIt(o, a);
        if (JJ.STOP[sec.pos[r0]].stables && !G.horseWhy(st, sec, band, 'buy')) tryIt(Object.assign({ horse: 'buy' }, o), Object.assign({ horse: 'buy' }, a)); }
      if (band.every(r => sec.tk[r].f > 0)) for (const L1 of legs.slice(0, 3)) for (const L2 of legs.slice(0, 4)) for (const to of JJ.ADJ.h[L1.to].slice(0, 3)) { if (L1.tk === 'w') break; void L2; tryIt({ to, tk: 'w', legs: [{ to: L1.to, tk: L1.tk }] }, { t: 'ride', who: band, legs: [{ to: L1.to, tk: L1.tk, mode: L1.mode, via: L1.via }, { to, tk: 'w', mode: 'w', via: 0 }] }); }
      if (st.opts.luck === false) for (const L of legs) { const j = G.jobAt(st, L.to); if (!j || !G.jobOpen(st, L.to) || band.length < j.crew) continue; const n = G.apply(st, 0, { t: 'ride', who: band, legs: [{ to: L.to, tk: L.tk, mode: L.mode, via: L.via, rob: true }] }), ev = n.secret.gfx.ev[n.secret.gfx.ev.length - 1], R = ev.legs[0].rob; if (R.luck !== 'clean') continue;
        const S = T.sim(v, seat, band, { to: L.to, tk: L.tk, rob: true }); ok('job', Math.abs(band.reduce((x, r) => x + ev.legs[0].rob.got[ev.legs[0].rob.crew.indexOf(r)] || x, 0) - j.bags) < 1 && R.got.every(x => Math.abs(x - S.each) <= 10 * R.crew.length), `job pays ${R.got} said ${S.each}`); ok('job', band.every(r => n.secret.nc[r]), 'recognized'); { const w = (st.cops ? st.cops.n : 0) - ((st.cops && st.cops.sprung) || []).reduce((a, x) => a + (x.n || 1), 0), c = T.rob(v, seat, band, { to: L.to, tk: L.tk }).find(x => x.k === 'cops'); ok('job', !!c === JJ.copsWaiting(st) > 0 && (!c || c.t.includes(`has ${JJ.copsWaiting(st)} hidden`)) && w >= 0, 'officers waiting: ' + (c && c.t)); } }
      for (const kind of Object.keys(G.BRIBES)) { const a = { t: 'bribe', who: band, kind }; if (G.check(st, 0, a)) continue; const s = T.bribe(v, seat, band, kind), n = G.apply(st, 0, a); linesOK([s]); ok('pay', band.reduce((x, r) => x + n.secret.carry[r], 0) === s.now && s.cost === G.bribeCost(kind, band.length), 'bribe ' + s.t);
        const sp = x => band.reduce((y, r) => y + Math.max(0, x.secret.carry[r] - 50), 0), m = /stash \$([\d,]+), now \$([\d,]+)/.exec(s.t); ok('pay', m ? +m[1].replace(',', '') === sp(st) && +m[2].replace(',', '') === sp(n) : sp(st) === sp(n), 'left to stash ' + s.t); }
      if (band.length > 1 && sec.carry[band[0]] >= 50) { const s = T.give(v, band[0], band[1], 50), n = G.apply(st, 0, { t: 'give', from: band[0], to: band[1], n: 50 }); linesOK([s]); ok('pay', s.t.includes(`→ ${G.money(n.secret.carry[band[0]])}, `) && s.t.endsWith(`→ ${G.money(n.secret.carry[band[1]])}.`), s.t); }
      // the claim "no lawman can reach you", kept until the posse has ridden
      if (act.t === 'ride') { const to = act.legs[act.legs.length - 1].to; const said = T.ride(v, seat, act.who, { to, tk: act.legs[act.legs.length - 1].tk }).find(x => x.k === 'reach'); if (said) for (const r of act.who) safe.set(r, { yes: /^No lawman/.test(said.t), to }); }
    } else {
      const v = H.view(st, 'l'), seat = { side: 'l' }; ok('leak-law', !v.secret, 'secret in the posse view');
      if (st.turn === 1) { if (k % 2) ladders(v, seat); const pl = T.place(v, seat); text(pl.top.replace(/ · /g, '. ')); text(pl.sub); const rc = T.recap(v, seat); text(rc.head); linesOK(rc.lines); }
      const occ = new Set(G.freeRiders(st, st.secret).map(r => st.secret.pos[r])), pub = JSON.parse(JSON.stringify(v));
      for (const L of JJ.lawLegs(st, st.turn)) { const l = T.law(v, seat, st.turn, L.to); linesOK(l); ok('law', !(/best guess/.test(l[0].t) && !G.possible(G.strip(v)).likely.has(L.to)), 'a best guess that is not a likely stop'); ok('law', !(occ.has(L.to) && /^Nobody can be/.test(l[0].t)), 'said nobody can be at ' + L.to); }
      if (st.turn === 1) { const alt = JJ.clone(st), a = alt.secret; a.pos = a.pos.map(p => 1 + ((p + 41) % 200)); a.carry = a.carry.map(x => x + 500); a.safe = [1, 2, 3]; a.dest = a.dest.map(() => 'canada'); a.stash += 900; a.nc = a.nc.map(x => !x); a.away = a.away.map(x => !x); a.rs = 5;
        const w = allWords(v, seat, st); ok('leak-law', w === allWords(H.view(alt, 'l'), seat, alt), 'the posse\'s words changed with the gang\'s secret'); ok('leak-law', w === allWords(pub, seat, pub), 'the posse\'s words need the secret'); }
    }
    const n = G.apply(st, st.turn, act);
    if (saidShown && n.log.length >= saidShown.slot) { const e = n.log[saidShown.slot - 1], mineShown = n.secret.path[saidShown.slot].pos.filter((p, r) => saidShown.seat.mine.includes(r) && e.shown.includes(p)).length; if (saidShown.n) ok('recap', e.shown.length <= saidShown.n && mineShown >= Math.min(1, e.shown.length), `said ${saidShown.n} seen, was ${e.shown.length}`); saidShown = null; }
    for (const c of n.captures.slice(st.captures.length)) if (c.how === 'caught') for (const r of c.who) if (safe.has(r)) ok('reach', !safe.get(r).yes, `round ${st.slot}: ${G.GANG[r].short} was told no lawman could reach ${safe.get(r).to}`);
    if (st.turn > 0 && n.turn === 0) { for (const r of safe.keys()) ok('reach', true); safe.clear(); }
    st = n;
  }
  ok('end', st.phase === 'over', 'the game ended'); if (!one) for (const kk of [0, 1]) { const M = G.rivalMoney(st, { away: st.reveal.away, carry: st.reveal.carry, stashLog: st.reveal.stashLog })[kk].money; ok('end', M === st.result.rivals.money[kk], 'money'); const last = Object.assign({}, st, { secret: st.reveal }); ok('end', T.safeMoney(last, kk) === M, 'the strip\'s safe money is the result\'s'); }
}
console.log('regress-tell-me:', JSON.stringify(count), `${seen.size} different texts, ${fails} failed`);
if (process.env.V) for (const t of [...seen].filter((_, i, a) => i % Math.ceil(a.length / 90) === 0)) console.log('  ', t);
process.exit(fails ? 1 : 0);
