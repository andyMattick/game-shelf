/* Legions of Rome: the game explains itself. Pure functions over one seat's view (LRHelp.view), shared by the UI and
 * the tests. Nothing here changes the state, and nothing reads what the seat can't see: the bots' secret personalities,
 * the dice seed, and other Caesars' private envoys are taken out by view() (the same no-peek rule as the bots).
 * - view: the state as one Caesar sees it;
 * - advice: the "💡 what to do next" line, most useful first;
 * - intents: what each bot Caesar will likely do next turn (the engine's own bot, run on what you can see);
 * - campStatus, provStatus, tributeLine: a status line for each thing you own;
 * - buyChecklist, roadChecklist, marchChecklist, proposeChecklist, retreatChecklist: why an action is blocked, with
 *   a tick or a cross and the numbers; each agrees with LR.check (tests/explain.js);
 * - marchOptions: where a legion can go, side by side, with what each choice gives and risks;
 * - away: the "while you were away" summary of the others' turns;
 * - TOUR: the steps of the guided first game. */
(function (root) {
  'use strict';
  const LR = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.LR;
  const P = LR.P, SEA = LR.SEA, count = LR.count;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const strength = u => u.i + u.c * 1.5 + u.k * 2.2; // the bots' own rough measure of an army
  const clone = s => JSON.parse(JSON.stringify(s));
  const nm = (v, pid) => v.players[pid].name;
  const troopsOf = (v, p, pid) => count(LR.units(v, p, pid));

  // ---------- what one seat may see ----------
  // Everything on the board is public. Hidden: the bots' personalities (revealed when the war ends), the dice seed
  // (the future rolls) and envoys between two other Caesars.
  function view(st, pid) {
    const v = clone(st);
    v.seed = 0;
    if (v.phase !== 'over') for (const p of v.players) p.persona = null;
    v.offers = (v.offers || []).filter(o => o.from === pid || o.to === pid);
    // simultaneous orders: every other Caesar's secret buys, bids, orders, offers, answers and choices are taken out
    if (v.sim && v.sim.priv) for (const k of Object.keys(v.sim.priv)) if (+k !== pid) v.sim.priv[k] = { buys: [], bids: {}, orders: [], choice: null, offers: [], answers: {} };
    // the Olympics: every other Caesar's secret entry and scores are taken out (they are public once revealed)
    if (v.oly && v.oly.priv) for (const k of Object.keys(v.oly.priv)) if (+k !== pid) v.oly.priv[k] = { entry: null, s: null };
    return v;
  }

  // ---------- intents: the bots' likely next turn ----------
  // Runs the engine's own bot (LR.botAction) on the seat's view, so it plays the "balanced" Caesar: a bot's secret
  // personality may march differently. Returns [{ pid, kind: 'move'|'sail', leader, from, to, path, mode, u, foe,
  // attack, take, caesar }]. Only bots: people move when they choose.
  function intentsOf(v, q) {
    const P0 = v.players[q]; if (!P0 || P0.out || !P0.bot || v.phase !== 'play') return [];
    let s = clone(v);
    const now = s.turn === q && s.step === 'move';
    if (!now) {
      s.turn = q; s.oi = s.order.indexOf(q); s.step = 'move'; s.battles = []; s.battle = null;
      for (const l of s.leaders) if (l.pid === q) l.moved = false;
      for (const g of s.galleys) if (g.pid === q) g.moved = false;
      for (const row of s.army) { const a = row[q]; if (a) a.ti = a.tc = a.tk = 0; }
    }
    const out = [];
    for (let k = 0; k < 16; k++) {
      let a; try { a = LR.botAction(s, q); } catch (e) { break; }
      if (!a || (a.t !== 'move' && a.t !== 'sail') || LR.check(s, q, a)) break;
      if (a.t === 'sail') { const g = s.galleys[a.galley]; const from = g.sea; s = LR.apply(s, q, a); out.push({ pid: q, kind: 'sail', galley: a.galley, from, to: a.to, path: (s.fx.path || []).map(z => ({ s: z })) }); continue; }
      const L = s.leaders[a.leader], from = L.loc, u = { i: a.i | 0, c: a.c | 0, k: a.k | 0 };
      const foe = LR.presentPids(s, a.to).find(x => x !== q && count(LR.units(s, a.to, x)));
      const owner = s.own[a.to], them = foe != null ? LR.units(s, a.to, foe) : null;
      s = LR.apply(s, q, a);
      out.push({ pid: q, kind: 'move', leader: a.leader, from, to: a.to, path: s.fx.path, mode: s.fx.mode, u, caesar: L.kind === 'caesar',
        foe: foe != null ? foe : owner >= 0 && owner !== q ? owner : null, attack: foe != null, them, take: owner !== q });
    }
    return out;
  }
  function intents(v, pid) { const out = []; for (const p of v.players) if (p.id !== pid && p.bot && !p.out) out.push(...intentsOf(v, p.id)); return out; }
  // one intent in words, for the card ("Next turn (likely): …")
  function intentText(v, it, me) {
    if (it.kind === 'sail') return `sails a galley to ${SEA[it.to].name}`;
    const n = count(it.u), who = it.foe == null ? '' : it.foe === me ? 'you' : nm(v, it.foe);
    const lead = it.caesar ? 'Caesar' : 'a general';
    if (it.attack) return `⚔ attacks ${who} in ${P[it.to].name}: ${n} against ${count(it.them)}`;
    if (it.take && it.foe != null) return `takes ${P[it.to].name} from ${who} (${n ? plural(n, 'troop') : lead + ' alone'})`;
    if (it.take) return `takes ${P[it.to].name}, unclaimed (${plural(n, 'troop')})`;
    return `marches ${n ? plural(n, 'troop') : lead + ' alone'} to ${P[it.to].name}`;
  }

  // ---------- threats ----------
  // the strongest rival legion (with a leader, not at peace with you) in p or next door
  function threat(v, pid, p) {
    let best = null;
    for (const q of [p].concat(P[p].adj)) for (const o of LR.presentPids(v, q)) {
      if (o === pid || LR.atPeace(v, pid, o) || !LR.leadersAt(v, q, o).length) continue;
      const s = strength(LR.units(v, q, o)); if (!best || s > best.s) best = { s, pid: o, at: q, n: troopsOf(v, q, o) };
    }
    return best;
  }
  const defence = (v, pid, p) => strength(LR.units(v, p, pid)) + (v.fort[p] && v.own[p] === pid ? (LR.deepOn(v) ? 1.6 * LR.wallLayers(v, p).length : 2.5) : 0);
  // promotion by experience (Dec 6, 2026, corrected: counted per Caesar): "⭐ 3/5", shown by his name and in the top bar
  function vetLine(v, pid) {
    const w = LR.vetCount(v, pid), pend = (v.promo || []).some(x => x.exp && x.pid === pid) || !!(v.sim && v.sim.wait && v.sim.wait.kind === 'promote' && v.sim.wait.who.includes(pid));
    return pend ? `⭐ ${LR.VET_WINS}/${LR.VET_WINS}: promote a soldier!` : `⭐ ${w}/${LR.VET_WINS}`;
  }
  // the walls of a city, for cards and panels (deeper sieges): "🧱 3 walls (outermost last): stone wall, rampart, palisade. ..."
  function wallLine(v, p) {
    if (!v.city[p]) return null; const ls = LR.wallLayers(v, p);
    if (!LR.deepOn(v)) return v.fort[p] ? (v.fort[p] > 1 ? '🧱 stone wall (+2 defending)' : `🧱 ${LR.resOn(v) ? 'wooden wall' : 'walls'} (+1 defending)`) : null;
    return ls.length ? `🧱 ${plural(ls.length, 'wall')} (outermost last): ${LR.wallText(ls)}. Only catapults break them: one die an exchange, ${LR.batterNeed(ls[ls.length - 1].m, 1, 0)}+ with one catapult for the outer ${LR.WALL_NAME[ls[ls.length - 1].m] || 'wall'}, one hit breaks it.` : '🧱 no walls';
  }

  // Dec 7, 2026: a general's stars and wins ("General Agrippa ★★★☆☆, 1 of 3 wins to level 4"), an army's turns away, a
  // siege's rations
  function genLine(v, l) {
    if (!l || l.kind !== 'general') return l && l.kind === 'caesar' ? 'Caesar' : '';
    const lv = LR.lvOf(l), nm2 = 'General ' + LR.genName(v, l);
    return LR.isHero(l) ? `🦸 ${nm2} ${LR.stars(lv)} hero: alone he fights as 2 infantry; if beaten he is taken prisoner (worth about twice a general)` : `${nm2} ${LR.stars(lv)} level ${lv}, ${l.xw | 0} of ${LR.lvNeed(lv)} win${LR.lvNeed(lv) > 1 ? 's' : ''} to level ${lv + 1}${lv >= 4 ? ' · one reroll a battle' : ''}${lv >= 3 ? ' · +1 first roll' : ''} · keeps his level and wins when armies join`;
  }
  function awayLine(v, p, pid) {
    const a = LR.awayOf(v, p, pid); if (!a.far) return null;
    return a.turns >= LR.DESERT_AFTER ? `🚶 ${plural(a.turns, 'turn')} far from your cities (more than ${a.range} provinces): ${plural(a.next, 'die', 'dice')} for deserters at the end of the next turn away` : `🚶 ${plural(a.turns, 'turn')} far from your cities (more than ${a.range} provinces); from the ${LR.DESERT_AFTER + 1}th, men desert`;
  }
  function rationsLine(v, p) {
    const sg = LR.siegeOf(v, p); if (!sg) return null; const n = LR.siegeTurn(v, sg), d = LR.rationDice(v, sg);
    return d ? `🍞 Short rations: siege turn ${n}, the defenders roll ${plural(d, 'die', 'dice')} (each 6 loses a unit)` : `⛏️ Siege turn ${n}: short rations from turn ${LR.RATIONS_FROM}`;
  }

  // ---------- status lines ----------
  function tributeLine(v, pid) {
    const pl = v.players[pid]; let prov = 0, val = 0, cities = 0;
    for (let p = 0; p < P.length; p++) if (v.own[p] === pid) { prov++; val += P[p].value; if (v.city[p]) cities++; }
    const total = val + cities * LR.CITY_TRIB, home = LR.ownsHome(v, pid), oath = LR.oathbreaker(v, pid);
    const parts = `${plural(prov, 'province')} ${val}${cities ? ` + ${plural(cities, 'city', 'cities')} ${cities * LR.CITY_TRIB}` : ''}`;
    const text = !home ? `🪙 no tribute: ${P[pl.home].name}, your home, is lost (${parts})` : oath ? `🪙 +${Math.floor(total / 2)} a turn (halved: oathbreaker): ${parts}` : `🪙 +${total} a turn: ${parts}`;
    return { total, prov, val, cities, paid: !home ? 0 : oath ? Math.floor(total / 2) : total, text };
  }
  function provStatus(v, pid, p) {
    const w = v.weather && v.weather.land[p];
    const bits = [`🪙 +${P[p].value + (v.city[p] ? LR.CITY_TRIB : 0)} tribute`];
    if (v.city[p]) bits.push(v.fort[p] ? (LR.deepOn(v) ? `walled city (${plural(LR.wallLayers(v, p).length, 'wall')})` : 'walled city (+1 defending)') : `city (+${LR.CITY_TRIB})`);
    if (p === v.players[pid].home) bits.push('your home');
    if (w) bits.push({ snow: '❄️ snow', mud: '🌧️ mud', sand: '🌪️ sandstorm' }[w]);
    return bits.join(' · ');
  }
  // { level: 'ok'|'warn'|'danger', text } for a camp of yours (a province with your troops or leaders)
  function campStatus(v, pid, p) {
    const ls = LR.leadersAt(v, p, pid), u = LR.units(v, p, pid), n = count(u); if (!ls.length && !n) return null;
    const pool = count(LR.pool(v, p, pid)), caesar = ls.some(l => l.kind === 'caesar');
    const t = threat(v, pid, p), weak = t && t.s > defence(v, pid, p);
    if (n && LR.unled(v, p, pid)) return { level: 'danger', text: `⚠ ${plural(n, 'troop')}, no leader: they can't march and fight at −1` };
    if (caesar && weak) return { level: 'danger', text: `⚠ your Caesar is here: ${nm(v, t.pid)}'s ${t.n} ${t.at === p ? 'are here' : 'are next door'}, you have ${n}` };
    const led = ls.filter(l => count(l.u || {})), bits = [];
    bits.push(led.length ? `🪖 ${plural(led.length, 'legion')} (${led.map(l => count(l.u)).join('+')})` : `🪖 ${plural(ls.length, 'leader')}`);
    if (pool) bits.push(`${pool} unattached`);
    if (LR.regiment(u)) bits.push('regiment +1');
    if (weak) return { level: 'warn', text: bits.join(' · ') + ` · ⚠ ${nm(v, t.pid)}'s ${t.n} next door` };
    return { level: 'ok', text: bits.join(' · ') };
  }

  // ---------- checklists: why an action is blocked ----------
  // each returns { items: [{ ok, key, text }], ok, first, missing } and agrees with LR.check
  function done(items) { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; }
  function maker() { const items = []; const add = (key, ok, yes, no) => items.push({ key, ok: !!ok, text: ok ? '✓ ' + yes : '✗ ' + (no == null ? yes : no) }); return { items, add }; }
  function turnItems(add, v, pid, steps, stepText) {
    add('play', v.phase === 'play', 'the war is on', 'the war is over');
    add('turn', v.turn === pid, 'your turn', `it is ${nm(v, v.turn)}'s turn`);
    add('step', steps.includes(v.step), stepText[0], stepText[1]);
  }
  const ITEM_NAME = { i: 'infantry', c: 'cavalry', k: 'a catapult', galley: 'a galley', city: 'a city', fort: 'walls', fortR: 'a rampart', fortS: 'a stone wall', worker: 'a worker', mine: 'a mine', hero: 'a hero' };
  // at: the province (city, walls) or sea (galley) it goes to; leave it out for the shop button (any place will do)
  // use: the most wood and stone the buyer will spend (resources on; default: all of it, as the shop sends)
  function buyChecklist(v, pid, item, at, use) {
    const { items, add } = maker(), pl = v.players[pid], home = pl.home, RO = LR.resOn(v);
    turnItems(add, v, pid, ['buy'], ['buying time', 'you buy after marching, battles and tribute']);
    add('home', LR.ownsHome(v, pid), `you hold ${P[home].name}, your home`, `${P[home].name}, your home, is lost: win it back to buy`);
    const cost = RO ? LR.resUse(v, pid, { item, at, wood: use ? use.wood : 99, stone: use ? use.stone : 99 }).cost : LR.price(v, item); add('gold', pl.gold >= cost, `${pl.gold} of ${cost} talents`);
    if (RO && item === 'mine') {
      const sites = P.filter(p => v.own[p.id] === pid && v.res.land[p.id] && !v.res.mines[p.id]);
      if (at == null) add('site', sites.length, `${plural(sites.length, 'wood or stone province')} of yours without a mine`, 'no wood or stone land of yours without a mine: take some (the log and stone icons on the map)');
      else { add('hold', v.own[at] === pid, `you hold ${P[at].name}`, `${P[at].name} isn't yours`); add('site', !!v.res.land[at], `${P[at].name} has ${v.res.land[at] || 'no wood or stone'}`, `${P[at].name} has no wood or stone`); add('new', !v.res.mines[at], 'no mine there yet', 'there is a mine already'); }
    }
    if ((item === 'i' || item === 'c' || item === 'k') && at != null && at !== home) { const why = LR.recruitCheck(v, pid, at); add('muster', !why, `new troops can muster in ${P[at] ? P[at].name : 'that city'}`, why || ''); } // buyAnyCity (Dec 7, 2026)
    else if (item === 'i' || item === 'c' || item === 'k') { const foe = !LR.besieged(v, home) && LR.presentPids(v, home).some(q => q !== pid && !LR.atPeace(v, pid, q) && count(LR.units(v, home, q))); add('muster', !foe, `no enemy troops in ${P[home].name}`, `enemy troops stand in ${P[home].name}: no recruits can muster there`); }
    if (item === 'gen' || item === 'hero') { const n = LR.genCount(v, pid); add('cap', n < LR.GEN_CAP, `${n} of at most ${LR.GEN_CAP} generals`, `you have ${LR.GEN_CAP} generals, the most allowed`); }
    const mineNoCity = P.filter(p => v.own[p.id] === pid && !v.city[p.id]), mineOpen = P.filter(p => v.own[p.id] === pid && v.city[p.id] && !v.fort[p.id]);
    if (item === 'galley') {
      const coast = [...new Set([home].concat(LR.recruitCities(v, pid)))].filter(p => v.own[p] === pid || p === home); // buyAnyCity: any coastal city of yours
      const near = z => coast.some(p => P[p].seas.includes(z));
      if (at == null) { const free = [...new Set(coast.flatMap(p => P[p].seas))].filter(z => !LR.galleysAt(v, z).some(g => g.pid !== pid)); add('sea', free.length, `${plural(free.length, 'sea')} next to your cities to launch into`, `enemy galleys hold every sea next to your cities`); }
      else { add('near', near(at), `${SEA[at].name} is next to a city of yours`, `galleys launch into a sea next to one of your cities`); if (near(at)) add('sea', !LR.galleysAt(v, at).some(g => g.pid !== pid), 'no enemy galleys there', `enemy galleys hold ${SEA[at].name}`); }
    } else if (item === 'city') {
      if (at == null) add('site', mineNoCity.length, `${plural(mineNoCity.length, 'province')} of yours without a city`, 'every province of yours has a city');
      else { add('hold', v.own[at] === pid, `you hold ${P[at].name}`, `${P[at].name} isn't yours`); add('site', !v.city[at], `${P[at].name} has no city yet`, `${P[at].name} has a city already`); }
    } else if ((item === 'fort' || item === 'fortS' || item === 'fortR') && LR.deepOn(v)) { // deeper sieges (Dec 6, 2026): one more wall, up to 3, never under siege
      if (item !== 'fort') add('res', RO, 'Resources is on', `${item === 'fortR' ? 'ramparts' : 'stone walls'} need the Resources option`);
      const open3 = P.filter(p => !LR.wallBuyCheck(v, pid, p.id));
      if (at == null) add('site', open3.length, `${plural(open3.length, 'city', 'cities')} of yours with room for a wall`, `every city of yours has ${LR.WALL_MAX} walls or is under siege`);
      else { const n = LR.wallLayers(v, at).length; add('hold', v.own[at] === pid, `you hold ${P[at].name}`, `${P[at].name} isn't yours`); add('city', !!v.city[at], `${P[at].name} has a city`, `${P[at].name} has no city to wall`); add('site', n < LR.WALL_MAX, `${P[at].name} has ${n} of ${LR.WALL_MAX} walls`, `${P[at].name} has ${LR.WALL_MAX} walls, the most`); add('siege', !LR.besieged(v, at), `${P[at].name} is not under siege`, `${P[at].name} is under siege: no building walls until it is lifted`); }
    } else if (item === 'fortS') { // a stone wall: around a city of yours with no wall or a wooden one (Resources on)
      const open2 = P.filter(p => v.own[p.id] === pid && v.city[p.id] && (v.fort[p.id] | 0) < 2);
      add('res', RO, 'Resources is on', 'stone walls need the Resources option');
      if (at == null) add('site', open2.length, `${plural(open2.length, 'city', 'cities')} of yours without a stone wall`, 'every city of yours has a stone wall');
      else { add('hold', v.own[at] === pid, `you hold ${P[at].name}`, `${P[at].name} isn't yours`); add('city', !!v.city[at], `${P[at].name} has a city`, `${P[at].name} has no city to wall`); add('site', (v.fort[at] | 0) < 2, v.fort[at] ? `${P[at].name} has a wooden wall to build over` : `${P[at].name} has no walls yet`, `${P[at].name} has a stone wall already`); }
    } else if (item === 'fort') {
      if (at == null) add('site', mineOpen.length, `${plural(mineOpen.length, 'city', 'cities')} of yours without walls`, 'no city of yours is without walls');
      else { add('hold', v.own[at] === pid, `you hold ${P[at].name}`, `${P[at].name} isn't yours`); add('city', !!v.city[at], `${P[at].name} has a city`, `${P[at].name} has no city to wall`); add('site', !v.fort[at], `${P[at].name} has no walls yet`, `${P[at].name} is walled already`); }
    }
    return done(items);
  }
  // a road from a to b; without a and b: can any road be laid? (the shop button)
  const isRoad = (v, a, b, pid) => v.roads.some(r => r.pid === pid && ((r.a === a && r.b === b) || (r.a === b && r.b === a)));
  function roadChecklist(v, pid, a, b) {
    const { items, add } = maker();
    turnItems(add, v, pid, ['buy'], ['buying time', 'roads are laid when you buy']);
    if (a == null) {
      const pairs = []; for (const p of P) if (v.own[p.id] === pid && v.city[p.id]) for (const q of p.adj) if (q > p.id && v.own[q] === pid && v.city[q] && !isRoad(v, p.id, q, pid)) pairs.push([p.id, q]);
      add('pair', pairs.length, `${plural(pairs.length, 'pair')} of neighbouring cities without a road`, 'a road joins two neighbouring cities of yours: you have none without one');
      return done(items);
    }
    add('adj', !!P[a] && !!P[b] && P[a].adj.includes(b), `${P[a].name} and ${P[b].name} are neighbours`, 'a road joins two neighbouring provinces');
    add('hold', v.own[a] === pid && v.own[b] === pid, 'you hold both', 'you must hold both ends');
    add('city', !!v.city[a] && !!v.city[b], 'both have a city', 'both ends need a city');
    add('new', !isRoad(v, a, b, pid), 'no road there yet', 'there is a road already');
    return done(items);
  }
  // a march: { leader, i, c, k, to } (leave out i, c and k for the leader's own army)
  function marchChecklist(v, pid, a) {
    const { items, add } = maker(), L = v.leaders[a.leader];
    turnItems(add, v, pid, ['move'], ['marching time', 'marching is over for this turn']);
    add('leader', L && L.pid === pid && L.alive, 'a leader of yours', 'pick one of your leaders');
    if (!(L && L.pid === pid && L.alive)) return done(items);
    add('fresh', !L.moved, `${L.kind === 'caesar' ? 'Caesar' : 'the general'} hasn't marched yet`, `${L.kind === 'caesar' ? 'Caesar' : 'that general'} already marched this turn`);
    const u = a.i == null && a.c == null && a.k == null ? Object.assign({ i: 0, c: 0, k: 0 }, L.u) : { i: a.i | 0, c: a.c | 0, k: a.k | 0 }, f = LR.fresh(v, L.loc, pid);
    const free = u.i >= 0 && u.c >= 0 && u.k >= 0 && u.i <= f.i && u.c <= f.c && u.k <= f.k;
    add('troops', free, `${plural(count(u), 'troop')} free to march`, `only ${LR.desc(f)} in ${P[L.loc].name} can march this turn`);
    add('legion', count(u) <= LR.LEGION, `${count(u)} of ${LR.LEGION} in his legion`, `${count(u)} of ${LR.LEGION}: one leader leads ${LR.LEGION} at most`);
    if (!(L.moved || v.step !== 'move' || v.turn !== pid)) {
      const r = LR.reach(v, L.id, u), to = a.to, slow = u.i > 0 || u.k > 0;
      let why = `${P[to] ? P[to].name : 'there'} is out of reach: ${slow ? 'infantry and catapults march 1 province' : 'cavalry alone and lone leaders march 2'}, roads and galleys go further`;
      if (P[to] && !count(u) && (LR.enemyHere(v, to, pid) || (v.own[to] !== pid && v.own[to] !== -1))) why = 'a leader alone can\'t enter enemy land or armies: give him troops';
      else if (LR.rough(v, L.loc) && P[to] && !P[L.loc].adj.includes(to)) why = `${LR.WEATHER[v.weather.land[L.loc]].toLowerCase()} in ${P[L.loc].name}: a march that starts there goes 1 province`;
      add('reach', r.has(to), `${P[to] ? P[to].name : 'there'} is in reach`, why);
    }
    return done(items);
  }
  function proposeChecklist(v, pid, to, years) {
    const { items, add } = maker(), T = v.players[to];
    add('play', v.phase === 'play', 'the war is on', 'the war is over');
    // on your turn while you march or buy; while you wait, to anyone but the Caesar on turn (engine: check, envoyOut)
    const mineT = v.turn === pid, waitOk = !mineT && !!v.players[pid] && !v.players[pid].out;
    if (mineT) add('step', v.step === 'move' || v.step === 'buy', 'envoys travel while you march or buy', 'envoys travel while you march or buy, not in battle');
    else add('turn', waitOk && to !== v.turn, 'envoys can go while you wait', waitOk ? `envoys reach ${nm(v, v.turn)} after their turn` : 'you are out of the war');
    add('rival', !!T && !T.out && to !== pid, 'a rival Caesar still in the war', 'pick a rival Caesar');
    if (!T || T.out || to === pid) return done(items);
    add('oath', !LR.oathbreaker(v, pid), 'you are not an oathbreaker', `nobody signs with an oathbreaker (until round ${v.oath[pid]})`);
    add('peace', !LR.atPeace(v, pid, to), `at war with ${T.name}`, `already at peace with ${T.name}`);
    add('offer', !(v.offers || []).some(o => (o.from === pid && o.to === to) || (o.from === to && o.to === pid)), 'no offer waiting', 'an offer is already waiting');
    add('years', (years || 1) === 1 || years === 2, 'peace for one year or two');
    add('envoy', !(v.envoy && v.envoy[pid + ':' + to] === v.round), 'no envoys there yet this round', 'your envoys already went there this round');
    return done(items);
  }
  // fall back from the battle: to a province, or (no to) anywhere (the Retreat button)
  function retreatChecklist(v, pid, to) {
    const { items, add } = maker(), b = v.battle;
    turnItems(add, v, pid, ['battle'], ['a battle is on', 'there is no battle now']);
    add('land', !!b && !b.sea, 'a land battle', b ? 'galleys at sea fight to the end' : 'no battle');
    if (!b || b.sea) return done(items);
    add('fired', !!b.fired, `${plural(b.rounds, 'round')} fought`, 'fight at least one round first');
    const list = LR.retreatTo(v);
    if (to == null) add('where', list.length, `${plural(list.length, 'province')} of yours next door to fall back to`, 'no province of yours next door is free of enemies');
    else add('where', list.includes(to), `${P[to].name} is yours, next door and free of enemies`, 'fall back only to a province you hold next door, with no enemies');
    return done(items);
  }

  // ---------- real choices: where a legion can go ----------
  // [{ to, mode, kind: 'attack'|'take'|'claim'|'move'|'breach', text, mine, theirs, value }] best first
  function marchOptions(v, pid, lid, u) {
    const L = v.leaders[lid]; if (!L) return [];
    const out = [], n = count(u), sMine = strength(u);
    for (const [to, r] of LR.reach(v, lid, u)) {
      const foe = LR.presentPids(v, to).find(x => x !== pid && count(LR.units(v, to, x))), owner = v.own[to];
      const breach = LR.breachOf(v, pid, { t: 'move', to }), how = r.mode === 'sea' ? ' by sea' : r.mode === 'road' ? ' by road' : '';
      const value = P[to].value + (v.city[to] ? LR.CITY_TRIB : 0), here = troopsOf(v, to, pid);
      let o;
      if (foe != null) {
        const them = LR.units(v, to, foe), walls = v.fort[to] && owner === foe, sT = strength(them) + (walls ? 2.5 : 0), sM = sMine + strength(LR.units(v, to, pid));
        const odds = sM >= sT * 1.5 + 0.5 ? 'good odds' : sM >= sT ? 'even odds' : 'long odds';
        o = { kind: 'attack', text: `⚔ ${P[to].name}${how}: ${n + here} against ${nm(v, foe)}'s ${count(them)}${walls ? ' behind walls' : ''}, ${odds}`, rank: (sM >= sT * 1.5 + 0.5 ? 300 : sM >= sT ? 150 : 0) + value };
      } else if (owner >= 0 && owner !== pid) o = { kind: 'take', text: `🏴 ${P[to].name}${how}: ${nm(v, owner)}'s, unguarded, +${value} tribute`, rank: 200 + value };
      else if (owner === -1) o = { kind: 'claim', text: `🏴 ${P[to].name}${how}: unclaimed, +${value} tribute`, rank: 180 + value };
      else o = { kind: 'move', text: `➜ ${P[to].name}${how}: yours${v.city[to] ? ', a city' : ''}`, rank: 10 + (P[to].adj.some(q => v.own[q] !== pid) ? 5 : 0) };
      if (breach != null) { o.kind = 'breach'; o.text = `🗡 ${P[to].name}: breaks your treaty with ${nm(v, breach)}`; o.rank = -50; }
      if (LR.rough(v, to)) o.text += ` (${LR.WEATHER[v.weather.land[to]].toLowerCase()}: the march stops)`;
      if (!n && (o.kind === 'claim' || o.kind === 'move')) o.text = o.text.replace(/, \+\d+ tribute$/, ': a leader alone can\'t take land');
      out.push(Object.assign({ to, mode: r.mode, value }, o));
    }
    return out.sort((a, b) => b.rank - a.rank);
  }

  // ---------- what to do next ----------
  // [{ pri, k, text, prov?, sea?, tab? }] most useful first; opts.intents: the bots' likely moves (intents(v, pid))
  function advice(v, pid, opts) {
    const out = [], me = v.players[pid]; if (!me || me.out || v.phase !== 'play') return out;
    if (v.oly) return olyAdvice(v, pid); // the Olympics: the one thing to do now
    if (v.opts && v.opts.simul) return simAdvice(v, pid);
    const add = (pri, k, text, extra) => out.push(Object.assign({ pri, k, text }, extra || {}));
    const its = (opts && opts.intents) || [], myTurn = v.turn === pid, home = me.home;
    const caesar = LR.caesarOf(v, pid);
    // simultaneous orders, the diplomacy round (it opens the round since Dec 5, 2026): the seat's projection reads like
    // its own march, but the thing to do now is write offers, so say that and nothing about marching yet
    if (v.simProj === 'sdiplo') {
      tableAdvice(v, pid, add);
      const held = v.leaders.find(l => !l.alive && l.pid === pid && l.held != null && !v.players[l.held].out);
      if (held) add(60, 'ransom', `${nm(v, held.held)} holds ${LR.isHero(held) ? 'your 🦸 hero ' : ''}General ${LR.genName(v, held)}: offer a ransom in 🕊️ Diplomacy${LR.isHero(held) ? ' (a hero is worth about twice a general)' : ''}`, { tab: 'diplomacy' });
      add(20, 'offers', 'Diplomacy comes first: write offers in secret (peace, ransoms, buying a general, siege terms), then ✓ Done. All are delivered at once, before anyone buys or bids', { tab: 'diplomacy' });
      return sortA(out);
    }
    // envoys waiting for your answer
    const off = (v.offers || []).find(o => o.to === pid);
    if (off) add(97, 'offer', `${offerWords(v, off)}: tap to answer the envoys`, { tab: 'offer' });
    // the bots' likely next moves against you
    let worst = null;
    for (const it of its) {
      if (it.kind !== 'move' || it.foe !== pid) continue;
      const myN = troopsOf(v, it.to, pid), cz = caesar && caesar.loc === it.to, hm = it.to === home;
      const pri = it.attack ? (cz ? 96 : hm ? 94 : 70) : hm ? 90 : 45 + P[it.to].value;
      if (!worst || pri > worst.pri) worst = { pri, it, myN, cz, hm };
    }
    if (worst) {
      const { it, myN, cz, hm } = worst, who = nm(v, it.pid), n = count(it.u);
      const fix = myTurn && v.step === 'move' ? (cz && !hm ? 'march Caesar away or bring troops' : 'bring troops') : myTurn && v.step === 'buy' ? (hm ? 'buy troops or walls' : v.city[it.to] && !v.fort[it.to] ? 'walls help' : 'your next march can win it back') : 'get ready';
      const text = it.attack ? `⚠ ${who} will likely attack ${cz ? 'your Caesar in ' : ''}${P[it.to].name} next turn: ${n} against your ${myN}. ${fix[0].toUpperCase() + fix.slice(1)}` : `⚠ ${who} will likely take ${P[it.to].name}${hm ? ', your home,' : ''} next turn (+${P[it.to].value} tribute for them)`;
      add(worst.pri, 'threat', text, { prov: it.to });
    }
    tableAdvice(v, pid, add);
    vetAdvice(v, pid, add); // promotion by experience (Dec 6, 2026)
    if (!myTurn) {
      add(10, 'wait', `${nm(v, v.turn)} is ${v.step === 'buy' ? 'spending the treasury' : v.step === 'battle' ? 'in battle' : 'marching'}. While you wait, plan your marches, muster or send envoys`, { tab: 'plan' });
      return sortA(out);
    }
    if (!LR.ownsHome(v, pid)) add(93, 'home', `You lost ${P[home].name}: no tribute and no buying until you win it back`, { prov: home });
    if (v.step === 'battle') { resAdvice(v, pid, add);
      const b = v.battle;
      if (b && b.att === pid) {
        if (b.sea) add(90, 'battle', `Sea battle in ${SEA[b.at].name}: ${LR.galleysAt(v, b.at, pid).length} galleys against ${LR.galleysAt(v, b.at, b.def).length}. Galleys hit on a 3+`);
        else {
          const mine = LR.units(v, b.at, pid), them = LR.units(v, b.at, b.def), adv = LR.advantage(v, b);
          const edge = adv.att ? `, you roll +${adv.att}` : adv.def ? `, they roll +${adv.def}` : '';
          if (b.relief) add(92, 'battle', `🛡️ Relief attack at ${P[b.at].name}: the besiegers fire first, then your column of ${count(LR.reliefOf(v, b.at, pid))}; the garrison is sealed in and doesn't fight. Win and the siege is lifted`, { prov: b.at }); // reliefAttack
          else if (b.siege && LR.wallsUp(v, b.at)) { const k = LR.siegeCats(v, b), n = LR.wallLayers(v, b.at).length; add(91, 'battle', `Siege of ${P[b.at].name}: ${plural(n, 'wall')}. Only catapults break them; its ${count(them)} fire each exchange. ${k ? (b.fired ? 'Storm, dig in or retreat' : 'Fight one exchange') : 'No catapults: dig in or retreat'}`, { prov: b.at }); } // deeper sieges
          else if (b.siege) add(91, 'battle', `Siege of ${P[b.at].name}: its ${count(them)} defenders fire first, then your ${count(mine)}${edge}. ${b.fired ? 'Storm it, dig in (the siege goes on next turn) or retreat (they fire as you go)' : 'Fight one exchange, then choose: storm, dig in or retreat'}`, { prov: b.at });
          else add(90, 'battle', `Battle for ${P[b.at].name}: your ${count(mine)} against ${nm(v, b.def)}'s ${count(them)}${edge}. ${b.fired && LR.retreatTo(v).length && strength(mine) < strength(them) ? 'Losing? Retreat saves your leaders' : 'Fight a round, or to the end'}`, { prov: b.at });
        }
      }
      return sortA(out);
    }
    if (v.step === 'move') {
      // sealedCity: a city of mine under a dug-in siege: only a relief attack helps (the besiegers fire first)
      { const sg = (LR.siegeList(v) || []).find(x => v.own[x.at] === pid); if (sg) add(86, 'sealed', `⛏️ ${P[sg.at].name} is sealed: its mine stops and no troops can join the defenders. March troops in to attack the besiegers (they fire first)${LR.siegeTurn(v, sg) >= LR.RATIONS_FROM - 1 ? `, or offer 🏳️ siege terms in 🕊️ Diplomacy: 🍞 short rations ${LR.rationDice(v, sg) ? 'are on' : 'start next turn'}` : ', or offer 🏳️ siege terms in 🕊️ Diplomacy'}`, { prov: sg.at, tab: 'diplomacy' }); }
      dec7Advice(v, pid, add);
      // your Caesar in danger (what you can see on the board)
      if (caesar && !(worst && worst.cz)) { const t = threat(v, pid, caesar.loc); if (t && t.s > defence(v, pid, caesar.loc) && t.at !== caesar.loc) add(88, 'caesar', `Your Caesar in ${P[caesar.loc].name} has ${troopsOf(v, caesar.loc, pid)} troops; ${nm(v, t.pid)}'s ${t.n} are next door. Keep him safe`, { prov: caesar.loc }); }
      // troops with no leader
      for (let p = 0; p < P.length; p++) { const n = troopsOf(v, p, pid); if (n && LR.unled(v, p, pid)) { add(72, 'unled', `${plural(n, 'troop')} in ${P[p].name} have no leader: they can't march and fight at −1. Send a general`, { prov: p }); break; } }
      // attacks with good odds, and land to take, for each leader still to march
      let bestAtk = null, bestTake = null;
      const ready = v.leaders.filter(l => l.alive && l.pid === pid && !l.moved);
      for (const L of ready) {
        const u = legionOf(v, L); if (!count(u)) continue;
        if (L.kind === 'caesar' && v.leaders.some(l => l.alive && l.pid === pid && l.kind === 'general' && l.loc === L.loc && !l.moved)) continue; // let a general lead it out
        for (const o of marchOptions(v, pid, L.id, u)) {
          if (o.kind === 'attack' && o.rank >= 300 && (!bestAtk || o.rank > bestAtk.o.rank)) bestAtk = { o, L };
          if ((o.kind === 'take' || o.kind === 'claim') && (!bestTake || o.rank > bestTake.o.rank)) bestTake = { o, L };
        }
      }
      const lead = L => L.kind === 'caesar' ? 'Caesar' : (LR.genName ? 'General ' + LR.genName(v, L) : 'a general');
      if (bestAtk) { const { o, L } = bestAtk, them = LR.presentPids(v, o.to).find(x => x !== pid); add(78 + Math.min(10, o.value), 'attack', `Attack ${P[o.to].name}: ${lead(L)} in ${P[L.loc].name} leads ${count(legionOf(v, L))} against ${nm(v, them)}'s ${troopsOf(v, o.to, them)}`, { prov: L.loc, target: o.to }); }
      if (bestTake) { const { o, L } = bestTake; add(60 + Math.min(10, o.value), 'take', `Take ${P[o.to].name} (+${o.value} tribute): ${lead(L)} in ${P[L.loc].name} can march there with ${plural(count(legionOf(v, L)), 'troop')}`, { prov: L.loc, target: o.to }); }
      // troops waiting for a leader at a camp with an idle general
      for (let p = 0; p < P.length; p++) {
        const pool = count(LR.pool(v, p, pid)), gen = LR.leadersAt(v, p, pid).find(l => !l.moved && l.kind === 'general' && count(l.u || {}) < LR.LEGION);
        if (pool >= 2 && gen && LR.leadersAt(v, p, pid).some(l => count(l.u || {}))) { add(52, 'muster', `${pool} troops in ${P[p].name} wait for a leader: tap the 🪧 signpost to muster them to a general`, { prov: p, tab: 'muster' }); break; }
      }
      resAdvice(v, pid, add);
      const gal = v.galleys.filter(g => g.alive && g.pid === pid && !g.moved).length;
      if (v.simProj) add(5, 'end', `Done giving orders? Tap ✓ Done: every march moves at once when everyone is in${gal ? `. ${plural(gal, 'galley')} can still get orders` : ''}`, { tab: 'end' });
      else add(5, 'end', `Done marching? Then battles, tribute (+${tributeLine(v, pid).paid}) and buying${gal ? `. ${plural(gal, 'galley')} can still sail` : ''}`, { tab: 'end' });
      return sortA(out);
    }
    if (v.step === 'buy') {
      const gold = me.gold, pr = k => (LR.resOn(v) && LR.RES_ITEMS[k] ? LR.resBest(v, pid, k, 1).cost : LR.price(v, k)), can = (item, at) => buyChecklist(v, pid, item, at).ok;
      const hT = threat(v, pid, home);
      if (hT && hT.s > defence(v, pid, home) && can('i')) add(84, 'troops', `${nm(v, hT.pid)}'s ${hT.n} are next to ${P[home].name}, you have ${troopsOf(v, home, pid)} there: buy infantry (${pr('i')} each)`, { prov: home, tab: 'i' });
      const deepW = LR.deepOn(v), open = P.filter(p => v.own[p.id] === pid && v.city[p.id] && (deepW ? LR.wallLayers(v, p.id).length < LR.WALL_MAX : !v.fort[p.id])).map(p => ({ p, t: threat(v, pid, p.id) })).filter(x => x.t && x.t.s > 0).sort((a, b) => b.t.s - a.t.s || LR.wallLayers(v, a.p.id).length - LR.wallLayers(v, b.p.id).length)[0];
      if (open && can('fort', open.p.id)) add(80, 'fort', `Wall ${open.p.name} (${pr('fort')} talents): ${nm(v, open.t.pid)}'s ${open.t.n} are close. ${deepW ? `${plural(LR.wallLayers(v, open.p.id).length, 'wall')} now; only catapults break them` : LR.resOn(v) ? 'A wooden wall gives its defenders +1, a stone wall +2' : 'Walls give its defenders +1'}`, { prov: open.p.id, tab: 'fort' });
      const gensHome = LR.leadersAt(v, home, pid).filter(l => l.kind === 'general').length, atHome = troopsOf(v, home, pid);
      if (gensHome && atHome < 3 && can('i')) add(64, 'troops', `${plural(gensHome, 'general')} in ${P[home].name} ${gensHome === 1 ? 'has' : 'have'} ${atHome ? `only ${plural(atHome, 'troop')}` : 'no troops'} to lead: buy infantry (${pr('i')} each)`, { prov: home, tab: 'i' });
      const pairs = []; for (const p of P) if (v.own[p.id] === pid && v.city[p.id]) for (const q of p.adj) if (q > p.id && roadChecklist(v, pid, p.id, q).ok) pairs.push([p.id, q]);
      if (pairs.length) add(58, 'road', `Pave a free road from ${P[pairs[0][0]].name} to ${P[pairs[0][1]].name}: ${v.opts.years ? `+${plural(LR.VP.road, 'point')}${pairs.length > 1 ? ` each (${pairs.length} to pave)` : ''}, and ` : ''}legions march any distance on your roads`, { prov: pairs[0][0], tab: 'road' });
      if (v.opts.years && LR.roundsLeft(v) < 4) { // the last year: what still gains points, best first, roads included; never something that nets nothing
        const w = worth(v, pid).filter(x => x.net > 0), rn = roundsNow(v), later = rn && rn.last ? afterMe(v, pid) : [];
        const tail = later.length ? `. ${later.length > 2 ? later.length + ' rivals' : later.map(q => nm(v, q).replace(/^Caesar\s+/, '')).join(' and ')} still ${later.length === 1 ? 'moves' : 'move'} after you` : '';
        // one line on a phone: the best thing first, a second and who still moves only while it stays short (130 on the board)
        const fit = (t, more) => (boardNames(t + more).length <= 128 ? t + more : t);
        if (w.length) add(79, 'points', fit(fit(`Last year of the war: ${w[0].text}`, w[1] ? `, then ${w[1].text}` : ''), tail), { tab: w[0].k, prov: w[0].prov, worth: w[0].k });
        else add(62, 'points', fit(`Last year of the war: nothing here gains points, so keep your talents (${LR.VP.gold} are 1 point)`, tail), { tab: 'score' });
      }
      const site = P.filter(p => v.own[p.id] === pid && !v.city[p.id]).map(p => ({ p, t: threat(v, pid, p.id) })).filter(x => !x.t || x.t.s < defence(v, pid, x.p.id)).sort((a, b) => b.p.value - a.p.value)[0];
      if (site && can('city', site.p.id) && gold >= pr('city') + pr('i')) add(50, 'city', `Found a city in ${site.p.name} (${pr('city')} talents): +${LR.CITY_TRIB} tribute a turn, paid back in ${Math.ceil(pr('city') / LR.CITY_TRIB)} turns`, { prov: site.p.id, tab: 'city' });
      if (!v.opts.noInflation && v.inflation === 1 && me.income >= LR.INFL_AT[0] - 15 && me.income < LR.INFL_AT[0]) add(30, 'inflation', `Your tribute is ${me.income}: at ${LR.INFL_AT[0]}, every price doubles for everyone`);
      if (can('i') && !out.some(a => a.k === 'troops')) add(20, 'buy', `Spend ${gold} talents: infantry ${pr('i')}, cavalry ${pr('c')}, catapult ${pr('k')}. New troops muster in ${P[home].name} or any city of yours (pick it in the shop)`, { tab: 'i' });
      // troops with no leader: promotions now come only from battles they win, so a general must be bought or sent
      const stuck = P.filter(p => count(LR.units(v, p.id, pid)) >= 2 && !LR.leadersAt(v, p.id, pid).length && !(v.fort[p.id] && v.own[p.id] === pid))[0];
      if (stuck) add(46, 'leaderless', `${plural(troopsOf(v, stuck.id, pid), 'troop')} in ${stuck.name} have no leader: send a general, or buy one at home (${pr('gen')} talents). Promotions come only from battles you win`, { prov: stuck.id, tab: 'gen' });
      resAdvice(v, pid, add);
      if (v.simProj) add(5, 'end', `Done buying? Tap ✓ Done: what you bought is placed when everyone is done (${gold} talents left)`, { tab: 'end' });
      else add(5, 'end', `Done buying? End turn ▸ (you keep ${gold} talents)`, { tab: 'end' });
    }
    return sortA(out);
  }
  const sortA = a => a.sort((x, y) => y.pri - x.pri);
  // an offer waiting for your answer, named for what it is (Dec 25, 2026: a ransom read "offers peace for undefined years")
  function offerWords(v, o) {
    const who = nm(v, o.from), gen = () => { const L = v.leaders[o.leader]; return L ? 'General ' + LR.genName(v, L) : 'a general'; };
    if (o.kind === 'ransom') return `${who} offers ${plural(o.gold, 'talent')} for ${gen()}, your prisoner`;
    if (o.kind === 'buygen') return `${who} offers ${plural(o.gold, 'talent')} for your ${gen()}`;
    if (o.kind === 'terms') return `${who} offers terms to lift your siege${P[o.at] ? ' of ' + P[o.at].name : ''}`;
    if (o.kind === 'trade') return `${who} offers a trade`;
    return `${who} offers peace for ${plural(o.years || 1, 'year')}`;
  }
  // the round count, counting the round being played (Dec 25, 2026: "0 rounds are left" during the last turn)
  function roundsNow(v) {
    const of = v.opts && v.opts.roundLimit; if (!of) return null;
    const round = Math.min(Math.max(1, v.round), of), left = of - round + 1, last = left === 1;
    return { round, of, left, last, text: last ? `Round ${round} of ${of}: the last round` : `Round ${round} of ${of}` };
  }
  // the Caesars who still take a turn this round after pid (in the last round they can still pass him)
  function afterMe(v, pid) { const i = (v.order || []).indexOf(pid); return i < 0 || (v.opts && v.opts.simul) ? [] : v.order.slice(i + 1).filter(q => v.players[q] && !v.players[q].out); }
  // the neighbouring cities of pid that have no road yet: each is a free road, and a road scores (LR.VP.road)
  function roadPairs(v, pid) { const out = []; for (const p of P) if (v.own[p.id] === pid && v.city[p.id]) for (const q of p.adj) if (q > p.id && v.own[q] === pid && v.city[q] && !isRoad(v, p.id, q, pid)) out.push([p.id, q]); return out; }
  /* Where points are still to be had, in a war of years, best first (Dec 25, 2026: a player lost 119 to 102 to +14 of free
   * roads while the hint named walls and galleys that netted nothing). [{ k, n, pts, cost, net, prov, to, text }]:
   * pts is what the engine scores for it (LR.VP), cost the talents, net the points left once the talents it costs stop
   * counting (every LR.VP.gold talents kept is a point). Roads are free and can be paved in any of your buy steps; the
   * shop's items are listed only while you can buy them. Display and advice only: it changes nothing. */
  function worth(v, pid) {
    const me = v.players[pid], out = []; if (!me || me.out || v.phase !== 'play' || !(v.opts && v.opts.years)) return out;
    const VP = LR.VP, g = me.gold, lose = c => Math.floor(g / VP.gold) - Math.floor((g - c) / VP.gold), pairs = roadPairs(v, pid);
    if (pairs.length) { const n = pairs.length, pts = n * VP.road; out.push({ k: 'road', n, pts, cost: 0, net: pts, prov: pairs[0][0], to: pairs[0][1], text: `pave ${plural(n, 'free road')} (+${plural(pts, 'point')})` }); }
    if (v.turn === pid && v.step === 'buy') {
      const pr = k => (LR.resOn(v) && LR.RES_ITEMS[k] ? LR.resBest(v, pid, k, 1).cost : LR.price(v, k)), can = (k, at) => { try { return buyChecklist(v, pid, k, at).ok; } catch (e) { return false; } };
      const item = (k, pts, at, name) => { const cost = pr(k), net = pts - lose(cost); out.push({ k, n: 1, pts, cost, net, prov: at, text: `${name} (net ${net > 0 ? '+' : net < 0 ? '−' : ''}${plural(Math.abs(net), 'point')})` }); };
      const site = P.filter(p => v.own[p.id] === pid && !v.city[p.id] && can('city', p.id)).sort((a, b) => b.value - a.value)[0]; if (site) item('city', VP.city, site.id, `a city in ${site.name}`);
      const open = P.filter(p => v.own[p.id] === pid && v.city[p.id] && !v.fort[p.id] && can('fort', p.id))[0]; if (open) item('fort', VP.fort, open.id, `walls for ${open.name}`);
      if (can('galley')) item('galley', VP.galley, null, 'a galley');
      if (can('gen')) item('gen', VP.gen, null, 'a general');
    }
    return out.sort((a, b) => b.net - a.net);
  }
  // the legion a leader would march with now: his own army, else the free troops of his camp (as the UI picks them)
  function legionOf(v, L) {
    if (L.u && count(L.u)) return { i: L.u.i, c: L.u.c, k: L.u.k };
    const here = LR.leadersAt(v, L.loc, L.pid);
    if (here.some(l => !l.moved && l.u && count(l.u))) return { i: 0, c: 0, k: 0 };
    const f = LR.fresh(v, L.loc, L.pid), pl = LR.pool(v, L.loc, L.pid);
    return LR.capLegion({ i: Math.min(f.i, pl.i), c: Math.min(f.c, pl.c), k: Math.min(f.k, pl.k) });
  }

  // ---------- while you were away ----------
  // fxs: the events since your last turn. Returns short lines, most important first.
  function away(fxs, v, pid) {
    const L = [];
    for (const f of fxs) {
      if (f.kind === 'conquer' && f.was === pid) L.push([9, `🏳 ${nm(v, f.pid)} took ${P[f.at].name} (−${P[f.at].value} tribute)`]);
      else if (f.kind === 'won' && !f.sea && f.loser === pid) L.push([8, `⚔ You lost the battle for ${P[f.at].name} to ${nm(v, f.winner)}`]);
      else if (f.kind === 'won' && f.winner === pid) L.push([8, `🛡 You won the battle ${f.sea ? 'at sea in ' + SEA[f.at].name : 'for ' + P[f.at].name} against ${nm(v, f.loser)}: a triumph`]);
      else if (f.kind === 'won' && f.sea && f.loser === pid) L.push([7, `⛵ You lost the sea battle in ${SEA[f.at].name}`]);
      else if (f.kind === 'captured' && v.leaders[f.leader] && v.leaders[f.leader].pid === pid) L.push([9, `⛓ ${nm(v, f.by)} captured one of your generals in ${P[f.at].name}`]);
      else if (f.kind === 'treachery' && f.victim === pid) L.push([10, `🗡 ${nm(v, f.pid)} broke your treaty: their ${f.gold} talents are yours`]);
      else if (f.kind === 'treaty' && (f.to === pid || f.from === pid)) L.push([6, f.yes ? `🕊 Peace between you and ${nm(v, f.to === pid ? f.from : f.to)}` : `🕊 ${nm(v, f.to)} sent your envoys home: no peace`]);
      else if (f.kind === 'offer' && f.to === pid) L.push([7, `🕊 ${offerWords(v, f)}`]);
      else if (f.kind === 'inflation') L.push([6, `📈 Inflation: every price is now ×${f.level}`]);
      else if (f.kind === 'eliminated') L.push([9, `🦅 ${nm(v, f.by)} captured Caesar ${nm(v, f.pid)}`]);
    }
    return L.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  // ---------- the guided first game ----------
  // target: a CSS selector to highlight (the first match on screen); fly: 'home' moves the camera to your home camp and
  // marks it; wait: 'act' moves on by itself when you march a legion
  const TOUR = [
    { id: 'empire', title: 'Your empire', target: '#goldStat, #incomeStat', text: 'You are a <b>Caesar</b>. Your home is a walled city. Up top: your <b>treasury</b> in talents (T) and the <b>tribute</b> your land pays each turn. Each turn: march, fight, collect tribute, then spend it.' },
    { id: 'legions', title: 'Leaders lead legions', target: '#coachSpot', fly: 'home', text: 'Your <b>Caesar</b> and <b>' + LR.START_GENS + ' generals</b> wait here with your troops. Troops march only with a leader, and each leader leads <b>one legion of up to 7</b>. Troops left with no leader can\'t march and fight at −1.' },
    { id: 'muster', title: 'Muster', target: '#coachSpot', fly: 'home', text: 'Tap your camp\'s 🪧 signpost (or <b>⚙ Army</b> on a general you picked) to <b>muster</b>: use + and − to give troops to a general. <b>Fill up</b>, then <b>March ▸</b>. A legion with infantry, cavalry and a catapult gets the <b>regiment bonus</b>, +1.' },
    { id: 'march', title: 'March', target: '#hint', wait: 'act', text: 'Tap a camp, then a lit province (or drag the camp there). Infantry march 1 province, cavalry alone 2, and your own roads any distance. <b>Red means war.</b> A legion alone in a province takes it. <b>Try it now.</b>' },
    { id: 'battle', title: 'Battles', target: '#panel .btn.war, #hint', text: 'March into an enemy army and you fight. Each round a die is rolled at an enemy unit: <b>4+</b> hits infantry, <b>5+</b> cavalry, <b>6+</b> a catapult. Catapults, walls and the regiment add +1 (with Sieges on, only catapults break walls). An army that wins 5 battles makes a ⭐ general. Lose your Caesar and you are out.' },
    { id: 'tribute', title: 'Tribute', target: '#incomeStat', text: 'After the battles your land pays <b>tribute</b>: each province\'s value, plus ' + LR.CITY_TRIB + ' a city. Coins fly to your home and the treasury ticks up. Lose your home and you collect and buy nothing until you win it back.' },
    { id: 'buy', title: 'Spend it', target: '#inflBox, #goldStat', text: 'Then buy: infantry ' + LR.BASE.i + ', cavalry ' + LR.BASE.c + ', catapult ' + LR.BASE.k + ', galley ' + LR.BASE.galley + ', a <b>city</b> ' + LR.BASE.city + ' (+' + LR.CITY_TRIB + ' tribute a turn), <b>walls</b> ' + LR.BASE.fort + ' (+1 defending), roads free. Once anyone\'s tribute reaches ' + LR.INFL_AT[0] + ', <b>prices double</b> for everyone (×2 here), at ' + LR.INFL_AT[1] + ' they triple. The ❓ Key says what each does.' },
    { id: 'treaty', title: 'Treaties', target: '#who', text: 'Tap a rival\'s name to send envoys: <b>peace</b> for 1 or 2 years. You may break it, but your <b>whole treasury goes to them</b> and you are an <b>oathbreaker</b> for 2 years: tribute halved, every enemy fights you at +1.' },
    { id: 'win', title: 'Two ways to win', target: '#vpBox, #who', text: 'Capture every rival Caesar, or, in a war of years, have the most <b>victory points</b> when it ends (🏆 shows yours and your place). Hover or tap a rival camp to see what it will likely do next. The 💡 line suggests a move. Replay this tour from ☰.' }
  ];

  // Dec 7, 2026: armies about to lose men to desertion, a ceasefire that holds, a siege someone else could break
  function dec7Advice(v, pid, add) {
    for (let p = 0; p < P.length; p++) { const a = LR.awayOf(v, p, pid); if (a.far && a.turns >= LR.DESERT_AFTER - 1 && troopsOf(v, p, pid)) { add(68, 'desert', `🚶 Your army in ${P[p].name} is ${plural(a.turns, 'turn')} from your cities: ${a.turns >= LR.DESERT_AFTER ? 'men are deserting' : 'men desert from next turn'}. Bring it within ${a.range} provinces of a city`, { prov: p }); break; } }
    // the Olympics ahead (Andy, Dec 7, 2026, later): the countdown with its prizes, and the truce
    { const oa = LR.olyAhead(v); if (oa) { if (oa.n != null && oa.n >= 1 && oa.n <= LR.OLY_AHEAD) add(oa.n === 1 ? 64 : 52, 'olyAhead', `🏟️ The Olympics in ${plural(oa.n, 'round')}${oa.kinds ? `. Prizes: ${oa.kinds.map(k => LR.olyKindText(v, k)).join('; ')}` : ''}. Keep a general in a city with up to 3 of each troop to send: he brings them home`); if (oa.truce) add(56, 'olyTruce', `🕊️ Olympic truce until the end of round ${oa.truce}: no attacks, no sieges, no marches into another Caesar's land. Unowned land can still be taken`); } }
    const c = (v.cease || []).find(x => !x.oly && (x.a === pid || x.b === pid) && x.until >= v.round); if (c) add(30, 'cease', `🤝 Ceasefire with ${nm(v, c.a === pid ? c.b : c.a)} until the end of round ${c.until}: neither may attack the other`);
    for (const sg of LR.siegeList(v) || []) if (v.own[sg.at] !== pid && !sg.by.includes(pid) && v.own[sg.at] >= 0 && P[sg.at].adj.some(q => LR.leadersAt(v, q, pid).length && troopsOf(v, q, pid))) { add(40, 'relieve', `🛡️ ${nm(v, sg.by[0])} besieges ${nm(v, v.own[sg.at])}'s ${P[sg.at].name} next to your army: anyone may attack the besiegers (they fire first); break the siege and a ceasefire follows`, { prov: sg.at }); break; }
  }
  // ---------- promotion by experience (Dec 6, 2026; per Caesar): the 💡 line for a count close to 5, or an offer ----------
  function vetAdvice(v, pid, add) {
    if ((v.promo || []).some(x => x.exp && x.pid === pid)) { const op = LR.promoOptions(v, pid); add(97, 'promote', `⭐ Your ${LR.VET_WINS}th victory: promote one soldier who won this turn to general (${op.map(p => P[p].name).join(', ')}), or decline. Unanswered, he is promoted in ${op.length ? P[op[op.length - 1]].name : 'the last win'} when the turn ends`, { tab: 'promote', prov: op[op.length - 1] }); return; }
    const w = LR.vetCount(v, pid); if (w >= 3 && w < LR.VET_WINS) add(36, 'vet', `⭐ ${w}/${LR.VET_WINS} victories. ${LR.VET_WINS - w === 1 ? 'One more win' : LR.VET_WINS - w + ' more wins'} and you may promote a soldier who won that turn to general, free`);
  }
  // ---------- promote a soldier: why the ⭐ choice is blocked (agrees with LR.check) ----------
  // Promotions come only from victories (Dec 6, 2026): at your 5th, from an army that won this turn.
  function promoteChecklist(v, pid, at) {
    const { items, add } = maker();
    add('play', v.phase === 'play', 'the war is on', 'the war is over');
    const w = v.opts && v.opts.simul ? v.sim && v.sim.wait : null;
    add('offer', v.opts && v.opts.simul ? !!(w && w.kind === 'promote' && w.who.includes(pid)) : (v.promo || []).some(x => x.exp && x.pid === pid), 'you won your 5th battle: a promotion is offered', `promotions come at your ${LR.VET_WINS}th victory (with any armies): ${LR.vetCount(v, pid)} of ${LR.VET_WINS} now`);
    const n = LR.genCount(v, pid); add('cap', n < LR.GEN_CAP, `${n} of at most ${LR.GEN_CAP} generals`, `you have ${LR.GEN_CAP} generals, the most allowed`);
    if (at != null) { const why = LR.canPromote(v, pid, at); add('at', !why, `your army in ${P[at].name} won this turn and has infantry`, why || ''); }
    return done(items);
  }
  // ---------- open offers to the table: what is there for you, and yours ----------
  function tableAdvice(v, pid, add) {
    const T = v.table || [], mine = T.find(o => o.from === pid), open = T.filter(o => o.from !== pid && !LR.tableTakeCheck(v, pid, o));
    const asked = ((v.sim && v.sim.priv[pid] && v.sim.priv[pid].take) || [])[0];
    if (asked != null && v.players[asked]) add(14, 'table', `You asked for ${nm(v, asked)}'s table offer: it is settled when everyone is done (ties go by the 🦅 token)`, { tab: 'table' });
    else if (open.length) add(42, 'table', `📣 On the table: ${nm(v, open[0].from)} offers ${LR.tableText(v, open[0])}${open.length > 1 ? ` (and ${open.length - 1} more)` : ''}. The first to accept gets it`, { tab: 'table' });
    if (mine) add(8, 'table', `📣 Your offer is on the table (${LR.tableText(v, mine)}) until the round ends`, { tab: 'table' });
  }

  // ---------- resources (an option): what to do with the mines, the workers and the store ----------
  function resAdvice(v, pid, add) {
    if (!LR.resOn(v)) return;
    const me = v.players[pid], R = v.res, myTurn = v.turn === pid;
    const capt = LR.captivesOf(v, pid); if (capt.length && myTurn) { const n = capt.reduce((a, c) => a + c.ids.length, 0); add(95, 'captives', `You caught ${plural(n, 'worker')} in ${P[capt[0].at].name}: recruit them (${LR.recruitCost(v)} talents each) or kill them`, { tab: 'captives', prov: capt[0].at }); }
    const mineList = Object.keys(R.mines).map(Number).filter(p => v.own[p] === pid);
    const hands = R.hands.filter(h => h.alive && h.capt == null && h.pid === pid);
    if (v.step === 'move' || v.simProj === 'sorders') {
      const loaded = hands.find(h => h.job === 'haul' && h.cargo.wood + h.cargo.stone && !h.moved && !LR.canUnloadAt(v, pid, h.loc));
      if (loaded) add(56, 'haul', `Your hauler in ${P[loaded.loc].name} carries ${loaded.cargo.wood + loaded.cargo.stone}: walk him to one of your cities to unload (⛏ Workers)`, { tab: 'workers', prov: loaded.loc });
      const empty = mineList.find(p => !LR.miners(v, p).length && !LR.besieged(v, p));
      if (empty != null) add(52, 'nominers', `Your ${R.land[empty]} mine in ${P[empty].name} has no workers: it digs nothing. Walk a worker there and set him to ⛏ mine`, { tab: 'workers', prov: empty });
      const lootAt = Object.keys(R.pile).map(Number).filter(p => v.own[p] === pid && !R.mines[p] && R.pile[p].wood + R.pile[p].stone > 0 && !hands.some(h => h.job === 'haul' && h.loc === p)).sort((a, b) => R.pile[b].wood + R.pile[b].stone - R.pile[a].wood - R.pile[a].stone)[0];
      if (lootAt != null) { const n = R.pile[lootAt].wood + R.pile[lootAt].stone, here = hands.filter(h => h.loc === lootAt).length; add(50, 'loot', `${n} wood and stone lie in ${P[lootAt].name}: ${here ? `set your ${plural(here, 'worker')} there to 🧺 haul` : 'send workers to haul it'} (10 each)`, { tab: 'workers', prov: lootAt }); }
      const sv = hands.find(h => LR.skillOf(h) === 'surveyor' && !LR.canSurvey(v, pid, h.id));
      if (sv) add(40, 'survey', `Your surveyor in ${P[sv.loc].name} can survey for wood or stone: ${LR.surveyChance(sv)} in ${LR.SURVEY.of} this time (⛏ Workers)`, { tab: 'workers', prov: sv.loc });
      const pile = mineList.map(p => ({ p, n: (R.pile[p] ? R.pile[p].wood + R.pile[p].stone : 0) })).filter(x => x.n >= 6 && !hands.some(h => h.job === 'haul' && h.loc === x.p)).sort((a, b) => b.n - a.n)[0];
      if (pile) add(48, 'pile', `${pile.n} ${R.land[pile.p]} wait at your mine in ${P[pile.p].name}: send a hauler (⛏ Workers)`, { tab: 'workers', prov: pile.p });
      const idle = hands.find(h => !h.moved && h.job === 'mine' && !LR.miners(v, h.loc).some(x => x.id === h.id) && mineList.length);
      if (idle && !loaded) add(46, 'idle', `A ${h2name(idle)} in ${P[idle.loc].name} has no mine to work: walk him to one of yours (⛏ Workers)`, { tab: 'workers', prov: idle.loc });
    }
    if (v.step === 'buy' || v.simProj === 'sbuy') {
      const site = P.filter(p => v.own[p.id] === pid && R.land[p.id] && !R.mines[p.id])[0];
      if (site && buyChecklist(v, pid, 'mine', site.id).ok) add(57, 'mine', `Open a ${R.land[site.id]} mine in ${P[site.id].name} (${LR.resUse(v, pid, { item: 'mine', at: site.id }).cost} talents): wood and stone make galleys, catapults and cities cheaper`, { tab: 'mine', prov: site.id });
      const thin = mineList.find(p => LR.miners(v, p).length < 2 && !hands.some(h => h.loc !== p && h.job === 'mine' && !LR.miners(v, h.loc).some(x => x.id === h.id)));
      if (thin != null && buyChecklist(v, pid, 'worker').ok) add(54, 'worker', `Your mine in ${P[thin].name} has ${plural(LR.miners(v, thin).length, 'worker')}: hire workers (${LR.price(v, 'worker')} talents each) and walk them there`, { tab: 'worker' });
      const deepW = LR.deepOn(v), wallAt = it2 => P.filter(p => v.own[p.id] === pid && v.city[p.id] && (deepW ? !LR.wallBuyCheck(v, pid, p.id) : it2 === 'fort' ? !v.fort[p.id] : (v.fort[p.id] | 0) < 2)).sort((a, b) => (threat(v, pid, b.id) || { s: 0 }).s - (threat(v, pid, a.id) || { s: 0 }).s)[0];
      if (me.stone >= 2 && wallAt('fortS') && buyChecklist(v, pid, 'fortS', wallAt('fortS').id).ok) add(45, 'stonewall', `With your stone, a stone wall around ${wallAt('fortS').name} costs ${LR.resBest(v, pid, 'fortS', 1).cost} talents: ${deepW ? 'catapults need a 6 to break it (less with more catapults)' : 'its defenders get +2'}`, { tab: 'fortS', prov: wallAt('fortS').id });
      else if (me.wood >= 2 && wallAt('fort') && buyChecklist(v, pid, 'fort', wallAt('fort').id).ok) add(45, 'woodwall', `With your wood, a ${deepW ? 'palisade' : 'wooden wall'} around ${wallAt('fort').name} costs ${LR.resBest(v, pid, 'fort', 1).cost} talents: ${deepW ? 'catapults need a 4+ to break it (less with more catapults)' : 'its defenders get +1'}`, { tab: 'fort', prov: wallAt('fort').id });
      for (const item of ['city', 'galley', 'k']) { const best = LR.resBest(v, pid, item, 1); if ((best.wood || best.stone) && me.gold >= best.cost && LR.price(v, item) > best.cost) { add(44, 'discount', `With your ${[best.wood && best.wood + ' wood', best.stone && best.stone + ' stone'].filter(Boolean).join(' and ')}, ${ITEM_NAME[item]} costs ${best.cost} talents, not ${LR.price(v, item)}`, { tab: item }); break; } }
    }
  }
  const h2name = h => (h.kind === 'craft' ? LR.CRAFT[h.type].name.toLowerCase() : 'worker');
  const RES_HOWTO = `<h3>Resources (an option)</h3><p>Two resources: <b>wood</b> (a log on the map) and <b>stone</b> (a stone block). Talents are still the money. Each Caesar has a wood province and a stone province 3 to 5 steps from home, and there are a few more. Everyone starts with 3 wood and 3 stone.</p>
      <ul><li><b>Mines</b> (20 talents) go on wood or stone land you hold. A mine gives 1 for each worker in it, up to 3, <b>every other round</b> (the even rounds: 2, 4, 6...). <b>A mine with no workers gives nothing.</b></li>
      <li><b>Workers</b> (5 talents) need no general and never fight. Set each one to <b>⛏ mine</b> or <b>🧺 haul</b>. What a mine makes piles up there; a hauler carries up to 10 to one of your <b>cities</b>, and only then can you spend it.</li>
      <li><b>What it buys:</b> nothing needs wood or stone, but without them a galley costs 50, a catapult 80 and a city 60. Each wood takes 10 off a galley, each stone 15 off a catapult, each wood or stone 10 off a city (a city needs at least 1 of each to go below 30). Never below half price.</li>
      <li><b>Walls come in wood or stone.</b> A <b>palisade</b> (wooden wall) is made with 2 wood: 40 talents with none, 25 with 1 wood, 10 with both. A <b>stone wall</b> is made with 2 stone: 80 with none, 50 with 1, 20 with both. Without Sieges a palisade gives its defenders +1 and a stone wall +2, and you can build a stone wall over a palisade. (With Sieges on there is a third kind, the <b>rampart</b>, made with 1 wood and 1 stone: 60, 38 or 15. Each wall is one more layer, up to 3, and catapults must break them: see Sieges.)</li>
      <li><b>Capture:</b> take a province with enemy workers and you choose: <b>recruit</b> them (5 talents each) or kill them. A caught hauler drops his load on the pile. <b>Loot is carried by workers:</b> the pile belongs to whoever holds the land, and each worker of yours there (your own, or one you recruit) set to 🧺 haul carries 10 home. Your army alone takes nothing.</li>
      <li><b>Taking a city</b> takes a share of its owner's store of wood and stone: the store divided by the cities they had (their only city: all of it).</li>
      <li><b>Craftsmen</b> are people with a name and a skill (counts as 2 workers, doubles a mine, carries 25, sends the mine's output straight home, fights, surveys for wood or stone, and more). A few are offered each round; ${'hire them when you buy'} (with simultaneous orders: a sealed bid). A wood craftsman works only wood mines, a stone one only stone.</li>
      <li><b>The surveyor</b> can survey the province he stands in, once a round. It is a roll: 2 in 6 the first time, one more in 6 after each miss, and back to 2 in 6 after a find. A find is wood or stone, by chance. His button shows the chance.</li>
      <li><b>Trade:</b> wood, stone and talents can be traded in 🕊️ Diplomacy (🤝 Deals), or offered to everyone with 📣 Offer to the table.</li></ul>`;
  // ---------- simultaneous orders: what to do in each phase (the secret phases use the projection's advice) ----------
  const STEP_NAME = { sbuy: 'Buy', sorders: 'Orders', sreveal: 'Reveal', sdiplo: 'Diplomacy', sanswer: 'Answers', olyEnter: 'Olympics: entries', olyScore: 'Olympics: the events', olyReveal: 'Olympics: the scores', olyMedals: 'Olympics: the medal table', olyPick: 'Olympics: the prizes' };
  // ---------- the Olympics: the 💡 line while the Games are on ----------
  function olyAdvice(v, pid) {
    const O = v.oly, d = LR.olyDeciders(v), me = v.players[pid], out = [], add = (pri, k, text, extra) => out.push(Object.assign({ pri, k, text, tab: 'oly' }, extra || {}));
    const wait = () => add(10, 'olyWait', `The Games: waiting for ${d.map(q => nm(v, q)).join(', ')}`);
    if (!d.includes(pid)) { if (d.length) wait(); return out; }
    if (v.step === 'olyEnter') {
      const spare = LR.P.filter(p => v.own[p.id] === pid && count(LR.units(v, p.id, pid)) >= 4 && !threat(v, pid, p.id)).length;
      add(90, 'olyEnter', spare ? 'Olympics: each event is one throw, and each extra one of a kind adds 10% (3 catapults: one shot, +20%). Everyone sent is gone for good, and each event costs a fee' : 'Olympics: your armies are needed at home. Skipping the Games costs nothing');
    } else if (v.step === 'olyScore') add(90, 'olyScore', 'Olympics: your athletes are ready. Play your events: one throw each, after a free practice');
    else if (v.step === 'olyReveal') add(90, 'olyReveal', 'Olympics: see the scores, then the medals');
    else if (v.step === 'olyMedals') add(90, 'olyMedals', 'Olympics: the medal table (ties share a place). The top 3 pick prizes next');
    else if (v.step === 'olyPick') { const pref = O.bundles.find(b => b.taken == null && b.kind === 'hero' && !LR.olyBundleBlock(v, pid, b)) || O.bundles.find(b => b.taken == null && !LR.olyBundleBlock(v, pid, b)); add(90, 'olyPick', pref ? `Olympics: pick your prize. ${pref.kind === 'hero' ? 'A hero fights alone and rolls with a bonus' : 'Take what your empire needs most'}` : 'Olympics: take 50 talents (nothing else fits)'); }
    return out;
  }
  const OLY_HOWTO = `<h3>🏟️ The Olympics</h3><p>With the <b>Olympics</b> option (on unless you turn it off), at the start of <b>year 4</b>, and every 4 years after, the war stops for the Games. <b>3 rounds before</b>, a countdown starts ("The Olympics in 3 rounds", 2, 1) and the <b>prizes are shown</b>, so you can plan whom to send. From the <b>round before the Games to the round after</b> there is an <b>🕊️ Olympic truce</b>: no Caesar may attack another, begin a siege or march into another Caesar's land (unowned land can still be taken), and <b>every siege is lifted</b> when it begins (the besiegers march out next door with no parting shot; damaged walls stay damaged). While the Games are on there are <b>no negotiations</b> of any kind: offers to the table, envoys, ransoms, siege terms and deals wait.</p><p>Each Caesar chooses in secret whom to send, from anywhere on his map: <b>infantry</b> throw the <b>javelin</b> (stop the power bar, then the angle; longest wins), <b>cavalry</b> drive the <b>chariot race</b> (steer between lanes, whip when the ring is green; fastest wins), <b>catapults</b> shoot at a <b>target</b> (set angle and power, mind the wind; closest wins) and <b>generals</b> shoot <b>archery</b> (a moving target; highest score wins). <b>Each event is one throw</b>, after one free practice try. Each extra one of the same kind you send adds <b>+10%</b> to that throw, at most +30% (3 catapults: one shot, +20%), on top of a general's level. You may skip. Each event you enter costs an <b>entry fee</b> (${LR.OLY_FEE} talents times inflation), paid when the entries are revealed; you can't enter an event you can't pay for. <b>Everyone sent is gone for good, generals too.</b> Troops a general leaves behind join another general in his province if together they are 7 or fewer; otherwise they all go back to your nearest city and join a general there if they fit. A general's <b>level</b> helps: +5% a level above 1 to the scores of the events his province's troops enter, and to his own archery (a hero +20%). Every score counts to the hundredth (0.01), so ties are rare.</p><p>Everyone plays at the same time, each on their own screen (on one device, pass it when asked); scores are hidden until all are in, then shown together. One athlete in an event wins gold; two win gold and silver; more than two, gold, silver and bronze. <b>Ties share the medal</b> and its prize (two golds, then bronze). 🥇 30 talents and 2 more of that troop, 🥈 15 and 1, 🥉 10 talents (talents times inflation; archery's gold is a new general, its silver a cavalry). Medals score 3, 2 and 1 points; the top 3 Caesars pick prize bundles in order (tied Caesars share the place and pick in turn order), from one more than there are winners: a 🦸 hero, a general with cavalry, a city, troops, talents (and workers with Resources). New units appear at your home. At the end everyone sees the results: medals, the top 3, the prizes and who came home. Bots play too, by their own skill.</p>`;
  function simAdvice(v, pid) {
    const out = [], add = (pri, k, text, extra) => out.push(Object.assign({ pri, k, text }, extra || {})), S = v.sim; if (!S) return out;
    tableAdvice(v, pid, add);
    dec7Advice(v, pid, add); // Dec 7, 2026: desertion, ceasefires, a siege to relieve
    { const sg = (S.sieges || []).find(x => v.own[x.at] === pid); if (sg && v.step === 'sdiplo') add(62, 'terms', `⛏️ ${P[sg.at].name} is besieged${LR.rationDice(v, sg) ? ' and on 🍞 short rations' : ''}: offer 🏳️ siege terms to ${nm(v, sg.by[0])} in 🕊️ Diplomacy (🤝 Deals)`, { tab: 'diplomacy' }); }
    const waitingFor = () => v.order.filter(q => !v.players[q].out && !S.done[q] && q !== pid).map(q => nm(v, q));
    if (['sbuy', 'sorders', 'sdiplo', 'sanswer'].includes(v.step) && S.done[pid]) { const w = waitingFor(); add(10, 'wait', w.length ? `✓ You're done. Waiting for ${w.join(', ')}` : '✓ Everyone is done'); return out; }
    if (v.step === 'sbuy') add(20, 'buy', 'Buy in secret: troops, cities, walls, roads and sealed bids for mercenaries. Then ✓ Done', { tab: 'end' });
    if (v.step === 'sorders') add(20, 'orders', 'Give orders in secret: tap a camp, then where it marches. Then ✓ Done: every march moves at once', { tab: 'end' });
    if (v.step === 'sdiplo') {
      const held = v.leaders.find(l => !l.alive && l.pid === pid && l.held != null && !v.players[l.held].out);
      if (held) add(60, 'ransom', `${nm(v, held.held)} holds ${LR.isHero(held) ? 'your 🦸 hero ' : ''}General ${LR.genName(v, held)}: offer a ransom in 🕊️ Diplomacy${LR.isHero(held) ? ' (a hero is worth about twice a general)' : ''}`, { tab: 'diplomacy' });
      add(20, 'offers', 'Diplomacy comes first: write offers in secret (peace, ransoms, buying a general, siege terms), then ✓ Done. All are delivered at once, before anyone buys or bids', { tab: 'diplomacy' });
    }
    if (v.step === 'sanswer') { const mine = (S.offers || []).filter(o => o.to === pid).length; add(97, 'answer', `${plural(mine, 'offer')} to you: agree or disagree with each, then ✓ Done (unanswered means disagree)`, { tab: 'diplomacy' }); }
    if (v.step === 'sreveal') {
      const w = S.wait;
      if (w && w.who.includes(pid) && !(S.priv[pid] || {}).choice) {
        if (w.kind === 'pass') { const g = S.groups[w.g]; add(98, 'choose', `Ambush in ${P[w.at].name}: stay and fight there (nobody rolls first), or pass through to ${P[g.to].name}`, { prov: w.at }); }
        if (w.kind === 'swap') { const t = w.task, o = t.A.pid === pid ? t.B : t.A; add(98, 'choose', `Clash on the road with ${nm(v, o.pid)}: fight on, or retreat${(w.opts[pid] || []).length ? '' : ' (nowhere to run: you must fight)'}`, { prov: o.from }); }
        if (w.kind === 'swapgo') add(98, 'choose', `${nm(v, w.R.pid)} ran from the clash: march on to ${P[w.F.to].name}, or go back to ${P[w.F.from].name}`, { prov: w.F.to });
        if (w.kind === 'siege') add(98, 'choose', LR.wallsUp(v, w.at) ? `Siege of ${P[w.at].name}: ${plural(LR.wallLayers(v, w.at).length, 'wall')} stand. ${LR.simCats(v, w.at, pid, w.old) ? 'Storm (catapults first), dig in, or leave' : 'No catapults: dig in or leave'}` : `Siege of ${P[w.at].name}: storm it now, dig in (the siege goes on next round), or leave`, { prov: w.at });
        if (w.kind === 'promote') { const op = LR.promoOptions(v, pid); add(98, 'choose', `⭐ Your ${LR.VET_WINS}th victory: promote a soldier from an army that won this round (${op.map(p => P[p].name).join(', ')}), or decline, in secret`, { prov: op[op.length - 1] }); }
        if (w.kind === 'captive') { const n = LR.captivesOf(v, pid).reduce((a, c) => a + c.ids.length, 0); add(98, 'choose', `You caught ${plural(n, 'worker')}: recruit them (${LR.recruitCost(v)} talents each) or kill them, in secret`); }
      } else if (w) add(15, 'wait', `Waiting for ${w.who.filter(q => !(S.priv[q] || {}).choice).map(q => nm(v, q)).join(', ')} to choose`);
      else add(12, 'watch', 'The orders are revealed: watch every march move together, then the battles one by one');
    }
    if (S.token === pid) add(4, 'token', '🦅 You hold the first-player token this round: you go first when things happen in order');
    return sortA(out);
  }
  // How to play: the simultaneous-orders mode, sieges and promotions (ui.js shows it; tests/explain.js reads it)
  const SIMUL_HOWTO = `<h3>Simultaneous orders (an option)</h3><p>Everyone plays at the same time. Each round: <b>1. Tribute</b> for all. <b>2. Diplomacy:</b> everyone writes offers in secret; they arrive together, and each Caesar answers agree or disagree. Deals made here count before anyone buys. <b>3. Buy</b> in secret (nobody sees what you bought until everyone is ✓ Done); mercenaries go by <b>sealed bid</b>: bid at least your own price, the best bid wins and pays, the others pay nothing. <b>4. Orders</b> in secret: tap a camp, then where it marches (the same planning screen as "Plan marches"). <b>5. Reveal:</b> every order shows as an arrow, then all the marches move at once. <b>6. Battles</b>, one after another; at your 5th victory you may make a soldier who won that round a ⭐ general (a secret choice). <b>7.</b> The 🦅 <b>first-player token</b> passes on.</p>
      <ul><li><b>Holding firm:</b> troops that didn't move (or were just bought) shoot first when attacked; then everyone rolls at once. Only the troops already there get that first shot.</li>
      <li><b>Parting shot:</b> leave a province just as an enemy marches in, and they get one free roll at you.</li>
      <li><b>Swap:</b> two armies marching into each other's provinces fight one round on the road. Then both choose in secret: fight on, or retreat. Both retreat: they switch places. One runs: the other gets a free shot at it, then picks which province to take.</li>
      <li><b>Ambush on the road:</b> a long march through contested land is attacked there once; then you choose to stay and fight, or pass through.</li>
      <li><b>Nowhere to run:</b> you can only retreat into your own or unowned land with no fighting in it. If there is none, you fight to the end.</li>
      <li><b>The 🦅 token:</b> whoever holds it goes first whenever things must happen in order (battles, ties, deals). It moves to the next Caesar each round.</li>
      <li><b>The timer:</b> with two or more people, the last one still deciding gets a countdown (set it on the start screen). When it ends, what they have is sent.</li></ul>
      <h3>Sieges (an option, in normal turns and in simultaneous orders)</h3><p>With Sieges on, a city its owner defends is only ever attacked by siege: the <b>defenders fire first</b>, then the attackers who are left. After an exchange the attackers choose: <b>storm</b> it now, <b>dig in</b> (the siege goes on, and the city is trapped), or <b>leave</b> (the defenders get a parting shot). Trapped defenders who march out take the besiegers' parting shot (a break-out). Troops arriving to help a siege don't shoot when they arrive. A sapper or an engineer gives the attackers +1.</p>
      <p><b>⛏️ The city is sealed:</b> while a siege is dug in, the city's mine digs nothing, nothing is unloaded there, and no troops can join the defenders inside. To relieve it, <b>anyone</b> (the owner or any other Caesar) marches troops in to <b>attack the besiegers</b> (a 🛡️ relief attack): the besiegers fire first each exchange, and only the relief column fights (the garrison is sealed in, and nobody's troops join it). If the besiegers are destroyed, the siege is broken and a <b>🤝 ceasefire</b> binds every side in it (besiegers, owner, relievers) for 2 rounds; a relief never takes the city. If the column is destroyed, its leaders are captured and the siege goes on.</p>
      <p><b>🍞 Short rations:</b> from the <b>4th turn</b> of a dug-in siege (the turn it was dug in is the 1st), the trapped defenders roll <b>1 die</b> each turn, and 1 more die each turn after (2 on the 5th, 3 on the 6th...). Each <b>6</b> loses one unit, infantry first.</p>
      <p><b>🏳️ Siege terms:</b> the besieged Caesar may offer the besieger talents, wood, stone, prisoners and even a general to lift the siege (🕊️ Diplomacy, 🤝 Deals; in simultaneous orders, in the diplomacy round). If he accepts, the besiegers march out with no parting shot, and the two keep a <b>🤝 ceasefire for 2 rounds</b>: neither may attack the other. When a ceasefire ends, armies of the two still in one province leave it (the side that doesn't own it), or disband if they have nowhere to go.</p>
      <p><b>Walls (deeper sieges):</b> a city can have up to <b>3 walls</b>, each bought as one more layer around it, in any mix. With Resources on there are three kinds: a <b>palisade</b> (made with 2 wood; catapults hit it on <b>4+</b>), a <b>rampart</b> (1 wood and 1 stone; hit on <b>5+</b>) and a <b>stone wall</b> (2 stone; hit on a <b>6</b>). Each costs twice its price without its wood or stone, and half its price with all of it. With Resources off there is one kind of wall, ${LR.BASE.fort} talents, hit on 5+. <b>Attackers must break the walls with catapults first.</b> While any wall stands, only catapults act: all the besiegers' catapults together roll <b>one die</b> each exchange at the outermost wall. Each catapult beyond the first takes 1 off the number needed, and so does a sapper or an engineer, never below 2. <b>One hit breaks a wall</b>, so with luck three walls fall in three exchanges. Infantry and cavalry can't touch the defenders yet, and the <b>defenders shoot at the attackers every exchange</b>. With every wall down, the siege is fought as above. Without catapults you can't storm while a wall stands: you can only dig in and starve the city, or leave. Walls are never repaired: a broken wall is gone until it is bought again, and never while the city is under siege. With Sieges on, walls give no +1 or +2 in the dice.</p>
      <p><b>In normal turns:</b> the siege is fought on the attacker's turn. Fight one exchange, then Storm, ⛏️ Dig in or Retreat. A dug-in siege goes on in the attacker's next turn; on the defender's turn the only battle there is his own relief attack. While it lasts anyone may march in to attack the besiegers (a relief attack), the besieger may bring support, and the two can't sign peace (siege terms are the way to end it by agreement).</p>`;
  const PROMOTE_HOWTO = `<b>⭐ Promote a soldier (promotion by experience):</b> promotions come only from battles you win, and they are free. You count your victories in land battles, with any of your armies: the count shows by your name ("⭐ 3/5"). When you win your <b>5th</b>, you choose: promote one infantry from <b>any army of yours that won a battle this turn</b> (in simultaneous orders, this round, in secret) to a named general there, or decline. Either way the count starts again at 0. With ${LR.GEN_CAP} generals already, or no infantry in those armies, there is no offer and the count starts again. If you don't choose by the end of the turn (or before the timer runs out), the soldier is promoted in the army of your last win. You can always buy a general at home too.`;
  // Dec 7, 2026: generals' levels, heroes and desertion (How to play; ui.js shows it, tests/explain.js reads it)
  const DEC7_HOWTO = `<h3>⭐ Generals level up</h3><p>Every general counts his own wins: each land battle won by the army he is in counts for him (every general in that army). <b>1 win</b> makes level 2, <b>2 more</b> level 3, <b>3 more</b> level 4 and <b>4 more</b> (10 in all) level 5, a <b>🦸 hero</b>. The army card and the map show it as stars (★☆☆☆☆ to ★★★★★). <b>Level 3:</b> +1 to the army's first roll in each battle. <b>Level 4:</b> one reroll of a missed die each battle. Every level above 1 also lets the army go one province farther before men desert (below). When armies join, <b>every general keeps his own level</b> and his wins toward the next: a level 1 and a level 3 stay level 1 and level 3, and a hero stays a hero.</p><p><b>🦸 Heroes</b> are taken prisoner like any general, if their army is beaten or they are beaten alone. A captured hero keeps his level, and he is worth about twice a general: ransom him, ask for him in peace or siege terms, or trade him. A hero can march and fight <b>alone</b>, as 2 infantry. You can buy a hero at home for twice a general's price (he counts toward the ${LR.GEN_CAP} generals). Your own count of victories (⭐ 3/5: every 5th makes a new general) goes on as before.</p><h3>🚶 Desertion</h3><p>An army more than <b>2 provinces</b> from every city of yours (a sea crossing counts as one) counts its turns away. After 3 such turns it rolls <b>1 die</b> at the end of each turn, and 1 more each turn after; each <b>6</b> loses a unit, infantry first. Back within range the count starts again at 0. A garrison in a city of yours never rolls. Troops with no leader keep their count too; armies that join keep the higher count.</p>`;
  const TABLE_HOWTO = `<b>📣 Offer to the table:</b> at any time, on your turn or not, you may post one open offer for everyone to see: a trade of talents, wood and stone, peace, a ransom for one of your generals, or one of your generals for sale. Any other Caesar may accept; the first to accept gets it (in simultaneous orders, ties in one phase go by the 🦅 token). You can withdraw it, and it lapses when the round ends. Trades happen at once; peace and generals take effect at the end of the turn in progress (or with the next diplomacy round). If someone can no longer pay, the deal fails.`;

  // a province in a line of advice is called what the board calls it: the short name of a merged province
  const boardNames = t => LR.P.slice().sort((a, b) => b.name.length - a.name.length).reduce((s, p) => (p.short && p.short !== p.name ? s.split(p.name).join(p.short) : s), t);
  const LRHelp = { boardNames, offerWords, roundsNow, afterMe, roadPairs, worth,  OLY_HOWTO, olyAdvice, genLine, awayLine, rationsLine, DEC7_HOWTO, dec7Advice, vetLine, wallLine, TABLE_HOWTO, tableAdvice, RES_HOWTO, resAdvice, view, simAdvice, promoteChecklist, SIMUL_HOWTO, PROMOTE_HOWTO, STEP_NAME, advice, intents, intentsOf, intentText, threat, tributeLine, provStatus, campStatus, buyChecklist, roadChecklist, marchChecklist, proposeChecklist, retreatChecklist, marchOptions, legionOf, away, TOUR, ITEM_NAME, strength };
  if (typeof module !== 'undefined' && module.exports) module.exports = LRHelp; else root.LRHelp = LRHelp;
})(typeof window !== 'undefined' ? window : globalThis);
