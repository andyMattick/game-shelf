/* CryoNation: the three rival colony leaders. Pure: a bot reads the state and returns one action. Each has a strong
 * lean that shows in how it builds, who it backs and how it answers the AI:
 *   baron (Ruben Kask, the mining baron)       mines, smelts, builds heavy, wants metal
 *   green (Imani Ost, the planet sympathiser)  builds clean, shares finds, defies and exposes the AI
 *   loyal (Merit Vane, the AI loyalist)        obeys, builds heavy, buries finds, does the AI's missions
 *   smug  (Jax Oduya, the smuggler)            keeps and sells finds, trades, sabotages the leader
 * A bot never reads what its seat could not know: rivals' plans, hidden loyalties (it uses the guess, and for a sleeper nothing) or the order
 * text of another seat. Coins are a hash of the bots' own seed (st.botSeed, fixed at the start), the seat, round and step, so bots never
 * touch the game's dice: changing st.seed or st.rng never changes a bot's choice. */
(function (G) {
  'use strict';
  const CG = G.CG, X = G.CG_DATA, B = X.buildings, TR = X.TR, SEATS = CG.SEATS;
  function coin(st, s, salt) { let h = 2166136261 ^ (st.botSeed | 0); const k = s + '|' + st.round + '|' + (st.step ? st.step.k : '') + '|' + salt + '|' + st.log.length; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; }
  const lean = (st, s) => st.P[s].lead || 'baron';
  // metal a bot leaves in the pot so the colony can brace against a strike due soon (the smuggler leaves none)
  const keep = (st, s) => lean(st, s) === 'smug' ? 0 : st.threats.some(t => !t.gone && t.land - st.round <= 2) ? 6 : 5;
  const LEAN_TR = { baron: 'forge', green: 'verdant', loyal: 'zenith', smug: 'dusk' };
  const leader = (st, not) => CG.standings(st, not).map(x => x.s).find(x => x !== not);
  const loyalOf = c => c.lk ? c.loyal : c.guess;
  const CG_DATA = X, CG_DATA_goal = (st, s) => X.goals[st.P[s].goal];
  // which colours a bot wants big at the end: those it holds most control in (its own count, by what it knows)
  function wantCol(st, s) {
    const C = CG.control(st, s), out = {};
    for (const j of X.JOBS) { const mine = C.ctl[j][s].n, best = Math.max(...SEATS.map(x => C.ctl[j][x].n)); out[j] = mine ? (mine >= best ? 2 : mine * 2 >= best ? 1 : 0.3) : -0.5; }
    return out;
  }

  // ---------- placing a building ----------
  function placeScore(st, s, bid, x, y, rot) {
    const [w, h] = CG.dims(bid, rot), b = { x, y, w, h }, d = B[bid], z = CG.bZone(b), zA = st.zA[s][z];
    const mine = CG.blds(st, s), near = mine.filter(o => CG.adjacent(o, b));
    let v = 0;
    const heavyIn = mine.filter(o => B[o.id].kind === 'heavy' && CG.bZone(o) === z).length;
    if (d.kind === 'heavy') v += -zA * 1.2 - heavyIn * 1.5 + (near.some(o => B[o.id].shield) ? 3 : 0);
    if (d.clean || d.bio) v += zA * 1.5 + heavyIn * 1.5;
    if (d.shield) v += near.length * 2 + zA * 0.5;
    if (d.relay) v += near.filter(o => B[o.id].up > 0).length * 2;
    if (d.filt) v += new Set(CG.cellsOf(b).map(([i, j]) => CG.zoneOf(i, j))).size;
    v += near.length * 0.4;
    // keep room: hug edges of what is open and built
    let wall = 0;
    for (const [i, j] of CG.cellsOf(b)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + dx, q = j + dy; if (u < 0 || q < 0 || u > 5 || q > 5 || !st.P[s].open[q * 6 + u] || CG.occupant(st, s, u, q)) wall++; }
    v += wall * 0.35;
    for (const t of st.threats) if (!t.gone && t.s === s && t.z === z) v -= 1.5;
    return v + coin(st, s, bid + x + ',' + y) * 0.3;
  }
  function bestPlace(st, s, bid) {
    let best = null, bv = -1e9;
    for (const p of CG.placements(st, s, bid)) { const v = placeScore(st, s, bid, p.x, p.y, p.rot); if (v > bv) { bv = v; best = p; } }
    return best;
  }
  CG.bestPlace = bestPlace;

  // ---------- what to build ----------
  function deficits(st, s) {
    const n = CG.needs(st, s), p = st.P[s], out = {};
    for (const k of ['o2', 'food', 'energy']) out[k] = n[k] + 1 - (p.made[k] || 0);
    return out;
  }
  function buildValue(st, s, bid) {
    const d = B[bid], L = lean(st, s), def = deficits(st, s), pot = st.pot;
    let v = 1 + d.tier * 1.6;
    const mk = Object.keys(d.make)[0];
    if (mk && def[mk] > 0) v += 2 + def[mk] * 1.2;
    if (mk && pot[mk] < 6) v += 1.5;
    if (d.mine && !CG.blds(st, s).some(b => B[b.id].mine)) v += 3;
    if (mk === 'metal') v += 1;
    const ae = CG.gridAeth(st, s), mz = Math.max(...st.zA[s]);
    if (d.clean || d.shield || d.bio) v += ae / 5 + (mz >= 5 ? mz / 2 : 0);
    if ((d.aeth || 0) >= 2 && mz >= 8) v -= 2;
    if (bid === 'vault' && !CG.has(st, s, 'vault') && st.threats.some(t => !t.gone && t.s === s)) v += 2;
    if (L === 'baron') { if (d.mine || bid === 'fusion' || bid === 'fcore') v += 3; if (d.kind === 'heavy') v += 1; }
    if (L === 'green') { if (d.kind === 'clean') v += 3.2; if (d.kind === 'heavy' && !d.mine) v -= 1.5; if (bid === 'recycling') v += 1.5; }
    if (L === 'loyal') { if (d.kind === 'heavy') v += 2.8; if (d.kind === 'clean') v -= 1; }
    if (L === 'smug') { if (['vault', 'recycling', 'incinerator', 'aquaponics', 'hydro', 'relay'].indexOf(bid) >= 0) v += 1.5; if (d.tier === 3) v += 1.5; }
    // workers: a building nobody can staff is worth less
    const staff = CG.awake(st, s).length, slots = CG.blds(st, s).reduce((a, b) => a + B[b.id].slots.length, 0);
    const over = slots + d.slots.length - staff - 1;
    if (over > 0) v -= 1.5 * over;
    return v;
  }
  function buildTurn(st, s) {
    const p = st.P[s];
    // the secret goal: metal to the AI, or metal to scrub Aether, a little each round once the side is picked
    if (p.goal === 'metal' && p.side && p.stash.metal >= 3) {
      const G = X.goals.metal[p.side], n = p.side === 'ai' ? p.g.fed : p.g.scrub, pace = Math.ceil(G.steps[2] * (st.round - X.goalSideAt + 1) / (X.game.rounds - X.goalSideAt + 1));
      if (n < Math.min(G.steps[2], pace) && (p.side === 'ai' || CG.gridAeth(st, s) > 0)) return { type: p.side === 'ai' ? 'feed' : 'scrub' };
    }
    if (p.plots > 0) { const cells = CG.openable(st, s); if (cells.length) { let best = cells[0], bv = -1; for (const c of cells) { const x = c % 6, y = Math.floor(c / 6); let v = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, q = y + dy; if (u >= 0 && q >= 0 && u < 6 && q < 6 && p.open[q * 6 + u] && !CG.occupant(st, s, u, q)) v += 2; } v += coin(st, s, 'open' + c); if (v > bv) { bv = v; best = c; } } return { type: 'open', cell: best }; } }
    let best = null, bv = 0;
    for (const bid of X.BIDS) {
      const why = CG.canBuild(st, s, bid, true); if (why && !/metal/.test(why)) continue;
      if (CG.blds(st, s).filter(b => b.id === bid).length >= X.maxCopies[B[bid].tier]) continue;
      const pl = bestPlace(st, s, bid); if (!pl) continue;
      const v = buildValue(st, s, bid) + coin(st, s, 'b' + bid) * 0.6 - (why ? 2.5 : 0);
      if (v > bv) { bv = v; best = { bid, pl, short: !!why }; }
    }
    if (best && best.short) {
      if (p.stash.goods > 0 && st.pot.metal > keep(st, s)) return { type: 'trade', res: 'metal' };
      if (!st.flags['req' + s] && st.pot.metal >= 2 + keep(st, s) && !(st.fear && st.fear.id === 'hoarding')) return { type: 'withdraw' };
      return { type: 'done' };
    }
    if (best) return { type: 'build', bid: best.bid, x: best.pl.x, y: best.pl.y, rot: best.pl.rot, bp: true };
    if (p.stash.goods > 0 && st.pot.metal > keep(st, s) && coin(st, s, 'tr') < 0.5) return { type: 'trade', res: 'metal' };
    return { type: 'done' };
  }

  // ---------- who works where ----------
  function missionValue(st, s, mid, board) {
    const m = CG.mdef(mid), L = lean(st, s);
    if (board ? (TR.indexOf(m.fac) >= 0 && st.P[s].tr[m.fac] <= 0) : !CG.canJoin(st, s, mid)) return -99;
    let v = 1.2 + (m.tr || 0) + Object.values(m.trk || {}).reduce((a, b) => a + b, 0);
    const rw = Object.assign({}, m.rew); v += Object.values(rw).reduce((a, b) => a + b, 0) * 0.35;
    if (m.fac === LEAN_TR[L]) v += 2.5;
    if (st.recAI === mid) v += (L === 'loyal' ? 3 : L === 'green' ? -1 : 0.8) + (st.P[s].goal === 'crew' && st.P[s].side === 'ai' ? 2.5 : 0);
    if (st.recPres === mid) v += 1.2;
    if (m.find) v += L === 'smug' ? 3.5 : L === 'green' ? 3.5 : 1.5;
    if (m.land) v += 1.5 + (CG.openable(st, s).length ? 0 : -2);
    if (m.clear) v += CG.gridAeth(st, s) / 4;
    if (m.sabotage) v += L === 'smug' ? 0 : -1;
    v -= m.dg * 0.6;
    return v;
  }
  function workerFit(st, c, b, slot) {
    const d = B[b.id];
    let v = c.spec === slot ? 2 : 0;
    const ln = d.lines[loyalOf(c)];
    if (ln && ln[1].out) v += ln[1].out;
    return v;
  }
  // ---------- the draft: play a card by lean, from what the bot can see (its own hand and crew, the tower so far) ----------
  const LEAN_JOB = { baron: 'miner', green: 'farmer', loyal: 'engineer', smug: 'soldier' };
  function cardValue(st, s, c, want) {
    const L = lean(st, s), mid = CG.locMission(st, c.loc), cd = CG.cardDef(c.id) || {}, side = st.P[s].side;
    let v = (c.job === LEAN_JOB[L] ? (L === 'smug' ? 2 : 1.5) : 0) + missionValue(st, s, mid, 1) * 0.5;
    // the cube: a colour this bot controls is worth more left in the tower at the end
    v += want[c.job] * (L === 'smug' ? 0.3 : 1.2);
    // the extra, and the push: toward the side its goal is on (the bar decides how hard the angry side bites)
    if (cd.fx) { if (cd.fx.res) v += Object.values(cd.fx.res).reduce((a, b) => a + b, 0) * 0.5; if (cd.fx.safe || cd.fx.danger < 0) v += 0.6; if (cd.fx.clear) v += CG.gridAeth(st, s) * 0.08; if (cd.fx.recruit || cd.fx.plot) v += 0.8; }
    if (cd.push && side) v += cd.push === side ? 0.5 : -0.2;
    if (cd.push === 'ai' && L === 'loyal') v += 0.4; if (cd.push === 'planet' && L === 'green') v += 0.4;
    v += Math.min(3, CG.awake(st, s).filter(x => x.spec === c.job && CG.canWork(st, x)).length) * 0.4;
    if (st.recAI === mid) v += L === 'loyal' ? 2 : L === 'green' ? -1 : 0.4;
    if ((st.tower || []).some(t => t.s === s && t.loc === c.loc)) v -= 1.2; // a second card for the same place adds little
    return v + coin(st, s, 'card' + c.id) * 0.5;
  }
  function draftPick(st, s) {
    const hand = st.draft.hands[s], want = wantCol(st, s);
    let best = null, bv = -1e9;
    // every end of every card (a mixed card has two)
    for (const h of hand) for (const loc of X.ends(CG.cardDef(h.id) || h)) { const c = { id: h.id, loc, job: X.locs[loc].job }, v = cardValue(st, s, c, want); if (v > bv) { bv = v; best = c; } }
    return { type: 'draft', card: best.id, loc: best.loc };
  }
  // send people where the bot's cards say: the buildings keep their workers, the spare go out, some to each place
  function assignDraft(st, s, step) {
    const plan = Object.assign({}, step.forced);
    let free = CG.awake(st, s).filter(c => CG.canWork(st, c) && !plan[c.id]);
    const mine = CG.blds(st, s).filter(b => !CG.isDark(st, b));
    const def = deficits(st, s);
    const prio = b => { const d = B[b.id], mk = Object.keys(d.make)[0]; let v = d.tier; if (mk && ['o2', 'food', 'energy'].indexOf(mk) >= 0) v += 2 + Math.max(0, def[mk]) * 0.5; if (mk === 'metal') v += 2.5; if (d.clean) v += CG.gridAeth(st, s) / 6; if (d.shield) v += 0.5; if (d.train) v -= 1; return v; };
    mine.sort((a, b) => prio(b) - prio(a) || (a.iid < b.iid ? -1 : 1));
    const slots = mine.reduce((a, b) => a + B[b.id].slots.length, 0);
    const locs = [...new Set((st.tower || []).filter(t => t.s === s).map(t => CG.locMission(st, t.loc)))].filter(mid => CG.canJoin(st, s, mid))
      .map(mid => ({ mid, v: missionValue(st, s, mid) })).sort((a, b) => b.v - a.v);
    let spare = free.length - slots;
    if (spare < 1 && free.length >= 3 && locs.length) spare = 1;
    const send = (mid, n) => {
      // the best hands first, then those who won't argue with the ones already going
      const m = CG.mdef(mid), pool = free.filter(c => CG.mayGo(st, c)), crew = [];
      const val = c => (m.specs.indexOf(c.spec) >= 0 ? 1.5 : 0) + c.skill + CG.mood(st, crew.concat([c]).map(x => x.id), s, m).n;
      while (crew.length < n && pool.length) { pool.sort((a, b) => val(b) - val(a) || (a.id < b.id ? -1 : 1)); crew.push(pool.shift()); }
      for (const c of crew) { plan[c.id] = 'm:' + mid; free = free.filter(x => x !== c); } return crew.length; };
    for (let i = 0; i < locs.length && spare > 0; i++) {
      const left = locs.length - i, mid = locs[i].mid;
      // two or more (taken off a building if need be), as one alone rarely makes it; one more on the
      // President's pick, which pays for each who went; up to 4 when people are spare
      // a full crew of 4 to the best place when 5 or more are spare: the bigger crew is likelier to bring the bonus home
      const n = Math.min(CG.cardCap(st, s, mid), i === 0 && spare >= 5 ? 4 : Math.max(2, Math.ceil(spare / left)) + (mid === st.recPres ? 1 : 0), 4);
      spare -= send(locs[i].mid, n);
    }
    for (let pass = 0; pass < 3; pass++) {
      for (const b of mine) {
        const d = B[b.id], have = Object.values(plan).filter(t => t === 'b:' + b.iid).length;
        if (have > pass || have >= d.slots.length || !free.length) continue;
        const slot = d.slots[have];
        free.sort((x, y) => workerFit(st, y, b, slot) - workerFit(st, x, b, slot) || (x.id < y.id ? -1 : 1));
        const c = free.shift(); plan[c.id] = 'b:' + b.iid;
      }
    }
    for (const l of locs) { if (!free.length) break; const have = Object.values(plan).filter(t => t === 'm:' + l.mid).length; send(l.mid, CG.cardCap(st, s, l.mid) - have); }
    if (CG.modsFor(st, s, plan).noWaste) for (const cid of Object.keys(plan)) { const t = plan[cid]; if (/^m:/.test(t) && CG.mdef(t.slice(2)).tags.indexOf('waste') >= 0 && !step.forced[cid]) plan[cid] = 'rest'; }
    return { type: 'assign', plan };
  }
  function assign(st, s, step) {
    if (st.run.some(mid => CG.mdef(mid).job)) return assignDraft(st, s, step);
    const plan = Object.assign({}, step.forced), L = lean(st, s);
    let free = CG.awake(st, s).filter(c => CG.canWork(st, c) && !plan[c.id]);
    const mine = CG.blds(st, s).filter(b => !CG.isDark(st, b));
    const def = deficits(st, s);
    const prio = b => { const d = B[b.id], mk = Object.keys(d.make)[0]; let v = d.tier; if (mk && ['o2', 'food', 'energy'].indexOf(mk) >= 0) v += 2 + Math.max(0, def[mk]) * 0.5; if (mk === 'metal') v += 2.5; if (d.clean) v += CG.gridAeth(st, s) / 6; if (d.shield) v += 0.5; if (d.train) v -= 1; return v; };
    mine.sort((a, b) => prio(b) - prio(a) || (a.iid < b.iid ? -1 : 1));
    const slots = mine.reduce((a, b) => a + B[b.id].slots.length, 0);
    const ms = st.run.map(mid => ({ mid, v: missionValue(st, s, mid) })).filter(x => x.v > 2.5).sort((a, b) => b.v - a.v);
    // missions take the people the buildings can spare; at least one crew of two once the colony has 6 able hands
    let spare = free.length - slots;
    let want = Math.max(0, Math.floor(spare / 2));
    if (want === 0 && free.length >= 6 && ms.length) want = 1;
    if (L === 'loyal' && st.recAI && ms.some(x => x.mid === st.recAI) && free.length >= 4) want = Math.max(want, 1);
    want = Math.min(want, 3, ms.length);
    for (let i = 0; i < want; i++) {
      const m = CG.mdef(ms[i].mid);
      const n = Math.min(m.max, i === 0 && spare >= 6 ? 3 : 2);
      const crew = free.filter(c => CG.mayGo(st, c)).sort((a, b) => ((m.specs.indexOf(b.spec) >= 0) - (m.specs.indexOf(a.spec) >= 0)) || b.skill - a.skill || (a.id < b.id ? -1 : 1)).slice(0, n);
      if (crew.length < 2) continue;
      for (const c of crew) { plan[c.id] = 'm:' + ms[i].mid; free = free.filter(x => x !== c); }
    }
    for (let pass = 0; pass < 3; pass++) {
      for (const b of mine) {
        const d = B[b.id], have = Object.values(plan).filter(t => t === 'b:' + b.iid).length;
        if (have > pass || have >= d.slots.length || !free.length) continue;
        const slot = d.slots[have];
        free.sort((x, y) => workerFit(st, y, b, slot) - workerFit(st, x, b, slot) || (x.id < y.id ? -1 : 1));
        const c = free.shift(); plan[c.id] = 'b:' + b.iid;
      }
    }
    if (free.length >= 2 && ms.length) for (const c of free.splice(0)) plan[c.id] = 'm:' + ms[0].mid;
    if (CG.modsFor(st, s, plan).noWaste) for (const cid of Object.keys(plan)) { const t = plan[cid]; if (/^m:/.test(t) && CG.mdef(t.slice(2)).tags.indexOf('waste') >= 0 && !step.forced[cid]) plan[cid] = 'rest'; }
    return { type: 'assign', plan };
  }

  // ---------- everything else ----------
  const LAWS = { baron: ['iquota', 'drive', 'shifts', 'openland', 'overtime', 'automate', 'freetrade', 'salvage'], green: ['cleanq', 'opendoors', 'due', 'ration', 'sealed', 'amnesty', 'openland', 'iquota'],
    loyal: ['quota', 'oath', 'automate', 'overtime', 'drive', 'iquota', 'sealed', 'freetrade'], smug: ['amnesty', 'freetrade', 'salvage', 'sealed', 'openland', 'drive', 'opendoors', 'overtime'] };
  const PERKS = { baron: ['deepdrill', 'prefab', 'salvager', 'lamps', 'heatsink'], green: ['greenhouse', 'scrubbers', 'mirrors', 'vaultplus', 'scouts'], loyal: ['heatsink', 'prefab', 'skip', 'lamps', 'relayplus'], smug: ['salvager', 'scouts', 'lamps', 'surveyor', 'skip'] };
  CG.botAction = function (st, s) {
    const step = st.step, L = lean(st, s), k = step.k;
    if (k === 'wake') return { type: 'wake', ids: step.open ? step.cur.slice() : CG.autoPicks(st, s, step.opts, step.n, LEAN_TR[L]) };
    if (k === 'give') {
      // a card's extra: the Czar keeps it when greedy (the smuggler, the baron with a metal haul), else gives it to the
      // sender it likes best, or who sent the most; a friend first, a grudge last
      const r = coin(st, s, 'give'), others = step.seats.filter(x => x !== s), rg = x => CG.relOf(st, s, x);
      const greed = L === 'smug' ? 0.25 : L === 'baron' ? 0.3 : L === 'loyal' ? 0.2 : 0.1;
      if (!others.length || r < greed) return { type: 'give', to: 'keep' };
      const to = others.slice().sort((a, b) => rg(b) - rg(a) || step.seats.indexOf(a) - step.seats.indexOf(b))[0];
      return { type: 'give', to };
    }
    if (k === 'side') {
      // the side whose goal looks likelier to pay: progress so far toward each side's last step, with a lean
      // a count that grows round by round is projected to the end; one that stands (what is on the grid now) is not
      const g = CG.goalProgress(st, s), G = CG_DATA_goal(st, s), fr = sd => g.n[sd] / G[sd].steps[2] * (G[sd].grows ? CG_DATA.game.rounds / Math.max(1, st.round - 1) : 1);
      const tilt = L === 'loyal' ? 0.15 : L === 'green' ? -0.15 : 0;
      return { type: 'side', side: fr('ai') + tilt + (coin(st, s, 'side') - 0.5) * 0.3 >= fr('planet') ? 'ai' : 'planet' };
    }
    if (k === 'please') {
      // who to please: the chooser never takes the hit, so the smuggler and the baron like it hard (it lands on rivals),
      // the others want it gentle for the colony; then the side its own goal leans to, its lean, and the gift
      const mult = { mild: 1, restless: 1.5, angry: 2 }, side = st.P[s].side, hard = L === 'smug' || L === 'baron' ? 0.7 : -1.1;
      const v = sd => mult[step.angry[sd].str] * hard + (side === sd ? 0.8 : 0) + (L === 'loyal' && sd === 'ai' ? 0.6 : 0) + (L === 'green' && sd === 'planet' ? 0.6 : 0)
        + (sd === 'planet' ? CG.gridAeth(st, s) * 0.03 : 0) + (coin(st, s, 'please' + sd) - 0.5) * 0.8;
      return { type: 'please', side: v('planet') >= v('ai') ? 'planet' : 'ai' };
    }
    if (k === 'hit') {
      // who takes the tower's event: the loyalist hands it to whoever doubts HALCYON most, the baron to the richest, the
      // green to the dirtiest grid, the smuggler to whoever it likes least; a grudge (regard) always counts
      const rg = x => CG.relOf(st, s, x), r = coin(st, s, 'hit');
      const lead = CG.standings(st, s)[0].s;
      const sc = x => -rg(x) + CG.apart(st, s, x, s) * 0.6 + (x === lead ? 0.8 : 0) + (L === 'loyal' ? -st.P[x].meter * 0.6 : L === 'baron' ? CG.total(st, x) * 0.05 : L === 'green' ? CG.gridAeth(st, x) * 0.3 : (coin(st, x, 'hit' + s) - 0.5) * 2) + r * 0.01;
      const best = step.opts.map(o => ({ o, v: o.split('.').reduce((a, x) => a + sc(x), 0) })).sort((a, b) => b.v - a.v || (a.o < b.o ? -1 : 1))[0];
      return { type: 'hit', to: best.o };
    }
    if (k === 'place') { const bid = step.need[0], pl = bestPlace(st, s, bid); return { type: 'place', bid, x: pl.x, y: pl.y, rot: pl.rot }; }
    if (k === 'law') { const pr = LAWS[L]; return { type: 'law', id: step.opts.slice().sort((a, b) => (pr.indexOf(a) < 0 ? 99 : pr.indexOf(a)) - (pr.indexOf(b) < 0 ? 99 : pr.indexOf(b)))[0] }; }
    if (k === 'order') {
      const o = st.order, r = coin(st, s, 'ord'), quiet = st.fear && st.fear.id === 'quiet';
      let c;
      if (L === 'loyal') c = r < 0.9 ? 'obey' : 'change';
      else if (L === 'green') c = st.P[s].meter <= -3 ? (r < 0.35 ? 'expose' : 'change') : r < 0.45 ? 'expose' : r < 0.8 ? 'defy' : 'change';
      else if (L === 'smug') c = (o.id === 'ration' || o.id === 'switch') && o.target !== s ? 'obey' : r < 0.4 ? 'change' : r < 0.6 ? 'obey' : r < 0.8 ? 'defy' : 'expose';
      else c = o.id === 'core' ? (r < 0.5 ? 'change' : r < 0.8 ? 'defy' : 'expose') : r < 0.35 ? 'obey' : r < 0.7 ? 'change' : 'expose';
      if (c === 'expose' && quiet) c = 'defy';
      // people are control (the Volcano update): a leader the AI is about to stop waking softens instead of defying
      if ((c === 'expose' || c === 'defy') && st.P[s].meter <= -1) c = 'change';
      return { type: 'order', choice: c };
    }
    if (k === 'recommend') { const own = step.opts.find(m => CG.mdef(m).fac === LEAN_TR[L]); return { type: 'recommend', mid: own || step.opts.slice().sort((a, b) => missionValue(st, s, b, 1) - missionValue(st, s, a, 1))[0] }; }
    if (k === 'pitboss') { const rest = st.board.filter(m => step.forced.indexOf(m) < 0).sort((a, b) => missionValue(st, s, b, 1) - missionValue(st, s, a, 1)); return { type: 'run', mids: step.forced.concat(rest).slice(0, X.runMax) }; }
    if (k === 'assign') return assign(st, s, step);
    if (k === 'draft') return draftPick(st, s);
    if (k === 'hurt') { const top = leader(st, s); const pool = step.pool.slice().sort((a, b) => ((st.col[b].owner === top) - (st.col[a].owner === top)) || ((st.col[a].owner === s) - (st.col[b].owner === s)) || (a < b ? -1 : 1)); return { type: 'hurt', cid: pool[0] }; }
    if (k === 'sabotage') { const top = leader(st, s); const bs = CG.blds(st, top).concat(Object.values(st.B).filter(b => b.owner !== s)); bs.sort((a, b) => B[b.id].tier - B[a.id].tier || (a.iid < b.iid ? -1 : 1)); return { type: 'sabotage', iid: bs[0].iid }; }
    if (k === 'find') {
      const p = st.P[s], r = coin(st, s, 'find');
      if (p.goal === 'secrets' && p.side) return { type: 'find', choice: p.side === 'ai' ? 'keep' : 'share' }; // the secret goal first
      let c = L === 'loyal' ? 'keep' : L === 'green' ? (r < (p.meter <= -1 ? 0.35 : 0.85) ? 'share' : 'keep') : L === 'smug' ? (r < 0.5 ? 'sell' : 'keep') : (p.stash.rare + p.stash.art < 1 ? 'keep' : r < 0.6 ? 'share' : 'sell');
      return { type: 'find', choice: c };
    }
    if (k === 'meet') { const r = coin(st, s, 'meet'); return { type: 'meet', choice: L === 'green' || (L === 'baron' && r < 0.6) || (L === 'smug' && r < 0.3) ? 'home' : 'leave' }; }
    if (k === 'grant') { const open = x => st.P[x].open.filter(Boolean).length; const to = SEATS.slice().sort((a, b) => open(a) - open(b) || ((b === s) - (a === s)))[0]; return { type: 'grant', to }; }
    if (k === 'perk') { const pr = PERKS[L]; return { type: 'perk', id: step.opts.slice().sort((a, b) => (pr.indexOf(a) < 0 ? 99 : pr.indexOf(a)) - (pr.indexOf(b) < 0 ? 99 : pr.indexOf(b)))[0] }; }
    if (k === 'build') return buildTurn(st, s);
    if (k === 'approve') { const top = CG.standings(st, s)[0].s; return { type: 'approve', ok: !(step.for === top && st.pot.metal < 8) && st.pot.metal >= 2 + keep(st, s) }; }
    if (k === 'foodcut' || k === 'energycut') { const r = coin(st, s, k), top = SEATS.filter(x => x !== s).sort((x, y) => CG.total(st, y) + 2 * CG.apart(st, s, y, s) - CG.total(st, x) - 2 * CG.apart(st, s, x, s))[0]; const p = L === 'smug' ? 0.5 : L === 'green' ? 0.4 : 0.3; return { type: 'cut', target: r < p ? top : null }; }
    if (k === 'punish') { const pk = step.low === s ? 'high' : step.high === s ? 'low' : CG.total(st, step.high) + 2 * CG.apart(st, s, step.high, s) > CG.total(st, step.low) + 2 * CG.apart(st, s, step.low, s) ? 'high' : 'low'; return { type: 'punish', pick: pk }; }
    if (k === 'aim') return { type: 'aim', s: step.opts[0] === s ? step.opts[1] : step.opts[1] === s ? step.opts[0] : (CG.total(st, step.opts[0]) + 2 * CG.apart(st, s, step.opts[0], s) >= CG.total(st, step.opts[1]) + 2 * CG.apart(st, s, step.opts[1], s) ? step.opts[0] : step.opts[1]) };
    if (k === 'rep') { const mine = step.opts.find(id => { const t = st.threats.find(x => x.id === id); return t && (t.s === s || t.all); }); return { type: 'rep', id: mine || null }; }
    return null;
  };
})(globalThis);
