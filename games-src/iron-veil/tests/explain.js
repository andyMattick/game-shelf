// node tests/explain.js [games]: the game explains itself (help.js), checked without a browser.
// - the 💡 advice line in staged states (setting up; a sure capture; the Spy and the Marshal; a threat to your flag; a
//   threat to a good piece; a Miner and a likely bomb; short memory; the two-square rule; a Scout probe; someone else's
//   turn), with its numbers;
// - it reads only what the seat may see: the hidden enemy ranks are shuffled (as tests/sim.js does for the bots) and the
//   advice, status, intents, cards and choices must not change;
// - every checklist (lock in a setup, pick a piece, move it) agrees with IV.check over real all-bot games (default 60);
// - the flows: every fight says what it gained or cost, with the right piece counts; "while you were away";
// - intents read "Next <name> turn:"; the tour has its steps, each with a title, text and a target.
const IV = require('../engine.js'), H = require('../help.js');
const NG = +process.argv[2] || 60;
let pass = 0, fail = 0; const VERBOSE = process.env.VERBOSE !== '0';
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const V = (st, pid) => IV.fog(st, pid);
const top = (st, pid, ui) => H.advice(V(st, pid), pid, ui)[0];
const W = 10, at = (r, c) => r * W + c; // 2 armies: row 9 is your back row, row 0 theirs

// a 2-army battle in play with exactly these pieces: [owner, rank, row, col, extra]
function stage(list, opts) {
  const st = IV.newGame({ seed: 99, players: [{ name: 'You' }, { name: 'Gen. Hale', bot: true }], options: opts || {} });
  st.phase = 'play'; st.turn = 0; st.ready = [true, true]; st.ply = 10;
  st.board.fill(-1); st.pieces = [];
  for (const [o, r, row, col, x] of list) { const id = st.pieces.length; st.pieces.push(Object.assign({ id, o, r, pos: at(row, col), alive: true, seen: false, moved: false, pw: {} }, x || {})); st.board[at(row, col)] = id; }
  return st;
}
// the rest of a sound army far away, so the counts look like a real battle
const flags = [[0, 0, 9, 0], [1, 0, 0, 9]];

// ---------- the 💡 advice line while setting up ----------
{
  const st = IV.newGame({ seed: 5, players: [{ name: 'You' }, { name: 'Gen. Hale', bot: true }] });
  const g = IV.apply(st, 1, IV.botAction(st, 1)), full = IV.makeSetup(g, 0, 'balanced', [], () => 0.37);
  let a = top(g, 0, { draft: [] });
  ok(a.k === 'start' && /Hide your 40 pieces/.test(a.text) && a.tab === 'fill', `setup, nothing placed: "${a.text}"`);
  a = top(g, 0, { draft: full.filter(x => x[1] !== 0).slice(0, 12) });
  ok(a.k === 'flag' && /^12 of 40 placed, but not the flag yet/.test(a.text), `setup, no flag yet: "${a.text}"`);
  const fl = full.find(x => x[1] === 0), nb = IV.neigh(IV.field(g), fl[0]);
  a = top(g, 0, { draft: [fl, [full.find(x => x[1] === 10 && !nb.includes(x[0]))[0], 10]] });
  ok(a.k === 'guard' && new RegExp(`${nb.length} squares? touch it, and you have 6 bombs left`).test(a.text) && a.cell === fl[0], `setup, flag with no bomb beside it: "${a.text}"`);
  a = H.advice(V(g, 0), 0, { draft: full });
  ok(a[0].k === 'lock' && a[0].text === 'All 40 placed. Tap two pieces to swap them, then Lock it in.', `setup, all placed: "${a[0].text}"`);
  const g2 = IV.apply(g, 0, { t: 'setup', cells: full }); // both ready: the battle starts, so stage a 4-army wait instead
  const f4 = IV.newGame({ seed: 6, players: [0, 1, 2, 3].map(i => ({ name: 'P' + i, bot: i > 0 })) }), f4b = IV.apply(f4, 0, { t: 'setup', cells: IV.makeSetup(f4, 0, 'balanced', [], () => 0.5) });
  a = top(f4b, 0);
  ok(a.k === 'wait' && /^Your army is in place\. Waiting for P1 and P2 and P3/.test(a.text), `setup, locked in, others hiding: "${a.text}"`);
  ok(g2.phase === 'play', 'a full layout from Fill the rest starts the battle');
}

