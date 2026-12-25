/* ===== DEAD RECKONING — the map: legs, places, side quests, the Tide =====
   The trip is a run of legs. Each leg offers 2 or 3 real places; you walk to one, and it happens.
   Side quests branch off the leg you are on and bring you back to it. The Tide follows behind.
   Everything here is JSON in S.map, and all luck comes from the run's own dice (rnd). */

const LEN = { short: 8, standard: 12, long: 16 };
const SAFE_KINDS = ['church', 'cabin', 'ranger', 'farmhouse', 'barn', 'motel', 'house', 'lighthouse'];
const RICH_KINDS = ['hospital', 'subway', 'hotel', 'gunstore', 'police', 'apartment', 'pharmacy', 'harbor', 'market', 'school', 'office', 'warehouse'];
const PLACE_NOUN = {
  house: ['House', 'Homestead', 'Place'], apartment: ['Towers', 'Apartments', 'Court'], pharmacy: ['Pharmacy', 'Drugstore', 'Apothecary'],
  market: ['Market', 'Grocery', 'Food Mart'], garage: ['Garage', 'Auto Repair', 'Tire & Lube'], school: ['School', 'Elementary', 'High School'],
  hospital: ['General Hospital', 'Medical Center', 'Clinic'], gunstore: ['Guns & Tackle', 'Sporting Goods', 'Pawn & Gun'],
  police: ['Sheriff Station', 'Police Precinct', 'Substation'], warehouse: ['Depot', 'Distribution Center', 'Lumber Yard'],
  gasstation: ['Gas & Go', 'Truck Stop', 'Fuel Stop'], farmhouse: ['Farm', 'Homestead', 'Dairy'], barn: ['Barn', 'Stables', 'Feed Barn'],
  church: ['Chapel', 'Church', 'Meeting House'], office: ['Office Park', 'Plaza', 'Building'], motel: ['Motel', 'Motor Lodge', 'Inn'],
  hotel: ['Grand Hotel', 'Hotel', 'Suites'], subway: ['Station', 'Transit Stop', 'Underpass'], truck: ['Jackknife', 'Wreck', 'Pileup'],
  cabin: ['Cabin', 'Camp', 'Hunting Lodge'], ranger: ['Ranger Station', 'Fire Lookout', 'Trailhead Post'], harbor: ['Harbor', 'Marina', 'Wharf'],
  lighthouse: ['Light', 'Lighthouse', 'Point Light']
};
const WATER_NAMES = ['Creek', 'Spring', 'Run', 'Brook', 'Pond', 'Falls'];
const CROSS = {
  bridge: { n: ['Bridge', 'Rail Bridge', 'Toll Bridge'], what: 'a bridge over the river, choked with cars', noise: 15 },
  overpass: { n: ['Overpass', 'Interchange', 'Flyover'], what: 'the highway overpass, a mile of stalled cars', noise: 22 },
  tunnel: { n: ['Tunnel', 'Rail Cut', 'Culvert'], what: 'a rail tunnel through the hill: dark, and short, and dark', noise: 10 },
  ferry: { n: ['Ferry', 'Landing', 'Ford'], what: 'a ferry landing with a cable across the water', noise: 10 }
};
const TIDE_STEP = 0.6;          // legs the Tide gains each day
const TIDE_LOUD = 0.5;          // extra when noise is 60+

