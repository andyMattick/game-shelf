/* Legions of Rome: every choice says what it does to you, and every "Why?" ends at how you win. Small words, real numbers.
 *   now(v, me)                 where you stand, in one or two sentences
 *   march(v, me, lid, u, o)    one place a legion can go (o: help.js marchOptions): { head, eff, lines }
 *   buy(v, me, item, opt)      one thing in the shop: { short, lines }
 *   deal(v, me, offer)         what an offer does to you if both sides say yes: lines
 *   peace, table, battle, betray, promote, merc, games, prize, worth, keep: the other kinds of choice
 *   mark(v, me), recap(...)    the round just finished: what changed for you, the cause, and what is coming
 *   chain(v, me, topic, arg)   the answers to "Why?", one step deeper each time, always ending at how you win
 * A line is { t, why: [topic, arg], good, bad }. Pure: it reads one seat's view (LRHelp.view) and works each choice out by
 * playing it on a copy of the game. Battle odds come from made-up dice, never from the game's own dice. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const LR = node ? require('./engine.js') : root.LR, Help = node ? require('./help.js') : root.LRHelp;
  const P = LR.P, count = LR.count, VP = LR.VP, T = {};
  const lite = v => JSON.parse(JSON.stringify(Object.assign({}, v, { log: [], fxq: [] })));
  const S = n => (Math.abs(n) === 1 ? '' : 's'), n1 = (n, w) => `${n} ${w}${S(n)}`, sg = n => (n < 0 ? '−' : '+') + Math.abs(n);
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1), list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  const nth = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
  const nm = (v, q) => String(v.players[q].name).replace(/^Caesar\s+/, ''), pn = p => String(P[p].short || P[p].name).replace(/\s*\(.*$/, '');
  const years = v => !!(v.opts && v.opts.years), pts = n => n1(n, 'point');
  const landPts = p => P[p].value / 6 * VP.prov, pays = (v, p) => P[p].value + (v.city[p] ? LR.CITY_TRIB : 0);
  const price = (v, me, k) => (LR.resOn(v) && LR.RES_ITEMS[k] ? LR.resBest(v, me, k, 1).cost : LR.price(v, k));
  const L = (t, why, tone) => ({ t, why, good: tone > 0 || undefined, bad: tone < 0 || undefined });

  // ---------- your place: points in a war of years; how much your land pays when the last Caesar wins ----------
  function tab(v, me) {
    const st = LR.standings(v); // v.token (simultaneous orders): the last word on a tie goes by the token's order, as on the scoreboard
    if (v.token) { for (const r of st) r.oi = v.token.indexOf(r.pid); st.sort((a, b) => (a.out - b.out) || b.pts.total - a.pts.total || b.land - a.land || b.gold - a.gold || b.gens - a.gens || b.oi - a.oi); }
    const rows = st.filter(r => !r.out).map(r => ({ pid: r.pid, n: years(v) ? r.pts.total : r.land, pts: r.pts, land: r.land }));
    if (!years(v)) rows.sort((a, b) => b.n - a.n);
    rows.forEach((r, i) => { r.place = years(v) ? i + 1 : 1 + rows.filter(x => x.n > r.n).length; });
    return { rows, my: rows.find(r => r.pid === me) || null, top: rows.find(r => r.pid !== me) || null, of: rows.length };
  }
  T.tab = tab; T.nth = nth; T.short = pn; T.years = years;
  T.now = function (v, me) {
    const t = tab(v, me), a = t.my, o = t.top; if (!a) return ''; if (!o) return 'You are the last Caesar.';
    if (!years(v)) return `Your land pays ${a.n} a turn: ${nth(a.place)} of ${t.of}. ${n1(t.of - 1, 'rival')} left to catch.`;
    if (a.n === o.n) return `You have ${pts(a.n)}, the same as ${nm(v, o.pid)}.`;
    return a.place === 1 ? `You lead with ${pts(a.n)}. ${nm(v, o.pid)} is next with ${o.n}.` : `You are ${nth(a.place)} with ${pts(a.n)}. ${nm(v, o.pid)} leads with ${o.n}.`;
  };

  // ---------- two copies of the game, compared for you ----------
  const gensOf = (v, q) => v.leaders.filter(l => l.alive && l.pid === q && l.kind === 'general').length;
  const troopsAll = (v, q) => v.army.reduce((s, r) => s + (r[q] ? count(r[q]) : 0), 0);
  function diff(a, b, me) {
    const A = tab(a, me), B = tab(b, me), x = A.my, y = B.my; if (!x || !y) return null;
    const by = {}; for (const k in VP) { const n = (y.pts[k] || 0) - (x.pts[k] || 0); if (n) by[k] = n; }
    return { from: x.n, to: y.n, p0: x.place, p1: y.place, by, land: y.land - x.land, land1: y.land, gold: [a.players[me].gold, b.players[me].gold], gens: gensOf(b, me) - gensOf(a, me), troops: [troopsAll(a, me), troopsAll(b, me)],
      who: A.rows.filter(r => r.pid !== me).map(r => { const s = B.rows.find(z => z.pid === r.pid); return s ? { pid: r.pid, from: r.n, to: s.n, p0: r.place, p1: s.place } : { pid: r.pid, out: true }; }) };
  }
  T.diff = diff;
  const score = (v, a, b) => (a === b ? (years(v) ? `still ${pts(b)}` : `land still pays ${b}`) : years(v) ? `${a} → ${pts(b)}` : `land pays ${a} → ${b}`);
  const place = (a, b) => (a === b ? `still ${nth(b)}` : `${nth(a)} → ${nth(b)}`);
  const placeLine = (v, d) => (d.from === d.to && d.p0 === d.p1 ? null : L(`You: ${score(v, d.from, d.to)}, ${place(d.p0, d.p1)}.`, ['place'], d.to - d.from || d.p0 - d.p1));
  const CAT = { prov: ['land', ['tribute']], city: ['cities', ['city']], fort: ['walls', ['wall']], road: ['roads', ['road']], gen: ['generals', ['gens']], pris: ['prisoners', ['pris']], home: ['your home', ['home']], caesar: ['catching a Caesar', ['caesar']], win: ['winning a battle', ['fight']], galley: ['galleys', ['galley']], gold: ['your talents', ['cost']], oath: ['a broken promise', ['oath']] };
  // the parts of a change, biggest first; skip: what the caller has already said
  function parts(v, d, skip) {
    const out = [], no = skip || [];
    if (d.land && !no.includes('land')) out.push(L(`${sg(d.land)} talents every turn.`, ['tribute'], d.land));
    if (years(v)) for (const k of Object.keys(d.by).sort((a, b) => Math.abs(d.by[b]) - Math.abs(d.by[a]))) { if (!no.includes(k)) out.push(L(`${sg(d.by[k])} ${'point' + S(d.by[k])} for ${CAT[k][0]}.`, CAT[k][1], d.by[k])); }
    else if (d.gens && !no.includes('gen')) out.push(L(`${sg(d.gens)} general${S(d.gens)}.`, ['gens'], d.gens));
    if (d.gold[0] !== d.gold[1] && !no.includes('money')) out.push(L(`Your talents: ${d.gold[0]} → ${d.gold[1]}.`, ['money'], d.gold[1] - d.gold[0]));
    return out;
  }
  const rivals = (v, d, only) => d.who.filter(w => (only ? only.includes(w.pid) : true) && (w.out || w.from !== w.to)).slice(0, 2).map(w => (w.out ? L(`${nm(v, w.pid)} is out of the war.`, ['caesar'], 1) : L(`${nm(v, w.pid)}: ${score(v, w.from, w.to)}, ${place(w.p0, w.p1)}.`, ['rival', w.pid])));
  const nothing = () => L('Nothing changes for you now.', null);

  // ---------- marching ----------
  const foes = (v, me, p) => LR.presentPids(v, p).filter(q => q !== me && !LR.atPeace(v, me, q) && count(LR.units(v, p, q)));
  // the end of the march on a copy: every other fight is set aside, the one at `winAt` is won, and the land that is
  // yours is taken by the engine itself. The tribute that comes either way is taken out again.
  function calm(v, me, keep) {
    const s = lite(v); s.seed = 1;
    for (let p = 0; p < P.length; p++) if (p !== keep && count(LR.units(s, p, me)) && foes(s, me, p).length) delete s.army[p][me];
    for (const g of s.galleys) if (g.alive && g.pid !== me && s.galleys.some(x => x.alive && x.pid === me && x.sea === g.sea)) g.sea = -1;
    return s;
  }
  function settle(v, me, winAt) {
    const s = calm(v, me, winAt);
    if (winAt != null) { for (const q of foes(s, me, winAt)) delete s.army[winAt][q]; s.players[me].wins = (s.players[me].wins || 0) + 1; }
    const t = LR.apply(s, me, { t: 'endMove' }), tr = t.fxq.find(f => f.kind === 'tribute' && f.pid === me);
    if (tr) t.players[me].gold -= tr.amount;
    return t;
  }
  // how often you would win the fight at p, out of 100 tries with made-up dice; null when it can't be settled by fighting on
  function tries(b, me, p, n) {
    let won = 0; const N = n || 100;
    for (let k = 0; k < N; k++) {
      b.seed = Math.imul(k + 1, 0x9E3779B1) | 0; let t; try { t = LR.apply(b, me, { t: 'fight', all: true }); } catch (e) { return null; }
      const f = t.fxq.filter(x => x.kind === 'won').pop(), w = f && t.fxq.find(x => x.kind === 'won' && !!x.sea === !!b.battle.sea && x.at === p); if (!w) return null;
      if (w.winner === me) won++;
    }
    return won / N;
  }
  function chance(m, me, to) {
    if (m.simProj || m.sim) return null; // simultaneous orders: rivals move too, so nobody can say
    const s = LR.apply(calm(m, me, to), me, { t: 'endMove' }); if (!s.battle || s.battle.at !== to || s.battle.sea) return null;
    return tries(lite(s), me, to);
  }
  const odds = c => { const n = Math.round(c * 10); return c >= 0.97 ? 'you win almost every time' : c <= 0.03 ? 'you almost never win' : n === 5 ? 'you win about half the time' : `you win about ${Math.min(9, Math.max(1, n))} in 10`; };
  T.odds = odds;
  // the same game after the fight at p is lost: your troops there are gone and your leaders are caught
  function lost(v, me, p, by) {
    const s = lite(v); delete s.army[p][me]; let out = false;
    for (const l of LR.leadersAt(v, p, me)) { const x = s.leaders[l.id]; if (x.kind === 'caesar') out = true; else { x.alive = false; x.held = by; } }
    s.players[by].wins = (s.players[by].wins || 0) + 1;
    return { s, out };
  }
  function loseLine(v, me, m, p, by) {
    const n = count(LR.units(m, p, me)), r = lost(m, me, p, by); if (r.out) return L('Lose, and your Caesar is caught. You are out.', ['mycaesar'], -1);
    const g = LR.leadersAt(m, p, me).length, d = diff(v, r.s, me), x = years(v) && d.to !== d.from ? `: ${pts(Math.abs(d.to - d.from))} less` : '';
    return L(`Lose, and ${n1(n, 'troop')}${g ? ` and ${n1(g, 'general')}` : ''} are gone${x}.`, ['lose'], -1);
  }
  /* The board as it would be if my march began right now, for planning while someone else is on turn: my leaders, troops
   * and galleys rested, and `moves` ([{ leader, to, u }], the marches already planned) made in order, so the next one is
   * told on top of them. Built from my own view only; null when nobody can plan (simultaneous orders, the Games). */
  T.ahead = function (v, me, moves) {
    if (v.phase !== 'play' || v.oly || v.players[me].out || (v.opts && v.opts.simul)) return null;
    let s = lite(v);
    if (s.turn !== me || s.step !== 'move') {
      s.turn = me; s.step = 'move'; s.battle = null; s.battles = [];
      for (const l of s.leaders) if (l.pid === me && l.alive) l.moved = false;
      for (const g of s.galleys) if (g.pid === me && g.alive) g.moved = false;
      for (const a of s.army) if (a && a[me]) a[me].ti = a[me].tc = a[me].tk = 0;
    }
    for (const m of moves || []) { const a = { t: 'move', leader: m.leader, i: m.u.i | 0, c: m.u.c | 0, k: m.u.k | 0, to: m.to }; if (!LR.check(s, me, a)) s = LR.apply(s, me, a); }
    return s;
  };
  T.march = function (v, me, lid, u, o) {
    const a = { t: 'move', leader: lid, i: u.i | 0, c: u.c | 0, k: u.k | 0, to: o.to }; if (LR.check(v, me, a)) return null;
    const from = v.leaders[lid].loc, to = o.to, name = pn(to), n = count(u), how = o.mode === 'sea' ? ' by sea' : o.mode === 'road' ? ' by road' : '';
    const own = v.own[to], foe = LR.presentPids(v, to).find(q => q !== me && count(LR.units(v, to, q))), breach = LR.breachOf(v, me, a);
    const m = LR.apply(lite(v), me, a), fight = foe != null && foes(m, me, to).length > 0, sim = !!(v.simProj || v.sim);
    const w = settle(m, me, fight ? to : null), d = diff(settle(v, me), w, me), out = { to, kind: o.kind, eff: '', lines: [] };
    const him = foe != null ? foe : own >= 0 && own !== me ? own : breach, mine = count(LR.units(m, to, me)), won = w.phase === 'over' && w.winner === me;
    const c = fight ? chance(m, me, to) : null, siege = fight && v.opts.sieges && v.city[to] && own === foe;
    if (breach != null) out.head = `${fight ? 'Attack' : 'Enter'} ${name}${how}: breaks your peace with ${nm(v, breach)}`;
    else if (fight) out.head = `Attack ${name}${how}: ${mine} against ${nm(v, foe)}'s ${count(LR.units(v, to, foe))}`;
    else if (own === me) out.head = `Go to ${name}${how}: your land`;
    else out.head = `Take ${name}${how}: ${own >= 0 ? `${nm(v, own)}'s, no troops` : 'free land'}`;
    if (own !== me && !fight && !n && breach == null) { out.head = `Go to ${name}${how}: ${own >= 0 ? `${nm(v, own)}'s land` : 'free land'}`; out.eff = 'he goes alone, so he can\'t take it'; out.lines.push(L('He goes alone. Only troops can take land.', ['alone'])); return out; }
    if (breach != null) out.lines.push(L(`${nm(v, breach)} gets all your ${v.players[me].gold} talents.`, ['oath', breach], -1));
    if (fight) {
      const word = /good odds/.test(o.text) ? 'You are much stronger.' : /even odds/.test(o.text) ? 'You are about as strong.' : 'They are stronger.';
      out.lines.push(L(siege ? 'The city shoots first, so this can take turns.' : c != null ? `${cap(odds(c))}.` : word, ['fight', to], c != null ? c - 0.5 : 0));
    }
    const eff = [];
    if (fight) eff.push(siege ? 'a siege' : c != null ? odds(c) : /good odds/.test(o.text) ? 'you are stronger' : /even odds/.test(o.text) ? 'evenly matched' : 'they are stronger');
    if (won) { eff.push('win the war'); out.lines.push(L('Win here and you win the war.', ['caesar'], 1)); }
    else if (d) {
      const got = parts(v, d, ['money']); for (const x of got) if (x.why && x.why[0] === 'tribute' && breach == null) x.why = ['land', to];
      if (fight && got.length) got[0].t = `If you win: ${got[0].t}`; out.lines.push(...got);
      const pl = placeLine(v, d); if (pl) out.lines.push(pl);
      if (d.land && !fight) eff.push(`${sg(d.land)} talents a turn`);
      if (years(v) && d.from !== d.to) eff.push(`${fight ? 'win: ' : ''}${score(v, d.from, d.to)}`); else if (fight && d.land) eff.push(`win: ${sg(d.land)} talents a turn`);
      if (d.from !== d.to || d.p0 !== d.p1) eff.push(place(d.p0, d.p1));
      if (him != null) out.lines.push(...rivals(v, d, [him]));
    }
    if (own !== me && !fight && n && !won && !out.lines.length) { // the land doesn't change hands: say what is in the way
      const o2 = LR.presentPids(v, to).find(q => q !== me), here = count(LR.units(v, to, me));
      eff.push(o2 != null ? `you can't take it: ${nm(v, o2)} is there in peace` : here ? `joins your ${n1(here, 'troop')} there` : 'nothing changes now');
      out.lines.push(o2 != null ? L(`${nm(v, o2)} is there and you have peace. You can't take it.`, ['peaceme', o2], -1) : here ? L(`He joins your ${n1(here, 'troop')} there.`, ['troops']) : nothing());
    }
    if (own === me && !fight) {
      const h0 = count(LR.units(v, to, me)), th = Help.threat(v, me, to);
      out.lines.push(L(n ? `${name} is guarded by ${h0} → ${n1(mine, 'troop')}.` : 'A leader moves, no troops.', th ? ['guard', to] : ['troops'], n && th ? 1 : 0));
      eff.push(n ? `guards it: ${h0} → ${n1(mine, 'troop')}` : 'no troops with him'); if (!out.lines.some(x => x.why && x.why[0] === 'place')) eff.push('no points');
      if (!years(v)) eff.pop();
    }
    if (fight) out.lines.push(loseLine(v, me, m, to, foe));
    else if (!n) out.lines.push(L('He has no troops to keep him safe.', ['gens'], -1));
    // what he leaves behind
    const left = count(LR.units(m, from, me)), was = count(LR.units(v, from, me));
    if (from !== to && was && v.own[from] === me) {
      const th = Help.threat(v, me, from);
      if (!left && th) out.lines.push(L(`${pn(from)} is left empty. ${nm(v, th.pid)} has ${n1(th.n, 'troop')} close by.`, ['guard', from], -1));
      else if (left && LR.unled(m, from, me)) out.lines.push(L(`${n1(left, 'troop')} in ${pn(from)} ${left === 1 ? 'has' : 'have'} no leader.`, ['unled'], -1));
    }
    if (LR.rough(v, to)) out.lines.push(L(`${LR.WEATHER[v.weather.land[to]]} in ${name} slows the next march.`, null, -1));
    out.eff = eff.join(' · '); out.d = d; out.chance = c;
    return out;
  };

  // ---------- the shop ----------
  const TROOP = { i: ['foot soldier', 'foot soldiers'], c: ['rider', 'riders'], k: ['catapult', 'catapults'] };
  function site(v, me, item, use) {
    const act = at => Object.assign({ t: 'buy', item, at }, use || {}), ok = at => !LR.check(v, me, act(at));
    if (item === 'galley') { const z = LR.SEA.findIndex((_, i) => ok(i)); return z < 0 ? null : act(z); }
    const c = P.map(p => p.id).filter(p => v.own[p] === me && ok(p)); if (!c.length) return null;
    c.sort((a, b) => (!!v.fort[a] - !!v.fort[b]) || P[b].value - P[a].value); return act(c[0]);
  }
  // opt: { n (how many troops), at (which city), wood, stone (resources), place (a chosen province) }
  T.buy = function (v0, me, item, opt) {
    opt = opt || {}; let v = v0, cost = 0, use = null, act; const troop = !!TROOP[item], n = opt.n || 1, home = v.players[me].home;
    if (item !== 'road') {
      if (LR.resOn(v) && (LR.RES_ITEMS[item] || item === 'worker' || item === 'mine')) { const r = LR.resUse(v, me, { item, n, at: opt.place, wood: opt.wood | 0, stone: opt.stone | 0 }); cost = r.cost; if (LR.RES_ITEMS[item]) use = { wood: r.wood, stone: r.stone }; }
      else cost = LR.price(v, item) * n;
    }
    const poor = cost > v.players[me].gold; if (poor) { v = lite(v); v.players[me].gold = cost; }
    if (item === 'road') { act = null; for (const p of P) { if (v.own[p.id] !== me || !v.city[p.id]) continue; for (const q of p.adj) { const a = { t: 'road', a: p.id, b: q }; if (!act && !LR.check(v, me, a)) act = a; } } }
    else if (['city', 'fort', 'fortR', 'fortS', 'galley', 'mine'].includes(item)) act = opt.place != null ? Object.assign({ t: 'buy', item, at: opt.place }, use || {}) : site(v, me, item, use);
    else { act = Object.assign({ t: 'buy', item }, use || {}); if (n > 1) act.n = n; if (troop && opt.at != null && opt.at !== home) act.at = opt.at; }
    if (!act || LR.check(v, me, act)) return { short: null, lines: [L(ABOUT(v, me, item), [topicOf(item)])], none: true };
    const b = LR.apply(lite(v), me, act), d = diff(v, b, me), lines = [], at = troop ? (act.at != null ? act.at : home) : null, bits = [];
    if (troop) { const h = count(LR.units(v, at, me)); lines.push(L(`${pn(at)}: ${h} → ${n1(h + n, 'troop')}.`, [item], 1)); bits.push(item === 'i' ? `${n1(n, 'troop')} more` : item === 'c' ? `${n1(n, 'rider')}, ${n === 1 ? 'moves' : 'move'} 2` : `${n1(n, 'catapult')}, rolls +${n}`); }
    else if (item === 'worker' || item === 'mine') { lines.push(L(ABOUT(v, me, item), [item])); bits.push(item === 'worker' ? 'digs and carries' : `more ${LR.RES && v.res.land[act.at] || 'goods'}`); }
    if (d.land) bits.push(`${sg(d.land)} talents a turn`);
    const gp = d.by.gold || 0, give = d.to - d.from - (years(v) ? gp : 0);
    lines.push(...parts(v, d, ['gold', 'money']).map(x => (x.why && x.why[0] === 'gens' ? Object.assign(x, { why: [topicOf(item)] }) : x)));
    if (years(v) && !troop && !give) lines.push(L('No points for this one.', [topicOf(item)]));
    if (cost) lines.push(L(poor ? `It costs ${cost} talents. You have ${v0.players[me].gold}.` : `You pay ${cost} of your ${v0.players[me].gold} talents${gp && years(v) ? `: ${pts(-gp)} less` : ''}.`, ['cost'], -1));
    if (!poor) { const pl = placeLine(v, d); if (pl) lines.push(pl); else if (years(v)) lines.push(L(`You stay ${nth(d.p1)} with ${pts(d.to)}.`, null)); }
    if (item === 'city') { const back = Math.ceil(cost / LR.CITY_TRIB), rl = v.opts.roundLimit ? v.opts.roundLimit - v.round : null; lines.push(rl != null && back > rl ? L(`${rl ? n1(rl, 'round') + ' left' : 'No rounds left'}: it pays back ${rl * LR.CITY_TRIB} of its ${cost}.`, ['cost']) : L(`It pays for itself in ${n1(back, 'turn')}.`, ['tribute'], 1)); }
    const net = years(v) ? (poor ? give : d.to - d.from) : 0, moves = !poor && d.p0 !== d.p1 ? `, ${nth(d.p1)}` : '';
    // the points after the talents it costs stop counting: "net", so a tile never reads like a penalty (Dec 25, 2026)
    if (net) bits.push(`${net < 0 || gp ? 'net ' : ''}${sg(net)} point${S(net)}${moves}`); else if (years(v) && !troop && give) bits.push(`net 0 points (+${give}, costs ${-gp})${moves}`); else if (moves) bits.push(moves.slice(2));
    if (!bits.length) bits.push(item === 'gen' || item === 'hero' ? '1 general more' : item === 'galley' ? 'sail your legions' : item === 'road' ? 'march further' : /^fort/.test(item) ? 'safer city' : '');
    if (!lines.length) lines.push(L(ABOUT(v, me, item), [topicOf(item)]));
    return { short: bits.slice(0, 2).join(', '), lines, d, act, poor, cost };
  };
  const topicOf = k => ({ i: 'i', c: 'c', k: 'k', gen: 'gens', hero: 'hero', galley: 'galley', city: 'city', fort: 'wall', fortR: 'wall', fortS: 'wall', road: 'road', worker: 'worker', mine: 'mine' })[k] || 'money';
  const ABOUT = (v, me, k) => WHY[topicOf(k)](v, me).t;
  T.about = ABOUT;
  T.merc = function (v, me, m, cost) {
    const at = LR.mercHome(m).id, own = v.own[at], n = count(m.u), lines = [];
    lines.push(own === me ? L(`${n1(n, 'troop')} join you in ${pn(at)}, your land.`, ['merc'], 1) : L(`${n1(n, 'troop')} rise for you in ${pn(at)}, ${own >= 0 ? nm(v, own) + "'s land" : 'free land'}.`, ['merc'], 1));
    if (own !== me && years(v)) lines.push(L(`Send a general there. Holding it is worth ${pts(landPts(at))}.`, ['land', at]));
    const g = v.players[me].gold, lose = years(v) && g >= cost ? Math.floor(g / VP.gold) - Math.floor((g - cost) / VP.gold) : 0;
    lines.push(L(`You pay ${cost} of your ${g} talents${lose ? `: ${pts(lose)} less` : ''}.`, ['cost'], -1)); return lines;
  };
  T.keep = (v, me) => `You keep ${n1(v.players[me].gold, 'talent')}${years(v) ? `: ${pts(Math.floor(v.players[me].gold / VP.gold))}` : ''}.`;

  // ---------- a battle ----------
  const short1 = t => t.replace(/ and your Caesar is caught\. You are out\./, ' you are out.');
  T.battle = function (v, me) {
    const b = v.battle; if (!b || b.att !== me) return null; const lines = [];
    const siege = b.siege && LR.wallsUp(v, b.at) && !LR.siegeCats(v, b), c = siege ? null : tries(lite(v), me, b.at, 100);
    if (b.sea) { if (c != null) lines.push(L(`${cap(odds(c))} if you fight on.`, ['fight'], c - 0.5)); return { lines, c }; }
    const s = lite(v); for (const q of LR.presentPids(s, b.at)) if (q !== me && !b.relief) delete s.army[b.at][q];
    lines.push(siege ? L('You have no catapults, so the wall holds.', ['siege'], -1) : c != null ? L(`${cap(odds(c))} if you fight on.`, ['fight'], c - 0.5) : L('The wall must fall before you can win.', ['siege']));
    let d = null;
    if (!b.relief) { // winning: the engine's own conquest, on a copy with the enemy gone
      const w = lite(s); w.step = 'move'; w.battle = null; w.battles = []; for (let p = 0; p < P.length; p++) if (p !== b.at && foes(w, me, p).length) delete w.army[p][me];
      const base = lite(v); base.step = 'move'; base.battle = null; base.battles = [];
      const after = settle(w, me, b.at); d = diff(settle(base, me), after, me);
      if (after.phase === 'over' && after.winner === me) lines.push(L('Win here and you win the war.', ['caesar'], 1));
      else if (d) { const got = parts(v, d, ['money']); if (got.length) got[0].t = `If you win: ${got[0].t}`; lines.push(...got); const pl = placeLine(v, d); if (pl) lines.push(pl); lines.push(...rivals(v, d, [b.def])); }
    } else if (years(v)) lines.push(L(`If you win: ${sg(VP.win)} points, and the siege is over.`, ['fight'], 1));
    if (!b.relief) lines.push(loseLine(v, me, v, b.at, b.def));
    if (LR.retreatTo(v).length && b.fired) lines.push(L(`Retreat: your ${n1(count(LR.units(v, b.at, me)), 'troop')} go home. The land stays theirs.`, ['retreat']));
    return { lines, c, d, short: `${c != null ? cap(odds(c)) + '. ' : ''}${d && years(v) ? `Win: ${score(v, d.from, d.to)}, ${place(d.p0, d.p1)}.` : d && d.land ? `Win: ${sg(d.land)} talents a turn.` : ''}${!b.relief ? ' ' + short1(loseLine(v, me, v, b.at, b.def).t) : ''}` };
  };

  // what holding p after a won fight there is worth (simultaneous orders: a siege, or a march on)
  T.worth = function (v, me, p, fight) {
    const n = (fight ? VP.win : 0) + landPts(p) + (v.city[p] ? VP.city + (v.fort[p] ? VP.fort : 0) : 0);
    return L(`${fight ? 'Win' : 'Take'} ${pn(p)}: ${sg(pays(v, p))} talents a turn${years(v) ? `, ${sg(n)} points${fight ? ' or more' : ''}` : ''}.`, ['land', p], 1);
  };

  // ---------- the other Caesars ----------
  const near = (v, me, q) => { let n = 0; for (const p of P) { const c = count(LR.units(v, p.id, q)); if (c && (v.own[p.id] === me || p.adj.some(x => v.own[x] === me))) n += c; } return n; };
  T.near = near;
  T.rival = function (v, me, q) { const r = tab(v, me).rows.find(x => x.pid === q); return r ? `${nth(r.place)} · ${years(v) ? pts(r.n) : `land pays ${r.n}`} · ${n1(near(v, me, q), 'troop')} next to you` : ''; };
  T.peace = function (v, me, q, ys) {
    const last = v.opts.roundLimit || 0, until = v.round + ys * 4 - 1, end = last && until >= last, n = near(v, me, q), when = end ? 'the war ends' : `round ${until} ends`;
    return [n ? L(`${nm(v, q)}'s ${n1(n, 'troop')} next to you ${n === 1 ? 'stays' : 'stay'} out until ${when}.`, ['peace', q], 1) : L(`${nm(v, q)} can't attack you until ${when}.`, ['peace', q], 1),
      L(`You can't take ${nm(v, q)}'s land until then.`, ['peaceme', q], -1), L('Your points stay the same today.', null)];
  };
  // o: an offer as the engine keeps it ({ from, to, kind, ... }); the lines for `me` if it is accepted
  T.deal = function (v, me, o) {
    const s = lite(v); s.opts = Object.assign({}, s.opts); delete s.opts.simul; if (s.sim) { s.sieges = s.sim.sieges; s.sim = null; } delete s.oly;
    s.offers = [o]; let b; try { b = LR.apply(s, o.to, { t: 'answer', from: o.from, yes: true }); } catch (e) { return []; } // it can't be done as it stands: say nothing
    const d = diff(s, b, me), q = o.from === me ? o.to : o.from, lines = o.kind ? [] : T.peace(v, me, q, o.years).slice(0, 2); if (!d) return lines;
    lines.push(...parts(v, d, ['gold']));
    if (o.kind === 'terms') lines.push(o.to === me ? L(`Your siege of ${pn(o.at)} ends.`, ['siege'], -1) : L(`The siege of ${pn(o.at)} ends.`, ['guard', o.at], 1));
    if (o.kind === 'trade') for (const k of ['wood', 'stone']) { const x = (b.players[me][k] | 0) - (s.players[me][k] | 0); if (x) lines.push(L(`${sg(x)} ${k}.`, ['goods'], x)); }
    const pl = placeLine(v, d); if (pl) lines.push(pl); else if (!o.kind) lines.push(L('Your points stay the same today.', null));
    lines.push(...rivals(v, d, [q])); return lines.length ? lines : [nothing()];
  };
  // an open offer on the table, if you take it
  T.table = function (v, me, o) {
    if (o.kind === 'sellgen') return T.deal(v, me, { kind: 'buygen', from: me, to: o.from, leader: o.leader, gold: o.gold, round: v.round });
    return T.deal(v, me, o.kind === 'peace' ? { from: o.from, to: me, years: o.years, round: v.round } : Object.assign({}, o, { to: me }));
  };
  T.refuse = (v, me, q) => (near(v, me, q) && !LR.atPeace(v, me, q) ? L(`Say no, and ${nm(v, q)}'s ${n1(near(v, me, q), 'troop')} can still attack you.`, ['peace', q]) : L('Say no, and nothing changes.', null));
  T.betray = function (v, me, q) {
    const s = lite(v), g = s.players[me].gold; s.players[me].gold = 0; s.players[q].gold += g; s.oath[me] = s.round + LR.OATH_ROUNDS - 1;
    const d = diff(v, s, me), pay = Help.tributeLine(v, me).total, lines = [L(`${nm(v, q)} gets all your ${g} talents.`, ['oath', q], -1), L(`Your land pays ${pay} → ${Math.floor(pay / 2)} a turn for 2 years.`, ['tribute'], -1)];
    const pl = placeLine(v, d); if (pl) lines.push(pl); lines.push(...rivals(v, d, [q])); return lines;
  };
  T.promote = function (v, me, at) {
    const s = lite(v); s.leaders.push({ id: s.leaders.length, pid: me, kind: 'general', loc: at, alive: true, u: { i: 0, c: 0, k: 0 } });
    const d = diff(v, s, me), pl = placeLine(v, d); return [L(`1 troop in ${pn(at)} becomes a general, free.`, ['gens'], 1)].concat(pl ? [pl] : [], L('Say no, and the count starts again at 0.', ['vet']));
  };
  // the Olympics: what the entry costs you (ent: { from: [{i,c,k}], gens: [ids] }), and a prize
  T.games = function (v, me, ent) {
    const s = lite(v), fee = LR.olyFee(v, ent), n = ent.from.reduce((x, f) => x + count(f), 0); s.players[me].gold -= fee; for (const id of ent.gens) s.leaders[id].alive = false;
    const d = diff(v, s, me), lines = []; if (!n && !ent.gens.length) return [L('Send nobody, and you lose nothing.', ['games'])];
    lines.push(L(`${list([n && n1(n, 'troop'), ent.gens.length && n1(ent.gens.length, 'general')].filter(Boolean))} will not come back.`, ['games'], -1), L(`You pay ${fee} of your ${v.players[me].gold} talents.`, ['cost'], -1));
    const pl = placeLine(v, d); if (pl) lines.push(pl); return lines;
  };
  T.prize = function (v, me, i) {
    let b; try { b = LR.apply(lite(v), me, { t: 'olyPick', b: i }); } catch (e) { return []; }
    const d = diff(v, b, me), lines = d ? parts(v, d, ['gold']) : [], x = d ? d.troops[1] - d.troops[0] : 0; if (x) lines.push(L(`${sg(x)} troop${S(x)}.`, ['troops'], 1));
    const pl = d && placeLine(v, d); if (pl) lines.push(pl); return lines.length ? lines : [L(v.oly.bundles[i].kind === 'workers' ? 'Workers dig wood and stone for you.' : 'No points now.', ['worker'])];
  };

  // simultaneous orders: a choice in the middle of the battles (w: the engine's question)
  T.sim = function (v, me, w) {
    const mine = p => v.own[p] === me, win = L(`${years(v) ? `Win a fight: +${VP.win} points.` : 'Win a fight, and you catch their leaders.'}`, ['fight'], 1), risk = L('Lose it, and those troops are gone.', ['lose'], -1);
    if (w.kind === 'promote') return T.promote(v, me, w.at);
    if (w.kind === 'captive') return [L(`Recruit: you pay ${w.cost} of your ${v.players[me].gold} talents.`, ['cost'], -1), L('They dig and carry wood and stone for you.', ['worker'], 1)];
    if (w.kind === 'siege') return [T.worth(v, me, w.at, true), L('Dig in: you stay, and the city can\'t get help.', ['siege']), risk];
    if (w.kind === 'swapgo') return mine(w.to) ? [L(`${pn(w.to)} is already yours.`, ['land', w.to])] : [T.worth(v, me, w.to)];
    return [win, risk].concat(w.to != null && !mine(w.to) ? [T.worth(v, me, w.to)] : []);
  };

  // ---------- the round just finished ----------
  T.mark = function (v, me) { const t = tab(v, me); return { me, round: v.round, gold: v.players[me].gold, rows: t.rows.map(r => ({ pid: r.pid, n: r.n, place: r.place, land: r.land, pts: r.pts })) }; };
  T.recap = function (v, me, was, fxs, its) {
    const t = tab(v, me), a = was && was.me === me && was.rows.find(r => r.pid === me), b = t.my; if (!a || !b) return null;
    const lines = [], ev = fxs || [], Y = years(v), by = k => (b.pts[k] || 0) - (a.pts[k] || 0), sum = l => l.reduce((x, y) => x + y.n, 0);
    const head = a.n === b.n && a.place === b.place ? `You stay ${nth(b.place)}: ${Y ? pts(b.n) : `land pays ${b.n}`}.` : `You: ${score(v, a.n, b.n)}, ${place(a.place, b.place)}.`;
    // a cause is named only when the engine's own events add up to the whole change
    const say = (k, l) => { const n = by(k); if (!n) return; if (l && l.length && sum(l) === n) lines.push(...l.map(x => Object.assign(L(`${x.t}: ${sg(x.n)} point${S(x.n)}.`, x.why || CAT[k][1], x.n), { n: x.n }))); else lines.push(Object.assign(L(`${cap(CAT[k][0])}: ${sg(n)} point${S(n)}.`, CAT[k][1], n), { n })); };
    const took = ev.filter(f => f.kind === 'conquer' && f.pid !== f.was && (f.pid === me || f.was === me));
    if (Y) {
      say('prov', took.map(f => (f.pid === me ? { t: `You took ${pn(f.at)}`, n: landPts(f.at), why: ['land', f.at] } : { t: `${nm(v, f.pid)} took your ${pn(f.at)}`, n: -landPts(f.at), why: ['land', f.at] })));
      say('win', ev.filter(f => f.kind === 'won' && f.winner === me).map(f => ({ t: `You won a battle ${f.sea ? 'at sea' : 'in ' + pn(f.at)}`, n: VP.win })));
      say('gen', ev.filter(f => f.kind === 'captured' && v.leaders[f.leader] && v.leaders[f.leader].pid === me).map(f => ({ t: `${nm(v, f.by)} caught your general in ${pn(f.at)}`, n: -VP.gen })).concat(ev.filter(f => (f.kind === 'buy' && f.pid === me && (f.item === 'gen' || f.item === 'hero')) || (f.kind === 'promote' && f.pid === me)).map(f => ({ t: f.kind === 'promote' ? 'Your soldier became a general' : 'You got a new general', n: VP.gen }))));
      say('city', ev.filter(f => f.kind === 'buy' && f.pid === me && f.item === 'city').map(f => ({ t: `You built a city in ${pn(f.at)}`, n: VP.city })));
      say('fort', ev.filter(f => f.kind === 'buy' && f.pid === me && f.item === 'fort').map(f => ({ t: `You walled ${pn(f.at)}`, n: VP.fort })));
      say('galley', ev.filter(f => f.kind === 'buy' && f.pid === me && f.item === 'galley').map(() => ({ t: 'You built a galley', n: VP.galley })));
      say('caesar', ev.filter(f => f.kind === 'eliminated' && f.by === me).map(f => ({ t: `You caught ${nm(v, f.pid)}`, n: VP.caesar })));
      for (const k of ['road', 'pris', 'home', 'gold', 'oath']) say(k);
    } else for (const f of took) lines.push(Object.assign(L(f.pid === me ? `You took ${pn(f.at)}: +${P[f.at].value} talents a turn.` : `${nm(v, f.pid)} took your ${pn(f.at)}.`, ['land', f.at], f.pid === me ? 1 : -1), { n: P[f.at].value }));
    for (const f of ev) { // news about you that carries no points of its own
      if (f.kind === 'won' && f.loser === me) lines.push(Object.assign(L(`${nm(v, f.winner)} beat you ${f.sea ? 'at sea' : 'in ' + pn(f.at)}.`, ['fell'], -1), { n: 3 }));
      if (f.kind === 'treaty' && f.yes && (f.from === me || f.to === me)) lines.push(Object.assign(L(`You made peace with ${nm(v, f.from === me ? f.to : f.from)}.`, ['peace', f.from === me ? f.to : f.from], 1), { n: 1 }));
      if (f.kind === 'treachery' && f.victim === me) lines.push(Object.assign(L(`${nm(v, f.pid)} broke the peace and paid you ${f.gold} talents.`, ['oath', f.pid]), { n: 9 }));
      if (f.kind === 'inflation') lines.push(Object.assign(L(`Every price is now ×${f.level}.`, ['infl'], -1), { n: 1 }));
    }
    for (const r of t.rows) { const o = was.rows.find(x => x.pid === r.pid); if (!Y || !o || r.pid === me || !(o.place > a.place && r.place < b.place)) continue; // someone passed you: what they gained most from
      const k = Object.keys(CAT).sort((x, y) => (r.pts[y] - o.pts[y]) - (r.pts[x] - o.pts[x]))[0], g = r.pts[k] - o.pts[k];
      lines.push(Object.assign(L(`${nm(v, r.pid)} passed you${g > 0 ? `: ${sg(g)} for ${CAT[k][0].replace('your ', '')}` : ''}.`, ['rival', r.pid], -1), { n: 5 })); }
    const next = [];
    for (const it of (its || []).filter((x, i, l) => x.kind === 'move' && x.foe === me && l.findIndex(y => y.kind === 'move' && y.foe === me && y.to === x.to) === i).slice(0, 2)) { const m = count(LR.units(v, it.to, me)); next.push(L(m ? `${nm(v, it.pid)} may attack ${pn(it.to)}: ${count(it.u)} against your ${m}.` : `${nm(v, it.pid)} may take ${pn(it.to)}. Nobody guards it.`, ['guard', it.to], -1)); }
    const rn = Help.roundsNow(v); if (rn && rn.left <= 4) next.push(L(rn.last ? 'This is the last round.' : `Counting this one, ${rn.left} rounds are left.`, null)); // the round being played counts (Dec 25, 2026)
    for (const x of v.treaties) if (x.until === v.round && (x.a === me || x.b === me)) next.push(L(`Your peace with ${nm(v, x.a === me ? x.b : x.a)} ends after this round.`, ['peace', x.a === me ? x.b : x.a]));
    return { head, lines: lines.sort((x, y) => Math.abs(y.n) - Math.abs(x.n)), next, up: b.n - a.n || a.place - b.place };
  };

  // ---------- why, why, why ----------
  // Each topic is one small answer, and `next` is [topic, arg, the question a person would ask after hearing it]. The
  // question is written on the link, so an answer can only be followed by something it makes you ask. If no question comes
  // naturally, go straight to how you win. `ask` is the first question, for whoever taps Why?.
  const SO = 'So how do I win?', DOING = 'So how am I doing?', BUYS = 'What can I buy with that?', FORCE = 'What are more troops good for?';
  const ends = (v, q) => (years(v) ? ['win', null, q || DOING] : ['win', null, q && q !== DOING ? q : SO]);
  const WHY = {
    win: (v, me) => {
      if (!years(v)) { const n = tab(v, me).of - 1; return { ask: 'How do I win?', t: `The last Caesar left wins. You have ${n1(n, 'rival')} to catch.` }; }
      const t = tab(v, me), o = t.top; return { ask: 'How do I win?', t: `The most points after round ${v.opts.roundLimit} wins. You have ${t.my ? t.my.n : 0}.${o ? ` ${nm(v, o.pid)} has ${o.n}.` : ''}` };
    },
    caesar: v => ({ ask: 'Why catch a Caesar?', t: years(v) ? `Each Caesar you catch is ${VP.caesar} points. Catch them all and you win at once.` : 'Catch a Caesar and all he owns is yours.', next: ends(v) }),
    mycaesar: v => ({ ask: 'Why does he matter so much?', t: 'Your Caesar is you. If he is caught, your war is over.', next: ['win', null, 'And if I keep him safe?'] }),
    place: (v, me) => {
      const a = tab(v, me).my; if (!years(v)) return { ask: 'How am I doing?', t: `Your place is how much your land pays. Yours pays ${a ? a.n : 0} a turn.`, next: ['spend', null, 'What is that good for?'] };
      const k = Object.keys(CAT).filter(x => a.pts[x] > 0).sort((x, y) => a.pts[y] - a.pts[x]).slice(0, 2); return { ask: 'Where do my points come from?', t: `Your ${a.n} points: ${list(k.map(x => `${a.pts[x]} for ${CAT[x][0]}`))}${k.length > 1 ? ', and more' : ''}.`, next: ['win', null, 'Is that enough to win?'] };
    },
    rival: (v, me, q) => {
      const a = tab(v, me).rows.find(r => r.pid === +q), ask = `How is ${nm(v, q)} doing?`; if (!a) return { ask, t: `${nm(v, q)} is out of the war.`, next: ['win', null, SO] };
      if (!years(v)) return { ask, t: `${nm(v, q)}'s land pays ${a.n} a turn. That buys more troops.`, next: ['caesar', null, 'How do I stop him?'] };
      const k = Object.keys(CAT).filter(x => a.pts[x] > 0).sort((x, y) => a.pts[y] - a.pts[x]).slice(0, 2); return { ask, t: `${nm(v, q)} has ${a.n} points: ${list(k.map(x => `${a.pts[x]} for ${CAT[x][0].replace('your ', '')}`))}${k.length > 1 ? ', and more' : ''}.`, next: ['win', null, 'Does he beat me?'] };
    },
    land: (v, me, p) => ({ ask: `What is ${pn(p)} worth?`, t: `It pays ${pays(v, p)} talents each turn.${years(v) ? ` The land is worth ${pts(landPts(p))}.` : ''}`, next: ['spend', null, BUYS] }),
    tribute: (v, me) => { const x = Help.tributeLine(v, me); return { ask: 'What does my land pay?', t: !LR.ownsHome(v, me) ? 'Your home is lost, so your land pays you nothing.' : LR.oathbreaker(v, me) ? `You broke a promise, so your land pays half: ${x.paid} a turn.` : `All your land pays you every turn. That is ${x.paid} talents now.`, next: ['spend', null, LR.ownsHome(v, me) ? BUYS : 'What do I need talents for?'] }; },
    money: v => ({ ask: 'What are talents for?', t: 'Talents are your money. They buy troops, cities and walls.', next: ['spend', null, 'Which should I buy?'] }),
    spend: v => (years(v) ? { ask: 'What should I buy?', t: `A city is ${VP.city} points, and a wall around it ${VP.fort} more. Troops win you land.`, next: ends(v) } : { ask: 'What should I buy?', t: 'More troops. They can beat bigger armies.', next: ['caesar', null, 'And then?'] }),
    cost: (v, me) => (years(v) ? { ask: 'Do I need the talents?', t: `At the end, every ${VP.gold} talents you still have is 1 point.`, next: ends(v) } : { ask: 'Do I need the talents?', t: 'Talents you spend now can\'t buy something else later.', next: ['spend', null, 'What else would I buy?'] }),
    fight: (v, me) => ({ ask: 'How does a battle work?', t: `${v.opts.bigBattles ? 'Every troop rolls a die.' : 'Both sides roll dice.'} 4 or more hits a foot soldier. Riders and catapults are harder.`, next: ['edge', null, 'How can I roll better?'] }),
    edge: v => ({ ask: 'How can I roll better?', t: `Bring catapults${LR.deepOn(v) ? ', or fight troops with no leader' : ''}. Troops behind walls roll better too.`, next: ['battle', null, 'What do I get if I win?'] }),
    battle: v => ({ ask: 'What do I get if I win?', t: years(v) ? `Each battle you win is ${VP.win} points.` : 'You catch the other side\'s leaders.', next: ends(v) }),
    fell: (v, me) => ({ ask: 'What did it cost me?', t: `The troops who fell are gone.${years(v) ? ` Winning a battle is ${VP.win} points, and those went to the other side.` : ''}`, next: ends(v) }),
    retreat: v => ({ ask: 'Why would I go home?', t: 'Your troops and generals live to fight later.', next: ['battle', null, 'Why fight again?'] }),
    siege: v => ({ ask: 'Why is a city hard to take?', t: LR.deepOn(v) ? 'It has a wall. Only catapults break it. Or stay, and the city gets hungry.' : 'It shoots first. You must beat its troops to take it.', next: ['city', null, 'Is it worth it?'] }),
    troops: () => ({ ask: 'What are troops for?', t: 'Troops take land and guard it. More troops win more fights.', next: ['battle', null, 'What do I get for winning?'] }),
    lead: () => ({ ask: 'What does a leader do?', t: `Troops only march with a leader. One leader takes up to ${LR.LEGION}.`, next: ['troops', null, 'What are troops for?'] }),
    alone: () => ({ ask: 'Then why send him?', t: 'Troops only march with a leader. He can fetch some, or lead the ones already there.', next: ['troops', null, 'What are troops for?'] }),
    fixlead: v => ({ ask: 'How do I get them a leader?', t: `March a general there, or hire one. He leads up to ${LR.LEGION} troops.`, next: ends(v) }),
    unled: () => ({ ask: 'What if they have no leader?', t: 'They can\'t march, and the enemy hits them more easily.', next: ['fixlead', null, 'How do I fix that?'] }),
    gens: v => ({ ask: 'What are generals for?', t: `They lead your troops.${years(v) ? ` Each one is ${VP.gen} points while he is free.` : ' If his army falls, he is caught.'}`, next: ['troops', null, 'Where do they lead them?'] }),
    lose: v => ({ ask: 'What if I lose?', t: years(v) ? `The other side gets ${VP.win} points. A general who is caught stops counting for you.` : 'Your leaders there are caught, and you have fewer troops left.', next: ends(v) }),
    hero: v => ({ ask: 'What can a hero do?', t: `A hero is the best general. Alone, he fights like ${LR.HERO_BODY} foot soldiers.`, next: ['gens', null, 'What do generals do?'] }),
    pris: v => ({ ask: 'What good is a prisoner?', t: years(v) ? `Each general you hold is ${VP.pris} point, and he can't fight you.` : 'He can\'t fight you.', next: ends(v) }),
    i: (v, me) => ({ ask: 'Why foot soldiers?', t: `They are cheap: ${price(v, me, 'i')} talents each.`, next: ['troops', null, FORCE] }),
    c: () => ({ ask: 'Why riders?', t: 'They are harder to hit. Riders alone march 2 provinces, not 1.', next: ['troops', null, FORCE] }),
    k: v => ({ ask: 'Why catapults?', t: `Each one makes your army's rolls 1 better.${LR.deepOn(v) ? ' Only catapults break walls.' : ''}`, next: ['battle', null, 'What do I get if I win?'] }),
    merc: () => ({ ask: 'Why hire troops?', t: 'They come at once. They need one of your generals to march.', next: ['troops', null, FORCE] }),
    city: v => ({ ask: 'Why a city?', t: `${years(v) ? `It is ${VP.city} points, and` : 'It'} pays you ${LR.CITY_TRIB} talents every turn.`, next: ends(v) }),
    wall: v => ({ ask: 'Why a wall?', t: `${years(v) ? `A walled city is ${VP.fort} points more. ` : ''}${LR.deepOn(v) ? 'Only catapults can break a wall.' : 'Troops behind it roll better.'}`, next: ['home', null, 'Which city matters most?'] }),
    home: v => ({ ask: 'Why guard my home?', t: `Your home is ${years(v) ? `${VP.home} points` : 'where your land pays its talents'}. If it falls, your land stops paying you.`, next: ends(v) }),
    guard: (v, me, p) => { p = +p; const n = count(LR.units(v, p, me)), th = Help.threat(v, me, p), h = p === v.players[me].home; return { ask: `Is ${pn(p)} safe?`, t: th ? `${nm(v, th.pid)} has ${n1(th.n, 'troop')} next to it. You have ${n} there.` : `Nobody is next to it. You have ${n1(n, 'troop')} there.`, next: h ? ['home', null, 'What if I lose it?'] : v.own[p] === me ? ['land', p, 'What would I lose?'] : ['troops', null, 'Why send troops there?'] }; },
    road: v => ({ ask: 'Why a road?', t: `${years(v) ? `It is ${pts(VP.road)}. ` : ''}Your legions march any distance along your roads.`, next: ['troops', null, 'Why march far?'] }),
    galley: v => ({ ask: 'Why a galley?', t: `${years(v) ? `It is ${VP.galley} points. ` : ''}It carries a legion across the sea.`, next: ['troops', null, 'What do they do there?'] }),
    worker: () => ({ ask: 'What does a worker do?', t: 'He digs wood or stone and carries it to your city.', next: ['goods', null, 'What are those for?'] }),
    mine: () => ({ ask: 'What is a mine for?', t: 'Your workers dig wood or stone out of it.', next: ['goods', null, 'What are those for?'] }),
    goods: () => ({ ask: 'What are wood and stone for?', t: 'With them, cities, walls, galleys and catapults cost less.', next: ['spend', null, 'Which should I buy?'] }),
    peace: (v, me, q) => { const n = near(v, me, +q), w = nm(v, q); return { ask: 'Do I need peace?', t: LR.atPeace(v, me, +q) ? `You have it: ${w} promised not to attack you. You promised too.` : n ? `${w} has ${n1(n, 'troop')} next to you. They could attack any turn.` : `Not yet: ${w} has no troops next to you.`, next: ['promise', null, 'Can I trust a promise?'] }; },
    promise: () => ({ ask: 'Will he keep his promise?', t: 'Mostly. Whoever breaks it pays all his talents to the other.', next: ['safe', null, 'What does peace get me?'] }),
    safe: v => ({ ask: 'What does peace get me?', t: 'With one side quiet, your troops can go and take land on the other.', next: ends(v) }),
    peaceme: (v, me, q) => ({ ask: 'Why can\'t I?', t: `Peace holds you too. Attack ${nm(v, q)} and you break your promise.`, next: ['oath', q, 'What if I break it?'] }),
    oath: (v, me, q) => ({ ask: 'What if a promise is broken?', t: 'Whoever breaks the peace gives the other all his talents.', next: ['oath2', null, 'Is that all?'] }),
    oath2: v => ({ ask: 'What else does it cost?', t: `For ${LR.OATH_ROUNDS / 4} years his land pays half, and enemies roll better.${years(v) ? ` It is also ${-VP.oath} points less.` : ''}`, next: ends(v) }),
    vet: v => ({ ask: 'How do I get a free general?', t: `Win ${LR.VET_WINS} battles and one of your soldiers may become one.`, next: ['gens', null, 'What do generals do?'] }),
    infl: v => ({ ask: 'Why did prices go up?', t: `When one Caesar's land pays ${LR.INFL_AT[0]} a turn, every price doubles.`, next: ['spend', null, 'What should I still buy?'] }),
    games: () => ({ ask: 'What are the Games?', t: 'A contest. The best win prizes, but nobody you send comes back.', next: ['prizes', null, 'What are the prizes?'] }),
    prizes: v => ({ ask: 'What can I win?', t: 'A prize can be a general, a city, troops or talents.', next: ends(v) }),
    turn: (v, me) => ({ ask: 'What happens if I stop?', t: `Battles start. Then your land pays you ${Help.tributeLine(v, me).paid}.`, next: ['spend', null, BUYS] })
  };
  T.needsArg = { rival: 'pid', peace: 'pid', peaceme: 'pid', oath: 'pid', land: 'prov', guard: 'prov' };
  T.topics = Object.keys(WHY);
  // the questions and answers behind one Why?: [{ q, t }], the last is always how you win
  T.steps = function (v, me, topic, arg) {
    const out = [], seen = {}; let q = [topic, arg, null];
    while (q && WHY[q[0]] && !seen[q[0]] && out.length < 8) { seen[q[0]] = 1; const w = WHY[q[0]](v, me, q[1]); out.push({ q: q[2] || w.ask, t: w.t }); q = w.next; }
    return out;
  };
  T.chain = (v, me, topic, arg) => T.steps(v, me, topic, arg).map(x => x.t);
  // where the 💡 line's Why? starts
  T.adviceWhy = function (v, me, a) {
    const p = a.prov, t = a.target, home = v.players[me].home;
    return ({ attack: ['fight'], take: ['land', t], threat: ['guard', p], caesar: ['mycaesar'], home: ['home'], unled: ['unled'], leaderless: ['unled'], muster: ['lead'], troops: ['guard', home], buy: ['troops'], fort: ['wall'], stonewall: ['wall'], woodwall: ['wall'], road: ['road'], city: ['city'], points: ['win'], inflation: ['infl'], end: v.step === 'buy' ? ['cost'] : ['turn'], battle: ['fight'], promote: ['vet'], vet: ['vet'], ransom: ['gens'], offer: ['promise'], offers: ['promise'], sealed: ['siege'], relieve: ['siege'], terms: ['siege'], worker: ['worker'], mine: ['mine'], haul: ['goods'], pile: ['goods'], idle: ['worker'], nominers: ['mine'], survey: ['goods'], discount: ['goods'], loot: ['goods'], captives: ['worker'], desert: ['troops'] })[a.k] || (/^oly/.test(a.k) ? ['games'] : ['place']);
  };
  if (node) module.exports = T; else root.LRTell = T;
})(typeof window !== 'undefined' ? window : globalThis);
