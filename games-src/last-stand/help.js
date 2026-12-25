/* Last Stand: the game explains itself. How to play (rules), the 💡 advice line, the guided tour (TOUR), what an
 * identified alien is likely to do next (intents: its predicted targets), and checklists for an order the engine
 * refuses (whyNot). Reads only what the seat may see: the public state, and for an alien seat its own vault.
 * Pure functions plus the rules text; no DOM. */
(function (root) {
  'use strict';
  const E = root.LS || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const R = E.R(), HUMAN = 0;

  // ---------- How to play ----------
  // the Tighter movement option in one plain sentence (the setup screen, How to play, the unit cards)
  const TIGHT_LINE = 'Roads cost 1 move, tunnels and bridges 2, and your troops stop when they step next to aliens.';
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
<p><b>Watching a round</b>: it plays back one step at a time. Press <b>Skip ⏭</b> to jump to the end of it. <b>Fast bots</b> in the ☰ menu makes every step shorter, and Pause holds it.</p>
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
<li><b>Tighter movement</b> (on in every war unless you pick <b>Open movement</b> under Movement in setup): ${TIGHT_LINE.replace(/^R/, 'r').replace(/\.$/, '')}. The aliens pay 2 for tunnels and bridges too, and any unit can always take one step. When you pick troops, the map shows a <b>2</b> on each tunnel and bridge and a <b>✋</b> where they would have to stop.</li>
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
<p>War modes: ${Object.keys(R.MODES).map(k => `<b>${R.MODES[k].name}</b>: ${R.MODES[k].line}`).join(' ')} With Tighter movement, Total war's clock is ${R.MODES.total.tight.clock} rounds, their grip starts looser still and they land 1 more a round (with Open movement: ${R.MODES.total.clock} rounds). Difficulty sets how many aliens land each round. An alien can win its city and still lose the war.</p>
<h3>Fair play</h3>
<p>When the war ends, every alien opens its sealed race, nodes and trait values, and the game checks that nobody did anything their race can't do, fought against its own values, moved its meter or took a bonus wrongly, answered a Share intel wrongly, or hid a node it was asked about.</p>`;
  }

  // rounds left before people held in a pod are shipped off (the engine's rule: a fully known race's pods run a round longer)
  const capLeft = (st, k) => k.due + (E.knowledge(st, k.c, k.s).weak === 'pods' ? 1 : 0) - st.round + 1;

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
        { let best = null; st.cities.forEach((cs, c) => { if (cs.status !== 'fight') return; for (const k of (st.caps || []).filter(q => q.c === c)) { const left = capLeft(st, k); if (!best || left < best.left) best = { c, at: k.at, n: k.n, left }; } }); if (best) return { text: `💡 ${best.n} ${best.n > 1 ? 'people are' : 'person is'} held at ${E.sname(st, best.c, best.at)}: shipped off for good ${best.left <= 1 ? 'at the end of this round' : `in ${best.left} rounds`}. Win that space to get them out.`, c: best.c, at: best.at }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status !== 'fight') continue; const seat2 = st.seats[cs.seat]; const n = seat2.nk.find(k => !seat2.nd[k.i]); if (n) return { text: `💡 A link node is known at ${E.sname(st, c, n.at)}: stand there alone at the end of the round to destroy it.`, c, at: n.at }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status !== 'fight') continue; const C = E.CITY(st, c); for (let x = 0; x < C.spaces.length; x++) if (cs.sp[x].t === 'pen' && cs.sp[x].pris) return { text: `💡 ${cs.sp[x].pris} ${cs.sp[x].pris === 1 ? 'prisoner' : 'prisoners'} in the pen at ${E.sname(st, c, x)}. Break it open: they join you.`, c, at: x }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status !== 'fight') continue; const rw = E.ringWalls(st, cs.seat), need = E.wallNeed(st, c); if (rw && rw >= need - 3) return { text: `💡 ${E.CITY(st, c).name}: ${rw} of ${need} roads into your tower and gateways are walled. Breach some (🔨) before they close the last ones, but it may enrage them.`, c }; }
        for (const cs of st.cities) { const c = st.cities.indexOf(cs); if (cs.status !== 'fight') continue; const u = st.u.find(q => q.hj && q.c === c); if (u) return { text: `💡 Your ${R.UNIT.human[u.k].one} at ${E.sname(st, c, u.at)} is hijacked. Destroy the shell holding it, or go dark in ${R.atEnd(E.CITY(st, c).name)}.`, c, at: u.at }; }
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
    if (w.kind === 'place') { const more = (D.acts || []).includes('strip') && st.seats[seat].site == null ? ' Lay your build site first.' : (D.acts || []).includes('nest') ? ' Grow a nest each round.' : (D.acts || []).includes('wire') ? ' Wire a block, and reach their gear.' : (D.acts || []).includes('pod') ? ' Keep a pod near the people you take.' : D.motive.goal.type === 'enclose' ? ' Wall the roads into their tower and gateways (🧱).' : ''; return { text: `💡 ${D.motive.line || D.motive.text}${more || ' Land near your targets.'}` }; }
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
      if (near) out.push({ at: x, why: p.kind === 'hood' && sp.civ ? `${sp.civ} ${sp.civ === 1 ? 'civilian' : 'civilians'} to take or protect` : `${R.KIND_NAME[p.kind].toLowerCase()} they want` });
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
    { t: 'Your cities', x: 'Each tab is a city. Tap one to look at it; tap it again for its status in plain words. The ⚠ badge lists what needs you now.', at: '#cityTabs' },
    { t: 'One step at a time', x: 'This line always says what to do now: first place new troops, then give orders, then press Done. Next you will try it yourself.', at: '#hint' },
    { t: 'This round\'s cards', x: 'New troops, pop-ups, tactics and city events. You place Reinforcements yourself; the rest play themselves, and you see each one when it does.', at: '#cardStack' },
    { t: 'Your advisors', x: 'Five advisors suggest moves, each with a reason (the field scientist 🔬 suggests fights that test their traits). They suggest; you choose. Do it sets a move up, ▸ shows another idea, and you can always give your own orders.', at: '#advisors' },
    { t: 'The Field Guide', x: 'Your case file on each alien race: what you have worked out about how they fight. Every crossed-out guess says which clue crossed it out.', at: '#guideBtn' }
  ];
  // achievements: one per victory level
  const ACH = Object.keys(R.LEVELS).map(k => ({ id: 'lvl-' + k, name: R.LEVELS[k].name, line: R.LEVELS[k].line }));

  // ======================= legibility (Dec 12, 2026: "I am confused as to what I am doing") =======================
  // Pure: what a screen needs to show movement, strength, battles, cards and the Field Guide's evidence in plain words.
  // Reads the public state only (and battle effects, which everyone sees).
  const UN = (o, k) => (o === HUMAN ? R.UNIT.human : R.UNIT.alien)[k];
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const spName = (st, c, x) => E.CITY(st, c).spaces[x].name.replace(/^The /, 'the ');
  const capF = t => t.charAt(0).toUpperCase() + t.slice(1);
  // a race's name for its units, as the human knows it (identified, or by its marks)
  function alienUnitName(st, c, s, k, n) { const e = (st.guide[c] || {})[s], id = e && e.id; if (id && R.races[id].units[k]) return R.races[id].units[k][n === 1 ? 'one' : 'name']; const one = UN(s, k).one.toLowerCase(); return n === 1 ? one : one.replace(/unit$/, 'units').replace(/flyer$/, 'flyers'); }
  const unitWord = (st, c, o, k, n) => o === HUMAN ? UN(HUMAN, k)[n === 1 ? 'one' : 'name'].toLowerCase() : alienUnitName(st, c, o, k, n);
  // ---------- strength: one number a player can add up ----------
  // A unit's strength is the die faces that hit (7 minus the number it needs) times its health. A fighter (hits on 5 or 6,
  // 1 health) is 2; a technical (4+, 2 health) is 6; a scout (6, 1 health) is 1. Expected hits scale with it.
  const strengthOf = (need, hp) => Math.max(0, 7 - need) * Math.max(1, hp || 1);
  // a unit's number before a fight, from what everyone can see (the race's secret traits can still move it by 1 or 2)
  function needSeen(st, u, at, role) {
    const c = u.c, sp = E.SP(st, c, at), p = E.CITY(st, c).spaces[at], why = [];
    let h = u.vet ? 4 : E.UT(u).hit; if (u.vet) why.push('veteran');
    if (u.o === HUMAN) {
      if (role === 'def' && p.kind === 'strong' && sp.t === 'ok') { h--; why.push('stronghold walls'); }
      if (role === 'def' && sp.bar > 0) { h--; why.push('barricade'); }
      if (sp.t === 'rubble' && u.k === 'g') { h--; why.push('rubble cover'); }
      const k = E.knowledge(st, c, st.cities[c].seat); if (k.full) { h--; why.push('fully known'); }
      if (st.round <= (st.cities[c].badUntil || 0)) { h++; why.push('wrong intel'); }
    } else {
      if (role === 'def' && p.kind === 'strong' && sp.t === 'ok' && sp.own === u.o) { h--; why.push('stronghold walls'); }
      if ((R.TERRAIN[sp.t] || {}).cover === 'owner' && sp.go === u.o) { h--; why.push('its own ground'); }
      if (E.enraged(st, u.o)) { h -= R.PROVOKE.hit; why.push('enraged'); }
    }
    return { need: Math.max(2, Math.min(6, h)), why };
  }
  function groupStrength(st, us, at, role) { let n = 0; const why = new Set(); for (const u of us) { const q = needSeen(st, u, at, role); n += strengthOf(q.need, u.hp); q.why.forEach(w => why.add(w)); } return { n, why: [...why] }; }
  // the troops at a space in words: "3 fighters and 1 technical"
  function unitsWords(st, c, us) { const by = {}; for (const u of us) { const key = u.o + ':' + u.k; by[key] = (by[key] || 0) + 1; } return Object.keys(by).map(key => { const [o, k] = key.split(':'); return pl(by[key], unitWord(st, c, +o, k, 1), unitWord(st, c, +o, k, 2)); }).join(' and '); }
  // the stack badge's number: the strength of one side's units at a space, as things stand (no role)
  function stackStrength(st, c, at, o) { const us = o === HUMAN ? E.humansAt(st, c, at) : E.aliensAt(st, c, at).filter(u => o == null || u.o === o); return groupStrength(st, us, at, null).n; }
  // the card for one kind of unit: numbers, moves, special traits, what it is good and bad against
  function unitCard(st, c, o, k) {
    const U = UN(o, k), mv = U.mv, hit = U.hit, chance = 7 - hit;
    const card = { name: o === HUMAN ? U.name : capF(alienUnitName(st, c, o, k, 2)), hit, hp: U.hp, mv, strength: strengthOf(hit, U.hp), lines: [], good: [], bad: [] };
    card.lines.push(`Hits on ${hit === 6 ? 'a 6' : `${hit} or more`} (${chance} in 6), ${pl(U.hp, 'hit', 'hits')} to destroy. Strength ⚔${card.strength} each.`);
    if (!E.tightOn(st)) card.lines.push(U.fly ? `Moves ${mv} spaces a round, flying: cut roads and rubble don't stop it, tunnels do.` : k === 'h' ? `Moves ${mv} spaces a round on roads (never tunnels); stops when it enters rubble.` : `Moves ${mv} space${mv > 1 ? 's' : ''} a round on roads and through tunnels.`);
    else {   // Tighter movement: the same, on move cost
      const stop = o === HUMAN ? (U.fly ? ' It stops when it flies next to aliens.' : ` ${k === 'h' ? 'It stops' : 'They stop'} when ${k === 'h' ? 'it steps' : 'they step'} next to aliens.`) : ' It can always take one step.';
      card.lines.push((U.fly ? `${mv} moves a round, flying (cut roads and rubble don't stop it, tunnels do): roads cost 1 move, bridges 2.` : k === 'h' ? `${mv} moves a round on roads (never tunnels): roads cost 1 move, bridges 2. Stops when it enters rubble.` : `${mv} move${mv > 1 ? 's' : ''} a round: roads cost 1, tunnels and bridges 2.`) + stop);
    }
    if (o === HUMAN) {
      if (k === 'g') { card.good.push('hiding: in a safe house, the underground or rubble aliens can\'t hit them unless they search there', 'rubble: they hit one better and strike first'); card.bad.push('open ground next to a big alien group'); }
      if (k === 'h') { card.good.push('holding a stronghold or the tower (2 hits to destroy)', 'knocking down walls alone'); card.bad.push('rubble (it stops there)', 'it can\'t hide'); }
      if (k === 'f') { card.good.push('seeing: alien beacons next to it show up', 'reaching far: 3 spaces, over cut roads'); card.bad.push('fighting: it hits only on a 6'); }
    } else {
      const s = o, kn = E.knowledge(st, c, s), sv = kn.ver.strong, wv = kn.ver.weak;
      const e = (st.guide[c] || {})[s], id = e && e.id; if (id && R.races[id].units[k] && R.races[id].units[k].look) card.lines.push(R.races[id].units[k].look);
      card.good.push(sv ? `${valueName('strong', sv)} (confirmed: keep those troops away)` : 'unknown yet: the Field Guide\'s "Strongest against" will tell you');
      card.bad.push(wv ? `${valueName('weak', wv)} (confirmed: send those troops)` : 'unknown yet: the Field Guide\'s "Weakest against" will tell you');
      if (E.enraged(st, s)) card.lines.push('Enraged right now: it hits one better.');
    }
    return card;
  }
  // a compare before you attack: your group moving in against what stands there
  function attackPreview(st, us, c, to) {
    const foes = E.aliensAt(st, c, to), mine = us.map(u => Object.assign({}, u, { at: to })), staying = E.humansAt(st, c, to);
    const a = groupStrength(st, mine.concat(staying), to, 'att'), b = groupStrength(st, foes, to, 'def');
    if (!foes.length) return { mine: a.n, theirs: 0, verdict: 'no fight', line: `Your ⚔${a.n} moves in. No aliens there now (they may still move in).` };
    const r = a.n / Math.max(1, b.n), verdict = r >= 1.5 ? 'likely win' : r >= 0.9 ? 'close' : 'likely loss';
    const line = `Your ⚔${a.n} vs their ~⚔${b.n}: ${verdict}.${b.why.length ? ` They have ${b.why.join(', ')}.` : ''} After 3 volleys with both sides standing, the side that came in falls back.`;
    return { mine: a.n, theirs: b.n, verdict, line, mineWhy: a.why, theirWhy: b.why };
  }
  // ---------- movement: where a group can go this round, and why not elsewhere ----------
  function bfs(st, c, from, mv, step) { const d = new Map([[from, 0]]); let fr = [from]; for (let i = 0; i < mv && fr.length; i++) { const nx = []; for (const x of fr) for (const y of step(x, x === from)) if (!d.has(y)) { d.set(y, i + 1); nx.push(y); } fr = nx; } return d; }
  // with Tighter movement on: the same search on move cost (tunnels and bridges cost more; one step is always allowed).
  // step(x, first) gives [space, road index] pairs
  function walk(st, c, from, mv, step) {
    const d = new Map([[from, 0]]), done = new Set();
    for (;;) {
      let x = -1; for (const [y, k] of d) if (!done.has(y) && (x < 0 || k < d.get(x))) x = y;
      if (x < 0) break; done.add(x);
      for (const [y, ei] of step(x, x === from)) { let k = d.get(x) + E.edgeCost(st, c, ei); if (k > mv) { if (x !== from) continue; k = mv; } if (!d.has(y) || k < d.get(y)) d.set(y, k); }
    }
    return d;
  }
  const pairs = (st, c, x, ok) => { const C = E.CITY(st, c), out = []; C.edges.forEach((e, i) => { if ((e.a === x || e.b === x) && ok(e, i)) out.push([e.a === x ? e.b : e.a, i]); }); return out; };
  // the cost of the cheapest way from a to b ignoring everything in the way: roads 1, tunnels and bridges 2
  function costBetween(st, c, a, b, mode) { const d = walk(st, c, a, 99, x => pairs(st, c, x, e => mode === 'foot' || e.t !== 'tunnel')); return d.has(b) ? d.get(b) : 99; }
  // why unit u can't reach x this round (null: it can), in the rules' own terms
  function moveWhy(st, u, x) {
    if (x === u.at || E.pathFor(st, u, x)) return null;
    const c = u.c, U = E.UT(u), mv = U.mv, C = E.CITY(st, c), nm = spName(st, c, x), mode = U.fly ? 'fly' : u.k === 'h' ? 'wheel' : 'foot';
    if (!E.T(st, c, x).enter) return `${capF(nm)} is burning: nobody goes in this round.`;
    if (st.storm && st.storm[c] === st.round && U.fly) return 'A storm: nothing flies in this city this round.';
    if (E.tightOn(st)) return tightWhy(st, u, x, { c, U, mv, C, nm, mode });
    const raw = bfs(st, c, u.at, 99, y => E.adjAll(st, c, y));
    if ((raw.get(x) || 99) > mv) return `Too far: ${pl(raw.get(x) || 99, 'road', 'roads')} away, and ${UN(u.o, u.k).name.toLowerCase()} move ${mv} a round.`;
    const kindOk = (y) => C.edges.filter(e => (e.a === y || e.b === y)).filter(e => mode === 'fly' ? e.t !== 'tunnel' : mode === 'wheel' ? e.t !== 'tunnel' : true).map(e => e.a === y ? e.b : e.a);
    if (!bfs(st, c, u.at, mv, kindOk).has(x)) return mode === 'wheel' ? 'Trucks can\'t use the tunnels, and by road it is too far.' : 'Flyers can\'t go through tunnels, and the other way is too far.';
    const noWalls = y => C.edges.map((e, i) => i).filter(i => (C.edges[i].a === y || C.edges[i].b === y) && E.edgeOpen(st, c, i, mode, (st.cities[c].wall || [])[i])).map(i => C.edges[i].a === y ? C.edges[i].b : C.edges[i].a);
    const withWalls = y => E.nbrs(st, c, y, mode, u.o);
    const free = (y, first) => first || !(u.o === HUMAN ? E.aliensAt(st, c, y).length : E.humansAt(st, c, y).some(h => !E.hiddenNow(st, h)));
    const openSet = bfs(st, c, u.at, mv, (y, first) => free(y, first) ? noWalls(y) : []);
    if (openSet.has(x) && !bfs(st, c, u.at, mv, (y, first) => free(y, first) ? withWalls(y) : []).has(x)) return 'An alien wall shuts the road: knock it down first (🔨).';
    const noFoes = bfs(st, c, u.at, mv, y => withWalls(y));
    if (noFoes.has(x)) { if (U.slow) { const ok = bfs(st, c, u.at, mv, (y, first) => first || E.SP(st, c, y).t !== 'rubble' ? withWalls(y) : []); if (!ok.has(x)) return 'Trucks stop when they enter rubble: the way runs through it.'; } return 'Aliens stand in the way: troops stop where they meet the enemy, they can\'t pass through.'; }
    return 'The roads there are cut (a crater or a cave-in), or burning on the way.';
  }
  // the same reasons with Tighter movement on, on move cost; and the new one: troops stop next to aliens
  function tightWhy(st, u, x, o) {
    const { c, mv, C, mode } = o, who = UN(u.o, u.k).name.toLowerCase(), within = (d) => d.has(x) && d.get(x) <= mv;
    const kindOk = (e) => mode === 'foot' || e.t !== 'tunnel';
    const kinded = walk(st, c, u.at, mv, y => pairs(st, c, y, kindOk));
    if (!within(kinded)) {
      const steps = bfs(st, c, u.at, 99, y => E.adjAll(st, c, y)).get(x) || 99, cost = costBetween(st, c, u.at, x, mode);
      if (steps > mv) return `Too far: ${pl(steps, 'road', 'roads')} away, and ${who} move ${mv} a round.`;
      const kSteps = bfs(st, c, u.at, 99, y => pairs(st, c, y, kindOk).map(q => q[0])).get(x) || 99;
      if (mode !== 'foot' && kSteps > mv) return mode === 'wheel' ? 'Trucks can\'t use the tunnels, and by road it is too far.' : 'Flyers can\'t go through tunnels, and the other way is too far.';
      return `Too far: ${mode === 'foot' ? 'tunnels and bridges' : 'bridges'} cost 2 moves, so the way there costs ${cost < 99 ? cost : 'too much'}, and ${who} move ${mv} a round.`;
    }
    const free = (y, first) => first || !(u.o === HUMAN ? E.aliensAt(st, c, y).length : E.humansAt(st, c, y).some(h => !E.hiddenNow(st, h)));
    const noWalls = (y, first) => free(y, first) ? pairs(st, c, y, (e, i) => E.edgeOpen(st, c, i, mode, (st.cities[c].wall || [])[i])) : [];
    const withWalls = (y, first) => free(y, first) ? pairs(st, c, y, (e, i) => E.edgeOpen(st, c, i, mode, u.o)) : [];
    if (within(walk(st, c, u.at, mv, noWalls)) && !within(walk(st, c, u.at, mv, withWalls))) return 'An alien wall shuts the road: knock it down first (🔨).';
    const open = (y) => pairs(st, c, y, (e, i) => E.edgeOpen(st, c, i, mode, u.o));
    if (within(walk(st, c, u.at, mv, (y, first) => open(y)))) {
      // reachable with nobody in the way: so aliens, rubble or the stop next to aliens
      if (U2(u).slow && !within(walk(st, c, u.at, mv, (y, first) => first || E.SP(st, c, y).t !== 'rubble' ? open(y) : []))) return 'Trucks stop when they enter rubble: the way runs through it.';
      const stopAt = (y, first) => !first && E.zocAt(st, u, y);
      if (within(walk(st, c, u.at, mv, (y, first) => free(y, first) ? open(y) : [])) && !within(walk(st, c, u.at, mv, (y, first) => free(y, first) && !stopAt(y, first) ? open(y) : []))) {
        const d = walk(st, c, u.at, mv, (y, first) => free(y, first) ? open(y) : []), stops = [...d.keys()].filter(y => y !== u.at && d.get(y) <= mv && E.zocAt(st, u, y)).sort((a, b) => d.get(a) - d.get(b));
        const at = stops.length ? spName(st, c, stops[0]) : 'the way';
        return `Your troops stop when they step next to aliens: the way runs through ${at}, and they would stop there.`;
      }
      return 'Aliens stand in the way: troops stop where they meet the enemy, they can\'t pass through.';
    }
    return 'The roads there are cut (a crater or a cave-in), or burning on the way.';
  }
  const U2 = u => E.UT(u);
  // everything a selected group needs: where all of them can go, and a short reason for each place they can't
  function reachInfo(st, us) { const c = us[0].c, C = E.CITY(st, c), reach = [], why = {}; for (let x = 0; x < C.spaces.length; x++) { if (x === us[0].at) continue; const w = us.map(u => moveWhy(st, u, x)).find(Boolean); if (w) why[x] = w; else reach.push(x); } return { reach, why }; }
  // ---------- warnings before you press Done ----------
  // where your troops will stand (after this plan's moves) and the alien groups that could reach them this round
  function threats(st, c, plan) {
    const out = [], C = E.CITY(st, c), at = new Map();
    const moved = new Map(); for (const o of (plan && plan.orders) || []) if (o.act === 'move' && typeof o.to === 'number') for (const id of o.ids) moved.set(id, o.to); else if (o.act === 'hwy') for (const id of o.ids) moved.set(id, -1);
    for (const u of st.u) { if (u.o !== HUMAN || u.c !== c || u.hj) continue; const x = moved.has(u.id) ? moved.get(u.id) : u.at; if (x < 0) continue; if (!at.has(x)) at.set(x, []); at.get(x).push(Object.assign({}, u, { at: x })); }
    for (const [x, us] of at) {
      if (us.every(u => E.hideSpace(st, c, x) && u.k === 'g')) continue;   // all hidden there: they can't be hit unless searched
      const groups = new Map(); for (const a of st.u) { if (a.c !== c || a.o === HUMAN || a.at === x) continue; if (!E.pathFor(st, a, x)) continue; if (!groups.has(a.at)) groups.set(a.at, []); groups.get(a.at).push(a); }
      if (!groups.size) continue;
      const theirs = [...groups.values()].reduce((n, g) => n + groupStrength(st, g, x, 'att').n, 0), mine = groupStrength(st, us, x, 'def').n;
      if (theirs < mine * 0.8) continue;
      out.push({ c, at: x, mine, theirs, groups: groups.size, text: `⚠ ${capF(spName(st, c, x))} ${R.many(E.CITY(st, c).spaces[x].name) ? 'look' : 'looks'} exposed: ${pl(groups.size, 'alien group', 'alien groups')} (about ⚔${theirs}) can reach your ⚔${mine} there this round.` });
    }
    return out.sort((a, b) => (b.theirs - b.mine) - (a.theirs - a.mine));
  }
  // ---------- battles: who started it, and why ----------
  const KIND_WANT = { relay: 'they are after your radio tower (without it: no new troops here)', strong: 'they go after strongholds', gate: 'they want your way out of the city', hood: 'people live there', big: 'they take big buildings', under: 'they hunt the tunnels where people hide' };
  function battleWhy(st, f, o) {
    o = o || {}; const nm = spName(st, f.c, f.at), them = E.alienName(st, f.c, f.s).replace(/^The /, 'the '), partner = o.focus != null && f.c !== o.focus, yours = partner ? 'Your partner\'s troops' : 'Your troops';
    const sp = E.SP(st, f.c, f.at), want = sp.civ && f.kind === 'hood' ? `${sp.civ} people live there` : KIND_WANT[f.kind] || null;
    if (o.neutral) {   // an alien seat watching: the same facts, in the third person
      const a = capF(them);
      if (f.popup) return { by: 'you', line: `A pop-up card put the resistance right on top of ${them} at ${nm}: an ambush.` };
      if (f.searched) return { by: 'them', line: `${a} searched ${nm} and found hidden fighters.` };
      if (f.defender === 'h' || (f.aCame && !f.hCame)) return { by: 'them', line: `${a} attacked the resistance at ${nm}.` };
      if (f.defender === 'a' || (f.hCame && !f.aCame)) return { by: 'you', line: `The resistance attacked ${them} at ${nm}.` };
      return { by: 'both', line: `Both sides moved into ${nm} at the same time.` };
    }
    if (f.popup) return { by: 'you', line: `A pop-up card put your guerrillas right on top of ${them} at ${nm}: an ambush, and you strike first.` };
    if (f.searched) return { by: 'them', line: `${capF(them)} searched ${nm} and found your hidden fighters.` };
    if (f.defender === 'h' || (f.aCame && !f.hCame)) return { by: 'them', line: `${capF(them)} attacked ${nm}: they moved onto ${partner ? 'your partner\'s' : 'your'} troops there${want ? `. Likely why: ${want}` : ''}.` };
    if (f.defender === 'a' || (f.hCame && !f.aCame)) return { by: 'you', line: `${yours} attacked: ${partner ? 'they were sent' : 'you sent them'} onto ${nm}, where ${them} stood.` };
    if (f.hCame && f.aCame) return { by: 'both', line: `Both sides moved into ${nm} at the same time: ${partner ? 'your partner\'s' : 'your'} troops were in the aliens' path.` };
    return { by: 'both', line: `${yours} and ${them} met at ${nm}.` };
  }
  // ---------- what they are NOT (Andy, Dec 12, 2026: "also emphasize things they AREN'T") ----------
  // Only what the player's own Field Guide holds: values crossed out there (st.guide[c][s].fo; never an unconfirmed tip,
  // never a verified trait, never a guess). proven: the crossed-out values this battle itself contradicts (the same test
  // as the Field Guide's "why?", evidence()); notAfter: their crossed-out goals (motive), while the goal is unconfirmed.
  // Each item: { f, v, text }. max: how many to show (the rest: "+N more in the Field Guide").
  function notWhat(st, f, o) {
    o = o || {}; const c = f.c, s = f.s, e = ((st.guide || {})[c] || {})[s];
    if (!e || !e.fo || !E.isAlien(s)) return { proven: [], notAfter: [], more: 0, all: [] };
    const kn = E.knowledge(st, c, s), fields = (st.seats[s].fields || []).filter(x => x !== 'marks' && kn.ver[x] == null);
    const b = (st.plog || []).find(q => q.s === s && q.r === f.r && q.at === f.at && q.ctx && q.p);
    const proven = [];
    if (b) for (const fl of fields) {
      const F = R.FIELDS[fl]; if (!(F.kind === 'when' || F.kind === 'mode' || fl === 'strong' || fl === 'weak' || fl === 'team')) continue;
      const sh = shownOf(fl, b.p);
      for (const v of e.fo[fl] || []) { const pr = E.predict(fl, v, b.ctx); if (pr === undefined || pr === sh) continue; proven.push({ f: fl, v, text: `${F.name}: not "${valueName(fl, v)}"` }); }
    }
    const notAfter = kn.ver.motive == null && fields.includes('motive') ? (e.fo.motive || []).map(v => ({ f: 'motive', v, text: (R.GOAL_TYPES[v] || v).replace(/^./, ch => ch.toLowerCase()) })) : [];
    // for the screen: this battle's own clues first (the Field Guide's "why?" names this battle), grouped by trait
    const key = 'b:' + f.r + ':' + f.at, mine = q => { const ev = evidence(st, c, s, q.f, q.v); return ev && ev.key === key ? 0 : 1; };
    const order = [...new Set(proven.slice().sort((a, b) => mine(a) - mine(b)).map(q => q.f))];
    const max = o.max || 3, goals = o.noGoal ? [] : notAfter, groups = []; let n = 0;
    for (const fl of order.slice(0, goals.length ? 1 : 2)) { if (n >= max) break; const vs = proven.filter(q => q.f === fl).slice(0, Math.min(2, max - n)); n += vs.length; groups.push({ f: fl, items: vs, text: `${R.FIELDS[fl].name}: not ${vs.map(q => `"${valueName(fl, q.v)}"`).join(' or ')}` }); }
    const gShow = goals.slice(0, Math.max(0, max - n)); n += gShow.length;
    const all = proven.concat(goals);
    return { proven: groups.flatMap(g => g.items), groups, notAfter: gShow, more: all.length - n, all };
  }
  // the battle panel's numbers, straight from the battle's effect (the engine's own dice and results)
  function battleModel(st, f, o) {
    const side = (list, owner) => { const by = new Map(); let n = 0; const why = new Set(); for (const u of list || []) { const key = u.k + ':' + u.need + (u.vet ? 'v' : ''); if (!by.has(key)) by.set(key, { k: u.k, need: u.need, vet: !!u.vet, n: 0, hp: 0, str: 0 }); const g = by.get(key); g.n++; g.hp += u.hp; g.str += strengthOf(u.need, u.hp); n += strengthOf(u.need, u.hp); for (const w of u.why || []) why.add(`${w.n < 0 ? '+' : '−'}${Math.abs(w.n)} ${w.t.replace(' (a Field Guide clue)', ' 🔎')}`); } const groups = [...by.values()].map(g => Object.assign(g, { name: unitWord(st, f.c, owner, g.k, g.n) })); return { groups, str: n, why: [...why], count: (list || []).length }; };
    const you = side(f.hu, HUMAN), them = side(f.au, f.s), why = battleWhy(st, f, o);
    const volleys = (f.rounds || []).map(r => r.chase ? { chase: r.chase } : { first: r.first || null, you: (r.h || []).map(q => ({ d: q.d, need: q.need, hit: q.d >= q.need })), them: (r.a || []).map(q => ({ d: q.d, need: q.need, hit: q.d >= q.need })), youHits: r.hn || 0, themHits: r.an || 0, back: !!r.aBack });
    const desc = (sd) => sd.groups.map(g => `${g.n} ${g.name}`).join(' and ') || 'nobody';
    const end = f.win === 'h' ? (why.by === 'them' ? 'you held' : 'you won: they are wiped out') : f.win === 'a' ? (why.by === 'you' ? 'they held: your attack failed' : 'they won: your troops there are lost') : f.win === 'none' ? 'both sides were wiped out' : (f.hCame && !f.aCame ? 'nobody broke, so your troops fell back' : f.aCame ? 'nobody broke, so they fell back' : 'nobody broke');
    const vs = `Your ${desc(you)} (⚔${you.str}${you.why.length ? ', ' + you.why.join(', ') : ''}) vs ${desc(them)} (⚔${them.str}${them.why.length ? ', ' + them.why.join(', ') : ''})`, losses = `You lost ${f.hLoss}${f.captured ? ` (${f.captured} taken alive)` : ''}, they lost ${f.aLoss}.`;
    if (o && o.neutral) { const n3 = t => t.replace(/^Your /, 'The resistance\'s ').replace(/^You lost/, 'The resistance lost').replace(/\byour troops\b/g, 'the resistance\'s troops').replace(/\byour attack\b/g, 'the resistance attack').replace(/\byou\b/g, 'the resistance'); const r = { vs: n3(vs), losses: n3(losses), end: n3(end) }; return { you, them, why, volleys, end: r.end, line: `${r.vs}: ${r.end}. ${r.losses}`, vs: r.vs, losses: r.losses, hLoss: f.hLoss, aLoss: f.aLoss, win: f.win }; }
    const line = `${vs}: ${end}. ${losses}`;
    return { you, them, why, volleys, end, line, vs, losses, hLoss: f.hLoss, aLoss: f.aLoss, win: f.win };
  }
  // ---------- cards: what each does and when it plays ----------
  function cardsPlayed(st) {
    const out = [], cs = st.cards; if (!cs) return out;
    for (const g of cs.guer || []) {
      const def = R.GUERRILLA.find(x => x.id === g.id) || {}, where = g.c != null ? (g.at != null ? `${E.CITY(st, g.c).name}: ${E.CITY(st, g.c).spaces[g.at].name}` : E.CITY(st, g.c).name) : 'any city whose radio tower you hold';
      const units = ['g', 'h', 'f'].filter(k => g.u && g.u[k]).map(k => pl(g.u[k], R.UNIT.human[k].one, R.UNIT.human[k].name.toLowerCase())).join(', ');
      const when = g.kind === 'rally' ? 'You play it: place them now, in the Place troops step.' : g.kind === 'city' ? 'You play it: pick the spot now, in the Place troops step.' : g.kind === 'zone' || g.kind === 'roll' ? 'Plays itself when everyone has placed: they pop up there. If aliens are on that space, they ambush them at once.' : g.id === 'ambush' ? 'Plays itself: in your first battle this round you strike first.' : 'Plays itself at Spotting: the aliens must give up clues.';
      out.push({ who: 'you', c: g.c, at: g.at, name: g.kind === 'rally' && g.id === 'rally' ? 'Reinforcements' : g.name, effect: `${def.line || ''}${units ? ` (${units})` : ''}`.trim(), where, when, auto: !['rally', 'city'].includes(g.kind) });
    }
    for (const ev of cs.ev || []) if (ev) { const def = R.EVENTS.find(e => e.id === ev.id) || {}; out.push({ who: 'city', c: ev.c, at: ev.at, name: ev.name, effect: def.line || '', where: `${E.CITY(st, ev.c).name}${ev.at != null ? ': ' + E.CITY(st, ev.c).spaces[ev.at].name : ''}`, when: 'A city event: it plays itself this round.', auto: true, good: ev.good }); }
    for (const s in cs.land || {}) { const L = cs.land[s], c = st.seats[s].c, units = ['g', 'h', 'f'].filter(k => L.u[k]).map(k => pl(L.u[k], R.UNIT.alien[k].one, R.UNIT.alien[k].name.toLowerCase())).join(', '); out.push({ who: 'aliens', s: +s, c, name: `Aliens land: ${L.name}`, effect: `${units || 'nobody'} ${['g', 'h', 'f'].reduce((n, k) => n + (L.u[k] || 0), 0) === 1 ? 'lands' : 'land'} in secret at their big buildings or ground they hold.${L.disguise ? ' With a disguise: no marks this round.' : ''}`, where: E.CITY(st, c).name, when: 'The aliens\' card: it plays itself.', auto: true }); }
    return out;
  }
  // ---------- every card explains itself (Andy, Dec 12, 2026: "i see 8 cards there, but not sure what they do") ----------
  // For each card this round, in cardsPlayed's order (guerrilla cards, city events, landings), from the viewer's side:
  //   tag: "Your move: …" when the viewer plays it, else "Plays itself: nothing to do"; when: now / when everyone has
  //   placed / at the battles / end of the round; helps: whom it helps or hurts; yours: the viewer plays it.
  const WIDE_EVENTS = ['storm', 'blackout', 'curfew', 'calm'];
  function cardFacts(st, viewer) {
    const out = [], cs = st.cards; if (!cs) return out; const human = viewer === HUMAN;
    const uw = (u, side) => ['g', 'h', 'f'].filter(k => u && u[k]).map(k => pl(u[k], (side === 'h' ? R.UNIT.human : R.UNIT.alien)[k].one, (side === 'h' ? R.UNIT.human : R.UNIT.alien)[k].name.toLowerCase())).join(' and ');
    for (const g of cs.guer || []) {
      const mine = human && (g.kind === 'rally' || g.kind === 'city');
      const tag = mine ? (g.kind === 'rally' ? `Your move: place ${uw(g.u, 'h')}` : `Your move: pick the spot for ${uw(g.u, 'h')}`) : human ? 'Plays itself: nothing to do' : "The resistance's card: nothing for you to do";
      const when = mine ? 'Now: in the Place troops step.' : g.id === 'ambush' ? 'At the battles: their first battle this round.' : g.kind === 'zone' || g.kind === 'roll' ? 'When everyone has placed.' : g.id === 'intel' ? 'When everyone has placed.' : 'This round.';
      const helps = human ? (g.id === 'intel' ? 'Helps you: clues about the aliens there.' : g.id === 'ambush' ? 'Helps you: you strike first in your first battle.' : `Helps you: ${uw(g.u, 'h') || 'more troops'}${g.kind === 'zone' || g.kind === 'roll' ? ', and if aliens stand there they are ambushed at once' : ''}.`) : (g.id === 'intel' ? 'Hurts you: they learn about your race.' : g.id === 'ambush' ? 'Hurts you: the resistance strikes first in its first battle.' : `Helps the resistance: ${uw(g.u, 'h') || 'more troops'}${(g.kind === 'zone' || g.kind === 'roll') && g.c === (st.seats[viewer] || {}).c ? '; if your units stand there, they are ambushed at once' : ''}.`);
      out.push({ tag, when, helps, yours: mine, auto: !mine });
    }
    for (const ev of cs.ev || []) if (ev) {
      const wide = WIDE_EVENTS.includes(ev.id), mineCity = !human && (st.seats[viewer] || {}).c === ev.c;
      const when = wide ? 'Now: all this round.' : ev.id === 'crash' ? 'When everyone has placed; hold the space at the end of the round to strip it.' : 'When everyone has placed.';
      const who = ev.good === true ? (human ? 'Helps you.' : mineCity ? 'Helps the resistance in your city.' : 'Helps the resistance.') : ev.good === false ? (human ? 'Hurts you.' : mineCity ? 'Hurts the resistance in your city.' : 'Hurts the resistance.') : 'Either side: it depends who stands there.';
      const helps = ev.id === 'storm' ? 'Either side: nothing flies there, flyers and scouts on both sides stay put.' : ev.id === 'calm' ? 'Nobody: a quiet night.' : who;
      out.push({ tag: human ? 'Plays itself: nothing to do' : 'Plays itself: nothing for you to do', when, helps, yours: false, auto: true });
    }
    for (const s in cs.land || {}) {
      const L = cs.land[s], me = +s === viewer, n = ['g', 'h', 'f'].reduce((a, k) => a + (L.u[k] || 0), 0);
      out.push({ tag: me ? `Your move: land ${uw(L.u, 'a') || 'nobody'}` : human ? 'Plays itself: nothing to do' : "Another race's card: nothing for you to do",
        when: me ? 'Now: in the Place step, in secret.' : 'Now: they land in secret while everyone places.',
        helps: me ? `Helps you: ${n} more in your city.` : human ? `Hurts you: ${n} more aliens in ${R.atEnd(E.CITY(st, st.seats[s].c).name)}.` : `Helps another race: ${n} more in ${R.atEnd(E.CITY(st, st.seats[s].c).name)}.`, yours: me, auto: !me });
    }
    return out;
  }
  // what a played card changed on the board: the radio log's lines about it this round (empty: nothing yet)
  function cardChanged(st, c, at, name) {
    const sp = c != null && at != null ? E.CITY(st, c).spaces[at] : null;
    return (st.log || []).filter(l => l.r === st.round && (l.k === 'card' || l.k === 'event') && (l.c == null || l.c === c) && ((name && l.t.indexOf(name) === 0) || (sp && l.t.includes(sp.name)))).map(l => l.t).slice(-3);
  }
  // ---------- survivors ----------
  const SURVIVORS = { what: 'Search for survivors: people hide in rubble and gutted buildings. Your fighters or scout there look for them; whoever you find may be a witness, a clue for the Field Guide.', how: 'Tap your troops in the rubble, then 🔎 Search.', risk: 'They stay put this round (in rubble, fighters stay hidden). Once per place, and never with aliens on it.' };
  // ---------- the Field Guide: the evidence behind every crossed-out value, and what a trait unlocks ----------
  const CTX_WORDS = x => { const a = []; a.push(x.night ? 'at night' : 'by day'); a.push(x.attacking ? 'they were attacking' : 'they were defending'); if (x.na > x.nh) a.push('they outnumbered you'); else if (x.na < x.nh) a.push('you outnumbered them'); if (x.rubble) a.push('in rubble'); if (x.stronghold) a.push('at a stronghold'); if (x.hood) a.push('in a neighborhood'); if (x.own) a.push('on their own ground'); if (x.heavy) a.push('with a heavy unit'); if (x.flyer) a.push('with a flyer'); return a.join(', '); };
  function shownOf(f, p) { const F = R.FIELDS[f]; if (F.kind === 'when' || F.kind === 'mode') return p[f]; if (f === 'strong') return p.sv; if (f === 'weak') return p.wv; if (f === 'team') return p.tm; return undefined; }
  const PAST = { first: 'struck first', capture: 'took your fighters alive', fallBack: 'fell back after the first exchange', chase: 'fired on troops falling back', fierce: 'fought one better', shaken: 'fought one worse', walls: 'ignored your stronghold walls', lure: 'lured your attackers in', cover: 'were hard to hit', senses: 'saw through your cover', formation: 'shielded themselves', salvage: 'rebuilt a lost unit' };
  const BASE = { first: 'strike first', capture: 'take your fighters alive', fallBack: 'fall back', chase: 'fire on troops falling back', fierce: 'fight one better', shaken: 'fight one worse', walls: 'ignore your stronghold walls', lure: 'lure your attackers in', cover: 'turn out hard to hit', senses: 'see through your cover', formation: 'shield themselves', salvage: 'rebuild a lost unit' };
  const EFFECT_WORDS = {}; for (const k in PAST) EFFECT_WORDS[k] = { past: PAST[k], base: BASE[k] };
  // the fact about that battle that a condition turns on, in a few words
  function condFact(v, x, did) {
    if (v === 'never') return 'but they did it'; if (v === 'always') return 'but they didn\'t';
    const f = { attacking: x.attacking ? 'they were attacking' : 'they were defending', defending: x.attacking ? 'they were attacking' : 'they were defending', night: x.night ? 'it was night' : 'it was day', day: x.night ? 'it was night' : 'it was day',
      outnumbering: x.na > x.nh ? 'they outnumbered you' : x.na < x.nh ? 'you outnumbered them' : 'the numbers were even', outnumbered: x.na > x.nh ? 'they outnumbered you' : x.na < x.nh ? 'you outnumbered them' : 'the numbers were even',
      rubble: x.rubble ? 'it was in rubble' : 'it wasn\'t in rubble', stronghold: x.stronghold ? 'it was a stronghold' : 'it wasn\'t a stronghold', hood: x.hood ? 'it was a neighborhood' : 'it wasn\'t a neighborhood', ownGround: x.own ? 'it was their own ground' : 'it wasn\'t their own ground',
      withHeavy: x.heavy ? 'a heavy unit was with them' : 'no heavy unit was with them', withFlyer: x.flyer ? 'a flyer was with them' : 'no flyer was with them' }[v];
    return f || '';
  }
  // the evidence for one crossed-out value: { kind, r, key, head, why, text }. Values crossed out by the same clue share
  // its key and head (one battle, one round of their progress), so the Field Guide groups them.
  function evidence(st, c, s, f, v, o) {
    const single = !!(o && o.single);
    const seat = st.seats[s], sc = seat.c, here = c === sc ? '' : ` (in ${E.CITY(st, sc).name}, shared by radio)`, vn = `"${valueName(f, v)}"`;
    const one = (kind, r, text) => ({ kind, r, key: kind + ':' + r + ':' + text, head: text, why: '', text });
    const wit = (st.wit || []).find(w => w.s === s && w.f === f && w.v === v && (single || !w.muddled));
    if (wit) return one(wit.muddled ? 'tip' : 'witness', wit.r, `${wit.muddled ? 'Unconfirmed tip' : 'A witness'}: ${wit.name}, who ${(R.WITNESS.how || {})[wit.from] || 'got away'}, says it isn't ${vn} (round ${wit.r}${here})${wit.muddled ? '. They were muddled: maybe not.' : '.'}`);
    const fake = single && (st.fakes || []).find(q => q.s === s && q.f === f && q.v === v);
    if (fake) return one('tip', fake.r, `Unconfirmed tip: one sighting in round ${fake.r} says it isn't ${vn}. One look can be a trick.`);
    const F = R.FIELDS[f];
    if (F.kind === 'when' || F.kind === 'mode' || f === 'strong' || f === 'weak' || f === 'team') {
      for (const b of st.plog || []) { if (b.s !== s || !b.ctx || !b.p) continue; const sh = shownOf(f, b.p), pr = E.predict(f, v, b.ctx); if (pr === undefined || pr === sh) continue;
        const at = `At ${spName(st, sc, b.at)} (round ${b.r})`;
        let head, why = '';
        if (F.kind === 'when') { head = `${at} they ${sh ? PAST[F.effect] : 'did not ' + BASE[F.effect]}.`; why = condFact(v, b.ctx, sh); }
        else if (F.kind === 'mode') head = `${at}, at night, they ${sh ? PAST[sh] : 'fought as usual'}.`;
        else { head = `${at} their aim ${sh ? `changed by ${sh > 0 ? '+' : ''}${sh}` : 'did not change'} against the troops you had there.`; why = `it would have been ${pr > 0 ? '+' : ''}${pr}`; }
        if (single) return { kind: 'tip', r: b.r, key: 'bt:' + b.r + ':' + b.at, head: `Unconfirmed tip: ${head.charAt(0).toLowerCase() + head.slice(1)} They may have been in disguise, so this could be a trick.${here}`, why, text: `Unconfirmed tip: ${head} So maybe not ${vn}. They may have been in disguise.${here}` };
        return { kind: 'battle', r: b.r, key: 'b:' + b.r + ':' + b.at, head: head + here, why, text: `${head} So it isn't ${vn}${why ? ` (${why})` : ''}.${here}` }; }
    }
    if (f === 'team') { const cl = (st.cadjLog || []).find(q => q.s === s && E.comboAdj(v) !== q.adj); if (cl) { const head = `Their team attack in round ${cl.r} rolled ${cl.adj > 0 ? 'an extra die' : cl.adj < 0 ? 'one die fewer' : 'the usual dice'}.${here}`; return { kind: 'combo', r: cl.r, key: 'c:' + cl.r, head, why: '', text: `${head} So it isn't ${vn}.` }; } }
    if (f === 'motive') { const ph = seat.ph || []; for (let i = 1; i < ph.length; i++) { const a = ph[i - 1], b = ph[i], sg = Math.sign(b.d), mv = Math.sign((b.pv[v] || 0) - (a.pv[v] || 0)); if (mv !== sg) { const head = `In round ${b.r} their progress bar ${sg > 0 ? 'rose' : sg < 0 ? 'fell' : 'stayed still'}.${here}`, why = `that goal ${mv > 0 ? 'went up' : mv < 0 ? 'went down' : 'didn\'t move'}`; return { kind: 'meter', r: b.r, key: 'm:' + b.r, head, why, text: `${head} So it isn't ${vn} (${why}).` }; } } }
    if (f === 'reward') { for (const b of seat.bh || []) { if (b.r <= 1) continue; const fired = (b.fired || []).includes(v); if (fired !== !!b.b) { const head = `Round ${b.r}: they ${b.b ? 'gained a bonus' : 'gained no bonus'}.${here}`, why = fired ? 'that happened' : 'that didn\'t happen'; return { kind: 'bonus', r: b.r, key: 'w:' + b.r, head, why, text: `${head} So it isn't ${vn} (${why}).` }; } } }
    if (f === 'provoked') { for (const g of seat.rg || []) { if (g.r <= 1) continue; const n = (g.fired || {})[v] || 0; if (n !== g.n) { const head = `Round ${g.r}: they ${g.n ? 'got angry' : 'stayed calm'}.${here}`, why = n ? 'that happened' : 'that didn\'t happen'; return { kind: 'rage', r: g.r, key: 'g:' + g.r, head, why, text: `${head} So it isn't ${vn} (${why}).` }; } } }
    const st2 = (st.outs || []).find(q => q.s === s && q.f === f && q.v === v);
    if (st2) return one('study', st2.r, `Your people studied them up close in round ${st2.r} (a wreck, a captive or an intercepted signal): it isn't ${vn}${here}.`);
    return one('clue', null, `An earlier clue ruled it out${here}.`);
  }
  // "How to find out": the kinds of events that cross a trait's values out, from the engine's clue rules (battles: the
  // situations still open; the progress bar; bonuses; rage; witnesses; studied wrecks and captives; intercepted signals)
  function howToFind(st, c, s, f) {
    const F = R.FIELDS[f], e = ((st.guide || {})[c] || {})[s] || {}, left = F.values.filter(v => !((e.fo || {})[f] || []).includes(v));
    const wit = R.WITNESS && R.WITNESS.fields.includes(f) ? ' A rescued witness can also rule one out.' : '';
    const study = ' Also: aliens you destroy (a wreck to study), a scout next to them, a crashed ship or an intercepted signal each cross out a value.';
    if (F.kind === 'when') {
      const situ = { attacking: 'when they attack you', defending: 'when you attack them', night: 'at night', day: 'by day', outnumbering: 'when they outnumber you', outnumbered: 'when you outnumber them', rubble: 'in rubble', stronghold: 'at a stronghold', hood: 'in a neighborhood', ownGround: 'on their own ground', withHeavy: 'with a heavy unit along', withFlyer: 'with a flyer along' };
      const open = [...new Set(left.map(v => situ[v]).filter(Boolean))].slice(0, 4);
      return `Fight them in different situations: each battle crosses out the choices that would have shown something else.${open.length ? ` Still open: ${open.join(', ')}.` : ''}${wit}${study}`;
    }
    if (F.kind === 'mode') return `Only a battle after dark (even rounds) tells you: what they do then crosses out the rest.${wit}${study}`;
    if (F.kind === 'vs') return `Fight them with different troops (fighters, technicals, scouts), in rubble and at strongholds: whether they hit ${f === 'strong' ? 'better' : 'worse'} crosses choices out.${study}`;
    if (F.kind === 'team') return `Battles while their link is cut (every beacon destroyed) or right after a combined attack, and how many dice their team attacks roll.${wit}${study}`;
    if (F.kind === 'motive') return `Watch their progress bar each round: when it rises or falls, goals that didn't move the same way are crossed out. Undoing their work (retaking a stronghold, freeing people) moves it.${study}`;
    if (F.kind === 'reward') return `Watch for "gained a bonus" after each round: every round crosses out rewards that would (or wouldn't) have paid.${wit}${study}`;
    if (F.kind === 'provoke') return `Watch whether they get enraged: every round crosses out triggers that did (or didn't) happen.${wit}${study}`;
    return '';
  }
  // what a confirmed trait gives you, and whether it works now
  function payoff(st, c, s, f, v) {
    const k = E.knowledge(st, c, s), F = R.FIELDS[f], soon = k.unlocked ? 'Works now.' : `Works once ${R.KNOW.counters} traits are confirmed here (${k.count} so far).`;
    if (F.kind === 'when' || F.kind === 'mode') return { now: k.unlocked, text: `${F.counter} ${soon}` };
    if (f === 'strong') { const m = /^([a-z]+)\+(\d)$/.exec(v) || []; return { now: true, text: `They fight ${R.VS[m[1]] || 'those troops'} ${m[2] || 1} better: keep them out of their way. Your plan warns you. Works now.` }; }
    if (f === 'weak') { const m = /^([a-z]+)-(\d)$/.exec(v) || []; return { now: true, text: `They fight ${R.VS[m[1]] || 'those troops'} ${m[2] || 1} worse: send those at them. Your plan flags it. Works now.` }; }
    if (f === 'motive') return { now: true, text: `They want: ${R.GOAL_TYPES[v].toLowerCase()}. Their likely targets show on the map (${(R.GOAL_TARGETS[v] || []).map(x => R.KIND_NAME[x].toLowerCase()).join(', ')}): guard those. Works now.` };
    if (f === 'reward') return { now: true, text: `Don't feed them: ${R.REWARDS[v].line.toLowerCase()} Your plan warns you. Works now.` };
    if (f === 'provoked') return { now: true, text: v === 'never' ? 'Nothing enrages them: push as hard as you like.' : `Careful: ${R.PROVOKES[v].line.toLowerCase()} enrages them. Your plan warns you first. Works now.` };
    if (f === 'team') return { now: true, text: `${R.TEAMWORK[v].line}${['thrives', 'leans', 'leader'].includes(v) ? ' Cut its link (destroy its beacons): it is weaker alone.' : v === 'lone' ? ' Leave its link alone: it fights better cut off.' : ''} Works now.` };
    if (f === 'marks') return { now: true, text: 'You know them on sight.' };
    return { now: k.unlocked, text: `${F.counter || ''} ${soon}`.trim() };
  }
  const GUIDE_INTRO = 'A deduction sheet: each alien race has 10 secret traits, rolled fresh every war. Clues cross out what they can\'t be; confirm 5 with Share intel and your counter-moves start working (strike first when they would, keep your people from being taken, and more).';
  // a pick that the evidence argues against: an unconfirmed tip said "not this" (crossed-out values can't be picked)
  function pickWarning(st, c, s, f, v) { const e = (st.guide[c] || {})[s]; if (!e || v == null) return null; if (((e.fs || {})[f] || []).includes(v)) { const ev = evidence(st, c, s, f, v, { single: true }); return `Careful: ${ev.text.replace(/^Unconfirmed tip: /, 'a tip says it isn\'t this. ')}`; } return null; }

  const H = { capLeft, valueName, fieldLine, planWarnings, rulesHTML, advice, intents, whyNot, TOUR, ACH,
    strengthOf, needSeen, groupStrength, stackStrength, unitCard, unitsWords, attackPreview, moveWhy, reachInfo, threats, TIGHT_LINE, notWhat, EFFECT_WORDS, howToFind, cardFacts, cardChanged, battleWhy, battleModel, cardsPlayed, SURVIVORS, evidence, payoff, GUIDE_INTRO, pickWarning };
  root.LSHelp = H;
  if (typeof module !== 'undefined' && module.exports) module.exports = H;
})(typeof window !== 'undefined' ? window : globalThis);