/* ---------- making the map ---------- */
function mapLegs() { return S.map.L; }          // null = endless (no destination)
function legMiles() { return S.map.L ? S.total / S.map.L : 12; }
function initMap(len) {
  const L = S.total >= 9000 ? null : (LEN[len] || LEN.standard);
  S.map = { len: len || 'standard', L, leg: 0, at: 'p0', tide: -3, vision: 1, legs: [], places: {}, side: [], trail: [], marks: [], nextId: 1, drove: false, caught: false };
  const start = { id: 'p0', leg: 0, lane: 0.5, kind: 'start', key: 'start', name: placeName('town'), region: S.region, tag: 'start', days: 1, visited: true };
  S.map.places.p0 = start; S.map.legs[0] = ['p0'];
  S.map.trail.push({ id: 'p0', day: 1 });
  for (let i = 1; i <= 3; i++) genLeg(i);
}
function newPlace(o) { const id = 'p' + (S.map.nextId++); const p = Object.assign({ id, visited: false, searched: 0, days: 1 }, o); S.map.places[id] = p; return p; }
function legRegion(i) { return regionAt(Math.min(S.total - 1, Math.round(i * legMiles()))); }
function nameFor(key) { return `${freshA()} ${pick(PLACE_NOUN[key] || ['Place'])}`; }
function genLeg(i) {
  if (S.map.legs[i]) return S.map.legs[i];
  const L = S.map.L;
  if (L && i > L) return [];
  const reg = legRegion(i);
  const out = [];
  if (L && i >= L) {
    const g = GOALS[S.goal.id];
    out.push(newPlace({ leg: i, lane: 0.5, kind: 'goal', key: 'goal', name: S.goal.place || 'the end of the road', region: reg, tag: 'goal', risk: 0, hint: g ? g.n : 'The end' }));
  } else {
    const b = REGIONS[reg].b;
    const safeK = b.filter(k => SAFE_KINDS.includes(k));
    const richK = b.filter(k => RICH_KINDS.includes(k)).sort((a, c) => BUILDINGS[c].risk - BUILDINGS[a].risk);
    const lanes = shuffle([0.18, 0.5, 0.82]);
    // safe and slow
    if (safeK.length) out.push(sitePlace(i, pick(safeK), reg, 'safe', lanes[0]));
    else out.push(newPlace({ leg: i, lane: lanes[0], kind: 'water', key: 'water', name: `${freshA()} ${pick(WATER_NAMES)}`, region: reg, tag: 'safe', risk: 1 }));
    // rich and risky
    const rk = richK.length ? (chance(0.6) ? richK[0] : pick(richK)) : pick(b);
    out.push(sitePlace(i, rk, reg, 'rich', lanes[1]));
    // a shortcut, water, or a third building
    const canJump = L ? i <= L - 2 : true;
    const r = rnd();
    if (canJump && r < 0.3) {
      const ck = reg === 'coast' ? pick(['ferry', 'bridge']) : reg === 'highway' || reg === 'city' ? pick(['overpass', 'tunnel', 'bridge']) : pick(['bridge', 'tunnel', 'overpass', 'ferry']);
      out.push(newPlace({ leg: i, lane: lanes[2], kind: 'cross', key: ck, jump: 1, name: `${freshA()} ${pick(CROSS[ck].n)}`, region: reg, tag: 'short', risk: 5 + Math.floor(S.day / 20) }));
    } else if (r < 0.75) {
      out.push(newPlace({ leg: i, lane: lanes[2], kind: 'water', key: 'water', name: `${freshA()} ${pick(WATER_NAMES)}`, region: reg, tag: 'safe', risk: 1 }));
    } else {
      out.push(sitePlace(i, pick(b), reg, 'mid', lanes[2]));
    }
    // some legs are long: two days to reach
    out.forEach(p => { if (p.tag !== 'short' && chance(0.25)) p.days = 2; });
  }
  S.map.legs[i] = out.map(p => p.id);
  if (typeof layerLegHook === 'function') layerLegHook(i, out);
  return S.map.legs[i];
}
function sitePlace(i, key, reg, tag, lane) {
  const bd = BUILDINGS[key];
  const cond = wpick([['untouched', 1], ['picked', 3], ['ransacked', 2], ['sealed', 1.2]], x => x[1])[0];
  let haz = pick(bd.haz); if (cond === 'sealed' && chance(0.6)) haz = 'survivor';
  return newPlace({
    leg: i, lane, kind: 'site', key, name: nameFor(key), region: reg, tag,
    site: { key, name: pick(bd.n), cond, risk: bd.risk + Math.floor(S.day / 30), haz, mult: { untouched: 1.5, picked: 1, ransacked: 0.55, sealed: 1.8 }[cond] },
    risk: bd.risk, shelter: SAFE_KINDS.includes(key) ? 2 : 1
  });
}
function here() { return S.map.places[S.map.at]; }
function nextLegIndex() { return S.map.leg + 1; }
function nextPlaces() {
  const i = nextLegIndex();
  if (S.map.L && S.map.leg >= S.map.L) return [];
  for (let k = i; k <= i + 2; k++) genLeg(k);
  return S.map.legs[i].map(id => S.map.places[id]);
}

