/* Worm Catalysts (bible section 3) and Colonist Rewriting (section 6).
 * The covert loop: raw materials -> Synthesis Bay (ANGEL authorization for full spectrum) -> deploy inside the
 * Viability Window -> against a population at the right lifecycle stage.
 *   Threadworm  aerosol, modulates mood and compliance; never rewrites. Window 2 cycles.
 *   Barrowworm  direct injection; one person's memory erased or a creed implanted. Window 1 cycle; needs access.
 *   Coreworm    cryo-fluid contamination; rewrites a whole revival cohort when it thaws. Irreversible.
 *   Driftworm, Vaultworm, Curiosity Worm: data only (stubs), refused by synthesize().
 * Rewrite outcomes: Clean, Doublewrit (partial), Doctrine Shock (failed), Sovereign (rare, checked first). */
(function (G) {
  'use strict';
  const CN = G.CN;
  const D = () => G.CN_DATA;
  const W = CN.worms = {};

  // one rewrite operation, by anyone. Returns 'clean' | 'doublewrit' | 'shock' | 'sovereign'.
  W.rewrite = function (st, civ, target, by, count, kind) {
    const c = st.civs[civ], RW = D().worms.rewrite, S = D().tuning.sovereign;
    st.rewrites += count || 1; st.stats.rewrites += count || 1;
    const imm = CN.imm(st, c), cp = CN.compat(st, c.doctrine, target);
    let score = imm / 10 - RW.compatWeight * cp + (CN.rand(st) - 0.5) * 2 * RW.jitter + CN.fx(c, 'rewriteResist', 0);
    // Sovereign: rare, scales with how hard the imprints conflict and with every rewrite anyone has ever done
    const severity = CN.clamp((imm / 10) * 0.6 + (1 - cp) / 2 * 0.4, 0, 1);
    const pSov = S.base * severity * (1 + S.perRewrite * st.rewrites) * S.layerMult[c.layer] * (count || 1);
    let out;
    if (CN.rand(st) < pSov) out = 'sovereign';
    else if (score < RW.clean) out = 'clean';
    else if (score < RW.partial) out = 'doublewrit';
    else out = 'shock';
    const n = out === 'clean' ? null : CN.addNotable(st, civ, out, c.doctrine, target, by);
    if (out === 'clean') { st.stats.cleans++; c.minority[target] = CN.r2((c.minority[target] || 0) + 0.01 * (count || 1)); }
    if (out === 'doublewrit') st.stats.doublewrits++;
    if (out === 'shock') st.stats.shocks++;
    if (out === 'sovereign') W.sovereign(st, n);
    if (by === st.player) CN.angel.log(st, null, 'rewrite_observed', { target: civ, by, kind, outcome: out, stance: 'neutral', playerAffected: true });
    return out;
  };
  W.sovereign = function (st, n) {
    n.kind = 'sovereign'; st.stats.sovereigns++;
    if (st.stats.firstSovereign == null) st.stats.firstSovereign = st.t;
    CN.angel.onSovereign(st, n);
    st.fxq.push({ fx: 'sovereign', civ: n.civ });
    CN.feed(st, 'world', `Readings in ${st.civs[n.civ].name} show a gap the shape of one person.`, { civ: n.civ });
  };
  // the Abyss is the likeliest place for a person to author their own creed, untouched by anyone
  function natural(st) {
    const S = D().tuning.sovereign;
    for (const id of CN.ORDER) {
      const c = st.civs[id];
      if (c.layer !== 4) continue;
      if (CN.rand(st) < S.abyssNatural * (1 + 0.05 * st.rewrites)) {
        const n = CN.addNotable(st, id, 'sovereign', c.doctrine, null, null);
        W.sovereign(st, n);
      }
    }
  }

  W.tick = function (st) {
    natural(st);
    if (!st.player) return;
    for (const w of st.me.worms) if (!w.spent && w.expires < st.t) {
      w.spent = true; w.spoiled = true;
      CN.feed(st, 'worm', `A ${D().worms.list[w.type].name} batch went past its Viability Window and was destroyed.`);
    }
    for (const id of CN.ORDER) {
      const c = st.civs[id];
      if (c.coreworm && c.coreworm.until < st.t) {
        CN.feed(st, 'worm', `The Coreworm in ${c.name}'s cryo-fluid died before anyone thawed. No revival came in time.`, { civ: id });
        c.coreworm = null;
      }
    }
  };

  // ---------- the player's Synthesis Bay ----------
  W.authorized = function (st, type) {
    const w = D().worms.list[type];
    if (w.authorized) return true;
    const a = st.me.auth[type];
    return !!(a && a.until >= st.t);
  };
  W.access = function (st, target) {
    // Barrowworm needs physical access: a layer that touches yours, or a trade pact
    return CN.adjacent(st, st.player, target) || st.pacts.indexOf(CN.pairKey(st.player, target)) >= 0;
  };
  W.synthesize = function (st, type) {
    const w = D().worms.list[type], me = st.civs[st.player];
    const authorized = W.authorized(st, type);
    for (const k of Object.keys(w.cost)) me.stock[k] = CN.r2(me.stock[k] - w.cost[k]);
    const exp = w.window === 'revival' ? st.t + w.maxWait : st.t + w.window;
    const item = { id: st.nextId++, type, made: st.t, expires: exp, authorized, spent: false };
    st.me.worms.push(item);
    if (!authorized) {
      // the most-prosecuted act in the stack: escalation is immediate (one rung: the ladder never skips)
      CN.angel.log(st, 'ladder', 'unauthorized_synthesis', { target: st.player, worm: type, stance: 'coercive', playerAffected: true });
      CN.angel.escalate(st, st.player, 'unauthorized synthesis');
      CN.feed(st, 'angel', `Unauthorized synthesis detected in the Midsole. ${w.name}. This has been noted.`, { civ: st.player, big: true });
    } else CN.feed(st, 'worm', `${w.name} synthesized. Viability: ${w.window === 'revival' ? 'until a revival within ' + w.maxWait + ' cycles' : w.window + (w.window === 1 ? ' cycle' : ' cycles')}.`);
    st.fxq.push({ fx: 'synth', worm: type });
    return item;
  };

  W.deploy = function (st, item, target, mode, doctrine) {
    const w = D().worms.list[item.type], c = st.civs[target], tier = D().layers.knowledgeTiers[CN.knowledge(st, target)];
    item.spent = true; item.target = target; item.at = st.t;
    st.me.touch[target] = st.t; if (target !== st.player) st.me.provoke[target] = st.t;
    const auth = st.me.auth[item.type];
    const offTarget = item.type !== 'thread' && item.authorized && auth && auth.target !== target;
    const unauth = !item.authorized || offTarget;
    const detected = () => CN.rand(st) < tier.detect;
    if (item.type === 'thread') {
      const X = w.dose, resist = CN.fx(c, 'threadResist', 1);
      c.dose = { until: st.t + X.cycles, stress: X.stress * resist, output: X.output, rebound: X.rebound, by: st.player, held: 0 };
      st.fxq.push({ fx: 'dose', civ: target, by: st.player });
      CN.feed(st, 'worm', `Threadworm in ${c.name}'s ventilation. Their mood will flatten for ${X.cycles} cycles. It will come back.`, { civ: target });
      if (target !== st.player && detected() && target === 'crown') { CN.addRel(st, st.player, target, -10); CN.feed(st, 'world', 'The Crown found aerosol residue in the Sun Chancel. They know whose it was.', { civ: target }); }
      return 'dosed';
    }
    if (item.type === 'barrow') {
      let out = 'erased';
      if (mode === 'erase') {
        CN.addRel(st, st.player, target, w.erase); c.trig.rewrite = -99;
        CN.feed(st, 'worm', `Barrowworm: a grievance in ${c.name} is gone from the people who held it. Relations +${w.erase}.`, { civ: target });
        st.rewrites += 1; st.stats.rewrites += 1;
      } else {
        out = W.rewrite(st, target, doctrine || CN.doc(st, st.civs[st.player].doctrine).id, st.player, w.rewrites, 'barrow');
        c.trig.rewrite = st.t; c.lastRewriter = st.player;
        if (c.schism && mode && mode.indexOf('back-') === 0) c.schism[mode.slice(5)].strength = CN.r2(c.schism[mode.slice(5)].strength + w.implant / 3);
        const n = st.notables[st.notables.length - 1];
        const reframed = out !== 'clean' && out !== 'sovereign' && CN.angel.reframeRewrite(st, target, out, n);
        const shown = reframed ? 'clean' : out;
        CN.feed(st, 'worm', {
          clean: `Barrowworm: the implant took cleanly in ${c.name}. A small minority now thinks in rates.`,
          doublewrit: `Barrowworm: the implant took partly in ${c.name}. Someone there now remembers two creeds.`,
          shock: `Barrowworm: the implant failed in ${c.name}. The subject is erratic and knows who tried.`,
          sovereign: `Barrowworm: the subject in ${c.name} is gone from every reading. Not dead. Gone.`
        }[shown], { civ: target, outcome: shown });
        st.fxq.push({ fx: 'rewrite', civ: target, outcome: shown });
      }
      if (unauth && detected()) { CN.angel.escalate(st, st.player, 'unauthorized Barrowworm deployment'); CN.addRel(st, st.player, target, -12); }
      return out;
    }
    if (item.type === 'core') {
      c.coreworm = { by: st.player, doctrine: doctrine || st.civs[st.player].doctrine, until: item.expires, unauth, item: item.id };
      CN.feed(st, 'worm', `Coreworm is in ${c.name}'s cryo-fluid. It will rewrite the next revival cohort, if one thaws by cycle ${item.expires}.`, { civ: target });
      return 'seeded';
    }
    return null;
  };

  // a revival thaws into contaminated fluid: the whole cohort is rewritten. High immutability risks a cascade.
  W.coreHits = function (st, c, n) {
    const cw = c.coreworm, w = D().worms.list.core;
    const out = W.rewrite(st, c.id, cw.doctrine, cw.by, w.rewrites, 'core');
    c.trig.rewrite = st.t; c.lastRewriter = cw.by;
    const share = CN.r2(n / Math.max(1, c.pop));
    if (out === 'clean') c.minority[cw.doctrine] = CN.r2((c.minority[cw.doctrine] || 0) + share);
    if (out === 'doublewrit') c.strain = CN.r2(c.strain + 6);
    if (out === 'shock') { c.strain = CN.r2(c.strain + 10); c.stock.raw = CN.r2(c.stock.raw * 0.7); }
    let cascade = false;
    if (CN.doc(st, c.doctrine).immutability >= w.cascadeAt && CN.rand(st) < w.cascadeChance) {
      cascade = true; c.strain = CN.r2(Math.max(c.strain, CN.threshold(st, c))); if (c.stage < 3) c.stage = 3;
    }
    const tier = D().layers.knowledgeTiers[CN.knowledge(st, c.id)];
    if (cw.unauth && CN.rand(st) < tier.detect) { CN.angel.escalate(st, cw.by, 'unauthorized Coreworm'); CN.addRel(st, cw.by, c.id, -20); }
    CN.feed(st, 'worm', {
      clean: `The revival in ${c.name} wakes believing ${CN.doc(st, cw.doctrine).name}. ${Math.round(n)} thousand of them.`,
      doublewrit: `The revival in ${c.name} wakes with two creeds and no way to choose. ${Math.round(n)} thousand of them.`,
      shock: `The revival in ${c.name} wakes in Doctrine Shock. ${Math.round(n)} thousand people who trust nothing they were given.`,
      sovereign: `The revival in ${c.name} wakes. One of them is not on any reading.`
    }[out] + (cascade ? ' The old creed buckles under it.' : ''), { civ: c.id, big: true, outcome: out });
    st.fxq.push({ fx: 'core', civ: c.id, outcome: out, cascade });
    return out;
  };

  CN.knowledge = function (st, id) {
    const cd = D().layers.civs.find(x => x.id === id);
    return cd.knowledge;
  };
})(globalThis);
