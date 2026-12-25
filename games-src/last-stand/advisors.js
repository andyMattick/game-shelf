/* Last Stand: the advisors. Four people at the war table, each with a face drawn in code and a voice of their own, who
 * suggest the resistance's next move with a one-line reason. They replace the single advice line.
 *   Dr. Ines Okafor, the alien expert: reads the Field Guide's clues (never the true traits) and says how sure she is.
 *   Sgt. Marcus Bell, the military advisor: soft targets, cheap wins, where to hide, matchups once confirmed.
 *   Rosa Vance, the supply chief: Reinforcements, pods on a countdown, rescues, haulers to ambush, crashed ships.
 *   "Sparks" Kim, the communications officer: towers, lines, gateways, beacons, summits, going dark.
 * The humans' real goal runs through all of it: survive until strong enough to push back. Early on they prefer soft
 * targets, supplies, rescues and cheap wins and avoid costly fights; in a city whose counter-moves work (5 traits
 * confirmed) the advice turns to pushing back.
 *
 * advise(st, o): the suggestions for the human seat, from the PUBLIC game state only (the same state every device and
 * every save holds; no vault, no hidden plan, no Unseen position, no sleeper, no true trait value). o: { used: Set of
 * unit ids already given orders, placed: the draft's placements, only: a city index (Easy start), picks: the player's
 * Field Guide picks by "c:s", skip: Set of dismissed suggestion ids }.
 * Each suggestion: { id, who, text, why, c, at, sure, act } where act is what "Do it" sets up:
 *   { t: 'order', o }            an order for the plan ({ ids, to, act })
 *   { t: 'place', list }         placements ([k, c, x, n, pool])
 *   { t: 'picks', c, s, picks }  Field Guide picks
 *   { t: 'share', c, s, picks }  Share intel with those picks
 * Pure: no DOM. */
