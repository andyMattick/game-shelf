/* ===== DEAD RECKONING — companions: talk, secrets, arcs, turning ===== */

const TALK = {
  brave: [(c) => `${c.name} tells a story about the day they ran back into a burning building for a stranger's cat. "Stupidest thing I ever did," they say. They are smiling.`, (c) => `"We are going to make it," ${c.name} says. They say it to the fire, not to you. It sounds like a vow.`],
  timid: [(c) => `${c.name} admits that every shadow is a thing with teeth. "But I'm still here," they say, and the surprise in their voice is the best thing you hear all day.`, (c) => `${c.name} asks you to keep them close the next time it gets loud. You promise. It costs nothing, and it is not nothing.`],
  loyal: [(c) => `${c.name} says, out of nowhere, "I want you to know I'm not going anywhere." You nod. You both know how much that means now.`, (c) => `${c.name} mends your pack strap without being asked, and says nothing, and that is the whole conversation.`],
  greedy: [(c) => `${c.name} lays out every can, every bullet, in rows. "Just so we know where we stand," they say. It is, annoyingly, useful.`, (c) => `"I used to have a boat," ${c.name} says. "Paid off. Sat in a marina. Funny, the things you can't carry."`],
  kind: [(c) => `${c.name} spends the afternoon bandaging a stray dog's paw, though the dog is gone by evening. "Somebody should," they shrug.`, (c) => `${c.name} slips you the last of the good coffee. "Don't tell the others," they whisper, and for a moment you are all just people.`],
  paranoid: [(c) => `${c.name} walks the perimeter twice, then a third time. "Humor me," they say. They find a tripwire that is not yours. It has not been triggered. Yet.`, (c) => `${c.name} will not sleep with their back to a door. You are starting to think they might be right.`],
  reckless: [(c) => `${c.name} wants to take a shortcut through something unwise. You talk them out of it, mostly. They sulk, then laugh. "Fine. You're boring. But alive."`, (c) => `${c.name} tells you about a motorcycle, a bet, and a river. You are not sure which parts are true. All of it is exhilarating.`],
  devout: [(c) => `${c.name} prays quietly before the meal, not for anyone to hear. Somehow, the quiet sticks to the rest of you for the evening.`, (c) => `"I don't know why this is happening," ${c.name} says. "But I think we are supposed to be kind in it." You do not argue.`],
  bitter: [(c) => `${c.name} says it plainly: "None of us deserves to be here." You are not sure if it is a curse or a comfort. Then they hand you the dry socks.`, (c) => `${c.name} talks about the person they used to be. "I was so busy. I was so busy." They do not finish.`],
  wry: [(c) => `${c.name} names the dead outside "the neighbors." "They never knock, at least," they say. You laugh, and it hurts in a good way.`, (c) => `${c.name} invents an elaborate fake restaurant menu and recites it, course by course. You all agree on the dessert.`],
  quiet: [(c) => `${c.name} says almost nothing. But sitting beside them, you realize you are not afraid, which is rare enough to remember.`, (c) => `${c.name} watches the horizon for an hour, then says only, "North." They are right. You find out later.`],
  proud: [(c) => `${c.name} insists on carrying their own weight. It is annoying. It is also exactly why they are still alive.`, (c) => `${c.name} refuses a share of the water until everyone else has theirs, and then drinks it standing up.`]
};
function genericTalk(c) {
  const t = pick(TALK[pick(c.traits)])(c);
  loyC(c, 4); moodC(c, 8);
  say(t, null, { mind: 3 }, c.name);
}

