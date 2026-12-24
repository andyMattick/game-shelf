/* CryoNation: the game explains itself, in small words, with your real numbers.
 *   CG.tell.chain(st, me, topic, arg)  the answers to "Why?", one step deeper each time, always ending at how you win
 *   CG.tell.story(st, me)              what is happening right now, and why it is your turn: { t, why: [topic, arg] }
 *   CG.tell.chip(st, me, c)            one chip (CG.chips) as a sentence: { t, why }
 *   CG.tell.bite(st, me, step)         the Volcano's two bites: what the Aether does, and how HALCYON answers, as lines
 *   CG.tell.council(st, me)            three advisors: your seats, who likes you and who votes for you, the stores
 *   CG.tell.suggest(st, me)            what one of them would do with the choice in front of you, and why
 *   CG.tell.fault(st, me, row)         why a trip worked or failed, and whose fault it was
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
  const RES = { o2: 'water', food: 'food', energy: 'power', metal: 'metal', rare: 'rare metal', art: 'artifact', goods: 'trade good', bps: 'blueprint' };
  const HARD = { mild: 'softly', restless: 'hard', angry: 'very hard' };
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
  T.HARD = HARD; T.points = points; T.table = table;
  const placeIn = (C, j, s) => { const r = C.rank[j].find(x => x.s === s); return r ? r.place : 0; };
  const needs = st => { const n = CG.tonight(st); return { o2: n.o2.all, food: n.food.all, energy: n.energy.all }; }; // all the pot must hold tonight, not only the meals
  T.needs = needs;
  const lean = st => { const b = (st.lock === st.round && st.lockAt != null ? st.lockAt : st.doubt) - X.doubt.max / 2; return b > 0 ? { to: 'our own way', n: b } : b < 0 ? { to: 'HALCYON', n: -b } : { to: null, n: 0 }; };

  // ---------- why, why, why ----------
  const PARTS = { free: 'you started with', people: 'for people awake', trips: 'from trips', build: 'for building', run: 'for running buildings', zeal: 'from zealots', finds: 'from finds and choices', other: 'from the rest' }, sg = n => (n > 0 ? '+' : '−') + Math.abs(n);
  T.PARTS = PARTS;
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
    people: () => ({ ask: 'What are more people good for?', t: `They run buildings and go on trips. Each one who is awake also counts 1 for their colour. You can have up to ${X.game.cap}.`, next: ['colours', null, 'What does a colour get me?'] }),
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
    apart: () => ({ ask: 'Why does it matter?', t: 'A leader stands in the middle of what all their people believe. The steps between two leaders say how much they disagree. A leader can never hurt the one closest to them. And a tied Czar seat goes to whoever stands closest to the President.', next: ['spot', null, 'Can I move closer?'] }),
    spot: () => ({ ask: 'How do I move?', t: 'You stand in the middle of what your people believe. When they change their minds, you move too.', next: ['win', null, 'So how do I win?'] }),
    run: () => ({ ask: 'Who should I put up?', t: 'Somebody near the middle can win votes from every side. Somebody far out keeps the people who believe the same, so they win when there are many of those. If your person wins, their side makes the rules and you get the President\'s jobs.', next: ['vote', null, 'How are votes counted?'] }),
    safe: () => ({ ask: 'Why can\'t I pick everybody?', t: 'People do not hurt those who think like them. So whoever hands out harm, blame or a dark building picks from the 2 leaders who stand farthest away. The closest one is safe.', next: ['apart', null, 'Where do we all stand?'] }),
    zealot: () => ({ ask: 'What is a zealot?', t: `Someone whose mind is made up: ${X.beliefs.hard} for a side. Nothing can pull them to its opposite, and they never vote for a leader across from them. They try harder at their own side's places. Two zealots from opposite sides never work together.`, next: ['judge', null, 'What if I do something they hate?'] }),
    judge: () => ({ ask: 'Why do they cheer or boo?', t: 'Zealots judge everything you choose. Help their side, or hurt the opposite one, and that team trusts you 1 more. Do it the other way round and they trust you 1 less.', next: ['trust', null, 'What is trust good for?'] }),
    gain: () => ({ ask: 'How do I gain or lose it?', t: `Send people on a trip that works, to a place of that colour: 1 for each, up to ${X.standing.sentMax}. Or put up a building of that colour. Its zealots add 1 when you help their side, and take 1 when you help the opposite. If you are the highest, another leader can also climb past you.`, next: ['trust', null, 'What is it good for?'] }),
    trust: () => ({ ask: 'What is trust good for?', t: 'It is not points. It decides who gets to be a boss.', next: ['boss', null, 'What does a boss do?'] }),
    standing: (st, me, k) => ({ ask: 'What is trust good for?', t: `The ${team(k)} team (${X.tracks[k].name}) trusts you ${st.P[me].tr[k]} now. It is not points. It decides who gets to be a boss.`, next: ['boss', null, 'What does a boss do?'] }),
    boss: (st, me) => { const m = X.CZ.filter(c => st.cz[c] === me); return { ask: 'What does a boss do?', t: `The Supply Czar says which places get supplies. The Mission Czar announces the trips. The President\'s leader picks who the Volcano hurts, never themselves. ${m.length ? `You are ${list(m.map(c => (c === 'president' ? `the leader of ${jim(st)}` : X.czars[c].name)))}.` : 'You are not a boss right now.'} A Czar who does the job badly loses it.`, next: ['win', null, 'So how do I win?'] }; },
    loseseat: () => ({ ask: 'Can a Czar lose the job?', t: 'Yes. The Supply Czar loses it when food or water runs out at the end of a round. The Mission Czar loses it when more than half of the trips fail. The Energy Czar loses it when the power runs out. Every Czar also loses it when they stop fitting the seat.', next: ['win', null, 'So how do I win?'] }),
    getseat: () => ({ ask: 'How do I get a seat?', t: 'First, do you fit? Each seat shuts somebody out by how much two sides trust them. Then, of those who fit, the one with the fewest seats gets it. Still tied? The one whose people stand closest to the President, then the one with the least standing in all.', next: ['trust', null, 'How do teams trust me?'] }),
    supplyjob: st => ({ ask: 'Who says where supplies go?', t: `The Supply Czar looks after food and water. They say how many packs each place gets, and a pack feeds ${CG.packFeeds(st)} people. Nobody can move them after that. If the Mission Czar announces a trip that got none, what happens is on the Mission Czar.`, next: ['lack', null, 'What if there are not enough?'] }),
    greed: () => ({ ask: 'What is greedy?', t: `When a leader in a seat takes something for themselves, people notice. At the next vote everybody they put up counts as ${X.greed.step === 0.5 ? 'half a step' : X.greed.step + ' steps'} further away, once for each time. After the vote it is forgotten.`, next: ['vote', null, 'Why do steps matter?'] }),
    market: () => ({ ask: 'Why trade?', t: 'Others have too much of what you need, and need what you have too much of. The first fair trade of a round also makes the two of you like each other more.', next: ['regard', null, 'Why does it matter who likes me?'] }),
    price: () => ({ ask: 'How do they decide?', t: 'They ask what each thing is worth to them. The less they have of something, the more they want it. A leader who is cross with you wants more, and so does everybody when you are winning.', next: ['regard', null, 'Why are they cross with me?'] }),
    deal: () => ({ ask: 'Why is it private?', t: `HALCYON and the rebels both want friends in secret, so they pay for it. Nobody sees it, but 1 time in ${X.market.found} it comes out. Then everybody likes you less, and voters call you greedy.`, next: ['greed', null, 'What do voters do then?'] }),
    yours: () => ({ ask: 'What is mine and what is shared?', t: 'The shared pot feeds everybody and every trip. Your buildings fill it. Your own stash is only yours: you build with it and trade with it. If you get blamed for a shortage, you pay out of it.', next: ['blame', null, 'Who gets blamed?'] }),
    colder: st => ({ ask: 'Why are trips harder now?', t: `It gets colder every round, so every trip needs ${X.colder} more than the round before. That is ${CG.colder(st)} more by now. But there are more of you, and people who work get better.`, next: ['strong', null, 'How do I make a group stronger?'] }),
    seam: () => ({ ask: 'Why is there less metal?', t: `The first ${X.seam.rich} rounds have rich seams: every mine and every metal trip brings 1 more. From round ${X.seam.thin} on they run thin and bring 1 less.`, next: ['metal', null, 'What is metal for?'] }),
    askpot: () => ({ ask: 'Why do they ask me?', t: 'The Supply Czar looks after the shared pot. If you say yes they like you more, and there is less metal for everybody else. If you say no they are cross.', next: ['regard', null, 'Does that matter?'] }),
    perk: () => ({ ask: 'What is a blueprint?', t: 'A trick you keep all game. Nobody can take it away.', next: ['building', null, 'What do I use it for?'] }),
    cheer: () => ({ ask: 'What does my pick do?', t: 'It is a star on that place. If a trip goes there and works, everybody who went is trusted 1 more by its team.', next: ['trust', null, 'What is trust good for?'] }),
    accident: () => ({ ask: 'Why do I pick?', t: 'On every trip a danger die is rolled, and this time it came up low. You are the Mission Czar, so you say who gets hurt. Their leader will be cross with you.', next: ['hurt', null, 'What happens to them?'] }),
    whisper: () => ({ ask: 'What is a private order?', t: 'HALCYON asks the AI Systems Admin for a favour, and nobody else hears it. They can do it, soften it, refuse, or tell everybody.', next: ['meter', null, 'Does HALCYON mind?'] }),
    sums: () => ({ ask: 'What do these numbers add up to?', t: 'What the pot had, plus everything that came in, less everything that went out. It always comes to what is in the pot now.', next: ['pot', null, 'And what if it runs out?'] }),
    parts: (st, me, k) => { const b = st.P[me].trBy[k] || {}, l = Object.keys(PARTS).filter(g => b[g]).map(g => `${sg(b[g])} ${PARTS[g]}`); return { ask: `Why do I have ${st.P[me].tr[k]} ${X.tracks[k].name}?`, t: `${cap(l.length > 3 ? list(l.slice(0, 2)) + '. Also ' + list(l.slice(2)) : list(l))}. That makes ${st.P[me].tr[k]}. To get more: ${X.tracks[k].up}.`, next: ['trust', null, 'What is it good for?'] }; },
    novote: (st, me, cid) => { const V = T.voters(st, me), v = V.lost.find(x => x.id === cid), n = st.col[cid].name.split(' ')[0]; return { ask: `Why does ${n} vote for ${V.first[cid] ? V.nm(V.first[cid]) : 'nobody'}?`, t: v ? `${v.t}.` : `Of everybody who ran last time, ${V.nm(V.first[cid])} stands closest to ${n}.`, next: ['run', null, 'Who should I put up?'] }; },
    vote: () => ({ ask: 'Who do people vote for?', t: 'For the people running, not for us leaders. Everybody gives 2 votes to the one who stands closest to them and 1 to the next. Then half of them go out and everybody votes again, until one is left. A zealot never votes for somebody across from their side. HALCYON breaks ties.', next: ['law', null, 'What does the winner get?'] }),
    law: () => ({ ask: 'Who makes the rules?', t: 'The leader of the President\'s colony makes one rule for everybody, from the side the President is on.', next: ['win', null, 'So how do I win?'] }),
    shift: () => ({ ask: 'Why did people move?', t: 'When a side takes power, the people who voted for the winner move toward it, and its opposite digs in. If the same side wins again, the people who voted against it get tired of it and pull away.', next: ['counts', null, 'What does their side change for me?'] }),
    building: () => ({ ask: 'What is a building for?', t: 'A building only works when someone works in it. Then it makes things, and it counts for that person\'s colour.', next: ['counts', null, 'Why does the colour matter?'] }),
    metal: () => ({ ask: 'What is metal for?', t: 'You build with it. A building makes things, and counts for the colour of whoever works in it.', next: ['counts', null, 'Why does the colour matter?'] }),
    rare: () => ({ ask: 'What is this for?', t: 'The biggest buildings need a rare metal.', next: ['building', null, 'What is a building for?'] }),
    skipbuild: () => ({ ask: 'Do I have to build?', t: 'No. Metal you keep is still yours next round.', next: ['building', null, 'Then why build at all?'] }),
    land: () => ({ ask: 'What is land for?', t: 'You can only build on open land.', next: ['building', null, 'What is a building for?'] }),
    goods: () => ({ ask: 'What is it for?', t: 'You can swap it for something you need.', next: ['win', null, 'So how do I win?'] }),
    stuff: () => ({ ask: 'What is my own stash for?', t: 'It is yours, not the pot\'s. If you get blamed when the pot runs out, you pay with it.', next: ['blame', null, 'Who gets blamed?'] }),
    trip: () => ({ ask: 'What is a trip for?', t: 'People you send on a trip bring things home, for you first and then for the pot. The strongest group also picks a prize first.', next: ['strong', null, 'What makes my group strong?'] }),
    need: st => ({ ask: 'What is a pack?', t: `People on a trip have to eat. A pack is 1 food and 1 water from the shared pot, and it feeds ${CG.packFeeds(st)} people. Packs nobody needs stay in the pot.`, next: ['lack', null, 'What if there are not enough?'] }),
    lack: () => ({ ask: 'What if there are not enough packs?', t: `The best people on the trip eat first. Everybody left hungry rolls ${X.lack.dice} lower. The trip gets more dangerous too, and when somebody gets hurt, one more person does.`, next: ['whose', null, 'Whose fault is it if it fails?'] }),
    whose: () => ({ ask: 'Whose fault is it?', t: 'If the Mission Czar sent the trip with no packs, it is their fault. If the Supply Czar gave some but kept packs back that the pot had, it is theirs. If too many people came for the packs, it is the crowd\'s. If the pot had no more, it is nobody\'s.', next: ['loseseat', null, 'What happens to that Czar?'] }),
    votes: () => ({ ask: 'What does my card do?', t: `It is your vote for where the colony goes. The Mission Czar sees all the votes and announces up to ${X.trips} trips. Only then do you pick who goes. What your card gives is a prize for whoever goes there.`, next: ['prize', null, 'Who gets the prizes?'] }),
    strong: () => ({ ask: 'What makes a group strong?', t: `Count each person you send. Somebody with no job is ${X.strength.regular}. Somebody with a job is ${X.strength.job}. Somebody with the right job for that trip is ${X.strength.right}. The strongest group picks a prize first, and brings home more.`, next: ['win', null, 'So how do I win?'] }),
    secret: () => ({ ask: 'Why is it secret?', t: 'Everybody chooses at the same time, and nobody sees what you did until all are done. So you must guess where the others go. Go where they are weak and you pick the prizes first.', next: ['prize', null, 'Who gets the prizes?'] }),
    prize: () => ({ ask: 'Who gets the prize?', t: 'A trip that works has up to 3 prizes: the cards\' extras and anything special they find. The strongest group picks first, then the second, and the third takes what is left. The fourth gets none. If only two went, the first gets two. If you go alone, you take them all.', next: ['strong', null, 'What makes a group strong?'] }),
    who: () => ({ ask: 'Who can go?', t: 'Anybody who is awake and well. But somebody with the right job is worth three people without one.', next: ['strong', null, 'How does that work?'] }),
    train: (st, me) => ({ ask: 'How do people learn?', t: `Your buildings teach. A farm teaches Farmers, a mine teaches Miners, a Lab teaches Scientists. ${CG.teaches(st, me) > 1 ? 'Two people' : 'One person'} a round in each building, and they do nothing else that round.`, next: ['people', null, 'What are more people good for?'] }),
    level: () => ({ ask: 'What is a level?', t: 'A number they add to their die on a trip. They go up by learning in a building, or by trips that work. 3 is the top.', next: ['people', null, 'What are more people good for?'] }),
    science: (st, me) => { const r = st.P[me].research; return { ask: 'What do Scientists do?', t: `They bring research home from a trip that works. The Hole teaches about the planet, the Wreck about the colonies before us, and HALCYON's own trip about HALCYON. You have ${r.planet} planet, ${r.old} old colony and ${r.ai} AI.`, next: ['tree', null, 'What do I do with research?'] }; },
    tree: () => ({ ask: 'What is the tech tree?', t: 'You spend research to learn things nobody can take away. The AI branch lets you do for yourself what HALCYON does for you, like waking your own people.', next: ['people', null, 'What are more people good for?'] }),
    pot: st => { const n = needs(st); return { ask: 'What is the shared pot?', t: `Everybody eats, drinks and uses power from one shared pot. Tonight that takes ${n.o2} water, ${n.food} food and ${n.energy} power in all. The pot has ${st.pot.o2}, ${st.pot.food} and ${st.pot.energy}.`, next: ['blame', null, 'What if it runs out?'] }; },
    blame: () => ({ ask: 'What if the pot runs out?', t: 'One leader gets blamed: the one who made the least, or used the most. They pay for it. And the Czar who looks after it loses the seat.', next: ['win', null, 'So how do I win?'] }),
    danger: (st, me, n) => ({ ask: 'How likely is that?', t: `A die is rolled on the trip. If it shows ${n > 1 ? `${n} or less` : '1'}, someone gets hurt. If the trip fails, the danger is 1 higher.`, next: ['hurt', null, 'What if someone gets hurt?'] }),
    hurt: () => ({ ask: 'What happens to them?', t: 'They need time to heal. If they get hurt again before that, they die.', next: ['hands', null, 'What do I lose then?'] }),
    hands: () => ({ ask: 'What do I lose then?', t: 'A pair of hands. One less to run a building or go on a trip.', next: ['win', null, 'So how do I win?'] }),
    dark: () => ({ ask: 'What is a dark building?', t: 'It makes nothing until the lights come back.', next: ['win', null, 'So how do I win?'] }),
    regard: () => ({ ask: 'Why does it matter who likes me?', t: 'Leaders remember who was nice to them. A leader who likes you takes a worse trade from you, and picks somebody else to hurt if they can.', next: ['safe', null, 'Who can they hurt?'] }),
    seesaw: st => { const l = lean(st); return { ask: 'What is the seesaw?', t: `The seesaw shows who the colony leans on: HALCYON, or itself. ${l.to ? `Right now it leans ${l.n} to ${l.to}.` : 'Right now it is level.'}`, next: ['answer', null, 'What does that change?'] }; },
    answer: st => { const E = CG.evCols(st).cols.ai; return { ask: 'Why does HALCYON answer?', t: `HALCYON does not like it when we do things our own way. After the Volcano it bites too, and harder the more we go our own way. If we lean on it by ${X.lean.gift} or more, it gives a reward instead: ${X.lean.reward} metal. Right now it would ${E === 'gift' ? 'give a reward' : 'bite ' + HARD[E]}.`, next: ['least', null, 'Who gets it?'] }; },
    least: () => ({ ask: 'Who gets it?', t: 'The leader of the President\'s colony picks. A bite goes to one of the 2 leaders farthest from them, and never to somebody who has locked HALCYON out.', next: ['biteyou', null, 'What does a bite do?'] }),
    bite: st => { const E = CG.evCols(st); return { ask: 'Why does it bite so hard?', t: `The more dirty air we all make, the harder the Volcano bites. There is ${E.aether} now, so it bites ${HARD[E.cols.planet]}. At ${X.aether.restless} it bites hard, at ${X.aether.angry} very hard.`, next: ['biteyou', null, 'What does a bite do?'] }; },
    biteyou: () => ({ ask: 'What does a bite do?', t: 'It can hurt people, turn buildings off, or take your things.', next: ['win', null, 'So how do I win?'] }),
    draw: () => ({ ask: 'What are the cubes for?', t: 'At the end of every round, 2 cubes come out of the Volcano. Their colours decide what goes wrong.', next: ['bite', null, 'How bad is it?'] }),
    chooser: () => ({ ask: 'Why do I choose?', t: 'The President lives in your colony. After the Volcano blows, you hand out what the dirty air does, and then what HALCYON does.', next: ['vote', null, 'How did they become President?'] }),
    meter: (st, me) => ({ ask: 'Why does the AI like or hate me?', t: `HALCYON has a feeling about each leader. If it likes you, it wakes up more people for you. Its feeling about you is ${st.P[me].meter} now.`, next: ['people', null, 'What are more people good for?'] }),
    order: () => ({ ask: 'Why is the AI asking me?', t: 'The AI is asking you in secret. The others do not know, unless you tell them.', next: ['meter', null, 'Does it matter what I say?'] }),
    aether: () => ({ ask: 'What is dirty air?', t: 'Aether is dirty air. Some buildings make it. At 6 in one corner, buildings there make less.', next: ['strike', null, 'What if it gets dirtier?'] }),
    strike: () => ({ ask: 'What does dirty air do?', t: 'All the dirty air on all four grids makes the Volcano bite harder at the end of the round.', next: ['bite', null, 'How hard is it now?'] }),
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
  T.personTopics = ['person', 'moved', 'woke', 'novote']; // these need a person's id
  T.topics = Object.keys(WHY).filter(k => T.personTopics.indexOf(k) < 0);
  T.next = (st, me, topic, arg) => (WHY[topic](st, me, arg) || {}).next || null;

  // ---------- what is happening ----------
  T.story = function (st, me) {
    const sp = st.step; if (!sp || sp.who !== me) return null;
    const c2 = () => `${word(sp.cubes[0])} and ${word(sp.cubes[1])}`, cz = sp.cz && X.czars[sp.cz] ? X.czars[sp.cz].name : 'boss';
    switch (sp.k) {
      case 'place': return { t: 'You just landed. Put your first buildings on the ice.', why: ['building'] };
      case 'wake': return { t: sp.open ? `People are asleep in the pods. You may wake ${sp.n}.` : `You may wake ${sp.n}. A Civilian can wake with a job for ${X.wakeAs} metal.`, why: ['people'] };
      case 'draft': return { t: 'Play a card. It is your vote for where the colony goes. Nobody is sent yet.', why: ['votes'] };
      case 'market': return { t: 'Before anybody builds you may trade with the others. Or go straight on.', why: ['market'] };
      case 'answer': return { t: `${short(st, sp.from)} wants to trade with you. Yes or no?`, why: ['price'] };
      case 'build': { const n = needs(st), low = ['o2', 'food', 'energy'].filter(k => st.pot[k] < n[k]).sort((a, b) => (st.pot[a] - n[a]) - (st.pot[b] - n[b])); return { t: `You have ${st.P[me].stash.metal} metal. ${low.length ? `The pot is short of ${RES[low[0]]}, so making ${RES[low[0]]} helps.` : 'Build, or save it.'}`, why: low.length ? ['pot'] : ['metal'] }; }
      case 'supply': return { t: `${sp.cz === 'president' ? 'The Supply Czar\'s seat is empty, so you do it' : 'You are the Supply Czar'}. Say which places get packs. A pack is 1 food and 1 water, and feeds ${CG.packFeeds(st)}.`, why: ['supplyjob'] };
      case 'announce': return { t: `${sp.cz === 'president' ? 'There is no Mission Czar, so you do it' : 'You are the Mission Czar'}. Announce up to ${sp.max} trips. ${sp.min ? 'A trip with no packs is on you if it fails.' : 'No place got packs, so you may also send no trips.'}`, why: ['whose'] };
      case 'commit': return { t: sp.mids.length ? `Give everybody something to do: a trip to ${sp.mids.length > 1 ? list(sp.mids.map(m => X.locs[CG.mdef(m).loc].name)).replace(/ and (?=[^,]*$)/, ' or ') : X.locs[CG.mdef(sp.mids[0]).loc].name}, a building, or a lesson.` : 'No trips this round. Give everybody a building or a lesson.', why: ['secret'] };
      case 'reply': return { t: sp.gift ? `The colony leans on HALCYON, so it gives a reward: ${X.lean.reward} metal. ${jim(st)} is yours. Who gets it?` : `Now HALCYON bites too: ${X.events[sp.key].ai.name}. ${jim(st)} is yours, so pick who takes it.`, why: [sp.gift ? 'answer' : 'chooser'] };
      case 'hit': return { t: `The Volcano threw out ${sp.cubes[0] === sp.cubes[1] ? '2 ' + word(sp.cubes[0]) + ' cubes' : c2()}. ${X.events[sp.key].planet.name}! ${jim(st)} is yours, so you pick who it hits. They will be cross with you.`, why: ['chooser'] };
      case 'give': return { t: `The trip to ${X.locs[sp.loc].name} worked, and ${list(sp.opts.map(s => s === me ? 'you' : short(st, s)))} are just as strong, ${sp.n} each. ${jim(st)} is yours, so you say who picks a prize ${sp.place > 1 ? 'next' : 'first'}.`, why: ['prize'] };
      case 'claim': return { t: `The trip to ${X.locs[sp.loc].name} worked! ${sp.place === 1 ? 'Your group is the strongest, so you pick first' : `${short(st, sp.line[0])} picked first. Now you pick`}.${Object.keys(sp.crew).length === 2 && sp.prizes.length === 3 && sp.place === 1 ? ' You also get the one that is left at the end.' : ''}`, why: ['prize'] };
      case 'side': return { t: 'You have a secret goal. Pick which way you want to win it.', why: ['goal'] };
      case 'nominate': return { t: 'Election! Pick who runs for each side: somebody in the middle, or somebody strong?', why: ['run'] };
      case 'law': return { t: `${jim(st)} is yours! Make one rule for everybody.`, why: ['law'] };
      case 'order': return { t: 'The AI whispers to you. It wants a favour.', why: ['order'] };
      case 'hurt': return { t: 'Something went wrong on a trip. You are the Mission Czar, so you pick who gets hurt.', why: ['accident'] };
      case 'find': return { t: 'Your people found something under the ice!', why: ['find'] };
      case 'meet': return { t: 'Your people met strangers in the snow.', why: ['people'] };
      case 'grant': return { t: `${jim(st)} is yours. Give someone ${sp.n} new plot${S(sp.n)} of land.`, why: ['land'] };
      case 'approve': return { t: `${short(st, sp.for)} wants ${sp.n} metal from the shared pot (it has ${st.pot.metal}). You decide.`, why: ['askpot'] };
      case 'punish': return { t: `The pot ran out of ${RES[sp.res]}: ${sp.n} short. You pick who gets the blame.`, why: ['blame'] };
      case 'perk': return { t: 'Pick a blueprint to keep all game.', why: ['perk'] };
      case 'sabotage': return { t: 'It is night. You may turn off a building of one of the 2 leaders farthest from you.', why: ['safe'] };
      case 'recommend': return { t: `${jim(st)} is yours. Pick one trip to cheer for.`, why: ['cheer'] };
      default: return null;
    }
  };

  T.waitWhy = k => ({ draft: ['votes'], announce: ['votes'], commit: ['secret'], reply: ['answer'], build: ['building'], place: ['building'], wake: ['people'], supply: ['supplyjob'], hit: ['draw'], give: ['prize'], claim: ['prize'], nominate: ['vote'], law: ['law'], order: ['whisper'], find: ['find'], hurt: ['hurt'], punish: ['blame'], side: ['goal'], market: ['market'], answer: ['market'], approve: ['yours'], perk: ['perk'], grant: ['land'], meet: ['people'], recommend: ['cheer'], sabotage: ['dark'] })[k] || ['boss'];

  // ---------- a chip as a sentence ----------
  T.chip = function (st, me, c) {
    const mine = !c.s || c.s === me, who = c.s && !mine ? short(st, c.s) : 'You', n = Math.abs(c.n || 0), up = c.n > 0, ok = c.ok ? ' if it works' : '';
    switch (c.t) {
      case 'tr': if (!c.n) return null; if (c.z && mine) { return { t: `Your ${X.tracks[c.k].name} zealots ${up ? 'cheer' : 'boo'}`, why: ['judge'] }; } { const h = st.P[c.s || me].tr[c.k]; return { t: `The ${team(c.k)} team trusts ${mine ? 'you' : who} ${up ? 'more' : 'less'}${ok || ` (${h} → ${h + c.n})`}`, why: ['standing', c.k] }; }
      case 'res': if (!c.n) return null; if (c.pot) return { t: `The shared pot ${up ? 'gets' : 'pays'} ${res(c.k, n)}${ok}`, why: ['pot'] };
        { const h = c.k === 'bps' ? st.P[c.s || me].bps || 0 : (st.P[c.s || me].stash[c.k] || 0); return { t: `${who} ${up ? (mine ? 'get' : 'gets') : (mine ? 'lose' : 'loses')} ${res(c.k, n)}${ok || ` (${mine ? 'you have' : 'has'} ${h})`}`, why: [c.k === 'metal' || c.k === 'rare' || c.k === 'goods' ? c.k : c.k === 'art' || c.k === 'bps' ? 'rare' : 'stuff'] }; }
      case 'meter': return !c.n || !mine ? null : { t: `The AI likes you ${up ? 'more' : 'less'} (${st.P[me].meter} → ${Math.max(X.zones[0].min, Math.min(X.zones[X.zones.length - 1].max, st.P[me].meter + c.n))})`, why: ['meter'] };
      case 'doubt': return !c.n ? null : { t: `The seesaw tips ${n} to ${up ? 'our own way' : 'HALCYON'}`, why: ['seesaw'] };
      case 'rel': if (!c.n || (c.to !== me && c.from !== me)) return null; return c.to === me ? { t: `${short(st, c.from)} ${up ? 'likes you more' : 'gets cross with you'}`, why: ['regard'] } : { t: `You ${up ? 'like' : 'get cross with'} ${short(st, c.to)}${up ? ' more' : ''}`, why: ['regard'] };
      case 'seat': return { t: `${who} ${c.n > 0 ? (mine ? 'become' : 'becomes') : (mine ? 'stop being' : 'stops being')} ${X.czars[c.cz].name} next round`, why: ['boss'] };
      case 'hurt': return { t: `${n} of ${mine ? 'your' : who + '\'s'} people get${n === 1 ? 's' : ''} hurt`, why: ['hurt'] };
      case 'dark': return { t: `${n} of ${mine ? 'your' : who + '\'s'} buildings go${n === 1 ? 'es' : ''} dark`, why: ['dark'] };
      case 'land': return !c.n ? null : { t: `${who} ${up ? (mine ? 'get' : 'gets') : (mine ? 'use' : 'uses')} ${n} plot${S(n)} of land`, why: ['land'] };
      case 'crew': return { t: `${n} new ${n === 1 ? 'person joins' : 'people join'} ${mine ? 'you' : who}`, why: ['people'] };
      case 'research': return { t: `Each Scientist who goes brings home ${X.research[c.k].full}`, why: ['science'] };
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
      case 'greed': return { t: `${who} help${mine ? '' : 's'} ${mine ? 'yourself' : 'themselves'}: voters notice`, why: ['greed'] };
      case 'goal': return c.n ? { t: 'Helps your secret goal', why: ['goal'] } : null;
      case 'find': return { t: 'You may find something special', why: ['find'] };
      case 'bel': { const w = (st.col[c.cid] || {}).name; if (!w) return null; const nm = w.split(' ')[0]; return c.from !== c.to ? { t: `${nm} changes sides: ${X.tracks[c.from].name} → ${X.tracks[c.to].name}`, why: ['sway'] } : { t: `${nm} leans more to ${X.tracks[c.k].name}`, why: ['sway'] }; }
      case 'truth': return { t: `${who} learn${mine ? '' : 's'} a secret`, why: ['find'] };
      case 'info': return c.locked ? null : { t: 'Nothing changes', why: null };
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
    brownout: { ai: { all: (g, st) => pot(st, 'o2', g(2)), one: g => `loses ${g(1)} water and ${g(1)} food` }, planet: { one: () => 'gets 1 less from each farm and power building next round' } },
    spoiled: { ai: { one: g => `loses ${g(1)} plot${S(g(1))} of land` }, planet: { all: g => `Everyone gets ${g(1)} dirty air, you too`, one: g => `gets ${g(2)} more` } },
    overload: { ai: { all: (g, st) => pot(st, 'metal', g(3)), one: () => 'has a mine go dark' }, planet: { all: g => `Everyone gets ${g(1)} dirty air, you too`, one: () => 'has a power building go dark' } }
  };
  T.BITE = BITE;
  // first the Aether, handed to whoever you pick; then HALCYON answers, on whoever it likes least
  T.bite = function (st, me, sp) {
    const E = CG.evCols(st), b = BITE[sp.id].planet, ab = BITE[sp.id].ai, g = n => sc(n, sp.str), ag = n => sc(n, sp.next), out = [], topic = t => /pot/.test(t) ? 'pot' : /hurt/.test(t) ? 'hurt' : /dirty/.test(t) ? 'aether' : 'building';
    out.push({ c: '♨', bad: 1, t: `There is ${E.aether} dirty air on the four grids, so it bites ${HARD[sp.str]}`, why: ['bite'] });
    if (b.all) { const t = b.all(g, st, me); out.push({ c: '☹', bad: 1, t, why: [topic(t)] }); }
    out.push({ c: '☞', t: `You pick ${sp.n} other leader${S(sp.n)}. ${sp.n > 1 ? 'Each one' : 'That one'} ${b.one(g)}`, why: ['biteyou'] });
    if (sp.next === 'gift') out.push({ c: '◉', good: 1, t: `Then HALCYON gives a reward, because the colony leans on it: ${X.lean.reward} metal. You pick who gets it`, why: ['answer'] });
    else { const l = SEATS.filter(s => s !== me && !CG.tech(st, s, 'lockout')).length, n = Math.min(l, X.events[sp.key].n); out.push({ c: '◉', bad: 1, t: n ? `Then HALCYON answers, and you pick again. ${ab.all ? ab.all(ag, st, me) + '. ' : ''}${n > 1 ? 'Each one' : 'That one'} ${ab.one(ag)}` : 'Then HALCYON wants to answer, but everybody else has locked it out', why: ['answer'] }); }
    return out;
  };
  // HALCYON's turn: what it does to everybody and to whoever the President picks
  T.reply = function (st, me, sp) {
    if (sp.gift) return [{ c: '◉', good: 1, t: `The colony leans on HALCYON, so it gives ${X.lean.reward} metal to one leader`, why: ['answer'] }, { c: '☞', t: 'You can give it to anybody, even to yourself. Whoever gets it likes you more', why: ['regard'] }];
    const ab = BITE[sp.id].ai, g = n => sc(n, sp.str), out = [{ c: '◉', bad: 1, t: `${cap(sp.why)}, so HALCYON bites ${HARD[sp.str]}`, why: ['answer'] }];
    if (ab.all) out.push({ c: '☹', bad: 1, t: ab.all(g, st, me), why: ['biteyou'] });
    out.push({ c: '☞', t: `You pick ${sp.n} other leader${S(sp.n)}. ${sp.n > 1 ? 'Each one' : 'That one'} ${ab.one(g)}`, why: ['least'] }); return out;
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
    const pv = CG.preview(st, me, { type: sp.k, to }); if (!pv) return [];
    if (sp.gift) return [{ c: '▣', good: 1, t: `${to === me ? 'You get' : short(st, to) + ' gets'} ${X.lean.reward} metal (${to === me ? 'you have' : 'has'} ${st.P[to].stash.metal})`, why: ['metal'] }];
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
    const brief = !p ? 'Pays you nothing' : last && any ? 'Pays nothing now' : r.tied ? `Tied for ${NTH[p]}` : `${NTH[p]}: ${p === 1 ? 'one half' : PART[p]}`;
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
    const c = CG.cand(st, id); if (c.spec === 'civilian') return c.skill ? 'Quick to learn' : 'New to everything';
    const bs = CG.blds(st, me).filter(b => B[b.id].slots.indexOf(c.spec) >= 0), idle = bs.find(b => !(b.crew || []).length);
    if (idle) return `Fits your empty ${B[idle.id].short}`;
    if (bs.length) return `Fits your ${B[bs[0].id].short}`;
    return { engineer: 'Runs power', farmer: 'Grows food', miner: 'Digs metal', soldier: 'Good at danger', scientist: 'Brings research home' }[c.spec] || '';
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
  T.closest = (st, me, c) => { const B = CG.ballot(st, me), v = B.book.find(x => x.id === c.id); return v ? CG.ballotFor(B, v).map(x => ({ s: x.c.s, name: x.c.name, d: x.d })) : []; };
  T.side = function (st, me, c) {
    const j = jobOf(c.loyal), C = CG.control(st, me), n = C.ctl[j][me].n, p = 1 + SEATS.filter(s => s !== me && C.ctl[j][s].n > n).length;
    return `They count for ${word(j)}: you have ${n} there now, ${NTH[p]}`;
  };

  // every line of a card in your hand (its Why?): what you bring home, the danger, the extra, the seesaw, the cube
  T.cardLines = function (st, me, id, chips, loc) {
    const cd = CG.cardDef(id), c = T.card(st, me, id, loc), L = X.locs[loc || cd.loc];
    const out = [{ t: `A vote for ${L.name}. If that trip is announced, you can send people there`, why: ['votes'] }, { t: `A prize there, if it goes: ${cd.text}`, good: 1, why: ['prize'] }].concat(chips.filter(x => ['seesaw', 'pot', 'who'].indexOf(x.why[0]) < 0));
    if (cd.push === 'ai' || cd.push === 'planet') out.push({ t: `The seesaw tips 1 to ${cd.push === 'ai' ? 'HALCYON' : 'our own way'}`, why: ['seesaw'] });
    if (c.low.length) out.push({ t: `The shared pot is short of ${list(c.low.map(k => RES[k]))}, and this brings some`, good: 1, why: ['pot'] });
    out.push({ t: c.cube.t, good: c.cube.good === 2, why: ['cube', L.job] });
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
    president: 'You make a rule and give out land. If leaders tie on a trip, you say who picks a prize first. After the Volcano, you pick who the dirty air and HALCYON hit, or who gets HALCYON\'s reward. You also do the job of any empty seat.',
    admin: 'The AI tells you its secret wishes. You choose if you do them.',
    supply: 'You look after food and water. You say which places get packs for the trips, and yes or no when somebody asks the pot for metal. If food or water runs out, you pick who gets the blame, and you lose the seat.',
    energy: 'If the power runs out, you pick who gets the blame, and you lose the seat.',
    pitboss: 'After everybody votes, you announce the trips. You can\'t move packs: a trip sent with none is on you. If a trip goes wrong, you pick who gets hurt. If more than half of the trips fail, you lose the seat.'
  };

  // ---------- the round that just ended ----------
  T.snap = (st, me) => { const t = table(st, me), p = st.P[me]; return { r: st.round, my: t.my, place: t.place, pay: Object.assign({}, t.C.pay[me]), left: Object.assign({}, t.C.left), last: t.C.noPay.slice(), at: Object.fromEntries(X.JOBS.map(j => [j, placeIn(t.C, j, me)])), stash: Object.assign({}, p.stash), people: CG.awake(st, me).length, goal: CG.goalProgress(st, me).pts, cz: X.CZ.filter(c => st.cz[c] === me), v: T.voters(st, me).first, win: T.voters(st, me).win, pres: T.voters(st, me).pres, greed: p.greed || 0, seam: CG.seam(st) }; };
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
    for (const x of T.voteMoves(st, me, was).slice(0, 3)) happened.push(x);
    // what is coming
    if (was.seam !== undefined && now.seam !== was.seam) next.push({ c: '▣', bad: 1, t: now.seam < 0 ? 'The old seams run thin: mines and metal trips bring 1 less from now on' : 'The rich seams are used up: mines and metal trips bring 1 less than before', why: ['seam'] });
    const n = needs(st), low = ['o2', 'food', 'energy'].filter(k => st.pot[k] < n[k]);
    if (low.length) next.push({ c: '⚠', bad: 1, t: `The shared pot is short: ${low.map(k => `${n[k] - st.pot[k]} ${RES[k]}`).join(', ')}. Someone may get blamed`, why: ['pot'] });
    { const E = CG.evCols(st); if (E.cols.planet !== 'mild') next.push({ c: '♨', bad: 1, t: `${E.aether} dirty air on the four grids: the Volcano bites ${HARD[E.cols.planet]}`, why: ['bite'] }); }
    { const id = X.TECHS.find(x => !CG.techWhy(st, me, x)); if (id) next.push({ c: '⚛', good: 1, t: `You can learn ${X.techs[id].name} when you build`, why: ['tree'] }); }
    // the best thing to play for: the colour where a cube is worth most to you
    const best = X.JOBS.slice().sort((a, b) => placeVal(t.C, b, me) - placeVal(t.C, a, me))[0];
    if (placeVal(t.C, best, me) > 0) { const nb = T.cube(st, me, best); next.push({ c: '☞', good: 1, t: nb.last ? `${cap(word(best))} is the smallest, so it pays 0. You are ${NTH[nb.place]} in ${word(best)}: play ${word(best)} cards to wake it up!` : `${cap(word(best))} cards are good for you: ${nb.t.replace(/^You're/, 'you are')}`, why: ['cube', best] }); }
    return { head, happened, next };
  };
  const placeVal = (C, j, me) => { const r = C.rank[j].find(x => x.s === me); return r ? r.w * (C.noPay.indexOf(j) >= 0 ? 0.4 : 1) : 0; };

  // ---------- who your people vote for ----------
  // if we voted now, with the people who ran last time (or each leader's strongest believers): who wins; whom each of yours likes best of
  // all (first); and those of yours who like somebody else's person better, each with the reason
  T.voters = function (st, me) {
    const V = CG.ballot(st, me), R = Object.fromEntries(V.run.map(c => [c.cid, c])), first = {}, lost = [], nm = id => (R[id] ? R[id].name : (st.col[id] || { name: 'somebody' }).name.split(' ')[0]), of = id => (R[id].s === me ? 'you' : short(st, R[id].s));
    for (const v of V.book) if (v.s === me && st.col[v.id]) {
      const c = st.col[v.id], n = c.name.split(' ')[0], to = v.f; first[v.id] = to; if (to && R[to].s === me) continue;
      const own = CG.ballotFor(V, v).find(x => x.c.s === me);
      lost.push({ id: v.id, n, to, t: !to ? `${n} finds nobody to vote for` : !own ? `${n} is a zealot, and everybody you would put up stands across from them` : `${nm(to)}, from ${short(st, R[to].s)}, stands closer to ${n} than ${own.c.name} does` });
    }
    return { win: V.win, name: V.name, pres: V.pres, fac: V.fac, run: V.run, rank: V.rank, votes: V.votes, first, lost, nm, of };
  };
  const jim = st => (st.pres ? `President ${st.pres.name}` : 'The President');
  T.jim = jim;
  // whose vote would go somewhere else than when `was` was taken, and what moved it
  T.voteMoves = function (st, me, was) {
    if (!was || !was.v) return []; const V = T.voters(st, me), out = [];
    for (const id of Object.keys(V.first)) {
      const a = was.v[id], b = V.first[id]; if (!a || !b || a === b || !V.run.some(c => c.cid === a)) continue;
      const c = st.col[id], h = (c.hist || []).filter(x => x.r >= was.r).pop(); if (!h) continue;
      out.push({ c: '🗳', t: `${c.name.split(' ')[0]} would vote for ${V.nm(b)} now, not ${V.nm(a)}: ${h.why} moved them toward ${X.tracks[h.k].name}`, why: ['novote', id] });
    }
    if (was.win && V.win !== was.win) out.unshift({ c: '🗳', good: V.pres === me, bad: was.pres === me && V.pres !== me, t: `If we voted now ${V.name} would win, not ${V.nm(was.win)}`, why: ['vote'] });
    return out;
  };

  // ---------- the trips ----------
  // who suits a place: the jobs that make a group strongest there
  T.suits = (st, mid) => X.SPECS.filter(k => CG.strength(st, { spec: k }, mid) === X.strength.right);
  // why a trip worked or failed, in one line, and whose fault it was
  // how many packs leave enough for tonight, and the packs set out before you choose: what a bot would send, cut down to that
  T.safePacks = (st, sp) => { const n = CG.tonight(st), mk = st.lastMade || { food: 10, o2: 10 }; return Math.max(0, Math.min(sp.max, ...['food', 'o2'].map(k => sp[k] - Math.max(0, n[k].all + 2 - mk[k])))); };
  T.packs = function (st, me, sp) {
    const G = Object.assign({}, CG.botAction(st, me).give); let over = Object.values(G).reduce((a, b) => a + b, 0) - T.safePacks(st, sp);
    while (over-- > 0) { const m = Object.keys(G).filter(k => G[k]).sort((a, b) => G[b] - G[a])[0]; if (!m) break; G[m]--; }
    return G;
  };
  // what the report says about the Mission Czar's seat. HALCYON's own trips do not count
  T.czarSeat = function (st, me, e) {
    const cz = st.ann && st.ann.by, his = e.rows.filter(r => !r.halcyon), hf = his.filter(r => !r.ok).length, of = `${hf} of ${his.length} trip${S(his.length)} failed`, w = cz && (cz === me ? 'You' : st.P[cz].name), s = cz === me ? '' : 's', ai = his.length < e.rows.length ? ' HALCYON\'s own trip does not count.' : '';
    if (!cz) return `${e.fail} of ${e.went} trip${S(e.went)} failed. There was no Mission Czar.`;
    if (!his.length) return `${w} announced no trips. HALCYON sent this one by itself, so ${w === 'You' ? 'you keep' : w + ' keeps'} the Mission Czar's seat.`;
    return `${of}. ${e.lost ? `More than half, so ${w === 'You' ? 'you lose' : w + ' loses'} the Mission Czar's seat.` : `${hf ? 'Not more than half, so' : 'So'} ${w === 'You' ? 'you keep' : w + ' keeps'} the Mission Czar's seat.`}${ai}`;
  };
  T.fault = function (st, me, r) {
    const w = r.who ? (r.who === me ? 'You' : st.P[r.who].name) : '', h = `${r.hungry} of ${r.n} went hungry`;
    if (r.ok) return { good: 1, t: `${r.great ? 'It worked, better than planned' : 'It worked'}${r.hungry ? `, though ${h}` : ''}` };
    switch (r.fault) {
      case 'halcyon': return { bad: 1, t: `It failed. HALCYON sent it by itself${r.hungry ? `, with no packs, and ${h}` : ''}. No Czar's fault` };
      case 'mission': return { bad: 1, blame: r.who, t: `It failed. ${w} (Mission Czar) sent it with no packs, so everybody went hungry. That is ${r.who === me ? 'your' : 'their'} fault, not the Supply Czar's` };
      case 'supply': return { bad: 1, blame: r.who, t: `It failed because ${h}. ${w} (Supply Czar) kept packs back that were in the pot. That is ${r.who === me ? 'your' : 'their'} fault` };
      case 'crowd': return { bad: 1, t: `It failed because ${h}: more people came than there were packs for. Nobody's fault but the crowd's` };
      case 'empty': return { bad: 1, t: `It failed because ${h}, and the pot had no more. No Czar's fault` };
      case 'dice': return { bad: 1, t: 'It failed on bad dice. It should have worked' };
      case 'few': return { bad: 1, t: `It failed because only ${r.n} went` };
      default: return { bad: 1, t: 'It failed because the group was not strong enough' };
    }
  };
  // the dirty air on your own grid: what it does in each corner now, and how close it is to worse
  T.air = function (st, me) {
    const out = []; for (let z = 0; z < 4; z++) {
      const a = st.zA[me][z], bs = CG.blds(st, me).filter(b => CG.bZone(b) === z).map(b => B[b.id].short), N = CG.ZNAME[z]; if (!a && !bs.length) continue;
      out.push(a >= X.choke ? { z, a, bad: 1, t: `${cap(N)}: ${a}. It chokes. ${bs.length ? `${list(bs)} make${bs.length > 1 ? '' : 's'} nothing` : 'Nothing there would work'}` } : a >= 6 ? { z, a, bad: 1, t: `${cap(N)}: ${a}. Poison. ${bs.length ? `${list(bs)} make${bs.length > 1 ? '' : 's'} 1 less` : 'A building there would make 1 less'}` } : { z, a, t: `${cap(N)}: ${a}. ${6 - a} more and ${bs.length ? `${list(bs)} make${bs.length > 1 ? '' : 's'} 1 less` : 'it turns to poison'}` });
    }
    return out;
  };

  // ---------- the advisors ----------
  const WHO = [{ id: 'seats', n: 'Ines', job: 'knows how to get a seat' }, { id: 'people', n: 'Bram', job: 'talks to everybody' }, { id: 'stores', n: 'Tove', job: 'counts the crates' }];
  T.WHO = WHO;
  // how a Czar stops fitting the seat, which loses it as surely as a crisis does
  T.slip = cz => { const d = X.czars[cz], o = d.not || d.only, w = o.map(([a, k]) => `${a === 'high' ? 'highest' : 'lowest'} ${X.tracks[k].name}`); return d.not ? `falling to ${w[0]} or rising to ${w[1]}` : `no longer being ${w.join(' or ')}`; };
  // how far one leader is from a seat, in words
  T.race = function (st, me, r, cz) {
    const w = r.s === me ? 'You' : short(st, r.s), g = r.need.map(x => `${x.n} ${x.dir === 'up' ? 'more' : 'less'} ${X.tracks[x.k].name}`);
    if (r.holds) return `${w} hold${r.s === me ? '' : 's'} it`; if (r.bar) return `${w} just lost it, and must wait a round`;
    return r.ok ? `${w} could have it: ${r.seats ? `${r.s === me ? 'you have' : 'has'} ${r.seats} seat${S(r.seats)} already` : 'no seat yet'}` : `${w} need${r.s === me ? '' : 's'} ${list(g)}`;
  };
  T.council = function (st, me) {
    const seats = [], people = [], stores = [], n = CG.tonight(st), p = st.P[me];
    for (const cz of X.CZ) {
      const d = X.czars[cz]; if (st.cz[cz] === me) { seats.push({ good: 1, t: `${cz === 'president' ? jim(st) + ' is yours' : 'You are ' + d.name}. ${{ president: 'You keep the job if one of yours wins the next vote', admin: 'You keep it while you still fit', supply: `Keep ${n.food.all} food and ${n.o2.all} water in the pot tonight, or you lose it`, energy: `Keep ${n.energy.all} power in the pot tonight, or you lose it`, pitboss: 'Most of your trips must work, or you lose it' }[cz]}`, why: ['loseseat'] }); continue; }
      if (cz === 'president') continue; const r = CG.seatRace(st, cz).find(x => x.s === me);
      seats.push(r.bar ? { t: `${d.name}: you just lost it. Wait a round`, why: ['loseseat'] } : r.ok ? { t: `${d.name}: you fit. It goes to whoever fits and has the fewest seats, if the seat comes free`, why: ['getseat'] } : { t: `${d.name}: you need ${r.need.map(x => `${x.n} ${x.dir === 'up' ? 'more' : 'less'} ${X.tracks[x.k].name}`).join(' and ')}. ${r.need[0].dir === 'up' ? `To get it: ${X.tracks[r.need[0].k].up}` : `Others must pass you there`}`, why: ['parts', r.need[0].k] });
    }
    const V = T.voters(st, me), nx = X.game.elections.find(r => r > st.round), best = V.rank.findIndex(id => V.run.find(c => c.cid === id).s === me);
    if (nx) people.push({ good: V.pres === me, t: `If the same people ran again now, ${V.name} (${V.pres === me ? 'yours' : short(st, V.pres)}) would win${V.pres === me || best < 0 ? '' : `. Your best, ${V.nm(V.rank[best])}, would come ${best + 1}${['st', 'nd', 'rd'][best] || 'th'}`}. The next vote is in round ${nx}`, why: ['vote'] });
    if (p.greed) people.push({ bad: 1, t: `People saw you help yourself: ${list([...new Set(p.greedWhy || [])])}. Whoever you put up counts as ${p.greed * X.greed.step} steps further from every voter`, why: ['greed'] });
    if (V.lost.length && nx) people.push({ t: `${V.lost.length} of your people would vote for somebody from another colony. ${V.lost[0].t}`, why: ['novote', V.lost[0].id] });
    for (const s of SEATS) if (s !== me && CG.relOf(st, s, me)) { const r = CG.relOf(st, s, me), w = ((st.relWhy || {})[s] || {})[me] || [], b = w.filter(x => x.n * r > 0).pop(); people.push({ good: r > 0, bad: r < 0, t: `${short(st, s)} ${r > 0 ? 'likes' : 'is cross with'} you (${sg(r)})${b ? `: you ${b.why.replace(/their/g, 'their')}` : ''}${r < 0 ? '. A fair trade, land, or packs for the places they vote for would help' : ''}`, why: ['regard'] }); }
    for (const k of ['food', 'o2', 'energy']) { const h = st.pot[k], u = n[k].all, bl = CG.blameOf(st, k); if (h < u) stores.push({ bad: 1, t: `${cap(RES[k])}: the pot has ${h} and tonight takes ${u}. ${bl.low === me ? 'You made the least, so you could be blamed' : bl.high === me ? 'You used the most, so you could be blamed' : `${short(st, bl.low)} made the least`}`, why: ['blame'] }); else stores.push({ good: h > u * 1.5 ? 1 : 0, t: `${cap(RES[k])}: the pot has ${h} and tonight takes ${u}`, why: ['pot'] }); }
    for (const a of T.air(st, me)) if (a.a >= 4) stores.push({ bad: a.bad, t: `Dirty air, ${a.t}`, why: ['aether'] });
    { const idle = CG.blds(st, me).filter(b => !(b.crew || []).length && !CG.isDark(st, b)); if (idle.length && st.flags.resolved) stores.push({ t: `${list(idle.map(b => B[b.id].short))} stood empty this round and made nothing`, why: ['building'] }); }
    return [Object.assign({ lines: seats }, WHO[0]), Object.assign({ lines: people }, WHO[1]), Object.assign({ lines: stores }, WHO[2])];
  };
  // what one advisor would do with the choice in front of you: { w: 0-2, t, why }, or null
  T.suggest = function (st, me) {
    const sp = st.step; if (!sp || sp.who !== me) return null; const n = CG.tonight(st), low = ['food', 'o2', 'energy'].filter(k => st.pot[k] < n[k].all).sort((a, b) => (st.pot[a] - n[a].all) - (st.pot[b] - n[b].all)), P0 = m => X.locs[CG.mdef(m).loc].name;
    switch (sp.k) {
      case 'wake': { const idle = CG.blds(st, me).filter(b => !CG.awake(st, me).some(c => B[b.id].slots.indexOf(c.spec) >= 0))[0], sci = CG.awake(st, me).some(c => c.spec === 'scientist'); if (sp.open) return { w: 1, t: 'Take people with a job if you can. A Civilian counts for less on a trip and in a building.', why: ['who'] }; return idle ? { w: 2, t: `Nobody here can run your ${B[idle.id].short} well. ${cap(X.specs[B[idle.id].slots[0]].name)}s can.`, why: ['building'] } : !sci ? { w: 1, t: 'You have no Scientist. Without one you bring home no research.', why: ['science'] } : null; }
      case 'draft': {
        let b = null, bv = -9; for (const h of st.draft.hands[me] || []) for (const l of X.ends(CG.cardDef(h.id) || h)) { const c = T.card(st, me, h.id, l), v = c.low.length * 2.2 + c.cube.good * 1.1 - (c.cube.last ? .6 : 0) + CG.awake(st, me).filter(x => T.suits(st, CG.mdef(X.locs[l].mid).id).indexOf(x.spec) >= 0).length * .25; if (v > bv) { bv = v; b = { c, l, h, v }; } } if (!b) return null;
        return { w: b.c.low.length ? 2 : 1, t: `Vote for ${X.locs[b.l].name}${b.c.low.length ? `: the pot is short of ${list(b.c.low.map(k => RES[k]))}, and that trip brings some` : b.c.cube.good ? `: ${b.c.cube.t.replace(/^You're/, 'you are')}, so its cube is worth most to you` : ': you have the people for it'}.`, why: b.c.low.length ? ['pot'] : ['cube', X.locs[b.l].job] }; }
      case 'supply': { const mk = st.lastMade || { food: 10, o2: 10 }, safe = T.safePacks(st, sp); return { w: 2, t: `Tonight takes ${n.food.all} food and ${n.o2.all} water, and the buildings made ${mk.food} and ${mk.o2} last time. ${safe ? `Up to ${safe} pack${S(safe)} should be safe.` : 'No pack is safe tonight: each one you send leaves the pot shorter, and each trip with none goes hungry.'}`, why: ['blame'] }; }
      case 'announce': { const a = Math.round(SEATS.reduce((x, s) => x + CG.awake(st, s).filter(c => CG.canWork(st, c)).length, 0) * .55), k = Math.max(1, Math.min(sp.max, Math.round(a / ((18 + CG.colder(st)) / 2.6)))); return { w: 0, t: `About ${a} people will go. That is enough for ${k} trip${S(k)}. If most of your trips fail, you lose the seat.`, why: ['loseseat'] }; }
      case 'commit': { const m = sp.mids.slice().sort((a, b) => (sp.give[b] || 0) - (sp.give[a] || 0))[0]; if (!m) return null; const f = (sp.give[m] || 0) * CG.packFeeds(st), su = T.suits(st, m); return { w: 2, t: `${P0(m)} has packs for ${f}. ${su.length ? `${list(su.map(x => X.specs[x].name + 's'))} count most there.` : ''}`, why: ['strong'] }; }
      case 'market': { const b = CG.bestSwap(st, me); return b && sp.left ? { w: 1, t: `${short(st, b.to)} would likely give ${bagT(b.want)} for ${bagT(b.give)}.`, why: ['price'], a: b } : { w: 1, t: sp.left ? 'I see no swap worth making. Go on.' : 'No more offers this round.', why: ['market'] }; }
      case 'build': { if (low.length) { const bid = X.BIDS.filter(b => B[b].make[low[0]] && !CG.canBuild(st, me, b, true))[0]; return { w: 2, t: `The pot is ${n[low[0]].all - st.pot[low[0]]} ${RES[low[0]]} short tonight.${bid ? ` ${/^[aeiou]/i.test(B[bid].short) ? 'An' : 'A'} ${B[bid].short} helps from next round.` : ''}`, why: ['blame'], bid }; } const C = CG.control(st, me), j = X.JOBS.slice().sort((a, b) => placeVal(C, b, me) - placeVal(C, a, me))[0]; return placeVal(C, j, me) > 0 ? { w: 1, t: `Build what your ${X.tracks[X.jobs[j].fac].name} people can run. Each building they run counts for ${word(j)}, where you are ${NTH[placeIn(C, j, me)]}.`, why: ['control', j] } : null; }
      case 'hit': case 'reply': case 'punish': {
        const t = table(st, me), l = t.l.filter(x => x.s !== me), top = l[0], cx = l.slice().sort((a, b) => CG.relOf(st, a.s, me) - CG.relOf(st, b.s, me))[0];
        if (sp.gift) return { w: 1, t: 'Keep it, and people notice: your people count as further from every voter at the next vote. Give it away, and somebody likes you more.', why: ['greed'] };
        return { w: 1, t: `${short(st, top.s)} has the most points (${top.n}). You can only pick the 2 farthest from you, and whoever you pick gets cross${CG.relOf(st, cx.s, me) < 0 ? `, and ${short(st, cx.s)} already is` : ''}.`, why: ['safe'] }; }
      case 'grant': case 'give': return sp.k === 'give' && sp.opts.indexOf(me) < 0 ? { w: 1, t: 'Whoever you let go first likes you more.', why: ['regard'] } : { w: 1, t: 'Keep it for yourself, and voters notice. Give it away, and somebody likes you more.', why: ['greed'] };
      case 'approve': return { w: 2, t: `The pot has ${st.pot.metal} metal. ${short(st, sp.for)} has ${st.P[sp.for].stash.metal}, you have ${st.P[me].stash.metal}.`, why: ['askpot'] };
      default: return null;
    }
  };
  const TH = { metal: ['metal', 'metal'], goods: ['trade good', 'trade goods'], rare: ['rare metal', 'rare metal'], art: ['artifact', 'artifacts'], bps: ['blueprint', 'blueprints'], food: ['food', 'food'], o2: ['water', 'water'], energy: ['power', 'power'] };
  const bagT = b => list(Object.keys(b || {}).filter(k => b[k]).map(k => `${b[k]} ${TH[k][b[k] === 1 ? 0 : 1]}`)) || 'nothing'; T.bag = bagT;

  // ---------- the round, step by step ----------
  T.ROUND = [
    ['wake', 'People wake', 'The pods open. You pick who wakes for you.'], ['election', 'The vote', 'Every second round. Each leader puts up their best people. Half go out in each count, until one is President.'],
    ['seats', 'The seats', 'The President fills empty Czar seats with leaders who fit.'], ['order', 'A whisper', 'HALCYON asks the AI Systems Admin for a favour.'],
    ['draft', 'Vote with cards', 'Everybody plays 3 cards. Each is a vote for a place, and drops a cube in the Volcano.'], ['supply', 'Supplies', 'The Supply Czar says which places get packs of food and water.'],
    ['announce', 'The trips', 'The Mission Czar announces up to ' + X.trips + ' trips.'], ['commit', 'Send your people', 'Everybody at the same time, in secret: a trip, a building or a lesson for each person.'],
    ['muster', 'Results', 'All is shown. Trips roll their dice, the strongest groups pick prizes first, and buildings pay out.'], ['market', 'Trade', 'Swap things with the other leaders, or make a private deal.'],
    ['build', 'Build and learn', 'Spend metal on buildings and research on the tech tree.'], ['burn', 'Everybody eats', 'The night takes food, water and power from the pot. If it runs short, somebody is blamed.'],
    ['tower', 'The Volcano', '2 cubes come out. The dirty air bites, then HALCYON answers.'] ];
  const AT = { place: 'wake', open: 'wake', pick: 'wake', nominate: 'election', law: 'election', recommend: 'draft', board: 'draft', deal: 'draft', pass: 'draft', votes: 'draft', pledged: 'supply', resolve: 'muster', mission: 'muster', hurt: 'muster', sabotage: 'muster', find: 'muster', meet: 'muster', grant: 'muster', give: 'muster', claim: 'muster', prize: 'muster', produce: 'muster', report: 'muster', perk: 'build', perkOffer: 'build', answer: 'market', approve: 'build', punish: 'burn', lock: 'tower', hit: 'tower', reply: 'tower', roundEnd: 'tower', side: 'wake', round: 'wake' };
  T.phase = k => T.ROUND.findIndex(x => x[0] === (AT[k] || k));

  CG.tell = T;
})(typeof globalThis !== 'undefined' ? globalThis : window);
