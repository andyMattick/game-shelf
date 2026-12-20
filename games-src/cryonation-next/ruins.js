/* CryoNation (next), step 3: what is out there, and what the colony starts to work out. Pure, like engine.js: it adds
 * itself through CX.hooks.
 *
 *  - Finds: a successful mission on the surface or in the Hole can turn something up (data.js finds): wrecked landers,
 *    a dead farm dome, graves in work suits, strange alloys, empty pod bays, bones, pod logs, old orders. The Czar who
 *    sees it first (the Planet Rep on the surface, the Pit Boss in the Hole) shares it, sells it to Dusk, or buries it.
 *  - Survivors of earlier transports: a hermit, a small band, a wild settlement. The faction whose crew met them
 *    brings them home, talks and trades, fights, or leaves them. The AI then orders its Czars to quarantine them,
 *    clear them out, or write them off as dead.
 *  - Suspicion: one shared track. Shared finds, survivors who talk, forecasts that lied, orders that cost lives,
 *    Doubters and Old Memories, and the AI's punishment raise it; the AI's missions paying off lower it. When it fills,
 *    the Reckoning: every loyalty comes out, every faction's record is read back, and the AI is shut down. The round
 *    it happens in decides the ending (data.js endings); if it never fills, the Next Ruin. */
(function (G) {
  'use strict';
  const CX = G.CX, D = () => G.CX_DATA, FACS = CX.FACS;
  const H = CX.hooks = CX.hooks || {};
  const rand = CX.rand, fname = CX.fname;
  const log = (st, kind, text, o) => CX.log(st, kind, text, o);
  const fx = (st, e) => st.fx.push(e);
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const shuffle = (st, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const TIER = ['surface', 'shallow', 'middle', 'deep'];

  function ensure(st) {
    if (st.sus != null) return;
    st.sus = 0; st.susBy = { zenith: 0, dusk: 0, verdant: 0, forge: 0 };
    st.fdeck = {}; st.svDeck = null; st.guests = []; st.outside = []; st.camp = null; st.ng = 0;
    st.rec = {}; for (const f of FACS) st.rec[f] = { shared: 0, sold: 0, buried: 0, home: 0, talked: 0, fought: 0 };
  }
  CX.ensureRuins = ensure;
  const findDef = id => { for (const t of TIER) { const f = D().finds[t].find(x => x.id === id); if (f) return f; } return null; };
  CX.findDef = findDef;

  // ---------- Suspicion ----------
  H.suspicion = function (st, kind, facs, n) {
    ensure(st);
    if (st.reckoned || !n) return;
    const before = st.sus;
    st.sus = clamp(st.sus + n, 0, D().suspicion.max);
    const d = st.sus - before;
    if (d > 0 && facs && facs.length) for (const f of facs) if (f) st.susBy[f] += d / facs.length;
    if (d) { fx(st, { fx: 'sus', from: before, to: st.sus, kind }); const K = st.stats.sus = st.stats.sus || {}; K[kind] = (K[kind] || 0) + d; }
  };
  const sus = (st, kind, facs, n) => H.suspicion(st, kind, facs, n);
  H.aiGone = st => !!st.reckoned;
  H.noStrikes = st => st.ending === 'peace';
  const prevWake = H.wakeRate;
  H.wakeRate = (st, f, r) => st.reckoned ? (st.ending === 'peace' ? 3 : 0) : prevWake ? prevWake(st, f, r) : r;
  H.onQuirk = function (st, c) {
    if (c.quirk === 'doubter') sus(st, 'doubter', [c.fac], 1);
    if (c.quirk === 'memory') sus(st, 'memory', [c.fac], 1);
  };
  const prevPaid = H.paid;
  H.paid = function (st, m, d, R, joiners) {
    if (prevPaid) prevPaid(st, m, d, R, joiners);
    if (st.aiPick === m.iid && m.res.isFull && !st.reckoned) { ensure(st); if (st.sus > 0) { sus(st, 'delivers', [], D().suspicion.aiDelivers); log(st, 'sus', 'The AI\'s mission pays off. Whatever doubts there were, they quiet down.'); } }
  };

  // ---------- finds and survivors ----------
  function mostCrew(st, m) {
    const by = {}; for (const id of m.crew) { const f = st.col[id].fac; by[f] = (by[f] || 0) + 1; }
    return Object.keys(by).sort((a, b) => by[b] - by[a] || m.crew.findIndex(id => st.col[id].fac === a) - m.crew.findIndex(id => st.col[id].fac === b))[0];
  }
  function drawFind(st, tier) {
    if (!st.fdeck[tier]) st.fdeck[tier] = shuffle(st, D().finds[tier].map(f => f.id));
    if (st.fdeck[tier].length) return { id: st.fdeck[tier].shift(), again: false };
    const list = D().finds[tier]; return { id: list[Math.floor(rand(st) * list.length)].id, again: true };
  }
  function drawSurvivor(st, site) {
    if (st.camp && st.camp.alive && rand(st) < 0.4) return 'settlement';
    if (!st.svDeck) st.svDeck = shuffle(st, Object.keys(D().survivors));
    const sv = st.svDeck.shift();
    if (sv === 'settlement') st.camp = { alive: true, site, met: st.round };
    return sv || null;
  }
  H.find = function (st, m, d) {
    ensure(st);
    if (m.fdone) return; m.fdone = true;
    const r = m.res; if (!r.success || !m.crew.length) return;
    const R = r.isFull ? d.fullReward : d.reward; if (!(R.find || d.reward.find)) return;
    const X = D(), outside = d.owner !== 'hole', kind = d.owner === 'hole' ? 'hole' : d.owner === 'surface' ? 'surface' : 'faction';
    // an Old Memory on the crew knows the place
    for (const id of m.crew) { const c = st.col[id]; if (c.quirk === 'memory' && !c.qk && c.state === 'mission') CX.revealQuirk(st, c, `${c.name} (${fname(c.fac)}) stops dead at ${d.name}. "I helped build this," they say. "I don't know how I know that." An Old Memory.`); }
    if (outside && rand(st) < X.meetChance) {
      const sv = drawSurvivor(st, d.site);
      if (sv) {
        const who = mostCrew(st, m), S = X.survivors[sv];
        m.meet = sv;
        fx(st, { fx: 'meet', iid: m.iid, sv, who, site: d.site });
        log(st, 'meet', `${d.name}: the crew is not alone out there. ${S.name}. ${fname(who)}'s people met them first.`, { fac: who, big: true });
        st.step = { k: 'meet', who, mission: m.iid, sv };
        return;
      }
    }
    if (rand(st) >= X.findChance[kind]) return;
    const tier = d.owner === 'hole' ? TIER[d.depth] : 'surface', F = drawFind(st, tier);
    const czar = d.owner === 'hole' ? 'pitboss' : 'rep', who = st.czars[czar] || mostCrew(st, m);
    m.find = F.id; st.stats.finds++;
    fx(st, { fx: 'find', iid: m.iid, find: F.id, tier, who, site: d.site });
    log(st, 'find', `${d.name}: the crew turns something up and reports it to ${fname(who)}${st.czars[czar] === who ? `, the ${CX.czdef(czar).name}` : ''}.`, { fac: who });
    st.step = { k: 'find', who, mission: m.iid, find: F.id, again: F.again, tier, czar };
  };
  const clueOf = s => s.again ? 1 : findDef(s.find).clue;
  CX.clueOf = clueOf;
  function gain(st, f, g, why) {
    const out = [];
    for (const k of Object.keys(g)) { st.f[f].stash[k] = (st.f[f].stash[k] || 0) + g[k]; if (k === 'relic') CX.addTrack(st, f, 'relic', g[k], why); out.push(`${g[k]} ${D().resources[k].name.toLowerCase()}`); }
    return out.join(', ');
  }
  function doFind(st, who, a, s) {
    const F = findDef(s.find), X = D(), clue = clueOf(s), R = st.rec[who];
    if (a.choice === 'share') {
      R.shared++;
      const got = gain(st, who, F.gain, 'a find');
      log(st, 'find-pub', `${fname(who)} shows the colony what was found: ${F.name}. ${F.text}`, { fac: who, big: true, find: F.id });
      fx(st, { fx: 'shared', find: F.id, who, again: s.again });
      sus(st, 'find', [who], clue);
      log(st, 'find-me', `You keep ${got}.`, { fac: who, pv: who });
    } else if (a.choice === 'sell') {
      R.sold++;
      const got = gain(st, 'dusk', F.gain, 'a find, bought quietly');
      if (who !== 'dusk') { CX.addTrack(st, who, CX.home(who), X.findSell, 'sold a find to Dusk'); CX.addTrack(st, 'dusk', 'relic', 1, 'bought a secret'); }
      else CX.addTrack(st, 'dusk', 'relic', 1, 'kept a secret');
      log(st, 'find-sold', who === 'dusk' ? 'Dusk keeps whatever was found to itself. People talk.' : `Something changes hands between ${fname(who)} and Dusk. People talk.`, { fac: who });
      log(st, 'find-me', `${F.name}: ${F.text} (Dusk has it now: ${got}.)`, { fac: 'dusk', pv: 'dusk', find: F.id });
      if (who !== 'dusk') log(st, 'find-me', `${F.name}: ${F.text} You sold it to Dusk.`, { fac: who, pv: who, find: F.id });
      sus(st, 'rumour', [who], 1);
    } else {
      R.buried++;
      CX.addTrack(st, who, 'ai', X.findBury, 'buried a find');
      log(st, 'find-me', `${F.name}: ${F.text} You bury it. The AI seems pleased, and says nothing.`, { fac: who, pv: who, find: F.id });
      log(st, 'find-bury', 'The crew comes back quiet.', { fac: who });
    }
  }
  function newPerson(st, f, gid) {
    const X = D(), specs = Object.keys(X.specs), used = Object.values(st.col).map(c => c.name);
    const free = X.survivorNames.filter(n => used.indexOf(n) < 0), name = free.length ? free[Math.floor(rand(st) * free.length)] : X.survivorNames[Math.floor(rand(st) * X.survivorNames.length)] + ' ' + (st.ncol);
    const id = 'c' + (st.ncol++);
    const c = { id, name, fac: f, spec: specs[Math.floor(rand(st) * specs.length)], ore: null, health: 2, skill: 1 + Math.floor(rand(st) * 2), xp: 0, master: false, state: 'home', at: null, rest: 0, woke: st.round,
      quirk: 'memory', loyal: f, qk: true, lk: true, survivor: true, guest: gid };
    st.col[id] = c; return c;
  }
  function fightOdds(st, who, m, sv) {
    const crew = m.crew.map(id => st.col[id]).filter(c => c.fac === who && c.state === 'mission');
    const plus = crew.length + 2 * crew.filter(c => c.spec === 'soldier').length;
    const need = D().survivors[sv].threat - plus; // a d6 must roll this or more
    return { plus, need, p: clamp((7 - Math.max(1, need)) / 6, 0, 1), crew };
  }
  CX.fightOdds = fightOdds;
  function doMeet(st, who, a, s) {
    const X = D(), S = X.survivors[s.sv], m = st.missions[s.mission], R = st.rec[who];
    if (a.choice === 'home') {
      R.home++;
      const gid = 'g' + (st.ng++), ids = [];
      for (let i = 0; i < S.n; i++) ids.push(newPerson(st, who, gid).id);
      st.guests.push({ gid, sv: s.sv, fac: who, ids, q: false, since: st.round, name: ids.map(id => st.col[id].name).join(' and ') });
      log(st, 'meet-home', `${fname(who)} brings ${S.n === 1 ? 'one survivor' : S.n + ' survivors'} home: ${ids.map(id => st.col[id].name).join(' and ')}. They remember things.`, { fac: who, big: true });
      fx(st, { fx: 'guests', who, ids });
      if (s.sv !== 'settlement') { /* the rest of a band stays out */ }
    } else if (a.choice === 'talk') {
      R.talked++;
      const S2 = st.f[who].stash; if (S2.food > 0) S2.food--;
      S2.relic++; CX.addTrack(st, who, 'relic', 1, 'traded with survivors'); CX.addTrack(st, who, 'planet', 1, 'listened to survivors');
      log(st, 'meet-talk', `${fname(who)}'s crew sits down with them and trades food for an old trinket. They talk a long time.`, { fac: who });
      log(st, 'meet-tells', `${S.name}: ${S.tells}`, { fac: who, pv: who });
      sus(st, 'talk', [who], S.clue);
      if (s.sv !== 'settlement') st.outside.push({ sv: s.sv, name: S.name.replace(/^A /, 'the ').replace(/^An /, 'the ') });
    } else if (a.choice === 'fight') {
      const o = fightOdds(st, who, m, s.sv), roll = 1 + Math.floor(rand(st) * 6);
      if (roll >= o.need) {
        R.fought++;
        const S2 = st.f[who].stash; S2.metal += 2; S2.relic += 1; CX.addTrack(st, who, 'relic', 1, 'took their gear'); CX.addTrack(st, who, 'ai', 1, 'the AI approves'); CX.addTrack(st, who, 'planet', -1, 'blood on the ground');
        if (s.sv === 'settlement' && st.camp) st.camp.alive = false;
        st.stats.outsideKilled = (st.stats.outsideKilled || 0) + (s.sv === 'settlement' ? 5 : S.n + (s.sv === 'band' ? 2 : 0));
        log(st, 'meet-fight', `${fname(who)}'s crew attacks (rolled ${roll}${o.plus >= 0 ? ' + ' + o.plus : ''}). ${s.sv === 'settlement' ? 'The settlement burns.' : 'None of them get away.'} They take 2 metal and an old relic.`, { fac: who, big: true });
        fx(st, { fx: 'fight', who, won: true, site: CX.mdef(m.def).site });
      } else {
        const hurtable = o.crew.filter(c => c.state === 'mission');
        log(st, 'meet-fight', `${fname(who)}'s crew attacks (rolled ${roll} + ${o.plus}), and is beaten back.`, { fac: who, big: true });
        if (hurtable.length) CX.hurtCol(st, hurtable[0].id, 'a fight with ' + S.name.toLowerCase());
        if (s.sv !== 'settlement') st.outside.push({ sv: s.sv, name: S.name.replace(/^A /, 'the ').replace(/^An /, 'the ') });
        fx(st, { fx: 'fight', who, won: false, site: CX.mdef(m.def).site });
      }
    } else {
      log(st, 'meet-leave', `${fname(who)}'s crew leaves them be.`, { fac: who });
      if (s.sv !== 'settlement') st.outside.push({ sv: s.sv, name: S.name.replace(/^A /, 'the ').replace(/^An /, 'the ') });
    }
  }
  const FIND_CH = ['share', 'sell', 'bury'], MEET_CH = ['home', 'talk', 'fight', 'leave'];
  const prevChoices = H.choices;
  H.choices = function (st, s) {
    if (s.k === 'find') return FIND_CH.map(c => ({ type: 'find', choice: c }));
    if (s.k === 'meet') return MEET_CH.map(c => ({ type: 'meet', choice: c }));
    return prevChoices ? prevChoices(st, s) : null;
  };
  const prevAct = H.act;
  H.act = function (st, who, a, s) {
    if (s.k !== 'find' && s.k !== 'meet') return prevAct ? prevAct(st, who, a, s) : null;
    const list = s.k === 'find' ? FIND_CH : MEET_CH;
    if (a.type !== s.k || list.indexOf(a.choice) < 0) { st.lastRefused = { a, why: [list.join(', ')] }; return 'refused'; }
    if (s.k === 'find') doFind(st, who, a, s); else doMeet(st, who, a, s);
    st.step = null; return 'done';
  };

  // ---------- the AI's orders about survivors ----------
  const liveGuests = st => (st.guests || []).filter(g => g.ids.some(id => st.col[id] && ['dead', 'lost'].indexOf(st.col[id].state) < 0));
  CX.liveGuests = liveGuests;
  H.orderFor = function (st, z) {
    ensure(st);
    if (z === 'president') { const gs = liveGuests(st).filter(g => !g.q); if (gs.length) return { t: 'quarantine', g: gs.map(g => g.name).join(', ') }; }
    if (z === 'pitboss' && st.camp && st.camp.alive) return { t: 'clear' };
    if (z === 'rep' && st.outside.length) return { t: 'abandon', g: st.outside.map(o => o.name).join(' and ') };
    return null;
  };
  H.decideMore = function (st, o, c) {
    const f = o.who;
    if (o.t === 'quarantine') {
      for (const g of liveGuests(st).filter(x => !x.q)) {
        if (c === 'obey') { g.q = true; for (const id of g.ids) st.col[id].rest = 999; }
        if (c === 'change') { g.watch = st.round; for (const id of g.ids) st.col[id].rest = Math.max(st.col[id].rest || 0, st.round); }
      }
    }
    if (o.t === 'clear' && st.camp && st.camp.alive) {
      if (c === 'obey') { st.camp.alive = false; o.cost = 2; const S = st.f[f].stash; S.metal += 2; S.relic += 1; CX.addTrack(st, f, 'relic', 1, 'the settlement\'s relics'); CX.addTrack(st, f, 'planet', -1, 'cleared the settlement'); st.stats.outsideKilled = (st.stats.outsideKilled || 0) + 5; }
      if (c === 'change') st.camp.alive = false;
    }
    if (o.t === 'abandon' && st.outside.length) {
      if (c === 'change') { const S = st.f[f].stash; if (S.food > 0) S.food--; }
      if (c === 'defy') {
        for (const out of st.outside) {
          const S = D().survivors[out.sv], gid = 'g' + (st.ng++), ids = [];
          for (let i = 0; i < S.n; i++) ids.push(newPerson(st, f, gid).id);
          st.guests.push({ gid, sv: out.sv, fac: f, ids, q: false, since: st.round, name: ids.map(id => st.col[id].name).join(' and ') });
          log(st, 'meet-home', `${out.name.replace(/^the /, 'The ')} find their own way to the colony. ${fname(f)} takes them in: ${ids.map(id => st.col[id].name).join(' and ')}.`, { fac: f, big: true });
        }
      }
      st.outside = [];
    }
  };

  // ---------- the end of a round: survivors talk, and the Reckoning ----------
  const prevEnd = H.roundEnd;
  H.roundEnd = function (st) {
    if (prevEnd) { const r = prevEnd(st); if (st.step || st.over) return r; }
    ensure(st);
    if (st.ruinsRound === st.round) return;
    st.ruinsRound = st.round;
    if (!st.reckoned) {
      let n = 0;
      for (const g of liveGuests(st)) if (!g.q && g.watch !== st.round && n < 2) { n++; sus(st, 'guests', [g.fac], D().suspicion.guestEachRound); log(st, 'sus', `${g.name} ${g.ids.length > 1 ? 'talk' : 'talks'} about the last colony. People listen.`, { fac: g.fac }); }
      if (st.sus >= D().suspicion.max) reckoning(st);
    }
  };
  function record(st, f) {
    const os = Object.values(st.orderLog || {}).filter(o => o.who === f && o.choice), n = c => os.filter(o => o.choice === c).length;
    const R = st.rec[f];
    return { obey: n('obey'), change: n('change'), defy: n('defy') + n('expose'), expose: n('expose'), shared: R.shared, sold: R.sold, buried: R.buried, home: R.home, talked: R.talked, fought: R.fought };
  }
  CX.record = record;
  function endingFor(round) { const E = D().endings; return round <= E.peace.upTo ? 'peace' : round <= E.uprising.upTo ? 'uprising' : 'toolate'; }
  CX.endingFor = endingFor;
  function reckoning(st) {
    const X = D();
    st.reckoned = st.round; st.ending = endingFor(st.round);
    log(st, 'reckon', `Suspicion is full. The Reckoning, in round ${st.round}.`, { big: true });
    const moved = [];
    for (const c of Object.values(st.col)) {
      if (c.state === 'dead' || c.state === 'lost') continue;
      if (c.loyal !== c.fac) { moved.push({ id: c.id, from: c.fac, to: c.loyal }); log(st, 'turncoat', `${c.name} was never ${fname(c.fac)}'s. They walk over to ${fname(c.loyal)}.`, { fac: c.loyal, quiet: true }); c.fac = c.loyal; }
      c.lk = true;
    }
    const recs = {};
    for (const f of FACS) {
      const r = recs[f] = record(st, f);
      log(st, 'reckon-rec', `${fname(f)}: obeyed the AI ${r.obey} times, changed ${r.change}, defied ${r.defy}${r.expose ? ` (exposed ${r.expose})` : ''}; shared ${r.shared} finds, sold ${r.sold}, buried ${r.buried}.`, { fac: f, quiet: true });
    }
    // every order's purpose, told to everyone
    for (const o of Object.values(st.orderLog || {})) o.public = true;
    st.esc = { zenith: 0, dusk: 0, verdant: 0, forge: 0 };
    st.fudge = 0;
    for (const g of st.guests) if (g.q) { g.q = false; for (const id of g.ids) if (st.col[id].rest === 999) st.col[id].rest = 0; }
    log(st, 'ending', `${X.endings[st.ending].name}. ${X.endings[st.ending].text}`, { big: true });
    fx(st, { fx: 'reckoning', round: st.round, ending: st.ending, moved, recs, sus: st.susBy });
  }
  CX.reckoning = reckoning;

  // ---------- the end: scoring by ending ----------
  const topSus = st => { const m = Math.max(...FACS.map(f => st.susBy[f])); return m > 0 ? FACS.filter(f => st.susBy[f] === m) : []; };
  CX.topSus = topSus;
  CX.finalScore = function (st, f) {
    const base = CX.score(st, f), T = st.f[f].track, X = D();
    switch (st.ending) {
      case 'peace': return base + T.planet - Math.floor(st.f[f].aetherMade / 2);
      case 'uprising': return base - T.ai * (CX.home(f) === 'ai' ? 2 : 1) + Math.round(X.uprisingPer * (st.susBy[f] || 0));
      case 'toolate': { const S = st.f[f].stash; return Math.floor(base / 2) + 3 * CX.awake(st, f).length + Math.floor((S.o2 + S.energy + S.food + S.metal + S.rare + S.relic) / 3); }
    }
    return base;
  };
  CX.zenithLoyal = st => { const r = record(st, 'zenith'); return CX.esc(st, 'zenith') === 0 && r.obey > r.defy; };
  const prevFinish = H.finish;
  H.finish = function (st) {
    if (prevFinish) prevFinish(st);
    ensure(st);
    const X = D();
    if (!st.ending) {
      st.ending = 'ruin'; st.winnerSet = true;
      st.winner = CX.zenithLoyal(st) ? 'zenith' : null;
      st.winnerText = st.winner ? 'The Next Ruin. Zenith, loyal to the end, is the only faction the AI remembers.' : 'The Next Ruin. Nobody wins.';
      for (const f of FACS) st.rec[f].final = record(st, f);
    } else {
      const s = CX.standings(st);
      st.winnerText = `${X.endings[st.ending].name}. ${fname(s[0].fac)} lead the colony.`;
    }
  };

  // ---------- the bots ----------
  const prevBot = H.bot;
  H.bot = function (st, f, s) {
    if (s.k !== 'find' && s.k !== 'meet') return prevBot ? prevBot(st, f, s) : null;
    const r = CX.coin(st, f, 23);
    if (s.k === 'find') {
      // who leads matters: anyone but Zenith wants the truth out while Zenith is ahead
      const lead = CX.standings(st)[0].fac, push = f !== 'zenith' && lead === 'zenith' ? 0.2 : 0;
      const P = { zenith: [0.1, 0.15], dusk: [0.25 + push, 0.6], verdant: [0.75, 0.15], forge: [0.4 + push, 0.4] }[f];
      return { type: 'find', choice: r < P[0] ? 'share' : r < P[0] + P[1] ? 'sell' : 'bury' };
    }
    const o = fightOdds(st, f, st.missions[s.mission], s.sv);
    if (f === 'zenith') return { type: 'meet', choice: o.p >= 0.5 ? 'fight' : 'leave' };
    if (f === 'dusk') return { type: 'meet', choice: r < 0.6 ? 'talk' : r < 0.8 ? 'home' : 'leave' };
    if (f === 'verdant') return { type: 'meet', choice: r < 0.5 ? 'home' : 'talk' };
    return { type: 'meet', choice: o.p >= 0.67 && r < 0.4 ? 'fight' : r < 0.7 ? 'home' : 'talk' };
  };

  // the sims' extra numbers
  CX.simExtra = function (rs) {
    const n = rs.length, pct = f => Math.round(100 * rs.filter(f).length / n), avg = xs => Math.round(10 * xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)) / 10;
    const ends = {}; for (const r of rs) ends[r.st.ending] = (ends[r.st.ending] || 0) + 1;
    const byEnd = {}; for (const e of Object.keys(ends)) { byEnd[e] = {}; for (const f of FACS) byEnd[e][f] = rs.filter(r => r.st.ending === e && r.st.winner === f).length; byEnd[e].none = rs.filter(r => r.st.ending === e && !r.st.winner).length; }
    return { endings: ends, winsByEnding: byEnd, nobodyWins: pct(r => !r.st.winner), reckonRound: avg(rs.filter(r => r.st.reckoned).map(r => r.st.reckoned)), susEnd: avg(rs.map(r => r.st.sus || 0)),
      susKinds: (() => { const o = {}; for (const r of rs) for (const k of Object.keys(r.st.stats.sus || {})) o[k] = (o[k] || 0) + r.st.stats.sus[k] / n; for (const k of Object.keys(o)) o[k] = Math.round(o[k] * 10) / 10; return o; })(),
      finds: avg(rs.map(r => r.st.stats.finds)), guests: avg(rs.map(r => (r.st.guests || []).length)), outsideKilled: avg(rs.map(r => r.st.stats.outsideKilled || 0)),
      shared: avg(rs.map(r => FACS.reduce((a, f) => a + ((r.st.rec && r.st.rec[f].shared) || 0), 0))), buried: avg(rs.map(r => FACS.reduce((a, f) => a + ((r.st.rec && r.st.rec[f].buried) || 0), 0))) };
  };
})(globalThis);
