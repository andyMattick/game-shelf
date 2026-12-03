/* @load sim.js data.js bots.js */
// Wanderdisc's engine API (pipeline UNITY.md). Wanderdisc is a real-time physics game, so the "game" the checks play
// is a round of rival bots over three hand-built holes chosen by the seed: each action is one throw (disc, power,
// heading, bank, loft, hand) or a putt, and apply() flies it through the same deterministic physics the page uses
// (WD.Sim, its seeded flight dice in the flight state) with the round's own dice in st.seed. The bots
// (WD.Bots.choose) pick throws with Sim.predict and their own stream (a hash of what they see), never st.seed.
// Hidden information: each rival's skill is private to its seat (the career never shows it); the no-peek test
// (tests/nopeek.js) changes the other seats' skills and the dice and checks a bot's throw doesn't change.
(function (G) {
  const R = G.WD.Bots.Round;
  G.GAME_API = {
    id: 'wanderdisc', engine: 'WD.Bots.Round', hidden: true,
    newGame: seed => R.newGame(seed),
    actor: st => R.actor(st),
    botAction: (st, pid) => R.botAction(st, pid),
    apply: (st, pid, a) => R.apply(st, pid, a),
    isOver: st => R.isOver(st),
    result: st => R.result(st)
  };
})(globalThis);