/* ---------- Tend the crew menu ---------- */
function crewTalk(c) {
  const ch = [];
  ch.push({ t: 'Talk', sub: `${c.roleN} · ${c.traits.map(t => TRAITS[t]).join(', ')}`, do: () => dayRun(() => { if (!crewEvent(c, 'talk')) genericTalk(c); }) });
  ch.push({ t: 'Share a proper meal', sub: '1 food · mood +', cost: { food: 1 }, do: () => dayRun(() => { moodC(c, 14); loyC(c, 4); say(`You and ${c.name} sit down to a meal that is not eaten on the move. It is small, and it is the best thing in the day.`, null, { mind: 2 }, c.name); }) });
  ch.push({ t: 'Treat their wounds', sub: '1 meds', cost: { meds: 1 }, dis: () => (c.hp >= c.hpMax - 10 && !c.fever ? 'They are fine' : ''), do: () => dayRun(() => { healC(c, 35 + (perk('medic') ? 10 : 0)); c.fever = 0; loyC(c, 3); say(`You clean and dress ${c.name}'s wounds. They watch you work and say nothing, which is its own thanks.`, null, null, c.name); }) });
  ch.push({ t: 'Look them over', sub: `Wits · ${odds('wits', 8)}% · looks for what they hide`, chk: ['wits', 8], ok: () => dayRun(() => lookOver(c, true)), no: () => dayRun(() => { loyC(c, -4); say(`You study ${c.name} for signs, and they notice you studying. "Something wrong?" they ask. You say no. The air is a little colder.`, null, null, c.name); }) });
  ch.push({ t: 'Ask them to go their own way', sub: 'cruel', cls: 'dark', do: () => confirmDismiss(c) });
  ch.push({ t: 'Back', do: actTend });
  scene(`${c.name}, ${c.roleN}. ${c.tie ? 'You know them as ' + c.tie + '. ' : ''}${isDog(c) ? 'A very good dog.' : TRAIT_DESC[c.traits[0]] + ' ' + TRAIT_DESC[c.traits[1]]}\n\nHP ${c.hp}/${c.hpMax} · Mood: ${c.mood >= 65 ? 'good' : c.mood >= 35 ? 'strained' : 'low'} · Trust: ${moodWord(c)}${c.fever ? ' · feverish' : ''}`, ch, c.name);
}
function lookOver(c, deliberate) {
  if (c.bite && c.bite.hidden) {
    c.bite.hidden = false; c.bite.known = true; c.secret && (c.secret.known = true);
    return scene(`${c.name} keeps a sleeve down in the heat. When you finally take it, there it is: a bite, days old, ringed in grey. ${c.name}'s eyes are wet. "I didn't know how to tell you."`, bitePrompt(c), 'Found Out');
  }
  if (c.secret && !c.secret.known) return secretScene(c, false);
  say(`You look ${c.name} over, kindly and thoroughly. Nothing wrong. Nothing hidden. Just a person, tired, doing their best.`, null, { mind: 2 }, c.name);
}
function confirmDismiss(c) {
  scene(`You could tell ${c.name} to take what they can carry and go. It would save one ration a day. It would also be the kind of thing the others remember.`, [
    { t: 'Send them away', cls: 'dark', do: () => { S.crew = S.crew.filter(x => x !== c); S.n.cruel++; S.crew.forEach(x => { loyC(x, -8); moodC(x, -8); }); addRes('food', 0); dayRun(() => say(`${c.name} looks at you for a long moment. Then they gather their things and go without a word. The others watch you, saying nothing, thinking everything.`, null, { mind: -6 }, 'Gone')); } },
    { t: 'Never mind', do: actTend }
  ], 'A Hard Thing');
}

/* ---------- event engine for the crew ---------- */
function crewEvent(c, kind, only) {
  const list = CREWEV.filter(e => e.k.includes(kind) && (!only || only(e)) && e.when(c));
  if (!list.length) return false;
  const e = wpick(list, e => (e.w || 1) * (S.seen['c_' + e.id] ? Math.pow(0.5, S.seen['c_' + e.id]) : 1));
  S.seen['c_' + e.id] = (S.seen['c_' + e.id] || 0) + 1;
  e.run(c);
  return true;
}
function crewEventTick(kind) {
  if (!S.crew.length) return false;
  const cands = shuffle(S.crew);
  const weights = c => 1 + (c.secret && !c.secret.known ? 1 : 0) + (c.mood < 40 ? 1 : 0) + (c.loy < 35 ? 1 : 0);
  const order = []; const pool = S.crew.slice();
  while (pool.length) { const c = wpick(pool, weights); order.push(c); pool.splice(pool.indexOf(c), 1); }
  for (const c of order) if (crewEvent(c, kind)) return true;
  return false;
}
function crewDawn() {
  for (const c of S.crew.slice()) {
    if (c.secret && c.secret.k === 'bitten' && !c.secretFired && !c.bite && S.day - c.joined >= (c.secret.after || 3)) {
      c.secretFired = true; c.bite = { left: ri(2, 4), hidden: true };
    }
    if (c.dying && S.day >= c.dying) {
      push(() => { killC(c, 'bleed'); say(`${c.name} does not wake. Their face is peaceful in the grey light, like someone who finally put something heavy down. You bury them as well as you can.`, null, { mind: -6 }, 'Gone Quietly'); });
    }
    if (c.secret && c.secret.k === 'thief' && !c.secret.known && chance(0.22) && S.res.food > 1) {
      const t = ri(1, 3); addRes('food', -t); if (S.res.scrap > 0 && chance(0.4)) addRes('scrap', -1);
      c.stole = (c.stole || 0) + 1;
    }
  }
  if (S.crew.length && chance(0.28)) crewEventTick('dawn');
}

