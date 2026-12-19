/* ===== DEAD RECKONING — goals: destinations, clues, finales ===== */

/* ---------- shared helpers (prefix gl) ---------- */
const glLeft = () => Math.max(0, Math.round(S.total - S.progress));
const glPeople = () => S.crew.filter(c => !isDog(c));
const glImmuneCrew = () => S.crew.find(c => c.id === S.flags.immuneCrew) || S.crew.find(c => c.immune) || null;
const glKid = () => S.crew.find(c => c.age === 'child') || S.crew.find(c => c.age === 'teen') || null;
const glBonus = () => (S.goal && S.goal.know >= 2 ? 1 : 0);
function glCk(t, stat, dc, ok, no, o, extra) {
  return Object.assign({ t, sub: `${SN[stat]} · ${odds(stat, dc, o)}%`, chk: [stat, dc], o: o || {}, ok, no }, extra || {});
}
function glDrift(text, head) {
  say(text, () => { S.goal = { id: 'drifter' }; S.total = 9999; S.flags.finaleDone = true; hub(); }, null, head || 'Onward');
}
function glSettle(ch, sub) {
  if (typeof SETTLE.start === 'function') {
    ch.push({ t: 'Settle here', sub: sub || 'stop running; make something of this place', cls: 'special', do: () => SETTLE.start({ at: S.progress, h: pick(HAVENS), name: S.goal.place }) });
  }
  return ch;
}
function glHazard(cont, size) {
  G.queue = [cont];
  zedScene(pick(['shambler', 'shambler', 'crawler', 'runner']), size || ri(1, 2), {});
}
function glLoseCrew(n, cause) {
  const out = [];
  for (let i = 0; i < n && S.crew.length; i++) { const c = pick(S.crew); killC(c, cause || 'ambush', true); out.push(c.name); }
  return out;
}
function glLeaveBehind(list) {
  S.crew = S.crew.filter(c => !list.includes(c));
  S.n.betrayed++; moodAll(-8); mind(-6);
}

/* Clue machinery: kinds = [{id, r:bool(radio), t:{truth:text}}] */
function glClue(fromRadio, kinds, head) {
  const g = S.goal; g.seenK = g.seenK || [];
  let pool = kinds.filter(k => fromRadio || !k.r);
  const fresh = pool.filter(k => !g.seenK.includes(k.id));
  if (fresh.length) pool = fresh;
  if (fromRadio) { const rr = pool.filter(k => k.r); if (rr.length && chance(0.75)) pool = rr; }
  const k = pick(pool);
  g.seenK.push(k.id);
  let key = g.truth, honest = true;
  if (!k.t[key] || chance(0.22)) {
    const others = Object.keys(k.t).filter(x => x !== g.truth);
    if (others.length) { key = pick(others); honest = false; } else key = Object.keys(k.t)[0];
  }
  g.know = (g.know || 0) + (honest ? 1 : -1);
  say(k.t[key], null, null, head || (k.r ? 'The Dial' : 'Word on the Road'));
}

/* ======================================================================
   EVACUATION
   ====================================================================== */
GOALS.evac = {
  n: 'The Evacuation', w: 3,
  setup() {
    const g = S.goal;
    S.total = ri(130, 190);
    g.endRegion = 'coast'; g.place = placeName('port');
    g.truth = wpick([['real', 3], ['late', 2.5], ['trap', 2], ['quarantine', 2.5]], x => x[1])[0];
    g.know = 0; g.seats = ri(2, 5); g.ship = pick(['Marguerite', 'Halcyon', 'Tern', 'Calypso', 'Bellwether']);
  },
  pitch() {
    const g = S.goal;
    return `The last broadcast you trusted said that a ship is taking people off the coast at ${g.place}. Seats are limited, it said, and it said it twice. It is about ${S.total} miles away, and every one of them is a bet that the voice was telling the truth. You have nothing else to bet.`;
  },
  hud() { return `${S.goal.place} · ${glLeft()} mi`; },
  clue(fr) {
    const P = S.goal.place;
    glClue(fr, [
      { id: 'radio', r: true, t: {
        real: `Through the static, a recorded man reads a sailing list: "Vessel boarding Thursdays and Saturdays. Civilians processed at Pier Four. Bring identification. No weapons past the gate." He repeats it. It is a calm, procedural voice, and you trust it more than you should.`,
        late: `A woman's voice, hoarse, comes and goes in the signal: "...last ship left on the ninth. If you can hear this, do not come to the harbor. There is nothing—" The rest is static. You cannot tell whether the message is old, or whether the woman is.`,
        trap: `The ${P} broadcast again, the same words and the same pauses. It offers "hot food, a bed, and no questions", which is an odd promise for a military evacuation. The voice is friendlier than it has any right to be.`,
        quarantine: `A flat military voice: "Arrivals will be received at the Processing Annex. All persons will be screened and housed pending transport. Do not proceed to the pier." Pending transport. You turn the phrase over and it comes up meaning a fence.` } },
      { id: 'traveler', t: {
        real: `A man with a sunburnt neck and a boarding stub in his hat band says he came back inland for his sister. "Ferry's real. I watched it take on two hundred. They're strict about seats, that's all, and they're strict about bites."`,
        late: `A woman pushing a shopping cart of copper wire says she was at ${P} in the spring. "Pier's empty. The ship went out at night, lights off, weeks ago. Everybody who stayed behind is still there, one way or another."`,
        trap: `A boy with a split lip says his parents answered the broadcast. He did not. "A man at the gate took their names on a clipboard. I watched from a roof. I never saw the clipboard again, and I never saw them."`,
        quarantine: `A soldier out of uniform, off duty and not for long, says the camp outside ${P} is "safe" and "organised" and that nobody has ever left it. He says the last part as a boast, then hears himself.` } },
      { id: 'sign', t: {
        real: `On a bus shelter, a printed schedule: SAILINGS — WED / SAT — PRIORITY: CHILDREN, MEDICAL. Under it, in marker: "IT'S REAL. WE'RE GOING. — M. & THE BOYS." The ink is fresh.`,
        late: `A convoy of abandoned cars faces ${P}, then a longer line faces back the way it came. A spray-painted arrow: NOTHING THERE. TURN BACK. Under it someone has written LIARS. Under that, in another hand: NO.`,
        trap: `A hand-lettered billboard: ${P} — SAFE — FOOD — NO QUESTIONS. The paint is perfect. Every other sign on this road has faded to grey; this one was touched up this season. Roads that lead to safety do not need advertising.`,
        quarantine: `Orange tape, then chain-link, then a stencilled sign: QUARANTINE ZONE 4 AHEAD. AUTHORIZED PERSONNEL. FORCE IS PERMITTED. Fresh tyre tracks run through the gate in one direction only.` } },
      { id: 'courier', t: {
        real: `A dying courier on a motorbike, in a port-authority vest, presses a folded manifest into your hand. "Tell them seats are by lottery. Tell them not to rush the gate." He does not say who they are, and he does not say anything after that.`,
        late: `In the glove box of a ditched sedan, a sailing receipt for two adults and a child, stamped PAID, dated six weeks ago. The car is fifty miles from ${P}. The people never made the ship. The ship, you start to suspect, made no difference.`,
        trap: `Three people at a roadside fire answered the broadcast and came back. One has no shoes and will not say why. The other two say only: "Don't go in by the front gate." They don't explain, and you don't push.`,
        quarantine: `A gaunt family at the roadside shows you numbered armbands: WARD C. "They let us out for the day to look for family," the mother says. "They count us back in at dusk. We always go back." She does not say why.` } },
      { id: 'trucker', t: {
        real: `At a gas station, a trucker unfolds a map with a harbor circled in red. "Ship's called the ${S.goal.ship}. Big grey thing, flag flying. I helped load her. Don't let anyone tell you different."`,
        late: `You find a harbor tide chart zip-tied to a fence, the name of a ship crossed out in a dozen pens, and under it a date and one word: LEFT. Under that: "Radio guy says it's still broadcasting. The radio is a machine on a timer."`,
        trap: `Two road-worn men offer to walk you to ${P} and share their water. They know too much about the gate and not enough about the ship. One keeps looking at your pack and then at your face.`,
        quarantine: `A loudspeaker, miles off, carries a repeated instruction across the fields: "Remain calm. Remain in line. Remain." The last word follows you down the road for a long time.` } }
    ]);
  },
  finale() {
    G.queue = [];
    const g = S.goal;
    scene(`The coast opens ahead of you: gulls, rust, the huge flat light of water. ${g.place} is a spread of cranes and warehouses along a long grey harbor. Whatever the voice meant, it meant it for this place, and you are finally here.`, [
      glCk('Scout the approach first', 'wits', 8, () => { g.scouted = true; say({
        real: 'A crowd on a long pier. A grey ship, tall as a building. Uniformed people with clipboards. It looks, impossibly, like what the radio said.',
        late: 'No crowd. No ship. A single gull on a crane arm, and the long pier running out to nothing at all.',
        trap: 'Rifle barrels on the warehouse roofs, almost hidden behind the parapet. A boat at the pier that has not moved since the tide went out: rust, no wake, no crew. The people being led inside carry their own bags in.',
        quarantine: 'A double-height fence with razor wire runs along the quay. Behind it, rows of tents, numbered armbands, a loudspeaker. The ship is at the far end of the pier, and the pier is behind the fence.'
      }[g.truth], evGo, null, 'Scouting'); }, () => say('The glare off the water ruins your eyes, and the buildings tell you nothing. You will have to go and see.', evGo, null, 'Scouting'), { bonus: glBonus() }),
      { t: 'Walk straight in', sub: 'no time to waste', do: evGo }
    ], g.place);
  }
};
function evGo() {
  const t = S.goal.truth;
  return ({ real: evReal, late: evLate, trap: evTrap, quarantine: evQuar })[t]();
}
function evReal() {
  const g = S.goal;
  scene(`The ship is real. A grey hull rides against the long pier, and a line four hundred deep winds back along the wharf. Soldiers with blue armbands walk the line with clipboards. A loudspeaker repeats: "Seats are limited. Remain in line. Do not rush the gate."`, [
    { t: 'Take your place in line', sub: 'wait your turn', do: () => say('You wait. The line moves in small, tidal shuffles, and nobody pushes, because the soldiers have already shown what pushing costs. By dusk you are near the front.', evScreen, null, g.place) },
    glCk('Work the line for a better place', 'charm', 9, () => { g.pri = true; say('A tired corporal listens, glances at the crowd behind you, and writes a number on the back of your hand. "Priority," he says. "Don\'t make me regret it."', evScreen, null, 'Priority'); },
      () => say('The people behind you notice what you are doing, and for a moment the line turns on you. You apologise your way back to your place, a little further back than you began.', evScreen, { mind: -2 }, 'Shamed'), { bonus: glBonus() }),
    { t: 'Pay a deckhand for a better place', sub: '3 scrap', cost: { scrap: 3 }, do: () => { g.pri = true; say('A deckhand pockets the scrap without looking at it and moves you up the line.', evScreen, null, 'Priority'); } }
  ], g.place);
}
function evScreen() {
  const g = S.goal;
  if (!S.bite) return say('At the head of the line a medic with a penlight checks eyes, hands, necks. Nobody finds anything on you. They write a number on your wrist and wave the next person forward.', evSeats, null, 'Screening');
  if (S.immune && S.flags.immuneKnown) return say('The medic finds the bite and goes very still. Two doctors are called. They look at your eyes, your pulse, the mark, and then at each other. "Not turning," one says, as if reciting. "Whatever you are, you are not turning." They stamp your wrist with something red and look at you the way people look at a lifeboat.', evSeats, null, 'Screening');
  scene('The medic\'s penlight reaches your sleeve. Everything depends on the next three seconds, and the medic, who has had a very long day, is not looking at your face yet.', [
    glCk('Hide the bite', 'stealth', 10, () => say('You turn your arm like a card trick, and the light slides over the other wrist. A number on your hand. A nod. You do not breathe until you are past the table.', evSeats, null, 'Screening'), () => evRefused(), { bonus: glBonus() }),
    glCk('Talk the medic round', 'charm', 11, () => say('"Dog bite," you say, tired, a little offended. "Months ago." The medic looks at the wound, at your eyes, at the line behind you. A number on your hand.', evSeats, null, 'Screening'), () => evRefused(), { bonus: glBonus() }),
    { t: 'Confess', sub: 'tell the truth', do: evRefused }
  ], 'Screening');
}
function evRefused() {
  const g = S.goal, ppl = S.crew.slice();
  const ch = [];
  if (ppl.length) {
    const who = glKid() || ppl[0];
    ch.push({ t: `Put ${who.name} on the ship without you`, sub: 'stay behind', cls: 'special', do: () => say(`"Go," you tell ${who.name}. "Go on. I'll be right behind you." Both of you know the lie, and ${who.name} lets you tell it. The gangway takes them up. You stand at the fence until the ship is a smudge.`, () => endRun('e_seat'), null, 'The Gangway') });
  }
  ch.push(glCk('Slip past the gate in the dark', 'stealth', 11, () => say('You wait for the shift change, and then you do not wait at all. A shadow between two containers, a rope, a hatch nobody is watching. You are in.', evSeats, null, 'Stowaway'),
    () => { hurt(ri(14, 24), 'ambush'); if (S.over) return; say('A flashlight finds you in the gap between two containers. Soldiers are quick and not cruel; you have the bruises to prove both.', () => endRun('e_left_behind'), null, 'Caught'); }, { bonus: glBonus() }));
  ch.push({ t: 'Accept it', sub: 'walk back from the gate', do: () => say('"Sorry," the medic says, and means it. "Rules." The soldiers walk you back to the fence without touching you, which is a kindness, or a precaution. The ship leaves on the morning tide.', () => endRun('e_left_behind'), null, 'Refused') });
  scene('"I need you to step out of the line," the medic says. Nobody shouts. Two soldiers appear, one on each side, politely. The whole line is looking at the ground.', ch, 'Refused');
}
function evSeats() {
  if (S.over) return;
  const g = S.goal, party = 1 + S.crew.length, seats = g.seats + (g.pri ? 1 : 0) + (g.extra || 0);
  if (party <= seats) return evRun();
  const ex = party - seats;
  const ch = [];
  ch.push({ t: 'Buy a seat from the quartermaster', sub: '2 meds + 2 scrap', cost: { meds: 2, scrap: 2 }, do: () => { g.extra = (g.extra || 0) + 1; say('He takes the goods, writes something, and does not meet your eyes. One more name on the manifest. Somebody cheaper than you will have to pay for the empty bunk.', evSeats, null, 'The Manifest'); } });
  ch.push({ t: 'Choose who sails', sub: 'leave the least bonded', cls: 'dark', do: () => {
    const left = S.crew.slice().sort((a, b) => a.loy - b.loy).slice(0, ex);
    glLeaveBehind(left);
    say(`${listNames(left.map(c => c.name))} ${left.length > 1 ? 'are' : 'is'} told at the gate. Nobody argues, which is worse. ${left[0].name} looks at you once, and then at the water, and then walks off down the wharf with their bag on one shoulder.`, evRun, null, 'The List');
  } });
  const who = glKid() || S.crew[0];
  if (who) ch.push({ t: `Give your seat to ${who.name}`, sub: 'stay behind', cls: 'special', do: () => say(`You put your boarding stub in ${who.name}'s hand and close their fingers over it. "No," ${who.name} says. "No, you—" The soldiers have already got them by the elbows, kindly, firmly. You wave until you cannot tell which blur is them.`, () => endRun('e_seat'), null, 'The Gangway') });
  ch.push(glCk('Rush the gangway together', 'nerve', 11 + ex, () => { g.extra = ex; hurt(ri(4, 10), 'ambush'); if (S.over) return; say('You go all at once, shouting names, and it works because it is so stupid. Hands pull you up. A rifle butt grazes your ribs. A sailor shouts "Let them on, let them on, God damn it."', evRun, null, 'The Rush'); },
    () => { g.rushed = true; hurt(ri(12, 22), 'ambush'); if (S.over) return; say('They are waiting for it. You are thrown to the boards, and a boot settles on your wrist in a way that makes the point.', evSeats, null, 'Stopped'); },
    { bonus: glBonus() }, { dis: () => (g.rushed ? 'Already tried' : '') }));
  scene(`The quartermaster counts heads, and counts again. "${seats} places. You're ${party}." He shrugs, the way people shrug who have said this four hundred times today. ${ex === 1 ? 'One of you does not sail.' : ex + ' of you do not sail.'}`, ch, 'The Count');
}
function evRun() {
  if (S.over) return;
  const g = S.goal;
  scene('The horn sounds: last call. With it, from the road behind the crowd, comes a different sound. The dead have followed the noise of four hundred people to the water, and the line breaks like glass. The gangway is thirty yards away.', [
    glCk('Sprint for the gangway', 'nerve', 8, () => say('You run, and your crew runs with you. Hands, rope, the hollow boom of boards underfoot. Behind you someone is not as lucky, and you do not look to see who.', evSail, { mind: -3 }, 'Last Call'),
      () => { const v = pickVictim(); woundVictim(v, ri(10, 22), 'horde', 0.07); if (S.over) return; say(`${v === 'me' ? 'Something takes hold of your leg on the planks' : v.name + ' goes down on the planks'}, and the world goes loud and strange. You get to the rail anyway, because the alternative is not one you can use.`, evSail, { mind: -6 }, 'Last Call'); }, { bonus: glBonus() }),
    glCk('Hold the foot of the gangway', 'brawn', 9, () => { S.n.kills += 3; say('You stand at the foot of the gangway with whatever you have and give the others time. The sailors cut the lines around you; someone hauls you up by your belt as the plank swings.', evSail, { mind: -3 }, 'Rearguard'); },
      () => { const l = glLoseCrew(S.crew.length ? 1 : 0, 'horde'); hurt(ri(10, 20), 'horde'); if (S.over) return; say(`You hold, and then you do not. ${l.length ? l[0] + ' does not make the rail.' : 'You are dragged to the rail by a sailor you will never thank.'}`, evSail, { mind: -7 }, 'Rearguard'); }, { melee: true }),
    { t: 'Throw your food into the crowd', sub: '3 food · it draws them', cost: { food: 3 }, do: () => say('You swing the pack out over the wharf and let it go. The dead turn like sunflowers toward the noise of falling cans. For ten seconds the gangway is empty. You are the first ones across.', evSail, null, 'Bait') }
  ], 'Last Call');
}
function evSail() {
  if (S.over) return;
  const alone = S.crew.length === 0;
  say(alone ? 'The gangway lifts. The ship, enormous and patient, begins to turn its bulk away from the land. You count the faces at the rail, and none of them is one you know. You came here with people, and the people did not arrive.' : `The gangway lifts. The ship begins, very slowly, to turn away from the land. ${S.crew[0].name} finds your hand without looking, and the harbor swings open behind you like a door.`, () => { if (alone) endRun('e_ferry_alone'); else endRun('e_ferry'); }, null, 'Under Way');
}
function evLate() {
  const g = S.goal;
  if (g.shipSeen === undefined) g.shipSeen = chance(0.45);
  const ch = [];
  if (!g.searched) ch.push(glCk('Search the wharf offices', 'wits', 8, () => { g.searched = true; G.queue = [evLate]; say('A harbormaster\'s desk, a locked drawer, a tin of crackers and a hand-drawn ledger of the last week. You take the crackers and read the ledger. It ends mid-sentence, which tells you more than it says.', null, { food: 2, water: 1, scrap: 1 }, 'The Office'); },
    () => { g.searched = true; glHazard(evLate); }, { bonus: glBonus() }));
  ch.push({ t: 'Walk to the end of the pier', sub: 'see what is out there', do: () => (g.shipSeen ? evShip() : evRecorder()) });
  ch.push({ t: 'Turn back inland', sub: 'give up on the ship', do: () => glDrift('You stand with your back to the water and make yourself turn. There is nothing here that wants you. The voice was real once; that is all you will ever know about it.', 'Inland') });
  glSettle(ch, 'a harbor with empty houses and the whole sea for food');
  scene(`${g.place} is a graveyard of intentions. Luggage lies rafted along the wharf, a pile of shoes sits at the foot of an empty gangway, and the long pier runs out into grey water with nothing at the end of it.${g.shipSeen ? ' Far out beyond the breakwater, a ship is leaving. It is already small. It is getting smaller.' : ''}`, ch, g.place);
}
function evShip() {
  const ch = [];
  ch.push({ t: 'Light a signal fire', sub: '2 fuel', cost: { fuel: 2 }, do: () => say('The fuel catches with a soft roar, and you stand in the flare with your arms over your head. The ship does not slow. Perhaps nobody is on the deck. Perhaps nobody wants to see.', () => endRun('e_left_behind'), null, 'Signal') });
  ch.push({ t: 'Watch it go', sub: 'let it', do: () => say('You do not shout. You sit down at the end of the pier with your legs over the edge and watch until the horizon has it. Behind you, the town is as quiet as a held breath.', () => endRun('e_left_behind'), null, 'The Last Ship') });
  ch.push({ t: 'Turn away before it is gone', sub: 'walk back inland', do: () => glDrift('You make yourself turn before it vanishes. If you watch it all the way, you will never leave this pier. The road is the only thing that still has a direction.', 'Inland') });
  scene('The pier is longer than it looks. By the time you reach the end, the ship is a grey notch on the horizon with a white smear behind it. There is nobody here but you and the water.', ch, 'The Pier');
}
function evRecorder() {
  scene('At the end of the pier, bolted to a lamppost, a battery-powered recorder loops in a cracked plastic case. "Seats are limited," it says, patiently, in a warm male voice. "Remain in line. Remain in line. Seats are limited." There is nobody here, and there has not been for weeks.', [
    { t: 'Switch it off and sit in the silence', sub: 'let the voice end', do: () => say('You turn the little switch. For the first time since the broadcast began, there is nothing left to follow. The water slaps the pilings. You sit with your boots over the edge and let the quiet go on as long as it wants to.', () => endRun('e_pier'), null, 'The Recording') },
    { t: 'Rip out the battery', sub: '+1 scrap', do: () => glDrift('You take the batteries, because batteries are batteries. The voice stops in the middle of a word. You leave the pier without looking back.', 'The Recording') }
  ], 'The Pier');
}
function evTrap() {
  const g = S.goal;
  if (g.scouted) return evTrapNoticed();
  scene(`${g.place} looks wonderful. A neat gate, a woman with a clipboard and a wide, easy smile, a hand-lettered sign: WELCOME — HOT FOOD — NO QUESTIONS. A grey ship stands at the pier, a long way off. Nobody on the gate has a rifle you can see.`, [
    glCk('Look closer before going in', 'wits', 9, () => say('The ship does not move with the swell. The people who go in through the gate carry their own bags and do not come out the other side. And on the roofs, behind the parapet, there is something that glints once and is gone.', evTrapNoticed, null, 'A Closer Look'), () => say('Everything looks the way it should. That, you will think later, was the problem.', evTrapIn, null, 'A Closer Look'), { bonus: glBonus() }),
    { t: 'Walk in', sub: 'hot food, hot water', do: evTrapIn }
  ], g.place);
}
function evTrapIn() {
  say('The gate opens. They take your pack "for the bunks", give you a tin cup of something hot that you are too tired to analyse, and the second gate behind you closes with a sound you recognise too late. The woman with the clipboard is still smiling. "Welcome," she says. "Everybody\'s so grateful, at first."', evTrapCaged, null, 'The Second Gate');
}
function evTrapCaged() {
  scene('A long, bright warehouse, bunks in rows, a dozen people already inside who do not meet your eyes. Two men with rifles at the door. A sign on the wall: WORK SHIFTS POSTED AT DAWN.', [
    glCk('Break out now', 'brawn', 11, () => evTrapFight(-1), () => evTrapLose(), { melee: true }),
    glCk('Play along and wait for night', 'stealth', 9, () => {
      scene('Night. The guards change. The people in the bunks are awake and watching you, and nobody has said anything. The door is on a bar, and the bar is on your side.', [
        glCk('Free everyone', 'nerve', 10, () => evTrapFight(1), () => evTrapLose(), { bonus: glBonus() }),
        { t: 'Slip away alone', sub: 'leave them', cls: 'dark', do: () => glDrift('You find the gap in the fence, the drainage ditch, the dark. Somewhere behind you, a door is opened in the morning, and someone discovers one fewer. You do not stop running for a long time.', 'Alone') }
      ], 'Night');
    }, () => say('You play along too well, or not well enough. At dawn a man with a notebook reads your name off a list, and it is the first time anyone has said it here.', () => endRun('e_captive'), null, 'Dawn Shift')),
    { t: 'Offer to work for them', sub: 'survive', do: () => say('"Everybody works," the woman says with great kindness. They put you on the dock crew, and you learn what the second gate is for.', () => endRun('e_captive'), null, 'Work Shift') }
  ], 'The Warehouse');
}
function evTrapNoticed() {
  const g = S.goal;
  const lead = S.crew[0] ? S.crew[0].name + ' catches your eye and nods once.' : 'You are alone with your arithmetic.';
  scene(`Now that you know where to look, it all fits. The woman at the gate has a clipboard and a rifle-sized smile. Past her, in the yard, a line of people carry their own bags into a warehouse. None of them comes out. ${lead}`, [
    glCk('Warn the arriving line', 'charm', 9, () => say('You step into the road and say it, plainly, loud enough to carry. For a moment nobody moves. Then someone in the line says, "He\'s right," and the line starts to break apart.', () => evTrapFight(2), null, 'The Warning'), () => evTrapLose(), { bonus: glBonus() }),
    glCk('Slip in after dark and open the warehouse', 'stealth', 10, () => say('A drainage ditch, a loading dock, a door with a bar across it. When you lift the bar, forty faces look up from the dark and nobody makes a sound. Then everyone does.', () => evTrapFight(2), null, 'After Dark'), () => evTrapLose(), { bonus: glBonus() }),
    { t: 'Ambush the gate', sub: '3 ammo', cost: { ammo: 3 }, do: () => evTrapFight(1) },
    glCk('Back away quietly', 'stealth', 8, () => glDrift('You do not hurry. A hundred paces, two hundred, and the gate becomes a drawing of a gate. The boat at the end of the pier never moved, and you never find out where the people went.', 'Away'), () => evTrapLose(), { bonus: glBonus() })
  ], 'Hot Food, No Questions');
}
function evTrapFight(b) {
  const bb = b || 0;
  scene('It starts as noise and becomes a fight. Rifles on the roofs, a gate that will not stay shut, a yard full of frightened people who have just remembered they outnumber the people holding the rifles.', [
    glCk('Take the gate-house', 'brawn', 10, () => evTrapWin(), () => evTrapLose(), { bonus: bb, melee: true }),
    glCk('Pick off the roof guns', 'nerve', 9, () => evTrapWin(), () => evTrapLose(), { bonus: bb, gun: true }, { cost: { ammo: 2 } }),
    glCk('Lead the captives in a rush', 'charm', 10, () => evTrapWin(), () => evTrapLose(), { bonus: bb })
  ], 'The Yard');
}
function evTrapWin() {
  S.n.kills += 3; heatUp(15);
  say('It ends faster than you expected, the way avalanches do. The woman with the clipboard sits down in the dust with her hands open. The warehouse doors swing wide, and people stand blinking in the daylight. Someone starts to cry. Someone else finds the keys to the harbor, and it is a long moment before anybody understands that they are yours now.', () => endRun('e_trap_win'), { mind: 6 }, 'The Harbor Is Yours');
}
function evQuar() {
  const g = S.goal;
  scene(`At ${g.place} there is no pier, only a fence: double-height chain-link, coiled wire, and soldiers in plastic suits waving arrivals down a lane marked in orange paint. A sergeant with a tired voice and a clipboard says, "Weapons in the bin. Packs on the table. Nobody's going to hurt you." Behind him, rows of tents; beyond them, very far off, the funnel of a ship, or the idea of one.`, [
    { t: 'Comply', sub: 'hand everything over', do: () => { if (S.res.ammo > 0) addRes('ammo', -S.res.ammo); note('They take your ammunition.'); evIntake(); } },
    glCk('Hide a few things and comply', 'stealth', 9, () => { g.hid = true; say('A knife in a boot, a few rounds in a sock. The sergeant looks at your face, not your boots. You hand over the rest.', evIntake, null, 'The Bin'); }, () => { addRes('ammo', -S.res.ammo); addRes('meds', -Math.min(S.res.meds, 2)); say('They find it, confiscate it, and make a note on the clipboard. A mark by your name that means something.', evIntake, { mind: -3 }, 'The Bin'); }),
    glCk('Go around the fence', 'stealth', 9, () => glDrift('You circle the camp at a long distance, far enough to see that the pier behind the fence has no ship at it. The ship in the harbor was a trick of the angle, a rusting tanker aground since spring. You walk on.', 'Around'),
      () => { hurt(ri(8, 16), 'ambush'); if (S.over) return; say('A searchlight, a shout, a hand on your collar. They are polite about it afterward. "Intake is this way, sir."', evIntake, null, 'Caught'); })
  ], g.place);
}
function evIntake() {
  const g = S.goal;
  if (S.bite && !(S.immune && S.flags.immuneKnown)) {
    return scene('A medic in a hood checks necks and forearms at the intake table. The scrub-gloved hand reaches for your sleeve.', [
      glCk('Hide it', 'stealth', 10, () => say('You offer the other arm and complain about a sprain. The medic, who has done this three hundred times today, believes you in the way you believe a mild lie from someone you cannot be bothered to correct.', evCamp, null, 'Intake'), () => evIsolation(), { bonus: glBonus() }),
      { t: 'Say nothing', sub: 'let them look', do: evIsolation }
    ], 'Intake');
  }
  if (S.bite) g.flagged = true;
  say(g.flagged ? 'A medic looks at your bite and then at a form. A second medic arrives and says nothing. They give you a different armband from everyone else: yellow. "Research," they say, with a smile like a door closing.' : 'They give you an armband with a number on it, a tent with five other cots, and a tin of something hot. "Transport lists go up at dawn," says the girl who hands you the cup, in the voice of someone who has said it a lot.', evCamp, null, 'Intake');
}
function evIsolation() {
  const ch = [
    { t: 'Accept isolation', sub: 'the quiet tent', do: () => say('The isolation tent is canvas and clean, and the men who come to see you do not stay long. You write on the inside of your arm. It is quiet, and then it is not.', () => endRun(S.crew.length ? 'd_putdown' : 'd_turned_alone'), null, 'Isolation') },
    glCk('Break out', 'brawn', 11, () => glDrift('You go through the canvas and over the fence in the dark, with someone shouting behind you. The soldiers do not follow far. They do not need to. The bite will do the rest of what they wanted, they think.', 'Over the Wire'), () => { hurt(ri(14, 24), 'ambush'); if (S.over) return; say('They are waiting for it. Two soldiers, a net, a rifle butt. You wake in the isolation tent with a clean bandage on your head.', () => endRun(S.crew.length ? 'd_putdown' : 'd_turned_alone'), null, 'Isolation'); }, { melee: true })
  ];
  scene('"Step aside," the medic says, and two soldiers come out of nowhere. They are not rough. They walk you through the camp to a canvas tent at the edge, away from the others, with a cot and a bucket and a guard who will not meet your eyes.', ch, 'Isolation');
}
function evCamp() {
  const g = S.goal;
  say(`Three days. The routine settles over you like silt: a number on your wrist, soup at six, a transport list at dawn that never contains anyone's name you know. A girl in the next tent makes a game of guessing which of the numbers on the list is a real person. ${S.crew.length ? S.crew[0].name + ' stops reading the list at all.' : ''}`, evCampTruth, { food: 1, water: 1 }, 'The Camp');
}
function evCampTruth() {
  const g = S.goal;
  scene('A guard who has had too much of the sweet brown tea they make in the mess tent tells you what you half knew. There is no ship. There never was a ship that would take this camp; the camp is the plan. It will be fed, fenced, and kept, and in a year they will call it a town. "It isn\'t so bad," he says. "Nobody here is turning."', [
    { t: 'Take the cot, the soup, the wall', sub: 'it is not nothing', do: () => say('You do not argue. The wall is high, the soup is hot, and nothing out there has been better. You tell yourself it is a decision, which it is.', () => endRun('e_fence'), null, 'The Fence') },
    glCk('Rally the camp and open the gate', 'charm', 10, () => say('You say it in the mess tent, quietly, and then again to the next table. By dusk there are three hundred people who know. By dawn the gate has more people on its inside than there are soldiers on its outside, and the sergeant, to his credit, takes his hand off his holster first.', () => endRun('e_gates'), { mind: 6 }, 'The Gate'),
      () => { hurt(ri(8, 16), 'ambush'); if (S.over) return; say('The room goes quiet in the wrong way. Someone has already told the soldiers. They take you out gently, for your own good, to a tent with a different color of armband.', () => endRun('e_captive'), null, 'Reported'); }, { bonus: glBonus() + (S.crew.length >= 2 ? 1 : 0) }),
    glCk('Cut the fence at night', 'stealth', 9, () => glDrift('The wire parts with a sound like a zipper. You take only your own, and anyone who asks to come with you. The camp lights shrink behind you. The ship at the end of the pier, in the morning, is still not there.', 'Over the Wire'), () => { hurt(ri(10, 18), 'ambush'); if (S.over) return; say('The searchlight finds you on the wire. They bring you in without anger, and the next morning your armband is a new color. You will not go near the fence again.', () => endRun('e_captive'), null, 'Caught'); })
  ], 'The Truth');
}

