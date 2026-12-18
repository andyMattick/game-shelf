/* The one door into the state: CN.apply(state, seat, action) -> new state. CN.can(state, action) -> { ok, why[] }
 * (the checklist the UI shows for a blocked action). Every player decision, and every cycle ({ type: 'tick' }), comes
 * through here, so a log of actions replays a session exactly.
 *
 * Deliberately absent: any action that stops a schism, delays or cancels the Overbuild, switches off Doctrine Bleed,
 * moves ANGEL's ladder, or embeds a primary doctrine (only ANGEL does that, at thaw). tests/rules.js checks this. */
(function (G) {
  'use strict';
  const CN = G.CN;
  const D = () => G.CN_DATA;
  const clone = x => JSON.parse(JSON.stringify(x));
  const ACT = () => D().actions.list;
  CN.ACTION_TYPES = ['tick', 'envoy', 'pact', 'endPact', 'mediate', 'aid', 'embargo', 'squeeze', 'reclassify', 'survey', 'invest', 'backFaction', 'salvage', 'requestAuth', 'synthesize', 'deploy', 'encounter'];

  const costOf = (st, a) => {
    if (a.type === 'synthesize') return Object.assign({}, D().worms.list[a.worm] && D().worms.list[a.worm].cost || {});
    if (a.type === 'invest') { const off = liveOffer(st); return { credit: off && off.nodes.indexOf(a.node) >= 0 ? off.price : ACT().invest.cost.credit }; }
    if (a.type === 'encounter') { const ch = CN.narrative.choice(st, a.kind, a.choice); return ch ? Object.assign({}, ch.cost) : {}; }
    const def = ACT()[a.type]; return def ? Object.assign({}, def.cost) : {};
  };
  CN.costOf = costOf;
  const liveOffer = st => st.offers.find(o => o.kind === 'holdings' && o.until > st.t) || null;
  CN.liveOffer = liveOffer;
  const HOSTILE = ['embargo', 'squeeze', 'endPact', 'backFaction', 'deploy', 'salvage'];
  CN.HOSTILE = HOSTILE;
  const cdKey = a => a.type + ':' + (a.target || a.worm || a.conflict || '');

  CN.can = function (st, a) {
    const why = [], me = st.player && st.civs[st.player];
    if (!a || CN.ACTION_TYPES.indexOf(a.type) < 0) return { ok: false, why: ['no such action'] };
    if (st.over) return { ok: false, why: ['the session is over'] };
    if (a.type === 'tick') return { ok: true, why: [] };
    if (!me) return { ok: false, why: ['no player civilization'] };
    const tgt = a.target ? st.civs[a.target] : null;
    const needTarget = ['envoy', 'pact', 'endPact', 'aid', 'embargo', 'squeeze', 'survey', 'backFaction', 'requestAuth', 'deploy'];
    if (needTarget.indexOf(a.type) >= 0 && (!tgt || (a.target === st.player && a.type !== 'deploy'))) why.push('pick another layer');
    const cost = costOf(st, a);
    for (const k of Object.keys(cost)) if (me.stock[k] < cost[k]) why.push(`${cost[k]} ${D().resources.kinds[k].short.toLowerCase()} (you have ${Math.floor(me.stock[k])})`);
    const def = ACT()[a.type];
    if (def && def.cooldown && (st.me.cd[cdKey(a)] || 0) > st.t) why.push(`ready in ${st.me.cd[cdKey(a)] - st.t} cycle${st.me.cd[cdKey(a)] - st.t > 1 ? 's' : ''}`);
    const pk = tgt ? CN.pairKey(st.player, a.target) : null;
    switch (a.type) {
      case 'pact':
        if (tgt && st.pacts.indexOf(pk) >= 0) why.push('a pact is already open');
        if (tgt && CN.rel(st, st.player, a.target) < def.minRel) why.push(`relations at least ${def.minRel} (now ${Math.round(CN.rel(st, st.player, a.target))})`);
        if (CN.angel.rung(st, st.player) >= 2) why.push('ANGEL embargo on the Midsole');
        break;
      case 'endPact': case 'squeeze':
        if (tgt && st.pacts.indexOf(pk) < 0) why.push('needs an open trade pact');
        break;
      case 'mediate': {
        const k = st.conflicts.find(x => x.id === a.conflict && !x.end);
        if (!k) why.push('no such conflict');
        else if (k.a === st.player || k.b === st.player) why.push('you are one of the sides');
        else if ((st.me.cd['mediate:' + a.conflict] || 0) > st.t) why.push('ready in ' + (st.me.cd['mediate:' + a.conflict] - st.t) + ' cycles');
        break;
      }
      case 'invest': {
        const crown = st.civs.crown, n = crown.nodes.find(x => x.id === a.node);
        if (!n || !n.surface) why.push('pick a Crown surface work');
        else if (!n.alive) why.push('it is under glass');
        else if (st.me.holdings.filter(h => h.node === a.node).length >= 2) why.push('you hold the most shares the Crown will sell');
        break;
      }
      case 'backFaction':
        if (tgt && !tgt.schism) why.push(`${tgt.name} is not in a schism`);
        if (['orthodoxy', 'reform'].indexOf(a.side) < 0) why.push('pick a side');
        break;
      case 'salvage': {
        const r = D().overbuild.relics.find(x => x.id === a.relic);
        if (!r) why.push('no such relic');
        else {
          if (st.relics[r.id] === st.player) why.push('you hold it already');
          if (st.relics[r.id] && st.relics[r.id] !== st.player) why.push(`${st.civs[st.relics[r.id]].name} holds it`);
          if (r.where !== st.player && !CN.adjacent(st, st.player, r.where) && st.pacts.indexOf(CN.pairKey(st.player, r.where)) < 0) why.push(`access to ${st.civs[r.where].name} (a layer next to yours, or a pact)`);
        }
        break;
      }
      case 'requestAuth':
        if (['barrow', 'core'].indexOf(a.worm) < 0) why.push('only Barrowworm and Coreworm need it');
        else if (st.me.auth[a.worm] && st.me.auth[a.worm].until >= st.t) why.push('already authorized');
        break;
      case 'synthesize': {
        const w = D().worms.list[a.worm];
        if (!w) why.push('no such worm');
        else if (w.stub) why.push(`${w.name} is not in the slice`);
        if (st.me.worms.filter(x => !x.spent).length >= 3) why.push('the Synthesis Bay holds 3 batches at most');
        break;
      }
      case 'deploy': {
        const item = st.me.worms.find(x => x.id === a.item);
        if (!item || item.spent) { why.push('no live batch'); break; }
        if (item.expires < st.t) why.push('past its Viability Window');
        if (item.type === 'barrow') {
          if (tgt && !CN.worms.access(st, a.target) && a.target !== st.player) why.push(`physical access to ${tgt.name} (a layer next to yours, or a pact)`);
          if (['erase', 'implant', 'back-orthodoxy', 'back-reform'].indexOf(a.mode) < 0) why.push('pick erase or implant');
          if (a.mode && a.mode.indexOf('back-') === 0 && tgt && !tgt.schism) why.push('no schism to back');
        }
        if (item.type === 'core' && tgt && tgt.coreworm) why.push('their cryo-fluid is already contaminated');
        if (item.type !== 'thread' && a.target === st.player) why.push('not on your own people');
        break;
      }
      case 'encounter':
        if (!CN.narrative.pending(st, a.kind)) why.push('nobody is waiting');
        else if (!CN.narrative.choice(st, a.kind, a.choice)) why.push('pick an answer');
        break;
      case 'reclassify': break;
      default: break;
    }
    return { ok: why.length === 0, why };
  };
  CN.whyNot = (st, a) => CN.can(st, a).why;

  function pay(st, cost) { const me = st.civs[st.player]; for (const k of Object.keys(cost)) me.stock[k] = CN.r2(me.stock[k] - cost[k]); }

  CN.apply = function (st0, seat, a) {
    const st = clone(st0);
    if (!a) return st;
    if (a.type === 'tick') return CN.tick(st);
    if (seat !== st.player) return st;
    const chk = CN.can(st, a);
    if (!chk.ok) { st.lastRefused = { t: st.t, type: a.type, why: chk.why }; return st; }
    st.lastRefused = null;
    st.fxq = [];
    const def = ACT()[a.type] || {}, me = st.civs[st.player], tgt = a.target ? st.civs[a.target] : null;
    CN.angel.noteDecision(st, a);
    pay(st, costOf(st, a));
    if (def.cooldown) st.me.cd[cdKey(a)] = st.t + def.cooldown;
    if (tgt && a.target !== st.player) st.me.touch[a.target] = st.t;
    if (tgt && a.target !== st.player && HOSTILE.indexOf(a.type) >= 0) st.me.provoke[a.target] = st.t;
    st.me.decisions.push({ t: st.t, type: a.type, target: a.target || null });
    if (st.me.decisions.length > 400) st.me.decisions.shift();
    const pk = tgt ? CN.pairKey(st.player, a.target) : null;
    const P = (txt, extra) => CN.feed(st, 'player', txt, extra);
    switch (a.type) {
      case 'envoy': CN.addRel(st, st.player, a.target, def.rel); P(`Envoys go to ${tgt.name}. Relations +${def.rel}.`, { civ: a.target }); break;
      case 'pact': st.pacts.push(pk); P(`A trade pact with ${tgt.name}. Goods move both ways each cycle; so does belief.`, { civ: a.target }); break;
      case 'endPact': st.pacts = st.pacts.filter(x => x !== pk); CN.addRel(st, st.player, a.target, def.rel); P(`The pact with ${tgt.name} ends.`, { civ: a.target }); break;
      case 'mediate': {
        const k = st.conflicts.find(x => x.id === a.conflict);
        st.me.cd['mediate:' + a.conflict] = st.t + def.cooldown;
        CN.addRel(st, k.a, k.b, def.rel);
        P(`Your mediators sit between ${st.civs[k.a].name} and ${st.civs[k.b].name}. Their relation +${def.rel}.`);
        break;
      }
      case 'aid': tgt.stock.heat = CN.r2(tgt.stock.heat + 12); CN.addRel(st, st.player, a.target, def.rel); P(`Twelve heat to ${tgt.name}.`, { civ: a.target }); st.fxq.push({ fx: 'flow', from: st.player, to: a.target, kind: 'heat' }); break;
      case 'embargo':
        tgt.embargoed = !tgt.embargoed;
        if (tgt.embargoed) { CN.addRel(st, st.player, a.target, def.rel); st.pacts = st.pacts.filter(x => x !== pk); P(`Embargo on ${tgt.name}. Their stores will run down faster.`, { civ: a.target }); }
        else { CN.addRel(st, st.player, a.target, 5); P(`The embargo on ${tgt.name} is lifted.`, { civ: a.target }); }
        break;
      case 'squeeze': me.stock.credit = CN.r2(me.stock.credit + def.gain); tgt.squeezedUntil = st.t + 4; CN.addRel(st, st.player, a.target, def.rel); P(`Prices to ${tgt.name} go up. +${def.gain} credit.`, { civ: a.target }); break;
      case 'reclassify': st.me.reclassify = !!a.on; P(a.on ? 'Half your Abyss-bound throughput is booked as "maintenance".' : 'Your books are honest again.'); break;
      case 'survey': st.me.survey[a.target] = st.t + def.cycles; P(`Your own agents are reading ${tgt.name} for ${def.cycles} cycles.`, { civ: a.target }); break;
      case 'invest': {
        const off = liveOffer(st), n = st.civs.crown.nodes.find(x => x.id === a.node);
        st.me.holdings.push({ civ: 'crown', node: a.node, share: 0.15, t: st.t, price: off && off.nodes.indexOf(a.node) >= 0 ? off.price : def.cost.credit });
        CN.addRel(st, st.player, 'crown', 3); st.me.touch.crown = st.t;
        P(`You buy a share in the ${n.name}. Fifteen percent of its output is yours each cycle, while it stands.`, { civ: 'crown' });
        break;
      }
      case 'backFaction': {
        const s = tgt.schism; s[a.side].strength = CN.r2(s[a.side].strength + def.push); s.backed[a.side] = CN.r2(s.backed[a.side] + def.push);
        P(`You feed ${s[a.side].name} in ${tgt.name}. You can shape the split. You can't stop it.`, { civ: a.target });
        break;
      }
      case 'salvage': {
        const r = D().overbuild.relics.find(x => x.id === a.relic);
        P(`Your engineers bring up the ${r.name}. Output +${Math.round(r.bonus * 100)}%. The terraformers will weigh your surface works more heavily now.`);
        if (st.player !== r.where) { st.me.touch[r.where] = st.t; st.me.provoke[r.where] = st.t; }
        CN.overbuild.salvage(st, r.id, st.player);
        break;
      }
      case 'requestAuth': {
        const res = CN.angel.authorize(st, a.worm, a.target);
        const w = D().worms.list[a.worm];
        CN.feed(st, 'angel', res.granted ? `Authorization granted: ${w.name}, target ${tgt.name}, for ${D().angel.authorization.lasts} cycles.` : `Authorization denied: ${res.why}.`, { big: true, civ: a.target });
        st.lastAuth = { t: st.t, worm: a.worm, target: a.target, granted: res.granted, why: res.why };
        break;
      }
      case 'synthesize': CN.worms.synthesize(st, a.worm); break;
      case 'deploy': {
        const item = st.me.worms.find(x => x.id === a.item);
        CN.worms.deploy(st, item, a.target, a.mode, a.doctrine);
        break;
      }
      case 'encounter': CN.narrative.choose(st, a.kind, a.choice); break;
      default: break;
    }
    return st;
  };
})(globalThis);