/* ---------- what you can see from here (fog) ---------- */
function placeView(p) {
  const d = p.leg - S.map.leg;
  const vis = S.map.vision + (has('binoc') ? 1 : 0) + (S.crew.some(c => (c.sk.wits || 0) >= 2 && c.hp > 20) ? 0 : 0);
  if (p.visited || d <= 0) return { level: 2 };
  if (d <= vis) return { level: 2 };
  if (d === vis + 1) return { level: 1 };
  return { level: 0 };
}
function lootHint(p) {
  if (p.kind === 'water') return { water: 3, food: 1 };
  if (p.kind !== 'site') return {};
  const l = BUILDINGS[p.key].loot, out = {};
  for (const k in l) { const v = l[k] * p.site.mult; if (v >= 0.9) out[k] = v >= 4 ? 3 : v >= 2 ? 2 : 1; }
  return out;
}
function dangerOf(p) {
  if (p.kind === 'water') return 0;
  const r = (p.site ? p.site.risk : p.risk || 0) + (S.heat >= 60 ? 1 : 0) + (p.fac && repOf(p.fac) <= -40 ? 2 : 0);
  return r <= 1 ? 0 : r <= 3 ? 1 : r <= 5 ? 2 : 3;
}
function placeCard(p) {
  const v = placeView(p);
  const kindLine = p.kind === 'site' ? `${cap(BUILDINGS[p.key].n[0])}` : p.kind === 'water' ? 'Running water and a place to rest' :
    p.kind === 'cross' ? cap(CROSS[p.key].what) : p.kind === 'goal' ? 'Where you are going' : '';
  if (v.level === 0) return { id: p.id, level: 0 };
  if (v.level === 1) return { id: p.id, level: 1, name: p.name, tag: p.tag, lane: p.lane, leg: p.leg };
  return {
    id: p.id, level: 2, name: p.name, tag: p.tag, lane: p.lane, leg: p.leg, kind: p.kind, key: p.key, line: kindLine,
    loot: lootHint(p), danger: dangerOf(p), roof: p.kind === 'site' ? (p.shelter >= 2 ? 'good' : 'some') : 'none',
    days: p.days, jump: p.jump || 0, push: !!(p.jump && !canDrive()), fac: p.fac ? FACTIONS[p.fac].n : '', visited: !!p.visited
  };
}

/* ---------- moving ---------- */
function canDrive() { const v = S.veh && VEH[S.veh.kind]; return !!(v && v.fuel && S.res.fuel >= v.fuel && S.crew.length + 1 <= v.seats && S.veh.cond >= 12); }
function travelTo(p) {
  S.map.from = S.map.at;
  const driving = canDrive() && p.kind !== 'water';
  S.tmp.drive = driving;
  if (p.days >= 2 && !driving) { S.map.pending = p.id; dayRun(() => roadDay(p)); }
  else dayRun(() => arriveDay(p, driving));
}
function roadDay(p) {
  const r = REG();
  G.prefix = `The road to ${p.name} is long. You make camp halfway, somewhere in ${r.n}. `;
  S.map.halfway = { from: S.map.at, to: p.id };
  queueFront([roadThunk, () => { if (S.crew.length && chance(0.18)) crewEventTick('day'); }]);
}
function arriveDay(p, driving) {
  const from = here();
  S.map.pending = null; S.map.halfway = null;
  const legsMoved = Math.max(1, p.leg + (p.jump || 0) - S.map.leg);
  S.map.leg = p.leg + (p.jump || 0);
  S.map.at = p.id; p.visited = true;
  S.map.trail.push({ id: p.id, day: S.day });
  const mi = Math.round(legMiles() * legsMoved * (0.9 + rnd() * 0.2));
  S.miles += mi;
  S.progress = S.map.L ? Math.min(S.total, Math.round(S.map.leg * legMiles())) : S.progress + mi;
  if (S.map.L && S.map.leg >= S.map.L) S.progress = S.total;
  const changed = p.region !== S.region; S.region = p.region;
  let pre = '';
  if (driving) {
    const v = VEH[S.veh.kind];
    addRes('fuel', -v.fuel); S.veh.cond -= ri(1, 6); heatUp(v.heat); S.map.drove = true;
    pre = `The ${v.n} carries you ${mi} miles to ${p.name}. `;
  } else {
    pre = `${pick(['You walk', 'You make your way', 'The band covers'])} ${mi} miles from ${from ? from.name : 'where you were'} to ${p.name}${changed ? ', into ' + REGIONS[p.region].n : ''}. `;
  }
  if (p.kind !== 'water' && chance({ woods: 0.5, farmland: 0.5, coast: 0.45, suburb: 0.3, town: 0.3, highway: 0.2, industrial: 0.12, city: 0.1 }[S.region] || 0.25)) {
    addRes('water', ri(1, 3) + (has('filter') ? 1 : 0)); pre += 'You refill at ' + pick(['a creek', 'a rain barrel', 'a broken hydrant', 'a roadside spring']) + ' on the way. ';
  }
  G.prefix = pre;
  const list = [];
  if (p.kind !== 'goal' && chance(0.42)) list.push(roadThunk);
  list.push(() => { if (S.crew.length && chance(0.16)) crewEventTick('day'); });
  list.push(() => placeScene(p));
  if (p.jump && !driving) list.push(() => hardPush(p));
  list.push(arrivalCheck);
  queueFront(list);
  genLeg(S.map.leg + 1); genLeg(S.map.leg + 2); genLeg(S.map.leg + 3);
  S.map.side = makeSideQuests();
}
function placeScene(p) {
  if (p.kind === 'goal' || p.kind === 'start') return;
  if (p.fac && typeof factionScene === 'function' && !p.facDone) { p.facDone = true; return factionScene(p); }
  if (p.kind === 'site') return whoGoes(p);
  if (p.kind === 'water') return waterScene(p);
  if (p.kind === 'cross') return crossScene(p);
}

