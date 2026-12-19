/* ===== DEAD RECKONING — events: strangers, road, night, rest, rare ===== */

const VAL = { food: 1, water: 1, ammo: 0.7, meds: 3, fuel: 1.5, scrap: 0.8 };
function randLoot(n, keys) {
  const o = {}; keys = keys || ['food', 'water', 'ammo', 'scrap', 'meds', 'fuel'];
  const base = { food: [1, 3], water: [1, 3], ammo: [2, 4], meds: [1, 1], fuel: [1, 3], scrap: [1, 3] };
  for (let i = 0; i < n; i++) { const k = pick(keys); o[k] = (o[k] || 0) + ri(base[k][0], base[k][1]); }
  return o;
}
function lootLine(o) { return Object.keys(o).map(k => o[k] + ' ' + RN[k].toLowerCase()).join(', '); }
function loseSome(frac) {
  const o = {};
  ['food', 'water', 'ammo', 'scrap', 'meds', 'fuel'].forEach(k => { const n = Math.floor(S.res[k] * frac); if (n > 0) o[k] = -n; });
  return o;
}
function askNews(who) {
  const g = GOALS[S.goal.id];
  if (g && g.clue && S.goal.id !== 'drifter' && S.clue < 7) { S.clue++; G.prefix = `${cap(who)} talk, and you listen. `; g.clue(); }
  else say(`${cap(who)} know only what everybody knows: it is bad, it is getting worse, and there is a road north. You thank them anyway.`, null, { mind: 1 }, 'News');
}

/* ---------- trade ---------- */
function tradeScene(who, mood, haggled) {
  const pairs = shuffle([['water', 'ammo'], ['food', 'scrap'], ['meds', 'food'], ['ammo', 'water'], ['fuel', 'scrap'], ['scrap', 'meds'], ['food', 'ammo'], ['water', 'fuel'], ['meds', 'water'], ['scrap', 'food']]).slice(0, 3);
  const ratio = mood === 'sly' ? 1.45 : mood === 'desperate' ? 0.85 : 1.1;
  const offers = pairs.map(([A, B]) => { const recv = ri(2, 4); return { A, B, recv, pay: Math.max(1, Math.ceil(recv * VAL[B] / VAL[A] * ratio)) }; });
  const ch = offers.map(o => ({ t: `Give ${o.pay} ${RN[o.A].toLowerCase()} for ${o.recv} ${RN[o.B].toLowerCase()}`, cost: { [o.A]: o.pay }, do: () => say(pick(['A handshake, a nod, and the exchange is made.', 'You count it out twice, and so do they.', 'It is a trade like any other, except for the world around it.']), null, { [o.B]: o.recv }, 'Trade') }));
  if (!haggled) ch.push({ t: 'Haggle', sub: `Charm · ${odds('charm', 8)}%`, chk: ['charm', 8], ok: () => { say('You work them down a little. They grumble, and respect you for it.', () => tradeScene(who, 'friendly', true), null, 'Haggle'); }, no: () => say('They are not in the mood. The offer is now off the table.', null, null, 'Haggle') });
  ch.push({ t: 'Walk away', do: () => say('You thank them for their time. They shrug.', null, null, 'Pass') });
  scene(`${cap(who)} lay out what they have. It is not much, and it is the only market left.`, ch, 'Barter');
}
function recruitScene(opts, who, dc, mood) {
  const full = S.crew.length >= 8 || (S.veh && S.crew.length + 2 > VEH[S.veh.kind].seats);
  return {
    t: 'Invite them to join you', sub: full ? 'no room' : `Charm · ${odds('charm', dc)}%`, dis: () => (full ? 'No room' : ''), chk: ['charm', dc],
    ok: () => {
      const c = makeCrew(Object.assign({ loy: mood === 'desperate' ? 62 : 48 }, opts || {}));
      if (mood === 'sly') { c.secret = { k: pick(['thief', 'raider']), known: false }; c.loy -= 10; }
      addCrew(c);
      say(`${c.name} looks at the others and then at you. "Yes," they say. "Yes. We'll be good to have."`, null, { mind: 3 }, 'New Companion');
    },
    no: () => say(`They think about it, and decline. Trust is expensive, and it has been a long time since anyone was paid in it.`, null, null, 'Declined')
  };
}

