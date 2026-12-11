/* Lanternmoor: content tables (realms, monster factions, dragons, quests, events, arms, upgrades).
   Plain data, no window or document, so the engine API (api.js) and a Unity port can load it too.
   Original game "Neon Asphalt" by Justin Mattick; medieval reskin for Andy's Game Shelf. */
(function (root) {
const M = (title, intro, steps, pts, out, type) => ({ title, intro, steps, pts, out: out || '', type: type || '' });

/* ---------- the five realms (old cities: same map seeds, water and layout, new look) ---------- */
const CITIES = [
 { id: 'bay', n: 'Thornwick', tag: 'A castle on the river and a drawbridge that never stops', target: 200000, open: 1,
   D: { seed: 4711, water: [{ row: 3 }, { sea: 1 }], pal: { road: '#a89a84', walk: '#d0c2a2', plaza: '#c4aa84' }, mix: { shops: 3, tower: 2, houses: 3, warehouse: 1, park: 1 },
     roofs: ['#a8503a', '#c9a24a', '#8a4a32', '#6a6e78', '#b8963e'], walls: ['#e8dcc0', '#d8c8a8', '#efe4cc', '#cdbb98', '#e2d2b0'],
     traffic: ['car', 'car', 'car', 'taxi', 'van', 'van', 'truck', 'bus', 'sports', 'pickup', 'pickup', 'limo'], cars: ['car', 'car', 'sports', 'muscle', 'pickup', 'van', 'super'], hgt: [1, 1.1], parked: 44 },
   gangs: ['rats', 'velvet', 'kings'], radio: ['wave', 'kbay', 'talk'], drawbridge: 1, ferry: 1, weather: ['clear', 'clear', 'rain', 'fog'], road: "The King's Road",
   dragon: 'ashgrin' },
 { id: 'sun', n: 'Saltmere', tag: 'Sea cliffs, fishing boats and a manor nobody visits at night', target: 300000, open: 1,
   D: { seed: 9091, water: [{ sea: 1 }, { col: 1 }], pal: { grass: '#7aa452', grass2: '#74a04e', park: '#66984a', sand: '#e6d29a', walk: '#d2c4a6', plaza: '#c8b490', water: '#3a8aa8', water2: '#86c4d6', road: '#b4a890' }, mix: { houses: 3, shops: 3, tower: 2, park: 2 },
     roofs: ['#b8603e', '#d8a050', '#e8e0c8', '#a8503a', '#8aa0a8'], walls: ['#f2e6c8', '#ecd8b8', '#e6ecea', '#e8d4c8'], trees: ['#4a9a48', '#5aac52', '#3e8a4a'],
     traffic: ['car', 'taxi', 'sports', 'super', 'mule', 'moto', 'van', 'ice', 'pickup', 'limo'], cars: ['sports', 'super', 'moto', 'mule', 'car'], hgt: [1, 1.2] },
   gangs: ['sharks', 'royals', 'board'], radio: ['wave', 'sunfm', 'talk'], ferry: 1, weather: ['clear', 'clear', 'clear', 'rain'], road: "The King's Road", dragon: 'brinescale' },
 { id: 'iron', n: 'Emberforge', tag: 'Forges, mines and an orc stronghold up the valley', target: 400000,
   D: { seed: 3131, water: [{ col: 3 }], pal: { grass: '#6e8248', grass2: '#697c44', park: '#5a7340', walk: '#a89c88', plaza: '#9a8e7a', road: '#9a9080', water: '#456e7e', water2: '#7096a4', dirt: '#7c6650' }, mix: { warehouse: 4, shops: 2, houses: 2, tower: 1, park: 1 },
     roofs: ['#5e626a', '#7d6e5c', '#4b4f55', '#866b4f'], walls: ['#a89a88', '#b8a890', '#9a8a78', '#c0b098'], trees: ['#4f7a3a', '#5d6e3a'],
     traffic: ['truck', 'truck', 'pickup', 'car', 'mule', 'van', 'bus', 'garbage', 'mixer', 'muscle'], cars: ['pickup', 'muscle', 'mule', 'mule', 'truck', 'moto'] },
   gangs: ['foundry', 'union', 'rust'], radio: ['rust', 'kbay', 'talk'], weather: ['clear', 'fog', 'rain', 'clear'], road: "The King's Road", dragon: 'cinderjaw' },
 { id: 'desert', n: 'Sandreach', tag: 'A caravan town of domes and dunes at the edge of the map', target: 500000,
   D: { seed: 6262, water: [], pal: { grass: '#c8b07a', grass2: '#c2aa73', park: '#a8a05e', yard: '#bfa66e', walk: '#ddcca8', plaza: '#cdb890', road: '#c0ac88', dirt: '#b48a55', sand: '#e2c98d', lot: '#a89070' }, mix: { tower: 3, shops: 4, houses: 1, park: 1 },
     roofs: ['#d8b880', '#c09058', '#ece0c0', '#a8603a'], walls: ['#ecdcb4', '#e0c898', '#f2e2c6'], trees: ['#7a9a3a', '#8aa64a'],
     traffic: ['camel', 'camel', 'taxi', 'limo', 'limo', 'super', 'muscle', 'pickup', 'bus', 'moto', 'jeep'], cars: ['super', 'camel', 'camel', 'pickup', 'jeep', 'monster'], hgt: [1, 1.3] },
   gangs: ['jackpot', 'dust', 'mirage'], radio: ['sunfm', 'rust', 'talk'], weather: ['clear', 'clear', 'dust'], road: "The King's Road", dragon: 'sunscorch' },
 { id: 'snow', n: 'Frosthollow', tag: 'Snowy harbour, pine woods and the Pale Keep on the hill', target: 700000,
   D: { seed: 8484, snow: 1, water: [{ sea: 1 }, { row: 2 }], pal: { grass: '#e6ecf0', grass2: '#dfe6ec', park: '#d2dce2', yard: '#dbe3e8', walk: '#c6c8c8', plaza: '#bcbcb8', road: '#a8a49c', water: '#335f78', water2: '#8fbcd0', sand: '#d9dfe3', line: '#f2f2f2' }, mix: { houses: 3, warehouse: 2, shops: 2, tower: 2, park: 1 },
     roofs: ['#f2f4f6', '#e6eaee', '#dde2e8', '#c8d0d8'], walls: ['#8a5a44', '#6a5a4a', '#9a8a72', '#7a6a5a'], trees: ['#2f5a44', '#3a6a50', '#24503a'],
     traffic: ['reindeer', 'sled', 'sled', 'pickup', 'van', 'truck', 'bus', 'jeep', 'taxi', 'reindeer'], cars: ['reindeer', 'sled', 'reindeer', 'jeep', 'monster', 'car'] },
   gangs: ['wolves', 'light', 'white'], radio: ['north', 'kbay', 'talk'], ferry: 1, weather: ['snow', 'snow', 'clear', 'fog'], road: "The King's Road", dragon: 'nightglass' }];
const SPEC = ['paint', 'wash', 'garage', 'police', 'hospital', 'tow', 'depot', 'news', 'pizza', 'stunt', 'fire', 'build'];
CITIES.forEach(C => C.D.specials = SPEC);

/* ---------- monster factions (old gang keys kept so saves still load) ----------
   kind = how they look and fight; tier = the ladder (1 goblins/kobolds ... 4 orcs/vampires; dragons are 5);
   boss = the chieftain; patron = who in town hands you their quests; units = the unit types you meet. */
const GANGS = {
 rats:    { n: 'Underbridge Trolls', kind: 'troll', tier: 3, boss: 'Old Gristle', patron: 'Captain Bram of the Bridge Guard', col: '#5f7f8c', turf: [0, 0], units: ['troll brute', 'troll chief'] },
 velvet:  { n: 'Red Cap Goblins', kind: 'goblin', tier: 1, boss: 'Snagtooth Grib', patron: 'Mistress Hollis, the baker', col: '#b8323a', turf: [1, 0], units: ['goblin sneak', 'goblin slinger'] },
 kings:   { n: 'Rattlebone Skeletons', kind: 'skeleton', tier: 2, boss: 'the Bone Abbot', patron: 'Abbess Wren of the cathedral', col: '#8a7aa8', turf: [0, 1], units: ['skeleton archer', 'skeleton guard'] },
 sharks:  { n: 'Saltscale Kobolds', kind: 'kobold', tier: 1, boss: 'Wreckmaster Skitch', patron: 'Harbormaster Nessa', col: '#2f8a8a', turf: [0, 0], units: ['kobold wrecker', 'kobold spear'] },
 royals:  { n: 'Court of Countess Morvane', kind: 'vampire', tier: 4, boss: 'Countess Morvane', patron: 'Brother Tobin, the lamplighter', col: '#7a1f3a', turf: [1, 0], night: 1, units: ['thrall', 'vampire knight', 'bat swarm'] },
 board:   { n: 'The Drowned Crew', kind: 'skeleton', tier: 2, boss: 'Captain Saltbones', patron: 'Old Skipper Moll', col: '#3a6a8a', turf: [0, 1], units: ['skeleton deckhand', 'skeleton bosun'] },
 foundry: { n: 'Ironjaw Orc Warband', kind: 'orc', tier: 4, boss: 'Warlord Grukk Ironjaw', patron: 'Forgemistress Ingrid', col: '#8a3a1e', turf: [0, 0], units: ['orc raider', 'orc ironclad'] },
 union:   { n: 'Cinder Kobolds', kind: 'kobold', tier: 1, boss: 'Ember-Priest Kix', patron: 'Old Tamsin the smith', col: '#c8642a', turf: [1, 0], units: ['kobold miner', 'kobold firethrower'] },
 rust:    { n: 'Ash Trolls', kind: 'troll', tier: 3, boss: 'Mother Slag', patron: 'Ranger Dunstan', col: '#6a6058', turf: [0, 1], units: ['ash troll', 'troll elder'] },
 jackpot: { n: 'Dune Goblins', kind: 'goblin', tier: 1, boss: 'Queen Zizzik', patron: 'Caravan-mistress Zara', col: '#d8a03a', turf: [0, 0], units: ['dune sneak', 'goblin slinger'] },
 dust:    { n: 'Dustfang Pack', kind: 'wolf', tier: 3, boss: 'Alpha Rask', patron: 'Shepherd Odo', col: '#a0623a', turf: [1, 0], units: ['wolf-folk hunter', 'wolf-folk howler'] },
 mirage:  { n: 'Sandtusk Orcs', kind: 'orc', tier: 4, boss: 'Warlord Dagmar Sandtusk', patron: 'Vizier Rahim', col: '#c8862a', turf: [0, 1], units: ['orc raider', 'orc ironclad'] },
 wolves:  { n: 'Frostfang Pack', kind: 'wolf', tier: 3, boss: 'Alpha Skadi', patron: 'Huntress Kaija', col: '#6a8aa8', turf: [0, 0], units: ['wolf-folk hunter', 'wolf-folk howler'] },
 light:   { n: 'Night Court of Count Silvane', kind: 'vampire', tier: 4, boss: 'Count Silvane', patron: 'Sister Agnes', col: '#4a2a6a', turf: [1, 0], night: 1, units: ['thrall', 'vampire knight', 'bat swarm'] },
 white:   { n: 'Grimhold Orcs', kind: 'orc', tier: 4, boss: 'Warchief Brakka', patron: 'Jarl Brenna', col: '#5a6a3a', turf: [0, 1], units: ['orc raider', 'orc ironclad'] }};

/* ---------- dragons: the top bosses, one per realm ---------- */
const DRAGONS = {
 ashgrin:    { n: 'Ashgrin the Ember Dragon', col: '#b8452a', belly: '#f0b060', horn: '#efe2c0', hp: 1000, realm: 'bay' },
 brinescale: { n: 'Brinescale the Sea Wyrm', col: '#2f8a7a', belly: '#bfe8c8', horn: '#e8f0e0', hp: 1150, realm: 'sun' },
 cinderjaw:  { n: 'Cinderjaw the Cave-Drake', col: '#3a3236', belly: '#f08a2a', horn: '#d8c8a8', hp: 1300, realm: 'iron' },
 sunscorch:  { n: 'Sunscorch the Golden', col: '#d8a02a', belly: '#fff0b0', horn: '#fff8e0', hp: 1450, realm: 'desert' },
 nightglass: { n: 'Nightglass the Lantern-Eater', col: '#4a4a8a', belly: '#b8c8ff', horn: '#e0e8ff', hp: 1700, realm: 'snow' }};

/* ---------- bards (old radio stations) and the town crier (old adverts) ---------- */
const RADIO = {
 wave: { n: 'Wren the Lute-Player', dj: 'Wren', lines: ['♪ Oh the bridge goes up and the bridge comes down, and the trolls collect their toll in town ♪', 'A song about a goat who became a knight. Long story. Good goat.', 'This next one is for anyone who borrowed a horse today. You know who you are.', 'Three ballads about dragons and one about my aunt, who is scarier.'] },
 kbay: { n: 'Old Barnaby and his Fiddle', dj: 'Barnaby', lines: ['Here is a jig your grandmother danced until the roof fell in.', 'Fun fact: every fiddle solo is legally a small spell.', 'I have played since sunrise and I have seen things. Mostly geese.', 'Louder? Louder. The tavern can take it.'] },
 talk: { n: 'The Town Crier', dj: 'Crier Hobbs', lines: ['Hear ye! Is it borrowing if you bring the horse back? Discuss.', 'A listener asks why the Watch keeps following them. Have you tried not knocking over the market?', 'After the bell: twelve ways to say "it was a goblin" with confidence.', 'Hear ye! The Lantern is missing and so are my spectacles. Reward for the spectacles.'] },
 sunfm: { n: 'Marisol of the Sea Shanties', dj: 'Marisol', lines: ['♪ Heave ho, the kobolds steal our nets, heave ho ♪', 'A shanty about a fish that was too big. All my shanties are.', 'Shout out to whoever parked a rowboat on the King\'s Road. Bold.', 'The tide is in, the sun is out, the Countess is asleep. Sing!'] },
 rust: { n: 'The Anvil Choir', dj: 'Smith Grenda', lines: ['This one goes out to the forges. You are beautiful and very warm.', 'If your ears are not ringing, you are not near enough to the anvil.', 'Breaking: choir quits, choir rejoins, all in one verse.', 'The Anvil Choir. Louder than the mine bell.'] },
 north: { n: 'Astrid of the Northern Lights', dj: 'Astrid', lines: ['Cold outside, warm by the fire. Unless your fire went out. Again.', 'Tonight\'s northern lights are brought to you by magic. You\'re welcome.', 'A slow song for the slow sleds on Harbor Street.', 'Reminder: ice is slippery. Even for knights.'] }};
const ADS = ['CRIER: Big Bert\'s Used Horses - if it trots, it\'s yours. If it doesn\'t, it\'s a pony.', 'CRIER: The Gilded Goose Tavern - stew so good the trolls queue politely.', 'CRIER: Mother Moss\'s Apothecary - we don\'t ask what that green glow is.', 'CRIER: Pigeon Post - your letter arrives eventually.', 'CRIER: Shiny Shoe Stables - your horse will judge you less.', 'CRIER: Lost: one Great Lantern. Last seen with a dragon. Reward.'];

/* ---------- the quests: three per faction, then a dragon quest per realm ----------
   Step kinds (the old mission engine): steal = borrow the marked mount, deliver, go (veh = mounted, t = timer, quiet = unseen),
   kill (beast = a hunt), ambush, wreck (vt = a camp object to smash), destroy (vt = a fleeing wagon, rider or a dragon),
   collect, boat, bomb (keep your speed up), wait (stay in the zone), lose (shake off the Watch), escort. */
const STORY = {
 rats: [
  M('Toll Bridge Trouble', 'The trolls built toll barricades on the river road. Knock them flat, then lie low.', [{ k: 'wreck', n: 3, vt: 'barricade', txt: 'Smash the 3 troll toll barricades' }, { k: 'lose', txt: 'Lie low until the Watch stops looking' }], 5000, '', 'Smash'),
  M('The Grain Convoy', 'The miller\'s grain cart must cross troll country. Ride beside it and keep it in one piece.', [{ k: 'escort', to: 'far', txt: 'Escort the grain cart to the far market (stay close)' }], 7000, '', 'Escort'),
  M('The Bridge Keep', 'The trolls hold Princess Elowen in their keep under the bridge. Row out and bring her home.', [{ k: 'boat', txt: 'Get in the rowboat at the pier' }, { k: 'go', to: 'buoy', txt: 'Row to the bridge keep and free Princess Elowen', veh: 1 }, { k: 'go', to: 'dock', txt: 'Row her back to the pier', veh: 1 }, { k: 'ambush', n: 4, gang: 'rats', txt: 'The trolls charge the pier! Hold them off' }], 12000, 'Princess Elowen is safe. She says the trolls took orders from a masked rider with a dragon-scale cloak. The Red Cap Goblins are suddenly very interested in you.', 'Rescue')],
 velvet: [
  M('Pie Thief', 'A goblin grabbed the Midsummer pie and fled on a stolen pony. Run him down!', [{ k: 'destroy', vt: 'moto', txt: 'Catch the goblin pie thief (knock him off his pony)' }, { k: 'collect', n: 1, txt: 'Grab the pie before it gets cold' }], 6000, '', 'Chase'),
  M('The Goblin Loot Wagon', 'The Red Caps loaded the market\'s takings onto a wagon. Smash it, grab the coin, get out.', [{ k: 'destroy', vt: 'armored', txt: 'Smash the goblin loot wagon' }, { k: 'collect', n: 4, txt: 'Grab the coin sacks' }, { k: 'lose', txt: 'Shake off the Watch' }], 9000, '', 'Smash and grab'),
  M('Pip\'s Last Delivery', 'Pip, the baker\'s apprentice, is in the merchant\'s carriage with a goblin curse-candle under the seat. Keep moving!', [{ k: 'steal', vt: 'limo', txt: 'Get in the marked merchant\'s carriage' }, { k: 'bomb', min: 90, t: 40, txt: 'Curse-candle! Keep up a fast gallop for 40 s' }, { k: 'deliver', to: 'cathedral', txt: 'Reach the cathedral steps so the Abbess can snuff it' }], 15000, 'Pip is safe and the candle fizzled out on the cathedral steps. Snagtooth Grib was working for someone. The Rattlebones are stirring in their crypt.', 'Rescue')],
 kings: [
  M('The Bell of Saint Wren', 'The skeletons stole the cathedral bell into their crypt. Sneak in at night and take it back. Don\'t be seen.', [{ k: 'go', to: 'crypt', quiet: 1, txt: 'Sneak into the crypt yard and grab the bell (stay out of the guards\' sight)' }, { k: 'go', to: 'cathedral', txt: 'Bring the bell to the cathedral' }], 7000, '', 'Quiet grab'),
  M('Rattle and Roll', 'Three bone obelisks keep the Rattlebones walking. Topple them all.', [{ k: 'wreck', n: 3, vt: 'obelisk', txt: 'Topple the 3 bone obelisks' }, { k: 'ambush', n: 4, gang: 'kings', txt: 'The skeletons rise! Fight them off' }], 9000, '', 'Smash'),
  M('Sir Orla in the Crypt', 'The skeletons locked Sir Orla, the bravest knight in town, behind the crypt door. Borrow the Iron Tortoise and break it.', [{ k: 'steal', vt: 'tank', txt: 'Borrow the Iron Tortoise at the quarry' }, { k: 'go', to: 'crypt', txt: 'Roll it to the crypt', veh: 1 }, { k: 'wait', t: 6, txt: 'Batter down the crypt door (stay in the zone)' }], 18000, 'Sir Orla is free, and the Rattlebones are finished in Thornwick. Orla saw the dragon-scale cloak too: it belongs to Ashgrin\'s rider. Your Grand Quest Map is ready in the hideout.', 'Rescue')],
 sharks: [
  M('Wreckers\' Lanterns', 'The kobolds hang false lanterns on the cliffs to lure ships onto the rocks. Smash them.', [{ k: 'wreck', n: 3, vt: 'obelisk', txt: 'Smash the 3 false wrecker lanterns' }, { k: 'lose', txt: 'Slip away from the Watch' }], 6000, '', 'Smash'),
  M('The Cliff Road Race', 'A kobold courier is racing to warn the wreckers. Beat him along the cliff road.', [{ k: 'go', to: 'rand', txt: 'Get a mount and reach the start stone', veh: 1 }, { k: 'go', to: 'rand', veh: 1, t: 30, txt: 'Race: first marker' }, { k: 'go', to: 'rand', veh: 1, t: 30, txt: 'Race: second marker' }, { k: 'go', to: 'rand', veh: 1, t: 30, txt: 'Race: the finish' }], 9000, '', 'Race'),
  M('Salvage Rights', 'The kobolds stripped a wreck and floated the loot on a raft. Row out, smash it, grab the chest.', [{ k: 'boat', txt: 'Get in a boat at the pier' }, { k: 'go', to: 'buoy', veh: 1, txt: 'Smash the kobold raft and grab the chest' }, { k: 'go', to: 'dock', veh: 1, txt: 'Row the chest back to the pier' }, { k: 'lose', txt: 'Shake off the Watch' }], 14000, 'The chest holds a map of Saltmere with the Countess\'s manor circled in red ink.', 'Smash and grab')],
 royals: [
  M('The Moonlit Ball', 'Slip into the Countess\'s midnight ball and lift the Moon Locket. Nobody may see you.', [{ k: 'go', to: 'manor', quiet: 1, txt: 'Sneak into the manor garden and lift the Moon Locket (stay unseen)' }, { k: 'go', to: 'garage', txt: 'Bring the locket to your hideout' }], 7000, '', 'Quiet grab'),
  M('Blood-Moon Altars', 'Three blood-moon altars glow on the hill. Smash them before the moon is full.', [{ k: 'wreck', n: 3, vt: 'altar', txt: 'Smash the 3 blood-moon altars' }, { k: 'ambush', n: 4, gang: 'royals', txt: 'Thralls and bats swarm out! Drive them off' }], 10000, '', 'Smash'),
  M('The Charmed Mayor', 'Countess Morvane has charmed Mayor Pell into waltzing in her garden. Break the charm.', [{ k: 'kill', n: 4, gang: 'royals', txt: 'Drive off the vampire knights around the mayor' }, { k: 'steal', vt: 'ambulance', txt: 'Get the healer\'s cart' }, { k: 'deliver', to: 'hospital', txt: 'Rush Mayor Pell to the apothecary to break the charm' }], 15000, 'The mayor wakes up asking why he is wearing a cape. Morvane flees to the sea cliffs, calling a dragon\'s name: Brinescale.', 'Rescue')],
 board: [
  M('The Net Thief', 'A skeleton smuggler is rattling out of town on a cart full of stolen nets. Catch him!', [{ k: 'destroy', vt: 'pickup', txt: 'Chase down the skeleton\'s cart' }, { k: 'collect', n: 3, txt: 'Grab the stolen nets' }], 7000, '', 'Chase'),
  M('Hold the Harbor Gate', 'The Drowned Crew is marching out of the sea. Hold the harbor gate.', [{ k: 'go', to: 'gate', txt: 'Get to the town gate' }, { k: 'ambush', n: 6, gang: 'board', txt: 'Hold the gate! Beat back the Drowned Crew' }], 10000, '', 'Defend'),
  M('The Lighthouse Keeper', 'Skeletons took over the old lighthouse and Keeper Ada is stuck at the top.', [{ k: 'kill', n: 3, gang: 'board', txt: 'Clear the skeletons from the lighthouse' }, { k: 'go', to: 'dock', txt: 'Walk Keeper Ada down to the pier' }, { k: 'ambush', n: 3, gang: 'board', txt: 'More bones climb out of the water! Protect Ada' }], 14000, 'Ada lights the lamp again. Out at sea, something huge and green swims under the boats.', 'Rescue')],
 foundry: [
  M('Burn the War Camp', 'The Ironjaw warband pitched its war tents outside the forges. Flatten the camp.', [{ k: 'wreck', n: 4, vt: 'tent', txt: 'Flatten the 4 orc war tents' }, { k: 'lose', txt: 'Get clear before the Watch arrives' }], 7000, '', 'Smash'),
  M('Stolen Steel', 'The orcs are hauling the forge\'s steel away in an ore wagon. Smash it and grab the ingots.', [{ k: 'destroy', vt: 'armored', txt: 'Smash the orc ore wagon' }, { k: 'collect', n: 4, txt: 'Grab the steel ingots' }, { k: 'lose', txt: 'Shake off the Watch' }], 10000, '', 'Smash and grab'),
  M('Siege of the Forge', 'Grukk Ironjaw has catapults aimed at the forge. Wreck them, then hold the gate.', [{ k: 'wreck', n: 2, vt: 'catapult', txt: 'Wreck the 2 orc catapults' }, { k: 'ambush', n: 5, gang: 'foundry', txt: 'The warband charges! Hold the forge' }], 15000, 'The warband breaks. Grukk shouts that Cinderjaw will melt the whole valley.', 'Defend')],
 union: [
  M('Ember Run', 'A glowing ember-stone must reach the forge before it cools and cracks. Ride fast!', [{ k: 'go', to: 'rand', t: 50, txt: 'Pick up the ember-stone' }, { k: 'go', to: 'rand', t: 50, veh: 1, txt: 'Rush it to the forge' }], 7000, '', 'Race'),
  M('The Drake\'s Map', 'The kobolds keep a map of the cave-drake\'s tunnels. Sneak in after dark and take it.', [{ k: 'go', to: 'crypt', quiet: 1, txt: 'Sneak into the kobold tunnels and take the map (stay unseen)' }, { k: 'go', to: 'garage', txt: 'Bring the map to your hideout' }], 9000, '', 'Quiet grab'),
  M('The Ore Cages', 'The kobolds put twelve miners in ore cages. Beat the jailers and let them out.', [{ k: 'kill', n: 4, gang: 'union', txt: 'Beat the kobold jailers' }, { k: 'wait', t: 5, txt: 'Unlock the ore cages and free the miners (stay in the zone)' }, { k: 'lose', txt: 'Lead the miners away from the Watch' }], 14000, 'The miners say the cave-drake sleeps under the forge. You can feel it snoring.', 'Rescue')],
 rust: [
  M('The Cinder Boar', 'A huge boar with an ember on its back is trampling the orchards. Track it down.', [{ k: 'kill', n: 1, beast: 'boar', hp: 420, txt: 'Hunt the Cinder Boar' }], 8000, '', 'Hunt'),
  M('The Troll Toll Wagon', 'The Ash Trolls roll a toll wagon full of stolen coin through the valley. Smash it.', [{ k: 'destroy', vt: 'truck', txt: 'Smash the trolls\' toll wagon' }, { k: 'collect', n: 4, txt: 'Grab the coin' }, { k: 'lose', txt: 'Lose the Watch' }], 10000, '', 'Smash and grab'),
  M('Ore Carts Through Troll Country', 'The ore carts must pass the Ash Troll bridges. Ride beside them all the way.', [{ k: 'escort', to: 'far', txt: 'Escort the ore cart (stay close)' }], 14000, 'The ore is through. Ranger Dunstan says the dragon fight is coming, and gives you his best net.', 'Escort')],
 jackpot: [
  M('The Oasis Race', 'Queen Zizzik bets nobody can beat her riders to the oasis. Prove her wrong.', [{ k: 'steal', vt: 'sports', txt: 'Borrow the swift courser' }, { k: 'go', to: 'rand', veh: 1, t: 28, txt: 'Race: the first dune marker' }, { k: 'go', to: 'rand', veh: 1, t: 28, txt: 'Race: the oasis' }], 8000, '', 'Race'),
  M('The Goblin Market', 'The Dune Goblins sell stolen spice from tents behind the bazaar. Wreck them, grab the spice, go.', [{ k: 'wreck', n: 2, vt: 'tent', txt: 'Wreck the 2 black-market tents' }, { k: 'collect', n: 4, txt: 'Grab the stolen spice' }, { k: 'lose', txt: 'Shake off the Watch' }], 10000, '', 'Smash and grab'),
  M('The Lost Caravan', 'A spice caravan is lost in goblin country. Lead it safely to town.', [{ k: 'escort', to: 'far', txt: 'Escort the caravan wagon (stay close)' }], 14000, 'The caravan master gives you a golden scale as thanks. It is warm. It is a dragon\'s.', 'Escort')],
 dust: [
  M('The Dustfang Alpha', 'A giant dust-wolf raids the flocks every night. Track it down.', [{ k: 'kill', n: 1, beast: 'wolf', hp: 380, txt: 'Hunt the great dust-wolf' }], 8000, '', 'Hunt'),
  M('Howl at the Gate', 'The Dustfang Pack is howling at the town gate. Hold it until dawn.', [{ k: 'go', to: 'gate', txt: 'Get to the town gate' }, { k: 'ambush', n: 6, gang: 'dust', txt: 'Hold the gate! Drive the pack back' }], 11000, '', 'Defend'),
  M('The Shepherd\'s Daughter', 'Lila\'s donkey cart is surrounded by the pack. Get her out.', [{ k: 'kill', n: 4, gang: 'dust', txt: 'Chase off the wolf-folk around Lila\'s cart' }, { k: 'steal', vt: 'van', txt: 'Take the reins of Lila\'s donkey cart' }, { k: 'deliver', to: 'pizza', txt: 'Bring Lila to the tavern, safe and sound' }], 15000, 'Lila\'s father hugs you so hard your hat falls off.', 'Rescue')],
 mirage: [
  M('Sandtusk Siege Engines', 'The Sandtusk orcs built two catapults on the dunes. Wreck them.', [{ k: 'wreck', n: 2, vt: 'catapult', txt: 'Wreck the 2 orc catapults' }, { k: 'lose', txt: 'Get away from the Watch' }], 9000, '', 'Smash'),
  M('The Sunstone', 'Warlord Dagmar keeps the Sunstone in his tower. Take it after dark without waking the guards.', [{ k: 'go', to: 'manor', quiet: 1, txt: 'Sneak to the warlord\'s tower and lift the Sunstone (stay unseen)' }, { k: 'go', to: 'garage', txt: 'Bring the Sunstone to your hideout' }], 11000, '', 'Quiet grab'),
  M('The Warlord\'s Charge', 'Dagmar Sandtusk is charging the town with his whole warband. Hold the gate.', [{ k: 'go', to: 'gate', txt: 'Get to the town gate' }, { k: 'ambush', n: 7, gang: 'mirage', txt: 'The Sandtusk charge! Hold the gate' }], 16000, 'Dagmar retreats, shouting that Sunscorch the Golden will burn the bazaar.', 'Defend')],
 wolves: [
  M('The Frost Bear', 'A bear the size of a cart broke every fishing hut on the shore. Track it down.', [{ k: 'kill', n: 1, beast: 'bear', hp: 520, txt: 'Hunt the frost bear' }], 9000, '', 'Hunt'),
  M('The Medicine Thief', 'A wolf-rider snatched the healer\'s medicine chest. Catch him on the snow road.', [{ k: 'destroy', vt: 'moto', txt: 'Chase down the wolf-rider' }, { k: 'collect', n: 1, txt: 'Grab the medicine chest' }], 11000, '', 'Chase'),
  M('Snowed In', 'The woodcutters are snowed in up the pine road and the pack is circling.', [{ k: 'go', to: 'rand', veh: 1, txt: 'Ride out to the woodcutters\' camp' }, { k: 'ambush', n: 4, gang: 'wolves', txt: 'The pack attacks! Fight them off' }, { k: 'go', to: 'garage', veh: 1, txt: 'Lead the woodcutters home' }], 16000, 'The woodcutters saw a pale-blue dragon land on the Pale Keep.', 'Rescue')],
 light: [
  M('The Silver Mirror', 'Count Silvane hides from the silver mirror in his crypt. Steal it after dark, unseen.', [{ k: 'go', to: 'crypt', quiet: 1, txt: 'Sneak into the Count\'s crypt and take the silver mirror (stay unseen)' }, { k: 'go', to: 'cathedral', txt: 'Bring the mirror to the cathedral' }], 10000, '', 'Quiet grab'),
  M('The Bat Belfry', 'The Count\'s bats roost in three cursed bell-cages. Smash them and the bats go home.', [{ k: 'wreck', n: 3, vt: 'altar', txt: 'Smash the 3 cursed bat roosts' }, { k: 'lose', txt: 'Slip away from the Watch' }], 12000, '', 'Smash'),
  M('The Charmed Choir', 'The Count charmed the whole choir into singing for him. Wake them up.', [{ k: 'kill', n: 5, gang: 'light', txt: 'Drive off the Count\'s vampire knights' }, { k: 'wait', t: 5, txt: 'Ring the chapel bell to wake the choir (stay in the zone)' }], 17000, 'The choir wakes up singing the wrong song. The Count flies to the Pale Keep, where Nightglass waits.', 'Rescue')],
 white: [
  M('Frozen Supply Wagons', 'The Grimhold orcs are hauling the town\'s winter food away. Smash the wagon, grab the food.', [{ k: 'destroy', vt: 'armored', txt: 'Smash the orc supply wagon' }, { k: 'collect', n: 5, txt: 'Grab the food sacks' }, { k: 'lose', txt: 'Shake off the Watch' }], 11000, '', 'Smash and grab'),
  M('The Ice Wall', 'Warchief Brakka is coming over the ice wall. Hold the gate.', [{ k: 'go', to: 'gate', txt: 'Get to the town gate' }, { k: 'ambush', n: 7, gang: 'white', txt: 'Hold the gate! Beat back the Grimhold warband' }], 13000, '', 'Defend'),
  M('The Warchief\'s Banner', 'Steal Brakka\'s war banner from his camp at night and the warband will lose heart.', [{ k: 'go', to: 'manor', quiet: 1, txt: 'Sneak into the orc camp and take the war banner (stay unseen)' }, { k: 'go', to: 'garage', txt: 'Bring the banner home' }], 17000, 'Without their banner the Grimhold orcs go home to sulk. Only Nightglass is left.', 'Quiet grab')]};

/* ---------- Grand Quests (the old heists): one dragon per realm ---------- */
const HEISTS = {
 bay: M('Ashgrin\'s Tower', 'Ashgrin the Ember Dragon guards the first Lantern Shard in the old watchtower. Bring a net.', [{ k: 'steal', vt: 'swat', txt: '1/4 Borrow the Knights\' Wagon for cover' }, { k: 'go', to: 'build', txt: '2/4 Pick up the dragon-net at the quarry', veh: 1 }, { k: 'go', to: 'tower', txt: '3/4 Ride to Ashgrin\'s tower', veh: 1 }, { k: 'destroy', vt: 'dragon', txt: '4/4 Defeat Ashgrin the Ember Dragon!' }, { k: 'collect', n: 3, txt: 'Grab the Lantern Shard and the hoard' }], 40000, 'The first Lantern Shard glows in your hand. Four dragons are left.', 'Dragon'),
 sun: M('Brinescale\'s Wreck', 'Brinescale the Sea Wyrm sleeps on a sunken galleon with the second shard.', [{ k: 'boat', txt: '1/3 Get a boat' }, { k: 'go', to: 'buoy', txt: '2/3 Row to the wreck', veh: 1 }, { k: 'destroy', vt: 'dragon', txt: '3/3 Defeat Brinescale the Sea Wyrm!' }, { k: 'go', to: 'dock', txt: 'Row the shard to the pier', veh: 1 }], 50000, 'Two shards. The Lantern hums when you hold them together.', 'Dragon'),
 iron: M('Cinderjaw\'s Forge', 'Cinderjaw the Cave-Drake woke up under the forge. Lure it into the open and fight.', [{ k: 'steal', vt: 'pickup', txt: '1/3 Borrow a farmer\'s cart of bait (smoked hams)' }, { k: 'go', to: 'depot', txt: '2/3 Drive the bait to the coaching yard', veh: 1 }, { k: 'destroy', vt: 'dragon', txt: '3/3 Defeat Cinderjaw the Cave-Drake!' }, { k: 'lose', txt: 'Lose the Watch with the third shard' }], 55000, 'Three shards. The forge fires burn blue for a whole day.', 'Dragon'),
 desert: M('Sunscorch\'s Mirage', 'Sunscorch the Golden hides in a palace made of mirage. Ride in like a merchant.', [{ k: 'steal', vt: 'limo', txt: '1/4 Arrive in style: borrow a merchant\'s carriage' }, { k: 'go', to: 'tower', txt: '2/4 Pull up at the mirage palace', veh: 1 }, { k: 'destroy', vt: 'dragon', txt: '3/4 Defeat Sunscorch the Golden!' }, { k: 'lose', txt: '4/4 Shake off the Watch' }], 70000, 'Four shards. Only Nightglass, the Lantern-Eater, is left.', 'Dragon'),
 snow: M('Nightglass, the Lantern-Eater', 'Nightglass swallowed the Great Lantern\'s flame. Stop its sled-coach, then face it.', [{ k: 'destroy', vt: 'armored', txt: '1/3 Smash Nightglass\'s sled-coach' }, { k: 'collect', n: 5, txt: '2/3 Gather the scattered Lantern Shards' }, { k: 'destroy', vt: 'dragon', txt: '3/3 Defeat Nightglass the Lantern-Eater!' }, { k: 'go', to: 'garage', txt: 'Carry the Great Lantern home', veh: 1 }], 80000, 'The Great Lantern shines again over all five realms. The monsters go quiet, the dragons fly home, and the bards have a new song: yours.', 'Dragon')};

/* ---------- events ---------- */
const EVENTS = [
 { k: 'crackdown', n: 'Watch Crackdown', d: 'Watchmen everywhere for 90 s. Notoriety sticks longer.', col: '#4a74c9' },
 { k: 'gangwar', n: 'Monster Brawl', d: 'Two monster clans are fighting in the street. Stay out, or join in.', col: '#c8402e' },
 { k: 'armored', n: 'Treasure Coach Rumor', d: 'A treasure coach is on the road. Stop it for coin sacks.', col: '#d4af37' },
 { k: 'blackout', n: 'Lanterns Out', d: 'A gust blew out the town\'s lanterns. Crossing lanterns blink.', col: '#555' },
 { k: 'festival', n: 'Harvest Fair', d: 'Crowds in the square. Jumps pay x3 for 90 s.', col: '#d9669b' },
 { k: 'double', n: 'Lucky Day', d: 'Everything pays x2 for 60 s.', col: '#6cc24a' },
 { k: 'storm', n: 'Storm Front', d: 'Heavy rain rolls in. Muddy roads.', col: '#7ec4e0' }];

/* ---------- arms (same numbers as before, new names) ---------- */
const WEAP = { fist: { n: 'Fists', dmg: 12, rate: .35, range: 22 }, pistol: { n: 'Light Crossbow', dmg: 34, rate: .32, spd: 900, range: 420, cost: 600, ammo: 24 }, smg: { n: 'Shortbow', dmg: 22, rate: .09, spd: 950, range: 380, cost: 1500, ammo: 90 },
  rocket: { n: 'Thunder Wand', dmg: 200, rate: 1.1, spd: 520, range: 600, cost: 5000, ammo: 6, boom: 90 }, flame: { n: 'Fire Staff', dmg: 9, rate: .05, spd: 260, range: 150, cost: 3000, ammo: 200 }, grenade: { n: 'Fizz Bombs', dmg: 180, rate: .8, spd: 300, range: 300, cost: 2000, ammo: 6, boom: 80 } };
const WORDER = ['fist', 'pistol', 'smg', 'flame', 'grenade', 'rocket'];
const UPG = { armor: { n: 'Barding', d: 'Your mount takes half damage', cost: 4000 }, nitro: { n: 'Spurs of Haste', d: 'F for a gallop burst on any mount', cost: 3000 }, tires: { n: 'Iron Horseshoes', d: 'Caltrops and arrows can\'t lame it', cost: 2500 }, engine: { n: 'Golden Oats', d: '+15% top speed', cost: 3500 } };
const DECOR = { neon: { n: 'Painted Sign', cost: 1500 }, flags: { n: 'Banners', cost: 800 }, planters: { n: 'Flower Boxes', cost: 600 }, mural: { n: 'Tapestry', cost: 1200 }, lights: { n: 'Lanterns', cost: 700 }, statue: { n: 'Golden Statue', cost: 5000 } };
const PAINTS = ['#a8323a', '#2f5a8a', '#3f7a3a', '#2a2420', '#efe6d2', '#d8a83a', '#6a3a7a', '#c8642a', '#2f8a8a', '#b8507a', '#6e7078', '#c9a24a'];

/* ---------- districts: six per realm (3 x 2 grid; 0 1 2 north row, 3 4 5 south row) ---------- */
const Z = (n, tag, col, pal, o) => Object.assign({ n, tag, col, pal }, o || {});
const DIST = {
 bay: [Z('Bridgefoot', 'Bridge Guard barracks and the troll bridges', '#5f7f8c', { road: '#a49a8a' }, { mix: { houses: 4, shops: 3, warehouse: 1, park: 1 } }),
   Z('Castle Hill', 'The royal castle and its orchards', '#c9a24a', { grass: '#6aa04e', grass2: '#64a24a', yard: '#74b257', park: '#579c43' }, { mix: { tower: 2, houses: 4, park: 2 }, castle: 1 }),
   Z('The Wharf', 'Fish market, piers and the ferry', '#4a8ab0', { plaza: '#b4a890', walk: '#bdb2a0', road: '#a09888' }, { mix: { warehouse: 4, shops: 3, park: 1 } }),
   Z('Millfields', 'Farms, windmills and the old mill', '#d8b04a', { grass: '#7a9a4a', grass2: '#76944a', yard: '#8aa050', dirt: '#8a6f55' }, { mix: { houses: 5, park: 2, warehouse: 1 }, farm: 1 }),
   Z('Cathedral Close', 'The cathedral, the crypt and quiet lanes', '#8a7aa8', { plaza: '#c4bca8', walk: '#cdc4b0', road: '#aaa294' }, { mix: { tower: 3, shops: 3, park: 2 }, cathedral: 1 }),
   Z('Market Square', 'Stalls, taverns and the Red Cap alleys', '#b8323a', { plaza: '#c0a888', walk: '#c8b8a0', road: '#a8987e' }, { mix: { shops: 6, tower: 1, park: 1 } })],
 sun: [Z('Clifftop Farms', 'Sheep, wind and the cliff road', '#7aa84a', { yard: '#8cc25c' }, { mix: { houses: 5, park: 3 }, farm: 1 }),
   Z('Morvane Manor', 'The Countess\'s manor and its dark gardens', '#7a1f3a', { grass: '#5a7a4a', grass2: '#567448', park: '#4a6a40', plaza: '#a89aa0' }, { mix: { tower: 2, park: 4, houses: 1 } }),
   Z('Shell Beach', 'Fishing huts, nets and the Drowned Crew\'s cove', '#3a6a8a', { sand: '#f0dea6' }, { mix: { shops: 3, houses: 3, park: 2 } }),
   Z('Causeway', 'The long causeway and the salt pans', '#c8b070', {}, { mix: { warehouse: 4, shops: 1, park: 2 } }),
   Z('Harbor Town', 'The harbor, the market and the chapel', '#d8a050', {}, { mix: { shops: 5, tower: 2, park: 1 }, cathedral: 1 }),
   Z('Kobold Cliffs', 'Caves, wrecks and wrecker lanterns', '#2f8a8a', {}, { mix: { warehouse: 3, houses: 2, park: 2 } })],
 iron: [Z('Quarry Ridge', 'The quarry and the stone-cutters\' sheds', '#d8b45a', { dirt: '#9a7a5a' }, { mix: { warehouse: 3, houses: 2, park: 2 } }),
   Z('Anvil Square', 'Old town, the guild hall and the bell tower', '#9a8e7a', {}, { mix: { shops: 4, tower: 3, park: 1 }, cathedral: 1 }),
   Z('Mill Race', 'Water mills along the river', '#4a8ab0', {}, { mix: { warehouse: 3, shops: 2, houses: 2, park: 1 } }),
   Z('Ironjaw Stronghold', 'Orc palisades, war tents and smoke', '#8a3a1e', { grass: '#6a6e46', grass2: '#656942', dirt: '#6e5a46', plaza: '#8a7e6e' }, { mix: { warehouse: 5, park: 2 }, stronghold: 1 }),
   Z('The Great Forge', 'Smithies, ore carts and the cave mouth', '#c8642a', { dirt: '#7c6650' }, { mix: { warehouse: 5, shops: 1, park: 1 } }),
   Z('Ashfield', 'Burnt orchards and troll bridges', '#6a6058', { grass: '#7a7a4c', grass2: '#747444' }, { mix: { houses: 3, park: 3 }, farm: 1 })],
 desert: [Z('The Grand Bazaar', 'Domes, spice and the counting house', '#d8a03a', {}, { mix: { shops: 6, tower: 2 }, hgt: [1.1, 1.4] }), Z('Old Oasis', 'Palms, wells and the caravan inn', '#4aa0a0', {}, { mix: { shops: 3, houses: 2, park: 2 } }), Z('Caravan Row', 'Stables, wagons and goblin tents', '#c8964a', {}, { mix: { shops: 3, houses: 3, park: 1 } }),
   Z('Mesa Farms', 'Date groves under the mesa', '#8aa64a', {}, { mix: { houses: 5, park: 2 }, farm: 1 }), Z('Dustfang Flats', 'Dry gullies where the pack hunts', '#a0623a', {}, { mix: { warehouse: 3, houses: 2, park: 2 } }), Z('Sandtusk Camp', 'Orc war camp in the dunes', '#c8862a', {}, { mix: { warehouse: 4, park: 1 }, stronghold: 1 })],
 snow: [Z('Fish Market', 'Fish stalls and old stone streets', '#4a8ab0', {}, { mix: { shops: 5, houses: 2 } }), Z('The Pale Keep', 'Count Silvane\'s keep and crypt on the hill', '#4a2a6a', {}, { mix: { tower: 3, park: 3 }, castle: 1 }), Z('Ice Docks', 'Ice-bound piers and boat sheds', '#6a8aa8', {}, { mix: { warehouse: 5, shops: 1 } }),
   Z('Woodcutters\' Row', 'Log cabins and sawpits', '#8a5a44', {}, { mix: { warehouse: 3, houses: 3 } }), Z('Harbor Hall', 'The jarl\'s hall and the chapel', '#c9a24a', {}, { mix: { tower: 3, shops: 3 }, cathedral: 1 }), Z('Pine Woods', 'Dark pines where the pack hunts', '#2f6a44', {}, { mix: { houses: 2, park: 5 } })]};
const WATER = { bay: [{ row: 9 }, { sea: 1 }], sun: [{ sea: 1 }, { col: 6 }], iron: [{ col: 12 }], desert: [], snow: [{ sea: 1 }, { row: 9 }] };

/* ---------- standing: who you work for (built on the original game's gang respect, S.respect) ----------
   Ten groups. Every job you take raises the giver and lowers its rivals and the job's target.
   Standing runs from -100 to 100; the rank names are in RANKS. Story quests and the dragons stay open at any standing. */
const FACTIONS = {
 crown:    { n: 'The Crown and the Watch', short: 'the Watch', crest: '👑', col: '#d8b040', human: 1, who: 'Sergeant Hale of the Watch' },
 folk:     { n: 'Townsfolk and Guilds', short: 'the townsfolk', crest: '🧺', col: '#7fbf5a', human: 1, who: 'Guildmaster Pell' },
 thieves:  { n: 'The Lantern Thieves\' Guild', short: 'the thieves', crest: '🗝️', col: '#9a7ac8', human: 1, who: 'Quick Mags' },
 goblin:   { n: 'Goblin clans', short: 'the goblins', crest: '👺', col: '#b8323a', who: 'a goblin boss in a red cap' },
 kobold:   { n: 'Kobold tribes', short: 'the kobolds', crest: '🦎', col: '#2f8a8a', who: 'a kobold wreck-chief' },
 skeleton: { n: 'Skeleton crews', short: 'the skeletons', crest: '💀', col: '#8a7aa8', who: 'a very polite skeleton' },
 wolf:     { n: 'Wolf-folk packs', short: 'the wolf-folk', crest: '🐺', col: '#a0623a', who: 'a grey wolf-folk elder' },
 troll:    { n: 'Troll clans', short: 'the trolls', crest: '🪨', col: '#5f7f8c', who: 'a troll toll-keeper' },
 orc:      { n: 'Orc warbands', short: 'the orcs', crest: '🪓', col: '#8a3a1e', who: 'an orc war-captain' },
 vampire:  { n: 'Vampire courts', short: 'the vampires', crest: '🦇', col: '#7a1f3a', who: 'a pale steward in a cape', night: 1 }};
const RIVALS = [['crown', 'vampire'], ['crown', 'orc'], ['crown', 'thieves'], ['folk', 'troll'], ['folk', 'goblin'], ['folk', 'skeleton'],
 ['goblin', 'kobold'], ['wolf', 'vampire'], ['troll', 'orc'], ['skeleton', 'vampire'], ['kobold', 'thieves']];
/* seven ranks, Hated to Champion, Neutral in the middle: [lowest standing, name] */
const RANKS = [[-100, 'Hated'], [-59, 'Hostile'], [-29, 'Wary'], [-9, 'Neutral'], [10, 'Friendly'], [30, 'Trusted'], [60, 'Champion']];
/* what each rank does for you right now (shown on the Standing page) */
const CLAN_PERKS = { Hated: 'War parties come hunting you', Hostile: 'Members attack you on sight', Wary: 'They grumble but leave you be', Neutral: 'Nothing yet. Do a job for them', Friendly: 'Members leave you alone: safe passage', Trusted: 'Members nearby join your fights · their best job is open', Champion: 'They fight with you · +10% gold from every quest' };
const PERKS = {
 crown: { Hated: 'Bounty riders come looking for you', Hostile: 'Notoriety always starts at one shield', Wary: 'The Watch keeps an eye on you', Neutral: 'Nothing yet. Do a job for them', Friendly: 'Notoriety fades twice as fast', Trusted: 'Fights raise half the notoriety · best job open', Champion: 'A Royal Courser waits at the Watch post' },
 folk: { Hated: 'Shops won\'t serve you', Hostile: 'Shops charge 25% more', Wary: 'Shops charge 10% more', Neutral: 'Nothing yet. Do a job for them', Friendly: 'Shops are 10% cheaper', Trusted: 'Shops are 20% cheaper · best job open', Champion: 'Shops are 30% cheaper' },
 thieves: { Hated: 'They tip off the Watch about you', Hostile: 'Pickpockets lift gold from you', Wary: 'They watch your purse', Neutral: 'Nothing yet. Do a job for them', Friendly: 'Notoriety fades faster (their lookouts help)', Trusted: 'A Shadow Courser waits at their post · best job open', Champion: '+10% gold from every quest' },
 vampire: { Hated: 'Night raids: bats and thralls come for you after dark', Hostile: 'Members attack you on sight', Wary: CLAN_PERKS.Wary, Neutral: CLAN_PERKS.Neutral, Friendly: CLAN_PERKS.Friendly, Trusted: CLAN_PERKS.Trusted, Champion: CLAN_PERKS.Champion },
 wolf: { Hated: 'The pack hunts you at night', Hostile: 'Members attack you on sight', Wary: CLAN_PERKS.Wary, Neutral: CLAN_PERKS.Neutral, Friendly: CLAN_PERKS.Friendly, Trusted: CLAN_PERKS.Trusted, Champion: CLAN_PERKS.Champion }};
for (const g of ['goblin', 'kobold', 'skeleton', 'troll', 'orc']) PERKS[g] = CLAN_PERKS;
/* who gives each story chain (a person of the realm), so story quests move standing the right way:
   + the giver, - the clan the quest is against */
const STORY_GIVER = { rats: 'crown', velvet: 'folk', kings: 'folk', sharks: 'crown', royals: 'crown', board: 'thieves', foundry: 'folk', union: 'folk', rust: 'crown', jackpot: 'folk', dust: 'folk', mirage: 'crown', wolves: 'folk', light: 'folk', white: 'crown' };
for (const g in STORY) for (const d of STORY[g]) { d.giver = STORY_GIVER[g]; d.target = GANGS[g].kind; }
for (const k in HEISTS) { HEISTS[k].giver = 'crown'; HEISTS[k].target = null; }
/* jobs each group gives at its post (a banner in its colour). '@foe' = a clan of this realm the job is against
   (the first kind in foe that lives here, else a rival of the giver, else any other clan); {foe} = its name.
   best = only opens at Trusted. Same step kinds as the story quests. */
const J = (g, title, intro, type, steps, pts, o) => Object.assign({ fac: g, title, intro, type, steps, pts }, o || {});
const FJOBS = [
 J('crown', 'Clear the King\'s Road', 'The {foe} pitched tents across the King\'s Road. Flatten their camp.', 'Smash', [{ k: 'wreck', n: 3, vt: 'tent', camp: '@foe', txt: 'Smash the 3 {foe} tents' }], 5000, { target: '@foe', foe: ['orc', 'vampire', 'troll', 'goblin', 'skeleton'] }),
 J('crown', 'Catch the Cutpurse', 'A guild cutpurse snatched the tax purse and fled on a pony. Bring it back.', 'Chase', [{ k: 'destroy', vt: 'moto', txt: 'Catch the cutpurse (knock him off his pony)' }, { k: 'collect', n: 1, txt: 'Grab the tax purse' }], 4500, { target: 'thieves' }),
 J('crown', 'Night Watch at the Gate', 'The {foe} are testing the town gate tonight. Stand with the Watch.', 'Defend', [{ k: 'go', to: 'gate', txt: 'Get to the town gate' }, { k: 'ambush', n: 4, gang: '@foe', txt: 'Hold the gate against the {foe}' }], 6000, { target: '@foe', foe: ['vampire', 'orc', 'troll', 'skeleton', 'goblin', 'kobold', 'wolf'] }),
 J('crown', 'The King\'s Courier', 'Royal letters, four towers, no time. The Captain trusts you with this one.', 'Race', [{ k: 'go', to: 'rand', veh: 1, txt: 'Get a mount and reach the first tower' }, { k: 'go', to: 'rand', veh: 1, t: 30, txt: 'Courier: second tower' }, { k: 'go', to: 'rand', veh: 1, t: 30, txt: 'Courier: third tower' }, { k: 'go', to: 'rand', veh: 1, t: 30, txt: 'Courier: the castle' }], 9000, { best: 1 }),
 J('folk', 'The Miller\'s Cart', 'The miller\'s flour cart has to cross {foe} country. Ride with it.', 'Escort', [{ k: 'escort', to: 'far', txt: 'Escort the miller\'s cart (stay close)' }], 5500, { target: '@foe', foe: ['troll', 'goblin', 'skeleton', 'wolf', 'orc'] }),
 J('folk', 'Stolen Lambs', 'The {foe} penned up the spring lambs. Let them out and bring them home.', 'Rescue', [{ k: 'go', to: 'rand', txt: 'Open the {foe} pen and free the lambs' }, { k: 'ambush', n: 3, gang: '@foe', txt: 'The {foe} want their lambs back! Drive them off' }, { k: 'go', to: 'pizza', txt: 'Lead the lambs to the tavern yard' }], 6500, { target: '@foe', foe: ['goblin', 'troll', 'wolf', 'skeleton', 'orc', 'kobold'] }),
 J('folk', 'The Orchard Boar', 'A boar the size of a cart is eating the orchards. The guild will pay.', 'Hunt', [{ k: 'kill', n: 1, beast: 'boar', hp: 360, txt: 'Hunt the orchard boar' }], 5000),
 J('folk', 'The Harvest Fair Takings', 'The {foe} stole the harvest fair\'s takings on a wagon. Smash it, grab the coin.', 'Smash and grab', [{ k: 'destroy', vt: 'armored', txt: 'Smash the {foe} loot wagon' }, { k: 'collect', n: 3, txt: 'Grab the coin sacks' }], 10000, { best: 1, target: '@foe', foe: ['goblin', 'troll', 'skeleton', 'orc', 'kobold', 'wolf', 'vampire'] }),
 J('thieves', 'The Watch Ledger', 'The Watch keeps a ledger of everyone they want. Lift it from the watch house. Quietly.', 'Quiet grab', [{ k: 'go', to: 'police', quiet: 1, txt: 'Sneak to the watch house and lift the ledger (stay out of sight)' }, { k: 'go', to: 'tow', txt: 'Bring the ledger to the horse market fence' }], 6000, { target: 'crown' }),
 J('thieves', 'The Captain\'s Horse', 'The Watch captain\'s horse is the fastest in town. Borrow it, repaint it, lose the Watch.', 'Race', [{ k: 'steal', vt: 'police', txt: 'Borrow the marked Watch horse' }, { k: 'deliver', to: 'paint', txt: 'Ride it to the wagon painter for new colours' }, { k: 'lose', txt: 'Shake off the Watch' }], 6500, { target: 'crown' }),
 J('thieves', 'Spring Little Fen', 'Our lockpick Little Fen is stuck in the watch house cell. Get her out.', 'Rescue', [{ k: 'go', to: 'police', txt: 'Get to the watch house' }, { k: 'wait', t: 5, txt: 'Pick the cell lock (stay in the zone)' }, { k: 'lose', txt: 'Lose the Watch with Little Fen' }], 7000, { target: 'crown' }),
 J('thieves', 'The Counting House Coach', 'The treasure coach rolls tonight. Stop it, grab the coin, vanish.', 'Smash and grab', [{ k: 'destroy', vt: 'armored', txt: 'Stop the treasure coach' }, { k: 'collect', n: 4, txt: 'Grab the coin sacks' }, { k: 'lose', txt: 'Vanish: lose the Watch' }], 12000, { best: 1, target: 'crown' }),
 J('goblin', 'Kobold Trap-Stones', 'Kobold trap-stones keep tripping our goats. Smash them!', 'Smash', [{ k: 'wreck', n: 3, vt: 'obelisk', txt: 'Smash the 3 kobold trap-stones' }], 4500, { target: 'kobold' }),
 J('goblin', 'Shiny Candlesticks', 'The chapel has shiny candlesticks. We want them. Don\'t get seen, big one.', 'Quiet grab', [{ k: 'go', to: 'cathedral', quiet: 1, txt: 'Sneak in and snatch the candlesticks (stay out of sight)' }, { k: 'go', to: 'far', txt: 'Run them to the goblin drop' }], 5500, { target: 'folk' }),
 J('goblin', 'The Goat Derby', 'Goblin goat derby! Four flags, no rules, one prize.', 'Race', [{ k: 'go', to: 'rand', veh: 1, txt: 'Get a mount and reach the start flag' }, { k: 'go', to: 'rand', veh: 1, t: 28, txt: 'Derby: flag two' }, { k: 'go', to: 'rand', veh: 1, t: 28, txt: 'Derby: flag three' }, { k: 'go', to: 'rand', veh: 1, t: 28, txt: 'Derby: the finish' }], 5000),
 J('goblin', 'The Big Market Raid', 'The boss wants the market wagon. Smash it, grab the pies and the coin, then run.', 'Smash and grab', [{ k: 'destroy', vt: 'van', txt: 'Smash the market wagon' }, { k: 'collect', n: 3, txt: 'Grab the coin and the pies' }, { k: 'lose', txt: 'Lose the Watch' }], 9000, { best: 1, target: 'folk' }),
 J('kobold', 'The Goblin Loot Cart', 'Goblins stole our shiny rocks. They are on that cart. Smash it, get them back.', 'Smash and grab', [{ k: 'destroy', vt: 'pickup', txt: 'Smash the goblin loot cart' }, { k: 'collect', n: 2, txt: 'Grab the shiny rocks' }], 5000, { target: 'goblin' }),
 J('kobold', 'Lantern Oil Run', 'Our lantern-oil cart must reach the far side of town. Ride with it.', 'Escort', [{ k: 'escort', to: 'far', txt: 'Escort the lantern-oil cart (stay close)' }], 5500),
 J('kobold', 'The Tunnel Boar', 'A boar got into our tunnels and will not leave. Chase it out for good.', 'Hunt', [{ k: 'kill', n: 1, beast: 'boar', hp: 320, txt: 'Hunt the tunnel boar' }], 4500),
 J('kobold', 'Wreckers\' Night', 'The {foe} want our caves. Stand with the tribe tonight.', 'Defend', [{ k: 'go', to: 'gate', txt: 'Get to the old gate' }, { k: 'ambush', n: 5, gang: '@foe', txt: 'Hold off the {foe}' }], 9000, { best: 1, target: '@foe', foe: ['goblin', 'skeleton', 'orc', 'troll', 'vampire', 'wolf'] }),
 J('skeleton', 'Grave Goods', 'The chapel took back our captain\'s hat. We would like it again, please. Quietly.', 'Quiet grab', [{ k: 'go', to: 'cathedral', quiet: 1, txt: 'Sneak in and lift the captain\'s hat (stay out of sight)' }, { k: 'go', to: 'far', txt: 'Bring it to the old graveyard' }], 5500, { target: 'folk' }),
 J('skeleton', 'The Bone Post', 'Three bone letters, three tombs, one fast rider. You will do.', 'Race', [{ k: 'go', to: 'rand', veh: 1, txt: 'Get a mount and reach the first tomb' }, { k: 'go', to: 'rand', veh: 1, t: 30, txt: 'Bone post: second tomb' }, { k: 'go', to: 'rand', veh: 1, t: 30, txt: 'Bone post: last tomb' }], 4500),
 J('skeleton', 'Vampire Altars', 'The vampires put up night altars on our graveyard. Rude. Smash them.', 'Smash', [{ k: 'wreck', n: 3, vt: 'altar', txt: 'Smash the 3 vampire altars' }], 5000, { target: 'vampire' }),
 J('skeleton', 'The Abbot\'s Carriage', 'The Bone Abbot travels tonight. Ride beside his carriage. He tips well.', 'Escort', [{ k: 'escort', to: 'far', txt: 'Escort the Bone Abbot\'s carriage (stay close)' }], 8500, { best: 1 }),
 J('wolf', 'Thin the Thralls', 'The {foe} crept into our hunting grounds. Help us push them out.', 'Defend', [{ k: 'go', to: 'rand', txt: 'Meet the pack at the hunting ground' }, { k: 'ambush', n: 4, gang: '@foe', txt: 'Drive off the {foe}' }], 6000, { target: '@foe', foe: ['vampire', 'orc', 'goblin', 'troll', 'skeleton', 'kobold'] }),
 J('wolf', 'The Mutton Cart', 'The town feeds its dogs better than us. That cart is full of mutton. Smash it.', 'Smash and grab', [{ k: 'destroy', vt: 'van', txt: 'Smash the mutton cart' }, { k: 'collect', n: 2, txt: 'Grab the sacks for the pack' }], 5000, { target: 'folk' }),
 J('wolf', 'The Moon Run', 'Run with the pack under the moon. Keep up, two-legs.', 'Race', [{ k: 'go', to: 'rand', veh: 1, txt: 'Get a mount and reach the first stone' }, { k: 'go', to: 'rand', veh: 1, t: 28, txt: 'Moon run: second stone' }, { k: 'go', to: 'rand', veh: 1, t: 28, txt: 'Moon run: the howling rock' }], 4500),
 J('wolf', 'The Ridge Bear', 'A great bear took our den. Only a Trusted friend may hunt it with us.', 'Hunt', [{ k: 'kill', n: 1, beast: 'bear', hp: 500, txt: 'Hunt the ridge bear' }], 9000, { best: 1 }),
 J('troll', 'Orc Catapults', 'Orcs keep throwing rocks at our bridges. Our rocks. Smash their catapults.', 'Smash', [{ k: 'wreck', n: 2, vt: 'catapult', txt: 'Smash the 2 orc catapults' }], 5000, { target: 'orc' }),
 J('troll', 'The Toll-Dodger', 'Someone galloped over our bridge without paying. Catch him. Get the toll.', 'Chase', [{ k: 'destroy', vt: 'moto', txt: 'Catch the toll-dodger' }, { k: 'collect', n: 1, txt: 'Grab the toll money' }], 4500, { target: 'folk' }),
 J('troll', 'Big Rock Delivery', 'Big rock. Needs to go far. Ride with the cart so nobody steals big rock.', 'Escort', [{ k: 'escort', to: 'far', txt: 'Escort the rock cart (stay close)' }], 5000),
 J('troll', 'The Mayor\'s Weathervane', 'The mayor\'s golden weathervane would look nice under our bridge. Fetch it. No one sees.', 'Quiet grab', [{ k: 'go', to: 'cathedral', quiet: 1, txt: 'Sneak up and lift the weathervane (stay out of sight)' }, { k: 'go', to: 'far', txt: 'Bring it under the bridge' }], 8500, { best: 1, target: 'folk' }),
 J('orc', 'Break the Barricades', 'The Watch blocked our road with barricades. Smash them, then outrun the Watch.', 'Smash', [{ k: 'wreck', n: 3, vt: 'barricade', txt: 'Smash the 3 Watch barricades' }, { k: 'lose', txt: 'Lose the Watch' }], 5500, { target: 'crown' }),
 J('orc', 'Troll Trouble', 'The {foe} block our war road. Stand with the warband.', 'Defend', [{ k: 'go', to: 'rand', txt: 'Meet the warband' }, { k: 'ambush', n: 5, gang: '@foe', txt: 'Beat back the {foe}' }], 7000, { target: '@foe', foe: ['troll', 'goblin', 'kobold', 'wolf', 'skeleton', 'vampire'] }),
 J('orc', 'The War Boar Hunt', 'A wild war boar. Bring it down and the warband will sing about you. Loudly.', 'Hunt', [{ k: 'kill', n: 1, beast: 'boar', hp: 450, txt: 'Hunt the war boar' }], 6000),
 J('orc', 'Out of the Watch House', 'The Watch locked up our scout. Break him out. Orcs never leave one behind.', 'Rescue', [{ k: 'go', to: 'police', txt: 'Get to the watch house' }, { k: 'wait', t: 5, txt: 'Bend the cell bars (stay in the zone)' }, { k: 'lose', txt: 'Lose the Watch with the scout' }], 9000, { best: 1, target: 'crown' }),
 J('vampire', 'The Silver Mirror', 'The chapel keeps a silver mirror. My lady cannot bear it. Take it away. Unseen.', 'Quiet grab', [{ k: 'go', to: 'cathedral', quiet: 1, txt: 'Sneak in and take the silver mirror (stay out of sight)' }, { k: 'go', to: 'far', txt: 'Drop it in the river, far away' }], 6000, { target: 'folk' }),
 J('vampire', 'The Grey Wolf', 'A wolf-folk hunter\'s great grey wolf prowls our gardens. Hunt it.', 'Hunt', [{ k: 'kill', n: 1, beast: 'wolf', hp: 340, txt: 'Hunt the great grey wolf' }], 5000, { target: 'wolf' }),
 J('vampire', 'The Midnight Carriage', 'My lady travels at midnight. Ride beside her carriage and keep it safe.', 'Escort', [{ k: 'escort', to: 'far', txt: 'Escort the midnight carriage (stay close)' }], 6000),
 J('vampire', 'Out of the Cage', 'The Watch caged one of the court\'s servants. Free him before dawn.', 'Rescue', [{ k: 'go', to: 'rand', txt: 'Find the Watch cage' }, { k: 'wait', t: 5, txt: 'Break the cage open (stay in the zone)' }, { k: 'lose', txt: 'Lose the Watch' }], 9500, { best: 1, target: 'crown' })];
/* which groups have a post in each realm: the three people's groups everywhere, plus the kinds of the realm's clans */
const groupsIn = city => { const L = ['crown', 'folk', 'thieves']; for (const g of CITIES[city].gangs) { const k = GANGS[g].kind; if (!L.includes(k)) L.push(k); } return L; };

/* ---------- the main quest: The Great Lantern (Andy, Dec 10, 2026: "a main objective that travels through all five
   kingdoms, and in each city you have to do like 5 objectives ... that stretch all over the city") ----------
   One chapter per realm, five objectives each. An objective is a story quest (q: [clan, place in its chain]) or the
   realm's dragon Grand Quest (q: 'dragon'); z = the district (0 1 2 north row, 3 4 5 south row) where its notice is
   posted, so a chapter moves you round the whole realm. Each clan's chain is used from its start and in order, so the
   quests a chapter needs are always the next ones in their chains. Progress is read from the save (S.mis, S.heists): old
   saves show the right chapter with no migration. lead = what the notice board, the crier or a passer-by tells you. */
const MAIN = { title: 'The Great Lantern', end: 'The Great Lantern burns again. Its light runs down the King\'s Road from Frosthollow to Thornwick, and every bell in five realms rings at once.',
 chapters: [
 { n: 'The Night the Lantern Went Out', intro: 'Nightglass stole the Great Lantern and broke it into shards. Find out where the first one went.', obj: [
   { q: ['kings', 0], z: 4, lead: 'The night the Lantern went dark, the skeletons stole the cathedral bell. Abbess Wren says the bell rang when the thief flew past.' },
   { q: ['rats', 0], z: 0, lead: 'The bell rang toward the river, but the trolls have shut the river road with toll barricades. Open it.' },
   { q: ['rats', 1], z: 3, lead: 'The road is open. The miller\'s grain cart can reach the far market, where a trader saw the thief. Keep it safe.' },
   { q: ['rats', 2], z: 2, lead: 'The trader says Princess Elowen saw the thief\'s face, and the trolls hold her in the bridge keep. Row out and free her.' },
   { q: 'dragon', z: 1, lead: 'Princess Elowen saw it: Ashgrin the Ember Dragon carried the first Lantern Shard to the old tower.' }] },
 { n: 'False Lights', intro: 'Ships off Saltmere keep seeing a lantern glow. One of those lights might be the second shard.', obj: [
   { q: ['sharks', 0], z: 5, lead: 'A lantern glows on the cliffs every night. Is it a shard of the Great Lantern, or kobold wreckers?' },
   { q: ['board', 0], z: 2, lead: 'Only false lanterns. But a skeleton smuggler fled the cliffs with a cart of nets, and something in them glows.' },
   { q: ['board', 1], z: 4, lead: 'The glowing thing was a sea-shell from the Drowned Crew\'s cove, and the Crew is marching on the harbor to get it back.' },
   { q: ['royals', 0], z: 1, lead: 'The Drowned Crew serves Countess Morvane. Her Moon Locket holds a sliver of Lantern light. Lift it at her ball.' },
   { q: 'dragon', z: 3, lead: 'The locket\'s light points out to sea: Brinescale the Sea Wyrm sleeps on the second shard.' }] },
 { n: 'Under the Forge', intro: 'Since the Lantern went out, the forges of Emberforge are going cold. Something under them is drinking the heat.', obj: [
   { q: ['union', 0], z: 4, lead: 'The forges are going cold. Rush a glowing ember-stone to the forge before it cracks.' },
   { q: ['rust', 0], z: 5, lead: 'The ember-stone came off the Cinder Boar\'s back, and its ember burns like Lantern fire. Hunt the boar.' },
   { q: ['union', 1], z: 0, lead: 'The boar\'s ember smells of drake. The kobolds keep a map of the cave-drake\'s tunnels. Take it, unseen.' },
   { q: ['foundry', 0], z: 3, lead: 'The map shows the tunnels open under the Ironjaw war camp. Flatten the camp to get in.' },
   { q: 'dragon', z: 2, lead: 'Cinderjaw the Cave-Drake sleeps under the forge with the third shard. Lure it into the open.' }] },
 { n: 'The Golden Scale', intro: 'A star fell on the dunes of Sandreach the night the Lantern broke. Everybody wants it.', obj: [
   { q: ['jackpot', 0], z: 1, lead: 'Queen Zizzik says her riders saw a falling star land in the dunes. Beat them to the oasis and she will tell you where.' },
   { q: ['dust', 0], z: 4, lead: 'The star fell where the Dustfang alpha hunts. It carried the glowing thing to its den. Hunt it.' },
   { q: ['jackpot', 1], z: 0, lead: 'No star in the den, only a torn spice sack. The Dune Goblins sell that spice behind the bazaar.' },
   { q: ['jackpot', 2], z: 2, lead: 'The goblins sold the "star" to a spice caravan, and now the caravan is lost in goblin country. Lead it home.' },
   { q: 'dragon', z: 3, lead: 'The caravan\'s prize is a golden dragon scale, still warm. Sunscorch the Golden hides the fourth shard in a mirage.' }] },
 { n: 'Nightglass', intro: 'Four shards found. Nightglass and the Lantern\'s flame wait somewhere in the snow of Frosthollow.', obj: [
   { q: ['wolves', 0], z: 2, lead: 'The fishers can\'t row out to look for Nightglass while a frost bear wrecks their huts. Hunt it.' },
   { q: ['white', 0], z: 0, lead: 'From the boats the fishers saw Grimhold orcs hauling the town\'s winter food toward the Pale Keep. Stop them.' },
   { q: ['wolves', 1], z: 5, lead: 'The orcs\' wagon held the healer\'s medicine chest too, and a wolf-rider snatched it into the pines.' },
   { q: ['wolves', 2], z: 3, lead: 'The healer says the woodcutters up the pine road saw the dragon land. They are snowed in. Bring them home.' },
   { q: 'dragon', z: 1, lead: 'Nightglass waits on the Pale Keep with the Great Lantern\'s flame. Light the Lantern again.' }] }] };
/* where else each group gives jobs: halls and taverns in its own part of the realm (the banner post is the first) */
const HALLS = { crown: ['Barracks Hall', 'Gatehouse Hall'], folk: ['Guild Hall', 'The Mill Tavern'], thieves: ['The Crooked Lantern', 'The Rat Cellar'],
  goblin: ['The Grinning Goat', 'Red Cap Moot-Hall'], kobold: ['The Shiny Rock', 'Tunnel Hall'], skeleton: ['The Quiet Crypt Inn', 'Bone Hall'],
  wolf: ['The Howling Den', 'Moon Lodge'], troll: ['Under-Bridge Hall', 'The Stone Mug'], orc: ['War Hall', 'The Broken Tusk'], vampire: ['The Velvet Coffin', 'Night Hall'] };
/* each group's own gear, sold at its post and halls: arms from Friendly, a mount from Trusted (Andy: "favor points and
   use of their better weapons and vehicles"). w = an arm (WEAP key); t = a mount type, col its colours */
const GEAR = {
 crown: { friendly: { w: 'revolver', price: 1300 }, trusted: { t: 'jeep', n: 'Cavalry Horse', col: '#2f4a8a', price: 2600 } },
 folk: { friendly: { w: 'net', price: 2200 }, trusted: { t: 'sports', n: 'Swift Courser', col: '#7fbf5a', price: 2800 } },
 thieves: { friendly: { w: 'smoke', price: 800 }, trusted: { t: 'sports', n: 'Shadow Courser', col: '#1c1a24', price: 2800 } },
 goblin: { friendly: { w: 'gum', price: 3600 }, trusted: { t: 'kart', n: 'Goat Cart', col: '#b8323a', price: 1500 } },
 kobold: { friendly: { w: 'emp', price: 3000 }, trusted: { t: 'moto', n: 'Cave Pony', col: '#2f8a8a', price: 1800 } },
 skeleton: { friendly: { w: 'rifle', price: 5200 }, trusted: { t: 'muscle', n: 'Bone-White Charger', col: '#e8e2d0', price: 3000 } },
 wolf: { friendly: { w: 'drum', price: 4000 }, trusted: { t: 'monster', n: 'Great Ram', col: '#a0623a', price: 3400 } },
 troll: { friendly: { w: 'rocket', price: 4800 }, trusted: { t: 'tractor', n: 'Battering Ram', col: '#6a6058', price: 2600 } },
 orc: { friendly: { w: 'flame', price: 2600 }, trusted: { t: 'muscle', n: 'War Charger', col: '#8a3a1e', price: 3000 } },
 vampire: { friendly: { w: 'taser', price: 1000 }, trusted: { t: 'super', n: 'Night Courser', col: '#2a0f1e', price: 4200 } } };
/* town shops you can walk into: each has its own counter and one or two small paid jobs (Andy: "side missions made
   available from the various stores and shops"). The jobs are built in lm-town.js from these kinds. */
const SHOPS = {
 bakery: { n: 'The Warm Loaf Bakery', sign: ['🥖', 'BAKERY'], who: 'Mistress Hollis, the baker', jobs: ['bread', 'flour'] },
 chandler: { n: 'Wick & Wax Chandlery', sign: ['🕯️', 'CHANDLER'], who: 'Old Pim, the candle-maker', jobs: ['lamps', 'wax'] },
 pizza: { n: 'The Gilded Goose Tavern', who: 'Bess, the tavern keeper', jobs: ['barrels', 'brawl'] },
 hospital: { n: 'Mother Moss\'s Apothecary', who: 'Mother Moss', jobs: ['herbs', 'fever'] },
 news: { n: 'Grenda\'s Blacksmith', who: 'Smith Grenda', jobs: ['ore', 'swords'] },
 wash: { n: 'The Stables', who: 'Groom Tobias', jobs: ['runaway', 'exercise'] },
 paint: { n: 'The Wagon Painter', who: 'Rosa the painter', jobs: ['signs', 'paintcart'] } };

/* ---------- Stage 2 (Dec 11, 2026): a secret hideout in every realm, behind a hidden way in (Andy: "Secret hideouts
   with a secret entrance"). z = the district; door = what it looks like from outside; rumour = how you hear of it ---------- */
const HIDEOUTS = [
 { n: 'The Old Well', door: 'well', z: 3, look: 'an old dry well', rumour: 'Bess at the tavern swears the dry well in Millfields isn\'t dry, and isn\'t really a well.' },
 { n: 'The Chapel Library', door: 'bookcase', z: 4, look: 'a bookseller\'s bookcase', rumour: 'A sailor says the bookcase by the chapel in Harbor Town swings open if you pull the red book.' },
 { n: 'Under the Hay', door: 'haycart', z: 2, look: 'a hay cart that never moves', rumour: 'The millers laugh about a hay cart on the Mill Race that hasn\'t moved in ten years. Look under the hay.' },
 { n: 'The Cistern', door: 'well', z: 1, look: 'a covered cistern', rumour: 'A water-seller whispers that the old cistern at the Oasis has stairs going down, and no water at all.' },
 { n: 'The Smugglers\' Shelf', door: 'bookcase', z: 0, look: 'a bookcase by the fish stalls', rumour: 'An old fishwife says the bookcase by the Fish Market hides the smugglers\' cellar. Pull the blue book.' }];
/* companions you can hire from a group that trusts you (Trusted and up): they follow you and help in fights */
const CREW = { crown: ['Watchwoman Tess', 'Sergeant Pim'], folk: ['Hob the miller', 'Bryn the smith\'s boy'], thieves: ['Little Fen', 'Silent Ott'],
  goblin: ['Grib the Lesser', 'Nettle'], kobold: ['Skitter', 'Pebble'], skeleton: ['Sir Rattles', 'Bonnie'], wolf: ['Greymane', 'Ash'],
  troll: ['Boulder', 'Moss'], orc: ['Ugga', 'Thrak'], vampire: ['Lady Vesper', 'Nox'] };
const CREW_FEE = 600;

/* ---------- Stage 3 (Dec 11, 2026): travel between realms (Andy and Justin's idea (c)) ----------
   leg = one stretch of the King's Road between two realms. road: ride your own mount, free, slowest, a road event on the
   way. coach: the mail coach, stops in each realm on the way. ferry: only between harbour realms. griffin: straight
   there, fastest, dearest. hours pass on the clock. Notoriety is left at the border (a new realm's Watch doesn't know you) */
const TRAVEL = {
 road: { n: 'The King\'s Road', ic: '🐴', anim: 'highway', from: 'gate', cost: 0, perLeg: 0, hours: 3, d: 'Ride your own mount. Free, but the slowest, and anything can happen on the road.' },
 coach: { n: 'Mail coach', ic: '🐎', anim: 'train', from: 'inn', cost: 60, perLeg: 90, hours: 2, d: 'Sit back. It stops in every realm on the way.' },
 ferry: { n: 'Coastal ferry', ic: '⛵', anim: 'ferry', from: 'pier', cost: 300, perLeg: 0, hours: 3, d: 'Harbour to harbour along the coast.' },
 griffin: { n: 'Griffin flight', ic: '🦅', anim: 'plane', from: 'inn', cost: 800, perLeg: 0, hours: 1, d: 'Straight there over the mountains. Fastest, and the dearest.' } };

root.NA_DATA = { TRAVEL, HIDEOUTS, CREW, CREW_FEE, FACTIONS, RIVALS, RANKS, PERKS, FJOBS, STORY_GIVER, groupsIn, CITIES, GANGS, DRAGONS, RADIO, ADS, STORY, TPL: [], HEISTS, EVENTS, WEAP, WORDER, UPG, DECOR, PAINTS, DIST, WATER, SPEC, MAIN, HALLS, GEAR, SHOPS };
})(typeof window !== 'undefined' ? window : globalThis);
