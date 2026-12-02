/* Iron Veil: the game explains itself. Pure functions over one seat's view, v = IV.fog(st, pid), shared by the UI and
 * the tests. They never change the view and read only what that seat may see: the same no-peek rule as the bots. An
 * enemy rank you haven't seen is r = -1 in the view; what it could be comes from the engine's own reckoning (IV.guess:
 * which ranks are still unaccounted for, and whether the piece has moved), and every fight is the engine's IV.battle.
 * - status: one line for each thing you own (your army, your flag, what they know about you, what you know about them);
 * - checklists: why an action is blocked, each item ✓ or ✗ with its numbers (they agree with IV.check);
 * - intents: what each enemy piece can do on its next turn ("Next Gen. Thorne turn: ...");
 * - card: the hover / tap card of any piece or square;
 * - options: the real choices of a selected piece, side by side, with their odds;
 * - advice: the 💡 "what to do next" line, most useful first;
 * - flow: what a fight gained or cost you, with the numbers; away: the "while you were away" summary;
 * - TOUR / tourSteps / optionStep: the guided first game. */
(function (root) {
  'use strict';
  const IV = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.IV;
  const { NAME, FLAG, SPY, SCOUT, MINER, MARSHAL, BOMB, VALUE, POWERS } = IV;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const pct = p => `${Math.round(p * 100)}%`;
  const rk = r => (r >= 1 && r <= 10 ? `${NAME[r]} (${r})` : NAME[r]);
  const sortA = a => a.sort((x, y) => y.pri - x.pri);
  // what each rank does, in a line (the piece key, the setup tray and the cards)
  const ROLE = {
    10: 'The strongest piece. Beats everything but bombs, and falls to the Spy if the Spy attacks first.',
    9: 'Second strongest. Only the Marshal beats it.', 8: 'Beats 7 and below.', 7: 'Beats 6 and below.', 6: 'Beats 5 and below.', 5: 'Beats 4 and below.', 4: 'Beats 3 and below.',
    3: 'Defuses bombs. Beats the Scout and the Spy.', 2: 'Runs any distance in a straight line. Cheap, so use it to find out what enemy pieces are.',
    1: 'Weakest in a fight, but beats the Marshal when the Spy attacks.', 11: 'Never moves (unless crawling bombs are on). Destroys any attacker except a Miner.', 0: 'Never moves. Lose it and your army is out.'
  };
  const isFoe = (v, pid, o) => !IV.allied(v, o, pid);
  // "their" in a 2-army battle, the commander's name with 4 armies
  const their = (v, o) => (v.players.length === 2 ? 'their' : `${v.players[o].name}'s`);
  const They = (v, o) => (v.players.length === 2 ? 'They' : v.players[o].name);
  const whose = (v, pid, o) => (o === pid ? 'your' : IV.allied(v, o, pid) ? `${v.players[o].name}'s` : their(v, o));
  const left = (v, o) => v.pieces.filter(p => p.alive && p.o === o).length;
  const myTurn = (v, pid) => v.phase === 'play' && v.turn === pid && !v.players[pid].out;

  // ---------- odds (the engine's own guess and battle) ----------
  const OUT = { win: 'win', defuse: 'win', flag: 'win', lose: 'lose', fizzle: 'lose', both: 'both', boom: 'both' };
  // your piece a (rank known) attacks d (maybe unknown): { win, lose, both, bomb, flag, known }
  function attackOdds(v, a, d) {
    const g = IV.guess(v, d), o = { win: 0, lose: 0, both: 0, bomb: g[BOMB] || 0, flag: g[FLAG] || 0, known: d.r >= 0 };
    for (const r in g) o[OUT[IV.battle(v.opts, a, { r: +r, pw: d.pw }).res]] += g[r];
    return o;
  }
  // an enemy piece e (maybe unknown) attacks your piece d. runOnly: only a Scout could make that run.
  // { can: the chance it is able to, win: the chance it wins if it does }
  function threatOdds(v, e, d, runOnly) {
    const g = IV.guess(v, e); let can = 0, win = 0;
    for (const r in g) {
      if (!IV.mobile(v, +r) || (runOnly && +r !== SCOUT)) continue;
      can += g[r];
      const res = OUT[IV.battle(v.opts, { r: +r, pw: e.pw }, d).res];
      if (res === 'win') win += g[r]; else if (res === 'both') win += g[r] * 0.5;
    }
    return { can, win: can ? win / can : 0 };
  }
  // where an enemy piece could go next turn, from what is public: Map cell -> { run } (run: only a Scout gets there)
  function foeReach(v, e) {
    const out = new Map(); if (!e.alive || v.players[e.o].out) return out;
    if (e.r >= 0) { for (const to of IV.moves(v, e.id).keys()) out.set(to, { run: false }); return out; }
    const g = IV.guess(v, e); if (!Object.keys(g).some(r => IV.mobile(v, +r))) return out;
    for (const to of IV.moves(v, e.id).keys()) out.set(to, { run: false }); // -1 steps like any soldier (a Dash runs)
    if (g[SCOUT] > 0 && !(v.opts.powers && e.pw && e.pw.dash)) {
      const w = Object.assign({}, v, { pieces: v.pieces.slice() }); w.pieces[e.id] = Object.assign({}, e, { r: SCOUT });
      for (const to of IV.moves(w, e.id).keys()) if (!out.has(to)) out.set(to, { run: true });
    }
    return out;
  }
  // the chance some enemy piece next to square q beats a piece like p if it attacks (the worst one)
  function danger(v, pid, p, q) {
    let d = 0; const F = IV.field(v);
    for (const n of IV.neigh(F, q)) {
      const b = v.board[n]; if (b < 0) continue; const e = v.pieces[b]; if (!isFoe(v, pid, e.o) || v.players[e.o].out) continue;
      const t = threatOdds(v, e, p, false); d = Math.max(d, t.can * t.win);
    }
    return d;
  }

  // ---------- intents: what each enemy piece can do on its next turn ----------
  // [{ id, cell, o, lines, targets: [{ cell, id, can, win, run }] }]
  function intents(v, pid) {
    const out = []; if (!v || v.phase !== 'play') return out;
    for (const e of v.pieces) {
      if (!e.alive || !isFoe(v, pid, e.o) || v.players[e.o].out) continue;
      const R = foeReach(v, e), tg = [], head = `Next ${v.players[e.o].name} turn:`;
      for (const [to, x] of R) {
        const b = v.board[to]; if (b < 0) continue; const d = v.pieces[b]; if (isFoe(v, pid, d.o)) continue;
        const t = threatOdds(v, e, d, x.run); if (t.can <= 0) continue;
        tg.push({ cell: to, id: d.id, can: t.can, win: t.win, run: x.run, mine: d.o === pid });
      }
      tg.sort((a, b) => b.can * b.win * VALUE[v.pieces[b.id].r] - a.can * a.win * VALUE[v.pieces[a.id].r]);
      const lines = [];
      for (const t of tg.slice(0, 2)) {
        const d = v.pieces[t.id], nm = `${whose(v, pid, d.o)} ${rk(d.r)}`;
        if (t.run) lines.push(`${head} if it is a Scout (${pct(t.can)}), it can run at ${nm} and would ${t.win >= 0.999 ? 'win' : t.win <= 0.001 ? 'lose' : `win ${pct(t.win)}`}.`);
        else if (t.can >= 0.999) lines.push(`${head} it can attack ${nm}${t.win >= 0.999 ? ' and would win' : t.win <= 0.001 ? ', and would lose' : `: it would win ${pct(t.win)}`}.`);
        else lines.push(`${head} it can attack ${nm} if it moves at all (${pct(t.can)}: it may be a bomb or the flag). Then it wins ${pct(t.win)}.`);
      }
      if (!tg.length) {
        if (!R.size) lines.push(e.r === FLAG || e.r === BOMB ? `${head} it stays put: ${e.r === FLAG ? 'the flag' : 'bombs'} never move${e.r === BOMB && v.opts.movingBombs ? ' (this one is boxed in)' : ''}.` : `${head} it can't move: it is boxed in.`);
        else { const steps = [...R.values()].filter(x => !x.run).length, runs = R.size - steps; lines.push(`${head} nothing of yours is in its reach (${plural(steps, 'square')} to step to${runs ? `, ${runs} more if it is a Scout` : ''}).`); }
      }
      out.push({ id: e.id, cell: e.pos, o: e.o, lines, targets: tg });
    }
    return out;
  }

  // ---------- status lines: one for each thing you own ----------
  function status(v, pid) {
    const out = [], F = IV.field(v), mine = v.pieces.filter(p => p.alive && p.o === pid), total = IV.armySize(v);
    if (!v.pieces.some(p => p.o === pid)) return out;
    const movers = mine.filter(p => IV.moves(v, p.id).size).length;
    out.push({ k: 'army', level: 'ok', text: `⚔ ${mine.length} of ${total} pieces left${v.phase === 'play' ? ` · ${movers} can move now` : ''}` });
    const flag = mine.find(p => p.r === FLAG);
    if (flag) {
      const nb = IV.neigh(F, flag.pos), bombs = nb.filter(i => v.board[i] >= 0 && v.pieces[v.board[i]].o === pid && v.pieces[v.board[i]].r === BOMB).length;
      const foes = nb.filter(i => v.board[i] >= 0 && isFoe(v, pid, v.pieces[v.board[i]].o)).length;
      out.push(foes ? { k: 'flag', level: 'danger', text: `⚠ ${plural(foes, 'enemy piece')} next to your flag` } : { k: 'flag', level: 'ok', text: `⚑ Flag: ${bombs} of ${nb.length} sides are bombs` });
    }
    const known = mine.filter(p => p.r !== FLAG && IV.memoryLeft(v, p) > 0 && p.seen).sort((a, b) => VALUE[b.r] - VALUE[a.r]);
    out.push({ k: 'exposed', level: known.some(p => p.r >= 9) ? 'warn' : 'ok', text: known.length ? `👁 They know ${plural(known.length, 'of your ranks', 'of your ranks')}${known[0].r >= 7 ? `, your ${NAME[known[0].r]} too` : ''}` : '👁 They know none of your ranks' });
    const foes = v.pieces.filter(p => p.alive && isFoe(v, pid, p.o));
    if (foes.length) { const kn = foes.filter(p => p.r >= 0).length, mv = foes.filter(p => p.r < 0 && p.moved).length; out.push({ k: 'intel', level: 'ok', text: `🔍 You know ${kn} of ${v.players.length === 2 ? 'their' : 'the'} ${foes.length}${v.players.length === 2 ? '' : ' enemy'} pieces · ${mv} more have moved (not bombs or the flag)` }); }
    if (v.opts.fade) { const fading = foes.filter(p => p.r >= 0 && IV.memoryLeft(v, p) === 1).length; if (fading) out.push({ k: 'fade', level: 'warn', text: `⏳ ${plural(fading, 'known rank')} of theirs fade${fading === 1 ? 's' : ''} after this turn` }); }
    if (v.opts.powers) { const pw = mine.filter(p => Object.keys(p.pw || {}).some(k => p.pw[k])); if (pw.length) out.push({ k: 'powers', level: 'ok', text: `✨ Powers: ${pw.map(p => { const k = Object.keys(p.pw).find(x => p.pw[x]); return `${NAME[p.r]} ${POWERS[k].icon}`; }).join(', ')}` }); }
    const l = v.last[pid]; if (l && l.n >= 3 && v.pieces[l.id] && v.pieces[l.id].alive) out.push({ k: 'rule2', level: 'warn', text: `↔ Two-square rule: your ${NAME[v.pieces[l.id].r]} can't go back again` });
    return out;
  }

  // ---------- checklists: why an action is blocked (they agree with IV.check) ----------
  function done(items) { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; }
  const item = (items, key, ok, text) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : '✗ ') + text });
  function turnItem(v, pid, items) {
    if (v.phase === 'over') { item(items, 'turn', false, 'the battle is over'); return false; }
    if (!v.players[pid]) { item(items, 'turn', false, 'you are not in this battle'); return false; }
    if (v.phase !== 'play') { item(items, 'turn', false, 'every army must be in place first'); return false; }
    if (v.turn !== pid) { item(items, 'turn', false, `wait for your move (${v.players[v.turn].name} is moving)`); return false; }
    item(items, 'turn', true, 'your move'); return true;
  }
  // can this piece move at all? key items: turn, piece, mobile, room
  function pieceChecklist(v, pid, from) {
    const items = []; if (!turnItem(v, pid, items)) return done(items);
    const id = v.board[from], p = v.pieces[id];
    if (!p || p.o !== pid) { item(items, 'piece', false, 'pick one of your own pieces'); return done(items); }
    item(items, 'piece', true, `your ${rk(p.r)}`);
    if (!IV.mobile(v, p.r)) { item(items, 'mobile', false, p.r === FLAG ? 'the flag never moves' : 'bombs don\'t move (crawling bombs is off)'); return done(items); }
    item(items, 'mobile', true, 'it can move');
    const n = IV.moves(v, id).size, raw = IV.moves(Object.assign({}, v, { last: v.last.map(() => null) }), id).size;
    item(items, 'room', n > 0, n ? `${plural(n, 'square')} to go to` : raw ? 'two-square rule: it went back and forth 3 times between the same two squares' : 'boxed in: your own pieces, lakes or the edge on every side');
    return done(items);
  }
  // can the piece on `from` go to `to`? key items: turn, piece, mobile, reach, rule2
  function moveChecklist(v, pid, from, to) {
    const c = pieceChecklist(v, pid, from), items = c.items.filter(i => i.key !== 'room');
    if (items.some(i => !i.ok)) return done(items);
    const F = IV.field(v), id = v.board[from], p = v.pieces[id];
    const raw = IV.moves(Object.assign({}, v, { last: v.last.map(() => null) }), id), real = IV.moves(v, id);
    if (!raw.has(to)) {
      const runs = p.r === SCOUT || !!(p.pw && p.pw.dash);
      const r0 = Math.floor(from / F.W), c0 = from % F.W, r1 = Math.floor(to / F.W), c1 = to % F.W, d = Math.abs(r0 - r1) + Math.abs(c0 - c1);
      const b = to >= 0 && to < F.W * F.H ? v.board[to] : -1, q = b >= 0 ? v.pieces[b] : null;
      let why;
      if (!(to >= 0 && to < F.W * F.H) || to === from) why = 'pick another square';
      else if (!F.valid[to]) why = F.lakes.includes(to) ? 'that is a lake: nobody goes in' : 'that is off the field';
      else if (q && q.o === pid) why = `your own ${NAME[q.r]} is there`;
      else if (q && IV.allied(v, q.o, pid)) why = 'your partner\'s piece is there';
      else if (r0 !== r1 && c0 !== c1) why = 'no diagonals: up, down, left or right';
      else if (!runs) why = `it steps one square, and that is ${d} away${p.r !== SCOUT ? ' (only Scouts run)' : ''}`;
      else why = 'runs go in a straight line over empty squares, and something is in the way';
      item(items, 'reach', false, why);
      return done(items);
    }
    item(items, 'reach', true, raw.get(to).length > 1 ? `a straight run of ${raw.get(to).length} squares` : 'one square away');
    const l = v.last[pid];
    if (l && l.id === id && l.n >= 2) item(items, 'rule2', real.has(to), real.has(to) ? `two-square rule: ${l.n} of 3 back-and-forth moves used` : 'two-square rule: 3 back-and-forth moves already; pick another square or piece');
    return done(items);
  }
  // can this layout be locked in? cells: [[cell, rank], ...]. key items: phase, home, count, rank<r>
  function setupChecklist(v, pid, cells) {
    const items = [];
    if (v.phase === 'over') { item(items, 'phase', false, 'the battle is over'); return done(items); }
    if (v.phase !== 'setup') { item(items, 'phase', false, 'the battle has started'); return done(items); }
    if (v.ready[pid]) { item(items, 'phase', false, 'your army is already in place'); return done(items); }
    cells = Array.isArray(cells) ? cells : [];
    const F = IV.field(v), army = IV.armyOf(v), total = IV.armySize(v), seen = new Set(); let bad = false; const have = {};
    for (const x of cells) { if (!Array.isArray(x) || x.length !== 2 || !IV.isHome(F, pid, x[0]) || seen.has(x[0])) bad = true; else seen.add(x[0]); have[x[1]] = (have[x[1]] || 0) + 1; }
    if (bad) item(items, 'home', false, 'pieces go in your own lit home rows, one to a square');
    const extra = Object.keys(have).filter(r => !(army[r] >= have[r]));
    item(items, 'count', cells.length === total && !extra.length, `${cells.length} of ${total} placed`);
    for (const r of [0, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]) {
      if (!army[r] && !have[r]) continue; const n = have[r] || 0;
      if (n !== army[r]) item(items, 'rank' + r, false, n > army[r] ? `${n} ${NAME[r]}s, but your army has ${army[r]}` : `${n} of ${army[r]} ${army[r] > 1 ? NAME[r] + 's' : NAME[r]}`);
      else if (r === FLAG || r === BOMB) item(items, 'rank' + r, true, `${n} of ${army[r]} ${army[r] > 1 ? NAME[r] + 's' : NAME[r]}`);
    }
    return done(items);
  }

  // ---------- cards: hover or tap any piece or square ----------
  // sel: the cell of your selected piece (adds "if you attack it" odds). { title, kind, lines, intent, side }
  function card(v, pid, cell, sel) {
    const F = IV.field(v); if (!v || cell == null || cell < 0 || cell >= F.W * F.H) return null;
    if (!F.valid[cell]) return F.lakes.includes(cell) ? { title: 'Lake', kind: 'Water', side: 'lake', lines: ['Nobody goes in, and Scouts can\'t run across it.'] } : null;
    const b = v.board[cell];
    if (b < 0) {
      const L = [];
      if (v.phase === 'setup' && IV.isHome(F, pid, cell)) L.push('One of your home rows: your army hides here.');
      else L.push('Open ground.');
      if (v.phase === 'play' && v.pieces.some(p => p.alive && p.o === pid)) { const d = danger(v, pid, { r: 5, pw: {} }, cell); if (d > 0) L.push(`Enemy pieces are next to it: a Lieutenant here would be beaten ${pct(d)} of the time.`); }
      return { title: 'Open ground', kind: v.phase === 'setup' && IV.isHome(F, pid, cell) ? 'Your home rows' : 'Empty square', side: 'empty', lines: L };
    }
    const p = v.pieces[b], L = [], pw = v.opts.powers ? Object.keys(p.pw || {}).find(k => p.pw[k]) : null;
    if (pw) L.push(`${POWERS[pw].icon} Carries ${POWERS[pw].name}: ${POWERS[pw].text}.`);
    if (!isFoe(v, pid, p.o)) {
      const own = p.o === pid, L2 = [ROLE[p.r]].concat(L);
      if (own && v.phase === 'play') {
        const ml = IV.memoryLeft(v, p);
        L2.push(p.seen && ml > 0 ? `👁 The enemy knows this one${v.opts.fade && ml < 9 ? ` for ${plural(ml, 'more turn')}` : ''}.` : p.moved ? 'Hidden. It has moved, so they know it isn\'t a bomb or the flag.' : 'Hidden: the enemy doesn\'t know what it is.');
        if (myTurn(v, pid) && IV.mobile(v, p.r)) { const n = IV.moves(v, p.id).size; L2.push(n ? `It can go to ${plural(n, 'square')} now.` : pieceChecklist(v, pid, p.pos).first.replace('✗ ', 'It can\'t move: ') + '.'); }
        for (const g of intents(v, pid)) for (const t of g.targets) if (t.id === p.id) L2.push(`⚠ ${g.lines.find(x => x.includes(rk(p.r))) || g.lines[0]}`);
      }
      return { title: `${own ? 'Your' : `${v.players[p.o].name}'s`} ${rk(p.r)}`, kind: own ? 'Your piece' : 'Your partner\'s piece', side: own ? 'mine' : 'ally', lines: L2.slice(0, 5) };
    }
    const g = intents(v, pid).find(x => x.id === p.id), owner = v.players[p.o].name;
    let res;
    if (p.r >= 0) {
      const ml = IV.memoryLeft(v, p);
      res = { title: `${owner}'s ${rk(p.r)}`, kind: v.phase === 'over' ? 'Revealed at the end' : `Revealed in a fight${v.opts.fade && ml < 9 ? ` · ⏳ forgotten in ${plural(ml, 'turn')}` : ''}`, side: 'foe', lines: [ROLE[p.r]].concat(L) };
    } else {
      const ch = IV.guess(v, p), top = Object.keys(ch).sort((a, b) => ch[b] - ch[a] || b - a).slice(0, 4);
      L.unshift(`Could be: ${top.map(r => `${NAME[r]} ${pct(ch[r])}`).join(' · ')}${Object.keys(ch).length > top.length ? ' · …' : ''}`);
      res = { title: `${owner}: unknown piece`, kind: p.moved ? '👣 It has moved: not a bomb or the flag' : 'It hasn\'t moved: it could be a bomb or the flag', side: 'foe', lines: L };
    }
    if (sel != null && v.board[sel] >= 0 && v.pieces[v.board[sel]].o === pid && myTurn(v, pid) && IV.moves(v, v.board[sel]).has(cell)) {
      const a = v.pieces[v.board[sel]], o = attackOdds(v, a, p);
      res.lines.push(o.known ? `If your ${NAME[a.r]} attacks: ${o.win >= 0.999 ? 'a sure win' : o.lose >= 0.999 ? 'a sure loss' : 'both fall'}.` : `If your ${NAME[a.r]} attacks: wins ${pct(o.win)}, loses ${pct(o.lose)}${o.both > 0.005 ? `, both fall ${pct(o.both)}` : ''}.`);
    }
    if (g && v.phase === 'play') res.intent = g.lines;
    return res;
  }

  // ---------- real choices: every square the selected piece can go to, side by side ----------
  // [{ to, attack, win, lose, both, bomb, risk, title, sub }] attacks first, then moves (forward first). No "best" mark.
  function options(v, pid, from) {
    const id = v.board[from], p = v.pieces[id]; if (!p || p.o !== pid || !myTurn(v, pid)) return [];
    const F = IV.field(v), dep = F.depth[pid], out = [];
    for (const [to, path] of IV.moves(v, id)) {
      const b = v.board[to], dd = dep(to) - dep(from), way = dd > 0 ? 'forward' : dd < 0 ? 'back' : 'sideways', run = path.length > 1 ? `Run ${path.length} ${way}` : `Step ${way}`;
      if (b >= 0) {
        const e = v.pieces[b], o = attackOdds(v, p, e);
        const sub = o.known ? (o.win >= 0.999 ? 'a sure win' : o.lose >= 0.999 ? 'a sure loss' : 'both fall') : `win ${pct(o.win)} · lose ${pct(o.lose)}${o.bomb > 0.005 ? ` · bomb ${pct(o.bomb)}` : ''}`;
        out.push({ to, attack: true, win: o.win, lose: o.lose, both: o.both, bomb: o.bomb, title: `⚔ Attack ${o.known ? `the ${NAME[e.r]}` : 'the unknown'}${path.length > 1 ? ` (run ${path.length})` : ''}`, sub, dd });
      } else {
        const w = Object.assign({}, v, { board: v.board.slice() }); w.board[from] = -1; w.board[to] = id;
        const risk = danger(w, pid, p, to);
        out.push({ to, attack: false, risk, title: run, sub: risk > 0 ? `next to an enemy: ${pct(risk)} it beats you` : 'no enemy next to it', dd });
      }
    }
    return out.sort((a, b) => b.attack - a.attack || b.dd - a.dd || a.to - b.to);
  }

  // ---------- the 💡 advice line ----------
  // ui: { draft: [[cell, rank], ...] } while you set up. [{ pri, k, text, cell?, sel?, tab? }] most useful first
  function advice(v, pid, ui) {
    const out = [], add = (pri, k, text, o) => out.push(Object.assign({ pri, k, text }, o || {}));
    if (!v || !v.players[pid] || v.phase === 'over' || v.players[pid].out) return out;
    const F = IV.field(v), total = IV.armySize(v);
    if (v.phase === 'setup') {
      if (v.ready[pid]) { const wait = v.players.filter(p => !v.ready[p.id] && !p.out).map(p => p.name); add(10, 'wait', `Your army is in place. Waiting for ${wait.join(' and ') || 'the others'} to hide ${wait.length === 1 ? 'theirs' : 'their armies'}.`); return out; }
      const cells = (ui && ui.draft) || [], placed = cells.length, rest = total - placed, flag = cells.find(x => x[1] === FLAG), army = IV.armyOf(v);
      if (!placed) add(80, 'start', `Hide your ${total} pieces in the lit rows. The flag is safest in the back row with bombs beside it. Or tap Fill the rest for a sound layout.`, { tab: 'fill' });
      else if (!flag) add(70, 'flag', `${placed} of ${total} placed, but not the flag yet. Put it in the back row: fewer sides to guard.`, { tab: 'tray' });
      else {
        const nb = IV.neigh(F, flag[0]), bombs = nb.filter(i => cells.some(x => x[0] === i && x[1] === BOMB)).length, bLeft = army[BOMB] - cells.filter(x => x[1] === BOMB).length;
        if (!bombs && bLeft > 0) add(72, 'guard', `Your flag has no bomb beside it. ${plural(nb.length, 'square')} touch it, and you have ${plural(bLeft, 'bomb')} left: a bomb stops anything but a Miner.`, { cell: flag[0] });
      }
      if (rest) add(50, 'fill', `${rest} of ${total} still to place. Fill the rest puts them in a sound layout around what you placed.`, { tab: 'fill' });
      else add(90, 'lock', `All ${total} placed. Tap two pieces to swap them, then Lock it in.`, { tab: 'lock' });
      return sortA(out);
    }
    if (!myTurn(v, pid)) { add(5, 'watch', `${v.players[v.turn].name} is moving. A piece that moves can't be a bomb or the flag: watch which ones do.`); return out; }
    const mine = v.pieces.filter(p => p.alive && p.o === pid), foes = v.pieces.filter(p => p.alive && isFoe(v, pid, p.o));
    const attacks = []; // every attack you can make now
    for (const p of mine) for (const [to, path] of IV.moves(v, p.id)) { const b = v.board[to]; if (b >= 0) attacks.push({ p, e: v.pieces[b], to, run: path.length > 1, o: attackOdds(v, p, v.pieces[b]) }); }
    // 1. a known flag in reach
    const fl = attacks.find(a => a.e.r === FLAG); if (fl) add(100, 'flag', `${their(v, fl.e.o)[0].toUpperCase() + their(v, fl.e.o).slice(1)} flag is in reach of your ${NAME[fl.p.r]}: take it and that army is out.`, { cell: fl.to, sel: fl.p.pos });
    // 2. your Spy on a known Marshal
    const sp = attacks.find(a => a.p.r === SPY && a.e.r === MARSHAL && a.o.win >= 0.999); if (sp) add(97, 'spy', `Your Spy can take ${their(v, sp.e.o)} Marshal: the Spy wins when it attacks first.`, { cell: sp.to, sel: sp.p.pos });
    // 3. an enemy piece next to your flag
    const flag = mine.find(p => p.r === FLAG);
    if (flag) for (const n of IV.neigh(F, flag.pos)) {
      const b = v.board[n]; if (b < 0 || !isFoe(v, pid, v.pieces[b].o)) continue; const e = v.pieces[b], t = threatOdds(v, e, flag, false); if (t.can <= 0) continue;
      const best = attacks.filter(a => a.e.id === e.id).sort((x, y) => y.o.win - x.o.win)[0];
      add(94, 'flagDanger', `An enemy piece is next to your flag${t.can < 0.999 ? ` (${pct(t.can)} it can move)` : ''}! ${best ? `Attack it with your ${rk(best.p.r)}: wins ${pct(best.o.win)}.` : 'Block it, or bring a strong piece over.'}`, { cell: e.pos, sel: best && best.p.pos });
      break;
    }
    // 4. a sure win on a known piece (the most valuable one)
    const sure = attacks.filter(a => a.o.known && a.o.win >= 0.999 && a.e.r !== FLAG && !(a.p.r === SPY && a.e.r === MARSHAL)).sort((x, y) => VALUE[y.e.r] - VALUE[x.e.r] || VALUE[x.p.r] - VALUE[y.p.r])[0];
    if (sure) add(90, 'take', `Your ${rk(sure.p.r)} can take ${their(v, sure.e.o)} ${rk(sure.e.r)}${sure.run ? ' at the end of a run' : ' next to it'}: a sure win.${sure.e.r === BOMB ? ' Miners defuse bombs.' : ''}`, { cell: sure.to, sel: sure.p.pos });
    // 5. a threat to one of your good pieces
    const thr = [];
    for (const g of intents(v, pid)) for (const t of g.targets) { const d = v.pieces[t.id]; if (d.o !== pid || d.r === FLAG || VALUE[d.r] < 26) continue; const r = t.can * t.win; if (r >= 0.3) thr.push({ e: v.pieces[g.id], d, r, t }); }
    thr.sort((a, b) => b.r * VALUE[b.d.r] - a.r * VALUE[a.d.r]);
    if (thr[0]) {
      const { e, d, r } = thr[0], n = IV.moves(v, d.id).size, away = n ? `Move your ${NAME[d.r]} away (${plural(n, 'square')} to go), or attack first.` : `It is boxed in: guard it.`;
      add(e.r >= 0 && r >= 0.999 ? 92 : 62 + Math.round(r * 20), 'threat', e.r >= 0 ? `${their(v, e.o)[0].toUpperCase() + their(v, e.o).slice(1)} ${rk(e.r)} can reach your ${rk(d.r)}${r >= 0.999 ? ' and beats it' : `: it wins ${pct(r)}`}. ${away}` : `An unknown piece of theirs can reach your ${rk(d.r)}: ${pct(r)} it would win. ${d.seen && IV.memoryLeft(v, d) > 0 ? 'They know what yours is. ' : ''}${away}`, { cell: d.pos, sel: n ? d.pos : null });
    }
    // 6. a known rank you are about to forget (short memory)
    if (v.opts.fade) { const f = foes.filter(p => p.r >= 0 && (VALUE[p.r] >= 55 || p.r === SPY) && IV.memoryLeft(v, p) === 1).sort((a, b) => VALUE[b.r] - VALUE[a.r])[0]; if (f) add(76, 'fade', `Short memory: you'll forget ${their(v, f.o)} ${rk(f.r)} after this turn. Tap this line to see where it stands.`, { cell: f.pos }); }
    // 7. a Miner next to a piece that may be a bomb
    const mn = attacks.filter(a => a.p.r === MINER && !a.o.known && !a.e.moved && a.o.bomb >= 0.12).sort((x, y) => y.o.bomb - x.o.bomb)[0];
    if (mn) add(66, 'miner', `The piece your Miner can reach hasn't moved: ${pct(mn.o.bomb)} it's a bomb. Miners defuse bombs (wins ${pct(mn.o.win)} in all).`, { cell: mn.to, sel: mn.p.pos });
    // 8. a good gamble on an unknown piece
    const gm = attacks.filter(a => !a.o.known && a.p.r !== SCOUT && a.o.win >= 0.6 && a.o.lose <= 0.25).sort((x, y) => (y.o.win - y.o.lose) - (x.o.win - x.o.lose) || VALUE[x.p.r] - VALUE[y.p.r])[0];
    if (gm) add(56, 'gamble', `Your ${rk(gm.p.r)} could attack the unknown piece in its reach: wins ${pct(gm.o.win)}, loses ${pct(gm.o.lose)}${gm.o.bomb > 0.005 ? ` (bomb ${pct(gm.o.bomb)})` : ''}.`, { cell: gm.to, sel: gm.p.pos });
    // 9. probe with a Scout
    const scouts = mine.filter(p => p.r === SCOUT).length, pr = attacks.filter(a => a.p.r === SCOUT && !a.o.known).sort((x, y) => y.e.moved - x.e.moved)[0];
    if (pr) add(50, 'probe', `Probe with a Scout: one can reach an unknown ${pr.e.moved ? 'piece that has moved' : 'piece'}. Scouts are cheap (you have ${scouts}), and the fight shows its rank.`, { cell: pr.to, sel: pr.p.pos });
    // 10. the two-square rule
    const l = v.last[pid]; if (l && l.n >= 3 && v.pieces[l.id] && v.pieces[l.id].alive) add(40, 'rule2', `Two-square rule: your ${NAME[v.pieces[l.id].r]} can't shuttle back again. Move it somewhere new, or move another piece.`, { cell: v.pieces[l.id].pos });
    // 11. the plan
    const kn = foes.filter(p => p.r >= 0).length;
    add(20, 'plan', `You know ${kn} of ${v.players.length === 2 ? 'their' : 'the'} ${foes.length}${v.players.length === 2 ? '' : ' enemy'} pieces. Find out more with Scouts (${scouts} left) or a Sergeant before you risk your Marshal or General.`);
    add(5, 'how', 'Tap one of your pieces, then a gold dot to move or a red ring to attack.');
    return sortA(out);
  }

  // ---------- flows: what a fight gained or cost you ----------
  // e: a 'battle' or 'move' fx event; v: this seat's view of the field right after it.
  // { kind: 'gain'|'loss'|'both'|'flag'|'lost-flag'|'seen', n (pieces: + you took, - you lost), cell, text, mine, foe }
  // brief: leave out the piece counts (the away summary adds its own)
  function flow(e, v, pid, brief) {
    if (!e || !v || !v.players[pid]) return null;
    const total = IV.armySize(v);
    if (e.kind === 'move') { if (!e.shown || !isFoe(v, pid, e.pid)) return null; return { kind: 'seen', n: 0, cell: e.to, text: `👁 ${their(v, e.pid)[0].toUpperCase() + their(v, e.pid).slice(1)} piece ran ${e.path.length} squares: it's a Scout.` }; }
    if (e.kind !== 'battle') return null;
    const usA = IV.allied(v, e.pid, pid), usD = IV.allied(v, e.foe, pid);
    const aWin = ['win', 'defuse', 'flag'].includes(e.res), dWin = ['lose', 'fizzle'].includes(e.res), both = ['both', 'boom'].includes(e.res);
    const foeO = usA ? e.foe : e.pid, you = brief ? '' : `You have ${left(v, pid)} of ${total} left.`, they = brief ? '' : `${They(v, foeO)} ${v.players.length === 2 ? 'have' : 'has'} ${left(v, foeO)} of ${total} left.`;
    const A = `${whose(v, pid, e.pid)} ${rk(e.ra)}`, D = `${whose(v, pid, e.foe)} ${rk(e.rd)}`;
    let gained = ''; if (v.opts.powers) { const w = aWin && e.res !== 'flag' ? e.id : dWin ? e.def : null, wp = w != null ? v.pieces[w] : null, k = wp && wp.alive && Object.keys(wp.pw || {}).find(x => wp.pw[x]); if (k && IV.allied(v, wp.o, pid)) gained = ` ${POWERS[k].icon} It takes ${POWERS[k].name}: ${POWERS[k].text}.`; }
    const cap = s => s[0].toUpperCase() + s.slice(1);
    const out = (kind, n, text) => ({ kind, n, cell: e.to, text: text.replace(/\s+/g, ' ').trim(), mine: left(v, pid), foe: left(v, foeO) });
    if (!usA && !usD) return out('seen', 0, `👁 ${cap(A)} and ${D} fought: ${aWin ? `the ${NAME[e.ra]}` : dWin ? `the ${NAME[e.rd]}` : 'both fell'}${aWin || dWin ? ' won' : ''}. You saw both ranks.`);
    if (e.res === 'flag') return usA ? out('flag', 1, `🏁 ${cap(A)} captured ${their(v, e.foe)} flag!`) : out('lost-flag', -1, `🏳️ ${cap(A)} captured your flag.`);
    if (usA) {
      if (e.res === 'defuse') return out('gain', 1, `⛏️ +1: ${A} defused ${their(v, e.foe)} bomb. ${they}${gained}`);
      if (e.res === 'win') return out('gain', 1, `⚔ +1: ${A} beat ${D}. ${they}${gained}`);
      if (e.res === 'boom') return out('both', 0, `💥 ${cap(A)} blew up ${D}. ${they} ${you}`);
      if (e.res === 'fizzle') return out('loss', -1, `−1: ${D} defused your crawling bomb. ${you}`);
      if (e.res === 'lose') return out('loss', -1, e.rd === BOMB ? `💥 −1: ${A} hit a bomb. ${you} Now you know where that bomb is.` : `−1: ${A} fell to ${D}. ${you} Now you know their ${NAME[e.rd]}.${gained}`);
      return out('both', 0, `Both fall: ${A} and ${D}. ${you} ${they}`);
    }
    if (dWin) return out('gain', 1, `🛡 +1: ${A} attacked ${D} and lost. ${they}${gained}`);
    if (aWin) return out('loss', -1, `−1: ${A} beat ${D}. ${you} Now you know that ${NAME[e.ra]}.`);
    return out('both', 0, `Both fall: ${A} and ${D}. ${you} ${they}`);
  }
  // "while you were away": the others' moves since your last turn. events: fx events in order; v: your view now.
  function away(events, v, pid) {
    const L = [], moves = {};
    for (const e of events || []) {
      if ((e.kind === 'move' || e.kind === 'battle') && e.pid !== pid) moves[e.pid] = (moves[e.pid] || 0) + 1;
      if (e.kind === 'battle' && e.pid !== pid) { const f = flow(e, v, pid, true); if (f) L.push([f.kind === 'seen' ? 5 : 9, f.text]); }
      else if (e.kind === 'move' && e.pid !== pid) { const f = flow(e, v, pid); if (f) L.push([6, f.text]); }
      else if (e.kind === 'out') L.push([10, `🏳️ ${e.pid === pid ? 'Your army' : v.players[e.pid].name} is out. ${e.why || ''}`.trim()]);
    }
    const who = Object.keys(moves); if (who.length) L.push([3, `👣 ${who.map(o => `${v.players[o].name} moved ${moves[o] === 1 ? 'once' : moves[o] + ' times'}`).join(', ')}.`]);
    if (v.players[pid] && !v.players[pid].out && v.phase === 'play') L.push([1, `You have ${left(v, pid)} of ${IV.armySize(v)} pieces left.`]);
    return L.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  // ---------- the guided first game: coach cards on the real field ----------
  // target: CSS selectors, the first one on screen glows. wait: 'act' moves on by itself when you place pieces.
  const TOUR = [
    { id: 'goal', title: 'Capture their flag', target: '#chips', text: 'Every army hides its ranks. You see yours; theirs show only the <b>veil</b>. Capture an enemy <b>flag</b> to knock that army out. This strip shows each army and how many pieces it has left.' },
    { id: 'home', title: 'Your home rows', target: '#hint', text: 'Your whole army hides in the <b>lit rows</b> at your end of the field. Drag the field to turn it, pinch or scroll to zoom, and 🎯 brings you back.' },
    { id: 'ranks', title: 'Higher beats lower', target: '#panel .tray', text: 'These are your pieces, with how many of each. A higher number beats a lower one, and equal ranks both fall. Two tricks: the <b>Spy (1)</b> beats the Marshal when it attacks, and only a <b>Miner (3)</b> survives a bomb.' },
    { id: 'try', title: 'Try it now', target: '#fillBtn, #panel .tray', wait: 'act', text: 'Tap a piece above, then a lit square. Or tap <b>Fill the rest</b> to place everything in a sound layout. <b>Presets ▾</b> has Fortress, Blitz and Trickster. The tour moves on when you place something.' },
    { id: 'lock', title: 'Swap, then lock it in', target: '#lockBtn', text: 'Tap two of your pieces to swap them, or drag one. When you like it, <b>Lock it in</b>. Next time, Presets ▾ has <b>My last setup</b>.' },
    { id: 'key', title: 'The piece key', target: '#keyBtn', text: '🔑 lists every rank, how many you have, and what it beats. Keep it handy until the numbers feel natural.' },
    { id: 'cards', title: 'Look before you leap', target: '#report, #reportBtn', text: '<b>Hover or tap any piece</b> for its card. An unknown enemy shows what it could be: a piece that has moved (👣) is never a bomb or the flag. The <b>field report</b> counts what each army has left.' },
    { id: 'moves', title: 'One move a turn', target: '#hint', text: 'Move one piece one square: up, down, left or right, never into a lake. <b>Scouts</b> run any distance in a straight line. The <b>two-square rule</b>: no piece goes back and forth between the same two squares more than 3 times in a row.' },
    { id: 'options', title: 'This battle\'s options', target: '#keyBtn', text: '' },
    { id: 'advice', title: 'The 💡 line', target: '#coachLine', text: 'The 💡 line suggests a useful next move, with the numbers. <b>Tap it</b> to see where. ✕ turns it off (back on from ☰). Replay this tour from ☰ or How to play.' }
  ];
  const OPTION_TEXT = {
    quick: '<b>Quick battle</b>: 8 pieces each, so every one counts.',
    movingBombs: '<b>Crawling bombs</b>: bombs creep one square. One that walks into an enemy blows up both, unless the enemy is a Miner.',
    powers: '<b>Powers</b>: a piece that wins a fight takes the beaten piece\'s power for one use: 🏃 Dash, ⛏️ Defuse, 🗡️ Assassin, 💥 Blast or ⭐ Veteran. Its icon shows on the block.',
    fade: '<b>Short memory</b>: a revealed rank shows for 3 turns (⏳ counts down), then the veil comes back, for bots too.',
    teams: '<b>2 vs 2</b>: your partner sits opposite. You see each other\'s ranks and never fight.'
  };
  const optionsOn = o => Object.keys(OPTION_TEXT).filter(k => o && o[k]);
  const optionText = keys => keys.map(k => OPTION_TEXT[k]).join('<br>');
  // the steps for a battle with these options (the options step only when one is on)
  function tourSteps(opts) { const on = optionsOn(opts); return TOUR.filter(s => s.id !== 'options' || on.length).map(s => (s.id === 'options' ? Object.assign({}, s, { text: optionText(on) }) : s)); }
  // after the tour: one card the first time an option is on. seen: the option keys already explained
  function optionStep(opts, seen) { const on = optionsOn(opts).filter(k => !(seen || []).includes(k)); return on.length ? Object.assign({}, TOUR.find(s => s.id === 'options'), { title: on.length > 1 ? 'New options this battle' : 'A new option this battle', text: optionText(on), keys: on }) : null; }

  const IVHelp = { ROLE, attackOdds, threatOdds, foeReach, danger, intents, status, pieceChecklist, moveChecklist, setupChecklist, card, options, advice, flow, away, TOUR, OPTION_TEXT, tourSteps, optionStep, optionsOn };
  if (typeof module !== 'undefined' && module.exports) module.exports = IVHelp; else root.IVHelp = IVHelp;
})(typeof window !== 'undefined' ? window : globalThis);
