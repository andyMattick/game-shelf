/* Rust Runners: the game explains itself. Pure functions over one driver's view (view(st, pid)), shared by the UI and
 * the tests. They never change the state they are given, and they read only what that driver may see: the board is
 * open, but the other drivers' dice and secret picks, and the dice still to come (the seed), are not. The same no-peek
 * rule as the bots.
 * - view: the game as one driver sees it (rivals' dice and picks removed, the dice generator blanked);
 * - rigStatus / driverStatus: a status line for each of your rigs ("Row 23 · 9 ahead of the storm · ✓ drove") and for
 *   you (best row, drone);
 * - orderChecklist / driveChecklist / fixChecklist / droneChecklist: every requirement of a blocked action, ✓ or ✗,
 *   with the numbers. orderChecklist agrees with the engine's RR.checkOrders (tests/explain.js);
 * - choices: every rig against every die, side by side, with what each pick gains and risks (the ⚖ Compare sheet);
 * - intents: what each rival rig can do this turn (how far, whether it can ram or shoot yours), and for a bot, what
 *   the engine's own bot most likely picks, worked out over every roll it could have (never its real dice);
 * - card: the hover / tap card of any rig;
 * - advice: the 💡 "what to do next" line, most useful first, with its numbers;
 * - flows / away: every gain and loss of a turn (rows driven, crashes, rams, shots, drones, fixes, the storm) and the
 *   "what just happened" summary of the others' picks;
 * - TOUR: the steps of the guided first race. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const RR = node ? require('./engine.js') : root.RR;
  const FIN = RR.FINISH, LEG = RR.LEG;
  const clone = o => JSON.parse(JSON.stringify(o));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const pct = x => Math.round(x * 100) + '%';
  const rig = c => RR.RIG_NAMES[c.size];
  const pname = (v, pid) => v.players[pid].name.replace(' (bot)', '');
  const whose = (v, pid, c) => (c.pid === pid ? `your ${rig(c)}` : `${pname(v, c.pid)}'s ${rig(c)}`);
  const Whose = (v, pid, c) => { const s = whose(v, pid, c); return s.charAt(0).toUpperCase() + s.slice(1); };
  const byPri = a => a.sort((x, y) => y.pri - x.pri);
  const running = (v, pid) => v.cars.filter(k => k.pid === pid && k.state === 'run');
  // the chance a die beats a number: roll > n (shots) and roll >= n (drones)
  const shotChance = size => Math.max(0, 6 - size) / 6;
  const stunChance = size => Math.max(0, 7 - size) / 6;

  // ---------- the view: what one driver may see ----------
  function view(st, pid) {
    const v = clone(st);
    v.seed = 0; // the dice still to come
    const hands = {}, orders = {};
    if (st.hands && st.hands[pid]) hands[pid] = v.hands[pid];
    for (const k in st.orders || {}) orders[k] = +k === pid ? v.orders[k] : { hidden: true }; // "ready", nothing more
    v.hands = hands; v.orders = orders; v.viewer = pid;
    return v;
  }
  const planning = (v, pid) => v.phase === 'plan' && RR.waitingFor(v).includes(pid) && !!v.hands[pid];

  // ---------- the storm ----------
  // when the storm reaches a row: { k: 0 this turn, 1 this round, 2 next round, 3 the round after, text } or null
  function stormWhen(v, row) {
    const fc = RR.stormForecast(v, 3);
    if (fc.thisTurn(row)) return { k: 0, text: 'at the end of this turn' };
    const k = fc.roundsLeft(row); if (!k) return null;
    if (k === 1) return fc.lastInRound ? { k: 0, text: 'at the end of this turn' } : { k: 1, text: `at the end of this round (${plural(fc.turnsLeftInRound, 'turn')} left)` };
    return k === 2 ? { k: 2, text: 'at the end of next round' } : { k: 3, text: 'in 3 rounds' };
  }
  // the furthest row the storm reaches by the deadline k (0 or 1: this round)
  const stormEdge = (v, k) => RR.stormForecast(v, 3).edges[Math.max(0, k - 1)];
  const rechargeRow = v => (v.leg + 1) * LEG;
  const droneReady = (v, pid) => v.players[pid].droneLeg < v.leg;

  // ---------- status lines ----------
  function rigStatus(v, pid, id) {
    const c = v.cars[id], bits = [];
    if (c.state === 'gone') return { id, level: 'gone', text: `🌩️ ${rig(c)}: swallowed by the storm` };
    const ahead = c.row - v.storm, w = stormWhen(v, c.row);
    let level = 'ok';
    bits.push(`Row ${Math.max(0, c.row)}`, `${ahead} ahead of the storm`, `${Math.max(0, FIN - c.row)} to Haven`);
    if (c.state === 'wreck') { level = 'warn'; bits.push('💥 wrecked: fix it with a pair (two matching dice)'); }
    else if (v.phase === 'plan') bits.push(c.stun && c.moved ? '💫 stunned: drives next round' : c.moved ? '✓ drove this round' : 'can drive this turn');
    if (w) { level = 'danger'; bits.push(`⚠ the storm swallows it ${w.text}`); }
    return { id, level, text: `${rig(c)}: ${bits.join(' · ')}` };
  }
  function driverStatus(v, pid) {
    const mine = v.cars.filter(k => k.pid === pid), live = mine.filter(k => k.state !== 'gone');
    const best = live.length ? Math.max(...live.map(k => k.row)) : null;
    const n = s => mine.filter(k => k.state === s).length;
    const parts = [];
    if (best != null) parts.push(`best rig at row ${Math.max(0, best)} of ${FIN}`);
    parts.push(`${n('run')} running${n('wreck') ? `, ${n('wreck')} wrecked` : ''}${n('gone') ? `, ${n('gone')} lost to the storm` : ''}`);
    parts.push(droneReady(v, pid) ? `🛸 drone ready (one use until row ${rechargeRow(v)})` : `🛸 drone used: recharges when the leader reaches row ${rechargeRow(v)}`);
    return { best, text: parts.join(' · ') };
  }

  // ---------- checklists for blocked actions ----------
  const done = items => { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; };
  const mark = (items, key, ok, text) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : '✗ ') + text });
  const diceText = h => h.dice.join(', ');
  function baseItems(v, pid) {
    const items = [], P = v.players[pid];
    mark(items, 'race', v.phase === 'plan', v.phase === 'plan' ? 'the race is on' : 'the race is over');
    if (v.phase !== 'plan') return items;
    mark(items, 'rigs', P && !P.out, P && !P.out ? 'you still have rigs' : 'you have no rigs left');
    if (P && !P.out) mark(items, 'free', !v.orders[pid], v.orders[pid] ? 'already locked in this turn' : 'not locked in yet');
    return items;
  }
  // the drone: ready this stretch, a rig of yours running, a rival rig to aim at
  function droneChecklist(v, pid, target) {
    const items = baseItems(v, pid); if (items.some(i => !i.ok)) return done(items);
    const ready = droneReady(v, pid), mine = running(v, pid).length, foes = v.cars.filter(k => k.pid !== pid && k.state === 'run');
    mark(items, 'charged', ready, ready ? `drone charged (once per stretch of ${LEG} rows)` : `drone used on this stretch: it recharges when the leader reaches row ${rechargeRow(v)}`);
    mark(items, 'pilot', mine > 0, mine ? `${plural(mine, 'rig')} of yours running` : 'none of your rigs is running');
    if (target == null) mark(items, 'target', foes.length > 0, foes.length ? `${plural(foes.length, 'rival rig')} to aim at` : 'no rival rig running');
    else { const t = v.cars[target], good = !!t && t.pid !== pid && t.state === 'run'; mark(items, 'target', good, !t ? 'no such rig' : t.pid === pid ? 'that rig is yours' : t.state !== 'run' ? `${whose(v, pid, t)} is ${t.state === 'wreck' ? 'already wrecked' : 'gone'}` : `${whose(v, pid, t)} is running: stuns on a ${t.size}+ (${pct(stunChance(t.size))})`); }
    return done(items);
  }
  // fixing a wreck: a wreck of yours, a pair, room on its space
  function fixChecklist(v, pid, id) {
    const items = baseItems(v, pid); if (items.some(i => !i.ok)) return done(items);
    const h = v.hands[pid], pair = RR.pairDice(v, pid), wrecks = v.cars.filter(k => k.pid === pid && k.state === 'wreck');
    const room = k => v.cars.filter(o => o.state === 'run' && o.row === k.row && o.col === k.col).length < 2;
    if (id == null) mark(items, 'wreck', wrecks.length > 0, wrecks.length ? `${plural(wrecks.length, 'wrecked rig')} to fix` : 'no wrecked rig to fix');
    else { const k = v.cars[id], good = !!k && k.pid === pid && k.state === 'wreck'; mark(items, 'wreck', good, !k || k.pid !== pid ? 'pick one of your rigs' : good ? `your ${rig(k)} is wrecked at row ${k.row}` : `your ${rig(k)} isn't wrecked`); }
    mark(items, 'pair', !!pair, pair ? `a pair of ${h.dice[pair[0]]}s` : `a pair: two dice that match (you rolled ${diceText(h)})`);
    const tgt = id == null ? wrecks : wrecks.filter(k => k.id === id);
    if (tgt.length) { const r = tgt.filter(room); mark(items, 'room', r.length > 0, r.length ? 'room to start it (a space holds 2 running rigs)' : 'its space is jammed: 2 running rigs sit there'); }
    return done(items);
  }
  // driving one rig with one die (to any space)
  function driveChecklist(v, pid, id, die) {
    const items = baseItems(v, pid); if (items.some(i => !i.ok)) return done(items);
    const c = v.cars[id], h = v.hands[pid];
    if (!c || c.pid !== pid) { mark(items, 'rig', false, 'pick one of your rigs'); return done(items); }
    mark(items, 'running', c.state === 'run', c.state === 'run' ? `your ${rig(c)} is running` : c.state === 'wreck' ? `your ${rig(c)} is wrecked: fix it with a pair first` : `your ${rig(c)} was lost to the storm`);
    if (c.state !== 'run') return done(items);
    mark(items, 'fresh', !c.moved, !c.moved ? 'it hasn\'t driven this round' : c.stun ? 'a drone stunned it: it drives again next round' : 'it already drove this round (each rig drives once a round)');
    if (c.moved) return done(items);
    if (die == null || !h || h.dice[die] == null) { mark(items, 'die', false, 'pick a die'); return done(items); }
    const opts = RR.moveOptions(v, id, die);
    mark(items, 'room', opts.length > 0, opts.length ? `${plural(opts.length, 'space')} it can reach with the ${h.dice[die]}` : `no space it can reach with the ${h.dice[die]}: rocks, the road's edge or running rigs block every way`);
    return done(items);
  }
  // any order: the same steps as RR.checkOrders, as a list (the tests check they always agree)
  function orderChecklist(v, pid, act) {
    const items = baseItems(v, pid); if (items.some(i => !i.ok)) return done(items);
    if (!act || act.t !== 'order') { mark(items, 'order', false, 'not an order'); return done(items); }
    if (act.drone != null) { const d = droneChecklist(v, pid, act.drone); for (const i of d.items.slice(items.length)) items.push(i); if (!d.ok) return done(items); }
    if (act.repair != null) { const f = fixChecklist(v, pid, act.repair); for (const i of f.items.slice(baseItems(v, pid).length)) items.push(i); return done(items); }
    if (act.pass) { mark(items, 'pass', true, 'sit this turn out'); return done(items); }
    const d = driveChecklist(v, pid, act.car, [0, 1, 2].includes(act.die) ? act.die : null);
    for (const i of d.items.slice(baseItems(v, pid).length)) items.push(i);
    if (!d.ok) return done(items);
    const hit = RR.moveOptions(v, act.car, act.die).some(o => o.row === act.row && o.col === act.col && o.bonus === !!act.bonus);
    mark(items, 'dest', hit, hit ? `row ${act.row}, lane ${act.col + 1} is in reach${act.bonus ? ' on the road ⚡' : ''}` : `row ${act.row}, lane ${act.col + 1}${act.bonus ? ' on the road ⚡' : ''} is out of reach with that die`);
    return done(items);
  }

  // ---------- one pick, in words ----------
  // what landing on o means for rig c: a ram, a shot, the storm
  function optInfo(v, pid, c, o, i) {
    const h = v.hands[pid], foe = RR.carsAt(v, o.row, o.col).filter(x => x.state === 'run' && x.pid !== pid)[0] || null;
    const ahead = v.cars.filter(x => x.state === 'run' && x.pid !== pid && x.row === o.row + 1 && x.col === o.col).sort((a, b) => a.size - b.size)[0] || null;
    const w = stormWhen(v, o.row);
    return { car: c.id, die: i, dv: h.dice[i], road: o.bonus ? h.road : 0, row: o.row, col: o.col, bonus: o.bonus, gain: o.row - c.row, crashes: o.crashes, haven: o.row >= FIN,
      foe: foe ? foe.id : null, ram: foe ? RR.winChance(c.size, foe.size) : 0, foeStays: foe ? foe.moved : false,
      shot: ahead ? ahead.id : null, shotP: ahead ? shotChance(ahead.size) : 0, storm: w ? w.k : null };
  }
  // the best place one rig can go with one die: furthest, fewest crashes, no ram it's likely to lose
  function bestOpt(v, pid, c, i) {
    let best = null, bs = -1e9;
    for (const o of RR.moveOptions(v, c.id, i)) {
      const x = optInfo(v, pid, c, o, i);
      const s = x.row * 10 + (x.haven ? 1e4 : 0) - x.crashes * 25 + (x.foe != null ? (x.ram - 0.5) * 60 : 0) + (x.shot != null ? x.shotP * 10 : 0) - Math.abs(x.col - 3) * 0.1;
      if (s > bs) { bs = s; best = x; }
    }
    return best;
  }
  const dieWord = x => `the ${x.dv}${x.road ? ` + ${x.road} road die ⚡` : ''}`;
  const extras = (v, pid, x) => {
    const e = [];
    if (x.crashes) e.push(`crash roll: 4+ for ${x.crashes === 1 ? 'the wreck' : 'each of ' + x.crashes + ' wrecks'}`);
    if (x.foe != null) e.push(`rams ${whose(v, pid, v.cars[x.foe])}${x.foeStays ? '' : ' if it stays'}: ${pct(x.ram)} to win`);
    if (x.shot != null && x.shotP > 0) e.push(`fires at ${whose(v, pid, v.cars[x.shot])}: ${pct(x.shotP)} to wreck it`);
    if (x.storm != null) e.push('still in the storm\'s path');
    return e;
  };

  // ---------- real choices: every rig against every die ----------
  // [{ car, name, row, status, cells: [{ die, dv, ok, best, text, why }] }]
  function choices(v, pid) {
    if (!planning(v, pid)) return [];
    const h = v.hands[pid];
    return v.cars.filter(c => c.pid === pid && c.state !== 'gone').sort((a, b) => a.size - b.size).map(c => {
      const cells = h.dice.map((dv, i) => {
        const chk = driveChecklist(v, pid, c.id, i);
        if (!chk.ok) return { die: i, dv, ok: false, text: chk.first.replace(/^✗ /, ''), why: chk };
        const x = bestOpt(v, pid, c, i), e = extras(v, pid, x);
        return { die: i, dv, ok: true, best: x, text: `${x.haven ? '🏁 Haven!' : `+${x.gain} to row ${x.row}`}${x.bonus ? ` (⚡ +${x.road})` : ''}${e.length ? ' · ' + e.join(' · ') : ''}` };
      });
      return { car: c.id, name: rig(c), size: c.size, row: c.row, status: rigStatus(v, pid, c.id).text, cells };
    });
  }

  // ---------- intents: what each rival rig can do this turn ----------
  // a bot's pick over every roll it could have (its real dice are hidden): { car: {id: share}, fix, pass, drone: {id: share} }
  const memo = new Map();
  function botGuess(v, q) {
    const key = `${v.gid}:${v.turn}:${v.v}:${q}`; if (memo.has(key)) return memo.get(key);
    const base = clone(v); delete base.orders[q];
    const runs = running(base, q), road = runs.some(k => !k.moved && RR.isRoad(base, k.row, k.col));
    const out = { car: {}, fix: 0, pass: 0, drone: {} }; let total = 0;
    for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) for (let c = b; c <= 6; c++) {
      const w = a === b && b === c ? 1 : a === b || b === c ? 3 : 6;
      for (const r of road ? [1, 2, 3, 4, 5, 6] : [null]) {
        base.hands[q] = { dice: [a, b, c], road: r }; base.seed = 0;
        const o = RR.botOrders(base, q); total += w;
        if (!o) { out.pass += w; continue; }
        if (o.car != null) out.car[o.car] = (out.car[o.car] || 0) + w; else if (o.repair != null) out.fix += w; else out.pass += w;
        if (o.drone != null) out.drone[o.drone] = (out.drone[o.drone] || 0) + w;
      }
    }
    for (const k in out.car) out.car[k] /= total; for (const k in out.drone) out.drone[k] /= total; out.fix /= total; out.pass /= total;
    memo.set(key, out); if (memo.size > 40) memo.delete(memo.keys().next().value);
    return out;
  }
  // [{ car, pid, lines: [text], threats: [{ mine, kind, dice }] }] for every rival rig still on the road
  function intents(v, pid, opt) {
    if (v.phase !== 'plan') return [];
    const guess = !(opt && opt.guess === false);
    const out = [], mineRun = v.cars.filter(k => k.pid === pid && k.state === 'run');
    for (const c of v.cars) {
      if (c.pid === pid || c.state === 'gone') continue;
      const P = v.players[c.pid], lines = [], threats = [];
      if (c.state === 'wreck') { lines.push('Wrecked: it can\'t move until its driver fixes it with a pair.'); out.push({ car: c.id, pid: c.pid, lines, threats }); continue; }
      const ready = !!v.orders[c.pid];
      if (c.moved) lines.push(c.stun ? 'Stunned by a drone: it stays put this turn.' : 'Already drove this round: it stays put this turn.');
      else {
        const onRoad = RR.isRoad(v, c.row, c.col);
        lines.push(`Can drive 1 to 6 rows this turn${onRoad ? ' (up to 12 if it stays on the road ⚡)' : ''}, if ${pname(v, c.pid)} picks it.`);
        // which rolls put it on one of your rigs (a ram) or right behind one (a shot), on the board as it stands
        const near = mineRun.filter(m => m.row - c.row >= 1 && m.row - c.row <= (onRoad ? 12 : 6) + 1);
        const reachL = near.length ? Array.from({ length: onRoad ? 12 : 6 }, (_, k) => RR.reach(v, c, k + 1, k + 1 > 6)) : [];
        for (const m of near) {
          const ram = [], shot = [];
          reachL.forEach((opts, k) => {
            if (opts.some(o => o.row === m.row && o.col === m.col)) ram.push(k + 1);
            if (opts.some(o => o.row === m.row - 1 && o.col === m.col)) shot.push(k + 1);
          });
          if (ram.length) { threats.push({ mine: m.id, kind: 'ram', dice: ram }); lines.push(`Could ram your ${rig(m)} by driving ${ram.join(' or ')}: you hold the road on a tie, ${pct(1 - RR.winChance(c.size, m.size))} for you${m.moved ? '' : ' if you stay'}.`); }
          if (shot.length && shotChance(m.size) > 0) { threats.push({ mine: m.id, kind: 'shot', dice: shot }); lines.push(`Could stop right behind your ${rig(m)} by driving ${shot.join(' or ')} and fire: ${pct(shotChance(m.size))} to wreck it.`); }
        }
      }
      if (guess && P.bot && !P.out) {
        const g = botGuess(v, c.pid), share = g.car[c.id] || 0;
        const often = x => (x < 0.01 ? 'almost never' : x > 0.99 ? 'on almost every roll' : `on about ${pct(x)} of rolls`);
        if (!c.moved) lines.push(`This turn: ${pname(v, c.pid)} (a bot) drives this rig ${often(share)}${ready ? ' (already locked in)' : ''}.`);
        const dr = Object.keys(g.drone).map(Number).filter(id => v.cars[id] && v.cars[id].pid === pid && g.drone[id] >= 0.05).sort((a, b) => g.drone[b] - g.drone[a]);
        if (dr.length && droneReady(v, c.pid)) lines.push(`Its drone is likely to go for your ${rig(v.cars[dr[0]])} (${often(g.drone[dr[0]])}).`);
      }
      out.push({ car: c.id, pid: c.pid, lines, threats });
    }
    return out;
  }

  // ---------- the card of any rig ----------
  function card(v, pid, id) {
    const c = v.cars[id]; if (!c) return null;
    const P = v.players[c.pid], mine = c.pid === pid, lines = [];
    const title = `${mine ? 'Your' : pname(v, c.pid) + '\'s'} ${rig(c)}${!mine && P.bot ? ' (bot)' : ''}`;
    if (c.state === 'gone') return { id, title, lines: ['Swallowed by the storm. It\'s out of the race.'], level: 'gone' };
    lines.push(`Size ${c.size}: adds ${c.size} to its ram roll · a shot wrecks it on ${c.size >= 6 ? 'nothing (too big to shoot)' : (c.size + 1) + '+'} · a drone stuns it on ${c.size}+ (${pct(stunChance(c.size))})`);
    const st = rigStatus(v, pid, id); lines.push(st.text.replace(/^[^:]+: /, ''));
    if (mine && planning(v, pid) && c.state === 'run' && !c.moved) {
      const h = v.hands[pid], best = h.dice.map((dv, i) => { const x = bestOpt(v, pid, c, i); return x ? `${dv} → ${x.haven ? 'Haven' : 'row ' + x.row}${x.bonus ? ' ⚡' : ''}` : `${dv} ✗`; });
      lines.push(`With your dice: ${best.join(' · ')}`);
    }
    if (mine && c.state === 'wreck' && planning(v, pid)) lines.push(fixChecklist(v, pid, id).items.slice(-2).map(i => i.text).join(' · '));
    if (!mine) { const I = intents(v, pid).find(x => x.car === id); if (I) lines.push(...I.lines); }
    return { id, title, lines, level: st.level };
  }

  // ---------- the 💡 advice line ----------
  // [{ pri, k, text, car?, die?, target? }] most useful first. Never reads another driver's dice or pick.
  function advice(v, pid) {
    const out = [];
    if (v.phase !== 'plan' || !v.players[pid] || v.players[pid].out) return out;
    const wait = RR.waitingFor(v).filter(q => q !== pid).map(q => pname(v, q));
    if (v.orders[pid]) {
      out.push({ pri: 5, k: 'wait', text: wait.length ? `Locked in. Waiting for ${wait.join(', ')}; then everyone's pick is shown and all rigs drive at once.` : 'Everyone is in: here comes the reveal.' });
      return out;
    }
    if (!v.hands[pid]) return out;
    const h = v.hands[pid], fc = RR.stormForecast(v, 3);
    const mine = v.cars.filter(c => c.pid === pid), free = mine.filter(c => c.state === 'run' && !c.moved);
    const opts = []; for (const c of free) for (let i = 0; i < 3; i++) { const x = bestOpt(v, pid, c, i); if (x) opts.push(x); }
    // 1. a rig can reach Haven
    const home = opts.filter(x => x.haven).sort((a, b) => b.row - a.row)[0];
    if (home) { const c = v.cars[home.car]; out.push({ pri: 100, k: 'haven', car: c.id, die: home.die, text: `Your ${rig(c)} can reach Haven with ${dieWord(home)}! Drive it in: the furthest rig past the gate wins.` }); }
    // 2. the storm is about to swallow one of your rigs
    for (const c of mine.filter(k => k.state === 'run').sort((a, b) => a.row - b.row)) {
      const w = stormWhen(v, c.row); if (!w || w.k > 1) continue;
      const edge = stormEdge(v, w.k);
      if (c.moved) { out.push({ pri: 35, k: 'storm-lost', car: c.id, text: `The storm reaches your ${rig(c)} (row ${c.row}) ${w.text}, and it already drove this round. Keep your other rigs ahead of the stripes.` }); continue; }
      const esc = [0, 1, 2].map(i => bestOpt(v, pid, c, i)).filter(x => x && x.row > edge).sort((a, b) => a.dv + a.road - (b.dv + b.road))[0];
      const last = w.k === 0 || fc.turnsLeftInRound === 1;
      if (esc) out.push({ pri: last ? 92 : 72, k: 'storm', car: c.id, die: esc.die, text: `⚡ The storm swallows your ${rig(c)} (row ${c.row}) ${w.text}. Drive it with ${dieWord(esc)}: to row ${esc.row}, ${esc.row - edge} rows clear of the stripes${last ? '. It\'s the last chance this round.' : '.'}` });
      else out.push({ pri: last ? 60 : 45, k: 'storm-far', car: c.id, text: `The storm reaches your ${rig(c)} (row ${c.row}) ${w.text}, and none of your dice (${diceText(h)}) gets it past row ${edge}. ${last ? 'Use this turn for another rig.' : 'Hope for a bigger roll next turn, or use this one for another rig.'}` });
    }
    // 3. a ram you are likely to win, or a shot
    const ram = opts.filter(x => x.foe != null && x.ram >= 0.55 && !x.crashes && x.storm == null).sort((a, b) => b.ram - a.ram || b.gain - a.gain)[0];
    if (ram) { const c = v.cars[ram.car], f = v.cars[ram.foe]; out.push({ pri: 50 + Math.round(ram.ram * 10), k: 'ram', car: c.id, die: ram.die, target: f.id, text: `Ram ${whose(v, pid, f)} at row ${ram.row}: your ${rig(c)} with ${dieWord(ram)}. You add ${c.size}, it adds ${f.size}: ${pct(ram.ram)} to win${f.moved ? ' (it already drove, so it will still be there)' : ', if it stays put'}.` }); }
    const shot = opts.filter(x => x.shot != null && x.shotP > 0 && x.foe == null && !x.crashes && x.storm == null).sort((a, b) => b.shotP - a.shotP || b.gain - a.gain)[0];
    if (shot) { const c = v.cars[shot.car], f = v.cars[shot.shot]; out.push({ pri: 38, k: 'shot', car: c.id, die: shot.die, target: f.id, text: `Stop your ${rig(c)} right behind ${whose(v, pid, f)} with ${dieWord(shot)} (row ${shot.row}). It fires by itself: a ${f.size + 1}+ wrecks it (${pct(shot.shotP)}).` }); }
    // 4. fix a wreck with a pair
    const reps = RR.repairable(v, pid).map(id => v.cars[id]).filter(k => !stormWhen(v, k.row) || stormWhen(v, k.row).k > 1).sort((a, b) => b.row - a.row);
    if (reps.length) { const k = reps[0], pair = RR.pairDice(v, pid), bestGain = Math.max(0, ...opts.map(x => x.gain)); out.push({ pri: bestGain >= 8 ? 34 : 56, k: 'fix', car: k.id, text: `You rolled a pair of ${h.dice[pair[0]]}s: tap Fix to get your ${rig(k)} running again (row ${k.row}, ${k.row - v.storm} ahead of the storm). It drives again next round.` }); }
    // 5. the drone
    const dts = RR.droneTargets(v, pid).map(id => v.cars[id]);
    if (dts.length) {
      const near = dts.filter(k => FIN - k.row <= 14).sort((a, b) => b.row - a.row || a.size - b.size)[0];
      const lead = RR.leaderRow(v), ending = lead % LEG >= LEG - 5;
      const best = dts.slice().sort((a, b) => (b.row * 2 + (7 - b.size) * 6) - (a.row * 2 + (7 - a.size) * 6))[0];
      if (near) out.push({ pri: 80, k: 'drone', target: near.id, text: `${Whose(v, pid, near)} is ${FIN - near.row} rows from Haven. Add the drone to stun it: a ${near.size}+ (${pct(stunChance(near.size))}) and it loses its drive${near.moved ? ' next round' : ''}.` });
      else if (ending) out.push({ pri: 42, k: 'drone', target: best.id, text: `Your drone recharges when the leader reaches row ${rechargeRow(v)}, and the leader is at row ${lead}. Use it now or lose it: ${whose(v, pid, best)} stuns on a ${best.size}+ (${pct(stunChance(best.size))}).` });
      else out.push({ pri: 12, k: 'drone', target: best.id, text: `Your drone is ready (one use until row ${rechargeRow(v)}). Best target: ${whose(v, pid, best)} at row ${best.row}, stuns on a ${best.size}+ (${pct(stunChance(best.size))}).` });
    }
    // 6. a rival rig that can ram one of yours
    const thr = [];
    for (const I of intents(v, pid, { guess: false })) for (const t of I.threats) {
      if (t.kind !== 'ram') continue; const m = v.cars[t.mine], f = v.cars[I.car], w = RR.winChance(f.size, m.size);
      if (!m.moved && w >= 0.4) thr.push({ m, f, t, w });
    }
    thr.sort((a, b) => b.w - a.w || b.m.row - a.m.row);
    if (thr.length) { const { m, f, t, w } = thr[0]; out.push({ pri: 22, k: 'threat', car: m.id, target: f.id, text: `Watch out: ${whose(v, pid, f)} can ram your ${rig(m)} by driving ${t.dice.join(' or ')} (${pct(w)} for it). Moving your ${rig(m)} gets it out of the way.` }); }
    // 7. a strong all-round pick: the engine's own bot, on what you can see
    const b = RR.botOrders(clone(v), pid);
    if (b && b.car != null) {
      const c = v.cars[b.car], o = RR.moveOptions(v, b.car, b.die).find(q => q.row === b.row && q.col === b.col && q.bonus === !!b.bonus);
      if (o) { const x = optInfo(v, pid, c, o, b.die), e = extras(v, pid, x); out.push({ pri: 30, k: 'best', car: c.id, die: b.die, text: `A strong pick: your ${rig(c)} with ${dieWord(x)}, +${x.gain} to row ${x.row}${e.length ? ' (' + e.join('; ') + ')' : ''}.` }); }
    } else if (!free.length && !reps.length) out.push({ pri: 8, k: 'none', text: 'None of your rigs can drive this turn. Tap Ready to sit it out; they all drive again next round.' });
    if (!free.length && reps.length === 0 && dts.length && !out.some(a => a.k === 'drone' && a.pri > 12)) out.push({ pri: 9, k: 'drone-only', text: 'Your rigs can\'t drive this turn, but the drone can still fly. Add it, then tap Ready.' });
    return byPri(out);
  }

  // ---------- resource flows: every gain and loss of a turn ----------
  // prev, next: one driver's view before and after a turn. [{ kind, pid, mine, car, n, text }]
  function flows(prev, next, pid) {
    const out = [], seq0 = (prev.fx && prev.fx.seq) || 0, F = (next.fxq || []).filter(f => f.seq > seq0);
    const reveal = F.find(f => f.kind === 'reveal'), pickOf = q => reveal && reveal.picks.find(p => p.pid === q);
    const add = (kind, q, car, n, text) => out.push({ kind, pid: q, mine: q === pid, car, n, text });
    for (const f of F) {
      if (f.kind === 'drone') {
        const t = next.cars[f.target];
        if (f.pid === pid) add('drone', pid, f.target, f.roll, `🛸 Your drone rolled ${f.roll} at ${whose(next, pid, t)} (needed ${t.size}+): ${f.hit ? `stunned! It loses its drive ${f.next ? 'next round' : 'this round'}` : 'missed'}. It recharges at row ${(prev.leg + 1) * LEG}.`);
        else if (t.pid === pid) add('stunned', f.pid, f.target, f.roll, `🛸 ${pname(next, f.pid)}'s drone rolled ${f.roll} at your ${rig(t)} (needed ${t.size}+): ${f.hit ? `stunned, it loses its drive ${f.next ? 'next round' : 'this round'}` : 'missed'}.`);
      } else if (f.kind === 'repair' && f.pid === pid) add('fix', pid, f.car, 1, `🔧 Your ${rig(next.cars[f.car])} is fixed (a pair spent). It drives again next round.`);
      else if (f.kind === 'moves') for (const m of f.list) {
        const c = next.cars[m.car], p = pickOf(m.pid), road = m.bonus && p ? p.road : 0;
        for (const e of m.events || []) if (m.pid === pid) add(e.ok ? 'crash-ok' : 'crash', pid, m.car, e.roll, e.ok ? `💥 Crash roll ${e.roll}: your ${rig(c)} smashed through a wreck at row ${e.at[0]}.` : `💥 Crash roll ${e.roll} (needed 4+): your ${rig(c)} is wrecked at row ${e.at[0]}.`);
        if (m.pid === pid && m.path.length) add('drive', pid, m.car, m.path.length, `+${m.path.length} rows: your ${rig(c)} drove to row ${m.path[m.path.length - 1][0]}${road ? ` (⚡ the road die added ${road})` : ''}.`);
      } else if (f.kind === 'ram') {
        const me = f.rolls.find(x => x.pid === pid); if (!me) continue;
        const W = f.rolls.find(x => x.car === f.winner), vs = f.rolls.filter(x => x.car !== me.car).map(x => `${whose(next, pid, next.cars[x.car])} ${x.total}`).join(', ');
        const won = W.pid === pid;
        add(won ? 'ram-won' : 'ram-lost', pid, me.car, me.total, `💢 Ram ${won ? 'won' : 'lost'}: your ${rig(next.cars[me.car])} rolled ${me.roll} + ${next.cars[me.car].size} = ${me.total} vs ${vs}${won ? '' : '. It\'s wrecked'}.`);
      } else if (f.kind === 'shoot') {
        const a = next.cars[f.car], t = next.cars[f.target];
        if (f.pid === pid) add('shot', pid, f.car, f.roll, `🔫 Your ${rig(a)} fired at ${whose(next, pid, t)}: rolled ${f.roll} (needed ${t.size + 1}+), ${f.hit ? 'wrecked it!' : 'missed'}.`);
        else if (t.pid === pid) add('shot-at', f.pid, f.target, f.roll, `🔫 ${Whose(next, pid, a)} fired at your ${rig(t)}: rolled ${f.roll} (needed ${t.size + 1}+), ${f.hit ? 'it\'s wrecked' : 'missed'}.`);
      } else if (f.kind === 'storm') {
        add('storm', null, null, f.to - f.from, `🌩️ The storm moved up ${plural(f.to - f.from, 'row')}${f.to >= 0 ? `, to row ${f.to}` : ' (still behind the start line)'}.`);
        for (const id of f.eaten || []) if (next.cars[id].pid === pid) add('swallowed', pid, id, 1, `🌩️ The storm swallowed your ${rig(next.cars[id])}.`);
      }
    }
    const P0 = prev.players[pid], P1 = next.players[pid];
    if (P1 && next.leg > prev.leg && P1.droneLeg < next.leg && !(P0.droneLeg < prev.leg)) add('recharge', pid, null, 1, `🛸 New stretch of highway: your drone is recharged (good until row ${(next.leg + 1) * LEG}).`);
    return out;
  }
  // "what just happened": the others' picks and the turn's big moments, in a few lines
  function away(prev, next, pid) {
    const seq0 = (prev.fx && prev.fx.seq) || 0, F = (next.fxq || []).filter(f => f.seq > seq0), L = [];
    const reveal = F.find(f => f.kind === 'reveal'); if (!reveal) return L;
    const moves = F.find(f => f.kind === 'moves');
    for (const p of reveal.picks) {
      if (p.pid === pid) continue;
      const nm = pname(next, p.pid);
      if (p.kind === 'pass') L.push(`${nm} ${p.auto ? 'had no rig that could drive' : 'sat the turn out'}.`);
      else if (p.kind === 'repair') L.push(`${nm} fixed the ${rig(next.cars[p.car])} with a pair.`);
      else { const m = moves && moves.list.find(x => x.car === p.car), n = m ? m.path.length : 0, c = next.cars[p.car]; L.push(`${nm}: ${rig(c)} ${m && n ? `+${n} to row ${m.path[n - 1][0]}${m.bonus ? ' ⚡' : ''}` : 'stayed put'} (rolled ${p.dice.join(', ')}, used the ${p.die}).`); }
      if (p.drone != null) { const t = next.cars[p.drone], d = F.find(f => f.kind === 'drone' && f.pid === p.pid); L.push(`${nm}'s drone went for ${whose(next, pid, t)}: ${d && d.hit ? 'stunned' : 'missed'}.`); }
    }
    for (const f of F) {
      if (f.kind === 'ram' && !f.rolls.some(x => x.pid === pid)) L.push(`💢 Ram: ${f.rolls.map(x => `${whose(next, pid, next.cars[x.car])} ${x.total}`).join(' vs ')}.`);
      if (f.kind === 'shoot' && f.pid !== pid && next.cars[f.target].pid !== pid && f.hit) L.push(`🔫 ${Whose(next, pid, next.cars[f.car])} wrecked ${whose(next, pid, next.cars[f.target])}.`);
      if (f.kind === 'storm') L.push(`🌩️ The storm ${f.to >= 0 ? `is at row ${f.to}` : 'crept closer'}${f.eaten.length ? `: it swallowed ${f.eaten.map(id => whose(next, pid, next.cars[id])).join(', ')}` : ''}.`);
    }
    return L;
  }

  // ---------- the guided first race ----------
  const TOUR = [
    { id: 'goal', title: 'Race to Haven', target: '#myRigs', fly: 'rigs', text: 'You drive <b>three rigs</b>: a Buggy (size 4), a Pickup (5) and a Big Rig (6). Get <b>any one</b> to Haven at row ' + FIN + ' first, or be the last driver with a rig still running.' },
    { id: 'dice', title: 'Your dice', target: '#dice', text: 'Each turn you roll <b>three dice</b> and use <b>one</b>. The rig drives exactly that many rows. The dark <b>road die</b> adds on if the rig starts on the road and stays on it (⚡).' },
    { id: 'rigs', title: 'One drive each round', target: '#myRigs', text: 'A round is 3 turns, and each rig drives <b>once a round</b> (✓ marks one that drove). So choose which rig gets the big die. Tap a rig here to pick it.' },
    { id: 'try', title: 'Try it now', target: '#hint', wait: 'act', text: '<b>Tap a glowing space</b> on the road for the picked rig. The tour moves on when you pick one.' },
    { id: 'secret', title: 'Picks are secret', target: '#mainBtn', text: 'Tap <b>Ready</b> to lock in. Nobody sees your pick until <b>everyone</b> is Ready. Then each driver\'s pick is shown, and all the rigs drive at once.' },
    { id: 'storm', title: 'The storm', target: '#myRigs', fly: 'storm', text: 'A storm chases the pack. It creeps 1 row every round and is never more than ' + RR.STORM_GAP + ' rows behind the leader. Striped bands show what it swallows: <b>red</b> this round, orange next. Keep every rig ahead of it.' },
    { id: 'crash', title: 'Rams, shots and wrecks', target: '#tools', text: 'End on a rival\'s space and you <b>ram</b>: each rolls a die + size, highest stays. Stop right behind one and you <b>fire</b>. A wrecked rig sits still until you <b>Fix</b> it with a pair (two matching dice).' },
    { id: 'drone', title: 'The drone', target: '#tools', text: 'Once per stretch of ' + LEG + ' rows, add the <b>drone</b> to your pick. It strikes first: roll the rig\'s size or more and it\'s <b>stunned</b> (it loses a drive). A grey button tells you why when you tap it.' },
    { id: 'advice', title: 'The 💡 line', target: '#coachLine', text: 'The 💡 line suggests a good next move, with the numbers. <b>Tap it</b> to pick that rig and die. Hover or tap any rig for its card, and ⚖ Compare puts every choice side by side. Replay this tour from ☰ or How to play.' }
  ];

  const RRHelp = { view, stormWhen, rigStatus, driverStatus, orderChecklist, driveChecklist, fixChecklist, droneChecklist, choices, bestOpt, intents, botGuess, card, advice, flows, away, TOUR, shotChance, stunChance };
  if (node) module.exports = RRHelp; else root.RRHelp = RRHelp;
})(typeof window !== 'undefined' ? window : globalThis);