/* ---------- biting, turning, mercy ---------- */
function bitePrompt(c) {
  const ch = [];
  ch.push({ t: 'Stay with them', sub: 'let them choose their end', do: () => { c.bite.known = true; c.bite.hidden = false; loyC(c, 15); say(`You promise ${c.name} that they will not be alone. The others hear it too. You hope you can keep that promise.`, null, { mind: -4 }, c.name); } });
  ch.push({ t: 'Do it now, gently', sub: 'mercy', cls: 'dark', do: () => { S.n.mercy++; killC(c, 'putdown'); mind(-8); say(`You do it quickly, and as kindly as such a thing can be done. ${c.name} thanks you with their eyes. You will be a long time forgetting.`, null, null, 'Mercy'); } });
  if (S.res.meds >= 1 && c.bite && c.bite.left > 1) ch.push({ t: 'Try to cut it out', sub: `1 meds · Wits ${odds('wits', 10, { bonus: perk('medic') ? 3 : 0 })}%`, cost: { meds: 1 }, chk: ['wits', 10], o: { bonus: perk('medic') ? 3 : 0 }, ok: () => { c.bite = null; c.hp = Math.max(8, c.hp - 40); say(`It is the worst hour of your life, and the best outcome you could have hoped for. ${c.name} is alive, maimed, and clean. You are not sure whether they will forgive you.`, null, { mind: -8 }, 'It Worked'); }, no: () => { c.hp = Math.max(6, c.hp - 30); say(`It is too late. The knife only makes it worse. ${c.name} is still bitten, now in pain, now afraid.`, null, { mind: -8 }, 'Too Late'); } });
  ch.push({ t: 'Ask them to leave', sub: 'protect the others', cls: 'dark', do: () => { S.crew = S.crew.filter(x => x !== c); S.n.cruel++; moodAll(-10); say(`${c.name} goes without a protest, hands open, shoulders low. You watch until they are a small shape against the sky. Then you do not watch any more.`, null, { mind: -8 }, 'Gone'); } });
  return ch;
}
function turnCrew(c) {
  if (!S.crew.includes(c)) return;
  if (c.bite && c.bite.immune || c.immune) {
    c.bite = null; c.immune = true; c.secret = c.secret || { k: 'immune' }; c.secret.known = true; S.flags.immuneCrew = c.id;
    moodC(c, 25); loyC(c, 20);
    return say(`${c.name} was supposed to turn today. You sat with them through the worst of the fever, sure of what the morning would bring. The morning brought a dry, ordinary cough, and a person asking for water. They are bitten. They are not changing. Nobody can explain it. Nobody will forget it.`, null, { mind: 10 }, 'Not Turned');
  }
  if (c.bite && !c.bite.hidden) {
    return scene(`${c.name} is going. The fever has taken the last of the colour from their face, and their eyes are somewhere else. "It's time," they say, very quietly. "Please. Before I'm not me."`, [
      { t: 'Do it yourself', sub: 'mercy', do: () => { S.n.mercy++; killC(c, 'putdown'); mind(-8); say(`You hold their hand until the last second, then you do the thing you promised. It is silent after. It is a long, long silence.`, null, null, 'Mercy'); } },
      { t: 'Let them walk away', sub: 'they leave to turn alone', do: () => { S.crew = S.crew.filter(x => x !== c); S.n.mercy++; moodAll(-6); say(`${c.name} stands, shoulders square, and walks into the trees. They do not look back. You stay at the edge of the camp until the dark has them.`, null, { mind: -6 }, 'Departure'); } }
    ], c.name);
  }
  const victims = S.crew.filter(x => x !== c);
  scene(`A sound in the dark that is not a sound a person makes. ${c.name} is up and standing over a sleeping shape, and the fever you thought was only a fever has finished its work. They turn toward you.`, [
    { t: 'Fight them off', sub: `Brawn · ${odds('brawn', 8, { melee: true })}%`, chk: ['brawn', 8], o: { melee: true }, ok: () => { S.n.kills++; killC(c, 'turn'); mind(-10); say(`You do it with whatever is in your hands, and you will never know exactly what. ${c.name} stops being a threat, and goes on being the person you knew.`, null, null, 'Put Down'); }, no: () => { const v = victims.length && chance(0.5) ? pick(victims) : 'me'; killC(c, 'turn', true); if (v === 'me') { woundVictim('me', ri(14, 24), 'betray', 0.35); if (S.over) return; say(`It takes everything, and you survive with scars. When it is done, ${c.name} is dead, and so is something in you.`, null, { mind: -12 }, 'Survived'); } else { killC(v, 'turn'); say(`By the time you get to it, ${v.name} has been hurt past saving. ${c.name} is dead. So is ${v.name}.`, null, { mind: -14 }, 'Too Late'); } } },
    { t: 'Run', sub: `Nerve · ${odds('nerve', 7)}%`, chk: ['nerve', 7], ok: () => { killC(c, 'turn', true); say('You get the others up and out. By dawn the thing that was your companion is a shape in a doorway, far behind. You do not speak of it.', null, { mind: -10, food: -1 }, 'Fled'); }, no: () => { const v = victims.length ? pick(victims) : null; if (v) { killC(v, 'turn'); } killC(c, 'turn', true); say(`It is chaos in the dark. When it is over, ${v ? v.name + ' is gone, and ' : ''}${c.name} is nowhere you can see.`, null, { mind: -12 }, 'Chaos'); } }
  ], 'It Turned');
}

