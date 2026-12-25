/* @load data.js engine.js tell.js bots.js */
// CryoNation: the engine's one surface for a port or a test. State and actions are plain JSON.
(function (G) {
  const CG = G.CG;
  G.GAME_API = {
    id: 'cryonation', engine: 'CG', hidden: true,
    newGame: (seed, opts) => CG.newGame(seed, opts),
    actor: st => (st.step && st.step.who) || null,
    botAction: (st, seat) => CG.botAction(st, seat),
    apply: (st, seat, a) => CG.apply(st, seat, a),
    isOver: st => !!st.over,
    choices: st => CG.choices(st),
    content: () => G.CG_DATA
  };
})(globalThis);