(function (root) {
  'use strict';
  const E = root.LS || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const H = root.LSHelp || (typeof require !== 'undefined' ? require('./help.js') : null);
  const R = E.R(), HUMAN = 0;

  // ---------- the team ----------
  const TEAM = {
    alien: { id: 'alien', name: 'Dr. Ines Okafor', role: 'Alien expert', col: '#c59cff', face: { skin: '#8a5a3c', hair: '#1a1210', style: 'bun', acc: 'glasses', coat: '#e8e2f4' } },
    military: { id: 'military', name: 'Sgt. Marcus Bell', role: 'Military', col: '#e0584d', face: { skin: '#c99a76', hair: '#3a2a1a', style: 'buzz', acc: 'scar', coat: '#4d5a3a' } },
    supply: { id: 'supply', name: 'Rosa Vance', role: 'Supply chief', col: '#7dd08a', face: { skin: '#d9a77f', hair: '#7a2a14', style: 'braid', acc: 'cap', coat: '#7a5a2a' } },
    lab: { id: 'lab', name: 'Prof. Lena Marsh', role: 'Field scientist', col: '#9ff2c6', face: { skin: '#f0cfae', hair: '#b8b8b8', style: 'bun', acc: 'loupe', coat: '#f4f6f2' } },
    comms: { id: 'comms', name: '"Sparks" Kim', role: 'Communications', col: '#4fb3ff', face: { skin: '#e6c29a', hair: '#0f0f14', style: 'swoop', acc: 'headset', coat: '#2a3a5a' } }
  };
  // a portrait in code: head, hair, shoulders and each one's own mark
  function face(id) {
    const T = TEAM[id], f = T.face;
    const hair = { bun: `<circle cx="20" cy="9" r="4.5" fill="${f.hair}"/><path d="M10 17 q0-9 10-9 q10 0 10 9 q-3-4-10-4 q-7 0-10 4z" fill="${f.hair}"/>`, buzz: `<path d="M11 15 q1-8 9-8 q8 0 9 8 q-4-3-9-3 q-5 0-9 3z" fill="${f.hair}"/>`, braid: `<path d="M10 18 q0-11 10-11 q10 0 10 11 q-2-6-10-6 q-8 0-10 6z" fill="${f.hair}"/><path d="M29 16 q3 6 0 12" stroke="${f.hair}" stroke-width="3" fill="none"/>`, swoop: `<path d="M10 16 q2-10 12-9 q8 1 8 8 q-6-5-12-1 q-4 2-8 2z" fill="${f.hair}"/>` }[f.style];
    const acc = { glasses: '<g fill="none" stroke="#1a1a1a" stroke-width="1.1"><circle cx="16.5" cy="18" r="2.6"/><circle cx="23.5" cy="18" r="2.6"/><path d="M19.1 18h1.8"/></g>', scar: '<path d="M23 14 l2 7" stroke="#8a3a2a" stroke-width="1"/>', cap: `<path d="M10 13 q10-8 20 0 l3 1 h-23z" fill="#5a6a3a"/>`, loupe: '<g fill="none" stroke="#1a1a1a" stroke-width="1"><circle cx="16.5" cy="18" r="2.4"/><circle cx="23.5" cy="18" r="2.4"/><path d="M19 18h2"/></g><g transform="translate(31 30) rotate(40)"><circle r="4" fill="#d8f4ff" fill-opacity=".55" stroke="#3a3a3a" stroke-width="1.2"/><rect x="-0.9" y="4" width="1.8" height="5" rx=".8" fill="#5a3a1a"/></g>', headset: '<path d="M10 18 q0-11 10-11 q10 0 10 11" stroke="#2a2a2a" stroke-width="1.6" fill="none"/><rect x="8" y="16" width="3.5" height="6" rx="1.5" fill="#2a2a2a"/><path d="M10 22 q2 5 7 5" stroke="#2a2a2a" stroke-width="1" fill="none"/>' }[f.acc];
    return `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="20" cy="20" r="19.5" fill="${T.col}" opacity=".9"/><path d="M6 40 q2-11 14-11 q12 0 14 11z" fill="${f.coat}"/><circle cx="20" cy="18" r="8.5" fill="${f.skin}"/>${hair}<circle cx="17" cy="18.5" r=".9" fill="#1a1a1a"/><circle cx="23" cy="18.5" r=".9" fill="#1a1a1a"/><path d="M17.5 22.5 q2.5 1.5 5 0" stroke="#6a3a2a" stroke-width=".9" fill="none"/>${acc}</svg>`;
  }

  // ---------- small helpers ----------
  const POW = { g: 1, h: 2, f: 0.6 };
  const power = us => us.reduce((a, u) => a + (POW[u.k] || 1) * (u.vet ? 1.4 : 1), 0);
  const nm = (st, c, x) => E.CITY(st, c).spaces[x].name.replace(/^The /, 'the ');
  const cityName = (st, c) => E.CITY(st, c).name;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const unitWords = us => { const by = {}; for (const u of us) by[u.k] = (by[u.k] || 0) + 1; return ['g', 'h', 'f'].filter(k => by[k]).map(k => plural(by[k], R.UNIT.human[k].one, R.UNIT.human[k].name.toLowerCase())).join(' and '); };
  const fighting = (st, c) => st.cities[c] && st.cities[c].status === 'fight';
  // pushing back in this city: its counter-moves work (5 confirmed), or the race is fully known
  const pushing = (st, c) => { const k = E.knowledge(st, c, st.cities[c].seat); return k.unlocked || k.full; };
  // my free units in city c that can reach x this round (or stand there already)
  function reachers(st, c, x, used) { return st.u.filter(u => u.o === HUMAN && u.c === c && !used.has(u.id) && !u.hj && (u.at === x || E.pathFor(st, u, x))); }
  function moveOrder(st, us, x, used) {
    const go = us.filter(u => u.at !== x); if (!go.length) return null;
    // one order per starting space: the engine moves a group from one space
    const at = go[0].at, ids = go.filter(u => u.at === at).map(u => u.id);
    const o = { ids, to: x, act: 'move' };
    return E.orderError(st, HUMAN, o, used) ? null : o;
  }
  // the units to send: the strongest that can reach, enough to beat what is there
  function pickForce(st, c, x, foeP, used, ratio) {
    const can = reachers(st, c, x, used).filter(u => u.at !== x).sort((a, b) => (POW[b.k] || 1) - (POW[a.k] || 1) || a.id - b.id);
    // a group moves together from one space: pick the best single space
    const by = new Map(); for (const u of can) { if (!by.has(u.at)) by.set(u.at, []); by.get(u.at).push(u); }
    let best = null;
    for (const [at, us] of by) {
      // leave one behind on a held stronghold, tower or gateway that has aliens next to it
      const p = E.CITY(st, c).spaces[at], keep = ['strong', 'relay', 'gate'].includes(p.kind) && E.adjAll(st, c, at).some(y => E.aliensAt(st, c, y).length) ? 1 : 0;
      const pool = us.slice(0, Math.max(0, us.length - keep)); let take = [], acc = 0;
      for (const u of pool) { take.push(u); acc += POW[u.k] * (u.vet ? 1.4 : 1); if (acc >= foeP * ratio + 0.5) break; }
      if (!take.length) continue;
      if (foeP > 0 && acc < foeP * ratio) continue;
      if (!best || acc > best.acc || (acc === best.acc && take.length < best.take.length)) best = { take, acc };
    }
    return best;
  }
  const visFoes = (st, c, x) => E.aliensAt(st, c, x);

  // ---------- Dr. Okafor: the Field Guide, from its clues only ----------
  function alienExpert(st, o) {
    const out = [];
    for (let c = 0; c < st.cities.length; c++) {
      if (!fighting(st, c) || (o.only != null && o.only !== c)) continue;
      const s = st.cities[c].seat, e = (st.guide[c] || {})[s]; if (!e || !e.seen) continue;
      const k = E.knowledge(st, c, s); if (k.full) continue;
      const whoN = 'the ' + E.markWho(st, s), mine = (o.picks || {})[c + ':' + s] || {};
      const sure = {}, hunch = {}; let sureN = 0, hunchN = 0, best = null;
      for (const f of st.seats[s].fields) {
        if (f === 'marks' || k.ver[f] != null) continue;
        const F = R.FIELDS[f], out2 = (e.fo || {})[f] || [], tips = (e.fs || {})[f] || [];
        const left = F.values.filter(v => !out2.includes(v)); if (!left.length) continue;
        if (left.length === 1) { sure[f] = left[0]; sureN++; if (!best || best.n > 1) best = { f, v: left[0], n: 1 }; }
        else if (left.length === 2) { const v = left.find(q => !tips.includes(q)) || left[0]; hunch[f] = v; hunchN++; if (!best) best = { f, v, n: 2 }; }
      }
      const picks = Object.assign({}, hunch, sure), newPicks = Object.keys(picks).filter(f => mine[f] !== picks[f]);
      if (best && newPicks.length) {
        const how = best.n === 1 ? "I'm sure" : 'I have a hunch';
        out.push({ id: `fg:${c}:${s}:${best.f}:${best.v}`, who: 'alien', c, sure: best.n === 1 ? 'sure' : 'hunch',
          text: `${how} ${whoN}' ${R.FIELDS[best.f].name.toLowerCase()} is "${H.valueName(best.f, best.v)}".${newPicks.length > 1 ? ` Do it fills in all ${newPicks.length} I can work out.` : ''}`,
          why: best.n === 1 ? `Our clues crossed out every other choice for ${R.FIELDS[best.f].name.toLowerCase()} in ${R.atEnd(cityName(st, c))}.` : `Only 2 choices are left for ${R.FIELDS[best.f].name.toLowerCase()}; my guess is the one no trick could have planted. It could be wrong.`,
          act: { t: 'picks', c, s, picks } });
      }
      // a muddled witness: say so, so nobody leans on that tip
      const mud = (st.wit || []).filter(q => q.c === c && q.s === s && q.muddled && q.f && q.r >= st.round - 2).pop();
      if (mud) out.push({ id: `mud:${mud.id}`, who: 'alien', c, sure: 'hunch', text: `Careful with ${mud.name}'s tip about ${R.FIELDS[mud.f].name.toLowerCase()}: they were muddled.`, why: 'A shaken witness can get it wrong. Their tip is marked unconfirmed: it crosses nothing out.', act: null });
      // Share intel: worth it when 5 are filled and most of them are sure
      const filled = k.count + sureN + hunchN;
      if (filled >= R.KNOW.share && st.wait && st.wait.kind === 'plan' && (sureN >= 3 || (k.count + sureN >= R.KNOW.share)) && hunchN <= 1 && !E.silent(st, c)) {
        const risky = hunchN > 0, push = k.count + sureN + hunchN >= R.KNOW.counters && !k.unlocked;
        out.push({ id: `share:${c}:${s}:${st.round}`, who: 'alien', c, sure: risky ? 'fairly sure' : 'sure',
          text: `Worth a Share intel about ${whoN} in ${cityName(st, c)}${risky ? ': one guess is a hunch' : ''}.`,
          why: `${sureN} trait${sureN === 1 ? ' is' : 's are'} certain from the clues${hunchN ? `, ${hunchN} a guess` : ''}.${push ? ' If it works our counter-moves kick in there.' : ''} Troops in that city hold still this round.`,
          act: { t: 'share', c, s, picks } });
      }
    }
    return out;
  }

  // ---------- Sgt. Bell: soft targets, cheap wins, hiding, matchups ----------
  function military(st, o) {
    const out = [], used = o.used;
    for (let c = 0; c < st.cities.length; c++) {
      if (!fighting(st, c) || (o.only != null && o.only !== c)) continue;
      const C = E.CITY(st, c), cs = st.cities[c], s = cs.seat, k = E.knowledge(st, c, s), push = pushing(st, c);
      const weakK = k.ver.weak ? k.ver.weak.replace(/[+-]\d$/, '') : null, strongK = k.ver.strong ? k.ver.strong.replace(/[+-]\d$/, '') : null;
      // soft targets: small groups we outnumber, on ground worth having
      const tg = [];
      for (let x = 0; x < C.spaces.length; x++) {
        const foes = visFoes(st, c, x); if (!foes.length) continue;
        const p = C.spaces[x], sp = cs.sp[x], fp = power(foes);
        let v = 3 - fp * 0.4;
        if (sp.t === 'nest') v += 3; if (sp.t === 'pen') v += 3; if (sp.t === 'pod') v += 2.5; if (['relay', 'gate'].includes(p.kind)) v += 2; if (p.kind === 'strong') v += 1.5; if (p.kind === 'hood' && sp.civ) v += 1;
        if (strongK && foes.length && ['g', 'h', 'f'].includes(strongK)) v -= 0.5;
        tg.push({ x, v, fp, foes });
      }
      tg.sort((a, b) => b.v - a.v || a.x - b.x);
      let n = 0;
      for (const t of tg) {
        const f = pickForce(st, c, t.x, t.fp, used, push ? 1.3 : 2);
        if (!f) continue;
        // a confirmed weakness: bring that kind if we can
        const ord = moveOrder(st, f.take, t.x, used); if (!ord) continue;
        const us = f.take.filter(u => ord.ids.includes(u.id));
        const match = weakK && us.some(u => u.k === weakK) ? ` They're weak against ${R.UNIT.human[weakK].name.toLowerCase()} (confirmed).` : strongK && us.some(u => u.k === strongK) ? ` Careful: they're strong against ${R.UNIT.human[strongK].name.toLowerCase()}.` : '';
        const what = t.foes.length;
        out.push({ id: `hit:${c}:${t.x}:${st.round}`, who: 'military', c, at: t.x,
          text: push ? `Push the aliens off ${nm(st, c, t.x)}: send ${unitWords(us)}.` : `Soft target: hit ${plural(what, 'alien', 'aliens')} at ${nm(st, c, t.x)} with ${unitWords(us)}.`,
          why: `We'd outnumber the aliens there about ${Math.max(1, Math.round(f.acc / Math.max(0.5, t.fp)))} to 1${push ? ', and our counter-moves work in this city' : ': a cheap win'}.${match}`,
          act: { t: 'order', o: ord } });
        if (++n >= 1) break;
      }
      // hide: fighters in the open next to a stronger group
      for (const x of [...new Set(st.u.filter(u => u.o === HUMAN && u.c === c && u.k === 'g' && !used.has(u.id) && !E.hiddenNow(st, u)).map(u => u.at))]) {
        if (['strong', 'relay', 'gate'].includes(C.spaces[x].kind) && cs.sp[x].own === HUMAN) continue;   // they guard it: stay
        const mine = st.u.filter(u => u.o === HUMAN && u.c === c && u.at === x && !used.has(u.id));
        const near = E.adjAll(st, c, x).reduce((a, y) => a + power(visFoes(st, c, y)), 0);
        if (near < power(mine) * 1.5 + 1 || visFoes(st, c, x).length) continue;
        const fighters = mine.filter(u => u.k === 'g');
        const safe = E.reach(st, fighters[0]).filter(y => { const sp = cs.sp[y], p = C.spaces[y]; return !visFoes(st, c, y).length && ((sp.own === HUMAN && (p.kind === 'hood' || p.kind === 'under') && sp.t === 'ok') || sp.t === 'rubble'); });
        if (!safe.length) continue;
        safe.sort((a, b) => E.adjAll(st, c, a).reduce((q, y) => q + power(visFoes(st, c, y)), 0) - E.adjAll(st, c, b).reduce((q, y) => q + power(visFoes(st, c, y)), 0) || a - b);
        const ord = { ids: fighters.map(u => u.id), to: safe[0], act: 'move' }; if (E.orderError(st, HUMAN, ord, used)) continue;
        out.push({ id: `hide:${c}:${x}:${st.round}`, who: 'military', c, at: safe[0], text: `Pull the ${plural(fighters.length, 'fighter', 'fighters')} at ${nm(st, c, x)} back to ${nm(st, c, safe[0])}.`, why: `They're out in the open next to a bigger alien group. At ${nm(st, c, safe[0])} they're hidden: the aliens can't hit them unless they search there.`, act: { t: 'order', o: ord } });
        break;
      }
      // nothing cheap to hit: dig in where they are close (a stronghold or the tower), or simply say so
      if (!n) {
        const spots = [...new Set(st.u.filter(u => u.o === HUMAN && u.c === c && !used.has(u.id) && !u.hj).map(u => u.at))].filter(x => ['strong', 'relay', 'gate'].includes(C.spaces[x].kind) && E.adjAll(st, c, x).some(y => visFoes(st, c, y).length));
        const x = spots.sort((a, b) => E.adjAll(st, c, b).reduce((q, y) => q + power(visFoes(st, c, y)), 0) - E.adjAll(st, c, a).reduce((q, y) => q + power(visFoes(st, c, y)), 0) || a - b)[0];
        if (x != null) { const ord = { ids: st.u.filter(u => u.o === HUMAN && u.c === c && u.at === x && !used.has(u.id) && !u.hj).map(u => u.id), act: 'dig' }; if (!E.orderError(st, HUMAN, ord, new Set(used))) out.push({ id: `dig:${c}:${x}:${st.round}`, who: 'military', c, at: x, text: `Nothing cheap to hit in ${R.atEnd(cityName(st, c))}. Dig in at ${nm(st, c, x)}.`, why: 'Aliens are right next door. Troops dug in on a stronghold are much harder to beat: let the aliens come to us.', act: { t: 'order', o: ord } }); }
      }
      // dangerous moves to avoid, once we know
      if (k.ver.provoked === 'wallsBroken' && (cs.wall || []).some(w => E.isAlien(w)) && !E.enraged(st, s)) out.push({ id: `nobreach:${c}:${st.round}`, who: 'military', c, text: `Don't knock down walls in ${cityName(st, c)} unless you must.`, why: 'Confirmed: breaking their walls enrages them, and they hit harder for a while.', act: null });
      if (E.enraged(st, s) && !push) out.push({ id: `rage:${c}:${st.round}`, who: 'military', c, text: `The aliens in ${cityName(st, c)} are enraged: dig in and wait it out.`, why: 'Enraged aliens hit one better and land more. It cools down a round at a time.', act: null });
    }
    return out;
  }

  // ---------- Rosa Vance: Reinforcements, pods, rescues, haulers, caches ----------
  function need(st, c) {
    const cs = st.cities[c], seat = st.seats[cs.seat], ph = seat.ph || [], prog = ph.length ? ph[ph.length - 1].p : 0;
    const al = st.u.filter(u => u.c === c && u.o !== HUMAN).length, hu = st.u.filter(u => u.c === c && u.o === HUMAN).length;
    return prog * 0.06 + (al - hu) * 0.5 + (E.enraged(st, cs.seat) ? 1 : 0) + (st.caps || []).filter(q => q.c === c).length * 1.5;
  }
  function needWhy(st, c) {
    const cs = st.cities[c], seat = st.seats[cs.seat], ph = seat.ph || [], prog = ph.length ? ph[ph.length - 1].p : 0;
    const al = st.u.filter(u => u.c === c && u.o !== HUMAN).length, hu = st.u.filter(u => u.c === c && u.o === HUMAN).length, bits = [];
    if (prog) bits.push(`their progress there is ${prog}%`);
    if (al > hu) bits.push(`we see ${al} aliens to our ${hu} units`);
    if ((st.caps || []).some(q => q.c === c)) bits.push('people are held in a pod');
    if (E.enraged(st, cs.seat)) bits.push('they are enraged');
    return bits.length ? bits.join(', ') : 'it is the city most at risk';
  }
  function supply(st, o) {
    const out = [], used = o.used, w = st.wait || {};
    if (w.kind === 'place') {
      const pools = E.humanPools(st), placed = o.placed || [];
      const left = (pool, k) => (pool.u[k] || 0) - placed.filter(q => q[4] === pool.i && q[0] === k).reduce((n, q) => n + q[3], 0);
      for (const pool of pools) {
        const ks = ['g', 'h', 'f'].filter(k => left(pool, k) > 0); if (!ks.length) continue;
        if (pool.kind === 'city' && o.only != null && pool.c !== o.only) continue;   // Easy start: the partner places those
        let cities = pool.kind === 'city' ? [pool.c] : st.cities.map((x, c) => c).filter(c => fighting(st, c) && E.rallyOk(st, c));
        if (o.only != null && pool.kind !== 'city' && cities.includes(o.only)) cities = [o.only];
        if (!cities.length) continue;
        cities.sort((a, b) => need(st, b) - need(st, a) || a - b);
        const c = cities[0], spots = E.placeSpots(st, HUMAN, c, pool.kind); if (!spots.length) continue;
        const C = E.CITY(st, c);
        const score = x => { const p = C.spaces[x]; let v = 0; for (const y of E.adjAll(st, c, x)) v += visFoes(st, c, y).length; if (p.kind === 'strong') v += 2; if (p.kind === 'relay') v += 1.5; if (p.kind === 'hood') v += 1; return v; };
        spots.sort((a, b) => score(b) - score(a) || a - b);
        const list = ks.map(k => [k, c, spots[0], left(pool, k), pool.i]);
        const trial = { place: placed.concat(list) }; if (E.placeError(st, HUMAN, trial)) continue;
        const name = (st.cards.guer[pool.i] || {}).name || 'new troops', n = list.reduce((a, q) => a + q[3], 0);
        out.push({ id: `place:${pool.i}:${st.round}`, who: 'supply', c, at: spots[0], text: pool.kind === 'city' ? `Put the ${plural(n, 'new fighter', 'new fighters')} (${name}) at ${nm(st, c, spots[0])}.` : `Put the ${plural(n, 'new troop', 'new troops')} at ${nm(st, c, spots[0])} in ${R.atEnd(cityName(st, c))}.`,
          why: pool.kind === 'city' ? `The card puts them in ${cityName(st, c)}; ${nm(st, c, spots[0])} ${R.many(nm(st, c, spots[0])) ? 'are' : 'is'} ours and close to the aliens.` : o.only != null ? `${cityName(st, c)} is the city you lead; ${nm(st, c, spots[0])} ${R.many(nm(st, c, spots[0])) ? 'are' : 'is'} ours and closest to the aliens.` : `${cityName(st, c)} needs them most: ${needWhy(st, c)}.`, act: { t: 'place', list } });
        if (out.length >= 2) break;
      }
      return out;
    }
    if (w.kind !== 'plan') return out;
    // people held on a countdown: the soonest first
    const caps = (st.caps || []).filter(q => fighting(st, q.c) && (o.only == null || q.c === o.only)).map(q => Object.assign({ left: H.capLeft(st, q) }, q)).sort((a, b) => a.left - b.left || b.n - a.n);
    for (const q of caps) {
      const foeP = power(visFoes(st, q.c, q.at)), f = pickForce(st, q.c, q.at, foeP, used, 1.2); if (!f) continue;
      const ord = moveOrder(st, f.take, q.at, used); if (!ord) continue;
      out.push({ id: `pod:${q.c}:${q.at}:${st.round}`, who: 'supply', c: q.c, at: q.at, text: `${plural(q.n, 'person', 'people')} held in a pod at ${nm(st, q.c, q.at)}: shipped off ${q.left <= 1 ? 'at the end of this round' : `in ${q.left} rounds`}. Go get them.`, why: `Take ${nm(st, q.c, q.at)} before the countdown ends to free them${q.f ? ' (some are our fighters)' : ''}. Too late and they're gone for good.`, act: { t: 'order', o: ord } });
      break;
    }
    // salvage haulers on the road: ambush them (the parts arm a fighter)
    for (const h of st.hauls || []) {
      if (!fighting(st, h.c) || (o.only != null && h.c !== o.only) || visFoes(st, h.c, h.at).length) continue;
      const f = pickForce(st, h.c, h.at, 0, used, 1); if (!f) continue; const ord = moveOrder(st, f.take.slice(0, 2), h.at, used); if (!ord) continue;
      out.push({ id: `haul:${h.c}:${h.at}:${st.round}`, who: 'supply', c: h.c, at: h.at, text: `Ambush the salvage hauler at ${nm(st, h.c, h.at)}.`, why: 'It has no guard. Wrecking it is a mission, and the parts make one of our fighters a veteran.', act: { t: 'order', o: ord } });
      break;
    }
    // a crashed ship: hold the space at the end of the round for a technical and a clue
    for (const c in st.crash || {}) { const cr = st.crash[c]; if (!cr || cr.r !== st.round || !fighting(st, +c) || (o.only != null && +c !== o.only)) continue; const foeP = power(visFoes(st, +c, cr.at)); const f = pickForce(st, +c, cr.at, foeP, used, 1.5); if (!f) continue; const ord = moveOrder(st, f.take, cr.at, used); if (!ord) continue; out.push({ id: `crash:${c}:${st.round}`, who: 'supply', c: +c, at: cr.at, text: `Grab the crashed ship at ${nm(st, +c, cr.at)}.`, why: 'Hold it at the end of the round: its tech gives us a technical and a clue.', act: { t: 'order', o: ord } }); }
    // survivors: free fighters or a scout standing in rubble or a gutted shell can search it (rescues pay twice)
    if (R.WITNESS) for (const u of st.u) {
      if (u.o !== HUMAN || used.has(u.id) || u.hj || !fighting(st, u.c) || (o.only != null && u.c !== o.only)) continue;
      const ids = st.u.filter(q => q.o === HUMAN && q.c === u.c && q.at === u.at && !used.has(q.id) && R.WITNESS.search.kinds.includes(q.k)).map(q => q.id); if (!ids.length) continue;
      const ord = { ids, act: 'survivors' }; if (E.orderError(st, HUMAN, ord, new Set(used))) continue;
      out.push({ id: `survivors:${u.c}:${u.at}:${st.round}`, who: 'supply', c: u.c, at: u.at, text: `Search ${nm(st, u.c, u.at)} for survivors: our troops there look through the rubble.`, why: 'People hide in rubble. Whoever we find may have seen the aliens up close: a clue for the Field Guide. They stay put this round; to do it yourself, tap them, then 🔎 Search.', act: { t: 'order', o: ord } });
      break;
    }
    return out.slice(0, 2);
  }

  // ---------- Sparks Kim: towers, lines, gateways, beacons, summits, going dark ----------
  function comms(st, o) {
    const out = [], used = o.used, w = st.wait || {};
    if (w.kind !== 'plan') { if (!st.cities.some((cs, c) => fighting(st, c) && E.rallyOk(st, c))) out.push({ id: `notower:${st.round}`, who: 'comms', text: 'We hold no radio tower: new troops have nowhere to go.', why: 'Reinforcements only reach a city whose tower we hold. Retake one this round.', act: null }); return out; }
    for (let c = 0; c < st.cities.length; c++) {
      if (!fighting(st, c) || (o.only != null && o.only !== c)) continue;
      const C = E.CITY(st, c), cs = st.cities[c], seat = st.seats[cs.seat], k = E.knowledge(st, c, cs.seat);
      // the tower lost: retake it
      if (!E.towerHeld(st, c) && cs.tower !== 'gone') { const foeP = power(visFoes(st, c, C.relay)), f = pickForce(st, c, C.relay, foeP, used, 1.5); const ord = f && moveOrder(st, f.take, C.relay, used); if (ord) out.push({ id: `tower:${c}:${st.round}`, who: 'comms', c, at: C.relay, text: `Retake the radio tower in ${R.atEnd(cityName(st, c))}.`, why: 'Without it the city is cut off: no Reinforcements, no shared notes, and help comes later.', act: { t: 'order', o: ord } }); }
      // a gateway they hold: our line out
      for (const t in C.gw) { const g = C.gw[t]; if (!E.isAlien(cs.sp[g].own)) continue; const foeP = power(visFoes(st, c, g)), f = pickForce(st, c, g, foeP, used, 1.5); const ord = f && moveOrder(st, f.take, g, used); if (ord) { out.push({ id: `gate:${c}:${g}:${st.round}`, who: 'comms', c, at: g, text: `Take back ${nm(st, c, g)}: our ${t === 'hwy' ? 'highway' : 'rail line'} out of ${R.atEnd(cityName(st, c))}.`, why: 'Hold the gateways and troops can move between cities; lose them all and the city is cut off.', act: { t: 'order', o: ord } }); break; } }
      // a beacon we know: stand on it alone to destroy it (worth more when they team up well)
      for (const nk of seat.nk) { if (seat.nd[nk.i]) continue; const foeP = power(visFoes(st, c, nk.at)), f = pickForce(st, c, nk.at, foeP, used, pushing(st, c) ? 1.3 : 1.6); const ord = f && moveOrder(st, f.take, nk.at, used); if (!ord) continue; const team = k.ver.team; out.push({ id: `beacon:${c}:${nk.at}:${st.round}`, who: 'comms', c, at: nk.at, text: `Destroy the alien beacon at ${nm(st, c, nk.at)}.`, why: `Our troops alone on it at the end of the round destroy it. It's a mission, and it cuts this race's link to the other alien races${['thrives', 'leans', 'leader'].includes(team) ? ' (confirmed: they are weaker alone)' : ''}.`, act: { t: 'order', o: ord } }); break; }
      // going dark: their gear flickered or turned
      const hj = st.u.some(u => u.hj && u.c === c), flk = (st.flk || []).some(f => f.c === c && f.r >= st.round - 1);
      if ((hj || flk) && !cs.dark) { const u = st.u.find(q => q.o === HUMAN && q.c === c && !used.has(q.id) && !q.hj); if (u) out.push({ id: `dark:${c}:${st.round}`, who: 'comms', c, text: `Go dark in ${R.atEnd(cityName(st, c))}.`, why: hj ? 'One of our trucks or drones is hijacked: cutting every signal frees it.' : 'A radio flickered: something is listening. Going dark cuts it off (but no Reinforcements there while dark).', act: { t: 'order', o: { ids: [u.id], act: 'dark' } } }); }
    }
    // a summit: one fighter pools what every connected city has confirmed (when one city knows clearly more)
    if (st.summitR <= st.round - 3) {
      const ks = st.cities.map((cs, c) => fighting(st, c) ? E.knowledge(st, c, cs.seat).count : -1);
      for (let c = 0; c < st.cities.length; c++) {
        if (!fighting(st, c) || (o.only != null && o.only !== c) || E.isolated(st, c)) continue;
        const behind = st.cities.some((cs, d) => d !== c && fighting(st, d) && ks[d] >= 0 && Math.max(...ks) - ks[d] >= 2);
        if (!behind) continue;
        const u = st.u.find(q => q.o === HUMAN && q.c === c && q.k === 'g' && !used.has(q.id) && !E.orderError(st, HUMAN, { ids: [q.id], act: 'summit' }, used)); if (!u) continue;
        out.push({ id: `summit:${st.round}`, who: 'comms', c, at: u.at, text: `Call a summit from ${R.atEnd(cityName(st, c))}.`, why: 'One city has confirmed more traits than another. A summit shares the Field Guide between every connected city.', act: { t: 'order', o: { ids: [u.id], act: 'summit' } } });
        break;
      }
    }
    return out.slice(0, 2);
  }

  // ---------- Prof. Marsh: experiments that cross out Field Guide values (Andy, Dec 12, 2026: "an advisor that helps us
  // figure out HOW to determine traits, like if you attack them in rubble, we can see if they get an advantage") ----------
  // Built on the engine's own clue rule (engine.js battleClue): a battle crosses values out of a trait when the values
  // still open there would have shown different things in that exact situation (E.predict on the battle's context);
  // up to R.KNOW.battleFields such traits a battle, picked by a public hash. So a planned attack's context (who comes,
  // where, by day or night, how many) tells, from public facts and the player's Field Guide alone, which traits it
  // will test and what each outcome would cross out. Never the true values.
  const BATTLE_KINDS = ['when', 'mode', 'vs', 'team'];
  // the context of a battle if these units attack the aliens at x and the aliens stay put (as the engine builds it)
  function testCtx(st, c, x, s, us) { const ids = new Set(us.map(u => u.id)); const st2 = Object.create(st); st2.u = st.u.map(u => ids.has(u.id) ? Object.assign({}, u, { at: x }) : u);   /* no copy of the state: nothing secret is read */ return E.ctxFor(st2, c, x, s); }
  // the traits a battle in that context would test: { fields: the ones the engine's hash picks (in order), open: every
  // trait it could tell you about, split: per trait, the open values grouped by what they would show }
  function testsOf(st, c, x, s, ctx) {
    const e = (st.guide[c] || {})[s] || {}, kn = E.knowledge(st, c, s), split = {}, open = [];
    for (const f of st.seats[s].fields) {
      if (f === 'marks' || kn.ver[f] != null) continue; const F = R.FIELDS[f]; if (!BATTLE_KINDS.includes(F.kind)) continue;
      const left = F.values.filter(v => !((e.fo || {})[f] || []).includes(v)); if (left.length < 2) continue;
      const by = new Map(); for (const v of left) { const k = JSON.stringify(E.predict(f, v, ctx)); if (!by.has(k)) by.set(k, []); by.get(k).push(v); }
      if (by.size < 2) continue;   // every open value would show the same: this fight can't tell them apart
      open.push(f); split[f] = [...by.entries()].map(([k, vs]) => ({ shows: JSON.parse(k), vs }));
    }
    const pool = open.slice(), fields = [], n = Math.min(pool.length, R.KNOW.battleFields || 1);
    for (let i = 0; i < n; i++) fields.push(pool.splice(E.ihash(st.gid, st.round, c, x, s, i) % pool.length, 1)[0]);
    return { fields, open, split };
  }
  // one line: what each outcome of the test would cross out
  function outcomeLine(st, c, s, f, sp) {
    const F = R.FIELDS[f], vn = v => `"${H.valueName(f, v)}"`, list = vs => vs.length > 2 ? `${vn(vs[0])} and ${vs.length - 1} more` : vs.map(vn).join(' and ');
    if (F.kind === 'when') { const yes = (sp.find(q => q.shows === true) || { vs: [] }).vs, no = (sp.find(q => q.shows === false) || { vs: [] }).vs; const eff = H.EFFECT_WORDS[F.effect] || { past: 'did it', base: 'do it' }; return `${F.name}: if they ${eff.base} there, ${list(no)} ${no.length === 1 ? 'is' : 'are'} crossed out; if not, ${list(yes)}.`; }
    if (F.kind === 'vs') { const on = sp.filter(q => q.shows !== 0).flatMap(q => q.vs), off = (sp.find(q => q.shows === 0) || { vs: [] }).vs; const better = f === 'strong' ? 'fight better' : 'fight worse'; return `${F.name}: if they ${better} there, ${on.length === 1 ? `${vn(on[0])} is likely` : `it is one of ${list(on)}`}; if not, ${list(on)} ${on.length === 1 ? 'gets' : 'get'} crossed out.`; }
    if (F.kind === 'mode') return `${F.name}: what they do after dark crosses out every choice that would have done something else.`;
    return `${F.name}: how they fight ${st.seats[s].quiet ? 'cut off from the other races' : 'while linked to the other races'} crosses some choices out.`;
  }
  function scientist(st, o) {
    const out = [], used = o.used; if (!st.wait || st.wait.kind !== 'plan') return out;
    const cands = [];
    for (let c = 0; c < st.cities.length; c++) {
      if (!fighting(st, c) || (o.only != null && o.only !== c)) continue;
      const C = E.CITY(st, c), s = st.cities[c].seat, e = (st.guide[c] || {})[s]; if (!e || !e.seen) continue;
      const k = E.knowledge(st, c, s); if (k.full) continue;
      for (let x = 0; x < C.spaces.length; x++) {
        const foes = E.aliensAt(st, c, x).filter(u => u.o === s); if (!foes.length || E.humansAt(st, c, x).length) continue;
        const by = new Map(); for (const u of reachers(st, c, x, used)) { if (u.at === x) continue; if (!by.has(u.at)) by.set(u.at, []); by.get(u.at).push(u); }
        for (const [at, us0] of by) {
          // never empties a stronghold, the tower or a gateway with aliens next to it (one stays, as Sgt. Bell keeps one)
          const keep = ['strong', 'relay', 'gate'].includes(C.spaces[at].kind) && E.adjAll(st, c, at).some(y => E.aliensAt(st, c, y).length) && E.humansAt(st, c, at).length <= us0.length ? 1 : 0;
          const us = us0.slice().sort((a, b) => (POW[a.k] || 1) - (POW[b.k] || 1) || a.id - b.id).slice(keep); if (!us.length) continue;
          // the whole group, and (when it is mixed) one kind alone: who comes changes what a fight tests (Strongest against)
          const opts = [us]; for (const kk of ['g', 'h']) { const one = us.filter(u => u.k === kk); if (one.length && one.length < us.length) opts.push(one); }
          for (const g of opts) {
            const ord = moveOrder(st, g, x, used); if (!ord) continue;
            const ctx = testCtx(st, c, x, s, g), T = testsOf(st, c, x, s, ctx); if (!T.fields.length) continue;
            const pv = H.attackPreview(st, g, c, x), risk = pv.mine >= 2 * pv.theirs ? 0 : pv.verdict === 'likely loss' ? 2 : 1;   // low risk: 2 to 1 (as Sgt. Bell asks of a cheap win)
            // how much it narrows the guide (traits near done count more), minus the risk, minus troops sent
            const leftN = f => R.FIELDS[f].values.filter(v => !((st.guide[c][s].fo || {})[f] || []).includes(v)).length, gain = T.fields.reduce((n, f) => n + 1 + 2 / leftN(f), 0);
            cands.push({ c, s, x, g, ord, ctx, T, pv, risk, score: gain - risk * 1.6 - g.length * 0.08 });
          }
        }
      }
    }
    cands.sort((a, b) => a.risk - b.risk || b.score - a.score || a.x - b.x);
    const safe = cands.filter(q => q.risk < 2), pickL = (safe.length ? safe : cands).slice(0, 3), seen = new Set();
    for (const q of pickL) {
      if (seen.has(q.c + ':' + q.x) || out.length >= 2) continue; seen.add(q.c + ':' + q.x);
      const { c, s, x, g, ctx, T, pv } = q, who = 'the ' + E.markWho(st, s), where = [];
      if (ctx.rubble) where.push('in the rubble'); if (ctx.stronghold) where.push('at a stronghold'); if (ctx.night) where.push('at night'); if (ctx.na > ctx.nh) where.push('while they outnumber you'); else if (ctx.na < ctx.nh) where.push('while you outnumber them'); if (ctx.own) where.push('on their own ground');
      const head = T.fields[0], others = T.fields.slice(1).map(f => R.FIELDS[f].name);
      const riskL = q.risk === 0 ? `low (your ⚔${pv.mine} vs their ~⚔${pv.theirs})` : q.risk === 1 ? `a close fight (your ⚔${pv.mine} vs their ~⚔${pv.theirs})` : `you're outnumbered there (your ⚔${pv.mine} vs their ~⚔${pv.theirs})`;
      out.push({ id: `lab:${c}:${x}:${g.map(u => u.id).join('.')}:${st.round}`, who: 'lab', c, at: x, sure: q.risk === 2 ? 'risky' : null, whyLabel: 'Tests',
        // short on the card (what, where, what it tests, the risk); the rest behind "More" (Andy: about 3 lines on a phone)
        text: `🔬 Test: attack ${who} at ${nm(st, c, x)} with ${unitWords(g)}.`,
        why: `${R.FIELDS[head].name}${others.length ? `, +${others.length} more` : ''}. Risk: ${q.risk === 0 ? 'low' : q.risk === 1 ? 'close fight' : 'outnumbered'}.`,
        more: `${outcomeLine(st, c, s, head, T.split[head])}${others.length ? ` Also tests: ${others.join(', ')}.` : ''}${where.length ? ` The fight would be ${where.join(', ')}.` : ''} Risk: ${riskL}. It works if they stay put.`,
        test: { c, s, x, fields: T.fields, ctx, ord: q.ord, label: ctx.rubble ? 'rubble' : ctx.stronghold ? 'stronghold' : ctx.night ? 'night-time' : nm(st, c, x) },
        act: q.risk === 0 ? { t: 'order', o: q.ord } : null });   // only a likely win is one tap away; a close or risky test is yours to decide (Show me)
    }
    return out;
  }
  // everything, in the order the screen shows it: at most 2 from each advisor
  function advise(st, o) {
    o = Object.assign({ used: new Set(), placed: [], picks: {}, skip: new Set() }, o || {});
    if (!st || st.phase !== 'play' || !st.wait) return [];
    const w = st.wait; if (w.kind !== 'place' && w.kind !== 'plan') return [];
    const all = [];
    const take = list => { let n = 0; for (const s of list) { if (o.skip.has(s.id) || n >= 2) continue; all.push(s); n++; } };
    take(supply(st, o)); take(military(st, o)); take(comms(st, o)); take(alienExpert(st, o)); take(scientist(st, o));
    // one free hand never acts twice: drop suggestions whose units an earlier one already uses
    const usedHere = new Set(); const out = [];
    for (const s of all) { const ids = s.act && s.act.t === 'order' ? s.act.o.ids : []; if (ids.some(id => usedHere.has(id))) continue; ids.forEach(id => usedHere.add(id)); out.push(s); }
    // the most urgent first
    const rank = s => (s.act ? 0 : 5) + ({ supply: 1, military: 2, comms: 3, alien: 4, lab: 4.5 }[s.who] || 5) + (/^pod:/.test(s.id) ? -3 : 0) + (/^tower:/.test(s.id) ? -2 : 0);
    for (const s of out) { s.text = s.text.replace(/\.\.$/, '.').replace(/\.\. /g, '. '); s.why = s.why.replace(/\.\.$/, '.').replace(/\.\. /g, '. '); }
    return out.sort((a, b) => rank(a) - rank(b));
  }

  // ================= the alien councils (Andy, Dec 12, 2026: "are there advisors for alien players?") =================
  // Each race has three advisors of its own (a strategist, a warleader and a veil-keeper), drawn in the same style. They
  // explain the alien bot's own choices for this step one piece at a time (where to land, whom to hit or avoid, when to
  // pull back towards the goal, what to build), and warn when a fight would give a trait away to the human Field Guide.
  // They read what that alien player can see: the public state and its own vault (never another seat's vault). Taking
  // every "Do it" builds exactly the bot's plan, so an alien player who follows them does as well as the bot.
  const COUNCIL = {
    takers: { shape: 'dome', names: ['Mother Harrow', 'Cagewright Vosk', 'The Hush'] },
    annihilators: { shape: 'horn', names: ['Marshal Cinder', 'Breaker Uln', 'The Ash Oracle'] },
    unseen: { shape: 'hood', names: ['The Pale Count', 'Knife-in-Fog', 'Whisperer Ilt'] },
    architects: { shape: 'visor', names: ['The Chief Draftsman', 'Foreman Krel', 'The Surveyor'] },
    swarm: { shape: 'mandible', names: ['The Brood Queen', 'Hive Sergeant Zix', 'The Drone-Mind'] },
    chorus: { shape: 'shell', names: ['First Voice', 'Second Voice', 'Third Voice'] },
    grapes: { shape: 'cluster', names: ['Vintner Oom', 'Picker Captain Brae', 'The Cellar Keeper'] },
    reef: { shape: 'coral', names: ['Old Coral', 'Bulwark Prime', 'The Lantern Seer'] }
  };
  const ROLES = [{ id: 'strat', role: 'Strategist' }, { id: 'war', role: 'Warleader' }, { id: 'veil', role: 'Veil-keeper' }];
  // a council member by id ("a:<race>:<role>"), or a human advisor
  function member(id) {
    if (TEAM[id]) return TEAM[id];
    const m = /^a:([a-z]+):([a-z]+)$/.exec(id || ''); if (!m || !R.races[m[1]]) return null;
    const i = ROLES.findIndex(r => r.id === m[2]), D = R.races[m[1]], C = COUNCIL[m[1]] || { names: ['Elder', 'Captain', 'Watcher'] };
    return { id, name: C.names[i] || ROLES[i].role, role: ROLES[i].role, col: D.glow || D.color || '#c7b8ff', race: m[1] };
  }
  // their portraits: the human advisors' frame (a disc, shoulders, a head, one mark of office), an alien head for each race
  function alienFace(id) {
    const M = member(id), D = R.races[M.race], shape = (COUNCIL[M.race] || {}).shape || 'dome', skin = D.color || '#8a6cff', glow = D.glow || '#ffd27a', dark = '#120c1a';
    const head = {
      dome: `<ellipse cx="20" cy="17" rx="8" ry="10" fill="${skin}"/>`,
      horn: `<ellipse cx="20" cy="18" rx="8" ry="8.5" fill="${skin}"/><path d="M13 12 l-4 -7 l6 4z M27 12 l4 -7 l-6 4z" fill="${dark}"/>`,
      hood: `<path d="M9 27 q0-20 11-20 q11 0 11 20z" fill="${dark}"/><ellipse cx="20" cy="18" rx="6.5" ry="7.5" fill="${skin}" opacity=".85"/>`,
      visor: `<rect x="12" y="9" width="16" height="17" rx="5" fill="${skin}"/><rect x="12" y="15" width="16" height="4" rx="2" fill="${dark}"/>`,
      mandible: `<ellipse cx="20" cy="16" rx="8" ry="8" fill="${skin}"/><path d="M14 21 q-2 6 2 8 M26 21 q2 6 -2 8" stroke="${dark}" stroke-width="2" fill="none"/>`,
      shell: `<path d="M11 22 q0-14 9-14 q9 0 9 14 q-9 4 -18 0z" fill="${skin}"/><path d="M14 13 h12 M13 17 h14" stroke="${dark}" stroke-width=".9"/>`,
      cluster: `<circle cx="16" cy="14" r="4.5" fill="${skin}"/><circle cx="24" cy="14" r="4.5" fill="${skin}"/><circle cx="20" cy="20" r="5.5" fill="${skin}"/>`,
      coral: `<ellipse cx="20" cy="18" rx="7.5" ry="8.5" fill="${skin}"/><path d="M14 11 l-3 -5 M17 9 l-1 -5 M23 9 l1 -5 M26 11 l3 -5" stroke="${skin}" stroke-width="2" stroke-linecap="round"/>`
    }[shape];
    const eyes = shape === 'visor' ? `<rect x="14" y="16" width="12" height="2" rx="1" fill="${glow}"/>` : `<ellipse cx="17" cy="17" rx="1.6" ry="1.1" fill="${glow}"/><ellipse cx="23" cy="17" rx="1.6" ry="1.1" fill="${glow}"/>`;
    const mark = { strat: `<path d="M13 9 l2 -3 l2.5 2.5 l2.5 -3 l2.5 3 l2.5 -2.5 l2 3" stroke="${glow}" stroke-width="1.1" fill="none"/>`, war: `<path d="M24 22 l4 5" stroke="${glow}" stroke-width="1.4"/>`, veil: `<path d="M12 21 q8 5 16 0 v4 q-8 4 -16 0z" fill="${dark}" opacity=".85"/>` }[M.id.split(':')[2]] || '';
    return `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="20" cy="20" r="19.5" fill="${M.col}" opacity=".9"/><path d="M6 40 q2-11 14-11 q12 0 14 11z" fill="${dark}"/>${head}${eyes}${mark}</svg>`;
  }
  const faceOf = id => TEAM[id] ? face(id) : alienFace(id);
  const KEY_TEXT = {
    surge: (q) => [`Surge: land ${q} more this round.`, 'More bodies now, while the resistance is stretched. It spends your supply.', 'war'],
    disguise: () => ['Land in disguise this round.', 'No marks show, and one false sighting goes into their Field Guide.', 'veil'],
    pen: () => ['Wall a big building into a pen.', 'A pen holds your prisoners: it brings your goal closer.', 'strat'],
    turn: () => ['Turn the prisoners in your pens.', 'Turned prisoners join you.', 'strat'],
    spread: () => ['Spread your signal ground.', 'Tech-infested ground hides you and feeds your goal.', 'strat'],
    site: () => ['Lay your build site.', 'The Spire rises there: every load of salvage goes to it.', 'strat'],
    nest: () => ['Grow a nest.', 'A nest breeds one of you a round, and covers the city.', 'strat'],
    wire: () => ['Wire a block.', 'Wired blocks reach their gear and hide nobody.', 'strat'],
    whisper: () => ['Whisper a false sighting.', 'You overheard their radio: plant a wrong clue.', 'veil'],
    pod: () => ['Grow a cluster pod.', 'Captives go into pods: each one you ship off is for good.', 'strat'],
    walls: (q) => [`Build ${q.length} wall${q.length > 1 ? 's' : ''} across the roads.`, 'Walls shut those roads to the resistance.', 'strat'],
    tap: () => ['Reach one of their trucks or drones in secret.', 'A sleeper you can spring later: their own gear follows your orders.', 'veil'],
    nodeAt: (q) => [`Hide your link node${q.length > 1 ? 's' : ''}.`, 'Your link to the other races runs through them. Far from their troops, they last.', 'veil'],
    combo: () => ['Strike together with another race.', 'A combined attack: your link nodes make it possible.', 'war'],
    spring: () => ['Spring your sleeper.', 'Their gear turns on them this round.', 'veil']
  };
  function alienCouncil(st, s, V, o) {
    o = o || {}; const out = [], w = st.wait; if (!V || !w || st.phase !== 'play' || (w.kind !== 'place' && w.kind !== 'plan') || !w.who.includes(s)) return out;
    const B = root.LSBots || (typeof require !== 'undefined' ? require('./bots.js') : null), J = JSON.stringify;
    const ch = B.alienChoices(st, s, V, w.kind); if (!ch) return out;
    const draft = o.draft || {}, c = st.seats[s].c, C = E.CITY(st, c), race = V.race, who = r => `a:${race}:${r}`, D = R.races[race];
    const goal = R.GOAL_TARGETS[D.motive.goal.type] || [], hid = !!st.seats[s].hidden || (w.kind === 'place' && st.round === 1 && D.hidden);
    const unitsAt = x => hid ? V.units.filter(q => q.at === x) : st.u.filter(u => u.o === s && u.at === x && u.c === c);
    const humanStr = x => E.humansAt(st, c, x).filter(h => !E.hiddenNow(st, h)).reduce((a, u) => a + (7 - E.UT(u).hit) * u.hp, 0);
    const alienStr = list => list.reduce((a, u) => a + (7 - R.UNIT.alien[u.k].hit) * (u.hp || 1), 0);
    const nmx = x => nm(st, c, x), goalWord = x => goal.includes(C.spaces[x].kind) && st.cities[c].sp[x].own !== s ? ` (${R.KIND_NAME[C.spaces[x].kind].toLowerCase()}: what your goal needs)` : '';
    if (w.kind === 'place') {
      if (ch.claim) return out;
      if (ch.place && ch.place.length && J(ch.place) !== J(draft.place || [])) {
        const n = ch.place.reduce((a, q) => a + q[2], 0), spots = [...new Set(ch.place.map(q => q[1]))];
        const far = x => Math.min(9, ...st.u.filter(u => u.o === HUMAN && u.c === c).map(u => E.dist(st, c, x, u.at)));
        const near = spots.find(x => E.within(st, c, x, 1).some(y => goal.includes(C.spaces[y].kind) && st.cities[c].sp[y].own !== s));
        out.push({ id: `al:land:${st.round}`, who: who('strat'), c, at: spots[0], text: `Land ${plural(n, 'unit', 'units')} at ${spots.map(nmx).join(' and ')}.`, why: (() => { const g2 = near != null ? E.within(st, c, near, 1).find(y => goal.includes(C.spaces[y].kind) && st.cities[c].sp[y].own !== s) : null, f0 = far(spots[0]); return g2 != null ? `${spots.includes(g2) ? 'At' : 'Next to'} ${nmx(g2)}, which your goal needs, ${plural(f0, 'road', 'roads')} from the nearest resistance troops.` : `Out of the resistance's reach for now: the nearest of their troops are ${plural(f0, 'road', 'roads')} away.`; })(), act: { t: 'alien', set: { place: ch.place } } });
      }
      for (const k of Object.keys(KEY_TEXT)) {
        if (k === 'combo' || k === 'spring' || ch[k] == null || ch[k] === false || (Array.isArray(ch[k]) && !ch[k].length) || J(ch[k]) === J(draft[k])) continue;
        const [text, why, r] = KEY_TEXT[k](ch[k]); const at = typeof ch[k] === 'number' ? ch[k] : Array.isArray(ch[k]) && typeof ch[k][0] === 'number' ? ch[k][0] : null;
        out.push({ id: `al:${k}:${st.round}`, who: who(r), c, at: at != null && C.spaces[at] ? at : null, text: k === 'nodeAt' ? text.replace(/\.$/, ` at ${[...new Set(ch[k])].map(nmx).join(' and ')}.`) : at != null && C.spaces[at] && k !== 'walls' ? text.replace(/\.$/, ` at ${nmx(at)}.`) : text, why, act: { t: 'alien', set: { [k]: ch[k] } } });
      }
    } else {
      const have = new Map((draft.moves || []).map(m => [m.id, m])), todo = (ch.moves || []).filter(m => { const d = have.get(m.id); return !d || d.to !== m.to || d.act !== m.act; });
      const by = new Map(); for (const m of todo) { const u = hid ? V.units.find(q => q.vid === m.id) : st.u.find(q => q.id === m.id); if (!u) continue; const key = u.at + '>' + m.to + ':' + m.act; if (!by.has(key)) by.set(key, { from: u.at, to: m.to, act: m.act, us: [], moves: [] }); by.get(key).us.push(u); by.get(key).moves.push(m); }
      const e = (st.guide[c] || {})[s] || {}, kn = E.knowledge(st, c, s);
      for (const g of by.values()) {
        const hs = humanStr(g.to), mine = alienStr(g.us);
        if (g.to !== g.from && hs > 0) {
          out.push({ id: `al:hit:${g.to}:${st.round}`, who: who('war'), c, at: g.to, text: `Strike the resistance at ${nmx(g.to)} with ${plural(g.us.length, 'unit', 'units')}.`, why: `Your ⚔${mine} against their ⚔${hs}${mine >= hs * 1.3 ? ': you outnumber them' : ': a close fight, but it pays'}${goalWord(g.to)}.`, act: { t: 'alien', moves: g.moves } });
          // a fight shows the humans what you are like: say what this one would give away
          const st2 = Object.create(st); st2.u = st.u.map(u => g.us.some(q => q.id === u.id) ? Object.assign({}, u, { at: g.to }) : u);
          const ctx = E.ctxFor(st2, c, g.to, s, hid ? g.us.map(q => q.k + q.hp) : null); if (hid) ctx.attacking = true;
          const P = E.paramsFor(V.vals, ctx), shownF = f => { const F = R.FIELDS[f]; return F.kind === 'when' || F.kind === 'mode' ? P[f] : f === 'strong' ? P.sv : f === 'weak' ? P.wv : f === 'team' ? P.tm : undefined; };
          let best = null;
          for (const f of st.seats[s].fields) {
            if (f === 'marks' || kn.ver[f] != null || !['when', 'mode', 'vs', 'team'].includes(R.FIELDS[f].kind)) continue;
            const out2 = R.FIELDS[f].values.filter(v => !((e.fo || {})[f] || []).includes(v) && E.predict(f, v, ctx) !== shownF(f));
            if (out2.length && (!best || out2.length > best.n)) best = { f, n: out2.length };
          }
          if (best) { const F = R.FIELDS[best.f], ew = (H.EFFECT_WORDS || {})[F.effect], sh = shownF(best.f);
            const what = F.kind === 'when' && ew ? (sh ? `you ${ew.base}` : `you don't ${ew.base}`) + ` ${ctx.attacking ? 'when you attack' : 'when you defend'}${ctx.night ? ' at night' : ''}` : `how you fight ${ctx.night ? 'at night' : 'by day'} (${F.name})`;
            out.push({ id: `al:give:${g.to}:${st.round}`, who: who('veil'), c, at: g.to, sure: 'careful', text: `Careful at ${nmx(g.to)}: this fight would show them ${what}.`, why: `It could cross out ${plural(best.n, 'choice', 'choices')} of "${F.name}" in their Field Guide. Worth it if the win matters more.`, act: null }); }
        } else if (g.to !== g.from) {
          const threat = E.adjAll(st, c, g.from).concat([g.from]).reduce((a, y) => a + humanStr(y), 0);
          const pull = threat > mine && E.dist(st, c, g.to, g.from) > 0 && E.adjAll(st, c, g.to).concat([g.to]).reduce((a, y) => a + humanStr(y), 0) < threat;
          out.push({ id: `al:mv:${g.from}:${g.to}:${st.round}`, who: who(pull ? 'war' : 'strat'), c, at: g.to, text: pull ? `Pull back from ${nmx(g.from)} to ${nmx(g.to)}.` : `Move ${plural(g.us.length, 'unit', 'units')} from ${nmx(g.from)} to ${nmx(g.to)}.`, why: pull ? `The resistance is stronger around ${nmx(g.from)} (about ⚔${threat} against your ⚔${mine}). Keep them for a fight you can win.` : (() => { const gd = x => Math.min(9, ...C.spaces.map((p, y) => goal.includes(p.kind) && st.cities[c].sp[y].own !== s ? E.dist(st, c, x, y) : 9)); return gd(g.to) < gd(g.from) ? `Closer to what your goal needs${goalWord(g.to)}.` : 'Into position for next round.'; })(), act: { t: 'alien', moves: g.moves } });
        } else {
          out.push({ id: `al:act:${g.from}:${g.act}:${st.round}`, who: who('strat'), c, at: g.from, text: `${plural(g.us.length, 'unit', 'units')} at ${nmx(g.from)}: ${({ dig: 'dig in', crater: 'crater the road', blow: 'blow it up', snatch: 'take people', flatten: 'flatten it', strip: 'strip it for salvage' })[g.act] || g.act}.`, why: 'Part of the plan for this round.', act: { t: 'alien', moves: g.moves } });
        }
      }
      for (const k of ['combo', 'spring']) if (ch[k] && J(ch[k]) !== J(draft[k])) { const [text, why, r] = KEY_TEXT[k](ch[k]); out.push({ id: `al:${k}:${st.round}`, who: who(r), c, text, why, act: { t: 'alien', set: { [k]: ch[k] } } }); }
    }
    // at most 2 from each advisor, the strikes and landings first
    const rank = a => (/^al:(land|hit)/.test(a.id) ? 0 : /^al:give/.test(a.id) ? 1 : 2);
    const by2 = {}; return out.filter(a => !(o.skip && o.skip.has(a.id))).sort((a, b) => rank(a) - rank(b)).filter(a => (by2[a.who] = (by2[a.who] || 0) + 1) <= 2);
  }
  // a council suggestion's "Do it", applied to an alien draft's choices (pure: returns the new choices)
  function applyAlien(ch0, act) { const ch = JSON.parse(JSON.stringify(ch0 || {})); if (act.set) Object.assign(ch, JSON.parse(JSON.stringify(act.set))); if (act.moves) { ch.moves = (ch.moves || []).filter(m => !act.moves.some(q => q.id === m.id)).concat(JSON.parse(JSON.stringify(act.moves))).sort((a, b) => a.id - b.id); }   /* in unit order, as the bot lists them */ return ch; }
  const A = { TEAM, face, faceOf, member, alienFace, alienCouncil, applyAlien, COUNCIL, advise, alienExpert, military, supply, comms, scientist, testCtx, testsOf, power };
  root.LSAdvisors = A;
  if (typeof module !== 'undefined' && module.exports) module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