/* ---------- strangers ---------- */
const STR = {};
function strangerScene(o) {
  o = o || {};
  let kind = o.kind;
  if (!kind) {
    kind = wpick([['travelers', 3], ['lone', 2.2], ['traders', 1.6], ['scavs', 1.6], ['raiders', 1 + S.day / 40], ['soldiers', 0.8], ['cult', 0.7], ['kids', 0.6], ['medics', 0.6], ['ambush', 0.6 + S.day / 50]], x => x[1])[0];
  }
  return (STR[kind] || STR.travelers)(o);
}
function ambushFight(text, cause) {
  cause = cause || 'ambush';
  scene(text, [
    { t: 'Fight', sub: `Brawn · ${odds('brawn', 9, { melee: true })}%`, chk: ['brawn', 9], o: { melee: true }, ok: () => { S.n.kills += 2; heatUp(12); say('It is short, ugly, and decided by who was more afraid. You pick through what they were carrying.', null, Object.assign(randLoot(3), { mind: -4 }), 'Won'); }, no: () => { const v = pickVictim(); woundVictim(v, ri(14, 30), cause, 0.03); if (S.over) return; say('They had the first move, and the better position. You break away, bleeding, and they let you go with your life and not much else.', null, Object.assign(loseSome(0.4), { mind: -6 }), 'Lost'); } },
    { t: 'Give them what they want', sub: 'lose about a third', do: () => say('You put down the pack. It is humiliating, and it is also quick. They back off like gentlemen and are gone.', null, Object.assign(loseSome(0.35), { mind: -5 }), 'Robbed') },
    { t: 'Run', sub: `Nerve · ${odds('nerve', 9)}%`, chk: ['nerve', 9], ok: () => say('You are quicker, and more motivated. You do not look back for two miles.', null, { mind: -3 }, 'Escaped'), no: () => { const v = pickVictim(); woundVictim(v, ri(10, 24), cause, 0.02); if (S.over) return; say('A shot, a shout, and a burning pain between your shoulders. They let you run, in the end, but they take your pack.', null, Object.assign(loseSome(0.5), { mind: -6 }), 'Shot') } }
  ], 'Ambush');
}
STR.travelers = function (o) {
  const mood = o.mood || wpick([['friendly', 3], ['desperate', 3], ['wary', 2], ['sly', 1 + S.day / 60]], x => x[1])[0];
  const who = o.who || pick(['a family of four with a hand-cart', 'two brothers sharing one rifle', 'a quiet group of five in matching rain jackets', 'an old couple and a teenage grandson', 'three nurses in stained scrubs', 'a man and his sister, thin as rails', 'a woman pushing a shopping cart of canned beans']);
  const hail = o.hail || pick(['watch you from across a field', 'come around a bend and freeze', 'call out from the shade of an overpass', 'are camped by the road with their hands raised']);
  const read = { friendly: 'They look tired but open.', desperate: 'They look half-starved, and they are looking at your pack.', wary: 'They keep one hand in a pocket.', sly: 'Their smiles come a little too quickly.' }[mood];
  const ch = [];
  if (!o.again) ch.push({ t: 'Size them up', sub: `Wits · ${odds('wits', 8)}%`, chk: ['wits', 8], ok: () => say(read + (mood === 'sly' ? ' You are quite sure something is wrong.' : ''), () => STR.travelers({ again: true, mood, who, hail }), null, 'Read'), no: () => say('You cannot tell. They are just people, as far as you can see.', () => STR.travelers({ again: true, mood, who, hail }), null, 'Unclear') });
  ch.push({
    t: 'Share what you can spare', sub: '1 food, 1 water', cost: { food: 1, water: 1 }, do: () => {
      if (mood === 'sly') return ambushFight(`They accept the food with a smile, and then the smile changes. "Now the rest," says one. Two of them have knives.`);
      S.n.helped++; moodAll(2);
      if (mood === 'desperate') return say('They eat like people who have forgotten how. One of them cries. Before you leave, they press something on you: all they have.', null, Object.assign(randLoot(1), { mind: 5 }), 'Gratitude');
      if (chance(0.5)) return say('They thank you and, over a handful of crackers, tell you what they know about the road ahead. It is useful.', () => askNews(who), { mind: 3 }, 'Gratitude');
      say('They thank you, and you part as friends. In this world, that counts.', null, { mind: 3 }, 'Gratitude');
    }
  });
  ch.push({ t: 'Trade', do: () => { if (mood === 'sly') say('They offer lopsided terms with a smile. You decline.', null, null, 'Barter'); else tradeScene(who, mood); } });
  ch.push(recruitScene(null, who, mood === 'friendly' ? 6 : mood === 'desperate' ? 5 : 8, mood));
  if (S.goal.id !== 'drifter') ch.push({ t: 'Ask about the road', do: () => { if (mood === 'sly') ambushFight('"Sure," they say, closing in. "We can tell you everything."'); else askNews(who); } });
  ch.push({ t: 'Rob them', sub: `Brawn · ${odds('brawn', 7, { melee: true })}% · cruel`, cls: 'dark', chk: ['brawn', 7], o: { melee: true }, ok: () => { S.n.cruel++; moodAll(-6); loyAll(-8); say('They were not ready. You take what is theirs, and leave them standing in the road. Nobody in your group says anything. That is how you know.', null, Object.assign(randLoot(4), { mind: -8 }), 'Taken'); }, no: () => { S.n.cruel++; const v = pickVictim(); woundVictim(v, ri(12, 26), 'duel', 0); if (S.over) return; say('They were more than they looked. You get away, bleeding, ashamed, and with nothing.', null, { mind: -8 }, 'Failed'); } });
  ch.push({ t: 'Keep your distance', do: () => say('You give them a wide berth and a short nod. Both sides are relieved.', null, null, 'Passing') });
  show({ head: 'Strangers', text: o.again ? read + ' What do you do?' : `${cap(who)} ${hail}. ${mood === 'desperate' ? 'They look as though they have not eaten in days.' : ''}`, choices: ch });
};
STR.lone = function (o) {
  const bitten = chance(0.28);
  const what = pick(['sits against a wall with a rifle across their knees', 'stands on the roof of a car, waving a tablecloth', 'is crouched in a doorway, watching a bowl of dried beans', 'drags a bad leg down the road']);
  const ch = [];
  ch.push({ t: 'Share food', sub: '1 food', cost: { food: 1 }, do: () => { S.n.helped++; say(bitten ? 'They are grateful, almost too grateful, and keep one arm tucked under their coat. You do not push.' : 'They eat slowly, like a person remembering how. "Thank you," they say, and mean it.', null, { mind: 2 }, 'Kindness'); } });
  ch.push({
    t: 'Ask them to join you', sub: `Charm · ${odds('charm', 6)}%`, dis: () => (S.crew.length >= 8 ? 'No room' : S.veh && S.crew.length + 2 > VEH[S.veh.kind].seats ? 'No seats' : ''), chk: ['charm', 6],
    ok: () => { const c = makeCrew({ loy: 55 }); if (bitten) { c.bite = { left: ri(2, 4), hidden: true }; c.secret = { k: 'bitten', known: false }; c.secretFired = true; } addCrew(c); say(`${c.name} gets up slowly. "I haven't talked to anyone in two weeks," they say. "I'd like to be with people."`, null, { mind: 3 }, 'New Companion'); },
    no: () => say('They shake their head. "No. Thank you. I do better alone."', null, null, 'Declined')
  });
  if (S.goal.id !== 'drifter') ch.push({ t: 'Ask about the road', do: () => askNews('the survivor') });
  ch.push({ t: 'Search them', sub: `Stealth · ${odds('stealth', 7)}% · cruel`, cls: 'dark', chk: ['stealth', 7], ok: () => { S.n.cruel++; say('You go through their things while they watch. They say nothing. It is possibly the worst thing you have done this week.', null, Object.assign(randLoot(2), { mind: -5 }), 'Taken'); }, no: () => { S.n.cruel++; woundVictim('me', ri(6, 14), 'duel', 0); if (!S.over) say('They notice. They are not as weak as they looked.', null, { mind: -5 }, 'Caught'); } });
  ch.push({ t: 'Leave them be', do: () => say('You back away, one hand up. They watch you go with a long, level look.', null, null, 'Passing') });
  show({ head: 'A Survivor', text: `A lone figure ${what}. ${bitten ? 'There is a dark stain on their sleeve.' : ''} They have seen you.`, choices: ch });
};
STR.traders = function () {
  const who = pick(['a pair of traders with a mule-drawn cart', 'a man with a truck bed full of mismatched goods', 'a woman who sells from a cargo bike', 'three teenagers running a bartering post out of a bus shelter']);
  const ch = [{ t: 'Barter', do: () => tradeScene(who, 'friendly') }];
  if (S.goal.id !== 'drifter') ch.push({ t: 'Ask for news', do: () => askNews('the traders') });
  ch.push({ t: 'Rob them', sub: `Brawn · ${odds('brawn', 8, { melee: true })}% · cruel`, cls: 'dark', chk: ['brawn', 8], o: { melee: true }, ok: () => { S.n.cruel++; loyAll(-6); say('You take it all. They do not fight. They look at you as if they had just seen something finally prove what they already believed.', null, Object.assign(randLoot(5), { mind: -8 }), 'Taken'); }, no: () => { S.n.cruel++; woundVictim(pickVictim(), ri(10, 22), 'duel', 0); if (!S.over) say('The traders were not alone. The guards were simply patient.', null, { mind: -6 }, 'Failed'); } });
  ch.push({ t: 'Move on', do: () => say('You nod to them. They nod back. A trade-route handshake.', null, null, 'Passing') });
  show({ head: 'Traders', text: `${cap(who)} make a business of the end of the world. They have set up in plain sight, and everything about them says: we do not want trouble, and we are ready for it.`, choices: ch });
};
STR.scavs = function () {
  const ch = [
    { t: 'Split it', do: () => say('Nobody likes it, but nobody argues. You divide the haul, and each of you walks away with a little less than you had hoped.', null, randLoot(2), 'Shared') },
    { t: 'Warn them off', sub: `Nerve · ${odds('nerve', 8)}%`, chk: ['nerve', 8], ok: () => say('You show them what you have in your hands, and what you are prepared to do with it. They back away, hands open, murmuring.', null, Object.assign(randLoot(3), { heat: 4 }), 'Cleared'), no: () => { heatUp(12); woundVictim(pickVictim(), ri(8, 18), 'duel', 0); if (!S.over) say('They do not back down. The shouting turns to something else, and the dark takes notice.', null, { mind: -4 }, 'Standoff'); } },
    { t: 'Set an ambush', sub: `Stealth · ${odds('stealth', 8)}% · cruel`, cls: 'dark', chk: ['stealth', 8], ok: () => { S.n.cruel++; S.n.kills++; say('You wait until they have done the hard work, then take it. It is efficient. It is not clean.', null, Object.assign(randLoot(5), { mind: -8, heat: 8 }), 'Ambush'); }, no: () => { S.n.cruel++; woundVictim(pickVictim(), ri(10, 22), 'ambush', 0); if (!S.over) say('They saw it coming. It does not go well.', null, { mind: -6 }, 'Failed'); } },
    { t: 'Trade information', do: () => { if (S.goal.id !== 'drifter') askNews('the other scavengers'); else say('You trade stories, directions, a few names. It all helps.', null, { mind: 2 }, 'Talk'); } }
  ];
  show({ head: 'Rivals', text: 'A second group is working the same stretch of road: scavengers, with the same hollow cheeks and the same sidelong look. Both parties stop, and both parties wait to see what the other will do.', choices: ch });
};
STR.raiders = function () {
  const crowd = ri(4, 9);
  const ch = [
    { t: 'Pay the toll', sub: 'lose about a third', do: () => say('They take it with a shrug. "Safe travels." It is such a polite sentence to follow so much humiliation.', null, Object.assign(loseSome(0.33), { mind: -4 }), 'Paid') },
    { t: 'Bluff them', sub: `Charm · ${odds('charm', 9)}%`, chk: ['charm', 9], ok: () => say('You say something about a crew a mile behind, and radios, and what the last people did to the last people who stopped you. Their leader laughs, and lets you through.', null, { mind: 2 }, 'Called It'), no: () => say('They are not buying it. They take everything.', null, Object.assign(loseSome(0.6), { mind: -6 }), 'Stripped') },
    { t: 'Fight', sub: `Nerve · ${odds('nerve', 10, { gun: true })}%`, chk: ['nerve', 10], o: { gun: true }, ok: () => { S.n.kills += 3; heatUp(25); say('The first shot decides it. You do not stop to count what it has cost. Behind the barricade there is a stash of food and ammo.', null, Object.assign(randLoot(4, ['food', 'water', 'ammo', 'ammo', 'meds']), { mind: -6 }), 'Victory'); }, no: () => { heatUp(20); const v = pickVictim(); woundVictim(v, ri(16, 32), 'raiders', 0.03); if (S.over) return; say('You hit three of them and they hit you back. You break off with what you can carry.', null, Object.assign(loseSome(0.4), { mind: -8 }), 'Beaten') } },
    { t: 'Run', sub: `Nerve · ${odds('nerve', 9)}%`, chk: ['nerve', 9], ok: () => say('You run, and they let you, with a few shots for the principle. You are not hit. You do not stop until dark.', null, { mind: -4, scrap: -1 }, 'Escaped'), no: () => { woundVictim(pickVictim(), ri(12, 28), 'raiders', 0.02); if (S.over) return; say('A hot punch in the side. You run anyway, and they let you, because the toll is already collected.', null, Object.assign(loseSome(0.5), { mind: -6 }), 'Shot'); } }
  ];
  if (S.flags.raiderHeat && S.crew.length) ch.unshift({ t: 'Give them the one they want', sub: 'the Knives know a face', cls: 'dark', do: () => { const c = S.crew.find(x => x.secret && x.secret.k === 'raider') || pick(S.crew); S.crew = S.crew.filter(x => x !== c); S.n.betrayed++; S.n.cruel++; loyAll(-20); say(`You do not say a word. You do not have to. ${c.name} knows, and walks forward with their head high. The raiders let the rest of you go.`, null, { mind: -14 }, 'Traded'); } });
  show({ head: 'Raiders', text: `${crowd} figures step out from behind a jackknifed truck, rifles slung, easy and unhurried. A woman at the front smiles like a person selling insurance. "Road's closed," she says. "Toll is open."`, choices: ch });
};
STR.ambush = function () { STR.travelers({}); };
STR.soldiers = function () {
  const ch = [
    { t: 'Play it as civilians', sub: `Charm · ${odds('charm', 8)}%`, chk: ['charm', 8], ok: () => say('You answer every question like a citizen. They wave you on, and one of them, tiredly, hands you a ration pack. "Stay off 9."', null, { food: 2 }, 'Cleared'), no: () => say('They are not satisfied. They go through your packs with practiced hands and take what they want.', null, Object.assign(loseSome(0.3), { mind: -4 }), 'Searched') },
    { t: 'Offer medical help', sub: '1 meds', cost: { meds: 1 }, do: () => { S.n.helped++; say('One of them has a wound that has stopped being a wound and become a problem. You treat it. In return, their sergeant gives you ammunition and a route that skirts the worst of it.', null, { ammo: 4, mind: 3 }, 'Gratitude'); S.progress += 4; S.miles += 4; } },
    { t: 'Hide', sub: `Stealth · ${odds('stealth', 8)}%`, chk: ['stealth', 8], ok: () => say('You wait in a drainage ditch while their boots go by. When you rise, the checkpoint is behind you.', null, { mind: -2 }, 'Unseen'), no: () => { woundVictim(pickVictim(), ri(8, 18), 'ambush', 0); if (!S.over) say('A shout, a flash. They are jumpy, and they shoot first. You get away with a graze and a lot of adrenaline.', null, { mind: -5 }, 'Shot At'); } }
  ];
  if (S.goal.id !== 'drifter') ch.push({ t: 'Ask about the evacuation', do: () => askNews('the soldiers') });
  show({ head: 'Checkpoint', text: 'Four soldiers in mismatched uniforms hold a sandbag checkpoint. Their rifles are up, their faces are young, and they are making up the rules as they go.', choices: ch });
};
STR.cult = function () {
  const ch = [
    { t: 'Accept their hospitality', sub: 'Wits · looks for the catch', chk: ['wits', 7],
      ok: () => { S.n.cult++; say('They feed you, and the food is real. They sing, and the song is not entirely wrong. Something about the way they watch you eat is. You leave before dawn with all of your people.', null, { food: 3, water: 3, hp: 10, mind: 3 }, 'Hospitality'); },
      no: () => { S.n.cult++; const c = crewRand(x => !isDog(x) && x.loy < 70); if (c) { S.crew = S.crew.filter(x => x !== c); say(`You wake with a thick head and a missing pack. ${c.name} has chosen to stay. They look happy, and that is the worst part.`, null, Object.assign(loseSome(0.25), { mind: -8 }), 'Taken In'); } else say('You wake with a thick head and a missing pack. Whatever was in the soup took your good sense for a night.', null, Object.assign(loseSome(0.25), { mind: -6 }), 'Drugged'); } },
    { t: 'Politely refuse', do: () => say('They bow, and bless you, and keep singing. It follows you a mile down the road.', null, { mind: -1 }, 'Declined') },
    { t: 'Burn their sign', sub: 'loud', cls: 'dark', do: () => { heatUp(15); S.n.cruel++; say('It takes an inglorious minute to catch. They watch you do it and sing a little louder. The smoke is visible for miles.', null, { mind: 1 }, 'Smoke') } }
  ];
  if (S.goal.id === 'voice') ch.push({ t: 'Ask who broadcasts the sanctuary signal', do: () => askNews('the congregation') });
  show({ head: 'The Congregation', text: 'Robed figures stand in the yard of a white church, singing a hymn that is slightly out of tune. A woman steps toward you, smiling the way people smile in brochures. "You must be hungry," she says. "Come. There is room."', choices: ch });
};
STR.kids = function () {
  const n = ri(2, 3);
  const ch = [
    { t: 'Take them in', sub: S.crew.length >= 7 ? 'no room' : 'two more mouths', dis: () => (S.crew.length >= 7 ? 'No room' : S.veh && S.crew.length + 2 > VEH[S.veh.kind].seats ? 'No seats' : ''), do: () => { const c = makeCrew({ age: 'child', loy: 75, noSecret: true }); addCrew(c); S.n.helped++; mind(4); say(`${c.name} takes your hand, and does not let go. The others follow, one at a time. You have just doubled your responsibilities and halved your chances, and you do not regret a second of it.`, null, null, 'Found'); } },
    { t: 'Leave them supplies', sub: '2 food, 2 water', cost: { food: 2, water: 2 }, do: () => { S.n.helped++; say('You leave what you can on the step. You watch from a distance until a small hand takes it. It is not enough. It is what you have.', null, { mind: 2 }, 'Kindness'); } },
    { t: 'Walk away', do: () => { mind(-4); say('You walk. You do not look back. You think about it every day for a week.', null, null, 'Walking Away'); } }
  ];
  show({ head: 'Children', text: `${n} children are huddled behind a stack of shopping carts in an empty lot, silent and wide-eyed. The oldest cannot be more than eleven. She has a kitchen knife in both hands, and she is shaking.`, choices: ch });
};
STR.medics = function () {
  const ch = [
    { t: 'Get treated', sub: '2 food or 2 ammo', dis: () => (S.res.food >= 2 || S.res.ammo >= 2 ? '' : 'Nothing to pay with'), do: () => { if (S.res.food >= 2) addRes('food', -2); else addRes('ammo', -2); treatAll(); say('The clinic is a church basement, and the doctor is a tired vet. She stitches, scrubs, and prescribes the one thing she has: rest. You feel years better.', null, { mind: 4 }, 'Healed'); } },
    { t: 'Give them medicine', sub: '2 meds', cost: { meds: 2 }, do: () => { S.n.helped++; say('They look at you as if you had handed them the moon. "God bless you," says the vet. She means it as a fact.', null, { food: 3, water: 3, ammo: 2, mind: 5 }, 'Gratitude'); } }
  ];
  if (S.goal.id !== 'drifter') ch.push({ t: 'Ask what they have heard', do: () => askNews('the clinic staff') });
  ch.push({ t: 'Move on', do: () => say('You nod. They nod. A clinic like that deserves to be left alone.', null, null, 'Passing') });
  show({ head: 'The Clinic', text: 'A hand-lettered sign in front of a church basement: FREE CLINIC. NO WEAPONS INSIDE. A line of three people waits patiently on the steps, as if there were still forms to fill out.', choices: ch });
};
STR.squatters = function (o) {
  const site = o.site;
  const ch = [
    { t: 'Back off', do: () => say(`You back away from ${site.name}. They watch you go, wary, protective. The world is full of people defending small things.`, null, null, 'Retreat') },
    { t: 'Bargain', sub: `Charm · ${odds('charm', 7)}%`, chk: ['charm', 7], ok: () => say('You offer a trade, and they accept. Not a lot, but a fair share of what they have gathered.', null, randLoot(3), 'Bargain'), no: () => say('They do not trust you. Nobody ever does. The door closes.', null, null, 'Refused') },
    { t: 'Push in', sub: `Brawn · ${odds('brawn', 8, { melee: true })}%`, chk: ['brawn', 8], o: { melee: true }, ok: () => { S.n.cruel++; S.n.kills++; say('A brief ugly struggle. They did not want it either. Afterward you find their stash in a bathtub under a blanket.', null, Object.assign(randLoot(4), { mind: -7 }), 'Taken'); }, no: () => { woundVictim(pickVictim(), ri(10, 22), 'duel', 0); if (!S.over) say('They hit you with something heavy and a lot of conviction. You are in the street before you realize you are on your back.', null, { mind: -4 }, 'Thrown Out'); } }
  ];
  if (bestGun()) ch.splice(2, 0, { t: 'Threaten them with a gun', sub: `Nerve · ${odds('nerve', 7, { gun: true })}% · cruel`, cls: 'dark', chk: ['nerve', 7], o: { gun: true }, ok: () => { S.n.cruel++; say('They hand it over in a quick, practiced silence. The look on the older man\'s face is a thing you will carry.', null, Object.assign(randLoot(3), { mind: -6 }), 'Taken'); }, no: () => { heatUp(8); say('They call your bluff, or perhaps they just mean it more than you do.', null, { mind: -3 }, 'Called'); } });
  show({ head: 'Occupied', text: `You are not the first. Someone has made ${site.name} a home: boarded windows, a patch of green in a window box, laundry on a line. A voice from inside says, "That's far enough."`, choices: ch });
};

