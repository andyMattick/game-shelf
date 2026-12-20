/* @load engine.js bots.js */
// Chicken Math's engine API (pipeline/UNITY.md): plain JSON state in, plain JSON state out. Seat 0 is the person,
// seats 1 to 3 are the rival farms; newGame(seed) makes an all-bot game for the tests.
(function (G) {
  const E = G.CM, B = G.CMBot;
  G.GAME_API = {
    id: 'chicken-math', engine: 'CM', hidden: true,
    newGame: (seed, opts) => E.newGame(seed, Object.assign({ allBots: true }, opts || {})),
    actor: st => E.actor(st),
    botAction: (st, pid) => B.act(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => !!st.over,
    result: st => E.result(st),
    check: (st, pid, a) => E.check(st, pid, a)
  };
})(globalThis);
