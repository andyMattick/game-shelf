/* ===== DEAD RECKONING — run generation & the daily loop ===== */

const VEH = {
  car: { n: 'car', fuel: 3, mi: [40, 58], heat: 8, seats: 4 },
  truck: { n: 'pickup truck', fuel: 4, mi: [36, 52], heat: 10, seats: 3 },
  van: { n: 'van', fuel: 4, mi: [34, 50], heat: 9, seats: 8 },
  moto: { n: 'motorcycle', fuel: 2, mi: [44, 64], heat: 10, seats: 2 },
  bike: { n: 'bicycle', fuel: 0, mi: [20, 28], heat: 0, seats: 1 }
};
const SCEN_GEAR = { farm: ['shotgun'], camping: ['knife', 'flash'], office: ['flash'], school: ['bat'], bus: ['map'], hospital: ['firstaid'], highway: ['crowbar'] };
const TIES = ['your neighbor from down the hall', 'a coworker you barely knew', 'a stranger you shared a stairwell with', 'someone you met three days ago', 'a friend from before', 'your cousin', 'the person in the next cot'];

function blankState(seed) {
  return {
    v: 1, seed, rng: seed | 0, name: 'Survivor', bg: '', perk: '', scen: '', day: 1, season0: 0, season: 0, weather: 'clear', mode: 'journey',
    stats: { brawn: 2, nerve: 2, wits: 2, stealth: 2, charm: 2 }, xp: {},
    res: { food: 0, water: 0, ammo: 0, meds: 0, fuel: 0, scrap: 0 },
    hp: 100, hpMax: 100, mind: 75, heat: 0, fever: 0, bite: null, immune: false,
    crew: [], fallen: [], gear: {}, items: { molotov: 0, trap: 0 }, veh: null,
    miles: 0, progress: 0, total: 120, regionSeq: [], region: 'suburb',
    goal: { id: 'drifter' }, clue: 0, base: null, ration: 'full', camp: {}, tmp: {},
    flags: {}, n: { kills: 0, met: 0, lost: 0, mercy: 0, cruel: 0, helped: 0, betrayed: 0, journal: 0, fires: 0, raids: 0, cult: 0 },
    seen: {}, log: [], delta: [], notes: [], report: [], over: false, ending: null, cause: null, nextId: 1, hungry: 0, thirsty: 0
  };
}

function rollRun(name, bgId, seed) {
  seed = (seed != null ? seed : Math.floor(Math.random() * 4294967295)) >>> 0;
  S = blankState(seed);
  G.queue = []; G.cur = null; G.prefix = ''; G.pendingCheck = null;
  const bg = BACKGROUNDS.find(b => b.id === bgId) || pick(BACKGROUNDS);
  S.name = (name || '').trim() || 'Survivor'; S.bg = bg.id; S.perk = bg.perk;
  for (const k in bg.stats) S.stats[k] += bg.stats[k];
  const sc = pick(SCENARIOS); S.scen = sc.id;
  S.season0 = ri(0, 3); S.season = S.season0;
  for (const k in sc.res) S.res[k] = sc.res[k];
  for (const k in bg.res) S.res[k] = (S.res[k] || 0) + bg.res[k];
  S.res.food = Math.max(S.res.food, 3); S.res.water = Math.max(S.res.water, 3);
  bg.gear.concat(SCEN_GEAR[sc.id] || []).forEach(g => { S.gear[g] = true; });
  if (sc.id === 'camping' && !S.gear.knife) S.gear.knife = true;
  if (S.gear.rifle || S.gear.shotgun) S.res.ammo = Math.max(S.res.ammo, 4);
  if (sc.veh) S.veh = { kind: sc.veh, cond: ri(55, 90) };
  S.immune = chance(0.04);
  // crew
  const nCrew = ri(sc.crew[0], sc.crew[1]);
  for (let i = 0; i < nCrew; i++) { const c = makeCrew({ loy: ri(45, 70) }); c.tie = pick(TIES); S.crew.push(c); S.n.met++; if (c.secret && c.secret.k === 'immune') c.immune = true; }
  if (sc.dog && chance(sc.dog)) { const d = makeCrew({ dog: true }); S.crew.push(d); S.n.met++; }
  if (S.veh) { const seats = VEH[S.veh.kind].seats - 1; while (S.crew.length > seats) { const x = S.crew.pop(); S.n.met--; } }
  { const e = eaters(); S.res.food = Math.max(S.res.food, Math.ceil(e * 4)); S.res.water = Math.max(S.res.water, Math.ceil(e * 4)); }
  // goal
  const ids = Object.keys(GOALS);
  const gid = ids.length ? wpick(ids, id => GOALS[id].w || 1) : 'drifter';
  S.goal = { id: gid };
  if (GOALS[gid] && GOALS[gid].setup) GOALS[gid].setup();
  const n = Math.ceil(S.total / 14) + 2;
  S.regionSeq = genRegions(Math.min(n, 30), sc.region, S.goal.endRegion);
  S.region = regionAt(0);
  S.nextId = S.nextId || 1;
  return S;
}

