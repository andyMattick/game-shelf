/* End of Track: the rules. Pure JS (node and browser), plain JSON state, seeded mulberry32 kept in the state, no DOM.
 * Every rule lives here; the UI and the bots only call newGame, legal, check, apply, actor, view and the read helpers.
 * The rules in words are in DESIGN.md ("Build spec"). Money is in thousands of dollars. */
(function (root) {
  'use strict';
  const MAP = (typeof module !== 'undefined' && module.exports) ? require('./map.js') : root.ET_MAP;
  const COLS = MAP.cols, ROWS = MAP.rows, NH = COLS * ROWS;
  const TK = MAP.terrainKeys; // ocean lake plains short sand valley marsh bad hills canyon mtn pass peaks basin alkali salt
  const T = {}; TK.forEach((k, i) => { T[k] = i; });
  const TERRAIN_NAME = { ocean: 'Ocean', lake: 'Lake', plains: 'Tallgrass plains', short: 'Shortgrass plains', sand: 'Sandhills', valley: 'Valley farmland', marsh: 'Marsh', bad: 'Badlands', hills: 'Hills', canyon: 'Canyon', mtn: 'Mountains', pass: 'Mountain pass', peaks: 'High peaks', basin: 'Sagebrush basin', alkali: 'Alkali desert', salt: 'Salt flat' };
  const RIVER_NAME = ['', 'stream', 'river', 'great river'];
  // per-hex arrays from the map
  const H_T = new Uint8Array(NH), H_E = new Int16Array(NH), H_R = new Uint8Array(NH), H_W = new Uint8Array(NH), H_N = new Uint8Array(NH), H_F = new Uint8Array(NH);
  MAP.hex.forEach((h, i) => { H_T[i] = h[0]; H_E[i] = h[1] * 10; H_R[i] = h[2]; H_W[i] = h[3]; H_N[i] = h[4]; H_F[i] = h[5]; });
  const PASS = {}; for (const [i, n] of MAP.passes) PASS[i] = n;
  const CITY_AT = {}; MAP.cities.forEach((c, k) => { CITY_AT[c.hex] = k; });
  const SITE_AT = {}; MAP.sites.forEach((s, k) => { SITE_AT[s.hex] = k; });
  const GOAL = new Set(MAP.goal);
  const NAT = MAP.nations;
  // ---------- hex geometry ----------
  const NB = [[[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]], [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]]];
  const NBR = []; for (let i = 0; i < NH; i++) { const c = i % COLS, r = (i / COLS) | 0, o = []; for (const [dc, dr] of NB[r & 1]) { const cc = c + dc, rr = r + dr; if (cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS) o.push(rr * COLS + cc); } NBR.push(o); }
  const cube = i => { const c = i % COLS, r = (i / COLS) | 0, x = c - (r - (r & 1)) / 2; return [x, r, -x - r]; };
  const dist = (a, b) => { const A = cube(a), B = cube(b); return Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), Math.abs(A[2] - B[2])); };
  const hexXY = i => { const c = i % COLS, r = (i / COLS) | 0; return [MAP.hw * (c + 0.5 + (r & 1 ? 0.5 : 0)), MAP.oy + r * MAP.rh]; };
  const lonLat = i => { const [x, y] = hexXY(i); return [MAP.lon0 + x / MAP.kx, MAP.lat1 - y / MAP.ky]; };
  // nation lands, as sets of hex ids, and the hexes next to them
  const NAT_HEX = NAT.map(() => []); for (let i = 0; i < NH; i++) if (H_N[i]) NAT_HEX[H_N[i] - 1].push(i);
  const NEAR_NAT = NAT.map((_, k) => { const s = new Uint8Array(NH); for (const i of NAT_HEX[k]) { s[i] = 1; for (const j of NBR[i]) s[j] = 1; } return s; });
  const within = (i, r) => { const out = [i]; let edge = [i]; const seen = new Set(out); for (let k = 0; k < r; k++) { const nx = []; for (const a of edge) for (const b of NBR[a]) if (!seen.has(b)) { seen.add(b); out.push(b); nx.push(b); } edge = nx; } return out; };

  // ---------- what the land holds: grade, ground, water, features, regions ----------
  // grade from the relief inside the hex (MAP hex[6], tens of metres): open ground is flat, rolling or broken; hills and
  // the high country have their own terrain
  const H_REL = new Uint16Array(NH); MAP.hex.forEach((h, i) => { H_REL[i] = h[6] || 0; });
  const GRADE_NAME = ['flat', 'rolling', 'broken', 'hills', 'mountain'];
  const OPEN = { plains: 1, short: 1, sand: 1, valley: 1, marsh: 1, bad: 1, basin: 1, alkali: 1, salt: 1 };
  // visible features (everyone's maps show them) and the regions
  const FEAT = {}, FEAT_NAME = {}; (MAP.feat || []).forEach(([i, k, n]) => { FEAT[i] = k; FEAT_NAME[i] = n; });
  const FEATS = {
    coal: { ico: '⚫', name: 'coal seam', text: 'coal at the surface: +1 coal a turn while your track runs on or beside it and your railhead is within 6 hexes' },
    timber: { ico: '🌲', name: 'timber stand', text: 'cut on the spot: the hex needs 1 less timber, and +1 timber and +1 ties a turn once your track reaches it (while your railhead is within 6 hexes)' },
    spring: { ico: '💧', name: 'spring', text: 'good water: this hex and its neighbours need no water hauled in, and +1 water a turn once linked (while your railhead is within 6 hexes)' },
    hot: { ico: '♨️', name: 'hot springs', text: 'the crews bathe: morale +2 at every payday while your railhead is within 2 hexes' },
    fort: { ico: '🏰', name: 'army post', text: 'raids on a railhead within 2 hexes are 10 points less likely' },
    post: { ico: '🏪', name: 'trading post', text: 'trade with the nations from within 2 hexes without giving food' },
    mine: { ico: '⚒️', name: 'mining camp', text: 'ore to haul: look for a freight contract here' },
    mormon: { ico: '🐝', name: 'Mormon settlement', text: 'farms that feed the camp: +2 food a turn once linked (while your railhead is within 6 hexes)' },
    mission: { ico: '⛪', name: 'mission', text: 'morale +1 a round once your track reaches it' },
    butte: { ico: '🗿', name: 'landmark', text: 'excursion parties ride out to see it: +$1k traffic a round once linked' },
    quarry: { ico: '🧱', name: 'quarry', text: 'stone piers: bridges within 3 hexes need 1 less timber' },
    cattle: { ico: '🐂', name: 'cattle pens', text: 'a trailhead for the cattle drives: look for a freight contract here' },
    shore: { ico: '🏞️', name: 'lake shore', text: 'fresh water beside the grade: 1 less water to haul' },
    // hidden: found only by your surveys and scouts
    gold: { ico: '💰', name: 'gold strike', text: 'a strike nobody else knows of: a boomtown pays +$3k traffic a round to the first line to reach it', hidden: true },
    quick: { ico: '🕳️', name: 'quicksand', text: 'a bottomless bed: grading +2, 1 more ties', hidden: true },
    easy: { ico: '✨', name: 'easy grade', text: 'a better line through the hills than the maps show: grading -2, blasting -1, 1 less powder', hidden: true },
    wash: { ico: '🌊', name: 'washout risk', text: 'a flash-flood channel: bridge work +2, 1 more timber, and spring floods can take the bridge out', hidden: true }
  };
  const HIDDEN_KINDS = ['gold', 'quick', 'easy', 'wash'];
  const REG = new Uint8Array(NH); if (MAP.region) for (let i = 0; i < NH; i++) REG[i] = +MAP.region[i] || 0;
  const REGION = {
    1: { k: 'plains', name: 'the Plains', short: 'Plains', text: 'Fast and cheap to grade, but there is no timber: timber costs $1k more a load while your railhead is out here, so every bridge costs more. The plains nations raid lines that cross their buffalo range; prairie fires in summer.' },
    2: { k: 'rockies', name: 'the Rockies', short: 'Rockies', text: 'Slow and costly: cuts, tunnels, and half pace in winter. But coal lies at the surface, and the government pays the big mountain bonds.' },
    3: { k: 'basin', name: 'the Great Basin', short: 'Great Basin', text: 'Easy grades and no water: every hex needs water hauled in (double in summer), and summer dust storms foul the tanks. Springs, rivers and lake shores are worth a detour.' },
    4: { k: 'sierra', name: 'the Sierra Nevada', short: 'Sierra', text: 'Granite, tunnels and deep snow (blizzards half again as likely), but timber is at hand: timber costs $1k less.' },
    5: { k: 'valley', name: 'the California valleys', short: 'California', text: 'Flat farmland: fast and cheap, with timber from the hills.' }
  };
  const regionOf = i => REGION[REG[i]] || null;
  const QUARRY_NEAR = new Uint8Array(NH); for (const i in FEAT) if (FEAT[i] === 'quarry') for (const j of within(+i, 3)) QUARRY_NEAR[j] = 1;
  const SPRING_NEAR = new Uint8Array(NH); for (const i in FEAT) if (FEAT[i] === 'spring') for (const j of within(+i, 1)) SPRING_NEAR[j] = 1;
  const TOWN_SITE = new Set(MAP.townNames.map(t => t[1]));
  const CONTRACTS = MAP.contracts || [];
  const CONTRACT_KIND = { ore: { ico: '⚒️', name: 'ore freight' }, cattle: { ico: '🐂', name: 'cattle freight' }, timber: { ico: '🪵', name: 'tie and lumber freight' }, mail: { ico: '✉️', name: 'U.S. Mail' }, pass: { ico: '🎟️', name: 'passenger trains' } };
  const CONTRACT_AT = {}; CONTRACTS.forEach((c, k) => { CONTRACT_AT[c.hex] = k; });
  // the hidden features of one game: a hash of the seed (it does not use the game's dice, so the dice stay as they were)
  function genHidden(seed) {
    const hs = (a, b) => { let h = (seed | 0) ^ 0x9e3779b9; h = Math.imul(h ^ a, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13) ^ b * 0x27d4eb2f, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const out = {}, taken = new Set(), busy = i => FEAT[i] || CITY_AT[i] != null || SITE_AT[i] != null || GOAL.has(i) || CONTRACT_AT[i] != null;
    const pick = (kind, n, ok, gap) => {
      const c = []; for (let i = 0; i < NH; i++) if (passable(i) && !busy(i) && ok(i)) c.push([hs(i, kind.charCodeAt(0)), i]);
      c.sort((a, b) => a[0] - b[0]); const got = [];
      for (const [, i] of c) { if (got.length >= n) break; if (taken.has(i) || got.some(j => dist(i, j) < gap)) continue; got.push(i); taken.add(i); out[i] = kind; }
    };
    pick('gold', 5, i => ['hills', 'mtn', 'canyon', 'pass'].includes(tkey(i)) && REG[i] >= 2 && REG[i] <= 4, 8);
    pick('easy', 10, i => ['hills', 'mtn', 'pass', 'canyon'].includes(tkey(i)), 4);
    pick('quick', 14, i => (H_R[i] && OPEN[tkey(i)]) || tkey(i) === 'marsh' || tkey(i) === 'sand', 4);
    pick('wash', 12, i => H_R[i] > 0 && tkey(i) !== 'peaks', 4);
    return out;
  }
  function gradeOf(i) { const k = TK[H_T[i]]; if (k === 'mtn' || k === 'pass' || k === 'peaks' || k === 'canyon') return 4; if (k === 'hills') return 3; if (!OPEN[k]) return 0; const r = H_REL[i]; return r >= 22 ? 2 : r >= 12 ? 1 : 0; }

  // ---------- tables ----------
  const GOODS = ['rails', 'ties', 'spikes', 'timber', 'powder', 'coal', 'water', 'food'];
  const GOOD_NAME = { rails: 'rails', ties: 'ties', spikes: 'spikes', timber: 'timber', powder: 'powder', coal: 'coal', water: 'water', food: 'food' };
  const PRICE = { E: { rails: 3, ties: 1, spikes: 1, timber: 2, powder: 2, coal: 1, water: 1, food: 1 }, W: { rails: 4, ties: 1, spikes: 2, timber: 1, powder: 2, coal: 2, water: 1, food: 1 } };
  const GANGS = ['g', 'l', 'b', 'x', 'c', 's', 'u'];
  const GANG = {
    g: { name: 'graders', one: 'grader gang', wage: 1, ico: '⛏️', does: 'grading (G)' }, l: { name: 'track layers', one: 'track-laying gang', wage: 1, ico: '🛤️', does: 'laying (L)' },
    b: { name: 'bridge gangs', one: 'bridge gang', wage: 2, ico: '🌉', does: 'bridges and trestles (B)' }, x: { name: 'blasters', one: 'blasting gang', wage: 2, ico: '🧨', does: 'cuts and tunnels (X)' },
    c: { name: 'cooks', one: 'cook crew', wage: 1, ico: '🍲', does: 'feed 8 gangs well: morale +3' }, s: { name: 'surveyors', one: 'survey party', wage: 1, ico: '🧭', does: 'survey 4 hexes a round (high country 2)' },
    u: { name: 'guards', one: 'guard company', wage: 1, ico: '🛡️', does: 'raid defence, gunfights, the pay car' }
  };
  const WORK = { g: 'G', l: 'L', b: 'B', x: 'X' };
  const ORIGINS = { g: ['Irish', 'Mormon', 'veteran', 'Chinese'], l: ['Irish', 'Chinese', 'freedmen'], b: ['Irish', 'Chinese'], x: ['Chinese', 'Cornish'], c: ['Chinese', 'Irish'], s: ['veteran', 'Army'], u: ['veteran', 'freedmen'] };
  const PAY = [{ name: 'short pay', f: 75, mood: -6 }, { name: 'standard pay', f: 100, mood: 2 }, { name: 'generous pay', f: 125, mood: 6 }];
  const BOND = { plains: 17, short: 17, sand: 17, valley: 17, marsh: 17, basin: 17, alkali: 17, salt: 17, bad: 23, hills: 23, canyon: 23, mtn: 31, pass: 31, peaks: 39 };
  const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'];
  const LINES = {
    E1: { name: 'Council Bluffs & Pacific', short: 'CB&P', dir: 'E', color: '#c23b2e', from: 'Omaha' },
    E2: { name: 'Kaw Valley & Western', short: 'KV&W', dir: 'E', color: '#2f6fb7', from: 'Kansas City' },
    W1: { name: 'Sacramento & Sierra', short: 'S&S', dir: 'W', color: '#d9a21b', from: 'Sacramento' },
    W2: { name: 'Stockton & Eastern', short: 'S&E', dir: 'W', color: '#2e8b57', from: 'Stockton' }
  };
  const DOCTORS = ['Dr. Clara Whitcomb', 'Dr. Ezra Hale', 'Dr. Ruth Ashby', 'Dr. Samuel Kincaid'];
  const FACIL = {
    wood: { name: 'sawmill', build: 10, upkeep: 2, out: { timber: 3, ties: 3 }, ico: '🪚' },
    coal: { name: 'coal mine', build: 8, upkeep: 1, out: { coal: 4 }, ico: '⛏️' },
    iron: { name: 'rolling mill', build: 16, upkeep: 3, out: { rails: 4 }, uses: { coal: 2 }, ico: '🏭' },
    game: { name: "hunters' camp", build: 4, upkeep: 1, out: { food: 6 }, ico: '🦬' }
  };
  const INVEST = {
    church: { name: 'church', cost: 4, ico: '⛪', text: 'morale +1 a round' }, doctor: { name: 'doctor', cost: 5, ico: '⚕️', text: 'no disease in town' },
    tower: { name: 'water tower', cost: 4, ico: '🗼', text: 'no drought; supply trains need 1 less water' }, fort: { name: 'fort', cost: 8, ico: '🏰', text: 'raids on the town fail' },
    depot: { name: 'depot', cost: 6, ico: '🏬', text: '+$2k income for good' }, paper: { name: 'newspaper', cost: 5, ico: '📰', text: 'share price +1, income +1' }
  };
  const INV_KEYS = Object.keys(INVEST);
  const PERSONAS = {
    plunger: { name: 'the Plunger', blurb: 'played the land: bought ahead in secret, ran decoy surveys and skimmed the contracts.' },
    engineer: { name: 'the Engineer', blurb: 'drove the straightest, fastest line and borrowed to do it.' },
    banker: { name: 'the Banker', blurb: 'kept the books tight, paid down debt and bought into rival lines.' },
    builder: { name: 'the Town Builder', blurb: 'planted towns behind the railhead and grew them into hubs.' },
    diplomat: { name: 'the Diplomat', blurb: 'made treaties and traded with the nations, kept a doctor and paid well.' },
    hardcase: { name: 'the Hardcase', blurb: 'forced the line through, called in the cavalry and paid short.' }
  };
  const PERSONA_KEYS = Object.keys(PERSONAS);
  const SPIKE_MULT = 2; // kept for old saves and tests: see SPIKE_PAY
  const SPIKE_PAY = 8; // a winning line's share pays its price plus this at the end; the others' pay nothing
  const CAL_AID = 4; // west lines: California's state and county aid, $4k at each payday through the first half of the game
  const FORECLOSE = 6;
  const BOND2 = 1; // two-player charter: the single line to the Pacific earns $1k more a hex in bonds (it builds twice as far) // paydays at the credit limit with no new track before the bondholders foreclose
  const OMAHA2 = 5; // two players: the Omaha line's road to the coast is longer, so it starts with $5k more (v2: was $10k)
  const STOCKTON4 = 12; // four players: the Stockton line's way over the southern Sierra into empty Nevada is the poorest, so it starts with $12k more
  const COMPLETE = 30; // the government's completion money to each line that finishes (spike or Pacific)
  const FEAT_REACH = 6; // features feed the camp while the railhead is within this many hexes
  const SCOUT_SP = 2, SCOUT_RANGE = 10, SCOUT_R = 2; // a scouting trip: survey points, how far ahead, the radius it maps
  const GENERIC_TOWNS = ['Antelope Springs', 'Sage Flat', 'Lone Tree', 'Cottonwood', 'Willow Creek', 'Red Butte', 'Granite Siding', 'Coyote Wells', 'Cedar Bluff', 'Pine Grove', 'Alkali Station', 'Buffalo Wallow', 'Elk Horn', 'Rattlesnake Siding', 'Bitter Creek', 'Big Sandy', 'Dry Fork', 'Juniper', 'Rock Creek', 'Separation', 'Wolf Point', 'Hat Creek', 'Clear Creek', 'Point Lookout'];
  // v2 (Dec 1, 2026): contracts, town lots, the land's resources and the bots' route choices put more money in reach, so
  // the four-line game starts leaner to keep the razor's edge (set from the sims): $13k less a line
  const START_ADJ = { 2: 0, 4: -13 };
  const LENGTH = { short: { 2: 24, 4: 16, cash: 84, crew: 1.25 }, standard: { 2: 36, 4: 24, cash: 72, crew: 1 }, long: { 2: 44, 4: 30, cash: 72, crew: 1 } };

  // ---------- RNG (mulberry32), stored in state ----------
  function rnd(st) { let t = (st.rng = (st.rng + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const ri = (st, n) => Math.floor(rnd(st) * n);
  const roll = (st, pct) => rnd(st) * 100 < pct;
  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = ri(st, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const clone = o => JSON.parse(JSON.stringify(o));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ---------- terrain and costs ----------
  const tkey = i => TK[H_T[i]];
  const highCountry = i => { const k = tkey(i); return k === 'mtn' || k === 'pass' || k === 'peaks' || k === 'canyon' || H_E[i] >= 1900; };
  const passable = i => H_T[i] > T.lake;
  const desert = i => { const k = tkey(i); return k === 'alkali' || k === 'salt' || k === 'basin'; };
  /* what one hex of track takes: work points and stock. hid: the hex's hidden feature, if the caller knows it */
  function req(i, season, hid) {
    const k = tkey(i), o = { G: 0, L: 2, B: 0, X: 0, stock: { rails: 2, ties: 2, spikes: 1, timber: 0, powder: 0, water: 0 }, bond: BOND[k] || 0, k, parts: [], notes: [] };
    const s = o.stock;
    switch (k) {
      case 'plains': case 'short': case 'valley': o.G = 2; break;
      case 'sand': o.G = 3; s.ties += 1; break;
      case 'marsh': o.G = 4; s.ties += 2; s.timber += 1; o.parts.push('causeway'); break;
      case 'bad': o.G = 3; o.B += 2; s.timber += 3; o.parts.push('trestle'); break;
      case 'hills': o.G = 3; o.X += 1; s.powder += 1; o.parts.push('cut'); break;
      case 'canyon': o.G = 4; o.X += 2; o.B += 1; s.powder += 2; s.timber += 2; o.parts.push('trestle', 'cut'); break;
      case 'mtn': o.G = 5; o.X += 2; s.powder += 2; o.parts.push('cut'); break;
      case 'pass': o.G = 4; o.X += 1; s.powder += 1; o.parts.push('cut'); if (H_F[i] & 4) { o.X += 3; s.powder += 3; s.timber += 1; o.parts.push('tunnel'); } break;
      case 'peaks': o.G = 2; o.X += 6; s.powder += 6; s.timber += 2; o.parts.push('tunnel'); break;
      case 'basin': o.G = 2; s.water += 1; break;
      case 'alkali': case 'salt': o.G = 2; s.water += 2; break;
      default: return null;
    }
    if (H_W[i] && !['mtn', 'peaks', 'pass', 'canyon'].includes(k)) o.G += 1;
    const rv = H_R[i];
    if (rv === 1) { o.B += 1; s.timber += 1; o.parts.push('bridge'); }
    if (rv === 2) { o.B += 3; s.timber += 3; s.rails += 1; o.parts.push('bridge'); o.bond += 3; }
    if (rv === 3) { o.B += 5; s.timber += 4; s.rails += 3; o.parts.push('bridge'); o.bond += 3; }
    // the grade of open ground: rolling and broken country take more grading
    const gr = gradeOf(i); if (gr === 1) { o.G += 1; o.notes.push('rolling ground: grading +1'); } else if (gr === 2) { o.G += 2; o.notes.push('broken ground: grading +2'); }
    if (k === 'canyon' && rv >= 2) { o.B += 1; s.timber += 1; o.notes.push('a gorge: bridge work +1, 1 more timber'); }
    // what the land gives back
    const f = FEAT[i];
    if (f === 'timber' && s.timber) { s.timber -= 1; o.notes.push('timber stand: 1 less timber'); }
    if (s.water && (SPRING_NEAR[i] || (rv && desert(i)))) { s.water = 0; o.notes.push(rv ? 'river water: none hauled' : 'a spring: no water hauled'); }
    if (s.water && f === 'shore') { s.water -= 1; o.notes.push('lake shore: 1 less water'); }
    if (o.B && s.timber && QUARRY_NEAR[i]) { s.timber -= 1; o.notes.push('stone from the quarry: 1 less timber'); }
    if (hid === 'quick') { o.G += 2; s.ties += 1; o.notes.push('quicksand: grading +2, 1 more ties'); }
    if (hid === 'easy') { o.G = Math.max(1, o.G - 2); if (o.X) o.X -= 1; if (s.powder) s.powder -= 1; o.notes.push('an easy grade: grading -2, blasting -1, 1 less powder'); }
    if (hid === 'wash') { o.B += 2; s.timber += 1; if (!o.parts.includes('bridge')) o.parts.push('bridge'); o.notes.push('washout risk: bridge work +2, 1 more timber'); }
    o.hid = hid || null; o.grade = gr; o.feat = f || null;
    if (season === 1) s.water *= 2;
    o.tunnel = o.parts.includes('tunnel');
    return o;
  }
  // the hidden feature of a hex as this state knows it: the whole truth in the engine's state (pid null), only what
  // the seat has found in its view (the view holds nothing else), or only what pid found in a full state
  function hiddenAt(st, i, pid) {
    const h = st && st.hidden && st.hidden[i]; if (!h) return null; if (pid == null) return h;
    if (st.pub && st.pub.includes(i)) return h; return st.scouted && st.scouted[pid] && st.scouted[pid].includes(i) ? h : null;
  }
  const reqAt = (st, i, season, pid) => req(i, season, hiddenAt(st, i, pid));
  const reqCost = (o, dir) => { if (!o) return 999; let c = (o.G + o.L) * 2 + (o.B + o.X) * 3; for (const g in o.stock) c += o.stock[g] * (PRICE[dir][g] || 1); return c; };

  // ---------- the cards of the town deck ----------
  const CARDS = {
    gamble: { n: 2, name: 'Card game in the saloon', ico: '🃏', text: 'Your paymaster is invited to a high-stakes game in the gambling tent.' },
    preacher: { n: 2, name: 'A preacher comes to camp', ico: '✝️', text: 'A travelling preacher wants to hold a meeting by the railhead.' },
    gunfight: { n: 2, name: 'Gunfight on the main street', ico: '🔫', text: 'Two of your men and a gambler draw on each other outside the saloon.' },
    swindle: { n: 2, name: "The swindler's deed", ico: '📜', text: 'A smooth talker sells a "sure thing" deed to land the line will cross.' },
    whiskey: { n: 2, name: 'Whiskey train', ico: '🥃', text: 'A wagon train of whiskey rolls in, and the camp knows it.' },
    newsman: { n: 2, name: 'The newspaper man', ico: '📰', text: 'A correspondent from the eastern papers wants a story about your line.' },
    medicine: { n: 1, name: 'Medicine show', ico: '🧴', text: 'A medicine show sets up with a brass band and a miracle tonic.' },
    saloon: { n: 2, name: 'Saloon night', ico: '🎻', text: 'Payday is close and the dance halls are full.' },
    cholera: { n: 2, name: 'Cholera in the camp', ico: '🤒', text: 'Men are falling sick in the bunk cars.' },
    strike: { n: 2, name: 'Strike talk', ico: '✊', text: 'The gang bosses talk of walking off unless something changes.' },
    fire: { n: 1, name: 'Fire in the tent town', ico: '🔥', text: 'A stove tips over and the canvas town goes up.' },
    excursion: { n: 1, name: 'Excursion train', ico: '🎩', text: 'Congressmen and their families want to ride to the end of track.' },
    goldfever: { n: 2, name: 'Gold fever', ico: '⛏', text: 'Word of a strike in the hills: men are slipping away to the diggings.' },
    hunters: { n: 1, name: 'Buffalo hunters', ico: '🦬', text: 'Hide hunters offer wagons of meat for the camp.' },
    contractors: { n: 1, name: "Contractors' offer", ico: '🤝', text: 'A grading contractor offers three crews, ready to work.' },
    landrush: { n: 1, name: 'Land rush', ico: '🏡', text: 'Settlers pour off the trains asking for land.' },
    paycar: { n: 1, name: 'Pay car robbery', ico: '💰', text: 'Road agents stop the pay car on the way to the railhead.' },
    telegraph: { n: 1, name: 'The telegraph reaches camp', ico: '📡', text: 'The wire now runs to the end of track: news travels both ways.' }
  };
  const CARD_KEYS = Object.keys(CARDS);
  const DECK = []; for (const k of CARD_KEYS) for (let n = 0; n < CARDS[k].n; n++) DECK.push(k);
  // the answers to a card, for this player now: [{label, sub, ok}]
  function cardOpts(st, pid) {
    const p = st.players[pid], k = st.card && st.card.k; if (!k) return [];
    const guards = p.crew.u, gangs = gangCount(p), doc = p.doctor;
    switch (k) {
      case 'gamble': return [{ label: 'Stake $6k on the game', sub: 'half the time it comes back doubled', ok: p.cash >= 6 }, { label: 'Stay out of it', sub: 'nothing happens', ok: true }];
      case 'preacher': return [{ label: 'Let him preach', sub: 'morale +5', ok: true }, { label: 'Give him a tent and $2k', sub: 'morale +9', ok: p.cash >= 2 }];
      case 'gunfight': return guards >= 2 ? [{ label: 'Your guards break it up', sub: 'morale +1', ok: true }] : [{ label: 'Hire a guard company now ($4k)', sub: 'it ends quietly; +1 guards', ok: p.cash >= 4 && st.pool.u > 0 }, { label: 'Let it burn itself out', sub: 'morale -5, a gang is lost', ok: true }];
      case 'swindle': return [{ label: 'Buy the deed for $5k', sub: '1 time in 3 it is real and resells for $15k', ok: p.cash >= 5 }, { label: 'Run him out of camp', sub: 'nothing happens', ok: true }];
      case 'whiskey': return [{ label: 'Buy the lot ($2k)', sub: 'morale +8, but this turn the crews work 10% less', ok: p.cash >= 2 }, { label: 'Pour it in the creek', sub: 'morale -3', ok: true }];
      case 'newsman': return [{ label: 'Show him the railhead ($1k)', sub: 'share price +2 for 3 rounds if you lead in track, else +1', ok: p.cash >= 1 }, { label: 'Pay for a glowing story ($3k)', sub: 'share price +3 for 3 rounds', ok: p.cash >= 3 }, { label: 'Send him away', sub: 'nothing happens', ok: true }];
      case 'medicine': return doc ? [{ label: p.doctorName + ' exposes the quack', sub: 'morale +2', ok: true }] : [{ label: 'Buy tonic for the camp ($1k)', sub: 'morale +3', ok: p.cash >= 1 }, { label: 'Pass', sub: 'nothing happens', ok: true }];
      case 'saloon': return [{ label: 'Stand the drinks ($2k)', sub: 'morale +6', ok: p.cash >= 2 }, { label: 'Close it early', sub: 'morale -2', ok: true }];
      case 'cholera': return doc ? [{ label: p.doctorName + ' quarantines the sick', sub: 'no losses', ok: true }] : [{ label: 'Pay a contract doctor ($4k)', sub: 'lose 1 gang, morale -4', ok: p.cash >= 4 }, { label: 'Push on', sub: 'lose 2 gangs, morale -10', ok: true }];
      case 'strike': return p.morale >= 60 ? [{ label: 'The talk goes nowhere', sub: 'your men are content', ok: true }] : [{ label: `Pay a bonus ($${Math.max(1, Math.ceil(gangs / 4))}k)`, sub: 'morale +6', ok: p.cash >= Math.max(1, Math.ceil(gangs / 4)) }, { label: 'Refuse', sub: 'morale -8; half the time they strike this turn (work halved)', ok: true }];
      case 'fire': return [{ label: 'Fight it with the camp', sub: 'lose half your timber and ties', ok: true }, { label: 'Pay the bucket brigade ($3k)', sub: 'lose a quarter', ok: p.cash >= 3 }];
      case 'excursion': return [{ label: 'Host them ($3k)', sub: 'share price +2 for 3 rounds; they call the inspector for you', ok: p.cash >= 3 }, { label: 'Decline politely', sub: 'nothing happens', ok: true }];
      case 'goldfever': return [{ label: 'Raise a bonus to hold them ($2k)', sub: 'nobody leaves', ok: p.cash >= 2 }, { label: 'Let them go', sub: 'lose 2 gangs', ok: true }];
      case 'hunters': return [{ label: 'Buy 6 food for $2k', sub: natLandName(p.head) ? `the ${natLandName(p.head)} watch their herds fall: mood -1` : 'meat for the camp', ok: p.cash >= 2 }, { label: 'Turn them away', sub: 'nothing happens', ok: true }];
      case 'contractors': return [{ label: 'Take the crews ($6k)', sub: '+3 graders (not from the pool)', ok: p.cash >= 6 }, { label: 'Decline', sub: 'nothing happens', ok: true }];
      case 'landrush': return [{ label: 'Good news', sub: 'grant land sells at double price this turn', ok: true }];
      case 'paycar': return guards >= 2 ? [{ label: 'Your guards drive them off', sub: 'the pay gets through', ok: true }] : [{ label: 'They get away with it', sub: `lose $${Math.min(p.cash, 6)}k`, ok: true }];
      case 'telegraph': return [{ label: 'Wire the good news east', sub: 'share price +1 for 4 rounds', ok: true }];
    }
    return [{ label: 'OK', ok: true }];
  }
  const natLandName = i => (i != null && H_N[i] ? NAT[H_N[i] - 1].name : null);

  // ---------- small helpers ----------
  const gangCount = p => GANGS.reduce((t, k) => t + p.crew[k], 0);
  const foodNeed = p => Math.ceil(gangCount(p) / 3);
  const wageOf = (p, k) => (k === 'x' && p.dir === 'W' ? 1 : GANG[k].wage);
  const wagesOf = p => { let w = 0; for (const k of GANGS) w += p.crew[k] * wageOf(p, k); w = Math.ceil(w * PAY[p.pay].f / 100); if (p.doctor) w += 2; return w; };
  const active = st => st.players.filter(p => !p.out);
  const season = st => (st.round - 1) % 4;
  const year = st => 1864 + Math.floor((st.round - 1) / 4);
  function log(st, text, big, priv) { st.log.push({ r: st.round, text, big: !!big, priv: priv == null ? null : priv }); if (st.log.length > 200) st.log.splice(0, st.log.length - 200); }
  function fx(st, kind, o, priv) { st.fx.seq++; const f = Object.assign({ seq: st.fx.seq, kind }, o || {}); if (priv != null) f.priv = priv; st.fxq.push(f); if (st.fxq.length > 300) st.fxq.splice(0, st.fxq.length - 300); return f; }
  const trackOf = (st, i) => st.track[i] - 1; // -1 none
  function ownTrack(st, pid) { const o = []; for (let i = 0; i < NH; i++) if (st.track[i] === pid + 1) o.push(i); return o; }
  const touchesOwn = (st, pid, i) => st.track[i] === pid + 1 || NBR[i].some(j => st.track[j] === pid + 1);
  const townAt = (st, i) => st.towns.findIndex(t => t.hex === i && !t.dead);
  const surveyedBy = (st, pid, i) => st.survey[pid].includes(i);
  const anySurveyNear = (st, i) => st.players.some(p => st.survey[p.id].includes(i) || NBR[i].some(j => st.survey[p.id].includes(j)));
  const trackNear = (st, i) => st.track[i] > 0 || NBR[i].some(j => st.track[j] > 0);
  // haul: +1 a load for every 16 hexes between the railhead and the nearest place goods are staged (the terminal or a
  // depot town of your own)
  function haulDist(st, p) { let d = dist(p.terminal, p.head); for (const t of st.towns) if (t.owner === p.id && !t.dead && t.inv.depot) d = Math.min(d, dist(t.hex, p.head)); return d; }
  function haulExtra(st, p) { return Math.floor(haulDist(st, p) / 16); }
  // the region's price: no timber on the Plains (timber +1), timber at hand in the Sierra (timber -1)
  function regionPrice(p, g) { const r = REG[p.head]; if (r === 1 && g === 'timber') return 1; if (r === 4 && g === 'timber') return -1; return 0; }
  function price(st, pid, g, rush) { const p = st.players[pid]; let c = Math.max(1, PRICE[p.dir][g] + regionPrice(p, g)) + (g === 'coal' || g === 'water' ? 0 : haulExtra(st, p)); if (rush) c = Math.ceil(c * 1.5); return c; }
  // surplus stock sells back to the yards at half the base price (no haul), rounded down on the whole lot
  function bondOf(st, i) { const R = req(i, 0); return R ? R.bond + (st.opts.n === 2 ? BOND2 : 0) : 0; }
  function sellValue(st, pid, goods) { let c = 0; for (const g of GOODS) c += (goods[g] || 0) * PRICE[st.players[pid].dir][g]; return Math.floor(c / 2); }
  function orderCost(st, pid, goods, rush) { let c = 0; for (const g of GOODS) c += (goods[g] || 0) * price(st, pid, g, rush); return c; }
  const waterTowers = (st, pid) => st.towns.filter(t => t.owner === pid && !t.dead && t.inv.tower).length;
  const fuelNeed = (st, pid) => { const p = st.players[pid], n = Math.ceil(p.len / 12); return { coal: n, water: Math.max(0, n - waterTowers(st, pid)) }; };
  const myTowns = (st, pid) => st.towns.filter(t => t.owner === pid && !t.dead);
  const grantPrice = (st, pid) => Math.min(4, 2 + Math.floor(myTowns(st, pid).length / 3)) * (st.turn && st.turn.rush && st.turn.pid === pid ? 2 : 1);
  function landPrice(st, i) { const k = tkey(i); let c = 2; if (k === 'plains' || k === 'valley' || H_W[i]) c++; if (H_R[i] || CITY_AT[i] != null) c++; if (anySurveyNear(st, i)) c += 2; return c; }
  function landValue(st, i, paid, final) { if (townAt(st, i) >= 0) return paid * 6; if (st.track[i] > 0) return paid * 3; if (NBR[i].some(j => st.track[j] > 0)) return paid * 2; return Math.floor(paid / 2); }
  function workMult(st, p) { let m = p.morale >= 75 ? 120 : p.morale >= 50 ? 100 : p.morale >= 30 ? 80 : 50; if (season(st) === 3 && !highCountry(p.job ? p.job.hex : p.head)) m = m * 75 / 100; if (p.strike) m = m * 50 / 100; if (p.hungry) m = m * (100 - p.hungry) / 100; return m; }
  function creditLimit(st, pid) { const p = st.players[pid]; return 2 + Math.floor(p.trackN / 5) + 2 * myTowns(st, pid).filter(t => t.hub).length ; }
  function sharePrice(st, pid) {
    const p = st.players[pid]; if (p.out) return 0;
    const towns = myTowns(st, pid), hubs = towns.filter(t => t.hub).length;
    let news = 0; for (const n of p.news) if (n.until >= st.round) news += n.v;
    return clamp(3 + Math.floor(p.trackN / 6) + Math.floor(towns.length / 2) + 2 * hubs + news + (towns.some(t => t.inv.paper) ? 1 : 0) - Math.floor(p.loans / 2) - Math.floor(p.bonds / 120), 1, 20);
  }
  function townValue(t) { if (t.dead) return 0; let v = t.level * 4 + (t.hub ? 12 : 0); for (const k of INV_KEYS) if (t.inv[k]) v += Math.floor(INVEST[k].cost / 2); return v; }
  function townIncome(st, t) {
    if (t.dead) return 0; const p = st.players[t.owner]; if (!p || p.out) return 0;
    const boom = dist(t.hex, p.head) <= 6;
    let v = boom ? t.level * 2 : (t.inv.depot || t.hub ? t.level : 0);
    if (t.inv.depot) v += 2; if (t.inv.paper) v += 1; if (t.hub) v += 4; return v;
  }
  const linkedCities = (st, pid) => MAP.cities.map((c, k) => k).filter(k => touchesOwn(st, pid, MAP.cities[k].hex));
  const trafficOf = (st, pid) => linkedCities(st, pid).reduce((t, k) => t + MAP.cities[k].traffic, 0);
  // features your track runs on or beside
  const FEAT_HEXES = Object.keys(FEAT).map(Number);
  const linkedFeats = (st, pid, code) => FEAT_HEXES.filter(i => FEAT[i] === code && touchesOwn(st, pid, i));
  // gold strikes your track has reached (they are public once anyone's track reaches them)
  const linkedGold = (st, pid) => Object.keys(st.hidden || {}).map(Number).filter(i => st.hidden[i] === 'gold' && (st.pub || []).includes(i) && touchesOwn(st, pid, i));
  const sightsOf = (st, pid) => Math.min(3, linkedFeats(st, pid, 'butte').length);
  const goldOf = (st, pid) => 3 * linkedGold(st, pid).length;
  const contractsOf = (st, pid) => (st.contracts || []).map((c, k) => [c, k]).filter(([c]) => c.owner === pid && c.left > 0);
  const contractPay = (st, pid) => contractsOf(st, pid).reduce((t, [, k]) => t + CONTRACTS[k].pay, 0);
  // contracts this line could sign now: unclaimed, and its track reaches the place
  const contractsOpen = (st, pid) => (st.contracts || []).map((c, k) => k).filter(k => st.contracts[k].owner < 0 && touchesOwn(st, pid, CONTRACTS[k].hex));
  // goods your linked features add to each turn's delivery
  // (the camp lives off the land near it: features within 6 hexes of the railhead, at most one of each kind)
  function featGoods(st, pid) { const o = {}, h = st.players[pid].head, near = code => linkedFeats(st, pid, code).some(i => dist(i, h) <= FEAT_REACH), add = (g, n) => { if (n > 0) o[g] = (o[g] || 0) + n; }; if (near('coal')) add('coal', 1); if (near('timber')) { add('timber', 1); add('ties', 1); } if (near('spring')) add('water', 1); if (near('mormon')) add('food', 2); return o; }
  const nearFeat = (code, h, d) => FEAT_HEXES.some(i => FEAT[i] === code && dist(i, h) <= d);
  const linkedSite = (st, pid, s) => touchesOwn(st, pid, MAP.sites[s].hex);
  const siteVisible = (st, pid, s) => !MAP.sites[s].hidden || st.sites[s].built || (pid != null && st.found[pid] && st.found[pid].includes(s));
  // what a player is due at the next payday (shown on the HUD): interest, wages, upkeep, annuities, cavalry
  function dues(st, pid) {
    const p = st.players[pid]; let up = 0;
    st.sites.forEach((s, k) => { if (s.owner === pid && s.built) up += FACIL[MAP.sites[k].kind].upkeep; });
    let ann = 0; st.nations.forEach(n => { if (n.treaty[pid]) ann += Math.ceil(n.inf / 2); });
    const it = Math.ceil(p.loans / 2); return { interest: it, wages: wagesOf(p), upkeep: up, annuity: ann, cavalry: p.cavalry ? 4 : 0, total: it + wagesOf(p) + up + ann + (p.cavalry ? 4 : 0) };
  }
  const aidOf = (st, p) => (p.dir === 'W' && st.round <= Math.ceil(st.opts.rounds / 2) ? CAL_AID : 0);
  function incomeEst(st, pid) { let v = trafficOf(st, pid) + aidOf(st, st.players[pid]) + sightsOf(st, pid) + goldOf(st, pid) + contractPay(st, pid); for (const t of myTowns(st, pid)) v += townIncome(st, t); return v; }
  // the income at the next payday, source by source (what the money panel shows)
  function incomeBreak(st, pid) {
    const p = st.players[pid], o = [], add = (k, label, v, ico) => { if (v) o.push({ k, label, v, ico }); };
    for (const k of linkedCities(st, pid)) add('traffic', `Traffic: ${MAP.cities[k].name}`, MAP.cities[k].traffic, '🚉');
    for (const t of myTowns(st, pid)) add('towns', `Town: ${t.name}${t.hub ? ' (hub)' : ''}`, townIncome(st, t), '🏘️');
    for (const [, k] of contractsOf(st, pid)) add('contracts', `${CONTRACT_KIND[CONTRACTS[k].kind].name}: ${CONTRACTS[k].name}${st.contracts[k].left < 90 ? ` (${st.contracts[k].left} left)` : ''}`, CONTRACTS[k].pay, CONTRACT_KIND[CONTRACTS[k].kind].ico);
    add('gold', 'Gold strike boomtowns', goldOf(st, pid), '💰');
    add('sights', 'Excursions to the landmarks', sightsOf(st, pid), '🗿');
    add('aid', 'California aid', aidOf(st, p), '🏛️');
    return o;
  }
  // ---------- wealth ----------
  function wealth(st, pid, final) {
    const p = st.players[pid]; if (p.out) return { total: 0, cash: 0, debt: 0, bonds: 0, land: 0, towns: 0, facil: 0, grant: 0, shares: 0 };
    const o = { cash: p.cash, debt: p.loans * 10, bonds: 0, land: 0, towns: 0, facil: 0, grant: p.grant * (final ? 1 : Math.min(4, 2 + Math.floor(myTowns(st, pid).length / 3))), shares: 0 };
    for (const L of st.land[pid] || []) o.land += landValue(st, L.hex, L.paid, final);
    for (const t of myTowns(st, pid)) o.towns += townValue(t);
    st.sites.forEach((s, k) => { if (s.owner === pid && s.built) o.facil += Math.floor(FACIL[MAP.sites[k].kind].build / 2); });
    st.players.forEach(q => { const n = p.sh[q.id] || 0; if (!n) return; o.shares += n * shareValue(st, q.id, final); });
    o.total = o.cash - o.debt - o.bonds + o.land + o.towns + o.facil + o.grant + o.shares;
    return o;
  }
  function shareValue(st, line, final) { const q = st.players[line]; if (q.out) return 0; const P = sharePrice(st, line); if (!final) return P; if (!st.winLines) return P; return st.winLines.includes(line) ? P + SPIKE_PAY : 0; }

  // ---------- setup ----------
  function newGame(o) {
    const n = o.players.length === 2 ? 2 : 4, len = LENGTH[o.len] ? o.len : 'standard', L = LENGTH[len];
    const st = { v: 0, gid: o.gid || Math.random().toString(36).slice(2, 9), seed: o.seed != null ? o.seed : Math.floor(Math.random() * 1e9), rng: 0, phase: 'play', opts: { n, len, rounds: o.rounds || L[n] } };
    st.rng = st.seed | 0;
    const lines = n === 2 ? ['E1', 'E2'] : ['E1', 'E2', 'W1', 'W2'];
    st.round = 1; st.fx = { seq: 0 }; st.fxq = []; st.log = []; st.winner = null; st.winLines = null; st.why = null; st.final = null;
    st.track = new Array(NH).fill(0); st.trackLog = [];
    st.survey = lines.map(() => []); st.land = lines.map(() => []); st.found = lines.map(() => []);
    st.towns = []; st.sites = MAP.sites.map(s => ({ owner: -1, built: s.sale > 0, idle: false }));
    st.nations = NAT.map(nn => ({ inf: nn.inf, mood: lines.map(() => nn.mood), treaty: lines.map(() => false), passage: lines.map(() => false), buffTrack: 0, forced: lines.map(() => 0) }));
    const base = { g: 7, l: 7, b: 2, x: 2, c: 2, s: 2, u: 2 };
    st.poolBase = {}; st.pool = {}; for (const k of GANGS) { st.poolBase[k] = base[k] * Math.max(n, 3); st.pool[k] = base[k] * Math.max(n, 3); }
    st.market = lines.map(() => 4);
    const pers = shuffle(st, PERSONA_KEYS.slice());
    st.players = lines.map((ln, i) => {
      const src = o.players[i] || {}, LI = LINES[ln], start = MAP.starts[ln];
      const crew = { g: 4, l: 4, b: 1, x: LI.dir === 'W' ? 2 : 1, c: 1, s: 1, u: 1 }; if (L.crew > 1) { crew.g = 5; crew.l = 5; }
      return {
        id: i, name: src.name || LI.name, bot: !!src.bot, cid: src.cid || null, persona: src.bot ? (src.persona || pers[i % pers.length]) : null,
        line: ln, lname: LI.name, short: LI.short, dir: LI.dir, color: LI.color, from: LI.from, terminal: start, head: start, len: 0, trackN: 1,
        cash: (LI.dir === 'W' ? Math.round((L.cash + START_ADJ[n]) * 1.3) : L.cash + START_ADJ[n]) + (n === 2 && ln === 'E1' ? OMAHA2 : 0) + (n === 4 && ln === 'W2' ? STOCKTON4 : 0), loans: 0, bonds: 0, grant: 0, morale: 60, pay: 1, crew, doctor: false, doctorName: DOCTORS[i], cavalry: false,
        stock: { rails: 6, ties: 6, spikes: 3, timber: 4, powder: 2, coal: 2, water: 2, food: 14 }, orders: {}, uninsp: [], inspector: false,
        scandal: 0, scandalHit: 0, missed: 0, strike: 0, hungry: 0, news: [], sh: lines.map((_, j) => (j === i ? 6 : 0)), out: false, job: null, near: 0, stats: { built: 0, raids: 0, missed: 0, near: 0, towns: 0, land: 0, skim: 0, forced: 0 }
      };
    });
    for (const p of st.players) { st.track[p.terminal] = p.id + 1; st.trackLog.push([p.terminal, p.id, 'start', -1]); st.survey[p.id].push(p.terminal); }
    // what the land hides this game (found by surveys and scouts), who has looked where, the contracts
    st.hidden = genHidden(st.seed); st.pub = []; st.scouted = lines.map(() => []);
    for (const p of st.players) { st.scouted[p.id] = within(p.terminal, 1); p.plan = null; p.lastPay = null; }
    st.contracts = CONTRACTS.map(() => ({ owner: -1, left: 0 }));
    st.deck = shuffle(st, DECK.slice()); st.discard = []; st.card = null;
    st.order = st.players.map(p => p.id);
    st.stats = { leadChanges: 0, leader: -1, raids: 0, bankrupt: 0, missed: 0, near: 0, connected: null, minCash: st.players.map(() => 999), lowMoments: 0 };
    st.auction = null;
    log(st, `Spring ${year(st)}: ${n === 2 ? 'two lines race west from the Missouri to the Pacific' : 'two lines build west from the Missouri, two build east from California'}. Congress pays by the mile.`, true);
    fx(st, 'start', {});
    startTurn(st, st.order[0]);
    return st;
  }

  // ---------- the turn ----------
  function startTurn(st, pid) {
    const p = st.players[pid];
    st.turn = { pid, step: 'card', acts: [], wp: { G: 0, L: 0, B: 0, X: 0 }, sp: 0, landBuys: 0, skim: false, inspect: false, traded: [], visited: false, rush: false, whiskey: false, struck: false };
    // deliveries: last turn's orders and the linked facilities' output; supply trains burn coal and water
    const inc = Object.assign({}, p.orders); p.orders = {};
    const got = {};
    for (const g of ['coal', 'water']) { p.stock[g] += inc[g] || 0; got[g] = inc[g] || 0; delete inc[g]; }
    const fuel = fuelNeed(st, pid); let short = false;
    for (const g of ['coal', 'water']) {
      if (p.stock[g] < fuel[g]) { const miss = fuel[g] - p.stock[g], pr = price(st, pid, g, true); if (p.cash >= miss * pr) { p.cash -= miss * pr; p.stock[g] += miss; fx(st, 'commissary', { pid, g, n: miss, v: miss * pr }); } }
      if (p.stock[g] >= fuel[g]) p.stock[g] -= fuel[g]; else { short = true; p.stock[g] = 0; }
    }
    let late = null;
    for (const g in inc) { let n = inc[g]; if (!n) continue; if (short) { const keep = Math.floor(n / 2); late = late || {}; late[g] = n - keep; n = keep; } p.stock[g] += n; got[g] = (got[g] || 0) + n; }
    if (late) { p.orders = late; log(st, `${p.short}: short of coal or water for the supply trains, half the delivery is late.`, false); }
    if (p.lateHalf) { // a blizzard or a raid on the supply train
      for (const g in got) if (g !== 'coal' && g !== 'water') { const back = Math.floor(got[g] / 2); p.stock[g] -= back; p.orders[g] = (p.orders[g] || 0) + back; got[g] -= back; }
      p.lateHalf = false;
    }
    const made = {};
    st.sites.forEach((s, k) => {
      if (s.owner !== pid || !s.built || s.idle) return; const S = MAP.sites[k], F = FACIL[S.kind]; if (!linkedSite(st, pid, k)) return;
      if (F.uses) { if (p.stock.coal < F.uses.coal) return; p.stock.coal -= F.uses.coal; }
      for (const g in F.out) { p.stock[g] += F.out[g]; made[g] = (made[g] || 0) + F.out[g]; }
    });
    { const fg = featGoods(st, pid); for (const g in fg) { p.stock[g] += fg[g]; made[g] = (made[g] || 0) + fg[g]; } }
    for (const g in made) got[g] = (got[g] || 0) + made[g];
    if (Object.keys(got).some(g => got[g])) fx(st, 'deliver', { pid, got, made, short });
    // work points
    const m = workMult(st, p);
    for (const k of ['g', 'l', 'b', 'x']) st.turn.wp[WORK[k]] = Math.round(p.crew[k] * 2 * m / 100);
    st.turn.sp = p.crew.s * 4;
    p.strike = 0;
    // town night
    if (!st.deck.length) { st.deck = shuffle(st, st.discard); st.discard = []; }
    const k = st.deck.pop(); st.card = { k, pid };
    fx(st, 'turn', { pid, round: st.round, card: k });
  }
  function actor(st) {
    if (st.phase !== 'play') return -1;
    if (st.turn.step === 'auction') { const q = st.auction.queue.find(id => !(id in st.auction.bids)); return q == null ? -1 : q; }
    return st.turn.pid;
  }

  // ---------- legal moves (compact: hex targets are listed for build, survey and towns; land can be any hex) ----------
  function frontier(st, pid) { const out = new Set(); for (let i = 0; i < NH; i++) if (st.track[i] === pid + 1) for (const j of NBR[i]) if (st.track[j] === 0 && passable(j)) out.add(j); return [...out]; }
  function surveyFrontier(st, pid) { const out = new Set(), mine = new Set(st.survey[pid]); for (let i = 0; i < NH; i++) if (st.track[i] === pid + 1 || mine.has(i)) for (const j of NBR[i]) if (!mine.has(j) && passable(j)) out.add(j); return [...out]; }
  function legal(st, pid) {
    const out = []; if (st.phase !== 'play' || actor(st) !== pid) return out;
    const p = st.players[pid];
    if (st.turn.step === 'auction') { out.push({ t: 'bid', bids: {} }); return out; }
    if (st.turn.step === 'card') { cardOpts(st, pid).forEach((o, k) => { if (o.ok) out.push({ t: 'card', opt: k }); }); return out; }
    out.push({ t: 'end' });
    if (p.job) out.push({ t: 'build', hex: p.job.hex }); else for (const h of frontier(st, pid)) if (surveyedBy(st, pid, h)) out.push({ t: 'build', hex: h });
    for (const h of surveyFrontier(st, pid)) out.push({ t: 'survey', hex: h });
    for (let i = 0; i < NH; i++) if (st.track[i] === pid + 1 && canTown(st, pid, i) == null) out.push({ t: 'town', hex: i });
    for (const g of GOODS) { out.push({ t: 'order', goods: { [g]: 1 } }); if (p.stock[g] >= 2) out.push({ t: 'sellGoods', goods: { [g]: 2 } }); }
    for (const k of GANGS) { out.push({ t: 'hire', crew: { [k]: 1 } }); if (p.crew[k]) out.push({ t: 'fire', crew: { [k]: 1 } }); }
    for (let l = 0; l < 3; l++) if (l !== p.pay) out.push({ t: 'pay', level: l });
    out.push({ t: 'loan' }, { t: 'repay' }, { t: 'skim' }, { t: 'inspect' }, { t: 'sellGrant', n: 1 }, { t: 'doctor', on: !p.doctor }, { t: 'cavalry', on: !p.cavalry });
    st.players.forEach(q => { out.push({ t: 'buyShare', line: q.id }); if (p.sh[q.id]) out.push({ t: 'sellShare', line: q.id }); });
    st.towns.forEach((t, k) => { if (t.owner === pid && !t.dead) for (const kind of INV_KEYS) if (!t.inv[kind]) out.push({ t: 'invest', town: k, kind }); });
    MAP.sites.forEach((s, k) => { if (siteVisible(st, pid, k)) out.push({ t: 'facility', site: k }); });
    NAT.forEach((nn, k) => { out.push({ t: 'treaty', nat: k }, { t: 'passage', nat: k }, { t: 'trade', nat: k }, { t: 'visit', nat: k }); });
    for (const L of st.land[pid]) out.push({ t: 'sellLand', hex: L.hex });
    for (const k of contractsOpen(st, pid)) out.push({ t: 'contract', k });
    st.towns.forEach((t, k) => { if (t.owner === pid && !t.dead) out.push({ t: 'lots', town: k }); });
    return out.filter(a => !check(st, pid, a));
  }
  function canTown(st, pid, i) {
    if (st.track[i] !== pid + 1) return 'Towns go on your own track.';
    const k = tkey(i); if (k === 'mtn' || k === 'peaks' || k === 'canyon') return 'Too rough for a town site.';
    if (CITY_AT[i] != null) return 'There is already a city here.';
    if (st.towns.some(t => !t.dead && dist(t.hex, i) < 3) || MAP.cities.some(c => dist(c.hex, i) < 2)) return 'Too close to another town.';
    return null;
  }
  function missingFor(st, pid, R) { const p = st.players[pid], m = {}; for (const g in R.stock) { const n = R.stock[g] - p.stock[g]; if (n > 0) m[g] = n; } return m; }
  function permit(st, pid, i, force) { // can this player start track in hex i as far as the nations go? returns { ok, why, fee, forced }
    const n = H_N[i]; if (!n) return { ok: true, fee: 0 };
    const N = st.nations[n - 1], nm = NAT[n - 1].name, sacred = H_F[i] & 1;
    if (!sacred && N.treaty[pid]) return { ok: true, fee: 0, how: 'treaty' };
    if (!sacred && N.passage[pid]) return { ok: true, fee: 1 + Math.floor(N.inf / 3), how: 'passage' };
    if (force) return { ok: true, fee: 0, forced: true, sacred: !!sacred };
    return { ok: false, why: sacred ? `This is sacred land of the ${nm}. No treaty covers it.` : `This is ${nm} land. Make a treaty, pay for passage, or force it.`, nat: n - 1, sacred: !!sacred };
  }

  // ---------- check ----------
  function check(st, pid, a) {
    if (!a || typeof a.t !== 'string') return 'Unknown move.';
    if (st.phase !== 'play') return 'The game is over.';
    if (actor(st) !== pid) return "It isn't your turn.";
    const p = st.players[pid];
    if (st.turn.step === 'auction') { if (a.t !== 'bid') return 'Place your sealed bids first.'; if (!a.bids || typeof a.bids !== 'object') return 'No bids.'; let tot = 0; for (const k in a.bids) { const L = st.auction.lots[k], v = a.bids[k]; if (!L) return 'No such lot.'; if (!(Number.isInteger(v) && v >= 0)) return 'Bids are whole thousands.'; if (v && v < L.min) return `The minimum for ${L.name} is $${L.min}k.`; tot += v; } if (tot > p.cash) return 'You cannot bid more than your cash.'; return null; }
    if (st.turn.step === 'card') { if (a.t !== 'card') return 'Answer the town card first.'; const o = cardOpts(st, pid)[a.opt]; if (!o) return 'No such answer.'; if (!o.ok) return "You can't afford that."; return null; }
    if (a.t === 'card' || a.t === 'bid') return 'Not now.';
    const int = (v, lo) => Number.isInteger(v) && v >= (lo == null ? 0 : lo);
    switch (a.t) {
      case 'end': return null;
      case 'order': {
        if (!a.goods || typeof a.goods !== 'object') return 'Order what?'; let n = 0; for (const g in a.goods) { if (!GOODS.includes(g)) return 'Unknown goods.'; if (!int(a.goods[g])) return 'Whole loads only.'; n += a.goods[g]; }
        if (!n) return 'Order at least one load.'; if (n > 120) return 'The yards can only load 120 cars a turn.';
        if (orderCost(st, pid, a.goods, !!a.rush) > p.cash) return 'Not enough cash for that order.'; return null;
      }
      case 'hire': case 'fire': {
        if (!a.crew || typeof a.crew !== 'object') return 'Whom?'; let n = 0, cost = 0;
        for (const k in a.crew) { if (!GANGS.includes(k) || !int(a.crew[k])) return 'Bad crew.'; n += a.crew[k]; if (a.t === 'hire') { if (a.crew[k] > st.pool[k]) return `Only ${st.pool[k]} ${GANG[k].name} are in the hiring hall.`; cost += a.crew[k] * wageOf(p, k); } else if (a.crew[k] > p.crew[k]) return `You only have ${p.crew[k]} ${GANG[k].name}.`; }
        if (!n) return 'Nobody to ' + a.t + '.'; if (a.t === 'hire' && cost > p.cash) return `Hiring costs a round's wages up front ($${cost}k).`; return null;
      }
      case 'pay': return [0, 1, 2].includes(a.level) && a.level !== p.pay ? null : 'Pick another pay level.';
      case 'survey': {
        const i = a.hex; if (!int(i) || i >= NH) return 'No such hex.'; if (!passable(i)) return "You can't survey open water."; if (surveyedBy(st, pid, i)) return 'Already surveyed.';
        if (!(st.track[i] === pid + 1 || NBR[i].some(j => st.track[j] === pid + 1 || surveyedBy(st, pid, j)))) return 'Surveys run out from your track or your stakes.';
        const c = highCountry(i) ? 2 : 1; if (st.turn.sp < c) return p.crew.s ? 'Your survey parties are done for this round.' : 'Hire a survey party first.'; return null;
      }
      case 'build': {
        const i = a.hex; if (!int(i) || i >= NH) return 'No such hex.';
        if (p.job && p.job.hex !== i) return 'Finish the hex your crews are working first.';
        if (p.job) { const can = jobCanWork(st, p); if (!can) return p.snow && highCountry(i) ? 'Snowbound: in a blizzard only tunnel blasting goes on in the high country.' : 'Your crews have no work left this round for what this hex still needs.'; return null; }
        if (st.track[i]) return 'There is track there already.'; if (!passable(i)) return "Track can't cross open water."; const R = reqAt(st, i, season(st)); if (!R) return "Track can't go there.";
        if (!NBR[i].some(j => st.track[j] === pid + 1)) return 'New track joins your own track.';
        if (!surveyedBy(st, pid, i)) return 'Survey the hex first.';
        const miss = missingFor(st, pid, R), mc = orderCost(st, pid, miss, true);
        if (mc && !a.buy) { const g = Object.keys(miss)[0]; return `Not enough ${g} at the railhead: need ${R.stock[g]}, have ${p.stock[g]}.`; }
        const pm = permit(st, pid, i, a.force); if (!pm.ok) return pm.why; if ((pm.fee || 0) + mc > p.cash) return mc ? `Rushing the missing stock costs $${mc}k${pm.fee ? ` and passage $${pm.fee}k` : ''}.` : `Passage costs $${pm.fee}k.`;
        return null;
      }
      case 'town': { const e = canTown(st, pid, a.hex); if (e) return e; if (p.cash < 6) return 'A town costs $6k.'; return null; }
      case 'scout': {
        const i = a.hex; if (!int(i) || i >= NH || !passable(i)) return 'Scout where?'; if (!p.crew.s) return 'Hire a survey party first.';
        if (st.turn.sp < SCOUT_SP) return `A scouting trip takes ${SCOUT_SP} survey points; ${st.turn.sp} left this round.`;
        if (dist(i, p.job ? p.job.hex : p.head) > SCOUT_RANGE && !st.survey[pid].some(h => !st.track[h] && dist(h, i) <= 4)) return `Scouts ride at most ${SCOUT_RANGE} hexes ahead of your railhead (or 4 past your stakes).`;
        return null;
      }
      case 'plan': {
        if (!Array.isArray(a.hexes) || !a.hexes.length || a.hexes.length > 40) return 'Plan which way?';
        let prev = null; for (const h of a.hexes) { if (!int(h) || h >= NH || !passable(h)) return 'That route crosses water.'; if (st.track[h] && !(p.job && p.job.hex === h)) return 'Track is already there.'; if (prev != null && !NBR[prev].includes(h)) return 'A route is a line of neighbouring hexes.'; prev = h; }
        const h0 = a.hexes[0]; if (!(NBR[h0].some(j => st.track[j] === pid + 1) || (p.job && (p.job.hex === h0 || NBR[p.job.hex].includes(h0))))) return 'A route starts beside your track.';
        return null;
      }
      case 'contract': {
        const c = st.contracts && st.contracts[a.k], C = CONTRACTS[a.k]; if (!c || !C) return 'No such contract.'; if (c.owner >= 0) return c.owner === pid ? 'Already yours.' : 'Another line signed it first.';
        if (!touchesOwn(st, pid, C.hex)) return `Your track has to reach ${C.name.replace(/^.*: /, '')} first.`; if (p.cash < C.fee) return `Signing costs $${C.fee}k (cars and pens).`; return null;
      }
      case 'lots': { const t = st.towns[a.town]; if (!t || t.dead || t.owner !== pid) return 'Not your town.'; if (t.lots === st.round) return 'The lots in this town were sold this round.'; if (t.level < 1) return 'Nobody is buying.'; return null; }
      case 'invest': { const t = st.towns[a.town]; if (!t || t.dead || t.owner !== pid) return 'Not your town.'; const I = INVEST[a.kind]; if (!I) return 'Unknown building.'; if (t.inv[a.kind]) return 'Already built.'; if (p.cash < I.cost) return `It costs $${I.cost}k.`; return null; }
      case 'facility': {
        const s = st.sites[a.site], S = MAP.sites[a.site]; if (!s) return 'No such site.'; if (!siteVisible(st, pid, a.site)) return 'No such site.';
        if (s.built && s.owner >= 0) return s.owner === pid ? 'Already yours.' : 'Someone else owns it.';
        const c = s.built ? S.sale : FACIL[S.kind].build; if (p.cash < c) return `It costs $${c}k.`; return null;
      }
      case 'buyLand': {
        const i = a.hex; if (!int(i) || i >= NH || !passable(i) || tkey(i) === 'peaks') return 'Nobody sells that land.'; if (trackNear(st, i) || townAt(st, i) >= 0 || CITY_AT[i] != null) return 'The track is already there: no cheap land left.';
        if (st.land[pid].some(L => L.hex === i)) return 'You already hold it.'; if (st.turn.landBuys >= 2) return 'The land office handles two claims a turn.';
        if (p.cash < landPrice(st, i)) return `It costs $${landPrice(st, i)}k.`; return null;
      }
      case 'sellLand': return st.land[pid].some(L => L.hex === a.hex) ? null : "You don't hold that land.";
      case 'loan': return p.loans >= creditLimit(st, pid) ? `The bank won't lend more (limit ${creditLimit(st, pid)} loans).` : null;
      case 'repay': return !p.loans ? 'No loans to repay.' : p.cash < 10 ? 'Repaying a loan takes $10k.' : null;
      case 'skim': return st.turn.skim ? 'Once a turn is greedy enough.' : null;
      case 'inspect': return st.turn.inspect || p.inspector ? 'The inspector is already coming.' : !p.uninsp.length && !(p.job && highCountry(p.job.hex) && p.job.need.G === 0 && !(p.adv && p.adv[p.job.hex])) ? 'No new track to inspect.' : null;
      case 'sellGrant': return !int(a.n, 1) || a.n > p.grant ? 'Not that much grant land.' : null;
      case 'sellGoods': { if (!a.goods || typeof a.goods !== 'object') return 'Sell what?'; let n = 0; for (const g in a.goods) { if (!GOODS.includes(g)) return 'Unknown goods.'; if (!int(a.goods[g])) return 'Whole loads only.'; if (a.goods[g] > p.stock[g]) return `You only have ${p.stock[g]} ${g}.`; n += a.goods[g]; } if (!n) return 'Sell at least one load.'; if (!sellValue(st, pid, a.goods)) return 'That would fetch nothing: sell more at once.'; return null; }
      case 'doctor': return a.on === p.doctor ? 'No change.' : a.on && p.cash < 3 ? 'The doctor wants $3k a round, the first up front.' : null;
      case 'cavalry': return a.on === p.cavalry ? 'No change.' : null;
      case 'buyShare': { const q = st.players[a.line]; if (!q || q.out) return 'No such line.'; if (!st.market[a.line]) return 'No shares on the market.'; if (p.cash < sharePrice(st, a.line)) return `A share costs $${sharePrice(st, a.line)}k.`; return null; }
      case 'sellShare': { const q = st.players[a.line]; if (!q || q.out) return 'Worthless.'; if (!p.sh[a.line]) return 'You hold none.'; if (a.line === pid && p.sh[pid] <= 3) return 'You must keep 3 of your own shares.'; return null; }
      case 'treaty': case 'passage': case 'trade': case 'visit': {
        const N = st.nations[a.nat], nn = NAT[a.nat]; if (!N) return 'No such nation.';
        if (a.t === 'treaty') { if (N.treaty[pid]) return 'You have a treaty.'; if (N.mood[pid] < 0) return `The ${nn.name} won't sign while their mood toward you is ${N.mood[pid]}. Trade or pay first.`; if (p.cash < 3 * N.inf) return `The gifts cost $${3 * N.inf}k.`; return null; }
        if (a.t === 'passage') { if (N.treaty[pid] || N.passage[pid]) return 'You already have the right to cross.'; if (N.mood[pid] < -3) return `The ${nn.name} refuse: their mood toward you is ${N.mood[pid]}.`; return null; }
        if (a.t === 'trade') { if (st.turn.traded.includes(a.nat)) return 'Once a turn.'; if ((p.stock.food < 3 && !nearFeat('post', p.head, 2)) || p.cash < 2) return 'Trade takes 3 food and $2k of goods.'; if (!nearNation(st, pid, a.nat, 4)) return `Your line is too far from the ${nn.name}.`; return null; }
        if (!p.doctor) return 'Hire your doctor first.'; if (st.turn.visited) return 'One visit a turn.'; if (!nearNation(st, pid, a.nat, 3)) return `The ${nn.name} are more than 3 hexes from your railhead.`; return null;
      }
    }
    return 'Unknown move.';
  }
  function nearNation(st, pid, k, d) { const h = st.players[pid].head; return NAT_HEX[k].some(i => dist(i, h) <= d); }
  function jobCanWork(st, p) {
    const j = p.job; if (!j) return false; const w = st.turn.wp, win = p.snow && highCountry(j.hex);
    if (j.need.X > 0 && w.X > 0) return true;
    if (win) return false;
    return (j.need.G > 0 && w.G > 0) || (j.need.B > 0 && w.B > 0) || (j.need.L > 0 && w.L > 0 && j.need.G === 0 && j.need.B === 0 && j.need.X === 0);
  }

  // ---------- apply ----------
  // a game saved before v2 has no hidden features, scouting, plans or contracts: give it empty ones (nothing hidden)
  function upgrade(st) { if (!st || st.scouted) return st; st.hidden = st.hidden || {}; st.pub = st.pub || []; st.scouted = st.players.map(() => []); st.contracts = st.contracts || CONTRACTS.map(() => ({ owner: -1, left: 0 })); for (const p of st.players) { if (p.plan === undefined) p.plan = null; } return st; }
  function apply(st0, pid, a) {
    const err = check(st0, pid, a); if (err) throw new Error(err);
    const st = upgrade(clone(st0)); st.v++;
    const p = st.players[pid];
    if (st.turn.step !== 'auction' && a.t !== 'card') st.turn.acts.push(a.t);
    switch (a.t) {
      case 'card': doCard(st, pid, a.opt); break;
      case 'bid': st.auction.bids[pid] = a.bids; fx(st, 'bid', { pid }); if (st.auction.queue.every(id => id in st.auction.bids)) resolveAuction(st); break;
      case 'end': fx(st, 'end', { pid }); log(st, `${p.short} ends the turn.`); nextTurn(st); break;
      case 'order': {
        const c = orderCost(st, pid, a.goods, a.rush); p.cash -= c;
        for (const g in a.goods) { if (!a.goods[g]) continue; if (a.rush) p.stock[g] += a.goods[g]; else p.orders[g] = (p.orders[g] || 0) + a.goods[g]; }
        fx(st, 'order', { pid, goods: a.goods, rush: !!a.rush, cost: c }); log(st, `${p.short} ${a.rush ? 'rushes' : 'orders'} ${fmtGoods(a.goods)} ($${c}k).`); break;
      }
      case 'hire': { let c = 0; for (const k in a.crew) { const n = a.crew[k]; if (!n) continue; p.crew[k] += n; st.pool[k] -= n; c += n * wageOf(p, k); } p.cash -= c; fx(st, 'hire', { pid, crew: a.crew, cost: c }); log(st, `${p.short} hires ${fmtCrew(a.crew)} ($${c}k).`); break; }
      case 'fire': { for (const k in a.crew) { const n = a.crew[k]; p.crew[k] -= n; st.pool[k] += n; } p.morale = clamp(p.morale - 2, 0, 100); fx(st, 'fire', { pid, crew: a.crew }); log(st, `${p.short} lays off ${fmtCrew(a.crew)}.`); break; }
      case 'pay': p.pay = a.level; fx(st, 'pay', { pid, level: a.level }); log(st, `${p.short} goes to ${PAY[a.level].name}.`); break;
      case 'survey': {
        st.turn.sp -= highCountry(a.hex) ? 2 : 1; st.survey[pid].push(a.hex); fx(st, 'survey', { pid, hex: a.hex });
        const near = [a.hex].concat(NBR[a.hex]), seen = reveal(st, pid, near); if (seen.length) log(st, `Your surveyors find ${seen.join(', ')}. Only you know.`, true, pid);
        MAP.sites.forEach((s, k) => { if (s.hidden && !st.sites[k].built && near.includes(s.hex) && !st.found[pid].includes(k)) { st.found[pid].push(k); fx(st, 'find', { pid, site: k }, pid); log(st, `Your surveyors find ${s.kind === 'coal' ? 'a coal seam' : 'iron ore'}: ${s.name}. Only you know.`, true, pid); } });
        break;
      }
      case 'build': doBuild(st, pid, a); break;
      case 'scout': {
        st.turn.sp -= SCOUT_SP; const area = within(a.hex, SCOUT_R), got = reveal(st, pid, area);
        MAP.sites.forEach((s, k) => { if (s.hidden && !st.sites[k].built && area.includes(s.hex) && !st.found[pid].includes(k)) { st.found[pid].push(k); got.push(s.kind === 'coal' ? 'a coal seam (' + s.name + ')' : 'iron ore (' + s.name + ')'); } });
        fx(st, 'scout', { pid, hex: a.hex, area, got: got.length }, pid);
        log(st, `Your scouts map ${area.length} hexes round ${describeHex(a.hex).replace(/^(across|over|into) /, '')}${got.length ? ': they find ' + got.join(', ') + '. Only you know.' : ': nothing the maps did not show.'}`, !!got.length, pid); break;
      }
      case 'plan': {
        const n = Math.max(0, Math.min(a.stake || 0, 12)); p.plan = { hexes: a.hexes.slice(), name: String(a.name || 'your route').slice(0, 60), round: st.round };
        fx(st, 'plan', { pid, hexes: p.plan.hexes, name: p.plan.name }, pid); log(st, `You commit to ${p.plan.name}.`, false, pid);
        for (let k = 0, done = 0; k < a.hexes.length && done < n; k++) { const h = a.hexes[k]; if (st.track[h] || surveyedBy(st, pid, h)) continue; const sa = { t: 'survey', hex: h }; if (check(st, pid, sa)) break; st.turn.sp -= highCountry(h) ? 2 : 1; st.survey[pid].push(h); reveal(st, pid, [h].concat(NBR[h])); fx(st, 'survey', { pid, hex: h }); done++; }
        break;
      }
      case 'contract': { const C = CONTRACTS[a.k], c = st.contracts[a.k]; p.cash -= C.fee; c.owner = pid; c.left = C.rounds; fx(st, 'contract', { pid, k: a.k }); log(st, `${p.short} signs ${CONTRACT_KIND[C.kind].name === 'U.S. Mail' ? 'the' : 'a'} ${C.name} contract: $${C.pay}k a round${C.rounds < 90 ? ' for ' + C.rounds + ' rounds' : ''}.`, true); break; }
      case 'lots': { const t = st.towns[a.town], v = lotValue(st, t); p.cash += v; t.lots = st.round; fx(st, 'money', { pid, how: 'lots', v }); log(st, `${p.short} auctions town lots in ${t.name}: +$${v}k (the town will not grow this payday).`); break; }
      case 'town': {
        p.cash -= 6; const name = townName(st, a.hex); st.towns.push({ hex: a.hex, name, owner: pid, level: TOWN_SITE.has(a.hex) ? 2 : 1, inv: {}, hub: false, dead: false, born: st.round });
        p.stats.towns++; fx(st, 'town', { pid, hex: a.hex, town: st.towns.length - 1, name }); log(st, `${p.short} founds ${name}.`, true); landBump(st, a.hex); break;
      }
      case 'invest': { const t = st.towns[a.town], I = INVEST[a.kind]; p.cash -= I.cost; t.inv[a.kind] = true; if (a.kind === 'fort' && H_N[t.hex]) { const N = st.nations[H_N[t.hex] - 1]; N.mood[pid] = clamp(N.mood[pid] - 1, -10, 10); } checkHub(st, a.town); fx(st, 'invest', { pid, town: a.town, kind: a.kind }); log(st, `${p.short} builds a ${I.name} in ${t.name}.`); break; }
      case 'facility': {
        const s = st.sites[a.site], S = MAP.sites[a.site], bought = s.built; const c = bought ? S.sale : FACIL[S.kind].build; p.cash -= c; s.owner = pid; s.built = true;
        fx(st, 'facility', { pid, site: a.site, bought, cost: c }); log(st, `${p.short} ${bought ? 'buys' : 'builds'} the ${FACIL[S.kind].name} at ${S.name} ($${c}k)${linkedSite(st, pid, a.site) ? '' : ': it needs track to it before it ships anything'}.`); break;
      }
      case 'buyLand': {
        st.turn.landBuys++;
        const taken = st.players.some(q => q.id !== pid && st.land[q.id].some(L => L.hex === a.hex));
        if (taken) { p.cash -= 1; fx(st, 'landTaken', { pid, hex: a.hex }, pid); log(st, 'The land office: that land is already sold. The clerk keeps $1k for his trouble.', false, pid); break; }
        const c = landPrice(st, a.hex); p.cash -= c; st.land[pid].push({ hex: a.hex, paid: c }); p.stats.land++;
        fx(st, 'land', { pid, hex: a.hex, cost: c }, pid); log(st, `You buy land quietly ($${c}k).`, false, pid); break;
      }
      case 'sellLand': { const k = st.land[pid].findIndex(L => L.hex === a.hex), L = st.land[pid][k], v = landValue(st, L.hex, L.paid); p.cash += v; st.land[pid].splice(k, 1); fx(st, 'landSold', { pid, hex: a.hex, v }, pid); log(st, `You sell land to the bank for $${v}k.`, false, pid); break; }
      case 'loan': p.cash += 10; p.loans++; fx(st, 'money', { pid, how: 'loan', v: 10 }); log(st, `${p.short} borrows $10k (loan ${p.loans}).`); break;
      case 'repay': p.cash -= 10; p.loans--; fx(st, 'money', { pid, how: 'repay', v: -10 }); log(st, `${p.short} repays a loan.`); break;
      case 'skim': st.turn.skim = true; p.cash += 4; p.scandal++; p.stats.skim++; fx(st, 'money', { pid, how: 'skim', v: 4 }, pid); log(st, `You skim $4k from the construction contract. Scandal risk ${p.scandal * 8}% at payday.`, false, pid); break;
      case 'inspect': st.turn.inspect = true; p.inspector = true; fx(st, 'money', { pid, how: 'inspect', v: 0 }); log(st, `${p.short} calls the inspector: bonds for ${p.uninsp.length} hexes at payday (less his $1k fee).`); break;
      case 'sellGoods': { const v = sellValue(st, pid, a.goods); for (const g in a.goods) p.stock[g] -= a.goods[g]; p.cash += v; fx(st, 'money', { pid, how: 'goods', v }); log(st, `${p.short} sells ${fmtGoods(a.goods)} off the railhead for $${v}k.`); break; }
      case 'sellGrant': { const v = a.n * grantPrice(st, pid); p.grant -= a.n; p.cash += v; fx(st, 'money', { pid, how: 'grant', v }); log(st, `${p.short} sells ${a.n} sections of grant land for $${v}k.`); break; }
      case 'doctor': p.doctor = a.on; if (a.on) { p.cash -= 3; p.morale = clamp(p.morale + 2, 0, 100); } fx(st, 'doctor', { pid, on: a.on }); log(st, a.on ? `${p.doctorName} joins the ${p.short} camp.` : `${p.doctorName} leaves the ${p.short} camp.`); break;
      case 'cavalry': p.cavalry = a.on; fx(st, 'cavalry', { pid, on: a.on }); log(st, a.on ? `${p.short} calls in the cavalry. Every nation along the line takes note.` : `${p.short} sends the cavalry back to the forts.`, true); break;
      case 'buyShare': { const c = sharePrice(st, a.line); p.cash -= c; p.sh[a.line]++; st.market[a.line]--; fx(st, 'share', { pid, line: a.line, buy: true, v: c }); log(st, `${p.short} buys a ${st.players[a.line].short} share ($${c}k).`); break; }
      case 'sellShare': { const v = Math.floor(sharePrice(st, a.line) * 9 / 10); p.cash += v; p.sh[a.line]--; st.market[a.line]++; fx(st, 'share', { pid, line: a.line, buy: false, v }); log(st, `${p.short} sells a ${st.players[a.line].short} share ($${v}k).`); break; }
      case 'treaty': { const N = st.nations[a.nat], c = 3 * N.inf; p.cash -= c; N.treaty[pid] = true; N.passage[pid] = false; N.mood[pid] = clamp(N.mood[pid] + 1, -10, 10); fx(st, 'treaty', { pid, nat: a.nat, cost: c }); log(st, `${p.short} signs a treaty with the ${NAT[a.nat].name} ($${c}k in gifts, $${Math.ceil(N.inf / 2)}k a round).`, true); break; }
      case 'passage': { const N = st.nations[a.nat]; N.passage[pid] = true; fx(st, 'passage', { pid, nat: a.nat }); log(st, `${p.short} agrees to pay the ${NAT[a.nat].name} $${1 + Math.floor(N.inf / 3)}k for every hex it builds on their land.`); break; }
      case 'trade': { const N = st.nations[a.nat]; st.turn.traded.push(a.nat); if (!nearFeat('post', p.head, 2)) p.stock.food -= 3; p.cash -= 2; N.mood[pid] = clamp(N.mood[pid] + 2, -10, 10); N.inf = Math.min(10, N.inf + 1); fx(st, 'trade', { pid, nat: a.nat }); log(st, `${p.short} trades with the ${NAT[a.nat].name}: food and goods. Their mood toward the line rises.`); break; }
      case 'visit': { const N = st.nations[a.nat]; st.turn.visited = true; N.mood[pid] = clamp(N.mood[pid] + 1, -10, 10); fx(st, 'visit', { pid, nat: a.nat }); log(st, `${p.doctorName} spends days treating the sick in ${NAT[a.nat].name} camps.`); break; }
    }
    if (st.phase === 'play' && a.t !== 'bid') { p.cash = Math.max(0, p.cash); }
    return st;
  }
  const fmtGoods = g => GOODS.filter(k => g[k]).map(k => `${g[k]} ${GOOD_NAME[k]}`).join(', ');
  const fmtCrew = c => GANGS.filter(k => c[k]).map(k => `${c[k]} ${GANG[k].name}`).join(', ');
  function townName(st, i) {
    const used = new Set(st.towns.map(t => t.name)); let best = null, bd = 9;
    for (const [n, h] of MAP.townNames) { if (used.has(n)) continue; const d = dist(h, i); if (d < bd && d <= 1) { bd = d; best = n; } }
    if (best) return best; for (const n of GENERIC_TOWNS) if (!used.has(n)) return n; return 'Siding ' + (st.towns.length + 1);
  }
  function checkHub(st, k) { const t = st.towns[k]; const n = INV_KEYS.filter(x => t.inv[x]).length; const hub = !t.dead && t.level >= 4 && n >= 3; if (hub && !t.hub) { t.hub = true; fx(st, 'hub', { town: k, pid: t.owner }); log(st, `${t.name} becomes a hub of the ${st.players[t.owner].short}.`, true); } else if (!hub && t.hub) { t.hub = false; const p = st.players[t.owner]; p.news.push({ v: -2, until: st.round + 2 }); fx(st, 'hubLost', { town: k, pid: t.owner }); log(st, `${t.name} is no longer a hub. The ${p.short}'s shares fall.`, true); } }
  function landBump(st, i) { /* land values follow the track and towns; nothing to store */ }
  // a seat's surveyors or scouts have looked at these hexes: it now knows what they hide. Returns what was found.
  function reveal(st, pid, hexes) {
    if (!st.scouted) return []; const L = st.scouted[pid] || (st.scouted[pid] = []), have = new Set(L), got = [];
    for (const h of hexes) { if (have.has(h)) continue; have.add(h); L.push(h); const hd = st.hidden && st.hidden[h]; if (hd) { got.push(`${FEATS[hd].name} ${describeHex(h)}`); fx(st, 'hidden', { pid, hex: h, what: hd }, pid); } }
    return got;
  }
  // town lots: a town's lots sell for its level in thousands, and $1k more while it booms
  function lotValue(st, t) { const p = st.players[t.owner]; return t.level + (p && dist(t.hex, p.head) <= 6 ? 1 : 0); }

  // ---------- building track ----------
  function doBuild(st, pid, a) {
    const p = st.players[pid], i = a.hex;
    if (!p.job) {
      const R = reqAt(st, i, season(st)), pm = permit(st, pid, i, a.force);
      const miss = missingFor(st, pid, R), mc = orderCost(st, pid, miss, true);
      if (mc) { p.cash -= mc; for (const g in miss) p.stock[g] += miss[g]; fx(st, 'order', { pid, goods: miss, rush: true, cost: mc, quartermaster: true }); log(st, `${p.short} rushes ${fmtGoods(miss)} to the railhead ($${mc}k).`); }
      for (const g in R.stock) p.stock[g] -= R.stock[g];
      if (pm.fee) { p.cash -= pm.fee; }
      if (pm.forced) {
        const N = st.nations[H_N[i] - 1]; p.stats.forced++;
        if (pm.sacred) { N.mood[pid] = clamp(N.mood[pid] - 6, -10, 10); st.nations.forEach(o => { o.mood[pid] = clamp(o.mood[pid] - 2, -10, 10); }); log(st, `${p.short} forces track onto sacred ${NAT[H_N[i] - 1].name} land. Every nation hears of it.`, true); }
        else { N.mood[pid] = clamp(N.mood[pid] - 2, -10, 10); log(st, `${p.short} forces track across ${NAT[H_N[i] - 1].name} land without leave.`, true); }
        fx(st, 'forced', { pid, hex: i, nat: H_N[i] - 1 });
      }
      p.job = { hex: i, need: { G: R.G, L: R.L, B: R.B, X: R.X }, parts: R.parts, bond: bondOf(st, i), k: R.k };
      if (R.hid) reveal(st, pid, [i]);
      fx(st, 'job', { pid, hex: i, parts: R.parts, fee: pm.fee || 0 });
    }
    const j = p.job, w = st.turn.wp, hc = highCountry(i), snow = p.snow && hc, f = season(st) === 3 && hc ? 2 : 1, used = { G: 0, L: 0, B: 0, X: 0 };
    const take = k => { const u = Math.min(w[k], j.need[k] * f); w[k] -= u; j.need[k] -= Math.ceil(u / f); used[k] += u; };
    take('X'); if (!snow) { take('G'); take('B'); if (!j.need.G && !j.need.B && !j.need.X) take('L'); }
    if (j.need.G + j.need.L + j.need.B + j.need.X === 0) layTrack(st, pid);
    else fx(st, 'work', { pid, hex: i, used, need: Object.assign({}, j.need), parts: j.parts });
  }
  function layTrack(st, pid) {
    const p = st.players[pid], j = p.job, i = j.hex; p.job = null;
    const main = NBR[i].includes(p.head) || i === p.head; const from = main ? p.head : nearestOwn(st, pid, i);
    st.track[i] = pid + 1; st.trackLog.push([i, pid, j.parts.includes('tunnel') ? 'tunnel' : j.parts.includes('bridge') ? 'bridge' : j.parts.includes('trestle') ? 'trestle' : 'track', from]);
    if (main) { p.head = i; p.len++; }
    p.trackN++; p.stats.built++; p.grant += 2; p.uninsp.push(i);
    if (H_W[i] && !['mtn', 'peaks', 'pass', 'canyon'].includes(tkey(i))) p.stock.timber += 1;
    const n = H_N[i]; if (n && (H_F[i] & 2) && !st.nations[n - 1].treaty[pid] && st.track.filter((t, k) => t === pid + 1 && H_N[k] === n).length % 3 === 0) { const N = st.nations[n - 1]; N.mood[pid] = clamp(N.mood[pid] - 1, -10, 10); fx(st, 'natMood', { nat: n - 1, pid, d: -1, why: 'herds' }); }
    if (n && (H_F[i] & 2)) { const N = st.nations[n - 1]; N.buffTrack++; if (N.buffTrack % 4 === 0 && N.inf > 1) { N.inf--; fx(st, 'natShrink', { nat: n - 1, why: 'buffalo' }); log(st, `Track through the buffalo range: the herds scatter and the ${NAT[n - 1].name} lose hunting grounds.`, false); } }
    st.pub = st.pub || []; for (const h of [i].concat(NBR[i])) { const hd = st.hidden && st.hidden[h]; if (!hd || st.pub.includes(h)) continue; if (h === i || hd === 'gold') { st.pub.push(h); if (hd === 'gold') { fx(st, 'gold', { pid, hex: h }); log(st, `Gold! The ${p.short} track reaches a strike ${describeHex(h).replace(/^(across|over|into) /, 'in the ')}: a boomtown springs up (+$3k traffic a round).`, true); } } }
    fx(st, 'track', { pid, hex: i, from, parts: j.parts, main });
    log(st, `${p.short} lays track ${describeHex(i)}${j.parts.includes('tunnel') ? ': the tunnel is through!' : j.parts.includes('bridge') ? ', bridging the ' + (riverName(i) || RIVER_NAME[H_R[i]]) : ''}.`, j.parts.includes('tunnel'));
    // golden spike?
    checkConnect(st, pid, i);
  }
  function nearestOwn(st, pid, i) { for (const j of NBR[i]) if (st.track[j] === pid + 1) return j; return i; }
  function riverName(i) { const [x, y] = hexXY(i); let best = null, bd = 1e9; for (const r of MAP.rivers) for (const q of r.p) { const d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = r.n; } } return bd < MAP.r * 1.5 ? best : null; }
  function describeHex(i) { const c = CITY_AT[i]; if (c != null) return 'into ' + MAP.cities[c].name; if (PASS[i]) return 'over ' + PASS[i]; return 'across ' + TERRAIN_NAME[tkey(i)].toLowerCase(); }
  // the lines a line can meet: the opposite side's live lines, or, once that whole side is bankrupt, its derelict track
  function meetable(st, pid) { const p = st.players[pid], live = active(st).filter(q => q.dir !== p.dir); if (live.length) return live.map(q => q.id); return st.players.filter(q => q.out && q.dir !== p.dir && q.trackN > 0).map(q => q.id); }
  function checkConnect(st, pid, i) {
    const p = st.players[pid];
    if (st.opts.n === 2) { if (GOAL.has(i)) return endGame(st, [pid], 'pacific', `${p.lname} reaches the Pacific!`); return; }
    const M = meetable(st, pid);
    for (const j of [i].concat(NBR[i])) { const o = st.track[j] - 1; if (o < 0 || o === pid || !M.includes(o)) continue; const q = st.players[o];
      if (q.out) return endGame(st, [pid], 'derelict', `${p.lname} buys the bankrupt ${q.lname}'s road from the receivers and closes the gap: the continent is crossed!`, j);
      return endGame(st, [pid, o], 'spike', `The golden spike: ${p.lname} meets ${q.lname}!`, j); }
  }

  // ---------- town cards ----------
  function loseGangs(st, p, n) { const lost = {}; for (let k = 0; k < n; k++) { let best = null; for (const g of ['g', 'l', 'u', 'c', 'b', 'x', 's']) if (p.crew[g] > (best ? p.crew[best] : 0)) best = g; if (!best) break; p.crew[best]--; st.pool[best]++; lost[best] = (lost[best] || 0) + 1; } return lost; }
  function doCard(st, pid, opt) {
    const p = st.players[pid], k = st.card.k, o = cardOpts(st, pid)[opt]; let res = '';
    const mood = d => { p.morale = clamp(p.morale + d, 0, 100); };
    switch (k) {
      case 'gamble': if (opt === 0) { if (roll(st, 50)) { p.cash += 6; res = 'The paymaster comes back with double the stake: +$6k.'; } else { p.cash -= 6; res = 'The house wins: -$6k.'; } } else res = 'Nothing ventured.'; break;
      case 'preacher': if (opt === 0) { mood(5); res = 'A quiet Sunday: morale +5.'; } else { p.cash -= 2; mood(9); res = 'A revival under canvas: morale +9.'; } break;
      case 'gunfight': if (p.crew.u >= 2) { mood(1); res = 'The guards break it up.'; } else if (opt === 0) { p.cash -= 4; p.crew.u++; st.pool.u--; res = 'A new guard company keeps the peace.'; } else { mood(-5); loseGangs(st, p, 1); res = 'Two men are buried and a gang quits: morale -5.'; } break;
      case 'swindle': if (opt === 0) { p.cash -= 5; if (roll(st, 33)) { p.cash += 15; res = 'Astonishingly, the deed is good: it resells for $15k.'; } else res = 'The deed is worthless: -$5k.'; } else res = 'He is on the next stage out.'; break;
      case 'whiskey': if (opt === 0) { p.cash -= 2; mood(8); for (const w in st.turn.wp) st.turn.wp[w] = Math.floor(st.turn.wp[w] * 0.9); res = 'A long night: morale +8, slow work today.'; } else { mood(-3); res = 'The creek smells of whiskey: morale -3.'; } break;
      case 'newsman': {
        const lead = active(st).every(q => q.trackN <= p.trackN);
        if (opt === 0) { p.cash -= 1; p.news.push({ v: lead ? 2 : 1, until: st.round + 2 }); res = `The story runs: share price +${lead ? 2 : 1}.`; }
        else if (opt === 1) { p.cash -= 3; p.news.push({ v: 3, until: st.round + 2 }); res = 'A glowing story: share price +3.'; } else res = 'No story this time.'; break;
      }
      case 'medicine': if (p.doctor) { mood(2); res = 'The doctor exposes the quack: morale +2.'; } else if (opt === 0) { p.cash -= 1; mood(3); res = 'The tonic is mostly alcohol: morale +3.'; } else res = 'The show moves on.'; break;
      case 'saloon': if (opt === 0) { p.cash -= 2; mood(6); res = 'Drinks on the company: morale +6.'; } else { mood(-2); res = 'Grumbling in the bunk cars: morale -2.'; } break;
      case 'cholera': if (p.doctor) res = p.doctorName + "'s quarantine holds: nobody is lost."; else if (opt === 0) { p.cash -= 4; loseGangs(st, p, 1); mood(-4); res = 'A contract doctor saves most of them: a gang lost, morale -4.'; } else { loseGangs(st, p, 2); mood(-10); res = 'Two gangs are lost to the fever: morale -10.'; } break;
      case 'strike': if (p.morale >= 60) res = 'The talk goes nowhere.'; else if (opt === 0) { p.cash -= Math.max(1, Math.ceil(gangCount(p) / 4)); mood(6); res = 'A bonus settles it: morale +6.'; } else { mood(-8); if (roll(st, 50)) { for (const w in st.turn.wp) st.turn.wp[w] = Math.floor(st.turn.wp[w] / 2); st.turn.struck = true; res = 'They walk off for the day: work halved, morale -8.'; } else res = 'They grumble back to work: morale -8.'; } break;
      case 'fire': { const f = opt === 0 ? 2 : 4; if (opt === 1) p.cash -= 3; const lt = Math.floor(p.stock.timber / f), li = Math.floor(p.stock.ties / f); p.stock.timber -= lt; p.stock.ties -= li; res = `The fire is out: ${lt} timber and ${li} ties lost.`; break; }
      case 'excursion': if (opt === 0) { p.cash -= 3; p.news.push({ v: 2, until: st.round + 2 }); if (p.uninsp.length) p.inspector = true; res = 'Champagne at end of track: share price +2' + (p.uninsp.length ? ', and the inspector is on his way.' : '.'); } else res = 'They ride another line.'; break;
      case 'goldfever': if (opt === 0) { p.cash -= 2; res = 'A bonus holds the crews.'; } else { loseGangs(st, p, 2); res = 'Two gangs head for the diggings.'; } break;
      case 'hunters': if (opt === 0) { p.cash -= 2; p.stock.food += 6; const n = H_N[p.head]; if (n) { const N = st.nations[n - 1]; N.mood[pid] = clamp(N.mood[pid] - 1, -10, 10); } res = '+6 food.'; } else res = 'The hunters ride on.'; break;
      case 'contractors': if (opt === 0) { p.cash -= 6; p.crew.g += 3; res = '+3 graders.'; } else res = 'They find work elsewhere.'; break;
      case 'landrush': st.turn.rush = true; res = 'Grant land sells at double price this turn.'; break;
      case 'paycar': if (p.crew.u >= 2) res = 'The guards drive the road agents off.'; else { const l = Math.min(p.cash, 6); p.cash -= l; res = `They get away with $${l}k.`; } break;
      case 'telegraph': p.news.push({ v: 1, until: st.round + 3 }); res = 'Share price +1.'; break;
    }
    p.cash = Math.max(0, p.cash);
    fx(st, 'card', { pid, k, opt, label: o.label, res }); log(st, `${p.short}: ${CARDS[k].name}. ${res}`);
    st.discard.push(k); st.card = null; st.turn.step = 'act';
  }

  // ---------- end of the turn, the round, payday ----------
  function nextTurn(st) {
    st.card = null;
    const idx = st.order.indexOf(st.turn.pid);
    for (let k = idx + 1; k < st.order.length; k++) { const q = st.players[st.order[k]]; if (!q.out) return startTurn(st, q.id); }
    endRound(st);
  }
  function endRound(st) {
    const S = season(st), ps = active(st);
    fx(st, 'payday', { round: st.round });
    // income
    for (const p of ps) {
      const brk = incomeBreak(st, p.id), lp = { cash0: p.cash, inc: {}, out: {} };
      let inc = 0; for (const b of brk) { inc += b.v; lp.inc[b.k] = (lp.inc[b.k] || 0) + b.v; }
      p.cash += inc; p.lastIncome = inc; p.lastPay = lp;
      for (const [c] of contractsOf(st, p.id)) if (c.left < 90) c.left--;
      if (p.inspector) {
        let b = 0; for (const h of p.uninsp) { b += bondOf(st, h); if (p.adv && p.adv[h]) { b -= p.adv[h]; delete p.adv[h]; } }
        // the 1864 amendment: two thirds of the bond in advance for a graded hex in the high country
        let adv = 0; const j = p.job; if (j && highCountry(j.hex) && j.need.G === 0 && !(p.adv && p.adv[j.hex])) { adv = Math.floor(j.bond * 2 / 3); p.adv = p.adv || {}; p.adv[j.hex] = adv; b += adv; }
        if (p.scandalHit > 0) { b = Math.floor(b / 2); p.scandalHit--; } b = Math.max(0, b - 1); p.cash += b; p.bonds += b; lp.inc.bonds = b;
        fx(st, 'bonds', { pid: p.id, v: b, n: p.uninsp.length, adv }); log(st, `The inspector passes ${p.uninsp.length} hexes of ${p.short} track${adv ? ' and the grading at the railhead' : ''}: bonds of $${b}k.`); p.uninsp = []; p.inspector = false;
      }
      if (inc) fx(st, 'income', { pid: p.id, v: inc });
    }
    // payday
    const broke = [];
    for (const p of ps) {
      const d = dues(st, p.id); p.lastDues = d.total; const lp = p.lastPay || (p.lastPay = { cash0: p.cash, inc: {}, out: {} }); const c0 = p.cash;
      if (p.cash < d.interest) { // the bank takes what there is and marks a missed payday
        p.cash = 0; p.missed++; p.stats.missed++; st.stats.missed++; p.morale = clamp(p.morale - 10, 0, 100);
        fx(st, 'missed', { pid: p.id, lost: {}, interest: true }); log(st, `${p.lname} can't meet the interest on its loans${p.missed >= 2 ? ' again. The bank forecloses' : '. One more missed payday and the bank forecloses'}.`, true);
        if (p.missed >= 2) broke.push(p.id); continue;
      }
      p.cash -= d.interest;
      if (p.cash >= d.wages) { p.cash -= d.wages; p.missed = 0; }
      else {
        p.cash = 0; p.missed++; p.stats.missed++; st.stats.missed++;
        p.morale = clamp(p.morale - 20, 0, 100); const lost = {}; for (const k of GANGS) { const n = Math.floor(p.crew[k] / 3); if (n) { p.crew[k] -= n; st.pool[k] += n; lost[k] = n; } } p.strike = 1;
        fx(st, 'missed', { pid: p.id, lost }); log(st, `${p.lname} misses payroll! A third of the crews walk off${p.missed >= 2 ? ', and it is the second time running' : ''}.`, true);
        if (p.missed >= 2) { broke.push(p.id); continue; }
      }
      // upkeep, annuities, cavalry
      st.sites.forEach((s, k) => { if (s.owner !== p.id || !s.built) return; const u = FACIL[MAP.sites[k].kind].upkeep; if (p.cash >= u) { p.cash -= u; s.idle = false; } else { s.idle = true; } });
      st.nations.forEach((N, k) => { if (!N.treaty[p.id]) return; const a = Math.ceil(N.inf / 2); if (p.cash >= a) p.cash -= a; else { N.treaty[p.id] = false; N.mood[p.id] = clamp(N.mood[p.id] - 4, -10, 10); fx(st, 'treatyBroken', { pid: p.id, nat: k }); log(st, `${p.short} misses the annuity: the treaty with the ${NAT[k].name} is broken.`, true); } });
      if (p.cavalry) { if (p.cash >= 4) p.cash -= 4; else { p.cavalry = false; log(st, `${p.short} can't pay for the cavalry; the troopers ride back to the forts.`); } }
      lp.out = { interest: d.interest, wages: d.wages, upkeep: d.upkeep, annuity: d.annuity, cavalry: d.cavalry, paid: c0 - p.cash };
      const tight = p.missed > 0 || (p.cash < Math.max(3, Math.ceil(d.total * 0.15)) && p.loans >= creditLimit(st, p.id) - 1);
      if (tight) { p.near++; p.stats.near++; st.stats.near++; fx(st, 'tight', { pid: p.id, cash: p.cash, due: d.total }); }
      st.stats.minCash[p.id] = Math.min(st.stats.minCash[p.id], p.cash);
      // receivership: a line at its credit limit that lays no track for FORECLOSE paydays running is taken by its bondholders
      if (p.loans >= creditLimit(st, p.id) && p.cash < 10 && p.lastTrackN != null && p.trackN === p.lastTrackN) { if (season(st) !== 3) p.idle = (p.idle || 0) + 1; } else p.idle = 0; // winter holds the count
      p.lastTrackN = p.trackN;
      if (p.idle >= FORECLOSE) { log(st, `The bondholders foreclose: the ${p.lname} has laid no track in ${FORECLOSE} paydays at its credit limit.`, true); broke.push(p.id); continue; }
      if (p.idle === FORECLOSE - 1) { fx(st, 'tight', { pid: p.id, cash: p.cash, due: d.total, warn: true }); log(st, `The bondholders are restless: the ${p.lname} is at its credit limit and has laid no track for ${p.idle} paydays. Lay track or repay a loan by next payday, or they foreclose.`, true); }
      // scandal
      if (p.scandal && roll(st, p.scandal * 8)) { const fine = Math.min(p.cash, 6 * p.scandal); p.cash -= fine; p.news.push({ v: -3, until: st.round + 2 }); p.morale = clamp(p.morale - 5, 0, 100); p.scandalHit = 1; fx(st, 'scandal', { pid: p.id, fine }); log(st, `Scandal! A Congressional committee exposes the ${p.lname}'s construction contracts. Fine $${fine}k; shares fall.`, true); p.scandal = 0; }
    }
    for (const id of broke) bankrupt(st, id);
    if (st.phase !== 'play') return;
    // food, morale, desertion, defection
    for (const p of active(st)) {
      const need = foodNeed(p); let hungry = 0;
      if (p.stock.food < need) { // the commissary sells what is missing at the rush price, if there is cash
        const miss = need - p.stock.food, pr = price(st, p.id, 'food', true), n = Math.min(miss, Math.floor(p.cash / pr));
        if (n > 0) { p.cash -= n * pr; p.stock.food += n; fx(st, 'commissary', { pid: p.id, n, v: n * pr }); if (p.lastPay) p.lastPay.out.food = n * pr; }
      }
      if (p.stock.food >= need) p.stock.food -= need; else { hungry = need ? Math.round(100 * (need - p.stock.food) / need) : 0; p.stock.food = 0; }
      p.hungry = hungry; let dm = PAY[p.pay].mood - Math.round(15 * hungry / 100);
      if (p.crew.c * 8 >= gangCount(p)) dm += 3; if (p.doctor) dm += 3; dm += Math.min(3, myTowns(st, p.id).filter(t => t.inv.church).length);
      dm += Math.min(2, linkedFeats(st, p.id, 'mission').length) + (nearFeat('hot', p.head, 2) ? 2 : 0);
      p.morale = clamp(p.morale + dm, 0, 100);
      if (p.morale < 30) { const lost = {}; for (const k of GANGS) { const n = Math.floor(p.crew[k] / 5); if (n) { p.crew[k] -= n; st.pool[k] += n; lost[k] = n; } } if (Object.keys(lost).length) { fx(st, 'desert', { pid: p.id, lost }); log(st, `${p.short}'s men desert: morale is ${p.morale}.`); } }
    }
    for (const a of active(st)) if (a.morale >= 65) for (const b of active(st)) { if (b === a || b.morale > 35) continue; const moved = {}; for (const k of GANGS) if (b.crew[k] >= 3) { b.crew[k]--; a.crew[k]++; moved[k] = 1; } if (Object.keys(moved).length) { fx(st, 'defect', { from: b.id, to: a.id, crew: moved }); log(st, `Crews leave the ${b.short} for the better-run ${a.short} camp.`); } }
    // nations: moods drift, raids
    raids(st);
    // camps: disease; towns: growth, decline, fire, disease, drought
    for (const p of active(st)) {
      if (!p.doctor) { let ch = 8 + (S === 1 ? 8 : 0) + (p.hungry ? 6 : 0) + (tkey(p.head) === 'marsh' || H_R[p.head] ? 6 : 0); if (roll(st, ch)) { const lost = loseGangs(st, p, 2); p.morale = clamp(p.morale - 10, 0, 100); fx(st, 'disease', { pid: p.id, lost }); log(st, `Typhoid in the ${p.short} camp: two gangs lost, morale -10.`, true); } }
    }
    landEvents(st, S);
    st.towns.forEach((t, k) => {
      if (t.dead) return; const p = st.players[t.owner]; if (!p || p.out) return;
      const boom = dist(t.hex, p.head) <= 6, nInv = INV_KEYS.filter(x => t.inv[x]).length, cap = nInv >= 2 ? 5 : 3;
      if (boom && t.level < cap && t.lots !== st.round) { t.level++; fx(st, 'grow', { town: k, level: t.level }); }
      else if (!boom && !t.inv.depot && !t.hub && nInv < 2) { t.level--; fx(st, 'decline', { town: k, level: t.level }); if (t.level > 0) log(st, `The railhead has moved on: ${t.name} is emptying out.`); }
      if (t.level > 0 && !t.inv.tower && roll(st, 6)) { t.level--; fx(st, 'townHit', { town: k, why: 'fire' }); log(st, `Fire sweeps ${t.name}.`); }
      if (t.level > 0 && !t.inv.doctor && roll(st, S === 1 ? 12 : 6)) { t.level--; fx(st, 'townHit', { town: k, why: 'disease' }); log(st, `Disease in ${t.name}.`); }
      if (t.level > 0 && S === 1 && desert(t.hex) && !t.inv.tower && roll(st, 30)) { t.level--; fx(st, 'townHit', { town: k, why: 'drought' }); log(st, `Drought: ${t.name}'s wells run dry.`); }
      if (t.level <= 0) { t.level = 0; t.dead = true; fx(st, 'townDead', { town: k }); log(st, `${t.name} is a ghost town.`, true); }
      checkHub(st, k);
    });
    // share news expires; the labour pool grows (Mormon contractors near Salt Lake City)
    for (const p of st.players) p.news = p.news.filter(n => n.until >= st.round + 1);
    for (const k of GANGS) st.pool[k] = Math.min(Math.ceil(st.poolBase[k] * 1.5), st.pool[k] + Math.max(1, Math.round(st.poolBase[k] / 4)));
    const slc = MAP.cities.find(c => c.name === 'Salt Lake City'); if (slc && active(st).some(p => dist(p.head, slc.hex) <= 6)) st.pool.g += 3;
    // leader tracking
    const wl = active(st).map(p => [p.id, wealth(st, p.id).total]).sort((a, b) => b[1] - a[1]); if (wl.length && wl[0][0] !== st.stats.leader) { if (st.stats.leader >= 0) st.stats.leadChanges++; st.stats.leader = wl[0][0]; }
    // next season
    if (st.round >= st.opts.rounds) return deadline(st);
    st.round++;
    const S2 = season(st);
    fx(st, 'season', { round: st.round, season: S2, year: year(st) });
    log(st, `${SEASONS[S2]} ${year(st)}.`, true);
    for (const p of st.players) p.snow = false;
    if (S2 === 3) for (const p of active(st)) { const [, lat] = lonLat(p.head); if ((highCountry(p.head) || lat > 41) && roll(st, REG[p.head] === 4 ? 50 : 35)) { p.stock.food -= Math.floor(p.stock.food / 4); p.morale = clamp(p.morale - 6, 0, 100); p.lateHalf = true; p.snow = highCountry(p.head) || (p.job && highCountry(p.job.hex)) || false; fx(st, 'blizzard', { pid: p.id, hex: p.head, snow: p.snow }); log(st, `Blizzard at the ${p.short} railhead: ${p.snow ? 'snowbound in the high country, ' : ''}food spoiled, the supply trains stuck.`, true); } }
    if (st.auction) { st.turn = { pid: -1, step: 'auction', acts: [], wp: { G: 0, L: 0, B: 0, X: 0 }, sp: 0 }; fx(st, 'auction', { lots: st.auction.lots.length }); return; }
    beginRound(st);
  }
  function beginRound(st) {
    // the first player rotates
    st.order.push(st.order.shift());
    const first = st.order.find(id => !st.players[id].out);
    startTurn(st, first);
  }
  // the land itself: spring floods on the rivers, prairie fires, dust storms in the Basin, rockslides in the mountains
  function landEvents(st, S) {
    for (const p of active(st)) {
      const R0 = REG[p.head];
      if (S === 0) { // spring floods: a washout channel (35%) or any river bridge of yours (5%)
        let hit = null; for (let i = 0; i < NH && !hit; i++) { if (st.track[i] !== p.id + 1 || !H_R[i]) continue; const w = st.hidden && st.hidden[i] === 'wash'; if (roll(st, w ? 35 : H_R[i] >= 2 ? 5 : 0)) hit = { i, w }; }
        if (hit) { const c = Math.min(p.cash, hit.w ? 4 : 2); p.cash -= c; p.morale = clamp(p.morale - 2, 0, 100); if (p.lastPay) p.lastPay.out.events = (p.lastPay.out.events || 0) + c; fx(st, 'flood', { pid: p.id, hex: hit.i, cost: c }); log(st, `Spring flood: the ${riverName(hit.i) || 'river'} takes out a ${p.short} bridge. Repairs $${c}k.`, true); }
      }
      if (R0 === 1 && S === 1 && roll(st, 8)) { const lt = Math.floor(p.stock.timber / 3), li = Math.floor(p.stock.ties / 3); p.stock.timber -= lt; p.stock.ties -= li; fx(st, 'landEvent', { pid: p.id, hex: p.head, ev: 'fire' }); log(st, `Prairie fire at the ${p.short} railhead: ${lt} timber and ${li} ties burn.`); }
      if (R0 === 3 && S === 1 && p.stock.water > 1 && roll(st, 12)) { const lw = Math.floor(p.stock.water / 2); p.stock.water -= lw; fx(st, 'landEvent', { pid: p.id, hex: p.head, ev: 'dust' }); log(st, `A dust storm fouls the ${p.short} water tanks: ${lw} water lost.`); }
      if ((R0 === 2 || R0 === 4) && S === 0 && p.job && highCountry(p.job.hex) && roll(st, 8)) { p.job.need.G += 2; fx(st, 'landEvent', { pid: p.id, hex: p.job.hex, ev: 'slide' }); log(st, `Spring thaw: a rockslide buries the ${p.short} grade. Grading +2 on the hex.`); }
    }
  }
  function raids(st) {
    st.nations.forEach((N, k) => {
      for (const p of active(st)) {
        // moods drift: treaties warm, cavalry and hunting cool
        if (N.treaty[p.id]) N.mood[p.id] = clamp(N.mood[p.id] + 1, -10, 6);
        const touches = NAT_HEX[k].some(i => st.track[i] === p.id + 1);
        if (p.cavalry && touches) N.mood[p.id] = clamp(N.mood[p.id] - 1, -10, 10);
        st.sites.forEach((s, j) => { if (s.owner === p.id && s.built && MAP.sites[j].kind === 'game' && H_N[MAP.sites[j].hex] === k + 1 && k <= 3) N.mood[p.id] = clamp(N.mood[p.id] - 1, -10, 10); });
        if (N.mood[p.id] > -4) continue;
        const reach = dist(p.head, NAT_HEX[k][0]) < 40 && (NAT_HEX[k].some(i => dist(i, p.head) <= 3) || myTowns(st, p.id).some(t => NEAR_NAT[k][t.hex]) || touches);
        if (!reach) continue;
        let ch = -N.mood[p.id] * 7 + N.inf * 2 - 5 * p.crew.u - (nearFeat('fort', p.head, 2) ? 10 : 0); if (p.cavalry) ch = Math.floor(ch / 2); ch = clamp(ch, 0, 80);
        if (!roll(st, ch)) continue;
        st.stats.raids++; p.stats.raids++;
        if (p.cavalry && roll(st, 50)) { N.inf = Math.max(1, N.inf - 1); N.mood[p.id] = clamp(N.mood[p.id] - 1, -10, 10); fx(st, 'raid', { pid: p.id, nat: k, target: 'beaten', hex: p.head }); log(st, `The cavalry turns back a ${NAT[k].name} war party at the ${p.short} line. The ${NAT[k].name} will remember.`, true); continue; }
        const towns = myTowns(st, p.id).filter(t => NEAR_NAT[k][t.hex]);
        let target = ri(st, 4); if (target === 2 && !towns.length) target = 1;
        if (target === 0) { const lost = {}; for (const g of GOODS) { const n = Math.floor(p.stock[g] / 3); if (n) { p.stock[g] -= n; lost[g] = n; } } fx(st, 'raid', { pid: p.id, nat: k, target: 'stock', hex: p.head, lost }); log(st, `${NAT[k].name} warriors strike the ${p.short} railhead in answer to the track on their land: a third of the stock burns.`, true); }
        else if (target === 1) { const lost = loseGangs(st, p, 1); p.morale = clamp(p.morale - 8, 0, 100); fx(st, 'raid', { pid: p.id, nat: k, target: 'camp', hex: p.head, lost }); log(st, `${NAT[k].name} warriors raid the ${p.short} grading camp. A gang is lost; morale -8.`, true); }
        else if (target === 2) { const t = towns[ri(st, towns.length)], ti = st.towns.indexOf(t); if (t.inv.fort) { fx(st, 'raid', { pid: p.id, nat: k, target: 'fort', town: ti, hex: t.hex }); log(st, `A ${NAT[k].name} war party rides on ${t.name}, but the fort holds.`); } else { t.level = Math.max(0, t.level - 2); fx(st, 'raid', { pid: p.id, nat: k, target: 'town', town: ti, hex: t.hex }); log(st, `${NAT[k].name} warriors burn part of ${t.name}.`, true); if (t.level === 0) { t.dead = true; fx(st, 'townDead', { town: ti }); log(st, `${t.name} is abandoned.`, true); } } }
        else { p.lateHalf = true; fx(st, 'raid', { pid: p.id, nat: k, target: 'train', hex: p.head }); log(st, `${NAT[k].name} warriors tear up track behind the ${p.short} railhead: the next supply train is held up.`, true); }
      }
    });
  }
  // ---------- bankruptcy and the sealed-bid auction ----------
  function bankrupt(st, pid) {
    const p = st.players[pid]; if (p.out) return;
    p.out = true; p.outRound = st.round; st.stats.bankrupt++; p.job = null;
    for (const k of GANGS) { st.pool[k] += p.crew[k]; p.crew[k] = 0; }
    p.doctor = false; p.cavalry = false;
    st.nations.forEach(N => { N.treaty[pid] = false; N.passage[pid] = false; });
    (st.contracts || []).forEach(c => { if (c.owner === pid) { c.owner = -1; c.left = 0; } }); p.plan = null;
    fx(st, 'bankrupt', { pid }); log(st, `${p.lname} is bankrupt. Its crews scatter, its shares are worthless, and its assets go to auction.`, true);
    const lots = [];
    st.towns.forEach((t, k) => { if (t.owner === pid && !t.dead) lots.push({ kind: 'town', town: k, name: t.name, value: townValue(t), min: Math.max(1, Math.floor(townValue(t) * 0.4)) }); });
    st.sites.forEach((s, k) => { if (s.owner === pid && s.built) { const v = Math.floor(FACIL[MAP.sites[k].kind].build / 2) + 2; lots.push({ kind: 'site', site: k, name: `${FACIL[MAP.sites[k].kind].name} at ${MAP.sites[k].name}`, value: v, min: Math.max(1, Math.floor(v * 0.4)) }); } });
    let lv = 0; for (const L of st.land[pid]) lv += landValue(st, L.hex, L.paid); lv += p.grant;
    if (lv > 0) lots.push({ kind: 'land', from: pid, name: `${p.short} land: ${st.land[pid].length} parcels and ${p.grant} grant sections`, value: lv, min: Math.max(1, Math.floor(lv * 0.4)) });
    const still = active(st);
    if (st.opts.n === 4 && still.length && (!still.some(q => q.dir === 'E') || !still.some(q => q.dir === 'W')) && st.players.some(q => q.out && q.dir !== still[0].dir && q.trackN > 0)) log(st, `No ${still[0].dir === 'E' ? 'western' : 'eastern'} line is left. The race now is to reach the bankrupt lines' abandoned track: the first to join it takes the whole route.`, true);
    else if (st.opts.n === 2 || !still.some(q => q.dir === 'E') || !still.some(q => q.dir === 'W')) {
      if (st.opts.n === 2 && still.length) return endGame(st, [still[0].id], 'bankrupt', `${p.lname} is bankrupt: ${still[0].lname} has the race to itself.`);
      if (!still.length) return endGame(st, [], 'allbroke', 'Every line is bankrupt.');
      if (st.opts.n === 4) return endGame(st, [], 'oneside', 'No line is left on one side: there will be no golden spike.');
    }
    if (lots.length && still.length) {
      if (!st.auction) st.auction = { lots: [], bids: {}, queue: [] };
      st.auction.lots.push(...lots); st.auction.queue = st.order.filter(id => !st.players[id].out);
    }
  }
  function resolveAuction(st) {
    const A = st.auction, out = [];
    A.lots.forEach((L, k) => {
      let best = null;
      for (const pid of A.queue) { const b = (A.bids[pid] || {})[k] || 0; if (b < L.min) continue; const q = st.players[pid]; if (b > q.cash) continue; if (!best || b > best.b || (b === best.b && q.cash < st.players[best.pid].cash)) best = { pid, b }; }
      if (!best) { out.push({ lot: k, name: L.name, pid: null }); return; }
      const q = st.players[best.pid]; q.cash -= best.b;
      if (L.kind === 'town') st.towns[L.town].owner = best.pid;
      if (L.kind === 'site') st.sites[L.site].owner = best.pid;
      if (L.kind === 'land') { st.land[best.pid].push(...st.land[L.from]); st.land[L.from] = []; q.grant += st.players[L.from].grant; st.players[L.from].grant = 0; }
      out.push({ lot: k, name: L.name, pid: best.pid, v: best.b });
    });
    // the bankrupt players' leftovers go to the bank
    for (const p of st.players) if (p.out) { for (const t of st.towns) if (t.owner === p.id) t.dead = true; st.land[p.id] = []; p.grant = 0; st.sites.forEach(s => { if (s.owner === p.id) s.owner = -1; }); }
    fx(st, 'auctionDone', { res: out, bids: A.bids });
    for (const r of out) log(st, r.pid == null ? `No bid for ${r.name}: it goes to the bank.` : `${st.players[r.pid].short} wins ${r.name} for $${r.v}k.`, true);
    st.auction = null;
    beginRound(st);
  }
  // ---------- the end ----------
  function deadline(st) {
    const ps = active(st);
    if (st.opts.n === 2) { let best = null; for (const p of ps) { const c = pathCost(st, p.id, 'goal'); if (!best || c < best.c) best = { c, pid: p.id }; } return endGame(st, best ? [best.pid] : [], 'deadline', best ? `Congress's deadline: the ${st.players[best.pid].lname} is closest to the Pacific and wins the charter.` : 'The deadline passes.'); }
    let best = null;
    if (!ps.some(p => p.dir === 'E') || !ps.some(p => p.dir === 'W')) { for (const p of ps) for (const o of meetable(st, p.id)) { const c = pathCost(st, p.id, o); if (!best || c < best.c) best = { c, pid: p.id }; } return endGame(st, best ? [best.pid] : [], 'deadline', best ? `Congress's deadline: the ${st.players[best.pid].lname} is closest to the abandoned road and takes the whole route.` : 'The deadline passes.'); }
    for (const e of ps.filter(p => p.dir === 'E')) for (const w of ps.filter(p => p.dir === 'W')) { const c = pathCost(st, e.id, w.id); if (!best || c < best.c) best = { c, e: e.id, w: w.id }; }
    if (!best) return endGame(st, [], 'deadline', 'The deadline passes with no line to meet.');
    endGame(st, [best.e, best.w], 'deadline', `Congress's deadline: it names the meeting point between the ${st.players[best.e].lname} and the ${st.players[best.w].lname}.`);
  }
  function endGame(st, lines, why, text, at) {
    st.phase = 'over'; st.winLines = lines; st.why = why; st.stats.connected = lines.slice();
    if (why === 'spike' || why === 'pacific') for (const l of lines) { st.players[l].cash += COMPLETE; log(st, `The government pays the ${st.players[l].lname} $${COMPLETE}k for finishing.`, true); }
    const sc = st.players.map(p => Object.assign({ pid: p.id }, wealth(st, p.id, true)));
    sc.sort((a, b) => b.total - a.total || a.pid - b.pid);
    st.final = sc; st.winner = sc[0].pid;
    fx(st, 'over', { lines, why, at: at == null ? null : at, winner: st.winner });
    log(st, text, true); log(st, `${st.players[st.winner].lname} ends the richest, worth $${sc[0].total}k.`, true);
  }
  // cheapest remaining build cost for a line to the Pacific goal ('goal') or to another line's track (its pid)
  function pathCost(st, pid, to) {
    const p = st.players[pid], dir = p.dir, D = new Float64Array(NH).fill(1e12), heap = [];
    const push = (i, d) => { heap.push([d, i]); let n = heap.length - 1; while (n > 0) { const m = (n - 1) >> 1; if (heap[m][0] <= heap[n][0]) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let n = 0; for (;;) { const l = n * 2 + 1, r = l + 1; let m = n; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
    for (let i = 0; i < NH; i++) if (st.track[i] === pid + 1) { D[i] = 0; push(i, 0); }
    while (heap.length) {
      const [d, i] = pop(); if (d > D[i]) continue;
      if (to === 'goal' ? GOAL.has(i) : (st.track[i] === to + 1 || NBR[i].some(j => st.track[j] === to + 1))) return d;
      for (const j of NBR[i]) { if (!passable(j)) continue; const o = st.track[j]; if (o && o !== pid + 1 && o !== to + 1) continue; const c = o ? 0 : reqCost(req(j, 0), dir); const nd = d + c; if (nd < D[j]) { D[j] = nd; push(j, nd); } }
    }
    return 1e9;
  }

  // ---------- a hex in dollars ----------
  // wages per work point (a gang does 2 points a round): graders and layers $0.5k, bridge gangs and blasters $1k (west
  // blasters $0.5k)
  const WORK_PRICE = (p, k) => (k === 'X' ? (p.dir === 'W' ? 0.5 : 1) : k === 'B' ? 1 : 0.5);
  function natFeeEst(st, pid, i) {
    const n = H_N[i]; if (!n) return { fee: 0 }; const N = st.nations[n - 1], nm = NAT[n - 1].name;
    if (H_F[i] & 1) return { fee: 0, block: true, sacred: true, nat: n - 1, name: nm, how: 'sacred' };
    if (N.treaty[pid]) return { fee: 0, nat: n - 1, name: nm, how: 'treaty' };
    const pf = 1 + Math.floor(N.inf / 3); if (N.passage[pid]) return { fee: pf, nat: n - 1, name: nm, how: 'passage' };
    if (N.mood[pid] >= -3) return { fee: pf, nat: n - 1, name: nm, how: 'deal' };
    return { fee: 0, nat: n - 1, name: nm, how: 'force', risk: true };
  }
  // what one hex costs this seat, item by item (the hover card): wages for the work, the stock at today's prices, the
  // nation's fee; and the bond it earns
  function costBreak(st, pid, i, S) {
    const p = st.players[pid], R = reqAt(st, i, S == null ? season(st) : S, pid); if (!R || !p) return null;
    const work = [], kit = []; let tot = 0;
    for (const k of ['G', 'B', 'X', 'L']) if (R[k]) { const d = R[k] * WORK_PRICE(p, k); work.push({ k, n: R[k], d }); tot += d; }
    for (const g in R.stock) if (R.stock[g]) { const pr = price(st, pid, g, false); kit.push({ g, n: R.stock[g], pr, d: pr * R.stock[g] }); tot += pr * R.stock[g]; }
    const nat = natFeeEst(st, pid, i); tot += nat.fee;
    return { R, work, kit, nat, total: Math.round(tot), bond: bondOf(st, i) };
  }

  // ---------- route choices: 2 to 4 genuinely different ways for the next stretch ----------
  // Pure, and uses only what the state shows this seat (pass ET.view(state, pid)): the public map, the features
  // everyone can see, what this seat's surveyors and scouts have found, the nations' moods and the rivals' track.
  // Candidates come from different aims (cheapest, fastest, richest, round the nations) and from waypoints (passes,
  // cities, contracts, features, and a ring of compass points ten hexes out); the ones whose first stretch differs most
  // are kept, each summed up: hexes, dollars, rounds with your crews, bridges, tunnels, nations, resources, towns,
  // contracts, hazards, bonds, how much is unscouted, and what is left to the goal after it.
  const ROUTE_COL = ['#f08a3c', '#4fc3f7', '#c77dff', '#9be15d'];
  const roMemo = new Map();
  function dijk(src, W, stop) {
    const D = new Float64Array(NH).fill(1e12), prev = new Int32Array(NH).fill(-1), heap = [];
    const push = (i, d) => { heap.push([d, i]); let n = heap.length - 1; while (n > 0) { const m = (n - 1) >> 1; if (heap[m][0] <= heap[n][0]) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let n = 0; for (;;) { const l = n * 2 + 1, r = l + 1; let m = n; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
    for (const [i, d] of src) { D[i] = d; push(i, d); }
    let end = -1;
    // node weights: entering hex j costs W[j]. Run from the goal (each source seeded with its own weight) it gives the
    // cost to go from any hex, counting that hex, and prev[] points the way on toward the goal.
    while (heap.length) { const [d, i] = pop(); if (d > D[i]) continue; if (stop && stop[i]) { end = i; break; } for (const j of NBR[i]) { const w = W[j]; if (!(w < 1e9)) continue; const nd = d + w; if (nd < D[j]) { D[j] = nd; prev[j] = i; push(j, nd); } } }
    return { D, prev, end };
  }
  function routeOptions(st, pid, o) {
    o = o || {}; const p = st.players[pid]; if (!p || p.out || st.phase !== 'play') return null;
    const L = o.len || 12, S0 = season(st) === 1 ? 1 : 0, start = p.job ? p.job.hex : p.head;
    const sc = st.scouted && st.scouted[pid] || [];
    const key = [st.gid, pid, st.round, st.players.map(q => q.trackN + (q.out ? 'x' : '')).join(','), start, sc.length, (st.pub || []).length, st.nations.map(N => (N.treaty[pid] ? 1 : 0) + (N.passage[pid] ? 2 : 0) + ':' + N.mood[pid] + ':' + N.inf).join(','), haulExtra(st, p), REG[p.head], L, p.crew.g + '.' + p.crew.l + '.' + p.crew.b + '.' + p.crew.x + '.' + p.morale, (st.contracts || []).map(c => c.owner).join('')].join('|');
    if (roMemo.has(key)) return roMemo.get(key);
    // targets: the Pacific, or each line this one could meet (a real choice: whom to meet)
    const TG = []; let tgtName = 'the Pacific';
    if (st.opts.n === 2) { const isT = new Uint8Array(NH); for (const g of GOAL) if (!st.track[g]) isT[g] = 1; TG.push({ isT, line: null, name: 'the Pacific' }); }
    else { const M = meetable(st, pid); if (!M.length) return null; tgtName = M.length === 1 ? `the ${st.players[M[0]].short} track` : 'the lines from the other coast'; for (const m of M) { const isT = new Uint8Array(NH); let any = false; for (let i = 0; i < NH; i++) { if (st.track[i] !== m + 1) continue; for (const j of NBR[i]) if (passable(j) && !st.track[j]) { isT[j] = 1; any = true; } } if (any) TG.push({ isT, line: m, name: `the ${st.players[m].short} track` }); } }
    if (!TG.length) return null;
    // what each hex costs, three ways
    const pr = {}; for (const g of GOODS) pr[g] = price(st, pid, g, false);
    const D = new Float64Array(NH), Wc = new Float64Array(NH).fill(1e12), Wf = new Float64Array(NH).fill(1e12), Wr = new Float64Array(NH).fill(1e12), Wa = new Float64Array(NH).fill(1e12), REQ = new Array(NH);
    const bonus = new Float64Array(NH);
    MAP.cities.forEach(c => { bonus[c.hex] += c.traffic * 6; for (const j of NBR[c.hex]) bonus[j] += c.traffic * 3; });
    CONTRACTS.forEach((c, k) => { if (st.contracts && st.contracts[k].owner >= 0) return; const v = Math.min(12, c.pay * 4); bonus[c.hex] += v; for (const j of NBR[c.hex]) bonus[j] += v / 2; });
    for (const h of FEAT_HEXES) { const v = { coal: 4, timber: 4, spring: 4, mormon: 4, butte: 3, hot: 1.5, fort: 1, mission: 1.5, post: 1 }[FEAT[h]] || 0; if (v) { bonus[h] += v; for (const j of NBR[h]) bonus[j] += v / 2; } }
    for (const k in st.hidden || {}) if (hiddenAt(st, +k, pid) === 'gold') { bonus[+k] += 12; for (const j of NBR[+k]) bonus[j] += 8; }
    for (let i = 0; i < NH; i++) {
      if (!passable(i)) continue; const t = st.track[i];
      if (t === pid + 1) { Wc[i] = Wf[i] = Wr[i] = Wa[i] = 0.3; continue; } if (t) continue;
      const R = reqAt(st, i, S0, pid); if (!R) continue; const nf = natFeeEst(st, pid, i); if (nf.block) continue;
      let d = 0; for (const k of ['G', 'B', 'X', 'L']) d += R[k] * WORK_PRICE(p, k); for (const g in R.stock) d += R.stock[g] * pr[g];
      d += nf.fee; REQ[i] = R; D[i] = d;
      const risk = nf.risk ? 8 : 0, work = R.G + R.L + R.B * 1.5 + R.X * 2;
      Wc[i] = d + 1.5 + risk; Wf[i] = work * 0.9 + d * 0.15 + 3 + risk; Wr[i] = Math.max(0.5, d + 1.5 + risk - bonus[i] - (TOWN_SITE.has(i) ? 1.5 : 0)); Wa[i] = d + 1.5 + (H_N[i] && !st.nations[H_N[i] - 1].treaty[pid] ? 14 : 0) + risk;
    }
    if (p.job) { Wc[start] = Wf[start] = Wr[start] = Wa[start] = 0; }
    const src = [[start, 0]], tracePrev = (prev, end) => { const out = []; for (let i = end; i !== -1 && i !== start; i = prev[i]) out.push(i); return out.reverse(); };
    const cands = [];
    const addPath = (path, why, tg) => {
      const s = []; for (const h of path) { if (st.track[h] || h === start) { if (s.length) break; continue; } s.push(h); if (s.length >= L) break; }
      if (!s.length) return; let tot = 0, n = 0; for (const h of path) if (!st.track[h] && h !== start) { tot += Wc[h]; n++; } cands.push({ path, stretch: s, tot, n, why, tg });
    };
    for (const tg of TG) for (const [W, why] of [[Wc, 'cheap'], [Wf, 'fast'], [Wr, 'rich'], [Wa, 'around']]) { const r = dijk(src, W, tg.isT); if (r.end >= 0) addPath(tracePrev(r.prev, r.end), why, tg); }
    if (!cands.length) { roMemo.set(key, null); return null; }
    // waypoints: forward from the start and back from each goal, both on the cheapest costs
    const fw = dijk(src, Wc, null);
    const wps = new Set(); for (const [h] of MAP.passes) wps.add(h); MAP.cities.forEach(c => wps.add(c.hex)); CONTRACTS.forEach(c => wps.add(c.hex)); FEAT_HEXES.forEach(h => wps.add(h));
    for (const k in st.hidden || {}) if (hiddenAt(st, +k, pid) === 'gold') wps.add(+k);
    for (let i = 0; i < NH; i++) { const d = dist(i, start); if ((d === 7 || d === 10) && (i % 2 === 0)) wps.add(i); }
    const best = Math.min(...cands.map(c => c.tot));
    for (const tg of TG) {
      const tsrc = []; for (let i = 0; i < NH; i++) if (tg.isT[i]) tsrc.push([i, Wc[i]]); const bk = dijk(tsrc, Wc, null), via = [];
      for (const h of wps) { const d = dist(h, start); if (d < 4 || d > 20 || tg.isT[h] || st.track[h]) continue; const tot = fw.D[h] + bk.D[h] - Wc[h]; if (!(tot < best * 1.6 + 30)) continue; via.push([tot, h]); }
      via.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      for (const [, h] of via.slice(0, TG.length > 1 ? 25 : 40)) { const a = tracePrev(fw.prev, h), b = []; for (let i = bk.prev[h]; i !== -1; i = bk.prev[i]) { b.push(i); if (tg.isT[i]) break; } addPath(a.concat(b), 'via', tg); }
    }
    cands.sort((a, b) => a.tot - b.tot || a.stretch[0] - b.stretch[0]);
    const ov = (a, b) => { const B = new Set(b); let n = 0; for (const h of a) if (B.has(h)) n++; return n / Math.min(a.length, b.length); };
    const pick = (maxOv, maxCost) => { const out = []; for (const c of cands) { if (c.tot > best * maxCost + 25) continue; if (c.stretch.length < Math.min(L, 4) && c.n > c.stretch.length) continue; if (out.every(x => ov(x.stretch, c.stretch) <= maxOv && dist(x.stretch[x.stretch.length - 1], c.stretch[c.stretch.length - 1]) >= 2)) out.push(c); if (out.length >= 4) break; } return out; };
    let chosen = pick(0.4, 1.5); if (chosen.length < 3) { const more = pick(0.6, 1.9); if (more.length > chosen.length) chosen = more; }
    if (TG.length > 1) for (const tg of TG) if (!chosen.some(c => c.tg === tg)) { const c = cands.find(x => x.tg === tg && x.tot <= best * 1.5 + 25 && chosen.every(y => ov(y.stretch, x.stretch) <= 0.6)); if (c) { if (chosen.length >= 4) chosen.pop(); chosen.push(c); } }
    chosen.sort((a, b) => a.tot - b.tot);
    // sum each one up
    const m = (p.morale >= 75 ? 1.2 : p.morale >= 50 ? 1 : p.morale >= 30 ? 0.8 : 0.5), rate = k => Math.max(1, p.crew[k]) * 2 * m; // (at least one gang: you would hire it)
    const known = new Set(sc.concat(st.survey[pid] || []));
    const opts = chosen.map((c, idx) => {
      const s = c.stretch, o2 = { id: 'ABCD'[idx], col: ROUTE_COL[idx], tgt: c.tg.line, toward: c.tg.name, hexes: s, len: s.length, cost: 0, bridges: 0, tunnels: 0, cuts: 0, hc: 0, bond: 0, water: 0, unscouted: 0, nations: [], feats: [], cities: [], contracts: [], sites: [], hidden: [], townSites: 0, hazards: [], income: 0, why: c.why, regions: [] };
      let G = 0, Lw = 0, B = 0, X = 0, flood = 0; const nat = {}, near = new Set(), reg = {};
      for (const h of s) {
        const R = REQ[h]; o2.cost += D[h]; G += R.G; Lw += R.L; B += R.B; X += R.X; o2.water += R.stock.water; o2.bond += bondOf(st, h);
        if (R.parts.includes('bridge')) o2.bridges++; if (R.tunnel) o2.tunnels++; else if (R.parts.includes('cut')) o2.cuts++; if (highCountry(h)) o2.hc++;
        if (H_R[h] >= 2) flood++; if (!known.has(h)) o2.unscouted++; if (TOWN_SITE.has(h)) o2.townSites++; if (REG[h]) reg[REG[h]] = (reg[REG[h]] || 0) + 1;
        const nf = natFeeEst(st, pid, h); if (nf.nat != null) { const q = nat[nf.nat] || (nat[nf.nat] = { k: nf.nat, name: nf.name, n: 0, how: nf.how, fee: 0 }); q.n++; q.fee += nf.fee; }
        near.add(h); for (const j of NBR[h]) near.add(j);
      }
      for (const h of near) {
        if (FEAT[h] && !touchesOwn(st, pid, h)) o2.feats.push({ h, code: FEAT[h], name: FEAT_NAME[h] });
        if (CITY_AT[h] != null && !touchesOwn(st, pid, h)) { o2.cities.push(CITY_AT[h]); o2.income += MAP.cities[CITY_AT[h]].traffic; }
        if (CONTRACT_AT[h] != null && st.contracts && st.contracts[CONTRACT_AT[h]].owner < 0) o2.contracts.push(CONTRACT_AT[h]);
        if (SITE_AT[h] != null && siteVisible(st, pid, SITE_AT[h]) && st.sites[SITE_AT[h]].owner < 0) o2.sites.push(SITE_AT[h]);
        const hd = hiddenAt(st, h, pid); if (hd) o2.hidden.push({ h, kind: hd }); if (hd === 'gold') o2.income += 3; if (hd === 'wash' && s.includes(h)) flood += 3;
      }
      o2.feats.forEach(f => { if (f.code === 'butte') o2.income += 1; });
      o2.cost = Math.round(o2.cost); o2.nations = Object.values(nat);
      o2.regions = Object.keys(reg).sort((a, b) => reg[b] - reg[a]).map(k => REGION[k].short);
      const t = (n, r) => (n ? (r > 0 ? n / r : 99) : 0); o2.rounds = Math.max(1, Math.ceil(Math.max(t(G, rate('g')), t(Lw, rate('l')), t(B, rate('b')), t(X, rate('x'))) * (o2.hc ? 1.15 : 1)));
      o2.toGo = Math.max(0, Math.round(c.tot - s.reduce((q, h) => q + Wc[h], 0))); o2.goLen = c.n;
      if (o2.hc) o2.hazards.push(`${o2.hc} hex${o2.hc === 1 ? '' : 'es'} of high country: half pace in winter, snowbound risk`);
      if (flood) o2.hazards.push('spring flood risk on the river crossings');
      if (o2.water) o2.hazards.push(`${o2.water} load${o2.water === 1 ? '' : 's'} of water to haul`);
      for (const q of o2.nations) { const N = st.nations[q.k]; if (q.how === 'force') o2.hazards.push(`${q.name} land and they are angry (mood ${N.mood[pid]}): only by force, raids to follow`); else if (N.mood[pid] <= -4) o2.hazards.push(`the ${q.name} may raid`); }
      for (const x of o2.hidden) if (x.kind === 'quick' && s.includes(x.h)) o2.hazards.push('quicksand found');
      // a name a person can say
      const pass = s.find(h => PASS[h]), city = o2.cities[0], fe = o2.feats.find(f => ['butte', 'mine', 'fort', 'post', 'mormon', 'mission', 'hot'].includes(f.code));
      const rv = {}; for (const h of s) if (H_R[h]) { const n = riverName(h); if (n) rv[n] = (rv[n] || 0) + 1; } const river = Object.keys(rv).sort((a, b) => rv[b] - rv[a])[0];
      const bigNat = o2.nations.slice().sort((a, b) => b.n - a.n)[0];
      const tk = {}; for (const h of s) tk[tkey(h)] = (tk[tkey(h)] || 0) + 1; const dom = Object.keys(tk).sort((a, b) => tk[b] - tk[a])[0];
      o2.name = pass ? `over ${PASS[pass]}` : city != null ? `via ${MAP.cities[city].name}` : river && rv[river] >= 3 ? `along the ${river}` : fe ? `by ${fe.name}` : bigNat && bigNat.n >= 3 ? `across ${bigNat.name} land` : `through the ${TERRAIN_NAME[dom].toLowerCase()}`;
      o2.meet = TG.length > 1 ? ` to meet the ${st.players[c.tg.line].short}` : '';
      o2.row = s.reduce((q, h) => q + ((h / COLS) | 0), 0) / s.length; o2.col0 = s.reduce((q, h) => q + (h % COLS), 0) / s.length;
      return o2;
    });
    // names must differ: add the compass where two match
    const meanRow = opts.reduce((q, x) => q + x.row, 0) / Math.max(1, opts.length);
    opts.forEach(x => { if (opts.some(y => y !== x && y.name === x.name && y.meet === x.meet)) x.name += x.row < meanRow - 0.3 ? ' (north)' : x.row > meanRow + 0.3 ? ' (south)' : ' (middle)'; x.dir = x.row < meanRow - 1 ? 'the northern way' : x.row > meanRow + 1 ? 'the southern way' : 'the middle way'; });
    opts.forEach(x => { if (opts.some(y => y !== x && y.name === x.name && y.meet === x.meet)) x.name += ' ' + x.id; });
    opts.forEach(x => { x.name += x.meet; });
    // tags
    const tag = (f, t, lowest) => { if (opts.length < 2) return; const v = opts.map(f), b = lowest ? Math.min(...v) : Math.max(...v); if (!lowest && b <= 0) return; const w = opts.filter((x, i) => v[i] === b); if (w.length === 1) w[0].tags = (w[0].tags || []).concat(t); };
    tag(x => x.cost / x.len, 'cheapest a hex', true); tag(x => x.cost + x.toGo, 'cheapest to the goal', true); tag(x => x.goLen, 'shortest to the goal', true); tag(x => x.rounds / x.len, 'fastest', true); tag(x => x.income + x.contracts.length * 2 + x.feats.filter(f => ['coal', 'timber', 'spring', 'mormon'].includes(f.code)).length, 'most income', false); tag(x => x.hazards.length, 'fewest risks', true);
    const res = { key, start, toward: tgtName, opts };
    if (roMemo.size > 60) roMemo.clear(); roMemo.set(key, res); return res;
  }

  // ---------- the money: the next paydays, and every way to raise cash now ----------
  function pendingBonds(st, p, all) { if (!p.inspector && !all) return 0; let b = 0; for (const h of p.uninsp) { b += bondOf(st, h); if (p.adv && p.adv[h]) b -= p.adv[h]; } const j = p.job; if (j && highCountry(j.hex) && j.need.G === 0 && !(p.adv && p.adv[j.hex])) b += Math.floor(j.bond * 2 / 3); if (p.scandalHit > 0) b = Math.floor(b / 2); return Math.max(0, b - (b ? 1 : 0)); }
  function forecast(st, pid) {
    const p = st.players[pid], d = dues(st, pid), inc = incomeEst(st, pid), bonds = pendingBonds(st, p), allB = pendingBonds(st, p, true);
    const foodMiss = Math.max(0, foodNeed(p) - p.stock.food), food = foodMiss * price(st, pid, 'food', true);
    const now = { cash: p.cash, inc, bonds, dues: d, food, need: d.total + food, have: p.cash + inc + bonds, inspect: p.inspector ? 0 : allB };
    now.left = now.have - now.need;
    const food2 = foodNeed(p) * price(st, pid, 'food', false);
    const next = { inc, need: d.total + food2, have: Math.max(0, now.left) + inc }; next.left = next.have - next.need;
    return { now, next, credit: creditLimit(st, pid) - p.loans };
  }
  function surplusGoods(st, pid) {
    const p = st.players[pid], keep = { rails: 6, ties: 6, spikes: 3, timber: 4, powder: 3, water: 3, coal: 0, food: 0 }, f = fuelNeed(st, pid);
    const plan = (p.plan && p.plan.hexes || []).filter(h => !st.track[h]).slice(0, 3); if (plan.length) { for (const g in keep) keep[g] = 0; for (const h of plan) { const R = reqAt(st, h, season(st), pid); if (R) for (const g in R.stock) keep[g] += R.stock[g]; } }
    keep.coal = f.coal * 2; keep.water = Math.max(keep.water, f.water * 2); keep.food = foodNeed(p) * 2;
    const out = {}; for (const g of GOODS) { const x = p.stock[g] - (keep[g] || 0); if (x > 0) out[g] = x; } return out;
  }
  // [{ k, ico, label, gain (thousands, now or at payday), when, cost (what it costs you), a (the move) }]
  function moneyWays(st, pid) {
    const p = st.players[pid], o = [], add = (k, ico, label, gain, when, cost, a) => o.push({ k, ico, label, gain, when, cost, a });
    const allB = pendingBonds(st, p, true);
    if (!p.inspector && allB > 0) add('inspect', '🏛️', `Call the inspector: bonds for ${p.uninsp.length} hex${p.uninsp.length === 1 ? '' : 'es'}`, allB, 'at payday', 'his $1k fee (out of the bonds)', { t: 'inspect' });
    for (const k of contractsOpen(st, pid)) { const C = CONTRACTS[k]; add('contract', CONTRACT_KIND[C.kind].ico, `Sign ${C.name}`, C.pay, 'a round' + (C.rounds < 90 ? `, ${C.rounds} rounds` : ', for good'), `$${C.fee}k to sign now`, { t: 'contract', k }); }
    for (const t of myTowns(st, pid)) { const k = st.towns.indexOf(t); if (t.lots !== st.round && t.level >= 1) add('lots', '🏡', `Auction town lots in ${t.name}`, lotValue(st, t), 'now', 'the town does not grow this payday', { t: 'lots', town: k }); }
    const bumped = (st.land[pid] || []).filter(L => landValue(st, L.hex, L.paid) > L.paid); if (bumped.length) { const v = bumped.reduce((q, L) => q + landValue(st, L.hex, L.paid), 0); add('land', '🗺️', `Sell ${bumped.length} parcel${bumped.length === 1 ? '' : 's'} of land the track has raised`, v, 'now', 'no more gain if a town comes', { t: 'sellLand', hex: bumped[0].hex }); }
    if (p.grant > 0) add('grant', '📜', `Sell ${p.grant} sections of grant land`, p.grant * grantPrice(st, pid), 'now', `$${p.grant}k of score at the end`, { t: 'sellGrant', n: p.grant });
    const sur = surplusGoods(st, pid), sv = sellValue(st, pid, sur); if (sv >= 2) add('goods', '📦', `Sell surplus stock (${fmtGoods(sur)})`, sv, 'now', 'half what it cost', { t: 'sellGoods', goods: sur });
    if (p.loans < creditLimit(st, pid)) add('loan', '🏦', `Borrow (loan ${p.loans + 1} of ${creditLimit(st, pid)})`, 10, 'now', `interest $1k a round per 2 loans; share price falls`, { t: 'loan' });
    if (p.sh[pid] > 3) add('share', '📈', 'Sell one of your own shares', Math.floor(sharePrice(st, pid) * 9 / 10), 'now', 'gives away $8k+ if your line wins', { t: 'sellShare', line: pid });
    for (const q of st.players) if (q.id !== pid && p.sh[q.id] && !q.out) add('share', '📈', `Sell a ${q.short} share`, Math.floor(sharePrice(st, q.id) * 9 / 10), 'now', 'its payout if that line wins', { t: 'sellShare', line: q.id });
    if (p.pay > 0) add('pay', '✂️', `Cut to ${PAY[p.pay - 1].name}`, Math.max(1, wagesOf(p) - Math.ceil(wagesOf(Object.assign({}, p, { pay: p.pay - 1 })))), 'every payday', `morale ${PAY[p.pay - 1].mood > 0 ? '+' : ''}${PAY[p.pay - 1].mood} a round instead of ${PAY[p.pay].mood > 0 ? '+' : ''}${PAY[p.pay].mood}`, { t: 'pay', level: p.pay - 1 });
    if (!(st.turn && st.turn.pid === pid && st.turn.skim)) add('skim', '🤫', 'Skim from the construction contract', 4, 'now', `scandal risk +8% a payday (fine, shares fall)`, { t: 'skim' });
    return o;
  }

  // ---------- what each seat may see ----------
  function view(st, pid) {
    const v = upgrade(clone(st)), over = st.phase === 'over';
    if (!over) {
      v.rng = 0; v.seed = 0; v.deck = v.deck.map(() => -1);
      v.land = v.land.map((L, k) => (k === pid ? L : []));
      v.found = v.found.map((L, k) => (k === pid ? L : []));
      v.players.forEach((p, k) => { if (k !== pid) { p.persona = null; p.plan = null; } p.scandalSeen = k === pid ? p.scandal : null; if (k !== pid) p.scandal = 0; });
      // the land's secrets: only what this seat's surveyors and scouts have found, and what track has laid bare
      if (v.hidden) { const known = new Set((v.scouted && v.scouted[pid] || []).concat(v.pub || [])), h = {}; for (const k in v.hidden) if (known.has(+k)) h[k] = v.hidden[k]; v.hidden = h; }
      if (v.scouted) v.scouted = v.scouted.map((L, k) => (k === pid ? L : []));
      if (v.auction) v.auction.bids = Object.fromEntries(Object.keys(v.auction.bids).map(k => [k, +k === pid ? v.auction.bids[k] : {}]));
      v.fxq = v.fxq.filter(f => f.priv == null || f.priv === pid).map(f => (f.kind === 'auctionDone' ? Object.assign({}, f, { bids: null }) : f));
      v.log = v.log.filter(l => l.priv == null || l.priv === pid);
    }
    v.viewer = pid;
    return v;
  }
  const stripVis = st => st; // kept for symmetry with other shelf engines

  const ET = {
    MAP, NH, COLS, ROWS, T, TK, TERRAIN_NAME, RIVER_NAME, GOODS, GOOD_NAME, PRICE, GANGS, GANG, ORIGINS, PAY, BOND, SEASONS, LINES, FACIL, INVEST, INV_KEYS, PERSONAS, PERSONA_KEYS, CARDS, CARD_KEYS, NAT, NAT_HEX, NEAR_NAT, LENGTH, DOCTORS, PASS, CITY_AT, SITE_AT, GOAL,
    H_T, H_E, H_R, H_W, H_N, H_F, NBR,
    newGame, legal, check, apply, actor, view, stripVis, foodNeed, wageOf, SPIKE_MULT, SPIKE_PAY, COMPLETE, CAL_AID, aidOf, FORECLOSE, meetable, bondOf, BOND2, OMAHA2, STOCKTON4, START_ADJ,
    req, reqCost, permit, sellValue, missingFor, canTown, cardOpts, dues, incomeEst, wealth, sharePrice, shareValue, landPrice, landValue, grantPrice, creditLimit, price, orderCost, fuelNeed, workMult, wagesOf, gangCount,
    townIncome, townValue, trafficOf, linkedCities, linkedSite, siteVisible, frontier, surveyFrontier, ownTrack, touchesOwn, townAt, surveyedBy, trackNear, anySurveyNear, highCountry, passable, desert, tkey,
    dist, hexXY, lonLat, haulExtra, haulDist, describeHex, riverName, pathCost, season, year, myTowns, active, jobCanWork, nearNation, fmtGoods, fmtCrew, natLandName, waterTowers,
    // the land, the route choices and the money (v2)
    FEAT, FEAT_NAME, FEAT_HEXES, FEATS, HIDDEN_KINDS, REG, REGION, regionOf, GRADE_NAME, gradeOf, H_REL, TOWN_SITE, CONTRACTS, CONTRACT_KIND, CONTRACT_AT, ROUTE_COL, SCOUT_SP, SCOUT_RANGE, SCOUT_R,
    reqAt, hiddenAt, genHidden, within, upgrade, costBreak, natFeeEst, routeOptions, forecast, moneyWays, incomeBreak, pendingBonds, surplusGoods, contractsOpen, contractsOf, contractPay, featGoods, linkedFeats, linkedGold, sightsOf, goldOf, lotValue, nearFeat, regionPrice
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = ET; else root.ET = ET;
})(typeof window !== 'undefined' ? window : globalThis);
