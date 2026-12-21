// Regression (Andy's design, 2026-12-21): the mission phase becomes a card draft and the World Tower.
// "if we have 8 locations, 2 of them would correspond to like red... the missions themselves will be a soldier's mission
// or a miner's mission... the color on top will correspond to the mission that they played. And then the card that
// isn't played then will just get thrown out... what the tower is eventually going to see is how many of those missions
// were red, blue, whatever... and then where the AI is and the strength of the colors played will affect the AI's
// response to the colony." Clarified: "you are not necessarily committing a number. You're just saying, I'm sending
// people here";
// "After the czars/president rule, the colonists/people who return vote for the next czar/president";
// "if we get 2 blues and a red, or 6 blues and 2 reds... we look at that breakdown and where the AI or the planet are".
// Holds, over seeded games:
//   1. the map: 8 locations, 2 for each of the four jobs (miner, engineer, farmer, soldier); each location runs one
//      mission whose best specialist is its job
//   2. the deal: each round every leader is dealt 4 cards from one deck (no card in two hands); a card names a
//      location (so a colour and a job) and no head count
//   3. the draft: 3 passes; each pass every leader plays 1 card, then hands pass to the next seat (s0 → s1 → s2 → s3 →
//      s0); the last card of each hand is thrown out; a pass's plays are hidden until everyone has played
//   4. the tower: every played card goes into the tower (12 a round); CG.towerCount counts the cards per colour
//   5. crews: a leader can send people only to locations they played a card for, any number from 1 up to the cap
//      (X.draft.crewMax a card); crews of many sizes are sent; crews from several leaders at one location roll
//      together and the haul is split once (cumulative)
//   6. the response: at round end the colour with the most cards (a tie at the top is "even"), with the band the
//      seesaw stands in, picks the AI's card (X.tower); the leading colour's strength (its share of the cards) with the
//      planet's level (CG.planetLevel: the colony's Aether against the next strike line) adds the planet's answer
//      (X.planet) when the colour is strong, twice as hard when overwhelming: 2 blue + 1 red is not 6 blue + 2 red.
//      The card carries its cause
//   7. the forecast (CG.towerForecast) names the card the tower is heading toward; when neither the tower nor the
//      seesaw's band moves after it is read, it is the card that comes
//   8. bots draft by their lean (each bot's own colour is its most played), and never peek: changing other hands,
//      hidden plays or the deck does not change a bot's pick
//   9. awards: a location's haul is split by the Czar for its colour (Resource, Energy, Food, Pit Boss), else the President
//  10. old saves (made before the draft) load and play to the end; the next round is a draft
//  11. chips: every card in your hand shows what it does, including what it adds to the tower
//  12. "After the czars/president rule, the colonists/people who return vote for the next czar/president (sometimes
//      it's not a vote, it's just decided by the rules we already have in place for the czars)": the next President
//      and Czars are chosen only after the missions resolve, the hauls are split and the crews are home; the seat
//      forecast marks each seat as a vote (an election ahead), held, or decided by rule
// Seeds are fixed. Do not loosen the checks or change the seeds to make a change pass.  node tests/regress-draft.js
const { CG, D } = require('../tools/load.cjs')();
const fs = require('fs'), path = require('path');
const SEATS = CG.SEATS, JOBS = ['miner', 'engineer', 'farmer', 'soldier'];
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const fn = k => typeof CG[k] === 'function';
const clone = x => JSON.parse(JSON.stringify(x));
const seedOf = g => g * 7919 + 101;
const next = s => SEATS[(SEATS.indexOf(s) + 1) % 4];
const jobOf = card => card && (card.job || (D.locs && D.locs[card.loc] && D.locs[card.loc].job));