function evTrapLose() {
  const ppl = glPeople();
  let t = 'It goes wrong in the first ten seconds.';
  if (ppl.length && chance(0.6)) { const c = pick(ppl); killC(c, 'ambush', true); t += ` ${c.name} goes down by the gate and does not get up.`; }
  hurt(ri(14, 28), 'trap');
  if (S.over) return;
  if (chance(0.3) || S.hp < 25) return say(t + ' A rifle butt, a boot, the long bright sound of nothing at all.', () => endRun('d_trap'), null, 'Overrun');
  say(t + ' They are very practised at this. A sack goes over your head, and the last thing you hear is the woman with the clipboard saying, kindly, "Welcome."', () => endRun('e_captive'), null, 'Taken');
}

/* ======================================================================
   FAMILY
   ====================================================================== */
GOALS.family = {
  n: 'Find Your Family', w: 3,
  setup() {
    const g = S.goal;
    S.total = ri(80, 200);
    g.endRegion = pick(['suburb', 'town', 'city']);
    g.place = placeName('town');
    const used = S.crew.map(c => c.name);
    g.target = pick(FIRST.filter(n => !used.includes(n)));
    g.rel = pick(FAMILY_REL);
    g.truth = wpick([['alive_safe', 2.5], ['hardened', 1.6], ['turned', 1.6], ['dead_note', 1.6], ['moved', 1.6], ['captive', 1.5], ['too_late', 1.3]], x => x[1])[0];
    g.know = 0;
  },
  pitch() {
    const g = S.goal;
    return `${g.target}, your ${g.rel}, was at ${g.place} when the phone lines went down. You have one address, one half-remembered call, and about ${S.total} miles between you. You do not know whether you are walking toward a reunion or a funeral. You only know that you have to be the one who finds out.`;
  },
  hud() { return `${S.goal.target} at ${S.goal.place} · ${glLeft()} mi`; },
  clue(fr) {
    const g = S.goal, T = g.target, R = g.rel, P = g.place;
    glClue(fr, [
      { id: 'radio', r: true, t: {
        alive_safe: `A voice on a church-basement relay reads out a list of the registered living at ${P}. Midway down, you hear the name ${T}. You make the voice read the list again, to be sure, and it does, patiently, and the name is still there.`,
        hardened: `A rough voice on a trade band says, "${T} runs the south road now. Pay the toll or pay the other way." There is only one ${T} you know of, and you tell yourself the voice is wrong.`,
        turned: `A shortwave log from a clinic near ${P}: "Patient ${T}, bitten, quarantine room two, not for transport." Then, hours later, a different hand: "Room two — compromised." The log ends there.`,
        dead_note: `A looping scrap of recording: a voice leaving instructions about a house at ${P}, a key under the third stone, a garden. "If anybody's looking for me, I'm not hard to find. I'm under the lilac." You do not know the voice. You know the lilac.`,
        moved: `A ham operator reads out messages left at relay points. "${T}: we left ${P}. Follow the green paint. North. We are going to the water." It is addressed to no one in particular. It is addressed to you.`,
        captive: `On the trade band a man brags about "the ${P} lot" and what they have locked in the old pharmacy: "a real talker, goes by ${T}." Someone laughs. You turn the dial down, and then back up again.`,
        too_late: `A gravedigger's dispatch on a local frequency: names, dates, one after another. ${T}'s name is among them with a date from the last few days. You read it as yesterday's. The tuning drifts and it is gone.` } },
      { id: 'traveler', t: {
        alive_safe: `A woman with a hard handshake says she was at ${P} last month. "Quiet little place. They've a wall, a well, and a person named ${T} running the gate who never lets anyone through hungry."`,
        hardened: `A trader goes quiet when you say ${T}'s name. "You know them?" he asks. "Because I'd rather you didn't, for your sake." He does not say more, and does not need to.`,
        turned: `A man with bandaged hands says he got someone named ${T} out of a basement at ${P} two weeks back, "and I left them there when they stopped making sense. Don't take it hard. It wasn't a place for sense."`,
        dead_note: `A girl who lives in the old library says she buried someone in a back garden three weeks ago, a quiet one who left a note. She does not remember the name. She remembers that the quiet one was kind, and that she wrote it down, in case.`,
        moved: `A family with a handcart says they passed a group leaving ${P}, led by someone called ${T}, they think, with a limp and something white tied to their pack. "They were laughing. That's why we remember."`,
        captive: `A woman rubbing her wrists says the "Help Wanted" sign at ${P} means a cage. "There's a ${T} in there who sings to keep the others calm. I only got out because they were looking the other way."`,
        too_late: `A scavenger says a runner came through from ${P} with news: a ${T} "wasn't going to see the week out." He does not know more. He does not seem to want to.` } },
      { id: 'object', t: {
        alive_safe: `A notice board at a crossroads: SURVIVORS — ${P} — ALL WELCOME — ASK FOR ${T.toUpperCase()}. Someone has drawn a small heart beside the name, scratched it out, and drawn it again.`,
        hardened: `A skull painted on a barn door and, under it, a name: ${T}. It is painted in the careful hand of someone who once learned lettering and was proud of it. You know the hand. You look at it for a long time.`,
        turned: `In the yard of a ruined house: a shoe, the right size. A ring-bolt in a post with a chain through it, all but one link snapped. The prints leading away are bare and slow, and they lead toward ${P}.`,
        dead_note: `Nailed to a fencepost, a page torn from a diary and gone soft in the rain: "I'm not going further. If ${T}'s people come looking: I'm sorry, we tried, the garden is the best place." The name could be anyone's. It isn't anyone's to you.`,
        moved: `Green spray-paint arrows on a row of mailboxes: three bars and a circle. You and ${T} made that mark as children, to find each other at the fair. The arrows lead north.`,
        captive: `A pawned ring at a trader's stall, one you recognise as ${T}'s. "Came from near ${P}," says the trader. "They have more where that came from, and more people than that."`,
        too_late: `Ash from a funeral pyre at the edge of ${P}, still warm, and a name carved in a doorframe: ${T}. The wood is pale and sticky with sap. Someone cared enough to carve it, and someone else was already gone before they finished.` } },
      { id: 'rumor', t: {
        alive_safe: `A cheerful teenager sells "directions to anywhere" for a handful of bullets. For free, when you say ${T}'s name, he says: "Oh — the one with the beehives? At ${P}. They're always at ${P}."`,
        hardened: `Two stragglers argue over whether it is safer to cross ${P} or circle it. "Circle," says one. "That ${T} has people who shoot first." "That ${T} has people who don't miss," says the other. Neither sounds as if they are exaggerating.`,
        turned: `A child tells it as a story: everyone locked the cellar door and went on. "You can still hear them through the floor at night. At ${P}. There's a name on the door in chalk. ${T}. Nobody opens it." The story is not a story.`,
        dead_note: `A passing preacher sells you a little tin cross "from a grave at ${P}, a grave with a name and a good view." The name he gives is ${T}'s, and he sells it too cheaply to be lying.`,
        moved: `A supply runner says ${P} is half empty now. "Folks left in the spring, a bunch with a map and a lot of faith. ${T} was the one reading the map. They said they were headed for the coast."`,
        captive: `A scavenger with a black eye warns you off ${P}. "They've a stockade behind the old hardware store. Takes folks who come to trade. A ${T} in there is the one who tries to keep the others calm."`,
        too_late: `A man at a well says he used to share watches at ${P} with someone named ${T}. "Sick, poor thing, a couple of weeks. They're gone now or soon." He cannot say which. He cannot look at you.` } }
    ]);
  },
  finale() {
    G.queue = [];
    const g = S.goal;
    scene(`${g.place}. You have rehearsed this so many times that the real thing feels like a rehearsal. The street is a street. ${g.target}'s address is three blocks away, and your legs have forgotten how to go the last three blocks.`, [
      glCk('Circle the block first', 'stealth', 8, () => { g.scouted = true; say('You go the long way, a slow ring around the neighborhood, checking windows and rooftops. Whatever you find, at least you will meet it on your terms.', fmGo, null, 'The Long Way'); }, () => say('You circle the block and learn nothing but that you are afraid.', fmGo, null, 'The Long Way')),
      { t: 'Go straight to the door', sub: 'no more waiting', do: fmGo }
    ], g.place);
  }
};
function fmGo() {
  return ({ alive_safe: fmSafe, hardened: fmHard, turned: fmTurned, dead_note: fmNote, moved: fmMoved, captive: fmCaptive, too_late: fmLate })[S.goal.truth]();
}
function fmSafe() {
  const g = S.goal, T = g.target;
  scene(`The address is an old school wrapped in sandbags, with a hand-painted sign: ${g.place} COMMUNITY — ALL WELCOME. A sentry on the roof lowers a rifle when you call out. Somewhere inside a door opens, and a figure crosses the yard faster than anyone should cross a yard. It is ${T}. They are thinner, and older, and alive.`, [
    { t: 'Run to them', sub: 'there is nothing else', do: fmSafe2 }
  ], T);
}
function fmSafe2() {
  const g = S.goal, T = g.target, ppl = glPeople();
  const ch = [];
  const bitten = S.bite && !S.immune;
  if (bitten) {
    ch.push({ t: 'Hold them once, then go', sub: 'spare them what is coming', cls: 'dark', do: () => say(`You hold ${T} for as long as you can stand it. You say that you have to go, and you let your face say why. ${T} looks at your arm and does not argue. You walk out through the gate before your courage can notice.`, () => endRun('d_walkaway'), null, 'Goodbye') });
  }
  if (ppl.length) {
    ch.push(glCk(`Bring ${ppl[0].name}${ppl.length > 1 ? ' and the others' : ''} inside`, 'charm', 8, () => say(`"They're with me," you say, and ${T} says it too, and the sentry, after a long look, opens the second gate. ${ppl[0].name} walks in last, carrying nothing, looking at the walls as if they might not be real.`, () => endRun('f_reunion_crew'), { mind: 8 }, 'Found Family'),
      () => scene(`The gate council will take you and ${T}, but only family. "Rules," the sentry says. "We can't feed everyone." ${ppl[0].name} stands at the wall's edge, hands in pockets, not saying a thing.`, [
        { t: 'Go in without them', sub: 'family is family', cls: 'dark', do: () => { glLeaveBehind(S.crew.slice()); say(`${ppl[0].name} nods once, as if you had told them the time. You go through the gate. You do not look back, and you will wish you had.`, () => endRun('f_reunion'), null, 'Inside'); } },
        { t: 'Stay outside with them', sub: `${T} comes out`, do: () => say(`${T} listens, and looks at the wall, and at your crew, and at you. Then they go back inside for exactly as long as it takes to fetch a pack. When they come out, they are carrying two weeks of someone's rations.`, () => endRun('f_reunion_crew'), null, 'Outside') }
      ], 'The Gate'), { bonus: Math.min(2, ppl.length) }));
  }
  ch.push({ t: 'Hold on and do not let go', sub: ppl.length ? 'the others can wait' : 'stay', do: () => say(`${T} says your name into your collar. Neither of you can say anything else for a long time. A sentry politely turns his back. The yard goes on being a yard around the two of you.`, () => endRun('f_reunion'), { mind: 10 }, 'Reunion') });
  glSettle(ch, 'a wall, a well, and someone to stay for');
  scene(`${T} holds on to you as if you were a rope. They are laughing and crying and hitting your shoulder, all at once. "I knew," they keep saying. "I knew you'd come, I told them you'd come." In the yard behind them, forty strangers pretend not to watch.`, ch, T);
}
function fmHard() {
  const g = S.goal, T = g.target;
  scene(`${g.place} has been redecorated. Buses for walls, skulls on the fence-posts, a toll booth made of a school desk. The man behind it lowers his rifle when you say ${T}'s name, then raises it again, differently. "Wait here," he says.`, [
    glCk('Watch from the roofline first', 'stealth', 8, () => { g.watch = true; say(`From a roof across the street you watch the yard. A line of people kneels against a wall, hands on heads. A figure walks the line, rifle on their hip, and their gait is one you have known all your life. It is ${T}. They are laughing at something a lieutenant said.`, fmHard2, null, 'The Roof'); }, () => say('You are seen before you are settled. A boy with a rifle waves you down with exaggerated courtesy.', fmHard2, null, 'The Roof')),
    { t: 'Wait at the booth', sub: 'say their name', do: fmHard2 }
  ], g.place);
}
function fmHard2() {
  const g = S.goal, T = g.target;
  const ch = [];
  ch.push({ t: `Join ${T}`, sub: 'there is a place for you', cls: 'dark', do: () => say(`"Good," ${T} says, as if you had agreed to something simple. A rifle, a bunk, a name on a list. ${S.crew.length ? S.crew[0].name + ' watches from the gate, and then does not.' : 'Nobody asks about the road behind you.'}`, () => endRun('f_join'), null, 'Recruited') });
  ch.push(glCk(`Plead with ${T} to stop`, 'charm', 10, () => say(`${T} looks at you for a long time. Then at the line against the wall. "Get them out of my sight," they say at last, to nobody. "Take your ${g.rel} and go." You are not sure which of you they mean. You take the kneeling people with you.`, () => endRun('f_walkaway'), { mind: 3 }, 'A Concession'),
    () => say(`${T} laughs, softly. "You always thought people were better than they are." They nod to the lieutenant, and four rifles turn your way.`, fmHardLose, null, 'No')));
  ch.push(glCk('Free the kneeling people', 'stealth', 10, () => say(`At dusk, while ${T} is at the table, you cut the zip-ties and open the yard gate. By the time anyone shouts, thirty people are running, and one of them is carrying a rifle.`, () => fmHardFight(2), null, 'Dusk'), () => fmHardLose(), { bonus: g.watch ? 2 : 0 }));
  ch.push({ t: `Draw on ${T}`, sub: 'you came all this way', cls: 'dark', do: () => fmHardFight(0) });
  ch.push({ t: 'Walk away', sub: 'let it be', do: () => say(`"You'll regret it," ${T} says to your back, quietly, almost fondly. You do not turn around. You keep your hands where they can be seen, and keep walking until the roofs are behind you.`, () => endRun('f_walkaway'), null, 'The Road Back') });
  scene(`${T} comes down the steps with an easy, practised stride. They are broader than you remember and their eyes are very flat. "I thought you were dead," they say. "I hoped you'd stay that way." Behind them, the line of people against the wall does not breathe. "Stay. We eat. Nobody touches you. It's a good life, if you don't think about it."`, ch, T);
}
function fmHardFight(b) {
  const g = S.goal, T = g.target;
  scene(`It comes down to the two of you in the middle of the yard, in the sort of silence that only exists around fights. ${T} has not moved. They are waiting, you realize, to see which of you wants it more.`, [
    glCk(`Fight ${T}`, 'brawn', 10, () => fmHardEnd(), () => fmHardLose(), { bonus: b, melee: true }),
    glCk('Shoot', 'nerve', 9, () => fmHardEnd(), () => fmHardLose(), { bonus: b, gun: true }, { cost: { ammo: 1 } })
  ], 'The Yard');
}
function fmHardEnd() {
  const g = S.goal, T = g.target;
  S.n.kills += 2;
  scene(`${T} is on the ground, and the yard has gone quiet. They are not dead. They look up at you with an expression you have not seen since you were children and one of you had won an argument. "Well?" they say. "Go on."`, [
    { t: 'Finish it', sub: 'they will not stop otherwise', cls: 'dark', do: () => { g.killed = true; say('Your hand is steady and you hate that it is. When it is over you stand over what you have done for a time you will never be able to measure.', () => endRun('f_fight'), { mind: -12 }, 'The Yard'); } },
    { t: 'Spare them', sub: 'and take the yard', do: () => { g.spared = true; say(`You lower your hand. You walk to the line against the wall and cut the ties, one by one. ${T} watches, and does not stop you, and does not thank you.`, () => endRun('f_fight'), { mind: 4 }, 'The Yard'); } }
  ], 'The Yard');
}
function fmHardLose() {
  const g = S.goal;
  const ppl = glPeople();
  let t = 'It goes wrong, the way it was always going to.';
  if (ppl.length && chance(0.4)) { const c = pick(ppl); killC(c, 'raiders', true); t += ` ${c.name} is caught in it and does not get up.`; }
  hurt(ri(12, 26), 'raiders');
  if (S.over) return;
  say(`${t} They drag you to the gate and throw you out with your pack after you, a courtesy. ${g.target} watches from the steps and does not wave. "Don't come back," they say. They sound like someone talking to a stranger.`, () => endRun('f_walkaway'), { mind: -8 }, 'Thrown Out');
}
function fmTurned() {
  const g = S.goal, T = g.target;
  scene(`The house at ${g.place} has been sealed from the inside: boards over the windows, a chain on the cellar door, and a chalked note on the frame in a handwriting you know. DON'T OPEN. I'M SORRY. — ${T}. From behind the boards comes a slow, regular scraping, like a fingernail drawn down the grain of a door.`, [
    glCk('Look through the gap in the boards', 'wits', 7, () => { g.saw = true; say(`You put your eye to the crack. ${T} stands in the dark facing the corner, wearing the sweater you gave them, one hand still raised as if to knock. The hand opens and closes. They are not looking at anything.`, fmTurned2, { mind: -5 }, T); }, () => say('You see only dark and a slow movement in it. Your heart does the rest of the work.', fmTurned2, { mind: -3 }, T)),
    { t: 'Open the door', sub: 'you came all this way', do: fmTurned2 }
  ], g.place);
}
function fmTurned2() {
  const g = S.goal, T = g.target;
  const ch = [];
  ch.push(glCk('End it, gently', 'nerve', 8, () => say(`You say their name. Something in the face flickers, the old habit of being addressed. You do it quickly and as kindly as such a thing can be done, and you hold them afterwards for as long as you need. The scraping, which has been in your ears since the road, is the quietest thing you have ever heard.`, () => endRun('f_mercy'), { mind: -8 }, 'Mercy'),
    () => { hurt(ri(6, 14), 'stairs'); if (S.over) return; say(`You raise your hand and cannot bring it down. They lunge, and you stumble back against the wall, and the moment is gone, and you are alive only because their hands are clumsy.`, fmTurned3, { mind: -6 }, 'Failure'); }, { bonus: S.n.mercy >= 1 ? 1 : 0 }));
  ch.push(glCk('Lead them out and chain them in the garden', 'brawn', 8, () => say(`It takes all of your strength and all of the rope in the house. By evening they are chained to the lilac in the garden, in the last of the light, and you are sitting on the back step with a cup of water neither of you will drink.`, () => endRun('f_garden'), { mind: -4 }, 'The Garden'),
    () => { if (chance(0.35)) bitePlayer(); hurt(ri(8, 16), 'stairs'); if (S.over) return; say('It goes badly and ends well enough: bruises, a torn sleeve, the chain around the lilac. They are secure, and you are not sure that you are.', () => endRun('f_garden'), { mind: -6 }, 'The Garden'); }, { melee: true }));
  ch.push({ t: 'Back away and leave them', sub: 'you cannot do either', do: () => glDrift(`You close the door and put the chain back, exactly the way you found it. The note stays on the frame. You do not look at it as you go. Whatever you came here for, you did not come for this.`, 'Away') });
  scene(`The door gives, and the smell comes out first, and then ${T}. They know your voice, or a part of them knows the shape of it, because the head tilts. The hands rise. The face is theirs, and it is empty of them. In the doorway behind you, the light is long and gold and ordinary.`, ch, T);
}
function fmTurned3() {
  const g = S.goal;
  scene(`They are between you and the door, and they have forgotten you, and they have remembered you, and they do not seem to know the difference. There is a hammer on the counter. There is rope on the hook.`, [
    glCk('Try again', 'nerve', 6, () => say('This time you do not look at the face. You look at the sweater, and you say the name, and it is over, and you are holding them as they fall.', () => endRun('f_mercy'), { mind: -8 }, 'Mercy'), () => say('You get them out the back door and onto the lawn by the lilac, and you cannot say how. You get the chain around the trunk. You sit down on the grass with your back to a tree and wait for your hands to stop.', () => endRun('f_garden'), { mind: -5 }, 'The Garden')),
    { t: 'Chain them in the garden', sub: 'keep them', do: () => say('You do not hit them. You talk the whole time, the way you would to a frightened animal, and you lead them out into the last of the sun. The chain goes round the lilac. You sit with them until dark.', () => endRun('f_garden'), { mind: -4 }, 'The Garden') }
  ], 'The Kitchen');
}
function fmNote() {
  const g = S.goal, T = g.target;
  scene(`The house at ${g.place} is still a house. The front door is open an inch, and the hall is clean, which is wrong. Two plates on the kitchen table, a kettle gone cold, a coat on its hook. It feels like a stage someone has set and walked off.`, [
    { t: 'Go in', sub: 'quietly', do: () => { if (chance(0.5)) glHazard(fmNote2, 1); else fmNote2(); } }
  ], g.place);
}
function fmNote2() {
  const g = S.goal, T = g.target;
  const notes = [
    `"If you find this, I waited as long as I could. I'm in the garden under the lilac. I'm not sorry. I'm only tired. Please eat something. — ${T}"`,
    `"I got sick in the second week. I knew what it was. I made the neighbors promise they'd do it quickly, and they did, and they were kind. I hope you come. I hope you don't. — ${T}"`,
    `"You're reading this because you're stubborn. I always loved that and I always hated it. The garden's good this year. Take the seeds in the blue tin. Plant something. — ${T}"`,
    `"It was fast, in the end. Don't let anyone tell you it wasn't. I kept your picture on the wall; I kept looking at it. I'm sorry I'm not what you walked here for. — ${T}"`
  ];
  g.noteText = pick(notes);
  scene(`The note is on the kitchen table under a salt shaker, and out of the back window you can see the garden and a low mound there with a stick cross at its head. You know before you read it. You read it anyway.\n\n${g.noteText}`, [
    { t: 'Sit by the grave', sub: 'stay a while', do: () => { g.mode = 'sat'; say(`You go out through the back door. The lilac is just coming into bloom. You sit down in the grass at the head of the mound with the note in your hand and tell ${T} everything about the road, the whole way, mile by mile. You do not hurry.`, () => endRun('f_note'), { mind: -2 }, 'The Garden'); } },
    { t: 'Take the note with you', sub: 'carry it', do: () => { g.mode = 'kept'; say('You fold it along its old creases and put it inside your coat, against your ribs. You kneel at the grave for a minute. You get up. You are carrying a person now, in four lines of ink.', () => endRun('f_note'), null, 'The Note'); } },
    { t: 'Bury the note with them', sub: 'let it rest', do: () => { g.mode = 'buried'; say('You dig a hand-deep hole at the foot of the cross and put the note in it, and cover it with earth. It is a strange thing to do and it is the right thing.', () => endRun('f_note'), null, 'The Garden'); } }
  ].concat(glSettle([], 'plant the garden; keep the house')), 'The Note');
}
function fmMoved() {
  const g = S.goal, T = g.target;
  scene(`The house at ${g.place} is empty, and not the empty of death. It is the empty of packing: drawers out, closet bare, a chalk arrow on the porch rail. On the mailbox, in green paint, is a mark you and ${T} made as children to find each other at the fair. Three bars and a circle.`, [
    glCk('Read the trail', 'wits', 8, () => { g.hot = true; say('The paint on the last mailbox is still tacky at the edges. The ash in the fire-pit behind the house is cold, but not old. Two days, you think. Three at the outside. They are not far.', fmMoved2, { mind: 6 }, 'The Trail'); }, () => say('You cannot tell if the marks are days old or weeks. They lead north, and that is all the paint will say.', fmMoved2, null, 'The Trail')),
    { t: 'Follow it at once', do: fmMoved2 }
  ], g.place);
}
function fmMoved2() {
  const g = S.goal, T = g.target;
  const ch = [];
  ch.push({ t: 'Follow the marks', sub: 'north, tonight', do: () => { if (chance(0.5)) glHazard(fmMovedEnd, 1); else fmMovedEnd(); } });
  ch.push({ t: 'Leave a message of your own, then follow', sub: '1 scrap', cost: { scrap: 1 }, do: () => { g.left = true; say(`You scratch your own mark beside theirs, three bars and a circle, and under it, a date, and an arrow. If they come back, they will know. If they do not, you will know them by the paint.`, fmMovedEnd, null, 'A Message'); } });
  ch.push({ t: 'Turn back', sub: 'it is too far', do: () => glDrift('You stand at the mailbox for a long while, and then you walk the other way. It was never a promise, only a hope in the shape of a mark. You carry it with you anyway.', 'Away') });
  glSettle(ch, 'wait in their house; they may come back');
  scene(`The arrows go on and on: mailbox, fence post, a school's chain-link, a lamp on a bridge. ${T} is moving, and they are leaving a way for you to follow, and that means they still believe you are coming.`, ch, 'The Trail');
}
function fmMovedEnd() {
  const g = S.goal, T = g.target;
  say(`You follow the green paint out of ${g.place} and into the open country beyond it, mark after mark, the three bars and the circle, and every one of them is a sentence that begins "I was here." You do not know where it ends. You find, to your surprise, that you do not need to know.`, () => endRun('f_trail'), { mind: 5 }, 'The Trail');
}
function fmCaptive() {
  const g = S.goal, T = g.target;
  g.tries = 0;
  say(`${g.place} has new tenants: a crew that calls itself the Wardens. They have taken the old hardware store and the pharmacy cellar, and a boy in a hoodie with a shotgun will not tell you what is inside. A woman with a bucket slows as she passes and says, without moving her lips: "Pharmacy. Basement. Your ${g.rel}."`, fmCapChoose, null, g.place);
}
function fmCapChoose() {
  const g = S.goal, T = g.target;
  const ch = [];
  ch.push(glCk('Negotiate a ransom', 'charm', 9, () => fmCapWin('talk'), () => fmCapFail('talk'), { bonus: glBonus() }, { cost: { scrap: 3 } }));
  ch.push(glCk('Sneak in through the coal chute', 'stealth', 10, () => fmCapWin('sneak'), () => fmCapFail('sneak'), { bonus: glBonus() + (g.scouted ? 1 : 0) }));
  ch.push(glCk('Take it by force', 'nerve', 10, () => fmCapWin('force'), () => fmCapFail('force'), { gun: true, bonus: Math.min(2, glPeople().length) }, { dis: () => (!glPeople().length && S.res.ammo < 3 ? 'Need allies or ammo' : '') }));
  ch.push({ t: 'Give up', sub: 'walk away', cls: 'dark', do: () => say(`You stand in the street outside the pharmacy for a long time, and then you make yourself leave. It is the worst thing you have ever done, and you will do it every day for the rest of your life.`, () => endRun('f_walkaway'), { mind: -10 }, 'Walking Away') });
  scene(g.tries ? `You are still outside the Wardens' stockade, bruised and out of cheap ideas. Behind the boards of the pharmacy, someone is singing, very quietly, and you recognise the song.` : `The Wardens' stockade is a fortress of pallets and bedsprings around a pharmacy. You count four guards, two dogs, and a coal-chute door at the back that someone forgot, or left. Inside, ${T} is a name they are keeping.`, ch, g.place);
}
function fmCapFail(kind) {
  const g = S.goal; g.tries = (g.tries || 0) + 1;
  let t = { talk: 'The man in the hoodie listens and smiles and takes your offer and pockets it, and then asks what else you have.', sneak: 'A dog, a shout, a torch in the dark.', force: 'There are more of them than you counted.' }[kind];
  const ppl = glPeople();
  if (ppl.length && chance(0.4)) { const c = pick(ppl); killC(c, 'raiders', true); t += ` ${c.name} is lost in the scramble.`; }
  hurt(ri(10, 22), 'raiders');
  if (S.over) return;
  say(t + ' You get away with your life, and not much else.', fmCapChoose, { mind: -5 }, 'It Goes Wrong');
}
function fmCapWin(kind) {
  const g = S.goal, T = g.target;
  S.n.helped++;
  say({
    talk: `The ransom changes hands, and so does a rope. They bring ${T} up the cellar stairs, blinking, blinded by an ordinary afternoon. "I told them you'd pay," ${T} says. "I told them you were too stubborn not to."`,
    sneak: `The coal chute is slick with old soot. At the bottom is a room of cots and eleven people who do not make a sound as you pass. ${T} is in the corner, awake. You put a finger to your lips. They put a hand on your arm, hard, and do not let go.`,
    force: `It is loud and short and stupid and it works. When the shooting stops, someone shouts the name down the cellar stairs, and ${T} comes up them with a bucket in one hand, ready to use it.`
  }[kind], () => endRun('f_rescue'), { mind: 8 }, 'The Cellar');
}
function fmLate() {
  const g = S.goal, T = g.target;
  scene(`You are not too late. You are late by the width of a morning. The door of the house at ${g.place} stands open, and in the front room a neighbor, an old woman in a cardigan, sits on a folding chair beside a long shape under a blanket. "Oh, honey," she says. "Oh, honey. An hour. They were asking for you."`, [
    { t: 'Go to them', do: fmLate2 }
  ], g.place);
}
function fmLate2() {
  const g = S.goal, T = g.target;
  const ch = [];
  ch.push({ t: 'Say what you came to say', sub: 'say it anyway', do: () => say(`You kneel beside them. Their hand is still warm, and that is the worst of it. You say all of it, the things you rehearsed over a hundred miles. They do not answer. They never will. It is not the speech you planned, but it is every word of it.`, () => endRun('f_toolate'), { mind: -8 }, T) });
  if (!g.asked) ch.push({ t: 'Ask what they said', sub: 'the neighbor knows', do: () => { g.asked = true; say(`"They kept saying your name," the old woman says, folding her hands. "Not afraid. Just... saying it, like a prayer. And they said you'd walk the whole way, and that you'd be stubborn about it. And they said — they said not to bury them till you got here." She looks away. "I had to tell them it was alright to go."`, fmLate2, { mind: -4 }, 'The Neighbor'); } });
  ch.push({ t: 'Sit with them until dark', sub: 'just sit', do: () => say(`The old woman makes tea nobody drinks. The window loses its light by degrees. You sit with ${T} until the room is entirely dark, and then a while after, because it is the only time you will ever have.`, () => endRun('f_toolate'), { mind: -6 }, T) });
  glSettle(ch, 'bury them, and stay with what is left');
  scene(`${T} is thin under the blanket, thinner than you remembered. The face is peaceful, with the slackness of someone who had been tired for a long time. The window, the chair, the cold cup of tea on the table: someone was looking after them. You were the one who was supposed to be here.`, ch, T);
}

