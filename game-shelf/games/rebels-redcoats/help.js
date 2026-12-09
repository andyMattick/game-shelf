/* Patriots’ Road (was Rebels & Redcoats): the game explains itself. Pure functions over one side's view (RCHelp.view), shared by the UI and
 * the tests. Nothing here changes the state it is given, and nothing reads what that side can't see: the bots' secret
 * personalities, the dice seed (the rolls to come) and the order of the skirmish deck are taken out by view() (the
 * same no-peek rule as the bots). The map, every army and every garrison are open to both sides.
 * - view: the state as one side sees it;
 * - advice: the 💡 "what to do next" line, most useful first, with its numbers;
 * - intents: what a bot side will likely do on its next turn (the engine's own bot, run on what you can see);
 * - armyStatus, townStatus, troopLine, goalLine, recruits: a status line for each thing you own;
 * - moveChecklist, musterChecklist, readyChecklist: why an action is blocked, a tick or a cross with the numbers; each
 *   agrees with RC.check (tests/explain.js);
 * - marchOptions: where a selected army can go, side by side, with what each choice gives and risks;
 * - flowText, away: the words for every gain and loss, and the "while you were away" summary;
 * - TOUR: the steps of the guided first game. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const RC = node ? require('./engine.js') : root.RC;
  const MAP = RC.MAP, TW = MAP.TOWNS, SIDES = RC.SIDES, count = RC.count, KINDS = RC.KINDS;
  const clone = o => JSON.parse(JSON.stringify(o));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const other = s => 1 - s;
  const UNIT1 = { mil: 'militia', cont: 'Continental', fr: 'French', loy: 'loyalist', reg: 'regular', hes: 'Hessian', cav: 'dragoon', art: 'cannon' };
  const UNITN = { mil: 'militia', cont: 'Continentals', fr: 'French', loy: 'loyalists', reg: 'regulars', hes: 'Hessians', cav: 'dragoons', art: 'cannon' };
  const unitName = (k, n) => n === 1 ? UNIT1[k] : UNITN[k];
  const unitsText = u => KINDS.filter(k => u[k]).map(k => `${u[k]} ${unitName(k, u[k])}`).join(', ');
  const genName = g => RC.GENERALS[g].name;
  const armyName = a => a.gen ? `${genName(a.gen)}'s army` : `the ${a.side ? 'British' : 'American'} garrison`;
  const short = a => a.gen ? genName(a.gen) : 'the garrison';
  const dice = a => count(a.u) + (a.gen ? RC.GENERALS[a.gen].dice : 0);
  const troops = (v, side) => v.armies.filter(a => a.alive && a.side === side).reduce((n, a) => n + count(a.u), 0);
  const keysHeld = (v, side) => MAP.KEYS.filter(i => v.ctrl[i] === side).length;
  const troopsAt = (v, i, side) => RC.armiesAt(v, i, side).reduce((n, a) => n + count(a.u), 0);
  const powerAt = (v, i, side) => RC.armiesAt(v, i, side).reduce((s, a) => s + RC.apow(a), 0);
  // a small hash, so the odds are the same every time for the same board (and never use the hidden dice seed)
  const hsh = (...xs) => { let h = 2166136261; for (const x of xs) { h ^= x | 0; h = Math.imul(h, 16777619); } return h | 0; };

  // ---------- what one side may see ----------
  // Everything on the map is public. Hidden: the bots' personalities (revealed when the war ends), the dice seed (the
  // rolls to come) and the order of the skirmish deck.
  function view(st, side) {
    const v = clone(st);
    v.seed = 0; v.botSeed = 0; v.deck = [];
    if (v.phase !== 'over') for (const p of v.players) if (p.id !== side || p.bot) p.persona = null;
    v.viewer = side;
    return v;
  }

  // ---------- roads and distance ----------
  function roadDist(from, to) {
    if (from === to) return 0; const seen = new Map([[from, 0]]), q = [from];
    while (q.length) { const i = q.shift(); for (const n of TW[i].adj) if (!seen.has(n)) { seen.set(n, seen.get(i) + 1); if (n === to) return seen.get(n); q.push(n); } }
    return 99;
  }
  const seaGap = (a, b) => Math.abs(MAP.SEA_IDX[TW[a].port] - MAP.SEA_IDX[TW[b].port]);
  const frenchFleet = v => v.french.joined && v.french.arrive <= v.round;
  const reachOf = a => count(a.u) > 0 && KINDS.every(k => !a.u[k] || RC.UNITS[k].fast) || !count(a.u) ? 2 : 1;

  // ---------- the enemy's next turn: the engine's own bot, on what you can see ----------
  // A copy of the view as it would be at the start of side q's turn (nothing hidden is added; no recruits are guessed).
  function asTurnOf(v, q) {
    const s = clone(v); s.turn = q; s.moves = RC.MOVES; for (const a of s.armies) a.moved = 0; return s;
  }
  // [{ side, army, gen, from, to, sea, path, attack, n, vs, key, skirmish }] what bot side q will likely do next turn.
  // It plays the Steady general: a bot's secret personality may choose otherwise.
  function intentsOf(v, q) {
    const P = v.players[q]; if (!P || !P.bot || v.phase !== 'play' || v.turn === q) return [];
    let s = asTurnOf(v, q); const out = [];
    for (let k = 0; k < 8 && s.phase === 'play'; k++) {
      let a; try { a = RC.botAction(s, q); } catch (e) { break; }
      if (!a || a.t === 'end' || RC.check(s, q, a)) break;
      if (a.t === 'move' || a.t === 'sail') {
        const A = s.armies[a.army], from = A.at, path = a.t === 'move' ? RC.marchTargets(s, A).get(a.to) : null;
        const attack = RC.enemyAt(s, a.to, q), n = count(A.u), vs = troopsAt(s, a.to, other(q));
        let near = null; if (!attack) for (const m of TW[a.to].adj) for (const e of RC.armiesAt(s, m, other(q))) if (count(e.u) && (!near || count(e.u) > count(near.u))) near = e;
        out.push({ side: q, army: A.id, gen: A.gen, from, to: a.to, sea: a.t === 'sail', path: path || [a.to], attack, n, vs, key: !!TW[a.to].key, take: !attack && v.ctrl[a.to] !== q, skirmish: near ? near.id : null });
      }
      try { s = RC.apply(s, q, a); } catch (e) { break; }
    }
    return out;
  }
  function intents(v, me) { return intentsOf(v, other(me)); }
  function intentText(v, it) {
    const who = genName(it.gen), to = TW[it.to].name + (TW[it.to].key ? ' ★' : ''), go = it.sea ? 'sails' : 'marches';
    const what = it.attack ? `${go} on ${to} and attacks: ${it.n} against ${it.vs}` : it.take ? `${go} to ${to} and takes it` : `${go} to ${to}`;
    return `Next ${SIDES[it.side]} turn: ${who} likely ${what}${!it.attack && it.skirmish != null ? ', then a skirmish' : ''}.`;
  }

  // ---------- battle odds (the real rules, many times over, on copies of the view) ----------
  // { win, lose, aLost, dLost } for army id marching or sailing to town `to` now. Seeds come from the board, not the game.
  const oddsMemo = new Map();
  function odds(v, side, id, to, sea, n) {
    n = n || 48; const key = `${v.gid}:${v.v}:${side}:${id}:${to}:${sea ? 1 : 0}:${n}`; if (oddsMemo.has(key)) return oddsMemo.get(key);
    const act = { t: sea ? 'sail' : 'move', army: id, to }; if (RC.check(v, side, act)) return null;
    const base = clone(v); base.turn = side; let win = 0, aLost = 0, dLost = 0;
    for (let k = 0; k < n; k++) {
      const s = clone(base); s.seed = hsh(k, to, id, v.v | 0);
      let r; try { r = RC.apply(s, side, act); } catch (e) { continue; }
      const A = r.armies[id], b = (r.fxq || []).filter(f => f.kind === 'battle').pop();
      if (A.alive && A.at === to) win++;
      if (b) { aLost += b.aLost; dLost += b.dLost; }
    }
    const out = { win: win / n, aLost: aLost / n, dLost: dLost / n };
    oddsMemo.set(key, out); if (oddsMemo.size > 400) oddsMemo.delete(oddsMemo.keys().next().value);
    return out;
  }
  const pct = x => Math.round(x * 100) + '%';

  // ---------- status lines ----------
  // the enemy armies that could reach town i on their next turn (march, or sail for the British), strongest first
  function threatsTo(v, me, i) {
    const s = asTurnOf(v, other(me)), out = [];
    for (const a of s.armies) {
      if (!a.alive || a.side === me || !a.gen || !count(a.u)) continue;
      if (RC.marchTargets(s, a).has(i) || RC.sailTargets(s, a).includes(i)) out.push({ army: a.id, gen: a.gen, n: count(a.u), pow: RC.apow(a), sea: !RC.marchTargets(s, a).has(i) });
    }
    return out.sort((p, q) => q.pow - p.pow);
  }
  // one of your armies: troops, dice, and what could hit it next turn
  function armyStatus(v, me, id) {
    const a = v.armies[id]; if (!a || !a.alive || a.side !== me) return null;
    const n = count(a.u), th = threatsTo(v, me, a.at), here = powerAt(v, a.at, me), big = th[0];
    let level = 'ok', bits = [`${plural(n, 'troop')} of ${RC.MAX_STACK} · ${plural(dice(a), 'die', 'dice')} in battle`];
    if (big && big.pow > here) { level = a.gen === 'washington' ? 'danger' : 'warn'; bits.push(`⚠ ${genName(big.gen)} (${big.n}) can ${big.sea ? 'sail' : 'march'} here next turn`); }
    else if (big) bits.push(`🛡 ${genName(big.gen)} (${big.n}) is in reach, but you are stronger here`);
    else bits.push('no enemy army can reach it next turn');
    return { level, text: bits.join(' · ') };
  }
  // one of your towns
  function townStatus(v, me, i) {
    if (v.ctrl[i] !== me) return null;
    const tw = TW[i], g = troopsAt(v, i, me), th = threatsTo(v, me, i), big = th[0], bits = [];
    if (tw.key) bits.push(`★ key city (${SIDES[me]} hold ${keysHeld(v, me)} of 6)`);
    bits.push(g ? `${plural(g, 'troop')} here` : 'no troops here');
    let level = 'ok';
    if (big && big.pow > powerAt(v, i, me) * (tw.fort ? 1.4 : 1)) { level = tw.key ? 'warn' : 'ok'; bits.push(`⚠ ${genName(big.gen)} (${big.n}) can reach it next turn`); }
    return { level, text: bits.join(' · ') };
  }
  // the recruits each side gets on its next turn, if nothing changes (the engine's reinforce rules)
  function recruits(v, side) {
    const R = v.turn === 0 ? (side === 0 ? v.round + 1 : v.round) : v.round + 1, out = [];
    const held = TW.filter(t => v.ctrl[t.i] === side && !RC.enemyAt(v, t.i, side));
    if (side === 0) {
      const w = v.armies.find(a => a.alive && a.gen === 'washington');
      if (w && R % 2 === 0) out.push({ k: 'cont', n: 1, at: w.at, to: 'washington' });
      const n = Math.min(3, Math.floor(TW.filter(t => v.ctrl[t.i] === 0).length / 6)); if (n) out.push({ k: 'mil', n, spread: true });
    } else {
      if (R % 2 === 1 || R > 8) { const port = ['newyork', 'boston', 'charleston', 'philadelphia', 'savannah', 'quebec'].map(id => MAP.byId[id]).find(i => v.ctrl[i] === 1 && !RC.enemyAt(v, i, 1)); if (port != null) out.push({ k: R % 4 === 1 ? 'mix' : 'reg', n: 2, at: port }); }
      const south = held.filter(t => t.lat < 36.5); if (south.length && R % 2 === 0) out.push({ k: 'loy', n: 1, at: south[0].i });
    }
    const total = out.reduce((s, x) => s + x.n, 0);
    const text = out.length ? out.map(x => x.k === 'cont' ? '+1 Continental for Washington' : x.k === 'mil' ? `+${x.n} militia in your towns` : x.k === 'loy' ? `+1 loyalist at ${TW[x.at].name}` : `+2 ${x.k === 'mix' ? 'regulars and Hessians' : 'regulars'} at ${TW[x.at].name}`).join(', ') : 'no recruits';
    return { round: R, list: out, total, text };
  }
  // your troops, for the counter and its card
  function troopLine(v, me) {
    const mine = v.armies.filter(a => a.alive && a.side === me && count(a.u)), gens = mine.filter(a => a.gen).length, n = troops(v, me), r = recruits(v, me);
    return { n, text: `${plural(n, 'troop')}: ${plural(gens, 'army', 'armies')} and ${plural(mine.length - gens, 'garrison')}. Next season: ${r.text}.`, recruits: r };
  }
  // each side's way to win, with the tracker
  function goalLine(v, side) {
    const capB = RC.BRITISH4.filter(g => v.captured.includes(g)).length, keys = keysHeld(v, 1), left = v.opts.rounds - v.round;
    if (side === 1) return { chip: `★${keys}/4`, n: keys, of: 4, text: `British: hold 4 of the 6 ★ key cities when the war ends (${keys} now, ${plural(left, 'season')} to go), or capture Washington (${v.captured.includes('washington') ? 'captured' : 'still free'}).` };
    return { chip: `⛓${capB}/4`, n: capB, of: 4, text: `Patriots: capture all four British generals (${capB} of 4 so far), or hold out: keep the British under 4 ★ key cities (they hold ${keys}) for ${plural(left, 'more season')}.` };
  }

  // ---------- checklists: why an action is blocked ----------
  function done(items) { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; }
  function maker() { const items = []; const add = (key, ok, yes, no) => items.push({ key, ok: !!ok, text: ok ? '✓ ' + yes : '✗ ' + (no == null ? yes : no) }); return { items, add }; }
  // the steps every move shares; returns the army if all of them are fine
  function baseItems(v, side, id, add) {
    const play = v.phase === 'play'; add('play', play, 'the war goes on', 'the war is over');
    const turn = play && v.turn === side; add('turn', turn, 'your turn', `the ${SIDES[v.turn]}'s turn: wait for yours`);
    const a = v.armies[id], yours = !!a && a.alive && a.side === side;
    add('army', yours, yours ? armyName(a) : 'an army', 'one of your armies');
    if (!yours) return null;
    add('gen', !!a.gen, `led by ${a.gen ? genName(a.gen) : ''}`, 'a general to lead it (a garrison holds its town: muster it into an army)');
    if (!a.gen) return null;
    add('moves', v.moves > 0, `${v.moves} of ${RC.MOVES} moves left`, `0 of ${RC.MOVES} moves left this turn`);
    add('fresh', !a.moved, 'has not moved this turn', 'it has already moved this turn');
    return turn && v.moves > 0 && !a.moved ? a : null;
  }
  // a = { t: 'move' | 'sail', army, to }
  function moveChecklist(v, side, a) {
    const { items, add } = maker(), A = baseItems(v, side, a.army, add), to = a.to;
    if (!A) return done(items);
    const name = TW[to] ? TW[to].name : 'there';
    if (a.t === 'sail') {
      add('navy', A.side === 1, 'the Royal Navy carries it', 'only the British sail: the Royal Navy carries their armies');
      if (A.side !== 1) return done(items);
      add('port', !!TW[A.at].port, `at a port (${TW[A.at].name})`, `at a port (${TW[A.at].name} has none)`);
      add('troops', count(A.u) > 0, `${plural(count(A.u), 'troop')} to carry`, 'troops to carry (a general alone rides)');
      if (!TW[A.at].port || !count(A.u)) return done(items);
      add('dest', !!(TW[to] && TW[to].port && to !== A.at), `${name} is a port`, to === A.at ? 'another port' : `${name} is not a port`);
      if (!(TW[to] && TW[to].port && to !== A.at)) return done(items);
      const gap = seaGap(A.at, to); add('range', gap <= 2, `${plural(gap, 'sea zone')} away (2 at most)`, `${plural(gap, 'sea zone')} away (2 at most)`);
      const fl = frenchFleet(v) && (TW[to].port === v.french.fleet || TW[A.at].port === v.french.fleet);
      add('french', !fl, 'no French fleet in the way', 'the French fleet holds the Chesapeake: no British sailing there');
      return done(items);
    }
    const reach = reachOf(A), d = roadDist(A.at, to), inReach = RC.marchTargets(v, A).has(to);
    const how = reach === 2 ? (count(A.u) ? 'dragoons alone march 2' : 'a general alone rides 2') : 'it marches 1 road a move';
    if (to === A.at) add('reach', false, '', `a town it isn't in (it is at ${name})`);
    else if (inReach || d > reach) add('reach', inReach, `${name} is ${plural(d, 'road')} away (${how})`, `${name} is ${d >= 99 ? 'not on the roads' : plural(d, 'road') + ' away'} (${how})`);
    else { // close enough, but the enemy stands on the way
      const block = (TW[A.at].adj.find(n => TW[n].adj.includes(to) && RC.enemyAt(v, n, side)));
      add('reach', false, '', block != null ? `the road is clear (the enemy at ${TW[block].name} blocks it)` : `a clear road to ${name}`);
    }
    return done(items);
  }
  // giving army `id` one more unit of kind k from the town's pool (it must be led by a general: garrisons don't muster)
  function musterChecklist(v, side, at, id, k, plan) {
    const { items, add } = maker();
    const play = v.phase === 'play'; add('play', play, 'the war goes on', 'the war is over');
    add('turn', play && v.turn === side, 'your turn', `the ${SIDES[v.turn]}'s turn: wait for yours`);
    const here = RC.armiesAt(v, at, side), A = v.armies[id];
    add('here', !!A && A.alive && A.side === side && A.at === at, `${A && A.gen ? genName(A.gen) : 'an army'} is at ${TW[at].name}`, `that army is at ${TW[at].name}`);
    if (!A || !A.alive || A.at !== at || A.side !== side) return done(items);
    // plan: the armies' troops as the muster sheet has them now (by army id); the rest of the town is the garrison's pool
    const tot = RC.unitsAt(v, at, side), u = id => (plan && plan[id]) || v.armies[id].u;
    const spare = (tot[k] || 0) - here.filter(x => x.gen).reduce((s2, x) => s2 + (u(x.id)[k] || 0), 0);
    add('pool', spare > 0, `${spare} ${unitName(k, spare)} free in ${TW[at].name}`, `no ${UNITN[k]} free in ${TW[at].name}`);
    const n = count(u(id)); add('room', n < RC.MAX_STACK, `room for ${RC.MAX_STACK - n} more (${n} of ${RC.MAX_STACK})`, `room: ${n} of ${RC.MAX_STACK}, the most an army holds`);
    add('fresh', !A.moved, 'has not marched this turn', 'it marched this turn: troops join it next turn');
    return done(items);
  }
  // the "Next army" button: is there any army left that can move?
  function readyChecklist(v, side) {
    const { items, add } = maker();
    const play = v.phase === 'play'; add('play', play, 'the war goes on', 'the war is over');
    add('turn', play && v.turn === side, 'your turn', `the ${SIDES[v.turn]}'s turn: wait for yours`);
    add('moves', v.moves > 0, `${v.moves} of ${RC.MOVES} moves left`, `0 of ${RC.MOVES} moves left: tap End turn`);
    const gens = v.armies.filter(a => a.alive && a.side === side && a.gen), fresh = gens.filter(a => !a.moved);
    add('fresh', fresh.length > 0, `${plural(fresh.length, 'army', 'armies')} still to move`, `every army has moved (${gens.length} of ${gens.length})`);
    const can = fresh.filter(a => RC.marchTargets(v, a).size || RC.sailTargets(v, a).length);
    if (fresh.length) add('road', can.length > 0, `${plural(can.length, 'army', 'armies')} with somewhere to go`, 'somewhere to go: every road out is blocked');
    return done(items);
  }

  // ---------- choices side by side ----------
  // where army id can go now: [{ to, sea, attack, take, key, odds, vs, skirmish, kind, text, score }]
  function marchOptions(v, side, id) {
    const A = v.armies[id]; if (!A || !A.alive || A.side !== side || !A.gen || A.moved || v.moves <= 0 || v.turn !== side) return [];
    const opts = [...RC.marchTargets(v, A).keys()].map(to => ({ to, sea: false })).concat(RC.sailTargets(v, A).filter(to => !RC.marchTargets(v, A).has(to)).map(to => ({ to, sea: true })));
    const out = [];
    for (const o of opts) {
      const tw = TW[o.to], attack = RC.enemyAt(v, o.to, side), key = !!tw.key, take = !attack && v.ctrl[o.to] !== side;
      const r = { to: o.to, sea: o.sea, attack, take, key, n: count(A.u) };
      if (attack) { r.vs = troopsAt(v, o.to, other(side)); r.odds = odds(v, side, id, o.to, o.sea); }
      else { let near = null; for (const m of tw.adj) for (const e of RC.armiesAt(v, m, other(side))) if (count(e.u) && (!near || count(e.u) > count(near.u))) near = e; if (near) r.skirmish = { army: near.id, n: count(near.u), name: short(near) }; }
      const nm = tw.name + (key ? ' ★' : '') + (tw.fort && attack ? ' (fort)' : '');
      if (attack) { r.kind = 'attack'; r.text = `⚔ ${nm}: ${r.n} vs ${r.vs}, ~${pct(r.odds ? r.odds.win : 0)} to win`; r.score = 50 + (r.odds ? r.odds.win : 0) * 40 + (key ? 10 : 0); }
      else if (take) { r.kind = 'take'; r.text = `🚩 ${nm}: take it${key ? ` (★${keysHeld(v, side) + 1} of 6)` : ''}${r.skirmish ? `, skirmish with ${r.skirmish.name} (${r.skirmish.n})` : ''}`; r.score = (key ? 45 : 25) - (r.skirmish ? 5 : 0); }
      else { r.kind = o.sea ? 'sail' : 'march'; r.text = `${o.sea ? '⛵' : '➜'} ${nm}${r.skirmish ? `: skirmish with ${r.skirmish.name} (${r.skirmish.n})` : ''}`; r.score = 10 + (r.skirmish ? 2 : 0); }
      if (o.sea) r.text = r.text.replace(/^(⚔|🚩|➜)/, m => m + '⛵');
      out.push(r);
    }
    return out.sort((p, q) => q.score - p.score);
  }

  // ---------- the advice line ----------
  // [{ pri, k, text, army?, at?, to?, sea?, tab? }] most useful first. opts.intents: the intents if already worked out.
  function advice(v, me, opts) {
    const out = [], add = (pri, k, text, o) => out.push(Object.assign({ pri, k, text }, o || {}));
    if (v.phase !== 'play' || !v.players[me]) return out;
    const foe = other(me), F = SIDES[foe];
    if (v.turn !== me) { add(30, 'wait', `${v.players[foe].name} is moving the ${F}. Hover or tap any army for its card.`); return out; }
    // quiet turns: the weaker side gives up at 10
    if (v.quiet >= 5) {
      const s0 = troops(v, 0), s1 = troops(v, 1), weak = s0 < s1 ? 0 : 1, mineN = troops(v, me), theirN = troops(v, foe);
      if (weak === me) add(92, 'quiet', `⏳ ${v.quiet} of ${RC.QUIET} turns without a fight. At ${RC.QUIET} the weaker side gives up: you (${mineN} troops to ${theirN}). Attack, or end a march next to them.`);
      else add(35, 'quiet', `⏳ ${v.quiet} of ${RC.QUIET} quiet turns. At ${RC.QUIET} the ${F} give up: they are weaker (${theirN} troops to your ${mineN}).`);
    }
    // what the enemy bot will likely do to you next turn
    const ints = (opts && opts.intents) || intents(v, me);
    for (const it of ints) {
      if (!it.attack) continue;
      const here = RC.armiesAt(v, it.to, me), wash = here.some(a => a.gen === 'washington');
      const pri = wash ? 96 : TW[it.to].key ? 86 : 70, what = wash ? 'Washington' : TW[it.to].name + (TW[it.to].key ? ' ★' : '');
      add(pri, 'threat', `⚠ ${genName(it.gen)} will likely attack ${what} next turn: ${it.n} against your ${it.vs}. ${wash ? 'Pull Washington back, or muster more troops to him.' : 'Muster more troops there, or pull back.'}`, { at: it.to, army: it.army, intent: it });
    }
    // Washington is the Patriots' life: warn when an enemy army stronger than him could reach him, even if the bot's
    // likely plan goes elsewhere (its secret personality may be bolder)
    const W = v.armies.find(a => a.alive && a.side === me && a.gen === 'washington');
    if (W && !out.some(x => x.k === 'threat' && x.at === W.at)) {
      const th = threatsTo(v, me, W.at)[0], here = powerAt(v, W.at, me);
      if (th && th.pow > here) add(90, 'danger', `⚠ ${genName(th.gen)} (${th.n}) can reach Washington at ${TW[W.at].name} next turn, against your ${troopsAt(v, W.at, me)}. Pull him back, or muster more troops to him.`, { at: W.at, army: W.id, foe: th.army });
    }
    // your best move, by the engine's own bot reading this view
    let a = null; try { a = RC.botAction(v, me); } catch (e) { a = null; }
    if (a && a.t === 'muster') {
      const gains = Object.keys(a.armies).map(id => { const A = v.armies[id], d = count(a.armies[id]) - count(A.u); return { A, d, n: count(a.armies[id]) }; }).filter(g => g.d > 0);
      const g = gains[0]; if (g) add(76, 'muster', `Muster at ${TW[a.at].name}: ${short(g.A)} picks up ${plural(g.d, 'more troop')} from the garrison (${g.n} of ${RC.MAX_STACK}). More troops roll more dice.`, { tab: 'muster', at: a.at, army: g.A.id });
    } else if (a && (a.t === 'move' || a.t === 'sail')) {
      const A = v.armies[a.army], tw = TW[a.to], sea = a.t === 'sail', attack = RC.enemyAt(v, a.to, me);
      const o = { army: A.id, to: a.to, sea };
      if (attack) {
        const od = odds(v, me, A.id, a.to, sea), vs = troopsAt(v, a.to, foe);
        add(80, 'attack', `Attack ${tw.name}${tw.key ? ' ★' : ''} with ${armyName(A)}: ${count(A.u)} against ${vs}${tw.fort ? ' in a fort' : ''}, about ${pct(od ? od.win : 0)} to win.`, o);
      } else if (tw.key && v.ctrl[a.to] !== me) add(78, 'take', `${tw.name} ★ is open: ${sea ? 'sail' : 'march'} ${armyName(A)} in and take it (★${keysHeld(v, me) + 1} of 6).`, o);
      else if (sea) add(72, 'sail', `Sail ${armyName(A)} from ${TW[A.at].name} to ${tw.name}: the Royal Navy carries it up to 2 sea zones in one move.`, o);
      else if (v.ctrl[a.to] !== me) add(66, 'take', `March ${armyName(A)} to ${tw.name} and take it for the ${SIDES[me]}.`, o);
      else {
        let near = null; for (const m of tw.adj) for (const e of RC.armiesAt(v, m, foe)) if (count(e.u) && (!near || count(e.u) > count(near.u))) near = e;
        add(60, 'march', near ? `March ${armyName(A)} to ${tw.name}: next to ${short(near)} (${count(near.u)}), a skirmish card is drawn.` : `March ${armyName(A)} to ${tw.name}, closer to the enemy.`, o);
      }
    } else if (v.moves > 0) add(45, 'hold', `Nothing worth the risk this turn. Tap End turn to hold your ground, or tap an army to see where it can go.`, { tab: 'end' });
    if (v.moves <= 0) add(74, 'end', `Both moves used: tap End turn. Next season: ${recruits(v, me).text}.`, { tab: 'end' });
    return out.sort((x, y) => y.pri - x.pri);
  }

  // ---------- gains and losses, in words ----------
  // the words for one effect, from the side of `me` (null when it says nothing to you). v: the state after it.
  function flowText(e, v, me) {
    if (e.kind === 'reinforce') {
      // grouped by kind: "1 Continental joins Washington (army 8); 3 militia rise in Albany, Boston and Charleston"
      const n = e.adds.reduce((s, x) => s + x.n, 0), parts = [];
      for (const k of KINDS) {
        const xs = e.adds.filter(x => x.k === k); if (!xs.length) continue; const m = xs.reduce((s, x) => s + x.n, 0);
        const lead = xs.length === 1 && v.armies[xs[0].army] && v.armies[xs[0].army].gen ? v.armies[xs[0].army] : null;
        const towns = [...new Set(xs.map(x => TW[x.at].name))], list = towns.length > 1 ? towns.slice(0, -1).join(', ') + ' and ' + towns[towns.length - 1] : towns[0];
        if (lead) parts.push(`${m} ${unitName(k, m)} ${m === 1 ? 'joins' : 'join'} ${genName(lead.gen)} (army ${count(lead.u)})`);
        else parts.push(`${m} ${unitName(k, m)} ${k === 'mil' || k === 'loy' ? (m === 1 && k === 'loy' ? 'rises' : 'rise') + ' in' : 'land at'} ${list}`);
      }
      if (e.side === me) return { gain: true, n, text: `+${plural(n, 'recruit')}: ${parts.join('; ')}. You have ${troops(v, me)} troops.` };
      return { gain: false, n, text: `The ${SIDES[e.side]} gain ${plural(n, 'recruit')}: ${parts.join('; ')}.`, them: true };
    }
    if (e.kind === 'flag') {
      const tw = TW[e.at]; if (!tw.key) return e.side === me ? { gain: true, quiet: true, text: `🚩 ${tw.name} is yours` } : null;
      return e.side === me ? { gain: true, text: `🚩 ${tw.name} ★ is yours: the ${SIDES[me]} hold ${keysHeld(v, me)} of 6 key cities` } : { gain: false, text: `🏳 The ${SIDES[e.side]} took ${tw.name} ★: they hold ${keysHeld(v, e.side)} of 6`, them: true };
    }
    if (e.kind === 'arrive') { const A = v.armies[e.army]; return { gain: e.side === me, text: `${e.side === me ? '+' : ''}${A ? genName(A.gen) : 'A general'} lands at ${TW[e.at].name} with ${plural(e.n || (A ? count(A.u) : 0), 'troop')}`, them: e.side !== me }; }
    if (e.kind === 'battle') {
      const mineAtt = e.side === me, won = (e.result === 'attacker') === mineAtt;
      const lost = mineAtt ? e.aLost : e.dLost, took = mineAtt ? e.dLost : e.aLost;
      return { gain: won, text: `⚔ Battle of ${TW[e.at].name}: ${won ? (mineAtt ? 'you win the field' : 'you hold') : (mineAtt ? 'they hold' : 'they win the field')}. You lost ${lost | 0}, they lost ${took | 0}.` };
    }
    if (e.kind === 'destroyed') { const A = v.armies[e.army]; if (!A || !A.gen) return null; return A.side === me ? { gain: false, text: `⛓ ${genName(A.gen)} is captured` } : { gain: true, text: `⛓ ${genName(A.gen)} is captured!${A.side === 1 ? ` (${RC.BRITISH4.filter(g => v.captured.includes(g)).length} of 4 British generals)` : ''}` }; }
    if (e.kind === 'card') { const M = v.armies[e.mover], S = v.armies[e.stood]; return { gain: null, text: `🃏 ${e.title} near ${TW[e.at].name}: ${e.text}${M && S ? ` (${short(M)} ${M.alive ? count(M.u) : 0}, ${short(S)} ${S.alive ? count(S.u) : 0})` : ''}` }; }
    if (e.kind === 'france') return { gain: me === 0, text: '🇫🇷 France enters the war: Lafayette and a fleet arrive in two seasons' };
    return null;
  }
  // "while you were away": the other side's turn, summed up; the most important first
  function away(fxs, v, me) {
    const L = [], foe = other(me);
    for (const e of fxs) {
      if (e.kind === 'battle') { const f = flowText(e, v, me); L.push([10, f.text]); }
      else if (e.kind === 'flag' && e.side === foe && v.ctrl[e.at] !== me) L.push([TW[e.at].key ? 9 : 5, `🏳 The ${SIDES[foe]} took ${TW[e.at].name}${TW[e.at].key ? ' ★' : ''}`]);
      else if (e.kind === 'destroyed') { const A = v.armies[e.army]; if (A && A.gen) L.push([11, A.side === me ? `⛓ ${genName(A.gen)} was captured` : `⛓ ${genName(A.gen)} was captured!`]); }
      else if (e.kind === 'card') { const f = flowText(e, v, me); if (f) L.push([6, f.text]); }
      else if (e.kind === 'march' || e.kind === 'sail') { const A = v.armies[e.army]; const to = e.kind === 'sail' ? e.to : e.path[e.path.length - 1]; if (A && A.side === foe && A.gen) L.push([4, `${e.kind === 'sail' ? '⛵' : '➜'} ${genName(A.gen)} ${e.kind === 'sail' ? 'sailed' : 'marched'} to ${TW[to].name}`]); }
      else if (e.kind === 'reinforce') { const f = flowText(e, v, me); if (f) L.push([e.side === me ? 7 : 3, f.text]); }
      else if (e.kind === 'arrive' || e.kind === 'france') { const f = flowText(e, v, me); if (f) L.push([8, f.text]); }
    }
    return L.sort((a, b) => b[0] - a[0]).map(x => x[1]).slice(0, 6);
  }

  // ---------- the guided first game ----------
  // coach cards on the real board, in the order of a first turn. target: the CSS selector to highlight (the first one on
  // screen); fly: 'main' (your main army) or a town id to bring into view; wait: 'act' moves on when you march.
  const TOUR = [
    { id: 'goal', title: 'How to win', target: '#goalStat', text: 'The <b>British</b> win by capturing <b>Washington</b>, or by holding 4 of the 6 ★ key cities when the war ends. The <b>Patriots</b> win by capturing all four British generals, or by holding out. This tracker shows your side\'s count.' },
    { id: 'armies', title: 'Your armies', target: '#coachSpot', fly: 'main', text: 'An <b>army</b> is a stack of up to 12 troops led by a <b>general</b>, under its flag. The badge shows how many. <b>Garrisons</b> hold towns but can\'t march. Hover or tap any army for its card.' },
    { id: 'march', title: 'Two moves a turn', target: '#panel .mopts, #hint', wait: 'act', text: 'Tap one of your armies: gold rings show where it can march (one road), and the choices are listed below, side by side. Tap one. <b>Try it now.</b>' },
    { id: 'battle', title: 'Battles', target: '#hint', text: 'March into an enemy town and you fight with dice. Regulars and Continentals hit on 5 or 6, militia on 6, cannon on 4 to 6 at first. <b>Forts</b> help the defender. After 3 rounds the side with fewer troops falls back.' },
    { id: 'skirmish', title: 'Skirmish cards', target: '#hint', text: 'End a march <b>next to</b> an enemy army and a skirmish card is drawn: an ambush, a picket clash, a retreat, a quiet front, or a major battle. The choices list says when a march would draw one.' },
    { id: 'muster', title: 'Muster', target: '#coachSpot', fly: 'main', text: 'New troops wait in the town <b>garrison</b>. Tap the town (or ⚙️ Muster) to move them into a general\'s army, up to 12. More troops roll more dice. An army that has marched can\'t pick up troops until next turn.' },
    { id: 'navy', title: 'The Royal Navy', target: '#coachSpot', fly: 'newyork', text: 'The British can <b>sail</b> an army from a port to another port up to 2 sea zones away, in one move (blue rings). When France joins, its fleet closes the Chesapeake to them.' },
    { id: 'recruits', title: 'Recruits and France', target: '#troopStat', text: 'Each season brings recruits: Continentals join Washington, militia rise in American towns, regiments land at British ports. This counter ticks up when they arrive. France joins after a British general is captured, or in 1778.' },
    { id: 'help', title: 'Help as you play', target: '#coachLine', text: 'The 💡 line suggests a move and why, with the numbers. Tap it to see where. Hover or tap an enemy army: its card says what it will likely do <b>next turn</b>. Ten turns without a fight and the weaker side gives up. Replay this tour from ☰.' }
  ];

  const RCHelp = { view, roadDist, asTurnOf, intents, intentsOf, intentText, odds, threatsTo, armyStatus, townStatus, recruits, troopLine, goalLine,
    moveChecklist, musterChecklist, readyChecklist, marchOptions, advice, flowText, away, TOUR, unitsText, unitName, armyName, troops, keysHeld, clearCache: () => oddsMemo.clear() };
  if (node) module.exports = RCHelp; else root.RCHelp = RCHelp;
})(typeof window !== 'undefined' ? window : globalThis);