// ---------- 1. the map ----------
{
  const L = D.locs || {}, ks = Object.keys(L);
  ok(ks.length === 8, `8 locations (${ks.length}: ${ks.join(', ')})`);
  const per = {}; for (const k of ks) per[L[k].job] = (per[L[k].job] || 0) + 1;
  ok(JOBS.every(j => per[j] === 2), `2 locations per job (${JSON.stringify(per)})`);
  const bad = [];
  for (const k of ks) { const mid = fn('locMission') ? CG.locMission({ hole: 1 }, k) : null, m = mid && CG.mdef(mid); if (!m || m.specs.indexOf(L[k].job) < 0 || m.site !== k && !(k === 'hole' && /^hole/.test(m.site))) bad.push(k + ': ' + mid); }
  ok(ks.length && !bad.length, `each location runs a mission for its job, at its site (${bad.join('; ')})`);
  ok(D.jobs && JOBS.every(j => D.jobs[j] && D.jobs[j].color && D.jobs[j].icon && D.jobs[j].name), 'each job has a name, icon and colour (X.jobs)');
}

// play a game, watching the draft
function watch(g, opts, on) {
  let st = CG.newGame(seedOf(g), opts || { noPlayer: true }), acts = 0;
  while (!st.over) {
    const who = st.step.who, a = CG.botAction(st, who);
    if (on) on(st, who, a);
    st = CG.apply(st, who, a); if (st.lastRefused) throw new Error(`g${g} bot refused ${JSON.stringify(a)}: ${st.lastRefused.why}`);
    if (++acts > 30000) throw new Error('runaway');
  }
  return st;
}