/* ======================================================================
   THE CURE
   ====================================================================== */
GOALS.lab = {
  n: 'The Cure', w: 2,
  setup() {
    const g = S.goal;
    S.total = ri(100, 190);
    g.endRegion = 'industrial'; g.place = placeName('lab');
    g.truth = wpick([['real', 2.2], ['fake', 1.8], ['burned', 1.6], ['gone_wrong', 1.6]], x => x[1])[0];
    g.know = 0; g.doc = pick(['Meri', 'Okoro', 'Vasquez', 'Lindgren', 'Adeyemi']);
  },
  pitch() {
    const g = S.goal;
    return `Everyone has a rumor about a cure. This one has a name, ${g.place}, and a location, and a signal that comes on once a day at dusk: a place where somebody is still working on it. It is about ${S.total} miles away. If it is real, it is the only thing worth walking toward. If it is not, you will find out in person.`;
  },
  hud() { return `${S.goal.place} · ${glLeft()} mi`; },
  clue(fr) {
    const P = S.goal.place;
    glClue(fr, [
      { id: 'radio', r: true, t: {
        real: `A woman's voice on a clean carrier: "${P} is operating on limited power. We have a working protocol. We need blood donors, and people who are not afraid of needles." A pause. "Bring anyone who has been bitten and is still themselves."`,
        fake: `A smooth male voice, studio-warm: "${P} is pleased to announce a verified treatment. Delivery in person only. Bring something of value. Supplies are limited. Act now." Even the end of the world has a sales department.`,
        burned: `A recorded voice, half melted by static: "...fire in the east wing... the archive is being moved to... keep the drive... if anyone hears this, the drive is..." The rest is fire noise, or rain. You never learn which.`,
        gone_wrong: `A man's voice, very quiet: "It isn't a cure. It was never a cure. Whatever you hear on the other frequencies, do not come to ${P}. Do not bring anyone. If you must come, bring fire." The recording ends with a door closing from the inside.` } },
      { id: 'traveler', t: {
        real: `A woman in a lab coat three sizes too large, with a rucksack of saline bags and no weapon, says she is a courier for ${P}. "We're real. We're ugly and underfunded and real. If you've anything in your blood we'd like to see it."`,
        fake: `A man at a checkpoint wears a stolen white coat over mechanic's overalls. "I used to work there," he says, too quickly, and cannot name a single building on the campus.`,
        burned: `A scavenger with a chemical burn on his forearm says ${P} burned in a night. "Whole east wing, windows going off in the dark like fireworks. The ones inside tried to save the freezers. The freezers lost."`,
        gone_wrong: `A man missing three fingers says he did security at ${P}. "I walk past the fence just to look at it. It's still running. Something in there is still running. Don't let anyone tell you it's people."` } },
      { id: 'object', t: {
        real: `A white van in a ditch has ${P} stencilled on the door. The back holds neatly labelled sample cases, all emptied. A card on the dash says: DONORS — ASK FOR DR. AT SOUTH GATE. FOOD AND SAFETY PROVIDED. The ink is not old.`,
        fake: `A laminated badge on a dead man's lanyard, misspelled: "${P} — STAF". Under it, a receipt for a hundred empty vials, and a crumpled flyer: CURE — BARTER ONLY.`,
        burned: `A blackened signpost. The letters of ${P} still hold, though the building behind them is gone. A line of burnt-out cars on the access road, in rows, as if everyone had tried to leave at once.`,
        gone_wrong: `Hazmat suits hang on a roadside fence, neatly, like a row of men who have stepped out of themselves. The fence continues for a quarter mile. At the end of every row, something is looking at you.` } },
      { id: 'rumor', t: {
        real: `A teenager sells radio batteries. "Don't waste your time on the rumors. There's a real doc at ${P}. She took my mother's blood and gave her back a sandwich." He shrugs. "My mother said it was the best sandwich of her life."`,
        fake: `A kid with an armband offers to take you to "the doctor" for a price. "He cures anything. Last guy got cured at midnight. We buried him at dawn." He grins. "But he looked happy."`,
        burned: `Three people at a fire quarrel about ${P}: lightning, sabotage, or the staff. "Doesn't matter," the oldest says. "There was a place called ${P}. Now there's a hole."`,
        gone_wrong: `A woman clutching a toddler says the lights at ${P} come on at night, and the dead gather at its fence "like they're being called." "Something in there sings, you know. They're all listening to it."` } }
    ]);
  },
  finale() {
    G.queue = [];
    const g = S.goal;
    scene(`${g.place} comes up out of the haze: fences, low buildings, a water tower, the kind of industrial park where the cure for something was always supposed to be made. Whatever the signal meant, it meant it for this fence. You stand outside it for a while, with your hands open at your sides.`, [
      glCk('Scout the perimeter', 'wits', 8, () => { g.scouted = true; say({
        real: 'A generator hums, evenly. Smoke from a chimney. A rooftop garden in raised beds. Somebody here is living, in an orderly fashion.',
        fake: 'The "laboratory" is a former furniture showroom with the sign painted over. A line of people with bags is waiting at the front. The windows, you notice, are painted white from the outside.',
        burned: 'The buildings are black. Not damaged: black. A long smear of soot up the water tower, and nothing standing behind the fence but a chimney.',
        gone_wrong: 'The generator is running. The lights are on. Every window is lit, and every door is shut, and the fence is hung with hazmat suits and warning signs, and there are far too many dead against the wire for a place nobody visits.'
      }[g.truth], lbGo, null, 'Perimeter'); }, () => say('You see fences and the sort of silence factories have. It tells you nothing.', lbGo, null, 'Perimeter'), { bonus: glBonus() }),
      { t: 'Go in', sub: 'enough scouting', do: lbGo }
    ], g.place);
  }
};
function lbGo() { return ({ real: lbReal, fake: lbFake, burned: lbBurned, gone_wrong: lbGone })[S.goal.truth](); }
function lbReal() {
  const g = S.goal;
  scene(`${g.place} is a low white building behind a double fence, and the gate is guarded by a woman in a lab coat holding a baseball bat. "Dr. ${g.doc}," she says, shaking your hand as if she has not shaken one in a long time. "We have a protocol. We have six staff, a generator, and eleven days of fuel. What we don't have is the thing the protocol needs." She looks at your arm, and your eyes. "Could I draw some blood?"`, [
    { t: 'Let them test you, and your crew', sub: 'trust them', do: lbTest },
    glCk('Ask for proof first', 'wits', 8, () => say(`${g.doc} shows you a freezer shelf of labelled ampoules, a handwritten notebook, a dead monkey in a jar of alcohol, a photograph of a child. "It works," she says, "when it's made from the right blood." It is not proof, but it is good enough.`, lbTest, null, 'Proof'), () => say(`${g.doc} shows you a lab bench and a chart. You understand half of it. It looks like what a cure would look like, which is the most you can say.`, lbTest, null, 'Proof'), { bonus: glBonus() })
  ], g.place);
}
function lbTest() {
  const ic = glImmuneCrew();
  if (S.immune) return lbYou(ic);
  if (ic) return lbCrew(ic);
  return lbNone();
}
function lbYou(ic) {
  const g = S.goal;
  const ch = [];
  ch.push({ t: 'Give them what they need', sub: 'stay, donate', cls: 'special', do: () => say(`${g.doc} puts a hand over her mouth. "A month," she says. "Perhaps two. It will hurt and it will not kill you, and at the end of it there will be a thousand doses of something that has never existed. Do you understand what you are saying yes to?" You do. You say yes anyway.`, () => endRun('c_you'), { mind: 8 }, 'The Donor') });
  ch.push({ t: 'Take the first dose yourself', sub: 'be sure it works', do: () => lbSelfTest(() => lbYou(ic)) });
  if (ic) ch.push({ t: `Ask ${ic.name} to donate instead`, sub: `they are immune too`, do: () => lbCrew(ic) });
  ch.push({ t: 'Refuse and leave', sub: 'you cannot be a vial', cls: 'dark', do: () => glDrift(`You say no, and the word is a stone you will carry. ${g.doc} does not try to stop you. She only says, very softly, "It will still be here." You walk out through the gate with the world's cure in your veins and the road in front of you.`, 'No') });
  glSettle(ch, 'live and work here');
  scene(`${g.doc} stares at the slide for a very long time. "You," she says, as if it were a diagnosis or a prayer. "It's you. Your blood has the marker. We can make the treatment from you, enough for a thousand doses, if you stay a month and let us take what we need."`, ch, 'The Marker');
}
function lbCrew(ic) {
  const g = S.goal;
  const bonus = ic.loy >= 55 ? 3 : 0;
  const ch = [];
  ch.push(glCk(`Ask ${ic.name} to donate`, 'charm', 8, () => say(`${ic.name} listens, and looks at the slide, and at you. "I never knew why I didn't turn," they say. "I thought it was a joke somebody was playing on me." They hold out an arm. "I'd like it to be for something."`, () => endRun('c_donor'), { mind: 6 }, ic.name),
    () => { S.crew = S.crew.filter(x => x !== ic); say(`${ic.name} is quiet for a very long time, and then they say no. They are not cruel about it. They only cannot be the answer to anything. They go out by the gate in the afternoon, and the lab is very quiet.`, lbNone, { mind: -6 }, ic.name); }, { bonus }));
  ch.push({ t: 'Take the first dose yourself', sub: 'be sure it works', do: () => lbSelfTest(() => lbCrew(ic)) });
  ch.push({ t: 'Walk away', sub: 'do not ask this of them', do: () => glDrift(`You tell ${g.doc} that you will think about it, which both of you know is a lie. ${ic.name} does not ask why. You walk out, the two of you, and the gate shuts behind you with a very small click.`, 'No') });
  scene(`${g.doc} runs the slide twice, then calls two others to look. "Not you," she says, looking up. "But your friend. ${ic.name} has the marker. They were bitten, and they did not turn, didn't they?" ${ic.name} has gone very still. "We can make it from them. A month, perhaps two. It will hurt, and it will not kill them."`, ch, 'The Marker');
}
function lbNone() {
  const g = S.goal;
  const ch = [];
  if (S.bite) ch.push({ t: 'Be treated', sub: 'the early serum · 2 meds', cost: { meds: 2 }, do: () => lbTreat() });
  ch.push({ t: 'Contribute your supplies to the protocol', sub: '2 fuel + 2 meds', cost: { fuel: 2, meds: 2 }, do: () => say(`${g.doc} takes the fuel and the vials as if they were a transfusion. The centrifuge starts. "Eleven days," she says, "and then a week more." By the time you leave, the first batch is in the freezer, and a woman with a bitten child is already at the gate.`, () => endRun('c_cure'), { mind: 8 }, 'The Batch') });
  ch.push({ t: 'Take the experimental serum', sub: 'risky · the early batch', cls: 'dark', do: () => lbSelfTest(lbNone) });
  ch.push({ t: 'Leave to find a donor', sub: 'bring one back', do: () => glDrift(`${g.doc} gives you a sealed vial of reagent and a map, and the instructions for what to look for. "Anyone who was bitten and didn't turn," she says. "Anyone. It's a thousand to one." She does not say it is a thousand to one against. You take the map.`, 'The Search') });
  glSettle(ch, 'stay and help the team work');
  scene(`${g.doc}'s test comes back negative, and she says "I'm sorry" like a woman who has had to say it a lot. "Nobody in your party has the marker. We have an early batch, from our one donor, who died in the spring. It works if it's early, if someone's been bitten and it hasn't taken. We don't have enough to give out. We need fuel, and meds, and ideally a donor."`, ch, 'The Test');
}
function lbTreat() {
  const g = S.goal;
  scene(`${g.doc}'s hands are very steady as she preps the injection. The needle goes into the muscle of the bitten arm. The ache that follows is like a hot wire pulled through the vein. "It either takes or it doesn't," she says. "Try to hold still."`, [
    glCk('Hold on', 'nerve', 7, () => say(`The fever breaks in the night. You wake to the astonishing ordinary taste of your own mouth. The mark on your arm is still there, a ring of grey flesh. The rest is gone. ${g.doc} brings you tea and a clipboard, and does not say what she is thinking, which is that you are the first.`, () => endRun('c_cure'), { mind: 15 }, 'Hold On'),
      () => say(`It takes, and it does not take, and for three days you are somewhere in between: shaking, burning, lucid in the dark, certain of your own name. When you finally sit up, your arm is the wrong colour, and the world is very sharp. ${g.doc} says: "It's not what we intended."`, () => endRun('c_changed'), { mind: -5 }, 'Hold On'))
  ], 'The Serum');
}
function lbSelfTest(back) {
  const g = S.goal;
  const imm = S.immune;
  const ch = [];
  ch.push(imm
    ? { t: 'Inject it', sub: 'you are not like the others', cls: 'dark', do: () => say(`The needle goes in. Heat rolls through you, the same heat you felt in the fever that should have killed you. It settles. It rings. When you open your eyes, the serum has found something in your blood to talk to, and the two of them are having a long, sober conversation. You are the cure, it turns out. You always were.`, () => endRun('c_you'), { mind: 10 }, 'The Serum') }
    : glCk('Inject it', 'nerve', 9, () => say(`The needle goes in. Heat, then ice, then a long strange stillness in which you can hear your own cells arguing. When the fever lets go, days later, you are lucid, and you are not entirely what you were. Your pulse is slow. Your skin is cold. You are not turning, but you are not quite staying, either.`, () => endRun('c_changed'), { mind: -6 }, 'The Serum'),
      () => { hurt(ri(22, 34), 'sepsis'); if (S.over) return; say(`The serum does not take. Your body rejects it with a violence that startles even the doctors, and then, slowly, begins to accept something else. When the fever peaks you can feel the new quiet in your head, the old you leaving by degrees.`, () => endRun(S.crew.length ? 'd_turned' : 'd_turned_alone'), null, 'The Serum'); }));
  ch.push({ t: 'Put the syringe down', sub: 'think again', do: back });
  scene(`There is one dose of the untested serum in the case. It is lighter than a pen. ${g.truth === 'gone_wrong' ? 'Everything about this room tells you what it is made from.' : 'The team says it has never been tried on anyone without the marker.'} ${imm ? 'You have been bitten and you did not turn. Something in you is different.' : 'You are not immune. You would be guessing.'}`, ch, 'The Syringe');
}
function lbFake() {
  const g = S.goal;
  scene(`${g.place} was a furniture showroom before it was a laboratory, and it has been a laboratory for about a month. White paint covers the glass. A man in a pressed lab coat still creased from its packet greets you with open arms. "A treatment," he says, "for the first time in history. Delivery in person. Supplies are, ah, limited. We ask for modest contributions." A line of eight people wait with bags of food and jars of water.`, [
    glCk('Inspect the lab', 'wits', 8, () => { g.sawFake = true; say('The "centrifuge" is a salad spinner. The "cold room" is a chest freezer full of vials in the same handwriting. The doctor takes your elbow and steers you gently toward the exit.', lbFake2, null, 'The Lab'); }, () => say('It all looks right. That ought to worry you more than it does.', lbFake2, null, 'The Lab'), { bonus: glBonus() }),
    { t: 'Buy a vial', sub: '3 scrap', cost: { scrap: 3 }, do: lbPlacebo },
    { t: 'Walk away', do: () => glDrift('You do not argue. You do not buy. You walk away down the road with your hands in your pockets and your head full of the people in that line. You hope none of them is you.', 'Away') }
  ], g.place);
}
function lbFake2() {
  const g = S.goal;
  const ch = [];
  ch.push(glCk('Expose him to the line', 'charm', 9, () => glDrift(`You say it out loud, to the queue: salad spinner, chest freezer, same hand on every label. For a long, terrible moment nobody moves. Then an old man takes his bag back from the table, and the rest follow. The doctor is gone before they finish. They press food and water on you, and the old man grips your hand. "I knew," he says. "I knew, and I wanted it anyway."`, 'Exposed'),
    () => { hurt(ri(4, 10), 'ambush'); if (S.over) return; glDrift('They do not want to hear it. The crowd shoves you off the porch, and the doctor says, "Poor man, he is sick," in a voice of great gentleness. You leave, bruised. They will queue again tomorrow.', 'Exposed'); }, { bonus: g.sawFake ? 2 : 0 }));
  ch.push({ t: g.sawFake ? 'Take a vial anyway' : 'Buy a vial', sub: '3 scrap', cost: { scrap: 3 }, do: lbPlacebo });
  ch.push({ t: 'Leave', do: () => glDrift('You walk. Behind you the line shuffles forward, one bag at a time, one more day of hope for sale.', 'Away') });
  glSettle(ch, 'the showroom is dry, and the doctor is gone');
  scene('The doctor smiles, extremely politely. "A skeptic," he says. "Good. We welcome skeptics. Science is only skepticism with a budget." Behind him the line has gone quiet. They are watching you the way people watch a person who might ruin something.', ch, g.place);
}
function lbPlacebo() {
  say(`The vial is cold, a little cloudy, and it smells faintly of nothing. You take it in the back room, with the doctor watching, and the line, and a hope you tell yourself you do not have. You wait for something to happen. Something might.`, () => endRun('c_placebo'), { mind: 4 }, 'The Vial');
}
function lbBurned() {
  const g = S.goal;
  g.fails = g.fails || 0;
  const ch = [];
  if (!g.drive) {
    ch.push(glCk('Search the surviving offices', 'wits', 8, () => lbDrive(), () => { g.fails++; glHazard(lbBurned); }, { bonus: glBonus() }));
    ch.push(glCk('Dig through the cold vault', 'brawn', 9, () => lbDrive(), () => { g.fails++; hurt(ri(6, 14), 'collapse'); if (S.over) return; say('The ceiling comes down on a corner of the vault. You get out with a bruised back and a mouthful of ash.', lbBurned, null, 'The Vault'); }, { melee: true }));
  }
  ch.push({ t: 'Sit in the ashes', sub: 'let it end', do: () => say(`There is nothing here. There was never anything here but the hope. You sit on the steps of a building that no longer has walls and look at the sky through a roof that no longer exists, and the weight of the miles goes through you and out into the ground.`, () => endRun('c_ashes'), { mind: -8 }, 'Ashes') });
  if (!g.drive && g.fails >= 2) ch.push({ t: 'Leave', do: () => glDrift('You turn your back on it. You tell yourself it was a long way to come for a fire. You tell yourself a lot of things on the road out.', 'Away') });
  scene(`${g.place} burned. The east wing is a black bowl, windows lie in drifts of crystal, and a single chimney stands over nothing. A sign wired to the fence says SURVIVORS: ASK AT THE GATE. Someone has crossed out SURVIVORS and written NONE.`, ch, g.place);
}
function lbDrive() {
  const g = S.goal;
  g.drive = true;
  scene(`In a steel cabinet that the fire could not reach, a drive the size of your thumb lies in a nest of ash. The label, scorched at the edge, reads ARCHIVE — DONOR PROTOCOL — COPY 3. It is the only thing left. ${S.immune ? 'Somewhere in it, you suspect, is a description of someone like you.' : ''}`, [
    { t: 'Carry it away', sub: 'find someone who can read it', cls: 'special', do: () => say(`You wrap it in a rag, in a tin, in the lining of your coat. Every other thing you own is a thing you could lose. This is the only one you could not. It weighs nothing at all, and it is the heaviest thing you have ever carried.`, () => endRun('c_courier'), { mind: 6 }, 'The Drive') },
    { t: 'Bury it with the dead', sub: 'let it be', do: () => say('You dig into the ash with your hands and put it where it was, and cover it. You tell yourself that nobody is left who could read it. You tell yourself that is a mercy.', () => endRun('c_ashes'), { mind: -4 }, 'Ashes') }
  ], 'The Drive');
}
function lbGone() {
  const g = S.goal;
  const ch = [];
  ch.push(glCk('Sneak in through the loading dock', 'stealth', 9, () => say('A dock door ajar, a long dark corridor, the hum of a generator as regular as a heartbeat. You find the way down without being heard.', lbCore, null, 'The Dock'), () => { G.queue = [lbCore]; hordeScene(5, { text: 'A shape in the dark, and then a dozen, and the sound of the building waking up around you. The only way is down.' }); }, { bonus: glBonus() }));
  ch.push(glCk('Force the blast door', 'brawn', 9, () => say('The door is on a bar, and the bar is on your side. It gives with a howl of old metal. Beyond it, a stairwell going down.', lbCore, null, 'The Door'), () => { G.queue = [lbCore]; hordeScene(5, { text: 'The door gives, but not quietly, and everything on the other side of it has been waiting. The stairwell is the only way on.' }); }, { melee: true }));
  if (has('lockpicks') || perk('locks')) ch.push({ t: 'Open the service lock', sub: 'your tools', do: () => say('A service panel, a standard lock. Tools and patience. The door opens inward without a sound. Whoever built this expected nobody to need to get in.', lbCore, null, 'The Lock') });
  scene(`${g.place} is lit. Every window, every door, every sodium lamp along the fence. The generator is running, and the whole place hums at a pitch you feel in your teeth. A hundred of the dead are packed against the wire, quite still, facing the building, as if they were in church.`, ch, g.place);
}
function lbCore() {
  const g = S.goal;
  const ch = [];
  ch.push({ t: 'Burn it', sub: '2 fuel · fire', cost: { fuel: 2 }, do: () => { S.n.fires++; say('You pour it where it will do the most good. A spark, a roar, and a heat on your face like the open door of a furnace. Fire runs along the tubes. The thing in the glass makes a noise, and then stops making a noise.', () => endRun('c_destroy'), { mind: -2 }, 'Fire'); } });
  if (S.items.molotov > 0) ch.push({ t: 'Throw a molotov', sub: '1 molotov', do: () => { S.items.molotov--; S.n.fires++; say('One bottle, one arc, one very loud crash. The fire catches the tubing, then the lines, then the things in the tanks. You are already running when the floor begins to shake.', () => endRun('c_destroy'), null, 'Fire'); } });
  ch.push(glCk('Flood the cooling vaults and cut the power', 'wits', 10, () => say('You find the manual valves in a closet behind the control room, the way a plumber would. The cooling water goes into the wrong tanks. The power goes out in a great descending groan, and in the dark, every glass tank begins, slowly, to lose its glow.', () => endRun('c_destroy'), null, 'Dark'), () => { g.alarm = (g.alarm || 0) + 1; G.queue = [lbCore]; hordeScene(6, { text: 'The valve sticks, and then it does not, and the alarms that have not sounded in years begin to sound.' }); }, { bonus: glBonus() }, { dis: () => (g.alarm >= 2 ? 'The valves are seized' : '') }));
  ch.push({ t: 'Take the serum', sub: 'risky · you do not know what it is', cls: 'dark', do: () => lbSelfTest(lbCore) });
  ch.push({ t: 'Copy the data and go', sub: 'someone should know', do: () => say(`You pull the terminal's drive, and the backup, and the notebook on the desk. You do not know whether you are carrying a weapon, a warning, or a cure. You walk out through the lit corridors with it, past the tanks, past the faces in them, without looking.`, () => endRun('c_courier'), { mind: -4 }, 'The Data') });
  ch.push({ t: 'Leave it', sub: 'close the door', cls: 'dark', do: () => glDrift('You close the door and climb back out of the building without touching anything. You tell nobody. If it is here when you are gone, it is here. If it is not, you will not be the one who knows.', 'Away') });
  scene(`Below, a room of glass tanks in rows, each lit from within with a faint green, each holding something that used to be a person and is now a different sort of thing. A terminal blinks: PHASE 2 PROPAGATION — CONTAINMENT 4%. On the intercom, a recorded voice, one of the staff, very tired: "Please. If you are hearing this. Burn it."`, ch, 'The Source');
}

