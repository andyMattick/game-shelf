/* Chicken Math: why, why, why. The words only, no screen code (ui.js draws them).
 * A choice says what it does to you, in numbers worked out by playing it on a copy of the game. Beside it sits one
 * question a person would ask. Each answer is one or two short sentences and ends on the next question, and the last
 * answer is always how you win. Five answers at most.
 * It only ever reads what the player's own seat can see: the player's farm, the market, the board and each farm's
 * worth (the Rivals tab shows that). Never a rival's hearts or style, and never the dice to come. */
var CMTell = (function () {
  'use strict';
  const ORD = ['1st', '2nd', '3rd', '4th'];
  const money = n => (n < 0 ? '−$' + -n : '$' + n);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const last = st => `${CM.SEASONS[(st.end - 1) % 4]} of year ${st.years}`;
  const left = st => st.eternal ? 99 : st.end - 1 - st.t;   // seasons after this one
  const me = (st, pid) => st.farms[pid];
  // ---------- where you stand ----------
  function standing(st, pid) {
    const rows = st.farms.map(F => ({ f: F.id, name: F.name, w: CM.worth(st, F) })).sort((a, b) => b.w - a.w || a.f - b.f), i = rows.findIndex(r => r.f === pid);
    return { rows, place: i, w: rows[i].w, other: i ? rows[0] : rows[1], gap: i ? rows[0].w - rows[i].w : rows[0].w - (rows[1] || rows[0]).w };
  }
  function place(st, pid) {
    const p = standing(st, pid);
    if (st.eternal || !p.other) return `Your farm is worth $${p.w}.`;
    if (p.place === 0) return p.gap ? `You are 1st of ${p.rows.length}: $${p.gap} ahead of ${p.other.name}.` : `You are level with ${p.other.name} at the top.`;
    return `You are ${ORD[p.place]} of ${p.rows.length}: $${p.gap} behind ${p.other.name}, who leads.`;
  }
  // one line for a neighbour's season so far, from the engine's own events (all of them public): last night's loss, what they built, their market trip
  function neighbour(st, F, t, max) {
    const evs = st.ev.filter(e => e.f === F.id), bits = [];
    const lost = evs.filter(e => e.t === t - 1 && e.k === 'pred' && e.res === 'ate' && (e.who || []).length);
    if (lost.length) bits.push(`Lost ${lost.reduce((n, e) => n + e.who.length, 0)} to ${(CM.PRED[lost[0].pred] || {}).who || 'a predator'}`);
    if (evs.some(e => e.t === t - 1 && e.k === 'hunger')) bits.push('Birds went hungry');
    const mend = evs.filter(e => e.t === t && e.k === 'build' && (e.what === 'repair' || e.what === 'reset')).length;
    const n = {}; for (const e of evs) if (e.t === t && e.k === 'build' && e.what && e.what !== 'repair' && e.what !== 'reset' && e.what !== 'clear' && e.what !== 'tractor') { const w = e.what === 'net' ? 'netting' : e.what === 'repair' ? 'repair' : ((CM.BUILD[e.what] || CM.UP[e.what] || {}).n || e.what).toLowerCase(); n[w] = (n[w] || 0) + 1; }
    const ks = Object.keys(n).sort((a, b) => n[b] - n[a]);
    if (ks.length) bits.push('Built ' + ks.slice(0, 2).map(k => n[k] > 1 ? `${n[k]} ${k === 'netting' ? 'nets' : k === 'repair' ? 'repairs' : /[sx]$/.test(k) ? k + 'es' : k + 's'}` : `a ${k === 'netting' ? 'net' : k}`).join(', ') + (ks.length > 2 ? ` +${ks.slice(2).reduce((a, k) => a + n[k], 0)} more` : ''));
    if (mend) bits.push(`Made ${plural(mend, 'repair')}`);
    if (evs.some(e => e.t === t && e.k === 'land')) bits.push('Bought the back strip');
    const T = (evs.find(e => e.t === t && e.k === 'back') || {}).trip;
    if (T && (T.cashIn || T.cashOut)) bits.push(`Market: ${T.cashIn ? 'sold $' + T.cashIn : ''}${T.cashIn && T.cashOut ? ', ' : ''}${T.cashOut ? 'spent $' + T.cashOut : ''}`);
    let out = ''; for (const b of bits) { if (out && (out + '. ' + b).length > max) break; out = out ? out + '. ' + b : b; }
    return out ? out + '.' : 'A quiet season so far.';
  }
  // ---------- the race: who gained on you over the last season, and by what ----------
  // From dawn to dawn (st.wd), in dollars against your own gain, with the one thing that did most of it. Everything it
  // reads is public: the farm's worth, its market trip, its ribbons, the contract results, last night's visitors.
  // { d, txt }: d over 0 means the farm gained on you. null before the second season (or in a save from before 16).
  function race(st, F, pid) {
    const wd = st.wd; if (!wd || !wd[0] || !wd[1] || wd[0][F.id] == null || wd[0][pid] == null || F.id === pid) return null;
    const d = (wd[1][F.id] - wd[0][F.id]) - (wd[1][pid] - wd[0][pid]), t = st.t - 1, evs = st.ev.filter(e => e.f === F.id && e.t === t);
    // what the farm did last season
    const T = (evs.find(e => e.k === 'back') || {}).trip, kinds = {}; let birds = 0;
    for (const x of (T ? T.bought : [])) {
      const m = /^(\d+|an?) (.+?) (hens?|pullets?)$/.exec(x), from = /\(from /.test(x), k = m && (+m[1] || 1);
      if (m) { const br = m[2].toLowerCase(); kinds[br] = (kinds[br] || 0) + k; birds += k; } else if (from) { kinds['?'] = (kinds['?'] || 0) + 1; birds++; }
    }
    const ks = Object.keys(kinds), breed = ks.length === 1 && ks[0] !== '?' ? Object.keys(CM.BREED).find(k => CM.BREED[k].n.toLowerCase() === ks[0]) : null;
    const hens = birds ? `${birds} new ${breed ? CM.BREED[breed].n + (birds > 1 ? 's' : '') : birds > 1 ? 'hens' : 'hen'}` : '';
    const rb = F.ribbons.filter(r => r.t === t), prize = rb.reduce((n, r) => n + (r.c === 'bis' ? CM.BIS : CM.PRIZE[r.place] || 0), 0);
    let ctr = 0, ctrN = ''; for (const c of (st.ctrPast || []).concat(st.ctr ? st.ctr.cs : [])) if (c.res && c.due === t) { const r = c.res.rows.find(z => z.f === F.id); if (r && r.pay) { ctr += r.pay; ctrN = CM.CONTRACTS[c.k].n; } }
    const built = {}; for (const e of evs) if (e.k === 'build' && (e.what === 'coop' || e.what === 'run')) built[e.what] = (built[e.what] || 0) + 1;
    const room = built.coop ? (built.coop > 1 ? `${built.coop} new coops` : 'a new coop') : built.run ? (built.run > 1 ? `${built.run} new runs` : 'a new run') : '';
    const lost = evs.filter(e => e.k === 'pred' && e.res === 'ate' && (e.who || []).length), lostN = lost.reduce((n, e) => n + e.who.length, 0);
    const eggs = T && T.cashIn ? `sold $${T.cashIn} at market` : '';
    const won = prize || ctr ? (prize && prize >= ctr ? `${plural(rb.length, 'ribbon')} at the fair, $${prize}` : `${ctrN}, $${ctr}`) : '';
    let why;
    if (d > 0) why = prize + ctr >= d / 2 && won ? won : birds >= 3 ? hens : room || (birds >= 2 ? hens : '') || eggs || won || hens;
    else if (d < 0) why = lostN ? `lost ${lostN} to ${(CM.PRED[lost[0].pred] || {}).who || 'a predator'}` : evs.some(e => e.k === 'hunger') ? 'birds went hungry' : room ? `paid for ${room}` : hens ? `paid for ${hens}` : '';
    else why = hens || room || won || eggs;
    const head = d > 0 ? `Gained $${d} on you` : d < 0 ? `Fell $${-d} back` : 'Kept pace with you';
    return { d, txt: head + (why ? ': ' + why : '') + '.' };
  }
  // ---------- a choice, played on a copy: your cash, your worth and your place, before and after ----------
  function effect(st, pid, a) {
    if (CM.check(st, pid, a)) return null;
    let ns; try { ns = CM.apply(st, pid, a); } catch (e) { return null; }
    const F0 = me(st, pid), F1 = me(ns, pid), p0 = standing(st, pid), p1 = standing(ns, pid);
    return { cash: [F0.cash, F1.cash], worth: [p0.w, p1.w], place: [p0.place, p1.place], st: ns };
  }
  function effectWords(st, pid, a) {
    const e = effect(st, pid, a); if (!e) return '';
    const out = [];
    if (e.cash[0] !== e.cash[1]) out.push(`Cash $${e.cash[0]} → $${e.cash[1]}.`);
    out.push(e.worth[0] !== e.worth[1] ? `Worth $${e.worth[0]} → $${e.worth[1]}.` : (out.length ? 'Worth stays the same.' : 'Nothing changes for you today.'));
    const lt = (a.t === 'build' || a.t === 'up') && later(st, pid, a.k);
    // a thing that pays later costs you places today: say that the drop is for now
    if (!st.eternal && e.place[0] !== e.place[1]) out.push(lt && e.place[1] > e.place[0] ? `You go ${ORD[e.place[0]]} → ${ORD[e.place[1]]} for now.` : `You go ${ORD[e.place[0]]} → ${ORD[e.place[1]]}.`);
    if (lt) out.push('Later: ' + lt);
    return out.join(' ');
  }
  // what a thing on the lot earns or saves in the seasons after it is built, with the game's own numbers
  function later(st, pid, k) {
    const hen = eggMoney(st, Math.round(eggsYear(st, 'red'))), bag = CM.bagPrice(st), bird = CM.birdValue({ b: 'red', s: 'h', a: 3, c: 2, q: [], rb: [] }, st);
    const two = `room for 2 more hens, about $${2 * hen} in eggs a season.`, saved = `A bird it saves is $${bird} of your worth.`;
    return ({
      coop: two, run: two,
      pen: 'a mother and her chicks get their own room, and the coop keeps laying.',
      tractor: `room for 3 more hens, about $${3 * hen} in eggs a season.`,
      brooder: 'room for 10 chicks. A chick costs less than a hen and lays two seasons on.',
      incubator: 'your own fertile eggs hatch into chicks, so new hens cost you nothing.',
      shed: 'room for 8 bags, so a big flock never goes hungry.',
      garden: `feeds 6 birds for nothing, about $${bag} of feed saved a season.`,
      pond: `a home for 4 ducks. Duck eggs sell for more by the dozen.`,
      school: 'a vaccinated chick never falls ill. A schooled pullet makes a better mother.',
      kennel: `a dog guards the squares around it every night. ${saved}`,
      fence: `stops a walking predator on that way in. ${saved}`,
      trap: `catches a walking predator for good. ${saved}`,
      lock: `keeps predators out of the door. ${saved}`,
      net: `keeps hawks and owls off this run. ${saved}`,
      wire: `nothing digs under this fence. ${saved}`,
      repair: `it stops predators again. ${saved}`,
      reset: `it catches the next predator. ${saved}`,
      rtrap: 'fewer rats, so fewer eggs stolen from the nest boxes.'
    })[k] || '';
  }
  // ---------- a bird: what she is worth now, what she brings later ----------
  // a season's eggs from one hen of this breed, in dollars at today's price (the four seasons averaged)
  function eggsYear(st, br) { const b = { b: br, s: 'h', a: 3, c: 2, q: [] }; let n = 0; for (let s = 0; s < 4; s++) n += CM.eggsOf(b, s, false, false, -9) || 0; return n / 4; }
  const eggMoney = (st, n) => Math.round(n / 12 * CM.eggPrice(st));
  const feedShare = st => Math.round(CM.bagPrice(st) / 6);   // a bag feeds 6 birds for a season
  // a bird at the market: it = hen, pullet, rooster or chick; p = today's price
  function buy(st, pid, it, br, p) {
    const sample = { b: br, s: it === 'rooster' ? 'r' : it === 'chick' ? 'c' : 'h', a: it === 'chick' ? 0 : it === 'pullet' ? 1 : 3, c: 2, q: [], rb: [] };
    const v = CM.birdValue(sample, st), lays = it !== 'rooster', e = lays ? Math.round(eggsYear(st, br)) : 0, d = eggMoney(st, e);
    const wait = it === 'hen' ? 0 : it === 'pullet' ? 1 : 2, L = left(st), gap = p - v, net = d - feedShare(st);
    const back = lays && net > 0 ? wait + Math.ceil(gap / net) : null;
    return { p, v, e, d, net, wait, back, left: L, late: !st.eternal && (back == null || back > L), it, br };
  }
  function buyWords(x) {
    const now = `Counts $${x.v} of the $${x.p} in your worth today.`;
    const later = x.it === 'rooster' ? 'Lays nothing. He makes his coop\'s eggs fertile.' : `${x.wait === 0 ? 'Lays' : x.wait === 1 ? 'From next season lays' : 'Two seasons on lays'} about ${x.e} eggs a season: $${x.d}.`;
    return `${now} ${later}`;
  }
  // one of your own birds: what selling her does
  function sell(st, pid, b) {
    const F = me(st, pid), v = CM.birdValue(b, st), o = CM.offers(st, pid, [b.id]).list[0] || { p: CM.dealerPrice(st, b), to: 'dealer' };
    const lays = b.s === 'h' && CM.stageOf(b) !== 'old' && CM.stageOf(b) !== 'chick', e = lays ? Math.round(eggsYear(st, b.b)) : 0;
    const d = CM.demandFor(st, pid, b);
    return { nm: b.nm, v, p: o.p, to: o.to, e, d: eggMoney(st, e), net: eggMoney(st, e) - feedShare(st), feed: feedShare(st), old: CM.stageOf(b) === 'old', wanted: d.farms.length > 0 || o.to === 'town', kind: d.kind, F };
  }
  // ---------- a contract in plain words ----------
  function contract(st, pid, c) {
    const C = CM.CONTRACTS[c.k], sc = CM.ctrScore(st, me(st, pid), c), when = `${CM.SEASONS[c.due % 4]} night`;
    // each must: a short name for the sentence ("3 happy birds", "none lost"), what counts, and what you have
    const musts = C.req.map((r, i) => ({ s: r.max != null ? r.s : `${r.need} ${r.s}`, what: r.n, have: sc.vals[i], ok: sc.parts[i].ok, max: r.max != null }));
    const miss = musts.filter(m => !m.ok).map(m => m.s);
    return { n: C.n, when, prize: C.prize, fee: C.fee, musts, met: sc.met, pts: sc.pts,
      line: `Have by ${when}: ${musts.map(m => m.s).join(', ')}.`,
      you: sc.met ? 'You have them all today.' : `You still miss: ${miss.join(', ')}.` };
  }
  // each must of a contract, as you would tell a child
  const MUST_SAYS = {
    happy: 'A happy bird is a grown bird with 4 hearts or more. Time with her adds a heart.',
    ducks: 'Ducks live on a pond you build. You buy them at market.',
    lost: 'None lost means no bird of yours dies or is taken before then.',
    young: 'Chicks and young birds are birds under 2 seasons old.',
    tame: 'A tame young bird has 3 hearts or more.',
    white: 'White birds are Leghorns and Pekin ducks. Their chicks count too.',
    untidy: 'A tidy lot has no broken fence, lock or net, and no dirty coop.',
    strip: `The back strip is 2 more rows of squares behind your lot. Buy it on the Lot for $${CM.STRIP_P}.`,
    open: 'Empty strip squares are squares in those rows with nothing built on them.',
    show: 'Show birds are grown Silkies, Orpingtons, show stock and ribbon winners.',
    calm: 'A calm rooster is a grown rooster with 4 hearts or more.',
    notclean: 'Every coop with birds in it must be Clean: 4 of 5 or better.',
    fancy: 'Colour eggs are blue, olive or chocolate. Sell them, or duck eggs, by the dozen at market.',
    seasons: 'A season counts when you sell eggs at market in it.',
    dozens: 'A dozen is 12 eggs sold at market.',
    stopped: 'A predator is stopped when a fence, trap, lock, net or dog turns it away.'
  };
  // ---------- the ladders: each topic gives one answer, its opening question, and the next question and topic ----------
  const DEF = { fence: 1, trap: 1, lock: 1, net: 1, wire: 1, reset: 1, repair: 1, rtrap: 1, kennel: 1 }, ROOM = { coop: 1, run: 1, pen: 1, tractor: 1, brooder: 1, pond: 1 };
  const BUILD_DOES = { coop: 'A coop is a home for birds.', run: 'A run adds 2 places to its coop.', brooder: 'A brooder holds up to 10 chicks.', incubator: 'An incubator hatches fertile eggs.', shed: 'A feed shed stores more bags.', garden: 'A garden feeds some birds for free.',
    fence: 'A fence stops ground predators on that way in.', trap: 'A trap catches the first predator to step on it.', pond: 'A pond is a home for four ducks.', school: 'A chick school sexes, vaccinates and teaches chicks.', kennel: 'A kennel is for a farm dog, who guards the squares around it.',
    pen: 'A brood pen is a small home for a hen and her chicks.', tractor: 'A chicken tractor is a pen on wheels for 3 birds.', lock: 'A lock keeps raccoons, possums and weasels out of it.', net: 'Netting keeps hawks and owls off a run.', wire: 'A dig guard stops a fox or dog digging under the fence.',
    reset: 'A reset trap can catch again.', repair: 'A broken defence does nothing until it is mended.', rtrap: 'Rat traps clear rats out of a coop.' };
  const WHY = {
    win: st => ({ ask: 'How do I win?', t: st.eternal ? 'Eternal has no last season and no winner. A farm worth more can do more.' : `The farm worth the most after ${last(st)} wins.` }),
    worth: (st, F) => { const w = CM.worthParts(F, st); return { ask: 'What is worth?', t: `Worth is cash, birds at today's price, and half your buildings. Yours: $${w.cash} + $${w.birds} + $${w.land}${w.owed ? ` − $${w.owed} owed` : ''} = $${w.total}.`, next: ['win', null, 'Why does worth matter?'] }; },
    place: (st, F) => ({ ask: 'How am I doing?', t: place(st, F.id), next: ['worth', null, 'What is worth?'] }),
    cash: (st, F) => ({ ask: 'Why does cash matter?', t: `Every dollar of cash is a dollar of worth. You have $${F.cash}.`, next: ['win', null, 'Why does worth matter?'] }),
    eggs: (st, F) => ({ ask: 'Why sell the eggs?', t: `A dozen eggs sells for $${CM.eggPrice(st)} today. Unsold eggs go bad overnight.`, next: ['cash', null, 'Why do I want the money?'] }),
    feed: (st, F) => ({ ask: 'Why buy feed?', t: `Your birds eat ${plural(CM.feedNeed(F, st.t), 'bag')} tonight. A bird with no feed starves.`, next: ['birds', null, 'Why keep every bird?'] }),
    birds: (st, F) => { const w = CM.worthParts(F, st); return { ask: 'Why do birds matter?', t: `Your ${plural(F.birds.length, 'bird')} count $${w.birds} in your worth. The hens also lay your egg money.`, next: ['win', null, 'Why does worth matter?'] }; },
    buy: (st, F, x) => ({ ask: 'Is this bird worth it?', t: buyWords(x), next: ['payback', x, x.it === 'rooster' ? 'Then why buy him?' : 'When does this bird pay for itself?'] }),
    payback: (st, F, x) => ({ ask: 'When does this bird pay for itself?', t: x.it === 'rooster' ? 'Fertile eggs sell for more as hatching eggs, and can hatch. He costs feed and lays nothing.'
      : `Your worth drops $${x.p - x.v} the day you buy. ${x.back == null ? 'Eggs less feed never earn that back.' : `Eggs less feed earn about $${x.net} a season: back in ${plural(x.back, 'season')}.`}${st.eternal || x.back == null ? '' : x.late ? ` Only ${x.left} ${x.left === 1 ? 'is' : 'are'} left: too late.` : ` ${x.left} ${x.left === 1 ? 'is' : 'are'} left.`}`, next: ['cash', null, 'Why does egg money matter?'] }),
    sell: (st, F, id) => { const b = F.birds.find(z => z.id === id); if (!b) return WHY.birds(st, F); const x = sell(st, F.id, b);
      return { ask: `What is ${x.nm} worth?`, t: `${x.nm} counts $${x.v} in your worth. Sold today: $${x.p} cash. ${x.old ? 'Laying is over.' : x.e ? `Kept: about $${x.d} of eggs a season.` : 'No eggs yet.'}`,
        next: x.wanted ? ['keep', id, 'Should I sell or keep?'] : ['nobody', id, 'Why does nobody pay more?'] }; },
    keep: (st, F, id) => { const b = F.birds.find(z => z.id === id); if (!b) return WHY.birds(st, F); const x = sell(st, F.id, b), L = left(st) + 1;
      return { ask: 'Should I sell or keep?', t: x.old ? `Kept, ${x.nm} lays nothing and eats about $${x.feed} of feed a season. Sold, you have $${x.p}.`
        : x.e ? (st.eternal ? `Kept, ${x.nm} earns about $${x.net} a season and counts $${x.v} of worth. Sold, you have $${x.p}.` : `Kept, ${x.nm} earns about $${Math.max(0, x.net) * L} by the end and counts $${x.v} of worth. Sold, you have $${x.p}.`)
        : `Kept, ${x.nm} counts $${x.v} of worth and eats about $${x.feed} of feed a season. Sold, you have $${x.p}.`, next: ['win', null, 'Why does worth matter?'] }; },
    nobody: (st, F, id) => { const b = F.birds.find(z => z.id === id); if (!b) return WHY.cash(st, F); const x = sell(st, F.id, b), one = { hen: 'a hen', roo: 'a rooster', chick: 'chicks', duck: 'a duck' }[x.kind] || 'one';
      return { ask: 'Why does nobody pay more?', t: `${x.old ? 'Farms do not buy a hen who has stopped laying.' : `No farm is looking for ${one} this season.`} The dealer takes any bird, at two thirds.`, next: ['keep', id, 'Should I sell or keep?'] }; },
    pet: (st, F) => ({ ask: 'Why keep an old hen?', t: 'A pet lays nothing and eats feed. But her coop stays calm, so its hens keep their hearts.', next: ['hearts', null, 'Why do hearts matter?'] }),
    hearts: (st, F) => ({ ask: 'Why spend time with a bird?', t: 'A bird with more hearts lays more eggs and scores higher at the fair. Time with her adds a heart.', next: ['eggs', null, 'Why do I want more eggs?'] }),
    build: (st, F, x) => ({ ask: `Why build ${/^[aeiou]/i.test(x.n) ? 'an' : 'a'} ${x.n.toLowerCase()}?`, t: `${BUILD_DOES[x.k] || 'It is a building on your lot.'} ${CM.BUILD[x.k] || x.k === 'lock' || x.k === 'net' ? `It costs $${x.p}, and half of that stays in your worth.` : `It costs $${x.p}. None of that stays in your worth.`}`,
      next: DEF[x.k] ? ['pred', x.k, 'What would a predator take?'] : ROOM[x.k] ? ['room', null, 'Why do I need room?'] : ['worth', null, 'What is worth?'] }),
    // tonight's animal, if this thing would stop its kind (netting: from the sky; the rest: on the ground)
    pred: (st, F, k) => { const th = CM.threats(st, F).find(x => x.when === 'tonight' && CM.PRED[x.k] && !CM.PRED[x.k].inside && (!k || (k === 'net') === !CM.PRED[x.k].ground));
      return { ask: 'What would a predator take?', t: `${th ? `${CM.PRED[th.k].who.replace(/^a/, 'A')} comes tonight${th.edge ? ' from ' + CM.EDGE_N[th.edge] : ''}.` : 'Most nights something hunts here.'} One that gets in takes eggs, chicks or birds.`, next: ['birds', null, 'Why does losing a bird matter?'] }; },
    room: (st, F) => { const H = CM.homes(F), free = CM.freeRoom(F), all = H.reduce((s, x) => s + x.room, 0); return { ask: 'Why do I need room?', t: `Your coops have ${free} of ${all} places free. A crowded coop lays half and can lose birds.`, next: ['birds', null, 'Why keep more birds?'] }; },
    contract: (st, F, k) => { const c = st.ctr && st.ctr.cs.find(z => z.k === k); if (!c) return WHY.cash(st, F); const x = contract(st, F.id, c);
      return { ask: 'What is this?', t: `A contract is a job with a prize. ${CM.CONTRACTS[k].req.map(r => MUST_SAYS[r.k] || '').filter(Boolean).join(' ')} ${x.you}`, next: ['ctrpay', k, 'What do I get for it?'] }; },
    ctrpay: (st, F, k) => { const C = CM.CONTRACTS[k]; return { ask: 'What do I get for it?', t: `Signing is free. The best farm with every must gets $${C.prize}. Any other farm with them all gets $${C.fee}.`, next: ['cash', null, 'Why do I want the prize?'] }; },
    fair: (st) => ({ ask: 'What does a ribbon pay?', t: `1st in a class pays $${CM.PRIZE[0]}, 2nd $${CM.PRIZE[1]}. Best in Show pays $${CM.BIS} more.`, next: ['cash', null, 'Why does prize money matter?'] }),
    clean: (st, F, k) => { const c = CM.cleanOf(F, k), C = CM.CLEAN, L = (F.lot[k] || {}).L || '';
      return { ask: 'Why clean the coop?', t: `Coop ${L} is ${c.word.toLowerCase()}: ${c.lvl} of 5. At ${C.clean} or more, hens lay ${Math.round((C.lay.clean - 1) * 100)}% more. Under ${C.dirty}, they lay ${Math.round((1 - C.lay.dirty) * 100)}% less.`, next: ['eggs', null, 'Why do I want more eggs?'] }; },
    // a rival's plan, said as the rule every farm on the board follows (never this farm's hidden style)
    rival: (st, F, f) => { const G = st.farms[f], mine = CM.worth(st, F), theirs = G ? CM.worth(st, G) : 0;
      return { ask: 'What is this farm up to?', t: `${G ? G.name : 'A farm'} is worth $${theirs}, you $${mine}. A farm that sees another get ahead stops saving and buys hens.`, next: ['birds', null, 'Why do more hens matter?'] }; },
    hatch: (st, F) => ({ ask: 'Should I hatch eggs?', t: `A dozen eggs sells for $${CM.eggPrice(st)} today. A hatched chick lays her first egg two seasons on.`, next: ['birds', null, 'Why would I want more hens?'] })
  };
  const TOPICS = Object.keys(WHY);
  // the whole ladder from a topic: [{ q, t }], q the question that led to this answer
  function steps(st, pid, topic, arg) {
    const out = [], F = me(st, pid);
    for (let n = [topic, arg], g = 0; n && WHY[n[0]] && g < 9; g++) { const x = WHY[n[0]](st, F, n[1]); out.push({ q: n[2] || x.ask, t: x.t }); n = x.next; }
    return out;
  }
  const chain = (st, pid, topic, arg) => steps(st, pid, topic, arg).map(x => x.t);
  const ask = (st, pid, topic, arg) => WHY[topic] ? WHY[topic](st, me(st, pid), arg).ask : '';
  return { TOPICS, steps, chain, ask, place, standing, neighbour, race, effect, effectWords, buy, buyWords, sell, contract, eggsYear };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CMTell;