// ---------- 2-5. the deal, the draft, the tower, crews ----------
{
  const bad = []; let rounds = 0, drafts = 0, hidden = 0, multi = 0, missions = 0, capOk = 0, anySize = 0, splits = 0; const sizes = {};
  for (let g = 1; g <= 12; g++) {
    let R = 0, firstHands = null, seenPass = {}, lastHands = null, lastPass = 0, plays = {};
    try {
      watch(g, null, (st, who, a) => {
        const sp = st.step;
        if (st.round !== R) {
          if (R && firstHands) { // the round that just ended: 3 plays each, the 4th thrown out
            for (const s of SEATS) if ((plays[s] || 0) !== 3) bad.push(`g${g} r${R} ${s}: ${plays[s] || 0} plays`);
          }
          R = st.round; firstHands = null; lastPass = 0; lastHands = null; plays = {}; seenPass = {};
        }
        if (sp.k !== 'draft') return;
        drafts++;
        const d = st.draft;
        if (!d || !d.hands) { bad.push(`g${g} r${R}: no st.draft.hands`); return; }
        if (!firstHands) {
          firstHands = clone(d.hands); rounds++;
          const ids = []; for (const s of SEATS) { const h = d.hands[s] || []; if (h.length !== 4) bad.push(`g${g} r${R} ${s}: dealt ${h.length}`); ids.push(...h.map(c => c.id)); for (const c of h) if (!jobOf(c) || c.n != null) bad.push(`g${g} r${R}: card ${JSON.stringify(c)}: a colour and no head count`); }
          if (new Set(ids).size !== ids.length) bad.push(`g${g} r${R}: a card in two hands`);
          if ((st.tower || []).length) bad.push(`g${g} r${R}: tower not empty at the deal`);
        }
        if (sp.pass !== lastPass) { // a new pass: hands came from the previous seat
          if (lastHands && sp.pass === lastPass + 1) for (const s of SEATS) { const from = SEATS[(SEATS.indexOf(s) + 3) % 4], exp = lastHands[from].filter(c => c.id !== lastHands.__played[from]).map(c => c.id).sort().join(); if ((d.hands[s] || []).map(c => c.id).sort().join() !== exp) bad.push(`g${g} r${R} pass ${sp.pass} ${s}: hand not passed from ${from}`); }
          lastHands = clone(d.hands); lastHands.__played = {}; lastPass = sp.pass;
          if ((d.hands[who] || []).length !== 5 - sp.pass) bad.push(`g${g} r${R} pass ${sp.pass}: hand of ${(d.hands[who] || []).length}`);
          if ((st.tower || []).length !== 4 * (sp.pass - 1)) bad.push(`g${g} r${R} pass ${sp.pass}: tower holds ${(st.tower || []).length}`);
        }
        if (sp.to !== next(who)) bad.push(`g${g}: step.to ${sp.to} for ${who}`);
        if (a.type !== 'draft' || !(d.hands[who] || []).some(c => c.id === a.card)) bad.push(`g${g}: bot played ${JSON.stringify(a)}`);
        lastHands.__played[who] = a.card; plays[who] = (plays[who] || 0) + 1;
        // hidden until the pass ends
        const n = CG.apply(st, who, a);
        if (n.step && n.step.k === 'draft' && n.step.pass === sp.pass) { hidden++; if ((n.tower || []).some(t => t.id === a.card)) bad.push(`g${g} r${R}: a play shows before the pass ends`); }
        if (sp.pass === 3 && n.step && n.step.k !== 'draft') {
          const tw = n.tower || [];
          if (tw.length !== 12) bad.push(`g${g} r${R}: tower holds ${tw.length} after the draft`);
          const cnt = fn('towerCount') ? CG.towerCount(n) : {}; const want = {}; for (const j of JOBS) want[j] = 0; for (const t of tw) want[jobOf(t)] += 1;
          if (JSON.stringify(JOBS.map(j => cnt[j] || 0)) !== JSON.stringify(JOBS.map(j => want[j]))) bad.push(`g${g} r${R}: towerCount ${JSON.stringify(cnt)} vs ${JSON.stringify(want)}`);
          const disc = (n.draft && n.draft.disc) || []; if (disc.length !== 4) bad.push(`g${g} r${R}: ${disc.length} thrown out`);
          if (disc.some(c => tw.some(t => t.id === c.id))) bad.push(`g${g} r${R}: a thrown-out card was played`);
        }
      });
    } catch (e) { bad.push(String(e.message || e).slice(0, 120)); }
  }
  ok(rounds >= 100 && drafts >= 12 * rounds, `each round deals 4 cards a leader and drafts 12 plays (${rounds} rounds, ${drafts} draft steps)`);
  ok(hidden > 50, `plays stay hidden until the pass ends (${hidden} checked)`);
  ok(!bad.length, `deal, pass, discard and tower follow the rules (${bad.length} wrong${bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''})`);

  // crews: only to played locations, up to the cards' crews; cumulative across leaders
  const cbad = [];
  for (let g = 20; g <= 30; g++) {
    try {
      watch(g, {}, (st, who, a) => {
        if (st.step.k === 'assign') {
          const mine = (st.tower || []).filter(t => t.s === who), cap = {}, MAX = (D.draft && D.draft.crewMax) || 0;
          for (const t of mine) { const mid = fn('locMission') ? CG.locMission(st, t.loc) : null; cap[mid] = (cap[mid] || 0) + MAX; }
          const sent = {}; for (const cid of Object.keys(a.plan || {})) { const j = a.plan[cid]; if (/^m:/.test(j) && !(st.step.forced || {})[cid]) sent[j.slice(2)] = (sent[j.slice(2)] || 0) + 1; }
          for (const mid of Object.keys(sent)) if (!(sent[mid] <= (cap[mid] || 0))) cbad.push(`g${g} r${st.round} ${who}: ${sent[mid]} sent to ${mid}, cards allow ${cap[mid] || 0}`); else { capOk++; sizes[sent[mid]] = 1; }
          if (who === 's0') {
            const notMine = Object.keys(D.locs || {}).map(k => fn('locMission') ? CG.locMission(st, k) : null).find(mid => mid && !cap[mid]);
            const c = CG.awake(st, who).find(c => CG.canWork(st, c) && !(st.step.forced || {})[c.id]);
            if (notMine && c) { const r = CG.apply(st, who, { type: 'assign', plan: Object.assign({}, st.step.forced, { [c.id]: 'm:' + notMine }) }); if (!r.lastRefused) cbad.push(`g${g} r${st.round}: sent to ${notMine} without a card`); }
            const pm = Object.keys(cap)[0];
            if (pm) {
              const free = CG.awake(st, who).filter(c => CG.canWork(st, c) && !(st.step.forced || {})[c.id]);
              for (const k of [1, Math.min(free.length, cap[pm])]) { const pl = Object.assign({}, st.step.forced); for (const c of free.slice(0, k)) pl[c.id] = 'm:' + pm; const r = CG.apply(st, who, { type: 'assign', plan: pl }); if (r.lastRefused) cbad.push(`g${g} r${st.round}: a crew of ${k} refused: ${r.lastRefused.why}`); else anySize++; }
              if (free.length > cap[pm]) { const pl = Object.assign({}, st.step.forced); for (const c of free.slice(0, cap[pm] + 1)) pl[c.id] = 'm:' + pm; const r = CG.apply(st, who, { type: 'assign', plan: pl }); if (!r.lastRefused) cbad.push(`g${g} r${st.round}: ${cap[pm] + 1} sent, over the cap of ${cap[pm]}`); }
            }
          }
        }
      });
    } catch (e) { cbad.push(String(e.message || e).slice(0, 120)); }
    const st = watch(g + 100);
    for (const l of st.log) if (/: \d+ against \d+/.test(l.text)) missions++;
  }
  // cumulative: missions rolled with people of more than one leader
  for (let g = 40; g <= 52; g++) { let st = CG.newGame(seedOf(g), { noPlayer: true }), acts = 0; while (!st.over) { const w = st.step.who; CG.applyInPlace(st, w, CG.botAction(st, w)); for (const e of st.ev) { if (e.t === 'mission' && !e.empty && e.seats.length > 1) multi++; if (e.t === 'award') splits++; } if (++acts > 30000) break; } }
  ok((D.draft && D.draft.crewMax) >= 3 && capOk > 50 && anySize > 20 && !cbad.length, `crews go only where your cards say, any size from 1 to the cap (${capOk} checked, ${anySize} sizes tried; ${cbad.length} wrong${cbad.length ? ': ' + cbad.slice(0, 3).join('; ') : ''})`);
  ok(Object.keys(sizes).length >= 3, `crews of different sizes go out (${Object.keys(sizes).join(', ')})`);
  ok(multi >= 40 && splits >= 20, `crews from several leaders roll together at one location, and one leader splits the haul (${multi} shared missions, ${splits} splits in 13 games)`);
}

