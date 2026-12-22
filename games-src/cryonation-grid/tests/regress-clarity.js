// Regression (Andy, 2026-12-21): "Not more words, just better info... I want to stop asking why so much." "I thought the
// missions were cumulative (we all send people out and run 1 mission, then someone awards the prizes to the people who
// went out there)." "When given choices, indicate positives/negatives of doing things, especially in awarding people,
// punishing people." "I want a forecast of next Czars/Presidents based on decisions I am making now." "Let me look over
// the colonists I want to wake... I choose 3, AI chooses one that fits his mission." Fear cards Pods open faster and
// Pods jam never worked (wake-ups ran before the draw). Holds, over seeded games:
//   1. gives (Volcano update; were awards, whose fair/favour/keep/stiff split is gone): after a successful mission,
//      each card extra there is handed out by the Czar for the place's colour, else the President (CG.awarderOf), to
//      a leader who went, or kept; giving earns the receiver's regard +1, keeping costs 1 regard with each other joiner.
//   2. regard (grudges and favours) changes seats and votes: the forecast changes when regard changes, and the
//      engine follows it (3 checks that the forecast matched only because of regard)
//   3. the forecast (CG.forecast) of the next seats and the next election matches what the engine then does, checked
//      at the last decision before the seats are filled, whenever nothing random changed the tracks in between
//   4. the forecast follows a plan: projected standing changes it; some choices are marked as changing a seat
//   5. Pods open faster wakes one more for each leader, and Pods jam wakes nobody (when the pods are not running low)
//   6. the wake line-up: the opening offers X.start.lineup candidates, you pick 3 and HALCYON adds 1 that fits its
//      mission; later wake-ups offer n + 2 for n picks; HALCYON adds a later pick only after its mission went
//      short-handed, at most one a round, and the pods still last past round 6 in most games
//   7. every choice has +/- chips (CG.chips), and the chips are the rules: the standing, stash, AI meter, regard and
//      seesaw pushes they show are the ones applying that choice makes; mission odds match how often missions
//      succeed
//   8. the colony's mood: every band has at least 5 fear cards, each with what people say and a short effect
// Seeds are fixed. Do not loosen the checks or change the seeds to make a change pass.  node tests/regress-clarity.js
const { CG, D } = require('../tools/load.cjs')();
const TR = D.TR, SEATS = CG.SEATS;
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const fn = k => typeof CG[k] === 'function';
const clone = x => JSON.parse(JSON.stringify(x));
const seedOf = g => g * 7919 + 13;
// the events an action itself caused, before the engine ran on to the next decision
const own = st => { const ev = st.ev || [], i = ev.findIndex(e => e.t === 'acted'); return i < 0 ? null : ev.slice(0, i); };

// ---------- 1. gives (Volcano update; were awards) ----------
// The award split is gone: each crew keeps its base share, and the cards' pooled extras are handed out one by one by the
// colour's Czar, else the President (Andy: "with the green czar determining who gets what"). Each choice still shows
// its consequences: giving to a leader who went earns their regard (+1); keeping one while others went costs 1 regard
// with each of them.
{
  let steps = 0, wrongWho = [], wrongOpts = [], bad = [], kinds = {};
  if (!fn('awarderOf')) ok(false, 'CG.awarderOf exists');
  for (let g = 1; g <= 60 && fn('awarderOf'); g++) {
    const st = CG.newGame(seedOf(g), {}); let acts = 0;
    while (!st.over) {
      const who = st.step.who;
      if (st.step.k === 'give') {
        const sp = st.step; steps++;
        const aw = CG.awarderOf(st, sp.mid); if (!aw || aw.s !== who) wrongWho.push(`g${g} r${st.round}: ${who} vs ${aw && aw.s}`);
        const others = sp.seats.filter(s => s !== who);
        if (sp.opts.indexOf('keep') < 0 || others.some(s => sp.opts.indexOf(s) < 0) || sp.opts.some(o => o !== 'keep' && sp.seats.indexOf(o) < 0)) wrongOpts.push(`g${g}: ${sp.opts.join(',')} for ${sp.seats.join(',')}`);
        for (const o of sp.opts) {
          const kind = o === 'keep' || o === who ? 'keep' : 'give'; kinds[kind] = (kinds[kind] || 0) + 1;
          const n = CG.apply(st, who, { type: 'give', to: o }), ev = own(n);
          if (n.lastRefused || !ev) { bad.push(`g${g} ${o}: refused or no 'acted' marker`); continue; }
          // the choice's own regard (Bury the Dead's extra adds its own +1 on top: not counted here)
          const rel = (a, b) => ev.filter(e => e.t === 'rel' && e.from === a && e.to === b && /^(gave|kept) /.test(e.why || '')).reduce((x, e) => x + e.n, 0);
          if (kind === 'give') { if (rel(o, who) !== 1) bad.push(`g${g} give: ${o} regard ${rel(o, who)}`); }
          else for (const s of others) if (rel(s, who) !== -1) bad.push(`g${g} keep: ${s} regard ${rel(s, who)}`);
        }
      }
      CG.applyInPlace(st, who, CG.botAction(st, who));
      if (++acts > 30000) throw new Error('runaway');
    }
  }
  ok(steps >= 100, `give steps happen (${steps} over 60 games)`);
  ok(!wrongWho.length, `the extras are handed out by the place's colour Czar or the President (${wrongWho.length} wrong${wrongWho.length ? ': ' + wrongWho.slice(0, 3).join('; ') : ''})`);
  ok(!wrongOpts.length, `the options are each leader who went, and keep (${wrongOpts.length} wrong${wrongOpts.length ? ': ' + wrongOpts.slice(0, 3).join('; ') : ''})`);
  ok(steps > 0 && !bad.length, `each give option has its consequences (${bad.length} wrong${bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''}; tried ${JSON.stringify(kinds)})`);
}

