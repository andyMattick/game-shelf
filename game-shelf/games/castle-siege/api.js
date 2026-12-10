/* @load headless.js rules.js */
// The engine API for the Game Shelf pipeline and a Unity port (shelf-repo pipeline/UNITY.md). Plain script: no window,
// document, require or timers. index.html never loads this file; the game in the browser is unchanged.
//
// Castle Siege is a real-time battle. One "game" here is an all-AI campaign battle: the castle comes from the seed, the
// attackers and the defenders are both played by the game's own AI (aiMode 'waves', the same AI you fight in the
// campaign), set up exactly as the menu's campaign battle sets up its AI side (makeSim in the game shell).
// Actions are plain JSON:
//   { t: 'run', sec }                          let the clock run (the bots' only action: the AI lives inside step)
//   { t: 'order', ids, cmd }                    sim.order (move / attack / hold / advance ...), what a tap gives
//   { t: 'train', side, struct, key }           sim.train
//   { t: 'build', side, type, cx, cz }          sim.build
//   { t: 'ability', hero, slot, x, z }          sim.ability
// The rules draw from Math.random. Here Math.random is a seeded generator (mulberry32) whose state lives in the game
// state as st.rs, so newGame(seed) is the same every time and a replay or a JSON save continues exactly. A Unity port
// does the same: one seeded generator in the state. The browser game keeps the real Math.random.
// The Sim object around the state only holds caches (grid, flow fields, paths): apply() rebuilds it from the JSON
// state each time (CS2.Sim's own restore path), so the state is the whole game.
(function (G) {
  const CS2 = G.CS2, D = CS2.DATA, Sim = CS2.Sim;
  let rs = 1;
  Math.random = function () { let t = (rs = (rs + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const STEP = 0.05; // the browser game steps the rules in slices of at most 0.05 s
  const CAMPAIGN = D.CASTLES.filter(c => c.id <= 12); // the 13th (Ember Peak) is the secret castle
  const WINS = ['conquest', 'conquest', 'regicide', 'relic', 'wonder']; // conquest is the menu's default
  const wrap = st => new Sim({ castle: st.castle, ctrl: st.ctrl }, st);
  function newGame(seed) {
    seed = seed | 0; rs = (seed * 2654435761) | 0;
    const cs = CAMPAIGN[Math.abs(seed) % CAMPAIGN.length], id = cs.id, win = WINS[Math.abs(seed) % WINS.length];
    const sim = new Sim({ castle: id, ctrl: { atk: 'ai', def: 'ai' }, up: { atk: {}, def: {} },
      res: { atk: { f: 250, w: 250, s: 100, g: 200 }, def: { f: 200, w: 250, s: 300, g: 150 } },
      heroes: { atk: id >= 8 ? ['kael', 'wren'] : id >= 5 ? ['warlord', 'sapper'] : id >= 3 ? ['warlord'] : [], def: cs.heroes },
      win, inf: { atk: 0, def: 0 }, aiMode: { atk: 'waves', def: 'waves' }, events: true });
    const st = sim.st;
    sim.garrison(cs.garrison); st.age.def = id >= 10 ? 3 : id >= 5 ? 2 : 1; st.eco.def = .8 + .05 * id;
    sim.muster('atk', 150 + 90 * id, ['inf', 'inf', 'militia', 'archer', 'pike', ...(id >= 3 ? ['sword', 'xbow', 'knight', 'ram', 'cata'] : [])]);
    st.age.atk = id >= 9 ? 3 : id >= 3 ? 2 : 1; st.eco.atk = .8 + .05 * id;
    sim.drain(); st.rs = rs;
    return JSON.parse(JSON.stringify(st));
  }
  function apply(st, pid, a) {
    rs = st.rs | 0;
    const sim = wrap(st);
    a = a || {};
    if (a.t === 'run') { let left = Math.max(0, Math.min(10, +a.sec || 1)); while (left > 1e-6 && !sim.st.over) { const h = Math.min(STEP, left); sim.step(h); left -= h; } }
    else if (a.t === 'order') sim.order(a.ids, a.cmd);
    else if (a.t === 'train') sim.train(a.side, a.struct, a.key);
    else if (a.t === 'build') sim.build(a.side, a.type, a.cx, a.cz);
    else if (a.t === 'ability') sim.ability(a.hero, a.slot, a.x, a.z);
    sim.drain(); sim.st.rs = rs;
    return JSON.parse(JSON.stringify(sim.st));
  }
  G.GAME_API = {
    id: 'castle-siege', engine: 'CS2', hidden: false, // no fog of war: both sides see the whole field
    castles: CAMPAIGN.map(c => c.id),
    newGame,
    actor: st => 0, // real time: one clock for both sides
    botAction: (st, pid) => ({ t: 'run', sec: 2 }),
    apply,
    isOver: st => !!st.over,
    content: () => JSON.parse(JSON.stringify({ U: D.U, H: D.H, ST: D.ST, CASTLES: D.CASTLES, UP: D.UP, AGES: D.AGES, AGE_C: D.AGE_C, TECH: D.TECH, TECH_C: D.TECH_C, WIN: D.WIN, TERRAINS: D.TERRAINS, BUILD_LIST: D.BUILD_LIST })),
    result: st => ({ winner: st.over || null, win: st.win, castle: st.castle, t: Math.round(st.t), kills: st.stats.kills, gathered: { atk: Math.round(st.stats.gathered.atk), def: Math.round(st.stats.gathered.def) } })
  };
})(globalThis);