/* ---------- secrets ---------- */
function secretScene(c, voluntary) {
  const k = c.secret.k; c.secret.known = true;
  const intro = voluntary ? `${c.name} asks to talk, away from the others.` : `You catch ${c.name} at the edge of something they have been hiding.`;
  switch (k) {
    case 'bitten':
      c.secret.known = true; c.bite = c.bite || { left: ri(2, 4), hidden: false }; c.bite.hidden = false; c.bite.known = true;
      return scene(`${intro} "I was bitten, back at the checkpoint. I've been waiting for it to go away." They roll up a sleeve. The mark is old, and ringed in grey.`, bitePrompt(c), 'The Bite');
    case 'thief':
      return scene(`${intro} "I took from the supplies. Not a lot. I was afraid there wouldn't be enough for me." They set a handful of cans and a few rounds on the ground between you.`, [
        { t: 'Forgive them', sub: 'trust returns', do: () => { loyC(c, 12); c.secret.k = 'forgiven'; say('You take the cans back, say nothing of it to the others, and you mean it. They will not forget.', null, { food: 2 }, c.name); } },
        { t: 'Punish them', sub: 'a lesson', cls: 'dark', do: () => { loyC(c, -15); c.secret.k = 'forgiven'; moodC(c, -15); S.crew.filter(x => x !== c).forEach(x => loyC(x, 3)); say('They take the punishment without protest. The others learn that you are not soft.', null, { food: 2 }, c.name); } },
        { t: 'Send them away', cls: 'dark', do: () => { S.crew = S.crew.filter(x => x !== c); S.n.cruel++; say('They go. They look at you once, then at the ground. You are down a pair of hands, and a lie.', null, { food: 2 }, c.name); } }
      ], 'Caught');
    case 'raider':
      S.flags.raiderPast = true;
      return scene(`${intro} "I used to ride with the Knives. They find people like us and strip them. I got out. They know I did." They look at the horizon. "They're going to come for me."`, [
        { t: 'Keep them with you', sub: 'loyalty, risk', do: () => { loyC(c, 15); S.flags.raiderHeat = true; say('You say they are one of yours now. They cry, quietly, once. You also now share an enemy.', null, null, c.name); } },
        { t: 'Make them leave', cls: 'dark', do: () => { S.crew = S.crew.filter(x => x !== c); S.n.cruel++; say('They nod, and they go. You do not feel better.', null, null, c.name); } }
      ], 'The Knives');
    case 'kin':
      return scene(`${intro} "I haven't told you. My ${c.secret.who} was in ${pick(PL_A)} ${pick(PL_B.town)} when it happened. I think they might be alive. I know it's the wrong direction." They are not looking at you.`, [
        { t: 'Make the detour', sub: 'costs a day of travel', do: () => kinDetour(c) },
        { t: 'We cannot afford it', do: () => { loyC(c, -15); moodC(c, -15); say('They nod. They do not argue. They do not say much of anything for the next few days.', null, null, c.name); } },
        { t: 'Promise: later', do: () => { loyC(c, 4); c.promise = true; say('You promise. You mean it, or want to. They hold you to it with their eyes.', null, null, c.name); } }
      ], 'A Detour');
    case 'killer':
      return scene(`${intro} "The first week. A man trapped in a car. He was still alive. He'd been bitten. He begged me to do it. I did. I never told anyone, because I wasn't sure it was mercy." They stare at their hands.`, [
        { t: 'Absolve them', do: () => { loyC(c, 12); moodC(c, 15); say('"You did what he asked," you tell them. "You did what I would hope someone did for me." They cry, and you stay.', null, null, c.name); } },
        { t: 'Say nothing', do: () => { loyC(c, 2); say('You listen. That is all you can give them. Somehow it is enough.', null, null, c.name); } },
        { t: 'Condemn them', cls: 'dark', do: () => { loyC(c, -18); moodC(c, -20); say('"It was not your call." You are right. You are also not kind.', null, null, c.name); } }
      ], 'Confession');
    case 'immune':
      c.immune = true; S.flags.immuneCrew = c.id;
      return scene(`${intro} "I was bitten, eight weeks ago. I'm not going to turn. I don't know why. I've been afraid to tell anyone because I thought they'd cut me up to find out." They show you the scar. It is real.`, [
        { t: 'Promise to protect them', do: () => { loyC(c, 20); S.flags.immuneKept = true; say('You swear. In a world with nothing left to promise, a promise is an enormous thing.', null, { mind: 6 }, c.name); } },
        { t: 'Tell no one', do: () => { loyC(c, 8); say('It stays between the two of you. It sits in your chest like a coal.', null, null, c.name); } }
      ], 'Not Turned');
    case 'dying':
      c.dying = S.day + ri(7, 14);
      return scene(`${intro} "I'm sick. I've been sick since before all this. I have a few weeks, maybe less." A small, steady smile. "I'd like to see something good before I go. Do you think we can manage that?"`, [
        { t: 'We will find something', do: () => { loyC(c, 18); S.flags.promisedDying = c.id; say('You say it with more certainty than you feel. They take your hand, briefly. "Thank you."', null, { mind: 3 }, c.name); } },
        { t: 'Give them your meds', sub: '1 meds', cost: { meds: 1 }, do: () => { loyC(c, 12); c.dying += 3; say('It will not cure anything. It will buy a few more evenings.', null, null, c.name); } }
      ], 'Borrowed Time');
    case 'deserter':
      S.flags.milRoute = true;
      return scene(`${intro} "I was at the checkpoint on the bridge. I left my post. Everyone else died. I've told people I was a medic." They look at you. "I know a way through the military lines. I've been afraid to use it."`, [
        { t: 'Use it', sub: 'safer going, more heat later', do: () => { S.progress += 6; S.miles += 6; loyC(c, 10); say('A drainage culvert, a locked gate they have a key to, a sentry post empty for weeks. You cover distance that should have cost you a day.', null, null, c.name); } },
        { t: 'Forgive and move on', do: () => { loyC(c, 10); say('You do not make them say it twice.', null, null, c.name); } }
      ], 'Deserter');
    case 'codes':
      S.flags.codesKnown = true; S.clue += 2;
      return scene(`${intro} "I was working comms in the first week. I heard the real plan, and the other one." They tell you what they know, in a voice meant for confession.`, [
        { t: 'Listen closely', do: () => { loyC(c, 8); mind(3); say('What they tell you changes what you think you are walking toward. You thank them, and mean it.', null, null, c.name); } }
      ], 'Inside Knowledge');
  }
  say('They have nothing to say. You have nothing to ask.', null, null, c.name);
}
function kinDetour(c) {
  dayRun(() => {
    const r = rnd();
    if (r < 0.35) {
      const rel = c.secret.who;
      const n = makeCrew({ loy: 80, noSecret: true });
      const added = addCrew(n);
      loyC(c, 25); moodC(c, 30);
      say(`The house is dim and watchful, and when ${c.name} says the name, a person steps out of the closet. They hold each other for a long time. The ${rel}, ${n.name}, is thin and haunted and alive${added ? ', and joins you' : ''}.`, null, { mind: 8 }, 'Alive');
    } else if (r < 0.75) {
      loyC(c, 12); moodC(c, -28);
      say(`The house is empty, and it is the kind of empty that tells a story. There is a note on the kitchen table, dated the second week. ${c.name} reads it twice, then sits on the floor. You sit with them. You do not say anything.`, null, { mind: -5 }, 'Too Late');
    } else {
      loyC(c, 6); moodC(c, -35);
      scene(`${c.name}'s ${c.secret.who} is in the back bedroom, in a chair, facing the window. They turn when the door creaks. ${c.name} makes a sound you will not forget.`, [
        { t: 'Do it for them', sub: 'mercy', do: () => { S.n.mercy++; mind(-6); loyC(c, 20); say('You step past them and finish it, as gently as you know how. ' + c.name + ' does not thank you. ' + c.name + ' holds your arm.', null, null, c.name); } },
        { t: 'Let them do it', do: () => { loyC(c, 6); say(`${c.name} asks for a minute alone. You wait on the porch. The sound that follows is small.`, null, { mind: -4 }, c.name); } }
      ], 'Still There');
    }
  });
}

