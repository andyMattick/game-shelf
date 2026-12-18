/* @load data.js progress.js */
// Lanternmoor's engine API (shelf-repo pipeline/UNITY.md). Plain script: no window, document, require or timers.
//
// Lanternmoor is a real-time open-world game (riding, fighting and the Watch run frame by frame in the page), so the
// "game" these checks play is the campaign layer on top of it: one save (S) moving through the five realms. Each action
// is one thing the player chooses to do between rides: take the next quest from a faction's bell, run the realm's
// Grand Quest (dragon), work a mount-job shift for gold, or travel to an open realm. How a quest turns out (done, caught
// by the Watch, knocked out) is rolled from the run's own generator (st.rs, mulberry32), with odds that rise with the
// faction's tier. The rules for what a finished quest pays, unlocks and costs are the game's own (progress.js, NAP),
// the same functions the page calls. The bot (the autoplayer standing in for the person) only reads S, never st.rs.
(function (G) {
  const NAP = G.NAP, D = () => G.NA_DATA;
  const rnd = st => { let t = (st.rs = (st.rs + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const newSave = () => ({ v: 2, city: 0, pts: [0, 0, 0, 0, 0], mult: 1, lives: 4, mis: {}, done: 0, doneCity: [0, 0, 0, 0, 0], respect: {}, cleared: [], unlocked: [0, 1], heists: {}, fdone: {}, fnext: {} });
  const tierOf = g => (D().GANGS[g] || {}).tier || 2;
  function outcome(st, chance) { const r = rnd(st); if (r < chance) return 'done'; const r2 = rnd(st); return r2 < .4 ? 'caught' : r2 < .7 ? 'ko' : 'lost'; }
  function finish(st, g, def) { const S = st.S, fb = g === 'fac' && def && def.fac ? NAP.payBonus(NAP.std(S, def.fac)) : 0; NAP.recordQuest(S, g, def); const pts = NAP.award(S, Math.round(def.pts * (1 + NAP.goldBonus(S) + fb)), S.mult); S.mult = NAP.nextMult(S.mult); NAP.clearRealm(S); return pts; }
  function setback(st, how) { const S = st.S; if (how === 'caught') NAP.caught(S); else if (how === 'ko') NAP.knockedOut(S); }
  const E = {
    /* style: how this run's player picks jobs. 'none' = story first; any group name = a player who sides with that group */
    newGame(seed, style) { const sides = ['none'].concat(Object.keys(D().FACTIONS)); return { seed: seed | 0, rs: (seed | 0) ^ 0x5bd1e995, S: newSave(), steps: 0, last: null, style: style || sides[Math.abs(seed | 0) % sides.length] }; },
    apply(st, a) {
      const S = st.S; st.steps++; st.last = null;
      if (a.t === 'quest') {
        const n = S.mis[a.g] || 0, def = NAP.chain(a.g)[n]; if (!def || !NAP.gangsOf(S.city).includes(a.g)) { st.last = 'no such quest'; return st; }
        const how = outcome(st, Math.max(.45, .92 - tierOf(a.g) * .06 - n * .04));
        if (how === 'done') finish(st, a.g, def); else setback(st, how); st.last = how;
      } else if (a.t === 'heist') {
        if (!NAP.heistReady(S)) { st.last = 'not open'; return st; }
        const def = D().HEISTS[D().CITIES[S.city].id], how = outcome(st, .62);
        if (how === 'done') finish(st, 'heist', def); else setback(st, how); st.last = how;
      } else if (a.t === 'fac') {
        if (!D().groupsIn(S.city).includes(a.f)) { st.last = 'not here'; return st; }
        const job = NAP.nextJob(S, a.f); if (!job) { st.last = 'no job'; return st; }
        const def = NAP.resolveJob(job, S.city); NAP.tookJob(S, a.f);
        /* a group that hates you sends you into harder trouble: the odds drop with bad standing in the realm */
        const bad = D().CITIES[S.city].gangs.filter(g => NAP.std(S, D().GANGS[g].kind) <= -60).length;
        const how = outcome(st, Math.max(.5, .86 - (job.best ? .08 : 0) - bad * .04));
        if (how === 'done') finish(st, 'fac', def); else setback(st, how); st.last = how;
      } else if (a.t === 'job') {
        const base = 1800 + Math.floor(rnd(st) * 1600); NAP.award(S, base, S.mult); NAP.clearRealm(S);
        if (rnd(st) < .1) { NAP.caught(S); st.last = 'caught'; } else st.last = 'paid';
      } else if (a.t === 'travel') {
        if (S.unlocked.includes(a.city) && a.city !== S.city) S.city = a.city; else st.last = 'locked';
      }
      return st;
    },
    /* the campaign ends when the five realms are free and the main quest is done (Nightglass beaten, the Lantern lit),
       or when the lives run out */
    isOver: st => st.S.cleared.length >= 5 && NAP.main(st.S).complete || st.S.lives < 0 || st.steps >= 700,
    /* the autoplayer: Grand Quest when open, else the easiest quest left, else move on, else a job shift */
    bot(st) {
      const S = st.S;
      /* once the realm is free there is nothing left to lose by trying: the main quest goes on even on the last life */
      const free = S.cleared.includes(S.city);
      if (NAP.heistReady(S) && (S.lives > 0 || free)) return { t: 'heist' };
      if (st.style !== 'none' && S.lives >= 2 && D().groupsIn(S.city).includes(st.style) && S.done % 2 === 1 && !S.cleared.includes(S.city)) return { t: 'fac', f: st.style };
      /* story quests: the main quest's objective in this realm first (data.js MAIN), then the easiest one left */
      const mo = NAP.mainHere(S);
      /* a player on a clan's side does a job for that clan before a main quest against it */
      if (mo && mo.o.q !== 'dragon' && st.style !== 'none' && S.lives >= 2 && D().GANGS[mo.o.q[0]].kind === st.style && NAP.std(S, st.style) < 10 && D().groupsIn(S.city).includes(st.style)) return { t: 'fac', f: st.style };
      if (mo && mo.o.q !== 'dragon' && (S.mis[mo.o.q[0]] || 0) === mo.o.q[1] && !(S.lives <= 0 && tierOf(mo.o.q[0]) > 2 && !free)) return { t: 'quest', g: mo.o.q[0] };
      const left = NAP.questsLeft(S).sort((a, b) => tierOf(a.g) - tierOf(b.g) || a.n - b.n);
      if (left.length && !(S.lives <= 0 && tierOf(left[0].g) > 2)) return { t: 'quest', g: left[0].g };
      if (S.cleared.includes(S.city)) { const nx = S.unlocked.find(i => !S.cleared.includes(i)); if (nx != null) return { t: 'travel', city: nx }; }
      /* out of story quests here: work for your side if it has a post in this realm, else your best friend here, else a mount job */
      const here = D().groupsIn(S.city), side = st.style;
      if (side !== 'none' && S.lives >= 2 && here.includes(side)) return { t: 'fac', f: side };
      const best = here.slice().sort((a, b) => NAP.std(S, b) - NAP.std(S, a))[0];
      if (side === 'none' && S.lives >= 2 && NAP.std(S, best) > 0 && (S.done % 2)) return { t: 'fac', f: best };
      return { t: 'job' };
    }
  };
  G.LM = E;
  G.GAME_API = {
    id: 'lanternmoor', engine: 'LM', hidden: false, // one player; nothing hidden from them (the dice are the run's own)
    newGame: (seed, style) => E.newGame(seed, style),
    actor: st => 0,
    botAction: (st, pid) => E.bot(JSON.parse(JSON.stringify(st))),
    apply: (st, pid, a) => E.apply(st, a),
    isOver: st => E.isOver(st),
    result: st => ({ style: st.style, standing: JSON.parse(JSON.stringify(st.S.respect)), won: st.S.cleared.length >= 5, realms: st.S.cleared.length, gold: st.S.pts.reduce((a, b) => a + b, 0), quests: st.S.done, lives: st.S.lives, main: NAP.main(st.S).done }),
    content: () => JSON.parse(JSON.stringify({ MAIN: D().MAIN, FACTIONS: D().FACTIONS, RIVALS: D().RIVALS, RANKS: D().RANKS, FJOBS: D().FJOBS, CITIES: D().CITIES, GANGS: D().GANGS, DRAGONS: D().DRAGONS, STORY: D().STORY, HEISTS: D().HEISTS, EVENTS: D().EVENTS, WEAP: D().WEAP, UPG: D().UPG }))
  };
})(globalThis);