/* ======================================================================
   THE VOICE
   ====================================================================== */
GOALS.voice = {
  n: 'The Voice', w: 2,
  setup() {
    const g = S.goal;
    S.total = ri(90, 170);
    g.place = placeName('fort');
    g.truth = wpick([['haven', 2.2], ['cult', 2], ['trap', 1.6], ['lonely', 1.4], ['automated', 1.4]], x => x[1])[0];
    g.know = 0;
    const used = S.crew.map(c => c.name);
    g.host = pick(FIRST.filter(n => !used.includes(n)));
  },
  pitch() {
    const g = S.goal;
    return `A voice comes over the radio at the same hour every night. "Sanctuary," it says. "${g.place}. Walls, water, welcome." It is warm, and unhurried, and about ${S.total} miles away. You have learned not to trust anything that is offered for free. You have also learned that you have nothing else to believe in.`;
  },
  hud() { return `${S.goal.place} · ${glLeft()} mi`; },
  clue(fr) {
    const P = S.goal.place;
    glClue(fr, [
      { id: 'radio', r: true, t: {
        haven: `The ${P} broadcast, clean and warm: "Sanctuary. Walls, water, a doctor. We are small and we are honest. We ask you to leave your weapons at the gate and to tell us the truth." A pause, the click of a switch. "We will do the same."`,
        cult: `The ${P} signal, but the voice is a choir this time, many voices sliding in and out of harmony. "Come to the Chorus. Be quiet inside it. No more fear. No more choosing." It is lovely. Something in your jaw unclenches against your will.`,
        trap: `The broadcast again, always the same sentence, always the same cough on the third word. A friendly voice offers "hot food, hot water, and no questions", and sounds as though it learned the phrase for this.`,
        lonely: `A man's voice, hoarse from years of use: "Day one thousand four hundred and sixty-one. Weather clear. I am still here. If you can hear this, I am still here. The door is not locked." A pause. "The door is not locked."`,
        automated: `The ${P} sanctuary voice, but the pitch wobbles at the end of each loop, a tape stretching on its capstan. At the top of the hour the same cheerful sentence plays, down to the breath. You hear the breath twice in an hour and realise it is the same breath.` } },
      { id: 'traveler', t: {
        haven: `A woman with a dressed wound says she was treated for free at ${P}. "They're stiff about rules, and the soup is thin. I'd go back if I weren't looking for my brother. It's the first place that ever felt like a place."`,
        cult: `A man in a grey shirt and bare feet, smiling a smile you would pay to avoid. "You'll hear us before you see us," he says. "Everyone does. And when you hear us, you'll know." He has not blinked since you started talking.`,
        trap: `A thin man with one boot says he walked to ${P} for the "sanctuary". "They had a gate," he says. "And a nice voice. And a second gate behind the nice voice. I'd say that's all you need to know." He leaves before you can ask about the second gate.`,
        lonely: `A scavenger shrugs. "Never been inside. There's a bunker door, a dish that still turns. Nobody goes in, nobody comes out. Whoever it is, they're old by now. Or they're not anything."`,
        automated: `A man who fixes radios says the ${P} transmitter is on a timer. "Solar panel, a battery, a tape deck. I tuned it myself. Nobody's running it, friend. It's a bird singing in an empty house." You cannot decide whether to believe him.` } },
      { id: 'object', t: {
        haven: `A hand-painted trail marker at a fork: ${P} — FOOD — LEAVE GUNS AT THE GATE. Under it, a child's drawing of a sun and a wall. Someone keeps the paint fresh; the sun is a different yellow each time.`,
        cult: `A shrine at a bridge: a ring of stones, dried flowers, a cloth tied with a grey ribbon, and a bowl of ash with a tidy sign: LEAVE YOUR NAME. TAKE YOUR PEACE. Names fill the ash. Some are crossed out.`,
        trap: `A burned-out roadblock, two skeletons in a ditch with their pockets turned out. Beyond it a banner flies: WELCOME TO ${P.toUpperCase()}. It is the cleanest thing for twenty miles.`,
        lonely: `A thin line of copper wire strung through the trees, tied up with scraps of cloth, running toward a hill. Someone has been repairing it for years, mending every break with careful knots. It leads to a mound of earth with an antenna.`,
        automated: `Beneath a roadside transmitter, a technician's lunchbox, a clipboard, and a log reading "reset timer weekly". The last entry is dated sixty-one weeks ago. The tower hums on regardless.` } },
      { id: 'rumor', t: {
        haven: `A trader says ${P} "takes the weak and the broken and doesn't turn them into labour. I've seen them hand out blankets. I've seen them cry over a stray cat." He snorts. "Don't tell anyone I said it was nice."`,
        cult: `Two travelers argue over "the Chorus". One says it has a thousand members, a farm, a doctor, and a cellar nobody mentions. The other says, "You've been listening to the singing. Don't listen too long."`,
        trap: `A woman who sells salvage says the "sanctuary at ${P}" killed her brother's whole convoy. "They send the broadcast out as bait. They keep the vehicles." She spits. "They keep the people for a while, too."`,
        lonely: `An old man says the ${P} voice is a veteran in a bunker: "a widower, lost his people, now he's all by himself with a microphone." He says it kindly, like remembering a friend. "He'll be glad to see you. Glad enough to scare you."`,
        automated: `A boy at the roadside says the sanctuary voice is a ghost. "It never changes. If you ask it a question it doesn't answer. I tried every day for a week." He shrugs. "Maybe the ghost is shy."` } }
    ]);
  },
  finale() {
    G.queue = [];
    const g = S.goal;
    scene(`${g.place} sits at the end of a long gravel road, and you can hear the broadcast before you can see anything: the same warm voice, close now, coming from somewhere ahead through the trees. You have heard it every night for weeks. It sounds different out loud.`, [
      glCk('Listen at a distance first', 'stealth', 8, () => { g.scouted = true; say({
        haven: 'Smoke from a chimney, laundry on a line, a bell for dinner. Children, somewhere, arguing about whose turn it is. It is almost too ordinary to bear.',
        cult: 'A low, many-voiced hum from behind the walls. People in grey robes walk in lines in the yard. A man at the gate is smiling at nothing.',
        trap: 'Rifle barrels glint behind the parapet. A long row of vehicles with no markings. A smell of woodsmoke and old fear.',
        lonely: 'A single lit window in a hill. A thread of copper running down the slope. Nobody anywhere.',
        automated: 'No movement at all. A loudspeaker on a pole turning slowly in the wind. The voice is playing to a yard full of weeds.'
      }[g.truth], vcGo, null, 'Listening'); }, () => say('You hear the voice, and your own heartbeat, and little else.', vcGo, null, 'Listening'), { bonus: glBonus() }),
      { t: 'Walk up to the gate', sub: 'enough waiting', do: vcGo }
    ], g.place);
  }
};
function vcGo() { return ({ haven: vcHaven, cult: vcCult, trap: vcTrap, lonely: vcLonely, automated: vcAuto })[S.goal.truth](); }
function vcHaven() {
  const g = S.goal;
  scene(`${g.place} is a ring of logs, a watchtower, and a gate on a rope pull. A woman in a patched coat looks down at you and says, without hostility, "Weapons in the box. Truth in the mouth. Both required." On the tower someone has hung wind chimes made of bottle caps.`, [
    { t: 'Hand over your weapons', sub: 'honest', do: vcHavenBite },
    glCk('Keep a knife hidden', 'stealth', 9, () => { g.knife = true; say('They count weapons in the box, and you count one fewer than you gave. It is not trust. It is arithmetic.', vcHavenBite, null, 'The Box'); }, () => say('They find it, and do not make a fuss. "We\'ll hold it for you," the woman says, and that is somehow worse than a lecture.', vcHavenBite, { mind: -3 }, 'The Box'))
  ], g.place);
}
function vcHavenBite() {
  const g = S.goal;
  if (S.bite && !S.immune) {
    return scene('A man with a medical bag looks you over at the gate and the light touches your sleeve. He is gentle, and he does not have a lot of time.', [
      glCk('Hide it', 'stealth', 10, () => say('You show him the other arm and a smile. He looks at your face, which is the only place a person can lie from. "Come in," he says. "Welcome."', vcHaven2, null, 'The Gate'), () => say('He finds it, and his face does something kind and impossible. "I can\'t," he says. "I\'m so sorry. I can\'t let you in." They pass you bread and water through the bars. They do not close the hatch until you have left.', () => glDrift('You walk away from the sanctuary with a loaf of bread and a bite that will not wait. At the first bend in the road you sit down and eat it, because it was given.', 'Turned Away'), { food: 2, water: 2 }, 'Turned Away'), { bonus: glBonus() }),
      { t: 'Tell him', sub: 'be honest', do: () => say('He listens without flinching. "I can\'t let you in," he says. "I wish I could. Nobody here wants to be the person who says no." They pass you food through the hatch. You walk away from the only place that ever asked for the truth, having told it.', () => glDrift('You sit by the first bend of the road, and eat the bread, and look at the sky. You were honest, and it cost you the gate. It is a strange kind of integrity.', 'Turned Away'), { food: 2, water: 2 }, 'Turned Away') }
    ], 'The Gate');
  }
  vcHaven2();
}
function vcHaven2() {
  const g = S.goal;
  scene(`They give you soup and a bunk and a place at the long table. At dusk, as the bell rings for the gate to close, a man comes limping up the gravel road, bloody to the elbow, calling for help. The council argues. The rule is the rule: no one after dark, no exceptions, because the last time there was an exception it cost them nine people. A woman looks at you. "You're new," she says. "What would you do?"`, [
    glCk('Argue to let him in', 'charm', 9, () => { g.humane = true; say('You say it simply: a rule that cannot bend is a wall. They talk, and they listen, and at last the gate opens, a hand\'s breadth, and a man falls in and is caught. He is bitten on the leg, not the arm. They wash it, and it is clean. The council does not look at you for the rest of the night. In the morning a woman puts an extra spoon of honey in your tea.', vcHaven3, { mind: 6 }, 'The Gate'); },
      () => { say('You say it, and they listen, and they say no, gently, and the gate stays shut. You hear him outside for a while, and then you do not. Somebody pours you tea. Nobody says anything.', vcHaven3, { mind: -6 }, 'The Gate'); }),
    { t: 'Back the rule', sub: 'it keeps them alive', do: () => { g.rule = true; say('"It\'s the rule," you say. Everyone nods. The man outside calls, once, in a voice that cracks, and then stops. You tell yourself it was a hard thing and the right one. You will be telling yourself for some time.', vcHaven3, { mind: -4 }, 'The Gate'); } }
  ], 'After Dark');
}
function vcHaven3() {
  const g = S.goal;
  const ch = [];
  ch.push({ t: 'Join the community', sub: 'stay for good', cls: 'special', do: () => say('You give them your name and your skills and they write both on the wall of the long room, in chalk, under a hundred others. It is not a ceremony. It is a place at a table. It is more than the road ever offered.', () => endRun('s_haven'), { mind: 8 }, 'Welcome') });
  ch.push(glCk('Take the evening broadcast', 'charm', 7, () => say(`The woman who reads the sanctuary message every night has a bad throat. "It needs a voice," she says. "Not mine." You sit at the microphone and read the sentence, the one that brought you here, in your own voice, to everyone who is still out in the dark.`, () => endRun('s_broadcast'), null, 'The Microphone'), () => say('You freeze, and the sentence will not come, and the woman laughs, kindly. "Next time," she says. You decide to stay long enough for a next time.', () => endRun('s_haven'), null, 'The Microphone')));
  glSettle(ch, 'hold this place, with these people');
  ch.push({ t: 'Move on', sub: 'it is not for you', do: () => glDrift('You thank them and mean it. The gate swings open for you the way it never would for a stranger, and closes after you with a small, regretful sound. You walk on with the sanctuary in your pack, the thing you were looking for, which you could not stay in.', 'Onward') });
  scene('That night the camp is quiet. Someone is playing a guitar, badly, in the long room, and nobody minds. The broadcast goes out at nine, as it does every night, from a closet with a microphone and a lamp. You can stay. You could also ask to read it.', ch, g.place);
}
function vcCult() {
  const g = S.goal;
  scene(`${g.place} sings. You hear it half a mile off: not a hymn but a harmonic thing, many voices tuned to a single note. At the gate, men and women in grey robes bring bread and water and a bowl of something warm, and they smile as if smiling were a job they were good at. "Eat," they say. "You have come so far. We have been waiting." Their eyes are bright, wet, peaceful, and they do not blink enough.`, [
    { t: 'Eat and listen', sub: 'be polite', do: () => { g.ate = true; say('The bread is warm and the soup is good, and the song moves through the room like water finding a level. It gets into your chest. You feel, for the first time in months, your shoulders come down.', vcCult2, { mind: 8, food: 1 }, 'The Meal'); } },
    { t: 'Refuse the bread', sub: 'you have your own', do: () => { g.ate = false; say('"Of course," they say, and take the bowl away without any offence at all. The song continues. It continues around you, patient, like a tide that does not mind waiting.', vcCult2, null, 'The Meal'); } }
  ], g.place);
}
function vcCult2() {
  const g = S.goal;
  const b = (g.ate ? -1 : 1) + glBonus();
  scene(`At night the singing starts again, and this time you can feel it in the floor. ${S.crew.length ? S.crew[0].name + ' is sitting up in the dark with their eyes closed, swaying very slightly.' : 'You lie awake and realise you are humming.'} The song is not a cage. It is a question, asked so softly and so often that the only way to stop it is to answer.`, [
    { t: 'Sing with them', sub: 'let go', cls: 'dark', do: () => { S.n.cult++; say('You open your mouth, and the note is already there. It is not a sound you made. It is a place you were standing. For the first time in a very long time, you do not have to decide anything.', () => endRun('s_chorus'), { mind: 15 }, 'The Song'); } },
    glCk('Resist the song and look around', 'nerve', 9, () => say('You bite your tongue and walk the corridors with your hand over your ear. Behind the kitchen there is a cellar door, and the song is quieter there, and something under it is not singing at all.', vcCult3, null, 'The Cellar'), () => say('You wake with the note in your throat and an unfamiliar calm. They are around you, in a ring, singing, patient. You could not say how long you have been standing there.', vcCultTrapped, { mind: -10 }, 'The Song'), { bonus: b }),
    glCk('Slip away before dawn', 'stealth', 9, () => say('You go over the back wall before the first bell, with whoever you can get to follow. The song dwindles behind you until it is a thread of sound, then the wind. You do not feel safe until it stops sounding like an invitation.', () => endRun('s_escape'), null, 'Over the Wall'), () => vcCultTrapped(), { bonus: b })
  ], 'Night Song');
}
function vcCult3() {
  const g = S.goal;
  const ch = [];
  ch.push(glCk('Free the Quiet', 'brawn', 10, () => { g.freed = true; say('There are nineteen of them in the cellar, chained at the ankle to a rail: the ones who stopped singing. They say nothing at all. You break the rail with a bar. By the time the first robe reaches the cellar stairs, there are a dozen people at your back, walking.', () => endRun('s_escape'), { mind: 6 }, 'The Quiet'); }, () => vcCultTrapped(), { melee: true }));
  ch.push({ t: 'Burn it', sub: '2 fuel', cost: { fuel: 2 }, do: () => { g.burned = true; S.n.fires++; say('The fire takes the cellar and then the kitchen and then the long room. The singing stops in a single ragged note. You do not wait to find out what comes out of it. You go out through the smoke, with whoever can walk.', () => endRun('s_escape'), null, 'Fire'); } });
  ch.push({ t: 'Join them', sub: 'the quiet is a kind of peace', cls: 'dark', do: () => { S.n.cult++; say('You sit down among them and take the empty rail. The chain is cold. The silence is not an absence, you realise; it is a different note, held very low. The song begins again above you. You do not sing. You do not need to.', () => endRun('s_chorus'), { mind: 10 }, 'The Quiet'); } });
  scene('Down the cellar stairs, in the half-dark: nineteen people in grey, seated in a row, chained at the ankle. They do not sing. They do not speak. They do not look up. Their faces are very calm, and one of them has, at some point, stopped breathing. A robed man appears at the head of the stairs. "They chose," he says, softly. "So will you."', ch, 'The Quiet');
}
function vcCultTrapped() {
  const ch = [];
  ch.push({ t: 'Sing', sub: 'they are very gentle', cls: 'dark', do: () => { S.n.cult++; say('The ring opens to take you. It is warm in the middle. There is no fear in it at all, only the one clear note, and the sense of being, for once, in tune.', () => endRun('s_chorus'), { mind: 12 }, 'The Song'); } });
  ch.push(glCk('Fight your way out', 'brawn', 12, () => say('You go through them like a man going through a hedge. They do not fight back. They simply look at you, and the sorrow in their faces is worse than any blow. The gate is a long way away. You get there.', () => endRun('s_escape'), { mind: -8 }, 'Out'), () => say('They do not hurt you. They hold you, as gently as a parent holding a child who has woken screaming, and the song goes on, and on, and on, and then you stop thinking about the sound of your name. By dawn there is no one left who is going to answer to it.', () => endRun('d_cult'), null, 'Taken'), { melee: true }));
  ch.push(glCk('Talk your way out', 'charm', 11, () => say('"I want to sing," you say, softly, "but not yet." You say it a hundred times, in a hundred ways, with your hands open. At last a man in a grey robe nods, and the gate opens, and you are walking out, listening hard for the sound of anyone following.', () => endRun('s_escape'), null, 'The Gate'), () => say('They smile. "Of course," they say, and keep singing, and you realise that is no answer. By dawn you are part of the song, whether you sing or not.', () => endRun('d_cult'), null, 'Taken')));
  scene('They are all around you, in a ring, in the half-dark, grey robes and wet bright eyes. They do not threaten. They do not need to. The song swells, gently, and the circle shrinks, one step at a time, with the patience of a tide.', ch, 'The Ring');
}
function vcTrap() {
  const g = S.goal;
  scene(`The sanctuary at ${g.place} looks wonderful from the road. A neat wall, a flag, a woman waving. Closer in you notice the stripped skeleton of a bus beside the track, a scatter of boots, and a gate with a smaller gate behind it, the second gate, which opens in only one direction.`, [
    glCk('Look closer before going in', 'wits', 9, () => { g.noticed = true; say('The wall is built to be seen from outside and defended from inside. The woman waving is not waving to you; she is signalling. On the far side of the yard, a row of vehicles with covered plates, and no children anywhere.', vcTrapNoticed, null, 'A Closer Look'); }, () => say('It looks, to your tired eyes, exactly like what it says it is.', vcTrapIn, null, 'A Closer Look'), { bonus: glBonus() }),
    { t: 'Go in', sub: 'hot food, walls', do: vcTrapIn }
  ], g.place);
}
function vcTrapIn() {
  const g = S.goal;
  say('They take your pack "for safe-keeping." They give you hot food, hot water, a place at a long bright table. They are very good at it. At the end of the meal, someone locks the first gate, and someone else, quietly, locks the second.', vcTrapSprung, null, 'The Second Gate');
}
function vcTrapNoticed() {
  const g = S.goal;
  scene(`You know now. The voice on the radio was a lure, the gate a funnel, the second gate a lock. They have not seen you notice, and a gate that only opens inward can still be opened from the outside by someone willing to be loud.`, [
    glCk('Slip away before the second gate closes', 'stealth', 9, () => say('You turn as if you had forgotten something, and keep turning, and the road opens up in front of you. Behind you a voice calls, bright, friendly: "Everything alright?" You do not answer.', () => endRun('s_escape'), null, 'Away'), () => vcTrapSprung(), { bonus: glBonus() }),
    glCk('Warn the others arriving and break out together', 'charm', 10, () => say('There are six of them on the road behind you, ragged, grateful, almost in. You tell them in a low voice. One of them says "I knew it," and the others, one by one, turn around. The gate-woman\'s smile, for the first time, slips.', () => endRun('s_escape'), { mind: 4 }, 'Turned Around'), () => vcTrapSprung()),
    { t: 'Ambush the gatekeepers', sub: '2 ammo', cost: { ammo: 2 }, do: () => { const r = check('nerve', 10, { gun: true }); G.pendingCheck = r; if (r.ok) say('Two shots, a shout, a door. They were expecting travelers. You did not read the script.', () => endRun('s_escape'), null, 'Ambush'); else vcTrapSprung(); } }
  ], 'The Funnel');
}
function vcTrapSprung() {
  const ppl = glPeople();
  let t = 'The hand on your shoulder is polite. The ones at the door are not.';
  if (ppl.length && chance(0.5)) { const c = pick(ppl); killC(c, 'raiders', true); t += ` ${c.name} is the first to go down.`; }
  hurt(ri(10, 22), 'trap');
  if (S.over) return;
  scene(`${t} They have you in the yard now, between the walls, with four rifles and no hurry. "Nothing personal," says a man at the table, eating. "Just the economy."`, [
    glCk('Break for the wall', 'nerve', 9, () => say('You go for the part of the wall that does not have a rifle behind it. It is a stupid, hopeless plan, and it is the only one. You are over it before anyone has finished raising a gun.', () => endRun('s_escape'), null, 'Over the Wall'), () => say('The wall is a long way up. A rifle butt, a boot, the sky going sideways. Your last thought is that the paint on the sign was beautiful.', () => endRun('d_trap'), null, 'Overrun')),
    glCk('Fight', 'brawn', 11, () => say('It is ugly, and it is fast, and you are lucky. A table goes over, a rifle goes off into the roof, and you are through the first gate before anyone has decided what to do.', () => endRun('s_escape'), null, 'The Yard'), () => say('You do not get far. The yard is theirs. It is a trap, and a good one, and you are the lesson.', () => endRun('d_trap'), null, 'Overrun'), { melee: true }),
    glCk('Bargain for your life', 'charm', 10, () => say('"Everything I have," you say, and it is true, and they are practical people. They strip the pack, and the boots, and the gun. They let you walk out in your socks. It is the best deal you will ever make.', () => endRun('s_escape'), { food: -S.res.food, ammo: -S.res.ammo }, 'The Deal'), () => say('They laugh. The man at the table wipes his hands on a cloth. "Cute," he says, and that is the last word you hear.', () => endRun('d_trap'), null, 'Overrun'))
  ], 'The Yard');
}
function vcLonely() {
  const g = S.goal;
  scene(`${g.place} is not a fort. It is a mound of earth on a hillside with an antenna and a steel door with a camera over it, and a thin line of copper wire running down the slope. The intercom clicks as you come near. "Day one thousand four hundred and sixty-one," a hoarse voice says. "Weather clear. Hello. Hello. I'm sorry, it's been a while. The door is not locked."`, [
    { t: 'Open the door', do: vcLonely2 },
    glCk('Answer into the intercom', 'charm', 6, () => say('"Hello," you say. There is a long silence, and then a sound you have to think about, and it is someone crying very quietly in a room a long way from the world. "Come in," the voice says, "come in, come in."', vcLonely2, { mind: 4 }, 'The Intercom'), () => say('You say hello, and your voice cracks, and the silence on the other end is so long you think the line has died. Then the door buzzes.', vcLonely2, null, 'The Intercom'))
  ], g.place);
}
function vcLonely2() {
  const g = S.goal, H = g.host;
  const ch = [];
  if (S.res.meds >= 2) ch.push({ t: 'Treat their cough', sub: '2 meds', cost: { meds: 2 }, do: () => { g.healed = true; say(`${H} lets you look at the chest, the lungs, the gray in the lips. It is pneumonia, an old one, ready to turn. You give them what you have, and sit with them all night, and in the morning they are breathing more easily and trying to make you coffee.`, vcLonely3, { mind: 6 }, H); } });
  ch.push({ t: 'Talk with them through the night', sub: 'listen', do: () => { g.talked = true; say(`${H} has not heard another voice in a very long time. They talk about their wife, and about their daughter, and about the radio, and about the day the last voice answered and then did not. They do not stop until dawn. You do not want them to.`, vcLonely3, { mind: 6 }, H); } });
  scene(`${H} is old, thin, and very clean, in the way of someone who has made a ritual of it. Shelves of tapes, each labelled with a date. A desk with a microphone and a lamp. A guitar. A cot with one dent in the middle. ${H} coughs, and the cough is wet. "I didn't think anyone would come," they say. "I've been saying it for years, in case."`, ch, H);
}
function vcLonely3() {
  const g = S.goal, H = g.host;
  const ch = [];
  ch.push({ t: 'Stay with them', sub: 'be the answer', cls: 'special', do: () => say(`You take the other chair, the one that has been waiting for years. ${H} puts the microphone down for the first time in your hearing. "I won't need it," they say, almost laughing. "I've got someone to talk to." The wire hums in the wind. The door stays unlocked.`, () => endRun('s_lonely'), { mind: 10 }, H) });
  ch.push(glCk('Repair the antenna so the voice carries', 'wits', 8, () => { g.fixed = true; say(`It takes two days and every wire you can scavenge. ${H} holds the ladder and gives bad advice. When the lamp on the desk goes from red to green, ${H} sits down at the microphone and cannot say anything. So you say it. "Hello," you say. "If you can hear this. The door is not locked."`, () => endRun('s_broadcast'), null, 'The Antenna'); }, () => say(`The antenna sparks and falls, and ${H} laughs, a long dry delighted laugh. "Well," they say. "Now we'll have to stay."`, () => endRun('s_lonely'), null, 'The Antenna'), { bonus: glBonus() }));
  glSettle(ch, 'dig in; make the bunker a home');
  ch.push({ t: 'Leave them your supplies and go', sub: '-2 food', do: () => { addRes('food', -Math.min(2, S.res.food)); glDrift(`You leave what you can spare, on the table by the lamp. ${H} does not try to stop you. "The door isn't locked," they say, one more time. You hear the intercom click, and the voice begin again, behind you, as you climb the hill: "Day one thousand four hundred and sixty-two."`, 'Onward'); } });
  scene(`${H} will not ask you to stay. You can see them not asking. They have the whole of the next minute arranged in the shape of a quiet, polite, deserved disappointment.`, ch, H);
}
function vcAuto() {
  const g = S.goal;
  scene(`${g.place} is a radio shack on a hill with a solar panel, a battery bank, and a tape deck the size of a suitcase. The voice you walked ${S.total} miles for is coming from a loudspeaker on a pole, and it is exactly the voice: warm, patient, with a breath before "sanctuary". You walk the compound for an hour. Nobody is here.`, [
    { t: 'Search the compound', sub: 'there must be someone', do: () => { if (chance(0.5)) glHazard(vcAuto2, 1); else vcAuto2(); } }
  ], g.place);
}
function vcAuto2() {
  const g = S.goal;
  const ch = [];
  ch.push({ t: 'Let it play, and sit down', sub: 'listen to the whole loop', do: () => say('You sit on the step of the shack with your back against the door, and you let the tape play. "Sanctuary," says the warm voice. "Walls, water, welcome." It is a perfect little prayer, with nobody at the end of it. When it begins again, you find that you are almost grateful.', () => endRun('s_static'), { mind: -2 }, 'The Tape') });
  ch.push(glCk('Record your own message and set it looping', 'wits', 8, () => say('You find a fresh tape in the technician\'s drawer. You press the red key, and say it plainly: where you came from, what you saw, what a person should bring. Then you set the timer and start the loop. All night, the new voice goes out, over the dark country, a stranger\'s voice that is a little bit like yours.', () => endRun('s_broadcast'), null, 'The Message'), () => say('The deck eats your tape with a long mechanical sigh. You sit with the ruined reel in your hands and the old voice going on over your head, saying the sentence it has always said.', () => endRun('s_static'), null, 'The Tape'), { bonus: glBonus() }));
  glSettle(ch, 'the shack has panels, a battery bank, a roof');
  ch.push({ t: 'Walk on', sub: 'there is nobody here', do: () => glDrift('You switch nothing off. You leave the voice to its work. Half a mile down the road you can still hear it, warm and patient, promising a place that exists only in the saying of it.', 'Onward') });
  scene(`In the shack, a technician's journal: "Reset timer weekly. Solar's good. If you're reading this I'm gone, or I'm dead, or I gave up. I wanted it to keep saying it. I wanted somebody to hear it and to believe." The last page has a drawing of a house with a bright window.`, ch, 'The Shack');
}

