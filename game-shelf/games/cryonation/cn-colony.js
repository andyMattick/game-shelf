/* CryoNation: the Colony game (Andy's rules, Dec 19, 2026), played on top of the stack simulation.
 * Pure: no window, document, timers, Math.random or Date. State is plain JSON; the only way it changes is
 * CN.colony.apply(state, seat, action), which returns a new state. Every number comes from CN_DATA.colony.
 *
 * Four factions (the four layers) share a frozen planet. Each round: the Mission Czar deals missions onto the map,
 * the Provisioner-General wakes colonists, the Cryo-Warden hands them out, the Architect builds, engineers are posted,
 * then everyone takes turns sending people to missions; soldiers roll against the threat, the Mission Czar decides
 * who is hurt and who is rewarded, failed missions shake the Hole, the Hole Czar may fire the laser, and the planet
 * answers (power, food, Aether, a planet card, and the stack underneath runs ten cycles). Most influence wins.
 *
 * The round is a chain of steps. st.step = { k, who, ... } is the decision waiting now (who = a faction id); steps
 * nobody needs to decide run inline. A step with exactly one legal choice is taken automatically. */
(function (G) {
  'use strict';
  const CN = G.CN;
  const X = () => G.CN_DATA.colony;
  const C = CN.colony = {};
  const FACS = ['crown', 'midsole', 'warrens', 'abyss'];
  C.FACS = FACS;
  const rand = CN.rand, hash01 = CN.hash01;
  const clone = x => JSON.parse(JSON.stringify(x));
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

  // ---------- small lookups ----------
  const czar = (st, id) => st.czars[id];
  C.czar = czar;
  const seatsOf = (st, fac) => X().czars.filter(z => st.czars[z.id] === fac).map(z => z.id);
  C.seatsOf = seatsOf;
  const czarDef = id => X().czars.find(z => z.id === id);
  C.czarDef = czarDef;
  const mdef = id => X().missions.find(m => m.id === id);
  C.mdef = mdef;
  const bdef = id => X().buildings.find(b => b.id === id);
  C.bdef = bdef;
  const place = id => X().places.find(p => p.id === id);
  C.place = place;
  const fname = fac => X().factions[fac].short;
  C.fname = fname;
  const levelOf = site => { const p = place(site); return p && p.kind === 'hole' ? p.level : 0; };
  C.levelOf = levelOf;
  const space = st => X().start.baseSpace + st.hole.depth * X().hole.spacePerLevel;
  C.space = space;
  const doctrineOf = (st, fac) => st.world.civs[fac].doctrine;
  C.doctrineOf = doctrineOf;
  const docName = (st, d) => { const x = CN.doc(st.world, d); return x ? x.name : d; };
  C.docName = docName;
  // will this colonist serve that faction? Own layer always; otherwise their creed must not be opposed
  const serves = (st, col, fac) => col.fac === fac || CN.compat(st.world, col.doctrine || doctrineOf(st, col.fac), doctrineOf(st, fac)) > X().rules.opposedAt;
  C.serves = serves;
  const colName = col => col.name;
  function roleText(col) {
    if (col.role === 'engineer') return X().specs[col.spec].name;
    if (col.role === 'soldier') return 'Soldier card';
    return 'Miner';
  }
  C.roleText = roleText;
  const handOf = (st, fac) => st.f[fac].hand.map(id => st.col[id]);
  C.handOf = handOf;
  const bOn = (st, b) => b.on && !(b.off > st.round);
  C.bOn = bOn;
  const hasB = (st, key) => st.buildings.some(b => bOn(st, b) && bdef(b.def)[key]);
  C.hasB = hasB;
  function controller(st, b) {
    const n = {}; let best = null;
    for (const id of b.eng) { const f = st.col[id].fac; n[f] = (n[f] || 0) + 1; }
    for (const id of b.eng) { const f = st.col[id].fac; if (!best || n[f] > n[best]) best = f; }
    return best;
  }
  C.controller = controller;
  function mood(st, siteId) {
    const m = st.moods[siteId];
    return m && m.until >= st.round ? m.mood : 'calm';
  }
  C.mood = mood;
  const lead = st => FACS.slice().sort((a, b) => st.f[b].inf - st.f[a].inf || FACS.indexOf(a) - FACS.indexOf(b))[0];
  C.leader = lead;

  // ---------- the log (one line per thing that happened) and the effects queue for the screen ----------
  function log(st, kind, text, extra) {
    const e = { n: st.nlog++, r: st.round, kind, text };
    if (extra) for (const k of Object.keys(extra)) e[k] = extra[k];
    st.log.push(e); if (st.log.length > 400) st.log.splice(0, st.log.length - 400);
    return e;
  }
  C.log = log;
  const fx = (st, e) => { st.fx.push(e); };

  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // ---------- names: never the same twice in a row, never reused while there are fresh ones ----------
  function namePool(fac) {
    const base = G.CN_DATA.names[fac].slice(), extra = (X().names && X().names[fac]) || [];
    if (fac === 'abyss') return base.concat(extra);
    const firsts = base.map(n => n.split(' ')[0]), lasts = base.map(n => n.split(' ').slice(1).join(' '));
    const out = [];
    for (let i = 0; i < firsts.length; i++) for (let j = 0; j < lasts.length; j++) if ((i * 3 + j) % 2 === 0 || i === j) out.push(firsts[i] + ' ' + lasts[j]);
    return out.concat(extra);
  }

  // ---------- a new game ----------
  C.newGame = function (seed, opts) {
    opts = opts || {};
    seed = (seed >>> 0) || 1;
    const K = X();
    const st = {
      v: 1, game: 'cryonation-colony', seed, rng: (Math.imul(seed, 2246822519) ^ 0x51ed270b) >>> 0 || 7, round: 1, over: false, end: null, winner: null,
      player: opts.noPlayer ? null : (FACS.indexOf(opts.faction) >= 0 ? opts.faction : 'midsole'),
      phase: 'missions', ph: {}, step: null, fx: [], log: [], nlog: 1, nextId: 1,
      f: {}, col: {}, deck: [], mdeck: [], mdisc: [], missions: {}, slots: {}, dark: {}, bdeck: [], bdisc: [], buildings: [],
      supply: clone(K.start.supply), aether: K.start.aether, aetherBy: {}, nextThr: 0,
      hole: { depth: K.start.holeDepth, max: K.start.holeMax, lost: 0 }, moods: {}, temp: {}, works: { food: 0, salvage: 0 },
      planet: { deck: [], last: null, next: null, forecast: null }, czars: {}, hospital: [], garrison: K.start.garrison,
      tsp: [], famine: 0, first: 0, roundHurt: {}, world: null, worldSeen: 0, worldDerived: 0, settled: {}, woken: [],
      stats: { rounds: 0, disasters: 0, planetFights: 0, planetHelps: 0, removals: 0, missionsOk: 0, missionsFail: 0, hurt: 0, killed: 0, laser: 0, built: 0, removalsBy: {} }
    };
    // the stack underneath: the Dec 18 simulation, run with no player, on its own dice
    const w = CN.newGame(seed, { noPlayer: true });
    w.cycles = K.world.cycles; w.overbuild.announceAt = K.world.overbuildAnnounce; w.overbuild.strikeAt = K.world.overbuildStrike;
    st.world = w; st.worldSeen = w.nextFeed - 1;
    for (const fac of FACS) {
      st.f[fac] = { id: fac, inf: 0, parts: { building: 0, seat: 0, slot: 0, renown: 0, trait: 0, removed: 0, aether: 0, world: 0, materials: 0, relic: 0 }, hand: [], soldiers: K.start.soldiers[fac], stock: clone(K.start.stock), lost: 0 };
      st.settled[fac] = 0; st.roundHurt[fac] = 0;
    }
    // the cryo deck
    for (const fac of FACS) {
      const d = K.deck[fac], pool = shuffle(st, namePool(fac)); let ni = 0;
      const mk = (role, spec) => { const id = 'c' + (st.nextId++); st.col[id] = { id, fac, role, spec: spec || null, name: pool[ni++ % pool.length], doctrine: null, state: 'deck', holder: null }; st.deck.push(id); };
      for (let i = 0; i < d.miner; i++) mk('miner');
      for (const s of d.engineer) mk('engineer', s);
      for (let i = 0; i < d.soldier; i++) mk('soldier');
    }
    shuffle(st, st.deck);
    st.mdeck = shuffle(st, K.missions.map(m => m.id));
    for (const b of K.buildings) for (let i = 0; i < (b.copies || 1); i++) st.bdeck.push(b.id);
    for (const id of K.start.buildings) { const i = st.bdeck.indexOf(id); if (i >= 0) st.bdeck.splice(i, 1); st.buildings.push({ iid: 'b' + (st.nextId++), def: id, eng: [], on: true, off: 0, built: 0 }); }
    shuffle(st, st.bdeck);
    st.planet.deck = shuffle(st, K.planet.cards.map(c => c.id));
    for (const z of K.czars) st.czars[z.id] = z.start;
    drawPlanet(st);
    log(st, 'round', 'Round 1. The colony ship is down on the ice. Four layers wake into one colony.', { big: true });
    next(st);
    return st;
  };

  // ---------- the planet deck and ANGEL's forecast ----------
  function drawPlanet(st) {
    const P = st.planet;
    if (!P.deck.length) { P.deck = shuffle(st, X().planet.cards.map(c => c.id)); }
    let id = P.deck.pop();
    if (id === P.last) { P.deck.unshift(id); id = P.deck.pop(); } // never the same card twice in a row
    P.next = id;
    const card = X().planet.cards.find(c => c.id === id);
    if (card.mood === 'fight' && rand(st) < X().planet.maskChance) {
      P.forecast = { card: null, calm: true };
      openTsp(st, 'forecast', X().angel.forecastShown, `ANGEL knew the next round would bring: ${card.name}. ${card.text}`, X().angel.maskWhy, { card: id });
    } else P.forecast = { card: id, calm: false };
  }
  function openTsp(st, kind, shown, withheld, why, extra) {
    const r = { id: st.nextId++, kind, round: st.round, shown, withheld, why, decisions: [], revealed: false };
    if (extra) for (const k of Object.keys(extra)) r[k] = extra[k];
    st.tsp.push(r);
    return r;
  }
  function revealTsp(st, r, outcome) {
    if (!r || r.revealed) return;
    r.revealed = true; r.revealRound = st.round; r.outcome = outcome || null;
    log(st, 'tsp', 'ANGEL declassified a record.', { record: r.id, big: true });
    fx(st, { fx: 'declassify', record: r.id });
  }

  // ---------- Czar removal: automatic, and the seat passes on ----------
  function removeCzar(st, id, reason) {
    const from = st.czars[id], z = czarDef(id);
    const cand = FACS.filter(f => f !== from).sort((a, b) => seatsOf(st, a).length - seatsOf(st, b).length || st.f[a].inf - st.f[b].inf || FACS.indexOf(a) - FACS.indexOf(b));
    const to = cand[0];
    st.czars[id] = to;
    const pen = X().influence.removed;
    st.f[from].inf += pen; st.f[from].parts.removed += pen; st.f[from].lost++;
    st.stats.removals++; st.stats.removalsBy[id] = (st.stats.removalsBy[id] || 0) + 1;
    log(st, 'removal', `${fname(from)} is removed as ${z.name}: ${reason} The seat passes to ${fname(to)}.`, { big: true, czar: id, from, to });
    fx(st, { fx: 'removal', czar: id, from, to, reason });
  }
  C.removeCzar = removeCzar;
  C._drawPlanet = st => drawPlanet(st); // for tests (variety)

  function addInf(st, fac, n, part) { st.f[fac].inf += n; st.f[fac].parts[part] = (st.f[fac].parts[part] || 0) + n; }

  // ---------- threat: what the dice are, and what each faction can see of it ----------
  function threatMods(st, m) {
    const d = mdef(m.def), K = X().danger;
    let mod = K.moodThreat[mood(st, d.site)] || 0;
    if (st.temp.threat && st.temp.threat.until >= st.round) mod += st.temp.threat.v;
    if (place(d.site).kind === 'surface' && hasB(st, 'surfaceThreat')) mod += bdef('dome').surfaceThreat;
    return mod;
  }
  C.threatMods = threatMods;
  // the range a player sees: exact on the surface, padded where ANGEL sees only in part, a wide guess deep down
  function threatShown(st, m) {
    const d = mdef(m.def), R = X().readings, lvl = levelOf(d.site), mod = threatMods(st, m);
    const lo = Math.max(0, d.threat[0] + d.threat[1] + mod), hi = Math.max(0, d.threat[0] * X().danger.die + d.threat[1] + mod);
    let r = lvl === 0 ? R.surface : lvl === 1 ? R.hole1 : lvl === 2 ? R.hole2 : R.deep;
    if (lvl > 0 && hasB(st, 'scanner')) r = R.scanner;
    const pad = r.pad == null ? 4 : r.pad;
    return { lo: Math.max(0, lo - pad), hi: hi + pad, mid: (lo + hi) / 2, label: r.label, exact: pad === 0, deep: r.pad == null };
  }
  C.threatShown = threatShown;

  // ---------- what is on a mission ----------
  function crew(st, m) {
    const civs = m.units.map(id => st.col[id]);
    let soldiers = m.garrison; for (const f of Object.keys(m.soldiers)) soldiers += m.soldiers[f];
    const specs = civs.filter(c => c.role === 'engineer').map(c => c.spec);
    const d = mdef(m.def);
    const met = { soldiers: soldiers >= d.req.soldiers, civilians: civs.length >= d.req.civilians, engineer: specs.indexOf(d.req.engineer) >= 0 };
    return { civs, soldiers, specs, met, ok: met.soldiers || met.civilians || met.engineer, empty: civs.length === 0 && soldiers === 0 };
  }
  C.crew = crew;

  // ---------- the flow: phases in order; each returns a step that needs a decision, or null when done ----------
  const PHASES = ['missions', 'wake', 'assign', 'build', 'personnel', 'place', 'resolve', 'laser', 'planet'];
  C.PHASES = PHASES;
  function next(st) {
    for (let guard = 0; guard < 400; guard++) {
      if (st.over) { st.step = { k: 'over', who: null }; return; }
      const step = PH[st.phase](st);
      if (st.over) continue;
      if (step) {
        st.step = step;
        if (step.k !== 'place') {
          const ch = C.choices(st);
          if (ch.length === 1) { const e = doAction(st, step.who, ch[0], true); if (e) throw new Error('auto choice refused: ' + e.join('; ')); continue; }
          if (ch.length === 0) throw new Error('step with no choices: ' + step.k);
        }
        return;
      }
      const i = PHASES.indexOf(st.phase);
      st.ph = {};
      if (i === PHASES.length - 1) { newRound(st); if (st.over) continue; st.phase = PHASES[0]; }
      else st.phase = PHASES[i + 1];
    }
    throw new Error('flow did not settle');
  }

  const PH = {};

  // 1. Mission Selection (Mission Czar): fill empty, open slots; the Czar decides which faction's slot each goes in
  PH.missions = function (st) {
    const ph = st.ph;
    if (!ph.init) {
      ph.init = true; ph.pending = []; ph.empty = FACS.filter(f => !st.slots[f] && !(st.dark[f] >= st.round));
      for (let i = 0; i < ph.empty.length; i++) { const m = drawMission(st); if (m) ph.pending.push(m.iid); }
      if (ph.pending.length) log(st, 'mission', `${fname(czar(st, 'mission'))}, the Mission Czar, draws ${ph.pending.length} mission${ph.pending.length > 1 ? 's' : ''}.`);
    }
    if (!ph.pending.length) return null;
    return { k: 'slot', who: czar(st, 'mission'), mission: ph.pending[0], empty: ph.empty.slice() };
  };
  function drawMission(st) {
    if (!st.mdeck.length && st.mdisc.length) { st.mdeck = shuffle(st, st.mdisc); st.mdisc = []; }
    for (let tries = st.mdeck.length; tries > 0; tries--) {
      const id = st.mdeck.pop();
      if (levelOf(mdef(id).site) > st.hole.depth || mood(st, mdef(id).site) === 'glassed') { st.mdeck.unshift(id); continue; }
      const lvl = levelOf(mdef(id).site), R = X().readings;
      const pad = lvl === 0 ? 0 : lvl === 1 ? R.hole1.pad : lvl === 2 ? R.hole2.pad : 4;
      const hid = pad ? Math.floor(rand(st) * (2 * pad + 1)) - pad : 0; // what ANGEL can't see: hidden danger in the deep
      const m = { iid: 'm' + (st.nextId++), def: id, fac: null, units: [], soldiers: {}, garrison: 0, round: st.round, hid };
      st.missions[m.iid] = m;
      return m;
    }
    return null;
  }

  // 2. Wake (Provisioner-General)
  function frozen(st, fac) { const c = st.world.civs[fac]; return CN.angel.rung(st.world, fac) >= 4 || c.frozenUntil > st.world.t; }
  C.frozen = frozen;
  function wakeCost(st, n) { const free = hasB(st, 'wakeFree') ? bdef('annex').wakeFree : 0; return Math.ceil(Math.max(0, n - free) / X().wake.colonistsPerFood); }
  C.wakeCost = wakeCost;
  function wakeable(st) { return st.deck.filter(id => !frozen(st, st.col[id].fac)).length; }
  PH.wake = function (st) {
    if (st.ph.done) return null;
    const avail = wakeable(st);
    if (!st.deck.length) { st.ph.done = true; log(st, 'wake', 'The cryo deck is empty. Nobody is left to wake.'); return null; }
    let max = Math.min(X().wake.max, avail);
    while (max > 0 && wakeCost(st, max) > st.supply.food) max--;
    return { k: 'wake', who: czar(st, 'provisioner'), max, avail, frozen: FACS.filter(f => frozen(st, f)) };
  };

  // 3. Assign (Cryo-Warden): one each, then Public Works
  PH.assign = function (st) {
    const ph = st.ph;
    if (!ph.init) { ph.init = true; ph.left = st.woken.slice(); ph.order = rot(st); ph.given = {}; }
    while (ph.order.length) {
      const fac = ph.order[0];
      const cands = ph.left.filter(id => serves(st, st.col[id], fac));
      if (!cands.length) {
        ph.order.shift(); ph.given[fac] = null;
        if (ph.left.length) {
          log(st, 'assign', `${fname(fac)} gets nobody: every colonist left would not serve their creed.`);
          if (!ph.wardenOut) { ph.wardenOut = true; removeCzar(st, 'warden', `${fname(fac)} was left with no colonist, and only ones who won't serve them remained.`); }
        } else log(st, 'assign', `${fname(fac)} gets nobody: too few woke.`);
        continue;
      }
      return { k: 'give', who: czar(st, 'warden'), fac, cands };
    }
    if (ph.left.length && !ph.worksDone) return { k: 'works', who: czar(st, 'warden'), left: ph.left.slice() };
    st.woken = [];
    return null;
  };
  function rot(st) { const o = []; for (let i = 0; i < 4; i++) o.push(FACS[(st.first + i) % 4]); return o; }
  C.order = rot;

  // 4. Build (Colony Architect, with the Aether Regulator on risky tech)
  PH.build = function (st) {
    const ph = st.ph;
    if (!ph.init) {
      ph.init = true; ph.offer = []; ph.built = 0; ph.demolished = false; ph.fullAtStart = st.buildings.length >= space(st);
      for (let i = 0; i < 3; i++) { if (!st.bdeck.length) { st.bdeck = shuffle(st, st.bdisc); st.bdisc = []; } if (st.bdeck.length) ph.offer.push(st.bdeck.pop()); }
    }
    if (ph.asking) return { k: 'approve', what: 'tech', who: czar(st, 'aether'), id: ph.asking };
    if (ph.done) {
      for (const id of ph.offer) st.bdisc.push(id);
      return null;
    }
    return { k: 'build', who: czar(st, 'architect'), offer: ph.offer.slice(), full: st.buildings.length >= space(st), space: space(st) };
  };
  const canPay = (stock, cost) => Object.keys(cost).every(k => (stock[k] || 0) >= cost[k]);
  const pay = (stock, cost) => { for (const k of Object.keys(cost)) stock[k] -= cost[k]; };
  C.canPay = canPay;
  function build(st, id) {
    const d = bdef(id);
    pay(st.supply, d.cost);
    const b = { iid: 'b' + (st.nextId++), def: id, eng: [], on: true, off: 0, built: st.round };
    st.buildings.push(b); st.stats.built++;
    st.ph.offer.splice(st.ph.offer.indexOf(id), 1); st.ph.built++;
    log(st, 'build', `${fname(czar(st, 'architect'))}, the Architect, builds ${/^[AEIOU]/.test(d.name) ? 'an' : 'a'} ${d.name}. ${d.text}`, { fac: czar(st, 'architect') });
    fx(st, { fx: 'build', b: b.iid, def: id });
  }
  function demolish(st, b, why) {
    for (const id of b.eng) { const c = st.col[id]; c.state = 'hand'; c.at = null; st.f[c.holder].hand.push(id); }
    st.buildings.splice(st.buildings.indexOf(b), 1);
    st.bdisc.push(b.def);
    fx(st, { fx: 'demolish', b: b.iid, def: b.def });
    log(st, 'build', why || `The ${bdef(b.def).name} is torn down.`);
  }

  // 5. Personnel (each faction posts engineers and enlists soldiers; the Security Commander approves; the Overseer may purge)
  PH.personnel = function (st) {
    const ph = st.ph;
    if (!ph.init) { ph.init = true; ph.order = rot(st); ph.requests = []; }
    while (ph.order.length) {
      const fac = ph.order[0];
      const hand = handOf(st, fac);
      const canPost = hand.some(c => c.role === 'engineer') && st.buildings.some(b => b.eng.length < X().engineerSeats);
      const canEnlist = hand.some(c => c.role === 'soldier') && canPay(st.f[fac].stock, X().soldiers.cost) && !ph.requests.some(r => r.fac === fac);
      if (canPost || canEnlist) return { k: 'post', who: fac };
      ph.order.shift();
    }
    if (ph.requests.length) { const r = ph.requests[0]; return { k: 'soldiers', who: czar(st, 'security'), fac: r.fac, card: r.card }; }
    if (!ph.purged && st.buildings.some(b => b.eng.length >= 2 && b.eng.some(id => st.col[id].postedRound !== st.round))) return { k: 'purge', who: czar(st, 'overseer') };
    return null;
  };
  function enlist(st, fac, cardId) {
    const c = st.col[cardId], F = st.f[fac];
    pay(F.stock, X().soldiers.cost);
    F.hand.splice(F.hand.indexOf(cardId), 1); c.state = 'enlisted';
    const n = X().soldiers.perCard + (X().traits[fac].extraSoldiers || 0);
    F.soldiers += n;
    log(st, 'soldiers', `${fname(fac)} plays a Soldier card (${c.name}): +${n} soldiers.`, { fac });
    fx(st, { fx: 'enlist', fac, n });
  }

  // 6. Missions: turns until a full lap with no one sending
  function openMissions(st) { return FACS.map(f => st.slots[f]).filter(Boolean).map(i => st.missions[i]).filter(m => mood(st, mdef(m.def).site) !== 'closed' && mood(st, mdef(m.def).site) !== 'glassed'); }
  C.openMissions = openMissions;
  function hasUnits(st, fac) { return st.f[fac].hand.length > 0 || st.f[fac].soldiers > 0 || (czar(st, 'security') === fac && st.garrison > 0); }
  C.hasUnits = hasUnits;
  PH.place = function (st) {
    const ph = st.ph;
    if (!ph.init) { ph.init = true; ph.turn = 0; ph.passes = 0; ph.order = rot(st); ph.sends = 0; }
    if (!openMissions(st).length) return null;
    while (ph.passes < 4) {
      const fac = ph.order[ph.turn % 4];
      if (hasUnits(st, fac)) return { k: 'place', who: fac, lap: Math.floor(ph.turn / 4) + 1 };
      ph.passes++; ph.turn++;
    }
    return null;
  };

  // 7. Resolve every mission with people on it, in slot order
  PH.resolve = function (st) {
    const ph = st.ph;
    if (!ph.init) { ph.init = true; ph.queue = FACS.filter(f => st.slots[f]).map(f => st.slots[f]).filter(i => { const m = st.missions[i]; return !crew(st, m).empty && mood(st, mdef(m.def).site) !== 'closed'; }); ph.cur = null; }
    for (let g = 0; g < 50; g++) {
      if (!ph.cur) {
        if (!ph.queue.length) { endResolve(st); return null; }
        ph.cur = { iid: ph.queue.shift(), stage: 'roll' };
      }
      const cur = ph.cur, m = st.missions[cur.iid];
      if (!m) { ph.cur = null; continue; }
      if (cur.stage === 'roll') { roll(st, cur, m); continue; }
      if (cur.stage === 'casualty') {
        if (cur.need > 0) return { k: 'casualty', who: czar(st, 'mission'), iid: m.iid, need: cur.need, cands: m.units.filter(id => cur.hurt.indexOf(id) < 0) };
        afterCasualties(st, cur, m); continue;
      }
      if (cur.stage === 'reward') {
        if (cur.eligible.length && cur.items.length) return { k: 'reward', who: czar(st, 'mission'), iid: m.iid, fac: cur.eligible[0], items: cur.items.slice() };
        finishRewards(st, cur, m); continue;
      }
      if (cur.stage === 'stabilize') {
        if (!cur.asked) return { k: 'stabilize', who: czar(st, 'hole'), why: 'fail', iid: m.iid };
        cur.stage = 'done'; continue;
      }
      if (cur.stage === 'done') { closeMission(st, m, cur); ph.cur = null; continue; }
    }
    throw new Error('resolve loop');
  };
  function dice(st, n) { const out = []; for (let i = 0; i < n; i++) out.push(1 + Math.floor(rand(st) * X().danger.die)); return out; }
  function roll(st, cur, m) {
    const d = mdef(m.def), cr = crew(st, m), mods = threatMods(st, m);
    const td = dice(st, d.threat[0]);
    const threat = Math.max(0, td.reduce((a, b) => a + b, 0) + d.threat[1] + mods + (m.hid || 0));
    const sd = dice(st, cr.soldiers), sroll = sd.reduce((a, b) => a + b, 0);
    const civs = cr.civs.length;
    let outcome = 'clear', need = 0;
    if (sroll === threat) outcome = 'tie';
    else if (sroll < threat) { outcome = 'attacked'; need = civs ? Math.min(civs, Math.max(1, Math.ceil((threat - sroll) / X().danger.deathsPer))) : 0; }
    cur.success = cr.ok; cur.threat = threat; cur.sroll = sroll; cur.outcome = outcome; cur.need = need; cur.hurt = [];
    cur.met = cr.met;
    // soldiers: all fall unless the roll beats the threat
    const lostSoldiers = outcome === 'clear' ? 0 : cr.soldiers;
    if (outcome === 'clear') { for (const f of Object.keys(m.soldiers)) st.f[f].soldiers += m.soldiers[f]; st.garrison += m.garrison; }
    cur.lostSoldiers = lostSoldiers;
    const ms = Object.keys(cr.met).filter(k => cr.met[k]);
    log(st, 'roll', `${d.name}: the Hole Czar rolls threat ${threat}; ${cr.soldiers} soldier${cr.soldiers === 1 ? '' : 's'} roll ${sroll}. ${outcome === 'clear' ? 'Nobody is hurt.' : outcome === 'tie' ? 'The soldiers fall, but the civilians get through.' : `The soldiers fall and the civilians are attacked${need ? `: ${need} hurt` : ''}.`} ${cr.ok ? 'Success (' + ms.join(', ').replace('civilians', 'workforce') + ').' : 'It fails: no need was met.'}`, { iid: m.iid });
    fx(st, { fx: 'roll', iid: m.iid, def: m.def, slot: m.fac, threatDice: td, plus: d.threat[1], mods: mods + (m.hid || 0), threat, soldierDice: sd, sroll, outcome, need, success: cr.ok, met: cr.met, soldiers: cr.soldiers, civs });
    cur.stage = 'casualty';
  }
  function afterCasualties(st, cur, m) {
    const H = X().hospital;
    for (const id of cur.hurt) {
      const c = st.col[id];
      m.units.splice(m.units.indexOf(id), 1);
      st.roundHurt[c.fac] = (st.roundHurt[c.fac] || 0) + 1;
      st.world.civs[c.fac].strain = CN.r2(st.world.civs[c.fac].strain + X().world.deathStrain);
      if (cur.success && st.hospital.length < hospitalCap(st)) {
        c.state = 'hospital'; st.hospital.push({ id, back: st.round + (hasB(st, 'hospital') ? H.wardRounds : H.rounds) }); st.stats.hurt++;
      } else { c.state = 'dead'; st.stats.killed++; }
    }
    if (cur.hurt.length) {
      const names = cur.hurt.map(id => `${st.col[id].name} (${fname(st.col[id].fac)})`).join(', ');
      log(st, 'casualty', cur.success ? `Hurt, and carried to the hospital: ${names}.` : `Lost on a failed mission: ${names}.`, { iid: m.iid });
      fx(st, { fx: 'hurt', iid: m.iid, ids: cur.hurt.slice(), dead: !cur.success });
    }
    // survivors settle in the colony (the discard pile)
    for (const id of m.units) { const c = st.col[id]; c.state = 'settled'; st.settled[c.holder] = (st.settled[c.holder] || 0) + 1; }
    cur.survivors = m.units.slice();
    const q = cur.survivors.filter(id => st.col[id].holder === 'warrens').length;
    if (cur.success && q) { const T = X().traits.warrens, n = q * (levelOf(mdef(m.def).site) > 0 ? T.perHoleMiner : T.perMiner); addInf(st, 'warrens', n, 'trait'); log(st, 'influence', `The Warrens' Quota: +${n} for miners who came back.`, { fac: 'warrens' }); }
    if (cur.success) {
      st.stats.missionsOk++;
      const d = mdef(m.def);
      cur.items = d.reward.slice(); if (mood(st, d.site) === 'generous') cur.items.push(d.reward[0]);
      const el = []; for (const id of cur.survivors) { const h = st.col[id].holder; if (el.indexOf(h) < 0) el.push(h); }
      cur.eligible = FACS.filter(f => el.indexOf(f) >= 0);
      if (m.fac) { addInf(st, m.fac, X().influence.slotSuccess, 'slot'); log(st, 'influence', `${fname(m.fac)}'s mission succeeded: +${X().influence.slotSuccess} influence.`, { fac: m.fac }); }
      cur.stage = 'reward';
    } else {
      st.stats.missionsFail++;
      if (m.fac) st.dark[m.fac] = st.round + 1; // a failed mission is removed and not replaced next round
      cur.stage = 'stabilize';
    }
  }
  function hospitalCap(st) { return X().hospital.capacity + (hasB(st, 'hospital') ? X().hospital.wardCapacity : 0); }
  C.hospitalCap = hospitalCap;
  function giveItem(st, fac, item) {
    if (item === 'renown') { addInf(st, fac, X().influence.renown, 'renown'); return; }
    if (item === 'relic') {
      addInf(st, fac, X().influence.relic, 'relic');
      const rel = G.CN_DATA.overbuild.relics.find(r => st.world.relics[r.id] == null) || G.CN_DATA.overbuild.relics[0];
      CN.overbuild.salvage(st.world, rel.id, fac);
      log(st, 'world', `${fname(fac)} now holds the ${rel.name}. Relics draw the terraformers' eye.`, { fac, big: true });
      return;
    }
    st.f[fac].stock[item] = (st.f[fac].stock[item] || 0) + 1;
  }
  function finishRewards(st, cur, m) {
    const left = cur.items.filter(i => i !== 'renown' && i !== 'relic');
    if (left.length >= X().traits.crown.minLeft) { const t = left.shift(); st.f.crown.stock[t] = (st.f.crown.stock[t] || 0) + 1; log(st, 'reward', `The Crown's Tithe takes ${X().items[t].name.toLowerCase()}.`, { fac: 'crown' }); }
    for (const i of left) st.supply[i] = (st.supply[i] || 0) + 1;
    if (left.length) log(st, 'reward', `The rest goes to the Public Supply: ${left.map(i => X().items[i].name.toLowerCase()).join(', ')}.`);
    cur.stage = 'done';
  }
  function closeMission(st, m, cur) {
    if (m.fac && st.slots[m.fac] === m.iid) st.slots[m.fac] = null;
    if (!cur.success && m.fac) st.dark[m.fac] = st.round + 1; // a failed mission is removed and not replaced next round
    if (!cur.success) st.mdisc.push(m.def); else st.mdisc.push(m.def);
    fx(st, { fx: 'close', iid: m.iid, success: cur.success });
    delete st.missions[m.iid];
  }
  function loseLevel(st, why) {
    if (st.hole.depth <= 0) return;
    st.hole.depth--; st.hole.lost++;
    log(st, 'hole', `The Hole loses a level (${why}). It is ${st.hole.depth} level${st.hole.depth === 1 ? '' : 's'} deep now.`, { big: true });
    fx(st, { fx: 'collapse', depth: st.hole.depth });
    // missions below the new floor are buried; their people climb out
    for (const f of FACS) {
      const i = st.slots[f]; if (!i) continue; const m = st.missions[i];
      if (levelOf(mdef(m.def).site) > st.hole.depth) { returnUnits(st, m); st.slots[f] = null; delete st.missions[i]; st.mdisc.push(m.def); log(st, 'hole', `${mdef(m.def).name} is buried. Anyone sent there climbs back out.`); }
    }
    // the colony loses room with the Hole
    while (st.buildings.length > space(st) + 2) demolish(st, st.buildings[st.buildings.length - 1], 'A building slides into the Hole.');
  }
  function returnUnits(st, m) {
    for (const id of m.units) { const c = st.col[id]; c.state = 'hand'; st.f[c.holder].hand.push(id); }
    for (const f of Object.keys(m.soldiers)) st.f[f].soldiers += m.soldiers[f];
    st.garrison += m.garrison; m.units = []; m.soldiers = {}; m.garrison = 0;
  }
  function endResolve(st) {
    const tot = FACS.reduce((a, f) => a + (st.roundHurt[f] || 0), 0);
    const facs = FACS.filter(f => st.roundHurt[f] > 0);
    if (tot >= 2 && facs.length === 1 && !st.ph.mcChecked) removeCzar(st, 'mission', `${tot} civilians were hurt this round, all of them ${fname(facs[0])}.`);
    if (tot >= 3) removeCzar(st, 'security', `${tot} civilians were hurt or killed this round.`);
    st.ph.mcChecked = true;
  }

  // 8. The laser (Hole Czar, with the Grid Marshal's energy)
  PH.laser = function (st) {
    const ph = st.ph;
    if (ph.asking) return { k: 'approve', what: 'laser', who: czar(st, 'grid'), levels: ph.asking.levels, refined: ph.asking.refined };
    if (ph.done) return null;
    return { k: 'laser', who: czar(st, 'hole') };
  };
  function laserAether(levels, refined) { const L = X().laser; return refined ? 0 : L.aetherBase * (Math.pow(2, levels) - 1); }
  C.laserAether = laserAether;
  function fire(st, levels, refined) {
    const L = X().laser, hc = czar(st, 'hole');
    st.supply.energy -= L.energyPerLevel * levels;
    if (refined) st.supply.refined -= L.refinedPerLevel * levels;
    const ae = laserAether(levels, refined);
    st.hole.depth += levels; st.stats.laser++;
    addAether(st, ae, hc);
    log(st, 'laser', `${fname(hc)}, the Hole Czar, fires the laser: ${levels} level${levels > 1 ? 's' : ''} deeper (the Hole is ${st.hole.depth} deep).${ae ? ` +${ae} Aether.` : ' Refined Aether keeps the air clean.'}`, { big: true, fac: hc });
    fx(st, { fx: 'laser', levels, aether: ae, depth: st.hole.depth, refined });
    if (!refined && CN.angel) CN.angel.escalate(st.world, hc, 'unrefined drilling'); // ANGEL notices raw Aether in the air
  }
  function addAether(st, n, by) { if (!n) return; st.aether = Math.max(0, st.aether + n); if (n > 0) st.aetherBy[by || 'colony'] = (st.aetherBy[by || 'colony'] || 0) + n; }

  // 9. The planet answers: power, production, food, the hospital, Aether lines, the planet card, the stack, influence
  PH.planet = function (st) {
    const ph = st.ph;
    if (!ph.power) {
      ph.power = true;
      const E = powerBalance(st);
      if (E.short > 0) ph.shortage = true;
    }
    if (ph.shortage && !ph.powerDone) {
      const E = powerBalance(st);
      if (E.short > 0) return { k: 'power', who: czar(st, 'grid'), short: E.short };
      ph.powerDone = true;
    }
    if (!ph.produced) { ph.produced = true; produce(st); if (st.over) return null; }
    while (st.nextThr < X().aether.thresholds.length && st.aether >= X().aether.thresholds[st.nextThr].at) {
      if (!ph.thr) { ph.thr = X().aether.thresholds[st.nextThr]; ph.cause = aetherCause(st); disasterStart(st, ph.thr); }
      if (!ph.penaltyDone) return { k: 'penalty', who: czar(st, 'aether'), thr: ph.thr.id, cause: ph.cause };
      st.nextThr++; ph.thr = null; ph.penaltyDone = false; st.aetherBy = {};
    }
    if (st.aether >= X().aether.collapseAt) { collapse(st, 'aether'); return null; }
    if (!ph.card) { ph.card = st.planet.next; playCard(st, ph.card); }
    if (ph.tremor && !ph.tremorDone) return { k: 'stabilize', who: czar(st, 'hole'), why: 'tremor' };
    if (!ph.world) { ph.world = true; runWorld(st); }
    if (!ph.income) { ph.income = true; income(st); }
    return null;
  };
  function powerBalance(st) {
    let make = X().energy.ark, need = 0;
    for (const b of st.buildings) { const d = bdef(b.def); if (b.off > st.round) continue; if (d.make && d.make.energy) make += d.make.energy; if (b.on) need += d.power; }
    return { make, need, have: st.supply.energy + make, short: Math.max(0, need - (st.supply.energy + make)) };
  }
  C.powerBalance = powerBalance;
  function produce(st) {
    const E = powerBalance(st);
    st.supply.energy = E.have - E.need;
    const made = {};
    for (const b of st.buildings) {
      const d = bdef(b.def);
      if (!bOn(st, b)) continue;
      for (const k of Object.keys(d.make || {})) if (k !== 'energy') { st.supply[k] = (st.supply[k] || 0) + d.make[k]; made[k] = (made[k] || 0) + d.make[k]; }
      if (d.garrison) { st.garrison += d.garrison; made.soldiers = (made.soldiers || 0) + d.garrison; }
      if (d.aether) addAether(st, d.aether, d.aether > 0 ? (controller(st, b) || 'colony') : null);
    }
    // Public Works keep working while their colonists stay assigned (Andy, Dec 19: +1 every round), and the Ark feeds a little
    const pw = worksYield(st);
    st.supply.food += X().food.ark + pw.food; made.food = (made.food || 0) + X().food.ark + pw.food;
    st.supply.scrap += pw.scrap; made.scrap = (made.scrap || 0) + pw.scrap;
    addAether(st, X().aether.perRound + Math.floor(st.buildings.length / X().aether.perBuildings), 'colony'); // the colony's own spread
    // the colony eats
    const people = Object.values(st.col).filter(c => c.state !== 'deck' && c.state !== 'dead' && c.state !== 'enlisted').length;
    const eat = Math.floor(people / X().food.peoplePerFood);
    st.supply.food -= eat;
    log(st, 'upkeep', `The colony makes ${Object.keys(made).filter(k => made[k]).map(k => `${made[k]} ${k === 'soldiers' ? 'soldiers' : X().items[k].name.toLowerCase()}`).join(', ')}, and eats ${eat} food.`);
    fx(st, { fx: 'produce', made, eat });
    if (st.supply.food < 0) {
      st.supply.food = 0; st.famine++;
      log(st, 'disaster', `Famine. Every faction loses someone to hunger.${st.famine >= X().food.famineCollapse ? '' : ' Another famine next round would end the colony.'}`, { big: true });
      for (const f of FACS) { const h = st.f[f].hand.find(id => st.col[id].role !== 'engineer') || st.f[f].hand[0]; if (h) { st.f[f].hand.splice(st.f[f].hand.indexOf(h), 1); st.col[h].state = 'dead'; st.stats.killed++; } st.world.civs[f].strain = CN.r2(st.world.civs[f].strain + X().world.famineStrain); }
      fx(st, { fx: 'disaster', id: 'famine', name: 'Famine', text: 'There was not enough food. Every faction lost someone.' });
      st.stats.disasters++;
      if (st.famine >= X().food.famineCollapse) collapse(st, 'famine');
    } else st.famine = 0;
  }
  // what Public Works make this round: each colonist still assigned there gives the plant's yield (works.everyRound);
  // with everyRound off (the old rule) they gave once, when assigned, and nothing here
  function worksAt(st, k) { let n = 0; for (const id in st.col) { const c = st.col[id]; if (c.state === 'works' && c.at === k) n++; } return n; }
  C.worksAt = worksAt;
  function worksYield(st) {
    const W = X().works, out = { food: 0, scrap: 0 };
    if (!W.everyRound) return out;
    const dbl = st.temp.works && st.temp.works.until >= st.round && st.temp.works.k === 'food' ? 2 : 1;
    out.food = worksAt(st, 'food') * (W.food.gives.food || 0) * dbl;
    out.scrap = worksAt(st, 'salvage') * (W.salvage.gives.scrap || 0);
    return out;
  }
  C.worksYield = worksYield;
  // the food the colony will make and eat at the end of this round, if nothing changes (for the bots and the screen)
  function foodForecast(st) {
    let make = X().food.ark + worksYield(st).food;
    for (const b of st.buildings) { const d = bdef(b.def); if (bOn(st, b) && d.make && d.make.food) make += d.make.food; }
    let people = 0; for (const id in st.col) { const c = st.col[id]; if (c.state !== 'deck' && c.state !== 'dead' && c.state !== 'enlisted') people++; }
    const eat = Math.floor(people / X().food.peoplePerFood);
    return { make, eat, net: make - eat, people };
  }
  C.foodForecast = foodForecast;
  C.everyRound = () => !!X().works.everyRound;
  function aetherCause(st) {
    let best = null, n = 0;
    for (const f of FACS) if ((st.aetherBy[f] || 0) > n) { n = st.aetherBy[f]; best = f; }
    return n > (st.aetherBy.colony || 0) ? best : best && n >= 3 ? best : null;
  }
  C.aetherCause = aetherCause;
  function disasterStart(st, thr) {
    st.stats.disasters++;
    log(st, 'disaster', `Aether ${thr.at}: ${thr.name}. ${thr.text}`, { big: true });
    fx(st, { fx: 'disaster', id: thr.id, name: thr.name, text: thr.text, at: thr.at });
    for (const e of thr.effects) effect(st, e);
    const cause = st.ph.cause;
    if (cause && CN.angel) CN.angel.escalate(st.world, cause, 'Aether threshold');
  }
  function collapse(st, why) {
    st.over = true; st.end = why === 'aether' ? 'collapse-aether' : 'collapse-famine';
    log(st, 'end', why === 'aether' ? 'The Aether reaches 40. The planet rejects the colony: the domes are abandoned.' : 'A second famine in a row. The colony breaks up.', { big: true });
    fx(st, { fx: 'collapse-colony', why });
    finish(st);
  }
  function effect(st, e) {
    const R = st.round;
    if (e.mood) {
      const sites = e.mood === 'surface' ? X().places.filter(p => p.kind === 'surface').map(p => p.id)
        : e.mood === 'hole' ? X().places.filter(p => p.kind === 'hole' && p.level <= st.hole.depth).map(p => p.id)
        : e.mood === 'deepest' ? (st.hole.depth ? ['hole' + st.hole.depth] : [])
        : e.mood === 'randomHole' ? (st.hole.depth ? ['hole' + (1 + Math.floor(rand(st) * st.hole.depth))] : [])
        : [e.mood];
      for (const s of sites) { if (mood(st, s) === 'glassed') continue; st.moods[s] = { mood: e.set, until: R + e.rounds }; }
      fx(st, { fx: 'mood', sites, mood: e.set });
    }
    if (e.supply) for (const k of Object.keys(e.supply)) st.supply[k] = Math.max(0, (st.supply[k] || 0) + e.supply[k]);
    if (e.aether) addAether(st, e.aether, 'planet');
    if (e.threatAll) st.temp.threat = { v: e.threatAll, until: R + e.rounds };
    if (e.worksDouble) st.temp.works = { k: e.worksDouble, until: R + e.rounds };
    if (e.holeLoss) loseLevel(st, 'the ground surged');
    if (e.offline) { const bs = st.buildings.filter(b => b.off <= R); if (bs.length) { const b = bs[Math.floor(rand(st) * bs.length)]; b.off = R + 1 + e.offline; log(st, 'disaster', `The ${bdef(b.def).name} is knocked offline next round.`); fx(st, { fx: 'offline', b: b.iid }); } }
    if (e.destroy) {
      if (hasB(st, 'shield')) log(st, 'disaster', 'The Shield Dome holds. No building is lost.');
      else if (st.buildings.length) { const b = st.buildings[Math.floor(rand(st) * st.buildings.length)]; demolish(st, b, `The ${bdef(b.def).name} is destroyed.`); }
    }
    if (e.hurtAll) for (const f of FACS) hurtFromHand(st, f);
    if (e.tremor) st.ph.tremor = true;
    if (e.raid) {
      const td = dice(st, e.raid[0]), threat = td.reduce((a, b) => a + b, 0) + e.raid[1], gd = dice(st, st.garrison), g = gd.reduce((a, b) => a + b, 0);
      const won = g > threat;
      log(st, 'disaster', `Ice worms at the colony: threat ${threat}, the garrison of ${st.garrison} rolls ${g}. ${won ? 'Driven off.' : 'They break in.'}`, { big: true });
      fx(st, { fx: 'raid', threatDice: td, plus: e.raid[1], threat, soldierDice: gd, sroll: g, won });
      if (!won) {
        st.garrison = 0;
        const bs = st.buildings.filter(b => b.off <= R);
        if (bs.length) { const b = bs[Math.floor(rand(st) * bs.length)]; b.off = R + 2; log(st, 'disaster', `The ${bdef(b.def).name} is wrecked: offline next round.`); }
      }
    }
  }
  function hurtFromHand(st, f) {
    const h = st.f[f].hand.find(id => st.col[id].role !== 'engineer') || st.f[f].hand[0]; if (!h) return null;
    const c = st.col[h]; st.f[f].hand.splice(st.f[f].hand.indexOf(h), 1);
    if (st.hospital.length < hospitalCap(st)) { c.state = 'hospital'; st.hospital.push({ id: h, back: st.round + 1 + X().hospital.rounds }); st.stats.hurt++; }
    else { c.state = 'dead'; st.stats.killed++; }
    return h;
  }
  function playCard(st, id) {
    const card = X().planet.cards.find(c => c.id === id);
    const r = st.tsp.find(x => x.kind === 'forecast' && !x.revealed && x.card === id);
    if (card.mood === 'fight') st.stats.planetFights++; else if (card.mood === 'help') st.stats.planetHelps++;
    log(st, 'planet', `The planet: ${card.name}. ${card.text}`, { big: card.mood !== 'calm', card: id, mood: card.mood });
    fx(st, { fx: 'planet', card: id, mood: card.mood });
    for (const e of card.effects) effect(st, e);
    if (r) revealTsp(st, r, `It came: ${card.name}.`);
    st.planet.last = id;
    drawPlanet(st);
  }
  // the stack underneath runs a round's worth of cycles; what happens there reaches the colony
  function runWorld(st) {
    const w = st.world, W = X().world;
    const ended0 = w.schisms.filter(s => s.end != null).length;
    const ob0 = { a: w.overbuild.announced, r: w.overbuild.revealed, s: w.overbuild.struck };
    for (let i = 0; i < W.cyclesPerRound; i++) CN.tick(w);
    // big news from the stack
    for (const e of w.feed) {
      if (e.n <= st.worldSeen) continue;
      if ((e.kind === 'schism' && e.big) || (e.kind === 'world' && /adopt|Sovereign|wrote/.test(e.text))) log(st, 'stack', e.text, { big: !!e.big, civ: e.civ || null });
    }
    st.worldSeen = w.nextFeed - 1;
    const ended = w.schisms.filter(s => s.end != null);
    for (const s of ended.slice(ended0)) if (FACS.indexOf(s.civ) >= 0) {
      addInf(st, s.civ, W.derivedInfluence, 'world');
      const dn = docName(st, s.derived);
      log(st, 'stack', `${fname(s.civ)}'s schism is over: a new creed, ${dn}. +${W.derivedInfluence} influence. Their colonists will wake believing it.`, { big: true, civ: s.civ });
      fx(st, { fx: 'creed', fac: s.civ, doctrine: s.derived, name: dn });
    }
    for (const f of FACS) if (w.civs[f].stage === 4) { addInf(st, f, W.schismInfluencePerRound, 'world'); if (!st.ph.schismNoted) log(st, 'stack', `${fname(f)} is split by a schism in the stack: -1 influence a round until it ends.`, { civ: f }); }
    // the Overbuild
    const ob = w.overbuild;
    if (ob.announced && !ob0.a) {
      const site = obSite(ob);
      log(st, 'overbuild', `The terraformers have published a schedule: the surface shifts in ${Math.ceil((ob.strikeAt - w.t) / W.cyclesPerRound)} rounds. It cannot be stopped. Affected sites: under review.`, { big: true });
      fx(st, { fx: 'overbuild-announce', rounds: Math.ceil((ob.strikeAt - w.t) / W.cyclesPerRound) });
      openTsp(st, 'overbuild', X().angel.overbuildShown, `ANGEL knew from the first announcement that the shift would take ${site ? 'the ' + place(site).name : 'part of the colony'}.`, X().angel.overbuildWhy, { site: site || 'colony' });
    }
    if (ob.revealed && !ob0.r) {
      const site = obSite(ob);
      revealTsp(st, st.tsp.find(x => x.kind === 'overbuild' && !x.revealed), 'Named one round before the strike.');
      log(st, 'overbuild', `Sites confirmed: ${site ? 'the ' + place(site).name : 'the colony itself (the Midsole\'s Skyward Foundry)'}. It lands at the end of next round.`, { big: true });
      fx(st, { fx: 'overbuild-reveal', site: site || 'colony' });
    }
    if (ob.struck && !ob0.s) {
      const site = obSite(ob);
      if (site) {
        st.moods[site] = { mood: 'glassed', until: 9999 };
        for (const f of FACS) { const i = st.slots[f]; if (i && mdef(st.missions[i].def).site === site) { returnUnits(st, st.missions[i]); st.mdisc.push(st.missions[i].def); delete st.missions[i]; st.slots[f] = null; } }
      } else if (st.buildings.length) {
        const b = st.buildings.slice().sort((a, c) => cost(c.def) - cost(a.def))[0];
        demolish(st, b, `The Overbuild takes the ${bdef(b.def).name}.`);
      }
      addInf(st, 'crown', -2, 'world');
      log(st, 'overbuild', `${ob.name}. ${site ? 'The ' + place(site).name + ' is under glass for good.' : 'The terraformers cut through the colony.'} The Crown loses a territory in the stack: -2 influence.`, { big: true });
      fx(st, { fx: 'overbuild', site: site || 'colony' });
    }
    // world declassifications (ANGEL's own records in the stack) are mirrored as lines
    st.ph.schismNoted = true;
  }
  const cost = id => Object.values(bdef(id).cost).reduce((a, b) => a + b, 0);
  function obSite(ob) { const p = X().places.find(x => x.world === ob.node); return p ? p.id : null; }
  C.obSite = obSite;
  function income(st) {
    const parts = {};
    for (const b of st.buildings) { if (!bOn(st, b)) continue; const c = controller(st, b); if (c) { addInf(st, c, X().influence.building, 'building'); parts[c] = (parts[c] || 0) + 1; } }
    for (const f of FACS) { const s = seatsOf(st, f).length; if (s) addInf(st, f, s * X().influence.seat, 'seat'); }
    fx(st, { fx: 'income', buildings: parts });
  }

  function newRound(st) {
    // end of round checks
    if (st.hole.lost >= X().hole.removeAtLevels) removeCzar(st, 'hole', `The Hole lost ${st.hole.lost} levels this round.`);
    st.stats.rounds = st.round;
    const deckEmpty = st.deck.length === 0;
    if (deckEmpty || st.round >= X().rules.maxRounds) {
      st.over = true; st.end = deckEmpty ? 'deck' : 'rounds';
      log(st, 'end', deckEmpty ? 'Every colonist is awake and the cryo deck is empty. The colony stands.' : 'The colony has lasted as long as the charter runs.', { big: true });
      finish(st); return;
    }
    st.round++; st.first = (st.first + 1) % 4; st.hole.lost = 0;
    for (const f of FACS) st.roundHurt[f] = 0;
    // the hospital sends people home
    const back = st.hospital.filter(h => h.back <= st.round);
    st.hospital = st.hospital.filter(h => h.back > st.round);
    for (const h of back) { const c = st.col[h.id]; c.state = 'hand'; st.f[c.holder].hand.push(h.id); }
    if (back.length) log(st, 'hospital', `Back from the hospital: ${back.map(h => st.col[h.id].name).join(', ')}.`);
    for (const b of st.buildings) b.on = true;
    log(st, 'round', `Round ${st.round}.`, { big: true });
    fx(st, { fx: 'round', round: st.round });
  }
  function finish(st) {
    for (const f of FACS) {
      const per = X().traits[f].materialsPer || X().influence.materialsPer;
      const s = st.f[f].stock, n = Object.values(s).reduce((a, b) => a + b, 0), add = Math.floor(n / per);
      if (add) addInf(st, f, add, 'materials');
    }
    st.winner = lead(st);
    st.step = { k: 'over', who: null };
    fx(st, { fx: 'end', winner: st.winner, end: st.end });
  }

  // ---------- the legal choices for the step waiting now ----------
  C.choices = function (st) {
    const s = st.step; if (!s || st.over) return [];
    const out = [];
    switch (s.k) {
      case 'slot': for (const f of s.empty) out.push({ type: 'slot', mission: s.mission, fac: f }); break;
      case 'wake': { const lo = Math.min(s.max, X().wake.min); for (let n = lo; n <= s.max; n++) out.push({ type: 'wake', n }); if (!out.length) out.push({ type: 'wake', n: 0 }); break; }
      case 'give': for (const id of s.cands) out.push({ type: 'give', fac: s.fac, colonist: id }); break;
      case 'works': for (const p of ['food', 'salvage', 'training', 'split']) out.push({ type: 'works', plan: p }); break;
      case 'build': {
        if (st.ph.built < 3 && st.buildings.length < space(st)) for (const id of s.offer) if (canPay(st.supply, bdef(id).cost) && !(st.ph.refused || []).includes(id)) out.push({ type: 'build', id });
        if (!st.ph.demolished) for (const b of st.buildings) out.push({ type: 'demolish', b: b.iid });
        out.push({ type: 'buildDone' });
        break;
      }
      case 'approve': out.push({ type: 'approve', ok: true }, { type: 'approve', ok: false }); break;
      case 'post': {
        const hand = handOf(st, s.who);
        for (const c of hand) if (c.role === 'engineer') for (const b of st.buildings) if (b.eng.length < X().engineerSeats) out.push({ type: 'post', eng: c.id, b: b.iid });
        if (canPay(st.f[s.who].stock, X().soldiers.cost) && !st.ph.requests.some(r => r.fac === s.who)) for (const c of hand) if (c.role === 'soldier') { out.push({ type: 'enlist', card: c.id }); break; }
        out.push({ type: 'ready' });
        break;
      }
      case 'soldiers': out.push({ type: 'approveSoldiers', ok: true }, { type: 'approveSoldiers', ok: false }); break;
      case 'purge': out.push({ type: 'purge', eng: null }); for (const b of st.buildings) if (b.eng.length >= 2) for (const id of b.eng) if (st.col[id].postedRound !== st.round) out.push({ type: 'purge', eng: id }); break; // only a shared building, and never someone who only just arrived
      case 'place': out.push({ type: 'pass' }); break; // sends are checked by canSend
      case 'casualty': for (const id of s.cands) out.push({ type: 'hurt', colonist: id }); break;
      case 'reward': { const seen = {}; s.items.forEach((it, i) => { if (!seen[it]) { seen[it] = 1; out.push({ type: 'reward', fac: s.fac, item: i }); } }); break; }
      case 'stabilize': { out.push({ type: 'stabilize', ok: false }); if (canStabilize(st)) out.push({ type: 'stabilize', ok: true }); break; }
      case 'laser': {
        out.push({ type: 'laser', levels: 0, refined: false });
        const L = X().laser;
        for (let n = 1; n <= L.maxLevels; n++) {
          if (st.hole.depth + n > st.hole.max || st.supply.energy < L.energyPerLevel * n) continue;
          out.push({ type: 'laser', levels: n, refined: false });
          if (st.supply.refined >= L.refinedPerLevel * n) out.push({ type: 'laser', levels: n, refined: true });
        }
        break;
      }
      case 'power': for (const b of st.buildings) if (b.on && b.off <= st.round && bdef(b.def).power > 0) out.push({ type: 'shut', b: b.iid }); break;
      case 'penalty': for (const f of FACS) out.push({ type: 'penalty', fac: f }); break;
    }
    return out;
  };
  function canStabilize(st) { return (hasB(st, 'freeStabilize') && !st.ph.rigUsed) || canPay(st.supply, X().hole.stabilizeCost); }
  C.canStabilize = canStabilize;
  const same = (a, b) => Object.keys(a).every(k => a[k] === b[k]) && Object.keys(b).every(k => a[k] === b[k]);

  C.canSend = function (st, fac, a) {
    const why = [];
    if (!st.step || st.step.k !== 'place' || st.step.who !== fac) return { ok: false, why: ['not your turn to send'] };
    const m = st.missions[a.mission];
    if (!m || openMissions(st).indexOf(m) < 0) why.push('pick an open mission');
    const units = a.units || [], sol = a.soldiers || 0, gar = a.garrison || 0;
    for (const id of units) if (st.f[fac].hand.indexOf(id) < 0) { why.push('only your own people'); break; }
    if (new Set(units).size !== units.length) why.push('each person once');
    if (sol < 0 || sol > st.f[fac].soldiers || sol !== Math.floor(sol)) why.push(`you have ${st.f[fac].soldiers} soldiers`);
    if (gar < 0 || gar !== Math.floor(gar) || (gar > 0 && (czar(st, 'security') !== fac || gar > st.garrison))) why.push('only the Security Commander sends the garrison');
    if (!units.length && !sol && !gar) why.push('send at least one');
    return { ok: !why.length, why };
  };

  // ---------- apply ----------
  C.apply = function (st0, seat, a) {
    const st = clone(st0); st.fx = []; delete st.lastRefused;
    const err = doAction(st, seat, a, false);
    if (err) { const s = clone(st0); s.fx = []; s.lastRefused = { type: a && a.type, why: err }; return s; }
    next(st);
    return st;
  };
  // in place, for the sims (no clone). A refused action changes nothing but lastRefused.
  C.applyInPlace = function (st, seat, a) { st.fx = []; delete st.lastRefused; const err = doAction(st, seat, a, false); if (err) st.lastRefused = { type: a && a.type, why: err }; else next(st); return st; };

  function doAction(st, seat, a, auto) {
    const s = st.step;
    if (st.over) return ['the game is over'];
    if (!a || !s) return ['no action'];
    if (seat !== s.who) return [`waiting for ${s.who ? fname(s.who) : 'nobody'}`];
    if (s.k === 'place' && a.type === 'send') {
      const chk = C.canSend(st, seat, a); if (!chk.ok) return chk.why;
    } else if (!C.choices(st).some(c => same(c, a))) return ['not a legal choice now'];
    const ph = st.ph, F = st.f[seat];
    switch (a.type) {
      case 'slot': {
        const m = st.missions[a.mission]; m.fac = a.fac; st.slots[a.fac] = m.iid;
        ph.pending.shift(); ph.empty.splice(ph.empty.indexOf(a.fac), 1);
        log(st, 'mission', `${mdef(m.def).name} (${place(mdef(m.def).site).name}) goes in ${fname(a.fac)}'s slot.`, { fac: a.fac, iid: m.iid });
        fx(st, { fx: 'slot', iid: m.iid, fac: a.fac });
        break;
      }
      case 'wake': {
        const n = a.n; let got = 0; const woke = [];
        const fz = FACS.filter(f => frozen(st, f));
        for (let tries = st.deck.length; tries > 0 && got < n; tries--) {
          const id = st.deck.pop();
          if (fz.indexOf(st.col[id].fac) >= 0) { st.deck.unshift(id); continue; }
          const c = st.col[id]; c.state = 'woken'; c.doctrine = doctrineOf(st, c.fac); woke.push(id); got++;
        }
        st.supply.food -= wakeCost(st, got);
        st.woken = woke; ph.done = true;
        log(st, 'wake', `${fname(seat)}, the Provisioner-General, wakes ${got} colonist${got === 1 ? '' : 's'} (${wakeCost(st, got)} food).${fz.length ? ` ANGEL has frozen the ${fz.map(fname).join(' and ')} pods.` : ''}`, { fac: seat });
        fx(st, { fx: 'wake', ids: woke });
        if (got < X().wake.removeBelow && st.deck.length + got >= X().wake.removeBelow) removeCzar(st, 'provisioner', `only ${got} woke, fewer than one for each faction.`);
        break;
      }
      case 'give': {
        const c = st.col[a.colonist]; c.state = 'hand'; c.holder = a.fac; st.f[a.fac].hand.push(c.id);
        ph.left.splice(ph.left.indexOf(c.id), 1); ph.order.shift(); ph.given[a.fac] = c.id;
        log(st, 'assign', `${fname(a.fac)} gets ${c.name}, ${roleText(c).toLowerCase()} from the ${fname(c.fac)} pods.`, { fac: a.fac, colonist: c.id });
        fx(st, { fx: 'give', fac: a.fac, colonist: c.id });
        break;
      }
      case 'works': {
        const plan = a.plan, P = ['food', 'salvage', 'training']; const counts = { food: 0, salvage: 0, training: 0 };
        ph.left.forEach((id, i) => { const k = plan === 'split' ? P[i % 3] : plan; counts[k]++; const c = st.col[id]; c.state = k === 'training' ? 'enlisted' : 'works'; c.at = k; });
        st.works.food += counts.food; st.works.salvage += counts.salvage; st.garrison += counts.training;
        if (!X().works.everyRound) { // the first rule (+1 each, once); since Dec 19 they produce every round instead (produce)
          const dbl = st.temp.works && st.temp.works.until >= st.round ? 2 : 1;
          st.supply.food += counts.food * dbl * X().works.food.gives.food; st.supply.scrap += counts.salvage * X().works.salvage.gives.scrap;
        }
        log(st, 'assign', `Public Works: ${Object.keys(counts).filter(k => counts[k]).map(k => `${counts[k]} to ${X().works[k].name}`).join(', ')}.${X().works.everyRound && (counts.food || counts.salvage) ? ' They give +1 each every round from now on.' : ''}`);
        fx(st, { fx: 'works', counts });
        ph.left = []; ph.worksDone = true;
        break;
      }
      case 'build': {
        const d = bdef(a.id);
        if (d.risky && czar(st, 'aether') !== seat) { ph.asking = a.id; log(st, 'build', `${fname(seat)} wants ${/^[AEIOU]/.test(d.name) ? 'an' : 'a'} ${d.name}. It is risky: ${fname(czar(st, 'aether'))}, the Aether Regulator, must approve.`); }
        else build(st, a.id);
        break;
      }
      case 'approve': {
        if (s.what === 'tech') {
          const id = ph.asking; ph.asking = null;
          if (a.ok) { log(st, 'build', `${fname(seat)}, the Regulator, approves the ${bdef(id).name}.`); build(st, id); }
          else { ph.refused = (ph.refused || []).concat([id]); log(st, 'build', `${fname(seat)}, the Regulator, refuses the ${bdef(id).name}.`, { fac: seat }); fx(st, { fx: 'refuse', what: 'tech' }); }
        } else {
          const q = ph.asking; ph.asking = null; ph.done = true;
          if (a.ok) { log(st, 'laser', `${fname(seat)}, the Grid Marshal, releases the power.`); fire(st, q.levels, q.refined); }
          else { log(st, 'laser', `${fname(seat)}, the Grid Marshal, refuses the power. The laser stays cold.`, { fac: seat, big: true }); fx(st, { fx: 'refuse', what: 'laser' }); }
        }
        break;
      }
      case 'demolish': {
        const b = st.buildings.find(x => x.iid === a.b); const ctl = controller(st, b);
        demolish(st, b, `${fname(seat)}, the Architect, tears down the ${bdef(b.def).name}${ctl ? ` (${fname(ctl)} controlled it)` : ''}.`);
        ph.demolished = true; break;
      }
      case 'buildDone': {
        ph.done = true;
        if (ph.fullAtStart && !ph.demolished) removeCzar(st, 'architect', 'the colony was full and nothing was demolished.');
        break;
      }
      case 'post': {
        const c = st.col[a.eng], b = st.buildings.find(x => x.iid === a.b), before = controller(st, b);
        F.hand.splice(F.hand.indexOf(c.id), 1); c.state = 'posted'; c.at = b.iid; c.postedRound = st.round; b.eng.push(c.id);
        const after = controller(st, b);
        log(st, 'post', `${fname(seat)} posts ${c.name} (${X().specs[c.spec].short}, ${fname(c.fac)}) to the ${bdef(b.def).name}.${after !== before ? ` ${fname(after)} now controls it.` : ''}`, { fac: seat });
        fx(st, { fx: 'post', b: b.iid, eng: c.id, ctl: after });
        break;
      }
      case 'enlist': {
        if (czar(st, 'security') === seat) enlist(st, seat, a.card);
        else { ph.requests.push({ fac: seat, card: a.card }); log(st, 'soldiers', `${fname(seat)} asks to play a Soldier card. ${fname(czar(st, 'security'))}, the Security Commander, decides.`); }
        break;
      }
      case 'ready': ph.order.shift(); break;
      case 'approveSoldiers': {
        const r = ph.requests.shift();
        if (a.ok && canPay(st.f[r.fac].stock, X().soldiers.cost) && st.f[r.fac].hand.indexOf(r.card) >= 0) enlist(st, r.fac, r.card);
        else { log(st, 'soldiers', `${fname(seat)}, the Security Commander, refuses ${fname(r.fac)}'s soldiers.`, { fac: seat }); fx(st, { fx: 'refuse', what: 'soldiers', fac: r.fac }); }
        break;
      }
      case 'purge': {
        ph.purged = true;
        if (!a.eng) break;
        const c = st.col[a.eng], b = st.buildings.find(x => x.eng.indexOf(a.eng) >= 0), before = controller(st, b);
        b.eng.splice(b.eng.indexOf(a.eng), 1); c.state = 'hand'; c.at = null; st.f[c.holder].hand.push(c.id);
        const after = controller(st, b);
        log(st, 'post', `${fname(seat)}, the Overseer, pulls ${c.name} off the ${bdef(b.def).name}.`, { fac: seat });
        fx(st, { fx: 'purge', b: b.iid, eng: c.id });
        if (after === before) removeCzar(st, 'overseer', `they pulled an engineer off the ${bdef(b.def).name}, and ${fname(before)} still controls it.`);
        break;
      }
      case 'send': {
        const m = st.missions[a.mission], units = a.units || [], sol = a.soldiers || 0, gar = a.garrison || 0;
        for (const id of units) { F.hand.splice(F.hand.indexOf(id), 1); st.col[id].state = 'mission'; st.col[id].at = m.iid; m.units.push(id); }
        if (sol) { F.soldiers -= sol; m.soldiers[seat] = (m.soldiers[seat] || 0) + sol; }
        if (gar) { st.garrison -= gar; m.garrison += gar; }
        ph.passes = 0; ph.turn++; ph.sends++;
        const d = mdef(m.def);
        const what = [units.length ? `${units.length} ${units.length === 1 ? 'person' : 'people'}` : '', sol ? `${sol} soldier${sol > 1 ? 's' : ''}` : '', gar ? `${gar} from the garrison` : ''].filter(Boolean).join(' and ');
        log(st, 'send', `${fname(seat)} sends ${what} to ${d.name} (${place(d.site).name}).`, { fac: seat, iid: m.iid });
        fx(st, { fx: 'send', fac: seat, iid: m.iid, units: units.slice(), soldiers: sol, garrison: gar });
        if (seat === st.player) for (const r of st.tsp) if (!r.revealed) r.decisions.push({ round: st.round, mission: d.name, site: d.site, n: units.length + sol + gar });
        break;
      }
      case 'pass': ph.passes++; ph.turn++; if (!auto) log(st, 'pass', `${fname(seat)} holds the rest back.`, { fac: seat }); break;
      case 'hurt': {
        const cur = ph.cur; cur.hurt.push(a.colonist); cur.need--;
        break;
      }
      case 'reward': {
        const cur = ph.cur, item = cur.items[a.item];
        cur.items.splice(a.item, 1); cur.eligible.shift();
        giveItem(st, a.fac, item);
        log(st, 'reward', `${fname(seat)}, the Mission Czar, gives ${fname(a.fac)} ${X().items[item].name.toLowerCase()}${item === 'renown' ? ' (+1 influence)' : ''}.`, { fac: a.fac });
        fx(st, { fx: 'reward', fac: a.fac, item });
        break;
      }
      case 'stabilize': {
        const isTremor = s.why === 'tremor';
        if (a.ok) {
          if (hasB(st, 'freeStabilize') && !ph.rigUsed) ph.rigUsed = true; else pay(st.supply, X().hole.stabilizeCost);
          log(st, 'hole', `${fname(seat)}, the Hole Czar, shores up the Hole.`, { fac: seat });
          fx(st, { fx: 'stabilize' });
        } else loseLevel(st, isTremor ? 'a tremor' : 'a failed mission');
        if (isTremor) ph.tremorDone = true; else ph.cur.asked = true;
        break;
      }
      case 'laser': {
        if (!a.levels) { ph.done = true; if (!auto) log(st, 'laser', `${fname(seat)}, the Hole Czar, leaves the laser cold this round.`); break; }
        if (czar(st, 'grid') !== seat) { ph.asking = { levels: a.levels, refined: a.refined }; log(st, 'laser', `${fname(seat)} wants to fire the laser ${a.levels} level${a.levels > 1 ? 's' : ''} down. ${fname(czar(st, 'grid'))}, the Grid Marshal, must release ${a.levels * X().laser.energyPerLevel} energy.`); }
        else { ph.done = true; fire(st, a.levels, a.refined); }
        break;
      }
      case 'shut': {
        const b = st.buildings.find(x => x.iid === a.b); b.on = false;
        const d = bdef(b.def);
        log(st, 'power', `${fname(seat)}, the Grid Marshal, shuts down the ${d.name} for lack of power.`, { fac: seat });
        fx(st, { fx: 'shut', b: b.iid });
        if (d.critical && !ph.gmOut) { ph.gmOut = true; removeCzar(st, 'grid', `power ran out and the ${d.name}, a critical building, went dark.`); }
        break;
      }
      case 'penalty': {
        const thr = X().aether.thresholds.find(t => t.id === s.thr);
        addInf(st, a.fac, thr.penalty, 'aether');
        let hurt = null; if (thr.hurt) hurt = hurtFromHand(st, a.fac);
        log(st, 'disaster', `${fname(seat)}, the Aether Regulator, makes ${fname(a.fac)} pay for the ${thr.name}: ${thr.penalty} influence${hurt ? `, and ${st.col[hurt].name} is hurt` : ''}.`, { fac: a.fac, big: true });
        fx(st, { fx: 'penalty', fac: a.fac, n: thr.penalty });
        ph.penaltyDone = true;
        if (s.cause && s.cause === seat && a.fac !== seat) removeCzar(st, 'aether', `their own faction pushed the Aether over ${thr.at}, and they made ${fname(a.fac)} pay.`);
        break;
      }
      default: return ['unknown action'];
    }
    return null;
  }

  // ---------- views and results ----------
  C.score = st => FACS.map(f => ({ fac: f, inf: st.f[f].inf })).sort((a, b) => b.inf - a.inf);
  C.result = st => ({ round: st.round, end: st.end, winner: st.winner, influence: Object.fromEntries(FACS.map(f => [f, st.f[f].inf])), stats: st.stats });
  // what a seat may see: no deck orders, no hidden danger, no planet card ANGEL is holding back
  C.view = function (st, seat) {
    const v = clone(st);
    v.deck = v.deck.length; v.mdeck = v.mdeck.length; v.bdeck = v.bdeck.length; v.planet.deck = v.planet.deck.length; v.planet.next = null;
    for (const k of Object.keys(v.missions)) delete v.missions[k].hid;
    v.tsp = v.tsp.filter(r => r.revealed);
    v.rng = 0; v.world = { t: st.world.t };
    void seat;
    return v;
  };
})(globalThis);
