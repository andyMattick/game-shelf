// Regression (Andy, 2026-12-23): "Let's do it where there is multiple prizes (up to 3). Most takes first choice, second takes
// second, third takes what's left, 4ty gets nothing. If only 1 goes they take all. If two. Most takes first and third, second
// takes second." And: "I play 1 of 4, then pass until i play 3 cards, 4 th discarded ... I will have played 3 cards and
// dropped in 3 cubes." Seeded games, bots in every seat:
//   1. a trip has 1 to X.prizes prizes, and nothing earned is lost when more than that are bundled
//   2. who gets how many: alone all; of two, the first gets the first and the third; of three or four, one each down the line
//   3. the line runs from the strongest group to the weakest; a tie is the President's to settle, and only theirs
//   4. whoever's turn it is picks any prize left, gets it, and cannot take one that is gone
//   5. "given to people based on the strength of the group they send (specialists have different values then regular)": the
//      line goes by strength, 1 for a Civilian, 2 for somebody with a job, 3 for the trip's own job (Scientists: research)
//   6. everyone plays exactly 3 cards a round from a hand of 4 that passes on, the 4th is thrown out, and 3 cubes each go in
// Seeds are fixed. Do not loosen the checks to make a change pass.  node tests/regress-prizes.js
const { CG, D: X, SEATS, play, checker } = require('./volcano-lib');
const { ok, done } = checker(), bad = {}, n = {}, hit = k => { n[k] = (n[k] || 0) + 1; }, put = (k, s) => (bad[k] = bad[k] || []).push(s);
const say = (k, min, m) => ok((n[k] || 0) >= min && !bad[k], `${m} (${n[k] || 0} seen${bad[k] ? '; ' + bad[k].length + ' wrong: ' + bad[k].slice(0, 3).join(' | ') : ''})`);
let cur = {};
const J = JSON.stringify;
for (let g = 1; g <= 30; g++) { /* v20: 30 games, was 12: trips draw bigger crowds, so going alone is rarer */ cur = {}; let cubes = 0, plays = {}; play(g * 4447 + 9, { opts: g % 2 ? {} : { noPlayer: true },
  before(st, who, a) {
    const sp = st.step, id = `g${g} r${st.round} ${sp.mid}`;
    // (v21: with 3 trips the bots no longer leave anyone alone on one, so in every fifth game only one leader sends people)
    if (sp.k === 'commit' && g % 5 === 0 && who !== SEATS[st.round % 4]) for (const c of Object.keys(a.plan)) if (/^m:/.test(a.plan[c]) && (sp.forced || {})[c] !== a.plan[c]) a.plan[c] = 'rest';
    if (sp.k === 'give') {
      hit('tie'); const G = st.gives[sp.mid], c = G.crew, inn = G.line;
      const left = Object.keys(c).filter(s => inn.indexOf(s) < 0), mx = Math.max(...left.map(s => c[s])), want = left.filter(s => c[s] === mx);
      if (who !== st.cz.president || want.length < 2 || J(want.sort()) !== J(sp.opts.slice().sort())) put('tie', `${id}: ${J(sp.opts)} of ${J(c)}`);
    }
    if (sp.k === 'claim') {
      for (const i of sp.opts) { const r = CG.apply(st, who, { type: 'claim', i }); hit('pick'); const e = r.ev.find(e => e.t === 'prize'); if (r.lastRefused || !e || e.to !== who || J([e.cards, e.bonus]) !== J([sp.prizes[i].cards, sp.prizes[i].bonus])) put('pick', `${id} ${i}`); }
      for (let i = 0; i < sp.prizes.length; i++) if (sp.prizes[i].to) { hit('gone'); if (!CG.apply(st, who, { type: 'claim', i }).lastRefused) put('gone', `${id} ${i} taken twice`); }
      if (sp.opts.length < 2) put('pick', `${id}: asked with one prize left`);
    }
  },
  after(st, prev) {
    for (const e of st.ev) {
      if (e.t === 'reward') cur[e.mid] = { crew: e.str, got: [], bonus: e.bonus };
      if (e.t === 'reward') for (const s of Object.keys(e.crew)) { hit('str'); const mm = CG.mdef(e.mid), w = st.crews[e.mid].map(c => st.col[c]).filter(c => c.owner === s && c.spec).reduce((a, c) => a + (c.spec === 'civilian' ? 1 : c.spec === mm.job || (c.spec === 'scientist' && (mm.research || prev.recAI === e.mid)) ? 3 : 2), 0); if (w !== e.str[s]) put('str', `g${g} ${e.mid} ${s}: ${e.str[s]}, want ${w}`); }
      if (e.t === 'reveal') { for (const p of e.plays) plays[p.s] = (plays[p.s] || 0) + 1; hit('reveal'); if (e.plays.length !== 4) put('cards', `g${g}: ${e.plays.length} played in a pass`); if (e.p === 3) { hit('cards'); if (SEATS.some(s => plays[s] !== 3)) put('cards', `g${g}: ${J(plays)}`); plays = {}; } }
      if (e.t === 'prize') {
        const c = cur[e.mid], id = `g${g} r${prev.round} ${e.mid}`; if (!c) { put('who', id + ': no trip'); continue; }
        c.got.push(e.to); hit('one'); if (e.of < 1 || e.of > X.prizes) put('one', `${id}: ${e.of}`);
        if (!e.cards.length && !Object.keys(e.bonus).length && !e.find) put('one', `${id}: an empty prize`);
        if (c.got.length === e.of) {
          const s = Object.keys(c.crew), q = c.got, v = q.map(x => c.crew[x]); hit('who' + s.length); hit('who');
          const u = new Set(q).size, good = s.length === 1 ? u === 1 : s.length === 2 ? u === Math.min(2, e.of) && (e.of < 3 || q[2] === q[0]) : u === e.of;
          if (!good) put('who', `${id}: ${J(q)} of ${J(c.crew)}`);
          const line = s.length === 2 ? v.slice(0, 2) : v; if (line.some((x, i) => i && x > line[i - 1])) put('line', `${id}: ${J(q)} of ${J(c.crew)}`); hit('line');
          const out = s.filter(x => q.indexOf(x) < 0); if (out.some(x => c.crew[x] > Math.min(...v))) put('line', `${id}: ${out} left out with ${J(c.crew)}`);
          if (J(e.none.slice().sort()) !== J(out.sort())) put('who', `${id}: told ${e.none}, left out ${out}`);
          if (s.length === 4) hit('fourth'); delete cur[e.mid];
        }
      }
    }
    // 1. nothing lost: every extra a trip earned is in its prizes
    for (const mid of Object.keys(st.gives || {})) if (!(prev.gives || {})[mid]) { const G = st.gives[mid], loc = CG.mdef(mid).loc, want = CG.pool(st, loc).give.map(c => c.id).filter(id => id !== 'vein').sort(), has = G.prizes.flatMap(p => p.cards).filter(id => id !== 'vein').sort(); hit('lost'); if (want.length > 3) hit('many'); if (J(want) !== J(has)) put('lost', `g${g} ${mid}: ${want} vs ${has}`); }
    if (st.draft && st.draft.pass === 4 && prev.draft && prev.draft.pass === 3) { hit('disc'); const mine = st.bag.filter(c => c.r === st.round); if (st.draft.disc.length !== 4 || SEATS.some(s => st.draft.hands[s].length || mine.filter(c => c.s === s).length !== 3)) put('disc', `g${g} r${st.round}`); }
  } }); }
say('one', 200, `a trip that works has 1 to ${X.prizes} prizes`); say('lost', 40, 'no card played there is wasted'); ok(n.many > 5, `even with more than 3 extras (${n.many || 0})`);
say('who', 100, 'one alone takes all, of two the first takes first and third, then one each'); ok([1, 2, 3].every(k => n['who' + k] > 5) && n.fourth > 0, `seen with 1, 2, 3 and 4 leaders (${[1, 2, 3, 4].map(k => n['who' + k] || 0).join(', ')})`);
say('line', 100, 'the strongest group picks first, and the weakest go without'); say('tie', 20, 'a tie is the President\'s to settle');
say('pick', 200, 'any prize left can be picked, and it is what they get'); say('gone', 30, 'a prize that is gone stays gone');
say('str', 200, 'strength: 1 for a Civilian, 2 with a job, 3 with the right one'); say('cards', 60, 'everyone plays 3 cards a round'); say('disc', 60, 'the 4th card is thrown out, and each leader put in 3 cubes');
done();