/* ======================================================================
   THE SEA
   ====================================================================== */
GOALS.sea = {
  n: 'Across the Water', w: 1.5,
  setup() {
    const g = S.goal;
    S.total = ri(70, 140);
    g.endRegion = 'coast'; g.place = placeName('port');
    g.truth = wpick([['islands', 2], ['dead_island', 1.5], ['port_town', 1.5], ['ghost', 1.5]], x => x[1])[0];
    g.know = 0;
  },
  pitch() {
    const g = S.goal;
    return `Everything on land has teeth. Everyone on the radio says the safe places are on the water: an island, a ship, a harbor that still sails. ${g.place} is the last port with a marina, and it is about ${S.total} miles from here. You need a boat, fuel, and nerve, and so far you are only sure about the third.`;
  },
  hud() { return `${S.goal.place} · ${glLeft()} mi`; },
  clue(fr) {
    const P = S.goal.place;
    glClue(fr, [
      { id: 'radio', r: true, t: {
        islands: `A fisherman's voice on marine VHF: "North of the lighthouse, three miles, a green island. Fresh water, goats, nobody. I've been there. I'm telling you I've been there." He sounds like he needs to be believed.`,
        dead_island: `A woman repeating a mayday on a marine channel: "We made the island. We made the island. Don't make the island. They were already —" A burst, then only the sea.`,
        port_town: `A harbor dispatcher, bored, reads tide tables for a port that still sails: "Slip eleven open to visiting vessels. Customs by appointment. Please announce your cargo." The tide table is for today.`,
        ghost: `A garbled voice on VHF: "Ship's drifting, no engine, no one on the bridge. We have lights. We have lights. Do not board. Do not." The line cycles. A foghorn answers, very far away.` } },
      { id: 'traveler', t: {
        islands: `A weathered woman selling rope tells of a family who sailed from ${P} last spring. "A letter came back in a bottle. They'd found a place with a spring and a stone house. They said it was lonely and good."`,
        dead_island: `A man whose hands will not stop shaking says he rowed back from an island in the dead of night. There is nobody there who is still a person, he says. He asks you for a drink, and spends it quietly.`,
        port_town: `A man with a sunburnt nose and a clean shirt says ${P} has a market, a harbormaster, and "a rule about spitting on the dock." He is annoyed by it. He says it like a man who misses it.`,
        ghost: `A weeping sailor says her ship found another ship, a grey freighter, drifting. "Everyone aboard was on the deck, standing still, facing the shore. We left. We didn't take any of them. We still hear them."` } },
      { id: 'object', t: {
        islands: `In a boat shed, a hand-drawn chart with an island circled in red and the word SAFE underlined. A date: two summers back. The compass heading has been scratched out and rewritten, firmly, as if someone wanted to be sure.`,
        dead_island: `A rowboat washed up on the shingle with bullet holes in the hull. A diary in the bilge: "Day 3 — the island — we thought the quiet was peace." Every page after is blank except one word: RUN.`,
        port_town: `A buoy with a freshly painted number and a bell that rings in the swell. A harbor that keeps its buoys painted is a harbor with people. The paint is red, and still tacky.`,
        ghost: `A lifebuoy stencilled MV SORREL washed up with a line of green slime. Dead birds along the tideline in a row, all facing the sea. The air tastes faintly of something sweet and wrong.` } },
      { id: 'rumor', t: {
        islands: `A kid says you can see a light on the water at night. "Steady, like a lantern. My dad says it's a lighthouse on an island nobody ever shot at."`,
        dead_island: `A scavenger says people sailed for the islands all that first autumn, and the islands sent nothing back. "Not a note. Not a bottle. Just birds that wouldn't land on the water."`,
        port_town: `An old trader says the harbor at ${P} runs a barge market every other Saturday. "They'll take you if you've a skill and a clean record." He winks. "Records are what you say they are."`,
        ghost: `A smuggler lowers his voice: "There's a ship off ${P} that comes and goes with the tide. Lights on, nobody home. We call it the Lantern. Don't row out to the Lantern. Don't."` } }
    ]);
  },
  finale() {
    G.queue = [];
    const g = S.goal;
    g.boat = null; g.tries = 0; g.vp = 0; g.stolen = false;
    seaHarbor();
  }
};
function seaHarbor() {
  const g = S.goal;
  if (g.boat) return seaFuel();
  const ch = [];
  const pt = g.truth === 'port_town';
  if (pt) {
    ch.push(glCk('Ask the harbormaster to take you in', 'charm', 8, () => say('The harbormaster, a woman with a pencil behind each ear, listens to all of it and nods. "Skills," she says. "We always need skills. You can sleep on the quay for a week and we\'ll see." It is, you realise, the most welcome sentence you have heard since the beginning.', () => endRun('w_port'), { mind: 10 }, 'The Harbormaster'),
      () => { g.tries++; say('"We\'re full," the harbormaster says, not unkindly. "Come back when the market opens." Her eyes go to your crew, and to your pack, and away.', seaHarbor, null, 'The Harbormaster'); }, { bonus: Math.min(2, glPeople().length) }));
    ch.push({ t: 'Pay the settlement fee', sub: '3 scrap + 2 food', cost: { scrap: 3, food: 2 }, do: () => say('The harbormaster takes the payment, writes your names in a ledger, and gives you a key to a boathouse with a stove. "Welcome to the water," she says.', () => endRun('w_port'), { mind: 8 }, 'The Ledger') });
  }
  ch.push(glCk('Search the marina for a sound boat', 'wits', 8, () => { g.boat = { kind: 'sound', cap: 8 }; say('Behind a row of wrecked cruisers, in a shed with its doors rusted shut: a small sailboat with its mast stepped and its hull dry. Whoever stored her had planned to come back.', seaFuel, { mind: 4 }, 'A Sound Boat'); }, () => { g.tries++; glHazard(seaHarbor, 1); }, { bonus: glBonus() }));
  ch.push(glCk('Repair a beached wreck', 'wits', 9, () => { g.boat = { kind: 'repaired', cap: 6 }; say('A day and a half of patching, caulking, and borrowed hours. The hull is ugly. It floats. You decide that is all a boat has ever needed to do.', seaFuel, null, 'Patched'); }, () => { g.tries++; say('The hull takes the first patch, then drinks through the second. You give up the afternoon, and a good bit of your patience.', seaHarbor, { mind: -3 }, 'Not Today'); }, { bonus: (perk('mech') ? 3 : 0) + (perk('build') ? 2 : 0) + glBonus() }, { cost: { scrap: 3 } }));
  ch.push(glCk(pt ? 'Steal a skiff from the guarded dock' : 'Take the live-aboard boat at the far dock', 'stealth', pt ? 10 : 9, () => { g.boat = { kind: 'stolen', cap: 6 }; g.stolen = true; say(pt ? 'The dock guard is looking at the market. You cut the line, push off, and let the tide have her. Behind you the harbor lights go on in an orderly way.' : 'A cabin cruiser with a lantern in the cabin window and a child\'s drawing taped to the glass. The owners are asleep. You cut the line, and she drifts out. You do not look at the drawing.', seaFuel, { mind: -4 }, 'A Stolen Boat'); },
    () => { g.tries++; hurt(ri(8, 16), 'ambush'); if (S.over) return; say('A shout, a light, a dog. You get away, barely, and you do not try it again tonight.', seaHarbor, { mind: -3 }, 'Caught'); }, { bonus: glBonus() }));
  ch.push(glCk('Lash together a raft', 'brawn', 8, () => { g.boat = { kind: 'raft', cap: 3 }; say('Drums, planks, a door, nylon rope. It is not a boat. It is an argument with the sea that you will probably lose. It floats, though, and takes three.', seaFuel, null, 'A Raft'); }, () => { g.tries++; say('The raft comes apart in the shallows as you are lashing it. You laugh, because there is nothing else to do with it.', seaHarbor, { mind: -2 }, 'Not a Raft'); }, { melee: true }, { cost: { scrap: 5 } }));
  ch.push({ t: 'Strip the wrecks for scrap', sub: '+2-4 scrap, a half day', do: () => { if (chance(0.35)) { glHazard(seaHarbor, 1); } else say('You pull cleats, cables, bronze fittings, and sacks of other people\'s plans. Everything is salt-crusted and good.', seaHarbor, { scrap: ri(2, 4) }, 'Salvage'); } });
  ch.push({ t: 'Turn inland', sub: 'give up on the water', do: () => glDrift('You look at the water for a long time, and it looks at you. There is a kind of courage in turning back, and a kind in not. You choose the one with fewer waves.', 'Inland') });
  scene(pt ? `${g.place} is alive: smoke, rope-walks, a market on the quay, a harbormaster's flag. People on the docks look you over with the flat politeness of those who have been robbed before. Boats ride at the piers, and every one of them has someone watching it.` : `${g.place} is a graveyard of boats: yachts lying on their sides in the mud, cruisers sunk to the gunwales, a sailboat's mast leaning against a crane. Gulls, wind, the smell of salt and old oil. Somewhere out in the grey, if the radio was right, is somewhere to go.`, ch, g.place);
}
function seaFuel() {
  const g = S.goal;
  if (g.boat.kind === 'raft') { g.sail = true; return say('A raft needs no fuel. It needs a sail, a prayer, and a bit of a current. You rig a bedsheet on a pole.', seaLoad, null, 'The Raft'); }
  if (g.motor || g.sail) return seaLoad();
  const ch = [];
  ch.push({ t: 'Fill the tank', sub: '2 fuel', cost: { fuel: 2 }, do: () => { g.motor = true; say('The tank takes it with a sigh. The engine coughs, and then, for the first time in a long time, runs.', seaLoad, null, 'The Engine'); } });
  ch.push(glCk('Siphon fuel from the wrecks', 'brawn', 7, () => { addRes('fuel', ri(2, 4)); addRes('fuel', -2); g.motor = true; say('A hose, a mouthful of petrol, a gallon at a time. By dusk the tank is full, with a can to spare, and the taste of it is in your teeth for days.', seaLoad, null, 'Siphoning'); }, () => { hurt(ri(4, 10), 'fire'); if (S.over) return; say('The hose slips, the spark jumps, and for a second the whole stern is orange. You put it out, and you are not any richer.', seaFuel, null, 'Siphoning'); }));
  ch.push(glCk('Rig a sail', 'wits', 8, () => { g.sail = true; say('Bedsheets, rope, a boom from a derelict. It is the shape of a sail, and when the wind catches it the whole boat leans into the water as if relieved.', seaLoad, null, 'The Sail'); }, () => say('It is a sail, in the sense that a hat is a house. You will have to try again.', seaFuel, null, 'The Sail'), { bonus: (perk('mech') ? 1 : 0) + (perk('build') ? 2 : 0) }));
  scene('The boat is ready, after a fashion. What it needs now is something to move it: fuel for the engine or wind for a sail. The tanks are dry.', ch, 'The Engine');
}
function seaLoad() {
  const g = S.goal;
  const total = 1 + S.crew.length, cap = g.boat.cap;
  if (total <= cap) return say(`You load what you have: ${S.crew.length ? listNames(S.crew.map(c => c.name)) + ' and' : ''} yourself, the packs, the food, the water. The tide is turning. The harbor behind you is a long low line of things you will not miss.`, seaVoyage, null, 'Casting Off');
  const ex = total - cap;
  const ch = [];
  ch.push({ t: 'Leave the least bonded', sub: `${ex} stay ashore`, cls: 'dark', do: () => { const left = S.crew.slice().sort((a, b) => a.loy - b.loy).slice(0, ex); glLeaveBehind(left); say(`${listNames(left.map(c => c.name))} ${left.length > 1 ? 'stand' : 'stands'} on the quay as you cast off. Nobody says a word. The distance is a sentence that goes on for a long time.`, seaVoyage, null, 'Left on the Quay'); } });
  ch.push({ t: 'Draw lots', sub: 'let the sea decide', do: () => { const left = shuffle(S.crew).slice(0, ex); glLeaveBehind(left); say(`The straws come out of your fist. ${listNames(left.map(c => c.name))} draw${left.length > 1 ? '' : 's'} the short one${left.length > 1 ? 's' : ''}. There is no way to make this fair.`, seaVoyage, null, 'Lots'); } });
  ch.push({ t: 'Stay ashore with them', sub: 'no boat, no leaving anyone', do: () => glDrift('You look at the small boat and the crowd on the quay and decide that you have not come this far to choose. You unload the packs. The tide goes out without you.', 'Staying') });
  scene(`The boat takes ${cap}. You are ${total}. Everyone looks at the water, at the planks, at each other. Nobody wants to be the one to say it.`, ch, 'Too Many');
}
function seaVoyage() {
  const g = S.goal;
  addRes('food', -Math.min(S.res.food, Math.ceil(eaters() / 2)));
  addRes('water', -Math.min(S.res.water, Math.ceil(eaters() / 2)));
  say('The harbor shrinks behind the stern. Land becomes a line, then a rumor. Out here the dead cannot follow, and the silence is something you have not heard since before the beginning: a sky with nothing in it but weather. By dusk the wind has begun to pick up.', seaStorm1, { mind: 5 }, 'Open Water');
}
function seaStormChoice(label, stat, dc, o, next) {
  const g = S.goal;
  return glCk(label, stat, dc + (g.sail ? 1 : 0), () => say('You get through it by being stubborn and a little lucky, and by the next dawn the sea is merely large.', next, { mind: -2 }, 'The Storm'), () => {
    g.vp++;
    let t = 'The sea takes more than it gives. A wave comes over the stern, a rope lets go, and you spend an hour bailing in the dark with your teeth set.';
    const v = pickVictim();
    if (v !== 'me' && chance(0.5)) { killC(v, 'drown', true); t += ` ${v.name} goes over the side and is gone in the dark, and the sea closes up the place where they were.`; }
    else { hurt(ri(8, 16), 'drown'); }
    if (S.over) return;
    addRes('food', -Math.min(S.res.food, 1)); addRes('water', -Math.min(S.res.water, 1));
    say(t, next, { mind: -6 }, 'The Storm');
  }, o);
}
function seaStorm1() {
  scene('The wind comes round to the south and the sky turns the color of a bruise. Waves start to stack up, bigger and darker. You have a few minutes to decide how to meet it.', [
    seaStormChoice('Ride it out at the helm', 'nerve', 8, null, seaSquall),
    seaStormChoice('Run for the lee and drop anchor', 'wits', 8, null, seaSquall),
    seaStormChoice('Bail and brace', 'brawn', 7, null, seaSquall)
  ], 'The Storm');
}
function seaSquall() {
  const g = S.goal;
  if (g.vp >= 1 || chance(0.35)) {
    return scene('Just past midnight, with the first storm barely behind you, a second line of cloud rolls over the water, black on black. The wind rises with a long, low note. You are tired, and the boat is not what it was.', [
      seaStormChoice('Hold the course', 'nerve', 9, null, seaAfterStorm),
      seaStormChoice('Heave to and ride it', 'wits', 9, null, seaAfterStorm),
      seaStormChoice('Lash everything and pray', 'brawn', 8, null, seaAfterStorm)
    ], 'The Squall');
  }
  seaEncounter();
}
function seaAfterStorm() {
  const g = S.goal;
  if (g.vp >= 2) return say(`The last wave does not so much hit you as arrive. The mast goes, then the cabin top, and then the sea has the boat in its mouth. You are in the water and then you are on something floating, and then you are alone on a flat grey sea with nothing to look at but sky. You do not know how long it is before the light changes.`, () => endRun('w_storm'), { mind: -10 }, 'Overboard');
  seaEncounter();
}
function seaEncounter() {
  const g = S.goal;
  const t = g.truth;
  if (t === 'islands') return seaLand('islands', 'On the third morning you smell land before you see it: pine and wet earth and goat. A green island rises out of the haze, steep and small, with a white cove and a thread of smoke that is a chimney, or a cooking fire, or a promise.');
  if (t === 'port_town') return seaLand('port', 'At dawn a lighthouse swings its beam over the water and you realise it is lit. A harbor appears behind it, small and tidy, with a bell buoy and a line of fishing boats going out. People on the quay watch your boat come in with great interest and no rifles.');
  if (t === 'dead_island') return seaDead();
  return seaGhost();
}
function seaLand(kind, text) {
  const g = S.goal;
  const fin = () => { if (g.stolen) endRun('w_stolen'); else if (kind === 'islands') endRun('w_islands'); else endRun('w_port'); };
  const ch = [];
  ch.push(glCk('Bring her in through the surf', 'nerve', 8, () => say(kind === 'islands' ? 'The keel kisses sand. You are out of the boat before it stops, in water to your waist, laughing and crying with your whole body, with the dry solid ground under your boots for the first time in days.' : 'The keel kisses a stone quay and someone catches the rope. You are standing on something that does not move, and a person you have never met is asking if you have eaten.', fin, { mind: 10 }, 'Landfall'),
    () => { hurt(ri(4, 10), 'drown'); if (S.over) return; addRes('food', -Math.min(S.res.food, 1)); say('The surf has other ideas. You are rolled, scraped, spat out on the sand with half your pack in the sea. You are alive, and you are on land, and nothing else matters.', fin, { mind: 4 }, 'Landfall'); }));
  ch.push({ t: 'Anchor off and row in', sub: 'slow and safe', do: () => say('You wait for the tide, and then you row in, slowly, an oar at a time, with the whole of your tired crew watching the shore. Nobody shouts. Nobody shoots. The boat grounds softly.', fin, { mind: 8 }, 'Landfall') });
  scene(text, ch, 'Landfall');
}
function seaDead() {
  const g = S.goal;
  const ch = [];
  ch.push({ t: 'Land and search', sub: 'there might be survivors', do: () => { G.queue = [seaDead2]; hordeScene(6, { text: 'The beach is full of them, standing in the surf with their backs to you, facing the land. When the keel grates on the sand, all of them turn their heads at once.' }); } });
  ch.push({ t: 'Anchor offshore and watch', sub: 'learn what you can', do: () => say('Through the haze you see a long pier, a burnt-out hotel, a bell tower with no bell. Nothing moves except what should not. Whatever came to this island came with the first boats.', seaDead3, { mind: -5 }, 'The Shore') });
  ch.push({ t: 'Turn the boat and sail on', sub: 'away from it', do: () => seaDead3() });
  scene('An island rises out of the haze, green and pretty, and the first thing you notice is that no birds are on it. The second thing is the smoke: a dozen threads of it, from a dozen places, none from a chimney.', ch, 'The Island');
}
function seaDead2() {
  if (S.over) return;
  say('You push off the sand with a hand on the gunwale, with the dead wading after you to the waist. The sea closes between you. You do not look back, and you do not say what you saw.', seaDead3, { mind: -6 }, 'Pushing Off');
}
function seaDead3() {
  const ch = [];
  ch.push({ t: 'Sail on', sub: 'there must be something else', do: () => say(`You turn the bow toward open water, because there is nothing else you can do, and the island dwindles behind you until it is the same as the sea. By the end of the week you have stopped looking for land. You still look at the horizon, though. Out of habit.`, () => endRun('w_open'), null, 'Open Water') });
  ch.push({ t: 'Turn back toward the coast', sub: 'the land is bad, but it is known', do: () => glDrift('You turn the boat around. The land has teeth, but you know the shape of them. A long, quiet crossing, and the harbor again, and the road; you are not sure it was worth the trip, or whether any trip ever is.', 'Back') });
  scene('You are adrift in more ways than one. The island was the answer on the radio, and the answer is wrong. Nothing but open water in every direction, and the quiet noise of the wake.', ch, 'Open Water');
}
function seaGhost() {
  const ch = [];
  ch.push(glCk('Pull alongside and board', 'stealth', 9, () => say('The hull is cold and slimed with green. The ladder is down. On deck, forty people stand at the rail facing the shore, perfectly still. You slip between them like a man in a crowd, and none of them turns. In the wheelhouse, a hatch, and a bolt. You could lock it from the inside.', seaGhost2, { mind: -6 }, 'The Lantern'), () => { G.queue = [seaGhost2]; zedScene('shambler', 2, { text: 'A shape comes up out of a hatch the moment your boots touch the deck, and then another. The ship was not as empty as it looked.' }); }));
  ch.push({ t: 'Steer away', sub: 'do not board', do: () => say('You put the tiller over and watch it slide past: a huge grey freighter, lights on in every porthole, a long line of motionless people on the deck. You do not breathe until it is a speck. The sea is wide and nobody follows.', () => endRun('w_open'), { mind: -3 }, 'The Lantern') });
  scene('A ship rides on the swell, absurdly large, lit in every window, with no wake. The foghorn sounds, long and slow, and then it does it again, exactly the same. A hundred-yard line of figures stands at the rail, facing the land.', ch, 'The Lantern');
}
function seaGhost2() {
  if (S.over) return;
  const ch = [];
  ch.push({ t: 'Seal the hatches and take the ship', sub: 'the quarantine, floating', cls: 'special', do: () => say(`It takes a day to lock them all down, the hatches, the stairwells, the doors with the green lights. The ones on the deck do not notice. The ones below do not get out. You are left with a ship's worth of food and fuel, a galley, a bridge, and a sea of silence. It is not a rescue. It is a place, though.`, () => endRun('w_ghost'), { food: 4, water: 3, fuel: 3 }, 'The Quiet Ship') });
  ch.push({ t: 'Take what you can and leave', sub: 'get off', do: () => say('You strip the galley, the lockers, the fuel drums, with the sea at your back. When the boat pushes off, the great ship goes on being a ship, unhurried, drifting in its own light. You do not know where either of you is going.', () => endRun('w_open'), { food: 3, water: 2, fuel: 2 }, 'Salvage') });
  scene('Below the bridge, the ship is a city of doors. Cabins, mess halls, corridors lit and still. Behind most of the doors, something knocks, slowly, patiently, like rain starting. On the bridge there is a log, a chair, a wheel, and a lot of fuel. You could live here, if you could stand to.', ch, 'The Lantern');
}

