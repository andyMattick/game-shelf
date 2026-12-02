/* Midnight Manor — rules engine and bots.
 * Pure game logic: no DOM. Works in the browser (window.MM) and in Node (module.exports).
 * The whole game is one JSON state; apply(state, playerId, action) returns the next state.
 * Randomness comes from a seeded generator stored in the state, so every screen agrees. */
(function (root) {
  'use strict';

  // ---------- geometry ----------
  const SIDES = ['N', 'E', 'S', 'W'];
  const DX = { N: 0, E: 1, S: 0, W: -1 };
  const DY = { N: -1, E: 0, S: 1, W: 0 };
  const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' };
  const BOUNDS = { x0: -3, x1: 3, y0: -4, y1: 0 };
  const FLOORS = ['Cellar', 'Ground Floor', 'Upper Floor'];
  const ACTIONS_PER_TURN = 3;
  const MAX_ROUNDS = 45;

  const rotSide = (s, r) => SIDES[(SIDES.indexOf(s) + r) % 4];
  const inBounds = (x, y) => x >= BOUNDS.x0 && x <= BOUNDS.x1 && y >= BOUNDS.y0 && y <= BOUNDS.y1;

  // ---------- content ----------
  const OBJECTS = {
    bookcase: 'Bookcase', piano: 'Grand Piano', clock: 'Grandfather Clock', fireplace: 'Fireplace',
    armchair: 'Armchair', bed: 'Canopy Bed', wardrobe: 'Wardrobe', desk: 'Writing Desk',
    trunk: 'Steamer Trunk', barrel: 'Barrels', mirror: 'Gilded Mirror', armor: 'Suit of Armor',
    painting: 'Portrait', globe: 'Globe', crates: 'Crates', statue: 'Statue'
  };

  // floor: 0 cellar, 1 ground, 2 upper.  doors: base door sides (rotated to fit when placed)
  const TILES = [
    { name: 'Foyer', floor: 1, doors: 'NESW', objects: ['clock', 'mirror'], style: 'foyer' },
    { name: 'Library', floor: 1, doors: 'NES', objects: ['bookcase', 'globe', 'armchair'], style: 'library' },
    { name: 'Music Room', floor: 1, doors: 'NS', objects: ['piano', 'painting'], style: 'music' },
    { name: 'Dining Hall', floor: 1, doors: 'NESW', objects: ['fireplace', 'armor', 'painting'], style: 'dining' },
    { name: 'Study', floor: 1, doors: 'NE', objects: ['desk', 'bookcase', 'globe'], style: 'study' },
    { name: 'Parlor', floor: 1, doors: 'NEW', objects: ['armchair', 'fireplace', 'mirror'], style: 'parlor' },
    { name: 'Portrait Gallery', floor: 1, doors: 'NS', objects: ['painting', 'statue', 'armor'], style: 'gallery' },
    { name: 'Kitchen', floor: 1, doors: 'NES', objects: ['barrel', 'crates', 'clock'], style: 'kitchen' },
    { name: 'Master Bedroom', floor: 2, doors: 'NE', objects: ['bed', 'wardrobe', 'mirror'], style: 'bedroom' },
    { name: 'Nursery', floor: 2, doors: 'NS', objects: ['trunk', 'painting'], style: 'nursery' },
    { name: 'Guest Room', floor: 2, doors: 'NES', objects: ['bed', 'desk'], style: 'guest' },
    { name: 'Attic', floor: 2, doors: 'NE', objects: ['trunk', 'crates', 'armor'], style: 'attic' },
    { name: 'Observatory', floor: 2, doors: 'NS', objects: ['globe', 'desk', 'clock'], style: 'observatory' },
    { name: 'Dressing Room', floor: 2, doors: 'NEW', objects: ['wardrobe', 'mirror'], style: 'dressing' },
    { name: 'Billiard Room', floor: 2, doors: 'NESW', objects: ['armchair', 'painting', 'clock'], style: 'billiard' },
    { name: 'Ballroom', floor: 2, doors: 'NESW', objects: ['piano', 'statue'], style: 'ballroom' },
    { name: 'Wine Cellar', floor: 0, doors: 'NES', objects: ['barrel', 'crates'], style: 'wine' },
    { name: 'Storeroom', floor: 0, doors: 'NE', objects: ['crates', 'trunk', 'wardrobe'], style: 'store' },
    { name: 'Furnace Room', floor: 0, doors: 'NS', objects: ['fireplace', 'barrel'], style: 'furnace' },
    { name: 'Old Vault', floor: 0, doors: 'NESW', objects: ['statue', 'trunk'], style: 'vault' },
    { name: 'Workshop', floor: 0, doors: 'NEW', objects: ['desk', 'crates', 'clock'], style: 'workshop' },
    { name: 'Alchemy Lab', floor: 0, doors: 'NE', objects: ['bookcase', 'desk', 'globe'], style: 'alchemy' },
    { name: 'Pantry', floor: 0, doors: 'NS', objects: ['barrel', 'bookcase'], style: 'pantry' },
    { name: 'Armory', floor: 0, doors: 'NES', objects: ['armor', 'statue', 'bed'], style: 'armory' }
  ];

  const PETS = {
    dog: { name: 'Biscuit', color: '#e8a33d' },
    cat: { name: 'Mittens', color: '#8f7bd6' },
    bunny: { name: 'Clover', color: '#e57aa6' },
    fox: { name: 'Ember', color: '#e2603a' }
  };

  // search cards: 'o:<object>' or special 's:<kind>'
  const SPECIALS = {
    magnifier: { name: 'Magnifying Glass', text: 'Search any object in your room.' },
    swap: { name: 'Switcheroo', text: 'Trade a random Search card with an explorer in your room.' },
    pounce: { name: 'Pounce', text: 'Startle an explorer in your room: they lose 1 action on their next turn.' },
    pickpocket: { name: 'Sticky Paws', text: 'Steal a random Search card from an explorer in your room.' },
    sprint: { name: 'Second Wind', text: 'Costs 1 action, gives you 2 more.' }
  };
  // clue cards
  const CLUES = {
    chest: { name: 'Treasure Chest!', text: 'A locked chest appears in this room.', keep: false },
    cobweb: { name: 'Cobwebs', text: 'Nothing here but dust.', keep: false },
    lantern: { name: 'Lantern', text: 'Draw 2 Search cards.', keep: false },
    swap: { name: 'Trapdoor', text: 'You drop through the floor into a random room.', keep: false },
    pounce: { name: 'Draft', text: 'A cold draft blows you back to the Foyer.', keep: false },
    key: { name: 'Key', text: 'Try it on a chest in your room.', keep: true },
    passage: { name: 'Secret Passage', text: 'Open a passage from this room to any room.', keep: true },
    stealT: { name: 'Grab the Loot', text: 'Snatch the chest and key from an explorer in your room.', keep: true },
    pickAll: { name: 'Butterfingers', text: 'Take a random clue card from every explorer in your room.', keep: true }
  };
  const NUM_KEYS = 10, NUM_CHESTS = 7, NUM_GOLD = 2;

  // ---------- rng ----------
  function rand(st) { // mulberry32 on st.seed
    st.seed = (st.seed + 0x6D2B79F5) | 0;
    let t = st.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  // the bots' own random stream: made once from the seed at the start, never drawn by the game, so a bot's choice doesn't
  // depend on the rolls and shuffles still to come (no peeking) and a bot never changes the state. Old saves use 0.
  const fmix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h | 0; };
  const botSeed = st => st.botSeed | 0;
  const rint = (st, n) => Math.floor(rand(st) * n);
  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = rint(st, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---------- setup ----------
  function newGame(opts) {
    const seed = (opts.seed != null ? opts.seed : (Math.random() * 2 ** 31)) | 0;
    const st = {
      v: 0, seed, phase: 'play', round: 1, turn: 0, actions: ACTIONS_PER_TURN,
      players: [], rooms: [], pile: [], searchDeck: [], searchDiscard: [], clueDeck: [], clueDiscard: [],
      chests: [], passages: [], pending: null, log: [], fx: { seq: 0 }, winner: null, lastRoll: null
    };
    st.gid = seed; // fixed game id: the seed itself changes with every random roll
    st.botSeed = fmix(seed ^ 0x9E3779B9); // the bots' own noise (see botSeed)
    const used = new Set();
    (opts.players || []).slice(0, 4).forEach((p, i) => {
      let pet = p.pet && PETS[p.pet] && !used.has(p.pet) ? p.pet : Object.keys(PETS).find(k => !used.has(k));
      used.add(pet);
      st.players.push({ id: i, name: (p.name || PETS[pet].name).slice(0, 16), pet, bot: !!p.bot, cid: p.cid || null,
        room: 0, hand: [], clues: [], carrying: null });
    });
    if (st.players.length < 2) throw new Error('Need at least 2 explorers.');

    // map: foyer at (0,0) ground floor; its S door is the front door
    st.rooms.push(makeRoom(st, 0, 0, 0, 0, 1));
    st.rooms[0].doors.S = 'front';
    st.pile = shuffle(st, TILES.map((_, i) => i).slice(1));

    // search deck: 3 of each object + specials
    for (const o of Object.keys(OBJECTS)) for (let i = 0; i < 3; i++) st.searchDeck.push('o:' + o);
    const spec = { magnifier: 4, swap: 2, pounce: 2, pickpocket: 3, sprint: 3 };
    for (const k in spec) for (let i = 0; i < spec[k]; i++) st.searchDeck.push('s:' + k);
    shuffle(st, st.searchDeck);

    // clue deck
    for (let i = 0; i < NUM_CHESTS; i++) st.clueDeck.push('chest');
    for (let i = 1; i <= NUM_KEYS; i++) st.clueDeck.push('key' + i);
    const cl = { cobweb: 8, passage: 3, stealT: 2, pickAll: 1, swap: 2, lantern: 3, pounce: 1 };
    for (const k in cl) for (let i = 0; i < cl[k]; i++) st.clueDeck.push(k);
    shuffle(st, st.clueDeck);

    // chests: 2 key numbers each; every key opens at least one chest; 2 hold gold
    const slots = shuffle(st, [...Array(NUM_KEYS)].map((_, i) => i + 1).concat(shuffle(st, [...Array(NUM_KEYS)].map((_, i) => i + 1)).slice(0, NUM_CHESTS * 2 - NUM_KEYS)));
    const gold = new Set(shuffle(st, [...Array(NUM_CHESTS).keys()]).slice(0, NUM_GOLD));
    for (let c = 0; c < NUM_CHESTS; c++) st.chests.push({ id: c, gold: gold.has(c), keys: [], state: 'deck', room: null, owner: null, key: null, tried: [] });
    // distribute slots so a chest never gets the same number twice
    let ci = 0;
    for (const n of slots) {
      let tries = 0;
      while ((st.chests[ci].keys.length >= 2 || st.chests[ci].keys.includes(n)) && tries < 20) { ci = (ci + 1) % NUM_CHESTS; tries++; }
      st.chests[ci].keys.push(n); ci = (ci + 1) % NUM_CHESTS;
    }
    for (const c of st.chests) while (c.keys.length < 2) { const n = 1 + rint(st, NUM_KEYS); if (!c.keys.includes(n)) c.keys.push(n); }

    for (const p of st.players) for (let i = 0; i < 5; i++) drawSearch(st, p);
    st.turn = rint(st, st.players.length);
    log(st, `🌙 The doors of Midnight Manor creak open. ${st.players[st.turn].name} goes first.`);
    return st;
  }

  function makeRoom(st, tile, rot, x, y, f) {
    const room = { id: st.rooms.length, tile, rot, x, y, f, doors: {} };
    for (const s of TILES[tile].doors) room.doors[rotSide(s, rot)] = 'closed';
    return room;
  }

  // ---------- helpers ----------
  const clone = s => JSON.parse(JSON.stringify(s));
  function log(st, text, who, mine) { const e = { t: text, who: who == null ? null : who, r: st.round }; if (mine) e.me = mine; st.log.push(e); if (st.log.length > 60) st.log.shift(); } // e.me: what the player it happened to sees
  function fx(st, kind, data) { st.fx = Object.assign({ seq: (st.fx.seq || 0) + 1, kind }, data || {}); st.fxq = (st.fxq || []).concat([st.fx]).slice(-12); } // fxq: other screens replay everything they missed
  function roomAt(st, x, y, f) { return st.rooms.find(r => r.x === x && r.y === y && r.f === f) || null; }
  function drawSearch(st, p) {
    if (!st.searchDeck.length) { st.searchDeck = shuffle(st, st.searchDiscard); st.searchDiscard = []; }
    if (st.searchDeck.length) p.hand.push(st.searchDeck.pop());
  }
  function drawClue(st) {
    if (!st.clueDeck.length) { st.clueDeck = shuffle(st, st.clueDiscard); st.clueDiscard = []; }
    return st.clueDeck.pop() || 'cobweb';
  }
  const clueKind = c => (c.startsWith('key') ? 'key' : c);
  const keyNum = c => parseInt(c.slice(3), 10);
  const safe = (st, p) => p.room === 'out' || p.room === 0;
  const tileOf = (st, roomId) => TILES[st.rooms[roomId].tile];
  function roomName(st, id) { return id === 'out' ? 'the front steps' : tileOf(st, id).name; }
  function cardName(c) {
    if (c.startsWith('o:')) return OBJECTS[c.slice(2)];
    if (c.startsWith('s:')) return SPECIALS[c.slice(2)].name;
    if (c.startsWith('key')) return 'Key #' + keyNum(c);
    return CLUES[c] ? CLUES[c].name : c;
  }
  function removeOne(arr, v) { const i = arr.indexOf(v); if (i < 0) return false; arr.splice(i, 1); return true; }

  // rooms reachable in one step through doors/stairs (not passages)
  function neighbors(st, id) {
    if (id === 'out') return [0];
    const out = [];
    for (const s of SIDES) { const d = st.rooms[id].doors[s]; if (typeof d === 'number') out.push(d); }
    return out;
  }
  function pathTo(st, from, goal, usePassages) { // BFS; returns array of room ids after 'from'
    const goalFn = typeof goal === 'function' ? goal : (r => r === goal);
    const prev = new Map([[from, null]]); const q = [from];
    while (q.length) {
      const cur = q.shift();
      if (cur !== from && goalFn(cur)) { const path = []; let c = cur; while (c !== from) { path.unshift(c); c = prev.get(c); } return path; }
      let nb = neighbors(st, cur);
      if (usePassages && st.passages.includes(cur)) nb = nb.concat(st.passages.filter(r => r !== cur));
      for (const n of nb) if (!prev.has(n)) { prev.set(n, cur); q.push(n); }
    }
    return null;
  }

  // ---------- building ----------
  function fitRotation(st, tileIdx, x, y, f, needSide) {
    const t = TILES[tileIdx]; let best = null, bestScore = -1;
    for (let r = 0; r < 4; r++) {
      const sides = [...t.doors].map(s => rotSide(s, r));
      if (!sides.includes(needSide)) continue;
      let score = 0;
      for (const s of sides) { if (s === needSide) continue; const nx = x + DX[s], ny = y + DY[s]; if (!inBounds(nx, ny)) continue; const nb = roomAt(st, nx, ny, f); if (!nb) score += 2; else if (nb.doors[OPP[s]] === 'closed') score += 3; }
      score += rand(st) * 0.5;
      if (score > bestScore) { bestScore = score; best = r; }
    }
    return best;
  }

  function placeFrom(st, from, side) { // returns new room or null (door bricked up)
    const nx = from.x + DX[side], ny = from.y + DY[side];
    if (!inBounds(nx, ny)) { from.doors[side] = 'wall'; return null; }
    const skipped = [];
    let placed = null;
    while (st.pile.length) {
      const idx = st.pile.shift();
      const tf = TILES[idx].floor;
      if (Math.abs(tf - from.f) <= 1 && !roomAt(st, nx, ny, tf) && !(nx === 0 && ny === 0 && tf === 1)) {
        const rot = fitRotation(st, idx, nx, ny, tf, OPP[side]);
        if (rot != null) { placed = makeRoom(st, idx, rot, nx, ny, tf); break; }
      }
      skipped.push(idx);
    }
    st.pile.push(...skipped);
    if (!placed) { from.doors[side] = 'wall'; return null; }
    st.rooms.push(placed);
    from.doors[side] = placed.id; placed.doors[OPP[side]] = from.id;
    // join or seal the new room's other doors on its own floor
    for (const s of SIDES) {
      if (s === OPP[side]) continue;
      const ax = placed.x + DX[s], ay = placed.y + DY[s];
      const nb = inBounds(ax, ay) ? roomAt(st, ax, ay, placed.f) : null;
      if (placed.doors[s] === 'closed') {
        if (!inBounds(ax, ay)) placed.doors[s] = 'wall';
        else if (nb) { if (nb.doors[OPP[s]] === 'closed') { placed.doors[s] = nb.id; nb.doors[OPP[s]] = placed.id; } else placed.doors[s] = 'wall'; }
      } else if (nb && nb.doors[OPP[s]] === 'closed') nb.doors[OPP[s]] = 'wall';
    }
    return placed;
  }

  // ---------- legality ----------
  function current(st) { return st.players[st.turn]; }
  function others(st, pid) { return st.players.filter(p => p.id !== pid); }

  function legal(st, pid) { // list of actions this player may take now
    const A = [];
    if (st.phase !== 'play' || st.turn !== pid) return A;
    const p = st.players[pid];
    if (st.pending) {
      for (const o of pendingTargets(st, pid)) A.push({ t: 'resolve', target: o.id });
      if (!A.length) A.push({ t: 'resolve', target: null });
      return A;
    }
    A.push({ t: 'end' });
    if (st.actions <= 0) return A;
    if (p.room === 'out') { A.push({ t: 'enter' }); return A; }
    const room = st.rooms[p.room];
    for (const n of neighbors(st, p.room)) A.push({ t: 'move', to: n });
    if (p.room === 0) A.push({ t: 'exit' });
    for (const s of SIDES) if (room.doors[s] === 'closed') A.push({ t: 'open', side: s });
    if (st.passages.includes(p.room) && p.carrying == null) for (const r of st.passages) if (r !== p.room) A.push({ t: 'passage', to: r });
    const objs = TILES[room.tile].objects;
    const hasMag = p.hand.includes('s:magnifier');
    for (const o of objs) {
      if (p.hand.includes('o:' + o)) A.push({ t: 'search', obj: o, card: 'o:' + o });
      else if (hasMag) A.push({ t: 'search', obj: o, card: 's:magnifier' });
    }
    const opp = others(st, pid);
    // cards that touch another explorer only work on explorers in your own room
    const here = opp.filter(o => o.room === p.room);
    if (p.hand.includes('s:swap')) for (const o of here) if (o.hand.length && p.hand.length > 1) A.push({ t: 'play', card: 's:swap', target: o.id });
    if (p.hand.includes('s:pounce')) for (const o of here) A.push({ t: 'play', card: 's:pounce', target: o.id });
    if (p.hand.includes('s:pickpocket')) for (const o of here) if (o.hand.length) A.push({ t: 'play', card: 's:pickpocket', target: o.id });
    if (p.hand.includes('s:sprint')) A.push({ t: 'play', card: 's:sprint' });
    for (const c of new Set(p.hand)) A.push({ t: 'rummage', card: c });
    // clue cards in hand
    const chestsHere = st.chests.filter(c => c.state === 'room' && c.room === p.room);
    for (const c of new Set(p.clues)) {
      const k = clueKind(c);
      if (k === 'key' && p.carrying == null) for (const ch of chestsHere) if (!ch.tried.includes(keyNum(c))) A.push({ t: 'clue', card: c, chest: ch.id });
      if (k === 'passage' && p.room !== 0 && p.carrying == null) for (const r of st.rooms) if (r.id !== 0 && r.id !== p.room) A.push({ t: 'clue', card: c, to: r.id });
      if (k === 'stealT') for (const o of here) if (o.carrying != null && !safe(st, o)) A.push({ t: 'clue', card: c, target: o.id });
      if (k === 'pickAll' && here.some(o => !safe(st, o) && o.clues.length)) A.push({ t: 'clue', card: c });
    }
    return A;
  }

  function pendingTargets(st, pid) {
    const p = st.players[pid];
    if (!st.pending) return [];
    return others(st, pid).filter(o => o.room !== 'out' && o.room !== p.room);
  }

  const same = (a, b) => JSON.stringify(Object.keys(a).sort().reduce((o, k) => (o[k] = a[k], o), {})) === JSON.stringify(Object.keys(b).sort().reduce((o, k) => (o[k] = b[k], o), {}));
  function isLegal(st, pid, act) { return legal(st, pid).some(a => same(a, act)); }

  // ---------- apply ----------
  function apply(state, pid, act) {
    if (!isLegal(state, pid, act)) throw new Error('That move is not allowed right now.');
    const st = clone(state);
    const p = st.players[pid];
    const N = p.name;
    st.v++;
    let cost = 1;
    const seq0 = st.fx ? st.fx.seq || 0 : 0, room0 = p.room;

    const arrive = (to) => {
      p.room = to;
      if (p.carrying == null && to !== 'out') {
        const mine = st.chests.find(c => c.state === 'dropped' && c.owner === pid && c.room === to);
        if (mine) { mine.state = 'carried'; mine.room = null; p.carrying = mine.id; log(st, `🧰 ${N} picks the chest back up.`, pid); fx(st, 'pickup', { pid, chest: mine.id }); }
      }
    };

    switch (act.t) {
      case 'end': cost = 0; log(st, `⏭️ ${N} ends the turn.`, pid); st.actions = 0; break;
      case 'resolve': {
        cost = 0; const kind = st.pending.kind; st.pending = null;
        const o = act.target == null ? null : st.players[act.target];
        if (o) {
          if (kind === 'swap') { const a = p.room; arrive(o.room); o.room = a; if (o.carrying == null) { /* chests stay with carriers */ } log(st, `🔄 ${N} swaps places with ${o.name}.`, pid); fx(st, 'swap', { pid, target: o.id }); }
          else { arrive(o.room); log(st, `💨 A draft carries ${N} to ${o.name} in the ${roomName(st, o.room)}.`, pid); fx(st, 'move', { pid }); }
        } else log(st, `🌬️ Nobody to reach. Nothing happens.`, pid);
        break;
      }
      case 'enter': arrive(0); log(st, `🚪 ${N} steps back into the Foyer.`, pid); fx(st, 'move', { pid }); break;
      case 'move': {
        const from = st.rooms[p.room], to = st.rooms[act.to];
        arrive(act.to);
        const stairs = from.f !== to.f;
        log(st, stairs ? `🪜 ${N} takes the stairs ${to.f > from.f ? 'up' : 'down'} to the ${tileOf(st, act.to).name}.` : `👣 ${N} walks into the ${tileOf(st, act.to).name}.`, pid);
        fx(st, 'move', { pid }); break;
      }
      case 'passage': arrive(act.to); log(st, `🕳️ ${N} slips through a secret passage to the ${roomName(st, act.to)}.`, pid); fx(st, 'passage', { pid }); break;
      case 'exit': {
        p.room = 'out';
        if (p.carrying != null) {
          const ch = st.chests[p.carrying];
          ch.state = 'opened'; p.carrying = null;
          if (ch.gold) {
            st.phase = 'over'; st.winner = pid;
            log(st, `🏆 ${N} carries Chest ${ch.id + 1} outside and opens it… GOLD AND JEWELS! ${N} wins!`, pid);
            fx(st, 'reveal', { pid, chest: ch.id, gold: true });
          } else {
            p.clues.push('key' + ch.key); ch.key = null;
            log(st, `🕸️ ${N} opens Chest ${ch.id + 1} outside… only cobwebs and dust. Back inside!`, pid);
            fx(st, 'reveal', { pid, chest: ch.id, gold: false });
          }
        } else { log(st, `🌕 ${N} steps out onto the moonlit front steps.`, pid); fx(st, 'move', { pid }); }
        break;
      }
      case 'open': {
        const room = st.rooms[p.room];
        const roll = rint(st, 6); st.lastRoll = roll; // 0-3 open, 4-5 stuck
        if (roll >= 4) {
          log(st, `🔒 ${N} rattles the ${act.side === 'N' ? 'north' : act.side === 'S' ? 'south' : act.side === 'E' ? 'east' : 'west'} door… it's stuck!`, pid);
          fx(st, 'roll', { pid, open: false, roll, from: room.id, side: act.side });
          break;
        }
        const nr = placeFrom(st, room, act.side);
        if (!nr) { log(st, `🧱 ${N} opens the door to find a brick wall!`, pid); fx(st, 'roll', { pid, open: true, roll, wall: true, from: room.id, side: act.side }); break; }
        const stairs = nr.f !== room.f;
        arrive(nr.id);
        log(st, stairs ? `🪜 ${N} finds a staircase ${nr.f > room.f ? 'up' : 'down'} to the ${TILES[nr.tile].name}!` : `🗝️ ${N} discovers the ${TILES[nr.tile].name}!`, pid);
        fx(st, 'roll', { pid, open: true, roll, room: nr.id, from: room.id, side: act.side });
        break;
      }
      case 'search': {
        removeOne(p.hand, act.card); st.searchDiscard.push(act.card); drawSearch(st, p);
        const clue = drawClue(st);
        const k = clueKind(clue);
        const where = OBJECTS[act.obj];
        if (k === 'chest') {
          const ch = st.chests.find(c => c.state === 'deck');
          if (ch) { ch.state = 'room'; ch.room = p.room; log(st, `🧰 ${N} searches the ${where} and finds Chest ${ch.id + 1}!`, pid); fx(st, 'clue', { room: p.room, pid, clue, chest: ch.id, obj: act.obj }); }
          else { st.clueDiscard.push('cobweb'); log(st, `🕸️ ${N} searches the ${where}: cobwebs.`, pid); fx(st, 'clue', { room: p.room, pid, clue: 'cobweb', obj: act.obj }); }
        } else if (CLUES[k].keep) {
          p.clues.push(clue); log(st, `🔎 ${N} searches the ${where} and pockets something…`, pid, `🔎 You search the ${where} and find ${k === 'key' ? 'Key #' + keyNum(clue) : CLUES[k].name}!`); fx(st, 'clue', { room: p.room, pid, clue, obj: act.obj, secret: true });
        } else {
          st.clueDiscard.push(clue);
          fx(st, 'clue', { room: p.room, pid, clue, obj: act.obj });
          if (k === 'cobweb') log(st, `🕸️ ${N} searches the ${where}: only cobwebs.`, pid);
          else if (k === 'lantern') { drawSearch(st, p); drawSearch(st, p); log(st, `🏮 ${N} finds a lantern in the ${where} and draws 2 Search cards.`, pid); }
          else if (k === 'swap') { // trapdoor: drop into a random room (not the Foyer or this room)
            const opts = st.rooms.filter(r => r.id !== 0 && r.id !== p.room);
            if (opts.length && p.carrying == null) { const to = opts[rint(st, opts.length)].id; arrive(to); log(st, `🕳️ ${N} falls through a trapdoor in the ${where} and lands in the ${roomName(st, to)}!`, pid); fx(st, 'fall', { pid, to }); }
            else log(st, `🕳️ A trapdoor creaks under the ${where}, but ${N} keeps their footing.`, pid);
          } else if (k === 'pounce') { // draft: blown back to the Foyer
            if (p.room !== 0) { arrive(0); log(st, `🌬️ A cold draft from the ${where} blows ${N} all the way back to the Foyer!`, pid); fx(st, 'blown', { pid }); }
            else log(st, `🌬️ A cold draft swirls around ${N}.`, pid);
          }
        }
        break;
      }
      case 'play': {
        const kind = act.card.slice(2); removeOne(p.hand, act.card); st.searchDiscard.push(act.card);
        const o = act.target != null ? st.players[act.target] : null;
        if (kind === 'swap') { const mineC = p.hand.splice(rint(st, p.hand.length), 1)[0], theirs = o.hand.splice(rint(st, o.hand.length), 1)[0]; p.hand.push(theirs); o.hand.push(mineC); log(st, `🔄 ${N} trades a Search card with ${o.name}.`, pid, `🔄 You give ${o.name} ${cardName(mineC)} and get ${cardName(theirs)}.`); fx(st, 'swap', { pid, target: o.id }); }
        else if (kind === 'pounce') { o.slowed = (o.slowed || 0) + 1; log(st, `🐾 ${N} pounces on ${o.name}! ${o.name} loses an action next turn.`, pid); fx(st, 'pounce', { pid, target: o.id }); }
        else if (kind === 'pickpocket') { const c = o.hand.splice(rint(st, o.hand.length), 1)[0]; p.hand.push(c); log(st, `🧤 ${N} swipes a Search card from ${o.name}.`, pid, `🧤 You swipe ${cardName(c)} from ${o.name}.`); fx(st, 'steal', { pid, target: o.id }); }
        else if (kind === 'sprint') { st.actions += 2; log(st, `⚡ ${N} gets a Second Wind (+2 actions).`, pid); fx(st, 'sprint', { pid }); }
        break;
      }
      case 'rummage': removeOne(p.hand, act.card); st.searchDiscard.push(act.card); drawSearch(st, p); log(st, `🎒 ${N} rummages for a new Search card.`, pid); fx(st, 'rummage', { pid }); break;
      case 'clue': {
        const k = clueKind(act.card);
        if (k === 'key') {
          const ch = st.chests[act.chest], n = keyNum(act.card);
          if (ch.keys.includes(n)) {
            removeOne(p.clues, act.card); ch.state = 'carried'; ch.room = null; ch.owner = pid; ch.key = n; p.carrying = ch.id;
            log(st, `🔓 Key #${n} fits Chest ${ch.id + 1}! ${N} claims it. Now get it outside!`, pid); fx(st, 'claim', { pid, chest: ch.id, key: n, room: p.room });
          } else { ch.tried.push(n); log(st, `❌ Key #${n} doesn't fit Chest ${ch.id + 1}.`, pid); fx(st, 'nokey', { pid, chest: ch.id, key: n, room: p.room }); }
        } else if (k === 'passage') {
          removeOne(p.clues, act.card);
          for (const r of [p.room, act.to]) if (!st.passages.includes(r)) st.passages.push(r);
          arrive(act.to);
          log(st, `🕳️ ${N} opens a Secret Passage to the ${roomName(st, act.to)}!`, pid); fx(st, 'passage', { pid });
        } else if (k === 'stealT') {
          removeOne(p.clues, act.card); st.clueDiscard.push(act.card);
          const o = st.players[act.target], ch = st.chests[o.carrying];
          o.carrying = null; ch.state = 'dropped'; ch.room = o.room; ch.owner = pid;
          log(st, `🦹 ${N} snatches the key to Chest ${ch.id + 1} from ${o.name}! The chest waits in the ${roomName(st, o.room)}.`, pid);
          fx(st, 'stealT', { pid, target: o.id, chest: ch.id });
          if (p.room === o.room && p.carrying == null) arrive(p.room);
        } else if (k === 'pickAll') {
          removeOne(p.clues, act.card); st.clueDiscard.push(act.card);
          let n = 0; const got = [];
          for (const o of others(st, pid)) if (o.room === p.room && !safe(st, o) && o.clues.length) { const c = o.clues.splice(rint(st, o.clues.length), 1)[0]; p.clues.push(c); got.push(cardName(c)); n++; }
          log(st, `🫳 Butterfingers! ${N} takes a clue card from ${n} explorer${n === 1 ? '' : 's'}.`, pid, `🫳 Butterfingers! You take ${got.join(' and ') || 'nothing'}.`); fx(st, 'steal', { pid });
        }
        break;
      }
    }

    // what this action picked, on its first effect, so every screen can show the pick and its target before the
    // action plays out (bots are always watchable). Only public facts: never a card from a hidden hand or a key number.
    const first = (st.fxq || []).find(f => f.seq > seq0);
    if (first) { const b = { t: act.t, r: room0 }; for (const k of ['to', 'side', 'obj', 'target', 'chest']) if (act[k] != null) b[k] = act[k]; if (act.t === 'play') b.c = act.card; if (act.t === 'clue') b.c = clueKind(act.card); first.beat = b; }
    if (st.phase === 'play') {
      st.actions -= cost;
      if (st.actions <= 0 && !st.pending) nextTurn(st);
    }
    return st;
  }

  function nextTurn(st) {
    st.turn = (st.turn + 1) % st.players.length;
    if (st.turn === 0) st.round++;
    st.actions = ACTIONS_PER_TURN;
    const np = st.players[st.turn]; if (np.slowed) { st.actions = Math.max(1, ACTIONS_PER_TURN - np.slowed); np.slowed = 0; log(st, `🐾 ${np.name} is still jumpy: ${st.actions} actions this turn.`, np.id); }
    if (st.round > MAX_ROUNDS) {
      st.phase = 'over'; st.winner = null;
      log(st, '🕛 The clock strikes midnight. The treasure stays hidden… for now.');
      fx(st, 'midnight', {});
    }
  }

  // ---------- bot ----------
  function botAction(st, pid) {
    const A = legal(st, pid);
    if (!A.length) return null;
    const p = st.players[pid];
    const pick = (fn) => A.find(fn);
    const rng = () => rand({ seed: (botSeed(st) ^ (st.v * 7919) ^ pid) | 0 });

    if (st.pending) {
      const ts = A.filter(a => a.target != null);
      if (!ts.length) return A[0];
      // swap: prefer someone closer to the foyer when carrying; else someone in a room with a chest
      const score = (a) => {
        const o = st.players[a.target];
        if (p.carrying != null) { const d = pathTo(st, o.room, 0); return -(d ? d.length : 9); }
        return st.chests.some(c => c.state === 'room' && c.room === o.room) ? 5 : (o.carrying != null ? 3 : rng());
      };
      return ts.sort((a, b) => score(b) - score(a))[0];
    }
    if (st.actions <= 0) return { t: 'end' };
    if (p.room === 'out') return pick(a => a.t === 'enter') || { t: 'end' };

    const stepToward = (goal) => {
      const path = pathTo(st, p.room, goal, p.carrying == null);
      if (!path) return null;
      const nxt = path[0];
      return pick(a => a.t === 'move' && a.to === nxt) || pick(a => a.t === 'passage' && a.to === nxt);
    };

    // carrying: run for the door
    if (p.carrying != null) {
      if (p.room === 0) return pick(a => a.t === 'exit');
      const spr = pick(a => a.t === 'play' && a.card === 's:sprint');
      if (spr && st.actions === 1) return spr;
      return stepToward(0) || { t: 'end' };
    }
    // my dropped chest
    const dropped = st.chests.find(c => c.state === 'dropped' && c.owner === pid);
    if (dropped) { const m = stepToward(dropped.room); if (m) return m; }
    // try a key here
    const tryKey = pick(a => a.t === 'clue' && a.chest != null);
    if (tryKey) return tryKey;
    // steal a carried chest
    const steal = pick(a => a.t === 'clue' && clueKind(a.card) === 'stealT');
    if (steal) return steal;
    // holding Grab the Loot: chase whoever is carrying a chest (it only works in the same room)
    if (p.clues.some(c => c === 'stealT')) { const carrier = st.players.find(o => o.id !== pid && o.carrying != null && o.room !== 'out' && o.room !== 0); if (carrier && rng() < 0.7) { const m = stepToward(carrier.room); if (m) return m; } }
    const pickAll = pick(a => a.t === 'clue' && a.card === 'pickAll');
    if (pickAll && rng() < 0.6) return pickAll;
    // head to a chest I have an untried key for
    const myKeys = p.clues.filter(c => c.startsWith('key')).map(keyNum);
    const target = st.chests.filter(c => c.state === 'room' && myKeys.some(n => !c.tried.includes(n)));
    if (target.length) {
      const goals = new Set(target.map(c => c.room));
      const m = stepToward(r => goals.has(r));
      if (m) return m;
    }
    // pounce/swap toward a chest room or a carrier
    const chestRooms = new Set(st.chests.filter(c => c.state === 'room').map(c => c.room));
    if (myKeys.length) {
      const pz = A.find(a => a.t === 'play' && a.card === 's:pounce' && (st.players[a.target].carrying != null || chestRooms.has(p.room)));
      if (pz) return pz;
    }
    // search here: prefer real object cards over the magnifier
    const s1 = pick(a => a.t === 'search' && a.card.startsWith('o:'));
    if (s1) return s1;
    const s2 = pick(a => a.t === 'search');
    if (s2 && rng() < 0.7) return s2;
    const pp = pick(a => a.t === 'play' && a.card === 's:pickpocket');
    if (pp && rng() < 0.3) return pp;
    const spr = pick(a => a.t === 'play' && a.card === 's:sprint');
    if (spr && st.actions === 1) return spr;
    // explore: open a door here (most of the time) or walk to a room I can search / with closed doors
    const opens = A.filter(a => a.t === 'open');
    const handObjs = new Set(p.hand.filter(c => c.startsWith('o:')).map(c => c.slice(2)));
    const searchable = r => r !== 'out' && TILES[st.rooms[r].tile].objects.some(o => handObjs.has(o));
    if (opens.length && (rng() < 0.75 || st.rooms.length < 6)) return opens[Math.floor(rng() * opens.length)];
    const toSearch = stepToward(r => searchable(r));
    if (toSearch && rng() < 0.8) return toSearch;
    if (opens.length) return opens[0];
    const toDoor = stepToward(r => r !== 'out' && SIDES.some(s => st.rooms[r].doors[s] === 'closed'));
    if (toDoor) return toDoor;
    // nothing to do: swap a card for a better one
    const rum = A.find(a => a.t === 'rummage' && a.card.startsWith('o:') && !st.rooms.some(r => TILES[r.tile].objects.includes(a.card.slice(2))));
    if (rum) return rum;
    const anyRum = A.filter(a => a.t === 'rummage');
    if (anyRum.length && rng() < 0.5) return anyRum[Math.floor(rng() * anyRum.length)];
    const wander = A.filter(a => a.t === 'move');
    if (wander.length) return wander[Math.floor(rng() * wander.length)];
    return { t: 'end' };
  }

  // public read of a state for one viewer (hides others' hands and the chest contents)
  function publicChest(c) { return { id: c.id, state: c.state, room: c.room, owner: c.owner, key: c.state === 'carried' || c.state === 'dropped' ? c.key : null, tried: c.tried, gold: c.state === 'opened' ? c.gold : null }; }

  const MM = {
    SIDES, DX, DY, OPP, BOUNDS, FLOORS, TILES, OBJECTS, PETS, SPECIALS, CLUES, ACTIONS_PER_TURN, MAX_ROUNDS,
    newGame, legal, isLegal, apply, botAction, pathTo, neighbors, roomAt, cardName, clueKind, keyNum, safe, publicChest, roomName
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = MM; else root.MM = MM;
})(typeof window !== 'undefined' ? window : globalThis);
