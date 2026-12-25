/* Chasing Jesse James, "Gang v Gang": the game explains itself (pure functions over one side's view, shared by the UI
 * and tests/gang-explain.js; nothing here changes the state). The posse's view never holds the gang's secret (JJG.strip);
 * the posse's advice reads only the public log and the lawmen's moves (the same reckoning the posse bots use).
 * - riderStatus / gangSummary: a status line for each gang rider (gang side) and what the posse knows;
 * - rideChecklist / robChecklist / backChecklist / freshChecklist / whyNotRide: why a band can't ride, rob or use a trick;
 * - rideOptions / lawOptions: the rides side by side; intents: the posse bots' likely next moves;
 * - advice: the 💡 line (the last-rounds warning first: riders still on the map at the end are caught);
 * - stopCard / pieceCard: hover and tap cards (jobs, crews, safehouses on the gang's side only, exits, riders);
 * - orderFlow / roundFlow / lawFlow / away: every ticket, bag, stash and escape ticket in words, with the numbers;
 * - trickTip / modeTip / trickNotes: what each button does, and the first-time notes; TOUR: both sides' guided steps. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const JJ = node ? require('./engine.js') : root.JJ, G = node ? require('./gang.js') : root.JJG;
  const STOP = JJ.STOP, ADJ = JJ.ADJ, H2 = JJ.H2, D = JJ.D, DW = JJ.DW;
  const WORD = { w: 'on foot', h: 'horse', s: 'stagecoach', t: 'train', b: 'back trail', r: 'riverboat' };
  const BY = { w: 'on foot', h: 'by horse', s: 'by stagecoach', t: 'by train', b: 'by a back trail', r: 'by riverboat' };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const nm = id => STOP[id].name; // places by name, never by number (Andy, Dec 18)
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const lawIdx = v => v.pieces.map((_, i) => i).filter(i => i > 0);
  const names = (v, who) => { const n = who.map(r => v.gang[r].short); return n.length <= 1 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; };
  const hasSecret = v => !!(v && v.secret);
  const oneIn = w => { const n = Math.max(1, Math.round(1 / Math.max(w, 1e-6))); return n <= 1 ? 'very likely' : `1 in ${n}`; };
  const JOBWORD = { bank: 'bank', coach: 'stagecoach', train: 'express train', store: 'store till', saloon: 'saloon', ranch: 'ranch payroll' };
  // money is dollars (Andy, Dec 20); "spare" is what a band would stash (each rider keeps a pocket)
  const $ = n => G.money(n), MON = G.MONEY;
  const spareOf = (sec, who) => who.reduce((a, r) => a + Math.max(0, sec.carry[r] - MON.pocket), 0);
  // (Dec 20, the getaway fund) the riders here the safehouse would sell a fare to now: the fund must reach its target
  // with this band's money, then fares go biggest stake first
  const gkV = (v, r) => (v.opts && v.opts.rivals ? (r < 3 ? 0 : 1) : 0);
  const fareNeed = (v, sec, who) => { if (!who.length || !who.some(r => !sec.dest[r])) return []; const k = gkV(v, who[0]), give = {}; who.forEach(r => { give[r] = Math.max(0, sec.carry[r] - MON.pocket); }); const sp = spareOf(sec, who); if (!G.fundOpen(v, sec, k, sp)) return []; return G.fareQueue(v, sec, k, G.fundOf(v, sec, k) + sp, give).filter(x => x.ok && who.includes(x.r)).map(x => x.r); };
  // the gang's getaway fund in words: "$700 of $1,200" or "open"
  const fundWord = (v, sec, k) => G.fundOpen(v, sec, k) ? `the getaway fund is full (${$(G.fundOf(v, sec, k))} left for fares)` : `getaway fund ${$(G.fundOf(v, sec, k))} of ${$(G.fundTarget(v, k))}`;
  const jobName = j => `the ${JOBWORD[j.kind]} at ${STOP[j.stop].name}`;
  // the luck of a job (Andy, Dec 13), in words: the gang's own robbery (with who got what) and the telegraph's version
  const LUCKWORD = { payroll: 'Payroll day!', clean: 'A clean job.', short: 'A thin haul.', empty: 'Empty!', shot: 'Shots fired!', trap: 'Officers sprang a trap!', off: 'Driven off!' };
  function robText(rob, v) {
    const crew = rob.crew, got = rob.got || crew.map(() => rob.share || 0), jail = rob.jailed || [];
    const each = crew.filter(r => !jail.includes(r)).map(r => `${v.gang[r].short} ${$(got[crew.indexOf(r)])}`).join(', ');
    const lw = LUCKWORD[rob.luck] || '';
    const bags = rob.full != null && rob.bags !== rob.full ? `${$(rob.bags)} of the ${$(rob.full)} posted` : $(rob.bags);
    const die = rob.roll ? ` 🎲 ${rob.roll}${rob.cops ? ` (${plural(rob.cops, 'hidden officer')} waiting: caught on ${JJ.caughtFrom(rob.cops)}–6; the trap is used up)` : rob.luck === 'off' ? ' (no officers there: the town marshal drove them off with nothing)' : ' (no officers there: nobody could catch them)'}.` : '';
    return `${lw ? lw + ' ' : ''}${names(v, crew)} robbed the ${JOBWORD[rob.kind]} at ${STOP[rob.stop].name}: ${bags}${each && rob.bags ? ` (${each})` : ''}.${die}${jail.length ? ` ${names(v, jail)} ${jail.length === 1 ? 'is' : 'are'} jailed there!` : ''}`;
  }
  function brkText(b, v) {
    if (b.ok) return `🔓 Jailbreak at ${STOP[b.at].name}! ${names(v, b.freed)} ${b.freed.length === 1 ? 'is' : 'are'} out and riding with you (recognized).`;
    return `🔒 The jailbreak at ${STOP[b.at].name} failed${b.caught && b.caught.length ? `: ${names(v, b.caught)} ${b.caught.length === 1 ? 'was' : 'were'} caught and locked up too` : ': the deputies drove you off'}.`;
  }
  // the posse's news (Andy, Dec 13): witnesses in towns, a newspaper that names the robbers, the riders being tracked
  const DIRW = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
  const AGO = a => (a <= 0 ? 'this round' : a === 1 ? 'last round' : `${a} rounds ago`);
  function witnessText(w, v) {
    const who = v.pieces[w.piece] ? v.pieces[w.piece].short : 'A lawman';
    if (!w.reports.length) return `${who} asked around ${STOP[w.at].name}: nobody saw riders lately`;
    return `👀 Witnesses at ${STOP[w.at].name} tell ${who}: ` + w.reports.map(x => `${x.n === 1 ? 'a rider' : x.n + ' riders'} rode out ${DIRW[x.dir]} ${AGO(x.ago)}`).join('; ');
  }
  // the Gazette's front page (Andy, Dec 20: "The newspaper should be a major feature and it should include the stories
  // (what was robbed, who was involved, where they went, estimates of how much was stolen, etc)"). Each item: a headline,
  // a short body, and the facts for the page's picture (icon, the robbers named, which way, the estimate).
  const r50 = n => Math.max(50, Math.round(n / 50) * 50);
  const estimate = b => (b ? `${$(r50(b * 0.8))} to ${$(r50(b * 1.25))}` : 'nothing');
  function gangWord(v, who) { if (!who || !who.length) return 'BANDITS HIT'; if (who.length === 1) return v.gang[who[0]].name.toUpperCase() + ' HITS'; const y = v.opts && v.opts.rivals && who[0] >= 3; return (who.includes(y ? 3 : 0) ? (y ? 'BOB YOUNGER' : 'JESSE JAMES') + ' AND GANG' : y ? 'THE YOUNGER GANG' : 'THE JAMES GANG') + ' HIT'; }
  function gazette(e, v) {
    const items = [];
    for (const x of e.robs) {
      const j = G.jobAt(v, x.stop), kind = j ? j.kind : 'bank', who = x.who || [];
      const story = (v.stories || []).find(q => q.slot === e.slot && q.at === x.stop), seen = e.rides.find(y => y.who != null && who.includes(y.who) && y.dir != null);
      const way = story ? `A witness says they rode out ${DIRW[story.dir]}.` : seen ? `They were seen riding in heading ${DIRW[seen.dir]}.` : 'Which way they went, nobody can say yet: their next ride leaves a hot trail.';
      const take = x.bags ? (x.full != null && x.bags > x.full ? 'It was payroll day.' : '') : x.luck === 'off' ? 'The town marshal drove them off with nothing.' : 'They rode off with nothing.';
      const caught = x.jailed ? ` ${x.jailed === 1 ? 'One of them was' : x.jailed + ' of them were'} caught on the spot.` : '';
      if (x.cops) items.push({ head: `OFFICERS SPRANG A TRAP AT ${(j ? jobName(j) : 'the job at ' + STOP[x.stop].name).replace(/^the /, 'THE ').toUpperCase()}`, body: trapBody(x), icon: '🚨' });
      items.push({ lead: true, icon: (G.JOBK[kind] || {}).icon || '💰', head: `${gangWord(v, who)} THE ${(JOBWORD[kind] || 'job').toUpperCase()} AT ${STOP[x.stop].name.toUpperCase()}`,
        who: who.slice(), at: x.stop, est: x.bags ? estimate(x.bags) : null, dir: story ? story.dir : seen ? seen.dir : null,
        body: `${who.length ? `Witnesses name ${names(v, who)}.` : `A crew of ${x.crew}.`} ${take}${caught} ${way}` });
    }
    for (const q of (v.stories || []).filter(q => q.slot === e.slot && !e.robs.some(x => x.stop === q.at))) items.push({ icon: '🗣', head: `RIDERS SEEN LEAVING ${STOP[q.at].name.toUpperCase()}`, at: q.at, dir: q.dir, body: `A witness told this paper ${q.n === 1 ? 'a rider' : q.n + ' riders'} rode out ${DIRW[q.dir]}.` });
    for (const t of jailNews(e, v)) items.push({ icon: '🔒', head: null, body: t.replace(/^[^ ]+ /, '').replace(/([^.!?])$/, '$1.') }); // (Dec 19) a sentence in the paper ends with a stop
    if (e.track && e.track.length) { const sh = e.track.filter(r => !e.robs.some(x => (x.who || []).includes(r))); if (sh.length) items.push({ icon: '👁', head: 'A RIDER RECOGNIZED', who: sh.slice(), body: `${names(v, sh)} ${sh.length === 1 ? 'was' : 'were'} recognized and ${sh.length === 1 ? 'is' : 'are'} being tracked.` }); }
    if (e.cold && e.cold.length) items.push({ icon: '🌫', head: 'THE TRAIL GOES COLD', body: `${names(v, e.cold)} changed clothes and horses: no longer tracked.` });
    return items;
  }
  // the paper's tally box: the chase so far, in round numbers
  function gazetteTally(v) {
    let robs = 0, money = 0; for (const e of v.log) for (const x of e.robs) { robs++; money += x.bags || 0; }
    const jailed = v.gang.filter(g => g.out === 'jailed').length, caught = v.gang.filter(g => g.out === 'caught').length;
    return { robs, est: money ? estimate(money) : '$0', jailed, caught, left: left(v) }; // the same count as the hint and the round box (L7: the paper said one fewer)
  }
  // a sprung trap in words (Andy, Dec 19): one robber an officer, never a whole crew of two; the officers are used up
  function trapBody(x, nm) { const c = x.jailed || 0; return `${plural(x.cops, 'hidden officer')} ${x.cops === 1 ? 'was' : 'were'} waiting. ${c ? `${nm && nm.caught ? nm.caught + (c === 1 ? ' was' : ' were') : c === 1 ? 'One robber was' : c + ' robbers were'} caught${x.crew - c > 0 ? `, and ${nm && nm.free ? nm.free : x.crew - c === 1 ? 'one' : x.crew - c} got away${x.bags ? ` with ${x.crew - c === 1 ? 'his' : 'their'} share` : ' empty-handed'}` : ''}.` : 'The robbers shot their way out.'} Those officers are used up: a trap springs only once.`; }
  const trapHead = (x, v) => { const j = G.jobAt(v, x.stop); return `Officers sprang a trap at ${j ? jobName(j) : STOP[x.stop].name}`; };
  function trackedLines(v) {
    const T = v.tracked || {}, out = [];
    for (const k of Object.keys(T)) { const r = +k; let last = null; for (let i = v.log.length - 1; i >= 0 && !last; i--) { const x = v.log[i].rides.find(y => y.who === r); if (x) last = { slot: v.log[i].slot, x }; }
      out.push({ r, name: v.gang[r].short, until: T[k].until, last, text: `🔎 ${v.gang[r].short}: ${last ? `${G.describeRide(Object.assign({}, last.x, { who: null }))} in round ${last.slot}` : 'just recognized'} · tracked until round ${T[k].until}` }); }
    return out;
  }
  function jailNews(e, v) {
    const out = [];
    for (const x of e.jailed || []) out.push(`🔒 ${v.gang[x.r].name} is locked up in the ${STOP[x.at].name} jail${x.jesse ? (/Jesse/.test(v.gang[x.r].name) ? '. The law has Jesse James at last!' : '. Jesse James is behind bars!') : ''}`);
    for (const b of e.brk || []) out.push(b.ok ? `🔓 Jailbreak at ${STOP[b.at].name}: ${names(v, b.freed)} broke out` : `🔒 A jailbreak at ${STOP[b.at].name} was beaten off${b.caught && b.caught.length ? `: ${names(v, b.caught)} locked up` : ''}`);
    for (const x of e.released || []) out.push(`🚪 ${v.gang[x.r].name} served the time and walked out of the ${STOP[x.at].name} jail`);
    return out;
  }

  function view(st, side) {
    const v = side === 'j' ? JJ.jview(JJ.clone(st)) : G.strip(st); // the gang never sees the posse's hidden officers
    if (v.phase !== 'over') { for (const p of v.players) delete p.persona; for (const g of v.gang) delete g.persona; }
    return v;
  }
  function lawReach(v) { const m = new Map(); for (const i of lawIdx(v)) { const add = s => { if (!m.has(s)) m.set(s, []); if (!m.get(s).includes(i)) m.get(s).push(i); }; add(v.pieces[i].pos); for (const L of JJ.lawLegs(v, i)) add(L.to); } return m; }
  function nearestLaw(v, s) { let best = null; for (const i of lawIdx(v)) { const d = D[v.pieces[i].pos][s]; if (!best || d < best.d) best = { i, d }; } return best; }
  const exitStops = dest => G.EXITS[dest].stops;
  const nearestExit = (from, dest) => exitStops(dest).map(x => ({ x, d: D[from][x] })).sort((a, b) => a.d - b.d)[0];
  const nearestSafe = (v, from) => G.openSafes(v, v.secret).map(x => ({ x, d: D[from][x] })).sort((a, b) => a.d - b.d)[0] || { x: null, d: 9 };
  // a lawman closed a safehouse down (Andy, Dec 14): the gang hears it on its own screen; the posse sees the news
  function closedText(e, v, side) { const who = v.pieces[e.by] ? v.pieces[e.by].name : 'A lawman'; return side === 'j' ? `${who} rode onto your safehouse at ${STOP[e.at].name} and closed it down: you can't stash there any more (loot already stashed is safe)` : `${who} found a gang safehouse at ${STOP[e.at].name} and closed it down: the gang can't stash loot or get escape tickets there any more`; }
  const left = v => G.roundsLeft(v);
  // the round a thing happened in, as the player counts rounds: the gangs ride, then the posse, and that is one round.
  // The rules keep the posse's part under the next number (first-player L7: Charlie, caught in the posse's part of round
  // 6, was "caught (round 7)" on his chip and in Reports, and "Round 6: what changed" listed it)
  const caughtRound = g => (g.rode != null ? Math.max(1, g.rode) : g.caughtSlot);
  const capRound = (v, c) => (c.how === 'prison' ? c.slot : caughtRound(v.gang[c.who[0]])), posseRound = s => Math.max(1, s - 1);
  // ---------- the way there, with what this band can ride (first-player L1, L3: "N moves away" counted trains and
  // horses the riders did not have, so no ride ever made it closer) ----------
  // A search over (stop, on horses, stagecoach and train tickets every rider has, back trails, recognized): a walk,
  // coach, train or boat leaves the horses; no coach, train or boat while recognized; ending a ride at a general store
  // buys new clothes; a turn that starts at stables can start on stolen horses. Lawmen move, so only the first ride
  // minds where they stand (o.first: the rides that are legal now). Returns { d, steps: [{ to, tk }] } or null.
  const bandState = (v, who, o) => { o = o || {}; const sec = v.secret, T = who.map(r => sec.tk[r]); return { at: o.at || sec.pos[who[0]], mt: o.mt != null ? o.mt : who.every(r => G.mtOf(sec, r)), s: Math.min(3, o.s != null ? o.s : Math.min(...T.map(t => t.s))), t: Math.min(3, o.t != null ? o.t : Math.min(...T.map(t => t.t))), b: Math.min(2, o.b != null ? o.b : Math.min(...T.map(t => t.b))), nc: o.nc != null ? o.nc : who.some(r => sec.nc[r]) }; };
  const WAYMEMO = new Map();
  function way(goals, st, first) {
    if (!goals || !goals.length) return null; const goal = new Set(goals);
    const key = first ? null : [st.at, +st.mt, st.s, st.t, st.b, +st.nc, goals.join(',')].join('|'); if (key && WAYMEMO.has(key)) return WAYMEMO.get(key);
    const enc = x => ((((x.at * 2 + (x.mt ? 1 : 0)) * 4 + x.s) * 4 + x.t) * 3 + x.b) * 2 + (x.nc ? 1 : 0), seen = new Map(), start = Object.assign({}, st), q = [start]; seen.set(enc(start), null);
    const done = x => { const steps = []; for (let y = x; seen.get(enc(y)); y = seen.get(enc(y)).from) steps.unshift({ to: y.at, tk: seen.get(enc(y)).tk }); return { d: steps.length, steps }; };
    let res = null;
    if (goal.has(start.at)) res = { d: 0, steps: [] };
    for (let i = 0; i < q.length && !res; i++) {
      const x = q[i], root = i === 0, mt = x.mt || !!STOP[x.at].stables, nx = []; // at stables the band can take horses before it rides (with `first`, only if it has)
      const go = (to, tk, m) => nx.push({ at: to, mt: m, s: x.s - (tk === 's' ? 1 : 0), t: x.t - (tk === 't' ? 1 : 0), b: x.b - (tk === 'b' ? 1 : 0), nc: x.nc && !STOP[to].store, tk });
      if (mt) for (const to of H2[x.at].keys()) go(to, 'h', true);
      for (const to of ADJ.h[x.at]) go(to, 'w', false);
      if (!x.nc) { if (x.s > 0) for (const to of ADJ.s[x.at]) go(to, 's', false); if (x.t > 0) for (const to of ADJ.t[x.at]) go(to, 't', false); for (const to of ADJ.r[x.at]) go(to, 'r', false); }
      if (x.b > 0) for (const to of JJ.BACK[x.at]) go(to, 'b', mt);
      for (const y of nx) { if (root && first && !first.some(L => L.to === y.at && L.tk === y.tk)) continue; const e = enc(y); if (seen.has(e)) continue; seen.set(e, { from: x, tk: y.tk }); if (goal.has(y.at)) { res = done(y); break; } q.push(y); }
    }
    if (key) { if (WAYMEMO.size > 4000) WAYMEMO.clear(); WAYMEMO.set(key, res); }
    return res;
  }
  // the band's fare or safehouse: where it is going, and the way there that starts with a ride it can take now
  function goalOf(v, who) { const sec = v.secret, r = who.find(x => sec.dest[x]); return r != null ? { exit: sec.dest[r], rider: r, stops: G.EXITS[sec.dest[r]].stops.slice(), name: G.EXITS[sec.dest[r]].name } : { exit: null, stops: G.openSafes(v, sec), name: 'your nearest safehouse' }; }
  function wayOut(v, who, legs) { const g = goalOf(v, who); if (!g.stops.length) return null; const w = way(g.stops, bandState(v, who), legs || G.groupLegs(v, v.secret, who)); return w ? Object.assign({ goal: g }, w) : { goal: g, d: null, steps: [] }; }
  const wayWords = w => w.steps.map((x, i) => `${i ? 'then ' : ''}${BY[x.tk]} to ${nm(x.to)}`).join(', ');

  // ---------- status lines ----------
  // Andy, Dec 14 (#20): for the riders about to ride, everything being seen costs them, and what the posse can see
  function wantedCard(v, who) {
    const sec = v.secret; if (!sec || !who || !who.length) return null; const rows = [], at = sec.pos[who[0]];
    const STORES = JJ.MAP.stops.filter(s => s.store).map(s => s.id), STABLES = JJ.MAP.stops.filter(s => s.stables).map(s => s.id);
    const near = list => { let b = null; for (const x of list) { if (x === at) continue; const d = JJ.DW[at][x]; if (!b || d < b.d) b = { id: x, d }; } return b; };
    const nc = who.filter(r => sec.nc[r]), nh = who.filter(r => sec.nh[r]), hot = who.filter(r => sec.hot[r] > 0), trk = who.filter(r => v.tracked && v.tracked[r]);
    if (nc.length) { const n = near(STORES); rows.push({ k: 'clothes', icon: '🧥', need: `New clothes for ${names(v, nc)}`, where: `nearest general store (${$(MON.clothes)}): ${STOP[n.id].name}, ${n.d ? plural(n.d, 'trail') + ' away' : 'right here'}`, until: 'until then: no train and no stagecoach for them' }); }
    if (nh.length) { const n = near(STABLES); rows.push({ k: 'horse', icon: '🐎', need: `A new horse for ${names(v, nh)}`, where: `nearest stables: ${STOP[n.id].name} (steal one, or buy one for ${$(MON.horse)}), ${n.d ? plural(n.d, 'trail') + ' away' : 'right here'}`, until: 'until then: their horse rides show the posse a direction' }); }
    if (hot.length) rows.push({ k: 'hot', icon: '🔥', need: `Hot trail: ${names(v, hot)}`, where: 'the next ride', until: 'shows the posse its direction (a back trail hides it)' });
    if (trk.length) rows.push({ k: 'track', icon: '🔎', need: `Tracked: ${names(v, trk)}`, where: `through round ${Math.max(...trk.map(r => v.tracked[r].until))}`, until: 'the posse sees their rides in the travel log by name. New clothes and a stolen horse shake it off' });
    if (!rows.length) return null;
    return { title: nc.length || nh.length ? '⚠ Recognized' : trk.length ? '🔎 Tracked' : '🔥 Hot trail', rows, sees: 'The posse sees one square a rider each round (how they rode, never where), shuffled, so they can\'t tell who rode with whom, plus directions and names as above. They aren\'t told when you change clothes or buy a horse; a stolen horse is reported by witnesses ("a horse was stolen near" a town).' };
  }
  function riderStatus(v, r) {
    const sec = v.secret, g = v.gang[r];
    if (sec && sec.masked && sec.masked.includes(r) && !g.out) return { text: 'a rival rider: only their own gang knows where they are', level: 'ok' };
    if (g.out === 'caught') return { text: `caught in round ${caughtRound(g)} at ${STOP[g.caughtAt].name}`, level: 'danger' };
    if (g.out === 'jailed' && g.jail) return { text: `🔒 in the ${STOP[g.jail.at].name} jail: let out in round ${g.jail.trial + 1} (if the chase lasts), or ride a band there to break ${g.short} out`, level: 'danger' };
    if (sec.jailed && sec.jailed[r]) return { text: '🔒 jailed this round (the posse hears at the end of the round)', level: 'danger' };
    if (sec.away[r]) return { text: `got away to ${G.EXITS[sec.dest[r]].name}${sec.carry[r] ? ` with ${$(sec.carry[r])}` : ''}`, level: 'ok' };
    const T = sec.tk[r], bits = [`${G.mtOf(sec, r) ? "🐎 horse" : "🚶 on foot"} · stage ${T.s} · train ${T.t} · back ${T.b} · double ${T.f}`];
    bits.push(`💰 ${$(sec.carry[r])}`);
    bits.push(sec.dest[r] ? `🎟 fare paid to ${G.EXITS[sec.dest[r]].name}` : `no fare out yet: ${fundWord(v, sec, gkV(v, r))} · stake ${$(G.stakeOf(sec, r))}`);
    const need = [sec.nc[r] ? 'new clothes' : null, sec.nh[r] ? 'a new horse' : null].filter(Boolean); if (G.mtOf && !G.mtOf(sec, r)) bits.push('🚶 on foot: steal or buy a horse at stables'); if (need.length) bits.push(`⚠ recognized: needs ${need.join(' and ')}`);
    const TR = v.tracked && v.tracked[r]; if (TR) bits.push(`🔎 tracked: the posse sees what you ride, by name, through round ${TR.until} (or until you have new clothes and a new horse)`);
    const reach = lawReach(v).get(sec.pos[r]); if (reach) bits.push(`⚠ ${reach.map(i => v.pieces[i].short).join(' and ')} can reach this stop`);
    return { text: bits.join(' · '), level: reach ? 'danger' : need.length ? 'warn' : 'ok' };
  }
  // what the posse knows about the gang
  function gangSummary(v) {
    const P = G.possible(v), caught = v.gang.filter(g => g.out === 'caught').length, last = [...v.captures].reverse().find(c => c.jesseAt);
    const bits = [`${plural(P.n, 'rider')} on the map`, `most likely on ${plural(P.likely.size, 'stop')} (${P.gang.size} possible)`];
    if (caught) bits.push(`${caught} caught`); if (v.awayN) bits.push(`${v.awayN} slipped away`);
    const jc = v.gang[0].out === 'caught';
    bits.push(jc ? 'Jesse caught' : last ? `Jesse was at ${STOP[last.jesseAt].name} in round ${capRound(v, last)}${P.jesse.size ? ` (could be on ${plural(P.jesse.size, 'stop')} now)` : ''}` : 'Jesse: nobody knows');
    if (v.opts.rivals) { const lb = [...v.captures].reverse().find(c => c.bobAt), bc = v.gang[3].out === 'caught'; bits.push(bc ? 'Bob Younger caught' : lb ? `Bob Younger was at ${STOP[lb.bobAt].name} in round ${capRound(v, lb)}` : 'Bob Younger: nobody knows'); } // (Dec 20) a caught Younger gives up Bob, not Jesse
    return { text: bits.join(' · '), n: P.n, stops: P.likely.size, possible: P.gang.size, jesse: P.jesse.size, jesseKnown: !!last && !jc, level: P.likely.size <= 6 ? 'warn' : 'ok' };
  }
  function lawStatus(v, i) {
    const p = v.pieces[i], T = p.tickets, bits = [`horse ${T.h} · stage ${T.s} · train ${T.t}`]; let level = 'ok';
    if (!T.h && !T.s && !T.t) { bits.push('⚠ no tickets: on foot only'); level = 'warn'; }
    if (v.phase === 'play') { const P = G.possible(G.strip(v)); let close = 0; for (const [x] of P.likely) if (D[p.pos][x] <= 1) close++; bits.push(`${close} of the ${plural(P.likely.size, 'likeliest stop')} within one ride`); }
    return { text: bits.join(' · '), level };
  }

  // ---------- checklists ----------
  function done(items) { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; }
  const mk = items => (key, ok, text) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : '✗ ') + text });
  function gate(v, who, add) {
    if (v.phase !== 'play') { add('phase', false, v.phase === 'over' ? 'the chase is over' : 'the chase has not started'); return false; }
    if (v.turn !== 0) { add('turn', false, `it is ${v.pieces[v.turn].short}'s move`); return false; }
    if (!hasSecret(v)) { add('secret', false, 'only the gang\'s side knows where they are'); return false; }
    if (!who || !who.length) { add('who', false, 'pick at least one rider'); return false; }
    const moved = who.filter(r => v.secret.moved[r]); if (moved.length) { add('moved', false, `${names(v, moved)} already rode this round`); return false; }
    return true;
  }
  // one ride for a band: a = { to, tk, mode }
  function rideChecklist(v, who, a) {
    const items = [], add = mk(items); if (!gate(v, who, add)) return done(items);
    const sec = v.secret, to = a.to, tk = a.tk, mode = tk === 'b' ? a.mode : tk, from = sec.pos[who[0]];
    if (!STOP[to]) { add('stop', false, 'pick a stop on the map'); return done(items); }
    if (tk === 'w' || tk === 'r') add('ticket', true, tk === 'w' ? 'on foot is free' : 'the riverboat is free');
    else if (tk === 'h') { const foot = who.filter(r => !(a.horse || G.mtOf(sec, r))); add('horse', !foot.length, foot.length ? `${names(v, foot)} ${foot.length === 1 ? 'is' : 'are'} on foot: steal or buy a horse at stables first` : 'everyone has a horse'); }
    else { const short = who.filter(r => (tk === 'b' ? sec.tk[r].b : sec.tk[r][tk]) <= 0); add('ticket', !short.length, short.length ? `${names(v, short)} ${short.length === 1 ? 'has' : 'have'} no ${WORD[tk]} ${tk === 'b' ? 'left' : 'tickets'}` : `everyone has a ${WORD[tk]}${tk === 'b' ? '' : ' ticket'}`); }
    const link = tk === 'b' ? JJ.BACK[from].includes(to) : { w: ADJ.h[from].includes(to), h: H2[from].has(to), s: ADJ.s[from].includes(to), t: ADJ.t[from].includes(to), r: ADJ.r[from].includes(to) }[mode];
    const occ = v.pieces.slice(1).map((p, k) => ({ pos: p.pos, k: k + 1 })), F = nm(from), T2 = nm(to);
    if (to === from) add('link', false, `already at ${T2}`);
    else if (!link) add('link', false, tk === 'b' ? `${T2} is not one of the 3 towns nearest ${F} (${JJ.BACK[from].map(nm).join(', ')})` : mode === 'h' ? `${T2} is not within two trails (${plural(DW[from][to], 'trail')} away)` : mode === 'w' ? `no trail from ${F} to ${T2}` : `no ${mode === 's' ? 'stage road' : mode === 't' ? 'rail line' : 'riverboat leg'} from ${F} to ${T2}`);
    else if (mode === 'h' && !H2[from].get(to).some(x => x === 0 || !occ.some(o => o.pos === x))) add('link', false, `the trail to ${T2} passes a lawman`);
    else add('link', true, `a way from ${F} to ${T2}`);
    const there = occ.find(o => o.pos === to); if (there && to !== from) add('free', false, `${v.pieces[there.k].short} is at ${T2}: you can't ride onto a lawman`);
    if ((mode === 's' || mode === 't' || mode === 'r') && tk !== 'b') { const rec = who.filter(r => sec.nc[r]); add('clothes', !rec.length, rec.length ? `${names(v, rec)} ${rec.length === 1 ? 'is' : 'are'} recognized: no train or stagecoach until new clothes at a general store` : 'nobody knows your clothes'); }
    return done(items);
  }
  function backChecklist(v, who) { const items = [], add = mk(items); if (!gate(v, who, add)) return done(items); const none = who.filter(r => v.secret.tk[r].b <= 0); add('left', !none.length, none.length ? `${names(v, none)} ${none.length === 1 ? 'has' : 'have'} no back trails left` : 'every rider has a back trail'); return done(items); }
  function freshChecklist(v, who, firstDone) { const items = [], add = mk(items); if (!gate(v, who, add)) return done(items); const none = who.filter(r => v.secret.tk[r].f <= 0); add('left', !none.length, none.length ? `${names(v, none)} ${none.length === 1 ? 'has' : 'have'} no double rides left` : 'every rider has a double ride'); if (firstDone) add('first', false, 'turn it on before your first ride'); return done(items); }
  function robChecklist(v, who, to) {
    const items = [], add = mk(items); if (!gate(v, who, add)) return done(items);
    const j = G.jobAt(v, to); add('job', !!j, j ? `${jobName(j)}: about ${$(j.bags)} (luck decides)` : `no job at ${STOP[to].name}`); if (!j) return done(items);
    add('open', G.jobOpen(v, to), j.robbed ? `robbed already, in round ${j.robbed} (once per job)` : G.jobOpen(v, to) ? 'not robbed yet' : 'robbed this round already');
    add('crew', who.length >= j.crew, who.length >= j.crew ? `crew of ${j.crew}: you ride ${who.length}` : `needs a crew of ${j.crew}: only ${plural(who.length, 'rider')} riding (bring the band together first)`);
    return done(items);
  }
  function whyNotRide(v, who, to, back) {
    const kinds = back ? [['b', 'w'], ['b', 'h'], ['b', 's'], ['b', 't'], ['b', 'r']] : [['w'], ['h'], ['s'], ['t']];
    let best = null; for (const [tk, mode] of kinds) { const c = rideChecklist(v, who, { to, tk, mode: mode || tk }); const sc = c.missing.length + (c.missing.includes('link') ? 10 : 0); if (!best || sc < best.sc) best = { c, sc }; }
    const from = hasSecret(v) && who.length ? v.secret.pos[who[0]] : null;
    if (best.c.missing.includes('link') && from && from !== to) return { title: `To ${nm(to)}`, c: done([{ key: 'link', ok: false, text: `✗ not one ride from ${nm(from)}: ${plural(D[from][to], 'move')} away` }]) };
    return { title: `To ${nm(to)}`, c: best.c };
  }

  // ---------- the rides side by side ----------
  function rideOptions(v, who, o) {
    o = o || {}; if (!hasSecret(v) || v.phase !== 'play' || v.turn !== 0 || !who.length) return [];
    const sec = v.secret, reach = lawReach(v), out = new Map(), from = o.from || sec.pos[who[0]];
    // o.legs: the rides the dock lights now (the second ride of fresh horses starts where the first ends)
    const legs = (o.legs || G.groupLegs(v, sec, who)).filter(L => o.any || (o.back ? L.tk === 'b' : L.tk !== 'b')); // o.any: the second ride of a double ride, back trails and all
    const carry = o.buy ? who.reduce((a, r) => a + Math.max(0, sec.carry[r] - (G.needsHorse(sec, r) ? MON.horse : 0) - MON.pocket), 0) : spareOf(sec, who), dests = [...new Set(who.map(r => sec.dest[r]).filter(Boolean))]; // o.buy: horses being bought before this ride (L11: the list said "stash $1,175" over a card that said $875)
    for (const L of legs) {
      const rank = 'whstbr'.indexOf(L.tk === 'b' ? 'b' : L.mode), prev = out.get(L.to); if (prev && prev.rank <= rank) continue;
      const danger = (reach.get(L.to) || []), near = nearestLaw(v, L.to), tags = []; let score = Math.min(near ? near.d : 9, 5) * 4 - danger.length * 30;
      tags.push(danger.length ? `⚠ ${danger.map(i => v.pieces[i].short).join(' and ')} can reach it` : `safe: ${plural(near ? near.d : 9, 'move')} from ${near ? v.pieces[near.i].short : 'the posse'}`);
      const j = G.jobAt(v, L.to);
      if (j && G.jobOpen(v, L.to)) { if (who.length >= j.crew) { tags.push(`💰 ${JOBWORD[j.kind]} +${$(j.bags)} (crew ${j.crew})`); score += danger.length ? 2 : 8 + j.bags / 100; } else tags.push(`${JOBWORD[j.kind]}: needs a crew of ${j.crew}`); }
      if (G.safeOpen(v, sec, L.to)) { const fn = fareNeed(v, sec, who); tags.push(carry || fn.length ? `🏚 safehouse:${fn.length ? ` fares out for ${names(v, fn)}` : ''}${carry ? ` stash ${$(carry)}` : ''}` : '🏚 safehouse'); if (carry >= 100 || fn.length) score += 25; }
      const ex = G.EXIT_OF[L.to]; if (ex && dests.includes(ex)) { tags.push(`🏁 ${G.EXITS[ex].name}: ride out!`); score += danger.length ? 30 : 200; }
      if (who.some(r => sec.nc[r]) && STOP[L.to].store) { tags.push('🧥 new clothes'); score += 4; }
      if (who.some(r => sec.nh[r] || !G.mtOf(sec, r)) && STOP[L.to].stables) { tags.push('🐎 stables'); score += 3; }
      if (carry && !G.safeOpen(v, sec, L.to)) { const s0 = nearestSafe(v, from).d, s1 = nearestSafe(v, L.to).d; score += (s0 - s1) * 3; }
      if (L.tk !== 'w' && L.tk !== 'b') score -= 1; if (L.tk === 'b') score -= 1;
      out.set(L.to, { to: L.to, tk: L.tk, mode: L.mode, via: L.via, rank, kind: danger.length ? 'risk' : 'safe', score, danger: danger.length, job: j && G.jobOpen(v, L.to) && who.length >= j.crew, text: `${nm(L.to)} ${BY[L.tk === 'b' ? 'b' : L.mode]}: ${tags.join(' · ')}` });
    }
    const list = [...out.values()].sort((a, b) => b.score - a.score || a.to - b.to);
    // the ride that starts the band's way out (a fare is paid) is marked and comes first
    if (dests.length && !o.back && !o.any && !list.some(x => G.EXIT_OF[x.to] && dests.includes(G.EXIT_OF[x.to]))) { const w = wayOut(v, who, legs.filter(L => L.tk !== 'b')); const x = w && w.steps.length ? list.find(q => q.to === w.steps[0].to) : null;
      if (x) { x.way = true; x.text += ` · 🏁 the way out: ${plural(w.d, 'move')} to ${w.goal.name}`; list.splice(list.indexOf(x), 1); list.unshift(x); } }
    // (first-player L16) a band with nothing to stash and no fare is looking for work: a ride that is not a job itself
    // says which job it brings nearer, counted with what the band rides after it. Words only: the order is as it was
    if (!carry && !dests.length && !o.back) { const lawOn = new Set(lawIdx(v).map(i => v.pieces[i].pos)), bs = bandState(v, who), jobs = v.jobs.filter(j => G.jobOpen(v, j.stop) && j.crew <= who.length && !lawOn.has(j.stop) && j.stop !== from && D[from][j.stop] <= 6), lg0 = legs.filter(L => L.tk !== 'b');
      if (jobs.length) for (const x of list) { if (x.job) continue; let best = null; const st1 = Object.assign({}, bs, { at: x.to, mt: x.tk === 'h' || x.tk === 'b' ? bs.mt : false, b: x.tk === 'b' ? Math.max(0, bs.b - 1) : bs.b });
        for (const j of jobs) { const w0 = way([j.stop], bs, lg0), w1 = way([j.stop], st1); if (w0 && w1 && w1.d < w0.d && (!best || w1.d < best.d)) best = { j, d: w1.d }; }
        if (best) { x.near = best.j.stop; x.text += ` · → ${jobName(best.j)}, ${best.d === 0 ? 'there' : plural(best.d, 'move') + ' more'}`; } } }
    return list;
  }
  function lawOptions(v, pi) {
    const P = G.possible(G.strip(v)), me = v.pieces[pi], out = new Map();
    for (const L of JJ.lawLegs(v, pi)) {
      const prev = out.get(L.to), rank = 'whst'.indexOf(L.tk); if (prev && prev.rank <= rank) continue;
      const here = P.gang.get(L.to) || 0, jh = P.jesse.get(L.to) || 0; let near = 0; for (const [x] of P.likely) if (D[L.to][x] <= 1) near++;
      const j = G.jobAt(v, L.to), left2 = L.tk === 'w' ? 'free' : `${WORD[L.tk]} ticket (${me.tickets[L.tk] - 1} left)`;
      const real = here >= 0.15 || jh >= 0.1, kind = real ? 'catch' : near ? 'cover' : 'far';
      const score = here * 100 + jh * 160 + near * 0.6 + (j && !j.robbed ? 1 : 0) - (L.tk === 't' ? 1.2 : L.tk === 's' ? 0.8 : L.tk === 'h' ? 0.4 : 0);
      const what = jh >= 0.05 ? 'Jesse could be here' : here >= 0.15 ? 'a rider could be here, one of our best guesses' : `${near} of the ${plural(P.likely.size, 'likeliest stop')} within one ride`;
      out.set(L.to, { to: L.to, tk: L.tk, via: L.via, rank, kind, score, here, near, text: `${nm(L.to)} ${BY[L.tk]}: ${what}${j && !j.robbed ? ` · guards ${jobName(j)}` : ''} · ${left2}` });
    }
    return [...out.values()].sort((a, b) => b.score - a.score || a.to - b.to);
  }
  function intents(v, side) {
    if (!v || v.phase !== 'play') return [];
    const pub = G.strip(v), out = [];
    for (const i of lawIdx(pub)) {
      const pl = pub.players.find(p => p.pieces.includes(i)); if (!(pl && pl.bot)) continue;
      const a = G.lawBot(pub, i);
      if (!a || a.t === 'stay') { out.push({ pi: i, from: pub.pieces[i].pos, to: null, tk: null, text: 'stays put (nowhere to ride)' }); continue; }
      const P = G.possible(pub), why = (P.gang.get(a.to) || 0) > 0.05 ? (side === 'j' ? ': the posse thinks one of you could be there' : ': a rider could be there') : '';
      out.push({ pi: i, from: pub.pieces[i].pos, to: a.to, tk: a.tk, via: a.via, text: `${a.tk === 'w' ? 'walks' : 'rides ' + BY[a.tk]} to ${nm(a.to)}${why}` });
    }
    return out;
  }

  // ---------- what to do next ----------
  // the last rounds: anyone still on the map at the end is caught (Andy, Dec 12, 13:34)
  function deadline(v) {
    const L = left(v); if (v.phase !== 'play' || L > 4) return null;
    return L <= 1 ? 'Last round! Riders still on the map at the end of it will be caught' : `${plural(L, 'round')} left: riders still on the map at the end will be caught`;
  }
  function advice(v, side, opts) {
    opts = opts || {}; const out = [], add = (pri, k, text, o) => out.push(Object.assign({ pri, k, text }, o || {}));
    if (!v || v.phase !== 'play') return out;
    if (side === 'j') gangAdvice(v, add, opts); else posseAdvice(v, add, opts);
    return out.sort((a, b) => b.pri - a.pri);
  }
  // a double ride that ends out of every lawman's reach exists (the same second step the dock offers: ui.js gangLegsNow)
  function dblSafe(v, who) {
    const sec = v.secret, reach = lawReach(v);
    for (const L1 of G.groupLegs(v, sec, who)) { if (L1.tk === 'b') continue;
      const paid = L1.tk === 's' || L1.tk === 't', Ts = who.map(r => Object.assign({}, sec.tk[r], { [L1.tk]: sec.tk[r][L1.tk] - (paid ? 1 : 0), f: sec.tk[r].f - 1 })), ncs = who.map(r => sec.nc[r] && !STOP[L1.to].store), mts = who.map(r => G.mtOf(sec, r) && L1.tk === 'h');
      const L2 = G.groupLegs(v, sec, who, L1.to, Ts, ncs, mts, L1.tk).find(L => L.tk !== 'b' && !reach.get(L.to)); if (L2) return { a: L1, b: L2 }; } // the pair, so the hint can name both legs (L20)
    return false;
  }
  // every open ride is blocked (a lawman on each stop the band could ride to) and only back trails are left; `horse`:
  // the band takes horses at these stables this turn (ui.js gangLegsNow)
  function onlyBack(v, who, horse) {
    if (!hasSecret(v) || v.phase !== 'play' || v.turn !== 0 || !who || !who.length) return false;
    const legs = G.groupLegs(v, v.secret, who, null, null, null, who.map(r => (horse ? true : G.mtOf(v.secret, r))));
    return legs.length > 0 && legs.every(L => L.tk === 'b');
  }
  function gangAdvice(v, add, opts) {
    if (!hasSecret(v)) return;
    const sec = v.secret, mine = opts.riders || [0, 1, 2, 3, 4, 5], L = left(v), dl = deadline(v);
    const free = G.freeRiders(v, sec).filter(r => mine.includes(r));
    if (v.turn !== 0) { const r = free.find(x => lawReach(v).get(sec.pos[x])); add(50, 'wait', r != null ? `The posse is riding. ⚠ a lawman can reach ${v.gang[r].short} at ${nm(sec.pos[r])}` : `The posse is riding. ${dl || `${plural(free.length, 'rider')} of yours on the map`}`, { to: r != null ? sec.pos[r] : null }); return; }
    const who = (opts.who && opts.who.length ? opts.who : null) || (() => { const r0 = free.find(r => !sec.moved[r]); return r0 == null ? [] : free.filter(r => !sec.moved[r] && sec.pos[r] === sec.pos[r0]); })();
    if (!who.length) return;
    const list = rideOptions(v, who, {}), safe = list.filter(o => !o.danger), best = safe[0] || list[0], ride = o => `${BY[o.tk === 'b' ? 'b' : o.mode]} to ${nm(o.to)}`;
    const nmw = names(v, who), dests = [...new Set(who.map(r => sec.dest[r]).filter(Boolean))], carry = spareOf(sec, who);
    const exitNow = list.find(o => G.EXIT_OF[o.to] && dests.includes(G.EXIT_OF[o.to]));
    if (exitNow) add(100, 'escape', `Ride ${ride(exitNow)}: the track to ${G.EXITS[G.EXIT_OF[exitNow.to]].name}. ${nmw} get${who.length === 1 ? 's' : ''} away!`, { to: exitNow.to });
    // a band with a fare: the hint always names the way to its exit, ride by ride, with what the band can ride now
    // (first-player L1: with 4 rounds left the hint turned into the deadline line and no route was named)
    const wo = dests.length && !exitNow ? wayOut(v, who) : null;
    const woText = wo ? (wo.d == null ? `No ride of ${nmw} leads to an exit for ${wo.goal.name} with what they have now (${who.every(r => G.mtOf(sec, r)) ? 'no' : 'on foot, no'} tickets that help)` : `${nmw}'s way out to ${wo.goal.name}: ${wayWords(wo)}, the exit. ${plural(wo.d, 'move')}, ${plural(L, 'round')} left${wo.d > L ? ': too far to make it in time, so stash what they carry if a safehouse is nearer' : ''}`) : '';
    if (dl) {
      const noT = free.filter(r => !sec.dest[r]);
      add(97, 'deadline', `${dl}.${wo ? ` ${woText}.` : ''}${noT.length ? ` ${names(v, noT)} still ${noT.length === 1 ? 'needs' : 'need'} a fare out (${fundWord(v, sec, gkV(v, noT[0]))})` : ''}`, { to: wo && wo.steps.length ? wo.steps[0].to : null });
    }
    if (wo) { if (wo.d == null || L <= wo.d + 3) add(93, 'exit', woText, { to: wo.steps.length ? wo.steps[0].to : null }); else add(70, 'exit', `${woText}. Rob more first, or ride out safe`, { to: wo.steps[0].to }); }
    const fn = fareNeed(v, sec, who);
    if (carry >= 150 || fn.length) { const sh = list.find(o => G.safeOpen(v, sec, o.to)); const n = nearestSafe(v, sec.pos[who[0]]); const tw = !sh && n.x != null ? (safe.length ? safe : list).filter(o => D[o.to][n.x] < n.d).sort((a, b) => D[a.to][n.x] - D[b.to][n.x] || a.danger - b.danger)[0] : null; add(90, 'stash', sh ? `Ride ${ride(sh)}: your safehouse.${fn.length ? ` Fares out for ${names(v, fn)} (${$(MON.fare)} each, from the fund).` : ''}${carry ? ` Stash ${$(carry)}.` : ''}` : n.x == null ? `The law has closed every safehouse: ${nmw} can only carry ${$(carry)} out through an exit with a fare paid` : `${nmw} carr${who.length === 1 ? 'ies' : 'y'} ${$(carry + who.length * MON.pocket)}${fn.length ? ' (enough to fill the fund: fares out!)' : ''}: the nearest safehouse is ${nm(n.x)}, ${plural(n.d, 'move')} away${tw ? `: ride ${ride(tw)} to get closer` : ''}`, { to: sh ? sh.to : tw ? tw.to : n.x }); }
    if (!safe.length && list.length) { const fc = freshChecklist(v, who, false), ds = fc.ok && dblSafe(v, who); fc.ok = !!ds; add(92, 'risk', fc.ok ? `Every ride lands within a lawman's reach: use a Double ride: ${BY[ds.a.tk === 'b' ? 'b' : ds.a.mode || ds.a.tk]} to ${nm(ds.a.to)}, then ${BY[ds.b.mode || ds.b.tk]} to ${nm(ds.b.to)} ends out of reach (tap here to turn it on)` : `Every ride lands within a lawman's reach. ${ride(best).replace(/^./, c => c.toUpperCase())} keeps you furthest away`, fc.ok ? { target: '#freshBtn' } : { to: best.to }); }
    else if (!list.length && onlyBack(v, who)) { const bk = rideOptions(v, who, { back: true }), b0 = bk.filter(o => !o.danger)[0] || bk[0]; add(94, 'onlyback', `Lawmen block every open trail from ${nm(sec.pos[who[0]])}. Tap Back trail: ${nmw} can still slip away by a secret trail${b0 ? `, to ${nm(b0.to)}` : ''}`, { target: '#backBtn' }); }
    else if (lawReach(v).get(sec.pos[who[0]])) add(91, 'danger', `⚠ A lawman can reach ${nmw} next move. Ride away: ${plural(safe.length, 'ride')} ${safe.length === 1 ? 'is' : 'are'} safe`, { to: best && best.to });
    const job = safe.find(o => o.job);
    if (job && carry < 150) { const j = G.jobAt(v, job.to); add(84, 'rob', `Rob ${jobName(j)}: about ${$(j.bags)} for a crew of ${j.crew}, and no lawman can reach it next move`, { to: job.to }); }
    if (!carry && !job && !dests.length) {
      // (first-player L8, L16) the nearest job no lawman stands on, counted with what the band rides, and the first ride
      // of the way there (it named a bank with a deputy on it, by a count that took trains the band did not have)
      const lawOn = new Set(lawIdx(v).map(i => v.pieces[i].pos)), bs = bandState(v, who), lg = G.groupLegs(v, sec, who);
      const open = v.jobs.filter(j => G.jobOpen(v, j.stop) && j.crew <= who.length && !lawOn.has(j.stop) && j.stop !== sec.pos[who[0]] && D[sec.pos[who[0]]][j.stop] <= 6).map(j => ({ j, w: way([j.stop], bs, lg) })).filter(x => x.w && x.w.d > 0).sort((a, b) => a.w.d - b.w.d || b.j.bags - a.j.bags)[0]; // you rob a job by riding in: never the stop you're on
      if (open) add(76, 'job', `Nearest job for ${nmw}: ${jobName(open.j)} (crew of ${open.j.crew}, about ${$(open.j.bags)}), ${plural(open.w.d, 'move')}: ${wayWords(open.w)}`, { to: open.w.steps[0].to });
      else { const big = v.jobs.filter(j => G.jobOpen(v, j.stop)).sort((a, b) => a.crew - b.crew)[0]; if (big) add(74, 'crew', `${nmw}: every open job needs a bigger crew (${big.crew}). Meet up with another band first`, {}); }
    }
    if (who.some(r => sec.nc[r])) { const o = safe.find(x => STOP[x.to].store); if (o) add(72, 'clothes', `New clothes at ${nm(o.to)}, one safe ride: until then no train or stagecoach`, { to: o.to }); }
    if (best) { const near = nearestLaw(v, best.to); add(60, 'ride', `Ride ${ride(best)}: ${best.danger ? 'the furthest you can get' : `${plural(near.d, 'move')} from the nearest lawman, ${v.pieces[near.i].short}`}`, { to: best.to }); }
  }
  function posseAdvice(v, add, opts) {
    const pub = G.strip(v), P = G.possible(pub), mine = opts.mine || [], pi = v.turn, L = left(v), last = v.log[v.log.length - 1];
    const lastTxt = last ? `The gang rode ${last.rides.length} ride${last.rides.length === 1 ? '' : 's'} last round` : 'The gang hasn\'t ridden yet';
    if (pi === 0 || !mine.includes(pi)) { add(50, 'wait', pi === 0 ? `The gang is riding. Most likely on ${plural(P.likely.size, 'stop')}` : `${v.pieces[pi].short} is riding`, {}); return; }
    const list = lawOptions(v, pi), best = list[0], me = v.pieces[pi]; if (!best) return;
    const jl = [...v.captures].reverse().find(c => c.jesseAt);
    if ((P.jesse.get(best.to) || 0) >= 0.05) add(100, 'jesse', `Jesse could be on ${nm(best.to)}. Ride ${BY[best.tk]} there`, { to: best.to });
    else if (best.here >= 0.2) add(95, 'catch', `${lastTxt}. Ride ${BY[best.tk]} to ${nm(best.to)}: a rider could be there, our best guess`, { to: best.to });
    else add(80, 'net', `${lastTxt}: they are most likely on ${plural(P.likely.size, 'stop')}. Ride ${BY[best.tk]} to ${nm(best.to)}: ${best.near} of them ${best.near === 1 ? 'is' : 'are'} within one ride`, { to: best.to });
    if (jl && v.gang[0].out !== 'caught') add(88, 'jesseSeen', `Jesse was at ${nm(jl.jesseAt)} in round ${capRound(v, jl)} (one of his riders talked). He could be on ${plural(P.jesse.size, 'stop')} now`, { to: jl.jesseAt });
    { const bl = v.opts.rivals ? [...v.captures].reverse().find(c => c.bobAt) : null; if (bl && v.gang[3].out !== 'caught') add(87, 'bobSeen', `Bob Younger was at ${nm(bl.bobAt)} in round ${capRound(v, bl)} (one of his riders talked)`, { to: bl.bobAt }); }
    if (L <= 6) { const ex = G.DESTS.flatMap(k => G.EXITS[k].stops).map(x => ({ x, d: Math.min(...lawIdx(v).map(i => D[v.pieces[i].pos][x])) })).sort((a, b) => b.d - a.d)[0]; add(86, 'exits', `${plural(L, 'round')} left: the gang has to ride out through the map exits or be caught. The exit at ${nm(ex.x)} is unwatched`, { to: ex.x }); }
    if (G.isReveal(v, v.slot)) add(78, 'show', `Show-yourself round next (round ${v.slot}): be near a station to reach a sighting fast`, {});
    if (!me.tickets.h && !me.tickets.s && !me.tickets.t) add(70, 'tickets', `${me.short} has no tickets left: on foot only. Every robbery gives each lawman a horse ticket`, {});
  }

  // ---------- cards ----------
  function stopCard(v, id, side, its) {
    const s = STOP[id]; if (!s) return null;
    const kinds = [s.town ? 'town' : null, s.rail ? 'train station' : null, s.stage ? 'stage station' : null, s.landing ? 'riverboat landing' : null].filter(Boolean);
    const lines = [], ways = [plural(ADJ.h[id].length, 'trail'), ADJ.s[id].length ? plural(ADJ.s[id].length, 'stage road') : null, ADJ.t[id].length ? plural(ADJ.t[id].length, 'rail line') : null, ADJ.r[id].length ? 'the riverboat' : null].filter(Boolean);
    lines.push(`From here: ${ways.join(', ')}.`);
    const j = G.jobAt(v, id);
    if (j) lines.push(j.robbed ? `💰 ${cap(jobName(j))}: robbed in round ${j.robbed}.` : `💰 Job: ${jobName(j)}, about ${$(j.bags)} for a crew of ${j.crew}${j.crew === 1 ? ' (quick cash: one rider can do it)' : ''}. Luck decides the take: usually all of it, sometimes more, less or nothing. Only hidden officers catch anyone: one robber an officer, never a whole crew. Robbing it posts a reward for the posse.`);
    const inJail = v.gang.map((g, r) => r).filter(r => v.gang[r].out === 'jailed' && v.gang[r].jail && v.gang[r].jail.at === id);
    if (inJail.length) lines.push(`🔒 In the jail here: ${names(v, inJail)} (let out in round ${v.gang[inJail[0]].jail.trial + 1}).${side === 'j' ? ` Ride a band here to try a jailbreak: the bigger the band, the better the chance.` : ' The gang may try to break them out.'}`);
    const ex = G.EXIT_OF[id]; if (ex) lines.push(`🏁 Exit: the track to ${G.EXITS[ex].name} leaves the map here. A rider with a ticket to ${G.EXITS[ex].name} who ends a ride here gets away.`);
    if (s.store) lines.push('🧥 General store: a recognized rider gets new clothes here.');
    if (s.stables) lines.push('🐎 Stables: a rider on foot (or on a horse the posse knows) steals a horse here (witnesses report it) or buys one (' + $(MON.horse) + ', nobody tells).');
    if (side === 'j' && hasSecret(v)) {
      const sec = v.secret;
      if (G.closedAt(v, id)) lines.push('🚫 A safehouse the law found and closed down: no stashing here any more.');
      else if (sec.safe.includes(id)) lines.push(`🏚 Your safehouse (the posse doesn't know it): end a ride here to stash your money (each rider keeps ${$(MON.pocket)}); once the gang's fund reaches ${$(G.fundTarget(v, 0))}, fares out of the country (${$(MON.fare)}) are sold here, biggest givers first.`);
      if (ex) { const t = G.freeRiders(v, sec).filter(r => sec.dest[r] === ex); if (t.length) lines.push(`Your riders with this ticket: ${names(v, t)}.`); }
      const here = G.freeRiders(v, sec).filter(r => sec.pos[r] === id); if (here.length) lines.push(`Here: ${names(v, here)}.`);
      if (v.phase === 'play') { const r = lawReach(v).get(id); lines.push(r ? `⚠ ${r.map(i => v.pieces[i].short).join(' and ')} can reach it next move.` : 'No lawman can reach it next move.'); }
    } else if (v.phase === 'play') {
      const P = G.possible(G.strip(v)), w = P.gang.get(id) || 0, jw = P.jesse.get(id) || 0;
      lines.push(w > 0 ? `A rider could be here${P.likely.has(id) ? ': one of their likeliest stops' : ', but it is a long shot'}.` : 'No rider can be here (from the log and your moves).');
      if (jw > 0.001) lines.push('Jesse could be here.');
    }
    const law = lawIdx(v).find(i => v.pieces[i].pos === id); if (law) lines.push(`${v.pieces[law].name} is here.`);
    for (const x of (its || []).filter(q => q.to === id)) lines.push(`${v.pieces[x.pi].short} will likely ride here next.`);
    return { title: nm(id), sub: kinds.length ? kinds.join(' · ') : 'a crossing on the trails', lines };
  }
  // i: a lawman (1..5) or a gang rider (100 + r)
  function pieceCard(v, i, side, its) {
    if (i >= 100) {
      const r = i - 100, g = v.gang[r];
      if (!hasSecret(v)) return { title: g.name, sub: 'one of the gang', lines: [g.out === 'caught' ? `Caught in round ${caughtRound(g)}.` : 'Nobody knows where.'] };
      const sec = v.secret, owner = G.ownerOf(v, r);
      return { title: g.name + (r === 0 ? ' (the leader)' : ''), sub: `${owner && owner.bot ? 'a bot' : owner ? owner.name : ''}${G.onMap(v, sec, r) ? ` · on ${nm(sec.pos[r])}` : ''}`, lines: [sec.moved[r] && v.turn === 0 ? 'Has ridden this round.' : ''], status: riderStatus(v, r) };
    }
    if (i === 0) { const s = gangSummary(G.strip(v)); return { title: 'The gang', sub: 'Jesse and five riders', lines: ['Nobody sees them, except in the gold rounds of the log, at a robbery, or when one is caught.'], status: { text: s.text, level: s.level } }; }
    const p = v.pieces[i], pl = v.players.find(q => q.pieces.includes(i)), it = (its || []).find(x => x.pi === i);
    return { title: p.name, sub: `${pl && pl.bot ? 'a bot lawman' : pl ? pl.name : ''} · on ${nm(p.pos)}`, lines: [JJ.LAWMEN[i - 1] ? JJ.LAWMEN[i - 1].blurb : ''], status: lawStatus(v, i), intent: it ? it.text : null };
  }

  // ---------- flows ----------
  // the gang's own beat for one order (ev: the 'order' record from the secret): texts with the numbers
  function orderFlow(ev, v) {
    const out = [], who = ev.who || [], nmw = names(v, who);
    // (Dec 20) the gang's other records have no legs: a bribe, money handed over, a horse bought or stolen
    if (ev.kind === 'bribe') { const B = G.BRIBES[ev.bribe]; if (B) out.push(`${B.icon} ${nmw} paid ${$(ev.cost)} at ${STOP[ev.at].name}: ${B.name.toLowerCase()} (${B.what})`); return out; }
    if (ev.kind === 'give') { out.push(`💰 ${v.gang[ev.from].short} gave ${v.gang[ev.to].short} ${$(ev.n)}`); return out; }
    if (ev.kind === 'horse') { out.push(`🐎 ${nmw} ${ev.how === 'buy' ? `bought horses (${$(MON.horse)} each, nobody tells)` : 'stole horses: witnesses will report it'}`); return out; }
    (ev.legs || []).forEach((L, i) => {
      if (i === 0 && ev.horse) out.push(`🐎 ${nmw} ${ev.horse === 'buy' ? `bought horses (${$(MON.horse)} each, nobody tells)` : 'stole horses: witnesses will report it'}`);
      if (L.tk === 's' || L.tk === 't' || L.tk === 'b') out.push(`${nmw} rode ${BY[L.tk]}: ${who.length === 1 ? '1' : who.length} ${L.tk === 'b' ? 'back trail' : WORD[L.tk] + ' ticket'}${who.length === 1 ? '' : 's'} spent${ev.double && i === 0 ? ' (and a double ride each)' : ''}`);
      if (L.left) out.push(`${names(v, L.left)} left ${L.left.length > 1 ? 'their horses' : 'the horse'} behind: on foot until stables`);
      if (L.clothes) out.push(`🧥 New clothes at ${STOP[L.to].name} for ${names(v, L.clothes)}: trains and stagecoaches are open again`);
      if (L.rob) out.push(`💰 ${robText(L.rob, v)} Recognized! The telegraph will report it`);
      if (L.brk) out.push(brkText(L.brk, v));
      if (L.stash) out.push(`🏚 Safehouse:${L.stash.to && L.stash.to.length ? ` 🎟 fares out to ${G.EXITS[L.stash.dest].name} bought for ${names(v, L.stash.to)} (${$(L.stash.fare)} each)!` : ''}${L.stash.bags ? ` Stashed ${$(L.stash.bags)} (stash ${$(L.stash.before)} → ${$(L.stash.after)}).` : ''}${L.stash.short && L.stash.short.length ? (L.stash.target && !L.stash.open ? ` The getaway fund needs ${$(L.stash.target)} before any fare is sold (${$(L.stash.target - L.stash.after)} to go).` : ` Not enough left in the fund for ${names(v, L.stash.short)}'s fare yet (bigger givers first).`) : ''}`);
      if (L.clothes) out.push(`🧥 New clothes for ${names(v, L.clothes)} (${$(MON.clothes)} each)`);
      if (L.broke) out.push(`🧥 ${names(v, L.broke)} can't pay ${$(MON.clothes)} for new clothes: still recognized`);
      if (L.away) out.push(`🏁 ${names(v, L.away)} rode out toward ${G.EXITS[v.secret.dest[L.away[0]]].name} and got away!`);
    });
    return out;
  }
  // the gang's round as the posse sees it (and the reward flows): { text, d:[{pi,k,n}] }
  function roundFlow(e, v, side) {
    const out = { text: null, d: [] };
    const cnt = {}; for (const x of e.rides) { const k = x.tk + (x.two ? '+' + x.two.tk : ''); cnt[k] = (cnt[k] || 0) + 1; }
    const kinds = Object.entries(cnt).map(([k, n]) => `${n} ${k.split('+').map(t => WORD[t]).join(' then ')}`).join(', ');
    const bits = [`Round ${e.slot}: the gang rode ${kinds || 'nowhere'}`];
    if (e.away) bits.push(`${e.away} slipped off the map`);
    out.text = side === 'j' ? null : bits.join('. ');
    if (e.robs.length) { const rw = v.opts.reward; for (const x of e.robs) if (x.luck !== 'off') for (const i of lawIdx(v)) for (const k of ['h', 's', 't']) if (rw[k]) out.d.push({ pi: i, k, n: rw[k] }); }
    return out;
  }
  function robFlow(x, v) { const rw = v.opts.reward, gifts = ['h', 's', 't'].filter(k => rw[k]).map(k => `+${rw[k]} ${WORD[k]}`).join(', '); return `Telegraph! ${cap(jobName(G.jobAt(v, x.stop)))} was robbed by ${x.who && x.who.length ? names(v, x.who) : x.crew}: ${$(x.bags)} taken${x.luck === 'off' ? ' (the town marshal drove them off)' : x.full != null && x.bags !== x.full ? ` (${x.bags > x.full ? 'a payroll day' : x.bags ? 'a thin haul' : 'nothing in it'})` : ''}${x.cops ? `. Officers sprang a trap there` : ''}${x.jailed ? `, and ${x.jailed} of them ${x.jailed === 1 ? 'was' : 'were'} caught and jailed${x.crew - x.jailed > 0 ? ' (the rest got away)' : ''}` : ''}${x.luck === 'off' ? '. Nothing taken, so no reward' : `. Reward posted: every lawman ${gifts} ticket`}`; }
  function lawFlow(e, v, side, before) {
    if (e.tk === 'w') return { text: null, d: [] };
    const p = v.pieces[e.piece], a = before ? before.tk[e.piece][e.tk] : p.tickets[e.tk] + 1;
    return { text: `${p.short} rode ${BY[e.tk]}: ${WORD[e.tk]} tickets ${a} → ${a - 1}`, d: [{ pi: e.piece, k: e.tk, n: -1 }] };
  }
  function caughtText(e, v) {
    const who = e.names.join(e.names.length === 2 ? ' and ' : ', ');
    if (e.how === 'prison') return `${who} ${e.who.length === 1 ? 'was' : 'were'} still in the ${STOP[e.at].name} jail when the chase ended: caught`;
    if (e.how === 'end') return `Time's up: ${who} ${e.who.length === 1 ? 'was' : 'were'} still on the map at ${STOP[e.at].name} and ${e.who.length === 1 ? 'is' : 'are'} caught`;
    const by = e.piece ? v.pieces[e.piece].short : 'The posse';
    return `${e.how === 'trapped' ? `${who} boxed in at ${STOP[e.at].name}: caught` : `${by} caught ${who} at ${STOP[e.at].name}`}${e.bags ? ` (${$(e.bags)} lost)` : ''}.${e.jesse ? ' Jesse James is caught!' : e.jesseAt ? ` ${e.who.length === 1 ? 'He' : 'They'} talked: Jesse is at ${nm(e.jesseAt)} right now!` : e.bobAt ? ` ${e.who.length === 1 ? 'He' : 'They'} talked: Bob Younger is at ${nm(e.bobAt)} right now!` : ''}`;
  }
  function away(evs, v, side, mine) {
    mine = mine || []; const L = [];
    const law = evs.filter(e => e.kind === 'law' && !mine.includes(e.piece));
    for (const e of evs) if (e.kind === 'caught') L.push(caughtText(e, v));
    if (side === 'j') {
      for (const e of law.slice(-4)) L.push(`${v.pieces[e.piece].short} rode ${BY[e.tk]} to ${nm(e.to)}`);
      const spent = law.filter(e => e.tk !== 'w').length; if (spent) L.push(`🎟 The posse spent ${plural(spent, 'ticket')}`);
      const dl = deadline(v); if (dl) L.push(dl);
    } else {
      for (const e of evs.filter(x => x.kind === 'gang')) { L.push(roundFlow(e, v, 'l').text); for (const x of e.robs) L.push(robFlow(x, v)); if (e.shown.length) L.push(`Seen: ${plural(e.shown.length, 'rider')} at ${e.shown.map(s => STOP[s].name).join(', ')} (nobody can say who)`); }
      for (const e of law.slice(-3)) L.push(`${v.pieces[e.piece].short} rode ${BY[e.tk]} to ${nm(e.to)}`);
      if (v.phase === 'play' && L.length) { const P = G.possible(G.strip(v)); L.push(`The gang is most likely on ${plural(P.likely.size, 'stop')} now (${P.gang.size} possible)`); }
    }
    return L.filter(Boolean).slice(-6);
  }

  // ---------- buttons, tips, first-time notes ----------
  const reasonOf = c => (c.ok ? null : cap(c.first.replace(/^✗ /, '')));
  function trickTip(v, who, which, o) {
    o = o || {}; const T = who.map(r => v.secret.tk[r]), n = which === 'back' ? Math.min(...T.map(t => t.b)) : Math.min(...T.map(t => t.f));
    if (which === 'back') { const c = backChecklist(v, who), why = reasonOf(c); return { title: `Back trail (${n})`, why, sub: why ? 'None left' : o.on ? 'On: tap a dotted trail' : 'A secret trail to a near town', text: `A trail only outlaws know, to one of the 3 towns nearest the band (the dotted black lines). The posse never sees it and can't ride it; the log shows a black square, no direction. Each rider uses 1 of their own 2 back trails (fewest left: ${n}).${o.on ? ' It is on: tap it again to turn it off.' : ''}` }; }
    const c = freshChecklist(v, who, !!o.firstDone && !o.on), why = reasonOf(c);
    return { title: `Double ride (${n})`, why, sub: why ? (c.missing.includes('first') ? 'Only before your first ride' : 'None left') : o.on ? (o.firstDone ? 'On: now your second ride' : 'On: pick your first ride') : 'On foot + one other ride', text: `This band rides twice this round: one ride on foot and one other (horse, stagecoach, train, riverboat or a back trail); never two trains, two stagecoaches or two horse rides. Either order, but a horse ride goes first: a walk leaves the horses behind. Each rider uses 1 of their own double rides (fewest left: ${n}), and each ride its own ticket. Rob on the first ride and walk on: the getaway.${o.on ? ' It is on: tap it again to turn it off.' : ''}` };
  }
  function modeTip(v, who, L) {
    const mode = L.mode || L.tk, how = { w: 'one trail, free', h: L.via ? 'two trails' : 'one trail', s: 'along a stage road', t: 'along the rail line', r: 'down the Missouri' }[mode];
    const n = who.length, sec = v.secret;
    if (L.tk === 'b') return { title: 'Back trail', sub: `Secret · ${n === 1 ? '1 back trail' : `${n} back trails, one each`}`, text: 'A trail only outlaws know, to one of the 3 towns nearest you. The posse sees a black square, no direction, and never sees the trail. Every rider in the band uses one of their own back trails.' };
    const dir = who.some(r => sec.hot[r] > 0) || (mode === 'h' && who.some(r => sec.nh[r]));
    // Dec 18 rules: horses, walking and the riverboat are free; stagecoach and train use a ticket each; anything but a
    // horse ride (or a back trail) leaves the horses behind (FINDINGS #14: the tip said horses cost a ticket each)
    const paid = L.tk === 's' || L.tk === 't', leaves = L.tk !== 'h' && who.some(r => G.mtOf(sec, r));
    const sub = (paid ? `${n === 1 ? '1 ticket' : `${n} tickets, one each`}` : L.tk === 'h' ? (n === 1 ? 'Your horse · free' : 'Your horses · free') : 'Free') + (leaves ? ` · leaves ${n === 1 ? 'the horse' : 'horses'}` : '');
    return { title: cap(WORD[mode]), sub, text: `${cap(WORD[mode])}, ${how}.${paid ? ` Every rider uses 1 of their own ${WORD[mode]} tickets.` : ' Free.'}${leaves ? ` ${n === 1 ? 'The rider leaves the horse' : 'The riders leave their horses'} behind: on foot (one trail a turn) until stables, where they can steal or buy new ones.` : ''} The posse sees ${n === 1 ? 'a square' : `${n} squares`} of this kind in the log${dir ? ', with the direction (a hot trail or a known horse)' : ', not where you went'}, mixed in with the rest of the gang's rides.` };
  }
  function trickNotes(v, who) {
    if (!hasSecret(v) || v.phase !== 'play' || v.turn !== 0 || !who.length) return [];
    const sec = v.secret, out = [], legs = G.groupLegs(v, sec, who), carry = spareOf(sec, who);
    const here = G.freeRiders(v, sec).filter(r => sec.pos[r] === sec.pos[who[0]]).length;
    if (here > 1) out.push({ id: 'together', anchor: '#bandBox', text: `Riders on the same stop can ride together: 🤝 Ride together moves them all with one order; ↔ Split up sends each on their own way. Tap a rider to leave just that one behind.` });
    out.push({ id: 'band', anchor: '#bandBox', text: `Riders on one stop ride together as a band: one tap moves them all. Tap a rider to leave them behind; they ride on their own later this round.` });
    const job = legs.find(L => G.jobAt(v, L.to) && G.jobOpen(v, L.to)); if (job) { const j = G.jobAt(v, job.to); out.push({ id: 'job', anchor: '#hint', text: `A job is one ride away: ${jobName(j)}, about ${$(j.bags)}. It needs a crew of ${j.crew}: ${who.length >= j.crew ? 'this band is big enough. Ride there and pick "Rob".' : `this band has ${who.length}. Bring more riders.`}` }); }
    if (carry >= 150 || fareNeed(v, sec, who).length) out.push({ id: 'safe', anchor: '#hint', text: `Ride to one of your safehouses (🏚, only you can see them) and stash your money there: it counts even if you're caught. Once the gang's stash reaches its target (${$(G.fundTarget(v, gkV(v, who[0])))}), the safehouse sells fares out of the country (${$(MON.fare)} each), biggest givers first.` });
    if (who.some(r => sec.dest[r])) out.push({ id: 'ticket', anchor: '#bandBox', text: `A fare out is paid! Its destination is on the rider's card. Ride to one of that destination's two exits on the map's edge (🏁) and the rider gets away.` });
    if (left(v) <= 6) out.push({ id: 'end', anchor: '#roundBox', text: `${plural(left(v), 'round')} left. Anyone still on the map at the end is caught, and loses what they carry. Get your riders out through their exits.` });
    return out;
  }

  const TOUR = [
    { side: 'j', id: 'goal', title: 'You are the James gang', target: '#roundBox', text: 'Rob jobs, stash the loot at your safehouses, then ride out through the map\'s edge before the last round. <b>Anyone still on the map at the end is caught.</b>' },
    { side: 'j', id: 'band', title: 'Your bands', target: '#bandBox', text: 'Riders on one stop are a band. 🤝 Ride together moves them all with one order; ↔ Split up sends each on their own way (the game remembers). Every rider has their own stagecoach and train tickets, back trails and double rides. Horses are free while you keep them: a coach, train, boat or walk leaves them behind.' },
    { side: 'j', id: 'jobs', title: 'Jobs and crews', target: '#hint', fly: 'job', text: 'Banks, stagecoaches and express trains. Each tag says its loot and the crew it needs (the little figures): most need one or two riders. Tap the stop, then the gold Rob button. Only hidden officers catch a robber, one each, and a trap springs once. A jailed rider can be broken out.' },
    { side: 'j', id: 'safe', title: 'Safehouses', target: '#hint', fly: 'safe', text: `Only you see your three safehouses (🏚). There you stash your money (it counts even if a rider is caught later). When the gang's stash reaches its target, fares out of the country (${$(MON.fare)}) are sold, biggest givers first.` },
    { side: 'j', id: 'exits', title: 'The way out', target: '#roundBox', fly: 'exit', text: 'Escape tracks leave the map for Mexico, Canada, San Francisco and New York, two exits each. A rider with a ticket who ends a ride on its exit gets away.' },
    { side: 'j', id: 'log', title: 'What the posse sees', target: '#tlog', text: 'Each round the posse sees how every rider travelled, all mixed together, never where or who. In gold rounds some of you are seen (never named). A caught rider talks: the posse learns where Jesse is.' },
    { side: 'j', id: 'try', title: 'Your first ride', target: '#hint', wait: 'act', text: '<b>Try it now.</b> Tap a lit stop, or a ride from the list, then tap how to go. Then move your other band.' },
    { side: 'j', id: 'advice', title: 'The 💡 line', target: '#coachLine', text: 'A good next move and why, with the numbers. Tap it to see the place. Good luck, outlaws!' },
    { side: 'l', id: 'goal', title: 'Catch the James gang', target: '#roundBox', text: 'Five lawmen against Jesse and five riders. Land on a band to catch every rider in it. Catch Jesse and his gang for the best result. Anyone still on the map at the end is caught too.' },
    { side: 'l', id: 'log', title: 'Their travel log', target: '#tlog', text: 'Each round shows every gang rider\'s ride, all mixed together: how they travelled, never where or who. Gold rounds: some of them are seen, never named.' },
    { side: 'l', id: 'jobs', title: 'Jobs and the telegraph', target: '#riders [data-pi="0"]', fly: 'job', text: 'The tags on the map are the jobs they want. When one is robbed the telegraph tells you where and how many, and every lawman gets a free horse ticket.' },
    { side: 'l', id: 'exits', title: 'The exits', target: '#roundBox', fly: 'exit', text: 'To get away, a rider needs a ticket and has to reach an exit on the map\'s edge. Late in the chase, watch the exits.' },
    { side: 'l', id: 'riders', title: 'Your lawmen', target: '#riders [data-pi="1"]', text: 'You ride all five. Catching any rider makes him talk: you learn where Jesse is right now. On a lawman\'s move you may hide an officer at a job (🕵, a stagecoach ticket, 3 a game): a robbery there is caught on a wider roll of the die.' },
    { side: 'l', id: 'try', title: 'Your first ride', target: '#hint', wait: 'act', text: '<b>Try it now.</b> Tap a lit stop, or a ride from the list.' },
    { side: 'l', id: 'advice', title: 'The 💡 line', target: '#coachLine', text: 'It suggests a good ride and says why. Hover or tap a stop: its card says if a rider could be there. Good hunting!' }
  ];
  const tourFor = side => TOUR.filter(t => t.side === (side === 'j' ? 'j' : 'l'));
  // ---------- the telegraph and the game log, with tappable places and lawmen (Andy, Dec 14) ----------
  // Tokens: [[s:45]] a stop, [[l:2]] a lawman. Only public things: jobs, sightings, catches, jails, witnesses and the
  // lawmen's own rides, so a safehouse or a rider's stop never becomes a link on the posse's screen.
  const S_ = id => `[[s:${id}]]`, L_ = i => `[[l:${i}]]`;
  const DIRW2 = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
  function newsItems(v) {
    const ev = [], seen = new Map(), nmz = rs => rs.map(r => v.gang[r].name).join(', ');
    for (const s0 of v.sightings) { if (s0.why === 'rob') { const e = v.log.find(x => x.slot === s0.slot), x = e && e.robs.find(y => y.stop === s0.stop);
        ev.push({ slot: s0.slot, o: 0, cat: 'rob', text: `Round ${s0.slot}: ${jobName(G.jobAt(v, s0.stop)).replace(STOP[s0.stop].name, S_(s0.stop))} was robbed by ${s0.crew}${x ? `: ${$(x.bags)} taken${x.full != null && x.bags !== x.full ? ` of the ${$(x.full)} posted` : ''}${x.who && x.who.length ? `. The newspaper names ${nmz(x.who)}` : ''}${x.jailed ? `; ${x.jailed === 1 ? 'one was' : x.jailed + ' were'} jailed on the spot` : ''}` : ''}.` }); }
      else { const k = s0.slot + ':' + s0.stop; seen.set(k, (seen.get(k) || 0) + 1); } }
    for (const [k, n] of seen) { const [sl, sp] = k.split(':').map(Number); ev.push({ slot: sl, o: 0, cat: 'seen', text: `Round ${sl}: ${n === 1 ? 'a rider was' : n + ' riders were'} seen at ${S_(sp)} (never named).` }); }
    for (const c of v.captures) ev.push({ slot: capRound(v, c), o: 1, cat: 'cap', text: `Round ${capRound(v, c)}: ${c.by ? L_(c.by) + ' caught ' : ''}${c.names.join(', ')} at ${S_(c.at)}${c.by ? '' : ': caught'}${c.bags ? ` (${$(c.bags)} lost)` : ''}.${c.jesse ? ' Jesse James is caught!' : c.jesseAt ? ` ${c.who.length === 1 ? 'He' : 'They'} talked: Jesse was at ${S_(c.jesseAt)} right then.` : c.bobAt ? ` ${c.who.length === 1 ? 'He' : 'They'} talked: Bob Younger was at ${S_(c.bobAt)} right then.` : ''}` });
    for (const e of v.log) {
      for (const x of e.jailed || []) ev.push({ slot: e.slot, o: 1, cat: 'cap', text: `Round ${e.slot}: ${v.gang[x.r].name} locked up in the ${S_(x.at)} jail.` });
      for (const b of e.brk || []) ev.push({ slot: e.slot, o: 1, cat: 'cap', text: `Round ${e.slot}: a jailbreak at ${S_(b.at)} ${b.ok ? `worked: ${nmz(b.freed)} broke out` : `was beaten off${b.caught && b.caught.length ? `: ${nmz(b.caught)} locked up` : ''}`}.` });
      for (const x of e.released || []) ev.push({ slot: e.slot, o: 1, cat: 'cap', text: `Round ${e.slot}: ${v.gang[x.r].name} served the time and walked out of the ${S_(x.at)} jail (recognized).` });
      if (e.track && e.track.length) ev.push({ slot: e.slot, o: 3, cat: 'seen', text: `Round ${e.slot}: tracking ${nmz(e.track)}: ${e.track.length === 1 ? 'his rides show' : 'their rides show'} in the travel log with ${e.track.length === 1 ? 'his name' : 'their names'} (gold ring) through the next show-yourself round.` });
      if (e.cold && e.cold.length) ev.push({ slot: e.slot, o: 3, cat: 'seen', text: `Round ${e.slot}: the trail went cold: ${nmz(e.cold)} changed clothes and horses and ${e.cold.length === 1 ? 'is' : 'are'} no longer tracked.` });
      if (e.away) ev.push({ slot: e.slot, o: 3, cat: 'seen', text: `Round ${e.slot}: ${e.away === 1 ? 'a rider' : e.away + ' riders'} slipped off the map.` });
      for (const t of e.stole || []) ev.push({ slot: e.slot, o: 2, cat: 'wit', text: `Round ${e.slot}: witnesses: horses stolen near ${S_(t)}.` });
      for (const x of e.robs || []) if (x.cops) ev.push({ slot: e.slot, o: 1, cat: 'rob', text: `Round ${e.slot}: 📰 ${trapHead(x, v).replace(STOP[x.stop].name, S_(x.stop))}: the die came up ${x.roll}, caught on ${JJ.caughtFrom(x.cops)}–6. ${trapBody(x)}` });
        else if (x.roll) ev.push({ slot: e.slot, o: 1, cat: 'rob', text: `Round ${e.slot}: at ${S_(x.stop)} the die came up ${x.roll}, with no officers waiting${x.luck === 'off' ? ': the town marshal drove them off with nothing' : ': nobody could catch them'}.` });
    }
    for (const c of v.closedSafe || []) ev.push({ slot: posseRound(c.slot), o: 1, cat: 'cap', text: `Round ${posseRound(c.slot)}: ${L_(c.by)} found a gang safehouse at ${S_(c.at)} and closed it down.` });
    // (Dec 20) a story a witness told the Gazette: it may be true or bought, nobody on the posse's side can tell
    for (const x of v.stories || []) ev.push({ slot: x.slot, o: 2, cat: 'wit', text: `Round ${x.slot}: 📰 a witness at ${S_(x.at)} told the Gazette ${x.n === 1 ? 'a rider' : x.n + ' riders'} rode out ${DIRW2[x.dir]}.` });
    for (const w of v.witness || []) ev.push({ slot: posseRound(w.slot), o: 2, cat: 'wit', text: w.reports && w.reports.length ? `Round ${posseRound(w.slot)}: witnesses at ${S_(w.at)} told ${L_(w.piece)}: ${w.reports.map(x => `${x.n === 1 ? 'a rider' : x.n + ' riders'} rode out ${DIRW2[x.dir]} ${x.ago <= 0 ? 'this round' : x.ago === 1 ? 'last round' : x.ago + ' rounds ago'}`).join('; ')}.` : `Round ${posseRound(w.slot)}: ${L_(w.piece)} asked around ${S_(w.at)}: nobody saw riders lately.` });
    ev.sort((a, b) => b.slot - a.slot || b.o - a.o);
    if (v.phase === 'over') ev.unshift({ slot: 99, cat: 'end', text: v.reason });
    return ev;
  }
  const NEWS_CATS = [['all', 'All'], ['wit', 'Witnesses'], ['rob', 'Robberies'], ['seen', 'Sightings'], ['cap', 'Captures']];
  function gameLog(v) {
    const out = []; let round = 0;
    for (const ev of v.plog) {
      if (ev.init) out.push({ slot: 0, text: `The posse rode out: ${ev.init.map((p, k) => `${L_(k + 1)} at ${S_(p)}`).join(', ')}.` });
      else if (ev.g) { const e = ev.g; round = e.slot; const bits = [`the gang rode (${e.rides.length} ride${e.rides.length === 1 ? '' : 's'})`];
        for (const x of e.robs) bits.push(`robbed ${jobName(G.jobAt(v, x.stop)).replace(STOP[x.stop].name, S_(x.stop))}`);
        if (e.shown.length) bits.push(`riders seen at ${[...new Set(e.shown)].map(S_).join(', ')}`);
        if (e.away) bits.push(`${e.away} slipped off the map`);
        out.push({ slot: e.slot, text: `Round ${e.slot}: ${bits.join(', ')}.` }); }
      else if (ev.l) out.push({ slot: round, text: `Round ${round}: ${L_(ev.l)} rode to ${S_(ev.to)}.` });
      else if (ev.closed) out.push({ slot: round, text: `Round ${round}: ${L_(ev.closed.by)} closed down a safehouse at ${S_(ev.closed.at)}.` });
      else if (ev.cap) out.push({ slot: round, text: `Round ${round}: ${ev.cap.n === 1 ? 'a rider was' : ev.cap.n + ' riders were'} caught at ${S_(ev.cap.at)}${ev.cap.jesseAt ? `; Jesse was at ${S_(ev.cap.jesseAt)}` : ev.cap.bobAt ? `; Bob Younger was at ${S_(ev.cap.bobAt)}` : ''}.` });
    }
    return out.reverse();
  }
  const API = { caughtRound, capRound, posseRound, way, wayOut, wayWords, bandState, goalOf, onlyBack, trapBody, trapHead, wantedCard, closedText, NEWS_CATS, newsItems, gameLog, witnessText, gazette, gazetteTally, trackedLines, robText, brkText, jailNews, LUCKWORD, view, lawReach, nearestLaw, riderStatus, gangSummary, lawStatus, rideChecklist, backChecklist, freshChecklist, robChecklist, whyNotRide, rideOptions, lawOptions, intents, deadline, advice, stopCard, pieceCard, orderFlow, roundFlow, robFlow, lawFlow, caughtText, away, trickTip, modeTip, trickNotes, TOUR, tourFor, names, jobName, JOBWORD };
  if (node) module.exports = API; else root.JJGHelp = API;
})(typeof window !== 'undefined' ? window : globalThis);