function startRun() {
  const sc = SCENARIOS.find(x => x.id === S.scen);
  G.queue = [];
  const g = GOALS[S.goal.id];
  const pitch = g && g.pitch ? g.pitch() : 'You have no destination. Only a direction, and the reason to keep moving is that stopping has stopped being an option.';
  S.pitch = pitch;
  const crewLine = S.crew.length ? `With you: ${listNames(S.crew.map(c => `${c.name} (${c.roleN})`))}.` : 'You are alone.';
  show({
    head: sc.n, text: sc.text + '\n\n' + crewLine,
    choices: [{
      t: 'Continue', do: () => show({ head: 'Why you keep moving', text: pitch, choices: [{ t: 'Step out', do: hub }] })
    }]
  });
}

/* ---------- flavor ---------- */
const DAWN = {
  clear: ['Cold light, thin and clean. The sky does not know.', 'A pale dawn, quiet enough to hear your own pulse.', 'The sun comes up like nothing happened.'],
  rain: ['Rain drums the roofs. Every sound you make is hidden by it, and so is every sound they make.', 'A grey, soaking dawn. The streets run like creeks.'],
  fog: ['Fog erases everything past arm\'s length. Something moves inside it, or the fog does.', 'A thick white morning. Sound carries strangely.'],
  storm: ['Thunder rolls over the empty land. Rain comes sideways.', 'The storm wakes you before dawn and does not let up.'],
  heat: ['The sun is already hard at seven in the morning. The air smells of hot tar and old rot.', 'Heat shimmers off the road. You taste salt.'],
  cold: ['Your breath hangs in the air. Everything is stiff with frost.', 'A bitter cold has settled over everything.'],
  snow: ['Snow in the night, soft and total. Footprints will show. So will theirs.', 'The world is white, silent, and cruelly clear.']
};
function rollWeather() {
  const w = [
    [['clear', 3], ['rain', 3], ['fog', 1], ['storm', 1]],
    [['clear', 4], ['heat', 3], ['storm', 1.5], ['rain', 1], ['fog', 0.5]],
    [['clear', 3], ['rain', 3], ['fog', 2], ['storm', 1], ['cold', 1]],
    [['cold', 4], ['snow', 3], ['clear', 2], ['fog', 1]]
  ][S.season];
  return wpick(w, x => x[1])[0];
}
function baseShelter() { return clamp(REG().shelter + (S.veh && S.veh.kind !== 'bike' ? 1 : 0), 0, 2); }
function eaters() { return 1 + S.crew.reduce((s, c) => s + (isDog(c) ? 0.5 : c.age === 'child' ? 0.75 : 1), 0) + ((S.base && S.base.folk) || 0); }
function foodNeed() { return Math.ceil(eaters() * 0.75 * (S.ration === 'lean' ? 0.6 : 1) * (perk('cook') ? 0.85 : 1)); }
function waterNeed() { return Math.ceil(eaters() * 0.8 * (S.weather === 'heat' ? 1.25 : 1)); }
function crewYield() { return Math.min(3, ableCrew().length); }

function statusLines() {
  const L = [];
  if (S.bite) L.push(`The bite on your ${S.bite.limb ? pick(['arm', 'leg']) : 'side'} throbs. The fever is climbing. It will not be long.`);
  else if (S.fever) L.push('A fever sits behind your eyes.');
  const dF = Math.floor(S.res.food / foodNeed()), dW = Math.floor(S.res.water / waterNeed());
  if (dF <= 0 || dW <= 0) L.push(dW <= 0 ? 'There is no water. That is the only thing you can think about.' : 'There is nothing left to eat.');
  else if (dF <= 1 || dW <= 1) L.push('You are down to the last day of ' + (dW <= 1 && dF <= 1 ? 'food and water' : dW <= 1 ? 'water' : 'food') + '.');
  const hurtC_ = S.crew.filter(c => c.hp < 40);
  if (hurtC_.length) L.push(listNames(hurtC_.map(c => c.name)) + (hurtC_.length > 1 ? ' are' : ' is') + ' badly hurt.');
  if (S.crew.some(c => c.mood < 25)) L.push('Morale is thin.');
  if (S.mind < 25) L.push('Your thoughts keep sliding sideways.');
  if (S.heat >= 60) L.push('You have been noisy. Somewhere, something is turning toward you.');
  return L;
}
function morningText() {
  let t = pick(DAWN[S.weather] || DAWN.clear);
  if (chance(0.55)) t += ' ' + pick(REG().look);
  const L = statusLines();
  return t + (L.length ? '\n\n' + L.join(' ') : '');
}

