/* Spirit of '76: the game explains itself. Pure functions over one side's view (SVHelp.view), shared by the UI and the
 * tests. Nothing here changes the state it is given, and nothing reads what that side can't see: the dice seed (the rolls
 * to come) and the bots' secret personalities are taken out by view() (the same no-peek rule as the bots). The field,
 * every unit, its strength and every objective are open to both sides.
 * - view: the state as one side sees it;
 * - advice: the 💡 "what to do next" line, most useful first, with its numbers;
 * - intents: what a bot side will likely do on its next turn (the engine's own bot, run on what you can see);
 * - unitStatus, scoreLine, orderLine: a status line for each thing you own;
 * - checklist (move, fire, charge, exit): why an action is blocked, a tick or a cross with the numbers; it agrees with
 *   SV.check (tests/explain.js);
 * - actionOptions: what a selected unit can do, side by side, with the dice and what each risks;
 * - flows, away: the words for every gain and loss of points and strength, and the "while you were away" summary;
 * - TOUR: the steps of the guided first battle. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const SV = node ? require('./engine.js') : root.SV;
  const SCN = SV.SCENARIOS, SIDES = SV.SIDES, TYPES = SV.TYPES, W = SV.W;
  const clone = o => JSON.parse(JSON.stringify(o));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const other = s => 1 - s;
  const sc = v => SCN[v.bi];
  // the unit's name in a sentence: "Continental line", "militia", "British cannon"
  const nm = u => SV.unitName(u).replace(/^(Militia|Riflemen)$/, m => m.toLowerCase()).replace(/ guns$/, ' cannon');
  // "your Continental line" / "the Hessian line"
  const who = (u, me) => (u.side === me ? 'your ' : 'the ') + nm(u);
  const Who = (u, me) => { const s = who(u, me); return s[0].toUpperCase() + s.slice(1); };
  // a verb that agrees with the unit's name: "the Hessian line fires", "the Jägers fire"
  const vb = (u, one, many) => /s$|men$/.test(nm(u)) ? many : one;
  const pct = x => Math.round(x * 100) + '%';
  // the hits n dice give on average: "1 hit", "0.7 hits", "1.3 hits"
  const hitsWord = n => { const h = Math.round(n / 3 * 10) / 10; return h === 1 ? '1 hit' : `${h % 1 ? h.toFixed(1) : h} hits`; };
  // the chance of at least k hits from n dice (a hit is a 5 or 6)
  function atLeast(n, k) {
    if (k <= 0) return 1; if (k > n) return 0; let p = 0;
    for (let j = k; j <= n; j++) { let c = 1; for (let i = 0; i < j; i++) c = c * (n - i) / (i + 1); p += c * Math.pow(1 / 3, j) * Math.pow(2 / 3, n - j); }
    return p;
  }
  // the objective on hex i: { o, k } or null
  function objAt(v, i) { let r = null; sc(v).obj.forEach((o, k) => { if (!r && o.hex && SV.idx(o.hex[0], o.hex[1]) === i) r = { o, k }; }); return r; }
  // "Breed's Hill ★2", "the woods", "open ground"
  function placeName(v, i) {
    const ob = objAt(v, i); if (ob) return `${ob.o.label} ★${ob.o.vp}`;
    const t = SV.ter(v, i); return t === SV.TER['.'] ? 'open ground' : t.name === 'Hill' ? 'the hill' : 'the ' + t.name.toLowerCase();
  }
  const edgeName = e => e === 0 ? 'top' : 'bottom';

  // ---------- what one side may see ----------
  // Everything on the field is public. Hidden: the dice seed (the rolls to come) and the bots' secret personalities
  // (revealed when the battle ends).
  function view(st, side) {
    const v = clone(st);
    v.seed = 0; v.botSeed = 0;
    if (v.phase !== 'over') for (const p of v.players) if (p.id !== side || p.bot) p.persona = null;
    v.viewer = side;
    return v;
  }

  // ---------- the other side's next turn: the engine's own bot, on what you can see ----------
  // A copy of the view as it would be at the start of side q's turn: fresh orders, every unit ready.
  function asTurnOf(v, q) {
    const s = clone(v);
    if (s.turn !== q) { if (q === s.first) s.round++; s.turn = q; }
    s.orders = s.orderBase[q];
    if (s.round === 1 && sc(s).surprise && q === 1) s.orders = 1;
    if (s.round === 1 && q === s.first && (s.bonus[q] || []).includes('initiative')) s.orders++;
    for (const u of s.units) { u.ordered = false; u.moved = 0; u.fired = false; u.charged = false; u.broke = false; }
    return s;
  }
  // [{ side, u, from, steps: [{ kind: 'move'|'fire'|'charge'|'exit', to?, at?, t?, dice? }] }] for bot side q's next turn.
  // It plays the Steady general on a copy of the view (the dice seed there is 0, so the rolls it imagines are made up,
  // never the real ones): its secret personality may choose otherwise.
  function intentsOf(v, q) {
    const P = v.players[q]; if (!P || !P.bot || v.phase !== 'play' || v.turn === q) return [];
    let s = asTurnOf(v, q); const by = new Map(), out = [];
    for (let k = 0; k < 14 && s.phase === 'play' && s.turn === q; k++) {
      let a; try { a = SV.botAction(s, q); } catch (e) { break; }
      if (!a || a.t === 'end' || SV.check(s, q, a)) break;
      const u = s.units[a.u]; let rec = by.get(u.id);
      if (!rec) { rec = { side: q, u: u.id, from: u.at, steps: [] }; by.set(u.id, rec); out.push(rec); }
      if (a.t === 'move') rec.steps.push({ kind: 'move', to: a.to, n: SV.moveTargets(s, u).get(a.to).length });
      else if (a.t === 'exit') rec.steps.push({ kind: 'exit', at: u.at });
      else { const t = SV.unitAt(s, a.at); rec.steps.push({ kind: a.t, at: a.at, t: t.id, dice: a.t === 'fire' ? SV.fireDice(s, u, a.at) : SV.meleeDice(s, u, a.at), str: t.str }); }
      try { s = SV.apply(s, q, a); } catch (e) { break; }
    }
    return out;
  }
  function intents(v, me) { return intentsOf(v, other(me)); }
  function intentText(v, it, me) {
    const u = v.units[it.u], parts = [];
    for (const s of it.steps) {
      if (s.kind === 'move') { const ob = objAt(v, s.to); parts.push(ob ? `march to ${ob.o.label} ★${ob.o.vp}` : `march ${plural(s.n, 'hex', 'hexes')} to ${placeName(v, s.to)}`); }
      else if (s.kind === 'exit') parts.push('march off the field');
      else { const t = v.units[s.t]; parts.push(`${s.kind === 'fire' ? 'fire at' : 'charge'} ${who(t, me)} (${plural(s.dice, 'die', 'dice')})`); }
    }
    return `Next ${SIDES[it.side]} turn: the ${nm(u)} will likely ${parts.length ? parts.join(', then ') : 'hold'}.`;
  }

  // ---------- status lines ----------
  // what the enemy could throw at hex i on its next turn, from where its units stand now (no moves counted)
  function dangerAt(v, me, i) {
    const s = asTurnOf(v, other(me)), out = [];
    for (const e of s.units) {
      if (!e.alive || e.side === me) continue;
      if (SV.fireTargets(s, e).includes(i)) out.push({ u: e.id, kind: 'fire', dice: SV.fireDice(s, e, i) });
      else if (SV.dist(e.at, i) === 1 && e.type !== 'cannon') out.push({ u: e.id, kind: 'charge', dice: SV.meleeDice(s, e, i) });
    }
    return out;
  }
  function unitStatus(v, me, id) {
    const u = v.units[id]; if (!u || !u.alive) return null;
    const t = SV.ter(v, u.at), bits = [`strength ${u.str} of ${u.max}`, `at ${placeName(v, u.at)}${t.cover ? ' (cover)' : ''}`];
    if (u.o) { const n = SV.neigh(u.at).filter(n => { const f = SV.unitAt(v, n); return f && f.side === u.side; }).length; bits.push(`officer: its order also orders ${plural(n, 'unit')} beside it`); }
    let level = 'ok';
    if (u.side === me) {
      const d = dangerAt(v, me, u.at), dice = d.reduce((a, x) => a + x.dice, 0);
      if (!d.length) bits.push('no enemy can shoot or charge it from where they stand');
      else { level = dice / 3 >= u.str ? 'danger' : dice / 3 >= u.str / 2 ? 'warn' : 'ok'; bits.push(`${level === 'ok' ? '' : '⚠ '}${plural(d.length, 'enemy unit')} can hit it next turn (${plural(dice, 'die', 'dice')}, about ${hitsWord(dice)})`); }
    }
    return { level, text: bits.join(' · ') };
  }
  // where a side's points come from, and how the battle ends
  function scoreLine(v, side) {
    const S = sc(v), s = v.score || SV.score(v), need = S.win[side], parts = [];
    if (v.vp[side]) parts.push(`${v.vp[side]} for broken units and captured officers`);
    if (v.reachVp && v.reachVp[side]) parts.push(`${v.reachVp[side]} for places reached`);
    if (v.exits[side]) parts.push(`${v.exits[side]} for units marched off`);
    S.obj.forEach((o, k) => { if (o.type === 'hold' && v.ctrl[k] === side && (o.side === 'any' || o.side === side)) parts.push(`${o.vp} for holding ${o.label}`); });
    const left = Math.max(0, v.rounds - v.round), night = S.time === 'vp' ? 'more points wins' : `the ${SIDES[S.time]} win`;
    return { n: s[side], need, text: `${SIDES[side]}: ${s[side]} of ${need} points${parts.length ? ` (${parts.join(', ')})` : ''}. Night falls after round ${v.rounds} (${left ? plural(left, 'more round') : 'this is the last'}): then ${night}.` };
  }
  function orderLine(v, me) {
    const n = v.turn === me ? v.orders : v.orderBase[me], base = v.orderBase[me];
    return { n, text: `${n} of ${base} orders ${v.turn === me ? 'left' : 'a turn'}. Ordering a unit uses one; an officer's order also orders the units beside him, free. An ordered unit can still act without another order.` };
  }

  // ---------- checklists: why an action is blocked ----------
  function done(items) { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; }
  function maker() { const items = []; const add = (key, ok, yes, no) => { items.push({ key, ok: !!ok, text: ok ? '✓ ' + yes : '✗ ' + (no == null ? yes : no) }); return !!ok; }; return { items, add }; }
  // a = { t: 'move'|'fire'|'charge'|'exit', u, to?, at? }: one tick or cross per thing the rules ask, in their order
  function checklist(v, side, a) {
    const { items, add } = maker();
    if (!add('play', v.phase === 'play', 'the battle goes on', 'the battle is over')) return done(items);
    if (!add('turn', v.turn === side, 'your turn', `the ${SIDES[v.turn]}' turn: wait for yours`)) return done(items);
    const u = v.units[a.u];
    if (!add('unit', !!u && u.alive && u.side === side, u && u.alive && u.side === side ? 'your ' + nm(u) : '', 'one of your units')) return done(items);
    if (!add('order', u.ordered || v.orders > 0, u.ordered ? 'already ordered: no order needed' : `${v.orders} of ${v.orderBase[side]} orders left`, `0 of ${v.orderBase[side]} orders left: tap End turn`)) return done(items);
    const T = TYPES[u.type];
    if (a.t === 'move') {
      if (!add('fought', !u.fired && !u.charged, 'it hasn\'t fought yet', 'it has fought this turn: a unit moves first, then fires or charges')) return done(items);
      const left = T.move - u.moved;
      if (!add('steps', left > 0, `${left} of ${T.move} ${T.move === 1 ? 'move' : 'moves'} left`, `it has used its ${plural(T.move, 'move')} this turn`)) return done(items);
      const to = a.to, ok = to >= 0 && to < v.map.length, here = ok ? SV.unitAt(v, to) : null;
      if (!ok) { add('dest', false, '', 'a hex on the field'); return done(items); }
      if (to === u.at) { add('dest', false, '', 'a hex it isn\'t standing on'); return done(items); }
      if (SV.ter(v, to).no) { add('dest', false, '', 'the river can\'t be crossed: use a ford or a bridge'); return done(items); }
      if (here) { add('dest', false, '', `an empty hex (${who(here, side)} stands there)`); return done(items); }
      add('dest', true, `the hex is free (${placeName(v, to)})`);
      const d = SV.dist(u.at, to), reach = SV.moveTargets(v, u).has(to);
      if (reach) add('reach', true, `${plural(SV.moveTargets(v, u).get(to).length, 'hex', 'hexes')} away, in reach`);
      else if (d > left) add('reach', false, '', `it is ${plural(d, 'hex', 'hexes')} away (it can move ${left})`);
      else add('reach', false, '', 'a clear way: woods, towns, fords, marsh and stepping next to the enemy end a move');
      return done(items);
    }
    if (a.t === 'fire') {
      if (!add('gun', T.range > 0, `${T.name.toLowerCase()} can fire (range ${T.range})`, 'dragoons never fire: charge instead')) return done(items);
      if (!add('fought', !u.fired && !u.charged, 'it hasn\'t fired or charged yet', 'it has already fired or charged this turn')) return done(items);
      if (!add('still', !(T.still && u.moved), T.still ? 'it hasn\'t moved, so the guns can fire' : 'it can fire after moving', 'cannon can\'t fire after moving')) return done(items);
      const e = a.at >= 0 ? SV.unitAt(v, a.at) : null;
      if (!add('foe', !!e && e.side !== side, e && e.side !== side ? 'a target: ' + who(e, side) : '', 'an enemy unit to aim at')) return done(items);
      const d = SV.dist(u.at, a.at);
      if (!add('range', d >= 1 && d <= T.range, `${plural(d, 'hex', 'hexes')} away (range ${T.range})`, `it is ${plural(d, 'hex', 'hexes')} away (range ${T.range})`)) return done(items);
      add('los', SV.lineOfFire(v, u, a.at), 'a clear line of fire', 'a clear line: woods, towns, hills or other units are in the way');
      return done(items);
    }
    if (a.t === 'charge') {
      if (!add('gun', u.type !== 'cannon', `${T.name.toLowerCase()} can charge (${plural(T.melee, 'die', 'dice')})`, 'cannon can\'t charge')) return done(items);
      if (!add('charged', !u.charged, 'it hasn\'t charged yet', 'it has already charged this turn')) return done(items);
      if (!add('fired', !(u.fired && !u.broke), 'it hasn\'t fired this turn', 'it fired this turn: fire or charge, not both')) return done(items);
      const e = a.at >= 0 ? SV.unitAt(v, a.at) : null;
      if (!add('foe', !!e && e.side !== side, e && e.side !== side ? 'a target: ' + who(e, side) : '', 'an enemy unit to charge')) return done(items);
      const d = SV.dist(u.at, a.at);
      add('next', d === 1, 'it is next to you', `it is ${plural(d, 'hex', 'hexes')} away: charge a unit next to yours`);
      return done(items);
    }
    if (a.t === 'exit') {
      const S = sc(v), any = S.obj.find(o => o.type === 'exit' && o.side === side), o = SV.exitObj(v, side);
      if (!any) { add('exit', false, '', `a way off the field: in this battle the ${SIDES[side]} don't march off`); return done(items); }
      if (!o) { const r = S.obj.find(x => x.type === 'reach' && x.key === any.need); add('exit', false, '', `first reach ${r ? r.label : 'the objective'}: then units can march off`); return done(items); }
      add('exit', true, `${o.label}: +${o.vp} for each unit`);
      const row = Math.floor(u.at / W);
      if (!add('edge', row === o.edge, `on the ${edgeName(o.edge)} edge`, `it must stand on the ${edgeName(o.edge)} edge row (it is ${plural(Math.abs(row - o.edge), 'row')} away)`)) return done(items);
      add('fresh', !u.moved && !u.fired && !u.charged, 'it hasn\'t moved or fought this turn', 'it has moved or fought this turn: march off at the start of its order');
      return done(items);
    }
    add('kind', false, '', 'an action: move, fire, charge or march off');
    return done(items);
  }

  // ---------- choices side by side ----------
  // what selected unit id can do now: [{ kind, act, text, score }] fire and charge targets, objectives in reach, marching off
  // which one: "at King Street", "in the woods", "2 hexes off" (several targets can share a name)
  function where(v, u, at) { const ob = objAt(v, at); if (ob) return 'at ' + ob.o.label; const t = SV.ter(v, at); if (t !== SV.TER['.']) return (t.name === 'Hill' || t.name === 'Bridge' || t.name === 'Ford' || t.name === 'Stone wall' ? 'on the ' : 'in the ') + t.name.toLowerCase(); return plural(SV.dist(u.at, at), 'hex', 'hexes') + ' off'; }
  function actionOptions(v, me, id) {
    const u = v.units[id]; if (!u || !u.alive || u.side !== me || v.turn !== me || v.phase !== 'play' || !(u.ordered || v.orders > 0)) return [];
    const out = [];
    for (const at of SV.fireTargets(v, u)) {
      const t = SV.unitAt(v, at), n = SV.fireDice(v, u, at), pb = atLeast(n, t.str);
      out.push({ kind: 'fire', act: { t: 'fire', u: id, at }, text: `◎ Fire at ${nm(t)} ${where(v, u, at)}: ${plural(n, 'die', 'dice')}, ~${hitsWord(n)} on ${t.str}${pb >= 0.05 ? `, ${pct(pb)} to break` : ''}`, score: 50 + n / 3 / t.str * 30 + pb * 20 });
    }
    for (const at of SV.chargeTargets(v, u)) {
      const t = SV.unitAt(v, at), n = SV.meleeDice(v, u, at), pb = atLeast(n, t.str), back = Math.max(0, Math.min(TYPES[t.type].melee, t.str) + (t.o ? 1 : 0) + (SV.ter(v, t.at).hold ? 1 : 0) - (u.type === 'dragoon' && t.type === 'light' ? 1 : 0));
      out.push({ kind: 'charge', act: { t: 'charge', u: id, at }, text: `⚔ Charge ${nm(t)} ${where(v, u, at)}: ${plural(n, 'die', 'dice')} on ${t.str}, ${pct(pb)} to break; ${back ? `it strikes back with ${back}` : 'no strike back'}`, score: 48 + n / 3 / t.str * 30 + pb * 25 - back * 3 });
    }
    if (SV.canExit(v, u)) { const o = SV.exitObj(v, me); out.push({ kind: 'exit', act: { t: 'exit', u: id }, text: `⇲ March off: ${o.label}, +${o.vp}`, score: 70 }); }
    for (const [to, path] of SV.moveTargets(v, u)) {
      const ob = objAt(v, to); if (!ob) continue; const o = ob.o;
      const gain = o.type === 'reach' ? o.side === me && !v.keys[o.key] : o.type === 'hold' && v.ctrl[ob.k] !== me;
      if (gain) out.push({ kind: 'take', act: { t: 'move', u: id, to }, text: `★ March to ${o.label}: ${o.type === 'reach' ? `+${o.vp}` : `hold it for ${o.vp}`} (${plural(path.length, 'hex', 'hexes')})`, score: 60 + o.vp * 4 });
    }
    return out.sort((p, q) => q.score - p.score).slice(0, 6);
  }

  // ---------- the advice line ----------
  // [{ pri, k, text, u?, act?, at?, tab?, intent? }] most useful first. opts.intents: the intents if already worked out.
  function advice(v, me, opts) {
    const out = [], add = (pri, k, text, o) => out.push(Object.assign({ pri, k, text }, o || {}));
    if (v.phase !== 'play' || !v.players[me]) return out;
    const foe = other(me), F = SIDES[foe], S = sc(v), s = v.score || SV.score(v);
    if (v.turn !== me) { add(30, 'wait', `${v.players[foe].name} is giving orders to the ${F}. Hover or tap any unit for its card.`); return out; }
    // what the enemy bot will likely do to you next turn
    const ints = (opts && opts.intents) || intents(v, me);
    for (const it of ints) for (const st of it.steps) {
      if (st.kind !== 'fire' && st.kind !== 'charge') continue;
      const t = v.units[st.t], e = v.units[it.u]; if (!t || t.side !== me || !t.alive) continue;
      const pb = atLeast(st.dice, t.str); if (!st.dice || pb < 0.35) continue;
      add(Math.round(58 + pb * 40 + (t.o ? 6 : 0)), 'threat', `⚠ Next turn the ${nm(e)} will likely ${st.kind === 'fire' ? 'fire at' : 'charge'} your ${nm(t)}${t.o ? ' and its officer' : ''}: ${plural(st.dice, 'die', 'dice')} on strength ${t.str} (${pct(pb)} to break it). Pull it back, or hit them first.`, { u: t.id, at: t.at, foe: e.id, intent: it });
      break;
    }
    for (const it of ints) { const m = it.steps.find(x => x.kind === 'move' && objAt(v, x.to)); if (!m) continue; const ob = objAt(v, m.to), o = ob.o;
      const hurts = o.type === 'hold' ? v.ctrl[ob.k] === me || o.side === foe || o.side === 'any' : o.side === foe && !v.keys[o.key];
      if (hurts) add(o.type === 'reach' ? 76 : 66, 'threat', `⚠ Next turn the ${nm(v.units[it.u])} will likely march to ${o.label} ★${o.vp}. Block the way, or shoot it first.`, { at: m.to, foe: it.u, intent: it }); }
    // your best order, by the engine's own bot reading this view
    let a = null; try { a = SV.botAction(v, me); } catch (e) { a = null; }
    const freeNote = u => u.ordered ? ' It is already ordered: no order needed.' : u.o ? (() => { const n = SV.neigh(u.at).filter(n => { const f = SV.unitAt(v, n); return f && f.side === me && !f.ordered; }).length; return n ? ` Its officer also orders the ${plural(n, 'unit')} beside it.` : ''; })() : '';
    if (a && a.t === 'fire') {
      const u = v.units[a.u], t = SV.unitAt(v, a.at), n = SV.fireDice(v, u, a.at), pb = atLeast(n, t.str);
      add(80, 'fire', `Fire with your ${nm(u)} at the ${nm(t)}: ${plural(n, 'die', 'dice')}, about ${hitsWord(n)} on strength ${t.str}${pb >= 0.05 ? ` (${pct(pb)} to break it, +1 point)` : ''}.${freeNote(u)}`, { u: u.id, act: a, at: a.at });
    } else if (a && a.t === 'charge') {
      const u = v.units[a.u], t = SV.unitAt(v, a.at), n = SV.meleeDice(v, u, a.at), pb = atLeast(n, t.str);
      add(80, 'charge', `Charge the ${nm(t)} with your ${nm(u)}: ${plural(n, 'die', 'dice')} on strength ${t.str}, ${pct(pb)} to break it. If it stands, it strikes back.${freeNote(u)}`, { u: u.id, act: a, at: a.at });
    } else if (a && a.t === 'exit') {
      const u = v.units[a.u], o = SV.exitObj(v, me);
      add(84, 'exit', `March your ${nm(u)} off the field by ${o.label}: +${o.vp} (${s[me] + o.vp} of ${S.win[me]} points).${freeNote(u)}`, { u: u.id, act: a, at: u.at });
    } else if (a && a.t === 'move') {
      const u = v.units[a.u], ob = objAt(v, a.to), path = SV.moveTargets(v, u).get(a.to), steps = plural(path.length, 'hex', 'hexes');
      const gain = ob && (ob.o.type === 'reach' ? ob.o.side === me && !v.keys[ob.o.key] : ob.o.type === 'hold' && v.ctrl[ob.k] !== me && (ob.o.side === me || ob.o.side === 'any'));
      // where it could shoot from there
      const g = Object.assign({}, u, { at: a.to, moved: u.moved + path.length }), g2 = Object.assign({}, v, { units: v.units.map(x => x.id === u.id ? g : x) });
      let shot = null; for (const at of SV.fireTargets(g2, g)) { const n = SV.fireDice(g2, g, at); if (!shot || n > shot.n) shot = { n, t: SV.unitAt(g2, at) }; }
      if (gain) add(78, 'take', `March your ${nm(u)} to ${ob.o.label} ★${ob.o.vp} (${steps}): ${ob.o.type === 'reach' ? `+${ob.o.vp} points` : `hold it for ${ob.o.vp} points`} (${s[me] + ob.o.vp} of ${S.win[me]}).${freeNote(u)}`, { u: u.id, act: a, at: a.to });
      else if (shot) add(70, 'move', `Move your ${nm(u)} ${steps} to ${placeName(v, a.to)}, then fire at the ${nm(shot.t)} with ${plural(shot.n, 'die', 'dice')}.${freeNote(u)}`, { u: u.id, act: a, at: a.to });
      else if (SV.ter(v, a.to).cover && !SV.ter(v, u.at).cover) add(62, 'move', `Move your ${nm(u)} ${steps} into ${placeName(v, a.to)}: cover takes a die off every shot at it.${freeNote(u)}`, { u: u.id, act: a, at: a.to });
      else {
        let near = null; for (const e of v.units) if (e.alive && e.side === foe && (!near || SV.dist(e.at, a.to) < SV.dist(near.at, a.to))) near = e;
        add(58, 'move', `Move your ${nm(u)} ${steps} to ${placeName(v, a.to)}${near ? `, ${plural(SV.dist(near.at, a.to), 'hex', 'hexes')} from the ${nm(near)}` : ''}.${freeNote(u)}`, { u: u.id, act: a, at: a.to });
      }
    } else if (v.orders > 0) add(42, 'hold', `Nothing worth an order right now. Tap End turn to hold your ground, or tap a unit to see what it can do.`, { tab: 'end' });
    if (!a || a.t === 'end') { if (v.orders <= 0) add(74, 'end', `No orders left: tap End turn. Next turn you get ${plural(v.orderBase[me], 'order')} again.`, { tab: 'end' }); }
    // how the battle is going
    const left = v.rounds - v.round;
    if (S.time === me) add(20, 'time', `Time is on your side: if neither side reaches its goal by the end of round ${v.rounds} (${left ? plural(left, 'more round') : 'this round'}), the ${SIDES[me]} win.`);
    else if (S.time === 'vp') add(20, 'time', `At nightfall (after round ${v.rounds}) more points wins: you ${s[me]}, the ${F} ${s[foe]}.`);
    else add(20, 'time', `You need ${S.win[me] - s[me]} more points by the end of round ${v.rounds}, or the ${F} win.`);
    return out.sort((x, y) => y.pri - x.pri);
  }

  // ---------- gains and losses, in words ----------
  // every point and strength change between two states, one per effect: [{ seq, kind, side, pts: [p0, p1], text, gain,
  // at, u, lost? }]. prev: the state before the actions, next: after. Read from `me`'s side.
  function flows(prev, next, me) {
    const out = [], fresh = (next.fxq || []).filter(e => e.seq > ((prev.fx && prev.fx.seq) || 0)).sort((a, b) => a.seq - b.seq);
    if (!fresh.length || prev.gid !== next.gid) return out;
    const S = sc(next), ctrl = Object.assign({}, prev.ctrl), score = (prev.score || SV.score(prev)).slice();
    const pts = (side, n) => { const p = [0, 0]; p[side] = n; return p; };
    const line = (side, d) => { score[side] += d; return `${SIDES[side]} ${score[side]} of ${S.win[side]}`; };
    // strength each unit loses in this stretch (for "2 of 4 left")
    for (const e of fresh) {
      if (e.kind === 'fire' || e.kind === 'charge' || e.kind === 'back') {
        const a = next.units[e.u], t = next.units[e.t]; if (!a || !t) continue;
        const hits = e.dice.filter(x => x >= 5).length, falls = e.dice.filter(x => x === 1).length, mineA = a.side === me;
        const left = t.alive ? `${t.str} of ${t.max} left` : vb(t, 'it breaks', 'they break');
        const verb = e.kind === 'fire' ? vb(a, 'fires at', 'fire at') : e.kind === 'charge' ? vb(a, 'charges', 'charge') : vb(a, 'strikes back at', 'strike back at');
        const text = `${e.kind === 'fire' ? '◎' : '⚔'} ${Who(a, me)} ${verb} ${who(t, me)}: ${hits ? plural(hits, 'hit') : 'no hits'}${falls ? `, ${plural(falls, 'fall-back die', 'fall-back dice')}` : ''} (${left}).`;
        out.push({ seq: e.seq, kind: e.kind, side: a.side, pts: [0, 0], hits, text, gain: hits ? mineA : null, at: e.at, u: e.u, minor: true });
      } else if (e.kind === 'broken') {
        const t = next.units[e.u], by = next.units[e.by], side = by.side, was = prev.units[e.u];
        // the officer escapes to a friend next door (who had none before), or is captured for a second point
        const hadO = !!(was && was.o), escaped = hadO && SV.neigh(e.at).some(n => { const f = next.units.find(x => x.alive && x.at === n); return f && f.side === t.side && f.o && !(prev.units[f.id] && prev.units[f.id].o); });
        const n = 1 + (hadO && !escaped ? 1 : 0), sl = line(side, n);
        const text = side === me ? `+${n} ${n === 1 ? 'point' : 'points'}: the ${nm(t)} ${t.type === 'cannon' ? 'is captured' : vb(t, 'breaks', 'break')}${hadO ? (escaped ? ' (its officer escapes)' : ', and its officer is captured') : ''}. ${sl}.`
          : `Your ${nm(t)} ${t.type === 'cannon' ? 'is captured' : vb(t, 'breaks', 'break')}${hadO ? (escaped ? ' (its officer escapes)' : ', and its officer is taken') : ''}: +${n} to the ${SIDES[side]} (${sl}).`;
        out.push({ seq: e.seq, kind: 'broken', side, pts: pts(side, n), text, gain: side === me, at: e.at, u: e.u });
      } else if (e.kind === 'objective') {
        const ob = objAt(next, e.at), n = ob ? ob.o.vp : 0, sl = line(e.side, n);
        out.push({ seq: e.seq, kind: 'objective', side: e.side, pts: pts(e.side, n), text: e.side === me ? `🔥 +${n} points: you reach ${e.label}. ${sl}.` : `🔥 The ${SIDES[e.side]} reach ${e.label}: +${n} to them (${sl}).`, gain: e.side === me, at: e.at });
      } else if (e.kind === 'exit') {
        const u = next.units[e.u], o = S.obj.find(x => x.type === 'exit' && x.side === u.side), n = o ? o.vp : 0, sl = line(u.side, n);
        out.push({ seq: e.seq, kind: 'exit', side: u.side, pts: pts(u.side, n), text: u.side === me ? `+${n}: your ${nm(u)} ${vb(u, 'marches', 'march')} off by ${o.label}. ${sl}.` : `The ${nm(u)} ${vb(u, 'marches', 'march')} off by ${o.label}: +${n} to the ${SIDES[u.side]} (${sl}).`, gain: u.side === me, at: e.at, u: e.u });
      }
      // standing on a hold objective takes it (a march, an advance after a charge, or a fall-back)
      if (e.kind === 'move' || e.kind === 'retreat') {
        const u = next.units[e.u]; if (!u) continue; const end = e.path[e.path.length - 1], ob = objAt(next, end);
        if (!ob || ob.o.type !== 'hold' || ctrl[ob.k] === u.side) continue;
        const o = ob.o, was = ctrl[ob.k]; ctrl[ob.k] = u.side;
        const p = [0, 0]; if (o.side === 'any' || o.side === u.side) p[u.side] += o.vp; if (was >= 0 && (o.side === 'any' || o.side === was)) p[was] -= o.vp;
        if (!p[0] && !p[1]) continue;
        score[0] += p[0]; score[1] += p[1];
        const sl = `${SIDES[0]} ${score[0]}, ${SIDES[1]} ${score[1]}`;
        const mine = u.side === me, text = mine ? `🚩 You take ${o.label}${p[u.side] ? `: +${o.vp}` : ''}${was >= 0 && p[was] ? `, −${o.vp} for the ${SIDES[was]}` : ''} (${sl}).` : `🏳 The ${SIDES[u.side]} take ${o.label}${p[u.side] ? `: +${o.vp} to them` : ''}${was === me && p[me] ? `, −${o.vp} for you` : ''} (${sl}).`;
        out.push({ seq: e.seq, kind: 'hold', side: u.side, pts: p, text, gain: mine, at: end, u: e.u });
      }
    }
    return out;
  }
  // "while you were away": the other side's turn, summed up; the points first, then the hits on your units
  function away(list, me) {
    const L = [];
    for (const f of list) {
      if (!f.minor) L.push([f.side === me ? 8 : 10, f.text]);
      else if (f.side !== me) L.push([f.hits ? 5 : 4, f.text]);
    }
    const shots = list.filter(f => f.minor && f.side !== me), hits = shots.reduce((a, f) => a + (f.hits || 0), 0);
    if (shots.length > 2) L.push([6, `${plural(shots.length, 'volley or charge', 'volleys and charges')} at your lines: ${plural(hits, 'hit')} in all.`]);
    return L.sort((a, b) => b[0] - a[0]).map(x => x[1]).slice(0, 6);
  }

  // ---------- the guided first battle ----------
  // coach cards on the real field, in the order of a first turn. target: the CSS selector to highlight (the first one on
  // screen); fly: 'main' (your officer), 'terrain' (ground that ends a move) or 'obj' (an objective) to bring into view;
  // wait: 'act' moves on when you give a real order.
  const TOUR = [
    { id: 'goal', title: 'How to win', target: '#scores', text: 'Each battle has its own goals. The score pad shows each side\'s points and the number it needs: broken enemy units, ★ places held or reached, units marched off. If night falls first, the briefing says who wins.' },
    { id: 'units', title: 'Your regiments', target: '#coachSpot', fly: 'main', text: 'Each base of figures is one unit. The number on its disc is its <b>strength</b>: every hit takes one off, and at 0 it breaks. A flag-bearer means an <b>officer</b>. Hover or tap any unit for its card.' },
    { id: 'orders', title: 'Orders', target: '#panel .orders', text: 'You get a few <b>orders</b> a turn (the brass dots). Ordering a unit uses one. An <b>officer\'s</b> order also orders every friendly unit next to him, free: keep your lines together.' },
    { id: 'act', title: 'Move, then fight', target: '#panel .mopts, #hint', wait: 'act', text: 'Tap one of your units. Gold dots: where it can move. Red tags: who it can shoot, with the dice. ⚔: who it can charge. It moves first, then fires or charges. <b>Try it now.</b>' },
    { id: 'dice', title: 'Dice', target: '#hint', text: 'Each <b>5 or 6</b> is a hit. Each <b>1</b> makes the target fall back a hex (cover and officers ignore one). Militia fall back twice as far. Cannon can\'t fire after moving; dragoons never fire, but charge hard.' },
    { id: 'terrain', title: 'Ground matters', target: '#coachSpot', fly: 'terrain', text: 'Woods, towns, fords and marsh end a move, and so does stepping next to the enemy. Woods, towns and hills block shots. <b>Cover</b> takes dice off shots at troops inside. Hover a hex to see what its ground does.' },
    { id: 'objectives', title: '★ Objectives', target: '#coachSpot', fly: 'obj', text: 'Flags with ★ mark places worth points: hold them, reach them, or march off an edge. A flag takes the colour of whoever holds it. The briefing (📜 Dispatches on a phone) lists which count for you.' },
    { id: 'campaign', title: 'The campaign', target: '#round', text: 'In the campaign, the winner of each battle picks a reward for the next: veterans, an extra order, more guns, horse, a bold officer, or the first move. The loser gets reinforcements, so nobody is out of it.' },
    { id: 'help', title: 'Help as you play', target: '#coachLine', text: 'The 💡 line suggests an order and why, with the dice. Tap it to see where. Hover or tap an enemy unit: its card says what it will likely do <b>next turn</b>. Tap a hex you can\'t reach to see why. Replay this tour from ☰.' }
  ];

  const SVHelp = { view, asTurnOf, intents, intentsOf, intentText, dangerAt, unitStatus, scoreLine, orderLine, checklist, actionOptions, advice, flows, away, TOUR, atLeast, objAt, placeName, hitsWord };
  if (node) module.exports = SVHelp; else root.SVHelp = SVHelp;
})(typeof window !== 'undefined' ? window : globalThis);
