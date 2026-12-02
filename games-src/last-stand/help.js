/* Last Stand: 1999: the game explains itself. Pure functions over one seat's view (view(st, pid) = the engine's
 * fog for that seat, the same no-peek rule as the bots), shared by the UI and the tests:
 * - advice: the "💡 what to do next" line, most useful first, with numbers;
 * - statusOf: a one-line status for a territory (yours, theirs or a landing zone);
 * - checklist: every requirement of an action with a tick or a cross and the numbers; it agrees with LS.check;
 * - intents: what the other side will likely do next turn, from the engine's own bot on what this seat can see;
 * - attackOptions / towerOptions: the real choices side by side, with their trade-offs;
 * - away: the "while you were away" summary of the others' turns;
 * - flow: the toast for each gain or loss as its beat plays (cities, cards, reinforcements, towers, surrenders);
 * - TOUR: the steps of the guided first game, for each side.
 * Nothing here changes the state. */
(function (root) {
  'use strict';
  const LS = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.LS;
  const N = LS.N, NT = LS.NT, POW = LS.POWERS, KINDS = LS.KINDS, KIND = LS.KIND, tot = LS.tot, Z = LS.Z;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const nm = x => N[x].name;
  const unitWord = (k, n) => (n === 1 ? KIND[k].one : KIND[k].name);
  const list = a => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  const pct = p => `${Math.round(p * 100)}%`;
  const an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;

  // ---------- the seat's view ----------
  const seatPw = (st, pid) => st.players[pid].powers[0];
  function view(st, pid) { return LS.fog(st, seatPw(st, pid)); }
  const sideOf = (v, pid) => v.players[pid].side;
  const myTurn = (v, pid) => v.phase === 'play' && v.players[pid].powers.includes(v.turn);
  const actorPw = (v, pid) => (myTurn(v, pid) ? v.turn : v.players[pid].powers[0]);
  const roundsLeft = v => (v.opts.turnLimit ? v.opts.turnLimit - v.round + 1 : null);

  // invader units next door to x, and the powers they belong to
  function nextDoor(v, x) { let k = 0; for (const y of N[x].adj) if (LS.isInv(v.own[y])) k += tot(v.n[y]); return k; }
  // territories of an invader power that trace a chain of its own land back to one of its zones
  function supplied(v, pw, without) {
    const seen = new Set(), q = [];
    N.forEach((n, z) => { if (n.zone && n.power === pw) { seen.add(z); q.push(z); } });
    while (q.length) { const z = q.shift(); for (const y of N[z].adj) if (y !== without && !seen.has(y) && v.own[y] === pw) { seen.add(y); q.push(y); } }
    return seen;
  }
  // an invader's units that would surrender at the end of its turn if nothing changes: [{ x, n }]
  function cutOff(v, pw) {
    if (!v.opts.supply) return [];
    const ok = supplied(v, pw), out = [];
    for (let x = 0; x < NT; x++) if (v.own[x] === pw && !ok.has(x) && tot(v.n[x])) out.push({ x, n: tot(v.n[x]) });
    return out;
  }
  // for the US: invader units that would lose supply if x were American again
  function cutValue(v, x) {
    const o = v.own[x]; if (!LS.isInv(o) || !v.opts.supply) return 0;
    const ok = supplied(v, o, x); let c = 0;
    for (let z = 0; z < NT; z++) if (z !== x && v.own[z] === o && !ok.has(z)) c += tot(v.n[z]);
    return c - cutOff(v, o).reduce((s, q) => s + q.n, 0);
  }
  // territories from x to the nearest invader units (any path), capped
  function frontDist(v, x) {
    const seen = new Map([[x, 0]]), q = [x];
    while (q.length) { const z = q.shift(), d = seen.get(z); if (z !== x && LS.isInv(v.own[z]) && tot(v.n[z])) return d; if (d >= 8) continue; for (const y of N[z].adj) if (!seen.has(y)) { seen.set(y, d + 1); q.push(y); } }
    return 9;
  }
  const areaText = a => a.city ? 'In ' + a.city : a.near ? 'Next to ' + a.near : a.sector != null ? LS.M.SECTORS[a.sector] + ' sector' : a.mountains ? 'Any mountains' : a.airlift ? 'Anywhere, even an empty occupied city' : 'Anywhere';
  // the same area in the middle of a sentence ("3 units for Denver", "for the Plains sector")
  const areaPhrase = a => a.city ? a.city : a.near ? 'next to ' + a.near : a.sector != null ? 'the ' + LS.M.SECTORS[a.sector] + ' sector' : a.mountains ? 'any mountains' : a.airlift ? 'anywhere, even an empty occupied city' : 'anywhere';
  const towerOK = v => !v.laserBuilt && v.lasersLeft > 0 && N.some(n => n.city && v.own[n.id] === 0 && !v.laser[n.id]);

  // ---------- status of a territory ----------
  // { level: 'ok' | 'warn' | 'danger' | 'info', text }
  function statusOf(v, pid, x) {
    const n = N[x], o = v.own[x], u = tot(v.n[x]), side = sideOf(v, pid);
    if (n.zone) return { level: 'info', text: `⚓ ${POW[n.power].short} landing zone · ${u}/${LS.STACK} units` };
    if (side === 'us') {
      if (o === 0) {
        const k = nextDoor(v, x), tw = v.laser[x] ? ' · 🗼 tower' : '';
        if (!k) return { level: 'ok', text: `${n.city ? '🏙 ' : ''}${plural(u, 'unit')}${tw} · ✓ no invaders next door` };
        if (!u) return { level: 'danger', text: `⚠ empty, ${plural(k, 'invader unit')} next door: they can walk in` };
        return { level: k >= u + 2 ? 'warn' : 'ok', text: `${n.city ? '🏙 ' : ''}${plural(u, 'unit')}${tw} · ${k >= u + 2 ? '⚠ ' : ''}${plural(k, 'invader unit')} next door` };
      }
      const c = cutValue(v, x);
      if (!u) return { level: 'info', text: `Empty: walk in during the advance, or drop partisans with a card, to retake it${n.city ? ' (+1 card next turn)' : ''}` };
      return { level: 'info', text: `Occupied by the ${POW[o].short}: ${plural(u, 'unit')}${c > 0 ? ` · retake it to cut off ${plural(c, 'unit')}` : ''}` };
    }
    if (LS.isInv(o)) {
      if (!tot(v.n[x])) return { level: 'info', text: `Held by the ${POW[o].short} · no units` };
      const cut = v.opts.supply && !supplied(v, o).has(x);
      return { level: cut ? 'danger' : 'ok', text: `${plural(u, 'unit')} · ${cut ? '⚠ cut off from its zones: surrenders at the end of its turn' : '✓ in supply'}` };
    }
    return { level: 'info', text: `${plural(u, 'defender')}${v.laser[x] ? ' · 🗼 laser tower' : ''}${LS.hard(x) ? ' · bring foot, mechanized and air together to hit on 5+' : ''}${!u ? ' · empty: walk in during the advance to take it' : ''}` };
  }

  // ---------- checklists: every requirement of an action, agreeing with LS.check ----------
  function checklist(v, pid, a) {
    const items = [], add = (key, ok, text) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : '✗ ') + text });
    const pw = actorPw(v, pid), S = v.step;
    const done = () => { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; };
    if (v.phase !== 'play') { add('over', false, 'the war is over'); return done(); }
    add('turn', v.turn === pw, v.turn === pw ? 'your turn' : `not your turn: the ${POW[v.turn].short} are moving`);
    if (!a || !a.t) { add('what', false, 'no order'); return done(); }
    if (a.t === 'laserBuild') {
      add('step', S === 'reinforce', S === 'reinforce' ? 'the build step' : 'towers go up at the start of the US turn');
      if (S !== 'reinforce') return done();
      add('one', !v.laserBuilt, v.laserBuilt ? 'one tower a turn: built already' : 'no tower built yet this turn');
      add('left', v.lasersLeft > 0, `${LS.MAX_LASERS - v.lasersLeft} of ${LS.MAX_LASERS} towers built`);
      const x = a.at, ok = N[x] && !N[x].zone;
      add('city', ok && N[x].city, ok && N[x].city ? `${nm(x)} is a city` : `${ok ? nm(x) : 'that'} is not a city`);
      if (ok && N[x].city) { add('held', v.own[x] === 0, v.own[x] === 0 ? 'held by the US' : `occupied by the ${POW[v.own[x]].short}`); add('free', !v.laser[x], v.laser[x] ? 'a tower stands here already' : 'no tower here yet'); }
      add('card', !v.pending, v.pending ? 'finish placing the card first' : 'no card being placed');
      return done();
    }
    if (a.t === 'play' || a.t === 'place' || a.t === 'placeAll' || a.t === 'skip') {
      add('step', S === 'reinforce', S === 'reinforce' ? 'the cards step' : 'cards are played at the start of the US turn');
      if (S !== 'reinforce') return done();
      if (a.t === 'play') { add('card', !v.pending, v.pending ? 'finish placing the card in play first' : 'no card being placed'); add('hand', v.hand.includes(a.card), v.hand.includes(a.card) ? 'the card is in your hand' : 'that card is not in your hand'); return done(); }
      add('pending', !!v.pending, v.pending ? `"${LS.CARDS[v.pending.card].title}" is in play` : 'play a card first');
      if (!v.pending || a.t !== 'place') return done();
      const ar = LS.cardArea(v.pending.card), x = a.at, n = N[x];
      const inA = n && !n.zone && LS.cardTargets(Object.assign({}, v, { own: v.own.map(() => 0), n: v.n.map(() => Z()) }), ar).includes(x);
      add('area', inA, inA ? `${nm(x)} is in the card's area (${areaPhrase(ar)})` : `${n ? nm(x) : 'that'} is outside the card's area: ${areaPhrase(ar)}`);
      if (inA) {
        const k = tot(v.n[x]);
        if (v.own[x] === 0) add('room', k < LS.STACK, `${k} of ${LS.STACK} units there`);
        else if (k) add('room', false, `${plural(k, 'invader unit')} there: cards only drop into empty enemy land`);
        else if (n.city && !ar.airlift) add('room', false, 'an occupied city: only the airlift cards drop into one');
        else add('room', true, `empty ${POW[v.own[x]].short} land: placing here retakes it`);
      }
      return done();
    }
    if (a.t === 'land' || a.t === 'landAll') {
      add('step', S === 'land', S === 'land' ? 'the landing step' : 'units land at the start of an invader turn');
      if (S !== 'land') return done();
      const w = v.wave || Z();
      if (a.t === 'landAll') { add('wave', tot(w) > 0, tot(w) ? `${plural(tot(w), 'unit')} to land` : 'nothing left to land'); return done(); }
      add('wave', w[a.k] > 0, w[a.k] > 0 ? `${w[a.k]} ${unitWord(a.k, w[a.k])} to land` : 'no such unit in this wave');
      const z = N[a.at], mine = z && z.zone && z.power === pw;
      add('zone', mine, mine ? `${z.name} is your zone` : 'land in one of your own zones (striped)');
      if (mine) { const k = tot(v.n[a.at]); add('room', k < LS.STACK, `${k} of ${LS.STACK} units there`); }
      return done();
    }
    if (a.t === 'move') {
      const st = S === 'move' || S === 'advance';
      add('step', st, st ? (S === 'move' ? 'the first movement' : 'the advance') : 'units move in the movement steps');
      if (!st) return done();
      const x = a.from, y = a.to; if (!N[x] || !N[y]) { add('where', false, 'no such place'); return done(); }
      add('yours', v.own[x] === pw, v.own[x] === pw ? `your units in ${nm(x)}` : `${nm(x)} is not yours`);
      if (v.own[x] !== pw) return done();
      const u = Object.assign(Z(), a.u || {}), f = LS.free(v, x);
      add('picked', tot(u) > 0, tot(u) ? `${plural(tot(u), 'unit')} picked` : 'pick some units');
      const fresh = KINDS.every(k => u[k] >= 0 && u[k] <= f[k] && u[k] % 1 === 0);
      add('fresh', fresh, fresh ? `${plural(tot(f), 'unit')} here can still move` : `only ${plural(tot(f), 'unit')} here can still move`);
      if (!tot(u) || !fresh) return done();
      if (S === 'move' && (u.i || u.p)) { const ok = u.i + u.p <= u.m; add('carry', ok, `${plural(u.i + u.p, 'foot unit')}, ${plural(u.m, 'mobile unit')} to carry them${ok ? '' : ' (one each; foot walks in the advance)'}`); if (!ok) return done(); }
      const r = LS.reach(v, pw, x, u), can = r.has(y);
      let why = `can reach ${nm(y)}`;
      if (!can) {
        const o = v.own[y], k = tot(v.n[y]);
        if (o === pw && k + tot(u) > LS.STACK) why = `${nm(y)} would hold ${k + tot(u)}: 5 units at most`;
        else if (o !== pw && N[y].zone) why = `${nm(y)} is another power's zone`;
        else if (o !== pw && S === 'move') why = `${nm(y)} is enemy land: take it in the advance`;
        else if (o !== pw && k) why = `${nm(y)} has enemy units: attack it first`;
        else if (o !== pw && u.b === tot(u)) why = 'bombers alone can\'t take land';
        else if (o !== pw && !LS.enemies(pw, o)) why = `${nm(y)} belongs to an ally`;
        else why = `${nm(y)} is out of reach this step`;
      }
      add('reach', can, why);
      return done();
    }
    if (a.t === 'fire') {
      add('step', S === 'laser', S === 'laser' ? 'the laser step' : 'towers fire in the laser step');
      if (S !== 'laser') return done();
      const x = a.from, tw = N[x] && v.laser[x] && v.own[x] === 0;
      add('tower', tw, tw ? `the ${nm(x)} tower` : 'pick one of your towers');
      if (!tw) return done();
      add('fresh', !v.fired[x], v.fired[x] ? 'it fired already this turn' : 'it hasn\'t fired yet');
      const y = a.at, enemy = N[y] && !N[y].zone && LS.isInv(v.own[y]) && tot(v.n[y]) > 0;
      add('target', enemy, enemy ? `${plural(tot(v.n[y]), 'invader unit')} in ${nm(y)}` : N[y] && N[y].zone ? `${nm(y)} is out at sea or across the border: out of reach` : `no invader units in ${N[y] ? nm(y) : 'that place'}`);
      if (!enemy) return done();
      add('aimed', !v.aimed[y], v.aimed[y] ? 'another tower aimed there already this turn' : 'no other tower aimed there');
      if (v.opts.shortLasers) { const inR = LS.laserTargets(Object.assign({}, v, { aimed: {} }), x).includes(y); add('range', inR, inR ? 'within 3 territories' : 'more than 3 territories away (short-range lasers)'); }
      return done();
    }
    if (a.t === 'attack') {
      add('step', S === 'battle', S === 'battle' ? 'the battle step' : 'battles happen in the battle step');
      if (S !== 'battle') return done();
      const x = a.at; if (!N[x] || N[x].zone) { add('land', false, 'attack a territory, not a landing zone'); return done(); }
      const enemy = LS.enemies(pw, v.own[x]) && tot(v.n[x]) > 0;
      add('enemy', enemy, enemy ? `${plural(tot(v.n[x]), 'enemy unit')} in ${nm(x)}` : !LS.enemies(pw, v.own[x]) ? `${nm(x)} is ${v.own[x] === pw ? 'yours' : 'an ally\'s'}` : `${nm(x)} is empty: walk in during the advance`);
      if (!enemy) return done();
      add('once', !v.attacked[x], v.attacked[x] ? 'attacked already this turn' : 'not attacked yet this turn');
      const pool = LS.attackPool(v, pw, x), u = Object.assign(Z(), a.u || {});
      if (!tot(pool)) { add('units', false, 'no fresh units of yours next to it'); return done(); }
      const fits = tot(u) > 0 && KINDS.every(k => u[k] >= 0 && u[k] <= pool[k] && u[k] % 1 === 0);
      add('units', fits, tot(u) ? `${tot(u)} attacking, of ${plural(tot(pool), 'fresh unit')} next to it` : `pick attackers (${plural(tot(pool), 'fresh unit')} next to it)`);
      return done();
    }
    if (a.t === 'next') { if (S === 'reinforce') add('card', !v.pending, v.pending ? 'finish placing this card first' : 'nothing left to place'); else add('go', true, 'on to the next step'); return done(); }
    add('what', false, 'that order isn\'t used now');
    return done();
  }

  // ---------- intents: what the other side will likely do next turn ----------
  // From the engine's own battle bot on this seat's view, as if the power's battle step came now (its personality
  // is hidden, so the default one stands in). [{ pw, at, from: [x], u, clear, text }]
  function intents(v, pid) {
    const side = sideOf(v, pid), out = [];
    const rivals = side === 'us' ? LS.INV.filter(pw => LS.alive(v, pw)) : [0];
    for (const pw of rivals) {
      const w = Object.assign({}, v, { turn: pw, step: 'battle', attacked: {}, sp: N.map(() => Z()), botPersona: null });
      for (let k = 0; k < 3; k++) {
        const a = LS.think(w, pw); if (!a || a.t !== 'attack') break;
        const from = N[a.at].adj.filter(y => w.own[y] === pw && tot(LS.unspent(w, y)));
        const sim = LS.simBattle(a.at, a.u, w.n[a.at], 4049 + a.at * 7, 60);
        out.push({ pw, at: a.at, from, u: a.u, clear: sim.clear, text: `Next ${POW[pw].short} turn: likely attacks ${nm(a.at)} from ${list(from.map(nm))} (${tot(a.u)} against ${tot(w.n[a.at])}, about ${pct(sim.clear)} to clear it)` });
        w.attacked = Object.assign({}, w.attacked, { [a.at]: 1 }); w.sp = w.sp.map((s, y) => (from.includes(y) ? Object.assign({}, w.n[y]) : s));
      }
      if (pw === 0) { const t = N.filter(n => v.laser[n.id] && v.own[n.id] === 0).length; if (t) out.push({ pw, at: null, from: [], u: Z(), clear: 0, text: `Next USA turn: ${plural(t, 'laser tower')} can each fire at one of your stacks (5+ on a d10)` }); }
    }
    return out;
  }
  // the intents that touch territory x (as target or source)
  const intentsAt = (I, x) => I.filter(i => i.at === x || i.from.includes(x));

  // ---------- real choices, side by side ----------
  function attackOptions(v, pid) {
    if (!myTurn(v, pid) || v.step !== 'battle') return [];
    const pw = v.turn, out = [];
    for (let x = 0; x < NT; x++) {
      if (v.attacked[x] || !LS.enemies(pw, v.own[x]) || !tot(v.n[x])) continue;
      const pool = LS.attackPool(v, pw, x); if (!tot(pool)) continue;
      const sim = LS.simBattle(x, pool, v.n[x], 7919 + x * 13, 60), need = LS.needFor(x, pool);
      const prize = N[x].city ? 'a city' : N[x].mountain ? 'mountains' : 'open land';
      out.push({ at: x, clear: sim.clear, aLoss: sim.aLoss, dLoss: sim.dLoss, need, pool, prize, text: `${nm(x)}: ${prize}, ${tot(pool)} vs ${tot(v.n[x])}, ${pct(sim.clear)} to clear, hits on ${need}+` });
    }
    return out.sort((a, b) => (N[b.at].city ? 1 : 0) * b.clear - (N[a.at].city ? 1 : 0) * a.clear || b.clear - a.clear || a.at - b.at);
  }
  function towerOptions(v, pid) {
    if (!myTurn(v, pid) || v.step !== 'reinforce' || v.turn !== 0 || !towerOK(v)) return [];
    const out = [];
    for (const n of N) if (n.city && v.own[n.id] === 0 && !v.laser[n.id]) {
      const d = frontDist(v, n.id), k = nextDoor(v, n.id), g = tot(v.n[n.id]);
      const reach = v.opts.shortLasers ? LS.laserTargets(Object.assign({}, v, { aimed: {} }), n.id).length : null;
      out.push({ at: n.id, d, k, g, reach, text: `${n.name}: ${d >= 9 ? 'far from the front' : `${plural(d, 'territory', 'territories')} from the invaders`}, ${plural(g, 'guard')}${k ? `, ${plural(k, 'invader unit')} next door` : ''}${reach != null ? `, ${plural(reach, 'target')} in range` : ''}` });
    }
    // near the front but not about to fall
    return out.sort((a, b) => (a.d + Math.max(0, a.k - a.g)) - (b.d + Math.max(0, b.k - b.g)) || b.g - a.g || a.at - b.at);
  }

  // ---------- what to do next ----------
  // [{ pri, k, text, at?, from?, sel? }] most useful first; o.skipTower: the player chose no tower this turn
  function advice(v, pid, o) {
    o = o || {}; const out = [], add = (pri, k, text, extra) => out.push(Object.assign({ pri, k, text }, extra || {}));
    const P = v.players[pid]; if (!P || v.phase !== 'play') return out;
    const side = P.side, held = LS.invCities(v), left = roundsLeft(v);
    if (!myTurn(v, pid)) {
      const I = intents(v, pid).filter(i => i.at != null);
      if (side === 'us') {
        const top = I.filter(i => N[i.at].city).sort((a, b) => b.clear - a.clear)[0] || I[0];
        if (top) add(30, 'watch', `${POW[v.turn].short} moves now. Most at risk: ${nm(top.at)} (${plural(nextDoor(v, top.at), 'invader unit')} next door, ${tot(v.n[top.at])} defending)`, { at: top.at });
        else add(20, 'watch', `${POW[v.turn].short} moves now. Tap the map to skip a step, or Skip ▸▸ for the rest of the turn.`);
      } else {
        const top = I.sort((a, b) => b.clear - a.clear)[0];
        add(20, 'watch', top ? `America moves now. It may counterattack ${nm(top.at)} (${pct(top.clear)} to clear)` : 'Your allies or America move now. Watch, or tap the map to skip a step.', top ? { at: top.at } : null);
      }
      return sortA(out);
    }
    const pw = v.turn, S = v.step;
    const think = extra => { try { return LS.think(Object.assign({}, v, { botPersona: null }, extra || {}), pw); } catch (e) { return null; } };
    if (side === 'us') {
      // empty cities with invaders next door: the most urgent thing on the board
      const bare = N.filter(n => n.city && v.own[n.id] === 0 && !tot(v.n[n.id]) && nextDoor(v, n.id) > 0).map(n => n.id);
      if (S === 'reinforce') {
        if (v.pending) {
          const C = LS.CARDS[v.pending.card], k = LS.unitFor(v, v.pending.left[0]) || 'p', a = think();
          if (a && a.t === 'place') {
            const x = a.at, enemy = v.own[x] !== 0;
            add(100, 'place', `Place ${an(KIND[k].one)} in ${nm(x)} (${plural(v.pending.left.length, 'unit')} left on "${C.title}"): ${enemy ? `empty enemy land, so it's retaken${N[x].city ? ' (+1 card next turn)' : ''}` : `${tot(v.n[x])} there, ${plural(nextDoor(v, x), 'invader unit')} next door`}`, { at: x });
          } else add(100, 'place', `Nowhere useful for "${C.title}": Discard the rest`);
          return sortA(out);
        }
        if (towerOK(v) && !o.skipTower) {
          const T = towerOptions(v, pid)[0];
          if (T) add(95, 'tower', `Build a laser tower in ${nm(T.at)} (${v.lasersLeft} of ${LS.MAX_LASERS} left): ${T.d >= 9 ? 'far from the front' : `${plural(T.d, 'territory', 'territories')} from the invaders`}, ${plural(T.g, 'guard')}`, { at: T.at });
        }
        // a card that retakes a city now
        for (const c of v.hand) { const ts = LS.cardTargets(v, LS.cardArea(c)).filter(x => v.own[x] !== 0 && N[x].city); if (ts.length) { add(92, 'retake', `Play "${LS.CARDS[c].title}": it can retake ${nm(ts[0])}, empty and enemy-held (+1 card next turn)`, { at: ts[0], card: c }); break; } }
        const a = think({ laserBuilt: true });
        if (a && a.t === 'play') { const C = LS.CARDS[a.card], ts = LS.cardTargets(v, LS.cardArea(a.card)); add(80, 'card', `Play "${C.title}": ${plural(C.units.length, 'unit')} for ${areaPhrase(C.area)} (${plural(ts.length, 'place')} it can drop)`, { card: a.card }); }
        if (bare.length) add(75, 'bare', `${nm(bare[0])} is empty with ${plural(nextDoor(v, bare[0]), 'invader unit')} next door: a card or a move can guard it`, { at: bare[0] });
        if (v.hand.length && v.opts.hand) add(30, 'keep', `Cards you keep stay secret (up to ${LS.HAND_MAX}). Then On to movement ▸`);
        add(10, 'next', 'Done here? On to movement ▸');
        return sortA(out);
      }
      if (S === 'laser') {
        const a = think();
        if (a && a.t === 'fire') add(90, 'fire', `Fire the ${nm(a.from)} tower at ${nm(a.at)} (${LS.desc(v.n[a.at])}): 5+ on a d10 destroys its strongest unit`, { at: a.at, from: a.from });
        add(10, 'next', 'Done firing? On to battles ▸');
        return sortA(out);
      }
      if (S === 'battle') return sortA(battleAdvice(v, pid, out, add, think));
      // move or advance
      const a = think(), adv = S === 'advance';
      if (a && a.t === 'move') {
        const r = LS.reach(v, pw, a.from, a.u).get(a.to);
        if (r && r.enter) add(92, 'retake', `Walk into ${nm(a.to)} from ${nm(a.from)}: it's empty, so it's American again${N[a.to].city ? ' (+1 card next turn)' : ''}`, { at: a.to, from: a.from, u: a.u });
        else add(80, 'move', `Move ${LS.desc(a.u)} from ${nm(a.from)} to ${nm(a.to)}: ${nm(a.to)} has ${tot(v.n[a.to])}, with ${plural(nextDoor(v, a.to), 'invader unit')} next door`, { at: a.to, from: a.from, u: a.u });
      }
      if (bare.length) add(85, 'bare', `${nm(bare[0])} is empty with ${plural(nextDoor(v, bare[0]), 'invader unit')} next door: move a unit in`, { at: bare[0] });
      const cuts = N.filter(n => !n.zone && LS.isInv(v.own[n.id])).map(n => [n.id, cutValue(v, n.id)]).filter(q => q[1] >= 2).sort((p, q) => q[1] - p[1]);
      if (cuts.length) add(adv && !tot(v.n[cuts[0][0]]) ? 88 : 40, 'cut', `Retake ${nm(cuts[0][0])} to cut off ${plural(cuts[0][1], 'invader unit')}: cut-off units surrender at the end of their turn`, { at: cuts[0][0] });
      add(10, 'next', adv ? `Done? End turn ▸ (the invaders hold ${held} of ${LS.CITY_GOAL} cities${left ? `, ${plural(left, 'round')} left` : ''})` : 'Done moving? On to lasers and battles ▸');
      return sortA(out);
    }
    // ----- an invader -----
    const cut = cutOff(v, pw);
    if (cut.length) add(S === 'advance' || S === 'battle' ? 88 : 60, 'supply', `⚠ ${plural(cut.reduce((s, q) => s + q.n, 0), 'unit')} in ${list(cut.slice(0, 2).map(q => nm(q.x)))} ${cut.length > 2 ? 'and more ' : ''}are cut off from your zones: they surrender at the end of your turn`, { at: cut[0].x });
    if (S === 'land') {
      const a = think();
      if (a && a.t === 'land') { const tg = N[a.at].adj.filter(y => !N[y].zone && v.own[y] === 0).sort((p, q) => tot(v.n[p]) - tot(v.n[q]) || p - q)[0]; add(95, 'land', `Land ${plural(tot(v.wave || Z()), 'unit')}: ${nm(a.at)} is a good zone${tg != null ? `, next to ${nm(tg)} (${plural(tot(v.n[tg]), 'defender')})` : ''}. Or tap Land the rest for me`, { at: a.at }); }
      return sortA(out);
    }
    if (S === 'battle') return sortA(battleAdvice(v, pid, out, add, think));
    const a = think();
    if (a && a.t === 'move') {
      const r = LS.reach(v, pw, a.from, a.u).get(a.to);
      if (r && r.enter) add(92, 'take', `Walk into ${nm(a.to)}: it's empty${N[a.to].city ? `, a city (the invaders would hold ${held + 1} of ${LS.CITY_GOAL})` : ''}`, { at: a.to, from: a.from, u: a.u });
      else { const tg = N[a.to].adj.filter(y => !N[y].zone && v.own[y] === 0).sort((p, q) => (N[q].city ? 1 : 0) - (N[p].city ? 1 : 0) || tot(v.n[p]) - tot(v.n[q]))[0]; add(80, 'move', `Move ${LS.desc(a.u)} from ${nm(a.from)} to ${nm(a.to)}${tg != null ? `, next to ${nm(tg)} (${plural(tot(v.n[tg]), 'defender')})` : ''}`, { at: a.to, from: a.from, u: a.u }); }
    }
    add(10, 'next', S === 'advance' ? `Done? End turn ▸ (you hold ${held} of ${LS.CITY_GOAL} cities${left ? `, ${plural(left, 'round')} left` : ''})` : 'Done moving? On to battles ▸');
    return sortA(out);
  }
  function battleAdvice(v, pid, out, add, think) {
    const a = think(), opts = attackOptions(v, pid);
    if (a && a.t === 'attack') {
      const o = opts.find(q => q.at === a.at) || { clear: 0, need: 5 };
      add(88, 'attack', `Attack ${nm(a.at)} with ${plural(tot(a.u), 'unit')} against ${tot(v.n[a.at])}: about ${pct(o.clear)} to clear it${o.need === 6 ? ' (no combined arms: hits on 6+)' : ''}, then walk in during the advance`, { at: a.at });
    } else if (opts.length) add(40, 'noattack', `No attack has good odds now (best: ${nm(opts.sort((p, q) => q.clear - p.clear)[0].at)}, ${pct(opts[0].clear)}). Done with battles ▸`);
    add(10, 'next', 'Done with battles? On to the advance ▸');
    return out;
  }
  const sortA = a => a.sort((x, y) => y.pri - x.pri);

  // ---------- while you were away ----------
  // fxs: the events since your last turn (in order). Returns short lines, most important first.
  function away(fxs, v, pid) {
    const side = sideOf(v, pid), L = [];
    const fell = [], freed = [], landed = {}, sur = {}; let lost = 0, killed = 0, towersLost = [], zaps = 0, zapHits = 0, cards = 0, drops = 0;
    for (const f of fxs) {
      if (f.kind === 'move' && f.cap && f.cap.city) { (f.pw === 0 ? freed : fell).push(nm(f.to)); if (f.cap.laser && f.pw !== 0) towersLost.push(nm(f.to)); }
      else if (f.kind === 'move' && f.cap && f.cap.laser && f.pw !== 0) towersLost.push(nm(f.to));
      else if (f.kind === 'place') { drops++; if (f.cap && f.cap.city) freed.push(nm(f.at)); }
      else if (f.kind === 'wave') landed[f.pw] = (landed[f.pw] || 0) + tot(f.u);
      else if (f.kind === 'battle') { const usDef = f.def === 0; if ((side === 'us') === usDef) { lost += tot(f.dLost); killed += tot(f.aLost); } else { lost += tot(f.aLost); killed += tot(f.dLost); } }
      else if (f.kind === 'supply') { const k = Object.values(f.lost).reduce((s, u) => s + tot(u), 0); sur[f.pw] = (sur[f.pw] || 0) + k; }
      else if (f.kind === 'laser') { zaps++; if (f.hit) zapHits++; }
      else if (f.kind === 'card') cards++;
    }
    const held = LS.invCities(v);
    if (fell.length) L.push([10, `🏙 ${side === 'us' ? 'You lost' : 'Invaders took'} ${list(fell)}: the invaders hold ${held} of ${LS.CITY_GOAL} cities`]);
    if (freed.length) L.push([10, `🗽 America retook ${list(freed)}${side === 'us' ? ' (+1 card each)' : ''}`]);
    if (towersLost.length) L.push([9, `🗼 Laser tower${towersLost.length > 1 ? 's' : ''} lost at ${list(towersLost)}`]);
    const sk = Object.keys(sur).filter(k => sur[k]); if (sk.length) L.push([9, `✂️ Cut off from supply: ${sk.map(k => `${plural(sur[k], POW[k].short + ' unit')}`).join(', ')} surrendered`]);
    if (lost || killed) L.push([8, `⚔️ Battles: ${side === 'us' ? 'you' : 'the invasion'} lost ${plural(lost, 'unit')} and destroyed ${killed}`]);
    const lk = Object.keys(landed); if (lk.length) L.push([6, `🛬 Landed: ${lk.map(k => `${POW[k].short} ${landed[k]}`).join(', ')}`]);
    if (zaps) L.push([6, `🔆 US towers fired ${plural(zaps, 'time')}: ${plural(zapHits, 'hit')}`]);
    if (cards) L.push([5, `📻 America played ${plural(cards, 'card')}: ${plural(drops, 'unit')} dropped in`]);
    if (side === 'us' && !fell.length && !freed.length && (lost || lk.length)) L.push([4, `✓ No cities lost: the invaders hold ${held} of ${LS.CITY_GOAL}`]);
    return L.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  // ---------- resource flows: the toast for a gain or loss as it lands ----------
  // own: who holds each territory as the beat lands (the renderer's visible map); returns { text, kind, key } or null
  function flow(f, v, pid, own) {
    own = own || v.own; const held = own.reduce((s, o, x) => s + (N[x] && N[x].city && LS.isInv(o) ? 1 : 0), 0);
    const goal = `${held} of ${LS.CITY_GOAL}`;
    if (f.kind === 'move' && f.cap) {
      if (f.pw === 0) return { kind: 'good', key: 'cities', text: N[f.to].city ? `🗽 ${nm(f.to)} is free! +1 card next turn (invaders hold ${goal})` : `🗽 ${nm(f.to)} retaken` };
      if (N[f.to].city) return { kind: 'bad', key: 'cities', text: `🏙 ${nm(f.to)} falls to the ${POW[f.pw].short}${f.cap.laser ? ' (its tower is smashed)' : ''}: invaders hold ${goal}` };
      return null;
    }
    if (f.kind === 'place') return f.cap ? { kind: 'good', key: 'cities', text: N[f.at].city ? `🪂 ${nm(f.at)} retaken by partisans! +1 card next turn (invaders hold ${goal})` : `🪂 ${nm(f.at)} retaken by ${an(KIND[f.k].one)}` } : null;
    if (f.kind === 'draw') { const b = f.n - 2; return f.n ? { kind: 'good', key: 'hand', text: `📻 +${plural(f.n, 'card')}: 2 a turn${b > 0 ? ` + ${b} for ${plural(b, 'city', 'cities')} retaken` : ''} (hand ${v.hand.length})` } : null; }
    if (f.kind === 'wave') { const r = tot(v.reserve[f.pw] || Z()); return { kind: 'info', key: 'reserve', text: `🛬 +${tot(f.u)} ${POW[f.pw].short} units from ${POW[f.pw].from} (${r} still in reserve)` }; }
    if (f.kind === 'supply') { const k = Object.values(f.lost).reduce((s, u) => s + tot(u), 0); return { kind: 'good', key: 'units', text: `✂️ ${plural(k, POW[f.pw].short + ' unit')} surrender${k === 1 ? 's' : ''} in ${list(Object.keys(f.lost).map(x => nm(+x)))}: cut off from their zones` }; }
    if (f.kind === 'laserBuilt') { const n = LS.MAX_LASERS - (v.lasersLeft != null ? v.lasersLeft : 0); return { kind: 'info', key: 'towers', text: `🗼 A tower rises over ${nm(f.at)} (${n} of ${LS.MAX_LASERS} built)` }; }
    if (f.kind === 'laser') return { kind: f.hit ? 'good' : 'info', key: 'units', text: f.hit ? `🔆 ${nm(f.from)} tower: ${f.r}, ${an(KIND[f.k].one)} destroyed in ${nm(f.at)}` : `🔆 ${nm(f.from)} tower: ${f.r}, a miss at ${nm(f.at)} (5+ hits)` };
    return null;
  }

  // ---------- the guided first game ----------
  // side: which side sees the step; target: a CSS selector to highlight (the first match on screen); wait: 'act'
  // moves on by itself when the step's action happens (the tower is built / the first unit lands)
  const TOUR = [
    { id: 'goal', side: 'us', title: 'Hold out', target: '#citiesBox', text: 'Three powers invade at once. They need <b>18 of the 30 cities</b>; this counter shows how many they hold. You win by holding out <b>10 rounds</b>, or by destroying every invader.' },
    { id: 'order', side: 'us', title: 'They move first', target: '#who', text: 'Each round the <b>Pacific</b>, <b>Sierra</b> and <b>Atlantic</b> powers move, then you. Watch each move, tap the map to skip a step, or <b>Skip ▸▸</b> the rest. The chips show each side\'s cities 🏙 and units ⚔.' },
    { id: 'away', side: 'us', title: 'While you were away', target: '#away, #hint', text: 'When your turn starts, a box sums up what happened: <b>cities lost</b>, landings, battles. Hover or tap any territory for its card: who holds it, its units, and <b>what the enemy will likely do next turn</b>.' },
    { id: 'tower', side: 'us', title: 'Laser towers', target: '#panel', wait: 'act', text: 'Build <b>one tower a turn</b> in a US city: tap a glowing city. Each tower fires once a turn at any invader stack: <b>5+ on a d10</b> destroys its strongest unit. A tower falls with its city. <b>Try it now.</b>' },
    { id: 'cards', side: 'us', title: 'Partisan cards', target: '.hand, #handN', text: 'You draw <b>2 cards a turn</b>, +1 for each city you retook. A card drops partisans (or returning units) in its area: into US land with room, or into <b>empty enemy land</b>, which is retaken.' },
    { id: 'move', side: 'us', title: 'Move and fight', target: '#hint', text: '<b>First movement:</b> tanks and mobile units move 1, helicopters 2, bombers 4, through your own land, 5 units a territory. Then lasers fire, then <b>battles</b>: the defender fires first; a city needs foot, mechanized and air together to hit on 5+.' },
    { id: 'supply', side: 'us', title: 'Advance and supply', target: '#citiesBox', text: 'In the <b>advance</b>, walk into empty enemy land to take it back. Invader units that can\'t trace their own land back to a zone <b>surrender</b>: retake the right territory and cut them off.' },
    { id: 'advice', side: 'us', title: 'Your adviser', target: '#coachLine', text: 'The <b>💡 line</b> suggests a good next move and why, with numbers. Tap it to see the place. Turn it off, or replay this tour, from the ☰ menu.' },

    { id: 'goal', side: 'inv', title: 'Take 18 cities', target: '#citiesBox', text: 'You lead the invasion. The invaders win together by holding <b>18 of the 30 cities</b> at the end of an American turn. America wins if it holds out <b>10 rounds</b>. This counter shows the cities you hold.' },
    { id: 'order', side: 'inv', title: 'Three fronts', target: '#who', text: 'Each round the <b>Pacific</b>, <b>Sierra</b> and <b>Atlantic</b> powers move in turn, then America. The chips show each side\'s cities 🏙 and units ⚔. Allies never fight each other.' },
    { id: 'land', side: 'inv', title: 'Land your wave', target: '.wave', wait: 'act', text: 'Your units arrive in your <b>landing zones</b> (striped sea or border land): <b>20</b> in round 1, then 8 a turn. Pick a unit, tap a zone, <b>5 a zone</b>. Or tap Land the rest for me. <b>Try it now.</b>' },
    { id: 'move', side: 'inv', title: 'First movement', target: '#hint', text: 'Tanks and mobile units move 1, helicopters 2, bombers 4, through your own land. <b>Foot units ride</b> with mobile units (one each), or walk in the advance.' },
    { id: 'battle', side: 'inv', title: 'Battles', target: '#hint', text: 'Attack with fresh units next to a target. <b>The defender fires first.</b> 5+ hits, but a <b>city or mountains</b> needs foot, mechanized and air together, or only 6+ hits. The dock shows your odds.' },
    { id: 'advance', side: 'inv', title: 'Advance', target: '#citiesBox', text: 'In the <b>advance</b>, walk into empty land to take it. <b>That is how cities fall.</b> Watch out for laser towers: each fires at one of your stacks every American turn.' },
    { id: 'supply', side: 'inv', title: 'Supply lines', target: '#hint', text: 'At the end of your turn, units that can\'t trace your own land back to one of your zones <b>surrender</b>. Keep a chain behind every push. Partisans drop behind your lines to cut it.' },
    { id: 'advice', side: 'inv', title: 'Your adviser', target: '#coachLine', text: 'The <b>💡 line</b> suggests a good next move and why, with numbers. Tap it to see the place. Turn it off, or replay this tour, from the ☰ menu.' }
  ];
  const tourFor = side => TOUR.filter(t => t.side === side);

  const LSHelp = { view, advice, statusOf, checklist, intents, intentsAt, attackOptions, towerOptions, away, flow, TOUR, tourFor, cutOff, cutValue, supplied, nextDoor, frontDist, areaText, areaPhrase, towerOK, myTurn };
  if (typeof module !== 'undefined' && module.exports) module.exports = LSHelp; else root.LSHelp = LSHelp;
})(typeof window !== 'undefined' ? window : globalThis);