/* ======================================================================
   THE DRIFTER
   ====================================================================== */
GOALS.drifter = {
  n: 'No Destination', w: 1.2,
  setup() { S.total = 9999; delete S.goal.endRegion; },
  pitch() { return 'There is no ship, no cure, no voice, no address. There is only the next mile, and the one after it. You have stopped asking where the road goes. You ask, instead, whether it goes on, and it does.'; },
  hud() { return 'Drifting'; },
  clue() { say('You think about where you are going, and find, with some surprise, that you are not going anywhere. You are only going.', null, null, 'Drifting'); },
  finale() { hub(); }
};

/* ======================================================================
   ENDINGS
   ====================================================================== */
const glWho = () => (S.crew.length > 1 ? '{c1} and the others' : S.crew.length ? '{c1}' : 'no one');
const glLostWho = () => (S.fallen.length ? '{lastlost}' : 'the people you meant to bring');

/* ---- Evacuation ---- */
defEnd('e_ferry', 'goal', 'The Gangway Lifts', s => `The ship is vast and ugly and smells of diesel and wet wool, and it is the most beautiful thing you have ever stood on. You stand at the rail with ${glWho()} as the harbor falls away: the cranes, the pier, the long grey line of people who were not as lucky. Below decks someone is already handing out blankets and tea, and the engines settle into a hum you will feel in your teeth for the whole voyage. Nobody knows where the ship is going, only that it is going. On the first night you sleep without a watch, and the sea rocks you like a hand.${s.bite ? ' Your arm itches under its sleeve. You do not look at it. You are on the boat.' : ''}`);
defEnd('e_ferry_alone', 'goal', 'Standing Room', s => `You board with a stub in your fist and nobody to hand a second one to. The ship is warm and crowded and kind, and every kindness is a small cruelty: a woman who gives you tea, a boy who asks if you are alone. You think of ${glLostWho()}, and the miles, and how many of them you spent on someone who is not here to see the water. At the rail, in the evening, strangers lean in, talk, share a cigarette. You are alive, and you have a bunk, and you will have to learn how to be someone with a future and no one to tell it to.`);
defEnd('e_left_behind', 'goal', 'The Ship Pulls Away', 'You reach the end of the pier in time to watch the gap open: a yard of water, then ten, then the width of the harbor. Someone at the rail looks back at you. They do not wave. The loudspeaker repeats "Seats are limited" until the wind carries it off. You sit down with your boots over the edge and do the arithmetic of every mile that brought you here. It does not come out to anything. After a while the gulls come back, and the ship becomes a grey notch, and then a rumor, and then the horizon.');
defEnd('e_seat', 'goal', 'Your Place at the Rail', 'You put the stub in {c1}\'s hand and close their fingers over it, and you let the soldiers take them up the gangway by the elbows, protesting. You stand at the fence until the ship is a smudge, and then until it is a rumor. You are not sorry. You are only very light, as if the weight you have carried all these miles has been set down in the one pair of hands you trusted with it. Somewhere out on the water is a person who is alive because of you. You turn inland, with {day} days behind you and nothing left to protect, and for the first time in a long while you are not afraid.');
defEnd('e_pier', 'goal', 'The Voice on the Pier', 'The recorder keeps its small promise to an empty harbor: seats are limited, remain in line. You switch it off, and the quiet comes up out of the water like a tide. Somebody built a voice to call people here, and it called you, and nobody came to meet you. You sit with your boots over the edge as the light goes gold and then grey. {place} was never a place. It was a direction, and you have arrived at the end of it, and the end is just water and light and no one chasing you. It is not what you wanted. It is, you notice, quite beautiful.');
defEnd('e_trap_win', 'goal', 'The Harbor Is Ours', 'By the end of the week the warehouse doors are open and the pen is a canteen. The woman with the clipboard sits in a chair with her hands tied, and nobody can decide what to do with her. The ship at the pier is a rusted hulk. The harbor, which was built to lure, becomes a harbor again. People begin to arrive, cautiously, and you stand at the gate with a clipboard of your own and a rule you make up on the spot: nobody is turned away until someone has asked what they need. You are not sure you deserve to be in charge. Nobody else seems to want it.');
defEnd('e_captive', 'goal', 'Work Shift', 'They are not cruel the way you feared; they are efficient. A number on your wrist, a bunk, a rota. You haul rope on the dock at dawn and sort arrivals\' bags by dusk, and on clear nights you can see the empty hull at the end of the pier. Somewhere out there another voice is on the radio, offering hot food and no questions, and you know the sound of the sentence. You are part of it now. Every morning you find a way to hate yourself for having believed it, and every evening you find a way to keep going anyway.');
defEnd('e_fence', 'goal', 'Inside the Fence', 'You tell yourself it is a decision, and it is. The tents become barracks and the barracks become streets, and by spring there are gardens inside the wire. The ship becomes a story told to new arrivals, a thing for children to draw in dust. You have a bed, a ration card, a job. Some evenings you go to the fence and look out at the water, and the water looks back. It is safe here. It is also a very small world, and you have started to forget how large the other one was.');
defEnd('e_gates', 'goal', 'The Gate Comes Down', 'It does not take a battle. It takes three hundred people who all learn the same thing at the same time. The sergeant, to his credit, takes his hand off his holster first. The fence comes down in pieces, hauled off by volunteers who have never been so tired or so cheerful. Some stay and some walk out onto the road, and you stand in the gap where the gate was with the wind on your face. "There was no ship," someone says. "No," you say. "But there was this." You have not been so proud of anything in years.');
defEnd('d_trap', 'death', 'A Warm Welcome', 'It is a good trap. You see the whole of its engineering at the end: the sign, the voice, the hot meal, the second gate, the rifles on the roof. Somebody wrote the sentence that brought you here and put a great deal of care into it. They did not put any into you. The paint on the sign is perfect, and it is the last thing you see, and as far as you can tell, it is not even wet.');