/* ---------- road events ---------- */
const E = (id, k, w, o, run) => EVENTS.push(Object.assign({ id, k, w, run }, o || {}));

E('z_shamblers', 'road', 5, { heat: 80 }, () => { const n = ri(1, 2 + Math.floor(REG().z / 2)); zedScene('shambler', n); });
E('z_runner', 'road', 2.4, { when: () => S.day >= 4, heat: 70 }, () => zedScene('runner', ri(1, 2)));
E('z_bloater', 'road', 1.5, { when: () => S.day >= 5 }, () => zedScene('bloater', 1));
E('z_screamer', 'road', 1.3, { when: () => S.day >= 7 }, () => zedScene('screamer', 1));
E('z_brute', 'road', 1.0, { when: () => S.day >= 12, heat: 60 }, () => zedScene('brute', 1, { noSneak: false }));
E('z_crawler', 'road', 1.2, { reg: ['suburb', 'city', 'town', 'industrial'] }, () => zedScene('crawler', ri(1, 3), { text: 'A hand shoots out of a storm drain and closes on your ankle. Something is crawling out of the dark underneath the street.' }));
E('horde', 'road', 1.4, { when: () => S.day >= 6, heat: 40 }, () => hordeScene(ri(4, 9)));
E('stranger', 'road', 6, {}, () => strangerScene());
E('raiders', 'road', 1.2, { when: () => S.day >= 3, reg: ['highway', 'town', 'industrial', 'suburb'] }, () => strangerScene({ kind: 'raiders' }));

