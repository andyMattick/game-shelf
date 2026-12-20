/* CryoNation (next): the rules. Pure and deterministic: no window, document, timers, Math.random or Date.
 * The state is plain JSON. The only way it changes is CX.apply(state, faction, action), which returns a new state
 * (CX.applyInPlace changes it in place, for the sims). Every number comes from CX_DATA (data.js).
 *
 * A round is a chain of phases. st.step = { k, who, ... } is the decision waiting now (who = a faction id). Phases
 * nobody has to decide run inline. st.fx lists what the last apply did, for the screen to show (dice, a building going
 * up, the planet striking); st.log is the story, each line public or private to one faction (pv). */
(function (G) {
  'use strict';
  const D = () => G.CX_DATA;
  const CX = G.CX = G.CX || {};
  const FACS = ['zenith', 'dusk', 'verdant', 'forge'];
  const TRACKS = ['ai', 'relic', 'planet', 'steel'];
  const RES = ['o2', 'energy', 'food', 'metal', 'rare', 'relic'];
  CX.FACS = FACS; CX.TRACKS = TRACKS; CX.RES = RES;
  const clone = x => JSON.parse(JSON.stringify(x));
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const sum = a => a.reduce((x, y) => x + y, 0);

  // ---------- seeded randomness (mulberry32, its state kept in st.rng) ----------
  function rand(st) {
    let t = (st.rng = (st.rng + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  CX.rand = rand;
  const ri = (st, n) => Math.floor(rand(st) * n);
  const pick = (st, a) => a[ri(st, a.length)];
  const die = st => 1 + ri(st, 6);
  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = ri(st, i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function weighted(st, obj) { const ks = Object.keys(obj), tot = sum(ks.map(k => obj[k])); let r = rand(st) * tot; for (const k of ks) { r -= obj[k]; if (r < 0) return k; } return ks[ks.length - 1]; }

  // ---------- lookups ----------
  const mdef = id => D().missions.find(m => m.id === id);
  const bdef = id => D().buildings.find(b => b.id === id);
  const czdef = id => D().czars.find(z => z.id === id);
  CX.mdef = mdef; CX.bdef = bdef; CX.czdef = czdef;
  const home = f => D().factions[f].track;
  CX.home = home;
  const fname = f => f && D().factions[f] ? D().factions[f].short : 'Nobody';
  CX.fname = fname;
  const awake = (st, f) => Object.values(st.col).filter(c => c.fac === f && c.state !== 'pod' && c.state !== 'dead' && c.state !== 'lost');
  const living = st => Object.values(st.col).filter(c => c.state !== 'pod' && c.state !== 'dead' && c.state !== 'lost');
  CX.awake = awake; CX.living = living;
  const podsOf = (st, f) => Object.values(st.col).filter(c => c.fac === f && c.state === 'pod');
  CX.podsOf = podsOf;
  const podsLeft = st => Object.values(st.col).filter(c => c.state === 'pod').length;
  CX.podsLeft = podsLeft;
  // free to be sent this round: awake, not hurt, not resting
  const ready = (st, f) => awake(st, f).filter(c => c.state === 'home' && !(c.rest >= st.round));
  CX.ready = ready;
  const seats = (st, f) => Object.keys(st.czars).filter(z => st.czars[z] === f);
  CX.seats = seats;
  const has = (st, id) => st.b.some(b => b.def === id);
  const running = (st, b) => b.staffed && !(b.off >= st.round) && b.powered !== false;

  function log(st, kind, text, o) {
    const e = Object.assign({ n: st.nlog++, round: st.round, kind, text }, o || {});
    st.log.push(e); if (st.log.length > 400) st.log.shift();
    return e;
  }
  CX.log = log;
  const fx = (st, e) => { st.fx.push(e); return e; };

  // ---------- tracks and score ----------
  function addTrack(st, f, k, n, why) {
    if (!n || !f) return 0;
    const T = st.f[f].track, before = T[k];
    T[k] = clamp(T[k] + n, 0, D().trackMax);
    const d = T[k] - before;
    if (d) { st.f[f].gains[k] = (st.f[f].gains[k] || 0) + d; if (why) st.f[f].why.push({ round: st.round, k, n: d, why }); if (st.f[f].why.length > 60) st.f[f].why.shift(); }
    return d;
  }
  CX.addTrack = addTrack;
  function total(st, f) { return sum(TRACKS.map(k => st.f[f].track[k])); }
  CX.total = total;
  function score(st, f) {
    const T = st.f[f].track, h = home(f);
    return 2 * T[h] + sum(TRACKS.filter(k => k !== h).map(k => T[k]));
  }
  CX.score = score;
  function standings(st) { return FACS.map(f => ({ fac: f, score: CX.finalScore ? CX.finalScore(st, f) : score(st, f) })).sort((a, b) => b.score - a.score || living(st).filter(c => c.fac === b.fac).length - living(st).filter(c => c.fac === a.fac).length || FACS.indexOf(a.fac) - FACS.indexOf(b.fac)); }
  CX.standings = standings;
  // lowest and highest on a track: one faction each; ties go by the seat order drawn at the start (st.order)
  function rankOn(st, k) { return st.order.slice().sort((a, b) => st.f[a].track[k] - st.f[b].track[k]); }
  CX.lowest = (st, k) => rankOn(st, k)[0];
  CX.highest = (st, k) => rankOn(st, k)[3];
  function eligible(st, z, f) {
    const d = czdef(z), at = ([w, k]) => (w === 'lowest' ? CX.lowest(st, k) : CX.highest(st, k)) === f;
    if (d.never && d.never.some(at)) return false;
    if (d.only && !d.only.some(at)) return false;
    return true;
  }
  CX.eligible = eligible;

  // ---------- a new game ----------
  CX.newGame = function (seed, opts) {
    opts = opts || {};
    const X = D();
    const st = { game: 'cryonation-next', v: 1, seed: seed >>> 0, rng: (seed >>> 0) ^ 0x9e3779b9, round: 0, phase: 'start', step: null,
      player: opts.noPlayer ? null : (opts.faction || 'zenith'), over: false, winner: null, end: null,
      f: {}, pot: Object.assign({}, X.startPot), aether: X.aether.start, struck: 0, col: {}, ncol: 0, b: [], nb: 0,
      czars: {}, barred: {}, clean: {}, missions: {}, nm: 0, offer: [], aiOffer: [], hole: { depth: 1, wins: 0 }, techs: {}, shield: 0,
      log: [], nlog: 0, fx: [], order: shuffle({ rng: (seed >>> 0) ^ 0x51ed }, FACS.slice()), steps: 0, opts: { steps: opts.steps || 3 },
      stats: { missionsOk: 0, missionsFull: 0, missionsFail: 0, hurt: 0, killed: 0, attacks: 0, built: 0, shortages: { o2: 0, food: 0, energy: 0 }, aetherPeak: X.aether.start, finds: 0 } };
    for (const f of FACS) {
      const tr = {}; for (const k of TRACKS) tr[k] = k === home(f) ? X.trackStart.home : X.trackStart.other;
      st.f[f] = { track: tr, stash: Object.assign({}, X.startStash), meter: 0, aetherMade: 0, gains: {}, why: [], joined: 0, skipped: 0 };
    }
    // the pods: each faction's colonists, drawn now so the game is the same for a seed
    const used = {};
    for (const f of FACS) for (let i = 0; i < X.game.podsPerFaction + X.game.awakeAtStart; i++) newColonist(st, f, used);
    for (const f of FACS) podsOf(st, f).slice(0, X.game.awakeAtStart).forEach(c => { c.state = 'home'; c.woke = 0; });
    for (const [id, owner] of X.startBuildings) addBuilding(st, id, owner, true);
    log(st, 'start', 'The AI wakes the first of you. The ship is cold. Outside is a planet nobody remembers choosing.', { big: true });
    next(st);
    return st;
  };
  function newColonist(st, f, used) {
    const X = D(), spec = weighted(st, X.specMix[f]);
    let name; for (let k = 0; k < 20; k++) { name = pick(st, X.names.first) + ' ' + pick(st, X.names.last); if (!used[name]) break; } used[name] = 1;
    const id = 'c' + (st.ncol++);
    const c = { id, name, fac: f, spec, ore: spec === 'miner' ? pick(st, ['metal', 'metal', 'crystal', 'ice']) : null, health: 1 + ri(st, 3), skill: ri(st, 3), xp: 0, master: false, state: 'pod', at: null, rest: 0 };
    if (CX.hooks && CX.hooks.colonist) CX.hooks.colonist(st, c);
    st.col[id] = c; return c;
  }
  function addBuilding(st, id, owner, quiet) {
    const d = bdef(id), b = { iid: 'b' + (st.nb++), def: id, owner, off: 0, held: 0, staffed: d.workers.length === 0, crew: [] };
    st.b.push(b);
    if (!quiet) {
      st.stats.built++;
      for (const [f, e] of Object.entries(d.likes || {})) if (e.t === 'track') addTrack(st, f, e.k, e.n, d.name + ' built');
      for (const [f, e] of Object.entries(d.dislikes || {})) if (e.t === 'track') addTrack(st, f, e.k, e.n, d.name + ' built');
    }
    return b;
  }

  // ---------- the round ----------
  const PHASES = ['start', 'wake', 'propose', 'orders', 'admin', 'president', 'pitboss', 'assign', 'resolve', 'build', 'share', 'planet', 'end'];
  CX.PHASES = PHASES;
  const PH = CX.PH = {};
  // run phases until one needs a decision (sets st.step) or the game ends
  function next(st) {
    let guard = 0;
    while (!st.over && !st.step) {
      if (++guard > 400) throw new Error('phase loop');
      const fn = PH[st.phase];
      const r = fn ? fn(st) : 'next';
      if (st.step || st.over) break;
      if (r === 'next') st.phase = PHASES[(PHASES.indexOf(st.phase) + 1) % PHASES.length];
    }
    if (st.step && !st.over) autoStep(st);
  }
  CX.next = next;
  // a step with one legal choice is taken at once
  function autoStep(st) {
    const ch = CX.choices(st);
    if (ch && ch.length === 1 && st.step.k !== 'assign' && !st.step.keep) { const s = st.step; doAct(st, s.who, ch[0]); }
  }

  PH.start = function (st) {
    st.round++;
    st.missions = {}; st.offer = []; st.aiOffer = []; st.aiPick = null; st.presPick = null; st.orders = []; st.ordersIssued = false; st.adminDone = false; st.pbForce = null; st.pbForbid = null; st.attempt = []; st.assigned = {}; st.queue = []; st.built = 0; st.extraBuild = 0;
    for (const f of FACS) st.f[f].joinedThis = {};
    fx(st, { fx: 'round', round: st.round });
    log(st, 'round', `Round ${st.round} of ${D().game.rounds}.`, { big: true });
    // the President: elected in round 1, 6, 11 (highest total across the tracks)
    if ((st.round - 1) % D().game.presidentEvery === 0) {
      const best = st.order.slice().sort((a, b) => total(st, b) - total(st, a))[0];
      const was = st.czars.president;
      st.czars.president = best;
      log(st, 'elect', was === best ? `${fname(best)} is re-elected President.` : `${fname(best)} is elected President (the highest total across the four tracks).`, { fac: best, big: true });
    }
    reseat(st);
    return 'next';
  };
  // fill the Czar seats: a holder who had a clean round keeps it while still allowed; empty seats go to an allowed
  // faction with the fewest seats (the President's own faction first when tied, then the lowest total)
  function reseat(st) {
    for (const z of D().czars) {
      if (z.id === 'president') continue;
      const cur = st.czars[z.id];
      if (cur && (!eligible(st, z.id, cur) || st.barred[z.id] === cur)) {
        log(st, 'seat', `${fname(cur)} gives up the ${z.name} seat (${st.barred[z.id] === cur ? 'no second term after a crisis' : 'their standing no longer allows it'}).`, { fac: cur });
        st.czars[z.id] = null;
      }
    }
    for (const z of D().czars) {
      if (z.id === 'president' || st.czars[z.id]) continue;
      const pres = st.czars.president;
      const cands = FACS.filter(f => eligible(st, z.id, f) && st.barred[z.id] !== f);
      const pool = cands.length ? cands : FACS.filter(f => eligible(st, z.id, f));
      if (!pool.length) continue;
      pool.sort((a, b) => seats(st, a).length - seats(st, b).length || (b === pres) - (a === pres) || total(st, a) - total(st, b) || st.order.indexOf(a) - st.order.indexOf(b));
      st.czars[z.id] = pool[0];
      log(st, 'seat', `${fname(pool[0])} takes the ${z.name} seat.`, { fac: pool[0] });
    }
    st.barred = {};
  }
  CX.reseat = reseat;

  PH.wake = function (st) {
    const X = D(); let woke = 0;
    for (const f of st.order) {
      const F = st.f[f], rate = wakeRate(st, f);
      F.meter += rate;
      let n = 0;
      while (F.meter >= 4 && n < 2) {
        const pods = podsOf(st, f); if (!pods.length) { F.meter = Math.min(F.meter, 4); break; }
        F.meter -= 4; n++;
        const c = pods[0]; c.state = 'home'; c.woke = st.round; woke++;
        fx(st, { fx: 'wake', col: c.id, fac: f });
        if (CX.hooks && CX.hooks.woke) CX.hooks.woke(st, c);
      }
      if (n) log(st, 'wake', `${n === 1 ? 'A pod opens' : n + ' pods open'} for ${fname(f)}: ${pods2names(st, f, n)}.`, { fac: f });
    }
    if (!woke) log(st, 'wake', 'No pods open this round.');
    void X; return 'next';
  };
  function pods2names(st, f, n) { return awake(st, f).filter(c => c.woke === st.round).slice(-n).map(c => `${c.name} (${D().specs[c.spec].name.toLowerCase()})`).join(', '); }
  function wakeRate(st, f) { const r = 3 + Math.floor(st.f[f].track.ai / 5); return CX.hooks && CX.hooks.wakeRate ? CX.hooks.wakeRate(st, f, r) : r; }
  CX.wakeRate = wakeRate;

  PH.orders = function (st) { return CX.hooks && CX.hooks.orders ? CX.hooks.orders(st) : 'next'; };

  // six missions on the map: one per faction, one in the Hole, one on the surface
  PH.propose = function (st) {
    const X = D(), prev = st.lastOffer || [];
    const add = id => { const iid = 'm' + (st.nm++); st.missions[iid] = { iid, def: id, crew: [], res: null }; st.offer.push(iid); return iid; };
    const draw = list => { const fresh = list.filter(m => prev.indexOf(m.id) < 0); return pick(st, fresh.length ? fresh : list).id; };
    for (const f of FACS) { const own = X.missions.filter(m => m.owner === f); add(CX.hooks && CX.hooks.drawOwn ? CX.hooks.drawOwn(st, f, own, draw) : draw(own)); }
    const holes = X.missions.filter(m => m.owner === 'hole' && m.depth <= st.hole.depth);
    const deepest = holes.filter(m => m.depth === st.hole.depth);
    add(draw(rand(st) < 0.65 ? deepest : holes));
    add(draw(X.missions.filter(m => m.owner === 'surface' && (!CX.hooks || !CX.hooks.surfaceOk || CX.hooks.surfaceOk(st, m)))));
    st.lastOffer = st.offer.map(i => st.missions[i].def);
    // the AI names two it would like done; the Admin announces one (unless the AI has been shut down)
    if (gone(st)) { log(st, 'propose', 'Six missions are posted. The AI is silent.'); return 'next'; }
    const w = st.offer.map(i => { const d = mdef(st.missions[i].def); return (d.owner === 'hole' ? 4 + d.depth : d.owner === 'zenith' ? 3 : 1) + (aetherOf(d) > 0 ? 2 : 0); });
    const a = weightedIdx(st, w); w[a] = 0; const b = weightedIdx(st, w);
    st.aiOffer = [st.offer[a], st.offer[b]];
    log(st, 'propose', `Six missions are posted. The AI would like ${mname(st, st.aiOffer[0])} or ${mname(st, st.aiOffer[1])} done.`);
    return 'next';
  };
  function weightedIdx(st, w) { const t = sum(w); let r = rand(st) * t; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i; } return w.length - 1; }
  const gone = st => !!(CX.hooks && CX.hooks.aiGone && CX.hooks.aiGone(st));
  CX.aiGone = gone;
  const aetherOf = d => (d.reward.aether || 0);
  const mname = (st, iid) => st.missions[iid] ? mdef(st.missions[iid].def).name : 'that mission';
  CX.mname = mname;

  PH.admin = function (st) { if (st.adminDone || !st.aiOffer.length) return 'next'; st.step = { k: 'admin', who: st.czars.admin, options: st.aiOffer.slice() }; };
  PH.president = function (st) { st.step = { k: 'president', who: st.czars.president }; };
  PH.pitboss = function (st) { st.step = { k: 'pitboss', who: st.czars.pitboss }; };
  PH.assign = function (st) {
    const left = st.order.filter(f => !(f in st.assigned));
    if (!left.length) return 'next';
    // the player goes last so the bots' plans are already sealed (they are never shown before the reveal)
    const nextF = left.filter(f => f !== st.player)[0] || left[0];
    st.step = { k: 'assign', who: nextF };
  };
  PH.resolve = function (st) {
    if (!st.queue.length && !st.resolving) {
      st.queue = st.attempt.slice(); st.resolving = true; revealCrews(st);
    }
    while (st.queue.length || st.cur) {
      if (!st.cur) { const iid = st.queue.shift(); st.cur = { iid, stage: 'roll' }; }
      const r = resolveOne(st);
      if (st.step) return;
      if (r === 'done') st.cur = null;
    }
    st.resolving = false;
    // skipped missions that the AI or the President backed, and succeeded
    return 'next';
  };
  PH.build = function (st) {
    if (st.built >= D().game.buildsPerRound + (st.extraBuild || 0)) { st.extraBuild = 0; return 'next'; }
    const opts = buildable(st);
    if (!opts.length || !st.czars.president) { st.extraBuild = 0; return 'next'; }
    st.step = { k: 'build', who: st.czars.president };
  };
  PH.share = function (st) {
    const X = D(), burn = Math.ceil(living(st).length / X.burn.foodPerPeople);
    if (!st.czars.food || st.pot.food < burn * 2 + 4) return 'next';
    st.step = { k: 'share', who: st.czars.food, max: Math.floor(st.pot.food / 2 / 4) * 4 };
  };
  PH.planet = function (st) {
    if (!st.plan) planetStart(st);
    return planetGo(st);
  };
  PH.end = function (st) {
    if (CX.hooks && CX.hooks.roundEnd) { const r = CX.hooks.roundEnd(st); if (st.step || st.over) return r; }
    for (const c of Object.values(st.col)) if (c.state === 'hurt' && c.hurtAt < st.round) c.state = 'home';
    if (st.round >= D().game.rounds) { finish(st, 'time'); return; }
    if (!living(st).length) { finish(st, 'dead'); return; }
    st.phase = 'start';
    return 'stay';
  };

  // ---------- missions ----------
  function crewOf(st, iid) { return Object.keys(st.assigned).reduce((a, f) => a.concat(Object.keys(st.assigned[f]).filter(id => st.assigned[f][id] === iid)), []); }
  CX.crewOf = crewOf;
  function revealCrews(st) {
    for (const iid of st.attempt) {
      const m = st.missions[iid], d = mdef(m.def);
      let crew = crewOf(st, iid);
      if (crew.length > d.max) { // too many: the Pit Boss keeps their own first, then the best fits
        const pb = st.czars.pitboss;
        crew.sort((a, b) => (st.col[b].fac === pb) - (st.col[a].fac === pb) || fit(d, st.col[b]) - fit(d, st.col[a]) || (a < b ? -1 : 1));
        const sent = crew.slice(d.max); crew = crew.slice(0, d.max);
        for (const id of sent) { st.col[id].state = 'home'; st.col[id].at = null; st.col[id].away = 0; }
        log(st, 'crowd', `Too many for ${d.name}: the Pit Boss (${fname(pb)}) sends ${sent.map(id => st.col[id].name).join(', ')} home.`, { fac: pb });
      }
      m.crew = crew;
    }
    for (const f of FACS) {
      const sent = Object.keys(st.assigned[f] || {}).filter(id => st.col[id].state === 'mission').length;
      if (sent) log(st, 'reveal', `${fname(f)} sent ${sent}: ${[...new Set(Object.values(st.assigned[f]))].filter(i => st.missions[i].crew.some(id => st.col[id].fac === f)).map(i => mname(st, i)).join(', ')}.`, { fac: f });
    }
  }
  const fit = (d, c) => (d.crew.indexOf(c.spec) >= 0 ? 2 : 0) + c.skill + (c.master ? 1 : 0);
  function bonusOf(st, m, d, c) { return c.skill + (d.crew.indexOf(c.spec) >= 0 ? 1 : 0) + (d.ore && c.ore === d.ore ? 1 : 0) + (c.master ? 1 : 0) + (c.fac === 'zenith' && st.aiPick === m.iid ? D().traits.zenith.aiRoll : 0) + (CX.hooks && CX.hooks.rollBonus ? CX.hooks.rollBonus(st, m, d, c) : 0); }
  CX.bonusOf = bonusOf;
  function resolveOne(st) {
    const cur = st.cur, m = st.missions[cur.iid], d = mdef(m.def), X = D();
    if (cur.stage === 'roll') {
      const crew = m.crew.map(id => st.col[id]);
      let ok = crew.length >= d.min, why = ok ? '' : 'not enough people went';
      if (ok && d.cost) { for (const r of Object.keys(d.cost)) if (st.pot[r] < d.cost[r]) { ok = false; why = `the colony could not spare ${d.cost[r]} ${r}`; } if (ok) for (const r of Object.keys(d.cost)) st.pot[r] -= d.cost[r]; }
      const dice = crew.map(() => die(st)), bonus = sum(crew.map(c => bonusOf(st, m, d, c)));
      const target = d.target + (st.aiPick === cur.iid ? X.aiPick.target : 0), full = d.full + (st.aiPick === cur.iid ? X.aiPick.target : 0);
      const tot = sum(dice) + bonus, success = ok && tot >= target, isFull = success && tot >= full;
      const soldiers = crew.filter(c => c.spec === 'soldier').length, sb = has(st, 'barracks') ? 1 + bdef('barracks').soldierBonus : 1;
      const base = Math.max(0, d.danger + (success ? 0 : 1) - soldiers * sb);
      const danger = Math.max(0, d.danger + (success ? 0 : 1) - soldiers * sb + (CX.hooks && CX.hooks.danger ? CX.hooks.danger(st, m, d) : 0));
      const hz = crew.length ? die(st) : 7, accident = crew.length > 0 && hz <= danger;
      let hurtN = accident ? 1 : 0; if (!success && d.fail.hurt) hurtN += d.fail.hurt;
      hurtN = Math.min(hurtN, crew.length);
      m.res = { dice, bonus, tot, target, full, success, isFull, hz, danger, base, accident, hurtN, why, shown: d.danger };
      fx(st, Object.assign({ fx: 'roll', iid: m.iid, def: d.id, site: d.site, crew: crew.map(c => c.id) }, m.res));
      if (success) { st.stats.missionsOk++; if (isFull) st.stats.missionsFull++; } else st.stats.missionsFail++;
      log(st, 'roll', `${d.name}: ${crew.length ? `rolled ${tot} against ${target}` : 'nobody went'}. ${success ? (isFull ? 'Full success!' : 'Success.') : `Failed${why ? ` (${why})` : ''}.`}${accident ? ' An accident.' : ''}`, { fac: d.owner in X.factions ? d.owner : null, iid: m.iid });
      cur.hurtLeft = hurtN; cur.stage = 'hurt';
      if (CX.hooks && CX.hooks.afterRoll) CX.hooks.afterRoll(st, m, d);
    }
    if (cur.stage === 'hurt') {
      while (cur.hurtLeft > 0) {
        let cands = m.crew.filter(id => st.col[id].state === 'mission');
        if (CX.hooks && CX.hooks.hurtCands) cands = CX.hooks.hurtCands(st, cands, m);
        if (!cands.length) { cur.hurtLeft = 0; break; }
        if (cands.length === 1 || !st.czars.pitboss) { hurt(st, cands[0], d.name); cur.hurtLeft--; continue; }
        st.step = { k: 'hurt', who: st.czars.pitboss, mission: m.iid, cands };
        return 'wait';
      }
      cur.stage = 'reward';
    }
    if (cur.stage === 'reward') {
      payOut(st, m, d);
      cur.stage = 'find';
    }
    if (cur.stage === 'find') {
      if (CX.hooks && CX.hooks.find) { const r = CX.hooks.find(st, m, d); if (st.step) return 'wait'; void r; }
      // everyone comes home
      for (const id of m.crew) { const c = st.col[id]; if (c.state === 'mission') { c.state = 'home'; c.at = null; } }
      return 'done';
    }
    return 'done';
  }
  CX.hurtCol = (st, id, why) => hurt(st, id, why);
  function hurt(st, id, why) {
    const c = st.col[id];
    if (c.state === 'dead' || c.state === 'pod') return;
    st.stats.hurt++;
    if (c.health <= 1 && !(has(st, 'hospital') && !c.saved)) {
      c.state = 'dead'; c.diedAt = st.round; st.stats.killed++;
      fx(st, { fx: 'dead', col: id, fac: c.fac });
      log(st, 'dead', `${c.name} (${fname(c.fac)}) is killed${why ? ` at ${why}` : ''}.`, { fac: c.fac, big: true });
      if (CX.hooks && CX.hooks.died) CX.hooks.died(st, c, why);
      return;
    }
    if (c.health <= 1) c.saved = true; else c.health--;
    c.state = 'hurt'; c.hurtAt = st.round; c.at = null;
    if (has(st, 'hospital')) c.hurtAt = st.round - 1; // back next round
    fx(st, { fx: 'hurt', col: id, fac: c.fac });
    log(st, 'hurt', `${c.name} (${fname(c.fac)}) is hurt${why ? ` at ${why}` : ''}.`, { fac: c.fac });
  }
  function payOut(st, m, d) {
    const X = D(), r = m.res, joiners = [...new Set(m.crew.map(id => st.col[id].fac))];
    // backing: skipping a backed mission that succeeds costs a point
    // a faction down to its last few people is not blamed for staying out
    const few = f => awake(st, f).length <= X.fewToSpare;
    if (r.success) {
      if (st.aiPick === m.iid) for (const f of FACS) { if (few(f) && joiners.indexOf(f) < 0) continue; if (joiners.indexOf(f) >= 0) { for (const k of Object.keys(X.aiPick.joinTrack)) addTrack(st, f, k, X.aiPick.joinTrack[k], 'joined the AI\'s mission'); } else for (const k of Object.keys(X.aiPick.skip)) addTrack(st, f, k, X.aiPick.skip[k], 'skipped the AI\'s mission'); }
      if (st.presPick === m.iid) for (const f of FACS) { if (few(f) && joiners.indexOf(f) < 0) continue; if (joiners.indexOf(f) >= 0) addTrack(st, f, home(f), X.presidentPick.joinHome, 'joined the President\'s mission'); else addTrack(st, f, home(f), -X.presidentPick.skipPresident, 'skipped the President\'s mission'); }
    }
    if (!r.success) {
      const F = d.fail, owner = d.owner in X.factions ? d.owner : null;
      if (F.home && owner) addTrack(st, owner, home(owner), F.home, d.name + ' failed');
      if (F.pot) for (const k of Object.keys(F.pot)) st.pot[k] = Math.max(0, st.pot[k] + F.pot[k]);
      if (F.aether) addAether(st, F.aether, joiners);
      if (F.shutdown && owner) { const b = st.b.filter(x => x.owner === owner && !bdef(x.def).fixed)[0]; if (b) { b.off = st.round + 1; log(st, 'shut', `${bdef(b.def).name} loses the AI's support for a round.`, { fac: owner }); } }
      if (F.blowback && owner) { st.f[owner].stash.metal = Math.max(0, st.f[owner].stash.metal - 2); addTrack(st, owner, 'ai', -1, 'sabotage blowback'); log(st, 'blow', 'The sabotage blows back: Dusk loses 2 metal and the AI\'s favor.', { fac: owner }); }
      return;
    }
    const R = r.isFull ? d.fullReward : d.reward;
    const owner = d.owner in X.factions ? d.owner : null;
    const got = [];
    if (owner) addTrack(st, owner, home(owner), 1, d.name + ' done');
    if (R.track) for (const f of joiners) for (const k of Object.keys(R.track)) addTrack(st, f, k, R.track[k], d.name);
    if (R.res) for (const k of Object.keys(R.res)) {
      let n = R.res[k];
      if (k === 'rare' && !has(st, 'refinery')) { k2pot(st, 'metal', n); got.push(`${n} metal (no refinery to keep rare metal)`); continue; }
      if (k === 'relic') { // alien material is kept by whoever brought it out
        const share = splitTo(joiners, n, m, st); for (const f of Object.keys(share)) st.f[f].stash.relic += share[f];
        for (const f of Object.keys(share)) addTrack(st, f, 'relic', share[f], 'alien material');
        if (joiners.indexOf('dusk') < 0) addTrack(st, 'dusk', 'relic', D().traits.dusk.onRelic, 'a cut of the find');
        if (CX.hooks && CX.hooks.relic) CX.hooks.relic(st, share);
        got.push(`${n} alien material`); continue;
      }
      // stashes first: one each to those who went, the rest to the pot
      for (const f of joiners) if (n > 0) { st.f[f].stash[k]++; n--; }
      k2pot(st, k, n);
      got.push(`${R.res[k]} ${X.resources[k].name.toLowerCase()}`);
    }
    if (R.stash && owner) { for (const k of Object.keys(R.stash)) st.f[owner].stash[k] += R.stash[k]; got.push('stores for ' + fname(owner)); }
    if (R.aether) addAether(st, R.aether, joiners);
    if (R.tech && !st.techs[R.tech]) { st.techs[R.tech] = st.round; got.push(X.techs[R.tech].name); log(st, 'tech', `${X.techs[R.tech].name}: ${X.techs[R.tech].text}`, { big: true, fac: owner }); }
    if (R.shield) { st.shield += R.shield; got.push(`the colony braced (${st.shield})`); }
    if (R.overwork) for (const id of m.crew) { const c = st.col[id]; if (c.spec === 'miner') c.rest = st.round + 1; }
    if (R.sabotage && owner) sabotage(st, owner);
    for (const id of m.crew) { const c = st.col[id]; if (c.state !== 'mission') continue; if (d.crew.indexOf(c.spec) >= 0 && !c.master) { c.xp++; if (c.xp >= X.masterAfter) { c.master = true; log(st, 'master', `${c.name} is now a Master ${X.specs[c.spec].name.toLowerCase()}.`, { fac: c.fac }); } } }
    if (d.owner === 'hole') { st.hole.wins++; if (st.hole.wins >= X.holeDeepenAfter * st.hole.depth && st.hole.depth < 3) { st.hole.depth++; log(st, 'deeper', `The Hole opens deeper: the ${['', 'shallow', 'middle', 'deep'][st.hole.depth]} levels.`, { big: true }); fx(st, { fx: 'deeper', depth: st.hole.depth }); } }
    if (got.length) log(st, 'reward', `${d.name} brings back ${got.join(', ')}.`, { fac: owner });
    if (CX.hooks && CX.hooks.paid) CX.hooks.paid(st, m, d, R, joiners);
  }
  function splitTo(joiners, n, m, st) { const out = {}; const by = {}; for (const id of m.crew) { const f = st.col[id].fac; by[f] = (by[f] || 0) + 1; } const order = joiners.slice().sort((a, b) => by[b] - by[a]); let i = 0; while (n-- > 0) { const f = order[i++ % order.length]; out[f] = (out[f] || 0) + 1; } return out; }
  function k2pot(st, k, n) { if (n > 0) st.pot[k] = (st.pot[k] || 0) + n; }
  function sabotage(st, by) {
    const rivals = FACS.filter(f => f !== by).sort((a, b) => score(st, b) - score(st, a));
    for (const f of rivals) { const b = st.b.filter(x => x.owner === f && !bdef(x.def).fixed && !(x.off > st.round)).sort((x, y) => bdef(y.def).tier - bdef(x.def).tier)[0]; if (b) { b.off = st.round + 1; log(st, 'sabotage', `Someone sabotages ${fname(f)}'s ${bdef(b.def).name}. It is dark next round.`, { fac: f }); fx(st, { fx: 'sabotage', b: b.iid }); return; } }
  }
  function addAether(st, n, by) {
    st.aether = Math.max(0, st.aether + n);
    if (n > 0 && by && by.length) for (const f of by) st.f[f].aetherMade += n / by.length;
    st.stats.aetherPeak = Math.max(st.stats.aetherPeak, st.aether);
  }
  CX.addAether = addAether;

  // ---------- building ----------
  function buildable(st) {
    return D().buildings.filter(b => !b.fixed && (b.needs || []).every(id => has(st, id)) && Object.keys(b.cost).every(r => st.pot[r] >= b.cost[r]) && st.b.length < 20);
  }
  CX.buildable = buildable;
  function build(st, id, owner) {
    const d = bdef(id); for (const r of Object.keys(d.cost)) st.pot[r] -= d.cost[r];
    const b = addBuilding(st, id, owner);
    const S = D().buildSteel[d.tier] || 0;
    addTrack(st, owner, 'steel', S, d.name + ' built');
    if (st.czars.president && st.czars.president !== owner) addTrack(st, st.czars.president, 'steel', 1, 'oversaw ' + d.name);
    if (d.automated) addTrack(st, owner, 'ai', 1, 'automated ' + d.name);
    addTrack(st, 'forge', 'steel', D().traits.forge.onBuild, 'every beam is ours');
    fx(st, { fx: 'build', b: b.iid, def: id, owner });
    log(st, 'build', `The colony builds a ${d.name} for ${fname(owner)}.`, { fac: owner, big: true });
    return b;
  }

  // ---------- the planet: staff, make, burn, and the Aether ----------
  const PRIO = { o2: 0, food: 1, energy: 2, aether: 3, metal: 4, rare: 4, other: 5 };
  function staff(st) {
    const pool = Object.values(st.col).filter(c => c.state === 'home' && !(c.rest >= st.round) && c.away !== st.round);
    const bs = st.b.slice().sort((a, b) => scarce(st, a) - scarce(st, b) || (a.iid < b.iid ? -1 : 1));
    for (const b of st.b) { b.staffed = bdef(b.def).workers.length === 0; b.crew = []; b.match = false; }
    // first pass: one person each keeps every building running (the colony's most needed first); second pass: full crews
    for (const pass of [1, 2]) for (const b of bs) {
      const d = bdef(b.def); if (!d.workers.length || b.off >= st.round) continue;
      const want = pass === 1 ? 1 : d.workers.length;
      while (b.crew.length < want && pool.length) {
        const open = d.workers.filter((sp, i) => i >= 0).slice();
        for (const id of b.crew) { const i = open.indexOf(st.col[id].spec); if (i >= 0) open.splice(i, 1); }
        let i = pool.findIndex(c => open.indexOf(c.spec) >= 0); if (i < 0) i = 0;
        b.crew.push(pool[i].id); pool.splice(i, 1);
      }
      b.staffed = b.crew.length > 0; b.full = b.crew.length >= d.workers.length; b.match = b.crew.some(id => d.workers.indexOf(st.col[id].spec) >= 0);
    }
    return pool.length;
  }
  CX.staff = staff;
  // what the colony is shortest of comes first
  function scarce(st, b) {
    const d = bdef(b.def), k = Object.keys(d.out)[0] || (d.aether < 0 ? 'aether' : 'other');
    const p = PRIO[k] != null ? PRIO[k] : 5;
    const short = (k === 'o2' || k === 'food' || k === 'energy') ? (st.pot[k] < 6 ? -10 : 0) : 0;
    return p + short;
  }
  function needs(st) {
    const X = D(), n = living(st).length;
    const powerUse = st.b.filter(b => b.staffed && !(b.off >= st.round)).reduce((a, b) => a + bdef(b.def).power, 0) - (st.b.some(b => b.def === 'relay' && b.staffed && !(b.off >= st.round)) ? bdef('relay').saves : 0);
    return { o2: Math.ceil(n / X.burn.o2PerPeople), food: Math.ceil(n / X.burn.foodPerPeople), energy: Math.max(0, powerUse) + Math.ceil(podsLeft(st) / X.burn.podsPerEnergy) };
  }
  CX.needs = needs;
  function outputOf(st, b) {
    const d = bdef(b.def), out = {};
    for (const k of Object.keys(d.out)) {
      let n = d.out[k] + (b.match ? 1 : 0);
      const L = d.likes && d.likes[b.owner], Dl = d.dislikes && d.dislikes[b.owner];
      if (L && L.t === 'prod') n += L.n; if (Dl && Dl.t === 'prod') n += Dl.n;
      if (k === 'metal' && (d.id === 'mine') && st.techs.drones) n++;
      out[k] = Math.max(0, n);
    }
    return out;
  }
  CX.outputOf = outputOf;
  // the production report, worked out before the planet phase's decisions
  function planetStart(st) {
    staff(st);
    const made = { o2: 0, energy: 0, food: 0, metal: 0 }, X = D();
    let aeth = 0;
    for (const b of st.b) {
      if (!running(st, b)) continue;
      const d = bdef(b.def), out = outputOf(st, b);
      for (const k of Object.keys(out)) made[k] = (made[k] || 0) + out[k];
      for (const rel of [d.likes, d.dislikes]) if (rel && rel[b.owner] && rel[b.owner].t === 'stash') st.f[b.owner].stash[rel[b.owner].r] += rel[b.owner].n;
      if (d.holds) { if (b.held < d.holds && st.aether > 0) { b.held++; aeth--; } }
      else if (d.aether) { aeth += d.aether; if (d.aether > 0 && b.owner) st.f[b.owner].aetherMade += d.aether; }
      if (d.hubPoints && b.owner) addTrack(st, b.owner, home(b.owner), d.hubPoints, 'Command Hub');
    }
    if (st.techs.nodes) made.energy += 1;
    if (st.techs.core && !gone(st)) aeth -= 2;
    aeth -= Math.min(gone(st) ? X.aether.planetDrain || 0 : X.aether.aiDrain, Math.max(0, st.aether + aeth)); // the AI drinks: the gauge sinks a little each night (once it is gone, the planet heals a little by itself)
    for (const k of Object.keys(made)) st.pot[k] = (st.pot[k] || 0) + made[k];
    const need = needs(st);
    st.plan = { made, need, aeth, stage: 'energy', short: {} };
    fx(st, { fx: 'planet', made, need });
    for (const k of ['o2', 'food', 'energy']) { st.pot[k] -= need[k]; if (st.pot[k] < 0) { st.plan.short[k] = -st.pot[k]; st.pot[k] = 0; st.stats.shortages[k]++; } }
    log(st, 'planet', `The colony makes ${made.o2} O₂, ${made.energy} energy, ${made.food} food and ${made.metal} metal, and uses ${need.o2} O₂, ${need.energy} energy, ${need.food} food.`);
    void X;
  }
  // two highest burners of a resource: who uses the most
  function burners(st, k) {
    const use = f => k === 'energy' ? st.b.filter(b => b.owner === f && b.staffed).reduce((a, b) => a + bdef(b.def).power, 0) + podsOf(st, f).length / D().burn.podsPerEnergy : awake(st, f).length;
    return st.order.slice().sort((a, b) => use(b) - use(a)).slice(0, 2);
  }
  CX.burners = burners;
  function planetGo(st) {
    const P = st.plan;
    if (P.stage === 'energy') {
      if (P.short.energy && st.czars.energy) { st.step = { k: 'cut', what: 'energy', who: st.czars.energy, cands: burners(st, 'energy'), n: P.short.energy }; P.stage = 'food'; return; }
      P.stage = 'food';
    }
    if (P.stage === 'food') {
      if (P.short.food && st.czars.food) { st.step = { k: 'cut', what: 'food', who: st.czars.food, cands: burners(st, 'food'), n: P.short.food }; P.stage = 'o2'; return; }
      P.stage = 'o2';
    }
    if (P.stage === 'o2') {
      if (P.short.o2) {
        let n = P.short.o2;
        for (const f of st.order) while (n > 0 && st.f[f].stash.o2 > 0) { st.f[f].stash.o2--; n--; }
        const hit = shuffle(st, living(st).filter(c => c.state === 'home'));
        log(st, 'short', `The air runs thin: ${P.short.o2} O₂ short.${n < P.short.o2 ? ' The stashes cover some of it.' : ''}`, { big: true });
        for (let i = 0; i < Math.ceil(n / 2) && i < hit.length; i++) hurt(st, hit[i].id, 'the air shortage');
        fx(st, { fx: 'short', r: 'o2' });
      }
      P.stage = 'aether';
    }
    if (P.stage === 'aether') {
      const before = st.aether; addAether(st, P.aeth, null);
      if (st.aether < before) addTrack(st, 'verdant', 'planet', D().traits.verdant.onAetherFall, 'the Aether fell');
      const every = D().aether.every, crossed = Math.floor(st.aether / every);
      if (P.aeth) log(st, 'aether', `The Aether ${P.aeth > 0 ? 'rises' : 'falls'} to ${st.aether}.`);
      P.attacks = Math.max(0, crossed - st.struck); st.struck = Math.max(st.struck, crossed);
      if (CX.hooks && CX.hooks.noStrikes && CX.hooks.noStrikes(st)) P.attacks = 0;
      P.stage = 'strike';
    }
    if (P.stage === 'strike') {
      if (P.attacks > 0) {
        P.attacks--; st.stats.attacks++; st.struckThisRound = true;
        const a = pick(st, D().attacks);
        P.attack = a.id;
        fx(st, { fx: 'attack', id: a.id });
        log(st, 'attack', `The Aether passed ${st.struck * D().aether.every}: ${a.name}. ${a.text}`, { big: true });
        if (st.czars.rep) { st.step = { k: 'strike', who: st.czars.rep, attack: a.id }; return; }
        strike(st, a.id, pick(st, FACS));
        return 'stay';
      }
      if (st.struck === 0 || !P.hadAttack) st.clean.rep = true;
      P.stage = 'done';
    }
    st.plan = null;
    return 'next';
  }
  function strike(st, id, f) {
    const a = D().attacks.find(x => x.id === id), done = [];
    st.plan && (st.plan.hadAttack = true);
    let h = a.hurt || 0; const blocked = Math.min(h, st.shield); h -= blocked; st.shield -= blocked;
    if (blocked) done.push(`the defenses turn ${blocked} aside`);
    const ppl = shuffle(st, awake(st, f).filter(c => c.state === 'home' || c.state === 'hurt'));
    for (let i = 0; i < h && i < ppl.length; i++) hurt(st, ppl[i].id, a.name);
    if (a.shut) { const bs = st.b.filter(b => b.owner === f && !bdef(b.def).fixed).slice(0, a.shut); for (const b of bs) b.off = st.round + 1; if (bs.length) done.push(`${bs.map(b => bdef(b.def).name).join(' and ')} dark next round`); }
    if (a.stash) { let n = a.stash; for (const k of ['food', 'energy', 'metal', 'o2']) while (n > 0 && st.f[f].stash[k] > 0) { st.f[f].stash[k]--; n--; } done.push('stores lost'); }
    log(st, 'strike', `${a.name} hits ${fname(f)}${h ? `: ${h} hurt` : ''}${done.length ? '; ' + done.join('; ') : ''}.`, { fac: f, big: true });
    fx(st, { fx: 'strike', id, fac: f });
  }
  function cut(st, what, f, n) {
    const S = st.f[f].stash; let left = n;
    const paid = Math.min(S[what], left); S[what] -= paid; left -= paid;
    const parts = [];
    if (paid) parts.push(`${fname(f)}'s stash covers ${paid}`);
    if (left > 0 && what === 'energy') {
      let pods = CX.hooks && CX.hooks.podsFirst && CX.hooks.podsFirst(st, f) ? podsOf(st, f).slice(0, left) : [];
      for (const c of pods) { c.state = 'lost'; left--; st.stats.killed++; }
      if (pods.length) parts.push(`${pods.length} of their sleeping pod${pods.length > 1 ? 's go' : ' goes'} dark for good`);
      const bs = st.b.filter(b => b.owner === f && !bdef(b.def).fixed && b.staffed).sort((a, b) => bdef(b.def).power - bdef(a.def).power).slice(0, Math.max(0, left));
      for (const b of bs) b.off = st.round + 1;
      if (bs.length) parts.push(`${bs.map(b => bdef(b.def).name).join(', ')} shut down next round`);
      else if (left > 0) { const pd = podsOf(st, f).slice(0, left); for (const c of pd) { c.state = 'lost'; st.stats.killed++; } if (pd.length) parts.push(`${pd.length} pod${pd.length > 1 ? 's' : ''} lost`); }
    }
    if (left > 0 && what === 'food') {
      const ppl = shuffle(st, awake(st, f).filter(c => c.state === 'home'));
      const k = Math.ceil(left / 2);
      for (let i = 0; i < k && i < ppl.length; i++) hurt(st, ppl[i].id, 'the hunger');
      parts.push(`${Math.min(k, ppl.length)} go hungry and are hurt`);
    }
    log(st, 'cut', `${what === 'energy' ? 'Power' : 'Food'} shortage (${n} short). The ${what === 'energy' ? 'Energy' : 'Food'} Czar (${fname(st.czars[what])}) makes ${fname(f)} pay: ${parts.join('; ') || 'nothing more'}.`, { fac: f, big: true });
    fx(st, { fx: 'short', r: what, fac: f });
    st.barred[what] = st.czars[what]; // no second term after a crisis
  }

  // ---------- the end ----------
  function finish(st, why) {
    st.over = true; st.step = null; st.end = st.end || why;
    if (CX.hooks && CX.hooks.finish) CX.hooks.finish(st);
    const s = standings(st);
    if (!st.winnerSet) st.winner = s[0].fac;
    st.final = s;
    log(st, 'end', st.winnerText || `${fname(st.winner)} lead the colony.`, { big: true });
  }
  CX.finish = finish;

  // ---------- decisions ----------
  // every legal action for the step (assign returns [] and is checked by canAssign)
  CX.choices = function (st) {
    const s = st.step; if (!s) return [];
    if (CX.hooks && CX.hooks.choices) { const c = CX.hooks.choices(st, s); if (c) return c; }
    switch (s.k) {
      case 'admin': return s.options.map(m => ({ type: 'announce', mission: m }));
      case 'president': return st.offer.filter(i => i !== st.aiPick).map(m => ({ type: 'back', mission: m })).concat([{ type: 'back', mission: null }]);
      case 'pitboss': return null; // a set of up to four: checked by canAttempt
      case 'assign': return null;
      case 'hurt': return s.cands.map(id => ({ type: 'hurt', col: id }));
      case 'build': { const out = [{ type: 'build', def: null }]; for (const b of buildable(st)) for (const f of FACS) out.push({ type: 'build', def: b.id, owner: f }); return out; }
      case 'approve': return [{ type: 'approve', ok: true }, { type: 'approve', ok: false }];
      case 'share': { const out = []; for (let n = 0; n <= s.max; n += 4) out.push({ type: 'share', n }); return out; }
      case 'cut': return s.cands.map(f => ({ type: 'cut', fac: f }));
      case 'strike': return FACS.map(f => ({ type: 'strike', fac: f }));
    }
    return [];
  };
  CX.canAttempt = function (st, list) {
    if (!Array.isArray(list) || !list.length) return { ok: false, why: ['pick at least one'] };
    if (list.length > D().game.maxMissions) return { ok: false, why: [`at most ${D().game.maxMissions}`] };
    if (new Set(list).size !== list.length || list.some(i => st.offer.indexOf(i) < 0)) return { ok: false, why: ['not a posted mission'] };
    if (st.pbForce && list.indexOf(st.pbForce) < 0) return { ok: false, why: [`${mname(st, st.pbForce)} must be attempted (you obeyed the AI)`] };
    if (st.pbForbid && list.indexOf(st.pbForbid) >= 0) return { ok: false, why: [`you told the AI you would leave ${mname(st, st.pbForbid)} alone`] };
    return { ok: true, why: [] };
  };
  // who may go where: your own ready people, to attempted missions you are not locked out of
  CX.lockedOut = function (st, f, iid) { const d = mdef(st.missions[iid].def); return d.lock && st.f[f].track[d.lock.track] < d.lock.min ? d.lock : null; };
  CX.canAssign = function (st, f, plan) {
    const why = [];
    if (!plan || typeof plan !== 'object') return { ok: false, why: ['no plan'] };
    const ok = ready(st, f).map(c => c.id);
    for (const id of Object.keys(plan)) {
      const iid = plan[id];
      if (ok.indexOf(id) < 0) why.push(`${st.col[id] ? st.col[id].name : id} can't go`);
      else if (st.attempt.indexOf(iid) < 0) why.push('that mission is not attempted');
      else if (CX.lockedOut(st, f, iid)) why.push(`${mname(st, iid)} needs ${CX.lockedOut(st, f, iid).min} ${D().tracks[CX.lockedOut(st, f, iid).track].name}`);
    }
    return { ok: !why.length, why };
  };

  function doAct(st, who, a) {
    const s = st.step;
    if (!s || s.who !== who) { st.lastRefused = { a, why: ['not your step'] }; return; }
    if (CX.hooks && CX.hooks.act) { const r = CX.hooks.act(st, who, a, s); if (r === 'done') { st.steps++; st.step = null; if (st.phaseAfter) { st.phase = st.phaseAfter; st.phaseAfter = null; } next(st); return; } if (r === 'refused') return; }
    const legal = CX.choices(st);
    if (legal && !legal.some(c => JSON.stringify(c) === JSON.stringify(a))) { st.lastRefused = { a, why: ['not a choice now'] }; return; }
    st.steps++;
    switch (s.k) {
      case 'admin':
        st.aiPick = a.mission; st.step = null; st.phase = 'president';
        log(st, 'admin', `The AI recommends ${mname(st, a.mission)} (announced by ${fname(who)}, the AI Systems Admin). Joining it pleases the AI.`, { fac: who, big: true });
        fx(st, { fx: 'pick', by: 'ai', iid: a.mission });
        break;
      case 'president':
        st.presPick = a.mission; st.step = null; st.phase = 'pitboss';
        log(st, 'president', a.mission ? `The President (${fname(who)}) backs ${mname(st, a.mission)}.` : `The President (${fname(who)}) backs no mission.`, { fac: who });
        if (a.mission) fx(st, { fx: 'pick', by: 'president', iid: a.mission });
        break;
      case 'pitboss': {
        const c = CX.canAttempt(st, a.missions); if (a.type !== 'attempt' || !c.ok) { st.steps--; st.lastRefused = { a, why: c.why }; return; }
        st.attempt = a.missions.slice(); st.step = null; st.phase = 'assign';
        const skip = st.offer.filter(i => st.attempt.indexOf(i) < 0);
        log(st, 'pitboss', `The Pit Boss (${fname(who)}) sends crews to ${st.attempt.map(i => mname(st, i)).join(', ')}${skip.length ? `; ${skip.map(i => mname(st, i)).join(', ')} ${skip.length > 1 ? 'wait' : 'waits'}` : ''}.`, { fac: who });
        break;
      }
      case 'assign': {
        const c = CX.canAssign(st, who, a.plan); if (a.type !== 'assign' || !c.ok) { st.steps--; st.lastRefused = { a, why: c.why }; return; }
        st.assigned[who] = Object.assign({}, a.plan);
        for (const id of Object.keys(a.plan)) { st.col[id].state = 'mission'; st.col[id].at = a.plan[id]; st.col[id].away = st.round; }
        st.step = null;
        log(st, 'assign', `${fname(who)} ${Object.keys(a.plan).length ? 'has sent their people out' : 'keeps everyone home'}.`, { fac: who });
        break;
      }
      case 'hurt': hurt(st, a.col, mname(st, s.mission)); st.cur.hurtLeft--; st.step = null; break;
      case 'build':
        st.step = null;
        if (!a.def) { log(st, 'build', `The President (${fname(who)}) builds nothing this round.`, { fac: who }); st.built = 99; st.phase = 'share'; break; }
        if (st.czars.resource && st.czars.resource !== who) { st.step = { k: 'approve', who: st.czars.resource, def: a.def, owner: a.owner, by: who }; break; }
        build(st, a.def, a.owner); st.built++;
        break;
      case 'approve':
        st.step = null;
        if (a.ok) { build(st, s.def, s.owner); st.built++; }
        else { log(st, 'block', `The Resource Czar (${fname(who)}) blocks the ${bdef(s.def).name} for ${fname(s.owner)}. The metal stays in the pot.`, { fac: who, big: true }); st.built = 99; }
        break;
      case 'share':
        st.step = null; st.phase = 'planet';
        if (a.n) { st.pot.food -= a.n; for (const f of FACS) st.f[f].stash.food += a.n / 4; log(st, 'share', `The Food Czar (${fname(who)}) shares out ${a.n} food: ${a.n / 4} to every faction's stash.`, { fac: who }); }
        break;
      case 'cut': st.step = null; cut(st, s.what, a.fac, s.n); break;
      case 'strike': st.step = null; strike(st, s.attack, a.fac); break;
    }
    next(st);
  }
  CX.applyInPlace = function (st, who, a) { st.fx = []; st.lastRefused = null; doAct(st, who, a); return st; };
  CX.apply = function (st, who, a) { return CX.applyInPlace(clone(st), who, a); };
  CX.clone = clone;
})(globalThis);
