/* Iron Veil: the rules. A hidden-rank battle for 2 players (10x10 field, two lakes) or 4 players (a plus-shaped field).
 * Pure functions: newGame(opts) -> state; check(st, pid, act) -> error|null; apply(st, pid, act) -> new state.
 * Ranks: 0 flag, 1 spy, 2 scout, 3 miner, 4 sergeant ... 10 marshal, 11 bomb.
 * Options: quick (small armies), movingBombs (bombs crawl one square and blow up what they walk into),
 * powers (a winner absorbs the beaten piece's power for one use; a new one replaces the old), fade (a revealed rank is
 * remembered for 3 turns, then forgotten), teams (4 players: 2 vs 2, partners sit opposite).
 * Bots only ever look at fog(st, pid): the board with every rank they haven't seen erased. */
(function (root) {
  'use strict';
  const FLAG = 0, SPY = 1, SCOUT = 2, MINER = 3, MARSHAL = 10, BOMB = 11;
  const NAME = { 0: 'Flag', 1: 'Spy', 2: 'Scout', 3: 'Miner', 4: 'Sergeant', 5: 'Lieutenant', 6: 'Captain', 7: 'Major', 8: 'Colonel', 9: 'General', 10: 'Marshal', 11: 'Bomb' };
  const ARMY2 = { 10: 1, 9: 1, 8: 2, 7: 3, 6: 4, 5: 4, 4: 4, 3: 5, 2: 8, 1: 1, 11: 6, 0: 1 }; // 40
  const ARMY4 = { 10: 1, 9: 1, 8: 1, 7: 2, 6: 2, 5: 3, 4: 3, 3: 4, 2: 5, 1: 1, 11: 4, 0: 1 }; // 28
  const QUICK = { 10: 1, 9: 1, 3: 1, 2: 2, 1: 1, 11: 1, 0: 1 }; // 8
  const VALUE = { 0: 1000, 1: 34, 2: 10, 3: 24, 4: 18, 5: 26, 6: 38, 7: 55, 8: 80, 9: 120, 10: 180, 11: 14 };
  const POWERS = {
    dash: { icon: '🏃', name: 'Dash', text: 'one long straight run, like a scout' },
    defuse: { icon: '⛏️', name: 'Defuse', text: 'clears one bomb, like a miner' },
    assassin: { icon: '🗡️', name: 'Assassin', text: 'beats the Marshal once when it attacks' },
    blast: { icon: '💥', name: 'Blast', text: 'the next time it loses a fight, it takes the winner with it' },
    vet: { icon: '⭐', name: 'Veteran', text: '+1 rank in its next fight' }
  };
  const PERSONAS = {
    hunter: { name: 'Hunter', blurb: 'Pushes hard and chases anything it can see.', aggr: 1.6, gamble: 1.1, care: 0.7 },
    turtle: { name: 'Turtle', blurb: 'Walls its flag in bombs and waits for you to break on them.', aggr: 0.55, gamble: 0.6, care: 1.4 },
    gambler: { name: 'Gambler', blurb: 'Loves charging unknown pieces to see what they are.', aggr: 1.1, gamble: 1.8, care: 0.8 },
    trickster: { name: 'Trickster', blurb: 'Hides its flag where you won\'t look and bluffs with big pieces.', aggr: 1.0, gamble: 1.0, care: 1.0, bluff: true }
  };
  const PERSONA_KEYS = Object.keys(PERSONAS);

  // ---------- the two fields ----------
  function makeField(n) {
    if (n === 2) {
      const W = 10, H = 10, lakes = [42, 43, 52, 53, 46, 47, 56, 57];
      const valid = new Array(W * H).fill(true); lakes.forEach(i => (valid[i] = false));
      // depth: how far a square is from that player's back edge
      const depth = [i => 9 - Math.floor(i / W), i => Math.floor(i / W)];
      return { n, W, H, valid, lakes, depth, homeDepth: 4 };
    }
    const W = 15, H = 15, valid = new Array(W * H).fill(true), lakes = [];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if ((r < 4 || r > 10) && (c < 4 || c > 10)) valid[r * W + c] = false;
    for (const [r, c] of [[5, 5], [5, 9], [9, 5], [9, 9], [7, 7]]) { valid[r * W + c] = false; lakes.push(r * W + c); }
    // seats clockwise: 0 bottom, 1 left, 2 top, 3 right
    const depth = [i => 14 - Math.floor(i / W), i => i % W, i => Math.floor(i / W), i => 14 - (i % W)];
    return { n, W, H, valid, lakes, depth, homeDepth: 4, arm: i => { const r = Math.floor(i / W), c = i % W; return c >= 4 && c <= 10 || (r >= 4 && r <= 10); } };
  }
  const FIELDS = { 2: makeField(2), 4: makeField(4) };
  const F = st => FIELDS[st.players.length];
  function isHome(f, pid, i) {
    if (!f.valid[i] || f.depth[pid](i) >= f.homeDepth) return false;
    if (f.n === 2) return true;
    const r = Math.floor(i / f.W), c = i % f.W;
    return pid % 2 === 0 ? c >= 4 && c <= 10 : r >= 4 && r <= 10;
  }
  const homeCells = (f, pid) => { const out = []; for (let i = 0; i < f.W * f.H; i++) if (isHome(f, pid, i)) out.push(i); return out; };

  const clone = o => JSON.parse(JSON.stringify(o));
  // the bots' own random stream: made once from the seed at the start, never drawn by the game, so a bot's choice doesn't
  // depend on the game's generator (no peeking) and a bot never changes the state. Old saves without it use 0.
  const fmix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h | 0; };
  const botSeed = st => st.botSeed | 0;
  function rand(st) { let t = (st.seed = (st.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const armyOf = st => (st.opts.quick ? QUICK : st.players.length === 4 ? ARMY4 : ARMY2);
  const armySize = st => Object.values(armyOf(st)).reduce((a, b) => a + b, 0);
  const mobile = (st, r) => r !== FLAG && (r !== BOMB || !!st.opts.movingBombs);
  const allied = (st, a, b) => a === b || (!!st.opts.teams && st.players.length === 4 && a % 2 === b % 2);
  const sideOf = (st, pid) => (st.opts.teams && st.players.length === 4 ? pid % 2 : pid);
  function neigh(f, i) { const r = Math.floor(i / f.W), c = i % f.W, out = []; for (const [a, b] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) if (a >= 0 && b >= 0 && a < f.H && b < f.W && f.valid[a * f.W + b]) out.push(a * f.W + b); return out; }

  function newGame(opts) {
    opts = opts || {};
    const list = (opts.players || []).slice(0, 4);
    if (list.length !== 2 && list.length !== 4) throw new Error('Iron Veil is for 2 or 4 players.');
    const o = Object.assign({ movingBombs: false, quick: false, scoutStrike: true, powers: false, teams: false, fade: false }, opts.options || {});
    if (list.length === 2) o.teams = false;
    const f = FIELDS[list.length];
    const st = { v: 0, seed: (opts.seed != null ? opts.seed : Math.random() * 2 ** 31) | 0, phase: 'setup', turn: 0, ply: 0, opts: o,
      players: [], ready: list.map(() => false), board: new Array(f.W * f.H).fill(-1), pieces: [], last: list.map(() => null), log: [], fx: { seq: 0 }, fxq: [], winner: null, winners: [], reason: '' };
    st.gid = st.seed; st.botSeed = fmix(st.seed ^ 0x9E3779B9);
    list.forEach((p, i) => st.players.push({ id: i, name: String(p.name || 'Player ' + (i + 1)).slice(0, 20), cid: p.cid || null, bot: !!p.bot, persona: p.bot && PERSONAS[p.persona] ? p.persona : null, out: false, kills: 0 }));
    // bots without a set personality get a random one each, all different while they last
    const bag = PERSONA_KEYS.filter(k => !st.players.some(p => p.persona === k));
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    st.players.forEach(p => { if (p.bot && !p.persona) p.persona = bag.length ? bag.shift() : PERSONA_KEYS[Math.floor(rand(st) * PERSONA_KEYS.length)]; });
    const bits = [o.quick && 'a quick battle', o.movingBombs && 'crawling bombs', o.powers && 'powers', o.teams && 'two teams', o.fade && 'short memory'].filter(Boolean);
    log(st, `${list.length} armies take the field${bits.length ? ' (' + bits.join(', ') + ')' : ''}. Hide your flag well.`, null, true);
    return st;
  }
  function log(st, t, who, big) { st.log.push({ t, who: who == null ? null : who, ply: st.ply, big: !!big }); if (st.log.length > 80) st.log.shift(); }
  function fx(st, kind, data) { st.fx = Object.assign({ seq: (st.fx.seq || 0) + 1, kind }, data || {}); st.fxq = (st.fxq || []).concat([st.fx]).slice(-30); }
  const pw = p => p.pw || (p.pw = {});

  // ---------- movement ----------
  // where piece id can go: Map to -> path (squares passed, ending at to)
  function moves(st, id) {
    const p = st.pieces[id], out = new Map(), f = F(st);
    if (!p || !p.alive || !mobile(st, p.r) || st.players[p.o].out) return out;
    const runs = p.r === SCOUT || (p.pw && p.pw.dash);
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const path = []; let r = Math.floor(p.pos / f.W), c = p.pos % f.W;
      for (let k = 1; k < Math.max(f.W, f.H); k++) {
        r += dr; c += dc; if (r < 0 || c < 0 || r >= f.H || c >= f.W) break;
        const q = r * f.W + c; if (!f.valid[q]) break;
        const b = st.board[q];
        if (b >= 0 && allied(st, st.pieces[b].o, p.o)) break;
        path.push(q);
        if (b >= 0) { if (k === 1 || st.opts.scoutStrike) out.set(q, path.slice()); break; }
        out.set(q, path.slice());
        if (!runs) break;
      }
    }
    // the two-square rule: no more than three moves in a row between the same two squares
    const l = st.last[p.o];
    if (l && l.id === id && l.n >= 3) for (const q of [...out.keys()]) if ((p.pos === l.a && q === l.b) || (p.pos === l.b && q === l.a)) out.delete(q);
    return out;
  }
  function canMove(st, pid) { return st.pieces.some(p => p.alive && p.o === pid && moves(st, p.id).size > 0); }

  // ---------- rules check ----------
  function check(st, pid, a) {
    if (!a || !a.t) return 'Unknown action.';
    if (st.phase === 'over') return 'The battle is over.';
    const me = st.players[pid]; if (!me) return 'You are not in this battle.';
    if (a.t === 'resign') return me.out ? 'You are already out.' : null;
    if (a.t === 'setup') {
      if (st.phase !== 'setup') return 'The battle has started.';
      if (st.ready[pid]) return 'Your army is already in place.';
      const cells = a.cells; if (!Array.isArray(cells)) return 'Place your army.';
      const need = Object.assign({}, armyOf(st)), seen = new Set(), f = F(st);
      for (const x of cells) {
        if (!Array.isArray(x) || x.length !== 2) return 'Bad layout.';
        const [i, r] = x; if (!isHome(f, pid, i) || seen.has(i)) return 'Pieces go in your own home rows, one to a square.';
        if (!(need[r] > 0)) return `Too many ${NAME[r] || 'pieces'}.`;
        need[r]--; seen.add(i);
      }
      return Object.values(need).some(n => n) ? 'Place your whole army first.' : null;
    }
    if (st.phase !== 'play') return 'Every army must be in place first.';
    if (st.turn !== pid) return 'Not your turn.';
    if (a.t === 'move') {
      const id = st.board[a.from], p = st.pieces[id]; if (!p || p.o !== pid) return 'Pick one of your pieces.';
      if (!mobile(st, p.r)) return p.r === FLAG ? 'The flag never moves.' : 'Bombs don\'t move (turn on crawling bombs for that).';
      if (!moves(st, id).has(a.to)) {
        const l = st.last[pid]; if (l && l.id === id && l.n >= 3 && (a.to === l.a || a.to === l.b)) return 'Two-square rule: that piece can\'t go back and forth a fourth time.';
        return p.r === SCOUT || (p.pw && p.pw.dash) ? 'Runs go in a straight line over empty squares.' : 'Pieces step one square: up, down, left or right.';
      }
      return null;
    }
    return 'Unknown action.';
  }
  const isLegal = (st, pid, a) => !check(st, pid, a);

  // what happens when piece A attacks piece D (only rank and powers matter). Returns { res, ua:[powers A used], ud:[...] }
  // res: 'flag' | 'win' | 'lose' | 'both' | 'defuse' (A clears a bomb) | 'boom' (crawling bomb takes D) | 'fizzle' (D clears the crawling bomb)
  function battle(opts, A, D) {
    const pa = (opts.powers && A.pw) || {}, pd = (opts.powers && D.pw) || {}, ua = [], ud = [];
    const out = (res) => {
      // a Blast charge takes the winner down with the loser
      if (res === 'lose' && pa.blast) { ua.push('blast'); res = 'both'; }
      else if ((res === 'win' || res === 'defuse') && pd.blast && D.r !== FLAG) { ud.push('blast'); res = 'both'; }
      return { res, ua, ud };
    };
    if (D.r === FLAG) return { res: 'flag', ua, ud };
    if (A.r === BOMB) { if (D.r === MINER) return out('fizzle'); if (pd.defuse) { ud.push('defuse'); return out('fizzle'); } return out('boom'); }
    if (D.r === BOMB) { if (A.r === MINER) return out('defuse'); if (pa.defuse) { ua.push('defuse'); return out('defuse'); } return out('lose'); }
    if (D.r === MARSHAL && A.r !== MARSHAL) { if (A.r === SPY) return out('win'); if (pa.assassin) { ua.push('assassin'); return out('win'); } }
    let ra = A.r, rd = D.r;
    if (pa.vet) { ra++; ua.push('vet'); }
    if (pd.vet) { rd++; ud.push('vet'); }
    return out(ra > rd ? 'win' : ra < rd ? 'lose' : 'both');
  }
  const POWER_OF = r => (r === SCOUT ? 'dash' : r === MINER ? 'defuse' : r === SPY ? 'assassin' : r === BOMB ? 'blast' : r >= 4 && r <= 10 ? 'vet' : null);

  // ---------- apply ----------
  function apply(state, pid, a) {
    const err = check(state, pid, a); if (err) throw new Error(err);
    const st = clone(state); st.v++;
    const me = st.players[pid];
    if (a.t === 'resign') { knockOut(st, pid, null, `${me.name} surrenders.`); if (st.phase === 'play' && st.turn === pid) nextTurn(st, pid); else if (st.phase === 'setup') startIfReady(st); return st; }
    if (a.t === 'setup') {
      for (const [i, r] of a.cells) { const id = st.pieces.length; st.pieces.push({ id, o: pid, r, pos: i, alive: true, seen: false, moved: false, pw: {} }); st.board[i] = id; }
      st.ready[pid] = true;
      fx(st, 'ready', { pid });
      log(st, `${me.name}'s army is in place.`, pid);
      startIfReady(st);
      return st;
    }
    const id = st.board[a.from], p = st.pieces[id], path = moves(st, id).get(a.to), def = st.board[a.to];
    const l = st.last[pid];
    st.last[pid] = l && l.id === id && ((l.a === a.from && l.b === a.to) || (l.a === a.to && l.b === a.from)) ? { id, a: l.a, b: l.b, n: l.n + 1 } : { id, a: a.from, b: a.to, n: 1 };
    const wasHidden = !p.seen, ran = path.length > 1;
    if (ran) { if (p.r === SCOUT) { p.seen = true; p.seenAt = st.ply + 1; } else if (p.pw.dash) { delete p.pw.dash; } }
    p.moved = true; st.ply++;
    if (def < 0) {
      st.board[a.from] = -1; st.board[a.to] = id; p.pos = a.to;
      fx(st, 'move', { id, pid, from: a.from, to: a.to, path, shown: ran && wasHidden && p.r === SCOUT, dash: ran && p.r !== SCOUT });
    } else {
      const d = st.pieces[def], foe = st.players[d.o], b = battle(st.opts, p, d), res = b.res;
      const nm = x => NAME[x].toLowerCase();
      b.ua.forEach(k => delete p.pw[k]); b.ud.forEach(k => delete d.pw[k]);
      p.seen = true; d.seen = true; p.seenAt = d.seenAt = st.ply;
      // a run ends next to the defender before the fight
      const stand = ran ? path[path.length - 2] : a.from;
      st.board[a.from] = -1; p.pos = stand; st.board[stand] = id;
      fx(st, 'battle', { id, def, pid, foe: d.o, from: a.from, to: a.to, path, ra: p.r, rd: d.r, res, ua: b.ua, ud: b.ud });
      const gain = (w, l) => { if (!st.opts.powers) return; const k = POWER_OF(l.r); if (k && w.alive) w.pw = { [k]: 1 }; }; // one power at a time: the new one replaces the old
      if (res === 'flag') {
        d.alive = false; st.board[stand] = -1; st.board[a.to] = id; p.pos = a.to; me.kills++;
        log(st, `${me.name}'s ${nm(p.r)} captures ${foe.name}'s flag!`, pid, true);
        knockOut(st, d.o, pid, `${me.name} captured ${foe.name}'s flag.`);
      } else if (res === 'win' || res === 'defuse') {
        d.alive = false; st.board[stand] = -1; st.board[a.to] = id; p.pos = a.to; me.kills++; gain(p, d);
        log(st, res === 'defuse' ? `${me.name}'s ${nm(p.r)} defuses ${foe.name}'s bomb.` : `${me.name}'s ${nm(p.r)} beats ${foe.name}'s ${nm(d.r)}.`, pid);
      } else if (res === 'lose' || res === 'fizzle') {
        p.alive = false; st.board[stand] = -1; st.players[d.o].kills++; gain(d, p);
        log(st, res === 'fizzle' ? `${foe.name}'s ${nm(d.r)} defuses a crawling bomb.` : d.r === BOMB ? `${me.name}'s ${nm(p.r)} hits a bomb!` : `${me.name}'s ${nm(p.r)} falls to ${foe.name}'s ${nm(d.r)}.`, pid);
      } else {
        p.alive = false; d.alive = false; st.board[stand] = -1; st.board[a.to] = -1;
        log(st, res === 'boom' ? `${me.name}'s crawling bomb blows up ${foe.name}'s ${nm(d.r)}!` : b.ua.includes('blast') || b.ud.includes('blast') ? '💥 A Blast takes both pieces down!' : `${me.name}'s ${nm(p.r)} and ${foe.name}'s ${nm(d.r)} both fall.`, pid);
      }
    }
    nextTurn(st, pid);
    return st;
  }
  function startIfReady(st) {
    if (st.phase !== 'setup' || !st.players.every((p, i) => st.ready[i] || p.out)) return;
    st.phase = 'play';
    st.turn = st.players.findIndex(p => !p.out);
    fx(st, 'start', { pid: st.turn });
    log(st, `The battle begins. ${st.players[st.turn].name} moves first.`, null, true);
  }
  // a player is out: their pieces leave the field
  function knockOut(st, pid, by, why) {
    const P = st.players[pid]; if (P.out) return;
    P.out = true;
    const gone = [];
    for (const q of st.pieces) if (q.alive && q.o === pid) { q.alive = false; q.seen = true; if (st.board[q.pos] === q.id) st.board[q.pos] = -1; gone.push(q.id); }
    fx(st, 'out', { pid, by, gone, why });
    log(st, `🏳️ ${P.name} is out. ${why}`, pid, true);
    checkEnd(st, why);
  }
  function checkEnd(st, why) {
    const sides = new Set(st.players.filter(p => !p.out).map(p => sideOf(st, p.id)));
    if (sides.size > 1) return false;
    const side = [...sides][0];
    finish(st, side == null ? null : st.players.filter(p => sideOf(st, p.id) === side).map(p => p.id), why);
    return true;
  }
  function nextTurn(st, pid) {
    if (st.phase !== 'play') return;
    const n = st.players.length;
    for (let k = 1; k <= n; k++) {
      const q = (pid + k) % n; if (st.players[q].out) continue;
      if (!canMove(st, q)) { knockOut(st, q, null, `${st.players[q].name} has nothing left that can move.`); if (st.phase !== 'play') return; continue; }
      if (st.ply >= (n === 4 ? 1600 : 1000)) {
        const m = s => st.pieces.filter(p => p.alive && sideOf(st, p.o) === s).reduce((t, p) => t + (p.r === FLAG ? 0 : VALUE[p.r]), 0);
        const alive = [...new Set(st.players.filter(p => !p.out).map(p => sideOf(st, p.id)))].map(s => ({ s, m: m(s) })).sort((a, b) => b.m - a.m);
        const top = alive[0].m === alive[1].m ? null : alive[0].s;
        return finish(st, top == null ? null : st.players.filter(p => !p.out && sideOf(st, p.id) === top).map(p => p.id), `Time is up after ${st.ply} moves; the strongest army left on the field wins.`);
      }
      st.turn = q; fx(st, 'turn', { pid: q }); return;
    }
    checkEnd(st, 'Nobody can move.') || finish(st, null, 'Nobody can move. A draw.');
  }
  function finish(st, winners, why) {
    if (st.phase === 'over') return;
    st.phase = 'over'; st.winners = winners || []; st.winner = st.winners.length ? st.winners[0] : null; st.reason = why;
    fx(st, 'over', { winners: st.winners, why });
    log(st, st.winners.length ? `🏆 ${st.winners.map(i => st.players[i].name).join(' and ')} win${st.winners.length > 1 ? '' : 's'}. ${why}` : `🤝 A draw. ${why}`, st.winner, true);
  }

  // ---------- what a player knows ----------
  const FADE = 3; // with short memory, a revealed rank is remembered for this many turns of each player
  const memoryLeft = (st, p) => (!p.seen ? 0 : !st.opts.fade ? Infinity : Math.max(0, FADE - Math.floor((st.ply - (p.seenAt || 0)) / st.players.length)));
  const knows = (st, viewer, p) => st.phase === 'over' || !p.alive || (viewer != null && allied(st, p.o, viewer)) || memoryLeft(st, p) > 0;
  // The fog of war: a copy of the state with every rank `viewer` hasn't seen erased (r = -1).
  function fog(st, viewer) {
    const v = clone(st);
    for (const p of v.pieces) if (!knows(st, viewer, p)) p.r = -1;
    v.fogFor = viewer;
    return v;
  }
  // how many of each rank an enemy player still has hidden from the viewer (works on a fogged state)
  function unknownCounts(st, owner) {
    const left = Object.assign({}, armyOf(st));
    for (const p of st.pieces) if (p.o === owner && p.r >= 0) left[p.r]--;
    return left;
  }
  // chances for each rank of an enemy piece, from what the viewer knows
  function guess(st, p, left) {
    if (p.r >= 0) return { [p.r]: 1 };
    left = left || unknownCounts(st, p.o);
    let tot = 0; const out = {};
    for (const r in left) if (left[r] > 0 && (!p.moved || mobile(st, +r))) { out[r] = left[r]; tot += left[r]; }
    for (const r in out) out[r] /= tot || 1;
    return out;
  }

  // ---------- setups ----------
  // fill the squares left in pid's home with the pieces still to place, in a style. `fixed` is [[cell, rank], ...] already placed.
  function makeSetup(st, pid, style, fixed, rnd) {
    rnd = rnd || (() => rand(st));
    const f = F(st), dep = f.depth[pid], cells = [], free = new Set(homeCells(f, pid));
    const put = (i, r) => { free.delete(i); cells.push([i, r]); };
    const need = Object.assign({}, armyOf(st));
    for (const [i, r] of fixed || []) { if (free.has(i) && need[r] > 0) { put(i, r); need[r]--; } }
    const pick = list => list[Math.floor(rnd() * list.length)];
    const byDepth = d => [...free].filter(i => dep(i) === d);
    // flag
    let flag = cells.find(x => x[1] === FLAG);
    if (need[FLAG] > 0) {
      let opts = style === 'trick' && rnd() < 0.6 ? byDepth(1) : byDepth(0);
      if (!opts.length) opts = [...free];
      const i = pick(opts); put(i, FLAG); need[FLAG]--; flag = [i, FLAG];
    }
    // bombs around it
    if (need[BOMB] > 0 && flag) {
      const ring = neigh(f, flag[0]).filter(i => free.has(i));
      const want = style === 'fortress' ? ring.length : style === 'blitz' ? Math.min(2, ring.length) : Math.min(ring.length, 2 + (rnd() < 0.5 ? 1 : 0));
      for (let k = 0; k < want && need[BOMB] > 0; k++) { const i = ring.splice(Math.floor(rnd() * ring.length), 1)[0]; put(i, BOMB); need[BOMB]--; }
    }
    while (need[BOMB] > 0) { let opts = [...free].filter(i => dep(i) <= (style === 'blitz' ? 2 : 1)); if (!opts.length) opts = [...free]; put(pick(opts), BOMB); need[BOMB]--; }
    const pref = { 2: 3, 4: 2.2, 5: 2.2, 6: 2, 7: 1.8, 8: 1.8, 9: 1.6, 10: 1.6, 1: 1.4, 3: 0.8 };
    if (style === 'blitz') Object.assign(pref, { 10: 2.8, 9: 2.6, 8: 2.4 });
    if (style === 'fortress') Object.assign(pref, { 10: 1.2, 9: 1.2, 2: 2.6 });
    for (const r of [10, 9, 1, 8, 7, 3, 6, 5, 4, 2]) while (need[r] > 0) {
      let i = [...free].map(q => ({ q, s: -Math.abs(dep(q) - pref[r]) + rnd() * 1.6 })).sort((a, b) => b.s - a.s)[0].q;
      if (r === SPY) { const g = cells.find(x => x[1] === 9); if (g) { const n = neigh(f, g[0]).filter(q => free.has(q)); if (n.length) i = pick(n); } }
      put(i, r); need[r]--;
    }
    return cells;
  }

  // ---------- bots (they only ever see the fog) ----------
  function botAction(real, pid) {
    if (real.phase === 'setup') {
      if (real.ready[pid] || real.players[pid].out) return null;
      const per = real.players[pid].persona;
      const style = per === 'turtle' ? 'fortress' : per === 'hunter' ? 'blitz' : per === 'trickster' ? 'trick' : 'balanced';
      const rs = { seed: (botSeed(real) ^ (pid * 7919 + 13)) | 0 };
      return { t: 'setup', cells: makeSetup(real, pid, style, null, () => rand(rs)) };
    }
    if (real.phase !== 'play' || real.turn !== pid) return null;
    return think(fog(real, pid), pid);
  }
  function think(st, pid) {
    const f = F(st), per = PERSONAS[st.players[pid].persona] || PERSONAS.hunter, dep = f.depth[pid];
    const lefts = {}; st.players.forEach(p => { if (!allied(st, p.id, pid)) lefts[p.id] = unknownCounts(st, p.id); });
    const mine = st.pieces.filter(p => p.alive && p.o === pid);
    const myFlag = mine.find(p => p.r === FLAG);
    const foes = st.pieces.filter(p => p.alive && !allied(st, p.o, pid));
    const g = new Map(foes.map(x => [x.id, guess(st, x, lefts[x.o])]));
    const rs = { seed: (botSeed(st) ^ (st.ply * 2654435761) ^ pid) | 0 }, rnd = () => rand(rs);
    const lose = res => res === 'lose' || res === 'fizzle';
    const urge = Math.min(1.5, st.ply / (st.players.length === 4 ? 500 : 300)), last = st.last[pid];
    const nearestFoe = q => { let m = 99; for (const e of foes) { const d = mdist(f, q, e.pos); if (d < m) m = d; } return m; };
    // the chance that a piece like p, standing on square q, gets beaten by an enemy next to it
    function danger(p, q) {
      let d = 0;
      for (const n of neigh(f, q)) {
        const b = st.board[n]; if (b < 0) continue; const e = st.pieces[b]; if (allied(st, e.o, pid) || !e.alive) continue;
        const pr = g.get(e.id); let pl = 0;
        for (const k in pr) { if (!mobile(st, +k)) continue; const x = battle(st.opts, { r: +k, pw: e.pw }, p).res; if (x === 'win' || x === 'boom' || x === 'defuse') pl += pr[k]; else if (x === 'both') pl += pr[k] * 0.5; }
        d = Math.max(d, pl);
      }
      return d;
    }
    const center = (() => { let s = 0, n = 0; for (const e of foes) { s += dep(e.pos); n++; } return n ? s / n : 9; })();
    let best = null, bestS = -1e9;
    for (const p of mine) {
      const ms = moves(st, p.id); if (!ms.size) continue;
      const dNow = danger(p, p.pos);
      for (const [to, path] of ms) {
        let s = 0;
        const b = st.board[to];
        if (b >= 0) {
          const e = st.pieces[b], pr = g.get(b);
          for (const k in pr) {
            const rk = +k, x = battle(st.opts, p, { r: rk, pw: e.pw }).res, w = pr[k];
            if (x === 'flag') s += w * 5000;
            else if (x === 'win' || x === 'defuse') s += w * VALUE[rk] * (e.r >= 0 ? 1 : per.gamble);
            else if (lose(x)) s -= w * VALUE[p.r] * (p.r >= 8 ? 1.4 : 1) / (e.r >= 0 ? 1 : per.gamble);
            else s += w * (VALUE[rk] - VALUE[p.r]);
          }
          if (e.r < 0 && !e.moved && p.r === MINER) s += 6 * per.gamble;
          if (e.r < 0 && p.r === SCOUT) s += 5;
          if (e.r < 0 && p.r >= 8 && !per.bluff) s -= 12 * (1 - urge * 0.5);
          if (e.r < 0 && !e.moved && VALUE[p.r] <= 40) s += urge * 18;
          if (myFlag && neigh(f, myFlag.pos).includes(e.pos)) s += 80;
        } else {
          s += (dep(to) - dep(p.pos)) * 3 * per.aggr * (dep(p.pos) < center ? 1 : 0.4);
          s -= danger(p, to) * VALUE[p.r] * per.care;
          s += dNow * VALUE[p.r] * per.care * 0.9;
          if (p.r === MINER) s += dep(to) * 0.4;
          if (path.length > 1 && p.r === SCOUT && p.r >= 0 && !p.seen) s -= 6;
          if (!p.moved && p.r !== SCOUT && !per.bluff) s -= 2;
          if (last && last.id === p.id && to === last.a) s -= 5 + last.n * 4; // don't dither
          if (VALUE[p.r] <= 60 || urge > 0.6) s += (nearestFoe(p.pos) - nearestFoe(to)) * 2 * (1 + urge * 2) * per.aggr;
          if (myFlag && p.r >= 4 && p.r <= 10) { const dd = mdist(f, to, myFlag.pos); if (dd <= 2) s += 1.5 * per.care; }
          for (const e of foes) if (e.r >= 0 && e.r < p.r && e.r !== BOMB && e.r !== FLAG) { if (mdist(f, to, e.pos) < mdist(f, p.pos, e.pos)) s += 4 * per.aggr * (e.r + 1) / 6; }
        }
        s += rnd() * 3;
        if (s > bestS) { bestS = s; best = { t: 'move', from: p.pos, to }; }
      }
    }
    return best || { t: 'resign' };
  }
  const mdist = (f, a, b) => Math.abs(Math.floor(a / f.W) - Math.floor(b / f.W)) + Math.abs((a % f.W) - (b % f.W));

  const IV = { NAME, ARMY2, ARMY4, QUICK, VALUE, POWERS, PERSONAS, PERSONA_KEYS, FLAG, SPY, SCOUT, MINER, MARSHAL, BOMB, FIELDS,
    newGame, check, isLegal, apply, moves, canMove, battle, botAction, think, fog, makeSetup, knows, unknownCounts, guess, isHome, homeCells,
    armyOf, armySize, mobile, memoryLeft, FADE, allied, sideOf, neigh, field: F };
  root.IV = IV;
  if (typeof module !== 'undefined') module.exports = IV;
})(typeof window !== 'undefined' ? window : globalThis);
