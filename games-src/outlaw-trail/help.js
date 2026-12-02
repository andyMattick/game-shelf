/* Outlaw Trail: the game explains itself (Dec 2, 2026, pipeline brief 06). Pure functions over the gang's view, shared
 * by the UI and the tests; nothing here changes the state:
 * - view: what the gang's seat may see (the Marshal's hidden spread, unscouted catches, unknown trails, the draw pile's
 *   order and the law still to come are taken out), the same no-peek rule as the bots;
 * - riderStatus / frontStatus: a status line for each rider and for the Marshal's front;
 * - robChecklist / lookChecklist / hireChecklist / retainChecklist / cashChecklist: every blocked action's requirements
 *   with a tick or a cross and the numbers ("✗ 1 of 2-3 riders picked"); engineCheck asks the engine itself (tests);
 * - advice: the 💡 "what to do next" line, most useful first;
 * - intents: what each lawman and townsperson in a heist or getaway will do next (from the bots' own state);
 * - unitCard / lootCard / nodeCard: the hover and tap cards; compareTags: the three jobs' trade-offs;
 * - grabFlow / dropFlow / fenceFlow / away: the money and the Marshal's moves, in words with the numbers;
 * - TOUR: the guided first run's steps. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const OT = node ? require('./engine.js') : root.OT, C = node ? require('./content.js') : root.OTContent;
  const Sc = () => root.OTScene || require('./scene.js');
  const Dk = () => root.OTDeck || require('./deck.js');
  // money in a fixed format (no toLocaleString: it differs by machine)
  const money = n => (n < 0 ? '-$' : '$') + String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const first = o => o.name.split(' ')[0];
  const alive = v => v.crew.filter(o => o.status === 'ok');
  const jobName = t => C.JOBS[t.type].name;
  const low = s => s.charAt(0).toLowerCase() + s.slice(1);

  // ---------- what the gang may see ----------
  function view(st) {
    const v = JSON.parse(JSON.stringify(st));
    v.rng = 0; v.seed = 0; delete v.vs; delete v.persona; delete v.style;
    if (v.plan) for (const t of v.plan.targets) {
      t.loot = null; // the real take: only the scouts' estimate (t.est) is known
      if (!t.exact) { t.men = null; t.posted = null; t.waves = null; } // exact looks show who is inside and riding in
      if (!t.reqKnown) t.req = null;
    }
    for (const n of v.map.nodes) if (!n.known) { n.type = '?'; n.name = '?'; }
    if (v.scene) {
      const sc = v.scene;
      sc.waves = (sc.waves || []).map(() => '?'); // how many are coming is on the top bar; who is not
      if (sc.queue) sc.queue = sc.queue.map(q => ({ done: q.done, at: q.at }));
      if (sc.cards) { sc.cards.draw = sc.cards.draw.slice().sort((a, b) => (a.id < b.id ? -1 : 1)); }
      delete sc.orders; delete sc.vs;
    }
    return v;
  }

  // ---------- status lines ----------
  // { text, level: 'ok' | 'warn' | 'danger' }
  function riderStatus(v, o) {
    if (o.status !== 'ok') return { text: o.status === 'dead' ? 'dead' : o.status === 'jailed' ? 'in jail' : o.status, level: 'danger' };
    const p = OT.patience(o), n = o.unpaid || 0, bits = [`❤ ${o.hp} of ${o.maxHp}`];
    bits.push(`unpaid ${n} of ${p}`);
    if (o.trait !== 'loyal') bits.push(`share ${money(o.earned || 0)} of ${money(o.retire)}`);
    if (o.gear && o.gear.length) bits.push(o.gear.map(g => C.GEAR[g.k].icon).join(''));
    const level = n >= p ? 'danger' : n === p - 1 || o.hp <= 1 ? 'warn' : 'ok';
    const why = n >= p ? ' · ⚠ wants out' : n === p - 1 ? ' · ⚠ one more unpaid and they want out' : o.hp <= 1 ? ' · ⚠ badly hurt' : '';
    return { text: bits.join(' · ') + why, level };
  }
  function frontStatus(v) {
    const h = OT.here(v), gap = h.col - v.front, step = OT.frontStep(v);
    const level = gap < 1.2 ? 'danger' : gap < 2.5 ? 'warn' : 'ok';
    const text = gap <= 0 ? '⚠ the Marshal\'s front is on you' : `the Marshal's front: ${gap.toFixed(1)} days behind · +${step.toFixed(2)} a ride (heat ${v.heat})`;
    return { text, level, gap, step };
  }

  // ---------- checklists for actions that can be blocked ----------
  function done(items) { const bad = items.filter(i => !i.ok && !i.warn); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; }
  const mk = items => (key, ok, text, warn) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : warn ? '⚠ ' : '✗ ') + text, warn: !!warn && !ok });
  function gate(v, add) {
    if (v.event) add('event', false, 'answer the card on screen first');
    else if (v.spoils) add('spoils', false, 'pick your spoils first (or skip them)');
  }
  // Ride in: a job, a crew inside its size, everyone on their feet. The catch is a warning (allowed, but worse).
  function robChecklist(v, ti, ids) {
    const items = [], add = mk(items); gate(v, add);
    const P = v.plan, t = P && P.targets[ti];
    if (v.phase !== 'plan' || !P) { add('phase', false, 'jobs are planned in a town'); return done(items); }
    if (!t) { add('job', false, 'pick one of the three jobs'); return done(items); }
    add('job', true, `the ${low(jobName(t))} picked`);
    const crew = alive(v), uniq = [...new Set(ids || [])], n = uniq.length;
    if (crew.length < t.crewMin) add('gang', false, `the gang has ${crew.length}: this job needs ${t.crewMin} (hire in town)`);
    add('riders', n >= t.crewMin && n <= t.crewMax, n > t.crewMax ? `${n} riders: this job takes at most ${t.crewMax}` : `${n} of ${t.crewMin}–${t.crewMax} riders picked`);
    if (uniq.some(id => !crew.some(o => o.id === id))) add('fit', false, 'a rider who is not in the gang');
    if (t.reqKnown && t.req) { const by = OT.beats(v, t.req, uniq); add('catch', !!by, by ? `${first(by)} deals with the ${low(C.REQS[t.req].name)}` : `nobody in this crew beats the ${low(C.REQS[t.req].name)} (allowed, but worse)`, true); }
    else if (!t.reqKnown) add('catch', false, 'not scouted for a catch: going in blind', true);
    return done(items);
  }
  // a scout's look: looks left, the two-target cap, a rider to send
  function lookChecklist(v, ti, by) {
    const items = [], add = mk(items); gate(v, add);
    const P = v.plan, t = P && P.targets[ti];
    if (v.phase !== 'plan' || !P || !t) { add('job', false, 'pick one of the three jobs'); return done(items); }
    add('looks', P.looks > 0, P.looks > 0 ? `${plural(P.looks, 'look')} left` : 'no looks left (each Scout, the Brains and a Hawk eye add one)');
    const looked = P.looked || [];
    if (looked.includes(t.i)) add('cap', true, 'a deeper look at a job you have scouted');
    else add('cap', looked.length < OT.SCOUT_CAP, looked.length < OT.SCOUT_CAP ? `scouted ${looked.length} of ${OT.SCOUT_CAP} jobs` : `you scouted ${OT.SCOUT_CAP} of ${OT.SCOUT_CAP} jobs: only deeper looks at those now`);
    const o = v.crew.find(x => x.id === by);
    add('who', !!o && o.status === 'ok', o ? `${first(o)} goes (${Math.round(OT.spotChance(v, o) * 100)}% to be spotted)` : 'pick who looks');
    return done(items);
  }
  // hiring a drifter in town
  function hireChecklist(v, i) {
    const items = [], add = mk(items); gate(v, add);
    const o = v.town && v.town.recruits[i];
    if (v.phase !== 'town' || !o) { add('who', false, 'nobody to hire'); return done(items); }
    add('cash', v.cash >= o.cost, `${money(v.cash)} of ${money(o.cost)}`);
    const n = alive(v).length; add('room', n < OT.ROSTER_MAX, n < OT.ROSTER_MAX ? `${n} of ${OT.ROSTER_MAX} riders: room for one more` : `${n} of ${OT.ROSTER_MAX} riders: the gang is full`);
    return done(items);
  }
  // a retainer at the hideout for a rider who hasn't been paid
  function retainChecklist(v, who) {
    const items = [], add = mk(items); gate(v, add);
    const o = v.crew.find(x => x.id === who && x.status === 'ok');
    if (v.phase !== 'hideout' || !o) { add('who', false, 'only at the hideout'); return done(items); }
    add('owed', (o.unpaid || 0) > 0, (o.unpaid || 0) > 0 ? `unpaid ${o.unpaid} of ${OT.patience(o)}` : `${first(o)} is paid up`);
    add('cash', v.cash >= OT.RETAINER, `${money(v.cash)} of ${money(OT.RETAINER)}`);
    const paid = ((v.hideout && v.hideout.retained) || []).includes(o.id);
    add('once', !paid, paid ? 'already paid this stay (once a stay)' : 'once a stay');
    return done(items);
  }
  // cashing the poker hand in during a heist or getaway
  function cashChecklist(sv) {
    const items = [], add = mk(items), sc = sv.scene, K = sc && sc.cards;
    if (!K) { add('scene', false, 'only in a heist or getaway'); return done(items); }
    const ev = Dk().evaluate(K.pocket, sc.charms);
    add('hand', !!ev && ev.rank >= 1, ev ? `${low(ev.desc)}: ${ev.rank >= 1 ? 'cashes in' : 'a pair or better cashes in during a job'}` : 'no cards held: hold cards (🃏) to build a hand');
    return done(items);
  }
  // the engine's own answer (tests and the UI's fallback): null if the action goes through, else its reason
  function engineCheck(st, a) { try { OT.apply(JSON.parse(JSON.stringify(st)), a); return null; } catch (e) { return e.message || 'blocked'; } }

  // ---------- the three jobs side by side ----------
  const lootMid = t => t.est ? (t.est.loot[0] + t.est.loot[1]) / 2 : (C.JOBS[t.type].loot[0] + C.JOBS[t.type].loot[1]) / 2;
  const lawMid = t => t.est ? (t.est.law[0] + t.est.law[1]) / 2 : null;
  function compareTags(v) {
    const T = v.plan ? v.plan.targets : [], out = T.map(() => []), n = alive(v).length;
    if (!T.length) return out;
    const best = T.slice().sort((a, b) => lootMid(b) - lootMid(a))[0]; out[best.i].push({ k: 'money', text: `most money${best.est ? '' : ' (by its kind)'}`, good: true });
    const known = T.filter(t => lawMid(t) != null);
    if (known.length >= 2) { const q = known.slice().sort((a, b) => lawMid(a) - lawMid(b))[0]; out[q.i].push({ k: 'law', text: 'fewest lawmen (scouted)', good: true }); }
    for (const t of T) {
      if (n < t.crewMin) out[t.i].push({ k: 'crew', text: `needs ${t.crewMin} riders (you have ${n})`, good: false });
      if (t.reqKnown && t.req) { const by = OT.beats(v, t.req, alive(v).map(o => o.id)); out[t.i].push({ k: 'catch', text: by ? `catch: ${first(by)} can beat it` : 'catch: nobody can beat it', good: !!by }); }
      if (!t.looks) out[t.i].push({ k: 'blind', text: 'not scouted', good: false });
    }
    return out;
  }

  // ---------- what to do next ----------
  // [{ pri, k, text, tab?, target?, uid?, x?, y? }] most useful first. target: a CSS selector the UI can light up.
  function advice(v) {
    const out = [], add = (pri, k, text, o) => out.push(Object.assign({ pri, k, text }, o || {}));
    if (!v || v.phase === 'over' || v.event) return out;
    const crew = alive(v), need = Math.max(0, v.goal - v.cash - (v.pendingLoot ? v.pendingLoot * 0.7 : 0));
    if (v.spoils) { add(100, 'spoils', 'Pick your spoils: a trick for the deck, gear for a rider, or a card for your poker hand.'); return sortA(out); }
    const up = ['town', 'hideout', 'travel', 'plan'].includes(v.phase) && crew.find(o => o.offer && o.offer.length);
    if (up && (v.phase === 'hideout' || v.phase === 'town')) add(96, 'skill', `${first(up)} reached level ${up.level}: pick a skill (top of the page).`, { target: '.levelup' });
    if (v.phase === 'travel') travelAdvice(v, add, need);
    else if (v.phase === 'plan') planAdvice(v, add);
    else if (v.phase === 'hideout') hideoutAdvice(v, add);
    else if (v.phase === 'town') townAdvice(v, add, need);
    else if (v.phase === 'heist' && v.scene) heistAdvice(v, add);
    else if (v.phase === 'chase' && v.scene) chaseAdvice(v, add);
    return sortA(out);
  }
  const sortA = a => a.sort((x, y) => y.pri - x.pri);
  function travelAdvice(v, add, need) {
    const h = OT.here(v), next = v.map.edges.filter(e => e[0] === v.at).map(e => v.map.nodes[e[1]]), F = frontStatus(v), left = OT.COLS - 1 - h.col;
    if (!next.length) return;
    const jobs = next.filter(n => n.type !== '?' && C.NODES[n.type] && C.NODES[n.type].jobs), border = next.find(n => n.type === 'border');
    if (border) { add(95, 'border', v.cash >= v.goal ? `Ride for the border: ${money(v.cash)} in the stash, the goal is ${money(v.goal)}. You win!` : `The border is next, but you have ${money(v.cash)} of ${money(v.goal)}: crossing now loses the run.`, { node: border.id }); return; }
    if (F.gap < 1.2) add(90, 'front', `The Marshal's front is ${F.gap.toFixed(1)} days behind: keep riding (each ride adds ${F.step.toFixed(2)}).`, { target: '#hud .frontStat' });
    if (v.cash >= v.goal) { add(85, 'safe', `You have the ${money(v.goal)}: ride for the border (${plural(left, 'ride')} left). Wild country is quicker than a town's jobs.`, { node: next[0].id }); return; }
    if (jobs.length) {
      const pick = jobs.slice().sort((a, b) => Math.abs(a.row - 1) - Math.abs(b.row - 1))[0];
      add(80, 'ride', `Ride to ${pick.name} ${C.NODES[pick.type].icon}: three jobs there. You need ${money(need)} more and have about ${plural(left, 'ride')} left.`, { node: pick.id, target: `.mapsvg .node.next[data-node="${pick.id}"]` });
    } else add(70, 'ride', `No town on the next trails: ride on (${plural(left, 'ride')} to the border). Wild places bring an event card.`, { node: next[0].id, target: '.mapsvg .node.next' });
  }
  function planAdvice(v, add) {
    const P = v.plan, crew = alive(v), looked = P.looked || [];
    const fits = P.targets.filter(t => crew.length >= t.crewMin);
    if (!fits.length) { add(90, 'small', `Your gang of ${crew.length} is too small for these jobs: ride on and hire in town.`, { target: '#skipBtn' }); return; }
    if (P.looks > 0) {
      const looker = crew.slice().sort((a, b) => OT.spotChance(v, a) - OT.spotChance(v, b))[0], spot = Math.round(OT.spotChance(v, looker) * 100);
      const shallow = fits.filter(t => looked.includes(t.i) && (!t.exact || !t.reqKnown)).sort((a, b) => lootMid(b) - lootMid(a))[0];
      const fresh = looked.length < OT.SCOUT_CAP ? fits.filter(t => !looked.includes(t.i)).sort((a, b) => lootMid(b) - lootMid(a))[0] : null;
      if (fresh && (!shallow || lootMid(fresh) > lootMid(shallow))) add(85, 'scout', `Scout the ${low(jobName(fresh))} first: send ${first(looker)} (${spot}% to be spotted). You can scout 2 of the 3.`, { target: `[data-look="${fresh.i}"]` });
      else if (shallow) add(84, 'deeper', `Look deeper at the ${low(jobName(shallow))}: a second look gives exact numbers and always finds the catch.`, { target: `[data-look="${shallow.i}"]` });
    }
    // the best job by what the scouts found
    const score = t => { let s = lootMid(t); const law = lawMid(t); if (law != null) s -= law * 350; if (t.reqKnown && t.req && !OT.beats(v, t.req, crew.map(o => o.id))) s *= 0.45; if (!t.est) s *= 0.8; return s; };
    const best = fits.slice().sort((a, b) => score(b) - score(a))[0], e = best.est;
    const what = e ? `about ${money(Math.round(lootMid(best) / 50) * 50)}, ${e.law[0] === e.law[1] ? plural(e.law[0], 'man', 'men') : `${e.law[0]}–${e.law[1]} men`}` : 'not scouted yet';
    const cat = best.reqKnown ? (best.req ? (OT.beats(v, best.req, crew.map(o => o.id)) ? `; ${first(OT.beats(v, best.req, crew.map(o => o.id)))} beats its ${low(C.REQS[best.req].name)}` : `; ✗ nobody beats its ${low(C.REQS[best.req].name)}`) : '; no catch') : '';
    add(P.looks > 0 ? 60 : 82, 'rob', `Rob the ${low(jobName(best))} (${what}${cat}): pick it, pick ${best.crewMin}–${best.crewMax} riders, then Ride in.`, { target: `[data-pick="${best.i}"]` });
  }
  function hideoutAdvice(v, add) {
    const crew = alive(v), F = frontStatus(v), H = v.hideout || {};
    const restless = crew.filter(o => (o.unpaid || 0) > 0 && (o.unpaid || 0) >= OT.patience(o) - 1 && !(H.retained || []).includes(o.id)).sort((a, b) => (b.unpaid - OT.patience(b)) - (a.unpaid - OT.patience(a)))[0];
    if (restless && v.cash >= OT.RETAINER) add(88, 'retain', `Pay ${first(restless)} a ${money(OT.RETAINER)} retainer: unpaid ${restless.unpaid} of ${OT.patience(restless)}. At ${OT.patience(restless)} they want out.`, { target: `[data-retain="${restless.id}"]` });
    const hurt = crew.filter(o => o.hp < o.maxHp);
    if (F.gap >= 1.6 && (v.heat >= 35 || hurt.length >= 2)) add(70, 'laylow', `Lie low a day: heat ${v.heat} → ${Math.max(0, v.heat - 12)}${hurt.length ? `, ${plural(hurt.length, 'hurt rider')} mend` : ''}. The front gains 0.35 (it is ${F.gap.toFixed(1)} days behind).`, { target: '#lowBtn' });
    if (F.gap < 1.6 && v.heat >= 35) add(72, 'go', `Heat is ${v.heat}, but the front is only ${F.gap.toFixed(1)} days behind: don't lie low, ride into town.`, { target: '#leaveBtn' });
    add(40, 'fence', v.pendingLoot ? `Ride into town to fence ${money(v.pendingLoot)} (the fence keeps about 30%).` : 'Ride into town: hire, trade cards, then back on the trail.', { target: '#leaveBtn' });
  }
  function townAdvice(v, add, need) {
    const crew = alive(v), T = v.town;
    const hires = (T.recruits || []).map((o, i) => ({ o, i })).filter(x => v.cash >= x.o.cost && crew.length < OT.ROSTER_MAX);
    if (crew.length < 4 && hires.length) { const h = hires.sort((a, b) => a.o.cost - b.o.cost)[0]; add(80, 'hire', `Hire ${first(h.o)} (${C.ROLES[h.o.role].name}) for ${money(h.o.cost)}: you have ${crew.length} riders, and ${crew.length < 3 ? 'medium jobs need 3' : 'big jobs need 4'}.`, { target: `[data-hire="${h.i}"]` }); }
    if ((v.pocket || []).length) { const ev = Dk().evaluate(v.pocket, v.charms); if (ev && ev.rank >= 1) add(60, 'trade', `Your poker hand is ${low(ev.desc)}: cash it in at the trading counter for gear, or keep building it.`, { target: '#cashBtn' }); }
    if ((v.credits || []).length) add(58, 'credits', `You hold ${plural(v.credits.length, 'trade credit')}: trade for gear at the counter.`, { target: '.counter' });
    add(30, 'trail', `Back on the trail: ${money(need)} still to make.`, { target: '#trailBtn' });
  }
  // a heist, from what the gang sees
  function heistAdvice(v, add) {
    const sc = v.scene, g = Sc().activeGang(sc), down = Sc().gang(sc).filter(u => u.down && !u.dead);
    const carried = Sc().gang(sc).reduce((a, u) => a + (u.dead ? 0 : u.loot), 0), open = sc.loot.filter(L => L.open && L.bags > 0), shut = sc.loot.filter(L => !L.open);
    if (!g.length) return;
    if (down.length) { const helper = g.find(u => u.k === 'doc') || g[0]; add(95, 'down', `${first(down[0])} is down: ${first(helper)} can help them up (V). Left behind, they are jailed.`, { uid: down[0].id }); }
    if (sc.alarm) {
      const wave = Math.max(0, Math.ceil((sc.nextWave - sc.t) / Sc().TPS));
      if (carried > 0 && (!open.length || wave <= 4)) add(90, 'ride', `The alarm is up and you carry ${money(carried)}: ride out from the horses (R) before the next law${wave < 900 ? ` in ${wave} s` : ''}.`, { target: '#quick [data-q=ride]' });
      else if (open.length) { const L = open[0]; add(80, 'grab', `The alarm is up: grab the ${low(C.LOOT[L.c].name)}'s ${plural(L.bags, 'bag')} (${L.bags > 1 ? money(L.val) + ' each' : money(L.val)}), then ride out.`, { x: L.x, y: L.y }); }
      else add(75, 'ride', 'The alarm is up: ride out from the horses (R) while you can.', { target: '#quick [data-q=ride]' });
      return;
    }
    if (sc.susp >= 70) add(88, 'susp', `Suspicion is ${Math.round(sc.susp)} of 100: get out of sight (the red floor and carrying bags look wrong), or play a calming card.`, { target: '#sTop .meter' });
    if (open.length) { const L = open[0]; add(78, 'grab', `The ${low(C.LOOT[L.c].name)} is open: grab its ${plural(L.bags, 'bag')} (${L.bags > 1 ? money(L.val) + ' each' : money(L.val)}). Right-click it.`, { x: L.x, y: L.y }); }
    else if (shut.length) {
      const L = shut.filter(l => !l.lock).sort((a, b) => b.val * b.bags - a.val * a.bags)[0] || shut[0], u = g.find(x => x.k === 'hands') || g.find(x => Sc().dynN(v, x) && L.lock) || g[0];
      const how = L.lock === 'dyn' ? 'a time lock: only dynamite opens it (X)' : L.lock === 'key' ? 'it has a key: talk the clerk round (T), or blast it' : `${first(u)} cracks it (C)${u.k === 'hands' ? ', quickest' : ''}`;
      add(70, 'crack', `The ${low(C.LOOT[L.c].name)} holds ${money(L.val * L.bags)}: ${how}.`, { x: L.x, y: L.y });
    }
    if (!open.length && !shut.length && carried > 0) add(85, 'ride', `All the money is in your bags (${money(carried)}): ride out from the horses (R).`, { target: '#quick [data-q=ride]' });
    add(10, 'pause', 'Space pauses. Orders still work while paused.');
  }
  function chaseAdvice(v, add) {
    const sc = v.scene, g = Sc().activeGang(sc);
    if (!g.length) return;
    const posse = sc.units.filter(u => Sc().hostile(u) && u.st === 'alert'), lead = Math.max(...g.map(u => u.x)), pct = Math.round(100 * lead / Math.max(1, sc.w - 1));
    const heavy = g.filter(u => u.bags > (u.k === 'bulk' ? 4 : 2)).sort((a, b) => b.bags - a.bags)[0];
    const close = posse.filter(p => g.some(u => Math.hypot(p.x - u.x, p.y - u.y) < 6));
    if (heavy && close.length) add(80, 'drop', `${first(heavy)} carries ${heavy.bags} bags and is slowed: drop one (B) and a lawman may stop for it.`, { uid: heavy.id });
    const foot = g.find(u => !u.mounted);
    if (foot) add(78, 'foot', `${first(foot)} lost their horse: halt the others near them (G) and fight from the rocks.`, { uid: foot.id });
    add(50, 'ride', `Ride right: ${pct}% of the way to the hideout, ${plural(posse.length, 'lawman', 'lawmen')} riding${close.length ? `, ${close.length} close` : ''}.`, { target: '#sTop .meter' });
  }

  // ---------- intents: what the law and the townsfolk will do next ----------
  // { id, text, to: {x, y} | null } for every unit that acts on its own, from the bots' own state
  function intentOf(sv, u) {
    const sc = sv.scene, T = Sc().TPS, s = n => `${Math.max(0, Math.ceil(n / T))} s`;
    if (u.side === 'gang' || u.dead || u.st === 'dead' || u.st === 'gone') return null;
    const near = () => { let b = null, bd = 1e9; for (const x of sc.units) if (x.side === 'gang' && !x.out && !x.dead && !x.down) { const d = Math.hypot(x.x - u.x, x.y - u.y); if (d < bd) { bd = d; b = x; } } return b; };
    if (u.st === 'out') return { id: u.id, text: u.surrender ? 'gave up: out of the fight' : u.tied ? 'tied up: out of the fight' : 'out cold', to: null };
    if (u.pinUntil > sc.t) return { id: u.id, text: `pinned by covering fire: stays put ${s(u.pinUntil - sc.t)}`, to: null };
    if (u.st === 'flee') return { id: u.id, text: sc.mode === 'chase' ? 'turning back' : 'running for the door: gone for help', to: null };
    if (u.st === 'hide') return { id: u.id, text: 'hiding: out of the way', to: null };
    if (u.st === 'talk') return { id: u.id, text: u.distUntil > sc.t ? `distracted ${s(u.distUntil - sc.t)}` : 'talking: not watching', to: null };
    if (u.side === 'civ') {
      if (u.k === 'teller') return { id: u.id, text: 'works the counter: raises the alarm if robbed in front of', to: null };
      return { id: u.id, text: 'minding their business: runs and shouts if shooting starts', to: null };
    }
    if (u.st === 'alert') {
      const t = near(); if (!t) return { id: u.id, text: 'looking for the gang', to: null };
      if (u.fixed) return { id: u.id, text: `fires on ${first(t)} from cover`, to: { x: t.x, y: t.y } };
      if (sc.mode === 'chase') return { id: u.id, text: u.mounted === false ? `on foot: shoots at ${first(t)}` : `rides hard at ${first(t)}`, to: { x: t.x, y: t.y } };
      return { id: u.id, text: `takes cover and shoots at ${first(t)}`, to: { x: t.x, y: t.y } };
    }
    if (u.st === 'look' && u.look) return { id: u.id, text: `walks over to look (${s(u.look.until - sc.t)}), then back to ${u.route ? 'his round' : 'his post'}`, to: { x: u.look.x + 0.5, y: u.look.y + 0.5 } };
    if (u.st === 'calm') {
      if (u.watch > 0.05 && u.watchU) { const w = sc.units.find(x => x.id === u.watchU); if (w) return { id: u.id, text: `has an eye on ${first(w)} (${Math.round(Math.min(1, u.watch) * 100)}%): at 100% he walks over`, to: { x: w.x, y: w.y } }; }
      if (u.mHold) return { id: u.id, text: 'holds his post', to: null };
      if (u.route && u.route.length) { const p = u.route[u.ri % u.route.length]; return { id: u.id, text: 'walks his round: next stop where the arrow points', to: { x: p[0] + 0.5, y: p[1] + 0.5 } }; }
      return { id: u.id, text: 'stands his post, watching his cone', to: null };
    }
    return { id: u.id, text: u.st, to: null };
  }
  function intents(sv) { const sc = sv && sv.scene; if (!sc) return []; return sc.units.map(u => intentOf(sv, u)).filter(Boolean); }

  // ---------- cards on hover and tap ----------
  // { title, sub, lines: [], intent? }
  function unitCard(sv, id) {
    const sc = sv.scene, u = sc && sc.units.find(x => x.id === id); if (!u) return null;
    if (u.side === 'gang') {
      const o = sv.crew.find(c => c.id === u.oid), R = C.ROLES[u.k];
      const doing = u.dead ? 'dead' : u.down ? 'DOWN: a friend can help them up (V)' : u.out ? 'rode out' : u.busy ? `busy: ${u.busy.kind}` : u.ord ? `on the way: ${u.ord.kind || u.ord.t}` : 'waiting for orders';
      const lines = [`Wounds ${u.hp} of ${u.max} · aim ${u.aim}% · range ${u.range}`, `${u.bags ? `${plural(u.bags, 'bag')} (${money(u.loot)}) · ` : ''}${doing}`, R.power];
      if (o && o.gear.length) lines.push('Gear: ' + o.gear.map(g => `${C.GEAR[g.k].icon} ${C.GEAR[g.k].name}${g.n != null ? ' ×' + g.n : ''}`).join(', '));
      if (u.hold) lines.push('Holding fire (H)');
      return { title: u.name, sub: `${R.icon} ${R.name} · level ${u.level}`, lines };
    }
    const N = C.NPCS[u.k] || { name: u.name, aim: 0, sight: 4 }, it = intentOf(sv, u);
    const lines = [u.side === 'law' ? `Wounds ${u.hp} of ${u.max} · aim ${u.aim}% · sees ${u.sight} squares` : `Sees ${u.sight} squares. Unarmed.`];
    if (u.side === 'law' && u.st !== 'alert' && u.st !== 'out') lines.push('Seeing you behind the counter, carrying bags or working a lock raises suspicion.');
    if (u.side === 'law' && u.st !== 'out') lines.push(u.st === 'alert' ? 'Can be caught up close: two outlaws within 4 squares may get his hands up.' : 'Talk (T) to distract him, knock him out (K) from behind, or wait for his round.');
    if (u.side === 'civ' && u.st === 'calm') lines.push(u.k === 'teller' ? 'A Smooth Talker can sweet-talk the strongbox key out of him.' : 'A witness: knock-outs and loot in plain sight scare them.');
    return { title: u.name === N.name ? N.name : `${u.name} (${N.name.toLowerCase()})`, sub: u.side === 'law' ? (u.posted ? 'posted by the Marshal' : u.k === 'guard' ? 'a local guard' : 'the Marshal\'s man') : 'a townsperson', lines, intent: it ? it.text : null };
  }
  function lootCard(sv, x, y) {
    const sc = sv.scene, L = sc && sc.loot.find(l => l.x === x && l.y === y); if (!L) return null;
    const N = C.LOOT[L.c], lines = [];
    if (L.open) lines.push(L.bags ? `${plural(L.bags, 'bag')} left, ${money(L.val)} each: right-click to grab` : 'Empty');
    else if (L.lock === 'dyn') lines.push('Time lock: only dynamite (X) or an Inside Job card opens it');
    else if (L.lock === 'key') lines.push('Locked with a key: a Smooth Talker gets it from the clerk, or blast it');
    else lines.push(`Locked: ${Math.round(100 * L.work / L.need)}% cracked. Fast Hands cracks quickest (C)`);
    if (!L.open || L.bags) lines.push(`Holds about ${money(L.val * L.bags)}`);
    if (L.burnt) lines.push('Scorched by the blast');
    return { title: N.name, sub: L.open ? 'open' : 'shut', lines };
  }
  function nodeCard(v, id) {
    const n = v.map.nodes[id]; if (!n) return null;
    const here = n.id === v.at, next = v.map.edges.some(e => e[0] === v.at && e[1] === id), gap = n.col - v.front;
    if (n.type === '?') return { title: 'Unknown', sub: `${n.col - OT.here(v).col} rides ahead`, lines: ['You see a place when you are next to it (a Scout sees two ahead).'] };
    const N = C.NODES[n.type], lines = [];
    if (n.type === 'border') lines.push(`Cross with ${money(v.goal)} in the stash to win. You have ${money(v.cash)}.`);
    else if (N.jobs) lines.push(n.done ? 'Robbed already: the town is on guard.' : 'Three jobs: one small, one medium and one big, where it has them.');
    else if (n.type !== 'start') lines.push('Wild country: usually an event card (a choice, sometimes a role helps).');
    lines.push(gap <= 0 ? '⚠ The Marshal\'s front is here: riding in means an ambush.' : `The Marshal's front is ${gap.toFixed(1)} days from here.`);
    if (next) lines.push('Tap (or click) it to ride there.');
    return { title: n.name, sub: `${N.icon} ${N.name}${here ? ' · you are here' : next ? ' · next on your trail' : ''}`, lines };
  }

  // ---------- the money, in words ----------
  // a bag grabbed in a heist (the scene's 'grab' fx)
  // (f: the 'grab' fx; a bag from a safe, the drawer, or a dropped bag picked up again, by the gang or by the law)
  function grabFlow(sc, f) {
    const u = sc.units.find(x => x.id === f.id); if (!u) return null;
    const L = sc.loot.find(l => l.x === f.x && l.y === f.y), D = (sc.drops || []).find(d => d.x === f.x && d.y === f.y), val = Math.round(L ? L.val : D ? D.val : u.bagVal || 0);
    if (u.side !== 'gang') return { amount: -val, text: `−${money(val)}: a lawman takes a dropped bag and turns back` };
    return { amount: val, text: `+${money(val)}: ${first(u)} ${D ? 'picks the dropped bag up again' : 'grabs a bag'} (${plural(u.bags, 'bag')}, ${money(u.loot)} carried)` };
  }
  // (f: the 'drop' fx) the bag left on the trail
  function dropFlow(sc, f) {
    const u = sc.units.find(x => x.id === f.id); if (!u) return null;
    const D = (sc.drops || []).filter(d => d.by === u.id).pop(), val = Math.round(D ? D.val : 0);
    return { amount: -val, text: `−${money(val)}: ${first(u)} drops a bag (${money(Math.round(u.loot))} still carried; a lawman may stop for it)` };
  }
  // the fence in town: what came in and what went out
  function fenceFlow(v) {
    const T = v.town; if (!T || !T.gross) return [];
    const L = [{ amount: T.fenced, text: `+${money(T.fenced)} fenced at ${T.name} (the fence kept ${money(Math.round(T.gross * T.cut))}, ${Math.round(T.cut * 100)}%${T.greedy ? `; greedy hands took ${money(T.greedy)}` : ''})` }];
    if (T.wages) L.push({ amount: -T.wages, text: `−${money(T.wages)} wages to the gang` });
    return L;
  }
  // while you were away: what the Marshal did between two snapshots of the gang's view
  function snap(v) { return { front: v.front, heat: v.heat, notor: v.notor, force: Object.assign({}, v.marshal.force), cash: v.cash, at: v.at, col: OT.here(v).col, jobs: v.jobsDone, crew: alive(v).map(o => o.id) }; }
  function away(prev, v) {
    if (!prev) return [];
    const L = [], cur = snap(v);
    const moved = cur.front - prev.front; if (moved > 0.01) L.push(`🐎 The Marshal's front moved +${moved.toFixed(2)}: now ${Math.max(0, cur.col - cur.front).toFixed(1)} days behind you.`);
    const hires = []; for (const k of C.MEN) { const d = (cur.force[k] || 0) - (prev.force[k] || 0); if (d > 0) hires.push(plural(d, C.NPCS[k].name.toLowerCase(), C.NPCS[k].name.toLowerCase() + 's')); }
    if (hires.length) L.push(`⭐ He hired ${hires.join(', ')}.`);
    if (cur.heat !== prev.heat) L.push(`🔥 Heat ${prev.heat} → ${cur.heat}${cur.heat < prev.heat ? ' (cooling)' : ''}.`);
    if (cur.notor > prev.notor) L.push(`📰 Notoriety +${cur.notor - prev.notor}: his pool is ${OT.poolSize(v)} men.`);
    const gone = prev.crew.filter(id => !cur.crew.includes(id)).map(id => v.crew.find(o => o.id === id)).filter(Boolean);
    if (gone.length) L.push(`👤 Gone from the gang: ${gone.map(o => `${first(o)} (${o.status})`).join(', ')}.`);
    return L;
  }

  // ---------- the guided first run ----------
  // screen: where the step shows (map, plan, heist, chase, hideout, town); the tour follows the player from screen to
  // screen. target: a CSS selector to light up (the first match on screen). wait: 'ride' moves on when you ride.
  const TOUR = [
    { id: 'goal', screen: 'map', title: 'The goal', target: '#hud .stashStat', text: 'Ride from Missouri to the <b>Mexico border</b> (far right) with <b>$12,000</b> in your stash. Rob as you go. This bar is your stash against the goal.' },
    { id: 'law', screen: 'map', title: 'Heat and the Marshal', target: '#hud .frontStat', text: '<b>Heat</b> is how hard the law hunts you now; lying low cools it. <b>Notoriety</b> never cools: it buys the Marshal more men. His <b>front</b> (the red wash) moves in with every ride. If it reaches you, his posse attacks.' },
    { id: 'ride', screen: 'map', title: 'Ride', target: '.mapsvg .node.next', all: true, wait: 'ride', text: 'Tap a <b>lit place</b> to ride there. 🏘️ towns, 🚉 junctions and ⚓ landings have jobs; wild places bring an event card. Hover or long-press a place for its card. <b>Try it now:</b> ride to a town.' },
    { id: 'scout', screen: 'plan', title: 'Scout two of three', target: '[data-look]', text: 'Three jobs: small, medium and big. The Marshal has hidden his men among them. You can <b>scout only two</b>. A look gives a rough idea; a second look (or a Scout) gives exact numbers and always finds the <b>catch</b> (a time-lock safe needs dynamite, and so on). A spotted scout brings more men.' },
    { id: 'crew', screen: 'plan', title: 'Pick a job and a crew', target: '#robBtn', text: 'Pick a job, then <b>who rides in</b> (small jobs take 2–3, medium 3–4, big 4–5). The rest rest up. <b>Ride in</b> lists anything missing. The 💡 line suggests a good job.' },
    { id: 'orders', screen: 'heist', title: 'Real time, with pause', target: '#pBtn', text: 'The heist runs on its own. It is <b>paused</b> now: <b>Space</b> (or ▶) runs it. Press <b>1–5</b> or click an outlaw, then <b>right-click</b> (tap on a phone) the floor to move, or a thing to use it: pick a lock, crack a safe, talk to a clerk, grab bags, ride out from the horses 🐎.' },
    { id: 'alarm', screen: 'heist', title: 'Suspicion and the alarm', target: '#sTop .meter', text: 'Being seen in public is fine. Being seen <b>behind the counter</b> (the red floor), <b>carrying bags</b> or working a lock fills <b>suspicion</b>. At 100, or at any gunshot, the <b>alarm</b> rings: the Marshal\'s men ride in every few seconds. Grab what you can and <b>ride out</b> (R). Hover or long-press anyone to see what they will do next.' },
    { id: 'cards', screen: 'heist', title: 'Trick cards: play or hold', target: '#cardbar', text: 'Your trick cards cost <b>nerve</b> (the dots). Tap one to <b>play it now</b>, or 🃏 <b>hold it</b> for your <b>poker hand</b> (kept from job to job). A pair or better cashes in now (a full house heals everyone), or in town for gear.' },
    { id: 'getaway', screen: 'chase', title: 'The getaway', target: '#sTop .meter', text: 'Ride right to the hideout. The posse is faster than a loaded horse: <b>steer</b> riders round the rocks, <b>G</b> halts to fight, <b>B</b> drops a bag (a lawman may stop for it).' },
    { id: 'pay', screen: ['hideout', 'town'], title: 'Paying the gang', target: '#hud .stashStat', text: 'Money is for people: <b>wages</b> at the fence, <b>hiring</b>, and keeping riders. A rider unpaid for 3 jobs in a row (their card shows "unpaid: 2 of 3") wants out; a <b>retainer</b> at the hideout takes one off. Gear comes from cards at the trading counter. Replay this tour from ☰.' }
  ];
  const SCREEN_NAME = { map: 'the territory map', plan: 'your first job\'s plan', heist: 'your first heist', chase: 'your first getaway', hideout: 'the hideout', town: 'town' };

  const OTHelp = { view, money, riderStatus, frontStatus, robChecklist, lookChecklist, hireChecklist, retainChecklist, cashChecklist, engineCheck, compareTags, advice, intents, intentOf, unitCard, lootCard, nodeCard, grabFlow, dropFlow, fenceFlow, snap, away, TOUR, SCREEN_NAME };
  if (node) module.exports = OTHelp; else root.OTHelp = OTHelp;
})(typeof window !== 'undefined' ? window : globalThis);
