/* The shelf. To add a game: put its folder in games/<id>/, add a cover in covers/<id>.jpg, and add one entry here.
 * prefix: the room prefix passed to tools/add-game.sh (it ties open rooms to their game).
 * See README.md, "Add a game".
 * by: who made it (shown on the card and the game sheet). Leave it out for Andy Mattick's games. */
window.ARCADE_GAMES = [
  {
    id: 'stick-pilot', prefix: 'sp', name: 'Stick Pilot', players: '1 player, alone or against bots, or 2 to 6 online', time: 'about 3 minutes a flight, a long career', band: '#e2382c',
    blurb: 'Pass your pilot\'s license, then run an air taxi with one bad plane. Fight the wind, ice, fog and storms, listen to a tower that keeps changing its mind, and try to land softly enough to get paid. Check the parts yourself at inspections: a crack you miss flies with you. Save up for better planes, win over five contacts, and climb from Nobody to Legend. Fly between islands, land on aircraft carriers and on ships in the sky, drop crates, or buy a helicopter. Pilots die. The company hires another one. Online, everybody plans at once, shares the same sky and races for rings. And at The Front, two squadrons of biplanes fight it out: bomb, take photos, burst balloons, dodge the ground guns and get home. Then They Came for the Cows: mother ships over four maps, everybody on the same side, and five seconds to fly a plane into the open belly.',
    how: 'Phone or computer. Power makes you climb, the nose sets your speed. It is hard at first, on purpose. Saves after every flight.',
    added: '2026-12-22'
  },
  {
    id: 'chicken-math', prefix: 'cm', name: 'Chicken Math', players: '1 player vs 2 or 3 rival farms', time: 'about 20 to 40 minutes', band: '#6a9a3a',
    blurb: 'Run a one-acre chicken farm next to an open field. Every bird has a name, a look, quirks and a life story. Build coops, runs, fences and traps on your lot, where space is tight, and watch the fox come down from the field at night. Spend time with your hens, breed chicks that take after their parents, pay the bills when money runs short, and walk your best bird into the ring at the county fair.',
    how: 'Tap to play, on a phone or a computer. A short tour on your first game. Saves after every move.',
    added: '2026-12-20'
  },
  {
    id: 'unconventional-thief', prefix: 'ut', name: 'A Very Unconventional Thief', by: 'Sam Mattick', players: '1 player, on a computer (keyboard and mouse)', time: 'about 10 minutes a night', band: '#a3201b',
    blurb: 'Break into a dark house with a list of ten things to take before the owner comes home at midnight. Find the unlatched window or pick the lock, get the cellar key, pull down the attic ladder, oil the hinges and creep past the dog. Keep your flashlight out of the windows or the neighbours call the police. When he is home he hears, notices and searches, and he follows you up the ladder. Scary: being chased and caught, for older players.',
    how: 'Computer only: WASD to move, mouse to look, E to take things. Each night is numbered, so you can replay one.',
    added: '2026-12-20'
  },
  {
    id: 'dead-reckoning', prefix: 'dr', name: 'Dead Reckoning', by: 'Sam Mattick', players: '1 player', time: 'about 20 to 60 minutes a run (short, standard or long road)', band: '#8e2b1e',
    blurb: 'The dead are walking, and they are following you. Lead a band of survivors across an inked map to one far place, choosing each stop yourself: a safe barn, a rich and risky depot, a shortcut over a toll bridge. Send the right person in, keep the pack light, deal with the groups who run the crossings, and keep ahead of the Tide. Your people remember what you did. Grim: death, loss and hard choices, for older players.',
    how: 'One player. Tap a place on the map, then Walk there. Saves after every choice.',
    added: '2026-12-19'
  },
  {
    id: 'cryonation', prefix: 'cn', name: 'CryoNation', by: 'Jeremy Mattick', players: '1 player vs 3 bots, or 2 to 4 online', time: 'about 30 to 45 minutes', band: '#6fb3a8',
    blurb: 'The AI woke you on a frozen planet, and the planet is angry too. Each round, play three cards to send your people out: every card drops a coloured cube in the Volcano. Two cubes come out, and the President or a Czar picks who to please, the AI or the planet; the other one bites. After ten rounds the three biggest colours pay whoever has the most people and buildings of that colour. The smallest pays nothing. You have a secret goal too.',
    how: 'Play alone against three bots, or online with a room code: 2 to 4 people, bots take the empty seats. A guided first round shows each step. Solo saves after every move.',
    added: '2026-12-21'
  },
  {
    id: 'treasure-chase', prefix: 'tc', name: 'The Great Treasure Chase', players: '1 player, or a race: vs the computer or 2 to 4 on one device', time: 'about 10 to 25 minutes a case', band: '#c4402f',
    blurb: 'A thief has stolen a treasure. Question witnesses, solve geography and history clues to follow the trail city by city, make out a warrant for the right suspect and raid the hideout before the clock runs out. 35 cities, 140 clues, 16 suspects.',
    added: '2026-12-12'
  },
  {
    id: 'frame-job', prefix: 'fj', name: 'Frame Job', players: '2 players: the thief or the detectives, vs bots, on one device or online', time: 'about 15 to 25 minutes', band: '#b08a3a',
    blurb: 'A museum heist of hidden moves. One player is a thief nobody can see: sneak in, cut three masterpieces from their frames and slip out before dawn. The other side is three detectives with cameras, motion sensors, a sniffer dog and padlocks, hunting for clues.',
    how: 'Play the thief or the detectives against bots, pass one device (a curtain hides the thief), or play online with a room code.',
    added: '2026-12-12'
  },
  {
    id: 'state-of-the-onion', prefix: 'so', name: 'State of the Onion', players: '5 candidates: 1 to 5 people, bots fill the rest', time: 'about 25 to 40 minutes', band: '#1e3a5f',
    blurb: 'Five vegetables run for President. Each round five States open, each wanting something different on three silly issues. Play your cards face down, win States and Regions, nudge the count if you dare (and roll for fraud), and form a coalition or go it alone.',
    how: 'Play against four CPU candidates, pass one device around, or online with a room code.',
    added: '2026-12-12'
  },
  {
    id: 'lanternmoor', prefix: 'lm', name: 'Lanternmoor', by: 'Justin Mattick', players: '1 player, or 2 on one screen', time: 'about 20 to 40 minutes a realm', band: '#c98a2b',
    blurb: 'A dragon stole the Great Lantern. Borrow a horse, cart or rowboat, ride five walled realms, rescue a princess from the trolls, sneak past vampire guards, and beat goblins, skeletons, wolf-folk, orcs and five dragons. Every group, monsters and people, has jobs for you: help one and its rivals remember.',
    how: 'Play alone, or two players on one screen (split screen).',
    added: '2026-12-10'
  },
  {
    id: 'castle-siege', prefix: 'cs', name: 'Castle Siege', by: 'Justin Mattick', players: '1 player vs the computer, or 2 on one device', time: 'about 15 to 30 minutes a battle', band: '#9e2b25',
    blurb: 'Storm a castle or hold it. Send peasants for food, wood, stone and gold, raise an army, and break the walls with rams, ladders and trebuchets. Twelve castles to take, twelve to hold, and a designer to build your own.',
    how: 'Play against the computer, or two players on one device.',
    added: '2026-12-10'
  },
  /* Justin Mattick's eight new games (pull requests #173 to #180). Each waits as "soon" until Andy merges the game itself;
   * then drop its soon flag and set added to that day. Prefix: the room and save marker; Ten Lands' own config.js uses 'tenlands'. */
  {
    id: 'ten-lands', prefix: 'tenlands', name: 'Tales of the Ten Lands', by: 'Justin Mattick', players: '1 player, or 2 on one screen', time: 'as long as you like, saved as you go', band: '#b8862e',
    blurb: 'Ten mythical lands run by gangs of monsters, from the haunted harbor of Gloomharbor to Corsair Coast, Deepforge Hold and Frostfjord. Answer the speaking stones for missions, take a wagon, a beast or a boat to get around, work shifts for steady gold, and keep the Watch off your back. Earn a land\'s respect to free it and open the road to the next one. Every gang hides what it really wants: collect the clues. Cartoon fights, no gore. Made for teens and adults.',
    how: 'Keyboard, or touch controls on a phone. Three save slots and an autosave.',
    added: '2026-12-26'
  },
  {
    id: 'wildhearth', prefix: 'wh', name: 'Wildhearth', by: 'Justin Mattick', players: '1 to 5 families, each a person on this device or the computer', time: '24 rounds', band: '#4f7a3a',
    blurb: 'Your family steps off the boat in Philobosachusetts, a wild country where giants, centaurs and other mythical peoples already live. Each turn, move along the roads, then clear, build, gather, explore and make deals. Feed everyone through the winters, grow New Ashford from a camp into a town, win over (or anger) your neighbours, and find out what happened to the lost Greywater Company. The family with the most standing at Founders\' Rock wins. Made for teens and adults.',
    how: 'Ned the tutor walks you through the first turns. Saves as you go, with named saves too.',
    added: '2026-12-26'
  },
  {
    id: 'mini-golf-playorama', prefix: 'mg', name: 'Mini Golf Playorama', by: 'Justin Mattick', players: '1 player', time: 'a park you keep growing (Relaxed, Standard or Tycoon)', band: '#2f7fd6',
    blurb: 'Design mini golf holes tile by tile, then putt them in 3D. Open the park, set prices, hire a crew and keep the place clean, because every customer really putts your holes and reviews them. Seven themed courses, from Backyard Classic and Pirate Cove to Dino Valley and Candy Land, a rival park across town plotting against you, and Marge, who steals at night. Made for teens and adults.',
    how: 'Hank the groundskeeper shows you how to build your first hole. Several save slots.',
    added: '2026-12-26'
  },
  {
    id: 'block-brawlers', prefix: 'bb', name: 'Block Brawlers', by: 'Justin Mattick', players: '1 player vs computer cars', time: 'up to 3 minutes a brawl', band: '#f08a24',
    blurb: 'Build a car block by block in the garage: wood, steel, engines, wheels and weapons. Every block has real weight, so a tall car tips over and a heavy one hits hard. Then drive it into an arena and knock the blocks off your rivals until you are the last car moving. Nine arenas, each with a duel, a melee and a boss, and coins and salvage for better parts and traps. Made for teens and adults.',
    how: 'Keyboard (WASD, Space to fire), or on-screen buttons on a phone. Several save slots.',
    added: '2026-12-26'
  },
  {
    id: 'doodle-clash', prefix: 'dc', name: 'Doodle Clash', by: 'Justin Mattick', players: '1 player vs the computer, or 2 on one device', time: 'one fort at a time', band: '#3b6fd8',
    blurb: 'Draw your own cannon, soldiers and weapons, then name them: the name decides what they can do, so a soldier named Knight or Dragon fights his own way. Send them across the notebook page and smash the other fort. Story, quick battles on a map, puzzles, a draw-off and a sandbox. Made for teens and adults.',
    how: 'Draw with a finger or the mouse. Saves by itself, with save slots and profiles.',
    added: '2026-12-26'
  },
  {
    id: 'car-fall', prefix: 'cf', name: 'Car Fall', by: 'Justin Mattick', players: '1 player', time: 'one jump at a time', band: '#e0a81c',
    blurb: 'Hold Drive, hit the ramp and fly off the mountain. Steer through rings, bonk the balloons and see how far you get. Then fix your dented car, or melt it down into cubes and build a new one from a blueprint. Six places to fly from, from Sunny Meadows to a low-gravity Moon Crater. Made for teens and adults.',
    how: 'Hold Drive and steer, on a phone or a computer. Saves by itself, with save slots and profiles.',
    added: '2026-12-26'
  },
  {
    id: 'archer-ragdoll', prefix: 'ar', name: 'Archer Ragdoll', by: 'Justin Mattick', players: '1 player vs the computer', time: 'one duel at a time', band: '#8a5a2b',
    blurb: 'Pull back, let go and hit him: an archery duel between two castles, where every arrow lands on a head, chest, arm or leg. Send swordsmen, knights and shovelers across, build up your castle\'s defences, and buy new arrows, armour and buddies between rounds. Four levels, from Easy to Nightmare. Made for teens and adults.',
    how: 'Drag back and let go, on a phone or a computer. Saves by itself, with save slots and profiles.',
    added: '2026-12-26'
  },
  {
    id: 'sea-ship', prefix: 'sh', name: 'Sea Ship Sandbox', by: 'Justin Mattick', players: '1 player', time: 'as long as you like', band: '#1e6fb0',
    blurb: 'A sea you can play with. Sink ships with cannonballs, rocks and more, or grab the water itself with the Water Hand and pull up waves and trenches. Then send a diver down to the wreck to search for treasure and dodge the sharks. 16 ships and 17 tools to collect. Made for teens and adults.',
    how: 'Tap the sea to use a tool, on a phone or a computer. Saves by itself, with save slots and profiles.',
    added: '2026-12-26'
  },
  {
    id: 'neoterica', prefix: 'neo', name: 'Neoterica', by: 'Justin Mattick', players: '1 player', time: 'about 30 to 60 minutes a tank', band: '#4fe0cf',
    blurb: 'Grow a tiny, fast-living people in a glass tank on your lab bench. Warn them of the crises your machines will send, watch them prepare, and sell what they invent, while six nosy government agencies watch your lab. Lie to them if it pays. Or switch sides and play the tiny people, building a secret Shield under the giant\'s nose.',
    how: 'Play alone. Endless tank, a seven-habitat campaign, or play the Neoterics.',
    added: '2026-12-26'
  },
  {
    id: 'art-shop', prefix: 'as', name: 'Art Shop', by: 'Justin Mattick', players: '1 player', time: 'one order at a time', band: '#f2a33a',
    blurb: 'Run a little art shop. Customers ask for a bead necklace, a pot, a T-shirt or a face painting, and you make it step by step: mould and string the beads, shape a pot on the spinning wheel, heat-press pictures on a shirt, or paint a tiger face. Earn coins, buy new colours and designs, and hang your best pieces on the gallery wall.',
    how: 'Tap or click, on a phone or a computer. Saves by itself, with save slots and profiles.',
    added: '2026-12-26'
  },
  {
    id: 'breach-line', prefix: 'bl', name: 'Breach Line', players: '1 to 4 players, co-op or as the Hive', time: 'about 40 to 60 minutes', band: '#ff8a2a',
    blurb: 'Giant bugs crawl out of an ocean rift toward the sea wall. Hold the line with cards and three giant mechs, beat the bosses, then dive into the rift to kill the Hive Mother. Or play the Hive.',
    added: '2026-11-30'
  },
  {
    id: 'outlaw-trail', prefix: 'ot', name: 'Outlaw Trail (prototype)', players: '1 player, or 1-v-1 online', time: 'about 30 to 40 minutes', band: '#8a4b22',
    blurb: 'Ride a gang from Missouri to Mexico, job to job: scout the targets, pull the heist in real time, outrun the posse. Or play the Marshal against a friend.',
    added: '2026-11-29'
  },
  {
    id: 'jesse-james', prefix: 'jj', name: 'Chasing Jesse James', players: '2 to 6 players', time: 'about 30 to 45 minutes', band: '#a8382c',
    blurb: 'An outlaw hides on 200 stops of the 1870s border country. The posse rides by horse, stagecoach and train; he robs banks, changes clothes and steals horses to stay ahead.',
    added: '2026-11-29'
  },
  {
    id: 'iron-fronts', prefix: 'if', name: 'Iron Fronts', players: '2 or 3 players', time: 'about 45 to 60 minutes', band: '#c9a24a',
    blurb: 'World war on a 3D relief map: the Eastern Front 1941 or the Pacific 1941. Buy armies, fleets and air forces, land troops from the sea, fight battles in rounds of dice.',
    added: '2026-11-29'
  },
  {
    id: 'last-stand', prefix: 'ls', name: 'Last Stand', players: '1 to 4 players, or vs bots', time: '45 to 60 minutes', band: '#2f6fd6',
    blurb: 'Good news: you discovered alien life three times. Bad news: they all want you dead. Lead the resistance across three cities, work out what you are fighting in the Field Guide, and turn the tide.',
    added: '2026-11-28'
  },
  {
    id: 'rebels-redcoats', prefix: 'rc', name: 'Patriots\u2019 Road', players: '2 players or vs a bot', time: 'about 45 minutes', band: '#8a2a1c',
    blurb: 'The whole Revolution on one 3D map. March stacked armies, sail the Royal Navy, draw skirmish cards, and capture Washington or every British general.',
    added: '2026-11-28'
  },
  {
    id: 'spirit-76', prefix: 'sv', name: "Spirit of '76", players: '2 players or vs a bot', time: '20 minutes a battle', band: '#2c56a8',
    blurb: 'Fight the Revolution from Lexington to Yorktown: a 10-battle campaign where every victory carries into the next.',
    added: '2026-11-28'
  },
  {
    id: 'iron-veil', prefix: 'iv', name: 'Iron Veil', players: '2 or 4 players', time: 'about 25 minutes', band: '#8a1c24',
    blurb: 'Hide your army, bluff with your Marshal, and capture the enemy flag. Crawling bombs, powers and 2 vs 2 if you dare.',
    added: '2026-11-28'
  },
  {
    id: 'legions-of-rome', prefix: 'lr', name: 'Legions of Rome', players: '2 to 6 players', time: 'about 60 to 90 minutes', band: '#6b2a8a',
    blurb: 'Six Caesars fight for the empire. March legions, build cities, sign treaties, and capture every rival Caesar.',
    added: '2026-11-27'
  },
  {
    id: 'silent-deep', prefix: 'sd', name: 'Silent Deep', players: '1 to 4 players: the submarine or the alien fleet', time: 'about 20 to 30 minutes', band: '#0d4a3f',
    blurb: 'Captain Nemo\'s brass submarine against an alien fleet that hears the sea only through its buoys. Slip past on a secret errand, or call the salvos: was that ripple the Nautilus, or the giant squid?',
    added: '2026-11-30'
  },
  {
    id: 'sky-aces', prefix: 'sa', name: 'Sky Aces', players: '2 to 4 players', time: 'about 20 minutes', band: '#5a6b2e',
    blurb: 'Biplane raids over the trenches. Hunt down hidden factories and bridges, and bomb them before they bomb yours.',
    added: '2026-11-25'
  },
  {
    id: 'midnight-manor', prefix: 'mm', name: 'Midnight Manor', players: '2 to 4 players', time: 'about 20 minutes', band: '#2b1f52',
    blurb: 'Build a haunted mansion one door at a time, find the right chest, and carry the gold out the front door.',
    added: '2026-11-25'
  },
  {
    id: 'rust-runners', prefix: 'rr', name: 'Rust Runners', players: '2 to 4 players', time: 'about 20 minutes', band: '#e8742a',
    blurb: 'Race three rigs down a desert highway. Everyone picks in secret, then all rigs drive at once.',
    added: '2026-11-25'
  },
  {
    id: 'strata-strike', prefix: 'ss', name: 'Strata Strike', players: '2 to 4 players', time: 'about 20 minutes', band: '#1d4e89',
    blurb: 'Subs, hovercraft, choppers and satellites fight for the same squares. Knock out every enemy HQ.',
    added: '2026-11-25'
  },
  {
    id: 'signal-noise', soon: true, prefix: 'sn', name: 'Signal and Noise', players: '2 to 6 players', time: 'about 20 minutes', band: '#c98a2b',
    blurb: 'Two machines fight over a city with people. Every night you get two case files. Choose who you serve.',
    added: '2026-11-25'
  },
  {
    id: 'end-of-track', prefix: 'et', name: 'End of Track', players: '2 or 4 players', time: 'about 60 to 90 minutes', band: '#7a2a14',
    blurb: 'Race to build the first railroad across the 1860s West, hex by hex over rivers, the Rockies and the Sierra, always one payday from bankruptcy.',
    added: '2026-12-01'
  },
  {
    id: 'last-fleet', prefix: 'lf', name: 'Last Fleet', players: '2 to 5 players', time: 'about 40 to 90 minutes', band: '#3a4f8a',
    blurb: 'Run a relay of carrier stations around a ring of star systems: drop troopers on bug worlds, mine them, build bases that charge your rivals, and keep the hive mothers from breaking out.',
    added: '2026-12-01'
  },
  {
    id: 'wanderdisc', prefix: 'wd', name: 'Wanderdisc', players: '1 player, or 2–4 on one device', time: 'about 20 to 30 minutes a tour', band: '#1f8fb0',
    blurb: 'A disc golf trip around the world: 39 holes from Kyoto to the Cliffs of Moher. Read the wind, skip a disc across a lagoon, thread a mando, and beat career rivals whose throws you can watch as ghosts. No online play: solo, or pass one device round.',
    added: '2026-12-02'
  },
  {
    id: 'pinwheel', prefix: 'pw', name: 'Pinwheel Fun Center', players: '1 player', time: 'about 30 to 45 minutes a map (18-map campaign)', band: '#ff6a45',
    blurb: 'Build a clay bowling alley into a family fun center: lanes with real scores, bumper cars, laser tag, a roller rink and an escape room. Keep guests fed and happy, hire the right crew, book parties and leagues, and win an 18-map campaign against MegaBowl.',
    added: '2026-12-02'
  }
];