// ---------- the 💡 advice line in play ----------
{ // a sure capture: your Major next to their known Captain
  const st = stage([...flags, [0, 7, 5, 4], [1, 6, 4, 4, { seen: true, seenAt: 9, moved: true }], [1, 4, 0, 0]]);
  const a = top(st, 0);
  ok(a.k === 'take' && a.text === 'Your Major (7) can take their Captain (6) next to it: a sure win.' && a.cell === at(4, 4) && a.sel === at(5, 4), `a sure capture: "${a.text}"`);
}
{ // your Spy on their known Marshal comes first
  const st = stage([...flags, [0, 1, 5, 4], [0, 7, 5, 0], [1, 10, 4, 4, { seen: true, seenAt: 9, moved: true }], [1, 6, 4, 0, { seen: true, seenAt: 9 }]]);
  const a = top(st, 0);
  ok(a.k === 'spy' && /^Your Spy can take their Marshal: the Spy wins when it attacks first\.$/.test(a.text), `the Spy and the Marshal: "${a.text}"`);
}
{ // an enemy piece next to your flag
  const st = stage([[0, 0, 9, 4], [1, 0, 0, 9], [0, 8, 8, 3], [1, -1 + 5, 8, 4, { moved: true }], [1, 2, 0, 0], [1, 9, 0, 1]]);
  // their piece at (8,4) is a Lieutenant, unknown to you; your Colonel can attack it
  const v = V(st, 0), a = H.advice(v, 0)[0];
  ok(a.k === 'flagDanger' && /^An enemy piece is next to your flag! Attack it with your Colonel \(8\): wins \d+%\.$/.test(a.text) && a.cell === at(8, 4) && a.sel === at(8, 3), `a threat to your flag: "${a.text}"`);
  const g = IV.guess(v, v.pieces[3]); let w = 0; for (const r in g) if (['win', 'defuse'].includes(IV.battle(v.opts, { r: 8 }, { r: +r }).res)) w += g[r];
  ok(new RegExp(`wins ${Math.round(w * 100)}%`).test(a.text), `the odds are the engine's own (${Math.round(w * 100)}%: Marshal and General unseen, the rest it beats)`);
  ok(H.status(v, 0).some(s => s.k === 'flag' && s.level === 'danger' && s.text === '⚠ 1 enemy piece next to your flag'), 'the flag\'s status line warns');
}
{ // a threat to a good piece: their known Marshal can reach your General
  const st = stage([...flags, [0, 9, 5, 4], [1, 10, 4, 4, { seen: true, seenAt: 9, moved: true }], [1, 4, 0, 0]]);
  const a = top(st, 0);
  ok(a.k === 'threat' && /^Their Marshal \(10\) can reach your General \(9\) and beats it\. Move your General away \(\d squares to go\), or attack first\.$/.test(a.text), `a threat: "${a.text}"`);
  const I = H.intents(V(st, 0), 0).find(g => g.id === 3);
  ok(I && I.lines[0] === 'Next Gen. Hale turn: it can attack your General (9) and would win.' && I.targets[0].win === 1, `its intent: "${I && I.lines[0]}"`);
}
{ // a Miner next to a piece that hasn't moved: the bomb chance from what is left
  const st = stage([...flags, [0, 3, 5, 4], [1, 11, 4, 4], [1, 11, 0, 3], [1, 4, 0, 4], [1, 2, 0, 5, { moved: true }]]);
  const v = V(st, 0), g = IV.guess(v, v.pieces[3]), a = H.advice(v, 0).find(x => x.k === 'miner');
  ok(!!a && a.text.startsWith(`The piece your Miner can reach hasn't moved: ${Math.round(g[11] * 100)}% it's a bomb.`), `a Miner and a likely bomb: "${a && a.text}"`);
}
{ // short memory: their Marshal fades after this turn
  const st = stage([...flags, [0, 4, 9, 9], [1, 10, 2, 2, { seen: true, seenAt: 5, moved: true }]], { fade: true });
  const v = V(st, 0); ok(IV.memoryLeft(v, v.pieces[3]) === 1, 'staged: their Marshal is remembered 1 more turn');
  const a = H.advice(v, 0).find(x => x.k === 'fade');
  ok(!!a && a.text === 'Short memory: you\'ll forget their Marshal (10) after this turn. Tap this line to see where it stands.' && a.cell === at(2, 2), `short memory: "${a && a.text}"`);
  ok(H.status(v, 0).some(s => s.text === '⏳ 1 known rank of theirs fades after this turn'), 'the status line counts it');
}
{ // the two-square rule
  const st = stage([...flags, [0, 5, 6, 0], [1, 4, 0, 4]]); st.last[0] = { id: 2, a: at(6, 0), b: at(7, 0), n: 3 };
  const a = H.advice(V(st, 0), 0).find(x => x.k === 'rule2');
  ok(!!a && a.text === 'Two-square rule: your Lieutenant can\'t shuttle back again. Move it somewhere new, or move another piece.', `the two-square rule: "${a && a.text}"`);
}
{ // a Scout probe down an open lane
  const st = stage([...flags, [0, 2, 9, 4], [1, 7, 0, 4, { moved: true }], [0, 2, 9, 5]]);
  const a = H.advice(V(st, 0), 0).find(x => x.k === 'probe');
  ok(!!a && a.text === 'Probe with a Scout: one can reach an unknown piece that has moved. Scouts are cheap (you have 2), and the fight shows its rank.', `a Scout probe: "${a && a.text}"`);
}
{ // someone else's turn
  const st = stage([...flags, [0, 4, 9, 9], [1, 4, 0, 4]]); st.turn = 1;
  const a = H.advice(V(st, 0), 0);
  ok(a.length === 1 && a[0].k === 'watch' && /^Gen\. Hale is moving\. A piece that moves can't be a bomb or the flag/.test(a[0].text), `their turn: "${a[0].text}"`);
}
{ // the real choices of a selected piece, side by side
  const st = stage([...flags, [0, 8, 5, 4], [1, -1 + 4, 4, 4, { moved: true }], [1, 11, 0, 4]]);
  const o = H.options(V(st, 0), 0, at(5, 4));
  ok(o.length === 3 && o[0].attack && /^win \d+% · lose \d+%/.test(o[0].sub) && o[1].title === 'Step sideways' && o[2].title === 'Step back' && o.slice(1).every(x => !x.attack && x.sub === 'no enemy next to it'), `a Colonel beside a lake, 3 choices: ${o.map(x => `${x.title} (${x.sub})`).join(' | ')}`);
  ok(o.every(x => !IV.check(st, 0, { t: 'move', from: at(5, 4), to: x.to })), 'every choice is a legal move');
}

// ---------- it reads only what the seat may see ----------
function shuffleHidden(st, pid, seed) {
  const s = JSON.parse(JSON.stringify(st)); let x = seed;
  const rnd = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (const owner of s.players.map(p => p.id)) {
    if (IV.allied(s, owner, pid)) continue;
    for (const moved of [false, true]) {
      const hid = s.pieces.filter(p => p.alive && p.o === owner && !IV.knows(s, pid, p) && p.moved === moved), rs = hid.map(p => p.r);
      for (let i = rs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rs[i], rs[j]] = [rs[j], rs[i]]; } hid.forEach((p, i) => (p.r = rs[i]));
    }
  }
  return s;
}
const everything = (st, pid) => {
  const v = V(st, pid), mine = v.pieces.filter(p => p.alive && p.o === pid);
  return JSON.stringify([H.advice(v, pid), H.status(v, pid), H.intents(v, pid), v.board.map((_, c) => H.card(v, pid, c, mine[0] && mine[0].pos)), mine.slice(0, 6).map(p => H.options(v, pid, p.pos))]);
};
function game(g) {
  const four = g % 3 === 2, n = four ? 4 : 2;
  const options = { quick: g % 7 === 3, movingBombs: g % 4 === 1, powers: g % 5 >= 3, teams: four && g % 2 === 0, fade: g % 6 >= 4 };
  let st = IV.newGame({ seed: g * 7919 + 3, players: Array.from({ length: n }, (_, i) => ({ name: 'B' + i, bot: true })), options });
  for (let p = 0; p < n; p++) st = IV.apply(st, p, IV.botAction(st, p));
  return st;
}
{
  let checks = 0, diff = 0, changedHidden = 0;
  for (let g = 0; g < 12; g++) {
    let st = game(g), k = 0;
    while (st.phase === 'play' && k++ < 2000) {
      if (st.ply % 41 === 7) for (const pid of st.players.map(p => p.id).filter(i => !st.players[i].out)) {
        const sh = shuffleHidden(st, pid, st.ply + g);
        if (JSON.stringify(sh.pieces) !== JSON.stringify(st.pieces)) changedHidden++;
        checks++; if (everything(st, pid) !== everything(sh, pid)) diff++;
      }
      st = IV.apply(st, st.turn, IV.botAction(st, st.turn));
    }
  }
  ok(checks > 100 && changedHidden > checks * 0.8 && diff === 0, `shuffling the hidden enemy ranks never changes the advice, status, intents, cards or choices (${checks} checks, ${changedHidden} with ranks moved, ${diff} differences)`);
}

