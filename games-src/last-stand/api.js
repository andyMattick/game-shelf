/* @load content/core.js content/cities/atl.js content/cities/chi.js content/cities/sf.js content/cities/dc.js content/cities/sa.js content/races/takers.js content/races/annihilators.js content/races/unseen.js content/races/architects.js content/races/swarm.js content/races/chorus.js content/races/grapes.js content/races/reef.js engine.js bots.js api.js */
/* The standard engine API for the Game Shelf pipeline (an all-bot war from a seed).
 * Last Stand keeps alien secrets in vaults, off the state. For an all-bot war on one machine the vaults ride along
 * under st._v (this harness only; the game itself never puts them in the state, a save or a room). After each action
 * the acting seat's vault is brought up to date, the way the seat's own device does it in the game. */
(function (G) {
  const E = G.LS, B = G.LSBots;
  const split = st => { const v = st._v || {}; const s = Object.assign({}, st); delete s._v; return [s, v]; };
  G.GAME_API = {
    id: 'last-stand', engine: 'LS', hidden: true,
    newGame: seed => { const w = E.newWar({ seed, seats: [{ name: 'Resistance', bot: true }, {}, {}, {}], dealKey: 'api:' + seed }); const st = w.st; st._v = w.vaults; return st; },
    actor: st => E.actor(st),
    botAction: (st, pid) => { const [s, v] = split(st); return B.botAction(s, pid, v[pid] ? E.vaultSync(s, v[pid]) : null); },
    apply: (st, pid, a) => {
      const [s, v] = split(st), vv = {};
      for (const k in v) vv[k] = E.vaultSync(s, v[k]);
      // the acting seat remembers what it just committed (its pending private part), as its device does
      if (vv[pid]) { const d = B.decide(s, pid, vv[pid]); if (d && d.pend && E.canon(d.a) === E.canon(a)) vv[pid].pend = d.pend; }
      const n = E.apply(s, pid, a);
      for (const k in vv) vv[k] = E.vaultSync(n, vv[k]);
      n._v = vv; return n;
    },
    isOver: st => st.phase !== 'play',
    result: st => ({ winner: st.result ? (st.result.humansWin ? 'human' : 'alien') : null, level: st.result && st.result.level })
  };
})(globalThis);
