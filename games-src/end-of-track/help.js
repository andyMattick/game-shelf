/* End of Track: the game explains itself. Pure functions over a seat's view (ET.view), shared by the UI and the tests:
 * - advice: the "💡 what to do next" line, from what this seat can see only;
 * - routeLine: one route option in a line of words ("14 hexes · $38k · 2 bridges · Cheyenne land");
 * - TOUR: the steps of the guided first game (coach cards on the real board).
 * Nothing here changes the state. */
(function (root) {
  'use strict';
  const ET = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.ET;
  const money = v => (v < 0 ? '-$' + (-v) : '$' + v) + 'k';
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;

  // one route option in words
  function routeLine(o) {
    const bits = [plural(o.len, 'hex', 'hexes'), money(o.cost), `~${plural(o.rounds, 'round')}`];
    if (o.bridges) bits.push(plural(o.bridges, 'bridge')); if (o.tunnels) bits.push(plural(o.tunnels, 'tunnel'));
    for (const n of o.nations) bits.push(`${n.name} land${n.how === 'treaty' ? ' (treaty)' : n.how === 'force' ? ' (no deal possible)' : ''}`);
    const res = o.feats.filter(f => ['coal', 'timber', 'spring', 'mormon', 'butte', 'mine', 'cattle'].includes(f.code)).map(f => `${ET.FEATS[f.code].ico} ${f.name}`);
    for (const c of o.cities) bits.push(`🚉 ${ET.MAP.cities[c].name}`);
    for (const x of o.hidden || []) if (x.kind === 'gold') bits.push('💰 gold strike');
    return bits.concat(res.slice(0, 2)).join(' · ');
  }
  // the route the seat is on: what is left of its committed plan
  function planLeft(v, pid) { const p = v.players[pid]; if (!p.plan) return []; if (p.plan.hexes.some(h => v.track[h] && v.track[h] !== pid + 1)) return []; return p.plan.hexes.filter(h => !v.track[h]); }

  // ---------- what to do next ----------
  // [{ pri, k, text, tab, hex }] most useful first
  function advice(v, pid) {
    const out = [], add = (pri, k, text, o) => out.push(Object.assign({ pri, k, text }, o || {}));
    const p = v.players[pid]; if (!p || p.out || v.phase !== 'play') return out;
    const mine = ET.actor(v) === pid;
    if (!mine) { add(10, 'wait', 'Not your turn: look round the map. Hover or tap anything for its card.'); return out; }
    if (v.turn.step === 'card') { add(100, 'card', 'Town night: answer the card from the tent town.'); return out; }
    if (v.turn.step === 'auction') { add(100, 'auction', 'Place your sealed bids on the bankrupt line\'s assets.'); return out; }
    const ok = a => !ET.check(v, pid, a);
    const F = ET.forecast(v, pid), ways = ET.moneyWays(v, pid).filter(w => ok(w.a));
    if (F.now.left < 0) {
      const w = ways.find(x => x.k === 'inspect') || ways.find(x => x.k === 'contract' && x.gain > 0) || ways.find(x => x.k === 'land') || ways.find(x => x.k === 'lots') || ways.find(x => x.k === 'grant') || ways.find(x => x.k === 'goods') || ways.find(x => x.k === 'loan');
      add(95, 'payday', `Payday at the end of this round is ${money(-F.now.left)} short.${w ? ` ${w.label}: +${money(w.gain)} (${w.when}).` : ' Raise money in the Money tab.'}`, { tab: 'money' });
    } else if (F.next.left < 0 && F.now.left < 8) add(60, 'payday2', `This payday is covered, but the one after is ${money(-F.next.left)} short as things stand. Look at the Money tab.`, { tab: 'money' });
    const left = planLeft(v, pid), ro = left.length < 3 ? ET.routeOptions(v, pid) : null;
    if (left.length < 3 && ro && ro.opts.length) {
      const unsc = ro.opts.filter(o => o.unscouted >= 5).sort((a, b) => b.unscouted - a.unscouted)[0];
      if (unsc && v.turn.sp >= ET.SCOUT_SP && !v.turn.acts.includes('scout')) add(80, 'scout', `Scout before you choose: ${unsc.unscouted} of Route ${unsc.id}'s ${unsc.len} hexes are unscouted (🔭 Scout, Build tab).`, { tab: 'build', hex: unsc.hexes[Math.min(unsc.hexes.length - 1, 5)] });
      const cheap = ro.opts.slice().sort((a, b) => a.cost + a.toGo - b.cost - b.toGo)[0], rich = ro.opts.find(o => (o.tags || []).includes('most income'));
      add(75, 'choose', `Choose a route (Build tab): ${ro.opts.length} ways on. ${cheap.id} is cheapest to the goal${rich && rich !== cheap ? `, ${rich.id} earns the most on the way` : ''}.`, { tab: 'build' });
    }
    if (p.job) { if (ok({ t: 'build', hex: p.job.hex })) add(70, 'work', `Work the hex in hand: ${ET.describeHex(p.job.hex)} (Build tab).`, { tab: 'build', hex: p.job.hex }); }
    else if (left.length) {
      const h = left[0], R = ET.reqAt(v, h, ET.season(v), pid);
      if (!ET.surveyedBy(v, pid, h)) { if (ok({ t: 'survey', hex: h })) add(72, 'survey', `Survey the next hex of your route (${ET.TERRAIN_NAME[ET.tkey(h)].toLowerCase()}). Stakes are public: rivals will see where you are going.`, { tab: 'build', hex: h }); }
      else {
        const pm = ET.permit(v, pid, h);
        if (!pm.ok && !pm.sacred) add(78, 'nation', `The next hex is ${ET.NAT[pm.nat].name} land: make a treaty or pay for passage before you build (Nations tab).`, { tab: 'nations', hex: h });
        else if (R) { const miss = ET.missingFor(v, pid, R), mg = Object.keys(miss); if (mg.length && !ok({ t: 'build', hex: h })) add(74, 'stock', `The next hex needs ${mg.map(g => `${miss[g]} more ${g}`).join(', ')}: rush it (Build) or order for next turn (Supplies).`, { tab: 'supply', hex: h }); else if (ok({ t: 'build', hex: h })) add(73, 'build', `Lay track: build ${ET.describeHex(h)} (about ${money(ET.costBreak(v, pid, h).total)}, bond ${money(ET.bondOf(v, h))}).`, { tab: 'build', hex: h }); }
      }
    }
    for (const w of ways) if (w.k === 'contract') { add(68, 'contract', `${w.label}: ${money(w.gain)} ${w.when} (${w.cost}).`, { tab: 'money' }); break; }
    if (!p.inspector && p.uninsp.length >= 2) add(58, 'inspect', `Call the inspector: bonds of ${money(ET.pendingBonds(v, p, true))} for your new track at payday (Money tab).`, { tab: 'money' });
    if (p.morale < 40) add(62, 'morale', `Morale is ${p.morale}: the crews work slower and will desert under 30. Raise pay, hire cooks or a doctor (Crews tab).`, { tab: 'crew' });
    if (!ET.myTowns(v, pid).length && p.trackN >= 4 && p.cash >= 12) add(45, 'town', 'Found a town on your track (tap a hex of it): it sells plots while the railhead is near. Historical town sites start bigger.', { tab: 'towns' });
    const fs = ET.fuelNeed(v, pid); if (p.stock.coal + (p.orders.coal || 0) < fs.coal || p.stock.water + (p.orders.water || 0) < fs.water) add(55, 'fuel', 'The supply trains need coal and water next turn: order them (Supplies tab) or half the delivery is late.', { tab: 'supply' });
    add(5, 'end', 'Done for this round? End turn ▸');
    return out.sort((a, b) => b.pri - a.pri);
  }

  // ---------- the guided first game ----------
  // target: a CSS selector to highlight (the first match on screen); tab: the dock tab the step opens; fly: 'head' moves
  // the camera to your railhead
  const TOUR = [
    { id: 'railhead', title: 'Your railhead', target: '#headBtn', fly: 'head', tab: 'build', text: 'This is <b>end of track</b>: your railhead, with its work train and camp, flying your line\'s colour. Your track runs back to your terminal. 🚂 brings the camera here any time.' },
    { id: 'supplies', title: 'Supplies', target: '#dtabs [data-tab=supply]', tab: 'supply', text: 'Every hex eats a <b>track kit</b> (2 rails, 2 ties, 1 spikes) plus what the land needs: timber for bridges, powder for cuts, water in the desert. <b>Order</b> for next turn, or <b>rush</b> it now at half again the price. The further from your terminal, the dearer the haul.' },
    { id: 'crews', title: 'Workers and morale', target: '#statMorale', tab: 'crew', text: 'Gangs do the work: graders, layers, bridge gangs, blasters. Each does <b>2 points a round</b>, faster when <b>morale</b> is high. Pay, food, a doctor and towns keep it up; under 30 the men desert.' },
    { id: 'routes', title: 'Survey and choose a route', target: '#routeBox', tab: 'build', text: 'The <b>coloured lines A, B, C</b> are real choices: cheap and long, short and steep, past a city or round a nation. 🔭 <b>Scout</b> a route to find what the maps don\'t show (quicksand, a gold strike, an easy grade). Then <b>Choose</b> one: it stakes the first hexes. Stakes are public; your choice is not.' },
    { id: 'build', title: 'Laying track', target: '#planBox, #routeBox', tab: 'build', text: 'Tap <b>Build</b> on the next surveyed hex: the stock comes off the railhead and the crews start. Hover or tap any hex for its <b>cost breakdown</b>: wages, stock and fees against the <b>bond</b> it earns. Mountain hexes cost more and pay more.' },
    { id: 'payday', title: 'Payday', target: '#statPay', tab: 'money', text: 'After every round comes <b>payday</b>: wages, interest and upkeep go out. This number is what is due. <b>Miss it and a third of your crews walk off; miss two in a row and you are bankrupt.</b> The Money tab shows whether you will make it.' },
    { id: 'money', title: 'Ways to make money', target: '#moneyBox', tab: 'money', text: 'Congress pays a <b>bond for every hex</b> once you call the inspector (more in the mountains). <b>Contracts</b> pay every round once your track reaches a mine, cattle pens or a city. Town lots, grant land, loans and shares raise cash now, each at a price. The panel lists them all.' },
    { id: 'towns', title: 'Towns and hubs', target: '#dtabs [data-tab=towns]', tab: 'towns', text: 'Found <b>towns</b> on your track: they sell plots while the railhead is near, then empty out unless you invest. A level 4 town with 3 buildings becomes a <b>hub</b>: big income, a better share price, more credit.' },
    { id: 'nations', title: 'The nations', target: '#dtabs [data-tab=nations]', tab: 'nations', text: 'The Lakota, Cheyenne, Shoshone and seven more hold their homelands. <b>Deal before you build</b> on their land: a treaty, pay for passage, or trade. Forcing it through brings raids. Sacred places are covered by no treaty.' },
    { id: 'race', title: 'The race', target: '#whoBar, #roundTxt', tab: 'build', text: 'With four lines, the first east and west lines to <b>meet</b> drive the golden spike; with two, the first to <b>the Pacific</b> wins the race. The winners\' shares pay out, the others\' are worthless, and the <b>richest player</b> wins. The 💡 line keeps suggesting a next move. Replay this tour from ☰.' }
  ];

  const ETHelp = { advice, routeLine, planLeft, TOUR, money };
  if (typeof module !== 'undefined' && module.exports) module.exports = ETHelp; else root.ETHelp = ETHelp;
})(typeof window !== 'undefined' ? window : globalThis);
