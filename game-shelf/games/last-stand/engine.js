/* Last Stand: the rules engine. Pure, deterministic, JSON state, no DOM, no timers. Reads every city, race, card,
 * terrain and combo from the content registry (content/core.js and the files that register into it) and never names
 * a city or a race itself.
 *
 * One human seat (seat 0) fights up to three alien seats (one per city). Every round is simultaneous:
 *   1. cards: drawn face up at the start of the round (landings for each alien seat, guerrilla cards, a city event each)
 *   2. place: every seat places its new units in secret: it seals a hash of its plan; when all have sealed, each opens
 *      the plan and the engine checks it against the seal (simHash, as in Iron Fronts)
 *   3. plan: every seat gives every unit its orders the same way (seal, then open)
 *   4. reveal: all orders show at once, everything moves together
 *   5. contact: each alien seat answers what the humans' contact forces it to show (answer): hidden units where humans
 *      walked in, link nodes where humans looked, how it fights in each battle (from its secret trait values), answers to Share intel,
 *      and the Field Guide clues it owes
 *   6. fight: battles one at a time in a fixed order everyone sees, then missions, then the city check and the win check
 *
 * Secrets never in the state (so never in a save or the online room):
 *   - a sealed plan (only its hash is here until it is opened);
 *   - which race each alien seat is (a hash; the human learns it through the Field Guide, and a correct call opens it);
 *   - where each alien seat's link nodes are (hashes; one is opened when the humans find it);
 *   - where a hidden race's units are (a hash per space; a space is opened when the humans walk in or lift the fog).
 * Those live in each alien seat's own vault, on the device that plays that seat (vaultNew / vaultSync, and the bots).
 * The engine never needs a race: every alien act is a public order or declaration that it carries out the same way for
 * any race, and the audit at the end of the war opens every vault and checks that no seat did what its race can't.
 * Steps: place, plan, answer (contact), audit (the end). */