/* ---------- a place: who goes in, and how ---------- */
function canSend(c) { return !isDog(c) && c.age !== 'child' && c.hp > 20 && !(c.bite && !c.bite.hidden && c.bite.left <= 1); }
function bestStat(c) { let b = 'brawn', v = -1; for (const s of STATS) if ((c.sk[s] || 0) > v) { v = c.sk[s] || 0; b = s; } return b; }
function whoGoes(p) {
  const s = p.site;
  const able = S.crew.filter(canSend);
  if (!able.length) { S.tmp.doer = null; return approach(p); }
  const ch = [{ t: 'You go in', sub: `your ${SN[bestOfMine()]} is ${S.stats[bestOfMine()]}`, do: () => { S.tmp.doer = null; approach(p); } }];
  able.forEach(c => ch.push({
    t: `Send ${c.name}`, sub: `${c.roleN} · best at ${SN[bestStat(c)]} · trusts you ${Math.round(c.loy)}`, who: c.id,
    do: () => { S.tmp.doer = c.id; approach(p); }
  }));
  ch.push({ t: 'Leave it alone', sub: 'camp outside, nothing found', do: () => say(`You look at ${p.name} for a long time, and decide it can keep whatever it has.`, null, null, p.name) });
  scene(`${cap(s.name)}. ${COND_TXT[s.cond]} ${p.searched ? 'You have been through it once already; what is left is deeper in.' : ''} Who goes in?`, ch, p.name);
}
function bestOfMine() { let b = 'brawn'; for (const s of STATS) if (S.stats[s] > S.stats[b]) b = s; return b; }
function doer() { return S.tmp && S.tmp.doer ? S.crew.find(c => c.id === S.tmp.doer) || null : null; }
function approach(p) {
  const s = p.site, rk = s.risk + p.searched, c = doer();
  const who = c ? c.name : 'you';
  const win = (mult) => r => { afterJob(p, true, r); siteWin(s, mult * Math.pow(0.6, p.searched), r); p.searched++; };
  const lose = (noise) => r => { afterJob(p, false, r); if (noise) heatUp(noise); siteHazard(s, r); p.searched++; };
  const ch = [];
  ch.push({ t: 'Go in quiet', sub: `Stealth · ${odds('stealth', rk + 5)}% · no noise`, chk: ['stealth', rk + 5], ok: win(1), no: lose(0) });
  ch.push({ t: 'Take your time', sub: `Wits · ${odds('wits', rk + 4)}% · more loot`, chk: ['wits', rk + 4], ok: win(1.5), no: lose(0) });
  ch.push({ t: 'Hit it hard', sub: `Brawn · ${odds('brawn', rk + 2, { melee: true })}% · noisy`, chk: ['brawn', rk + 2], o: { melee: true }, ok: r => { heatUp(12); win(1.1)(r); }, no: lose(15) });
  if (has('lockpicks') && s.cond === 'sealed' && !p.searched) ch.unshift({ t: 'Pick the lock', sub: 'Lock picks · quiet · sure', do: () => win(1.4)({ margin: 3 }) });
  ch.push({ t: 'Pull back', sub: 'nothing found', do: () => { S.tmp.doer = null; say(`${c ? c.name + ' comes back out shaking their head' : 'You back away'}. Not today.`, null, null, p.name); } });
  scene(`${c ? c.name + ' checks their gear and looks at you once before going in.' : 'You check your gear.'} ${chance(0.5) ? 'You notice that ' + HAZ_VERB[s.haz] + '.' : ''} How does ${who} go in?`, ch, p.name);
}
function afterJob(p, ok, r) {
  const c = doer(); if (!c) return;
  if (ok) { loyC(c, 4); moodC(c, 4); remember(c, `Went into ${p.name} alone and came back with the goods.`); }
  else { remember(c, `Went into ${p.name} for you, and it went wrong.`); moodC(c, -4); }
}

