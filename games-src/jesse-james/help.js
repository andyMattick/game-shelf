/* Chasing Jesse James: the game explains itself (Dec 2, 2026, pipeline brief 06). Pure functions over one side's
 * view, shared by the UI and the tests; nothing here changes the state.
 * - view(st, side): what one side may see. The posse's view never holds Jesse's secret (JJ.strip); neither side sees
 *   the bots' personalities until the end. Jesse's own view keeps his secret (it is his).
 * - jesseStatus / lawStatus: a status line for each rider you own (tickets, loot, recognized, how close the danger is);
 * - rideChecklist / backChecklist / freshChecklist / robChecklist / whyNotRide: why a ride, a back trail, fresh horses
 *   or a robbery can't happen, with ✓/✗ and the numbers; they agree with JJ.check (tests/explain.js);
 * - advice(v, side, opts): the 💡 "what to do next" line, most useful first. The posse's advice reads only the public
 *   travel log and the posse's own moves (the same reckoning the lawman bots use), never Jesse's stop;
 * - intents(v, side): what each bot lawman will likely do next, from the engine's own lawman bot on the public view;
 * - rideOptions: the rides side by side with their trade-offs (safe or not, a bank, an errand, the stops he could be on);
 * - stopCard / pieceCard: the hover and tap cards; flowOf / errandFlow / away: every ticket, bag and reward in words
 *   with the numbers, and the "while you were away" summary;
 * - TOUR: the guided first game's steps, one set for Jesse and one for the posse (tourFor(side)). */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const JJ = node ? require('./engine.js') : root.JJ;
  const STOP = JJ.STOP, ADJ = JJ.ADJ, H2 = JJ.H2, D = JJ.D, DW = JJ.DW, NS = JJ.NS;
  const WORD = { w: 'on foot', h: 'horse', s: 'stagecoach', t: 'train', b: 'back trail', r: 'riverboat' };
  const BY = { w: 'on foot', h: 'by horse', s: 'by stagecoach', t: 'by train', b: 'by a back trail', r: 'by riverboat' };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const nm = id => STOP[id].name; // places go by name, never by number (Andy, Dec 18)
  const sideOf = x => (x === 'j' || x === 0 ? 'j' : 'l');
  const lawIdx = v => v.pieces.map((_, i) => i).filter(i => i > 0);
  const short = (v, i) => (i === 0 ? 'Jesse' : v.pieces[i].short);
  const oneIn = w => { const n = Math.max(1, Math.round(1 / Math.max(w, 1e-6))); return n <= 1 ? 'very likely' : `1 in ${n}`; };

  // ---------- what one side may see ----------
  function view(st, side) {
    side = sideOf(side);
    const v = side === 'j' ? JJ.jview(JJ.clone(st)) : JJ.strip(st); // Jesse never sees the posse's hidden officers
    if (v.phase !== 'over') for (const p of v.players) delete p.persona; // the bots' personalities are secret until the end
    return v;
  }
  const hasSecret = v => !!(v && v.secret);

  // ---------- small geometry ----------
  // where each lawman can be after his next move (his own stop included), by stop: [lawman indices]
  function lawReach(v) {
    const m = new Map();
    for (const i of lawIdx(v)) { const add = s => { if (!m.has(s)) m.set(s, []); if (!m.get(s).includes(i)) m.get(s).push(i); }; add(v.pieces[i].pos); for (const L of JJ.lawLegs(v, i)) add(L.to); }
    return m;
  }
  // the nearest lawman to a stop, in moves (any ticket)
  function nearestLaw(v, s) { let best = null; for (const i of lawIdx(v)) { const d = D[v.pieces[i].pos][s]; if (!best || d < best.d) best = { i, d }; } return best; }
  function nearestOf(from, list) { let b = null; for (const x of list) { const d = DW[from][x]; if (!b || d < b.d) b = { id: x, d }; } return b; }
  const STORES = JJ.MAP.stops.filter(s => s.store).map(s => s.id), STABLES = JJ.MAP.stops.filter(s => s.stables).map(s => s.id);
  const freeBanks = v => JJ.BANKS.filter(b => !v.banks[b]);

  // ---------- status lines ----------
  // { text, level: 'ok' | 'warn' | 'danger' }
  function jesseStatus(v) {
    const J = v.pieces[0], T = J.tickets, have = JJ.carried(v), nx = JJ.nextRank(have);
    const bits = [hasSecret(v) ? `💰 ${plural(have, 'bag')} (${JJ.rankOf(have).name}${nx ? `; ${nx.need} more: ${nx.rank.name}` : ''})` : `💰 robbed ${plural(v.loot, 'bag')}${JJ.rumours(v).length ? `, some spent on bribes (${plural(JJ.rumours(v).length, 'rumour')})` : ''}`, `${hasSecret(v) ? (v.secret.mount ? (v.secret.needHorse ? '🐎 on a known horse' : '🐎 on a horse') : '🚶 on foot') : ''} · stage ${T.s} · train ${T.t}`, `back trails ${T.b} · double rides ${T.f}`];
    if (!hasSecret(v)) { // what the posse knows
      const n = JJ.possible(v).size;
      return { text: `${bits[0]} · ${v.recog ? `recognized in round ${v.recog}` : 'not seen yet'} · could be on ${plural(n, 'stop')}`, level: n <= 4 ? 'warn' : 'ok', n };
    }
    const sec = v.secret, need = [sec.needClothes ? 'new clothes (a store)' : null, sec.needHorse ? 'a new horse (stables)' : null].filter(Boolean);
    const near = nearestLaw(v, sec.pos), reach = lawReach(v).get(sec.pos);
    if (need.length) bits.push(`⚠ recognized: needs ${need.join(' and ')}`);
    if (near) bits.push(reach ? `⚠ ${short(v, near.i)} can reach your stop` : `nearest lawman ${short(v, near.i)}, ${plural(near.d, 'move')}`);
    return { text: bits.join(' · '), level: reach ? 'danger' : need.length ? 'warn' : 'ok' };
  }
  // ---------- Andy, Dec 14 (#20): "too many hidden layers" ----------
  // What being seen means, in plain words, on Jesse's own screen: each errand he still needs (where the nearest one is),
  // what happens until he does it, a hot trail, and exactly what the posse can see. Pure: from his own view only.
  function wantedCard(v) {
    if (!hasSecret(v)) return null; const sec = v.secret, rows = [];
    const nearestOf = (from, list) => { let b = null; for (const x of list) { if (x === from) continue; const d = DW[from][x]; if (!b || d < b.d) b = { id: x, d }; } return b; }; // an errand needs a ride to end there
    if (sec.needClothes) { const n = nearestOf(sec.pos, STORES); rows.push({ k: 'clothes', icon: '🧥', need: 'New clothes', where: n ? `nearest general store: ${nm(n.id)}, ${n.d ? plural(n.d, 'trail') + ' away' : 'right here'}` : 'at a general store (purple 🧥)', until: 'until then: no train and no stagecoach (wanted posters at every station)' }); }
    if (sec.needHorse) { const n = nearestOf(sec.pos, STABLES); rows.push({ k: 'horse', icon: '🐎', need: 'A new horse', where: n ? `nearest stables: ${nm(n.id)}, ${n.d ? plural(n.d, 'trail') + ' away' : 'right here'}; steal one (witnesses report it) or buy one (1 bag, nobody tells)` : 'at stables (brown 🐎)', until: 'until then: every horse ride shows the posse which way you went (or leave the horse: go on foot, by coach or train)' }); }
    if (v.hot) rows.push({ k: 'hot', icon: '🔥', need: 'Hot trail', where: `your next ${plural(v.hot, 'ride')}`, until: 'show the posse your direction (any ride but a back trail): the whole county is out after a robbery' });
    if (!rows.length) return null;
    const sees = [v.recog && (sec.needClothes || sec.needHorse) ? `"Recognized in round ${v.recog}" on your card` : null, sec.needHorse || v.hot ? 'the direction of those rides in your travel log' : null, 'how you travel each round (never where)'].filter(Boolean);
    return { title: sec.needClothes || sec.needHorse ? `⚠ Recognized${v.recog ? ` (seen in round ${v.recog})` : ''}` : '🔥 Hot trail', rows, sees: `The posse sees ${sees.length > 1 ? sees.slice(0, -1).join(', ') + ' and ' + sees[sees.length - 1] : sees[0]}. They aren't told when you get new clothes or buy a horse; a stolen horse is reported by witnesses ("a horse was stolen near" a town).` };
  }
  function lawStatus(v, i) {
    const p = v.pieces[i], T = p.tickets, bits = [`horse ${T.h} · stage ${T.s} · train ${T.t}`];
    let level = 'ok';
    if (!T.h && !T.s && !T.t) { bits.push('⚠ no tickets: on foot only'); level = 'warn'; }
    if (hasSecret(v)) { const d = D[p.pos][v.secret.pos]; bits.push(`${plural(d, 'move')} from you`); if (d <= 1) level = 'danger'; }
    else if (v.phase === 'play') {
      const P = JJ.possible(v); let close = 0; for (const [x] of P) if (D[p.pos][x] <= 1) close++;
      bits.push(`${close} of ${plural(P.size, 'possible stop')} within one ride`);
    }
    return { text: bits.join(' · '), level };
  }

  // ---------- checklists for actions that can be blocked ----------
  function done(items) { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; }
  const mk = items => (key, ok, text) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : '✗ ') + text });
  function gate(v, pi, add) {
    if (v.phase !== 'play') { add('phase', false, v.phase === 'over' ? 'the chase is over' : 'the chase has not started'); return false; }
    if (v.turn !== pi) { add('turn', false, `it is ${v.turn === 0 ? 'Jesse' : v.pieces[v.turn].short}'s move`); return false; }
    if (pi === 0 && !hasSecret(v)) { add('secret', false, 'only Jesse\'s side knows where he is'); return false; }
    return true;
  }
  const fromOf = (v, pi) => (pi === 0 ? v.secret.pos : v.pieces[pi].pos);
  // one ride: a = { to, tk, mode } (tk is what is spent: 'w', 'h', 's', 't', or 'b' for a back trail with its mode)
  function rideChecklist(v, pi, a) {
    const items = [], add = mk(items); if (!gate(v, pi, add)) return done(items);
    const to = a.to, tk = a.tk, mode = tk === 'b' ? a.mode : tk;
    if (!STOP[to]) { add('stop', false, 'pick a stop on the map'); return done(items); }
    const from = fromOf(v, pi), occ = v.pieces.slice(1).map((p, k) => ({ pos: p.pos, k: k + 1 }));
    if (pi > 0 && (tk === 'b' || tk === 'r')) { add('kind', false, 'only outlaws ride back trails and the riverboat'); return done(items); }
    if (!['w', 'h', 's', 't', 'b', 'r'].includes(tk)) { add('kind', false, 'pick how to travel'); return done(items); }
    if (pi === 0 && tk === 'h') add('horse', !!v.secret.mount, v.secret.mount ? 'you have a horse' : 'on foot: no horse rides until you steal or buy a horse at stables');
    // the ticket
    if (tk === 'w' || tk === 'r' || (pi === 0 && tk === 'h')) add('ticket', true, tk === 'w' ? 'on foot is free' : tk === 'r' ? 'the riverboat is free' : 'your own horse is free');
    else if (tk === 'b') add('ticket', v.pieces[0].tickets.b > 0, v.pieces[0].tickets.b > 0 ? `${plural(v.pieces[0].tickets.b, 'back trail')} left` : 'no back trails left');
    else { const n = v.pieces[pi].tickets[tk]; add('ticket', n > 0, n > 0 ? `${plural(n, WORD[tk] + ' ticket')} left` : `no ${WORD[tk]} tickets left`); }
    // the way there
    const link = { w: ADJ.h[from].includes(to), h: H2[from].has(to), s: ADJ.s[from].includes(to), t: ADJ.t[from].includes(to), r: ADJ.r[from].includes(to), b: JJ.BACK[from].includes(to) }[tk === 'b' ? 'b' : mode];
    const what = { w: 'a trail', h: 'one or two trails', s: 'a stage road', t: 'a rail line', r: 'the river', b: 'a back trail' }[tk === 'b' ? 'b' : mode];
    const F = nm(from), T2 = nm(to);
    if (to === from) add('link', false, `${pi === 0 ? 'you are' : 'this lawman is'} already at ${T2}`);
    else if (!link) add('link', false, tk === 'b' ? `${T2} is not one of the 3 towns nearest ${F} (${JJ.BACK[from].map(nm).join(', ')})` : mode === 'h' ? `${T2} is not within two trails (${plural(DW[from][to], 'trail')} away)` : mode === 'w' ? `no trail from ${F} to ${T2}` : `no ${mode === 's' ? 'stage road' : mode === 't' ? 'rail line' : 'riverboat leg'} from ${F} to ${T2}`);
    else if (tk !== 'b' && mode === 'h' && !H2[from].get(to).some(x => x === 0 || !occ.some(o => o.pos === x))) add('link', false, `the trail to ${T2} passes a lawman`);
    else add('link', true, `${what} from ${F} to ${T2}`);
    // nobody there
    const there = occ.find(o => o.pos === to);
    if (there && to !== from) add('free', false, pi === 0 ? `${v.pieces[there.k].short} is at ${T2}: Jesse can't ride onto a lawman` : `${v.pieces[there.k].short} is at ${T2}: two lawmen can't share a stop`);
    // recognized: no train, stagecoach or riverboat
    if (pi === 0 && (mode === 's' || mode === 't' || mode === 'r') && tk !== 'b') add('clothes', !v.secret.needClothes, v.secret.needClothes ? 'recognized: no train, stagecoach or riverboat until new clothes at a general store' : 'nobody knows your clothes');
    return done(items);
  }
  function backChecklist(v) {
    const items = [], add = mk(items); if (!gate(v, 0, add)) return done(items);
    const n = v.pieces[0].tickets.b; add('left', n > 0, n > 0 ? `${plural(n, 'back trail')} left` : 'no back trails left');
    if (n > 0 && hasSecret(v)) { const occ = v.pieces.slice(1).map(p => p.pos), open = JJ.BACK[v.secret.pos].filter(x => !occ.includes(x)); add('free', open.length > 0, open.length ? `to ${open.map(nm).join(', ')}` : 'a lawman stands in each of the 3 nearest towns'); }
    return done(items);
  }
  // double rides (Andy, Dec 18): two rides this turn, a walk plus one other (firstDone: the first ride is already picked)
  function freshChecklist(v, firstDone) {
    const items = [], add = mk(items); if (!gate(v, 0, add)) return done(items);
    const n = v.pieces[0].tickets.f; add('left', n > 0, n > 0 ? `${plural(n, 'double ride')} left` : 'no double rides left');
    add('time', v.slot + 1 <= v.opts.rounds, v.slot + 1 <= v.opts.rounds ? `rounds ${v.slot} and ${v.slot + 1} both to come` : 'the last round: no time for two rides');
    if (firstDone) add('first', false, 'turn it on before your first ride');
    return done(items);
  }
  function robChecklist(v, to) {
    const items = [], add = mk(items); if (!gate(v, 0, add)) return done(items);
    const s = STOP[to]; if (!s) { add('bank', false, 'pick a stop'); return done(items); }
    add('bank', !!s.bank, s.bank ? `a bank at ${s.name} (${plural(JJ.bankBags(to), 'bag')})` : `no bank at ${s.name}`);
    if (s.bank) add('fresh', !v.banks[to], v.banks[to] ? `robbed already, in round ${v.banks[to]} (once per bank)` : 'not robbed yet');
    return done(items);
  }
  // tapped a stop you can't ride to: the closest thing to a way there, as a checklist
  function whyNotRide(v, pi, to, back) {
    const kinds = pi === 0 ? (back ? [['b', 'w'], ['b', 'h'], ['b', 's'], ['b', 't'], ['b', 'r']] : [['w'], ['h'], ['s'], ['t']]) : [['w'], ['h'], ['s'], ['t']];
    let best = null;
    for (const [tk, mode] of kinds) { const c = rideChecklist(v, pi, { to, tk, mode: mode || tk }); const score = c.missing.length + (c.missing.includes('link') ? 10 : 0); if (!best || score < best.score) best = { c, score, tk, mode: mode || tk }; }
    const from = v.phase === 'play' && (pi > 0 || hasSecret(v)) ? fromOf(v, pi) : null;
    const title = `${BY[best.tk === 'b' ? 'b' : best.mode] === 'on foot' ? 'On foot' : 'Ride ' + BY[best.tk === 'b' ? 'b' : best.mode]} to ${nm(to)}`;
    if (best.c.missing.includes('link') && from && from !== to) return { title: `To ${nm(to)}`, c: done([{ key: 'link', ok: false, text: `✗ not one ride from ${nm(from)}: ${plural(D[from][to], 'move')} away` }]) };
    return { title, c: best.c };
  }

  // ---------- the rides side by side ----------
  // Jesse: every place he can ride this turn, with its trade-offs; lawman: every place this lawman can ride
  function rideOptions(v, pi, opts) {
    opts = opts || {};
    if (v.phase !== 'play' || v.turn !== pi) return [];
    return pi === 0 ? jesseOptions(v, opts) : lawOptions(v, pi);
  }
  function jesseOptions(v, opts) {
    if (!hasSecret(v)) return [];
    const sec = v.secret, reach = lawReach(v), out = new Map(), have = JJ.carried(v), canEscape = have >= v.opts.lootGoal, reveal = JJ.isReveal(v, v.slot) && !sec.hide;
    const legs = JJ.jesseLegs(v, null, null, opts.first || null).filter(L => (opts.back ? L.tk === 'b' : L.tk !== 'b')); // a double ride's second step: only what pairs with the first (opts.first)
    for (const L of legs) {
      const prev = out.get(L.to), rank = (sec.mount ? 'hwstrb' : 'whstrb').indexOf(L.tk === 'b' ? 'b' : L.mode); // on a horse, ride it (walking leaves it behind)
      if (prev && prev.rank <= rank) continue;
      const s = STOP[L.to], danger = (reach.get(L.to) || []).length, near = nearestLaw(v, L.to);
      const tags = [], kind = danger ? 'risk' : 'safe';
      tags.push(danger ? `⚠ ${(reach.get(L.to)).map(i => short(v, i)).join(' and ')} can reach it` : `safe: ${plural(near ? near.d : 9, 'move')} from ${near ? short(v, near.i) : 'the posse'}`);
      if (s.hideout && canEscape) tags.push(`🏁 hideout: escape now with ${plural(have, 'bag')} (${JJ.rankOf(have).name})`);
      if (s.bank && !v.banks[L.to]) tags.push(`🏦 bank +${s.bank}`);
      if (sec.needClothes && s.store) tags.push('🧥 new clothes');
      if (!sec.mount && L.tk !== 'h' && L.tk !== 'b' && s.stables) tags.push('🐎 stables: steal a horse here next turn');
      if (sec.mount && L.tk !== 'h' && L.tk !== 'b') tags.push('leaves your horse');
      let score = Math.min(near ? near.d : 9, 5) * 4 - danger * 30;
      if (s.hideout && canEscape) score += danger ? 20 : 200;
      if (s.bank && !v.banks[L.to]) score += danger ? 0 : 6 + s.bank * 3;
      if (sec.needClothes && s.store) score += 5; if (sec.needHorse && s.stables) score += 4;
      if (L.tk === 's' || L.tk === 't') score -= 1; if (L.tk === 'b') score -= reveal ? 4 : 1; if (sec.mount && L.tk !== 'h' && L.tk !== 'b') score -= 3;
      out.set(L.to, { to: L.to, tk: L.tk, mode: L.mode, via: L.via, rank, kind, score, danger, text: `${nm(L.to)} ${BY[L.tk === 'b' ? 'b' : L.mode]}: ${tags.join(' · ')}` });
    }
    return [...out.values()].sort((a, b) => b.score - a.score || a.to - b.to);
  }
  function lawOptions(v, pi) {
    const P = JJ.possible(v), me = v.pieces[pi], others = lawIdx(v).filter(i => i !== pi).map(i => v.pieces[i].pos), out = new Map();
    for (const L of JJ.lawLegs(v, pi)) {
      const prev = out.get(L.to), rank = 'whst'.indexOf(L.tk); if (prev && prev.rank <= rank) continue;
      const here = P.get(L.to) || 0; let cov = 0, covW = 0;
      for (const [x, w] of P) if (D[L.to][x] <= 1 && !others.some(o => D[o][x] <= 1)) { cov++; covW += w; }
      let near = 0, dmin = 99; for (const [x] of P) { if (D[L.to][x] <= 1) near++; if (D[L.to][x] < dmin) dmin = D[L.to][x]; }
      const left = L.tk === 'w' ? 'free' : `${WORD[L.tk]} ticket (${me.tickets[L.tk] - 1} left)`;
      const real = here >= 0.1 || (here > 0 && P.size <= 10), kind = real ? 'catch' : near ? 'cover' : 'far';
      const score = here * 100 + covW * 40 + near * 0.5 - 0.3 * Math.min(dmin, 10) - (L.tk === 't' ? 1.2 : L.tk === 's' ? 0.8 : L.tk === 'h' ? 0.4 : 0); // far from them all: close in
      const what = real ? `he could be here (${oneIn(here)})` : `${near} of ${plural(P.size, 'possible stop')} within one ride${here > 0 ? ', this one too' : ''}`;
      out.set(L.to, { to: L.to, tk: L.tk, via: L.via, rank, kind, score, here, near, dmin, text: `${nm(L.to)} ${BY[L.tk]}: ${what} · ${left}` });
    }
    return [...out.values()].sort((a, b) => b.score - a.score || a.to - b.to);
  }

  // ---------- intents: what the bot lawmen will likely do next ----------
  // from the engine's own lawman bot on the public view (no secret, no personalities): [{ pi, from, to, tk, via, text }]
  function intents(v, side, bots) {
    if (!v || v.phase !== 'play') return [];
    const pub = hasSecret(v) ? JJ.strip(v) : v, out = [];
    for (const i of lawIdx(pub)) {
      const pl = pub.players.find(p => p.pieces.includes(i));
      if (bots ? !bots.includes(i) : !(pl && pl.bot)) continue;
      let a = JJ.lawBot(pub, i);
      if (a && a.t === 'cop') { const p2 = JJ.clone(pub); p2.cops = Object.assign({}, p2.cops, { round: p2.slot }); a = JJ.lawBot(p2, i); } // his ride, after any officer he hides
      if (!a || a.t === 'stay') { out.push({ pi: i, from: pub.pieces[i].pos, to: null, tk: null, text: 'stays put (nowhere to ride)' }); continue; }
      const P = JJ.possible(pub), why = (P.get(a.to) || 0) > 0 ? (sideOf(side) === 'j' ? ': the posse thinks you could be there' : ': he could be there') : '';
      out.push({ pi: i, from: pub.pieces[i].pos, to: a.to, tk: a.tk, via: a.via, text: `${a.tk === 'w' ? 'walks' : 'rides ' + BY[a.tk]} to ${nm(a.to)}${why}` });
    }
    return out;
  }

  // ---------- what to do next ----------
  // [{ pri, k, text, to?, tab?, target? }] most useful first. to: a stop to fly to; target: a CSS selector to light up.
  function advice(v, side, opts) {
    side = sideOf(side); opts = opts || {};
    const out = [], add = (pri, k, text, o) => out.push(Object.assign({ pri, k, text }, o || {}));
    if (!v || v.phase !== 'play') return out;
    if (side === 'j') jesseAdvice(v, add, opts); else posseAdvice(v, add, opts);
    return out.sort((a, b) => b.pri - a.pri);
  }
  function jesseAdvice(v, add, opts) {
    if (!hasSecret(v)) return;
    const sec = v.secret, T = v.pieces[0].tickets, reach = lawReach(v), have = JJ.carried(v), canEscape = have >= v.opts.lootGoal, nx = JJ.nextRank(have);
    if (v.turn !== 0) {
      const near = nearestLaw(v, sec.pos), r = reach.get(sec.pos);
      add(50, 'wait', r ? `The posse is riding. ⚠ ${short(v, r[0])} could reach your stop now` : `The posse is riding. Nearest lawman: ${short(v, near.i)}, ${plural(near.d, 'move')} away`, { to: sec.pos });
      return;
    }
    const all = jesseOptions(v, {}), safe = all.filter(o => !o.danger), best = safe[0] || all[0];
    const ride = o => `${BY[o.tk === 'b' ? 'b' : o.mode]} to ${nm(o.to)}`;
    if (canEscape) {
      const h = all.find(o => STOP[o.to].hideout);
      const rk = JJ.rankOf(have).name, more = nx ? ` (or rob more first: ${nx.need} more bag${nx.need > 1 ? 's' : ''} make it ${nx.rank.name})` : '';
      if (h) add(h.danger ? 100 : 93, 'escape', `Ride ${ride(h)}: your hideout. You get away with ${plural(have, 'bag')}: ${rk}${h.danger ? '' : more}`, { to: h.to });
      else { const hd = JJ.HIDEOUTS.map(x => ({ x, d: D[sec.pos][x] })).sort((a, b) => a.d - b.d)[0]; add(83, 'hideout', `You carry ${plural(have, 'bag')} (${rk}): the hideout at ${STOP[hd.x].name} is ${plural(hd.d, 'move')} away`, { to: hd.x }); }
    }
    if (!safe.length && all.length) {
      const fc = freshChecklist(v, false);
      if (fc.ok) add(92, 'fresh', `Every ride lands within a lawman's reach: use a Double ride (${T.f} left): on foot plus one other ride`, { target: '#freshBtn' });
      else if (T.b > 0) add(90, 'risk', `Every ride lands within a lawman's reach. A back trail (${T.b} left) takes you to a nearby town the posse can't follow`, { target: '#backBtn' });
      else add(90, 'risk', `Every ride lands within a lawman's reach. ${ride(best)} keeps you furthest away`, { to: best.to });
    } else if (reach.get(sec.pos)) add(91, 'danger', `⚠ ${short(v, reach.get(sec.pos)[0])} can reach your stop next move. Ride away: ${plural(safe.length, 'ride')} of yours ${safe.length === 1 ? 'is' : 'are'} safe`, { to: best && best.to });
    if (JJ.isReveal(v, v.slot) && safe.length) {
      const far = safe.slice().sort((a, b) => (nearestLaw(v, b.to) || { d: 0 }).d - (nearestLaw(v, a.to) || { d: 0 }).d)[0], d = nearestLaw(v, far.to).d;
      add(88, 'show', `Round ${v.slot}: you show yourself after this ride. ${nm(far.to)} is ${plural(d, 'move')} from the posse`, { to: far.to });
    }
    {
      const bank = safe.filter(o => STOP[o.to].bank && !v.banks[o.to] && (nearestLaw(v, o.to) || { d: 9 }).d >= 2).sort((a, b) => STOP[b.to].bank - STOP[a.to].bank)[0];
      if (bank) { const n2 = have + JJ.bankBags(bank.to), rk2 = JJ.rankOf(n2); add(84, 'rob', `Rob the bank at ${STOP[bank.to].name}: +${plural(JJ.bankBags(bank.to), 'bag')} (${n2} carried${n2 < v.opts.lootGoal ? `, ${v.opts.lootGoal} open the hideouts` : ''}${rk2.id !== JJ.rankOf(have).id ? `: ${rk2.name}` : ''}), and no lawman can reach it next move`, { to: bank.to }); }
    }
    // bribes (Andy, Dec 14): what a bag buys here, when it would really help
    const bc = JJ.bribeChoices(v).filter(c => c.ok), has = k => bc.some(c => c.kind === k);
    if (has('hide') && JJ.isReveal(v, v.slot) && !sec.hide) add(87, 'bribe', `Round ${v.slot}: you show yourself after this ride. Pay a friend to hide you (${plural(JJ.BRIBES.hide.cost, 'bag')}): no wanted poster, but a rumour names a town near you`, { target: '#bribe-hide' });
    if (!safe.length && all.length) {
      for (const k of ['train', 'stage']) if (has(k) && sec.needClothes) { const m = k === 'train' ? 't' : 's', v2 = JJ.dryBribe(v, k), ok2 = jesseOptions(v2, {}).filter(o => !o.danger && o.mode === m)[0]; if (ok2) { add(91, 'bribe', `Recognized, and every ride is in reach. Buy a ${JJ.BRIBES[k].short} here (1 bag): the agent looks the other way and ${BY[m]} to ${nm(ok2.to)} is safe`, { target: '#bribe-' + k }); break; } }
      if (has('horse')) add(89, 'bribe', `Every ride lands in reach: buy a horse here (1 bag, nobody tells the posse) and ride up to two trails`, { target: '#bribe-horse' });
    }
    if (sec.needClothes) {
      const o = safe.find(x => STOP[x.to].store), n = nearestOf(sec.pos, STORES);
      add(80, 'clothes', o ? `Get new clothes at ${nm(o.to)}, one safe ride: until then no train or stagecoach` : `Recognized: head for new clothes. The nearest store is ${nm(n.id)}, ${plural(n.d, 'trail')} away. Until then no train or stagecoach`, { to: o ? o.to : n.id });
    }
    if (STOP[sec.pos].stables && JJ.horseNeed(sec)) add(86, 'horse', sec.mount ? `Stables here: steal a new horse (free, but witnesses report it) or buy one (1 bag, nobody tells): the posse knows your horse` : `Stables here: steal a horse (free, but witnesses report it near ${STOP[JJ.REGION[sec.pos]].name}) or buy one (1 bag, nobody tells). On foot you only walk one trail`, { target: '#stealBtn' });
    else if (!sec.mount) { const n = nearestOf(sec.pos, STABLES); add(79, 'horse', `🚶 On foot: no horse rides. The nearest stables are ${nm(n.id)}, ${plural(n.d, 'trail')} away: steal or buy a horse there`, { to: n.id }); }
    else if (sec.needHorse) {
      const o = safe.find(x => STOP[x.to].stables), n = nearestOf(sec.pos, STABLES);
      add(78, 'horse', o ? `Your horse is known: ride to the stables at ${nm(o.to)} (one safe ride) and change horses next turn` : `Your horse is known: horse rides show a direction. The nearest stables are ${nm(n.id)}, ${plural(n.d, 'trail')} away`, { to: o ? o.to : n.id });
    }
    if (best) { const near = nearestLaw(v, best.to); add(60, 'ride', `Ride ${ride(best)}: ${best.danger ? 'the furthest you can get' : `${plural(near.d, 'move')} from the nearest lawman, ${short(v, near.i)}`}`, { to: best.to }); }
    if (!canEscape && !have && v.slot > v.opts.rounds / 2 && freeBanks(v).length) add(40, 'loot', `No loot yet: staying free to round ${v.opts.rounds} also wins (Got away with his skin). Every bag you carry out ranks your getaway higher`, {});
  }
  function posseAdvice(v, add, opts) {
    const P = JJ.possible(v), n = P.size, mine = opts.mine || [], last = v.log[v.log.length - 1];
    const lastTxt = last ? `He ${last.tk === 'b' ? 'took a back trail' : last.tk === 'w' ? 'went on foot' : 'took a ' + WORD[last.tk]} last${last.dir != null ? `, heading ${JJ.DIRS[last.dir]}` : ''}` : 'He hasn\'t ridden yet';
    const pi = v.turn;
    if (pi === 0 || !mine.includes(pi)) {
      add(50, 'wait', pi === 0 ? `Jesse is riding. ${lastTxt}: ${plural(n, 'stop is', 'stops are')} possible` : `${v.pieces[pi].short} is riding. ${plural(n, 'stop is', 'stops are')} possible`, {});
      return;
    }
    const opts2 = lawOptions(v, pi), best = opts2[0], me = v.pieces[pi];
    if (!best) return;
    if (best.here >= 0.2 || (best.here > 0 && n <= 6)) add(100, 'catch', `${lastTxt}: ${plural(n, 'stop is', 'stops are')} possible. Ride ${BY[best.tk]} to ${nm(best.to)}: he could be there (${oneIn(best.here)})`, { to: best.to });
    else if (!best.near) add(80, 'net', `${lastTxt}: ${plural(n, 'stop is', 'stops are')} possible, none of them one ride from ${me.short}. Close in: ride ${BY[best.tk]} to ${nm(best.to)}, ${plural(best.dmin, 'move')} from the nearest of them`, { to: best.to });
    else add(80, 'net', `${lastTxt}: ${plural(n, 'stop is', 'stops are')} possible. Ride ${BY[best.tk]} to ${nm(best.to)}: ${best.near} of them ${best.near === 1 ? 'is' : 'are'} within one ride`, { to: best.to });
    if (JJ.isReveal(v, v.slot)) {
      const hub = opts2.filter(o => ADJ.t[o.to].length || ADJ.s[o.to].length)[0];
      if (hub) add(85, 'show', `He shows himself on his next ride (round ${v.slot}). ${nm(hub.to)} is a station: from there you reach far`, { to: hub.to });
    }
    const rum = last && last.rum && last.slot >= v.slot - 1 ? last : null;
    if (rum) add(83, 'rumour', `Rumour from round ${rum.slot}: money changed hands near ${STOP[rum.rum].name}. He paid a bribe there before he rode, so he started that round near it. ${plural(n, 'stop is', 'stops are')} possible`, { to: rum.rum });
    const cm = JJ.carryMax(v);
    if (cm >= v.opts.lootGoal - 1 && cm > 0) {
      let hd = null; for (const h of JJ.HIDEOUTS) { let jd = 9; for (const [x] of P) jd = Math.min(jd, D[x][h]); const ld = Math.min(...lawIdx(v).map(i => D[v.pieces[i].pos][h])); if (!hd || jd < hd.jd) hd = { h, jd, ld }; }
      if (hd && hd.ld > hd.jd - 1) add(82, 'hideout', `He could carry ${cm} of the ${v.opts.lootGoal} bags a hideout needs: guard the hideout at ${STOP[hd.h].name}. ${hd.jd ? `He could be ${plural(hd.jd, 'move')} from it` : 'He could be right there'}`, { to: hd.h });
    }
    if (!me.tickets.h && !me.tickets.s && !me.tickets.t) add(70, 'tickets', `${me.short} has no tickets left: on foot only. Robberies give every lawman new ones`, {});
  }

  // ---------- cards on hover and tap ----------
  // { title, sub, lines: [], status?, intent? }
  function stopCard(v, id, side, its) {
    const s = STOP[id]; if (!s) return null; side = sideOf(side);
    const kinds = [s.town ? 'town' : null, s.rail ? 'train station' : null, s.stage ? 'stage station' : null, s.landing ? 'riverboat landing' : null, s.hideout ? 'hideout' : null].filter(Boolean);
    const lines = [], ways = [`${plural(ADJ.h[id].length, 'trail')}`, ADJ.s[id].length ? `${plural(ADJ.s[id].length, 'stage road')}` : null, ADJ.t[id].length ? `${plural(ADJ.t[id].length, 'rail line')}` : null, ADJ.r[id].length ? 'the riverboat' : null].filter(Boolean);
    lines.push(`From here: ${ways.join(', ')}.`);
    if (s.bank) lines.push(v.banks[id] ? `🏦 Bank: robbed in round ${v.banks[id]}.` : `🏦 Bank: ${plural(JJ.bankBags(id), 'bag')} of loot. Robbing it posts a reward for the posse.`);
    if (s.bank && !v.banks[id]) { const n = side === 'l' && v.lsec ? JJ.copsAt(v, id) : null; lines.push(n ? `🕵 ${plural(n, 'hidden officer')} wait here: a robbery springs the trap and is caught on ${JJ.caughtFrom(n)}–6 (used up either way).` : side === 'l' ? '🎲 No officers of yours here: a robbery only risks a 6 (the town marshal drives him off with nothing).' : `🎲 Only hidden officers catch a robber (${plural(JJ.copsWaiting(v), 'officer')} waiting somewhere); with none here, a 6 only drives you off with nothing.`); }
    if (side === 'j' && hasSecret(v)) lines.push(`🌲 Back trails from here (only outlaws know them): ${JJ.BACK[id].map(nm).join(', ')}.`);
    if (s.store) lines.push('🧥 General store: Jesse gets new clothes here.');
    if (s.stables) lines.push('🐎 Stables: an outlaw on foot (or on a horse the posse knows) can steal a horse here (witnesses report it) or buy one (1 bag, nobody tells).');
    if (s.hideout) lines.push(`🏁 Hideout: with ${v.opts.lootGoal} bags of loot, Jesse escapes here.`);
    if (side === 'j' && v.opts.bribes !== false) { const b = JJ.BRIBE_KINDS.filter(k => k !== 'hide' && JJ.BRIBES[k].ok(id)); if (b.length) lines.push(`💵 Bribe here: ${b.map(k => `${JJ.BRIBES[k].short} (${plural(JJ.BRIBES[k].cost, 'bag')})`).join(', ')}. Start your turn here to pay.`); }
    const law = lawIdx(v).find(i => v.pieces[i].pos === id);
    if (law) lines.push(`${v.pieces[law].name} is here.`);
    if (v.phase === 'play') {
      if (side === 'j' && hasSecret(v)) {
        if (v.secret.pos === id) lines.push('You are here.');
        const r = lawReach(v).get(id); lines.push(r ? `⚠ ${r.map(i => short(v, i)).join(' and ')} can reach it next move.` : 'No lawman can reach it next move.');
      } else if (side === 'l') {
        const P = JJ.possible(v), w = P.get(id) || 0;
        lines.push(w > 0 ? `He could be here (${oneIn(w)}).` : `He can't be here (from his log and your moves).`);
      }
      const go = (its || []).filter(x => x.to === id); for (const x of go) lines.push(`${v.pieces[x.pi].short} will likely ride here next.`);
    }
    return { title: nm(id), sub: kinds.length ? kinds.join(' · ') : 'a crossing on the trails', lines };
  }
  function pieceCard(v, i, side, its) {
    side = sideOf(side);
    if (i === 0) {
      if (side !== 'j' || !hasSecret(v)) { const st = jesseStatus(v); return { title: 'Jesse James', sub: 'the outlaw', lines: ['Nobody sees him, except in the gold rounds of his log.'], status: st }; }
      return { title: 'Jesse James (you)', sub: `on ${nm(v.secret.pos)}`, lines: ['Only you can see this rider. The posse sees your travel log, never your stop.'], status: jesseStatus(v) };
    }
    const p = v.pieces[i], pl = v.players.find(q => q.pieces.includes(i)), it = (its || []).find(x => x.pi === i);
    return { title: p.name, sub: `${pl && pl.bot ? 'a bot lawman' : pl ? pl.name : ''} · on ${nm(p.pos)}`, lines: [JJ.LAWMEN[i - 1] ? JJ.LAWMEN[i - 1].blurb : ''], status: lawStatus(v, i), intent: it ? it.text : null };
  }

  // ---------- the flows, in words ----------
  // before: { tk: [{h,s,t,b,f}] per piece, loot } as shown on screen before this beat. Returns { text, d: [{pi,k,n}], loot }
  function flowOf(e, before, side, v) {
    side = sideOf(side); const T = before.tk, out = { text: null, d: [], loot: 0 };
    if (e.kind === 'law') {
      if (e.tk === 'w') return out;
      const p = v.pieces[e.piece], a = T[e.piece][e.tk], j = T[0][e.tk];
      out.d.push({ pi: e.piece, k: e.tk, n: -1 }); void j;
      out.text = `${p.short} rode ${BY[e.tk]}: ${WORD[e.tk]} tickets ${a} → ${a - 1}`;
      return out;
    }
    if (e.kind === 'cop') { // a hidden officer (Andy, Dec 18): the lawman pays a stagecoach ticket; where is the posse's secret
      const p = v.pieces[e.piece], k = v.opts.copCost || 's', a = T[e.piece][k]; out.d.push({ pi: e.piece, k, n: -1 });
      out.text = side === 'j' ? `🕵 The posse hid an officer somewhere (${e.n} so far): ${p.short}'s ${WORD[k]} tickets ${a} → ${a - 1}. You'll only know where at a robbery` : `🕵 ${p.short} hid an officer: ${WORD[k]} tickets ${a} → ${a - 1}`;
      return out;
    }
    if (e.kind === 'jesse') {
      const k = e.tk === 'b' ? 'b' : e.tk, bits = [];
      if (e.buy) { const a = T[0][e.buy]; out.d.push({ pi: 0, k: e.buy, n: 1 }); bits.push(`a bought ${WORD[e.buy]} ticket ${a} → ${a + 1}`); }
      if (k === 'b' || k === 's' || k === 't') { const a = T[0][k] + (e.buy === k ? 1 : 0); out.d.push({ pi: 0, k, n: -1 }); bits.push(`${k === 'b' ? 'back trails' : WORD[k] + ' tickets'} ${a} → ${a - 1}`); }
      if (e.double) { const a = T[0].f; out.d.push({ pi: 0, k: 'f', n: -1 }); bits.push(`double rides ${a} → ${a - 1}`); }
      if (!bits.length) return out;
      out.text = side === 'j' ? `You rode ${BY[k]}: ${bits.join(', ')}` : `Round ${e.slot}: Jesse rode ${BY[k]}: his ${bits.join(', ')}`;
      return out;
    }
    if (e.kind === 'rob') { // the robbery beat (e is the jesse event with e.rob)
      if (e.amb || e.bags === 0) return out; // caught in the act: no loot, no reward
      const L = before.loot, n = e.bags || JJ.bankBags(e.rob);
      out.loot = n; for (const i of lawIdx(v)) for (const k of ['h', 's', 't']) if (JJ.REWARD[k]) out.d.push({ pi: i, k, n: JJ.REWARD[k] });
      const nx2 = JJ.nextRank(L + n);
      out.text = side === 'j' ? `+${n} ${n === 1 ? 'bag' : 'bags'} of loot from ${STOP[e.rob].name} (you carry ${L} → ${L + n}: ${JJ.rankOf(L + n).name}${nx2 ? `; ${nx2.need} more for ${nx2.rank.name}` : ''}). The bank posts a reward: every lawman +1 horse ticket`
        : `Reward posted for ${STOP[e.rob].name}: every lawman +1 horse ticket. He has robbed ${L} → ${L + n} bags`;
      return out;
    }
    return out;
  }
  // Jesse's own screen: errands done on this ride (before: { nc, nh } as shown), and being recognized again
  function errandFlow(to, before, seen) {
    const s = STOP[to], out = [];
    if (seen) out.push('⚠ Recognized! Find new clothes (a general store), and change horses at stables (or leave yours)');
    else if (seen === null) out.push('🏚 Your friend hid you: no wanted poster this show-yourself round, and you are not recognized');
    else {
      if (before.nc && s.store) out.push(`🧥 New clothes at ${s.name}: trains and stagecoaches are open again. The posse isn't told`);
      void before.nh;
    }
    return out;
  }
  // "while you were away": the others' moves since your last turn (evs: fx events, newest last), in a few lines
  function away(evs, v, side, mine) {
    side = sideOf(side); mine = mine || []; const L = [];
    const law = evs.filter(e => e.kind === 'law' && !mine.includes(e.piece));
    if (side === 'j') {
      const spent = {}; for (const e of law) if (e.tk !== 'w') spent[e.tk] = (spent[e.tk] || 0) + 1;
      for (const e of law.slice(-4)) L.push(`${v.pieces[e.piece].short} rode ${BY[e.tk]} to ${nm(e.to)}`);
      const ks = Object.keys(spent); if (ks.length) L.push(`🎟 The posse spent ${ks.map(k => plural(spent[k], WORD[k] + ' ticket')).join(', ')}`);
      if (hasSecret(v) && v.phase === 'play') { const near = nearestLaw(v, v.secret.pos); if (near) L.push(`Nearest lawman to your stop now: ${short(v, near.i)}, ${plural(near.d, 'move')} away`); }
    } else {
      for (const e of evs.filter(x => x.kind === 'jesse')) L.push(`Round ${e.slot}: Jesse rode ${BY[e.tk]}${e.dir != null ? `, heading ${JJ.DIRS[e.dir]}` : ''}${e.rob ? `, robbed the bank at ${STOP[e.rob].name}` : ''}${e.shown ? `, seen at ${nm(e.shown)}` : ''}${e.hid ? ', and no poster went up: somebody hid him' : ''}${e.rum ? `. Rumour: money changed hands near ${STOP[e.rum].name}` : ''}`);
      for (const e of law.slice(-3)) L.push(`${v.pieces[e.piece].short} rode ${BY[e.tk]} to ${nm(e.to)}`);
      if (v.phase === 'play' && L.length) L.push(`He could be on ${plural(JJ.possible(v).size, 'stop')} now`);
    }
    return L.slice(-6);
  }

  // ---------- what every button does: hover tips, phone subtitles and the ? sheet (Andy, Dec 12, 2026) ----------
  // "The Chase for Jesse James needs to explain what all the tabs do (on hover is fine). I couldn't tell what the fresh
  // horses or back trails do." Each tip is { title, sub, text, why }: sub is the one line under the button's name, text
  // the full note (what it does, what it costs, what the posse sees), why the reason it can't be used now (or null).
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const reasonOf = c => (c.ok ? null : cap(c.first.replace(/^✗ /, '')));
  const SHORT_WHY = { 'no back trails left': 'None left', 'no double rides left': 'None left', 'the last round: no time for two rides': 'Not on your last round', 'turn it on before your first ride': 'Only before your first ride' };
  function trickTip(v, which, o) {
    o = o || {}; const T = v.pieces[0].tickets;
    if (which === 'back') {
      const c = backChecklist(v), why = reasonOf(c);
      const to = hasSecret(v) ? JJ.BACK[v.secret.pos].map(nm).join(', ') : 'the 3 nearest towns';
      return { title: `Back trail (${T.b})`, why, sub: why ? (SHORT_WHY[c.first.replace(/^✗ /, '')] || why) : o.on ? 'On: tap a dotted trail' : 'A secret trail to a near town',
        text: `A trail only outlaws know, from where you stand to one of the 3 nearest towns (${to}): the dotted black lines on your map. The posse never sees these trails and can't ride them; your log shows a black square, with no direction. You have ${T.b} (each outlaw gets 2).${o.on ? ' It is on: the lit towns are your back-trail rides. Tap it again to turn it off.' : ''}` };
    }
    const c = freshChecklist(v, !!o.firstDone && !o.on), why = reasonOf(c);
    return { title: `Double ride (${T.f})`, why, sub: why ? (SHORT_WHY[c.first.replace(/^✗ /, '')] || why) : o.on ? (o.firstDone ? 'On: now your second ride' : 'On: pick your first ride') : 'On foot + one other ride',
      text: `Two rides this turn: one on foot and one other (horse, stagecoach, train, riverboat or a back trail), in either order. Never two trains, two stagecoaches or two horse rides. Fills two rounds of your log. Uses 1 double ride (you have ${T.f}); each ride still uses its own ticket. Good when every single ride is in a lawman's reach.${o.on ? ' It is on: tap it again to turn it off.' : ''}` };
  }
  // a bribe's button (Andy, Dec 14): its cost on the button, what it buys, and the rumour it starts
  const BRIBE_WHAT = {
    train: 'The station agent sells you a train ticket (+1 train ticket) and looks the other way: you may ride the train from this station this turn even while recognized.',
    stage: 'The stage agent sells you a stagecoach ticket (+1 stagecoach ticket) and looks the other way: you may take the stagecoach from this station this turn even while recognized.',
    horse: 'The stable hand sells you a horse and keeps quiet: you ride up to two trails a turn again, and a horse the posse knew is gone. Nobody reports a horse you paid for (no rumour).',
    hide: 'A friend hides you through your next show-yourself round: no wanted poster goes up, and you are not recognized by it.'
  };
  const RUMOUR_NOTE = 'Every bribe but a bought horse starts a rumour: the posse reads "money changed hands near" the bank town closest to you, so they learn roughly where you started this turn (never which bribe). The bags you spend are gone: they no longer count for the hideout or your rank.';
  const RUMOUR_POSSE = 'A rumour means Jesse paid someone off (a ticket, or a friend to hide him): he started that round somewhere near the town it names (that town is the nearest bank town to where he paid). It cost him at least one bag, so he carries less than he robbed. The red marks and the count already use it.';
  function bribeTip(v, kind, o) {
    o = o || {}; const B = JJ.BRIBES[kind], c = (JJ.bribeChoices(v).find(x => x.kind === kind)) || { ok: false, why: 'not now' }, have = JJ.carried(v);
    const after = have - B.cost, rk = JJ.rankOf(Math.max(0, after)).name;
    return { title: `${B.icon} ${B.name}`, why: c.ok ? null : cap(c.why), sub: o.on ? `Paid: ${plural(B.cost, 'bag')} · tap to take it back` : c.ok ? `Costs ${plural(B.cost, 'bag')} · you carry ${have}` : cap(c.why),
      text: `${BRIBE_WHAT[kind]} Costs ${plural(B.cost, 'bag')} of loot (you carry ${have}; after it ${Math.max(0, after)}, ${rk}${after < v.opts.lootGoal && have >= v.opts.lootGoal ? `: below the ${v.opts.lootGoal} bags a hideout needs` : ''}). Only at ${B.where}, paid before you ride. ${RUMOUR_NOTE}` };
  }
  // ---------- the telegraph and the game log, with tappable places and lawmen (Andy, Dec 14) ----------
  // Lines carry tokens the UI turns into links: [[s:45]] a stop, [[l:2]] a lawman. Everything here comes from the
  // public state, except Jesse's own stops on his own screen (his secret path), so the posse's lines never point at
  // anything hidden.
  const S_ = id => `[[s:${id}]]`, L_ = i => `[[l:${i}]]`;
  function newsItems(v) {
    const out = [];
    const robE = st0 => v.log.find(e => e.rob === st0) || {};
    for (const s of v.sightings) out.push(s.why === 'rob' ? (robE(s.stop).amb ? null : robE(s.stop).roll && robE(s.stop).roll.off ? { slot: s.slot, cat: 'rob', text: `Round ${s.slot}: Jesse tried the bank at ${S_(s.stop)}, but the town marshal drove him off with nothing. He is recognized, and his next ride shows its direction.` } : { slot: s.slot, cat: 'rob', text: `Round ${s.slot}: the bank at ${S_(s.stop)} was robbed (${plural(robE(s.stop).bags != null ? robE(s.stop).bags : JJ.bankBags(s.stop), 'bag')}). A reward went out: every lawman got a horse ticket, and his next ride shows its direction.` }) : { slot: s.slot, cat: 'seen', text: `Round ${s.slot}: Jesse seen at ${S_(s.stop)}. He is recognized: no train or stagecoach until new clothes, and his horse rides show a direction until he changes horses.` });
    for (const e of v.log) {
      if (e.rum) out.push({ slot: e.slot, cat: 'rum', rum: true, text: `Round ${e.slot}: rumour: money changed hands near ${S_(e.rum)}. He paid a bribe before he rode, so he started round ${e.slot} near ${STOP[e.rum].name}.` });
      if (e.hid) out.push({ slot: e.slot, cat: 'seen', text: `Round ${e.slot}: a show-yourself round, but no wanted poster went up: somebody hid him.` });
      if (e.stole) out.push({ slot: e.slot, cat: 'seen', text: `Round ${e.slot}: witnesses: a horse was stolen near ${S_(e.stole)}. He was there at the start of round ${e.slot}, on foot or on a horse you knew, and rides a fresh one now.` });
      if (e.trap) out.push({ slot: e.slot, cat: 'rob', text: `Round ${e.slot}: 📰 Officers sprang a trap at the bank in ${S_(e.rob)}: ${plural(e.trap.n, 'hidden officer')} waiting${e.amb ? `, the die came up ${e.amb.roll} and Jesse was caught in the act` : `, the die came up ${e.roll.roll} and Jesse shot his way out`}. Those officers are used up.` });
      else if (e.roll) out.push({ slot: e.slot, cat: 'rob', text: `Round ${e.slot}: at the bank in ${S_(e.rob)} the die came up ${e.roll.roll}, with no officers waiting${e.roll.off ? ': the town marshal drove him off with nothing' : ''}.` });
    }
    for (let i = out.length - 1; i >= 0; i--) if (!out[i]) out.splice(i, 1);
    out.sort((a, b) => b.slot - a.slot);
    if (v.phase === 'over') out.unshift({ slot: 99, cat: 'end', text: v.reason });
    return out;
  }
  function gameLog(v, side) {
    side = sideOf(side); const out = [], mine = side === 'j' && hasSecret(v) ? v.secret.path : null;
    const BYK = { w: 'on foot', h: 'by horse', s: 'by stagecoach', t: 'by train', b: 'on a back trail', r: 'by riverboat' };
    let round = 0;
    for (const ev of v.plog) {
      if (ev.init) out.push({ slot: 0, text: `The posse rode out: ${ev.init.map((p, k) => `${L_(k + 1)} at ${S_(p)}`).join(', ')}.` });
      else if (ev.j) {
        const e = ev.j; round = e.slot; const at = mine ? (mine.find(p => p.slot === e.slot) || {}).pos : null;
        const bits = [`${side === 'j' && mine ? 'You rode' : 'Jesse rode'} ${BYK[e.tk] || 'somewhere'}${at ? ` to ${S_(at)}` : ''}`];
        if (e.dir != null) bits.push(`heading ${JJ.DIRS[e.dir]}`);
        if (e.rob) bits.push(`robbed the bank at ${S_(e.rob)}`);
        if (e.shown) bits.push(`seen at ${S_(e.shown)}`);
        if (e.hid) bits.push('no poster: somebody hid him');
        if (e.rum) bits.push(`rumour near ${S_(e.rum)}`);
        if (e.stole) bits.push(`a horse stolen near ${S_(e.stole)}`);
        out.push({ slot: e.slot, text: `Round ${e.slot}: ${bits.join(', ')}.` });
      } else if (ev.l) out.push({ slot: round, text: `Round ${round}: ${L_(ev.l)} rode to ${S_(ev.to)}.` });
    }
    if (v.phase === 'over' && v.reveal) out.push({ slot: 99, text: `${v.reason} His trail was opened: he ended at ${S_(v.reveal.pos)}.` });
    return out.reverse();
  }
  const TRAVEL_SEEN = { w: 'a pale on-foot square', h: 'a tan horse square', s: 'a green stagecoach square', t: 'a red train square', r: 'a blue riverboat square' };
  // one way to travel to a stop (the buttons after tapping a stop that several kinds of travel reach)
  function modeTip(v, pi, L) {
    const tk = L.tk, mode = L.mode || L.tk, T = v.pieces[pi].tickets;
    const how = { w: 'one trail, free', h: L.via ? 'two trails' : 'one trail', s: 'along a stage road', t: 'along the rail line', r: 'down the Missouri' }[mode];
    if (pi > 0) return { title: cap(WORD[tk]), sub: tk === 'w' ? 'Free' : `1 ticket (${T[tk]} left)`, why: null, text: tk === 'w' ? 'On foot: free, one trail.' : `${cap(WORD[tk])}, ${how}. Uses 1 of your ${T[tk]} ${WORD[tk]} tickets.` };
    if (tk === 'b') return { title: 'Back trail', sub: `Secret · 1 back trail (${T.b} left)`, why: null, text: `A trail only outlaws know, to one of the 3 towns nearest you. The posse can't see it or ride it; your log shows a black square with no direction. Keeps your horse. Uses 1 back trail.` };
    const dir = v.hot || (mode === 'h' && v.secret && v.secret.needHorse), leaves = v.secret && v.secret.mount && tk !== 'h';
    const sub = tk === 'h' ? 'Your horse · free' : tk === 'w' || tk === 'r' ? (leaves ? 'Free · leaves your horse' : 'Free') : `1 ticket (${T[tk]} left)${leaves ? ' · leaves horse' : ''}`;
    return { title: cap(WORD[mode]), sub, why: null,
      text: `${cap(WORD[mode])}, ${how}.${tk === 's' || tk === 't' ? ` Uses 1 of your ${T[tk]} ${WORD[tk]} tickets.` : ''}${leaves ? ' You leave your horse behind: on foot until you steal or buy another at stables.' : ''} The posse sees ${TRAVEL_SEEN[mode]} in your log${dir ? (v.hot ? ', and its direction (the bank reward is still hot)' : ', and its direction (they know your horse)') : ', not where you went'}.` };
  }
  // the one-time notes for Jesse's tricks, the first time each is in reach in a chase: [{ id, anchor, text }]
  const sec0 = v => v.secret || {};
  function trickNotes(v) {
    if (!hasSecret(v) || v.phase !== 'play' || v.turn !== 0) return [];
    const T = v.pieces[0].tickets, out = [], legs = JJ.jesseLegs(v);
    if (T.b > 0) out.push({ id: 'back', anchor: '#backBtn', text: `Back trail (${T.b}): a secret trail to one of the 3 towns nearest you (the dotted black lines). The posse can't see it or ride it.` });
    if (T.f > 0 && v.slot + 1 <= v.opts.rounds) out.push({ id: 'fresh', anchor: '#freshBtn', text: `Double ride (${T.f}): two rides this turn, one on foot and one other. Turn it on, then pick two rides.` });
    const river = legs.find(L => L.mode === 'r'); if (river) out.push({ id: 'river', anchor: '#hint', text: `The riverboat is in reach (to ${nm(river.to)}): the blue rings. It's free, but you leave your horse at the landing.` });
    const bank = legs.find(L => L.tk !== 'b' && STOP[L.to].bank && !v.banks[L.to]); if (bank) out.push({ id: 'bank', anchor: '#hint', text: `A bank is one ride away: ${nm(bank.to)}. Ride there and pick "rob the bank" for +${STOP[bank.to].bank} loot. The posse learns which bank.${sec0(v).mount && bank.tk !== 'h' ? ' Going by train, stagecoach or on foot leaves your horse behind.' : ''}` });
    if (v.loot >= v.opts.lootGoal) { const h = legs.find(L => STOP[L.to].hideout); if (h) out.push({ id: 'hideout', anchor: '#hint', text: `You have the loot and a hideout is one ride away: ${nm(h.to)}. Ride in and you escape at once.` }); }
    return out;
  }

  // ---------- the guided first game ----------
  // fly: 'me' (Jesse's own stop) or 'cloud' (the stops he could be on); wait: 'act' moves on when you ride
  const TOUR = [
    { side: 'j', id: 'goal', title: 'You are Jesse James', target: '#roundBox', text: 'Stay free to the last round, or rob 3 bags from banks and ride into a hideout. The bags you carry away rank your getaway, from Got away with his skin (0–1) up to Legend of the border (6+). The posse wins if a lawman lands on you or boxes you in.' },
    { side: 'j', id: 'secret', title: 'Only you see him', target: '#riders [data-pi="0"]', fly: 'me', text: 'The dark rider in the ring is you. The posse never sees your stop: they see only how you travelled. Hover or tap a lawman to see where he will likely ride next.' },
    { side: 'j', id: 'log', title: 'Your travel log', target: '#tlog', text: 'Each round adds a square in the colour of your travel. In the gold rounds you <b>show yourself</b>: a wanted poster goes up where you are.' },
    { side: 'j', id: 'travel', title: 'Five ways to ride', target: '#jStatus .tix', text: 'Your <b>horse</b> is free: up to two trails a turn. Walking (one trail) and the <b>riverboat</b> are free too. <b>Stagecoach</b> and <b>train</b> use tickets (you start with 2 and 1). Anything but a horse ride <b>leaves your horse behind</b>: then you walk until stables.' },
    { side: 'j', id: 'banks', title: 'Banks and loot', target: '#jStatus .loot', text: 'End a ride on a bank (🏦) to rob it. Your bags and the next rank show here. But the telegraph tells the posse which bank, each lawman gets a horse ticket, and your next ride shows its direction.' },
    { side: 'j', id: 'recog', title: 'Recognized!', target: '#jStatus .clothes', text: 'Seen (a show-yourself round or a robbery), the law knows your face and horse. New clothes at a general store open trains and stagecoaches again. A new horse at stables (or leaving yours) hides your direction. A red card in your dock says what you still need.' },
    { side: 'j', id: 'tricks', title: 'Your tricks', target: '#backBtn', text: 'Back trail: a secret trail to a near town. Double ride: on foot plus one other. 💵 Bribes buy tickets, a horse or a hiding place. A bank robbery rolls a die: only hidden officers catch you, and a trap springs only once. Hold any button for more.' },
    { side: 'j', id: 'try', title: 'Your first ride', target: '#hint', wait: 'act', text: '<b>Try it now.</b> Tap a lit stop on the map, or one of the best rides listed below the hint, then tap how to go (on a phone this confirms the ride). The ring colour is how you get there: pale on foot, tan horse, green stagecoach, red train, blue riverboat.' },
    { side: 'j', id: 'advice', title: 'The 💡 line', target: '#coachLine', text: 'It suggests a good next move and says why, with the numbers. Tap it to see the place. Turn it off with ✕ or in the ☰ menu. Good luck, outlaw!' },
    { side: 'l', id: 'goal', title: 'Catch Jesse James', target: '#roundBox', text: 'Land a lawman on his stop, or box him in so he can\'t ride, before the last round. If he stays free, or escapes to a hideout with 3 bags of loot, he wins.' },
    { side: 'l', id: 'log', title: 'His travel log', target: '#tlog', text: 'Jesse rides first, in secret. Each round the log shows how he travelled, never where. In the gold rounds he shows himself; an arrow means you know his direction.' },
    { side: 'l', id: 'cloud', title: 'Where he could be', target: '#riders [data-pi="0"]', fly: 'cloud', text: 'His card counts the stops he could be on, worked out from his log and your moves. Fewer stops means the net is closing.', marks: 'The faint red marks on the map are those stops.', noMarks: 'To see them as red marks on the map, turn on <b>Map marks</b> in the ☰ menu (easier).' },
    { side: 'l', id: 'riders', title: 'Your lawmen', target: '#riders [data-pi="1"]', text: 'Each lawman has horse, stagecoach and train tickets; on foot is free. On his move you may also <b>🕵 hide an officer</b> in any unrobbed bank: a stagecoach ticket, and it doesn\'t use his ride (3 a game, one a round). A robbery there is caught on a wider roll.' },
    { side: 'l', id: 'try', title: 'Your first ride', target: '#hint', wait: 'act', text: '<b>Try it now.</b> Tap a lit stop on the map, or a ride from the Best rides list (each says how many of his possible stops it covers), then tap how to go. Every lit stop is a legal ride; the ring colour is the ticket: pale on foot, tan horse, green stagecoach, red train.' },
    { side: 'l', id: 'news', title: 'Banks and sightings', target: '#riders [data-pi="0"]', text: 'A robbed bank gives every lawman free tickets and shows his next two directions. Recognized, he can\'t take a train or stagecoach until new clothes. A <b>rumour</b> ("money changed hands near Liberty") means he paid a bribe near that town. 📜 Reports keeps it all.' },
    { side: 'l', id: 'advice', title: 'The 💡 line', target: '#coachLine', text: 'It suggests a good ride and says why, with the numbers. Hover or tap any stop for its card: it says if he could be there. Good hunting, lawman!' }
  ];
  // o.marks: Map marks are on (the posse's red marks start off: Andy, Dec 12), so the cloud step says what to look at
  const tourFor = (side, o) => TOUR.filter(t => t.side === sideOf(side)).map(t => (t.marks ? Object.assign({}, t, { text: t.text + ' ' + (o && o.marks ? t.marks : t.noMarks) }) : t));

  const NEWS_CATS = [['all', 'All'], ['rob', 'Robberies'], ['seen', 'Sightings'], ['rum', 'Rumours']];
  const API = { wantedCard, NEWS_CATS, bribeTip, BRIBE_WHAT, RUMOUR_NOTE, RUMOUR_POSSE, newsItems, gameLog, view, lawReach, nearestLaw, jesseStatus, lawStatus, rideChecklist, backChecklist, freshChecklist, robChecklist, whyNotRide, rideOptions, trickTip, modeTip, trickNotes, intents, advice, stopCard, pieceCard, flowOf, errandFlow, away, TOUR, tourFor, WORD, BY };
  if (node) module.exports = API; else root.JJHelp = API;
})(typeof window !== 'undefined' ? window : globalThis);