(function (root) {
  'use strict';
  const R = root.LSContent || (typeof require !== 'undefined' ? require('./content/core.js') : null);
  const VERSION = 1;
  const HUMAN = 0;

  // ---------------- small helpers ----------------
  const J = x => JSON.parse(JSON.stringify(x));
  const canon = x => Array.isArray(x) ? '[' + x.map(canon).join(',') + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}' : JSON.stringify(x === undefined ? null : x);
  function simHash(obj, salt) {
    const s = String(salt == null ? '' : salt) + '|' + canon(obj); let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
  }
  // a small integer hash (for bots and for secret-side choices; never the game's dice)
  function ihash() { let h = 2166136261; for (const a of arguments) { const s = String(a); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= 0x9e; h = Math.imul(h, 16777619); } return h >>> 0; }
  // the war's dice: mulberry32 on st.rng
  function rnd(st) { let t = (st.rng = (st.rng + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const d6 = st => 1 + Math.floor(rnd(st) * 6);
  const pick = (st, a) => a[Math.floor(rnd(st) * a.length)];
  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(st) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // a private generator from a key (the deal of races; bot choices)
  function keyRng(key) { let x = ihash(key) | 0; return () => { let t = (x = (x + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const CITY = (st, c) => R.cities[st.cities[c].id];
  const SP = (st, c, x) => st.cities[c].sp[x];
  const T = (st, c, x) => R.TERRAIN[st.cities[c].sp[x].t] || R.TERRAIN.ok;
  const isAlien = o => o != null && o !== HUMAN;
  // a hijacked unit is still a human Technical or Scout (it moves and fights as one), whoever gives its orders
  const UT = u => (u.o === HUMAN || u.hj ? R.UNIT.human : R.UNIT.alien)[u.k];
  const unitsAt = (st, c, x) => st.u.filter(u => u.c === c && u.at === x);
  const humansAt = (st, c, x) => st.u.filter(u => u.c === c && u.at === x && u.o === HUMAN);
  const aliensAt = (st, c, x) => st.u.filter(u => u.c === c && u.at === x && isAlien(u.o));
  const fighting = (st, c) => st.cities[c].status === 'fight';
  const seatCity = (st, s) => st.seats[s].c;
  const cityOfSeat = (st, s) => st.cities[st.seats[s].c];
  const label = (st, c, x) => CITY(st, c).spaces[x].n;
  const sname = (st, c, x) => { const p = CITY(st, c).spaces[x]; return `${p.name} (${p.n})`; };
  function log(st, text, c, kind) { st.log.push({ r: st.round, c: c == null ? null : c, k: kind || 'info', t: text }); if (st.log.length > 400) st.log.splice(0, st.log.length - 400); }
  // effects for the screens: this action's (st.fx) and a rolling numbered log (st.fxl), so a screen that missed some
  // actions (online) can still play everything since the last one it showed
  function fx(st, k, o) { const e = Object.assign({ k, r: st.round }, o || {}); st.fxn = (st.fxn || 0) + 1; e.n = st.fxn; st.fx.push(e); const l = st.fxl || (st.fxl = []); l.push(e); if (l.length > 160) l.splice(0, l.length - 160); }

  // ---------------- the map as it is now: roads, terrain, cuts ----------------
  // who: the side moving (a wall shuts its road for everyone but the seat that built it; undefined: walls shut)
  function edgeOpen(st, c, ei, mode, who) {
    const C = CITY(st, c), e = C.edges[ei], cut = st.cities[c].cut[ei], wl = (st.cities[c].wall || [])[ei];
    if (wl != null && wl !== who) return false;
    if (mode === 'fly') return e.t !== 'tunnel';
    if (cut === 'crater' && mode === 'climb' && e.t !== 'tunnel') return true;
    if (cut) return false;
    if (e.t === 'tunnel') { if (mode !== 'foot' && mode !== 'climb') return false; if (SP(st, c, e.a).t === 'caved' || SP(st, c, e.b).t === 'caved') return false; }
    return true;
  }
  // neighbours of x for a way of moving: 'foot' (ground units: roads and tunnels), 'wheel' (heavy: roads), 'fly'
  function nbrs(st, c, x, mode, who) {
    const C = CITY(st, c), out = [];
    C.edges.forEach((e, i) => { if (e.a !== x && e.b !== x) return; if (!edgeOpen(st, c, i, mode, who)) return; out.push(e.a === x ? e.b : e.a); });
    return out;
  }
  const adjAll = (st, c, x) => { const C = CITY(st, c), out = new Set(); for (const e of C.edges) { if (e.a === x) out.add(e.b); if (e.b === x) out.add(e.a); } return [...out]; };
  const modeOf = u => (UT(u).fly ? 'fly' : u.k === 'h' ? 'wheel' : 'foot');
  // the spaces within n steps (fog, scouts)
  function within(st, c, x, n) { const seen = new Set([x]); let fr = [x]; for (let i = 0; i < n; i++) { const nx = []; for (const y of fr) for (const z of adjAll(st, c, y)) if (!seen.has(z)) { seen.add(z); nx.push(z); } fr = nx; } return [...seen]; }

  // a unit's legal path to `to` (shortest, at most its move): [from, ..., to], or null
  // stops: a space with enemy units (seen at plan time) or a barricade (for aliens) can be the end, never passed through;
  // nobody enters a burning space; a heavy unit ends its move on entering rubble
  function pathFor(st, u, to, info) {
    const c = u.c, from = u.at; if (to === from) return [from];
    if (st.storm && st.storm[c] === st.round && UT(u).fly) return null;
    if (tightOn(st)) return pathTight(st, u, to);
    let mode = modeOf(u); const mv = UT(u).mv, foe = s => (u.o === HUMAN ? aliensAt(st, c, s).length > 0 : humansAt(st, c, s).some(h => !hiddenNow(st, h)));
    const prev = new Map([[from, -1]]); let fr = [from];
    for (let d = 0; d < mv && fr.length; d++) {
      const nx = [];
      for (const x of fr) {
        if (x !== from) { if (foe(x)) continue; if (u.o !== HUMAN && SP(st, c, x).bar > 0) continue; if (UT(u).slow && SP(st, c, x).t === 'rubble' && mode !== 'fly') continue; }
        for (const y of nbrs(st, c, x, mode, u.o)) { if (prev.has(y)) continue; if (!T(st, c, y).enter) continue; prev.set(y, x); nx.push(y); }
      }
      fr = nx; if (prev.has(to)) break;
    }
    if (!prev.has(to)) return null;
    const p = [to]; let x = to; while (prev.get(x) !== -1) { x = prev.get(x); p.unshift(x); } return p;
  }
  // ---------------- Tighter movement (a setup option, off by default: st.opts.tight) ----------------
  // roads cost 1 move, tunnels and bridges (and the ferry) R.TIGHT.cost; a unit can always take one road, tunnel or
  // bridge, even one that costs more than its whole move (so 1-move aliens still use them); and a resistance unit that
  // enters a space next to an alien group stops there. Everything else (walls, cuts, fire, storms, rubble, barricades,
  // foes in the way) is as without it.
  const tightOn = st => !!(st.opts && st.opts.tight);
  const TIGHT = () => R.TIGHT || { cost: { road: 1, tunnel: 2, ferry: 2 }, zoc: true };
  const edgeCost = (st, c, ei) => { if (!tightOn(st)) return 1; const t = CITY(st, c).edges[ei].t; return (TIGHT().cost || {})[t] || 1; };
  // a resistance unit entering x stops there: a space next to (one road or tunnel from) visible aliens
  const zocAt = (st, u, x) => tightOn(st) && TIGHT().zoc !== false && u.o === HUMAN && !u.hj && adjAll(st, u.c, x).some(y => aliensAt(st, u.c, y).length > 0);
  // the cheapest legal path when Tighter movement is on (Dijkstra on move cost; ties: fewest steps, then lowest space)
  function costsTight(st, u) {
    const c = u.c, from = u.at, C = CITY(st, c), mode = modeOf(u), mv = UT(u).mv;
    const foe = s => (u.o === HUMAN ? aliensAt(st, c, s).length > 0 : humansAt(st, c, s).some(h => !hiddenNow(st, h)));
    const cost = new Map([[from, 0]]), steps = new Map([[from, 0]]), prev = new Map([[from, -1]]), done = new Set();
    for (;;) {
      let x = -1; for (const [y, k] of cost) if (!done.has(y) && (x < 0 || k < cost.get(x) || (k === cost.get(x) && (steps.get(y) < steps.get(x) || (steps.get(y) === steps.get(x) && y < x))))) x = y;
      if (x < 0) break; done.add(x);
      if (x !== from) { if (foe(x)) continue; if (u.o !== HUMAN && SP(st, c, x).bar > 0) continue; if (UT(u).slow && SP(st, c, x).t === 'rubble' && mode !== 'fly') continue; if (zocAt(st, u, x)) continue; }
      C.edges.forEach((e, i) => {
        if (e.a !== x && e.b !== x) return; if (!edgeOpen(st, c, i, mode, u.o)) return;
        const y = e.a === x ? e.b : e.a; if (done.has(y) || !T(st, c, y).enter) return;
        let k = cost.get(x) + edgeCost(st, c, i); if (k > mv) { if (x !== from) return; k = mv; }   // one step is always allowed
        const n = steps.get(x) + 1;
        if (!cost.has(y) || k < cost.get(y) || (k === cost.get(y) && n < steps.get(y))) { cost.set(y, k); steps.set(y, n); prev.set(y, x); }
      });
    }
    return { cost, prev };
  }
  function pathTight(st, u, to) {
    const { prev } = costsTight(st, u); if (!prev.has(to)) return null;
    const p = [to]; let x = to; while (prev.get(x) !== -1) { x = prev.get(x); p.unshift(x); } return p;
  }
  // the spaces a unit could reach this round
  function reach(st, u) { if (tightOn(st) && !(st.storm && st.storm[u.c] === st.round && UT(u).fly)) { const { prev } = costsTight(st, u); return [...prev.keys()].filter(x => x !== u.at).sort((a, b) => a - b); } const out = []; const C = CITY(st, u.c); for (let x = 0; x < C.spaces.length; x++) if (x !== u.at && pathFor(st, u, x)) out.push(x); return out; }

  // ---------------- hiding, the tower, the lines, cut off ----------------
  function hideSpace(st, c, x) {
    const p = CITY(st, c).spaces[x], s = SP(st, c, x), t = R.TERRAIN[s.t];
    if (t.hide === true) return true; if (t.hide !== 'kind') return false;
    return p.kind === 'under' || (p.kind === 'hood' && s.own === HUMAN);
  }
  // can this human unit be targeted? fighters in a safe house, underground or in rubble can't, unless searched
  function hiddenNow(st, u) {
    if (u.o !== HUMAN || u.k !== 'g') return false;
    if (st.blackout && st.blackout[u.c] === st.round) return true;
    return hideSpace(st, u.c, u.at);
  }
  const towerHeld = (st, c) => st.cities[c].tower !== 'gone' && SP(st, c, CITY(st, c).relay).own === HUMAN && fighting(st, c) !== false && st.cities[c].status !== 'fallen';
  // the human radio in a city works: its tower held, the city not dark, and not jammed this round. A dark city whose
  // machine mind is fully known keeps its radio (the mind's weakness): it only cuts the mind off.
  const darkNow = (st, c) => !!st.cities[c].dark;
  const radioOn = (st, c) => towerHeld(st, c) && (!darkNow(st, c) || knowledge(st, c, st.cities[c].seat).weak === 'dark') && !((st.jam || {})[c] === st.round);
  // the signal reaches gear in a city: not dark, no power cut this round
  const signalOn = (st, c) => !darkNow(st, c) && !(st.blackout && st.blackout[c] === st.round);
  function gateOk(st, c, gw, forLeaving) {
    const g = CITY(st, c).gw[gw]; if (g == null) return false; const s = SP(st, c, g);
    if (st.cities[c].status === 'fallen') return false;
    if (s.t === 'rubble' || s.t === 'shell' || s.t === 'fire') return false;
    return forLeaving ? s.own === HUMAN : !isAlien(s.own);
  }
  // can humans travel from city a to city b by this line now?
  function lineOpen(st, L, from) { const to = L.a === from ? L.b : L.a; return !L.blown && gateOk(st, from, L.t, true) && gateOk(st, to, L.t, false); }
  const linesOf = (st, c) => st.lines.filter(L => L.a === c || L.b === c);
  // isolated: no line out of this city works from this side (blown, or its own gateway lost)
  const isolated = (st, c) => !linesOf(st, c).some(L => !L.blown && gateOk(st, c, L.t, true));
  const silent = (st, c) => !towerHeld(st, c);
  const cutOff = (st, c) => st.cities[c].status !== 'freed' && (isolated(st, c) || silent(st, c));

  // ---------------- content-driven bits ----------------
  const raceOf = id => R.races[id];
  function guideEntry(st, c, s) { const g = st.guide[c]; return g[s] || (g[s] = { seen: 0, f: [], out: [], wrong: [], mk: [], fo: {}, fs: {}, ver: {}, id: null, how: null, weak: 0 }); }
  // the races this entry still allows (all races in the registry, built or not: the human can't rule out a race just
  // because it isn't built yet)
  function candidates(e) { if (e.id) return [e.id]; return R.allRaces().filter(r => !e.out.includes(r) && !e.wrong.includes(r) && e.f.every(f => raceOf(r).features.includes(f))); }
  // ======================= the Field Guide's fields =======================
  // Every alien seat has fields (public: which ones) whose values are rolled in secret with the deal (its vault). The
  // human learns them city by city: clues rule values out; a Share intel that is all right verifies the picked values.
  // knowledge(): how many fields are verified there, whether their counters work (5 verified), fully known (all).
  const COND = {
    always: () => true, never: () => false, attacking: x => x.attacking, defending: x => !x.attacking, night: x => x.night, day: x => !x.night,
    outnumbering: x => x.na > x.nh, outnumbered: x => x.na < x.nh, rubble: x => x.rubble, stronghold: x => x.stronghold, hood: x => x.hood,
    ownGround: x => x.own, withHeavy: x => x.heavy, withFlyer: x => x.flyer
  };
  const condHolds = (v, x) => !!(COND[v] && COND[v](x));
  function vsBonus(v, x) { if (!v) return 0; const m = /^([a-z]+)([+-])(\d)$/.exec(v); if (!m) return 0; const k = m[1], n = (m[2] === '-' ? -1 : 1) * +m[3]; const on = k === 'rubble' ? x.rubble : k === 'stronghold' ? x.stronghold : !!(x.hum && x.hum[k]); return on ? n : 0; }
  function teamMod(v, x) { if (v === 'thrives') return x.quiet ? 0 : 1; if (v === 'lone') return x.quiet ? 1 : 0; if (v === 'leans') return x.quiet ? -1 : 0; if (v === 'follower') return x.afterCombo ? 1 : 0; return 0; }
  const comboAdj = v => (v === 'thrives' || v === 'leader' ? 1 : v === 'lone' || v === 'resents' ? -1 : 0);
  // the situation of a battle as everyone sees it (the alien's device works it out the same way before the fight)
  function ctxFor(st, c, x, s, extra) {
    const A = aliensAt(st, c, x).filter(u => u.o === s), ks = A.map(u => u.k).concat((extra || []).map(v => v[0]));
    const srch = A.some(u => u.srch === st.round);
    const H = humansAt(st, c, x).filter(u => !hiddenNow(st, u) || srch);
    const sp = SP(st, c, x), p = CITY(st, c).spaces[x], own0 = st.own0 ? st.own0[c][x] : sp.own;
    return {
      attacking: A.some(u => u.sf && u.sk && u.sk[0] === 's') || A.some(u => !u.sf && u.from !== x), night: st.round % 2 === 0,
      na: ks.length, nh: H.length, rubble: sp.t === 'rubble', stronghold: p.kind === 'strong', hood: p.kind === 'hood',
      own: (!!(R.TERRAIN[sp.t] || {}).owned && sp.go === s) || own0 === s, heavy: ks.includes('h'), flyer: ks.includes('f'),
      hum: { g: H.some(u => u.k === 'g'), h: H.some(u => u.k === 'h'), f: H.some(u => u.k === 'f') },
      quiet: !!st.seats[s].quiet, afterCombo: (st.comboR || {})[s] === st.round - 1
    };
  }
  // what a race shows in a battle, from its secret values (worked out on its own device): for a when field, whether
  // its condition holds; for a mode field, the effect it has now (or null); and its bonuses
  function paramsFor(vals, x) {
    const p = {};
    for (const f of R.WHEN_FIELDS) p[f] = vals[f] != null && condHolds(vals[f], x);
    for (const f of R.MODE_FIELDS) p[f] = vals[f] != null && condHolds(R.FIELDS[f].when, x) ? (R.FIELDS[f].map[vals[f]] || null) : null;
    p.sv = vsBonus(vals.strong, x); p.wv = vsBonus(vals.weak, x); p.tm = teamMod(vals.team, x); return p;
  }
  const NOP = () => paramsFor({}, {});
  // what a field's value would have shown in that battle (undefined: a battle shows nothing about that field)
  function predict(f, v, x) {
    const F = R.FIELDS[f]; if (!F) return undefined;
    if (F.kind === 'when') return condHolds(v, x);
    if (F.kind === 'mode') return condHolds(F.when, x) ? (F.map[v] || null) : null;
    if (f === 'strong' || f === 'weak') return vsBonus(v, x); if (f === 'team') return teamMod(v, x); return undefined;
  }
  function shown(f, p) { const F = R.FIELDS[f]; if (F.kind === 'when' || F.kind === 'mode') return p[f]; if (f === 'strong') return p.sv; if (f === 'weak') return p.wv; if (f === 'team') return p.tm; return undefined; }
  // the effects a battle has once your counters are applied (a counter works when every field behind the effect is
  // countered): eff (effect -> on), countered (fields), press / volley / swap
  function effectsOf(P, k, x) {
    const src = {};
    for (const f of R.WHEN_FIELDS) if (P[f]) (src[R.FIELDS[f].effect] = src[R.FIELDS[f].effect] || []).push(f);
    for (const f of R.MODE_FIELDS) if (P[f]) (src[P[f]] = src[P[f]] || []).push(f);
    const eff = {}, countered = []; let press = false, volley = false, swap = false;
    for (const e in src) {
      eff[e] = true;
      if (!src[e].every(f => counterOn(k, f, x))) continue;
      countered.push(...src[e]); const how = R.EFFECTS[e].counter;
      if (how === 'press') press = true; else if (how === 'volley') volley = true; else { eff[e] = false; if (how === 'swap') swap = true; }
    }
    return { eff, countered, press, volley, swap };
  }
  // how big a goal is in this war: R.GOAL_N, scaled by the war mode (Last city standing: cities fall sooner)
  function goalN(st, type) { const k = (R.MODES[st.opts.mode] || {}).goal || 1; return Math.max(1, Math.round((type === 'hold' ? 3 : R.GOAL_N[type]) * k)); }
  // the progress meter's measure for each possible motive (all public): the human compares them to when it moves
  function measure(st, s, type) {
    const c = st.seats[s].c, C = CITY(st, c), cs = st.cities[c];
    // (each one can fall: freed prisoners, a stronghold retaken from them, a node or sensor post destroyed)
    const seat = st.seats[s];
    if (type === 'taken') return seat.taken;
    if (type === 'flatten') return Math.max(0, C.spaces.filter((p, x) => (p.kind === 'strong' || p.kind === 'hood') && (cs.sp[x].t === 'rubble' || cs.sp[x].t === 'shell')).length - (seat.retaken || 0));
    if (type === 'hold') return Math.max(0, C.spaces.filter((p, x) => (p.kind === 'strong' || p.kind === 'relay') && cs.sp[x].own === s).length - (seat.nd || []).filter(v => v).length);
    // salvage at the build site plus salvage on the road to it (wrecking the site or ambushing a hauler takes it off)
    if (type === 'spire') return (seat.salv || 0) + (st.hauls || []).filter(h => h.s === s).reduce((n, h) => n + h.n, 0);
    // spaces nested (a burned nest takes one off)
    if (type === 'nests') return C.spaces.filter((p, x) => cs.sp[x].t === 'nest' && cs.sp[x].go === s).length;
    // the tower it holds, plus your gear it controls and your gateways it holds (freeing gear takes them off)
    if (type === 'control') return (cs.sp[C.relay].own === s ? 1 : 0) + controlled(st, s);
    // shipped off counts double, held in a pod once (so the meter rises as people are taken and again as they are
    // shipped, and falls when a pod is burst open)
    if (type === 'shipped') return 2 * (seat.shipped || 0) + (st.caps || []).filter(k => k.s === s).reduce((n, k) => n + k.n, 0);
    // its walls across the roads into the tower and the gateways
    if (type === 'enclose') return ringWalls(st, s);
    return 0;
  }
  // hijacked units and gateways seat s controls now
  const controlled = (st, s) => { const c = st.seats[s].c, C = CITY(st, c); return st.u.filter(u => u.hj && u.o === s && u.c === c).length + C.spaces.filter(p => p.kind === 'gate' && st.cities[c].sp[p.i].own === s).length; };
  // a race's progress towards taking its city, as a percentage (worked out on its own device from its goal)
  function progressOf(st, s, type) {
    const c = st.seats[s].c, C = CITY(st, c), m = measure(st, s, type);
    const total = type === 'taken' ? goalN(st, 'taken') : type === 'flatten' ? Math.ceil(C.spaces.filter(p => p.kind === 'strong' || p.kind === 'hood').length * ((R.MODES[st.opts.mode] || {}).goal || 1)) : type === 'hold' ? 1 + Math.min(goalN(st, 'hold'), C.spaces.filter(p => p.kind === 'strong').length)
      : type === 'spire' ? goalN(st, 'spire') : type === 'nests' ? goalN(st, 'nests') : type === 'control' ? 1 + goalN(st, 'control') : type === 'shipped' ? 2 * goalN(st, 'shipped') : type === 'enclose' ? wallNeed(st, c) : 1;
    return Math.max(0, Math.min(100, Math.round(100 * m / Math.max(1, total))));
  }
  function knowledge(st, c, s) {
    const fields = (st.seats[s] && st.seats[s].fields) || [], e = (st.guide[c] || {})[s];
    const none = { lvl: 0, count: 0, total: fields.length, ver: {}, unlocked: false, full: false, id: null, targets: [], weak: null };
    if (!e || !e.seen) return none;
    const ver = Object.assign({}, e.ver || {}); if ((e.mk || []).length >= 2) ver.marks = 'seen';
    const count = fields.filter(f => ver[f] != null).length, total = fields.length;
    const unlocked = count >= R.KNOW.counters, full = total > 0 && count >= total;
    const targets = ver.motive ? (R.GOAL_TARGETS[ver.motive] || []) : [];
    const id = e.id || null;
    return { lvl: count, count, total, ver, unlocked, full, id, targets, weak: full && id ? raceOf(id).weakness.effect : null };
  }
  // a counter works when its field is verified, 5 fields are verified, and its condition holds in this battle
  const counterOn = (k, f, x) => { if (!k.unlocked || k.ver[f] == null) return false; const F = R.FIELDS[f]; return F.kind === 'when' ? condHolds(k.ver[f], x) : F.kind === 'mode' ? condHolds(F.when, x) : false; };
  // the alien units of seat s seen in city c: their marks (not while disguised)
  function seeTypes(st, c, s, types) {
    if (c == null || !isAlien(s) || !types || !types.length) return;
    const e = guideEntry(st, c, s); e.seen = 1; if (st.disg[s] === st.round) return;
    const mk = e.mk || (e.mk = []); for (const k of types) if (!mk.includes(k)) { mk.push(k); fx(st, 'clue', { c, s, mark: k }); }
  }
  // rule values out of a field (honest clues, or a disguise's single sighting)
  function ruleOut(st, c, s, f, vals, single, why) {
    const e = guideEntry(st, c, s); if ((e.ver || {})[f] != null) return 0;
    const key = single ? 'fs' : 'fo', box = e[key] || (e[key] = {}), list = box[f] || (box[f] = []); let n = 0;
    for (const v of vals) if (!list.includes(v)) { list.push(v); n++; }
    if (n) fx(st, 'clue', { c, s, f, out: vals, single: !!single, why });
    return n;
  }
  // a battle's clue: one field (in turn), 1 or 2 values that couldn't have done what was seen
  function battleClue(st, c, s, x, p, ctx, single) {
    const seat = st.seats[s], e = guideEntry(st, c, s), ver = e.ver || {}, gone = f => (e.fo && e.fo[f]) || [];
    // the fields this battle can tell you something about (some value left that would have shown otherwise)
    const wrongOf = f => R.FIELDS[f].values.filter(v => !gone(f).includes(v) && predict(f, v, ctx) !== shown(f, p));
    const fields = seat.fields.filter(f => f !== 'marks' && ver[f] == null && predict(f, R.FIELDS[f].values[0], ctx) !== undefined && wrongOf(f).length);
    const n = Math.min(fields.length, R.KNOW.battleFields || 1);
    for (let i = 0; i < n; i++) {
      const f = fields.splice(ihash(st.gid, st.round, c, x, s, i) % fields.length, 1)[0];
      ruleOut(st, c, s, f, pickOut(st, wrongOf(f), 'b' + c + ':' + x + ':' + f), single, 'battle');
    }
  }
  // after the Field Guide grows: counters work at 5 verified, and a fully known race turns the tide
  function checkKnow(st) {
    st.know = st.know || {};
    st.cities.forEach((cs, c) => { for (const s in st.guide[c]) {
      const k = knowledge(st, c, +s), key = c + ':' + s, was = st.know[key] || 0;
      if (k.unlocked && was < 1) { st.know[key] = 1; log(st, `🗝 ${CITY(st, c).name}: ${k.count} fields verified about ${alienName(st, c, +s)}. Your counters work now.`, c, 'guide'); fx(st, 'unlocked', { c, s: +s, count: k.count }); }
      if (k.full && was < 2) { st.know[key] = 2; log(st, `🌊 ${CITY(st, c).name}: ${alienName(st, c, +s)} are fully known. The tide turns: you strike first and hit them one better here.`, c, 'guide'); fx(st, 'tideTurns', { c, s: +s }); }
    } });
  }
  // what each act aims at (for "predicting its targets" once the motive is known)
  const ACT_TARGETS = { snatch: ['hood'], pen: ['big'], turn: ['big'], flatten: ['strong', 'hood'], crater: ['gate'], claim: ['strong', 'relay'], spread: [], surge: [], cloak: [], strip: ['big', 'strong', 'hood'], nest: ['hood', 'under', 'big'], hijack: ['relay', 'gate'], wire: [], listen: [], pod: ['big', 'hood'], ship: ['hood'], wall: ['relay', 'gate'] };
  for (const k in ACT_TARGETS) if (R.ACTS[k]) R.ACTS[k].targets = R.ACTS[k].targets || ACT_TARGETS[k];
  // a combined attack by its id (each is written once, in one of its two races' files)
  function comboDef(id) { for (const r in R.races) { const cs = R.races[r].combos || {}; for (const o in cs) if (cs[o].id === id) return Object.assign({ pair: [r, o] }, cs[o]); } return null; }

  // observe a fact about seat s in city c (a clue). Disguised seats leave no clue unless already identified there.
  function observe(st, c, s, f) {
    if (c == null || !isAlien(s)) return;
    const e = guideEntry(st, c, s); e.seen = 1;
    if (f == null) return;
    if (st.disg[s] === st.round && !e.id) return;
    if (!e.f.includes(f)) { e.f.push(f); fx(st, 'clue', { c, s, f }); autoFill(st, c, s); }
  }
  function sight(st, c, s) { if (isAlien(s) && c != null) { const e = guideEntry(st, c, s); if (!e.seen) { e.seen = 1; fx(st, 'sighted', { c, s }); } } }
  function autoFill(st, c, s) {
    const e = guideEntry(st, c, s); if (e.id) return;
    const cand = candidates(e);
    const gs = st.guideSince || (st.guideSince = {}), key = c + ':' + s, sig = cand.length; if (!gs[key + 'n'] || gs[key + 'n'] !== sig) { gs[key] = st.round; gs[key + 'n'] = sig; }
    if (cand.length === 1) { e.id = cand[0]; e.how = 'deduced'; fx(st, 'identified', { c, s, race: e.id, how: 'deduced' }); log(st, `🔎 Field Guide (${R.cities[st.cities[c].id].name}): the ${markWho(st, s)} must be ${raceOf(e.id).name}. Nothing else fits.`, c, 'guide'); }
  }
  const markWho = (st, s) => { const m = R.MARKS.sig.find(q => q.id === st.seats[s].mark.sig); return m ? m.who : 'aliens'; };
  // the name the human uses for seat s in city c (the race once identified there)
  function alienName(st, c, s) { const e = c != null && st.guide[c] && st.guide[c][s]; return e && e.id ? raceOf(e.id).name : 'the ' + markWho(st, s); }
  function mergeGuides(st, cs, why) {
    if (cs.length < 2) return false;
    let changed = false;
    const all = {};
    const mergeMap = (into, from) => { for (const f in from || {}) { const l = into[f] || (into[f] = []); for (const v of from[f]) if (!l.includes(v)) l.push(v); } };
    for (const c of cs) for (const s in st.guide[c]) { const e = st.guide[c][s], a = all[s] || (all[s] = { seen: 0, f: [], out: [], wrong: [], mk: [], fo: {}, fs: {}, ver: {}, id: null, how: null, weak: 0 }); a.seen = Math.max(a.seen, e.seen); a.weak = Math.max(a.weak, e.weak); for (const k of ['f', 'out', 'wrong', 'mk']) for (const v of e[k] || []) if (!a[k].includes(v)) a[k].push(v); mergeMap(a.fo, e.fo); mergeMap(a.fs, e.fs); Object.assign(a.ver, e.ver || {}); if (e.id && !a.id) { a.id = e.id; a.how = e.how; } }
    for (const c of cs) for (const s in all) {
      const e = guideEntry(st, c, +s), a = all[s], before = canon(e);
      e.seen = Math.max(e.seen, a.seen); e.weak = Math.max(e.weak, a.weak);
      for (const k of ['f', 'out', 'wrong', 'mk']) for (const v of a[k]) { if (!e[k]) e[k] = []; if (!e[k].includes(v)) e[k].push(v); }
      e.fo = e.fo || {}; e.fs = e.fs || {}; e.ver = e.ver || {}; mergeMap(e.fo, a.fo); mergeMap(e.fs, a.fs); for (const f in a.ver) if (e.ver[f] == null) e.ver[f] = a.ver[f];
      if (a.id && !e.id) { e.id = a.id; e.how = 'shared'; }
      autoFill(st, c, +s);
      if (canon(e) !== before) changed = true;
    }
    if (changed) fx(st, 'shared', { cs, why });
    return changed;
  }

  // ---------------- a new war ----------------
  /* newWar(o): { st, vaults }.
   * o: { seed, seats: [{ name, bot }] (seat 0 the human, then one per city), mode: hold|last|total, diff: easy|medium|hard,
   *      cities: [ids] (optional, else drawn), dealKey (secret: deals the races; never in the state), races: [ids] (tests) }
   * The state is a pure function of the seed (and the city list); the deal of races lives only in the vaults. */
  // a war mode's setting, with its own Tighter movement setting when that option is on (R.MODES.total.tight: Total
  // war's grip and clock retuned for it, Dec 12, 2026)
  const modeKnob = (mode, k, tight) => { const M = R.MODES[mode] || {}; return tight && M.tight && M.tight[k] != null ? M.tight[k] : M[k]; };
  function newWar(o) {
    o = o || {}; const seed = o.seed == null ? 1 : o.seed | 0;
    const mode = R.MODES[o.mode] ? o.mode : 'hold', diff = R.DIFF[o.diff] ? o.diff : 'medium';
    const st = { v: R.CONTENT_VERSION, ev: VERSION, game: 'last-stand', gid: 'w' + (seed >>> 0).toString(36), seed, rng: seed ^ 0x2545f491, round: 0, phase: 'play', step: null, opts: { mode, diff }, log: [], fx: [] };
    if (o.tight) st.opts.tight = 1;   // Tighter movement (a setup option; off: the state is exactly as before)
    const built = R.builtCities();
    let ids = (o.cities || []).filter(id => R.cities[id]);
    if (ids.length < 3) { const pool = shuffle(st, built.filter(id => !ids.includes(id))); ids = ids.concat(pool).slice(0, 3); }
    if (ids.length < 1) throw new Error('No cities built.');
    const seats = o.seats || [];
    st.seats = [{ name: (seats[0] && seats[0].name) || 'Resistance', bot: !!(seats[0] && seats[0].bot), side: 'human', c: null }];
    // marks: dealt fresh each war, so an alien can't be named by its looks alone
    const sig = shuffle(st, R.MARKS.sig.map(m => m.id)), mg = shuffle(st, R.MARKS.g.map(m => m.id)), mh = shuffle(st, R.MARKS.h.map(m => m.id)), mf = shuffle(st, R.MARKS.f.map(m => m.id));
    ids.forEach((id, c) => { const so = seats[c + 1] || {}; st.seats.push(Object.assign({ name: so.name || 'Alien ' + (c + 1), bot: so.bot !== false, side: 'alien', c, mark: { sig: sig[c], g: mg[c % mg.length], h: mh[c % mh.length], f: mf[c % mf.length] }, rh: null, nh: null, nd: [], nk: [], hidden: null, quiet: false, taken: 0, turned: 0, ship: 0, surges: 0, routs: 0, nodeLost: -9 }, SEAT2(), SEAT3())); });
    st.cities = ids.map((id, c) => {
      const C = R.cities[id];
      return { id, seat: c + 1, status: 'fight', grip: Math.max(1, R.DIFF[diff].grip + (modeKnob(mode, 'grip', o.tight) || 0)), tower: 'ok', wasCut: false, bad: -1, fog: [], seen: null, dark: false,
        sp: C.spaces.map(p => ({ t: 'ok', tc: null, own: p.kind === 'big' ? null : HUMAN, civ: p.kind === 'hood' ? 3 : 0, pris: 0, po: null, bar: 0, rig: 0, fire: -1, go: null })),
        cut: C.edges.map(() => null), wall: C.edges.map(() => null), before: C.spaces.map(() => 'ok') };
    });
    // the human lines: one between each pair of cities, alternating highway and rail by what both cities have
    st.lines = [];
    for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
      const A = R.cities[ids[a]], B = R.cities[ids[b]], k = st.lines.length;
      const both = ['hwy', 'rail'].filter(t => A.gw[t] != null && B.gw[t] != null), t = both.length ? both[k % both.length] : null;
      if (t) st.lines.push({ a, b, t, blown: false });
    }
    st.u = []; st.nid = 1; st.hw = [];
    const D = R.DIFF[diff];
    ids.forEach((id, c) => {
      const C = R.cities[id];
      const holds = C.spaces.filter(p => p.kind !== 'big').map(p => p.i);
      const strong = C.spaces.filter(p => p.kind === 'strong' || p.kind === 'hood').map(p => p.i);
      for (let i = 0; i < D.humans.g; i++) addUnit(st, HUMAN, c, strong[i % strong.length], 'g');
      for (let i = 0; i < D.humans.h; i++) addUnit(st, HUMAN, c, C.relay, 'h');
      for (let i = 0; i < D.humans.f; i++) addUnit(st, HUMAN, c, holds[(i * 5 + 2) % holds.length], 'f');
    });
    st.clock = modeKnob(mode, 'clock', o.tight); st.missions = 0; st.cutoffs = 0;
    st.guide = ids.map(() => ({}));
    st.disg = {}; st.scouted = {}; st.storm = {}; st.blackout = {}; st.curfew = {}; st.crash = {};
    st.req = []; st.shares = []; st.plog = []; st.fakes = []; st.bp = {}; st.trig = {}; st.trigNow = {}; st.cadj = {}; st.comboR = {}; st.uh = {}; st.probes = []; st.decl = {}; st.outs = []; st.combo = {}; st.morale = -1; st.summitR = -9; st.ambush = -1;
    st.trace = []; st.result = null; st.audit = {};
    Object.assign(st, STATE2(), STATE3());
    // the deal: secret, from the deal key (never from the state)
    const dealKey = o.dealKey != null ? String(o.dealKey) : 'deal:' + seed;
    const kr = keyRng(dealKey), pool = (o.races && o.races.length ? o.races.slice() : R.playableRaces());
    if (!o.fixedDeal) for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(kr() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }   // fixedDeal: tests only (the races in the order given)
    const vaults = {};
    for (let s = 1; s < st.seats.length; s++) {
      const race = pool[(s - 1) % pool.length], salt = 'r' + ihash(dealKey, 'salt', s).toString(36) + ihash(dealKey, s, 'x').toString(36);
      st.seats[s].rh = simHash({ race }, salt);
      vaults[s] = vaultNew(st, s, race, salt, ihash(dealKey, 'key', s).toString(36) + ihash(seed, s, dealKey).toString(36));
    }
    // the fields, drawn and rolled in secret with the deal: which 10 each seat has is public, their values are not
    for (let s = 1; s < st.seats.length; s++) {
      const V = vaults[s], D = R.races[V.race]; vaults[s].dealt = rollFields(D, keyRng(dealKey + ':fields:' + s));
      const { fields, vals } = vaults[s].dealt; delete vaults[s].dealt;
      V.vals = vals; V.fsalt = {}; st.seats[s].fields = fields; st.seats[s].fh = {};
      for (const f of fields) { if (f === 'marks') continue; V.fsalt[f] = 'f' + ihash(dealKey, s, f, 'salt').toString(36) + ihash(f, s, dealKey).toString(36); st.seats[s].fh[f] = simHash({ f, v: vals[f] }, V.fsalt[f]); }
      st.seats[s].extra = 0; st.seats[s].ph = [];
    }
    // the aliens know each other's races (their own network): the human never does
    const allies = {}; for (const s in vaults) allies[s] = vaults[s].race;
    for (const s in vaults) vaults[s].allies = allies;
    startRound(st);
    return { st, vaults };
  }
  // a race's 10 active fields and their values, from a secret random stream: Marks and Motive always, the race's
  // must-have fields, then the rest of the pool drawn (weighted by race); each value rolled (weighted, within limits)
  function rollFields(D, fr) {
    const F = D.fields || { need: [] }, need = (F.need || []).filter(f => R.FIELD_POOL.includes(f)), n = R.KNOW.active - R.ALWAYS_FIELDS.length;
    const bag = R.FIELD_POOL.filter(f => !need.includes(f)), w = f => (F.likely || {})[f] || 1, drawn = need.slice();
    while (drawn.length < n && bag.length) { const tot = bag.reduce((a, f) => a + w(f), 0); let r = fr() * tot, i = 0; for (; i < bag.length - 1; i++) { r -= w(bag[i]); if (r <= 0) break; } drawn.push(bag.splice(i, 1)[0]); }
    const fields = ['marks'].concat(R.FIELD_POOL.filter(f => drawn.includes(f))).concat(['motive']);
    const roll = (f, opts) => { const ww = ((F.weights || {})[f]) || {}; const tot = opts.reduce((a, v) => a + (ww[v] || 1), 0); let r = fr() * tot; for (const v of opts) { r -= (ww[v] || 1); if (r <= 0) return v; } return opts[opts.length - 1]; };
    const vals = { motive: D.motive.goal.type };
    for (const f of fields) {
      if (f === 'marks' || f === 'motive') continue;
      let opts = ((F.only || {})[f]) || R.FIELDS[f].values;
      if (f === 'reward') opts = opts.filter(v => !(F.rewardNot || []).includes(v));
      if (f === 'weak' && vals.strong) opts = opts.filter(v => v.replace(/[+-]\d$/, '') !== vals.strong.replace(/[+-]\d$/, ''));
      vals[f] = roll(f, opts);
    }
    // strongest and weakest never the same troops (whichever was rolled first stands)
    if (vals.strong && vals.weak && vals.strong.replace(/[+-]\d$/, '') === vals.weak.replace(/[+-]\d$/, '')) vals.strong = roll('strong', R.FIELDS.strong.values.filter(v => v.replace(/[+-]\d$/, '') !== vals.weak.replace(/[+-]\d$/, '')));
    return { fields, vals };
  }
  // stage-2 state (Architects, Swarm, the machine mind), public: haulers on the roads, sleeper seals, who the signal
  // reached each round (hl), jammed radios, broadcasts the alien seat of a city heard, flickers seen
  const STATE2 = () => ({ hauls: [], taps: true, hl: {}, jam: {}, heard: {}, flk: [], hid: 1 });
  const SEAT2 = () => ({ salv: 0, site: null, tp: [], wreck: 0 });
  // stage-3 state (the Grapes, the Reef, walls and rage), public: captives held in pods with their countdowns (caps),
  // the trigger facts of each round for "Provoked by" (ptrig), the human crews that broke walls (brk); per seat: its
  // provoked meter (prov), its rage declarations (rg), walls it built a round (wb), people shipped off, pods grown
  const STATE3 = () => ({ caps: [], cid: 1, ptrig: {}, ptrigNow: {}, brk: [], wit: [], witN: {} });
  const SEAT3 = () => ({ prov: 0, rg: [], wb: [], shipped: 0, pods: 0 });
  // a save or room from stage 1 (content version 4) or stage 2 (5): the new state is added, empty; its war goes on
  // as before (its races never drew "Provoked by", so nothing enrages them)
  function migrate(st) {
    if (!st || st.game !== 'last-stand' || !st.cities) return st;
    if ((st.v || 0) >= R.CONTENT_VERSION) return st;
    st = J(st);
    const add = STATE2(); if ((st.v || 0) < 5) add.taps = false;   // a stage-1 war has no machine mind: no sleeper seals to ask for
    Object.assign(add, STATE3());
    for (const k in add) if (st[k] == null) st[k] = add[k];
    st.seats.forEach((p, i) => { if (i) { const a = Object.assign(SEAT2(), SEAT3()); for (const k in a) if (p[k] == null) p[k] = a[k]; } });
    st.cities.forEach(cs => { if (cs.dark == null) cs.dark = false; if (!cs.wall) cs.wall = CITY(st, st.cities.indexOf(cs)).edges.map(() => null); });
    st.from = st.from || st.v || 4; st.v = R.CONTENT_VERSION;
    return st;
  }
  function addUnit(st, o, c, at, k, extra) { const u = Object.assign({ id: st.nid++, o, c, at, k, hp: (o === HUMAN ? R.UNIT.human : R.UNIT.alien)[k].hp, from: at }, extra || {}); st.u.push(u); return u; }

  // ---------------- vaults: an alien seat's secrets, on its own device ----------------
  function vaultNew(st, seat, race, salt, key) { return { seat, race, salt, key, nodes: [], units: [], nvid: 1, surf: {}, pend: null, merged: 0 }; }
  const vsalt = (V, ...k) => 'v' + ihash(V.key, ...k).toString(36) + ihash(...k, V.key, 7).toString(36);
  const spaceHash = (V, c, at, list, r, tag) => simHash({ c, at, u: list.slice().sort() }, vsalt(V, 'sp', r, tag, at));
  const vUnitsAt = (V, at) => V.units.filter(q => q.at === at).map(q => q.k + q.hp);
  // keep a vault in step with the state: commit a pending plan the engine accepted, and take back the survivors of
  // units that showed themselves last round (they slip back out of sight when the new round's units are placed)
  function vaultSync(st, V) {
    if (!V) return V; V = J(V); const s = V.seat, seat = st.seats[s];
    if (!V.taps) V.taps = []; if (!V.heard) V.heard = [];
    if (V.pend && st.mark && st.mark[s] === V.pend.tag) {
      if (V.pend.units) V.units = V.pend.units; if (V.pend.nodes) V.nodes = V.pend.nodes; if (V.pend.surf) Object.assign(V.surf, V.pend.surf); if (V.pend.nvid) V.nvid = V.pend.nvid;
      if (V.pend.tap && !V.taps.some(t => t.r === V.pend.tap.r)) V.taps.push(V.pend.tap);
      V.pend = null;
    }
    if (st.step === 'place' && V.merged < st.round) {
      for (const sk in V.surf) { const u = st.u.find(q => q.o === s && q.sk === sk); if (u) V.units.push({ vid: V.surf[sk], k: u.k, hp: u.hp, at: u.at }); }
      V.surf = {}; V.merged = st.round;
    }
    if (st.cities[seat.c].status !== 'fight') V.units = [];
    // what it overheard: the broadcasts in its city (shared intel, summits, the radio), kept on its own device
    if (st.heard && st.heard[s] != null && !V.heard.some(h => h.r === st.heard[s])) { const c = seat.c; V.heard.push({ r: st.heard[s], shares: (st.shares || []).filter(k => k.r === st.heard[s] && k.c === c).map(k => J(k.picks)), ver: J(((st.guide[c] || {})[s] || {}).ver || {}) }); if (V.heard.length > 30) V.heard.shift(); }
    return V;
  }

  // ---------------- a round ----------------
  function startRound(st) {
    st.round++; st.trace = []; st.fx = st.fx || []; st.won = {}; st.studied = st.studied || {};
    for (const u of st.u) { u.from = u.at; delete u.dug; delete u.srch; delete u.ord; delete u.brTo; }
    // burning spaces fall in; barricades wear down
    st.cities.forEach((cs, c) => cs.sp.forEach((s, x) => {
      if (s.t === 'fire' && s.fire < st.round) setTerrain(st, c, x, s.fn || R.TERRAIN.fire.next || 'rubble', s.fn ? null : s.tc || 'bombed');
      if (s.bar > 0) s.bar--;
    }));
    // troops on the highway arrive
    const stay = [];
    for (const h of st.hw) {
      if (h.r > st.round) { stay.push(h); continue; }
      const C = CITY(st, h.to), g = C.gw[h.t];
      if (st.cities[h.to].status === 'fallen' || g == null || !T(st, h.to, g).enter) { if (st.cities[h.to].status === 'fallen') { log(st, 'Troops on the road turn back: their city has fallen.', h.to); continue; } stay.push(Object.assign(h, { r: st.round + 1 })); continue; }
      for (const q of h.units) st.u.push(Object.assign(q, { c: h.to, at: g, from: g }));
      log(st, `🛣 ${h.units.length} troops arrive in ${C.name} at ${C.spaces[g].name}.`, h.to, 'move');
      fx(st, 'arrive', { c: h.to, at: g, n: h.units.length });
    }
    st.hw = stay;
    drawCards(st);
    wait(st, 'place');
  }
  function aliveSeats(st) { return st.seats.map((p, i) => i).filter(i => i === HUMAN ? st.cities.some(c => c.status === 'fight') : fighting(st, st.seats[i].c)); }
  function wait(st, kind) {
    st.step = kind;
    const who = kind === 'answer' ? aliveSeats(st).filter(s => s !== HUMAN) : kind === 'audit' ? st.seats.map((p, i) => i).filter(i => i !== HUMAN) : aliveSeats(st);
    st.wait = { kind, who, seal: {}, open: {}, opening: false };
    fx(st, 'step', { step: kind });
  }

  // ---------------- cards ----------------
  function deckDraw(st, key, list) {
    const d = st.decks || (st.decks = {});
    if (!d[key] || !d[key].length) { const pile = []; list.forEach((cd, i) => { for (let k = 0; k < (cd.n || 1); k++) pile.push(i); }); d[key] = shuffle(st, pile); }
    return list[d[key].pop()];
  }
  function drawCards(st) {
    const diff = st.opts.diff, cards = { round: st.round, land: {}, guer: [], ev: [] };
    // landings, one per alien seat
    for (let s = 1; s < st.seats.length; s++) {
      const c = st.seats[s].c; if (!fighting(st, c)) continue;
      const cd = pick(st, R.LANDING.cards), base = R.LANDING.base[diff] + (modeKnob(st.opts.mode, 'land', st.opts.tight) || 0);   // a war mode can land more each round
      const u = { g: 0, h: 0, f: 0 }; let rest = base;
      for (const k of ['h', 'f']) if (cd.mix[k]) { u[k] += cd.mix[k]; rest -= cd.mix[k]; }
      u.g += Math.max(0, rest);
      if (st.round === 1) { const A = R.DIFF[diff].aliens; u.g += A.g; u.h += A.h; u.f += A.f; }
      if (st.cities[c].wasCut) u.g += 1;   // a city cut off from the human network: the aliens there land more
      if (enraged(st, s)) u.g += R.PROVOKE.land;   // an enraged race lands more while its rage lasts
      // a war mode can press harder: every fallen city sends its aliens on to the cities still fighting
      if (R.MODES[st.opts.mode].press) u.g += R.MODES[st.opts.mode].press * st.cities.filter(x => x.status === 'fallen').length;
      if (st.seats[s].extra) { u.g += st.seats[s].extra; st.seats[s].extra = 0; }   // a bonus earned, or a wrong Share intel
      const dis = rnd(st) < R.LANDING.disguise;
      cards.land[s] = { id: cd.id, name: cd.name, u, disguise: dis };
    }
    // the guerrilla cards: two a round
    const live = st.cities.map((x, c) => c).filter(c => fighting(st, c));
    if (live.length) for (let i = 0; i < 2; i++) {
      const cd = deckDraw(st, 'g', R.GUERRILLA), card = { id: cd.id, kind: cd.kind, name: cd.name, u: Object.assign({}, cd.u || {}), vet: !!cd.vet };
      if (cd.kind === 'city' || cd.kind === 'zone' || cd.kind === 'roll' || cd.id === 'intel') card.c = pick(st, live);
      if (cd.kind === 'zone') { const C = CITY(st, card.c); card.at = pick(st, C.spaces.map(p => p.i).filter(x => T(st, card.c, x).enter)); }
      if (cd.kind === 'roll') { card.dice = [d6(st), d6(st)]; card.at = R.rollSpace(CITY(st, card.c), card.dice[0], card.dice[1]); }
      cards.guer.push(card);
    }
    // the rally pool is capped by difficulty
    let cap = R.RALLY_CAP[diff];
    for (const g of cards.guer) if (g.kind === 'rally') { const u = {}; for (const k of ['g', 'h', 'f']) { const n = Math.min(g.u[k] || 0, cap); if (n) { u[k] = n; cap -= n; } } g.u = u; }
    // a city event each
    st.cities.forEach((cs, c) => {
      if (!fighting(st, c)) { cards.ev.push(null); return; }
      const cd = deckDraw(st, 'e', R.EVENTS), ev = { id: cd.id, kind: cd.kind, name: cd.name, good: cd.good, c };
      const C = CITY(st, c);
      if (cd.kind === 'zone') { const ok = C.spaces.filter(p => (!cd.where || p.kind === cd.where) && T(st, c, p.i).enter).map(p => p.i); ev.at = ok.length ? pick(st, ok) : null; }
      if (cd.kind === 'roll') { ev.dice = [d6(st), d6(st)]; ev.at = R.rollSpace(C, ev.dice[0], ev.dice[1]); }
      cards.ev.push(ev);
    });
    st.cards = cards;
    fx(st, 'cards', { round: st.round });
    // city-wide events take effect for this round at once (everyone plans around them)
    cards.ev.forEach(ev => { if (!ev) return; if (ev.id === 'storm') st.storm[ev.c] = st.round; if (ev.id === 'blackout') st.blackout[ev.c] = st.round; if (ev.id === 'curfew') st.curfew[ev.c] = st.round; });
  }

  // ---------------- checking and applying actions ----------------
  function actor(st) {
    if (st.phase !== 'play' || !st.wait) return -1;
    const w = st.wait;
    for (const s of w.who) { if (w.kind === 'answer' || w.kind === 'audit') { if (w.open[s] == null) return s; continue; } if (w.opening ? w.open[s] == null : w.seal[s] == null) return s; }
    return -1;
  }
  function actors(st) {
    if (st.phase !== 'play' || !st.wait) return [];
    const w = st.wait;
    return w.who.filter(s => (w.kind === 'answer' || w.kind === 'audit') ? w.open[s] == null : w.opening ? w.open[s] == null : w.seal[s] == null);
  }
  function check(st, s, a) {
    if (!a || typeof a !== 'object') return 'No action.';
    if (st.phase !== 'play') return 'The war is over.';
    const w = st.wait; if (!w || !w.who.includes(s)) return 'Nothing for this seat to do now.';
    if (w.kind === 'answer' || w.kind === 'audit') {
      if (a.t !== (w.kind === 'answer' ? 'answer' : 'audit')) return 'Waiting for the aliens to answer.';
      if (w.open[s] != null) return 'Already answered.';
      return w.kind === 'answer' ? answerError(st, s, a.ans) : auditError(st, s, a.open);
    }
    if (a.t === 'seal') { if (w.opening) return 'Everyone is done: the plans are being opened.'; if (w.seal[s] != null) return 'Already done.'; return typeof a.h === 'string' && /^[a-z0-9]{4,30}$/.test(a.h) ? null : 'That seal is broken.'; }
    if (a.t === 'unseal') return !w.opening && w.seal[s] != null ? null : 'Nothing to take back.';
    if (a.t === 'open') {
      if (!w.opening) return 'Not everyone is done yet.';
      if (w.open[s] != null) return 'Already opened.';
      if (simHash(a.plan, a.salt) !== w.seal[s]) return 'That isn\'t the plan you sealed.';
      return w.kind === 'place' ? placeError(st, s, a.plan) : planError(st, s, a.plan);
    }
    return 'Make your plan, then press Done.';
  }
  function apply(st0, s, a) {
    const err = check(st0, s, a); if (err) throw new Error(err);
    const st = migrate(J(st0)); st.fx = [];
    const w = st.wait;
    if (a.t === 'seal') { w.seal[s] = a.h; fx(st, 'sealed', { s, step: w.kind }); if (w.who.every(q => w.seal[q] != null)) { w.opening = true; fx(st, 'opening', { step: w.kind }); } return st; }
    if (a.t === 'unseal') { delete w.seal[s]; return st; }
    if (a.t === 'open') { w.open[s] = J(a.plan); if (w.who.every(q => w.open[q] != null)) { if (w.kind === 'place') resolvePlace(st); else resolvePlan(st); } return st; }
    if (a.t === 'answer') { w.open[s] = J(a.ans); if (w.who.every(q => w.open[q] != null)) resolveContact(st); return st; }
    if (a.t === 'audit') { w.open[s] = J(a.open); doAudit(st, s, a.open); if (w.who.every(q => w.open[q] != null)) { st.phase = 'over'; st.step = 'over'; fx(st, 'over', {}); } return st; }
    return st;
  }

  // ---------------- the place step ----------------
  // where a seat may place new units in a city
  function placeSpots(st, s, c, src) {
    const C = CITY(st, c), out = [];
    if (!fighting(st, c)) return out;
    for (let x = 0; x < C.spaces.length; x++) {
      const sp = SP(st, c, x), t = T(st, c, x); if (!t.enter) continue;
      if (s === HUMAN) { if (sp.own === HUMAN && t.hold && !aliensAt(st, c, x).length && ['hood', 'strong', 'relay', 'gate', 'under'].includes(C.spaces[x].kind)) out.push(x); }
      else { if (humansAt(st, c, x).length) continue; if (sp.own === s || (C.spaces[x].kind === 'big' && sp.own !== HUMAN) || (sp.t === 'growth' && sp.go === s)) out.push(x); }
    }
    if (!out.length && s !== HUMAN) for (let x = 0; x < C.spaces.length; x++) if (T(st, c, x).enter && !humansAt(st, c, x).length) out.push(x);
    if (!out.length && s === HUMAN && src === 'city') for (let x = 0; x < C.spaces.length; x++) if (T(st, c, x).enter && !aliensAt(st, c, x).length) out.push(x);
    return out;
  }
  // the rally pool may go to a city whose radio tower the human holds (a cut-off city only gets cards that name it)
  const rallyOk = (st, c) => fighting(st, c) && radioOn(st, c);
  // the human's pools this round: rally (any city whose tower you hold) and city cards (that city)
  function humanPools(st) {
    const out = [];
    st.cards.guer.forEach((g, i) => { if (g.kind === 'rally') out.push({ i, kind: 'rally', u: Object.assign({}, g.u) }); else if (g.kind === 'city' && fighting(st, g.c)) out.push({ i, kind: 'city', c: g.c, u: Object.assign({}, g.u), vet: g.vet }); });
    return out;
  }
  function placeError(st, s, p) {
    if (!p || typeof p !== 'object') return 'No plan.';
    if (s === HUMAN) {
      const pools = humanPools(st), used = {};
      if (!Array.isArray(p.place) || p.place.length > 40) return 'That isn\'t a placement.';
      for (const q of p.place) {
        if (!Array.isArray(q) || q.length !== 5) return 'That isn\'t a placement.';
        const [k, c, at, n, i] = q, pool = pools.find(x => x.i === i);
        if (!pool) return 'No such card.';
        if (!['g', 'h', 'f'].includes(k) || !(n >= 1) || n % 1) return 'Place whole units.';
        if (!st.cities[c]) return 'No such city.';
        if (pool.kind === 'city' && c !== pool.c) return `That card brings troops to ${R.cities[st.cities[pool.c].id].name} only.`;
        if (pool.kind === 'rally' && !rallyOk(st, c)) return `${R.cities[st.cities[c].id].name}: you need its radio tower to send new recruits there.`;
        if (!placeSpots(st, s, c, pool.kind).includes(at)) return 'Place new troops on a space you hold there (a safe house, a stronghold, the tower, a gateway or the underground).';
        const key = i + k; used[key] = (used[key] || 0) + n; if (used[key] > (pool.u[k] || 0)) return 'That is more than the card gives.';
      }
      return null;
    }
    const seat = st.seats[s], c = seat.c, card = st.cards.land[s];
    if (p.claim != null && !R.GOALS_KNOWN.includes(p.claim)) return 'No such goal.';
    if (p.claim != null) return goalMet(st, s, p.claim) ? null : 'Your goal isn\'t met yet.';
    // every round: the progress meter (its reason stays secret) and whether its reward fired last round
    if (!(p.prog >= 0 && p.prog <= 100) || p.prog % 1) return 'Show your progress (0 to 100).';
    if (typeof p.bonus !== 'boolean') return 'Say whether you earned a bonus.';
    if (p.bonus && st.round === 1) return 'Nothing has happened yet to earn a bonus.';
    if (p.fake != null && !p.disguise) return 'Only a disguise plants a false sighting.';
    if (p.fake != null && (!seat.fields.includes(p.fake.f) || p.fake.f === 'marks' || !R.FIELDS[p.fake.f].values.includes(p.fake.v))) return 'That isn\'t a sighting.';
    if (st.round === 1) {
      if (!Array.isArray(p.nodes) || p.nodes.length < R.NET.min || p.nodes.length > R.NET.max || p.nodes.some(h => typeof h !== 'string' || !/^[a-z0-9]{4,30}$/.test(h))) return `Plant ${R.NET.min} to ${R.NET.max} link nodes.`;
      if (typeof p.hidden !== 'boolean') return 'Say whether your units hide.';
    } else if (p.nodes != null || p.hidden != null) return 'Nodes are planted in the first round.';
    if (p.surge != null && (!(p.surge >= 0) || p.surge % 1 || p.surge > 3)) return 'Up to 3 extra landings.';
    if (p.disguise && !(card && card.disguise)) return 'No disguise this round.';
    if (p.pen != null) { const sp = st.cities[c].sp[p.pen]; if (!sp || CITY(st, c).spaces[p.pen].kind !== 'big' || sp.own !== s || sp.t !== 'ok') return 'Wall in a big building you hold.'; }
    if (p.turn != null && (!Array.isArray(p.turn) || p.turn.some(x => !st.cities[c].sp[x] || st.cities[c].sp[x].po !== s || st.cities[c].sp[x].pris < 2))) return 'Turn prisoners in a pen of yours that holds at least 2.';
    if (p.spread != null) { const e = spreadError(st, s, p.spread); if (e) return e; }
    if (p.site != null) { const e = siteError(st, s, p.site); if (e) return e; }
    if (p.nest != null) { const e = nestError(st, s, p.nest); if (e) return e; }
    if (p.wire != null) { const e = wireError(st, s, p.wire); if (e) return e; }
    if (p.pod != null) { const e = podError(st, s, p.pod); if (e) return e; }
    if (p.walls != null) {
      if (!Array.isArray(p.walls) || !p.walls.length || p.walls.length > R.WALL.perRound || new Set(p.walls).size !== p.walls.length) return `Up to ${R.WALL.perRound} walls a round.`;
      for (const ei of p.walls) { const e = wallError(st, s, ei); if (e) return e; }
    }
    // rage: how many times its "Provoked by" trigger fired last round (left out: none). The audit checks it.
    if (p.rage != null) { if (!(p.rage >= 1) || p.rage % 1 || p.rage > 12) return 'Say how often you were provoked.'; if (st.round === 1) return 'Nothing has provoked you yet.'; }
    // every alien seat seals one gear tap a round (a real sleeper, or nothing), so nobody can tell who has gear to tap
    if (st.taps) { if (typeof p.tap !== 'string' || !/^[a-z0-9]{4,30}$/.test(p.tap)) return 'Seal this round\'s gear tap.'; } else if (p.tap != null) return 'No gear taps in this war.';
    if (p.whisper != null) { if (st.heard[s] !== st.round - 1) return 'You overheard nothing last round.'; if (!seat.fields.includes(p.whisper.f) || p.whisper.f === 'marks' || !R.FIELDS[p.whisper.f] || !R.FIELDS[p.whisper.f].values.includes(p.whisper.v)) return 'That isn\'t a whisper.'; }
    const hid = st.round === 1 ? p.hidden : seat.hidden;
    if (hid) {
      if (!p.uh || typeof p.uh !== 'object') return 'Seal where your units are.';
      const C = CITY(st, c); for (let x = 0; x < C.spaces.length; x++) if (typeof p.uh[x] !== 'string') return 'Seal every space.';
      if (p.place != null) return 'Hidden units are placed in secret.';
      // the spaces the humans can see into now must be opened
      const need = revealSet(st, c), got = new Set();
      for (const r of p.rev || []) { if (!need.includes(r.at) || got.has(r.at)) return 'Open only the spaces the humans can see.'; if (!Array.isArray(r.u) || simHash({ c, at: r.at, u: r.u.slice().sort() }, r.salt) !== p.uh[r.at]) return 'That space doesn\'t match its seal.'; got.add(r.at); }
      if (need.some(x => !got.has(x))) return 'Open every space the humans can see.';
      return null;
    }
    if (!Array.isArray(p.place)) return 'That isn\'t a placement.';
    const n = { g: 0, h: 0, f: 0 }, want = Object.assign({}, card ? card.u : { g: 0, h: 0, f: 0 }); want.g += p.surge || 0;
    const spots = placeSpots(st, s, c);
    if (!spots.length) return p.place.length ? 'Nowhere to land: humans stand on every space. The landing is lost.' : null;
    for (const q of p.place) { if (!Array.isArray(q) || q.length !== 3) return 'That isn\'t a placement.'; const [k, at, m] = q; if (!['g', 'h', 'f'].includes(k) || !(m >= 1) || m % 1) return 'Place whole units.'; if (!spots.includes(at)) return 'Land at a big building or a space you hold, where no humans are.'; n[k] += m; }
    for (const k of ['g', 'h', 'f']) if (n[k] !== (want[k] || 0)) return `Place exactly what landed (${want.g} ground, ${want.h} heavy, ${want.f} flyer).`;
    return null;
  }
  function spreadError(st, s, x) {
    const c = st.seats[s].c, C = CITY(st, c); if (!C.spaces[x]) return 'No such space.';
    if (st.seats[s].quiet) return 'Growth spreads only while your link nodes live.';
    if (st.seats[s].nodeLost >= st.round - 1) return 'A node was just destroyed: no growth this round.';
    const sp = SP(st, c, x); if (sp.t !== 'ok' || humansAt(st, c, x).length) return 'Growth spreads into standing ground with no humans on it.';
    const from = adjAll(st, c, x).some(y => (SP(st, c, y).t === 'growth' && SP(st, c, y).go === s) || SP(st, c, y).own === s || (C.spaces[y].kind === 'big' && SP(st, c, y).own !== HUMAN));
    return from ? null : 'Growth spreads from ground you hold or have grown.';
  }
  // the Architects' build site: laid once, on a space it holds or a big building, where no humans are
  function siteError(st, s, x) {
    const seat = st.seats[s], c = seat.c, C = CITY(st, c), p = C.spaces[x]; if (!p) return 'No such space.';
    if (seat.site != null) return 'Your build site is already laid.';
    const sp = SP(st, c, x); if (sp.t !== 'ok' || p.kind === 'relay' || humansAt(st, c, x).length) return 'Lay the site on standing ground with no humans on it (not the tower).';
    return sp.own === s || (p.kind === 'big' && sp.own !== HUMAN) ? null : 'Lay the site on a space you hold, or a big building.';
  }
  // a nest: on ground that can still nest, no humans there, where it stands or next to one of its nests
  function nestError(st, s, x) {
    const c = st.seats[s].c, C = CITY(st, c), p = C.spaces[x]; if (!p) return 'No such space.';
    const sp = SP(st, c, x); if (!R.NEST.on.includes(sp.t)) return 'Nests grow on standing ground, rubble or shells (never scorched ground).';
    if (humansAt(st, c, x).length) return 'Not with humans on it.';
    const near = sp.own === s || aliensAt(st, c, x).some(u => u.o === s && !u.hj) || (p.kind === 'big' && sp.own !== HUMAN) || adjAll(st, c, x).some(y => SP(st, c, y).t === 'nest' && SP(st, c, y).go === s);
    return near ? null : 'Nest where your units stand, on ground you hold, or next to a nest.';
  }
  // a wired block: standing ground next to what it holds, its wired blocks or its shells; never a stronghold (no
  // wiring in the old bunkers) or the underground (no signal)
  function wireError(st, s, x) {
    const c = st.seats[s].c, C = CITY(st, c), p = C.spaces[x]; if (!p) return 'No such space.';
    const sp = SP(st, c, x); if (sp.t !== 'ok' || humansAt(st, c, x).length) return 'Wire standing ground with no humans on it.';
    if (p.kind === 'strong' || p.kind === 'under') return 'Strongholds have no wiring, and the underground has no signal.';
    const mine = y => SP(st, c, y).own === s || (SP(st, c, y).t === 'wired' && SP(st, c, y).go === s) || aliensAt(st, c, y).some(u => u.o === s && !u.hj) || (C.spaces[y].kind === 'big' && SP(st, c, y).own !== HUMAN && y === x);
    return [x].concat(adjAll(st, c, x)).some(mine) ? null : 'Wire a block next to ground you hold, a wired block or one of your shells.';
  }
  // a cluster pod: grown onto a building it holds (or a big building no human holds), standing ground, no humans on it
  const podsOf = (st, s) => { const c = st.seats[s].c; return CITY(st, c).spaces.map(p => p.i).filter(x => SP(st, c, x).t === 'pod' && SP(st, c, x).go === s); };
  function podError(st, s, x) {
    const c = st.seats[s].c, C = CITY(st, c), p = C.spaces[x]; if (!p) return 'No such space.';
    if (!R.POD.kinds.includes(p.kind)) return 'Pods grow on buildings: a big building, a neighborhood or a stronghold.';
    const sp = SP(st, c, x); if (!R.POD.on.includes(sp.t) || humansAt(st, c, x).length) return 'Grow a pod on standing ground with no humans on it.';
    if (podsOf(st, s).length >= R.POD.max) return `At most ${R.POD.max} pods at once.`;
    return sp.own === s || (p.kind === 'big' && sp.own !== HUMAN) || aliensAt(st, c, x).some(u => u.o === s && !u.hj) ? null : 'Grow a pod on a space you hold, or a big building.';
  }
  // a wall: on a road that is still open, from a space it holds, stands on or made its own, with no humans on that end
  function wallError(st, s, ei) {
    const c = st.seats[s].c, C = CITY(st, c), e = C.edges[ei], cs = st.cities[c]; if (!e || !(ei >= 0) || ei % 1) return 'No such road.';
    if (cs.wall[ei] != null) return 'That road is already walled.';
    if (cs.cut[ei]) return 'That road is already cut.';
    const mine = x => !humansAt(st, c, x).length && (SP(st, c, x).own === s || (R.TERRAIN[SP(st, c, x).t].owned && SP(st, c, x).go === s) || aliensAt(st, c, x).some(u => u.o === s && !u.hj));
    return mine(e.a) || mine(e.b) ? null : 'Wall a road from a space you hold or stand on, with no humans on that end.';
  }
  // the ring: the roads into the radio tower and the gateways. How many are walled by seat s, and how many a race that
  // walls the city in needs (all of them; fewer in Last city standing)
  const ringWalls = (st, s) => { const c = st.seats[s].c; return CITY(st, c).ring.filter(i => st.cities[c].wall[i] === s).length; };
  const wallNeed = (st, c) => Math.max(1, Math.ceil(CITY(st, c).ring.length * R.GOAL_N.enclose * ((R.MODES[st.opts.mode] || {}).goal || 1)));
  // where the signal of seat s reaches gear: a shell of its own on or next to the space, a wired block of its own on or
  // next to it, or the tower it holds. Returns the source (a unit id, 'w' + space, 'tower') or null
  function hijackSource(st, s, c, x) {
    const near = [x].concat(adjAll(st, c, x));
    const sh = st.u.filter(u => u.o === s && u.c === c && !u.hj && near.includes(u.at)).sort((a, b) => (a.at === x ? 0 : 1) - (b.at === x ? 0 : 1) || a.id - b.id)[0];
    if (sh) return sh.id;
    const w = near.find(y => SP(st, c, y).t === 'wired' && SP(st, c, y).go === s); if (w != null) return 'w' + w;
    if (SP(st, c, CITY(st, c).relay).own === s && R.TERRAIN[SP(st, c, CITY(st, c).relay).t].hold) return 'tower';
    return null;
  }
  const sourceLive = (st, s, c, src) => typeof src === 'number' ? st.u.some(u => u.id === src && u.o === s && u.c === c) : src === 'tower' ? SP(st, c, CITY(st, c).relay).own === s : typeof src === 'string' && src[0] === 'w' ? SP(st, c, +src.slice(1)).t === 'wired' && SP(st, c, +src.slice(1)).go === s : false;
  // a sleeper planted at round r0 is still reached (the unit stayed in the city under the signal every step since)
  function sleeperLive(st, c, id, r0, upto) {
    const H = st.hl || {}; if (!H[r0] || !H[r0].p || !(H[r0].p[c] || []).includes(id)) return false;
    for (let r = r0; r < upto; r++) { const h = H[r]; if (!h || !h.a || !(h.a[c] || []).includes(id)) return false; if (r > r0 && !(h.p && (h.p[c] || []).includes(id))) return false; }
    return true;
  }
  // a sleeper's tell shows (it flickers) on about one round in three, by its own seal: honest, and checked at the end
  const flickers = (salt, r) => ihash(salt, 'flk', r) % 3 === 0;
  // is a sleeper (planted at round r0 on unit id) still reached at this round's contact step? (as the audit will see it)
  function sleeperNow(st, s, t) {
    const c = st.seats[s].c, r = st.round; if (t.id == null || (st.seats[s].sprung || []).some(q => q.i === t.r - 1)) return false;
    if (!sleeperLive(st, c, t.id, t.r, r) || (r > t.r && !(((st.hl[r] || {}).p || {})[c] || []).includes(t.id))) return false;
    const u = st.u.find(q => q.id === t.id); return !!u && u.o === HUMAN && u.c === c && signalOn(st, c) && fighting(st, c);
  }
  // a spring: a sleeper opened, the gear taken now. i: which round's seal (round i + 1)
  function springError(st, s, list) {
    if (!st.taps) return 'No gear taps in this war.';
    if (!Array.isArray(list) || list.length > R.HIJACK.sleepers) return 'That isn\'t a hijack.';
    const seat = st.seats[s], c = seat.c, used = new Set();
    for (const k of list) {
      if (!k || !(k.i >= 0) || k.i % 1 || k.i >= seat.tp.length || k.i + 1 >= st.round || used.has(k.i) || (seat.sprung || []).some(q => q.i === k.i)) return 'No such sleeper.';
      used.add(k.i);
      if (simHash({ tap: k.id }, k.salt) !== seat.tp[k.i]) return 'That sleeper doesn\'t match its seal.';
      const u = st.u.find(q => q.id === k.id); if (!u || u.o !== HUMAN || u.c !== c || !R.HIJACK.kinds.includes(u.k)) return 'That gear isn\'t in reach.';
      if (!signalOn(st, c)) return 'No signal: the city is dark or the power is out.';
      if (!sleeperLive(st, c, u.id, k.i + 1, st.round) || !((st.hl[st.round] || {}).p || {})[c] || !st.hl[st.round].p[c].includes(u.id)) return 'You lost that sleeper.';
      if (hijackSource(st, s, c, u.at) == null) return 'No signal reaches it: a shell of yours must be on or next to it, or a wired block.';
    }
    return null;
  }
  // spaces in a hidden race's city the humans can see into: fog lifted for good, sensor posts they hold, scouts (with
  // the tower held, so they can report)
  function revealSet(st, c) {
    const out = new Set(st.cities[c].fog), C = CITY(st, c), s = st.cities[c].seat, k = knowledge(st, c, s);
    for (let x = 0; x < C.spaces.length; x++) if (C.spaces[x].kind === 'strong' && SP(st, c, x).own === HUMAN && SP(st, c, x).t === 'ok') for (const y of within(st, c, x, 1)) out.add(y);
    if (radioOn(st, c)) for (const u of st.u) if (u.o === HUMAN && u.c === c && u.k === 'f') for (const y of within(st, c, u.at, k.weak === 'signal' ? 2 : 1)) out.add(y);
    return [...out].sort((a, b) => a - b);
  }
  // the progress meter and the bonus: public ticks, secret reasons (the audit checks both)
  function placeMeter(st, s, prog, bonus) {
    const seat = st.seats[s], c = seat.c, prev = seat.ph.length ? seat.ph[seat.ph.length - 1] : null;
    const pv = {}; for (const t of Object.keys(R.GOAL_TYPES)) pv[t] = progressOf(st, s, t);
    const d = prev ? prog - prev.p : 0;
    seat.ph.push({ r: st.round, p: prog, pv, d });
    fx(st, 'prog', { c, s, p: prog, d });
    if (d < 0) log(st, `▼ The meter of ${alienName(st, c, s)} falls to ${prog}%.`, c, 'guide'); else if (d > 0) log(st, `▲ The meter of ${alienName(st, c, s)} rises to ${prog}%.`, c, 'alien');
    // the motive clue: a goal whose own measure didn't move the way the meter did (up, down or not at all) isn't its motive
    if (prev && st.disg[s] !== st.round) {
      const sg = Math.sign(d), wrong = Object.keys(R.GOAL_TYPES).filter(t => Math.sign(pv[t] - (prev.pv[t] || 0)) !== sg);
      const gone = (guideEntry(st, c, s).fo || {}).motive || [], left = wrong.filter(v => !gone.includes(v));
      if (left.length && (sg !== 0 || ihash(st.gid, st.round, s, 'mv') % 3 === 0)) ruleOut(st, c, s, 'motive', pickOut(st, left, 'motive'), false, 'meter');
    }
    // the bonus: the human sees that it gained one, never why (the clue is in the timing)
    const fired = st.trig[s] || {}; seat.bh = seat.bh || []; seat.bh.push({ r: st.round, b: !!bonus, fired: Object.keys(fired).filter(k => fired[k]).sort() });
    if (bonus) { seat.extra = (seat.extra || 0) + 2; log(st, `⭐ ${cap(alienName(st, c, s))} gained a bonus: 2 more land next round.`, c, 'alien'); fx(st, 'bonus', { c, s }); }
    if (st.round > 1 && st.disg[s] !== st.round) {
      const wrong = R.FIELDS.reward.values.filter(v => !!fired[v] !== !!bonus), gone = (guideEntry(st, c, s).fo || {}).reward || [], left = wrong.filter(v => !gone.includes(v));
      if (left.length && (bonus || ihash(st.gid, st.round, s, 'rw') % 3 === 0)) ruleOut(st, c, s, 'reward', pickOut(st, left, 'reward'), false, 'bonus');
    }
  }
  // rage: each round an alien seat says how often its "Provoked by" trigger fired last round (public trigger facts, a
  // secret reason; the audit checks it). The provoked meter rises by R.PROVOKE.add a time and cools 1 a round otherwise;
  // while it is above 0 the race is enraged. The timing is the clue.
  function placeRage(st, s, n) {
    const seat = st.seats[s], c = seat.c, fired = st.ptrig[s] || {}, was = seat.prov || 0;
    seat.rg = seat.rg || []; seat.rg.push({ r: st.round, n, fired: Object.assign({}, fired) });
    seat.prov = n ? Math.min(R.PROVOKE.max, was + R.PROVOKE.add * n) : Math.max(0, was - 1);
    if (seat.prov > was) { log(st, `😠 ${cap(alienName(st, c, s))} in ${CITY(st, c).name} are ${was ? 'angrier still' : 'enraged'}! They hit harder and land more while it lasts.`, c, 'alien'); fx(st, 'enraged', { c, s, prov: seat.prov, more: was > 0 }); }
    else if (was && !seat.prov) { log(st, `${cap(alienName(st, c, s))} in ${CITY(st, c).name} calm down.`, c, 'guide'); fx(st, 'calm', { c, s }); }
    if (st.round > 1 && st.disg[s] !== st.round && (seat.fields || []).includes('provoked')) {
      const wrong = R.FIELDS.provoked.values.filter(v => (fired[v] || 0) !== n), gone = (guideEntry(st, c, s).fo || {}).provoked || [], left = wrong.filter(v => !gone.includes(v));
      if (left.length && (n || ihash(st.gid, st.round, s, 'pv') % 3 === 0)) ruleOut(st, c, s, 'provoked', pickOut(st, left, 'provoked'), false, 'rage');
    }
  }
  const enraged = (st, s) => isAlien(s) && (st.seats[s].prov || 0) > 0;
  // a wall goes up across a road (for everyone but its builder)
  function buildWall(st, c, ei, s) {
    const C = CITY(st, c), e = C.edges[ei]; st.cities[c].wall[ei] = s;
    log(st, `🧱 A wall goes up across the road ${C.spaces[e.a].n}-${C.spaces[e.b].n}${C.ring.includes(ei) ? ` (into ${C.spaces[C.keys.includes(e.a) ? e.a : e.b].name})` : ''}.`, c, 'alien');
    fx(st, 'wall', { c, e: ei, s, ring: C.ring.includes(ei) }); watched(st, c, e.a, s);
  }
  // 1 or 2 of the values a clue could rule out (deterministic, so a replay gives the same Field Guide)
  function pickOut(st, list, tag) {
    const K = R.KNOW.clue[0] + ihash(st.gid, st.round, tag, 'k') % (R.KNOW.clue[1] - R.KNOW.clue[0] + 1), out = [], l = list.slice();
    while (out.length < K && l.length) out.push(l.splice(ihash(st.gid, st.round, tag, out.length) % l.length, 1)[0]);
    return out;
  }
  // who the signal could reach in each city at a step: the ids of human Technicals and Scouts there (null: dark or a
  // power cut, so nobody). Public, and what the audit checks sleepers and flickers against.
  function reachLog(st, key) {
    const h = st.hl[st.round] || (st.hl[st.round] = {}), m = {};
    st.cities.forEach((cs, c) => { m[c] = fighting(st, c) && signalOn(st, c) ? st.u.filter(u => u.o === HUMAN && u.c === c && R.HIJACK.kinds.includes(u.k)).map(u => u.id).sort((a, b) => a - b) : null; });
    h[key] = m;
  }
  function resolvePlace(st) {
    const w = st.wait; st.mark = st.mark || {};
    if (st.taps) reachLog(st, 'p');
    // alien seats first: claims (a city falls), nodes, hiding, pens, turning, growth
    for (const s of w.who) {
      if (s === HUMAN) continue;
      const p = w.open[s], seat = st.seats[s], c = seat.c;
      st.mark[s] = st.round + ':place';
      if (p.claim) { st.decl[s] = st.decl[s] || []; st.decl[s].push('goal:' + p.claim); cityFalls(st, c, s, p.claim); continue; }
      if (st.round === 1) { seat.nh = p.nodes.slice(); seat.nd = p.nodes.map(() => 0); seat.hidden = !!p.hidden; if (p.hidden) { decl(st, s, 'cloak'); observe(st, c, s, 'cloak'); log(st, `The aliens in ${CITY(st, c).name} land and vanish from sight.`, c, 'alien'); fx(st, 'vanish', { c, s }); } }
      if (p.disguise) { st.disg[s] = st.round; fx(st, 'disguise', { s }); if (p.fake) { st.fakes.push({ r: st.round, s, f: p.fake.f, v: p.fake.v }); ruleOut(st, c, s, p.fake.f, [p.fake.v], true, 'sighting'); } }
      placeMeter(st, s, p.prog, p.bonus);
      if (p.surge) { seat.surges += p.surge; decl(st, s, 'surge'); observe(st, c, s, 'surge'); log(st, `${cap(alienName(st, c, s))} land ${p.surge} more than the card said.`, c, 'alien'); }
      if (p.pen != null) { setTerrain(st, c, p.pen, 'pen', null, s); decl(st, s, 'pen'); observe(st, c, s, 'pen'); log(st, `${cap(alienName(st, c, s))} wall in ${sname(st, c, p.pen)}: a holding pen.`, c, 'alien'); }
      for (const x of p.turn || []) { const sp = SP(st, c, x); if (sp.pris >= 2) { sp.pris--; seat.turned++; addUnit(st, s, c, x, 'g', { turned: 1 }); decl(st, s, 'turn'); observe(st, c, s, 'turn'); log(st, `A prisoner at ${sname(st, c, x)} comes back as one of them.`, c, 'alien'); fx(st, 'turned', { c, at: x, s }); } }
      if (p.spread != null) { setTerrain(st, c, p.spread, 'growth', 'growth', s); decl(st, s, 'spread'); observe(st, c, s, 'spread'); }
      if (p.site != null) { seat.site = p.site; setTerrain(st, c, p.site, 'spire', null, s); SP(st, c, p.site).own = s; decl(st, s, 'strip'); observe(st, c, s, 'strip'); log(st, `${cap(alienName(st, c, s))} lay out a build site at ${sname(st, c, p.site)}. Something tall is going up there.`, c, 'alien'); fx(st, 'site', { c, at: p.site, s }); }
      if (p.nest != null) { setTerrain(st, c, p.nest, 'nest', null, s); SP(st, c, p.nest).own = s; decl(st, s, 'nest'); observe(st, c, s, 'nest'); log(st, `${sname(st, c, p.nest)} is overgrown: a nest.`, c, 'alien'); fx(st, 'nest', { c, at: p.nest, s }); watched(st, c, p.nest, s); }
      if (p.wire != null) { setTerrain(st, c, p.wire, 'wired', null, s); SP(st, c, p.wire).own = s; decl(st, s, 'wire'); observe(st, c, s, 'wire'); log(st, `The lights at ${sname(st, c, p.wire)} blink in a new, polite rhythm: a wired block.`, c, 'alien'); fx(st, 'wire', { c, at: p.wire, s }); watched(st, c, p.wire, s); }
      if (p.pod != null) { setTerrain(st, c, p.pod, 'pod', null, s); SP(st, c, p.pod).own = s; seat.pods = (seat.pods || 0) + 1; decl(st, s, 'pod'); observe(st, c, s, 'pod'); log(st, `Glossy pods swell out of ${sname(st, c, p.pod)}: a cluster pod, for holding people.`, c, 'alien'); fx(st, 'pod', { c, at: p.pod, s }); watched(st, c, p.pod, s); }
      if (p.walls && p.walls.length) { for (const ei of p.walls) buildWall(st, c, ei, s); seat.wb.push({ r: st.round, n: p.walls.length }); decl(st, s, 'wall'); observe(st, c, s, 'wall'); }
      placeRage(st, s, p.rage || 0);
      if (st.taps) seat.tp.push(p.tap);
      if (p.whisper) { decl(st, s, 'listen'); st.fakes.push({ r: st.round, s, f: p.whisper.f, v: p.whisper.v, w: 1 }); ruleOut(st, c, s, p.whisper.f, [p.whisper.v], true, 'sighting'); }
      if (seat.hidden) {
        st.u = st.u.filter(u => !(u.o === s && u.sf));   // last round's surfaced units slip back out of sight
        st.uh[s] = Object.assign({}, p.uh);
        const seen = {}; for (const r of p.rev || []) seen[r.at] = r.u.slice();
        st.cities[c].seen = { r: st.round, s, at: seen };
        if (Object.values(seen).some(l => l.length)) { sight(st, c, s); seeTypes(st, c, s, [...new Set(Object.values(seen).flat().map(v => v[0]))]); }
      } else {
        for (const [k, at, n] of p.place) for (let i = 0; i < n; i++) addUnit(st, s, c, at, k);
        if (p.place.length) { sight(st, c, s); seeTypes(st, c, s, [...new Set(p.place.map(q => q[0]))]); }
        if (p.place.length) fx(st, 'land', { c, s, place: p.place });
      }
    }
    // the human: pools, then the pop-ups
    const hp = w.open[HUMAN];
    if (hp) {
      const pools = humanPools(st);
      for (const [k, c, at, n, i] of hp.place) { const pool = pools.find(x => x.i === i); for (let j = 0; j < n; j++) addUnit(st, HUMAN, c, at, k, pool && pool.vet && k === 'g' ? { vet: 1 } : null); fx(st, 'recruit', { c, at, k, n }); }
      st.cards.guer.forEach(g => {
        if (g.id === 'ambush') st.ambush = st.round;
        if (g.id === 'intel' && g.c != null && fighting(st, g.c)) { const s2 = st.cities[g.c].seat; ask(st, g.c, s2, 'out', 2); ask(st, g.c, s2, 'node', 1); log(st, `📻 An intercepted signal about the aliens in ${CITY(st, g.c).name}: two clues and a node to find, at contact.`, g.c, 'guide'); }
        if ((g.kind === 'zone' || g.kind === 'roll') && g.at != null && fighting(st, g.c)) popUp(st, g);
      });
    }
    // events that land on a space
    st.cards.ev.forEach(ev => {
      if (!ev || !fighting(st, ev.c) || ev.at == null) return;
      const c = ev.c, x = ev.at, sp = SP(st, c, x);
      if (ev.id === 'refugees' && sp.t === 'ok') { sp.civ += 2; log(st, `Refugees shelter at ${sname(st, c, x)} (+2 civilians).`, c, 'event'); if (fighting(st, c)) witness(st, c, st.cities[c].seat, 'refugees', x); }
      if (ev.id === 'crash') { st.crash[c] = { r: st.round, at: x }; log(st, `An alien ship comes down at ${sname(st, c, x)}. Hold it at the end of the round to strip its tech.`, c, 'event'); fx(st, 'crash', { c, at: x }); }
      if (ev.id === 'gas' || ev.id === 'fire') { if (sp.t !== 'rubble' && sp.t !== 'shell' && sp.t !== 'fire') { setTerrain(st, c, x, 'fire', 'burnt'); log(st, `${sname(st, c, x)} catches fire${ev.dice ? ` (rolled ${ev.dice.join(' and ')})` : ''}.`, c, 'event'); } }
      if (ev.id === 'quake') { const C = CITY(st, c); if (C.spaces[x].kind === 'under' && sp.t === 'ok') { setTerrain(st, c, x, 'caved', 'quake'); caveTunnels(st, c, x); log(st, `An aftershock caves in ${sname(st, c, x)}.`, c, 'event'); } else { const ei = C.edges.findIndex((e, i) => (e.a === x || e.b === x) && e.t !== 'tunnel' && !st.cities[c].cut[i]); if (ei >= 0) { st.cities[c].cut[ei] = 'crater'; log(st, `An aftershock cracks the road ${C.spaces[C.edges[ei].a].n}-${C.spaces[C.edges[ei].b].n} wide open.`, c, 'event'); fx(st, 'road', { c, e: ei, cut: 'crater' }); } } }
      if (ev.id === 'airdrop') { if (sp.own === HUMAN && !aliensAt(st, c, x).length && T(st, c, x).enter) { addUnit(st, HUMAN, c, x, 'g'); addUnit(st, HUMAN, c, x, 'g'); log(st, `A supply drop at ${sname(st, c, x)}: two fighters join.`, c, 'event'); fx(st, 'recruit', { c, at: x, k: 'g', n: 2 }); } }
    });
    // nests breed: a ground unit at each nest with no humans on it (any race's nests; a few a round at most)
    for (let s = 1; s < st.seats.length; s++) {
      const c = st.seats[s].c; if (!fighting(st, c)) continue; let n = 0;
      CITY(st, c).spaces.forEach((p, x) => { const sp = SP(st, c, x); if (n >= R.NEST.breedMax || sp.t !== 'nest' || sp.go !== s || humansAt(st, c, x).length) return; addUnit(st, s, c, x, 'g'); n++; fx(st, 'breed', { c, at: x, s }); });
      if (n) log(st, `${cap(alienName(st, c, s))}: ${n} more hatch from their nests.`, c, 'alien');
    }
    if (warDecided(st)) { endWar(st); return; }
    wait(st, 'plan');
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function decl(st, s, f) { const d = st.decl[s] || (st.decl[s] = []); if (!d.includes(f)) d.push(f); }
  // guerrillas pop up at a set space: if aliens are there (in sight), they ambush at once
  function popUp(st, g) {
    const c = g.c, x = g.at; if (!T(st, c, x).enter) { log(st, `${g.name}: ${sname(st, c, x)} is burning; nobody comes.`, c, 'card'); return; }
    const made = []; for (const k of ['g', 'h', 'f']) for (let i = 0; i < (g.u[k] || 0); i++) made.push(addUnit(st, HUMAN, c, x, k));
    fx(st, 'popup', { c, at: x, dice: g.dice || null, card: g.id, n: made.length });
    log(st, `${g.name} at ${sname(st, c, x)}${g.dice ? ` (rolled ${g.dice[0]} for district ${g.dice[0]}, ${g.dice[1]} for the letter)` : ''}: ${made.length} troops.`, c, 'card');
    const foes = aliensAt(st, c, x);
    if (foes.length) { const s = foes[0].o; battle(st, c, x, { ambush: true, popup: true }); afterBattleAt(st, c, x); }
  }

  // ---------------- the plan step ----------------
  const HUMAN_ACTS = ['move', 'dig', 'blow', 'barricade', 'rig', 'collapse', 'hwy', 'summit', 'dark', 'breach', 'survivors'];
  const ALIEN_ACTS = ['move', 'dig', 'blow', 'search', 'snatch', 'flatten', 'crater', 'strip'];
  function planError(st, s, p) {
    if (!p || typeof p !== 'object') return 'No plan.';
    const seat = st.seats[s];
    if (s !== HUMAN && seat.hidden) return hiddenPlanError(st, s, p);
    if (!Array.isArray(p.orders) || p.orders.length > 200) return 'That isn\'t a plan.';
    const used = new Set();
    for (const o of p.orders) {
      const e = orderError(st, s, o, used); if (e) return e;
    }
    if (s === HUMAN) {
      if (p.share != null) { const e = shareError(st, p.share, p.orders); if (e) return e; }
      const dk = p.orders.filter(o => o.act === 'dark').map(o => st.u.find(u => u.id === o.ids[0]).c); if (new Set(dk).size !== dk.length) return 'One dark order a city.';
    } else {
      if (p.combo != null) { const e = comboError(st, s, p.combo); if (e) return e; }
      if (p.spring != null) { const e = springError(st, s, p.spring); if (e) return e; }
    }
    return null;
  }
  // Share intel: your picks for at least 5 fields (with those verified); all right, they are verified; any wrong, a penalty.
  // It costs the city its round: your troops there hold still.
  function shareError(st, list, orders) {
    if (!Array.isArray(list) || list.length > st.cities.length) return 'That isn\'t a Share intel.';
    const cs = new Set();
    for (const sh of list) {
      if (!sh || !st.cities[sh.c] || !fighting(st, sh.c) || cs.has(sh.c)) return 'One Share intel a city.'; cs.add(sh.c);
      const s = st.cities[sh.c].seat; if (sh.s !== s) return 'Share intel about the aliens in that city.';
      const e = (st.guide[sh.c] || {})[s]; if (!e || !e.seen) return 'You haven\'t met them there yet.';
      const k = knowledge(st, sh.c, s); if (k.full) return 'You already know them fully.';
      if (darkNow(st, sh.c) && knowledge(st, sh.c, s).weak !== 'dark') return 'That city has gone dark: it can\'t share intel.';
      if (!sh.picks || typeof sh.picks !== 'object') return 'Pick values to share.';
      const fs = Object.keys(sh.picks); if (!fs.length) return 'Pick at least one new value.';
      for (const f of fs) { const v = sh.picks[f]; if (!st.seats[s].fields.includes(f) || f === 'marks') return 'They don\'t have that field.'; if (k.ver[f] != null) return 'That field is already verified.'; if (!R.FIELDS[f].values.includes(v)) return 'That isn\'t a value.'; if (((e.fo || {})[f] || []).includes(v)) return 'Your clues already rule that out.'; }
      if (k.count + fs.length < R.KNOW.share) return `Share intel needs at least ${R.KNOW.share} fields filled in.`;
      if ((orders || []).some(o => o.ids.some(id => { const u = st.u.find(q => q.id === id); return u && u.c === sh.c; }))) return 'Sharing intel takes the city\'s round: no orders there.';
    }
    return null;
  }
  function orderError(st, s, o, used) {
    if (!o || !Array.isArray(o.ids) || !o.ids.length) return 'An order needs units.';
    const acts = s === HUMAN ? HUMAN_ACTS : ALIEN_ACTS; if (!acts.includes(o.act)) return 'No such order.';
    const us = o.ids.map(id => st.u.find(u => u.id === id));
    if (us.some(u => !u || u.o !== s)) return 'Those aren\'t your units.';
    if (o.ids.some(id => used.has(id))) return 'One order a unit.'; o.ids.forEach(id => used.add(id));
    const c = us[0].c, at = us[0].at; if (us.some(u => u.c !== c || u.at !== at)) return 'Give one order to units on one space.';
    if (!fighting(st, c)) return 'That city is out of the war.';
    const p = CITY(st, c).spaces[at], sp = SP(st, c, at);
    if (o.act === 'move' || o.act === 'search' || o.act === 'snatch' || o.act === 'flatten' || o.act === 'strip') {
      if (!(o.to >= 0) || !CITY(st, c).spaces[o.to]) return 'Where to?';
      for (const u of us) if (!pathFor(st, u, o.to)) return `${UT(u).name} can't get to ${sname(st, c, o.to)} this round.`;
      if (o.act === 'snatch' && CITY(st, c).spaces[o.to].kind !== 'hood') return 'Take civilians from a neighborhood.';
      if (o.act === 'flatten' && !['strong', 'hood'].includes(CITY(st, c).spaces[o.to].kind)) return 'Flatten a stronghold or a neighborhood.';
      if (o.act === 'strip') { if (st.seats[s].site == null) return 'Lay a build site first: the salvage needs somewhere to go.'; if (!R.SALVAGE.kinds.includes(CITY(st, c).spaces[o.to].kind)) return 'Strip a big building, a stronghold, a neighborhood, the underground or a gateway.'; }
      return null;
    }
    if (o.act === 'dig') return null;
    if (o.act === 'survivors') return survivorsError(st, s, us, c, at);
    if (o.act === 'dark') return us.length === 1 ? null : 'One unit carries the word: the city goes dark (or lights up again).';
    if (o.act === 'blow') { if (p.kind !== 'relay' && p.kind !== 'gate') return 'Blow up a radio tower or a gateway (it cuts the lines through it).'; if (p.kind === 'relay' && st.cities[c].tower === 'gone') return 'The tower is already gone.'; return null; }
    if (o.act === 'barricade' || o.act === 'rig') { if (us.some(u => u.k !== 'g')) return 'Fighters do that.'; if (!T(st, c, at).hold) return 'Nothing to work with here.'; if (o.act === 'barricade' && sp.bar > 0) return 'Already barricaded.'; if (o.act === 'rig' && sp.rig) return 'Already rigged.'; return null; }
    if (o.act === 'collapse') { if (us.some(u => u.k !== 'g')) return 'Fighters do that.'; if (p.kind !== 'under' || sp.t !== 'ok') return 'Collapse a standing tunnel.'; return null; }
    if (o.act === 'summit') { if (us.length !== 1 || us[0].k !== 'g') return 'One fighter leads the summit.'; if (st.summitR > st.round - 3) return 'A summit can be held every 3 rounds.'; if (isolated(st, c)) return 'This city has no road out: its leaders can\'t travel.'; return null; }
    if (o.act === 'crater') { if (!adjAll(st, c, at).includes(o.to)) return 'Crater a road from where the unit stands.'; return null; }
    // breach: knock down an alien wall on a road from where the crew stands (2 units, or a Technical; scouts can't)
    if (o.act === 'breach') {
      const ei = CITY(st, c).edges.findIndex(e => (e.a === at && e.b === o.to) || (e.b === at && e.a === o.to));
      if (ei < 0) return 'Breach a wall on a road from where they stand.';
      if (!isAlien(st.cities[c].wall[ei])) return 'There is no wall on that road.';
      if (us.some(u => u.k === 'f')) return 'Scouts can\'t knock a wall down.';
      if (us.length < R.WALL.crew && !us.some(u => u.k === 'h')) return `It takes ${R.WALL.crew} fighters, or a Technical, to knock a wall down.`;
      return null;
    }
    if (o.act === 'hwy') {
      if (!st.cities[o.to] || o.to === c) return 'Which city?';
      if (st.curfew[c] === st.round) return 'Patrols everywhere: nobody leaves this city this round.';
      if (us.some(u => u.k === 'f')) return 'Scouts stay in their city.';
      const L = st.lines.find(l => (l.a === c && l.b === o.to) || (l.b === c && l.a === o.to));
      if (!L) return 'No line runs between those cities.';
      if (CITY(st, c).gw[L.t] !== at) return `Troops leave from ${CITY(st, c).spaces[CITY(st, c).gw[L.t]].name}.`;
      if (!lineOpen(st, L, c)) return L.blown ? 'That line is blown.' : 'The line is cut (a gateway is lost or wrecked).';
      if (!fighting(st, o.to)) return 'That city is out of the war.';
      return null;
    }
    return 'No such order.';
  }
  function comboError(st, s, k) {
    if (!k || !st.seats[k.b] || !isAlien(k.b) || k.b === s) return 'Who is the other race?';
    if (st.seats[s].quiet || st.seats[k.b].quiet) return 'The link between those cities is broken.';
    if (st.round < 3) return 'Combined attacks start in round 3, once the link is up.';
    if (!fighting(st, st.seats[k.b].c)) return 'That race is out of the war.';
    const def = comboDef(k.id); if (!def) return 'No such combined attack.';
    const key = [s, k.b].sort().join('-'); if ((st.combo[key] || -9) > st.round - 3) return 'That combined attack needs 3 rounds to recover.';
    if (k.cityOf !== s && k.cityOf !== k.b) return 'It strikes in one of the two cities.';
    const c = st.seats[k.cityOf].c; if (!CITY(st, c).spaces[k.at]) return 'Where?';
    if (def.kinds && !def.kinds.includes(CITY(st, c).spaces[k.at].kind)) return 'Not that kind of space.';
    return null;
  }
  // a hidden seat's plan is only its public part: strikes (units that show themselves), the seals of where the rest
  // went, and a combined attack
  function hiddenPlanError(st, s, p) {
    const c = st.seats[s].c, C = CITY(st, c);
    if (!p.uh || typeof p.uh !== 'object') return 'Seal where your units are.';
    for (let x = 0; x < C.spaces.length; x++) if (typeof p.uh[x] !== 'string') return 'Seal every space.';
    if (!Array.isArray(p.strikes) || p.strikes.length > 20) return 'That isn\'t a plan.';
    for (const k of p.strikes) {
      if (!k || !C.spaces[k.to] || !Array.isArray(k.u) || !k.u.length || k.u.length > 60) return 'That strike is broken.';
      if (k.u.some(v => !/^[ghf][12]$/.test(v))) return 'That strike is broken.';
      if (!T(st, c, k.to).enter) return 'Nobody goes into a fire.';
      if (!['strike', 'claim'].includes(k.act)) return 'No such strike.';
    }
    if (p.combo != null) { const e = comboError(st, s, p.combo); if (e) return e; }
    if (p.spring != null) { const e = springError(st, s, p.spring); if (e) return e; }
    return null;
  }

  // reveal: everything moves at once, then contact
  function resolvePlan(st) {
    const w = st.wait;
    st.own0 = st.cities.map(cs => cs.sp.map(s => s.own));
    st.stay0 = {}; for (const u of st.u) st.stay0[u.id] = u.at;
    // human works that happen before anyone moves: collapses and barricades
    const H = w.open[HUMAN];
    // going dark (or lighting up again) happens first: a city that goes dark this round can't be reached this round
    for (const o of (H && H.orders) || []) if (o.act === 'dark') { const u = st.u.find(q => q.id === o.ids[0]); if (!u) continue; const cs = st.cities[u.c]; cs.dark = !cs.dark; cs.dkR = st.round; log(st, cs.dark ? `🌑 ${CITY(st, u.c).name} goes dark: radios off, screens off, every signal cut. No intel shared and no Rally there while it lasts.` : `💡 ${CITY(st, u.c).name} lights up again: radios and the tower back on.`, u.c, 'human'); fx(st, 'dark', { c: u.c, on: cs.dark }); }
    // springs: sleepers opened, the gear taken (it drops its own orders and answers the alien seat now)
    for (const s of w.who) {
      if (!isAlien(s)) continue; const p = w.open[s]; if (!p || !p.spring) continue; const seat = st.seats[s], c = seat.c;
      for (const k of p.spring) {
        (seat.sprung || (seat.sprung = [])).push({ i: k.i, r: st.round });
        const u = st.u.find(q => q.id === k.id), src = u ? hijackSource(st, s, c, u.at) : null;
        if (!u || u.o !== HUMAN || !signalOn(st, c) || src == null) { log(st, `A signal reaches for your gear in ${CITY(st, c).name} and finds nothing it can hold.`, c, 'event'); fx(st, 'springFail', { c, s }); continue; }
        u.o = s; u.hj = { s, src, r: st.round, tell: R.TELLS[ihash(u.id, 'tell') % R.TELLS.length].id };
        decl(st, s, 'hijack'); observe(st, c, s, 'hijack');
        log(st, `📶 Your ${R.UNIT.human[u.k].one} at ${sname(st, c, u.at)} stops answering you, very politely. It follows other orders now.`, c, 'alien');
        fx(st, 'spring', { c, at: u.at, id: u.id, s, uk: u.k, src });
      }
    }
    const allOrders = [];
    for (const s of w.who) { if (isAlien(s) && st.seats[s].hidden) continue; const p = w.open[s]; for (const o of (p && p.orders) || []) { const ids = o.ids.filter(id => { const u = st.u.find(q => q.id === id); return u && u.o === s; }); if (ids.length) allOrders.push(Object.assign({ s }, o, { ids })); } }
    for (const o of allOrders) {
      const us = o.ids.map(id => st.u.find(u => u.id === id)).filter(Boolean); if (!us.length) continue; const c = us[0].c, at = us[0].at;
      for (const u of us) { u.ord = o.act; if (o.act === 'breach') u.brTo = o.to; }
      if (o.act === 'collapse') { setTerrain(st, c, at, 'caved', 'quake'); caveTunnels(st, c, at); log(st, `Fighters bring down the tunnels at ${sname(st, c, at)}.`, c, 'human'); }
      if (o.act === 'barricade') { SP(st, c, at).bar = 3; log(st, `Fighters barricade ${sname(st, c, at)}.`, c, 'human'); fx(st, 'barricade', { c, at }); }
      if (o.act === 'rig') { SP(st, c, at).rig = 1; log(st, `Fighters rig ${sname(st, c, at)} to blow.`, c, 'human'); fx(st, 'rig', { c, at }); }
      if (o.act === 'dig') for (const u of us) u.dug = st.round;
      if (o.act === 'summit') { st.summitAsk = { r: st.round, c, id: us[0].id }; }
    }
    // moves: every unit walks its path; a path blocked since the plan stops short
    const moves = [];
    for (const o of allOrders) {
      if (!['move', 'search', 'snatch', 'flatten', 'strip'].includes(o.act)) continue;
      for (const id of o.ids) {
        const u = st.u.find(q => q.id === id); if (!u) continue;
        const path = pathFor(st, u, o.to) || walkable(st, u, o.to);
        let end = u.at; for (const x of path.slice(1)) { if (!T(st, u.c, x).enter) break; end = x; }
        moves.push({ u, to: end, act: o.act, s: o.s });
      }
    }
    for (const m of moves) { if (m.to !== m.u.at) fx(st, 'move', { c: m.u.c, id: m.u.id, from: m.u.at, to: m.to, o: m.u.o }); m.u.at = m.to; if (m.act === 'search') m.u.srch = st.round; if (m.act === 'snatch' || m.act === 'flatten' || m.act === 'strip') m.u.ord = m.act; }
    // the salvage haulers drive on: up to R.SALVAGE.mv roads a round towards their build site (roads and bridges, never tunnels)
    for (const h of st.hauls) {
      const seat = st.seats[h.s], c = h.c; if (!fighting(st, c) || seat.site == null || h.at === seat.site) continue;
      for (let i = 0; i < (R.SALVAGE.mv || 1) && h.at !== seat.site; i++) {
        const step = haulStep(st, c, h.at, seat.site, h.s); if (step == null) break;
        fx(st, 'haul', { c, id: h.id, from: h.at, to: step, s: h.s, num: h.n }); h.at = step;
        if (humansAt(st, c, step).length && !aliensAt(st, c, step).some(u => u.o === h.s)) break;   // it runs into your people: it stops there
      }
      watched(st, c, h.at, h.s);   // a hauler driving past your people: they get a good look
    }
    // highway departures
    for (const o of allOrders) if (o.act === 'hwy') {
      const us = o.ids.map(id => st.u.find(u => u.id === id)).filter(Boolean); if (!us.length) continue; const c = us[0].c; const L = st.lines.find(l => (l.a === c && l.b === o.to) || (l.b === c && l.a === o.to));
      st.u = st.u.filter(u => !o.ids.includes(u.id));
      st.hw.push({ units: us.map(u => ({ id: u.id, o: u.o, k: u.k, hp: u.hp, vet: u.vet || undefined })).map(q => { if (!q.vet) delete q.vet; return q; }), to: o.to, t: L.t, r: st.round + 1, from: c });
      log(st, `🛣 ${us.length} troops take the ${L.t === 'hwy' ? 'highway' : 'rail line'} from ${CITY(st, c).name} to ${CITY(st, o.to).name} (they arrive next round).`, c, 'move');
      fx(st, 'depart', { c, to: o.to, n: us.length });
    }
    // craters (after moving, so the unit's own road still worked)
    for (const o of allOrders) if (o.act === 'crater') {
      const u = st.u.find(q => q.id === o.ids[0]); if (!u) continue; const C = CITY(st, u.c);
      const ei = C.edges.findIndex(e => e.t !== 'tunnel' && ((e.a === u.at && e.b === o.to) || (e.b === u.at && e.a === o.to)));
      if (ei >= 0 && !st.cities[u.c].cut[ei]) { st.cities[u.c].cut[ei] = 'crater'; decl(st, o.s, 'crater'); observe(st, u.c, o.s, 'crater'); log(st, `${cap(alienName(st, u.c, o.s))} blast the road ${C.spaces[u.at].n}-${C.spaces[o.to].n} into a crater.`, u.c, 'alien'); fx(st, 'road', { c: u.c, e: ei, cut: 'crater' }); }
    }
    // hidden seats: strikes show themselves at their targets
    for (const s of w.who) {
      if (!isAlien(s) || !st.seats[s].hidden) continue;
      const p = w.open[s], c = st.seats[s].c; st.uh[s] = Object.assign({}, p.uh); st.mark[s] = st.round + ':plan';
      p.strikes.forEach((k, i) => {
        k.u.forEach((v, j) => addUnit(st, s, c, k.to, v[0], { hp: +v[1], sf: 1, sk: `s${st.round}:${i}:${j}`, from: -1, ord: k.act === 'claim' ? 'claim' : 'move' }));
        st.trace.push({ c, at: k.to, what: k.act === 'claim' ? 'claim' : 'strike' });
        fx(st, 'strike', { c, at: k.to, s, n: k.u.length });
        sight(st, c, s); seeTypes(st, c, s, [...new Set(k.u.map(v => v[0]))]);
      });
    }
    // traps: a rigged space blows when aliens walk in
    st.cities.forEach((cs, c) => cs.sp.forEach((sp, x) => {
      if (!sp.rig) return; const foes = aliensAt(st, c, x); if (!foes.length) return;
      sp.rig = 0; let k = 0;
      for (const u of foes) if (d6(st) >= 4) { k++; u.hp--; }
      st.u = st.u.filter(u => u.hp > 0);
      setTerrain(st, c, x, 'rubble', 'blast');
      log(st, `💥 The rigged ${sname(st, c, x)} blows as the aliens walk in: ${k} hit.`, c, 'human'); fx(st, 'blast', { c, at: x, hits: k });
    }));
    // contact: what each alien seat must answer
    const probes = {};
    for (const s of w.who) {
      if (!isAlien(s)) continue;
      const c = st.seats[s].c, q = { gar: [], nodes: [], fight: false, shares: [], outs: [], node1: 0, combo: false };
      if (st.seats[s].hidden) for (let x = 0; x < CITY(st, c).spaces.length; x++) if (humansAt(st, c, x).length) q.gar.push(x);
      // where the humans look for link nodes
      const look = new Set();
      for (const u of st.u) if (u.o === HUMAN && u.c === c) look.add(u.at);
      if (radioOn(st, c)) { const kk = knowledge(st, c, s); for (const u of st.u) if (u.o === HUMAN && u.c === c && u.k === 'f') for (const y of within(st, c, u.at, kk.weak === 'signal' ? 2 : 1)) look.add(y); }
      if (st.seats[s].hidden) for (const y of revealSet(st, c)) look.add(y);
      q.look = [...look].sort((a, b) => a - b);
      ((H && H.share) || []).forEach((k, i) => { if (k.s === s) q.shares.push(st.shares.length + i); });
      for (const t of w.who) { const pc = w.open[t] && w.open[t].combo; if (isAlien(t) && pc && (t === s || pc.b === s)) q.combo = true; }
      st.req.forEach((r, i) => { if (r.s === s && !r.done) { if (r.kind === 'out') q.outs.push(i); if (r.kind === 'node') q.node1++; } });
      probes[s] = q;
      st.probes.push({ r: st.round, s, look: q.look });
    }
    for (const k of (H && H.share) || []) st.shares.push(Object.assign({ r: st.round }, J(k)));
    st.combosThis = {};
    for (const s of w.who) { const p = w.open[s]; if (isAlien(s) && p && p.combo) st.combosThis[s] = J(p.combo); }
    st.contact = probes;
    wait(st, 'answer');
    // seats with nothing to answer still answer (with nothing): the step is the same for everyone, so nobody can tell
    // from the wait who has something to hide
  }
  // the next space on a hauler's shortest road to the site (null: no road there now)
  // (it drives around spaces where your troops stand in the open, when it can; it can't see the hidden ones)
  function haulStep(st, c, from, to, s) {
    const seen = y => s != null && humansAt(st, c, y).some(u => !hiddenNow(st, u)) && !aliensAt(st, c, y).some(u => u.o === s);
    for (const avoid of [true, false]) {
      const prev = new Map([[from, -1]]), q = [from];
      while (q.length) { const x = q.shift(); if (x === to) break; for (const y of nbrs(st, c, x, 'wheel', s)) { if (prev.has(y) || !T(st, c, y).enter || (avoid && y !== to && seen(y))) continue; prev.set(y, x); q.push(y); } }
      if (!prev.has(to)) continue; let x = to; while (prev.get(x) !== from) x = prev.get(x); return x;
    }
    return null;
  }
  function newHaul(st, s, c, at, n) { const h = { id: st.hid++, s, c, at, n, r: st.round }; st.hauls.push(h); fx(st, 'load', { c, at, s, n, id: h.id }); return h; }
  // fall back when the planned path is blocked: walk as far as the plan's route goes
  function walkable(st, u, to) { return [u.at]; }
  function caveTunnels(st, c, x) { CITY(st, c).edges.forEach((e, i) => { if (e.t === 'tunnel' && (e.a === x || e.b === x)) st.cities[c].cut[i] = 'caved'; }); }
  function setTerrain(st, c, x, t, tc, owner, next) {
    const sp = SP(st, c, x), from = sp.t; if (from === t) return;
    // nobody rebuilds: a space only moves on (standing -> anything; burning -> rubble; growth and pens -> ruin)
    sp.t = t; sp.tc = tc || null;
    if (t === 'fire') sp.fire = st.round;
    if (R.TERRAIN[t].owned) sp.go = owner == null ? sp.go : owner; else sp.go = null;
    if (t === 'fire' && next) sp.fn = next; else delete sp.fn;
    if (!R.TERRAIN[t].hold) sp.own = null;
    if (t === 'rubble' || t === 'shell') { sp.bar = 0; if (sp.pris) { const C = CITY(st, c), y = adjAll(st, c, x).find(z => C.spaces[z].kind === 'hood') ; const n = sp.pris; if (sp.po != null) st.seats[sp.po].taken = Math.max(0, st.seats[sp.po].taken - n); if (y != null) SP(st, c, y).civ += n; log(st, `${n} prisoners escape the wreck of ${sname(st, c, x)}${y != null ? ` and hide in ${sname(st, c, y)}` : ''}.`, c, 'event'); const po = sp.po; sp.pris = 0; sp.po = null; if (po != null) witness(st, c, po, 'escape', x); } }
    if (from === 'pod' && st.caps) freeCaptives(st, c, x, st.caps.filter(q => q.c === c && q.at === x), 'escape');   // a wrecked pod: its captives get away
    const p = CITY(st, c).spaces[x];
    if (p.kind === 'relay' && (t === 'rubble' || t === 'shell') && st.cities[c].tower !== 'gone') { st.cities[c].tower = 'gone'; log(st, `📡 The radio tower in ${CITY(st, c).name} comes down.`, c, 'event'); }
    fx(st, 'terrain', { c, at: x, from, to: t, tc: sp.tc });
  }
  // a known clue a seat owes: rule out races, or show a node
  function ask(st, c, s, kind, n) { for (let i = 0; i < (n || 1); i++) st.req.push({ r: st.round, c, s, kind, done: false }); }

  // ---------------- contact: the aliens' answers ----------------
  // ans: { gar: [{ at, u, salt }], nodes: [{ i, at, salt }], params: [{ at, p }], shares: [{ i, wrong } or { i, salts }],
  //        outs: [{ i, f, v }], cadj }
  function contactNeed(st, s) { return st.contact[s] || null; }
  // the spaces where this seat will fight this round, given the garrisons it opens (it says how it fights at each)
  function fightSpaces(st, s, gar) {
    const c = st.seats[s].c, extra = new Set((gar || []).filter(g => g.u.length).map(g => g.at)), C = CITY(st, c), out = [];
    for (let x = 0; x < C.spaces.length; x++) {
      const al = aliensAt(st, c, x).filter(u => u.o === s).length || extra.has(x); if (!al) continue;
      const hs = humansAt(st, c, x); if (!hs.length) continue;
      const searched = aliensAt(st, c, x).some(u => u.o === s && u.srch === st.round);
      if (hs.some(h => !hiddenNow(st, h)) || searched) out.push(x);
    }
    return out;
  }
  const willFight = (st, s, gar) => fightSpaces(st, s, gar).length > 0;
  // the battle situation with the garrisons it opens (gar units are [kind+hp])
  function ctxWith(st, s, x, gar) { const g = (gar || []).find(q => q.at === x); return ctxFor(st, st.seats[s].c, x, s, g ? g.u : null); }
  function paramsError(p) {
    if (!p || typeof p !== 'object') return 'Say how you fight.';
    for (const f of R.WHEN_FIELDS) if (typeof p[f] !== 'boolean') return 'Say how you fight.';
    for (const f of R.MODE_FIELDS) if (p[f] !== null && !Object.values(R.FIELDS[f].map).includes(p[f])) return 'Say how you fight.';
    if (![0, 1, 2].includes(p.sv) || ![0, -1, -2].includes(p.wv) || ![-1, 0, 1].includes(p.tm)) return 'Say how you fight.';
    return null;
  }
  function answerError(st, s, ans) {
    if (!ans || typeof ans !== 'object') return 'No answer.';
    const q = st.contact[s] || { gar: [], look: [], shares: [], outs: [], node1: 0 }, seat = st.seats[s], c = seat.c;
    // garrisons where humans walked in (hidden seats): every one opened, and each must match its seal
    const gar = ans.gar || [];
    if (!Array.isArray(gar) || gar.length !== q.gar.length) return 'Open every space the humans walked into.';
    for (const g of gar) { if (!q.gar.includes(g.at) || !Array.isArray(g.u)) return 'Open only the spaces the humans walked into.'; if (simHash({ c, at: g.at, u: g.u.slice().sort() }, g.salt) !== st.uh[s][g.at]) return 'That space doesn\'t match its seal.'; }
    // nodes: any opened must match a live, unrevealed slot and be where the humans looked (or answer an intel request)
    const nodes = ans.nodes || []; if (!Array.isArray(nodes)) return 'Bad nodes.';
    let extra = 0;
    for (const n of nodes) {
      if (!seat.nh || !(n.i >= 0) || n.i >= seat.nh.length || seat.nd[n.i] || seat.nk.some(k => k.i === n.i)) return 'No such node.';
      if (simHash({ node: n.at, c }, n.salt) !== seat.nh[n.i]) return 'That node doesn\'t match its seal.';
      if (!q.look.includes(n.at)) extra++;
    }
    if (extra > q.node1) return 'Show only the nodes the humans found.';
    // how it fights: once for every space it fights at
    const fs = fightSpaces(st, s, gar), pr = ans.params || [];
    if (!Array.isArray(pr) || pr.length !== fs.length) return 'Say how you fight at every battle.';
    for (const b of pr) { if (!b || !fs.includes(b.at)) return 'You aren\'t fighting there.'; const e = paramsError(b.p); if (e) return e; }
    if (new Set(pr.map(b => b.at)).size !== pr.length) return 'Once a battle.';
    // Share intel about this seat: either how many are wrong, or the salts that prove them right
    const v = ans.shares || []; if (!Array.isArray(v) || v.length !== q.shares.length) return 'Answer every Share intel.';
    for (const x of v) {
      const k = st.shares[x.i]; if (!k || k.s !== s || !q.shares.includes(x.i)) return 'No such Share intel.';
      if (x.salts) { for (const f in k.picks) if (!x.salts[f] || simHash({ f, v: k.picks[f] }, x.salts[f]) !== seat.fh[f]) return 'That isn\'t your value.'; }
      else if (!(x.wrong >= 1) || x.wrong > Object.keys(k.picks).length || x.wrong % 1) return 'Say how many are wrong.';
    }
    // clues owed: one value ruled out per request (never the truth: the audit checks)
    const o = ans.outs || []; if (!Array.isArray(o) || o.length !== q.outs.length) return 'Answer every clue you owe.';
    for (const x of o) { const r = st.req[x.i]; if (!r || r.s !== s || !q.outs.includes(x.i)) return 'No such clue.'; if (x.f != null && (!seat.fields.includes(x.f) || x.f === 'marks' || !R.FIELDS[x.f].values.includes(x.v))) return 'No such value.'; if (r.fields && !witnessFieldOk(st, r, x.f, o.length)) return 'A witness speaks to the traits a battle rarely shows.'; }
    // a combined attack: how its teamwork bends the dice
    if (q.combo ? ![-1, 0, 1].includes(ans.cadj) : ans.cadj != null) return 'Say how your teamwork bends the combined attack.';
    // flickers: every alien seat says which of your Technicals and Scouts in its city flicker (usually none); the audit
    // checks them against its sleepers
    if (st.taps) { const fl = ans.flick; if (!Array.isArray(fl) || fl.length > 12 || new Set(fl).size !== fl.length) return 'Say which gear flickers.'; for (const id of fl) { const u = st.u.find(q => q.id === id); if (!u || u.o !== HUMAN || u.c !== c || !R.HIJACK.kinds.includes(u.k)) return 'That isn\'t gear in your city.'; } }
    else if (ans.flick != null && (!Array.isArray(ans.flick) || ans.flick.length)) return 'No gear taps in this war.';
    return null;
  }
  function resolveContact(st) {
    const w = st.wait;
    st.cadjLog = st.cadjLog || [];
    if (st.taps) {
      reachLog(st, 'a');
      for (const s of w.who) for (const id of (w.open[s] || {}).flick || []) {
        const u = st.u.find(q => q.id === id); if (!u) continue; const tell = R.TELLS[ihash(u.id, 'tell') % R.TELLS.length];
        st.flk.push({ r: st.round, c: u.c, id, s });
        log(st, `📻 ${tell.name} on your ${R.UNIT.human[u.k].one} at ${sname(st, u.c, u.at)}. ${tell.line}`, u.c, 'guide'); fx(st, 'flicker', { c: u.c, at: u.at, id, tell: tell.id, uk: u.k });
      }
    }
    for (const s of w.who) {
      const a = w.open[s] || {}, seat = st.seats[s], c = seat.c, q = st.contact[s] || {};
      // the situations are read before anyone surfaces, as the seat's device read them
      const ctxs = {}; for (const b of a.params || []) ctxs[b.at] = ctxWith(st, s, b.at, a.gar);
      (a.gar || []).forEach(g => { g.u.forEach((v, j) => addUnit(st, s, c, g.at, v[0], { hp: +v[1], sf: 1, sk: `g${st.round}:${g.at}:${j}` })); if (g.u.length) { st.trace.push({ c, at: g.at, what: 'found' }); fx(st, 'surface', { c, at: g.at, s, n: g.u.length }); sight(st, c, s); seeTypes(st, c, s, [...new Set(g.u.map(v => v[0]))]); } });
      if (a.gar && a.gar.length) st.mark[s] = st.round + ':answer';
      for (const n of a.nodes || []) { seat.nk.push({ i: n.i, at: n.at, r: st.round }); fx(st, 'node', { c, at: n.at, s }); log(st, `📍 A link node of ${alienName(st, c, s)} found at ${sname(st, c, n.at)}.`, c, 'guide'); }
      for (const b of a.params || []) { st.bp[c + ':' + b.at] = { s, p: J(b.p), ctx: ctxs[b.at] }; st.plog.push({ r: st.round, s, at: b.at, p: J(b.p), ctx: ctxs[b.at] }); }
      (a.shares || []).forEach(x => {
        const k = st.shares[x.i], e = guideEntry(st, k.c, s), n = Object.keys(k.picks).length;
        if (x.salts) {
          k.ok = true; e.ver = e.ver || {}; for (const f in k.picks) e.ver[f] = k.picks[f];
          log(st, `✅ Intel confirmed in ${CITY(st, k.c).name}: ${n} field${n > 1 ? 's' : ''} verified about ${alienName(st, k.c, s)}.`, k.c, 'guide');
          fx(st, 'intel', { c: k.c, s, ok: true, fields: Object.keys(k.picks) });
        } else {
          k.ok = false; k.wrong = x.wrong; st.trigNow[s] = Object.assign(st.trigNow[s] || {}, { intelFails: 1 });
          const pen = d6(st) <= 3 ? R.INTEL_PENALTY[0] : R.INTEL_PENALTY[1]; k.pen = pen.id;
          if (pen.id === 'wave') seat.extra = (seat.extra || 0) + 3; else st.cities[k.c].badUntil = st.round + 1;
          log(st, `❌ Intel wrong in ${CITY(st, k.c).name}: ${x.wrong} of your ${n} picks ${x.wrong > 1 ? 'are' : 'is'} wrong (not which). ${pen.name}: ${pen.line}`, k.c, 'guide');
          fx(st, 'intel', { c: k.c, s, ok: false, wrong: x.wrong, num: n, pen: pen.id, fields: Object.keys(k.picks) });
        }
      });
      (a.outs || []).forEach(x => { const r = st.req[x.i]; r.done = true; if (x.f != null) { st.outs.push({ s, f: x.f, v: x.v, r: st.round }); ruleOut(st, r.c, s, x.f, [x.v], false, r.wit ? 'witness' : 'study'); } if (r.wit) { const w = (st.wit || []).find(q => q.id === r.wit); if (w) { w.f = x.f; w.v = x.v; } } });
      if (q.combo) { st.cadj[s] = a.cadj; st.cadjLog.push({ r: st.round, s, adj: a.cadj }); }
      st.req.forEach(r => { if (r.s === s && r.kind === 'node' && !r.done) r.done = true; });
    }
    st.req = st.req.filter(r => !r.done);
    checkKnow(st);
    finishRound(st);
  }

  // ---------------- battles, missions, the city check ----------------
  // to-hit number of a unit in a battle (ctx: { s, defender, p: the race's params, k: Field Guide, x: the situation,
  // e: the effects after your counters, came: you came in })
  // why (optional, presentation only): an array that collects each change to the number, in words, { t, n } with n the
  // change to the die needed (-1 = better). Changes that come from the race's secret traits are lumped as 'tactics', so
  // the words never say more than the dice already show.
  function hitOf(st, u, ctx, why) {
    const c = u.c, x = u.at, sp = SP(st, c, x), p = CITY(st, c).spaces[x], P = ctx.p || NOP(), k = ctx.k || knowledge(st, c, ctx.s);
    const ef = ctx.e || effectsOf(P, k, ctx.x || {}), e = ef.eff;
    let h = u.vet ? 4 : UT(u).hit;
    const def = ctx.defender === (u.o === HUMAN ? 'h' : 'a');
    const w = why ? (t, n) => why.push({ t, n }) : () => {};
    if (u.vet) w('veteran', UT(u).hit - 4 > 0 ? -(UT(u).hit - 4) : 0);
    if (u.o === HUMAN) {
      if (def && p.kind === 'strong' && sp.t === 'ok' && !e.walls) { h--; w('stronghold walls', -1); }
      if (u.dug === st.round && !e.senses) { h--; w('dug in', -1); }
      if (def && sp.bar > 0 && !e.senses) { h--; w('barricade', -1); }
      if (sp.t === 'rubble' && u.k === 'g') { const h0 = h; h = k.weak === 'maze' ? Math.min(h - 1, 3) : h - 1; w('rubble cover', h - h0); }
      let tac = 0;
      if (e.lure && ctx.came) { h++; tac++; }
      if (e.cover) { h++; tac++; }
      if (tac) w('their tactics (a Field Guide clue)', tac);
      if (ef.press) { h--; w('your counter-move', -1); }
      if (k.full) { h--; w('fully known', -1); }
      if (st.round <= (st.cities[c].badUntil || 0)) { h++; w('wrong intel', 1); }
      if (st.morale === st.round) { h--; w('high morale', -1); }
    } else {
      if (def && p.kind === 'strong' && sp.t === 'ok' && sp.own === u.o) { h--; w('stronghold walls', -1); }
      if ((R.TERRAIN[sp.t] || {}).cover === 'owner' && sp.go === u.o) { h--; w('its own ground', -1); }
      if (u.dug === st.round) { h--; w('dug in', -1); }
      let tac = 0;
      if (e.fierce) { h--; tac--; }
      if (e.shaken) { h++; tac++; }
      h -= (P.sv || 0) + (P.wv || 0) + (P.tm || 0); tac -= (P.sv || 0) + (P.wv || 0) + (P.tm || 0);
      if (tac) w('their tactics (a Field Guide clue)', tac);
      if (enraged(st, u.o)) { h -= R.PROVOKE.hit; w('enraged', -R.PROVOKE.hit); }   // enraged: it fights harder while its rage lasts
    }
    return Math.max(2, Math.min(6, h));
  }
  function casualty(list) {
    const order = u => (u.k === 'g' && !u.vet ? 0 : u.k === 'f' ? 1 : u.k === 'g' ? 3 : 2);
    return list.slice().sort((a, b) => order(a) - order(b) || a.id - b.id)[0];
  }
  // one battle at space x of city c: humans against the alien seat there. opts.ambush: humans fire first
  // How the aliens fight comes from their secret field values (declared at contact, checked by the audit); a verified
  // field's counter works once 5 fields are verified; a fully known race loses first strike and fights you one worse.
  function battle(st, c, x, opts) {
    opts = opts || {};
    let A = aliensAt(st, c, x); if (!A.length) return null;
    const s = A[0].o; A = A.filter(u => u.o === s);
    const searched = A.some(u => u.srch === st.round), kw = knowledge(st, c, s);
    let H = humansAt(st, c, x).filter(u => opts.popup || searched || !hiddenNow(st, u));
    if (!H.length) return null;
    if (st.storm[c] === st.round) { H = H.filter(u => !UT(u).fly); A = A.filter(u => !UT(u).fly); if (!H.length || !A.length) return null; }
    const bp = !opts.popup && st.bp[c + ':' + x] && st.bp[c + ':' + x].s === s ? st.bp[c + ':' + x] : null;
    const bx = bp ? bp.ctx : ctxFor(st, c, x, s), P0 = bp ? bp.p : NOP();
    const own0 = st.own0 ? st.own0[c][x] : SP(st, c, x).own;
    const hStay = H.some(u => (st.stay0 || {})[u.id] === x && u.from === x), aStay = A.some(u => !u.sf && u.from === x) || (A.some(u => u.sk && u.sk[0] === 'g'));
    const defender = opts.popup ? 'a' : (own0 === HUMAN && hStay) ? 'h' : (own0 === s && aStay) ? 'a' : hStay && !aStay ? 'h' : aStay && !hStay ? 'a' : null;
    // what it does here, after your counters (a countered first strike swaps to you)
    const ef = effectsOf(P0, kw, bx), e = ef.eff, countered = ef.countered;
    const ctx = { s, defender, p: P0, k: kw, x: bx, e: ef, came: !hStay };
    // what this battle can set off for "Provoked by" (public facts): its own works attacked, a night raid
    const pt = st.ptrigNow[s] || (st.ptrigNow[s] = {});
    if ((R.TERRAIN[SP(st, c, x).t] || {}).owned && SP(st, c, x).go === s) pt.homeHit = 1;
    if (st.round % 2 === 0 && (opts.popup || !hStay)) pt.nightRaid = 1;
    const hadH = H.some(u => u.k === 'h');
    // for the screen (presentation only, no dice): who stood where, each unit's number and why, how it started
    const look = u => { const why = []; const need = hitOf(st, u, ctx, why); const q = { id: u.id, k: u.k, hp: u.hp, need, why: why.filter(m => m.n) }; if (u.vet) q.vet = 1; if (u.hj) q.hj = 1; return q; };
    const show = { hu: H.map(look), au: A.map(look), hCame: !hStay, aCame: !aStay, searched: !!searched, popup: !!opts.popup, ambush: !!opts.ambush || (st.ambush === st.round && !st.ambushUsed && !opts.popup), terr: SP(st, c, x).t, kind: CITY(st, c).spaces[x].kind };
    // first strike: yours from an ambush, from rubble, or once they are fully known; theirs from its timing
    let hFirst = !!opts.ambush || (st.ambush === st.round && !st.ambushUsed) || (SP(st, c, x).t === 'rubble' && H.some(u => u.k === 'g')) || kw.full || ef.swap;
    if (st.ambush === st.round && !st.ambushUsed && !opts.popup) st.ambushUsed = true;
    let aFirst = !!e.first && !kw.full;
    if (hFirst && aFirst) hFirst = false;
    const capOn = !!e.capture;
    let shield = e.formation ? 1 : 0;
    const rounds = [], cap = []; let hLoss = 0, aLoss = 0, hfLoss = 0;
    const fire = (side) => { const shooters = side === 'h' ? H : A; return shooters.map(u => ({ id: u.id, d: d6(st), need: hitOf(st, u, ctx) })); };
    const take = (side, hits) => {
      if (side === 'a' && shield && hits > 0) { hits--; shield = 0; }   // its formation soaks the first hit
      for (let i = 0; i < hits; i++) {
        const list = side === 'h' ? H : A; if (!list.length) break; const v = casualty(list); v.hp--;
        if (v.hp <= 0) {
          if (side === 'h') { H = H.filter(u => u !== v); hLoss++; if (v.k === 'f') hfLoss++; if (capOn && v.k === 'g' && d6(st) >= (R.KNOW.capture || 3)) cap.push(v); } else { A = A.filter(u => u !== v); aLoss++; if (v.k === 'h' && !v.hj) pt.leaderKilled = 1; }
          st.u = st.u.filter(u => u !== v);
        }
      }
    };
    let aBack = false;
    for (let r = 0; r < 3 && H.length && A.length; r++) {
      const ex = { first: hFirst ? 'h' : aFirst ? 'a' : null };
      if (hFirst || aFirst) {
        const firstSide = hFirst ? 'h' : 'a', other = hFirst ? 'a' : 'h';
        const d1 = fire(firstSide), n1 = d1.filter(q => q.d >= q.need).length; take(other, n1);
        const d2 = fire(other), n2 = d2.filter(q => q.d >= q.need).length; take(firstSide, n2);
        ex[firstSide] = d1; ex[other] = d2; ex[firstSide + 'n'] = n1; ex[other + 'n'] = n2;
        hFirst = false; aFirst = false;   // first strike is for the first exchange only
      } else {
        const dh = fire('h'), da = fire('a'), nh = dh.filter(q => q.d >= q.need).length, na = da.filter(q => q.d >= q.need).length;
        take('a', nh); take('h', na); Object.assign(ex, { h: dh, a: da, hn: nh, an: na });
      }
      rounds.push(ex);
      // a race that falls back pulls out after the first exchange (a known one is fired on as it goes)
      if (e.fallBack && H.length && A.length) {
        ex.aBack = true; aBack = true;
        if (ef.volley) { let k = 0; for (const u of H) if (d6(st) >= 5) k++; take('a', k); ex.volley = k; }
        break;
      }
    }
    // prisoners: people taken alive go to their nearest pen (or their ship)
    if (cap.length) { const n = cap.length; takePrisoners(st, c, x, s, n, 'f'); log(st, `${n} of your people are taken alive.`, c, 'battle'); }
    let win = !H.length && A.length ? 'a' : !A.length && H.length ? 'h' : !A.length && !H.length ? 'none' : 'both';
    // both still standing: the side that came in falls back to where it started
    const fallBack = (list) => { const out = []; for (const u of list) { const back = u.from != null && u.from >= 0 && u.from !== x ? u.from : null; if (back != null) { u.at = back; out.push(u); } } return out; };
    let fell = [];
    if (win === 'both') {
      const hCame = !hStay, aCame = !aStay;
      if (aBack) { const back = fallBack(A); if (back.length < A.length && hCame) fell = fallBack(H); }
      else if (hCame) fell = fallBack(H);
      else if (aCame) fallBack(A);
      // pursuit: those who fall back are fired on (unless you know when it gives chase)
      if (e.chase && fell.length) { let k = 0; for (const u of A) if (d6(st) >= 5) k++; for (let i = 0; i < k && fell.length; i++) { const v = casualty(fell); v.hp--; if (v.hp <= 0) { fell = fell.filter(q => q !== v); st.u = st.u.filter(q => q !== v); hLoss++; } } if (k) rounds.push({ chase: k }); }
    }
    if (fell.length) witness(st, c, s, 'retreat', fell[0].at);   // the ones who fell back saw them up close: a witness
    // salvage: a race that salvages its wrecks rebuilds one where it still stands
    let salv = 0; if (e.salvage && aLoss && A.length) { addUnit(st, s, c, A[0].at, 'g', A[0].sf ? { sf: 1, sk: `v${st.round}:${x}` } : null); salv = 1; }
    const res = Object.assign({ c, at: x, s, rounds, hLoss, aLoss, captured: cap.length, win, defender, p: P0, countered: [...new Set(countered)], full: kw.full, salv }, show);
    if (win === 'h') st.won[c + ':' + x] = (st.won[c + ':' + x] || 0) + aLoss;
    // what this battle can set off for its reward (public facts)
    const tn = st.trigNow[s] || (st.trigNow[s] = {}); tn.fought = 1; if (aLoss) tn.lost = 1; if (win === 'a' && hadH) tn.beatTrucks = 1; if (hfLoss) tn.scoutKill = 1;
    fx(st, 'battle', res);
    log(st, `⚔ ${sname(st, c, x)}: your ${hLoss ? `losses ${hLoss}` : 'troops hold'}, ${alienName(st, c, s)} lose ${aLoss}${win === 'h' ? ' — you win' : win === 'a' ? ' — they win' : ''}.`, c, 'battle');
    if (res.countered.length) log(st, `🗝 Your Field Guide pays off at ${sname(st, c, x)}: ${res.countered.map(f => R.FIELDS[f].name).join(', ')} countered.`, c, 'guide');
    // clues: how it fought rules values out; destroying units lets you study the wreck; a capture is a strong clue
    sight(st, c, s); seeTypes(st, c, s, [...new Set(A.map(u => u.k))]);
    if (bp) battleClue(st, c, s, x, P0, bx, st.disg[s] === st.round);
    if (searched) { decl(st, s, 'search'); observe(st, c, s, 'search'); }
    if (aLoss && (st.studied[c + ':' + s] || -9) <= st.round - 3) { st.studied[c + ':' + s] = st.round; ask(st, c, s, 'out', 1); }
    if (win === 'h' && aLoss >= 2 && d6(st) >= 6) { ask(st, c, s, 'out', 1); ask(st, c, s, 'node', 1); guideEntry(st, c, s).weak = 1; log(st, `🧪 An alien is taken alive at ${sname(st, c, x)}: it will talk (strong clue).`, c, 'guide'); fx(st, 'captive', { c, at: x, s }); }
    return res;
  }
  // people taken alive (kind 'f': your fighters; else civilians): to its nearest pen; a race that grows pods holds them
  // in its nearest pod (or where they were taken, if it has none standing) on a countdown; else on its ship
  function takePrisoners(st, c, x, s, n, kind) {
    const C = CITY(st, c); let best = null, bd = 99;
    const near = t => { best = null; bd = 99; for (let y = 0; y < C.spaces.length; y++) { const sp = SP(st, c, y); if (sp.t === t && sp.go === s) { const d = dist(st, c, x, y); if (d < bd) { bd = d; best = y; } } } return best; };
    if (near('pen') != null) { const sp = SP(st, c, best); sp.pris += n; sp.po = s; st.seats[s].taken += n; return; }
    if (st.seats[s].pods) { const y = near('pod'); holdCaptives(st, c, y != null ? y : x, s, n, kind === 'f' ? n : 0); return; }
    st.seats[s].ship += n; st.seats[s].taken += n;
  }
  // captives sealed into a pod: shipped off for good at the end of round `due` unless the humans hold that space alone
  // first (public: the countdown is pressure everyone sees)
  function holdCaptives(st, c, at, s, n, f) {
    if (!n) return; const k = { id: st.cid++, s, c, at, n, f: f || 0, r: st.round, due: st.round + R.POD.timer }; st.caps.push(k);
    log(st, `🍇 ${n} ${n > 1 ? 'people are' : 'person is'} sealed into ${SP(st, c, at).t === 'pod' ? 'the pod at' : 'a cluster at'} ${sname(st, c, at)}. Get them out within ${R.POD.timer} rounds, or they are gone.`, c, 'alien');
    fx(st, 'held', { c, at, s, num: n, f: k.f, due: k.due, id: k.id });
  }
  // captives freed (a rescue, or a pod wrecked): your fighters join you again, civilians go back to a neighborhood
  function freeCaptives(st, c, x, list, how) {
    let n = 0, f = 0; const C = CITY(st, c);
    for (const k of list) {
      st.caps = st.caps.filter(q => q !== k); n += k.n;
      const join = how === 'rescue' && T(st, c, x).enter ? k.f : 0; f += join;
      for (let i = 0; i < join; i++) addUnit(st, HUMAN, c, x, 'g');
      const civ = k.n - join, y = C.spaces[x].kind === 'hood' && SP(st, c, x).t === 'ok' ? x : adjAll(st, c, x).concat(C.spaces.map(p => p.i)).find(z => C.spaces[z].kind === 'hood' && SP(st, c, z).t === 'ok');
      if (civ && y != null) SP(st, c, y).civ += civ;
      if (how === 'rescue') { const pt = st.ptrigNow[k.s] || (st.ptrigNow[k.s] = {}); pt.rescue = 1; }
    }
    if (!n) return 0;
    const s = list[0].s;
    log(st, how === 'rescue' ? `🔓 ${n} ${n > 1 ? 'captives' : 'captive'} freed at ${sname(st, c, x)} in time${f ? ` (${f} of your fighters join you again)` : ''}.` : `${n} ${n > 1 ? 'captives escape' : 'captive escapes'} the wreck of ${sname(st, c, x)}.`, c, 'mission');
    fx(st, 'podFree', { c, at: x, s, num: n, f, how });
    witness(st, c, s, how === 'rescue' ? 'pod' : 'escape', x);   // what they saw in there: a witness
    return n;
  }
  function dist(st, c, a, b) { const seen = new Map([[a, 0]]), q = [a]; while (q.length) { const x = q.shift(); if (x === b) return seen.get(x); for (const y of adjAll(st, c, x)) if (!seen.has(y)) { seen.set(y, seen.get(x) + 1); q.push(y); } } return 99; }

  function combo(st, s, k) {
    const c = st.seats[k.cityOf].c, x = k.at, def = comboDef(k.id), key = [s, k.b].sort().join('-');
    st.combo[key] = st.round;
    decl(st, s, 'combo:' + k.id); decl(st, k.b, 'combo:' + k.id);
    log(st, `🔗 Combined attack in ${CITY(st, c).name}: ${def.name || k.id} at ${sname(st, c, x)}.`, c, 'alien');
    const res = { c, at: x, s, b: k.b, id: k.id, name: def.name, hits: 0, taken: 0 };
    const adj = (st.cadj[s] || 0) + (st.cadj[k.b] || 0); res.adj = adj;
    for (const who of [s, k.b]) { st.comboR[who] = st.round; const tn = st.trigNow[who] || (st.trigNow[who] = {}); tn.comboLands = 1;
      // teamwork shows in a combined attack: values that would have bent the dice otherwise are ruled out
      if (st.disg[who] !== st.round && st.cadj[who] != null) { const gone = (guideEntry(st, c, who).fo || {}).team || [], left = R.FIELDS.team.values.filter(v => comboAdj(v) !== st.cadj[who] && !gone.includes(v)); if (left.length) ruleOut(st, c, who, 'team', pickOut(st, left, 'team' + who), false, 'combo'); } }
    if (def.bomb) { let hits = 0; const H = humansAt(st, c, x).filter(u => def.bomb.hidden || !hiddenNow(st, u)); for (let i = 0; i < Math.max(1, def.bomb.dice + adj); i++) if (d6(st) >= def.bomb.hit) hits++; let left = H.slice(); for (let i = 0; i < hits && left.length; i++) { const v = casualty(left); v.hp--; if (v.hp <= 0) { left = left.filter(q => q !== v); st.u = st.u.filter(q => q !== v); } } res.hits = hits; }
    // a pod grown on the space for the race whose city it strikes (before the snatch, so the people taken go into it)
    if (def.pod) { const cs0 = st.cities[c].seat, sp0 = SP(st, c, x); if (R.POD.kinds.includes(CITY(st, c).spaces[x].kind) && R.POD.on.includes(sp0.t) && (def.past || !humansAt(st, c, x).length)) { setTerrain(st, c, x, 'pod', null, cs0); if (!humansAt(st, c, x).length) sp0.own = cs0; st.seats[cs0].pods = (st.seats[cs0].pods || 0) + 1; res.pod = 1; fx(st, 'pod', { c, at: x, s: cs0 }); } }
    if (def.snatch) { const sp = SP(st, c, x), taker = st.cities[c].seat; if (def.past || !humansAt(st, c, x).some(u => !hiddenNow(st, u))) { const n = Math.min(def.snatch, sp.civ); if (n) { sp.civ -= n; takePrisoners(st, c, x, taker, n); res.taken = n; } } }
    if (def.rubble && !humansAt(st, c, x).length && ['strong', 'hood'].includes(CITY(st, c).spaces[x].kind) && SP(st, c, x).t === 'ok') setTerrain(st, c, x, 'rubble', 'bombed');
    // the stage-2 effects, done for the race whose city it strikes (cs: its seat)
    const cs = st.cities[c].seat, sp = SP(st, c, x), kind = CITY(st, c).spaces[x].kind, clear = def.past || !humansAt(st, c, x).length;
    if (def.strip && clear && R.SALVAGE.kinds.includes(kind) && R.SALVAGE.from.includes(sp.t)) { setTerrain(st, c, x, 'shell', 'stripped'); res.stripped = 1; if (st.seats[cs].site != null) newHaul(st, cs, c, x, def.haul || R.SALVAGE.give[kind] || 1); }
    if (def.nest && clear && R.NEST.on.includes(sp.t)) { setTerrain(st, c, x, 'nest', null, cs); if (!humansAt(st, c, x).length) sp.own = cs; res.nested = 1; }
    if (def.wire && clear && sp.t === 'ok') { setTerrain(st, c, x, 'wired', null, cs); if (!humansAt(st, c, x).length) sp.own = cs; res.wired = 1; }
    if (def.breed && !st.seats[cs].hidden) { for (let i = 0; i < def.breed; i++) addUnit(st, cs, c, x, 'g'); res.bred = def.breed; }
    if (def.jam) { st.jam[c] = st.round + def.jam; res.jam = 1; log(st, `📵 The radio in ${CITY(st, c).name} goes quiet: nothing gets through there next round.`, c, 'event'); }
    if (def.cut) { CITY(st, c).edges.forEach((e, i) => { if (e.t !== 'tunnel' && (e.a === x || e.b === x) && !st.cities[c].cut[i]) { st.cities[c].cut[i] = 'crater'; fx(st, 'road', { c, e: i, cut: 'crater' }); } }); res.cut = 1; }
    // walls go up on the roads into the space, for the race whose city it strikes (the roads into the tower and the
    // gateways first)
    if (def.wall) { const C = CITY(st, c), wl = st.cities[c].wall; const es = C.edges.map((e, i) => i).filter(i => (C.edges[i].a === x || C.edges[i].b === x) && wl[i] == null && !st.cities[c].cut[i]).sort((a, b) => (C.ring.includes(b) ? 1 : 0) - (C.ring.includes(a) ? 1 : 0) || a - b).slice(0, def.wall); for (const i of es) buildWall(st, c, i, cs); res.walls = es.length; }
    // clues: the two races show themselves in the city struck (and the visitors are sighted there)
    sight(st, c, s); sight(st, c, k.b);
    // the clue a combined attack leaves: those two are the pair of races it belongs to (every other race ruled out)
    for (const who of [s, k.b]) { const e = guideEntry(st, c, who); if (st.disg[who] === st.round && !e.id) continue; for (const r of R.allRaces()) if (!def.pair.includes(r) && !e.out.includes(r)) e.out.push(r); autoFill(st, c, who); }
    fx(st, 'clue', { c, s, pair: def.pair });
    fx(st, 'combo', res);
  }

  // after battles at a space: who holds it, and what the aliens there do to it
  function afterBattleAt(st, c, x) {
    const sp = SP(st, c, x), p = CITY(st, c).spaces[x], t = T(st, c, x);
    const H = humansAt(st, c, x), A = aliensAt(st, c, x);
    if (H.length && !A.length) { if (t.hold) sp.own = HUMAN; }
    else if (A.length && !H.length) {
      const s = A[0].o;
      if (t.hold) { const was = sp.own; sp.own = s; if (was !== s && st.seats[s].hidden && A.some(u => u.ord === 'claim') && ['strong', 'relay'].includes(p.kind)) { decl(st, s, 'claim'); observe(st, c, s, 'claim'); log(st, `Something takes ${sname(st, c, x)} and holds it.`, c, 'alien'); } }
      // snatch: carried off from a neighborhood
      if (A.some(u => u.ord === 'snatch') && p.kind === 'hood' && sp.civ > 0) {
        let n = 0; for (const u of A) if (u.ord === 'snatch') n += u.k === 'h' ? 2 : 1; n = Math.max(0, Math.min(n, sp.civ));
        if (n) { sp.civ -= n; takePrisoners(st, c, x, s, n); decl(st, s, 'snatch'); observe(st, c, s, 'snatch'); log(st, `${cap(alienName(st, c, s))} carry off ${n} civilians from ${sname(st, c, x)}.`, c, 'alien'); fx(st, 'snatch', { c, at: x, s, num: n }); }
      }
      // flatten: strongholds and safe houses to rubble (bombers set them burning first)
      // (it takes a heavy unit, a flyer or three ground units to bring a building down)
      const fl = A.filter(u => u.ord === 'flatten');
      if (fl.length && (fl.some(u => u.k !== 'g') || fl.length >= 3) && ['strong', 'hood'].includes(p.kind) && (sp.t === 'ok' || sp.t === 'caved')) {
        decl(st, s, 'flatten'); observe(st, c, s, 'flatten');
        if (A.some(u => u.k === 'f')) { setTerrain(st, c, x, 'fire', 'bombed'); decl(st, s, 'burn'); observe(st, c, s, 'burn'); } else setTerrain(st, c, x, 'rubble', 'bombed');
        log(st, `${cap(alienName(st, c, s))} flatten ${sname(st, c, x)}.`, c, 'alien');
      }
      // strip: a crew that holds the space takes it apart; the salvage is loaded on a hauler
      const sr = A.filter(u => u.ord === 'strip' && !u.hj);
      if (sr.length && st.seats[s].site != null && R.SALVAGE.kinds.includes(p.kind) && R.SALVAGE.from.includes(sp.t)) stripAt(st, c, x, s);
    }
  }
  // your people watched them work up close (troops on or next to the space): once a round, a clue
  function watched(st, c, x, s) { const w = st.watch || (st.watch = {}), key = c + ':' + s; if (w[key] === st.round || !within(st, c, x, 1).some(y => humansAt(st, c, y).length)) return; w[key] = st.round; ask(st, c, s, 'out', 1); }
  function stripAt(st, c, x, s) {
    const p = CITY(st, c).spaces[x], n = R.SALVAGE.give[p.kind] || 1;
    setTerrain(st, c, x, 'shell', 'stripped'); decl(st, s, 'strip'); observe(st, c, s, 'strip');
    log(st, `${cap(alienName(st, c, s))} strip ${sname(st, c, x)} to the bones: ${n} load${n > 1 ? 's' : ''} of salvage on a hauler.`, c, 'alien'); fx(st, 'strip', { c, at: x, s, n });
    if (st.seats[s].site != null) newHaul(st, s, c, x, n);
    watched(st, c, x, s);
  }
  const humanWinsAt = (st, c, x) => humansAt(st, c, x).length && !aliensAt(st, c, x).length;
  function mission(st, c, what, n) {
    const cs0 = st.cities[c]; if (cs0.mr === st.round) { log(st, `🎯 Also: ${what} (one mission a city counts each round).`, c, 'mission'); return; } cs0.mr = st.round;
    n = n || 1; st.missions += n; st.clock = Math.max(st.round + 1, st.clock - n);
    const cs = st.cities[c]; cs.grip = Math.max(0, cs.grip - n);
    log(st, `🎯 Mission: ${what}. The survival clock moves ${n} closer (now round ${st.clock}).`, c, 'mission');
    fx(st, 'mission', { c, what, n, clock: st.clock });
  }
  function finishRound(st) {

    const order = [];
    st.cities.forEach((cs, c) => { if (!fighting(st, c)) return; CITY(st, c).spaces.forEach((p, x) => order.push([c, x])); });
    // combos (from the plans opened this round)
    for (const s in st.combosThis || {}) { const k = st.combosThis[s], key = [+s, k.b].sort().join('-'); if (st.combo[key] === st.round) continue; combo(st, +s, k); }
    st.combosThis = {};
    st.ambushUsed = false;
    const t0 = st.cities.map((cs, c) => towerHeld(st, c));
    for (const [c, x] of order) if (aliensAt(st, c, x).length && humansAt(st, c, x).length) battle(st, c, x);
    // hijacked gear whose signal is cut answers you again: its source shell gone, its wired block or the tower lost,
    // the city dark, or a power cut
    // (a shell destroyed hands the gear to another signal next to it, if there is one: you must cut them all)
    for (const u of st.u) if (u.hj) { if (fighting(st, u.c) && signalOn(st, u.c) && !sourceLive(st, u.hj.s, u.c, u.hj.src)) { const nx = hijackSource(st, u.hj.s, u.c, u.at); if (nx != null) u.hj.src = nx; } if (!fighting(st, u.c) || !signalOn(st, u.c) || !sourceLive(st, u.hj.s, u.c, u.hj.src)) freeGear(st, u); }
    for (const [c, x] of order) afterBattleAt(st, c, x);
    // missions and works, city by city
    st.cities.forEach((cs, c) => {
      if (!fighting(st, c)) return;
      const C = CITY(st, c), s = cs.seat, k = knowledge(st, c, s);
      for (let x = 0; x < C.spaces.length; x++) {
        const sp = SP(st, c, x), p = C.spaces[x];
        if (!humanWinsAt(st, c, x)) continue;
        // a pod burst open (or captives held here freed): in time, they are yours again
        const held = st.caps.filter(q => q.c === c && q.at === x);
        if (sp.t === 'pod' || held.length) {
          const o = sp.t === 'pod' ? sp.go : held[0].s, kw = o != null ? knowledge(st, c, o) : {}, n = freeCaptives(st, c, x, held, 'rescue');
          if (sp.t === 'pod') { setTerrain(st, c, x, 'shell', 'burstPod'); mission(st, c, `the pod at ${p.name} burst open${n ? ` (${n} freed in time)` : ''}`, kw.weak === 'pods' ? 2 : 1); fx(st, 'podBurst', { c, at: x, s: o, num: n }); }
        }
        // a pen broken open: prisoners walk free and join you
        if (sp.t === 'pen') {
          const n = sp.pris, owner = sp.go; const joins = k.weak === 'pens' ? n : Math.ceil(n / 2);
          if (owner != null) st.seats[owner].taken = Math.max(0, st.seats[owner].taken - n);
          sp.pris = 0; sp.po = null;
          for (let i = 0; i < joins; i++) addUnit(st, HUMAN, c, x, 'g');
          setTerrain(st, c, x, 'shell', 'ruinedPen');
          mission(st, c, `the pen at ${p.name} broken open (${n} freed, ${joins} join you)`, k.weak === 'pens' ? 2 : 1);
          if (n && owner != null) witness(st, c, owner, 'pen', x);
        }
        // a gathering point routed: a big building the aliens held
        else if (p.kind === 'big' && isAlien(st.own0 ? st.own0[c][x] : null) && sp.t !== 'shell' && (st.won[c + ':' + x] || 0) >= 2) {
          const owner = st.own0[c][x]; st.seats[owner].routs++;
          mission(st, c, `${p.name} routed`, k.weak === 'maze' ? 2 : 1);
        }
        // a stronghold or the tower won back from them in a fight (for the Unseen: a sensor post retaken)
        // (it loosens their grip on the city, but isn't one of the missions that move the clock)
        else if ((p.kind === 'strong' || p.kind === 'relay') && isAlien(st.own0 ? st.own0[c][x] : null) && (st.won[c + ':' + x] || 0) >= 1 && st.cities[c].lr !== st.round) {
          st.cities[c].lr = st.round; st.cities[c].grip = Math.max(0, st.cities[c].grip - 1); st.seats[st.own0[c][x]].retaken = (st.seats[st.own0[c][x]].retaken || 0) + 1;
          log(st, `✊ ${p.name} won back: their grip on ${CITY(st, c).name} loosens (${st.cities[c].grip} left).`, c, 'mission'); fx(st, 'loosen', { c, at: x, grip: st.cities[c].grip });
        }
        // a crashed ship stripped
        if (st.crash[c] && st.crash[c].r === st.round && st.crash[c].at === x) { addUnit(st, HUMAN, c, x, 'h'); ask(st, c, s, 'out', 1); log(st, `🛸 The crashed ship at ${p.name} is stripped: a technical and a clue.`, c, 'guide'); }
        // a salvage run ambushed: the hauler is wrecked and its parts arm your fighters
        for (const h of st.hauls.filter(q => q.c === c && q.at === x)) {
          const kw = knowledge(st, c, h.s), two = kw.weak === 'haulers';
          st.hauls = st.hauls.filter(q => q !== h);
          const fs = humansAt(st, c, x).filter(u => u.k === 'g' && !u.vet).slice(0, two ? 2 : 1); for (const u of fs) u.vet = 1;
          mission(st, c, `a salvage run ambushed at ${p.name} (${h.n} load${h.n > 1 ? 's' : ''} lost${fs.length ? `; the parts arm ${fs.length} of your fighters` : ''})`, two ? 2 : 1);
          fx(st, 'ambushHaul', { c, at: x, s: h.s, n: h.n, vets: fs.length }); ask(st, c, h.s, 'out', 1);   // its cargo studied: a clue
        }
        // the build site wrecked: standing on it alone takes salvage off the Spire
        if (sp.t === 'spire' && sp.go != null && st.seats[sp.go].site === x && st.seats[sp.go].salv > 0) {
          const o = st.seats[sp.go], n = Math.min(o.salv, R.SALVAGE.wreck); o.salv -= n; o.wreck = (o.wreck || 0) + 1;
          mission(st, c, `the build site at ${p.name} wrecked (${n} salvage torn down)`, 1); fx(st, 'wreck', { c, at: x, s: sp.go, num: n }); ask(st, c, sp.go, 'out', 1);
        }
        // a nest burned: scorched ground once the fire dies down (and, against a fully known Swarm, the nests next to it)
        if (sp.t === 'nest') {
          const o = sp.go, kw = o != null ? knowledge(st, c, o) : {}, burn = [x].concat(kw.weak === 'fire' ? adjAll(st, c, x).filter(y => SP(st, c, y).t === 'nest' && SP(st, c, y).go === o) : []);
          for (const y of burn) setTerrain(st, c, y, 'fire', null, null, 'scorched');
          mission(st, c, `${burn.length > 1 ? burn.length + ' nests' : 'a nest'} burned at ${p.name}`, burn.length > 1 ? 2 : 1); fx(st, 'nestBurn', { c, at: x, s: o, num: burn.length }); if (o != null) ask(st, c, o, 'out', 1);   // what burned is studied: a clue
        }
        // rescue: one civilian a round joins you from a neighborhood you hold
        if (p.kind === 'hood' && sp.civ > 0 && sp.t === 'ok') { sp.civ--; addUnit(st, HUMAN, c, x, 'g'); fx(st, 'rescue', { c, at: x }); if (within(st, c, x, 1).some(y => aliensAt(st, c, y).some(u => u.o === s))) { const pt = st.ptrigNow[s] || (st.ptrigNow[s] = {}); pt.rescue = 1; } }
      }
      // haulers that reached their site unload: the Spire grows
      for (const h of st.hauls.filter(q => q.c === c)) {
        const o = st.seats[h.s]; if (o.site !== h.at || SP(st, c, h.at).t !== 'spire') continue;
        const before = spireStage(st, h.s); o.salv += h.n; st.hauls = st.hauls.filter(q => q !== h);
        log(st, `🏗 Salvage reaches the build site at ${sname(st, c, h.at)}: the Spire grows (${o.salv} of ${goalN(st, 'spire')}).`, c, 'alien'); fx(st, 'deliver', { c, at: h.at, s: h.s, n: h.n, stage: spireStage(st, h.s), grew: spireStage(st, h.s) > before });
      }
      // known link nodes where you stand alone are destroyed
      const seat = st.seats[s];
      for (const n of seat.nk) {
        if (seat.nd[n.i]) continue;
        if (!humanWinsAt(st, c, n.at)) continue;
        seat.nd[n.i] = 1; seat.nodeLost = st.round; (st.ptrigNow[s] || (st.ptrigNow[s] = {})).linkCut = 1;
        const big = seat.hidden;
        log(st, `💥 Link node destroyed at ${sname(st, c, n.at)}.`, c, 'mission'); fx(st, 'nodeDown', { c, at: n.at, s });
        if (big) { setTerrain(st, c, n.at, 'shell', 'burnt'); const lift = within(st, c, n.at, 1).filter(y => !st.cities[c].fog.includes(y)); st.cities[c].fog.push(...lift); fx(st, 'fog', { c, at: n.at, spaces: lift }); ask(st, c, s, 'out', 1); }
        // a hidden race's signal node is a mission (it lifts the fog); the others' link nodes only weaken their network
        if (big) mission(st, c, `a signal node of ${alienName(st, c, s)} destroyed`, k.weak === 'signal' ? 2 : 1);
        if (seat.nd.every(v => v)) { seat.quiet = true; const msg = `The ${alienName(st, c, s).replace(/^the /i, '')} in ${C.name} have gone quiet: they can no longer reach the other aliens.`; log(st, `🔕 ${cap(msg)}`, c, 'guide'); fx(st, 'quiet', { c, s, text: cap(msg) }); }
      }
    });
    // captives whose countdown ran out are shipped off: gone for good (a fully known race's pods run a round longer)
    for (const k of st.caps.slice()) {
      if (!fighting(st, k.c)) continue;
      const due = k.due + (knowledge(st, k.c, k.s).weak === 'pods' ? 1 : 0); if (st.round < due) continue;
      st.caps = st.caps.filter(q => q !== k); st.seats[k.s].shipped = (st.seats[k.s].shipped || 0) + k.n;
      decl(st, k.s, 'ship'); observe(st, k.c, k.s, 'ship');
      log(st, `☁ ${k.n} ${k.n > 1 ? 'people' : 'person'} in ${SP(st, k.c, k.at).t === 'pod' ? 'the pod' : 'the cluster'} at ${sname(st, k.c, k.at)} ${k.n > 1 ? 'are' : 'is'} shipped off. Gone for good.`, k.c, 'alien');
      fx(st, 'shipOff', { c: k.c, at: k.at, s: k.s, num: k.n });
    }
    // scouts watching from close by (with the tower to report it): one clue a city a round
    st.cities.forEach((cs, c) => {
      if (!fighting(st, c) || !radioOn(st, c)) return; const s = cs.seat;
      const sc = st.u.filter(u => u.o === HUMAN && u.c === c && u.k === 'f');
      if (sc.some(u => within(st, c, u.at, 1).some(y => aliensAt(st, c, y).some(a => a.o === s))) && (st.scouted[c] || -9) <= st.round - 2) { st.scouted[c] = st.round; ask(st, c, s, 'out', 1); }
    });
    // blowing towers and gateways (if the blowers are still there and alone)
    const blowOrders = [];
    for (const u of st.u) if (u.ord === 'blow' && !u.blewR) blowOrders.push(u);
    for (const u of blowOrders) {
      const c = u.c, x = u.at, p = CITY(st, c).spaces[x];
      const enemies = u.o === HUMAN ? aliensAt(st, c, x) : humansAt(st, c, x); if (enemies.length) continue;
      if (p.kind === 'relay' && st.cities[c].tower !== 'gone') { st.cities[c].tower = 'gone'; log(st, `💥 The radio tower in ${CITY(st, c).name} is blown up. Nobody will use it now.`, c, 'event'); fx(st, 'towerDown', { c, at: x }); }
      if (p.kind === 'gate') for (const L of st.lines) if (!L.blown && (L.a === c || L.b === c) && CITY(st, c).gw[L.t] === x) { L.blown = true; log(st, `💥 The ${L.t === 'hwy' ? 'highway' : 'rail line'} ${CITY(st, L.a).name}-${CITY(st, L.b).name} is blown.`, c, 'event'); fx(st, 'lineDown', { a: L.a, b: L.b }); }
      for (const v of st.u) if (v.c === c && v.at === x && v.ord === 'blow') v.blewR = 1;
    }
    for (const u of st.u) delete u.blewR;
    // breaches: a crew still on its space with no aliens there knocks the wall down (and the rubble may hurt one of them)
    const crews = new Map();
    for (const u of st.u) if (u.o === HUMAN && u.ord === 'breach' && u.brTo != null) { const key = u.c + ':' + u.at + ':' + u.brTo; if (!crews.has(key)) crews.set(key, []); crews.get(key).push(u); }
    for (const crew of crews.values()) {
      const c = crew[0].c, x = crew[0].at, y = crew[0].brTo, C = CITY(st, c), cs = st.cities[c];
      if (!fighting(st, c) || aliensAt(st, c, x).length) continue;
      const ei = C.edges.findIndex(e => (e.a === x && e.b === y) || (e.b === x && e.a === y)), o = cs.wall[ei]; if (ei < 0 || !isAlien(o)) continue;
      const kw = knowledge(st, c, o), down = [ei].concat(kw.weak === 'breach' ? C.edges.map((e, i) => i).filter(i => i !== ei && cs.wall[i] === o && (C.edges[i].a === x || C.edges[i].b === x)) : []);
      for (const i of down) cs.wall[i] = null;
      let lost = 0; if (kw.weak !== 'breach' && d6(st) <= R.WALL.risk) { const v = casualty(crew); v.hp--; if (v.hp <= 0) { st.u = st.u.filter(q => q !== v); lost = 1; } }
      const pt = st.ptrigNow[o] || (st.ptrigNow[o] = {}); pt.wallsBroken = (pt.wallsBroken || 0) + down.length;
      st.brk.push({ r: st.round, c, s: o, at: x, ids: crew.map(u => u.id) }); if (st.brk.length > 24) st.brk.shift();
      log(st, `🔨 Your crew knocks down the wall ${C.spaces[x].n}-${C.spaces[y].n}${down.length > 1 ? ` and ${down.length - 1} more` : ''}${lost ? ', but the rubble takes one of them' : ''}.`, c, 'human');
      fx(st, 'breach', { c, e: ei, at: x, to: y, s: o, num: down.length, lost });
    }
    // summit: every city with a road out pools its Field Guide; morale for the next round
    const bc = new Set((st.shares || []).filter(k => k.r === st.round).map(k => k.c));   // broadcasts this round, by city
    if (st.summitAsk && st.summitAsk.r === st.round && st.u.some(u => u.id === st.summitAsk.id && u.o === HUMAN)) {
      const cs = st.cities.map((x, c) => c).filter(c => fighting(st, c) && !isolated(st, c) && !darkNow(st, c));
      for (const c of cs) bc.add(c);
      mergeGuides(st, cs, 'summit'); st.summitR = st.round; st.morale = st.round + 1;
      log(st, `🤝 Summit: leaders from ${cs.map(c => CITY(st, c).name).join(', ')} pool what they know. Morale is up next round.`, null, 'guide'); fx(st, 'summit', { cs });
    }
    st.summitAsk = null;
    // what everyone saw this round: every alien unit in sight shows its marks
    for (const u of st.u) if (isAlien(u.o) && fighting(st, u.c)) seeTypes(st, u.c, u.o, [u.k]);
    // the radio: cities whose tower you hold share their Field Guides each round
    const on = st.cities.map((x, c) => c).filter(c => st.cities[c].status !== 'fallen' && radioOn(st, c));
    if (mergeGuides(st, on, 'radio')) for (const c of on) bc.add(c);
    // what goes out on the radio or at a summit in a city is heard there, unless it has gone dark (a race that listens
    // may whisper a false sighting next round; what it heard stays on its own device)
    for (const c of bc) if (fighting(st, c) && signalOn(st, c)) st.heard[st.cities[c].seat] = st.round;
    checkKnow(st);
    // what fired this round for each race's reward (all public facts; whether it pays off stays secret)
    st.trig = {};
    for (let s = 1; s < st.seats.length; s++) {
      const c = st.seats[s].c; if (!fighting(st, c)) continue; const C = CITY(st, c), tn = st.trigNow[s] || {}, own0 = st.own0 ? st.own0[c] : [];
      st.trig[s] = { towerDown: t0[c] && !towerHeld(st, c) ? 1 : 0, gateTaken: C.spaces.some((p, x) => p.kind === 'gate' && SP(st, c, x).own === s && own0[x] !== s) ? 1 : 0,
        beatTrucks: tn.beatTrucks || 0, scoutKill: tn.scoutKill || 0, cleanRound: tn.fought && !tn.lost ? 1 : 0, comboLands: tn.comboLands || 0, intelFails: tn.intelFails || 0,
        holdLeft: C.spaces.some((p, x) => own0[x] === HUMAN && SP(st, c, x).own === s && st.won[c + ':' + x] == null && !st.plog.some(b => b.r === st.round && b.s === s && b.at === x)) ? 1 : 0 };
    }
    // what fired this round for each race's "Provoked by" (public facts, counted; whether it enrages it stays secret)
    st.ptrig = {};
    for (let s = 1; s < st.seats.length; s++) {
      const c = st.seats[s].c; if (!fighting(st, c)) continue; const C = CITY(st, c), pn = st.ptrigNow[s] || {}, own0 = st.own0 ? st.own0[c] : [];
      st.ptrig[s] = { wallsBroken: pn.wallsBroken || 0, homeHit: pn.homeHit || 0, leaderKilled: pn.leaderKilled || 0, towerLost: own0[C.relay] === s && SP(st, c, C.relay).own !== s ? 1 : 0, nightRaid: pn.nightRaid || 0, linkCut: pn.linkCut || 0, rescue: pn.rescue || 0 };
      for (const k in st.ptrig[s]) if (!st.ptrig[s][k]) delete st.ptrig[s][k];
    }
    st.ptrigNow = {};
    st.trigNow = {}; st.bp = {}; st.cadj = {};
    // the city check: freed cities, cut-off cities, the clock
    st.cities.forEach((cs, c) => {
      if (!fighting(st, c)) return;
      if (cs.grip <= 0) cityFreed(st, c);
    });
    st.cities.forEach((cs, c) => {
      if (cs.status === 'fallen') return;
      const cut = cutOff(st, c);
      if (cut && !cs.wasCut && fighting(st, c)) { st.cutoffs++; st.clock++; log(st, `✂ ${CITY(st, c).name} is cut off (${isolated(st, c) ? 'no line out' : ''}${isolated(st, c) && silent(st, c) ? ' and ' : ''}${silent(st, c) ? 'no radio tower' : ''}). The survival clock moves 1 further away (round ${st.clock}).`, c, 'event'); fx(st, 'cutoff', { c }); }
      cs.wasCut = cut;
    });
    // survivors searched for in rubble and gutted shells: people who got away from the aliens there
    searchSurvivors(st);
    // the war ends?
    const over = warDecided(st) || st.round >= st.clock;
    if (over) { endWar(st); return; }
    startRound(st);
  }
  // ---------------- witnesses: people you recover tell you what they saw (R.WITNESS) ----------------
  // A witness is a clue about the race that held or chased them, on the traits a battle rarely shows. It is asked like
  // any clue (the race answers, the audit checks); 1 in 6 are muddled: their tip is unconfirmed and crosses nothing out.
  // Everything here is public: who the witness is, where they came from, whether they were muddled (the dice are a hash
  // of the war's id, so the shared state stays the same on every device).
  function witness(st, c, s, from, at) {
    const W = R.WITNESS; if (!W || c == null || !isAlien(s) || !fighting(st, c) || !(W.from || {})[from]) return null;
    st.wit = st.wit || []; st.witN = st.witN || {};
    const key = c + ':' + st.round; if ((st.witN[key] || 0) >= W.perRound) return null;
    const seat = st.seats[s], e = guideEntry(st, c, s), k = knowledge(st, c, s);
    const fields = seat.fields.filter(f => W.fields.includes(f) && k.ver[f] == null);
    const open = seat.fields.filter(f => f !== 'marks' && k.ver[f] == null);
    if (!open.length) return null;
    st.witN[key] = (st.witN[key] || 0) + 1; e.seen = 1;
    const id = (st.wid = (st.wid || 0) + 1), name = W.names[ihash(st.gid, id, 'wn') % W.names.length];
    const muddled = ihash(st.gid, id, c, 'mud') % 6 < W.muddled;
    const w = { id, r: st.round, c, s, at, from, name, muddled, f: null, v: null }; st.wit.push(w);
    if (muddled) {
      // a muddled witness names a value at random: put down as unconfirmed (it may even be the truth)
      const pool = (fields.length ? fields : open), f = pool[ihash(st.gid, id, 'mf') % pool.length], left = R.FIELDS[f].values.filter(v => !((e.fo || {})[f] || []).includes(v));
      if (left.length > 1) { const v = left[ihash(st.gid, id, 'mv') % left.length]; w.f = f; w.v = v; ruleOut(st, c, s, f, [v], true, 'witness'); }
    } else {
      st.req.push({ r: st.round, c, s, kind: 'out', done: false, fields: fields.length ? fields : null, wit: id });
      if (W.node && ihash(st.gid, id, 'wnode') % W.node === 0) { ask(st, c, s, 'node', 1); w.node = 1; }
    }
    log(st, `🗣 A witness: ${name}, who ${(W.how || {})[from] || 'got away'}, saw the ${markWho(st, s)} up close${muddled ? ' (but seems shaken and muddled)' : ''}. The Field Guide has it.`, c, 'guide');
    fx(st, 'witness', { c, s, at, from, name, id, muddled });
    return w;
  }
  // a witness's answer: one of its fields, unless none of them can surely still be ruled out (enough values left there
  // for the truth, every clue owed in the same answer, and one more for the witness)
  function witnessFieldOk(st, r, f, owed) {
    if (!r.fields || r.fields.includes(f)) return true;
    const e = (st.guide[r.c] || {})[r.s] || {}, k = knowledge(st, r.c, r.s);
    return !r.fields.some(g => st.seats[r.s].fields.includes(g) && k.ver[g] == null && R.FIELDS[g].values.filter(v => !((e.fo || {})[g] || []).includes(v)).length >= 2 + (owed || 1));
  }
  // "Search for survivors": fighters or a scout standing in rubble or a gutted shell, with no aliens there
  function survivorsError(st, s, us, c, at) {
    const W = R.WITNESS, sp = SP(st, c, at); if (s !== HUMAN || !W) return 'No such order.';
    if (us.some(u => !W.search.kinds.includes(u.k))) return 'Fighters or a scout search for survivors.';
    if (!W.search.on.includes(sp.t)) return 'Search for survivors in rubble or a gutted shell.';
    if (sp.wsr) return 'Already searched: nobody else is here.';
    if (aliensAt(st, c, at).length) return 'Not with aliens here.';
    return null;
  }
  function searchSurvivors(st) {
    const W = R.WITNESS; if (!W) return; const done = new Set();
    for (const u of st.u) {
      if (u.o !== HUMAN || u.ord !== 'survivors') continue; const key = u.c + ':' + u.at; if (done.has(key)) continue; done.add(key);
      const c = u.c, x = u.at, sp = SP(st, c, x); if (!fighting(st, c) || sp.wsr || !W.search.on.includes(sp.t) || aliensAt(st, c, x).length) continue;
      sp.wsr = st.round;
      const found = ihash(st.gid, st.round, c, x, 'sv') % 6 < W.search.find;
      if (found && witness(st, c, st.cities[c].seat, 'search', x)) continue;
      log(st, `🔎 Your people search ${sname(st, c, x)}: ${found ? 'someone, but they saw nothing new' : 'nobody left alive here'}.`, c, 'human');
    }
  }
  // a hijacked unit freed: it answers you again
  function freeGear(st, u) {
    const s = u.hj.s; u.o = HUMAN; delete u.hj; delete u.ord;
    log(st, `🔌 The signal is cut: your ${R.UNIT.human[u.k].one} at ${sname(st, u.c, u.at)} answers you again.`, u.c, 'mission'); fx(st, 'unhijack', { c: u.c, at: u.at, id: u.id, s });
    witness(st, u.c, s, 'gear', u.at);   // its crew tells you something about what held it: a witness
  }
  // how far the Spire has grown: 0 to 4 stages (4: finished)
  const spireStage = (st, s) => Math.max(0, Math.min(4, Math.floor(4 * (st.seats[s].salv || 0) / goalN(st, 'spire'))));
  function cityFalls(st, c, s, goal) {
    const cs = st.cities[c]; if (cs.status !== 'fight') return;
    cs.status = 'fallen';
    const n = st.u.filter(u => (u.o === HUMAN || u.hj) && u.c === c).length;
    st.u = st.u.filter(u => !((u.o === HUMAN || u.hj) && u.c === c));   // your gear it holds goes down with the city
    cs.sp.forEach(sp => { if (sp.own === HUMAN) sp.own = null; });
    cs.tower = 'gone';
    for (const L of st.lines) if (L.a === c || L.b === c) L.blown = true;
    // the goal names the motive: a clue in every city's Field Guide
    const act = R.GOAL_ACT[goal] || null;
    st.hauls = (st.hauls || []).filter(h => h.s !== s);
    st.cities.forEach((x, k) => { if (act) observe(st, k, s, act); });
    const why = { taken: `they hold ${goalN(st, 'taken')} people`, flatten: 'every stronghold and safe house is rubble', hold: 'they hold the tower and the strongholds', spire: 'their Spire is finished', nests: `${goalN(st, 'nests')} spaces are nests`, control: 'it runs the tower and your gear', shipped: `${goalN(st, 'shipped')} people have been shipped off`, enclose: 'the tower and the gateways are walled in' }[goal] || 'their goal is met';
    st.caps = (st.caps || []).filter(k => k.c !== c);
    log(st, `☠ ${CITY(st, c).name} has fallen to ${alienName(st, c, s)} (${why}). ${n} of your troops there are lost.`, c, 'fall');
    fx(st, 'fallen', { c, s, goal });
  }
  function cityFreed(st, c) {
    const cs = st.cities[c]; cs.status = 'freed'; const s = cs.seat;
    for (const u of st.u) if (u.hj && u.o === s) { u.o = HUMAN; delete u.hj; }
    st.hauls = (st.hauls || []).filter(h => h.s !== s);
    freeCaptives(st, c, CITY(st, c).relay, (st.caps || []).filter(k => k.c === c), 'escape');
    if (cs.wall) cs.wall = cs.wall.map(w => (w === s ? null : w));   // their walls come down as they go
    st.u = st.u.filter(u => !(u.o === s));
    cs.sp.forEach(sp => { if (isAlien(sp.own)) sp.own = null; });
    log(st, `🕊 ${CITY(st, c).name} is free: ${alienName(st, c, s)} withdraw.`, c, 'freed');
    fx(st, 'freed', { c, s });
  }
  // public goal checks: the engine verifies a claim, it never needs the race
  function goalMet(st, s, type) {
    const c = st.seats[s].c, C = CITY(st, c), cs = st.cities[c];
    if (type === 'taken') return st.seats[s].taken >= goalN(st, 'taken');
    if (type === 'flatten') { const all = C.spaces.filter(p => p.kind === 'strong' || p.kind === 'hood'), left = Math.floor(all.length * (1 - ((R.MODES[st.opts.mode] || {}).goal || 1))); return all.filter(p => !['rubble', 'shell'].includes(cs.sp[p.i].t)).length <= left; }
    if (type === 'hold') {
      const relayOk = R.TERRAIN[cs.sp[C.relay].t].hold;
      const strong = C.spaces.filter(p => p.kind === 'strong' && R.TERRAIN[cs.sp[p.i].t].hold).map(p => p.i);
      const need = Math.min(goalN(st, 'hold'), strong.length), held = strong.filter(x => cs.sp[x].own === s).length;
      if (!relayOk && !strong.length) return false;   // nothing left to hold: the goal can't be met this way
      return (!relayOk || cs.sp[C.relay].own === s) && held >= need && (relayOk || need > 0);
    }
    if (type === 'spire') { const seat = st.seats[s]; return seat.site != null && cs.sp[seat.site].t === 'spire' && cs.sp[seat.site].go === s && (seat.salv || 0) >= goalN(st, 'spire'); }
    if (type === 'nests') return measure(st, s, 'nests') >= goalN(st, 'nests');
    if (type === 'control') return R.TERRAIN[cs.sp[C.relay].t].hold && cs.sp[C.relay].own === s && controlled(st, s) >= goalN(st, 'control') && st.u.some(u => u.hj && u.o === s && u.c === c);
    if (type === 'shipped') return (st.seats[s].shipped || 0) >= goalN(st, 'shipped');
    if (type === 'enclose') return ringWalls(st, s) >= wallNeed(st, c);
    return false;
  }
  // the level the war ends at, for a number fallen and freed
  function levelFor(mode, F, Rr) {
    if (Rr >= 3) return 'repudiation';
    if (F >= 3) return 'annihilation';
    if (mode === 'hold') return F <= 1 ? 'human' : 'alien';
    if (mode === 'last') return F <= 2 ? 'human' : 'annihilation';
    if (mode === 'total') return Rr >= 2 ? 'human' : 'stalemate';
    return 'stalemate';
  }
  function counts(st) { let F = 0, Rr = 0, U = 0; for (const c of st.cities) { if (c.status === 'fallen') F++; else if (c.status === 'freed') Rr++; else U++; } return { F, R: Rr, U }; }
  function warDecided(st) {
    const { F, R: Rr, U } = counts(st), n = st.cities.length;
    if (!U) return true;
    const lv = new Set(); for (let f = 0; f <= U; f++) for (let r = 0; r + f <= U; r++) lv.add(levelFor(st.opts.mode, F + f, Rr + r));
    // also count "the rest just hold" (f + r < U) above: every split of the undecided cities
    return lv.size === 1 && n === 3;
  }
  function endWar(st) {
    const { F, R: Rr } = counts(st), level = levelFor(st.opts.mode, F, Rr);
    st.result = { level, fallen: F, freed: Rr, round: st.round, humansWin: R.LEVELS[level].side === 'human', clock: st.clock };
    log(st, `🏁 The war ends in round ${st.round}: ${R.LEVELS[level].name}.`, null, 'end');
    fx(st, 'warEnd', { level });
    wait(st, 'audit');
  }

  // ---------------- the audit: every vault opened at the end ----------------
  function auditError(st, s, o) {
    if (!o || typeof o !== 'object') return 'Open your vault.';
    if (!R.races[o.race] || simHash({ race: o.race }, o.salt) !== st.seats[s].rh) return 'That isn\'t the race you were dealt.';
    if (!Array.isArray(o.nodes)) return 'Open your nodes.';
    if (!o.vals || typeof o.vals !== 'object' || !o.fsalt) return 'Open your Field Guide values.';
    for (const f of st.seats[s].fields) if (f !== 'marks' && simHash({ f, v: o.vals[f] }, o.fsalt[f]) !== st.seats[s].fh[f]) return 'Those aren\'t the values you were dealt.';
    if (st.taps) { const tp = st.seats[s].tp || []; if (!Array.isArray(o.taps) || o.taps.length !== tp.length) return 'Open your gear taps.'; for (let i = 0; i < tp.length; i++) if (!o.taps[i] || simHash({ tap: o.taps[i].id == null ? null : o.taps[i].id }, o.taps[i].salt) !== tp[i]) return 'Those aren\'t the taps you sealed.'; }
    return null;
  }
  function doAudit(st, s, o) {
    const seat = st.seats[s], c = seat.c, D = R.races[o.race], probs = [];
    seat.race = o.race;
    // every act and trait it used belongs to its race; every combo is its pair's
    for (const f of st.decl[s] || []) {
      if (f.startsWith('goal:')) { if (f.slice(5) !== D.motive.goal.type) probs.push('claimed a goal that isn\'t its own'); continue; }
      if (f.startsWith('combo:')) { const d = comboDef(f.slice(6)); if (!d || !d.pair.includes(o.race)) probs.push('joined a combined attack that isn\'t its race\'s'); continue; }
      if (!D.features.includes(f)) probs.push(`used "${f}", which ${D.name} can't`);
    }
    if (seat.hidden && !D.hidden) probs.push('hid its units, which its race can\'t');
    if (!seat.hidden && D.hidden) probs.push('didn\'t hide');
    // the node seals
    const nh = seat.nh || [];
    if (o.nodes.length !== nh.length) probs.push('node count doesn\'t match');
    o.nodes.forEach((n, i) => { if (simHash({ node: n.at, c }, n.salt) !== nh[i]) probs.push(`node ${i + 1} doesn't match its seal`); });
    // honest answers: a node never hidden from a look at its space (before it was found); rule-outs never the truth;
    // and every trait value it showed or answered with matches the values it was dealt
    o.nodes.forEach((n, i) => { const found = seat.nk.find(k => k.i === i); for (const p of st.probes) if (p.s === s && (!found || p.r < found.r) && p.look.includes(n.at)) { probs.push(`node ${i + 1} was looked at in round ${p.r} and not shown`); break; } });
    for (const x of st.outs) if (x.s === s && x.f != null && o.vals[x.f] === x.v) probs.push('ruled out its own value');
    // the values: dealt within its race's rules, and followed in every battle, meter tick, bonus and Share intel answer
    const V = o.vals, F = D.fields || {};
    for (const f of seat.fields) { if (f === 'marks') continue; const allowed = (F.only || {})[f] || R.FIELDS[f].values; if (!allowed.includes(V[f])) probs.push(`its ${R.FIELDS[f].name} isn't one its race can have`); }
    if (V.motive !== D.motive.goal.type) probs.push('its motive isn\'t its race\'s');
    if (V.strong && V.weak && V.strong.replace(/[+-]\d$/, '') === V.weak.replace(/[+-]\d$/, '')) probs.push('strongest and weakest against the same troops');
    if ((F.rewardNot || []).includes(V.reward)) probs.push('rewarded by something its race isn\'t');
    for (const b of st.plog) if (b.s === s && canon(paramsFor(V, b.ctx)) !== canon(b.p)) probs.push(`fought against its values in round ${b.r}`);
    for (const k of st.shares) if (k.s === s && k.ok === false) { const n = Object.keys(k.picks).filter(f => V[f] !== k.picks[f]).length; if (n !== k.wrong) probs.push(`miscounted a Share intel in round ${k.r}`); }
    for (const h of seat.ph || []) if (h.p !== (h.pv[V.motive] || 0)) probs.push(`its progress meter was off in round ${h.r}`);
    for (const h of seat.bh || []) if (h.r > 1 && h.b !== h.fired.includes(V.reward)) probs.push(`${h.b ? 'took' : 'skipped'} a bonus wrongly in round ${h.r}`);
    for (const k of st.cadjLog || []) if (k.s === s && k.adj !== comboAdj(V.team)) probs.push(`bent a combined attack against its teamwork in round ${k.r}`);
    // gear taps: only a race that hijacks taps anything; a sleeper went on gear its signal could reach; every flicker
    // reported was a live sleeper's, on its schedule, and no scheduled flicker was hidden
    if (st.taps) {
      const real = (o.taps || []).map((t, i) => Object.assign({ i, r: i + 1 }, t)).filter(t => t.id != null);
      if (real.length && !(D.acts || []).includes('hijack')) probs.push('tapped your gear, which its race can\'t');
      for (const t of real) if (!((((st.hl || {})[t.r] || {}).p || {})[c] || []).includes(t.id)) probs.push(`tapped gear out of its reach in round ${t.r}`);
      const sprungAt = i => ((seat.sprung || []).find(q => q.i === i) || {}).r;
      const liveAt = (t, r) => { const rs = sprungAt(t.i); if (rs != null && rs <= r) return false; if (!sleeperLive(st, c, t.id, t.r, r)) return false; const h = (st.hl || {})[r] || {}; return (r === t.r || ((h.p || {})[c] || []).includes(t.id)) && ((h.a || {})[c] || []).includes(t.id); };
      const shown = new Set(st.flk.filter(f => f.s === s).map(f => f.r + ':' + f.id));
      for (const f of st.flk) if (f.s === s && !real.some(t => t.id === f.id && t.r <= f.r && liveAt(t, f.r))) probs.push(`showed a flicker on gear it hadn't reached in round ${f.r}`);
      for (const t of real) for (let r = t.r; r <= st.round; r++) if (liveAt(t, r) && flickers(t.salt, r) && !shown.has(r + ':' + t.id)) { probs.push(`hid a flicker in round ${r}`); break; }
      for (const q of seat.sprung || []) { const t = real.find(z => z.i === q.i); if (!t) probs.push(`sprang a sleeper it never planted in round ${q.r}`); }
    }
    // walls: within its race's means, a round and a war (combined attacks' walls aside)
    const WL = D.walls || R.WALL.race; let wtot = 0;
    for (const w of seat.wb || []) { wtot += w.n; if (w.n > WL.round) probs.push(`built ${w.n} walls in round ${w.r}, more than its race can`); }
    if (wtot > WL.war) probs.push(`built ${wtot} walls, more than its race can in a war`);
    // rage: declared exactly as often as its "Provoked by" trigger fired (never, if it has no such trait)
    for (const h of seat.rg || []) { const want = seat.fields.includes('provoked') ? ((h.fired || {})[V.provoked] || 0) : 0; if (h.n !== want) probs.push(`${h.n > want ? 'raged' : 'hid its rage'} wrongly in round ${h.r}`); }
    // supply: extra landings within its race's means
    if (seat.surges && !(D.acts || []).includes('surge')) probs.push('landed extra units');
    if (D.supply && seat.surges > D.supply.start[st.opts.diff]) probs.push('landed more than its supplies');
    st.audit[s] = { race: o.race, ok: !probs.length, problems: [...new Set(probs)] };
    fx(st, 'audit', { s, race: o.race, ok: !probs.length });
  }

  // ---------------- views for the screens ----------------
  // what the human's screen may show about the state (never vault data, which isn't here anyway)
  function summary(st) {
    return st.cities.map((cs, c) => ({ c, id: cs.id, name: CITY(st, c).name, status: cs.status, grip: cs.grip, tower: towerHeld(st, c) ? 'held' : cs.tower === 'gone' ? 'gone' : 'lost', isolated: isolated(st, c), silent: silent(st, c), cut: cutOff(st, c), seat: cs.seat, quiet: st.seats[cs.seat].quiet, nodes: (st.seats[cs.seat].nh || []).length, found: st.seats[cs.seat].nk.length, down: (st.seats[cs.seat].nd || []).filter(v => v).length, know: knowledge(st, c, cs.seat).count, total: (st.seats[cs.seat].fields || []).length, prog: (st.seats[cs.seat].ph || []).map(h => h.p), walls: (cs.wall || []).filter(w => w != null).length, ring: ringWalls(st, cs.seat), need: wallNeed(st, c), prov: st.seats[cs.seat].prov || 0, held: (st.caps || []).filter(k => k.c === c).reduce((n, k) => n + k.n, 0) }));
  }

  const E = {
    VERSION, HUMAN, newWar, apply, check, actor, actors, vaultNew, vaultSync, simHash, canon, ihash, keyRng, J,
    // map and rules helpers the bots and screens use
    CITY, SP, T, nbrs, adjAll, within, pathFor, reach, unitsAt, humansAt, aliensAt, hiddenNow, hideSpace, towerHeld, gateOk, lineOpen, isolated, silent, cutOff, rallyOk,
    placeSpots, humanPools, placeError, planError, orderError, comboError, spreadError, revealSet, answerError, willFight, goalMet, levelFor, counts,
    knowledge, candidates, guideEntry, ctxFor, ctxWith, paramsFor, progressOf, measure, fightSpaces, shareError, counterOn, condHolds, comboAdj, predict, NOP, alienName, markWho, summary, spaceHash, vsalt, vUnitsAt, sname, label, isAlien, UT, dist, hitOf,
    goalN, radioOn, darkNow, signalOn, siteError, nestError, wireError, springError, hijackSource, sourceLive, sleeperNow, sleeperLive, flickers, haulStep, spireStage, controlled, migrate,
    podError, podsOf, wallError, ringWalls, wallNeed, enraged, edgeOpen,
    tightOn, edgeCost, zocAt, costsTight,
    R: () => R
  };
  // the rules' insides, for the engine tests (tests/engine.js); the screens don't use these
  E.test = { battleClue, ruleOut, placeMeter, checkKnow, seeTypes, setTerrain, battle, afterBattleAt, mission, cityFalls, cityFreed, combo, comboDef, startRound, finishRound, observe, autoFill, mergeGuides, takePrisoners, addUnit, warDecided, endWar, rnd, d6, edgeOpen, stripAt, freeGear, newHaul, reachLog, takePrisoners, holdCaptives, freeCaptives, buildWall, placeRage, witness, searchSurvivors, witnessFieldOk };
  root.LS = E;
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