/* ---------- water ---------- */
function waterScene(p) {
  const ch = [
    { t: 'Fill every bottle', sub: '+water', do: () => say(`Cold, clear and moving. You drink until it hurts and fill everything that holds water.`, null, { water: ri(5, 9) + (has('filter') ? 2 : 0) }, p.name) },
    { t: 'Fish and forage', sub: `Wits · ${odds('wits', 6)}% · food and water`, chk: ['wits', 6],
      ok: () => say('A patient hour with a line and a bent pin, then cattails and watercress along the bank. A real meal.', null, { food: ri(3, 6) + crewYield(), water: ri(3, 5), mind: 3 }, p.name),
      no: () => say('The fish are not interested. You fill the bottles anyway.', null, { water: ri(3, 5), mind: 1 }, p.name) },
    { t: 'Wash, rest, mend', sub: '+health, +mind', do: () => { heal(10); S.crew.forEach(c => healC(c, 8)); moodAll(5); say('You wash the road off. Somebody laughs, and nobody tells them to be quiet.', null, { water: ri(2, 4), mind: 6 }, p.name); } }
  ];
  scene(`${p.name}. ${pick(['Water you can hear before you see it.', 'A clear run of water between stones.', 'Reeds, a fallen log, and water moving.'])}`, ch, p.name);
}