/* ---------- hub ---------- */
function hub() {
  if (!S || S.over) return;
  if (S.mode === 'settlement' && SETTLE.hub) return SETTLE.hub();
  G.queue = [];
  S.tmp = {};
  S.camp = { fort: 0, watch: 0, trap: 0, fire: false, dark: false, shelter: baseShelter() };
  if (S.flags.haven && S.flags.haven.at !== S.progress) S.flags.haven = null;
  if (G.ui && G.ui.save) G.ui.save(serialize());
  const ch = [];
  const veh = S.veh && VEH[S.veh.kind];
  if (veh) {
    const need = veh.fuel;
    ch.push({
      t: `Drive on (${veh.n})`, sub: `~${veh.mi[0]}–${veh.mi[1]} mi · ${need ? 'fuel −' + need : 'no fuel'}`, grp: 'travel', gl: 'Travel',
      dis: () => (S.crew.length + 1 > veh.seats ? 'Not enough seats' : need > S.res.fuel ? 'Out of fuel' : S.veh.cond < 12 ? 'Too damaged to run' : ''), do: () => actTravel('drive')
    });
  }
  const vehOnly = veh && S.res.fuel >= veh.fuel && S.crew.length + 1 <= veh.seats && S.veh.cond >= 12;
  ch.push({ t: 'Hurry', sub: '12–16 mi · loud', grp: 'travel', gl: veh ? '' : 'Travel on foot', do: () => actTravel('hurry') });
  ch.push({ t: 'Steady', sub: '8–11 mi', grp: 'travel', do: () => actTravel('steady') });
  ch.push({ t: 'Careful', sub: '5–8 mi · stealthy', grp: 'travel', do: () => actTravel('careful') });
  ch.push({ t: 'Scavenge nearby', sub: 'loot, risk', do: actScavenge });
  ch.push({ t: 'Hunt & forage', sub: 'food, water', do: actForage });
  ch.push({ t: 'Hole up and rest', sub: 'heal, quiet', do: actRest });
  if (S.crew.length) ch.push({ t: 'Tend the crew', sub: 'talk, treat', do: actTend });
  ch.push({ t: 'Craft & repair', sub: 'scrap', do: actCraft });
  ch.push({ t: 'Study the route', sub: has('radio') || perk('radio') ? 'radio, scout' : 'scout', do: actStudy });
  if (S.flags.haven && S.flags.haven.at === S.progress) ch.unshift({ t: 'Settle here', sub: S.flags.haven.h.n, cls: 'special', do: () => { if (SETTLE.start) SETTLE.start(S.flags.haven); else say('The place is yours to hold, but there is no one left to hold it with.'); } });
  if (S.bite && S.crew.length) ch.push({ t: 'Walk away from the crew', sub: 'spare them what is coming', cls: 'dark', do: confirmWalkaway });
  show({ text: morningText(), head: `Day ${S.day}`, hub: true, choices: ch });
}
function confirmWalkaway() {
  scene('You could go now, quietly, before it takes you. They would wake to an empty bedroll and a choice you spared them. Once you go, there is no coming back.', [
    { t: 'Walk away', do: () => endRun('d_walkaway') }, { t: 'Stay a while longer', do: hub }
  ], 'The Last Choice');
}
function dayRun(first) { G.queue = [first, doCamp, doNight, doDawn]; next(); }
function queueFront(arr) { G.queue.unshift.apply(G.queue, arr); }

