// Regression (Andy, 2026-12-23, the Scientists update), over seeded games:
//   1. "each player should start with 10 people and go towards a max of 25"
//   2. "Civilized may be woken up AS specialist": a Civilian woken with a job costs X.wakeAs metal and has it; without the
//      metal it is refused; without a job they are a Civilian, who cannot go on a trip
//   3. "or one of our buildings can train to become new specialist (instead of going into a mission) or a higher level":
//      a lesson takes them the round, gives the job or a level (3 at most), one pupil a building, and only the jobs it uses
//   4. "we complete the list of resources we will need for each mission then, the food and water czars (independently)
//      determine": every trip's need grows with its crew; the second Czar is told nothing of the first one's choice;
//      what a trip got leaves the pot once, and never more than the pot holds
//   5. "they can send a mission without the required resources, but it will probably fail and will hurt more": going
//      without lowers every die and the odds, raises the risk, and hurts one more back
//      and its people stay home
//   6. "They get to go down to the hole to get research tips from the planet, going to a wreck will get tech from previous
//      colonies, AI blessed missions will provide ai tech": research only from those places, by Scientists, on a success
//   7. "a tech tree for the scientists that will also include the ability to take things the ai does": each tech costs its
//      research (1 less with a staffed Lab), needs the one before it, and does what it says
//   8. "remove the planet as an entity": no threats, no strikes, nobody asked who to please, no Planet Rep
// Seeds are fixed. Do not loosen the checks to make a change pass.  node tests/regress-scientists.js
const { CG, D: X, SEATS, play, checker } = require('./volcano-lib');
const { ok, done } = checker(), clone = o => JSON.parse(JSON.stringify(o)), bad = {}, n = {};
const put = (k, s) => { (bad[k] = bad[k] || []).push(s); }, hit = (k, c) => { n[k] = (n[k] || 0) + (c == null ? 1 : c); };
const say = (k, min, m) => ok((n[k] || 0) >= min && !bad[k], `${m} (${n[k] || 0} seen${bad[k] ? '; ' + bad[k].length + ' wrong: ' + bad[k].slice(0, 3).join(' | ') : ''})`);
const tot = r => X.RK.reduce((a, k) => a + r[k], 0);
let maxCrew = 0;
for (let g = 1; g <= 14; g++) play(g * 6151 + 3, { opts: g % 2 ? {} : { noPlayer: true },
  before(st, who, a) {
    const sp = st.step, k = sp.k, id = `g${g} r${st.round}`;
    for (const s of SEATS) { const c = CG.awake(st, s).length; maxCrew = Math.max(maxCrew, c); if (c > X.game.cap) put('people', `${id} ${s} has ${c}`); }
    if (/please|threat|^aim$|^rep$/.test(k) || st.threats || X.CZ.indexOf('planet') >= 0) put('planet', `${id}: ${k}`); hit('planet');
   
    if (k === 'wake' && !sp.open) {
      const c = sp.opts.map(i => CG.cand(st, i)).find(c => c.spec === 'civilian');
      if (c) {
        const ids = [c.id].concat(sp.opts.filter(i => i !== c.id)).slice(0, sp.n), t = clone(st); t.P[who].stash.metal = X.wakeAs;
        const r = CG.apply(t, who, { type: 'wake', ids, as: { [c.id]: 'scientist' } }); hit('wake');
        if (r.lastRefused || r.col[c.id].spec !== 'scientist' || !r.ev.some(e => e.t === 'stash' && e.s === who && e.k === 'metal' && e.n === -X.wakeAs)) put('wake', `${id}: ${r.lastRefused ? r.lastRefused.why : r.col[c.id].spec}`);
        t.P[who].stash.metal = X.wakeAs - 1; if (!CG.apply(t, who, { type: 'wake', ids, as: { [c.id]: 'scientist' } }).lastRefused) put('wake', `${id}: woken with a job for less metal`);
        const f = CG.apply(t, who, { type: 'wake', ids }); if (f.lastRefused || f.col[c.id].spec !== 'civilian') put('wake', `${id}: not a Civilian for free`);
      }
    }
    if (k === 'commit' && sp.mids.length) for (const c of CG.awake(st, who).filter(c => c.spec === 'civilian' && CG.canWork(st, c))) { hit('civ'); const m = sp.mids[0]; if (CG.apply(st, who, { type: 'commit', plan: Object.assign({}, sp.forced, { [c.id]: 'm:' + m }) }).lastRefused && !CG.goWhy(st, who, c)) put('civ', `${id}: ${c.name} may not go`); }
    if (k === 'commit' && n.train !== 400) {
      const free = CG.awake(st, who).filter(c => CG.canWork(st, c) && !sp.forced[c.id]), b = CG.blds(st, who).find(b => !CG.isDark(st, b));
      if (b && free.length > 2) {
        const job = X.buildings[b.id].slots[0], no = X.SPECS.find(j => X.buildings[b.id].slots.indexOf(j) < 0), P = (c, j) => Object.assign({}, sp.forced, { [c.id]: `t:${b.iid}:${j}` }), go = p => CG.apply(st, who, { type: 'commit', plan: p });
        const r = go(P(free[0], job)); hit('train'); if ((free[0].spec !== job || free[0].skill < 3) && r.lastRefused) put('train', `${id}: ${r.lastRefused.why}`);
        if (!go(P(free[0], no)).lastRefused) put('train', `${id}: ${b.id} teaches ${no}`);
        const lim = CG.teaches(st, who), many = Object.assign({}, sp.forced); free.slice(0, lim + 1).forEach(c => { many[c.id] = `t:${b.iid}:${job}`; }); if (free.length > lim && !go(many).lastRefused) put('train', `${id}: ${lim + 1} pupils in one building`);
      }
    }
    // (v20: one Supply Czar for food and water, so there is no second Czar to keep a number from)
    // nobody can tell who the others sent before everybody has picked
    if (k === 'commit') { const t = clone(st); t.commit = {}; hit('secret'); if (JSON.stringify([CG.botAction(t, who), CG.tell.story(t, who)]) !== JSON.stringify([a, CG.tell.story(st, who)])) put('secret', id); }
    if (k === 'build') for (const t of X.TECHS) {
      const T = X.techs[t], p = st.P[who], br = X.TECHS.filter(i => X.techs[i].kind === T.kind), prev = br[br.indexOf(t) - 1], why = CG.techWhy(st, who, t), cost = CG.techCost(st, who, t); hit('tech');
      const lab = CG.blds(st, who).some(b => X.buildings[b.id].lab && !CG.isDark(st, b) && b.crew.length), want = Math.max(1, T.cost - (lab ? 1 : 0)); if (cost !== want && CG.techs !== 0 && Math.abs(cost - want) > 0) put('tech', `${id} ${t}: costs ${cost}, want ${want}`);
      const can = !CG.tech(st, who, t) && (!prev || CG.tech(st, who, prev)) && p.research[T.kind] >= cost; if (can !== !why) put('tech', `${id} ${t}: ${why || 'allowed'}`);
      if (can) { const r = CG.apply(st, who, { type: 'tech', id: t }); hit('buy'); if (r.lastRefused || !CG.tech(r, who, t) || r.P[who].research[T.kind] !== p.research[T.kind] - cost) put('buy', `${id} ${t}`); }
    }
    if (k === 'hit') for (const s of SEATS) if (CG.tech(st, s, 'quiet')) { hit('quiet'); if (sp.opts.some(o => o.split('.').indexOf(s) >= 0)) put('quiet', `${id} ${s}`); }
    for (const s of SEATS) if (CG.tech(st, s, 'podcodes') && st.P[s].podsShut < st.round) { hit('codes'); if (CG.wakeCount(st, s) < Math.min(2, CG.room(st, s))) put('codes', `${id} ${s}`); }
  },
  after(st, prev) {
    const id = `g${g} r${prev.round}`;
    for (const e of st.ev) {
      if (e.t === 'muster') {
        // v20: packs are sent to a place by the Czars, 1 food and 1 water each; what a crew can't eat stays in the pot; the rest go hungry
        { const per = CG.packFeeds(prev), used = e.list.reduce((a, m) => a + m.got, 0); hit('pot'); if (used > prev.sup.all || used > prev.pot.food || used > prev.pot.o2 || st.pot.food < 0 || st.pot.o2 < 0) put('pot', `${id}: ${used} packs of ${prev.sup.all}`);
          for (const m of e.list) if (m.got !== Math.min(m.need, m.had) || m.hungry.length !== Math.max(0, m.crew.length - m.got * per)) put('pot', `${id}: ${m.mid} ${JSON.stringify([m.need, m.had, m.got, m.crew.length, m.hungry.length])}`); }
        for (const x of e.list) {
          const M = st.miss[x.mid], w = CG.missionNeed(prev, x.mid, x.crew.length), more = CG.missionNeed(prev, x.mid, x.crew.length + X.need.per); hit('need'); if (w !== x.need || more <= w) put('need', `${id} ${x.mid}: ${JSON.stringify(x.need)}`);
          const o = l => CG.oddsFor(st, 's0', x.mid, M.crew, { packs: l }), [A, B, C] = [o(x.need), o(x.need >> 1), o(0)]; hit('lack'); if (M.crew.length && !(A.p >= B.p && B.p >= C.p && A.risk <= B.risk && B.risk <= C.risk && A.p + C.risk > C.p + A.risk - 1e-9)) put('lack', `${id} ${x.mid}: ${A.p} ${B.p} ${C.p}`);
        }
      }
      if (e.t === 'trained') { hit('taught'); const c = st.col[e.cid]; if (e.was === e.spec ? e.to < e.from || e.to > 3 : e.was === 'civilian' && e.to < 1) put('taught', `${id}: ${JSON.stringify(e)}`); if (c && c.spec !== e.spec) put('taught', `${id}: ${c.name} is ${c.spec}`); }
      if (e.t === 'mission' && e.hungry) { hit('dry'); const M = st.miss[e.mid]; if (e.dgBase == null || !M.hungry.length || !e.rolls.every(r => !r.lack === (M.hungry.indexOf(r.cid) < 0) && (!r.lack || r.lack === X.lack.dice)) || e.rolls.some(r => r.lack && r.fed - r.b !== r.lack)) put('dry', `${id} ${e.mid}`); }
      if (e.t === 'research') { hit('res'); const place = /^Scientists at (.*)$/.exec(e.why), ai = /HALCYON's mission/.test(e.why); if (place && !((e.k === 'planet' && /Hole/.test(place[1])) || (e.k === 'old' && /Wreck/.test(place[1])))) put('res', `${id}: ${e.k} ${e.why}`); if (ai && e.k !== 'ai') put('res', `${id}: ${e.k} ${e.why}`); if (place || ai) hit('sci'); }
      if (e.t === 'answer2' && !e.gift) for (const s of e.to || []) { hit('lock'); if (CG.tech(prev, s, 'lockout')) put('lock', `${id} ${s}`); }
      // (never at all since version 22, picked or not: when both leaders far enough away walk softly, it lands on nobody)
      if (e.t === 'tevent' && e.far) for (const s of e.to) if (CG.tech(prev, s, 'quiet')) put('quiet', `${id} landed on ${s}`);
      if (e.t === 'techpay') hit('stores');
      if (/^(strike|threat|please)$/.test(e.t)) put('planet', `${id}: ${e.t}`);
    }
  } });
{ const st = CG.newGame(77, {}); const c = SEATS.map(s => CG.awake(st, s).length); ok(X.game.startAwake === 10 && X.game.cap === 25 && c.slice(1).every(x => x === 10) && c[0] === 10, `everybody starts with 10 people (${c.join(', ')})`); }
ok(!bad.people && maxCrew >= 20, `and never has more than ${X.game.cap} (up to ${maxCrew})${bad.people ? ': ' + bad.people[0] : ''}`);
say('wake', 40, `a Civilian can wake with a job for ${X.wakeAs} metal, or free without one`); say('civ', 100, 'a Civilian may go on a trip (Andy: "specialists have different values then regular")'); say('secret', 100, 'what the others sent stays secret until everybody has picked');
say('train', 40, 'a building teaches the jobs it uses, to as many as it can'); say('taught', 40, 'a lesson gives the job, or a level');
say('need', 100, 'a trip\'s need grows with its crew'); say('pot', 100, 'supplies are what the Czars sent to each place, and whoever they do not feed goes hungry');
say('lack', 200, 'going without is less likely to work and hurts more'); say('dry', 20, 'and every hungry die is lower');
say('res', 60, 'research comes from the Hole (planet), the Wreck (old colonies) and HALCYON\'s trip (AI)'); ok(n.sci > 40, `brought by Scientists (${n.sci})`);
say('tech', 300, 'each tech has its price and its place on the tree'); say('buy', 60, 'and can be bought');
say('codes', 20, 'Our own pod codes: wake 2 whatever HALCYON thinks'); say('lock', 60, 'Lock it out: a HALCYON bite never lands on them'); say('quiet', 3, 'Walk softly: nobody can hand them the Aether'); ok(n.stores > 10, `Our own stores: food every round (${n.stores})`);
say('planet', 500, 'no planet: no threats, no strikes, nobody to please');
done();
