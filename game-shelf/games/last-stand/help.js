/* Last Stand: the game explains itself. How to play (rules), the 💡 advice line, the guided tour (TOUR), what an
 * identified alien is likely to do next (intents: its predicted targets), and checklists for an order the engine
 * refuses (whyNot). Reads only what the seat may see: the public state, and for an alien seat its own vault.
 * Pure functions plus the rules text; no DOM. */
(function (root) {
  'use strict';
  const E = root.LS || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const R = E.R(), HUMAN = 0;

  // ---------- How to play ----------
  function rulesHTML() {
    const races = R.allRaces().map(id => R.races[id]);
    return `
<h3>The war</h3>
<p><b>Good news: you discovered alien life three times. Bad news: they all want you dead.</b> One player leads the human resistance in three cities. Up to three players each run one alien race, one race per city. Bots take any empty seat. Each alien bot plays only for its own race: they are three different species with three different goals and never plan together.</p>
<p>The aliens are stronger at the start, but only the humans fight in all three cities at once: you move troops between cities, share what you learn, and strike where you are needed.</p>
<h3>A round</h3>
<ol>
<li><b>Cards</b>, face up for everyone: an alien landing for each race, two guerrilla cards for you, and one event for each city.</li>
<li><b>Place</b>, in secret: everyone places new units at once. Your Rally cards are a pool: put them in any city whose radio tower you hold.</li>
<li><b>Plan</b>, in secret: give every unit its orders (move, attack, dig in, barricade, rig to blow, collapse a tunnel, blow a tower or a gateway, take the highway to another city, call a summit).</li>
<li><b>Reveal</b>: all orders show at once and everything moves together.</li>
<li><b>Contact</b>: where you walked in or looked, the aliens must show what is there.</li>
<li><b>Fight</b>: battles one at a time, in an order everyone sees. Then missions, the city check and the win check.</li>
</ol>
<p><b>Your goal: survive.</b> You can't win every fight early. Look for soft targets, supplies, rescues and cheap wins; hold out until help arrives (the count at the top). Once your Field Guide unlocks your counter-moves, push back.</p>
<p>Nobody can peek. Each side seals its plan (a code that only matches that exact plan) before anyone opens theirs. Online, the room only ever holds those codes until the plans open.</p>
<h3>Cards: control and surprise</h3>
<ul>
<li><b>Reinforcements</b> (the Rally and Battle cry cards): new troops you place in any city whose radio tower you hold. Send them to the city that is going badly.</li>
<li><b>Pop-ups where you pick the spot</b> name a city: you pick the space there, even in a cut-off city.</li>
<li><b>Pop-ups at a set spot</b> name an exact space.</li>
<li><b>Dice cards</b> name a city and roll two dice to pick the spot. If aliens hold it, your guerrillas ambush them at once.</li>
<li>City events come the same three ways, good and bad: storms, power cuts, refugees, a crashed ship, fires, aftershocks, supply drops.</li>
</ul>
<p>Deck: ${R.GUERRILLA.reduce((n, c) => n + c.n, 0)} guerrilla cards, ${R.GUERRILLA.filter(c => c.kind === 'rally').reduce((n, c) => n + c.n, 0)} Rally (control), ${R.GUERRILLA.filter(c => ['city', 'zone', 'roll'].includes(c.kind)).reduce((n, c) => n + c.n, 0)} pop-ups (city, zone and roll: surprise), ${R.GUERRILLA.filter(c => c.kind === 'tactic').reduce((n, c) => n + c.n, 0)} tactics. Rally gives at most ${R.RALLY_CAP.medium} troops a round on medium (${R.RALLY_CAP.easy} on easy, ${R.RALLY_CAP.hard} on hard).</p>
<h3>Your troops</h3>
<ul>
<li><b>Fighters</b> (2 moves): cheap and quick. In a safe house (a neighborhood you hold), underground, or in rubble they hide: aliens can't hit them unless they search that space. They barricade, rig spaces to blow, collapse tunnels and lead summits.</li>
<li><b>Technicals</b> (armed trucks, 2 moves): hit hard, easy to spot, slow in rubble.</li>
<li><b>Scouts</b> (drones, 3 moves, flying): they look into the spaces next to them, for link nodes and, against hidden aliens, for the aliens themselves.</li>
<li><b>Breaching</b> a wall (2 fighters, or a Technical, at one end of the walled road): it comes down at the end of the round if they still stand there and no aliens do. The rubble may hurt one of the crew. A wall shuts its road for everyone but the aliens who built it.</li>
<li><b>Going dark</b> (any unit carries the word, for its whole city): radios, screens and signals off. Nothing in that city can be hijacked and hijacked gear there is freed, but while it lasts the city shares no intel, gets no Rally troops and its tower doesn't work. Light it up again with the same order.</li>
</ul>
<p>Every unit rolls one die a round of fire and hits on its number or more (fighters 5, technicals 4, scouts 6; alien ground 5, heavy 4, flyer 5). Holding a stronghold, digging in, a barricade, rubble cover and what your Field Guide knows each make your number one lower. Battles last up to three rounds of fire; if both sides still stand, the side that came in falls back.</p>
<h3>Spaces and how the city changes</h3>
<ul>${R.KINDS.map(k => `<li><b>${R.KIND_NAME[k]}</b>: ${R.KIND_LINE[k]}</li>`).join('')}</ul>
<p>The city changes for good as the war goes on. Nobody rebuilds:</p>
<ul>${Object.keys(R.TERRAIN).filter(k => k !== 'ok' && R.TERRAIN[k].stage !== 2).map(k => `<li><b>${R.TERRAIN[k].name}</b>: ${R.TERRAIN[k].line}</li>`).join('')}<li><b>Cratered road</b>: the road is cut (flyers still pass). A cut road changes the map.</li></ul>
<p>What the newer races leave behind: a <b>cluster pod</b> (glossy pods grown onto a building, where captives wait on a countdown), a <b>burst pod</b> (an empty husk), <b>walls</b> across roads, a <b>stripped shell</b> (a gutted shell the Architects took apart for parts), the <b>Spire site</b>, <b>hive ground</b> (a nest), <b>scorched ground</b> (a burned nest: nothing nests there again) and the <b>wired block</b> (nobody hides there).</p>
<p>Your own small changes: a <b>barricade</b> (3 rounds: you defend better and aliens must stop there), <b>rigging</b> a space to blow (it turns to rubble and hurts the aliens who walk in), and <b>collapsing</b> a tunnel to stop pursuit.</p>
<p><b>Witnesses</b>: people you recover may have seen the aliens up close: captives freed from a pod or a pen, prisoners who escape, the crew of gear freed from a hijack, fighters who fall back from a lost battle, refugees. A witness gives a clue on the traits battles rarely show (Senses, Night, Lure, Morale break, Teamwork, Rewarded by, Provoked by), and sometimes a glimpse of an alien beacon. About 1 in 6 are muddled: their tip is marked unconfirmed and crosses nothing out. <b>Search for survivors</b>: fighters or a scout standing in rubble or a gutted shell can search it (once a space) for people who got away. Rescues pay twice.</p>
<h3>Between the cities: two networks</h3>
<p><b>Yours</b>, which everyone sees: highways and rail lines between the cities, each starting at a gateway space (a highway exit or a rail yard). Troops cross by an intact line from a gateway you hold; the trip takes a round. Each city's <b>radio tower</b> carries your radio: shared Field Guide notes, and Rally troops. A city is <b>cut off</b> when its lines are cut (no troop movement) and/or its tower is lost (no shared intel and no Rally there). The aliens there land more each round, and the survival clock moves 1 round further away.</p>
<p><b>Theirs</b>, which you can't see: <b>${R.NET.name}</b>. Each alien race plants 1 to 3 link nodes in its city in secret. Two races can join in a combined attack only while both their links hold. You find nodes with your troops and scouts, intel cards and live captives; destroy every node in a city and its race goes quiet: no more combined attacks with it. On the overview, links you haven't confirmed are dotted.</p>
<h3>The Field Guide</h3>
<p>You don't know who you are fighting. Every alien shows up as a silhouette with marks, dealt fresh each war. Each war, every alien race also draws <b>${R.KNOW.active} traits</b> from a shared pool of ${R.FIELD_POOL.length + R.ALWAYS_FIELDS.length}, and rolls a secret value for each. <b>Marks</b> and <b>Motive</b> are always among them. The Field Guide card shows the ${R.KNOW.active} trait names from the start; only the values are hidden, and they change every war.</p>
<p>Each trait is a dropdown. Clues strike values out (1 to 3 at a time): how they fought in a battle (did they strike first? take prisoners? fall back?), their <b>progress meter</b> (it moves when they get closer to their goal, and falls when you undo it: freeing prisoners, retaking a stronghold, destroying a node), the bonuses they gain, combined attacks, studied wrecks, captives, scouts and intel. A value marked <i>single sighting</i> came from a disguised race and may be a trick.</p>
<p><b>Share intel</b> when at least ${R.KNOW.share} traits are filled in (yours plus those already verified). It takes that city's round: your troops there hold still. If every pick is right, they are <b>verified</b> ✓ and spread to every city whose tower you hold. If any is wrong, you are told how many, not which, and pay for it: either 3 more of them land there next round, or your people there fight at −1 for 2 rounds.</p>
<p>Knowledge pays: with ${R.KNOW.counters} traits verified, each verified trait's <b>counter</b> works (you strike first when they would, nobody is taken alive, you fire on them as they pull back, and so on). Strongest and weakest against, Teamwork, Motive and Rewarded by tell your planner what to avoid and what to seek. All ${R.KNOW.active} verified: <b>fully known</b>, the tide turns. You strike first and hit them one better in that city. Each city keeps its own guide; radio and summits share it. A cut-off city keeps its knowledge to itself.</p>
<p>The traits in the pool: ${R.FIELD_POOL.concat(R.ALWAYS_FIELDS).map(f => R.FIELDS[f].name).join(', ')}.</p>
<h3>The races</h3>
<p>Each war deals three of the ${races.length} races into the three cities drawn (from ${R.builtCities().length}: ${R.builtCities().map(id => R.cities[id].name).join(', ')}). You don't know which is where: this is what each one does to a city, which is how you will tell them apart.</p>
<ul>${races.map(D => `<li><b>${D.name}</b>: ${D.reshape || D.motive.text}</li>`).join('')}</ul>
<p><b>Against the Architects</b>: their haulers drive the salvage along the roads, ${R.SALVAGE.mv} roads a round, to the build site. Catch a hauler with your troops on its space and no aliens there: the salvage is lost and its parts make one of your fighters a veteran (a mission). Stand alone on the build site at the end of a round to tear ${R.SALVAGE.wreck} salvage off the Spire.</p>
<p><b>Against the Swarm</b>: each nest breeds one of them every round. Hold a nest alone at the end of a round and it burns (a mission), leaving scorched ground.</p>
<p><b>Against a mind that reaches your gear</b>: it can quietly reach a Technical or a Scout (a sleeper) and later take it over. Hijacked gear keeps your colours but follows its orders, with a tell: ${R.TELLS.map(t => t.name.toLowerCase()).join('; ')}. A sleeper shows its tell now and then too, so watch your radio log. Cut the signal to free it: destroy the shell that holds it, a power cut, or go dark. It also listens to your radio and summits in its city, and may answer with a false sighting.</p>
<p><b>Against a race that takes people away</b>: the people it takes are sealed into its nearest pod with a countdown (${R.POD.timer} rounds). Hold that space alone at the end of a round before it runs out and they come back (your fighters rejoin you, civilians go home). When it runs out they are shipped off: gone for good. The countdown shows on the map (⏳).</p>
<p><b>Walls</b>: every alien race can wall a road shut (a road shuts for everyone but its builder), so a wall alone doesn't tell you who built it. One race builds them all war long: it wants every road into your radio tower and both gateways walled (the map shows "walls up: 3 / 9 needed"). Knock walls down with the 🔨 Breach order.</p>
<p><b>Provoked</b>: an alien race may be provoked by something you do (a trait called "Provoked by", one of: ${Object.values(R.PROVOKES).map(p => p.name.toLowerCase()).join(', ')}). Each time it happens its provoked meter rises; while it is up the race is <b>enraged</b>: it hits one better and ${R.PROVOKE.land} more land each round, and it goes after whoever set it off. It cools down a round at a time when nothing sets it off. You see the rage, not the reason, until the trait is verified; then your planner warns you.</p>
<p><b>Combined attacks</b>: two races whose links both hold can strike together from round 3, once every 3 rounds a pair. Each pair has its own: ${(() => { const out = []; const ids = R.allRaces(); for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const k = R.comboFor(ids[i], ids[j]); if (k) out.push(k.name); } return out.join(', '); })()}.</p>
<h3>Winning</h3>
<p>A city <b>falls</b> when its race reaches its goal. A city is <b>freed</b> when you drive its race out: every mission in that city loosens their grip (${R.DIFF.medium.grip} missions on medium). The <b>survival clock</b> starts at round ${R.MODES.hold.clock}: each mission (a pen broken open, a gathering point routed, a node destroyed) brings it a round closer; each city cut off pushes it a round further away. When it runs out, the war is scored:</p>
<ul>${Object.keys(R.LEVELS).map(k => `<li><b>${R.LEVELS[k].name}</b>: ${R.LEVELS[k].line}</li>`).join('')}</ul>
<p>War modes: ${Object.keys(R.MODES).map(k => `<b>${R.MODES[k].name}</b>: ${R.MODES[k].line}`).join(' ')} Difficulty sets how many aliens land each round. An alien can win its city and still lose the war.</p>
<h3>Fair play</h3>
<p>When the war ends, every alien opens its sealed race, nodes and trait values, and the game checks that nobody did anything their race can't do, fought against its own values, moved its meter or took a bonus wrongly, answered a Share intel wrongly, or hid a node it was asked about.</p>`;
  }

  // ---------- the 💡 advice line ----------
  function advice(st, seat, V) {
    if (!st || st.phase !== 'play') return null;
    const w = st.wait; if (!w) return null;
    if (seat === HUMAN) {
      if (w.kind === 'place') {
        const pools = E.humanPools(st), need = st.cities.map((c, i) => i).filter(c => st.cities[c].status === 'fight').sort((a, b) => cityNeed(st, b) - cityNeed(st, a));
        if (pools.some(p => p.kind === 'rally')) { const c = need.find(x => E.rallyOk(st, x)); if (c != null) return { text: `💡 ${E.CITY(st, c).name} is under the most pressure: put your Rally troops there.`, c }; return { text: '💡 You hold no radio tower: Rally troops have nowhere to go. Retake a tower.' }; }
        return { text: '💡 Nothing to place but your cards. Check the events, then press Done.' };
      }
      if (w.kind === 'plan') {
        // captives on a countdown come first: the soonest to be shipped off
        { let best = null; st.cities.forEach((cs, c) => { if (cs.status !== 'fight') return; for (const k of (st.caps || []).filter(q => q.c === c)) { const left = k.due - st.round + 1; if (!best || left < best.left) best = { c, at: k.at, n: k.n, left }; } }); if (best) return { text: `💡 ${best.n} ${best.n > 1 ? 'people are' : 'person is'} held at ${E.sname(st, best.c, best.at)}: shipped off for good ${best.left <= 1 ? 'at the end of this round' : `in ${best.left} rounds`}. Win that space to get them out.`, c: best.c, at: best.at }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status !== 'fight') continue; const seat2 = st.seats[cs.seat]; const n = seat2.nk.find(k => !seat2.nd[k.i]); if (n) return { text: `💡 A link node is known at ${E.sname(st, c, n.at)}: stand there alone at the end of the round to destroy it.`, c, at: n.at }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status !== 'fight') continue; const C = E.CITY(st, c); for (let x = 0; x < C.spaces.length; x++) if (cs.sp[x].t === 'pen' && cs.sp[x].pris) return { text: `💡 ${cs.sp[x].pris} prisoners in the pen at ${E.sname(st, c, x)}. Break it open: they join you.`, c, at: x }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status !== 'fight') continue; const rw = E.ringWalls(st, cs.seat), need = E.wallNeed(st, c); if (rw && rw >= need - 3) return { text: `💡 ${E.CITY(st, c).name}: ${rw} of ${need} roads into your tower and gateways are walled. Breach some (🔨) before they close the last ones, but it may enrage them.`, c }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status !== 'fight') continue; const u = st.u.find(q => q.hj && q.c === c); if (u) return { text: `💡 Your ${R.UNIT.human[u.k].one} at ${E.sname(st, c, u.at)} is hijacked. Destroy the shell holding it, or go dark in ${E.CITY(st, c).name}.`, c, at: u.at }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status !== 'fight') continue; const h = (st.hauls || []).find(q => q.c === c); if (h) return { text: `💡 A salvage hauler is on the road at ${E.sname(st, c, h.at)}. Get troops onto its space to ambush it.`, c, at: h.at }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status !== 'fight') continue; const x = E.CITY(st, c).spaces.findIndex((p, i) => cs.sp[i].t === 'nest'); if (x >= 0) return { text: `💡 A nest at ${E.sname(st, c, x)} breeds more of them every round. Hold it alone at the end of a round to burn it.`, c, at: x }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status !== 'fight' || cs.dark) continue; const f = (st.flk || []).find(q => q.c === c && q.r >= st.round - 1); if (f) return { text: `💡 Your gear in ${E.CITY(st, c).name} flickered: something is listening through it. Going dark there cuts it off.`, c }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status === 'fight' && !E.towerHeld(st, c) && st.cities[c].tower !== 'gone') return { text: `💡 ${E.CITY(st, c).name} has lost its radio tower: no Rally troops and no shared notes there. Retake it.`, c, at: E.CITY(st, c).relay }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status !== 'fight') continue; const s = cs.seat, e = (st.guide[c] || {})[s]; if (!e || !e.seen) continue; const k = E.knowledge(st, c, s), sure = st.seats[s].fields.filter(f => f !== 'marks' && k.ver[f] == null && R.FIELDS[f].values.filter(v => !((e.fo || {})[f] || []).includes(v)).length === 1).length; if (!k.full && sure && k.count + sure >= R.KNOW.share) return { text: `💡 Field Guide, ${E.CITY(st, c).name}: your clues pin down ${sure} trait${sure > 1 ? 's' : ''}. Share intel to verify them?`, guide: c }; }
        return { text: '💡 Strike where you are strong, hide where you are not. Fighters in safe houses, the underground and rubble can\'t be hit unless searched.' };
      }
      return null;
    }
    // an alien seat
    const D = V && R.races[V.race]; if (!D) return null;
    const c = st.seats[seat].c;
    if (w.kind === 'place') { const more = (D.acts || []).includes('strip') && st.seats[seat].site == null ? ' Lay your build site first.' : (D.acts || []).includes('nest') ? ' Grow a nest each round.' : (D.acts || []).includes('wire') ? ' Wire a block, and reach their gear.' : (D.acts || []).includes('pod') ? ' Keep a pod near the people you take.' : D.motive.goal.type === 'enclose' ? ' Wall the roads into their tower and gateways (🧱).' : ''; return { text: `💡 ${D.motive.line || D.motive.text}${more || ' Land near your targets.'}`.slice(0, 168) }; }
    if (w.kind === 'plan') { const k = E.knowledge(st, c, seat); return { text: `💡 The humans here have verified ${k.count} of your ${k.total} traits${k.full ? ': you are fully known' : k.unlocked ? ': their counters work' : ''}.${(st.cards.land[seat] || {}).disguise ? ' You have a disguise this round.' : ''}` }; }
    return null;
  }
  function cityNeed(st, c) { return root.LSBots ? root.LSBots.cityNeed(st, c) : 0; }

  // ---------- intents: an alien's likely targets, once its motive is known in that city ----------
  function intents(st, c) {
    const s = st.cities[c].seat, k = E.knowledge(st, c, s), out = [];
    if (!k.ver.motive) return out;
    const C = E.CITY(st, c);
    for (let x = 0; x < C.spaces.length; x++) {
      const p = C.spaces[x], sp = st.cities[c].sp[x];
      if (!k.targets.includes(p.kind)) continue;
      if (p.kind === 'hood' && k.targets.includes('hood') && !k.targets.includes('strong') && !sp.civ) continue;
      if (!R.TERRAIN[sp.t].hold && p.kind !== 'hood') continue;
      const near = E.within(st, c, x, 2).some(y => E.aliensAt(st, c, y).some(u => u.o === s)) || (st.seats[s].hidden && E.within(st, c, x, 2).some(y => sp.own === s || st.cities[c].sp[y].own === s));
      if (near) out.push({ at: x, why: p.kind === 'hood' && sp.civ ? `${sp.civ} civilians to take or protect` : `${R.KIND_NAME[p.kind].toLowerCase()} they want` });
    }
    return out;
  }

  // ---------- trait names and values, in words ----------
  function valueName(f, v) {
    if (v == null) return '';
    const F = R.FIELDS[f]; if (!F) return String(v);
    if (F.kind === 'when') return R.CONDITIONS[v] ? R.CONDITIONS[v].name : v;
    if (F.kind === 'mode') return F.names[v] || v;
    if (F.kind === 'vs') { const m = /^([a-z]+)([+-]\d)$/.exec(v); return m ? `${R.VS[m[1]]} ${m[2].replace('-', '−')}` : v; }
    if (f === 'team') return R.TEAMWORK[v].name; if (f === 'motive') return R.GOAL_TYPES[v]; if (f === 'reward') return R.REWARDS[v].name; if (F.kind === 'provoke') return (R.PROVOKES[v] || {}).name || v;
    return v;
  }
  // what the trait is about, in one line
  function fieldLine(f) {
    const F = R.FIELDS[f]; if (!F) return '';
    if (F.kind === 'when') return `When it ${R.EFFECTS[F.effect].line}.`;
    if (F.kind === 'mode') return `What it does ${R.CONDITIONS[F.when].name.toLowerCase()}.`;
    return { strong: 'The troops it fights best against.', weak: 'The troops it fights worst against.', team: 'How it fares with the other races.', motive: 'What it is after (its progress meter measures it).', reward: 'What gives it a bonus (2 more land).', marks: 'How to recognise its units.', provoked: 'What enrages it (it hits harder and lands more for a while).' }[f] || '';
  }
  // planner warnings for a human plan: matchups (strongest / weakest against) and feeding its reward, once verified
  function planWarnings(st, plan) {
    const out = [], seen = new Set();
    for (const o of (plan && plan.orders) || []) {
      // breaking a wall: a verified "Provoked by: walls broken" warns you first
      if (o.act === 'breach') { const u = st.u.find(q => q.id === o.ids[0]); if (!u) continue; const c = u.c, s = st.cities[c].seat, k = E.knowledge(st, c, s); if (k.ver.provoked === 'wallsBroken' && !seen.has('pw' + c)) { seen.add('pw' + c); out.push({ bad: true, text: `⚠ ${E.CITY(st, c).name}: careful, breaking walls will enrage them (provoked by ${R.PROVOKES.wallsBroken.name.toLowerCase()}).` }); } continue; }
      if (o.act !== 'move') continue;
      const us = o.ids.map(id => st.u.find(u => u.id === id)).filter(Boolean); if (!us.length) continue;
      const c = us[0].c, s = st.cities[c].seat, k = E.knowledge(st, c, s), into = E.aliensAt(st, c, o.to).some(a => a.o === s);
      if (!into) { if (k.ver.reward === 'holdLeft' && !seen.has('hl' + c) && E.SP(st, c, us[0].at).own === 0 && st.u.filter(u => u.o === 0 && u.c === c && u.at === us[0].at).length === us.length) { seen.add('hl' + c); out.push({ bad: true, text: `⚠ ${E.CITY(st, c).name}: leaving ${E.sname(st, c, us[0].at)} empty feeds them (they are rewarded by ${R.REWARDS.holdLeft.name.toLowerCase()}).` }); } continue; }
      for (const [f, bad] of [['strong', true], ['weak', false]]) { const v = k.ver[f]; if (!v) continue; const kk = v.replace(/[+-]\d$/, ''); if (us.some(u => u.k === kk) && !seen.has(f + c)) { seen.add(f + c); out.push({ bad, text: `${bad ? '⚠' : '✓'} ${E.CITY(st, c).name}: they are ${bad ? 'strongest' : 'weakest'} against ${valueName(f, v)}.` }); } }
      const pv = k.ver.provoked, sp0 = E.SP(st, c, o.to), rage = { nightRaid: st.round % 2 === 0, homeHit: !!(R.TERRAIN[sp0.t] || {}).owned && sp0.go === s, leaderKilled: E.aliensAt(st, c, o.to).some(a => a.o === s && a.k === 'h') }[pv];
      if (rage && !seen.has('pv' + c)) { seen.add('pv' + c); out.push({ bad: true, text: `⚠ ${E.CITY(st, c).name}: this attack may enrage them (provoked by ${R.PROVOKES[pv].name.toLowerCase()}).` }); }
      const rw = k.ver.reward, feed = { beatTrucks: us.some(u => u.k === 'h'), scoutKill: us.some(u => u.k === 'f') }[rw];
      if (feed && !seen.has('rw' + c)) { seen.add('rw' + c); out.push({ bad: true, text: `⚠ ${E.CITY(st, c).name}: this could feed them (rewarded by ${R.REWARDS[rw].name.toLowerCase()}).` }); }
    }
    return out;
  }

  // ---------- checklists: why an order isn't allowed ----------
  function whyNot(st, seat, o) {
    const err = E.orderError(st, seat, o, new Set());
    return err ? { ok: false, lines: [err] } : { ok: true, lines: [] };
  }

  // ---------- the guided tour (first game as the resistance) ----------
  const TOUR = [
    { t: 'Survive', x: 'Aliens have landed in three cities. You can\'t win every fight. Hold out until help arrives, and push back once you know how they fight.', at: '#stage' },
    { t: 'Hold out', x: 'This is how many rounds until help arrives. Missions (burn a nest, burst a pod, free prisoners) bring it sooner.', at: '#clockBox' },
    { t: 'Your cities', x: 'Each tab is a city. Tap one to look at it; tap it again for its status in plain words. ◎ shows all three.', at: '#cityTabs' },
    { t: 'Alerts', x: 'The badge counts what needs you now: people about to be shipped off, a city at risk. Tap it to jump there.', at: '#alertBtn' },
    { t: 'One step at a time', x: 'This line says what to do now. First you place new troops, then you give orders. Press Done when you are happy.', at: '#hint' },
    { t: 'This round\'s cards', x: 'New troops, pop-ups and city events. Tap the stack to read them one at a time.', at: '#cardStack' },
    { t: 'Your advisors', x: 'Four advisors suggest moves with a reason. Do it sets the move up for you, Show me jumps the map there. They can be wrong.', at: '#advisors' },
    { t: 'The map', x: 'Your troops are round blue badges; aliens are dark shapes in their own colours. Tap a block to see what it is. Tap your troops, then where they go. Pinch, double-tap or use + and − to zoom; the blue button finds your troops.', at: '#map' },
    { t: 'Everyone at once', x: 'Nobody sees your orders until everyone is done. Then it all happens together, battles one at a time.', at: '#hint' },
    { t: 'The Field Guide', x: 'Your case file on each alien race. Clues and witnesses cross out what they can\'t be. Share intel to confirm 5 guesses at once.', at: '#guideBtn' },
    { t: 'Radio and words', x: 'The last radio message is here; tap for the full log. Any dotted word explains itself when you tap it. The Glossary is in the menu.', at: '#ticker' }
  ];
  // achievements: one per victory level
  const ACH = Object.keys(R.LEVELS).map(k => ({ id: 'lvl-' + k, name: R.LEVELS[k].name, line: R.LEVELS[k].line }));

  const H = { valueName, fieldLine, planWarnings, rulesHTML, advice, intents, whyNot, TOUR, ACH };
  root.LSHelp = H;
  if (typeof module !== 'undefined' && module.exports) module.exports = H;
})(typeof window !== 'undefined' ? window : globalThis);