/* ---------- travel ---------- */
function travelLine(mi, how, changed) {
  const r = REG();
  const verbs = { hurry: 'You push hard', steady: 'You make steady time', careful: 'You move slow and low', drive: 'The engine carries you' };
  let t = `${verbs[how]}, ${mi} miles through ${r.n}.`;
  if (changed) t += ` The landscape changes: ${r.n}.`;
  return t + ' ';
}
function actTravel(how) {
  dayRun(() => {
    let mi, evs, byVeh = how === 'drive';
    if (byVeh) {
      const v = VEH[S.veh.kind];
      mi = ri(v.mi[0], v.mi[1]); addRes('fuel', -v.fuel); S.veh.cond -= ri(1, 6); heatUp(v.heat); S.tmp.drove = true;
      evs = 1 + (chance(0.45) ? 1 : 0);
    } else {
      mi = { hurry: ri(12, 16), steady: ri(8, 11), careful: ri(5, 8) }[how];
      if (S.hp < 35) mi = Math.round(mi * 0.7);
      if (S.crew.some(c => c.age === 'child' || c.age === 'elder')) mi = Math.round(mi * 0.9);
      evs = how === 'hurry' ? (chance(0.4) ? 2 : 1) : how === 'steady' ? 1 : (chance(0.6) ? 1 : 0);
      if (how === 'careful') S.tmp.stealth = 2;
      if (how === 'hurry') { S.tmp.stealth = -1; mind(-2); heatUp(4); }
    }
    if (S.weather === 'storm') mi = Math.round(mi * 0.6);
    if (S.weather === 'snow') mi = Math.round(mi * 0.8);
    S.progress += mi; S.miles += mi;
    const reg = regionAt(S.progress);
    const changed = reg !== S.region; S.region = reg;
    if (S.flags.haven && S.flags.haven.at !== S.progress) S.flags.haven = null;
    const wp = { woods: 0.6, farmland: 0.6, coast: 0.55, suburb: 0.4, town: 0.35, highway: 0.28, industrial: 0.18, city: 0.15 }[S.region] || 0.3;
    let pre = travelLine(mi, how, changed);
    if (chance(wp)) { addRes('water', ri(1, 3) + (has('filter') ? 1 : 0)); pre += 'You refill at ' + pick(['a creek', 'a rain barrel', 'a broken hydrant', 'a roadside spring', 'a dripping gutter']) + '. '; }
    if (!byVeh && chance(0.14)) { addRes('food', ri(1, 2)); pre += 'You turn up a few edible things along the way. '; }
    G.prefix = pre;
    const list = [];
    for (let i = 0; i < evs; i++) list.push(roadThunk);
    if (!evs) list.push(quietStretch);
    list.push(() => { if (S.crew.length && chance(0.18)) crewEventTick('day'); });
    list.push(arrivalCheck);
    queueFront(list);
  });
}
function arrivalCheck() {
  if (S.goal.id !== 'drifter' && S.progress >= S.total && !S.flags.finaleDone) {
    S.flags.finaleDone = true;
    const g = GOALS[S.goal.id];
    if (g && g.finale) { g.finale(); return; }
  }
}
function roadThunk() {
  const g = GOALS[S.goal.id];
  if (g && g.clue && S.goal.id !== 'drifter' && (S.clue < 6) && chance(0.15 + S.progress / S.total * 0.12)) { S.clue++; g.clue(); return; }
  const e = drawEvent('road');
  if (e) runEvent(e);
}
function quietStretch() {
  scene(pick([
    'The road gives you nothing today but distance, and that is a kind of gift.',
    'Nothing finds you. You walk with the wind and a nervous gratitude.',
    'A long, ordinary stretch. Birds, once. A dog barking, far off, then not.'
  ]), [
    { t: 'Keep moving', sub: '+3 mi', do: () => { S.progress += 3; S.miles += 3; say('You use the quiet to cover a little more ground.'); } },
    { t: 'Search the verge', sub: 'Wits · ' + odds('wits', 6) + '%', chk: ['wits', 6], ok: () => { const k = pick(['food', 'water', 'scrap', 'scrap']); say('Along the edge of the road, half-hidden in the weeds, a dropped pack. Someone\'s last mistake is your luck.', null, { [k]: ri(1, 3) }); }, no: () => say('Nothing but weeds, glass, and a single shoe.') },
    { t: 'Rest the legs', sub: 'quiet', do: () => say('You sit in the shade of a dead sign and let your pulse come down.', null, { mind: 4, hp: 4 }) }
  ], 'A Quiet Stretch');
}