// ---------- 6-7. the response and its forecast ----------
{
  const bad = []; let resp = 0, fcChecked = 0, fcMatch = 0, fcStill = 0, tops = {}, planets = 0;
  const T = D.tower || {};
  for (const b of D.doubt.bands) for (const k of JOBS.concat(['even'])) { const id = T[b.side] && T[b.side][k]; if (!id || !(D.fear[b.side] || []).some(c => c.id === id)) bad.push(`X.tower ${b.side}/${k}: ${id}`); }
  let turned = 0;
  for (let g = 1; g <= 40; g++) {
    let fc = null, fcBand = null, fcTower = null, fcLevel = null, lastR = 0;
    try {
      watch(g, { noPlayer: true }, (st, who, a) => {
        if (!fn('towerForecast')) return;
        if (st.step.k !== 'draft' && st.round && !st.reckoned) { const f = CG.towerForecast(st); fc = f; fcBand = CG.band(st).side; fcLevel = fn('planetLevel') ? CG.planetLevel(st) : null; fcTower = JSON.stringify(st.tower || []); }
        const n = CG.apply(st, who, a);
        if (n.round > lastR) { if (lastR >= 1 && !n.reckoned) turned++; lastR = n.round; }
        for (const e of n.ev || []) if (e.t === 'tower') {
          resp++;
          const cnt = {}; for (const j of JOBS) cnt[j] = 0; for (const t of (e.tower || st.tower || [])) cnt[jobOf(t)] += 1;
          const mx = Math.max(...JOBS.map(j => cnt[j])), top = JOBS.filter(j => cnt[j] === mx).length === 1 ? JOBS.find(j => cnt[j] === mx) : 'even';
          tops[top] = (tops[top] || 0) + 1;
          if (e.top !== top) bad.push(`g${g} r${st.round}: top ${e.top}, counts say ${top}`);
          if (!T[e.side] || T[e.side][top] !== e.id) bad.push(`g${g} r${st.round}: ${e.side}/${top} gave ${e.id}`);
          const S = D.towerSev || {}, strong = top !== 'even' && mx >= S.strong, wantP = strong && e.level && e.level !== 'calm' ? (D.planet && D.planet[top] && D.planet[top].id) : null;
          if (['calm', 'restless', 'angry'].indexOf(e.level) < 0) bad.push(`g${g} r${st.round}: planet level ${e.level}`);
          if ((e.planet || null) !== (wantP || null)) bad.push(`g${g} r${st.round}: planet answer ${e.planet} (${top} ${mx}, ${e.level}), expected ${wantP}`);
          if (wantP) { planets++; if (e.pn !== (e.level === 'angry' ? 2 : 1) * (mx >= S.over ? 2 : 1)) bad.push(`g${g} r${st.round}: planet strength ${e.pn}`); }
          if (fc) { fcChecked++; if (fc.id === e.id && (fc.planet || null) === (e.planet || null)) fcMatch++; if (fcBand === e.side && fcLevel === e.level && fcTower === JSON.stringify(e.tower || [])) { fcStill++; if (fc.id !== e.id || (fc.planet || null) !== (e.planet || null)) bad.push(`g${g} r${st.round}: forecast ${fc.id}/${fc.planet} but ${e.id}/${e.planet} came with nothing changed`); } }
          fc = null;
        }
        // the card in play next round is the tower's, and says why
        for (const e of n.ev || []) if (e.t === 'fear' && n.round > 1 && !e.top) bad.push(`g${g} r${n.round}: card ${e.id} with no cause`);
      });
    } catch (e) { bad.push(String(e.message || e).slice(0, 120)); }
  }
  ok(resp >= 150 && resp >= turned, `the tower answers at the end of each round (${resp} responses for ${turned} rounds turned with HALCYON on; tops ${JSON.stringify(tops)})`);
  ok(Object.keys(tops).length >= 4, 'more than one colour leads the tower across games');
  ok(fcStill >= 50 && fcMatch >= 0.6 * fcChecked, `the forecast is the card that comes when nothing moves (${fcStill} checked), and right ${fcMatch}/${fcChecked} overall`);
  ok(planets >= 20, `the planet answers a strong colour (${planets} times in 40 games)`);
  ok(!bad.length, `the response follows the table, the colour mix, the seesaw and the planet (${bad.length} wrong${bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''})`);
  // the mix matters: 2 blue + 1 red and 6 blue + 2 red lead the same way, but only the strong lead stirs the planet
  if (fn('towerRead') && fn('planetLevel')) {
    let st = CG.newGame(seedOf(3), { noPlayer: true }); while (!(st.step.k === 'draft')) st = CG.apply(st, st.step.who, CG.botAction(st, st.step.who));
    st = clone(st); st.angerLine = SEATS.reduce((a, s) => a + CG.gridAeth(st, s), 0) + 6;
    const mk = (b, r) => Array.from({ length: b }, (_, i) => ({ s: SEATS[i % 4], id: 'x' + i, loc: 'spire', job: 'engineer' })).concat(Array.from({ length: r }, (_, i) => ({ s: SEATS[i % 4], id: 'y' + i, loc: 'caves', job: 'miner' })));
    const a = CG.towerRead(st, mk(2, 1)), b = CG.towerRead(st, mk(6, 2)), c = CG.towerRead(st, mk(8, 2));
    ok(a.top === 'engineer' && b.top === 'engineer' && a.id === b.id && !a.planet && b.planet && c.planet === b.planet && c.pn === 2 * b.pn, `2 blue + 1 red: ${a.id}${a.planet ? ' + ' + a.planet : ''}; 6 blue + 2 red: ${b.id} + ${b.planet} ×${b.pn}; 8 blue: ×${c.pn} (planet ${CG.planetLevel(st)})`);
  } else ok(false, 'CG.towerRead and CG.planetLevel exist');
}

