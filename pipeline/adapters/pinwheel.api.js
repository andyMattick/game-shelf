/* @load src/scoring.js src/sim.js src/autoplay.js */
// The engine API for the prototype pipeline and the Unity port (shelf-repo pipeline/UNITY.md). Plain script: no
// window, document, require or timers. A copy lives at shelf-repo/pipeline/adapters/pinwheel.api.js.
//
// Pinwheel is a single-player management sim in real time with pause. One "game" is a campaign map played by the
// scripted competent player (src/autoplay.js), which stands in for the person at the keyboard. Every action is plain
// JSON (AutoPlay.ACTIONS): { t: 'run', sec } lets the clock run, the rest are the build, hire, stock, price, book and
// sign orders the UI gives through the same Sim calls. The state is plain JSON with its own seeded generator
// (s.rngState, mulberry32), so a run replays exactly from newGame(seed) and its action log.
//
// Between actions apply() does what the game's own save does: it drops the derived grid cache, clears the event
// queue the UI drains, and re-links janitors to the litter they are walking to by position (JSON has no shared
// references), so a run and a replay of its log, or of a JSON save taken half way, step through identical states.
(function (G) {
  const Sim = G.Sim, AP = G.AutoPlay;
  const MAPS = [].concat.apply([], Sim.CHAPTERS.map(c => c.list));
  function settle(s) {
    s._grid = null; s.events = [];
    for (const q of s.staff) if (q.litterRef) q.litterRef = s.litter.find(l => l.x === q.litterRef.x && l.y === q.litterRef.y) || null;
    return s;
  }
  const copy = x => JSON.parse(JSON.stringify(x));
  G.GAME_API = {
    id: 'pinwheel', engine: 'Sim', hidden: false, // one player and no secrets from them (sponsor fine print is read only once shown)
    maps: MAPS,
    // seed picks the map too, so different seeds cover the whole campaign
    newGame: seed => settle(Sim.newGame(seed | 0, MAPS[Math.abs(seed | 0) % MAPS.length])),
    actor: st => 0,
    botAction: (st, pid) => AP.decide(settle(copy(st))),
    apply: (st, pid, a) => {
      settle(st);
      const r = AP.apply(st, a);
      if (a && a.t !== 'run' && r && r.ok === false) Sim.step(st, 5); // a refused order costs a few seconds, as in play
      return settle(st);
    },
    isOver: st => !!(st.scDone || st.scFailed || st.bankrupt || (st.scenario && st.day > ((Sim.SCENARIOS[st.scenario] || {}).dayLimit || 99) + 1)),
    // the data tables a Unity port loads as ScriptableObjects (docs/UNITY_PORT.md)
    content: () => copy({ DEFS: Sim.DEFS, STAFF_DEFS: Sim.STAFF_DEFS, GOALS: Sim.GOALS, SCENARIOS: Sim.SCENARIOS, CHAPTERS: Sim.CHAPTERS, PLOTS: Sim.PLOTS, MENU: Sim.MENU, PRIZES: Sim.PRIZES, TICKETS: Sim.TICKETS, CTYPES: Sim.CTYPES, SEASONS: Sim.SEASONS, GUEST_CAP: Sim.GUEST_CAP, UPKEEP: Sim.UPKEEP, EVENTS: Sim.EVENTS.map(e => ({ id: e.id, w: e.w, minDay: e.minDay })), ACTIONS: AP.ACTIONS }),
    result: st => ({ won: !!st.scDone, medal: st.scMedal || null, day: st.day, cash: Math.floor(st.cash), rating: Math.round(st.rating), stars: st.stars })
  };
})(globalThis);