/* ---------- events engine ---------- */
function drawEvent(k, only) {
  const list = EVENTS.filter(e => e.k === k && (!e.reg || e.reg.includes(S.region)) && (!e.when || e.when()) && (!only || only(e)));
  if (!list.length) return null;
  return wpick(list, e => (e.w || 1) * (S.seen[e.id] ? Math.pow(e.rep != null ? e.rep : 0.45, S.seen[e.id]) : 1) * (e.heat ? 1 + S.heat / e.heat : 1));
}
function runEvent(e) { S.seen[e.id] = (S.seen[e.id] || 0) + 1; e.run(); }

/* ---------- scavenge / forage / rest / tend / craft / study ---------- */
function actRest() {
  dayRun(() => {
    S.crew.forEach(c => { healC(c, 15); moodC(c, 4); c.fever = 0; });
    S.fever = Math.max(0, S.fever - 1);
    heatUp(-12);
    const e = chance(0.35) ? drawEvent('rest') : null;
    if (e) { fx({ hp: 20, mind: 8 }); runEvent(e); return; }
    say(pick([
      'You hole up and let the hours pass. The walls hold. Somewhere in the afternoon you realize you are not holding your breath any more.',
      'A day of nothing. You mend what can be mended, count what is left, and sleep like someone who has been owed it.',
      'You keep the curtains drawn and the voices low. By evening you feel nearly human.'
    ]), null, { hp: 20, mind: 8 }, 'Rest');
  });
}
function actTend() {
  const ch = S.crew.map(c => ({
    t: c.name, sub: `${c.roleN} · ${moodWord(c)} · HP ${c.hp}`, do: () => crewTalk(c)
  }));
  ch.push({ t: 'Never mind', do: hub });
  scene('Who do you spend the day with?', ch, 'Crew');
}
function moodWord(c) { return c.loy >= 80 ? 'devoted' : c.loy >= 55 ? 'steady' : c.loy >= 35 ? 'wavering' : 'resentful'; }
function actCraft() {
  const rec = [
    { t: 'Molotov', sub: '2 scrap, 1 fuel', cost: { scrap: 2, fuel: 1 }, f: () => { S.items.molotov++; return 'A bottle, a rag, a little fuel. You wedge it carefully into the pack.'; } },
    { t: 'Alarm line & trap', sub: '2 scrap', cost: { scrap: 2 }, f: () => { S.items.trap++; return 'Tin cans on wire, a snapped branch under the doormat. It will not stop anything, but it will tell you.'; } },
    { t: 'Water filter', sub: '3 scrap', cost: { scrap: 3 }, dis: () => (has('filter') ? 'Already have one' : ''), f: () => { giveGear('filter'); return 'Sand, charcoal, cloth, a cut bottle. Dirty water becomes mostly drinkable.'; } },
    { t: 'Patch yourself up', sub: '1 scrap · heal', cost: { scrap: 1 }, f: () => { heal(18); if (S.fever) S.fever = Math.max(0, S.fever - 1); return 'Clean cloth, tape, a boiled needle. You are not good as new, but good enough.'; } },
    { t: 'Repair the ' + (S.veh ? VEH[S.veh.kind].n : 'vehicle'), sub: '3 scrap', cost: { scrap: 3 }, dis: () => (!S.veh ? 'No vehicle' : ''), f: () => { S.veh.cond = Math.min(100, S.veh.cond + (perk('mech') ? 45 : 30)); return 'You rebuild what you can: belts, hoses, a tire patch. It will run.'; } }
  ];
  const ch = rec.map(r => ({ t: r.t, sub: r.sub, cost: r.cost, dis: r.dis, do: () => dayRun(() => say(r.f(), null, null, 'Workbench')) }));
  ch.push({ t: 'Never mind', do: hub });
  scene('The light is good enough to work by. What do you make?', ch, 'Craft & Repair');
}
function actStudy() {
  const ch = [];
  if (has('radio') || perk('radio')) ch.push({ t: 'Work the radio', sub: 'Wits', do: () => dayRun(radioSession) });
  ch.push({
    t: has('binoc') ? 'Scout with binoculars' : 'Climb for a view', sub: 'reveals what\'s ahead', do: () => dayRun(() => {
      S.flags.scouted = S.day;
      const nxt = REGIONS[regionAt(S.progress + 20)].n;
      const hav = chance(0.45);
      if (hav) S.flags.havenNear = S.day;
      say(`From a high place you read the land. Ahead: ${nxt}. ${hav ? 'There is a defensible-looking place to the side of your route, possibly worth a look.' : 'No obvious refuge, but you map the quieter approaches.'} You will move more cleverly tomorrow.`, null, { mind: 3 }, 'Scouting');
      S.tmp.stealth = 0;
    })
  });
  ch.push({ t: 'Never mind', do: hub });
  scene('You use the day to read the terrain, and the air.', ch, 'Study the Route');
}
function radioSession() {
  const r = check('wits', 7, { bonus: perk('radio') ? 3 : 0 });
  G.pendingCheck = r;
  const g = GOALS[S.goal.id];
  if (r.ok) {
    if (g && g.clue && S.goal.id !== 'drifter' && chance(0.55)) { S.clue++; g.clue(true); return; }
    const t = pick([
      ['A voice reads grid coordinates, flat and exhausted. You write them down. They belong to somewhere you already passed.', { mind: 2 }],
      ['A cheerful recording, looping. "This is a test of the emergency broadcast system." You listen to all of it, and that is a mistake.', { mind: -4 }],
      ['Two voices in an argument over a trade. You learn a market is a day\'s walk north. You also learn what they do to people who short them.', { scrap: 1 }],
      ['Faint, very faint, a woman reading names. A roll call of the dead. You listen until the battery fails.', { mind: -5 }],
      ['A man describing, in perfect detail, a safe route through the next valley. You decide to believe him.', { mind: 4 }]
    ]);
    say(t[0], null, t[1], 'The Dial');
  } else say('Static, static, a snatch of music, static. You waste the afternoon and some of the batteries.', null, { mind: -2 }, 'The Dial');
}

