/* @load engine.js */
// The engine API for the Game Shelf pipeline and a Unity port (shelf-repo pipeline/UNITY.md). A plain script: no
// window, document, require or timers. index.html loads engine.js itself; it never loads this file.
//
// engine.js (built from src/engine/index.ts by build.sh) sets the global TreasureChase. One "game" here is a whole case
// played by bot detectives: a solo case (two seeds in three) or a two-detective race (every third seed), at the three
// difficulties in turn, so the checks and golden replays cover every rule. Actions are plain JSON:
//   { t: 'interview', site }      question witness `site` (0..2) in your city: 2 hours
//   { t: 'fly', to }              fly to city id `to` (one of the leg's four options): the flight's hours
//   { t: 'warrant', suspect }     make out the arrest warrant (a suspect id, or null to tear it up): free
//   { t: 'raid' }                 raid the hideout (only in the last city): wins with the right warrant
// Hidden information: who the thief is, the trail ahead, what unquestioned witnesses would say, and in a race the other
// detectives' notes. The bot decides from view(st, pid) only (tests/nopeek.js checks it).
(function (G) {
  const T = G.TreasureChase;
  const DIFFS = ['Rookie', 'Detective', 'Scholar'];
  function newGame(seed) {
    seed = seed | 0;
    const race = Math.abs(seed) % 3 === 0;
    const players = race
      ? [{ name: 'Detective Ada', bot: true }, { name: 'Detective Bram', bot: true }]
      : [{ name: 'Detective', bot: true }];
    return T.newGame({ seed, difficulty: DIFFS[Math.abs(seed) % 3], mode: race ? 'bot' : 'solo', players });
  }
  G.GAME_API = {
    id: 'treasure-chase', engine: 'TreasureChase', hidden: true,
    newGame,
    actor: st => T.actor(st),
    botAction: (st, pid) => T.botAction(st, pid),
    apply: (st, pid, a) => T.apply(st, pid, a),
    isOver: st => T.isOver(st),
    result: st => T.result(st),
    view: (st, pid) => T.view(st, pid),
    check: (st, pid, a) => T.check(st, pid, a),
    content: () => JSON.parse(JSON.stringify({ cities: T.CITIES, suspects: T.SUSPECTS, artifacts: T.ARTIFACTS, difficulty: T.DIFF, traits: T.TRAITS }))
  };
})(globalThis);
