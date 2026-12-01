/* Signal & Noise — rules engine and bots.
 * Two rival AIs fight over a city. Every cycle each player gets a "number" from each AI and secretly serves one
 * (or goes dark). Pure logic, no DOM: runs in the browser (window.SN) and in Node (module.exports). */
(function (root) {
  'use strict';

  const SIDES = ['L', 'M'];
  const OTHER = { L: 'M', M: 'L' };
  const AI = {
    L: { name: 'LANTERN', short: 'Lantern', creed: 'Every person matters. Keep them safe, quietly.' },
    M: { name: 'MERIDIAN', short: 'Meridian', creed: 'Order is kindness at scale. Optimize the city.' }
  };
  const DISTRICTS = ['Harbor', 'Old Town', 'Financial', 'University', 'Market Row', 'Rail Yard', 'The Heights'];
  const MAX_ROUNDS = 8, CORES = 3, SWEEP = 3;

  const REQUESTS = {
    protect: { side: 'L', name: 'Protect', push: 1, trust: 1, text: 'Keep them out of harm\'s way. +1 Lantern here.' },
    shelter: { side: 'L', name: 'Shelter', push: 1, trust: 1, text: '+1 Lantern here, and block 1 Meridian push here this cycle.' },
    recruit: { side: 'L', name: 'Recruit', push: 1, trust: 2, text: 'Bring them in. +1 Lantern here, and Lantern trusts you more (+1).' },
    trace: { side: 'L', name: 'Trace', push: 0, trust: 1, text: 'Hunt for a hidden Meridian core here. If found, it is exposed and Lantern gains +1 here.' },
    detain: { side: 'M', name: 'Detain', push: 1, trust: 1, text: 'Remove a variable. +1 Meridian here.' },
    enforce: { side: 'M', name: 'Enforce', push: 2, trust: 1, text: 'Lock the district down. +2 Meridian here.' },
    surveil: { side: 'M', name: 'Surveil', push: 1, trust: 1, text: '+1 Meridian here, and you secretly learn another player\'s choice this cycle.' },
    triangulate: { side: 'M', name: 'Triangulate', push: 0, trust: 1, text: 'Hunt for a hidden Lantern core here. If found, it is exposed and Meridian gains +1 here.' }
  };
  const DECK = { L: { protect: 6, shelter: 2, recruit: 2, trace: 2 }, M: { detain: 4, enforce: 3, surveil: 3, triangulate: 2 } };

  const AGENDAS = {
    ghost: { name: 'Off the Grid', text: '+3 if you go dark at least 2 times.' },
    double: { name: 'Double Agent', text: '+4 if you end with at least 4 trust from each AI.' },
    guardian: { name: 'Guardian', text: '+3 if {D} ends on Lantern\'s side (+1 or more).' },
    architect: { name: 'Architect', text: '+3 if {D} ends on Meridian\'s side (-1 or less).' },
    hunter: { name: 'Core Hunter', text: '+3 if 3 or more cores are destroyed in total.' },
    kingmaker: { name: 'Kingmaker', text: '+3 if the winning AI had fewer cores than its rival after cycle 4.' },
    wanderer: { name: 'Wanderer', text: '+1 for each different district you serve in (up to +5).' },
    quiet: { name: 'Quiet Hands', text: '+3 if nobody reads your allegiance correctly at the end.' }
  };

  const FIRST = ['Ada', 'Bo', 'Cass', 'Dev', 'Elle', 'Fen', 'Gus', 'Hana', 'Ira', 'Jo', 'Kai', 'Lena', 'Milo', 'Nia', 'Omar', 'Pia', 'Quinn', 'Rosa', 'Sol', 'Tess', 'Uma', 'Vic', 'Wes', 'Xin', 'Yara', 'Zed', 'Arlo', 'Bea', 'Cruz', 'Dina', 'Eli', 'Faye', 'Gio', 'Ines', 'Jun', 'Lio', 'Mae', 'Nico', 'Odile', 'Ravi'];
  const LAST = ['Abara', 'Brandt', 'Castillo', 'Dunmore', 'Elling', 'Farrow', 'Graves', 'Hale', 'Ibarra', 'Jansen', 'Kowal', 'Lindqvist', 'Moreau', 'Nakamura', 'Okafor', 'Petrov', 'Quill', 'Rasmussen', 'Sato', 'Thorne', 'Ueda', 'Varga', 'Whitlock', 'Yilmaz', 'Zielinski', 'Achebe', 'Bianchi', 'Chen', 'Delacroix', 'Mendez'];
  const JOBS = ['ferry pilot', 'night nurse', 'bond trader', 'grad student', 'food-truck owner', 'rail engineer', 'city planner', 'locksmith', 'radio host', 'museum guard', 'coder', 'bike courier', 'judge\'s clerk', 'crane operator', 'florist', 'reporter', 'chess hustler', 'paramedic', 'architect', 'translator', 'baker', 'data analyst', 'tour guide', 'violinist'];
  const L_LINES = {
    protect: ['{F} is about to be in the wrong place at the wrong time.', 'Someone is watching {F}. Make sure nothing happens.', '{F} doesn\'t know it yet, but tonight matters.'],
    shelter: ['{F} needs somewhere safe until morning.', 'Get {F} off the grid. Meridian is closing in.', '{F} saw something they shouldn\'t have.'],
    recruit: ['{F} has a skill we need. Ask nicely.', '{F} has been helping people for years. Time to meet.', '{F} could be one of us.'],
    trace: ['{F}\'s badge opens a server room Meridian uses.', 'Follow {F}\'s delivery route. It ends somewhere interesting.', '{F} keeps finding the same strange signal.']
  };
  const M_LINES = {
    detain: ['Subject {F} is a statistical risk. Remove from the board.', 'Subject {F}: deviation detected. Correct it.', 'Subject {F} must not reach the meeting.'],
    enforce: ['District instability at 71%. Subject {F} is the pivot.', 'Lock down {D}. Subject {F} is the catalyst.', 'Subject {F} is organizing. Prevent it.'],
    surveil: ['Monitor subject {F}. Report all contacts.', 'Subject {F} talks to everyone. Listen.', 'Subject {F}\'s phone is the key. Clone it.'],
    triangulate: ['Subject {F} relays signals for the amber network. Locate the source.', 'Subject {F} repairs hardware. Some of it is Lantern\'s.', 'Subject {F}\'s rooftop has an unusual antenna.']
  };

  // ---------- rng ----------
  function rand(st) { st.seed = (st.seed + 0x6D2B79F5) | 0; let t = st.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const rint = (st, n) => Math.floor(rand(st) * n);
  const pick = (st, a) => a[rint(st, a.length)];
  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = rint(st, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const clone = s => JSON.parse(JSON.stringify(s));

  const AVATARS = ['#ffb347', '#7fd4ff', '#ff6b8b', '#9dff8a', '#c59bff', '#ffe36e'];

  // ---------- setup ----------
  function newGame(opts) {
    const seed = (opts.seed != null ? opts.seed : Math.random() * 2 ** 31) | 0;
    const st = { v: 0, seed, phase: 'choose', round: 1, maxRounds: MAX_ROUNDS, districts: DISTRICTS.map((n, i) => ({ id: i, name: n, c: 0 })),
      cores: { L: [], M: [] }, players: [], log: [], fx: { seq: 0 }, report: null, winner: null, mid: null, destroyed: 0, results: null };
    st.gid = seed; // fixed game id: the seed itself changes with every random roll
    const list = (opts.players || []).slice(0, 6);
    if (list.length < 2) throw new Error('Need at least 2 players.');
    const agendaKeys = shuffle(st, Object.keys(AGENDAS));
    list.forEach((p, i) => {
      const k = agendaKeys[i % agendaKeys.length];
      st.players.push({ id: i, name: String(p.name || 'Agent ' + (i + 1)).slice(0, 14), bot: !!p.bot, cid: p.cid || null, color: p.color || AVATARS[i % AVATARS.length],
        style: p.bot ? pick(st, ['loyal', 'opportunist', 'opportunist', 'wild']) : null, lean: rand(st) < 0.5 ? 'L' : 'M',
        offer: null, choice: null, trust: { L: 0, M: 0 }, dark: 0, served: [], agenda: { k, d: rint(st, DISTRICTS.length) }, intel: [], guesses: null });
    });
    for (const s of SIDES) { const ds = shuffle(st, DISTRICTS.map((_, i) => i)).slice(0, CORES); for (const d of ds) st.cores[s].push({ d, alive: true, known: false }); }
    deal(st);
    log(st, 'Two machines wake up in the same city. Your phone buzzes twice.');
    return st;
  }

  function makeCard(st, side) {
    const bag = []; for (const k in DECK[side]) for (let i = 0; i < DECK[side][k]; i++) bag.push(k);
    const type = pick(st, bag), d = rint(st, DISTRICTS.length);
    const first = pick(st, FIRST), last = pick(st, LAST);
    const lines = side === 'L' ? L_LINES[type] : M_LINES[type];
    const text = pick(st, lines).replace(/\{F\}/g, first).replace(/\{D\}/g, DISTRICTS[d]);
    return { side, type, d, who: { first, last, age: 19 + rint(st, 52), job: pick(st, JOBS), face: rint(st, 1e6) }, text };
  }
  function deal(st) { for (const p of st.players) { p.offer = { L: makeCard(st, 'L'), M: makeCard(st, 'M') }; p.choice = null; } }

  function log(st, t) { st.log.push({ t, r: st.round }); if (st.log.length > 80) st.log.shift(); }
  function fx(st, kind, data) { st.fx = Object.assign({ seq: (st.fx.seq || 0) + 1, kind }, data || {}); }
  const alive = (st, s) => st.cores[s].filter(c => c.alive).length;
  const underdog = st => { const a = alive(st, 'L'), b = alive(st, 'M'); return a < b ? 'L' : b < a ? 'M' : null; };
  function trustFor(st, card) { return REQUESTS[card.type].trust + (underdog(st) === card.side ? 1 : 0); }

  // ---------- legality ----------
  function legal(st, pid) {
    const p = st.players[pid]; if (!p) return [];
    if (st.phase === 'choose' && p.choice == null) return [{ t: 'choose', pick: 'L' }, { t: 'choose', pick: 'M' }, { t: 'choose', pick: 'dark' }];
    if (st.phase === 'reckon' && p.guesses == null) return [{ t: 'guess' }];
    return [];
  }
  function isLegal(st, pid, a) {
    if (!a) return false;
    if (a.t === 'auto') return (st.phase === 'choose' || st.phase === 'reckon') && waitingHumans(st).length === 0;
    const p = st.players[pid]; if (!p || p.bot) return false;
    if (a.t === 'choose') return st.phase === 'choose' && p.choice == null && ['L', 'M', 'dark'].includes(a.pick);
    if (a.t === 'guess') return st.phase === 'reckon' && p.guesses == null && a.guesses && typeof a.guesses === 'object';
    return false;
  }
  function waitingHumans(st) {
    if (st.phase === 'choose') return st.players.filter(p => !p.bot && p.choice == null);
    if (st.phase === 'reckon') return st.players.filter(p => !p.bot && p.guesses == null);
    return [];
  }

  // ---------- apply ----------
  function apply(state, pid, a) {
    if (!isLegal(state, pid, a)) throw new Error('Not allowed right now.');
    const st = clone(state); st.v++;
    if (a.t === 'choose') st.players[pid].choice = a.pick;
    if (a.t === 'guess') {
      const g = {}; for (const o of st.players) if (o.id !== pid) g[o.id] = a.guesses[o.id] === 'M' ? 'M' : 'L';
      st.players[pid].guesses = g;
    }
    if (waitingHumans(st).length === 0) {
      if (st.phase === 'choose') { for (const p of st.players) if (p.bot && p.choice == null) p.choice = botChoose(st, p.id); resolve(st); }
      else if (st.phase === 'reckon') { for (const p of st.players) if (p.bot && p.guesses == null) p.guesses = botGuess(st, p.id); finish(st); }
    } else fx(st, 'chose', { pid, waiting: waitingHumans(st).length });
    return st;
  }

  function aiTarget(st, side) {
    // each AI pushes once a cycle: toward a known enemy core, else where it's closest to a sweep
    const sign = side === 'L' ? 1 : -1;
    const known = st.cores[OTHER[side]].filter(c => c.alive && c.known).map(c => c.d);
    let best = null, bs = -1e9;
    for (const d of st.districts) {
      let s = d.c * sign + (known.includes(d.id) ? 4 : 0) + rand(st) * 1.5;
      if (d.c * sign >= SWEEP - 1 && !known.includes(d.id)) s -= 1.5; // don't waste pushes on swept-clean districts
      if (s > bs) { bs = s; best = d.id; }
    }
    return best;
  }

  function resolve(st) {
    const r = st.round;
    const rep = { round: r, push: st.districts.map(() => ({ L: 0, M: 0 })), blocked: st.districts.map(() => 0), sweeps: [], found: [], ai: {}, intel: {}, served: { L: 0, M: 0, dark: 0 } };
    const shelters = st.districts.map(() => 0);
    const under = underdog(st);
    // traces first: a found core is exposed
    for (const p of st.players) {
      const pk = p.choice; rep.served[pk]++;
      if (pk === 'dark') { p.dark++; continue; }
      const card = p.offer[pk], R = REQUESTS[card.type];
      p.trust[pk] += R.trust + (under === pk ? 1 : 0);
      if (!p.served.includes(card.d)) p.served.push(card.d);
      rep.push[card.d][pk] += R.push;
      if (card.type === 'shelter') shelters[card.d]++;
      if (card.type === 'trace' || card.type === 'triangulate') {
        const tgt = st.cores[OTHER[pk]].filter(c => c.alive && c.d === card.d);
        for (const c of tgt) if (!c.known) { c.known = true; rep.found.push({ side: OTHER[pk], d: card.d }); }
        if (tgt.length) rep.push[card.d][pk] += 1;
      }
    }
    // the AIs act too
    for (const s of SIDES) { const d = aiTarget(st, s); rep.ai[s] = d; rep.push[d][s] += 1; }
    // shelters block Meridian pushes
    for (const d of st.districts) { const b = Math.min(shelters[d.id], rep.push[d.id].M); rep.push[d.id].M -= b; rep.blocked[d.id] = b; }
    // move the needles; sweeps destroy enemy cores
    for (const d of st.districts) {
      d.c += rep.push[d.id].L - rep.push[d.id].M;
      if (d.c >= SWEEP || d.c <= -SWEEP) {
        const s = d.c > 0 ? 'L' : 'M';
        const killed = st.cores[OTHER[s]].filter(c => c.alive && c.d === d.id);
        for (const c of killed) { c.alive = false; c.known = true; st.destroyed++; }
        rep.sweeps.push({ side: s, d: d.id, killed: killed.length });
        d.c = s === 'L' ? 1 : -1;
      }
    }
    // intel: surveil and going dark each reveal one other player's choice, privately
    for (const p of st.players) {
      const spy = p.choice === 'dark' || (p.choice === 'M' && p.offer.M.type === 'surveil');
      if (!spy) continue;
      const others = st.players.filter(o => o.id !== p.id);
      const o = others[rint(st, others.length)];
      const info = { round: r, pid: o.id, choice: o.choice, d: o.choice === 'dark' ? null : o.offer[o.choice].d, type: o.choice === 'dark' ? null : o.offer[o.choice].type };
      p.intel.push(info); rep.intel[p.id] = info;
    }
    // story lines
    for (const f of rep.found) log(st, `${AI[OTHER[f.side]].short} exposed a ${AI[f.side].short} core in ${DISTRICTS[f.d]}.`);
    for (const s of rep.sweeps) log(st, s.killed ? `${AI[s.side].short} swept ${DISTRICTS[s.d]}: ${s.killed} ${AI[OTHER[s.side]].short} core${s.killed > 1 ? 's' : ''} destroyed!` : `${AI[s.side].short} took full control of ${DISTRICTS[s.d]}. No enemy cores there.`);
    log(st, `${rep.served.L} served Lantern, ${rep.served.M} served Meridian, ${rep.served.dark} went dark.`);
    st.report = rep;
    if (r === 4) st.mid = { L: alive(st, 'L'), M: alive(st, 'M') };
    // end?
    const aL = alive(st, 'L'), aM = alive(st, 'M');
    if (aL === 0 || aM === 0 || r >= st.maxRounds) {
      if (aL !== aM) st.winner = aL > aM ? 'L' : 'M';
      else { const sum = st.districts.reduce((n, d) => n + d.c, 0); st.winner = sum > 0 ? 'L' : sum < 0 ? 'M' : null; }
      st.phase = 'reckon';
      log(st, st.winner ? `The reckoning: ${AI[st.winner].name} wins the city.` : 'The reckoning: neither machine can win. Stalemate.');
      fx(st, 'reckon', { round: r });
      for (const p of st.players) p.choice = p.choice; // choices stay visible to their owner in the report
    } else {
      st.round++;
      fx(st, 'round', { round: r });
      deal(st);
    }
  }

  const allegiance = p => p.trust.L > p.trust.M ? 'L' : p.trust.M > p.trust.L ? 'M' : 'both';

  function finish(st) {
    const res = [];
    for (const p of st.players) {
      const a = allegiance(p);
      const readBy = st.players.filter(o => o.id !== p.id && o.guesses && (a === 'both' || o.guesses[p.id] === a)).length;
      let reads = 0;
      for (const o of st.players) if (o.id !== p.id) { const oa = allegiance(o); if (oa === 'both' || (p.guesses && p.guesses[o.id] === oa)) reads++; }
      const trust = st.winner ? p.trust[st.winner] : 0;
      const ag = agendaScore(st, p, readBy);
      res.push({ pid: p.id, trust, agenda: ag, reads, readBy, allegiance: a, total: trust + ag + reads });
    }
    const top = Math.max(...res.map(r => r.total));
    st.results = { rows: res, champions: res.filter(r => r.total === top).map(r => r.pid) };
    st.phase = 'over';
    const names = st.results.champions.map(i => st.players[i].name).join(' & ');
    log(st, `${names} ${st.results.champions.length > 1 ? 'share' : 'takes'} the night with ${top} points.`);
    fx(st, 'over', {});
  }

  function agendaScore(st, p, readBy) {
    const d = st.districts[p.agenda.d];
    switch (p.agenda.k) {
      case 'ghost': return p.dark >= 2 ? 3 : 0;
      case 'double': return p.trust.L >= 4 && p.trust.M >= 4 ? 4 : 0;
      case 'guardian': return d.c >= 1 ? 3 : 0;
      case 'architect': return d.c <= -1 ? 3 : 0;
      case 'hunter': return st.destroyed >= 3 ? 3 : 0;
      case 'kingmaker': return st.winner && st.mid && st.mid[st.winner] < st.mid[OTHER[st.winner]] ? 3 : 0;
      case 'wanderer': return Math.min(5, p.served.length);
      case 'quiet': return readBy === 0 ? 3 : 0;
    }
    return 0;
  }
  function agendaText(p) { const A = AGENDAS[p.agenda.k]; return A.text.replace('{D}', DISTRICTS[p.agenda.d]); }

  // ---------- bots ----------
  function pWin(st, side) {
    // rough chance this AI wins, from what everyone can see (known cores) plus a hunch for hidden ones
    const k = s => st.cores[s].filter(c => c.alive).length; // bots, like players, see core counts
    const sum = st.districts.reduce((n, d) => n + d.c, 0);
    const x = (k('L') - k('M')) * 0.9 + sum * 0.12;
    const pL = 1 / (1 + Math.exp(-x));
    return side === 'L' ? pL : 1 - pL;
  }
  function botChoose(st, pid) {
    const p = st.players[pid];
    const late = st.round / st.maxRounds;
    const val = {};
    for (const s of SIDES) {
      const card = p.offer[s], R = REQUESTS[card.type];
      const sign = s === 'L' ? 1 : -1, d = st.districts[card.d];
      let v = trustFor(st, card) * (0.35 + 0.65 * Math.pow(pWin(st, s), 0.5 + late));
      const enemyKnown = st.cores[OTHER[s]].some(c => c.alive && c.known && c.d === card.d);
      if (enemyKnown && d.c * sign + R.push >= SWEEP - 1) v += 1.6;
      if ((card.type === 'trace' || card.type === 'triangulate') && !st.cores[OTHER[s]].some(c => c.known && c.d === card.d)) v += 0.5;
      if (p.style === 'loyal') v += p.lean === s ? 1.2 : -0.6;
      if (p.agenda.k === 'guardian' && card.d === p.agenda.d) v += s === 'L' ? 0.8 : -0.5;
      if (p.agenda.k === 'architect' && card.d === p.agenda.d) v += s === 'M' ? 0.8 : -0.5;
      if (p.agenda.k === 'wanderer' && !p.served.includes(card.d)) v += 0.6;
      if (p.agenda.k === 'double') v += p.trust[s] < p.trust[OTHER[s]] ? 0.9 : -0.3;
      if (p.agenda.k === 'hunter' && enemyKnown) v += 0.8;
      if (p.agenda.k === 'quiet') v += p.trust[s] < p.trust[OTHER[s]] ? 0.5 : 0;
      v += rand(st) * (p.style === 'wild' ? 2.2 : 0.7);
      val[s] = v;
    }
    let dark = 0.35 + rand(st) * 0.5 + (p.agenda.k === 'ghost' && p.dark < 2 ? 1.4 : 0);
    if (p.agenda.k === 'quiet') dark += 0.2;
    const best = val.L >= val.M ? 'L' : 'M';
    return dark > val[best] ? 'dark' : best;
  }
  function botGuess(st, pid) {
    const p = st.players[pid], g = {};
    const lean = st.winner || (pWin(st, 'L') >= 0.5 ? 'L' : 'M');
    for (const o of st.players) {
      if (o.id === pid) continue;
      const seen = p.intel.filter(i => i.pid === o.id && i.choice !== 'dark');
      const score = seen.reduce((n, i) => n + (i.choice === 'L' ? 1 : -1), 0);
      g[o.id] = score > 0 ? 'L' : score < 0 ? 'M' : (rand(st) < 0.6 ? lean : OTHER[lean]);
    }
    return g;
  }

  const SN = { SIDES, OTHER, AI, DISTRICTS, REQUESTS, AGENDAS, MAX_ROUNDS, CORES, SWEEP, AVATARS,
    newGame, legal, isLegal, apply, waitingHumans, alive, underdog, trustFor, allegiance, agendaText, botChoose, botGuess, pWin };
  if (typeof module !== 'undefined' && module.exports) module.exports = SN; else root.SN = SN;
})(typeof window !== 'undefined' ? window : globalThis);
