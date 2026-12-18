/* CryoNation simulation core. Pure: no window, document, timers, Math.random or Date. Loads as a plain script in a
 * browser, in Node (vm) and in a JS host inside Unity/Godot. All numbers come from globalThis.CN_DATA (data/*.json).
 *
 * State is plain JSON. The only way it changes is CN.apply(state, seat, action) (cn-actions.js), which returns a new
 * state. One action, { type: 'tick' }, advances the world one cycle; everything else is a player decision.
 *
 * This file: the random generator, lookups, the new game, and the cycle (economy, Doctrine Bleed, relations and
 * conflict, stress and the lifecycle, schisms and Derived Constructs, population, colonists of note). ANGEL, worms,
 * the Overbuild and the player's actions live in their own files and hook in through CN.angel / CN.worms / CN.overbuild. */
(function (G) {
  'use strict';
  const CN = G.CN = G.CN || {};
  const D = () => G.CN_DATA;
  CN.VERSION = 1;

  // ---------- random numbers (mulberry32 on st.rng; easy to port: 10 lines of C#) ----------
  function rand(st) {
    let a = (st.rng + 0x6D2B79F5) | 0; st.rng = a;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  // a pure hash to [0,1) for things that must not draw from the game's dice (reading noise, bots)
  function hash01() {
    let h = 0x811c9dc5;
    for (let i = 0; i < arguments.length; i++) {
      const s = String(arguments[i]);
      for (let j = 0; j < s.length; j++) { h ^= s.charCodeAt(j); h = Math.imul(h, 0x01000193) >>> 0; }
      h ^= 0x2c; h = Math.imul(h, 0x01000193) >>> 0;
    }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  const pick = (st, arr) => arr[Math.floor(rand(st) * arr.length)];
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const r2 = x => Math.round(x * 100) / 100;
  CN.rand = rand; CN.hash01 = hash01; CN.clamp = clamp; CN.pick = pick; CN.r2 = r2;

  // ---------- lookups ----------
  const ORDER = ['crown', 'midsole', 'warrens', 'abyss'];
  CN.ORDER = ORDER;
  CN.data = D;
  const pairKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  CN.pairKey = pairKey;
  CN.doc = (st, id) => D().doctrines.list[id] || (st.doctrines && st.doctrines[id]) || null;
  CN.compat = function (st, a, b) {
    if (a === b) return 1;
    const m = D().doctrines.compatibility;
    if (m[a] && m[a][b] != null) return m[a][b];
    const da = st.doctrines[a], db = st.doctrines[b];
    if (da && da.compat[b] != null) return da.compat[b];
    if (db && db.compat[a] != null) return db.compat[a];
    if (da && db) { // two derived constructs: average their parents, plus kin
      let s = 0, n = 0;
      for (const x of da.lineage) for (const y of db.lineage) { s += CN.compat(st, x, y); n++; }
      return clamp(s / n + (da.lineage.some(x => db.lineage.includes(x)) ? 0.2 : 0), -1, 1);
    }
    return 0;
  };
  CN.imm = (st, c) => {
    const d = CN.doc(st, c.doctrine); let v = d.immutability;
    if (c.stage === 2) v += D().worms.rewrite.stageTwoImm;
    return v;
  };
  CN.threshold = (st, c) => CN.doc(st, c.doctrine).schismThreshold;
  CN.fx = (c, k, dflt) => { let v = dflt; for (const p of c.novel) if (p.fx[k] != null) v = (typeof dflt === 'number' && dflt === 1) ? v * p.fx[k] : p.fx[k]; return v; };
  CN.adjacent = function (st, a, b) {
    const k = pairKey(a, b);
    return D().layers.adjacency.some(p => pairKey(p[0], p[1]) === k) || !!st.shafts[k];
  };
  CN.neighbours = st => {
    const out = D().layers.adjacency.map(p => [p[0], p[1]]);
    for (const k of Object.keys(st.shafts)) out.push(k.split('|'));
    return out;
  };
  CN.rel = (st, a, b) => st.rel[pairKey(a, b)];
  CN.addRel = (st, a, b, d) => { const k = pairKey(a, b); st.rel[k] = clamp(st.rel[k] + d, -100, 100); };

  // a line in the player's feed (the narrative ticker). kind: world | angel | schism | worm | overbuild | player | note
  CN.feed = function (st, kind, text, extra) {
    const e = { n: st.nextFeed++, t: st.t, kind, text };
    if (extra) for (const k of Object.keys(extra)) e[k] = extra[k];
    st.feed.push(e);
    if (st.feed.length > 220) st.feed.splice(0, st.feed.length - 220);
    return e;
  };

  // ---------- a new game ----------
  CN.newGame = function (seed, opts) {
    opts = opts || {};
    const L = D().layers, R = D().resources, T = D().tuning;
    seed = (seed >>> 0) || 1;
    const st = {
      v: CN.VERSION, gameSeed: seed, rng: seed, noise: (Math.imul(seed, 2654435761) >>> 0) ^ 0x9e3779b9,
      t: 0, cycles: T.campaign.cycles, over: false, player: opts.noPlayer ? null : 'midsole',
      civs: {}, rel: {}, contact: {}, shafts: {}, pacts: [], conflicts: [], doctrines: {}, notables: [], rewrites: 0,
      schisms: [], feed: [], nextFeed: 1, nextId: 1, relics: {}, encounters: {}, offers: [], fxq: [],
      me: null, angel: null, overbuild: null, hive: null, stats: { conflicts: 0, unprovoked: 0, sovereigns: 0, derived: 0, schismsFired: 0, rewrites: 0, doublewrits: 0, shocks: 0, cleans: 0, collapses: 0, reformations: 0 }
    };
    for (const cd of L.civs) {
      const isP = !!cd.player && !opts.noPlayer;
      const stock = Object.assign({}, isP ? R.playerStartStock : R.startStock);
      st.civs[cd.id] = {
        id: cd.id, layer: cd.layer, name: cd.name, doctrine: cd.doctrine, origDoctrine: cd.doctrine,
        pop: cd.pop, popStart: cd.pop, cap: cd.cap, peak: cd.cap, stock,
        nodes: cd.nodes.map(n => ({ id: n.id, name: n.name, kind: n.kind, out: n.out, surface: !!n.surface, alive: true, bonus: 0 })),
        territories: cd.territories.map(x => ({ id: x.id, name: x.name, lost: false })),
        stage: 1, stageAge: 0, strain: 0, stress: 0, scarcity: 0, scarcityAvg: 0, income: { raw: 0, heat: 0, credit: 0 },
        exposure: {}, drift: null, dose: null, minority: {}, schism: null, resolve: null, residual: [], novel: [], arcs: 0,
        revivalIn: 4 + ((ORDER.indexOf(cd.id) * 3) % T.population.revivalEvery), frozenUntil: 0, coreworm: null,
        trig: { policy: -99, relic: -99, rewrite: -99, sovereign: 0 }, hist: [], output: 1, adoptAt: 0, seizedUntil: 0,
        squeezedUntil: 0, embargoed: false, refugees: 0, collapsedFrom: null, legit: 1
      };
    }
    for (let i = 0; i < ORDER.length; i++) for (let j = i + 1; j < ORDER.length; j++) {
      const a = st.civs[ORDER[i]], b = st.civs[ORDER[j]];
      st.rel[pairKey(a.id, b.id)] = Math.round(T.relations.baselineScale * CN.compat(st, a.doctrine, b.doctrine));
      st.contact[pairKey(a.id, b.id)] = 0;
    }
    for (const r of D().overbuild.relics) st.relics[r.id] = r.holder;
    st.me = { worms: [], cd: {}, survey: {}, holdings: [], reclassify: false, touch: {}, provoke: {}, decisions: [], auth: {}, met: {} };
    if (CN.angel) CN.angel.init(st);
    if (CN.overbuild) CN.overbuild.init(st);
    const H = T.hive;
    st.hive = { at: H.pulseFrom + Math.floor(rand(st) * (H.pulseTo - H.pulseFrom)), fires: rand(st) < H.pulseChance, target: null, until: 0, done: false };
    for (const id of ORDER) st.civs[id].hist.push(CN.position(st, st.civs[id]));
    CN.feed(st, 'note', 'Cycle 0. The stack is quiet. Every layer is in its Seeding: belief fresh from the thaw.');
    return st;
  };

  // lifecycle position as one number: stage + progress through it (1.0 .. 5.99). The UI never sees this directly.
  CN.position = function (st, c) {
    const L = D().tuning.lifecycle, thr = CN.threshold(st, c);
    let f = 0;
    if (c.stage === 1) f = c.stageAge / L.seedingCycles;
    else if (c.stage === 2) f = c.strain / (L.strainAt * thr);
    else if (c.stage === 3) f = (c.strain - L.strainAt * thr) / (thr * (1 - L.strainAt));
    else if (c.stage === 4 && c.schism) f = (st.t - c.schism.start) / c.schism.len;
    else if (c.stage === 5 && c.resolve) f = (st.t - c.resolve.start) / L.resolveCycles;
    return r2(c.stage + clamp(f, 0, 0.99));
  };

  // ---------- economy: production, Depth Tax, Depth Parity, pacts, upkeep, scarcity ----------
  const STAGE_OUT = { 1: 1.1, 2: 1.0, 3: 0.95, 4: 0.75, 5: 0.85 };
  function economy(st) {
    const R = D().resources, ids = ORDER;
    const prod = {}; let total = 0;
    for (const id of ids) {
      const c = st.civs[id], p = { raw: 0, heat: 0, credit: 0 };
      let mult = STAGE_OUT[c.stage] * CN.fx(c, 'outputMult', 1) * (1 + relicBonus(st, id));
      if (c.dose && c.dose.until > st.t) mult *= 1 + c.dose.output;
      if (st.conflicts.some(k => !k.end && (k.a === id || k.b === id))) mult *= 0.85;
      if (c.seizedUntil > st.t) mult *= 0.5;
      if (c.slowdown && c.slowdown > st.t) mult *= 0.85;
      const popF = clamp(c.pop / (c.popStart || c.pop), 0.4, 1.4);
      for (const n of c.nodes) if (n.alive) p[n.kind] += n.out * mult * (0.6 + 0.4 * popF);
      prod[id] = p; total += p.raw + p.heat + p.credit;
    }
    // Depth Tax: hardwired; a share of Layer 3 and 4 output goes to Layer 1
    const tax = { raw: 0, heat: 0, credit: 0 }, taxRate = R.depthTax.rate;
    for (const id of ids) {
      const c = st.civs[id];
      if (R.depthTax.from.indexOf(c.layer) >= 0) for (const k of ['raw', 'heat', 'credit']) { const x = prod[id][k] * taxRate; prod[id][k] -= x; tax[k] += x; }
    }
    const top = ids.find(id => st.civs[id].layer === R.depthTax.to);
    for (const k of ['raw', 'heat', 'credit']) prod[top][k] += tax[k];
    st.taxLast = r2(tax.raw + tax.heat + tax.credit);
    // trade pacts (frozen by an ANGEL embargo on either side)
    const P = R.pact;
    for (const k of st.pacts) {
      const [a, b] = k.split('|'), ca = st.civs[a], cb = st.civs[b];
      if (CN.angel.rung(st, a) >= 2 || CN.angel.rung(st, b) >= 2) continue;
      const give = (from, to) => {
        const f = prod[from.id]; let best = 'raw';
        for (const r of ['raw', 'heat', 'credit']) if (f[r] - need(from, r) > f[best] - need(from, best)) best = r;
        const amt = Math.min(P.flow, Math.max(0, f[best] * 0.5)); f[best] -= amt; prod[to.id][best] += amt;
      };
      give(ca, cb); give(cb, ca);
      const merchant = ca.doctrine === 'mercantile' || ca.id === st.player ? ca : cb.doctrine === 'mercantile' || cb.id === st.player ? cb : null;
      if (merchant) prod[merchant.id].credit += P.flow * P.margin;
      st.contact[k] = Math.max(st.contact[k], P.contact);
    }
    // surface holdings bought by the player
    for (const h of st.me.holdings) {
      const c = st.civs[h.civ], n = c.nodes.find(x => x.id === h.node);
      if (n && n.alive && st.player) { const amt = n.out * h.share; prod[h.civ][n.kind] -= amt; prod[st.player][n.kind] += amt; }
    }
    // Depth Parity Mandate (ANGEL rule): at least the floor share of all throughput must reach Layer 4
    CN.angel.parity(st, prod, total);
    // squeezes and embargoes by the player
    for (const id of ids) {
      const c = st.civs[id];
      if (c.squeezedUntil > st.t) prod[id].heat *= 0.9;
      if (c.embargoed) prod[id].heat *= 0.88;
      if (c.raided && c.raided > st.t) prod[id].heat *= 0.9;
    }
    // upkeep and scarcity
    for (const id of ids) {
      const c = st.civs[id], p = prod[id];
      c.income = { raw: r2(p.raw), heat: r2(p.heat), credit: r2(p.credit) };
      const hn = need(c, 'heat'), rn = need(c, 'raw');
      c.stock.heat += p.heat - hn; c.stock.raw += p.raw - rn; c.stock.credit += p.credit;
      let sc = 0;
      if (c.stock.heat < 0) { sc = clamp(-c.stock.heat / hn, 0, 1); c.stock.heat = 0; }
      else sc = clamp((hn - p.heat) / hn, 0, 1) * 0.35; // drawing down stores: felt, but softer
      if (c.stock.raw < 0) { sc += clamp(-c.stock.raw / Math.max(1, rn), 0, 1) * 0.2; c.stock.raw = 0; }
      const capS = D().resources.stockCapCycles;
      c.stock.heat = Math.min(c.stock.heat, hn * capS); c.stock.raw = Math.min(c.stock.raw, Math.max(30, rn * capS * 3));
      c.stock.credit = Math.max(0, Math.min(c.stock.credit, 400));
      for (const k of ['raw', 'heat', 'credit']) c.stock[k] = r2(c.stock[k]);
      c.scarcity = r2(clamp(sc, 0, 1));
      c.scarcityAvg = r2(c.scarcityAvg * 0.85 + c.scarcity * 0.15);
    }
  }
  function need(c, k) {
    const U = D().resources.upkeep;
    if (k === 'heat') return c.pop * U.heatPerPop * CN.fx(c, 'heatNeedMult', 1);
    if (k === 'raw') return c.pop * U.rawPerPop;
    return 0;
  }
  CN.need = need;
  function relicBonus(st, id) {
    let b = 0;
    for (const r of D().overbuild.relics) if (st.relics[r.id] === id) b += r.bonus;
    return b;
  }
  CN.relicBonus = relicBonus;

  // ---------- Doctrine Bleed: always on. There is no flag, no action and no rule that skips this. ----------
  function bleed(st) {
    const B = D().tuning.bleed;
    let moved = 0;
    for (const [a, b] of CN.neighbours(st)) {
      const ca = st.civs[a], cb = st.civs[b];
      const ia = CN.doc(st, ca.doctrine).immutability, ib = CN.doc(st, cb.doctrine).immutability;
      if (ia === ib) continue;
      const hi = ia > ib ? ca : cb, lo = ia > ib ? cb : ca;
      const k = pairKey(a, b), contact = 1 + st.contact[k];
      const amt = B.rate * Math.abs(ia - ib) / 10 * contact * CN.fx(lo, 'bleedMult', 1);
      lo.exposure[hi.doctrine] = r2((lo.exposure[hi.doctrine] || 0) + amt);
      moved += amt;
    }
    st.bleedLast = r2(moved);
    return moved;
  }
  CN.bleed = bleed;

  // ---------- relations and conflict ----------
  function relations(st) {
    const T = D().tuning.relations;
    for (let i = 0; i < ORDER.length; i++) for (let j = i + 1; j < ORDER.length; j++) {
      const a = st.civs[ORDER[i]], b = st.civs[ORDER[j]], k = pairKey(a.id, b.id);
      const base = T.baselineScale * CN.compat(st, a.doctrine, b.doctrine);
      let d = (base - st.rel[k]) * T.drift;
      const adj = CN.adjacent(st, a.id, b.id);
      // the Crown taxes the deep layers: their scarcity is the Crown's fault, as they see it
      for (const [top, low] of [[a, b], [b, a]]) if (top.layer === 1 && low.layer >= 3) d -= T.taxGrievance * low.scarcity;
      if (adj) {
        for (const x of [a, b]) {
          if (x.stage === 3) d -= T.strainIncidents;
          if (x.stage === 4) d -= T.schismSpill;
        }
        const inc = -CN.compat(st, a.doctrine, b.doctrine);
        if (inc > 0) d -= T.incompatContact * inc * (1 + st.contact[k]);
      }
      if (st.pacts.indexOf(k) >= 0) d += T.pactBonus;
      for (const x of [a, b]) if (x.novel.some(p => p.fx.grudge) && x.lastRewriter === (x === a ? b.id : a.id)) d -= 1;
      st.rel[k] = r2(clamp(st.rel[k] + d, -100, 100));
      st.contact[k] = r2(Math.max(0, st.contact[k] * 0.92));
      if (st.shafts[k]) st.contact[k] = Math.max(st.contact[k], st.shafts[k]);
    }
  }

  function conflicts(st) {
    const T = D().tuning.relations;
    // ongoing: exhaustion, casualties, and the end
    for (const k of st.conflicts) {
      if (k.end) continue;
      const a = st.civs[k.a], b = st.civs[k.b];
      CN.addRel(st, k.a, k.b, T.exhaustion);
      for (const x of [a, b]) x.pop = r2(x.pop * (1 - D().tuning.population.conflictLoss));
      if (CN.rel(st, k.a, k.b) >= T.peaceAt) {
        k.end = st.t; CN.feed(st, 'world', `${a.name} and ${b.name} stand down after ${st.t - k.start} cycles.`, { civ: k.a, civ2: k.b });
      } else if ((st.t - k.start) % D().angel.ladder.conflictEscalateEvery === 0) {
        CN.angel.escalate(st, k.aggressor, 'conflict with ' + (k.aggressor === k.a ? b.name : a.name));
      }
    }
    // new ones: any two layers that touch, plus the Crown, which reaches every layer it rules
    for (let i = 0; i < ORDER.length; i++) for (let j = i + 1; j < ORDER.length; j++) {
      const a = st.civs[ORDER[i]], b = st.civs[ORDER[j]];
      if (!CN.adjacent(st, a.id, b.id) && a.layer !== 1) continue;
      if (st.conflicts.some(k => !k.end && pairKey(k.a, k.b) === pairKey(a.id, b.id))) continue;
      if (CN.rel(st, a.id, b.id) > T.conflictAt) continue;
      const agg = x => CN.doc(st, x.doctrine).aggression * (x.stage >= 3 ? 1.4 : 1) * (x.scarcity > 0.3 ? 1.3 : 1);
      // the player's civ never starts a war on its own: it can be attacked
      const ga = a.id === st.player ? 0 : agg(a), gb = b.id === st.player ? 0 : agg(b);
      const aggressor = ga >= gb ? a : b;
      if (rand(st) >= T.conflictChance * Math.max(ga, gb)) continue;
      startConflict(st, aggressor.id, aggressor === a ? b.id : a.id);
    }
  }
  function startConflict(st, ag, other, cause) {
    const a = st.civs[ag], b = st.civs[other], recent = 12;
    const touched = st.player && ((st.me.provoke[ag] || -99) > st.t - recent || (st.me.provoke[other] || -99) > st.t - recent);
    const kind = a.layer === 1 ? 'enforcement' : b.layer === 1 ? 'uprising' : a.layer === 4 || b.layer === 4 ? 'raids' : 'border clashes';
    const k = { id: st.nextId++, a: ag, b: other, aggressor: ag, start: st.t, end: null, kind, cause: cause || 'grievance', instigated: !!touched, playerInvolved: ag === st.player || other === st.player };
    st.conflicts.push(k); st.stats.conflicts++;
    if (!k.instigated && !k.playerInvolved) st.stats.unprovoked++;
    if (st.stats.firstConflict == null) st.stats.firstConflict = st.t;
    const txt = { enforcement: `${a.name} sends enforcers down into ${b.name}.`, uprising: `${a.name} rises against ${b.name}.`, raids: `${a.name} raids ${b.name}.`, 'border clashes': `Clashes on the stair between ${a.name} and ${b.name}.` }[kind];
    if (CN.angel.delayConflictNews(st, k, txt)) return k;
    CN.feed(st, 'world', txt, { civ: ag, civ2: other, big: true });
    st.fxq.push({ fx: 'conflict', a: ag, b: other });
    return k;
  }
  CN.startConflict = startConflict;

  // ---------- NPC civilizations: simple, readable motives ----------
  function npcs(st) {
    const N = D().tuning.npc, crown = st.civs.crown, war = st.civs.warrens, aby = st.civs.abyss;
    // the Crown rewrites agitators in the deep layers once they strain (individual Barrowworm, its own authority)
    if (st.player !== 'crown' && st.t % N.crownBarrowEvery === 0) {
      for (const tgt of [war, aby]) {
        if (tgt.id === st.player || tgt.stage < 3 || rand(st) >= N.crownBarrowChance) continue;
        const out = CN.worms.rewrite(st, tgt.id, crown.doctrine, 'crown', 1, 'barrow');
        tgt.trig.rewrite = st.t; tgt.lastRewriter = 'crown';
        if (out === 'shock') CN.addRel(st, 'crown', tgt.id, -6);
        break;
      }
    }
    // the Warrens slow the shifts when they are hungry; the Crown counts it as theft
    if (war.id !== st.player && war.scarcity > N.warrensSlowdownScarcity && war.stage >= 2 && rand(st) < 0.12) {
      war.slowdown = st.t + 3; CN.addRel(st, 'crown', 'warrens', -5);
      CN.feed(st, 'world', 'Shifts in the Warrens slow to a walk. The Crown calls it theft.', { civ: 'warrens' });
    }
    // the Abyss takes what it can reach when it is starving
    if (aby.id !== st.player && aby.scarcity > N.abyssRaidScarcity && rand(st) < 0.15) {
      const vic = rand(st) < 0.75 ? war : st.civs.midsole;
      if (CN.adjacent(st, 'abyss', vic.id) || vic.id === 'warrens') {
        const take = Math.min(8, vic.stock.heat); vic.stock.heat = r2(vic.stock.heat - take); aby.stock.heat = r2(aby.stock.heat + take);
        vic.raided = st.t + 2; CN.addRel(st, 'abyss', vic.id, -D().tuning.relations.starvingRaid * 10);
        CN.feed(st, 'world', `Something comes up the brine stair and takes ${Math.round(take)} heat from ${vic.name}.`, { civ: 'abyss', civ2: vic.id });
      }
    }
    // people cross layers in a schism or a famine. Crossing is a capital offence under the Crown's doctrine.
    for (const id of ORDER) {
      const c = st.civs[id];
      if ((c.stage === 4 || c.scarcity > 0.45) && rand(st) < 0.25) {
        const up = ORDER.find(x => st.civs[x].layer === c.layer - 1), down = ORDER.find(x => st.civs[x].layer === c.layer + 1);
        const to = up && (rand(st) < 0.6 || !down) ? up : down;
        if (!to) continue;
        const n = r2(c.pop * 0.015); c.pop = r2(c.pop - n); const dest = st.civs[to];
        dest.pop = r2(dest.pop + n); dest.refugees = r2(dest.refugees + n);
        const k = pairKey(id, to); st.contact[k] = r2(st.contact[k] + 0.3);
        if (dest.layer === 1 || CN.doc(st, dest.doctrine).name === 'The Sealing') CN.addRel(st, id, to, -D().tuning.relations.crossingPenalty * 3);
        else if (dest.novel.some(p => p.fx.welcomes)) CN.addRel(st, id, to, 2);
        else CN.addRel(st, id, to, -D().tuning.relations.crossingPenalty);
      }
    }
  }

  // ---------- stress, the lifecycle, schisms ----------
  function stressOf(st, c) {
    const S = D().tuning.stress, d = CN.doc(st, c.doctrine);
    let s = 0; const parts = {};
    parts.scarcity = S.scarcity * c.scarcity * d.scarcitySensitivity * CN.fx(c, 'scarcityMult', 1);
    let contact = 0, contra = 0;
    for (const [a, b] of CN.neighbours(st)) {
      if (a !== c.id && b !== c.id) continue;
      const o = st.civs[a === c.id ? b : a], inc = -CN.compat(st, c.doctrine, o.doctrine);
      if (inc > 0) contact += inc * (1 + st.contact[pairKey(a, b)]);
    }
    for (const doc of Object.keys(c.exposure)) {
      const cp = CN.compat(st, c.doctrine, doc);
      if (cp < 0) contra += c.exposure[doc] * -cp * D().tuning.bleed.contradiction * 0.02;
    }
    parts.contact = S.contact * contact + contra * CN.fx(c, 'bleedMult', 1);
    parts.policy = c.trig.policy > st.t - 8 ? S.policy : 0;
    parts.relic = c.trig.relic > st.t - D().tuning.hive.cycles ? S.relic : 0;
    parts.conflict = st.conflicts.some(k => !k.end && (k.a === c.id || k.b === c.id)) ? S.conflict : 0;
    parts.refugees = Math.min(2, c.refugees / Math.max(1, c.pop) * 30) * S.refugees * (c.novel.some(p => p.fx.welcomes) ? 0 : 1);
    parts.sovereign = st.notables.some(n => n.kind === 'sovereign' && n.civ === c.id && n.alive) ? S.sovereign : 0;
    parts.residual = c.residual.length * S.residualSect;
    parts.shock = st.notables.filter(n => n.kind === 'shock' && n.civ === c.id && n.alive).length * S.doctrineShock * 0.5;
    for (const k of Object.keys(parts)) s += parts[k];
    s += (rand(st) - 0.5) * 2 * S.noise;
    if (c.dose && c.dose.until > st.t) { s += c.dose.stress; c.dose.held = r2((c.dose.held || 0) + (-c.dose.stress) * c.dose.rebound); }
    c.refugees = r2(c.refugees * 0.8);
    c.stressParts = {}; for (const k of Object.keys(parts)) c.stressParts[k] = r2(parts[k]);
    return s;
  }

  function lifecycle(st, c) {
    const L = D().tuning.lifecycle, S = D().tuning.stress, d = CN.doc(st, c.doctrine);
    c.stageAge++;
    c.stress = r2(stressOf(st, c));
    if (d.drifts) return nullDrift(st, c);
    let gain = c.stress - S.recovery * CN.fx(c, 'recoveryMult', 1);
    if (c.stage === 1) gain *= 0.25;
    if (c.stage === 2) gain *= L.consolidationGain;
    gain *= CN.fx(c, 'strainMult', 1);
    if (c.stage <= 3) c.strain = r2(Math.max(0, c.strain + gain));
    // a dose wearing off gives back part of what it held down
    if (c.dose && c.dose.until === st.t) { c.strain = r2(c.strain + (c.dose.held || 0)); c.dose = null; }
    const thr = CN.threshold(st, c);
    if (c.stage === 1 && c.stageAge >= L.seedingCycles) setStage(st, c, 2);
    else if (c.stage === 2 && c.strain >= L.strainAt * thr) setStage(st, c, 3);
    else if (c.stage === 3 && c.strain >= thr) fracture(st, c);
    else if (c.stage === 4) schismStep(st, c);
    else if (c.stage === 5) resolveStep(st, c);
    // the Crown's Tithe: legitimacy rests on the offering. When the offering fails, the priests do.
    if (c.doctrine === 'tithe' && c.layer === 1) {
      c.legit = r2(clamp(c.legit + (st.taxLast > 30 ? 0.01 : -0.03) - (c.lostTerritory ? 0.02 : 0), 0, 1));
      if (c.legit < 0.5 && c.stage === 3) c.strain = r2(c.strain + 1.5);
    }
  }
  function setStage(st, c, n) {
    c.stage = n; c.stageAge = 0;
    const names = ['', 'Seeding', 'Consolidation', 'Strain', 'Fracture', 'Collapse or Reformation'];
    st.fxq.push({ fx: 'stage', civ: c.id, stage: n });
    if (c.id === st.player) CN.feed(st, 'world', `Your own people enter ${names[n]}.`, { civ: c.id });
  }
  CN.STAGES = ['', 'Seeding', 'Consolidation', 'Strain', 'Fracture', 'Collapse or Reformation'];

  // Null Doctrine drifts toward whatever doctrine reaches it most (bible: easiest to program, least predictable)
  function nullDrift(st, c) {
    const B = D().tuning.bleed;
    let best = null, bv = 0, total = 0;
    for (const k of Object.keys(c.exposure)) if (k !== 'null' && CN.doc(st, k) && !CN.doc(st, k).drifts) { total += c.exposure[k]; if (c.exposure[k] > bv) { bv = c.exposure[k]; best = k; } }
    bv = total; // everything that bled in counts; it settles on the loudest creed
    c.drift = best ? { to: best, amount: r2(bv) } : null;
    c.strain = r2(Math.max(0, c.strain + c.stress - 1)); // Null carries hardship but has nothing to fracture
    if (c.stage === 1 && c.stageAge >= D().tuning.lifecycle.seedingCycles) setStage(st, c, 2);
    if (!c.adoptAt) c.adoptAt = r2(B.nullAdoptAt * (0.75 + rand(st) * 0.7));
    if (best && bv >= c.adoptAt) {
      const from = c.doctrine; c.doctrine = best; c.exposure = {}; c.drift = null; c.strain = 0; setStage(st, c, 1);
      st.stats.nullAdopted = st.t;
      CN.feed(st, 'schism', `${c.name} has stopped being blank. It believes ${CN.doc(st, best).name} now. Nobody installed it.`, { civ: c.id, big: true });
      st.fxq.push({ fx: 'adopt', civ: c.id, from, to: best });
    }
  }

  function triggersOf(st, c) {
    const t = [];
    if (c.scarcityAvg > 0.12) t.push('scarcity');
    if (c.trig.policy > st.t - 12) t.push('policy');
    if (st.notables.some(n => n.kind === 'sovereign' && n.civ === c.id && n.alive)) t.push('sovereign');
    if (c.trig.relic > st.t - D().tuning.hive.cycles) t.push('relic');
    if (c.trig.rewrite > st.t - 12) t.push('rewrite');
    if (!t.length) t.push('natural');
    return t;
  }
  function leaningOf(st, c) {
    let best = null, bv = 4;
    for (const k of Object.keys(c.exposure)) if (k !== c.doctrine && c.exposure[k] > bv && CN.doc(st, k) && !CN.doc(st, k).drifts) { bv = c.exposure[k]; best = k; }
    for (const k of Object.keys(c.minority)) if (c.minority[k] * 200 > bv) { bv = c.minority[k] * 200; best = k; }
    return best;
  }

  // Stage 4: the schism fires. From here it cannot be stopped: nothing clears c.schism but its own end.
  function fracture(st, c) {
    const L = D().tuning.lifecycle, CD = D().constructs;
    const trig = triggersOf(st, c), lean = leaningOf(st, c);
    let len = L.fractureMinCycles + Math.floor(rand(st) * (L.fractureMaxExtra + 1));
    len = Math.max(5, Math.round(len / Math.pow(L.triggerSpeedup, trig.length - 1)));
    const usedO = st.schisms.map(s => s.orthodoxy.name), usedR = st.schisms.map(s => s.reform.name);
    const fresh = (pool, used) => { const f = pool.filter(x => used.indexOf(x) < 0); return pick(st, f.length ? f : pool); };
    c.schism = {
      id: st.nextId++, civ: c.id, start: st.t, len, triggers: trig, relic: trig.indexOf('relic') >= 0, parent: c.doctrine,
      orthodoxy: { name: fresh(CD.names.orthodoxy, usedO), strength: 10 + rand(st) * 4 },
      reform: { name: fresh(CD.names.reform, usedR), strength: 8 + rand(st) * 4 + (c.strain / CN.threshold(st, c)) * 2, leaning: lean },
      backed: { orthodoxy: 0, reform: 0 }
    };
    setStage(st, c, 4); st.stats.schismsFired++;
    if (st.stats.firstSchism == null) st.stats.firstSchism = st.t;
    const lab = trig.map(x => CD.triggers[x].label).join(', ');
    CN.feed(st, 'schism', `${c.name} has split. ${c.schism.orthodoxy.name} hold the old creed; ${c.schism.reform.name} want ${lean ? 'something closer to ' + CN.doc(st, lean).name : 'a new one'}. Triggers: ${lab}.`, { civ: c.id, big: true });
    st.fxq.push({ fx: 'schism', civ: c.id });
    if (CN.angel) CN.angel.onSchism(st, c);
  }
  function schismStep(st, c) {
    const s = c.schism, A = CN.angel;
    s.orthodoxy.strength += 1 + rand(st) * 1.2 + (1 - Math.min(1, sumExposure(c) / 120)) * 0.8;
    s.reform.strength += 1 + rand(st) * 1.2 + c.scarcity * 2.5 + (s.reform.leaning ? 0.6 : 0) + (s.triggers.indexOf('sovereign') >= 0 ? 0.8 : 0);
    const favor = A.schismFavor(st, c);
    if (favor) s[favor].strength += 0.5;
    s.orthodoxy.strength = r2(s.orthodoxy.strength); s.reform.strength = r2(s.reform.strength);
    if (st.t - s.start >= s.len) {
      const L = D().tuning.lifecycle, d = CN.doc(st, c.doctrine);
      const winner = s.reform.strength >= s.orthodoxy.strength ? 'reform' : 'orthodoxy';
      const gap = Math.abs(s.reform.strength - s.orthodoxy.strength) / (s.reform.strength + s.orthodoxy.strength);
      const pc = clamp(d.collapseBias + L.collapsePerExtraTrigger * (s.triggers.length - 1) + (gap < 0.06 ? 0.1 : 0), 0.02, 0.9);
      const collapse = rand(st) < pc;
      c.resolve = { start: st.t, winner, collapse };
      setStage(st, c, 5);
      const w = s[winner], l = s[winner === 'reform' ? 'orthodoxy' : 'reform'];
      CN.feed(st, 'schism', collapse
        ? `${c.name}: the creed comes apart. ${w.name} are left standing in what remains; ${l.name} go quiet and stay.`
        : `${c.name}: ${w.name} win. ${l.name} go quiet and stay.`, { civ: c.id, big: true });
      st.fxq.push({ fx: collapse ? 'collapse' : 'reform', civ: c.id });
    }
  }
  function sumExposure(c) { let s = 0; for (const k of Object.keys(c.exposure)) s += c.exposure[k]; return s; }

  // Stage 5: a Derived Construct crystallizes (after a Collapse, from the rubble), the loser becomes a Residual Sect
  function resolveStep(st, c) {
    const L = D().tuning.lifecycle, CD = D().constructs, s = c.schism, r = c.resolve;
    if (st.t - r.start < L.resolveCycles) return;
    const parent = s.parent, lean = r.winner === 'reform' ? (s.reform.leaning || null) : null;
    const pd = CN.doc(st, parent), ld = lean ? CN.doc(st, lean) : null;
    const mainTrig = s.triggers.indexOf('sovereign') >= 0 ? 'sovereign' : s.triggers.indexOf('relic') >= 0 ? 'relic' : s.triggers[0];
    const pool = CD.novel[mainTrig] || CD.novel.natural;
    const usedNovel = Object.keys(st.doctrines).map(k => st.doctrines[k].novel[0].id);
    const fresh = pool.filter(p => usedNovel.indexOf(p.id) < 0);
    const novel = pick(st, fresh.length ? fresh : pool);
    const short = CD.shortNames[parent] || (pd.short || pd.name);
    const word = pick(st, CD.names.words);
    const name = pick(st, CD.names.derivedPattern).replace('{parentShort}', short).replace('{word}', word);
    const lineage = [parent].concat(lean && lean !== parent ? [lean] : []);
    const flat = [];
    for (const x of lineage) { const xd = CN.doc(st, x); (xd.lineage || [x]).forEach(y => { if (flat.indexOf(y) < 0) flat.push(y); }); }
    let imm = Math.round(ld ? (pd.immutability + ld.immutability) / 2 : pd.immutability) + (r.collapse ? -1 : 0) + (r.winner === 'orthodoxy' ? 1 : 0);
    imm = clamp(imm, 2, 9);
    const id = 'dc' + (Object.keys(st.doctrines).length + 1);
    const compat = {};
    for (const b of D().doctrines.order) {
      let v = 0; for (const x of flat) v += CN.compat(st, x, b); v /= flat.length;
      if (flat.indexOf(b) >= 0) v += 0.3;
      compat[b] = r2(clamp(v, -1, 1));
    }
    const dc = {
      id, name, short: word, parent, lineage: flat, lineageTag: flat.map(x => CD.shortNames[x] || x).join('/') + (r.collapse ? ' (after Collapse)' : ''),
      vector: ld ? pd.vector + ', bent toward ' + ld.vector.toLowerCase() : pd.vector + ', reformed',
      immutability: imm, schismThreshold: Math.round(52 + imm * 7), collapseBias: r2((pd.collapseBias + (ld ? ld.collapseBias : pd.collapseBias)) / 2),
      aggression: r2((pd.aggression + (ld ? ld.aggression : pd.aggression)) / 2), scarcitySensitivity: pd.scarcitySensitivity,
      color: blend(pd.color, ld ? ld.color : '#e8e2d0'), novel: [novel], born: st.t, civ: c.id, trigger: mainTrig, compat,
      creed: novel.text.split('.')[0] + '.', derived: true
    };
    st.doctrines[id] = dc;
    const loser = r.winner === 'reform' ? s.orthodoxy : s.reform;
    c.residual.push({ name: loser.name, doctrine: r.winner === 'reform' ? parent : (lean || parent), since: st.t, strength: r2(loser.strength), vaultTarget: true });
    c.pop = r2(c.pop * (1 - (r.collapse ? L.collapseLoss : L.reformLoss)));
    if (r.collapse) { c.collapsedFrom = parent; st.stats.collapses++; } else st.stats.reformations++;
    c.doctrine = id; c.novel = [novel]; c.exposure = {}; c.minority = {}; c.strain = r2(CN.threshold(st, c) * L.postArcStrainCarry);
    c.arcs++; st.stats.derived++;
    if (st.stats.firstDerived == null) st.stats.firstDerived = st.t;
    st.schisms.push({ civ: c.id, start: s.start, end: st.t, triggers: s.triggers, winner: r.winner, collapse: r.collapse, orthodoxy: s.orthodoxy, reform: s.reform, derived: id, relic: s.relic });
    c.schism = null; c.resolve = null; setStage(st, c, 1);
    CN.feed(st, 'schism', `A new creed crystallizes in ${c.name}: ${name} (lineage ${dc.lineageTag}). It does something neither parent did: ${novel.name}. ${novel.text}`, { civ: c.id, big: true, derived: id });
    st.fxq.push({ fx: 'derived', civ: c.id, doctrine: id });
    if (CN.angel) CN.angel.onDerived(st, c, dc);
  }
  function blend(a, b) {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const x = p(a), y = p(b);
    return '#' + x.map((v, i) => Math.round(v * 0.6 + y[i] * 0.4).toString(16).padStart(2, '0')).join('');
  }

  // ---------- population: revivals, hunger, the Preservation Ceiling ----------
  function population(st, c) {
    const P = D().tuning.population;
    if (c.scarcity > 0.25) c.pop = r2(c.pop * (1 - P.starveLoss * c.scarcity));
    c.revivalIn--;
    if (c.revivalIn <= 0) {
      c.revivalIn = P.revivalEvery;
      if (c.frozenUntil > st.t || CN.angel.rung(st, c.id) >= 4) {
        CN.feed(st, 'angel', `The revival batch in ${c.name} stays asleep. ANGEL has frozen the thaw.`, { civ: c.id });
      } else {
        const quota = D().layers.civs.find(x => x.id === c.id).thaw === 'quota';
        const fed = c.stock.heat >= P.growthHeatStock && c.scarcity < 0.15;
        const n = r2(Math.min(c.cap - c.pop, c.cap * P.revivalShare * CN.fx(c, 'revivalMult', 1)));
        if ((fed || quota) && n > 0.5) {
          revive(st, c, n, false);
          // ANGEL wakes the labour layer to quota, fed or not. Whether that is care or use is not recorded.
          if (quota && !fed) CN.angel.log(st, null, 'quota_thaw', { target: c.id, woken: n, scarcity: c.scarcity, stance: 'ambiguous', note: 'labour quota met; heat not' });
        }
      }
    }
    CN.angel.preservation(st, c);
  }
  // a revival batch wakes. Its doctrine is embedded at thaw by ANGEL (the Thaw Sequence Protocol), unless a Coreworm
  // is in the cryo-fluid.
  function revive(st, c, n, emergency) {
    c.pop = r2(c.pop + n);
    st.fxq.push({ fx: 'revival', civ: c.id, n, emergency });
    if (c.coreworm && c.coreworm.until >= st.t) { CN.worms.coreHits(st, c, n); c.coreworm = null; }
    else if (!emergency && c.id === st.player) CN.feed(st, 'world', `${Math.round(n)} thousand of your people wake, already believing.`, { civ: c.id });
  }
  CN.revive = revive;

  // ---------- colonists of note: Doublewrits, Doctrine Shock, Sovereigns ----------
  CN.addNotable = function (st, civ, kind, base, target, by) {
    const pool = D().names[civ];
    const last = st.notables.length ? st.notables[st.notables.length - 1].name : null;
    const used = st.notables.map(n => n.name);
    let cands = pool.filter(x => used.indexOf(x) < 0 && x !== last);
    if (!cands.length) cands = pool.filter(x => x !== last);
    const n = { id: st.nextId++, name: pick(st, cands), civ, home: civ, kind, base, target, by, born: st.t, alive: true, surfaced: false, met: false };
    st.notables.push(n);
    return n;
  };
  function notables(st) {
    for (const n of st.notables) {
      if (!n.alive) continue;
      const c = st.civs[n.civ];
      if (n.kind === 'doublewrit' && c.stress > 3 && rand(st) < 0.05) {
        // under stress the second imprint surfaces: the Doublewrit defects to whoever wrote it
        n.surfaced = true;
        if (n.by && n.by !== n.civ && st.civs[n.by]) {
          CN.feed(st, 'world', `${n.name} of ${c.name} walks out of a shift meeting mid-sentence and is next seen in ${st.civs[n.by].name}.`, { civ: n.civ });
          n.civ = n.by; CN.addRel(st, n.home, n.by, -4);
        }
      }
      if (n.kind === 'shock' && rand(st) < 0.06) {
        n.surfaced = true;
        const victim = n.by && st.civs[n.by] ? st.civs[n.by] : c;
        victim.stock.raw = r2(Math.max(0, victim.stock.raw - 6));
        CN.feed(st, 'world', `${n.name}, rewritten badly, wrecks a valve bank in ${victim.name}.`, { civ: victim.id });
        if (n.by && n.by !== n.civ) CN.addRel(st, n.civ, n.by, -3);
      }
      if (n.kind === 'sovereign' && rand(st) < 0.07) {
        // a Sovereign goes where they like. Nobody can stop them: ANGEL will not, and nothing else can.
        const opts = ORDER.filter(x => x !== n.civ && Math.abs(st.civs[x].layer - c.layer) === 1);
        const to = pick(st, opts);
        CN.feed(st, 'world', `People in ${st.civs[to].name} have started repeating something short that nobody installed.`, { civ: to });
        n.civ = to; st.civs[to].strain = r2(st.civs[to].strain + 2);
      }
    }
  }

  // ---------- the cycle ----------
  CN.tick = function (st) {
    if (st.over) return st;
    st.t++; st.fxq = [];
    economy(st);
    bleed(st);
    relations(st);
    npcs(st);
    conflicts(st);
    for (const id of ORDER) lifecycle(st, st.civs[id]);
    for (const id of ORDER) population(st, st.civs[id]);
    notables(st);
    if (CN.worms) CN.worms.tick(st);
    CN.angel.tick(st);
    CN.overbuild.tick(st);
    hive(st);
    if (CN.narrative) CN.narrative.tick(st);
    for (const id of ORDER) { const c = st.civs[id]; c.hist.push(CN.position(st, c)); if (c.hist.length > 8) c.hist.shift(); c.pop = r2(Math.max(0.5, c.pop)); }
    if (st.t >= st.cycles) { st.over = true; CN.feed(st, 'note', 'The session ends. The stack goes on without you.', { big: true }); }
    return st;
  };

  // WildsEngine stub: one dormant Relic Hive in the Abyss pulses once (an unattributable schism pressure)
  function hive(st) {
    const h = st.hive, H = D().tuning.hive;
    if (h.done || !h.fires || st.t < h.at) return;
    h.done = true;
    const cands = ['warrens', 'abyss'].filter(id => id !== st.player);
    const c = st.civs[pick(st, cands)];
    h.target = c.id; c.trig.relic = st.t; c.strain = r2(c.strain + H.strainBoost);
    CN.feed(st, 'world', `A deep hum from below ${c.name}. Some of them say they heard the ground think.`, { civ: c.id });
  }
})(globalThis);