// ---------- every checklist agrees with IV.check over real games ----------
{
  let n = 0, bad = 0, blocked = 0, rule2 = 0, pieces = 0; const reasons = {};
  for (let g = 0; g < NG; g++) {
    let st = game(g), k = 0;
    while (st.phase === 'play' && k++ < 3000) {
      if (k % 3 === 0) {
        const pid = (k % 9 === 0) ? (st.turn + 1) % st.players.length : st.turn, v = V(st, pid), F = IV.field(st);
        const mine = st.pieces.filter(p => p.alive && p.o === pid), p = mine[k % Math.max(1, mine.length)];
        const froms = [p ? p.pos : 0, (k * 37) % (F.W * F.H)];
        for (const from of froms) {
          const pc = H.pieceChecklist(v, pid, from), any = [...Array(F.W * F.H).keys()].some(to => !IV.check(st, pid, { t: 'move', from, to }));
          pieces++; if (pc.ok !== any) { bad++; if (bad < 5) console.log('  piece', g, st.ply, from, JSON.stringify(pc.items)); }
          if (!pc.ok) pc.missing.forEach(m => (reasons['piece:' + m] = (reasons['piece:' + m] || 0) + 1));
          for (let to = 0; to < F.W * F.H; to++) {
            const c = H.moveChecklist(v, pid, from, to), e = IV.check(st, pid, { t: 'move', from, to }); n++;
            if (c.ok !== !e) { bad++; if (bad < 5) console.log('  move', g, st.ply, from, to, e, JSON.stringify(c.items)); }
            if (!c.ok) { blocked++; reasons[c.missing[0]] = (reasons[c.missing[0]] || 0) + 1; if (c.missing.includes('rule2')) rule2++; }
          }
        }
      }
      st = IV.apply(st, st.turn, IV.botAction(st, st.turn));
    }
  }
  ok(bad === 0 && n > 100000, `the move and piece checklists agree with IV.check: ${n} moves and ${pieces} pieces over ${NG} games, ${bad} disagreements (blocked by: ${JSON.stringify(reasons)})`);
  // the two-square rule, staged: the checklist names it and agrees
  const st = stage([...flags, [0, 5, 6, 0], [1, 4, 0, 4]]); st.last[0] = { id: 2, a: at(6, 0), b: at(7, 0), n: 3 };
  const c = H.moveChecklist(V(st, 0), 0, at(6, 0), at(7, 0));
  ok(!c.ok && c.missing[0] === 'rule2' && c.first === '✗ two-square rule: 3 back-and-forth moves already; pick another square or piece' && /Two-square rule/.test(IV.check(st, 0, { t: 'move', from: at(6, 0), to: at(7, 0) })), `the two-square rule: ${c.items.map(i => i.text).join(' | ')} (rule2 seen in real games ${rule2} times)`);
  const bomb = stage([...flags, [0, 11, 8, 8], [1, 4, 0, 4]]), cb = H.pieceChecklist(V(bomb, 0), 0, at(8, 8));
  ok(!cb.ok && cb.first === '✗ bombs don\'t move (crawling bombs is off)', `a bomb: ${cb.items.map(i => i.text).join(' | ')}`);
  const far = H.moveChecklist(V(bomb, 0), 0, at(9, 0), at(8, 0));
  ok(!far.ok && far.first === '✗ the flag never moves', `the flag: ${far.items.map(i => i.text).join(' | ')}`);
}
{ // the setup checklist: real layouts, partial ones, and broken ones
  let n = 0, bad = 0; const reasons = {};
  for (let g = 0; g < NG; g++) {
    const st = IV.newGame({ seed: g + 1, players: [{ name: 'A' }, { name: 'B', bot: true }], options: { quick: g % 5 === 0 } });
    const full = IV.makeSetup(st, 0, ['balanced', 'fortress', 'blitz', 'trick'][g % 4], [], () => ((g * 9301 + 49297) % 233280) / 233280);
    const F = IV.field(st), away = IV.homeCells(F, 1)[0];
    const tries = [full, full.slice(0, g % full.length), full.slice(1), full.concat([[away, 2]]), full.map((x, i) => (i === 0 ? [away, x[1]] : x)), full.map((x, i) => (i === 1 ? [full[0][0], x[1]] : x)), full.map((x, i) => (i === 2 ? [x[0], 10] : x)), [], 'nope'];
    for (const cells of tries) {
      const c = H.setupChecklist(V(st, 0), 0, cells), e = IV.check(st, 0, { t: 'setup', cells }); n++;
      if (c.ok !== !e) { bad++; if (bad < 5) console.log('  setup', g, e, JSON.stringify(c.items)); }
      if (!c.ok) reasons[c.missing[0]] = (reasons[c.missing[0]] || 0) + 1;
    }
  }
  ok(bad === 0 && n >= NG * 9, `the setup checklist agrees with IV.check: ${n} layouts, ${bad} disagreements (${JSON.stringify(reasons)})`);
  const st = IV.newGame({ seed: 3, players: [{ name: 'A' }, { name: 'B', bot: true }] }), full = IV.makeSetup(st, 0, 'balanced', [], () => 0.3);
  const c = H.setupChecklist(V(st, 0), 0, full.filter(x => x[1] !== 11).slice(0, 30));
  ok(!c.ok && c.items.some(i => i.text === '✗ 30 of 40 placed') && c.items.some(i => i.text === '✗ 0 of 6 Bombs'), `a part layout: ${c.items.map(i => i.text).slice(0, 4).join(' | ')} …`);
}

