/* Last Stand: the content registry. Everything a new city, race, card or combo needs is data that registers here;
 * the engine reads this registry and never names a city or a race. See docs/ADDING-CONTENT.md.
 *
 * Load order (browser <script> tags, Node require, the pipeline's @load): content/core.js, then any number of
 * content/cities/*.js and content/races/*.js, then engine.js. Pure data and pure functions: no window, no DOM.
 *
 * CONTENT_VERSION goes into every game state, save and online room. Raise it when content is added; a save or room
 * made with an older version still loads (cities and races are looked up by id, never by position). */
(function (root) {
  'use strict';
  const R = root.LSContent || (root.LSContent = {});
  R.CONTENT_VERSION = 7;
  // the oldest content version a save or room may carry and still load (stage-1 saves were version 4, stage 2 version 5, stage 3 version 6)
  R.MIN_LOAD = 4;
  R.cities = R.cities || {};
  R.races = R.races || {};

  // ---------- space kinds ----------
  R.KINDS = ['big', 'hood', 'strong', 'under', 'relay', 'gate'];
  R.KIND_NAME = { big: 'Big building', hood: 'Neighborhood', strong: 'Stronghold', under: 'Underground', relay: 'Radio tower', gate: 'Gateway' };
  R.KIND_LINE = {
    big: 'A tall landmark. Aliens land here and turn it to their own use.',
    hood: 'Homes with civilians. Held by you, it is a safe house where fighters hide.',
    strong: 'A fortified place. Whoever holds it defends better there.',
    under: 'Tunnels and stations. Fighters hide here; tunnels link far spaces.',
    relay: 'The radio tower: your link to the other cities (intel and new recruits).',
    gate: 'Where a highway or a rail line leaves the city. Hold it to move between cities.'
  };

  // ---------- terrain: what a space has become. Nobody rebuilds: a space only ever moves down this list ----------
  // hide: fighters there can't be targeted unless the space is searched ('kind' = only where the kind allows it)
  // cover: who defends one better there ('fighter' = human fighters, 'owner' = the side that made it)
  // first: who strikes first there; slow: heavy ground units must stop on entering; enter: false = nobody may enter;
  // hold: false = nobody can own the space; next: what it becomes after a round (burning only)
  R.TERRAIN = {
    ok: { name: 'Standing', line: 'As it was before the war.', hide: 'kind', hold: true, enter: true },
    rubble: { name: 'Rubble', line: 'Fighters hide and strike first here; trucks crawl; nobody can hold it.', hide: true, cover: 'fighter', first: 'fighter', slow: true, hold: false, enter: true },
    fire: { name: 'Burning', line: 'Nobody can go in this round. Then it falls to rubble.', hide: false, hold: false, enter: false, next: 'rubble' },
    shell: { name: 'Gutted', line: 'Open ground: no hiding, no cover, nothing to hold.', hide: false, hold: false, enter: true },
    pen: { name: 'Pen', line: 'A walled holding pen: its builders defend better here; prisoners inside.', hide: false, cover: 'owner', owned: true, hold: true, enter: true },
    growth: { name: 'Alien growth', line: 'Alien matter grown into the buildings: its growers fight better here, and it spreads.', hide: false, cover: 'owner', owned: true, hold: true, enter: true },
    caved: { name: 'Caved in', line: 'The tunnels here have collapsed: no tunnel route and no hiding.', hide: false, hold: true, enter: true },
    // stage 2. owned: the terrain remembers the race that made it (sp.go); cover 'owner': its makers defend better there
    spire: { name: 'Spire site', line: 'Where the Architects haul their salvage to raise a Spire. Stand on it alone at the end of a round to wreck what they have built.', hide: false, cover: 'owner', owned: true, hold: true, enter: true },
    nest: { name: 'Hive ground', line: 'A nest: it breeds one of them every round and its makers fight better here. Hold it alone at the end of a round to burn it.', hide: false, cover: 'owner', owned: true, hold: true, enter: true },
    scorched: { name: 'Scorched ground', line: 'A burned-out nest: no hiding here, and nothing ever nests here again.', hide: false, hold: true, enter: true },
    wired: { name: 'Wired block', line: 'Its lights, screens and signals answer to an alien mind: nobody hides here, and it can reach your gear from here.', hide: false, owned: true, hold: true, enter: true },
    // stage 3
    pod: { name: 'Cluster pod', line: 'Glossy pods grown onto the building: captives are held here until they are shipped off. Its growers defend better here. Hold it alone at the end of a round to burst it open.', hide: false, cover: 'owner', owned: true, hold: true, enter: true }
  };
  // the same terrain looks and reads differently by what made it (a shell can be a ruined pen or a burnt-out shell)
  R.TERRAIN_CAUSE = {
    ruinedPen: 'Ruined pen', burnt: 'Burnt-out shell', scorched: 'Scorched ground', stripped: 'Stripped shell',
    tech: 'Tech-infested ground', hive: 'Hive ground', wired: 'Wired block', bombed: 'Bombed out', blast: 'Blown up', quake: 'Caved in', burstPod: 'Burst pod'
  };
  R.ROAD_CUT = { crater: 'Cratered road', caved: 'Tunnel gone', flood: 'Flooded road' };

  // ---------- units: every side has a ground unit, a heavy unit and a flyer, with the same numbers by type ----------
  // hit: the lowest die that hits (5 means 5 or 6); hp: hits to destroy; mv: steps a round; fly: ignores cut roads
  R.UNIT = {
    human: {
      g: { name: 'Fighters', one: 'fighter', hit: 5, hp: 1, mv: 2, hide: true },
      h: { name: 'Technicals', one: 'technical', hit: 4, hp: 2, mv: 2, slow: true },
      f: { name: 'Scouts', one: 'scout', hit: 6, hp: 1, mv: 3, fly: true, scout: true }
    },
    alien: {
      g: { name: 'Ground', one: 'ground unit', hit: 5, hp: 1, mv: 1 },
      h: { name: 'Heavy', one: 'heavy unit', hit: 4, hp: 2, mv: 1, slow: true },
      f: { name: 'Flyer', one: 'flyer', hit: 5, hp: 1, mv: 2, fly: true }
    }
  };

  // ---------- marks: what an unclassified alien looks like. Dealt fresh each war, so they can't be memorised ----------
  R.MARKS = {
    sig: [
      { id: 'hooks', name: 'Glowing hooks', who: 'Hook-bearers', col: '#ffb347' },
      { id: 'ridge', name: 'Ridged back', who: 'Ridgebacks', col: '#e05a4f' },
      { id: 'hum', name: 'Humming shell', who: 'Hummers', col: '#8fd3ff' },
      { id: 'shim', name: 'Shimmer trail', who: 'Shimmers', col: '#c59cff' },
      { id: 'spine', name: 'Bone spines', who: 'Spinebacks', col: '#e9e2c9' },
      { id: 'ring', name: 'Pale rings', who: 'Ringed ones', col: '#9ff2c6' },
      { id: 'vent', name: 'Smoking vents', who: 'Smokers', col: '#b9b0a2' },
      { id: 'eyes', name: 'Cluster eyes', who: 'Many-eyes', col: '#ffe36e' }
    ],
    g: [{ id: 'stilt', name: 'Stilt legs' }, { id: 'crawl', name: 'Low crawl' }, { id: 'hop', name: 'Bounding gait' }, { id: 'pair', name: 'Moves in pairs' }, { id: 'tail', name: 'Whip tail' }, { id: 'hunch', name: 'Hunched and slow' }],
    h: [{ id: 'plate', name: 'Armor plates' }, { id: 'dome', name: 'Glass dome' }, { id: 'tusk', name: 'Front tusks' }, { id: 'tread', name: 'Rolling treads' }, { id: 'stack', name: 'Stacked turrets' }, { id: 'legs', name: 'Six thick legs' }],
    f: [{ id: 'wing', name: 'Bat wings' }, { id: 'sac', name: 'Gas sacs' }, { id: 'disc', name: 'Spinning disc' }, { id: 'kite', name: 'Kite fins' }, { id: 'ring', name: 'Hoop wing' }, { id: 'cloud', name: 'Flies in a cloud' }]
  };

  // ---------- acts and traits: what the aliens do in public. Each is a clue in the Field Guide ----------
  // An act is an order or a declaration the engine carries out the same way for any race. A race lists the acts it
  // may use; the end-of-war check (the audit) makes sure nobody used one their race doesn't have.
  R.ACTS = {
    snatch: { name: 'Takes civilians', line: 'Carried people away from a neighborhood.', motive: true },
    pen: { name: 'Builds pens', line: 'Walled a big building into a holding pen.', motive: true },
    turn: { name: 'Turns prisoners', line: 'Prisoners came back as alien units.', motive: true },
    flatten: { name: 'Flattens strongholds', line: 'Reduced a stronghold or a safe house to rubble.', motive: true },
    crater: { name: 'Craters roads', line: 'Blasted a road into a crater.', motive: true },
    surge: { name: 'Extra landings', line: 'Landed more units than the card said.', motive: true },
    claim: { name: 'Claims ground', line: 'Took and held a stronghold or the tower.', motive: true },
    spread: { name: 'Spreads growth', line: 'Alien growth spread into a new space.', motive: true },
    cloak: { name: 'Vanishes', line: 'Its units disappear from sight between strikes.', motive: false },
    search: { name: 'Searches hiding places', line: 'Went into a hiding place to find fighters there.', motive: false },
    burn: { name: 'Sets fires', line: 'Its bombers left a building burning.', motive: true },
    strip: { name: 'Strips salvage', line: 'Stripped a space for parts and hauled them off.', motive: true },
    nest: { name: 'Nests', line: 'Grew a nest that breeds more of them.', motive: true },
    hijack: { name: 'Hijacks gear', line: 'Took over one of your trucks or drones.', motive: true },
    wire: { name: 'Wires blocks', line: 'Wired a block: its lights and signals answer to it now.', motive: true },
    listen: { name: 'Listens to your radio', line: 'Overheard your radio and summits.', motive: false },
    // stage 3
    pod: { name: 'Grows cluster pods', line: 'Grew a glossy pod onto a building to hold captives.', motive: true },
    ship: { name: 'Ships captives off', line: 'Captives held in a pod were shipped off, gone for good.', motive: true },
    // every race can build walls (a shared skill: seeing walls doesn't tell you who built them; how many does)
    wall: { name: 'Builds walls', line: 'Walled a road shut.', motive: false, shared: true }
  };
  // ---------- cards ----------
  // Guerrilla deck (the humans). kind: rally (a pool you place anywhere you hold the tower), city (a named city:
  // you choose the space), zone (a named space), roll (a city and two dice for the space), or a tactic.
  // n: how many copies; u: units; the city and the space of city/zone cards are dealt when the card is drawn.
  R.GUERRILLA = [
    { id: 'rally', kind: 'rally', n: 5, name: 'Rally', u: { g: 3, h: 1 }, line: 'New recruits answer the call: place them in any city whose tower you hold.' },
    { id: 'rally-big', kind: 'rally', n: 2, name: 'Battle cry', u: { g: 4, h: 1, f: 1 }, line: 'A battle cry on every radio: place them in any city whose tower you hold.' },
    { id: 'cell', kind: 'city', n: 3, name: 'A resistance cell rises', u: { g: 3 }, line: 'Fighters rise in this city: put them on any space you hold here (even cut off).' },
    { id: 'vet', kind: 'city', n: 1, name: 'A veteran leader joins', u: { g: 1 }, vet: true, line: 'A veteran fighter (hits on 4 or more) joins in this city.' },
    { id: 'cache', kind: 'zone', n: 2, name: 'Weapons cache found', u: { h: 1, g: 1 }, line: 'A truck and a crew turn up at this exact space.' },
    { id: 'drop', kind: 'zone', n: 1, name: 'Drone drop', u: { f: 1, g: 1 }, line: 'A scout drone and a fighter at this exact space.' },
    { id: 'popup', kind: 'roll', n: 4, name: 'Guerrillas pop up', u: { g: 3 }, line: 'Roll for the space. If aliens hold it, the guerrillas ambush them at once.' },
    { id: 'popup-big', kind: 'roll', n: 1, name: 'Uprising', u: { g: 3, h: 1 }, line: 'Roll for the space. If aliens hold it, the uprising hits them at once.' },
    { id: 'ambush', kind: 'tactic', n: 2, name: 'Ambush', line: 'Your first battle this round: you fire first.' },
    { id: 'intel', kind: 'tactic', n: 2, name: 'Intercepted signal', line: 'Learn about the aliens in a city: two races ruled out in the Field Guide and one of their link nodes found.' }
  ];
  // how many units the humans may get from Rally cards in one round, by difficulty
  R.RALLY_CAP = { easy: 6, medium: 5, hard: 5 };

  // City events, one per city a round. kind: city (the whole city), zone (a named space), roll (dice pick the space).
  // good: true helps the humans, false hurts them, null is mixed.
  R.EVENTS = [
    { id: 'storm', kind: 'city', n: 2, good: null, name: 'Storm', line: 'Nothing flies in this city this round (flyers and scouts stay put and don\'t fight).' },
    { id: 'blackout', kind: 'city', n: 2, good: true, name: 'Power cut', line: 'The lights go out: every fighter here is hidden this round.' },
    { id: 'calm', kind: 'city', n: 3, good: null, name: 'A quiet night', line: 'Nothing happens.' },
    { id: 'curfew', kind: 'city', n: 1, good: false, name: 'Patrols everywhere', line: 'No troops leave this city by road or rail this round.' },
    { id: 'refugees', kind: 'zone', n: 2, good: null, name: 'Refugees arrive', line: 'Two more civilians shelter here: more to save, or to lose.', where: 'hood' },
    { id: 'crash', kind: 'zone', n: 2, good: true, name: 'Alien ship down', line: 'A ship crashes here. Hold the space at the end of the round to strip its tech: a technical and a clue.' },
    { id: 'gas', kind: 'zone', n: 1, good: false, name: 'Gas main bursts', line: 'This space catches fire.' },
    { id: 'fire', kind: 'roll', n: 2, good: false, name: 'Fire spreads', line: 'Roll for the space: it catches fire.' },
    { id: 'quake', kind: 'roll', n: 1, good: false, name: 'Aftershock', line: 'Roll for the space: a tunnel caves in, or a road cracks open.' },
    { id: 'airdrop', kind: 'roll', n: 2, good: true, name: 'Supply drop', line: 'Roll for the space: if you hold it, two fighters join there.' }
  ];

  // Alien landing cards (each alien seat draws one a round). base: units by difficulty; mix: how the base splits.
  R.LANDING = {
    base: { easy: 1, medium: 2, hard: 3 },
    cards: [
      { id: 'ship', name: 'A ship lands', mix: { g: 'all' } },
      { id: 'heavy', name: 'Heavy drop', mix: { h: 1, g: 'rest' } },
      { id: 'patrol', name: 'Flyer patrol', mix: { f: 1, g: 'rest' } },
      { id: 'mixed', name: 'Assault group', mix: { h: 1, f: 1, g: 'rest' } }
    ],
    // a "disguise" may come with the landing: that seat's units show no marks this round
    disguise: 1 / 6
  };

  // ---------- the Field Guide: fields, drawn and rolled fresh every war ----------
  // One shared pool of trait fields. Every war, each alien race draws 10 active fields: Marks and Motive always, plus 8
  // from the pool (weighted by race). Each active field rolls one of its values in secret (with the race deal), weighted
  // by race and never against the race's goal. The Field Guide card shows the 10 field names from the start; only the
  // values are hidden. Inactive fields don't exist for that race that war.
  //
  // Kinds of field:
  //   when   the value is a condition: WHEN the race does the field's effect ("strikes first: at night")
  //   mode   the field's condition is fixed (night); the value is WHAT it does then
  //   vs     strongest / weakest against a kind of your troops (+/- to its rolls)
  //   team, motive, reward, marks: see below
  // In a battle the race shows what it did there, and the Field Guide rules out values that couldn't have done that
  // in that situation (1 or 2 a clue). Conditions are checked on the battle as everyone saw it.
  R.CONDITIONS = {
    always: { name: 'Always' }, never: { name: 'Never' },
    attacking: { name: 'When it attacks' }, defending: { name: 'When it defends' },
    night: { name: 'At night (even rounds)' }, day: { name: 'By day (odd rounds)' },
    outnumbering: { name: 'When it outnumbers you' }, outnumbered: { name: 'When you outnumber it' },
    rubble: { name: 'In rubble' }, stronghold: { name: 'At a stronghold' }, hood: { name: 'In a neighborhood' },
    ownGround: { name: 'On its own ground (pens, growth, what it holds)' }, withHeavy: { name: 'With a heavy unit along' }, withFlyer: { name: 'With a flyer along' }
  };
  // the battle effects the engine knows. A new field can use any of them with data alone. counter: what happens once
  // the field is verified (and 5 fields are): cancel (the effect doesn't happen), swap (you get it instead),
  // press (it still happens and you get +1 to hit), volley (it still happens and you fire on it as it goes)
  R.EFFECTS = {
    first: { line: 'strikes first', counter: 'swap' }, capture: { line: 'takes your fighters alive', counter: 'cancel' },
    fallBack: { line: 'falls back after the first exchange', counter: 'volley' }, chase: { line: 'fires on anyone who falls back', counter: 'cancel' },
    fierce: { line: 'fights one better', counter: 'cancel' }, shaken: { line: 'fights one worse', counter: 'press' },
    walls: { line: 'ignores your stronghold walls', counter: 'cancel' }, lure: { line: 'lures your attackers in (you hit one worse)', counter: 'cancel' },
    cover: { line: 'is hard to hit (you hit one worse)', counter: 'cancel' }, senses: { line: 'sees through cover (your dug-in and barricade bonuses fail)', counter: 'cancel' },
    formation: { line: 'shields itself (the first hit on it is lost)', counter: 'cancel' }, salvage: { line: 'rebuilds one lost unit after a battle', counter: 'cancel' }
  };
  R.FIELDS = {
    first: { name: 'Attack timing', kind: 'when', effect: 'first', counter: 'You know when it strikes first: then you strike first instead.',
      values: ['always', 'never', 'attacking', 'defending', 'night', 'day', 'outnumbering', 'rubble', 'ownGround', 'withFlyer'] },
    prisoners: { name: 'Prisoners', kind: 'when', effect: 'capture', counter: 'Your people know when to break free: nobody is taken then.',
      values: ['always', 'never', 'attacking', 'defending', 'night', 'outnumbering', 'hood', 'withHeavy', 'ownGround'] },
    fallback: { name: 'Retreat', kind: 'when', effect: 'fallBack', counter: 'You know when it pulls back: you fire on it as it goes.',
      values: ['never', 'outnumbered', 'attacking', 'defending', 'day', 'night', 'rubble', 'withHeavy'] },
    chase: { name: 'Pursuit', kind: 'when', effect: 'chase', counter: 'You know when it gives chase: then you slip away clean.',
      values: ['always', 'never', 'outnumbering', 'night', 'withFlyer', 'withHeavy', 'defending'] },
    fierce: { name: 'Fury', kind: 'when', effect: 'fierce', counter: 'You know what rouses it: you dig in and its fury is wasted.',
      values: ['never', 'night', 'day', 'attacking', 'defending', 'outnumbering', 'ownGround', 'rubble', 'stronghold'] },
    shaken: { name: 'Morale break', kind: 'when', effect: 'shaken', counter: 'You know when it falters: you press, +1 to hit then.',
      values: ['never', 'night', 'day', 'outnumbered', 'rubble', 'hood', 'stronghold', 'attacking'] },
    walls: { name: 'Siegecraft', kind: 'when', effect: 'walls', counter: 'You know its siege tricks: your walls hold then.',
      values: ['always', 'never', 'withHeavy', 'withFlyer', 'night', 'outnumbering', 'attacking'] },
    lure: { name: 'Lure', kind: 'when', effect: 'lure', counter: 'You know its bait: you don\'t walk into it.',
      values: ['never', 'always', 'day', 'night', 'hood', 'rubble', 'ownGround', 'outnumbered'] },
    terrain: { name: 'Terrain', kind: 'when', effect: 'cover', counter: 'You know the ground it hides in: you flush it out.',
      values: ['never', 'rubble', 'stronghold', 'hood', 'ownGround', 'night', 'defending', 'withHeavy'] },
    senses: { name: 'Senses', kind: 'when', effect: 'senses', counter: 'You know when it can see you: you hide better then.',
      values: ['never', 'always', 'night', 'day', 'attacking', 'withFlyer', 'outnumbering'] },
    formation: { name: 'Formation', kind: 'when', effect: 'formation', counter: 'You know its formation: you break it open.',
      values: ['never', 'withHeavy', 'defending', 'attacking', 'outnumbered', 'stronghold', 'day'] },
    salvage: { name: 'Salvage', kind: 'when', effect: 'salvage', counter: 'You know when it salvages: you strip the wrecks first.',
      values: ['never', 'always', 'ownGround', 'withHeavy', 'defending', 'night', 'rubble'] },
    // a mode field: the condition is fixed, the value is what it does then
    night: { name: 'Night', kind: 'mode', when: 'night', counter: 'You know what it does after dark: you are ready for it.',
      map: { sharper: 'fierce', duller: 'shaken', strikesFirst: 'first', pullsBack: 'fallBack', takesAlive: 'capture', unchanged: null },
      names: { sharper: 'Fights better', duller: 'Fights worse', strikesFirst: 'Strikes first', pullsBack: 'Pulls back', takesAlive: 'Takes prisoners', unchanged: 'No change' } }
  };
  R.FIELDS.night.values = Object.keys(R.FIELDS.night.map);
  // strongest / weakest against: one kind of human troop (or fighting in rubble, or at a stronghold), +1/+2 or -1/-2
  R.VS = { g: 'Fighters', h: 'Technicals', f: 'Scouts', rubble: 'troops in rubble', stronghold: 'troops at a stronghold' };
  R.FIELDS.strong = { name: 'Strongest against', kind: 'vs', counter: 'Your planner flags the matchups to avoid.',
    values: ['g+1', 'g+2', 'h+1', 'h+2', 'f+1', 'f+2', 'rubble+1', 'stronghold+1'] };
  R.FIELDS.weak = { name: 'Weakest against', kind: 'vs', counter: 'Your planner flags the matchups to seek.',
    values: ['g-1', 'g-2', 'h-1', 'h-2', 'f-1', 'f-2', 'rubble-1', 'stronghold-1'] };
  // teamwork: how it fares with the other races (links and combined attacks)
  R.TEAMWORK = {
    thrives: { name: 'Thrives together', line: '+1 while its alien link holds; its combined attacks roll an extra die.' },
    lone: { name: 'Lone hunter', line: '+1 once its link is broken; its combined attacks roll one die fewer.' },
    resents: { name: 'Resents the others', line: 'Its combined attacks roll one die fewer.' },
    leans: { name: 'Leans on a partner', line: '−1 once its link is broken: going quiet hits it hard.' },
    leader: { name: 'Leader', line: 'Its combined attacks roll an extra die.' },
    follower: { name: 'Follower', line: '+1 the round after a combined attack it joined.' },
    indifferent: { name: 'Indifferent', line: 'No effect either way.' }
  };
  R.FIELDS.team = { name: 'Teamwork', kind: 'team', counter: 'You know whether cutting its links is worth it (shown on the overview).', values: Object.keys(R.TEAMWORK) };
  // the motive: which goal it is after (fixed for a race; learned from when its progress meter moves, up or down)
  R.GOAL_TYPES = { taken: 'Capture people', flatten: 'Annihilate strongholds', hold: 'Take the city unseen', spire: 'Build a Spire', nests: 'Nest everywhere', control: 'Control your network', shipped: 'Ship people away', enclose: 'Wall the city in' };
  // how each goal's meter falls (a drop is a clue too)
  R.GOAL_DROPS = { taken: 'freed prisoners', flatten: 'strongholds retaken from it', hold: 'its nodes or sensor posts destroyed', spire: 'its build site wrecked or a salvage run ambushed', nests: 'a nest burned', control: 'hijacked gear freed, or its shells destroyed', shipped: 'a pod burst open and its captives freed', enclose: 'its walls broken down' };
  R.FIELDS.motive = { name: 'Motive', kind: 'motive', counter: 'You see its likely targets on the map.', values: Object.keys(R.GOAL_TYPES) };
  // rewarded by: a secondary trigger that gives it a bonus (2 more units next round); never its own motive, and kept
  // apart from the progress meter
  R.REWARDS = {
    towerDown: { name: 'A radio tower lost', line: 'Your tower in its city is destroyed or taken.' },
    gateTaken: { name: 'A gateway taken', line: 'It takes one of your gateways.' },
    beatTrucks: { name: 'Beating Technicals', line: 'It wins a battle your Technicals were in.' },
    scoutKill: { name: 'Downing a scout', line: 'One of your scouts falls in battle.' },
    cleanRound: { name: 'A round with no losses', line: 'It fights and loses nobody in a round.' },
    comboLands: { name: 'A combined attack', line: 'A combined attack it is part of lands.' },
    intelFails: { name: 'Your intel failing', line: 'Your Share intel about it is wrong.' },
    holdLeft: { name: 'Ground you left', line: 'It takes a space you held, without a fight.' }
  };
  R.FIELDS.reward = { name: 'Rewarded by', kind: 'reward', counter: 'Your planner warns you when a plan would feed it.', values: Object.keys(R.REWARDS) };
  R.FIELDS.marks = { name: 'Marks', kind: 'marks', counter: 'You know them on sight.', values: [] };
  // provoked by (stage 3): what enrages it. Each time its trigger happens, its provoked meter rises; while the meter is
  // up it is enraged (it hits one better and lands more), and the meter cools a point a round when nothing sets it off.
  // The human sees the rage ("enraged!"), never the reason, until the trait is verified. Trigger counts are public facts.
  R.PROVOKES = {
    wallsBroken: { name: 'Walls broken', line: 'You break down one of its walls.' },
    homeHit: { name: 'Its works attacked', line: 'You fight it on ground it made its own (a nest, a pod, a pen, a wired block, a build site).' },
    leaderKilled: { name: 'A heavy unit killed', line: 'One of its heavy units dies in battle.' },
    towerLost: { name: 'Losing the tower', line: 'It loses the radio tower it held.' },
    nightRaid: { name: 'Night raids', line: 'You attack it at night (even rounds).' },
    linkCut: { name: 'Its link cut', line: 'One of its link nodes is destroyed.' },
    rescue: { name: 'People rescued', line: 'You free people it took, or rescue civilians in its city.' },
    never: { name: 'Never provoked', line: 'Nothing enrages it.' }
  };
  R.FIELDS.provoked = { name: 'Provoked by', kind: 'provoke', counter: 'Your planner warns you when a plan would enrage them.', values: Object.keys(R.PROVOKES) };
  // how rage works: each trigger adds `add` to the meter (at most `max`); it cools 1 a round with no trigger; while it
  // is above 0 the race is enraged: its units hit `hit` better and `land` more ground units land each round
  R.PROVOKE = { add: 2, max: 6, hit: 1, land: 1 };
  // always active; the pool the other 8 are drawn from
  R.ALWAYS_FIELDS = ['marks', 'motive'];
  R.WHEN_FIELDS = Object.keys(R.FIELDS).filter(f => R.FIELDS[f].kind === 'when');
  R.MODE_FIELDS = Object.keys(R.FIELDS).filter(f => R.FIELDS[f].kind === 'mode');
  R.BEHAVIOUR_FIELDS = R.WHEN_FIELDS.concat(R.MODE_FIELDS);
  R.FIELD_POOL = Object.keys(R.FIELDS).filter(f => !R.ALWAYS_FIELDS.includes(f));
  // how much the humans must know: counters at 5 verified, fully known at all 10; a clue rules out 1 to 3 values; a battle gives clues on up to 2 fields
  R.KNOW = { active: 10, counters: 5, share: 5, clue: [2, 3], battleFields: 4, capture: 3 };
  // a new field (stage 2, or a content pack): checked like cities and races
  R.addField = function (id, F) {
    const bad = R.fieldProblems(id, F); if (bad.length) throw new Error(`Field ${id}: ${bad.join('; ')}`);
    if (F.kind === 'mode') F.values = Object.keys(F.map);
    R.FIELDS[id] = F; for (const k of ['WHEN_FIELDS', 'MODE_FIELDS', 'BEHAVIOUR_FIELDS', 'FIELD_POOL']) if (!R[k].includes(id) && (k === 'FIELD_POOL' || (k === 'BEHAVIOUR_FIELDS' && (F.kind === 'when' || F.kind === 'mode')) || (k === 'WHEN_FIELDS' && F.kind === 'when') || (k === 'MODE_FIELDS' && F.kind === 'mode'))) R[k].push(id);
    return F;
  };
  R.fieldProblems = function (id, F) {
    const out = [];
    if (!F || !F.name || !F.counter) out.push('needs a name and a counter line');
    else if (F.kind === 'when') { if (!R.EFFECTS[F.effect]) out.push(`unknown effect ${F.effect}`); if (!Array.isArray(F.values) || F.values.length < 6 || F.values.length > 10) out.push('needs 6 to 10 values'); for (const v of F.values || []) if (!R.CONDITIONS[v]) out.push(`unknown condition ${v}`); }
    else if (F.kind === 'mode') { if (!R.CONDITIONS[F.when]) out.push('needs a when condition'); const m = F.map || {}; if (Object.keys(m).length < 6 || Object.keys(m).length > 10) out.push('needs 6 to 10 values'); for (const v in m) if (m[v] != null && !R.EFFECTS[m[v]]) out.push(`unknown effect ${m[v]}`); }
    else out.push('a new field is a when or mode field');
    if (R.FIELDS[id]) out.push('that id is taken');
    return out;
  };
  // a wrong Share intel: one of these, by a die (1-3 the first, 4-6 the second)
  R.INTEL_PENALTY = [{ id: 'wave', name: 'They reinforce', line: 'Your guesses gave you away: 3 more of them land there next round.' },
    { id: 'shaken', name: 'Wrong-footed', line: 'You prepared for the wrong enemy: your people there fight at −1 for 2 rounds.' }];

  // ---------- witnesses: people you recover can tell you what they saw ----------
  // Whenever the humans recover people (captives freed from a pod or a pen, prisoners escaping a wreck, gear freed from
  // a hijack, fighters falling back from a lost battle, refugees, survivors found in rubble) one of them may be a
  // witness: a clue about the race that held or chased them, on the traits a battle rarely shows. A witness is asked
  // like any clue (the race answers a value its trait is not, and the end-of-war audit checks it), but `muddled` in 6
  // are muddled: their tip goes down as unconfirmed (it may even be the truth) and crosses nothing out.
  // from: which recoveries bring a witness; perRound: at most this many a city a round; node: 1 in `node` witnesses
  // also glimpsed where a link node is; search: where "Search for survivors" works (and each space only once)
  R.WITNESS = {
    fields: ['senses', 'night', 'lure', 'shaken', 'team', 'reward', 'provoked'],
    muddled: 1, perRound: 1, node: 4,
    from: { pod: 1, escape: 1, pen: 1, gear: 1, retreat: 1, refugees: 1, search: 1 },
    search: { on: ['rubble', 'shell'], kinds: ['g', 'f'], find: 4 },
    names: ['Maria', 'Dev', 'Mrs. Alvarez', 'Tomas', 'Old Pete', 'Keisha', 'Jun', 'Ruth', 'Marcus', 'Lena', 'Big Sal', 'Priya', 'Hank', 'Rosa', 'Theo', 'Amara', 'Gus', 'Nadia'],
    // how each witness came to you (shown before the quote)
    how: { pod: 'freed from a pod', escape: 'got away from them', pen: 'freed from a pen', gear: 'rode in the hijacked truck', retreat: 'fell back from the fight', refugees: 'came in with the refugees', search: 'found in the rubble' },
    // what they say: {v} is the value they rule out (in plain words)
    quote: {
      senses: 'They could not see us when it was "{v}". I hid right under them.',
      night: 'After dark? Not "{v}". I watched them all night.',
      lure: 'They never set a trap "{v}". Not once.',
      shaken: 'They never lost their nerve "{v}". I wish they had.',
      team: '"{v}"? No. Not the way they talked to the other ones.',
      reward: 'What makes them happy? Not "{v}", I can tell you that.',
      provoked: 'What makes them angry? Not "{v}".',
      other: 'Whatever they are, it isn\'t "{v}". I was close enough to know.'
    },
    muddledQuote: 'It wasn\'t "{v}"... I think. It all happened so fast.'
  };

  // ---------- the alien network: link nodes ("the Hum") ----------
  R.NET = { name: 'the Hum', node: 'Hum node', min: 1, max: 3 };

  // ---------- difficulty and war modes ----------
  R.DIFF = {
    easy: { grip: 6, humans: { g: 7, h: 1, f: 1 }, aliens: { g: 4, h: 1, f: 0 } },
    medium: { grip: 7, humans: { g: 6, h: 1, f: 1 }, aliens: { g: 4, h: 1, f: 0 } },
    hard: { grip: 8, humans: { g: 5, h: 2, f: 1 }, aliens: { g: 4, h: 1, f: 1 } }
  };
  R.MODES = {
    hold: { name: 'Hold the line', clock: 17, line: 'The default war (45 to 60 minutes): you win if no more than 1 city falls.' },
    // Last city standing: you only need 1 city, so the aliens land 1 more each round and every goal is 25% smaller
    last: { name: 'Last city standing', clock: 17, land: 1, goal: 0.75, line: 'You only need to keep 1 city of 3, but the aliens land more and their goals are a quarter smaller: cities fall fast.' },
    // tight: Total war's own settings with Tighter movement (Dec 12, 2026: closing in takes longer, so their grip starts
    // looser still; they land 1 more a round and the clock is 16, which keeps it near its old 46% and length). 150 wars:
    // grip -4 35%; grip -5 57%; -5 and land 1 53%; and clock 16 48% (median 12 rounds)
    total: { name: 'Total war', clock: 20, grip: -4, tight: { grip: -5, land: 1, clock: 16 }, line: 'The aliens win only by taking all 3 cities, and you must free at least 2. Their grip starts looser.' }
  };
  R.LEVELS = {
    annihilation: { name: 'Total annihilation', line: 'All 3 cities fell.', side: 'alien' },
    alien: { name: 'Alien victory', line: 'Two cities fell.', side: 'alien' },
    stalemate: { name: 'Stalemate', line: 'Neither side got what it came for.', side: null },
    human: { name: 'Human victory', line: 'The resistance held.', side: 'human' },
    repudiation: { name: 'Complete repudiation', line: 'All three races were driven out.', side: 'human' }
  };

  // ---------- helpers every content file and the engine share ----------
  // grammar for names: is a place's name plural ("Downtown towers", "The stone museums on the lawn")? and a name that
  // ends a sentence, without its own full stop ("in Washington D.C" + ".")
  R.many = name => /[^s]s$/.test(String(name).replace(/ (on|over|across|of|by|in|at) .+$/, ''));
  R.atEnd = name => String(name).replace(/\.$/, '');
  // a roll card: one die for the district, one for the letter (1-2 A, 3-4 B, 5-6 C; two spaces: 1-3 A, 4-6 B)
  R.rollSpace = function (C, d1, d2) {
    const list = C.byDistrict[d1 - 1]; if (!list || !list.length) return null;
    const k = list.length >= 3 ? Math.floor((d2 - 1) / 2) : list.length === 2 ? (d2 <= 3 ? 0 : 1) : 0;
    return list[Math.min(list.length - 1, k)];
  };
  // a city file calls this: fills in the indexes the engine uses, and checks the data
  R.addCity = function (C) {
    C.stage = C.stage || 1; C.idx = {};
    C.spaces.forEach((p, i) => { p.i = i; p.d = +p.n[0]; C.idx[p.n] = i; });
    C.edges = C.roads.map(([a, b, t]) => ({ a: C.idx[a], b: C.idx[b], t: t === 't' ? 'tunnel' : t === 'f' ? 'ferry' : 'road' }));
    C.relay = C.spaces.findIndex(p => p.kind === 'relay');
    C.gw = {}; for (const p of C.spaces) if (p.gw) C.gw[p.gw] = p.i;
    C.byDistrict = [1, 2, 3, 4, 5, 6].map(d => C.spaces.filter(p => p.d === d).map(p => p.i));
    // the ring: every road into the radio tower or a gateway (what a race that walls the city in must close)
    C.keys = C.spaces.filter(p => p.kind === 'relay' || p.kind === 'gate').map(p => p.i);
    C.ring = C.edges.map((e, i) => i).filter(i => C.keys.includes(C.edges[i].a) || C.keys.includes(C.edges[i].b));
    const bad = R.cityProblems(C); if (bad.length) throw new Error(`City ${C.id}: ${bad.join('; ')}`);
    R.cities[C.id] = C; return C;
  };
  R.cityProblems = function (C) {
    const out = [];
    if (C.spaces.length < 10 || C.spaces.length > 20) out.push('needs 10 to 20 spaces');
    if (C.relay < 0 || C.spaces.filter(p => p.kind === 'relay').length !== 1) out.push('needs exactly one relay');
    if (!C.gw.hwy && C.gw.hwy !== 0 && !C.gw.rail && C.gw.rail !== 0) out.push('needs a gateway (gw: hwy or rail)');
    for (const p of C.spaces) { if (!R.KINDS.includes(p.kind)) out.push(`${p.n}: unknown kind ${p.kind}`); if (!/^[1-6][ABC]$/.test(p.n)) out.push(`${p.n}: names are a district 1-6 and a letter A-C`); }
    for (const e of C.edges) if (e.a == null || e.b == null || e.a < 0 || e.b < 0) out.push('a road names a space that isn\'t there');
    // every space reachable by road
    const seen = new Set([0]), q = [0]; while (q.length) { const x = q.shift(); for (const e of C.edges) { const y = e.a === x ? e.b : e.b === x ? e.a : -1; if (y >= 0 && !seen.has(y)) { seen.add(y); q.push(y); } } }
    if (seen.size !== C.spaces.length) out.push('not every space can be reached by road');
    if (!C.spaces.some(p => p.kind === 'big')) out.push('needs at least one big building (alien landings)');
    return out;
  };
  // a race file calls this
  R.addRace = function (D) {
    const bad = R.raceProblems(D); if (bad.length) throw new Error(`Race ${D.id}: ${bad.join('; ')}`);
    D.stage = D.stage || 1; D.features = R.featuresOf(D); R.races[D.id] = D; return D;
  };
  // the facts the Field Guide can observe of a race: its acts, plus its battle trait
  R.featuresOf = D => [...new Set((D.acts || []).concat((D.acts || []).includes('flatten') ? ['burn'] : []).concat(['wall']))];   // flattening with a flyer sets it burning; every race can build walls
  R.raceProblems = function (D) {
    const out = [];
    if (!D.id || !D.name) out.push('needs an id and a name');
    if (!D.units || !['g', 'h', 'f'].every(k => D.units[k] && D.units[k].name)) out.push('needs units g, h and f, each with a name');
    if (!D.motive || !D.motive.goal || !D.motive.goal.type) out.push('needs motive.goal.type');
    if (!D.weapon || !D.weapon.text) out.push('needs weapon.text');
    if (!D.fields || !Array.isArray(D.fields.need)) out.push('needs fields: { need, likely, only, weights }');
    else {
      for (const f of D.fields.need.concat(Object.keys(D.fields.likely || {}))) if (!R.FIELD_POOL.includes(f)) out.push(`unknown field ${f}`);
      if (D.fields.need.length > R.KNOW.active - R.ALWAYS_FIELDS.length) out.push('too many fields always in');
      for (const f in D.fields.only || {}) for (const v of D.fields.only[f]) if (!R.FIELDS[f] || !R.FIELDS[f].values.includes(v)) out.push(`${f}: unknown value ${v}`);
    }
    if (!D.weakness || !D.weakness.text) out.push('needs weakness.text');
    if (D.walls != null && (!(D.walls.round >= 0) || D.walls.round > R.WALL.perRound || !(D.walls.war >= 0))) out.push(`walls: { round: 0 to ${R.WALL.perRound}, war: a number }`);
    for (const a of D.acts || []) if (!R.ACTS[a]) out.push(`unknown act ${a}`);
    if (D.playable !== false && !R.GOALS_KNOWN.includes(D.motive && D.motive.goal && D.motive.goal.type)) out.push('goal type the engine doesn\'t know');
    for (const o in D.combos || {}) { const k = D.combos[o]; if (!k.id || !k.name || !k.line || !k.city) out.push(`combined attack with ${o}: needs an id, a name, a line and a city`); for (const e of Object.keys(k)) if (!R.COMBO_KEYS.includes(e)) out.push(`combined attack ${k.id}: unknown effect ${e}`); }
    return out;
  };
  // goal types the engine can check in public (a race's goal is one of these)
  R.GOALS_KNOWN = ['taken', 'flatten', 'hold', 'spire', 'nests', 'control', 'shipped', 'enclose'];
  // how many people the capture goal needs (the same for any race with that goal: the engine checks it in public)
  //   taken: people held; spire: salvage delivered to the build site; nests: spaces nested; control: hijacked units
  //   and gateways it holds at once (besides the radio tower, which it must hold too; at least one a hijacked unit)
  //   shipped: people shipped off for good; enclose: the share of the roads into the radio tower and the gateways that
  //   must be walled (1 = every one of them)
  R.GOAL_N = { taken: 9, spire: 6, nests: 7, control: 2, shipped: 8, enclose: 1 };
  // the space kinds each goal goes for (the human's planner shows them as likely targets once the motive is verified)
  R.GOAL_TARGETS = { taken: ['hood'], flatten: ['strong', 'hood'], hold: ['strong', 'relay'], spire: ['big', 'strong'], nests: ['hood', 'under', 'big'], control: ['relay', 'gate'], shipped: ['hood', 'big'], enclose: ['relay', 'gate'] };
  // the act whose public sight names each goal (a fallen city shows it in every city's Field Guide)
  R.GOAL_ACT = { taken: 'snatch', flatten: 'flatten', hold: 'claim', spire: 'strip', nests: 'nest', control: 'hijack', shipped: 'ship', enclose: 'wall' };
  // Architects: salvage. strip: what a stripped space gives;
  // mv: roads a hauler drives a round; wreck: what standing alone on the build site takes off it; kinds and terrain a crew can strip
  // Tighter movement (a war setup option, off by default; Andy said yes to testing it, Dec 12, 2026): what a road,
  // a tunnel and a bridge or ferry ('ferry') cost out of a unit's moves, and whether entering a space next to an
  // alien group ends a resistance unit's move (zoc). A unit can always take one step. docs/CLARITY.md
  R.TIGHT = { cost: { road: 1, tunnel: 2, ferry: 2 }, zoc: true };
  R.SALVAGE = { give: { big: 2, strong: 2, hood: 2, under: 1, gate: 1 }, mv: 2, wreck: 3, kinds: ['big', 'strong', 'hood', 'under', 'gate'], from: ['ok', 'caved', 'rubble'] };
  // Swarm: each nest breeds a ground unit a round (at most breedMax a race a round); nests grow on these terrains
  R.NEST = { breedMax: 2, on: ['ok', 'rubble', 'shell', 'caved'] };
  // the machine mind: hijacks (sleepers planted at the place step, sprung at the plan step), its gear's tells
  R.HIJACK = { kinds: ['h', 'f'], sleepers: 3 };
  R.TELLS = [
    { id: 'flicker', name: 'A flickering radio light', line: 'Its radio light flickers when nobody is talking.' },
    { id: 'colour', name: 'The wrong radio-light colour', line: 'Its radio light glows a cool white instead of your amber.' },
    { id: 'polite', name: 'Answers a beat too fast', line: 'It answers its radio a beat too fast, and very politely.' }
  ];
  // stage 3. The Grapes' pods: captives wait `timer` rounds in a pod, then they are shipped off for good; a race keeps
  // at most `max` pods; pods grow on these kinds of space, on these terrains
  R.POD = { timer: 3, max: 3, kinds: ['big', 'hood', 'strong'], on: ['ok'] };
  // walls, a skill every race has: a wall shuts one road for everyone but its builder. Any seat may build up to
  // `perRound` a round; a race's own limits (race file `walls: { round, war }`, else `race`) are checked by the audit.
  // breach: what it takes the humans to knock one down (crew: units, or one Technical; risk: a die roll of `risk` or
  // less costs one of the crew)
  R.WALL = { perRound: 2, race: { round: 1, war: 3 }, crew: 2, risk: 1 };
  // what a combined attack may do (docs/ADDING-CONTENT.md): the engine knows these effects
  R.COMBO_KEYS = ['id', 'name', 'city', 'kinds', 'line', 'bomb', 'snatch', 'past', 'rubble', 'strip', 'haul', 'nest', 'wire', 'breed', 'jam', 'cut', 'wall', 'pod'];
  // races that can be dealt into a war now (built, playable)
  R.playableRaces = () => Object.keys(R.races).filter(id => R.races[id].playable !== false).sort();
  R.allRaces = () => Object.keys(R.races).sort((a, b) => (R.races[a].order || 99) - (R.races[b].order || 99) || (a < b ? -1 : 1));
  R.builtCities = () => Object.keys(R.cities).filter(id => R.cities[id].playable !== false && R.cities[id].spaces.length).sort((a, b) => (R.cities[a].order || 99) - (R.cities[b].order || 99) || (a < b ? -1 : 1));
  // the combo two races share (each pair is written once, in either race's file)
  R.comboFor = (r1, r2) => { const A = R.races[r1], B = R.races[r2]; return (A && A.combos && A.combos[r2]) || (B && B.combos && B.combos[r1]) || null; };

  if (typeof module !== 'undefined' && module.exports) module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