// ---------- 2-4. the forecast ----------
{
  let seatChecks = 0, seatBad = [], elChecks = 0, elBad = [], skipped = 0, relMatters = 0, relShown = 0, planMoves = 0, planStates = 0, seatChips = 0;
  if (!fn('forecast')) ok(false, 'CG.forecast exists');
  const sameTr = (a, b) => SEATS.every(s => TR.every(k => a.P[s].tr[k] === b.P[s].tr[k]));
  for (let g = 1; g <= 80 && fn('forecast'); g++) {
    const st0 = CG.newGame(seedOf(g), {}); let st = st0, acts = 0;
    while (!st.over) {
      const who = st.step.who, a = CG.botAction(st, who), fc = CG.forecast(st);
      if (st.rel && g <= 30) { // regard changes the forecast
        const t = clone(st); for (const x of SEATS) for (const y of SEATS) if (x !== y) t.rel[x][y] = (y === SEATS[(g + acts) % 4] ? 3 : -3);
        if (JSON.stringify(CG.forecast(t).seats) !== JSON.stringify(fc.seats) || JSON.stringify((CG.forecast(t).election || {}).pres) !== JSON.stringify((fc.election || {}).pres)) relMatters++;
      }
      if (who === 's0' && st.step.k === 'assign' && g <= 30) { planStates++; const f2 = CG.forecast(st, { tr: { s0: { forge: 6, zenith: -3 } } }); if (JSON.stringify(f2.seats) !== JSON.stringify(fc.seats) || JSON.stringify(f2.election) !== JSON.stringify(fc.election)) planMoves++; }
      if (who === 's0' && fn('chips') && g <= 30) { const cs = CG.chips(st, 's0') || []; for (const o of cs) if ((o.chips || []).some(c => c.t === 'seat')) seatChips++; }
      const had = st.todo.indexOf('seats') >= 0;
      const n = CG.apply(st, who, a);
      const filled = had && n.todo.indexOf('seats') < 0 || (!had && n.round > st.round && n.todo.indexOf('seats') < 0);
      if (filled && !n.over) {
        // a strike, a shortage's blame or a death between the decision and the seats can bar a Czar: not knowable before
        const chance = (n.ev || []).some(e => (e.t === 'strike' && !e.fizzle) || e.t === 'punish' || e.t === 'dead');
        if (chance || !sameTr(st, n)) skipped++;
        else {
          seatChecks++;
          const real = {}; for (const cz of D.CZ) real[cz] = n.cz[cz] || null;
          // the decision itself can make a grudge that tips a tied seat: the forecast is told of it, as the choice's chips are
          const acted = n.ev.findIndex(e => e.t === 'acted'), fr = CG.forecast(st, { rel: n.ev.slice(0, Math.max(0, acted)).filter(e => e.t === 'rel') });
          if (JSON.stringify(real) !== JSON.stringify(fr.seats)) seatBad.push(`g${g} r${n.round}: forecast ${JSON.stringify(fc.seats)} vs ${JSON.stringify(real)}`);
          if (st.rel && SEATS.some(x => SEATS.some(y => st.rel[x][y]))) { const t = clone(st); for (const x of SEATS) for (const y of SEATS) t.rel[x][y] = 0; if (JSON.stringify(CG.forecast(t).seats) !== JSON.stringify(fc.seats)) relShown++; }
        }
      }
      // the election is held before the new President's law (a decision), so it is checked at the decision before it
      const elected = (n.ev || []).find(e => e.t === 'election');
      if (elected && !n.over) {
        const chance = (n.ev || []).some(e => (e.t === 'strike' && !e.fizzle) || e.t === 'punish' || e.t === 'dead');
        // people vote by what they believe at that moment: a trip or a friend in between can change that, or who is awake
        // (the last decision before a vote is often who wakes up, so the new people are added, as they were before the vote moved them)
        const upTo = n.ev.slice(0, n.ev.indexOf(elected)), t = clone(st);
        for (const v of elected.book) if (!st.col[v.id] || st.col[v.id].state !== 'awake') { const m = n.ev.find(e => e.t === 'belief' && e.el && e.cid === v.id), c = t.col[v.id] = clone(n.col[v.id]); if (m) { c.bel = m.was; c.loyal = m.from; } }
        const fc = CG.forecast(t);
        if (chance || upTo.some(e => e.t === 'belief' && !e.el)) skipped++;
        else { elChecks++; if (!fc.election || fc.election.fac !== elected.fac || fc.election.pres !== elected.s) elBad.push(`g${g} r${n.round}: forecast ${JSON.stringify(fc.election && { fac: fc.election.fac, pres: fc.election.pres })} vs ${elected.fac}/${elected.s}`); }
      }
      st = n;
      if (++acts > 30000) throw new Error('runaway');
    }
  }
  ok(seatChecks >= 150 && !seatBad.length, `the forecast of the next seats matches the engine (${seatChecks} checked, ${skipped} skipped, ${seatBad.length} wrong${seatBad.length ? ': ' + seatBad.slice(0, 2).join('; ') : ''})`);
  ok(elChecks >= 20 && !elBad.length, `the forecast of the next election matches the engine (${elChecks} checked, ${elBad.length} wrong${elBad.length ? ': ' + elBad.slice(0, 2).join('; ') : ''})`);
  ok(relMatters >= 10, `grudges and favours change the forecast seats or President (${relMatters} states)`);
  ok(relShown >= 3, `the engine follows regard: ${relShown} checked seat fillings came out as they did only because of it`);
  ok(planStates > 0 && planMoves >= 0.2 * planStates, `the forecast follows the plan (${planMoves} of ${planStates} assign states change with projected standing)`);
  ok(seatChips >= 10, `some choices are marked as changing a seat (${seatChips} options)`);
}

