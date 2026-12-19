/* ===== DEAD RECKONING — settlement mode: a place, its people, its rules ===== */
(function () {

/* ---------- helpers ---------- */
const dIn = () => S.day - S.base.day0 + 1;
const go = fn => { G.queue = [fn, SETTLE.night, doDawn]; next(); };
const LIM = { order: 1, kindness: 1, morale: 1, trade: 1, fame: 1 };
function bump(o) {
  const b = S.base;
  for (const k in o) b[k] = LIM[k] ? clamp(b[k] + o[k], 0, 100) : b[k] + o[k];
}
function news(t) { const b = S.base; b.news.push(t); if (b.news.length > 4) b.news.shift(); }
function addFolk(n, kids) { const b = S.base; b.folk = clamp(b.folk + n, 0, 40); b.kids = clamp(b.kids + (kids || 0), 0, b.folk); }
function loseFolk(n) { const b = S.base; n = Math.min(n, b.folk); b.folk -= n; b.dead += n; b.kids = Math.min(b.kids, b.folk); return n; }
function incident() { S.base.peace = 0; }
const foodDays = () => Math.floor(S.res.food / Math.max(1, foodNeed()));
const waterDays = () => Math.floor(S.res.water / Math.max(1, waterNeed()));
const moodWordB = m => m >= 75 ? 'buoyant' : m >= 55 ? 'steady' : m >= 35 ? 'uneasy' : m >= 18 ? 'sullen' : 'close to breaking';
const ablePeople = () => S.crew.filter(c => c.age !== 'child' && c.age !== 'dog' && c.hp > 20).length;
function isCrewAdult(c) { return !isDog(c) && c.age !== 'child'; }
function defense() {
  const b = S.base, c = S.camp || {};
  return b.walls * 2.5 + b.watch * 1.5 + (c.fort || 0) * 2 + (c.watch || 0) * 2 + (c.trap || 0) * 1.5 + (b.drill > 0 ? 2 : 0) +
    (b.law.gates === 'closed' ? 1.5 : 0) + Math.min(b.folk, 14) * 0.3 + ablePeople() * 1 + (S.crew.some(isDog) ? 1 : 0) + (S.res.ammo >= 4 ? 1 : 0) +
    (b.order >= 70 ? 1 : 0) - (b.morale < 30 ? 2 : 0) + (b.cleared > 0 ? 0.5 : 0);
}
function updStats() {
  const b = S.base;
  b.stats = {
    'Day here': dIn(), Folk: b.folk, 'Food (days)': foodDays(), 'Water (days)': waterDays(), Walls: b.walls, Garden: b.garden, Well: b.well, Watch: b.watch,
    Infirmary: b.infirmary, Workshop: b.workshop, Radio: b.radio, Order: Math.round(b.order), Kindness: Math.round(b.kindness), Morale: Math.round(b.morale), Trade: Math.round(b.trade)
  };
}
const NAMES_VISIT = ['Corinne', 'Abel', 'Maren', 'Teodor', 'Ilse', 'Joaquin', 'Wynn', 'Parker', 'Sabine', 'Lucan', 'Odile', 'Hollis'];
function safeCrewEvent(kind) {
  const pool = S.crew.filter(c => !(c.secret && c.secret.k === 'kin'));
  if (!pool.length) return false;
  const c = pick(pool);
  return crewEvent(c, kind);
}

/* ---------- start ---------- */
SETTLE.start = function (haven) {
  haven = haven || {};
  const h = haven.h || pick(HAVENS);
  const name = haven.name || placeName('fort');
  S.mode = 'settlement';
  S.flags.haven = null;
  S.flags.hadBase = true;
  S.goal = { id: 'drifter', settled: true };
  S.total = 9999; S.ration = 'full'; S.veh = null;
  S.base = {
    name, kind: h.id, day0: S.day, folk: ri(0, 2) + (S.crew.length < 2 ? ri(0, 2) : 0), kids: 0,
    walls: h.walls || 0, garden: h.garden || 0, well: h.well || 0, watch: 0, infirmary: 0, workshop: 0, radio: (has('radio') || perk('radio')) ? 1 : 0,
    order: 50, kindness: 50, trade: 5, morale: 60, fame: 5, peace: 0, closed: 0, saved: 0, born: 0, dead: 0, raidFails: 0, caravan: 0, caravans: 0,
    herd: null, sick: 0, quarantine: false, plot: 0, hidden: null, thief: false, drought: 0, cold: 0, drill: 0, cleared: 0, grudge: false, spy: false,
    raidDue: 0, visited: false, visitorPending: false, wed: false, alone: 0, shared: false, snooze: {}, law: { justice: 'firm', gates: 'open' }, plagueDead: 0,
    fires: 0, news: [], stats: {}, kinMissions: 0
  };
  const b = S.base;
  b.folk = clamp(b.folk, 0, 4);
  if (b.folk === 0 && S.crew.length === 0) b.folk = 1;
  fx({ food: ri(2, 5), water: ri(2, 5), scrap: ri(1, 4) });
  S.crew.forEach(c => { if (c.secret && c.secret.k === 'kin') { c.secret.k = 'kinS'; c.secret.who = c.secret.who || 'family'; } });
  if (!S.crew.length) S.flags.alone0 = true;
  updStats();
  const crewTxt = S.crew.length ? `${listNames(S.crew.map(c => c.name))} ${S.crew.length > 1 ? 'follow' : 'follows'} you through the gate and no one says anything for a while.` : 'You walk through the gate alone, and the quiet closes behind you.';
  const folkTxt = b.folk ? ` ${b.folk} ${plural(b.folk, 'other survivor')} had already been sheltering nearby; they watch you from the doorways, deciding whether you are a threat or an answer.` : '';
  scene(`${cap(h.n)}, now called ${name}. Stand in the yard and you can see everything that needs doing: the weak places in the walls, the ground that might grow something, the water that might be clean. ${crewTxt}${folkTxt} Before the first night, you have to decide what kind of place this will be.`, [
    { t: 'An open door', sub: 'kindness first · order loose', do: () => { bump({ kindness: 14, order: -6, morale: 4, fame: 4 }); loyAll(2); first('You say it out loud, to anyone listening: anyone who comes will be fed first and questioned after. Someone laughs, startled. It is, you realise, a rule you will be held to.'); } },
    { t: 'A firm hand', sub: 'order first · fear is cheap', do: () => { bump({ order: 14, kindness: -8, morale: -3 }); first('You set the watch, the rations and the rules before the first night. Nobody argues. Nobody is quite comfortable, either, which is a different kind of safe.'); } },
    { t: 'A shared table', sub: 'balanced · council decides', do: () => { bump({ order: 4, kindness: 6, morale: 6 }); b.shared = true; first('You pull a table into the yard and call it the council. It is a door on two barrels. It is also a promise that you will not be the only voice.'); } }
  ], 'Home?');
  function first(t) { say(t, () => SETTLE.hub(), null, name); }
};

/* ---------- hub ---------- */
SETTLE.hub = function () {
  if (!S || S.over) return;
  if (!S.base) { S.mode = 'journey'; return hub(); }
  G.queue = []; S.tmp = {};
  S.camp = { fort: 0, watch: 0, trap: 0, fire: false, dark: false, shelter: 2 };
  const b = S.base, d = dIn();
  updStats();
  if (G.ui && G.ui.save) G.ui.save(serialize());
  const L = [];
  L.push(pick(DAWN[S.weather] || DAWN.clear));
  L.push(`${b.folk} ${plural(b.folk, 'resident')} and ${S.crew.length ? S.crew.length + ' in your circle' : 'no one close to you'}. Food for ${foodDays()} ${plural(foodDays(), 'day')}, water for ${waterDays()}. The mood is ${moodWordB(b.morale)}.`);
  if (b.news.length) L.push(b.news.slice(-2).join(' '));
  if (foodDays() <= 1 || waterDays() <= 1) L.push('The stores are nearly bare.');
  if (b.sick > 0) L.push(`${b.sick} ${plural(b.sick, 'person is', 'people are')} sick.`);
  if (b.herd) L.push(b.herd.eta <= 1 ? 'The herd is almost here.' : `A herd is moving through the valley, perhaps ${b.herd.eta} days out.`);
  if (b.raidDue) L.push('Raiders were seen. They will come tonight.');
  if (b.caravan > 0) L.push('A trading caravan is camped outside the gate.');
  if (b.plot >= 2) L.push('You catch conversations that stop when you walk up.');
  const ch = [];
  ch.push({ t: 'Build & improve', sub: 'walls, garden, well, watch…', grp: 'w', gl: 'The place', do: buildMenu });
  ch.push({ t: 'Patrol & fortify', sub: 'watch tonight · drills', grp: 'w', do: patrolMenu });
  ch.push({ t: 'Scavenging run', sub: 'scrap, supplies · risk', grp: 'k', gl: 'Work', do: scavMenu });
  ch.push({ t: 'Hunt & forage', sub: 'food, water', grp: 'k', do: huntMenu });
  ch.push({ t: 'Trade', sub: b.caravan > 0 ? 'the caravan is here' : 'seek out the crossroads market', grp: 'k', do: tradeAction });
  ch.push({ t: 'Recruit', sub: 'notices, the radio, open arms', grp: 'p', gl: 'People', do: recruitMenu });
  ch.push({ t: 'Hold council', sub: 'laws, trials, ration, speeches', grp: 'p', do: councilMenu });
  ch.push({ t: 'Rest & tend', sub: 'heal · crew · the sick', grp: 'p', do: restMenu });
  ch.push({ t: 'Retire / hand it on', sub: d < 10 ? 'too soon' : 'let the place carry on without you', dis: () => (dIn() < 10 ? `You have only been here ${dIn()} days. It is too soon to hand anything on.` : ''), cls: 'special', grp: 'e', gl: 'The long view', do: retireConfirm });
  ch.push({ t: 'Take to the road again', sub: 'leave it behind', cls: 'dark', grp: 'e', do: roadConfirm });
  show({ text: L.join(' '), head: `Day ${S.day} · ${b.name}`, hub: true, choices: ch });
};

/* ---------- build ---------- */
const STRUCT = {
  walls: { n: 'Walls', t: ['Patch the fence line', 'Raise the outer wall', 'Add a gatehouse and a ditch', 'Build the inner keep'], cost: l => ({ scrap: 2 + 2 * l }) },
  garden: { n: 'Garden', t: ['Turn the first beds', 'Plant the long rows', 'Raise a glasshouse of salvaged windows', 'Terrace and compost everything'], cost: l => ({ scrap: 1 + l, food: l === 1 ? 1 : 2 }) },
  well: { n: 'Well & cistern', t: ['Clear and cap the water source', 'Dig deeper and add a pump', 'Add a rain cistern and filters', 'Pipe water to every building'], cost: l => ({ scrap: 2 + 2 * l }) },
  watch: { n: 'Watchtower', t: ['Rig a lookout post', 'Build a proper tower and a bell', 'Add a second post and alarm wire', 'Man a full rotation of watchers'], cost: l => ({ scrap: 2 * l + 1 }) },
  infirmary: { n: 'Infirmary', t: ['Clear a clean room and boil the linen', 'Stock shelves and cots', 'Build a quarantine annex', 'Open a proper clinic'], cost: l => (l > 1 ? { scrap: 1 + l, meds: 1 } : { scrap: 2 }) },
  workshop: { n: 'Workshop', t: ['Set up a bench and vise', 'Build a forge from a drum', 'Add a lathe and a rack of tools', 'Run a real foundry'], cost: l => ({ scrap: 2 + l }) },
  radio: { n: 'Radio mast', t: ['Wire up a receiver on the roof', 'Raise a mast and a tuned antenna', 'Add a booster and a log-keeper', 'Broadcast every night, to everyone'], cost: l => ({ scrap: 2 + l, fuel: l <= 2 ? 1 : 0 }) }
};
function buildCost(k) {
  const l = S.base[k] + 1; const c = Object.assign({}, STRUCT[k].cost(l));
  const disc = (perk('build') ? 1 : 0) + (S.base.workshop >= 2 ? 1 : 0);
  if (c.scrap) c.scrap = Math.max(1, c.scrap - disc);
  for (const r in c) if (!c[r]) delete c[r];
  return c;
}
const costStr = c => Object.keys(c).map(r => c[r] + ' ' + RN[r].toLowerCase()).join(', ');
function buildMenu() {
  const b = S.base, ch = [];
  Object.keys(STRUCT).forEach(k => {
    const l = b[k]; const c = l >= 4 ? {} : buildCost(k);
    ch.push({ t: `${STRUCT[k].n} ${l}→${Math.min(4, l + 1)}`, sub: l >= 4 ? 'complete' : STRUCT[k].t[l] + ' · ' + costStr(c), cost: c, dis: () => (b[k] >= 4 ? 'Nothing more to build' : ''), do: () => buildDo(k) });
  });
  ch.push({ t: 'Never mind', do: SETTLE.hub });
  scene('What does the place need most? Every project is a day of hands, and folk with something to do are folk with something to lose.', ch, 'Build');
}
function buildDo(k) {
  const b = S.base, l = b[k] + 1;
  const hard = l >= 3;
  const dc = 5 + l;
  const finish = () => {
    b[k] = l; bump({ morale: 3, fame: 1 });
    go(() => say(`${STRUCT[k].t[l - 1]}. By dusk it is done, and it looks like a thing that was always meant to be there. ${k === 'radio' ? 'The first thing it picks up is wind.' : ''}`.trim(), null, { mind: 3 }, STRUCT[k].n + ' ' + l));
  };
  if (!hard) return finish();
  scene(`${STRUCT[k].t[l - 1]}. It is the kind of job that is easy to do badly. How do you run it?`, [
    { t: 'Do it carefully', sub: `Wits · ${odds('wits', dc, { bonus: perk('mech') || perk('build') ? 2 : 0 })}%`, chk: ['wits', dc], o: { bonus: perk('mech') || perk('build') ? 2 : 0 }, ok: finish, no: () => go(() => { addRes('scrap', Math.ceil((STRUCT[k].cost(l).scrap || 2) / 2)); say('It goes wrong in the middle: a beam that does not fit, a joint that will not hold. You salvage half the materials and the rest of your temper.', null, { mind: -2 }, 'Setback'); }) },
    { t: 'Put everyone on it', sub: b.folk >= 4 ? 'folk work · morale −' : 'not enough hands', dis: () => (b.folk < 4 ? 'Needs four or more folk' : ''), do: () => { bump({ morale: -4 }); finish(); } }
  ], 'Hard Work');
}

/* ---------- patrol ---------- */
function patrolMenu() {
  const b = S.base, ch = [];
  ch.push({ t: 'Walk the perimeter', sub: 'watch tonight · +defence', do: () => go(() => { S.camp.watch = 1; heatUp(-8); mind(-1); const f = chance(0.3) ? { scrap: ri(1, 2) } : null; say(f ? 'You walk the fence in long slow loops, and in the ditch by the north corner you find what someone dropped running. Tonight you will know every sound the dark makes.' : 'You walk the fence in long slow loops, touching posts, looking for weak places. Tonight you will know every sound the dark makes.', null, f, 'Patrol'); }) });
  ch.push({ t: 'Fortify the gate', sub: '2 scrap · stronger tonight', cost: { scrap: 2 }, do: () => go(() => { S.camp.fort = perk('build') ? 2 : 1; say('Logs against the gate, a chain, a bucket of nails scattered where an attacker will step. It will not stop a siege. It will make the first minute very bad for someone.', null, null, 'Fortify'); }) });
  ch.push({ t: 'Set alarm lines', sub: '2 scrap · warning', cost: { scrap: 2 }, do: () => go(() => { S.camp.trap = 1; say('Tin cans on wire, bells on strings, a pit under leaves. You hang a small music across the approaches.', null, null, 'Alarms'); }) });
  ch.push({ t: 'Drill the folk', sub: b.folk >= 3 ? 'three days of readiness · order +' : 'too few', dis: () => (b.folk < 3 ? 'Needs three or more folk' : ''), do: () => go(() => { b.drill = 4; bump({ order: 4, morale: -2 }); say('You run them through it twice: who goes to the wall, who carries water, who takes the children down to the cellar. Nobody enjoys it. Everybody remembers it.', null, null, 'Drill'); }) });
  if (b.herd) {
    ch.push({ t: 'Prepare for the herd', sub: `2 scrap · prepared ${b.herd.prep}/3`, cost: { scrap: 2 }, dis: () => (b.herd && b.herd.prep >= 3 ? 'As ready as you will get' : ''), do: () => go(() => { b.herd.prep++; say('Trenches across the likeliest approach, oil-soaked rags on stakes, the cellar stocked, the children rehearsed in silence. If it comes, it comes to a place that has been thinking about it.', null, null, 'Preparations'); }) });
    ch.push({ t: 'Scout the herd', sub: `Stealth · ${odds('stealth', 8)}% · might turn it`, chk: ['stealth', 8], ok: () => go(() => { if (chance(0.4)) { b.herd = null; say('You lie on a ridge for six hours, watching the herd drift. At the fork it takes the river road, away from you, as if it had somewhere to be. You will not trust that luck, but you will take it.', null, { mind: 3 }, 'It Turns'); } else { b.herd.eta++; b.herd.size = Math.max(4, b.herd.size - 1); say('You count them, and fix the line they are following. It is bad. It is also now a known thing, and a known thing can be planned for.', null, { mind: -1 }, 'Counted'); } }), no: () => go(() => { heatUp(15); say('A twig, a sound, a head turning. You run, and you are not sure whether you have turned them toward you.', null, { mind: -3 }, 'Seen'); }) });
  }
  ch.push({ t: 'Burn back the brush', sub: '1 fuel · fewer wanderers', cost: { fuel: 1 }, do: () => go(() => { b.cleared = 6; heatUp(6); say('You fire the dead grass in a ring, a hundred yards out, and stand watch while it burns. The dead drift toward the light, and the light does what light does.', null, null, 'Cleared Ground'); }) });
  ch.push({ t: 'Never mind', do: SETTLE.hub });
  scene('Walls are only walls until someone is standing behind them. What do you do for the night?', ch, 'Defence');
}

/* ---------- scavenging ---------- */
function scavMenu() {
  const b = S.base;
  const sites = [genSite(), genSite(), genSite()];
  const ch = sites.map(s => ({ t: cap(s.name), sub: `${COND_TXT[s.cond]} · ${riskWord(s.risk)}`, do: () => scavApproach(s) }));
  ch.push({ t: 'Send a work party', sub: b.folk >= 3 ? 'folk go · modest haul · small risk' : 'needs 3 folk', dis: () => (b.folk < 3 ? 'Needs three or more folk' : ''), do: () => go(workParty) });
  ch.push({ t: 'Not today', do: SETTLE.hub });
  scene('The ruins around the place are picked over, but they are never empty. Where do you go?', ch, 'Scavenge');
}
function workParty() {
  const b = S.base;
  if (chance(0.1 + (b.watch ? 0 : 0.04))) {
    const n = loseFolk(1);
    bump({ morale: -6 });
    return say('The party comes back at dusk, one fewer than it left with. Nobody will say where. They put the haul on the table, and nobody will look at it either.', null, { scrap: ri(1, 3) }, 'The Party Returns');
  }
  const hasStuff = chance(0.4);
  say('A line of folk with sacks goes out at dawn and comes back at dusk, dusty and pleased with themselves. It is not a great haul. It is the first time in weeks that anyone has said "we".', null, { scrap: ri(2, 4), food: hasStuff ? ri(1, 3) : 0, meds: chance(0.12) ? 1 : 0 }, 'Work Party');
  bump({ morale: 2 });
}
function scavApproach(s) {
  const ch = [], rk = s.risk, bn = S.base.folk >= 6 ? 1 : 0;
  ch.push({ t: 'Go in quiet', sub: `Stealth · ${odds('stealth', rk + 5, { bonus: bn })}% · no noise`, chk: ['stealth', rk + 5], o: { bonus: bn }, ok: r => go(() => siteWin(s, 1, r)), no: r => go(() => siteHazard(s, r)) });
  ch.push({ t: 'Take your time', sub: `Wits · ${odds('wits', rk + 4, { bonus: bn })}% · more loot`, chk: ['wits', rk + 4], o: { bonus: bn }, ok: r => go(() => siteWin(s, 1.5, r)), no: r => go(() => siteHazard(s, r)) });
  ch.push({ t: 'Hit it hard', sub: `Brawn · ${odds('brawn', rk + 2, { melee: true, bonus: bn })}% · noisy`, chk: ['brawn', rk + 2], o: { melee: true, bonus: bn }, ok: r => { heatUp(12); go(() => siteWin(s, 1.1, r)); }, no: r => { heatUp(12); go(() => siteHazard(s, r)); } });
  if (has('lockpicks') && s.cond === 'sealed') ch.unshift({ t: 'Pick the lock', sub: 'Lock picks · quiet · sure', do: () => go(() => siteWin(s, 1.4, { margin: 3 })) });
  ch.push({ t: 'Look elsewhere', do: scavMenu });
  scene(`${cap(s.name)}. ${COND_TXT[s.cond]} How do you go in?`, ch, 'The Site');
}

/* ---------- hunt ---------- */
function huntMenu() {
  const b = S.base, winter = S.season === 3, g = bestGun();
  const hdc = 7 + (winter ? 1 : 0) + (S.weather === 'snow' ? 1 : 0);
  const bo = perk('hunter') ? 2 : 0;
  const ch = [];
  ch.push({
    t: g ? 'Hunt' : 'Set snares', sub: `Stealth · ${odds('stealth', hdc, { bonus: bo })}% · food`, cost: g ? { ammo: 1 } : { scrap: 1 }, chk: ['stealth', hdc], o: { bonus: bo },
    ok: r => go(() => { if (g && !GEAR[g].quiet) heatUp(8); say(pick(['Still air, a long wait, one breath held. Meat, at last, enough to matter.', 'A deer at the tree line, or what is left of one in this winter-thin country. It will feed the whole table tonight.']), null, { food: ri(4, 7) + (r.margin >= 4 ? 2 : 0) + (winter ? -1 : 0), mind: 2 }, 'Game'); }),
    no: () => go(() => { if (chance(0.3)) zedScene('shambler', 1, { text: 'Your noise has called something. A shambler pushes through the underbrush.' }); else say('Hours of stillness and nothing to show for it but sore knees.', null, null, 'Nothing'); })
  });
  ch.push({ t: 'Forage', sub: `Wits · ${odds('wits', 6 + (winter ? 2 : 0))}% · food`, chk: ['wits', 6 + (winter ? 2 : 0)], ok: () => go(() => say('Berries, wild onion, a stand of cattails by the ditch, mushrooms you are sure of. A lot of small things add up to a meal.', null, { food: ri(2, 4) + (winter ? -1 : 0) }, 'Foraged')), no: () => go(() => say('Picked clean by other hands, or never there at all.', null, null, 'Nothing')) });
  ch.push({ t: 'Fetch water', sub: `Wits · ${odds('wits', 5)}%`, chk: ['wits', 5], ok: () => go(() => say('A seep behind the rock wall, a creek, a roof full of rain. You carry it back in every container you can find.', null, { water: ri(4, 8) + (has('filter') ? 2 : 0) }, 'Water')), no: () => go(() => say('A dry creekbed, a toilet tank, a gutter with a bird nest in it. You find a little.', null, { water: 1 }, 'Scarce')) });
  ch.push({ t: 'Send a hunting party', sub: b.folk >= 4 ? 'folk go · reliable · small risk' : 'needs 4 folk', dis: () => (b.folk < 4 ? 'Needs four or more folk' : ''), do: () => go(() => {
    if (chance(0.12)) { loseFolk(1); bump({ morale: -5 }); return say('They return with meat, and one person fewer. A fall, they say. The way they say it makes you think of other things.', null, { food: ri(3, 5) }, 'The Party Returns'); }
    say('A line of hunters in borrowed boots comes home at dusk with a carcass on a pole. The yard smells of woodsmoke and, for one night, of plenty.', null, { food: ri(4, 8), mind: 2 }, 'The Hunt'); bump({ morale: 3 });
  }) });
  ch.push({ t: 'Not today', do: SETTLE.hub });
  scene('The land will feed you if you work for it. How do you spend the day?', ch, 'Hunt & Forage');
}

/* ---------- trade ---------- */
function tradeAction() {
  const b = S.base;
  if (b.caravan > 0) return go(() => { bump({ trade: 5, fame: 2 }); tradeScene('the caravan traders', b.trade >= 40 ? 'friendly' : 'wary'); });
  scene('There is a crossroads market two hours away, where the travelling traders set up when they dare. Do you go, and how?', [
    { t: 'Go with the surplus', sub: `Charm · ${odds('charm', 7)}%`, chk: ['charm', 7], ok: () => go(() => { bump({ trade: 4, fame: 2 }); tradeScene('the crossroads traders', 'friendly'); }), no: () => go(() => { bump({ trade: 1 }); say('The market is thin today: two hard-faced men and a cart of dented cans. Nobody wants what you carry, or they want it for nothing.', null, null, 'Thin Market'); }) },
    { t: 'Send a trader you trust', sub: b.folk >= 2 ? 'less risk to you' : 'needs 2 folk', dis: () => (b.folk < 2 ? 'Needs two or more folk' : ''), do: () => go(() => { bump({ trade: 3 }); if (chance(0.15)) { loseFolk(1); say('Your trader does not come back. Nobody knows if the road took them or the money did.', null, { scrap: ri(0, 1) }, 'Gone'); } else tradeScene('the market traders', 'friendly'); }) },
    { t: 'Not today', do: SETTLE.hub }
  ], 'The Market');
}

/* ---------- recruit ---------- */
function recruitMenu() {
  const b = S.base, closed = b.law.gates === 'closed';
  const ch = [];
  ch.push({ t: 'Post notices at the crossroads', sub: `1 scrap · Charm · ${odds('charm', 7 - (b.fame >= 40 ? 1 : 0))}%`, cost: { scrap: 1 }, dis: () => (closed ? 'The gates are closed by law' : ''), chk: ['charm', 7 - (b.fame >= 40 ? 1 : 0)], ok: () => go(() => arrival()), no: () => go(() => say('You nail a dozen notices to a dozen posts: FOOD. WATER. WALLS. NO QUESTIONS ASKED. Nobody comes. A week from now, maybe someone will.', null, null, 'Quiet')) });
  ch.push({ t: 'Call on the radio', sub: b.radio >= 1 ? `Wits · ${odds('wits', 7 - b.radio + 1)}%` : 'needs a radio', dis: () => (b.radio < 1 ? 'No radio yet' : closed ? 'The gates are closed by law' : ''), chk: ['wits', 8 - b.radio], ok: () => go(() => { bump({ fame: 3 }); if (chance(0.5)) radioContact(); else arrival(); }), no: () => go(() => say('Static, a woman reading numbers, a hymn in a language you do not know. If anyone hears your call, they do not answer it.', null, { mind: -2 }, 'Static')) });
  ch.push({ t: 'Open the gates and wait', sub: 'a day of waiting · no check', dis: () => (closed ? 'The gates are closed by law' : ''), do: () => go(() => { if (chance(0.55)) arrival(); else say('You sit by the open gate all day and watch the road. Birds. Wind. One dog, which does not come in.', null, { mind: 1 }, 'Waiting'); }) });
  ch.push({ t: 'Search the ruins for survivors', sub: 'risky · you might find someone', do: () => go(() => { if (chance(0.25)) return strangerScene({ kind: pick(['lone', 'kids', 'travelers']) }); arrival(); }) });
  ch.push({ t: 'Never mind', do: SETTLE.hub });
  scene('People are the only wealth that compounds. They are also the only thing that can end you from the inside. How do you draw them in?', ch, 'Recruit');
}

/* ---------- council ---------- */
function councilMenu() {
  const b = S.base, ch = [];
  const lean = S.ration === 'lean';
  ch.push({ t: lean ? 'Restore full rations' : 'Ration hard', sub: lean ? 'morale +' : 'halves the food bill · morale −', do: () => go(() => { if (lean) { S.ration = 'full'; bump({ morale: 6, kindness: 2 }); say('You open the stores and ladle out the real portions. A child asks for more and, for once, gets it.', null, null, 'Full Plates'); } else { S.ration = 'lean'; bump({ morale: -6, order: 3 }); loyAll(-2); say('You read the new numbers aloud in the yard. Nobody says anything. A hungry crowd is quiet in a way you are learning to hear.', null, null, 'Hard Rations'); } }) });
  ['lenient', 'firm', 'harsh'].forEach(j => {
    const sub = { lenient: 'forgive, talk it out · kindness +', firm: 'fair rules, fair penalties', harsh: 'whips and exile · order +, fear' }[j];
    ch.push({ t: `Justice: ${j}`, sub, dis: () => (b.law.justice === j ? 'Already the law' : ''), do: () => go(() => { b.law.justice = j; if (j === 'lenient') { bump({ kindness: 8, order: -5, morale: 3 }); loyAll(3); } else if (j === 'harsh') { bump({ order: 8, kindness: -8, morale: -4 }); loyAll(-4); S.n.cruel++; } else { bump({ order: 2 }); } say({ lenient: 'You announce that disputes will be settled by talk, and that no one will be struck for a mistake. Some of the folk look relieved. A few of them look at you as if you have given them a license.', firm: 'You write the rules on a sheet of tin and nail it to the gate: what is forbidden, and what it costs. They are short, and fair, and no one is above them.', harsh: 'You post the penalties: for theft, the lash; for violence, the gate. Nobody has to be told twice. Nobody sleeps entirely well, either, including you.' }[j], null, null, 'The Law'); }) });
  });
  ch.push({ t: b.law.gates === 'open' ? 'Close the gates' : 'Open the gates', sub: b.law.gates === 'open' ? 'no strangers · defence +' : 'newcomers, caravans, news', do: () => go(() => { if (b.law.gates === 'open') { b.law.gates = 'closed'; bump({ order: 4, kindness: -5 }); say('You chain the gate and post the order: nobody in, nobody out without leave. The wall that was a protection becomes, by the same act, a fence.', null, null, 'Closed'); } else { b.law.gates = 'open'; b.closed = 0; bump({ kindness: 4, morale: 3 }); say('The chain comes off. The first person through is a child chasing a ball. The second is nobody, just the wind.', null, null, 'Open'); } }) });
  ch.push({ t: 'Hold a trial', sub: b.folk >= 3 ? 'a dispute needs judging' : 'no one to try', dis: () => (b.folk < 3 ? 'Too few people to quarrel' : ''), do: () => go(dispute) });
  ch.push({ t: 'Exile a troublemaker', sub: 'order +, kindness −', cls: 'dark', dis: () => (b.folk < 2 ? 'No one to exile' : ''), do: () => go(() => { loseFolk(1); S.n.cruel++; bump({ order: 8, kindness: -9, morale: -3 }); loyAll(-3); if (chance(0.4)) b.grudge = true; say('You pick the one the others are afraid of, or the one who is easiest to lose, and the gate opens for them and closes. They shout your name for a long time from the road.', null, { mind: -4 }, 'Exile'); }) });
  const fc = Math.max(3, Math.ceil(b.folk * 0.7));
  ch.push({ t: 'Hold a feast', sub: `${fc} food · morale +`, cost: { food: fc }, do: () => go(() => { bump({ morale: 14, kindness: 4, order: 1 }); moodAll(10); say('Everything that can be roasted is roasted. Someone has a guitar with four strings; someone else knows all the words. For one evening, the walls are only walls.', null, { mind: 5 }, 'Feast'); }) });
  ch.push({ t: 'Give a speech', sub: `Charm · ${odds('charm', 7)}%`, chk: ['charm', 7], ok: () => go(() => { bump({ morale: 10, order: 3 }); say('You stand on a crate and tell them the truth, which is that they are still here, and that this counts for something. You do not know where the words come from. They know what to do with them.', null, { mind: 2 }, 'Speech'); }), no: () => go(() => { bump({ morale: -3 }); say('You say too much, or too little. Somebody coughs. The crowd drifts apart and the silence afterward is embarrassing and enormous.', null, { mind: -2 }, 'Flat') }) });
  ch.push({ t: 'Share the power', sub: b.shared ? 'already a council' : 'a council of elders · order −, trust +', dis: () => (b.shared ? 'Already shared' : ''), do: () => go(() => { b.shared = true; b.plot = 0; bump({ order: -8, kindness: 8, morale: 6 }); loyAll(3); say('You name five people to sit at the table with you: a nurse, a farmer, a skeptic, and two you suspect of wanting your job. The meetings are long. The decisions are better. The plots, for now, die in the open.', null, null, 'A Council'); }) });
  ch.push({ t: 'Never mind', do: SETTLE.hub });
  scene('Walls keep out the dead. Laws keep out everything else. What do you decide?', ch, 'Council');
}
function dispute() {
  const a = pick(FIRST), c2 = pick(FIRST.filter(x => x !== a));
  const topic = pick(['a missing ration of beans', 'whose turn it is on the night watch', 'a fence post that is on somebody\'s bed', 'a child\'s injury and who left the gate open', 'a stolen blanket, which turns out to be a stolen blanket']);
  scene(`${a} and ${c2} stand in front of the council table. The quarrel is about ${topic}. By now it is also about everything else.`, [
    { t: 'Rule for the weaker party', sub: 'kindness +', do: () => { bump({ kindness: 5, order: -2, morale: 3 }); say('You listen to both of them, and you decide for the one with less. It is not law, exactly. It is a kind of justice that can be afforded.', null, null, 'Judgement'); } },
    { t: 'Rule by the letter', sub: 'order +', do: () => { bump({ order: 5, morale: -1 }); say('You apply the posted rule to the letter, even where it hurts. The loser grumbles. The crowd, watching, learns that the rules are real.', null, null, 'Judgement'); } },
    { t: 'Make them share the cost', sub: `Charm · ${odds('charm', 8)}%`, chk: ['charm', 8], ok: () => { bump({ order: 3, kindness: 3, morale: 5 }); say('You find the third thing, the one that makes both of them a little wrong and a little right. By the end they are laughing about it, sourly.', null, null, 'Judgement'); }, no: () => { bump({ morale: -4 }); say('You try for a clever compromise and manage to insult both of them equally. They agree on exactly one thing, and it is you.', null, null, 'Judgement'); } },
    { t: 'Punish them both', cls: 'dark', do: () => { bump({ order: 8, kindness: -8, morale: -5 }); S.n.cruel++; loyAll(-3); say('You make an example of both, and the yard goes very quiet. The quarrels stop. So does most of the talking.', null, null, 'Judgement'); } }
  ], 'The Trial');
}

/* ---------- rest & tend ---------- */
function restMenu() {
  const b = S.base, ch = [];
  ch.push({ t: 'Rest', sub: 'heal · mind +', do: () => go(() => { S.crew.forEach(c => { healC(c, 15); moodC(c, 4); c.fever = 0; }); S.fever = Math.max(0, S.fever - 1); heatUp(-12); say(pick(['You let the day go by without a plan. For once the place runs on its own, and you are one more person sitting in the sun.', 'A day of nothing. You mend what can be mended, count what is left, and sleep like someone who has been owed it.']), null, { hp: 20 + b.infirmary * 3, mind: 8 }, 'Rest'); }) });
  if (S.crew.length) ch.push({ t: 'Spend time with the crew', sub: 'talk, treat, mend what is between you', do: crewMenu });
  ch.push({ t: 'Tend the sick', sub: b.sick > 0 ? `1 meds · ${b.sick} sick` : 'no one is sick', cost: { meds: 1 }, dis: () => (b.sick <= 0 ? 'No one is sick' : ''), do: () => go(() => { const n = Math.min(b.sick, 2 + b.infirmary + (perk('medic') ? 2 : 0)); b.sick -= n; bump({ kindness: 3, morale: 3 }); S.n.helped++; say(`You go cot to cot with boiled water and what medicine there is. ${n} ${plural(n, 'person turns', 'people turn')} the corner by evening. It is slow, tender work, and it is the kind that makes people trust a place.`, null, { mind: 2 }, 'The Sick Room'); }) });
  ch.push({ t: 'Mend the garden & yard', sub: 'small gains · mind +', do: () => go(() => { const f = b.garden > 0 ? ri(1, 3) : 0; say('Weeds, a split fence rail, a roof tile, the thousand small repairs that nobody notices until they are not done. You work alongside the folk, and the work talks for you.', null, { food: f, scrap: chance(0.4) ? 1 : 0, mind: 4 }, 'Mending'); bump({ morale: 2 }); }) });
  ch.push({ t: 'Never mind', do: SETTLE.hub });
  scene('The place can run a day without you. Sometimes it should.', ch, 'Rest & Tend');
}
function crewMenu() {
  const ch = S.crew.map(c => ({ t: c.name, sub: `${c.roleN} · ${moodWord(c)} · HP ${c.hp}`, do: () => crewOne(c) }));
  ch.push({ t: 'Back', do: restMenu });
  scene('Who do you spend the day with?', ch, 'Crew');
}
function crewOne(c) {
  if (c.secret && c.secret.k === 'kin') { c.secret.k = 'kinS'; c.secret.who = c.secret.who || 'family'; }
  const ch = [];
  ch.push({ t: 'Talk', sub: `${c.roleN} · ${c.traits.map(t => TRAITS[t]).join(', ')}`, do: () => go(() => { if (!crewEvent(c, 'talk')) genericTalk(c); }) });
  ch.push({ t: 'Share a proper meal', sub: '1 food · mood +', cost: { food: 1 }, do: () => go(() => { moodC(c, 14); loyC(c, 4); say(`You and ${c.name} sit down to a meal at a table, with plates. It is small, and it is the best thing in the day.`, null, { mind: 2 }, c.name); }) });
  ch.push({ t: 'Treat their wounds', sub: '1 meds', cost: { meds: 1 }, dis: () => (c.hp >= c.hpMax - 10 && !c.fever ? 'They are fine' : ''), do: () => go(() => { healC(c, 35 + (perk('medic') ? 10 : 0)); c.fever = 0; loyC(c, 3); say(`You clean and dress ${c.name}'s wounds. They watch you work and say nothing, which is its own thanks.`, null, null, c.name); }) });
  ch.push({ t: 'Look them over', sub: `Wits · ${odds('wits', 8)}%`, chk: ['wits', 8], ok: () => go(() => lookOver(c, true)), no: () => go(() => { loyC(c, -4); say(`You study ${c.name} for signs, and they notice you studying. "Something wrong?" The air is a little colder.`, null, null, c.name); }) });
  ch.push({ t: 'Back', do: crewMenu });
  scene(`${c.name}, ${c.roleN}. ${isDog(c) ? 'A very good dog.' : TRAIT_DESC[c.traits[0]] + ' ' + TRAIT_DESC[c.traits[1]]}\n\nHP ${c.hp}/${c.hpMax} · Trust: ${moodWord(c)}${c.fever ? ' · feverish' : ''}`, ch, c.name);
}

/* ---------- leave / retire ---------- */
function retireConfirm() {
  scene(`You could step back. Not die, not run: hand over the keys to the people who have learned the walls, and let the place go on without you. ${S.base.folk + S.crew.length ? 'Whatever it becomes, it will become it without you at the center.' : 'There is almost no one left to hand it to; it would be a quiet kind of leaving.'}`, [
    { t: 'Hand it on', cls: 'special', do: () => SETTLE.legacy() },
    { t: 'Not yet', do: SETTLE.hub }
  ], 'Retire?');
}
function roadConfirm() {
  const b = S.base, ch = [];
  ch.push({ t: 'Go with your crew, alone', sub: S.crew.length ? 'the folk stay · you take half the stores' : 'you walk out alone', cls: 'dark', do: () => takeRoad() });
  ch.push({ t: 'Lead them all out', sub: b.folk >= 3 ? 'an exodus · the place ends here' : 'needs three or more folk', dis: () => (b.folk < 3 ? 'There are too few of you for a column' : ''), do: () => endRun('t_exodus') });
  ch.push({ t: 'Ride out with the caravan', sub: b.caravan > 0 || b.trade >= 30 ? 'leave it to the folk' : 'no caravan here', dis: () => (b.caravan > 0 || b.trade >= 30 ? '' : 'No caravan is passing'), do: () => endRun('t_exodus') });
  ch.push({ t: 'Stay', do: SETTLE.hub });
  scene('The road is still there. It is always there; it is the one thing the end of the world did not take. If you leave, nobody can say you were wrong. They can only say you left.', ch, 'The Road Again');
}
function takeRoad() {
  const b = S.base;
  S.res.food = Math.floor(S.res.food / 2); S.res.water = Math.floor(S.res.water / 2); S.res.scrap = Math.floor(S.res.scrap / 2);
  S.mode = 'journey'; S.base = null; S.goal = { id: 'drifter' }; S.total = 9999; S.flags.haven = null; S.ration = 'full'; S.flags.leftBase = b.name; S.camp = { fort: 0, watch: 0, trap: 0, fire: false, dark: false, shelter: 1 };
  mind(-5);
  say(`${b.folk ? b.folk + ' people stand at the gate to watch you go. Nobody asks you to stay, which is somehow worse than if they had.' : 'There is no one to see you off.'} ${b.name} gets smaller behind you, and then it is just a smoke line, and then it is a story.`, () => hub(), null, 'On the Road');
}

/* ---------- night ---------- */
SETTLE.night = function () {
  if (!S || S.over || !S.base) return;
  const b = S.base, d = dIn(), c = S.camp || {};
  if (b.herd && b.herd.eta <= 0) return herdNight();
  if (b.raidDue) { b.raidDue = 0; return raidNight(); }
  let pRaid = clamp(0.018 + b.fame / 1500 + d / 2500 + (b.grudge ? 0.04 : 0) + (b.spy ? 0.03 : 0) + S.heat / 1200 - b.watch * 0.003 - (b.law.gates === 'closed' ? 0.015 : 0), 0.02, 0.22);
  const pop = b.folk + S.crew.length + 1;
  pRaid *= 0.4 + 0.6 * Math.min(1, pop / 6);
  if (d < 6) pRaid = 0.01;
  if (chance(pRaid)) return raidNight();
  if ((S.weather === 'storm' || (S.weather === 'snow' && b.walls < 2)) && chance(0.3)) return stormNight();
  if (b.thief && !c.watch && chance(0.4)) {
    const t = ri(1, 3); addRes('food', -t); if (chance(0.4)) addRes('scrap', -1);
    news('Something went missing in the night.');
    return say('You wake to the hush of a place that has been visited. The pantry door is closed, which is the wrong thing: someone closed it carefully, after.', null, null, 'Light Fingers');
  }
  const pz = 0.07 + S.heat / 400 - (b.cleared > 0 ? 0.05 : 0) - b.walls * 0.01 - (c.trap ? 0.03 : 0);
  if (chance(pz)) return zedNight();
  if (S.crew.length && chance(0.25)) safeCrewEvent('night');
};

function zedNight() {
  const d = dIn(), n = ri(1, 2 + Math.floor(d / 40));
  const type = d > 30 && chance(0.2) ? pick(['runner', 'bloater', 'crawler']) : 'shambler';
  incident();
  zedScene(type, n, { text: `The bell on the wire rings once, then again. ${cap(n === 1 ? 'a ' + type : n + ' ' + ZED[type].pl)} ${n === 1 ? 'is' : 'are'} at the fence, pawing the wire, drawn by the smell of cooking or just by the habit of being drawn.` });
}

function stormNight() {
  const b = S.base;
  scene(`The storm comes in off the hills with a roar like a train. Rain rakes the roofs. Something on the wall starts to tear, and the sound of the wind covers the sound of everything else.`, [
    { t: 'Go out and secure it', sub: `Brawn · ${odds('brawn', 8 - b.walls)}%`, chk: ['brawn', 8 - b.walls], ok: () => say('You and three others hold a sheet of corrugated iron against the gale for an hour, hands bleeding, laughing like lunatics. By morning it holds.', null, { mind: 2, water: ri(1, 3) }, 'Riding It Out'), no: () => { b.walls = Math.max(0, b.walls - (chance(0.4) ? 1 : 0)); hurt(ri(4, 9), 'fall'); if (!S.over) say('A sheet of metal gets loose and finds you. You make it back inside bleeding, and the storm takes the rest of the night to finish what it started.', null, { food: -1 }, 'Torn Open'); } },
    { t: 'Stay in and wait', do: () => { if (chance(0.5)) { addRes('food', -1); addRes('scrap', -1); bump({ morale: -3 }); } say('You sit with the others in the dark, in a room that smells of wet wool, while the storm tries every door. In the morning, the yard is a ruin of branches and a few things are missing.', null, { mind: -2 }, 'The Storm'); } }
  ], 'Storm');
}

/* raids */
function raidNight() {
  const b = S.base, d = dIn(), def = defense();
  const pop = b.folk + S.crew.length + 1;
  const str = (3 + d / 14 + b.fame / 30 + ri(0, 4) + (b.grudge ? 2 : 0) + (b.spy ? 2 : 0) - (b.raidWeak ? 3 : 0)) * clamp(pop / 6, 0.55, 1.15);
  const n = clamp(Math.round(str * 1.3), 4, 30);
  const gap = str - def;
  b.spy = false; b.raidWeak = false; b.raids = (b.raids || 0) + 1; S.n.raids++; incident(); heatUp(8);
  if (gap < -6) {
    b.grudge = false; bump({ fame: 2, morale: 3 });
    return say(`Torchlight at the tree line, ${n} shapes, a voice calling a count. Then nothing: they study the wall for a long time, and the watchers study them back. By midnight they are gone, and a young man on the wall says, wonderingly, "They looked at us and left."`, null, null, 'Tested');
  }
  const dc = clamp(7 + Math.round(gap / 1.5), 5, 12);
  const ch = [];
  if (gap >= 7) ch.push({ t: 'Abandon the walls', sub: 'they will not be held', cls: 'dark', do: () => endRun('t_raid') });
  ch.push({ t: 'Hold the wall', sub: `Nerve · ${odds('nerve', dc, { gun: true })}%`, chk: ['nerve', dc], o: { gun: true }, ok: r => raidRepel(n, gap, r), no: r => raidBreach(n, gap, r) });
  ch.push({ t: 'Parley through the gate', sub: `Charm · ${odds('charm', dc + 1)}%`, chk: ['charm', dc + 1], ok: () => { b.grudge = false; bump({ fame: 1 }); say('You talk through a slot in the gate for an hour. You say numbers, and names, and what it will cost them to be wrong. They take a few cans off the road and go find a softer place.', null, loseSome(0.08), 'Talked Down'); }, no: r => raidBreach(n, gap + 2, r) });
  ch.push({ t: 'Pay them off', sub: '3 food, 2 scrap · they will be back', cost: { food: 3, scrap: 2 }, do: () => { b.grudge = chance(0.5); bump({ fame: -2, order: -3, morale: -4 }); say('A basket over the wall, a nod. They are polite about it. It is the politeness of a landlord.', null, null, 'Tribute'); } });
  if (S.items.molotov > 0) ch.push({ t: 'Burn them off the road', sub: '1 molotov · sure', do: () => { S.items.molotov--; S.n.kills += 3; heatUp(20); raidRepel(n, gap - 2, { margin: 4 }); } });
  scene(`The bell goes at the worst hour. Torchlight at the tree line: ${n} figures spreading along the road, rifles low, in no hurry. They know a wall when they see one, and they have been counting yours. ${b.grudge ? 'They are the ones you turned away.' : ''}`, ch, 'Raiders at the Gate');
}
function raidRepel(n, gap, r) {
  const b = S.base;
  S.n.kills += Math.ceil(n / 3); b.grudge = false; b.raidFails = Math.max(0, b.raidFails - 1);
  bump({ fame: 4, order: 3, morale: 5 }); heatUp(12);
  let t = pick(['It is short, ugly, and noisy. Then the dark takes the survivors back, and the wall is still a wall.', 'They come at the gate in a rush, and the folk behind it do the thing they practiced. Nobody who held the line will talk much about it.']);
  const f = Object.assign({ mind: -2 }, chance(0.6) ? randLoot(2, ['food', 'ammo', 'scrap']) : {});
  if (gap > -1 && (r.margin || 0) < 4 && chance(0.5)) { const v = pickVictim(); woundVictim(v, ri(6, 14), 'raiders', 0); if (S.over) return; t += v === 'me' ? ' You take a graze that you will feel later.' : ` ${v.name} is hurt, and refuses to say how badly.`; }
  say(t, null, f, 'Held');
}
function raidBreach(n, gap, r) {
  const b = S.base;
  b.raidFails++; incident(); heatUp(10); S.n.kills += 1;
  const lost = loseFolk(ri(1, 2) + (gap >= 5 ? 1 : 0));
  addRes('food', -Math.floor(S.res.food * 0.3)); addRes('scrap', -Math.floor(S.res.scrap * 0.3)); addRes('ammo', -Math.floor(S.res.ammo * 0.3));
  const wallFell = b.walls > 0 && chance(0.75); if (wallFell) b.walls--;
  bump({ morale: -12, order: -4, fame: -2 });
  const v = pickVictim(); woundVictim(v, ri(10, 22), 'raiders', 0); if (S.over) return;
  const done = b.raidFails >= 3 || (b.walls <= 0 && b.raidFails >= 2 && b.folk + S.crew.length <= 3) || (b.folk <= 0 && S.crew.length === 0);
  if (done) return endRun('t_raid');
  say(`They break through at the corner where the wall was weakest. For a long, bad hour there is nothing but fire and shouting and the sound of the stores being carried off. By dawn they are gone, and ${lost} of yours with them or under the yard.${wallFell ? ' The wall is down in two places.' : ''}${v !== 'me' && !S.crew.includes(v) ? ` ${v.name} does not get up.` : ''} The place is still yours. It is also, now, a place that has been taken once.`, null, { mind: -6 }, 'Breached');
}

/* herd */
function herdNight() {
  const b = S.base, hd = b.herd, size = hd.size, prep = hd.prep;
  b.herd = null; incident();
  const wall = b.walls * 2 + b.watch + prep * 1.5;
  const dcH = clamp(8 + Math.round((size - wall) / 2), 5, 13);
  const dcS = clamp(7 + Math.round(size / 5) - prep - (b.walls >= 2 ? 1 : 0), 5, 13);
  const ch = [];
  ch.push({ t: 'Hold the walls', sub: `Nerve · ${odds('nerve', dcH, { gun: true })}%`, chk: ['nerve', dcH], o: { gun: true }, ok: () => herdPass(size, 'You hold. All night the dead lean on the fence like a tide against a seawall, and the wall creaks, and the folk pour water and oil and fire down on them until the weight lifts.', 2), no: () => herdFail(size, prep) });
  ch.push({ t: 'Go dark and silent', sub: `Stealth · ${odds('stealth', dcS)}%`, chk: ['stealth', dcS], ok: () => herdPass(size, 'You put out every fire and put every child in the cellar with a hand over their mouth. The herd goes by the walls like weather. It takes four hours. When it is over, no one speaks for a long time.', 0), no: () => herdFail(size, prep) });
  ch.push({ t: 'Draw them off with fire', sub: `2 fuel, 1 scrap · Nerve · ${odds('nerve', dcH - 2)}%`, cost: { fuel: 2, scrap: 1 }, chk: ['nerve', dcH - 2], ok: () => { heatUp(25); herdPass(size, 'A burning wagon on the east road, rolled downhill. The herd turns toward the light, as it always does, and follows it over the ridge. You watch the glow shrink with a tight feeling in your chest.', 0); }, no: () => herdFail(size, prep) });
  if (b.walls <= 1) ch.push({ t: 'Run for the river', sub: 'abandon the place', cls: 'dark', do: () => endRun('t_herd') });
  scene(`They come out of the east at dusk: not a pack, not a wandering handful, but a herd, brown and slow and enormous, with the slow weight of a thing that has forgotten how to stop. ${size > 8 ? 'It fills the valley.' : 'It fills the road.'} They are walking toward you without knowing it, the way water walks downhill.`, ch, 'The Herd');
}
function herdPass(size, text, cost) {
  const b = S.base; S.n.kills += cost ? ri(4, 9) : 0;
  bump({ fame: 3, morale: 6 }); heatUp(15);
  if (cost && chance(0.5)) { loseFolk(1); text += ' You lose one of yours to a hand through the fence, who should not have been near the wall.'; }
  say(text, null, { mind: -4, ammo: cost ? -ri(0, 2) : 0 }, 'The Herd Passes');
}
function herdFail(size, prep) {
  const b = S.base, thr = size / 4;
  if (b.walls + prep + b.watch / 2 < thr) return endRun('t_herd');
  const n = loseFolk(ri(1, 3)); b.walls = Math.max(0, b.walls - 1);
  addRes('food', -Math.floor(S.res.food * 0.3)); bump({ morale: -14 });
  const v = pickVictim(); woundVictim(v, ri(12, 26), 'horde', 0.08); if (S.over) return;
  say(`The wall gives where it was thinnest. For an hour the dead are in the yard, and then the folk who stayed on their feet drive them out. You count the cost at dawn: ${n} gone, a wall breached, the stores ruined by trampling. It could have been the end. It was only a very bad night.`, null, { mind: -8 }, 'Overrun');
}

/* ---------- arrivals ---------- */
const ARR = {};
function arrival(kind) {
  const b = S.base;
  if (!kind) kind = wpick([['family', 2.2], ['lone', 2.2], ['armed', 1.2], ['sick', 1], ['skilled', 1.6], ['orphans', 1.1], ['spy', 0.7 + (b.fame > 30 ? 0.5 : 0)], ['bitten', 1]], x => x[1])[0];
  return ARR[kind]();
}
ARR.family = function () {
  const b = S.base, n = ri(3, 5), kids = Math.min(n - 1, ri(1, 2));
  scene(`A family comes up the road with a hand-cart: ${n} of them, ${kids} ${plural(kids, 'child', 'children')} among them. They stop a hundred yards out and wait to be told. The cart has a clock on it. It is the only thing that has not been sold.`, [
    { t: 'Take them all in', sub: `${n} more mouths`, do: () => { addFolk(n, kids); b.saved += n; S.n.helped++; bump({ kindness: 6, morale: 3, fame: 4 }); say('The children are asleep in a heap by nightfall. The father wants to work off every meal. You tell him there will be time.', null, { mind: 3 }, 'A Family'); } },
    { t: 'Only those who can work', sub: 'send the children on', cls: 'dark', do: () => { addFolk(n - kids, 0); S.n.cruel++; bump({ order: 3, kindness: -10, morale: -4 }); loyAll(-5); say('The mother says nothing. She picks up the smallest one and walks back toward the road. The father stays, and does not look at you again for weeks.', null, { mind: -8 }, 'The Cost'); } },
    { t: 'Feed them and send them on', sub: '2 food', cost: { food: 2 }, do: () => { S.n.helped++; bump({ kindness: 3, fame: 2 }); say('They eat on the road, in a line, with their backs to the wall. At dusk the clock on their cart chimes once, and they are gone.', null, { mind: 1 }, 'Kindness'); } },
    { t: 'Turn them away', cls: 'dark', do: () => { bump({ kindness: -4 }); say('You stand on the wall until they are specks. You tell yourself that the wall is the reason you are alive.', null, { mind: -3 }, 'The Wall'); } }
  ], 'Strangers at the Gate');
};
ARR.lone = function () {
  const b = S.base, bitten = chance(0.25);
  const who = pick(FIRST);
  scene(`A single figure at the gate, walking carefully, hands visible. ${who} says they have been alone for three weeks and can do anything: fix engines, set bones, dig. ${bitten ? 'They keep their left arm close against their ribs.' : 'They look straight at you while they say it.'}`, [
    { t: 'Check them first', sub: `Wits · ${odds('wits', 7)}%`, chk: ['wits', 7], ok: () => {
      if (bitten) return scene(`You make them roll the sleeve before they set a foot inside. The bite is two days old, ringed grey. ${who} does not argue. "I know," they say. "I thought maybe you would not look."`, [
        { t: 'End it gently', sub: 'mercy', do: () => { S.n.mercy++; mind(-5); bump({ kindness: 2 }); say(`You walk them to the quiet end of the field, and do it as gently as it can be done. You bury ${who} where someone will plant something, later.`, null, null, 'Mercy'); } },
        { t: 'Let them go', do: () => { S.n.mercy++; bump({ kindness: 1 }); say('You hand them a canteen and open the gate. They walk away into the afternoon, shoulders square, to find some place of their own.', null, { water: -1, mind: -3 }, 'Departure'); } },
        { t: 'Lock them in the cellar', sub: 'risky · perhaps a cure', cls: 'dark', do: () => { b.hidden = { left: ri(2, 3), open: true }; bump({ morale: -3 }); say('You chain the cellar door and set a watch. No one sleeps well. In three days you will know something, and you will not like it.', null, null, 'Locked Away'); } }
      ], 'The Bite');
      addFolk(1); b.saved++; S.n.helped++; bump({ kindness: 3, fame: 2 }); say(`${who} is clean, and ashamed to have been suspected, and then, a little later, pleased to have been checked: it means someone is keeping count. They are put to work.`, null, null, 'A Neighbor');
    }, no: () => {
      if (bitten) { b.hidden = { left: ri(2, 4) }; addFolk(1); b.saved++; return say(`${who} stays. It is fine. They are quiet, they work, they ask for the corner furthest from the others. You are not suspicious of anyone yet.`, null, null, 'A Neighbor'); }
      addFolk(1); b.saved++; say(`${who} is clean enough, and eager enough, and you are not sure whether your checking offended them. They get on with it.`, null, null, 'A Neighbor');
    } },
    { t: 'Take them in', do: () => { if (bitten) { b.hidden = { left: ri(2, 4) }; addFolk(1); b.saved++; return say(`${who} settles into a corner of the barn. By the end of the week, you have something to be afraid of.`, null, null, 'A Neighbor'); } addFolk(1); b.saved++; S.n.helped++; bump({ kindness: 3 }); say(`${who} sleeps for sixteen hours. They fix the pump the next morning and, without being asked, the gate hinge after.`, null, { mind: 2 }, 'A Neighbor'); } },
    { t: 'Turn them away', cls: 'dark', do: () => { bump({ kindness: -3 }); say(`${who} nods, as if it were what they had expected, and walks back the way they came. For a long time you can see them, a shape on a flat road.`, null, { mind: -2 }, 'The Gate'); } }
  ], 'A Stranger');
};
ARR.armed = function () {
  const b = S.base;
  scene(`Three people with rifles and cold eyes stop at the gate. The tallest, a woman with a scar through her eyebrow, says they have walked a long way and would like to stay. She does not say please. She says, "We bring our own guns, and our own rules."`, [
    { t: 'Accept them, on their terms', sub: 'defence +, order −', do: () => { addFolk(3); b.saved += 3; b.drill = Math.max(b.drill, 3); bump({ order: -8, fame: 3, morale: -2 }); b.armed = true; say('They are good at it. Within a week the walls have a rhythm to them. Within two, there are things people stop saying in front of the three.', null, { ammo: 2 }, 'The Three'); } },
    { t: 'Set the terms yourself', sub: `Charm · ${odds('charm', 8)}%`, chk: ['charm', 8], ok: () => { addFolk(3); b.saved += 3; bump({ order: 3, fame: 3 }); say('You take their rifles for the night, and give them back at breakfast, with a bowl. The woman with the scar looks at you for a long time, and then at the rifle, and then, slowly, laughs. "Fine."', null, { ammo: 2, mind: 2 }, 'On Your Terms'); }, no: () => { b.grudge = true; say('They look at you the way a man looks at a locked door. "Suit yourself." They go. You have the uncomfortable feeling that you have been added to a list.', null, null, 'The List'); } },
    { t: 'Refuse them', do: () => { if (chance(0.45)) { b.grudge = true; say('They do not argue. They take the road north, and one of them looks back at the walls the way a surveyor looks at a field.', null, null, 'Refused'); } else say('They shrug. It does not seem to matter much to them. You watch until they are gone.', null, null, 'Refused'); } }
  ], 'Armed Travelers');
};
ARR.sick = function () {
  const b = S.base, n = ri(3, 5);
  scene(`${n} travelers at the gate, wrapped to the eyes in scarves, coughing the damp, long cough. They need rest, food, a place out of the weather. They say it is only a cold. They say it twice.`, [
    { t: 'Quarantine them outside', sub: '3 food · Wits to nurse them', cost: { food: 3 }, chk: ['wits', 7], ok: () => { addFolk(n); b.saved += n; S.n.helped++; bump({ kindness: 5, fame: 3 }); say(`You set up a tent camp in the lower field and nurse them through, one soup bowl at a time. It is a cold. ${n} grateful people join you three days later, none of them infectious, and one of them a very fine cook.`, null, { mind: 3 }, 'Quarantine'); }, no: () => { b.sick += 2; incident(); say('You were careful, and it was not enough. The cough finds the people who tended them, and then the people who did not. You will spend the next weeks learning how much a place can hold.', null, { mind: -3 }, 'It Was Not A Cold'); } },
    { t: 'Take them in', sub: 'risk it', do: () => { addFolk(n); b.saved += n; b.sick += chance(0.6) ? ri(2, 4) : 0; bump({ kindness: 5, morale: 2 }); if (b.sick) incident(); say(b.sick ? 'They are warm, fed, and grateful. By the end of the week, half the barn is coughing.' : 'It was only a cold. They are warm, fed, and grateful.', null, null, 'Open Arms'); } },
    { t: 'Turn them away', cls: 'dark', do: () => { bump({ kindness: -6, order: 2 }); say('You say it through the gate. You do not use the word sick. They know. A woman at the back looks at you as if memorising your face.', null, { mind: -4 }, 'The Gate'); } }
  ], 'The Cough');
};
ARR.skilled = function () {
  const b = S.base;
  const roles = [{ k: 'garden', role: 'farmer', n: 'a farmer with ruined hands', t: 'the beds' }, { k: 'infirmary', role: 'nurse', n: 'a nurse in a stained cardigan', t: 'the sick room' }, { k: 'workshop', role: 'mech', n: 'a mechanic with a toolbag that clinks', t: 'the workshop' }, { k: 'walls', role: 'carpenter', n: 'a carpenter who looks at the wall and winces', t: 'the wall' }, { k: 'well', role: 'student', n: 'a student with a notebook of soil and water tests', t: 'the well' }];
  const r = pick(roles);
  scene(`${cap(r.n)} stops at the gate. "I heard you were taking people," they say. "I know ${r.t}. I can make it better. I have a price: I want to be listened to."`, [
    { t: 'Welcome them as one of the folk', sub: `${STRUCT[r.k].n} +1 if you can`, do: () => { addFolk(1); b.saved++; if (b[r.k] < 4) b[r.k]++; bump({ fame: 3, morale: 3 }); say(`It is not magic. It is a person who knows something, being allowed to do it. By the end of the week, ${r.t} are changed in ways that you could not have done yourself.`, null, null, STRUCT[r.k].n); } },
    { t: 'Bring them into your inner circle', sub: S.crew.length >= 8 ? 'no room' : `Charm · ${odds('charm', 7)}%`, dis: () => (S.crew.length >= 8 ? 'Your circle is full' : ''), chk: ['charm', 7], ok: () => { const c = makeCrew({ role: r.role, loy: 55, age: 'adult', noSecret: true }); addCrew(c); b.saved++; if (b[r.k] < 4) b[r.k]++; say(`${c.name} looks at the others and then at you. "All right," they say. "But I want to be told the truth when it is bad." You can live with that.`, null, { mind: 3 }, 'A Friend'); }, no: () => { addFolk(1); b.saved++; say('They stay, but they keep their distance. There is a line between being useful and being close, and you did not cross it today.', null, null, 'Neighbor'); } },
    { t: 'Refuse their price', do: () => { bump({ fame: -1 }); say('They accept it without argument, which is somehow worse. They go back out the gate, a good tool left on the ground.', null, null, 'Refused'); } }
  ], 'A Skilled Hand');
};
ARR.orphans = function () {
  const b = S.base, n = ri(2, 4);
  scene(`${n} children, none older than twelve, are sitting in a row at the edge of the clearing, very still, with their shoes tied. The oldest has a toddler on her back. When you open the gate, she gets up and says, in a voice that has done this many times: "We can work."`, [
    { t: 'Take them in', sub: `${n} more mouths`, do: () => { addFolk(n, n); b.saved += n; S.n.helped++; bump({ kindness: 8, morale: 6, fame: 4 }); say('Someone finds blankets. Someone finds a doll. The oldest girl will not put the toddler down until the third night, and then, at last, she does, and sleeps for a day.', null, { mind: 5 }, 'The Children'); } },
    { t: 'Feed them and ask who they belong to', sub: '2 food', cost: { food: 2 }, do: () => { S.n.helped++; bump({ kindness: 3 }); say('There is no one. There is never anyone. You feed them and, by the end of the meal, you know what you are going to do.', () => { addFolk(n, n); b.saved += n; bump({ morale: 4 }); next(); }, { mind: 2 }, 'Orphans'); } },
    { t: 'Send them on to somewhere else', cls: 'dark', do: () => { bump({ kindness: -8 }); mind(-8); say('You give them a sack of food and directions to a town you are not sure exists. The oldest girl thanks you. That is the thing you will not forget.', null, { food: -2 }, 'Gone'); } }
  ], 'Orphans');
};
ARR.spy = function () {
  const b = S.base;
  scene('A cheerful man, a little too well fed, walks up the road with his hands out, asking about your walls. Not about the food, the beds, the rules. About the walls. Where they are weakest. How many keep watch at night.', [
    { t: 'Question him closely', sub: `Wits · ${odds('wits', 8)}%`, chk: ['wits', 8], ok: () => { b.raidDue = 1; S.n.kills += 0; say('He gives himself up in under a minute: a crew in the hills, a score to settle, a count to take. You send him back with a message and a bruise, and spend the afternoon redoubling every post. They will come tonight, and they will come to a place that was told.', null, { mind: 1 }, 'The Scout'); b.drill = 2; }, no: () => { b.spy = true; say('He tells a good story, and you let him tell it. He leaves with a full stomach and a full head. Later, you realise you answered every question he did not ask.', null, null, 'The Scout'); } },
    { t: 'Let him in and watch him', do: () => { b.spy = true; say('You give him a bed and a shadow. In the morning his bed is empty and your shadow has a long face. He did not need to steal anything.', null, null, 'Gone at Dawn'); } },
    { t: 'Send him packing', cls: 'dark', do: () => { b.grudge = true; bump({ fame: 1, order: 2 }); say('You turn him away with a rifle and a few words. He smiles as if you had confirmed a rumor.', null, null, 'Warned Off'); } }
  ], 'A Visitor Who Asks');
};
ARR.bitten = function () {
  const b = S.base, who = pick(FIRST);
  scene(`${who} walks up to the gate carrying a toddler, and a bag, and a steadiness you do not see in people who are not hiding something. They say they have been traveling for weeks. The child's coat has a rip in the sleeve. It might be a thorn.`, [
    { t: 'Look at them both', sub: `Wits · ${odds('wits', 8)}%`, chk: ['wits', 8], ok: () => { scene(`It is not a thorn. The toddler is fine; the toddler's carrier is not. There is a bite on ${who}'s forearm, covered in a sleeve and a lie. ${who} says, in a very small voice, "She doesn't have it. She doesn't. Please."`, [
      { t: 'Take the child, send the adult out', sub: 'cruel', cls: 'dark', do: () => { addFolk(1, 1); b.saved++; S.n.cruel++; bump({ kindness: -6, morale: -4 }); say(`${who} kisses the child and walks off the road, not turning around. The child does not stop crying for three days. You are not sure whom you have saved.`, null, { mind: -8 }, 'The Price'); } },
      { t: 'Do it, and keep the child', sub: 'mercy', do: () => { S.n.mercy++; addFolk(1, 1); b.saved++; bump({ kindness: 2, morale: -4 }); say(`You walk ${who} to the back of the field and do it, with their hand in yours. The child does not understand. In the morning, the child asks for you by a name you did not tell her.`, null, { mind: -10 }, 'Mercy'); } },
      { t: 'Send both away', cls: 'dark', do: () => { bump({ kindness: -5 }); mind(-6); say('You send them both out the way they came. You will think about the child for the rest of your life, however long that is.', null, null, 'The Gate'); } }
    ], 'Hidden'); }, no: () => { addFolk(2, 1); b.saved += 2; b.hidden = { left: ri(2, 4) }; say(`${who} and the child are welcomed in. The child is feverish by the next night.`, null, null, 'Open Arms'); } },
    { t: 'Take them both in', do: () => { addFolk(2, 1); b.saved += 2; S.n.helped++; bump({ kindness: 4 }); if (chance(0.7)) b.hidden = { left: ri(2, 4) }; say(`${who} will not let go of the child for the first three days. You decide that is natural.`, null, null, 'Open Arms'); } },
    { t: 'Turn them away', cls: 'dark', do: () => { bump({ kindness: -4 }); say('You tell them there is no room. It is almost true.', null, { mind: -3 }, 'The Gate'); } }
  ], 'A Parent and a Child');
};

/* radio contact (used by event and recruit) */
function radioContact() {
  const run = f => f();
  const b = S.base;
  const k = wpick([['help', 2.2], ['trade', 1.4], ['trap', 0.9], ['quiet', 1.1], ['mil', 0.6]], x => x[1])[0];
  if (k === 'help') return scene(`A voice, thin with distance, fading in and out: "…twelve of us, at the old mill, no water since… if anyone can hear this… we have no more than two days." The coordinates are a half-day's walk.`, [
    { t: 'Send a rescue party', sub: `Nerve · ${odds('nerve', 8)}%`, chk: ['nerve', 8], ok: () => run(() => { const n = ri(4, 9); addFolk(n, chance(0.5) ? 1 : 0); b.saved += n; S.n.helped += 2; bump({ kindness: 8, fame: 8, morale: 6 }); say(`You get there with an hour of light left. Eleven of the twelve are alive. They have been drinking from the roof for a week. They follow you home with the stunned obedience of people who have run out of fear.`, null, { mind: 5 }, 'Rescue'); }), no: () => run(() => { loseFolk(1); bump({ morale: -6 }); say('The mill is empty, or it was a bait, or the signal was a recording. One of your party does not come back from the dark, and you never learn which.', null, { mind: -6 }, 'No One There'); }) },
    { t: 'Ask them to come to you', sub: 'you cannot risk it', do: () => run(() => { if (chance(0.5)) { const n = ri(2, 4); addFolk(n); b.saved += n; S.n.helped++; bump({ kindness: 3, fame: 5 }); say('Two days later, a ragged line of people appears on the hill. Not all of them make it. Those who do will tell the story for years.', null, { mind: 1 }, 'Arrival'); } else say('You wait by the radio all night and call, and call. By morning, the channel is empty.', null, { mind: -4 }, 'Silence'); }) },
    { t: 'Do not answer', cls: 'dark', do: () => run(() => { bump({ kindness: -5 }); say('You turn the dial. It is the only thing you can do, and the only thing you will remember doing.', null, { mind: -6 }, 'Silence'); }) }
  ], 'A Voice on the Radio');
  if (k === 'trade') return run(() => { bump({ trade: 6, fame: 3 }); say('A woman with a flat, practical voice offers a swap: she has medicine and wants seed. You settle terms in a coded half-hour, and a runner brings your side of the bargain at dusk.', null, { meds: ri(1, 2), food: -1 }, 'The Exchange'); });
  if (k === 'trap') return scene('"This is a safe house, we have food, we have a doctor, please come." The voice is warm and practiced, and the third time it says "please", a cadence repeats exactly. It is a recording.', [
    { t: 'Triangulate and ambush the ambushers', sub: `Wits · ${odds('wits', 8)}%`, chk: ['wits', 8], ok: () => run(() => { S.n.kills += 2; bump({ fame: 3, order: 2 }); say('You are waiting for them, on the road they would have sent your people down. They never knew. What they were carrying is yours now.', null, randLoot(3), 'The Trap Sprung'); }), no: () => run(() => { loseFolk(1); bump({ morale: -6 }); say('You think it is a rescue. By the time anyone realises, one of yours is gone and the bait has moved.', null, { mind: -4 }, 'The Trap'); }) },
    { t: 'Ignore it', do: () => run(() => say('You turn the sound down until it is just a voice in the dark, saying a kindness it does not mean.', null, null, 'Silence')) }
  ], 'A Voice on the Radio');
  if (k === 'mil') return run(() => { bump({ morale: 4 }); say('A clipped voice reads a list of cities and a repeating phrase: stay where you are. Help is coming. It is a recording from the first week. You listen to it twice, the way you might listen to a lullaby in a language you do not speak.', null, { mind: 2 }, 'The Old Broadcast'); });
  return run(() => { bump({ morale: 3 }); say('Somewhere out in the static, someone is reading a book aloud, a chapter a night. You tune in for the last page of a story whose beginning you will never hear. Then it ends, and a voice says, "Goodnight to whoever is listening," and you say goodnight back to the dark.', null, { mind: 5 }, 'Goodnight'); });
}

/* ---------- dawn: production, upkeep, people, events ---------- */
SETTLE.dawn = function () {
  const b = S.base;
  if (!b || S.over) return;
  b.news = [];
  S.crew.forEach(c => { if (c.secret && c.secret.k === 'kin') { c.secret.k = 'kinS'; c.secret.who = c.secret.who || 'family'; } });
  const d = dIn();
  ['drought', 'cold', 'drill', 'cleared', 'caravan'].forEach(k => { if (b[k] > 0) b[k]--; });
  if (b.cold <= 0) b.warm = false;
  b.peace++;
  if (b.peace % 10 === 0 && b.raidFails > 0) b.raidFails--;
  if (b.herd) b.herd.eta--;
  if (b.law.gates === 'closed') b.closed++; else b.closed = Math.max(0, b.closed - 1);
  const list = [];
  const sched = f => list.push(f);

  /* production */
  const sm = [0.9, 1.3, 1.2, 0.5][S.season] || 1, labor = Math.min(b.folk + ablePeople() + 1, 14);
  let f = b.garden > 0 ? Math.round(b.garden * (2.2 + labor * 0.33) * sm * (0.8 + rnd() * 0.4)) : 0;
  if (perk('farmer')) f = Math.round(f * 1.2);
  if (b.drought > 0) f = Math.round(f * 0.6);
  let w = b.well > 0 ? Math.round(b.well * (3.5 + labor * 0.4) * (0.85 + rnd() * 0.3)) : (chance(0.4) ? 1 : 0);
  if (b.drought > 0) w = Math.round(w * 0.5);
  if (S.weather === 'rain') w += 2; if (S.weather === 'storm') w += 3;
  const sc = b.workshop > 0 ? b.workshop + ri(0, b.workshop) + (b.folk >= 6 ? 1 : 0) : (chance(0.25) ? 1 : 0);
  fx({ food: f, water: w, scrap: sc });
  if (b.infirmary) { heal(b.infirmary * 2); S.crew.forEach(c => healC(c, b.infirmary * 2)); }
  if (b.radio > 0) bump({ fame: 0.15 * b.radio });
  bump({ fame: -(b.fame - 5) * 0.01, trade: -0.15 });

  /* drift */
  const food = foodDays(), wat = waterDays();
  const target = 55 + (food >= 4 ? 8 : food <= 1 ? -14 : 0) + (wat >= 3 ? 4 : wat <= 1 ? -14 : 0) + b.walls * 2 + (b.kindness - 50) * 0.15 - (b.order > 85 ? 10 : 0) - (b.order < 20 ? 10 : 0) - (b.sick > 0 ? 8 : 0) - (S.ration === 'lean' ? 8 : 0) - (b.law.justice === 'harsh' ? 4 : 0) - (S.weather === 'storm' ? 2 : 0) - (b.cold > 0 && !b.warm ? 8 : 0) - (b.drought > 0 ? 5 : 0) + (b.shared ? 3 : 0);
  b.morale = clamp(b.morale + (target - b.morale) * 0.12 + (rnd() - 0.5) * 2, 0, 100);
  const j = b.law.justice;
  bump({ order: (j === 'harsh' ? 0.6 : j === 'lenient' ? -0.4 : 0) - (b.order - 50) * 0.015 + (b.law.gates === 'closed' ? 0.2 : 0), kindness: (j === 'harsh' ? -0.4 : j === 'lenient' ? 0.4 : 0) - (b.kindness - 50) * 0.012 - (b.law.gates === 'closed' ? 0.15 : 0) });

  /* hunger, thirst */
  if (S.hungry >= 3 || S.thirsty >= 2) return endRun('t_famine');
  if (S.hungry > 0 || S.thirsty > 0) {
    bump({ morale: -8 });
    if (b.folk > 0 && chance(0.5)) { const n = loseFolk(Math.max(1, Math.round(b.folk * 0.15))); news(`${n} of the folk did not wake, or did not stay.`); }
    sched(() => hungerScene());
  }

  /* sickness */
  if (b.sick > 0) {
    let died = 0;
    for (let i = 0; i < b.sick; i++) if (chance(0.13 - b.infirmary * 0.025 - (b.quarantine ? 0.04 : 0))) died++;
    died = Math.min(died, b.folk);
    if (died) { loseFolk(died); b.plagueDead += died; b.sick = Math.max(0, b.sick - died); bump({ morale: -4 * died }); news(`The sickness took ${died}.`); }
    if (!b.quarantine && chance(0.35 - b.infirmary * 0.07) && b.sick < b.folk) b.sick++;
    if (b.sick > 0 && chance(0.22 + b.infirmary * 0.1)) b.sick--;
    if (!b.quarantine && S.crew.length && chance(0.12)) { const c = pick(S.crew); hurtC(c, ri(5, 10), 'sepsis'); }
    if (b.sick <= 0) { b.sick = 0; b.quarantine = false; news('The sickness has run its course.'); }
    if ((b.folk <= 1 && b.plagueDead >= 4) || (b.folk <= 0 && S.crew.length === 0 && b.plagueDead >= 2)) return endRun('t_plague');
    incident();
  }

  /* hidden bite */
  if (b.hidden) {
    b.hidden.left--;
    if (b.hidden.left <= 0) { const hd = b.hidden; b.hidden = null; sched(() => hiddenTurn(hd)); }
  }

  /* population: defection, births */
  if (b.morale < 28 && b.folk > 1 && chance(0.12)) { const n = loseFolk(ri(1, 2)); news(`${n} slipped out in the night.`); sched(() => say(`There are fewer faces at breakfast. ${n === 1 ? 'One bed' : 'Two beds'} left unslept in, and a gate that was latched from outside. Nobody says anything about it, because everybody understands.`, null, null, 'Gone in the Night')); }
  if (b.law.gates === 'open' && b.fame >= 30 && b.folk < 40 && chance(0.02 + b.fame / 2500)) { addFolk(1); b.saved++; news('Someone walked in off the road and stayed.'); }

  /* plots */
  if ((b.morale < 35 || (b.order > 78 && b.kindness < 30)) && b.folk >= 5 && chance(0.09 - (b.shared ? 0.04 : 0))) b.plot = Math.min(4, b.plot + 1);
  else if (b.plot > 0 && b.kindness > 55 && b.morale > 55 && chance(0.06)) b.plot--;
  if (b.plot >= 3 && b.folk >= 5) sched(coupScene);
  else if (b.plot >= 3) { b.plot = 0; const n = loseFolk(Math.min(b.folk, 2)); news('A few of the discontented left.'); }

  /* alone */
  if (b.folk <= 0 && S.crew.length === 0 && d >= 8) b.alone++; else b.alone = 0;
  if (b.alone >= 3) { sched(() => say(`The place is quiet in a way it has never been. The beds are made; the doors are all open. You are the last one of a long list, and there is no one left to hand it to.`, () => SETTLE.legacy(), null, 'The Last One')); G.queue.unshift.apply(G.queue, list); updStats(); return; }

  /* crew arcs */
  crewDawn(); if (S.over) return;

  /* random events */
  if (!list.length || list.length < 2) {
    const pe = 0.42 + Math.min(0.15, d / 300) + (b.folk >= 10 ? 0.06 : 0);
    if (chance(pe)) { const e = drawS(b, d); if (e) { S.seen['s_' + e.id] = (S.seen['s_' + e.id] || 0) + 1; sched(() => e.run()); } }
  }

  /* milestones & the long road */
  if (d >= 250) sched(() => say('Years go by in the way water goes by. The walls you set stand taller, and the people inside them have never known anything else. Somewhere in the long middle of it, you stopped being the one who decides.', () => SETTLE.legacy(true), null, 'Time'));
  else { const m = milestone(b, d); if (m) sched(() => milestoneScene(m)); }

  G.queue.unshift.apply(G.queue, list);
  updStats();
};

function hungerScene() {
  const b = S.base;
  scene(`The stores are bare. The folk have been counting meals in their heads for days; the children have stopped asking. Someone says, in the hush, "We have to do something," and everyone looks at you.`, [
    { t: 'Everyone forages', sub: `Wits · ${odds('wits', 8)}%`, chk: ['wits', 8], ok: () => say('The whole place goes out into the fields, the ditches, the ruins. By dusk they have gleaned what a hundred hands can: roots, a carcass, a case of dented tins. It is not much. It is exactly enough.', null, { food: ri(3 + Math.floor(b.folk / 2), 5 + b.folk), water: ri(2, 4) }, 'The Gleaning'), no: () => { loseFolk(1); say(`A long day, a thin harvest, and one of the foragers does not come home. You learn the hard arithmetic of a hungry place: the more people look, the more can be lost.`, null, { food: ri(1, 3) }, 'The Gleaning'); } },
    { t: 'Ration harder', sub: S.ration === 'lean' ? 'already doing it' : 'halve the portions', dis: () => (S.ration === 'lean' ? 'Already on hard rations' : ''), do: () => { S.ration = 'lean'; bump({ morale: -5 }); say('You halve every portion, yours first. It is a small fairness, and the only one available.', null, null, 'Hard Rations'); } },
    { t: 'Send the weak away', sub: 'cruel · fewer mouths', cls: 'dark', dis: () => (b.folk < 2 ? 'No one to send' : ''), do: () => { const n = loseFolk(Math.max(1, Math.round(b.folk * 0.2))); S.n.cruel++; bump({ order: 5, kindness: -15, morale: -8 }); mind(-8); say(`You pick the ones who eat and do not work, and you do not look at their faces. ${n} walk out through the gate. The stores last a day longer than they would have, and the place is never quite the same.`, null, null, 'The Gate'); } }
  ], 'Hunger');
}

function hiddenTurn(hd) {
  const b = S.base;
  incident();
  if (hd.open) {
    return say('The sound from the cellar starts a little after midnight. You are at the door with a rifle and three others. It is over quickly, and it is awful in the way things are awful when you have done them once before. In the morning, you are still the one who has to say it was the right thing.', null, { mind: -6, ammo: -1 }, 'The Cellar');
  }
  scene('A scream in the dark: not a person-sounding one. In the barn, someone who went to bed ill has woken as something else. Doors bang. People are running in every direction, which is the worst thing to do.', [
    { t: 'Go in and put it down', sub: `Brawn · ${odds('brawn', 8, { melee: true })}%`, chk: ['brawn', 8], o: { melee: true }, ok: () => { S.n.kills++; loseFolk(1); bump({ morale: -6, fame: 1 }); say('It is quick, and loud, and there is blood on the straw. One lost, and it could have been six. Morning feels a very long way off.', null, { mind: -5 }, 'Contained'); }, no: () => { const n = loseFolk(ri(2, 3)); bump({ morale: -14 }); const v = pickVictim(); woundVictim(v, ri(8, 18), 'stairs', 0.12); if (S.over) return; say(`You are a half-second too slow and the barn is no longer a barn. By the time it is over, ${n} are dead, and the survivors are looking at you with a new and complicated expression.`, null, { mind: -8 }, 'The Barn'); } },
    { t: 'Rouse the watch and bar the doors', sub: 'safer · people may die outside', do: () => { const n = loseFolk(ri(1, 2)); bump({ morale: -9 }); say(`You let the watch do it. They go in with spears and boards. By the end, ${n} ${plural(n, 'is', 'are')} dead, and the barn's door is stained, and nobody is willing to go back in for a week.`, null, { mind: -4 }, 'Barred'); } }
  ], 'The Dead Among Us');
}

function coupScene() {
  const b = S.base;
  incident();
  const ringleader = pick(FIRST);
  const crushDC = clamp(8 + (b.kindness < 30 ? 1 : 0) + (b.order < 40 ? 1 : 0), 7, 11);
  scene(`${ringleader} is waiting at the head of the yard with perhaps a dozen of the folk behind them, some holding tools, some holding more than tools. They are not shouting. That is what frightens you. "It is time for a change," ${ringleader} says. "We would rather not do this the hard way."`, [
    { t: 'Face them down', sub: `Nerve · ${odds('nerve', crushDC)}%`, chk: ['nerve', crushDC], ok: () => { b.plot = 0; b.shared = false; S.n.betrayed++; loseFolk(1); bump({ order: 8, kindness: -6, morale: -2, fame: 1 }); say(`You walk straight up to ${ringleader} and keep walking until you are close enough to smell them, and you say something quiet that only they hear. After a very long moment, they take their hand off the club. By nightfall, they are gone from the settlement and nobody speaks of it.`, null, { mind: -3 }, 'Stood Down'); }, no: () => endRun('t_coup') },
    { t: 'Concede: share power', sub: 'order −, kindness +', do: () => { b.plot = 0; b.shared = true; bump({ order: -12, kindness: 10, morale: 12 }); say(`"A table," you say. "Not a throne. Seven seats. You may have three." ${ringleader} looks at you for a long moment, as if you had cheated. Then the others laugh, the tool goes down, and there is a very long meeting.`, null, { mind: 2 }, 'A Seat at the Table'); } },
    { t: 'Strike first', sub: `Brawn · ${odds('brawn', 9, { melee: true })}% · cruel`, cls: 'dark', chk: ['brawn', 9], o: { melee: true }, ok: () => { b.plot = 0; S.n.cruel++; S.n.betrayed++; const n = loseFolk(Math.min(b.folk, 3)); bump({ order: 18, kindness: -18, morale: -10 }); loyAll(-8); say(`It is over in a minute. ${n} are on the ground, or in irons. The yard goes dead quiet. The ones who were not in it will remember how fast you were, and will not mistake it for strength.`, null, { mind: -8 }, 'Iron'); }, no: () => endRun('t_coup') },
    { t: 'Walk out and leave it to them', sub: 'the place passes from you', cls: 'dark', do: () => endRun('t_coup') }
  ], 'A Delegation');
}

/* ---------- event table ---------- */
const SEV = [];
const EV = (id, w, when, run, rep) => SEV.push({ id, w, when, run, rep });
function drawS(b, d) {
  const list = SEV.filter(e => !e.when || e.when(b, d));
  if (!list.length) return null;
  return wpick(list, e => (e.w || 1) * (S.seen['s_' + e.id] ? Math.pow(e.rep != null ? e.rep : 0.6, S.seen['s_' + e.id]) : 1));
}

EV('newcomers', 3.4, b => b.law.gates === 'open' && b.folk < 40, () => arrival(), 0.92);

EV('raidwarn', 0.8, (b, d) => d >= 8 && !b.raidDue && !b.herd, () => {
  const b = S.base;
  scene('A rider reaches the gate at dawn, wild-eyed: a crew of armed men and women are camped two ridges east, counting the roads. They will come tonight or tomorrow. They know a place with walls is a place with stores.', [
    { t: 'Prepare thoroughly', sub: '2 scrap · drill the folk', cost: { scrap: 2 }, do: () => { b.raidDue = 1; b.drill = Math.max(b.drill, 3); bump({ order: 2 }); say('You spend the day doubling every post and rehearsing every fallback. The folk do it without complaint, which is how you know they are scared.', null, null, 'Ready'); } },
    { t: 'Ambush their scouts', sub: `Stealth · ${odds('stealth', 8)}%`, chk: ['stealth', 8], ok: () => { b.raidDue = 1; b.raidWeak = true; S.n.kills += 2; say('You are lying in the ditch before they arrive. Two scouts go quiet, and the crew comes at your walls a good deal less sure of itself.', null, { mind: -2 }, 'Ambush'); }, no: () => { b.raidDue = 1; b.spy = true; heatUp(10); say('They saw you before you saw them. They know now where your best fighters are. They will not come the way you expect.', null, { mind: -3 }, 'Seen'); } },
    { t: 'Buy them off in advance', sub: '4 food, 3 scrap', cost: { food: 4, scrap: 3 }, do: () => { b.grudge = chance(0.4); bump({ fame: -2, order: -2 }); say('You send a basket and a message. They accept. They are professionals, and the price is lower than a funeral.', null, null, 'The Price'); } },
    { t: 'Do nothing', do: () => { b.raidDue = 1; say('You tell yourself it is only a rumor. You tell yourself that all day.', null, null, 'Rumor'); } }
  ], 'Word from the Road');
});

EV('plague', 0.9, (b, d) => d >= 12 && b.folk >= 3 && !b.sick, () => {
  const b = S.base;
  incident();
  scene('A fever starts in the lower barn: two people, then three, shaking, grey, too weak to stand. A child is asking for water in a voice with no breath behind it. Everyone is looking at you to decide where the sick go, and who goes near them.', [
    { t: 'Quarantine them', sub: '2 food · isolate the barn', cost: { food: 2 }, do: () => { b.sick = ri(2, 3); b.quarantine = true; bump({ morale: -4, kindness: 2 }); say('You put a rope across the barn door and a hard rule on the crossing of it. Food goes in on a plank. People call out from behind the rope; a mother cries; the line holds.', null, { mind: -3 }, 'The Rope'); } },
    { t: 'Treat them in the infirmary', sub: b.infirmary >= 1 ? 'better odds · risk of spread' : 'there is no infirmary', dis: () => (b.infirmary < 1 ? 'No infirmary' : ''), do: () => { b.sick = ri(3, 5); S.n.helped++; bump({ kindness: 4 }); say('You bring them into the clean room and nurse them in shifts. It works, mostly. It also puts the nurses at risk, and the nurses know it, and do it anyway.', null, { mind: 1 }, 'The Sick Room'); } },
    { t: 'Drive them out', sub: 'cruel · it ends here', cls: 'dark', do: () => { loseFolk(ri(2, 3)); S.n.cruel++; bump({ order: 4, kindness: -14, morale: -10 }); mind(-10); say('You do it with a rifle and a loud voice, and the sick go out the gate with their blankets, looking back. A child stays at the fence a long time. You stand on the wall until dark.', null, null, 'The Gate'); } },
    { t: 'Hope it passes', do: () => { b.sick = ri(3, 5); say('You tell everybody to wash their hands, boil their water, and be kind to each other. These are all true, and none of them is a plan.', null, { mind: -2 }, 'Wait and See'); } }
  ], 'Fever');
});

EV('visitor', 0.6, (b, d) => d >= 18 && !b.visited && !b.visitorPending && b.law.gates === 'open', () => {
  const b = S.base; b.visitorPending = true;
  const nm = pick(NAMES_VISIT);
  const v = S.n.helped > 2 ? 'owed' : S.n.cruel > 2 || S.flags.leftBehind ? 'wronged' : 'stranger';
  const intro = {
    owed: `${nm} is standing at the gate with a pack and a very old sort of smile. You recognise the walk before the face. Months ago, on a bad road, you gave ${nm} a canteen and a direction.`,
    wronged: `${nm} is at the gate, alone, thinner than anyone should be, and you know before they say a word where you have seen them: on the road, in the days when you did what you needed to do. They have walked a long way to find you.`,
    stranger: `${nm} is standing in the road beyond the gate, a long way off, not coming closer. When you walk out, they say your name. "They said you would be here," ${nm} says. "They said a lot of things about you. I wanted to see."`
  }[v];
  scene(intro, [
    { t: 'Open the gate and listen', do: () => {
      const story = {
        owed: `${nm} spends the night at your table, and tells you what happened after: the town where the canteen got them to, the baby born there, the name the baby was given. It is your name. "I wanted you to know it counted," ${nm} says, "even if it was only water."`,
        wronged: `${nm} does not ask for anything. They sit at your table with their hands flat, and tell you what it was like, afterward. They do not forgive you, exactly. They say: "I wanted to see you with your own eyes. I wanted to see if you knew."`,
        stranger: `${nm} sits with you by the fire until dawn and tells you what the road thinks of the place you have built. Some of it is flattering and most of it is wrong. All of it is a kind of map, and you are on it.`
      }[v];
      scene(story, [
        { t: 'Ask them to stay', do: () => { b.visited = true; b.visitorPending = false; addFolk(1); b.saved++; bump({ kindness: 5, morale: 4, fame: 3 }); say(`${nm} sleeps in the barn that night, and in the morning is already learning the names of the dogs. The place has one more person who knows who you used to be.`, null, { mind: 5 }, 'A Neighbor'); } },
        { t: 'Hand them the keys, and go', sub: 'an ending', cls: 'special', do: () => { b.visited = true; endRun('t_visitor'); } },
        { t: 'Send them on with food', do: () => { b.visited = true; b.visitorPending = false; bump({ fame: 2 }); say(`You give ${nm} a pack of what they need and walk them to the gate. They turn once, at the end of the road, and raise a hand. You raise yours. It is a complete conversation.`, null, { food: -2, mind: 3 }, 'Goodbye'); } }
      ], nm);
    } },
    { t: 'Keep the gate shut', cls: 'dark', do: () => { b.visitorPending = false; bump({ kindness: -4 }); say(`You do not open it. ${nm} stands in the road for a long time, then lifts a hand, and goes. You do not know which of you has been let off the hook.`, null, { mind: -5 }, 'Shut'); } }
  ], 'Someone from the Road');
}, 0.3);

EV('caravan', 1.5, b => b.law.gates === 'open' && b.caravan <= 0, () => {
  const b = S.base;
  b.caravan = 3; b.caravans++; bump({ trade: 7, fame: 3 });
  scene('Bells, far off, then a long line of wagons coming up the valley under a hand-painted banner: a trading caravan, forty strong. Their captain, a heavy man with a mandolin on his back, calls from the road to ask what you will pay for what they have.', [
    { t: 'Trade with them', do: () => tradeScene('the caravan traders', b.trade >= 40 ? 'friendly' : 'wary') },
    { t: 'Ask for news and recruits', sub: `Charm · ${odds('charm', 8)}%`, chk: ['charm', 8], ok: () => { const n = ri(1, 3); addFolk(n); b.saved += n; say(`The captain gives you a long look, then a longer one at the ${n} people who do not seem to want to leave. "They are yours," he says. "Make it worth it."`, null, { mind: 2 }, 'Left Behind'); }, no: () => say('He tells you what he has heard, which is mostly what you already know, and a few things you wish you did not.', null, { mind: -1 }, 'News') },
    { t: 'Offer them a stopover for a toll', sub: 'they pay in goods', do: () => { bump({ trade: 4, order: 1 }); say('They pay in cloth, a little salt, and a barrel of something that tastes like paint stripper and is the best thing anyone has drunk in months.', null, { food: 2, scrap: 2, mind: 2 }, 'Toll'); } },
    { t: 'Send them on', sub: 'no strangers', do: () => { b.caravan = 0; say('You say no, and they take it with an easy shrug. They have been refused by better places and worse. The bells grow faint.', null, null, 'Passing'); } }
  ], 'The Caravan');
}, 0.85);

EV('fire', 0.8, (b, d) => d >= 8, () => {
  const b = S.base; incident();
  const dc = 8 - b.well;
  scene('Smoke, then the bell, then the roar. The store-house is burning, a lamp knocked over or a dry-rot spark, and the wind is carrying it toward the barn where the families sleep. In ten minutes it will be too late to choose.', [
    { t: 'Form a bucket line', sub: `Brawn · ${odds('brawn', dc)}%${b.well ? ' · the well helps' : ''}`, chk: ['brawn', dc], ok: () => { bump({ morale: 4 }); say('A hundred buckets. Hands black with soot, coughing. You stand in the middle of the chain and pass until your arms are no longer yours. The roof falls in. The barn does not catch.', null, { food: -2, mind: -1 }, 'Saved'); }, no: () => fireLoss(false) },
    { t: 'Save the stores', sub: `Wits · ${odds('wits', 8)}%`, chk: ['wits', 8], ok: () => { b.workshop = Math.max(0, b.workshop - (chance(0.4) ? 1 : 0)); bump({ morale: -2 }); say('You do not fight the fire; you empty what it wants. Sacks, barrels, tools, hand over hand into the yard. The store-house burns to the ground with almost nothing in it.', null, { mind: -2 }, 'Emptied'); }, no: () => fireLoss(false) },
    { t: 'Make a firebreak', sub: `Nerve · ${odds('nerve', 8)}%`, chk: ['nerve', 8], ok: () => { b.garden = Math.max(0, b.garden - 1); say('You tear down the shed between the store-house and the barn with a rope and thirty people. The fire dies at the gap. You will miss the shed, and the half-garden that was behind it.', null, { food: -3, mind: -2 }, 'Firebreak'); }, no: () => fireLoss(true) },
    { t: 'Save the people first', sub: 'empty the barn', do: () => { bump({ morale: -4, kindness: 2 }); S.n.helped++; say('You hold everyone in the road with their children and their pots and what they could carry, and you watch the stores burn. It is the right choice. It feels like a very expensive right choice.', null, { food: -Math.floor(S.res.food * 0.5), scrap: -Math.floor(S.res.scrap * 0.5), mind: -3 }, 'The Cost'); } }
  ], 'Fire');
}, 0.5);
function fireLoss(heavy) {
  const b = S.base; b.burned = (b.burned || 0) + 1; b.fires++;
  addRes('food', -Math.floor(S.res.food * (heavy ? 0.6 : 0.4))); addRes('scrap', -Math.floor(S.res.scrap * 0.4));
  if (b.workshop > 0) b.workshop--; else if (b.garden > 0 && chance(0.5)) b.garden--;
  const n = loseFolk(ri(0, heavy ? 3 : 1)); bump({ morale: -12 }); S.n.fires++;
  if (b.burned >= 2 || (b.well === 0 && b.walls <= 1 && chance(0.5))) return endRun('t_fire');
  const v = pickVictim(); woundVictim(v, ri(6, 14), 'fire', 0); if (S.over) return;
  say(`The roof comes down, and the sparks go up the night like a flock of birds. You hold the barn, in the end, but not the store-house, and not the people who went into the smoke after a child's toy. ${n ? n + ' ' + plural(n, 'is', 'are') + ' gone.' : 'Everyone is accounted for, in the end.'} The place smells of burnt grain for a month.`, null, { mind: -6 }, 'Ashes');
}

EV('drought', 1, (b, d) => b.drought <= 0 && d >= 6 && (S.season === 1 || S.season === 2 || chance(0.3)), () => {
  const b = S.base; b.drought = ri(5, 9);
  scene('The rain does not come. The creek goes first, then the shallow wells, then the cistern. By the end of the week the well is giving a cup of brown water at a time. The garden rows are cracked like old plates.', [
    { t: 'Dig deeper', sub: `3 scrap · Wits ${odds('wits', 8)}%`, cost: { scrap: 3 }, chk: ['wits', 8], ok: () => { b.drought = 2; say('You find the vein at eleven feet, in a bed of blue clay. It is cold, and clean, and the folk cheer like they would for a birth.', null, { water: 4, mind: 3 }, 'Found Water'); }, no: () => say('A dry dig. You lose the day, and some people lose faith.', null, { mind: -3 }, 'Dry') },
    { t: 'Haul water from the river', sub: 'folk labor · morale −', do: () => { bump({ morale: -4 }); say('A line of people with buckets, every day, six miles. It works. It is the sort of work that makes people resent the person who decided it.', null, { water: ri(4, 8) }, 'The Bucket Line'); } },
    { t: 'Ration the water', do: () => { S.ration = 'lean'; bump({ morale: -3 }); say('A cup a person, a jug a family. The children are given first. It is a hard, even rule, and people accept it with a mutter and not a roar.', null, null, 'Rationed'); } }
  ], 'Drought');
});

EV('winter', 2, b => S.season === 3 && b.cold <= 0, () => {
  const b = S.base; b.cold = ri(5, 8); b.warm = false;
  scene('The first real snow comes in sideways. By the second night the pipes are ice and the wind finds every crack. Children sleep in their coats. The old man by the stove has stopped complaining, which is not a good sign.', [
    { t: 'Burn the furniture', sub: '3 scrap', cost: { scrap: 3 }, do: () => { b.warm = true; say('Chairs, doors, a piano nobody can play. It is not warmth you can eat, but it is warmth you can sleep in. The folk look at the broken piano a long time.', null, { mind: -1 }, 'Fuel'); } },
    { t: 'Burn real fuel', sub: '2 fuel', cost: { fuel: 2 }, do: () => { b.warm = true; bump({ morale: 3 }); say('The old stove roars. Everyone sleeps in one room, which is not comfortable and is the only reason no one dies.', null, null, 'Warm'); } },
    { t: 'Huddle in the cellar', sub: 'morale −', do: () => { bump({ morale: -6 }); if (chance(0.4)) { loseFolk(1); news('Someone froze.'); } say('A hundred blankets, one lantern, thirty people breathing in rhythm. By the time the cold breaks, you are all a little closer, and one of you is gone.', null, { mind: -3 }, 'The Cellar'); } }
  ], 'The Cold');
});

EV('birth', 1.3, (b, d) => b.folk >= 4 && b.morale >= 50 && foodDays() >= 2 && d >= 15 && b.kids < b.folk, () => {
  const b = S.base;
  scene(`A woman in the lower barn has been in labour since noon. The old nurse is there, and a bucket of boiled water. The whole place is waiting without admitting it. Sometime after midnight, a thin, indignant cry goes up over the yard.`, [
    { t: 'Go and hold the baby', do: () => { addFolk(1, 1); b.born++; bump({ morale: 10, kindness: 3 }); moodAll(5); say('She is wrinkled and furious and perfect. The mother lets you hold her for exactly one breath. It is the best thing that has happened here, and everyone knows it.', null, { mind: 6 }, 'A Child'); } },
    { t: 'Ask what they will name her', sub: 'a small custom', do: () => { addFolk(1, 1); b.born++; bump({ morale: 12, kindness: 3, fame: 2 }); say(`"We thought... after the place," the mother says, a little shy. She is named for the walls, or the garden, or the road you all came up. You say it is a good name, and you mean it.`, null, { mind: 6 }, 'A Name'); } }
  ], 'Born Here');
}, 0.85);

EV('wedding', 1.0, (b, d) => !b.wed && (b.folk >= 6 || (S.flags.couple && S.flags.couple.every(id => S.crew.some(c => c.id === id)))) && b.morale >= 45 && d >= 15, () => {
  const b = S.base, couple = S.flags.couple && S.flags.couple.map(id => S.crew.find(c => c.id === id)).filter(Boolean);
  const names = couple && couple.length === 2 ? couple.map(c => c.name) : [pick(FIRST), pick(FIRST)];
  b.wed = true;
  scene(`${names[0]} and ${names[1]} have decided to marry, and have asked the whole place to be there. It will be in the yard, at dusk, under a sheet strung between two poles. They have asked you to say a few words. They have asked this the way a person asks for the loan of a coat in winter.`, [
    { t: 'Officiate', sub: `Charm · ${odds('charm', 6)}%`, chk: ['charm', 6], ok: () => { bump({ morale: 14, kindness: 4, order: 1 }); moodAll(10); if (couple && couple.length === 2) couple.forEach(c => loyC(c, 12)); say(`You say what you can. It is not much. "Here is what I know: we are not what we were, and we are not alone." Somebody starts to cry before you finish, and then everybody does, and then there is music.`, null, { mind: 8 }, 'A Wedding'); }, no: () => { bump({ morale: 8, kindness: 2 }); say('You trip over the words, once or twice, and the crowd forgives you. A wedding survives a bad speech. The couple does not appear to notice; they are looking at each other.', null, { mind: 4 }, 'A Wedding'); } },
    { t: 'Give the day off and a feast', sub: '4 food', cost: { food: 4 }, do: () => { bump({ morale: 16, kindness: 3 }); moodAll(10); say('Everyone eats, then dances, then eats again. For one evening, you let the place be what it always wanted to be.', null, { mind: 7 }, 'The Wedding Feast'); } }
  ], 'A Wedding');
}, 0.2);

EV('funeral', 0.8, (b, d) => d >= 15 && b.folk >= 5, () => {
  const b = S.base; loseFolk(1); bump({ morale: -3 });
  const nm = pick(FIRST);
  scene(`${nm} was the oldest of the folk, and did not wake this morning. They had been tidying their corner for days, the way people do. There is a small, strange grief in a place where most deaths have been violent and this one was only a life ending.`, [
    { t: 'Hold a proper funeral', sub: 'a day of mourning', do: () => { bump({ kindness: 4, morale: 4 }); S.n.helped++; say(`You carry ${nm} to the orchard hill and bury them under the best tree. Everyone speaks. Nobody quite weeps. It is a good funeral, and the folk go home lighter than they came.`, null, { mind: 3 }, 'Laid to Rest'); } },
    { t: 'Bury them quickly', sub: 'the work cannot wait', do: () => { bump({ order: 2, morale: -4 }); say('A shallow grave and three sentences. The work does not stop. Some of the folk look at you for a long time over their dinner.', null, null, 'Quick Work'); } }
  ], 'A Death');
});

EV('plot', 1.6, b => b.plot >= 1 && b.plot < 3, () => {
  const b = S.base;
  if (b.plot === 1) return scene('Conversations stop when you come near. Someone has stopped meeting your eye. The small things: a tool put back in the wrong place, a nod that goes on a second too long. Something is being said that you were not meant to hear.', [
    { t: 'Listen at the edges', sub: 'spies · order +, trust −', cls: 'dark', do: () => { b.plot = chance(0.5) ? 0 : 1; bump({ order: 4, kindness: -4 }); say('You send two reliable people to listen. They bring back names, and a long list of small complaints. You act on three. The mutterers go quiet, for the moment.', null, null, 'Eyes and Ears'); } },
    { t: 'Call a meeting and ask', sub: `Charm · ${odds('charm', 8)}%`, chk: ['charm', 8], ok: () => { b.plot = 0; bump({ morale: 6, kindness: 3 }); say('You put the question to them in the open. A little shouting, a lot of listening, a handful of reforms that take ten minutes to agree and a year to implement. The air clears.', null, { mind: 2 }, 'In the Open'); }, no: () => { b.plot++; bump({ morale: -3 }); say('The meeting is a mistake. People say true things they have been rehearsing for weeks. You stand there and let them, and nobody is satisfied.', null, { mind: -3 }, 'In the Open'); } },
    { t: 'Ignore it', do: () => { b.plot++; say('You decide that rumors are not your business. By evening, you suspect you were wrong.', null, null, 'Ignored'); } }
  ], 'Rumors');
  scene('A delegation comes to your door: not many, not armed, not rude. They speak for most of the folk, they say. They want a vote on rations, on watch duty, on who decides what comes in the gate. They do not use the word "demand". They do not need to.', [
    { t: 'Concede some power', sub: 'order −, kindness +', do: () => { b.shared = true; b.plot = 0; bump({ order: -7, kindness: 8, morale: 8 }); say('You give them a table and a vote and half of your authority. It feels like an amputation. It also feels, the next morning, like a deep breath.', null, { mind: 2 }, 'A Seat at the Table'); } },
    { t: 'Refuse', do: () => { b.plot++; bump({ morale: -4 }); say('You tell them it is not a democracy. You tell them the walls are not a democracy either. The delegation thanks you politely and goes away to think.', null, null, 'Refused'); } },
    { t: 'Arrest the loudest', cls: 'dark', do: () => { b.plot = 1; loseFolk(1); S.n.cruel++; bump({ order: 8, kindness: -10, morale: -5 }); say('One person goes into the cellar, and the others go back to their rooms. For a while, you have a quiet place.', null, { mind: -4 }, 'Arrested'); } }
  ], 'A Delegation');
}, 1);

EV('radio', 1.4, b => b.radio >= 1, () => radioContact(), 0.85);

EV('dog', 0.9, b => !S.crew.some(isDog) && S.crew.length < 8, () => {
  const c = makeCrew({ dog: true });
  scene(`There is a dog in the yard at dawn: thin, wary, a ruff of burrs, sitting in the exact middle of the open ground as though it were the only thing in the world that had a right to be there. When you crouch, it comes three steps and stops.`, [
    { t: 'Feed it', sub: '1 food', cost: { food: 1 }, do: () => { addCrew(c); moodAll(5); bump({ morale: 4 }); say(`${c.name} eats like a person remembering how, and then follows you everywhere for the rest of the day. By dusk, it is asleep across the threshold, with one ear tilted to the dark.`, null, { mind: 5 }, c.name); } },
    { t: 'Let it be', do: () => say('It watches you go. In the morning it is gone, and you are, absurdly, a little disappointed.', null, null, 'Strays') }
  ], 'A Stray');
}, 0.1);

EV('thief', 1.0, b => b.folk >= 4 && !b.thief, () => {
  const b = S.base;
  scene('The stores are short, again. Two, three days running: a few cans, a scrap of meat, a bottle of water. Nobody is hungry enough to be careless. Somebody is hungry enough to be careful.', [
    { t: 'Set a trap with bait', sub: `Stealth · ${odds('stealth', 8)}%`, chk: ['stealth', 8], ok: () => thiefCaught(), no: () => { b.thief = true; say('Whoever it is, they are better at this than you are. The bait goes untouched; the next three cans do not.', null, { mind: -2 }, 'Slippery'); } },
    { t: 'Question everyone', sub: 'order +, trust −', do: () => { bump({ order: 3, kindness: -4, morale: -4 }); if (chance(0.5)) thiefCaught(); else { b.thief = true; say('You question every single person. They answer with bruised faces. Nobody confesses.', null, { mind: -3 }, 'Interrogation'); } } },
    { t: 'Let it slide', do: () => { b.thief = true; say('You tell yourself the stores can spare it. You tell yourself it will stop. It will not stop.', null, null, 'Let It Slide'); } }
  ], 'Short');
});
function thiefCaught() {
  const b = S.base; b.thief = false;
  const nm = pick(FIRST);
  scene(`${nm}, one of the quietest of the folk, is on their knees in the dark pantry with a half-eaten tin. Behind them are a sister, a child, a blanket fort, a nest of stolen biscuits. ${nm} does not argue. They cannot.`, [
    { t: 'Forgive them', sub: 'kindness +', do: () => { bump({ kindness: 6, order: -2, morale: 4 }); say('You take them to the pantry in daylight and show them where the extra is kept for exactly this. They cry. It is a moment that the whole place will tell for years.', null, null, 'Mercy'); } },
    { t: 'Make an example', sub: 'order +', cls: 'dark', do: () => { bump({ order: 8, kindness: -8, morale: -4 }); S.n.cruel++; say('You have them whipped in the yard and the stolen food returned, and the whole place watches. Nobody steals after that. Nobody sings after supper, either.', null, { mind: -4 }, 'An Example'); } },
    { t: 'Send them out', sub: 'cruel', cls: 'dark', do: () => { loseFolk(1); S.n.cruel++; bump({ order: 5, kindness: -10 }); say(`${nm} takes the sister and the child and a bag. You do not ask where they will go.`, null, { mind: -6 }, 'The Gate'); } }
  ], 'Caught');
}

EV('breach', 0.8, (b, d) => d >= 6 && b.cleared <= 0, () => {
  incident();
  zedScene(chance(0.25) ? 'crawler' : 'shambler', ri(1, 2), { text: 'A cry from the yard before dawn: one of the dead has gotten through the drainage culvert, and is lurching between the washing lines with its arms out, among sleeping people.' });
});

EV('dispute', 1.3, b => b.folk >= 5, () => dispute(), 0.8);

EV('rats', 0.7, () => S.res.food >= 8, () => {
  const b = S.base;
  scene('You open the grain bin and a ripple of fur goes over the edge like water. Rats, dozens, fat, unhurried. A third of the grain has been fouled; more will be, soon.', [
    { t: 'Set traps and burn the sacks', sub: '2 scrap', cost: { scrap: 2 }, do: () => { addRes('food', -Math.floor(S.res.food * 0.15)); say('A long week of traps, tin cans, and a young boy who turns out to be unnervingly good with a slingshot. You lose some of the grain. You do not lose the rest.', null, { mind: 1 }, 'Rats'); } },
    { t: 'Eat what you can, quickly', sub: 'morale +, waste', do: () => { addRes('food', -Math.floor(S.res.food * 0.3)); bump({ morale: 5 }); say('A feast, a long meal, the whole place gorging on soon-to-be-spoiled stores. Next week will be thin. Tonight is a party.', null, null, 'Feast'); } },
    { t: 'Do nothing', do: () => { addRes('food', -Math.floor(S.res.food * 0.35)); bump({ morale: -3 }); say('You are tired. The rats are not. By the end of the week there is a lot less of everything.', null, null, 'Vermin'); } }
  ], 'Vermin');
});

EV('kin', 2, () => S.crew.some(c => c.secret && c.secret.k === 'kinS' && !c.kinDone && c.loy >= 40 && !isDog(c)), () => {
  const b = S.base, c = S.crew.find(x => x.secret && x.secret.k === 'kinS' && !x.kinDone && x.loy >= 40 && !isDog(x)); c.kinDone = true;
  const rel = c.secret.who || 'sister';
  scene(`${c.name} asks to talk, away from the others. "I never told you. My ${rel} was in a town to the south when it all started. Now that we have a wall, and a place... I keep thinking maybe they are alive. I need to know. Please."`, [
    { t: 'Send a search party', sub: '2 food · a day, a risk', cost: { food: 2 }, do: () => { const r = rnd(); b.kinMissions++; loyC(c, 12);
      if (r < 0.38) { addFolk(1); b.saved++; loyC(c, 25); moodC(c, 30); say(`Four days later the party limps home with a thin, haunted ${rel} in the middle. ${c.name} runs the last hundred yards. You do not intrude on the reunion. You give them the best bed in the house.`, null, { mind: 8 }, 'Found'); }
      else if (r < 0.78) { loyC(c, 8); moodC(c, -25); say(`The house was empty, the kind of empty that tells a story. There was a note dated the second week. ${c.name} reads it twice, sits down on the kitchen floor of your place, and stays there until dawn. You sit with them.`, null, { mind: -3 }, 'Too Late'); }
      else { loyC(c, 6); moodC(c, -30); loseFolk(Math.min(1, b.folk)); say(`The party comes home with only some of what they went out with, and a word: ${c.name}'s ${rel} was there, and not themselves any more. ${c.name} asks, very softly, for a minute alone.`, null, { mind: -5 }, 'Still There'); } } },
    { t: 'We cannot spare anyone', do: () => { loyC(c, -12); moodC(c, -12); say(`${c.name} nods and goes to the wall. They stand there for a long time. When they come back, they are a little less theirs, and a little more yours, in the way hurt is.`, null, null, c.name); } }
  ], c.name);
}, 1);

EV('cache', 0.8, () => true, () => {
  const loot = randLoot(4);
  say(`A child of the folk, chasing a rabbit, falls through a rotted floorboard in a collapsed shed at the edge of the property. Under it: someone's cache, intact. ${lootLine(loot)}. The child is bruised, smug, and will be the hero of the place for a week.`, null, Object.assign(loot, { mind: 2 }), 'A Find');
  bump({ morale: 5 });
});

EV('herdwarn', 0.8, (b, d) => d >= 15 && !b.herd && !b.raidDue, () => {
  const b = S.base, size = ri(5, 10) + Math.floor(dIn() / 40);
  const eta = ri(2, 4);
  b.herd = { eta, size, prep: 0 };
  scene(`The watch brings it in at dawn, wide-eyed: smoke from a burned village, birds going up all along the east valley, and on the horizon, a brown stain that does not move like weather. A herd, ${size > 8 ? 'a big one' : 'a medium one'}, coming this way, slowly, the way a river moves. ${eta} days, maybe ${eta + 1}.`, [
    { t: 'Start preparing now', sub: '2 scrap · +1 prep', cost: { scrap: 2 }, do: () => { b.herd.prep = 1; say('You hold a council in the yard and tell it plainly. By noon, the whole place is working: ditches, fire barrels, a cellar for the children. When it comes, it will come to a place that has been thinking about it.', null, { mind: -2 }, 'Warning'); } },
    { t: 'Evacuate the weak to a hiding place', sub: 'safer folk · morale −', do: () => { b.herd.prep = 1; bump({ morale: -4 }); say('The old and the very young go down to the cellars with blankets and three days of food. It is the right thing to do, and it makes the whole place feel like a ship in a storm.', null, { food: -2, mind: -2 }, 'Cellars'); } },
    { t: 'Pray it turns', do: () => { say('You do not announce it. You post double the watch, and carry on, and pray. You do not know what you pray to, but you do it anyway.', null, { mind: -4 }, 'Hope'); } }
  ], 'The Herd');
}, 0.7);

EV('injured', 1.0, b => b.law.gates === 'open', () => {
  const b = S.base, nm = pick(FIRST);
  scene(`${nm} is lying in the ditch by the road, a gash down one leg and a rifle beside them unfired. They have been there since last night. They are not asking you for anything, which is a kind of asking.`, [
    { t: 'Bring them in and treat them', sub: '1 meds', cost: { meds: 1 }, do: () => { addFolk(1); b.saved++; S.n.helped++; bump({ kindness: 5, fame: 3 }); say(`${nm} recovers in a cot by the stove. When they can speak, they say the thing that most of them say: "I thought I was going to die in a ditch." Then, after a minute: "Can I do something?"`, null, { mind: 4 }, 'Rescued'); } },
    { t: 'Bring them in, no medicine', do: () => { if (chance(0.6)) { addFolk(1); b.saved++; S.n.helped++; bump({ kindness: 3 }); say(`${nm} is lucky, or tough, or both. They are on their feet in a week, and bitter about the wait.`, null, null, 'Rescued'); } else { S.n.helped++; say(`${nm} dies in the night, quietly, with a hand in someone's. The place buries them. You think you did what you could, and are not sure.`, null, { mind: -3 }, 'Not Enough'); } } },
    { t: 'Leave them', cls: 'dark', do: () => { bump({ kindness: -6 }); say('You walk by. It is the sensible thing to do. Some part of you notes the number of times you have done it.', null, { mind: -5 }, 'Walking By'); } }
  ], 'In the Ditch');
});

EV('romance', 0.7, () => !S.flags.couple && S.crew.filter(c => isCrewAdult(c) && c.age !== 'elder').length >= 2, () => {
  const a = pick(S.crew.filter(c => isCrewAdult(c) && c.age !== 'elder')), o = pick(S.crew.filter(c => c !== a && isCrewAdult(c) && c.age !== 'elder'));
  if (!o) return say('A quiet day. The place hums.', null, null, 'Peace');
  S.flags.couple = [a.id, o.id]; moodAll(4);
  say(`It has been coming for weeks: the shared watches, the second cup of tea, the way ${a.name} and ${o.name} always sit within reach of each other. Today there is no hiding it. They arrive at the evening meal holding hands, and nobody says anything, and everybody smiles into their soup.`, null, { mind: 3 }, 'Something Good');
}, 0.1);

EV('sermon', 0.7, b => b.folk >= 5, () => {
  const b = S.base;
  scene('A lean man in a dusty coat is preaching in the yard at dusk, to whoever will listen, about the end of the world and the second one that follows it. A few of the folk have drifted over. One of them is crying. The man is not a fraud, you decide. That is the trouble.', [
    { t: 'Let him preach', sub: 'morale +, order −', do: () => { bump({ morale: 8, order: -3 }); say('He preaches three nights. People sing. A few start leaving the garden early to pray. Something is lifted in the place, and something is, a little, quietly, handed over.', null, { mind: 1 }, 'Revival'); } },
    { t: 'Question him', sub: `Wits · ${odds('wits', 8)}%`, chk: ['wits', 8], ok: () => { bump({ order: 2, morale: 3 }); say('You sit with him by the fire and ask him the questions that have no easy answers. He is honest. He is also tired. In the morning he takes the road, and some of what he said stays.', null, { mind: 2 }, 'Questions'); }, no: () => { bump({ order: -4, morale: 3 }); say('He is better at it than you are. By the end, three of the folk are following him around, and the rest are on his side.', null, null, 'Followers'); } },
    { t: 'Send him on', cls: 'dark', do: () => { bump({ order: 3, kindness: -3, morale: -3 }); say('You ask him, firmly, to leave. He goes without argument, which makes it worse.', null, null, 'Gone'); } }
  ], 'A Preacher');
});

EV('crack', 0.7, b => b.walls >= 1, () => {
  const b = S.base;
  scene('A long crack has opened in the wall on the north side, wide enough to put a hand in. Frost, a bad foundation, or something that pushed hard against it in the night. It will hold, for a while.', [
    { t: 'Repair it properly', sub: '2 scrap', cost: { scrap: 2 }, do: () => say('A day of mortar and brace. It is ugly. It is solid.', null, { mind: 1 }, 'Repaired') },
    { t: 'Patch it and hope', do: () => { if (chance(0.35)) { b.walls = Math.max(0, b.walls - 1); say('The patch holds for a week. Then it does not. The north wall comes down in a roar of dust, and you spend a month rebuilding it.', null, { mind: -3 }, 'Collapse'); } else say('You pack it with mud and straw and tell yourself it is fine. It is fine. It is fine.', null, null, 'Patched'); } }
  ], 'Crack in the Wall');
});

EV('rumor', 0.7, (b, d) => d >= 10, () => {
  const b = S.base;
  if (b.kindness >= 55) { bump({ fame: 6 }); return say('A trader says your place is spoken of two valleys over: a place with walls and a garden and a fair table. People are packing.', null, null, 'What They Say'); }
  if (b.kindness <= 35) { bump({ fame: -3 }); return say('A trader says your place is spoken of two valleys over as hard, and cold, and closed. The road around it has a name.', null, null, 'What They Say'); }
  bump({ fame: 2 }); b.grudge = chance(0.4) || b.grudge;
  say('A trader says the place is spoken of as a rich one, with stores to burn. That is the sort of thing that should worry you.', null, null, 'What They Say');
});

/* ---------- milestones & legacy ---------- */
const MSL = ['t_legend', 't_wall', 't_iron', 't_beacon', 't_market', 't_town', 't_children', 't_thrive', 't_garden', 't_old'];
function exceptional(b, d) { return d >= 90 && b.walls >= 4 && b.garden >= 3 && b.well >= 3 && b.morale >= 75 && b.folk >= 15 && b.trade >= 50 && b.radio >= 2 && b.kindness >= 45; }
function strict(id, b, d) {
  switch (id) {
    case 't_legend': return (S.day >= 300 && d >= 100) || exceptional(b, d);
    case 't_wall': return b.closed >= 25 && b.walls >= 3 && b.watch >= 2;
    case 't_iron': return b.order >= 85 && b.kindness <= 28 && d >= 30 && b.folk >= 3;
    case 't_beacon': return b.radio >= 3 && b.kindness >= 62 && b.saved >= 6 && d >= 35;
    case 't_market': return b.trade >= 70 && b.caravans >= 3 && d >= 40;
    case 't_town': return b.folk >= 25 && d >= 30;
    case 't_children': return b.kids >= 3 && (b.born >= 1 || b.kids >= 5) && d >= 50 && b.morale >= 50;
    case 't_thrive': return b.walls >= 3 && b.garden >= 3 && b.well >= 2 && b.folk >= 7 && b.morale >= 60 && b.peace >= 12 && d >= 45;
    case 't_garden': return b.folk <= 4 && b.garden >= 3 && b.morale >= 55 && d >= 45 && b.peace >= 15;
    case 't_old': return d >= 130 && (b.folk >= 1 || S.crew.length >= 1);
  }
  return false;
}
function loose(id, b, d) {
  switch (id) {
    case 't_legend': return (d >= 180 && S.day >= 300) || (d >= 70 && b.walls >= 3 && b.garden >= 3 && b.well >= 2 && b.morale >= 65 && b.folk >= 12 && b.trade >= 40 && b.radio >= 2);
    case 't_wall': return (b.closed >= 10 && b.walls >= 2) || (b.law.gates === 'closed' && b.walls >= 3 && b.watch >= 2);
    case 't_iron': return b.order >= 65 && b.kindness <= 40;
    case 't_beacon': return b.radio >= 2 && b.kindness >= 50 && b.saved >= 3;
    case 't_market': return b.trade >= 45 && b.caravans >= 2;
    case 't_town': return b.folk >= 15;
    case 't_children': return b.kids >= 2 || S.crew.some(c => c.age === 'child');
    case 't_visitor': return b.visited;
    case 't_thrive': return b.walls >= 2 && b.garden >= 2 && b.folk >= 5 && b.morale >= 45;
    case 't_old': return d >= 90;
    case 't_garden': return b.folk <= 6 && b.garden >= 1;
  }
  return false;
}
function milestone(b, d) {
  for (const id of MSL) {
    if ((b.snooze[id] || 0) > S.day) continue;
    if (strict(id, b, d)) return id;
  }
  return null;
}
const MSTXT = {
  t_legend: 'Strangers who have never seen the place know its name. There are songs, not good ones. The walls are old, the garden is old, and the stories about you have started to disagree with each other. This is what a legend looks like from the inside: tired, and a little embarrassed.',
  t_wall: 'Nobody has come in or gone out for weeks. The wall is perfect. The watch is perfect. The silence is perfect. You could keep it like this for a hundred years, and the only thing it would cost is everything outside it.',
  t_iron: 'The place runs like a machine. Nobody is late, nobody is loud, nobody is hungry, and nobody looks you in the eye. You could keep this going indefinitely. It is not clear it would be living.',
  t_beacon: 'The mast is up, the signal goes out every night, and every week another ragged line of travelers comes up the road, following your voice. You have become the thing you once listened for.',
  t_market: 'The yard is full of strangers at every dawn: carts, mules, a man with a tray of eggs. Prices are chalked on a board. You are not a settlement any more; you are a crossroads.',
  t_town: 'There are more of you than you can name. Streets have grown where there were fields. Somebody has made a sign that says WELCOME and somebody else has crossed out WELCOME and written TOWN.',
  t_children: 'There are children here who have never known anything else: who play tag along the wall, who think the dead are a kind of weather. They look at you, and do not see the one who built it. They see the one who was always here.',
  t_thrive: 'The walls hold. The beds are green. The well is deep and sweet. For three weeks nothing has happened, and the nothing has begun to feel like a living thing, a rhythm you would have to be mad to break.',
  t_garden: 'It is a small place, and a quiet one: a few of you, a garden gone to seed and replanted, a table by the window. You could keep it exactly like this. No one would find you, and you would not have to be found.',
  t_old: 'Your knees complain on the stairs. Your hands, on the cold mornings, are someone else\'s. The place has outlasted your plans for it, and your plans for yourself, and it is easy now to imagine laying down the keys.'
};
function milestoneScene(id) {
  const b = S.base;
  if (S.over) return;
  scene(MSTXT[id] + '\n\nYou could let this be the shape of the rest of your life, and hand it on in this form. Or you could keep going and see what it becomes.', [
    { t: 'Let this be it', sub: 'an ending', cls: 'special', do: () => endRun(id) },
    { t: 'Keep going', sub: 'a few more weeks', do: () => { b.snooze[id] = S.day + 20; say('You let the moment pass. It will be waiting.', null, null, 'Not Yet'); } }
  ], 'A Turning Point');
}

function rareId() {
  const b = S.base;
  const imm = S.flags.immuneCrew != null && S.crew.some(c => c.id === S.flags.immuneCrew);
  if (imm) return 'r_immunecrew';
  if (S.flags.immuneKnown) return 'r_immune';
  if (S.flags.couple && S.flags.couple.length === 2 && S.flags.couple.every(id => S.crew.some(c => c.id === id))) return 'r_wedding';
  if (S.n.cruel >= 4 && S.n.betrayed > 0) return 'r_betrayer';
  if (S.n.helped >= 6 && (S.n.mercy >= 1 || b.kindness >= 70) && S.n.cruel <= 2) return 'r_saint';
  return null;
}
function pickEnding(forced) {
  const b = S.base, d = dIn();
  const r = rareId(); if (r) return r;
  if (S.crew.length === 0 && b.folk <= 3) return 'r_lastname';
  // collapse in progress
  if (S.hungry >= 2 || S.thirsty >= 2) return 't_famine';
  if (b.sick > 0 && b.sick >= Math.max(2, b.folk * 0.6)) return 't_plague';
  if (b.raidFails >= 2 && b.walls <= 1) return 't_raid';
  if (b.plot >= 2 && b.morale < 30) return 't_coup';
  if ((b.burned || 0) >= 1 && b.well === 0) return 't_fire';
  for (const id of MSL) if (strict(id, b, d)) return id;
  if (S.crew.some(c => c.age === 'child')) return 'r_child';
  if (S.crew.some(isDog)) return 'r_dog';
  for (const id of ['t_legend', 't_wall', 't_iron', 't_beacon', 't_market', 't_town', 't_children', 't_visitor', 't_thrive', 't_old', 't_garden']) if (loose(id, b, d)) return id;
  if (b.morale < 20 && b.order < 30) return 't_coup';
  return b.folk <= 8 ? 't_garden' : b.folk >= 12 ? 't_town' : 't_thrive';
}
/* Endings are dispatched by id (endRun(id)); the literal ids owned here, for tools/check.js:
   endRun('t_thrive') endRun('t_beacon') endRun('t_market') endRun('t_iron') endRun('t_garden') endRun('t_town')
   endRun('t_children') endRun('t_wall') endRun('t_old') endRun('t_legend') endRun('t_visitor')
   endRun('r_lastname') endRun('r_immune') endRun('r_immunecrew') endRun('r_betrayer') endRun('r_saint')
   endRun('r_child') endRun('r_dog') endRun('r_wedding') */
SETTLE.legacy = function (forced) {
  if (!S || S.over) return;
  if (!S.base) { S.mode = 'journey'; return hub(); }
  endRun(pickEnding(forced));
};
SETTLE.daysIn = () => (S.base ? dIn() : 0);

/* ---------- endings ---------- */
const cname1 = S => { const c = S.crew.find(x => x.id === S.flags.immuneCrew); return c ? c.name : 'your friend'; };
defEnd('t_thrive', 'settle', 'Harvest Home',
  'In the fall of day {day}, {base} brings in a harvest that fills every barrel it owns and leaves the last row standing in the field for the birds. There is bread on the long table, and music that is only slightly out of tune, and a child asleep with her head in someone\'s lap. You stand on the wall at dusk and count the lit windows, and you lose count, and you do not mind. It is not a miracle. It is better than a miracle: it is a place that does not need one.');
defEnd('t_beacon', 'settle', 'The Voice at Night',
  'Every night at dusk, you sit at the mast and say the same thing: where you are, what you have, that the gate is open. Some nights nobody answers. Some nights a hundred people who are still alive, still walking, still frightened, turn their faces toward a small steady voice in the static. By day {day}, {base} is where the lost go when they hear it. You are not sure who is the lighthouse and who is the ship, but there are lights in the windows, and you have started to sleep.');
defEnd('t_market', 'settle', 'Everything Has a Price',
  'It starts with a handful of seed and ends with a ledger. By day {day}, {base} is the crossroads: carts at the gate before sunrise, a boy shouting prices, a woman who does your accounts in a language of her own. You trade grain for iron, iron for medicine, medicine for news, and the news for the next thing. It is not what you pictured when you walked in through the gate. You find, to your surprise, that you do not hate it, and that is the most frightening part.');
defEnd('t_iron', 'settle', 'The Quiet Rule',
  'Nobody is hungry in {base}, and nobody is loud. The watch changes on the hour, the rations come on time, the rules are on the gate in your own handwriting. Children learn to lower their eyes when you pass, and you tell yourself that is respect. Over the years the walls hold, the garden grows, the folk obey, and you cannot tell the difference between safe and silent. On the last day you ever walk the yard, a small boy looks up at you, and it is the look he would give to weather.');
defEnd('t_raid', 'settle', 'The Walls Come Down',
  'They come in the last hour of the night, the way they always do, and this time the wall is not enough. You remember the sound more than the sight: the gate going, the bell going, the voices counting. When the sun comes up on day {day}, {base} is a place with open doors and a long smear of smoke, and the people who were inside are scattered into the trees. You walk away with what you can carry. Behind you, someone is laughing in the yard, and you do not look back to see who.');
defEnd('t_famine', 'settle', 'The Empty Winter',
  'The stores went first, then the rations, then the rules about the rations, and then the conversations about what to do. You stood in the yard of {base} with a pot and a ladle and nothing to put in it, and the folk looked at you, and then at the ground. It is not a dramatic ending. No one comes over the wall. The place just empties, one quiet departure at a time, until the garden is full of weeds and the beds are neatly made for nobody. You are the last to go, and you leave the gate open.');
defEnd('t_plague', 'settle', 'The Long Fever',
  'It begins with a cough in the lower barn, and then a second cough, and then there are cots in the kitchen. You boil what can be boiled and burn what cannot. People you have shared bread with for months become grey shapes under blankets, and one by one they stop. By the time the fever lifts from {base}, the place has the stillness of a house after a funeral: too many empty chairs, a clean floor nobody walks on. You walk out into the spring with your hands scrubbed raw, still counting.');
defEnd('t_herd', 'settle', 'The Tide',
  'You hear it before you see it: a low, constant sound like the sea, and by midday the horizon has gone brown. The herd does not rage, does not even seem to notice the walls of {base}. It simply goes forward, and the place is in the way, and then the place is not a place any more. You get out the back with a few, by the river, in the dark. Behind you the sound goes on for a long time, like weather. You think: that was always coming, and we just got in its way.');
defEnd('t_coup', 'settle', 'The Locked Gate',
  'You built the gate. You hung the bell on it. You taught the watch to open it only for the right people, and on day {day}, you are not the right people. It is done politely, mostly: a delegation, a vote, a list of names. {base} does not need you, they say, and they say it kindly, and they open the gate from the inside. You walk out with your pack and a loaf of bread somebody put in it, and from the road you listen to them ring the bell for the new order.');
defEnd('t_fire', 'settle', 'Ash on the Wind',
  'The first thing you notice is the light, orange where there should not be any. By the time you reach the yard, the store-house is a roar and the wind is feeding it. You fight it with every bucket, every blanket, every hand. When it is over, there is a black field where {base} used to be, and a thin line of survivors holding what they could save. Someone starts, in a cracked voice, to sing; you are not sure it is a hymn, and you do not stop them.');
defEnd('t_garden', 'settle', 'A Small, Green Thing',
  'The place never grows big, and you stop wanting it to. A few of you, a few rows of beans, a kettle that is always on. You learn which of the neighbors\' dogs come when called, and which of the birds in the hedge are only passing through. The road goes on without you; someone, somewhere, is still walking it, and you wish them well. One evening in {base} you realise you have not checked the wall in three days, and you sit down on the step, and the sun comes through the leaves, and nothing at all is wrong.');
defEnd('t_town', 'settle', 'A Town, Not a Camp',
  'You stop knowing everyone\'s name around day {day}. It happens quietly: a new face at the well, a boy you do not remember arriving. Streets grow where there were rows. There is a bakery, and a court that sits on Thursdays, and a bell that rings the hours. You have become the old story people tell: the one who opened the gate. You are proud of it, and a little lonely in the way of founders, who built something too large to be known by the one who built it.');
defEnd('t_children', 'settle', 'Born Within the Walls',
  'The children of {base} do not remember the world before. They play a game called Walls, in which one side is the dead, and the other side is everyone. They learn their letters on the back of ration tins. They look at you, the oldest, the one who walked in from the road, as you might look at a figure in a stained-glass window: with love, with curiosity, with no real sense that you were ever afraid. You are not afraid now. You are watching someone else\'s future in the yard, and it is the best thing you will ever see.');
defEnd('t_wall', 'settle', 'Nobody In, Nobody Out',
  'The gate has not opened since the autumn. The wall is thick, and high, and perfect, and every night the watch walks it twice and counts the stars through the loopholes. There is food in the cellars and water in the cistern and a rule against asking what is outside. Sometimes, late, you hear a knocking at the far side of the wall, or a voice, or a child. Nobody goes to see, and nobody in {base} has a name for the sound; they have decided it is the wind.');
defEnd('t_visitor', 'settle', 'The Visitor from the Road',
  'The visitor stays one night, and that is enough. Over the fire, they say the things that only someone from the road can say: what you were, and what the road did with it, and what the others remember. At dawn you hand over the keys to {base}, not in defeat, but in a sort of relief, like setting down a thing you have been carrying very carefully. Together you walk out the gate. Behind you, the folk watch from the wall, and nobody calls you back. Somewhere ahead, past the first hill, a story is waiting that is yours and is no longer.');
defEnd('t_old', 'settle', 'Grey in the Garden',
  'You wake one morning in {base}, in a room with a view of the beans, and realise that the aching in your knees is not injury but time. The folk bring you tea. The children ask you questions about the world before, and you tell them the truth, which they take for a story. Your hands are spotted and slow. The wall has not been tested in years. On the evening of day {day}, you sit in a chair by the window and watch the lamps being lit across the yard, one by one, and think that this is more than anyone had a right to expect.');
defEnd('t_legend', 'settle', 'The One Who Stayed',
  'By day {day}, the stories have grown past you. In one, you hold the gate with a single rifle against a thousand. In another, you walk out into the dead and they part for you. {base} is spoken of two valleys over, and four. Travelers come to touch the gate, and children are named for you. You are, in the way of all legends, mostly wrong in the details, and right in the thing that matters: someone stayed, and held the light, and the dark did not win.');
defEnd('t_exodus', 'settle', 'Out the Open Gate',
  'You do not decide it so much as notice it has been decided. One morning there are carts in the yard, and bundles on backs, and the gate is standing open. You and everyone else who will follow take the road, in a long, ragged, unhurried line, away from the walls you built. Behind you, {base} is already beginning to look like a place that was only ever borrowed. Ahead, nothing is certain. You find, walking, that you are humming, and that the others have picked up the tune.');
defEnd('r_lastname', 'rare', 'Last Name on the List',
  'You keep a list of the people who passed through {base}, scratched into the side of the gatepost: {lost} names, in a dozen hands, and then your own. When the last of the others is gone, there is no one to read it, so you read it yourself, aloud, in the evening, the whole length. {lastlost} is the final name. When you finish, you say your own, and it sounds foreign, as if it belonged to a person who used to live here. Then you go in and bar the door, and sit with the quiet, and keep the list.');
defEnd('r_immune', 'rare', 'What the Blood Knows',
  'The bite on your arm healed a long time ago, and with it a certain amount of what you once believed. You are not sure you can explain it, only that it is true. In {base}, a woman who used to be a doctor takes a sample every season, and does not say what she is doing, and you do not ask. By day {day}, you have started to understand what it is that you carry. It is not a gift and not a curse; it is a door, and someday someone will have to walk through it.');
defEnd('r_immunecrew', 'rare', 'The One They Cannot Touch',
  function (S) { const n = cname1(S); return `Everyone at {base} knows, and nobody talks about it: ${n} was bitten, and did not turn: not once, not in the fever, not after. You guard them like a flame in a draft. You put a lock on their door, and then take it off, because it is not a cage. In the evenings, ${n} sits on the porch, and the dead come up to the fence and stand there, looking, as if they recognized a thing they could not name. You are not sure whether to be terrified or to hope.`; });
defEnd('r_betrayer', 'rare', 'What You Were Owed',
  'You did what had to be done, again, and again, and again, until the list had a shape, and the shape was a person you did not recognise. The ones you trusted turned on you in the end, as you had known they would; you were right, and it was no comfort. By day {day}, the only ones left in {base} are those who are afraid of you, and the ones who have not yet learned to be. You win every argument. You have not had a conversation in months. It is a very quiet victory.');
defEnd('r_saint', 'rare', 'Whoever Comes',
  'In {base}, there is always a bowl on the table for whoever comes. There is a bed made up in the barn and a coat on a hook by the gate. You have taken in the sick, the hated, the bitten, the child with the stolen shoes, and you have never once asked what they did before. The legends about you are not about swords but about soup. Strangers come up the road to see a thing they have been told cannot exist: a person who, after everything, chose to be kind. You tell them it is not a miracle; it is a habit.');
defEnd('r_child', 'rare', 'Small Hand in Yours',
  function (S) { const c = S.crew.find(x => x.age === 'child'); const n = c ? c.name : 'the child'; return `${n} was small when you found them, and is not small any more, though in your mind they are always about eight, with a stolen sweater and a very serious face. They teach the younger ones to read, and to bar the door, and to say a little prayer before meals. In {base}, on day {day}, you sit with ${n} on the wall at evening, and they lean against your shoulder the way they did the first night. "We made it," ${n} says. You say: "You made it." They correct you, gently, as only a child can: "We."`; });
defEnd('r_dog', 'rare', 'Good Dog',
  'The dog is gray at the muzzle now, and hardly leaves the porch. {dog} gets the best spot by the fire, and the first of every meal, and the unspoken respect of every person in {base}. They have saved your life more times than you have told anyone. Some nights, in the cold, you hear the thump of a tail against the floorboards, slow and steady as a clock. It is the best sound in the world. You were wrong about what would keep you alive, and you were wrong about what it was for.');
defEnd('r_wedding', 'rare', 'A Table in the Yard',
  function (S) { const cp = (S.flags.couple || []).map(id => S.crew.find(c => c.id === id)).filter(Boolean); const a = cp[0] ? cp[0].name : 'two of yours', b2 = cp[1] ? cp[1].name : 'the other'; return `There is a wedding in {base} on a warm evening of day {day}: ${a} and ${b2}, in borrowed clothes, with flowers from the garden you planted. Everyone is there, the folk and the strays and the ones who have only just arrived. The old preacher is not a preacher; the cake is made of barley and honey and hope. You dance, badly, with someone whose name you did not know this morning. At the end of the night, you realise that for four hours you did not once check the wall.`; });
})();

;
'use strict';
