/* ===== DEAD RECKONING — the layers on top of the original game =====
   1. The morning on the map (replaces the old "how fast do you walk" menu)
   2. Who goes: a companion can do a job alone; the odds, the danger and the credit are theirs
   3. Memory and bonds: each person remembers what you did, and people bond with each other
   4. The pack: what the band can carry; every person is also a pair of arms
   5. Factions: the groups who hold places on the map, and what they think of you
   6. The Tide: it follows, and it catches the slow
   7. Legacy: the band you lost last time left something behind for this one */

/* ---------- 1. starting a run ---------- */
const _rollRun = rollRun;
rollRun = function (name, bgId, seed, opts) {
  opts = opts || {};
  _rollRun(name, bgId, seed);
  S.v = 2;
  S.fac = {};
  const ids = shuffle(Object.keys(FACTIONS)).slice(0, 3);
  ids.forEach(id => { S.fac[id] = FACTIONS[id].start; });
  S.legacy = opts.legacy && opts.legacy.names && opts.legacy.names.length ? opts.legacy : null;
  S.crew.forEach(c => { c.mem = []; remember(c, `${cap(c.tie || 'met you on the first day')}.`); });
  for (let i = 1; i < S.crew.length; i++) if (!isDog(S.crew[i]) && chance(0.5)) bondWith(S.crew[i], true);
  // the map version starts leaner: three days of food and water for the band, not four
  { const e = eaters(); S.res.food = Math.max(3, Math.min(S.res.food, Math.ceil(e * 3))); S.res.water = Math.max(3, Math.min(S.res.water, Math.ceil(e * 3))); }
  initMap(opts.len);
  S.map.mpl = S.map.L ? S.total / S.map.L : 12;
  return S;
};
legMiles = function () { return S.map.mpl || (S.map.L ? S.total / S.map.L : 12); };