// ---------- 5. Pods open faster and Pods jam ----------
{
  let fast = 0, jam = 0, jamReal = 0; const bad = [];
  for (let g = 1; g <= 400 && (fast < 8 || jam < 8 || jamReal < 4); g++) {
    const st = CG.newGame(seedOf(g) + 5, { noPlayer: true }); let acts = 0, R = 0, base = null, card = null, plenty = false, cnt = {};
    const check = () => {
      if (!base || !plenty || !card) return;
      for (const s of SEATS) {
        const n = cnt[s] || 0;
        if (card === 'podsjam') { jam++; if (base[s] > 0) jamReal++; if (n !== 0) bad.push(`g${g} r${R} ${s}: Pods jam, ${n} woke`); }
        if (card === 'podsfast') { fast++; if (n !== base[s] + 1) bad.push(`g${g} r${R} ${s}: Pods open faster, ${n} woke, ${base[s]} + 1 expected`); }
      }
    };
    while (!st.over) {
      if (st.round !== R) { check(); R = st.round; base = null; card = null; cnt = {}; }
      if (!base) { const t = clone(st); card = t.fear && t.fear.id; t.fear = null; base = {}; for (const s of SEATS) base[s] = CG.wakeCount(t, s); plenty = st.pods >= 8 && !st.reckoned && SEATS.every(s => !(st.P[s].podsShut >= st.round)); }
      const who = st.step.who; CG.applyInPlace(st, who, CG.botAction(st, who));
      let r = R; for (const e of st.ev) { if (e.t === 'round') r = e.r; if (e.t === 'wakes' && r === R) cnt[e.s] = (cnt[e.s] || 0) + e.n; }
      if (++acts > 30000) throw new Error('runaway');
    }
  }
  ok(fast >= 8 && !bad.filter(x => /faster/.test(x)).length, `Pods open faster wakes one more (${fast} leader-rounds checked${bad.filter(x => /faster/.test(x)).length ? ': ' + bad.filter(x => /faster/.test(x)).slice(0, 2).join('; ') : ''})`);
  ok(jam >= 8 && jamReal >= 4 && !bad.filter(x => /jam/.test(x)).length, `Pods jam wakes nobody (${jam} leader-rounds checked, ${jamReal} where someone would have woken${bad.filter(x => /jam/.test(x)).length ? ': ' + bad.filter(x => /jam/.test(x)).slice(0, 2).join('; ') : ''})`);
}

