/* Neoterica lab tech tree, and the final build of the catalog tables (runs after every catalog/*.js entry file). */
(function (D) {
  /* ---------- the lab tech tree: cash + lab notes (earned by watching crises) ---------- */
  D.BRANCHES = [['hyd', 'Hydraulics', '🚰'], ['cli', 'Climate', '🌡️'], ['geo', 'Geology', '⛰️'], ['bio', 'Biology & Germ Lab', '🧫'], ['chem', 'Chemistry', '⚗️'], ['opt', 'Optics & Fire', '🔆'], ['soc', 'Sociology', '🗣️'], ['sur', 'Surveillance', '📡'], ['con', 'Containment & Safety', '🦺']];
  var T = function (id, br, tier, name, icon, req, tip) { return { id: id, br: br, tier: tier, name: name, icon: icon, req: req, tip: tip, cost: [0, 80, 160, 260][tier], notes: [0, 2, 4, 7][tier] }; };
  D.TECH = [
    T('hyd1', 'hyd', 1, 'Pressure Plumbing', '🔧', [], 'Unlocks the Wave Paddle (Tidal Surge), the Pressure Valve Rig (Burst Pipe) and Water Sickness.'),
    T('hyd2', 'hyd', 2, 'Weather Pipes', '☔', ['hyd1'], 'Unlocks the Rain Bar (Monsoon). Flood-family fees −20%.'),
    T('hyd3', 'hyd', 3, 'Closed Loop', '♻️', ['hyd2'], 'Upkeep −10%.'),
    T('cli1', 'cli', 1, 'Climate Bench', '🌡️', [], 'Unlocks the Hail Hopper (Hailstorm) and the Heat Lamp Array (Heat Wave).'),
    T('cli2', 'cli', 2, 'Storm Chamber', '🌪️', ['cli1'], 'Unlocks the Glaze Sprayer, Snow Cannon and Sand Blower.'),
    T('cli3', 'cli', 3, 'Seasons Engine', '🗓️', ['cli2'], 'Freeze and Drought families: losses +10% and Know-how learned +20%.'),
    T('geo1', 'geo', 1, 'Seismic Rig', '🪛', [], 'Unlocks the Ground Drill (Sinkhole) and the Tilt Jack (Landslide).'),
    T('geo2', 'geo', 2, 'Deep Heat', '♨️', ['geo1'], 'Unlocks the Magma Heater (Eruption).'),
    T('geo3', 'geo', 3, 'Bedrock Vault', '🏦', ['geo2'], 'Repairs cost half.'),
    T('bio1', 'bio', 1, 'Germ Lab', '🧫', [], 'Unlocks the Germ Cabinet, Rats, Locusts, Crop Failure, and the Red Cough, Marsh Ague and Night Sweats.'),
    T('bio2', 'bio', 2, 'Culture Racks', '🧪', ['bio1'], 'Unlocks Root Rot, Weed Bloom, Ant Raid, Wasp Nest, and five more sicknesses.'),
    T('bio3', 'bio', 3, 'Hot Zone', '☣️', ['bio2'], 'Unlocks Brain Fog Fever. Sickness teaches 25% more.'),
    T('chem1', 'chem', 1, 'Fume Hood', '⚗️', [], 'Unlocks the Soot Burner (Smog) and the Drip Feeder (Chemical Spill).'),
    T('chem2', 'chem', 2, 'Pressure Flasks', '🎈', ['chem1'], 'Unlocks the Gas Bellows (Choking Gas) and Glass Lung.'),
    T('chem3', 'chem', 3, 'Catalysts', '✨', ['chem2'], 'Every sale +5%.'),
    T('opt1', 'opt', 1, 'Lens Bench', '🔆', [], 'Unlocks the Shadow Disc, the Mirror Array, the Ember Box (Wildfire) and the Tinder Fan.'),
    T('opt2', 'opt', 2, 'Spark Lab', '🔋', ['opt1'], 'Unlocks the Lamp Thief (Long Night) and the Bolt Tower (Lightning).'),
    T('opt3', 'opt', 3, 'Furnace Hall', '🌪️', ['opt2'], 'Unlocks the Furnace Blower (Firestorm).'),
    T('soc1', 'soc', 1, 'Rumour Mill', '📻', [], 'Unlocks the Whisper Speaker (Unrest) and the Voice Tube (False Prophet).'),
    T('soc2', 'soc', 2, 'Crowd Studies', '🗿', ['soc1'], 'Unlocks the Idol Mold (Cult) and the Agitator Pin (Riot Seeding).'),
    T('soc3', 'soc', 3, 'Social Engineering', '🧱', ['soc2'], 'Unlocks the Wall Pusher (Overcrowding). Parley costs half.'),
    T('sur1', 'sur', 1, 'Peepholes', '🔭', [], 'See exact faction numbers and their beliefs.'),
    T('sur2', 'sur', 2, 'Listening Post', '📡', ['sur1'], 'You hear plots: defiance acts are 30% less likely.'),
    T('sur3', 'sur', 3, 'Mind Reading Charts', '🧠', ['sur2'], 'Lies are caught 10 points less often.'),
    T('con1', 'con', 1, 'Safety Clamps', '🦺', [], 'Machines break half as often.'),
    T('con2', 'con', 2, 'Locked Cabinets', '🔒', ['con1'], 'Sabotage and wrecked machines are half as likely; sickness never escapes by accident.'),
    T('con3', 'con', 3, 'Containment Field', '🧲', ['con2'], 'The Shield grows 10% slower.')
  ];
  D.TECH_BY = {}; D.TECH.forEach(function (t) { D.TECH_BY[t.id] = t; });
  /* their own tree: what the Neoterics can do as their Know-how rises (a race against your lab) */
  D.NEO_TREE = [[2, 'Writing', 'They keep records: old lies can surface later.'], [4, 'Engineering', 'Their Shield work is stronger (it grows with Know-how).'], [6, 'Prediction', 'They half-expect your secret crises: they prepare a little anyway.'], [9, 'Sabotage Arts', 'They wreck machines more often.'], [11, 'Beyond the Glass', 'They can leave the tank altogether.']];
  /* build OPTS/EQUIP/SICK from the catalog entries, then list what each node unlocks (so new entries show up by themselves) */
  Cat.build(D);
  D.TECH.forEach(function (t) {
    var opts = D.OPT_KEYS.filter(function (k) { return D.OPTS[k].tech === t.id; }).map(function (k) { return D.OPTS[k].name; });
    var sick = D.SICK_KEYS.filter(function (k) { return D.SICK[k].tech === t.id; }).map(function (k) { return D.SICK[k].name; });
    var evs = Cat.events.filter(function (e) { return e.unlock === t.id; }).map(function (e) { return e.title; });
    t.unlocks = { opts: opts, sick: sick, events: evs };
    var extra = []; if (opts.length) extra.push('Crises: ' + opts.join(', ')); if (sick.length) extra.push('Sicknesses: ' + sick.join(', ')); if (evs.length) extra.push('New events: ' + evs.join(', '));
    t.full = t.tip.replace(/^Unlocks[^.]*\.\s*/, '') + (extra.length ? ' ' + extra.join('. ') + '.' : '');
  });
})(DATA);
