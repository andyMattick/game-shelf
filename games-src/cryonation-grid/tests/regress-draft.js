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
//   4. the tower: every played card goes into the tower (12 a round, st.tower; each also drops a cube in the bag);
//      CG.towerCount counts the cards per colour
//   5. crews: a leader can send people only to locations they played a card for, any number from 1 up to the cap
//      (X.draft.crewMax a card); crews of many sizes are sent; crews from several leaders at one location roll
//      together and the haul is split once (cumulative)
//   6-7. (replaced by Andy's bag rule, 2026-12-21: see tests/regress-tower-bag.js)
//   8. bots draft by their lean (each bot's own colour is its most played), and never peek: changing other hands,
//      hidden plays or the deck does not change a bot's pick
//   9. gives (was awards): a place's extras are handed out by the Czar for its colour (Resource, Energy, Food, Pit Boss), else the President
//  10. old saves (made before the Volcano update) are retired, not played on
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
        // (Andy, 2026-12-23: "me playing a card is me voting where the colony goes. I don't have to commit people until the
        // mission czar identifies the troops"): nobody goes with a card; people are sent, any number, to the trips announced
        const sp = st.step;
        if (sp.k === 'draft' && a.crew) cbad.push(`g${g} r${st.round}: a card sends people`);
        if (sp.k === 'commit') {
          capOk++; sizes[Object.values(a.plan).filter(t => /^m:/.test(t)).length] = 1;
          if (sp.mids.join() !== st.trips.join()) cbad.push(`g${g} r${st.round}: asked for ${sp.mids}, announced ${st.trips}`);
          if (who === 's0') {
            const all = CG.awake(st, who), free = all.filter(c => !CG.goWhy(st, who, c)), no = all.find(c => CG.goWhy(st, who, c)), m = sp.mids[0]; if (!m) return; const go = crew => CG.apply(st, who, { type: 'commit', plan: Object.assign({}, sp.forced, ...Object.keys(crew).map(x => Object.fromEntries(crew[x].map(c => [c, 'm:' + x])))) }).lastRefused;
            for (const k of [0, 1, free.length]) { if (k > free.length) continue; anySize++; const r = go({ [m]: free.slice(0, k).map(c => c.id) }); if (r) cbad.push(`g${g} r${st.round}: ${k} people refused: ${r.why}`); }
            if (no && (sp.forced || {})[no.id] !== 'm:' + m && !go({ [m]: [no.id] })) // (HALCYON's volunteer may well be on that very trip)
              cbad.push(`g${g} r${st.round}: ${no.name} went: ${CG.goWhy(st, who, no)}`);
            // (v20: a plan holds one place for each person, so nobody can be on two trips)
            const off = st.board.find(x => sp.mids.indexOf(x) < 0); if (off && free.length && !go({ [off]: [free[0].id] })) cbad.push(`g${g} r${st.round}: sent to ${off}, which was not announced`);
          }
        }
      });
    } catch (e) { cbad.push(String(e.message || e).slice(0, 120)); }
    const st = watch(g + 100);
    for (const l of st.log) if (/: \d+ against \d+/.test(l.text)) missions++;
  }
  // cumulative: missions rolled with people of more than one leader
  for (let g = 40; g <= 52; g++) { let st = CG.newGame(seedOf(g), { noPlayer: true }), acts = 0; while (!st.over) { const w = st.step.who; CG.applyInPlace(st, w, CG.botAction(st, w)); for (const e of st.ev) { if (e.t === 'mission' && !e.empty && e.seats.length > 1) multi++; if (e.t === 'prize') splits++; } if (++acts > 30000) break; } }
  ok(capOk > 50 && anySize > 20 && !cbad.length, `cards send nobody; anyone well may go, any number, one trip each, only to the trips announced (${capOk} checked, ${anySize} sizes tried; ${cbad.length} wrong${cbad.length ? ': ' + cbad.slice(0, 3).join('; ') : ''})`);
  ok(Object.keys(sizes).length >= 3, `crews of different sizes go out (${Object.keys(sizes).join(', ')})`);
  ok(multi >= 40 && splits >= 20, `crews from several leaders roll together at one location, and share out the pooled extras (${multi} shared missions, ${splits} prizes in 13 games)`);
}

