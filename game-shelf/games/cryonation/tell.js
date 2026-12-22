/* CryoNation: the game explains itself, in small words, with your real numbers.
 *   CG.tell.chain(st, me, topic, arg)  the answers to "Why?", one step deeper each time, always ending at how you win
 *   CG.tell.story(st, me)              what is happening right now, and why it is your turn: { t, why: [topic, arg] }
 *   CG.tell.chip(st, me, c)            one chip (CG.chips) as a sentence: { t, why }
 *   CG.tell.bite(st, me, step, side)   the round-end choice: what each side does if it gets angry, as lines
 *   CG.tell.hit(st, me, step, to)      what one leader would really lose, from trying it out on a copy of the game
 *   CG.tell.card(st, me, card)         a card in your hand: what you get, and what its cube pays you
 *   CG.tell.recap(st, me, was)         the round just finished: what changed for you, why, and what is coming
 * Pure: it reads the state and never the dice to come. What a leader hides (a goal, a loyalty) stays hidden.
 */
(function (G) {
  'use strict';
  const CG = G.CG, X = G.CG_DATA, B = X.buildings, SEATS = CG.SEATS, T = {};
  const NTH = ['', '1st', '2nd', '3rd', '4th'], PART = ['', 'half', 'a third', 'a sixth'];
  const S = n => n === 1 ? '' : 's', cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const word = j => X.jobs[j].word, jobOf = k => X.tracks[k].job, team = k => word(jobOf(k));
  const RES = { o2: 'oxygen', food: 'food', energy: 'power', metal: 'metal', rare: 'rare metal', art: 'artifact', goods: 'trade good', bps: 'blueprint' };
  const res = (k, n) => `${n} ${RES[k] || k}${n !== 1 && (k === 'art' || k === 'goods' || k === 'bps') ? 's' : ''}`;
  const short = (st, s) => st.P[s].name.split(' ').pop();
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const sc = (n, str) => Math.max(1, Math.round(n * (X.bag.mult[str] || 1)));

  // points if the game stopped now: the colours, plus your own secret goal (a rival's is hidden)
  const points = (st, me, s, C) => { C = C || CG.control(st, me); return X.JOBS.reduce((a, j) => a + (C.pay[s][j] || 0), 0) + (s === me ? CG.goalProgress(st, s).pts : 0); };
  function table(st, me) {
    const C = CG.control(st, me), l = SEATS.map(s => ({ s, n: points(st, me, s, C) })).sort((a, b) => b.n - a.n || (a.s === me ? -1 : b.s === me ? 1 : 0));
    const my = l.find(x => x.s === me).n; return { C, l, my, place: 1 + l.filter(x => x.n > my).length, tied: l.filter(x => x.n === my).length > 1, top: l.find(x => x.s !== me) };
  }
  T.points = points; T.table = table;
  const placeIn = (C, j, s) => { const r = C.rank[j].find(x => x.s === s); return r ? r.place : 0; };
  const needs = st => { const n = { o2: 0, food: 0, energy: 0 }; for (const s of SEATS) { const u = CG.needs(st, s); for (const k of Object.keys(n)) n[k] += u[k]; } n.energy += Math.ceil(st.pods / X.burn.podsPerEnergy); return n; };
  T.needs = needs;
  const lean = st => { const b = (st.lock === st.round && st.lockAt != null ? st.lockAt : st.doubt) - X.doubt.max / 2; return b > 0 ? { to: 'the planet', n: b } : b < 0 ? { to: 'the AI', n: -b } : { to: null, n: 0 }; };

  // ---------- why, why, why ----------
  // Each topic is one small answer, and `next` is [topic, arg, the question a person would ask after hearing it]. The
  // question is written on the link, so an answer can only be followed by something it makes you ask. If no question comes
  // naturally, go straight to how you win. `ask` is the first question, for whoever taps Why?.
  const WHY = {
    win: (st, me) => { const t = table(st, me), o = t.top; return { ask: 'How do I win?', t: `Whoever has the most points after round ${X.game.rounds} wins. You have ${t.my}. ${short(st, o.s)} has ${o.n}.` }; },
    colours: (st, me) => { const C = CG.control(st, me), o = X.JOBS.slice().sort((a, b) => C.left[b] - C.left[a]); return { ask: 'What does the Volcano pay?', t: `At the end the top 3 leaders in a colour share its cubes, and each cube is 1 point. ${o.some(j => C.left[j]) ? `The Volcano holds ${o.map(j => `${C.left[j]} ${word(j)}`).join(', ')}.` : 'The Volcano is empty now.'} The smallest colour pays nothing.`, next: ['win', null, 'So am I winning?'] }; },
    control: (st, me, j) => { const C = CG.control(st, me), c = C.ctl[j][me], p = placeIn(C, j, me); return { ask: 'How is that worked out?', t: `You have ${c.n} ${word(j)}: ${c.people} ${c.people === 1 ? 'person' : 'people'} and ${c.runs} building${S(c.runs)} they run. ${p ? `That is ${NTH[p]}.` : 'That is not in the top 3.'} 1st gets half of the ${word(j)} cubes, 2nd a third, 3rd a sixth.`, next: ['colours', null, 'What is a cube worth?'] }; },
    cube: (st, me, j) => ({ ask: 'What does the cube do?', t: `Every card you play drops a cube of its colour in the Volcano. More ${word(j)} cubes make ${word(j)} worth more.`, next: ['control', j, `Is ${word(j)} good for me?`] }),
    best: (st, me) => { const C = CG.control(st, me), j = X.JOBS.slice().sort((a, b) => C.ctl[b][me].n - C.ctl[a][me].n)[0]; return { ask: 'How do I get points?', t: 'Each of your people who is awake counts 1 for their colour. Each building one of them runs counts 1 more.', next: ['control', j, 'What do I get for that?'] }; },
    counts: () => ({ ask: 'Why does the colour matter?', t: 'Each of your people counts 1 for their colour, and so does each building they run. The more you have of a colour, the more of its cubes you get.', next: ['colours', null, 'What are cubes worth?'] }),
    people: () => ({ ask: 'What are more people good for?', t: 'They run buildings and go on trips. Each one who is awake also counts 1 for their colour.', next: ['colours', null, 'What does a colour get me?'] }),
    side: () => ({ ask: 'How do they pick a side?', t: 'Everybody believes in four things, some more than others. They follow the side the middle of their shape is closest to, and count 1 for its colour.', next: ['sway', null, 'Can they change sides?'] }),
    sway: () => ({ ask: 'Why do they change?', t: 'Beliefs move. A good trip pulls people toward the side of who they went with, and a friend pulls harder. When a side gets hurt, people who already lean that way feel sorry and lean more.', next: ['counts', null, 'What does their side change for me?'] }),
    person: (st, me, cid) => {
      const c = st.col[cid], nm = c.name.split(' ')[0], b = CG.bel(st, c), v = CG.votes(st, c), N = k => X.tracks[k].name;
      return { ask: `Why is ${nm} on that side?`, t: `${nm} is on the ${N(c.loyal)} side. They believe in ${N(c.loyal)} ${b[c.loyal]} and in its opposite, ${N(CG.OPP[c.loyal])}, only ${b[CG.OPP[c.loyal]]}. No other line pulls the middle of their shape as hard.${v.second ? ` ${N(v.second)} is next.` : ''}`, next: (c.hist || []).length ? ['moved', cid, `What moved ${nm}?`] : ['woke', cid, `Has ${nm} always thought so?`] };
    },
    woke: (st, me, cid) => ({ ask: 'Has anything moved them?', t: `${st.col[cid].name.split(' ')[0]} woke up believing this. Nothing has moved them yet.`, next: ['counts', null, 'What does their side change for me?'] }),
    moved: (st, me, cid) => {
      const c = st.col[cid], nm = c.name.split(' ')[0], l = c.hist.slice(-3).reverse(), N = k => X.tracks[k].name;
      return { ask: `What moved ${nm}?`, t: `${l.map(h => `Round ${h.r}, ${h.why} (+${h.n} ${N(h.k)}${h.from !== h.to ? `, so they left ${N(h.from)} for ${N(h.to)}` : ''})`).join('; ')}.`, next: ['counts', null, 'What does their side change for me?'] };
    },
    argue: () => ({ ask: 'Why would they argue?', t: `People who believe different things argue on a trip. We measure how many steps apart everyone is, two at a time, and take the average. Under ${X.beliefs.crew[0][0]} steps they roll 1 higher. From ${X.beliefs.crew[1][0]} steps on they roll lower, and it gets worse. Friends count as half as far.`, next: ['sway', null, 'Can I bring them closer?'] }),
    apart: () => ({ ask: 'Why does it matter?', t: 'A leader stands in the middle of what all their people believe. The steps between two leaders say how much they disagree. Leaders like to hurt the ones who stand far away.', next: ['spot', null, 'Can I move closer?'] }),
    spot: () => ({ ask: 'How do I move?', t: 'You stand in the middle of what your people believe. When they change their minds, you move too.', next: ['win', null, 'So how do I win?'] }),
    leads: () => ({ ask: 'Who leads a side?', t: 'The dashed lines cut the compass into four quarters, one for each side. The leader deepest in a quarter leads that side: far out along its line, and not drifting toward the next side.', next: ['spot', null, 'How do I get further out?'] }),
    zealot: () => ({ ask: 'What is a zealot?', t: `Someone whose mind is made up: ${X.beliefs.hard} for a side. Nothing can pull them to its opposite, and they never vote for a leader across from them. They try harder at their own side's places. Two zealots from opposite sides never work together.`, next: ['judge', null, 'What if I do something they hate?'] }),
    judge: () => ({ ask: 'Why do they cheer or boo?', t: 'Zealots judge everything you choose. Help their side, or hurt the opposite one, and that team trusts you 1 more. Do it the other way round and they trust you 1 less.', next: ['trust', null, 'What is trust good for?'] }),
    trust: () => ({ ask: 'What is trust good for?', t: 'It is not points. It decides who gets to be a boss.', next: ['boss', null, 'What does a boss do?'] }),
    standing: (st, me, k) => ({ ask: 'What is trust good for?', t: `The ${team(k)} team (${X.tracks[k].name}) trusts you ${st.P[me].tr[k]} now. It is not points. It decides who gets to be a boss.`, next: ['boss', null, 'What does a boss do?'] }),
    boss: (st, me) => { const m = X.CZ.filter(c => st.cz[c] === me); return { ask: 'What does a boss do?', t: `A boss hands out the extras and picks who the Volcano hurts. So you can keep the extras, and you never have to hurt yourself. ${m.length ? `You are ${list(m.map(c => X.czars[c].name))}.` : 'You are not a boss right now.'}`, next: ['win', null, 'So how do I win?'] }; },
    vote: () => ({ ask: 'Who do people vote for?', t: 'No luck in it. We count the steps from each person to each leader. The closest leader gets 2 votes, the next one 1. A zealot never votes for a leader across from their side. If anything is tied, HALCYON picks the leader closer to Zenith.', next: ['law', null, 'What does the winner get?'] }),
    law: () => ({ ask: 'Who makes the rules?', t: 'The leader with the most votes becomes President. They make one rule for all, from the side they stand on.', next: ['win', null, 'So how do I win?'] }),
    shift: () => ({ ask: 'Why did people move?', t: 'When a side takes power, the people who voted for the winner move toward it, and its opposite digs in. If the same side wins again, the people who voted against it get tired of it and pull away.', next: ['counts', null, 'What does their side change for me?'] }),
    building: () => ({ ask: 'What is a building for?', t: 'A building only works when someone works in it. Then it makes things, and it counts for that person\'s colour.', next: ['counts', null, 'Why does the colour matter?'] }),
    metal: () => ({ ask: 'What is metal for?', t: 'You build with it.', next: ['building', null, 'What is a building for?'] }),
    rare: () => ({ ask: 'What is this for?', t: 'The biggest buildings need a rare metal.', next: ['building', null, 'What is a building for?'] }),
    skipbuild: () => ({ ask: 'Do I have to build?', t: 'No. Metal you keep is still yours next round.', next: ['building', null, 'Then why build at all?'] }),
    land: () => ({ ask: 'What is land for?', t: 'You can only build on open land.', next: ['building', null, 'What is a building for?'] }),
    goods: () => ({ ask: 'What is it for?', t: 'You can swap it for something you need.', next: ['win', null, 'So how do I win?'] }),
    stuff: () => ({ ask: 'What is my own stash for?', t: 'It is yours, not the pot\'s. If you get blamed when the pot runs out, you pay with it.', next: ['blame', null, 'Who gets blamed?'] }),
    trip: () => ({ ask: 'What is a trip for?', t: 'People you send on a trip bring things home, for you first and then for the pot.', next: ['pot', null, 'What is the pot?'] }),
    pot: st => { const n = needs(st); return { ask: 'What is the shared pot?', t: `Everybody breathes, eats and uses power from one shared pot. This round that takes ${n.o2} oxygen, ${n.food} food and ${n.energy} power. The pot has ${st.pot.o2}, ${st.pot.food} and ${st.pot.energy}.`, next: ['blame', null, 'What if it runs out?'] }; },
    blame: () => ({ ask: 'What if the pot runs out?', t: 'One leader gets blamed: the one who made the least, or used the most. They pay for it.', next: ['win', null, 'So how do I win?'] }),
    danger: (st, me, n) => ({ ask: 'How likely is that?', t: `A die is rolled on the trip. If it shows ${n > 1 ? `${n} or less` : '1'}, someone gets hurt.`, next: ['hurt', null, 'What if someone gets hurt?'] }),
    hurt: () => ({ ask: 'What happens to them?', t: 'They need time to heal. If they get hurt again before that, they die.', next: ['hands', null, 'What do I lose then?'] }),
    hands: () => ({ ask: 'What do I lose then?', t: 'A pair of hands. One less to run a building or go on a trip.', next: ['win', null, 'So how do I win?'] }),
    dark: () => ({ ask: 'What is a dark building?', t: 'It makes nothing until the lights come back.', next: ['win', null, 'So how do I win?'] }),
    extra: (st, me, cz) => ({ ask: 'Who gets the extra?', t: cz && st.cz[cz] ? `${st.cz[cz] === me ? 'You are' : short(st, st.cz[cz]) + ' is'} the ${X.czars[cz].name}, so ${st.cz[cz] === me ? 'you pick' : 'they pick'} who gets the extra. Only leaders who sent people can get it, or the ${X.czars[cz].name} keeps it.` : 'The boss of that colour picks who gets the extra.', next: ['boss', null, 'What else does a boss do?'] }),
    regard: () => ({ ask: 'Why does it matter who likes me?', t: 'Leaders remember who was nice to them. When two leaders tie for a boss seat, the better liked one gets it.', next: ['boss', null, 'What does a boss do?'] }),
    seesaw: st => { const l = lean(st); return { ask: 'What is the seesaw?', t: `The seesaw shows who the colony listens to. ${l.to ? `Right now it leans ${l.n} to ${l.to}.` : 'Right now it is level.'}`, next: ['bite', null, 'What does that change?'] }; },
    bite: st => { const l = lean(st); return { ask: 'Why does it bite?', t: `At the end of each round, one side is pleased and the other gets angry and bites. It bites harder when the colony has been listening to someone else.${l.to ? ` So right now ${l.to === 'the AI' ? 'the planet' : 'the AI'} would bite harder.` : ''}`, next: ['biteyou', null, 'What does a bite do?'] }; },
    biteyou: () => ({ ask: 'What does a bite do?', t: 'It can hurt people, turn buildings off, or take your things.', next: ['win', null, 'So how do I win?'] }),
    draw: () => ({ ask: 'What are the cubes for?', t: 'At the end of every round, 2 cubes come out of the Volcano. Their colours decide what goes wrong.', next: ['bite', null, 'What goes wrong?'] }),
    chooser: (st, me) => {
      const sp = st.step || {}, a = (sp.cubes || [])[0], b = (sp.cubes || [])[1], cz = sp.cz;
      return { ask: 'Why do I choose?', t: a && a === b && cz !== 'president' ? `Both cubes are ${word(a)}, and you are the ${X.czars[cz].name}, the ${word(a)} boss.` : `${a && a === b ? `Both cubes are ${word(a)}, but ${word(a)} has no boss.` : 'The two cubes are different colours.'} So the President picks, and that is you.`, next: ['draw', null, 'What are the cubes for?'] };
    },
    meter: (st, me) => ({ ask: 'Why does the AI like or hate me?', t: `The AI has a feeling about each leader. If it likes you, it wakes up more people for you. Its feeling about you is ${st.P[me].meter} now.`, next: ['people', null, 'What are more people good for?'] }),
    order: () => ({ ask: 'Why is the AI asking me?', t: 'The AI is asking you in secret. The others do not know, unless you tell them.', next: ['meter', null, 'Does it matter what I say?'] }),
    aether: () => ({ ask: 'What is dirty air?', t: 'Aether is dirty air. Some buildings make it. At 6 in one corner, buildings there make less.', next: ['strike', null, 'What if it gets dirtier?'] }),
    strike: () => ({ ask: 'Why does the planet hit us?', t: 'The planet hits the dirtiest corners. A hit can break buildings and hurt people.', next: ['win', null, 'So how do I win?'] }),
    goal: (st, me) => { const g = CG.goalProgress(st, me), G2 = X.goals[g.goal]; return { ask: 'What is my secret goal?', t: `You have a secret goal: ${G2.name}. Only you can see it. It can pay up to ${X.goalPts[2]} points at the end.`, next: ['win', null, 'So am I winning?'] }; },
    find: () => ({ ask: 'What is a find?', t: 'Finds are special things from under the ice. You can hide one, sell one, or show everyone.', next: ['win', null, 'So how do I win?'] })
  };
  // the questions and answers behind one Why?: [{ q, t }], the last is always how you win
  T.ladder = function (st, me, topic, arg) {
    const out = [], seen = {}; let q = [topic, arg, null];
    while (q && WHY[q[0]] && !seen[q[0]] && out.length < 10) { seen[q[0]] = 1; const w = WHY[q[0]](st, me, q[1]); out.push({ q: q[2] || w.ask, t: w.t }); q = w.next; }
    return out;
  };
  T.chain = (st, me, topic, arg) => T.ladder(st, me, topic, arg).map(x => x.t);
  T.personTopics = ['person', 'moved', 'woke']; // these need a person's id
  T.topics = Object.keys(WHY).filter(k => T.personTopics.indexOf(k) < 0);
  T.next = (st, me, topic, arg) => (WHY[topic](st, me, arg) || {}).next || null;

  // ---------- what is happening ----------
  T.story = function (st, me) {
    const sp = st.step; if (!sp || sp.who !== me) return null;
    const c2 = () => `${word(sp.cubes[0])} and ${word(sp.cubes[1])}`, cz = sp.cz && X.czars[sp.cz] ? X.czars[sp.cz].name : 'boss';
    switch (sp.k) {
      case 'place': return { t: 'You just landed. Put your first buildings on the ice.', why: ['building'] };
      case 'wake': return { t: `People are asleep in the pods. You may wake ${sp.n}.`, why: ['people'] };
      case 'draft': return { t: `Pick a card. Your people go there, its cube goes in the Volcano.`, why: ['trip'] };
      case 'assign': return { t: 'Give everyone a job: work in a building, or go on a trip.', why: ['building'] };
      case 'build': { const n = needs(st), low = ['o2', 'food', 'energy'].filter(k => st.pot[k] < n[k]).sort((a, b) => (st.pot[a] - n[a]) - (st.pot[b] - n[b])); return { t: `You have ${st.P[me].stash.metal} metal. ${low.length ? `The pot is short of ${RES[low[0]]}, so making ${RES[low[0]]} helps.` : 'Build, or save it.'}`, why: low.length ? ['pot'] : ['metal'] }; }
      case 'please': return { t: `The Volcano threw out ${sp.cubes[0] === sp.cubes[1] ? '2 ' + word(sp.cubes[0]) + ' cubes' : c2()}. You choose who to make happy. The other one gets angry.`, why: ['chooser'] };
      case 'hit': return { t: `You made ${sp.side === 'ai' ? 'the AI' : 'the planet'} happy, so ${sp.side === 'ai' ? 'the planet' : 'the AI'} bites. Pick who it bites${sp.n > 1 ? ' (2 leaders)' : ''}. They will be cross with you.`, why: ['bite'] };
      case 'give': return { t: `The trip to ${X.locs[sp.loc].name} worked! You are the ${cz}, so you hand out the extra.`, why: ['extra', sp.cz] };
      case 'side': return { t: 'You have a secret goal. Pick which way you want to win it.', why: ['goal'] };
      case 'law': return { t: 'You are President! Make one rule for everybody.', why: ['law'] };
      case 'order': return { t: 'The AI whispers to you. It wants a favour.', why: ['order'] };
      case 'hurt': return { t: 'Something went wrong on a trip. You must pick who gets hurt.', why: ['danger', 1] };
      case 'find': return { t: 'Your people found something under the ice!', why: ['find'] };
      case 'meet': return { t: 'Your people met strangers in the snow.', why: ['people'] };
      case 'grant': return { t: `You are President. Give someone ${sp.n} new plot${S(sp.n)} of land.`, why: ['land'] };
      case 'approve': return { t: `${short(st, sp.for)} wants ${sp.n} metal from the shared pot (it has ${st.pot.metal}). You decide.`, why: ['metal'] };
      case 'foodcut': return { t: 'You are the Food Czar. You may take food from one leader.', why: ['boss'] };
      case 'energycut': return { t: 'You are the Energy Czar. You may turn one leader\'s power down.', why: ['boss'] };
      case 'punish': return { t: `The pot ran out of ${RES[sp.res]}: ${sp.n} short. You pick who gets the blame.`, why: ['blame'] };
      case 'aim': return { t: `A ${X.threats[sp.kind].name.toLowerCase()} is coming. You pick who it aims at.`, why: ['strike'] };
      case 'rep': return { t: 'The planet is about to hit. You may hold one back for a round.', why: ['strike'] };
      case 'perk': return { t: 'Pick a gift. You keep it for the whole game.', why: ['building'] };
      case 'sabotage': return { t: 'It is night. You may turn off one building of another leader.', why: ['dark'] };
      case 'recommend': return { t: 'As President, pick one trip to cheer for.', why: ['standing', 'forge'] };
      default: return null;
    }
  };

  T.waitWhy = k => ({ draft: ['colours'], assign: ['trip'], build: ['building'], place: ['building'], wake: ['people'], please: ['draw'], hit: ['draw'], give: ['extraspay'], law: ['law'], order: ['meter'], find: ['find'], aim: ['strike'], rep: ['strike'], hurt: ['hurt'], punish: ['blame'], side: ['goal'] })[k] || ['boss'];

  // ---------- a chip as a sentence ----------
  T.chip = function (st, me, c) {
    const mine = !c.s || c.s === me, who = c.s && !mine ? short(st, c.s) : 'You', n = Math.abs(c.n || 0), up = c.n > 0, ok = c.ok ? ' if it works' : '';
    switch (c.t) {
      case 'tr': if (!c.n) return null; if (c.z && mine) { return { t: `Your ${X.tracks[c.k].name} zealots ${up ? 'cheer' : 'boo'}`, why: ['judge'] }; } { const h = st.P[c.s || me].tr[c.k]; return { t: `The ${team(c.k)} team trusts ${mine ? 'you' : who} ${up ? 'more' : 'less'}${ok || ` (${h} → ${h + c.n})`}`, why: ['standing', c.k] }; }
      case 'res': if (!c.n) return null; if (c.pot) return { t: `The shared pot ${up ? 'gets' : 'pays'} ${res(c.k, n)}${ok}`, why: ['pot'] };
        { const h = c.k === 'bps' ? st.P[c.s || me].bps || 0 : (st.P[c.s || me].stash[c.k] || 0); return { t: `${who} ${up ? (mine ? 'get' : 'gets') : (mine ? 'lose' : 'loses')} ${res(c.k, n)}${ok || ` (${mine ? 'you have' : 'has'} ${h})`}`, why: [c.k === 'metal' || c.k === 'rare' || c.k === 'goods' ? c.k : c.k === 'art' || c.k === 'bps' ? 'rare' : 'stuff'] }; }
      case 'meter': return !c.n || !mine ? null : { t: `The AI likes you ${up ? 'more' : 'less'} (${st.P[me].meter} → ${Math.max(X.zones[0].min, Math.min(X.zones[X.zones.length - 1].max, st.P[me].meter + c.n))})`, why: ['meter'] };
      case 'doubt': return !c.n ? null : { t: `The seesaw tips ${n} to ${up ? 'the planet' : 'the AI'}`, why: ['seesaw'] };
      case 'rel': if (!c.n || (c.to !== me && c.from !== me)) return null; return c.to === me ? { t: `${short(st, c.from)} ${up ? 'likes you more' : 'gets cross with you'}`, why: ['regard'] } : { t: `You ${up ? 'like' : 'get cross with'} ${short(st, c.to)}${up ? ' more' : ''}`, why: ['regard'] };
      case 'seat': return { t: `${who} ${c.n > 0 ? (mine ? 'become' : 'becomes') : (mine ? 'stop being' : 'stops being')} ${X.czars[c.cz].name} next round`, why: ['boss'] };
      case 'hurt': return { t: `${n} of ${mine ? 'your' : who + '\'s'} people get${n === 1 ? 's' : ''} hurt`, why: ['hurt'] };
      case 'dark': return { t: `${n} of ${mine ? 'your' : who + '\'s'} buildings go${n === 1 ? 'es' : ''} dark`, why: ['dark'] };
      case 'land': return !c.n ? null : { t: `${who} ${up ? (mine ? 'get' : 'gets') : (mine ? 'use' : 'uses')} ${n} plot${S(n)} of land`, why: ['land'] };
      case 'crew': return { t: `${n} new ${n === 1 ? 'person joins' : 'people join'} ${mine ? 'you' : who}`, why: ['people'] };
      case 'threat': return { t: `The ${X.threats[c.kind].name.toLowerCase()} goes to ${mine ? 'you' : who}`, why: ['strike'] };
      case 'risk': return { t: `${Math.min(6, c.n)} in 6 chance someone gets hurt`, why: ['danger', c.n] };
      case 'odds': return { t: `${Math.round(c.p * 100)}% chance it works`, why: ['trip'] };
      case 'mood': {
        const f = id => st.col[id].name.split(' ')[0], out = [], zt = c.zeal ? `zealots there ${c.zeal > 0 ? 'try harder' : 'drag their feet'}, ${c.zeal > 0 ? '+' : '−'}${Math.abs(c.zeal)}` : '';
        if (c.clash) out.push(`${f(c.clash[0])} and ${f(c.clash[1])} will never work together, −${-c.crew}`); else if (c.crew > 0) out.push(`${c.d} steps apart: they get along, +${c.crew}`); else if (c.crew < 0) out.push(`${c.d} steps apart, ${f(c.far[0])} and ${f(c.far[1])} most: they argue, −${-c.crew}`);
        if (zt) out.push(zt[0].toUpperCase() + zt.slice(1));
        return { t: out.join('. '), why: [c.clash || c.zeal ? 'zealot' : 'argue'] };
      }
      case 'aeth': return !c.n ? null : { t: `+${c.n} dirty air on your ice`, why: ['aether'] };
      case 'clean': return { t: `${c.n} dirty air cleaned up`, why: ['aether'] };
      case 'goal': return c.n ? { t: 'Helps your secret goal', why: ['goal'] } : null;
      case 'find': return { t: 'You may find something special', why: ['find'] };
      case 'bel': { const w = (st.col[c.cid] || {}).name; if (!w) return null; const nm = w.split(' ')[0]; return c.from !== c.to ? { t: `${nm} changes sides: ${X.tracks[c.from].name} → ${X.tracks[c.to].name}`, why: ['sway'] } : { t: `${nm} leans more to ${X.tracks[c.k].name}`, why: ['sway'] }; }
      case 'truth': return { t: `${who} learn${mine ? '' : 's'} a secret`, why: ['find'] };
      case 'info': return c.locked ? null : { t: c.n ? 'It waits one more round' : 'Nothing changes', why: c.n ? ['strike'] : null };
      default: return null;
    }
  };
  // your points (and the leader's) before and after a choice, when it moves them
  T.points2 = function (st, me, after) {
    const a = table(st, me), b = table(after, me), out = [];
    if (a.my !== b.my) out.push({ t: `Your points: ${a.my} → ${b.my}`, why: ['best'] });
    for (const x of a.l) if (x.s !== me) { const y = b.l.find(z => z.s === x.s); if (y.n !== x.n) out.push({ t: `${short(st, x.s)}'s points: ${x.n} → ${y.n}`, why: ['best'] }); }
    return out;
  };

  // ---------- the Volcano's bite ----------
  // what happens to everybody (all) and to each leader picked (one), by event and by who is angry
  const pot = (st, k, n) => { const h = st.pot[k] || 0; return `The shared pot loses ${Math.min(h, n)} ${RES[k]} (${h} → ${Math.max(0, h - n)})`; };
  const BITE = {
    curfew: { ai: { one: g => `keeps ${g(1)} of their people home next round` }, planet: { one: g => `gets ${g(1)} of their people hurt` } },
    overgrowth: { ai: { all: (g, st) => pot(st, 'food', g(3)), one: g => `loses ${g(2)} food` }, planet: { all: () => 'Every farm makes 1 less food next round, yours too', one: () => 'gets no food from their farms next round' } },
    gridlock: { ai: { all: (g, st) => pot(st, 'energy', g(3)), one: g => `has ${g(1)} building${S(g(1))} go dark` }, planet: { all: () => 'Every power building makes 1 less next round, yours too', one: g => `loses ${g(2)} power` } },
    rumble: { ai: { all: g => `Brown trips are ${g(2)} harder next round, for you too`, one: g => `pays ${g(2)} metal, or food if they have none` }, planet: { all: () => 'Nobody can go to the Hole next round', one: g => `gets ${g(2)} dirty air` } },
    requisition: { ai: { one: g => `puts ${g(2)} food and ${g(1)} metal in the shared pot` }, planet: { one: g => `has a farm go dark and loses ${g(3)} food` } },
    lockdown: { ai: { one: () => 'can\'t send soldiers on trips next round' }, planet: { one: g => `has ${g(1)} building${S(g(1))} go dark` } },
    conscription: { ai: { one: g => `must send ${g(1)} on the AI's trip next round` }, planet: { all: (g, st, me) => { const on = Object.values(st.plan[me] || {}).some(t => /^m:/.test(t) && (CG.mdef(t.slice(2)) || {}).job === 'miner'); return `Everyone who went on a brown trip gets 1 person hurt${on ? ', and you did' : '. You did not go'}`; }, one: g => `gets ${g(2)} people hurt` } },
    brownout: { ai: { all: (g, st) => pot(st, 'o2', g(2)), one: g => `loses ${g(1)} oxygen and ${g(1)} food` }, planet: { one: () => 'gets 1 less from each farm and power building next round' } },
    spoiled: { ai: { one: g => `loses ${g(1)} plot${S(g(1))} of land` }, planet: { all: g => `Everyone gets ${g(1)} dirty air, you too`, one: g => `gets ${g(2)} more` } },
    overload: { ai: { all: (g, st) => pot(st, 'metal', g(3)), one: () => 'has a mine go dark' }, planet: { all: g => `Everyone gets ${g(1)} dirty air, you too`, one: () => 'has a power building go dark' } }
  };
  T.BITE = BITE;
  const HARD = { mild: 'softly', restless: 'hard', angry: 'very hard' };
  T.bite = function (st, me, sp, side) {
    const A = sp.angry[side], b = BITE[sp.id][A.col], g = n => sc(n, A.str), out = [];
    out.push({ c: A.col === 'ai' ? '◉' : '🌍', bad: 1, t: `${A.col === 'ai' ? 'The AI' : 'The planet'} gets angry and bites ${HARD[A.str]}`, why: ['bite'] });
    if (b.all) { const t = b.all(g, st, me); out.push({ c: '☹', bad: 1, t, why: [/pot/.test(t) ? 'pot' : /hurt/.test(t) ? 'hurt' : /dirty/.test(t) ? 'aether' : 'building'] }); }
    out.push({ c: '☞', t: `You pick ${sp.n} other leader${S(sp.n)}. ${sp.n > 1 ? 'Each one' : 'That one'} ${b.one(g)}`, why: ['biteyou'] });
    if (side === 'planet') { const d = Math.max(...st.zA[me]); out.push({ c: '🎁', good: 1, t: d ? `The planet says thanks: 1 dirty air gone from your worst corner (${d} → ${d - 1}). Everyone gets this` : 'The planet cleans 1 dirty air for everyone. You have none', why: ['aether'] }); }
    const J = T.judge(st, me, side === 'planet' ? 'verdant' : 'zenith');
    if (side !== 'planet') { const ks = ['o2', 'food', 'energy', 'metal'], k = ks.slice().sort((a, b2) => st.pot[a] - st.pot[b2] || ks.indexOf(a) - ks.indexOf(b2))[0]; out.push({ c: '🎁', good: 1, t: `The AI says thanks: 1 ${RES[k]} for the shared pot`, why: ['pot'] }); }
    return out.concat(J);
  };
  // what a bite did to one leader (from its events), as "loses 2 food (has 3)"; done: it already happened, so no "has"
  T.says = function (st, s, evs, done) {
    const fx = evs.filter(e => e.t === 'hitfx' && e.s === s), says = [], cnt = {};
    for (const e of fx) {
      const h = st.P[s].stash[e.what];
      if (e.what === 'hurt' || e.what === 'dark' || e.what === 'confined' || e.what === 'plot') cnt[e.what] = (cnt[e.what] || 0) + 1;
      else if (e.what === 'spared') says.push('has nothing it can take: no harm done');
      else if (RES[e.what]) says.push(e.n ? `loses ${res(e.what, e.n)}${h != null && !done ? ` (has ${h})` : ''}` : `has no ${RES[e.what]} to lose`);
      else if (e.what === 'aether') says.push(`gets ${e.n} dirty air`);
      else if (e.what === 'blight') { const n = CG.blds(st, s).filter(b => B[b.id].line === 'food').length; says.push(n ? `gets no food from ${n} farm${S(n)} next round` : 'has no farms: no harm done'); }
      else if (e.what === 'lockdown') { const n = CG.awake(st, s).filter(c => c.spec === 'soldier').length; says.push(n ? `keeps ${n} soldier${S(n)} home next round` : 'has no soldiers: no harm done'); }
      else if (e.what === 'conscript') says.push(`must send ${e.n} on the AI's trip next round`);
      else if (e.what === 'frost') { const n = CG.blds(st, s).filter(b => /^(food|energy)$/.test(B[b.id].line)).length; says.push(n ? `gets 1 less from ${n} building${S(n)} next round` : 'has no farms or power: no harm done'); }
    }
    if (cnt.hurt) says.push(`gets ${cnt.hurt} ${cnt.hurt === 1 ? 'person' : 'people'} hurt`); if (cnt.dark) says.push(`has ${cnt.dark} building${S(cnt.dark)} go dark`);
    if (cnt.confined) says.push(`keeps ${cnt.confined} ${cnt.confined === 1 ? 'person' : 'people'} home next round`); if (cnt.plot) says.push(`loses ${cnt.plot} plot${S(cnt.plot)}`);
    return says.filter((x, i) => says.indexOf(x) === i);
  };
  // the leaders a choice could land on, tried out on a copy: what each would really lose
  T.hit = function (st, me, sp, to) {
    const pv = CG.preview(st, me, { type: 'hit', to }); if (!pv) return [];
    const tb = table(st, me), out = [];
    for (const s of to.split('.')) {
      const w = short(st, s), says = T.says(st, s, pv.ev);
      const n = tb.l.find(x => x.s === s).n;
      out.push({ c: '☹', bad: 1, t: `${w} ${list(says) || 'loses nothing'}`, why: ['biteyou'] });
      out.push({ c: '★', t: n > tb.my ? `${w} is beating you, ${n} to ${tb.my}` : n === tb.my ? `${w} is level with you, ${n} each` : `${w} is behind you, ${n} to ${tb.my}`, why: ['win'] });
    }
    out.push(...T.points2(st, me, pv.st).map(x => Object.assign({ c: '★' }, x)));
    return out;
  };

  // ---------- a card in your hand ----------
  // what a cube of this colour is worth to you: your place in it, and who gains most
  T.cube = function (st, me, j) {
    const C = CG.control(st, me), p = placeIn(C, j, me), last = C.noPay.indexOf(j) >= 0, first = C.rank[j][0], w = word(j), any = X.JOBS.some(k => C.left[k] > 0);
    const r = C.rank[j].find(x => x.s === me), good = p === 1 ? 2 : p === 2 ? 1 : 0;
    let t;
    if (!p) t = first ? `${cap(w)} pays ${short(st, first.s)}, not you` : `Nobody has ${w} yet`;
    else if (r.tied) t = `You're tied ${NTH[p]} in ${w}`;
    else t = `You're ${NTH[p]} in ${w}: you get ${PART[p]}`;
    if (last && any) t += `, but ${w} pays 0 now`;
    // the same in a few words, for the narrow end of a mixed card
    const brief = !p ? 'Pays you 0' : last && any ? 'Pays 0 now' : r.tied ? `Tied for ${NTH[p]}` : `${NTH[p]}: ${p === 1 ? 'one half' : PART[p]}`;
    return { t, brief, good: last && any ? Math.min(good, 1) : good, place: p, last: last && any };
  };
  T.card = function (st, me, id, loc) {
    const cd = CG.cardDef(id), L = X.locs[loc || cd.loc], m = CG.mdef(L.mid), rew = Object.keys(m.rew).filter(k => m.rew[k] > 0), n = needs(st);
    const low = rew.filter(k => n[k] != null && st.pot[k] < n[k]);
    return { place: L.name, get: rew, low, cube: T.cube(st, me, L.job), why: ['cube', L.job] };
  };

  // someone asleep: whose colour they would count for, and where that puts you
  // a sleeper: what their job is good for here. Whose side they are on shows only when they wake (or Personnel files)
  T.cand = function (st, me, id) {
    const c = CG.cand(st, id), bs = CG.blds(st, me).filter(b => B[b.id].slots.indexOf(c.spec) >= 0), idle = bs.find(b => !(b.crew || []).length);
    if (idle) return `Fits your empty ${B[idle.id].short}`;
    if (bs.length) return `Fits your ${B[bs[0].id].short}`;
    return { engineer: 'Runs power', farmer: 'Grows food', miner: 'Digs metal', soldier: 'Good at danger' }[c.spec] || '';
  };
  // someone awake: whose side they are on, and what that does for you
  // who your plan would pull where, if each trip works: by person, the side, who does it, and the side they end up on.
  // Rivals' crews are not known yet, so it only counts your own
  T.sway = function (st, me, plan) {
    const by = {}, out = {}; for (const cid of Object.keys(plan || {})) if (/^m:/.test(plan[cid]) && st.col[cid]) (by[plan[cid]] = by[plan[cid]] || []).push(st.col[cid]);
    for (const m of Object.keys(by)) for (const c of by[m]) { const w = CG.company(st, c, by[m]), p = w && CG.pulled(st, c, w.k, w.n); if (p) out[c.id] = { k: w.k, by: w.by, fr: w.fr, to: p.to, set: p.set, flip: p.to !== c.loyal ? 1 : 0 }; }
    return out;
  };
  // what your zealots make of a choice that helps side k
  T.judge = function (st, me, k) {
    const n = x => CG.awake(st, me).filter(c => CG.set(st, c).indexOf(x) >= 0).length, out = [], o = CG.OPP[k];
    if (n(k)) out.push({ c: '☺', good: 1, t: `Your ${n(k)} ${X.tracks[k].name} zealot${S(n(k))} cheer${n(k) === 1 ? 's' : ''}`, why: ['judge'] });
    if (n(o)) out.push({ c: '☹', bad: 1, t: `Your ${n(o)} ${X.tracks[o].name} zealot${S(n(o))} boo${n(o) === 1 ? 's' : ''}`, why: ['judge'] });
    return out;
  };
  // is their mind made up? set: the directions nothing can turn them from; near: the ones a single push would settle
  T.mind = function (st, c) {
    const b = CG.bel(st, c), set = CG.set(st, c), N = k => X.tracks[k].name, H = X.beliefs.hard, free = X.TR.filter(k => set.indexOf(k) < 0 && set.indexOf(CG.OPP[k]) < 0), near = free.filter(k => b[k] === H - 1), l = free.slice().sort((x, y) => b[y] - b[x]);
    const warn = near.length ? ` One push more and it is ${near.map(N).join(' or ')} for good.` : '';
    if (set.length > 1) return { set, near: [], t: `Mind made up: ${set.map(N).join(' and ')}. Nothing will change it.` };
    if (set.length) return { set, near, t: `Mind made up: ${N(set[0])}, for good. Still torn between ${free.map(N).join(' and ')}.${warn}` };
    return { set, near, t: `${b[l[0]] - b[l[1]] <= 1 ? `Torn between ${N(l[0])} and ${N(l[1])}.` : `Leans to ${N(l[0])}, but can still change.`}${warn}` };
  };
  // how another leader stands to you: a word, and the steps
  T.steps = n => (Math.round(n * 10) / 10).toString();
  T.apart = (st, me, s) => ['near', 'apart', 'far'][CG.apart(st, me, s, me)] + ' ' + T.steps(CG.gap(st, me, s, me));
  // the leaders by how close they stand to a person: the first gets 2 of their votes, the second 1
  T.closest = (st, me, c) => { const B = CG.ballot(st, me), v = B.book.find(x => x.id === c.id); return v ? v.v.map(s => ({ s, d: v.d[s] })) : []; };
  T.side = function (st, me, c) {
    const j = jobOf(c.loyal), C = CG.control(st, me), n = C.ctl[j][me].n, p = 1 + SEATS.filter(s => s !== me && C.ctl[j][s].n > n).length;
    return `They count for ${word(j)}: you have ${n} there now, ${NTH[p]}`;
  };

  // every line of a card in your hand (its Why?): what you bring home, the danger, the extra, the seesaw, the cube
  T.cardLines = function (st, me, id, chips, loc) {
    const cd = CG.cardDef(id), c = T.card(st, me, id, loc), L = X.locs[loc || cd.loc], cz = X.jobs[L.job].czar;
    const out = [{ t: `You may send up to ${X.draft.crewMax} people to ${L.name}`, why: ['trip'] }, { t: `Extra: ${cd.text}`, good: 1, why: ['extra', cz] }].concat(chips.filter(x => x.why[0] !== 'seesaw' && x.why[0] !== 'pot'));
    if (cd.push === 'ai' || cd.push === 'planet') out.push({ t: `The seesaw tips 1 to ${cd.push === 'ai' ? 'the AI' : 'the planet'}`, why: ['seesaw'] });
    if (c.low.length) out.push({ t: `The shared pot is short of ${list(c.low.map(k => RES[k]))}, and this brings some`, good: 1, why: ['pot'] });
    out.push({ t: c.cube.t, good: c.cube.good === 2, why: ['cube', L.job] });
    return out;
  };
  // a cut: what that leader really loses
  T.cut = function (st, me, s, food) {
    const w = short(st, s), out = [];
    if (food) { const h = st.P[s].stash.food; out.push(h > 0 && !(st.law && st.law.id === 'sealed') ? { c: '☹', bad: 1, t: `${w} loses 1 food (has ${h})`, why: ['stuff'] } : { c: '☹', bad: 1, t: `${w} uses 1 more food, so they may get the blame`, why: ['blame'] }); }
    else { const b = CG.blds(st, s).filter(x => !CG.isDark(st, x)).sort((x, y) => y.built - x.built)[0]; out.push(b ? { c: '☹', bad: 1, t: `${B[b.id].short} makes 1 less next round`, why: ['building'] } : { c: '·', t: `${w} has nothing to turn down`, why: ['building'] }); }
    const tb = table(st, me), n = tb.l.find(x => x.s === s).n; out.push({ c: '★', t: n > tb.my ? `Beating you, ${n} to ${tb.my}` : `${n} points, you have ${tb.my}`, why: ['win'] });
    return out;
  };
  // the blame for an empty pot: what that leader pays (tried out on a copy)
  T.blame = function (st, me, sp, pick) {
    const s = sp[pick], pv = CG.preview(st, me, { type: 'punish', pick }), w = s === me ? 'You' : short(st, s), v = s === me ? ['pay', 'have', 'lose'] : ['pays', 'has', 'loses'], out = [];
    if (!pv) return out;
    const e = pv.ev.find(x => x.t === 'punish'), k = sp.res, pay = pv.ev.filter(x => x.t === 'stash' && x.s === s && x.k === k).reduce((a, x) => a - x.n, 0);
    if (e && e.covered) out.push({ c: '◉', t: `The AI likes ${s === me ? 'you' : w}, so it pays. ${w} ${v[2]} nothing`, why: ['meter'] });
    else if (pay) out.push({ c: '☹', bad: 1, t: `${w} ${v[0]} ${res(k, pay)} (${v[1]} ${st.P[s].stash[k]})`, why: ['blame'] });
    if (e && !e.covered && k === 'energy' && pay < sp.n) out.push({ c: '☹', bad: 1, t: `Nobody new wakes up for ${s === me ? 'you' : w} next round`, why: ['people'] });
    if (s !== me) { const tb = table(st, me), n = tb.l.find(x => x.s === s).n; out.push({ c: '★', t: n > tb.my ? `${w} is beating you, ${n} to ${tb.my}` : `${w} has ${n} points, you ${tb.my}`, why: ['win'] }); }
    return out;
  };
  // what each boss gets to do
  T.job = {
    president: 'You make a rule and give out land. When the Volcano throws out two different colours, you pick who it bites.',
    admin: 'The AI tells you its secret wishes. You choose if you do them.',
    food: 'You hand out the extras from green trips. When the Volcano throws out two greens, you pick who it bites.',
    resource: 'You hand out the extras from brown trips. When the Volcano throws out two browns, you pick who it bites.',
    energy: 'You hand out the extras from blue trips. When the Volcano throws out two blues, you pick who it bites.',
    pitboss: 'You hand out the extras from red trips. When the Volcano throws out two reds, you pick who it bites.',
    rep: 'You aim the planet\'s storms, and can hold one back.'
  };

  // ---------- the round that just ended ----------
  T.snap = (st, me) => { const t = table(st, me), p = st.P[me]; return { r: st.round, my: t.my, place: t.place, pay: Object.assign({}, t.C.pay[me]), left: Object.assign({}, t.C.left), last: t.C.noPay.slice(), at: Object.fromEntries(X.JOBS.map(j => [j, placeIn(t.C, j, me)])), stash: Object.assign({}, p.stash), people: CG.awake(st, me).length, goal: CG.goalProgress(st, me).pts, cz: X.CZ.filter(c => st.cz[c] === me) }; };
  T.recap = function (st, me, was) {
    const now = T.snap(st, me), t = table(st, me), o = t.top, happened = [], next = [], d = now.my - was.my;
    const head = `${d > 0 ? `You went up from ${was.my} to ${now.my} points.` : d < 0 ? `You went down from ${was.my} to ${now.my} points.` : `You still have ${now.my} points.`} ${t.place === 1 ? (o.n === t.my ? `You are tied for 1st with ${short(st, o.s)}.` : `You are winning! ${short(st, o.s)} is next with ${o.n}.`) : `You are ${NTH[t.place]}. ${short(st, o.s)} is winning with ${o.n}.`}`;
    // the colours that moved your points, biggest first
    for (const j of X.JOBS.slice().sort((a, b) => Math.abs((now.pay[b] || 0) - (was.pay[b] || 0)) - Math.abs((now.pay[a] || 0) - (was.pay[a] || 0)))) {
      const a = was.pay[j] || 0, b = now.pay[j] || 0; if (a === b || happened.length >= 2) continue;
      const dl = now.left[j] - was.left[j], pw = was.at[j], pn = now.at[j];
      const wl = was.last.indexOf(j) >= 0, nl = now.last.indexOf(j) >= 0, better = pn && (!pw || pn < pw), worse = pw && (!pn || pn > pw), pl = pn ? `you are ${NTH[pn]} in ${word(j)} now` : 'you are not in the top 3 now', w1 = word(j);
      const why = b > a ? (better ? pl : wl && !nl ? `${w1} is not the smallest any more` : dl > 0 ? `${dl} more ${w1} cube${S(dl)} went in` : 'others dropped behind') : nl && !wl ? `${w1} is the smallest now` : worse ? pl : dl < 0 ? `${-dl} ${w1} cube${S(-dl)} came out` : 'you share it with more leaders now';
      happened.push({ c: '★', good: b > a, bad: b < a, t: `${cap(word(j))} pays you ${b} now, was ${a}: ${why}`, why: ['control', j] });
    }
    if (now.goal !== was.goal) happened.push({ c: '🎯', good: now.goal > was.goal, bad: now.goal < was.goal, t: `Your secret goal pays ${now.goal} now, was ${was.goal}`, why: ['goal'] });
    const got = [], lost = []; for (const k of Object.keys(now.stash)) { const n = (now.stash[k] || 0) - (was.stash[k] || 0); if (n > 0) got.push(res(k, n)); if (n < 0) lost.push(res(k, -n)); }
    if (got.length) happened.push({ c: '▣', good: 1, t: `You have ${list(got)} more` });
    if (lost.length) happened.push({ c: '▣', t: `You have ${list(lost)} less` });
    const dp = now.people - was.people; if (dp) happened.push({ c: '☺', good: dp > 0, bad: dp < 0, t: `You have ${Math.abs(dp)} ${dp > 0 ? 'more' : 'fewer'} ${Math.abs(dp) === 1 ? 'person' : 'people'} (${now.people} now)` });
    for (const c of now.cz.filter(x => was.cz.indexOf(x) < 0)) happened.push({ c: X.czars[c].icon, good: 1, t: `You are ${X.czars[c].name} now`, why: ['boss'] });
    for (const c of was.cz.filter(x => now.cz.indexOf(x) < 0)) happened.push({ c: X.czars[c].icon, bad: 1, t: `You are not ${X.czars[c].name} any more`, why: ['boss'] });
    // what is coming
    const n = needs(st), low = ['o2', 'food', 'energy'].filter(k => st.pot[k] < n[k]);
    if (low.length) next.push({ c: '⚠', bad: 1, t: `The shared pot is short: ${low.map(k => `${n[k] - st.pot[k]} ${RES[k]}`).join(', ')}. Someone may get blamed`, why: ['pot'] });
    const th = CG.threatsFor(st, me).filter(x => !x.blind && (x.s === me || x.all)).sort((a, b) => a.eta - b.eta)[0];
    if (th) next.push({ c: X.threats[th.kind].icon, bad: 1, t: `A ${X.threats[th.kind].name.toLowerCase()} hits you ${th.eta <= 0 ? 'this round' : `in ${th.eta} round${S(th.eta)}`}`, why: ['strike'] });
    // the best thing to play for: the colour where a cube is worth most to you
    const best = X.JOBS.slice().sort((a, b) => placeVal(t.C, b, me) - placeVal(t.C, a, me))[0];
    if (placeVal(t.C, best, me) > 0) { const nb = T.cube(st, me, best); next.push({ c: '☞', good: 1, t: nb.last ? `${cap(word(best))} is the smallest, so it pays 0. You are ${NTH[nb.place]} in ${word(best)}: play ${word(best)} cards to wake it up!` : `${cap(word(best))} cards are good for you: ${nb.t.replace(/^You're/, 'you are')}`, why: ['cube', best] }); }
    return { head, happened, next };
  };
  const placeVal = (C, j, me) => { const r = C.rank[j].find(x => x.s === me); return r ? r.w * (C.noPay.indexOf(j) >= 0 ? 0.4 : 1) : 0; };

  CG.tell = T;
})(typeof globalThis !== 'undefined' ? globalThis : window);
