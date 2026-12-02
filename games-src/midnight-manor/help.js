/* Midnight Manor: the game explains itself. Pure functions over one explorer's view, shared by the UI and the tests.
 * They never change the state, and they read only what that explorer may see: their own Search and clue cards, how
 * many cards the others hold (never which), where everyone is, the house, the chests' public marks (found, carried,
 * the keys tried). Never the decks, the seed, the tiles still to come, the chests' key numbers or which hold gold.
 * - view: that seat's view (the same shape as the state, so MM.legal and MM.pathTo run on it);
 * - status: one line for each thing you own (your explorer, your chest, your keys, your Search cards);
 * - checklist: why an action can't be done, each item ✓ or ✗ with its numbers (it agrees with MM.isLegal);
 * - intents: what a bot explorer will likely do next turn, from the engine's own bot on what you can see;
 * - card: the hover / tap card of any room, door, piece of furniture, chest or explorer;
 * - advice: the 💡 "what to do next" line, most useful first;
 * - flows: every card, key, chest and action you gained or lost, with the running totals;
 * - away: the "while you were away" summary of the others' turns;
 * - choices: what you can do right now, side by side, with what each gives and costs;
 * - TOUR: the guided first game. */
(function (root) {
  'use strict';
  const MM = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.MM;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const clone = o => JSON.parse(JSON.stringify(o));
  const sortA = a => a.sort((x, y) => y.pri - x.pri);
  const NUM_CHESTS = 7, NUM_KEYS = 10, NUM_GOLD = 2;
  const OPEN_FACES = 4; // the door die: 4 faces OPEN, 2 STUCK
  const bare = n => String(n || '').replace(' 🤖', '');
  const SIDE_WORD = { N: 'back', E: 'right', S: 'front', W: 'left' };
  const FLOOR_WORD = ['cellar', 'ground floor', 'upper floor'];
  const an = s => (/^[AEIOU]/.test(s) ? 'an ' : 'a ') + s;
  const objName = o => MM.OBJECTS[o];

  // ---------- the view: one explorer's side of the table ----------
  function view(st, pid) {
    const mine = p => p.id === pid;
    return {
      me: pid, gid: st.gid, v: st.v, phase: st.phase, round: st.round, turn: st.turn, actions: st.actions,
      pending: st.pending ? { kind: st.pending.kind } : null, winner: st.winner,
      players: st.players.map(p => ({ id: p.id, name: p.name, pet: p.pet, bot: p.bot, room: p.room, carrying: p.carrying, slowed: p.slowed || 0,
        hand: mine(p) ? p.hand.slice() : p.hand.map(() => '?'), clues: mine(p) ? p.clues.slice() : p.clues.map(() => '?') })),
      rooms: clone(st.rooms), passages: st.passages.slice(),
      chests: st.chests.map(c => MM.publicChest(c)),
      roomsLeft: st.pile.length,
      log: st.log.map(l => ({ t: l.t, who: l.who, r: l.r, me: l.who === pid ? l.me : undefined }))
    };
  }
  const meOf = v => v.players[v.me];
  const rn = (v, id) => MM.roomName(v, id);
  const theRoom = (v, id) => (id === 'out' ? 'the front steps' : 'the ' + rn(v, id));
  // rooms between two places: 0 here, null when there's no way yet. Chests can't go through secret passages.
  function steps(v, from, to, carrying) {
    if (from === to) return 0;
    const path = MM.pathTo(v, from, to, !carrying);
    return path ? path.length : null;
  }
  const away = (n, where) => (n === 0 ? 'here' : n == null ? 'no open way there yet' : `${plural(n, 'room')} away`);
  const keysOf = p => p.clues.filter(c => /^key\d+$/.test(c)).map(MM.keyNum).sort((a, b) => a - b);
  const objCards = p => new Set(p.hand.filter(c => c.startsWith('o:')).map(c => c.slice(2)));
  const unopened = v => v.chests.filter(c => c.state !== 'opened').length;
  const hidden = v => v.chests.filter(c => c.state === 'deck').length;
  const objectsIn = (v, id) => (id === 'out' ? [] : MM.TILES[v.rooms[id].tile].objects);
  const closedDoors = (v, id) => (id === 'out' ? [] : MM.SIDES.filter(s => v.rooms[id].doors[s] === 'closed'));
  const untriedKeys = (p, c) => keysOf(p).filter(n => !c.tried.includes(n));
  const goldLine = v => `${NUM_GOLD} of the ${unopened(v)} unopened chests hold gold`;

  // ---------- status: one line for each thing you own ----------
  function status(v, pid) {
    const p = v.players[pid], out = [];
    if (!p) return out;
    out.push({ k: 'me', level: 'ok', text: `🐾 ${bare(p.name)}: in ${theRoom(v, p.room)}${v.turn === pid && v.phase === 'play' ? ` · ${plural(v.actions, 'action')} left` : ''}${p.slowed ? ' · jumpy: 1 action less next turn' : ''}` });
    if (p.carrying != null) {
      const d = steps(v, p.room, 0, true), rivals = v.players.filter(o => o.id !== pid && o.room === p.room && !MM.safe(v, p));
      out.push({ k: 'chest', level: rivals.length ? 'danger' : 'ok', text: `🧰 Chest ${p.carrying + 1}: ${p.room === 0 ? 'in the Foyer, out the front door next' : `the Foyer is ${away(d)}`}${rivals.length ? ` · ⚠ ${bare(rivals[0].name)} is in this room` : ''}` });
    }
    const dropped = v.chests.find(c => c.state === 'dropped' && c.owner === pid);
    if (dropped && p.carrying == null) out.push({ k: 'chest', level: 'warn', text: `🧰 Chest ${dropped.id + 1} waits for you in ${theRoom(v, dropped.room)}, ${away(steps(v, p.room, dropped.room, false))}` });
    const ks = keysOf(p);
    if (ks.length) {
      const found = v.chests.filter(c => c.state === 'room'), fits = found.filter(c => untriedKeys(p, c).length);
      out.push({ k: 'keys', level: 'ok', text: `🔑 ${ks.map(n => '#' + n).join(', ')}: ${fits.length ? `untried on ${plural(fits.length, 'chest')} (${fits.map(c => '#' + (c.id + 1)).join(', ')})` : found.length ? 'tried on every chest out' : 'no chest found yet'}` });
    }
    const others = p.clues.filter(c => !/^key\d+$/.test(c)), cnt = {}; for (const c of others) cnt[c] = (cnt[c] || 0) + 1;
    if (others.length) out.push({ k: 'clues', level: 'ok', text: `🃏 ${Object.keys(cnt).map(c => MM.cardName(c) + (cnt[c] > 1 ? ' ×' + cnt[c] : '')).join(', ')}` });
    const objs = objCards(p), built = new Set(); for (const r of v.rooms) for (const o of MM.TILES[r.tile].objects) built.add(o);
    const here = objectsIn(v, p.room).filter(o => objs.has(o)), fit = [...objs].filter(o => built.has(o));
    out.push({ k: 'hand', level: 'ok', text: `🔎 ${plural(p.hand.length, 'Search card')}: ${here.length ? `${here.map(objName).join(' and ')} here` : fit.length ? `${plural(fit.length, 'card')} match${fit.length === 1 ? 'es' : ''} rooms already built` : 'none match a room built so far'}${p.hand.includes('s:magnifier') ? ' · 🔍 searches anything' : ''}` });
    return out;
  }

  // ---------- checklists: why an action can't be done ----------
  function done(items) { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; }
  // act: an engine action ({ t, ... }). UI taps may add { room } (the room the door or furniture is in) or leave out the
  // card of a search or a key; the list then says what is missing. For engine-shaped actions it agrees with MM.isLegal.
  function checklist(v, pid, act) {
    const items = [], add = (key, ok, text) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : '✗ ') + text });
    const p = v.players[pid];
    if (!p) { add('seat', false, 'you are watching this game'); return done(items); }
    if (v.phase !== 'play') { add('over', false, 'the game is over'); return done(items); }
    add('turn', v.turn === pid, v.turn === pid ? 'your turn' : `it is ${bare(v.players[v.turn].name)}'s turn`);
    if (v.pending) {
      if (act.t !== 'resolve') { add('pending', false, 'first choose an explorer for the card you drew'); return done(items); }
      const ts = v.players.filter(o => o.id !== pid && o.room !== 'out' && o.room !== p.room);
      if (act.target == null) add('target', !ts.length, ts.length ? 'pick one of the explorers' : 'nobody to reach');
      else add('target', ts.some(o => o.id === act.target), `${bare((v.players[act.target] || {}).name)} is somewhere you can reach`);
      return done(items);
    }
    if (act.t === 'resolve') { add('pending', false, 'there is nothing to choose right now'); return done(items); }
    if (act.t === 'end') return done(items);
    add('actions', v.actions > 0, v.actions > 0 ? `${plural(v.actions, 'action')} left` : 'no actions left this turn');
    if (p.room === 'out') { add('inside', act.t === 'enter', act.t === 'enter' ? 'you are on the front steps' : 'you are on the front steps: step back into the Foyer first'); return done(items); }
    if (act.t === 'enter') { add('outside', false, 'you are already inside'); return done(items); }
    const here = v.players.filter(o => o.id !== pid && o.room === p.room);
    const hasCard = c => p.hand.includes(c), hasClue = c => p.clues.includes(c);
    switch (act.t) {
      case 'move': {
        const nb = MM.neighbors(v, p.room), to = act.to, d = steps(v, p.room, to, true);
        if (to === p.room) add('next', false, `you are already in the ${rn(v, to)}`);
        else add('next', nb.includes(to), nb.includes(to) ? `the ${rn(v, to)} is through a doorway or stairs` : d == null ? `no open way to the ${rn(v, to)} yet` : `the ${rn(v, to)} is ${plural(d, 'room')} away: walk one room at a time`);
        break;
      }
      case 'passage': {
        add('passage', v.passages.includes(p.room), v.passages.includes(p.room) ? `the ${rn(v, p.room)} has a secret passage` : `the ${rn(v, p.room)} has no secret passage`);
        add('other', v.passages.includes(act.to) && act.to !== p.room, act.to === p.room ? 'pick another passage room' : v.passages.includes(act.to) ? `the ${rn(v, act.to)} is on the passage` : `the ${rn(v, act.to)} has no secret passage`);
        add('hands', p.carrying == null, p.carrying == null ? 'hands free' : `chests don't fit through secret passages (you carry Chest ${p.carrying + 1})`);
        break;
      }
      case 'exit': add('foyer', p.room === 0, p.room === 0 ? 'in the Foyer, by the front door' : `the front door is in the Foyer, ${away(steps(v, p.room, 0, p.carrying != null))}`); break;
      case 'open': {
        const room = act.room != null ? act.room : p.room;
        if (room !== p.room) { add('here', false, `that door is in the ${rn(v, room)}: walk in first (${away(steps(v, p.room, room, p.carrying != null))})`); break; }
        const d = v.rooms[room].doors[act.side];
        add('closed', d === 'closed', d === 'closed' ? `a closed door (${OPEN_FACES} in 6 rolls open it)` : d === 'wall' ? 'that door was bricked up' : d === 'front' ? 'that is the front door: carry a chest out through it' : d == null ? 'no door on that wall' : 'that doorway is already open: tap the room to walk in');
        break;
      }
      case 'search': {
        const room = act.room != null ? act.room : p.room, obj = act.obj, nm = objName(obj) || 'that';
        if (room !== p.room) { add('here', false, `the ${nm} is in the ${rn(v, room)}: walk in first (${away(steps(v, p.room, room, p.carrying != null))})`); break; }
        add('here', objectsIn(v, room).includes(obj), objectsIn(v, room).includes(obj) ? `${an(nm)} in this room` : `no ${nm} in the ${rn(v, room)}`);
        const own = hasCard('o:' + obj), mag = hasCard('s:magnifier');
        if (act.card == null) add('card', own || mag, own ? `you hold ${an(nm)} card` : mag ? 'your 🔍 Magnifying Glass searches anything' : `no ${nm} card (or 🔍 Magnifying Glass) in your hand`);
        else if (act.card === 's:magnifier') { add('card', mag, mag ? 'a 🔍 Magnifying Glass' : 'no 🔍 Magnifying Glass in your hand'); if (mag) add('better', !own, own ? `you hold ${an(nm)} card: play that instead` : `no ${nm} card, so the glass does it`); }
        else add('card', act.card === 'o:' + obj && own, act.card !== 'o:' + obj ? `the ${MM.cardName(act.card)} card searches only ${an(MM.cardName(act.card))}` : own ? `you hold ${an(nm)} card` : `no ${nm} card in your hand`);
        break;
      }
      case 'rummage': add('card', hasCard(act.card), hasCard(act.card) ? `you hold the ${MM.cardName(act.card)}` : `no ${MM.cardName(act.card)} in your hand`); break;
      case 'play': {
        const k = (act.card || '').slice(2), spec = MM.SPECIALS[k];
        if (!act.card || !act.card.startsWith('s:') || k === 'magnifier') { add('card', false, k === 'magnifier' ? 'the Magnifying Glass is used by tapping furniture' : 'that card is used by searching'); break; }
        add('card', hasCard(act.card), hasCard(act.card) ? `you hold ${spec.name}` : `no ${spec.name} card in your hand`);
        if (k === 'sprint') { if (act.target != null) add('target', false, 'Second Wind needs no target'); break; }
        const o = act.target != null ? v.players[act.target] : null;
        if (!o || o.id === pid) { add('target', false, 'pick another explorer'); break; }
        add('near', o.room === p.room, o.room === p.room ? `${bare(o.name)} is in your room` : `${bare(o.name)} is in ${theRoom(v, o.room)}: it only works in your own room`);
        if (k === 'swap') { add('theirs', o.hand.length > 0, o.hand.length ? `${bare(o.name)} holds ${plural(o.hand.length, 'Search card')}` : `${bare(o.name)} has no Search cards`); add('yours', p.hand.length > 1, p.hand.length > 1 ? 'you have a card to give' : 'you have no other card to give'); }
        if (k === 'pickpocket') add('theirs', o.hand.length > 0, o.hand.length ? `${bare(o.name)} holds ${plural(o.hand.length, 'Search card')}` : `${bare(o.name)} has no Search cards`);
        break;
      }
      case 'clue': {
        const card = act.card, kind = card ? MM.clueKind(card) : 'key';
        if (card != null && !MM.CLUES[kind]) { add('card', false, 'that is not a clue card'); break; }
        if (card != null) add('card', hasClue(card), hasClue(card) ? `you hold ${MM.cardName(card)}` : `no ${MM.cardName(card)} card in your hand`);
        if (kind === 'key') {
          const c = v.chests[act.chest];
          if (!c) { add('chest', false, 'pick a chest'); break; }
          add('chest', c.state === 'room' && c.room === p.room, c.state === 'room' && c.room === p.room ? `Chest ${c.id + 1} is here` : c.state === 'deck' ? `Chest ${c.id + 1} hasn't been found yet` : c.state === 'opened' ? `Chest ${c.id + 1} is already open` : c.state === 'carried' ? `${bare((v.players.find(q => q.carrying === c.id) || {}).name)} carries Chest ${c.id + 1}` : `Chest ${c.id + 1} is in ${theRoom(v, c.room)}: walk there first (${away(steps(v, p.room, c.room, p.carrying != null))})`);
          if (card != null) { const n = MM.keyNum(card); add('new', !c.tried.includes(n), c.tried.includes(n) ? `Key #${n} was already tried on it` : `Key #${n} is new to it`); }
          else { const ks = keysOf(p), fresh = untriedKeys(p, c); add('new', fresh.length > 0, !ks.length ? 'no keys yet: search furniture to find them' : fresh.length ? `${plural(fresh.length, 'key')} new to it (#${fresh.join(', #')})` : `your keys were all tried on it (tried: ${c.tried.join(', ')})`); }
          add('hands', p.carrying == null, p.carrying == null ? 'hands free' : `you already carry Chest ${p.carrying + 1}: one at a time`);
        } else if (kind === 'passage') {
          add('notFoyer', p.room !== 0, p.room !== 0 ? 'not in the Foyer' : 'passages can\'t start in the Foyer');
          add('to', act.to != null && act.to !== 0 && act.to !== p.room && !!v.rooms[act.to], act.to === 0 ? 'passages can\'t lead to the Foyer' : act.to === p.room ? 'pick a different room' : 'any other room');
          add('hands', p.carrying == null, p.carrying == null ? 'hands free' : `chests don't fit through passages (you carry Chest ${p.carrying + 1})`);
        } else if (kind === 'stealT') {
          const o = act.target != null ? v.players[act.target] : null;
          if (!o || o.id === pid) { add('target', false, 'pick another explorer'); break; }
          add('near', o.room === p.room, o.room === p.room ? `${bare(o.name)} is in your room` : `${bare(o.name)} is in ${theRoom(v, o.room)}: it only works in your own room`);
          add('carrier', o.carrying != null, o.carrying != null ? `${bare(o.name)} carries Chest ${o.carrying + 1}` : `${bare(o.name)} carries no chest`);
          add('safe', !MM.safe(v, o), MM.safe(v, o) ? 'the Foyer is safe: nobody can grab a chest there' : 'not in the Foyer');
        } else if (kind === 'pickAll') {
          add('safe', p.room !== 0, p.room !== 0 ? 'not in the Foyer' : 'the Foyer is safe: nobody can take clues there');
          add('near', here.some(o => o.clues.length), here.some(o => o.clues.length) ? `${plural(here.filter(o => o.clues.length).length, 'explorer')} here with clue cards` : here.length ? 'nobody here holds a clue card' : 'nobody else is in your room');
        } else add('card', false, `${MM.cardName(card)} works the moment you draw it`);
        break;
      }
      default: add('act', false, 'that isn\'t a move in this game');
    }
    return done(items);
  }
  // one short line for a toast: "Can't search the Writing Desk: ✗ no Writing Desk card (or 🔍 Magnifying Glass)"
  function whyNot(v, pid, act) {
    const c = checklist(v, pid, act); if (c.ok) return null;
    const what = { move: `walk to the ${act.to != null && v.rooms[act.to] ? rn(v, act.to) : 'room'}`, open: 'open that door', search: `search the ${objName(act.obj) || 'furniture'}`, exit: 'go out the front door', clue: act.chest != null ? `try a key on Chest ${act.chest + 1}` : `play ${act.card ? MM.cardName(act.card) : 'that card'}`, play: `play ${act.card ? MM.cardName(act.card) : 'that card'}`, passage: 'take the passage', rummage: 'trade it in', end: 'end the turn', enter: 'go back in' }[act.t] || 'do that';
    return { title: `Can't ${what} yet`, items: c.items, first: c.first, ok: false };
  }

  // ---------- intents: what a bot explorer will likely do next turn ----------
  // The engine's own bot runs on what you can see: their cards are blank, so only what they'd do in plain sight is
  // certain (run a chest to the door, go back for a dropped chest). Otherwise the card says what they can do.
  function publicSim(v, who) {
    const st = clone(v); st.seed = 0; st.v = 0; st.turn = who; st.pending = null; st.phase = 'play';
    st.actions = Math.max(1, MM.ACTIONS_PER_TURN - (v.players[who].slowed || 0));
    st.players.forEach(p => { p.hand = []; p.clues = []; p.slowed = 0; });
    st.chests = v.chests.map(c => Object.assign({ keys: [], gold: false }, c, { gold: false }));
    st.searchDeck = []; st.searchDiscard = []; st.clueDeck = []; st.clueDiscard = []; st.pile = []; st.log = []; st.fx = { seq: 0 }; st.fxq = [];
    return st;
  }
  function botRoute(v, who) { // the bot's own moves, on what you can see, until its turn would end
    let st = publicSim(v, who); const route = [];
    for (let i = 0; i < 4 && st.turn === who && st.phase === 'play'; i++) {
      const a = MM.botAction(st, who); if (!a || a.t === 'end') break;
      route.push(a); if (a.t === 'exit') break;
      try { st = MM.apply(st, who, a); } catch (e) { break; }
    }
    return route;
  }
  function intents(v, pid) {
    const out = [];
    if (v.phase !== 'play') return out;
    for (const o of v.players) {
      if (o.id === pid || !o.bot) continue;
      const acts = Math.max(1, MM.ACTIONS_PER_TURN - (o.slowed || 0)), L = [];
      let to = null;
      const dropped = v.chests.find(c => c.state === 'dropped' && c.owner === o.id);
      if (o.room === 'out') L.push('Steps back into the Foyer (1 action), then explores');
      else if (o.carrying != null || dropped) {
        const route = botRoute(v, o.id), names = route.filter(a => a.to != null).map(a => rn(v, a.to));
        if (o.carrying != null) {
          const d = steps(v, o.room, 0, true), out1 = route.some(a => a.t === 'exit');
          L.push(out1 ? `Runs Chest ${o.carrying + 1} out the front door${names.length ? ` (${names.join(' → ')} → out)` : ''}: it opens outside` : `Carries Chest ${o.carrying + 1} toward the front door${names.length ? `: ${names.join(' → ')}` : ''} (the Foyer is ${away(d)})`);
          L.push(MM.safe(v, o) ? 'In the Foyer nobody can grab it' : 'A Grab the Loot card in the same room can take it');
          to = route.length && route[0].to != null ? route[0].to : 0;
        } else {
          L.push(`Goes back for Chest ${dropped.id + 1} in ${theRoom(v, dropped.room)}${names.length ? `: ${names.join(' → ')}` : ''}`);
          to = dropped.room;
        }
        if (o.slowed) L.push(`Jumpy: ${plural(acts, 'action')} next turn`);
      } else {
        const chestsHere = v.chests.filter(c => c.state === 'room' && c.room === o.room);
        if (chestsHere.length && o.clues.length) L.push(`May try a key on Chest ${chestsHere[0].id + 1} here (holds ${plural(o.clues.length, 'clue card')})`);
        else if (v.chests.some(c => c.state === 'room') && o.clues.length) { const c = v.chests.filter(c => c.state === 'room').sort((a, b) => (steps(v, o.room, a.room, false) || 99) - (steps(v, o.room, b.room, false) || 99))[0]; L.push(`May head for Chest ${c.id + 1} in ${theRoom(v, c.room)} with a key (holds ${plural(o.clues.length, 'clue card')})`); to = c.room; }
        else L.push(`Likely opens a door or searches furniture (holds ${plural(o.hand.length, 'Search card')})`);
        L.push(`${plural(acts, 'action')} next turn${o.slowed ? ' (jumpy after a pounce)' : ''}`);
      }
      out.push({ pid: o.id, lines: L, to, text: `Next turn: ${L[0].charAt(0).toLowerCase() + L[0].slice(1)}` });
    }
    return out;
  }

  // ---------- cards: hover or tap anything on the board ----------
  // h: a hit from the renderer { kind, data }. Returns { title, kind, lines, intent? } or null.
  function card(v, pid, h) {
    if (!h || !v) return null;
    const p = v.players[pid] || null, d = h.data || {};
    const dist = id => (p ? away(steps(v, p.room, id, p.carrying != null)) : '');
    if (h.kind === 'room' || h.kind === 'passage') {
      const r = v.rooms[d.room]; if (!r) return null;
      const t = MM.TILES[r.tile], objs = p ? objCards(p) : new Set(), L = [];
      L.push(`Furniture: ${t.objects.map(o => objName(o) + (objs.has(o) ? ' ✓' : '')).join(', ')}${[...t.objects].some(o => objs.has(o)) ? ' (✓ you hold its card)' : ''}`);
      const cd = closedDoors(v, r.id); if (cd.length) L.push(`${plural(cd.length, 'closed door')}: ${OPEN_FACES} in 6 rolls open one`);
      const ch = v.chests.filter(c => (c.state === 'room' || c.state === 'dropped') && c.room === r.id); if (ch.length) L.push(`Chests here: ${ch.map(c => '#' + (c.id + 1)).join(', ')}`);
      const who = v.players.filter(o => o.room === r.id); if (who.length) L.push(`Here: ${who.map(o => o.id === pid ? 'you' : bare(o.name)).join(', ')}`);
      if (v.passages.includes(r.id)) L.push('A secret passage links it to the other passage rooms (not with a chest)');
      if (r.id === 0) L.push('Safe: nobody can grab chests or clues here. The front door is here.');
      return { title: t.name, kind: `${FLOOR_WORD[r.f]}${p && p.room !== r.id ? ' · ' + dist(r.id) : p ? ' · you are here' : ''}`, lines: L };
    }
    if (h.kind === 'obj') {
      const nm = objName(d.obj), has = p && p.hand.includes('o:' + d.obj), mag = p && p.hand.includes('s:magnifier');
      return { title: nm, kind: `Furniture · ${rn(v, d.room)}`, lines: [`Search it with ${an(nm)} card${has ? ' (you hold one)' : ''}${mag && !has ? ', or your 🔍 Magnifying Glass' : ' or a 🔍 Magnifying Glass'}.`, `You draw a clue card: a chest, a key or a surprise (${hidden(v)} of 7 chests are still hidden).`] };
    }
    if (h.kind === 'door') {
      const r = v.rooms[d.room]; return { title: `${SIDE_WORD[d.side] ? SIDE_WORD[d.side][0].toUpperCase() + SIDE_WORD[d.side].slice(1) : 'A'} door · ${rn(v, d.room)}`, kind: 'Closed', lines: [`Tap it from inside the ${rn(v, d.room)} to roll the door die: ${OPEN_FACES} in 6 OPEN, 2 in 6 STUCK.`, `A new room drops in behind it: it may hold stairs up or down. ${plural(v.roomsLeft, 'room')} left to find.`], room: r && r.id };
    }
    if (h.kind === 'front') return { title: 'The front door', kind: 'Foyer', lines: ['Carry a chest out here and it opens on the steps.', `${goldLine(v)}. Gold wins; cobwebs give your key back.`] };
    if (h.kind === 'stairs') { const o = v.rooms[d.room]; return o ? { title: `Stairs to the ${FLOOR_WORD[o.f]}`, kind: `to the ${rn(v, o.id)}`, lines: ['Walking up or down is one action, like any doorway.'] } : null; }
    if (h.kind === 'chest') {
      const c = v.chests[d.chest]; if (!c) return null;
      const L = [`Locked: it opens with 2 of the ${NUM_KEYS} keys.${c.tried.length ? ` Tried and wrong: ${c.tried.join(', ')}.` : ''}`];
      if (p && c.state === 'room') { const ks = keysOf(p), f = untriedKeys(p, c); L.push(!ks.length ? 'You hold no keys yet: search furniture to find them.' : f.length ? `Your keys new to it: #${f.join(', #')}. ${p.room === c.room ? 'Tap it to try one.' : `Walk there (${dist(c.room)}) to try.`}` : 'Every key you hold was tried on it.'); }
      L.push(`${goldLine(v)}.`);
      const where = c.state === 'room' ? `in ${theRoom(v, c.room)}` : c.state === 'dropped' ? `dropped in ${theRoom(v, c.room)}, waiting for ${c.owner === pid ? 'you' : bare(v.players[c.owner].name)}` : c.state === 'carried' ? `carried by ${bare((v.players.find(q => q.carrying === c.id) || {}).name)} with Key #${c.key}` : c.state === 'opened' ? (c.gold ? 'opened: gold!' : 'opened: cobwebs') : 'not found yet';
      return { title: `Chest ${c.id + 1}`, kind: where, lines: L };
    }
    if (h.kind === 'pawn') {
      const o = v.players[d.pid]; if (!o) return null;
      if (o.id === pid) return { title: `${bare(o.name)} (you)`, kind: theRoom(v, o.room), lines: status(v, pid).map(s => s.text) };
      const L = [`Holds ${plural(o.hand.length, 'Search card')} and ${plural(o.clues.length, 'clue card')} (face down)`];
      if (o.carrying != null) L.push(`Carries Chest ${o.carrying + 1}`);
      if (MM.safe(v, o)) L.push('Safe in the Foyer: nobody can take from them here');
      const it = intents(v, pid).find(x => x.pid === o.id);
      return { title: bare(o.name), kind: `${o.bot ? 'Bot explorer' : 'Explorer'} · ${theRoom(v, o.room)}${p && o.room !== 'out' && p.room !== 'out' && o.room !== p.room ? ' · ' + dist(o.room) : p && o.room === p.room ? ' · in your room' : ''}`, lines: L, intent: it ? it.lines : null };
    }
    return null;
  }

  // ---------- the 💡 advice line ----------
  // [{ pri, k, text, room?, chest?, card?, pid? }] most useful first. room: tap flies the camera there.
  function advice(v, pid) {
    const out = [], add = (pri, k, text, o) => out.push(Object.assign({ pri, k, text }, o || {}));
    const p = v.players[pid];
    if (!p || v.phase !== 'play') return out;
    if (v.turn !== pid) { add(1, 'wait', `${bare(v.players[v.turn].name)} is exploring. Hover or long-press any room, chest or explorer for its card.`); return out; }
    if (v.pending) { add(100, 'pending', 'Pick an explorer for the card you drew.'); return out; }
    const acts = v.actions, L = MM.legal(v, pid), can = fn => L.some(fn);
    if (p.room === 'out') { add(99, 'enter', `You're on the front steps. Tap the Foyer to go back in (1 action, ${plural(acts, 'action')} left).`, { room: 0 }); return sortA(out); }
    const here = v.players.filter(o => o.id !== pid && o.room === p.room);
    const sprint = p.hand.includes('s:sprint');
    // 1. a chest in your arms: run it out
    if (p.carrying != null) {
      const c = p.carrying + 1;
      if (p.room === 0) add(99, 'exit', `Carry Chest ${c} out the front door now: it opens outside. ${goldLine(v)}.`, { room: 0, front: true });
      else {
        const path = MM.pathTo(v, p.room, 0, false), n = path ? path.length : null;
        if (n == null) add(90, 'carry', `Chest ${c} has no open way to the Foyer yet: open a door here, or walk on.`);
        else {
          const now = n + 1 <= acts, wind = !now && sprint && n + 1 <= acts - 1 + 2;
          add(97, 'carry', `Carry Chest ${c} to the Foyer: ${plural(n, 'room')} away, ${plural(acts, 'action')} left${now ? ', so out the door this turn' : wind ? '. Play Second Wind (+2 actions) to get out this turn' : '. The Foyer is safe from thieves'}.`, { room: path[0], card: wind ? 's:sprint' : null });
        }
        if (here.length && p.room !== 0) add(98, 'danger', `⚠ ${bare(here[0].name)} is in this room: a Grab the Loot card could take Chest ${c}. Keep moving.`, { pid: here[0].id });
      }
      return sortA(out);
    }
    const dropped = v.chests.find(c => c.state === 'dropped' && c.owner === pid);
    if (dropped) { const n = steps(v, p.room, dropped.room, false); add(93, 'dropped', `Chest ${dropped.id + 1} waits for you in ${theRoom(v, dropped.room)}, ${away(n)}: walk in and you pick it up.`, { room: dropped.room }); }
    // 2. Grab the Loot: someone carries a chest
    if (p.clues.includes('stealT')) {
      const t = here.find(o => o.carrying != null && !MM.safe(v, o));
      if (t) add(96, 'grab', `${bare(t.name)} carries Chest ${t.carrying + 1} right here: play Grab the Loot to take it and its key.`, { card: 'stealT', pid: t.id });
      else { const c = v.players.find(o => o.id !== pid && o.carrying != null && !MM.safe(v, o)); if (c) { const n = steps(v, p.room, c.room, false); add(72, 'chase', `${bare(c.name)} carries Chest ${c.carrying + 1} in ${theRoom(v, c.room)}, ${away(n)}: catch them before the Foyer and play Grab the Loot.`, { room: c.room, pid: c.id }); } }
    }
    // 3. keys and chests
    const found = v.chests.filter(c => c.state === 'room');
    const tryHere = found.filter(c => c.room === p.room && untriedKeys(p, c).length);
    if (tryHere.length) { const c = tryHere[0], k = untriedKeys(p, c); add(94, 'try', `Try Key #${k[0]} on Chest ${c.id + 1} here: each chest opens with 2 of the ${NUM_KEYS} keys${c.tried.length ? ` (tried: ${c.tried.join(', ')})` : ''}.`, { chest: c.id, room: p.room }); }
    else {
      const far = found.filter(c => untriedKeys(p, c).length).map(c => ({ c, n: steps(v, p.room, c.room, false) })).filter(x => x.n != null).sort((a, b) => a.n - b.n)[0];
      if (far) add(80, 'goKey', `Chest ${far.c.id + 1} is in ${theRoom(v, far.c.room)}, ${away(far.n)}: take Key #${untriedKeys(p, far.c)[0]} there and try it.`, { room: far.c.room, chest: far.c.id });
    }
    if (p.clues.includes('pickAll') && can(a => a.t === 'clue' && a.card === 'pickAll')) { const n = here.filter(o => o.clues.length).length; add(66, 'pickAll', `Butterfingers takes a clue card from ${plural(n, 'explorer')} here: it could be a key.`, { card: 'pickAll' }); }
    // 4. search what's here
    const objs = objCards(p), roomObjs = objectsIn(v, p.room), withCard = roomObjs.filter(o => objs.has(o));
    const hid = hidden(v), keys = keysOf(p);
    const why = !hid ? 'maybe another key' : `${hid} of 7 chests still hidden${keys.length ? '' : ', no key yet'}`;
    if (withCard.length) add(76, 'search', `Search the ${objName(withCard[0])} here with its card: you draw a clue (${why}).`, { room: p.room, obj: withCard[0] });
    else if (p.hand.includes('s:magnifier') && roomObjs.length) add(62, 'magnify', `Your 🔍 Magnifying Glass can search the ${objName(roomObjs[0])} here: you draw a clue (${why}).`, { room: p.room, obj: roomObjs[0] });
    // 5. a room nearby you hold a card for
    if (!withCard.length) {
      const best = v.rooms.filter(r => r.id !== p.room && MM.TILES[r.tile].objects.some(o => objs.has(o))).map(r => ({ r, n: steps(v, p.room, r.id, false) })).filter(x => x.n != null).sort((a, b) => a.n - b.n)[0];
      if (best) { const o = MM.TILES[best.r.tile].objects.find(q => objs.has(q)); add(best.n <= acts - 1 ? 58 : 44, 'walk', `Your ${objName(o)} card fits the ${rn(v, best.r.id)}, ${away(best.n)}: walk there and search it.`, { room: best.r.id }); }
    }
    // 6. open a door
    const cd = closedDoors(v, p.room);
    if (cd.length) add(withCard.length ? 40 : 52, 'open', `Open a door here: ${OPEN_FACES} in 6 rolls open a new room with new furniture (${plural(v.roomsLeft, 'room')} left to find).`, { room: p.room });
    else { const r = v.rooms.filter(q => closedDoors(v, q.id).length).map(q => ({ q, n: steps(v, p.room, q.id, false) })).filter(x => x.n != null).sort((a, b) => a.n - b.n)[0]; if (r) add(34, 'openFar', `The ${rn(v, r.q.id)} has a closed door, ${away(r.n)}: walk there to open it.`, { room: r.q.id }); }
    // 7. cards that don't fit anything yet
    const built = new Set(); for (const r of v.rooms) for (const o of MM.TILES[r.tile].objects) built.add(o);
    const dead = [...objs].filter(o => !built.has(o));
    if (dead.length && !withCard.length && !p.hand.includes('s:magnifier') && [...objs].every(o => !built.has(o))) add(30, 'rummage', `None of your Search cards match a room built so far: trade the ${objName(dead[0])} in for a new card (1 action).`, { card: 'o:' + dead[0] });
    if (sprint && acts === 1 && out.some(x => x.pri >= 50)) add(45, 'sprint', '1 action left: play Second Wind for 2 more (it costs 1, gives 2).', { card: 's:sprint' });
    // 8. the clock and the others
    if (v.round >= MM.MAX_ROUNDS - 5) add(24, 'clock', `Round ${v.round} of ${MM.MAX_ROUNDS}: at midnight the treasure stays hidden and nobody wins.`);
    const carrier = v.players.find(o => o.id !== pid && o.carrying != null);
    if (carrier && !p.clues.includes('stealT')) add(22, 'rival', `${bare(carrier.name)} carries Chest ${carrier.carrying + 1} to the door (${away(steps(v, carrier.room, 0, true)).replace('here', 'in the Foyer')}). ${goldLine(v)}.`, { pid: carrier.id });
    if (!L.some(a => a.t !== 'end' && a.t !== 'rummage')) add(5, 'end', 'Nothing more to do here this turn: tap End turn.');
    return sortA(out);
  }

  // ---------- resource flows: what you gained or lost, with the running totals ----------
  // prev, v: your view before and after; fx: the effects in between. [{ kind, n, total, gauge, text, quiet? }]
  function flows(prev, v, fx) {
    const out = [];
    if (!prev || !v || prev.me !== v.me || prev.gid !== v.gid) return out;
    const pid = v.me, a = prev.players[pid], b = v.players[pid], F = fx || [], mine = f => f.pid === pid;
    const diff = (x, y) => { const m = new Map(); for (const c of y) m.set(c, (m.get(c) || 0) + 1); const r = []; for (const c of x) { if (m.get(c)) m.set(c, m.get(c) - 1); else r.push(c); } return r; };
    const gotH = diff(b.hand, a.hand), lostH = diff(a.hand, b.hand), gotC = diff(b.clues, a.clues), lostC = diff(a.clues, b.clues);
    const nm = c => MM.cardName(c), who = id => bare((v.players[id] || {}).name);
    // Search cards
    const nH = b.hand.length, net = gotH.length - lostH.length, hand = (text, quiet) => out.push({ kind: 'hand', n: net, total: nH, gauge: 'hand', text, quiet: !!quiet });
    const played = F.filter(f => f.beat && mine(f) && f.beat.c).map(f => f.beat.c), lostShown = lostH.filter(c => !played.includes(c)).concat(lostH.filter(c => played.includes(c))); // the card you gave, before the card you played
    const theft = F.find(f => f.kind === 'steal' && f.target === pid && f.pid !== pid), swapped = F.find(f => f.kind === 'swap' && f.target != null && (f.target === pid || mine(f)));
    if (F.some(f => f.kind === 'clue' && mine(f) && f.clue === 'lantern')) hand(`🏮 +2 Search cards from the lantern (${plural(nH, 'Search card')} now)`);
    else if (theft && lostH.length) hand(`🧤 −1 Search card: ${who(theft.pid)} swiped your ${nm(lostH[0])} (${nH} left)`);
    else if (F.some(f => f.kind === 'steal' && mine(f) && f.target != null) && gotH.length) hand(`🧤 You swiped ${an(nm(gotH[0]))} from ${who(F.find(f => f.kind === 'steal' && mine(f)).target)} (${plural(nH, 'Search card')} now)`);
    else if (swapped && gotH.length && lostH.length) hand(`🔄 Traded your ${nm(lostShown[0])} for ${an(nm(gotH[0]))} (${plural(nH, 'Search card')})`);
    else if (F.some(f => f.kind === 'rummage' && mine(f)) && gotH.length) hand(`🎒 Traded in the ${nm(lostH[0])} for ${an(nm(gotH[0]))}`);
    else if (gotH.length || lostH.length) hand(gotH.length ? `🃏 You draw ${an(nm(gotH[gotH.length - 1]))}${lostH.length ? ` for the ${nm(lostH[0])} you played` : ''} (${plural(nH, 'Search card')})` : `🃏 ${plural(lostH.length, 'Search card')} played (${nH} left)`, true);
    // clue cards: keys, passages, tricks
    const keys = b.clues.filter(c => /^key\d+$/.test(c)).length, nC = b.clues.length;
    for (const c of gotC) {
      const reveal = F.find(f => f.kind === 'reveal' && mine(f) && !f.gold);
      if (/^key\d+$/.test(c)) out.push({ kind: 'key', n: 1, total: nC, keys, gauge: 'clues', text: reveal ? `🔑 Key #${MM.keyNum(c)} comes back from the empty chest (${plural(keys, 'key')} in hand)` : `🔑 +1 Key #${MM.keyNum(c)}${F.some(f => f.kind === 'steal' && mine(f) && f.target == null) ? ' (Butterfingers)' : ''} (${plural(keys, 'key')} in hand)` });
      else out.push({ kind: 'clue', n: 1, total: nC, gauge: 'clues', text: `🃏 +1 ${nm(c)} (${plural(nC, 'clue card')} in hand)` });
    }
    for (const c of lostC) {
      const claim = F.find(f => f.kind === 'claim' && mine(f));
      if (claim && /^key\d+$/.test(c) && MM.keyNum(c) === claim.key) out.push({ kind: 'key', n: -1, total: nC, keys, gauge: 'clues', text: `🔓 Key #${claim.key} opened Chest ${claim.chest + 1}: it travels with the chest now` });
      else if (F.some(f => f.kind === 'steal' && f.pid !== pid && f.target == null)) out.push({ kind: 'clue', n: -1, total: nC, gauge: 'clues', text: `🫳 −1 ${nm(c)}: ${who(F.find(f => f.kind === 'steal' && f.pid !== pid && f.target == null).pid)}'s Butterfingers took it (${plural(nC, 'clue card')} left)` });
      else out.push({ kind: 'clue', n: -1, total: nC, gauge: 'clues', text: `🃏 Used ${nm(c)} (${plural(nC, 'clue card')} left)`, quiet: true });
    }
    // chests
    if (a.carrying == null && b.carrying != null) { const pick = F.some(f => f.kind === 'pickup' && mine(f)); out.push({ kind: 'chest', n: 1, total: b.carrying + 1, gauge: 'chest', text: pick ? `🧰 You pick Chest ${b.carrying + 1} back up: on to the Foyer` : `🧰 Chest ${b.carrying + 1} is yours: carry it out the front door (${away(steps(v, b.room, 0, true)).replace('here', 'in the Foyer')})` }); }
    if (a.carrying != null && b.carrying == null) {
      const rv = F.find(f => f.kind === 'reveal' && mine(f)), gr = F.find(f => f.kind === 'stealT' && f.target === pid);
      if (rv) out.push({ kind: 'chest', n: -1, total: null, gauge: 'chest', text: rv.gold ? `✨ Chest ${a.carrying + 1}: gold and jewels!` : `🕸 Chest ${a.carrying + 1} held only cobwebs. ${goldLine(v)}` });
      else if (gr) out.push({ kind: 'chest', n: -1, total: null, gauge: 'chest', text: `🦹 ${who(gr.pid)} grabbed Chest ${a.carrying + 1} and its key: it waits in ${theRoom(v, b.room)}` });
    }
    for (const f of F) if (f.kind === 'clue' && mine(f) && f.clue === 'chest' && f.chest != null) out.push({ kind: 'found', n: 1, total: NUM_CHESTS - hidden(v), gauge: 'chests', text: `🧰 You found Chest ${f.chest + 1} in ${theRoom(v, f.room)} (${NUM_CHESTS - hidden(v)} of 7 found)` });
    // actions
    if (F.some(f => f.kind === 'sprint' && mine(f))) out.push({ kind: 'actions', n: 2, total: v.turn === pid ? v.actions : null, gauge: 'actions', text: `⚡ +2 actions from Second Wind${v.turn === pid ? ` (${plural(v.actions, 'action')} left)` : ''}` });
    for (const f of F) if (f.kind === 'pounce' && f.target === pid) out.push({ kind: 'actions', n: -1, total: MM.ACTIONS_PER_TURN - 1, gauge: 'actions', text: `🐾 ${who(f.pid)} pounced: 1 action less on your next turn` });
    return out;
  }

  // ---------- while you were away: the others' turns in a few lines ----------
  // fx: the effects since your last turn (only their public fields are read). [lines], most important first
  function awayLines(fx, v, pid) {
    const L = [], who = id => bare((v.players[id] || {}).name), others = (fx || []).filter(f => f.pid !== pid && f.pid != null || f.kind === 'midnight');
    const rooms = others.filter(f => f.kind === 'roll' && f.open && !f.wall && f.room != null && v.rooms[f.room]).map(f => rn(v, f.room));
    for (const f of others) {
      if (f.kind === 'reveal') L.push([10, f.gold ? `🏆 ${who(f.pid)} opened Chest ${f.chest + 1} outside: gold!` : `🕸 ${who(f.pid)} opened Chest ${f.chest + 1} outside: only cobwebs. ${goldLine(v)}`]);
      else if (f.kind === 'claim') L.push([9, `🔓 ${who(f.pid)} opened Chest ${f.chest + 1} with Key #${f.key} and carries it`]);
      else if (f.kind === 'stealT') L.push([9, `🦹 ${who(f.pid)} grabbed Chest ${f.chest + 1} from ${f.target === pid ? 'you' : who(f.target)}`]);
      else if (f.kind === 'clue' && f.clue === 'chest' && f.chest != null) L.push([8, `🧰 ${who(f.pid)} found Chest ${f.chest + 1} in ${theRoom(v, f.room)}`]);
      else if (f.kind === 'nokey') L.push([6, `❌ ${who(f.pid)}: Key #${f.key} doesn't fit Chest ${f.chest + 1}`]);
      else if (f.kind === 'steal' && f.target === pid) L.push([8, `🧤 ${who(f.pid)} swiped a Search card from you`]);
      else if (f.kind === 'steal' && f.target == null) L.push([7, `🫳 ${who(f.pid)} played Butterfingers`]);
      else if (f.kind === 'pounce' && f.target === pid) L.push([8, `🐾 ${who(f.pid)} pounced on you: 1 action less this turn`]);
      else if (f.kind === 'swap' && f.target === pid) L.push([7, `🔄 ${who(f.pid)} traded a Search card with you`]);
      else if (f.kind === 'clue' && f.secret) L.push([4, `🔎 ${who(f.pid)} pocketed a clue card (a key, a passage or a trick)`]);
      else if (f.kind === 'passage') L.push([3, `🕳 ${who(f.pid)} used a secret passage`]);
      else if (f.kind === 'midnight') L.push([10, '🕛 Midnight struck']);
    }
    if (rooms.length) L.push([5, `🚪 ${plural(rooms.length, 'new room')}: ${rooms.slice(0, 4).join(', ')}${rooms.length > 4 ? '…' : ''}`]);
    // the five that matter most, told in the order they happened
    const seen = new Set(), U = L.map((x, i) => [x[0], x[1], i]).filter(x => !seen.has(x[1]) && seen.add(x[1]));
    return U.sort((a, b) => b[0] - a[0] || a[2] - b[2]).slice(0, 5).sort((a, b) => a[2] - b[2]).map(x => x[1]);
  }

  // ---------- real choices, side by side ----------
  // every kind of thing you can do right now, with what it gives and what it costs. [{ k, icon, title, gain, cost, act, ok }]
  function choices(v, pid) {
    const out = [], p = v.players[pid];
    if (!p || v.phase !== 'play' || v.turn !== pid || v.pending) return out;
    const L = MM.legal(v, pid), objs = objCards(p), hid = hidden(v);
    for (const a of L) {
      if (a.t === 'open') out.push({ k: 'open', icon: '🚪', title: `Open the ${SIDE_WORD[a.side]} door`, gain: `${OPEN_FACES} in 6: a new room with new furniture, and you step in`, cost: '1 action. 2 in 6 it stays stuck', act: a });
      else if (a.t === 'search' && a.card.startsWith('o:')) out.push({ k: 'search', icon: '🔎', title: `Search the ${objName(a.obj)}`, gain: `A clue card (${hid} of 7 chests still hidden; keys are the most common)`, cost: `1 action and your ${objName(a.obj)} card (you draw a new one)`, act: a });
      else if (a.t === 'search') out.push({ k: 'search', icon: '🔍', title: `Search the ${objName(a.obj)} with the glass`, gain: 'A clue card', cost: '1 action and your Magnifying Glass', act: a });
      else if (a.t === 'move') { const r = v.rooms[a.to], o = MM.TILES[r.tile].objects.filter(q => objs.has(q)); out.push({ k: 'move', icon: r.f !== (p.room === 'out' ? 1 : v.rooms[p.room].f) ? '🪜' : '👣', title: `Walk to the ${rn(v, a.to)}`, gain: a.to === 0 && p.carrying != null ? 'The Foyer: then out the front door' : o.length ? `You hold the ${o.map(objName).join(' and ')} card for it` : closedDoors(v, a.to).length ? `${plural(closedDoors(v, a.to).length, 'closed door')} to open there` : 'Closer to other rooms', cost: '1 action', act: a }); }
      else if (a.t === 'passage') out.push({ k: 'passage', icon: '🕳️', title: `Passage to the ${rn(v, a.to)}`, gain: 'Skips the rooms between', cost: '1 action', act: a });
      else if (a.t === 'clue' && a.chest != null) out.push({ k: 'try', icon: '🔑', title: `Try Key #${MM.keyNum(a.card)} on Chest ${a.chest + 1}`, gain: `It fits 2 of the ${NUM_KEYS} keys. If it fits, you carry the chest`, cost: '1 action. A wrong key is marked for all', act: a });
      else if (a.t === 'exit') out.push({ k: 'exit', icon: '🌕', title: p.carrying != null ? `Carry Chest ${p.carrying + 1} outside` : 'Step outside', gain: p.carrying != null ? `It opens: ${goldLine(v)}` : 'Nothing: you need a chest', cost: p.carrying != null ? '1 action' : '1 action, and 1 more to come back', act: a });
      else if (a.t === 'enter') out.push({ k: 'enter', icon: '🚪', title: 'Back into the Foyer', gain: 'Inside again', cost: '1 action', act: a });
    }
    const seen = new Set();
    return out.filter(c => { const key = c.title; if (seen.has(key)) return false; seen.add(key); return true; });
  }

  // ---------- the guided first game: coach cards on the real board ----------
  // target: CSS selectors, the first one on screen is highlighted. spot: 'me' or 'foyer' flies the camera there and
  // lights it (#coachSpot). wait: 'act' moves on by itself when you take your first action.
  const TOUR = [
    { id: 'goal', title: 'Find the gold', target: '#coachSpot', spot: 'foyer', text: 'The house builds itself as you explore. Find a locked chest, open it with the right key, and carry it out the front door here. Only <b>2 of the 7 chests</b> hold gold and jewels.' },
    { id: 'actions', title: '3 actions a turn', target: '#pips', text: 'Each glowing dot is one action: open a door, walk one room, search, or play a card. When they run out, the next explorer goes.' },
    { id: 'door', title: 'Open a door', target: '#coachSpot', spot: 'me', wait: 'act', text: 'Tap a glowing key on a door of your room. A die decides: <b>4 in 6</b> open a new room and you step in, 2 in 6 stay stuck. <b>Try it now.</b>' },
    { id: 'search', title: 'Search cards', target: '#hand .card:not(.clue):not(.key)', text: 'Each Search card shows a piece of furniture. In a room with that furniture, tap it to search: you draw a <b>clue card</b>. A 🔍 Magnifying Glass searches anything.' },
    { id: 'clues', title: 'Clue cards', target: '#hand', text: 'A clue may be a <b>chest</b>, a <b>key</b> (#1 to #10) or a surprise like a trapdoor. Keys and tricks stay in your hand, face down to everyone else.' },
    { id: 'chests', title: 'Chests and keys', target: '#chestsBox, #players', text: 'Each chest opens with <b>2 of the 10 keys</b>. Walk to a chest and tap it to try a key. A wrong key is marked on the chest for everyone. You carry one chest at a time.' },
    { id: 'out', title: 'Out the front door', target: '#coachSpot', spot: 'foyer', text: 'Carry your chest to the Foyer and out the front door to open it. Gold wins! Cobwebs? Your key comes back. In the Foyer nobody can grab your chest.' },
    { id: 'others', title: 'The other explorers', target: '#players', text: 'Their chips count Search cards 🃏 and clues 🔑. Hover or long-press anyone to see what they will likely do next turn. Tricks like Grab the Loot only work in the same room.' },
    { id: 'help', title: 'Help as you play', target: '#coachLine, #menuBtn', text: 'The 💡 line says a good next move and why. Tap it to see where. ✕ turns it off; ☰ brings it and this tour back.' }
  ];

  const Help = { view, status, checklist, whyNot, intents, card, advice, flows, away: awayLines, choices, TOUR, steps };
  if (typeof module !== 'undefined' && module.exports) module.exports = Help; else root.MMHelp = Help;
})(typeof window !== 'undefined' ? window : globalThis);
