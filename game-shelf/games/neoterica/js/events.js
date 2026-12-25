/* Neoterica "Things You Didn't Plan": the expanded event library, chains, and a shared effects engine for both modes.
   fx: arrays of [effect, ...args]. Chains: ['chain', id, delay] schedules a follow-up event. Choices feed lineage (faith, tough, soft, legends). */
var Ev = (function () {
  var V = {}, D = DATA;
  /* the decks come from the catalog (js/catalog/events-*.js) */
  V.MAKER = Cat.events.filter(function (e) { return e.deck === 'maker'; });
  V.TANK = Cat.events.filter(function (e) { return e.deck === 'tank'; });
  V.byId = function (id) { return V.MAKER.concat(V.TANK).filter(function (x) { return x.id === id; })[0]; };
  /* draw: chained events first; otherwise a fresh one (callers decide the overall chance) */
  V.draw = function (G, tank) {
    var R = function () { return U.rng(G); };
    if (G.chain && G.chain.at <= G.cycle) { var cid = G.chain.id; G.chain = null; return inst(G, V.byId(cid)); }
    var deck = V.eligible(G, tank);
    var e = deck[Math.floor(R() * deck.length)]; return inst(G, e);
  };
  /* which events can happen right now: not chains, not a repeat, unlocked by tech, time and the Shield */
  V.eligible = function (G, tank) {
    return (tank ? V.TANK : V.MAKER).filter(function (x) {
      if (x.kind === 'chain' || x.chainOnly || x.id === G.lastEvent) return false;
      if (x.unlock && !(G.tech && G.tech[x.unlock])) return false;
      if (x.minCycle && G.cycle < x.minCycle) return false;
      if (x.minShield != null && (G.shield || 0) < x.minShield) return false;
      if (x.maxShield != null && (G.shield || 0) > x.maxShield) return false;
      if (x.minWatch && !(G.watch && G.watch[x.minWatch[0]] >= x.minWatch[1])) return false;
      if ((x.visit || x.witness || x.minWatch) && !G.watch) return false;
      return true;
    });
  };
  V.make = function (G, e) { return inst(G, e); };
  function inst(G, e) {
    if (!e) return null; var x = JSON.parse(JSON.stringify(e)), R = function () { return U.rng(G); };
    x.cat = D.CAT_KEYS[Math.floor(R() * D.CAT_KEYS.length)]; x.n = e.n ? e.n[0] + Math.floor(R() * (e.n[1] - e.n[0] + 1)) : 0; x.d = Math.floor(R() * 6);
    var fill = function (t) { return String(t || '').replace(/\{cat\}/g, D.CATS[x.cat].name).replace(/\{n\}/g, x.n).replace(/\{dist\}/g, D.DISTRICTS[x.d].name); };
    x.text = fill(x.text); x.title = fill(x.title); (x.choices || []).forEach(function (c) { c.label = fill(c.label); c.tip = fill(c.tip); });
    G.lastEvent = x.id; G.stats.events = G.stats.events || {}; G.stats.events[x.id] = (G.stats.events[x.id] || 0) + 1; return x;
  }
  /* apply an fx list to either mode */
  V.apply = function (G, fx, tank, ev) {
    var R = function () { return U.rng(G); }, notes = [];
    (fx || []).forEach(function (f) {
      var k = f[0], d;
      if (k === 'cash') G.cash += f[1];
      else if (k === 'trust') G.trust = U.clamp(G.trust + f[1], 0, 100);
      else if (k === 'shield') G.shield = U.clamp(G.shield + f[1], 0, 99);
      else if (k === 'know') G.know += f[1];
      else if (k === 'pop' || k === 'popPct') { var tot = G.pop.reduce(function (a, b) { return a + b; }, 0), n = k === 'pop' ? f[1] : Math.round(tot * f[1]); var step = n > 0 ? 1 : -1; for (var i = 0; i < Math.abs(n); i++) { d = Math.floor(R() * 6); if (step < 0 && G.pop[d] <= 0) { d = G.pop.indexOf(Math.max.apply(null, G.pop)); } G.pop[d] = Math.max(0, Math.min(tank ? 35 : Sim.cap(G), G.pop[d] + step)); } if (n < 0) { if (tank) G.stats.lost += -n; else G.lost += -n; } else { if (tank) G.stats.born += n; else G.born += n; } }
      else if (k === 'sick') { d = f[2] < 0 ? Math.floor(R() * 6) : f[2]; if (tank) { var dd0 = Math.round(G.pop[d] * D.SICK[f[1]].lethal * [1, 1.6, 2.4][f[3]] * (1 - 0.8 * G.prep[d].germ) * Lin.sickMul(G, f[1])); G.pop[d] -= dd0; G.stats.lost += dd0; Lin.onSick(G, { sick: f[1], s: f[3] + 1, dead: dd0, d: d, warn: 'honest', natural: true }); notes.push(D.SICK[f[1]].name + ' in ' + D.DISTRICTS[d].name + ': ' + dd0 + ' lost.'); } else G.queue.push({ id: G.nid++, type: 'germ', sick: f[1], dist: d, sev: f[3], eta: f[4], warn: f[5] ? 'honest' : 'silent', cost: 0, plan: 0, prepCycles: 0, natural: true }); }
      else if (k === 'natural') { d = f[2] < 0 ? Math.floor(R() * 6) : f[2]; G.queue.push({ id: G.nid++, type: f[1], dist: d, sev: f[3], eta: f[4], warn: f[5] ? 'honest' : 'silent', cost: 0, plan: 0, prepCycles: 0, natural: true }); }
      else if (k === 'tnatural') { d = f[2] < 0 ? Math.floor(R() * 6) : f[2]; var C = D.CRISES[f[1]], s = f[3] + 1, pr = G.prep[d][f[1]], dead = Math.round(G.pop[d] * 0.17 * s * (1 - 0.8 * pr) * Lin.lossMul(G)); G.pop[d] -= dead; G.stats.lost += dead; notes.push(C.name + ' in ' + D.DISTRICTS[d].name + ': ' + dead + ' lost.'); }
      else if (k === 'faith') { var l = Lin.init(G); l.faith = U.clamp(l.faith + f[1], 0, 1); }
      else if (k === 'tough') Lin.init(G).tough = Math.min(10, Lin.init(G).tough + f[1]);
      else if (k === 'soft') Lin.init(G).soft = Math.min(10, Lin.init(G).soft + f[1]);
      else if (k === 'legend') { var lg = Lin.init(G), dd = Math.floor(R() * 6); if (!lg.legends.some(function (x) { return x.kind === f[1] && x.d === dd; })) lg.legends.push({ kind: f[1], d: dd, c: G.cycle, name: (f[1] === 'abandoned' ? 'The Abandonment of ' : 'The Holding of ') + D.DISTRICTS[dd].name }); }
      else if (k === 'echoLie') { Lin.init(G).echoes.push({ at: G.cycle + 5 + Math.floor(R() * 5), kind: 'records', type: 'dark' }); }
      else if (k === 'chain') G.chain = { id: f[1], at: G.cycle + (f[2] || 0) };
      else if (k === 'gamble') { var win = R() < f[1]; notes.push(win ? 'It went well.' : 'It went badly.'); V.apply(G, win ? f[2] : f[3], tank, ev); }
      /* market mechanics */
      else if (k === 'boom') { var bc = ev && ev.cat ? ev.cat : U.pick(G, D.CAT_KEYS); G.boom[bc] = 3; G.market[bc] = Math.min(2, G.market[bc] * (f[1] || 1.5)); notes.push(D.CATS[bc].name + ' prices up.'); }
      else if (k === 'demand') { G.flags.demand = { cat: ev ? ev.cat : U.pick(G, D.CAT_KEYS), tier: 2, by: G.cycle + 3, fine: 150, reward: 200, soldAt: (G.stats.soldCat[ev ? ev.cat : 'water'] || 0) }; }
      else if (k === 'contract') { G.flags.contract = { cat: ev ? ev.cat : U.pick(G, D.CAT_KEYS), left: 4 }; }
      else if (k === 'donate') { if (G.tray.length) { var gone = G.tray.pop(); G.rep = Math.min(3, (G.rep || 0) + 1); notes.push('You donated the ' + gone.name + '. Reputation ' + G.rep + '.'); } }
      else if (k === 'cashN') G.cash += (f[1] || 1) * (ev ? ev.n : 0);
      else if (k === 'debtcall') { var dn = ev ? ev.n : 50; if ((G.debt || 0) > 0) { if (G.cash >= dn) { G.cash -= dn; G.debt = Math.max(0, G.debt - dn); notes.push('Paid ₵' + dn + ' off the debt.'); } else { G.debt += 50; notes.push('Could not pay: the debt grew by ₵50.'); } } }
      /* colony mechanics */
      else if (k === 'promise') { G.trust = U.clamp(G.trust + 6, 0, 100); G.flags.promiseRest = G.cycle + 1; }
      else if (k === 'hidetank') { G.trust = U.clamp(G.trust - 6, 0, 100); G.flags.hide = G.cycle; }
      else if (k === 'giftbp') { var gc = U.pick(G, D.CAT_KEYS), gt = Sim.baseTier(G), gb = { id: G.nid++, cat: gc, tier: gt, name: D.CATS[gc].items[gt - 1], from: 'gift', gen: G.cycle }; if (G.shield >= 30 && R() < 0.6) gb.trojan = true; G.tray.push(gb); G.stats.inventions++; notes.push('You got the ' + gb.name + '.'); }
      else if (k === 'prophet') { var up = G.trust >= 50; G.trust = U.clamp(G.trust + (up ? 8 : -8), 0, 100); notes.push(up ? 'They preach that you are kind. Trust +8.' : 'They preach that you are cruel. Trust −8.'); }
      else if (k === 'mutation') G.flags.mutation = 3;
      else if (k === 'schism') { var sw = R() < 0.5 ? 10 : -10; G.trust = U.clamp(G.trust + sw, 0, 100); notes.push('Trust ' + (sw > 0 ? '+' : '−') + '10.'); }
      else if (k === 'cult') G.cult = U.clamp((G.cult || 0) + f[1], 0, 30);
      else if (k === 'unrest') { G.trust = U.clamp(G.trust - (f[1] || 3), 0, 100); G.cult = Math.min(30, (G.cult || 0) + 3); }
      else if (k === 'scarcity') G.flags.crops = G.cycle;
      else if (k === 'displace' || k === 'migrate') { var from = G.pop.indexOf(Math.max.apply(null, G.pop)), to = D.NEAR[from][Math.floor(R() * D.NEAR[from].length)], mv = Math.floor(G.pop[from] / 2); G.pop[from] -= mv; G.pop[to] = Math.min(tank ? 35 : Sim.cap(G), G.pop[to] + mv); notes.push(mv + ' moved from ' + D.DISTRICTS[from].name + ' to ' + D.DISTRICTS[to].name + '.'); }
      else if (k === 'morale') { var lm = Lin.init(G); if (f[1] > 0) lm.soft = Math.min(10, lm.soft + f[1]); else lm.tough = Math.min(10, lm.tough - f[1]); }
      else if (k === 'prepdecay') G.prep.forEach(function (o) { for (var h in o) o[h] = Math.max(0, o[h] * (1 - f[1])); });
      else if (k === 'prepall') G.prep.forEach(function (o) { for (var h in o) o[h] = Math.min(1, o[h] + f[1]); });
      else if (k === 'prepone') { var pd = Math.floor(R() * 6); G.prep[pd][f[1]] = Math.min(1, (G.prep[pd][f[1]] || 0) + f[2]); }
      /* lab mechanics */
      else if (k === 'notes') G.notes = Math.max(0, (G.notes || 0) + f[1]);
      else if (k === 'damage') { if (!tank && G.equip) { var ok = Object.keys(G.equip).filter(function (q) { return !G.equip[q].broken; }); if (ok.length) { var bk = ok[Math.floor(R() * ok.length)]; G.equip[bk].broken = true; notes.push('The ' + D.EQUIP[bk].name + ' broke.'); } } }
      else if (k === 'repairall') { if (!tank && G.equip) Object.keys(G.equip).forEach(function (q) { G.equip[q].broken = false; }); }
      else if (k === 'discovery') V.apply(G, [tank ? ['tblueprint'] : ['blueprint', 0]], tank, ev);
      else if (k === 'seerxp') G.seerXp = Math.max(0, (G.seerXp || 0) + f[1]);
      else if (k === 'bust') { var cat = ev && ev.cat ? ev.cat : U.pick(G, D.CAT_KEYS); if (G.patents && G.patents[cat]) notes.push('Your ' + D.CATS[cat].name + ' patent protects you.'); else { G.market[cat] = Math.max(0.45, G.market[cat] * 0.6); notes.push(D.CATS[cat].name + ' prices dropped.'); } }
      else if (k === 'blueprint') { var cats = D.CAT_KEYS, ct = cats[Math.floor(R() * cats.length)], t = U.clamp(Sim.baseTier(G) + f[1], 1, 4); G.tray.push({ id: G.nid++, cat: ct, tier: t, name: D.CATS[ct].items[t - 1], from: 'gift', gen: G.cycle }); G.stats.inventions++; }
      else if (k === 'migrate') { var from = G.pop.indexOf(Math.max.apply(null, G.pop)), to = D.NEAR[from][Math.floor(R() * D.NEAR[from].length)], mv = Math.floor(G.pop[from] / 2); G.pop[from] -= mv; G.pop[to] = Math.min(Sim.cap(G), G.pop[to] + mv); }
      /* tank-only */
      else if (k === 'susp') G.susp = U.clamp(G.susp + f[1], 0, 100);
      else if (k === 'food') G.food = Math.max(0, G.food + f[1]);
      else if (k === 'research') G.research = Math.max(0, G.research + f[1]);
      else if (k === 'shieldT') G.shield = Math.max(0, G.shield + f[1]);
      else if (k === 'tblueprint') { var c2 = U.pick(G, D.CAT_KEYS), t2 = G.know < 2 ? 1 : G.know < 4 ? 2 : 3; G.tray.push({ id: G.nid++, cat: c2, tier: t2, name: D.CATS[c2].items[t2 - 1], gen: G.cycle }); G.stats.inventions++; }
      else if (typeof Out !== 'undefined') Out.fx(G, f, tank, ev, notes);
    });
    return notes;
  };
  return V;
})();