/* ---------- 1b. the morning on the map ---------- */
const _hub = hub;
hub = function () {
  if (!S || S.over) return;
  if (S.mode !== 'journey' || !S.map) return _hub();
  // a goal can change under you (a lie, a move, a new address): keep the map in step
  if (S.total >= 9000 && S.map.L) S.map.L = null;
  if (S.map.L && S.map.leg >= S.map.L && S.progress < S.total) S.map.L = S.map.leg + Math.max(1, Math.ceil((S.total - S.progress) / legMiles()));
  if (S.map.pending) { const p = S.map.places[S.map.pending]; S.map.pending = null; G.queue = []; S.tmp = {}; return dayRun(() => arriveDay(p, false)); }
  G.queue = [];
  S.tmp = {};
  S.camp = { fort: 0, watch: 0, trap: 0, fire: false, dark: false, shelter: baseShelter() };
  if (S.flags.haven && S.flags.haven.at !== S.progress) S.flags.haven = null;
  if (G.ui && G.ui.save) G.ui.save(serialize());
  const ch = [];
  const caught = S.map.mustMove || S.map.caught;
  const atEnd = S.map.L && S.map.leg >= S.map.L;
  if (!atEnd) for (const p of nextPlaces()) {
    const cd = placeCard(p);
    ch.push({ t: p.name, sub: tagWord(p) + (p.jump && !canDrive() ? ' · ' + PUSH_NOTE : '') + (p.days >= 2 && !canDrive() ? ' · 2 days' : '') + (canDrive() && p.kind !== 'water' ? ' · drive, fuel −' + VEH[S.veh.kind].fuel : ''), grp: 'map', place: p.id, card: cd, do: () => travelTo(p) });
  }
  for (const q of S.map.side) ch.push({ t: q.name, sub: `side quest · ${q.days} days · ${q.line}`, grp: 'quest', quest: q.id, cls: 'special', dis: () => caught ? 'The Tide is here' : '', do: () => startQuest(q) });
  const block = () => (caught ? 'The Tide is here. You have to move.' : '');
  const h = here();
  if (h && h.kind === 'site' && h.searched < 3) ch.push({ t: `Search ${h.name} again`, sub: 'a day · less left · more risk', grp: 'stay', dis: block, do: () => { restFrom(2); dayRun(() => whoGoes(h)); } });
  ch.push({ t: 'Look around nearby', sub: 'a day · scavenge', grp: 'stay', dis: block, do: () => { restFrom(2); actScavenge(); } });
  ch.push({ t: 'Hunt & forage', sub: 'a day · food, water', grp: 'stay', dis: block, do: () => { restFrom(2); actForage(); } });
  ch.push({ t: 'Rest here', sub: 'a day · heal, quiet · ends fatigue', grp: 'stay', dis: block, do: () => { restFrom(); actRest(); } });
  if (S.crew.length) ch.push({ t: 'Tend the crew', sub: 'talk, treat', grp: 'stay', dis: block, do: actTend });
  ch.push({ t: 'Craft & repair', sub: 'scrap', grp: 'stay', dis: block, do: actCraft });
  ch.push({ t: 'Scout the way ahead', sub: 'a day · see further', grp: 'stay', dis: block, do: () => { restFrom(1); actScout(); } });
  if (S.flags.haven && S.flags.haven.at === S.progress) ch.unshift({ t: 'Settle here', sub: S.flags.haven.h.n, cls: 'special', do: () => { if (SETTLE.start) SETTLE.start(S.flags.haven); } });
  if (S.bite && S.crew.length) ch.push({ t: 'Walk away from the crew', sub: 'spare them what is coming', cls: 'dark', do: confirmWalkaway });
  if (atEnd && S.goal.id !== 'drifter' && !S.flags.finaleDone) ch.unshift({ t: `Go into ${S.goal.place || 'the last place'}`, cls: 'special', do: () => { arrivalCheck(); if (!G.cur) hub(); } });
  if (!ch.some(c => !c.dis || !c.dis()) ) ch.push({ t: 'Keep going', do: () => { S.map.L = null; hub(); } });
  const tideLine = tideLineText() + ((S.map.march || 0) >= MARCH_LIMIT - 1 ? (tideLineText() ? ' ' : '') + `${S.map.march} days on the road without rest${S.map.march >= MARCH_LIMIT ? ': everyone is worn out.' : '. Tomorrow it starts to tell.'}` : '');
  show({ text: morningText() + (tideLine ? '\n\n' + tideLine : ''), head: `Day ${S.day}`, hub: true, choices: ch });
};
function tagWord(p) { return { safe: 'safe & slow', rich: 'rich & risky', short: 'shortcut', mid: 'a stop', goal: 'your goal' }[p.tag] || ''; }
function tideLineText() {
  const g = tideGap();
  if (S.map.mustMove || g <= 0.01) return 'The Tide is here. You have to move today.';
  if (g <= 1) return 'The Tide is close behind: less than a leg. You can hear it at night.';
  if (g <= 2) return 'The Tide is about two legs behind you.';
  return '';
}
function actScout() {
  dayRun(() => {
    const ok = check('wits', 6, {});
    G.pendingCheck = ok;
    if (ok.ok) { S.map.vision = 3; xpUp('wits'); say('From a water tower you can see three legs ahead: the roads, the roofs, which way the smoke is going.', null, null, 'Scouting'); }
    else { S.map.vision = 2; say('Fog and treeline. You learn a little about the next stretch, and not much beyond it.', null, null, 'Scouting'); }
  });
}