// ---------- 8. bots draft by lean, without peeking ----------
{
  const LEAN_JOB = { baron: 'miner', green: 'farmer', loyal: 'engineer', smug: 'soldier' };
  const share = {}; let probes = 0; const peeks = [];
  const scramble = (st, seat, k) => {
    const s2 = clone(st), d = s2.draft;
    for (const s of SEATS) if (s !== seat && d.hands[s]) d.hands[s] = d.hands[s].map((c, i) => Object.assign({}, c, { loc: Object.keys(D.locs)[(Object.keys(D.locs).indexOf(c.loc) + k + i) % 8] }));
    for (const s of Object.keys(d.pend || {})) if (s !== seat && d.pend[s]) d.pend[s] = Object.assign({}, d.pend[s], { loc: Object.keys(D.locs)[(Object.keys(D.locs).indexOf(d.pend[s].loc) + k) % 8] });
    if (d.deck) d.deck = d.deck.slice().reverse();
    s2.rng = (s2.rng ^ Math.imul(0x5bd1e995, k)) >>> 0;
    return s2;
  };
  for (let g = 1; g <= 30; g++) {
    try {
      watch(g, { noPlayer: true }, (st, who, a) => {
        if (st.step.k !== 'draft') return;
        const L = st.P[who].lead, card = st.draft.hands[who].find(c => c.id === a.card);
        const sh = share[L] = share[L] || {}; sh[jobOf(card)] = (sh[jobOf(card)] || 0) + 1;
        if (g <= 12) for (const k of [1, 2]) { probes++; const b = CG.botAction(scramble(st, who, k), who); if (JSON.stringify(a) !== JSON.stringify(b)) peeks.push(`g${g} r${st.round} ${who}`); }
      });
    } catch (e) { peeks.push(String(e.message || e).slice(0, 120)); }
  }
  const leanOk = Object.keys(LEAN_JOB).filter(L => share[L] && Object.keys(share[L]).sort((a, b) => share[L][b] - share[L][a])[0] === LEAN_JOB[L]);
  ok(leanOk.length === 4, `each bot plays its own colour most (${Object.keys(share).map(L => L + ' ' + JSON.stringify(share[L])).join('; ')})`);
  ok(probes > 200 && !peeks.length, `bots draft without peeking at other hands or hidden plays (${probes} probes, ${peeks.length} peeks${peeks.length ? ': ' + peeks.slice(0, 3).join('; ') : ''})`);
}

