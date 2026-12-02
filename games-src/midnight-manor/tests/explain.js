// node tests/explain.js [games]: the game explains itself (help.js), checked without a browser.
// - the 💡 advice line in staged states (search here, open a door, try a key here, take a key to a chest, carry a chest
//   home, out the front door, a rival in your room, Grab the Loot, a dropped chest, the front steps, someone else's turn);
// - it reads only this explorer's view: the seed, the decks, the rooms still to come, the others' cards, the chests' key
//   numbers and which hold gold are shuffled, and the advice, intents, cards, checklists and status must not change;
// - every checklist agrees with MM.isLegal over real all-bot games (default 60), for the explorer whose turn it is and
//   for one who is waiting;
// - the resource flows: every card, key and chest gained or lost carries the right numbers, and the words say them;
// - intents: a bot carrying a chest heads where the engine's own bot goes; "while you were away"; the choices side by
//   side are all legal; the tour's steps.
const MM = require('../engine.js'), H = require('../help.js');
const NG = +process.argv[2] || 60;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const info = m => console.log('     ' + m);
const clone = o => JSON.parse(JSON.stringify(o));
const G = (seed, n) => MM.newGame({ seed, players: [{ name: 'Rosa', pet: 'dog' }].concat([1, 2, 3].slice(0, (n || 3) - 1).map(i => ({ name: ['', 'Mittens 🤖', 'Clover 🤖', 'Ember 🤖'][i], bot: true }))) });
const adv = (st, pid) => H.advice(H.view(st, pid == null ? 0 : pid), pid == null ? 0 : pid);
const step = st => MM.apply(st, st.turn, MM.botAction(st, st.turn));
// a game played by the bots until the house has n rooms, then handed to Rosa (seat 0) at the start of her turn
function grown(seed, n) { for (let s = seed; ; s += 1000) { let st = G(s), k = 0; while (st.phase === 'play' && k++ < 4000 && !(st.rooms.length >= n && st.turn === 0 && st.actions === 3 && st.players[0].carrying == null)) st = step(st); if (st.phase === 'play') return st; } }
const roomWith = (st, fn) => st.rooms.find(fn);