/* ---------- 1c. day hooks: camp, night, dawn ---------- */
const _doCamp = doCamp, _doNight = doNight, _doDawn = doDawn;
doCamp = function () {
  if (S.tmp) S.tmp.doer = null;
  if (S.mode === 'journey' && S.crew.length >= 2 && chance(0.22)) { push(_doCamp); if (bondScene()) return; G.queue.shift(); }
  _doCamp();
};
doNight = function () {
  if (S.mode === 'journey' && S.map && S.map.tide >= S.map.leg - 0.01 && !S.map.hordeTonight) { S.map.hordeTonight = true; return tideNight(); }
  _doNight();
};
doDawn = function () {
  if (S.map) S.map.hordeTonight = false;
  _doDawn();
  if (S.over || !S.map) return;
  S.map.vision = Math.max(1, S.map.vision > 1 ? S.map.vision - 1 : 1);
  if (S.mode === 'journey') { tideTick(); enforcePack(); if (!S.over) fatigueTick(); }
};
// after you move, the Tide has to catch up again
const _arriveDay = arriveDay;
arriveDay = function (p, driving) { S.map.mustMove = false; S.map.march = (S.map.march || 0) + (driving ? 0 : 1) + (p.days >= 2 && !driving ? 1 : 0); _arriveDay(p, driving); S.map.caught = S.map.tide >= S.map.leg - 0.01; };
/* ---------- 6b. fatigue: days on the road without a day's rest ---------- */
const MARCH_LIMIT = 4;
function restFrom(n) { if (S.map) S.map.march = n == null ? 0 : Math.max(0, (S.map.march || 0) - n); }
function fatigueTick() {
  const m = S.map.march || 0;
  if (m < MARCH_LIMIT) return;
  const k = m - MARCH_LIMIT + 1;
  mind(-2 * k); moodAll(-3 * k);
  S.crew.slice().forEach(c => { if (!isDog(c)) hurtC(c, 2 * k, 'exhaust'); });
  S.tmp.noShield = true; hurt(2 * k, 'exhaust'); S.tmp.noShield = false;
  note(`${m} days on the road without a day off your feet. Everyone is worn to the bone.`);
}

/* ---------- 2. who goes: the doer takes the odds and the risk ---------- */
const _bonusFor = bonusFor;
bonusFor = function (stat, o) {
  const c = doer(); if (!c) return _bonusFor(stat, o);
  let b = 2 + (c.sk[stat] || 0) + (c.loy >= 70 ? 1 : 0) + (c.hp < 30 ? -1 : 0) + (c.mood < 25 ? -1 : 0) + (o.bonus || 0) + ((S.tmp && S.tmp[stat]) || 0);
  if (o.melee) { const m = bestMelee(); if (m) b += GEAR[m].brawn || 0; }
  if (o.gun) { const g = bestGun(); if (g) b += GEAR[g].gun; }
  return b;
};
const _hurt = hurt;
hurt = function (n, cause) {
  const c = doer();
  if (c) { const dead = hurtC(c, n, cause); if (dead) { S.tmp.doer = null; note(`${c.name} did not come back out.`); } else if (n >= 10) remember(c, `Hurt at ${here() ? here().name : 'a job'} doing what you asked.`); return false; }
  // a companion who trusts you deeply may take the blow
  if (S.mode === 'journey' && n >= 12 && !S.tmp.noShield) {
    const g = S.crew.filter(x => !isDog(x) && x.age !== 'child' && x.loy >= 80 && x.hp > 40);
    if (g.length && chance(0.18)) { const x = pick(g); hurtC(x, Math.round(n * 0.8), cause); remember(x, `Stepped in front of you on day ${S.day}.`); note(`${x.name} steps in and takes it for you.`); return false; }
  }
  return _hurt(n, cause);
};
const _bitePlayer = bitePlayer;
bitePlayer = function () {
  const c = doer();
  if (c) { const hide = chance(0.45) && !c.traits.includes('brave'); biteC(c, hide); if (hide) { c.secret = c.secret && c.secret.k !== 'bitten' ? c.secret : { k: 'bitten', known: false }; } else { note(`${c.name} comes out holding their arm. Bitten.`); remember(c, `Bitten at ${here() ? here().name : 'a job'}.`); } return; }
  return _bitePlayer();
};
const _pickVictim = pickVictim;
pickVictim = function () { const c = doer(); return c || _pickVictim(); };