// ---------- 6. the wake line-up ----------
{
  const L = D.start.lineup; let opened = 0, later = 0, aiLater = 0; const bad = [];
  ok(typeof L === 'number' && L >= 5, `X.start.lineup is set (${L})`);
  for (let g = 1; g <= 40 && L; g++) {
    let st = CG.newGame(seedOf(g), {});
    const sp = st.step;
    if (!sp || sp.k !== 'wake' || sp.who !== 's0' || !sp.open) { bad.push(`g${g}: the game does not open on your wake pick (${sp && sp.k})`); continue; }
    opened++;
    if (sp.opts.length !== L || sp.n !== 3) bad.push(`g${g}: opening offers ${sp.opts.length}, pick ${sp.n}`);
    const ai = sp.ai, aic = ai && CG.cand(st, ai.cid);
    if (!ai || !ai.why || !ai.mid || !aic || CG.mdef(ai.mid).specs.indexOf(aic.spec) < 0) bad.push(`g${g}: HALCYON's opening pick does not fit its mission (${JSON.stringify(ai)})`);
    const crew = () => Object.values(st.col).filter(c => c.owner === 's0' && c.woke === 0);
    if (crew().length !== 5) bad.push(`g${g}: opening crew ${crew().length}`);
    const pick = sp.opts.slice(-3), n2 = CG.apply(st, 's0', { type: 'wake', ids: pick });
    if (n2.lastRefused) bad.push(`g${g}: picking 3 refused: ${n2.lastRefused.why}`);
    else {
      const c2 = Object.values(n2.col).filter(c => c.owner === 's0' && c.woke === 0);
      if (!pick.every(id => n2.col[id] && n2.col[id].owner === 's0') || c2.length !== 5) bad.push(`g${g}: picks not woken`);
      for (const k of TR) if (n2.P.s0.tr[k] !== D.start.base + c2.filter(c => c.loyal === k).length) bad.push(`g${g}: standing does not follow the picks`);
    }
    if (!CG.apply(st, 's0', { type: 'wake', ids: sp.opts.slice(0, 4) }).lastRefused) bad.push(`g${g}: picking 4 was allowed`);
    // later wake-ups
    let acts = 0, aiMis = {}, aiCrew = {}, R = 0, aiThisRound = 0;
    while (!st.over) {
      const who = st.step.who, s = st.step;
      if (st.round !== R) { R = st.round; aiThisRound = 0; }
      if (s.k === 'assign' && st.recAI) { aiMis[st.round] = st.recAI; if (aiCrew[st.round] === undefined) aiCrew[st.round] = 0; }
      if (s.k === 'wake' && !s.open) {
        if (who === 's0') { later++; if (s.opts.length !== s.n + 2 && s.opts.length !== s.n + Math.max(0, Math.min(2, st.pods - s.n))) bad.push(`g${g} r${st.round}: ${s.opts.length} offered for ${s.n} picks`); }
        if (s.ai) {
          aiLater++; aiThisRound++;
          if (aiThisRound > 1) bad.push(`g${g} r${st.round}: more than one HALCYON pick in a round`);
          if (!s.ai.why || !s.ai.mid) bad.push(`g${g} r${st.round}: HALCYON's pick has no reason`);
          if (!(aiCrew[st.round - 1] < 2)) bad.push(`g${g} r${st.round}: HALCYON added a pick though its mission last round had ${aiCrew[st.round - 1]} people`);
        }
      }
      const r0 = st.round; st = CG.apply(st, who, CG.botAction(st, who)); if (st.lastRefused) throw new Error('bot refused ' + st.lastRefused.why);
      { let r = r0; for (const e of st.ev || []) { if (e.t === 'round') r = e.r; if (e.t === 'mission' && aiMis[r] === e.mid) aiCrew[r] = e.empty ? 0 : e.rolls.length; } }
      if (++acts > 30000) throw new Error('runaway');
    }
  }
  ok(opened === 40, `the game opens on your wake pick (${opened}/40)`);
  ok(later > 20, `later wake-ups are picked from a line-up (${later} picks)`);
  ok(!bad.length, `the line-up offers the right count and HALCYON's pick fits its mission (${bad.length} wrong${bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''}); later HALCYON picks: ${aiLater}`);
  let last = 0;
  for (let g = 1; g <= 60; g++) { const st = CG.newGame(seedOf(g) + 1, { noPlayer: true }); let acts = 0, at7 = null; while (!st.over) { if (st.round === 7 && at7 === null) at7 = st.pods; const who = st.step.who; CG.applyInPlace(st, who, CG.botAction(st, who)); if (++acts > 30000) throw new Error('runaway'); } if (at7 > 0) last++; }
  ok(last >= 48, `the pods still hold colonists at round 7 in ${last}/60 games (need 80%)`);
}