// ---------- the advice line, staged ----------
{ // the very first turn in the Foyer: search with a card that fits, else open a door
  const st = G(5); st.turn = 0; st.actions = 3; const me = st.players[0];
  me.hand = ['o:clock', 'o:piano', 'o:bed', 's:pounce', 'o:desk'];
  const a = adv(st)[0];
  ok(a.k === 'search' && a.text === 'Search the Grandfather Clock here with its card: you draw a clue (7 of 7 chests still hidden, no key yet).' && a.obj === 'clock' && a.room === 0, `first turn, a Clock card in the Foyer: "${a.text}"`);
  me.hand = ['o:piano', 'o:bed', 's:pounce', 'o:desk', 'o:globe'];
  const b = adv(st)[0];
  ok(b.k === 'open' && b.text === `Open a door here: 4 in 6 rolls open a new room with new furniture (${st.pile.length} rooms left to find).`, `no card for the Foyer: "${b.text}"`);
  // the odds are the door die's: 4 OPEN faces in 6
  let opened = 0; for (let k = 0; k < 600; k++) { const s = clone(st); s.seed = 7919 * k + 3; const r = MM.apply(s, 0, { t: 'open', side: 'N' }); if (r.lastRoll < 4) opened++; }
  ok(Math.abs(opened / 6 - 66.7) < 7, `"4 in 6" agrees with 600 real door rolls (${Math.round(opened / 6)}% opened)`);
  me.hand.push('s:magnifier'); const c = adv(st)[0];
  ok(c.k === 'magnify' && /^Your 🔍 Magnifying Glass can search the Grandfather Clock here: you draw a clue/.test(c.text), `only a Magnifying Glass fits: "${c.text}"`);
}
{ // a chest here and a key you haven't tried on it
  const st = grown(11, 8), me = st.players[0], room = me.room === 'out' ? 0 : me.room;
  const c = st.chests.find(x => x.state === 'deck'); c.state = 'room'; c.room = room; c.tried = [4, 9]; me.clues = ['key4', 'key7'];
  const a = adv(st)[0];
  ok(a.k === 'try' && a.text === `Try Key #7 on Chest ${c.id + 1} here: each chest opens with 2 of the 10 keys (tried: 4, 9).` && a.chest === c.id, `a chest here, Key #7 untried: "${a.text}"`);
  const chk = H.checklist(H.view(st, 0), 0, { t: 'clue', card: 'key4', chest: c.id });
  ok(!chk.ok && chk.items.some(i => i.text === '✗ Key #4 was already tried on it') && !MM.isLegal(st, 0, { t: 'clue', card: 'key4', chest: c.id }), `Key #4 on it: ${chk.items.map(i => i.text).join(' | ')}`);
}
{ // a chest elsewhere: take the key there
  const st = grown(12, 9), me = st.players[0];
  const far = st.rooms.filter(r => r.id !== me.room).map(r => ({ r, p: MM.pathTo(st, me.room, r.id, true) })).filter(x => x.p && x.p.length >= 2).sort((a, b) => b.p.length - a.p.length)[0];
  const c = st.chests.find(x => x.state === 'deck'); c.state = 'room'; c.room = far.r.id; me.clues = ['key3'];
  st.chests.forEach(x => { if (x !== c && x.state === 'room') { x.state = 'deck'; x.room = null; } }); // the staged chest is the only one in the house
  me.hand = ['s:pounce', 's:pounce', 's:pounce', 's:swap', 's:swap'];
  const a = adv(st)[0];
  ok(a.k === 'goKey' && a.text === `Chest ${c.id + 1} is in the ${MM.TILES[far.r.tile].name}, ${far.p.length} rooms away: take Key #3 there and try it.` && a.room === far.r.id, `a chest ${far.p.length} rooms away: "${a.text}"`);
}
{ // carrying a chest: the way to the Foyer, the actions, Second Wind; then out the door
  const st = grown(13, 9), me = st.players[0];
  const far = st.rooms.map(r => ({ r, p: MM.pathTo(st, r.id, 0, false) })).filter(x => x.p && x.p.length === 3)[0] || st.rooms.map(r => ({ r, p: MM.pathTo(st, r.id, 0, false) })).filter(x => x.p && x.p.length >= 2)[0];
  me.room = far.r.id; const c = st.chests[2]; c.state = 'carried'; c.owner = 0; c.key = 5; me.carrying = 2; for (const o of st.players) if (o.id) o.room = 0;
  me.hand = ['o:clock', 'o:bed', 's:pounce', 'o:desk', 'o:globe'];
  const n = far.p.length, a = adv(st)[0];
  ok(a.k === 'carry' && a.text === `Carry Chest 3 to the Foyer: ${n} rooms away, 3 actions left${n + 1 <= 3 ? ', so out the door this turn' : '. The Foyer is safe from thieves'}.` && a.room === far.p[0], `carrying Chest 3, ${n} rooms out: "${a.text}"`);
  st.actions = 1; me.hand.push('s:sprint'); const b = adv(st)[0];
  ok(n + 1 <= 2 ? /Play Second Wind \(\+2 actions\) to get out this turn/.test(b.text) && b.card === 's:sprint' : /The Foyer is safe/.test(b.text), `1 action left with Second Wind: "${b.text}"`);
  const near = st.rooms.find(r => r.id !== 0 && (MM.pathTo(st, r.id, 0, false) || []).length === 1);
  if (near) { const s1 = clone(st); s1.players[0].room = near.id; s1.actions = 1; const w = adv(s1)[0]; ok(w.k === 'carry' && w.text === 'Carry Chest 3 to the Foyer: 1 room away, 1 action left. Play Second Wind (+2 actions) to get out this turn.' && w.card === 's:sprint', `next to the Foyer, 1 action and Second Wind: "${w.text}"`); }
  st.actions = 3; const o = st.players[1]; o.room = me.room; const d = adv(st)[0];
  ok(d.k === 'danger' && d.text === `⚠ ${o.name.replace(' 🤖', '')} is in this room: a Grab the Loot card could take Chest 3. Keep moving.`, `a rival in your room: "${d.text}"`);
  o.room = 0; me.room = 0; const e = adv(st)[0];
  ok(e.k === 'exit' && e.text === 'Carry Chest 3 out the front door now: it opens outside. 2 of the 7 unopened chests hold gold.', `in the Foyer: "${e.text}"`);
  st.chests[4].state = 'opened'; st.chests[4].gold = false; ok(adv(st)[0].text.endsWith('2 of the 6 unopened chests hold gold.'), 'an opened chest of cobwebs counts: "2 of the 6 unopened"');
}
{ // Grab the Loot, a dropped chest, the front steps, someone else's turn
  const st = grown(14, 8), me = st.players[0], o = st.players[1];
  const r = roomWith(st, x => x.id !== 0); me.room = r.id; o.room = r.id; o.carrying = 1; st.chests[1].state = 'carried'; st.chests[1].owner = 1; st.chests[1].key = 2; me.clues = ['stealT'];
  const a = adv(st)[0];
  ok(a.k === 'grab' && a.text === `${o.name.replace(' 🤖', '')} carries Chest 2 right here: play Grab the Loot to take it and its key.` && !H.checklist(H.view(st, 0), 0, { t: 'clue', card: 'stealT', target: 1 }).missing.length, `Grab the Loot: "${a.text}"`);
  o.room = 0; const g = H.checklist(H.view(st, 0), 0, { t: 'clue', card: 'stealT', target: 1 });
  ok(!g.ok && g.items.some(i => /✗ .+ is in the Foyer: it only works in your own room/.test(i.text)), `the carrier left: ${g.items.filter(i => !i.ok).map(i => i.text).join(' | ')}`);
  const s2 = grown(15, 8), m2 = s2.players[0], d = s2.chests[3], dr = roomWith(s2, x => x.id !== m2.room && MM.pathTo(s2, m2.room, x.id, true));
  d.state = 'dropped'; d.room = dr.id; d.owner = 0; d.key = 1; m2.clues = [];
  const b = adv(s2).find(x => x.k === 'dropped'); const n = MM.pathTo(s2, m2.room, dr.id, true).length;
  ok(!!b && b.text === `Chest 4 waits for you in the ${MM.TILES[dr.tile].name}, ${n} room${n === 1 ? '' : 's'} away: walk in and you pick it up.`, `a dropped chest: "${b && b.text}"`);
  m2.room = 'out'; const c = adv(s2)[0]; ok(c.k === 'enter' && c.text === "You're on the front steps. Tap the Foyer to go back in (1 action, 3 actions left).", `on the front steps: "${c.text}"`);
  s2.turn = 2; const w = adv(s2)[0]; ok(w.k === 'wait' && /^Clover is exploring\. Hover or long-press any room, chest or explorer for its card\.$/.test(w.text), `someone else's turn: "${w.text}"`);
}