/* ---------- 3. memory and bonds ---------- */
function remember(c, t) { if (!c || isDog(c)) return; c.mem = c.mem || []; c.mem.push({ d: S.day, t }); if (c.mem.length > 14) c.mem.splice(1, 1); }
const BOND_N = { friend: 'friends', rival: 'rivals', love: 'sweethearts' };
function bondWith(c, quiet) {
  const others = S.crew.filter(o => o !== c && !isDog(o) && !o.bond && o.age !== 'child');
  if (!others.length || c.age === 'child' || c.bond) return;
  const o = pick(others);
  const adults = c.age !== 'teen' && o.age !== 'teen';
  const kind = wpick([['friend', 3], ['rival', 2], ['love', adults ? 1 : 0]], x => x[1])[0];
  c.bond = { id: o.id, k: kind }; o.bond = { id: c.id, k: kind };
  const line = { friend: `Became friends with ${o.name}.`, rival: `Cannot stand ${o.name}.`, love: `Fell for ${o.name}.` }[kind];
  remember(c, line); remember(o, line.replace(o.name, c.name));
  if (!quiet) note(`${c.name} and ${o.name}: ${BOND_N[kind]}.`);
}
const bondOf = c => c.bond ? S.crew.find(x => x.id === c.bond.id) || null : null;
const _addCrew = addCrew;
addCrew = function (c, why) {
  const ok = _addCrew(c, why);
  if (ok !== false && S.map) { c.mem = c.mem || []; remember(c, `Joined you at ${here() ? here().name : 'the road'}.`); if (chance(0.45)) bondWith(c); }
  return ok;
};
const _killC = killC;
killC = function (c, cause, silent) {
  if (!S.crew.includes(c)) return;
  const b = bondOf(c);
  _killC(c, cause, silent);
  if (S.map) S.map.marks.push({ type: 'grave', name: c.name, day: S.day, at: S.map.at, leg: S.map.leg });
  if (b) {
    if (c.bond.k === 'rival') { moodC(b, -4); remember(b, `${c.name} died. We never settled it.`); }
    else { moodC(b, c.bond.k === 'love' ? -40 : -25); loyC(b, -6); remember(b, `Lost ${c.name} on day ${S.day}.`); note(`${b.name} has gone very quiet.`); b.grief = 4; }
    delete b.bond;
  }
  S.crew.forEach(o => { if (o !== b && !isDog(o)) remember(o, `Was there when ${c.name} died.`); });
};
function bondScene() {
  const pairs = S.crew.filter(c => c.bond && !isDog(c) && bondOf(c) && c.id < c.bond.id);
  const grieving = S.crew.find(c => c.grief > 0);
  if (grieving) {
    grieving.grief--;
    scene(`${grieving.name} sits apart from the fire, turning something over in their hands. They have not eaten.`, [
      { t: 'Sit with them', sub: 'a quiet hour', do: () => { moodC(grieving, 12); loyC(grieving, 6); remember(grieving, 'You sat with me when I could not stand it.'); say('You do not say anything useful. You are there, and that turns out to be the useful thing.', null, { mind: -2 }, 'Grief'); } },
      { t: 'Give them a job to do', sub: 'busy hands', do: () => { moodC(grieving, 5); say(`You hand ${grieving.name} the watch. It is not kindness, exactly. It is something to hold.`, null, null, 'Grief'); } },
      { t: 'Leave them be', do: () => { moodC(grieving, -6); say('Everyone grieves alone in the end. Tonight, so do they.', null, null, 'Grief'); } }
    ], 'Grief');
    return true;
  }
  if (!pairs.length) return false;
  const a = pick(pairs), b = bondOf(a);
  if (a.bond.k === 'rival') {
    scene(`${a.name} and ${b.name} are at it again, louder this time, about ${pick(['who ate the last of the peaches', 'who left the gate open', 'who should have gone in first', 'whether you can trust the radio', 'a dead man\'s boots'])}. Everyone is looking at you.`, [
      { t: `Back ${a.name}`, do: () => { loyC(a, 8); loyC(b, -10); moodC(b, -6); remember(b, `You took ${a.name}'s side.`); remember(a, 'You backed me.'); say(`${b.name} walks off into the dark and comes back an hour later, colder.`, null, null, 'Sides'); } },
      { t: `Back ${b.name}`, do: () => { loyC(b, 8); loyC(a, -10); moodC(a, -6); remember(a, `You took ${b.name}'s side.`); remember(b, 'You backed me.'); say(`${a.name} spits in the fire and says nothing else all night.`, null, null, 'Sides'); } },
      { t: 'Both of you, enough', sub: `Charm · ${odds('charm', 7)}%`, chk: ['charm', 7],
        ok: () => { moodC(a, 3); moodC(b, 3); if (chance(0.35)) { a.bond.k = b.bond.k = 'friend'; remember(a, `Made peace with ${b.name}.`); remember(b, `Made peace with ${a.name}.`); } say('Somehow it ends in a laugh. Not a big one. Enough.', null, null, 'Peace'); },
        no: () => { moodC(a, -5); moodC(b, -5); loyC(a, -3); loyC(b, -3); say('Now they are both angry, and some of it is at you.', null, null, 'No Peace'); } }
    ], 'Rivals');
    return true;
  }
  const love = a.bond.k === 'love';
  scene(love ? `${a.name} and ${b.name} have their heads together over a map that neither of them is reading.` : `${a.name} is teaching ${b.name} ${pick(['a card game from before', 'how to sharpen a blade properly', 'the words to a song', 'how to tell a sick dog from a dangerous one'])}.`, [
    { t: 'Let them be', sub: '+mood', do: () => { moodC(a, 6); moodC(b, 6); say('Some nights are for the living. You let this be one of them.', null, { mind: 3 }, love ? 'Two of Them' : 'Friends'); } },
    { t: 'Join them', sub: '+trust', do: () => { loyC(a, 4); loyC(b, 4); remember(a, 'You sat with us by the fire.'); remember(b, 'You sat with us by the fire.'); say('For an hour, three people talk about anything except the dead.', null, { mind: 5 }, 'The Fire'); } }
  ], love ? 'Two of Them' : 'Friends');
  return true;
}