/* ---------- crew events ---------- */
CREWEV.push(
  { id: 'confess', k: ['talk', 'night'], w: 3, when: c => c.secret && !c.secret.known && c.loy >= 62 && c.secret.k !== 'bitten', run: c => secretScene(c, true) },
  { id: 'catch', k: ['talk'], w: 1.5, when: c => c.secret && !c.secret.known && c.loy < 62 && c.secret.k !== 'immune', run: c => secretScene(c, false) },
  { id: 'bitenotice', k: ['night', 'day', 'dawn'], w: 3, when: c => c.bite && c.bite.hidden, run: c => {
    scene(`${c.name} has been avoiding the fire. Tonight, a smell comes off them that you know: sour sweat, and underneath it, the sweetness. ${c.name} sits very still, jaw clenched, sleeve pulled low.`, [
      { t: 'Confront them gently', do: () => { c.bite.hidden = false; c.bite.known = true; c.secret && (c.secret.known = true); say(`"I was going to tell you," ${c.name} whispers. Their voice breaks. You sit with them until they can show you.`, () => scene('What now?', bitePrompt(c), c.name), null, c.name); } },
      { t: 'Check the wound', sub: `Wits · ${odds('wits', 7)}%`, chk: ['wits', 7], ok: () => { c.bite.hidden = false; c.bite.known = true; scene(`You check without asking. The mark is days old, ringed in grey. ${c.name} stops fighting you.`, bitePrompt(c), 'Found'); }, no: () => say('Nothing you can see. Their eyes tell you more than the arm does.', null, { mind: -3 }, c.name) },
      { t: 'Look away', do: () => { moodC(c, 6); say('You look away. You will regret it, or you will not. Tonight, you sleep with one eye open.', null, { mind: -4 }, c.name); } }
    ], 'Something Wrong');
  } },
  { id: 'conflict', k: ['night', 'day'], w: 2.5, when: c => S.crew.length >= 2 && (c.mood < 55 || c.traits.includes('paranoid') || c.traits.includes('proud') || c.traits.includes('bitter')), run: c => {
    const o = pick(S.crew.filter(x => x !== c));
    const topic = pick([`who should carry the heavier pack`, `whether ${pick(['the old route', 'the new route', 'the river road'])} is safer`, `whose turn it is to stand watch`, `whether to share the last of the ${pick(['coffee', 'chocolate', 'whiskey'])}`, `what happened back at the last place`]);
    scene(`${c.name} and ${o.name} are arguing in whispers that are not whispers, over ${topic}. It is going from tense to something worse.`, [
      { t: `Back ${c.name}`, do: () => { loyC(c, 8); loyC(o, -10); moodC(o, -10); say(`${o.name} says nothing, but it will be remembered.`, null, null, 'Taking Sides'); } },
      { t: `Back ${o.name}`, do: () => { loyC(o, 8); loyC(c, -10); moodC(c, -10); say(`${c.name} says nothing, but it will be remembered.`, null, null, 'Taking Sides'); } },
      { t: 'Calm them both', sub: `Charm · ${odds('charm', 8)}%`, chk: ['charm', 8], ok: () => { loyC(c, 4); loyC(o, 4); moodC(c, 6); moodC(o, 6); say('You make them both laugh, which is the only trick that works. By dawn it is a story they tell on each other.', null, null, 'Peace'); }, no: () => { loyC(c, -5); loyC(o, -5); heatUp(8); say('It escalates into something louder than you wanted. The dark takes notice.', null, null, 'Shouting'); } },
      { t: 'Let them sort it out', do: () => { if (chance(0.4)) { hurtC(c, 8, 'bleed'); say('It turns into a scuffle. Nobody is seriously hurt, but nobody is pretending any more.', null, null, 'Scuffle'); loyAll(-3); } else say('They run out of breath before they run out of grievance. It is not resolved. It is just quiet.', null, null, 'Quiet'); } }
    ], 'Trouble');
  } },
  { id: 'grief', k: ['talk', 'night'], w: 3, when: c => S.fallen.length && S.day - S.fallen[S.fallen.length - 1].day <= 4 && c.mood < 55 && !isDog(c), run: c => {
    const lost = S.fallen[S.fallen.length - 1];
    scene(`${c.name} has been silent since ${lost.name}. Tonight they sit apart, holding a small thing that was ${lost.name}'s. They do not seem to be there.`, [
      { t: 'Sit with them', sub: `Charm · ${odds('charm', 6)}%`, chk: ['charm', 6], ok: () => { moodC(c, 22); loyC(c, 10); say('You sit. You do not say anything clever. After a long time, they lean against you. After a longer time, they sleep.', null, { mind: 2 }, c.name); }, no: () => { moodC(c, 6); say('You say something wrong, and they flinch. But you stay, and staying counts.', null, null, c.name); } },
      { t: 'We have to keep moving', do: () => { moodC(c, -8); loyC(c, -4); say('You are right. They nod. You are also, slightly, a stranger.', null, null, c.name); } },
      { t: 'Share a memory of them', do: () => { moodC(c, 14); loyC(c, 6); say(`You tell a story about ${lost.name}. It is a small one. ${c.name} laughs, once, and then cries.`, null, { mind: -1 }, c.name); } }
    ], 'Grief');
  } },
  { id: 'hero', k: ['day', 'night'], w: 1.5, when: c => c.traits.includes('brave') && !isDog(c) && c.age !== 'child' && c.hp > 40, run: c => {
    scene(`${c.name} volunteers before you can ask: there is a place a little way off that might have supplies, and they will check it. "Back in an hour," they say. "If I'm not, don't come."`, [
      { t: 'Let them go', do: () => { if (chance(0.62)) { loyC(c, 10); say(`${c.name} returns in an hour, flushed, with their pockets full and a story they are too tired to tell.`, null, { [pick(['food', 'water', 'ammo', 'scrap', 'meds'])]: ri(2, 4) }, c.name); } else { hurtC(c, ri(15, 35), 'horde'); say(`${c.name} returns in three hours, limping, empty-handed, and furious with themselves.`, null, { mind: -3 }, c.name); } } },
      { t: 'No, it is not worth it', do: () => { moodC(c, -6); say('They shrug it off, but it chafes.', null, null, c.name); } }
    ], c.name);
  } },
  { id: 'coward', k: ['night'], w: 1.5, when: c => c.traits.includes('timid') && !isDog(c), run: c => {
    scene(`In the small hours ${c.name} wakes everyone with a sound that is somewhere between a gasp and a cry. They are sitting up, drenched, staring at the dark. "I heard something," they whisper. "Outside."`, [
      { t: 'Check it out', sub: `Stealth · ${odds('stealth', 7)}%`, chk: ['stealth', 7], ok: () => { loyC(c, 6); say('You sweep the perimeter on your toes. Nothing. A loose shutter, banging in a draft. You tell them so, and they thank you with a shaky laugh.', null, null, c.name); }, no: () => { heatUp(10); say('Nothing, but you stumble loudly. You are probably the loudest thing within a mile now.', null, null, c.name); } },
      { t: 'Hold them until they settle', do: () => { loyC(c, 8); moodC(c, 10); mind(-2); say('You do not sleep much after. They do.', null, null, c.name); } }
    ], 'Night Terror');
  } },
  { id: 'steal', k: ['dawn'], w: 2, when: c => c.traits.includes('greedy') && c.loy < 55 && S.res.food >= 2 && c.age !== 'child', run: c => {
    scene(`The count is off. Two food short, and ${c.name} will not meet your eye over breakfast.`, [
      { t: 'Confront them', sub: `Charm · ${odds('charm', 8)}%`, chk: ['charm', 8], ok: () => { loyC(c, 4); say(`${c.name} breaks. "I was scared," they say. They hand it back, a little at a time, in a small and mortifying parade.`, null, { food: 2 }, c.name); }, no: () => { loyC(c, -12); moodC(c, -10); say(`${c.name} denies everything with a conviction that is almost convincing. The food is not seen again. Neither is their trust.`, null, { food: -2 }, c.name); } },
      { t: 'Let it go', do: () => { say('You let it pass. They know you know.', null, { food: -2 }, c.name); } }
    ], 'Short');
  } },
  { id: 'mutiny', k: ['dawn'], w: 4, when: c => c.loy < 28 && c.mood < 40 && !isDog(c) && c.age !== 'child', run: c => {
    scene(`${c.name} is waiting for you at dawn with their pack already on. "I'm done," they say. "I'm taking my share and going."`, [
      { t: 'Let them go', do: () => { const t = { food: Math.min(S.res.food, 2), water: Math.min(S.res.water, 2) }; S.crew = S.crew.filter(x => x !== c); say('You split the supplies. They leave. It could have gone so much worse.', null, { food: -t.food, water: -t.water }, c.name); } },
      { t: 'Talk them down', sub: `Charm · ${odds('charm', 9)}%`, chk: ['charm', 9], ok: () => { loyC(c, 20); moodC(c, 20); say('You say the right things, and, more importantly, you say them quietly. They put the pack down.', null, null, c.name); }, no: () => { S.crew = S.crew.filter(x => x !== c); S.n.betrayed++; say(`${c.name} spits, and takes more than their share on the way out. By the time you can react, they are gone.`, null, { food: -3, ammo: -ri(0, 2) }, c.name); } },
      { t: 'Do not let them leave', cls: 'dark', do: () => { loyAll(-10); c.loy = Math.max(10, c.loy - 20); S.n.cruel++; say('You put your hand on the pack and do not let go. Everyone watches. They stay. Nobody forgets how.', null, null, c.name); } }
    ], 'Mutiny');
  } },
  { id: 'betray', k: ['night'], w: 1.4, when: c => c.loy < 14 && c.mood < 35 && !isDog(c) && c.age !== 'child' && S.crew.length >= 1 && S.day > 5, run: c => {
    scene(`You wake to a hand over your pack, and a knife that is not yours. ${c.name} does not say anything. Their face says all of it.`, [
      { t: 'Grab the knife', sub: `Brawn · ${odds('brawn', 8)}%`, chk: ['brawn', 8], ok: () => { S.crew = S.crew.filter(x => x !== c); S.n.betrayed++; say(`There is a scuffle in the dark. ${c.name} bolts into the night with a share of the food and none of the dignity. You will not see them again.`, null, { food: -2, hp: -6 }, 'Betrayal'); }, no: () => { S.n.betrayed++; woundVictim('me', ri(14, 28), 'betray', 0); if (!S.over) { S.crew = S.crew.filter(x => x !== c); say(`The blade finds you before the grip does. By the time the others stir, ${c.name} is gone, along with half your supplies.`, null, { food: -3, ammo: -2, mind: -8 }, 'Betrayal'); } } },
      { t: 'Play dead', sub: `Stealth · ${odds('stealth', 7)}%`, chk: ['stealth', 7], ok: () => { S.crew = S.crew.filter(x => x !== c); say(`You lie still. ${c.name} takes what they came for and goes. You get up when it is safe, shaking, intact, and cheated.`, null, { food: -2 }, 'Betrayal'); }, no: () => { woundVictim('me', ri(18, 32), 'betray', 0); if (!S.over) say(`They were not fooled.`, null, { food: -2, mind: -8 }, 'Betrayal'); } }
    ], 'Knife in the Dark');
  } },
  { id: 'faith', k: ['night', 'talk'], w: 1.4, when: c => c.traits.includes('devout') || c.perk === 'faith', run: c => {
    scene(`${c.name} asks the others if they would like to pray. Some do. Some do not. All of you sit in the same circle, in the same cold.`, [
      { t: 'Join them', do: () => { mind(6); moodAll(5); say('You do not believe. You sit anyway. Somewhere in the quiet, something steadies.', null, null, c.name); } },
      { t: 'Sit apart', do: () => { say('You keep watch from the door. It is a kind of prayer too.', null, null, c.name); } }
    ], 'Evening Prayer');
  } },
  { id: 'wry', k: ['night', 'talk'], w: 1.5, when: c => c.traits.includes('wry') && !isDog(c), run: c => {
    moodAll(6); mind(3);
    say(`${c.name} does their impression of a very specific, very dead local news anchor: "Good evening. Our top story: still dead. In weather: more of it." Even the person who has not smiled in a week laughs.`, null, null, c.name);
  } },
  { id: 'child', k: ['night', 'talk'], w: 2.5, when: c => c.age === 'child', run: c => {
    scene(`${c.name} asks you in the dark, very quietly: "Are we going to be okay?"`, [
      { t: 'Tell the truth', sub: 'gently', do: () => { loyC(c, 8); mind(-1); say('"I do not know," you say. "But I will do everything I can." They are quiet for a long time. Then: "That is better than yes."', null, null, c.name); } },
      { t: 'Tell them yes', do: () => { moodC(c, 12); loyC(c, 4); mind(-3); say('"Yes," you say. You hope it is not the worst lie you will ever tell.', null, null, c.name); } },
      { t: 'Distract them', sub: `Charm · ${odds('charm', 6)}%`, chk: ['charm', 6], ok: () => { moodC(c, 14); loyC(c, 6); say('You make up a game, with rules, with a scoreboard. They fall asleep winning.', null, { mind: 3 }, c.name); }, no: () => { moodC(c, 4); say('It half-works. You both lie awake a while.', null, null, c.name); } }
    ], c.name);
  } },
  { id: 'dogfind', k: ['day'], w: 2, when: c => isDog(c), run: c => {
    say(`${c.name} stops, nose up, and then is off like a shot. They return with a plastic bag in their mouth. Inside: someone's old rations. You scratch their ears. They have earned a story.`, null, { food: ri(2, 3), mind: 4 }, c.name);
    loyC(c, 4);
  } },
  { id: 'dogwarn', k: ['night'], w: 2, when: c => isDog(c), run: c => {
    say(`${c.name} wakes you with a low whine, ears flat. You listen. Footsteps, many, shuffling past the building and on. Without them, you would have walked right out the door.`, null, { mind: 2 }, c.name);
  } },
  { id: 'bond', k: ['talk', 'night'], w: 1.8, when: c => c.loy >= 55 && !isDog(c) && c.age !== 'child', run: c => {
    const s = pick(Object.keys(c.sk).concat(['wits']));
    scene(`${c.name} offers to show you something they know, if you want to learn it. It is the kind of thing that makes a difference at the edge.`, [
      { t: 'Learn it', do: () => { S.xp[s] = (S.xp[s] || 0) + 4; levelCheck(s); loyC(c, 6); say(`${c.name} spends an hour teaching you. You are better for it. They are warmer, too.`, null, null, c.name); } },
      { t: 'Teach them something instead', do: () => { c.sk[s] = Math.min(3, (c.sk[s] || 0) + (chance(0.5) ? 1 : 0)); loyC(c, 8); say(`You show ${c.name} what you know. They pick it up quickly.`, null, null, c.name); } }
    ], c.name);
  } },
  { id: 'couple', k: ['talk', 'night'], w: 1.0, when: c => !S.flags.couple && S.crew.filter(x => !isDog(x) && x.age !== 'child' && x.age !== 'elder').length >= 2 && c.age !== 'child' && !isDog(c), run: c => {
    const o = pick(S.crew.filter(x => x !== c && !isDog(x) && x.age !== 'child'));
    if (!o) return genericTalk(c);
    S.flags.couple = [c.id, o.id];
    moodAll(5);
    say(`You have been noticing it for days, the glances, the shared bedroll, the way ${c.name} and ${o.name} always take watch together. Tonight, there is no hiding it. Nobody says anything, and everybody smiles at the fire.`, null, { mind: 3 }, 'Something Good');
  } },
  { id: 'gift', k: ['talk'], w: 1.0, when: c => c.loy >= 75 && !isDog(c), run: c => {
    loyC(c, 4);
    say(`${c.name} presses something into your palm: a tarnished button, a family photograph, a pocketknife. "For luck," they say. "Or so you've got something of mine."`, null, { mind: 5 }, c.name);
  } },
  { id: 'ask', k: ['talk'], w: 1.2, when: c => c.traits.includes('quiet') && c.loy >= 50 && !isDog(c), run: c => {
    scene(`${c.name} asks what you will do, after. After the road, the goal, all of it. It is the first question anyone has asked you in a while that was not about the next hour.`, [
      { t: 'Find somewhere to stay', do: () => { S.flags.peaceSeeker = true; loyC(c, 4); say('"Me too," they say, softly. "A table. Chairs. A door that locks from the inside." It is the nicest thing anyone has said in weeks.', null, { mind: 3 }, c.name); } },
      { t: 'Keep moving', do: () => { loyC(c, 2); say('"Maybe that is its own kind of home," they say, after a while.', null, null, c.name); } },
      { t: 'I do not think about it', do: () => { say('They nod. They understand more than you said.', null, null, c.name); } }
    ], c.name);
  } },
  { id: 'doubt', k: ['night', 'talk'], w: 1.2, when: c => c.traits.includes('bitter') && !isDog(c), run: c => {
    scene(`${c.name} says, flat as a table: "We are not going to make it. You know that. All this walking, and for what?"`, [
      { t: 'Argue', sub: `Charm · ${odds('charm', 8)}%`, chk: ['charm', 8], ok: () => { moodC(c, 14); loyC(c, 8); say('You do not argue. You just remind them of one specific thing they did that mattered. They are quiet. Then, "Fine."', null, null, c.name); }, no: () => { moodC(c, -6); say('You push. They push back. It does not move anywhere.', null, null, c.name); } },
      { t: 'Agree, a little', do: () => { moodC(c, 6); mind(-3); say('"Maybe not," you say. "But I would rather not make it with you than not make it alone." It is the right answer, to the right person.', null, null, c.name); } }
    ], c.name);
  } }
);

;
'use strict';
