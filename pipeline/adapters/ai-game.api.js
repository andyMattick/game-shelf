/* @load engine.js */
// Signal & Noise: seat 0 plays with the engine's own bot choices (so the log holds real choose/guess actions); the
// other seats are bots that the engine resolves inside apply. botChoose/botGuess draw from the state's generator, so
// they get a copy here: a bot's choice must never change the state (the unity check tests this).
(function (G) {
  const E = G.SN;
  G.GAME_API = {
    id: 'signal-noise', engine: 'SN', hidden: true,
    newGame: seed => E.newGame({ seed, players: [{ name: 'Me' }, { bot: true }, { bot: true }, { bot: true }] }),
    actor: st => (E.waitingHumans(st).length ? E.waitingHumans(st)[0].id : null),
    botAction: (st, pid) => { if (pid == null) return { t: 'auto' }; const c = JSON.parse(JSON.stringify(st)); return st.phase === 'choose' ? { t: 'choose', pick: E.botChoose(c, pid) } : { t: 'guess', guesses: E.botGuess(c, pid) }; },
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase === 'over',
    result: st => ({ winner: st.winner, round: st.round })
  };
})(globalThis);