/* ---------- 4. the pack ---------- */
const CARRY = { you: 14, adult: 12, teen: 9, elder: 6, child: 4, dog: 3 };
function carryCap() {
  let cap = CARRY.you;
  S.crew.forEach(c => { const k = isDog(c) ? 'dog' : c.age; cap += Math.round((CARRY[k] || 10) * (c.hp < 30 ? 0.5 : 1)); });
  if (S.veh) cap += S.veh.kind === 'bike' ? 8 : 40;
  return cap;
}
function packLoad() { return RES.reduce((s, k) => s + (S.res[k] || 0), 0); }
const _addRes = addRes;
addRes = function (k, n) {
  if (n <= 0 || S.mode !== 'journey' || !S.map) return _addRes(k, n);
  const room = Math.max(0, carryCap() - packLoad());
  const take = Math.min(n, room);
  if (take < n) note(`No one can carry ${n - take} more ${RN[k].toLowerCase()}. It stays behind.`);
  return take > 0 ? _addRes(k, take) : 0;
};
function enforcePack() {
  let over = packLoad() - carryCap();
  if (over <= 0) return;
  const order = ['scrap', 'fuel', 'ammo', 'food', 'water', 'meds'];
  const left = {};
  for (const k of order) { if (over <= 0) break; const d = Math.min(over, S.res[k]); if (d > 0) { S.res[k] -= d; over -= d; left[k] = d; } }
  note('Too few hands to carry it all. You leave ' + Object.keys(left).map(k => left[k] + ' ' + RN[k].toLowerCase()).join(', ') + ' behind.');
}