// ---------- 9. awards by colour ----------
{
  const CZ = { miner: 'resource', engineer: 'energy', farmer: 'food', soldier: 'pitboss' }; const bad = []; let n = 0;
  for (let g = 1; g <= 20; g++) {
    try {
      watch(g, { noPlayer: true }, (st, who) => {
        if (st.step.k !== 'award') return;
        const m = CG.mdef(st.step.mid); if (!m.job) { bad.push(`g${g}: award for ${m.id}, not a location mission`); return; }
        n++; const cz = CZ[m.job], want = st.cz[cz] && !CG.czarOff(st, cz) ? cz : 'president';
        if (st.step.cz !== want) bad.push(`g${g} r${st.round}: ${m.job} haul split by ${st.step.cz}, not ${want}`);
      });
    } catch (e) { bad.push(String(e.message || e).slice(0, 120)); }
  }
  ok(n >= 30 && !bad.length, `a location's haul is split by its colour's Czar, else the President (${n} awards; ${bad.length} wrong${bad.length ? ': ' + bad.slice(0, 3).join('; ') : ''})`);
}

// ---------- 10. old saves ----------
{
  const dir = path.join(__dirname, 'fixtures'), bad = []; let loaded = 0;
  for (const f of fs.readdirSync(dir).filter(f => /^old-.*\.json$/.test(f))) {
    try {
      let st = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).payload.st; const r0 = st.round; let drafted = false, acts = 0;
      while (!st.over) { const w = st.step.who; if (st.step.k === 'draft' && st.round === r0 + 1) drafted = true; st = CG.apply(st, w, CG.botAction(st, w)); if (st.lastRefused) throw new Error(`refused at ${st.step && st.step.k}: ${st.lastRefused.why}`); if (++acts > 30000) throw new Error('runaway'); }
      loaded++; if (!drafted) bad.push(f + ': no draft the round after');
    } catch (e) { bad.push(f + ': ' + String(e.message || e).slice(0, 100)); }
  }
  ok(loaded >= 3 && !bad.length, `old saves load and play on, drafting from the next round (${loaded} saves${bad.length ? '; ' + bad.join('; ') : ''})`);
}