/* ---------- camp ---------- */
const CAMP_LOC = {
  suburb: ['the second floor of a quiet house', 'a basement with one door', 'a church hall with the pews stacked against the door'],
  town: ['the back room of a hardware store', 'a bank vault, door ajar', 'an upstairs apartment above a pharmacy'],
  highway: ['the cab of a stalled truck', 'under an overpass', 'the back of a jackknifed trailer'],
  woods: ['a hollow beneath a rock ledge', 'a hunter\'s blind in the pines', 'a creek bank screened by laurel'],
  farmland: ['a hayloft with the ladder drawn up', 'a root cellar', 'a silo with one way in'],
  industrial: ['a locked equipment cage', 'a catwalk above a flooded floor', 'a rail car with the door pulled shut'],
  city: ['the fifth floor of an office tower', 'a parking garage ramp, tripwired', 'a rooftop with a drawn-up ladder'],
  coast: ['a beached trawler', 'a boathouse with the doors braced', 'a dune hollow, wind-blocked']
};
function doCamp() {
  const loc = pick(CAMP_LOC[S.region]);
  const ch = [];
  ch.push({ t: 'Light a fire', sub: '+mind · +crew mood · noise', do: () => { S.camp.fire = true; S.n.fires++; mind(5); moodAll(6); heatUp(12); campEnd('Warmth, shadows, a pot of something hot. For an hour you remember being a person. Smoke, though, is a flag.'); } });
  ch.push({ t: 'Dark camp', sub: 'quiet · colder', do: () => { S.camp.dark = true; mind(-2); moodAll(-2); heatUp(-8); campEnd('No fire. No light. You eat cold and listen. The night will be long and nobody will know you are here.'); } });
  ch.push({ t: 'Fortify the door', sub: '2 scrap · much safer', cost: { scrap: 2 }, do: () => { S.camp.fort = perk('build') ? 2 : 1; campEnd('Furniture, wire, a wedge under the door. If it comes to it, you will have a few seconds more than you would have had.'); } });
  ch.push({ t: 'Set the alarm line', sub: '1 trap · safer', dis: () => (S.items.trap < 1 ? 'No trap crafted' : ''), do: () => { S.items.trap--; S.camp.trap = 1; campEnd('Cans on a wire across the approach. A small cold comfort.'); } });
  ch.push({ t: 'Stand watch yourself', sub: 'safer · mind −', do: () => { S.camp.watch = 1; mind(-5); campEnd('You take the long hours yourself. The dark gets to know you.'); } });
  if (S.crew.length) ch.push({ t: 'Sit with the crew', sub: 'a conversation', do: () => { if (!crewEventTick('talk')) campEnd('You sit in the quiet with the others. Nobody says what everybody is thinking, and it helps.'); else S.camp.talked = true; } });
  ch.push({ t: 'Treat the wounded', sub: '1 meds · heal', cost: { meds: 1 }, dis: () => (S.hp >= S.hpMax - 5 && !S.fever && !S.crew.some(c => c.hp < c.hpMax - 15 || c.fever) ? 'No one needs it' : ''), do: () => { treatAll(); campEnd('You clean wounds, pack them, and swallow what antibiotics there are. It will not fix everything, but it will keep infection at bay.'); } });
  ch.push({ t: 'Write in the notebook', sub: '+mind', dis: () => (has('journal') ? '' : 'No notebook'), do: () => { S.n.journal++; mind(7); campEnd('You write down the day, the names, the number. Somebody should remember this. It might as well be you.'); } });
  ch.push({ t: 'Sleep early', sub: 'heal a little', do: () => { heal(8); S.crew.forEach(c => healC(c, 6)); mind(2); campEnd('You sleep before the light is gone. It does not feel like cowardice. It feels like the only sensible thing.'); } });
  show({ head: 'Evening', text: `Dusk. You settle in ${loc}, ${S.weather === 'rain' || S.weather === 'storm' ? 'rain hammering the roof' : S.weather === 'snow' ? 'snow whispering on the glass' : S.weather === 'cold' ? 'breath fogging' : 'the light leaving'}. How will you spend the evening?`, choices: ch, camp: true });
}
function treatAll() {
  const m = perk('medic') ? 12 : 0;
  heal(25 + m); S.fever = 0;
  S.crew.forEach(c => { healC(c, 25 + m); c.fever = 0; });
}
function campEnd(t) { say(t, null, null, 'Night Falls'); }

