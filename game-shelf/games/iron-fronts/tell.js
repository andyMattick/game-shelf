/* Iron Fronts: every choice says what it does to you, and Why? leads down to how you win. Pure word functions, no
 * screen code. help.js says what to do next; this file says what each option does to your things and your place.
 *
 * Every function reads one power's view, IFE.fog(state, power), and nothing the seat can't see: no sealed plans, no
 * dice to come, no deck order, no personalities. In simultaneous rounds the enemy's plans are read only from the
 * orders the codebreakers cracked (view.sr.intel). Numbers come from the engine: a capture is tried on a copy of the
 * board, and the odds are practice fights with their own dice.
 *
 * A line is { t, why: [topic, arg], good?, bad? }. chain(v, pw, topic, arg) gives the answers a Why? button shows one
 * by one; the last is always how your side wins. `base` is the real board where `v` is the board with your plan on it. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const E = node ? require('./engine.js') : root.IFE, Bots = node ? require('./bots.js') : root.IFBots;
  const { K, KINDS } = E;
  const T = { WORDS: 15, FIGHTS: 160 };
  const N = v => E.nodes(v), P = v => E.POW(v), pc = x => Math.round(x * 100) + '%';
  const s = n => n === 1 ? '' : 's';
  const cap = t => t[0].toUpperCase() + t.slice(1);
  const nm = (v, x) => N(v)[x].vc || N(v)[x].name;
  const star = (v, x) => (N(v)[x].vc ? '★ ' : '') + nm(v, x);
  const team = (v, pw) => E.team(v, pw);
  const ground = k => E.isLand(k) && k !== 'aa';
  const list = u => { const o = []; for (const k in u) for (let i = 0; i < u[k]; i++) o.push(k); return o; };
  const turnWord = v => v.opts.simul || v.sr || v.simRound ? 'round' : 'turn';
  const andList = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
  const axisName = v => { const a = P(v).filter(p => p.team === 'axis'); return a.length === 1 ? a[0].name : 'the Axis'; };
  const oneFoe = (v, pw) => { const f = P(v).filter(p => p.team !== team(v, pw)); return f.length === 1 ? f[0].name : 'the enemy'; };

  // ---------- your place in the war ----------
  // the war is counted in Axis cities for both sides: the Axis needs them, the Allies keep them down
  T.goal = function (v, pw) {
    const V = E.vic(v.th, v.opts), short = v.opts.length === 'short', n = E.vcCount(v, 'axis');
    return { axis: team(v, pw) === 'axis', short, n, all: E.board(v.th).vcs.length, need: short ? V.axisShort : V.axisFinish, last: short ? V.shortRounds : V.finishCap, late: short ? V.axisShort : V.capAxis,
      // the capitals whose fall ends the war at once
      mine: P(v).filter(p => p.team === team(v, pw) && p.capWin !== false && E.capitalOf(v, p.id) >= 0).map(p => nm(v, E.capitalOf(v, p.id))),
      theirs: P(v).filter(p => p.team !== team(v, pw) && p.capWin !== false && E.capitalOf(v, p.id) >= 0).map(p => nm(v, E.capitalOf(v, p.id))) };
  };
  T.place = function (v, pw) {
    const g = T.goal(v, pw), ax = cap(axisName(v)); let a, b, good;
    if (g.axis) {
      a = g.short ? `You hold ${g.n} ★, need ${g.need}` : `You hold ${g.n} ★, win at ${g.need}`;
      good = g.n >= g.need; b = good ? (g.short ? 'You win if it ends now' : 'You win if it stays so') : g.short ? `${g.need - g.n} more to win` : `${g.need - g.n} more wins the war`;
    } else {
      a = g.short ? `${ax} has ${g.n} ★, needs ${g.need}` : `${ax} has ${g.n} ★, wins at ${g.need}`;
      good = g.n < g.late; b = g.short ? (good ? 'You win if it ends now' : `Take back ${g.n - g.need + 1} to win`) : good ? `Stay under ${g.late} to win` : `Take back ${g.n - g.late + 1} to win`;
    }
    return { a, b, good, n: g.n, need: g.need, why: ['place'] };
  };
  T.win = function (v, pw) {
    const g = T.goal(v, pw), out = [], when = turnWord(v), ax = axisName(v);
    if (g.axis) {
      out.push(g.short ? `Hold ${g.need} or more of the ${g.all} ★ cities when round ${g.last} ends and you win.` : `Hold ${g.need} or more of the ${g.all} ★ cities when a round ends and you win.`);
      if (!g.short) out.push(`When round ${g.last} ends, ${g.late} is enough.`);
    } else {
      out.push(g.short ? `Keep ${ax} under ${g.need} ★ cities when round ${g.last} ends and you win.` : `Keep ${ax} under ${g.late} ★ cities when round ${g.last} ends and you win.`);
      if (!g.short) out.push(`If it holds ${g.need} when any round ends, you lose.`);
    }
    if (g.theirs.length) out.push(`Holding ${andList(g.theirs)} when a ${when} ends wins at once.`);
    if (g.mine.length) out.push(`Lose ${andList(g.mine)} that way and you lose.`);
    return out.join(' ');
  };

  // ---------- what taking or losing a place does ----------
  function withOwner(v, x, to) { const c = Object.assign({}, v, { own: v.own.slice() }); c.own[x] = to; return c; }
  // who ends up holding x if power pw takes it (land taken back from the enemy goes home to its ally)
  function taker(v, x, pw) { const o = v.orig[x], c = o >= 0 ? E.capitalOf(v, o) : -1; return o !== pw && o >= 0 && E.friendly(v, o, pw) && (v.own[c] === o || c === x) ? o : pw; }
  T.take = function (v, pw, x) {
    if (N(v)[x].sea) return null;
    const prev = v.own[x], to = taker(v, x, pw), c = withOwner(v, x, to), ends = E.capitalOf(v, prev) === x && P(v)[prev].capWin !== false && team(v, prev) !== team(v, pw);
    return { x, to, n0: E.vcCount(v, 'axis'), n1: E.vcCount(c, 'axis'), inc0: E.incomeOf(v, pw).total, inc1: E.incomeOf(c, pw).total, ends, loot: E.capitalOf(v, prev) === x ? v.money[prev] : 0 };
  };
  T.lose = function (v, pw, x) {
    const own = v.own[x], foe = P(v).find(p => E.isEnemy(v, p.id, own)).id, c = withOwner(v, x, foe);
    return { x, n0: E.vcCount(v, 'axis'), n1: E.vcCount(c, 'axis'), inc0: E.incomeOf(v, own).total, inc1: E.incomeOf(c, own).total, ends: E.capitalOf(v, own) === x && P(v)[own].capWin !== false };
  };
  // "your cities go 6 → 7"; for the Allies the count that matters is the Axis's
  const whose = (v, pw) => team(v, pw) === 'axis' ? 'your' : axisName(v) + '\'s';
  T.cities = (v, pw, n0, n1) => n0 === n1 ? `${whose(v, pw)} cities stay at ${n0}` : `${whose(v, pw)} cities go ${n0} → ${n1}`;
  const still = (v, pw) => T.cities(v, pw, E.vcCount(v, 'axis'), E.vcCount(v, 'axis'));
  const lossText = (v, pw, x) => { const l = T.lose(v, pw, x); return l.ends ? 'and you lose the war' : l.n0 !== l.n1 ? `and ${T.cities(v, pw, l.n0, l.n1)}` : l.inc1 < l.inc0 ? `and you get $${l.inc0 - l.inc1} less a ${turnWord(v)}` : 'but no city changes hands'; };

  // ---------- how safe a place is ----------
  // the chance x falls if every enemy unit close enough came at once; add/without: troops you bring or take away
  T.fall = function (v, pw, x, add, without) {
    const c = Bots.ctx(v, pw), att = c.threatU[x], def = c.defOf(x).map(u => u.k);
    for (const k of without || []) { const i = def.indexOf(k); if (i >= 0) def.splice(i, 1); }
    for (const k of add || []) if (!E.isSea(k)) def.push(k);
    const hold = def.filter(E.fights).length; if (!att.length) return { p: 0, att: 0, hold };
    return { p: Bots.simBattle(att, def, { aa: def.filter(k => k === 'aa').length }, E.hsh(v.gid | 0, v.round, x, 77), T.FIGHTS).win, att: att.length, hold };
  };
  const threatened = (v, pw) => { const b = E.board(v.th), c = Bots.ctx(v, pw), out = []; for (let x = 0; x < b.NL; x++) if (v.own[x] === pw && c.threatU[x].length) out.push(x); return out; };
  const mine = (v, pws) => { const b = E.board(v.th), o = []; for (let x = 0; x < b.NL; x++) if (pws.includes(v.own[x])) o.push(x); return o; };

  // the nearest enemy ★ city by land from a place, in steps
  function nearCity(v, pw, from) {
    const b = E.board(v.th), D = b.DL[from]; let best = null; if (!D) return null;
    for (const y of b.vcs) if (E.isEnemy(v, v.own[y], pw) && !E.restricted(v, pw, y) && D[y] < 99 && (!best || D[y] < best.d)) best = { x: y, d: D[y] };
    return best;
  }

  // ---------- buying one more unit ----------
  // the first ★ city a ground unit bought now could walk to, and the round it gets there
  T.reach = function (v, pw, k) {
    if (!ground(k)) return null; let best = null;
    for (const f of E.placeSpots(Object.assign({}, v, { placed: {} }), pw, k)) { const c = nearCity(v, pw, f); if (c && (!best || c.d < best.steps)) best = { x: c.x, from: f, steps: c.d }; }
    if (best) { best.at = v.round + Math.ceil(best.steps / K[k].mv); best.late = best.at > T.goal(v, pw).last; }
    return best;
  };
  const X = { fac: 'fac', hut: 'hut', cipher: 'cipher', stn: 'stn' };
  T.buy = function (v, pw, k, base) {
    base = base || v; const cost = X[k] ? E.XCOST[k] : K[k].cost, lines = []; let short;
    const m = v.money[pw]; lines.push({ t: `Your money goes $${m} → $${m - cost}.`, skip: m < cost });
    if (k === 'fac') short = 'Makes new troops every ' + turnWord(v);
    else if (k === 'stn') short = 'One more die to crack their orders';
    else if (k === 'hut') short = 'Your codebreakers read a bit more';
    else if (k === 'cipher') short = 'They read less of your orders';
    else if (ground(k) && !E.placeSpots(Object.assign({}, base, { placed: {} }), pw, k).length) lines.push({ t: (short = 'You have no place to put it now') + '.', bad: 1 });
    else if (ground(k)) {
      const r = T.reach(base, pw, k);
      short = !r ? (P(v)[pw].stay ? 'Guards China. No ★ city to walk to' : 'Needs a ship to get to a ★ city') : r.late ? 'Too late to reach a ★ city. Guards only' : `Can reach ★ ${nm(v, r.x)} by round ${r.at}`;
      if (r && !r.late) lines.push({ t: `It can reach ★ ${nm(v, r.x)} by round ${r.at}, if the way is clear.`, why: ['unit', k], good: 1 }); else lines.push({ t: short.replace('. Guards', '. It guards') + '.', why: ['unit', k] });
    } else {
      short = k === 'aa' ? 'Shoots at planes. Takes no city' : k === 'tpt' ? 'Carries 2 troops over the sea' : k === 'cv' ? 'Carries 2 fighters. Takes no city' : k === 'ftr' ? 'Attacks and guards. Takes no city' : k === 'bmb' ? 'Made to attack. Takes no city' : 'Fights at sea. Takes no city';
      lines.push({ t: short + '.', why: ['unit', k] });
    }
    if (X[k]) lines.push({ t: short + '.', why: [k] });
    // a place it could stand in right away that might fall
    let help = null;
    if (K[k] && !E.isSea(k) && k !== 'aa') for (const x of E.placeSpots(v, pw, E.isAir(k) ? 'ftr' : k)) { const a = T.fall(v, pw, x); if (a.p < 0.1) continue; const b = T.fall(v, pw, x, [k]), d = (a.p - b.p) * (N(v)[x].vc ? 3 : 1); if (a.p - b.p >= 0.03 && (!help || d > help.d)) help = { x, p0: a.p, p1: b.p, d }; }
    if (help) lines.push({ t: `Put it in ${star(v, help.x)}: the chance it falls goes ${pc(help.p0)} → ${pc(help.p1)}.`, why: ['danger', help.x], good: 1 });
    return { k, cost, short, help, helpShort: help ? `${nm(v, help.x)} may fall: ${pc(help.p0)} → ${pc(help.p1)}` : '', lines: lines.filter(l => !l.skip) };
  };

  // ---------- attacking ----------
  // o: one of IFHelp.attackOptions; u: the units picked at `from`; v: the board with your plan on it, base: the real one
  T.attack = function (v, pw, from, u, o, base) {
    base = base || v; const x = o.to, sea = !!N(v)[x].sea, lines = [], out = { to: x, warn: '', lines };
    const troops = list(u).some(ground) || E.unitsAt(v, x).some(q => q.pw === pw && q.on == null && ground(q.k)), w = turnWord(v), sim = w === 'round';
    if (o.empty) lines.push({ t: sea ? 'Only transports there. They can\'t fight back.' : sim ? 'Nobody guards it now. The enemy may still move in.' : 'Nobody guards it. You walk in.', why: [sea ? 'sea' : N(v)[x].vc ? 'prize' : 'road', x] });
    else if (troops || sea) lines.push({ t: `${pc(o.win)} chance to win${sim ? ' against what is there now' : ''}.`, why: ['odds', x], good: o.win >= 0.6, bad: o.win < 0.4 });
    if (sea) { out.gain = 'No city. Clears the sea'; lines.push({ t: `A win at sea takes no city. ${cap(still(base, pw))}.`, why: ['sea'] }); }
    else if (!troops) { out.gain = 'No troops, so you can\'t take it'; out.stuck = true; lines.push({ t: 'Send ground troops too. Planes and guns alone can\'t take land.', why: ['ground'], bad: 1 }); }
    else if (!E.isEnemy(base, base.own[x], pw)) out.gain = '';
    else {
      const t = T.take(base, pw, x), up = t.inc1 - t.inc0; out.take = t;
      if (t.ends) { out.gain = `Hold it and you win the war`; lines.push({ t: `Hold ${nm(v, x)} when the ${w} ends and you win the war.`, why: ['prize', x], good: 1 }); }
      else if (t.n0 !== t.n1) { out.gain = `Win: ${T.cities(base, pw, t.n0, t.n1)}`; lines.push({ t: `Win and ${T.cities(base, pw, t.n0, t.n1)}.`, why: ['prize', x], good: 1 }); }
      else { out.gain = up > 0 ? `Win: no city, +$${up} a ${w}` : 'Win: no city'; lines.push({ t: `It has no ★, so ${T.cities(base, pw, t.n0, t.n1)}.`, why: ['road', x] }); }
      if (t.to !== pw) lines.push({ t: `It goes back to ${P(v)[t.to].name}, your friend.` });
      else if (up > 0) lines.push({ t: `Win and you get $${up} more a ${w}: $${t.inc0} → $${t.inc1}.`, why: ['land', x], good: 1 });
      if (t.loot) lines.push({ t: `You also grab all their money: $${t.loot}.`, why: ['money'], good: 1 });
    }
    if (!o.empty) lines.push({ t: `You may lose about $${Math.round(o.aLoss)} of troops. They may lose $${Math.round(o.dLoss)}.`, why: ['losses'] });
    // what you leave behind
    if (!N(v)[from].sea && E.friendly(v, v.own[from], pw)) {
      const was = T.fall(v, pw, from), now = T.fall(v, pw, from, null, list(u));
      if (now.p >= 0.3 && now.p - was.p >= 0.1) {
        out.left = { x: from, p0: was.p, p1: now.p, hold: now.hold };
        out.warn = now.hold ? `${nm(v, from)} may fall: ${pc(was.p)} → ${pc(now.p)}` : `Leaves ${star(v, from)} empty`;
        lines.push({ t: now.hold ? `${star(v, from)} has fewer guards: it may fall, ${pc(was.p)} → ${pc(now.p)}.` : `Nobody is left in ${star(v, from)}. Lose it ${lossText(base, pw, from)}.`, why: now.hold ? ['danger', from] : ['empty', from], bad: 1 });
      }
    }
    return out;
  };

  // ---------- moving troops up, and placing new ones ----------
  // the best places among `to` for these units, each with what it changes there; at most `max`
  T.spots = function (v, pw, from, u, to, base, max) {
    base = base || v; const ks = list(u), out = [], foot = ks.some(ground), here = foot && from != null ? nearCity(v, pw, from) : null;
    for (const x of to) {
      if (N(v)[x].sea || x === from || !E.friendly(v, v.own[x], pw)) continue;
      const a = T.fall(v, pw, x), w = (N(v)[x].vc ? 3 : 1) + (v.fac[x] ? 1 : 0); let o = null;
      if (a.p >= 0.1) { const b = T.fall(v, pw, x, ks); if (a.p - b.p >= 0.03) o = { x, p0: a.p, p1: b.p, score: 10 + (a.p - b.p) * w * 10, short: `May fall: ${pc(a.p)} → ${pc(b.p)}`, lines: [{ t: `The chance ${nm(v, x)} falls goes ${pc(a.p)} → ${pc(b.p)}.`, why: ['danger', x], good: 1 }, { t: `Lose ${nm(v, x)} ${lossText(base, pw, x)}.`, why: [N(v)[x].vc ? 'mycity' : 'land', x] }] }; }
      if (!o && foot) { const c = nearCity(v, pw, x); if (c && (!here || c.d < here.d)) o = { x, steps: c.d, score: 5 - c.d, short: `${c.d} step${s(c.d)} from ★ ${nm(v, c.x)}`, lines: [{ t: `From ${nm(v, x)}, ★ ${nm(v, c.x)} is ${c.d} step${s(c.d)} away.${here ? ` From here it is ${here.d}.` : ''}`, why: ['closer'], good: 1 }] }; }
      if (o) out.push(o);
    }
    out.sort((a, b) => b.score - a.score || a.x - b.x);
    if (from != null) for (const o of out.slice(0, max || 3)) if (!N(v)[from].sea) { const was = T.fall(v, pw, from), now = T.fall(v, pw, from, null, ks); if (now.p >= 0.3 && now.p - was.p >= 0.1) { o.warn = now.hold ? `${nm(v, from)} may fall: ${pc(was.p)} → ${pc(now.p)}` : `Leaves ${star(v, from)} empty`; o.lines.push({ t: `${o.warn}.`, why: [now.hold ? 'danger' : 'empty', from], bad: 1 }); } }
    return out.slice(0, max || 3);
  };
  // places of yours most likely to fall, worst first (for digging in, and for the recap)
  T.weak = function (v, pws, max, only) {
    const out = [];
    for (const pw of pws) for (const x of threatened(v, pw)) { if (only && !only.includes(x)) continue; const f = T.fall(v, pw, x); if (f.p >= 0.1) out.push({ x, pw, p: f.p, att: f.att, hold: f.hold, score: f.p * ((N(v)[x].vc ? 10 : 0) + (v.fac[x] ? 4 : 0) + N(v)[x].value + 1) }); }
    return out.sort((a, b) => b.score - a.score || a.x - b.x).slice(0, max || 3);
  };

  // ---------- a battle: fight on or pull back ----------
  T.battle = function (v, pw, b) {
    const att = b.A === pw, sea = !!N(v)[b.at].sea, x = b.at, L = []; let go, back;
    const stay = still(v, pw);
    if (b.kind === 'raid') go = { t: `Bombs cost ${P(v)[v.own[x]].name} money. ${cap(stay)}.`, why: ['raid'] };
    else if (b.clash) { go = { t: 'Win and your group may carry on.', why: ['clash'] }; back = { t: 'Pull back and they stay where they started.', why: ['pull'] }; }
    else if (sea) { go = { t: `Win and the sea is clear. ${cap(stay)}.`, why: ['sea'] }; back = { t: 'Pull back and you keep the ships you have left.', why: ['pull'] }; }
    else if (att) {
      const t = T.take(v, pw, x), can = E.sideUnits(v, b, 'A').some(u => ground(u.k)), up = t.inc1 - t.inc0;
      go = !can ? { t: `No ground troops here, so you can't take ${nm(v, x)}.`, why: ['ground'], bad: 1 } : t.ends ? { t: `Win and hold ${nm(v, x)}: you win the war.`, why: ['prize', x], good: 1 } : t.n0 !== t.n1 ? { t: `Win ${nm(v, x)} and ${T.cities(v, pw, t.n0, t.n1)}.`, why: ['prize', x], good: 1 } : { t: `Win and ${up > 0 ? `you get $${up} more a ${turnWord(v)}` : `take ${nm(v, x)}`}. No ★ here.`, why: ['land', x], good: 1 };
      back = { t: `Pull back and ${stay}. You keep the troops you have left.`, why: ['pull'] };
    } else {
      const own = v.own[x], pwr = E.friendly(v, own, pw) ? own : pw;
      go = { t: `Hold and you keep ${star(v, x)}.`, why: [N(v)[x].vc ? 'mycity' : 'land', x], good: 1 };
      back = { t: `Pull back and they take it, ${lossText(v, pwr, x)}.`, why: [N(v)[x].vc ? 'mycity' : 'land', x], bad: 1 };
    }
    L.push(go); if (back) L.push(back);
    return { go, back, lines: L };
  };

  // the units you are about to give up
  T.cas = u => ({ t: `You give up $${worth(u)} of troops here.`, why: ['cas'] });

  // ---------- an order the codebreakers cracked: only what its level shows ----------
  T.cracked = function (v, pw, o) {
    if (o.to == null) return { t: 'Where it goes is still hidden.', why: ['hidden'] };
    if (N(v)[o.to].sea) return { t: 'They are heading for the sea. No city is there.', why: ['sea'] };
    const own = v.own[o.to]; if (!E.friendly(v, own, pw)) return { t: `They already hold ${nm(v, o.to)}. This is no attack on you.`, why: ['codes'] };
    const f = T.fall(v, own, o.to); return { t: `${f.hold ? `${f.hold} of yours hold${f.hold === 1 ? 's' : ''} it` : 'Nobody holds it'}. Lose it ${lossText(v, own, o.to)}.`, why: [N(v)[o.to].vc ? 'mycity' : 'land', o.to], bad: 1 };
  };
  T.mapLine = function (v, pw, x) {
    if (N(v)[x].sea || !N(v)[x].vc) return null;
    if (E.friendly(v, v.own[x], pw)) return `Lose it ${lossText(v, v.own[x], x)}.`;
    const t = T.take(v, pw, x); return t.ends ? `Hold it when a ${turnWord(v)} ends and you win.` : `Take it and ${T.cities(v, pw, t.n0, t.n1)}.`;
  };

  // ---------- the recap: what changed for you since your last one, and what is coming ----------
  // fxs: the engine's own events since then, oldest first (all of them happened in the open)
  const worth = u => { let n = 0; for (const k in u || {}) if (K[k]) n += K[k].cost * u[k]; return n; };
  T.recap = function (v, pw, pws, fxs) {
    const g = T.goal(v, pw), my = new Set(pws), tm = team(v, pw), out = { head: `Round ${v.round}${g.short ? ` of ${g.last}` : ''}. ${T.place(v, pw).a}.`, happened: [], next: [] }, w = turnWord(v), H = out.happened;
    const caps = fxs.filter(f => f.kind === 'capture'); let n = E.vcCount(v, 'axis'); const cityLines = [];
    // walk back from today's count, so each line has the count before and after it
    for (const f of caps.slice().reverse()) {
      if (!N(v)[f.at].vc) continue; const a = team(v, f.pw) === 'axis' ? 1 : 0, b = team(v, f.prev) === 'axis' ? 1 : 0, was = n - a + b, ours = team(v, f.by) === tm;
      cityLines.unshift({ t: `${my.has(f.by) ? 'You' : P(v)[f.by].name} took ★ ${nm(v, f.at)}: ${T.cities(v, pw, was, n)}.`, why: [ours ? 'mycity' : 'lostcity', f.at], good: ours, bad: !ours, seq: f.seq }); n = was;
    }
    H.push(...cityLines.slice(-3));
    const net = {}; for (const f of caps) if (!N(v)[f.at].vc) { const q = net[f.at] || (net[f.at] = { a: f.prev }); q.b = f.pw; }
    let got = 0, gone = 0, gv = 0, lv = 0; for (const x in net) { const q = net[x], a = my.has(q.a), b = my.has(q.b); if (!a && b) { got++; gv += N(v)[x].value; } if (a && !b) { gone++; lv += N(v)[x].value; } }
    if (got || gone) { const d = gv - lv; H.push({ t: `Places with no ★: you ${[got ? `took ${got}` : '', gone ? `lost ${gone}` : ''].filter(Boolean).join(' and ')}. That is ${d ? `$${Math.abs(d)} ${d > 0 ? 'more' : 'less'}` : 'the same money'} a ${w}.`, why: ['land'], good: d > 0, bad: d < 0, got, gone, d }); }
    const bs = fxs.filter(f => f.kind === 'battleEnd' && (my.has(f.A) || my.has(f.D))); if (bs.length) {
      let a = 0, d = 0; for (const f of bs) { a += worth(my.has(f.A) ? f.aLost : f.dLost); d += worth(my.has(f.A) ? f.dLost : f.aLost); }
      H.push({ t: `${bs.length} battle${s(bs.length)}: you lost $${a} of troops, they lost $${d}.`, why: ['losses'], good: d > a, bad: a > d, a, d });
    }
    const inc = fxs.filter(f => f.kind === 'income' && my.has(f.pw)); if (inc.length) { const t = inc.reduce((q, f) => q + f.n, 0), none = inc.filter(f => f.capLost); H.push(none.length && !t ? { t: 'No money came in: your capital is lost.', why: ['income'], bad: 1, inc: 0 } : { t: `$${t} came in from what you hold.`, good: 1, inc: t }); }
    for (const f of fxs) if (f.kind === 'raid' && my.has(f.def) && f.dmg) H.push({ t: `Bombers cost you $${f.dmg} in ${nm(v, f.at)}.`, why: ['raid'], bad: 1 });
    const cards = fxs.filter(f => f.kind === 'money' && my.has(f.pw) && f.n).reduce((q, f) => q + f.n, 0); if (cards) H.push({ t: `Event cards ${cards > 0 ? 'gave' : 'cost'} you $${Math.abs(cards)}.`, good: cards > 0, bad: cards < 0, cards });
    out.happened = H.slice(0, 7);
    // what is coming, from the open board only
    const left = g.last - v.round + 1, X2 = out.next;
    if (g.short) X2.push({ t: left === 1 ? 'This is the last round. The ★ cities are counted after it.' : `${left} rounds left, with this one.` });
    const wk = T.weak(v, pws, 1, E.board(v.th).vcs)[0]; if (wk) X2.push({ t: `★ ${nm(v, wk.x)} may fall: ${pc(wk.p)} if ${wk.att === 1 ? 'the 1 enemy nearby comes' : `all ${wk.att} enemies nearby come`}.`, why: ['danger', wk.x], bad: 1 });
    let near = null; for (const x of mine(v, pws)) { if (!E.unitsAt(v, x).some(u => my.has(u.pw) && ground(u.k))) continue; const c = nearCity(v, v.own[x], x); if (c && (!near || c.d < near.d)) near = c; }
    if (near) { const h = E.unitsAt(v, near.x).filter(u => E.fights(u.k) && u.on == null && !E.isSea(u.k)).length; X2.push({ t: `★ ${nm(v, near.x)} is ${near.d} step${s(near.d)} from your troops. ${h ? `${h} unit${s(h)}` : 'Nobody'} guard${h < 2 ? 's' : ''} it.`, why: ['prize', near.x], good: 1 }); }
    return out;
  };

  // ---------- why, why, why ----------
  // Each topic is one small answer, and `next` is [topic, arg, the question a person would ask after hearing it]. The
  // question is written on the link, so an answer can only be followed by something it makes you ask. If no question
  // comes naturally, go straight to how you win. `ask` is the first question, for whoever taps Why?.
  const die = n => n <= 0 ? 'never' : n === 1 ? 'on a 1' : `on ${n} or less`;
  const STARS = 'Why do ★ cities matter?', FOR = 'What do I need troops for?', it = (v, x) => N(v)[x].vc || N(v)[x].name;
  const WHY = {
    win: (v, pw) => ({ ask: 'How do I win?', t: T.win(v, pw) }),
    place: (v, pw) => { const g = T.goal(v, pw), ax = cap(axisName(v)); return { ask: 'How am I doing?', t: `${g.axis ? 'You hold' : ax + ' holds'} ${g.n} ★ cities now. ${g.axis ? 'You need' : 'It needs'} ${g.need}.`, next: ['win', null, 'So when do I win?'] }; },
    rounds: (v, pw) => { const g = T.goal(v, pw); return { ask: 'When does the war end?', t: g.short ? `It stops when round ${g.last} ends.` : `It stops when a side wins, or when round ${g.last} ends.`, next: ['win', null, 'Who wins then?'] }; },
    prize: (v, pw, x) => { const c = P(v).find(p => E.capitalOf(v, p.id) === x && p.capWin !== false && p.team !== team(v, pw)); return c ? { ask: `Why take ${it(v, x)}?`, t: `${nm(v, x)} is the home city of ${c.name}. Without it, ${c.name} is beaten.`, next: ['win', null, 'So do I win?'] } : { ask: `Why take ${it(v, x)}?`, t: `${nm(v, x)} is a ★ city. ${cap(oneFoe(v, pw))} holds it now.`, next: ['win', null, STARS] }; },
    mycity: (v, pw, x) => ({ ask: `Why keep ${it(v, x)}?`, t: `${nm(v, x)} is a ★ city. It counts for the side that holds it.`, next: ['win', null, STARS] }),
    gone: (v, pw, x) => { const own = E.friendly(v, v.own[x], pw) ? v.own[x] : pw, c = Object.assign({}, v, { own: v.own.slice() }); c.own[x] = own; const l = T.lose(c, own, x), $ = l.inc0 - l.inc1; return l.ends ? { t: 'Then your side loses the war.', next: ['win', null, 'So how do I win?'] } : l.n0 !== l.n1 ? { t: `Then ${T.cities(v, pw, l.n0, l.n1)}.`, next: ['win', null, STARS] } : $ > 0 ? { t: `Then they get the $${$} a ${turnWord(v)} it pays, and money buys troops.`, next: ['troops', null, 'What do troops do?'] } : { t: 'They get one step closer to your ★ cities.', next: ['win', null, STARS] }; },
    lostcity: (v, pw, x) => ({ ask: `Can I get ${it(v, x)} back?`, t: `Yes. They hold ${nm(v, x)} now, but you can still take it back.`, next: ['win', null, STARS] }),
    road: (v, pw, x) => { const c = nearCity(v, pw, x), t = c && E.isEnemy(v, v.own[x], pw) && c.d ? c : null; return { ask: 'Why take it, then?', t: t ? `${N(v)[x].name} is on the way: ★ ${nm(v, t.x)} is ${t.d} step${s(t.d)} from it.` : N(v)[x].value ? `It pays $${N(v)[x].value} a ${turnWord(v)}, and money buys troops.` : 'It pays nothing. It only gives you a place to stand.', next: t || !N(v)[x].value ? ['win', null, STARS] : ['troops', null, FOR] }; },
    land: (v, pw, x) => ({ ask: x != null ? `What is ${it(v, x)} good for?` : 'What are they good for?', t: x != null && !N(v)[x].value ? `${N(v)[x].name} pays nothing. It is only a place to stand.` : `${x != null ? `${N(v)[x].name} pays $${N(v)[x].value}` : 'Land pays you'} a ${turnWord(v)}, and money buys troops.`, next: ['troops', null, FOR] }),
    income: (v, pw) => { const i = E.incomeOf(v, pw); return { ask: 'Why no money?', t: i.capLost ? 'Without your capital you get no money at all.' : 'Your capital was lost when the money came in.', next: ['money', null, 'What do I need money for?'] }; },
    money: () => ({ ask: 'What is money for?', t: 'Money buys new troops.', next: ['troops', null, FOR] }),
    troops: () => ({ ask: FOR, t: 'Troops take ★ cities. They also stop the enemy taking yours.', next: ['win', null, STARS] }),
    odds: (v, pw, x) => ({ ask: 'How do you know?', t: 'We fought this battle 120 times with practice dice. That is how often you won.', next: ['luck', x, 'So will that happen?'] }),
    luck: (v, pw, x) => ({ t: turnWord(v) === 'round' ? 'Maybe not. The enemy moves at the same time, so it can still change.' : 'Maybe not. The real dice can be kinder, or meaner.', next: N(v)[x].sea ? ['sea', null, 'Then why fight at all?'] : [N(v)[x].vc ? 'prize' : 'road', x, 'Then why fight at all?'] }),
    losses: () => ({ ask: 'Why count it in money?', t: 'That is what it costs to buy those troops again.', next: ['troops', null, FOR] }),
    ground: () => ({ ask: 'Why do I need ground troops?', t: 'Only ground troops can take a place for you.', next: ['win', null, 'Why do I want to take places?'] }),
    danger: (v, pw, x) => { const own = E.friendly(v, v.own[x], pw) ? v.own[x] : pw, f = T.fall(v, own, x); return { ask: `Why might ${it(v, x)} fall?`, t: `${f.att} enemy unit${s(f.att)} ${f.att === 1 ? 'is' : 'are'} close enough to reach ${nm(v, x)}. ${f.hold} hold${f.hold === 1 ? 's' : ''} it.`, next: ['worst', x, 'Will they all come?'] }; },
    worst: (v, pw, x) => ({ t: 'We can\'t know. This is the worst that could happen.', next: ['gone', x, 'What if I lose it?'] }),
    empty: (v, pw, x) => ({ ask: 'Why is that a risk?', t: `With nobody in ${nm(v, x)}, one enemy soldier can walk in.`, next: ['gone', x, 'What if they do?'] }),
    unit: (v, pw, k) => k === 'aa' ? { ask: 'What does it do?', t: 'It shoots at planes that attack here. It never attacks.', next: ['wire2', null, 'How does that help?'] } : k === 'tpt' ? { ask: 'What does it do?', t: 'It carries 2 ground units over the sea. It can\'t fight.', next: ['troops', null, 'What do they do over there?'] }
      : { ask: 'How good is it?', t: `When it attacks, it hits ${die(K[k].att)}. When it defends, ${die(K[k].def)}.`, next: E.isAir(k) ? ['ground', null, 'Can it take a place?'] : E.isSea(k) ? ['sea', null, 'Can it take a city?'] : ['walk', k, 'How soon can it get to a ★ city?'] },
    walk: (v, pw, k) => { const r = T.reach(v, pw, k); return { t: r ? `★ ${nm(v, r.x)} is ${r.steps} step${s(r.steps)} away. It walks ${K[k].mv} a ${turnWord(v)}.` : 'It can\'t walk to one from where it starts.', next: r ? ['win', null, STARS] : ['troops', null, 'Then what is it for?'] }; },
    sea: () => ({ ask: 'Why fight at sea?', t: 'Ships can\'t take a city. But a clear sea lets your transports carry troops across.', next: ['troops', null, 'What do the troops do there?'] }),
    fac: () => ({ ask: 'Why build a factory?', t: 'It makes as many new units as its land is worth.', next: ['troops', null, FOR] }),
    stn: () => ({ ask: 'What does a station do?', t: 'It rolls one die a round, and can crack an enemy order.', next: ['codes', null, 'What is a cracked order?'] }),
    hut: () => ({ ask: 'What do codebreakers do?', t: 'They read enemy orders. With more points, they read more of each one.', next: ['guard', null, 'What good is that?'] }),
    cipher: () => ({ ask: 'What does a new code do?', t: 'It makes your orders harder for them to read.', next: ['surprise', null, 'What if they read one?'] }),
    codes: () => ({ ask: 'Why show me this?', t: 'It is an enemy order your side has read, all of it or a part.', next: ['guard', null, 'What good is that?'] }),
    hidden: () => ({ ask: 'Why is it hidden?', t: 'Your codebreakers read only part of this order.', next: ['guard', null, 'What good is a part?'] }),
    guard: () => ({ ask: 'What can I do about it?', t: 'If you know what is coming, you can put more guards in the way.', next: ['win', null, 'Why do I have to hold on?'] }),
    surprise: () => ({ ask: 'Why hide my orders?', t: 'They would send more guards to the place you want.', next: ['win', null, 'Why do I want it?'] }),
    labels: () => ({ ask: 'What do these marks mean?', t: '✅ is a promise. ❔ can still change. 🎭 is a trick and never happens.', next: ['trick', null, 'Why would I trick them?'] }),
    trick: () => ({ t: 'They may send their guards to the wrong place.', next: ['win', null, 'Why do I want that?'] }),
    pull: () => ({ ask: 'Why pull back?', t: 'Troops that get away can fight again later.', next: ['troops', null, 'What would they fight for?'] }),
    cas: () => ({ ask: 'Which ones should I lose?', t: 'Cheap ones first keeps your strong ones fighting.', next: ['ground', null, 'Is there a kind I must keep?'] }),
    pick: () => ({ ask: 'Why are they free?', t: `You won enough battles, so ${E.WINS.keep} units are free.`, next: ['troops', null, FOR] }),
    raid: () => ({ ask: 'Why bomb a factory?', t: 'Bombs cost its owner money.', next: ['money', null, 'What does money do?'] }),
    card: (v, pw, id) => { const c = E.board(v.th).cards[id || (v.ev && v.ev.card)]; return { ask: 'Where does this card come from?', t: `Each round brings one card from real history.${c ? ` This one helps ${c.side === team(v, pw) ? 'your side' : 'the other side'}.` : ''}`, next: ['place', null, 'So how am I doing?'] }; },
    wire: () => ({ ask: 'What does wire do?', t: 'Wire stops the first hit when they attack here.', next: ['wire2', null, 'How does that help?'] }),
    wire2: () => ({ t: 'More of your guards stay standing, so the place is harder to take.', next: ['win', null, 'Why do I have to hold on?'] }),
    mines: () => ({ ask: 'What do mines do?', t: 'Mines can sink ships that sail in. Yours too!', next: ['ships', null, 'Why stop their ships?'] }),
    ships: () => ({ t: 'Their ships can bring troops to land you hold.', next: ['win', null, 'Why do I have to hold it?'] }),
    clash: () => ({ ask: 'What happened here?', t: 'Two groups met on the way. Only the winner may go on.', next: ['win', null, 'Why do I want to go on?'] }),
    closer: () => ({ ask: 'Why move closer?', t: 'The closer they are, the sooner they can take the city.', next: ['win', null, STARS] }),
    // the step you are in
    buy: () => ({ ask: 'What do I do now?', t: 'You turn money into troops.', next: ['troops', null, FOR] }),
    plan: () => ({ ask: 'What do I do now?', t: 'You tell your troops where to go. Then every side moves at once.', next: ['secret', null, 'Can the enemy see my plan?'] }),
    secret: () => ({ t: 'No, except orders their codebreakers crack.', next: ['surprise', null, 'What if they crack one?'] }),
    revise: () => ({ ask: 'What do I do now?', t: 'The codebreakers are done. You may change your plan one last time.', next: ['guard', null, 'Why would I change it?'] }),
    reinf: (v, pw) => { const g = T.goal(v, pw); return g.short && v.round >= g.last ? { ask: 'What do I do now?', t: 'The war ends after this step. Moving up now takes no new city.', next: ['win', null, 'Then who wins?'] } : { ask: 'What do I do now?', t: 'Troops that did not move or fight may move up now.', next: ['closer', null, 'Why move them up?'] }; },
    orders: () => ({ ask: 'What do I do now?', t: 'You write your attacks first. The enemy may read some of them.', next: ['surprise', null, 'What if they read one?'] }),
    react: () => ({ ask: 'What do I do now?', t: 'You read part of their plan before they attack.', next: ['guard', null, 'What can I do about it?'] }),
    combat: () => ({ ask: 'What do I do now?', t: 'Your troops may attack. Win a fight, and they can take the land.', next: ['win', null, 'Which land do I want?'] }),
    battle: () => ({ ask: 'How does a battle work?', t: 'Both sides roll dice. Each hit takes out one unit.', next: ['left', null, 'How does it end?'] }),
    left: () => ({ t: 'The side with troops left wins the place.', next: ['win', null, 'Why do I want it?'] }),
    noncombat: () => ({ ask: 'What do I do now?', t: 'The fighting is over. Move troops up, and land your planes.', next: ['closer', null, 'Why move them up?'] }),
    placing: () => ({ ask: 'What do I do now?', t: 'You put your new troops on the map.', next: ['where', null, 'Where should they go?'] }),
    where: () => ({ t: 'Where the enemy is close, or near a ★ city you want.', next: ['win', null, STARS] })
  };
  // the questions and answers behind one Why?: [{ q, t }], the last is always how you win
  T.steps = function (v, pw, topic, arg) {
    const out = [], seen = {}; let q = [topic, arg, null];
    while (q && WHY[q[0]] && !seen[q[0]] && out.length < 9) { seen[q[0]] = 1; const w = WHY[q[0]](v, pw, q[1]); out.push({ q: q[2] || w.ask, t: w.t }); q = w.next; }
    return out;
  };
  T.chain = (v, pw, topic, arg) => T.steps(v, pw, topic, arg).map(x => x.t);
  T.topics = Object.keys(WHY);
  T.stepTopic = st => ({ buy: 'buy', sbuy: 'buy', orders: 'orders', react: 'react', combat: 'combat', noncombat: 'noncombat', place: 'placing', battle: 'battle', sbattle: 'battle', splan: 'plan', srevise: 'revise', sreinf: 'reinf' })[st.step] || 'place';
  // the words in each sentence of a line, for the test
  T.count = t => t.split(/(?<=[.!?])\s+/).map(q => q.split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w)).length);
  if (node) module.exports = T; else root.IFTell = T;
})(typeof window !== 'undefined' ? window : globalThis);
