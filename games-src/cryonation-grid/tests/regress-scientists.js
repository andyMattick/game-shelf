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
//      without lowers every die and the odds, raises the risk, and hurts one more; a stopped trip gives its supplies back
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
    if (/please|threat|aim|rep/.test(k) || st.threats || X.CZ.indexOf('planet') >= 0) put('planet', `${id}: ${k}`); hit('planet');
   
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
    if (k === 'draft') for (const c of CG.awake(st, who).filter(c => c.spec === 'civilian')) for (const cd of st.draft.hands[who]) { hit('civ'); if (!CG.goWhy(st, who, c, cd.id, cd.loc)) put('civ', `${id}: ${c.name} may go`); }
    if (k === 'assign' && n.train !== 400) {
      const free = CG.awake(st, who).filter(c => CG.canWork(st, c) && !sp.forced[c.id]), b = CG.blds(st, who).find(b => !CG.isDark(st, b));
      if (b && free.length > 2) {
        const job = X.buildings[b.id].slots[0], no = X.SPECS.find(j => X.buildings[b.id].slots.indexOf(j) < 0), P = (c, j) => Object.assign({}, sp.forced, { [c.id]: `t:${b.iid}:${j}` }), go = p => CG.apply(st, who, { type: 'assign', plan: p });
        const r = go(P(free[0], job)); hit('train'); if ((free[0].spec !== job || free[0].skill < 3) && r.lastRefused) put('train', `${id}: ${r.lastRefused.why}`);
        if (!go(P(free[0], no)).lastRefused) put('train', `${id}: ${b.id} teaches ${no}`);
        const lim = CG.teaches(st, who), many = Object.assign({}, sp.forced); free.slice(0, lim + 1).forEach(c => { many[c.id] = `t:${b.iid}:${job}`; }); if (free.length > lim && !go(many).lastRefused) put('train', `${id}: ${lim + 1} pupils in one building`);
      }
    }
    if (k === 'supply') {
      hit('need');
      for (const m of sp.mids) { const M = st.miss[m], w = CG.missionNeed(st, m, M.crew.length), more = CG.missionNeed(st, m, M.crew.length + X.need.per); if (JSON.stringify(w) !== JSON.stringify(M.need) || more.food + more.o2 <= w.food + w.o2) put('need', `${id} ${m}: ${JSON.stringify(M.need)}`); }
      if (sp.res === 'o2' && st.sup.food) { const t = clone(st); t.sup.food = []; hit('blind'); if (JSON.stringify(CG.botAction(t, who)) !== JSON.stringify(a) || JSON.stringify([CG.tell.story(t, who), sp.mids.map(m => CG.tell.need(t, who, m))]) !== JSON.stringify([CG.tell.story(st, who), sp.mids.map(m => CG.tell.need(st, who, m))])) put('blind', id); }
    }
    if (k === 'go') for (const m of sp.mids) {
      const M = st.miss[m], o = l => CG.oddsFor(st, who, m, M.crew, { lack: l }), [A, B, C] = [o(0), o(1), o(2)]; hit('lack');
      if (!(A.p >= B.p && B.p >= C.p && A.risk <= B.risk && B.risk <= C.risk && A.p + C.risk > C.p + A.risk - 1e-9)) put('lack', `${id} ${m}: ${A.p} ${B.p} ${C.p}`);
      const r = CG.apply(st, who, { type: 'go', mids: sp.mids.filter(x => x !== m) }), end = r.ev.findIndex(e => e.t === 'went'); hit('stop');
      if (r.lastRefused || end < 0 || r.miss[m].go) { put('stop', `${id} ${m} went`); continue; }
      const back = CG.apply(st, who, { type: 'go', mids: sp.mids.slice() });
      if (r.step.k === 'go' && back.step.k === 'go') for (const f of ['food', 'o2']) if (r.pot[f] !== back.pot[f] + M.got[f]) put('stop', `${id} ${m}: ${f} not given back`);
      if (r.step.k === 'assign' && Object.keys(r.step.forced).some(c => M.crew.indexOf(c) >= 0)) put('stop', `${id} ${m}: still out`);
    }
    if (k === 'build') for (const t of X.TECHS) {
      const T = X.techs[t], p = st.P[who], br = X.TECHS.filter(i => X.techs[i].kind === T.kind), prev = br[br.indexOf(t) - 1], why = CG.techWhy(st, who, t), cost = CG.techCost(st, who, t); hit('tech');
      const lab = CG.blds(st, who).some(b => X.buildings[b.id].lab && !CG.isDark(st, b) && b.crew.length), want = Math.max(1, T.cost - (lab ? 1 : 0)); if (cost !== want && CG.techs !== 0 && Math.abs(cost - want) > 0) put('tech', `${id} ${t}: costs ${cost}, want ${want}`);
      const can = !CG.tech(st, who, t) && (!prev || CG.tech(st, who, prev)) && p.research[T.kind] >= cost; if (can !== !why) put('tech', `${id} ${t}: ${why || 'allowed'}`);
      if (can) { const r = CG.apply(st, who, { type: 'tech', id: t }); hit('buy'); if (r.lastRefused || !CG.tech(r, who, t) || r.P[who].research[T.kind] !== p.research[T.kind] - cost) put('buy', `${id} ${t}`); }
    }
    if (k === 'hit') for (const s of SEATS) if (CG.tech(st, s, 'quiet') && SEATS.some(o => o !== s && o !== who && !CG.tech(st, o, 'quiet'))) { hit('quiet'); if (sp.opts.some(o => o.split('.').indexOf(s) >= 0)) put('quiet', `${id} ${s}`); }
    for (const s of SEATS) if (CG.tech(st, s, 'podcodes') && !(st.fear && st.fear.id === 'podsjam') && st.P[s].podsShut < st.round) { hit('codes'); if (CG.wakeCount(st, s) < Math.min(2, CG.room(st, s))) put('codes', `${id} ${s}`); }
  },
  after(st, prev) {
    const id = `g${g} r${prev.round}`;
    for (const e of st.ev) {
      if (e.t === 'supplied') for (const f of ['food', 'o2']) { const used = e.list.reduce((a, m) => a + m.got[f], 0); hit('pot'); if (used > prev.pot[f] || st.pot[f] < 0 || e.list.some(m => m.got[f] && m.got[f] !== m.need[f])) put('pot', `${id}: ${used} ${f} of ${prev.pot[f]}`); }
      if (e.t === 'trained') { hit('taught'); const c = st.col[e.cid]; if (e.was === e.spec ? e.to < e.from || e.to > 3 : e.was === 'civilian' && e.to < 1) put('taught', `${id}: ${JSON.stringify(e)}`); if (c && c.spec !== e.spec) put('taught', `${id}: ${c.name} is ${c.spec}`); }
      if (e.t === 'mission' && (e.lack || []).length) { hit('dry'); if (e.dgBase == null || e.rolls.some(r => r.b > 6 - X.lack.dice * e.lack.length)) put('dry', `${id} ${e.mid}`); }
      if (e.t === 'research') { hit('res'); const place = /^Scientists at (.*)$/.exec(e.why), ai = /HALCYON's mission/.test(e.why); if (place && !((e.k === 'planet' && /Hole/.test(place[1])) || (e.k === 'old' && /Wreck/.test(place[1])))) put('res', `${id}: ${e.k} ${e.why}`); if (ai && e.k !== 'ai') put('res', `${id}: ${e.k} ${e.why}`); if (place || ai) hit('sci'); }
      if (e.t === 'answer2') for (const s of e.to || []) { hit('lock'); if (CG.tech(prev, s, 'lockout')) put('lock', `${id} ${s}`); }
      if (e.t === 'techpay') hit('stores');
      if (/^(strike|threat|please)$/.test(e.t)) put('planet', `${id}: ${e.t}`);
    }
  } });
{ const st = CG.newGame(77, {}); const c = SEATS.map(s => CG.awake(st, s).length); ok(X.game.startAwake === 10 && X.game.cap === 25 && c.slice(1).every(x => x === 10) && c[0] === 10, `everybody starts with 10 people (${c.join(', ')})`); }
ok(!bad.people && maxCrew >= 20, `and never has more than ${X.game.cap} (up to ${maxCrew})${bad.people ? ': ' + bad.people[0] : ''}`);
say('wake', 40, `a Civilian can wake with a job for ${X.wakeAs} metal, or free without one`); say('civ', 100, 'a Civilian cannot go on a trip');
say('train', 40, 'a building teaches the jobs it uses, to as many as it can'); say('taught', 40, 'a lesson gives the job, or a level');
say('need', 100, 'a trip\'s need grows with its crew'); say('blind', 60, 'the second Czar is not told what the first one chose'); say('pot', 100, 'supplies come out of the pot, whole or not at all');
say('lack', 200, 'going without is less likely to work and hurts more'); say('dry', 20, 'and every die is lower'); say('stop', 200, 'a stopped trip gives its supplies back and its people stay home');
say('res', 60, 'research comes from the Hole (planet), the Wreck (old colonies) and HALCYON\'s trip (AI)'); ok(n.sci > 40, `brought by Scientists (${n.sci})`);
say('tech', 300, 'each tech has its price and its place on the tree'); say('buy', 60, 'and can be bought');
say('codes', 20, 'Our own pod codes: wake 2 whatever HALCYON thinks'); say('lock', 60, 'Lock it out: HALCYON never picks them'); say('quiet', 3, 'Walk softly: nobody can hand them the Aether'); ok(n.stores > 10, `Our own stores: food every round (${n.stores})`);
say('planet', 500, 'no planet: no threats, no strikes, nobody to please');
done();