E('car', 'road', 3, { reg: ['highway', 'suburb', 'town'] }, () => {
  const bad = chance(0.25);
  scene(pick(['A sedan with the driver\'s door open and the dome light long dead.', 'A minivan, windows fogged, sitting low on its tires.', 'A pickup with a tarp across the bed, tied down carefully by someone who never came back.']) + (bad ? ' Something about it feels staged.' : ''), [
    { t: 'Search the car', sub: `Wits · ${odds('wits', 6 + (bad ? 3 : 0))}%`, chk: ['wits', 6 + (bad ? 3 : 0)], ok: () => say('Behind the seat, a duffel, a toolbox, and a half-eaten bag of pretzels: the debris of a person who meant to come back.', null, randLoot(3), 'Salvage'), no: () => { if (bad) { woundVictim('me', ri(8, 16), 'boobytrap', 0); if (!S.over) say('A tripwire connected to the door. It does not kill you. It is not meant to. It is meant to be heard.', null, { heat: 14, mind: -3 }, 'Trap'); } else say('Nothing but glass, a baby seat, and a smell you do not examine.', null, { mind: -2 }, 'Empty'); } },
    { t: 'Siphon the tank', sub: `${has('crowbar') ? 'Crowbar' : 'Wits'} · fuel`, chk: ['wits', 5], o: { bonus: has('crowbar') ? 2 : 0 }, ok: () => say('You rig the hose and suck a mouthful of gasoline before the liquid flows. It tastes like a bad idea. It is worth it.', null, { fuel: ri(2, 4), mind: -1 }, 'Siphoned'), no: () => say('Dry. Somebody else got here first.', null, null, 'Dry') },
    { t: 'Leave it', do: () => say('Some things are better left unopened.', null, null, 'Passing') }
  ], 'Abandoned Vehicle');
});
E('roadblock', 'road', 1.6, { reg: ['highway', 'town', 'industrial'], when: () => S.day >= 2 }, () => {
  scene('A roadblock: two cruisers and a bus, parked end to end. Whoever built it did a good job. Whoever manned it is gone. The windows are broken from the inside.', [
    { t: 'Search the cruisers', sub: `Stealth · ${odds('stealth', 7)}%`, chk: ['stealth', 7], ok: () => say('Shotgun shells in the glove box, an unopened case of water, and a mug of coffee that has become a geological specimen.', null, { ammo: ri(2, 5), water: ri(1, 3), mind: -1 }, 'Salvage'), no: () => { zedScene('shambler', ri(1, 2), { text: 'A cruiser door swings open. Whoever sat inside did not leave. It is not sitting any more.' }); } },
    { t: 'Check the bus', sub: `Nerve · ${odds('nerve', 8)}%`, chk: ['nerve', 8], ok: () => say('Inside, rows of seats, and the evidence that people held out here for weeks. Their supplies are still in the seats.', null, Object.assign(randLoot(4), { mind: -4 }), 'Salvage'), no: () => { hordeScene(ri(3, 5), { text: 'The bus was full, or rather it is now. Something inside begins to bang on the windows, and then something else answers.' }); } },
    { t: 'Find another way around', do: () => say('A long detour through a drainage ditch and over a field. It costs you time, but not much else.', null, { mind: -1 }, 'Detour') }
  ], 'Roadblock');
});
E('river', 'road', 1.6, {}, () => {
  scene('A river cuts across your route, brown and fast. The bridge is half-fallen, its far span a ramp into the water. It would be so easy to turn back.', [
    { t: 'Ford it', sub: `Brawn · ${odds('brawn', 8)}%`, chk: ['brawn', 8], ok: () => say('Cold to the thighs, a slow, braced shuffle, a hand for everyone behind you. On the far bank you shake like a dog and laugh.', null, { mind: 2 }, 'Across'), no: () => { woundVictim(pickVictim(), ri(8, 22), 'drown', 0); if (S.over) return; say('The current takes you, and takes something else too: a pack, a boot, a bag.', null, { food: -1, scrap: -1, mind: -3 }, 'Swept'); } },
    { t: 'Build a raft', sub: '2 scrap', cost: { scrap: 2 }, do: () => say('A few barrels, a few planks, and a great deal of hope. It floats, mostly. The crossing takes an hour and feels like a week.', null, { mind: 1 }, 'Afloat') },
    { t: 'Walk upstream for a crossing', do: () => { S.progress = Math.max(0, S.progress - 4); say('A long walk, a rail bridge, and a nervous tightrope walk across it. You lose some ground, but the crossing is dry.', null, { mind: -2 }, 'Detour'); } }
  ], 'River');
});
E('weather', 'road', 1.2, { when: () => S.weather === 'storm' || S.weather === 'rain' }, () => {
  scene('The sky opens: wind first, then lightning, then a wall of rain. In seconds the road is a river.', [
    { t: 'Shelter and wait', do: () => say('A bus stop, a culvert, an old carport. You wait out the worst with your knees to your chest. The rain sings on the roof.', null, { water: ri(2, 5), mind: -1 }, 'Shelter') },
    { t: 'Push through', sub: `Nerve · ${odds('nerve', 8)}%`, chk: ['nerve', 8], ok: () => { S.progress += 3; S.miles += 3; say('Drenched, shivering, and thoroughly alive. The storm hides everything: your sound, your scent, your shape.', null, { water: ri(2, 4), mind: 2 }, 'Through'); }, no: () => { hurt(ri(5, 12), 'cold'); if (!S.over) say('You slip, and you fall, and a streak of lightning shows you everything in the world at once. You wait it out, battered.', null, { mind: -3 }, 'Battered'); } }
  ], 'Storm');
}); // weather
E('cache', 'road', 1.4, {}, () => {
  scene('A tin cache tucked under a loose floorboard, behind a hand-painted sign: TAKE WHAT YOU NEED. LEAVE WHAT YOU CAN. There is a small ledger beside it, and a pen.', [
    { t: 'Take what you need', do: () => say('You take a little, enough, not more, and you feel strangely virtuous.', null, randLoot(2), 'Cache') },
    { t: 'Take it all', cls: 'dark', do: () => { S.n.cruel++; say('Someone, somewhere, has just had their kindness spent for them. You carry it all away.', null, Object.assign(randLoot(5), { mind: -3 }), 'Greed'); } },
    { t: 'Leave something', sub: '1 scrap', cost: { scrap: 1 }, do: () => { S.n.helped++; say('You write your name in the ledger. Maybe somebody will read it.', null, Object.assign(randLoot(2), { mind: 4 }), 'Paid Forward'); } }
  ], 'The Cache');
});
E('deer', 'road', 1.2, { reg: ['woods', 'farmland'] }, () => {
  const g = bestGun();
  scene('A doe steps out of the tree line, ears turning, unhurried. For an absurd second you are overcome by how beautiful she is. Then you remember how long it has been since you ate meat.', [
    { t: g ? 'Take the shot' : 'Try with what you have', sub: g ? '1 ammo' : `Stealth · ${odds('stealth', 9)}%`, cost: g ? { ammo: 1 } : null, chk: ['stealth', g ? 5 : 9], o: { bonus: perk('hunter') ? 2 : 0, gun: !!g }, ok: () => { if (g && !GEAR[g].quiet) heatUp(10); say('One breath, one trigger. A heavy, clean weight on the ground. You are very quiet while you dress it, and very grateful.', null, { food: ri(6, 9), mind: 3 }, 'Venison'); }, no: () => say('The animal is gone before your hand moves. A white flag of a tail in the trees.', null, null, 'Missed') },
    { t: 'Let her go', do: () => say('She flicks an ear and vanishes. You will think about her tomorrow.', null, { mind: 4 }, 'Letting Go') }
  ], 'Deer');
});
E('stray_dog', 'road', 1.0, { when: () => !S.crew.some(isDog) && S.crew.length < 8 }, () => {
  scene('A dog watches you from the far side of a collapsed fence: thin, wary, collar still on. It does not run. It does not come closer, either.', [
    { t: 'Offer food', sub: '1 food', cost: { food: 1 }, chk: ['charm', 6], ok: () => { const d = makeCrew({ dog: true }); addCrew(d); say(`It takes the offering with a delicate snap, eats, and then sits down next to you, as if this had been the plan all along. Its tag reads ${d.name}.`, null, { mind: 6 }, 'A Friend'); }, no: () => say('It takes the food, and bolts. You cannot blame it.', null, null, 'Shy') },
    { t: 'Leave it', do: () => say('It watches you go. You feel its eyes on your back for a long time.', null, { mind: -1 }, 'Passing') }
  ], 'A Dog');
});
E('graffiti', 'road', 1.5, {}, () => {
  const t = pick([
    ['In red on a concrete wall: NOT ALL OF THEM ARE DEAD. NOT ALL OF US ARE ALIVE. A little lower, in different handwriting: WORD.', { mind: -3 }],
    ['A mural of a child\'s drawing, enlarged by someone with spray cans: a house, a sun, three smiling stick figures. A hundred yards later you are still carrying it.', { mind: 3 }],
    ['A list, by name, on the side of a barn: forty-one of them. Every one is struck through. The last line says: SORRY.', { mind: -4 }],
    ['An arrow, and below it: WATER 1 MI. FRIENDLY. PLEASE KNOCK. You follow it, because you have to follow something.', { water: 3 }],
    ['A sign hand-painted on a door: THE DEAD CAN\'T READ. NEITHER CAN THE LIVING THAT COME THROUGH HERE. TURN BACK.', { mind: -1 }]
  ]);
  say(t[0], null, t[1], 'The Wall');
});
E('wildfire', 'road', 0.9, { when: () => S.season === 1 || S.season === 2, reg: ['woods', 'farmland', 'suburb'] }, () => {
  scene('The horizon has gone orange and brown. You smell it before you see it: a wall of smoke, creeping, fed by a wind with no particular opinion of you.', [
    { t: 'Run perpendicular', sub: `Nerve · ${odds('nerve', 8)}%`, chk: ['nerve', 8], ok: () => say('You run until your lungs are raw, sideways to the fire, and then you are out of it, in clean air, coughing, alive.', null, { mind: -3 }, 'Outrun'), no: () => { hurt(ri(10, 22), 'fire'); if (!S.over) say('The wind shifts. A hot, blinding second. You stumble out with singed hair and a wheeze that will last for days.', null, { mind: -5 }, 'Scorched'); } },
    { t: 'Detour around it', do: () => { S.progress = Math.max(0, S.progress - 3); say('A long, careful loop around the smoke. Hours lost, but you are not on fire.', null, { water: -1 }, 'Detour'); } }
  ], 'Wildfire');
});
E('dying_traveler', 'road', 1.2, {}, () => {
  scene('A traveler lies in the weeds by the road, gray-faced, with a pack open beside them. They are breathing in shallow sips. They look at you, and then at your bag.', [
    { t: 'Give medicine', sub: '1 meds', cost: { meds: 1 }, do: () => { S.n.helped++; say('You do what you can. They hold your sleeve, thank you, and a little later they sleep. By the time you go, their pack is yours: they insisted.', null, Object.assign(randLoot(3), { mind: 4 }), 'Mercy'); } },
    { t: 'Sit with them', do: () => { S.n.helped++; say('You stay until the end. They tell you a name, a street, a message for a person. You write it down. You do not know if you will ever deliver it.', null, { mind: -2 }, 'Company'); } },
    { t: 'Take their pack', cls: 'dark', do: () => { S.n.cruel++; say('They do not stop you. They watch you take it. That is the thing you will remember.', null, Object.assign(randLoot(3), { mind: -8 }), 'Taken'); } }
  ], 'Dying');
});
E('noise', 'road', 1.4, {}, () => {
  scene('A sound from inside a nearby building, a thump and then a series of smaller ones. It could be a person. It could be a cat. It could be a whole family of things.', [
    { t: 'Investigate', sub: `Stealth · ${odds('stealth', 7)}%`, chk: ['stealth', 7], ok: () => { if (chance(0.5)) say('A radio, left on a timer, speaking in a language nobody recognizes. You turn it off. The silence feels a lot like grief.', null, { scrap: 1, mind: -2 }, 'Radio'); else say('A raccoon, in a pantry. It looks at you with all the reproach in the world. The pantry is full.', null, { food: ri(2, 3), mind: 2 }, 'Raccoon'); }, no: () => zedScene('shambler', ri(1, 2), { text: 'You find the source: not an animal, and not at all friendly.' }) },
    { t: 'Go around', do: () => say('You swing wide, a long, quiet curve. Whatever it was, you do not meet it.', null, null, 'Avoided') }
  ], 'A Noise');
});
E('tableau', 'road', 1.5, {}, () => {
  scene(pick(['A kitchen, a table set for four, the food on the plates black and sunken. Two of the chairs have been pulled back.', 'A car in a ditch, a woman in the driver\'s seat and a child in the back, both seatbelted, both still. A sign on the dash: ALL OK.', 'A schoolroom with rows of desks, and a message on the board in a teacher\'s careful hand: WE WENT TO THE GYM. A line below: THE GYM WAS NOT SAFE.']) + ' You know better than to linger, but something in you wants to.', [
    { t: 'Give them a burial', sub: 'a day lost, mind up', do: () => { S.n.helped++; moodAll(2); say('It takes a long afternoon, and a shovel, and a few words that you only half remember. You are tired in a clean way.', null, { mind: 6 }, 'Buried'); } },
    { t: 'Search for supplies', sub: `Stealth · ${odds('stealth', 6)}%`, chk: ['stealth', 6], ok: () => say('You work around them, careful, apologetic. The pantry is a small gift.', null, Object.assign(randLoot(3), { mind: -3 }), 'Salvage'), no: () => say('You cannot do it. You walk out without taking anything.', null, { mind: -3 }, 'Walked Out') },
    { t: 'Move on', do: () => say('You close the door softly. You do not know why.', null, null, 'Passing') }
  ], 'A Room');
});
E('working_car', 'road', 0.9, { when: () => !S.veh && S.day >= 3, reg: ['highway', 'suburb', 'town', 'industrial'] }, () => {
  const kind = pick(['car', 'car', 'truck', 'van', 'moto']);
  scene(`A ${VEH[kind].n}, keys in the ignition, fuel gauge hovering over a quarter. The owner is not in evidence. The battery is dead but the engine is clean.`, [
    { t: 'Try to start it', sub: `Wits · ${odds('wits', 7, { bonus: perk('mech') ? 3 : 0 })}%`, chk: ['wits', 7], o: { bonus: perk('mech') ? 3 : 0 }, ok: () => { S.veh = { kind, cond: ri(45, 85) }; say(`A cough, a stutter, and the engine catches. You laugh out loud, a thing you had forgotten was possible. The ${VEH[kind].n} is yours. You have wheels.`, null, { fuel: ri(1, 3), mind: 6 }, 'Wheels'); }, no: () => say('It turns over and fails to catch. You give it an hour, then another. Eventually you give up.', null, { mind: -2 }, 'Dead') },
    { t: 'Leave it', do: () => say('Too much trouble. You walk on.', null, null, 'Passing') }
  ], 'Wheels');
});
E('breakdown', 'road', 3, { when: () => S.tmp.drove && S.veh && S.veh.cond < 72 }, () => {
  scene(`The engine coughs, shudders, and dies in a cloud of steam. The ${VEH[S.veh.kind].n} rolls to a stop in the middle of the road, and the silence rushes in.`, [
    { t: 'Fix it', sub: `Wits · ${odds('wits', 8, { bonus: perk('mech') ? 4 : 0 })}%`, chk: ['wits', 8], o: { bonus: perk('mech') ? 4 : 0 }, ok: () => { S.veh.cond = Math.min(100, S.veh.cond + 20); say('Hands in grease, a hose clamped, a lot of language. It starts.', null, { scrap: -1 }, 'Running'); }, no: () => { S.veh.cond = Math.max(5, S.veh.cond - 15); heatUp(10); say('Hours of work and a lot of noise. It runs again, but it is a different sort of vehicle now.', null, { scrap: -2, mind: -3 }, 'Barely') } },
    { t: 'Push on foot', do: () => { S.veh = null; say('You leave it by the roadside, door open, like all the others. Some part of you says goodbye.', null, { mind: -5 }, 'Left Behind'); } }
  ], 'Breakdown');
});
E('crash', 'road', 1.4, { when: () => S.tmp.drove && S.veh }, () => {
  scene('Something steps out of the grey: a body, a deer, a pale and sudden shape on the road. You have a half-second to decide.', [
    { t: 'Swerve', sub: `Nerve · ${odds('nerve', 8)}%`, chk: ['nerve', 8], ok: () => say('You wrench the wheel. The tires scream, the car shudders, and somehow it holds the road. Your hands will not stop shaking for ten minutes.', null, { mind: -3 }, 'Close'), no: () => { S.veh.cond = Math.max(5, S.veh.cond - 40); S.crew.slice().forEach(c => hurtC(c, ri(8, 20), 'crash')); hurt(ri(15, 34), 'crash'); if (!S.over) say('Glass. Weight. A long, sideways second. The car ends up in a ditch with its wheels in the air, and you are not far behind it.', null, { mind: -6 }, 'Wreck'); } },
    { t: 'Brake hard', sub: `Wits · ${odds('wits', 7)}%`, chk: ['wits', 7], ok: () => say('You stop with a handspan to spare. It is a deer, and it looks at you with enormous patience and leaves.', null, { mind: 2 }, 'Close'), no: () => { S.veh.cond = Math.max(5, S.veh.cond - 25); hurt(ri(8, 20), 'crash'); if (!S.over) say('You do not quite stop. Metal and a thump that you feel more than hear.', null, { mind: -4 }, 'Collision'); } }
  ], 'The Road');
});
E('rain_water', 'road', 2, { when: () => S.weather === 'rain' || S.weather === 'storm' }, () => say('You string a tarp between two lampposts and let the sky fill every pot you own. Rain is a rare kind of gift.', null, { water: ri(4, 7), mind: 2 }, 'Rain'));
E('sniper', 'road', 0.8, { when: () => S.day >= 6, reg: ['city', 'town', 'highway'] }, () => {
  scene('A single crack, and a divot of asphalt kicks up at your feet. Another. Someone, high up, is shooting at you, and they are not in a hurry.', [
    { t: 'Dive for cover', sub: `Nerve · ${odds('nerve', 8)}%`, chk: ['nerve', 8], ok: () => say('You roll behind a dumpster, and the third shot sings off steel. After a while, the shooter loses interest, or ammunition.', null, { mind: -4 }, 'Cover'), no: () => { woundVictim(pickVictim(), ri(10, 24), 'ambush', 0); if (!S.over) say('The shooter is better than you are lucky.', null, { mind: -5 }, 'Hit'); } },
    { t: 'Return fire', sub: bestGun() ? `Nerve · ${odds('nerve', 9, { gun: true })}% · 2 ammo` : 'no gun', cost: { ammo: 2 }, dis: () => (!bestGun() ? 'No gun' : ''), chk: ['nerve', 9], o: { gun: true }, ok: () => { heatUp(20); S.n.kills++; say('Two shots, a flash of movement, a sound like a bag of laundry dropping. The shooter does not shoot again.', null, { mind: -5 }, 'Silenced'); }, no: () => { heatUp(20); woundVictim(pickVictim(), ri(10, 22), 'ambush', 0); if (!S.over) say('You miss. They do not.', null, { mind: -5 }, 'Hit'); } },
    { t: 'Retreat the way you came', do: () => { S.progress = Math.max(0, S.progress - 4); say('You back away from the street the way you came, low and fast, and take another road.', null, { mind: -3 }, 'Retreat'); } }
  ], 'Shots Fired');
});

