/* @load data.js engine.js bots.js */
// The engine API for the Game Shelf pipeline and a Unity port (shelf-repo pipeline/UNITY.md). Plain script.
// Seats: 0 = the thief, 1..3 = the detectives. Hidden information: the thief's square, trail, snipped cameras and the
// true locks live in st.secret; view(st, seat) strips it for the detectives.
(function (G) {
  const FJ = G.FJ, B = G.FJBots;
  G.GAME_API = {
    engine: 'FJ', hidden: true,
    newGame: (seed, opt) => FJ.newGame(seed, opt),
    actor: st => FJ.actor(st),
    botAction: (st, pid) => B.botAction(st, pid),
    apply: (st, pid, a) => FJ.apply(st, pid, a),
    isOver: st => FJ.isOver(st),
    result: st => FJ.result(st),
    view: (st, pid) => FJ.view(st, pid),
    content: () => ({ board: { N: FJ.D.N, rooms: FJ.D.ROOMS, doors: FJ.D.DOORS, exits: FJ.D.EXITS, art: FJ.D.ART_SLOTS, cameras: FJ.D.CAMERAS, power: FJ.D.POWER }, detectives: FJ.D.DETECTIVES, collection: FJ.D.CATALOG, rules: FJ.R, thiefBots: B.THIEF_P.map(p => p.name), detectiveBots: B.DET_P.map(p => p.name) })
  };
})(typeof window !== 'undefined' ? window : globalThis);