/* ---------- night ---------- */
function doNight() {
  const c = S.camp;
  const dog = S.crew.some(isDog);
  let risk = 0.14 + S.heat / 250 + REG().z * 0.035 + S.day * 0.0015 - c.fort * 0.06 - c.trap * 0.07 - c.watch * 0.06 - c.shelter * 0.04
    + (S.weather === 'storm' ? 0.05 : 0) + (c.fire ? 0.04 : 0) - (dog ? 0.05 : 0);
  risk = clamp(risk, 0.04, 0.66);
  if (chance(risk)) { const e = drawEvent('night'); if (e) { runEvent(e); return; } }
  if (S.crew.length && chance(0.3)) crewEventTick('night');
  // exposure
  if ((S.weather === 'cold' || S.weather === 'snow') && !c.fire && c.shelter < 1 && chance(0.7)) {
    const d = ri(5, 10);
    S.crew.slice().forEach(x => hurtC(x, Math.round(d * 0.7), 'cold'));
    if (hurt(d, 'cold')) return;
    say('The cold finds you in the small hours, gets under every layer. By dawn you are stiff and slow.', null, null, 'Exposure');
  }
}

/* ---------- dawn ---------- */
function doDawn() {
  S.day++;
  S.season = (S.season0 + Math.floor((S.day - 1) / 30)) % 4;
  S.weather = rollWeather();
  S.report = [];
  S.tmp = {};
  consume(); if (S.over) return;
  // natural recovery
  if (!S.fever && S.hungry === 0 && S.thirsty === 0 && S.ration === 'full') { heal(3); S.crew.forEach(c => { if (!c.fever) healC(c, 3); }); }
  // fever
  if (S.fever > 0) { S.fever--; hurt(5, 'sepsis'); if (S.over) return; mind(-2); }
  for (const c of S.crew.slice()) if (c.fever) { c.fever--; if (hurtC(c, 5, 'sepsis')) continue; }
  // heat & weather
  heatUp(-(S.camp.dark ? 18 : 12));
  if (S.weather === 'rain' || S.weather === 'storm') { addRes('water', ri(0, 2)); }
  // morale
  S.crew.forEach(c => { if (S.hungry || S.thirsty) moodC(c, -8); if (c.mood > 65) loyC(c, 1); if (c.mood < 30) loyC(c, -3); moodC(c, c.mood > 60 ? -1 : 1); });
  if (S.mind <= 0) { die('hollow'); return; }
  if (S.mind <= 10 && S.hp <= 22 && chance(0.3)) { die('exhaust'); return; }
  // bite clocks
  if (S.bite) {
    S.bite.left--;
    if (S.bite.left <= 0) { turnPlayer(); if (S.over) return; }
  }
  for (const c of S.crew.slice()) {
    if (c.bite) { c.bite.left--; if (c.bite.left <= 0) { push(() => turnCrew(c)); } }
  }
  if (S.mode === 'settlement' && SETTLE.dawn) SETTLE.dawn();
  if (S.mode === 'journey') crewDawn();
}
function consume() {
  const nF = foodNeed(), nW = waterNeed();
  const eF = Math.min(nF, S.res.food), eW = Math.min(nW, S.res.water);
  addRes('food', -eF); addRes('water', -eW);
  const crewAll = S.crew.slice();
  if (eF < nF) {
    S.hungry++;
    const d = 5 + S.hungry * 3;
    if (hurt(d, 'starve')) return;
    crewAll.forEach(c => hurtC(c, d, 'starve'));
    mind(-4);
  } else S.hungry = 0;
  if (eW < nW) {
    S.thirsty++;
    const d = 8 + S.thirsty * 4;
    if (hurt(d, S.weather === 'heat' ? 'heat' : 'thirst')) return;
    crewAll.forEach(c => hurtC(c, d, 'thirst'));
    mind(-6);
  } else S.thirsty = 0;
  if (S.ration === 'lean' && eF >= nF) moodAll(-2);
}

