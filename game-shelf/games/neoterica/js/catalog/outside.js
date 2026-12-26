/* Neoterica catalog: the world outside the lab. Buyers, government agencies, seasons, leaks, witnesses,
   what buyers do with inventions (afterlife stories), and the outside-world events. All names are made up.
   Mechanics live in js/outside.js (Out). See docs/catalog-guide.md. */
(function (D) {
  /* ---------- seasons: 3 generations each ---------- */
  D.SEASONS = [
    { name: 'Spring', icon: '🌱', want: { agri: 0.2, water: 0.1 }, why: { agri: 'farmers are planting', water: 'fields need watering' } },
    { name: 'Summer', icon: '☀️', want: { water: 0.25, energy: 0.1, thermal: -0.15 }, why: { water: 'it is a dry summer', energy: 'everyone runs fans', thermal: 'nobody needs heat in summer' } },
    { name: 'Autumn', icon: '🍂', want: { agri: 0.15, medicine: 0.15 }, why: { agri: 'it is harvest time', medicine: 'cough season is starting' } },
    { name: 'Winter', icon: '❄️', want: { thermal: 0.3, medicine: 0.1, agri: -0.1 }, why: { thermal: 'winter is here and homes are cold', medicine: 'winter colds are going around', agri: 'nothing grows in winter' } }
  ];
  /* what each line is for, in kid words (used in the Market Board's one-line reasons) */
  D.CAT_USE = { water: 'pumps and pipes', thermal: 'heaters', agri: 'farm tools', medicine: 'medicines', materials: 'building stuff', energy: 'power cells', mech: 'machines', chem: 'chemicals', social: 'ways to live together' };
  /* risk: could the invention be misused? 0 harmless 🟢, 1 could be misused 🟡, 2 dangerous 🔴 (tier adds to it) */
  D.RISK_BASE = { water: 0, thermal: 0, agri: 0, medicine: 0, materials: 1, energy: 1, mech: 1, chem: 1, social: 0 };
  D.RISK = [['🟢', 'Harmless', 'Hard to use for harm.'], ['🟡', 'Could be misused', 'In the wrong hands it could hurt people.'], ['🔴', 'Dangerous', 'Could be turned into a weapon.']];
  D.INTENT = { good: ['🙂', 'Good', 'Uses inventions to help people.'], neutral: ['😐', 'Business', 'Wants a profit. Usually harmless.'], shady: ['😈', 'Shady', 'Might sell it on or use it for crime.'], dangerous: ['😈', 'Dangerous', 'Might build weapons with it.'] };

  /* ---------- the government agencies (all made up) ---------- */
  D.AGENCIES = {
    bureau: { name: 'Bureau of Inventions', short: 'Bureau', icon: '📑', cares: 'Patents and registration. Unregistered blueprints make them twitchy.', act: 'They block all your sales and seize your out-tray.' },
    osr:    { name: 'Office of Strategic Research', short: 'Strategic Office', icon: '🕶️', cares: 'Powerful inventions that could become weapons. Pays very well. Hates being refused.', act: 'They take the tank “for national safety”.' },
    health: { name: 'Health Safety Board', short: 'Health Board', icon: '🩺', cares: 'The Germ Cabinet, sickness and anything that could spread.', act: 'They seal the lab as a health hazard.' },
    env:    { name: 'Environmental Agency', short: 'Env. Agency', icon: '🌿', cares: 'Water, smoke and chemicals leaking out of your lab.', act: 'They close the lab for pollution.' },
    tax:    { name: 'Tax Office', short: 'Tax Office', icon: '🧾', cares: 'Big earnings and money that does not add up.', act: 'They freeze your money and take a big share.' },
    secret: { name: 'The Quiet Committee', short: 'Committee', icon: '🗝️', cares: 'Nobody knows. They only come when the tank itself is noticed.', act: 'They come for the tank, or for a deal.', late: true }
  };
  D.AG_KEYS = Object.keys(D.AGENCIES);
  D.WATCH_STAGES = [
    [0, '😴', 'Not interested', 'They leave you alone. Sometimes a friendly offer.'],
    [25, '🤔', 'Curious', 'Letters and questions. Small fines are possible, but good contracts too.'],
    [50, '🧐', 'Suspicious', 'Surprise visits, paperwork with deadlines. They may take a blueprint, freeze cash or shut a machine.'],
    [75, '🚨', 'Investigating', 'Raids! Hide things before the door opens. Big fines. The Neoterics see the agents.'],
    [100, '⛔', 'Taking action', 'They act. This can end your game.']
  ];

  /* ---------- buyers: recurring characters with wants, habits and a memory of you ---------- */
  D.BUYERS = [
    { id: 'velda', name: 'Madame Velda Brisk', icon: '🧐', role: 'rich collector', wants: ['any'], minTier: 3, pay: 1.3, patience: 0.75, intent: 'neutral', hide: 1, say: 'Only the rare pieces interest me, darling.' },
    { id: 'gorrin', name: 'Gorrin Slate', icon: '🏭', role: 'stingy factory owner', wants: ['materials', 'energy', 'mech'], pay: 0.85, patience: 0.35, intent: 'neutral', hide: 0, say: 'Cheap and sturdy. Don’t waste my time.' },
    { id: 'gray', name: 'Mr. Pell, “a consultant”', icon: '🕶️', role: 'government buyer (Strategic Office)', wants: ['energy', 'materials', 'chem', 'mech'], pay: 1.55, patience: 0.6, intent: 'dangerous', hide: 2, agency: 'osr', say: 'My employer pays well and asks few questions.' },
    { id: 'tumble', name: 'Tumbletop Toys', icon: '🧸', role: 'toy company', wants: ['mech', 'energy', 'chem'], maxTier: 2, pay: 0.95, patience: 0.6, intent: 'good', hide: 0, say: 'Can a child play with it? Then we want it!' },
    { id: 'alder', name: 'Saint Alder Hospital', icon: '🏥', role: 'hospital', wants: ['medicine', 'water', 'thermal'], pay: 1.1, patience: 0.5, intent: 'good', hide: 0, agency: 'health', say: 'Our patients need this. Please be fair.' },
    { id: 'guild', name: 'The Tinkers’ Guild', icon: '🛠️', role: 'inventors’ guild', wants: ['any'], pay: 1.0, patience: 0.55, intent: 'good', hide: 0, fame: true, say: 'The Guild remembers who shares good work.' },
    { id: 'harrow', name: 'Harrow & Pike Shipping', icon: '📦', role: 'shipping firm', wants: ['water', 'thermal', 'mech', 'chem'], pay: 1.35, patience: 0.45, intent: 'shady', hide: 2, say: 'We ship anything, anywhere. Don’t ask where.' },
    { id: 'coop', name: 'Greenfield Farmers’ Co-op', icon: '🌾', role: 'farmers', wants: ['agri', 'water'], pay: 1.0, patience: 0.5, intent: 'good', hide: 0, say: 'Good for the soil, good for us.' },
    { id: 'ostra', name: 'Count Ostravan', icon: '🎩', role: 'foreign buyer', wants: ['any'], pay: 1.45, patience: 0.5, intent: 'dangerous', hide: 3, say: 'My country admires your genius. Name a price.' },
    { id: 'works', name: 'City Works Department', icon: '🏛️', role: 'the city', wants: ['water', 'social', 'materials', 'agri'], pay: 0.95, patience: 0.4, intent: 'good', hide: 0, say: 'Paperwork in triplicate, payment in thirty days. But honest.' },
    { id: 'quill', name: 'Quillfeather Press', icon: '📰', role: 'newspaper', wants: ['social', 'chem', 'mech'], pay: 1.05, patience: 0.55, intent: 'neutral', hide: 1, say: 'A good story sells papers. A good gadget sells more.' }
  ];
  D.BUYER_BY = {}; D.BUYERS.forEach(function (b) { D.BUYER_BY[b.id] = b; });

  /* ---------- what happened to it: afterlife stories by outcome ({item} {buyer} {town}) ---------- */
  D.TOWNS = ['Larkmoor', 'Brindle Bay', 'Eastwick Hollow', 'Port Sallow', 'Coldharbour', 'Mirefield', 'Ashby Cross', 'Tamsin Falls'];
  D.AFTER = {
    good: [['💚', 'Your {item} saved a drought-hit town in {town}!'], ['💚', '{buyer} used your {item} to help hundreds of families.'], ['💚', 'A school in {town} named its science room after the {item}.'], ['💚', 'Your {item} kept a hospital running through a storm in {town}.']],
    meh: [['📄', 'The {item} sits in a {buyer} warehouse. Nobody seems to use it.'], ['📄', 'The {item} was copied, tweaked and sold as a novelty in {town}.']],
    bad: [['⚠️', 'A smuggler used your {item} to break into a bank vault in {town}.', 'bureau'], ['⚠️', 'Your {item} leaked chemicals into a river near {town}.', 'env'], ['⚠️', 'Unlicensed copies of your {item} are flooding the markets of {town}.', 'bureau'], ['⚠️', 'People in {town} fell ill near a factory running your {item}.', 'health']],
    dark: [['☠️', 'A strange new weapon appeared overseas. It looks a lot like your {item}.', 'osr'], ['☠️', 'Your {item} was found inside an army’s secret workshop.', 'osr'], ['☠️', 'A blackout in {town}: someone turned your {item} into a weapon.', 'osr']]
  };
  /* market news: reasons in pinned clippings */
  D.NEWS_UP = ['Factories are short of {use}: {cat} ⬆', 'A big city order for {use}: {cat} ⬆', 'Everybody suddenly wants {use}: {cat} ⬆'];
  D.NEWS_DOWN = ['Shops are full of {use}: {cat} ⬇', 'A cheap import of {use} arrives: {cat} ⬇', 'Buyers are tired of {use}: {cat} ⬇'];

  /* ---------- leaks out of the lab, and the cleanup you do by hand ---------- */
  D.LEAKS = {
    water: { icon: '💧', name: 'Water under the door', fix: 'Mop it up', act: 'mop', ag: 'env', n: 8, fams: ['flood'] },
    smoke: { icon: '💨', name: 'Smoke out of the window', fix: 'Open the window and fan it', act: 'window', ag: 'env', n: 8, fams: ['fire', 'fog'] },
    glow:  { icon: '✨', name: 'A strange glow at night', fix: 'Draw the blinds', act: 'blinds', ag: 'secret', n: 6, fams: ['dark', 'quake'] },
    mouse: { icon: '🐭', name: 'A sick lab mouse got out', fix: 'Trap the mouse', act: 'mouse', ag: 'health', n: 10, fams: ['germ', 'blight', 'swarm'] }
  };
  D.WITNESSES = { neighbor: ['👵', 'Mrs. Hobb next door'], kids: ['🧒', 'Two kids at the window'], mail: ['📮', 'The mail carrier'] };

  /* ---------- outside-world events (these replace the old rival entries and add agency pressure) ---------- */
  var c = Cat.ch;
  function E(id, type, icon, title, text, inside, choices, fx, extra) { var e = { deck: 'maker', id: id, type: type, icon: icon, title: title, text: text, inside: inside, choices: choices, fx: fx }; for (var k in extra) e[k] = extra[k]; return Cat.event(e); }
  function T(id, type, icon, title, text, choices, fx, extra) { var e = { deck: 'tank', id: id, type: type, icon: icon, title: title, text: text, inside: '', choices: choices, fx: fx }; for (var k in extra) e[k] = extra[k]; return Cat.event(e); }
  var spyChoices = [c('Throw them out', 'If a spy: +3 👀 (they learn nothing). If honest: reputation −3.', [['spy', 'out']]), c('Feed them fake notes', 'If a spy: −10 👀 (their agency watches you less). If honest: reputation −1.', [['spy', 'fake']]), c('Play along', 'If a spy: +15 👀, and 6 in 10 leave a bug. If honest: a tip of +₵20–49 and reputation +3.', [['spy', 'play']])];
  /* lab-door visitors who may be undercover agents (Out.decorate decides and adds the clues) */
  E('v_salesman', 'choice', '🧳', 'A travelling salesman', 'A cheerful salesman wants to show you a new kind of lamp.', 'A loud voice at the door.', spyChoices, null, { visit: 'osr', who: 'salesman' });
  E('v_census', 'choice', '📋', 'A census taker', 'A woman with a clipboard is counting the people on your street.', 'A knock, and questions.', spyChoices, null, { visit: 'bureau', who: 'census' });
  E('v_plumber', 'choice', '🔧', 'The plumber', 'A plumber says the water company sent him to check your pipes.', 'Clanking under the floor.', spyChoices, null, { visit: 'env', who: 'plumber' });
  E('v_nurse', 'choice', '🩺', 'A visiting nurse', 'A nurse is going door to door offering free check-ups.', 'Soft footsteps by the bench.', spyChoices, null, { visit: 'health', who: 'nurse' });
  E('v_writer', 'choice', '✒️', 'A young writer', 'A writer wants to interview “a real inventor” for a book.', 'A stranger’s face, very close to the glass.', spyChoices, null, { visit: 'secret', who: 'writer', minCycle: 10 });
  E('v_accountant', 'choice', '🧮', 'A friendly accountant', 'An accountant offers to “tidy up your books” for free.', '', spyChoices, null, { visit: 'tax', who: 'accountant' });
  /* witnesses after a leak (chained by Out) or by chance */
  var witChoices = [c('Befriend them', 'Costs ₵10 (a pie, a chat). They will not report you, and may warn you later.', [['witness', 'friend']], 10), c('Pay them to keep quiet', 'Costs ₵30. Usually works. If they refuse, they report you (+12 👀).', [['witness', 'bribe']], 30), c('Scare them off', 'Free. Works sometimes. If not, they report you and gossip (+14 👀).', [['witness', 'scare']])];
  E('w_neighbor', 'choice', '👵', 'The nosy neighbor', 'Mrs. Hobb from next door asks what that funny smell is.', '', witChoices, null, { witness: 'neighbor', chainOnly: true });
  E('w_kids', 'choice', '🧒', 'Kids at the window', 'Two kids are pressing their noses to your lab window.', 'Giant small faces at the glass!', witChoices, null, { witness: 'kids', chainOnly: true });
  E('w_mail', 'choice', '📮', 'The mail carrier', 'The mail carrier lingers, peering past you into the lab.', '', witChoices, null, { witness: 'mail', chainOnly: true });
  /* agency letters and offers */
  E('a_tax_letter', 'choice', '🧾', 'A letter from the Tax Office', 'They want to see your sales records for the last year.', '', [c('Send the records', 'Costs ₵{n} in tax. Tax Office −15 👀.', [['cashN', -1], ['watch', 'tax', -15, 'you paid your taxes']]), c('“Lose” the records', 'Free, but a risk: 50% they believe you (−5 👀), 50% they dig deeper (+20 👀).', [['gamble', 0.5, [['watch', 'tax', -5, 'they believed you']], [['watch', 'tax', 20, 'records went missing']]]])], null, { n: [40, 90] });
  E('a_health_insp', 'choice', '🩺', 'Health inspection', 'An inspector from the Health Safety Board wants to see your Germ Cabinet.', 'Strangers in masks leaned over the world.', [c('Open everything', 'Health Board −12 👀. If the Germ Cabinet was used this game, a fine of ₵40.', [['inspect', 'health']]), c('Stall them', 'Health Board +8 👀.', [['watch', 'health', 8, 'you stalled the inspector']])]);
  E('a_env_sample', 'choice', '🌿', 'Water samples', 'The Environmental Agency is testing the drains on your street.', '', [c('Help them test', 'Env. Agency −10 👀. If you had floods or spills lately, a fine of ₵30.', [['inspect', 'env']]), c('Keep your drains closed', 'Env. Agency +6 👀.', [['watch', 'env', 6, 'you kept your drains closed']])]);
  E('a_register', 'choice', '📑', 'Registration drive', 'The Bureau of Inventions offers cheap registration this month.', '', [c('Register your work', 'Costs ₵40. Bureau −15 👀.', [['watch', 'bureau', -15, 'you registered your work']], 40), c('Skip it', 'Bureau +4 👀.', [['watch', 'bureau', 4, 'you skipped registration']])]);
  E('a_osr_dinner', 'choice', '🍷', 'A dinner invitation', 'The Office of Strategic Research invites you to dinner “to talk about your future”.', '', [c('Go, and take their contract', 'Their next order pays double. Strategic Office +6 👀 (they are interested).', [['contract'], ['watch', 'osr', 6, 'you took their contract']]), c('Politely decline', 'Strategic Office +10 👀: they do not like a no.', [['watch', 'osr', 10, 'you refused their dinner']])]);
  E('a_osr_demand', 'choice', '📨', 'An order you cannot refuse', 'The Strategic Office wants a Tier 2 {cat} blueprint within 3 cycles.', '', [c('Agree', 'Deliver in 3 cycles: ₵200 reward. Miss it: ₵150 fine. Strategic Office −5 👀.', [['demand'], ['watch', 'osr', -5, 'you agreed to their order']]), c('Refuse', 'Strategic Office +18 👀.', [['watch', 'osr', 18, 'you refused their order']])], null, { minCycle: 6 });
  E('a_committee', 'choice', '🗝️', 'A note with no name', 'A plain card on your bench: “We know what you keep. We would like to talk.”', 'A new kind of silence in the lab.', [c('Agree to meet', 'The Committee −10 👀, but they will remember the tank.', [['watch', 'secret', -10, 'you agreed to talk'], ['flag', 'metCommittee']]), c('Burn the card', 'The Committee +15 👀.', [['watch', 'secret', 15, 'you burned their card']])], null, { minCycle: 14 });
  E('a_grant', 'auto', '🏅', 'A Guild grant', 'The Tinkers’ Guild awards you a small grant for “useful work”. +₵{n}, reputation up.', 'The giant smiled at a letter.', null, [['cashN', 1], ['fame', 8]], { n: [60, 120] });
  E('a_subpoena', 'choice', '⚖️', 'A summons', 'A court wants you to explain one of your sold inventions.', '', [c('Testify honestly', 'Costs a day: −₵30. Every agency −4 👀.', [['cash', -30], ['watchAll', -4, 'you testified honestly']]), c('Hire a smooth lawyer', 'Costs ₵90. Nothing changes.', [], 90), c('Ignore it', 'Bureau +12 and Strategic Office +6 👀.', [['watch', 'bureau', 12, 'you ignored a summons'], ['watch', 'osr', 6, 'you ignored a summons']])], null, { minCycle: 8 });
  E('a_permit', 'choice', '🪪', 'Permit day', 'The city sells lab permits today.', '', [c('Buy a lab permit', 'Costs ₵60. Health Board −10 and Env. Agency −10 👀.', [['watch', 'health', -10, 'you have a lab permit'], ['watch', 'env', -10, 'you have a lab permit']], 60), c('Not today', 'Nothing happens.', [])]);
  E('a_newspaper', 'choice', '🗞️', 'A newspaper near the glass', 'You left a newspaper on the bench. Its headline is about your inventions.', 'Huge letters appeared beside the glass. Some of us could read them.', [c('Leave it there', 'The Neoterics read what became of their work (good news helps Trust; bad news grows the Shield).', [['newspaper']]), c('Put it away', 'Nothing happens.', [])], null, { minCycle: 5 });
  E('a_copycat', 'auto', '📉', 'A copycat factory', 'A factory starts selling cheap copies of your {cat}. Prices fall (a patent stops it).', 'The giant muttered at a paper.', null, [['copycat']]);
  E('a_mouse', 'auto', '🐭', 'A mouse in the walls', 'A lab mouse escaped and the neighbors saw it. Health Board +6 👀 (Containment tech stops this).', '', null, [['leakroll', 'mouse']]);
  E('a_praise', 'auto', '📣', 'Good press', 'The papers praise one of your inventions. Every agency −3 👀, reputation up.', 'The giant hummed all day.', null, [['watchAll', -3, 'good press'], ['fame', 6]]);
  E('a_freeze', 'auto', '🧊', 'A frozen account', 'The Tax Office freezes ₵{n} while they check your books.', '', null, [['freeze']], { n: [40, 100], minWatch: ['tax', 50] });
  /* the Neoterics see the world outside (Neoteric Mode) */
  T('t_agents', 'auto', '🕴️', 'Grey figures at the glass', 'Strangers in grey stood at the glass and took notes. The giant looked afraid. Fear spreads: Shield work +2.', null, [['shieldT', 2], ['faith', -0.02]]);
  T('t_newspaper', 'auto', '🗞️', 'Giant letters', 'A page of giant letters fell beside the glass. The seers read that the Maker’s buyers misused your gifts. Suspicion of the Maker grows: seers +XP.', null, [['seerxp', 1]]);
  T('t_door', 'choice', '🚪', 'Knocking outside', 'Someone pounds on the Maker’s door, and the Maker hides the tank under a cloth.', [c('Stay silent', 'Suspicion −4: the Maker is grateful.', [['susp', -4]]), c('Tap the glass for help', 'Suspicion +10, but a chance the stranger notices you (Shield +4).', [['susp', 10], ['shieldT', 4]])]);
})(DATA);