E('haven', 'road', 1.1, { when: () => !S.flags.haven && S.progress > 8 && S.mode === 'journey' }, () => {
  const h = pick(HAVENS);
  S.flags.haven = { at: S.progress, h, name: placeName('fort') };
  const n = h.n;
  scene(`You stop short. Through a gap in the trees, ${n}. The gates are shut but not welded. There is no smoke, no movement, no sound but wind. Whatever happened here, nothing living is in sight. It could be a home.`, [
    { t: 'Look it over', sub: `Wits · ${odds('wits', 7)}%`, chk: ['wits', 7], ok: () => say(`Solid, dry, and defensible. A source of water, a few usable rooms, and enough for a small group to make a stand. It is, against all odds, a place. You can settle here when you are ready, tomorrow morning, before you go on.`, null, { mind: 3 }, 'A Place'), no: () => say('It looks fine from the outside. That is the most you can say. You could settle here when you are ready, tomorrow morning.', null, null, 'Maybe') },
    { t: 'Move on', do: () => say('Not this one. Not yet. You make a note of the place, in case.', null, null, 'Noted') }
  ], 'A Refuge');
});

/* rare discoveries */
E('chopper', 'road', 0.35, { when: () => S.day >= 10 }, () => {
  scene('A thudding in your chest before your ears catch up. A helicopter, low and slow, banking over the trees. It circles an empty field a half-mile away, and its searchlight sweeps the ground, looking for something.', [
    { t: 'Signal it', sub: `Wits · ${odds('wits', 7)}%`, chk: ['wits', 7], ok: () => {
      const seats = ri(2, 4);
      const ch = [];
      if (S.crew.length + 1 <= seats) ch.push({ t: 'Board with everyone', do: () => endRun('r_chopper') });
      else {
        ch.push({ t: `Board (leave ${S.crew.length + 1 - seats} behind)`, cls: 'dark', do: () => { S.n.cruel++; endRun('r_chopper'); } });
        ch.push({ t: 'We all go or none go', do: () => say('The pilot gives you a look that is both sympathy and impatience. The rotors build, the grass flattens, and then the helicopter lifts away into the grey. You stay, with your people, and you do not look up.', null, { mind: -10 }, 'Left Behind') });
      }
      scene(`The helicopter settles in a storm of grass. A pilot in a faded flight suit leans out. "I've got room for ${seats}!" she shouts. "North shore. They've got a field hospital, food, a fence." Her face is lined and honest. She is, unmistakably, offering you the one thing you no longer thought existed.`, ch, 'Rotor Wash');
    }, no: () => say('You wave, you shout, you light a smoky fire. The helicopter circles twice more and then turns away, its sound fading behind the hills. It was an hour of hope.', null, { mind: -6 }, 'Too Far') },
    { t: 'Hide', do: () => say('You do not trust anything that flies. You crouch in the trees until the sound fades. Something in you wonders, for days after, whether it was a mistake.', null, { mind: -2 }, 'Hiding') }
  ], 'Overhead');
});
E('bunker', 'road', 0.3, { when: () => S.day >= 8, reg: ['suburb', 'woods', 'city', 'farmland'] }, () => {
  scene('Behind a hunting lodge, under a rotted tarp, a steel hatch set in poured concrete. A keypad has been smashed. The hatch is not locked, only stuck. Someone clearly prepared for this, and clearly never made it.', [
    { t: 'Force it open', sub: `Brawn · ${odds('brawn', 7, { melee: true })}%`, chk: ['brawn', 7], o: { melee: true, bonus: has('crowbar') ? 2 : 0 }, ok: () => {
      scene('Steps, a long corridor, a door like a bank vault. Beyond it: a bunker sized for ten, stocked for a decade. Beds, a kitchen, shelves of sealed cans, a recycled-air system humming softly. A dead man sits in a leather chair, an empty bottle in one hand. The note in the other: "I couldn\'t let anyone in. Now I\'m sorry."', [
        { t: 'Seal yourselves in', cls: 'special', sub: 'stay for good', do: () => endRun('r_bunker') },
        { t: 'Take what you can carry', do: () => say('It takes hours, and it takes everything you have, and you leave the hatch open behind you for whoever comes next.', null, { food: 10, water: 10, ammo: 6, meds: 3, scrap: 4 }, 'Plunder') },
        { t: 'Leave it', do: () => say('You close the hatch, and the dead man keeps his quiet. You keep walking.', null, { mind: 2 }, 'Left Alone') }
      ], 'Fifty Feet Down');
    }, no: () => say('You are not strong enough, or the hatch is not interested. You lose an hour and a good deal of skin.', null, { hp: -3 }, 'Stuck') },
    { t: 'Leave it', do: () => say('You do not trust anything built by someone who expected to need it.', null, null, 'Passing') }
  ], 'The Hatch');
});
E('vault', 'road', 0.3, { when: () => S.day >= 5, reg: ['town', 'city'] }, () => {
  scene('A bank with its front shutters peeled back, and the vault inside standing open with its door resting on a skid. The electronic lock is dead, the manager\'s key still in the cylinder, and somewhere below the foyer lights something is shining.', [
    { t: 'Go in', sub: `Stealth · ${odds('stealth', 7)}%`, chk: ['stealth', 7], ok: () => {
      scene('The vault is a cathedral of cash. Stacks upon stacks, wrapped and labeled, gold bars on pallets, a drawer of unset gems. It is, undeniably, the richest room on Earth. It is also dry, cool, windowless, and has a door that locks from the inside.', [
        { t: 'Make this your home', sub: 'become the richest person alive', cls: 'special', do: () => endRun('r_rich') },
        { t: 'Take only what is useful', do: () => say('You fill your pack with a handful of things that matter: a flashlight, a lighter, a locksmith\'s kit, a snack. You leave the gold where it lies. It is the first time money has ever made you laugh.', null, { scrap: 4, mind: 4 }, 'Sensible') },
        { t: 'Leave', do: () => say('Money is paper. Paper burns.', null, null, 'Passing') }
      ], 'The Vault');
    }, no: () => zedScene('shambler', ri(2, 3), { text: 'The foyer was not empty. The tellers are still at their windows. They are not serving customers.' }) },
    { t: 'Keep walking', do: () => say('Your mind makes a list of everything that a bank is not good for.', null, null, 'Passing') }
  ], 'The Bank');
});
E('train', 'road', 0.3, { when: () => S.day >= 8, reg: ['industrial', 'highway', 'town'] }, () => {
  scene('A sound that does not belong in this world: a diesel horn, long and low. A freight train rolls out of a rail yard, slow, steady, with a plume of exhaust. A woman in coveralls stands in the open door of the lead engine, waving a lantern.', [
    { t: 'Run for it', sub: `Nerve · ${odds('nerve', 7)}%`, chk: ['nerve', 7], ok: () => {
      scene('"Fuel for one more run," the engineer shouts over the engine. "North, a town on the lake with a grain elevator, a harbor, and two thousand people who need what I carry. Bring your people. There is room."', [
        { t: 'Climb aboard', do: () => endRun('r_train') },
        { t: 'Wave her on', do: () => say('She tips two fingers to her brow. The train rolls on, a long thin string of steel, and then the horn again, fading.', null, { mind: -3 }, 'Passing') }
      ], 'The Last Train');
    }, no: () => say('You run, and the train does not wait. Its taillight dwindles. You catch your breath on the track, bent over, laughing and not laughing.', null, { mind: -4 }, 'Missed It') },
    { t: 'Let it pass', do: () => say('You watch it go: a long, slow string of rust and light. You will think about it for a long time.', null, { mind: -1 }, 'Passing') }
  ], 'Whistle');
});
E('origin', 'road', 0.2, { when: () => S.day >= 15, reg: ['woods', 'industrial', 'city'] }, () => {
  scene('A clearing that is too clean. No grass grows in a perfect circle, forty feet across. At the center, set flush with the ground, is a steel door, painted institutional green, with a keypad and a small, polite sign: STAFF ONLY. THANK YOU FOR YOUR SERVICE. The keypad is lit.', [
    { t: 'Open it', sub: `Wits · ${odds('wits', 9)}%`, chk: ['wits', 9], ok: () => {
      scene('A stair. A long, long stair. At the bottom, a clean white corridor, and a room where a single terminal is waiting. The screen reads: DAY ZERO. It shows a window, and in the window a figure in a hospital gown, looking at a hand with an expression of peaceful wonder. A timestamp. A name. A message: "We did not know. We are so sorry. If you are reading this, close the door behind you."', [
        { t: 'Close the door and leave', do: () => endRun('r_origin') },
        { t: 'Take what you can and run', do: () => say('A drawer of vials and a folder of notes you do not understand. You carry them out. Whatever they are, you will not forget the window.', null, { meds: 3, mind: -8 }, 'Evidence') }
      ], 'Day Zero');
    }, no: () => say('The keypad blinks, rejects you, and falls silent. You walk away, and you cannot decide whether you are relieved or ashamed.', null, { mind: -2 }, 'Sealed') },
    { t: 'Walk away', do: () => say('You do not touch it. Some doors are better left to the people who made them.', null, { mind: 1 }, 'Passing') }
  ], 'A Door');
});
E('milestone', 'road', 90, { when: () => S.goal.id === 'drifter' && S.day >= 90 && !S.flags.mile1 }, () => {
  S.flags.mile1 = true;
  const ch = [{ t: 'Keep going', do: () => say('The road is not finished with you. You swing the pack onto your shoulders.', null, { mind: 3 }, 'Onward') }];
  if (S.crew.length >= 5) ch.unshift({ t: 'Become a caravan', sub: `lead ${S.crew.length} people on the road`, cls: 'special', do: () => endRun('x_caravan') });
  else if (!S.crew.length) ch.unshift({ t: 'Disappear into the quiet', sub: 'alone, for good', cls: 'special', do: () => endRun('x_hermit') });
  ch.unshift({ t: 'Keep walking, always', sub: 'this is the life now', cls: 'special', do: () => endRun('x_walking') });
  scene(`Three months. You have crossed three counties and countless lines on a map that no longer matters. ${S.crew.length ? 'Your people look to you.' : 'You walk alone, and you are not sure you mind.'} You are not going anywhere in particular, and you are very good at it. A quiet question forms: is there any point in anything but this?`, ch, 'Day ' + S.day);
});

