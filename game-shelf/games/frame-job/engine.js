/* Frame Job: the rules. Pure and deterministic: no window, document, timers or Math.random.
 * The state is plain JSON. Seats (pid): 0 = the thief, 1..3 = the three detectives.
 * Everything the thief knows and the detectives don't lives in st.secret (his square, his trail, the cameras he
 * snipped, the true locks on the eight ways out and what he has learned about them). FJ.strip(st) drops it.
 * Online the secret never enters the shared room: the thief's device keeps it and answers the detectives' questions
 * (a detective's move, Eyes, a camera, the motion sensors, the dog, the UV lamp, a seal) with { t: 'answer' }.
 * Locally the same 'answer' step runs at once. So one list of actions replays a whole game anywhere.
 * Dec 18, 2026 (suggestion #26, "the alarm should sound only after the thief has had a chance to leave"): cutting is
 * quiet. A piece being cut, or taken this turn, carries hid:1 and its public status in pub; FJ.strip shows the public
 * one. The display alarm rings when his turn ends after he takes it, so he has had his walk to get away; the haze then
 * starts from the empty frame. Someone who sees him on the frame sees the rope down too (the cut goes public).
 * Dec 18 (#19, a detective camping the doorway of the room the alarm just named while the others close in): with the
 * alarm after he leaves, no alarm names a room he is stuck in any more. Blocking a doorway on other clues stays. */