/* ---------- bites & turning ---------- */
function bitePlayer() {
  if (S.bite) return;
  S.bite = { left: ri(2, 4), limb: chance(0.55), known: false, hidden: false };
  push(biteScene);
}
function biteScene() {
  const ch = [];
  if (S.bite.limb) ch.push({
    t: 'Cut it off', sub: `needs 1 meds · Wits ${odds('wits', 9, { bonus: (perk('medic') ? 3 : 0) })}%`, cost: { meds: 1 }, chk: ['wits', 9], o: { bonus: (perk('medic') ? 3 : 0) },
    ok: () => { S.bite = null; S.flags.amputee = true; S.stats.brawn = Math.max(1, S.stats.brawn - 1); S.hp = Math.max(6, S.hp - 34); S.delta.push({ k: 'hp', v: -34 }); mind(-12); say('You or someone steady does what must be done. The scream is not yours, it belongs to the world. You pass out, and wake, and you are still yourself. The infection is gone with the limb.', null, null, 'Survived'); },
    no: () => { S.hp = Math.max(6, S.hp - 24); mind(-12); say('You were too slow. The knife, the pain, the blood, and the fever is already past the cut. You are still bitten, and now you are bleeding as well.', null, null, 'Too Late'); }
  });
  if (S.crew.length) ch.push({ t: 'Tell the crew', sub: 'trust them', do: () => crewReactBite() });
  ch.push({ t: 'Say nothing', sub: 'hide it', do: () => { S.bite.hidden = true; say('You pull the sleeve down and say it was a branch. Your hand does not shake, which is the first lie you tell with your body.', null, null, 'Hidden'); } });
  if (!S.crew.length) ch[ch.length - 1].t = 'Keep going';
  scene(`Teeth. You feel it before you see it. The skin is broken, and it is not a scratch. You know exactly what this is. Two days, three, maybe four.${S.immune ? ' Something in you, deep down, is oddly calm.' : ''}`, ch, 'Bitten');
}
function crewReactBite() {
  S.bite.known = true;
  const avg = S.crew.reduce((s, c) => s + c.loy, 0) / S.crew.length;
  if (avg < 35) {
    S.crew.forEach(c => { c.mood = 5; });
    const left = S.crew.slice(); S.crew = [];
    say(`${listNames(left.map(c => c.name))} look at you the way you would look at a gun going off in a closed room. They gather their things. They do not say goodbye. You are alone again.`, null, null, 'Abandoned');
  } else {
    S.crew.forEach(c => { loyC(c, 5); moodC(c, -12); });
    say(`${S.crew[0].name} sits down beside you. ${S.crew.length > 1 ? 'The others follow.' : ''} Nobody says it will be all right. You decide together how you will use the time.`, null, null, 'Together');
  }
}
function turnPlayer() {
  if (S.immune) { push(immuneScene); S.bite = null; return; }
  const lucid = has('journal') && S.n.journal >= 4;
  if (lucid) return endRun('d_lucid');
  if (!S.crew.length) return endRun('d_turned_alone');
  return endRun(S.bite.known ? 'd_putdown' : 'd_turned');
}
function immuneScene() {
  S.flags.immuneKnown = true; mind(25);
  say('The fever peaks on the third night and then simply breaks, like a fever. You wake to the bitter, unbelievable ordinary taste of your own mouth. The mark is there. The rest is not. Nobody should have lived. You are, quite possibly, the only reason anyone ever will.', null, null, 'Bitten, Not Turned');
}

;
'use strict';