/* ---------- night events ---------- */
E('n_shamblers', 'night', 4, { heat: 60 }, () => zedScene('shambler', ri(1, 3), { cause: 'door', text: 'A scratch at the door, a scrape at the wall. Something has found you. The barricade creaks.' }));
E('n_runner', 'night', 2, { when: () => S.day >= 5, heat: 50 }, () => zedScene('runner', ri(1, 2), { cause: 'door', noSneak: true, text: 'The first you know of it is the door exploding inward. Something fast, and furious, is in the room.' }));
E('n_horde', 'night', 1.4, { when: () => S.day >= 7, heat: 30 }, () => hordeScene(ri(4, 8), { text: 'The sound arrives before the smell: a slow, rolling murmur of shuffling feet, from all directions. A horde is going through the town, and you are in its path.' }));
E('n_thief', 'night', 2, {}, () => {
  scene('A sound, a shape, a hand in the dark reaching toward your pack. A thief, thin and quick, with something in their other hand.', [
    { t: 'Grab them', sub: `Brawn · ${odds('brawn', 7, { melee: true })}%`, chk: ['brawn', 7], o: { melee: true }, ok: () => { say('You catch a wrist, and they go limp. A boy, maybe sixteen, shaking. You let them go with a lecture and a heel of bread.', null, { mind: 2 }, 'Caught'); }, no: () => say('They twist loose, take a bag, and are gone into the night.', null, loseSome(0.15), 'Robbed') },
    { t: 'Let them take it', do: () => say('You do not move. They take a little, and leave. A lesson in mercy, or in laziness.', null, loseSome(0.1), 'Passing') },
    { t: 'Wake the others', do: () => { heatUp(8); say('Shouts and flashlights. The thief is gone in a second, but not before you see their face: a hungry child.', null, { mind: -2 }, 'Alarm'); } }
  ], 'A Thief');
});
E('n_noise', 'night', 2, {}, () => say(pick(['Somewhere in the dark, a music box begins to play. It plays for three minutes. Then it stops, mid-note, and does not start again.', 'A child\'s voice, far away, calling a name. Over and over. You decide, firmly, that it is not what it sounds like.', 'Something large moves slowly around the building in the dark. It stops at every door. It tries every handle. It leaves.']), null, { mind: -4 }, 'The Dark'));
E('n_knock', 'night', 1.4, {}, () => strangerScene({ kind: pick(['lone', 'travelers']) }));
E('n_raid', 'night', 1, { when: () => S.day >= 6 }, () => strangerScene({ kind: 'raiders' }));
E('n_co', 'night', 0.8, { when: () => S.camp.shelter >= 1 && ['suburb', 'town', 'city', 'industrial'].includes(S.region) }, () => {
  scene('You wake with a headache, a sour, thick tongue, and a sound in the walls: a low hum from the generator someone left running in the basement. The room is swimming.', [
    { t: 'Throw open a window', sub: `Wits · ${odds('wits', 7)}%`, chk: ['wits', 7], ok: () => say('You crash through, gasp, and haul the others out. Dawn comes, and with it a very long cough.', null, { mind: -3 }, 'Out'), no: () => { hurt(ri(18, 36), 'gas'); S.crew.slice().forEach(c => hurtC(c, ri(10, 24), 'gas')); if (!S.over) say('You nearly do not make it. You get the door open, and the fresh air hits you like a fist.', null, { mind: -6 }, 'Close'); } }
  ], 'Bad Air');
});
E('n_breach', 'night', 1.2, { when: () => S.day >= 6 && S.crew.length >= 1, heat: 70 }, () => {
  const ch = [
    { t: 'Reinforce the door', sub: '2 scrap', cost: { scrap: 2 }, do: () => say('Everyone puts a back against it. The thing on the other side pushes until dawn, and then, bored or confused, it gives up.', null, { mind: -3 }, 'Held') },
    { t: 'Break for the back way', sub: `Nerve · ${odds('nerve', 8)}%`, chk: ['nerve', 8], ok: () => say('A window, a ledge, a long drop. All of you, in the dark, breathing like horses. The thing at the door remains there, stupidly pushing.', null, { mind: -4, scrap: -1 }, 'Out'), no: () => { S.crew.slice().forEach(c => { if (chance(0.5)) hurtC(c, ri(8, 20), 'door'); }); if (hurt(ri(8, 16), 'door')) return; say('The window gives, and so does something in your ankle.', null, { mind: -5 }, 'Scramble'); } }
  ];
  if (S.crew.length) ch.push({ t: 'Hold the door so they can get out', sub: 'you will not follow', cls: 'dark', do: () => endRun('d_sacrifice') });
  scene('Something heavy is at the door. Not scratching: leaning. The wood is bowing in its frame. It is large, and it has all night, and it is patient.', ch, 'At the Door');
});
E('n_asleep', 'night', 4, { when: () => S.camp.watch === 1 && S.mind < 50 }, () => {
  scene('You are on watch. You are not sleeping. The eyelids are only closing for a moment. Only a moment.', [
    { t: 'Wake up!', sub: `Nerve · ${odds('nerve', 7)}%`, chk: ['nerve', 7], ok: () => say('You snap up with your heart pounding. The camp is quiet. You have been unconscious for twenty minutes. Nobody died of it.', null, { mind: -3 }, 'Awake'), no: () => { heatUp(12); S.crew.slice().forEach(c => { if (chance(0.5)) hurtC(c, ri(6, 18), 'watch'); }); if (hurt(ri(10, 24), 'watch')) return; say('You wake to a scream. It is not yours. Something came over the wall while you slept, and you were the only one who was supposed to see.', null, { mind: -10 }, 'Asleep on Watch'); } }
  ], 'Watch');
});
E('n_exile', 'night', 6, { when: () => !!(S.bite && S.bite.hidden && S.crew.length) }, () => {
  S.bite.hidden = false; S.bite.known = true;
  const avg = S.crew.reduce((s, c) => s + c.loy, 0) / S.crew.length;
  scene(`${S.crew[0].name} saw it. The sweat, the grey around the bite, the sleeve you always keep down. "Show us," they say. The others have gathered. Nobody is holding anything yet. It is the kind of quiet that precedes a decision.`, [
    { t: 'Show them', do: () => { if (avg >= 45) { S.crew.forEach(c => { loyC(c, 4); moodC(c, -12); }); say('The silence stretches for a long time. Then, slowly, they sit. Nobody agrees to anything out loud. But nobody leaves.', null, null, 'Together'); } else endRun('d_exile'); } },
    { t: 'Deny it', sub: `Charm · ${odds('charm', 10)}%`, chk: ['charm', 10], ok: () => { S.bite.hidden = true; S.bite.known = false; say('You invent a fever, a branch, a fight with a dog. Somehow, they buy it. You will not get a second chance.', null, null, 'Hidden'); }, no: () => { if (avg >= 45) say('They do not believe you. But they do not turn on you, either. They only look at you for a long time.', null, { mind: -6 }, 'Seen'); else endRun('d_exile'); } },
    { t: 'Leave first', sub: 'walk away', cls: 'dark', do: confirmWalkaway }
  ], 'The Sleeve');
});
E('n_fire', 'night', 2.5, { when: () => S.camp.fire }, () => {
  scene('A spark, a gust, a dry curtain. The camp fire has found a new friend and it is climbing the wall.', [
    { t: 'Stamp it out', sub: `Brawn · ${odds('brawn', 7)}%`, chk: ['brawn', 7], ok: () => say('Boots, a blanket, a bucket. You smother it, black and furious. It took your eyebrows and a few minutes, and nothing else.', null, { mind: -2, water: -1 }, 'Out'), no: () => { hurt(ri(8, 18), 'fire'); heatUp(25); if (!S.over) say('It spreads. You get everyone out, coughing, as the building goes up behind you. The flames are visible for miles.', null, { mind: -6, scrap: -2 }, 'Burning'); } }
  ], 'Fire!');
});
E('n_nightmare', 'night', 1.4, {}, () => say(pick(['You dream of a kitchen, a table, the people you loved sitting at it, all turning to look at you. You wake up with your hand clenched on your own wrist.', 'You dream of an ordinary morning: a commute, a coffee, a colleague. You wake, and for ten full seconds, you are happy.', 'A long, restless night of half-sleep and the sound of someone calling your name that is almost, but not quite, a person.']), null, { mind: -3 }, 'Dreams'));
E('n_dogs', 'night', 1, { reg: ['woods', 'farmland', 'suburb', 'town'] }, () => {
  scene('Yellow eyes at the edge of the firelight, a dozen pairs. Wild dogs: thin, quiet, organized. They are not afraid of you, and they have not eaten in a while.', [
    { t: 'Shoot to scare', sub: '1 ammo', cost: { ammo: 1 }, do: () => { heatUp(18); say('A crack of gunfire, a yelp, a scattering. They melt back into the dark. The noise carries.', null, { mind: -2 }, 'Scattered'); } },
    { t: 'Feed them', sub: '1 food', cost: { food: 1 }, do: () => say('You toss a heel of bread, and then another, and after a while the dogs turn away, tails low. You will not be seeing them again.', null, { mind: 1 }, 'Truce') },
    { t: 'Stand your ground', sub: `Nerve · ${odds('nerve', 8)}%`, chk: ['nerve', 8], ok: () => say('You hold a burning branch, and your eyes, and the pack decides you are not worth the trouble.', null, { mind: 2 }, 'Standoff'), no: () => { woundVictim(pickVictim(), ri(6, 16), 'bleed', 0.01); if (!S.over) say('Teeth in the dark. It is a short ugly scuffle. They disappear with a pack, and a mouthful of your calf.', null, { mind: -3 }, 'Bitten'); } }
  ], 'Wild Dogs');
});

