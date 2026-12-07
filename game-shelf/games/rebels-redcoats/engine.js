/* Patriots’ Road (was Rebels & Redcoats): the rules. The whole War of Independence on one map, with armies as stacks.
 * Pure: newGame(opts) -> state; check(st, side, act) -> error|null; apply(st, side, act) -> new state.
 * Each turn a side makes two moves (an army marches a road, or a British army sails between ports).
 * Marching into an enemy town starts a battle (dice). Ending a move next to the enemy starts a skirmish: draw a card.
 * The British win by capturing Washington, or by holding 4 of the 6 key cities when the war ends.
 * The Patriots win by capturing all four British generals, or by holding out. Ten turns without a fight and the
 * weaker side gives up. */
(function (root) {
  'use strict';
  const MAP = root.RCMap || (typeof require !== 'undefined' ? require('./map.js') : null);
  const TW = MAP.TOWNS;
  const SIDES = ['Patriots', 'British'];
  // units: who fields them, what they hit on, and the order they're lost in (low first)
  const UNITS = {
    mil: { side: 0, name: 'Militia', hit: 6, lose: 0 }, cont: { side: 0, name: 'Continentals', hit: 5, lose: 2 }, fr: { side: 0, name: 'French', hit: 5, lose: 2 },
    loy: { side: 1, name: 'Loyalists', hit: 6, lose: 0 }, reg: { side: 1, name: 'Regulars', hit: 5, lose: 2 }, hes: { side: 1, name: 'Hessians', hit: 5, lose: 2 },
    cav: { side: -1, name: 'Dragoons', hit: 5, lose: 1, fast: true }, art: { side: -1, name: 'Cannon', hit: 4, lose: 3, guns: true }
  };
  const KINDS = Object.keys(UNITS);
  const MAX_STACK = 12, ROUNDS = 30, MOVES = 2, QUIET = 10;
  const GENERALS = {
    washington: { side: 0, name: 'Washington', main: true, dice: 2 }, greene: { side: 0, name: 'Greene', dice: 1 }, arnold: { side: 0, name: 'Arnold', dice: 1 },
    gates: { side: 0, name: 'Gates', dice: 1 }, lafayette: { side: 0, name: 'Lafayette', dice: 1 },
    howe: { side: 1, name: 'Howe', dice: 1 }, clinton: { side: 1, name: 'Clinton', dice: 1 }, burgoyne: { side: 1, name: 'Burgoyne', dice: 1 }, cornwallis: { side: 1, name: 'Cornwallis', dice: 1 }
  };
  const BRITISH4 = ['howe', 'clinton', 'burgoyne', 'cornwallis'];
  // the skirmish deck: m = the side that moved, s = the side that stood
  const CARDS = [
    ['both', 'Picket clash', 'Both sides lose a unit.', 3], ['m1', 'Ambush!', 'The marching army loses a unit.', 3], ['s1', 'Surprise attack!', 'The army that stood loses a unit.', 3],
    ['mback', 'Outflanked', 'The marching army falls back.', 2], ['sback', 'Driven off', 'The army that stood falls back.', 2], ['battle', 'Major battle!', 'The armies fight it out with dice.', 4],
    ['desert', 'Desertion', 'The side with more militia or loyalists loses one of them.', 1], ['quiet', 'Quiet front', 'Scouts watch each other. Nothing happens.', 2]
  ];
  const PERSONAS = {
    bold: { name: 'Bold', blurb: 'Seeks battle and goes for the enemy commander.', aggr: 1.5, care: 0.7 },
    steady: { name: 'Steady', blurb: 'Takes cities methodically and keeps its armies together.', aggr: 1.0, care: 1.0 },
    fabian: { name: 'Fabian', blurb: 'Avoids big battles, raids weak spots, and wears you down.', aggr: 0.6, care: 1.5 },
    naval: { name: 'Raider', blurb: 'Uses the roads and the sea to strike where you aren\'t.', aggr: 1.1, care: 0.9, raid: true }
  };
  const PERSONA_KEYS = Object.keys(PERSONAS);

  const clone = o => JSON.parse(JSON.stringify(o));
  function rand(st) { let t = (st.seed = (st.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const d6 = st => 1 + Math.floor(rand(st) * 6);
  // the bots' own random stream: made once from the seed at the start, never drawn by the dice, so a bot's choice doesn't
  // depend on the dice still to come (no peeking) and a bot never changes the state. Old saves without it use 0.
  const fmix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h | 0; };
  const botSeed = st => st.botSeed | 0;
  const T = id => MAP.byId[id];
  const count = u => KINDS.reduce((s, k) => s + (u[k] || 0), 0);
  const other = s => 1 - s;

  function newGame(opts) {
    opts = opts || {};
    const st = { v: 0, seed: (opts.seed != null ? opts.seed : Math.random() * 2 ** 31) | 0, phase: 'play', turn: 0, round: 1, moves: MOVES, quiet: 0,
      players: [], armies: [], ctrl: TW.map(() => -1), deck: [], french: { joined: false, arrive: null, fleet: 'ch' }, captured: [], log: [], fx: { seq: 0 }, fxq: [], winner: null, reason: '',
      opts: Object.assign({ rounds: ROUNDS }, opts.options || {}) };
    st.gid = st.seed; st.botSeed = fmix(st.seed ^ 0x9E3779B9);
    (opts.players || []).slice(0, 2).forEach((p, i) => st.players.push({ id: i, name: String(p.name || SIDES[i]).slice(0, 20), cid: p.cid || null, bot: !!p.bot, persona: p.bot && PERSONAS[p.persona] ? p.persona : null }));
    if (st.players.length !== 2) throw new Error('Two sides needed.');
    const bag = PERSONA_KEYS.slice(); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    st.players.forEach(p => { if (p.bot && !p.persona) p.persona = bag.shift(); });
    // 1775
    army(st, 1, 'howe', 'boston', { reg: 6, art: 1 });
    army(st, 1, 'clinton', 'newyork', { reg: 4, hes: 1, cav: 1 });
    army(st, 1, 'burgoyne', 'quebec', { reg: 4, hes: 2, art: 1 });
    army(st, 1, null, 'savannah', { loy: 2 });
    army(st, 1, null, 'oswego', { loy: 1 });
    army(st, 0, 'washington', 'worcester', { cont: 4, mil: 2, art: 1 });
    army(st, 0, 'greene', 'philadelphia', { cont: 2, mil: 2 });
    army(st, 0, 'arnold', 'ticonderoga', { cont: 1, mil: 2 });
    army(st, 0, 'gates', 'albany', { mil: 2, cont: 1 });
    army(st, 0, null, 'charleston', { mil: 2 });
    army(st, 0, null, 'westpoint', { mil: 1 });
    army(st, 0, null, 'williamsburg', { mil: 1 });
    for (const a of st.armies) st.ctrl[a.at] = a.side;
    for (const t of TW) if (st.ctrl[t.i] < 0) st.ctrl[t.i] = t.lat < 41.0 && t.lat > 33.0 ? 0 : t.lat >= 45 ? 1 : 0;
    st.ctrl[T('montreal')] = 1;
    shuffle(st);
    log(st, '1775. The shot heard round the world has been fired. Howe holds Boston, Clinton New York and Burgoyne Quebec; Washington gathers the Continental Army.', null, true);
    startTurn(st);
    return st;
  }
  function army(st, side, gen, at, u) { const a = { id: st.armies.length, side, gen, at: typeof at === 'number' ? at : T(at), u: Object.assign({}, u), moved: 0, alive: true }; st.armies.push(a); return a; }
  function shuffle(st) { st.deck = []; CARDS.forEach(([k, , , n]) => { for (let i = 0; i < n; i++) st.deck.push(k); }); for (let i = st.deck.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [st.deck[i], st.deck[j]] = [st.deck[j], st.deck[i]]; } }
  function log(st, t, who, big) { st.log.push({ t, who: who == null ? null : who, r: st.round, big: !!big }); if (st.log.length > 90) st.log.shift(); }
  function fx(st, kind, data) { st.fx = Object.assign({ seq: (st.fx.seq || 0) + 1, kind }, data || {}); st.fxq = (st.fxq || []).concat([st.fx]).slice(-40); }
  const year = r => 1775 + Math.floor((r - 1) / 4);
  const SEASON = ['Spring', 'Summer', 'Autumn', 'Winter'];
  const when = r => `${SEASON[(r - 1) % 4]} ${year(r)}`;
  const armiesAt = (st, i, side) => st.armies.filter(a => a.alive && a.at === i && (side == null || a.side === side));
  const unitsAt = (st, i, side) => { const u = {}; for (const a of armiesAt(st, i, side)) for (const k of KINDS) u[k] = (u[k] || 0) + (a.u[k] || 0); return u; };
  const enemyAt = (st, i, side) => armiesAt(st, i, other(side)).some(a => count(a.u) > 0 || a.gen);
  const genName = a => a.gen ? GENERALS[a.gen].name : 'a garrison';
  const armyName = a => a.gen ? `${GENERALS[a.gen].name}'s army` : `the ${SIDES[a.side] === 'Patriots' ? 'American' : 'British'} garrison`;

  // ---------- movement ----------
  const fast = a => count(a.u) > 0 && KINDS.every(k => !a.u[k] || UNITS[k].fast);
  function marchTargets(st, a) {
    const out = new Map(); if (!a || !a.alive || !a.gen || a.moved) return out;
    const reach = fast(a) || !count(a.u) ? 2 : 1;
    const q = [[a.at, []]], seen = new Set([a.at]);
    while (q.length) {
      const [i, path] = q.shift(); if (path.length >= reach) continue;
      if (i !== a.at && enemyAt(st, i, a.side)) continue;
      for (const n of TW[i].adj) { if (seen.has(n)) continue; seen.add(n); const p = path.concat([n]); out.set(n, p); if (!enemyAt(st, n, a.side)) q.push([n, p]); }
    }
    return out;
  }
  function sailTargets(st, a) {
    const out = []; if (!a || !a.alive || !a.gen || a.moved || a.side !== 1 || !TW[a.at].port || !count(a.u)) return out;
    const z0 = MAP.SEA_IDX[TW[a.at].port];
    for (const t of TW) if (t.port && t.i !== a.at) { const z = MAP.SEA_IDX[t.port]; if (Math.abs(z - z0) > 2) continue; if (st.french.joined && st.french.arrive <= st.round && (t.port === st.french.fleet || TW[a.at].port === st.french.fleet)) continue; out.push(t.i); }
    return out;
  }

  // ---------- rules check ----------
  function check(st, side, a) {
    if (!a || !a.t) return 'Unknown action.';
    if (st.phase !== 'play') return 'The war is over.';
    if (a.t === 'resign') return null;
    if (st.turn !== side) return 'Not your turn.';
    if (a.t === 'end') return null;
    if (a.t === 'muster') {
      const at = a.at, mine = armiesAt(st, at, side); if (!mine.length) return 'You have no troops there.';
      const tot = unitsAt(st, at, side), sum = {};
      const plan = a.armies || {};
      for (const id of Object.keys(plan)) { const ar = st.armies[id]; if (!ar || !ar.alive || ar.at !== at || ar.side !== side) return 'That army isn\'t there.'; const n = count(plan[id]); if (n > MAX_STACK) return `An army can hold ${MAX_STACK} units at most.`; for (const k of KINDS) { if ((plan[id][k] | 0) < 0) return 'Bad numbers.'; sum[k] = (sum[k] || 0) + (plan[id][k] | 0); } if (ar.moved && n > count(ar.u)) return 'An army that has marched can\'t pick up troops this turn.'; }
      for (const k of KINDS) if ((sum[k] || 0) > (tot[k] || 0)) return 'Not that many troops there.';
      return null;
    }
    const ar = st.armies[a.army];
    if (!ar || !ar.alive || ar.side !== side) return 'Pick one of your armies.';
    if (!ar.gen) return 'Garrisons hold their town. A general must lead troops out.';
    if (st.moves <= 0) return 'No moves left this turn.';
    if (ar.moved) return 'That army has already moved this turn.';
    if (a.t === 'move') return marchTargets(st, ar).has(a.to) ? null : 'That army can\'t get there this turn.';
    if (a.t === 'sail') return sailTargets(st, ar).includes(a.to) ? null : ar.side !== 1 ? 'Only the Royal Navy carries armies by sea.' : 'The fleet can\'t carry it there.';
    return 'Unknown action.';
  }
  const isLegal = (st, side, a) => !check(st, side, a);

  // ---------- apply ----------
  function apply(state, side, act) {
    const err = check(state, side, act); if (err) throw new Error(err);
    const st = clone(state); st.v++;
    if (act.t === 'resign') { finish(st, other(side), `The ${SIDES[side]} sue for peace.`); return st; }
    if (act.t === 'end') { endTurn(st); return st; }
    if (act.t === 'muster') { muster(st, side, act.at, act.armies || {}); return st; }
    const a = st.armies[act.army], from = a.at, path0 = act.t === 'move' ? marchTargets(st, a).get(act.to) : null;
    st.moves--; a.moved = 1;
    let fought = false;
    if (act.t === 'sail') {
      a.at = act.to; fx(st, 'sail', { army: a.id, from, to: act.to });
      log(st, `${armyName(a)} sails from ${TW[from].name} to ${TW[act.to].name}.`, side);
      if (enemyAt(st, a.at, side)) { battle(st, a, from, true); fought = true; }
    } else {
      const path = path0;
      a.at = act.to; fx(st, 'march', { army: a.id, from, path });
      log(st, `${armyName(a)} marches to ${TW[act.to].name}.`, side);
      if (enemyAt(st, a.at, side)) { battle(st, a, path.length > 1 ? path[path.length - 2] : from, false); fought = true; }
    }
    if (a.alive && st.phase === 'play') {
      if (!enemyAt(st, a.at, side)) take(st, a.at, side);
      // ending next to the enemy: a skirmish with the strongest army there
      if (!fought) {
        let foe = null; for (const n of TW[a.at].adj) for (const e of armiesAt(st, n, other(side))) if (count(e.u) && (!foe || count(e.u) > count(foe.u))) foe = e;
        if (foe) { skirmish(st, a, foe); fought = true; }
      }
    }
    if (fought) st.quiet = 0;
    checkWin(st);
    return st;
  }
  function take(st, i, side) { if (st.ctrl[i] !== side) { st.ctrl[i] = side; fx(st, 'flag', { at: i, side }); if (TW[i].key) log(st, `🚩 The ${SIDES[side]} take ${TW[i].name}!`, side, true); } }
  // move troops between the armies (and the garrison) in one town
  function muster(st, side, at, plan) {
    const mine = armiesAt(st, at, side), tot = unitsAt(st, at, side), before = mine.map(a => [a, Object.assign({}, a.u)]);
    let gar = mine.find(a => !a.gen); if (!gar) gar = army(st, side, null, at, {});
    const left = Object.assign({}, tot);
    for (const id of Object.keys(plan)) { const ar = st.armies[id]; ar.u = {}; for (const k of KINDS) { const n = plan[id][k] | 0; if (n) ar.u[k] = n; left[k] -= n; } }
    for (const a of mine) if (!a.gen && a !== gar && plan[a.id] == null) a.u = {};
    if (plan[gar.id] == null) { gar.u = {}; for (const k of KINDS) if (left[k] > 0) gar.u[k] = left[k]; }
    tidy(st);
    // what changed in each general's army, so the other side can read it (+2 regulars, -1 militia)
    const gains = before.filter(([a]) => a.gen && a.alive).map(([a, u0]) => { const d = {}; for (const k of KINDS) { const n = (a.u[k] || 0) - (u0[k] || 0); if (n) d[k] = n; } return { army: a.id, d, n: count(a.u) }; }).filter(g => Object.keys(g.d).length);
    fx(st, 'muster', { at, side, gains });
  }
  function tidy(st) { for (const a of st.armies) if (a.alive && !a.gen && !count(a.u)) a.alive = false; }
  // ---------- fighting ----------
  function lose(st, a, n, why) {
    // the weakest units go first
    for (let k = 0; k < n; k++) {
      const kinds = KINDS.filter(x => a.u[x] > 0).sort((p, q) => UNITS[p].lose - UNITS[q].lose); if (!kinds.length) break;
      a.u[kinds[0]]--; if (!a.u[kinds[0]]) delete a.u[kinds[0]];
    }
    if (!count(a.u)) destroyed(st, a, why);
  }
  function destroyed(st, a, why) {
    if (!a.alive) return; a.alive = false;
    fx(st, 'destroyed', { army: a.id, at: a.at });
    if (a.gen) {
      st.captured.push(a.gen);
      log(st, `⛓️ ${GENERALS[a.gen].name} is captured${why ? ' ' + why : ''}!`, other(a.side), true);
    }
  }
  function dice(st, a, round, fort) {
    const out = [];
    for (const k of KINDS) for (let n = 0; n < (a.u[k] || 0); n++) { const r = d6(st); let need = UNITS[k].hit; if (UNITS[k].guns && round > 1) need = 6; if (k === 'reg' && round === 1 && rand(st) < 0.5) need = 4; /* the opening volley of drilled regulars */ if (fort) need--; out.push({ k, r, hit: r >= need }); }
    if (a.gen) for (let n = 0; n < GENERALS[a.gen].dice; n++) { const r = d6(st); out.push({ k: 'gen', r, hit: r >= (fort ? 4 : 5) }); }
    return out;
  }
  // an attacking army fights everything of the other side in the town (pooled into one defender)
  function battle(st, att, from, bySea) {
    const at = att.at, defs = armiesAt(st, at, other(att.side)), seq0 = st.fx.seq || 0;
    const fort = TW[at].fort, rounds = [], a0 = count(att.u), d0 = defs.reduce((s, d) => s + count(d.u), 0);
    log(st, `⚔️ Battle at ${TW[at].name}: ${armyName(att)} attacks!`, att.side, true);
    for (let r = 1; r <= 3; r++) {
      const live = defs.filter(d => d.alive); if (!att.alive || !live.length) break;
      const ra = dice(st, att, r, false), rd = [].concat(...live.map(d => dice(st, d, r, fort)));
      const ha = ra.filter(x => x.hit).length, hd = rd.filter(x => x.hit).length;
      // hits on the defenders fall on the biggest army first
      for (let k = 0; k < ha; k++) { const d = defs.filter(x => x.alive).sort((p, q) => count(q.u) - count(p.u))[0]; if (d) lose(st, d, 1, `at ${TW[at].name}`); }
      lose(st, att, hd, `at ${TW[at].name}`);
      rounds.push({ a: ra.map(x => x.r), ah: ra.map(x => x.hit), d: rd.map(x => x.r), dh: rd.map(x => x.hit), ha, hd });
      if (bySea && r === 1) { /* landing from the sea: one round only if it goes badly */ if (hd > ha) break; }
    }
    const aLeft = att.alive ? count(att.u) : 0, dLeft = defs.filter(d => d.alive).reduce((s, d) => s + count(d.u), 0);
    let result;
    if (!att.alive && dLeft) result = 'defender';
    else if (att.alive && !defs.some(d => d.alive)) result = 'attacker';
    else if (aLeft > dLeft) { result = 'attacker'; for (const d of defs.filter(x => x.alive)) retreat(st, d, at); }
    else { result = 'defender'; if (att.alive) { att.at = from; fx(st, 'retreat', { army: att.id, from: at, path: [from] }); } }
    fx(st, 'battle', { at, att: att.id, side: att.side, rounds, result, aLost: a0 - aLeft, dLost: d0 - dLeft, aLeft, dLeft });
    // the battle plays first (volleys and dice), then what it caused: armies destroyed, the loser falling back
    const k0 = st.fxq.findIndex(e => e.seq > seq0);
    if (k0 >= 0 && k0 < st.fxq.length - 1) { const tail = st.fxq.slice(k0), b = tail.pop(); st.fxq = st.fxq.slice(0, k0).concat([b].concat(tail).map((e, i) => Object.assign({}, e, { seq: seq0 + 1 + i }))); st.fx = st.fxq[st.fxq.length - 1]; }
    log(st, result === 'attacker' ? `The ${SIDES[att.side]} win the battle of ${TW[at].name}.` : `The ${SIDES[other(att.side)]} hold ${TW[at].name}.`, result === 'attacker' ? att.side : other(att.side), true);
    if (result === 'attacker' && att.alive) take(st, at, att.side);
    // France joins after a great American victory (a British general captured), or in 1778 anyway
    frenchCheck(st);
  }
  function retreat(st, a, from) {
    const opts = TW[from].adj.filter(n => !enemyAt(st, n, a.side));
    if (!opts.length || !a.gen && !opts.some(n => st.ctrl[n] === a.side)) { log(st, `${armyName(a)} is cut off and surrenders.`, other(a.side)); destroyed(st, a, 'in the rout'); return; }
    const to = opts.sort((p, q) => (st.ctrl[q] === a.side) - (st.ctrl[p] === a.side) || armiesAt(st, q, a.side).length - armiesAt(st, p, a.side).length)[0];
    a.at = to; fx(st, 'retreat', { army: a.id, from, path: [to] });
  }
  function skirmish(st, mover, stood) {
    if (!st.deck.length) shuffle(st);
    const card = st.deck.shift(), c = CARDS.find(x => x[0] === card);
    fx(st, 'card', { card, title: c[1], text: c[2], mover: mover.id, stood: stood.id, at: mover.at, vs: stood.at });
    log(st, `🃏 Skirmish near ${TW[mover.at].name}: ${c[1]} ${c[2]}`, mover.side);
    if (card === 'both') { lose(st, mover, 1); lose(st, stood, 1); }
    else if (card === 'm1') lose(st, mover, 1);
    else if (card === 's1') lose(st, stood, 1);
    else if (card === 'mback') { const back = TW[mover.at].adj.filter(n => !enemyAt(st, n, mover.side) && !TW[n].adj.includes(stood.at)); if (back.length) { const f = mover.at; mover.at = back[0]; fx(st, 'retreat', { army: mover.id, from: f, path: [mover.at] }); } else lose(st, mover, 1); }
    else if (card === 'sback') { if (stood.gen) { const back = TW[stood.at].adj.filter(n => !enemyAt(st, n, stood.side) && n !== mover.at); if (back.length) { const f = stood.at; stood.at = back[0]; fx(st, 'retreat', { army: stood.id, from: f, path: [stood.at] }); } else lose(st, stood, 1); } else lose(st, stood, 1); }
    else if (card === 'battle') { const from = mover.at; mover.at = stood.at; battle(st, mover, from, false); }
    else if (card === 'desert') { const m0 = (mover.u.mil || 0) + (mover.u.loy || 0), m1 = (stood.u.mil || 0) + (stood.u.loy || 0), who = m0 >= m1 ? mover : stood, k = who.u.mil ? 'mil' : who.u.loy ? 'loy' : null; if (k) { who.u[k]--; if (!who.u[k]) delete who.u[k]; if (!count(who.u)) destroyed(st, who, 'as the men desert'); } }
  }
  function frenchCheck(st) {
    if (st.french.joined) return;
    if (st.captured.some(g => GENERALS[g].side === 1) || st.round >= 13) {
      st.french.joined = true; st.french.arrive = st.round + 2;
      fx(st, 'france', {}); log(st, '🇫🇷 France enters the war! A French army under Lafayette and a fleet will arrive in two seasons.', 0, true);
    }
  }

  // ---------- turns, seasons, the end ----------
  function startTurn(st) {
    st.moves = MOVES; for (const a of st.armies) a.moved = 0;
    const side = st.turn;
    // a new season brings recruits (each side once per round, on its own turn)
    if (st.round > 1) reinforce(st, side);
    if (side === 0 && st.french.joined && st.french.arrive === st.round) {
      const land = ['newport', 'yorktown', 'philadelphia', 'baltimore'].map(T).find(i => !enemyAt(st, i, 0)) ?? T('hartford');
      const laf = army(st, 0, 'lafayette', land, { fr: 4, art: 1 }); take(st, land, 0); fx(st, 'arrive', { at: land, side: 0, army: laf.id, gen: 'lafayette', n: count(laf.u) });
      log(st, `🇫🇷 Lafayette lands at ${TW[land].name} with the French. Their fleet holds the ${MAP.SEAS[MAP.SEA_IDX[st.french.fleet]].name}: no British sailing there.`, 0, true);
    }
    if (side === 1 && st.round === 5 && !st.armies.some(a => a.gen === 'cornwallis')) {
      const port = ['newyork', 'charleston', 'boston', 'savannah', 'philadelphia'].map(T).find(i => st.ctrl[i] === 1 && !enemyAt(st, i, 1)) ?? ['newyork', 'savannah', 'wilmington'].map(T).find(i => !enemyAt(st, i, 1));
      if (port != null) { const cw = army(st, 1, 'cornwallis', port, { reg: 4, hes: 1, cav: 1, art: 1 }); take(st, port, 1); fx(st, 'arrive', { at: port, side: 1, army: cw.id, gen: 'cornwallis', n: count(cw.u) }); log(st, `⛵ Cornwallis lands at ${TW[port].name} with fresh regiments.`, 1, true); }
    }
  }
  function reinforce(st, side) {
    const held = TW.filter(t => st.ctrl[t.i] === side);
    // (each recruit is also recorded for the screen: a 'reinforce' effect with where, what and how many)
    const adds = [], add = (i, k, n) => { if (enemyAt(st, i, side)) return; const ar = armiesAt(st, i, side).filter(a => count(a.u) < MAX_STACK).sort((p, q) => !!q.gen - !!p.gen)[0] || army(st, side, null, i, {}); ar.u[k] = (ar.u[k] || 0) + n; adds.push({ at: i, k, n, army: ar.id }); };
    if (side === 0) {
      const w = st.armies.find(a => a.alive && a.gen === 'washington');
      if (w && st.round % 2 === 0) add(w.at, 'cont', 1);
      // militia rise in held towns, more in the south and on the frontier as the war goes on
      const towns = held.filter(t => !enemyAt(st, t.i, 0)).sort((a, b) => (b.key - a.key) || (rand(st) - 0.5));
      const n = Math.min(3, Math.floor(held.length / 6));
      towns.slice(0, n).forEach(t => add(t.i, 'mil', 1));
    } else {
      if (st.round % 2 === 1 || st.round > 8) { const port = ['newyork', 'boston', 'charleston', 'philadelphia', 'savannah', 'quebec'].map(T).find(i => st.ctrl[i] === 1 && !enemyAt(st, i, 1)); if (port != null) { add(port, 'reg', 1); add(port, st.round % 4 === 1 ? 'hes' : 'reg', 1); } }
      const south = held.filter(t => t.lat < 36.5 && !enemyAt(st, t.i, 1));
      if (south.length && st.round % 2 === 0) add(south[0].i, 'loy', 1);
    }
    if (adds.length) fx(st, 'reinforce', { side, adds });
  }
  function endTurn(st) {
    st.quiet++;
    if (st.quiet >= QUIET) {
      const size = s => st.armies.filter(a => a.alive && a.side === s).reduce((n, a) => n + count(a.u), 0);
      const weak = size(0) < size(1) ? 0 : 1;
      return finish(st, other(weak), `${QUIET} turns without a fight. The weaker ${SIDES[weak]} give up the struggle.`);
    }
    fx(st, 'endTurn', { side: st.turn });
    st.turn = other(st.turn);
    if (st.turn === 0) {
      if (st.round >= st.opts.rounds) {
        const keys = MAP.KEYS.filter(i => st.ctrl[i] === 1).length;
        return finish(st, keys >= 4 ? 1 : 0, keys >= 4 ? `The war ends with the British holding ${keys} of the 6 key cities.` : `The Crown cannot crush the rebellion: the British hold only ${keys} of the 6 key cities.`);
      }
      st.round++;
      fx(st, 'season', { round: st.round, when: when(st.round) });
    }
    startTurn(st);
    fx(st, 'turn', { side: st.turn, round: st.round });
  }
  function checkWin(st) {
    if (st.phase !== 'play') return;
    if (st.captured.includes('washington')) return finish(st, 1, 'Washington is captured and the Continental Army is no more.');
    if (BRITISH4.every(g => st.captured.includes(g))) return finish(st, 0, 'All four British armies have been captured. The colonies are free!');
    if (!st.armies.some(a => a.alive && a.side === 1 && count(a.u))) return finish(st, 0, 'No British troops remain in America.');
  }
  function finish(st, winner, why) {
    if (st.phase !== 'play') return;
    st.phase = 'over'; st.winner = winner; st.reason = why;
    fx(st, 'over', { winner, why });
    log(st, `🏆 The ${SIDES[winner]} win! ${why}`, winner, true);
  }

  // ---------- bots ----------
  const power = u => KINDS.reduce((s, k) => s + (u[k] || 0) * (7 - UNITS[k].hit) / 2, 0);
  const apow = a => power(a.u) + (a.gen ? GENERALS[a.gen].dice * 1 : 0);
  function botAction(st, side) {
    if (st.phase !== 'play' || st.turn !== side) return null;
    const per = PERSONAS[st.players[side].persona] || PERSONAS.steady;
    const rs = { seed: (botSeed(st) ^ (st.v * 2654435761)) | 0 }, rnd = () => rand(rs);
    // first, gather troops: armies pick up garrisons where they stand (leaving one man in forts and key cities)
    for (const a of st.armies) {
      if (!a.alive || a.side !== side || !a.gen || a.moved) continue;
      const gar = armiesAt(st, a.at, side).filter(x => !x.gen && count(x.u)); if (!gar.length || count(a.u) >= MAX_STACK) continue;
      const keep = TW[a.at].key || TW[a.at].fort ? 1 : 0, g = unitsAt(st, a.at, side), plan = { [a.id]: Object.assign({}, a.u) };
      let room = MAX_STACK - count(a.u), give = Math.max(0, gar.reduce((s, x) => s + count(x.u), 0) - keep);
      for (const k of ['art', 'cont', 'reg', 'hes', 'fr', 'cav', 'mil', 'loy']) { const avail = (g[k] || 0) - (a.u[k] || 0); while (avail > 0 && room > 0 && give > 0 && (plan[a.id][k] || 0) < (a.u[k] || 0) + avail) { plan[a.id][k] = (plan[a.id][k] || 0) + 1; room--; give--; } }
      if (count(plan[a.id]) > count(a.u)) return { t: 'muster', at: a.at, armies: plan };
    }
    if (st.moves <= 0) return { t: 'end' };
    const foes = st.armies.filter(a => a.alive && a.side !== side);
    const enemyPow = i => armiesAt(st, i, other(side)).reduce((s, a) => s + apow(a), 0) * (TW[i].fort ? 1.4 : 1);
    const threatAt = i => { let t = 0; for (const n of TW[i].adj) t = Math.max(t, armiesAt(st, n, other(side)).filter(a => a.gen).reduce((s, a) => s + apow(a), 0)); return t; };
    const dist = (() => { const memo = {}; return (from, to) => { const k = from + ':' + to; if (memo[k] != null) return memo[k]; const seen = new Map([[from, 0]]), q = [from]; while (q.length) { const i = q.shift(); if (i === to) break; for (const n of TW[i].adj) if (!seen.has(n)) { seen.set(n, seen.get(i) + 1); q.push(n); } } return (memo[k] = seen.get(to) ?? 20); }; })();
    let best = null, bestS = 0.4;
    for (const a of st.armies) {
      if (!a.alive || a.side !== side || !a.gen || a.moved) continue;
      const mp = apow(a), main = a.gen === 'washington';
      const opts = [...marchTargets(st, a).keys()].map(to => ({ t: 'move', army: a.id, to })).concat(sailTargets(st, a).map(to => ({ t: 'sail', army: a.id, to })));
      for (const o of opts) {
        const i = o.to; let s = o.t === 'sail' ? -0.5 : 0;
        const ep = enemyPow(i);
        if (ep > 0) {
          const ratio = mp / ep;
          s += (ratio - 1.15) * 6 * per.aggr;
          const gens = armiesAt(st, i, other(side)).filter(x => x.gen);
          if (ratio > 1.3 && gens.length) s += gens.some(x => x.gen === 'washington') ? 14 : 6;
          if (main && ratio < 1.6) s -= 8 * per.care;
        } else {
          if (st.ctrl[i] !== side) s += TW[i].key ? 4.5 : 1.2;
          const th = threatAt(i); if (th > mp) s -= (th - mp) * 0.9 * per.care * (main ? 2.2 : 1);
          if (main) s -= Math.max(0, threatAt(i) - mp * 0.7) * 0.5;
          // head for the nearest enemy army we can beat, or the nearest key city we don't hold
          let tgt = null, tv = 0;
          for (const f of foes) if (f.gen && apow(f) * 1.2 < mp) { const v = (f.gen === 'washington' ? 3 : 1.5) * per.aggr; if (v > tv) { tv = v; tgt = f.at; } }
          for (const k of MAP.KEYS) if (st.ctrl[k] !== side) { const v = per.raid ? 2.2 : 1.6; if (!tgt || v > tv) { tv = v; tgt = k; } }
          if (tgt != null) s += (dist(a.at, tgt) - dist(i, tgt)) * tv;
          // don't leave a key city we hold empty in the face of the enemy
          if (TW[a.at].key && st.ctrl[a.at] === side && armiesAt(st, a.at, side).length === 1 && threatAt(a.at) > 0) s -= 2.5 * per.care;
        }
        s += rnd() * 0.6;
        if (s > bestS) { bestS = s; best = o; }
      }
    }
    return best || { t: 'end' };
  }

  const RC = { MAP, SIDES, UNITS, KINDS, GENERALS, BRITISH4, CARDS, PERSONAS, PERSONA_KEYS, MAX_STACK, ROUNDS, MOVES, QUIET,
    newGame, check, isLegal, apply, marchTargets, sailTargets, botAction, armiesAt, unitsAt, count, enemyAt, armyName, genName, when, year, apow };
  root.RC = RC;
  if (typeof module !== 'undefined') module.exports = RC;
})(typeof window !== 'undefined' ? window : globalThis);