// ---------- it reads only this explorer's view ----------
function shuffleHidden(st, pid, k) {
  const s = clone(st), r = n => (((k + 1) * 2654435761 + n * 40503) >>> 0) % 1000 / 1000;
  s.seed = (s.seed ^ 0x5bd1e995 ^ (k * 7919)) | 0;
  s.searchDeck = s.searchDeck.slice().reverse(); s.clueDeck = s.clueDeck.slice().reverse().concat(['cobweb']); s.pile = s.pile.slice().reverse();
  const objs = Object.keys(MM.OBJECTS);
  for (const p of s.players) if (p.id !== pid) { p.hand = p.hand.map((c, i) => 'o:' + objs[Math.floor(r(i) * objs.length)]); p.clues = p.clues.map((c, i) => (r(i + 9) < 0.5 ? 'key' + (1 + Math.floor(r(i + 3) * 10)) : 'passage')); }
  for (const c of s.chests) { if (c.state !== 'opened') c.gold = r(c.id + 20) < 0.3; c.keys = [1 + Math.floor(r(c.id) * 10), 1 + Math.floor(r(c.id + 40) * 10)]; }
  for (const l of s.log) if (l.who !== pid && l.me) l.me = 'secret ' + k;
  return s;
}
function readAll(st, pid) {
  const v = H.view(st, pid), hits = [];
  for (const r of v.rooms) { hits.push({ kind: 'room', data: { room: r.id } }); for (const o of MM.TILES[r.tile].objects) hits.push({ kind: 'obj', data: { room: r.id, obj: o } }); for (const sd of MM.SIDES) if (r.doors[sd] === 'closed') hits.push({ kind: 'door', data: { room: r.id, side: sd } }); }
  for (const c of v.chests) hits.push({ kind: 'chest', data: { chest: c.id } });
  for (const p of v.players) hits.push({ kind: 'pawn', data: { pid: p.id } });
  hits.push({ kind: 'front', data: {} });
  const acts = candidates(st, pid); // the seat's own possible actions: nothing here comes from hidden cards
  return JSON.stringify([H.advice(v, pid), H.intents(v, pid), H.status(v, pid), hits.map(h => H.card(v, pid, h)), acts.map(a => H.checklist(v, pid, a)), H.choices(v, pid)]);
}
{ let same = 0, diff = 0, withInt = 0; const bad = [];
  for (const seed of [21, 22, 23, 24]) for (const me of [0, 1]) {
    let st = G(seed), k = 0;
    while (st.phase === 'play' && k++ < 300) {
      if (k % 3 === 0) {
        const A = readAll(st, me), B = readAll(shuffleHidden(st, me, k), me);
        if (A === B) same++; else { diff++; if (bad.length < 2) { let i = 0; while (A[i] === B[i]) i++; bad.push(A.slice(Math.max(0, i - 80), i + 60) + ' /// ' + B.slice(Math.max(0, i - 80), i + 60)); } }
        if (H.intents(H.view(st, me), me).length) withInt++;
      }
      st = step(st);
    }
  }
  ok(diff === 0 && same > 150 && withInt > 100, `advice, intents, cards, checklists, status and choices read only the explorer's view: the seed, decks, rooms to come, others' cards, chest keys and gold shuffled (${same} states, ${withInt} with intents, ${diff} changed${bad.length ? ': ' + bad.join(' // ') : ''})`);
}