/* ---------- rest events ---------- */
E('rest_visitor', 'rest', 2, {}, () => strangerScene({ kind: pick(['lone', 'travelers', 'traders']) }));
E('rest_find', 'rest', 2, {}, () => say('While you rest, you find a loose board in the floor. Under it, a biscuit tin with a note: FOR WHOEVER NEEDS IT MORE THAN I DO. The note is dated the second week. Inside: some things that still have a use.', null, Object.assign(randLoot(3), { mind: 4 }), 'A Gift'));
E('rest_noise', 'rest', 1.5, {}, () => zedScene('shambler', 1, { noSneak: false, text: 'In the middle of the afternoon, something hits the window. You freeze. A shape, a face, and a hand that slaps wetly on the glass. It has found you.' }));
E('rest_memory', 'rest', 1.5, {}, () => say(pick(['In the stillness, you remember a particular afternoon from childhood: a lake, a screen door, a cheap radio playing something you could not name. The memory is so vivid it feels like a kindness.', 'You spend the afternoon thinking about the people you will not see again. It is a long, grey, necessary thing to do. At the end of it, you are lighter.']), null, { mind: 5 }, 'Quiet'));

/* ---------- rare endings ---------- */
defEnd('r_chopper', 'rare', 'Rotor Wash',
  'The ground falls away like a trick. You press your forehead against the cold glass and watch the road you have walked for {day} days become a thin grey thread, and then a thread of nothing. The pilot says something about a field hospital, a fence, a shower. You are laughing, or crying, or both. For the first time since the first night you do not have to be the one who is watching the door.');
