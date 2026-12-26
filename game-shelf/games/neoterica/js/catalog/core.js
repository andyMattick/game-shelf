/* Neoterica catalog registry. Every crisis option, sickness and event is ONE data entry registered here; new entries need no new code.
   See docs/catalog-guide.md. Entries are plain objects; Cat.crisis / Cat.sickness / Cat.event just record them.
   Shared mechanics (Ev.apply in events.js): cash, trust, shield, know, pop, popPct, natural, sick, faith, tough, soft, legend, echoLie,
   chain, gamble, bust, boom, blueprint, displace, scarcity, unrest, cult, damage, prepdecay, notes, contract, promise, hidetank, giftbp,
   prophet, mutation, cashN, schism, morale, discovery, and in Neoteric Mode: susp, food, research, shieldT, tblueprint, tnatural. */
var Cat = (function () {
  var C = { crises: [], sick: [], events: [] };
  C.crisis = function (e) { e.kind = 'crisis'; C.crises.push(e); return e; };
  C.sickness = function (e) { e.kind = 'sickness'; C.sick.push(e); return e; };
  C.event = function (e) { e.kindOf = 'event'; e.deck = e.deck || 'maker'; e.kind = e.type || e.kind || 'auto'; C.events.push(e); return e; };
  /* shorthand for event choices: label, popup tip, effects, cost */
  C.ch = function (label, tip, fx, cost) { return { label: label, tip: tip, fx: fx || [], cost: cost || 0 }; };
  /* build the game tables from the registered entries (called once by tech.js after all entry files load) */
  C.build = function (D) {
    D.OPTS = {}; D.OPT_KEYS = [];
    C.crises.forEach(function (o) {
      var base = D.EQUIP[o.fam] || { price: 100, fee: 5, up: [70, 130, 90] }, tierN = o.tech ? +String(o.tech).slice(-1) : 0;
      var pm = 1 + ((o.loss || 1) - 1) * 0.5 + (o.spread ? 0.25 : 0) + (tierN >= 2 ? 0.25 : 0) + (tierN >= 3 ? 0.2 : 0);
      var x = { id: o.id, fam: o.fam, name: o.name, icon: o.icon, machine: o.machine, micon: o.micon || o.icon, tech: o.tech || null, tier: tierN,
        loss: o.loss || 1, prepW: o.prepW || 1, spread: o.spread || 0, know: o.know || 1, teach: o.teach || (D.CRISES[o.fam] && D.CRISES[o.fam].cat) || 'chem',
        fx: o.fx || null, after: o.after || null, tip: o.tip, inside: o.inside || '', tape: o.tape || '',
        price: o.id === o.fam ? base.price : (o.price || Math.round(base.price * pm / 5) * 5), fee: o.fee || Math.max(2, Math.round(base.fee * (o.loss || 1))), up: base.up };
      D.OPTS[o.id] = x; D.OPT_KEYS.push(o.id);
      if (!D.EQUIP[o.id]) D.EQUIP[o.id] = { name: x.machine, icon: x.micon, price: x.price, fee: x.fee, up: x.up, tip: x.tip };
    });
    D.SICK = {}; C.sick.forEach(function (s) { D.SICK[s.id] = s; }); D.SICK_KEYS = Object.keys(D.SICK);
  };
  /* sanity check of every entry (used by the sweep test) */
  C.validate = function (D) {
    var errs = [], ids = {};
    C.crises.concat(C.sick).concat(C.events).forEach(function (e) { if (ids[e.id]) errs.push('duplicate id ' + e.id); ids[e.id] = 1; if (!e.name && !e.title) errs.push('no name ' + e.id); if (!e.icon) errs.push('no icon ' + e.id); });
    C.crises.forEach(function (o) { if (!D.CRISES[o.fam]) errs.push('bad family ' + o.id); if (o.tech && !D.TECH_BY[o.tech]) errs.push('bad tech ' + o.id); if (!o.machine) errs.push('no machine ' + o.id); if (!o.tip) errs.push('no tip ' + o.id); });
    C.sick.forEach(function (s) { if (s.tech && !D.TECH_BY[s.tech]) errs.push('bad tech ' + s.id); });
    C.events.forEach(function (e) { if (!e.text) errs.push('no text ' + e.id); if (e.kind === 'choice' && !(e.choices && e.choices.length)) errs.push('no choices ' + e.id); (e.choices || []).forEach(function (c) { if (!c.tip) errs.push('choice without tip ' + e.id); }); if (e.unlock && !D.TECH_BY[e.unlock]) errs.push('bad unlock ' + e.id); });
    return errs;
  };
  C.count = function () { return { crises: C.crises.length, sicknesses: C.sick.length, events: C.events.length, total: C.crises.length + C.sick.length + C.events.length }; };
  return C;
})();
