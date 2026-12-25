/* Last Stand: plain words. The clarity pass (docs/CLARITY.md): every word a new player sees, said plainly.
 *   GLOSSARY       every game term that stays on screen, with a one-line meaning (tap a dotted word, or the Glossary)
 *   plain(t, st)   the engine's log and errors in plain words: no space codes ("(3A)"), no jargon
 *   label(name)    a short map label for a space (the full name shows on its card)
 *   holdOut(st)    rounds left until help arrives
 *   SUMMARY        one plain line for every kind of thing that can happen in a round (the end-of-round summary)
 *   summary(...)   that summary, city by city, about 3 lines each
 *   TIPS           "Learn as you go": a one-line tip the first time each thing appears
 * Pure: no DOM, no hidden information (it reads only the public game state). */
(function (root) {
  'use strict';
  const E = root.LS || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const R = E.R(), HUMAN = 0;

  // ---------- the glossary: id → [the word on screen, what it means] ----------
  const GLOSSARY = {
    holdOut: ['Hold out', 'Rounds until help arrives. Survive that long and the war is scored. Missions bring help sooner; a city cut off pushes it later.'],
    alienHold: ['Alien hold', 'How firmly the aliens hold a city. Each mission there loosens it by 1; at 0 they leave and the city is free.'],
    mission: ['Mission', 'A blow that hurts them: burn a nest, burst a pod, break a pen, wreck a hauler, destroy a beacon. Help arrives a round sooner.'],
    progress: ['Their progress', 'How close this alien race is to its goal in the city. At 100% the city falls.'],
    confirmed: ['Confirmed', 'A trait you proved with Share intel. It is locked in and shared by radio.'],
    unconfirmed: ['Unconfirmed tip', 'A clue that may be a trick: a disguised race can plant a false one.'],
    trait: ['Trait', 'Something about how a race fights (when it strikes first, what enrages it...). Each race has 10, new every war.'],
    counter: ['Counter-moves', 'With 5 traits confirmed in a city, each confirmed trait works for you: you strike first when they would, and so on.'],
    fullyKnown: ['Fully known', 'All 10 traits confirmed: you strike first and hit them harder in that city.'],
    shareIntel: ['Share intel', 'Send your guesses to be checked. All right: they are confirmed. Any wrong: you are told how many, and it costs you. Your troops in that city hold still that round.'],
    fieldGuide: ['Field Guide', 'Your case file on each alien race: clues cross out what a trait can\'t be.'],
    reinforcements: ['Reinforcements', 'New troops (the Rally card) you can put in any city whose radio tower you hold.'],
    popup: ['Pop-up', 'Fighters who rise up in a city. Some cards let you pick the spot, some name it, some roll dice for it.'],
    diceCard: ['Dice card', 'Two dice pick the spot. If aliens hold it, your people ambush them at once.'],
    tactic: ['Tactic', 'A one-off trick: strike first in your first battle, or intercept an alien signal.'],
    tower: ['Radio tower', 'Your link between the cities: shared notes and Reinforcements. Lose it and the city is cut off.'],
    gateway: ['Gateway', 'A highway ramp or rail yard. Hold it to move troops to another city (it takes a round).'],
    cutOff: ['Cut off', 'A city with no open line out or no radio tower. Aliens land more there and help comes later.'],
    dark: ['Going dark', 'Turn off every radio in a city: nothing can be hijacked, but no Reinforcements and no shared notes there.'],
    beacon: ['Alien beacon', 'A hidden link between alien races (the Hum). Destroy all of a race\'s beacons and it can\'t team up any more.'],
    combo: ['Team attack', 'Two alien races striking together. Only while both their beacons stand.'],
    wall: ['Wall', 'An alien wall across a street: only its builders pass. Knock it down with 2 fighters or a technical.'],
    rage: ['Enraged', 'Something you did provoked them: they hit harder and land more for a while. Their Field Guide trait "Provoked by" says what.'],
    pod: ['Pod', 'Glossy pods where people are held on a countdown. Win the space in time and they come back; too late and they are gone for good.'],
    nest: ['Nest', 'Breeds one alien a round. Hold it alone at the end of a round and it burns.'],
    hijack: ['Hijacked', 'One of your trucks or drones answering to an alien mind. Cut its signal to get it back.'],
    hidden: ['Hidden', 'Fighters in a neighborhood you hold, underground, or in rubble can\'t be hit unless the aliens search there.'],
    digIn: ['Dig in', 'Stay put and defend one better this round.'],
    summit: ['Summit', 'One fighter calls the city leaders together: every connected city shares its Field Guide.'],
    fighter: ['Fighters', 'Cheap and quick (2 moves). They hide in safe places.'],
    technical: ['Technicals', 'Armed trucks: hit hard, easy to spot, slow in rubble.'],
    scout: ['Scouts', 'Drones (3 moves, flying). They look into the spaces next to them.'],
    advisors: ['Advisors', 'Your team. Each suggests a move with a reason. Do it sets it up, Show me jumps the map there. Their hunches can be wrong.']
  };
  const term = id => (GLOSSARY[id] || [id, ''])[0];

  // ---------- plain words over the engine's text ----------
  const PLACES = new Set(Object.values(R.cities).flatMap(C => C.spaces.map(p => p.name)));
  function holdOut(st) { return Math.max(0, st.clock - st.round + 1); }
  function plain(t, st) {
    let s = String(t == null ? '' : t);
    s = s.replace(/ \(([1-6][A-C])\)/g, '').replace(/\b([1-6][A-C])-([1-6][A-C])\b/g, 'the road');
    s = s.replace(/The survival clock moves (\d+) closer \(now round (\d+)\)/g, (m, n, r) => `Help comes ${n} round${n > 1 ? 's' : ''} sooner (hold out until round ${r})`);
    s = s.replace(/The survival clock moves 1 further away \(round (\d+)\)/g, (m, r) => `Help comes a round later (hold out until round ${r})`);
    s = s.replace(/survival clock/gi, 'hold-out count');
    s = s.replace(/their grip on (.+?) loosens \((\d+) left\)/g, (m, c, n) => `their hold on ${c} loosens (${n} more mission${n === '1' ? '' : 's'} drives them out)`);
    s = s.replace(/\bfields? verified\b/g, m => m.startsWith('fields') ? 'traits confirmed' : 'trait confirmed').replace(/\bverified\b/g, 'confirmed').replace(/\bVerified\b/g, 'Confirmed');
    s = s.replace(/Your counters work now/g, 'Your counter-moves work now');
    s = s.replace(/\blink nodes\b/g, 'alien beacons').replace(/\blink node\b/g, 'alien beacon').replace(/\bLink node\b/g, 'Alien beacon').replace(/\bHum node\b/g, 'alien beacon');
    s = s.replace(/single sighting/g, 'unconfirmed tip');
    s = s.replace(/ (at|from|of|to|in|into|on|near|across) The /g, ' $1 the ');
    s = s.replace(/\b1 join you\b/g, '1 joins you').replace(/\(1 of your fighters join you again\)/g, '(1 of your fighters joins you again)');
    s = s.replace(/(^|[^\d.])1 prisoners escape\b/g, '$11 prisoner escapes').replace(/(^|[^\d.])1 (civilian|prisoner)s\b/g, '$11 $2');
    // a place with a plural name, at the start of the line: "Downtown towers are overgrown"
    s = s.replace(/^([^A-Za-z]*)([^:.;]+?) (is|was) /, (m, a, name, v) => (PLACES.has(name) && R.many(name) ? `${a}${name} ${v === 'is' ? 'are' : 'were'} ` : m));
    s = s.replace(/\bRally troops\b/g, 'Reinforcements').replace(/\bRally\b/g, 'Reinforcements');
    return s;
  }
  // a short label for the map: no "The", and at most about 16 letters (the full name shows on the space's card)
  function label(name) {
    let s = String(name).replace(/^The /, '');
    s = s.charAt(0).toUpperCase() + s.slice(1);
    if (s.length <= 18) return s;
    const w = s.split(' '), weak = /^(on|the|of|over|across|to|in|at|by|and|a)$/i; let o = [];
    for (const x of w) { if ((o.concat([x]).join(' ')).length > 18) break; o.push(x); }
    while (o.length > 1 && weak.test(o[o.length - 1])) o.pop();
    return o.join(' ') || s.slice(0, 18);
  }
  const SPACE_CODE = /(^|[^A-Za-z0-9])[1-6][A-C](?![A-Za-z0-9])/;

  // ---------- the end-of-round summary: one plain line for every kind of event ----------
  const nm = (st, c, x) => { try { return E.CITY(st, c).spaces[x].name.replace(/^The /, 'the '); } catch (e) { return 'a space'; } };
  const who = (st, c, s) => { try { return E.alienName(st, c, s); } catch (e) { return 'the aliens'; } };
  const be = (st, f, one, many) => (R.many(nm(st, f.c, f.at)) ? many : one);
  // each returns [text, weight] (higher weight shows first); null means "nothing worth saying"
  const SUMMARY = {
    cards: () => null, step: () => null, opening: () => null, move: () => null, warEnd: () => null, strike: () => null, surface: () => null, breed: () => null, haul: () => null,
    battle: (st, f) => [`Battle at ${nm(st, f.c, f.at)}: ${f.win === 'h' ? 'you won' : f.win === 'a' ? 'they won' : 'nobody won'} (you lost ${f.hLoss || 0}, they lost ${f.aLoss || 0}).`, f.win === 'h' ? 5 : 4],
    terrain: (st, f) => [`${nm(st, f.c, f.at)} ${be(st, f, 'is', 'are')} now ${f.to === 'fire' ? '' : ''}${String((f.tc && R.TERRAIN_CAUSE[f.tc] && f.to !== 'fire') ? R.TERRAIN_CAUSE[f.tc] : (R.TERRAIN[f.to] || { name: f.to }).name).toLowerCase()}.`, 2],
    fog: (st, f) => [`A signal node is down: you can see around ${nm(st, f.c, f.at)} for good.`, 6],
    combo: (st, f) => [`Team attack: ${f.name}.`, 6],
    quiet: (st, f) => [plain(f.text || 'An alien race has gone quiet: it can no longer team up.', st), 6],
    intel: (st, f) => [f.ok ? `Share intel worked: ${(f.fields || []).length} ${(f.fields || []).length === 1 ? 'trait' : 'traits'} confirmed.` : `Share intel was wrong (${f.wrong} wrong), and it cost you.`, 7],
    unlocked: (st, f) => [`${f.count} traits confirmed: your counter-moves work now.`, 7],
    tideTurns: () => ['Fully known: the tide turns here.', 9],
    bonus: (st, f) => [`${cap(who(st, f.c, f.s))} gained a bonus (more of them land).`, 3],
    prog: (st, f) => { const r = raceOf(st, f.c, f.s); return f.d < 0 ? [`${r.name} ${r.is} pushed back: now ${f.p}% of the way to taking the city.`, 4] : f.d > 0 && f.p > 0 ? [`${r.name} ${r.is} ${f.p}% of the way to taking the city.`, 3] : null; },
    identified: (st, f) => [`Field Guide: they are ${R.races[f.race] ? R.races[f.race].name.replace(/^The /, 'the ') : 'known now'}.`, 7],
    popup: (st, f) => [`Your fighters popped up at ${nm(st, f.c, f.at)}.`, 2],
    fallen: (st, f) => [`The city has fallen.`, 10],
    freed: () => [`The city is free: the aliens withdraw.`, 10],
    cutoff: () => [`The city is cut off: help comes a round later.`, 8],
    mission: (st, f) => [`Mission: ${plain(f.what, st).replace(/^The /, 'the ')}. Help comes sooner.`, 8],
    nodeDown: (st, f) => [`An alien beacon is destroyed.`, 6],
    node: () => [`An alien beacon is found.`, 5],
    towerDown: () => [`A radio tower is blown up.`, 6],
    lineDown: () => [`A line out of the city is cut.`, 5],
    snatch: (st, f) => [`${f.num} ${f.num === 1 ? 'civilian' : 'civilians'} taken from ${nm(st, f.c, f.at)}.`, 5],
    captive: () => ['An alien is taken alive: a strong clue.', 4],
    vanish: () => ['Aliens landed and vanished.', 2],
    blast: (st, f) => [`${nm(st, f.c, f.at)} blew up.`, 3],
    turned: () => ['A prisoner came back as one of them.', 5],
    site: (st, f) => [`They laid out a build site at ${nm(st, f.c, f.at)}.`, 5],
    strip: (st, f) => [`${nm(st, f.c, f.at)} ${be(st, f, 'was', 'were')} stripped for parts.`, 4],
    deliver: (st, f) => [f.grew ? `Their Spire grew (stage ${f.stage} of 4).` : 'Salvage reached their build site.', 5],
    ambushHaul: () => ['You ambushed a salvage hauler.', 7],
    wreck: (st, f) => [`You tore ${f.num} salvage off their Spire.`, 7],
    nest: (st, f) => [`The Swarm grew a nest at ${nm(st, f.c, f.at)}.`, 5],
    nestBurn: (st, f) => [f.num > 1 ? `You burned ${f.num} nests.` : 'You burned a nest.', 8],
    wire: (st, f) => [`${nm(st, f.c, f.at)} ${be(st, f, 'is wired: its', 'are wired: their')} lights answer to them now.`, 4],
    flicker: () => ['One of your radios flickered: something may be listening.', 5],
    spring: (st, f) => [`Your ${R.UNIT.human[f.uk] ? R.UNIT.human[f.uk].one : 'gear'} was hijacked.`, 8],
    unhijack: () => ['Your hijacked gear answers you again.', 7],
    springFail: () => ['A hijack failed.', 3],
    dark: (st, f) => [f.on ? 'The city went dark.' : 'The city lit up again.', 5],
    pod: (st, f) => [`A pod grew at ${nm(st, f.c, f.at)}.`, 5],
    held: (st, f) => [`${f.num} ${f.num > 1 ? 'people were' : 'person was'} sealed into the pod at ${nm(st, f.c, f.at)}: ${R.POD.timer} rounds to get them out.`, 7],
    shipOff: (st, f) => [`${f.num} shipped off for good from ${nm(st, f.c, f.at)}.`, 8],
    podBurst: (st, f) => [f.num ? `You rescued ${f.num} from a pod.` : 'You burst an empty pod.', 8],
    podFree: (st, f) => [`${f.num} got out of a pod.`, 6],
    wall: (st, f) => [f.ring ? 'A wall went up on a road into your tower or a gateway.' : 'A wall went up across a street.', f.ring ? 5 : 3],
    breach: (st, f) => [`You knocked down a wall${f.lost ? ' (the rubble took one of the crew)' : ''}.`, 6],
    enraged: (st, f) => [`${cap(who(st, f.c, f.s))} are enraged: they hit harder for a while.`, 7],
    calm: (st, f) => [`${cap(who(st, f.c, f.s))} calmed down.`, 4],
    witness: (st, f) => [`A witness, ${f.name}, ${(R.WITNESS && R.WITNESS.how[f.from]) || 'got away'}${f.muddled ? ' (muddled)' : ''}: a clue in the Field Guide.`, 6]
  };
  // who the aliens in a city are, as far as the humans know (the Field Guide's name once identified)
  function raceOf(st, c, s) { try { const e = (st.guide[c] || {})[s]; if (e && e.id && R.races[e.id]) return { name: R.races[e.id].name, is: 'are' }; } catch (e) { /* none */ } return { name: 'The aliens', is: 'are' }; }
  function cap(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }
  // the summary of a round: for each city, up to 3 lines (the most important first) plus the rest as details
  function summary(st, list, round) {
    const out = st.cities.map((cs, c) => ({ c, name: E.CITY(st, c).name, lines: [], more: [] }));
    const seen = new Set(), mine = list.filter(f => f.r === round && f.c != null && out[f.c]);
    // a pod that grew and was filled in the same round reads as one line, in the order it happened
    const podAt = new Set(mine.filter(f => f.k === 'pod').map(f => f.c + ':' + f.at)), merged = new Set(), usedSnatch = new Set();
    // people taken and sealed into a pod in the same round: one line, cause first
    const snatchFor = h => mine.findIndex((f, i) => f.k === 'snatch' && f.c === h.c && f.num === h.num && !usedSnatch.has(i));
    mine.forEach((f, i) => {
      let r;
      if (f.k === 'pod' && mine.some(h => h.k === 'held' && h.c === f.c && h.at === f.at)) return;
      if (f.k === 'snatch' && mine.some(h => h.k === 'held' && h.c === f.c && h.num === f.num)) return;
      if (f.k === 'terrain' && (['spire', 'nest', 'wired', 'pod'].includes(f.to) || (f.to === 'shell' && (f.tc === 'stripped' || f.tc === 'burstPod')))) return;
      if (f.k === 'held') {
        const si = snatchFor(f), sn = si >= 0 ? mine[si] : null; if (sn) usedSnatch.add(si);
        const who = sn ? `${f.num} ${f.num > 1 ? 'civilians' : 'civilian'} taken from ${nm(st, sn.c, sn.at)}` : `${f.num} ${f.num > 1 ? 'people' : 'person'}`;
        const grew = podAt.has(f.c + ':' + f.at) && !merged.has(f.c + ':' + f.at); merged.add(f.c + ':' + f.at);
        r = [grew ? `A pod grew at ${nm(st, f.c, f.at)}, and ${who} ${f.num > 1 || !sn ? 'were' : 'was'} sealed inside: ${R.POD.timer} rounds to get them out.` : `${who} ${f.num > 1 ? 'were' : 'was'} sealed into the pod at ${nm(st, f.c, f.at)}: ${R.POD.timer} rounds to get them out.`, 7];
      }
      else { const fn = SUMMARY[f.k]; if (!fn) return; r = fn(st, f); }
      if (!r) return; r = [cap(r[0]), r[1], f.k === 'prog' ? 2e6 + i : f.k === 'witness' ? 1e6 + i : i];
      const key = f.c + ':' + r[0]; if (seen.has(key)) return; seen.add(key);
      out[f.c].more.push(r);
    });
    // the 3 that matter most, told in the order they happened
    for (const o of out) { const top = o.more.slice().sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, 3); o.lines = top.sort((a, b) => a[2] - b[2]).map(r => r[0]); o.more = o.more.filter(r => !top.includes(r)).map(r => r[0]); if (!o.lines.length) o.lines = ['A quiet round.']; }
    return out;
  }

  // ---------- Learn as you go: the first time each thing appears ----------
  // by: the reveal's event kinds (or 'ui:...' for things on screen) that show the tip
  const TIPS = [
    { id: 'wall', by: ['wall'], t: 'A wall: an alien wall across a street. Only its builders pass. Knock it down with 2 fighters or a technical (🔨).' },
    { id: 'pod', by: ['pod', 'held'], t: 'A pod: people are held inside on a countdown (⏳). Win that space before it runs out to get them back.' },
    { id: 'hijack', by: ['spring', 'flicker'], t: 'Hijacked gear keeps your colours but follows alien orders. Cut its signal, or go dark in that city.' },
    { id: 'rage', by: ['enraged'], t: 'Enraged: something you did provoked them. They hit harder until they calm down.' },
    { id: 'combo', by: ['combo'], t: 'A team attack: two races striking together. Destroy their beacons to stop it.' },
    { id: 'share', by: ['intel', 'ui:share'], t: 'Share intel: send 5 guesses to be checked. All right and they are confirmed; any wrong costs you.' },
    { id: 'nest', by: ['nest'], t: 'A nest breeds one alien a round. Stand on it alone at the end of a round to burn it.' },
    { id: 'battle', by: ['battle'], t: 'A battle: each unit rolls a die. Fighters hit on 5 or 6; strongholds and digging in help.' },
    { id: 'mission', by: ['mission'], t: 'A mission: help comes a round sooner, and the aliens\' hold on that city loosens.' },
    { id: 'cutoff', by: ['cutoff'], t: 'Cut off: that city lost its line out or its tower. Retake the tower or a gateway.' },
    { id: 'site', by: ['site', 'strip'], t: 'They are building a Spire. Ambush their haulers on the roads, or stand on the site alone to wreck it.' },
    { id: 'witness', by: ['witness'], t: 'A witness: someone you rescued saw them up close. Their clue is in the Field Guide. Rescues pay twice.' },
    { id: 'cards', by: ['cards'], t: 'The deal: each round 8 cards turn face up (alien landings, city events, and 2 for you). Only cards tagged "Your move" need you; the rest play themselves. Tap any card to see what it does.' },
    { id: 'advisors', by: ['ui:advisors'], t: 'Your advisors suggest moves. Do it sets the move up; you still press Done. They can be wrong.' }
  ];

  const W = { GLOSSARY, term, plain, label, holdOut, SUMMARY, summary, TIPS, SPACE_CODE };
  root.LSWords = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