/* ---- Family ---- */
defEnd('f_reunion', 'goal', 'Home, of a Sort', s => `{target} holds on to you in the yard of {place} for so long that the sentries find other places to look. Later there is soup, and a cot, and a thousand questions asked in the wrong order. You tell them about the road, and about everyone you lost, and they tell you how the phones went, and the lights, and the first month. ${s.bite ? 'You do not tell {target} about your arm. There will be time, you tell yourself, and for once you are almost sure you believe it.' : 'In the night you wake and check that they are still there, and they are, and they are checking too.'} It is not the world you remember. It has one fixed point in it, though, and that is enough to navigate by.`);
defEnd('f_reunion_crew', 'goal', 'Found Family', s => `You walk through the gate of {place} with {target} on one side and ${s.crew.length > 1 ? '{c1}, {c2}, and the rest of your crew' : '{c1}'} on the other, and the sentry, after a long look, stops counting. There is a table long enough for all of you. Nobody asks who belongs to whom. {target} watches you with {c1} with a look you remember from childhood: the look of someone checking you are being looked after. You were, in the end. It was just by different people than either of you expected.`);
defEnd('f_mercy', 'goal', 'The Last Kindness', 'You say their name once, and the thing that was {target} turns its head as if from a long way off. It is quick. After, you wash their face with water from the pump and comb their hair with your fingers and bury them under the lilac, because there is always a lilac. You think you will not be able to stand up, and then you stand up. It was the right thing, and it is a thing you will carry for ever. You do not hate yourself. That is almost the worst part.');
defEnd('f_garden', 'goal', 'The Garden', s => s.bite ? 'You cannot do it, and you sit down beside {target} in the garden at {place} with your own arm aching and the fever coming up behind your eyes, and you let it. The chain on the lilac is long enough for you both to sit in the shade. You talk to them about the road, and they do not answer, and the hands lift once, as if to wave. It is not an ending you chose. It is the one you could bear.' : 'You cannot do it. You try, in the end, standing over them with the hammer, and every time you raise it they turn their face to the light and it is theirs. So you build them a place: a chain, a fence, a tarp over the lilac. You sit beside them in the evenings and tell them about your day. They do not answer. Some days the hands lift, and for a second they almost seem to listen. People in the town call you kind. You are not sure that is the word.');
defEnd('f_note', 'goal', 'What the Note Said', s => {
  const m = s.goal.mode;
  const body = m === 'kept' ? 'You carry it everywhere, against your ribs, softened by sweat and weather. On bad nights you take it out and read the same four lines.' : m === 'buried' ? 'You bury it at the foot of the cross, and cover it, and the garden accepts it without comment. The words you will keep without any paper.' : 'You sit by the grave until the light goes, telling {target} the road, mile by mile, the way you would have told them at the door.';
  return `The note says what it says. ${body} {target} was here, and was loved, and was tired, and chose where to rest. The lilac comes into bloom the week you leave. You are the only person in the world who knows what that means, and you are carrying it away with you, a small private grief that is, in its way, a kind of company.`;
});
defEnd('f_trail', 'goal', 'Three Bars and a Circle', s => `The paint goes on and on. Some marks are fresh enough to smell; others have weathered to a green you could take for moss. You do not know where it ends. You know only that someone you love is walking ahead of you, leaving a way back, and that is more than the road has given you in a long time.${s.goal.hot ? ' The ash in the last fire was warm. They cannot be far.' : ''} You shoulder your pack and follow, and the three bars and the circle appear, one after another, out of the grass.`);
defEnd('f_join', 'goal', 'Blood Is Blood', 'It is not hard, as it turns out. A rifle, a bunk, a place at the long table where {target} sits at the head and does not look at you for the first week. You tell yourself it is to keep them safe, and you tell yourself a lot of other things. By autumn you stand at the toll booth made of a school desk with a rifle on your hip, and a traveler stops in front of you and says your name, and you notice that you are not afraid of them. That is the first thing that frightens you.');
defEnd('f_fight', 'goal', 'Family Business', s => s.goal.killed ? 'You bury {target} behind the school, at dawn, with the yard emptying around you, and nobody speaks. The kneeling people walk out through the gate one at a time, looking at you the way people look at weather. You have won, in the sense that the thing is done. You hold the yard for two weeks, and you leave it to someone who is better at it. Of the person you walked all this way to find, you have only the memory of a child at a fair, and the fact of your own steady hand.' : 'You cut the ties of the kneeling people, one at a time, while {target} sits in the dust and watches. When the last one has gone through the gate, {target} gets to their feet. "Go on," they say, in a voice that does not sound like them. You do. Behind you the yard goes quiet, then loud, then quiet again. You never learn what they did next, and you have decided not to ask.');
defEnd('f_walkaway', 'goal', 'The Road Back', s => s.goal.truth === 'captive' ? 'You leave the street in front of the pharmacy with your hands empty and your mouth full of the taste of metal. There was a door and you did not go through it. You will tell yourself for years that it was impossible, and some nights it will even be true. The song from the cellar follows you for a mile, and then for ever.' : 'You walk away from {place} with your hands where the sentries can see them. {target} lets you. It is the nearest thing to a mercy they have left, and you both know it. You do not look back until the roofs are gone, and then you do, and there is nothing to see: a smudge of smoke, a skyline, a person you loved standing on some steps, becoming someone else. Some goodbyes happen while the other person is still alive.');
defEnd('f_rescue', 'goal', 'Out of the Cellar', 'You carry {target} out, or try to; they can walk, and insist on walking. By dusk you are three miles from {place}, in the shell of a gas station, with a fire you should not have lit. {target} eats slowly, as if food were a thing they had to relearn. "You came," they say. It is not a question. In the morning they are asleep with their hand wrapped round two of your fingers, like a child, and you do not move for hours, because you will not be the one who wakes them.');
defEnd('f_toolate', 'goal', 'Late by a Morning', 'The hand was still warm. You will think about that for the rest of your life. The neighbor made tea nobody drank, and at dusk you buried {target} in the yard with no ceremony but the telling. Every mile you walked was real, and every mile was worth it, and none of them was enough. You stay a night in the house, and in the morning you leave, and the road you take afterwards is a different shape than the one that brought you.');

