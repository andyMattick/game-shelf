/* Breach Line: the rules. Pure JS (runs in node and the browser), plain JSON state, seeded (mulberry32), no DOM.
 * Every rule lives here: the UI and the bots only call legal(), check(), apply(), view() and the read helpers.
 * See DESIGN.md for the rules in words. */
(function (root) {
  'use strict';
  const NS = 6, NR = 5; // sectors, rings (0 Deep .. 4 Coast)
  const RING = ['Deep', 'Trench', 'Shelf', 'Shallows', 'Coast'];
  const COLS = ['Red', 'Green', 'Blue'];
  const colOf = s => Math.floor(s / 2);
  const CITY = ['Port Halden', 'Saltmere', 'Greywick', 'Corran Bay', 'Velis', 'Northmouth'];

  // ---------- RNG (mulberry32), stored in state ----------
  function rnd(st) { let t = (st.rng = (st.rng + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const ri = (st, n) => Math.floor(rnd(st) * n);
  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = ri(st, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---------- bugs ----------
  const BUG = {
    crawler: { name: 'Crawler', hp: 1, claw: 1, speed: 1 },
    dart: { name: 'Dartwing', hp: 1, claw: 1, speed: 2, fly: true },
    spitter: { name: 'Spitter', hp: 2, claw: 1, speed: 1, spit: true },
    blister: { name: 'Blister', hp: 1, claw: 2, speed: 1, bomb: true },
    tumbler: { name: 'Tumbler', hp: 2, claw: 1, speed: 2, curl: true },
    razor: { name: 'Razorback', hp: 2, claw: 1, speed: 1 },
    shell: { name: 'Ironshell', hp: 3, claw: 1, speed: 1 }
  };
  const BOSS = {
    brood: { name: 'Skarn the Broodbearer', short: 'Skarn', hp: 5, claw: 2, speed: 1, power: 'Lays a crawler in its space every Hive turn.' },
    tide: { name: 'Vorrak the Tidecaller', short: 'Vorrak', hp: 5, claw: 2, speed: 1, power: 'When it comes up every bug moves a ring. Flash Freeze can\'t stop it.' },
    iron: { name: 'Old Ironjaw', short: 'Ironjaw', hp: 6, claw: 2, speed: 1, plated: true, power: 'Plated: hit cards deal at most 1. Walls and cities don\'t hurt it.' },
    mire: { name: 'Mirevenom', short: 'Mirevenom', hp: 5, claw: 2, speed: 1, spit: true, power: 'Spits walls down from the Shelf. Heals every bug 1 each Hive turn.' },
    wing: { name: 'Hollowwing', short: 'Hollowwing', hp: 4, claw: 2, speed: 2, fly: true, power: 'Flies 2 rings a turn, over walls, never blocked.' },
    queen: { name: 'Queen Ssareth', short: 'Ssareth', hp: 5, claw: 2, speed: 1, rampage: true, power: 'Swarm Queen: her bugs rampage at the cities at double pace instead of guarding her.' }
  };
  const BOSS_KEYS = Object.keys(BOSS);
  const EVENTS = {
    tremor: { name: 'Tremor', text: 'Every bug moves a ring.' },
    surge0: { name: 'Red Surge', text: 'Red bugs move a ring.' },
    surge1: { name: 'Green Surge', text: 'Green bugs move a ring.' },
    surge2: { name: 'Blue Surge', text: 'Blue bugs move a ring.' },
    molt: { name: 'Molt', text: 'Every bug heals 1.' },
    harden: { name: 'Hardened Shell', text: 'One bug gets +1 health and max.', mon: true },
    frenzy: { name: 'Frenzy', text: 'One bug moves a ring now.', mon: true },
    quake: { name: 'Seaquake', text: 'A wall of your choice crumbles.', wall: true },
    burst: { name: 'Brood Burst', text: '2 crawlers come up in a sector.', sector: true }
  };
  const EVENT_KEYS = Object.keys(EVENTS);
  const TIDES = [
    { crawler: 4, dart: 1, spitter: 1, razor: 1, blister: 1, ev: 2, boss: 1 },
    { crawler: 3, dart: 1, spitter: 1, razor: 1, blister: 1, tumbler: 1, shell: 1, ev: 3, boss: 1 },
    { crawler: 3, dart: 1, spitter: 1, razor: 1, blister: 1, tumbler: 1, shell: 1, ev: 3, twin: 1 },
    { crawler: 3, dart: 2, spitter: 1, razor: 1, blister: 1, tumbler: 2, shell: 1, ev: 3, boss: 1 }
  ];
  const ENDLESS = { crawler: 4, dart: 2, razor: 2, blister: 2, tumbler: 2, shell: 2, ev: 2, boss: 1 };

  // ---------- defender cards ----------
  const DCARDS = [];
  (() => {
    const add = (n, c) => { for (let i = 0; i < n; i++) DCARDS.push(Object.assign({ id: DCARDS.length }, c)); };
    const HN = ['', 'Depth Charge', 'Railgun', 'Shore Battery'];
    for (let r = 1; r <= 3; r++) for (let c = 0; c < 3; c++) add(3, { k: 'hit', ring: r, col: c, name: COLS[c] + ' ' + HN[r] });
    for (let c = 0; c < 3; c++) add(2, { k: 'wing', col: c, name: COLS[c] + ' Strike Wing' });
    add(2, { k: 'flak', name: 'Flak Burst' }); add(3, { k: 'rebuild', name: 'Seawall Crew' }); add(1, { k: 'foam', name: 'Barrier Foam' });
    add(1, { k: 'lance', name: 'Orbital Lance' }); add(1, { k: 'freeze', name: 'Flash Freeze' }); add(1, { k: 'repel', name: 'Repel' });
    add(1, { k: 'sonar', name: 'Sonar Lock' }); add(2, { k: 'resupply', name: 'Resupply' });
    add(4, { k: 'charge', name: 'Charge', mech: true }); add(3, { k: 'grapple', name: 'Grapple', mech: true }); add(3, { k: 'plasma', name: 'Plasma Blast', mech: true });
    add(2, { k: 'jets', name: 'Jump Jets', mech: true }); add(2, { k: 'tow', name: 'Tow Wall', mech: true }); add(2, { k: 'dock', name: 'Dock Repair', mech: true });
  })();
  const CARD_TEXT = {
    hit: c => `1 damage to a ${COLS[c.col].toLowerCase()} bug in the ${RING[c.ring]} (or on the Coast).`,
    wing: c => `2 damage to a ${COLS[c.col].toLowerCase()} bug, Trench to Coast.`,
    flak: () => '1 damage to every flyer in one colour.', rebuild: () => 'Rebuild a sea wall.', foam: () => 'Fortify a wall: its next hit is absorbed.',
    lance: () => 'Kill any small bug, even in the Deep. A boss takes 3.', freeze: () => 'A bug skips its next move.', repel: () => 'Push a small bug back to the Deep.',
    sonar: () => 'Your next hit card this turn kills (a boss takes 2).', resupply: () => 'Draw 2 cards.',
    charge: () => 'A mech moves up to 2 and brawls with +1.', grapple: () => 'A mech brawls a bug in its space and holds it. No hit back.',
    plasma: () => 'A mech blasts a bug 1 space away for 2 (Lantern: 3, 2 away).', jets: () => 'A mech jumps up to 3 spaces (Kestrel 4).',
    tow: () => 'A mech by the wall drags a wall section into place.', dock: () => 'Repair a mech: full at a dock, else +2.'
  };
  const cardText = id => { const c = DCARDS[id]; return c ? CARD_TEXT[c.k](c) : ''; };

  // ---------- Hive cards: built per game (the deck's tides), defined in state as small objects ----------
  // a hive card: { id, k: 'bug'|'boss'|'twin'|'ev', bug?, boss?, ev? }

  // ---------- mechs and gear ----------
  const MECHS = [
    { name: 'Anvil', armor: 6, punch: 2, step: 1, color: '#ff8a2a', blurb: 'Heavy fists: brawls deal 2.' },
    { name: 'Kestrel', armor: 4, punch: 1, step: 2, color: '#e8f2ff', blurb: 'Fast: steps 2; Charge and Jump Jets reach 1 further.' },
    { name: 'Lantern', armor: 5, punch: 1, step: 1, color: '#b07cff', blurb: 'Arc lamp: Plasma Blast deals 3 and reaches 2 spaces.' }
  ];
  const GEAR = {
    sword: { name: 'Chain Sword', text: 'Brawls and raid strikes +1.' },
    pods: { name: 'Missile Pods', text: 'New order: missiles, 1 damage to up to 2 bugs within 2 (+1 to flyers).' },
    shield: { name: 'Energy Shield', text: 'Ignores the first point of damage each Hive turn and raid round.' },
    cable: { name: 'Grapple Cable', text: 'Brawls and grapples reach 1 space.' },
    cryo: { name: 'Cryo Cannon', text: 'Bugs it hurts but doesn\'t kill are frozen.' },
    drones: { name: 'Repair Drones', text: 'Repairs 1 at the start of every defender turn.' },
    core: { name: 'Overcharge Core', text: 'Plasma Blast +2.' },
    thrust: { name: 'Thrusters', text: 'Steps +1, Jump Jets +1.' },
    plate: { name: 'Reinforced Plating', text: 'Max armour +2.' }
  };
  const GEAR_KEYS = Object.keys(GEAR);
  const XP_AT = [6, 16, 32];
  const EVO = {
    chitin: { name: 'Chitin Plates', text: 'New Razorbacks, Ironshells and Tumblers +1 health.' },
    swift: { name: 'Swift Legs', text: 'Crawlers move 2.' },
    acid: { name: 'Acid Blood', text: 'A bug killed by a brawl burns the mech for 1.' },
    regrow: { name: 'Regrowth', text: 'Bugs in the Deep and Trench heal 1 each Hive turn.' },
    mind: { name: 'Hive Mind', text: 'Hive hand +1.' },
    burrow: { name: 'Burrowers', text: 'New bugs may come up in the Trench.' },
    gnaw: { name: 'Wall Gnawers', text: 'Bugs that hit a wall take no damage.' },
    venom: { name: 'Venom', text: 'Claws on mechs +1.' }
  };
  const EVO_KEYS = Object.keys(EVO);
  const DEFENCES = {
    claw: { name: 'Claw', text: '2 damage to the diver after its shot.' },
    brood: { name: 'Brood', text: 'Minions: nip for 1 (phase 1) or 2 more guards.' },
    harden: { name: 'Harden', text: 'The plate regrows (or heart heals 1) before the shot lands.' },
    seal: { name: 'Seal', text: 'The way out closes faster (+3 instead of +1).' }
  };
  const DIFF = {
    easy: { hand: 4, quota: [0, 2, 2, 2, 2, 2, 3, 3, 3], evo: [10, 22, 36] },
    normal: { hand: 5, quota: [0, 2, 2, 2, 3, 3, 3, 4, 4], evo: [8, 18, 30] },
    hard: { hand: 6, quota: [0, 2, 2, 3, 3, 3, 4, 4, 4], evo: [6, 14, 24] }
  };
  const DEF_HAND = [0, 7, 6, 5, 5];
  const RAID_MAX = 4;
  const MOTHER = { plates: 1, claw: 1, heart: 4, guards: 2, core: 3 };

  // ---------- personalities ----------
  const HIVE_PERSONAS = {
    swarm: { name: 'The Swarm', blurb: 'Floods the rift with cheap bugs, spread wide.' },
    siege: { name: 'The Siege', blurb: 'Hammers the weakest wall and the city behind it.' },
    hunter: { name: 'The Hunter', blurb: 'Goes after your mechs.' },
    tide: { name: 'The Tide', blurb: 'Saves its movement cards for big surges.' },
    brood: { name: 'The Brood', blurb: 'Evolves fast and holds its big bugs for later.' }
  };
  const DEF_PERSONAS = {
    marksman: { name: 'The Marksman', blurb: 'Cards first: picks bugs off before they reach the wall.' },
    brawler: { name: 'The Brawler', blurb: 'Mechs forward, and greedy on raids.' },
    engineer: { name: 'The Engineer', blurb: 'Walls and repairs come first.' },
    captain: { name: 'The Captain', blurb: 'A bit of everything.' }
  };

  // ---------- helpers ----------
  const clone = o => JSON.parse(JSON.stringify(o));
  const dist = (a, b) => { const ds = Math.abs(a.s - b.s); return Math.abs(a.r - b.r) + Math.min(ds, NS - ds); };
  const isBoss = m => !!m.boss;
  const def = m => m.boss ? BOSS[m.kind] : BUG[m.kind];
  const monAt = (st, s, r) => st.mons.filter(m => m.s === s && m.r === r);
  const working = m => !m.down && !m.diving;
  const mechAt = (st, s, r) => st.mechs.filter(m => working(m) && m.s === s && m.r === r);
  const defenders = st => st.players.filter(p => p.side === 'def');
  const hivePlayer = st => st.players.find(p => p.side === 'hive');
  const curDef = st => defenders(st)[st.defIdx % defenders(st).length];
  const bossesUp = st => st.mons.filter(isBoss);
  const smallUp = st => st.mons.filter(m => !m.boss);
  const escorted = (st, m) => m.boss && st.mons.some(o => !o.boss && o.s === m.s && o.r === m.r);
  const handSize = st => DEF_HAND[Math.min(4, defenders(st).length)];
  const hiveHand = st => DIFF[st.opts.diff].hand + (st.hive.evo.includes('mind') ? 1 : 0);
  const quota = st => { const q = DIFF[st.opts.diff].quota; return q[Math.min(q.length - 1, st.hive.cat)]; };
  const pt = (s, r) => ({ s, r });
  const defined = o => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; }; // plain JSON: no undefined fields in effect records
  function fx(st, kind, o) {
    if (st._buf) { const f = defined(Object.assign({ kind }, o || {})); st._buf.push(f); return f; }
    st.fx.seq++; const f = defined(Object.assign({ seq: st.fx.seq, kind }, o || {})); st.fxq.push(f); if (st.fxq.length > 260) st.fxq.splice(0, st.fxq.length - 260); return f;
  }
  function log(st, t, big) { st.log.push({ t, big: !!big, at: st.v }); if (st.log.length > 120) st.log.shift(); }
  const mechName = (st, i) => MECHS[i].name;
  const bugName = m => m.boss ? BOSS[m.kind].short : BUG[m.kind].name;
  const where = m => `${COLS[colOf(m.s)].toLowerCase()} ${RING[m.r]}`;
  function maxArmor(mc) { return MECHS[mc.id].armor + (mc.gear.includes('plate') ? 2 : 0); }
  function punch(mc) { return MECHS[mc.id].punch + (mc.gear.includes('sword') ? 1 : 0); }
  function stepOf(mc) { return MECHS[mc.id].step + (mc.gear.includes('thrust') ? 1 : 0); }
  function mechRings(st) { return [0, 1, 2, 3, 4]; }
  function spacesWithin(st, from, d) { const out = []; for (let s = 0; s < NS; s++) for (const r of mechRings(st)) { const q = pt(s, r); const k = dist(from, q); if (k > 0 && k <= d) out.push(q); } return out; }

  // ---------- new game ----------
  /* opts: { players: [{ name, side: 'def'|'hive', bot, cid, persona }], diff: 'easy'|'normal'|'hard', seed } */
  function newGame(o) {
    const seed = o.seed != null ? o.seed >>> 0 : (Math.random() * 4294967296) >>> 0;
    const st = { v: 0, gid: seed.toString(36), seed, rng: seed | 0, phase: 'play', opts: { diff: o.diff || (o.options && o.options.diff) || 'normal' } };
    if (o.gid) st.gid = o.gid; // the id comes from the seed (same seed, same game); the UI starts every game with a fresh random seed
    let ps = (o.players || []).map(p => Object.assign({}, p));
    if (!ps.some(p => p.side === 'hive')) ps.push({ name: 'The Hive', side: 'hive', bot: true });
    if (!ps.some(p => p.side === 'def')) ps.unshift({ name: 'Defender', side: 'def', bot: true });
    ps = ps.filter(p => p.side === 'def').slice(0, 4).concat([ps.find(p => p.side === 'hive')]);
    st.players = ps.map((p, i) => ({ id: i, name: p.name || (p.side === 'hive' ? 'The Hive' : 'Defender ' + (i + 1)), side: p.side, bot: !!p.bot, cid: p.cid || null, persona: p.persona || null, kills: 0 }));
    const hk = Object.keys(HIVE_PERSONAS), dk = Object.keys(DEF_PERSONAS);
    for (const p of st.players) if (p.bot && !p.persona) p.persona = p.side === 'hive' ? hk[ri(st, hk.length)] : dk[ri(st, dk.length)];
    st.walls = [1, 1, 1, 1, 1, 1]; st.fort = [0, 0, 0, 0, 0, 0]; st.cities = [2, 2, 2, 2, 2, 2];
    st.mechs = MECHS.map((m, i) => ({ id: i, s: i * 2, r: 3, armor: m.armor, xp: 0, level: 0, gear: [], down: false, diving: false, shieldUsed: false, raids: 0, kills: 0 }));
    st.nid = 1; st.mons = [];
    for (let s = 0; s < NS; s++) addMon(st, 'crawler', false, s, s % 2 ? 1 : 0);
    st.deck = shuffle(st, DCARDS.map(c => c.id)); st.discard = [];
    st.hands = {}; for (const p of defenders(st)) st.hands[p.id] = [];
    st.hc = []; // hive card defs
    st.hive = { deck: [], hand: [], disc: [], cat: 1, tide: 0, bosses: [], biomass: 0, evoN: 0, evo: [], offer: null, ret: 0, played: 0, perSector: {}, incoming: [], bossPool: shuffle(st, BOSS_KEYS.slice()), extra: 0 };
    st.mother = { phase: 1, wp: [0, 1, 2].map(() => ({ plates: MOTHER.plates, hp: MOTHER.claw })), guards: 0, heart: MOTHER.heart, core: MOTHER.core };
    st.raid = null; st.raids = 0; st.raidLog = []; st.breach = 0;
    for (let t = 0; t < 4; t++) addTide(st);
    st.defIdx = 0; st.turn = { side: 'def', step: 'act', n: 1 }; st.used = {}; st.sonar = false; st.offer = null; st.pendingLevel = [];
    st.fx = { seq: 0 }; st.fxq = []; st.log = []; st.winner = null; st.why = null; st.stats = { raids: 0, bossKills: 0, kills: 0, cityLost: 0, wallLost: 0, motherDmg: 0, raidRounds: 0 };
    for (const p of defenders(st)) draw(st, p.id, handSize(st));
    log(st, 'The rift glows. The first bugs crawl out of the Deep.', true);
    fx(st, 'start', {});
    startDefTurn(st, true);
    return st;
  }
  function addMon(st, kind, boss, s, r, extra) {
    const d = boss ? BOSS[kind] : BUG[kind];
    let hp = d.hp; if (!boss && st.hive && st.hive.evo.includes('chitin') && (kind === 'razor' || kind === 'shell' || kind === 'tumbler')) hp++;
    const m = Object.assign({ id: st.nid++, kind, boss: !!boss, s, r, hp, max: hp, frozen: 0, curled: !!d.curl, power: 0, claw: d.claw }, extra || {});
    st.mons.push(m); return m;
  }
  function addTide(st) {
    const t = st.hive.tide, T = TIDES[t] || ENDLESS, cards = [];
    const mk = c => { c.id = st.hc.length; st.hc.push(c); cards.push(c.id); };
    for (const b of Object.keys(BUG)) for (let i = 0; i < (T[b] || 0); i++) mk({ k: 'bug', bug: b });
    for (let i = 0; i < T.ev; i++) mk({ k: 'ev', ev: EVENT_KEYS[ri(st, EVENT_KEYS.length)] });
    const nextBoss = () => { const H = st.hive; if (!H.bossPool.length) H.bossPool = shuffle(st, BOSS_KEYS.slice()); return H.bossPool.shift(); };
    if (T.boss) mk({ k: 'boss', boss: nextBoss() });
    if (T.twin) mk({ k: 'twin', boss: nextBoss(), boss2: nextBoss() });
    shuffle(st, cards);
    // the boss sits in the back half of its tide, so the hatchlings come first
    const bi = cards.findIndex(id => st.hc[id].k === 'boss' || st.hc[id].k === 'twin');
    if (bi >= 0) { const [b] = cards.splice(bi, 1); const lo = Math.floor(cards.length * 0.45); cards.splice(lo + ri(st, cards.length - lo + 1), 0, b); }
    st.hive.deck = st.hive.deck.concat(cards);
    st.hive.tide++;
  }
  function draw(st, pid, n) {
    const h = st.hands[pid]; let got = 0;
    for (let i = 0; i < n; i++) {
      if (!st.deck.length) { if (!st.discard.length) break; st.deck = shuffle(st, st.discard); st.discard = []; fx(st, 'reshuffle', {}); }
      h.push(st.deck.shift()); got++;
    }
    if (got) fx(st, 'draw', { pid, n: got });
    return got;
  }

  // ---------- turn flow ----------
  function startDefTurn(st, first) {
    const p = curDef(st);
    st.turn = { side: 'def', step: 'act', pid: p.id, n: (st.turn && st.turn.n || 0) + (first ? 0 : 1) };
    st.used = {}; st.sonar = false;
    // repairs: drones anywhere, dock crews on the coast
    for (const mc of st.mechs) {
      if (mc.diving) continue;
      let add = 0;
      if (mc.gear.includes('drones')) add++;
      if (mc.r === 4 && st.cities[mc.s]) add++;
      if (add && mc.armor < maxArmor(mc)) { const before = mc.armor; mc.armor = Math.min(maxArmor(mc), mc.armor + add); fx(st, 'repair', { mech: mc.id, n: mc.armor - before, how: 'dock' }); }
      if (mc.down && mc.armor >= 2) { mc.down = false; fx(st, 'up', { mech: mc.id }); log(st, `${MECHS[mc.id].name} is back in action.`); }
    }
    const want = handSize(st) - st.hands[p.id].length; if (want > 0 && !first) draw(st, p.id, want);
    if (st.pendingLevel.length) st.turn.step = 'level';
    fx(st, 'turn', { pid: p.id, side: 'def' });
  }
  function startHiveTurn(st) {
    const H = st.hive, hp = hivePlayer(st);
    st.turn = { side: 'hive', step: 'move', pid: hp.id, n: st.turn.n };
    for (const mc of st.mechs) mc.shieldUsed = false;
    fx(st, 'turn', { pid: hp.id, side: 'hive' });
    // bosses' and evolutions' start-of-turn powers
    if (H.evo.includes('regrow')) for (const m of st.mons) if (m.r <= 1 && m.hp < m.max) m.hp++;
    for (const b of bossesUp(st)) {
      if (b.kind === 'mire') { let n = 0; for (const m of st.mons) if (m.hp < m.max) { m.hp++; n++; } if (n) fx(st, 'heal', { mon: b.id, n }); }
    }
    advance(st, 'all');
    for (const b of bossesUp(st)) if (b.kind === 'brood' && st.mons.includes(b)) spawnBug(st, 'crawler', b.s, b.r, 'brood');
    if (over(st)) return;
    // draw up to the hand, then play (a boss revealed last turn comes up now)
    H.played = 0; H.perSector = {}; H.extra = st.mother.phase >= 3 ? 1 : 0; H.turns = (H.turns || 0) + 1;
    drawHive(st, hiveHand(st) - H.hand.length);
    st.turn.step = H.offer ? 'evolve' : 'hive';
  }
  function drawHive(st, n) {
    const H = st.hive;
    for (let i = 0; i < n; i++) {
      if (!H.deck.length) { addTide(st); H.cat++; log(st, `The Endless Tide: tide ${H.tide} rises.`, true); fx(st, 'tide', { n: H.tide }); }
      const id = H.deck.shift(); const c = st.hc[id];
      if (c.k === 'boss' || c.k === 'twin') { H.incoming.push({ id, due: H.turns + 1 }); const names = (c.k === 'twin' ? [c.boss, c.boss2] : [c.boss]).map(b => BOSS[b].name).join(' and '); log(st, `The rift flares: ${names} ${c.k === 'twin' ? 'are' : 'is'} coming.`, true); fx(st, 'flare', { card: id, bosses: c.k === 'twin' ? [c.boss, c.boss2] : [c.boss], power: bossPower(st) }); }
      else H.hand.push(id);
    }
  }
  function bossPower(st) { return Math.min(3, Math.floor(smallUp(st).length / 4)); }
  function endHiveTurn(st) {
    const H = st.hive;
    H.disc = H.disc.concat([]);
    st.defIdx = (st.defIdx + 1) % defenders(st).length;
    startDefTurn(st);
  }

  // ---------- bug movement ----------
  function damageMech(st, mc, d, src) {
    if (d <= 0 || mc.down) return 0;
    if (mc.gear.includes('shield') && !mc.shieldUsed) { mc.shieldUsed = true; d--; fx(st, 'shield', { mech: mc.id }); if (d <= 0) return 0; }
    mc.armor = Math.max(0, mc.armor - d);
    if (mc.armor <= 0) disable(st, mc);
    return d;
  }
  function disable(st, mc) {
    mc.down = true; mc.armor = 0;
    log(st, `${MECHS[mc.id].name} is disabled!`, true);
    fx(st, 'disabled', { mech: mc.id });
    if (mc.diving) return; // a diver is hauled up by the raid code
    towHome(st, mc);
  }
  function towHome(st, mc) {
    let best = null, bd = 99;
    for (let s = 0; s < NS; s++) if (st.cities[s]) { const d = dist(mc, pt(s, 4)); if (d < bd) { bd = d; best = s; } }
    if (best == null) best = mc.s;
    const from = pt(mc.s, mc.r); mc.s = best; mc.r = 4;
    fx(st, 'towed', { mech: mc.id, from, to: pt(mc.s, mc.r) });
  }
  function hurtMon(st, m, d, by) {
    // by: { pid?, mech?, card? }
    if (!st.mons.includes(m) || d <= 0) return false;
    if (m.boss && by.card && (BOSS[m.kind].plated || m.power >= 3) && !by.sonar) d = Math.min(d, 1);
    if (m.curled && by.card && !by.mech) { m.curled = false; fx(st, 'flip', { mon: m.id }); return false; }
    m.hp -= d;
    const mc = by.mech != null ? st.mechs[by.mech] : null;
    if (mc) gainXP(st, mc, Math.min(d, d + Math.min(0, m.hp)));
    if (m.hp <= 0) { kill(st, m, by); return true; }
    fx(st, 'hurt', { mon: m.id, dmg: d, hp: m.hp, mech: by.mech, pid: by.pid });
    if (mc && mc.gear.includes('cryo') && !(m.boss && m.kind === 'tide')) m.frozen = 1;
    return false;
  }
  function kill(st, m, by) {
    st.mons.splice(st.mons.indexOf(m), 1);
    st.stats.kills++; if (m.boss) st.stats.bossKills++;
    fx(st, 'kill', { mon: m.id, bug: m.kind, boss: m.boss, s: m.s, r: m.r, mech: by.mech, pid: by.pid });
    if (by.pid != null && st.players[by.pid]) st.players[by.pid].kills++;
    if (m.boss) { st.breach = (st.breach || 0) + 1; log(st, `${BOSS[m.kind].name} is down! The rift lies open: a mech can dive.`, true); fx(st, 'breach', { n: st.breach }); }
    const mc = by.mech != null ? st.mechs[by.mech] : null;
    if (mc) { mc.kills++; gainXP(st, mc, m.boss ? 4 : 1); }
    if (mc && by.brawl) {
      if (m.kind === 'blister') { fx(st, 'boom', { s: m.s, r: m.r }); damageMech(st, mc, 1, 'blister'); }
      if (st.hive.evo.includes('acid')) { fx(st, 'acid', { mech: mc.id }); damageMech(st, mc, 1, 'acid'); }
    }
    biomass(st, m.boss ? 3 : 1);
  }
  function biomass(st, n) {
    const H = st.hive; H.biomass += n;
    const at = DIFF[st.opts.diff].evo;
    while (H.evoN < at.length && H.biomass >= at[H.evoN]) { H.evoN++; offerEvo(st); }
  }
  function offerEvo(st) {
    const H = st.hive; if (H.offer) { H.queued = (H.queued || 0) + 1; return; }
    const pool = EVO_KEYS.filter(k => !H.evo.includes(k)); if (!pool.length) return;
    shuffle(st, pool); H.offer = pool.slice(0, 3);
    fx(st, 'evoOffer', {});
  }
  function gainXP(st, mc, n) {
    if (n <= 0) return; mc.xp += n;
    fx(st, 'xp', { mech: mc.id, n, xp: mc.xp }); // presentation only: the screen shows each gain where it happens
    while (mc.level < XP_AT.length && mc.xp >= XP_AT[mc.level]) {
      mc.level++;
      const pool = GEAR_KEYS.filter(k => !mc.gear.includes(k)); shuffle(st, pool);
      st.pendingLevel.push({ mech: mc.id, offer: pool.slice(0, 3), level: mc.level });
      fx(st, 'level', { mech: mc.id, level: mc.level });
      log(st, `${MECHS[mc.id].name} reaches level ${mc.level}!`, true);
    }
  }
  function wallHit(st, m) {
    const s = m.s;
    if (st.fort[s]) { st.fort[s] = 0; fx(st, 'wall', { s, foam: true, mon: m.id }); }
    else { st.walls[s] = 0; st.stats.wallLost++; fx(st, 'wall', { s, up: false, mon: m.id }); log(st, `The ${COLS[colOf(s)].toLowerCase()} wall at ${CITY[s]} falls.`); }
    if (m.kind === 'blister') { fx(st, 'boom', { s, r: 3 }); kill(st, m, {}); return true; }
    if (!st.hive.evo.includes('gnaw') && !(m.boss && m.kind === 'iron')) return hurtMon(st, m, 1, { wall: true });
    return false;
  }
  function cityHit(st, m) {
    const s = m.s; if (!st.cities[s]) return false;
    st.cities[s]--;
    if (st.cities[s]) { fx(st, 'city', { s, mon: m.id, hp: st.cities[s] }); log(st, `${CITY[s]} is hit! Half its lights go out.`); }
    else { st.stats.cityLost++; fx(st, 'city', { s, mon: m.id, hp: 0 }); log(st, `${CITY[s]} falls!`, true); }
    // mechs at that dock lose the dock (nothing else)
    if (!(m.boss && m.kind === 'iron')) return hurtMon(st, m, 1, { city: true });
    return false;
  }
  // one step outward (or rampage on the coast). Returns 'stop' when the bug's move ends (it hit something).
  function stepOut(st, m, moves) {
    const from = pt(m.s, m.r), d = def(m);
    if (m.r < 3) { m.r++; moves.push({ mon: m.id, from, to: pt(m.s, m.r) }); return 'ok'; }
    if (m.r === 3) {
      if (st.walls[m.s] && !d.fly) { moves.push({ mon: m.id, from, to: from, bump: true }); wallHit(st, m); return 'stop'; }
      m.r = 4; moves.push({ mon: m.id, from, to: pt(m.s, 4), over: !!(st.walls[m.s] && d.fly) });
      if (st.cities[m.s]) { cityHit(st, m); return 'stop'; }
      return 'ok';
    }
    // the coast: rampage clockwise
    m.s = (m.s + 1) % NS; moves.push({ mon: m.id, from, to: pt(m.s, 4) });
    if (st.cities[m.s]) { cityHit(st, m); return 'stop'; }
    return 'ok';
  }
  // one step toward a target space (escort)
  function stepToward(st, m, q, moves) {
    const from = pt(m.s, m.r);
    if (m.r !== q.r) m.r += m.r < q.r ? 1 : -1;
    else if (m.s !== q.s) { const fw = (q.s - m.s + NS) % NS; m.s = (m.s + (fw <= NS / 2 ? 1 : NS - 1)) % NS; }
    if (m.r === 4 && from.r === 3) { m.r = 3; return; } // escorts never cross the wall onto the coast
    moves.push({ mon: m.id, from, to: pt(m.s, m.r) });
  }
  function escortTarget(st, m) {
    const bs = bossesUp(st); if (!bs.length || bs.some(b => BOSS[b.kind].rampage)) return null;
    let b = bs[0], bd = 99; for (const x of bs) { const d = dist(m, x); if (d < bd) { bd = d; b = x; } }
    // intercept a mech that has come close to the boss
    const near = st.mechs.filter(mc => working(mc) && dist(mc, b) <= 1 && mc.r < 4).sort((x, y) => dist(m, x) - dist(m, y))[0];
    return near ? pt(near.s, near.r) : pt(b.s, b.r);
  }
  /* the Hive move. which: 'all' (the turn's move), or a filter for events: { col } or { mon } */
  function advance(st, which, filt) {
    const moves = [], hits = [];
    let list = st.mons.slice();
    if (filt && filt.col != null) list = list.filter(m => colOf(m.s) === filt.col);
    if (filt && filt.mon != null) list = list.filter(m => m.id === filt.mon);
    list.sort((a, b) => b.r - a.r);
    // the hits the moves cause are held back and played after the group move
    const outer = !st._buf; if (outer) st._buf = [];
    const rampage = bossesUp(st).some(b => BOSS[b.kind].rampage);
    for (const m of list) {
      if (!st.mons.includes(m)) continue;
      const d = def(m);
      if (which === 'all' && m.frozen) { m.frozen = 0; continue; }
      if (which === 'all' && m.curled === false && d.curl) m.curled = true;
      const mechsHere = mechAt(st, m.s, m.r);
      // bombers blow up on a mech next to them or with them
      if (d.bomb && !m.boss && which === 'all') {
        const near = st.mechs.filter(mc => working(mc) && dist(mc, m) <= 1);
        if (near.length) { const at = near.find(mc => mc.s === m.s && mc.r === m.r) || near[0]; const hitList = mechAt(st, at.s, at.r); fx(st, 'boom', { s: at.s, r: at.r, mon: m.id, from: pt(m.s, m.r) }); for (const mc of hitList) damageMech(st, mc, m.claw + (st.hive.evo.includes('venom') ? 1 : 0), 'blister'); kill(st, m, {}); continue; }
      }
      // shooters: a mech within one space gets spat on; from the Shelf they spit the wall down
      if (d.spit && which === 'all') {
        const tgt = st.mechs.filter(mc => working(mc) && dist(mc, m) === 1)[0];
        if (tgt && !m.boss) { fx(st, 'spit', { mon: m.id, mech: tgt.id }); damageMech(st, tgt, 1 + (st.hive.evo.includes('venom') ? 1 : 0), 'spit'); continue; }
        if (m.r === 2 && st.walls[m.s] && !mechsHere.length) { fx(st, 'spit', { mon: m.id, s: m.s }); if (st.fort[m.s]) { st.fort[m.s] = 0; fx(st, 'wall', { s: m.s, foam: true, mon: m.id }); } else { st.walls[m.s] = 0; st.stats.wallLost++; fx(st, 'wall', { s: m.s, up: false, mon: m.id, spit: true }); log(st, `${bugName(m)} spits down the wall at ${CITY[m.s]}.`); } continue; }
      }
      // blocked: claws the mech instead of moving
      if (mechsHere.length && !d.fly) {
        const mc = mechsHere.slice().sort((a, b) => b.armor - a.armor)[0];
        const c = m.claw + (st.hive.evo.includes('venom') ? 1 : 0);
        fx(st, 'claw', { mon: m.id, mech: mc.id, dmg: c });
        damageMech(st, mc, c, 'claw'); if (m.boss) gainXP(st, mc, 1);
        continue;
      }
      // escorts guard their boss (unless the Swarm Queen sends them at the cities)
      if (!m.boss && which === 'all' && m.r <= 3) {
        const q = escortTarget(st, m);
        if (q) { if (m.s !== q.s || m.r !== q.r) stepToward(st, m, q, moves); continue; }
      }
      let n = which === 'all' ? d.speed : 1;
      if (which === 'all' && m.kind === 'crawler' && st.hive.evo.includes('swift')) n = 2;
      if (which === 'all' && rampage && !m.boss) n = Math.max(n, 2);
      for (let k = 0; k < n; k++) { if (!st.mons.includes(m)) break; if (stepOut(st, m, moves) === 'stop') break; }
    }
    if (outer) {
      const tail = st._buf; delete st._buf;
      if (moves.length) fx(st, 'advance', { moves, why: which === 'all' ? 'turn' : filt && filt.col != null ? 'surge' : 'event' });
      for (const f of tail) fx(st, f.kind, f);
    } else if (moves.length) st._buf.unshift({ kind: 'advance', moves, why: 'event' });
    over(st);
  }
  function over(st) {
    if (st.phase === 'over') return true;
    if (!st.cities.some(Boolean)) { st.phase = 'over'; st.winner = 'hive'; st.why = 'cities'; log(st, 'The last city falls. The Hive owns the coast.', true); fx(st, 'over', { winner: 'hive', why: 'cities' }); return true; }
    if (st.mother.phase >= 4) { st.phase = 'over'; st.winner = 'def'; st.why = 'mother'; log(st, 'Nhal-Varu is dead. The rift seals!', true); fx(st, 'over', { winner: 'def', why: 'mother' }); return true; }
    return false;
  }

  // ---------- spawning ----------
  function spawnBug(st, kind, s, r, by) {
    const m = addMon(st, kind, false, s, r); fx(st, 'spawn', { mon: m.id, bug: kind, s, r, by, hp: m.hp, max: m.max }); return m;
  }
  function bossUp(st, key, s) {
    const power = bossPower(st), d = BOSS[key];
    const b = addMon(st, key, true, s, 0, { power });
    b.hp += power; b.max += power; if (power >= 2) b.claw++;
    fx(st, 'boss', { mon: b.id, bug: key, s, power, hp: b.hp, max: b.max, claw: b.claw });
    log(st, `${d.name} rises from the rift${power ? ` (+${power} power from ${smallUp(st).length} bugs up)` : ''}!`, true);
    for (const ds of [-1, 1]) spawnBug(st, 'crawler', (s + ds + NS) % NS, 0, 'escort');
    if (key === 'tide') advance(st, 'event');
    return b;
  }

  // ---------- the Mother and raids ----------
  function motherParts(st, forCard) {
    const M = st.mother, out = [];
    if (M.phase === 1) M.wp.forEach((w, i) => { if (w.hp > 0) out.push('wp' + i); });
    else if (M.phase === 2) out.push(M.guards > 0 ? 'guard' : 'heart');
    else if (M.phase === 3) out.push('core');
    return out;
  }
  function hitMother(st, part, dmg, o) {
    // o: { strip, through, mech, pid }. Damage past a broken part carries on to the next part of the same phase.
    const M = st.mother, ph = M.phase; let dealt = 0, d = dmg;
    const one = (pt0) => {
      if (pt0.startsWith('wp')) {
        const w = M.wp[+pt0[2]];
        if (o.strip && w.plates) { fx(st, 'plates', { part: pt0, n: w.plates }); w.plates = 0; }
        if (!o.through) { const p = Math.min(w.plates, d); if (p) { w.plates -= p; d -= p; dealt += p; fx(st, 'plates', { part: pt0, n: p }); } }
        const h = Math.min(w.hp, d); w.hp -= h; d -= h; dealt += h; if (h) fx(st, 'mhit', { part: pt0, dmg: h, mech: o.mech, left: w.hp });
      } else if (pt0 === 'guard') { const k = Math.min(M.guards, d); M.guards -= k; d -= k; dealt += k; if (k) fx(st, 'guards', { n: -k, mech: o.mech }); }
      else if (pt0 === 'heart') { const h = Math.min(M.heart, d); M.heart -= h; d -= h; dealt += h; if (h) fx(st, 'mhit', { part: pt0, dmg: h, mech: o.mech, left: M.heart }); }
      else if (pt0 === 'core') { const h = Math.min(M.core, d); M.core -= h; d -= h; dealt += h; if (h) fx(st, 'mhit', { part: pt0, dmg: h, mech: o.mech, left: M.core }); }
    };
    one(part);
    for (let guard = 0; d > 0 && guard < 6 && M.phase === ph; guard++) {
      const next = motherParts(st)[0]; if (!next) break;
      if (ph === 1 && M.wp.every(w => w.hp <= 0)) break;
      one(next);
    }
    if (dealt) st.stats.motherDmg += dealt;
    if (o.mech != null && dealt) gainXP(st, st.mechs[o.mech], dealt);
    if (M.phase === 1 && M.wp.every(w => w.hp <= 0)) { M.phase = 2; M.guards = MOTHER.guards; motherPhase(st); }
    else if (M.phase === 2 && M.heart <= 0) { M.phase = 3; M.guards = 0; motherPhase(st); }
    else if (M.phase === 3 && M.core <= 0) { M.phase = 4; fx(st, 'mdead', {}); if (st.raid) { const mc = st.mechs[st.raid.mech]; mc.diving = false; mc.s = st.raid.from.s; mc.r = st.raid.from.r; } st.raid = null; over(st); }
    return dealt;
  }
  function motherPhase(st) {
    const M = st.mother;
    log(st, M.phase === 2 ? 'Her claws are broken. Nhal-Varu opens her brood heart!' : 'Her heart bursts. Nhal-Varu\'s core burns: she is furious!', true);
    fx(st, 'mphase', { phase: M.phase });
    offerEvo(st);
    for (let i = 0; i < 2; i++) spawnBug(st, 'crawler', ri(st, NS), 0, 'mother');
  }
  function raidCardOK(st, c, part) {
    if (!c) return false;
    if (c.k === 'dock' || c.k === 'plasma' || c.k === 'charge' || c.k === 'grapple' || c.k === 'jets') return true;
    if (c.k === 'wing') return !part.startsWith('wp') || +part[2] === c.col;
    if (c.k === 'hit') return part.startsWith('wp') ? +part[2] === c.col : part !== 'core';
    return false;
  }
  function raidShotOptions(st, pid) {
    // each raid round the diver strikes a part of the Mother, and may add one card to the shot
    const out = [], parts = motherParts(st), hand = st.hands[pid] || [], seen = new Set();
    for (const part of parts) {
      out.push({ t: 'shot', part });
      for (const id of hand) { const c = DCARDS[id], sig = c.k + (c.ring || '') + c.col + part; if (seen.has(sig) || !raidCardOK(st, c, part)) continue; seen.add(sig); out.push({ t: 'shot', part, card: id }); }
    }
    return out;
  }
  function startRaid(st, mc) {
    mc.diving = true; const from = pt(mc.s, mc.r);
    st.raid = { mech: mc.id, round: 1, way: 0, def: null, from, shots: [], pid: st.turn.pid };
    st.stats.raids++; st.raids++; st.breach--;
    fx(st, 'dive', { mech: mc.id, s: mc.s, r: mc.r });
    log(st, `${MECHS[mc.id].name} dives into the rift!`, true);
    st.turn.step = 'raidHive';
  }
  function resolveShot(st, pid, a) {
    const R = st.raid, mc = st.mechs[R.mech], M = st.mother, D = R.def;
    const fury = M.phase >= 3 ? 1 : 0;
    fx(st, 'rdef', { def: D, round: R.round });
    let evade = false;
    // Harden lands before the shot
    if (D === 'harden') {
      if (M.phase === 1) { const w = a.part && a.part.startsWith('wp') ? M.wp[+a.part[2]] : M.wp.find(x => x.hp > 0); if (w && w.hp > 0 && w.plates < MOTHER.plates + 1) { w.plates++; fx(st, 'regrow', { part: 'wp' + M.wp.indexOf(w) }); } }
      else if (M.phase === 2) { M.heart = Math.min(MOTHER.heart, M.heart + 1); fx(st, 'regrow', { part: 'heart' }); }
      else { M.core = Math.min(MOTHER.core, M.core + 1); fx(st, 'regrow', { part: 'core' }); }
    }
    // the shot: a point-blank strike, plus the card's effect
    const c = a.card != null ? DCARDS[a.card] : null;
    if (c) { discardCard(st, pid, a.card); fx(st, 'card', { pid, card: a.card, raid: true, part: a.part, mech: mc.id }); }
    let part = a.part;
    if (!motherParts(st).includes(part)) part = motherParts(st)[0];
    const k = c ? c.k : 'strike';
    if (k === 'grapple' && part.startsWith('wp')) hitMother(st, part, 0, { mech: mc.id, strip: true });
    let d = punch(mc) + 1;
    if (k === 'charge') d += 1; else if (k === 'grapple') d += part.startsWith('wp') ? 0 : 1;
    else if (k === 'plasma') d += (mc.id === 2 ? 3 : 2) + (mc.gear.includes('core') ? 2 : 0);
    else if (k === 'hit') d += 1;
    if (k === 'jets') evade = true;
    if (k === 'dock') { const b = mc.armor; mc.armor = Math.min(maxArmor(mc), mc.armor + 2); fx(st, 'repair', { mech: mc.id, n: mc.armor - b, how: 'card' }); }
    fx(st, k === 'plasma' ? 'blast' : 'strike', { mech: mc.id, part, how: k });
    if (k === 'wing') { hitMother(st, part, 2, { through: true, guards: 2, pid }); part = motherParts(st)[0]; }
    if (part) hitMother(st, part, d, { mech: mc.id, guards: d });
    if (st.phase === 'over' || !st.raid) { if (st.phase !== 'over') { /* mother dead */ } return; }
    // the defence lands
    if (D === 'claw' && !evade) { const d = 2 + fury + (st.hive.evo.includes('venom') ? 1 : 0); fx(st, 'mclaw', { mech: mc.id, dmg: d }); damageMech(st, mc, d, 'mother'); }
    else if (D === 'claw' && evade) fx(st, 'evade', { mech: mc.id });
    else if (D === 'brood') { if (M.phase === 1) { fx(st, 'nip', { mech: mc.id, dmg: 1 + fury }); damageMech(st, mc, 1 + fury, 'brood'); } else { M.guards += 2 + fury; fx(st, 'guards', { n: 2 + fury }); } }
    R.way += D === 'seal' ? 3 + fury : 1;
    st.stats.raidRounds++;
    if (D === 'seal') fx(st, 'seal', { way: R.way });
    R.shots.push({ def: D, card: a.card != null ? c.k : 'strike', part });
    R.def = null;
    if (mc.down) { haulUp(st, mc, true); return; }
    if (R.round >= RAID_MAX) { rise(st, pid); return; }
    st.turn.side = 'def'; st.turn.pid = R.pid;
    st.turn.step = 'raidGo';
  }
  function rise(st, pid) {
    const R = st.raid, mc = st.mechs[R.mech];
    if (R.way >= 4) { const d = (R.way - 3) * 2; fx(st, 'squeeze', { mech: mc.id, dmg: d }); damageMech(st, mc, d, 'way'); if (mc.down) { haulUp(st, mc, true); return; } }
    haulUp(st, mc, false);
  }
  function haulUp(st, mc, trapped) {
    const R = st.raid; mc.diving = false; mc.raids++;
    if (trapped) {
      const w = st.mother.phase === 1 ? st.mother.wp.find(x => x.hp > 0 && x.plates < MOTHER.plates) : null; if (w) w.plates++;
      mc.s = R.from.s; mc.r = R.from.r; towHome(st, mc);
      log(st, `${MECHS[mc.id].name} is dragged out of the hive on its tether, wrecked.`, true);
      fx(st, 'haul', { mech: mc.id, trapped: true });
    } else {
      mc.s = R.from.s; mc.r = R.from.r; gainXP(st, mc, 3);
      log(st, `${MECHS[mc.id].name} shoots back up out of the rift.`, true);
      fx(st, 'rise', { mech: mc.id, s: mc.s, r: mc.r });
    }
    st.raidLog.push({ mech: mc.id, rounds: R.round, shots: R.shots, trapped });
    st.raid = null; st.hive.ret++;
    fx(st, 'retaliate', { n: st.hive.ret });
    st.turn.side = 'def'; st.turn.pid = R.pid; st.turn.step = 'act';
  }
  function canDive(st, mc) {
    if (!working(mc) || mc.armor < 2 || mc.r > 1 || st.raid || st.mother.phase >= 4 || !(st.breach > 0)) return false;
    return !st.mons.some(m => m.s === mc.s && m.r === mc.r);
  }

  // ---------- defender actions ----------
  const SURF = m => m.r >= 0;
  function hitTargets(st, c) {
    const out = [];
    for (const m of st.mons) {
      if (m.r === 0) continue;
      if (m.boss && escorted(st, m)) continue;
      if (c.k === 'hit' && colOf(m.s) === c.col && (m.r === c.ring || m.r === 4)) out.push(m);
      if (c.k === 'wing' && colOf(m.s) === c.col) out.push(m);
    }
    return out;
  }
  function mechTargets(st, mc, range, inSpaceOK) {
    return st.mons.filter(m => { const d = dist(mc, m); return d <= range && (inSpaceOK || d > 0) && !(m.boss && escorted(st, m) && d > 0); });
  }
  function legal(st, pid) {
    const out = [];
    if (st.phase !== 'play') return out;
    const T = st.turn, p = st.players[pid]; if (!p) return out;
    if (T.step === 'offer') { if (st.offer && st.offer.to === pid) out.push({ t: 'reply', yes: true }, { t: 'reply', yes: false }); return out; }
    if (T.pid !== pid) return out;
    if (T.side === 'def') {
      if (T.step === 'level') { const L = st.pendingLevel[0]; for (const g of L.offer) out.push({ t: 'gear', mech: L.mech, gear: g }); return out; }
      if (T.step === 'raidGo') { out.push({ t: 'stay' }, { t: 'rise' }); return out; }
      if (T.step === 'raid') { out.push(...raidShotOptions(st, pid)); out.push({ t: 'rise' }); return out; }
      if (T.step !== 'act') return out;
      const hand = st.hands[pid];
      if (!st.used.discard) for (const id of hand) out.push({ t: 'discard', card: id });
      if (!st.used.trade) for (const q of defenders(st)) if (q.id !== pid) for (const g of hand) for (const tk of st.hands[q.id]) out.push({ t: 'trade', to: q.id, give: g, take: tk });
      const seen = new Set();
      for (const id of hand) {
        const c = DCARDS[id]; const sig = c.k + ':' + (c.ring || 0) + ':' + (c.col != null ? c.col : '');
        if (seen.has(sig)) continue; seen.add(sig); // identical cards give identical options; offer the first
        cardOptions(st, pid, id, out);
      }
      pilotOptions(st, out);
      out.push({ t: 'end' });
      return out;
    }
    // the Hive
    const H = st.hive;
    if (T.step === 'evolve') { for (const e of H.offer) out.push({ t: 'evolve', evo: e }); return out; }
    if (T.step === 'raidHive') { for (const d of Object.keys(DEFENCES)) out.push({ t: 'defend', d }); return out; }
    if (T.step !== 'hive') return out;
    const room = s => (H.perSector[s] || 0) < 2;
    const spawnRings = H.evo.includes('burrow') ? [0, 1] : [0];
    if (H.incoming.length && H.incoming[0].due <= H.turns) { for (let s = 0; s < NS; s++) out.push({ t: 'boss', sector: s }); return out; }
    const lim = quota(st) + H.extra;
    if (H.played < lim) {
      const seenB = new Set();
      for (const id of H.hand) {
        const c = st.hc[id];
        if (c.k === 'bug') { if (seenB.has(c.bug)) continue; seenB.add(c.bug); for (let s = 0; s < NS; s++) if (room(s)) for (const r of spawnRings) out.push(r ? { t: 'spawn', card: id, sector: s, ring: r } : { t: 'spawn', card: id, sector: s }); }
        else if (c.k === 'ev') {
          if (seenB.has('ev:' + c.ev)) continue; seenB.add('ev:' + c.ev);
          const E = EVENTS[c.ev];
          if (E.mon) for (const m of st.mons) out.push({ t: 'event', card: id, mon: m.id });
          else if (E.wall) { for (let s = 0; s < NS; s++) if (st.walls[s]) out.push({ t: 'event', card: id, sector: s }); }
          else if (E.sector) { for (let s = 0; s < NS; s++) out.push({ t: 'event', card: id, sector: s }); }
          else out.push({ t: 'event', card: id });
        }
      }
    }
    if (H.ret > 0) for (let s = 0; s < NS; s++) out.push({ t: 'retaliate', sector: s });
    if (H.played >= lim || !H.hand.length) out.push({ t: 'hiveEnd' });
    // if nothing can be played (hand all events with no targets), let it end
    if (!out.some(a => a.t === 'hiveEnd') && !out.some(a => a.t === 'spawn' || a.t === 'event')) out.push({ t: 'hiveEnd' });
    return out;
  }
  function cardOptions(st, pid, id, out) {
    const c = DCARDS[id];
    const P = o => out.push(Object.assign({ t: 'play', card: id }, o));
    switch (c.k) {
      case 'hit': case 'wing': for (const m of hitTargets(st, c)) P({ mon: m.id }); break;
      case 'flak': for (let col = 0; col < 3; col++) if (st.mons.some(m => colOf(m.s) === col && def(m).fly)) P({ col }); break;
      case 'rebuild': for (let s = 0; s < NS; s++) if (!st.walls[s]) P({ sector: s }); break;
      case 'foam': for (let s = 0; s < NS; s++) if (st.walls[s] && !st.fort[s]) P({ sector: s }); break;
      case 'lance': for (const m of st.mons) if (!(m.boss && escorted(st, m))) P({ mon: m.id }); break;
      case 'freeze': for (const m of st.mons) if (!m.frozen && !(m.boss && m.kind === 'tide')) P({ mon: m.id }); break;
      case 'repel': for (const m of st.mons) if (!m.boss && m.r >= 1) P({ mon: m.id }); break;
      case 'sonar': if (!st.sonar) P({}); break;
      case 'resupply': P({}); break;
      case 'charge': for (const mc of st.mechs) if (working(mc)) { const reach = 2 + (mc.id === 1 ? 1 : 0); for (const m of st.mons) if (dist(mc, m) <= reach && !(m.boss && escorted(st, m) && dist(mc, m) > 0)) P({ mech: mc.id, mon: m.id }); } break;
      case 'grapple': for (const mc of st.mechs) if (working(mc)) for (const m of mechTargets(st, mc, mc.gear.includes('cable') ? 1 : 0, true)) P({ mech: mc.id, mon: m.id }); break;
      case 'plasma': for (const mc of st.mechs) if (working(mc)) for (const m of st.mons) { const d = dist(mc, m); if (d <= (mc.id === 2 ? 2 : 1) && !(m.boss && escorted(st, m))) P({ mech: mc.id, mon: m.id }); } break;
      case 'jets': for (const mc of st.mechs) if (working(mc)) for (const q of spacesWithin(st, mc, 3 + (mc.id === 1 ? 1 : 0) + (mc.gear.includes('thrust') ? 1 : 0))) P({ mech: mc.id, to: q }); break;
      case 'tow': for (const mc of st.mechs) if (working(mc) && mc.r >= 3) for (const s of [mc.s, (mc.s + 1) % NS, (mc.s + NS - 1) % NS]) if (!st.walls[s]) P({ mech: mc.id, sector: s }); break;
      case 'dock': for (const mc of st.mechs) if (!mc.diving && mc.armor < maxArmor(mc)) P({ mech: mc.id }); break;
    }
  }
  function pilotOptions(st, out) {
    for (const mc of st.mechs) {
      if (!working(mc) || st.used['m' + mc.id]) continue;
      for (const q of spacesWithin(st, mc, stepOf(mc))) out.push({ t: 'pilot', mech: mc.id, kind: 'move', to: q });
      for (const m of mechTargets(st, mc, mc.gear.includes('cable') ? 1 : 0, true)) out.push({ t: 'pilot', mech: mc.id, kind: 'brawl', mon: m.id });
      if (mc.gear.includes('pods')) { const ts = st.mons.filter(m => dist(mc, m) <= 2 && !(m.boss && escorted(st, m))); for (let i = 0; i < ts.length; i++) { out.push({ t: 'pilot', mech: mc.id, kind: 'missiles', mons: [ts[i].id] }); for (let j = i + 1; j < ts.length; j++) out.push({ t: 'pilot', mech: mc.id, kind: 'missiles', mons: [ts[i].id, ts[j].id] }); } }
      if (canDive(st, mc)) out.push({ t: 'pilot', mech: mc.id, kind: 'dive' });
    }
  }
  const KEYS = ['t', 'card', 'mon', 'mech', 'kind', 'to', 'sector', 'ring', 'col', 'give', 'take', 'yes', 'gear', 'evo', 'd', 'part', 'mons'];
  const keyOf = a => KEYS.map(k => a[k] === undefined ? '' : JSON.stringify(a[k])).join('|');
  // a card with an identical twin in hand is offered once in legal(); accept either copy
  function canon(st, pid, a) {
    if ((a.t === 'play' || a.t === 'shot' || a.t === 'discard') && a.card != null && st.hands[pid]) {
      const c = DCARDS[a.card]; if (!c || !st.hands[pid].includes(a.card)) return a;
      if (a.t === 'discard') return a;
      const first = st.hands[pid].find(id => { const d = DCARDS[id]; return d.k === c.k && (d.ring || 0) === (c.ring || 0) && d.col === c.col; });
      return Object.assign({}, a, { card: first });
    }
    if ((a.t === 'spawn' || a.t === 'event') && a.card != null && st.hive && st.hive.hand.includes(a.card)) {
      const c = st.hc[a.card]; const first = st.hive.hand.find(id => { const d = st.hc[id]; return d.k === c.k && d.bug === c.bug && d.ev === c.ev; });
      return Object.assign({}, a, { card: first });
    }
    return a;
  }
  function check(st, pid, a) {
    if (!a || typeof a !== 'object') return 'No action.';
    if (st.phase !== 'play') return 'The game is over.';
    const want = keyOf(canon(st, pid, a));
    if (a.t === 'trade' || a.t === 'discard') { if (legal(st, pid).some(x => keyOf(x) === keyOf(a))) return null; }
    if (legal(st, pid).some(x => keyOf(x) === want)) return null;
    if (actor(st) !== pid) return 'It isn\'t your turn.';
    return 'That can\'t be done right now.';
  }
  function actor(st) {
    if (st.phase !== 'play') return -1;
    if (st.turn.step === 'offer') return st.offer.to;
    return st.turn.pid;
  }
  function discardCard(st, pid, id) { const h = st.hands[pid], i = h.indexOf(id); if (i >= 0) h.splice(i, 1); st.discard.push(id); }

  function apply(st0, pid, a0) {
    const st = clone(st0); const a = canon(st, pid, a0);
    st.v++;
    const T = st.turn, p = st.players[pid];
    switch (a.t) {
      case 'reply': {
        const O = st.offer; st.offer = null; st.turn.step = 'act'; st.turn.pid = O.from;
        if (a.yes) doTrade(st, O); else { fx(st, 'tradeNo', { from: O.from, to: O.to }); log(st, `${st.players[O.to].name} keeps their cards.`); }
        break;
      }
      case 'gear': {
        const L = st.pendingLevel.shift(), mc = st.mechs[L.mech];
        mc.gear.push(a.gear); if (a.gear === 'plate') mc.armor += 2;
        fx(st, 'gear', { mech: mc.id, gear: a.gear, pid }); log(st, `${MECHS[mc.id].name} gets ${GEAR[a.gear].name}.`);
        if (!st.pendingLevel.length) st.turn.step = 'act';
        break;
      }
      case 'discard': discardCard(st, pid, a.card); st.used.discard = true; fx(st, 'discard', { pid, card: a.card }); draw(st, pid, 1); break;
      case 'trade': {
        st.used.trade = true; const O = { from: pid, to: a.to, give: a.give, take: a.take };
        if (st.players[a.to].bot) doTrade(st, O);
        else { st.offer = O; st.turn.step = 'offer'; fx(st, 'tradeAsk', O); }
        break;
      }
      case 'play': playCard(st, pid, a); break;
      case 'pilot': pilot(st, pid, a); break;
      case 'end': {
        fx(st, 'endTurn', { pid });
        startHiveTurn(st);
        break;
      }
      case 'stay': st.raid.round++; st.turn.step = 'raidHive'; st.turn.side = 'hive'; st.turn.pid = hivePlayer(st).id; fx(st, 'stay', { mech: st.raid.mech, round: st.raid.round }); break;
      case 'rise': rise(st, pid); break;
      case 'shot': resolveShot(st, pid, a); break;
      // ---- the Hive
      case 'evolve': {
        const H = st.hive; H.evo.push(a.evo); H.offer = null; fx(st, 'evolve', { evo: a.evo }); log(st, `The Hive evolves: ${EVO[a.evo].name}.`, true);
        if (H.queued) { H.queued--; offerEvo(st); }
        if (!H.offer) st.turn.step = 'hive';
        break;
      }
      case 'defend': {
        st.raid.def = a.d; fx(st, 'defended', {}); // the choice stays secret until the shot
        st.turn.side = 'def'; st.turn.step = 'raid'; st.turn.pid = st.raid.pid;
        if (st.hive.offer) { /* evolve later */ }
        break;
      }
      case 'boss': {
        const H = st.hive, id = H.incoming.shift().id, c = st.hc[id];
        bossUp(st, c.boss, a.sector);
        if (c.k === 'twin') bossUp(st, c.boss2, (a.sector + 3) % NS);
        H.disc.push(id);
        H.cat = Math.min(8, H.cat + 1); // each boss raises the category
        H.played++;
        break;
      }
      case 'spawn': {
        const H = st.hive, c = st.hc[a.card]; H.hand.splice(H.hand.indexOf(a.card), 1); H.disc.push(a.card);
        fx(st, 'hcard', { card: a.card, sector: a.sector });
        spawnBug(st, c.bug, a.sector, a.ring || 0, 'card');
        H.perSector[a.sector] = (H.perSector[a.sector] || 0) + 1; H.played++;
        break;
      }
      case 'event': {
        const H = st.hive, c = st.hc[a.card], E = c.ev; H.hand.splice(H.hand.indexOf(a.card), 1); H.disc.push(a.card); H.played++;
        fx(st, 'hcard', { card: a.card, ev: E, sector: a.sector, mon: a.mon }); log(st, `Hive: ${EVENTS[E].name}. ${EVENTS[E].text}`);
        if (E === 'tremor') advance(st, 'event');
        else if (E.startsWith('surge')) advance(st, 'event', { col: +E[5] });
        else if (E === 'molt') { for (const m of st.mons) if (m.hp < m.max) m.hp++; fx(st, 'heal', { all: true }); }
        else if (E === 'harden') { const m = st.mons.find(x => x.id === a.mon); m.max++; m.hp++; fx(st, 'heal', { mon: m.id, harden: true }); }
        else if (E === 'frenzy') advance(st, 'event', { mon: a.mon });
        else if (E === 'quake') { st.walls[a.sector] = 0; st.fort[a.sector] = 0; st.stats.wallLost++; fx(st, 'wall', { s: a.sector, up: false, quake: true }); }
        else if (E === 'burst') { for (let i = 0; i < 2; i++) spawnBug(st, 'crawler', a.sector, 0, 'burst'); }
        break;
      }
      case 'retaliate': {
        const H = st.hive; H.ret--; fx(st, 'retal', { sector: a.sector }); log(st, `The Hive retaliates: a swarm erupts in the ${COLS[colOf(a.sector)].toLowerCase()} Deep.`, true);
        for (let i = 0; i < 3; i++) spawnBug(st, 'crawler', a.sector, 0, 'retaliate');
        break;
      }
      case 'hiveEnd': endHiveTurn(st); break;
    }
    if (st.phase === 'play' && st.turn.side === 'def' && st.turn.step === 'act' && st.pendingLevel.length) st.turn.step = 'level';
    over(st);
    return st;
  }
  function doTrade(st, O) {
    const a = st.hands[O.from], b = st.hands[O.to];
    a.splice(a.indexOf(O.give), 1); b.splice(b.indexOf(O.take), 1); a.push(O.take); b.push(O.give);
    fx(st, 'trade', O); log(st, `${st.players[O.from].name} and ${st.players[O.to].name} trade a card.`);
  }
  function playCard(st, pid, a) {
    const c = DCARDS[a.card]; discardCard(st, pid, a.card);
    const m = a.mon != null ? st.mons.find(x => x.id === a.mon) : null, mc = a.mech != null ? st.mechs[a.mech] : null;
    fx(st, 'card', { pid, card: a.card, mon: a.mon, mech: a.mech, sector: a.sector, to: a.to, col: a.col });
    const by = { pid, card: true };
    switch (c.k) {
      case 'hit': { if (st.sonar) { st.sonar = false; hurtMon(st, m, m.boss ? 2 : m.hp, Object.assign({ sonar: true }, by)); } else hurtMon(st, m, 1, by); break; }
      case 'wing': hurtMon(st, m, st.sonar && !m.boss ? m.hp : 2, by); st.sonar = false; break;
      case 'flak': for (const x of st.mons.slice()) if (colOf(x.s) === a.col && def(x).fly) hurtMon(st, x, 1, by); break;
      case 'rebuild': st.walls[a.sector] = 1; fx(st, 'wall', { s: a.sector, up: true }); log(st, `The wall at ${CITY[a.sector]} is rebuilt.`); break;
      case 'foam': st.fort[a.sector] = 1; fx(st, 'fort', { s: a.sector }); break;
      case 'lance': fx(st, 'lance', { mon: m.id }); hurtMon(st, m, m.boss ? 3 : m.hp, { pid }); break;
      case 'freeze': m.frozen = 1; fx(st, 'freeze', { mon: m.id }); break;
      case 'repel': { const from = pt(m.s, m.r); m.r = 0; fx(st, 'advance', { moves: [{ mon: m.id, from, to: pt(m.s, 0) }], why: 'repel' }); break; }
      case 'sonar': st.sonar = true; break;
      case 'resupply': draw(st, pid, 2); break;
      case 'charge': { moveMech(st, mc, pt(m.s, m.r), 'charge'); brawl(st, pid, mc, m, 1); break; }
      case 'grapple': { fx(st, 'grapple', { mech: mc.id, mon: m.id }); if (m.curled) { m.curled = false; fx(st, 'flip', { mon: m.id }); } const killed = hurtMon(st, m, punch(mc), { pid, mech: mc.id, brawl: true }); if (!killed && st.mons.includes(m) && !(m.boss && m.kind === 'tide')) m.frozen = 1; break; }
      case 'plasma': { const d = (mc.id === 2 ? 3 : 2) + (mc.gear.includes('core') ? 2 : 0); fx(st, 'blast', { mech: mc.id, mon: m.id }); hurtMon(st, m, d, { pid, mech: mc.id }); break; }
      case 'jets': moveMech(st, mc, a.to, 'jets'); break;
      case 'tow': st.walls[a.sector] = 1; fx(st, 'wall', { s: a.sector, up: true, mech: mc.id }); log(st, `${MECHS[mc.id].name} tows a wall section into place at ${CITY[a.sector]}.`); break;
      case 'dock': { const b = mc.armor, full = mc.r === 4 && st.cities[mc.s]; mc.armor = full ? maxArmor(mc) : Math.min(maxArmor(mc), mc.armor + 2); fx(st, 'repair', { mech: mc.id, n: mc.armor - b, how: 'card' }); if (mc.down && mc.armor >= 2) { mc.down = false; fx(st, 'up', { mech: mc.id }); } break; }
    }
  }
  function moveMech(st, mc, to, how) {
    const from = pt(mc.s, mc.r); if (from.s === to.s && from.r === to.r) return;
    // the path: rings first, then round the sectors
    const path = [from]; let s = from.s, r = from.r;
    while (r !== to.r) { r += r < to.r ? 1 : -1; path.push(pt(s, r)); }
    while (s !== to.s) { const fw = (to.s - s + NS) % NS; s = (s + (fw <= NS / 2 ? 1 : NS - 1)) % NS; path.push(pt(s, r)); }
    mc.s = to.s; mc.r = to.r;
    fx(st, 'mmove', { mech: mc.id, path, how });
  }
  function brawl(st, pid, mc, m, bonus) {
    if (m.curled) m.curled = false;
    const d = punch(mc) + (bonus || 0);
    fx(st, 'brawl', { mech: mc.id, mon: m.id, dmg: d });
    const killed = hurtMon(st, m, d, { pid, mech: mc.id, brawl: true });
    if (!killed && st.mons.includes(m) && (m.max >= 3 || m.boss)) { fx(st, 'claw', { mon: m.id, mech: mc.id, dmg: m.claw, back: true }); damageMech(st, mc, m.claw, 'back'); }
  }
  function pilot(st, pid, a) {
    const mc = st.mechs[a.mech]; st.used['m' + mc.id] = true;
    if (a.kind !== 'move') fx(st, 'order', { pid, mech: mc.id, order: a.kind, mon: a.mon, mons: a.mons });
    if (a.kind === 'move') moveMech(st, mc, a.to, 'step');
    else if (a.kind === 'brawl') brawl(st, pid, mc, st.mons.find(x => x.id === a.mon), 0);
    else if (a.kind === 'missiles') { fx(st, 'missiles', { mech: mc.id, mons: a.mons }); for (const id of a.mons) { const m = st.mons.find(x => x.id === id); if (m) hurtMon(st, m, def(m).fly ? 2 : 1, { pid, mech: mc.id }); } }
    else if (a.kind === 'dive') { startRaid(st, mc); st.turn.pid = hivePlayer(st).id; st.turn.side = 'hive'; }
  }

  // ---------- what each seat may see ----------
  function view(st, pid) {
    const v = clone(st), p = st.players[pid];
    const hide = a => a.map(() => -1);
    v.deck = hide(v.deck); v.hive.deck = hide(v.hive.deck);
    v.hive.bossPool = hide(v.hive.bossPool);
    if (!p || p.side !== 'hive') { v.hive.hand = hide(v.hive.hand); if (v.hive.offer) v.hive.offer = hide(v.hive.offer); if (v.raid) v.raid.def = v.raid.def ? 'hidden' : null; }
    if (!p || p.side !== 'def') { for (const k in v.hands) v.hands[k] = hide(v.hands[k]); v.pendingLevel = v.pendingLevel.map(L => ({ mech: L.mech, level: L.level, offer: hide(L.offer) })); if (v.offer) v.offer = { from: v.offer.from, to: v.offer.to }; }
    v.rng = 0; v.seed = 0;
    // future cards in the hive card table aren't secret by themselves (only where they are), but unseen boss picks are
    const hiveSeat = p && p.side === 'hive';
    v.hc = v.hc.map((c, i) => (st.hive.deck.includes(i) || (!hiveSeat && st.hive.hand.includes(i)) ? { k: 'hidden', id: i } : c));
    if (!p || p.side !== 'def') v.fxq = v.fxq.map(f => (f.kind === 'trade' || f.kind === 'tradeAsk' ? { seq: f.seq, kind: f.kind, from: f.from, to: f.to } : f.kind === 'draw' ? f : f));
    return v;
  }

  // ---------- read helpers for the UI and bots ----------
  function threatAt(st) { // how much danger each sector is in (public)
    const t = [0, 0, 0, 0, 0, 0];
    for (const m of st.mons) { const w = [0.3, 0.8, 1.6, 3, 5][m.r] * (m.boss ? 2.5 : 1) * (0.6 + 0.4 * m.hp); t[m.s] += w * (st.walls[m.s] ? 1 : 1.8); }
    return t;
  }
  const BL = {
    NS, NR, RING, COLS, colOf, CITY, BUG, BOSS, BOSS_KEYS, EVENTS, DCARDS, CARD_TEXT, cardText, MECHS, GEAR, GEAR_KEYS, EVO, EVO_KEYS, DEFENCES, DIFF, XP_AT, RAID_MAX, MOTHER,
    HIVE_PERSONAS, DEF_PERSONAS, DEF_HAND, TIDES,
    newGame, legal, check, apply, actor, view, keyOf,
    dist, def, isBoss, escorted, bossesUp, smallUp, bossPower, canDive, motherParts, maxArmor, punch, stepOf, quota, handSize, hiveHand, defenders, hivePlayer, curDef, working, threatAt, bugName, monAt, mechAt, where
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BL; else root.BL = BL;
})(typeof window !== 'undefined' ? window : globalThis);