/* ---------- shortcuts ---------- */
function crossScene(p) {
  const k = p.key, dc = 6 + Math.floor((p.risk || 3) / 2);
  const back = (t) => { S.map.leg = p.leg; S.progress = S.map.L ? Math.min(S.total, Math.round(S.map.leg * legMiles())) : S.progress; say(t + ' You will have to take the long way.', null, null, p.name); };
  const ch = [];
  if (k === 'bridge') {
    ch.push({ t: 'Thread through the cars', sub: `Stealth · ${odds('stealth', dc)}%`, chk: ['stealth', dc], ok: () => say('Car to car, low and slow, across the whole span. On the far side you let out a breath you held for a mile.', null, { mind: 2 }, p.name), no: () => { zedScene('shambler', ri(1, 3), { text: 'A car door swings open beside you. Something was waiting in it.' }); } });
    ch.push({ t: 'Climb the outside rail', sub: `Nerve · ${odds('nerve', dc + 1)}%`, chk: ['nerve', dc + 1], ok: () => say('Hand over hand along the outside of the bridge, the river below. Nobody looks down twice.', null, { mind: -2 }, p.name), no: () => { hurt(ri(8, 16), 'fall'); if (!S.over) back('A hand slips. You catch the rail, but someone drops a pack into the river.'); } });
  } else if (k === 'overpass') {
    ch.push({ t: 'Walk the car roofs', sub: `Nerve · ${odds('nerve', dc)}%`, chk: ['nerve', dc], ok: () => { heatUp(8); say('Roof to roof, a mile of dented metal. The sound carries, but you are fast.', null, null, p.name); }, no: () => { heatUp(15); zedScene(pick(['shambler', 'runner']), ri(2, 3), { text: 'The roofs boom under your boots. Hands come up from between the cars.' }); } });
    ch.push({ t: 'Search the jam as you go', sub: `Wits · ${odds('wits', dc + 1)}% · supplies`, chk: ['wits', dc + 1], ok: () => say('Glove boxes, trunks, a cooler that is still sealed. You come out the far side heavier.', null, randLoot(4), p.name), no: () => { heatUp(10); hordeScene(ri(3, 5)); } });
  } else if (k === 'tunnel') {
    ch.push({ t: 'Walk it in the dark', sub: `Nerve · ${odds('nerve', dc)}%`, chk: ['nerve', dc], ok: () => say('Seven hundred steps in the dark. Water drips. Something shifts, far off, and does not come. Light.', null, { mind: -3 }, p.name), no: () => { zedScene(pick(['crawler', 'shambler']), ri(2, 4), { text: 'Halfway in, the sound of many feet on gravel, coming the other way.' }); } });
    ch.push({ t: 'Make torches and go loud', sub: `Brawn · ${odds('brawn', dc, { melee: true })}% · scrap 1`, cost: { scrap: 1 }, chk: ['brawn', dc], o: { melee: true }, ok: () => { heatUp(10); say('Fire and noise and a fast walk. Whatever lives in there decides you are not worth it.', null, null, p.name); }, no: () => { heatUp(15); back('The torches gutter halfway in. You come back out the way you went in.'); } });
  } else {
    ch.push({ t: 'Haul the ferry across', sub: `Brawn · ${odds('brawn', dc)}%`, chk: ['brawn', dc], ok: () => say('Hand over hand on the cable, the flat little ferry crawling across the brown water.', null, { hp: -3 }, p.name), no: () => back('The cable is rusted through at the far post. It snaps with a sound like a gunshot.') });
    ch.push({ t: 'Wade the ford', sub: `Nerve · ${odds('nerve', dc + 1)}%`, chk: ['nerve', dc + 1], ok: () => say('Waist-deep and cold enough to stop your heart. Everyone makes it.', null, { mind: -2 }, p.name), no: () => { const v = pickVictim(); woundVictim(v, ri(8, 14), 'drown'); if (!S.over) say('The current takes someone off their feet. You get them back, barely, and lose some supplies.', null, { food: -2, water: 0 }, p.name); } });
  }
  ch.push({ t: 'Turn back and take the long way', sub: 'safe · no shortcut', do: () => back('You look at it a long time.') });
  scene(`${p.name}: ${CROSS[k].what}. Across it, you would save a day.`, ch, p.name);
  heatUp(CROSS[k].noise);
}

// a shortcut covers two legs in one day on foot. If you get across, the band pays for that speed in food, water and legs.
// (Dec 20, 2026: rushing every shortcut was the best way to play; see DECISIONS.md.)
const PUSH_NOTE = 'a hard push: 2 days of food & water, sore legs';
function hardPush(p) {
  if (S.over || S.map.leg < p.leg + (p.jump || 0)) return;   // turned back: no push
  if (S.tmp) S.tmp.doer = null;
  const fN = foodNeed(), wN = waterNeed();
  const short = S.res.food < fN || S.res.water < wN;
  consume(); if (S.over) return;
  S.map.march = (S.map.march || 0) + 1;
  const sore = ri(8, 12);
  S.crew.slice().forEach(c => { if (!isDog(c)) hurtC(c, sore + (c.age === 'elder' || c.age === 'child' ? 3 : 0), 'exhaust'); });
  S.tmp.noShield = true; hurt(sore, 'exhaust'); S.tmp.noShield = false; if (S.over) return;
  say(`Two legs since dawn, without stopping. Everyone eats and drinks a second day's share tonight${short ? ', and there was not enough to go round' : ''}, and nobody's legs want to stand.`, null, null, 'A Hard Push');
}

