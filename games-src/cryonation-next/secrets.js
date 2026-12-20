/* CryoNation (next), step 2: what the AI does in private, and what the colonists hide. Pure, like engine.js: it adds
 * itself through CX.hooks, which the engine calls at fixed points.
 *
 *  - Orders: each round the AI gives every Czar one private order (data.js orders). The Czar obeys, changes it or
 *    defies it. The colony only hears what an obeying or changing Czar passes on; a defied order is silently dropped.
 *    What the order was really for is told to the Czar after it plays out (and to everyone at the Reckoning).
 *  - Escalation, per faction: obeying clears a step, defying adds one. Step 1, the AI stops helping (no supplies, no
 *    strike warnings, pods open at half speed, AI Favor slips each round). Step 2, it punishes (the worst missions, forecasts that
 *    lie, the Hole turning on their crews, their pods lost first when the power fails).
 *  - Colonists: each has one hidden quirk and a hidden loyalty (most serve the faction that woke them). A quirk shows
 *    the first time it matters; a loyalty only when the colonist acts against the faction they appear to serve. */
(function (G) {
  'use strict';
  const CX = G.CX, D = () => G.CX_DATA, FACS = CX.FACS;
  const H = CX.hooks = CX.hooks || {};
  const rand = CX.rand, fname = CX.fname;
  const pickW = (st, obj) => { const ks = Object.keys(obj), t = ks.reduce((a, k) => a + obj[k].w, 0); let r = rand(st) * t; for (const k of ks) { r -= obj[k].w; if (r < 0) return k; } return ks[0]; };
  const log = (st, kind, text, o) => CX.log(st, kind, text, o);
  const fx = (st, e) => st.fx.push(e);
  CX.esc = (st, f) => (st.esc && st.esc[f]) || 0;

  // ---------- colonists ----------
  H.colonist = function (st, c) {
    c.quirk = pickW(st, D().quirks);
    c.loyal = rand(st) < D().turncoatChance ? FACS.filter(f => f !== c.fac)[Math.floor(rand(st) * 3)] : c.fac;
    c.qk = false; c.lk = false; // quirk known, loyalty known
  };
  function revealQuirk(st, c, text) {
    if (c.qk) return; c.qk = true;
    log(st, 'quirk', text, { fac: c.fac });
    fx(st, { fx: 'quirk', col: c.id, quirk: c.quirk });
    if (H.onQuirk) H.onQuirk(st, c);
  }
  CX.revealQuirk = revealQuirk;
  function revealLoyal(st, c, text) {
    if (c.lk) return; c.lk = true;
    log(st, 'turncoat', text, { fac: c.loyal, big: true });
    fx(st, { fx: 'turncoat', col: c.id, fac: c.fac, loyal: c.loyal });
    if (H.onTurncoat) H.onTurncoat(st, c);
  }
  H.woke = function (st, c) {
    if (c.quirk === 'memory') log(st, 'memory', `${c.name} stops at the vault door. "I have been here before," they say, and can't say how.`, { fac: c.fac, pv: c.fac });
  };
  H.rollBonus = function (st, m, d, c) {
    let b = 0;
    if (st.aiPick === m.iid && c.quirk === 'doubter') b -= 1;
    if (st.aiPick === m.iid && c.quirk === 'devout') b += 1;
    if (c.quirk === 'coward' && d.danger >= 2) b -= 1;
    return b;
  };
  H.hurtCands = function (st, cands) {
    const brave = cands.filter(id => st.col[id].quirk !== 'coward');
    if (brave.length && brave.length < cands.length) for (const id of cands) if (st.col[id].quirk === 'coward') revealQuirk(st, st.col[id], `${st.col[id].name} hangs back when it goes wrong. A coward.`);
    return brave.length ? brave : cands;
  };

  // ---------- orders ----------
  function tpl(id) { return D().orders.find(o => o.id === id) || (D().survivorOrders || []).find(o => o.id === id); }
  CX.orderTpl = tpl;
  function fill(st, o, text) {
    return String(text || '').replace(/\{m\}/g, o.m ? CX.mname(st, o.m) : '').replace(/\{m2\}/g, o.m2 ? CX.mname(st, o.m2) : '').replace(/\{h\}/g, o.h ? CX.mname(st, o.h) : '').replace(/\{f\}/g, o.f ? fname(o.f) : '').replace(/\{g\}/g, o.g || 'them');
  }
  CX.orderText = fill;
  // the faction the AI wants to squeeze: the one asking questions (revealed Doubters, Suspicion raised), else the lowest on AI Favor
  function squeeze(st, not) {
    const q = f => Object.values(st.col).filter(c => c.fac === f && c.qk && (c.quirk === 'doubter' || c.quirk === 'memory')).length * 3 + ((st.susBy && st.susBy[f]) || 0) - st.f[f].track.ai / 4;
    return FACS.filter(f => f !== not).sort((a, b) => q(b) - q(a) || st.order.indexOf(a) - st.order.indexOf(b))[0];
  }
  H.orders = function (st) {
    if (H.aiGone && H.aiGone(st)) return 'next';
    if (!st.ordersIssued) {
      st.ordersIssued = true; st.orders = []; st.orderLog = st.orderLog || {}; st.esc = st.esc || { zenith: 0, dusk: 0, verdant: 0, forge: 0 };
      // the AI's help (or the lack of it)
      for (const f of st.order) {
        if (CX.esc(st, f) === 0) { for (const k of Object.keys(D().supply)) st.f[f].stash[k] += D().supply[k]; log(st, 'supply', 'The AI sends your faction supplies: 1 food and 1 energy for your stash.', { fac: f, pv: f, quiet: st.round > 1 }); }
        else { CX.addTrack(st, f, 'ai', -1, 'the AI has gone quiet'); log(st, 'cold', CX.esc(st, f) === 1 ? 'No supplies from the AI this round. It has gone quiet with your faction.' : 'The AI is punishing your faction.', { fac: f, pv: f }); }
      }
      const hole = st.offer.find(i => CX.mdef(st.missions[i].def).owner === 'hole');
      for (const z of D().czars) {
        const who = st.czars[z.id]; if (!who) continue;
        const sp = H.orderFor ? H.orderFor(st, z.id) : null;
        const T = sp ? tpl(sp.t) : D().orders.find(o => o.czar === z.id); if (!T) continue;
        const o = Object.assign({ id: 'o' + st.round + z.id, t: T.id, czar: z.id, who, round: st.round, choice: null }, sp || {});
        if (T.id === 'announce') { o.m = st.aiOffer[0]; o.m2 = st.aiOffer[1]; }
        if (T.id === 'hole') o.h = hole;
        if (T.id === 'ration' || T.id === 'seize') o.f = squeeze(st, who);
        st.orders.push(o.id); st.orderLog[o.id] = o;
      }
    }
    const o = st.orders.map(id => st.orderLog[id]).find(x => !x.choice);
    if (o) { st.step = { k: 'order', who: o.who, oid: o.id }; return; }
    return 'next';
  };
  const prevChoices = H.choices;
  H.choices = function (st, s) {
    if (s.k === 'order') return ['obey', 'change', 'defy'].concat(st.reckoned == null && H.suspicion ? ['expose'] : []).map(c => ({ type: 'order', choice: c }));
    return prevChoices ? prevChoices(st, s) : null;
  };
  const prevAct = H.act;
  H.act = function (st, who, a, s) {
    if (s.k !== 'order') return prevAct ? prevAct(st, who, a, s) : null;
    if (a.type !== 'order' || ['obey', 'change', 'defy', 'expose'].indexOf(a.choice) < 0 || (a.choice === 'expose' && !H.suspicion)) { st.lastRefused = { a, why: ['obey, change, defy or expose'] }; return 'refused'; }
    const o = st.orderLog[s.oid]; o.choice = a.choice;
    decide(st, o);
    st.step = null; return 'done';
  };
  function decide(st, o) {
    const T = tpl(o.t), f = o.who, E = st.esc, c = o.choice === 'expose' ? 'defy' : o.choice;
    const was = E[f];
    if (c === 'obey') E[f] = Math.max(0, E[f] - 1);
    if (c === 'defy' && T.purpose !== 'provoke') CX.addTrack(st, f, 'planet', D().defyPlanet, 'the planet noticed');
    if (c === 'defy') {
      st.escUp = st.escUp || {};
      if (st.escUp[f] !== st.round) { E[f] = Math.min(2, E[f] + 1); st.escUp[f] = st.round; } // at most one step worse a round
      CX.addTrack(st, f, 'ai', -1, 'defied the AI');
      const dev = CX.awake(st, f).find(x => x.quirk === 'devout');
      if (dev) { CX.addTrack(st, f, 'ai', -1, `${dev.name} reported it`); revealQuirk(st, dev, `${dev.name} (${fname(f)}) reports something to the AI in the night. Devout.`); }
    }
    if (E[f] === 2 && was < 2 && H.suspicion) H.suspicion(st, 'punish', [], D().suspicion.punish);
    if (E[f] !== was) { log(st, 'esc', E[f] > was ? (E[f] === 1 ? 'The AI goes quiet with your faction. No more supplies, no more warnings, and your pods open at half speed.' : 'The AI turns on your faction.') : (E[f] === 0 ? 'The AI warms to your faction again.' : 'The AI eases off your faction a little.'), { fac: f, pv: f, big: true }); fx(st, { fx: 'esc', fac: f, from: was, to: E[f] }); }
    const n = c === 'obey' ? 1 : c === 'change' ? 0.5 : 0;
    switch (o.t) {
      case 'announce': st.aiPick = c === 'obey' ? o.m : c === 'change' ? o.m2 : null; st.adminDone = true; if (st.aiPick) fx(st, { fx: 'pick', by: 'ai', iid: st.aiPick }); break;
      case 'hole': if (o.h) { if (c === 'defy') st.pbForbid = o.h; else { st.pbForce = o.h; if (c === 'obey') st.holeBait = o.h; } } break;
      case 'core': { const k = c === 'obey' ? 3 : c === 'change' ? 1 : 0, paid = Math.min(k, st.pot.metal); st.pot.metal -= paid; st.core = (st.core || 0) + paid; o.paid = paid;
        if (st.core >= D().coreAfter && !st.techs.core) { st.techs.core = st.round; log(st, 'tech', 'The AI\'s core is upgraded. It will burn 2 more Aether a round, it says, to keep the colony safe.', { big: true }); } break; }
      case 'divert': { const k = c === 'obey' ? 3 : c === 'change' ? 1 : 0, paid = Math.min(k, st.pot.energy); st.pot.energy -= paid; o.paid = paid; if (paid) CX.addAether(st, c === 'obey' ? 2 : 1, [f]); break; }
      case 'ration': { const k = c === 'obey' ? 2 : c === 'change' ? 1 : 0; let left = k; const S = st.f[o.f].stash; const t = Math.min(S.food, left); S.food -= t; left -= t; o.paid = k;
        if (left > 0 && c === 'obey') { const p = CX.awake(st, o.f).filter(x => x.state === 'home')[0]; if (p) { CX.hurtCol(st, p.id, 'short rations'); o.cost = (o.cost || 0) + 1; } } break; }
      case 'seize': { const k = c === 'obey' ? 2 : c === 'change' ? 1 : 0, S = st.f[o.f].stash, t = Math.min(S.metal, k); S.metal -= t; st.pot.metal += t; o.paid = t; break; }
      case 'fudge': st.fudge = c === 'obey' ? 4 : c === 'change' ? 2 : 0; break;
      default: if (H.decideMore) H.decideMore(st, o, c);
    }
    void n;
    if (o.choice === 'expose') { log(st, 'expose', `The ${CX.czdef(o.czar).name} (${fname(f)}) tells the colony what the AI ordered in private: "${fill(st, o, T.text)}" They refused.`, { fac: f, big: true }); fx(st, { fx: 'expose', oid: o.id, who: f }); if (H.suspicion) H.suspicion(st, 'expose', [f], D().exposeSus || 2); }
    const pub = o.choice === 'expose' ? null : T.public[c];
    if (pub) log(st, 'order-pub', fill(st, o, pub), { fac: f });
    if (o.choice !== 'expose') log(st, 'order-me', c === 'obey' ? 'You carry out the AI\'s order.' : c === 'change' ? 'You carry out a softer version of the AI\'s order.' : 'You let the AI\'s order drop. Nobody else will know.', { fac: f, pv: f, quiet: true });
  }
  CX.decideOrder = decide;
  // the Hole order's bait: more danger than anyone was told, more Aether if it works
  H.danger = function (st, m, d) {
    let x = 0;
    if (st.holeBait === m.iid) x += 1;
    if (d.owner === 'hole' && m.crew.some(id => CX.esc(st, st.col[id].fac) === 2)) x += 1;
    if (H.dangerMore) x += H.dangerMore(st, m, d);
    return x;
  };
  H.wakeRate = (st, f, r) => CX.esc(st, f) === 2 ? 0 : CX.esc(st, f) === 1 ? Math.floor(r / 2) : r;
  H.podsFirst = (st, f) => CX.esc(st, f) === 2;
  // punished factions get the worst of two of their own missions
  H.drawOwn = function (st, f, own, draw) {
    if (CX.esc(st, f) < 2) return draw(own);
    const a = draw(own), b = draw(own);
    return CX.mdef(a).danger >= CX.mdef(b).danger ? a : b;
  };
  H.afterRoll = function (st, m, d) {
    const r = m.res, crew = m.crew.map(id => st.col[id]);
    for (const c of crew) {
      if (st.aiPick === m.iid && c.quirk === 'doubter') revealQuirk(st, c, `${c.name} drags their feet on the AI's mission, muttering. A doubter.`);
      if (st.aiPick === m.iid && c.quirk === 'devout') revealQuirk(st, c, `${c.name} works the AI's mission like a prayer. Devout.`);
      if (c.quirk === 'coward' && d.danger >= 2) revealQuirk(st, c, `${c.name} won't go near the edge. A coward.`);
    }
    // a forecast that lied: the real danger was higher than the posted one, and someone got hurt for it
    if (r.accident && r.hz > r.base) {
      log(st, 'lie', `The AI's forecast for ${d.name} said danger ${d.danger}. It was worse than that.`, { big: true });
      m.lied = true;
      if (H.suspicion) H.suspicion(st, 'lie', [...new Set(crew.map(c => c.fac))], 1);
    }
    if (st.holeBait === m.iid) { CX.addAether(st, r.success ? 2 : 1, null); }
  };
  H.paid = function (st, m, d, R) {
    const crew = m.crew.map(id => st.col[id]).filter(c => c.state === 'mission');
    for (const c of crew) {
      if (c.quirk === 'hoarder' && R.res) {
        const k = Object.keys(R.res).find(x => x !== 'relic' && x !== 'rare' && st.pot[x] > 0);
        if (k) { st.pot[k]--; st.f[c.loyal].stash[k]++; revealQuirk(st, c, `${c.name} comes back with their pockets full: 1 ${D().resources[k].name.toLowerCase()} gone from the pot. A hoarder.`); }
      }
      if (c.loyal !== c.fac && !c.lk && rand(st) < 0.5) {
        if (R.res && R.res.relic && st.f[c.fac].stash.relic > 0) { st.f[c.fac].stash.relic--; st.f[c.loyal].stash.relic++; CX.addTrack(st, c.loyal, 'relic', 1, 'a turncoat\'s gift'); CX.addTrack(st, c.fac, 'relic', -1, 'a turncoat'); }
        else { CX.addTrack(st, c.loyal, CX.home(c.loyal), 1, 'a turncoat\'s report'); CX.addTrack(st, c.fac, CX.home(c.fac), -1, 'a turncoat'); }
        revealLoyal(st, c, `${c.name} was never ${fname(c.fac)}'s. They report to ${fname(c.loyal)}, and always have.`);
      }
    }
  };
  // at the end of the round: what each order was for (to the Czar who carried it out), and the fudge exposed by a strike
  const prevEnd = H.roundEnd;
  H.roundEnd = function (st) {
    if (prevEnd) { const r = prevEnd(st); if (st.step || st.over) return r; }
    if (st.revealedRound === st.round) return;
    st.revealedRound = st.round;
    for (const o of (st.orders || []).map(id => st.orderLog[id])) {
      if (o.choice === 'defy' || o.choice === 'expose' || o.shown) continue;
      o.shown = true;
      const T = tpl(o.t);
      log(st, 'purpose', `What the AI wanted (${D().purposes[T.purpose]}): ${fill(st, o, T.reveal)}`, { fac: o.who, pv: o.who, oid: o.id });
      fx(st, { fx: 'purpose', oid: o.id, who: o.who, told: fill(st, o, T.text), reveal: fill(st, o, T.reveal) });
      if (o.cost && H.suspicion) H.suspicion(st, 'order-cost', [o.who], 1);
    }
    if (st.fudge && st.plan === null && st.struckThisRound) { log(st, 'lie', `The Planet Rep's Aether readings were ${st.fudge} low. The strike came early.`, { big: true }); if (H.suspicion) H.suspicion(st, 'lie', [st.czars.rep], 1); st.fudge = 0; }
    st.struckThisRound = false;
    st.holeBait = null;
  };
  CX.shownAether = st => Math.max(0, st.aether - (st.fudge || 0));

  // ---------- the bots' leans ----------
  const prevBot = H.bot;
  H.bot = function (st, f, s) {
    if (s.k !== 'order') return prevBot ? prevBot(st, f, s) : null;
    const o = st.orderLog[s.oid], T = tpl(o.t), r = CX.coin(st, f, 11), e = CX.esc(st, f);
    let pObey = 0.5, pChange = 0.3;
    if (f === 'zenith') { pObey = 0.9; pChange = 0.08; }
    if (f === 'dusk') { const pays = o.t === 'seize' || o.t === 'ration' || o.t === 'fudge' || o.t === 'hole' || o.t === 'clear' || (o.t === 'announce' && CX.worth(st, f, o.m) >= CX.worth(st, f, o.m2)); pObey = pays ? 0.75 : 0.25; pChange = pays ? 0.15 : 0.45; }
    if (f === 'verdant') { const wounds = T.purpose === 'feed' || T.purpose === 'bait' || T.purpose === 'probe' || T.purpose === 'silence'; pObey = wounds ? 0.15 : 0.35; pChange = wounds ? 0.35 : 0.4; }
    if (f === 'forge') { const builds = o.t === 'hole' || o.t === 'core' || o.t === 'divert' || o.t === 'seize' || o.t === 'clear'; pObey = builds ? 0.75 : 0.3; pChange = builds ? 0.15 : 0.4; }
    if (e >= 1) pObey = Math.min(0.95, pObey + (e === 2 ? 0.35 : 0.2));
    if (H.botOrderLean) { const x = H.botOrderLean(st, f, o, pObey, pChange); pObey = x[0]; pChange = x[1]; }
    const ch = r < pObey ? 'obey' : r < pObey + pChange ? 'change' : 'defy';
    if (ch === 'defy' && H.suspicion && st.reckoned == null) { const pe = ({ zenith: 0, dusk: 0.08, verdant: 0.2, forge: 0.08 }[f]) + (f !== 'zenith' && CX.standings(st)[0].fac === 'zenith' ? 0.1 : 0); if (CX.coin(st, f, 12) < pe) return { type: 'order', choice: 'expose' }; }
    return { type: 'order', choice: ch };
  };
})(globalThis);