(function (root) {
  'use strict';
  const D = root.FJData || (typeof require === 'function' ? require('./data.js') : null);
  const N = D.N;
  const idx = (x, y) => y * N + x, X = i => i % N, Y = i => (i / N) | 0;
  const man = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---------- numbers (DESIGN.md) ----------
  const R = {
    thiefMoves: 4, sprintMoves: 2, takeSteps: 1, need: 3, camRange: 5, sniffRange: 3, uvRange: 2, uvRounds: 3, dartRange: 4,
    sleep: 2, smokeTurns: 3, powerTurns: 3, seals: 3, locked: 3,
    start: { darts: 2, smoke: 2, sprint: 1, picks: 1 },
    faces: ['eyes', 'eyes', 'cam', 'cam', 'motion', 'motion'],
    rounds: 24
  };

  // ---------- seeded generator (mulberry32), its state in st.rng ----------
  function rnd(st) {
    let t = (st.rng = (st.rng + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const rint = (st, n) => Math.floor(rnd(st) * n);
  function hash(...xs) { let h = 2166136261 >>> 0; for (const x of xs) { const s = String(x); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= 0x9e37; h = Math.imul(h, 2246822507) >>> 0; } return h >>> 0; }

  // ---------- the building ----------
  const ROOM = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) ROOM.push(D.roomAt(x, y));
  const EXIT_AT = {}; D.EXITS.forEach((e, i) => { EXIT_AT[idx(e.x, e.y)] = i; });
  const INNER = D.EXITS.map(e => idx(e.x === 0 ? 1 : e.x === N - 1 ? N - 2 : e.x, e.y === 0 ? 1 : e.y === N - 1 ? N - 2 : e.y));
  const DOOR = {}; D.DOORS.forEach(d => { const a = idx(d.a[0], d.a[1]), b = idx(d.b[0], d.b[1]); DOOR[a + ',' + b] = DOOR[b + ',' + a] = d.room; });
  const isPerim = i => { const x = X(i), y = Y(i); return x === 0 || y === 0 || x === N - 1 || y === N - 1; };
  const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  // can you step (or see) straight from square a to the next square b? Walls only; who stands where is checked elsewhere.
  function open(a, b) {
    const ax = X(a), ay = Y(a), bx = X(b), by = Y(b);
    if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) return false;
    const pa = isPerim(a), pb = isPerim(b);
    if (pa || pb) {
      if (pa && pb) return false;
      const e = pa ? a : b, inn = pa ? b : a;
      return EXIT_AT[e] !== undefined && INNER[EXIT_AT[e]] === inn;
    }
    const ra = ROOM[a], rb = ROOM[b];
    if (ra === rb) return true;
    return !!DOOR[a + ',' + b];
  }
  const NB = []; for (let i = 0; i < N * N; i++) { const x = X(i), y = Y(i), l = []; for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if (inside(x + dx, y + dy) && open(i, idx(x + dx, y + dy))) l.push(idx(x + dx, y + dy)); NB.push(l); }
  const WALK = []; for (let i = 0; i < N * N; i++) if (NB[i].length) WALK.push(i);
  const ART_I = D.ART_SLOTS.map(s => idx(s[0], s[1])), CAM_I = D.CAMERAS.map(c => idx(c[0], c[1])), POWER_I = idx(D.POWER[0], D.POWER[1]);
  const EXIT_I = D.EXITS.map(e => idx(e.x, e.y));

  // can someone looking from a see b? Same room (not a hallway), or a straight line with no wall; smoke blocks.
  function los(st, a, b) {
    const sm = st.smoke.map(s => s.i);
    if (sm.includes(a) || sm.includes(b)) return false;
    if (a === b) return true;
    const ra = ROOM[a];
    if (ra !== 'hall' && ra !== 'outside' && ra === ROOM[b]) return true;
    const ax = X(a), ay = Y(a), bx = X(b), by = Y(b);
    if (ax !== bx && ay !== by) return false;
    const sx = Math.sign(bx - ax), sy = Math.sign(by - ay);
    let cx = ax, cy = ay;
    while (cx !== bx || cy !== by) {
      const nx = cx + sx, ny = cy + sy, c = idx(cx, cy), n = idx(nx, ny);
      if (!open(c, n)) return false;
      if (n !== b && sm.includes(n)) return false;
      cx = nx; cy = ny;
    }
    return true;
  }
  const awakeDets = st => st.dets.map((d, k) => k).filter(k => st.dets[k].sleep === 0);
  const seenByDets = (st, i) => awakeDets(st).filter(k => los(st, idx(st.dets[k].x, st.dets[k].y), i));
  const camSees = (st, n, i) => st.power === 0 && man([X(CAM_I[n]), Y(CAM_I[n])], [X(i), Y(i)]) <= R.camRange && los(st, CAM_I[n], i);

  // ---------- moving ----------
  const detAt = st => st.dets.map(d => idx(d.x, d.y));
  const pubSt = a => (a.hid ? a.pub : a.st);
  const artAt = (st, i) => st.art.findIndex(a => a.i === i);
  // the thief can't walk into a detective; detectives walk past a roped-off piece but can't stop on one (a piece
  // being cut has its rope down, so they can stop there)
  function bfs(st, from, max, who) {
    const block = who === 'thief' ? new Set(detAt(st)) : new Set();
    const dist = { [from]: 0 }, prev = {}, q = [from];
    while (q.length) {
      const c = q.shift(); if (dist[c] >= max) continue;
      for (const n of NB[c]) { if (dist[n] !== undefined || block.has(n)) continue; dist[n] = dist[c] + 1; prev[n] = c; q.push(n); }
    }
    return { dist, prev };
  }
  const canStop = (st, i, who) => {
    if (who === 'thief') return true;
    const a = artAt(st, i); return a < 0 || pubSt(st.art[a]) !== 'on';
  };
  function reach(st, from, max, who) {
    const { dist } = bfs(st, from, max, who), out = [];
    for (const k in dist) { const i = +k; if (i !== from && canStop(st, i, who)) out.push(i); }
    return out;
  }
  function pathTo(st, from, to, max, who) {
    const { dist, prev } = bfs(st, from, max, who);
    if (dist[to] === undefined || to === from || !canStop(st, to, who)) return null;
    const p = [to]; let c = to; while (c !== from) { c = prev[c]; p.unshift(c); }
    return p;
  }
  function expand(st, set, k) { // every square the thief could be on after up to k more steps from any square in set
    const block = new Set(detAt(st)), dist = {}, q = [];
    for (const i of set) { dist[i] = 0; q.push(i); }
    while (q.length) { const c = q.shift(); if (dist[c] >= k) continue; for (const n of NB[c]) { if (dist[n] !== undefined || block.has(n)) continue; dist[n] = dist[c] + 1; q.push(n); } }
    return Object.keys(dist).map(Number);
  }

  // ---------- a new game ----------
  function newGame(seed, opt) {
    opt = opt || {};
    const rounds = opt.rounds || R.rounds;
    const st = {
      v: 0, rng: hash('fj', seed | 0) | 0, bs: hash('bots', seed | 0, 7) | 0, opt: { rounds },
      round: 1, phase: 'enter', di: 0,
      art: [], cams: D.CAMERAS.map((c, n) => ({ n, i: CAM_I[n], known: 'ok' })),
      exits: D.EXITS.map((e, k) => ({ k, i: EXIT_I[k], sealed: false, shown: null })),
      dets: D.DETECTIVES.map(d => ({ x: d.start[0], y: d.start[1], sleep: 0 })),
      th: { bag: [], darts: R.start.darts, smoke: R.start.smoke, sprint: R.start.sprint, picks: R.start.picks, seen: null, sprinted: false },
      smoke: [], power: 0, seals: R.seals, prints: [], cloud: EXIT_I.slice(), base: null,
      dt: null, ask: null, over: null, alarm: 1,
      pers: { thief: hash('pt', seed | 0) % 4, dets: hash('pd', seed | 0) % 4 },
      log: [], fx: [], secret: null
    };
    // nine pieces drawn from the collection
    const pool = D.CATALOG.map((c, k) => k);
    for (let i = pool.length - 1; i > 0; i--) { const j = rint(st, i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    st.art = D.ART_SLOTS.map((s, k) => ({ k, c: pool[k], i: ART_I[k], room: s[2], st: 'on', cutR: 0 }));
    say(st, 'all', 'The museum is closed for the night. Somewhere outside, a thief is choosing a way in.');
    return st;
  }

  // ---------- logs and effects ----------
  function say(st, who, text, sec) { const e = { r: st.round, who, text }; if (sec) { st.secret.log.push(e); if (st.secret.log.length > 40) st.secret.log.shift(); } else { st.log.push(e); if (st.log.length > 60) st.log.shift(); } }
  function fx(st, e, sec) { e.v = st.v; const L = sec ? st.secret.fx : st.fx; e.q = L.length ? L[L.length - 1].q + 1 : 1; L.push(e); if (L.length > 30) L.shift(); }
  const artName = (st, a) => D.CATALOG[st.art[a].c].title;
  const detName = k => D.DETECTIVES[k].name;
  const roomName = r => (r === 'hall' || r === 'outside' ? 'the hallways' : D.ROOMS[r].name);

  // ---------- who acts ----------
  function actor(st) {
    if (st.over) return -1;
    if (st.ask || st.phase === 'enter' || st.phase === 'thief') return 0;
    return 1 + st.di;
  }
  const strip = st => { const s = clone(st); s.secret = null;
    s.th.bag = s.th.bag.filter(k => !s.art[k].hid); // taken this turn: public when his turn ends
    for (const a of s.art) if (a.hid) { if (a.pub === 'on') a.cutR = 0; a.st = a.pub; delete a.hid; delete a.pub; }
    return s; };
  const view = (st, pid) => (pid === 0 ? st : strip(st));

  // ---------- checking an action ----------
  function thiefLeft(st) { const s = st.secret; return s && s.lr === st.round ? s.left : R.thiefMoves; }
  function check(st, pid, a) {
    if (!a || typeof a.t !== 'string') return 'no action';
    if (st.over) return 'the game is over';
    if (pid !== actor(st)) return 'not your turn';
    if (st.ask) return a.t === 'answer' ? (st.secret ? null : 'the thief\'s device has to answer') : 'waiting for the answer';
    if (a.t === 'answer') return 'nothing to answer';
    if (st.phase === 'enter') {
      if (a.t !== 'enter') return 'pick a way in first';
      return Number.isInteger(a.exit) && a.exit >= 0 && a.exit < D.EXITS.length ? null : 'pick one of the eight ways in';
    }
    return pid === 0 ? checkThief(st, a) : checkDet(st, pid - 1, a);
  }
  function checkThief(st, a) {
    const s = st.secret; if (!s) return 'the thief\'s secret is on another device';
    const pos = s.pos, ai = artAt(st, pos), th = st.th;
    const left = thiefLeft(st);
    switch (a.t) {
      case 'move': {
        if (!Number.isInteger(a.to)) return 'tap a square';
        if (left <= 0) return 'no steps left this turn';
        return pathTo(st, pos, a.to, left, 'thief') ? null : 'too far, or a wall or a detective is in the way';
      }
      case 'cut': return ai >= 0 && st.art[ai].st === 'on' ? null : 'stand on a piece that is still on display';
      case 'steal': return ai >= 0 && st.art[ai].st === 'cut' && st.art[ai].cutR < st.round ? null : (ai >= 0 && st.art[ai].st === 'cut' ? 'the case opens next turn' : 'stand on a piece you started cutting');
      case 'snip': { const c = CAM_I.indexOf(pos); return c >= 0 && !s.cut.includes(c) ? null : 'stand on a camera that still works'; }
      case 'power': return pos === POWER_I ? (st.power === 0 ? null : 'the power is already off') : 'stand on the fuse box in the Power Room';
      case 'dart': {
        if (th.darts <= 0) return 'no sleep darts left';
        const d = st.dets[a.d]; if (!d) return 'pick a detective';
        if (d.sleep > 0) return 'that detective is already asleep';
        return man([X(pos), Y(pos)], [d.x, d.y]) <= R.dartRange ? null : `too far: darts reach ${R.dartRange} squares`;
      }
      case 'smoke': return th.smoke > 0 ? (st.smoke.some(c => c.i === pos) ? 'there is smoke here already' : null) : 'no smoke bombs left';
      case 'sprint': return th.sprint > 0 ? (th.sprinted ? 'one sprint a turn' : null) : 'no sprints left';
      case 'pick': { const e = EXIT_AT[pos]; if (e === undefined) return 'stand on a door or window'; if (st.exits[e].sealed) return 'the detectives sealed this one'; if (!s.locks[e]) return 'it is already open'; return th.picks > 0 ? null : 'no lockpicks left'; }
      case 'escape': { const e = EXIT_AT[pos]; if (e === undefined) return 'stand on a door or window'; if (st.exits[e].sealed) return 'the detectives sealed this one'; if (s.locks[e]) return 'it is locked'; return th.bag.length >= R.need ? null : `you need ${R.need} pieces to leave`; }
      case 'end': return null;
      default: return 'not something the thief can do';
    }
  }
  function checkDet(st, k, a) {
    const d = st.dets[k], dt = st.dt, here = idx(d.x, d.y);
    if (d.sleep > 0) return a.t === 'skip' ? null : `${detName(k)} is asleep this turn`;
    if (a.t === 'skip') return 'only a sleeping detective skips';
    if (!dt.roll) return a.t === 'roll' ? null : 'roll the dice first';
    switch (a.t) {
      case 'roll': return 'already rolled';
      case 'move': if (dt.left <= 0) return 'no steps left'; return Number.isInteger(a.to) && pathTo(st, here, a.to, dt.left, 'det') ? null : 'too far, or you can\'t stop on a roped-off piece';
      case 'eyes': case 'motion': return dt.face === a.t ? (dt.used.face ? 'the action die is used' : null) : `the action die shows ${FACE_NAME[dt.face]}`;
      case 'cam': if (dt.face !== 'cam') return `the action die shows ${FACE_NAME[dt.face]}`; if (dt.used.face) return 'the action die is used'; return Number.isInteger(a.n) && st.cams[a.n] ? null : 'pick a camera';
      case 'sniff': case 'uv': return dt.used.sniff || dt.used.uv ? 'one tool a turn: the dog or the UV lamp' : null;
      case 'seal': {
        if (dt.used.seal) return 'one seal a turn'; if (st.seals <= 0) return 'no padlocks left';
        const e = st.exits[a.e]; if (!e) return 'pick a door or window'; if (e.sealed) return 'already sealed';
        return man([d.x, d.y], [X(e.i), Y(e.i)]) <= 1 ? null : 'stand next to it (or on it)';
      }
      case 'end': return null;
      default: return 'not something a detective can do';
    }
  }
  const FACE_NAME = { eyes: 'Eyes', cam: 'Camera', motion: 'Motion' };

  // ---------- applying an action ----------
  function apply(st0, pid, a) {
    const err = check(st0, pid, a); if (err) throw new Error(err + ' (' + JSON.stringify(a) + ')');
    const st = clone(st0); st.v++;
    if (a.t === 'answer') answer(st);
    else if (st.phase === 'enter') enter(st, a);
    else if (pid === 0) thiefAct(st, a);
    else detAct(st, pid - 1, a);
    return st;
  }
  function enter(st, a) {
    const locks = D.EXITS.map(() => false), order = D.EXITS.map((e, k) => k);
    let h = hash('locks', a.salt || 0, st.rng);
    for (let i = order.length - 1; i > 0; i--) { h = hash(h, i); const j = h % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    for (let i = 0; i < R.locked; i++) locks[order[i]] = true;
    const pos = EXIT_I[a.exit];
    st.secret = { pos, entry: a.exit, locks, known: D.EXITS.map(() => null), cut: [], trail: [{ i: pos, r: 1 }], left: R.thiefMoves, lr: 1, mv: 0, log: [], fx: [] };
    st.secret.known[a.exit] = locks[a.exit];
    st.phase = 'thief'; st.base = EXIT_I.slice();
    say(st, 'all', 'The thief is inside! Nobody saw which door or window.');
    say(st, 'thief', `You slipped in through the ${D.EXITS[a.exit].name}. It is ${locks[a.exit] ? 'locked behind you (a lockpick opens it)' : 'unlocked: a way out'}.`, true);
    fx(st, { k: 'enter' }); fx(st, { k: 'tmove', path: [pos], exit: a.exit }, true);
  }
  function pin(st, i) { st.base = [i]; }
  function thiefAct(st, a) {
    const s = st.secret, th = st.th;
    if (s.lr !== st.round) { s.lr = st.round; s.left = R.thiefMoves; s.mv = 0; }
    const pos = s.pos, ai = artAt(st, pos);
    switch (a.t) {
      case 'move': {
        const p = pathTo(st, pos, a.to, s.left, 'thief');
        s.left -= p.length - 1; s.pos = a.to; s.mv++;
        for (const i of p.slice(1)) s.trail.push({ i, r: st.round });
        if (s.trail.length > 60) s.trail.splice(0, s.trail.length - 60);
        // walking away from a piece you were cutting leaves it behind
        if (ai >= 0 && st.art[ai].st === 'cut') { const a0 = st.art[ai], quiet = a0.hid; a0.st = 'on'; a0.cutR = 0; delete a0.hid; delete a0.pub;
          if (quiet) say(st, 'thief', `You left ${artName(st, ai)} half-cut. Nobody noticed: it is back on display.`, true);
          else { say(st, 'all', `The thief left ${artName(st, ai)} half-cut. It is back on display.`); fx(st, { k: 'abandon', a: ai }); } }
        const e = EXIT_AT[a.to];
        if (e !== undefined && s.known[e] === null) { s.known[e] = s.locks[e]; say(st, 'thief', `The ${D.EXITS[e].name} is ${s.locks[e] ? 'locked' : 'unlocked'}.`, true); fx(st, { k: 'peek', e, locked: s.locks[e] }, true); }
        fx(st, { k: 'tmove', path: p }, true);
        break;
      }
      case 'cut':
        st.art[ai].st = 'cut'; st.art[ai].cutR = st.round; st.art[ai].hid = 1; st.art[ai].pub = 'on'; s.left = 0;
        say(st, 'thief', `You start cutting ${artName(st, ai)} out of its frame, quietly. It comes free next turn; the alarm rings once you take it and walk away.`, true);
        fx(st, { k: 'qcut', a: ai, i: pos }, true);
        break;
      case 'steal': take(st, ai); break;
      case 'snip':
        s.cut.push(CAM_I.indexOf(pos));
        say(st, 'thief', `You snipped camera ${CAM_I.indexOf(pos) + 1}. Its screen still looks fine to the detectives until they check it.`, true);
        fx(st, { k: 'snip', n: CAM_I.indexOf(pos) }, true);
        break;
      case 'power':
        st.power = R.powerTurns; pin(st, pos); st.alarm = Math.max(st.alarm, 2);
        say(st, 'all', `The lights go out! Someone pulled the fuse in the Power Room. Cameras and motion sensors are off for ${R.powerTurns} turns.`);
        fx(st, { k: 'power', i: pos });
        break;
      case 'dart': {
        const d = st.dets[a.d]; d.sleep = R.sleep; th.darts--;
        // he was within dart range of that detective
        st.base = expand(st, st.base, R.thiefMoves + (th.sprinted ? R.sprintMoves : 0)).filter(i => man([X(i), Y(i)], [d.x, d.y]) <= R.dartRange);
        say(st, 'all', `Thwip! A sleep dart hit ${detName(a.d)}, who is snoring for ${R.sleep} turns. (The thief was within ${R.dartRange} squares.)`);
        fx(st, { k: 'dart', d: a.d });
        break;
      }
      case 'smoke':
        th.smoke--; st.smoke.push({ i: pos, t: R.smokeTurns }); pin(st, pos);
        say(st, 'all', 'A smoke bomb! Thick smoke hides that square from eyes and cameras for 3 turns.');
        fx(st, { k: 'smoke', i: pos });
        break;
      case 'sprint':
        th.sprint--; th.sprinted = true; s.left += R.sprintMoves;
        say(st, 'all', 'Running footsteps echo somewhere: the thief sprints (2 extra steps this turn).');
        fx(st, { k: 'sprint' });
        break;
      case 'pick': {
        const e = EXIT_AT[pos]; s.locks[e] = false; s.known[e] = false; th.picks--;
        say(st, 'thief', `You picked the lock on the ${D.EXITS[e].name}. It is open now.`, true);
        fx(st, { k: 'pick', e }, true);
        break;
      }
      case 'escape': {
        const e = EXIT_AT[pos]; ringAlarm(st, null);
        st.over = { win: 'thief', why: 'escaped', e, r: st.round };
        say(st, 'all', `The thief escaped through the ${D.EXITS[e].name} with ${th.bag.length} pieces!`);
        fx(st, { k: 'escape', e, i: pos }); fx(st, { k: 'over' });
        break;
      }
      case 'end': endThief(st); break;
    }
  }
  function take(st, ai) {
    const th = st.th, a = st.art[ai], c = D.CATALOG[a.c];
    a.pub = a.hid ? a.pub : 'cut'; a.hid = 1; a.st = 'gone'; th.bag.push(ai); st.secret.alarmAt = a.i;
    st.secret.left = Math.max(0, st.secret.left - R.takeSteps); // lifting the canvas out takes a moment (balance: README)
    say(st, 'thief', `You have ${c.title}! Lifting it out took a step. The alarm rings when your turn ends: get away from the frame first.`, true);
  }
  // the display alarm for a piece taken this turn: public now (end of his turn, or as he escapes)
  function ringAlarm(st) {
    const th = st.th;
    for (const a of st.art) if (a.hid && a.st === 'gone') {
      delete a.hid; delete a.pub; const c = D.CATALOG[a.c]; st.alarm = th.bag.length >= 2 ? 3 : 2;
      say(st, 'all', `Alarm! ${c.title} (${c.by}) is gone from the ${D.ROOMS[a.room].name}. The thief has ${th.bag.length} of ${R.need}, and has already slipped away from the frame.`);
      fx(st, { k: 'steal', a: a.k, i: a.i });
    }
  }
  // he was seen on a frame he is cutting: the rope is down for everyone to see
  function revealCut(st) {
    const ai = artAt(st, st.secret.pos), a = ai >= 0 ? st.art[ai] : null;
    if (!a || !a.hid || a.st !== 'cut') return;
    delete a.hid; delete a.pub; st.alarm = Math.max(st.alarm, 2);
    say(st, 'all', `The rope is down at ${artName(st, ai)}: the thief is cutting it out of its frame! It comes free on his next turn.`);
    fx(st, { k: 'cut', a: ai, i: a.i });
  }
  function endThief(st) {
    const s = st.secret, th = st.th, B = R.thiefMoves + (th.sprinted ? R.sprintMoves : 0);
    const seen = seenByDets(st, s.pos), al = s.alarmAt; s.alarmAt = null;
    ringAlarm(st);
    if (seen.length) {
      th.seen = { i: s.pos, r: st.round, by: seen[0] }; st.cloud = [s.pos]; st.alarm = Math.max(st.alarm, 2);
      say(st, 'all', `${detName(seen[0])} spotted the thief! A grey marker shows where.`);
      fx(st, { k: 'spot', i: s.pos, by: seen[0] });
      revealCut(st);
    } else {
      let c = expand(st, st.base, B);
      if (al != null) { const near = new Set(expand(st, [al], Math.max(0, B - R.takeSteps))); c = c.filter(i => near.has(i)); } // he walked off from the empty frame
      st.cloud = c.filter(i => !seenByDets(st, i).length);
      if (!st.cloud.length) st.cloud = [s.pos]; // can't happen: his own square is never seen
    }
    s.trail.push({ i: s.pos, r: st.round });
    st.base = null; st.phase = 'det'; th.sprinted = false;
    st.dt = { roll: 0, face: null, left: 0, used: { face: false, sniff: false, uv: false, seal: false }, moved: 0 };
    fx(st, { k: 'turn', side: 'det', d: st.di });
  }
  function detAct(st, k, a) {
    const d = st.dets[k], dt = st.dt, here = idx(d.x, d.y);
    switch (a.t) {
      case 'skip':
        say(st, 'all', `${detName(k)} is asleep and misses this turn.`); fx(st, { k: 'skip', d: k }); endDet(st); break;
      case 'roll': {
        dt.roll = 1 + rint(st, 6); dt.face = R.faces[rint(st, 6)]; dt.left = dt.roll;
        say(st, 'all', `${detName(k)} rolled ${dt.roll} and ${FACE_NAME[dt.face]}.`);
        fx(st, { k: 'roll', d: k, n: dt.roll, face: dt.face });
        break;
      }
      case 'move': {
        const p = pathTo(st, here, a.to, dt.left, 'det');
        dt.left -= p.length - 1; dt.moved++; d.x = X(a.to); d.y = Y(a.to);
        fx(st, { k: 'dmove', d: k, path: p });
        st.ask = { k: 'land', d: k, i: a.to };
        break;
      }
      case 'eyes': dt.used.face = true; dt.left = 0; st.ask = { k: 'eyes', d: k }; break;
      case 'cam': dt.used.face = true; dt.left = 0; st.ask = { k: 'cam', d: k, n: a.n }; fx(st, { k: 'camask', n: a.n, d: k }); break;
      case 'motion': dt.used.face = true; dt.left = 0; st.ask = { k: 'motion', d: k }; break;
      case 'sniff': dt.used.sniff = true; dt.left = 0; st.ask = { k: 'sniff', d: k, i: here }; break;
      case 'uv': dt.used.uv = true; dt.left = 0; st.ask = { k: 'uv', d: k, i: here }; break;
      case 'seal': dt.used.seal = true; dt.left = 0; st.seals--; st.ask = { k: 'seal', d: k, e: a.e }; break;
      case 'end': endDet(st); break;
    }
  }
  const keep = (st, f) => { const c = st.cloud.filter(f); st.cloud = c.length ? c : st.cloud; };
  function answer(st) {
    const q = st.ask, s = st.secret, pos = s.pos, P = [X(pos), Y(pos)];
    st.ask = null;
    const res = (text, extra) => { say(st, 'all', text); fx(st, Object.assign({ k: 'res', kind: q.k, d: q.d, text }, extra || {})); };
    switch (q.k) {
      case 'land':
        if (q.i === pos) {
          st.over = { win: 'det', why: 'caught', by: q.d, i: pos, r: st.round };
          res(`Caught! ${detName(q.d)} stepped right onto the thief.`, { caught: true, i: pos }); fx(st, { k: 'over' });
        } else keep(st, i => i !== q.i);
        break;
      case 'eyes': {
        const seen = seenByDets(st, pos);
        if (seen.length) spotted(st, seen[0], `Eyes: ${detName(seen[0])} sees the thief!`);
        else { keep(st, i => !seenByDets(st, i).length); res(`Eyes: no detective can see the thief. ${st.cloud.length} squares are still possible.`, { clear: true }); }
        break;
      }
      case 'cam': {
        const n = q.n;
        if (st.power > 0) res(`Camera ${n + 1}: no picture. The power is off.`);
        else if (s.cut.includes(n)) { st.cams[n].known = 'cut'; res(`Camera ${n + 1}: just static. Its wires were snipped!`, { cut: true, n }); }
        else if (camSees(st, n, pos)) spotted(st, -1 - n, `Camera ${n + 1} sees the thief!`);
        else { keep(st, i => !camSees(st, n, i)); res(`Camera ${n + 1}: all clear.`, { clear: true, n }); }
        break;
      }
      case 'motion': {
        if (st.power > 0) { res('Motion sensors: no reading. The power is off.'); break; }
        const r = ROOM[pos] === 'outside' ? 'hall' : ROOM[pos];
        keep(st, i => (ROOM[i] === 'outside' ? 'hall' : ROOM[i]) === r);
        res(`Motion sensors: movement in ${roomName(r)}.`, { room: r });
        break;
      }
      case 'sniff': {
        const near = man(P, [X(q.i), Y(q.i)]) <= R.sniffRange;
        keep(st, i => (man([X(i), Y(i)], [X(q.i), Y(q.i)]) <= R.sniffRange) === near);
        res(near ? `Biscuit the dog growls: the thief is within ${R.sniffRange} squares of ${D.DETECTIVES[q.d].short}!` : `Biscuit sniffs around ${D.DETECTIVES[q.d].short}: nobody within ${R.sniffRange} squares.`, { near, i: q.i });
        break;
      }
      case 'uv': {
        const C = [X(q.i), Y(q.i)];
        const found = s.trail.filter(t => t.r > st.round - R.uvRounds && man([X(t.i), Y(t.i)], C) <= R.uvRange);
        const uniq = []; for (const t of found) { const o = uniq.find(u => u.i === t.i); if (o) o.r = Math.max(o.r, t.r); else uniq.push({ i: t.i, r: t.r }); }
        for (const u of uniq) { const o = st.prints.find(p => p.i === u.i); if (o) o.r = Math.max(o.r, u.r); else st.prints.push(u); }
        if (st.prints.length > 40) st.prints.splice(0, st.prints.length - 40);
        const latest = uniq.filter(u => u.r === st.round);
        if (latest.length) { const near = expand(st, latest.map(u => u.i), R.thiefMoves + R.sprintMoves); keep(st, i => near.includes(i)); }
        else keep(st, i => man([X(i), Y(i)], C) > R.uvRange);
        res(uniq.length ? `UV lamp: ${uniq.length} glowing footprint${uniq.length > 1 ? 's' : ''} near ${D.DETECTIVES[q.d].short}${latest.length ? ', some from this round!' : ' (older ones).'}` : `UV lamp: no fresh footprints near ${D.DETECTIVES[q.d].short}.`, { prints: uniq, i: q.i });
        break;
      }
      case 'seal': {
        const e = st.exits[q.e]; e.sealed = true; e.shown = s.locks[q.e] ? 'locked' : 'open'; s.known[q.e] = s.locks[q.e];
        res(`${detName(q.d)} padlocked the ${D.EXITS[q.e].name} shut for good. (It was ${e.shown === 'locked' ? 'locked already' : 'unlocked'}.) ${st.seals} padlock${st.seals === 1 ? '' : 's'} left.`, { e: q.e });
        break;
      }
    }
  }
  function spotted(st, by, text) {
    const pos = st.secret.pos;
    st.th.seen = { i: pos, r: st.round, by }; st.cloud = [pos]; st.alarm = Math.max(st.alarm, 2);
    say(st, 'all', text + ' A grey marker shows where.');
    fx(st, { k: 'spot', i: pos, by });
    revealCut(st);
  }
  function endDet(st) {
    for (const d of st.dets) if (d.sleep > 0) d.sleep--;
    st.smoke.forEach(c => c.t--); st.smoke = st.smoke.filter(c => c.t > 0);
    if (st.power > 0) { st.power--; if (!st.power) say(st, 'all', 'The lights are back on. Cameras and sensors work again.'); }
    st.dt = null;
    if (st.round >= st.opt.rounds) {
      st.over = { win: 'det', why: 'dawn', r: st.round };
      say(st, 'all', 'Dawn! The guards arrive and the doors open for the day. The thief ran out of time.');
      fx(st, { k: 'over' }); return;
    }
    st.round++; st.di = (st.di + 1) % 3; st.phase = 'thief'; st.base = st.cloud.slice();
    fx(st, { k: 'turn', side: 'thief' });
  }

  // ---------- the result ----------
  const isOver = st => !!st.over;
  function result(st) { if (!st.over) return null; return { winner: st.over.win === 'thief' ? [0] : [1, 2, 3], side: st.over.win, why: st.over.why, rounds: st.round, bag: st.th.bag.length }; }

  // ---------- the legal actions of a seat (for buttons, checklists and tests) ----------
  function legal(st, pid) {
    const out = [], tryA = a => { if (!check(st, pid, a)) out.push(a); };
    if (pid !== actor(st)) return out;
    if (st.ask) { tryA({ t: 'answer' }); return out; }
    if (st.phase === 'enter') { D.EXITS.forEach((e, k) => tryA({ t: 'enter', exit: k })); return out; }
    if (pid === 0) {
      if (st.secret) for (const i of reach(st, st.secret.pos, thiefLeft(st), 'thief')) tryA({ t: 'move', to: i });
      ['cut', 'steal', 'snip', 'power', 'smoke', 'sprint', 'pick', 'escape', 'end'].forEach(t => tryA({ t }));
      st.dets.forEach((d, k) => tryA({ t: 'dart', d: k }));
    } else {
      const k = pid - 1, d = st.dets[k];
      ['skip', 'roll', 'eyes', 'motion', 'sniff', 'uv', 'end'].forEach(t => tryA({ t }));
      if (st.dt && st.dt.roll) { for (const i of reach(st, idx(d.x, d.y), st.dt.left, 'det')) tryA({ t: 'move', to: i }); st.cams.forEach((c, n) => tryA({ t: 'cam', n })); st.exits.forEach((e, n) => tryA({ t: 'seal', e: n })); }
    }
    return out;
  }

  const FJ = {
    R, D, N, idx, X, Y, man, clone, hash, ROOM, NB, WALK, EXIT_AT, EXIT_I, INNER, ART_I, CAM_I, POWER_I, open, los, seenByDets, camSees, awakeDets,
    bfs, reach, pathTo, expand, canStop, artAt, newGame, actor, check, apply, legal, isOver, result, strip, view, thiefLeft, roomName, FACE_NAME
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = FJ;
  root.FJ = FJ;
})(typeof window !== 'undefined' ? window : globalThis);