// ---------- flows: every fight with its numbers ----------
{
  const total = 40, pad = list => list.concat(Array.from({ length: 34 }, (_, i) => [i % 2, 4, i % 2 ? 1 : 8, i >> 1 > 9 ? (i >> 1) - 10 : i >> 1]).filter(([, , r, c]) => !(r === 0 && c === 9) && !(r === 9 && c === 0))); // a fuller field
  const fight = (list, from, to, opts) => { const st = stage(pad(list), opts), st2 = IV.apply(st, 0, { t: 'move', from, to }); const e = st2.fxq.filter(x => x.kind === 'battle').pop(); return { st, st2, e, f: H.flow(e, V(st2, 0), 0) }; };
  const cnt = (st, o) => st.pieces.filter(p => p.alive && p.o === o).length;
  let r = fight([...flags, [0, 6, 5, 4], [1, 5, 4, 4]], at(5, 4), at(4, 4));
  ok(r.f.kind === 'gain' && r.f.n === 1 && r.f.text === `⚔ +1: your Captain (6) beat their Lieutenant (5). They have ${cnt(r.st2, 1)} of ${total} left.` && cnt(r.st2, 1) === cnt(r.st, 1) - 1, `a win: "${r.f.text}"`);
  r = fight([...flags, [0, 4, 5, 4], [1, 11, 4, 4]], at(5, 4), at(4, 4));
  ok(r.f.kind === 'loss' && r.f.n === -1 && r.f.text === `💥 −1: your Sergeant (4) hit a bomb. You have ${cnt(r.st2, 0)} of ${total} left. Now you know where that bomb is.`, `a bomb: "${r.f.text}"`);
  r = fight([...flags, [0, 3, 5, 4], [1, 11, 4, 4]], at(5, 4), at(4, 4));
  ok(r.f.kind === 'gain' && /^⛏️ \+1: your Miner \(3\) defused their bomb\. They have \d+ of 40 left\.$/.test(r.f.text), `a defuse: "${r.f.text}"`);
  r = fight([...flags, [0, 5, 5, 4], [1, 5, 4, 4]], at(5, 4), at(4, 4));
  ok(r.f.kind === 'both' && r.f.n === 0 && /^Both fall: your Lieutenant \(5\) and their Lieutenant \(5\)\. You have \d+ of 40 left\. They have \d+ of 40 left\.$/.test(r.f.text), `both fall: "${r.f.text}"`);
  r = fight([[0, 0, 9, 0], [1, 0, 4, 4], [0, 2, 5, 4]], at(5, 4), at(4, 4));
  ok(r.f.kind === 'flag' && r.f.text === '🏁 Your Scout (2) captured their flag!', `the flag: "${r.f.text}"`);
  r = fight([...flags, [0, 6, 5, 4], [1, 4, 4, 4]], at(5, 4), at(4, 4), { powers: true });
  ok(/⭐ It takes Veteran: \+1 rank in its next fight\.$/.test(r.f.text), `a power: "${r.f.text}"`);
  // their attack on you
  { const st = stage(pad([...flags, [0, 2, 5, 4], [1, 6, 4, 4]])); st.turn = 1; const st2 = IV.apply(st, 1, { t: 'move', from: at(4, 4), to: at(5, 4) }), e = st2.fxq.filter(x => x.kind === 'battle').pop(), f = H.flow(e, V(st2, 0), 0);
    ok(f.kind === 'loss' && f.n === -1 && f.text === `−1: their Captain (6) beat your Scout (2). You have ${cnt(st2, 0)} of ${total} left. Now you know that Captain.`, `their win: "${f.text}"`);
    const L = H.away(st2.fxq.filter(x => x.seq > st.fx.seq), V(st2, 0), 0);
    ok(L[0] === '−1: their Captain (6) beat your Scout (2). Now you know that Captain.' && L.includes('👣 Gen. Hale moved once.') && L.includes(`You have ${cnt(st2, 0)} of ${total} pieces left.`), `while you were away: ${L.join(' / ')}`); }
  // a Scout gives itself away by running
  { const st = stage([...flags, [0, 4, 9, 9], [1, 2, 0, 4]]); st.turn = 1; const st2 = IV.apply(st, 1, { t: 'move', from: at(0, 4), to: at(3, 4) }), f = H.flow(st2.fxq.filter(x => x.kind === 'move').pop(), V(st2, 0), 0);
    ok(f && f.kind === 'seen' && f.text === '👁 Their piece ran 3 squares: it\'s a Scout.', `a Scout's run: "${f && f.text}"`); }
  // every fight of real games: the step agrees with the counts (a captured flag takes that whole army off the field)
  let fights = 0, wrong = 0;
  for (let g = 0; g < 20; g++) {
    let st = game(g), k = 0;
    while (st.phase === 'play' && k++ < 3000) {
      const before = st; st = IV.apply(st, st.turn, IV.botAction(st, st.turn));
      for (const e of st.fxq.filter(x => x.kind === 'battle' && x.seq > (before.fx.seq || 0))) {
        const pid = 0, f = H.flow(e, V(st, pid), pid); if (!f) { wrong++; continue; } fights++;
        const me0 = before.pieces.filter(p => p.alive && p.o === pid).length, me1 = st.pieces.filter(p => p.alive && p.o === pid).length;
        if ((e.pid === pid || e.foe === pid) && e.res !== 'flag') { const foe = e.pid === pid ? e.foe : e.pid, f0 = before.pieces.filter(p => p.alive && p.o === foe).length, f1 = st.pieces.filter(p => p.alive && p.o === foe).length; if (st.phase === 'play' && (f.mine !== me1 || f.foe !== f1 || (f.n === 1 && f1 !== f0 - 1 && !st.players[foe].out) || (f.n === -1 && me1 !== me0 - 1 && !st.players[pid].out))) wrong++; } // a player knocked out (no piece left that can move) loses its whole army
      }
    }
  }
  ok(fights > 500 && wrong === 0, `every fight in 20 real games has its note, and its numbers match the field (${fights} fights, ${wrong} wrong)`);
}