// ---------- checklists agree with MM.isLegal over real games ----------
function candidates(st, pid) {
  const p = st.players[pid], A = [{ t: 'end' }, { t: 'enter' }, { t: 'exit' }, { t: 'resolve', target: null }];
  for (const r of st.rooms) { A.push({ t: 'move', to: r.id }); A.push({ t: 'passage', to: r.id }); }
  for (const s of MM.SIDES) A.push({ t: 'open', side: s });
  const room = p.room === 'out' ? 0 : p.room, objs = Object.keys(MM.OBJECTS);
  for (const o of objs) if (MM.TILES[st.rooms[room].tile].objects.includes(o) || o === objs[st.v % objs.length]) { A.push({ t: 'search', obj: o, card: 'o:' + o }); A.push({ t: 'search', obj: o, card: 's:magnifier' }); }
  for (const c of new Set(p.hand.concat(['s:sprint', 's:swap', 'o:clock']))) A.push({ t: 'rummage', card: c });
  for (const c of ['s:swap', 's:pounce', 's:pickpocket']) for (const o of st.players) A.push({ t: 'play', card: c, target: o.id });
  A.push({ t: 'play', card: 's:sprint' });
  const keys = [...new Set(p.clues.filter(c => c.startsWith('key')).concat(['key1', 'key5']))];
  for (const c of keys) for (const ch of st.chests) A.push({ t: 'clue', card: c, chest: ch.id });
  for (const r of st.rooms) A.push({ t: 'clue', card: 'passage', to: r.id });
  for (const o of st.players) A.push({ t: 'clue', card: 'stealT', target: o.id });
  A.push({ t: 'clue', card: 'pickAll' });
  return A;
}
{ const tally = {}, bad = [], why = {}; let legalSeen = 0; const t0 = Date.now();
  for (let g = 0; g < NG; g++) {
    let st = MM.newGame({ seed: 5000 + g * 31, players: [1, 2, 3, 4].slice(0, 2 + g % 3).map(i => ({ name: 'B' + i, bot: true })) }), k = 0;
    // give the seats more clue cards to play with now and then, so passages, steals and keys meet real states
    while (st.phase === 'play' && k++ < 1500) {
      if (k % 3 === 0) for (const pid of [st.turn, (st.turn + 1) % st.players.length]) {
        const v = H.view(st, pid);
        for (const a of candidates(st, pid)) {
          const c = H.checklist(v, pid, a), legal = MM.isLegal(st, pid, a), t = a.t + (a.t === 'clue' ? ':' + MM.clueKind(a.card) : a.t === 'play' ? ':' + a.card : '');
          tally[t] = tally[t] || [0, 0]; tally[t][c.ok === legal ? 0 : 1]++; if (legal) legalSeen++;
          if (c.ok !== legal && bad.length < 8) bad.push(`${JSON.stringify(a)} legal=${legal}: ${c.items.map(i => i.text).join(', ')}`);
          if (!c.ok) why[t + ':' + c.missing[0]] = (why[t + ':' + c.missing[0]] || 0) + 1;
        }
      }
      if (k % 40 === 0 && st.players[st.turn].clues.length < 4) st.players[st.turn].clues.push(['passage', 'stealT', 'pickAll', 'key' + (1 + k % 10)][k % 4]); // more clue cards in play
      st = step(st);
    }
  }
  const n = Object.values(tally).reduce((s, x) => s + x[0] + x[1], 0), wrong = Object.values(tally).reduce((s, x) => s + x[1], 0);
  info(`checklists against MM.isLegal: ${Object.keys(tally).sort().map(k => `${k} ${tally[k][0]}${tally[k][1] ? '/' + tally[k][1] + ' wrong' : ''}`).join('; ')} (${NG} games, ${Math.round((Date.now() - t0) / 1000)} s)`);
  info(`the first reason given when blocked: ${Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  ok(wrong === 0 && n > 100000 && legalSeen > 10000, `every checklist agrees with MM.isLegal (${n} checks, ${legalSeen} of them legal${bad.length ? '; wrong: ' + bad.join(' / ') : ''})`);
  ok(['move:next', 'open:closed', 'search:card', 'clue:key:new', 'clue:key:chest', 'clue:passage:notFoyer', 'clue:stealT:near', 'play:s:pounce:near', 'exit:foyer', 'turn'].every(r => Object.keys(why).some(k => k.endsWith(r) || k.includes(':' + r))), 'the checklists name real reasons: not next door, a door already open, no card for it, a key already tried, the chest elsewhere, no passage from the Foyer, nobody in your room, not in the Foyer, not your turn');
}
{ // checklist words, with the numbers
  const st = grown(31, 9), me = st.players[0], v = () => H.view(st, 0);
  const far = st.rooms.map(r => ({ r, p: MM.pathTo(st, me.room, r.id, true) })).filter(x => x.p && x.p.length >= 2)[0];
  const m = H.checklist(v(), 0, { t: 'move', to: far.r.id });
  ok(!m.ok && m.items.map(i => i.text).includes(`✗ the ${MM.TILES[far.r.tile].name} is ${far.p.length} rooms away: walk one room at a time`) && m.items[0].text === '✓ your turn' && m.items[1].text === '✓ 3 actions left', `a walk too far: ${m.items.map(i => i.text).join(' | ')}`);
  const obj = MM.TILES[st.rooms[me.room].tile].objects[0]; me.hand = me.hand.filter(c => c !== 'o:' + obj && c !== 's:magnifier');
  const s = H.checklist(v(), 0, { t: 'search', obj, room: me.room });
  ok(!s.ok && s.first === `✗ no ${MM.OBJECTS[obj]} card (or 🔍 Magnifying Glass) in your hand`, `furniture with no card: ${s.items.map(i => i.text).join(' | ')}`);
  const s2 = clone(st); s2.turn = 1; const t = H.checklist(H.view(s2, 0), 0, { t: 'end' });
  ok(!t.ok && t.first === `✗ it is ${s2.players[1].name.replace(' 🤖', '')}'s turn`, `End turn on someone else's turn: ${t.first}`);
  const w = H.whyNot(v(), 0, { t: 'search', obj, room: me.room }); ok(w && w.title === `Can't search the ${MM.OBJECTS[obj]} yet`, `the toast's title: "${w && w.title}"`);
}

// ---------- resource flows ----------
{ let n = 0, handBad = 0, keyBad = 0, chestBad = 0, missing = 0, wordsBad = 0; const ex = {}, kinds = {};
  for (let g = 0; g < 40; g++) {
    let st = MM.newGame({ seed: 8000 + g, players: [1, 2, 3].map(i => ({ name: 'B' + i, bot: true })) }), k = 0;
    while (st.phase === 'play' && k++ < 1500) {
      const views = st.players.map(p => H.view(st, p.id)), seq = st.fx.seq;
      st = step(st);
      const fresh = (st.fxq || []).filter(f => f.seq > seq);
      for (const p of st.players) {
        const a = views[p.id], b = H.view(st, p.id), F = H.flows(a, b, fresh); n += F.length;
        const ap = a.players[p.id], bp = b.players[p.id];
        for (const f of F) { kinds[f.kind] = (kinds[f.kind] || 0) + 1; if (!ex[f.kind] && !f.quiet) ex[f.kind] = f.text; }
        const hf = F.filter(f => f.kind === 'hand');
        if (ap.hand.length !== bp.hand.length || JSON.stringify(ap.hand.slice().sort()) !== JSON.stringify(bp.hand.slice().sort())) { if (hf.length !== 1) missing++; else if (hf[0].total !== bp.hand.length || hf[0].n !== bp.hand.length - ap.hand.length) handBad++; else if (!hf[0].quiet && !hf[0].text.includes(String(bp.hand.length))) wordsBad++; }
        else if (hf.length) handBad++;
        const cf = F.filter(f => f.gauge === 'clues'), dC = bp.clues.length - ap.clues.length;
        const changed = (() => { const m = {}; for (const c of ap.clues) m[c] = (m[c] || 0) - 1; for (const c of bp.clues) m[c] = (m[c] || 0) + 1; return Object.values(m).reduce((s, x) => s + Math.abs(x), 0); })();
        if (cf.length !== changed) missing++; else if (cf.some(f => f.total !== bp.clues.length) || cf.reduce((s, f) => s + f.n, 0) !== dC) keyBad++;
        for (const f of cf.filter(f => f.kind === 'key')) if (f.keys !== bp.clues.filter(c => c.startsWith('key')).length) keyBad++;
        const chf = F.filter(f => f.kind === 'chest');
        if ((ap.carrying == null) !== (bp.carrying == null)) { if (chf.length !== 1) missing++; else if (bp.carrying != null && !chf[0].text.includes(`Chest ${bp.carrying + 1}`)) chestBad++; } else if (chf.length) chestBad++;
        for (const f of fresh) if (f.kind === 'clue' && f.pid === p.id && f.clue === 'chest' && f.chest != null && !F.some(x => x.kind === 'found' && x.text.includes(`Chest ${f.chest + 1}`))) missing++;
      }
    }
  }
  info(`flow kinds: ${Object.entries(kinds).map(([k, v]) => k + ' ' + v).join(', ')}`);
  ok(n > 1500 && missing === 0, `every Search card, clue card and chest gained or lost has its flow (${n} flows, ${missing} missing)`);
  ok(handBad === 0 && keyBad === 0 && chestBad === 0 && wordsBad === 0, `each flow carries the right numbers and the words say the totals (hand ${handBad}, clues ${keyBad}, chests ${chestBad}, words ${wordsBad} wrong)`);
  ok(['key', 'hand', 'chest', 'found'].every(k => ex[k]), `examples: ${Object.values(ex).slice(0, 7).map(t => '"' + t + '"').join(', ')}`);
}

// ---------- intents: from the engine's own bot on what you can see ----------
{ let tot = 0, same = 0, lines = 0, ex = null;
  for (let g = 0; g < 50; g++) {
    let st = MM.newGame({ seed: 300 + g, players: [{ name: 'Rosa' }, { name: 'B1 🤖', bot: true }, { name: 'B2 🤖', bot: true }] }), k = 0;
    while (st.phase === 'play' && k++ < 2000) {
      const cur = st.players[st.turn];
      if (st.turn !== 0 && st.actions === 3 && cur.carrying != null && !cur.slowed) {
        // the line Rosa read on the turn before, and the bot's real first action now (it holds real cards)
        const it = H.intents(H.view(st, 0), 0).find(x => x.pid === cur.id); const real = MM.botAction(st, cur.id);
        tot++; if (it && (real.t === 'exit' ? it.to === 0 || /out the front door/.test(it.text) : real.to === it.to)) same++; lines++; if (!ex && it) ex = it.text;
      }
      st = MM.apply(st, st.turn, MM.botAction(st, st.turn));
    }
  }
  ok(tot >= 20 && same / tot >= 0.9, `a bot carrying a chest goes where its card said, by the engine's own bot (${same} of ${tot}; "${ex}")`);
  const st = G(5); const I = H.intents(H.view(st, 0), 0);
  ok(I.length === 2 && I.every(x => /^Next turn: /.test(x.text) && x.lines.length >= 2), `every bot has an intent on its card: "${I[0].text}" / "${I[0].lines[1]}"`);
  const s2 = clone(st); s2.players[1].bot = false; ok(H.intents(H.view(s2, 0), 0).length === 1, 'people get no intent (they move when they choose)');
}

// ---------- while you were away ----------
{ let st = grown(41, 8); const buf = []; const seq0 = st.fx.seq;
  // Rosa ends her turn; the bots play theirs
  st = MM.apply(st, 0, { t: 'end' });
  while (st.phase === 'play' && st.turn !== 0) { const s0 = st.fx.seq; st = step(st); buf.push(...st.fxq.filter(f => f.seq > s0)); }
  const L = H.away(buf, H.view(st, 0), 0);
  ok(L.length >= 1 && L.length <= 5 && L.every(l => l.length < 120), `Rosa's summary: ${L.join(' / ')}`);
  const fake = [{ kind: 'clue', pid: 1, clue: 'chest', chest: 2, room: 0, seq: 1 }, { kind: 'clue', pid: 2, clue: 'key4', secret: true, room: 0, seq: 2 }, { kind: 'steal', pid: 1, target: 0, seq: 3 }, { kind: 'roll', pid: 2, open: true, room: 1, seq: 4 }];
  const L2 = H.away(fake, H.view(st, 0), 0);
  ok(L2.includes('🧰 Mittens found Chest 3 in the Foyer') && L2.includes('🧤 Mittens swiped a Search card from you') && L2.some(l => /^🚪 1 new room: /.test(l)), `staged: ${L2.join(' / ')}`);
  ok(!L2.join(' ').includes('Key #4') && L2.some(l => /pocketed a clue card/.test(l)), 'a secret find stays secret ("pocketed a clue card", never its key number)');
}

// ---------- choices side by side ----------
{ let n = 0, badC = 0, ex = null;
  for (let g = 0; g < 10; g++) { let st = G(700 + g), k = 0; while (st.phase === 'play' && k++ < 300) { if (st.turn === 0 && k % 2 === 0) { const C = H.choices(H.view(st, 0), 0); n += C.length; for (const c of C) if (!MM.isLegal(st, 0, c.act) || !c.gain || !c.cost) badC++; if (!ex && C.length >= 4) ex = C.map(c => `${c.title} (+ ${c.gain} / − ${c.cost})`); } st = step(st); } }
  ok(n > 200 && badC === 0, `the choices side by side: ${n} listed, every one legal, each with a gain and a cost (${badC} wrong)`);
  info(ex ? ex.slice(0, 3).join(' | ') : 'no example');
}

// ---------- status and cards ----------
{ const st = grown(51, 8), me = st.players[0]; me.clues = ['key3', 'passage', 'passage']; const c = st.chests.find(x => x.state === 'deck'); c.state = 'room'; c.room = st.rooms[1].id;
  const S = H.status(H.view(st, 0), 0).map(x => x.text);
  ok(S[0].startsWith('🐾 Rosa: in the ') && S.some(t => new RegExp(`^🔑 #3: untried on \\d+ chests? \\(.*#${c.id + 1}`).test(t)) && S.some(t => t === '🃏 Secret Passage ×2') && S.some(t => /^🔎 \d+ Search cards: /.test(t)), `status lines: ${S.join(' | ')}`);
  const v = H.view(st, 0), cc = H.card(v, 0, { kind: 'chest', data: { chest: c.id } });
  ok(cc.title === `Chest ${c.id + 1}` && /opens with 2 of the 10 keys/.test(cc.lines[0]) && cc.lines.some(l => /Key|keys new to it|#3/.test(l)), `a chest's card: ${cc.kind}: ${cc.lines.join(' / ')}`);
  const pc = H.card(v, 0, { kind: 'pawn', data: { pid: 1 } }); ok(!!pc.intent && /Holds \d+ Search cards? and \d+ clue cards? \(face down\)/.test(pc.lines[0]), `a bot's card: ${pc.lines[0]} · Next turn: ${pc.intent[0]}`);
  const rc = H.card(v, 0, { kind: 'room', data: { room: 0 } }); ok(rc.title === 'Foyer' && rc.lines.some(l => /^Safe: nobody can grab/.test(l)), `the Foyer's card: ${rc.lines.join(' / ')}`);
}

// ---------- the tour ----------
ok(H.TOUR.length >= 6 && H.TOUR.length <= 10 && H.TOUR.every(t => t.id && t.title && t.target && t.text.length > 60 && t.text.length < 400), `the tour has ${H.TOUR.length} steps, each with a title, a target and a short text`);
ok(H.TOUR.filter(t => t.wait === 'act').length === 1 && /Try it now/.test(H.TOUR.find(t => t.wait === 'act').text), 'one step says "Try it now" and waits for a real action');
ok(['goal', 'actions', 'door', 'search', 'clues', 'chests', 'out', 'others', 'help'].join() === H.TOUR.map(t => t.id).join(), 'the steps follow DESIGN.md: the goal, 3 actions, open a door (try it), Search cards, clue cards, chests and keys, out the front door, the others, help as you play');
ok(/2 of the 7 chests/.test(H.TOUR[0].text) && /2 of the 10 keys/.test(H.TOUR.find(t => t.id === 'chests').text), 'it says only 2 of 7 chests hold gold, and each opens with 2 of the 10 keys');

// ---------- short lines; nothing changed ----------
{ let longest = ''; for (const seed of [61, 62, 63]) { let st = G(seed), k = 0; while (st.phase === 'play' && k++ < 400) { for (const pid of [0, 1]) for (const x of H.advice(H.view(st, pid), pid)) if (x.text.length > longest.length) longest = x.text; st = step(st); } }
  ok(longest.length <= 180, `advice lines stay short (longest ${longest.length}: "${longest}")`); }
{ const st = grown(71, 8), before = JSON.stringify(st), v = H.view(st, 0); H.advice(v, 0); H.intents(v, 0); H.status(v, 0); H.choices(v, 0); for (const a of candidates(st, 0)) H.checklist(v, 0, a);
  ok(JSON.stringify(st) === before && JSON.stringify(v) === JSON.stringify(H.view(st, 0)), 'help.js reads the state and its view and never changes them'); }

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