defEnd('r_bunker', 'rare', 'Fifty Feet Down',
  'The hatch seals with a sound like the end of a sentence. Inside it is warm and dry, and the air is clean, and there is food for a decade. You tell yourselves it is only for a while. The seasons turn up above, and you listen to them on a radio that picks up nothing. Years later, a child will ask what the sky was like. You will describe it from memory, and you will be a little more wrong every time.');
defEnd('r_rich', 'rare', 'Richest Person Alive',
  'You make a home in the vault, a small, dry, defensible, absurd home, and the money keeps you warm in the cold months in the most literal sense. You play cards with {c1} for stacks of hundreds. You build a throne of gold bars, as a joke, and it stops being funny in about a week and starts again on the third. The richest person alive has no one to buy anything from, and has never been happier.');
defEnd('r_train', 'rare', 'The Last Train North',
  'It is a long, slow ride through a country that looks like a photograph of itself. You sit in an open boxcar doorway with your legs hanging over the edge and the wind in your face, and watch the dead world roll past, mile after mile, field after field. The engineer sings, badly, something from before. At the end of the line there is a town on a lake, with a grain elevator and a harbor and two thousand people. You are, for the first time in a long while, expected.');
defEnd('r_origin', 'rare', 'The First Door',
  'You close the door. The keypad blinks, and then goes dark. You stand a long time in that clean circle of dead earth, a very small figure with a very large piece of knowledge, and you cannot tell anyone. Who would believe it? Who would be helped? You decide, with a calm you do not entirely understand, that someone should know where this is, and be the person who does not open it. For the rest of your life, you do exactly that.');

;
'use strict';
