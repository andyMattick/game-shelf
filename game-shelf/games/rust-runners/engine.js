/* Rust Runners — rules engine and bots (no DOM; runs in the browser as window.RR and in Node).
 * A desert highway, 7 lanes wide, scrolls toward Haven. Each player drives 3 rigs (sizes 4, 5, 6).
 * Everyone drives at the same time. Each turn every driver rolls 3 dice, secretly picks one die and one rig that
 * hasn't driven yet this round (3 turns = 1 round, so each rig drives once a round) and where it goes. When everyone
 * is ready, all picks are shown and every rig moves at once. Rigs that start on the road may add the road die if they
 * stay on the road. Rigs that end on the same space ram; a rig that stops right behind a rival fires at it; once per leg a drone
 * can stun a rival rig so it loses a drive. A thunderstorm chases from behind and
 * swallows anything it reaches. First rig to Haven wins, or be the last driver with a rig left. */
(function (root) {
  'use strict';
  const COLS = 7, FINISH = 84, STORM_GAP = 20, LEG = 24, TRACK_EXTRA = 16, MAX_ROUNDS = 70, TURNS = 3;
  const SIZES = [4, 5, 6];
  const RIG_NAMES = { 4: 'Buggy', 5: 'Pickup', 6: 'Big Rig' };
  const TEAMS = {
    dog: { name: 'Biscuit', color: '#ff5a4e' },
    cat: { name: 'Mittens', color: '#2fd3c5' },
    bunny: { name: 'Clover', color: '#ffc93c' },
    fox: { name: 'Ember', color: '#a77bff' }
  };

  // ---------- rng ----------
  function rand(st) { st.seed = (st.seed + 0x6D2B79F5) | 0; let t = st.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const d6 = st => 1 + Math.floor(rand(st) * 6);
  const clone = s => JSON.parse(JSON.stringify(s));
  const defined = o => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; }; // plain JSON: no undefined fields

  // ---------- track ----------
  // each row is a 7-char string: R road, D dirt, X rock (blocked)
  function buildTrack(st) {
    const rows = [];
    let center = 3, drift = 0;
    for (let r = 0; r <= FINISH + TRACK_EXTRA; r++) {
      if (r > 4 && r % 3 === 0) { drift += (rand(st) - 0.5) * 1.2; drift = Math.max(-1, Math.min(1, drift)); center = Math.max(2, Math.min(4, Math.round(center + drift * 0.7))); }
      let row = '';
      for (let c = 0; c < COLS; c++) row += Math.abs(c - center) <= 1 ? 'R' : 'D';
      if (r > 3 && r < FINISH - 1) {
        const arr = row.split('');
        for (let c = 0; c < COLS; c++) if (arr[c] === 'D' && rand(st) < 0.1) arr[c] = 'X';
        row = arr.join('');
      }
      rows.push(row);
    }
    // make sure no row is fully blocked and no two rocks fully wall a lane pair
    return rows.map(row => (row.split('').filter(x => x !== 'X').length < 3 ? row.replace(/X/g, 'D') : row));
  }
  const cell = (st, r, c) => (r < 0 || r >= st.track.length || c < 0 || c >= COLS) ? 'X' : st.track[r][c];
  const isRoad = (st, r, c) => cell(st, r, c) === 'R';

  // ---------- setup ----------
  function newGame(opts) {
    const st = { v: 0, seed: (opts.seed != null ? opts.seed : Math.random() * 2 ** 31) | 0, phase: 'plan', round: 1, sub: 1, turn: 1,
      hands: {}, orders: {}, players: [], cars: [], hulks: [], storm: -3, leg: 0, log: [], fx: { seq: 0 }, fxq: [], winner: null, track: null, last: null };
    st.gid = st.seed; // fixed game id: the seed itself changes with every random roll
    st.track = buildTrack(st);
    const used = new Set();
    const ps = (opts.players || []).slice(0, 4);
    if (ps.length < 2) throw new Error('Need at least 2 drivers.');
    ps.forEach((p, i) => {
      let team = p.pet && TEAMS[p.pet] && !used.has(p.pet) ? p.pet : Object.keys(TEAMS).find(k => !used.has(k)); used.add(team);
      st.players.push({ id: i, name: (p.name || TEAMS[team].name).slice(0, 16), pet: team, bot: !!p.bot, cid: p.cid || null, droneLeg: -1, out: false });
    });
    // starting grid: three rows; each player's rigs spread over lanes
    const n = st.players.length;
    const order = [1, 5, 3, 0, 6, 2, 4]; for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    st.players.forEach((p, i) => SIZES.forEach((size, k) => {
      const row = k === 2 ? 0 : k === 1 ? 1 : 2; // big rigs start at the back, buggies in front
      const c = order[(i + k * n) % COLS];
      st.cars.push({ id: st.cars.length, pid: p.id, size, row, col: c, state: 'run', moved: false });
    }));
    for (const car of st.cars) { while (st.cars.filter(o => o !== car && o.row === car.row && o.col === car.col).length >= 1) car.col = (car.col + 1) % COLS; }
    // rusty hulks on the road
    for (let r = 6; r < FINISH - 2; r += 4 + Math.floor(rand(st) * 4)) {
      const lanes = [0, 1, 2, 3, 4, 5, 6].filter(c => st.track[r][c] !== 'X');
      st.hulks.push({ row: r, col: lanes[Math.floor(rand(st) * lanes.length)] });
    }
    log(st, `🏁 Engines roar. The storm is coming. Everyone drives at once: pick a die and a rig, then wait for the reveal.`);
    startTurn(st);
    return st;
  }

  function log(st, t, who) { st.log.push({ t, who: who == null ? null : who, r: st.round }); if (st.log.length > 80) st.log.shift(); }
  function fx(st, kind, data) { st.fx = Object.assign({ seq: (st.fx.seq || 0) + 1, kind, turn: st.turn }, data || {}); st.fxq = (st.fxq || []).concat([st.fx]).slice(-40); } // fxq lets other screens replay every animation they missed
  const carsAt = (st, r, c) => st.cars.filter(k => k.state !== 'gone' && k.row === r && k.col === c);
  const hulkAt = (st, r, c) => st.hulks.some(h => h.row === r && h.col === c);
  const isWreckSpot = (st, r, c, self) => hulkAt(st, r, c) || st.cars.some(k => k !== self && k.state === 'wreck' && k.row === r && k.col === c);
  const leaderRow = st => Math.max(...st.cars.filter(k => k.state === 'run').map(k => k.row), st.storm + 1);
  /* Storm forecast. The storm creeps 1 row at the end of every round (3 turns), and it never falls more than STORM_GAP rows
   * behind the leader (it jumps forward at the end of any turn if the leader gets too far ahead).
   * edges[k-1] = the furthest row it will have swallowed by the end of round k from now (k = 1 is this round),
   * assuming nobody pulls further ahead. A rig on that row or behind it is gone by then unless it moves. */
  function stormForecast(st, rounds) {
    const pull = leaderRow(st) - STORM_GAP, edges = [];
    for (let k = 1; k <= (rounds || 3); k++) edges.push(Math.max(st.storm + k, pull));
    const roundsLeft = row => { for (let k = 0; k < edges.length; k++) if (row <= edges[k]) return k + 1; return null; };
    const thisTurn = row => row <= Math.max(st.storm, pull);
    return { edges, pull, roundsLeft, thisTurn, lastInRound: st.sub === TURNS, turnsLeftInRound: TURNS - st.sub + 1 };
  }
  const running = (st, pid) => st.cars.filter(k => k.pid === pid && k.state === 'run');
  const alive = (st, pid) => st.cars.some(k => k.pid === pid && k.state !== 'gone');
  const active = st => st.players.filter(p => !p.out).map(p => p.id);

  // ---------- movement ----------
  // all destinations reachable in exactly L steps; each step goes 1 row forward and 0/±1 lanes. Uses the board as it
  // stands while everyone plans. Can't pass through a running rig; passing/landing on a wreck needs a crash roll.
  function reach(st, car, L, roadOnly) {
    let layer = new Map([[car.col, { crashes: 0, path: [] }]]);
    for (let k = 1; k <= L; k++) {
      const next = new Map();
      const r = car.row + k;
      for (const [c, info] of layer) for (const dc of [-1, 0, 1]) {
        const nc = c + dc; const t = cell(st, r, nc);
        if (t === 'X') continue;
        if (roadOnly && t !== 'R') continue;
        const here = carsAt(st, r, nc).filter(o => o !== car);
        const last = k === L;
        if (!last && here.some(o => o.state === 'run')) continue;           // can't drive through a running rig
        if (last && here.length >= 2) continue;                             // a space holds 2 rigs
        const crash = isWreckSpot(st, r, nc, car) ? 1 : 0;
        const cand = { crashes: info.crashes + crash, path: info.path.concat([[r, nc]]) };
        const prev = next.get(nc);
        if (!prev || cand.crashes < prev.crashes || (cand.crashes === prev.crashes && Math.abs(dc) === 0)) next.set(nc, cand);
      }
      layer = next;
      if (!layer.size) break;
    }
    const out = [];
    for (const [c, info] of layer) if (info.path.length === L) out.push({ row: car.row + L, col: c, crashes: info.crashes, path: info.path });
    return out;
  }

  function moveOptions(st, carId, dieIdx) {
    const car = st.cars[carId]; if (!car || st.phase !== 'plan') return [];
    const hand = st.hands[car.pid], v = hand && hand.dice[dieIdx];
    if (!v || car.state !== 'run' || car.moved) return [];
    const opts = reach(st, car, v, false).map(o => Object.assign(o, { bonus: false }));
    if (hand.road && isRoad(st, car.row, car.col)) for (const o of reach(st, car, v + hand.road, true)) opts.push(Object.assign(o, { bonus: true }));
    return opts;
  }
  function pairDice(st, pid) {
    const h = st.hands[pid]; if (!h) return null; const d = h.dice;
    for (let a = 0; a < d.length; a++) for (let b = a + 1; b < d.length; b++) if (d[a] === d[b]) return [a, b];
    return null;
  }
  const droneReady = (st, pid) => st.players[pid].droneLeg < st.leg && running(st, pid).length > 0;
  const droneTargets = (st, pid) => droneReady(st, pid) ? st.cars.filter(k => k.pid !== pid && k.state === 'run').map(k => k.id) : [];
  const repairable = (st, pid) => pairDice(st, pid) ? st.cars.filter(k => k.pid === pid && k.state === 'wreck' && st.cars.filter(o => o.state === 'run' && o.row === k.row && o.col === k.col).length < 2).map(k => k.id) : [];
  const movable = (st, pid) => running(st, pid).filter(k => !k.moved && [0, 1, 2].some(i => moveOptions(st, k.id, i).length));
  // does this player have any real choice this turn? if not, they pass automatically
  const hasChoice = (st, pid) => movable(st, pid).length > 0 || repairable(st, pid).length > 0 || droneTargets(st, pid).length > 0;

  // ---------- turns ----------
  function startTurn(st) {
    st.hands = {}; st.orders = {};
    for (const pid of active(st)) {
      const dice = [d6(st), d6(st), d6(st)];
      const road = running(st, pid).some(k => !k.moved && isRoad(st, k.row, k.col)) ? d6(st) : null;
      st.hands[pid] = { dice, road };
      if (!hasChoice(st, pid)) { st.orders[pid] = { pass: true, auto: true }; log(st, `🛞 ${st.players[pid].name} has no rig that can drive this turn.`, pid); }
    }
    if (!waitingFor(st).length && st.phase === 'plan') resolve(st);
  }
  const waitingFor = st => st.phase !== 'plan' ? [] : active(st).filter(pid => !st.orders[pid]);

  // an order: { t:'order', car, die, row, col, bonus } to drive, { t:'order', repair: carId } to fix a wreck with a pair,
  // or { t:'order', pass: true }. Any of them may add drone: carId (once per leg). Returns an error message or null.
  function checkOrders(st, pid, act) {
    if (st.phase !== 'plan') return 'The race is over.';
    if (!act || act.t !== 'order') return 'Not an order.';
    const P = st.players[pid]; if (!P || P.out) return 'You have no rigs left.';
    if (st.orders[pid]) return 'You are already locked in.';
    if (act.drone != null && !droneTargets(st, pid).includes(act.drone)) return 'The drone can\'t reach that rig.';
    if (act.repair != null) return repairable(st, pid).includes(act.repair) ? null : 'You need a pair to fix that rig.';
    if (act.pass) return null;
    const car = st.cars[act.car]; if (!car || car.pid !== pid) return 'Pick one of your rigs.';
    if (car.moved) return 'That rig already drove this round.';
    if (![0, 1, 2].includes(act.die)) return 'Pick a die.';
    return moveOptions(st, act.car, act.die).some(o => o.row === act.row && o.col === act.col && o.bonus === !!act.bonus) ? null : 'That rig can\'t get there.';
  }
  function legal(st, pid) {
    const A = [];
    if (!waitingFor(st).includes(pid)) return A;
    const drones = [null].concat(droneTargets(st, pid));
    for (const dr of drones) {
      const extra = dr == null ? {} : { drone: dr };
      A.push(Object.assign({ t: 'order', pass: true }, extra));
      for (const id of repairable(st, pid)) A.push(Object.assign({ t: 'order', repair: id }, extra));
      for (const car of running(st, pid)) for (let i = 0; i < 3; i++) for (const o of moveOptions(st, car.id, i)) A.push(Object.assign({ t: 'order', car: car.id, die: i, row: o.row, col: o.col, bonus: o.bonus }, extra));
    }
    return A;
  }
  const isLegal = (st, pid, act) => !checkOrders(st, pid, act);

  function apply(state, pid, act) {
    const err = checkOrders(state, pid, act); if (err) throw new Error(err);
    const st = clone(state); st.v++;
    const o = { };
    if (act.drone != null) o.drone = act.drone;
    if (act.repair != null) o.repair = act.repair;
    else if (act.pass) o.pass = true;
    else { const opt = moveOptions(st, act.car, act.die).find(x => x.row === act.row && x.col === act.col && x.bonus === !!act.bonus); Object.assign(o, { car: act.car, die: act.die, row: act.row, col: act.col, bonus: !!act.bonus, path: opt.path }); }
    st.orders[pid] = o;
    if (!waitingFor(st).length) resolve(st);
    return st;
  }

  // everyone is ready: drones, fixes, then every rig drives at once, then rams, then shots, then the storm
  function resolve(st) {
    const nm = car => `${st.players[car.pid].name}'s ${RIG_NAMES[car.size]}`;
    const ids = Object.keys(st.orders).map(Number).sort((a, b) => a - b);
    // the reveal: everyone's picks at once
    const picks = ids.map(pid => { const o = st.orders[pid], h = st.hands[pid] || { dice: [] };
      return o.repair != null ? { pid, kind: 'repair', car: o.repair, dice: h.dice, pair: pairDice(st, pid) } : o.pass ? { pid, kind: 'pass', auto: !!o.auto, dice: h.dice } : { pid, kind: 'move', car: o.car, die: h.dice[o.die], dieIdx: o.die, road: o.bonus ? h.road : null, dice: h.dice, drone: o.drone, row: o.row, col: o.col, path: o.path }; }); // row/col/path are for the on-screen reveal only
    picks.forEach(p => { if (st.orders[p.pid].drone != null) p.drone = st.orders[p.pid].drone; defined(p); });
    st.last = { turn: st.turn, picks: picks.map(p => defined({ pid: p.pid, kind: p.kind, car: p.car, die: p.die, road: p.road, drone: p.drone })) };
    fx(st, 'reveal', { picks });
    // 1. drones strike first. A hit stuns the rig (it isn't wrecked): it loses its drive this round, or next round
    //    if it already drove. A rig stunned now doesn't drive this turn.
    const stunnedNow = new Set();
    for (const pid of ids) {
      const o = st.orders[pid]; if (o.drone == null) continue;
      st.players[pid].droneLeg = st.leg;
      const tgt = st.cars[o.drone];
      if (tgt.state !== 'run') { log(st, `🛸 ${st.players[pid].name}'s drone finds ${nm(tgt)} already wrecked.`, pid); continue; }
      const already = tgt.moved;
      const roll = d6(st), hit = roll >= tgt.size;
      if (hit) { tgt.stun = true; stunnedNow.add(tgt.id); if (already) tgt.stunNext = true; else tgt.moved = true; log(st, `🛸 ${st.players[pid].name}'s drone rolls ${roll} and stuns ${nm(tgt)}: it loses its drive ${already ? 'next round' : 'this round'}!`, pid); }
      else log(st, `🛸 ${st.players[pid].name}'s drone rolls ${roll} and misses ${nm(tgt)}.`, pid);
      fx(st, 'drone', { pid, target: tgt.id, roll, hit, next: hit && already });
    }
    // 2. fixes
    for (const pid of ids) {
      const o = st.orders[pid]; if (o.repair == null) continue;
      const car = st.cars[o.repair]; if (car.state !== 'wreck') continue;
      if (st.cars.filter(k => k.state === 'run' && k.row === car.row && k.col === car.col).length >= 2) { log(st, `🔧 ${st.players[pid].name} can't get the ${RIG_NAMES[car.size]} going: the space is jammed.`, pid); continue; }
      car.state = 'run'; car.moved = true; car.stun = false; car.stunNext = false;
      log(st, `🔧 ${st.players[pid].name} spends a pair of ${st.hands[pid].dice[pairDice(st, pid)[0]]}s to fix the ${RIG_NAMES[car.size]}.`, pid); fx(st, 'repair', { pid, car: car.id });
    }
    // 3. everyone drives at once (paths were planned on the board as it stood; wrecks along the way need crash rolls)
    const moves = [], movers = [];
    for (const pid of ids) {
      const o = st.orders[pid]; if (o.car == null) continue;
      const car = st.cars[o.car]; if (car.state !== 'run') { log(st, `💤 ${nm(car)} was wrecked before it could drive.`, pid); continue; }
      if (stunnedNow.has(car.id)) { log(st, `💫 ${nm(car)} is stunned and stays put.`, pid); continue; }
      car.moved = true;
      moves.push({ pid, car, from: [car.row, car.col], path: o.path, bonus: o.bonus });
    }
    const wrecksNow = st.cars.filter(k => k.state === 'wreck').map(k => [k.row, k.col]);
    const wreckAt = (r, c, self) => hulkAt(st, r, c) || wrecksNow.some(([a, b]) => a === r && b === c && !(self.row === r && self.col === c && self.state === 'wreck'));
    const list = [];
    for (const m of moves) {
      const { car } = m; let done = [], crashed = false; const events = [];
      for (const [r, c] of m.path) {
        if (wreckAt(r, c, car)) {
          const roll = d6(st); events.push({ kind: 'crash', at: [r, c], roll, ok: roll >= 4 });
          if (roll < 4) { crashed = true; break; }
        }
        done.push([r, c]);
      }
      const end = done.length ? done[done.length - 1] : m.from;
      car.row = end[0]; car.col = end[1];
      if (crashed) { car.state = 'wreck'; log(st, `💥 ${nm(car)} rolls ${events[events.length - 1].roll} smashing into a wreck and crashes!`, m.pid); }
      else { log(st, `${m.bonus ? '⚡' : '🛞'} ${nm(car)} drives ${m.path.length} to row ${car.row}${m.bonus ? ' on the road' : ''}.`, m.pid); movers.push(car); }
      list.push({ pid: m.pid, car: car.id, from: m.from, path: done, events, bonus: m.bonus });
    }
    if (list.length) fx(st, 'moves', { list });
    // 4. rams: rivals that end on the same space. Everyone there rolls a die + size; the highest stays and the rest are wrecked.
    //    Ties go to a rig that was already there; rigs that rolled in together re-roll a tie.
    const squares = new Map();
    for (const car of movers) squares.set(car.row + ',' + car.col, [car.row, car.col]);
    for (const [, [r, c]] of squares) {
      const here = st.cars.filter(k => k.state === 'run' && k.row === r && k.col === c);
      if (new Set(here.map(k => k.pid)).size < 2) continue;
      const moved = new Set(movers.map(k => k.id));
      let rolls = here.map(k => ({ car: k.id, pid: k.pid, size: k.size, roll: d6(st), stay: !moved.has(k.id) }));
      rolls.forEach(x => (x.total = x.roll + x.size));
      let top = Math.max(...rolls.map(x => x.total)), best = rolls.filter(x => x.total === top);
      const rerolls = [];
      while (best.length > 1 && !best.some(x => x.stay) && new Set(best.map(x => x.pid)).size > 1) {
        best.forEach(x => { x.roll = d6(st); x.total = x.roll + x.size; }); rerolls.push(best.map(x => ({ car: x.car, roll: x.roll, total: x.total })));
        top = Math.max(...best.map(x => x.total)); best = best.filter(x => x.total === top);
      }
      const win = best.find(x => x.stay) || best[0];
      const wrecked = rolls.filter(x => x.pid !== win.pid).map(x => x.car);
      wrecked.forEach(id => (st.cars[id].state = 'wreck'));
      const W = st.cars[win.car];
      log(st, `💢 Ram! ${rolls.map(x => `${nm(st.cars[x.car])} ${x.total}`).join(' vs ')}. ${nm(W)} ${win.stay ? 'holds the road' : 'wins'} and ${wrecked.length > 1 ? 'wrecks the others' : 'wrecks ' + nm(st.cars[wrecked[0]])}!`, W.pid);
      fx(st, 'ram', { at: [r, c], rolls: rolls.map(x => ({ car: x.car, pid: x.pid, roll: x.roll, total: x.total, stay: x.stay })), rerolls, winner: win.car, wrecked });
    }
    // 5. shots: a rig that drove and stopped right behind a rival fires at it (the easiest target if two). All shots fly at once.
    const shots = [];
    for (const car of movers) {
      if (car.state !== 'run') continue;
      const ahead = st.cars.filter(o => o.state === 'run' && o.pid !== car.pid && o.row === car.row + 1 && o.col === car.col).sort((a, b) => a.size - b.size);
      if (ahead.length) shots.push({ car, tgt: ahead[0] });
    }
    for (const s of shots) {
      const roll = d6(st), hit = roll > s.tgt.size;
      s.hit = hit; s.roll = roll;
      log(st, `🔫 ${nm(s.car)} fires (${roll}) and ${hit ? 'wrecks' : 'misses'} ${nm(s.tgt)}${hit ? '!' : '.'}`, s.car.pid);
      fx(st, 'shoot', { pid: s.car.pid, car: s.car.id, target: s.tgt.id, roll, hit });
    }
    shots.forEach(s => { if (s.hit) s.tgt.state = 'wreck'; });
    // 6. anyone in Haven? the furthest one wins; a dead heat goes to a die roll
    const home = st.cars.filter(k => k.state === 'run' && k.row >= FINISH);
    if (home.length) {
      const far = Math.max(...home.map(k => k.row)); const best = home.filter(k => k.row === far);
      const w = best[Math.floor(rand(st) * best.length)];
      finish(st, w.pid, `🏆 ${st.players[w.pid].name}'s ${RIG_NAMES[w.size]} roars into Haven! ${st.players[w.pid].name} wins!`);
      return;
    }
    endTurn(st);
  }

  function endTurn(st) {
    const lead = leaderRow(st);
    const before = st.storm;
    const roundEnd = st.sub === TURNS;
    st.storm = Math.max(st.storm + (roundEnd ? 1 : 0), lead - STORM_GAP);
    const eaten = [];
    if (st.storm > before) for (const k of st.cars) if (k.state !== 'gone' && k.row <= st.storm) {
      k.state = 'gone'; eaten.push(k.id); log(st, `🌩️ The storm swallows ${st.players[k.pid].name}'s ${RIG_NAMES[k.size]}.`, k.pid);
    }
    if (st.storm > before) fx(st, 'storm', { from: before, to: st.storm, eaten });
    const newLeg = Math.floor(Math.max(0, lead) / LEG);
    if (newLeg > st.leg) { st.leg = newLeg; log(st, `🛸 New stretch of highway: every drone is recharged.`); }
    for (const p of st.players) if (!p.out && !alive(st, p.id)) { p.out = true; log(st, `☠️ ${p.name} is out of rigs.`, p.id); }
    checkWinner(st);
    if (st.phase !== 'plan') return;
    st.turn++;
    if (roundEnd) { st.round++; st.sub = 1; for (const k of st.cars) { k.moved = !!k.stunNext && k.state === 'run'; k.stun = k.moved; k.stunNext = false; } } else st.sub++;
    if (st.round > MAX_ROUNDS) { const best = st.cars.filter(k => k.state !== 'gone').sort((a, b) => b.row - a.row)[0]; finish(st, best ? best.pid : null, '🌩️ The storm closes in on everyone. The rig furthest ahead takes it.'); return; }
    startTurn(st);
  }
  function checkWinner(st) {
    if (st.phase !== 'plan') return;
    const left = st.players.filter(p => !p.out && alive(st, p.id));
    if (left.length === 1) finish(st, left[0].id, `🏆 ${left[0].name} is the last driver standing!`);
    else if (!left.length) { const best = st.cars.slice().sort((a, b) => b.row - a.row)[0]; finish(st, best.pid, `🏆 The storm took everyone, but ${st.players[best.pid].name} got furthest.`); }
  }
  function finish(st, pid, text) { st.phase = 'over'; st.winner = pid; st.hands = {}; st.orders = {}; log(st, text, pid); fx(st, 'win', { pid }); }

  // ---------- bot ----------
  // The bot's own random stream: seeded from a hash of what every driver can see (the turn, the seat and where every
  // rig is), never from the game's dice (st.seed). So a bot only reads the state, a log of orders replays the race
  // exactly, and the dice still to come can't steer it.
  function botRand(st, pid) {
    let h = 0x811c9dc5;
    const mix = n => { h ^= n & 0xffff; h = Math.imul(h, 0x01000193); h ^= n >>> 16; h = Math.imul(h, 0x01000193); };
    mix(st.turn); mix(pid + 1); for (const k of st.cars) { mix(k.row + 1); mix(k.col); mix(k.state === 'run' ? 1 : k.state === 'wreck' ? 2 : 3); }
    let s = h | 0;
    return () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // the bot can't see anyone else's pick, so it plays the board as it stands
  function botOrders(st, pid) {
    if (!waitingFor(st).includes(pid)) return null;
    const brand = botRand(st, pid);
    const lead = leaderRow(st);
    let drone;
    const dts = droneTargets(st, pid);
    if (dts.length) {
      const sc = id => { const k = st.cars[id]; return k.row * 2 + (7 - k.size) * 6; };
      const best = dts.slice().sort((a, b) => sc(b) - sc(a))[0], k = st.cars[best];
      const legEnding = (lead % LEG) > LEG - 5;
      if (k.size <= 4 || legEnding || k.row > FINISH - 12) drone = best;
    }
    const withDrone = a => (drone != null ? Object.assign(a, { drone }) : a);
    // score every (rig, die, destination) and take the best
    const fc = stormForecast(st, 3);
    const unmoved = running(st, pid).filter(k => !k.moved);
    let best = null, bestS = -1e9;
    for (const car of unmoved) {
      // a rig the storm reaches soon wants to drive now
      const left = fc.roundsLeft(car.row), urgent = left === 1 ? 14 : left === 2 ? 5 : 0;
      for (let i = 0; i < 3; i++) for (const o of moveOptions(st, car.id, i)) {
        const gain = o.row - car.row;
        let s = gain * 3 + urgent + (o.row >= FINISH ? 1000 : 0) - o.crashes * 9;
        const foe = carsAt(st, o.row, o.col).filter(x => x.state === 'run' && x.pid !== pid);
        if (foe.length) { const w = winChance(car.size, foe[0].size, true); s += w * 22 - (1 - w) * 18; }
        if (st.cars.some(x => x.state === 'run' && x.pid !== pid && x.row === o.row + 1 && x.col === o.col)) s += 3;
        if (st.cars.some(x => x.state === 'run' && x.pid !== pid && x.row === o.row - 1 && x.col === o.col)) s -= 3;
        const danger = car.row - st.storm; if (danger < 9) s += gain * (9 - danger) * 0.5;
        s += isRoad(st, o.row, o.col) ? 2 : 0;
        s -= Math.abs(o.col - 3) * 0.3;
        // save big dice for when they're needed: a small die on a safe rig is fine early in the round
        s += (brand() - 0.5) * 0.01;
        if (s > bestS) { bestS = s; best = { t: 'order', car: car.id, die: i, row: o.row, col: o.col, bonus: o.bonus }; }
      }
    }
    const reps = repairable(st, pid).filter(id => st.cars[id].row > st.storm + 4);
    if (reps.length && (!best || bestS < 14)) return withDrone({ t: 'order', repair: reps.sort((a, b) => st.cars[b].row - st.cars[a].row)[0] });
    if (best) return withDrone(best);
    return withDrone({ t: 'order', pass: true });
  }
  const botAction = botOrders;
  // attacker's odds in a ram: a die + size each; ties go to a rig that was already there
  function winChance(a, d) { let w = 0; for (let x = 1; x <= 6; x++) for (let y = 1; y <= 6; y++) if (x + a > y + d) w++; return w / 36; }

  const RR = { COLS, FINISH, STORM_GAP, LEG, SIZES, TURNS, RIG_NAMES, TEAMS, newGame, legal, isLegal, checkOrders, waitingFor, apply, botOrders, botAction, moveOptions, reach, carsAt, cell, isRoad, isWreckSpot, leaderRow, pairDice, winChance, stormForecast, droneTargets, repairable, movable };
  if (typeof module !== 'undefined' && module.exports) module.exports = RR; else root.RR = RR;
})(typeof window !== 'undefined' ? window : globalThis);
