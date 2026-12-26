/* Chicken Math: the rules. Pure and deterministic: the whole game is one plain JSON state with its own seeded
 * generator (st.rng). No window, document, timers or Math.random, so the same file runs in the page, in the Node
 * tests and in a C# JavaScript host. CM.apply(st, pid, action) returns a new state; CM.check says why an action
 * is not allowed (or null). Numbers live in the tables at the top: DECISIONS.md explains each one.
 *
 * Every farm is a lot: a grid 6 tiles wide, 6 deep (8 with the back strip). Row 0 is beside the road, the top row
 * beside the open field. Tiles are keyed "row,col". Each coop is a home: its birds live in it and in the runs
 * joined to it, and the room it has is what you built. Ground predators come in from the field (or the road) down
 * one column; fences, traps and locks in their way stop them. Hawks and owls drop on runs without netting.
 *
 * Every bird is someone: a name, a look, one or two quirks, hearts (how settled and bonded she is), a mother and a
 * father, a short life log and a ribbon shelf. Losses leave a marker on the lot. */
var CM = (function () {
  'use strict';
  const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'];
  const NAMES = ['Your farm', 'Maple Hollow', 'Clucksworth Acres', 'Featherstone Farm'];
  const HEN_NAMES = ['Buttercup', 'Clover', 'Daisy', 'Hazel', 'Juniper', 'Marigold', 'Nutmeg', 'Pepper', 'Poppy', 'Saffron', 'Sorrel', 'Tansy', 'Willow', 'Biscuit', 'Bramble', 'Cinnamon', 'Fern', 'Ginger', 'Honey', 'Ivy', 'Maple', 'Olive', 'Pumpkin', 'Rosemary', 'Sage', 'Thyme', 'Waffles', 'Pickles', 'Dottie', 'Mabel', 'Peaches', 'Lulu', 'Nugget', 'Penny', 'Rosie', 'Goldie', 'Henrietta', 'Opal', 'Pearl', 'Sunny', 'Toffee', 'Wren', 'Agnes', 'Bea', 'Cora', 'Dolly', 'Edna', 'Flossie', 'Gertie', 'Hattie', 'Iris', 'June', 'Kit', 'Lottie', 'Minnie', 'Nell', 'Oona', 'Pip', 'Queenie', 'Ruby', 'Sadie', 'Tilly', 'Violet', 'Winnie', 'Adelaide', 'Beatrix', 'Clementine', 'Delphine', 'Eloise', 'Florence', 'Georgina', 'Harriet', 'Imogen', 'Josephine', 'Lavinia', 'Matilda', 'Octavia', 'Prudence', 'Rosalind', 'Theodora', 'Ursula', 'Vera', 'Wilhelmina', 'Ada', 'Blanche', 'Doris', 'Ethel', 'Fanny', 'Gladys', 'Ida', 'Mildred', 'Myrtle', 'Pansy', 'Ramona', 'Thelma', 'Bessie', 'Maude', 'Lorna', 'Apricot', 'Brioche', 'Cupcake', 'Custard', 'Dumpling', 'Eclair', 'Fudge', 'Gingersnap', 'Hazelnut', 'Jellybean', 'Lemon', 'Marmalade', 'Meringue', 'Muffin', 'Nectarine', 'Oatcake', 'Pancake', 'Plum', 'Praline', 'Pudding', 'Quince', 'Scone', 'Shortcake', 'Sprinkles', 'Strudel', 'Truffle', 'Butterscotch', 'Caramel', 'Cherry', 'Mango', 'Azalea', 'Begonia', 'Bluebell', 'Camellia', 'Dahlia', 'Foxglove', 'Heather', 'Hollyhock', 'Lavender', 'Lilac', 'Magnolia', 'Primrose', 'Snapdragon', 'Sweetpea', 'Tulip', 'Yarrow', 'Zinnia', 'Petunia', 'Larkspur', 'Calendula', 'Boots', 'Doodle', 'Feathers', 'Fluffy', 'Giggles', 'Jitterbug', 'Noodle', 'Polka', 'Ruffles', 'Scramble', 'Sparkle', 'Twirl', 'Twinkle', 'Wiggles', 'Zippy', 'Cluckers', 'Omelette', 'Sunnyside', 'Pebbles', 'Freckles'];
  const ROO_NAMES = ['Rusty', 'Captain', 'Duke', 'Elvis', 'Gus', 'Hank', 'Jasper', 'Major', 'Ollie', 'Rocky', 'Sarge', 'Tex', 'Bruno', 'Chester', 'Dexter', 'Fritz', 'Admiral', 'Banjo', 'Colonel', 'Dash', 'Alfred', 'Archie', 'Bartholomew', 'Bert', 'Cedric', 'Clyde', 'Cornelius', 'Digby', 'Earl', 'Ernest', 'Fergus', 'Gilbert', 'Harold', 'Horace', 'Ignatius', 'Jethro', 'Leopold', 'Montgomery', 'Mortimer', 'Ned', 'Otis', 'Percival', 'Reginald', 'Rufus', 'Silas', 'Thaddeus', 'Wilbur', 'Winston', 'Biscuit Boy', 'Cornbread', 'Chili', 'Pretzel', 'Meatball', 'Paprika', 'Brisket', 'Hot Sauce', 'Blaze', 'Boomer', 'Cosmo', 'Doodle Doo', 'Flash', 'Goliath', 'Hercules', 'Maverick', 'Napoleon', 'Augustus', 'Sergeant', 'Sheriff', 'Thunder', 'Stardust', 'Big Red', 'Sir Crowsalot', 'King Cluck', 'Kernel', 'Lord Feathers'];
  const DUCK_NAMES = ['Puddles', 'Dabble', 'Waddles', 'Jemima', 'Paddle', 'Ripple', 'Drizzle', 'Splash', 'Mallory', 'Lily', 'Bubbles', 'Marsha', 'Daphne', 'Dottie Duck', 'Wellie', 'Brook', 'Misty', 'Nettle', 'Reed', 'Willa', 'Raindrop', 'Lagoon', 'Marina', 'Pondella', 'Lotus', 'Minnow', 'Sprinkle', 'Galoshes', 'Bobbin', 'Duckie', 'Muddle', 'Plume', 'Tidepool', 'Rivulet', 'Dew', 'Cattail', 'Duckweed', 'Lilypad', 'Pippa', 'Wigeon'];
  const DRAKE_NAMES = ['Admiral Quack', 'Ferdinand', 'Captain Puddle', 'Mallard', 'Webster', 'Sir Waddles', 'Bosun', 'Commodore', 'Mudge', 'Barnaby', 'Splashdown', 'Puddlejumper', 'Skipper', 'Harbourmaster', 'Mister Quackers', 'Drake Junior', 'Rowboat', 'Anchor', 'Captain Flap', 'Dunk', 'Fisher', 'Gondola', 'Huckleberry', 'Jib', 'Kayak', 'Lord Paddle', 'Mariner', 'Neptune', 'Oarsman', 'Pontoon', 'Quackers', 'Rudder', 'Sailor', 'Tugboat', 'Wader', 'Bilge', 'Dinghy', 'Marsh', 'Sir Splash', 'Commander Webb'];
  const CHICK_NAMES = ['Peep', 'Sprout', 'Bean', 'Fluff', 'Button', 'Pebble', 'Tater', 'Noodle', 'Puff', 'Scout', 'Biscuit', 'Crumb', 'Dumpling', 'Fig', 'Jelly', 'Mochi', 'Pudding', 'Squash', 'Tofu', 'Yolk', 'Zinnia', 'Acorn', 'Bubbles', 'Cricket', 'Dandelion', 'Ember', 'Gumdrop', 'Hopper', 'Kiwi', 'Lentil', 'Marble', 'Nacho', 'Oat', 'Pesto', 'Quill', 'Radish', 'Sesame', 'Truffle', 'Waffle', 'Ziggy', 'Pipsqueak', 'Chickpea', 'Sunflower', 'Tiny', 'Teacup', 'Jellybean', 'Tumble', 'Cheep', 'Snickerdoodle', 'Popcorn'];

  // ---------- the numbers ----------
  const W = 6, H0 = 6, STRIP_ROWS = 2, STRIP_P = 50;
  // egg: the colour of her eggs (blue, olive and chocolate sell at a premium; see COLOUR_P)
  const BREED = {
    red: { n: 'Red', full: 'Red layer', lay: 12, show: 1, egg: 'brown', d: 'A great layer of brown eggs. Plain at the fair.' },
    barred: { n: 'Barred', full: 'Barred Rock', lay: 10, show: 2, egg: 'brown', d: 'Good layer, handsome bird.' },
    silkie: { n: 'Silkie', full: 'Silkie', lay: 5, show: 3, egg: 'cream', d: 'Few eggs, but the fair judges love them.' },
    leghorn: { n: 'Leghorn', full: 'White Leghorn', lay: 14, show: 1, egg: 'white', flighty: true, d: 'The top layer of white eggs. Flighty, so she gets out of runs without netting now and then.' },
    eeg: { n: 'Easter Egger', full: 'Easter Egger', lay: 10, show: 2, egg: 'blue', d: 'Lays blue eggs, which sell for more. Muffs and a beard.' },
    marans: { n: 'Marans', full: 'Copper Marans', lay: 8, show: 2, egg: 'choc', d: 'Dark chocolate eggs, the dearest at market. Feathered legs.' },
    orpington: { n: 'Orpington', full: 'Buff Orpington', lay: 9, show: 3, egg: 'brown', big: true, calm: true, broody: true, mother: true, d: 'Big and calm. Eats for one and a half, shrugs off a bossy hen, goes broody often, and eggs under her hatch on a 2+.' },
    // crosses: hatched on the farm from two different breeds, never sold at market
    sexlink: { n: 'Sex-link', full: 'Sex-link', lay: 13, show: 1, cross: ['red', 'barred'], sexlink: true, d: 'A Red and Barred cross: the best layer of all, and its chicks show their sex at hatch (pullets red, cockerels pale). Plain at the fair.' },
    redsilkie: { n: 'Red Silkie cross', full: 'Red Silkie cross', lay: 8, show: 2, cross: ['red', 'silkie'], d: 'A Red and Silkie cross: fluffy, lays fair.' },
    barredsilkie: { n: 'Barred Silkie cross', full: 'Barred Silkie cross', lay: 7, show: 2, cross: ['barred', 'silkie'], d: 'A Barred and Silkie cross: fluffy and barred.' },
    olive: { n: 'Olive Egger', full: 'Olive Egger', lay: 10, show: 1, egg: 'olive', cross: ['eeg', 'marans'], from: 'An Easter Egger and brown-egg cross', d: 'An Easter Egger crossed with a brown-egg breed: olive-green eggs that sell for more.' },
    mix: { n: 'Barnyard mix', full: 'Barnyard mix', lay: 9, show: 0, egg: 'brown', cross: [], d: 'A bit of everything. Lays well enough; the judges shrug.' },
    // not a chicken: ducks live at a pond, lay duck eggs (they sell high) and never cross with chickens
    duck: { n: 'Pekin', full: 'Pekin', lay: 10, show: 0, egg: 'duck', duck: true, d: 'A white duck. Lives at a pond, lays big duck eggs that sell high, and is messy, so the pond needs clean water every season. Foxes love ducks; hawks and owls never catch one (they dive).' }
  };
  const BREEDS = ['red', 'barred', 'silkie', 'leghorn', 'eeg', 'orpington', 'duck'];   // what the market stocks every season (Marans only from the travelling trader)
  const PURE = ['red', 'barred', 'silkie', 'leghorn', 'eeg', 'marans', 'orpington'];
  const ALL_BREEDS = PURE.concat(['sexlink', 'redsilkie', 'barredsilkie', 'olive', 'mix']);
  // the crosses, either way round; any other two pure breeds make a Barnyard mix
  const CROSS = { 'barred|red': 'sexlink', 'red|silkie': 'redsilkie', 'barred|silkie': 'barredsilkie',
    'eeg|marans': 'olive', 'eeg|red': 'olive', 'barred|eeg': 'olive', 'eeg|orpington': 'olive' };
  // the chick of a hen of breed a and a rooster of breed b (either way round)
  function crossOf(a, b) {
    if ((BREED[a] && BREED[a].duck) || (BREED[b] && BREED[b].duck)) return a === b ? a : null;   // no duck × chicken
    if (a === b) return BREED[a] && !BREED[a].cross ? a : 'mix';   // two pure parents of one breed breed true; crosses don't
    if (!BREED[a] || !BREED[b] || BREED[a].cross || BREED[b].cross) return 'mix';
    return CROSS[[a, b].sort().join('|')] || 'mix';
  }
  // egg colours: a dozen of a premium colour sells for the eating price plus this; a rainbow dozen is 3 eggs each of 4 colours
  const EGG_COL = { white: { n: 'white', c: '#f7f4ee' }, cream: { n: 'cream', c: '#f1e2c4' }, brown: { n: 'brown', c: '#d29a62' }, blue: { n: 'blue', c: '#a9d4dc' },
    olive: { n: 'olive', c: '#9ba66a' }, choc: { n: 'chocolate', c: '#7a4a2e' }, duck: { n: 'duck', c: '#eef0e6' } };
  // duck eggs have their own stall: DUCK_DZ dozens a season at the eating price plus COLOUR_P.duck
  const COLOUR_P = { blue: 4, olive: 4, choc: 5, rainbow: 8, duck: 4 }, COLOUR_DZ = 2, RAINBOW = 4, DUCK_DZ = 2;
  const eggCol = br => (BREED[br] && BREED[br].egg) || 'brown';
  const SEASON_LAY = [1, 1, 0.7, 0.4];
  // each quirk as it reads on a hen (n, d) and on a rooster or cockerel (r): the same rule, his own words
  const QUIRKS = {
    bossy: { n: 'Bossy', d: 'Rules the coop: the other hens there lose a heart each season, unless she is content (4+ hearts) or an old pet hen keeps the peace.',
      r: { n: 'Bossy', d: 'Rules the coop: the hens there lose a heart each season, unless he is content (4+ hearts) or an old pet keeps the peace.' } },
    broody: { n: 'Motherly', d: 'A born mother: raises up to 6 chicks in her coop, no brooder needed, and guards them from snakes and the cold. Lays half while she has chicks. Wants to sit on eggs twice as often.',
      r: { n: 'Family man', d: 'From a line of born mothers: his daughters may take after his side and raise chicks of their own.' } },
    escape: { n: 'Escape artist', d: 'Gets out of runs without netting now and then, and gives herself a fright.',
      r: { n: 'Escape artist', d: 'Gets out of runs without netting now and then, and gives himself a fright.' } },
    early: { n: 'Early riser', d: 'Lays 2 extra eggs a season.',
      r: { n: 'Early riser', d: 'Crows before dawn. His daughters may take after him and lay 2 extra eggs a season.' } },
    showoff: { n: 'Show-off', d: '+2 in front of the fair judge.' },
    timid: { n: 'Timid', d: 'Lays nothing the night a predator comes to her coop. Petting her counts double.',
      r: { n: 'Timid', d: 'Jumps at shadows. Petting him counts double.' } },
    // taught at chick school, never born with: a cockerel's lesson
    guard: { n: 'Guard', d: 'Trained to keep watch.',
      r: { n: 'Guard', d: 'Trained at chick school: foxes and raccoons take 2 birds fewer from his coop (a plain rooster: 1 fewer), and he keeps the peace with another rooster.' } },
    manners: { n: 'Show manners', d: 'Taught at chick school: steady in the ring, so a judge\'s die of 1 or 2 counts as 3 for her.',
      r: { n: 'Show manners', d: 'Taught at chick school: steady in the ring, so a judge\'s die of 1 or 2 counts as 3 for him.' } },
    forager: { n: 'Good forager', d: 'Taught at chick school: finds her own greens, so she eats half a share of feed in Spring, Summer and Fall (a full share in Winter).',
      r: { n: 'Good forager', d: 'Taught at chick school: finds his own greens, so he eats half a share of feed in Spring, Summer and Fall.' } },
    brave: { n: 'Brave', d: 'Taught at chick school: never Timid, and never bolts from a run, not even a flighty Leghorn.',
      r: { n: 'Brave', d: 'Taught at chick school: never Timid, and never bolts from a run.' } },
    gentle: { n: 'Gentle', d: 'Taught at chick school: never Bossy.',
      r: { n: 'Gentle', d: 'Taught at chick school: never Bossy, and he keeps a bossy hen in his coop in line, so nobody there loses a heart to her.' } },
    strut: { n: 'Show strut', d: 'Taught at chick school: +1 show score.',
      r: { n: 'Show strut', d: 'Taught at chick school: he struts the ring, +1 show score.' } }
  };
  // chick school's lessons, one a bird: four for a pullet, three for a cockerel. q: the quirk it gives; drop: quirks it takes away
  const LESSONS = {
    mother: { n: 'Motherly', sx: 'h', q: 'broody', d: 'Raises up to 6 chicks in her coop, no brooder needed, and keeps them safe from snakes and the cold.' },
    manners: { n: 'Show manners', sx: 'h', q: 'manners', d: 'Steady in the ring: a judge\'s die of 1 or 2 counts as 3.' },
    forager: { n: 'Good forager', sx: 'h', q: 'forager', d: 'Eats half a share of feed in Spring, Summer and Fall.' },
    brave: { n: 'Brave', sx: 'h', q: 'brave', drop: ['timid', 'escape'], d: 'Never Timid, and never bolts from a run (not even a Leghorn).' },
    guard: { n: 'Guard', sx: 'r', q: 'guard', d: 'Foxes and raccoons take 2 fewer from his coop, and he keeps the peace with another rooster.' },
    gentle: { n: 'Gentle', sx: 'r', q: 'gentle', drop: ['bossy'], d: 'Never Bossy, and keeps a bossy hen in his coop in line.' },
    strut: { n: 'Show strut', sx: 'r', q: 'strut', d: '+1 show score at the fair.' } };
  const LESSON_KEYS = Object.keys(LESSONS);
  const TAUGHT = ['guard', 'manners', 'forager', 'brave', 'gentle', 'strut'];   // quirks a bird is taught, never born with
  // a duck's quirks in pond words (same rules; ducks never go broody or get out of runs: they have none)
  const DUCK_Q = {
    bossy: { n: 'Bossy', d: 'Rules the pond: the other ducks there lose a heart each season, unless she is content (4+ hearts).',
      r: { n: 'Bossy', d: 'Rules the pond: the ducks there lose a heart each season, unless he is content (4+ hearts).' } },
    broody: { n: 'Motherly', d: 'A born mother at heart, but ducks don\'t sit or mother here: duck eggs hatch in the incubator and ducklings grow up in the brooder.',
      r: { n: 'Family man', d: 'From a line of born mothers. Duck eggs hatch in the incubator all the same.' } },
    escape: { n: 'Wanderer', d: 'Waddles off around the lot now and then, and always comes back to the pond.',
      r: { n: 'Wanderer', d: 'Waddles off around the lot now and then, and always comes back to the pond.' } },
    early: { n: 'Early riser', d: 'Lays 2 extra eggs a season.',
      r: { n: 'Early riser', d: 'Quacks before dawn. His daughters may take after him and lay 2 extra eggs a season.' } },
    timid: { n: 'Timid', d: 'Lays nothing the night a predator comes to her pond. Petting her counts double.',
      r: { n: 'Timid', d: 'Jumps at shadows. Petting him counts double.' } }
  };
  const quirkOf = (q, b) => { const Q = (b && b.b === 'duck' && DUCK_Q[q]) || QUIRKS[q]; return (b && b.s === 'r' && Q.r) || Q; };
  const QUIRK_KEYS = Object.keys(QUIRKS).filter(k => TAUGHT.indexOf(k) < 0);   // the quirks a bird can be born with
  const PEN_ROOM = 4;   // a brood pen: a mother hen and six pullets
  const BUILD = {
    coop: { n: 'Coop', p: 30, d: 'A home for a flock. Room for 2 birds, plus 2 for each run joined to it (up to 4 runs). Holds 2 bags of feed.' },
    run: { n: 'Run', p: 6, d: 'A fenced yard for one coop: room for 2 more birds. It must touch that coop or one of its runs.' },
    brooder: { n: 'Brooder', p: 15, d: 'A heat lamp for up to 10 chicks in their first season. Bought chicks need one, unless a Motherly hen takes them under her wing (up to 6, in her coop).' },
    incubator: { n: 'Incubator', p: 20, d: 'Hatches up to 10 fertile eggs by next season (each hatches on 3+). A broody hen with an empty nest adopts up to 6 of the chicks; the rest go to the brooder.' },
    shed: { n: 'Feed shed', p: 12, d: 'Holds 8 bags of feed.' },
    garden: { n: 'Garden', p: 8, d: 'Greens and scraps for the coop next to it: feeds 6 of its birds (not in Winter).' },
    fence: { n: 'Fence', p: 4, d: 'Stops foxes, raccoons, possums, weasels and stray dogs walking in along its row or column (snakes slip through). Each one it stops breaks it: repair it ($2).' },
    trap: { n: 'Trap', p: 5, d: 'Catches the first ground predator that walks onto it, for good. Then reset it ($2).' },
    pond: { n: 'Pond', p: 15, d: 'A home for up to 4 ducks. Ducks splash it to mud: clean water is a bill every season ($2). Foxes come for ducks; hawks and owls can\'t catch them.' },
    school: { n: 'Chick school', p: 20, d: 'Lessons for chicks in their first season, anywhere on the farm: vent-sexing ($1, know now if it is a pullet or a cockerel), a vaccine ($1, never falls ill) and a lesson ($2, a pullet learns to mother, a cockerel to guard).' },
    kennel: { n: 'Kennel', p: 6, d: 'A dog house. A farm dog (from the travelling trader at market) sleeps here and guards the 8 squares around it.' },
    pen: { n: 'Brood pen', p: 12, d: 'A quiet pen for a mother hen and her young: room for 4 places (a hen and 6 chicks, and still room when they are pullets). For mothers and young birds only: settle or sell the young once they are grown.' },
    tractor: { n: 'Chicken tractor', p: 14, d: 'A pen on wheels: room for 3 birds, no runs, no lock. Move it once a season to fresh grass: spotless again, and its birds forage (half feed, not in Winter). Flimsy: a fence beside it, or the dog nearby, keeps predators out.' }
  };
  const BUILD_KEYS = Object.keys(BUILD);
  const REPAIR = 2, LOCK_HP = 2, TRACTOR_ROOM = 3;   // a repair costs $2; a lock holds twice (the first stop bends it); a tractor holds 3
  const UP = {
    lock: { n: 'Lock', p: 6, on: ['coop', 'brooder', 'shed'], d: 'Raccoons, possums, foxes, weasels and stray dogs can\'t open the door. Strong: the first one it stops bends the latch (it still holds, but a weasel slips through), the second breaks it.' },
    net: { n: 'Netting', p: 3, on: ['run'], d: 'Hawks and owls can\'t reach birds in this run. One that dives at it tears it.' },
    reset: { n: 'Reset', p: 2, on: ['trap'], d: 'Set the sprung trap again.' },
    repair: { n: 'Repair', p: REPAIR, on: ['fence', 'coop', 'brooder', 'shed', 'run'], d: 'Mend a broken fence, a bent or broken lock, or torn netting.' },
    wire: { n: 'Dig guard', p: 3, on: ['fence'], d: 'Wire buried along the fence: foxes and stray dogs can\'t dig under it.' },
    rtrap: { n: 'Rat traps', p: 3, on: ['coop', 'shed'], d: 'Snap traps inside: they catch a rat a night.' }
  };
  // the farm's animals, from the travelling trader at market: one of each. eats: a bird's share of feed is 1.
  const ANIMALS = {
    cat: { n: 'Barn cat', p: 8, eats: 1, d: 'Keeps the rats down: she catches 2 a night. Feed her: a hungry cat may catch a chick.', names: ['Whiskers', 'Mittens', 'Tabby', 'Smudge', 'Socks', 'Pounce'] },
    dog: { n: 'Farm dog', p: 10, eats: 1, train: 2, d: 'Sleeps in his kennel and chases off the first ground predator a night that comes onto the squares round it (unless he is hungry). A pup chases the hens until trained (2 lessons, a visit each).', names: ['Rex', 'Shep', 'Rover', 'Buster', 'Patch', 'Bandit', 'Ranger', 'Tucker'] } };
  // rats: up to max in a coop; a rat moves in each night the coop draws them (dirty, or eggs left in its nest boxes);
  // a clean coop with nothing left out drives one off a night. Each rat takes RATS.eggs eggs from the nest boxes; with
  // RATS.bag or more in a coop they take a bag of feed a night (unless a locked feed shed keeps it), with RATS.chick or
  // more a chick. A rat trap catches 1 a night, the barn cat RATS.cat a night.
  const RATS = { max: 3, eggs: 2, bag: 2, chick: 3, cat: 2 };
  const POND_ROOM = 4, POND_WATER = 2, DUCK_HATCH = 2;   // a pond holds 4 ducks; clean water $2 a season; duck eggs take 2 nights
  const MAX_RUNS = 4, COOP_ROOM = 2, RUN_ROOM = 2, COOP_BAGS = 2, SHED_BAGS = 8, BAG_UNITS = 6, BAG_P = 6, NEIGHBOUR_BAG = 8;
  const MOTHER_MAX = 6;   // a Motherly hen raises up to 6 chicks in her own coop, instead of a brooder
  const BROOD_MAX = 10, INC_MAX = 10, SIT_MAX = 6, TRUCK = 8, MAX_DENS = 1, OLD = 12, GARDEN_UNITS = 6;
  const HEARTS = 5, PETS = 3, COMFORT = 3;                   // hearts go to 5; a fed, roomy coop brings a bird up to 3; above that takes petting
  const HEART_LAY = [0.5, 0.75, 1, 1, 1.15, 1.3];
  // a coop's cleanliness, 0 to 5 (in halves). It drops every night it has birds: drop, plus wet in Spring and Fall,
  // crowd when crowded, ducks when a pond with ducks touches the coop or its runs, bare when its bedding was skipped;
  // twice as fast (overdue) once it has missed its yearly clean-out. Clean (4+): lays x lay.clean, birds settle a heart
  // higher (comfort), half the illness. Dirty (under 2): lays x lay.dirty, a heart lost a night, more illness. Cleaning it
  // out yourself sets it from your score (never lower than it was; a perfect job is 5 and a sparkle: no dirt the next
  // night); the crew costs fee for a 4; the coop cleaner keeps every coop at keep or better. The yearly clean-out is
  // due by the end of Fall, and a clean-out counts as it only if it leaves the coop at keep or better. A new game's coop
  // starts at start, due; a coop you build at 5; an old save's coop at old.
  const CLEAN = { max: 5, clean: 4, dirty: 2, start: 3, old: 4, drop: 0.5, wet: 0.5, crowd: 0.5, ducks: 0.5, bare: 1, overdue: 2,
    fee: 3, crew: 4, keep: 3, comfort: 4, lay: { clean: 1.1, dirty: 0.75 } };
  const CLEAN_WORDS = ['Filthy', 'Dirty', 'Grubby', 'Fine', 'Clean', 'Spotless'];
  const BEDDING = 1, VET = 4, LAND = 5, LATE = 2, PROCESS = 3, PROCESS_OLD = 2;   // the meat price: always less than the dealer pays for a laying bird
  const EGG_P = [6, 6, 7, 8], EGG_LOW = 2, DEMAND = 14;       // $ a dozen by season; dozens a farm the stall takes at full price
  // fertile eggs sold for hatching: $ a dozen by the chick they hatch into; 2 dozen a farm a season at that price, then as eating eggs
  const HATCH_P = { red: 10, barred: 12, silkie: 18, sexlink: 11, redsilkie: 9, barredsilkie: 9, leghorn: 9, eeg: 15, marans: 16, orpington: 14, olive: 13, duck: 14 }, HATCH_DZ = 2;
  const STOCK = {
    chick: { red: [20, 10, 6, 0], barred: [10, 6, 4, 0], silkie: [6, 4, 2, 0], leghorn: [10, 6, 4, 0], eeg: [4, 3, 2, 0], orpington: [4, 3, 2, 0], duck: [6, 4, 2, 0] },
    pullet: { red: [6, 6, 4, 2], barred: [4, 4, 3, 2], silkie: [2, 2, 2, 1], leghorn: [4, 4, 3, 2], eeg: [2, 2, 1, 1], orpington: [2, 2, 2, 1], duck: [0, 0, 0, 0] },
    hen: { red: [4, 4, 4, 4], barred: [2, 2, 2, 2], silkie: [1, 1, 1, 1], leghorn: [2, 2, 2, 2], eeg: [1, 1, 1, 1], orpington: [1, 1, 1, 1], duck: [3, 3, 2, 2] },
    rooster: { red: [1, 1, 1, 1], barred: [1, 1, 1, 1], silkie: [1, 1, 0, 0], leghorn: [1, 1, 0, 0], eeg: [1, 0, 1, 0], orpington: [1, 1, 1, 0], duck: [1, 1, 1, 1] }
  };
  const BUY = { chick: { red: 2, barred: 3, silkie: 5, leghorn: 2, eeg: 4, marans: 5, orpington: 4, duck: 4 }, pullet: { red: 7, barred: 8, silkie: 12, leghorn: 7, eeg: 10, marans: 12, orpington: 10, duck: 10 },
    hen: { red: 10, barred: 11, silkie: 15, leghorn: 9, eeg: 13, marans: 15, orpington: 13, duck: 13 }, rooster: { red: 8, barred: 9, silkie: 12, leghorn: 7, eeg: 9, marans: 11, orpington: 10, duck: 9 } };
  // chick school: $ a chick for each lesson
  // the market's special stall: a different one each season, the same for every farm, with stock they share
  const STALLS = {
    trader: { n: 'The travelling trader', d: 'Marans pullets, sold nowhere else, and boxes of rare hatching eggs to set tonight.' },
    chickday: { n: 'Chick days', d: 'Chicks already sexed at the hatchery: every one a pullet.' },
    swap: { n: 'The swap meet', d: 'Swap a spare rooster for a pullet, bird for bird.' },
    mill: { n: 'The feed mill', d: 'Feed for less than the usual bag, and heritage grain: tonight each hen who lays lays 2 more eggs.' },
    groom: { n: 'The show-grooming kit', d: 'Wash, trim and polish a bird: +1 show score at the next fair.' } };
  const STALL_KEYS = Object.keys(STALLS);
  const STALL_P = { pullet: 14, eggs: 8, box: 6, chickUp: 2, feed: 5, grain: 8, groom: 4 }, GRAIN = 2;
  const STALL_BREEDS = ['red', 'barred', 'silkie', 'leghorn', 'eeg', 'orpington'];
  const SCHOOL = { sex: { n: 'Vent-sex', p: 1 }, vax: { n: 'Vaccinate', p: 1 }, train: { n: 'Lesson', p: 2 } };
  // collecting the eggs: the night's eggs wait in each home's nest boxes until collected (see the nest boxes below).
  // The mini game gets every egg you tap in time. Collect all (one tap, or always at dawn from the menu) cracks 1 egg
  // in all; the egg collector 1 in helper; a bot 1 in bot[style]. Each is exact over time: F.crk carries the part-egg
  // from one collection to the next. Eggs left at night are lost: the hens peck 1 in peck, the rest crack. A home's
  // eggs come in at most piles piles (each a tap in the mini game).
  const COLLECT = { all: 10, helper: 20, bot: { grower: 20, guard: 15, showman: 10, careless: 5 }, peck: 3, piles: 16 };
  // hired help: a table of jobs. Each has a wage (paid with the bills; skip it and they leave), a card line (d),
  // names to hire from, a look for the lot (shirt, legs, size, prop: draw.js draws the prop), when it works
  // ('dawn', 'chores' after the bills, or 'night' while predators come) and work(st, F, x): it does the job and
  // returns the season report's line (or null). A new job is a new entry here; 'night' jobs guard (see stopPred).
  const HELP = {
    kid: { n: 'Farm kid', wage: 3, icon: '🧒', look: ['#e2574c', '#4a6fa5', 0.82, 'hair'], when: 'dawn',
      d: 'Spends every evening with the 2 birds who have the fewest hearts: a heart each.', names: ['Maya', 'Theo', 'Rosa', 'Eli', 'Nora', 'Finn', 'Lucy', 'Omar'],
      work(st, F, x) {   // the two birds with the fewest hearts (not ones you saw today)
        const pick = F.birds.filter(b => b.s !== 'c' && b.c < HEARTS && b.pt !== st.t).sort((p, q) => p.c - q.c || p.id - q.id).slice(0, 2);
        for (const b of pick) { b.c = Math.min(HEARTS, b.c + 1); b.pt = st.t; blog(b, st.t, `spent the evening with ${x.nm}, the farm kid`); }
        return pick.length ? { txt: `${x.nm} spent time with ${andList(markAll(pick))}: a heart each.`, who: markAll(pick) } : null; } },
    hand: { n: 'Chore hand', wage: 4, icon: '🧑‍🌾', look: ['#6b8e3a', '#5a4632', 1, 'strawhat'], when: 'chores',
      d: 'Changes the bedding in every coop, keeps the pond water clean, resets sprung traps and mends whatever a predator broke in the night: those bills and chores are done for you.', names: ['Sam', 'Wendell', 'Joanne', 'Rufus', 'Della', 'Amos'],
      work(st, F, x) {   // bedding and pond water are skipped on the bills (see bills); traps are reset and defences mended here
        const sprung = tilesOf(F, 'trap').filter(k => !F.lot[k].armed);
        for (const k of sprung) F.lot[k].armed = 1;
        const mended = Object.keys(F.lot).sort(byKey).filter(k => F.lot[k].dm && defence(F, k));
        const words = mended.map(k => defWords(F, k));
        for (const k of mended) delete F.lot[k].dm;
        const nb = homes(F).filter(H => H.birds.length).length, np = pondHomes(F).filter(H => H.birds.length).length;
        return { txt: `${x.nm} changed the bedding${nb ? ` in ${nb} coop${nb > 1 ? 's' : ''}` : ''}${np ? ' and cleaned the pond water' : ''}${sprung.length ? `, reset ${sprung.length > 1 ? sprung.length + ' traps' : 'the trap ' + placeName(F, sprung[0])}` : ''}${words.length ? `, and mended ${andList(words)}` : ''}.` }; } },
    watch: { n: 'Night watch', wage: 5, icon: '🏮', look: ['#2f3e66', '#26324f', 1, 'lantern'], when: 'night',
      d: 'Walks the lot with a lantern: scares off the first ground predator that would get in each night.', names: ['Old Tom', 'Ida', 'Walt', 'Hollis', 'Merle', 'Vera'],
      work: (st, F, x, who, what) => ({ txt: `${who}, making for ${what}. ${x.nm} the night watch swung a lantern and shouted, and it ran off into the dark.` }) },
    cleaner: { n: 'Coop cleaner', wage: 3, icon: '🧹', look: ['#3f8f8a', '#3a3a3a', 1, 'broom'], when: 'chores',
      d: `Sweeps, scrubs and re-beds any coop that drops below ${CLEAN.keep} (Fine) back to ${CLEAN.crew} (Clean), and does every coop's yearly clean-out: no crew to pay.`, names: ['Gus', 'Marta', 'Jo', 'Lyle', 'Peg', 'Abe'],
      work(st, F, x) {
        const done = [];
        for (const H of homes(F)) { if (!H.birds.length) continue; const c = cleanOf(F, H.key); if (c.lvl < CLEAN.keep || c.due || c.overdue) { cleanOut(st, F, H.key, CLEAN.crew); done.push(H.letter); } }
        return done.length ? { txt: `${x.nm} swept, scrubbed and re-bedded coop${done.length > 1 ? 's' : ''} ${andList(done)}: Clean (${CLEAN.crew} of 5).` } : null; } },
    // after: 'lay': works at dawn once the hens have laid
    collector: { n: 'Egg collector', wage: 2, icon: '🧺', look: ['#e0a93a', '#7a5a8a', 0.9, 'basket'], when: 'dawn', after: 'lay',
      d: `Collects the eggs from every coop and the pond at dawn, so none wait in the nest boxes. Quick, but now and then an egg cracks in the basket (1 in ${COLLECT.helper}; one tap of Collect all loses 1 in ${COLLECT.all}).`, names: ['Pat', 'Bonnie', 'Clem', 'Hattie', 'Lou', 'Dot'],
      work(st, F, x) {
        const keys = nestKeys(F); if (!keys.length) return null;
        const r = collectAll(F, keys, COLLECT.helper);
        return { txt: `${x.nm} collected ${r.got} egg${r.got === 1 ? '' : 's'} from ${andList(keys.map(k => homeName(F, k)))}${r.cracked ? `; ${r.cracked} cracked in the basket` : ''}.` }; } } };
  // run every hired job that works at this time of the season; each report goes in the season news
  function helpersWork(st, F, when, after) {
    for (const x of F.help || []) { const H = HELP[x.k]; if (!H || H.when !== when || (H.after || '') !== (after || '')) continue;
      const r = H.work(st, F, x); if (r) ev(st, 'helper', F.id, r.txt, Object.assign({ quiet: F.id !== 0, help: x.k, nm: x.nm }, r.who ? { who: r.who } : {})); }
  }
  const HELP_KEYS = Object.keys(HELP);
  const helpOf = (F, k) => (F.help || []).find(x => x.k === k) || null;
  const wages = F => (F.help || []).reduce((s, x) => s + HELP[x.k].wage, 0);
  const SELL = { hen: { red: 6, barred: 7, silkie: 10, sexlink: 7, redsilkie: 7, barredsilkie: 8, mix: 5, leghorn: 6, eeg: 9, marans: 10, orpington: 9, olive: 8, duck: 8 },
    rooster: { red: 5, barred: 6, silkie: 8, sexlink: 4, redsilkie: 6, barredsilkie: 6, mix: 4, leghorn: 4, eeg: 6, marans: 7, orpington: 7, olive: 5, duck: 5 },
    young: { red: 4, barred: 4, silkie: 7, sexlink: 4, redsilkie: 5, barredsilkie: 5, mix: 3, leghorn: 4, eeg: 6, marans: 7, orpington: 6, olive: 5, duck: 5 }, chick: 1, old: 3,
    pulletChick: 3, cockChick: 2 };   // a chick known to be a pullet (sexed, or a Sex-link by colour) or a cockerel
  // the sides a ground predator comes in from: the field (north, the top of the lot), the east hedge, the west woods
  // and the road (south). It walks a straight line in: down (or up) a column from the field (or the road), along a
  // row from the woods (or the hedge). Its lane is that column or row, and stays hidden until the night plays.
  const EDGES = ['field', 'hedge', 'woods', 'road'];
  const EDGE_N = { field: 'the north field', hedge: 'the east hedge', woods: 'the west woods', road: 'the south road' };
  const EDGE_FROM = { field: 'in from the field', hedge: 'through the east hedge', woods: 'out of the west woods', road: 'up from the road' };
  // sides: where each comes from; dig: digs under a plain fence on this or more (a dig guard stops it); runs, ponds:
  // goes into runs and after ducks; gap: slips through a bent latch; roams: never comes back the same way (no den); who: in a headstone ("taken by a fox")
  const PRED = {
    fox: { n: 'Fox', who: 'a fox', w: [3, 1, 2, 3], ground: true, fence: true, lock: true, dig: 6, runs: true, ponds: true, sides: ['woods', 'field'], stop: 'a fence or set trap on its way in (it digs under a plain fence sometimes), locks on the coops', d: 'Comes from the west woods or the field and takes 1 to 3 birds from the first run or open coop on its way. Traps and locks stop it; a fence does too, unless it digs under (a 6; a dig guard stops that).' },
    raccoon: { n: 'Raccoon', who: 'a raccoon', w: [1, 2, 3, 2], ground: true, fence: true, lock: true, sides: ['road', 'hedge'], stop: 'locks on coops, brooder and shed, or a fence on its way in', d: 'Comes from the road or the east hedge. Opens coop, brooder and shed doors: 2 birds, 3 chicks or a bag of feed. Locks, fences and traps stop it.' },
    possum: { n: 'Possum', who: 'a possum', w: [1, 2, 2, 1], ground: true, fence: true, lock: true, sides: ['hedge'], stop: 'a lock on the coop, or a fence on its way in', d: 'Comes through the east hedge and sneaks into an open coop for 6 eggs, sometimes a bird. Locks, fences and traps stop it.' },
    snake: { n: 'Snake', who: 'a snake', w: [1, 3, 1, 0], ground: true, fence: false, lock: false, sides: ['field', 'woods'], stop: 'a trap on its way in', d: 'Comes from the field or the west woods and slips through fences and under doors for eggs and chicks (never grown birds). Only a trap stops it.' },
    weasel: { n: 'Weasel', who: 'a weasel', w: [1, 1, 2, 2], ground: true, fence: true, lock: true, gap: true, sides: ['woods', 'hedge'], stop: 'a whole lock (it slips through a bent latch), a fence or a set trap on its way in', d: 'Small and quick, from the west woods or the east hedge: it slips through gaps (a bent latch, a broken fence) and is deadly to chicks: it takes up to 3. With no chicks, it takes a bird.' },
    stray: { n: 'Stray dog', who: 'a stray dog', w: [0, 1, 0, 1], ground: true, fence: true, lock: true, dig: 5, runs: true, roams: true, sides: ['road'], stop: 'locks, and a fence with a dig guard on its way in (it digs under a plain fence a third of the time)', d: 'A big dog off the road: it goes for runs and open coops and takes a bird. Locks hold; it digs under a plain fence a third of the time, unless the fence has a dig guard.' },
    hawk: { n: 'Hawk', who: 'a hawk', w: [3, 3, 1, 0], ground: false, stop: 'netting on every run', d: 'Drops out of the sky on a run without netting and takes a bird. One that dives at netting tears it.' },
    owl: { n: 'Owl', who: 'an owl', w: [0, 1, 2, 3], ground: false, stop: 'netting on every run', d: 'Hunts at night: takes a bird from a run without netting. One that dives at netting tears it.' },
    // inside: never tonight's visitor from a side; they live in the coops (see ratsNight)
    rat: { n: 'Rats', who: 'rats', w: [0, 0, 0, 0], ground: false, inside: true, stop: 'a clean coop with the eggs collected, rat traps, a barn cat, a locked feed shed', d: 'Drawn by a dirty coop and eggs left in the nest boxes. Fences never stop them. They take eggs, feed (2 or more) and chicks (3).' }
  };
  const FOX_TAKES = [1, 1, 1, 2, 2, 3];
  const CLASSES = { hen: { n: 'Best hen', d: 'A grown hen (2 seasons or older)' }, rooster: { n: 'Best rooster', d: 'A grown rooster' }, young: { n: 'Best young bird', d: 'A pullet or cockerel in its second season' } };
  // the fair's games: one a class, each worth 0 to FAIRG_MAX points added to that class's entry in the ring. Small
  // against the show score and the judge's die (1 to 6), so they help but never decide alone. Bots play by style:
  // the chance of each score (0, 1, 2).
  const FAIR_GAMES = { guess: { n: 'Guess the rooster', cls: 'rooster', icon: '⚖️', d: 'Guess his weight from a picture and hints: the closer, the better.', w: 'the weight guess' },
    hunt: { n: 'Egg hunt for the broody hen', cls: 'hen', icon: '🥚', d: 'Find the eggs she hid around the fair pen before time runs out.', w: 'the egg hunt' },
    seek: { n: 'Chicken hide and seek', cls: 'young', icon: '🙈', d: 'A young bird hides among the bales and crates: find it in few taps.', w: 'hide and seek' } };
  const FAIRG_KEYS = Object.keys(FAIR_GAMES), FAIRG_MAX = 2;
  const FAIRG_BOT = { showman: [0.15, 0.45, 0.4], guard: [0.25, 0.5, 0.25], grower: [0.3, 0.5, 0.2], careless: [0.7, 0.3, 0] };
  const PRIZE = [20, 8], BIS = 10, MAX_ACTS = 90;
  // Eternal mode: no last season (st.end is far off); what grows every year is trimmed at each Spring's dawn: graves
  // past GRAVE_KEEP go (counted in F.gone), names used past NAMES_KEEP, fairs older than FAIR_FULL years keep only
  // their placings
  const ETERNAL_END = 4 * 100000, GRAVE_KEEP = 60, NAMES_KEEP = 400, FAIR_FULL = 4, FAIRS_KEEP = 12, RIBBONS_KEEP = 60;
  // run-down farms for sale (Eternal, from year 2): each Spring 2 farms with two different troubles. One extra farm at
  // a time. Its land is worth FARM2_LAND.run until its trouble is fixed, FARM2_LAND.fixed after.
  // n: the trouble, d: what it does (short), fix: what fixes it (short). DRAIN_P a wet square, SEED_P a bare one.
  const TROUBLES = {
    open: { n: 'No protection', i: '🚪', d: 'Broken lock, bare runs, no fences. A fox has a den here.', fix: 'Mend the lock, net the runs, put up 3 fences or traps' },
    water: { n: 'Waterlogged', i: '💧', d: 'Wet squares: nothing can be built on them, and a coop on one gets dirty fast.', fix: 'Drain each wet square' },
    sick: { n: 'Disease in the flock', i: '🤒', d: 'Sick birds, and it spreads in a dirty coop.', fix: 'Pay the vet, and get every coop Clean' },
    rats: { n: 'Rats', i: '🐀', d: 'Rats in the coop eat the eggs, the feed and the chicks.', fix: 'Rat traps or a cat, and a clean coop, till no rats are left' },
    crowd: { n: 'Overcrowded', i: '🐔', d: 'Too many birds for one coop: they lay half and lose hearts.', fix: 'More runs, or haul birds home, till no coop is crowded' },
    worn: { n: 'Worn-out ground', i: '🟫', d: 'Bare squares: hens on them lay less.', fix: 'Reseed each bare square (an empty one grows back by itself)' } };
  const TROUBLE_KEYS = Object.keys(TROUBLES);
  const FARM2_NAMES = ['Willow Bend', 'Crooked Creek', 'Thistle Hill', 'Mud Lane Farm', 'Old Orchard', 'Briar Patch', 'Fox Hollow', 'Low Meadow', 'Stony Acre', 'Rushwater', 'Hilltop Farm', 'Dry Gulch', 'Brambly Hedge', 'Puddle Farm', 'Sorrow Lane', 'Elm Corner'];
  const FARM2_LAND = { run: 15, fixed: 70 }, DRAIN_P = 3, SEED_P = 2, FARM2_FENCES = 3;

  // ---------- the generator (in the state, so saves and replays are exact) ----------
  function rnd(st) {
    let t = (st.rng = (st.rng + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const d6 = st => 1 + Math.floor(rnd(st) * 6);
  const pickR = (st, arr) => arr[Math.floor(rnd(st) * arr.length)];
  function shuffle(st, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(st) * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clone = o => JSON.parse(JSON.stringify(o));
  const seasonName = t => SEASONS[t % 4];
  const yearOf = t => Math.floor(t / 4) + 1;
  const when = t => `${SEASONS[t % 4].toLowerCase()} Y${yearOf(t)}`;

  // ---------- the lot ----------
  const key = (r, c) => r + ',' + c;
  const rc = k => { const i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1)]; };
  const inLot = (F, r, c) => r >= 0 && r < F.H && c >= 0 && c < W;
  const tile = (F, k) => F.lot[k] || null;
  const near = k => { const [r, c] = rc(k); return [key(r + 1, c), key(r - 1, c), key(r, c - 1), key(r, c + 1)]; };
  // ---------- the sides and the lanes in from them ----------
  const laneCount = (F, edge) => edge === 'woods' || edge === 'hedge' ? F.H : W;
  const laneOf = x => x.lane != null ? x.lane : x.col;   // old saves name the column
  // the tiles a ground predator walks, from its side inward; at each, what it looks at: the tile, then the tile
  // either side of its line
  function laneSteps(F, edge, lane) {
    const out = [], n = edge === 'woods' || edge === 'hedge' ? W : F.H;
    for (let i = 0; i < n; i++) {
      let r, c, side;
      if (edge === 'woods' || edge === 'hedge') { r = lane; c = edge === 'woods' ? i : W - 1 - i; side = [[r - 1, c], [r + 1, c]]; }
      else { c = lane; r = edge === 'road' ? i : F.H - 1 - i; side = [[r, c - 1], [r, c + 1]]; }
      out.push({ k: key(r, c), look: [key(r, c)].concat(side.filter(([a, b]) => inLot(F, a, b)).map(([a, b]) => key(a, b))) });
    }
    return out;
  }
  // which half of a side holds a lane, in words: columns lie between the woods and the hedge, rows between the road
  // and the field
  function clueOf(F, edge, lane) {
    const n = laneCount(F, edge), half = Math.ceil(n / 2), lo = lane < half;
    const row = edge === 'woods' || edge === 'hedge';
    return { range: lo ? [0, half - 1] : [half, n - 1], words: `the half nearer ${row ? (lo ? 'the road' : 'the field') : (lo ? 'the west woods' : 'the east hedge')}` };
  }
  // a tile's defence and its damage: a fence or netting breaks at the first stop; a lock bends, then breaks (LOCK_HP)
  function defence(F, k) {
    const T = F.lot[k]; if (!T) return null;
    const dm = T.dm || 0;
    if (T.k === 'fence') return { kind: 'fence', dm, bent: false, broken: dm > 0, wire: !!T.wire };
    if (T.k === 'trap') return { kind: 'trap', dm: T.armed ? 0 : 1, bent: false, broken: !T.armed };
    if (T.k === 'run' && T.net) return { kind: 'net', dm, bent: false, broken: dm > 0 };
    if ((T.k === 'coop' || T.k === 'brooder' || T.k === 'shed') && T.lock) return { kind: 'lock', dm, bent: dm > 0 && dm < LOCK_HP, broken: dm >= LOCK_HP };
    return null;
  }
  const fenceOk = T => !!(T && T.k === 'fence' && !T.dm);
  const lockOk = T => !!(T && T.lock && (T.dm || 0) < LOCK_HP);
  const netOk = T => !!(T && T.net && !T.dm);
  // where a tile is, in words: by a side, beside a home, or in the middle
  function placeName(F, k) {
    const [r, c] = rc(k);
    if (c === 0) return 'by the west woods'; if (c === W - 1) return 'by the east hedge';
    if (r === F.H - 1) return 'along the field'; if (r === 0) return 'by the road';
    for (const n of near(k)) { const h = homeAt(F, n); if (h) return 'beside ' + homeName(F, h); }
    return 'in the middle of the lot';
  }
  // a defence in words, for the to-do list and the chore hand: "the fence by the west woods", "the lock on coop A"
  function defWords(F, k) {
    const d = defence(F, k), T = F.lot[k]; if (!d) return '';
    if (d.kind === 'fence') return 'the fence ' + placeName(F, k);
    if (d.kind === 'trap') return 'the trap ' + placeName(F, k);
    if (d.kind === 'net') return 'the netting on ' + (homeAt(F, k) ? 'the run of ' + homeName(F, homeAt(F, k)) : 'a run');
    return 'the lock on ' + (T.k === 'coop' ? homeName(F, k) : T.k === 'shed' ? 'the feed shed' : 'the brooder');
  }
  // the farm dog's kennel and the squares he guards (the kennel and the 8 around it)
  const kennelOf = F => tilesOf(F, 'kennel')[0] || null;
  function dogReach(F) { const k = kennelOf(F); if (!k || !F.dog) return []; const [r, c] = rc(k), out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (inLot(F, r + i, c + j)) out.push(key(r + i, c + j)); return out; }
  const trained = F => !!(F.dog && (F.dog.tr || 0) >= ANIMALS.dog.train);
  const tileWord = T => T.tr ? 'chicken tractor' : T.pen ? 'brood pen' : BUILD[T.k].n.toLowerCase();
  const isTractor = (F, k) => !!(F.lot[k] && F.lot[k].k === 'coop' && F.lot[k].tr);
  function byKey(a, b) { const [ar, ac] = rc(a), [br, bc] = rc(b); return ar - br || ac - bc; }
  const tilesOf = (F, kind) => Object.keys(F.lot).filter(k => F.lot[k].k === kind).sort(byKey);
  // the runs that count for a coop: joined to it through its own runs
  function runsOf(F, ck) {
    const seen = {}, out = [], todo = [ck];
    seen[ck] = 1;
    while (todo.length) {
      const k = todo.shift();
      for (const n of near(k)) { const t = F.lot[n]; if (!seen[n] && t && t.k === 'run' && t.own === ck) { seen[n] = 1; out.push(n); todo.push(n); } }
    }
    return out.sort(byKey);
  }
  const coops = F => tilesOf(F, 'coop');
  const homeLetter = (F, ck) => (F.lot[ck] && F.lot[ck].L) || '?';
  function nextLetter(F) { const used = coops(F).map(k => F.lot[k].L); for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (used.indexOf(L) < 0) return L; return '?'; }
  const birdsIn = (F, k) => F.birds.filter(b => b.h === k);
  // how much room a bird takes: a chick a quarter of a place, a pullet or cockerel half, a grown bird a whole one. The
  // full place is needed in the season she starts to lay, two seasons after the chick season began
  const PLACE = { chick: 0.25, young: 0.5, grown: 1 };
  const placeAt = (b, on) => { const a = (b.s === 'c' ? 0 : b.a) + (on || 0); return a < 1 ? PLACE.chick : a < 2 ? PLACE.young : PLACE.grown; };
  const placeOf = b => placeAt(b, 0);
  const units = list => list.reduce((s, b) => s + placeOf(b), 0);
  // the places these birds take now, next season and the season after, if every one of them stays
  const growth = list => [0, 1, 2].map(n => list.reduce((s, b) => s + placeAt(b, n), 0));
  // what a home eats: a chick half a bird's share, a big bird (an Orpington) one and a half
  // a Good forager eats half her share in any season but Winter (t: the season, when known)
  const feedUnits = (list, t) => list.reduce((s, b) => s + (b.s === 'c' ? 0.5 : BREED[b.b] && BREED[b.b].big ? 1.5 : 1) * (t != null && t % 4 !== 3 && b.q && b.q.indexOf('forager') >= 0 ? 0.5 : 1), 0);
  const isPond = (F, k) => !!(F.lot[k] && F.lot[k].k === 'pond');
  const isDuck = b => !!(b && BREED[b.b] && BREED[b.b].duck);
  const roomOf = (F, ck) => isPond(F, ck) ? POND_ROOM : F.lot[ck] && F.lot[ck].tr ? TRACTOR_ROOM : F.lot[ck] && F.lot[ck].pen ? PEN_ROOM : COOP_ROOM + RUN_ROOM * Math.min(MAX_RUNS, runsOf(F, ck).length);
  const ponds = F => tilesOf(F, 'pond');
  // "coop A", or "the pond" ("pond 2" when there are more)
  function homeName(F, k) { if (!isPond(F, k)) return (F.lot[k] && F.lot[k].tr ? 'tractor ' : F.lot[k] && F.lot[k].pen ? 'brood pen ' : 'coop ') + homeLetter(F, k); const P = ponds(F); return P.length > 1 ? 'pond ' + (P.indexOf(k) + 1) : 'the pond'; }
  function homeOf(F, ck) {
    const bs = birdsIn(F, ck), exact = units(bs), u = Math.ceil(exact), room = roomOf(F, ck), pond = isPond(F, ck);
    return { key: ck, letter: homeLetter(F, ck), name: homeName(F, ck), pond, runs: pond ? [] : runsOf(F, ck), birds: bs, units: u, exact, room, free: room - u, crowded: u > room, over: Math.max(0, u - room),
      rooster: !pond && bs.some(b => b.s === 'r' && b.a >= 2), lock: lockOk(F.lot[ck]), pet: bs.some(b => b.pet), netted: pond || runsOf(F, ck).every(k => netOk(F.lot[k])), mud: pond && !!F.lot[ck].mud, tractor: !!F.lot[ck].tr, pen: !!F.lot[ck].pen };
  }
  const homes = F => coops(F).map(ck => homeOf(F, ck));                    // the chickens' homes
  const pondHomes = F => ponds(F).map(k => homeOf(F, k));                  // the ducks'
  const allHomes = F => homes(F).concat(pondHomes(F));
  const pondRoom = F => pondHomes(F).reduce((s, H) => s + Math.max(0, H.free), 0);
  const homeAt = (F, k) => { const T = F.lot[k]; if (!T) return null; if (T.k === 'coop' || T.k === 'pond') return k; if (T.k === 'run' && runsOf(F, T.own).indexOf(k) >= 0) return T.own; return null; };
  // ---------- two farms: the home lot and a run-down farm bought in Eternal mode ----------
  // The lot you are on lives on F as always (F.lot, F.birds...); the other one is packed in F.away. F.at says which is
  // on F: 0 the home farm, 1 the second farm (F.farm2 says what it is). Cash, feed, eggs in the basket, hired help,
  // visits and the books are the farm's, shared by both lots.
  const LOT_KEYS = ['lot', 'H', 'strip', 'birds', 'nest', 'dens', 'next', 'graves', 'cat', 'dog', 'dogOff', 'wet', 'bare', 'plague', 'gone'];
  function swapLots(F) {
    const A = F.away;
    for (const k of LOT_KEYS) { const a = F[k], b = A[k]; if (b === undefined) delete F[k]; else F[k] = b; if (a === undefined) delete A[k]; else A[k] = a; }
    F.at = F.at ? 0 : 1;
  }
  // the other lot, as a read-only farm (shallow): for counting, never for changing
  const otherLot = F => F && F.away ? Object.assign({}, F, F.away, { at: F.at ? 0 : 1, away: null }) : null;
  const homeLot = F => F && F.at ? otherLot(F) : F;
  const secondLot = F => !F || !F.farm2 ? null : F.at ? F : otherLot(F);
  const lots = F => F.away ? [F, otherLot(F)] : [F];
  const allBirdsOf = F => F.away ? F.birds.concat(F.away.birds || []) : F.birds;
  // run fn on each lot in turn, the one on F first; the second with its events marked lot 1 and its own name
  function eachLot(st, F, fn) {
    fn(F, true);
    if (!F.away) return;
    swapLots(F);
    const nm = F.name, second = F.at === 1;
    if (second) { F.name = F.farm2.nm; st.evLot = 1; }
    try { fn(F, false); } finally { F.name = nm; delete st.evLot; swapLots(F); }
  }
  const goHome = F => { if (F.away && F.at) swapLots(F); };
  const lotCap = F => coops(F).filter(k => !F.lot[k].tr && !F.lot[k].pen).length * COOP_BAGS + tilesOf(F, 'shed').length * SHED_BAGS;
  const storeCap = F => lotCap(F) + (F.away ? lotCap(otherLot(F)) : 0);
  const brooderRoom = F => tilesOf(F, 'brooder').reduce((s, k) => s + BROOD_MAX - birdsIn(F, k).length, 0);
  const adult = b => b.s !== 'c' && b.a >= 2;
  function gardenUnits(F, t) {
    const out = {};
    if (t % 4 === 3) return out;
    for (const g of tilesOf(F, 'garden')) for (const n of near(g)) { const ck = homeAt(F, n); if (ck) { out[ck] = (out[ck] || 0) + GARDEN_UNITS; break; } }
    return out;
  }
  // a chicken tractor moved to fresh grass this season: its birds forage (not in Winter)
  const freshGrass = (F, ck, t) => !!(F.lot[ck] && F.lot[ck].tr && (F.lot[ck].gt === t || F.lot[ck].mv === t) && t % 4 !== 3);
  // the feed both farms eat tonight (the feed is shared); lotFeed is one lot's
  const feedNeed = (F, t) => lotFeed(F, t) + (F.away ? lotFeed(otherLot(F), t) : 0);
  function lotFeed(F, t) {
    const g = gardenUnits(F, t);
    let u = 0;
    for (const ck of coops(F).concat(ponds(F))) u += Math.max(0, feedUnits(birdsIn(F, ck), t) * (freshGrass(F, ck, t) ? 0.5 : 1) - (g[ck] || 0));
    for (const bk of tilesOf(F, 'brooder')) u += feedUnits(birdsIn(F, bk), t);
    u += (F.cat ? ANIMALS.cat.eats : 0) + (F.dog ? ANIMALS.dog.eats : 0);   // the barn cat and the farm dog
    return Math.ceil(u / BAG_UNITS - 1e-9);
  }
  // fertile eggs are batches: { dam, damNm, damB, sire, sireNm, sireB, n, ck, g: [her mother, her father, his mother, his father] }
  const fertN = F => F.eggs.f.reduce((s, x) => s + x.n, 0);
  // plain eggs: brown ones are a count (eggs.p), the other colours a count each (eggs.c); older saves have no eggs.c
  const colN = F => { const c = F.eggs.c || {}; let n = 0; for (const k in c) n += c[k]; return n; };
  const eggTotal = F => F.eggs.p + colN(F) + fertN(F);
  // every egg on the farm by colour, plain and fertile
  function eggColours(F) {
    const out = { brown: F.eggs.p }, c = F.eggs.c || {};
    for (const k in c) out[k] = (out[k] || 0) + c[k];
    for (const x of F.eggs.f) { const k = eggCol(x.damB); out[k] = (out[k] || 0) + x.n; }
    for (const k in out) if (!out[k]) delete out[k];
    return out;
  }
  // take n eggs of one colour: plain first, then the fertile ones worth least for hatching
  function takeColour(F, col, n) {
    let k = n;
    if (col === 'brown') { const a = Math.min(k, F.eggs.p); F.eggs.p -= a; k -= a; }
    else { const c = F.eggs.c || (F.eggs.c = {}); const a = Math.min(k, c[col] || 0); c[col] = (c[col] || 0) - a; if (!c[col]) delete c[col]; k -= a; }
    for (const x of F.eggs.f.filter(y => eggCol(y.damB) === col).sort(cheapFirst)) { if (k <= 0) break; const e = Math.min(k, x.n); x.n -= e; k -= e; }
    dropEmpty(F);
    return n - k;
  }
  // the colours a rainbow dozen would take: the cheapest RAINBOW colours that have 3 eggs each (null if too few)
  function rainbowOf(F) {
    const have = eggColours(F), order = ['white', 'cream', 'brown', 'olive', 'blue', 'choc'];
    const cols = order.filter(k => (have[k] || 0) >= 12 / RAINBOW).slice(0, RAINBOW);
    return cols.length === RAINBOW ? cols : null;
  }
  const chickBreed = x => crossOf(x.damB, x.sireB);
  const lotKey = x => x.ck + '|' + x.sire + '|' + x.damB;
  // the rooster who fathers a coop's eggs: its best grown rooster (show score, then the oldest bird)
  const sireOf = (F, ck) => F.birds.filter(b => b.h === ck && b.s === 'r' && b.a >= 2).sort((p, q) => showScore(q) - showScore(p) || p.id - q.id)[0] || null;
  // the fertile eggs as the farmer sees them: one lot for each coop, rooster and hen breed
  function eggLots(F) {
    const out = {};
    for (const x of F.eggs.f) {
      const k = lotKey(x), L = out[k] || (out[k] = { key: k, ck: x.ck, letter: x.ck === 'trader' ? 'the trader' : homeLetter(F, x.ck), sire: x.sire, sireNm: x.sireNm, sireB: x.sireB, damB: x.damB, breed: chickBreed(x), n: 0, dams: [] });
      L.n += x.n; if (L.dams.indexOf(x.damNm) < 0) L.dams.push(x.damNm);
    }
    return Object.keys(out).map(k => out[k]).sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : 1));
  }
  // hatching eggs to sell, by the chick they hatch into
  function hatchKinds(F) {
    const out = {};
    for (const x of F.eggs.f) { const k = chickBreed(x); out[k] = (out[k] || 0) + x.n; }
    return ALL_BREEDS.filter(k => out[k]).map(k => ({ kind: k, n: out[k], price: HATCH_P[k] || 0 }));
  }
  // take n eggs from these batches, one from each in turn (so a clutch has every hen's eggs), and return them as batches
  function pullFrom(list, n) {
    const got = [];
    let i = 0;
    while (n > 0 && list.some(x => x.n > 0)) {
      const x = list[i % list.length]; i++;
      if (x.n <= 0) continue;
      x.n--; n--;
      const g = got.find(y => y.dam === x.dam && y.sire === x.sire);
      if (g) g.n++; else got.push(Object.assign({}, x, { n: 1 }));
    }
    return got;
  }
  const cheapFirst = (a, b) => (HATCH_P[chickBreed(a)] || 0) - (HATCH_P[chickBreed(b)] || 0);
  function dropEmpty(F) { F.eggs.f = F.eggs.f.filter(x => x.n > 0); }
  // eggs out of a clutch (a snake under a hen or in the incubator): from the end
  function loseFrom(clutch, n) { let k = n; for (let i = clutch.length - 1; i >= 0 && k > 0; i--) { const e = Math.min(k, clutch[i].n); clutch[i].n -= e; k -= e; } return clutch.filter(x => x.n > 0); }
  // ---------- the nest boxes ----------
  // F.nest = { home key: [{ id, nm, b, n, f }] }: what each hen laid last night, waiting to be collected; f is her
  // fertile batch (see eggBatch) when the coop has a grown rooster. Older saves have no F.nest: their eggs are
  // all in the basket already.
  const nestOf = (F, k) => (F.nest && F.nest[k]) || [];
  function nestN(F, k) { if (!F || !F.nest) return 0; if (k != null) return nestOf(F, k).reduce((s, r) => s + r.n, 0); let n = 0; for (const kk in F.nest) n += nestN(F, kk); return n; }
  const nestKeys = F => Object.keys(F.nest || {}).filter(k => nestN(F, k) > 0).sort(byKey);
  // the eggs of a home as the mini game shows them: one pile a tap, at most COLLECT.piles, each one hen's eggs
  function nestPiles(F, k) {
    const recs = nestOf(F, k), tot = recs.reduce((s, r) => s + r.n, 0);
    let per = Math.max(1, Math.ceil(tot / COLLECT.piles));
    while (recs.reduce((s, r) => s + Math.ceil(r.n / per), 0) > COLLECT.piles) per++;
    const out = [];
    recs.forEach((r, ri) => { for (let left = r.n; left > 0; left -= per) out.push({ i: out.length, ri, n: Math.min(per, left), id: r.id, nm: r.nm, b: r.b, col: eggCol(r.b), fert: !!r.f }); });
    return out;
  }
  // how many of n eggs crack at 1 in oneIn, carrying the part-egg over (exact over a game)
  function crackN(F, n, oneIn) { const c = F.crk || (F.crk = {}); c[oneIn] = (c[oneIn] || 0) + n; const k = Math.floor(c[oneIn] / oneIn); c[oneIn] -= k * oneIn; return k; }
  const crackPreview = (F, n, oneIn) => Math.floor(((((F.crk || {})[oneIn]) || 0) + n) / oneIn);
  // into the basket: plain eggs by colour, fertile eggs as a batch (joined to one from the same hen and rooster)
  function basketAdd(F, r, n) {
    if (n <= 0) return;
    if (r.f) { const g = F.eggs.f.find(x => x.dam === r.f.dam && x.sire === r.f.sire && x.ck === r.f.ck); if (g) g.n += n; else F.eggs.f.push(Object.assign({}, r.f, { n })); return; }
    const col = eggCol(r.b); if (col === 'brown') F.eggs.p += n; else { const c = F.eggs.c || (F.eggs.c = {}); c[col] = (c[col] || 0) + n; }
  }
  // collect one home's nest boxes. lost: the piles that cracked in the mini game (or null: crack 1 in oneIn, plain
  // eggs first, so fertile and coloured eggs are kept where they can be)
  function collectHome(F, k, lost, oneIn) {
    const recs = nestOf(F, k), n = recs.reduce((s, r) => s + r.n, 0), gone = recs.map(() => 0);
    if (lost) { for (const p of nestPiles(F, k)) if (lost.indexOf(p.i) >= 0) gone[p.ri] += p.n; }
    else {
      let c = crackN(F, n, oneIn);
      const order = recs.map((r, i) => i).sort((a, b) => !!recs[a].f - !!recs[b].f || (COLOUR_P[eggCol(recs[a].b)] || 0) - (COLOUR_P[eggCol(recs[b].b)] || 0) || recs[b].n - recs[a].n || a - b);
      for (const i of order) { if (c <= 0) break; const e = Math.min(c, recs[i].n); gone[i] += e; c -= e; }
    }
    let got = 0; recs.forEach((r, i) => { basketAdd(F, r, r.n - gone[i]); got += r.n - gone[i]; });
    delete F.nest[k];
    F.stats.cracked = (F.stats.cracked || 0) + n - got;
    return { n, got, cracked: n - got };
  }
  function collectAll(F, keys, oneIn) { const t = { n: 0, got: 0, cracked: 0 }; for (const k of keys) { const r = collectHome(F, k, null, oneIn); t.n += r.n; t.got += r.got; t.cracked += r.cracked; } return t; }
  // eggs taken from the nest boxes of a home (a possum or snake at night): from the last hen's first
  function takeNest(F, k, n) { const recs = nestOf(F, k); let m = n; for (let i = recs.length - 1; i >= 0 && m > 0; i--) { const e = Math.min(m, recs[i].n); recs[i].n -= e; if (recs[i].f) recs[i].f.n = recs[i].n; m -= e; } if (F.nest && F.nest[k]) F.nest[k] = recs.filter(r => r.n > 0); return n - m; }
  // rats: how many of the n eggs left in a home's nest boxes overnight they carry off (RATS.eggs a rat)
  function nestRaiders(st, F, k, n) { void st; const T = F.lot[k]; return T && T.rats ? Math.min(n, RATS.eggs * T.rats) : 0; }
  // the eggs left in the nest boxes at night: lost, and the news says what happened to them
  function nestLeft(st, F) {
    for (const k of nestKeys(F)) {
      const n = nestN(F, k), rats = Math.min(n, nestRaiders(st, F, k, n)), pecked = Math.floor((n - rats) / COLLECT.peck), cracked = n - rats - pecked;
      const who = isPond(F, k) ? 'the ducks' : 'the hens', parts = [];
      if (pecked) parts.push(`${who} pecked ${pecked}`); if (cracked) parts.push(`${cracked} cracked`); if (rats) parts.push(`rats took ${rats}`);
      ev(st, 'nestlost', F.id, `${n} egg${n > 1 ? 's were' : ' was'} never collected from ${homeName(F, k)}: ${andList(parts)}.`, { warn: F.id === 0, quiet: F.id !== 0, n, pecked, cracked, rats, at: k });
      F.stats.uncollected = (F.stats.uncollected || 0) + n;
    }
    F.nest = {};
  }
  const allEggs = F => eggTotal(F) + nestN(F);
  // ---------- clean and dirty coops ----------
  // on the coop's tile: cl (level), cy (the year of its last clean-out), od (missed a yearly clean-out), ct (the
  // season it was last cleaned out), sh (a perfect job's sparkle). F.yr is this year (set at dawn).
  function cleanOf(F, k) {
    const T = F.lot[k] || {}, lvl = T.cl == null ? CLEAN.old : T.cl;
    return { lvl, word: CLEAN_WORDS[clamp(Math.floor(lvl), 0, 5)], clean: lvl >= CLEAN.clean, dirty: lvl < CLEAN.dirty, due: T.cy != null && F.yr != null && T.cy < F.yr,
      overdue: !!T.od, sparkle: !!T.sh, year: T.cy == null ? F.yr : T.cy };
  }
  const layClean = c => c.clean ? CLEAN.lay.clean : c.dirty ? CLEAN.lay.dirty : 1;
  // rats are drawn to a dirty coop, and to eggs left in its nest boxes overnight
  const ratsDrawn = (F, k) => cleanOf(F, k).dirty || nestN(F, k) > 0;
  // a clean-out: the new level, this year's clean-out done, no longer overdue
  // a clean-out only counts as the yearly one when it leaves the coop Fine (3) or better: a token sweep does not
  function cleanOut(st, F, k, to, sparkle) { const T = F.lot[k]; T.cl = Math.max(cleanOf(F, k).lvl, to); if (T.cl >= CLEAN.keep) { T.cy = F.yr || yearOf(st.t); T.od = 0; } T.ct = st.t; if (sparkle) T.sh = 1; else delete T.sh; return T.cl; }
  // does a pond with ducks touch this coop or its runs?
  function ducksNear(F, H) { for (const k of [H.key].concat(H.runs)) for (const n of near(k)) if (isPond(F, n) && birdsIn(F, n).length) return true; return false; }
  // one night's dirt for a home with birds
  function dirtOf(st, F, H, bare) {
    const T = F.lot[H.key], s = st.t % 4;
    if (T.sh) return 0;
    const d = CLEAN.drop + (s === 0 || s === 2 ? CLEAN.wet : 0) + (H.crowded ? CLEAN.crowd : 0) + (ducksNear(F, H) ? CLEAN.ducks : 0) + (bare ? CLEAN.bare : 0) + (wetUnder(F, H) ? CLEAN.bare : 0);
    return d * (T.od ? CLEAN.overdue : 1);
  }
  // a run-down farm's ground: a coop or run on a waterlogged square (F.wet) gets dirty a point faster a night; hens
  // whose coop or runs stand on worn-out ground (F.bare) lay WORN_LAY
  const WORN_LAY = 0.75;
  const onSquares = (H, list) => !!(list && list.length && [H.key].concat(H.runs || []).some(k => list.indexOf(k) >= 0));
  const wetUnder = (F, H) => onSquares(H, F.wet);
  const wornLay = (F, H) => !H.pond && onSquares(H, F.bare) ? WORN_LAY : 1;
  const totalBirds = F => F.birds.length;
  const birdName = b => b.nm;
  function stageOf(b) { return b.s === 'c' ? 'chick' : b.a < 2 ? 'young' : b.s === 'h' && b.a >= OLD ? 'old' : b.s === 'r' ? 'rooster' : 'hen'; }
  const has = (b, q) => b.q.indexOf(q) >= 0;
  // Motherly hens: a grown, healthy hen with the 'broody' quirk (shown as Motherly) raises chicks in her own coop
  const motherly = b => !!b && b.s === 'h' && !isDuck(b) && has(b, 'broody');
  const canMother = b => motherly(b) && b.a >= 2 && !b.sick;
  const chicksOf = (F, hen) => F.birds.filter(c => c.s === 'c' && c.m === hen.id);
  // the Motherly hen guarding this chick: its mother (or foster mother), alive and in its home
  function guardOf(F, c) { if (!c || c.s !== 'c' || !c.m) return null; const h = F.birds.find(b => b.id === c.m); return h && h.h === c.h && motherly(h) ? h : null; }
  // a mother's family: her chicks, and the young she raised who still live with her (c.fm), until they are settled or sold
  const youngOf = (F, hen) => F.birds.filter(c => c.s !== 'c' && c.fm === hen.id && c.h === hen.h);
  const familyOf = (F, hen) => chicksOf(F, hen).concat(youngOf(F, hen));
  const mothering = (F, b) => motherly(b) && F.birds.some(c => c.s === 'c' && c.m === b.id);
  // why this hen can't take n more chicks under her wing (or null)
  function motherWhy(F, hen, n) {
    if (!hen) return 'Pick a hen.';
    if (isDuck(hen)) return `${hen.nm} is a duck: ducks don't mother chicks here.`;
    if (hen.s !== 'h') return 'Only a hen mothers chicks.';
    if (!has(hen, 'broody')) return `${hen.nm} isn't Motherly: only a Motherly hen raises chicks without a brooder.`;
    if (hen.a < 2) return `${hen.nm} is too young to mother chicks (from her 2nd season).`;
    if (hen.sick) return `${hen.nm} is poorly: she can't take chicks until she is well.`;
    const k = chicksOf(F, hen).length;
    if (k + n > MOTHER_MAX) return k >= MOTHER_MAX ? `${hen.nm} has ${k} chicks: she mothers ${MOTHER_MAX} at most.` : `${hen.nm} has room under her wing for ${MOTHER_MAX - k} more chick${MOTHER_MAX - k === 1 ? '' : 's'} (${MOTHER_MAX} at most).`;
    const hk = homeAt(F, hen.h); if (!hk) return `${hen.nm} has no coop.`;
    const left = roomOf(F, hk) - units(birdsIn(F, hk));
    if (left < n * PLACE.chick) return `No room in ${homeName(F, hk)} (${Math.ceil(units(birdsIn(F, hk)))} of ${roomOf(F, hk)}): four chicks take one bird's place.`;
    return null;
  }
  // a chick goes under a hen's wing: in her coop, with her; a Motherly hen's chicks start a heart happier
  function underWing(c, hen) { c.h = hen.h; c.m = hen.id; if (motherly(hen)) c.c = Math.min(HEARTS, c.c + 1); }
  const showScore = b => BREED[b.b].show + b.c + (b.gs || 0) + (has(b, 'showoff') ? 2 : 0) + (b.gk ? 1 : 0) + (has(b, 'strut') ? 1 : 0);
  // the same score in its parts, for the fair tips (they always add up to showScore)
  function showParts(b) {
    const out = [{ k: 'breed', n: BREED[b.b].n, v: BREED[b.b].show }, { k: 'hearts', n: 'hearts', v: b.c }];
    if (b.gs) out.push({ k: 'stock', n: 'show stock', v: b.gs });
    if (has(b, 'showoff')) out.push({ k: 'showoff', n: 'Show-off', v: 2 });
    if (b.gk) out.push({ k: 'kit', n: 'grooming kit', v: 1 });
    if (has(b, 'strut')) out.push({ k: 'strut', n: 'Show strut', v: 1 });
    return out;
  }
  // a bird's score in the ring with the judge's die: Show manners makes a 1 or 2 count as 3
  const ringRoll = (b, roll) => has(b, 'manners') ? Math.max(3, roll) : roll;
  const ringScore = (b, roll) => showScore(b) + ringRoll(b, roll);
  // does this bird bolt from a run without netting now and then? (an Escape artist or a flighty breed, unless Brave)
  const bolts = b => !has(b, 'brave') && (has(b, 'escape') || !!(BREED[b.b] && BREED[b.b].flighty));
  // ---------- prices that move: what the farms sold and listed last season sets this season's prices ----------
  // st.px: m = bird prices by kind (% of the usual), eggD / feedD = $ off the usual egg and feed price, hist = one
  // entry a season (today's prices), why = the reason for each price's last move, tally = this season's trade
  const PX_KEYS = ['egg', 'colour', 'duckegg', 'feed', 'hen', 'roo', 'chick', 'duck'];
  const PX_N = { egg: 'Eggs', colour: 'Blue eggs', duckegg: 'Duck eggs', feed: 'Feed', hen: 'Hens', roo: 'Roosters', chick: 'Chicks', duck: 'Ducks' };
  const PX_MIN = 70, PX_MAX = 140, PX_STEP = 8, EGG_D = 2, FEED_LO = -1, FEED_HI = 2, PX_KEEP = 12;
  // what a price chart's bird is: the usual Barred hen and rooster, a sexed pullet chick, a laying Pekin duck
  const PX_SAMPLE = { hen: { b: 'barred', s: 'h', a: 3, q: [] }, roo: { b: 'barred', s: 'r', a: 3, q: [] }, chick: { b: 'red', s: 'c', sx: 'h', a: 0, q: [] }, duck: { b: 'duck', s: 'h', a: 3, q: [] } };
  const kindOf = b => isDuck(b) ? 'duck' : b.s === 'c' ? 'chick' : b.s === 'r' ? 'roo' : 'hen';
  const catOf = b => ({ duck: 'ducks', chick: 'chicks', roo: 'roosters', hen: 'hens' })[kindOf(b)];
  const pxM = (st, k) => st && st.px && st.px.m && st.px.m[k] ? st.px.m[k] : 100;
  const freshTally = () => ({ listed: { hen: 0, roo: 0, chick: 0, duck: 0 }, bought: { hen: 0, roo: 0, chick: 0, duck: 0 }, paid: { hen: 0, roo: 0, chick: 0, duck: 0 }, eggs: {} });
  function newPx() { return { m: { hen: 100, roo: 100, chick: 100, duck: 100 }, eggD: 0, feedD: 0, hist: [], why: {}, tally: freshTally() }; }
  // a bird at the usual price, before the market moves it
  function baseValue(b) {
    const s = stageOf(b);
    if (s === 'chick') return b.sx === 'h' ? SELL.pulletChick : b.sx === 'r' ? SELL.cockChick : SELL.chick;
    if (s === 'old') return SELL.old;
    if (s === 'young') return SELL.young[b.b];
    return SELL[b.s === 'r' ? 'rooster' : 'hen'][b.b];
  }
  // a bird at today's price (with st), or the usual price (without)
  function birdValue(b, st) { const v = baseValue(b); return st && st.px ? Math.max(1, Math.round(v * pxM(st, kindOf(b)) / 100)) : v; }
  // the trader's price for his stock: the usual buying price, moved like the farms' prices
  function buyPrice(st, it, br) { const k = br === 'duck' ? 'duck' : it === 'chick' ? 'chick' : it === 'rooster' ? 'roo' : 'hen'; return Math.max(1, Math.round(BUY[it][br] * pxM(st, k) / 100)); }
  const bagPrice = st => BAG_P + (st && st.px ? st.px.feedD || 0 : 0);
  // the dealer at market buys any bird on the spot, for half today's price (a listing to the farms fetches more)
  const dealerPrice = (st, b) => Math.max(1, Math.floor(birdValue(b, st) * 2 / 3));
  // ---------- who buys: the town (chicks hatched on your farm), the farms looking for birds, and the dealer ----------
  // the town buys so many chicks a season from each farm, most in Spring; past that only the dealer takes them
  const CHICK_WANT = [10, 8, 4, 3];
  const CHICK_P = { red: 3, barred: 3, silkie: 5, leghorn: 3, eeg: 4, marans: 5, orpington: 4, sexlink: 4, redsilkie: 3, barredsilkie: 3, olive: 4, mix: 2, duck: 4 };
  const townLeft = (st, F) => Math.max(0, CHICK_WANT[st.t % 4] - (F.chs || 0));
  const townPrice = (st, b) => Math.max(1, Math.round((CHICK_P[b.b] + (b.sx === 'h' ? 1 : 0)) * pxM(st, 'chick') / 100));
  // the wanted board: each morning every rival farm posts the birds it has room and money for (M.wants: { f, k, n })
  const fullRoom = G => homes(G).filter(H => !H.tractor && !H.pen).reduce((s, H) => s + H.room - H.birds.length, 0);   // room once every bird there is grown
  function wantNow(st, G, k) {
    const left = st.end - st.t;
    if (left <= 2 || G.cash < 30) return 0;
    if (k === 'duck') return ponds(G).length ? Math.min(2, pondRoom(G)) : 0;
    const room = fullRoom(G) + G.birds.filter(b => stageOf(b) === 'old' && !b.pet).length;
    if (k === 'roo') return room >= 1 && homes(G).some(H => H.birds.filter(b => b.s === 'h').length >= 3 && !H.birds.some(b => b.s === 'r')) ? 1 : 0;
    if (k === 'chick') return st.t % 4 <= 1 && room >= 2 ? Math.min(4, brooderRoom(G), room - 1) : 0;
    const chicks = st.market.stall && st.market.stall.k === 'chickday' ? 2 : 0;   // on chick days a farm keeps room and money for chicks
    return Math.max(0, Math.min(4, room - chicks, Math.floor((G.cash - 15 - chicks * 4) / 10)));
  }
  function postWants(st) {
    const W = [];
    for (const G of st.farms) if (G.bot) for (const k of ['hen', 'roo', 'chick', 'duck']) { const n = wantNow(st, G, k); if (n > 0) W.push({ f: G.id, k, n }); }
    st.market.wants = W;
  }
  // what is still wanted today (a farm that has filled up, or spent its money, since the morning wants no more)
  function wantsOf(st, pid) { return ((st.market && st.market.wants) || []).filter(w => w.f !== pid && w.n > 0).map(w => ({ f: w.f, k: w.k, n: Math.min(w.n, hasRoom(st, st.farms[w.f], w.k)) })).filter(w => w.n > 0); }
  function hasRoom(st, G, k) { return k === 'duck' ? pondRoom(G) : k === 'chick' ? brooderRoom(G) : freeRoom(G); }
  // the best sure sale for each of these birds, today, in one go: { list: [{ id, to: 'town' | farm | 'dealer', p }], total }
  function offers(st, pid, ids) {
    const F = st.farms[pid], W = wantsOf(st, pid), purse = {}, seats = {}, out = [];
    let town = townLeft(st, F), total = 0;
    const bs = ids.map(id => F.birds.find(b => b.id === id)).filter(Boolean).sort((x, y) => birdValue(y, st) - birdValue(x, st) || x.id - y.id);
    for (const b of bs) {
      const k = kindOf(b), v = birdValue(b, st), young = b.s === 'c';
      let best = { id: b.id, to: 'dealer', p: dealerPrice(st, b) };
      if (young && b.fam && town > 0 && townPrice(st, b) > best.p) best = { id: b.id, to: 'town', p: townPrice(st, b) };
      if (!b.sick && stageOf(b) !== 'old' && v > best.p) {
        const w = W.find(x => x.k === k && x.n > 0 && (k === 'chick' || k === 'duck' || (seats[x.f] || 0) < freeRoom(st.farms[x.f])) && st.farms[x.f].cash - (purse[x.f] || 0) >= v + 10);
        if (w) { w.n--; seats[w.f] = (seats[w.f] || 0) + 1; purse[w.f] = (purse[w.f] || 0) + v; best = { id: b.id, to: w.f, p: v }; }
      }
      if (best.to === 'town') town--;
      out.push(best); total += best.p;
    }
    return { list: out, total };
  }
  // who would want this bird this season: { farms: [names' ids], n: how many places are open, sure: the best sale now }
  function demandFor(st, pid, b) {
    const k = kindOf(b), W = b.sick || stageOf(b) === 'old' ? [] : wantsOf(st, pid).filter(w => w.k === k && st.farms[w.f].cash >= birdValue(b, st) + 10);   // the same test a sale makes, so the sign never lies
    return { kind: k, farms: W.map(w => w.f), n: W.reduce((s, w) => s + w.n, 0), sure: offers(st, pid, [b.id]).list[0] };
  }
  // the birds for sale to a farm at market: the other farms' listings, then the travelling trader's stock
  function forSale(st, pid) {
    const out = [], M = st.market || {};
    for (const G of st.farms) if (G.id !== pid) for (const b of G.birds) if (b.fs) out.push({ src: G.id, seller: G.name, id: b.id, b, cat: catOf(b), p: b.ask, warned: b.lw != null });
    for (const it in M.stock || {}) for (const br in M.stock[it]) {
      const left = M.stock[it][br]; if (!left) continue;
      out.push({ src: 'trader', seller: 'the travelling trader', id: it + ':' + br, it, br, cat: br === 'duck' ? 'ducks' : it === 'chick' ? 'chicks' : it === 'rooster' ? 'roosters' : 'hens', p: buyPrice(st, it, br), left });
    }
    return out;
  }
  // a fair asking price for a bird, and how it was worked out
  function suggestPrice(st, b) {
    const base = baseValue(b), k = kindOf(b), m = pxM(st, k), v = birdValue(b, st), rib = Math.min(3, (b.rb || []).length);
    const p = v + rib;
    const what = `${BREED[b.b].n} ${b.s === 'c' ? (isDuck(b) ? 'duckling' : 'chick') : stageOf(b) === 'old' ? 'retired hen' : stageOf(b) === 'young' ? (b.s === 'r' ? 'cockerel' : 'pullet') : b.s === 'r' ? (isDuck(b) ? 'drake' : 'rooster') : (isDuck(b) ? 'duck' : 'hen')}`;
    const mw = m === 100 ? '' : ` × ${m}% (${PX_N[k].toLowerCase()} are ${m > 100 ? 'up' : 'down'})`;
    const why = `${what}: usual $${base}${mw}${rib ? ` + $${rib} for ${rib} ribbon${rib > 1 ? 's' : ''}` : ''} = $${p}`;
    return { p, why };
  }
  const processValue = b => stageOf(b) === 'old' ? PROCESS_OLD : PROCESS;
  function eggsOf(b, s, crowded, hungry, t, mum, cf) {
    if (b.s !== 'h' || b.a < 2 || b.a >= OLD || b.br || b.sick) return 0;
    if (has(b, 'timid') && b.scare === t) return 0;
    let e = BREED[b.b].lay * SEASON_LAY[s] * HEART_LAY[b.c];
    if (crowded || hungry) e /= 2;
    if (mum) e /= 2;   // a Motherly hen with chicks to raise lays half
    if (cf) e *= cf;   // a clean coop lays a little more, a dirty one less (see CLEAN)
    if (has(b, 'early')) e += 2;
    return Math.round(e);
  }
  // the county fair is for chickens
  function fairClass(b) { if (b.s === 'c' || isDuck(b)) return null; if (b.a < 2) return b.a === 1 ? 'young' : null; return b.s === 'r' ? 'rooster' : 'hen'; }
  const isFair = t => t % 4 === 1;
  // the grown roosters of a home who will squabble: two or more, unless a trained guard is among them (he keeps the peace)
  function squabblers(list) { const r = list.filter(b => b.s === 'r' && b.a >= 2); return r.length > 1 && !r.some(b => has(b, 'guard')) ? r : []; }
  function slotsUsed(F) { const T = F.trip; if (!T) return 0; return T.bags + Math.ceil(T.chicks / 10) + Math.ceil(T.grown / 3); }
  function eggPrice(st) { return Math.max(3, EGG_P[st.t % 4] + (st.px ? st.px.eggD || 0 : 0)); }
  // today's prices, as the charts show them
  function pxSnap(st) {
    const e = eggPrice(st), o = { t: st.t, egg: e, colour: e + COLOUR_P.blue, duckegg: e + COLOUR_P.duck, feed: bagPrice(st) };
    for (const k of ['hen', 'roo', 'chick', 'duck']) o[k] = birdValue(PX_SAMPLE[k], st);
    return o;
  }

  function ev(st, k, f, txt, x) {
    st.evN++;
    const e = { n: st.evN, t: st.t, k, f, txt };
    if (st.evLot) e.lot = 1;   // from the second farm (see eachLot)
    if (x) for (const kk in x) e[kk] = x[kk];
    st.ev.push(e);
    if (st.ev.length > 400) st.ev.splice(0, st.ev.length - 400);
    return e;
  }
  const mcAdd = (F, k, n) => { const m = F.mc || (F.mc = {}); m[k] = (m[k] || 0) + (n == null ? 1 : n); };
  function money(F, amt, cat) { F.cash += amt; F.books[cat] = (F.books[cat] || 0) + amt; }
  function blog(b, t, x) { b.log.push([t, x]); if (b.log.length > 10) b.log.splice(1, 1); }
  // a name nobody on this farm has now
  // a name nobody on this farm has ever had, and no bird on a neighbour's farm has now
  function freshName(st, F, pool, salt) {
    if (!F.used) F.used = [];
    const used = {}; for (const n of F.used) used[n] = 1; for (const G of st.farms) for (const b of G.birds) used[b.nm] = 1;
    const take = n => { F.used.push(n); return n; };
    // where in the pool to start: from the game's seed, the farm and the bird's id (a hash, so the game's dice are
    // untouched), so each game names its birds differently, and one seed always the same way
    let h = (st.seed | 0) ^ Math.imul(st.nid + 1, 0x9e3779b1) ^ Math.imul(F.id + 7, 0x85ebca6b) ^ Math.imul(salt + 3, 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); h = (h ^ (h >>> 16)) >>> 0;
    for (const P of pool === ROO_NAMES || pool === HEN_NAMES ? [pool] : [pool, pool === DRAKE_NAMES ? ROO_NAMES : HEN_NAMES]) for (let i = 0; i < P.length; i++) { const n = P[(h + i) % P.length]; if (!used[n]) return take(n); }
    for (const n of pool) if (!used[n + ' the Second']) return take(n + ' the Second');
    return take(pool[st.nid % pool.length] + ' ' + st.nid);
  }
  function randomLook(st) { return { col: Math.floor(rnd(st) * 4), comb: Math.floor(rnd(st) * 3), mark: Math.floor(rnd(st) * 3) }; }
  function randomQuirks(st) { const q = [pickR(st, QUIRK_KEYS)]; if (rnd(st) < 0.35) { const q2 = pickR(st, QUIRK_KEYS); if (q2 !== q[0]) q.push(q2); } return q; }
  function newBird(st, F, o) {
    st.nid++;
    const s = o.s || 'h';
    const duck = BREED[o.b] && BREED[o.b].duck;
    const b = { id: st.nid, nm: o.nm || freshName(st, F, s === 'c' ? CHICK_NAMES : duck ? (s === 'r' ? DRAKE_NAMES : DUCK_NAMES) : s === 'r' ? ROO_NAMES : HEN_NAMES, s === 'r' ? 3 : 0), b: o.b || 'red', s, a: o.a || 0, h: o.h,
      c: o.c == null ? 2 : o.c, q: o.q || randomQuirks(st), lk: o.lk || randomLook(st), gs: o.gs || 0, fam: o.fam || null, log: [], eg: 0, rb: [], pt: -9 };
    blog(b, st.t, o.from || 'came to the farm');
    F.birds.push(b);
    return b;
  }
  // a bird dies: she gets a headstone in the graveyard on the lot, with her story, and her flock-mates miss her (unless
  // an old pet hen keeps them calm). The grave is only ever read by the screen: nothing in play depends on it.
  const GRAVE_STORIES = 40;   // past this many graves on a farm, the oldest keep the first and last lines of their story
  function killBird(st, F, b, how, at) {
    const i = F.birds.indexOf(b); if (i < 0) return;
    F.birds.splice(i, 1); F.stats.lost++;
    for (const c of F.birds) if (c.m === b.id) delete c.m;   // her chicks stay in the coop, motherless
    if (b.s === 'c' && !b.nm) return;
    const kin = F.birds.concat(F.graves).filter(x => x.fam);
    const g = { id: b.id, nm: b.nm, b: b.b, s: b.s, lk: b.lk, t: st.t, how, at: at || b.h, eg: b.eg, rb: b.rb.length, a: b.a,
      q: (b.q || []).slice(), c: b.c, rbs: (b.rb || []).map(r => r.slice()), fam: b.fam ? Object.assign({}, b.fam) : null, log: (b.log || []).map(l => l.slice()),
      kids: kin.filter(x => x.fam.mo === b.nm || x.fam.fa === b.nm).map(x => x.nm), raised: kin.filter(x => x.fam.fo === b.nm).map(x => x.nm), miss: [] };
    if (b.pet) g.pet = 1;
    if (b.kids) g.nk = b.kids;
    F.graves.push(g);
    const old = F.graves.length - GRAVE_STORIES;
    for (let j = 0; j < old; j++) { const o = F.graves[j]; if (o.log && o.log.length > 3) { o.cut = (o.cut || 0) + o.log.length - 3; o.log = [o.log[0]].concat(o.log.slice(-2)); } }
    if (b.s !== 'c') {
      const mates = F.birds.filter(x => x.h === b.h && x.s !== 'c'), pet = mates.find(x => x.pet);
      if (pet) g.calm = pet.nm;
      else for (const x of mates) { x.c = Math.max(0, x.c - 1); x.miss = x.mt === st.t && x.miss ? x.miss + ' and ' + b.nm : b.nm; x.mt = st.t; g.miss.push(x.nm); }
    }
  }
  function markAll(list) { return list.map(b => b.nm); }
  const cap = x => String(x).charAt(0).toUpperCase() + String(x).slice(1);
  const andList = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

  // a batch of fertile eggs: who laid them, who fathered them, and their grandparents for the family tree
  function eggBatch(F, hen, roo, ck, n) {
    const hf = hen.fam || {}, rf = roo.fam || {};
    return { dam: hen.id, damNm: hen.nm, damB: hen.b, sire: roo.id, sireNm: roo.nm, sireB: roo.b, n, ck, g: [hf.mo || '', hf.fa || '', rf.mo || '', rf.fa || ''] };
  }

  // ---------- a new game ----------
  function newGame(seed, opt) {
    opt = opt || {};
    const years = clamp(opt.years || 3, 1, 5), nFarms = clamp(opt.farms || 4, 2, 4);
    const eternal = !!opt.eternal;
    const st = { v: 4, seed: seed | 0, rng: (seed | 0) ^ 0x9e3779b9, years: eternal ? 0 : years, end: eternal ? ETERNAL_END : years * 4, t: 0, order: [], turn: 0, acts: 0,
      farms: [], market: null, ev: [], evN: 0, nid: 0, over: false, fairs: [] };
    if (eternal) st.eternal = true;
    for (let i = 0; i < nFarms; i++) {
      const F = { id: i, name: i === 0 && opt.name ? String(opt.name).slice(0, 24) : NAMES[i], bot: i !== 0 || !!opt.allBots, style: '',
        cash: 70, H: H0, strip: false, lot: {}, birds: [], eggs: { p: 0, f: [], c: {} }, nest: {}, feed: 2, hdz: 0, cdz: 0, trip: null, tripped: false, entries: [], pets: 0, owed: 0,
        dens: [], next: null, graves: [], ribbons: [], bill: null, stats: { lost: 0, eggs: 0, hatched: 0, sold: 0, bought: 0, stopped: 0, caught: 0, processed: 0 }, books: {},
        ms: {}, mc: { ly: 0 } };
      F.lot[key(1, 2)] = { k: 'coop', lock: 0, L: 'A', rb: 0, cl: CLEAN.start, cy: 0 };   // its first yearly clean-out is due
      F.lot[key(1, 3)] = { k: 'run', own: key(1, 2), net: 0 };
      F.lot[key(2, 2)] = { k: 'run', own: key(1, 2), net: 0 };
      F.lot[key(1, 1)] = { k: 'run', own: key(1, 2), net: 0 };
      // a mixed starting flock of different breeds and ages, so the hens look different and retire one at a time
      const START = [['red', 2], ['red', 5], ['red', 8], ['barred', 3], ['barred', 6], ['silkie', 4]];
      for (const [br, ag] of START) newBird(st, F, { b: br, s: 'h', a: ag, h: key(1, 2), from: 'came with the farm' });
      newBird(st, F, { b: 'red', s: 'r', a: 5, h: key(1, 2), from: 'came with the farm' });
      // 36 fresh fertile eggs from the starting hens and the rooster, each hen's share by how well her breed lays
      const hens = F.birds.filter(b => b.s === 'h'), tot = hens.reduce((x, b) => x + BREED[b.b].lay, 0);
      let left = 36;
      hens.forEach((b, j) => { const n = j === hens.length - 1 ? left : Math.round(36 * BREED[b.b].lay / tot); left -= n; if (n > 0) F.eggs.f.push(eggBatch(F, b, sireOf(F, key(1, 2)), key(1, 2), n)); });
      st.farms.push(F);
    }
    const styles = shuffle(st, ['grower', 'guard', 'showman']);
    for (let i = 1; i < nFarms; i++) st.farms[i].style = styles[(i - 1) % 3];
    if (opt.allBots) st.farms[0].style = opt.style0 || styles[Math.floor(rnd(st) * 3)];
    st.market = { stock: {}, demand: 0, sold: 0 };
    st.px = newPx();
    if (opt.meLast) st.meLast = true;
    st.order = seatOrder(st, 0);
    dawn(st);
    return st;
  }

  // ---------- the start of a season: the market restocks, tracks at the field edge show what comes tonight ----------
  function drawKind(st, s) {
    const ks = Object.keys(PRED);
    let tot = 0; for (const k of ks) tot += PRED[k].w[s];
    let r = rnd(st) * tot;
    for (const k of ks) { r -= PRED[k].w[s]; if (r < 0) return k; }
    return 'fox';
  }
  // which stall comes this season: never last season's; chick days only in Spring and Summer, the grooming kit
  // only before the Summer fair
  const aOr = w => (/^[AEIOU]/i.test(w) ? 'an ' : 'a ') + w;
  function pickStall(st, s, last) {
    const ok = STALL_KEYS.filter(k => k !== last && (k !== 'chickday' || s <= 1) && (k !== 'groom' || s <= 1));
    return ok[Math.floor(rnd(st) * ok.length)];
  }
  function makeStall(st, k) {
    const nF = st.farms.length, S = { k, n: STALLS[k].n, left: {} };
    if (k === 'trader') { S.eggs = rnd(st) < 0.6 ? 'marans' : 'eeg'; S.left = { pullet: nF, eggs: nF }; }
    else if (k === 'chickday') { S.br = pickR(st, STALL_BREEDS); S.left = { chick: 4 * nF }; }
    else if (k === 'swap') { S.br = pickR(st, STALL_BREEDS); S.left = { swap: nF + 1 }; }
    else if (k === 'mill') S.left = { feed: 3 * nF, grain: nF };
    else if (k === 'groom') S.left = { groom: 2 * nF };
    return S;
  }
  function dawn(st) {
    const t = st.t, s = t % 4;
    ev(st, 'season', null, `${SEASONS[s]}, year ${yearOf(t)}`, { big: true });
    const M = st.market;
    if (!st.px) st.px = newPx();   // an old save: prices start at the usual
    // the travelling trader: ducks always; common chickens only where the farms list fewer than one a farm
    const nF = st.farms.length, listed = { hens: 0, roosters: 0, chicks: 0, ducks: 0 };
    for (const F of st.farms) for (const b of F.birds) if (b.fs && stageOf(b) !== 'old') listed[catOf(b)]++;
    M.gap = { hens: listed.hens < nF, roosters: listed.roosters < Math.max(1, nF - 1), chicks: s <= 1 && listed.chicks < nF };
    M.stock = {};
    for (const it in STOCK) {
      M.stock[it] = {};
      const cat = it === 'chick' ? 'chicks' : it === 'rooster' ? 'roosters' : 'hens';
      for (const b of BREEDS) M.stock[it][b] = b === 'duck' ? STOCK[it][b][s] : M.gap[cat] ? STOCK[it][b][s] : 0;
    }
    M.demand = DEMAND * nF; M.sold = 0; M.byFarm = {};
    st.px.tally = freshTally();
    st.px.hist.push(pxSnap(st)); if (st.px.hist.length > PX_KEEP) st.px.hist.splice(0, st.px.hist.length - PX_KEEP);
    priceNews(st);
    M.stall = makeStall(st, pickStall(st, s, M.stall && M.stall.k));
    if (s === 0) postBoard(st);   // the year's contract board (an old save gets its first next Spring)
    if (s === 0 && st.eternal) { trimYears(st); postDeals(st); }
    for (const F of st.farms) {
      F.yr = yearOf(t);
      F.trip = null; F.tripped = false; F.pets = 0; F.bill = null; F.hdz = 0; F.cdz = 0; F.ddz = 0; F.chs = 0; F.grain = 0;
      eachLot(st, F, G => {
        for (const k of coops(G)) { const T = G.lot[k]; if (T.cl == null) T.cl = CLEAN.old; if (T.cy == null) T.cy = G.yr; }   // an old save's coops: fine, this year's clean-out done
        // tonight's new visitor: its kind and the side it comes from are known; its lane in (the column or row it walks)
        // stays hidden until the night
        const type = drawKind(st, s), P = PRED[type], n = { type };
        if (P.ground) { n.edge = pickR(st, P.sides); n.lane = Math.floor(rnd(st) * laneCount(G, n.edge)); }
        G.next = n;
      });
      // a year with nobody lost (counted each Spring, for the milestone)
      if (s === 0) { if (!F.mc) F.mc = { ly: F.stats.lost }; else { if (t > 0 && F.mc.ly != null && F.stats.lost === F.mc.ly) F.mc.sy = (F.mc.sy || 0) + 1; F.mc.ly = F.stats.lost; } }
    }
    for (const F of st.farms) { fixCheck(st, F); msCheck(st, F); }
    postWants(st);
    // each farm's worth at this dawn and at the last one: the morning card says who gained on whom over the season
    st.wd = [(st.wd || [])[1] || null, st.farms.map(F => worth(st, F))];
    st.order = seatOrder(st, t);
    st.turn = 0; st.acts = 0;
    if (isFair(t)) ev(st, 'fairsoon', null, 'The county fair is at the end of this Summer. Pack your best hen, rooster and young bird.', { big: true });
    if (isFair(t)) for (const F of st.farms) { F.fg = {}; if (F.bot) botFairGames(st, F); }
  }

  // what a farmer can see coming: dens, tonight's tracks, the seasons ahead. A ground visitor's warning names the
  // animal and its side, never its lane: that stays hidden until the night (a den's lane was seen last night).
  function threats(st, F) {
    const out = [], s = st.t % 4;
    for (const d of F.dens) {
      const P = PRED[d.type], lane = laneOf(d);
      if (lane == null) out.push({ k: d.type, when: 'tonight', txt: `${P.n} has been hunting here and will be back`, stop: P.stop, den: true });
      else out.push({ k: d.type, when: 'tonight', txt: `${P.n} den near ${EDGE_N[d.edge || 'field']}: it knows its way in, marked on the lot`, stop: `${P.fence ? 'a fence or set trap' : 'a set trap'} on that way in${P.lock ? ', or a lock on what it reaches' : ''}`, edge: d.edge || 'field', lane, den: true });
    }
    const n = F.next;
    if (n && !st.over) {
      const P = PRED[n.type];
      if (P.ground) {
        const c = n.clue ? clueOf(F, n.edge, laneOf(n)) : null;
        out.push({ k: n.type, when: 'tonight', txt: `${P.n} tracks near ${EDGE_N[n.edge]}${c ? `, in ${c.words}` : ''}`, stop: P.stop, edge: n.edge, side: true, clue: c ? c.range : null });
      } else out.push({ k: n.type, when: 'tonight', txt: `${P.n} circling overhead`, stop: P.stop });
    }
    // rats in the coops
    for (const k of coops(F)) if (F.lot[k].rats) out.push({ k: 'rat', when: 'tonight', txt: `Rats in ${homeName(F, k)}`, stop: PRED.rat.stop, at: k });
    const ahead = (k, txt, stop) => { for (let i = 1; i <= 3; i++) { const ss = (s + i) % 4; if (st.t + i >= st.end) break; if (PRED[k].w[ss] >= 3 && PRED[k].w[s] < 3) { out.push({ k, when: `in ${i} season${i > 1 ? 's' : ''}`, txt, stop }); break; } } };
    ahead('hawk', 'Hawk season (Spring and Summer)', 'netting on every run');
    ahead('owl', 'Owls hunt hard in Winter', 'netting on every run');
    ahead('snake', 'Snakes come out in Summer', 'traps; keep eggs sold');
    ahead('fox', 'Foxes are hungriest in Winter and Spring', 'fences along the west woods and the field');
    if (s === 3 || (s === 2 && st.t + 1 < st.end)) out.push({ k: 'cold', when: s === 3 ? 'tonight' : 'in 1 season', txt: 'Cold snap', stop: 'pay for bedding in every coop' });
    const sick = F.birds.filter(b => b.sick);
    if (sick.length) out.push({ k: 'sick', when: 'tonight', txt: `${andList(markAll(sick))} ${sick.length > 1 ? 'are' : 'is'} poorly`, stop: 'pay the vet in the season\'s bills' });
    if (F.feed < feedNeed(F, st.t)) out.push({ k: 'hunger', when: 'tonight', txt: `Feed: ${F.feed} of ${feedNeed(F, st.t)} bags`, stop: 'buy feed at market (or from the neighbour at $8)' });
    return out;
  }
  // tonight's ground visitor (or a den): each lane it might take, and what it would meet there. Lanes outside the
  // clue are left out. Every lane of the side is listed, so nothing gives the real one away.
  function wayIn(st, F, th) {
    const lanes = th.lane != null ? [th.lane] : Array.from({ length: laneCount(F, th.edge) }, (_, i) => i).filter(i => !th.clue || (i >= th.clue[0] && i <= th.clue[1]));
    return lanes.map(lane => Object.assign({ lane }, wouldMeet(F, th.k, th.edge, lane)));
  }

  // the season's to-dos for a farm, most pressing first. Each: { id (stable through the season), txt, go: where it
  // is done: { bird } | { tile } | { tab } | { threat: index into threats() } | { pets: 1 } }. A to-do drops off this
  // list once it is done; the screen keeps it, ticked, for the rest of the season.
  function reminders(st, F) {
    const out = [], add = (id, txt, go) => out.push({ id, txt, go });
    if (st.over) return out;
    // the night's eggs in the nest boxes: tap them in, or collect all at once for a few cracked
    const nestLine = () => {
      const ks = nestKeys(F); if (!ks.length) return;
      const n = nestN(F), c = crackPreview(F, n, COLLECT.all), one = allHomes(F).length < 2;
      add('eggs:' + (one ? ks[0] : 'all'), `Collect eggs (${ks.length === 1 ? homeName(F, ks[0]) : ks.length + ' coops'}, ${n}): tap them in, or all at once (${c ? `${c} crack` : 'none crack'})`, { collect: ks[0] });
    };
    const need = feedNeed(F, st.t);
    const th = threats(st, F);
    th.forEach((x, i) => {
      if (x.when !== 'tonight') return;
      const P = PRED[x.k]; if (!P || P.inside) return;
      if (P.ground) {
        if (x.edge == null) return;
        const ways = wayIn(st, F, x), open = ways.filter(m => m.res === 'open' && !m.guard), what = [];
        for (const m of open) if (what.indexOf(m.what) < 0) what.push(m.what);
        if (open.length) add(`pred:${x.k}:${x.den ? 'den' : x.edge}`, x.den ? `${P.n} den near ${EDGE_N[x.edge]}: its way in reaches ${what[0]}, which is open` : `${P.n} tonight from ${EDGE_N[x.edge]}: ${open.length} of ${ways.length} ways in reach ${andList(what)}`, { threat: i });
      } else {
        const runs = []; for (const H of homes(F)) if (H.birds.some(b => b.s !== 'c')) for (const k of H.runs) if (!netOk(F.lot[k])) runs.push(k);
        if (runs.length) add('sky:' + x.k, `${P.n} overhead tonight: net ${runs.length} run${runs.length > 1 ? 's' : ''}`, { tile: runs[0] });
      }
    });
    if (F.feed < need) add('feed', `Feed: ${F.feed} of ${need} bags for tonight`, { tab: 'market' });
    nestLine();
    for (const b of F.birds) if (stageOf(b) === 'old' && !b.pet && !b.fs) add('old:' + b.id, `${b.nm} has stopped laying: keep her as a pet, sell her or process her`, { bird: b.id });
    // what a predator broke: one tap mends it
    for (const k of Object.keys(F.lot).sort(byKey)) { const d = defence(F, k); if (!d || !d.dm || d.kind === 'trap') continue; add('repair:' + k, `${cap(defWords(F, k))} is ${d.kind === 'net' ? 'torn' : d.bent ? 'bent (it holds once more)' : 'broken'}: repair $${REPAIR}`, { tile: k }); }
    { const br = F.birds.filter(b => b.br && !b.sit);
      if (br.length === 1) add('broody:' + br[0].id, fertN(F) ? `${br[0].nm} is broody: give her eggs` : `${br[0].nm} is broody, with no fertile eggs for her`, { bird: br[0].id });
      else if (br.length) add('broody:all', `${br.length} hens are broody (${andList(br.map(b => b.nm))}): ${fertN(F) ? 'give them eggs' : 'no fertile eggs for them'}`, { bird: br[0].id }); }
    for (const H of homes(F)) if (H.crowded) add('crowd:' + H.key, `${cap(H.name)} is crowded: ${H.units} places taken of ${H.room}`, { tile: H.key });
      else {
        // the young there will need more room: said the season before it pinches, and the one before that
        const g = growth(H.birds), n = g[1] > H.room ? 1 : g[2] > H.room ? 2 : 0;
        if (n && st.t + n < st.end) add('soon:' + H.key, `${cap(H.name)}: ${H.birds.filter(b => placeOf(b) < 1).length} young are growing, ${Math.ceil(g[n] - H.room)} place${Math.ceil(g[n] - H.room) > 1 ? 's' : ''} short in ${SEASONS[(st.t + n) % 4]}`, { tile: H.key });
      }
    // grown young still with the hen who raised them: settle them or sell them, as a group
    for (const h of F.birds) { const y = youngOf(F, h); if (y.length) add('fam:' + h.id, `${h.nm}'s ${y.length} young are growing up: move, settle or sell them together`, { family: h.id }); }
    // rats in a coop (a dirty coop and eggs left in the nest boxes draw them: those to-dos say so)
    for (const H of homes(F)) {
      const T = F.lot[H.key];
      if (T.rats) add('rats:' + H.key, `Rats in ${H.name}: ${cleanOf(F, H.key).clean ? 'keep it clean and the eggs collected' : 'clean it out'}${T.rtrap ? '' : `, set rat traps ($${UP.rtrap.p})`}${F.cat ? '' : ' or get a barn cat'}`, { tile: H.key });
    }
    for (const H of homes(F)) if (H.birds.length) {
      const c = cleanOf(F, H.key), s = st.t % 4, done = F.lot[H.key].ct === st.t;
      if (done) continue;
      if (c.dirty) add('dirty:' + H.key, `Coop ${H.letter} is dirty: clean it (dirt draws rats)`, { clean: H.key });
      else if (c.overdue) add('due:' + H.key, `Coop ${H.letter} missed its yearly clean-out: it gets dirty twice as fast until you clean it`, { clean: H.key });
      else if (c.due && s >= 1) add('due:' + H.key, `Coop ${H.letter}'s yearly clean-out is due by the end of Fall${s === 2 ? ': this season' : ''}`, { clean: H.key });
    }
    for (const k of coops(F)) if (F.lot[k].tr && F.lot[k].mv !== st.t && st.t % 4 !== 3 && birdsIn(F, k).length) add('tractor:' + k, `Move ${homeName(F, k)} to fresh grass (tap an empty square)`, { tile: k });
    if (F.dog && !trained(F)) add('train', `${F.dog.nm} the pup chases the flock: train him (${ANIMALS.dog.train - (F.dog.tr || 0)} lesson${ANIMALS.dog.train - (F.dog.tr || 0) > 1 ? 's' : ''}, a visit each)`, { pets: 1 });
    for (const H of pondHomes(F)) if (H.mud && H.birds.length) add('mud:' + H.key, `${cap(H.name)} is muddy: keep "Clean water" ticked in the bills`, { tile: H.key });
    for (const k of tilesOf(F, 'trap')) if (!F.lot[k].armed) add('trap:' + k, `The trap ${placeName(F, k)} is sprung: reset it ($${UP.reset.p})`, { tile: k });
    for (const b of F.birds) if (b.sick) add('sick:' + b.id, `${b.nm} is poorly: pay the vet with the bills`, { bird: b.id });
    const sch = tilesOf(F, 'school')[0];
    if (sch) { const n = F.birds.filter(b => b.s === 'c' && !isDuck(b) && !b.sx && !b.vx && !b.les).length; if (n) add('school', `${n} chick${n > 1 ? 's' : ''} can go to chick school`, { tile: sch }); }
    if (isFair(st.t) && !F.entries.length) add('fair', 'Pack the crate for the county fair', { tab: 'fair' });
    if (isFair(st.t) && FAIRG_KEYS.some(g => !F.fg || F.fg[g] == null)) add('fairgames', `Fair games: up to +${FAIRG_MAX} for each entry (optional)`, { tab: 'fair' });
    if (!F.tripped) {
      const n = eggTotal(F); if (n >= 12) add('eggs', `${n} eggs go bad tonight: sell them at market`, { tab: 'market' });
      const fs = F.birds.filter(b => b.fs).length; if (fs) add('sale', `${fs} bird${fs > 1 ? 's' : ''} marked for sale: drive to market`, { tab: 'market' });
    }
    // contracts: a signed one due this season or next that isn't met yet; in Spring and Summer, signing up
    if (st.ctr) {
      for (const c of st.ctr.cs) if (!c.res && c.sign.indexOf(F.id) >= 0 && c.due - st.t <= 1) {
        const sh = ctrShort(st, F, c), C = CONTRACTS[c.k];
        if (sh.length) add('ct:' + c.k, `${C.i} ${C.n}, ${c.due === st.t ? 'tonight' : SEASONS[c.due % 4]}: need ${sh.join(', ')}`, { tab: 'board' });
      }
      const n = SIGN_MAX - signedN(st, F);
      if (st.t % 4 <= 1 && n > 0 && st.ctr.cs.some(c => !c.res && c.due > st.t && c.sign.indexOf(F.id) < 0)) add('ctsign', `📋 Contracts: sign up for ${n} (free)`, { tab: 'board' });
    }
    // two farms: what the second farm needs to be fixed, and how many things wait on the other farm
    if (F.farm2 && F.farm2.fixed == null) { const p = fixProgress(st, F); if (p) add('fix', `${TROUBLES[F.farm2.k].i} ${F.farm2.nm}: ${p.txt}`, { farm: 1 }); }
    if (F.away) {
      const O = otherLot(F), n = reminders(st, O).filter(r => /^(eggs:|pred:|sky:|repair:|broody:|crowd:|rats:|dirty:|due:|tractor:|mud:|trap:|sick:|old:)/.test(r.id)).length;
      if (n) add('other', `${F.at ? '🏡 Home farm' : `🏚️ ${F.farm2.nm}`}: ${n} thing${n > 1 ? 's' : ''} to do`, { farm: F.at ? 0 : 1 });
    }
    if (st.deals && !F.farm2 && !F.bot) { const n = st.deals.list.filter(d => !d.sold).length; if (n) add('deals', `🏚️ ${n} run-down farm${n > 1 ? 's' : ''} for sale`, { deals: 1 }); }
    if (F.pets < PETS && F.birds.some(b => b.s !== 'c' && b.c < HEARTS)) add('pets', `Time with the birds: ${PETS - F.pets} of ${PETS} visits left`, { pets: 1 });
    // a milestone that is close: one line, the closest
    { const m = msNear(st, F); if (m) add('ms:' + m.k, m.txt, { ms: m.k }); }
    return out;
  }

  // ---------- the season's bills (paid when the farmer ends the season) ----------
  function hungerVictims(F, short) {
    const n = Math.min(short, F.birds.filter(b => b.s !== 'c').length);
    return F.birds.filter(b => b.s !== 'c').sort((a, b) => a.c - b.c || b.a - a.a || a.id - b.id).slice(0, n);
  }
  function bills(st, F) {
    const out = [];
    const short = Math.max(0, feedNeed(F, st.t) - F.feed);
    if (short) out.push({ id: 'feed', n: `Feed from the neighbour: ${short} bag${short > 1 ? 's' : ''}`, cost: short * NEIGHBOUR_BAG, skip: `${andList(markAll(hungerVictims(F, short)))} will starve, and the rest lay half` });
    // each lot's own: the home farm's first, then the second farm's (named, its ids 'L1:...')
    const home = homeLot(F);
    lotBills(st, home, out, F, 'vet');
    for (const x of F.help || []) out.push({ id: 'wage:' + x.k, n: `Wages: ${x.nm}, ${HELP[x.k].n.toLowerCase()}`, cost: HELP[x.k].wage, skip: `${x.nm} leaves the farm` });
    lotBills(st, home, out, F, 'rest');
    if (F.away) { const G = secondLot(F); lotBills(st, G, out, F, 'vet'); lotBills(st, G, out, F, 'rest'); }
    out.push({ id: 'land', n: F.owed ? `Land payment (plus $${F.owed} owed)` : 'Land payment', cost: LAND + F.owed, skip: `$${LAND + LATE} more owed (a $${LATE} late fee); what you owe comes off your farm's worth` });
    return out;
  }
  function lotBills(st, F, out, farm, part) {
    const pre = lotPre(F), nm = pre ? `${farm.farm2.nm}: ` : '', id = x => pre + x;
    if (part === 'vet') { for (const b of F.birds) if (b.sick) out.push({ id: pre + 'vet:' + b.id, n: `${nm}Vet for ${b.nm}`, cost: VET, skip: `${b.nm} may die (1 in 2)`, bird: b.id }); return; }
    // ducks are messy: a pond with ducks on it needs clean water, or it turns to mud
    // the chore hand changes the bedding and the pond water: no bills for them
    const hand = helpOf(F, 'hand');
    if (!hand) for (const H of pondHomes(F)) if (H.birds.length) out.push({ id: pre + 'bed:' + H.key, n: `${nm}Clean water, ${H.name}`, cost: POND_WATER, skip: `the ducks splash ${H.name} to mud: ${H.birds.length} duck${H.birds.length > 1 ? 's' : ''} lose a heart and may fall ill`, home: id(H.key) });
    if (!hand) for (const H of homes(F)) if (H.birds.length) out.push({ id: pre + 'bed:' + H.key, n: `${nm}Fresh bedding, coop ${H.letter}`, cost: BEDDING, skip: `${H.birds.length} bird${H.birds.length > 1 ? 's' : ''} in coop ${H.letter} lose a heart and may fall ill${st.t % 4 === 3 ? '; the cold snap may take old or young ones' : ''}`, home: id(H.key) });
    // the clean-out crew, for a coop that is dirty, has missed its yearly clean-out, or is due by the end of this Fall
    if (!helpOf(F, 'cleaner')) for (const H of homes(F)) if (H.birds.length && F.lot[H.key].ct !== st.t) {
      const c = cleanOf(F, H.key), fall = st.t % 4 === 2 && c.due;
      if (c.dirty || c.overdue || fall) out.push({ id: pre + 'crew:' + H.key, n: `${nm}Clean-out crew, coop ${H.letter}${fall || c.overdue ? ' (the yearly clean-out)' : ''}`, cost: CLEAN.fee,
        skip: fall ? `coop ${H.letter} misses its yearly clean-out and gets dirty twice as fast until it is cleaned` : `coop ${H.letter} stays ${c.word.toLowerCase()}: ${c.dirty ? 'fewer eggs, a heart lost a night and more illness' : 'it gets dirty twice as fast'}`, home: id(H.key) });
    }
  }
  function billTotal(st, F, skip) { return bills(st, F).filter(x => (skip || []).indexOf(x.id) < 0).reduce((s, x) => s + x.cost, 0); }

  // ---------- the listings at night: unsold once, a warning; unsold twice, the dealer collects the bird at his price ----------
  const heOf = b => (b.s === 'c' ? b.sx : b.s) === 'r' ? 'he' : (b.s === 'c' ? b.sx : b.s) === 'h' ? 'she' : 'it';
  function nightListings(st) {
    const T = st.px.tally;
    for (const F of st.farms) for (const b of F.birds.slice()) {
      if (!b.fs) continue;
      T.listed[kindOf(b)]++;
      const he = heOf(b);
      if (b.lw != null && b.lw <= st.t) {
        const v = dealerPrice(st, b);
        for (const c of F.birds) if (c.m === b.id) delete c.m;
        F.birds.splice(F.birds.indexOf(b), 1); F.stats.sold++; money(F, v, 'birds');
        ev(st, 'dealt', F.id, `No farm bought ${b.nm} in two seasons, so the dealer took ${he === 'he' ? 'him' : he === 'she' ? 'her' : 'it'} ($${v}).`, { quiet: F.id !== 0, warn: F.id === 0, who: [b.nm] });
      } else if (b.lw == null) {
        b.lw = st.t + 1;   // warned: unsold again by next season's night, the dealer takes the bird
        blog(b, st.t, `went unsold at market at $${b.ask}`);
        ev(st, 'unsold', F.id, `Nobody bought ${b.nm} at $${b.ask}. If ${he} doesn't sell next season, the dealer takes ${he === 'he' ? 'him' : he === 'she' ? 'her' : 'it'} for $${dealerPrice(st, b)}. Lower the price, or take ${he === 'he' ? 'him' : he === 'she' ? 'her' : 'it'} off sale.`, { quiet: F.id !== 0, warn: F.id === 0, who: [b.nm], bird: b.id });
      }
    }
  }
  // ---------- prices: what the farms sold, listed and bought this season moves next season's prices ----------
  // the town usually buys about EGG_USUAL dozen a farm a season; well under it eggs get dearer, well over it cheaper
  const EGG_USUAL = 3, EGG_LO = 0.6, EGG_HI = 2, FEED_USUAL = 15;
  function nightPrices(st) {
    const P = st.px, T = P.tally, M = st.market, nF = st.farms.length, drv = { kinds: {} };
    // eggs: the town wants DEMAND dozen a farm at full price
    const wanted = EGG_USUAL * nF, sold = M.sold || 0, r = sold / wanted;
    if (r > EGG_HI) P.eggD = Math.max(-EGG_D, P.eggD - 1); else if (r < EGG_LO) P.eggD = Math.min(EGG_D, P.eggD + 1); else P.eggD -= Math.sign(P.eggD);
    const top = Object.keys(M.byFarm || {}).map(Number).sort((x, y) => M.byFarm[y] - M.byFarm[x] || x - y)[0];
    drv.egg = { sold, wanted, top: top != null && sold && M.byFarm[top] / sold >= 0.3 ? { f: top, n: M.byFarm[top] } : null };
    // feed: how many birds the farms feed
    const birds = st.farms.reduce((n, F) => n + F.birds.filter(b => b.s !== 'c').length, 0), usual = FEED_USUAL * nF, fr = birds / usual;
    if (fr > 1.3) P.feedD = Math.min(FEED_HI, P.feedD + 1); else if (fr < 0.7) P.feedD = Math.max(FEED_LO, P.feedD - 1); else P.feedD -= Math.sign(P.feedD);
    drv.feed = { birds, usual };
    // birds of each kind: listed and bought between the farms (and from the trader)
    for (const k of ['hen', 'roo', 'chick', 'duck']) {
      const L = T.listed[k] + (T.sold ? T.sold[k] || 0 : 0), B = T.bought[k];
      let m = P.m[k];
      if (L >= 2 && B * 2 < L) m -= PX_STEP; else if (B >= 2 && B * 3 >= L * 2) m += PX_STEP; else m += m < 100 ? Math.min(PX_STEP / 2, 100 - m) : m > 100 ? -Math.min(PX_STEP / 2, m - 100) : 0;
      P.m[k] = clamp(m, PX_MIN, PX_MAX);
      drv.kinds[k] = { listed: L, bought: B };
    }
    P.drv = drv;
  }
  // after dawn: a reason for each price's move, and a line of market news when the farms moved one
  function priceNews(st) {
    const P = st.px, h = P.hist, d = P.drv; if (!d || h.length < 2) return;
    const a = h[h.length - 2], b = h[h.length - 1], why = {}, news = [];
    const mv = (k, unit) => { const x = b[k] - a[k]; return x > 0 ? `rose $${x}` : x < 0 ? `fell $${-x}` : `held at $${b[k]}${unit || ''}`; };
    const sOld = a.t % 4, sNew = b.t % 4, seas = EGG_P[sNew] - EGG_P[sOld];
    const topW = d.egg.top ? ` (${st.farms[d.egg.top.f].name} sold ${d.egg.top.n} of them)` : '';
    // the two parts of the egg price, each with its own number: the season's usual price, and supply against demand
    const dz = P.eggD < 0 ? `$${-P.eggD} under the usual` : P.eggD > 0 ? `$${P.eggD} over the usual` : 'the usual price';
    why.egg = `Eggs ${mv('egg')}: ${seas ? `${SEASONS[sNew]} eggs are usually $${Math.abs(seas)} ${seas > 0 ? 'dearer' : 'cheaper'}; ` : ''}farms sold ${d.egg.sold} dozen and the town usually buys about ${d.egg.wanted}${topW}, so eggs sell at ${dz}.`;
    why.colour = `Blue eggs ${mv('colour')}: the egg price plus $${COLOUR_P.blue}.`;
    why.duckegg = `Duck eggs ${mv('duckegg')}: the egg price plus $${COLOUR_P.duck}.`;
    why.feed = `Feed ${mv('feed', ' a bag')}: the farms feed ${d.feed.birds} grown birds (usually about ${d.feed.usual}).`;
    for (const k of ['hen', 'roo', 'chick', 'duck']) why[k] = `${PX_N[k]} ${mv(k)}: farms listed ${d.kinds[k].listed}, bought ${d.kinds[k].bought}.`;
    P.why = why;
    if (b.egg - a.egg !== seas) news.push(b.egg === a.egg
      ? `eggs held at $${b.egg} a dozen: ${SEASONS[sNew]} eggs are usually $${Math.abs(seas)} ${seas > 0 ? 'dearer' : 'cheaper'}, but farms sold ${d.egg.sold} dozen and the town usually buys about ${d.egg.wanted}${topW}, which ${seas > 0 ? 'took' : 'put'} the $${Math.abs(seas)} ${seas > 0 ? 'off again' : 'back on'}`
      : `eggs ${b.egg > a.egg ? 'up to' : 'down to'} $${b.egg} a dozen (farms sold ${d.egg.sold} dozen, the town usually buys about ${d.egg.wanted}${topW})`);
    for (const k of ['hen', 'roo', 'chick', 'duck']) if (b[k] !== a[k]) news.push(`${PX_N[k].toLowerCase()} ${b[k] > a[k] ? 'up' : 'down'} (farms listed ${d.kinds[k].listed}, bought ${d.kinds[k].bought})`);
    if (b.feed !== a.feed) news.push(`feed ${b.feed > a.feed ? 'up' : 'down'} to $${b.feed} a bag (${d.feed.birds} birds to feed)`);
    if (news.length) ev(st, 'prices', null, `Market prices: ${news.join('; ')}.`, { prices: 1 });
  }

  // ---------- the night: predators, feed, eggs, illness, hatching, growing up, the fair ----------
  function night(st) {
    const s = st.t % 4;
    for (const F of st.farms) goHome(F);       // the fair, the contracts and the morning are the home farm's
    if (isFair(st.t)) judgeFair(st);          // the fair is in the day, before the night comes down
    judgeContracts(st);                        // so are the contracts due this season
    if (!st.px) st.px = newPx();
    nightListings(st);
    nightPrices(st);
    for (const F of st.farms) eachLot(st, F, G => predators(st, G));
    for (const F of st.farms) eachLot(st, F, (G, first) => nightFarm(st, G, s, first));
    st.t++;
    if (st.t >= st.end) { finish(st); return; }
    dawn(st);
  }
  function predators(st, F) {
    const list = F.dens.map(d => Object.assign({ back: true }, d));
    if (F.next) list.push(Object.assign({ back: false }, F.next));
    // the farm dog guards tonight unless he is hungry (the feed won't stretch to everyone)
    const B = F.bill || { feed: 0 };
    F.dogOff = F.dog && feedNeed(F, st.t) > F.feed + (B.feed || 0) ? st.t : null;
    const keep = [];
    for (const x of list) {
      const P = PRED[x.type]; if (!P || P.inside) continue;
      const got = P.ground ? ground(st, F, x) : sky(st, F, x);
      if (got && !P.roams) keep.push(P.ground ? { type: x.type, edge: x.edge || 'field', lane: laneOf(x) } : { type: x.type, edge: null, lane: null });
    }
    F.dens = keep.slice(-MAX_DENS); F.next = null;
  }
  function victims(st, bs, n) { return shuffle(st, bs).sort((a, b) => (a.s === 'r') - (b.s === 'r')).slice(0, n); }
  const an = w => /^[aeiou]/i.test(w) ? 'An' : 'A';
  function scareHome(st, F, hk) { for (const b of birdsIn(F, hk)) if (has(b, 'timid')) { b.scare = st.t; } }
  // what a ground predator of this kind wants at a tile: { what } or null
  function wants(F, type, tk) {
    const X = F.lot[tk]; if (!X) return null;
    const P = PRED[type], hk = homeAt(F, tk);
    const what = X.k === 'shed' ? 'the feed shed' : X.k === 'brooder' ? 'the brooder' : X.k === 'incubator' ? 'the incubator' : hk ? (X.k === 'run' ? 'the run of ' + homeName(F, hk) : homeName(F, hk)) : '';
    const n = birdsIn(F, tk).length;
    if (type === 'snake') return (X.k === 'brooder' && n) || (X.k === 'incubator' && X.inc > 0) || (X.k === 'coop' && (n || allEggs(F) > 0)) ? { what } : null;
    if (X.k === 'coop' || X.k === 'brooder' || X.k === 'shed') {
      const any = X.k === 'shed' ? F.feed > 0 && type === 'raccoon' : X.k === 'brooder' ? n > 0 && type !== 'possum' : n > 0 || (type === 'possum' && allEggs(F) > 0);
      return any ? { what, door: true } : null;
    }
    if (X.k === 'run' && hk && P.runs && birdsIn(F, hk).some(b => b.s !== 'c')) return { what };
    if (X.k === 'pond' && P.ponds && birdsIn(F, tk).some(b => b.s !== 'c')) return { what: homeName(F, tk) };
    return null;
  }
  // what stops it at a door it wants: a lock (a weasel slips through a bent one), or, for a flimsy chicken tractor,
  // a whole fence beside it. { res: 'lock' | 'fence', at } or null
  function doorStop(F, type, tk) {
    const X = F.lot[tk], P = PRED[type];
    if (!X || type === 'snake') return null;
    if (X.tr) { if (!P.fence) return null; const f = near(tk).find(k => fenceOk(F.lot[k])); return f ? { res: 'fence', at: f } : null; }
    if ((X.k === 'coop' || X.k === 'brooder' || X.k === 'shed') && P.lock && lockOk(X) && !(P.gap && X.dm)) return { res: 'lock', at: tk };
    return null;
  }
  // does the farm dog guard this square tonight? (he sleeps in his kennel; fed; once a night)
  const dogGuards = (st, F, tk) => trained(F) && F.dogOff !== st.t && F.dogT !== st.t && dogReach(F).indexOf(tk) >= 0;
  // What tonight's ground predator would meet along this lane, without rolling anything: the first thing that stops
  // it or the first door/run it would get into. { res: 'fence'|'trap'|'lock'|'open'|'nothing', at, what, dig, guard }.
  // dig: a fence it might dig under; guard: 'dog' when the farm dog guards the square it would get into.
  function wouldMeet(F, type, edge, lane) {
    const P = PRED[type]; if (!P || !P.ground) return null;
    const steps = laneSteps(F, edge || 'field', lane), reach = trained(F) ? dogReach(F) : [], food = steps.some(z => z.look.some(tk => wants(F, type, tk)));
    for (const step of steps) {
      const T = F.lot[step.k];
      if (P.fence && fenceOk(T)) return { res: 'fence', at: step.k, dig: !!(P.dig && !T.wire) };
      if (food && reach.indexOf(step.k) >= 0) return { res: 'dog', at: step.k };
      if (T && T.k === 'trap' && T.armed) return { res: 'trap', at: step.k };
      for (const tk of step.look) {
        const w = wants(F, type, tk); if (!w || !takes(F, type, tk)) continue;
        const d = doorStop(F, type, tk);
        if (d) return { res: d.res, at: d.at, what: w.what, door: tk };
        return Object.assign({ res: 'open', at: tk, what: w.what }, reach.indexOf(tk) >= 0 ? { guard: 'dog' } : {});
      }
    }
    return { res: 'nothing', at: null };
  }
  // would it take anything there tonight? A snake eats eggs and chicks, never grown birds: in a coop with neither
  // (and no eggs under a sitting hen, none in the basket) it finds nothing, as target() has it in the night.
  function takes(F, type, tk) {
    const X = F.lot[tk];
    if (type !== 'snake' || !X || X.k !== 'coop') return true;
    const bs = birdsIn(F, tk);
    return bs.some(b => b.s === 'c') || bs.some(b => b.sit > 0) || allEggs(F) > 0;
  }
  // a defence that stopped something takes a knock: returns what broke ('fence', 'lock', 'net') or null
  function knock(F, k) {
    const T = F.lot[k], d = defence(F, k); if (!d || d.kind === 'trap') return null;
    T.dm = (T.dm || 0) + 1;
    return defence(F, k).broken ? d.kind : null;
  }
  const mendWords = (F, k) => { const d = defence(F, k); return d.broken ? ` It broke ${d.kind === 'lock' ? 'the lock' : d.kind === 'net' ? 'the netting' : 'the fence'}: repair it ($${REPAIR}).` : d.bent ? ` The latch is bent: it holds once more. Repair it ($${REPAIR}).` : ''; };
  function ground(st, F, x) {
    const P = PRED[x.type], edge = x.edge || 'field', lane = laneOf(x), nm = P.n.toLowerCase();
    let who = (x.back ? `The ${nm} came back` : `${an(P.n)} ${nm} came`) + ' ' + EDGE_FROM[edge];
    const path = [], base = { pred: x.type, back: !!x.back, edge, lane, dice: [] };
    const stopped = (res, at, txt, extra) => { F.stats.stopped++; ev(st, 'pred', F.id, `${who}. ${txt}`, Object.assign(base, { path: path.slice(), at, res }, extra || {})); return false; };
    const steps = laneSteps(F, edge, lane), food = steps.some(z => z.look.some(tk => wants(F, x.type, tk)));
    for (const step of steps) {
      const k = step.k, T = F.lot[k];
      path.push(k);
      if (P.fence && fenceOk(T)) {
        // a fox or a stray dog may dig under a plain fence (a dig guard stops it); the hole breaks the fence
        const r = P.dig && !T.wire ? d6(st) : 0;
        if (r) base.dice = base.dice.concat([r]);
        // (one line for the night: "A fox came out of the west woods, dug under the fence by the west woods (a 6) and broke it. ...")
        if (r && r >= P.dig) { T.dm = 1; who += `, dug under the fence ${placeName(F, k)} (a ${r}) and broke it`; base.dug = k; base.broke = 'fence'; }
        else { const broke = knock(F, k); return stopped('fence', k, `The fence ${placeName(F, k)} stopped it.${mendWords(F, k)}`, { broke }); }
      }
      // the farm dog: anything that comes onto the squares round his kennel gets chased off (the first a night)
      if (food && dogGuards(st, F, k)) { F.dogT = st.t; return stopped('dog', k, `It came onto ${F.dog.nm}'s patch by the kennel. ${F.dog.nm} the farm dog woke, barked and chased it off into the dark.`, { helper: F.dog.nm }); }
      if (T && T.k === 'trap' && T.armed) { T.armed = 0; F.stats.caught++; ev(st, 'pred', F.id, `${who}. It walked into the trap ${placeName(F, k)} and was caught for good. Reset the trap ($${UP.reset.p}).`, Object.assign(base, { path: path.slice(), at: k, res: 'trap' })); return false; }
      for (const tk of step.look) {
        const w = wants(F, x.type, tk); if (!w) continue;
        const hk = homeAt(F, tk); if (hk) scareHome(st, F, hk);
        const d = doorStop(F, x.type, tk);
        if (d && d.res === 'lock') {
          for (const b of birdsIn(F, tk)) blog(b, st.t, `heard ${an(P.n).toLowerCase()} ${nm} rattle the lock`);
          const broke = knock(F, tk);
          return stopped('lock', tk, `It tried the door of ${w.what}, but the lock held.${mendWords(F, tk)}`, { broke });
        }
        if (d && d.res === 'fence') { const broke = knock(F, d.at); return stopped('fence', d.at, `It went for ${w.what}, but the fence ${placeName(F, d.at)} kept it off the flimsy pen.${mendWords(F, d.at)}`, { broke, door: tk }); }
        // it would get in: the farm dog (near his kennel), then the night watch, chase it off
        if (dogGuards(st, F, tk)) { F.dogT = st.t; return stopped('dog', tk, `It made for ${w.what}. ${F.dog.nm} the farm dog woke, barked and chased it off into the dark.`, { helper: F.dog.nm }); }
        const NW = (F.help || []).find(h => HELP[h.k] && HELP[h.k].when === 'night');
        if (NW && F.watchT !== st.t) { F.watchT = st.t; F.stats.stopped++; ev(st, 'pred', F.id, HELP[NW.k].work(st, F, NW, who, w.what).txt, Object.assign(base, { path: path.slice(), at: tk, res: 'watch', helper: NW.nm })); return false; }
        const slip = P.gap && F.lot[tk].lock && F.lot[tk].dm && lockOk(F.lot[tk]);
        const hit = target(st, F, x.type, tk); if (!hit) continue;
        if (hit.saved) for (const b of hit.saved) blog(b, st.t, `survived ${an(P.n).toLowerCase()} ${nm}`);
        ev(st, 'pred', F.id, `${who}.${slip ? ' It slipped through the bent latch.' : ''} ${hit.txt}`, Object.assign(base, { path: path.slice(), at: tk, res: 'ate', kills: hit.kills || 0, eggs: hit.eggs || 0, bags: hit.bags || 0, who: hit.who || [], roo: hit.roo || null, dice: base.dice.concat(hit.dice || []), warn: F.id === 0 && hit.kills > 0 }));
        return true;
      }
    }
    ev(st, 'pred', F.id, `${who}, found nothing to eat and went on its way.`, Object.assign(base, { path: path.slice(), at: null, res: 'nothing' }));
    return false;
  }
  // eggs taken (eaten, or sold to eat): plain brown, white and cream first, then the fertile eggs worth least for
  // hatching, and the premium colours last
  function takeEggs(F, n) {
    const a = Math.min(n, F.eggs.p); F.eggs.p -= a;
    let k = n - a;
    const c = F.eggs.c || (F.eggs.c = {});
    const plain = col => { const e = Math.min(k, c[col] || 0); c[col] = (c[col] || 0) - e; if (!c[col]) delete c[col]; k -= e; };
    plain('white'); plain('cream');
    for (const x of F.eggs.f.slice().sort(cheapFirst)) { if (k <= 0) break; const e = Math.min(k, x.n); x.n -= e; k -= e; }
    for (const col of Object.keys(c).sort((p, q) => (COLOUR_P[p] || 0) - (COLOUR_P[q] || 0))) if (k > 0) plain(col);
    dropEmpty(F);
    return n - k;
  }
  function target(st, F, type, k) {
    const T = F.lot[k]; if (!T) return null;
    const P = PRED[type], how = 'taken by ' + P.who;
    const eat = (list, n, at) => { const v = victims(st, list, n); v.forEach(b => killBird(st, F, b, how, at)); return v; };
    if (type === 'snake') {
      if (T.k === 'brooder' && birdsIn(F, k).length) { const v = eat(birdsIn(F, k), 2, k); return { txt: `It ate ${andList(markAll(v))} in the brooder.`, kills: v.length, who: markAll(v) }; }
      if (T.k === 'incubator' && T.inc > 0) { const e = Math.min(3, T.inc); T.inc -= e; T.clutch = loseFrom(T.clutch || [], e); return { txt: `It swallowed ${e} eggs from the incubator.`, eggs: e }; }
      if (T.k === 'coop') {
        const all = birdsIn(F, k).filter(b => b.s === 'c'), ch = all.filter(b => !guardOf(F, b)), safe = all.filter(b => guardOf(F, b));
        if (ch.length) { const v = eat(ch, 2, k); return { txt: `It ate ${andList(markAll(v))}, chicks in ${homeName(F, k)}.`, kills: v.length, who: markAll(v) }; }
        // a Motherly hen puffs up over her chicks and drives it off them
        const mums = []; for (const c of safe) { const m = guardOf(F, c); if (mums.indexOf(m) < 0) mums.push(m); }
        for (const m of mums) blog(m, st.t, 'drove a snake off her chicks');
        const drove = mums.length ? `It went for ${andList(markAll(safe))}, but ${andList(markAll(mums))} puffed up and drove it off ${mums.length > 1 ? 'their' : 'her'} chicks.` : '';
        const sitter = birdsIn(F, k).find(b => b.sit > 0);
        if (sitter) { const e = Math.min(3, sitter.sit); sitter.sit -= e; sitter.clutch = loseFrom(sitter.clutch || [], e); blog(sitter, st.t, `lost ${e} eggs to a snake`); return { txt: `${drove ? drove + ' ' : ''}It ate ${e} of the eggs under ${sitter.nm}${drove ? ' instead' : ''}.`, eggs: e, guarded: mums.length }; }
        if (allEggs(F) > 0) { const e0 = takeNest(F, k, 4), e = e0 + takeEggs(F, 4 - e0); return { txt: `${drove ? drove + ' ' : ''}It ate ${e} eggs from ${homeName(F, k)}${drove ? ' instead' : ''}.`, eggs: e, guarded: mums.length }; }
        if (drove) return { txt: drove, kills: 0, guarded: mums.length };
      }
      return null;
    }
    // a weasel is deadly to chicks: up to 3 of them first, wherever they are (a mother hen can't stop it)
    if (type === 'weasel' && (T.k === 'coop' || T.k === 'brooder')) {
      const ch = birdsIn(F, k).filter(b => b.s === 'c');
      if (ch.length) { const v = eat(ch, 3, k); return { txt: `It got into ${T.k === 'brooder' ? 'the brooder' : homeName(F, k)} and killed ${andList(markAll(v))}, ${v.length > 1 ? 'chicks' : 'a chick'}.`, kills: v.length, who: markAll(v) }; }
      if (T.k === 'brooder') return null;
    }
    if (T.k === 'coop' || T.k === 'brooder' || T.k === 'shed') {
      const any = T.k === 'shed' ? F.feed > 0 && type === 'raccoon' : T.k === 'brooder' ? birdsIn(F, k).length > 0 && type !== 'possum' : birdsIn(F, k).length > 0 || (type === 'possum' && allEggs(F) > 0);
      if (!any) return null;
      if (T.k === 'shed') { F.feed--; return { txt: `It got into the ${T.lock ? 'broken-locked' : 'open'} feed shed and dragged off a bag of feed.`, bags: 1 }; }
      if (T.k === 'brooder') { const v = eat(birdsIn(F, k), 3, k); return { txt: `It got into the brooder: ${andList(markAll(v))} lost.`, kills: v.length, who: markAll(v) }; }
    }
    const homeK = homeAt(F, k);
    if (!homeK || (T.k === 'run' && !P.runs)) return null;
    if (T.k === 'pond' && !P.ponds) return null;   // only foxes go in after ducks
    const H = homeOf(F, homeK), grown = H.birds.filter(b => b.s !== 'c');
    if (!grown.length && type !== 'possum') return null;
    if (type === 'possum') {
      const e0 = takeNest(F, homeK, 6), e = e0 + takeEggs(F, 6 - e0), r = d6(st);
      let v = []; if (r === 6 && grown.length) v = eat(grown, 1, k);
      if (!e && !v.length) return null;
      return { txt: `It crept into ${H.name}: ${e} eggs eaten${v.length ? ` and ${v[0].nm} was taken` : ''}.`, eggs: e, kills: v.length, who: markAll(v), dice: [r] };
    }
    let n, dice = [];
    if (type === 'fox') { const r = d6(st); dice = [r]; n = FOX_TAKES[r - 1]; } else n = type === 'weasel' || type === 'stray' ? 1 : 2;
    let roo = null;
    if (H.rooster && n > 0 && type !== 'stray') {   // a rooster won't stand off a big dog (a pond has no rooster: a drake doesn't stand up to a fox)
      roo = H.birds.filter(b => b.s === 'r' && b.a >= 2).sort((p, q) => has(q, 'guard') - has(p, 'guard'))[0];
      n = Math.max(0, n - (has(roo, 'guard') ? 2 : 1));     // a trained guard stands off 2, a plain rooster 1
    }
    const v = eat(grown.filter(b => b !== roo || n >= grown.length), n, k);
    const where = H.pond ? H.name : T.k === 'run' ? `the run of ${H.name}` : `${H.tractor ? 'the flimsy pen of' : 'open'} ${H.name}`;
    const saved = grown.filter(b => v.indexOf(b) < 0);
    if (roo) blog(roo, st.t, `fought off ${an(P.n).toLowerCase()} ${P.n.toLowerCase()}`);
    const txt = roo ? `${roo.nm} the ${has(roo, 'guard') ? 'guard rooster' : 'rooster'} fought it off${v.length ? `, but it took ${andList(markAll(v))} from ${where}.` : ` at ${where}. Nobody lost.`}` : `It raided ${where} and took ${andList(markAll(v))}.`;
    return { txt, kills: v.length, who: markAll(v), dice, saved, roo: roo ? roo.nm : null };
  }
  function sky(st, F, x) {
    const P = PRED[x.type];
    const runs = [];
    for (const H of homes(F)) if (H.birds.some(b => b.s !== 'c')) for (const r of H.runs) runs.push({ r, H });
    const who = x.back ? `The ${P.n.toLowerCase()} came back` : `${an(P.n)} ${P.n.toLowerCase()} circled`;
    const base = { pred: x.type, back: !!x.back, sky: true };
    if (!runs.length) { ev(st, 'pred', F.id, `${who} but found no birds out in a run.`, Object.assign(base, { at: null, res: 'nothing' })); return false; }
    const pick = runs[Math.floor(rnd(st) * runs.length)];
    scareHome(st, F, pick.H.key);
    if (netOk(F.lot[pick.r])) { F.stats.stopped++; const broke = knock(F, pick.r); ev(st, 'pred', F.id, `${who} and dived at the run of ${pick.H.name}, but the netting kept it off. It tore the netting: repair it ($${REPAIR}).`, Object.assign(base, { at: pick.r, res: 'net', broke })); return false; }
    const v = victims(st, pick.H.birds.filter(b => b.s !== 'c'), 1); v.forEach(b => killBird(st, F, b, 'taken by ' + P.who, pick.r));
    ev(st, 'pred', F.id, `${who} and dived at the ${F.lot[pick.r].net ? 'torn netting of the' : 'open'} run of ${pick.H.name}: ${v.length ? v[0].nm + ' was taken' : 'it missed'}.`, Object.assign(base, { at: pick.r, res: 'ate', kills: v.length, who: markAll(v), warn: F.id === 0 }));
    return v.length > 0;
  }

  // ---------- the inside predators: rats; and the farm's cat and dog ----------
  function ratsNight(st, F) {
    const lockedFeed = tilesOf(F, 'shed').some(k => lockOk(F.lot[k]));
    let ateFeed = false;
    // the cat works the coops with the most rats first
    let cat = F.cat ? RATS.cat : 0;
    const keys = coops(F).slice();
    for (const k of keys) {
      const T = F.lot[k], n0 = T.rats || 0, bs = birdsIn(F, k);
      let n = n0, moved = 0;
      if (bs.length && ratsDrawn(F, k)) { if (n < RATS.max) { n++; moved = 1; } }
      else if (n && (!bs.length || cleanOf(F, k).clean)) n--;
      T.rats = n;
      if (!n0 && !n) { delete T.rats; continue; }
      if (moved && F.id === 0 && !n0) ev(st, 'rats', F.id, `A rat moved into ${homeName(F, k)}: ${cleanOf(F, k).dirty ? 'it is dirty' : 'eggs were left in its nest boxes'}.`, { warn: true, at: k });
    }
    keys.sort((a, b) => (F.lot[b].rats || 0) - (F.lot[a].rats || 0) || byKey(a, b));
    for (const k of keys) {
      const T = F.lot[k]; if (!T.rats) continue;
      const caught = [];
      if (T.rtrap && T.rats) { T.rats--; caught.push('the rat traps caught one'); }
      if (cat && T.rats) { const c = Math.min(cat, T.rats); cat -= c; T.rats -= c; ev(st, 'pred', F.id, `${F.cat.nm} the barn cat caught ${c > 1 ? c + ' rats' : 'a rat'} in ${homeName(F, k)}.`, { pred: 'rat', inside: true, at: k, res: 'cat', helper: F.cat.nm, n: c, quiet: F.id !== 0 }); }
      if (caught.length && F.id === 0) ev(st, 'pred', F.id, `In ${homeName(F, k)}, ${caught.join(' and ')}.`, { pred: 'rat', inside: true, at: k, res: 'trap', quiet: false });
      const n = T.rats; if (!n) { delete T.rats; continue; }
      // the rest raid: eggs left in the nest boxes (taken in nestLeft), feed, a chick
      const parts = [], eggs = nestRaiders(st, F, k, nestN(F, k));
      if (eggs) parts.push(`${eggs} egg${eggs > 1 ? 's' : ''} from the nest boxes`);
      if (n >= RATS.bag && !ateFeed && F.feed > 0) { if (lockedFeed) parts.push('nothing from the locked feed shed'); else { F.feed--; ateFeed = true; parts.push('a bag of feed'); } }
      let who = [];
      if (n >= RATS.chick) { const ch = birdsIn(F, k).filter(b => b.s === 'c' && !guardOf(F, b)); if (ch.length) { const v = victims(st, ch, 1); v.forEach(b => killBird(st, F, b, 'taken by rats', k)); who = markAll(v); parts.push(andList(who)); } }
      ev(st, 'pred', F.id, `Rats in ${homeName(F, k)} (${n})${parts.length ? ': they took ' + andList(parts) : ''}. Clean it out${T.rtrap ? '' : ', set rat traps'}${F.cat ? '' : ' or get a barn cat'}.`, { pred: 'rat', inside: true, at: k, res: parts.length ? 'ate' : 'nothing', n, eggs, kills: who.length, who, bags: ateFeed && !lockedFeed && parts.indexOf('a bag of feed') >= 0 ? 1 : 0, warn: F.id === 0 && (who.length > 0 || ateFeed), quiet: F.id !== 0 });
    }
  }
  function animalsNight(st, F, hungry) {
    if (F.cat && hungry) {
      const ch = F.birds.filter(b => b.s === 'c' && !isDuck(b) && F.lot[b.h] && F.lot[b.h].k !== 'brooder');
      if (ch.length && d6(st) <= 2) {
        const b = pickR(st, ch), at = b.h;
        killBird(st, F, b, `caught by ${F.cat.nm} the barn cat, who was hungry`, at);
        ev(st, 'cat', F.id, `${F.cat.nm} the barn cat was hungry and caught ${b.nm}, a chick. Keep the feed up.`, { warn: F.id === 0, quiet: F.id !== 0, who: [b.nm], at, kills: 1 });
      }
    }
    if (F.dog && !trained(F) && kennelOf(F)) {
      const reach = dogReach(F);
      const near = F.birds.filter(b => b.s !== 'c' && !isDuck(b) && reach.some(k => homeAt(F, k) === b.h));
      const pool = near.length ? near : F.birds.filter(b => b.s !== 'c' && !isDuck(b));
      if (pool.length) {
        const b = pickR(st, pool); b.c = Math.max(0, b.c - 1); blog(b, st.t, `was chased round the yard by ${F.dog.nm} the pup`);
        ev(st, 'dog', F.id, `${F.dog.nm} the pup chased the flock round ${homeName(F, b.h)}, and ${b.nm} lost a heart. Training stops the chasing: ${ANIMALS.dog.train - (F.dog.tr || 0)} lesson${ANIMALS.dog.train - (F.dog.tr || 0) > 1 ? 's' : ''} to go, a visit each.`, { warn: F.id === 0, quiet: F.id !== 0, who: [b.nm], at: b.h });
      }
    }
  }
  // the bills name the second farm's homes 'L1:<key>' (see bills): this lot's keys from a list of them
  const lotPre = F => F.at === 1 ? 'L1:' : '';
  const ofLot = (F, list) => (list || []).filter(k => (String(k).indexOf('L1:') === 0) === (F.at === 1)).map(k => String(k).replace('L1:', ''));
  function nightFarm(st, F, s, first) {
    const B = F.bill || { feed: 0, bedSkip: [], vetPaid: [], landPaid: true };
    if (first === undefined) first = true;
    const winter = s === 3, bedSkip = ofLot(F, B.bedSkip);
    if (F.yr == null) F.yr = yearOf(st.t);
    // the clean-out crew paid with the bills comes before the night
    for (const k of ofLot(F, B.crew)) if (F.lot[k]) { cleanOut(st, F, k, CLEAN.crew); ev(st, 'clean', F.id, `The clean-out crew swept, scrubbed and re-bedded coop ${homeLetter(F, k)}: ${cleanOf(F, k).word} (${CLEAN.crew} of 5).`, { quiet: F.id !== 0, at: k, how: 'crew' }); }
    // feed: bags from storage (and any bought from the neighbour) feed everyone; short means named birds starve
    const need = lotFeed(F, st.t), have = F.feed + (B.feed || 0), used = Math.min(need, have), short = need - used;
    F.feed = Math.max(0, F.feed - Math.max(0, used - (B.feed || 0)));
    B.feed = Math.max(0, (B.feed || 0) - used);   // the neighbour's bags left over feed the other farm
    const hungry = short > 0;
    if (hungry) {
      const v = hungerVictims(F, short);
      v.forEach(b => killBird(st, F, b, 'starved', b.h));
      ev(st, 'hunger', F.id, `${F.name} ran out of feed, ${short} bag${short > 1 ? 's' : ''} short. ${v.length ? andList(markAll(v)) + ' starved' : 'Nobody starved'}, and the rest laid half.`, { warn: F.id === 0, short, kills: v.length, who: markAll(v) });
    }
    // dawn jobs (the farm kid spends the evening with the two birds who have the fewest hearts)
    helpersWork(st, F, 'dawn');
    // the barn cat and the farm dog: a hungry cat may catch a chick; an untrained pup chases the flock
    animalsNight(st, F, hungry);
    // rats move into coops that draw them, the traps and the cat catch some, and the rest raid
    ratsNight(st, F);
    // eggs nobody collected from the nest boxes are lost; last season's eggs spoil; then the hens lay into the nest boxes
    nestLeft(st, F);
    if (first) {   // the basket is the farm's: its eggs spoil once a night
      const old = eggTotal(F);
      if (old) ev(st, 'spoil', F.id, `${old} unsold eggs went bad.`, { warn: F.id === 0 && old >= 12, quiet: F.id !== 0 || old < 12, n: old });
      F.eggs = { p: 0, f: [], c: {} };
    }
    const laid = {};
    let total = 0, best = null, bestN = 0;
    for (const H of allHomes(F)) {
      let e = 0;
      const roo = sireOf(F, H.key);   // a coop with a grown rooster lays fertile eggs: he is their father, the hen who laid them their mother
      for (const b of H.birds) {
        let x = eggsOf(b, s, H.crowded, hungry, st.t, mothering(F, b), (H.pond ? 1 : layClean(cleanOf(F, H.key))) * wornLay(F, H)); if (x && F.grain && !isDuck(b)) x += GRAIN;   // heritage grain from the mill
        b.eg += x; e += x; if (x > bestN) { best = b; bestN = x; }
        if (x) (F.nest[H.key] = F.nest[H.key] || []).push(Object.assign({ id: b.id, nm: b.nm, b: b.b, n: x }, roo ? { f: eggBatch(F, b, roo, H.key, x) } : {}));   // duck eggs go in the basket as eggs.c.duck
      }
      if (!e) continue;
      laid[H.key] = e; total += e;
    }
    F.stats.eggs += total;
    ev(st, 'lay', F.id, `${F.name}'s hens laid ${total} eggs${best ? `; ${best.nm} laid the most (${bestN})` : ''}.`, { quiet: F.id !== 0, eggs: total, laid, top: best ? best.nm : '', topN: bestN });
    // dawn jobs once the hens have laid (the egg collector); a bot farm collects its own, at its style's rate
    helpersWork(st, F, 'dawn', 'lay');
    if (F.bot && nestN(F)) collectAll(F, nestKeys(F), COLLECT.bot[F.style] || COLLECT.all);
    // the vet, illness, the cold
    for (const b of F.birds.slice()) if (b.sick) {
      if (B.vetPaid.indexOf(b.id) >= 0) { b.sick = 0; blog(b, st.t, 'pulled through, thanks to the vet'); continue; }
      const r = d6(st);
      if (r <= 3) { killBird(st, F, b, 'died of illness', b.h); ev(st, 'ill', F.id, `${b.nm} died of ${b.s === 'r' ? 'his' : 'her'} illness. There was no money for the vet.`, { warn: F.id === 0, who: [b.nm], dice: [r] }); }
      else { b.sick = 0; b.c = Math.max(0, b.c - 1); blog(b, st.t, `got over an illness on ${b.s === 'r' ? 'his' : 'her'} own`); }
    }
    for (const H of allHomes(F)) {
      const bare = bedSkip.indexOf(H.key) >= 0, flock = H.pond ? 'ducks' : 'hens';
      if (H.pond) { if (bare && H.birds.length) F.lot[H.key].mud = 1; else delete F.lot[H.key].mud; }   // skipped clean water: mud
      const roos = squabblers(H.birds);   // two grown roosters squabble, unless one of them is a trained guard
      const gentle = H.birds.find(b => has(b, 'gentle') && b.s === 'r' && b.a >= 1);   // a Gentle rooster keeps a bossy hen in line
      const boss = !gentle && H.birds.find(b => has(b, 'bossy') && b.c < 4 && b.s !== 'c');
      const cln = H.pond ? null : cleanOf(F, H.key), comfort = cln && cln.clean ? CLEAN.comfort : COMFORT;   // a clean coop: birds settle a heart higher
      for (const b of H.birds) {
        if (H.crowded || hungry || bare || (cln && cln.dirty)) b.c = Math.max(0, b.c - 1);
        else if (b.c < comfort && !(b.s === 'r' && roos.length > 1)) b.c++;
        if (b.c > comfort && st.t - b.pt >= 2) b.c--;
        if (boss && b !== boss && b.s === 'h' && !H.pet && !BREED[b.b].calm) b.c = Math.max(0, b.c - 1);   // an Orpington shrugs it off
      }
      if (roos.length > 1) for (const b of roos) b.c = Math.max(0, b.c - 1);
      if (boss && !H.pet && H.birds.some(b => b !== boss && b.s === 'h')) { blog(boss, st.t, 'bossed the other hens about'); ev(st, 'boss', F.id, `${boss.nm} bossed the ${flock} of ${H.name} about: they lost a heart. Time with ${boss.s === 'r' ? 'him (4 hearts makes him' : 'her (4 hearts makes her'} content) or an old pet hen keeps the peace.`, { at: H.key, who: [boss.nm], quiet: F.id !== 0 }); }
      if (roos.length > 1) ev(st, 'squabble', F.id, H.pond ? `${andList(markAll(roos))} squabbled at ${H.name}: two drakes on one pond never settle. Sell one.` : `${andList(markAll(roos))} squabbled in coop ${H.letter}: two roosters in one coop never settle. Move one, sell one, or raise a guard at chick school (he keeps the peace).`, { at: H.key, who: markAll(roos), quiet: F.id !== 0 });
      // the cold snap takes old and young birds in a coop with no bedding; a Motherly hen keeps her chicks warm
      if (winter && bare) for (const b of H.birds.slice()) if (((b.s === 'c' && !guardOf(F, b)) || b.a >= OLD) && d6(st) === 1) { killBird(st, F, b, 'died in the cold snap', H.key); ev(st, 'cold', F.id, `The cold snap took ${b.nm} ${H.pond ? 'at' : 'in'} ${H.name}, which had no ${H.pond ? 'clean water' : 'fresh bedding'}.`, { warn: F.id === 0, who: [b.nm], at: H.key }); }
      if (H.over >= 3) {
        const v = victims(st, H.birds.filter(b => b.s !== 'c' && F.birds.indexOf(b) >= 0), 1); v.forEach(b => killBird(st, F, b, 'lost in the crush', H.key));
        if (v.length) ev(st, 'crowd', F.id, `${cap(H.name)} is badly crowded (${H.units} birds, room for ${H.room}): ${v[0].nm} was lost in the crush.`, { warn: F.id === 0, at: H.key, kills: 1, who: [v[0].nm] });
      } else if (H.crowded && F.id === 0) ev(st, 'crowd', F.id, `${cap(H.name)} is crowded (${H.units} birds, room for ${H.room}): its ${flock} laid half and lost a heart.`, { warn: true, at: H.key, kills: 0 });
      // falling ill: neglect makes it likely
      const live = H.birds.filter(b => F.birds.indexOf(b) >= 0 && !b.sick && b.s !== 'c' && !b.vx);   // vaccinated birds never fall ill
      if (live.length) { const r = d6(st), r2 = d6(st); if ((H.crowded || bare) ? r <= 2 : cln && cln.dirty ? r <= 1 : cln && cln.clean ? (r === 1 && r2 === 1) : (r === 1 && r2 <= 2)) { const b = pickR(st, live); b.sick = 1; blog(b, st.t, 'fell ill'); ev(st, 'sick', F.id, `${b.nm} ${H.pond ? 'at' : 'in'} ${H.name} is off ${b.s === 'r' ? 'his feed. He needs' : 'her feed. She needs'} the vet (a bill at the end of next season).`, { warn: F.id === 0, at: H.key, who: [b.nm], quiet: F.id !== 0 }); } }
      // a run-down farm's disease spreads in a coop below Clean that has a sick bird (one more a night)
      if (F.plague && cln && !cln.clean && H.birds.some(b => b.sick && F.birds.indexOf(b) >= 0)) { const well = live.filter(b => !b.sick); if (well.length) { const b = pickR(st, well); b.sick = 1; blog(b, st.t, 'caught the disease'); ev(st, 'sick', F.id, `${b.nm} caught the disease in ${H.name}: it spreads in a coop that isn't Clean.`, { warn: F.id === 0, at: H.key, who: [b.nm], quiet: F.id !== 0 }); } }
      // escape artists in runs without netting
      if (!H.netted && H.runs.length) for (const b of H.birds) if (b.s !== 'c' && bolts(b) && F.birds.indexOf(b) >= 0 && d6(st) === 1) {   // chicks stay close
        const spots = Object.keys(F.lot).filter(k => F.lot[k].k === 'garden' || F.lot[k].k === 'shed');
        const where = spots.length ? (F.lot[spots[0]].k === 'garden' ? 'in the garden' : 'behind the feed shed') : 'by the road';
        b.c = Math.max(0, b.c - 1); blog(b, st.t, `escaped and was found ${where}`);
        if (F.id === 0) ev(st, 'escape', F.id, `${b.nm} got out of the run again and was found ${where} at dawn, very pleased with ${b.s === 'r' ? 'himself' : 'herself'} and a bit frightened.`, { at: H.key, who: [b.nm] });
      }
      // the night's dirt (a perfect clean-out's sparkle keeps it off for one night)
      if (!H.pond && H.birds.length) {
        const T = F.lot[H.key], was = cleanOf(F, H.key);
        T.cl = Math.max(0, Math.round((was.lvl - dirtOf(st, F, H, bare)) * 2) / 2); delete T.sh;
        if (!was.dirty && cleanOf(F, H.key).dirty && F.id === 0) ev(st, 'dirty', F.id, `Coop ${H.letter} is dirty now (${T.cl} of 5): fewer eggs, a heart lost a night and more illness until it is cleaned out. Tap the coop.`, { warn: true, at: H.key });
      }
    }
    for (const bk of tilesOf(F, 'brooder')) for (const b of birdsIn(F, bk)) b.c = hungry ? Math.max(0, b.c - 1) : Math.min(COMFORT, b.c + 1);
    // hatching: incubators and broody hens. Chicks take their looks and a quirk from their mother and father.
    for (const ik of tilesOf(F, 'incubator')) {
      const T = F.lot[ik]; if (!T.inc) continue;
      // duck eggs take DUCK_HATCH nights: tonight they warm a night more and stay in
      const all = T.clutch || [], wait = all.filter(x => isDuck({ b: x.damB }) && (x.w || 0) < DUCK_HATCH - 1).map(x => Object.assign({}, x, { w: (x.w || 0) + 1 }));
      const ready = all.filter(x => !(isDuck({ b: x.damB }) && (x.w || 0) < DUCK_HATCH - 1)), waitN = wait.reduce((n, x) => n + x.n, 0);
      const tried = Math.max(0, T.inc - waitN);
      T.inc = waitN; T.clutch = wait;
      if (!tried) { ev(st, 'hatch', F.id, `${waitN} duck eggs are warming in the incubator: duck eggs take ${DUCK_HATCH} nights. They hatch tomorrow night.`, { at: ik, n: 0, quiet: F.id !== 0 }); continue; }
      const good = hatchRolls(st, ready, tried), ok = good.length;
      const born = [], took = {}, wing = {};
      // a broody hen with an empty nest adopts incubator chicks first (up to SIT_MAX each, as her coop has room)
      const fosters = F.birds.filter(b => b.br && !b.sit && b.s === 'h' && !b.sick);
      for (const egg of good) {
        const hen = !isDuck({ b: egg.damB }) && fosters.find(h => (took[h.id] || []).length < SIT_MAX && (H => H && H.room - H.exact >= PLACE.chick)(homeOf(F, h.h)));
        if (hen) { const c = chickOf(st, F, egg, hen.h, hen); underWing(c, hen); c.nb = 1; (took[hen.id] = took[hen.id] || []).push(c); born.push(c); continue; }
        const bk = tilesOf(F, 'brooder').find(k => birdsIn(F, k).length < BROOD_MAX);
        if (bk) { const c = chickOf(st, F, egg, bk, null); c.nb = 1; born.push(c); continue; }
        // no room in a brooder: a Motherly hen with room takes them under her wing, rather than lose them to a neighbour
        const mum = !isDuck({ b: egg.damB }) && F.birds.find(h => !h.br && !motherWhy(F, h, 1));
        if (!mum) break;
        const c = chickOf(st, F, egg, mum.h, mum); underWing(c, mum); c.nb = 1; (wing[mum.id] = wing[mum.id] || []).push(c); born.push(c);
      }
      F.stats.hatched += born.length;
      const adopt = fosters.filter(h => took[h.id]).map(h => { blog(h, st.t, `adopted ${andList(markAll(took[h.id]))} from the incubator`); return `${h.nm} adopted ${andList(markAll(took[h.id]))} into coop ${homeLetter(F, h.h)}`; })
        .concat(F.birds.filter(h => wing[h.id]).map(h => { blog(h, st.t, `took ${andList(markAll(wing[h.id]))} under her wing from the incubator`); return `With no room in a brooder, ${h.nm} took ${andList(markAll(wing[h.id]))} under her wing in coop ${homeLetter(F, h.h)}`; }));
      ev(st, 'hatch', F.id, `${ok} of ${tried} eggs in the incubator hatched${born.length ? ': ' + whoHatched(born) : ''}.${waitN ? ` ${waitN} duck eggs stay in a night more.` : ''}${adopt.length ? ' ' + adopt.join('; ') + '.' : ''}${born.length < ok ? ` No room for ${ok - born.length}: they went to a neighbour.` : ''}`, { at: ik, n: born.length, quiet: F.id !== 0, warn: F.id === 0 && born.length < ok, who: born.map(c => c.nm) });
    }
    for (const b of F.birds.slice()) if (b.br) {
      if (b.sit > 0) {
        const good = hatchRolls(st, b.clutch || [], b.sit, BREED[b.b].mother ? 2 : 3), ok = good.length;   // a good mother hatches on a 2+
        const born = good.map(egg => { const c = chickOf(st, F, egg, b.h, b); underWing(c, b); c.nb = 1; return c; });
        const layers = []; for (const x of b.clutch || []) if (x.dam !== b.id && layers.indexOf(x.damNm) < 0) layers.push(x.damNm);
        F.stats.hatched += ok;
        blog(b, st.t, ok ? `hatched ${andList(markAll(born))}` : `sat on ${b.sit} eggs; none hatched`);
        ev(st, 'hatch', F.id, `${b.nm} hatched ${ok} of ${b.sit} eggs in coop ${homeLetter(F, b.h)}${ok ? ': ' + whoHatched(born) : ''}.${layers.length ? ` ${andList(layers)} laid them; ${b.nm} raises them as her own.` : ' She looks after them herself.'}`, { at: b.h, n: ok, quiet: F.id !== 0, who: born.map(c => c.nm) });
      }
      b.br = 0; b.sit = 0; delete b.clutch;
    }
    // chore jobs (the chore hand resets any trap that was sprung, ready for tomorrow night)
    helpersWork(st, F, 'chores');
    // the end of Fall: a coop with birds that has not had this year's clean-out is overdue
    if (s === 2) for (const H of homes(F)) if (H.birds.length && cleanOf(F, H.key).due && !F.lot[H.key].od) {
      F.lot[H.key].od = 1;
      ev(st, 'overdue', F.id, `Coop ${H.letter} missed its yearly clean-out (due by the end of Fall). It gets dirty twice as fast until it is cleaned out.`, { warn: F.id === 0, quiet: F.id !== 0, at: H.key });
    }
    // old pets: a long life ends quietly
    for (const b of F.birds.slice()) if (b.pet && b.a >= OLD + 4 && d6(st) === 1) {
      killBird(st, F, b, 'died of old age', b.h);
      ev(st, 'old', F.id, `${b.nm} died of old age ${isPond(F, b.h) ? 'at' : 'in'} ${homeName(F, b.h)}, after ${b.eg} eggs and ${b.a} seasons. The flock is quiet today.`, { who: [b.nm], at: b.h, quiet: F.id !== 0 });
    }
    // growing up
    for (const b of F.birds) { if (b.nb) { delete b.nb; continue; } b.a++; if (b.miss && st.t - b.mt > 1) { delete b.miss; delete b.mt; } }  // hatched tonight: a chick all next season
    const grads = [], gone = [], moved = [];
    for (const b of F.birds.slice()) if (b.s === 'c' && b.a >= 1) {
      b.s = b.sx || (rnd(st) < 0.5 ? 'r' : 'h'); if (b.m) b.fm = b.m; delete b.m; delete b.sx;   // sexed at school (or a Sex-link by colour): as sexed
      mcAdd(F, 'grown');
      const duck = isDuck(b);
      blog(b, st.t, duck ? (b.s === 'r' ? 'grew up into a drake' : 'grew up into a young duck') : b.s === 'r' ? 'grew up into a cockerel' : 'grew up into a pullet');
      if (F.lot[b.h] && F.lot[b.h].k === 'brooder') {
        // chicks move to the coop with the most room; ducklings to a pond with room, or a neighbour takes them
        const hs = (duck ? pondHomes(F).filter(H => H.free > 0) : homes(F).filter(H => !H.pen)).sort((x, y) => (y.room - y.exact) - (x.room - x.exact) || byKey(x.key, y.key));
        if (hs.length) { b.h = hs[0].key; grads.push(b); } else { F.birds.splice(F.birds.indexOf(b), 1); if (duck) gone.push(b.nm); }
      } else if (homeAt(F, b.h) && !isPond(F, b.h)) {
        // raised in a coop (by a hen): stays if there is room, else moves to the coop with the most room
        const H = homeOf(F, b.h);
        if (H.crowded) { const to = homes(F).filter(x => x.key !== H.key && !x.pen && x.free >= 1).sort((x, y) => y.free - x.free || byKey(x.key, y.key))[0]; if (to) { b.h = to.key; delete b.fm; blog(b, st.t, `moved to coop ${to.letter}: no room left in coop ${H.letter}`); moved.push(b.nm + ' to coop ' + to.letter); } }
      }
    }
    if (moved.length) ev(st, 'grow', F.id, `Grown up, with no room left in the coop where ${moved.length > 1 ? 'they were' : 'it was'} raised: ${andList(moved)}.`, { quiet: F.id !== 0 });
    if (gone.length) ev(st, 'grow', F.id, `${andList(gone)} grew up with no room at a pond, and went to a neighbour's.`, { warn: F.id === 0, quiet: F.id !== 0 });
    const newly = F.birds.filter(b => b.a === 1 && b.s !== 'c');
    if (newly.length) {
      const r = newly.filter(b => b.s === 'r' && !isDuck(b)), dr = newly.filter(b => b.s === 'r' && isDuck(b));
      ev(st, 'grow', F.id, `${andList(markAll(newly))} grew up${r.length ? ` (${andList(markAll(r))} ${r.length > 1 ? 'are cockerels' : 'is a cockerel'})` : ''}${dr.length ? ` (${andList(markAll(dr))} ${dr.length > 1 ? 'are drakes' : 'is a drake'})` : ''}.${grads.length ? ` They moved out of the brooder into the ${grads.some(isDuck) ? (grads.every(isDuck) ? 'pond' : 'coops and the pond') : 'coops'}.` : ''}`, { quiet: F.id !== 0 });
    }
    // a young bird settles once the hen who raised her has gone, moved away, or a season after she is grown
    for (const b of F.birds) if (b.fm && (b.a > 2 || !F.birds.some(h => h.id === b.fm && h.h === b.h))) delete b.fm;
    // hens that stop laying: a choice for the farmer
    for (const b of F.birds) if (b.s === 'h' && b.a === OLD) {
      blog(b, st.t, 'stopped laying');
      ev(st, 'retire', F.id, `${b.nm} ${isDuck(b) ? 'the duck ' : ''}has stopped laying, after ${b.eg} eggs. Keep her as a pet (she eats, but calms the flock), sell her, or process her?`, { quiet: F.id !== 0, who: [b.nm], bird: b.id, warn: F.id === 0 });
    }
    // worn-out ground left empty a night grows back
    if (F.bare && F.bare.length) { const back = F.bare.filter(k => !F.lot[k]); if (back.length) { F.bare = F.bare.filter(k => F.lot[k]); ev(st, 'regrow', F.id, `Grass grew back on ${back.length} bare square${back.length > 1 ? 's' : ''} left empty.`, { quiet: F.id !== 0 }); } }
    // broody hens (Spring and Summer)
    if (s <= 1 && st.t + 1 < st.end) for (const H of homes(F)) {
      const hens = H.birds.filter(b => b.s === 'h' && b.a >= 2 && b.a < OLD && !b.sick);
      if (hens.length < 2 || hens.some(b => b.br)) continue;
      const born = hens.filter(b => has(b, 'broody') || BREED[b.b].broody);
      if (d6(st) < (born.length ? 3 : 5)) continue;
      const b = born.length ? born[0] : pickR(st, hens);
      if (F.noh) { ev(st, 'shoo', F.id, `${b.nm} wanted to sit on eggs. You are not hatching, so she was lifted off the nest and goes on laying.`, { quiet: true, who: [b.nm] }); continue; }
      b.br = 1; b.sit = 0;
      blog(b, st.t, 'went broody');
      ev(st, 'broody', F.id, `${b.nm} in coop ${H.letter} has gone broody. Give her fertile eggs to hatch (up to ${SIT_MAX}). If her nest is empty when the incubator hatches tonight, she adopts up to ${SIT_MAX} of its chicks instead. Not hatching? Lift her off the nest and she lays tonight.`, { at: H.key, quiet: F.id !== 0, bird: b.id, who: [b.nm] });
    }
  }
  // one die for each egg (3 or more hatches); returns the eggs that hatched, each with its own mother and father
  function hatchRolls(st, clutch, n, need) {
    const eggs = []; for (const x of clutch) for (let i = 0; i < x.n; i++) eggs.push(x);
    const out = []; for (let i = 0; i < n; i++) if (d6(st) >= (need || 3) && eggs[i]) out.push(eggs[i]);
    return out;
  }
  // "Peep and Bean (Sex-link chicks of Clover and Rusty)"
  function whoHatched(born) {
    const groups = [];
    for (const c of born) { const k = c.b + '|' + c.fam.mo + '|' + c.fam.fa; let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, c, names: [] }); g.names.push(c.nm); }
    return groups.map(g => `${andList(g.names)} (${BREED[g.c.b].n} ${isDuck(g.c) ? (g.names.length > 1 ? 'ducklings' : 'duckling') : g.names.length > 1 ? 'chicks' : 'chick'} of ${g.c.fam.mo} and ${g.c.fam.fa})`).join('; ');
  }
  // a chick from this egg: its breed from both parents' breeds, looks from both, a quirk from one of them, good show
  // stock from ribbon winners. A broody hen who hatched another hen's egg is its foster mother.
  function chickOf(st, F, egg, at, nest) {
    const mo = F.birds.find(b => b.id === egg.dam) || null, fa = F.birds.find(b => b.id === egg.sire) || null;
    const breed = crossOf(egg.damB, egg.sireB);
    const lk = { col: rnd(st) < 0.5 ? (mo || fa || { lk: { col: 0 } }).lk.col : (fa || mo || { lk: { col: 0 } }).lk.col, comb: fa ? fa.lk.comb : Math.floor(rnd(st) * 3), mark: mo ? mo.lk.mark : Math.floor(rnd(st) * 3) };
    if (rnd(st) < 0.15) lk.col = Math.floor(rnd(st) * 4);
    const pool = [].concat(mo ? mo.q : [], fa ? fa.q : []).filter(x => TAUGHT.indexOf(x) < 0);   // lessons are taught, not born
    const q = [pool.length ? pickR(st, pool) : pickR(st, QUIRK_KEYS)];
    if (rnd(st) < 0.25) { const q2 = pickR(st, QUIRK_KEYS); if (q2 !== q[0]) q.push(q2); }
    const blue = p => p && p.rb.some(r => r[0] === 0);
    const gs = Math.min(2, Math.max(mo ? mo.gs : 0, fa ? fa.gs : 0) + (blue(mo) || blue(fa) ? 1 : 0));
    const g = egg.g || ['', '', '', ''];
    const fam = { mo: egg.damNm || '', fa: egg.sireNm || '', mb: egg.damB, fb: egg.sireB, mm: g[0], mf: g[1], fm: g[2], ff: g[3] };
    if (nest && nest.id !== egg.dam) fam.fo = nest.nm;
    if (mo) mo.kids = (mo.kids || 0) + 1;
    if (fa) fa.kids = (fa.kids || 0) + 1;
    if (nest && nest !== mo) nest.raised = (nest.raised || 0) + 1;
    const from = `hatched here ${egg.ck === 'trader' ? "from the travelling trader's eggs" : `to ${fam.mo} and ${fam.fa}`}${fam.fo ? ', raised by ' + fam.fo : ''}`;
    const c = newBird(st, F, { b: breed, s: 'c', a: 0, h: at, c: 2, q, lk, gs, fam, from });
    if (BREED[breed].sexlink) { c.sx = rnd(st) < 0.5 ? 'r' : 'h'; blog(c, st.t, c.sx === 'h' ? 'hatched red: a Sex-link pullet' : 'hatched pale: a Sex-link cockerel'); }
    const mc = F.mc || (F.mc = {}); (mc.bred = mc.bred || {})[breed] = 1;   // for the milestones
    if (mo && mo.fam && mo.fam.mo) mc.gen2 = 1;   // a hen hatched here hatches chicks of her own
    return c;
  }

  // ---------- the county fair (every Summer night) ----------
  function bestFor(F, cls) { return F.birds.filter(b => fairClass(b) === cls && !b.sick).sort((a, b) => showScore(b) - showScore(a) || a.id - b.id)[0] || null; }
  function entriesOf(F) {
    const out = {};
    for (const id of F.entries) { const b = F.birds.find(x => x.id === id); const c = b && fairClass(b); if (c && !out[c]) out[c] = b; }
    for (const c in CLASSES) if (!out[c]) { const b = bestFor(F, c); if (b) out[c] = b; }
    return out;
  }
  // a bot's go at each fair game, by its style (an old save in mid-Summer has none yet: they play at the judging)
  function botFairGames(st, F) {
    const p = FAIRG_BOT[F.style] || FAIRG_BOT.grower;
    F.fg = F.fg || {};
    FAIRG_KEYS.forEach((g, i) => {
      if (F.fg[g] != null) return;
      // a hash of the seed, the season, the farm and the game, so the game's own dice are untouched
      let h = (st.seed | 0) ^ Math.imul(st.t + 11, 0x9e3779b1) ^ Math.imul(F.id + 7, 0x85ebca6b) ^ Math.imul(i + 3, 0xc2b2ae35);
      h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); h ^= h >>> 16;
      const r = (h >>> 0) / 4294967296; F.fg[g] = r < p[0] ? 0 : r < p[0] + p[1] ? 1 : 2;
    });
  }
  // a farm's points from the game for a class: [points, skipped]
  function fairGameFor(F, c) {
    const g = FAIRG_KEYS.find(k => FAIR_GAMES[k].cls === c), v = g && F.fg ? F.fg[g] : null;
    return { g, pts: v > 0 ? Math.min(FAIRG_MAX, v) : 0, skip: v === -1 };
  }
  function judgeFair(st) {
    const res = { t: st.t, classes: [] }, winners = [];
    const ent = st.farms.map(F => entriesOf(F));
    for (const F of st.farms) if (F.bot) botFairGames(st, F);
    for (const c in CLASSES) {
      const rows = [];
      st.farms.forEach((F, i) => { const b = ent[i][c]; if (b) { const r = d6(st), m = fairGameFor(F, c); rows.push({ f: F.id, id: b.id, nm: b.nm, b: b.b, s: b.s, a: b.a, c: b.c, gs: b.gs, q: b.q.slice(), lk: b.lk, show: showScore(b), roll: r, eff: ringRoll(b, r), mini: m.pts, mg: m.g, skip: m.skip, score: ringScore(b, r) + m.pts }); } });
      rows.sort((a, b) => b.score - a.score || b.show - a.show || a.f - b.f);
      rows.forEach((r, i) => {
        const F = st.farms[r.f], b = F.birds.find(x => x.id === r.id);
        if (i < PRIZE.length && (i < rows.length - 1 || i === 0)) {
          r.place = i; money(F, PRIZE[i], 'prizes'); F.ribbons.push({ c, place: i, t: st.t, nm: r.nm, b: r.b, s: r.s, id: r.id });
          b.rb.push([i, c, st.t]); blog(b, st.t, `${i === 0 ? 'won 1st' : 'took 2nd'} (${CLASSES[c].n.toLowerCase()}) at the county fair`);
          if (F.lot[b.h] && F.lot[b.h].k === 'coop') F.lot[b.h].rb = (F.lot[b.h].rb || 0) + 1;
        } else blog(b, st.t, 'showed at the county fair');
      });
      if (rows[0]) winners.push(rows[0]);
      res.classes.push({ c, rows });
    }
    winners.sort((a, b) => b.score - a.score || b.show - a.show || a.f - b.f);
    if (winners[0]) {
      const w = winners[0], F = st.farms[w.f], b = F.birds.find(x => x.id === w.id);
      money(F, BIS, 'prizes'); F.ribbons.push({ c: 'bis', place: 0, t: st.t, nm: w.nm, b: w.b, s: w.s, id: w.id });
      b.rb.push([0, 'bis', st.t]); blog(b, st.t, 'was named Best in Show');
      res.bis = { f: w.f, nm: w.nm, id: w.id };
    }
    st.fairs.push(res);
    for (const F of st.farms) { F.entries = []; F.fg = {}; for (const b of F.birds) if (b.gk) { delete b.gk; } }   // the grooming and the games are used up
    const mine = st.farms[0].ribbons.filter(r => r.t === st.t);
    ev(st, 'fair', null, `The county fair! ${st.farms[0].name} took home ${mine.length} ribbon${mine.length === 1 ? '' : 's'}.`, { big: true, fair: st.fairs.length - 1 });
  }


  // ---------- contracts: a board each Spring ----------
  // Every farm sees the same board: 3 contracts (4 with 4 farms), each with plain requirements measured from the farm,
  // a deadline season, a prize and a smaller fee for meeting the minimum. A farm signs up for at most SIGN_MAX a year
  // (free); at the deadline, before the night, the signed farm with the most points among those that meet every
  // minimum wins the prize (a tie splits it), every other signed farm that met it gets the fee. Points: each
  // requirement's count (up to its cap) times its weight, or a flat bonus for an "at most" one (none lost). Year 1's
  // board has no Summer deadline. hid: a rival can't see it (hearts) until the judging.
  const SIGN_MAX = 2;
  const CONTRACTS = {
    school: { n: 'School trip', i: '🚌', due: 1, prize: 22, fee: 6, req: [
      { k: 'happy', s: 'happy birds', n: 'grown birds with 4+ hearts', i: '❤️', need: 3, per: 1, cap: 8, hid: 1 },
      { k: 'ducks', s: 'duck', n: 'grown ducks to feed', i: '🦆', need: 1, per: 2, cap: 3 },
      { k: 'lost', s: 'none lost', n: 'birds lost since Spring', i: '🪦', max: 0, pts: 3 }] },
    zoo: { n: 'Petting zoo', i: '🐣', due: 1, prize: 16, fee: 5, req: [
      { k: 'young', s: 'chicks or young', n: 'chicks and young birds (under 2 seasons)', i: '🐤', need: 4, per: 1, cap: 10 },
      { k: 'tame', s: 'tame young', n: 'chicks and young birds with 3+ hearts', i: '❤️', need: 2, per: 1, cap: 6, hid: 1 }] },
    wedding: { n: 'Wedding photos', i: '💐', due: 1, prize: 16, fee: 5, req: [
      { k: 'white', s: 'white birds', n: 'white birds, chicks too: Leghorns and Pekin ducks', i: '🤍', need: 3, per: 1, cap: 10 },
      { k: 'untidy', s: 'tidy lot', n: 'broken defences and dirty coops', i: '🧹', max: 0, pts: 3 }] },
    maze: { n: 'Corn maze', i: '🌽', due: 2, prize: 24, fee: 6, req: [
      { k: 'strip', s: 'back strip', n: 'the back strip bought', i: '🌾', need: 1, per: 2, cap: 1 },
      { k: 'open', s: 'empty strip squares', n: 'empty squares in the back strip', i: '🌱', need: 6, per: 1, cap: 12 }] },
    movie: { n: 'Movie filming', i: '🎬', due: 2, prize: 20, fee: 5, req: [
      { k: 'show', s: 'show birds', n: 'grown Silkies, Orpingtons, show stock or ribbon winners', i: '⭐', need: 3, per: 2, cap: 5 },
      { k: 'calm', s: 'calm rooster', n: 'grown roosters with 4+ hearts', i: '🐓', need: 1, per: 3, cap: 1, hid: 1 },
      { k: 'notclean', s: 'every coop Clean', n: 'coops with birds below Clean (4 of 5)', i: '🧹', max: 0, pts: 3 }] },
    diner: { n: 'Restaurant', i: '🍳', due: 2, prize: 18, fee: 5, req: [
      { k: 'fancy', s: 'colour/duck dozens', n: 'dozens of colour or duck eggs sold at the premium since Spring', i: '🥚', need: 2, per: 2, cap: 12 }] },
    stand: { n: 'Market stand', i: '🧺', due: 3, prize: 18, fee: 5, req: [
      { k: 'seasons', s: 'seasons selling', n: 'seasons this year with eggs sold', i: '📅', need: 4, per: 2, cap: 4 },
      { k: 'dozens', s: 'dozens', n: 'dozens of eggs sold this year', i: '🥚', need: 15, per: 1, cap: 40 }] },
    survey: { n: 'Wildlife survey', i: '🦉', due: 3, prize: 20, fee: 5, req: [
      { k: 'stopped', s: 'predators stopped', n: 'predators stopped since Spring (fences, traps, locks, netting, the dog, the watch)', i: '🛡️', need: 2, per: 2, cap: 6 },
      { k: 'lost', s: 'none lost', n: 'birds lost since Spring', i: '🪦', max: 0, pts: 3 }] }
  };
  const CTR_KEYS = Object.keys(CONTRACTS);
  const dirtyN = F => coops(F).filter(k => birdsIn(F, k).length && cleanOf(F, k).dirty).length;
  const brokenN = F => Object.keys(F.lot).filter(k => { const d = defence(F, k); return d && d.dm && d.kind !== 'trap'; }).length;
  const grownOf = F => F.birds.filter(b => b.s !== 'c');
  const yearSales = (st, F) => { const y0 = st.t - st.t % 4, out = []; for (let t = y0; t <= st.t; t++) out.push((F.es && F.es[t]) || 0); return out; };
  const MEASURE = {
    happy: (st, F) => grownOf(F).filter(b => b.c >= 4).length,
    ducks: (st, F) => grownOf(F).filter(isDuck).length,
    lost: (st, F, B) => B ? Math.max(0, F.stats.lost - B.lost) : 0,
    young: (st, F) => F.birds.filter(b => b.a < 2).length,
    tame: (st, F) => F.birds.filter(b => b.a < 2 && b.c >= 3).length,
    white: (st, F) => F.birds.filter(b => b.b === 'leghorn' || b.b === 'duck').length,
    untidy: (st, F) => brokenN(F) + dirtyN(F),
    strip: (st, F) => F.strip ? 1 : 0,
    open: (st, F) => { let n = 0; if (F.strip) for (let r = H0; r < F.H; r++) for (let c = 0; c < W; c++) if (!F.lot[key(r, c)]) n++; return n; },
    show: (st, F) => grownOf(F).filter(b => !isDuck(b) && (BREED[b.b].show >= 3 || b.gs || (b.rb && b.rb.length))).length,
    calm: (st, F) => F.birds.filter(b => b.s === 'r' && !isDuck(b) && b.a >= 2 && b.c >= 4).length,
    notclean: (st, F) => coops(F).filter(k => birdsIn(F, k).length && cleanOf(F, k).lvl < CLEAN.clean).length,
    stopped: (st, F, B) => B ? Math.max(0, F.stats.stopped - (B.stop || 0)) + Math.max(0, F.stats.caught - (B.caught == null ? F.stats.caught : B.caught)) : 0,   // a board from before traps counted: none
    fancy: (st, F, B) => Math.max(0, (F.cx || 0) - (B ? B.cx : 0)),
    seasons: (st, F) => yearSales(st, F).filter(n => n > 0).length,
    dozens: (st, F) => yearSales(st, F).reduce((a, b) => a + b, 0)
  };
  // a farm's score on a contract: each requirement's value, its points, met or not
  function ctrScore(st, F, c) {
    const C = CONTRACTS[c.k], B = c.base && c.base[F.id], vals = [], parts = [], Hm = homeLot(F);   // the home farm's
    let pts = 0, met = true;
    for (const r of C.req) {
      const v = MEASURE[r.k](st, Hm, B), ok = r.max != null ? v <= r.max : v >= r.need, p = r.max != null ? (ok ? r.pts : 0) : Math.min(v, r.cap) * r.per;
      vals.push(v); parts.push({ k: r.k, v, pts: p, ok }); pts += p; if (!ok) met = false;
    }
    return { vals, parts, pts, met };
  }
  // what the viewer can see of a farm's score: a rival's hidden values (hearts) are null; pts is the seen part
  function ctrSeen(st, viewer, F, c) {
    const sc = ctrScore(st, F, c);
    if (viewer === F.id) return sc;
    let hid = false;
    CONTRACTS[c.k].req.forEach((r, i) => { if (r.hid) { hid = true; sc.vals[i] = null; sc.parts[i] = { k: r.k, v: null, pts: null, ok: null }; } });
    if (hid) { sc.pts = sc.parts.reduce((a, p) => a + (p.pts || 0), 0); sc.met = sc.parts.some(p => p.ok === false) ? false : null; sc.hid = true; }
    return sc;
  }
  // the board's own dice: a hash of the seed and the year, so the game's dice are untouched
  function hrand(st, a, b) {
    let h = (st.seed | 0) ^ Math.imul(a + 13, 0x9e3779b1) ^ Math.imul(b + 5, 0x85ebca6b) ^ 0x27d4eb2f;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function postBoard(st) {
    const y = yearOf(st.t), t0 = st.t - st.t % 4;
    if (st.ctr && st.ctr.y === y) return;
    const last = st.ctr ? st.ctr.cs.map(c => c.k) : [];
    if (st.ctr) { st.ctrPast = (st.ctrPast || []).concat(st.ctr.cs).slice(-12); }
    const fit = CTR_KEYS.filter(k => t0 + CONTRACTS[k].due < st.end && (y > 1 || CONTRACTS[k].due >= 2));
    const n = Math.min(fit.length, st.farms.length >= 4 ? 4 : 3);
    const fresh = fit.filter(k => last.indexOf(k) < 0), pool = fresh.length >= n ? fresh : fit;
    // shuffled, then one for each deadline season first, so the year's deadlines spread out; then the rest
    const mixed = pool.map((k, i) => ({ k, r: hrand(st, y, i) })).sort((a, b) => a.r - b.r).map(x => x.k), pick = [];
    for (const k of mixed) if (pick.length < n && !pick.some(p => CONTRACTS[p].due === CONTRACTS[k].due)) pick.push(k);
    for (const k of mixed) if (pick.length < n && pick.indexOf(k) < 0) pick.push(k);
    const order = pick
      .sort((a, b) => CONTRACTS[a].due - CONTRACTS[b].due || CTR_KEYS.indexOf(a) - CTR_KEYS.indexOf(b));
    if (!order.length) { st.ctr = null; return; }
    const base = {}; for (const F of st.farms) base[F.id] = { lost: F.stats.lost, cx: F.cx || 0, stop: F.stats.stopped, caught: F.stats.caught };
    st.ctr = { y, t: st.t, cs: order.map(k => ({ k, due: t0 + CONTRACTS[k].due, sign: [], base: JSON.parse(JSON.stringify(base)), res: null })) };
  }
  const ctrOf = (st, k) => st.ctr && st.ctr.cs.find(c => c.k === k);
  const signedN = (st, F) => st.ctr ? st.ctr.cs.filter(c => c.sign.indexOf(F.id) >= 0).length : 0;
  // what a signed farm still lacks, in a few words ("2 more show birds", "a dirty coop")
  function ctrShort(st, F, c) {
    const sc = ctrScore(st, F, c), C = CONTRACTS[c.k], out = [];
    C.req.forEach((r, i) => { if (sc.parts[i].ok) return; const v = sc.vals[i]; out.push(r.max == null ? `${r.need - v} ${r.need - v === 1 ? r.s.replace(/s$/, '').replace(/ squares$/, ' square').replace(/^(season|predator)s /, '$1 ').replace(/^chicks or young$/, 'chick or young bird') : r.s}` : r.k === 'lost' ? `${v} lost` : r.k === 'notclean' ? `${v} coop${v > 1 ? 's' : ''} to clean` : `${v} to tidy`); });
    return out;
  }
  function judgeContracts(st) {
    const B = st.ctr; if (!B) return;
    for (const c of B.cs) if (c.due === st.t && !c.res) {
      const C = CONTRACTS[c.k];
      const rows = c.sign.map(f => { const sc = ctrScore(st, st.farms[f], c); return { f, vals: sc.vals, pts: sc.pts, met: sc.met, pay: 0 }; });
      rows.sort((a, b) => b.met - a.met || b.pts - a.pts || a.f - b.f);
      const met = rows.filter(r => r.met), best = met.length ? met[0].pts : null, win = met.filter(r => r.pts === best).map(r => r.f);
      for (const r of rows) { r.pay = win.indexOf(r.f) >= 0 ? Math.floor(C.prize / win.length) : r.met ? C.fee : 0; if (r.pay) money(st.farms[r.f], r.pay, 'contracts'); }
      for (const f of win) { const G = st.farms[f]; mcAdd(G, 'cw'); const m = G.mc; (m.ck = m.ck || {})[c.k] = 1; }
      c.res = { rows, win };
      const nm = f => st.farms[f].name, chips = r => C.req.map((q, i) => `${q.i}${r.vals[i]}`).join(' ');
      const txt = !rows.length ? `${C.i} ${C.n}: nobody signed up.`
        : !win.length ? `${C.i} ${C.n}: nobody met it. ${rows.map(r => `${nm(r.f)} ${r.pts} pts (${chips(r)})`).join('; ')}.`
        : `${C.i} ${C.n}: ${win.map(nm).join(' and ')} won $${rows[0].pay} with ${best} pts (${chips(rows[0])}).${rows.length > 1 ? ' ' + rows.slice(win.length).map(r => `${nm(r.f)} ${r.pts} pts${r.pay ? `, $${r.pay} fee` : ', short'}`).join('; ') + '.' : ''}`;
      ev(st, 'contract', null, txt, { ck: c.k, due: c.due });
    }
  }

  // ---------- Eternal mode: trimming what grows every year ----------
  // each Spring: graves past GRAVE_KEEP (the oldest go, counted in F.gone), names used past NAMES_KEEP, egg sales by
  // season older than last year, and fairs older than FAIR_FULL years keep only who placed (no looks, quirks or dice)
  function trimYears(st) {
    const y0 = st.t - 4;
    for (const F of st.farms) for (const G of [F, F.away].filter(Boolean)) {
      const g = G.graves || [];
      if (g.length > GRAVE_KEEP) { G.gone = (G.gone || 0) + g.length - GRAVE_KEEP; G.graves = g.slice(-GRAVE_KEEP); }
    }
    for (const F of st.farms) {
      if (F.used && F.used.length > NAMES_KEEP) F.used = F.used.slice(-NAMES_KEEP);
      if (F.es) for (const k of Object.keys(F.es)) if (+k < y0) delete F.es[k];
      // the ribbon list keeps the last RIBBONS_KEEP; the older ones are counted (the story adds them back)
      if (F.ribbons && F.ribbons.length > RIBBONS_KEEP) {
        const old = F.ribbons.slice(0, F.ribbons.length - RIBBONS_KEEP), mc = F.mc || (F.mc = {});
        mc.rbOld = (mc.rbOld || 0) + old.length; mc.bisOld = (mc.bisOld || 0) + old.filter(r => r.c === 'bis').length;
        F.ribbons = F.ribbons.slice(-RIBBONS_KEEP);
      }
    }
    if (st.fairs && st.fairs.length > FAIRS_KEEP) st.fairs = st.fairs.slice(-FAIRS_KEEP);
    const cut = st.t - 4 * FAIR_FULL;
    for (const fr of st.fairs || []) if (fr.t < cut && !fr.short) {
      fr.short = 1;
      for (const cl of fr.classes) cl.rows = cl.rows.filter(r => r.place != null).map(r => ({ f: r.f, id: r.id, nm: r.nm, b: r.b, s: r.s, show: r.show, score: r.score, place: r.place }));
    }
  }

  // ---------- run-down farms for sale (Eternal, from year 2) ----------
  const pickLot = G => { const o = {}; for (const k of LOT_KEYS) if (G[k] !== undefined) o[k] = G[k]; return o; };
  // a run-down farm with trouble k: a coop, runs, a small flock, and the trouble set out on the lot to see
  function makeDeal(st, k, nm) {
    if (!TROUBLES[k]) k = TROUBLE_KEYS[0];
    nm = nm || FARM2_NAMES[Math.floor(rnd(st) * FARM2_NAMES.length)];
    const y = yearOf(st.t), G = { id: 0, name: nm, H: H0, strip: false, lot: {}, birds: [], nest: {}, dens: [], next: null, graves: [], used: [] };
    const C = key(2, 2), runs = k === 'crowd' ? [key(2, 3), key(3, 2)] : [key(2, 3), key(3, 2), key(2, 1)];
    const T = G.lot[C] = { k: 'coop', lock: 0, L: 'A', rb: 0, cl: CLEAN.start, cy: y };
    for (const r of runs) G.lot[r] = { k: 'run', own: C, net: 0 };
    const breeds = shuffle(st, ['red', 'barred', 'leghorn', 'eeg', 'orpington', 'silkie']).slice(0, 2);
    const n = k === 'crowd' ? 9 : 5 + Math.floor(rnd(st) * 2);
    for (let i = 0; i < n; i++) newBird(st, G, { b: breeds[i % 2], s: 'h', a: 2 + Math.floor(rnd(st) * 7), h: C, c: 1, from: `came with ${nm}` });
    if (rnd(st) < 0.6) newBird(st, G, { b: breeds[0], s: 'r', a: 4, h: C, c: 1, from: `came with ${nm}` });
    const empty = () => { const out = []; for (let r = 0; r < H0; r++) for (let c = 0; c < W; c++) if (!G.lot[key(r, c)]) out.push(key(r, c)); return shuffle(st, out); };
    if (k === 'open') { T.lock = 1; T.dm = LOCK_HP; G.dens = [{ type: 'fox', edge: 'woods', lane: 2 }]; }
    else if (k === 'water') G.wet = [C, runs[0]].concat(empty().slice(0, 4)).sort(byKey);
    else if (k === 'sick') { G.birds.filter(b => b.s === 'h').slice(0, 3).forEach(b => { b.sick = 1; blog(b, st.t, 'fell ill'); }); T.cl = 1; G.plague = 1; }
    else if (k === 'rats') { T.rats = RATS.max; T.cl = 1.5; }
    else if (k === 'crowd') T.cl = 2.5;
    else if (k === 'worn') G.bare = [C].concat(runs, empty().slice(0, 3)).sort(byKey);
    const w = lotWorth(G, st);
    const p = Math.max(20, Math.round((w.birds + w.land + FARM2_LAND.run + 5) / 5) * 5);
    return { k, nm, p, lot: Object.assign(pickLot(G), { used: G.used }) };
  }
  function postDeals(st) {
    const y = yearOf(st.t);
    if (y < 2 || (st.deals && st.deals.y === y)) return;
    const taken = st.farms.map(F => F.name).concat(st.farms.map(F => F.farm2 ? F.farm2.nm : ''));
    const order = (list, a) => list.map((x, i) => ({ x, r: hrand(st, y + a, i) })).sort((p, q) => p.r - q.r).map(o => o.x);
    const ks = order(TROUBLE_KEYS, 40).slice(0, 2), names = order(FARM2_NAMES.filter(n => taken.indexOf(n) < 0), 80);
    st.deals = { y, list: ks.map((k, i) => makeDeal(st, k, names[i])) };
  }
  // how far the second farm's trouble is fixed: have of need, in a few words
  function fixProgress(st, F) {
    const f = F && F.farm2, G = secondLot(F); if (!f || !G) return null;
    let have = 0, need = 1, txt = '';
    const cs = coops(G);
    if (f.k === 'open') {
      const rs = tilesOf(G, 'run'), okC = cs.filter(k => G.lot[k].lock && !G.lot[k].dm).length, okR = rs.filter(k => netOk(G.lot[k])).length;
      const fen = Math.min(FARM2_FENCES, tilesOf(G, 'fence').filter(k => !G.lot[k].dm).length + tilesOf(G, 'trap').length);
      need = cs.length + rs.length + FARM2_FENCES; have = okC + okR + fen;
      txt = `🔒 ${okC}/${cs.length} locks · 🕸️ ${okR}/${rs.length} nets · 🚧 ${fen}/${FARM2_FENCES} fences`;
    } else if (f.k === 'water') { const n = (G.wet || []).length; need = Math.max(n, f.n0 || n); have = need - n; txt = `${n} wet square${n === 1 ? '' : 's'} to drain ($${DRAIN_P} each)`; }
    else if (f.k === 'sick') {
      const n = G.birds.filter(b => b.sick).length, nc = cs.filter(k => birdsIn(G, k).length && !cleanOf(G, k).clean).length;
      need = 2; have = (n ? 0 : 1) + (nc ? 0 : 1); txt = `🤒 ${n} sick · 🧹 ${nc} coop${nc === 1 ? '' : 's'} to get Clean`;
    } else if (f.k === 'rats') { const n = cs.reduce((s, k) => s + (G.lot[k].rats || 0), 0); need = Math.max(n, f.n0 || n); have = need - n; txt = `🐀 ${n} rat${n === 1 ? '' : 's'} left`; }
    else if (f.k === 'crowd') { const n = homes(G).reduce((s, H) => s + H.over, 0); need = Math.max(n, f.n0 || n, 1); have = need - n; txt = `${n} bird${n === 1 ? '' : 's'} too many: build runs or haul some home`; }
    else if (f.k === 'worn') { const n = (G.bare || []).length; need = Math.max(n, f.n0 || n); have = need - n; txt = `${n} bare square${n === 1 ? '' : 's'} to reseed ($${SEED_P} each)`; }
    return { k: f.k, have, need, txt, done: have >= need };
  }
  // fixed: a proper farm now
  function fixCheck(st, F) {
    const f = F.farm2; if (!f || f.fixed != null) return;
    const p = fixProgress(st, F); if (!p || !p.done) return;
    f.fixed = st.t;
    const real = F.at ? F : F.away; delete real.plague;
    const mc = F.mc || (F.mc = {}); mc.fx = (mc.fx || 0) + 1; (mc.fk = mc.fk || {})[f.k] = 1;
    ev(st, 'fixed', F.id, `${TROUBLES[f.k].i} ${f.nm} is fixed: a proper farm now. Its land is worth $${FARM2_LAND.fixed}, up from $${FARM2_LAND.run}.`, { big: F.id === 0, quiet: F.id !== 0, trouble: f.k });
  }

  // ---------- milestones ----------
  // g: the group; goal: the number to reach; m(st, F, X): the value now (X: the farm's birds, graves and ribbons, both
  // farms). Earned ones are kept in F.ms (key: the season). Counters that nothing else keeps are in F.mc.
  const mcOf = (F, k) => (F.mc && F.mc[k]) || 0;
  const keysOf = o => Object.keys(o || {}).length;
  const MS_GROUPS = { eggs: '🥚 Eggs', flock: '🐔 The flock', chicks: '🐣 Chicks', fair: '🎀 The fair', contracts: '📋 Contracts', safe: '🛡️ Safe and sound', farm: '🏡 The farm', farms: '🏚️ Run-down farms' };
  const CROSSES = ['sexlink', 'redsilkie', 'barredsilkie', 'olive', 'mix'];
  const MILESTONES = {
    eggs100: { g: 'eggs', i: '🥚', n: '100 eggs laid', goal: 100, m: (st, F) => F.stats.eggs },
    eggs1k: { g: 'eggs', i: '🥚', n: '1,000 eggs laid', goal: 1000, m: (st, F) => F.stats.eggs },
    eggs5k: { g: 'eggs', i: '🥚', n: '5,000 eggs laid', goal: 5000, m: (st, F) => F.stats.eggs },
    dz50: { g: 'eggs', i: '🧺', n: '50 dozen sold', goal: 50, m: (st, F) => mcOf(F, 'dz') },
    dz300: { g: 'eggs', i: '🧺', n: '300 dozen sold', goal: 300, m: (st, F) => mcOf(F, 'dz') },
    colour: { g: 'eggs', i: '💙', n: 'Colour eggs sold', goal: 1, m: (st, F) => mcOf(F, 'col') },
    rainbow: { g: 'eggs', i: '🌈', n: 'A rainbow dozen', goal: 1, m: (st, F) => mcOf(F, 'rbw') },
    hatchdz: { g: 'eggs', i: '🐣', n: 'Hatching eggs sold', goal: 1, m: (st, F) => mcOf(F, 'hd') },
    layer100: { g: 'eggs', i: '🏅', n: 'A hen lays 100 eggs', goal: 100, m: (st, F, X) => X.top('eg') },
    flock20: { g: 'flock', i: '🐔', n: '20 birds at once', goal: 20, m: (st, F, X) => X.birds.length },
    flock40: { g: 'flock', i: '🐔', n: '40 birds at once', goal: 40, m: (st, F, X) => X.birds.length },
    breeds4: { g: 'flock', i: '🎨', n: '4 breeds at once', goal: 4, m: (st, F, X) => new Set(X.birds.map(b => b.b)).size },
    breeds7: { g: 'flock', i: '🎨', n: 'All 7 pure breeds', goal: 7, m: (st, F, X) => new Set(X.birds.filter(b => PURE.indexOf(b.b) >= 0).map(b => b.b)).size },
    duck: { g: 'flock', i: '🦆', n: 'A duck on the farm', goal: 1, m: (st, F, X) => X.birds.some(isDuck) ? 1 : 0 },
    hearts5: { g: 'flock', i: '❤️', n: 'A bird with 5 hearts', goal: 1, m: (st, F, X) => X.birds.some(b => b.c >= HEARTS) ? 1 : 0 },
    hearts5x5: { g: 'flock', i: '💞', n: '5 birds with 5 hearts', goal: 5, m: (st, F, X) => X.birds.filter(b => b.c >= HEARTS).length },
    old: { g: 'flock', i: '🎂', n: 'A bird 5 years old', goal: 20, m: (st, F, X) => X.top('a') },
    pet: { g: 'flock', i: '🧓', n: 'A pet hen', goal: 1, m: (st, F) => mcOf(F, 'pet') },
    hatch10: { g: 'chicks', i: '🐣', n: '10 chicks hatched', goal: 10, m: (st, F) => F.stats.hatched },
    hatch100: { g: 'chicks', i: '🐣', n: '100 chicks hatched', goal: 100, m: (st, F) => F.stats.hatched },
    raised20: { g: 'chicks', i: '🐤', n: '20 chicks raised', goal: 20, m: (st, F) => mcOf(F, 'grown') },
    sexlink: { g: 'chicks', i: '🧬', n: 'A Sex-link hatched', goal: 1, m: (st, F) => F.mc && F.mc.bred && F.mc.bred.sexlink ? 1 : 0 },
    crosses: { g: 'chicks', i: '🧬', n: '3 kinds of cross', goal: 3, m: (st, F) => F.mc && F.mc.bred ? CROSSES.filter(k => F.mc.bred[k]).length : 0 },
    gen2: { g: 'chicks', i: '🌳', n: 'Three generations', goal: 1, m: (st, F) => mcOf(F, 'gen2') },
    school: { g: 'chicks', i: '🎓', n: '10 chick-school lessons', goal: 10, m: (st, F) => mcOf(F, 'les') },
    ribbon: { g: 'fair', i: '🎀', n: 'First ribbon', goal: 1, m: (st, F) => F.ribbons.filter(r => r.c !== 'bis').length },
    blue: { g: 'fair', i: '🥇', n: 'A blue ribbon', goal: 1, m: (st, F) => F.ribbons.filter(r => r.c !== 'bis' && r.place === 0).length },
    ribbons10: { g: 'fair', i: '🎀', n: '10 ribbons', goal: 10, m: (st, F) => F.ribbons.length },
    bis: { g: 'fair', i: '🏆', n: 'Best in Show', goal: 1, m: (st, F) => F.ribbons.filter(r => r.c === 'bis').length },
    bis3: { g: 'fair', i: '🏆', n: 'Best in Show 3 times', goal: 3, m: (st, F) => F.ribbons.filter(r => r.c === 'bis').length },
    sweep: { g: 'fair', i: '🎪', n: 'Ribbons in every class', goal: 3, m: (st, F) => { const by = {}; for (const r of F.ribbons) if (r.c !== 'bis') (by[r.t] = by[r.t] || new Set()).add(r.c); let m = 0; for (const t in by) m = Math.max(m, by[t].size); return m; } },
    champ: { g: 'fair', i: '👑', n: 'A bird with 3 ribbons', goal: 3, m: (st, F, X) => X.topRb() },
    games: { g: 'fair', i: '🎯', n: 'Full marks, fair games', goal: 1, m: (st, F) => mcOf(F, 'fg3') },
    ctr1: { g: 'contracts', i: '📋', n: 'A contract won', goal: 1, m: (st, F) => mcOf(F, 'cw') },
    ctr5: { g: 'contracts', i: '📋', n: '5 contracts won', goal: 5, m: (st, F) => mcOf(F, 'cw') },
    ctrKinds: { g: 'contracts', i: '🗂️', n: '4 kinds of contract won', goal: 4, m: (st, F) => keysOf(F.mc && F.mc.ck) },
    stop10: { g: 'safe', i: '🛡️', n: '10 predators stopped', goal: 10, m: (st, F) => F.stats.stopped },
    stop50: { g: 'safe', i: '🛡️', n: '50 predators stopped', goal: 50, m: (st, F) => F.stats.stopped },
    safeYear: { g: 'safe', i: '🌙', n: 'A year with none lost', goal: 1, m: (st, F) => mcOf(F, 'sy') },
    dog: { g: 'safe', i: '🐕', n: 'A trained farm dog', goal: 1, m: (st, F) => lots(F).some(trained) ? 1 : 0 },
    cat: { g: 'safe', i: '🐈', n: 'A barn cat', goal: 1, m: (st, F) => lots(F).some(G => G.cat) ? 1 : 0 },
    fullLot: { g: 'farm', i: '🧱', n: 'A full acre', goal: W * H0, m: (st, F) => Math.max(...lots(F).map(G => Object.keys(G.lot).filter(k => rc(k)[0] < H0).length)) },
    strip: { g: 'farm', i: '🌾', n: 'The back strip', goal: 1, m: (st, F) => lots(F).some(G => G.strip) ? 1 : 0 },
    spotless: { g: 'farm', i: '✨', n: 'A spotless clean-out', goal: 1, m: (st, F) => mcOf(F, 'spk') },
    worth500: { g: 'farm', i: '💰', n: 'Worth $500', goal: 500, m: (st, F) => Math.max(0, worth(st, F)) },
    worth1k: { g: 'farm', i: '💰', n: 'Worth $1,000', goal: 1000, m: (st, F) => Math.max(0, worth(st, F)) },
    year3: { g: 'farm', i: '📅', n: '3 years farming', goal: 3, m: st => Math.floor(st.t / 4) },
    year10: { g: 'farm', i: '📅', n: '10 years farming', goal: 10, m: st => Math.floor(st.t / 4) },
    buyFarm: { g: 'farms', i: '🏚️', n: 'A run-down farm bought', goal: 1, m: (st, F) => mcOf(F, 'fb') },
    fixFarm: { g: 'farms', i: '🏡', n: 'A run-down farm fixed', goal: 1, m: (st, F) => mcOf(F, 'fx') },
    fix3: { g: 'farms', i: '🏡', n: '3 farms fixed', goal: 3, m: (st, F) => mcOf(F, 'fx') },
    fixAll: { g: 'farms', i: '🧰', n: 'Every kind of trouble fixed', goal: TROUBLE_KEYS.length, m: (st, F) => keysOf(F.mc && F.mc.fk) }
  };
  const MS_KEYS = Object.keys(MILESTONES);
  function msCtx(F) {
    const birds = allBirdsOf(F), graves = (F.graves || []).concat(F.away ? F.away.graves || [] : []);
    const top = k => birds.concat(graves).reduce((m, b) => Math.max(m, b[k] || 0), 0);
    return { birds, graves, top, topRb: () => Math.max(birds.reduce((m, b) => Math.max(m, (b.rb || []).length), 0), graves.reduce((m, g) => Math.max(m, g.rb || 0), 0)) };
  }
  function msProgress(st, F) {
    const X = msCtx(F), ms = F.ms || {};
    return MS_KEYS.map(k => { const M = MILESTONES[k]; let v = 0; try { v = M.m(st, F, X) || 0; } catch (e) { v = 0; } return { k, g: M.g, i: M.i, n: M.n, goal: M.goal, v: Math.min(v, M.goal), done: ms[k] != null ? ms[k] : null }; });
  }
  // newly reached milestones: kept, with one event (a big one for the player). A farm from an old save (no F.ms)
  // counts what it already has quietly.
  function msCheck(st, F) {
    const quiet = !F.ms; if (!F.ms) F.ms = {};
    const got = msProgress(st, F).filter(p => p.done == null && p.v >= p.goal);
    if (!got.length) return;
    for (const p of got) F.ms[p.k] = st.t;
    const words = got.map(p => `${p.i} ${p.n}`).join(' · ');
    ev(st, 'milestone', F.id, quiet ? `Milestones so far: ${got.length}.` : `Milestone${got.length > 1 ? 's' : ''}: ${words}`, { ms: got.map(p => p.k), big: F.id === 0 && !quiet, quiet: F.id !== 0 || quiet });
  }
  // the one milestone to hint at: unearned, 75% of the way or one step away (the closest first); none in the first season
  function msNear(st, F) {
    if (!st || st.t < 1 || !F) return null;
    const c = msProgress(st, F).filter(p => p.done == null && p.v > 0 && p.v < p.goal && (p.v >= 0.75 * p.goal || p.goal - p.v <= 1));
    if (!c.length) return null;
    c.sort((a, b) => (b.v / b.goal) - (a.v / a.goal) || MS_KEYS.indexOf(a.k) - MS_KEYS.indexOf(b.k));
    const p = c[0], left = p.goal - p.v;
    return { k: p.k, i: p.i, n: p.n, v: p.v, goal: p.goal, left, txt: `${p.i} Almost: ${p.n}, ${p.v} of ${p.goal}` };
  }
  // the farm's story so far: years, eggs, ribbons, Best in Show, its best birds (alive or gone)
  function story(st, F) {
    const X = msCtx(F), all = X.birds.map(b => ({ id: b.id, nm: b.nm, b: b.b, s: b.s, lk: b.lk, eg: b.eg || 0, rb: (b.rb || []).length, a: b.a, alive: true }))
      .concat(X.graves.map(g => ({ id: g.id, nm: g.nm, b: g.b, s: g.s, lk: g.lk, eg: g.eg || 0, rb: g.rb || 0, a: g.a, alive: false })));
    const best = [], add = (b, why) => { if (b && !best.some(x => x.id === b.id)) best.push(Object.assign({ why }, b)); };
    const top = (f, ok) => { const b = all.slice().sort(f)[0]; return b && ok(b) ? b : null; };
    add(top((a, b) => b.rb - a.rb || b.eg - a.eg, b => b.rb > 0), 'most ribbons');
    add(top((a, b) => b.eg - a.eg, b => b.eg > 0), 'most eggs');
    add(all.slice().sort((a, b) => b.a - a.a)[0], 'oldest');
    const ms = keysOf(F.ms);
    return { years: yearOf(st.t), seasons: st.t, eggs: F.stats.eggs, hatched: F.stats.hatched, lost: F.stats.lost, ribbons: F.ribbons.length + mcOf(F, 'rbOld'),
      blue: F.ribbons.filter(r => r.place === 0 && r.c !== 'bis').length, bis: F.ribbons.filter(r => r.c === 'bis').length + mcOf(F, 'bisOld'), contracts: mcOf(F, 'cw'), birds: X.birds.length,
      fixed: mcOf(F, 'fx'), ms, msAll: MS_KEYS.length, worth: worth(st, F), best: best.filter(b => b.eg || b.rb || b.a) };
  }

  // ---------- the end: cash, birds at market price, half what the buildings cost, less what is owed ----------
  function lotWorth(F, st) {
    const birds = F.birds.reduce((s, b) => s + birdValue(b, st), 0);
    let bld = 0; for (const k in F.lot) bld += BUILD[F.lot[k].tr ? 'tractor' : F.lot[k].pen ? 'pen' : F.lot[k].k].p + (F.lot[k].lock ? UP.lock.p : 0) + (F.lot[k].net ? UP.net.p : 0);
    return { birds, land: Math.floor(bld / 2) + (F.strip ? Math.floor(STRIP_P / 2) : 0) };
  }
  // the second farm's worth: its land (more once fixed), half its buildings, its birds. What selling it fetches.
  function farm2Value(st, F) {
    const G = secondLot(F); if (!G) return 0;
    const w = lotWorth(G, st);
    return w.birds + w.land + (F.farm2.fixed != null ? FARM2_LAND.fixed : FARM2_LAND.run);
  }
  function worthParts(F, st) {
    const h = lotWorth(homeLot(F), st);
    let birds = h.birds, bld = h.land;
    if (F.away) { const w = lotWorth(secondLot(F), st); birds += w.birds; bld += w.land + (F.farm2.fixed != null ? FARM2_LAND.fixed : FARM2_LAND.run); }
    return { cash: F.cash, birds, land: bld, owed: F.owed, total: F.cash + birds + bld - F.owed };
  }
  const worth = (st, F) => worthParts(F, st).total;
  const worthWords = w => `$${w.total} = $${w.cash} cash + $${w.birds} birds + $${w.land} buildings − $${w.owed} owed`;
  function finish(st) {
    st.over = true;
    const rows = st.farms.map(F => ({ f: F.id, score: worth(st, F), ribbons: F.ribbons.length, blue: F.ribbons.filter(r => r.place === 0).length }));
    rows.sort((a, b) => b.score - a.score || b.blue - a.blue || a.f - b.f);
    st.final = rows;
    ev(st, 'over', null, `Final: ${rows.map(r => `${st.farms[r.f].name} ${worthWords(worthParts(st.farms[r.f], st))}`).join('; ')}.`, { big: true });
  }

  // ---------- the farmer's actions ----------
  const placeWords = n => { const w = Math.floor(n), f = n - w, q = f === 0.25 ? '¼' : f === 0.5 ? '½' : f === 0.75 ? '¾' : ''; return `${w || !q ? w : ''}${q} place${n > 1 ? 's' : ''}`; };
  // why this hen can't be moved to a new brood pen (or null)
  function penWhy(F, h) { return !h ? 'Pick a mother hen.' : h.br ? `${h.nm} is broody and won't leave her nest.` : !familyOf(F, h).length ? `${h.nm} has no young to raise.` : units([h].concat(familyOf(F, h))) > PEN_ROOM ? `${h.nm} and her young take more than the pen's ${PEN_ROOM} places.` : null; }
  const actor = st => st.over ? null : st.order[st.turn];
  // who plays when, each season: the bot farms take turns to go first; a person's farm plays after them all, so the
  // screen can show what every neighbour did on one card and nobody waits (DECISIONS.md, 2026-12-25). All bots: as before.
  // Only in a game started with { meLast: true } (the screen does); any other game keeps the plain rotation.
  function seatOrder(st, t) { const n = st.farms.length, o = st.farms.map((F, i) => (i + t) % n); return st.meLast ? o.filter(i => st.farms[i].bot).concat(o.filter(i => !st.farms[i].bot)) : o; }
  function runOwners(F, k) { const out = []; for (const n of near(k)) { const o = homeAt(F, n); if (o && !F.lot[o].tr && !F.lot[o].pen && out.indexOf(o) < 0) out.push(o); } return out.sort(byKey); }
  function freeRoom(F) { return homes(F).filter(H => !H.pen).reduce((s, H) => s + Math.max(0, H.free), 0); }
  const NAME_RE = /^[A-Za-z][A-Za-z '\-]{0,13}$/;
  function check(st, pid, a) {
    if (st.over) return 'The game is over.';
    if (pid !== actor(st)) return 'It is not this farm\'s turn.';
    if (!a || typeof a !== 'object') return 'No action.';
    const F = st.farms[pid], M = st.market, T = F.trip;
    const cash = c => F.cash >= c ? null : `You need $${c} (you have $${F.cash}).`;
    const posInt = (x, max) => Number.isInteger(x) && x > 0 && x <= max;
    const bird = id => F.birds.find(x => x.id === id);
    const atMarket = ['animal', 'buy', 'buyBird', 'stall', 'sellEggs', 'sellHatch', 'sellColour', 'sellBirds', 'sellBest', 'back'], anywhere = ['name', 'mark', 'sign'];
    // a pet in this home already (one pet a coop): the first one who isn't one of these birds
    const petIn = (k, not) => F.birds.find(x => x.pet && x.h === k && (not || []).indexOf(x.id) < 0) || null;
    // fertile eggs to hatch: from one lot (a.lot, see eggLots), or from all of them
    const fertIn = lot => lot == null ? fertN(F) : F.eggs.f.filter(x => lotKey(x) === lot).reduce((n, x) => n + x.n, 0);
    const noFert = lot => { const n = fertIn(lot); return lot != null && fertN(F) ? (n ? `That lot has ${n} eggs.` : 'Those eggs are gone.') : n ? `You have ${n} fertile eggs.` : 'No fertile eggs: they come from a coop with a grown rooster.'; };
    if (T && atMarket.indexOf(a.t) < 0 && anywhere.indexOf(a.t) < 0) return 'You are at the market. Drive home first.';
    if (!T && atMarket.indexOf(a.t) >= 0) return 'You are not at the market.';
    switch (a.t) {
      case 'end': {
        const skip = a.skip || [];
        if (!Array.isArray(skip)) return 'Which bills?';
        const tot = billTotal(st, F, skip);
        return tot > F.cash ? `The bills come to $${tot} and you have $${F.cash}. Skip one, or sell something first.` : null;
      }
      case 'build': {
        const Bd = BUILD[a.k]; if (!Bd) return 'Nothing like that to build.';
        if (typeof a.at !== 'string') return 'Pick a tile.';
        const [r, c] = rc(a.at); if (!inLot(F, r, c)) return 'That is off your lot.';
        if (F.lot[a.at]) return 'Something is already there. Clear it first.';
        if (a.k !== 'pond' && (F.wet || []).indexOf(a.at) >= 0) return `That square is waterlogged: drain it first ($${DRAIN_P}), or dig a pond there.`;
        if (a.k === 'pen' && a.id != null) { const w = penWhy(F, bird(a.id)); if (w) return w; }
        if (a.k === 'kennel' && tilesOf(F, 'kennel').length) return 'You have a kennel already: one dog a farm.';
        if (a.k === 'run') {
          const own = runOwners(F, a.at);
          if (!own.length) return 'A run has to touch a coop or one of its runs.';
          const o = a.own || own[0];
          if (own.indexOf(o) < 0) return 'That run would not touch that coop.';
          if (runsOf(F, o).length >= MAX_RUNS) return `Coop ${homeLetter(F, o)} already has ${MAX_RUNS} runs, the most a coop can use.`;
        }
        return cash(Bd.p);
      }
      case 'up': {
        const U = UP[a.k], x = F.lot[a.at]; if (!U || !x) return 'Pick a building.';
        if (U.on.indexOf(x.k) < 0) return `A ${BUILD[x.k].n.toLowerCase()} can't take that.`;
        if (x.tr && (a.k === 'lock' || a.k === 'net')) return 'A chicken tractor is too flimsy for that. Keep it beside a fence, or near the dog.';
        if (a.k === 'repair') { if (!x.dm) return `Nothing on the ${tileWord(x)} is broken.`; }
        else if (a.k === 'reset') { if (x.armed) return 'The trap is already set.'; }
        else if (x[a.k]) return `It already has ${U.n.toLowerCase()}.`;
        return cash(U.p);
      }
      case 'clear': {
        const x = F.lot[a.at]; if (!x) return 'There is nothing there.';
        if (x.k === 'coop' && birdsIn(F, a.at).length) return 'Move or sell its birds first.';
        if (x.k === 'brooder' && birdsIn(F, a.at).length) return 'There are chicks in it.';
        if (x.k === 'incubator' && x.inc) return 'There are eggs in it.';
        if (x.k === 'kennel' && F.dog) return `${F.dog.nm} sleeps there. A dog needs his kennel.`;
        if (x.k === 'run' && F.lot[x.own]) { const H = homeOf(F, x.own); if (H.runs.indexOf(a.at) >= 0 && H.units > H.room - RUN_ROOM) return `Coop ${H.letter} would be crowded. Move some birds first.`; }
        return null;
      }
      case 'move': {
        const to = F.lot[a.to]; if (!to || (to.k !== 'coop' && to.k !== 'pond')) return 'Pick a coop to move them to.';
        if (!Array.isArray(a.ids) || !a.ids.length) return 'Pick birds.';
        for (const id of a.ids) {
          const b = bird(id); if (!b) return 'That bird is gone.';
          if (isDuck(b) && to.k !== 'pond') return `${b.nm} is a duck: ducks live at a pond.`;
          if (!isDuck(b) && to.k === 'pond') return `${b.nm} is a chicken: chickens live in a coop.`;
          if (b.s === 'c') return 'Chicks stay with their mother or in the brooder.';
          if (b.br) return `${b.nm} is broody and won't leave her nest.`;
          if (b.h === a.to) return `${b.nm} already lives there.`;
          if (to.pen && b.a >= 2 && !familyOf(F, b).length) return `The brood pen is for mothers and young birds: ${b.nm} has no chicks.`;
        }
        // the whole group has to fit, a mother's chicks with her
        { const grp = F.birds.filter(b => b.h !== a.to && (a.ids.indexOf(b.id) >= 0 || (b.s === 'c' && a.ids.indexOf(b.m) >= 0))), need = units(grp), left = roomOf(F, a.to) - units(birdsIn(F, a.to));
          if (need > left) return `${cap(homeName(F, a.to))} has room for ${left > 0 ? placeWords(left) : 'nobody'}, and ${grp.length > 1 ? 'they take' : `${grp[0].nm} takes`} ${placeWords(need)}.`; }
        { const pets = a.ids.map(bird).filter(b => b.pet), there = petIn(a.to, a.ids);
          if (pets.length && (there || pets.length > 1)) return `${cap(homeName(F, a.to))} ${there ? `already has a pet, ${there.nm}` : 'can have only one of them'}: one pet a coop keeps it calm.`; }
        return null;
      }
      case 'mark': {
        if (!Array.isArray(a.ids) || !a.ids.length) return 'Pick birds.';
        if (F.at && a.on !== false) return `List birds from your home farm: haul ${a.ids.length > 1 ? 'them' : 'her'} home first, or sell to the dealer at market.`;
        if (a.p != null && !posInt(a.p, 200)) return 'Pick a price from $1 to $200.';
        for (const id of a.ids) {
          const b = bird(id); if (!b) return 'That bird is gone.';
          if (a.on === false) continue;
          if (b.s === 'c' && b.m && F.birds.some(x => x.id === b.m)) return `${b.nm} is under ${F.birds.find(x => x.id === b.m).nm}'s wing: chicks stay with their mother.`;
          if (chicksOf(F, b).length) return `${b.nm} is raising chicks: list her once they are grown.`;
        }
        return null;
      }
      case 'buyBird': {
        const G = st.farms[a.from]; if (!G || G === F) return 'Pick a bird another farm is selling.';
        const b = G.birds.find(x => x.id === a.id && x.fs); if (!b) return 'Someone else bought that bird.';
        if (b.sit) return `${b.nm} is sitting on eggs: she can't travel until they hatch.`;
        const chick = b.s === 'c', duck = isDuck(b);
        if (T.bags + Math.ceil((T.chicks + (chick ? 1 : 0)) / 10) + Math.ceil((T.grown + (chick ? 0 : 1)) / 3) > TRUCK) return `The truck is full (${TRUCK} spaces).`;
        if (chick) { if (a.to != null) { if (duck) return 'Ducklings grow up in the brooder, not under a hen.'; const w = motherWhy(F, bird(a.to), 1); if (w) return w; } else if (!tilesOf(F, 'brooder').length) return `${duck ? 'Ducklings' : 'Chicks'} need a brooder at home${duck ? '' : ', or a Motherly hen to raise them'}.`; else if (brooderRoom(F) < 1) return 'Your brooder is full.'; }
        else if (duck) { if (!ponds(F).length) return 'Ducks need a pond at home. Build one first.'; if (pondRoom(F) < 1) return `Your pond is full (${POND_ROOM} ducks).`; }
        else if (freeRoom(F) < 1) return 'Your coops are full. Build a run or a coop first.';
        return cash(b.ask);
      }
      case 'hire': {
        const Hp = HELP[a.k]; if (!Hp) return 'Nobody like that to hire.';
        const x = helpOf(F, a.k); if (x) return `${x.nm} already works here as your ${Hp.n.toLowerCase()}.`;
        return F.cash >= Hp.wage ? null : `A ${Hp.n.toLowerCase()} wants $${Hp.wage} a season (you have $${F.cash}).`;
      }
      case 'fire': return helpOf(F, a.k) ? null : 'Nobody does that job here.';
      case 'clean': {
        const T = F.lot[a.k]; if (!T || T.k !== 'coop') return 'Pick a coop.';
        if (a.how !== 'self' && a.how !== 'crew') return 'Clean it out how?';
        if (a.how === 'self' && !(typeof a.score === 'number' && a.score >= 0 && a.score <= 1)) return 'How well did it go?';
        if (T.ct === st.t) return `Coop ${T.L} was cleaned out this season already.`;
        const c = cleanOf(F, a.k);
        if (c.clean && !c.due && !c.overdue) return `Coop ${T.L} is ${c.word.toLowerCase()} (${c.lvl} of 5) and its yearly clean-out is done.`;
        return a.how === 'crew' ? cash(CLEAN.fee) : null;
      }
      case 'collect': {
        if (a.how !== 'all' && a.how !== 'game') return 'Collect them how?';
        if (a.k != null && !nestN(F, a.k)) return 'No eggs are waiting there.';
        if (!nestN(F)) return 'No eggs are waiting in the nest boxes.';
        if (a.how === 'game') {
          if (a.k == null) return 'Pick a coop.';
          const n = nestPiles(F, a.k).length;
          if (!Array.isArray(a.lost) || a.lost.some(i => !Number.isInteger(i) || i < 0 || i >= n) || new Set(a.lost).size !== a.lost.length) return 'Which eggs cracked?';
        }
        return null;
      }
      case 'unbrood': { const b = bird(a.id); return !b || !b.br ? 'She is not broody.' : b.sit ? `${b.nm} is sitting on eggs already: they hatch tonight.` : null; }
      case 'plan': return typeof a.hatch === 'boolean' ? null : 'Hatch chicks, or not?';
      case 'settle': { const h = bird(a.id); return h && youngOf(F, h).length ? null : 'She has no grown young with her.'; }
      case 'pet': {
        const b = bird(a.id); if (!b) return 'That bird is gone.';
        if (F.pets >= PETS) return `You have spent all your time with the birds this season (${PETS} visits).`;
        if (b.pt === st.t) return `You already spent time with ${b.nm} this season.`;
        if (b.c >= HEARTS) return `${b.nm} already adores you.`;
        return null;
      }
      case 'name': {
        const b = bird(a.id); if (!b) return 'That bird is gone.';
        if (typeof a.nm !== 'string' || !NAME_RE.test(a.nm.trim())) return 'A name of up to 14 letters.';
        return null;
      }
      case 'keep': {
        const b = bird(a.id); if (!b || stageOf(b) !== 'old') return 'Only hens that have stopped laying retire.'; if (b.pet) return `${b.nm} is already a pet.`;
        const p = petIn(b.h); if (p) return `${cap(homeName(F, b.h))} already has a pet, ${p.nm}: one pet keeps a coop calm. Move ${b.nm} to a coop with no pet first, or sell her.`;
        return null;
      }
      case 'process': {
        const b = bird(a.id); if (!b) return 'That bird is gone.';
        if (b.s === 'c' || b.a < 1) return 'Too young.';
        if (b.br && b.sit) return `${b.nm} is sitting on eggs.`;
        return null;
      }
      case 'sit': {
        const b = bird(a.id); if (!b || !b.br) return 'Pick a broody hen.';
        if (b.sit >= SIT_MAX) return `${b.nm} is already sitting on ${b.sit} eggs.`;
        if (!posInt(a.n, SIT_MAX - (b.sit || 0))) return `She sits on at most ${SIT_MAX} eggs (${SIT_MAX - (b.sit || 0)} more).`;
        if (a.lot != null && F.eggs.f.some(x => lotKey(x) === a.lot && isDuck({ b: x.damB }))) return `A hen can't keep duck eggs damp enough: set them in the incubator (they take ${DUCK_HATCH} nights).`;
        if (a.lot == null && F.eggs.f.filter(x => !isDuck({ b: x.damB })).reduce((n, x) => n + x.n, 0) < a.n) return 'Not enough hen\'s eggs: duck eggs go in the incubator.';
        if (fertIn(a.lot) < a.n) return noFert(a.lot);
        return null;
      }
      case 'inc': {
        const x = F.lot[a.at]; if (!x || x.k !== 'incubator') return 'Pick an incubator.';
        if (!posInt(a.n, INC_MAX - (x.inc || 0))) return `The incubator holds ${INC_MAX} eggs.`;
        if (fertIn(a.lot) < a.n) return noFert(a.lot);
        return null;
      }
      case 'land': return F.strip ? 'You already bought the back strip.' : cash(STRIP_P);
      case 'mother': {
        // chicks from the brooder (or motherless ones) go under a Motherly hen's wing, in her coop
        if (!Array.isArray(a.ids) || !a.ids.length) return 'Pick chicks.';
        const hen = bird(a.id), w = motherWhy(F, hen, a.ids.length); if (w) return w;
        for (const id of a.ids) {
          const c = bird(id); if (!c) return 'That chick is gone.';
          if (c.s !== 'c') return `${c.nm} is grown: a hen mothers chicks in their first season.`;
          if (isDuck(c)) return `${c.nm} is a duckling: ducklings grow up in the brooder, not under a hen.`;
          if (c.m === hen.id) return `${c.nm} is already under ${hen.nm}'s wing.`;
          if (c.m && F.birds.some(x => x.id === c.m)) return `${c.nm} already has a mother hen.`;
        }
        return null;
      }
      case 'school': {
        const L = SCHOOL[a.what]; if (!L) return 'Which lesson?';
        if (!tilesOf(F, 'school').length) return 'Build a chick school on the lot first.';
        if (!Array.isArray(a.ids) || !a.ids.length) return 'Pick chicks.';
        for (const id of a.ids) {
          const b = bird(id); if (!b) return 'That bird is gone.';
          if (b.s !== 'c') return `${b.nm} is grown: school is for chicks in their first season.`;
          if (isDuck(b)) return `${b.nm} is a duckling: chick school only takes chicks.`;
          if (a.what === 'sex' && b.sx) return `${b.nm} is already known to be a ${b.sx === 'r' ? 'cockerel' : 'pullet'}.`;
          if (a.what === 'vax' && b.vx) return `${b.nm} is already vaccinated.`;
          if (a.what === 'train') {
            if (!b.sx) return `Sex ${b.nm} first: pullets and cockerels learn different things.`;
            if (b.les) return `${b.nm} has had a lesson (one a bird).`;
            const Ls = LESSONS[a.lesson || (b.sx === 'h' ? 'mother' : 'guard')];
            if (!Ls) return 'Which lesson?';
            if (Ls.sx !== b.sx) return `${Ls.n} is a ${Ls.sx === 'h' ? 'pullet' : 'cockerel'}'s lesson, and ${b.nm} is a ${b.sx === 'h' ? 'pullet' : 'cockerel'}.`;
            if (has(b, Ls.q)) return `${b.nm} is already ${Ls.n}.`;
          }
        }
        return cash(a.ids.length * L.p);
      }
      case 'enter': {
        if (!isFair(st.t)) return 'The fair is in Summer.';
        if (F.at) return 'The fair takes birds from your home farm.';
        if (!Array.isArray(a.ids) || a.ids.length > 3) return 'Up to 3 birds.';
        const seen = {};
        for (const id of a.ids) { const b = bird(id), c = b && fairClass(b); if (!c) return 'That bird can\'t be shown.'; if (seen[c]) return 'One bird in each class.'; seen[c] = 1; }
        return null;
      }
      case 'animal': {
        const An = ANIMALS[a.k]; if (!An) return 'The trader has no animal like that.';
        if (F[a.k]) return `You have ${F[a.k].nm} already: one ${a.k} a farm.`;
        if (a.k === 'dog' && !tilesOf(F, 'kennel').length) return 'A dog needs a kennel. Build one on the lot first.';
        return cash(An.p);
      }
      case 'train': {
        if (!F.dog) return 'You have no dog to train.';
        if (trained(F)) return `${F.dog.nm} is trained already.`;
        if (F.pets >= PETS) return `You have spent all your visits this season (${PETS}).`;
        return null;
      }
      case 'tracks': {
        const N = F.next, P = N && PRED[N.type];
        if (!P || P.fly || P.inside || !N.edge) return 'There are no tracks to look for: only an animal on the ground leaves tracks.';
        if (N.clue) return 'You have looked for its tracks already.';
        if (F.pets >= PETS) return `You have spent all your visits this season (${PETS}).`;
        return null;
      }
      case 'tractor': {
        const x = F.lot[a.at]; if (!x || !x.tr) return 'Pick a chicken tractor.';
        if (x.mv === st.t) return 'You have moved it this season already: once a season, to fresh grass.';
        if (typeof a.to !== 'string') return 'Pick a tile to move it to.';
        const [r, c] = rc(a.to); if (!inLot(F, r, c)) return 'That is off your lot.';
        if (F.lot[a.to]) return 'Something is already there. Pick an empty tile.';
        if (birdsIn(F, a.at).some(b => b.sit)) return 'A hen is sitting on eggs in it: wait until they hatch.';
        return null;
      }
      case 'sign': {
        const c = ctrOf(st, a.k);
        if (!c) return 'That contract is not on this year\'s board.';
        if (c.res || c.due < st.t) return 'That contract has been judged.';
        if (c.sign.indexOf(pid) >= 0) return 'You have signed up for it already.';
        if (signedN(st, F) >= SIGN_MAX) return `You have signed up for ${SIGN_MAX} contracts this year: the most a farm can take on.`;
        return null;
      }
      case 'buyFarm': {
        const d = st.deals && st.deals.list && st.deals.list[a.i];
        if (!st.eternal || !d || d.sold) return 'That farm is not for sale.';
        if (F.farm2) return `One extra farm at a time: sell ${F.farm2.nm} first.`;
        return cash(d.p);
      }
      case 'farm': {
        if (!F.farm2 || !F.away) return 'You have one farm.';
        if (a.to != null && a.to === (F.at || 0)) return 'You are there already.';
        return null;
      }
      case 'drain': return (F.wet || []).indexOf(a.at) < 0 ? 'That square is not waterlogged.' : cash(DRAIN_P);
      case 'seed': return (F.bare || []).indexOf(a.at) < 0 ? 'That ground is not worn out.' : cash(SEED_P);
      case 'haul': {
        if (!F.farm2 || !F.away) return 'You have one farm.';
        if (!Array.isArray(a.ids) || !a.ids.length || a.ids.length > 9) return 'Pick up to 9 birds.';
        const O = otherLot(F), to = F.at ? 'home' : `to ${F.farm2.nm}`;
        let ducks = 0, hens = 0;
        for (const id of a.ids) {
          const b = bird(id); if (!b) return 'That bird is gone.';
          if (b.s === 'c') return 'Chicks stay with their mother or in the brooder.';
          if (b.br) return `${b.nm} is broody and won't leave her nest.`;
          if (chicksOf(F, b).length) return `${b.nm} is raising chicks: move her once they are grown.`;
          if (isDuck(b)) ducks++; else hens++;
        }
        if (ducks > pondRoom(O)) return pondRoom(O) ? `The pond ${to === 'home' ? 'at home' : 'there'} has room for ${pondRoom(O)} more ducks.` : `No pond with room ${to === 'home' ? 'at home' : 'there'}.`;
        if (hens > freeRoom(O)) return freeRoom(O) ? `The coops ${to === 'home' ? 'at home' : 'there'} have room for ${freeRoom(O)} more.` : `No room in the coops ${to === 'home' ? 'at home' : 'there'}: build a run first.`;
        return null;
      }
      case 'sellFarm': return F.farm2 && F.away ? null : 'You have no second farm to sell.';
      case 'fairgame': {
        if (!isFair(st.t)) return 'The fair games are on fair day, in Summer.';
        if (!FAIR_GAMES[a.g]) return 'There is no such game at the fair.';
        if (F.fg && F.fg[a.g] != null) return `You have had your go at ${FAIR_GAMES[a.g].w} this fair.`;
        return null;
      }
      case 'go': return F.tripped ? 'You have been to the market this season.' : null;
      case 'back': return null;
      case 'buy': {
        if (a.item === 'feed') {
          if (!posInt(a.n, 40)) return 'Pick how many.';
          if (T.bags + a.n + Math.ceil(T.chicks / 10) + Math.ceil(T.grown / 3) > TRUCK) return `The truck is full (${TRUCK} spaces).`;
          if (F.feed + a.n > storeCap(F)) return `No room to store it: you can keep ${storeCap(F)} bags (2 a coop, 8 a feed shed).`;
          return cash(a.n * bagPrice(st));
        }
        if (!STOCK[a.item] || BREEDS.indexOf(a.breed) < 0) return 'Nothing like that for sale.';
        if (!posInt(a.n, 20)) return 'Pick how many.';
        const left = M.stock[a.item][a.breed];
        if (left < a.n) return left ? `Only ${left} left this season.` : 'Sold out this season.';
        const chicks = a.item === 'chick';
        const slots = T.bags + Math.ceil((T.chicks + (chicks ? a.n : 0)) / 10) + Math.ceil((T.grown + (chicks ? 0 : a.n)) / 3);
        if (slots > TRUCK) return `The truck is full (${TRUCK} spaces).`;
        if (a.to != null) { if (!chicks) return 'Only chicks go under a mother hen.'; if (BREED[a.breed].duck) return 'Ducklings grow up in the brooder, not under a hen.'; const w = motherWhy(F, bird(a.to), a.n); if (w) return w; }
        else if (chicks) { if (!tilesOf(F, 'brooder').length) return 'Chicks need a brooder at home, or a Motherly hen to raise them.'; if (brooderRoom(F) < a.n) return `Your brooder has room for ${brooderRoom(F)} more chicks.`; }
        else if (BREED[a.breed].duck) { if (!ponds(F).length) return 'Ducks need a pond at home. Build one first.'; const fr = pondRoom(F); if (fr < a.n) return fr ? `Your pond has room for ${fr} more ducks.` : `Your pond is full (${POND_ROOM} ducks).`; }
        else { const fr = freeRoom(F); if (fr < a.n) return fr ? `Your coops have room for ${fr} more bird${fr === 1 ? '' : 's'}.` : 'Your coops are full. Build a run or a coop first.'; }
        return cash(a.n * buyPrice(st, a.item, a.breed));
      }
      case 'stall': {
        const S = M.stall; if (!S || !S.k) return 'There is no special stall at the market today.';
        const L = S.left || {}, mine = (k, what) => S.k === k ? null : `${STALLS[S.k].n} is at the stall today, not ${what}.`;
        const truck = (bags, chicks, grown) => T.bags + bags + Math.ceil((T.chicks + chicks) / 10) + Math.ceil((T.grown + grown) / 3) > TRUCK ? `The truck is full (${TRUCK} spaces).` : null;
        const out = left => left > 0 ? null : 'Sold out: the other farms got there first.';
        const b = a.id != null ? F.birds.find(x => x.id === a.id) : null;
        switch (a.what) {
          case 'pullet': return mine('trader', 'the trader') || out(L.pullet) || truck(0, 0, 1) || (freeRoom(F) < 1 ? 'Your coops are full. Build a run or a coop first.' : null) || cash(STALL_P.pullet);
          case 'eggs': return mine('trader', 'the trader') || out(L.eggs) || cash(STALL_P.eggs);
          case 'chick': {
            const w = mine('chickday', 'chick days'); if (w) return w;
            if (!posInt(a.n, 20)) return 'Pick how many.';
            if ((L.chick || 0) < a.n) return L.chick ? `Only ${L.chick} left.` : out(0);
            if (a.to != null) { const mw = motherWhy(F, bird(a.to), a.n); if (mw) return mw; }
            else if (!tilesOf(F, 'brooder').length) return 'Chicks need a brooder at home, or a Motherly hen to raise them.';
            else if (brooderRoom(F) < a.n) return `Your brooder has room for ${brooderRoom(F)} more chicks.`;
            return truck(0, a.n, 0) || cash(a.n * (BUY.chick[S.br] + STALL_P.chickUp));
          }
          case 'swap': {
            const w = mine('swap', 'the swap meet') || out(L.swap); if (w) return w;
            if (!b) return 'Pick a rooster to swap.';
            if (b.s !== 'r' || isDuck(b)) return 'The swap meet takes spare roosters, and gives pullets for them.';
            if (b.a < 1) return `${b.nm} is too young: bring him once he's a cockerel.`;
            { const hk = homeAt(F, b.h); if (freeRoom(F) < 1 && !(hk && homeOf(F, hk).free >= 0)) return 'Your coops are too crowded for a pullet, even with him gone.'; }
            return truck(0, 0, 1);
          }
          case 'feed': {
            const w = mine('mill', 'the mill'); if (w) return w;
            if (!posInt(a.n, 40)) return 'Pick how many.';
            if ((L.feed || 0) < a.n) return L.feed ? `Only ${L.feed} bags left.` : out(0);
            if (F.feed + a.n > storeCap(F)) return `No room to store it: you can keep ${storeCap(F)} bags.`;
            return truck(a.n, 0, 0) || cash(a.n * STALL_P.feed);
          }
          case 'grain': return mine('mill', 'the mill') || out(L.grain) || (F.grain ? 'One sack a season is all the hens can eat.' : null) || truck(1, 0, 0) || cash(STALL_P.grain);
          case 'groom': {
            const w = mine('groom', 'the grooming kit') || out(L.groom); if (w) return w;
            if (!b) return 'Pick a bird to groom.';
            if (b.s === 'c') return 'Chicks are too small to show.';
            if (b.gk) return `${b.nm} is already groomed for the fair.`;
            return cash(STALL_P.groom);
          }
          default: return 'Nothing like that at the stall.';
        }
      }
      case 'sellEggs': return posInt(a.dz, 200) && eggTotal(F) >= a.dz * 12 ? null : 'Not that many eggs.';
      case 'sellHatch': {
        if (!HATCH_P[a.kind]) return BREED[a.kind] ? `Nobody buys ${BREED[a.kind].n} eggs for hatching: sell them as eating eggs.` : 'Pick which eggs.';
        if (!posInt(a.dz, 50)) return 'Pick how many dozen.';
        const n = F.eggs.f.filter(x => chickBreed(x) === a.kind).reduce((m, x) => m + x.n, 0);
        return n >= a.dz * 12 ? null : `You have ${n} ${BREED[a.kind].n} eggs: not a full ${a.dz > 1 ? a.dz + ' dozen' : 'dozen'}.`;
      }
      case 'sellColour': {
        if (!COLOUR_P[a.kind]) return 'Pick which eggs.';
        if (a.kind === 'duck' && a.dz === 1) { const n = eggColours(F).duck || 0; return n >= 12 ? null : `You have ${n} duck eggs: not a full dozen.`; }
        if (a.dz !== 1) return 'One dozen at a time.';
        if (a.kind === 'rainbow') return rainbowOf(F) ? null : `A rainbow dozen is 3 eggs each of ${RAINBOW} colours.`;
        const n = eggColours(F)[a.kind] || 0;
        return n >= 12 ? null : `You have ${n} ${EGG_COL[a.kind].n} eggs: not a full dozen.`;
      }
      case 'sellBest': {
        if (!Array.isArray(a.ids) || !a.ids.length) return 'Pick birds.';
        for (const id of a.ids) { const b = bird(id); if (!b) return 'That bird is gone.'; if (b.br && b.sit) return `${b.nm} is sitting on eggs.`; }
        return null;
      }
      case 'sellBirds': {
        if (!Array.isArray(a.ids) || !a.ids.length) return 'Pick birds.';
        for (const id of a.ids) { const b = bird(id); if (!b) return 'That bird is gone.'; if (b.br && b.sit) return `${b.nm} is sitting on eggs.`; if (b.s === 'c' && b.m && F.birds.some(x => x.id === b.m)) return 'Chicks stay with their mother.'; }
        return null;
      }
      default: return 'Unknown action.';
    }
  }
  // dozens of eggs to eat sold to the stall: full price while it wants them, then the low price
  // dozens of eggs sold, by season (the market stand contract counts them)
  function soldDz(st, F, dz) { F.es = F.es || {}; F.es[st.t] = (F.es[st.t] || 0) + dz; mcAdd(F, 'dz', dz); }
  function eatingSale(st, F, dz) {
    const M = st.market, full = Math.min(dz, M.demand), low = dz - full;
    M.demand -= full; M.sold += dz; M.byFarm = M.byFarm || {}; M.byFarm[F.id] = (M.byFarm[F.id] || 0) + dz;
    if (dz > 0) soldDz(st, F, dz);
    return full * eggPrice(st) + low * EGG_LOW;
  }
  // fertile eggs out of storage for a nest or the incubator: from one lot, or the biggest lots first
  function takeFertile(F, lot, n, noDuck) {
    const list = lot != null ? F.eggs.f.filter(x => lotKey(x) === lot) : F.eggs.f;
    let got;
    if (lot != null) got = pullFrom(list, n);
    else { got = []; for (const L of eggLots(F)) { if (noDuck && isDuck({ b: L.damB })) continue; const k = Math.min(n, L.n); if (!k) continue; got = got.concat(pullFrom(F.eggs.f.filter(x => lotKey(x) === L.key), k)); n -= k; if (!n) break; } }
    dropEmpty(F);
    return got;
  }
  function mergeClutch(list, add) {
    const out = list.map(x => Object.assign({}, x));
    for (const x of add) { const g = out.find(y => y.dam === x.dam && y.sire === x.sire && (y.w || 0) === (x.w || 0)); if (g) g.n += x.n; else out.push(Object.assign({}, x)); }
    return out;
  }
  // " (Clover's and Daisy's, by Rusty: Sex-link chicks)"
  function clutchWords(got, nest) {
    if (!got.length) return '';
    const parts = [];
    for (const x of got) { const br = BREED[chickBreed(x)].n, tr = x.ck === 'trader'; let p = parts.find(y => y.sire === x.sireNm && y.br === br && y.tr === tr); if (!p) parts.push(p = { sire: x.sireNm, br, tr, dams: [] }); if (p.dams.indexOf(x.damNm) < 0) p.dams.push(x.damNm); }
    return ' (' + parts.map(p => p.tr ? `the travelling trader's eggs: ${p.br} chicks` : `${nest && p.dams.length === 1 && p.dams[0] === nest.nm ? nest.nm + "'s own" : andList(p.dams.map(d => d + "'s"))}, by ${p.sire}: ${p.br} chicks`).join('; ') + ')';
  }
  function placeBird(F, b) {
    const hs = (isDuck(b) ? pondHomes(F) : homes(F).filter(H => !H.pen)).filter(H => H.free > 0).sort((x, y) => (y.birds.some(z => z.b === b.b) - x.birds.some(z => z.b === b.b)) || y.free - x.free || byKey(x.key, y.key));
    if (!hs.length) hs.push((isDuck(b) ? pondHomes(F) : homes(F)).sort((x, y) => (y.room - y.exact) - (x.room - x.exact) || byKey(x.key, y.key))[0]);   // nowhere free: the least crowded home
    b.h = hs[0].key;
    return hs[0];
  }
  // a bird goes from one farm to another for $p: it keeps its name, looks, quirks and story
  function changeHands(st, G, F, b, p, hen) {
    const k = kindOf(b);
    for (const c of G.birds) if (c.m === b.id) delete c.m;
    G.birds.splice(G.birds.indexOf(b), 1); G.stats.sold++; money(G, p, 'birds');
    money(F, -p, 'stock'); F.stats.bought++;
    for (const x of ['fs', 'ask', 'lt', 'lw', 'pet', 'miss', 'br', 'pt', 'fm']) delete b[x];
    if (!F.used) F.used = [];
    if (F.used.indexOf(b.nm) >= 0 || F.birds.some(x => x.nm === b.nm)) { let n = 2; while (F.used.indexOf(`${b.nm} ${n}`) >= 0) n++; b.nm = `${b.nm} ${n}`; }
    F.used.push(b.nm);
    if (!b.bred) b.bred = G.name;
    b.c = Math.min(b.c, 2);
    if (b.s === 'c') {
      b.h = hen ? hen.h : tilesOf(F, 'brooder').find(kk => birdsIn(F, kk).length < BROOD_MAX); delete b.m;
      F.birds.push(b); if (hen) underWing(b, hen);
    } else { b.h = null; F.birds.push(b); placeBird(F, b); }
    blog(b, st.t, `bought by ${F.name} from ${G.name} for $${p}${b.bred !== G.name ? ` (bred at ${b.bred})` : ''}`);
    st.px.tally.bought[k]++; st.px.tally.paid[k] += p; st.px.tally.sold = st.px.tally.sold || {}; st.px.tally.sold[k] = (st.px.tally.sold[k] || 0) + 1;
  }
  function apply(st0, pid, a) {
    const why = check(st0, pid, a);
    if (why) throw new Error('Not allowed: ' + why + ' ' + JSON.stringify(a));
    const st = clone(st0), F = st.farms[pid], M = st.market, me = F.name;
    if (!st.px) st.px = newPx();   // an old save, mid-season: prices start at the usual
    const bird = id => F.birds.find(x => x.id === id);
    st.acts++;
    switch (a.t) {
      case 'end': {
        const skip = a.skip || [], all = bills(st, F), paid = all.filter(x => skip.indexOf(x.id) < 0);
        const B = { feed: 0, bedSkip: [], vetPaid: [], landPaid: false, paid: [], skipped: [], crew: [] };
        for (const x of all) {
          const ok = skip.indexOf(x.id) < 0;
          (ok ? B.paid : B.skipped).push(x.n);
          if (x.id === 'feed' && ok) B.feed = x.cost / NEIGHBOUR_BAG;
          const xk = x.id.replace(/^L1:/, '');   // the second farm's bills are 'L1:...'; x.home says whose
          if (xk.indexOf('vet:') === 0 && ok) B.vetPaid.push(x.bird);
          if (xk.indexOf('bed:') === 0 && !ok) B.bedSkip.push(x.home);
          if (xk.indexOf('crew:') === 0 && ok) B.crew.push(x.home);
          if (x.id === 'land') B.landPaid = ok;
          if (x.id.indexOf('wage:') === 0 && !ok) {
            const h = helpOf(F, x.id.slice(5)); F.help = F.help.filter(y => y !== h);
            ev(st, 'helper', pid, `${h.nm} left ${me}: there was no money for ${HELP[h.k].n.toLowerCase()}'s wages.`, { quiet: pid !== 0, warn: pid === 0, help: h.k });
          }
        }
        for (const x of paid) money(F, -x.cost, x.id === 'feed' ? 'feed' : x.id === 'land' ? 'land' : x.id.indexOf('wage:') === 0 ? 'help' : 'upkeep');
        if (B.landPaid) F.owed = 0; else F.owed += LAND + LATE;
        F.bill = B;
        goHome(F);   // the night starts, and the morning comes, on the home farm
        ev(st, 'end', pid, `${me} paid the season's bills${B.skipped.length ? ' and skipped ' + B.skipped.length : ''}.`, { quiet: true, paid: B.paid, skipped: B.skipped });
        st.turn++; st.acts = 0;
        if (st.turn >= st.order.length) night(st);
        break;
      }
      case 'build': {
        const Bd = BUILD[a.k]; money(F, -Bd.p, 'build');
        if (a.k === 'pen') {
          const x = { k: 'coop', pen: 1, lock: 0, L: nextLetter(F), rb: 0, cl: CLEAN.max, cy: F.yr || yearOf(st.t) }, h = a.id != null ? bird(a.id) : null;
          F.lot[a.at] = x;
          ev(st, 'build', pid, `${me} built a brood pen (${homeName(F, a.at)}) ($${Bd.p}).`, { at: a.at, what: a.k });
          if (h) { const g = familyOf(F, h); for (const b of [h].concat(g)) b.h = a.at; blog(h, st.t, `moved to ${homeName(F, a.at)} with her young`); ev(st, 'move', pid, `${h.nm} and her ${g.length} young moved to ${homeName(F, a.at)}.`, { quiet: pid !== 0 }); }
          break;
        }
        if (a.k === 'tractor') {
          const x = { k: 'coop', tr: 1, L: nextLetter(F), rb: 0, cl: CLEAN.max, cy: F.yr || yearOf(st.t), gt: st.t };
          F.lot[a.at] = x;
          ev(st, 'build', pid, `${me} built a chicken tractor (tractor ${x.L}) ($${Bd.p}).`, { at: a.at, what: a.k });
          break;
        }
        const x = { k: a.k };
        if (a.k === 'coop' || a.k === 'brooder' || a.k === 'shed') x.lock = 0;
        if (a.k === 'coop') { x.L = nextLetter(F); x.rb = 0; x.cl = CLEAN.max; x.cy = F.yr || yearOf(st.t); }
        if (a.k === 'run') { x.own = a.own || runOwners(F, a.at)[0]; x.net = 0; }
        if (a.k === 'trap') x.armed = 1;
        if (a.k === 'incubator') x.inc = 0;
        F.lot[a.at] = x;
        if (a.k === 'pond' && F.wet && F.wet.indexOf(a.at) >= 0) F.wet = F.wet.filter(k => k !== a.at);   // the pond takes the water
        ev(st, 'build', pid, `${me} built ${an(Bd.n).toLowerCase()} ${Bd.n.toLowerCase()}${a.k === 'run' ? ' for coop ' + homeLetter(F, x.own) : a.k === 'coop' ? ' (coop ' + x.L + ')' : ''} ($${Bd.p}).`, { at: a.at, what: a.k });
        break;
      }
      case 'up': {
        const U = UP[a.k], x = F.lot[a.at];
        money(F, -U.p, 'build');
        if (a.k === 'repair') { const w = defWords(F, a.at); delete x.dm; ev(st, 'build', pid, `${me} repaired ${w} ($${U.p}).`, { at: a.at, what: a.k }); break; }
        if (a.k === 'reset') x.armed = 1; else x[a.k] = 1;
        ev(st, 'build', pid, `${me}: ${a.k === 'reset' ? 'reset a trap' : U.n.toLowerCase() + ' on a ' + tileWord(x)} ($${U.p}).`, { at: a.at, what: a.k });
        break;
      }
      case 'clear': {
        const x = F.lot[a.at];
        delete F.lot[a.at];
        if (x.k === 'coop') for (const k in F.lot) if (F.lot[k].k === 'run' && F.lot[k].own === a.at) delete F.lot[k];
        if (F.feed > storeCap(F)) { ev(st, 'build', pid, `${F.feed - storeCap(F)} bags of feed had nowhere to go and were thrown out.`); F.feed = storeCap(F); }
        ev(st, 'build', pid, `${me} cleared away a ${tileWord(x)}${x.k === 'coop' && !x.tr ? ' and its runs' : ''}.`, { at: a.at, what: 'clear' });
        break;
      }
      case 'animal': {
        const An = ANIMALS[a.k]; money(F, -An.p, 'birds');
        const used = {}; for (const G of st.farms) { if (G.cat) used[G.cat.nm] = 1; if (G.dog) used[G.dog.nm] = 1; }
        const start = (st.seed + F.id * 3 + st.t) >>> 0;
        let nm = An.names[start % An.names.length];
        for (let i = 0; i < An.names.length; i++) { const n = An.names[(start + i) % An.names.length]; if (!used[n]) { nm = n; break; } }
        F[a.k] = a.k === 'dog' ? { nm, tr: 0, t: st.t } : { nm, t: st.t };
        ev(st, 'animal', pid, a.k === 'dog' ? `${me} bought a farm dog pup from the trader, ${nm} ($${An.p}). ${ANIMALS.dog.train} lessons, and the pup leaves the hens alone.` : `${me} bought a barn cat from the trader, ${nm} ($${An.p}). A barn cat keeps the rats down.`, { quiet: pid !== 0, what: a.k, nm });
        break;
      }
      case 'train': {
        F.pets++; F.dog.tr = (F.dog.tr || 0) + 1;
        ev(st, 'train', pid, trained(F) ? `${F.dog.nm} learned to leave the hens alone: trained, and on guard round the kennel now.` : `You spent a visit training ${F.dog.nm}. One more lesson and the pup leaves the hens alone.`, { quiet: pid !== 0 });
        break;
      }
      case 'tracks': {
        F.pets++;
        const N = F.next, c = clueOf(F, N.edge, laneOf(N));
        N.clue = c.range;
        ev(st, 'tracks', pid, `You walked ${EDGE_N[N.edge]} looking for tracks: the ${PRED[N.type].n.toLowerCase()} will come in ${c.words}.`, { quiet: pid !== 0 });
        break;
      }
      case 'tractor': {
        const x = F.lot[a.at]; delete F.lot[a.at];
        x.cl = CLEAN.max; x.cy = F.yr || yearOf(st.t); x.od = 0; x.ct = st.t; x.mv = st.t; x.gt = st.t; delete x.rats; delete x.sh; delete x.dm;
        F.lot[a.to] = x;
        for (const b of F.birds) if (b.h === a.at) b.h = a.to;
        if (F.nest[a.at]) { F.nest[a.to] = F.nest[a.at]; delete F.nest[a.at]; }
        ev(st, 'build', pid, `${me} moved tractor ${x.L} to fresh grass: its birds forage there and eat less feed.`, { at: a.to, from: a.at, what: 'tractor' });
        break;
      }
      case 'move': {
        let nc = 0;
        for (const id of a.ids) { const b = bird(id); b.h = a.to; if (b.fm && a.ids.indexOf(b.fm) < 0) delete b.fm; blog(b, st.t, `moved to ${homeName(F, a.to)}`); for (const c of F.birds) if (c.m === b.id) { c.h = a.to; nc++; } }
        ev(st, 'move', pid, `${me} moved ${a.ids.length} bird${a.ids.length > 1 ? 's' : ''}${nc ? ` and ${nc} chick${nc > 1 ? 's' : ''}` : ''} to ${homeName(F, a.to)}.`, { quiet: pid !== 0 });
        break;
      }
      case 'pet': {
        const b = bird(a.id); F.pets++; b.pt = st.t;
        const was = b.c; b.c = Math.min(HEARTS, b.c + (has(b, 'timid') ? 2 : 1));
        if (b.c >= 4 && was < 4) blog(b, st.t, 'became your friend');
        ev(st, 'pet', pid, `You spent some time with ${b.nm}. ${b.s === 'c' ? (b.c >= 4 ? 'It peeps when it sees you now.' : 'It stops hiding from you.') : b.s === 'r' ? (b.c >= 4 ? 'He eats from your hand now.' : 'He stops eyeing your boots.') : (b.c >= 4 ? 'She follows you around now.' : 'She settles a little.')}`, { quiet: pid !== 0, who: [b.nm], bird: b.id });
        break;
      }
      case 'name': { const b = bird(a.id), old = b.nm; b.nm = a.nm.trim(); (F.used || (F.used = [])).push(b.nm); blog(b, st.t, `was named ${b.nm}${old && old !== b.nm ? ' (was ' + old + ')' : ''}`); break; }
      case 'keep': { const b = bird(a.id); b.pet = 1; mcAdd(F, 'pet'); blog(b, st.t, 'retired as a pet'); ev(st, 'keep', pid, `${b.nm} stays on as a pet. She keeps ${homeName(F, b.h)} calm.`, { quiet: pid !== 0, who: [b.nm] }); break; }
      case 'process': {
        const b = bird(a.id), v = processValue(b);
        // a warned listing taken home and processed was on offer this season too, and nobody bought it
        if (b.fs && b.lw != null && st.px) st.px.tally.listed[kindOf(b)]++;
        for (const c of F.birds) if (c.m === b.id) delete c.m;
        F.birds.splice(F.birds.indexOf(b), 1); F.stats.processed++;
        money(F, v, 'birds');
        ev(st, 'process', pid, `${me} processed ${b.nm}${b.eg ? ` (${b.eg} eggs in her life)` : ''}${b.s === 'r' && b.kids ? ` (father of ${b.kids} chick${b.kids > 1 ? 's' : ''})` : ''} ($${v}).`, { quiet: pid !== 0, who: [b.nm] });
        break;
      }
      case 'sit': {
        const b = bird(a.id), got = takeFertile(F, a.lot, a.n, true);
        b.sit = (b.sit || 0) + a.n; b.clutch = mergeClutch(b.clutch || [], got);
        blog(b, st.t, `sat on ${b.sit} eggs${clutchWords(got, b)}`);
        ev(st, 'sit', pid, `${b.nm} is sitting on ${b.sit} eggs${clutchWords(got, b)}. They hatch tonight, if they hatch.`, { at: b.h, who: [b.nm] });
        break;
      }
      case 'inc': {
        const x = F.lot[a.at], got = takeFertile(F, a.lot, a.n);
        x.inc = (x.inc || 0) + a.n; x.clutch = mergeClutch(x.clutch || [], got);
        ev(st, 'sit', pid, `${me} put ${a.n} eggs in the incubator${clutchWords(got, null)}. They hatch tonight, if they hatch.`, { at: a.at });
        break;
      }
      case 'mother': {
        const hen = bird(a.id), got = a.ids.map(bird);
        for (const c of got) { underWing(c, hen); blog(c, st.t, `went under ${hen.nm}'s wing in coop ${homeLetter(F, hen.h)}`); }
        blog(hen, st.t, `took ${andList(markAll(got))} under her wing`);
        ev(st, 'mother', pid, `${hen.nm} took ${andList(markAll(got))} under her wing in coop ${homeLetter(F, hen.h)}: ${chicksOf(F, hen).length} chick${chicksOf(F, hen).length > 1 ? 's' : ''} to raise, no brooder needed.`, { quiet: pid !== 0, who: markAll(got), at: hen.h });
        break;
      }
      case 'unbrood': { const b = bird(a.id); b.br = 0; b.sit = 0; delete b.clutch; blog(b, st.t, 'was lifted off the nest'); ev(st, 'unbrood', pid, `You lifted ${b.nm} off the nest: she lays again tonight.`, { quiet: pid !== 0, who: [b.nm] }); break; }
      case 'plan': {
        if (a.hatch) delete F.noh; else { F.noh = 1; for (const b of F.birds) if (b.br && !b.sit) { b.br = 0; blog(b, st.t, 'was lifted off the nest'); } }
        ev(st, 'plan', pid, a.hatch ? 'Hatching again: a broody hen waits for eggs.' : 'No hatching: broody hens are lifted off the nest and go on laying. Nothing hatches unless you set eggs.', { quiet: pid !== 0 });
        break;
      }
      case 'settle': { const h = bird(a.id), y = youngOf(F, h); for (const b of y) delete b.fm; ev(st, 'settle', pid, `${andList(markAll(y))} settled in ${homeName(F, h.h)}.`, { quiet: pid !== 0, who: markAll(y) }); break; }
      case 'mark': {
        // a listing: the other farms see it at market, at the asking price; take it off sale any time
        const got = a.ids.map(bird);
        for (const b of got) {
          if (a.on === false) { delete b.fs; delete b.ask; delete b.lt; delete b.lw; continue; }
          const was = b.fs ? b.ask : null;
          b.fs = 1; b.ask = a.p || b.ask || suggestPrice(st, b).p; if (b.lt == null) b.lt = st.t;
          if (was == null) blog(b, st.t, `put up for sale at market, asking $${b.ask}`); else if (was !== b.ask) blog(b, st.t, `price changed from $${was} to $${b.ask}`);
        }
        ev(st, 'mark', pid, a.on === false ? `${andList(markAll(got))} ${got.length > 1 ? 'are' : 'is'} no longer for sale.` : `${got.map(b => `${b.nm} ($${b.ask})`).join(', ')} ${got.length > 1 ? 'are' : 'is'} for sale at market: other farms can buy ${got.length > 1 ? 'them' : heOf(got[0]) === 'he' ? 'him' : heOf(got[0]) === 'she' ? 'her' : 'it'} on their trip.`, { quiet: pid !== 0, who: markAll(got) });
        break;
      }
      case 'buyBird': {
        // a bird from another farm: it keeps its name, looks, quirks and story
        const G = st.farms[a.from], b = G.birds.find(x => x.id === a.id), p = b.ask, T = F.trip, k = kindOf(b);
        changeHands(st, G, F, b, p, a.to != null ? bird(a.to) : null);
        T.cashOut += p; if (b.s === 'c') T.chicks++; else T.grown++;
        T.bought.push(`${b.nm} (from ${G.name})`);
        const what = `${b.nm}, ${aOr(BREED[b.b].n)} ${b.s === 'c' ? (isDuck(b) ? 'duckling' : 'chick') : b.s === 'r' ? (isDuck(b) ? 'drake' : 'rooster') : isDuck(b) ? 'duck' : 'hen'}`;
        ev(st, 'buyBird', pid, `${F.name} bought ${what}, from ${G.name} for $${p}.`, { quiet: pid !== 0, who: [b.nm] });
        ev(st, 'sold', G.id, `${F.name} bought ${b.nm} from you for $${p}.`, { quiet: G.id !== 0, who: [b.nm] });
        break;
      }
      case 'hire': {
        const Hp = HELP[a.k], taken = {};
        for (const G of st.farms) for (const x of G.help || []) taken[x.nm] = 1;
        const nm = Hp.names.find(n => !taken[n]) || Hp.names[(F.id + st.t) % Hp.names.length];
        (F.help = F.help || []).push({ k: a.k, nm, t: st.t });
        ev(st, 'hire', pid, `${me} hired ${nm} as ${aOr(Hp.n.toLowerCase())}, for $${Hp.wage} a season (paid with the bills).`, { quiet: pid !== 0, help: a.k, nm });
        break;
      }
      case 'clean': {
        const was = cleanOf(F, a.k), to = a.how === 'crew' ? CLEAN.crew : Math.round(a.score * 10) / 2;
        if (a.how === 'crew') money(F, -CLEAN.fee, 'upkeep');
        const now = cleanOut(st, F, a.k, to, a.how === 'self' && a.score >= 1);
        if (a.how === 'self' && a.score >= 1) mcAdd(F, 'spk');
        ev(st, 'clean', pid, a.how === 'crew' ? `The clean-out crew did coop ${F.lot[a.k].L} ($${CLEAN.fee}): ${cleanOf(F, a.k).word} (${now} of 5).` : `You cleaned out coop ${F.lot[a.k].L}: ${cleanOf(F, a.k).word} (${now} of 5)${now > was.lvl ? `, up from ${was.lvl}` : ''}${a.score >= 1 ? '. Sparkling: no dirt tonight' : ''}.`, { quiet: pid !== 0, at: a.k, how: a.how, lvl: now, was: was.lvl, score: a.score });
        break;
      }
      case 'collect': {
        const keys = a.k != null ? [a.k] : nestKeys(F), t = { n: 0, got: 0, cracked: 0 };
        for (const k of keys) { const r = collectHome(F, k, a.how === 'game' ? a.lost : null, COLLECT.all); t.n += r.n; t.got += r.got; t.cracked += r.cracked; }
        ev(st, 'collect', pid, `Collected ${t.got} of ${t.n} eggs${keys.length === 1 ? ` from ${homeName(F, keys[0])}` : ''}${t.cracked ? ` · ${t.cracked} cracked` : ''}.`, Object.assign({ quiet: pid !== 0, how: a.how, at: a.k || null }, t));
        break;
      }
      case 'fire': {
        const x = helpOf(F, a.k); F.help = F.help.filter(y => y !== x);
        ev(st, 'hire', pid, `${me} let ${x.nm} go, with thanks.`, { quiet: pid !== 0, help: a.k, nm: x.nm });
        break;
      }
      case 'land': {
        money(F, -STRIP_P, 'build'); F.strip = true; F.H += STRIP_ROWS;
        ev(st, 'land', pid, `${me} bought the back strip of the field: 2 more rows of land ($${STRIP_P}).`, { big: pid === 0 });
        break;
      }
      case 'school': {
        const L = SCHOOL[a.what], got = { r: [], h: [] }, names = [];
        money(F, -a.ids.length * L.p, 'upkeep');
        for (const id of a.ids) {
          const b = bird(id); names.push(b.nm);
          if (a.what === 'sex') { b.sx = rnd(st) < 0.5 ? 'r' : 'h'; got[b.sx].push(b.nm); blog(b, st.t, `was vent-sexed at chick school: a ${b.sx === 'r' ? 'cockerel' : 'pullet'}`); }
          else if (a.what === 'vax') { b.vx = 1; blog(b, st.t, 'was vaccinated at chick school'); }
          else {
            const k = a.lesson || (b.sx === 'h' ? 'mother' : 'guard'), Ls = LESSONS[k];
            b.les = k; b.q = b.q.filter(q => (Ls.drop || []).indexOf(q) < 0); b.q.push(Ls.q); mcAdd(F, 'les');
            blog(b, st.t, { mother: 'learned to mother at chick school', guard: 'learned to guard at chick school' }[k] || `learned ${Ls.n.toLowerCase()} at chick school`);
          }
        }
        const lk = a.what === 'train' ? a.lesson || (bird(a.ids[0]).sx === 'h' ? 'mother' : 'guard') : '';
        const lesN = lk ? ({ mother: 'to mother', guard: 'to guard' }[lk] || LESSONS[lk].n) : '';
        const txt = a.what === 'sex' ? `Chick school sexed ${a.ids.length} chick${a.ids.length > 1 ? 's' : ''} ($${a.ids.length * L.p}): ${got.h.length ? andList(got.h) + (got.h.length > 1 ? ' are pullets' : ' is a pullet') : 'no pullets'}${got.r.length ? `, ${andList(got.r)} ${got.r.length > 1 ? 'are cockerels' : 'is a cockerel'}` : ''}.`
          : a.what === 'vax' ? `Chick school vaccinated ${andList(names)} ($${a.ids.length * L.p}): never ill.` : `${andList(names)} learned ${lesN.toLowerCase()} at chick school (${a.ids.length} × $${L.p} = $${a.ids.length * L.p}).`;
        ev(st, 'school', pid, txt, { quiet: pid !== 0, who: names });
        break;
      }
      case 'sign': {
        const c = ctrOf(st, a.k), C = CONTRACTS[a.k]; c.sign.push(pid);
        ev(st, 'sign', pid, `${me} signed up for the ${C.i} ${C.n} (${SEASONS[c.due % 4]}).`, { quiet: pid === 0, ck: a.k });
        break;
      }
      case 'buyFarm': {
        const d = st.deals.list[a.i], G = d.lot;
        money(F, -d.p, 'farms');
        if (!F.used) F.used = [];
        for (const b of G.birds) { if (F.used.indexOf(b.nm) >= 0 || allBirdsOf(F).some(x => x.nm === b.nm)) { let n = 2; while (F.used.indexOf(`${b.nm} ${n}`) >= 0) n++; b.nm = `${b.nm} ${n}`; } F.used.push(b.nm); }
        F.away = pickLot(G); F.at = F.at || 0;
        F.farm2 = { nm: d.nm, k: d.k, t: st.t, p: d.p, fixed: null };
        const p0 = fixProgress(st, F); F.farm2.n0 = p0 ? p0.need : 0;
        d.sold = 1; d.lot = null;
        mcAdd(F, 'fb');
        const Tr = TROUBLES[d.k];
        ev(st, 'buyfarm', pid, `${me} bought ${d.nm} ($${d.p}): ${Tr.n.toLowerCase()}. ${Tr.fix}.`, { big: pid === 0, quiet: pid !== 0, trouble: d.k });
        break;
      }
      case 'farm': { swapLots(F); break; }
      case 'drain': {
        money(F, -DRAIN_P, 'build'); F.wet = F.wet.filter(k => k !== a.at);
        ev(st, 'build', pid, `${me} drained a wet square${F.farm2 ? ' at ' + F.farm2.nm : ''} ($${DRAIN_P})${F.wet.length ? `: ${F.wet.length} to go` : ''}.`, { at: a.at, what: 'drain', quiet: pid !== 0 });
        break;
      }
      case 'seed': {
        money(F, -SEED_P, 'build'); F.bare = F.bare.filter(k => k !== a.at);
        ev(st, 'build', pid, `${me} reseeded a bare square${F.farm2 ? ' at ' + F.farm2.nm : ''} ($${SEED_P})${F.bare.length ? `: ${F.bare.length} to go` : ''}.`, { at: a.at, what: 'seed', quiet: pid !== 0 });
        break;
      }
      case 'haul': {
        const got = a.ids.map(bird), where = F.at ? 'home' : F.farm2.nm;
        for (const b of got) { F.birds.splice(F.birds.indexOf(b), 1); delete b.fs; delete b.ask; delete b.lt; delete b.lw; b.h = null; }
        swapLots(F);
        for (const b of got) { F.birds.push(b); placeBird(F, b); blog(b, st.t, `moved to ${where === 'home' ? 'the home farm' : where}`); }
        swapLots(F);
        ev(st, 'move', pid, `${me} took ${andList(markAll(got))} ${where === 'home' ? 'home' : 'to ' + where}.`, { quiet: pid !== 0, who: markAll(got) });
        break;
      }
      case 'sellFarm': {
        const v = farm2Value(st, F), f = F.farm2;
        goHome(F);
        delete F.away; delete F.farm2; F.at = 0;
        money(F, v, 'farms'); mcAdd(F, 'fs');
        ev(st, 'sellfarm', pid, `${me} sold ${f.nm} for $${v}${f.fixed != null ? ', a proper farm again' : ''}.`, { quiet: pid !== 0 });
        break;
      }
      case 'enter': { F.entries = a.ids.slice(); ev(st, 'enter', pid, `${me} packed the crate for the fair.`, { quiet: true }); break; }
      case 'fairgame': {
        const G = FAIR_GAMES[a.g], pts = a.skip ? -1 : clamp(Math.round(+a.pts || 0), 0, FAIRG_MAX);
        F.fg = F.fg || {}; F.fg[a.g] = pts;
        if (FAIRG_KEYS.every(g => F.fg[g] === FAIRG_MAX)) { const m = F.mc || (F.mc = {}); m.fg3 = 1; }
        ev(st, 'fairgame', pid, a.skip ? `${me} skipped ${G.w}: no points for the ${CLASSES[G.cls].n.toLowerCase()} entry.` : `${me} played ${G.w}: +${pts} for the ${CLASSES[G.cls].n.toLowerCase()} entry.`, { quiet: true, g: a.g, pts: Math.max(0, pts) });
        break;
      }
      case 'go': {
        // eggs still in the nest boxes are grabbed on the way out, all at once (1 in COLLECT.all cracks)
        if (nestN(F)) { const r = collectAll(F, nestKeys(F), COLLECT.all); ev(st, 'collect', pid, `On the way to market you collected ${r.got} of ${r.n} eggs from the nest boxes${r.cracked ? ` · ${r.cracked} cracked in the rush` : ''}.`, Object.assign({ quiet: pid !== 0, how: 'all' }, r)); }
        F.trip = { bags: 0, chicks: 0, grown: 0, bought: [], sold: [], cashIn: 0, cashOut: 0 }; ev(st, 'go', pid, `${me} drove to the market.`, { quiet: true }); break;
      }
      case 'back': {
        const T = F.trip; F.trip = null; F.tripped = true;
        // birds bought by name (from the other farms) first, then the trader's and the feed by count, so a name never
        // sits next to another bird's kind ("1 easter egger hen, Mochi")
        const got = T.bought.filter(x => /\(from /.test(x)).concat(T.bought.filter(x => !/\(from /.test(x)));
        ev(st, 'back', pid, `${me} came home from market${T.sold.length ? ', sold ' + T.sold.join(', ') : ''}${got.length ? (T.sold.length ? ' and' : ',') + ' bought ' + got.join(', ') : ''}.`, { trip: T, quiet: !T.sold.length && !T.bought.length });
        break;
      }
      case 'buy': {
        const T = F.trip;
        if (a.item === 'feed') { const bp = bagPrice(st); money(F, -a.n * bp, 'feed'); F.feed += a.n; T.bags += a.n; T.cashOut += a.n * bp; T.bought.push(`${a.n} bag${a.n > 1 ? 's' : ''} of feed`); break; }
        const p = a.n * buyPrice(st, a.item, a.breed), tk = a.breed === 'duck' ? 'duck' : a.item === 'chick' ? 'chick' : a.item === 'rooster' ? 'roo' : 'hen';
        if (st.px) { st.px.tally.bought[tk] += a.n; st.px.tally.paid[tk] += p; }
        money(F, -p, 'stock'); M.stock[a.item][a.breed] -= a.n; F.stats.bought += a.n; T.cashOut += p;
        const got = [];
        if (a.item === 'chick') {
          T.chicks += a.n;
          const hen = a.to != null ? bird(a.to) : null;
          for (let i = 0; i < a.n; i++) { const bk = hen ? hen.h : tilesOf(F, 'brooder').find(k => birdsIn(F, k).length < BROOD_MAX); const c = newBird(st, F, { b: a.breed, s: 'c', a: 0, h: bk, from: `bought as a chick, ${when(st.t)}` }); if (hen) { underWing(c, hen); blog(c, st.t, `went under ${hen.nm}'s wing`); } got.push(c); }
          if (hen) { blog(hen, st.t, `took ${andList(markAll(got))} under her wing`); T.bought.push(`${a.n} ${BREED[a.breed].n.toLowerCase()} chick${a.n > 1 ? 's' : ''} for ${hen.nm} to raise`); ev(st, 'buy', pid, `${me} brought home ${andList(markAll(got))} for ${hen.nm} to raise in coop ${homeLetter(F, hen.h)}.`, { quiet: true, who: markAll(got) }); break; }
        } else {
          T.grown += a.n;
          for (let i = 0; i < a.n; i++) { const b = newBird(st, F, { b: a.breed, s: a.item === 'rooster' ? 'r' : 'h', a: a.item === 'pullet' ? 1 : 3, h: null, c: 1, from: `bought at market, ${when(st.t)}` }); placeBird(F, b); got.push(b); }
        }
        T.bought.push(BREED[a.breed].duck ? `${a.n} ${{ hen: 'duck', rooster: 'drake', chick: 'duckling', pullet: 'young duck' }[a.item]}${a.n > 1 ? 's' : ''}` : `${a.n} ${BREED[a.breed].n.toLowerCase()} ${a.item}${a.n > 1 ? 's' : ''}`);
        ev(st, 'buy', pid, `${me} brought home ${andList(markAll(got))}.`, { quiet: true, who: markAll(got) });
        break;
      }
      case 'stall': {
        const T = F.trip, S = M.stall, L = S.left, b = a.id != null ? bird(a.id) : null, wn = when(st.t);
        const pay = (p, what, cat) => { money(F, -p, cat || 'stock'); T.cashOut += p; T.bought.push(what); };
        if (a.what === 'pullet') {
          const x = newBird(st, F, { b: 'marans', s: 'h', a: 1, h: null, c: 1, from: `bought from the travelling trader, ${wn}` }); placeBird(F, x);
          L.pullet--; T.grown++; F.stats.bought++; pay(STALL_P.pullet, 'a Marans pullet');
          ev(st, 'stall', pid, `${me} bought ${x.nm}, a Marans pullet, from the travelling trader.`, { quiet: pid !== 0, who: [x.nm] });
        } else if (a.what === 'eggs') {
          F.eggs.f.push({ dam: 0, damNm: `the trader's ${BREED[S.eggs].n}`, damB: S.eggs, sire: 0, sireNm: `the trader's ${BREED[S.eggs].n}`, sireB: S.eggs, n: STALL_P.box, ck: 'trader', g: ['', '', '', ''] });
          L.eggs--; pay(STALL_P.eggs, `${STALL_P.box} ${BREED[S.eggs].n} hatching eggs`);
          ev(st, 'stall', pid, `${me} bought a box of ${STALL_P.box} ${BREED[S.eggs].n} hatching eggs from the travelling trader. Set them tonight, or they spoil.`, { quiet: pid !== 0 });
        } else if (a.what === 'chick') {
          const got = [];
          for (let i = 0; i < a.n; i++) {
            const hen = a.to != null ? bird(a.to) : null, bk = hen ? hen.h : tilesOf(F, 'brooder').find(k => birdsIn(F, k).length < BROOD_MAX);
            const c = newBird(st, F, { b: S.br, s: 'c', a: 0, h: bk, from: `bought as a chick at chick days, ${wn}` }); c.sx = 'h'; blog(c, st.t, 'sexed at the hatchery: a pullet'); if (hen) { underWing(c, hen); blog(c, st.t, `went under ${hen.nm}'s wing`); } got.push(c);
          }
          L.chick -= a.n; T.chicks += a.n; F.stats.bought += a.n; pay(a.n * (BUY.chick[S.br] + STALL_P.chickUp), `${a.n} ${BREED[S.br].n} pullet chick${a.n > 1 ? 's' : ''}`);
          ev(st, 'stall', pid, `${me} brought home ${andList(markAll(got))}: pullet chicks from chick days${a.to != null ? `, for ${bird(a.to).nm} to raise` : ''}.`, { quiet: pid !== 0, who: markAll(got) });
        } else if (a.what === 'swap') {
          for (const c of F.birds) if (c.m === b.id) delete c.m;
          F.birds.splice(F.birds.indexOf(b), 1);
          const x = newBird(st, F, { b: S.br, s: 'h', a: 1, h: null, c: 1, from: `swapped for ${b.nm} at the swap meet, ${wn}` }); placeBird(F, x);
          L.swap--; T.grown++; T.sold.push(`${b.nm} (swapped)`); T.bought.push(`${aOr(BREED[S.br].n)} pullet from the swap meet`);
          ev(st, 'stall', pid, `${me} swapped ${b.nm} the ${BREED[b.b].n} rooster at the swap meet. In his place: ${x.nm}, ${aOr(BREED[S.br].n)} pullet.`, { quiet: pid !== 0, who: [x.nm] });
        } else if (a.what === 'feed') {
          F.feed += a.n; T.bags += a.n; L.feed -= a.n; pay(a.n * STALL_P.feed, `${a.n} bag${a.n > 1 ? 's' : ''} of mill feed`, 'feed');
        } else if (a.what === 'grain') {
          F.grain = 1; T.bags++; L.grain--; pay(STALL_P.grain, 'a sack of heritage grain', 'feed');
          ev(st, 'stall', pid, `${me} bought a sack of heritage grain at the mill: tonight each hen who lays lays ${GRAIN} more eggs.`, { quiet: pid !== 0 });
        } else if (a.what === 'groom') {
          b.gk = 1; L.groom--; blog(b, st.t, 'was washed, trimmed and polished for the fair');
          pay(STALL_P.groom, 'a grooming at the stall', 'upkeep');
          ev(st, 'stall', pid, `${me} groomed ${b.nm} for the fair (+1 show score).`, { quiet: pid !== 0, who: [b.nm] });
        }
        break;
      }
      case 'sellEggs': {
        const T = F.trip, pay = eatingSale(st, F, a.dz);
        takeEggs(F, a.dz * 12);
        money(F, pay, 'eggs'); T.cashIn += pay; T.sold.push(`${a.dz} dozen eggs`);
        break;
      }
      case 'sellHatch': {
        // up to HATCH_DZ dozen a season at the hatching price; past that the stall takes them as eating eggs
        const T = F.trip, full = Math.min(a.dz, Math.max(0, HATCH_DZ - F.hdz)), rest = a.dz - full;
        const pay = full * HATCH_P[a.kind] + eatingSale(st, F, rest);
        if (full) { soldDz(st, F, full); mcAdd(F, 'hd', full); }
        F.hdz += full;
        pullFrom(F.eggs.f.filter(x => chickBreed(x) === a.kind).sort((p, q) => q.n - p.n), a.dz * 12); dropEmpty(F);
        money(F, pay, 'eggs'); T.cashIn += pay; T.sold.push(`${a.dz} dozen ${BREED[a.kind].n} hatching eggs`);
        ev(st, 'hatchsale', pid, `${me} sold ${a.dz} dozen ${BREED[a.kind].n} hatching eggs ($${pay})${full < a.dz ? `, ${rest} of them as eating eggs: the stall had all the hatching eggs it wanted` : ''}.`, { quiet: pid !== 0 });
        break;
      }
      case 'sellColour': {
        // up to COLOUR_DZ colour dozens a season at the eating price plus the colour's premium; past that, the eating price
        const T = F.trip, duck = a.kind === 'duck', full = duck ? (F.ddz || 0) < DUCK_DZ : (F.cdz || 0) < COLOUR_DZ, eat = eggPrice(st);
        if (a.kind === 'rainbow') for (const col of rainbowOf(F)) takeColour(F, col, 12 / RAINBOW); else takeColour(F, a.kind, 12);
        const pay = full ? eat + COLOUR_P[a.kind] : eatingSale(st, F, 1);
        if (full && duck) F.ddz = (F.ddz || 0) + 1; else if (full) F.cdz = (F.cdz || 0) + 1;
        if (full) { F.cx = (F.cx || 0) + 1; soldDz(st, F, 1); }   // the restaurant contract counts premium dozens
        if (a.kind === 'rainbow') mcAdd(F, 'rbw'); else if (!duck) mcAdd(F, 'col');
        const nm = a.kind === 'rainbow' ? 'rainbow' : EGG_COL[a.kind].n;
        money(F, pay, 'eggs'); T.cashIn += pay; T.sold.push(`a dozen ${nm} eggs`);
        ev(st, 'coloursale', pid, `${me} sold a dozen ${nm} eggs ($${pay}${full ? ` = $${eat} + $${COLOUR_P[a.kind]} for ${duck ? 'duck eggs' : 'the colour'}` : `, the eating price: the stall had all the ${duck ? 'duck' : 'colour'} eggs it wanted`}).`, { quiet: pid !== 0 });
        break;
      }
      case 'sellBest': {
        // a sure sale for every bird picked: the town for chicks hatched here, a farm looking for one, else the dealer
        const T = F.trip, O = offers(st, pid, a.ids), by = {};
        for (const o of O.list) {
          const b = bird(o.id), nm = b.nm, k = kindOf(b); (by[o.to] = by[o.to] || { p: 0, nm: [] }).p += o.p; by[o.to].nm.push(nm);
          if (typeof o.to === 'number') { const G = st.farms[o.to], w = M.wants.find(x => x.f === o.to && x.k === k); w.n--; changeHands(st, F, G, b, o.p, null); }
          else {
            for (const c of F.birds) if (c.m === b.id) delete c.m;
            F.birds.splice(F.birds.indexOf(b), 1); F.stats.sold++; money(F, o.p, 'birds');
            if (o.to === 'town') { F.chs = (F.chs || 0) + 1; F.stats.chicks = (F.stats.chicks || 0) + 1; }
          }
        }
        T.cashIn += O.total; T.sold.push(andList(O.list.length <= 4 ? Object.keys(by).reduce((x, k) => x.concat(by[k].nm), []) : [`${O.list.length} birds`]));
        const line = Object.keys(by).map(k => `${by[k].nm.length <= 4 ? andList(by[k].nm) : by[k].nm.length + ' birds'} to ${k === 'town' ? 'townsfolk' : k === 'dealer' ? 'the dealer' : st.farms[k].name} ($${by[k].p})`).join(', ');
        ev(st, 'soldbest', pid, `${me} sold ${line}.`, { quiet: pid !== 0, by, total: O.total });
        break;
      }
      case 'sellBirds': {
        const T = F.trip; let pay = 0; const names = [];
        for (const id of a.ids) {
          const b = bird(id); if (!b) continue;
          pay += dealerPrice(st, b); names.push(b.nm);
          for (const c of F.birds) if (c.m === b.id) delete c.m;
          F.birds.splice(F.birds.indexOf(b), 1); F.stats.sold++;
        }
        money(F, pay, 'birds'); T.cashIn += pay; T.sold.push(andList(names));
        break;
      }
    }
    if (!F.bot && !st.over) { fixCheck(st, F); msCheck(st, F); }
    if (!st.over && st.acts >= MAX_ACTS && a.t !== 'end') {
      // a stuck farm can never stall the season: it pays what it can
      if (F.trip) { F.trip = null; F.tripped = true; }
      F.bill = { feed: 0, bedSkip: [], vetPaid: [], landPaid: false, paid: [], skipped: [] }; F.owed += LAND + LATE; goHome(F);
      st.turn++; st.acts = 0; if (st.turn >= st.order.length) night(st);
    }
    return st;
  }

  function result(st) { if (!st.final) return null; return { order: st.final, winner: st.final[0].f }; }
  return {
    PLACE, placeOf, placeAt, placeWords, growth, units, PEN_ROOM, penWhy, youngOf, familyOf, CHICK_WANT, CHICK_P, townLeft, townPrice, wantsOf, demandFor, offers,
    POND_ROOM, POND_WATER, DUCK_HATCH, DUCK_DZ, ponds, pondHomes, allHomes, pondRoom, homeName, isDuck, isPond,
    PURE, EGG_COL, COLOUR_P, COLOUR_DZ, RAINBOW, eggCol, eggColours, rainbowOf, feedUnits,
    SEASONS, W, H0, STRIP_P, STRIP_ROWS, BREED, BREEDS, ALL_BREEDS, HATCH_P, HATCH_DZ, crossOf, quirkOf, fertN, eggLots, hatchKinds, chickBreed, lotKey, sireOf, SEASON_LAY, QUIRKS, QUIRK_KEYS, BUILD, BUILD_KEYS, UP, MAX_RUNS, COOP_ROOM, RUN_ROOM, COOP_BAGS, SHED_BAGS,
    BAG_UNITS, BAG_P, NEIGHBOUR_BAG, BROOD_MAX, INC_MAX, SIT_MAX, TRUCK, EGG_P, EGG_LOW, DEMAND, STOCK, BUY, SELL, PRED, FOX_TAKES, CLASSES, PRIZE, BIS, OLD, GARDEN_UNITS,
    HEARTS, PETS, COMFORT, HEART_LAY, BEDDING, VET, LAND, LATE, PROCESS, PROCESS_OLD,
    MOTHER_MAX, motherly, canMother, chicksOf, guardOf, motherWhy, mothering,
    PX_KEYS, PX_N, PX_MIN, PX_MAX, baseValue, buyPrice, bagPrice, dealerPrice, suggestPrice, forSale, pxSnap, kindOf, catOf, worthWords,
    NAME_POOLS: { hen: HEN_NAMES, roo: ROO_NAMES, chick: CHICK_NAMES, duck: DUCK_NAMES, drake: DRAKE_NAMES }, LESSONS, LESSON_KEYS, TAUGHT, ringScore, ringRoll, bolts, HELP, HELP_KEYS, helpOf, wages, reminders,
    SCHOOL, STALLS, STALL_KEYS, STALL_P, GRAIN, makeStall, squabblers, newGame, apply, check, actor, result, worth, worthParts, threats, wouldMeet, bills, billTotal, hungerVictims,
    key, rc, tile, near, tilesOf, runsOf, coops, homes, homeOf, homeAt, homeLetter, birdsIn, roomOf, storeCap, brooderRoom, feedNeed, gardenUnits, runOwners,
    CLEAN, cleanOf, dirtTonight: (st, F, k) => { const H = homeOf(F, k); return H && !H.pond ? dirtOf(st, F, H, false) : 0; }, ratsDrawn, eggTotal, allEggs, COLLECT, nestN, nestKeys, nestPiles, crackPreview, totalBirds, birdName, stageOf, showScore, showParts, FAIR_GAMES, FAIRG_KEYS, FAIRG_MAX, fairGameFor, birdValue, processValue, eggsOf, fairClass, isFair, slotsUsed, eggPrice, freeRoom, entriesOf, bestFor, adult, has,
    seasonName, yearOf, when,
    CONTRACTS, CTR_KEYS, SIGN_MAX, ctrScore, ctrSeen, ctrShort, ctrOf, signedN,
    EDGES, EDGE_N, EDGE_FROM, laneCount, laneOf, laneSteps, clueOf, wayIn, defence, defWords, placeName, dogReach, kennelOf, trained, isTractor, REPAIR, LOCK_HP, TRACTOR_ROOM, ANIMALS, RATS, netOk, lockOk, fenceOk, freshGrass, tileWord, nestRaiders,
    ETERNAL_END, TROUBLES, TROUBLE_KEYS, FARM2_LAND, DRAIN_P, SEED_P, FARM2_FENCES, makeDeal, fixProgress, farm2Value, otherLot, homeLot, secondLot, allBirdsOf, lotFeed, lotCap,
    MILESTONES, MS_GROUPS, msProgress, msNear, msCheck, story
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CM;
