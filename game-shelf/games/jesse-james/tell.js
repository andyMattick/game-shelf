/* Chasing Jesse James, Gang v Gang: why, why, why (pure words, no screen code).
 *   JJTell.place(v, seat)            how you stand, in two short lines: { top, sub, why }
 *   JJTell.ride(v, seat, who, o)     what ending a ride at a stop does to the band: lines { k, t, good, bad, why }
 *   JJTell.rob(v, seat, who, o)      what pulling the job there does: the same kind of lines
 *   JJTell.law(v, seat, pi, to)      what a lawman's ride does to the hunt: the same kind of lines
 *   JJTell.bribe / horse / give      what paying does to the band's money
 *   JJTell.recap(v, seat)            the round just finished: what changed for you, why, and what is coming
 *   JJTell.chain(v, seat, topic, a)  the answers to "Why?", one step deeper each time, always ending at how you win
 * seat = { side: 'j', mine: [your riders] } or { side: 'l' }; v = JJGHelp.view(...) of what that seat may see: a gang's
 * view has the rival gang masked (JJG.maskFor), the posse's has no secret at all. Never read here: the rivals' riders,
 * this round's robberies in the shared secret (sec.robs, sec.lost, sec.spent), the luck to come, the officers' stops on
 * a gang's screen, or which country a fare will be for. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const JJ = node ? require('./engine.js') : root.JJ, G = node ? require('./gang.js') : root.JJG, H = node ? require('./gang-help.js') : root.JJGHelp;
  const STOP = JJ.STOP, D = JJ.D, MON = G.MONEY, $ = G.money, T = {};
  const nm = id => STOP[id].name, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, sum = a => a.reduce((x, y) => x + y, 0);
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const riv = v => !!v.opts.rivals, kOf = (v, seat) => riv(v) ? G.rivalOf(seat.mine[0]) : 0;
  const gName = (v, k) => !riv(v) ? 'The gang' : k ? 'The Younger gang' : 'Jesse\'s gang';
  const leads = v => riv(v) ? [0, G.RIVALS[1].riders[0]] : [0], leadName = r => r ? 'Bob Younger' : 'Jesse';
  const RIDE = { h: 'horse', s: 'stagecoach', t: 'train' };

  // ---------- your things ----------
  // the money nobody can take any more: stashed, plus what riders who got away carried out
  function safeMoney(v, k) { const s = v.secret; return riv(v) ? G.rivalMoney(v, s)[k].money : s.stash + sum(s.away.map((a, r) => (a ? s.carry[r] : 0))); }
  // what the telegraph said each gang took (public)
  const robbed = (v, k) => sum(v.log.flatMap(e => e.robs).filter(x => x.who && x.who.length && (!riv(v) || G.rivalOf(x.who[0]) === k)).map(x => x.bags || 0));
  const caughtN = v => v.gang.filter(g => g.out === 'caught').length, jailN = v => v.gang.filter(g => g.out === 'jailed').length;
  T.safeMoney = safeMoney; T.robbed = robbed;

  T.place = (v, seat) => {
    if (seat.side === 'l') {
      const c = caughtN(v), j = jailN(v), free = leads(v).filter(r => v.gang[r].out !== 'caught').map(leadName);
      const top = `Caught ${c} of 6${j ? `, ${j} in jail` : ''}${v.awayN ? ` · ${v.awayN} got away` : ''}`;
      return { top, sub: !free.length ? 'You have every leader. The law wins.' : `To win, stop ${free.join(' and ')} getting away.`, why: ['lplace'] };
    }
    const k = kOf(v, seat), sec = v.secret; if (!sec) return null;
    const out = seat.mine.filter(r => sec.away[r]).length, live = seat.mine.filter(r => G.onMap(v, sec, r)), fares = live.filter(r => sec.dest[r]);
    const top = !G.fundOpen(v, sec, k) ? `${$(G.fundOf(v, sec, k))} of ${$(G.fundTarget(v, k))} stashed for a way out` : `${$(safeMoney(v, k))} safe${out ? ` · ${out} got away` : ''}${live.length ? ` · ${fares.length} of ${live.length} can leave` : ''}`;
    return { top, sub: riv(v) ? `Robbed: you ${$(robbed(v, k))}, ${k ? 'Jesse\'s gang' : 'the Youngers'} ${$(robbed(v, 1 - k))}` : `${out} of 6 riders are out`, why: [G.fundOpen(v, sec, k) ? 'money' : 'fund'] };
  };

  // ---------- a gang's ride, tried out by the rules (no luck in it: a job counts as its posted pay, and says so) ----------
  // o: { to, tk, horse, legs: [rides already picked this round] , rob }
  function sim(v, seat, who, o) {
    const sec = v.secret, k = kOf(v, seat), S = { carry: {}, nc: {}, mt: {}, dest: {}, clothes: [], broke: [], away: [], unknown: false, stash: null, from: sec.pos[who[0]] };
    for (const r of who) { S.carry[r] = sec.carry[r]; S.nc[r] = !!sec.nc[r]; S.mt[r] = G.mtOf(sec, r); S.dest[r] = sec.dest[r]; }
    if (o.horse) for (const r of who) if (G.needsHorse(sec, r)) { S.mt[r] = true; if (o.horse === 'buy') S.carry[r] -= MON.horse; }
    const legs = (o.legs || []).concat([{ to: o.to, tk: o.tk || 'h', rob: o.rob }]);
    legs.forEach((L, i) => {
      const last = i === legs.length - 1; if (last) S.from = i ? legs[i - 1].to : sec.pos[who[0]];
      if (last) { S.clothes = []; S.broke = []; S.stash = null; }
      if (STOP[L.to].store) for (const r of who) if (S.nc[r]) { if (S.carry[r] >= MON.clothes) { S.carry[r] -= MON.clothes; S.nc[r] = false; S.clothes.push(r); } else S.broke.push(r); }
      if (!JJ.keepsHorse(L.tk)) for (const r of who) S.mt[r] = false;
      if (L.rob) { // the pay is luck: posted pay on the ride that robs, and unknown on the ride after it
        const j = G.jobAt(v, L.to), crew = who.slice().sort((a, b) => S.carry[a] - S.carry[b] || a - b).slice(0, j.crew);
        if (last) { S.each = Math.floor(j.bags / 10 / crew.length) * 10; S.crew = crew; for (const r of crew) S.carry[r] += j.bags / crew.length; } else S.unknown = true;
        for (const r of who) S.nc[r] = true;
      }
      if (G.safeOpen(v, sec, L.to)) {
        const give = {}; let dep = 0; for (const r of who) { const x = Math.max(0, S.carry[r] - MON.pocket); if (x) { give[r] = x; dep += x; } }
        const before = G.fundOf(v, sec, k), open = G.fundOpen(v, sec, k, dep), paid = open ? G.fareQueue(v, sec, k, before + dep, give).filter(x => x.ok && who.includes(x.r)).map(x => x.r) : [];
        for (const r of who) S.carry[r] -= give[r] || 0;
        S.stash = { dep, before, open, paid, after: before + dep - paid.length * MON.fare, target: G.fundTarget(v, k), wait: who.filter(r => !S.dest[r] && !paid.includes(r)) };
      }
      S.away = who.filter(r => S.dest[r] && G.EXIT_OF[L.to] === S.dest[r]);
    });
    S.purse = sum(who.map(r => S.carry[r])); S.spare = sum(who.map(r => Math.max(0, S.carry[r] - MON.pocket)));
    return S;
  }
  T.sim = sim;

  T.ride = (v, seat, who, o) => {
    const S = sim(v, seat, who, o), sec = v.secret, N = a => H.names(v, a), L = [], add = (k, t, why, m) => L.push({ k, t, why, good: m === 1, bad: m === -1 }), all = who.length;
    if (S.away.length) {
      const got = sum(S.away.map(r => S.carry[r]));
      add('away', `${N(S.away)} ${S.away.length === 1 ? 'gets' : 'get'} away${got ? ` with ${S.unknown ? 'at least ' : ''}${$(got)}` : ''}. Nobody can catch ${S.away.length === 1 ? 'him' : 'them'} now.`, ['win'], 1);
      const l = S.away.find(r => leads(v).includes(r)); if (l != null && riv(v)) add('leader', `With ${leadName(l)} out, the law can't win any more.`, ['win'], 1);
    }
    if (S.stash) {
      const Q = S.stash, more = S.unknown ? ' You also stash what the job pays.' : '';
      if (Q.dep) add('stash', `You stash ${$(Q.dep)}. The fund goes ${$(Q.before)} → ${$(Q.before + Q.dep)}${Q.open ? '' : ` of ${$(Q.target)}`}.${more}`, ['stash'], 1);
      else add('stash', `Nothing to stash: each rider keeps ${$(MON.pocket)} in his pocket.${more}`, ['stash']);
      if (Q.paid.length) add('fare', `The fund buys a way out for ${N(Q.paid)}. That leaves ${$(Q.after)} in it.`, ['fare'], 1);
      if (Q.open && Q.wait.length) add('wait', `Too little is left for ${N(Q.wait)}'s fare.`, ['fare'], -1);
    }
    if (S.clothes.length) add('clothes', `New clothes for ${N(S.clothes)} cost ${$(MON.clothes * S.clothes.length)}. Trains and stagecoaches take you again.`, ['clothes'], 1);
    if (S.broke.length) add('broke', `${N(S.broke)} can't pay ${$(MON.clothes)} for new clothes here.`, ['clothes'], -1);
    if (!S.stash && !S.away.length) {
      const fare = who.find(r => S.dest[r]);
      const goals = fare != null ? G.EXITS[S.dest[fare]].stops : G.openSafes(v, sec), what = fare != null ? `${N([fare])}'s way out to ${G.EXITS[S.dest[fare]].name}` : 'Your nearest safehouse';
      if (goals.length) { // counted with what the band can ride, before and after this ride (L3: it counted trains and horses they did not have)
        const T0 = who.map(r => sec.tk[r]), used = k2 => legs.filter(x => x.tk === k2).length, legs = (o.legs || []).concat([{ to: o.to, tk: o.tk || 'h' }]), lf = o.legs && o.legs.length ? o.legs[0] : null;
        const st0 = H.bandState(v, who, { mt: who.every(r => o.horse ? true : G.mtOf(sec, r)) }), st1 = H.bandState(v, who, { at: o.to, mt: who.every(r => S.mt[r]), s: Math.max(0, Math.min(...T0.map(t => t.s)) - used('s')), t: Math.max(0, Math.min(...T0.map(t => t.t)) - used('t')), b: Math.max(0, Math.min(...T0.map(t => t.b)) - used('b')), nc: who.some(r => S.nc[r]) });
        const wa = H.way(goals, st0, lf || o.horse ? null : G.groupLegs(v, sec, who)), wb = H.way(goals, st1), a = wa ? wa.d : null, b = wb ? wb.d : null, nx = wb && wb.steps.length ? ` Next: ${H.wayWords({ steps: wb.steps.slice(0, 1) })}.` : '';
        if (b == null) add('step', `${what} can't be reached from here with what you ride.`, [fare != null ? 'exit' : 'step'], -1);
        else add('step', a === b ? `${what} is still ${many(b, 'move')} away.` : a == null ? `${what}: ${many(b, 'move')} away from here.` : `${what}: ${many(a, 'move')} away → ${b}.${b < a ? nx : ''}`, [fare != null ? 'exit' : 'step'], b < a ? 1 : b > a ? -1 : 0); }
      else add('step', 'The law has closed every safehouse. You can\'t stash money any more.', ['closed'], -1);
    }
    const left = who.filter(r => !S.away.includes(r)); if (left.length) {
      const near = H.lawReach(v).get(o.to), lose = sum(left.map(r => S.carry[r]));
      if (near) add('reach', `${list(near.map(i => v.pieces[i].short))} can reach ${S.away.length ? N(left) : 'you'} here. Caught, you lose ${left.length === 1 ? N(left) : all === left.length && all > 2 ? `all ${all}` : N(left)} and ${S.unknown ? 'at least ' : ''}${$(lose)}.`, ['caught'], -1);
      else add('reach', `No lawman can reach ${S.away.length ? N(left) : 'you'} here next.`, ['caught'], 1);
    }
    return L;
  };

  // the odds that a job pays its posted money or more, when no officers hide there (a 6 on the die drives you off)
  const goodOdds = v => v.opts.luck === false ? 5 / 6 : sum(G.LUCK.filter(x => x[0] === 'payroll' || x[0] === 'clean').map(x => x[1])) * 5 / 6;
  T.goodOdds = goodOdds;
  const outOf = p => { let b = null; for (let d = 2; d <= 6; d++) for (let n = 1; n < d; n++) { const e = Math.abs(n / d - p); if (!b || e < b.e - 0.01) b = { n, d, e }; } return `about ${b.n} in ${b.d}`; };
  T.rob = (v, seat, who, o) => {
    const S = sim(v, seat, who, Object.assign({}, o, { rob: true })), k = kOf(v, seat), sec = v.secret, j = G.jobAt(v, o.to), L = [], add = (k2, t, why, m) => L.push({ k: k2, t, why, good: m === 1, bad: m === -1 });
    add('pay', `Posted pay: ${$(j.bags)}${S.crew.length > 1 ? `, or about ${$(S.each)} each` : ''}. ${outOf(goodOdds(v)).replace('about', 'About')} jobs pay it all.`, ['luck'], 1);
    const f0 = G.fundOf(v, sec, k), f1 = Math.round((f0 + S.spare) / 5) * 5, tg = G.fundTarget(v, k);
    add('fund', G.fundOpen(v, sec, k) ? `Stash that later, and the fund grows ${$(f0)} → ${$(f1)}.` : f1 >= tg ? `Stash that later, and the fund is full: ${$(f1)} of ${$(tg)}.` : `Stash that later, and the fund has ${$(f1)} of ${$(tg)}.`, ['fund'], 1);
    const nc = JJ.copsWaiting(v); if (nc) add('cops', `The law has ${many(nc, 'hidden officer')} waiting somewhere. This could be the place.`, ['officers'], -1);
    add('seen', `All ${who.length === 1 ? 'you ride with' : who.length} get recognized: no train or stagecoach without new clothes.`.replace('All you ride with get', `${H.names(v, who)} gets`), ['seen'], -1);
    if (v.opts.reward.h) add('reward', `If it pays, every lawman gets ${many(v.opts.reward.h, 'horse ticket')}.`, ['ticket'], -1);
    return L;
  };

  // ---------- paying ----------
  const purseOf = (v, who) => sum(who.map(r => v.secret.carry[r])), spareAt = c => sum(c.map(x => Math.max(0, x - MON.pocket)));
  function spend(v, who, cost, act) {
    const a = who.map(r => v.secret.carry[r]), n = act(a.slice()), was = spareAt(a), now = spareAt(n);
    return { cost, was: sum(a), now: sum(n), t: `You pay ${$(cost)}: the band has ${$(sum(a))} → ${$(sum(n))}.${was !== now ? ` You could stash ${$(was)}, now ${$(now)}.` : ''}` };
  }
  const BR = { hush: 'hush', lie: 'lie', train: 'fast', stage: 'fast', fresh: 'fast' };
  T.bribe = (v, seat, who, kind) => { const c = G.bribeCost(kind, who.length); return Object.assign(spend(v, who, c, a => { let owe = c; for (const i of a.map((_, x) => x).sort((x, y) => a[y] - a[x])) { const q = Math.min(owe, a[i]); a[i] -= q; owe -= q; } return a; }), { k: kind, why: [BR[kind]] }); };
  T.horse = (v, seat, who, how) => { const need = who.filter(r => G.needsHorse(v.secret, r)), c = how === 'buy' ? need.length * MON.horse : 0; return Object.assign(spend(v, who, c, a => a.map((x, i) => (c && need.includes(who[i]) ? x - MON.horse : x))), { why: ['steal'] }); };
  T.give = (v, from, to, n) => { const c = v.secret.carry; return { t: `${v.gang[from].short} ${$(c[from])} → ${$(c[from] - n)}, ${v.gang[to].short} ${$(c[to])} → ${$(c[to] + n)}.`, why: ['give'] }; };

  // ---------- a lawman's ride ----------
  // The reckoning (JJG.possible) is exact about where nobody can be, but its weights are no odds: riders keep out of a
  // lawman's reach. So the words say can't, could and best guess, never a percentage.
  const nearOf = (P, s) => { let n = 0; for (const [x] of P.likely) if (D[s][x] <= 1) n++; return n; };
  T.law = (v, seat, pi, to) => {
    const P = G.possible(G.strip(v)), L = [], add = (k, t, why, m) => L.push({ k, t, why, good: m === 1, bad: m === -1 }), w = P.gang.get(to) || 0, from = v.pieces[pi].pos;
    if (!(w > 0)) add('here', 'Nobody can be here now, so no catch this ride.', ['guess'], -1);
    else { const best = P.likely.has(to) ? Math.max(...JJ.lawLegs(v, pi).map(x => P.gang.get(x.to) || 0)) : 9; add('here', `A rider could be here${w >= best ? `. It is ${v.pieces[pi].short}'s best guess` : ''}. Land on them to catch them.`, ['guess'], w >= best ? 1 : 0); }
    if ((P.jesse.get(to) || 0) >= 0.05) add('leader', 'Jesse himself could be here.', ['lwin'], 1);
    const a = nearOf(P, from), b = nearOf(P, to); add('cover', a === b ? `Still ${many(b, 'likely stop')} one ride away.` : `Likely stops one ride away: ${a} → ${b}.`, ['cover'], b > a ? 1 : b < a ? -1 : 0);
    const j = G.jobAt(v, to); if (j && !j.robbed) add('guard', `Nobody can rob ${H.jobName(j).replace(` at ${nm(to)}`, '')} while you stand here.`, ['robbed'], 1);
    const ex = G.EXIT_OF[to]; if (ex) { const o = G.EXITS[ex].stops.find(x => x !== to); add('exit', `You block this way to ${G.EXITS[ex].name}. The other one is ${nm(o)}.`, ['lexit'], 1); }
    const jail = G.jailedAt(v, to); if (jail.length) add('jail', `Nobody can break ${H.names(v, jail)} out while you stand here.`, ['guard'], 1);
    if (STOP[to].town) add('ask', 'It is a town: people tell you who rode out lately.', ['ask'], 1);
    return L;
  };
  T.lawTicket = (v, pi, tk) => { const n = v.pieces[pi].tickets[tk]; return tk === 'w' ? 'Free' : `${RIDE[tk]} tickets ${n} → ${n - 1}`; };
  T.officer = (v, pi, at) => { const n = JJ.copsAt(v, at) + 1, c = 7 - JJ.caughtFrom(n); return { t: `If they rob it, you catch ${n === 1 ? 'one of them' : `up to ${n}`} ${c} times in 6.`, why: ['officer'] }; };

  // ---------- the round just finished ----------
  T.recap = (v, seat) => {
    const e = v.log.find(x => x.slot === v.slot - 1), L = [], add = (t, why, m) => L.push({ t, why, good: m === 1, bad: m === -1 }), N = a => H.names(v, a);
    const caps = v.captures.filter(c => c.slot === v.slot && c.how !== 'end' && c.how !== 'prison'), how = c => c.how === 'trapped' ? `${N(c.who)} had no way to ride at ${nm(c.at)}, and got caught.` : `${v.pieces[c.by].short} landed on ${nm(c.at)} and caught ${N(c.who)}.`;
    const told = c => c.jesseAt ? 'Jesse' : c.bobAt ? 'Bob Younger' : null;
    if (seat.side === 'j') {
      if (!v.secret || !e) return null;
      const sec = v.secret, k = kOf(v, seat), mine = r => seat.mine.includes(r), slot = e.slot;
      for (const c of caps) if (c.who.some(mine)) { add(`${how(c)}${c.bags ? ` You lost ${$(c.bags)}.` : ''}`, ['talk'], -1); if (told(c)) add(`${c.who.length === 1 ? 'He' : 'They'} told the law where ${told(c)} was.`, ['told'], -1); }
        else add(how(c), ['rival'], 1);
      for (const c of (v.closedSafe || []).filter(c => c.slot === v.slot)) add(`${v.pieces[c.by].short} found your safehouse at ${nm(c.at)} and shut it.`, ['closed'], -1);
      const J = (e.jailed || []).filter(x => mine(x.r)); if (J.length) add(`${N(J.map(x => x.r))} got caught at the job and ${J.length === 1 ? 'is' : 'are'} in jail.`, ['jail'], -1);
      const st = (sec.stashLog || []).filter(x => x.slot === slot), dep = sum(st.map(x => x.dep || 0)); const cost = sum(st.map(x => x.fares || 0)); if (dep) add(`You stashed ${$(dep)}.${cost ? ` Ways out cost ${$(cost)}.` : ''} ${$(safeMoney(v, k))} is safe now.`, ['stash'], 1);
      const own = (e.track || []).filter(r => mine(r) && v.tracked[r] && v.tracked[r].why === 'show'); if (own.length) add(`${N(own)} was seen in the show-yourself round, and the law knows him.`, ['seen'], -1);
      for (const x of e.robs) { const me = !riv(v) || G.rivalOf((x.who || [])[0]) === k; if (!me) add(`${gName(v, 1 - k)} robbed ${H.jobName(G.jobAt(v, x.stop))}: ${$(x.bags)}.`, ['rival'], -1); }
      const paid = e.robs.filter(x => x.luck !== 'off').length, t = paid * (v.opts.reward.h || 0); if (t) add(`${paid === 1 ? 'That robbery' : `Those ${paid} robberies`} gave every lawman ${many(t, 'horse ticket')}.`.replace(/^That/, L.some(x => x.why[0] === 'rival' && / robbed /.test(x.t)) ? 'That' : 'Your'), ['ticket'], -1);
      const ri = v.opts.reveal.indexOf(v.slot); if (ri >= 0) {
        const own2 = seat.mine.filter(r => G.onMap(v, sec, r) && !leads(v).includes(r)), n = Math.min(ri + 1, own2.length);
        if (riv(v) && ri % 2 !== k) add(`Next: a show-yourself round. It is ${k ? 'Jesse\'s gang\'s' : 'the Youngers\''} turn to be seen.`, ['reveal'], 1);
        else if (n) add(`Next: a show-yourself round. The law will see ${n} of your riders, never ${leadName(k ? 3 : 0)}.`, ['reveal'], -1);
      }
    } else {
      if (!e) return null;
      for (const c of caps) { add(how(c), ['talk'], 1); if (told(c)) add(`${c.who.length === 1 ? 'He' : 'They'} talked: ${told(c)} was at ${nm(told(c) === 'Jesse' ? c.jesseAt : c.bobAt)}.`, ['lwin'], 1); }
      for (const x of e.robs) { add(`${x.who && x.who.length ? N(x.who) : many(x.crew, 'rider')} robbed ${H.jobName(G.jobAt(v, x.stop))}: ${$(x.bags)}.`, ['lfund'], -1); if (x.cops) add(`Your officers there caught ${x.jailed || 'nobody'}. They are used up now.`, ['officer'], x.jailed ? 1 : -1); }
      const t = e.robs.filter(x => x.luck !== 'off').length * (v.opts.reward.h || 0); if (t) add(`For that, each of you gets ${many(t, 'horse ticket')}.`, ['ltick'], 1);
      if (e.shown.length) add(`Seen: ${many(e.shown.length, 'rider')}, at ${list([...new Set(e.shown)].map(nm))}.`, ['catch'], 1);
      if (e.away) add(`${many(e.away, 'rider')} got away. Nobody can say who.`, ['laway'], -1);
      if (e.cold && e.cold.length) add(`${N(e.cold)} changed clothes and horse. You lost the trail.`, ['track'], -1);
      const P = G.possible(G.strip(v)); add(`Our best guess: they are on ${many(P.likely.size, 'stop')} now.`, ['guess']);
    }
    const left = G.roundsLeft(v); if (left <= 4) add(`${many(left, 'round')} left. Riders still on the map then are caught.`, null, seat.side === 'j' ? -1 : 1);
    return { head: seat.side === 'l' ? `Round ${e.slot}: what the riders did` : `Round ${e.slot}: what changed`, lines: L };
  };

  // ---------- why, why, why ----------
  // Each topic is one small answer, and `next` is [topic, arg, the question a person would ask after hearing it]. The
  // question is written on the link, so an answer can only be followed by something it makes you ask. `ask` is the first
  // question, for whoever taps Why?.
  const WAY = 'How do I buy a way out?', GONE = 'What happens to a caught rider?', SAFE = 'What is the fund for?';
  const WHY = {
    // a gang
    win: v => ({ ask: 'How do I win?', t: riv(v) ? 'Jesse or Bob Younger must get away, or the law wins. Then the gang with more safe money wins.' : 'You win if Jesse and at least one more rider get away.' }),
    rival: (v, s) => riv(v) ? { ask: 'How are they doing?', t: `The papers say you robbed ${$(robbed(v, kOf(v, s)))} and ${kOf(v, s) ? 'Jesse\'s gang' : 'the Youngers'} ${$(robbed(v, 1 - kOf(v, s)))}. What they stashed is secret.`, next: ['win', null, 'Why does it matter who has more?'] } : { ask: 'Is more money better?', t: 'More safe money makes a better getaway.', next: ['win', null, 'So how do I win?'] },
    money: (v, s) => ({ ask: 'What counts as safe money?', t: `What you stashed, plus what riders carry out. You have ${$(safeMoney(v, kOf(v, s)))}.`, next: ['win', null, 'Why do I want safe money?'] }),
    told: v => ({ ask: 'Why is that bad?', t: `If ${riv(v) ? 'neither leader' : 'Jesse never'} gets away, the law wins.`, next: ['win', null, 'So how do I win?'] }),
    end: v => ({ ask: 'Is there a time limit?', t: `After round ${v.opts.rounds}, riders still on the map are caught. They lose what they carry.`, next: ['win', null, 'So how do I win?'] }),
    exit: (v, s) => { const f = s.mine.filter(r => v.secret.dest[r] && G.onMap(v, v.secret, r)); return { ask: 'How does a rider get out?', t: `${f.length ? `${v.gang[f[0]].short}'s fare is for ${G.EXITS[v.secret.dest[f[0]]].name}` : 'A fare names one place, like Canada'}. End a ride where its track leaves the map, and you're out.`, next: ['win', null, 'Why do I want to get out?'] }; },
    fare: () => ({ ask: 'How does the fund buy a way out?', t: `Each one costs ${$(MON.fare)}. The rider who put in most gets his first.`, next: ['exit', null, 'Then how do I get out?'] }),
    fund: (v, s) => { const k = kOf(v, s), f = $(G.fundOf(v, v.secret, k)), t = $(G.fundTarget(v, k)); return { ask: SAFE, t: G.fundOpen(v, v.secret, k) ? `It buys ways out. You reached ${t}, so you can buy them now. It has ${f} left.` : `It buys ways out, but only once your gang has stashed ${t}. You have ${f} so far.`, next: ['exit', null, 'What do I do with a way out?'] }; },
    stash: () => ({ ask: 'Why stash it?', t: 'Stashed money stays yours, even if the rider is caught later. It also goes in the fund.', next: ['fund', null, SAFE] }),
    step: () => ({ ask: 'Why go to a safehouse?', t: 'You stash money there, and buy ways out with it.', next: ['win', null, 'Why do I need a way out?'] }),
    closed: () => ({ ask: 'Did I lose my money?', t: 'No. What you stashed there is still yours. You just can\'t use that safehouse again.', next: ['money', null, 'What counts as safe money now?'] }),
    luck: () => ({ ask: 'What about the other jobs?', t: 'They pay less, or nothing. A 6 on the die drives you off.', next: ['officers', null, 'Can anything worse happen?'] }),
    officers: v => ({ ask: 'What can hidden officers do?', t: `The law can hide ${v.opts.cops == null ? 3 : v.opts.cops} officers at jobs in one game. Each can catch one robber.`, next: ['jail', null, 'What happens to him then?'] }),
    jail: () => ({ ask: 'What happens in jail?', t: 'He loses what he carries. Your riders can break him out, or he waits his time.', next: ['end', null, 'What if he gets out too late?'] }),
    seen: () => ({ ask: 'What if they know my face?', t: 'Your next ride shows which way you went, unless you take a back trail.', next: ['caught', null, 'What if they find me?'] }),
    clothes: () => ({ ask: 'What are new clothes for?', t: 'Nobody knows your face in them, so you can take a train or stagecoach. Those are fast.', next: ['caught', null, 'Why do I need to be fast?'] }),
    caught: () => ({ ask: 'What if one lands on me?', t: 'A lawman catches every rider on the stop he lands on. The money they carry is gone.', next: ['talk', 'j', 'Is that all?'] }),
    talk: (v, s) => ({ ask: 'What does a caught rider say?', t: riv(v) ? 'A caught rider tells the law where his leader is right then. Jesse and Bob Younger are the leaders.' : 'A caught rider tells the law where Jesse is right then.', next: s.side === 'l' ? ['lwin', null, 'Why do I want the leader?'] : ['win', null, 'Why is that so bad?'] }),
    ticket: () => ({ ask: 'What is a horse ticket for?', t: 'It lets a lawman ride two trails, not one. So they can chase you further.', next: ['caught', null, 'What if they reach me?'] }),
    horse: () => ({ ask: 'Why do I need a horse?', t: 'On a horse you ride two trails. On foot, only one.', next: ['caught', null, 'What if I am too slow?'] }),
    steal: () => ({ ask: 'Why pay, if I can steal one?', t: 'If you steal, people tell the law it happened near here. Nobody tells if you pay.', next: ['caught', null, 'What if the law comes?'] }),
    band: () => ({ ask: 'Should they ride together?', t: 'Big jobs need two or three riders on one stop. But one lawman can catch them all together.', next: ['talk', 'j', 'What then?'] }),
    give: () => ({ ask: 'Why hand money over?', t: `At a safehouse each rider keeps ${$(MON.pocket)} and stashes the rest. Whoever has put in most gets out first.`, next: ['win', null, 'Who should get out first?'] }),
    hush: () => ({ ask: 'What do I get for it?', t: 'Lawmen ask in town which way you rode. Paid people say nothing.', next: ['caught', null, 'What if they find me anyway?'] }),
    lie: () => ({ ask: 'What do I get for it?', t: 'The paper prints that you rode a wrong way. The law can\'t tell it is a lie.', next: ['caught', null, 'What if they find me anyway?'] }),
    fast: () => ({ ask: 'What do I get for it?', t: 'One more fast ride, to get away from lawmen.', next: ['caught', null, 'What if they reach me?'] }),
    reveal: v => ({ ask: 'What is a show-yourself round?', t: `In rounds ${list(v.opts.reveal.map(String))} the law sees where some riders are.${riv(v) ? ' The gangs take turns.' : ''}`, next: ['caught', null, 'What if they come for me?'] }),
    // the law
    lwin: v => ({ ask: 'How do I win?', t: `You win if ${riv(v) ? 'neither Jesse nor Bob Younger gets away' : 'you catch Jesse and one more rider'}. You have caught ${caughtN(v)} of 6 riders.` }),
    lexit: () => ({ ask: 'Why stand on an exit?', t: 'A rider can\'t land on your stop, so he must ride to the other exit.', next: ['lwin', null, 'Why stop him leaving?'] }),
    lplace: () => ({ ask: 'How do they get away?', t: 'A gang must fill its fund, buy ways out, then ride to an exit. You can stop them at each step.', next: ['lwin', null, 'Do I have to stop them all?'] }),
    lfund: v => ({ ask: 'What do they need the money for?', t: `They need it to buy ways out. A gang must stash ${$(G.fundTarget(v, 0))} first. The papers say ${riv(v) ? `Jesse's gang robbed ${$(robbed(v, 0))} and the Youngers ${$(robbed(v, 1))}` : `they robbed ${$(robbed(v, 0))}`}.`, next: ['lwin', null, 'What if they get out?'] }),
    laway: () => ({ ask: 'Who got away?', t: 'You hear how many, never who. A leader may still be here.', next: ['lwin', null, 'Can I still win?'] }),
    catch: () => ({ ask: 'How do I catch riders?', t: 'Land on a stop with riders and you catch every one of them.', next: ['talk', 'l', 'What do I get for that?'] }),
    guess: () => ({ ask: 'How do we guess where they are?', t: 'We hear how they ride, not where. So we work out every stop they could be on.', next: ['catch', null, 'Then how do I catch one?'] }),
    cover: () => ({ ask: 'Why stay close to those stops?', t: 'You can only catch riders you can reach. Stay close, and they have fewer safe rides.', next: ['catch', null, 'What if I reach one?'] }),
    guard: () => ({ ask: 'Why can\'t they?', t: 'Riders can\'t end a ride on your stop. So nobody can get to him.', next: ['lwin', null, 'Is that enough to win?'] }),
    robbed: () => ({ ask: 'Why guard a job?', t: 'Riders can\'t end a ride on your stop. So nobody can rob it while you stay.', next: ['lfund', null, 'What do they need the money for?'] }),
    ltick: () => ({ ask: 'What is a horse ticket for?', t: 'On a horse you ride two trails, and each ride uses a ticket.', next: ['cover', null, 'What does going further get me?'] }),
    officer: () => ({ ask: 'What does an officer do?', t: 'He waits in secret at a job. If they rob it, he can catch one robber. Then he is used up.', next: ['lfund', null, 'Why would they rob it?'] }),
    ask: () => ({ ask: 'What do people tell me?', t: 'Who rode out in the last 2 rounds, and which way. Watch out: riders can pay them to lie.', next: ['catch', null, 'And if I find them?'] }),
    track: () => ({ ask: 'How did I lose him?', t: 'You could follow him by name. New clothes and a new horse end that.', next: ['guess', null, 'How do I find him again?'] })
  };
  T.TOPICS = Object.keys(WHY);
  // the questions and answers behind one Why?: [{ q, t }], the last is always how you win
  T.steps = (v, seat, topic, arg) => { const out = []; for (let n = [topic, arg], g = 0; n && WHY[n[0]] && g < 9; g++) { const x = WHY[n[0]](v, seat, n[1]); out.push({ q: n[2] || x.ask, t: x.t }); n = x.next; } return out; };
  T.chain = (v, seat, topic, arg) => T.steps(v, seat, topic, arg).map(x => x.t);
  if (node) module.exports = T; else root.JJTell = T;
})(typeof window !== 'undefined' ? window : globalThis);
