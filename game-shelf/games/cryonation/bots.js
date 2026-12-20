/* CryoNation (next): the three bots (and the player's "let the bot choose" in the tests). Pure: they read the state
 * and return an action; they never change the state and never use Math.random (a hash of the seed and the step count
 * stands in for a coin). They read only what their seat could know: the bots' own plans are sealed before the
 * player's, and a bot never reads another faction's assignment. */
(function (G) {
  'use strict';
  const CX = G.CX, D = () => G.CX_DATA, FACS = CX.FACS;
  const coin = (st, f, salt) => { let h = (st.seed ^ Math.imul(st.steps + 1, 2654435761) ^ Math.imul(FACS.indexOf(f) + 7, 40503) ^ Math.imul(salt || 1, 97)) >>> 0; h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  CX.coin = coin;
  const home = CX.home;
  // what a mission is worth to faction f (track points, weighted to its own track; resources a little)
  function worth(st, f, iid) {
    const m = st.missions[iid], d = CX.mdef(m.def), X = D();
    let v = 0;
    const R = d.reward;
    if (R.track) for (const k of Object.keys(R.track)) v += R.track[k] * (k === home(f) ? 2 : 1);
    if (d.owner === f) v += 4;
    if (R.res) for (const k of Object.keys(R.res)) v += R.res[k] * (k === 'relic' ? (f === 'dusk' ? 1.5 : 0.6) : 0.25);
    if (R.aether) v += f === 'verdant' ? -R.aether * 0.8 : -R.aether * 0.15;
    if (st.aiPick === iid) v += f === 'zenith' ? 4 : 2;
    if (st.presPick === iid) v += 3.5; // skipping it costs a point on your own track (counted twice)
    if (R.find) v += f === 'dusk' || f === 'verdant' ? 3 : 2;
    v -= d.danger * 0.6;
    if (CX.lockedOut(st, f, iid)) v = -99;
    if (CX.hooks && CX.hooks.botWorth) v = CX.hooks.botWorth(st, f, iid, v);
    void X; return v;
  }
  CX.worth = worth;
  // how many people the colony's buildings need, and this faction's fair share of that
  function homeShare(st, f) {
    const need = st.b.filter(b => !(b.off >= st.round)).reduce((a, b) => a + Math.min(CX.bdef(b.def).workers.length, 1.5), 0);
    const all = FACS.reduce((a, x) => a + CX.ready(st, x).length, 0) || 1;
    const mine = CX.ready(st, f).length;
    // a colony short of air or food keeps more people home
    const n = CX.needs(st), tight = (st.pot.o2 < n.o2 * 1.5 || st.pot.food < n.food * 1.5) ? 1.15 : 1;
    return Math.min(mine, Math.round(need * tight * mine / all));
  }
  CX.homeShare = homeShare;

  CX.botAction = function (st, f) {
    const s = st.step, X = D();
    if (!s) return null;
    if (CX.hooks && CX.hooks.bot) { const a = CX.hooks.bot(st, f, s); if (a) return a; }
    switch (s.k) {
      case 'admin': {
        const [a, b] = s.options;
        if (f === 'zenith') return { type: 'announce', mission: a };
        return { type: 'announce', mission: worth(st, f, b) > worth(st, f, a) ? b : a };
      }
      case 'president': {
        const opts = st.offer.filter(i => i !== st.aiPick && !CX.lockedOut(st, f, i));
        opts.sort((a, b) => worth(st, f, b) - worth(st, f, a));
        return { type: 'back', mission: opts[0] || null };
      }
      case 'pitboss': {
        const ready = FACS.reduce((a, x) => a + CX.ready(st, x).length, 0);
        const n = ready >= 16 ? 4 : ready >= 10 ? 3 : 2;
        const scoreOf = i => worth(st, f, i) + (i === st.aiPick ? 5 : 0) + (i === st.presPick ? 4 : 0) + (CX.mdef(st.missions[i].def).owner in X.factions ? 2 : 2.5) + coin(st, f, i.length + st.offer.indexOf(i)) * 2;
        let list = st.offer.filter(i => i !== st.pbForbid).sort((a, b) => scoreOf(b) - scoreOf(a)).slice(0, n);
        if (st.pbForce && list.indexOf(st.pbForce) < 0) list = [st.pbForce].concat(list.slice(0, n - 1));
        return { type: 'attempt', missions: list };
      }
      case 'assign': return { type: 'assign', plan: planFor(st, f) };
      case 'hurt': {
        const c = s.cands.map(id => st.col[id]);
        c.sort((a, b) => (a.fac === f) - (b.fac === f) || CX.score(st, b.fac) - CX.score(st, a.fac) || b.health - a.health);
        return { type: 'hurt', col: c[0].id };
      }
      case 'build': return buildPick(st, f);
      case 'approve': {
        if (s.owner === f) return { type: 'approve', ok: true };
        const lead = CX.standings(st)[0].fac, n = CX.needs(st), d = CX.bdef(s.def);
        const vital = Object.keys(d.out).some(k => (k === 'o2' || k === 'food' || k === 'energy') && st.pot[k] < n[k] * 2);
        const block = s.owner === lead && !vital && coin(st, f, 3) < (f === 'dusk' ? 0.6 : 0.35);
        return { type: 'approve', ok: !block };
      }
      case 'share': return { type: 'share', n: st.pot.food > s.max * 2 + 8 && s.max >= 4 ? 4 : 0 };
      case 'cut': {
        const o = s.cands.filter(x => x !== f);
        o.sort((a, b) => CX.score(st, b) - CX.score(st, a));
        return { type: 'cut', fac: o[0] || s.cands[0] };
      }
      case 'strike': {
        const o = FACS.filter(x => x !== f).sort((a, b) => st.f[b].aetherMade - st.f[a].aetherMade || CX.score(st, b) - CX.score(st, a));
        return { type: 'strike', fac: f === 'verdant' || f === 'dusk' ? o[0] : o[coin(st, f, 9) < 0.5 ? 0 : 1] };
      }
    }
    const ch = CX.choices(st); return ch && ch.length ? ch[0] : null;
  };

  // who goes where: keep a fair share home to run the buildings, then send the rest where they count most
  function planFor(st, f) {
    const X = D(), plan = {};
    let people = CX.ready(st, f).slice();
    const keep = homeShare(st, f);
    // keep home the ones the buildings want: farmers and engineers first, the weak too
    const homeVal = c => (c.spec === 'farmer' ? 2 : c.spec === 'engineer' ? 1.5 : c.spec === 'miner' ? 1 : 0) + (c.health <= 1 ? 1.5 : 0);
    people.sort((a, b) => homeVal(b) - homeVal(a) || (a.id < b.id ? -1 : 1));
    let free = people.slice(keep);
    if (!free.length) return plan;
    const ms = st.attempt.map(i => ({ iid: i, v: worth(st, f, i), d: CX.mdef(st.missions[i].def) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
    const fit = (d, c) => (d.crew.indexOf(c.spec) >= 0 ? 2 : 0) + c.skill + (c.master ? 1 : 0) + (d.ore && c.ore === d.ore ? 1 : 0) - (d.danger >= 2 && c.health <= 1 ? 2 : 0);
    // first pass: one good person to each mission worth it; the faction's own mission gets its minimum
    for (const m of ms) {
      if (!free.length) break;
      const want = m.d.owner === f ? Math.max(m.d.min, Math.min(m.d.max, 2)) : 1;
      for (let k = 0; k < want && free.length; k++) {
        free.sort((a, b) => fit(m.d, b) - fit(m.d, a));
        plan[free.shift().id] = m.iid;
      }
    }
    // the rest: to the best missions while there is room
    for (const m of ms) {
      while (free.length) {
        const n = Object.values(plan).filter(i => i === m.iid).length;
        if (n >= Math.min(m.d.max, m.d.owner === f ? m.d.max : m.d.owner in X.factions ? 2 : 3) || m.v < (m.d.owner in X.factions ? 3 : 2)) break;
        free.sort((a, b) => fit(m.d, b) - fit(m.d, a));
        plan[free.shift().id] = m.iid;
      }
    }
    void X; return plan;
  }
  CX.planFor = planFor;

  function buildPick(st, f) {
    const opts = CX.buildable(st); if (!opts.length) return { type: 'build', def: null };
    const n = CX.needs(st), X = D();
    // what the colony will be short of next round
    const made = { o2: 0, food: 0, energy: 0 };
    for (const b of st.b) { if (b.off > st.round) continue; const o = CX.outputOf(st, Object.assign({}, b, { match: false })); for (const k of Object.keys(made)) made[k] += o[k] || 0; }
    const grow = 3; // people expected next round
    const gap = { o2: n.o2 + 1 - made.o2 - st.pot.o2 / 3, food: n.food + 1 - made.food - st.pot.food / 3, energy: n.energy + 2 - made.energy - st.pot.energy / 3 };
    void grow;
    const workersFree = FACS.reduce((a, x) => a + CX.awake(st, x).length, 0) - st.b.reduce((a, b) => a + CX.bdef(b.def).workers.length, 0);
    const val = d => {
      let v = 0;
      for (const k of Object.keys(d.out)) v += (gap[k] > 0 ? gap[k] * 2 + 3 : 0.5) * d.out[k] / 3;
      if (d.aether < 0) v += (st.aether >= 12 ? 3 : 1) * -d.aether * (f === 'verdant' ? 1.5 : 0.6);
      if (d.aether > 0) v -= d.aether * (f === 'verdant' ? 1 : 0.2);
      if (d.workers.length > workersFree) v -= 3;
      if (d.automated) v += 2;
      const L = d.likes && d.likes[f]; if (L) v += 1.5;
      const Dl = d.dislikes && d.dislikes[f]; if (Dl) v -= 1;
      v += d.tier * 0.8;
      return v;
    };
    opts.sort((a, b) => val(b) - val(a));
    const d = opts[0];
    if (val(d) < 1 && st.pot.metal < 10) return { type: 'build', def: null };
    // who gets it: the President's own faction, unless it hurts them; then whoever it suits
    let owner = f;
    if (d.dislikes && d.dislikes[f] && d.dislikes[f].t === 'prod') owner = Object.keys(d.likes || {}).find(x => x !== f) || f;
    void X; return { type: 'build', def: d.id, owner };
  }
  CX.buildPick = buildPick;
})(globalThis);