/* ---- The Cure ---- */
defEnd('c_cure', 'goal', 'The First Batch', s => s.bite ? `The fever breaks in the night. You wake to the astonishing ordinary taste of your own mouth, and a clipboard on the end of the bed with your name at the top of a column that, as of this morning, has one entry. The mark on your arm is still there. The rest is gone. By spring, there are forty on the list. Dr. ${s.goal.doc} says "protocol," and cries, and says "protocol" again. You are the first, and for the rest of your life you will show the mark to anyone who asks.` : `The centrifuge starts on the second day, with your fuel in it, and the lab smells of ozone and coffee. Eleven days, Dr. ${s.goal.doc} says, and then a week more, and then a thing that has never existed will exist. When you leave, the first batch is in the freezer, and a woman with a bitten child is already at the gate. You do not wait to see whether it works. You walk out into the daylight lighter than you have been since the first week, with a sealed ampoule in your pack and a reason.`);
defEnd('c_donor', 'goal', 'The One Who Lived', s => { const ic = glImmuneCrew(); const n = ic ? ic.name : '{c1}'; return `${n} gives the first sample on a Tuesday, with a joke, and every Tuesday after that. It takes six weeks. You sit with them through all of it, and read aloud, and bring the soup. At the end, there are a thousand doses, and ${n} is thinner, and quieter, and entirely themselves. Nobody had known what that bite meant. Now it is the first line of a protocol. The doses go out on foot, on bicycles, in the backs of trucks, to places nobody has ever heard of, and ${n} counts them out like a child counting stars.`; });
defEnd('c_you', 'goal', 'Enough for a Thousand', s => `It takes five weeks. You lie on a cot in a white room while strangers draw what they need and thank you in low voices. Dr. ${s.goal.doc} reads to you from a paperback with no cover. On the thirty-sixth day someone puts a vial in your palm, labelled in your own handwriting: DONOR. You do not know where the thousand doses are going. You know only that, because something in your blood would not die, someone is going to wake up and not turn.`);
defEnd('c_placebo', 'goal', 'A Cloudy Little Vial', s => s.bite ? 'You drink it in the back room with the doctor watching, and the line, and a hope you tell yourself you do not have. The fever comes, and the fever goes, and you are alive in the morning with a faint mark on your arm. Whether the vial was water, or the bite was never what you feared, or your own body did some secret thing, you will never know. You keep the empty bottle on a string around your neck. It is not a cure. It is, perhaps, a good story, and some days that is a kind of medicine too.' : 'The vial is cold, a little cloudy, and it smells faintly of nothing. You hold it up to the window, and the light comes through it exactly as it comes through water. You drink it, because the line is watching, and because there is a version of you that wants it to be real. Nothing happens. Weeks later, still nothing happens, and you feel better anyway, which is its own sort of trick. You carry the empty bottle on a string around your neck.');
defEnd('c_ashes', 'goal', 'Ash and Ink', 'There is nothing here. There was never anything here but the hope. You sit on the steps of a building that no longer has walls, with the sky where the roof used to be, and the weight of all the miles goes through you and into the ground. No one is coming to check on the work. The notebooks are black confetti, the freezers are puddles of old glass, and the only thing the fire left standing is a chimney. You stay until the light is gone. Then you stand up, because that is what you have always done, and walk out through the gap in the fence.');
defEnd('c_courier', 'goal', 'Weight of a Drive', 'It weighs nothing, and it is the heaviest thing you have ever carried: a little gray plug of plastic with the shape of a cure in it, or a weapon, or a warning. You do not know who can read it. You do not know who should. You know only that you are the last person who has seen it, and you have decided to keep it alive. For the rest of your life, whenever you meet someone with a radio, a lab, a library, a school, you will tell them about it, and watch their faces, and decide. It will take years. It is, at least, a direction.');
defEnd('c_destroy', 'goal', 'Fire in the Glass', 'The fire runs along the tubes and into the tanks, and the green light in the room goes yellow, then orange, then out. The things in the glass make no sound at all, which is the worst of it. You are on the road above the building when the generator finally goes, and the whole complex goes dark for the first time in five years. Somewhere out there is another place like it, perhaps, and someone who will not stop. This one, at least, is ash. You walk away from the heat with your eyebrows singed and your hands shaking, and you do not look back, and you are very sure.');
defEnd('c_changed', 'goal', 'Lucid and Cold', 'You are lucid, and you are not entirely what you were. Your pulse is slow, your skin is cool, and the world has acquired a hard, clear, strange edge, like a photograph. You are not turning, but you are not quite staying either, and the doctors watch you with the helpless attention of people who have made a thing they do not understand. You find, to your surprise, that you can hear the dead from a long way off and that they do not want you. Some mornings you wake and the quiet inside you is like a lake. You do not know what you are. You know your name, and you hold on to it.');

/* ---- The Voice ---- */
defEnd('s_haven', 'goal', 'Sanctuary, Honestly', s => `They write your name on the wall of the long room, in chalk, under a hundred others. It is not a ceremony. It is a place at a table. In the weeks that follow you learn the rules, which are simple and strange and mostly about telling the truth, and you learn that the soup is thin and the bread is good. ${s.goal.humane ? 'The man you argued for at the gate turns out to be the one who mends the chimes. He gives you one, a bottle-cap that rings very faintly in the wind.' : s.goal.rule ? 'Sometimes you wake in the night thinking of the man outside the gate. You never speak of it, and neither does anyone else, and the gate is never locked again at dusk without a hand on the rope.' : 'You stand watch on the tower some nights, and you can see for miles, and nothing out there frightens you.'} It is not perfect. It is real, and it is honest, and you have come to the end of the road at a gate that opened.`);
defEnd('s_chorus', 'goal', 'One Note', 'You open your mouth, and the note is already there. It is not a sound you made. It is a place you were standing. The song goes through you and out into the dark, and the fear that has run beside you for {day} days finally slows and lies down. In the morning a grey robe is folded at the foot of your cot, and you feel a calm you recognise, with great clarity, as something to be afraid of. You put on the robe. You are not afraid.');
defEnd('s_static', 'goal', 'Nobody Is Home', 'The voice plays on while you sit with your back against the door. "Sanctuary. Walls, water, welcome." It is a perfect little prayer with nobody at the end of it. Somebody once thought of saying this, and they said it into a world that was no longer listening. You have been walking toward a recording of hope, and the thing is, it worked: you walked {miles} miles because of it. You do not know how to feel about that. You sit there until dark, and a while after.');
defEnd('s_lonely', 'goal', 'The Door Is Not Locked', s => `You take the other chair, the one that has been waiting for years. ${s.goal.host} puts the microphone down for the first time in your hearing. "I won't need it," they say, almost laughing. "I've got someone to talk to." The wire hums in the wind. You learn the tapes, one by one, in order. You learn how to make the coffee they like, and how to listen to the pauses. In the spring you plant something on the mound over the bunker. The door stays unlocked, and on some nights, from a long way off, you think you can hear someone coming up the hill.`);
defEnd('s_broadcast', 'goal', 'Can You Hear Me', 'The lamp on the desk goes green, and you lean toward the microphone. "Hello," you say. "If you can hear this. There is a place. You will know it when you get here." It is not entirely a lie; it is a promise you intend to make true, one voice at a time. Over the next year you learn to breathe before "sanctuary", and to say the sentence so that someone with nothing left will believe it. Somewhere far away a person turns a dial and stops, and you never find out who they are. You say it again, every night, at the same hour.');
defEnd('s_escape', 'goal', 'Out Through the Second Gate', s => s.goal.truth === 'cult' ? 'You do not stop running until the song is a thread of sound, and then the wind. It follows you in your sleep for months: the one clear note, so kind, so patient. You have a chance, now and then, to go back, and you never do. Whoever you were before the Chorus, you are still her, or him, or whoever. It is a small, hard victory, and you take it into the next town with your hands shaking.' : 'You do not stop until the walls are a smudge behind you, and then you do, and sit in a ditch and shake. Somewhere behind you the voice is still on the air, promising hot food. You tell everyone you meet, from then on. You tell them gently, and plainly, and in the same words: not that way. It is not a victory. But it is a number of people who do not walk in through the second gate.');
defEnd('d_cult', 'death', 'Taken Into the Song', 'They do not hurt you. They hold you, as gently as a parent holds a child who has woken screaming, and the song goes on, and on, and then you stop thinking about the sound of your name. By dawn there is nobody left who is going to answer to it. You are very calm. You are very warm. You are part of something, and the one clear note goes out from your throat with the others\', and somewhere in the part of you that remains, a small voice says that this is not what you meant. The song does not hear it.');

/* ---- The Sea ---- */
defEnd('w_islands', 'goal', 'Green on the Water', s => `The keel kisses the sand, and you are out of the boat before it stops, in water to your knees, laughing and crying with your whole body. There is a spring above the cove. There are goats on the hill, a stone house with a roof, a garden gone wild but not dead. Nobody lives here but the wind. You light the first night\'s fire on the beach and sit beside it${s.crew.length > 1 ? ' with {c1} and the others' : s.crew.length ? ' with {c1}' : ' alone'}, the only ${s.crew.length ? 'people' : 'person'} in a whole green world. The sea laps at the beach all night, and for once it sounds like something you could live beside.`);
defEnd('w_open', 'goal', 'The Flat Edge of Everything', 'After the first week you stop looking for land. After the second, you stop talking about it. The boat goes where the water takes it, and the water takes it on and on, under a sky that is the same size in every direction. Some nights there are stars you do not know. Some mornings there is a bird, which means land, which means nothing, since the bird does not say where. You do not know whether you are sailing toward something or merely away. You find, somewhat to your surprise, that you can live in the question.');
defEnd('w_storm', 'goal', 'What the Sea Kept', s => `The last wave does not so much hit you as arrive. When the light returns you are on a flat grey sea, with a piece of the mast for company and no sign of the boat. You hold on. You do not know how long you hold on, or whether anyone else does. Somewhere far off there might be a coast, or a ship, or the sea may simply be the sea. You think of ${s.crew.length ? '{c1}' : 'everyone you ever knew'}, and of the harbor, and of how very much water there is. You keep your face out of it, a breath at a time, which is all anyone has ever done.`);
defEnd('w_ghost', 'goal', 'The Quiet Ship', 'There are forty on the deck, still, facing the shore, and three hundred below, behind the doors, knocking, patient as rain. You live in the wheelhouse and the galley, between a locked hatch and an open sea, and eat tinned peaches, and read the log. Some nights the foghorn sounds on its own, long and slow, and you answer it, because nobody else will. It is not a rescue, and it is not a grave. It is a floating quarantine, and you are its only keeper.');
defEnd('w_stolen', 'goal', 'Someone Else\'s Boat', 'The boat grounds softly on a beach that welcomes you, and you are safe, and the safety tastes of salt and something worse. The name on the transom is not yours, and the paint on the bow still has a child\'s handprint on it. You tell yourself that the owners will have found another. You tell yourself that the sea is large. In the evenings, with the fire going and the others laughing, you find yourself looking at the water, back the way you came, waiting for a small sail that does not come. You earned this, in a sense. You also took it.');
defEnd('w_port', 'goal', 'A Harbor with a Bell', 'The harbormaster writes your name in a ledger with a pencil from behind her ear, and gives you a key to a boathouse with a stove. In the morning the bell buoy rings and the fishing boats go out, and you are standing on the quay with a mug of something hot, watching the sun come up over a world that has, for the moment, decided not to end. You are given a job: mending nets, or counting stock, or teaching the children to row. You are good at it, or you will be. {c1} is already arguing with a man about the price of rope. It is the loveliest sound you have ever heard.');

;
'use strict';