// ---------- 11. chips on the cards ----------
{
  const bad = []; let seen = 0;
  for (let g = 1; g <= 6; g++) {
    try {
      watch(g, {}, (st, who) => {
        if (who !== 's0' || st.step.k !== 'draft') return;
        const cs = CG.chips(st, 's0') || [];
        for (const c of st.draft.hands.s0) { seen++; const o = cs.find(o => o.key === c.id); if (!o || !o.a || o.a.type !== 'draft') { bad.push(`${c.id}: no option`); continue; } if (!o.chips.some(x => x.t === 'tower' && x.k === jobOf(c) && x.n === 1)) bad.push(`${c.id}: no tower chip`); }
      });
    } catch (e) { bad.push(String(e.message || e).slice(0, 120)); }
  }
  ok(seen > 40 && !bad.length, `every card in your hand has chips, with what it adds to the tower (${seen} cards; ${bad.slice(0, 3).join('; ')})`);
}

// ---------- 12. seats after the crews come home ----------
{
  const bad = []; let looks = 0, sel = 0;
  for (let g = 1; g <= 12; g++) {
    try {
      watch(g, { noPlayer: true }, (st, who, a) => {
        if (st.step.k === 'assign' || st.step.k === 'build') {
          const f = fn('forecast') ? CG.forecast(st) : {}; looks++;
          const how = f.how || {};
          for (const cz of D.CZ) if (cz === 'president' ? (f.election ? how[cz] !== 'vote' : how[cz] !== 'held') : how[cz] !== 'rule') bad.push(`g${g} r${st.round}: forecast marks ${cz} as ${how[cz]}`);
        }
        const n = CG.apply(st, who, a);
        let r = st.round;
        for (const e of n.ev || []) {
          if (e.t === 'round') r = e.r;
          if ((e.t === 'election' || (e.t === 'czar' && e.how !== 'crisis')) && r > 1) { sel++; if ((n.todo || []).some(t => /^(mission|award|hurt):/.test(t)) || (n.step && /^(mission|award|assign|draft)$/.test(n.step.k) && n.round === r - 1)) bad.push(`g${g} r${r}: seats chosen with crews still out`); }
        }
      });
    } catch (er) { bad.push(String(er.message || er).slice(0, 120)); }
  }
  ok(sel > 50 && looks > 100 && !bad.length, `the next President and Czars are chosen after the hauls are split and the crews are home; the forecast says which seat is a vote and which goes by rule (${sel} selections, ${looks} looks; ${bad.length} wrong${bad.length ? ': ' + bad.slice(0, 3).join('; ') : ''})`);
}

if (fails.length) { console.error(`FAIL: ${fails.length} check(s)`); process.exit(1); }
console.log('ok');
