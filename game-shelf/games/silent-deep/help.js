/* Silent Deep: the game explains itself. Pure functions over one seat's view (SD.subView(st, pid) for a sub,
 * SD.alienView(st) for the fleet), shared by the UI and the tests. They never change the view and read only what that
 * seat may see (the same no-peek rule as the bots). The fleet's reckoning is the engine's own bot reckoning
 * (SD.belief / SD.forecastSquares), run on the fleet's view.
 * - wake: the forecast for a planned course ("At Cruise in shallow water your wake is moderate: 2 buoys in range");
 * - status: one line for each thing you own (hull, battery, objective, decoys; each ship, the fleet's stores);
 * - checklists: why an action button is grey, each item ✓ or ✗ with its numbers (they agree with SD.checkOrders);
 * - intents: what a monster or a probe will do next turn, and what an enemy ship can do (its orders are secret);
 * - card: the hover / tap card of any piece or square;
 * - advice: the 💡 "what to do next" line, most useful first;
 * - flows: every gain and loss of the turn just played, with its running total and where it happened;
 * - away: the "while you were away" summary of the turn;
 * - compareSpeeds / compareActions: the real choices side by side, with their trade-offs;
 * - TOUR (the Nautilus) and TOUR_FLEET: the guided first game. */
(function (root) {
  'use strict';
  const SD = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.SD;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const R0 = n => Math.round(n);
  const sqAt = p => SD.sqName(SD.sqOf(p));
  const way = (a, b) => SD.COMPASS[SD.compass(b.x - a.x, b.y - a.y)];
  const MON = { squid: 'giant squid', serpent: 'sea serpent', jelly: 'jellyfish swarm' };
  const MON_SPEED = { squid: 15, serpent: 25, jelly: 4 };
  const SPEED_NM = { stop: 'Stop', silent: 'Silent', cruise: 'Cruise', flank: 'Flank' };
  const WAKE = ['no', 'faint', 'moderate', 'strong'];
  const SIGHT_R = 8, BITE_R = 7, STING_R = 7, PREY_R = 12, PROBE_SPEED = 12, PROBE_EARS = 20;
  const hullMax = v => (v.opts.mode === 'hunt' ? SD.RULES.hull : SD.RULES.hull2);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const sortA = a => a.sort((x, y) => y.pri - x.pri);
  // the middle of a path, measured along it (the point the buoys hear: the engine's midOf)
  function midOf(from, pts) {
    const all = [from].concat(pts), L = SD.pathLen(from, pts); if (L < 0.5) return { x: from.x, y: from.y };
    let half = L / 2; for (let i = 1; i < all.length; i++) { const s = SD.dist(all[i - 1], all[i]); if (s >= half) { const k = half / s; return { x: R0(all[i - 1].x + (all[i].x - all[i - 1].x) * k), y: R0(all[i - 1].y + (all[i].y - all[i - 1].y) * k) }; } half -= s; }
    return { x: all[all.length - 1].x, y: all[all.length - 1].y };
  }
  const inStorm = (v, p) => v.weather && v.weather.kind === 'storm' && SD.sqOf(p).c >= v.weather.band[0] && SD.sqOf(p).c <= v.weather.band[1];
  // the objective square of a card, or null (raid)
  function goalSq(v, card) { const k = SD.CARDS[card]; if (!k) return null; if (k.kind === 'harbour') { const h = v.harbours[k.h]; return { c: h.c, r: h.r, name: h.name, kind: 'harbour' }; } if (k.kind === 'city') return { c: v.city.c, r: v.city.r, name: 'the sunken city', kind: 'city' }; return null; }
  const inSq = (p, q) => { const s = SD.sqOf(p); return s.c === q.c && s.r === q.r; };
  // the whole-number point toward b at most len from a (rounding never carries it past the reach)
  function reachPt(a, b, len) {
    const L = SD.dist(a, b); if (L <= len) return { x: R0(b.x), y: R0(b.y) };
    for (let k = len / L; k > 0; k -= 0.02 / L) { const p = { x: R0(a.x + (b.x - a.x) * k), y: R0(a.y + (b.y - a.y) * k) }; if (SD.dist(a, p) <= len + 1e-9) return p; }
    return { x: a.x, y: a.y };
  }

  // ======================================================================================================
  // the Nautilus
  // ======================================================================================================
  // the wake of a planned course: { lvl, word, reach (the hearing range), buoys: [names], hidden?, note }
  function wake(v, plan) {
    const me = v.me, p = plan || { drive: 'cruise', depth: me.depth, legs: [], act: null };
    const legs = p.drive === 'stop' || (p.act && p.act.k === 'ram') ? [] : (p.legs || []);
    let lvl = SD.rippleLevel(v, me, p.drive, p.depth, legs, p.act);
    const end = legs.length ? legs[legs.length - 1] : me, g = goalSq(v, me.card || p.card);
    let note = '';
    if (g && g.kind === 'harbour' && p.depth === 'shallow' && inSq(end, g) && lvl < 2 && !(p.act && p.act.k === 'ram')) { lvl = 2; note = 'the mooring chains rattle'; }
    if (p.drive === 'stop' && p.depth === 'deep' && SD.terr(v, end) === 'W') note = 'stopped deep in the wreck: no wake at all, and pings miss you';
    else if (p.depth === 'deep' && SD.terr(v, end) === 'T' && lvl > 0) note = 'the trench muffles it';
    const hidden = lvl > 0 && SD.terr(v, end) === 'V';
    if (hidden) note = "the vents' rumble hides it";
    const mid = midOf(me, legs);
    const buoys = lvl > 0 && !hidden ? me.buoys.filter(b => b.alive && !inStorm(v, b) && SD.dist(b, mid) <= SD.HEAR[lvl]).sort((a, b) => SD.dist(a, mid) - SD.dist(b, mid)).map(b => b.name) : [];
    return { lvl, word: WAKE[lvl], reach: SD.HEAR[lvl] || 0, buoys, hidden, note, mid };
  }
  function wakeText(v, plan) {
    const p = plan, w = wake(v, p), sp = SPEED_NM[p.drive], dp = p.depth === 'deep' ? 'deep' : 'shallow';
    if (!w.lvl) return `At ${sp} ${dp} you make no wake${w.note ? ` (${w.note})` : ''}: no buoy can hear you.`;
    if (w.hidden) return `At ${sp} ${dp} your wake is ${w.word}, but ${w.note}: no buoy hears it.`;
    return `At ${sp} ${dp} your wake is ${w.word}${w.note ? ` (${w.note})` : ''}: buoys within ${w.reach} hear it. ${w.buoys.length ? `${plural(w.buoys.length, 'known buoy')} in range (${w.buoys.slice(0, 3).join(', ')})` : 'No known buoy is in range'}.`;
  }
  // when each ship can ping again, from the pings the sub heard (every sub hears every ping: the one-ping rule)
  function pingReady(v, shipId) { let last = 0; for (const h of v.hist) for (const pg of h.pings) if (pg.ship === shipId) last = h.turn; return last ? last + 3 : 1; }

  // one status line for each thing the sub owns
  function subStatus(v) {
    const me = v.me, mx = hullMax(v), out = [], g = goalSq(v, me.card), k = SD.CARDS[me.card];
    out.push({ k: 'hull', level: me.hull <= 1 ? 'danger' : me.hull < mx ? 'warn' : 'ok', text: me.hull <= 1 ? `⚠ hull ${me.hull} of ${mx}: one more hit sinks the ${me.name}` : `♥ hull ${me.hull} of ${mx}` });
    out.push({ k: 'battery', level: me.charge <= 1 ? 'warn' : 'ok', text: `⚡ battery ${me.charge} of ${SD.RULES.charge}${me.charge < SD.RULES.charge ? ' · Stop, or Cruise shallow: +1' : ' · full'}` });
    if (k && k.kind === 'raid') out.push({ k: 'goal', level: 'ok', text: `⚔ raid: ${me.score} of ${SD.RULES.raid} points` });
    else if (g) { const c = SD.sqCentre(g.c, g.r), d = R0(SD.dist(me, c)), here = inSq(me, g); out.push({ k: 'goal', level: 'ok', text: g.kind === 'harbour' ? `⚓ ${g.name} (${SD.sqName(g)}): ${here ? `docked ${me.dock} of 2 turns` : `${d} away to the ${way(me, c)}`}` : `🏛 the sunken city (${SD.sqName(g)}): ${here ? `explored ${me.explore} of 2 turns` : `${d} away to the ${way(me, c)}`}` }); }
    out.push({ k: 'decoys', level: 'ok', text: `◎ ${plural(me.decoys, 'decoy')} left` });
    return out;
  }

  // ---------- checklists (the sub) ----------
  function done(items) { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; }
  const item = (items, key, ok, text) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : '✗ ') + text });
  // what can be rammed now: [{ what, id, name, d }]
  function ramTargets(v) {
    const me = v.me, out = [];
    for (const s of v.ships) if (s.exact && SD.dist(s, me) <= 40) out.push({ what: 'ship', id: s.id, name: s.name, d: R0(SD.dist(s, me)) });
    for (const c of v.contacts) if (c.exact && (c.what === 'mon' || c.what === 'probe' || c.what === 'sub')) out.push({ what: c.what, id: c.id, name: c.what === 'mon' ? 'the ' + MON[c.kind] : c.what === 'probe' ? 'an alien probe' : c.name || 'the other boat', d: R0(SD.dist(c, me)) });
    return out.sort((a, b) => a.d - b.d);
  }
  // where the Nautilus ends to cut a buoy's cable this turn (the UI's own aim), or null
  function cutPlan(v, drive, buoyId) {
    const me = v.me, b = me.buoys.find(q => q.id === buoyId && q.alive); if (!b) return null;
    const d = drive === 'stop' ? 'cruise' : drive, range = SD.subRange(me, d, 'shallow');
    const aim = { x: b.x + (me.x > b.x ? 3 : -3), y: b.y + (me.y > b.y ? 2 : -2) }, e = reachPt(me, aim, range);
    const ok = SD.dist(e, b) <= SD.CUT_R && SD.lineClear(v, me, e, false) && e.x >= 1 && e.y >= 1 && e.x <= 88 && e.y <= 88;
    return { drive: d, depth: 'shallow', legs: [e], b, ok, range };
  }
  // key: silent | flank | flare | shock | decoy | ram | cut. plan: the current plan (speed and depth matter)
  function subChecklist(v, key, plan) {
    const me = v.me, p = plan || { drive: 'cruise', depth: me.depth, legs: [], act: null }, items = [];
    const left = me.charge - (p.drive === 'silent' ? 1 : 0);
    if (key === 'silent') item(items, 'battery', me.charge >= 1, me.charge >= 1 ? `battery ${me.charge} (Silent costs 1)` : 'battery flat: Stop, or Cruise shallow, recharges +1');
    else if (key === 'flank') item(items, 'depth', p.depth === 'shallow', p.depth === 'shallow' ? 'shallow: Flank works above the thermal layer' : 'deep: Flank only works shallow. Pick Shallow first (a ram may start deep)');
    else if (key === 'flare') item(items, 'battery', left >= 1, left >= 1 ? `battery ${left}${p.drive === 'silent' ? ' after Silent' : ''} (a flare costs 1)` : `battery ${Math.max(0, left)}${p.drive === 'silent' ? ' after Silent' : ''}: a flare needs 1`);
    else if (key === 'shock') item(items, 'battery', left >= 2, left >= 2 ? `battery ${left}${p.drive === 'silent' ? ' after Silent' : ''} (a shock costs 2)` : `battery ${Math.max(0, left)}${p.drive === 'silent' ? ' after Silent' : ''}: a shock needs 2`);
    else if (key === 'decoy') item(items, 'decoys', me.decoys > 0, me.decoys > 0 ? `${plural(me.decoys, 'decoy')} left` : 'no decoys left (you had 2)');
    else if (key === 'ram') { const t = ramTargets(v); item(items, 'target', t.length > 0, t.length ? `${t[0].name} in sight, ${t[0].d} away${t.length > 1 ? ` (and ${t.length - 1} more)` : ''}` : 'nothing in sight to ram: a ship within 35, or a beast or probe in your lamps (10)'); }
    else if (key === 'cut') {
      if (p.drive === 'silent' && me.charge < 1) item(items, 'battery', false, 'battery flat: Silent drive is off');
      const live = me.buoys.filter(b => b.alive), cuts = live.map(b => cutPlan(v, p.drive, b.id)).filter(c => c && c.ok);
      const near = live.slice().sort((a, b) => SD.dist(a, me) - SD.dist(b, me))[0], range = SD.subRange(me, p.drive === 'stop' ? 'cruise' : p.drive, 'shallow');
      item(items, 'buoy', cuts.length > 0, cuts.length ? `buoy ${cuts[0].b.name} in reach (${R0(SD.dist(cuts[0].b, me))} away; you end shallow within 6 of it)` : near ? `no buoy in reach: end shallow within 6 of one (nearest ${near.name}, ${R0(SD.dist(near, me))} away; ${SPEED_NM[p.drive === 'stop' ? 'cruise' : p.drive]} reaches ${range})` : 'you know of no buoy');
    }
    return done(items);
  }
  // the whole set of orders: card, speed, course, action. Every item ✓ means SD.checkOrders accepts them.
  function readyChecklist(v, pid, o) {
    if (v.side === 'alien') return fleetReady(v, pid, o);
    const me = v.me, items = [];
    if (v.turn === 1 && !me.card && v.opts.obj !== 'raid') item(items, 'card', !!(o && SD.CARDS[o.card]), o && SD.CARDS[o.card] ? 'secret objective chosen' : 'pick your secret objective first');
    if (o.drive === 'silent') item(items, 'battery', me.charge >= 1, me.charge >= 1 ? 'battery for Silent' : 'battery flat: no Silent drive');
    if (o.drive === 'flank' && o.depth === 'deep' && !(o.act && o.act.k === 'ram')) item(items, 'flank', false, 'Flank only works shallow');
    if (o.drive === 'stop' && (o.legs || []).length) item(items, 'course', false, 'All stop means no course');
    if (!(o.act && o.act.k === 'ram') && (o.legs || []).length) {
      let a = me, clear = true, inside = true; for (const q of o.legs) { if (!(q.x >= 1 && q.y >= 1 && q.x <= 88 && q.y <= 88)) inside = false; else if (!SD.lineClear(v, a, q, false)) clear = false; a = q; }
      const L = SD.pathLen(me, o.legs), r = SD.subRange(me, o.drive, o.depth);
      item(items, 'course', inside && clear && L <= r + 1e-9, !inside ? 'the course leaves the sea' : !clear ? 'rocks in the way' : L <= r + 1e-9 ? `course ${R0(L)} of ${r}` : `course ${R0(L)}, but ${SPEED_NM[o.drive]} ${o.depth} reaches ${r}`);
    }
    const a = o.act;
    if (a && a.k === 'flare') item(items, 'act', me.charge - (o.drive === 'silent' ? 1 : 0) >= 1, 'battery for the flare (1)');
    else if (a && a.k === 'shock') item(items, 'act', me.charge - (o.drive === 'silent' ? 1 : 0) >= 2, 'battery for the shock (2)');
    else if (a && a.k === 'decoy') item(items, 'act', me.decoys > 0, me.decoys > 0 ? 'a decoy to send' : 'no decoys left');
    else if (a && a.k === 'ram') item(items, 'act', ramTargets(v).some(t => t.what === a.what && t.id === a.id), 'the ram target is in sight');
    else if (a && a.k === 'cut') { const b = me.buoys.find(q => q.id === a.buoy && q.alive), e = (o.legs || []).length ? o.legs[o.legs.length - 1] : me; item(items, 'act', !!b && o.depth === 'shallow' && SD.dist(e, b) <= SD.CUT_R, b ? `end shallow within 6 of buoy ${b.name}` : 'that buoy is gone'); }
    return done(items);
  }

  // ---------- intents: what the deep will do next turn ----------
  // For the sub: every monster in the lamps and every one heard; every ship heard exactly (its orders are sealed, so
  // its card says what it can do, not what it will). Returns { mons: {id: lines}, noises: {id: lines}, ships: {id: lines} }.
  function subIntents(v) {
    const me = v.me, last = v.last, out = { mons: {}, noises: {}, ships: {}, probes: {} };
    const flared = last && last.events.some(e => e.k === 'flare') && last.turn === v.turn - 1;
    const shocked = last && last.events.some(e => e.k === 'shocked') && last.turn === v.turn - 1;
    for (const c of v.contacts) {
      if (c.what === 'mon') {
        const d = R0(SD.dist(c, me)), L = [];
        if (c.kind === 'jelly') { L.push('Drifts with the current, or 4 a turn'); L.push(d <= STING_R ? `You are inside its sting (${d} away): ending a turn within 7 costs 1⚡` : `Stings anything that ends a turn within 7 (it is ${d} away)`); }
        else if (flared || shocked) { L.push(shocked ? 'Thrown off by your electric hull: it flees for 2 turns' : 'Your lamps scared it: it swims away from you'); }
        else { L.push(`Hunts you: it feels prey within ${PREY_R} and swims up to ${MON_SPEED[c.kind]} toward where you are now`); L.push(`Bites if it ends within ${BITE_R} of you (−1 hull). End 8+ away from here, or Flare (1⚡) or Shock (2⚡)`); }
        out.mons[c.id] = L;
      } else if (c.what === 'noise') {
        const nm = c.sound === 'clicking' ? 'giant squid' : c.sound === 'a long groan' ? 'sea serpent' : c.sound === 'a soft crackle' ? 'jellyfish swarm' : 'boat';
        out.noises[c.id] = [`${cap(c.sound)} to the ${SD.COMPASS[c.bearing]}, ${c.band === 'near' ? '10 to 17 away' : '17 to 25 away'}: a ${nm}`, nm === 'boat' ? 'The other boat\'s screw' : nm === 'jellyfish swarm' ? 'It drifts and stings within 7' : `If you come within ${PREY_R} it hunts you; loud noise draws it from farther`];
      } else if (c.what === 'probe') {
        const d = R0(SD.dist(c, me)); out.probes[c.id] = [`Follows the nearest ripple within ${PROBE_EARS}, ${PROBE_SPEED} a turn, and tells the fleet where it is (${d} away)`, d <= 8 + 10 ? 'Double back past 120° (a surprise turn) to snag it within 8, or Ram it' : 'Ram it, or go quiet: it hears ripples, not silence'];
      }
    }
    for (const s of v.ships) {
      if (!s.exact) continue; const d = R0(SD.dist(s, me)), L = [], hunter = s.kind === 'hunter';
      L.push(`Its orders are secret. It can move ${hunter ? 20 : 8}, then: a salvo on any square (hits only what is shallow there)`);
      if (hunter) { const pr = pingReady(v, s.id); L.push(`Deep charge: a square within 25 of where it ends (you are ${d} away now)`); L.push(pr <= v.turn ? `Ping ready: finds you within 25 shallow or 15 deep` : `Ping recharging until turn ${pr} (it pinged on turn ${pr - 3})`); }
      else L.push('Shield dome: a ram bounces off and hurts you');
      if (d <= SIGHT_R + 20) L.push(me.depth === 'shallow' ? `You are shallow: a ship ending within ${SIGHT_R} of you sees a dark shape` : 'You are deep: it can\'t see you');
      out.ships[s.id] = L;
    }
    return out;
  }
  // For the fleet: its probes swim on their own. { probes: {id: lines} }
  function fleetIntents(v) {
    const out = { probes: {} };
    for (const p of v.probes) out.probes[p.id] = [`Swims ${PROBE_SPEED} toward the nearest ripple it hears (within ${PROBE_EARS}) and reports it`, p.ttl <= 1 ? 'Last turn: it runs down after this one' : `${plural(p.ttl, 'turn')} left`];
    return out;
  }
  const intents = v => (v.side === 'sub' ? subIntents(v) : fleetIntents(v));

  // ======================================================================================================
  // the fleet
  // ======================================================================================================
  // the reckoning: where the sub could be at the end of the coming turn, by square (the fleet bot's own particle
  // filter, run on the fleet's view). [{ sq, c, r, p (share 0..1), deep (0..1) }] best first
  const reckonCache = { key: null, val: null };
  function reckon(v) {
    const key = v.gid + ':' + v.turn + ':' + v.hist.length + ':' + v.buoys.filter(b => b.alive).length;
    if (reckonCache.key === key) return reckonCache.val;
    const ps = SD.belief(v), F = SD.forecastSquares(v, ps), tot = F.S.reduce((a, b) => a + b, 0) || 1, out = [];
    for (let i = 0; i < SD.N * SD.N; i++) if (F.S[i] > 0) out.push({ c: i % SD.N, r: Math.floor(i / SD.N), sq: SD.sqName(i % SD.N, Math.floor(i / SD.N)), p: F.S[i] / tot, deep: F.deep[i] });
    out.sort((a, b) => b.p - a.p || a.r - b.r || a.c - b.c);
    // the share within reach of a ping from a point
    const val = { top: out, cover: (pt) => ps.filter(p => SD.dist(p, pt) <= (p.deep > 0.5 ? SD.PING_R.deep : SD.PING_R.shallow)).length / ps.length };
    reckonCache.key = key; reckonCache.val = val; return val;
  }
  const pct = p => `${Math.max(1, R0(p * 100))}%`;
  function fleetStatus(v, pid) {
    const out = [];
    for (const s of v.ships) { if (!s.alive) continue; const hunter = s.kind === 'hunter'; out.push({ k: 'ship', id: s.id, level: s.hull <= 1 ? 'warn' : 'ok', text: `${s.name}: hull ${s.hull} of ${s.max} · moves ${hunter ? 20 : 8}${hunter ? ` · ${s.pingAt <= v.turn ? 'ping ready' : `ping on turn ${s.pingAt}`}` : ''}${s.owner !== pid ? ` · ${(v.players[s.owner] || {}).name || 'an ally'}'s` : ''}` }); }
    out.push({ k: 'stores', level: 'ok', text: `🛰 ${plural(v.probeStock, 'probe')} · ${plural(v.spareBuoys, 'spare buoy')} · ${v.buoys.filter(b => b.alive).length} buoys listening` });
    return out;
  }
  // how many probes / spare buoys the other ships in this plan already use
  const usedBy = (o, skip, k) => Object.keys((o && o.ships) || {}).filter(id => +id !== skip && o.ships[id].act && o.ships[id].act.k === k).length;
  // key: salvo | charge | ping | probe | tow | lay | shield, for one of your ships
  function fleetChecklist(v, pid, shipId, key, o) {
    const s = v.ships.find(x => x.id === shipId), items = [], hunter = s && s.kind === 'hunter';
    if (!s || !s.alive) { item(items, 'ship', false, 'that ship is gone'); return done(items); }
    const only = (k, ok, what) => item(items, k, ok, ok ? `${s.name} can ${what}` : `only ${k === 'hunter' ? 'hunters' : 'the Spire'} can ${what}`);
    if (key === 'charge') { only('hunter', hunter, 'drop deep charges'); if (hunter) item(items, 'reach', true, 'any square within 25 of where it ends'); }
    else if (key === 'ping') { only('hunter', hunter, 'ping'); if (hunter) item(items, 'sonar', s.pingAt <= v.turn, s.pingAt <= v.turn ? 'sonar ready' : `sonar recharging: ready on turn ${s.pingAt} (${plural(s.pingAt - v.turn, 'more turn')})`); }
    else if (key === 'tow') { only('hunter', hunter, 'tow buoys'); if (hunter) { const bs = v.buoys.filter(b => b.alive).sort((a, b) => SD.dist(a, s) - SD.dist(b, s)), b = bs[0], ok = !!b && SD.dist(b, s) <= 10; item(items, 'buoy', ok, ok ? `buoy ${b.name} is ${R0(SD.dist(b, s))} away (tow within 10)` : b ? `no buoy within 10 (nearest ${b.name}, ${R0(SD.dist(b, s))} away): move next to one, tow next turn` : 'no buoys left'); } }
    else if (key === 'lay') { only('spire', s.kind === 'spire', 'lay buoys'); if (s.kind === 'spire') { const n = v.spareBuoys - usedBy(o, shipId, 'lay'); item(items, 'spares', n >= 1, n >= 1 ? `${plural(n, 'spare buoy')} left` : 'no spare buoys left (the fleet had 4)'); } }
    else if (key === 'shield') only('spire', s.kind === 'spire', 'raise the shield dome');
    else if (key === 'probe') { const n = v.probeStock - usedBy(o, shipId, 'probe'); item(items, 'probes', n >= 1, n >= 1 ? `${plural(n, 'probe')} left in the fleet` : 'no probes left (the fleet had 6)'); }
    else if (key === 'salvo') item(items, 'any', true, 'any square: it hits what is shallow there');
    return done(items);
  }
  function fleetReady(v, pid, o) {
    const items = [], mine = SD.shipsOf(v, pid);
    for (const s of mine) {
      const q = o && o.ships && o.ships[s.id]; if (!q) { item(items, 'order', false, `no orders for ${s.name}`); continue; }
      const to = q.to || s, sp = s.kind === 'spire' ? 8 : 20;
      if (SD.dist(s, to) > sp + 1e-9 || !SD.lineClear(v, s, to, true) || !(to.x >= 1 && to.y >= 1 && to.x <= 88 && to.y <= 88)) item(items, 'move', false, `${s.name} can't go there`);
      const a = q.act; if (!a) continue;
      if (a.k === 'salvo' || a.k === 'charge') { const sq = SD.parseSq(a.sq); item(items, 'sq', !!sq, sq ? `${s.name}: ${a.k === 'salvo' ? 'salvo' : 'deep charge'} ${a.sq}` : `pick a square for ${s.name}'s ${a.k === 'salvo' ? 'salvo' : 'deep charge'}`); if (sq && a.k === 'charge') { const d = SD.dist(to, SD.sqCentre(sq.c, sq.r)); item(items, 'reach', s.kind === 'hunter' && d <= SD.CHARGE_R, `${a.sq} is ${R0(d)} from where ${s.name} ends (25 at most)`); } }
      else if (a.k === 'tow') { const b = v.buoys.find(x => x.id === a.buoy && x.alive), ok = s.kind === 'hunter' && !!b && SD.dist(b, s) <= 10; item(items, 'tow', ok, b ? `${s.name} tows buoy ${b.name} (${R0(SD.dist(b, s))} away, 10 at most)` : 'that buoy is gone'); }
      else if (['ping', 'probe', 'lay', 'shield'].includes(a.k)) { const c = fleetChecklist(v, pid, s.id, a.k, o); for (const it of c.items) if (!it.ok) items.push(it); }
      else item(items, 'act', false, `${s.name}: unknown action`);
    }
    if (!items.length) item(items, 'all', true, 'every ship has its orders');
    return done(items);
  }

  // ======================================================================================================
  // cards: hover or tap any piece or square
  // ======================================================================================================
  const TERR_TEXT = { '.': 'Open water.', R: 'Rocks: nothing passes through them.', T: 'A trench: a contact deep in it makes one ripple level less.', K: 'Kelp: readings from inside give only the square, no heading. Probes can\'t follow you in.', W: 'A wreck: a sub stopped deep in it makes no wake, and pings miss it.', V: 'Volcanic vents: they rumble every turn and hide any other ripple in their square.', C: 'The sunken city: an objective. Deep charges burst on the ruins about a third of the time.' };
  function squareCard(v, pt) {
    const q = SD.sqOf(pt), t = SD.terrSq(v, q.c, q.r), name = SD.sqName(q), L = [TERR_TEXT[t] || 'Open water.'];
    const h = v.harbours.find(x => x.c === q.c && x.r === q.r); if (h) L.unshift(`${h.name}: a secret harbour. Ships can't enter (the cliffs); salvos burst on the cliffs half the time.`);
    if (q.r === v.current.r0 || q.r === v.current.r0 + 1) L.push(`The current: everything under water here drifts 4 ${v.current.dir > 0 ? 'east' : 'west'} each turn.`);
    if (inStorm(v, pt)) L.push('The storm: buoys here hear nothing; salvos aimed here go astray half the time.');
    if (v.side === 'alien' && v.hist.length) { const R = reckon(v), e = R.top.find(x => x.c === q.c && x.r === q.r); L.push(`The reckoning: ${e ? pct(e.p) : 'almost none'} of where the sub could be after the next moves.`); }
    return { title: `${name}: ${h ? h.name : SD.TERRAIN[t] || 'Open water'}`, kind: 'Square', lines: L };
  }
  // h: a hit from the renderer { kind, id, pt }; returns { title, kind, lines, intent? } or null
  function card(v, h) {
    if (!h || !v) return null;
    if (h.kind === 'sea' || h.kind === 'none') return h.pt ? squareCard(v, h.pt) : null;
    if (v.side === 'sub') {
      const me = v.me, I = subIntents(v);
      if (h.kind === 'me') { const st = subStatus(v); return { title: me.name, kind: `Your submarine · ${me.depth} · in ${sqAt(me)}`, lines: st.map(s => s.text) }; }
      if (h.kind === 'ally') { const a = v.ally.find(x => x.id === h.id); return a ? { title: a.name, kind: 'Your ally', lines: [`Hull ${a.hull} · ${a.depth} · in ${sqAt(a)}`, a.card ? SD.cardName(v, a.card) : 'Objective secret'] } : null; }
      if (h.kind === 'ship') { const s = v.ships.find(x => x.id === h.id); if (!s) return null; return { title: s.name, kind: `${s.kind === 'spire' ? 'The mothership' : 'Alien hunter'} · hull ${s.hull} of ${s.max} · ${R0(SD.dist(s, me))} away`, lines: [s.kind === 'spire' ? 'Slow (8 a turn), 4 hull. Sink it (+3 raid points) and the buoys lose their headings.' : 'Fast (20 a turn), 2 hull. Sinking one is worth +2 raid points.'], intent: I.ships[s.id] || null }; }
      if (h.kind === 'mon') { const c = v.contacts.find(x => x.what === 'mon' && x.id === h.id); if (!c) return null; return { title: cap(MON[c.kind]), kind: `${c.kind === 'jelly' ? 'Can\'t be hurt' : `health ${c.hp} of ${c.max}`} · ${c.depth} · ${R0(SD.dist(c, me))} away`, lines: [c.kind === 'jelly' ? 'Luminous: the fleet sometimes sees its glow.' : 'Its ripples look exactly like yours to the fleet. A ram does 2.'], intent: I.mons[c.id] || null }; }
      if (h.kind === 'probe') { const c = v.contacts.find(x => x.what === 'probe' && x.id === h.id); if (!c) return null; return { title: 'Alien probe', kind: `${R0(SD.dist(c, me))} away`, lines: ['A seeker the fleet dropped. It lives 4 turns. Destroying one is +1 raid point.'], intent: I.probes[c.id] || null }; }
      if (h.kind === 'decoy') return { title: 'Your clockwork decoy', kind: 'Swims 15 a turn for 3 turns', lines: ['It ripples like a cruising sub: the buoys can\'t tell it from you.'] };
      if (h.kind === 'rival') { const c = v.contacts.find(x => x.what === 'sub' && x.id === h.id); return { title: (c && c.name) || 'The other boat', kind: 'A rival submarine', lines: ['It races for its own objective. You may ram it.'] }; }
      if (h.kind === 'buoy') { const b = me.buoys.find(x => x.id === h.id); if (!b) return null; const d = R0(SD.dist(b, me)); return { title: `Buoy ${b.name}`, kind: `${d} away · listening`, lines: [`Hears a faint wake within 7, moderate within 13, strong within 19.`, `Cut its cable: end shallow within 6 of it (+1 raid point).`] }; }
      return null;
    }
    // the fleet
    if (h.kind === 'ship') { const s = v.ships.find(x => x.id === h.id); if (!s) return null; const hunter = s.kind === 'hunter'; return { title: s.name, kind: `${hunter ? 'Hunter' : 'The Spire, the mothership'} · hull ${s.hull} of ${s.max} · ${(v.players[s.owner] || {}).name || ''}`, lines: [hunter ? `Moves 20. Salvo, deep charge (within 25), ping (${s.pingAt <= v.turn ? 'ready' : `ready turn ${s.pingAt}`}), probe or tow a buoy.` : 'Moves 8. Salvo, shield dome (rams bounce), lay a buoy, or drop a probe.', s.shield ? 'Its shield dome is up: rams bounce off.' : hunter ? 'A ship ending within 8 of anything shallow sights it (not in fog).' : 'Sink it and the buoys lose their headings for the rest of the game.'] }; }
    if (h.kind === 'buoy') { const b = v.buoys.find(x => x.id === h.id); if (!b) return null; const heard = v.last ? v.last.readings.filter(r => r.buoys.includes(b.id)).length : 0; return { title: `Buoy ${b.name}`, kind: inStorm(v, b) ? 'Deaf: inside the storm' : 'Listening', lines: ['Hears faint ripples within 7, moderate within 13, strong within 19.', v.last ? `Last turn it was named in ${plural(heard, 'reading')}.` : 'Nothing heard yet.'] }; }
    if (h.kind === 'probe') { const p = v.probes.find(x => x.id === h.id); if (!p) return null; return { title: 'Your probe', kind: `${plural(p.ttl, 'turn')} left`, lines: ['It reports the contact it follows, within 2.'], intent: fleetIntents(v).probes[p.id] || null }; }
    return null;
  }

  // ======================================================================================================
  // the 💡 advice line
  // ======================================================================================================
  // [{ pri, k, text, at?: {x,y}, hit?: {kind,id}, tab? }] most useful first. plan: this seat's own plan (optional).
  function advice(v, pid, plan) {
    const out = [], add = (pri, k, text, o) => out.push(Object.assign({ pri, k, text }, o || {}));
    if (!v || v.phase !== 'plan') return out;
    return v.side === 'sub' ? subAdvice(v, pid, plan, out, add) : fleetAdvice(v, pid, plan, out, add);
  }
  function subAdvice(v, pid, plan, out, add) {
    const me = v.me; if (!me || !me.alive || me.done) return out;
    const p = plan || { drive: 'cruise', depth: me.depth, legs: [], act: null, card: null };
    const card = me.card || p.card, k = SD.CARDS[card], g = goalSq(v, card), last = v.last && v.last.turn === v.turn - 1 ? v.last : null, mx = hullMax(v);
    if (v.turn === 1 && !card && v.opts.obj !== 'raid') { add(100, 'card', 'Pick your secret objective first: a harbour, the sunken city, or a raid. Only you will know it.', { tab: 'card' }); return sortA(out); }
    const cruise = SD.subRange(me, 'cruise', me.depth);
    // 1. found by a ping, or explosions next to you
    const found = last && last.pings.find(pg => pg.found);
    if (found) { const sh = v.ships.find(s => s.id === found.ship && s.exact); add(98, 'found', `A ping from ${sh ? sh.name : `a hunter in ${sqAt(found)}`} found you in ${sqAt(me)}: the fleet knows. ${me.depth === 'shallow' ? 'Go deep and' : 'Change course and'} move ${cruise}+ away before the charges come.`, { at: { x: me.x, y: me.y } }); }
    const mySq = SD.sqOf(me), close = last ? last.splashes.filter(s => Math.abs(s.c - mySq.c) <= 1 && Math.abs(s.r - mySq.r) <= 1 && !s.cliff) : [];
    // the splash that could hurt you first: a charge while you are deep, a salvo while you are shallow; your own square first
    const harms = s => (s.kind === 'charge') === (me.depth === 'deep');
    close.sort((a, b) => harms(b) - harms(a) || (b.c === mySq.c && b.r === mySq.r) - (a.c === mySq.c && a.r === mySq.r));
    if (!found && close.length) { const s = close[0], kind = s.kind === 'charge' ? 'A deep charge' : 'A salvo', mine = s.c === mySq.c && s.r === mySq.r; add(harms(s) ? 95 : 55, 'splash', `${kind} burst in ${SD.sqName(s)}, ${mine ? 'your square' : 'next to you'}: they are close. ${s.kind === 'salvo' ? (me.depth === 'shallow' ? 'Go deep: salvos only hit shallow.' : 'Stay deep: salvos only hit shallow.') : `Leave the square: charges hit deep${me.depth === 'deep' ? ' (Cruise goes 15)' : ''}.`}`, { at: { x: me.x, y: me.y } }); }
    // 2. a beast or a probe in the lamps
    const I = subIntents(v);
    for (const c of v.contacts) {
      if (c.what === 'mon' && c.kind !== 'jelly' && I.mons[c.id] && /^Hunts you/.test(I.mons[c.id][0])) {
        const d = R0(SD.dist(c, me)), fix = me.charge >= 2 ? 'Shock (2⚡) throws it off and wounds it, Flare (1⚡) scares it' : me.charge >= 1 ? 'Flare (1⚡) scares it off' : 'end 8 or more away from here';
        add(me.hull <= 1 ? 97 : 90, 'mon', `A ${MON[c.kind]} is ${d} away and hunting: it bites within 7 (−1 hull). ${cap(fix)}.`, { hit: { kind: 'mon', id: c.id }, at: c });
      } else if (c.what === 'mon' && c.kind === 'jelly' && SD.dist(c, me) <= STING_R + 6) add(60, 'jelly', `The jellyfish swarm is ${R0(SD.dist(c, me))} away: end a turn within 7 and it stings (−1⚡).`, { hit: { kind: 'mon', id: c.id }, at: c });
      else if (c.what === 'probe') { const d = R0(SD.dist(c, me)); add(82, 'probe', `An alien probe is ${d} away, following your ripples: double back past 120° to snag it${d <= 18 ? '' : ' once it is closer'}, or Ram it (+1 point).`, { hit: { kind: 'probe', id: c.id }, at: c }); }
    }
    // 3. hull and battery
    if (me.hull <= 1 && mx > 1) add(88, 'hull', `Hull ${me.hull} of ${mx}: one more hit sinks the ${me.name}. Stay deep and quiet (Silent or Stop).`);
    if (me.charge <= 1) add(64, 'battery', `Battery ${me.charge} of 6: Stop, or Cruise shallow, recharges +1. Silent costs 1.`, { tab: 'speed' });
    // 4. the objective
    if (k && k.kind === 'raid') {
      const need = SD.RULES.raid - me.score, t = ramTargets(v).filter(x => x.what === 'ship' || x.what === 'probe');
      if (t.length) { const x = t[0], s = x.what === 'ship' ? v.ships.find(q => q.id === x.id) : null, pts = s ? 1 + (s.hull <= 1 ? (s.kind === 'spire' ? 3 : 2) : 0) : 1; add(86, 'raid', `${me.score} of 8 points. ${cap(x.name)} is ${x.d} away${s ? ` (hull ${s.hull})` : ''}: Ram it for +${pts}${pts >= need ? ': that wins' : ''}.`, { hit: { kind: x.what === 'ship' ? 'ship' : 'probe', id: x.id }, tab: 'ram' }); }
      const cuts = me.buoys.filter(b => b.alive).map(b => cutPlan(v, p.drive, b.id)).filter(c => c && c.ok);
      if (cuts.length) add(t.length ? 70 : 84, 'cut', `${me.score} of 8 points. Buoy ${cuts[0].b.name} is ${R0(SD.dist(cuts[0].b, me))} away: Cut cable for +1${need <= 1 ? ': that wins' : ''}, and the fleet hears less.`, { at: cuts[0].b, tab: 'cut' });
      if (!t.length && !cuts.length) { const b = me.buoys.filter(q => q.alive).sort((a, c) => SD.dist(a, me) - SD.dist(c, me))[0]; if (b) add(50, 'raidGo', `${me.score} of 8 points: the nearest buoy is ${b.name}, ${R0(SD.dist(b, me))} to the ${way(me, b)}. Cut cables (+1), ram ships (+1), sink hunters (+2 more).`, { at: b }); }
    } else if (g) {
      const c = SD.sqCentre(g.c, g.r), d = R0(SD.dist(me, c)), here = inSq(me, g);
      if (g.kind === 'harbour') {
        if (here && me.dock >= 1) add(93, 'dock', `Docked ${me.dock} of 2 at ${g.name}: stay shallow in ${SD.sqName(g)} one more turn and you win.`, { at: c });
        else if (here) add(80, 'dock', `You are in ${g.name}'s square: stay shallow here 2 turns in a row to dock (the chains rattle: a moderate wake).`, { at: c });
        else { const fl = SD.subRange(me, 'flank', 'shallow'); add(d <= fl ? 78 : 46, 'goal', d <= cruise + 4 ? `${g.name} (${SD.sqName(g)}) is ${d} away to the ${way(me, c)}: you can get there this turn, then dock shallow 2 turns.` : `${g.name} (${SD.sqName(g)}) is ${d} away to the ${way(me, c)}: about ${Math.ceil(d / 15)} turns at Cruise, ${Math.ceil(d / 8)} at Silent.`, { at: c }); }
      } else {
        if (here && me.depth === 'deep' && me.explore >= 1) add(93, 'explore', `Explored ${me.explore} of 2: one more turn deep in ${SD.sqName(g)}, stopped or Silent, and you win.`, { at: c });
        else if (here) add(80, 'explore', `You are over the sunken city: end 2 turns here deep, stopped or Silent, to explore it.`, { at: c });
        else add(d <= cruise + 4 ? 78 : 46, 'goal', d <= cruise + 4 ? `The sunken city (${SD.sqName(g)}) is ${d} away to the ${way(me, c)}: reach it this turn, then Stop or go Silent there, deep.` : `The sunken city (${SD.sqName(g)}) is ${d} away to the ${way(me, c)}: about ${Math.ceil(d / 15)} turns at Cruise, ${Math.ceil(d / 8)} at Silent.`, { at: c });
      }
    }
    // 5. shallow next to a ship: it sees you
    const nearShip = v.ships.filter(s => s.exact).sort((a, b) => SD.dist(a, me) - SD.dist(b, me))[0];
    if (nearShip && p.depth === 'shallow' && SD.dist(nearShip, me) <= SIGHT_R + 20 && !(g && g.kind === 'harbour' && inSq(me, g))) add(72, 'seen', `${nearShip.name} is ${R0(SD.dist(nearShip, me))} away and you plan to stay shallow: a ship within 8 sees a dark shape. Deep is safe from salvos.`, { hit: { kind: 'ship', id: nearShip.id }, tab: 'depth' });
    // 6. the wake of this plan
    if (p.drive !== 'stop' && !(p.act && p.act.k === 'ram')) { const w = wake(v, p); add(w.buoys.length >= 2 ? 58 : 30, 'wake', wakeText(v, p), { tab: 'speed' }); }
    add(5, 'ready', `Done? Orders ready: everyone moves at once, then the fleet fires, then the buoys listen.`, { tab: 'ready' });
    return sortA(out);
  }
  function fleetAdvice(v, pid, plan, out, add) {
    const mine = SD.shipsOf(v, pid); if (!mine.length) return out;
    const last = v.last && v.last.turn === v.turn - 1 ? v.last : null, hunters = mine.filter(s => s.kind === 'hunter');
    // 1. fresh, sure contacts: struck ships, sightings, ping blips
    if (last) {
      for (const sk of last.struck) if (!sk.shielded) { const s = v.ships[sk.ship]; add(sk.sunk ? 99 : 98, 'struck', `${s.name} was ${sk.sunk ? 'sunk' : 'struck'} from below in ${sqAt(sk)}: the Nautilus or a beast was within 6. Salvo ${sqAt(sk)} and the squares next to it.`, { at: sk }); break; }
      if (last.sightings.length) { const sg = last.sightings[0]; add(97, 'sight', `A dark shape in ${sqAt(sg)} last turn, shallow: salvo ${sqAt(sg)}, or the square it was heading for.`, { at: sg }); }
      for (const pg of last.pings) if (pg.contacts.length) { const c = pg.contacts[0], deep = c.depth === 'deep', h = hunters.find(s => SD.dist(s, SD.sqCentre(SD.sqOf(c).c, SD.sqOf(c).r)) <= SD.CHARGE_R + 20); add(96, 'blip', `${v.ships[pg.ship].name}'s ping found ${plural(pg.contacts.length, 'contact')}: ${pg.contacts.slice(0, 3).map(q => `${sqAt(q)} (${q.depth})`).join(', ')}. ${deep ? (h ? `Deep: a deep charge from ${h.name}.` : 'Deep: only a hunter\'s deep charge reaches it.') : `Shallow: salvo ${sqAt(c)}.`}`, { at: c }); break; }
    }
    // 2. the reckoning
    if (!v.hist.length) add(80, 'start', 'The Nautilus starts deep somewhere on the south edge (row 9). Spread the hunters south and let the buoys listen.');
    else {
      const R = reckon(v), t = R.top;
      if (t.length) { const a = t[0], b = t[1], deep = a.deep > 0.5, h = hunters.find(s => SD.dist(s, SD.sqCentre(a.c, a.r)) <= SD.CHARGE_R + 20); add(84, 'reckon', `The buoys point to ${a.sq} (${pct(a.p)})${b ? ` and ${b.sq} (${pct(b.p)})` : ''}, ${deep ? 'probably deep' : 'maybe shallow'}: ${deep ? (h ? `a deep charge from ${h.name}` : 'a deep charge (a hunter within 25)') : `salvo ${a.sq}`}. Monsters ripple too.`, { at: SD.sqCentre(a.c, a.r), tab: 'compare' }); }
      // a ping that covers much of the cloud
      let best = null; for (const s of hunters) if (s.pingAt <= v.turn) { const cv = R.cover(s); if (!best || cv > best.cv) best = { s, cv }; }
      if (best && best.cv >= 0.2) add(76, 'ping', `${best.s.name}'s sonar is ready: a ping from where it is covers ${pct(best.cv)} of where the sub could be. The sub hears it, and where it came from.`, { hit: { kind: 'ship', id: best.s.id } });
    }
    // 3. the plan: squares to pick, ships with nothing to do
    if (plan && plan.ships) {
      for (const s of mine) { const q = plan.ships[s.id]; if (q && q.act && (q.act.k === 'salvo' || q.act.k === 'charge') && !q.act.sq) { add(92, 'aim', `Pick a square for ${s.name}'s ${q.act.k === 'salvo' ? 'salvo' : 'deep charge'}: tap the grid.`, { hit: { kind: 'ship', id: s.id } }); break; } }
      const idle = mine.find(s => plan.ships[s.id] && !plan.ships[s.id].act);
      if (idle) add(40, 'idle', `${idle.name} has no action yet: tap it, then Salvo${idle.kind === 'hunter' ? ', Deep charge, Ping' : ', Shield'} or Probe.`, { hit: { kind: 'ship', id: idle.id } });
    }
    // 4. late in the game, the objectives
    if (v.turn >= v.opts.turns - 5 && v.cards.some(c => c !== 'raid')) { const g = v.cards.filter(c => c !== 'raid').map(c => goalSq(v, c)); add(44, 'guard', `Turn ${v.turn} of ${v.opts.turns}: the sub must finish soon. Watch ${g.map(x => `${x.kind === 'city' ? 'the city' : x.name} (${SD.sqName(x)})`).join(', ')}.`); }
    add(5, 'ready', 'Done? Orders ready: everyone moves at once, then the salvos land, then the buoys report.', { tab: 'ready' });
    return sortA(out);
  }

  // ======================================================================================================
  // resource flows: every gain and loss of the turn just played
  // ======================================================================================================
  // prev: this seat's view before the turn; v: after. [{ kind, n, total, text, at:{x,y,depth}, gauge }]
  function flows(prev, v) {
    const out = []; if (!prev || !v || !v.last || v.last.turn !== prev.turn) return out;
    const h = v.last;
    if (v.side === 'sub') {
      const a = prev.me, b = v.me, at = { x: b.x, y: b.y, depth: b.depth }, mx = hullMax(v);
      // the battery, in the engine's order: Silent, the dynamos, the flare, the shock, a sting
      let c = a.charge; const step = (n, why) => { const c2 = Math.max(0, Math.min(SD.RULES.charge, c + n)); if (c2 !== c) out.push({ kind: 'battery', n: c2 - c, total: c2, gauge: 'battery', at, text: `${c2 > c ? '+' : '−'}${Math.abs(c2 - c)}⚡ ${why} (battery ${c2} of 6)` }); c = c2; };
      if (h.drive === 'silent') step(-1, 'for Silent drive');
      if (h.drive === 'stop' || (h.drive === 'cruise' && h.depth === 'shallow')) step(1, h.drive === 'stop' ? 'resting at All stop' : 'from the dynamos at Cruise');
      if (h.events.some(e => e.k === 'flare')) step(-1, 'for the lamp flare');
      if (h.events.some(e => e.k === 'shock')) step(-2, 'to electrify the hull');
      for (const e of h.events) if (e.k === 'stung') step(-1, 'stung by the jellyfish');
      if (c !== b.charge) step(b.charge - c, 'after the turn');
      // the hull
      let hull = a.hull; for (const x of h.hits) { hull = Math.max(0, hull - 1); out.push({ kind: 'hull', n: -1, total: hull, gauge: 'hull', at, text: `−1 hull: ${x.cause === 'salvo' ? 'a salvo' : x.cause === 'charge' ? 'a deep charge' : x.cause === 'dome' ? 'rammed the shield dome' : x.cause === 'ram' ? 'the other boat rammed us' : 'the ' + MON[x.cause] + ' bit'} (hull ${hull} of ${mx})` }); }
      // raid points
      let sc = a.score; const pt = (n, why) => { sc += n; out.push({ kind: 'score', n, total: sc, gauge: 'goal', at, text: `+${n} raid ${n === 1 ? 'point' : 'points'}: ${why} (${sc} of 8)` }); };
      if (h.ram && h.ram.hit && h.ram.what === 'ship' && !h.ram.bounced) { const s = (v.ships.find(q => q.id === h.ram.id) || prev.ships.find(q => q.id === h.ram.id) || {}); pt(1 + (h.ram.sunk ? (s.kind === 'spire' ? 3 : 2) : 0), h.ram.sunk ? `rammed and sank ${s.name || 'a ship'}` : `rammed ${s.name || 'a ship'}`); }
      if (h.ram && h.ram.hit && h.ram.what === 'probe') pt(1, 'rammed a probe');
      if (h.cut && h.cut.ok) { const bb = prev.me.buoys.find(q => q.id === h.cut.buoy); pt(1, `cut ${bb ? 'buoy ' + bb.name + "'s" : "a buoy's"} cable`); }
      for (const s of h.shadowers) if (s.what === 'probe' && s.snagged) pt(1, 'snagged a shadowing probe');
      if (sc !== b.score) { out.push({ kind: 'score', n: b.score - sc, total: b.score, gauge: 'goal', at, text: `raid points now ${b.score} of 8` }); }
      // the objective
      if (b.dock > a.dock) out.push({ kind: 'dock', n: b.dock - a.dock, total: b.dock, gauge: 'goal', at, text: `⚓ Docked ${b.dock} of 2 turns${b.dock >= 2 ? ': done!' : ''}` });
      else if (a.dock > 0 && b.dock === 0) out.push({ kind: 'dock', n: -a.dock, total: 0, gauge: 'goal', at, text: h.hits.length ? '⚓ The hit tore the moorings: docking starts again' : '⚓ Left the harbour: docking starts again' });
      if (b.explore > a.explore) out.push({ kind: 'explore', n: b.explore - a.explore, total: b.explore, gauge: 'goal', at, text: `🏛 Explored the ruins ${b.explore} of 2 turns${b.explore >= 2 ? ': done!' : ''}` });
      if (b.decoys < a.decoys) out.push({ kind: 'decoys', n: b.decoys - a.decoys, total: b.decoys, gauge: 'decoys', at, text: `◎ A decoy swims off (${plural(b.decoys, 'decoy')} left)` });
      return out;
    }
    // the fleet
    let probes = prev.probeStock; for (const d of h.drops) { probes = Math.max(0, probes - 1); out.push({ kind: 'probes', n: -1, total: probes, gauge: 'stores', at: { x: d.x, y: d.y }, text: `−1 probe: ${v.ships[d.ship].name} dropped one (${plural(probes, 'probe')} left)` }); }
    let spare = prev.spareBuoys; for (const l of h.lays) { spare = Math.max(0, spare - 1); const b = v.buoys.find(q => q.id === l.buoy); out.push({ kind: 'lay', n: 1, total: spare, gauge: 'stores', at: { x: l.x, y: l.y }, text: `+1 buoy ${b ? b.name : ''} laid by ${v.ships[l.ship].name} (${plural(spare, 'spare')} left)` }); }
    let listening = prev.buoys.filter(b => b.alive).length + h.lays.length; for (const id of h.buoysLost) { listening--; const b = v.buoys.find(q => q.id === id); out.push({ kind: 'buoy', n: -1, total: listening, gauge: 'stores', at: b ? { x: b.x, y: b.y } : null, text: `−1 buoy: lost contact with ${b ? b.name : 'a buoy'} (${listening} listening)` }); }
    for (const s of h.salvos) if (s.result === 'hit') { const c = SD.sqCentre(s.sq.c, s.sq.r); out.push({ kind: 'hit', n: 1, total: null, gauge: null, at: c, text: `${s.kind === 'charge' ? 'Deep charge' : 'Salvo'} ${SD.sqName(s.sq)}: HIT (something ${s.kind === 'charge' ? 'deep' : 'shallow'} was there)` }); }
    const hullRun = {}; for (const s of prev.ships) hullRun[s.id] = s.hull;
    for (const sk of h.struck) { const s = v.ships[sk.ship]; if (sk.shielded) { out.push({ kind: 'shield', n: 0, total: hullRun[s.id], gauge: 'ship' + s.id, at: sk, text: `${s.name}'s shield dome threw off a ram` }); continue; } hullRun[s.id] = Math.max(0, hullRun[s.id] - sk.dmg); out.push({ kind: 'hull', n: -sk.dmg, total: hullRun[s.id], gauge: 'ship' + s.id, at: sk, text: sk.sunk ? `${s.name} was sunk from below` : `−${sk.dmg} hull: ${s.name} struck from below (${hullRun[s.id]} of ${s.max})` }); }
    for (const id of h.probesLost) out.push({ kind: 'probeLost', n: -1, total: null, gauge: null, at: null, text: 'A probe went silent (destroyed)' });
    for (const id of h.probesExpired) out.push({ kind: 'probeEnd', n: 0, total: null, gauge: null, at: null, text: 'A probe ran down after 4 turns' });
    for (const pg of h.pings) { const s = v.ships[pg.ship]; out.push({ kind: 'ping', n: 0, total: s.pingAt, gauge: 'ship' + s.id, at: pg.at, text: `${s.name} pinged: ${plural(pg.contacts.length, 'contact')}. Sonar ready again on turn ${s.pingAt}` }); }
    return out;
  }

  // ---------- while you were away ----------
  function away(v) {
    const h = v.last; if (!h || h.turn !== v.turn - 1 && v.phase !== 'over') return [];
    const L = [];
    if (v.side === 'sub') {
      for (const x of h.hits) L.push([10, `💥 Hit by ${x.cause === 'salvo' ? 'a salvo' : x.cause === 'charge' ? 'a deep charge' : x.cause === 'dome' ? 'the shield dome' : x.cause === 'ram' ? 'the other boat' : 'the ' + MON[x.cause]} (hull ${v.me.hull})`]);
      const pf = h.pings.filter(p => p.found); if (pf.length) L.push([9, `📡 A ping found you (from ${sqAt(pf[0])})`]); else if (h.pings.length) L.push([5, `📡 ${plural(h.pings.length, 'ping')}, none found you (${h.pings.map(p => sqAt(p)).join(', ')})`]);
      if (h.splashes.length) L.push([6, `💣 Explosions at ${[...new Set(h.splashes.map(s => SD.sqName(s)))].join(', ')}`]);
      for (const s of h.shadowers) L.push([7, s.what === 'probe' ? (s.snagged ? '🪝 A shadowing probe snagged and destroyed' : '👁 A probe was shadowing you') : s.what === 'mon' ? `👁 A ${MON[s.kind]} was following you` : '👁 The other boat was behind you']);
      if (h.ram) L.push([8, h.ram.hit ? (h.ram.bounced ? '🛡 The ram bounced off the shield dome' : '⚔ The ram struck home') : '⚔ The ram missed']);
      if ((h.shipMoves || []).length) L.push([3, `🚢 Heard ${plural(h.shipMoves.length, 'ship')} move within 35`]);
      for (const s of h.seen) if (s.what === 'mon') L.push([4, `🔦 In the lamps: a ${MON[s.kind]}`]);
    } else {
      for (const sk of h.struck) L.push([10, sk.shielded ? `🛡 ${v.ships[sk.ship].name}'s dome threw off a ram` : `💥 ${v.ships[sk.ship].name} ${sk.sunk ? 'was sunk' : 'was struck'} from below`]);
      const hits = h.salvos.filter(s => s.result === 'hit'); if (hits.length) L.push([9, `🎯 HIT at ${[...new Set(hits.map(s => SD.sqName(s.sq)))].join(', ')}`]); else if (h.salvos.length) L.push([4, `${plural(h.salvos.length, 'shot')}, no hits`]);
      const strong = h.readings.filter(r => r.mag >= 3).length; L.push([6, `👂 ${plural(h.readings.length, 'reading')}${strong ? ` (${strong} strong)` : ''}${h.probeReports.length ? ` and ${plural(h.probeReports.length, 'probe report')}` : ''}`]);
      if (h.sightings.length) L.push([8, `👁 A dark shape at ${h.sightings.map(s => sqAt(s)).join(', ')}`]);
      if (h.buoysLost.length) L.push([7, `📉 Lost ${plural(h.buoysLost.length, 'buoy')}`]);
      if (h.glows.length) L.push([3, `✨ A glow under the water near ${h.glows.map(g => sqAt(g)).join(', ')}`]);
    }
    return L.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  // ======================================================================================================
  // real choices, side by side
  // ======================================================================================================
  // every speed at the planned depth, along the planned heading: reach, wake, buoys in range, battery
  function compareSpeeds(v, plan) {
    const me = v.me, p = plan || { drive: 'cruise', depth: me.depth, legs: [], act: null };
    const dir = (p.legs || []).length ? p.legs[0] : null;
    return ['stop', 'silent', 'cruise', 'flank'].map(drive => {
      const range = SD.subRange(me, drive, p.depth), c = subChecklist(v, drive === 'silent' || drive === 'flank' ? drive : 'none', Object.assign({}, p, { drive }));
      const okD = drive === 'silent' ? c.ok : drive === 'flank' ? c.ok : true;
      let legs = []; if (drive !== 'stop' && dir) { const L = SD.dist(me, dir) || 1, k = Math.min(1, range / L); legs = [{ x: R0(me.x + (dir.x - me.x) * k), y: R0(me.y + (dir.y - me.y) * k) }]; }
      const w = wake(v, { drive, depth: p.depth, legs, act: null, card: p.card });
      const bat = drive === 'silent' ? -1 : drive === 'stop' || (drive === 'cruise' && p.depth === 'shallow') ? (me.charge < 6 ? 1 : 0) : 0;
      return { k: drive, name: SPEED_NM[drive], reach: range, lvl: w.lvl, wake: w.word, hearR: w.reach, buoys: w.buoys, battery: bat, ok: okD, why: okD ? null : c.first, pick: p.drive === drive };
    });
  }
  // the selected ship's actions, each with what it would do now (the reckoning's numbers)
  function compareActions(v, pid, shipId, plan) {
    const s = v.ships.find(x => x.id === shipId); if (!s) return [];
    const R = v.hist.length ? reckon(v) : null, t = R ? R.top : [], q = (plan && plan.ships && plan.ships[shipId]) || { to: s }, to = q.to || s;
    const shallowBest = t.slice().sort((a, b) => b.p * (1 - b.deep) - a.p * (1 - a.deep))[0], deepBest = t.filter(x => SD.dist(to, SD.sqCentre(x.c, x.r)) <= SD.CHARGE_R).sort((a, b) => b.p * b.deep - a.p * a.deep)[0];
    const keys = s.kind === 'hunter' ? ['salvo', 'charge', 'ping', 'probe', 'tow'] : ['salvo', 'shield', 'lay', 'probe'], out = [];
    for (const k of keys) {
      const c = fleetChecklist(v, pid, shipId, k, plan); let gain = '', cost = '';
      if (k === 'salvo') { gain = shallowBest ? `Best shallow square ${shallowBest.sq}: about ${pct(shallowBest.p * (1 - shallowBest.deep))} chance the sub is there and shallow` : 'Hits everything shallow in one square'; cost = 'Misses anything deep. Splashes draw monsters'; }
      else if (k === 'charge') { gain = deepBest ? `Best deep square in reach ${deepBest.sq}: about ${pct(deepBest.p * deepBest.deep)} chance` : 'Hits everything deep in one square within 25'; cost = 'Only within 25 of where it ends. Kills your own probes there'; }
      else if (k === 'ping') { gain = R ? `Covers ${pct(R.cover(to))} of where the sub could be, exact blips` : 'Every contact within 25 (15 if deep), exact'; cost = 'The sub hears it and where you are. Recharges 3 turns. Draws monsters'; }
      else if (k === 'probe') { gain = 'A seeker follows ripples for 4 turns and reports each turn'; cost = `${plural(v.probeStock, 'probe')} left. Draws monsters to this ship`; }
      else if (k === 'tow') { gain = 'Moves a buoy within 10 to where this ship ends: new ears'; cost = 'No attack this turn'; }
      else if (k === 'shield') { gain = 'Rams bounce off and hurt the sub'; cost = 'No salvo this turn'; }
      else if (k === 'lay') { gain = 'A new buoy where the Spire ends'; cost = `${plural(v.spareBuoys, 'spare')} left. No attack this turn`; }
      out.push({ k, ok: c.ok, why: c.ok ? null : c.first, gain, cost, pick: !!(q.act && q.act.k === k) });
    }
    return out;
  }

  // ======================================================================================================
  // the guided first game: coach cards on the real board
  // target: CSS selectors, the first one on screen is highlighted; wait: 'act' moves on by itself when you plot a course
  // (the Nautilus) or move a ship (the fleet) while the step shows
  // ======================================================================================================
  const TOUR = [
    { id: 'goal', title: 'Your secret errand', target: '#dock .card', text: 'You are Captain Nemo in the <b>Nautilus</b>. Finish your <b>secret objective</b> by turn 16: dock 2 turns at a harbour, explore the sunken city, or raid for 8 points. The fleet wins if it sinks you first.' },
    { id: 'wake', title: 'Your wake is your noise', target: '#dock [data-drive]', text: 'Every speed leaves a <b>wake</b> the alien buoys can hear: <b>Stop</b> none, <b>Silent</b> faint (heard within 7), <b>Cruise</b> moderate (13), <b>Flank</b> strong (19). Faster gets you there, louder gets you found. ⚖ Compare puts them side by side.' },
    { id: 'deep', title: 'Deep or shallow', target: '#dock [data-depth]', text: '<b>Deep</b> is under the thermal layer: your wake is one level fainter and salvos can\'t reach you. Only a hunter\'s <b>deep charge</b> can. <b>Shallow</b> lets you dock, cut cables and run at Flank. Changing depth costs 4 and is louder.' },
    { id: 'battery', title: 'The battery', target: '#dock .gcol', text: '<b>Silent</b> costs 1⚡. <b>Stop</b>, or <b>Cruise shallow</b>, recharges +1⚡. A Flare costs 1, a Shock 2. Watch the gauge: every gain and loss pops up on the board and in the log.' },
    { id: 'try', title: 'Try it now', target: '#hint', wait: 'act', text: '<b>Tap the sea</b> to plot a course (the gold ring is how far you can go). Tap again past the end for a second leg. The gold dots show which buoys would hear you. The tour moves on when you plot.' },
    { id: 'hear', title: 'What you hear', target: '#scope', text: 'The sonar scope: ships within 35 show exactly, farther ones as a bearing. Monsters show as bearings until they are in your lamps (10). You hear <b>every ping</b> and where it came from, and every explosion, but never who fired.' },
    { id: 'danger', title: 'Salvos and charges', target: '#capBar, #hint', text: 'A <b>salvo</b> hits everything shallow in one square. A <b>deep charge</b> hits everything deep in a square within 25 of a hunter. A <b>ping</b> finds you within 25 shallow or 15 deep. The fleet only knows what its buoys hear: stay quiet and change course.' },
    { id: 'actions', title: 'One action a turn', target: '#dock [data-act]', text: '<b>Ram</b> what you can see, <b>Cut</b> a buoy\'s cable, <b>Flare</b> (monsters flee), <b>Shock</b> (beasts bounce off), or a clockwork <b>Decoy</b> that ripples like you. A grey button says why when you tap it. Hover or tap any piece for its card.' },
    { id: 'advice', title: 'The 💡 line', target: '#coachLine', text: 'The 💡 line suggests a useful next move, with the numbers. <b>Tap it</b> to look there. ✕ turns it off (back on from ☰). Replay this tour from ☰ or How to play. Then press <b>Orders ready</b>.' }
  ];
  const TOUR_FLEET = [
    { id: 'goal', title: 'Find the Nautilus', target: '#dock .ships', text: 'You command the alien fleet: the <b>Spire</b> and its <b>hunters</b>. Sink the hidden submarine, or hold the sea for 16 turns. You never see under the water: only what your buoys hear.' },
    { id: 'buoys', title: 'The buoys listen', target: '#sideLog, #away, #coachLine', text: 'Each turn the buoys report <b>ripples</b>: which buoys heard it, how strong (faint, moderate, strong) and roughly which way it went. <b>Monsters make exactly the same ripples.</b> Was that the sub, or the squid?' },
    { id: 'ships', title: 'Each ship: a move and one action', target: '#dock .ships', text: 'Tap a ship, then tap the sea to move it: hunters go 20, the Spire 8. Then pick one action. Everyone orders in secret; then it all happens at once.' },
    { id: 'try', title: 'Try it now', target: '#hint', wait: 'act', text: '<b>Tap the sea</b> to move the selected ship (the ring is how far it can go). The tour moves on when you do.' },
    { id: 'weapons', title: 'Salvos, charges and pings', target: '#dock .opts', text: 'A <b>salvo</b> hits what is shallow in one square ("E6!"). A <b>deep charge</b> (hunters) hits what is deep, within 25. A <b>ping</b> shows every contact exactly, but the sub hears it. A <b>probe</b> follows ripples for 4 turns. ⚖ Compare shows the trade-offs.' },
    { id: 'reckon', title: 'The reckoning', target: '#capBar, #hint', text: 'The Nautilus starts deep on the south edge. Each reading narrows where it could be. Hover or tap any square or buoy for its card: it says how likely the sub is there.' },
    { id: 'advice', title: 'The 💡 line', target: '#coachLine', text: 'The 💡 line suggests a useful next move, with the numbers ("The buoys point to E6 (31%)"). <b>Tap it</b> to look there. ✕ turns it off (back on from ☰). Then press <b>Orders ready</b>.' }
  ];

  const SDHelp = { reachPt, wake, wakeText, subStatus, fleetStatus, subChecklist, fleetChecklist, readyChecklist, ramTargets, cutPlan, intents, subIntents, fleetIntents, card, squareCard, advice, reckon, flows, away, compareSpeeds, compareActions, pingReady, TOUR, TOUR_FLEET };
  if (typeof module !== 'undefined' && module.exports) module.exports = SDHelp; else root.SDHelp = SDHelp;
})(typeof window !== 'undefined' ? window : globalThis);