/* ---------- 5. factions ---------- */
const FACTIONS = {
  ferry: { n: 'the Ferrymen', kinds: ['harbor', 'lighthouse'], cross: ['ferry', 'bridge'], start: 0, line: 'They hold the river crossings and charge for the privilege.' },
  lantern: { n: 'the Lantern Congregation', kinds: ['church', 'motel'], cross: [], start: 10, line: 'Candles in the windows. They take in strays and ask for faith.' },
  toll: { n: 'the Tollmen', kinds: ['gasstation', 'truck', 'warehouse', 'garage'], cross: ['overpass'], start: -20, line: 'They hold the highways and take a cut of everything that moves.' },
  remnant: { n: 'the Remnant', kinds: ['police', 'hospital', 'school', 'office'], cross: ['tunnel'], start: 0, line: 'What is left of the Guard. Checkpoints, rules, and blood tests.' },
  seed: { n: 'the Seed Folk', kinds: ['farmhouse', 'barn', 'market'], cross: [], start: 5, line: 'Farmers who trade food for work and do not trust guns.' }
};
function repOf(id) { return S.fac && id in S.fac ? S.fac[id] : 0; }
function repUp(id, n, why) { if (!(id in S.fac)) return; const b = S.fac[id]; S.fac[id] = clamp(b + n, -100, 100); if (S.fac[id] !== b) S.delta.push({ k: 'rep', v: S.fac[id] - b, f: id }); }
function repWord(r) { return r >= 60 ? 'trusted' : r >= 25 ? 'welcome' : r > -25 ? 'wary' : r > -60 ? 'hostile' : 'hunting you'; }
function layerLegHook(i, out) {
  if (!S.fac) return;
  for (const p of out) {
    if (p.kind === 'goal') continue;
    const f = Object.keys(S.fac).find(id => (p.kind === 'site' && FACTIONS[id].kinds.includes(p.key)) || (p.kind === 'cross' && FACTIONS[id].cross.includes(p.key)));
    if (f && chance(0.42)) { p.fac = f; break; }
  }
  if (S.legacy && !S.flags.cacheMade && i >= 2 && i <= 5 && chance(0.4)) {
    const p = out.find(x => x.kind === 'site' && !x.fac);
    if (p) { p.cache = true; S.flags.cacheMade = true; }
  }
}
function factionScene(p) {
  const id = p.fac, F = FACTIONS[id], r = repOf(id);
  const cont = () => continueAfterFaction(p);
  const intro = `${F.n} hold ${p.name}. ${F.line} They are ${repWord(r)} toward you.`;
  if (r <= -40 && chance(0.6)) { repUp(id, -5); return ambushFight(`${cap(F.n)} know your face. They do not bother to talk.`, 'ambush'); }
  const ch = [];
  if (id === 'ferry') {
    ch.push({ t: 'Pay the fare', sub: '3 food', cost: { food: 3 }, do: () => { repUp(id, 8); p.passed = true; say('A man with a boathook counts your food twice and waves you aboard.', cont, null, F.n); } });
    ch.push({ t: 'Work the cable for passage', sub: `Brawn · ${odds('brawn', 7)}%`, chk: ['brawn', 7], ok: () => { repUp(id, 15); p.passed = true; say('An afternoon hauling cable. They feed you after, and talk about the river like it is a person.', cont, { hp: -4 }, F.n); }, no: () => { repUp(id, -5); say('Your hands give out before the rope does. They laugh, not unkindly, and point you back the way you came.', cont, null, F.n); } });
  } else if (id === 'lantern') {
    ch.push({ t: 'Ask for shelter and care', sub: 'they heal the hurt', do: () => { treatAll(); repUp(id, 4); say('Cots, clean water, a woman who sets bones like she is folding laundry. A prayer before you eat. You bow your head, or you don\'t.', cont, { mind: 6 }, F.n); } });
    const weak = S.crew.filter(c => !isDog(c) && (c.hp < 45 || c.age === 'elder' || c.age === 'child'));
    if (weak.length) { const w = weak[0]; ch.push({ t: `Leave ${w.name} in their care`, sub: 'they live; you go on without them', cls: 'dark', do: () => { S.crew = S.crew.filter(x => x !== w); S.fallen.push({ name: w.name, id: w.id, day: S.day, cause: 'left', roleN: w.roleN, age: w.age }); S.n.lost++; S.crew.forEach(o => { moodC(o, -6); remember(o, `We left ${w.name} with the Congregation.`); }); repUp(id, 20); say(`${w.name} holds your hand at the door. "Go on," they say. "I'll light a candle." You do not look back, because you could not leave if you did.`, cont, { mind: -6 }, 'Left in Care'); } }); }
    ch.push({ t: 'Pray with them', sub: `Charm · ${odds('charm', 6)}%`, chk: ['charm', 6], ok: () => { repUp(id, 12); say('You know some of the words. They know you don\'t mean all of them, and seem to think that is a start.', cont, { mind: 4 }, F.n); }, no: () => { repUp(id, -4); say('You stumble over the words. A child giggles. The elder does not.', cont, null, F.n); } });
  } else if (id === 'toll') {
    ch.push({ t: 'Pay the toll', sub: 'a third of your food and ammo', do: () => { repUp(id, 10); const f = Math.ceil(S.res.food / 3), a = Math.ceil(S.res.ammo / 3); p.passed = true; say('They take it with a show of courtesy that is worse than rudeness.', cont, { food: -f, ammo: -a }, 'The Toll'); } });
    ch.push({ t: 'Talk them down', sub: `Charm · ${odds('charm', 8)}%`, chk: ['charm', 8], ok: () => { repUp(id, 6); p.passed = true; say('You talk about the Tide behind you, how close it is, how many of them it would take. They let you through to be rid of the subject.', cont, null, 'The Toll'); }, no: () => { repUp(id, -10); ambushFight('The talk goes wrong. Someone racks a slide.', 'ambush'); } });
    ch.push({ t: 'Hit them first', sub: `Brawn · ${odds('brawn', 9, { melee: true })}%`, chk: ['brawn', 9], o: { melee: true }, ok: () => { repUp(id, -35); S.n.kills += 2; heatUp(15); p.passed = true; say('Fast and ugly. Their stash is under a tarp behind the pumps.', cont, randLoot(6), 'The Toll'); }, no: () => { repUp(id, -25); ambushFight('They were waiting for exactly that.', 'ambush'); } });
  } else if (id === 'remnant') {
    const hidden = S.crew.filter(c => c.bite && c.bite.hidden);
    ch.push({ t: 'Submit to the blood test', sub: 'everyone is tested', do: () => {
      repUp(id, 12);
      if (hidden.length) { hidden.forEach(c => { c.bite.hidden = false; if (c.secret && c.secret.k === 'bitten') c.secret.known = true; remember(c, 'They found the bite at the checkpoint.'); }); say(`A soldier reads the strips and goes still. "${listNames(hidden.map(c => c.name))}." ${hidden.length > 1 ? 'They have been' : 'They have been'} hiding a bite. The soldier looks at you, waiting to see what kind of person you are.`, cont, { mind: -6 }, 'The Test'); }
      else say('Clean, all of you. They stamp your hands with a blue cross and sell you ammunition at a fair price.', cont, { ammo: 3 }, 'The Test');
    } });
    const strong = S.crew.filter(c => !isDog(c) && c.age === 'adult' && c.hp > 60);
    if (strong.length) { const s = strong[0]; ch.push({ t: `Let them take ${s.name} for the wall`, sub: `${s.name} stays; they give you supplies`, cls: 'dark', do: () => { S.crew = S.crew.filter(x => x !== s); S.fallen.push({ name: s.name, id: s.id, day: S.day, cause: 'left', roleN: s.roleN, age: s.age }); S.n.lost++; repUp(id, 25); S.crew.forEach(o => remember(o, `We traded ${s.name} to the Remnant.`)); say(`${s.name} looks at you for a long moment, then shoulders a rifle and walks to the wall without a word.`, cont, { meds: 3, ammo: 6, food: 4 }, 'Conscripted'); } }); }
    ch.push({ t: 'Go around the checkpoint', sub: `Stealth · ${odds('stealth', 7)}%`, chk: ['stealth', 7], ok: () => say('A storm drain and a long crawl. They never knew you were there.', cont, null, F.n), no: () => { repUp(id, -15); say('A spotlight finds you. They fire over your heads and you run.', null, { mind: -5 }, F.n); heatUp(15); } });
  } else {
    ch.push({ t: 'Work a day in the fields', sub: 'a long day · good food', do: () => { repUp(id, 12); say('Bent double in the rows until dark. They feed you at their table and send you off with sacks.', cont, { food: ri(6, 10), hp: -3 }, F.n); } });
    ch.push({ t: 'Trade medicine for food', sub: '1 meds', cost: { meds: 1 }, do: () => { repUp(id, 6); say('An old woman sniffs the bottle and nods.', cont, { food: ri(5, 7) }, F.n); } });
    ch.push({ t: 'Take what you need', sub: `Stealth · ${odds('stealth', 6)}%`, chk: ['stealth', 6], ok: () => { repUp(id, -20); say('A root cellar, unlocked. You fill your bags and are gone by moonrise.', null, { food: ri(8, 12) }, F.n); }, no: () => { repUp(id, -30); hurt(ri(6, 12), 'shot'); if (!S.over) say('A shotgun from the porch. They do not aim to miss.', null, null, F.n); } });
  }
  ch.push({ t: 'Keep your distance', sub: 'no dealings', do: () => cont() });
  scene(intro, ch, cap(F.n));
}
function continueAfterFaction(p) {
  if (p.kind === 'cross') { if (p.passed) return say(`${cap(FACTIONS[p.fac].n)} see you across.`, null, null, p.name); return crossScene(p); }
  if (p.kind === 'site') { if (p.cache) return cacheScene(p); return whoGoes(p); }
  next();
}
function layerSideHook(out, qid) {
  if (!S.fac || out.length >= 2) return;
  const f = Object.keys(S.fac).find(id => S.fac[id] >= 30);
  if (f && chance(0.3)) out.push({ id: qid(), type: 'errand', fid: f, name: `An errand for ${FACTIONS[f].n}`, days: 2, line: `${cap(FACTIONS[f].n)} need something done off the road. They pay their friends.`, lane: chance(0.5) ? 'e' : 'w' });
}
function layerQuestScene(q) {
  if (q.type !== 'errand') return next();
  const F = FACTIONS[q.fid];
  const reward = { ferry: { food: 4, water: 6 }, lantern: { meds: 3 }, toll: { ammo: 8 }, remnant: { meds: 2, ammo: 4 }, seed: { food: 10 } }[q.fid];
  scene(`${cap(F.n)} want ${pick(['a missing scout found', 'a nest of the dead cleared from a well', 'a message carried through the woods', 'a stolen cart brought back'])}.`, [
    { t: 'Do it properly', sub: `Wits · ${odds('wits', 7)}%`, chk: ['wits', 7], ok: () => { repUp(q.fid, 25); if (q.fid === 'lantern' && chance(0.5)) { const c = makeCrew({ loy: 70 }); addCrew(c, 'The Congregation sends them with you.'); } say('Done, and done well. They remember who helps.', null, reward, 'Errand'); }, no: () => { repUp(q.fid, -5); hurt(ri(5, 12), 'ambush'); if (!S.over) say('It goes badly, though not as badly as it could have.', null, null, 'Errand'); } },
    { t: 'Do it fast', sub: `Nerve · ${odds('nerve', 6)}%`, chk: ['nerve', 6], ok: () => { repUp(q.fid, 15); say('Quick and rough, but done.', null, reward, 'Errand'); }, no: () => { repUp(q.fid, -10); zedScene('shambler', ri(2, 3), { text: 'You rush it, and the dead are waiting where you did not look.' }); } }
  ], 'Errand');
}

