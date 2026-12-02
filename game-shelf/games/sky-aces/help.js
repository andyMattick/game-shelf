/* Sky Aces: the game explains itself. Pure functions over one pilot's view (view(st, pid)), shared by the UI and the
 * tests. They never change the state they are given, and they read only what that seat may see (the same no-peek rule
 * as the bots): the enemy's unspotted targets, which enemy flak guns are real, the cards in other pilots' hands, the
 * decks and the dice to come are all hidden.
 * - view: the seat's view of the state (hidden things blanked out);
 * - planeStatus / targetStatus / statusLines: a status line for each plane, target and flak gun you own;
 * - choices: the real options for one of your planes with the dice you rolled, side by side with their trade-offs;
 * - intents: what each enemy plane will most likely do on its next turn, from the bots' own move picker run on what
 *   you can see ("Next Ravens turn: on a roll of 3 or 5 it gets on your Falcons 1's tail");
 * - advice: the 💡 "what to do next" line, most useful first, with its numbers;
 * - launchChecklist / flyChecklist: every requirement of a blocked take-off, flight, landing or bombing run, with a
 *   tick or a cross ("✗ 5 squares away: your dice are 2 and 3");
 * - flow: the words for each gain and loss (cards, targets spotted and bombed, victories, flak shown);
 * - away: the "while you were away" summary of the others' turns;
 * - TOUR: the steps of the guided first game. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const SA = node ? require('./engine.js') : root.SA;
  const { W, H, DIRS, SQUADRONS, SIDES } = SA;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const pct = x => Math.round(x * 100) + '%';
  const sq = SA.sqName;
  const clone = s => JSON.parse(JSON.stringify(s));
  const done = items => { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; };
  const mark = (items, key, ok, text) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : '✗ ') + text });
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  const listOr = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1];
  const listAnd = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const kindWord = k => k === 'bridge' ? 'bridge' : 'factory';

  // ---------- the seat's view ----------
  const sideOfPid = (st, pid) => st.players[pid].side;
  const planeName = (st, p) => `${SQUADRONS[p.sq].name} ${p.id - p.sq * 3 + 1}`;
  const isMine = (st, pid, p) => st.players[pid].sq.includes(p.sq);
  const flying = p => p.state === 'air';
  const alive = p => p.state === 'air' || p.state === 'ground';
  /* What pilot pid may see: enemy targets nobody on their side has spotted lose their place and kind, enemy flak guns
   * that haven't fired lose whether they are real, other pilots' cards become '?' (the count shows), the decks and the
   * discards become counts of '?', and the dice generator's seed is gone. Everything else is on the board. */
  function view(st, pid) {
    const v = clone(st), side = sideOfPid(st, pid);
    v.me = pid; v.seed = 0;
    for (const t of v.targets) if (t.side !== side && !t.seen && !t.dead) { t.x = -1; t.y = -1; t.kind = null; t.hidden = true; }
    for (const s of v.sq) {
      if (SQUADRONS[s.id].side !== side) for (const a of s.aa) if (!a.shown) a.hit = null;
      s.deck = s.deck.map(() => '?'); s.discard = s.discard.map(() => '?');
    }
    for (const p of v.planes) if (!isMine(v, pid, p)) p.hand = p.hand.map(() => '?');
    return v;
  }

  // ---------- small helpers over a view ----------
  const myPlanes = (v, pid) => v.planes.filter(p => isMine(v, pid, p));
  const foeTargets = (v, side) => v.targets.filter(t => t.side !== side);
  const freeHome = (v, p) => SA.landingCells(SQUADRONS[p.sq]).filter(([x, y]) => !SA.planeAt(v, x, y, p.id));
  function homeDist(v, p) { const h = freeHome(v, p); return h.length ? Math.min(...h.map(c => dist(c, [p.x, p.y]))) : null; }
  const canLandNow = p => p.fought || p.crossed;
  function attackOn(v, p, x, y, face) {
    const [dx, dy] = DIRS[face], t = SA.planeAt(v, x + dx, y + dy, p.id);
    return t && flying(t) && SA.sideOf(t) !== SA.sideOf(p) ? { t, angle: SA.angle({ face }, t) } : null;
  }
  // hazy enemy ground a route would look over (squares not yet seen by your side)
  function newSeen(v, p, path) {
    const m = v.scout[SA.sideOf(p)], got = new Set();
    for (const [x, y] of [[p.x, p.y]].concat(path)) for (let dy = -SA.SPOT; dy <= SA.SPOT; dy++) for (let dx = -SA.SPOT; dx <= SA.SPOT; dx++) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < W && b < H && m[b * W + a] === '0') got.add(b * W + a); }
    return got.size;
  }
  const angleName = a => ({ head: 'Head-on', tail: 'Tail', side: 'Side' }[a]);
  const flakNote = o => o.risk >= 100 ? ' · ✗ flies over a gun that has shown it is real: shot down' : o.risk ? ` · passes ${plural(o.risk, 'untested flak gun')} (2 in 4 are real)` : '';
  // memo per (state version, seat, what)
  const memo = new Map();
  function cached(key, fn) { if (memo.has(key)) return memo.get(key); const r = fn(); memo.set(key, r); if (memo.size > 600) memo.delete(memo.keys().next().value); return r; }
  const vkey = (v, pid, what) => `${what}:${v.gid}:${v.v}:${v.fx && v.fx.seq}:${pid}`;
  const dests = (v, p, n) => cached(`d:${v.gid}:${v.v}:${p.id}:${n}`, () => SA.destinations(v, p, n));

  // ---------- status lines ----------
  function planeStatus(v, pid, id) {
    const p = v.planes[id], mine = isMine(v, pid, p), name = planeName(v, p);
    if (p.state === 'down') return { id, level: 'down', text: `${name}: shot down` };
    if (p.state === 'ground') return { id, level: 'ok', text: `${name} · on the airfield at ${sq(p.x, p.y)} · takes off with ${SA.handSize(p)} cards` };
    const bits = [`${name}${SA.rank(p) ? ' (' + SA.rank(p) + ')' : ''}`, `facing ${SA.FACE_NAME[p.face]}`];
    let level = 'ok';
    if (mine) {
      const b = SA.bursts(p), other = p.hand.filter(c => c[0] !== 'B').map(SA.cardName);
      bits.push(p.hand.length ? `${plural(p.hand.length, 'card')}: ${b.length ? 'Burst ' + b.sort((a, c) => a - c).join(', ') : 'no Burst'}${other.length ? ' · ' + other.join(', ') : ''}` : 'no cards');
      if (!b.length) { level = 'danger'; const d = homeDist(v, p); bits.push(`⚠ no Burst left: ${canLandNow(p) ? `land to rearm${d != null ? ` (${plural(d, 'square')} home)` : ''}` : 'cross No Man\'s Land or fight, then land to rearm'}`); }
      else if (p.hand.length === 1) { level = 'warn'; bits.push('⚠ 1 card left: land soon to rearm'); }
    } else bits.push(plural(p.hand.length, 'card'));
    return { id, level, text: bits.join(' · ') };
  }
  function targetStatus(v, pid, t) {
    const side = sideOfPid(v, pid);
    if (t.side === side) return { id: t.id, level: t.dead ? 'down' : t.seen ? 'warn' : 'ok', text: t.dead ? `Your ${kindWord(t.kind)} at ${sq(t.x, t.y)}: bombed` : t.seen ? `Your ${kindWord(t.kind)} at ${sq(t.x, t.y)}: ⚠ the enemy has spotted it` : `Your ${kindWord(t.kind)} at ${sq(t.x, t.y)}: still hidden from the enemy` };
    if (t.hidden) return { id: t.id, level: 'unk', text: 'An enemy target, not found yet: fly next to it to spot it' };
    return { id: t.id, level: t.dead ? 'down' : 'ok', text: t.dead ? `Enemy ${kindWord(t.kind)} at ${sq(t.x, t.y)}: bombed` : `Enemy ${kindWord(t.kind)} at ${sq(t.x, t.y)}: spotted. End a flight on it with a Burst to bomb it` };
  }
  function statusLines(v, pid) {
    const side = sideOfPid(v, pid), out = [];
    for (const p of myPlanes(v, pid)) out.push(Object.assign({ what: 'plane' }, planeStatus(v, pid, p.id)));
    for (const t of v.targets.filter(t => t.side === side)) out.push(Object.assign({ what: 'target' }, targetStatus(v, pid, t)));
    const guns = v.sq.filter(s => v.players[pid].sq.includes(s.id)).flatMap(s => s.aa);
    out.push({ what: 'flak', level: 'ok', text: `Your flak: ${guns.filter(a => a.hit).length} real guns and ${guns.filter(a => !a.hit).length} duds (${guns.filter(a => a.shown).length} shown to the enemy)` });
    return out;
  }

  // ---------- real choices for one plane ----------
  // [{ k, die, n, dest, text, trade, score }] the best of each kind of move with the dice left, side by side
  function choices(v, pid, id) {
    return cached(vkey(v, pid, 'ch' + id), () => {
      const p = v.planes[id]; if (!p || v.step !== 'move' || v.turn !== pid || !v.toMove.includes(id)) return [];
      const side = SA.sideOf(p), b = SA.bursts(p).sort((a, c) => a - c), best = {}, foes = v.planes.filter(q => flying(q) && SA.sideOf(q) !== side);
      const hazy = []; { const m = v.scout[side]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x] === '0') hazy.push([x, y]); }
      const put = c => { if (!best[c.k] || c.score > best[c.k].score) best[c.k] = c; };
      const seenDie = new Set();
      v.dice.forEach((n, d) => {
        if (v.used[d] || seenDie.has(n)) return; seenDie.add(n);
        for (const o of dests(v, p, n)) {
          if (o.risk >= 100) continue;
          const base = { die: d, n, dest: o };
          if (o.land) { put(Object.assign({}, base, { k: 'land', text: `Land at ${sq(o.x, o.y)}`, trade: `rearm: takes off again with ${SA.handSize(p)} fresh cards${flakNote(o)}`, score: (b.length ? 20 : 90) - o.risk * 5 })); continue; }
          const tg = foeTargets(v, side).find(t => !t.dead && !t.hidden && t.x === o.x && t.y === o.y);
          if (tg && b.length) { const left = SA.targetsLeft(v, tg.side); put(Object.assign({}, base, { k: 'bomb', text: `Bomb the ${kindWord(tg.kind)} at ${sq(o.x, o.y)}`, trade: `uses your Burst ${b[0]}; ${left - 1 ? `${left - 1} enemy target${left - 1 > 1 ? 's' : ''} left after it` : 'the last one: you win'}${flakNote(o)}`, score: 100 - o.risk * 5 })); }
          const at = attackOn(v, p, o.x, o.y, o.face);
          if (at && b.length) {
            const odds = SA.attackOdds(p, at.angle, at.t.hand.length), nm = planeName(v, at.t);
            const trade = at.angle === 'head' ? `you fire your Burst ${b[b.length - 1]}: ${pct(odds.win)} they can't match it, ${pct(odds.lose)} they beat it and you go down` : at.angle === 'tail' ? `any Burst hits unless they hold a Loop: ${pct(odds.win)} they don't (they have ${plural(at.t.hand.length, 'card')})` : `any Burst hits unless they hold a Roll Out: ${pct(odds.win)} they don't (they have ${plural(at.t.hand.length, 'card')})`;
            put(Object.assign({}, base, { k: 'attack', text: `${angleName(at.angle)} attack on ${nm}`, trade: trade + flakNote(o), score: 60 + 40 * (odds.win - odds.lose) - o.risk * 5, angle: at.angle, odds, foe: at.t.id }));
          } else if (b.length && !at) {
            const g = SA.groundTargets(v, Object.assign({}, p, { x: o.x, y: o.y }));
            if (g.length) put(Object.assign({}, base, { k: 'strafe', text: `Strafe the parked ${SQUADRONS[g[0].sq].name} plane`, trade: `uses your Burst ${b[0]}; a plane on the ground can't shoot back${flakNote(o)}`, score: 70 - o.risk * 5 }));
          }
          if (!at && !tg && foes.length) {
            const d = Math.min(...foes.map(q => dist([q.x, q.y], [o.x, o.y])));
            if (o.risk === 0) put(Object.assign({}, base, { k: 'safe', text: `Keep clear at ${sq(o.x, o.y)}`, trade: `${plural(d, 'square')} from the nearest enemy plane${b.length ? '' : ': no Burst left to fight with'}`, score: b.length ? (d <= 6 ? 12 : 2) : 40 + d }));
          }
          if (!at && !tg) {
            const k = newSeen(v, p, o.path);
            if (!k && b.length && hazy.length) { const h = Math.min(...hazy.map(c => dist(c, [o.x, o.y]))); if (o.risk === 0) put(Object.assign({}, base, { k: 'advance', text: `Head ${side === 0 ? 'east' : 'west'} to ${sq(o.x, o.y)}`, trade: `${plural(h, 'square')} short of the hazy ground, where enemy targets hide`, score: 20 - h })); }
            if (k > 0 && b.length) put(Object.assign({}, base, { k: 'scout', text: `Scout to ${sq(o.x, o.y)}`, trade: `looks over ${plural(k, 'hazy square')} where enemy targets may hide${flakNote(o)}`, score: 30 + k - o.risk * 6 }));
          }
        }
      });
      return Object.values(best).sort((a, c) => c.score - a.score).slice(0, 4);
    });
  }

  // ---------- intents: what each enemy plane will most likely do next turn ----------
  /* The bots' own move picker (SA.botAction) on your view, once for each roll from 1 to 6, as if it were that plane's
   * turn. Its cards are hidden, so each unknown card counts as a Burst 3 ("if it still has Burst cards"). */
  function intents(v, pid) {
    return cached(vkey(v, pid, 'int'), () => {
      const side = sideOfPid(v, pid), out = [];
      if (v.phase !== 'play') return out;
      for (const q of v.planes.filter(p => flying(p) && SA.sideOf(p) !== side)) {
        const o = SA.ownerOf(v, q), c = clone(v);
        c.planes[q.id].hand = c.planes[q.id].hand.map(x => x === '?' ? 'B3' : x);
        Object.assign(c, { turn: o, step: 'move', fight: null, toMove: [q.id], phase: 'play' });
        const rolls = [];
        for (let n = 1; n <= 6; n++) {
          c.dice = [n]; c.used = [false];
          let a = null; try { a = SA.botAction(c, o); } catch (e) { a = null; }
          if (!a || a.t !== 'fly') continue;
          const end = a.path[a.path.length - 1], face = a.face != null ? a.face : SA.endFace(q, a.path);
          const r = { n, x: end[0], y: end[1], face, path: a.path, k: 'move' };
          const land = SA.validRoute(c, c.planes[q.id], n, a.path, a.face);
          if (land && land.land) r.k = 'land';
          else {
            const at = attackOn(c, c.planes[q.id], end[0], end[1], face);
            const tg = v.targets.find(t => t.side === side && !t.dead && t.seen && t.x === end[0] && t.y === end[1]);
            if (tg) Object.assign(r, { k: 'bomb', target: tg.id });
            else if (at && isMine(v, pid, at.t)) Object.assign(r, { k: 'attack', angle: at.angle, foe: at.t.id });
            else if (at) Object.assign(r, { k: 'attack', angle: at.angle, foe: at.t.id, partner: true });
            else { const g = SA.groundTargets(c, Object.assign({}, c.planes[q.id], { x: end[0], y: end[1] })); if (g.length) Object.assign(r, { k: 'strafe', foe: g[0].id }); }
          }
          rolls.push(r);
        }
        if (!rolls.length) continue;
        const key = r => r.k + ':' + (r.foe != null ? r.foe : r.target != null ? 't' + r.target : r.k === 'move' || r.k === 'land' ? '' : '');
        const groups = new Map(); for (const r of rolls) { const k = key(r); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
        const rank = k => k.startsWith('bomb') ? 4 : k.startsWith('attack') ? 3 : k.startsWith('strafe') ? 2 : k.startsWith('land') ? 1 : 0;
        const list = [...groups.entries()].sort((a, b) => rank(b[0]) - rank(a[0]) || b[1].length - a[1].length);
        const [k0, g0] = list[0], first = g0[0], nm = planeName(v, q), owner = SQUADRONS[q.sq].name;
        const rollsTxt = g => g.length === 6 ? 'on any roll' : `on a roll of ${listOr(g.map(r => r.n))}`;
        const threat = /^(bomb|attack|strafe)/.test(k0);
        let text;
        if (first.k === 'bomb') { const t = v.targets[first.target]; text = `Next ${owner} turn: ${rollsTxt(g0)} ${nm} can bomb your ${kindWord(t.kind)} at ${sq(t.x, t.y)}`; }
        else if (first.k === 'attack') { const f = v.planes[first.foe]; text = `Next ${owner} turn: ${rollsTxt(g0)} ${nm} gets a ${first.angle === 'tail' ? 'tail' : first.angle === 'head' ? 'head-on' : 'side'} shot on ${first.partner ? 'your partner\'s' : 'your'} ${planeName(v, f)}`; }
        else if (first.k === 'strafe') { const f = v.planes[first.foe]; text = `Next ${owner} turn: ${rollsTxt(g0)} ${nm} can strafe your parked ${planeName(v, f)}`; }
        else {
          // where it heads on most rolls
          const most = list.slice().sort((a, b) => b[1].length - a[1].length)[0][1], mid = most[Math.floor(most.length / 2)];
          text = mid.k === 'land' ? `Next ${owner} turn: ${nm} most likely heads home to land (${most.length} of 6 rolls)` : `Next ${owner} turn: ${nm} most likely flies toward ${sq(mid.x, mid.y)} (${most.length} of 6 rolls)`;
        }
        const show = threat ? first : list.slice().sort((a, b) => b[1].length - a[1].length)[0][1][0];
        out.push({ p: q.id, owner: o, threat, k: first.k, rolls: g0.map(r => r.n), from: [q.x, q.y], to: [show.x, show.y], path: show.path, foe: first.foe, target: first.target, text, all: rolls });
      }
      return out.sort((a, b) => b.threat - a.threat || b.rolls.length - a.rolls.length);
    });
  }

  // ---------- the advice line ----------
  // [{ pri, k, text, plane?, cell?: [x, y], die?, dest? }] most useful first
  function advice(v, pid) {
    const out = [], add = (pri, k, text, o) => out.push(Object.assign({ pri, k, text }, o || {}));
    if (!v || v.phase !== 'play' || !v.players[pid]) return out;
    const side = sideOfPid(v, pid), me = v.players[pid];
    const actor = v.step === 'fight' && v.fight ? v.fight.waiting : v.turn;
    if (actor !== pid) {
      const who = v.players[actor];
      // (what the enemy may do next waits for your own turn: their planes are moving now)
      add(30, 'wait', `${who.name} ${v.step === 'fight' ? 'is deciding a dogfight' : who.side === side ? '(your partner) is flying' : 'is flying'}. Tap an enemy plane to see what it may do next.`);
      return sortA(out);
    }
    if (v.step === 'fight') {
      const f = v.fight, a = v.planes[f.a], d = f.d != null ? v.planes[f.d] : null;
      if (f.step === 'strafe') { const t = v.planes[f.targets[0]]; add(95, 'strafe', `Strafe the parked ${planeName(v, t)}: it costs your lowest Burst (${Math.min(...SA.bursts(a))}) and it can't shoot back.`, { plane: t.id }); }
      else if (f.step === 'head') {
        const mine = SA.bursts(d).filter(x => x >= f.bid).sort((x, y) => x - y), up = mine.find(x => x > f.bid);
        add(95, 'reply', up != null ? `They fired a Burst ${f.bid}. Beat it with your Burst ${up} and ${planeName(v, a)} goes down.` : `They fired a Burst ${f.bid}. Match it with your Burst ${f.bid}: both miss and you both fly on.`, { plane: a.id });
      } else {
        const b = SA.bursts(a).sort((x, y) => x - y), odds = SA.attackOdds(a, f.kind, d.hand.length), nm = planeName(v, d);
        if (f.kind === 'side') add(95, 'shoot', `Side shot on ${nm}: fire your lowest Burst (${b[0]}). It hits unless they hold a Roll Out: ${pct(odds.win)} they don't.`, { plane: d.id });
        else if (f.kind === 'tail') add(95, 'shoot', `On ${nm}'s tail: fire your lowest Burst (${b[0]}). It hits unless they hold a Loop: ${pct(odds.win)} they don't.`, { plane: d.id });
        else if (odds.win >= odds.lose) add(95, 'shoot', `Head-on with ${nm}: your highest Burst is ${b[b.length - 1]}. ${pct(odds.win)} they can't match it, ${pct(odds.lose)} they beat it. Fire!`, { plane: d.id });
        else add(95, 'hold', `Head-on with ${nm}: your highest Burst is only ${b[b.length - 1]}, and ${pct(odds.lose)} they beat it. Holding fire is safer.`, { plane: d.id });
      }
      return sortA(out);
    }
    const mineP = myPlanes(v, pid), up = mineP.filter(flying), ground = mineP.filter(p => p.state === 'ground');
    const foeT = foeTargets(v, side), found = foeT.filter(t => !t.hidden).length, left = foeT.filter(t => !t.dead).length;
    const hazyDir = side === 0 ? 'east' : 'west';
    if (v.step === 'start') {
      if (!up.length && ground.length) add(90, 'launch', `Your planes are on the airfield. Tap Take off: each goes up with ${SA.handSize(ground[0])} cards (Bursts shoot and bomb; Roll Out and Loop dodge).`, { plane: ground[0].id });
      for (const p of up) {
        const b = SA.bursts(p), d = homeDist(v, p);
        if (!b.length) add(85, 'home', `${planeName(v, p)} has ${p.hand.length ? 'no Burst cards' : 'no cards'} left: ${canLandNow(p) ? `fly it home and land to rearm (${d != null ? plural(d, 'square') + ' to your airfield' : 'your airfield is full'}).` : 'cross No Man\'s Land or fight first, then land at home to rearm.'}`, { plane: p.id });
        else if (p.hand.length === 1) add(60, 'low', `${planeName(v, p)} has 1 card left: land at your airfield soon (${d != null ? plural(d, 'square') : 'full'} away) to rearm.`, { plane: p.id });
      }
      const near = [];
      for (const p of up) if (SA.bursts(p).length) for (const t of foeT) if (!t.dead && !t.hidden) near.push({ p, t, d: dist([p.x, p.y], [t.x, t.y]) });
      near.sort((a, b) => a.d - b.d);
      if (near.length && near[0].d <= 6) add(80, 'bomb', `The enemy ${kindWord(near[0].t.kind)} at ${sq(near[0].t.x, near[0].t.y)} is ${plural(near[0].d, 'square')} from ${planeName(v, near[0].p)}. Roll, then end right on it with a Burst to bomb it.`, { plane: near[0].p.id, cell: [near[0].t.x, near[0].t.y] });
      else if (found < left + foeT.filter(t => t.dead).length && up.length) add(50, 'scout', `${found} of 3 enemy targets found. Fly over the hazy ground to the ${hazyDir}: a plane spots everything 1 square around it.`);
      const t = intents(v, pid).find(i => i.threat);
      if (t) add(55, 'watch', `Watch out. ${t.text}.`, { plane: t.p, cell: t.to });
      if (up.length && ground.length && up.length < 3) add(40, 'more', `${plural(ground.length, 'plane')} still on the airfield. More planes up means more dice: ${up.length} up rolls ${Math.max(2, up.length)}, ${up.length + 1} up rolls ${Math.max(2, up.length + 1)}.`);
      if (up.length) add(20, 'roll', `Roll: ${Math.max(2, up.length)} dice, one for each plane up (at least two). Each plane then flies exactly one die's number.`);
      return sortA(out);
    }
    if (v.step === 'move') {
      const opts = [];
      for (const id of v.toMove) for (const c of choices(v, pid, id)) opts.push(Object.assign({ plane: id }, c));
      opts.sort((a, b) => b.score - a.score);
      const o = opts[0];
      if (o) {
        const nm = planeName(v, v.planes[o.plane]), what = o.text.replace(/^./, c => c.toLowerCase());
        add(o.k === 'bomb' ? 95 : o.k === 'attack' ? 70 + Math.round(20 * (o.odds.win - o.odds.lose)) : o.k === 'land' && o.score >= 80 ? 85 : o.k === 'strafe' ? 75 : o.k === 'safe' ? 30 : o.k === 'advance' ? 40 : 50, o.k,
          `With the ${o.n}, ${nm} can ${o.k === 'attack' ? (o.angle === 'tail' ? 'get on the tail of ' + planeName(v, v.planes[o.foe]) : 'make a ' + what) : what}: ${o.trade}.`, { plane: o.plane, die: o.die, dest: o.dest, cell: [o.dest.x, o.dest.y] });
      }
      add(10, 'fly', 'Tap a lit square to fly there. Planes fly exactly the die\'s number; stopping short costs a turn on the spot.');
      return sortA(out);
    }
    return sortA(out);
  }
  const sortA = a => a.sort((x, y) => y.pri - x.pri);

  // ---------- checklists for blocked actions (each agrees with SA.isLegal) ----------
  // taking off with a plane of squadron sqId
  function launchChecklist(v, pid, sqId) {
    const items = [], name = SQUADRONS[sqId].name;
    const turn = v.phase === 'play' && v.turn === pid && v.step !== 'fight';
    mark(items, 'turn', turn, turn ? 'your turn' : 'planes take off on your own turn');
    if (!turn) return done(items);
    mark(items, 'start', v.step === 'start', v.step === 'start' ? 'before you roll' : 'take off comes before the roll: next turn');
    mark(items, 'own', v.players[pid].sq.includes(sqId), v.players[pid].sq.includes(sqId) ? `the ${name} are yours` : `the ${name} belong to another pilot`);
    const ps = v.planes.filter(p => p.sq === sqId), g = ps.filter(p => p.state === 'ground').length, a = ps.filter(flying).length, d = ps.filter(p => p.state === 'down').length;
    mark(items, 'ground', g > 0, g ? `${plural(g, 'plane')} on the airfield` : `no ${name} plane on the airfield (${a} flying${d ? `, ${d} down` : ''})`);
    return done(items);
  }
  /* flying plane id to square (x, y) with the dice left. The kind follows the square: an enemy target you have spotted
   * is a bombing run (it needs a Burst), your own airfield's squares are a landing, anything else is a flight. */
  function flyChecklist(v, pid, id, x, y) {
    const items = [], p = v.planes[id], side = p ? SA.sideOf(p) : 0;
    const tg = p && foeTargets(v, side).find(t => !t.dead && !t.hidden && t.x === x && t.y === y);
    const home = p && SA.landingCells(SQUADRONS[p.sq]).some(([a, b]) => a === x && b === y);
    const kind = tg ? 'bomb' : home ? 'land' : 'fly';
    const turn = v.phase === 'play' && v.turn === pid && v.step === 'move';
    mark(items, 'turn', turn, turn ? 'your flight' : 'planes fly after you roll, on your turn');
    if (!turn || !p) return Object.assign(done(items), { kind });
    const toFly = v.toMove.includes(id);
    mark(items, 'plane', toFly, toFly ? `${planeName(v, p)} still has its flight` : `${planeName(v, p)} has ${flying(p) && isMine(v, pid, p) ? 'flown this turn' : 'no flight this turn'}`);
    if (!toFly) return Object.assign(done(items), { kind });
    const free = v.dice.map((n, i) => ({ n, i })).filter(o => !v.used[o.i]), max = Math.max(0, ...free.map(o => o.n));
    const occ = SA.planeAt(v, x, y, p.id);
    mark(items, 'free', !occ, occ ? `${sq(x, y)} has a plane on it (${planeName(v, occ)})` : `${sq(x, y)} is clear`);
    const d = dist([p.x, p.y], [x, y]);
    const dl = listAnd(free.map(o => o.n).sort((a, b) => a - b));
    mark(items, 'range', d <= max, d <= max ? `${plural(d, 'square')} away: a die of ${d}${d < max ? '+' : ''} reaches (your dice: ${dl})` : `${plural(d, 'square')} away: your dice are ${dl}`);
    if (kind === 'land') {
      const ok = canLandNow(p);
      mark(items, 'earned', ok, ok ? (p.fought ? 'it has fought this flight' : 'it has crossed No Man\'s Land') : 'land only after a fight or crossing No Man\'s Land');
    }
    if (kind === 'bomb') { const b = SA.bursts(p); mark(items, 'burst', b.length > 0, b.length ? `a Burst to drop (Burst ${Math.min(...b)})` : 'no Burst card left to drop'); }
    // the rules' last word: a route of exactly the die's number (stopping short only to turn or land)
    const legal = free.some(o => dests(v, p, o.n).some(m => m.x === x && m.y === y && (kind !== 'land' || m.land) && (kind !== 'bomb' || !m.land)));
    if (items.every(i => i.ok) && !legal) mark(items, 'route', false, kind === 'land' ? 'no route that ends on it with the dice left (landing may stop short, but not pass through planes)' : 'no route of exactly the dice there (other planes are in the way, and no doubling back)');
    return Object.assign(done(items), { kind });
  }

  // ---------- resource flows: the words for each gain and loss ----------
  /* f: an fx record; st: the state right after the action that made it (a view is fine); pid: the seat watching.
   * Returns { k, text, mine, n?, cards?, side? } or null. */
  function flow(f, st, pid) {
    const side = sideOfPid(st, pid), who = q => st.players[SA.ownerOf(st, q)], P = id => st.planes[id];
    const mineP = q => isMine(st, pid, q), yours = q => q && SA.sideOf(q) === side;
    if (f.kind === 'launch') { const p = P(f.p), n = p.hand.length; return { k: 'cards', mine: mineP(p), n, text: mineP(p) ? `🛫 ${planeName(st, p)} takes off: +${plural(n, 'card')} (hand ${n})` : `🛫 ${who(p).name}'s ${planeName(st, p)} takes off with ${plural(n, 'card')}` }; }
    if (f.kind === 'roll') return { k: 'dice', mine: f.pid === pid, text: `🎲 ${f.pid === pid ? 'You rolled' : st.players[f.pid].name + ' rolled'} ${listAnd(f.dice)}` };
    if (f.kind === 'fly') {
      const p = P(f.p), bits = [];
      for (const a of f.flak || []) bits.push(a.hit ? `💥 Flak at ${sq(a.x, a.y)} is a real gun${f.down ? `: ${planeName(st, p)} is shot down` : ''}` : `💨 Flak at ${sq(a.x, a.y)} was a dud`);
      if (f.land) bits.push(mineP(p) ? `🛬 ${planeName(st, p)} lands at ${sq(p.x, p.y)}: next take-off brings ${plural(SA.handSize(p), 'fresh card')}` : `🛬 ${who(p).name}'s ${planeName(st, p)} lands to rearm`);
      if (!bits.length) return null;
      return { k: f.down ? 'lost' : f.land ? 'land' : 'flak', mine: mineP(p), text: bits.join(' · ') };
    }
    if (f.kind === 'spot') {
      const ts = f.targets.map(i => st.targets[i]), finder = st.players[f.pid].side;
      const n = st.targets.filter(t => t.side !== finder && (t.seen || t.dead)).length;
      if (finder === side) return { k: 'spot', mine: true, n, text: `👀 Enemy ${listAnd(ts.map(t => `${kindWord(t.kind)} at ${sq(t.x, t.y)}`))} spotted: ${n} of 3 enemy targets found` };
      return { k: 'spot', mine: false, n, text: `⚠ The ${SIDES[finder].name} spotted your ${listAnd(ts.map(t => `${kindWord(t.kind)} at ${sq(t.x, t.y)}`))}` };
    }
    if (f.kind === 'bomb') {
      const t = st.targets[f.target], p = P(f.p), n = 3 - SA.targetsLeft(st, t.side);
      if (yours(p)) return { k: 'bomb', mine: true, n, text: `💥 ${planeName(st, p)} bombs the ${kindWord(t.kind)} at ${sq(t.x, t.y)} (Burst ${f.v} spent): ${n} of 3 enemy targets down${n < 3 ? `, ${3 - n} to go` : ''}` };
      return { k: 'bomb', mine: false, n, text: `💥 Your ${kindWord(t.kind)} at ${sq(t.x, t.y)} is bombed: ${3 - n} of your 3 targets left` };
    }
    if (f.kind === 'shot') { const a = P(f.a); return { k: 'card', mine: mineP(a), cards: a.hand.length, text: mineP(a) ? `🔫 Burst ${f.v} fired: ${planeName(st, a)} has ${plural(a.hand.length, 'card')} left` : `🔫 ${planeName(st, a)} fires a Burst ${f.v}` }; }
    if (f.kind === 'dodge') { const d = P(f.d); return { k: 'card', mine: mineP(d), cards: d.hand.length, text: `🌀 ${planeName(st, d)} plays Roll Out: the shot misses${mineP(d) ? ` (${plural(d.hand.length, 'card')} left)` : ''}` }; }
    if (f.kind === 'loop') { const d = P(f.p); return { k: 'card', mine: mineP(d), cards: d.hand.length, text: `🔄 ${planeName(st, d)} plays Loop and swings onto the attacker's tail` }; }
    if (f.kind === 'strafe') { const a = P(f.a); return { k: 'card', mine: mineP(a), cards: a.hand.length, text: `🔫 ${planeName(st, a)} strafes the airfield (Burst ${f.v} spent)` }; }
    if (f.kind === 'down') {
      const v = P(f.p), by = P(f.by), s = SA.sideOf(by), n = st.kills[s];
      const rank = by.kills >= 2 ? ': a Double Ace (8 cards next take-off)' : by.kills === 1 ? ': an Ace (6 cards next take-off)' : '';
      return { k: 'victory', mine: s === side, n, side: s, text: s === side ? `✈ ${planeName(st, v)} goes down. ${planeName(st, by)} scores${rank}. ${SIDES[s].name}: ${plural(n, 'victory', 'victories')}` : `✈ Your ${planeName(st, v)} goes down (${SIDES[s].name}: ${plural(n, 'victory', 'victories')})` };
    }
    return null;
  }

  // ---------- while you were away ----------
  // lines: flow records (from flow()) of the other pilots' turns since your last; short lines, the most important first
  function away(lines, v, pid) {
    const L = [], seen = new Set();
    const pri = { bomb: 10, victory: 9, lost: 9, spot: 8, flak: 5, land: 4, cards: 3 };
    for (const f of lines) { if (!f || !pri[f.k] || seen.has(f.text)) continue; seen.add(f.text); L.push([pri[f.k] + (f.mine ? 0 : 0.5), f.text]); }
    const t = intents(v, pid).find(i => i.threat); if (t) L.push([7, `⚠ ${t.text}`]);
    return L.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  // ---------- the guided first game ----------
  // coach cards on the real board, in the order of a first turn. target: a CSS selector to highlight (the first match
  // on screen); wait: 'act' moves on by itself once you do the thing (take off); fly: the camera goes to one of your
  // planes ('plane') or the nearest enemy flak gun ('flak'), and a ring (#tourSpot) marks it on the board.
  const TOUR = [
    { id: 'goal', title: 'How to win', target: '.team.foe .tgts', text: 'Bomb all <b>three enemy targets</b>: two factories and a bridge, hidden in the enemy half. These marks show them: <b>?</b> until you find one. After 30 rounds, most targets and victories wins.' },
    { id: 'planes', title: 'Your squadrons', target: '.team.mine .sqs', text: 'You fly two squadrons of three biplanes. Grey planes wait on the airfield; bright ones are flying. A plane that is shot down is gone for good.' },
    { id: 'try', title: 'Try it now', target: '#tools', wait: 'act', text: 'Tap <b>Take off</b>. The plane goes up with <b>4 cards</b>. You can send up as many as you like before you roll.' },
    { id: 'cards', title: 'Your cards', target: '#hand', text: '<b>Burst</b> cards shoot (and drop bombs). <b>Roll Out</b> dodges a side shot. <b>Loop</b> turns the tables when someone is on your tail. Each card is used once.' },
    { id: 'roll', title: 'Roll and fly', target: '#mainBtn', text: '<b>Roll</b> gives one die for each plane in the air (at least two). Each plane takes one die and flies <b>exactly</b> that many squares, no diagonals. It ends facing the way it flew, or stops short to turn (1 move a quarter turn).' },
    { id: 'fight', title: 'Dogfights', target: '#tourSpot', fly: 'plane', text: 'End next to an enemy plane and <b>facing</b> it to attack. From the <b>side</b> or <b>tail</b>, any Burst hits unless they dodge. <b>Head-on</b>, the higher Burst wins. One victory makes an <b>Ace</b> (6 cards).' },
    { id: 'find', title: 'Find and bomb', target: '.team.foe .tgts', text: 'Enemy ground you have not seen is <b>hazy</b>. Fly next to a target (diagonals count) to spot it. Then end a flight <b>right on it</b> with a Burst card to bomb it. Keep a Burst for it!' },
    { id: 'flak', title: 'Flak guns', target: '#tourSpot', fly: 'flak', text: 'Each airfield has <b>4 flak guns</b>: 2 real, 2 duds. Only their owner knows which (<b>?</b> on the map). Fly over an enemy gun and it fires: a real one shoots you down. Lit squares warn you with <b>flak?</b>.' },
    { id: 'land', title: 'Land to rearm', target: '#hand', text: 'Out of cards, or out of Bursts? After a fight or crossing <b>No Man\'s Land</b>, land on an empty square of your own airfield (you may stop short to land). The next take-off brings a fresh hand.' },
    { id: 'advice', title: 'Help on screen', target: '#coachLine', text: 'The <b>💡 line</b> suggests a next move and says why. Tap it to see where. Hover or tap any plane or square for its card: enemy planes show what they may do <b>next turn</b>. Replay this tour from ☰.' }
  ];

  const SAHelp = { clearCache: () => memo.clear(), view, planeName, planeStatus, targetStatus, statusLines, choices, intents, advice, launchChecklist, flyChecklist, flow, away, TOUR };
  if (node) module.exports = SAHelp; else root.SAHelp = SAHelp;
})(typeof window !== 'undefined' ? window : globalThis);