// ---------- 6-7. the response and its forecast: replaced ----------
// Andy replaced "the dominant colour picks the mood card" with a bag: "at the end of each round, 2 colors are drawn, the
// remaining stay in the tower for future rounds". The draw, its event, the column, the chooser and the target are
// checked in tests/regress-tower-bag.js.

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

// (v20, Andy 2026-12-24: "let's just make 1 czar for food/water", who says which places get packs)
// ---------- 9. who says what: supplies, then the trips ----------
// (Andy, 2026-12-23: "Good people say what resources they'll commit, mission guy announces the trips"; was: each colour's
// Czar sends or stops its trips)
{
  const bad = []; let n = 0, sup = 0;
  for (let g = 1; g <= 10; g++) {
    try {
      watch(g, { noPlayer: true }, (st, who, a) => {
        const sp = st.step, by = cz => st.cz[cz] ? st.cz[cz] : st.cz.president, id = `g${g} r${st.round}`, no = x => CG.apply(st, who, x).lastRefused;
if (sp.k === 'supply') { const m = sp.mids[0], all = Math.min(st.pot.food, st.pot.o2); sup++; if (who !== by('supply')) bad.push(`${id}: supplies are ${who}'s`); if (sp.max > all || !no({ type: 'supply', give: { [m]: sp.max + 1 } }) || no({ type: 'supply', give: { [m]: sp.max } }) || no({ type: 'supply', give: {} })) bad.push(`${id}: packs past the pot`); }
        if (sp.k === 'announce') {
          n++; if (who !== by('pitboss')) bad.push(`${id}: announced by ${who}`);
          const voted = [...new Set(st.tower.map(t => CG.locMission(st, t.loc)))].sort().join(); if (sp.mids.slice().sort().join() !== voted) bad.push(`${id}: offered ${sp.mids}, voted ${voted}`);
          // (Andy, 2026-12-24: "mission czar can't move supplies. If he chooses to run an unsupplied mission, it's on him"; so with no packs anywhere he may send none)
          if (!!no({ type: 'announce', mids: [] }) !== sp.mids.some(m => st.sup.was[m] > 0) || (sp.mids.length > D.trips && !no({ type: 'announce', mids: sp.mids.slice(0, D.trips + 1) }))) bad.push(`${id}: none or too many announced`);
        }
      });
    } catch (e) { bad.push(String(e.message || e).slice(0, 120)); }
  }
  ok(n >= 90 && sup >= 90 && !bad.length, `the Supply Czar says which places get packs, the Mission Czar announces up to ${D.trips} of the places with votes (${n} rounds; ${bad.length} wrong${bad.length ? ': ' + bad.slice(0, 3).join('; ') : ''})`);
}

// ---------- 10. old saves: retired politely (Volcano update) ----------
// Was "old saves load and play on". The Volcano update changes the rules under a save (10 rounds, no Reckoning, new
// scoring), so a save from before it is retired: CG.retired says so and the screen tells the player (spec: "a save from
// before this update is retired politely, not crashed").
{
  const dir = path.join(__dirname, 'fixtures'), bad = []; let n = 0;
  for (const f of fs.readdirSync(dir).filter(f => /^old-.*\.json$/.test(f))) {
    const st = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).payload.st; n++;
    if (!CG.retired(st)) bad.push(f + ': not retired');
  }
  ok(n >= 3 && !bad.length && !CG.retired(CG.newGame(5, { noPlayer: true })), `old saves are retired, new games are not (${n} saves${bad.length ? '; ' + bad.join('; ') : ''})`);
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
        if (st.step.k === 'commit' || st.step.k === 'build') {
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