/* ---------- 7. legacy: what the last band left you ---------- */
const _whoGoes = whoGoes;
whoGoes = function (p) { if (p.cache && !p.cacheFound) return cacheScene(p); return _whoGoes(p); };
function cacheScene(p) {
  p.cacheFound = true;
  const L = S.legacy;
  const give = {}; for (const k of ['food', 'water', 'meds', 'ammo']) if (L.res && L.res[k]) give[k] = Math.max(1, Math.round(L.res[k] / 2));
  if (!Object.keys(give).length) give.food = 3;
  S.flags.legacyFound = true;
  say(`Under a loose board inside ${p.name}, a pack wrapped in plastic, marked with a circle and a cross. Inside, a note: "For whoever comes next. We didn't make it. Use it well." It is signed ${listNames(L.names.slice(0, 4))}. You know those names. You don't know how.`, () => _whoGoes(p), Object.assign({ mind: 4 }, give), 'A Cache');
}
function legacyOut() {
  // what this run leaves for the next one: the names you lost and what was left in the pack
  const names = [S.name].concat(S.fallen.map(f => f.name)).concat(S.crew.filter(c => !isDog(c)).map(c => c.name)).slice(0, 5);
  return { names, res: { food: S.res.food, water: S.res.water, meds: S.res.meds, ammo: S.res.ammo }, day: S.day, ending: S.ending };
}