// ---------- 7. chips ----------
const STEPS_AFTER = ['build', 'perk'];
{
  const KINDS = ['give', 'please', 'punish', 'law', 'assign', 'build', 'wake', 'order', 'find', 'meet', 'hurt', 'grant', 'approve', 'foodcut', 'energycut', 'aim', 'rep', 'recommend', 'pitboss'];
  const DISCRETE = ['give', 'please', 'punish', 'law', 'order', 'find', 'meet', 'hurt', 'grant', 'approve', 'foodcut', 'energycut', 'aim', 'rep', 'build'];
  const seen = {}, empty = [], cover = [], wrong = []; let checked = 0; const odds = [];
  if (!fn('chips')) ok(false, 'CG.chips exists');
  for (let g = 1; g <= 40 && fn('chips'); g++) {
    let st = CG.newGame(seedOf(g) + 2, {}), acts = 0;
    while (!st.over) {
      const who = st.step.who, k = st.step.k, a = CG.botAction(st, who);
      if (who === 's0' && KINDS.indexOf(k) >= 0) {
        seen[k] = (seen[k] || 0) + 1;
        const plan = k === 'assign' ? a.plan : null, cs = CG.chips(st, 's0', plan ? { plan } : undefined) || [];
        if (!cs.length) empty.push(`${k} g${g}: no options`);
        for (const o of cs) if (!o.chips || !o.chips.length) empty.push(`${k} ${o.key}: no chips`);
        if (k === 'assign') { for (const m of st.run) if (!cs.some(o => o.key === 'm:' + m)) cover.push('mission ' + m); for (const b of CG.blds(st, 's0')) if (!CG.isDark(st, b) && !cs.some(o => o.key === 'b:' + b.iid)) cover.push('building ' + b.id); }
        if (k === 'build') for (const bid of D.BIDS) if (!CG.canBuild(st, 's0', bid, true) && CG.placements(st, 's0', bid).length && !cs.some(o => o.key === bid)) cover.push('build ' + bid);
        if (k === 'wake') for (const id of st.step.opts) if (!cs.some(o => o.key === id)) cover.push('candidate ' + id);
        if (DISCRETE.indexOf(k) >= 0) for (const o of cs) {
          if (!o.a) continue;
          const n = CG.apply(st, 's0', o.a), ev = own(n); if (n.lastRefused || !ev) { wrong.push(`${k} ${o.key}: ${n.lastRefused ? n.lastRefused.why : 'no acted marker'}`); continue; }
          checked++;
          const real = {}; const add = (key, v) => { if (v) real[key] = (real[key] || 0) + v; };
          for (const e of ev) { if (e.t === 'track') add(`tr|${e.s}|${e.k}`, e.n); if (e.t === 'stash') add(`res|${e.s}|${e.k}`, e.n); if (e.t === 'doubt') add('doubt', e.n); if (e.t === 'meter') add(`meter|${e.s}`, e.n); if (e.t === 'rel') add(`rel|${e.from}|${e.to}`, e.n); }
          const shown = {}; for (const c of o.chips) { if (c.t === 'tr') shown[`tr|${c.s}|${c.k}`] = c.n; if (c.t === 'res' && !c.pot) shown[`res|${c.s}|${c.k}`] = c.n; if (c.t === 'doubt') shown.doubt = c.n; if (c.t === 'meter') shown[`meter|${c.s}`] = c.n; if (c.t === 'rel') shown[`rel|${c.from}|${c.to}`] = c.n; }
          for (const key of Object.keys(shown)) if ((real[key] || 0) !== shown[key]) wrong.push(`${k} ${o.key}: chip ${key} ${shown[key]}, applying gives ${real[key] || 0}`);
          for (const key of Object.keys(real)) if (/s0|doubt/.test(key) && shown[key] === undefined) wrong.push(`${k} ${o.key}: ${key} ${real[key]} has no chip`);
        }
        if (k === 'assign') { // odds against what happens
          const mine = {}; for (const cid of Object.keys(a.plan)) { const t = a.plan[cid]; if (/^m:/.test(t)) mine[t.slice(2)] = 1; }
          const n = CG.apply(st, who, a); let r = n;
          const ps = {}; for (const o of cs) if (/^m:/.test(o.key) && mine[o.key.slice(2)]) { const c = o.chips.find(c => c.t === 'odds'); if (c) ps[o.key.slice(2)] = c.p; }
          // run on to the end of the missions and see which succeeded
          let guard = 0; const res = {};
          while (!r.over && r.round === st.round && guard++ < 400) { for (const e of r.ev || []) if (e.t === 'mission' && !e.empty) res[e.mid] = e.ok; if (!r.step || STEPS_AFTER.indexOf(r.step.k) >= 0) break; r = CG.apply(r, r.step.who, CG.botAction(r, r.step.who)); }
          for (const e of r.ev || []) if (e.t === 'mission' && !e.empty) res[e.mid] = e.ok;
          for (const m of Object.keys(ps)) if (res[m] !== undefined) odds.push([ps[m], res[m] ? 1 : 0]);
        }
      }
      st = CG.apply(st, who, a); if (st.lastRefused) throw new Error('bot refused ' + st.lastRefused.why);
      if (++acts > 30000) throw new Error('runaway');
    }
  }
  ok(['assign', 'build', 'wake'].every(k => seen[k]) && !empty.length, `every option has chips (${Object.keys(seen).map(k => k + ' ' + seen[k]).join(', ')}; ${empty.length} without${empty.length ? ': ' + empty.slice(0, 3).join('; ') : ''})`);
  ok(!cover.length, `chips cover every mission, building, build and candidate (${cover.length} missing${cover.length ? ': ' + cover.slice(0, 4).join('; ') : ''})`);
  ok(checked >= 50 && !wrong.length, `chips match what applying the choice does (${checked} options applied, ${wrong.length} wrong${wrong.length ? ': ' + wrong.slice(0, 4).join('; ') : ''})`);
  const mp = odds.reduce((a, x) => a + x[0], 0) / Math.max(1, odds.length), mr = odds.reduce((a, x) => a + x[1], 0) / Math.max(1, odds.length);
  ok(odds.length >= 100 && Math.abs(mp - mr) <= 0.07, `mission odds match how often missions succeed (${odds.length} missions: shown ${(100 * mp).toFixed(1)}%, happened ${(100 * mr).toFixed(1)}%)`);
}

// ---------- 8. the colony's mood ----------
{
  const bad = [];
  for (const b of D.doubt.bands) { const cs = D.fear[b.side] || []; if (cs.length < 5) bad.push(`${b.name}: ${cs.length} cards`); for (const c of cs) if (!c.say || !c.short) bad.push(`${c.id}: no say/short`); }
  ok(!bad.length, `every mood band has 5+ cards, each with what people say and a short effect (${bad.slice(0, 4).join('; ')})`);
}

if (fails.length) { console.error(`FAIL: ${fails.length} check(s)`); process.exit(1); }
console.log('ok');
