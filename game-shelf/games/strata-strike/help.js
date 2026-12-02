/* Strata Strike: the game explains itself. Pure functions over one seat's view, shared by the UI and the tests.
 * view(st, pid) is everything a seat may see. This game hides nothing: the whole board is open, and the rules roll
 * no dice after setup (the seed only breaks ties between equally good bot orders). So the view is a copy of the
 * board without the parts a seat doesn't watch (the log, the effect history, the other devices' ids), and nothing
 * here reads them.
 * - advice: the "💡 what to do next" line, most useful first, with numbers (from the engine's own bot);
 * - fleetStatus / unitStatus / hqStatus / squareCard: the card lines for everything on the board;
 * - checklist: every requirement of an order with a tick or a cross; it agrees with SS.isLegal;
 * - intents: what each rival will likely do next turn, from the engine's bot on this seat's view;
 * - options: the real choices for a picked unit, side by side, each with its gain and its risk;
 * - flow / deltas: the toast and the counter change for each gain or loss as its beat lands;
 * - away: the "while you were away" summary of the others' turns;
 * - TOUR: the guided first game.
 * Nothing here changes the state it is given. */
(function (root) {
  'use strict';
  const SS = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.SS;
  const { LAYER, LAYERS, PREY, HUNTER, RANGE, NAME, PLURAL, H } = SS;
  const sq = (x, y) => SS.sqName(x, y);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const lc = t => NAME[t].toLowerCase();
  const VERB = { sat: 'zap', heli: 'blast', hover: 'depth-charge', sub: 'fire a missile at' };
  const VERBS = { sat: 'zaps', heli: 'blasts', hover: 'depth-charges', sub: 'fires a missile at' };
  const MOVES = { sub: 'water only', hover: 'water and beaches, not onto an HQ', heli: 'anywhere', sat: 'anywhere, and wraps around the edges' };
  const clone = s => JSON.parse(JSON.stringify(s));

  // ---------- the seat's view ----------
  function view(st, pid) { const v = clone(st); v.log = []; v.fx = { seq: st.fx ? st.fx.seq : 0 }; v.fxHist = []; v.players.forEach(p => { p.cid = null; }); return v; }
  const nameOf = (v, p) => v.players[p].name;
  const whose = (v, pid, p) => (p === pid ? 'your' : nameOf(v, p) + "'s");
  const unitsOf = (v, p) => v.units.filter(u => u.alive && u.owner === p);
  const at = (u) => `${NAME[u.type]} at ${sq(u.x, u.y)}`;
  // squares apart (satellites count the short way round the edges)
  function dist(v, type, x0, y0, x1, y1) { let dx = Math.abs(x0 - x1), dy = Math.abs(y0 - y1); if (type === 'sat') { dx = Math.min(dx, v.w - dx); dy = Math.min(dy, H - dy); } return Math.max(dx, dy); }
  const reachSet = (v, u) => new Set(SS.reach(v, u).map(([x, y]) => x + ',' + y));
  // the round this fleet next gets a lost unit back (every 4th round, at the start of its turn)
  const nextRound = (v, p) => { const r = v.round, E = SS.REINFORCE_EVERY; if (r % E === 0 && p > v.turn && v.players[p].reinforcedRound !== r) return r; return (Math.floor(r / E) + 1) * E; };

  // the enemy units that could hit unit u on their next turn: [{ e, kind: 'strike' | 'ram' }]
  function huntersOf(v, u, cache) {
    const out = [];
    for (const e of v.units) {
      if (!e.alive || e.owner === u.owner || !v.players[e.owner].alive) continue;
      const prey = PREY[e.type] === u.type, same = e.type === u.type; if (!prey && !same) continue;
      if (prey && e.x === u.x && e.y === u.y) { out.push({ e, kind: 'strike' }); continue; } // already sitting with it: can fire
      const R = cache ? (cache[e.id] || (cache[e.id] = reachSet(v, e))) : reachSet(v, e);
      if (R.has(u.x + ',' + u.y)) out.push({ e, kind: prey ? 'strike' : 'ram' });
    }
    return out;
  }
  // enemy units that can hit this fleet's HQ next turn
  function hqThreats(v, pid, cache) {
    const P = v.players[pid]; if (!P.alive) return [];
    const out = [];
    for (const e of v.units) {
      if (!e.alive || e.owner === pid || (e.type !== 'heli' && e.type !== 'hover')) continue;
      const R = cache ? (cache[e.id] || (cache[e.id] = reachSet(v, e))) : reachSet(v, e);
      if (e.type === 'heli' && ((e.x === P.hq.x && e.y === P.hq.y) || R.has(P.hq.x + ',' + P.hq.y))) out.push(e);
      if (e.type === 'hover') { const near = (x, y) => Math.max(Math.abs(x - P.hq.x), Math.abs(y - P.hq.y)) === 1; if (near(e.x, e.y) || [...R].some(k => { const [x, y] = k.split(',').map(Number); return near(x, y); })) out.push(e); }
    }
    return out;
  }
  // words for what a set of hits does (hits from SS.targetsAt)
  function hitWords(v, pid, u, hits) {
    // a fleet already named in this line is "their" the second time (keeps the line short)
    return hits.map((h, i) => {
      if (h.kind === 'hq') { const E = v.players[h.pid], named = hits.slice(0, i).some(x => x.kind !== 'hq' && v.units[x.unit].owner === h.pid), who = named ? 'their' : `${nameOf(v, h.pid)}'s`; return E.hq.hp <= 1 ? `knocks out ${who} HQ` : `hits ${who} HQ (${E.hq.hp} → ${E.hq.hp - 1} shields)`; }
      const t = v.units[h.unit]; return `${h.kind === 'ram' ? 'rams' : VERBS[u.type]} ${whose(v, pid, t.owner)} ${NAME[t.type]}`;
    }).join(' and ');
  }
  const hitValue = (v, hits) => hits.reduce((s, h) => s + (h.kind === 'hq' ? (v.players[h.pid].hq.hp <= 1 ? 40 : 7) : SS.VALUE[v.units[h.unit].type] * 2), 0);
  // the state just after an order, for "is it safe there?"
  function after(v, pid, a) { try { const w = SS.apply(v, pid, a); return w; } catch (e) { return null; } }
  function riskAfter(v, pid, a) {
    const w = after(v, pid, a); if (!w) return [];
    const u = w.units[a.u]; if (!u || !u.alive) return [];
    // the rivals move next with fresh units, so look at the board as it stands after the order
    return huntersOf(w, u);
  }

  // ---------- card lines ----------
  function fleetStatus(v, pid, p) {
    const P = v.players[p]; if (!P.alive) return { level: 'info', text: `${P.name} is out: its HQ was knocked out.` };
    const n = unitsOf(v, p).length, lost = P.lost.length, nr = nextRound(v, p);
    const re = lost ? ` ${plural(lost, 'unit')} lost: one comes back in round ${nr}.` : '';
    const th = hqThreats(v, p);
    return { level: th.length ? 'warn' : 'ok', text: `🏰 ${plural(P.hq.hp, 'shield')}, ⚓ ${plural(n, 'unit')}, 💥 ${plural(P.kills, 'hit')}.${re}${th.length ? ` ⚠ ${plural(th.length, 'enemy unit')} can reach ${p === pid ? 'your' : 'its'} HQ.` : ''}` };
  }
  function unitStatus(v, pid, u) {
    if (!u || !u.alive) return { level: 'info', text: '' };
    const mine = u.owner === pid, lines = [];
    const hs = huntersOf(v, u), canHit = SS.targetsAt(v, u.owner, u.type, u.x, u.y, false);
    if (mine) {
      if (v.phase === 'play' && v.turn === pid) lines.push(u.acted ? '✓ Already moved this turn.' : `✓ Ready: ${plural(v.orders, 'order')} left this turn.`);
      if (canHit.length && !u.acted && v.turn === pid) lines.push(`🎯 Fire now: it ${hitWords(v, pid, u, canHit)}.`);
      lines.push(hs.length ? `⚠ In danger: ${hs.slice(0, 2).map(h => `${whose(v, pid, h.e.owner)} ${at(h.e)}`).join(' and ')} can ${hs[0].kind === 'ram' ? 'ram' : VERB[hs[0].e.type]} it next turn.` : '✓ No enemy can reach it next turn.');
    } else {
      const mineHs = hs.filter(h => h.e.owner === pid);
      if (mineHs.length) lines.push(`🎯 Your ${at(mineHs[0].e)} can ${mineHs[0].kind === 'ram' ? 'ram' : VERB[mineHs[0].e.type]} it.`);
    }
    return { level: mine && hs.length ? 'danger' : 'info', text: lines.join(' ') };
  }
  function hqStatus(v, pid, p) {
    const P = v.players[p]; if (!P.alive) return { level: 'info', text: `${P.name}'s HQ is knocked out.` };
    const th = hqThreats(v, p);
    return { level: th.length ? 'warn' : 'ok', text: `${p === pid ? 'Your' : P.name + "'s"} HQ at ${sq(P.hq.x, P.hq.y)}: ${P.hq.hp} of ${SS.HQ_HP} shields. A Chopper flying over it, or a Hovercraft stopping next to it, knocks off a shield.${th.length ? ` ⚠ ${th.slice(0, 2).map(e => `${whose(v, pid, e.owner)} ${at(e)}`).join(' and ')} can reach it next turn.` : ''}` };
  }
  // what stands on one square, top layer first
  function squareCard(v, pid, x, y) {
    const land = v.map[y][x] === 'l', hq = SS.hqAt(v, x, y);
    const rows = [3, 2, 1, 0].map(L => {
      const u = SS.unitAt(v, x, y, L);
      return { L, name: LAYERS[L], text: u ? `${whose(v, pid, u.owner).replace(/^./, c => c.toUpperCase())} ${NAME[u.type]}` : L === 0 && land ? 'Land (no subs)' : L === 1 && hq ? 'HQ' : 'Empty', unit: u ? u.id : null };
    });
    return { title: `${sq(x, y)}: ${hq ? whose(v, pid, hq.id).replace(/^./, c => c.toUpperCase()) + ' HQ' : land ? 'island' : 'open water'}`, rows };
  }

  // ---------- checklists: every requirement of an order; agrees with SS.isLegal ----------
  function checklist(v, pid, a) {
    const items = [], add = (key, ok, text) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : '✗ ') + text });
    const done = () => { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; };
    if (v.phase !== 'play') { add('game', false, 'the battle is over'); return done(); }
    add('turn', v.turn === pid, v.turn === pid ? 'your turn' : `not your turn: ${nameOf(v, v.turn)} is moving`);
    if (!a || !a.t) { add('what', false, 'no order'); return done(); }
    if (a.t === 'end') return done();
    add('orders', v.orders > 0, `${v.orders} of ${SS.ORDERS} orders left`);
    const u = v.units[a.u];
    const mine = !!u && u.alive && u.owner === pid;
    add('unit', mine, mine ? `your ${NAME[u.type]}` : !u ? 'pick one of your units' : !u.alive ? 'that unit is gone' : `that ${NAME[u.type]} is ${nameOf(v, u.owner)}'s`);
    if (!mine) return done();
    add('fresh', !u.acted, u.acted ? `this ${NAME[u.type]} already moved this turn (each unit once a turn)` : `this ${NAME[u.type]} hasn't moved yet`);
    if (a.t === 'fire') {
      const hits = SS.targetsAt(v, pid, u.type, u.x, u.y, false);
      const what = `${PLURAL[u.type]} hit ${PLURAL[PREY[u.type]]} on their own square${u.type === 'heli' ? ', or an enemy HQ under them' : u.type === 'hover' ? ', or an enemy HQ next to them' : ''}`;
      add('target', hits.length > 0, hits.length ? `a target here: it ${hitWords(v, pid, u, hits)}` : `nothing to hit at ${sq(u.x, u.y)}: ${what}`);
      return done();
    }
    if (a.t !== 'move') { add('what', false, 'that order isn\'t used in this game'); return done(); }
    const x = a.x, y = a.y, inB = Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < v.w && y < H;
    add('board', inB, inB ? `${sq(x, y)} is on the map` : 'that square is off the map');
    if (!inB) return done();
    const ground = u.type === 'sub' ? v.map[y][x] === 'w' : u.type === 'hover' ? !SS.hqAt(v, x, y) : true;
    add('ground', ground, ground ? `${PLURAL[u.type]} can go to ${sq(x, y)} (${MOVES[u.type]})` : u.type === 'sub' ? `${sq(x, y)} is land: subs move through water only` : `${sq(x, y)} is an HQ: hovercraft can't stop on one`);
    const own = SS.unitAt(v, x, y, LAYER[u.type]), blocked = !!own && own.owner === pid;
    add('room', !blocked, blocked ? (own.id === u.id ? 'it is already there' : `your ${NAME[own.type]} already holds ${sq(x, y)} in the ${LAYERS[LAYER[u.type]]} layer`) : `room in the ${LAYERS[LAYER[u.type]]} layer`);
    const d = dist(v, u.type, u.x, u.y, x, y);
    add('range', d >= 1 && d <= RANGE[u.type], `${plural(d, 'square')} away: ${PLURAL[u.type]} move ${RANGE[u.type]}`);
    if (items.every(i => i.ok)) {
      const can = SS.reach(v, u).some(([qx, qy]) => qx === x && qy === y);
      add('route', can, can ? 'an open route' : `no open route: ${u.type === 'sub' ? 'land or ' : ''}other units block the way`);
    }
    return done();
  }

  // ---------- intents: what each rival will likely do next turn ----------
  // The engine's own bot, run on a copy of this seat's view, for each rival in turn order, as if its turn came now.
  // [{ pid, u, type, from, to, kind, hits: [{ kind, unit?, pid?, owner? }], mine: hits this seat, text }]
  function intents(v, pid) {
    const out = []; if (v.phase !== 'play') return out;
    const n = v.players.length;
    for (let k = 1; k <= n; k++) {
      const r = (v.turn + (v.turn === pid ? k : k - 1)) % n; if (r === pid || !v.players[r].alive) continue;
      let w = clone(v);
      if (w.turn !== r) { w.turn = r; for (const u of w.units) u.acted = false; w.orders = Math.min(SS.ORDERS, unitsOf(w, r).length); }
      for (let i = 0; i < SS.ORDERS && w.phase === 'play' && w.turn === r && w.orders > 0; i++) {
        const a = SS.botAction(w, r); if (!a || a.t === 'end') break;
        const u = w.units[a.u], x = a.t === 'move' ? a.x : u.x, y = a.t === 'move' ? a.y : u.y;
        const hits = SS.targetsAt(w, r, u.type, x, y, a.t === 'move').map(h => h.kind === 'hq' ? { kind: 'hq', pid: h.pid } : { kind: h.kind, unit: h.unit, owner: w.units[h.unit].owner, type: w.units[h.unit].type });
        const words = hits.length ? hitWords(w, pid, u, SS.targetsAt(w, r, u.type, x, y, a.t === 'move')) : '';
        const text = `Next ${nameOf(v, r)} turn: its ${at(u)} likely ${a.t === 'fire' ? 'fires' : `moves to ${sq(x, y)}`}${words ? ' and ' + words : ''}.`;
        out.push({ pid: r, u: u.id, type: u.type, from: { x: u.x, y: u.y }, to: { x, y }, kind: a.t, hits, mine: hits.some(h => (h.kind === 'hq' ? h.pid : h.owner) === pid), text });
        w = SS.apply(w, r, a);
      }
    }
    return out;
  }
  const intentsOf = (I, uid) => I.filter(i => i.u === uid);

  // ---------- real choices for a picked unit, side by side ----------
  // every attack it can make (with what it hits and whether it is safe after), the best safe square, and Fire
  function options(v, pid, uid) {
    const u = v.units[uid]; if (!u || !u.alive || u.owner !== pid || u.acted || v.turn !== pid || v.phase !== 'play' || v.orders <= 0) return [];
    const L = SS.legal(v, pid).filter(a => a.u === uid), out = [];
    for (const a of L) {
      const x = a.t === 'move' ? a.x : u.x, y = a.t === 'move' ? a.y : u.y, hits = SS.targetsAt(v, pid, u.type, x, y, a.t === 'move');
      if (!hits.length) continue;
      const risk = riskAfter(v, pid, a);
      out.push({ a, kind: 'attack', x, y, value: hitValue(v, hits), risk: risk.length, gain: hitWords(v, pid, u, hits), text: `${a.t === 'fire' ? 'Fire' : sq(x, y)}: ${hitWords(v, pid, u, hits)}. ${risk.length ? `⚠ Then ${whose(v, pid, risk[0].e.owner)} ${at(risk[0].e)} can hit it.` : '✓ Safe after.'}` });
    }
    out.sort((p, q) => q.value - p.value || p.risk - q.risk);
    // the best quiet square: safe, and nearest the unit's prey or an enemy HQ
    const goal = (x, y) => { let b = 99; for (const e of v.units) if (e.alive && e.owner !== pid && e.type === PREY[u.type]) b = Math.min(b, dist(v, u.type, x, y, e.x, e.y)); if (u.type === 'heli' || u.type === 'hover') for (const p of v.players) if (p.alive && p.id !== pid) b = Math.min(b, dist(v, u.type, x, y, p.hq.x, p.hq.y)); return b; };
    // quiet squares: the safest one nearest the target, and a bolder one even nearer that a hunter can reach
    const quiet = [];
    for (const a of L) {
      if (a.t !== 'move' || SS.targetsAt(v, pid, u.type, a.x, a.y, true).length) continue;
      quiet.push({ a, risk: riskAfter(v, pid, a), g: goal(a.x, a.y) });
    }
    const near = q => q.g < 99 ? `${plural(q.g, 'square')} from the nearest ${u.type === 'heli' || u.type === 'hover' ? `${PLURAL[PREY[u.type]].toLowerCase()} or enemy HQ` : PLURAL[PREY[u.type]].toLowerCase()}` : 'a quiet square';
    const safe = quiet.filter(q => !q.risk.length).sort((p, q) => p.g - q.g || p.a.y - q.a.y || p.a.x - q.a.x)[0];
    const bold = quiet.filter(q => q.risk.length).sort((p, q) => p.g - q.g || p.risk.length - q.risk.length || p.a.y - q.a.y || p.a.x - q.a.x)[0];
    const inDanger = huntersOf(v, u).length > 0;
    if (safe) out.push({ a: safe.a, kind: 'move', x: safe.a.x, y: safe.a.y, value: 0, risk: 0, gain: '', text: `${sq(safe.a.x, safe.a.y)}: ${near(safe)}. ✓ ${inDanger ? 'Out of danger.' : 'Safe there.'}` });
    if (bold && (!safe || bold.g < safe.g)) out.push({ a: bold.a, kind: 'move', x: bold.a.x, y: bold.a.y, value: 0, risk: bold.risk.length, gain: '', text: `${sq(bold.a.x, bold.a.y)}: ${near(bold)}. ⚠ ${whose(v, pid, bold.risk[0].e.owner).replace(/^./, c => c.toUpperCase())} ${at(bold.risk[0].e)} can hit it there.` });
    return out.slice(0, 4);
  }

  // ---------- what to do next ----------
  // [{ pri, k, text, u?, x?, y? }] most useful first. u: the unit to pick; x, y: where it goes.
  function advice(v, pid) {
    const out = [], add = (pri, k, text, extra) => out.push(Object.assign({ pri, k, text }, extra || {}));
    const P = v.players[pid]; if (!P || v.phase !== 'play') return out;
    if (!P.alive) { add(5, 'out', 'Your fleet is out. Watch the others finish the battle.'); return out; }
    if (v.turn !== pid) {
      const I = intents(v, pid).filter(i => i.pid === v.turn), hit = I.find(i => i.mine);
      if (hit) { const t = hit.hits.find(h => (h.kind === 'hq' ? h.pid : h.owner) === pid); add(30, 'watch', `${nameOf(v, v.turn)} moves now. Watch out: its ${at(v.units[hit.u])} may ${t.kind === 'hq' ? 'hit your HQ' : `${t.kind === 'ram' ? 'ram' : VERB[hit.type]} your ${NAME[t.type]}`}.`, { u: hit.u, x: hit.to.x, y: hit.to.y }); }
      else add(20, 'watch', `${nameOf(v, v.turn)} moves now. Tap the board to skip an order, or Skip ▸▸.`);
      return out;
    }
    if (v.orders <= 0) { add(5, 'end', 'No orders left: End turn.'); return out; }
    const cache = {}, mine = unitsOf(v, pid);
    const a = SS.botAction(v, pid);
    // 1. the bot's pick, in words
    if (a && a.t !== 'end') {
      const u = v.units[a.u], x = a.t === 'move' ? a.x : u.x, y = a.t === 'move' ? a.y : u.y, hits = SS.targetsAt(v, pid, u.type, x, y, a.t === 'move');
      const risk = riskAfter(v, pid, a), safe = risk.length ? ` Then ${whose(v, pid, risk[0].e.owner)} ${at(risk[0].e)} can hit it back.` : ' Safe there after.';
      const was = huntersOf(v, u, cache);
      if (hits.length) {
        const win = hits.some(h => h.kind === 'hq' && v.players[h.pid].hq.hp <= 1);
        add(win ? 100 : 90, win ? 'win' : 'attack', `${a.t === 'fire' ? `Fire your ${at(u)}` : `Move your ${at(u)} to ${sq(x, y)}`}: it ${hitWords(v, pid, u, hits)}.${win ? '' : safe}`, { u: u.id, x, y });
      } else if (was.length && !risk.length) {
        add(85, 'escape', `⚠ Your ${at(u)} is in reach of ${whose(v, pid, was[0].e.owner)} ${at(was[0].e)}: move it to ${sq(x, y)}, out of reach.`, { u: u.id, x, y });
      } else {
        const hq = (u.type === 'heli' || u.type === 'hover') ? v.players.filter(p => p.alive && p.id !== pid).map(p => ({ p, d: dist(v, u.type, x, y, p.hq.x, p.hq.y) })).sort((p, q) => p.d - q.d)[0] : null;
        const prey = v.units.filter(e => e.alive && e.owner !== pid && e.type === PREY[u.type]).map(e => ({ e, d: dist(v, u.type, x, y, e.x, e.y) })).sort((p, q) => p.d - q.d)[0];
        const why = hq && (!prey || hq.d <= prey.d) ? `${plural(hq.d, 'square')} from ${hq.p.name}'s HQ (${plural(hq.p.hq.hp, 'shield')})` : prey ? `${plural(prey.d, 'square')} from ${whose(v, pid, prey.e.owner)} ${at(prey.e)}, its prey` : 'a better square';
        add(50, 'move', `Move your ${at(u)} to ${sq(x, y)}: ${why}.${risk.length ? safe : ' Safe there.'}`, { u: u.id, x, y });
      }
    } else add(40, 'end', `No good order left. End turn (${plural(v.orders, 'order')} unused is fine).`);
    // 2. danger to the HQ, with the unit that can answer it
    const th = hqThreats(v, pid, cache);
    if (th.length) {
      const e = th[0], g = mine.find(m => !m.acted && (HUNTER[e.type] === m.type || m.type === e.type) && (reachSet(v, m).has(e.x + ',' + e.y) || (m.x === e.x && m.y === e.y && HUNTER[e.type] === m.type)));
      add(g ? 88 : 70, 'guard', `⚠ ${whose(v, pid, e.owner).replace(/^./, c => c.toUpperCase())} ${at(e)} can reach your HQ (${plural(P.hq.hp, 'shield')}).${g ? ` Your ${at(g)} can ${g.type === e.type ? 'ram' : VERB[g.type]} it.` : ` Only ${PLURAL[HUNTER[e.type]].toLowerCase()} hunt ${PLURAL[e.type].toLowerCase()}.`}`, g ? { u: g.id, x: e.x, y: e.y } : { x: e.x, y: e.y });
    }
    // 3. units in danger that the bot's pick doesn't move
    const danger = mine.filter(m => !m.acted && (!a || a.u !== m.id) && huntersOf(v, m, cache).length);
    if (danger.length) { const m = danger[0], h = huntersOf(v, m, cache)[0]; add(60, 'danger', `⚠ ${danger.length > 1 ? `${danger.length} of your units can be hit next turn, like your` : 'Your'} ${at(m)}: ${whose(v, pid, h.e.owner)} ${at(h.e)} can ${h.kind === 'ram' ? 'ram' : VERB[h.e.type]} it.`, { u: m.id }); }
    add(5, 'next', `${plural(v.orders, 'order')} left. Tap a unit with a gold ring, or End turn.`);
    return out.sort((p, q) => q.pri - p.pri);
  }

  // ---------- resource flows: each gain or loss as its beat lands ----------
  // The counter changes an event makes: [{ pid, hp?, n?, hits?, out? }]
  function deltas(f) {
    const D = [];
    if (f.kind === 'reinforce') return [{ pid: null, uid: f.u, n: 1 }];
    for (const h of f.hits || []) {
      if (h.kind === 'hq') D.push({ pid: h.pid, hp: -1, out: !!h.destroyed });
      else D.push({ pid: h.owner, n: -1 });
    }
    return D;
  }
  // counts: { hp: [...], n: [...] } as they stand once this beat lands (the UI passes what the screen shows; by
  // default the state's own numbers). Returns [{ text, kind: 'good' | 'bad' | 'info', key }]
  function flow(f, v, pid, counts) {
    const c = counts || { hp: v.players.map(p => (p.alive ? p.hq.hp : 0)), n: v.players.map(p => unitsOf(v, p.id).length) };
    const out = [];
    if (f.kind === 'reinforce') {
      const u = v.units[f.u]; if (!u) return out; const p = u.owner;
      out.push({ key: 'units', kind: p === pid ? 'good' : 'info', text: p === pid ? `🛠️ Reinforcements: +1 ${NAME[f.type]} near your HQ (⚓ ${c.n[p]})` : `🛠️ +1 ${NAME[f.type]} for ${nameOf(v, p)} (⚓ ${c.n[p]})` });
      return out;
    }
    if (f.kind !== 'move' && f.kind !== 'fire') return out;
    const u = v.units[f.u]; if (!u) return out; const atk = u.owner;
    for (const h of f.hits || []) {
      if (h.kind === 'hq') {
        const who = h.pid === pid ? 'Your' : nameOf(v, h.pid) + "'s";
        if (h.destroyed) out.push({ key: 'hq', kind: h.pid === pid ? 'bad' : atk === pid ? 'good' : 'info', text: `🔥 ${who} HQ is knocked out${h.pid === pid ? ': your fleet is out' : `: ${nameOf(v, h.pid)} is out`}${atk === pid ? ' (+2 hits)' : ''}` });
        else out.push({ key: 'hq', kind: h.pid === pid ? 'bad' : atk === pid ? 'good' : 'info', text: `🏰 ${who} HQ hit by ${atk === pid ? 'your' : nameOf(v, atk) + "'s"} ${NAME[f.type]}: ${plural(h.hp, 'shield')} left` });
      } else {
        const o = h.owner, verb = h.kind === 'ram' ? 'rams' : VERBS[f.type];
        if (o === pid) out.push({ key: 'units', kind: 'bad', text: `💥 You lost a ${NAME[h.type]} at ${sq(h.x, h.y)}: ${nameOf(v, atk)}'s ${NAME[f.type]} ${verb} it (⚓ ${c.n[o]} left)` });
        else if (atk === pid) out.push({ key: 'units', kind: 'good', text: `🎯 +1 hit: your ${NAME[f.type]} ${verb} ${nameOf(v, o)}'s ${NAME[h.type]} (${nameOf(v, o)} ⚓ ${c.n[o]})` });
        else out.push({ key: 'units', kind: 'info', text: `🎯 ${nameOf(v, atk)}'s ${NAME[f.type]} ${verb} ${nameOf(v, o)}'s ${NAME[h.type]} (${nameOf(v, o)} ⚓ ${c.n[o]})` });
      }
    }
    return out;
  }

  // ---------- while you were away ----------
  // fxs: the events since this seat's last turn, in order; v: the state now. Short lines, most important first.
  function away(fxs, v, pid) {
    const L = [], lost = [], hqHits = { n: 0 }, kills = {}, back = {}, outs = [], movers = {};
    for (const f of fxs) {
      if (f.kind === 'reinforce') { const u = v.units[f.u]; if (u && u.owner !== pid) back[u.owner] = (back[u.owner] || 0) + 1; continue; }
      if (f.kind !== 'move' && f.kind !== 'fire') continue;
      const u = v.units[f.u]; if (!u || u.owner === pid) continue;
      movers[u.owner] = (movers[u.owner] || 0) + 1;
      for (const h of f.hits || []) {
        if (h.kind === 'hq') { if (h.pid === pid) hqHits.n++; if (h.destroyed) outs.push(h.pid); }
        else if (h.owner === pid) lost.push(`${NAME[h.type]} at ${sq(h.x, h.y)}`);
        else { const k = h.owner; kills[k] = (kills[k] || 0) + 1; }
      }
    }
    const P = v.players[pid];
    if (hqHits.n) L.push([10, `🏰 Your HQ was hit ${hqHits.n === 1 ? 'once' : hqHits.n + ' times'}: ${plural(P.alive ? P.hq.hp : 0, 'shield')} left.`]);
    if (lost.length) L.push([9, `💥 You lost ${lost.length === 1 ? 'a ' + lost[0] : plural(lost.length, 'unit') + ': ' + lost.join(', ')} (⚓ ${unitsOf(v, pid).length} left).`]);
    for (const o of outs) if (o !== pid) L.push([8, `🔥 ${nameOf(v, o)}'s HQ was knocked out: ${nameOf(v, o)} is out.`]);
    for (const k of Object.keys(kills)) L.push([6, `🎯 ${nameOf(v, +k)} lost ${plural(kills[k], 'unit')} to another fleet.`]);
    for (const k of Object.keys(back)) L.push([5, `🛠️ ${nameOf(v, +k)} got ${plural(back[k], 'unit')} back (reinforcements).`]);
    // what their moves mean now: your units a hunter can reach, and threats to your HQ
    if (P.alive && Object.keys(movers).length) {
      const cache = {}, open = unitsOf(v, pid).filter(m => huntersOf(v, m, cache).length), th = hqThreats(v, pid, cache);
      if (th.length) L.push([7, `⚠ ${whose(v, pid, th[0].owner).replace(/^./, c => c.toUpperCase())} ${at(th[0])} can now reach your HQ.`]);
      if (open.length) { const h = huntersOf(v, open[0], cache)[0]; L.push([7, `⚠ ${open.length > 1 ? `${open.length} of your units are` : 'Your ' + at(open[0]) + ' is'} now in reach of a hunter${open.length > 1 ? `, like your ${at(open[0])}` : ''} (${whose(v, pid, h.e.owner)} ${at(h.e)}).`]); }
    }
    const mv = Object.keys(movers);
    if (mv.length && !lost.length && !hqHits.n) L.push([4, `✓ Nothing of yours was hit. ${mv.map(k => `${nameOf(v, +k)} gave ${plural(movers[k], 'order')}`).join(', ')}.`]);
    return L.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  // ---------- the guided first game: coach cards on the real board ----------
  // target: a CSS selector (the first match on screen glows); wait: 'act' moves on by itself when you give an order
  const TOUR = [
    { id: 'goal', title: 'Knock out the HQs', target: '#fleets', text: 'Every fleet has an <b>HQ with 3 shields</b> 🏰 and 7 units ⚓. Knock out every enemy HQ to win. After round 20, points decide.' },
    { id: 'layers', title: 'Four layers', target: '#gauge', text: 'Each square has four layers: <b>Orbit</b> (satellites), <b>Air</b> (choppers), <b>Surface</b> (hovercraft) and the <b>Deep</b> (subs). One unit per layer, so four can stack. Tap a band to see only that layer.' },
    { id: 'hunt', title: 'Who hunts whom', target: '#sideChain, #unitCard', text: 'Each unit hunts one other: satellites zap choppers, choppers blast hovercraft, hovercraft sink subs, subs hit satellites. <b>Stop on the square where your prey is</b> (above or below you) and it\'s gone. Meet your own type and you <b>ram</b> it.' },
    { id: 'orders', title: '3 orders a turn', target: '#pips', text: 'You get <b>3 orders</b>. Each moves one unit (each unit once a turn), or fires a unit already sitting with its prey. Subs move 2 through water; the others move 3. Satellites <b>wrap around</b> the map edges.' },
    { id: 'try', title: 'Try it now', target: '#hint', wait: 'act', text: 'Tap one of your units (a <b>gold ring</b>). <b>Blue squares</b> are moves, <b>red squares</b> attack. Tap one to give your first order. <b>Try it now:</b> the tour goes on when you do.' },
    { id: 'hq', title: 'Hitting an HQ', target: '#fleets .fchip:not(.me)', text: 'A <b>Chopper</b> that flies over an enemy HQ, or a <b>Hovercraft</b> that stops next to one, knocks off a shield. Stay there and <b>Fire</b> next turn to hit it again. Every 4th round, a fleet gets one lost unit back.' },
    { id: 'cards', title: 'Cards and plans', target: '#unitCard', text: '<b>Hover or tap any unit</b> for its card: what it hunts, what can hit it, and for a rival, <b>what it will likely do next turn</b> (an arrow on the board). Tap a square for its four layers. A long press looks without moving.' },
    { id: 'camera', title: 'Look around', target: '#viewBtn', text: 'Drag to turn the board, pinch or scroll to zoom. This button <b>spreads the four layers apart</b> so you can see each one. ⤢ fits the map again.' },
    { id: 'advice', title: 'The 💡 line', target: '#coachLine', text: 'The <b>💡 line</b> suggests a good next order and says why, with numbers. <b>Tap it</b> to pick that unit. ✕ turns it off (back on from ☰). Replay this tour from ☰ or How to play.' }
  ];

  const SSHelp = { view, advice, fleetStatus, unitStatus, hqStatus, squareCard, checklist, intents, intentsOf, options, flow, deltas, away, huntersOf, hqThreats, dist, TOUR };
  if (typeof module !== 'undefined' && module.exports) module.exports = SSHelp; else root.SSHelp = SSHelp;
})(typeof window !== 'undefined' ? window : globalThis);
