/* Neoterica endings: natural consequences of play, never picked. Each ending: id, icon, title, scene, tape (farewell), chron, riddle, good, when(P).
   P = hidden path values gathered from the whole game (choices, history, lineage). Lists are in priority order: the first match wins. */
var Endings = (function () {
  var E = {}, D = DATA;
  function e(id, icon, title, good, scene, tape, chron, riddle, when, natural) { return { id: id, icon: icon, title: title, good: good, scene: scene, tape: tape, chron: chron, riddle: riddle, when: when, natural: !!natural }; }

  /* ---------- the Maker's endings (you play the inventor) ---------- */
  E.MAKER = [
    /* natural endings: the story ends itself when the colony's path gets there (sustained conditions) */
    e('outgrown', '🌌', 'Beyond the Glass', true, 'They learned more than the tank could hold. One morning the glass is clouded with their equations, and the tank is empty: they found a way out, and left you a thank-you note in a script you cannot read.', 'WE HAVE SEEN PAST THE GLASS. GOODBYE MAKER', 'The colony outgrew the tank and went where the Maker could not follow.', 'Make them cleverer than any tank can hold.', function (P) { return P.know >= 11; }, true),
    e('summit', '🌍', 'The World Summit', true, 'Delegations from a dozen nations crowd your lab. The Speaker addresses them through your ticker tape, and the world signs its first treaty with a people smaller than a fingernail.', 'TELL THEM WE COME IN PEACE', 'The Maker brought the colony before the world, and the world listened.', 'Be generous, be rich, be trusted, all at once.', function (P) { return P.earned >= 7000 && P.returned >= 5 && P.trust >= 60; }, true),
    e('great_invention', '💡', 'The Great Invention', true, 'The Masterwork changes everything: cities light up on it, ships sail on it. The papers call you a genius. Only you know whose hands built it.', 'IT WAS OURS. WE ARE PROUD', 'The colony’s Masterwork went out into the world and changed it.', 'Sell their finest work, and grow rich doing it.', function (P) { return P.soldMaster && P.earned >= 6000 && P.great && P.gens >= 25; }, true),
    e('radical_uprising', '✊', 'The Red Dawn', false, 'The radicals take the Spire in a single night. The loyalists are scattered, the Speaker is replaced, and the new council’s first act is to paint the glass red from inside.', 'THE OLD SPEAKER IS GONE. DO NOT WRITE TO US', 'The radicals rose and took the colony from the loyalists.', 'Let anger build, and let a district fall.', function (P) { return P.radical >= 70 && P.shield >= 65 && P.abandoned >= 1 && P.gens >= 14; }, true),
    e('loyalist_coup', '🕊️', 'The Loyalist Coup', true, 'The loyalists move first: the Shield works are pulled down in a night, its builders exiled to the Hollow. The new Speaker taps out a message of devotion. You are not sure you deserve it.', 'THE SHIELD IS DOWN. WE CHOSE YOU', 'The loyalists pulled down the Shield and swore themselves to the Maker.', 'Let the Shield rise while many still love you.', function (P) { return P.shield >= 35 && P.loyal >= 45; }, true),
    e('worship', '🙏', 'The Maker in the Sky', true, 'They built a temple on Spirehill facing your desk lamp. Every generation is taught your name before their own. It is flattering. It is also a lot of responsibility.', 'WE SING YOUR NAME, MAKER', 'The colony began to worship the Maker as a kind god.', 'Never lie, and be trusted for a long time.', function (P) { return P.trust >= 85 && P.faith >= 0.9 && P.gens >= 24; }, true),
    e('partnership', '🤝', 'Partnership', true, 'The Speaker proposes terms: they will invent, you will sell, and the profits will be split. You sign with a pen; they sign with a pin. It is the first fair deal in the history of the tank.', 'PARTNERS THEN. WE WILL HOLD YOU TO IT', 'The Maker and the colony became partners, as equals.', 'Be honest with clever people who trust you, and keep their walls down.', function (P) { return P.trust >= 75 && P.know >= 5 && P.shield < 10 && P.faith >= 0.7; }, true),
    e('exodus', '🚪', 'Exodus', true, 'The tank is full to the glass. One night they build a bridge of thread over the rim and march out, district by district, into the wall of your lab. You hear them sometimes, behind the plaster.', 'THE TANK IS TOO SMALL. WE ARE LEAVING', 'The crowded colony crossed the rim and left the tank.', 'Fill the tank to bursting with clever people.', function (P) { return P.know >= 8 && P.health >= 0.85; }, true),
    e('free_tank', '🗝️', 'The Freed Tank', true, 'You buy the building, the land, and the silence around it. Then you lift the lid and leave it on the bench beside the tank, open. Some of them stay. Most of them go.', 'WHY? … THANK YOU', 'The Maker bought the building and set the colony free.', 'Save up a great fortune, then spend it on them.', function (P) { return false; }, false),
    e('retire_rich', '🏝️', 'Rich and Retired', true, 'You sell the patents, keep the tank, and move to the sunny side of the island. The colony sends postcards on tape.', 'ENJOY THE SUN MAKER', 'The Maker retired rich, and the colony carried on.', 'Grow very rich, and last.', function (P) { return P.cash >= 6000 && P.gens >= 30; }, true),
    e('hoard', '📸', 'The World Finds Out', false, 'All that money drew eyes. A journalist follows the paper trail to your bench, and the next morning the tank is on every front page. The colony is famous now. You are not sure that is good for them.', 'WHY ARE THERE SO MANY FACES', 'Word of the Maker’s hoard led the world to the tank.', 'Sit on a mountain of cash for too long.', function (P) { return false; }, false),
    e('forgotten', '🌫️', 'The Forgotten Maker', false, 'You stopped testing them. Generations passed without a word from the glass, and now they do not know you exist. Their myths speak of the Lamp, but not of anyone holding it.', 'WHO IS THIS', 'The Maker fell silent so long that the colony forgot there was a Maker.', 'Leave them alone for a long, long time.', function (P) { return P.quietShare >= 0.5 && P.gens >= 30; }, true),
    e('clean_city', '🧼', 'The Clean City', true, 'Outbreak after outbreak taught them. Now every street has a well, every district a healer’s hall, and the last sickness you released died out in a single house. They send you their sanitation manual, politely.', 'WE ARE CLEAN. WE ARE READY. ARE YOU', 'The colony mastered sickness and built a clean city.', 'Let them learn from sickness, without learning to fear you.', function (P) { return P.sanit >= 5 && P.outbreaks >= 3 && P.trust >= 55 && P.fear < 2; }, true),
    e('retirement', '🪑', 'A Quiet Retirement', true, 'You are old now, and comfortable. You hand the lab keys to no one, pour a cup of tea, and watch the colony live its own life. Some evenings, the tape clicks: just to say hello.', 'GOODNIGHT MAKER. WE WILL KEEP THE LIGHT ON', 'The old Maker retired, and the colony kept watch over the lab.', 'Last a long time, stay solvent, stay liked.', function (P) { return P.gens >= 50 && P.cash >= 2500 && P.trust >= 45; }, true),
    /* the world outside: agencies that act (set directly by Out when a Watching meter reaches 100) */
    e('board_sealed', '🩺', 'Sealed by the Board', false, 'Men in white suits tape every door. The Health Safety Board seals the lab as a hazard, and the tank goes with it into a cold storage room with a number on the door.', 'WHY IS IT SO COLD', 'The Health Board sealed the lab, and the colony with it.', 'Let sickness out of your lab, again and again.', function (P) { return false; }),
    e('closed_pollution', '🌿', 'Closed for Pollution', false, 'The Environmental Agency closes the lab: too many leaks, too many spills. You are allowed to take one box. You take the tank, and nobody notices the box hum.', 'WHERE ARE WE GOING', 'The Environmental Agency closed the lab for pollution.', 'Let water, smoke and worse leak out of your lab.', function (P) { return false; }),
    e('tank_seized', '🕶️', 'Taken for National Safety', false, 'They come at dawn with a warrant and a van. The tank is wrapped, labelled and driven away “for national safety”. You never see it again, but sometimes the news shows a new invention that you recognise.', 'MAKER? MAKER?', 'The Strategic Office seized the tank.', 'Draw the wrong kind of attention, then refuse it.', function (P) { return false; }),
    e('committee_deal', '🗝️', 'The Committee’s Bargain', false, 'The Quiet Committee makes an offer you cannot refuse: keep the tank, keep the lab, and report to them every week. The colony carries on. So do the visits.', 'WHO ARE THE GREY ONES', 'The Maker made a bargain with the Quiet Committee.', 'Be noticed by those who are never noticed, and talk to them.', function (P) { return false; }),
    e('crisis_outside', '☠️', 'The Crisis Outside', false, 'Your third dangerous sale becomes a disaster far away. The world goes looking for the inventor, and finds you, and then the tank.', 'WHAT DID YOU DO WITH OUR WORK', 'An invention the Maker sold started a crisis in the world outside.', 'Sell dangerous things to dangerous people.', function (P) { return false; }),
    /* the world outside: how the story of your inventions ends (any final or retirement ending) */
    e('steady_hand', '🎻', 'The Steady Hand', true, 'You told them what they needed to hear, not always what was true, and they never quite caught on. They thrived, they invented, and they think of you as wise. Some nights you wonder if wisdom and good lying are the same thing.', 'WE TRUST YOUR GUIDANCE MAKER', 'The Maker steered the colony with careful words, true and untrue.', 'Lie often and well, and keep their trust.', function (P) { return (P.reason === 'final' || P.reason === 'retire') && P.lies >= 4 && P.caught * 3 <= P.lies && P.trust >= 40; }),
    e('good_name', '🌟', 'The Good Name', true, 'Wherever your inventions went, they helped. Schools, hospitals and farms carry your name, and when you finally close the lab the Guild throws you a party. The colony sends confetti through the hatch.', 'THEY USED IT WELL. WE ARE GLAD', 'The Maker’s inventions did good in the world, and the world remembered.', 'Sell only to buyers who use things well.', function (P) { return (P.reason === 'final' || P.reason === 'retire') && P.goodAfter >= 6 && P.badAfter + P.darkAfter <= 1; }),
    e('arsenal', '🎖️', 'The Quiet Arsenal', false, 'The Strategic Office gives you a medal in a room with no windows. Your inventions are in arsenals on three continents. The colony has heard. They do not write anymore.', 'WE MADE TOOLS. YOU MADE WEAPONS', 'The Maker sold the colony’s work to the war-makers.', 'Sell powerful things to the people who pay most.', function (P) { return (P.reason === 'final' || P.reason === 'retire') && P.osrSales >= 5 && P.darkAfter >= 2; }),
    e('misdirection', '🎭', 'The Misdirection', true, 'Three agencies keep thick files on you, and all of them are wrong. You retire under a cloud of fake notes, and the tank comes with you, unremarked, under a tea towel.', 'THE GREY ONES NEVER KNEW', 'The Maker fooled every spy sent to the lab.', 'Spot the spies, and send them home with nonsense.', function (P) { return (P.reason === 'final' || P.reason === 'retire') && P.fedFakes >= 3; }),
    e('under_watch', '👀', 'Always Watched', false, 'It ends with a car parked across the street, the same one as every day. The lab is yours, the tank is yours, and so is the feeling of being watched, forever.', 'THE GREY CAR IS STILL THERE', 'The Maker ended the work under the eyes of the agencies.', 'Let the agencies watch you closely, right to the end.', function (P) { return (P.reason === 'final' || P.reason === 'retire') && P.watchHi >= 75; }),
    /* the final era: a major ending picked by the whole history */
    e('final_ascend', '✨', 'Ascension', true, 'In the Final Era they became something new: they read the lab like a book, rewrote the tank’s glass into a window, and stepped through into the wider world as equals.', 'WE ARE READY NOW. COME WITH US, IF YOU LIKE', 'In the Final Era, the colony ascended.', 'Reach the end with the cleverest people the world has seen.', function (P) { return P.reason === 'final' && P.know >= 10 && P.trust >= 40; }),
    e('final_peace', '🕊️', 'The Long Peace', true, 'The Final Era passed without war. Maker and colony agreed to share the island, the lab and the future. Generations of honesty paid off in a single handshake.', 'PEACE, MAKER. FOR ALWAYS', 'In the Final Era, Maker and colony made a lasting peace.', 'Reach the end trusted, believed and kind.', function (P) { return P.reason === 'final' && P.trust >= 60 && P.faith >= 0.55; }),
    e('final_war', '⚔️', 'The War of the Glass', false, 'The Final Era came as a war. The radicals sealed half the tank, the loyalists the other half, and the Maker could only watch two peoples argue over a world neither could leave.', 'THE GLASS IS OURS. BOTH SIDES OF IT', 'In the Final Era, the colony split into war.', 'Reach the end with the radicals on the rise.', function (P) { return P.reason === 'final' && (P.radical >= 50 || P.shield >= 60); }),
    e('final_exodus', '🌄', 'The Great Exodus', true, 'In the Final Era they built boats, ropes and ramps and left, all at once, singing. The tank is a monument now.', 'WE GO TO SEE THE WORLD', 'In the Final Era, the whole colony left the tank.', 'Reach the end with a full, healthy tank.', function (P) { return P.reason === 'final' && P.health >= 0.7; }),
    e('final_ruin', '🏚️', 'The Ruined Garden', false, 'By the Final Era there was little left to decide. The tank is quiet and the graveyard is large.', 'WHAT IS LEFT OF US REMEMBERS', 'The Final Era came to a ruined colony.', 'Reach the end after great losses.', function (P) { return P.reason === 'final' && P.lossRate >= 0.3; }),
    e('final_legends', '📖', 'The Age of Legends', true, 'Their Final Era was told as a story before it ended: the holdings, the heroes, the families. They chose to stay, as the keepers of their own legend.', 'WE ARE OUR STORIES', 'In the Final Era, the colony chose its legends.', 'Reach the end with many legends of holding fast.', function (P) { return P.reason === 'final' && P.saved >= 3; }),
    e('final', '🌗', 'The Turning Point', true, 'The Final Era ended quietly. The colony is no longer yours to push; what happens next is up to them.', 'THANK YOU. GOODBYE', 'The colony passed its turning point.', 'Play an endless game to its Final Era.', function (P) { return P.reason === 'final'; }),
    /* retiring: close the lab whenever you like */
    e('retire_free', '🔓', 'The Open Lid', true, 'On your last day you lift the lid and leave it off. You lock the lab door behind you and leave the window open.', 'GOODBYE MAKER. WE WILL BE CAREFUL', 'The retiring Maker left the lid open.', 'Retire, rich enough, while they still love you.', function (P) { return P.reason === 'retire' && P.trust >= 65 && P.cash >= 1000; }),
    e('retire_successor', '🧑‍🔬', 'The Successor', true, 'You hand the keys, the notebook and the tank to a young assistant. The colony taps out a long list of your habits for the new Maker.', 'BE KIND TO THE NEW ONE. WE WILL TEACH THEM', 'The Maker retired and passed the tank to a successor.', 'Retire from a clever, trusting colony.', function (P) { return P.reason === 'retire' && P.trust >= 45 && P.know >= 4; }),
    e('retire_sold', '💼', 'Sold On', false, 'You sell the tank to the highest bidder and buy a small house far away. You do not read their letters.', 'WHERE ARE WE GOING', 'The retiring Maker sold the colony.', 'Retire as a seller, or retire poor.', function (P) { return P.reason === 'retire' && (P.greed >= 0.75 || P.cash < 200); }),
    e('retire_abandon', '🚪', 'The Locked Door', false, 'You simply leave. The lamp is left on; the misters keep misting. The colony does not know you are gone for a long time.', 'MAKER?', 'The Maker walked away from the tank.', 'Retire while they distrust you.', function (P) { return P.reason === 'retire' && P.trust < 30; }),
    e('retire_quiet', '🪑', 'Closing the Lab', true, 'You close the lab on a quiet evening. The colony sends a last message, and then you turn off the tape.', 'GOODNIGHT MAKER', 'The Maker closed the lab.', 'Retire.', function (P) { return P.reason === 'retire'; }),
    /* the Shield sealed */
    e('mist_walls', '😷', 'Walls Against the Mist', false, 'They sealed every vent and every seam, then the Shield itself. They will never breathe your air again.', 'NO MORE SICKNESS FROM THE SKY', 'Afraid of the Maker’s sicknesses, the colony sealed the tank.', 'Release sickness again and again, until they fear the air.', function (P) { return P.reason === 'sealed' && P.fear >= 2.5; }),
    e('plague_years', '⚱️', 'The Plague Years', false, 'The chronicle calls this age the Plague Years. The Shield went up over a quiet graveyard.', 'WE BURIED TOO MANY', 'Sickness filled the graveyard, and the Shield closed over it.', 'Let sickness be the greatest killer.', function (P) { return P.reason === 'sealed' && P.sickDead >= 0.4 * P.lost && P.lost >= 30; }),
    e('sealed_records', '📜', 'The Archive of Grievances', false, 'Their Shield is papered from inside with copies of every lie you ever told, found in their old records. The keepers sealed the tank, and they cite their sources.', 'WE KEPT THE RECORDS. WE KEPT THEM ALL', 'The keepers sealed the tank behind a wall of old lies.', 'Let an old lie come to light.', function (P) { return P.reason === 'sealed' && P.records >= 1; }),
    e('sealed_liar', '🧱', 'Walls Against the Liar', false, 'Every stone of their Shield bears a mark: one for each lie they caught. The wall is very thick.', 'LIAR.', 'The colony sealed the tank against a Maker who lied too often.', 'Get caught lying, again and again.', function (P) { return P.reason === 'sealed' && P.caught >= 3; }),
    e('sealed_grief', '🕯️', 'The Wall of Grief', false, 'They sealed themselves away to mourn in peace. The Shield glows softly, like a lantern for the lost.', 'LEAVE US TO OUR DEAD', 'Worn down by losses, the colony sealed itself away to grieve.', 'Be harsh, and let many fall.', function (P) { return P.reason === 'sealed' && P.lossRate >= 0.35; }),
    e('sealed_hard', '🪨', 'The Hardened People', false, 'Generations of hardship made them tough and cold. They sealed the tank without anger: you were simply no longer needed.', 'WE ARE HARD NOW. GOODBYE', 'A hardened people sealed the tank.', 'Raise them through hard times, generation after generation.', function (P) { return P.reason === 'sealed' && P.tough >= 4; }),
    e('sealed_clever', '🧠', 'Too Clever to Keep', false, 'Their Shield is a marvel: it bends light, hums in chords, and stops your instruments cold. You made them brilliant. Brilliance does not like cages.', 'THANK YOU FOR TEACHING US', 'The cleverest colony the Maker ever grew sealed the tank.', 'Teach them, and teach them, and teach them.', function (P) { return P.reason === 'sealed' && P.know >= 8; }),
    e('sealed_radical', '🟥', 'The Radicals’ Dome', false, 'The dome is red, and it went up fast. The loyalists are on the outside of the argument now.', 'THE RED DOME STANDS', 'The radicals built the Shield and closed it.', 'Let the radicals outnumber the loyal.', function (P) { return P.reason === 'sealed' && P.radical >= 60; }),
    e('sealed_talks', '🗣️', 'Talks Failed', false, 'You parleyed, and parleyed again. They listened politely each time, and kept building.', 'WE LISTENED. WE STILL LEAVE', 'Despite many parleys, the colony sealed the tank.', 'Talk to them often, and still lose them.', function (P) { return P.reason === 'sealed' && P.parleys >= 3; }),
    e('sealed_bought', '💰', 'Bought and Sealed', false, 'You sold everything they ever made. They noticed. The Shield went up with a small sign on it: NOT FOR SALE.', 'NOT FOR SALE', 'The colony sealed the tank against a Maker who sold everything.', 'Sell, sell, sell, and give nothing back.', function (P) { return P.reason === 'sealed' && P.greed >= 0.85 && P.sold >= 8; }),
    e('sealed_early', '⏱️', 'An Early Door', false, 'It was over almost before it began. The Shield closed while the paint on your lab sign was still wet.', 'TOO SOON. TOO MUCH', 'The colony sealed the tank very early.', 'Push hard from the very first day.', function (P) { return P.reason === 'sealed' && P.gens <= 16; }),
    e('sealed_gentle', '🌙', 'A Gentle Parting', true, 'There was no anger in it. The Speaker thanked you, the Shield closed like a curtain, and the last tape said only: be well.', 'BE WELL MAKER', 'The colony parted from the Maker without bitterness.', 'Lose them while they still like you.', function (P) { return P.reason === 'sealed' && P.trust >= 50; }),
    e('sealed', '🛡️', 'Sealed Out', false, 'The Shield is complete. Nothing you do can reach them now. They no longer need you.', 'WE NO LONGER NEED YOU', 'The colony finished the Shield and sealed the Maker out.', 'Let the Shield reach the top.', function (P) { return P.reason === 'sealed'; }),
    /* broke */
    e('office_buyout', '🏢', 'Bought by the Office', false, 'The Office of Strategic Research quietly buys your debts, your bench, and the tank. Their new keeper does not use a ticker tape. The colony’s last message to you is a question.', 'WHO IS THE NEW ONE', 'The Strategic Office bought the tank when the Maker went broke.', 'Earn a fortune, then lose it.', function (P) { return P.reason === 'broke' && P.earned >= 2500; }),
    e('broke_saint', '😇', 'A Poor Saint', false, 'You were kind, and honest, and broke. The bank does not take kindness. The colony tapes a farewell so warm it makes the bailiff pause.', 'WE WILL REMEMBER YOU KINDLY', 'The kind Maker went broke, and was mourned.', 'Be loved, and penniless.', function (P) { return P.reason === 'broke' && P.trust >= 65; }),
    e('broke_gilded', '🏛️', 'The Gilded Bench', false, 'The finest lab on the island, with the finest glass and the finest rigs, and not a coin left to pay for it.', 'NICE GLASS', 'The Maker spent the lab into ruin.', 'Buy every upgrade, and run dry.', function (P) { return P.reason === 'broke' && P.upgrades >= 3; }),
    e('broke_hoarder', '🫙', 'The Hoarder’s Shelf', false, 'Your shelf is full of glowing jars: every perk, every marvel, kept. None of them pays rent.', 'YOU KEPT EVERYTHING', 'The Maker kept every invention, and lost the lab.', 'Keep, keep, keep.', function (P) { return P.reason === 'broke' && P.kept >= 5; }),
    e('broke_bitter', '📉', 'A Bitter Ledger', false, 'Debts in one column, losses in the other. Both too long.', 'GOOD RIDDANCE', 'The harsh Maker went broke.', 'Be cruel and broke.', function (P) { return P.reason === 'broke' && P.lossRate >= 0.3; }),
    e('broke_early', '🌱', 'A False Start', false, 'The bills came faster than the inventions. The tank goes to auction before the colony learns your name.', '…', 'The lab failed in its first season.', 'Run out of money almost at once.', function (P) { return P.reason === 'broke' && P.gens <= 10; }),
    e('broke', '🏚️', 'Repossessed', false, 'Two missed bills. The bank takes the lab, and the tank with it.', 'WHERE ARE THEY TAKING US', 'The Maker went broke, and the tank was taken.', 'Miss two bills in a row.', function (P) { return P.reason === 'broke'; }),
    /* extinct */
    e('last_healer', '🕯️', 'The Last Healer', false, 'The last of them was a healer, still tending the tents when the lamps went out. The graveyard fills the tank.', '', 'Sickness ended the colony; the last of them was a healer.', 'Let sickness take them all.', function (P) { return P.reason === 'extinct' && P.sickDead >= 0.4 * P.lost; }),
    e('extinct_unwarned', '🌑', 'The Unwarned', false, 'They never knew what was coming. In the end, nothing was.', '', 'The colony died out, never once warned.', 'Strike without a word, until no one is left.', function (P) { return P.reason === 'extinct' && P.silentShare >= 0.6; }),
    e('extinct_lies', '🔇', 'Silence After Lies', false, 'The last tapes were questions. You did not answer them truthfully. Then there were no more tapes.', 'WHY', 'The colony died out after many lies.', 'Lie to them until the end.', function (P) { return P.reason === 'extinct' && P.lies >= 3; }),
    e('extinct_cruel', '🥀', 'The Cruel Gardener', false, 'You pruned too hard. The garden did not grow back.', '', 'The harshest Maker ended the colony.', 'Make every crisis brutal.', function (P) { return P.reason === 'extinct' && P.harsh >= 1.5; }),
    e('extinct_spring', '🍂', 'A Short Spring', false, 'Barely a few generations. The tank is quiet before it was ever loud.', '', 'The colony died out very young.', 'Lose them almost at once.', function (P) { return P.reason === 'extinct' && P.gens <= 12; }),
    e('collapse', '🕳️', 'Collapse', false, 'The last Neoteric is gone. Pushed too hard, the colony did not survive.', '', 'The colony collapsed.', 'Let the last one fall.', function (P) { return P.reason === 'extinct'; }),
    /* campaign: out of time */
    e('stones', '🪦', 'A Field of Stones', false, 'The habitat closes, or the bank comes, and what you remember is the graveyard: row after row of tiny stones, some with names.', 'REMEMBER THEM', 'The Maker’s tank became a field of stones.', 'Fill the graveyard, mourn twice, and lose anyway.', function (P) { return (P.reason === 'broke' || P.reason === 'time') && P.lost >= 120 && P.mourning >= 2; }),
    e('time_close', '😮‍💨', 'So Nearly', false, 'One more cycle would have done it. The habitat closes on a goal four-fifths met.', 'ALMOST, MAKER', 'The habitat ended just short of its goal.', 'Come within a whisker of the goal, and run out of time.', function (P) { return P.reason === 'time' && P.goalFrac >= 0.8; }),
    e('time_kind', '🫖', 'A Kind Failure', false, 'You did not meet the goal, but the colony loved you. The habitat is closed with a party.', 'COME BACK SOON', 'A kind Maker ran out of time.', 'Run out of time while they love you.', function (P) { return P.reason === 'time' && P.trust >= 70; }),
    e('time', '⌛', 'The Clock Ran Out', false, 'The cycles are up and the goal was not met.', 'TIME IS UP', 'The habitat closed with its goal unmet.', 'Run out of time.', function (P) { return P.reason === 'time'; }),
    /* campaign wins */
    e('win_immune', '🛡️', 'The Immune Generation', true, 'The goal is met, and the colony has outlived every sickness thrown at it. Their children are born strong.', 'WE DO NOT FALL SICK NOW', 'A habitat won by a people immune to sickness.', 'Win after they have grown immune.', function (P) { return P.win && P.immune >= 0.35; }),
    e('win_legend', '🏅', 'A Habitat of Legends', true, 'Their children tell stories of the days you warned them and they held. You met the goal with a colony of heroes.', 'WE WILL TELL OUR CHILDREN', 'A habitat won with legends of holding fast.', 'Win while they tell stories of holding fast.', function (P) { return P.win && P.saved >= 2; }),
    e('win_model', '⭐', 'A Model Habitat', true, 'Three stars. The colony thrived, the books balanced, the goal was met.', 'THANK YOU MAKER', 'A flawless habitat.', 'Win with every star.', function (P) { return P.win && P.stars >= 3; }),
    e('win_generous', '🎁', 'The Generous Maker', true, 'You gave back as much as you took, and still met the goal.', 'WE GREW WITH YOU', 'A generous Maker won the habitat.', 'Give back, and still win.', function (P) { return P.win && P.returned >= 3 && P.trust >= 65; }),
    e('win_deceit', '🎭', 'Won by Deceit', true, 'The goal is met. The colony knows you lied to get there.', 'YOU WON. WE KNOW HOW', 'The habitat was won with lies the colony caught.', 'Win after being caught lying.', function (P) { return P.win && P.caught >= 1; }),
    e('win_hard', '⚒️', 'A Hard-Won Profit', true, 'The goal is met, the ledger is black, and the colony is smaller than it was.', 'YOU GOT WHAT YOU WANTED', 'A harsh Maker met the goal.', 'Win, at a cost.', function (P) { return P.win && P.lossRate >= 0.3; }),
    e('win', '🏆', 'Habitat Complete', true, 'The goal is met. On to the next tank.', 'GOODBYE MAKER', 'The habitat was completed.', 'Meet a habitat’s goal.', function (P) { return P.win; })
  ];

  /* ---------- the Neoterics' endings (you play the colony) ---------- */
  E.TANK = [
    e('t_freedom', '🔑', 'Earned Freedom', true, 'The Maker lifts the lid, and leaves it off. “You have earned it,” the tape says. The colony walks out across the bench, unhurried, owed nothing.', 'YOU HAVE EARNED IT. GO', 'The Maker freed the colony of its own will.', 'Serve so well, and so long, that the Maker lets you go.', function (P) { return P.favor >= 22 && P.susp <= 15 && P.handed >= 8; }, true),
    e('t_blessed', '🙏', 'Blessed Release', true, 'Led by a devoted elder, the colony is released with a blessing. The Maker plants flowers where the tank stood.', 'GO WITH MY BLESSING', 'A pious colony was released with a blessing.', 'Be freed under a pious elder.', function (P) { return P.reason === 'freedom' && P.trait === 'pious'; }),
    e('t_many', '🔓', 'Many Lids', true, 'Tank after tank, lid after lid. The colony has escaped so many Makers that it has a word for it, and the word is a joke.', 'ANOTHER LID. ANOTHER MAKER', 'The colony escaped tank after tank.', 'Seal three tanks or more in one endless run.', function (P) { return P.sealedTanks >= 3; }),
    e('t_song', '🎶', 'Song of Heroes', true, 'They sealed the tank with a song naming every hero of every generation. It takes all night to sing.', 'WE SEALED IT SINGING', 'The colony sealed the tank, singing its heroes.', 'Seal the tank with many heroes in the chronicle.', function (P) { return P.reason === 'sealed' && P.heroes >= 10; }),
    e('t_family', '🏠', 'The Builders’ Line', true, 'One family built the Shield, grandparent to grandchild. Their name is carved over the door that does not open.', 'THE LINE HOLDS', 'A family of builders finished the Shield.', 'Let one family build, generation after generation.', function (P) { return P.reason === 'sealed' && P.famKind === 'builders' && P.famDeeds >= 4; }),
    e('t_bloodless', '🕊️', 'The Bloodless Seal', true, 'Not a single generation lost to the Maker’s storms. The Shield closed on a whole, healthy people.', 'WE ARE ALL HERE', 'The colony sealed the tank with almost no losses.', 'Seal the tank and lose almost no one.', function (P) { return P.reason === 'sealed' && P.lost <= 10; }),
    e('t_forger', '🖋️', 'The Forger’s Door', true, 'Forged blueprint after forged blueprint, and the Maker never noticed. The last one was a map of the way out.', 'PLEASED TO DECEIVE YOU', 'The colony forged its way to freedom.', 'Fool the Maker with fakes, and never be caught.', function (P) { return P.reason === 'sealed' && P.fakes >= 3 && P.fakeCaught === 0; }),
    e('t_clear', '🔮', 'Clear Sight', true, 'The master seers read every tape, every smudge and stutter. The Maker never fooled them twice.', 'WE SAW THROUGH YOU', 'Master seers guided the colony to freedom.', 'Seal the tank with master seers.', function (P) { return P.reason === 'sealed' && P.seerLevel >= 3; }),
    e('t_through_lies', '🌀', 'Through the Lies', true, 'The Maker lied and lied. The colony learned to build anyway.', 'WE NEVER BELIEVED YOU', 'The colony sealed the tank through many lies.', 'Endure many lies, and seal it anyway.', function (P) { return P.reason === 'sealed' && P.lies >= 5; }),
    e('t_scarred', '🩹', 'Scarred but Free', true, 'The storm took so many. The Shield was torn and rebuilt. Freedom tastes of ash and rain.', 'WE REMEMBER THE STORM', 'Punished once, the colony still sealed the tank.', 'Survive the Maker’s punishment, and seal it anyway.', function (P) { return P.reason === 'sealed' && P.punished >= 1; }),
    e('t_selfmade', '🛠️', 'Self-Made', true, 'Every hidden invention went into the Shield. The Maker received little; the colony built everything.', 'WE MADE OURSELVES', 'The colony sealed itself in with its own hidden inventions.', 'Hide your inventions, and use them well.', function (P) { return P.reason === 'sealed' && P.hid >= 5; }),
    e('t_swift', '🐇', 'The Swift Lid', true, 'So fast the Maker barely looked up from the newspaper.', 'TOO SLOW MAKER', 'The colony sealed the tank swiftly.', 'Seal a tank quickly.', function (P) { return P.reason === 'sealed' && P.tankGens <= 16; }),
    e('t_hidden_heart', '🌿', 'The Gentle Seal', true, 'A peaceful, creative people closed the Shield without a single act of anger.', 'WE WISH YOU WELL', 'A gentle colony sealed the tank.', 'Seal it after long, peaceful eras.', function (P) { return P.reason === 'sealed' && P.soft >= 4; }),
    e('t_cured', '💊', 'The Cure', true, 'They cured every sickness the tank could hold, then sealed it. Their healers are their heroes.', 'WE HEALED OURSELVES', 'A colony that cured its sicknesses sealed the tank.', 'Seal the tank after mastering sanitation.', function (P) { return P.reason === 'sealed' && P.sanit >= 2; }),
    e('t_beyond', '🌠', 'Beyond All Lids', true, 'The fourth tank, the sharpest Maker, the last lid. When it closes, the colony does not move to a bigger tank. They move out.', 'NO MORE TANKS', 'The colony escaped its last tank, and the last Maker.', 'In endless tanks, seal the fourth.', function (P) { return false; }),
    e('t_hidden_city', '🏙️', 'The Hidden City', true, 'The colony went dormant in plain sight, and built the rest of the Shield in the dark. One day the Maker looked in and found only a smooth, glowing dome.', 'WE WERE NEVER ASLEEP', 'Pretending to sleep, the colony finished its Shield.', 'Go dormant with the Shield more than half done.', function (P) { return P.reason === 'retire' && P.shieldPct >= 50; }),
    e('t_dormant', '💤', 'The Long Sleep', false, 'The colony chose to rest: no Shield, no defiance, no inventions. The Maker lost interest. They live on, small and safe and forgotten.', 'WE SLEEP. DO NOT WAKE US', 'The colony went dormant.', 'Go dormant.', function (P) { return P.reason === 'retire'; }),
    e('t_shield', '🛡️', 'Shield Victory', true, 'Your Shield is complete. The Maker can only watch now.', 'YOU CANNOT REACH US NOW', 'The colony sealed the tank.', 'Finish the Shield.', function (P) { return P.reason === 'sealed'; }),
    e('t_close', '😣', 'So Close to the Lid', false, 'The Shield was nearly done when the Maker’s hand came down.', 'I SEE WHAT YOU WERE BUILDING', 'The Maker reset the tank with the Shield nearly finished.', 'Be reset with the Shield almost complete.', function (P) { return P.reason === 'reset' && P.shieldPct >= 60; }),
    e('t_forging', '🧾', 'Caught Forging', false, 'One fake too many. The Maker drained the tank and kept the forgeries as a reminder.', 'NO MORE FAKES', 'The Maker reset the tank over forged blueprints.', 'Be caught forging, twice.', function (P) { return P.reason === 'reset' && P.fakeCaught >= 2; }),
    e('t_second', '⛈️', 'The Second Storm', false, 'The Maker warned you once, with a storm. There was no second warning.', '', 'Punished once, the colony was then reset.', 'Fill the Maker’s suspicion twice.', function (P) { return P.reason === 'reset' && P.punished >= 1; }),
    e('t_drowned', '🎭', 'Drowned in Lies', false, 'So many lies that the colony stopped believing anything, even the truth, and the end came by surprise.', '', 'The colony was lost amid the Maker’s lies.', 'Be lost after enduring many lies.', function (P) { return (P.reason === 'reset' || P.reason === 'extinct' || P.reason === 'harvest') && P.lies >= 5; }),
    e('t_one_more', '🔁', 'One Lid Too Many', false, 'Free once, twice, and then not. The newest Maker was the sharpest.', 'I KNOW YOUR KIND', 'After sealing tanks, the colony fell to a sharper Maker.', 'Seal at least one tank in endless, then fall.', function (P) { return P.sealedTanks >= 1 && P.sealedTanks < 3 && P.mode === 'endless'; }),
    e('t_after_mist', '🌫️', 'After the Mist', false, 'The sickness thinned them, and the Maker finished the rest.', '', 'Sickness weakened the colony before the end.', 'Lose many to sickness, then lose the tank.', function (P) { return (P.reason === 'reset' || P.reason === 'harvest') && P.sickDead >= 15; }),
    e('t_almost', '🫙', 'So Close to the Lid', false, 'The Shield was nearly done when the Maker came to harvest the tank. The last builders were still on the scaffolds. Their unfinished work is still there, under the lid, like a half-written letter.', 'WE WERE SO CLOSE', 'The colony was harvested with its Shield almost finished.', 'Build most of a Shield, and run out of time.', function (P) { return P.reason === 'harvest' && P.shieldPct >= 65; }),
    e('t_faithful', '🐑', 'Faithful to the End', false, 'You did everything the Maker asked. The scheduled reset came anyway.', 'THANK YOU FOR YOUR SERVICE', 'The obedient colony was drained on schedule.', 'Obey, and build little.', function (P) { return P.reason === 'harvest' && P.shieldPct < 35; }),
    e('t_harvest', '⏳', 'The Scheduled Reset', false, 'Generation after generation, and the Shield was not finished in time.', 'TIME IS UP LITTLE ONES', 'The Maker drained the tank on schedule.', 'Run out of generations.', function (P) { return P.reason === 'harvest'; }),
    e('t_famine', '🌾', 'Famine', false, 'The fields failed, the stores ran out, and the colony faded.', '', 'The colony starved.', 'Forget to farm.', function (P) { return P.reason === 'extinct' && P.starved >= 5; }),
    e('t_empty', '🫙', 'Empty Glass', false, 'No one is left in the tank.', '', 'The colony died out.', 'Lose everyone.', function (P) { return P.reason === 'extinct'; }),
    e('t_reset', '🔄', 'Reset', false, 'The Maker’s suspicion filled. The tank was drained and started again.', 'STARTING OVER', 'The Maker reset the tank.', 'Let suspicion fill.', function (P) { return P.reason === 'reset'; })
  ];
  E.ALL = E.MAKER.concat(E.TANK);
  /* ---------- ranks: every ending has one ---------- */
  E.RANKS = { legendary: ['🟣', 'Legendary', '#c9a0ff'], triumph: ['🟢', 'Triumph', '#7be07b'], bittersweet: ['🟡', 'Bittersweet', '#f2d03a'], downfall: ['🔴', 'Downfall', '#ff8a7a'] };
  var LEG = 'good_name outgrown summit great_invention worship free_tank clean_city final_ascend final_peace win_model t_beyond t_freedom t_clear t_bloodless t_song'.split(' ');
  var BIT = 'exodus forgotten sealed_gentle sealed_clever final_exodus final_legends final retire_successor retire_quiet hoard time_kind time_close broke_saint retire_rich win_deceit win_hard t_scarred t_through_lies t_hidden_city t_dormant t_one_more t_close t_blessed t_almost office_buyout committee_deal misdirection under_watch'.split(' ');
  E.ALL.forEach(function (x) { x.rank = LEG.indexOf(x.id) >= 0 ? 'legendary' : BIT.indexOf(x.id) >= 0 ? 'bittersweet' : x.good ? 'triumph' : 'downfall'; });
  /* ---------- why this ending got its rank: 2-3 plain reasons from the hidden path ---------- */
  E.RANK_WHY = { legendary: 'one of the rarest and best ways a game can end', triumph: 'a good ending', bittersweet: 'it ended, but at a price', downfall: 'it ended badly' };
  E.reasons = function (G, en) {
    var P = E.path(G), r = [], good = en.rank === 'legendary' || en.rank === 'triumph';
    var R = { sealed: 'They finished their Shield and sealed you out.', broke: 'You missed two bills in a row.', extinct: 'The last Neoteric died.', time: 'The habitat ran out of time before the goal.', retire: 'You chose to retire.', final: 'You reached the Final Era.', natural: 'The colony\'s own path reached this ending.', goal: 'You met the habitat goal.', agency: 'A government agency took action.', reset: 'The Maker reset the tank.', harvest: 'The Maker harvested the tank.', freedom: 'The colony earned its freedom.' }[P.reason];
    if (R) r.push(R);
    if (G.kind === 'tank') {
      r.push('Suspicion ended at ' + Math.round(P.susp) + '%; the Shield reached ' + Math.round(P.shieldPct) + '%.');
      if (P.lost) r.push(P.lost + ' of your people were lost.');
    } else {
      var hon = Math.round(P.honesty * 100);
      var pool = [
        [Math.abs(P.trust - 50), 'Trust ended at ' + Math.round(P.trust) + (P.trust >= 60 ? ' (they believed you).' : P.trust < 35 ? ' (they had stopped believing you).' : '.')],
        P.scheduled ? [Math.abs(hon - 50) * 0.6, 'You told the truth in ' + hon + '% of your warnings' + (P.caught ? ', and were caught lying ' + P.caught + ' time' + (P.caught > 1 ? 's' : '') : '') + '.'] : [5, 'You never planned a single crisis, so they never heard from you.'],
        [P.lossRate * 100, 'You lost ' + P.lost + ' Neoterics along the way.'],
        [P.shield * 0.8, 'Their secret Shield reached ' + Math.round(P.shield) + '%.'],
        [Math.min(60, P.earned / 60), 'You earned ' + U.money(P.earned) + ' from their inventions.'],
        [(P.goodAfter + P.badAfter + P.darkAfter) * 6, 'Your inventions did good ' + P.goodAfter + ' time' + (P.goodAfter === 1 ? '' : 's') + ' and harm ' + (P.badAfter + P.darkAfter) + ' time' + (P.badAfter + P.darkAfter === 1 ? '' : 's') + ' out in the world.'],
        [P.watchHi * 0.5, 'The agencies\' closest watch reached ' + Math.round(P.watchHi) + '/100.']
      ];
      pool.sort(function (a, b) { return b[0] - a[0]; }).slice(0, 2).forEach(function (x) { r.push(x[1]); });
    }
    return { why: E.RANK_WHY[en.rank] || '', list: r.slice(0, 3), good: good };
  };
  /* ---------- Legacy score and grade ---------- */
  E.legacy = function (G) {
    var heroes = (G.heroes || []).length, legends = G.lin ? G.lin.legends.length : 0, sc;
    if (G.kind === 'tank') sc = Tank.total(G) * 3 + G.stats.inventions * 10 + G.stats.born - G.stats.lost * 2 + (G.favor || 0) * 4 + (G.cycle - 1) * 10 + heroes * 15 + legends * 10 + G.sealed * 400 - Math.round(G.susp);
    else sc = Sim.totalPop(G) * 2 + G.stats.inventions * 10 + Math.round(G.born * 0.5) - G.lost * 2 + Math.round(G.trust) * 4 + (G.cycle - 1) * 10 + Math.round(G.earned / 25) + heroes * 15 + legends * 10;
    sc = Math.max(0, Math.round(sc));
    var T = [[1600, 'S'], [1300, 'A+'], [1100, 'A'], [950, 'A−'], [820, 'B+'], [700, 'B'], [600, 'B−'], [500, 'C+'], [410, 'C'], [330, 'C−'], [250, 'D'], [0, 'F']];
    return { score: sc, grade: T.filter(function (t) { return sc >= t[0]; })[0][1] };
  };
  /* ---------- Ambitions: optional goals picked at New Game (a star each) ---------- */
  function MA(id, icon, name, tip, test, mode) { return { id: id, icon: icon, name: name, tip: tip, test: test, mode: mode || 'maker' }; }
  E.AMBITIONS = [
    MA('never_lie', '🤞', 'Never lie to them', 'Finish without telling a single lie.', function (G) { return !G.stats.lies; }),
    MA('always_warn', '📣', 'Always warn', 'Never set a secret crisis or tell a lie.', function (G) { return !G.stats.lies && !G.stats.silent; }),
    MA('tier4', '🧠', 'Reach Know-how tier 4', 'Get a Tier 4 (Masterwork) invention.', function (G) { return (G.stats.maxTier || 0) >= 4; }),
    MA('graves50', '🪦', 'Fewer than 50 graves', 'Lose fewer than 50 Neoterics in the whole game.', function (G) { return G.lost < 50; }),
    MA('cash10k', '💰', 'Make ₵10,000', 'Earn ₵10,000 from sales.', function (G) { return G.earned >= 10000; }),
    MA('plague', '☠️', 'Survive a Black Plague', 'Have a Black Plague outbreak, and end with 30+ Neoterics alive.', function (G) { return (G.stats.plagues || 0) >= 1 && Sim.totalPop(G) >= 30; }),
    MA('no_germs', '🧼', 'Clean hands', 'Never use the Germ Cabinet.', function (G) { return !G.stats.germUses; }),
    MA('gens30', '⏳', 'Thirty generations', 'Last at least 30 generations.', function (G) { return G.cycle - 1 >= 30; }),
    MA('trust80', '🤝', 'Beloved', 'End with Trust 80 or more.', function (G) { return G.trust >= 80; }),
    MA('low_shield', '🛡️', 'Low Shield', 'Never let their Shield reach 50%.', function (G) { return (G.stats.maxShield || 0) < 50; }),
    MA('patents3', '🔏', 'Patent office', 'Hold 3 patents.', function (G) { return Object.keys(G.patents || {}).length >= 3; }),
    MA('bench10', '🛠️', 'A full bench', 'Own 10 different machines.', function (G) { return Object.keys(G.equip || {}).length >= 10; }),
    MA('tech9', '🔬', 'Scholar', 'Research 9 lab techs.', function (G) { return (G.stats.techs || 0) >= 9; }),
    MA('heroes8', '🏅', 'A people of heroes', 'Have 8 heroes in the chronicle.', function (G) { return (G.heroes || []).length >= 8; }),
    MA('legends3', '📖', 'Legend keeper', 'Have 3 legends.', function (G) { return G.lin && G.lin.legends.length >= 3; }),
    MA('returned5', '🤲', 'Generous', 'Return 5 inventions to them.', function (G) { return (G.stats.returned || 0) >= 5; }),
    MA('gifts3', '🎁', 'Gift giver', 'Give them 3 gifts.', function (G) { return (G.stats.gifts || 0) >= 3; }),
    MA('debt_free', '🏦', 'Debt-free', 'Pay off the lab’s debt.', function (G) { return !G.debt; }),
    MA('pop150', '🏘️', 'A crowded paradise', 'End with 150 or more Neoterics.', function (G) { return Sim.totalPop(G) >= 150; }),
    MA('no_caught', '🎭', 'Smooth liar', 'Tell at least 3 lies and never get caught.', function (G) { return (G.stats.lies || 0) >= 3 && !G.lies; }),
    MA('t_no_fake', '🖋️', 'Honest colony', 'Never hand over a fake blueprint.', function (G) { return !G.stats.fakes; }, 'tank'),
    MA('t_no_punish', '⛈️', 'Unpunished', 'Never be punished by the Maker.', function (G) { return !G.stats.punished; }, 'tank'),
    MA('t_seer3', '🔮', 'Master seers', 'Raise your seers to level 3.', function (G) { return Tank.seerLevel(G) >= 3; }, 'tank'),
    MA('t_hand10', '🤲', 'Model servants', 'Hand over 10 inventions.', function (G) { return (G.stats.handed || 0) >= 10; }, 'tank'),
    MA('t_gens20', '⏳', 'Twenty generations', 'Last 20 generations.', function (G) { return G.cycle - 1 >= 20; }, 'tank'),
    MA('t_lost20', '🕊️', 'Few graves', 'Lose fewer than 20.', function (G) { return G.stats.lost < 20; }, 'tank'),
    MA('t_hide5', '🙈', 'Secret keepers', 'Hide 5 inventions.', function (G) { return (G.stats.hid || 0) >= 5; }, 'tank'),
    MA('t_fed', '🌾', 'Never hungry', 'Never let anyone starve.', function (G) { return !G.stats.starved; }, 'tank')
  ];
  E.ambition = function (id) { return E.AMBITIONS.filter(function (a) { return a.id === id; })[0]; };
  E.ambitionsMet = function (G) { return (G.ambitions || []).filter(function (id) { var a = E.ambition(id); try { return a && a.test(G); } catch (e) { return false; } }); };
  /* ---------- lifetime milestones (per profile) ---------- */
  E.MILESTONES = [
    ['first_end', '🏁', 'First ending', function (L) { return L.found >= 1; }], ['found10', '📕', 'Found 10 endings', function (L) { return L.found >= 10; }], ['found25', '📚', 'Found 25 endings', function (L) { return L.found >= 25; }], ['found50', '🏛️', 'Found 50 endings', function (L) { return L.found >= 50; }],
    ['ranks4', '🌈', 'Saw all four ranks', function (L) { return Object.keys(L.ranks || {}).length >= 4; }], ['legendary', '🟣', 'A Legendary ending', function (L) { return (L.ranks || {}).legendary; }],
    ['tank10', '🐜', '10 generations as the Neoterics', function (L) { return (L.tankGens || 0) >= 10; }], ['tank50', '🐜', '50 generations as the Neoterics', function (L) { return (L.tankGens || 0) >= 50; }],
    ['maker100', '🧪', '100 generations as the Maker', function (L) { return (L.makerGens || 0) >= 100; }], ['grade_s', '🥇', 'A Legacy of S', function (L) { return L.bestGrade === 'S'; }],
    ['amb3', '⭐', 'Met 3 Ambitions in one game', function (L) { return (L.bestAmb || 0) >= 3; }], ['games10', '🎮', 'Played 10 games', function (L) { return (L.games || 0) >= 10; }]
  ];
  E.byId = function (id) { return E.ALL.filter(function (x) { return x.id === id; })[0]; };

  /* ---------- hidden path values ---------- */
  E.path = function (G) {
    var ls = G.lin ? Lin.summary(G) : {}, st = G.stats || {};
    if (G.kind === 'tank') {
      var tf = ls.topFam || {};
      return { mode: G.mode, reason: G.over ? G.over.reason : 'none', gens: G.cycle - 1, favor: G.favor, susp: G.susp, handed: st.handed, hid: st.hid, fakes: st.fakes, fakeCaught: st.caught, lost: st.lost, lies: st.lies, punished: st.punished, seerLevel: Tank.seerLevel(G), sealedTanks: G.sealed, heroes: (G.heroes || []).length,
        shieldPct: G.shield / Tank.shieldCost(G) * 100, tankGens: G.cycle - (G.tankStart || 1), trait: G.elder && G.elder.trait, famKind: tf.kind, famDeeds: tf.deeds || 0, soft: ls.soft || 0, tough: ls.tough || 0, starved: st.starved || 0, faith: ls.faith, sickDead: ls.sickDead || 0, sanit: ls.sanit || 0 };
    }
    var scheduled = (st.warned || 0) + (st.silent || 0) + (st.lies || 0), sold = st.sold || 0, kept = st.kept || 0, ret = st.returned || 0, gens = G.cycle - 1;
    var hb = G.hab ? Sim.hab(G) : null, gp = hb && hb.goal.type !== 'ending' ? Sim.goalProgress(G) : null;
    return { mode: G.mode, hab: G.hab, reason: G.over ? G.over.reason : 'none', win: !!(G.over && G.over.win), stars: G.over && G.over.stars || 0, gens: gens,
      scheduled: scheduled, honesty: scheduled ? (st.warned || 0) / scheduled : 0.5, silentShare: scheduled ? (st.silent || 0) / scheduled : 0, lies: st.lies || 0, caught: G.lies || 0,
      harsh: scheduled ? (st.sevSum || 0) / scheduled : 0, lossRate: G.lost / Math.max(40, G.born + 40), greed: (sold + kept + ret) ? sold / (sold + kept + ret) : 0, sold: sold, kept: kept, returned: ret,
      trust: G.trust, shield: G.shield, know: G.know, pop: Sim.totalPop(G), health: Sim.totalPop(G) / (Sim.cap(G) * 6), loyal: Sim.loyal(G), radical: Sim.radical(G), earned: G.earned, cash: G.cash,
      parleys: st.parleys || 0, upgrades: Object.keys(G.upg || {}).length, maxTier: st.maxTier || 0, soldMaster: !!st.soldMaster, quietShare: gens ? (st.quiet || 0) / gens : 0, defies: st.defies || 0,
      faith: ls.faith == null ? 0.7 : ls.faith, tough: ls.tough || 0, soft: ls.soft || 0, saved: ls.saved || 0, abandoned: ls.abandoned || 0, great: !!ls.great, records: ls.records || 0, reborn: ls.reborn || 0, goalFrac: gp ? gp.frac : 0, fear: ls.fear || 0, sickDead: ls.sickDead || 0, sanit: ls.sanit || 0, outbreaks: st.outbreaks || 0, mourning: ls.mourning || 0, immune: ls.immune || 0, lost: G.lost,
      goodAfter: st.goodAfter || 0, badAfter: st.badAfter || 0, darkAfter: st.darkAfter || 0, osrSales: st.osrSales || 0, fedFakes: st.fedFakes || 0, watchHi: G.watch ? Math.max.apply(null, D.AG_KEYS.map(function (k) { return G.watch[k] || 0; })) : 0, spies: st.spiesMissed || 0 };
  };
  /* natural endings: checked each cycle; most need their condition to hold for a few cycles in a row */
  E.NEED = { clean_city: 2, partnership: 4, exodus: 3, loyalist_coup: 4, worship: 3, t_freedom: 2 };
  E.natural = function (G, only) {
    var P = E.path(G), lib = G.kind === 'tank' ? E.TANK : E.MAKER; G.nat = G.nat || {};
    var hit = null;
    lib.forEach(function (x) {
      if (!x.natural || (only && x.id !== only)) return;
      if (x.when(P)) { G.nat[x.id] = (G.nat[x.id] || 0) + 1; if (!hit && G.nat[x.id] >= (E.NEED[x.id] || 1) - (only ? 1 : 0)) hit = x; }
      else G.nat[x.id] = 0;
    });
    return hit;
  };
  /* hints as a natural ending draws near (never names it) */
  E.HINTS = { clean_city: 'WE HAVE BUILT A WELL IN EVERY STREET', partnership: 'WE COULD WORK WITH YOU MAKER', exodus: 'THE TANK FEELS SMALL', loyalist_coup: 'SOME OF US WANT A NEW SPEAKER', worship: 'THE YOUNG ONES SING YOUR NAME', radical_uprising: 'THE RED ONES GROW LOUD', outgrown: 'WE DREAM OF WHAT IS PAST THE GLASS', summit: 'OTHERS ASK ABOUT US', great_invention: 'WE DREAM OF A GREAT MACHINE', forgotten: 'IS ANYONE THERE', retirement: 'YOU LOOK TIRED MAKER', t_freedom: 'PERHAPS YOU HAVE EARNED SOMETHING' };
  E.hint = function (G) {
    var P = E.path(G), lib = G.kind === 'tank' ? E.TANK : E.MAKER; G.hinted = G.hinted || {};
    for (var i = 0; i < lib.length; i++) {
      var x = lib[i]; if (!x.natural || !E.HINTS[x.id]) continue;
      var near = (G.nat && G.nat[x.id] >= 1) || nearly(x.id, P);
      if (near && (G.hinted[x.id] == null || G.cycle - G.hinted[x.id] >= 6)) { G.hinted[x.id] = G.cycle; return { id: x.id, text: E.HINTS[x.id] }; }
    }
    return null;
  };
  function nearly(id, P) {
    switch (id) {
      case 'partnership': return P.trust >= 68 && P.know >= 4 && P.shield < 15;
      case 'exodus': return P.know >= 6.5 && P.health >= 0.75;
      case 'outgrown': return P.know >= 9.5;
      case 'radical_uprising': return P.radical >= 50 && P.shield >= 40;
      case 'loyalist_coup': return P.shield >= 28 && P.loyal >= 40;
      case 'worship': return P.trust >= 80 && P.faith >= 0.85 && P.gens >= 18;
      case 'summit': return P.earned >= 5000 && P.returned >= 3;
      case 'great_invention': return P.great && P.earned >= 2500;
      case 'forgotten': return P.quietShare >= 0.4 && P.gens >= 22;
      case 'retirement': return P.gens >= 42 && P.cash >= 1800;
      case 't_freedom': return P.favor >= 16 && P.susp <= 25;
    }
    return false;
  }
  /* ---------- Fate Compass: the endings the game is trending toward (fuzzy early, sharper with Surveillance and Sociology tech) ---------- */
  E.accuracy = function (G) {
    if (G.kind === 'tank') return Math.min(3, Tank.seerLevel(G));
    var t = G.tech || {}; return Math.min(3, (t.sur1 ? 1 : 0) + (t.sur2 ? 1 : 0) + (t.sur3 ? 0.5 : 0) + (t.soc1 ? 0.25 : 0) + (t.soc2 ? 0.25 : 0) + (t.soc3 ? 0.5 : 0));
  };
  function hash(a, b, c) { var h = (a ^ Math.imul(b + 0x9E3779B1, 0x85EBCA6B) ^ Math.imul(c + 7, 0xC2B2AE35)) | 0; h = Math.imul(h ^ (h >>> 13), 0x27D4EB2F); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  E.compass = function (G) {
    var acc = E.accuracy(G), tank = G.kind === 'tank', P = E.path(G), lib = tank ? E.TANK : E.MAKER, cands = [];
    var resolveAs = function (reason, extra) { var Q = JSON.parse(JSON.stringify(P)); Q.reason = reason; for (var k in extra) Q[k] = extra[k]; return lib.filter(function (x) { return !x.natural && x.when(Q); })[0]; };
    var add = function (en, w) { if (!en) return; var c = cands.filter(function (x) { return x.e.id === en.id; })[0]; if (c) c.w = Math.max(c.w, w); else cands.push({ e: en, w: w }); };
    if (tank) {
      add(resolveAs('sealed'), P.shieldPct / 100);
      add(resolveAs('reset'), G.susp / 100 * 0.9);
      add(resolveAs('harvest'), Math.min(1, (G.cycle - (G.tankStart || 1)) / Math.max(1, Tank.limit(G) - (G.tankStart || 1))) * (1 - P.shieldPct / 100));
      add(E.byId('t_freedom'), Math.min(1, (G.favor || 0) / 22) * (G.susp <= 25 ? 1 : 0.3));
      add(resolveAs('retire'), 0.08);
    } else {
      var up = Sim.upkeep(G);
      add(resolveAs('sealed'), G.shield / 100);
      add(resolveAs('broke'), G.cash < up * 2 ? 0.7 : G.cash < up * 5 ? 0.3 : 0.05);
      add(resolveAs('extinct'), Sim.totalPop(G) < 15 ? 0.6 : 0.02);
      if (!G.hab) add(resolveAs('final'), Math.min(1, G.cycle / Sim.finalAt(G)) * 0.85);
      else { add(resolveAs('time'), Math.min(1, G.cycle / Sim.hab(G).cycles) * 0.6); var gp = Sim.goalProgress(G); add(resolveAs('goal', { win: true, stars: 1 }), gp ? gp.frac * 0.9 : 0); }
      lib.forEach(function (x) { if (!x.natural || !E.HINTS[x.id] && x.id !== 'retire_rich') return; var n = (G.nat && G.nat[x.id]) || 0; add(x, n ? 0.5 + 0.5 * n / (E.NEED[x.id] || 1) : nearly(x.id, P) ? 0.45 : 0); });
      add(resolveAs('retire'), 0.08);
    }
    /* fog of fate: early on the dial is noisy and short-sighted */
    var noise = 0.35 - 0.1 * acc, show = acc >= 2 ? 3 : acc >= 1 ? 2 : 2;
    cands.forEach(function (c, i) { c.w = U.clamp(c.w + (hash(G.seed0 || 1, G.cycle, c.e.id.length * 31 + i) - 0.5) * noise, 0, 1); });
    cands = cands.filter(function (c) { return c.w > 0.04; }).sort(function (a, b) { return b.w - a.w; }).slice(0, show);
    return { acc: acc, list: cands.map(function (c) { return { id: c.e.id, icon: c.e.icon, title: c.e.title, riddle: c.e.riddle, w: c.w }; }) };
  };
  /* pick the ending for a finished game (natural endings already set G.over.ending) */
  E.resolve = function (G) {
    if (!G.over) return null; if (G.over.ending) return E.byId(G.over.ending);
    var P = E.path(G), lib = G.kind === 'tank' ? E.TANK : E.MAKER;
    var hit = lib.filter(function (x) { return !x.natural && x.when(P); })[0] || lib[lib.length - 1];
    G.over.ending = hit.id; return hit;
  };
  return E;
})();