/* ---------- side quests ---------- */
function makeSideQuests() {
  const out = [];
  if (S.map.L && S.map.leg >= S.map.L) return out;
  const qid = () => 'q' + (S.map.nextId++);
  // a companion's own search
  for (const c of S.crew) {
    if (c.secret && c.secret.k === 'kin' && c.secret.known && !c.kinDone && out.length < 2)
      out.push({ id: qid(), type: 'kin', cid: c.id, name: `${c.name}'s ${c.secret.who}`, days: ri(2, 3), line: `${c.name} has been looking east every morning. Somewhere off the road is the last place their ${c.secret.who} was seen.`, lane: chance(0.5) ? 'e' : 'w' });
  }
  // the goal's clues
  const g = GOALS[S.goal.id];
  if (g && g.clue && S.goal.id !== 'drifter' && S.clue < 6 && out.length < 2 && chance(0.34))
    out.push({ id: qid(), type: 'clue', name: pick(['A radio mast', 'A burned-out checkpoint', 'A message board', 'A dead courier']), days: 2, line: 'Something out there may tell you what is really waiting at the end of the road.', lane: chance(0.5) ? 'e' : 'w' });
  // rumours
  if (out.length < 2 && chance(0.22)) {
    const kind = pick(['drop', 'armory', 'doctor', 'orchard']);
    out.push({ id: qid(), type: 'rumour', kind, truth: chance(0.7), name: { drop: 'A supply drop', armory: 'An armory', doctor: 'A doctor', orchard: 'An orchard' }[kind], days: ri(2, 3),
      line: { drop: 'A parachute came down a few miles off, days ago. People say.', armory: 'A National Guard trailer, untouched, in a ditch. Someone swore to it.', doctor: 'A doctor in a farmhouse, treating anyone who comes. A stranger said so.', orchard: 'An orchard nobody has picked. Apples, if it is true.' }[kind], lane: chance(0.5) ? 'e' : 'w' });
  }
  // someone calling for help
  if (out.length < 2 && chance(0.14))
    out.push({ id: qid(), type: 'plea', name: 'A flare to the ' + pick(['east', 'west', 'north']), days: 2, line: 'A red flare went up at dusk and came down slow. Somebody is asking for help. Somebody might be baiting a trap.', lane: chance(0.5) ? 'e' : 'w' });
  if (typeof layerSideHook === 'function') layerSideHook(out, qid);
  return out.slice(0, 3);
}
function startQuest(q) {
  S.map.side = S.map.side.filter(x => x.id !== q.id);
  S.map.questOn = q.id;
  S.map.marks.push({ leg: S.map.leg, type: 'quest', name: q.name, lane: q.lane });
  const extra = Math.max(0, q.days - 1);
  dayRun(() => {
    G.prefix = `You leave the road and follow the way to ${q.name.toLowerCase()}. `;
    queueFront([() => questScene(q)].concat(Array.from({ length: extra }, () => questTravelDay)));
  });
}
function questTravelDay() {
  // a day spent getting back: it costs food, water, and time; the Tide keeps coming. Off the main road, it also pays.
  queueFront([doCamp, doNight, doDawn, questBackDay]);
}
function questBackDay() {
  if (chance(0.3)) return roadThunk();
  const finds = [
    ['A farm pond nobody has fouled. You drink, and fill everything.', { water: ri(4, 7) }],
    ['A root cellar under a burned house. Jars, mostly unbroken.', { food: ri(3, 6) }],
    ['A car in a ditch with a first-aid kit still in the door.', { meds: 1, scrap: 1 }],
    ['A hunter\'s stand with a box of shells taped under the seat.', { ammo: ri(3, 5) }],
    ['Off the main road the land is quiet, and you walk back slower than you need to.', { mind: 5, water: ri(2, 3) }]
  ];
  const f = pick(finds);
  say('The way back. ' + f[0], null, f[1], 'Off the Road');
}
function questScene(q) {
  if (q.type === 'kin') { const c = S.crew.find(x => x.id === q.cid); if (!c) return say('The person this was for is gone. You go anyway, and find nothing, and walk back.', null, { mind: -4 }); c.kinDone = 'went'; remember(c, `You left the road for my ${c.secret.who}. I won't forget it.`); loyC(c, 10); return kinVisit(c); }
  if (q.type === 'clue') { S.clue++; const g = GOALS[S.goal.id]; return g.clue(); }
  if (q.type === 'rumour') return rumourScene(q);
  if (q.type === 'plea') return pleaScene(q);
  if (typeof layerQuestScene === 'function') return layerQuestScene(q);
}
function kinVisit(c) {
  // the original's kin detour, without starting a new day (the quest already did)
  const _dr = dayRun; dayRun = f => f();
  try { kinDetour(c); } finally { dayRun = _dr; }
}
function rumourScene(q) {
  if (!q.truth) {
    const r = rnd();
    if (r < 0.4) return say(pick(['Nothing. A burned square of grass and a lot of footprints that are not yours. Someone else heard the same story.', 'It was true once. Now it is an empty place with a story attached.']), null, { mind: -5 }, q.name);
    if (r < 0.75) return zedScene(pick(['shambler', 'runner']), ri(2, 4), { text: 'The story was bait, and the dead found it first.' });
    return hordeScene(ri(3, 5), { text: 'The story drew more than you. A slow crowd of the dead stands where the promise was.' });
  }
  if (q.kind === 'drop') return say('A pallet under a torn orange canopy, half buried in weeds. Rations, water bags, a medical kit with the seal unbroken.', null, { food: ri(6, 10), water: ri(6, 10), meds: ri(1, 3) }, q.name);
  if (q.kind === 'armory') { const g = FINDABLE.filter(x => ['rifle', 'shotgun', 'pistol', 'crossbow'].includes(x) && !S.gear[x]); if (g.length) giveGear(pick(g)); return say('The trailer is on its side in the ditch, padlock rusted shut. A crowbar and twenty minutes.', null, { ammo: ri(6, 12) }, q.name); }
  if (q.kind === 'doctor') { treatAll(); S.crew.forEach(c => { if (c.bite && c.bite.hidden && chance(0.5)) { c.bite.hidden = false; note(`The doctor finds a bite on ${c.name}.`); } }); return say('An old man with steady hands and a kitchen full of boiled instruments. He treats everyone, asks for nothing, and tells you which of you he is worried about.', null, { meds: 1, mind: 5 }, q.name); }
  return say('Rows of trees heavy with fruit nobody picked. You eat until you are sick and fill every bag.', null, { food: ri(8, 12), mind: 6 }, q.name);
}
function pleaScene(q) {
  const trap = chance(0.3);
  const ch = [
    { t: 'Go in openly', sub: `Charm · ${odds('charm', 7)}%`, chk: ['charm', 7], ok: () => trap ? ambushFight('Three men step out from behind the truck, rifles up. The flare was bait.') : recruitPlea(), no: () => trap ? ambushFight('Three men step out from behind the truck, rifles up. The flare was bait.') : say('Whoever sent it is gone. Tracks, a dropped shoe, blood. You were too late.', null, { mind: -6 }, q.name) },
    { t: 'Circle round first', sub: `Stealth · ${odds('stealth', 7)}%`, chk: ['stealth', 7], ok: () => trap ? say('You see them before they see you: three men behind a truck, waiting for whoever comes to the flare. You leave them waiting.', null, { mind: 2 }, q.name) : recruitPlea(), no: () => trap ? ambushFight('Three men step out from behind the truck, rifles up. The flare was bait.') : say('By the time you get round, whoever it was has gone.', null, { mind: -4 }, q.name) }
  ];
  scene('The flare came down near a farm truck in a field. Somebody is waving, or somebody wants you to think so.', ch, q.name);
}
function recruitPlea() {
  const c = makeCrew({ loy: ri(55, 75) });
  const ok = addCrew(c);
  if (ok !== false) remember(c, 'You came for me when I sent up the flare. Nobody else came.');
  say(`${c.name}, a ${c.roleN}, alone, with a broken ankle splinted to a broom handle. They cry when they see you. They are coming with you.`, null, { mind: 5 }, 'Someone Answered');
}

/* ---------- the Tide ---------- */
function tideGap() { return S.map.leg - S.map.tide; }
function tideTick() {
  if (!S.map || S.mode !== 'journey') return;
  let step = TIDE_STEP + (S.heat >= 60 ? TIDE_LOUD : 0) - (S.map.drove ? 0.5 : 0);
  S.map.tide = Math.min(S.map.tide + Math.max(0, step), S.map.L ? S.map.L - 1 : 1e9);
  S.map.drove = false;
  S.map.caught = S.map.tide >= S.map.leg - 0.01;
}
function tideNight() {
  // the Tide reaches you: a horde night, and in the morning you must move on
  S.map.mustMove = true;
  S.map.tide = S.map.leg - 0.5;
  hordeScene(ri(6, 10), { text: `The Tide catches up in the night. First one shape at the edge of ${here() ? here().name : 'camp'}, then the edge itself moving, a slow brown flood of the dead coming through the dark.` });
}
