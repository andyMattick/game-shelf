/* Frame Job: the game explains itself. Pure functions over what one side may see (never change the state):
 *  - advice(st, side): the 💡 line, most useful first;
 *  - whyNot(st, pid, a) and checklist(st, pid, kind): why a button is greyed out, as ✓/✗ lines;
 *  - intents(st): what the next detective can do next turn (the red squares on the thief's board);
 *  - TOUR: the guided first-game steps for each side.
 * A detective's advice reads FJ.strip(st) only, so it never knows the thief's square. */
(function (root) {
  'use strict';
  const FJ = root.FJ || (typeof require === 'function' ? require('./engine.js') : null);
  const { R, D, X, Y, idx, man } = FJ;
  const sq = i => `${'ABCDEFGHJKLM'[X(i)]}${Y(i) + 1}`;
  const where = i => { const r = FJ.ROOM[i]; return r === 'hall' || r === 'outside' ? 'in the hallways' : `in the ${D.ROOMS[r].name}`; };
  const artTitle = (st, a) => D.CATALOG[st.art[a].c].title;
  const detShort = k => D.DETECTIVES[k].short;

  // the next detective to move and the squares they could stop on with a 6 (with the chance for each)
  function intents(st) {
    const k = st.di, d = st.dets[k], from = idx(d.x, d.y);
    if (st.over) return null;
    if (d.sleep > 0) return { k, asleep: true, text: `Next detective turn: ${D.DETECTIVES[k].name} is asleep and will miss it.`, squares: [] };
    const dist = FJ.bfs(st, from, 6, 'det').dist, squares = [];
    for (const key in dist) { const i = +key; if (i !== from && FJ.canStop(st, i, 'det')) squares.push({ i, p: (7 - dist[i]) / 6 }); }
    return { k, text: `Next detective turn: ${D.DETECTIVES[k].name} rolls 1 to 6 and moves that far. Red squares are in reach; the darker, the likelier.`, squares };
  }
  function nearestOpenArt(st, from) {
    const dist = FJ.bfs(st, from, 40, 'thief').dist;
    let best = null;
    st.art.forEach((a, k) => { if (a.st === 'on' && dist[a.i] !== undefined && (!best || dist[a.i] < best.d)) best = { k, d: dist[a.i], i: a.i }; });
    return best;
  }
  function advice(st, side) {
    const out = [], add = (pri, text, target) => out.push({ pri, text, target });
    if (st.over) { add(1, st.over.win === 'thief' ? 'The thief got away. Try again from the other side!' : 'The museum is safe. Play again, or switch sides.'); return out; }
    if (side === 'thief') {
      const s = st.secret;
      if (st.phase === 'enter') { add(1, 'Tap a glowing door or window to sneak in. Nobody sees which one you pick.'); return out; }
      if (!s || FJ.actor(st) !== 0 || st.phase !== 'thief') { add(5, st.phase === 'det' ? `${D.DETECTIVES[st.di].short} is searching. Watch the news: every clue they get, you see too.` : 'Wait a moment…'); return out; }
      const pos = s.pos, ai = FJ.artAt(st, pos), th = st.th, left = FJ.thiefLeft(st), it = intents(st);
      const risk = it && it.squares.find(q => q.i === pos);
      if (!FJ.check(st, 0, { t: 'escape' })) { add(1, 'This way out is open and you have 3 pieces: tap Escape!'); return out; }
      if (!FJ.check(st, 0, { t: 'steal' })) { add(1, `The case is open: tap Take it to grab ${artTitle(st, ai)}.`); return out; }
      if (th.bag.length >= R.need) {
        const known = st.exits.filter(e => !e.sealed && s.known[e.k] === false);
        add(2, known.length ? `You have 3 pieces. Head for the ${D.EXITS[known[0].k].name}: you know it is unlocked.` : 'You have 3 pieces. Try a door or window you haven\'t checked: stepping on one shows if it is locked. A lockpick opens a locked one.', known.length ? known[0].i : null);
        if (th.sprint > 0 && !th.sprinted) add(4, 'Sprint gives you 2 extra steps this turn.');
      } else if (ai >= 0 && st.art[ai].st === 'on') {
        const p = risk ? Math.round(risk.p * 6) : 0;
        add(2, FJ.seenByDets(st, pos).length ? 'A detective can see this frame: cut it now and they will see the rope down. Walk out of sight first, or use smoke.' : 'Cutting is quiet: nobody knows unless they see you here. Next turn, Take it and walk away before the alarm rings.', pos);
      } else if (ai >= 0 && st.art[ai].st === 'cut') {
        add(2, 'The piece comes free next turn. Stay here and tap End turn (out of sight is safest), or walk away and leave it.');
      } else if (left > 0) {
        const t = nearestOpenArt(st, pos);
        if (t) add(3, `Nearest piece on display: ${artTitle(st, t.k)}, ${t.d} step${t.d === 1 ? '' : 's'} away. Avoid the red squares and the detectives' straight lines of sight.`, t.i);
      }
      if (FJ.seenByDets(st, pos).length) add(2, 'A detective can see this square! If you end your turn here you will be spotted. Move, or drop a smoke bomb.');
      if (left <= 0 && !out.length) add(4, 'No steps left: tap End turn.');
      if (!out.length) add(5, 'Tap End turn when you are done.');
      return out.sort((a, b) => a.pri - b.pri);
    }
    // detectives (public view only)
    const v = FJ.strip(st);
    if (v.phase === 'enter' || v.phase === 'thief') { add(5, 'The thief is sneaking around. Watch the news line for clues.'); return out; }
    const k = v.di, d = v.dets[k], dt = v.dt, here = idx(d.x, d.y), cut = v.art.filter(a => a.st === 'cut');
    if (d.sleep > 0) { add(1, `${D.DETECTIVES[k].name} was hit by a sleep dart: tap Skip turn.`); return out; }
    if (!dt || !dt.roll) { add(1, `Tap Roll for ${D.DETECTIVES[k].name}. The number is how far you can walk; the symbol is your action.`); return out; }
    if (dt.left > 0 && dt.moved === 0) {
      if (cut.length) { const dist = FJ.bfs(v, here, dt.left, 'det').dist; const c = cut.find(a => dist[a.i] !== undefined); add(1, c ? `The thief is cutting ${artTitle(v, v.art.indexOf(c))} right now. You can reach it: step on it to catch him!` : `Someone is cutting a piece ${where(cut[0].i)}, but it is too far this turn. Get closer.`, cut[0].i); }
      else if (v.cloud.length <= 4) add(1, `The thief must be on one of ${v.cloud.length} red square${v.cloud.length === 1 ? '' : 's'}. Step on him to catch him!`, v.cloud[0]);
      else add(2, `The red haze shows the ${v.cloud.length} squares where the thief could be. Walk toward it (up to ${dt.left}), then use your action.`);
    }
    if (!dt.used.face) add(3, { eyes: 'Eyes: every awake detective looks down straight hallways and around their own gallery.', cam: 'Camera: pick a camera. It sees 5 squares along straight lines.', motion: 'Motion: the sensors tell you which room the thief is in.' }[dt.face] + (dt.moved || dt.left <= 0 ? '' : ' Walk first: using it ends your walk.'));
    if (!dt.used.sniff && !dt.used.uv) add(4, `One tool a turn: Biscuit the dog sniffs ${R.sniffRange} squares around you, or the UV lamp shows footprints within ${R.uvRange} squares.`);
    if (v.th.bag.length >= 2 && v.seals > 0 && !dt.used.seal) add(3, 'The thief has 2 pieces or more. Stand next to a door or window and Padlock it so he can\'t leave that way.');
    if (!out.length) add(5, 'Tap End turn.');
    return out.sort((a, b) => a.pri - b.pri);
  }
  // why a button is greyed out (the engine's own reason), and multi-line checklists for the big ones
  function whyNot(st, pid, a) { return FJ.check(st, pid, a); }
  function checklist(st, pid, kind) {
    const s = st.secret, rows = [], row = (ok, text) => rows.push({ ok: !!ok, text });
    if (kind === 'escape' && s) {
      const e = FJ.EXIT_AT[s.pos];
      row(st.th.bag.length >= R.need, `${st.th.bag.length} of ${R.need} pieces`);
      row(e !== undefined, 'standing on a door or window');
      row(e !== undefined && !st.exits[e].sealed, 'not padlocked by the detectives');
      row(e !== undefined && s.known[e] === false, e !== undefined && s.known[e] ? 'it is locked (use a lockpick)' : 'unlocked');
    } else if (kind === 'steal' && s) {
      const ai = FJ.artAt(st, s.pos);
      row(ai >= 0, 'standing on a piece');
      row(ai >= 0 && st.art[ai].st === 'cut', 'you started cutting it');
      row(ai >= 0 && st.art[ai].st === 'cut' && st.art[ai].cutR < st.round, 'a turn has passed since you cut it');
    } else if (kind === 'seal' && pid > 0) {
      const d = st.dets[pid - 1];
      row(st.seals > 0, `${st.seals} padlock${st.seals === 1 ? '' : 's'} left`);
      row(st.exits.some(e => !e.sealed && man([d.x, d.y], [X(e.i), Y(e.i)]) <= 1), 'standing next to a door or window');
      row(!st.dt || !st.dt.used.seal, 'one padlock a turn');
    }
    return rows;
  }
  const TOUR = {
    thief: [
      { id: 'goal', title: 'You are the thief', target: '#board', text: 'Take 3 pieces of art and get out through an unlocked door or window before dawn (round 24). The detectives can\'t see you.' },
      { id: 'enter', title: 'Pick a way in', target: '#board', text: 'Tap a glowing door or window. Some are locked: you find out when you stand on one.' },
      { id: 'move', title: 'Sneak', target: '#board', text: `You walk up to ${R.thiefMoves} squares a turn. Bright squares are where you can go. Tap one to walk there.` },
      { id: 'red', title: 'Red means danger', target: '#board', text: 'Red squares are where the next detective could land. If a detective steps on your square, you are caught.' },
      { id: 'sight', title: 'Stay out of sight', target: '#board', text: 'Detectives see down straight hallways and around their whole gallery. End your turn in sight and you are spotted.' },
      { id: 'cut', title: 'Two turns to steal', target: '#panel', text: 'Stand on a piece and tap Cut it out: it is quiet. Next turn, tap Take it and walk away. The alarm rings when your turn ends.' },
      { id: 'gadgets', title: 'Your gadgets', target: '#gadgets', text: 'Sleep darts put a detective to sleep, smoke hides a square, Sprint gives 2 extra steps, a lockpick opens a locked way out.' },
      { id: 'tip', title: 'The 💡 line', target: '#advice', text: 'This line always says a good next move. Try it now: walk somewhere.', wait: 'act' }
    ],
    det: [
      { id: 'goal', title: 'You are the detectives', target: '#board', text: 'Catch the invisible thief by stepping onto his square before he takes 3 pieces and escapes.' },
      { id: 'turns', title: 'One detective a turn', target: '#roster', text: 'After each thief turn, one detective moves: Hale, then Brass, then Fenn, and round again.' },
      { id: 'roll', title: 'Roll, walk, act', target: '#panel', text: 'Roll the dice: the number is how far you can walk, the symbol is your action (Eyes, Camera or Motion).' },
      { id: 'cloud', title: 'The red haze', target: '#board', text: 'Red squares are everywhere the thief could be, worked out from every clue so far. Each clue shrinks it.' },
      { id: 'tools', title: 'Dog or lamp', target: '#panel', text: `Each turn you also get one tool: Biscuit the dog sniffs ${R.sniffRange} squares around you, or the UV lamp shows his recent footprints.` },
      { id: 'cut', title: 'Alarms', target: '#news', text: 'When a piece is taken, its alarm rings: the red haze starts at that empty frame. If you see the thief cutting one, rush there and step on it!' },
      { id: 'tip', title: 'The 💡 line', target: '#advice', text: 'This line always says a good next move. Try it now: tap Roll.', wait: 'act' }
    ]
  };
  const FJHelp = { advice, whyNot, checklist, intents, TOUR, sq, where };
  if (typeof module !== 'undefined' && module.exports) module.exports = FJHelp;
  root.FJHelp = FJHelp;
})(typeof window !== 'undefined' ? window : globalThis);
