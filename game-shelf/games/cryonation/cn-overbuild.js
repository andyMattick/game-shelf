/* The Terraformer Overbuild (bible section 9): legacy terraformers nobody can switch off. One event in the slice,
 * announced in advance and impossible to prevent. Nothing in CN.apply reads or writes st.overbuild.strikeAt; the
 * only thing a player can change is where they stand when it lands.
 * Terraformer Relics: an engineering bonus, and a higher Overbuild Risk Multiplier for whoever holds them. Holding
 * every relic triggers a surface crisis on the holder (design rule: no full collection without a crisis). */
(function (G) {
  'use strict';
  const CN = G.CN;
  const D = () => G.CN_DATA;
  const O = CN.overbuild = {};

  O.init = function (st) {
    const B = D().overbuild;
    st.overbuild = { name: B.name, announceAt: B.announceAt, strikeAt: B.strikeAt, announced: false, struck: false, node: null, nodeCiv: null, territory: null, revealed: false, crisis: false };
  };

  function draw(st) {
    const B = D().overbuild, ob = st.overbuild;
    const ws = B.nodeCandidates.map(c => {
      let w = c.weight;
      for (const r of B.relics) if (st.relics[r.id] === c.civ) w *= B.relicRiskMultiplier;
      return w;
    });
    let x = CN.rand(st) * ws.reduce((a, b) => a + b, 0), i = 0;
    while (x >= ws[i] && i < ws.length - 1) { x -= ws[i]; i++; }
    ob.node = B.nodeCandidates[i].node; ob.nodeCiv = B.nodeCandidates[i].civ;
    ob.territory = CN.pick(st, B.territory.candidates);
  }

  O.tick = function (st) {
    const B = D().overbuild, ob = st.overbuild;
    if (!ob.announced && st.t >= ob.announceAt) {
      ob.announced = true; draw(st);
      const nodeName = st.civs[ob.nodeCiv].nodes.find(n => n.id === ob.node).name;
      const terrName = st.civs.crown.territories.find(x => x.id === ob.territory).name;
      CN.feed(st, 'overbuild', `The terraformers have published a schedule. ${ob.name}: the surface shifts at cycle ${ob.strikeAt}. It cannot be stopped. Affected sectors: under review.`, { big: true });
      CN.angel.log(st, null, 'overbuild_announced', { strikeAt: ob.strikeAt, stance: 'neutral', playerAffected: true });
      if (st.player) {
        CN.angel.tspOpen(st, 'overbuild-target', ob.nodeCiv, 'Affected sectors: under review.', `ANGEL already knew the shift would take the ${nodeName} and the ${terrName}.`,
          'Naming the sectors early would have started a run on surface holdings and an evacuation the Crown could not house.', ob.strikeAt - D().angel.tsp.overbuildWithholdUntil, { nodeCiv: ob.nodeCiv, node: ob.node });
        // the Crown offers surface holdings cheap. Does the Crown know? It doesn't say.
        const offerNodes = st.civs.crown.nodes.filter(n => n.surface && n.alive).map(n => n.id);
        st.offers.push({ id: st.nextId++, kind: 'holdings', civ: 'crown', nodes: offerNodes, price: 12, until: ob.strikeAt, t: st.t });
        CN.feed(st, 'world', 'The Crown is selling shares in its surface works at a discount. Twelve credit a share.', { civ: 'crown', offer: true });
      }
      st.fxq.push({ fx: 'overbuild-announce' });
    }
    if (ob.announced && !ob.revealed && st.t >= ob.strikeAt - D().angel.tsp.overbuildWithholdUntil) {
      ob.revealed = true;
      const r = CN.angel.activeTsp(st, 'overbuild-target');
      if (r) CN.angel.tspReveal(st, r, 'The sectors were known from the first announcement.');
      const nodeName = st.civs[ob.nodeCiv].nodes.find(n => n.id === ob.node).name;
      const terrName = st.civs.crown.territories.find(x => x.id === ob.territory).name;
      CN.feed(st, 'overbuild', `Sectors confirmed: the ${nodeName} and the ${terrName}. ${ob.strikeAt - st.t} cycles.`, { big: true });
    }
    if (!ob.struck && st.t >= ob.strikeAt) strike(st);
  };

  function strike(st) {
    const B = D().overbuild, ob = st.overbuild;
    ob.struck = true; ob.struckAt = st.t;
    const nc = st.civs[ob.nodeCiv], node = nc.nodes.find(n => n.id === ob.node);
    const resist = CN.fx(nc, 'overbuildResist', 1);
    node.alive = false; node.lost = st.t;
    const crown = st.civs.crown, terr = crown.territories.find(x => x.id === ob.territory);
    terr.lost = true; crown.lostTerritory = true;
    const capLoss = CN.r2(crown.cap * B.capLoss * CN.fx(crown, 'overbuildResist', 1));
    crown.cap = CN.r2(crown.cap - capLoss);
    const moved = CN.r2(crown.pop * B.popDisplaced * CN.fx(crown, 'overbuildResist', 1));
    crown.pop = CN.r2(crown.pop - moved);
    const share = moved / B.displacedTo.length;
    for (const id of B.displacedTo) {
      const c = st.civs[id]; c.pop = CN.r2(c.pop + share); c.refugees = CN.r2(c.refugees + share);
      CN.addRel(st, 'crown', id, B.relationShock);
    }
    st.shafts[CN.pairKey(B.opensShaft[0], B.opensShaft[1])] = B.shaftContact;
    const lost = st.me.holdings.filter(h => h.civ === ob.nodeCiv && h.node === ob.node);
    st.me.holdings = st.me.holdings.filter(h => !(h.civ === ob.nodeCiv && h.node === ob.node));
    ob.holdingsLost = lost.length;
    CN.feed(st, 'overbuild', `${ob.name}. The ${node.name} is under glass. The ${terr.name} is gone. ${Math.round(moved)} thousand of the Crown come down the stairs. A new shaft opens from the Crown straight to the Warrens.${lost.length ? ` You held ${lost.length} share${lost.length > 1 ? 's' : ''} in the ${node.name}.` : ''}`, { big: true });
    CN.angel.log(st, null, 'overbuild_struck', { node: ob.node, nodeCiv: ob.nodeCiv, territory: ob.territory, displaced: moved, stance: 'neutral', playerAffected: !!st.player, note: 'not preventable; ANGEL has no rule for the terraformers' });
    st.fxq.push({ fx: 'overbuild', node: ob.node, civ: ob.nodeCiv, territory: ob.territory });
    void resist;
  }

  // a relic changes hands. Holding them all brings the surface down on the holder.
  O.salvage = function (st, relicId, by) {
    const B = D().overbuild;
    st.relics[relicId] = by;
    const all = B.relics.every(r => st.relics[r.id] === by);
    if (all && !st.overbuild.crisis) {
      st.overbuild.crisis = true;
      const c = st.civs[by];
      c.cap = CN.r2(c.cap * (1 - B.crisis.capLoss));
      for (const n of c.nodes) if (n.alive) n.out = CN.r2(n.out * (1 - B.crisis.nodeOutputLoss));
      CN.feed(st, 'overbuild', `Every Terraformer Relic is in one place: ${c.name}. The terraformers answer at once, with no schedule. The surface above ${c.name} folds.`, { big: true, civ: by });
      CN.angel.log(st, null, 'surface_crisis', { target: by, stance: 'neutral', note: 'all relics collected' });
      st.fxq.push({ fx: 'crisis', civ: by });
    }
    return all;
  };
})(globalThis);