// ---------- intents, cards and the tour ----------
{
  const st = stage([...flags, [0, 6, 5, 4], [1, 4, 4, 4, { moved: true }], [1, 2, 0, 5], [1, 11, 0, 4]]), v = V(st, 0), I = H.intents(v, 0);
  ok(I.length >= 2 && I.every(g => g.lines.every(l => /^Next Gen\. Hale turn: /.test(l))), `every enemy piece has its next turn: ${I.map(g => g.lines[0]).slice(0, 3).join(' / ')}`);
  const near = I.find(g => g.cell === at(4, 4));
  ok(near && /^Next Gen\. Hale turn: it can attack your Captain \(6\): it would win \d+%\.$/.test(near.lines[0]), `the unknown piece next to your Captain: "${near && near.lines[0]}"`);
  const cd = H.card(v, 0, at(4, 4), at(5, 4));
  ok(cd.title === 'Gen. Hale: unknown piece' && /^👣 It has moved/.test(cd.kind) && /^Could be: /.test(cd.lines[0]) && cd.lines.some(l => /^If your Captain attacks: wins \d+%, loses \d+%/.test(l)) && cd.intent && cd.intent[0] === near.lines[0], `its card: ${cd.title} · ${cd.kind} · ${cd.lines.join(' · ')}`);
  const my = H.card(v, 0, at(5, 4));
  ok(my.title === 'Your Captain (6)' && my.lines.some(l => /^⚠ Next Gen\. Hale turn:/.test(l)) && my.lines.includes('Hidden: the enemy doesn\'t know what it is.'), `your piece's card: ${my.lines.join(' · ')}`);
  ok(H.card(v, 0, at(4, 2)).title === 'Lake', 'a lake has its card');
}
{
  const T = H.TOUR, base = H.tourSteps({}), all = H.tourSteps({ powers: true, fade: true, movingBombs: true });
  ok(base.length >= 6 && base.length <= 10 && all.length <= 10 && all.length === base.length + 1, `the tour: ${base.length} steps (${all.length} with options on): ${all.map(s => s.id).join(', ')}`);
  ok(all.every(s => s.id && s.title && s.text && s.text.length > 40 && s.target), 'every step has an id, a title, text and a target');
  ok(new Set(T.map(s => s.id)).size === T.length, 'step ids are unique');
  const tr = all.find(s => s.wait === 'act'); ok(!!tr && tr.title === 'Try it now', 'one step says "Try it now" and waits for the real action');
  const os = all.find(s => s.id === 'options'); ok(/Powers/.test(os.text) && /Short memory/.test(os.text) && /Crawling bombs/.test(os.text), 'the options step explains the options that are on');
  const o1 = H.optionStep({ powers: true, fade: true }, ['fade']);
  ok(o1 && o1.keys.join() === 'powers' && /Powers/.test(o1.text) && !/Short memory/.test(o1.text) && H.optionStep({ fade: true }, ['fade']) === null && H.optionStep({}, []) === null, 'after the tour, one card the first time an option is on, then never again');
  const audit = ['Fill the rest', 'Presets', 'two-square rule', 'Spy', 'Miner', '🔑'];
  ok(audit.every(w => all.some(s => s.text.includes(w))), `it covers the audit's list: ${audit.join(', ')}`);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
