/* Chasing Jesse James, "Gang v Gang" (Andy, Dec 12, 2026): five lawmen against Jesse and five of his gang.
 * Pure JS (browser and node), built on engine.js (the map, the distances, the seals, the lawman's legs).
 *
 * The state has a public part and st.secret, which only the gang's side holds:
 *   secret = { pos[6], nc[6], nh[6], hot[6], tk[6]{h,s,t,b,f}, carry[6], dest[6], away[6], moved[6], safe[3], stash,
 *              rec[6] (this round's rides), robs (this round's robberies), path (sealed), gfx (the gang's own beats) }
 * The public part never changes during the gang's turn: the gang's whole round is published at once when the last
 * free rider has moved (one travel-log entry with every ride, shuffled, so the posse can't tell who rode with whom).
 * The gang is pieces[0] (a stand-in, so the lawmen keep their numbers 1..5); the riders are st.gang[0..5], Jesse first.
 *
 * Rules as built (see README, "Gang v Gang"):
 * - 5 lawmen; Jesse + 5 riders, starting as two hidden bands of three. Every free rider rides once a round (fresh
 *   horses: twice) with Jesse's limits and tricks, each from their own supply. Riders on one stop are a band: a band
 *   rides as one order (every rider pays their own ticket); an order may take any of your riders on that stop.
 * - Jobs (public): banks, stagecoaches (at stage stations) and trains (at rail stations), each with a fixed crew of 1, 2
 *   or 3 and its loot. A band of at least that many ending a ride there may rob it (once per job). The crew splits the
 *   loot evenly (crew x 2 bags; the riders carrying least do the job). The telegraph reports the job, the crew and the
 *   bags at the end of the round; the robbers are recognized, their next two rides show a direction (hot trail), and
 *   every lawman gets a free horse and stagecoach ticket (the reward).
 * - Safehouses (3, secret): ending a ride there with loot stashes all of the band's loot (it counts even if they're
 *   caught later) and gives every rider in the band who has none an escape ticket, drawn then: Mexico, Canada,
 *   San Francisco or New York. Each destination has two exit stops on the map's edge.
 * - A rider ending a ride on an exit stop of their own ticket gets away (with what they carry). Andy (13:34): at the end
 *   of the last round, every rider still on the map is caught; their loot is lost.
 * - Show-yourself rounds (the same schedule as the classic chase): in the n-th one, n random free riders are shown
 *   (never named; Jesse is not in the draw, see JESSE_SHOWN). A lawman landing on a band catches every rider in it;
 *   each catch makes them talk: Jesse's stop at that moment is shown to the posse.
 * - Result: all six caught = the law's clean sweep; Jesse and some of the gang = the law gets Jesse; all five but not
 *   Jesse = the law breaks the gang; otherwise the gang wins, with a score (loot taken away + riders who got away). */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const JJ = node ? require('./engine.js') : root.JJ;
  const { MAP, STOP, ADJ, H2, D, DW, NS, sha256, seal, rng, dirOf, clone, jLegsFrom, draw, fmix } = JJ;
  const JESSE_SHOWN = false; // Andy's show-yourself rule, our reading: Jesse is never in the draw. One switch.
  const GANG = [
    { name: 'Jesse James', short: 'Jesse', color: '#1d1d22', band: '#c0281f' },
    { name: 'Frank James', short: 'Frank', color: '#7a4a2e', band: '#e0c070' },
    { name: 'Jim Younger', short: 'Jim', color: '#5c6b34', band: '#d8d0b8' },
    { name: 'Bob Younger', short: 'Bob', color: '#7a3046', band: '#e8b0a0' },
    { name: 'Clell Miller', short: 'Clell', color: '#3e5872', band: '#f0e0b0' },
    { name: 'Charlie Pitts', short: 'Charlie', color: '#9a7032', band: '#2a2a2a' }
  ];
  const NG = GANG.length;
  // Rival gangs (Andy, Dec 14, suggestion #18: "2 posse vs 2 gang... gangs compete against each other"): opts.rivals.
  // Two gangs, each its own player (human or bot): Jesse's gang (Jesse, Frank, Jim) and the Younger gang (Bob, Clell,
  // Charlie). The law's results are the same as ever; when the law doesn't win, the gang that got the most money away
  // wins. Each gang sees only its own riders. Show-yourself rounds take turns: the 1st shows Jesse's gang, the 2nd the
  // Youngers, and so on. Online play keeps one shared gang secret, so rival gangs are offered vs bots and on one device.
  const RIVALS = [{ name: 'Jesse\'s gang', short: 'Jesse\'s', riders: [0, 1, 2] }, { name: 'The Younger gang', short: 'Younger', riders: [3, 4, 5] }];
  const rivalOf = r => (r < 3 ? 0 : 1);
  // the money each gang got away with: what it stashed plus what its riders carried out (needs the secret or the reveal)
  function rivalMoney(st, sec) {
    const away = sec.away, carry = sec.carry, log = sec.stashLog || [];
    return RIVALS.map((G0, k) => ({ stash: log.filter(x => rivalOf(x.who[0]) === k).reduce((a, x) => a + x.bags, 0), out: G0.riders.filter(r => away[r]).reduce((a, r) => a + carry[r], 0), away: G0.riders.filter(r => away[r]).length }))
      .map(x => Object.assign(x, { money: x.stash + x.out }));
  }
  // what one gang may see of the secret: the other gang's riders are taken off its copy (never drawn, never advised on)
  function maskFor(st, mine) {
    if (!st || !st.secret || !st.opts.rivals || st.phase === 'over') return st;
    const sec = clone(st.secret), hide = []; for (let r = 0; r < NG; r++) if (!mine.includes(r)) hide.push(r);
    const at0 = sec.pos[mine.find(r => !sec.away[r]) != null ? mine.find(r => !sec.away[r]) : mine[0]];
    for (const r of hide) { sec.away[r] = true; sec.pos[r] = at0; sec.carry[r] = 0; sec.dest[r] = null; sec.moved[r] = true; sec.rec[r] = null; sec.nc[r] = false; sec.nh[r] = false; sec.hot[r] = 0; sec.tk[r] = { h: 0, s: 0, t: 0, b: 0, f: 0 }; if (sec.jailed) sec.jailed[r] = false; }
    sec.masked = hide; sec.stashLog = sec.stashLog.filter(x => mine.includes(x.who[0])); sec.stash = sec.stashLog.reduce((a, x) => a + x.bags, 0);
    sec.gfx = { seq: sec.gfx.seq, ev: sec.gfx.ev.filter(e => !e.who || e.who.some(r => mine.includes(r))) };
    sec.dep = (sec.dep || []).filter(d => d.who.some(r => mine.includes(r))).map(d => Object.assign({}, d, { who: d.who.filter(r => mine.includes(r)) }));
    sec.path = sec.path.map(P => Object.assign({}, P, { pos: P.pos.map((x, r) => (hide.includes(r) ? at0 : x)) }));
    return Object.assign({}, st, { secret: sec });
  }
  // the way out: each destination's track leaves the map from two edge stops
  const EXITS = {
    canada: { name: 'Canada', stops: [8, 10], edge: 'north', icon: '🍁' },
    ny: { name: 'New York', stops: [14, 182], edge: 'east', icon: '🗽' },
    mexico: { name: 'Mexico', stops: [191, 184], edge: 'south', icon: '🌵' },
    sf: { name: 'San Francisco', stops: [67, 133], edge: 'west', icon: '🌉' }
  };
  const DESTS = Object.keys(EXITS);
  const EXIT_OF = {}; for (const k of DESTS) for (const s of EXITS[k].stops) EXIT_OF[s] = k;
  const JOBK = { bank: { name: 'Bank', icon: '🏦' }, coach: { name: 'Stagecoach', icon: '🐴' }, train: { name: 'Express train', icon: '🚂' } };
  // (Andy, Dec 13: "we should have a little luck in this. A 3-man job with 3 bags is the best scenario, but it could
  // also be 0, 1 (randomly decide who gets it), 2 or 3 bags? Or time in prison for 1 or all if it goes badly? Which
  // gives jail breaking possibilities?") Every job rolls its luck from the gang's secret stream. The posted bags are the
  // full take; a payroll day pays more. Bags go to the crew one at a time, each to a random robber.
  // [id, chance, what happens]; the chances add up to 1
  const LUCK = [
    ['payroll', 0.14, 'More in the safe than they bargained for'],
    ['clean', 0.58, 'The full take, no trouble'],
    ['short', 0.15, 'Less in it than they hoped'],
    ['empty', 0.05, 'Somebody got there first'],
    ['shot', 0.06, 'A guard got the drop on one of them'],
    ['trap', 0.02, 'The law was waiting for them']
  ];
  const LUCK_TEXT = {}; for (const [k, , t] of LUCK) LUCK_TEXT[k] = t;
  // jail ("time in prison"): the town lock-up at the job. A jailed rider serves JAIL rounds and is let out on that
  // stop, recognized; still inside when the chase ends, they're caught. Until then a band that rides there may try to
  // break them out (a chance that grows with the band); a failed try is driven off, and half the time one of the
  // rescuers is jailed too.
  const JAIL = { full: 5, short: 4 }, BREAK = { base: 0.5, per: 0.15, max: 0.9, caught: 0.5 };
  const breakChance = n => Math.min(BREAK.max, BREAK.base + BREAK.per * n);
  // (Andy, Dec 13) more for the posse to go on:
  // - witnesses: a lawman who ends a ride in a town hears of riders who rode out of it lately (how many, which way, when);
  // - the newspaper names the robbers;
  // - tracked riders: the robbers' squares in the travel log carry their names (what each rides) through the next
  //   show-yourself round, and each show-yourself round starts tracking one more of the riders it shows. A tracked
  //   rider who gets new clothes and a stolen horse (no longer recognized) goes cold: tracking stops;
  // - after a robbery the whole band is recognized and needs new clothes and a stolen horse, not only the crew.
  const WITNESS_ROUNDS = 2;
  const nextReveal = (st, slot) => { const n = st.opts.reveal.find(x => x > slot); return n == null ? st.opts.rounds : n; };
  // the gang's bot personalities (one per bot-ridden rider; secret until the end) and the posse's (as in the classic)
  const GPERS = {
    boss: { name: 'the Boss', blurb: 'picked the richest jobs and kept his head down.', kind: { bank: 1.3, train: 1.1, coach: 0.8 }, care: 1.2, run: 1 },
    train: { name: 'a Train Robber', blurb: 'went after the express trains.', kind: { train: 1.8, bank: 1, coach: 0.6 }, care: 0.9, run: 1 },
    coach: { name: 'a Coach Robber', blurb: 'held up stagecoaches, quick and alone.', kind: { coach: 1.9, bank: 0.8, train: 0.7 }, care: 0.9, run: 1 },
    bank: { name: 'a Bank Man', blurb: 'loved a bank job.', kind: { bank: 1.8, train: 0.9, coach: 0.6 }, care: 1, run: 1 },
    stasher: { name: 'a Cautious Stasher', blurb: 'stashed every bag at once and never took a risk.', kind: { coach: 1.2, bank: 1, train: 0.9 }, care: 1.6, run: 1.2 },
    runner: { name: 'a Runner', blurb: 'made for the border as soon as he had a ticket.', kind: { coach: 1.2, bank: 1, train: 1 }, care: 1, run: 2 }
  };
  // tuned with tests/gang-sim.js (README, "Gang v Gang: balance"); Dec 13: one more back trail each (3) pays for the
  // job luck and the jail, which on their own cost the gang about 6 points of wins
  const TUNED = {
    full: { rounds: 24, reveal: [3, 8, 13, 18, 24], law: [9, 7, 3], gang: [5, 3, 2], jesse: [5, 3, 3], back: 3, jback: 3, fresh: 2, hot: 1, reward: { h: 1, s: 0, t: 0 } },
    short: { rounds: 16, reveal: [2, 5, 8, 11, 16], law: [7, 5, 2], gang: [4, 2, 2], jesse: [4, 3, 2], back: 1, jback: 2, fresh: 1, hot: 1, reward: { h: 1, s: 0, t: 0 } }
  };
  function defaults(short) {
    const T = TUNED[short ? 'short' : 'full'];
    return { gang: true, lawmen: 5, rounds: T.rounds, reveal: T.reveal.slice(), lawTickets: { h: T.law[0], s: T.law[1], t: T.law[2] }, gTickets: { h: T.gang[0], s: T.gang[1], t: T.gang[2], b: T.back, f: T.fresh },
      jTickets: { h: T.jesse[0], s: T.jesse[1], t: T.jesse[2], b: T.jback, f: T.fresh }, reward: Object.assign({}, T.reward), hot: T.hot, safehouses: 3, jobs: { bank: 6, coach: 6, train: 4 }, jesseShown: JESSE_SHOWN, rivals: false };
  }
  const isGang = st => !!(st && st.mode === 'gang');
  const defined = o => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; };
  function pushFx(st, e) { defined(e); st.fx.seq++; e.seq = st.fx.seq; st.fx.ev.push(e); if (st.fx.ev.length > 24) st.fx.ev.shift(); return e; }
  function pushG(sec, e) { defined(e); sec.gfx.seq++; e.gseq = sec.gfx.seq; sec.gfx.ev.push(e); if (sec.gfx.ev.length > 24) sec.gfx.ev.shift(); return e; }
  const strip = st => { const s = clone(st); delete s.secret; return s; };

  // ---- the jobs (public, drawn at the start) ----
  const EXIT_STOPS = new Set(Object.keys(EXIT_OF).map(Number));
  function drawJobs(R, opts) {
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const used = new Set(), out = [];
    const take = (list, n, mk) => { for (const s of shuffle(list.filter(x => !used.has(x.id) && !EXIT_STOPS.has(x.id) && !x.hideout))) { if (n <= 0) break; used.add(s.id); out.push(mk(s)); n--; } };
    // spread the jobs: never two within one trail of each other
    const far = s => !out.some(j => DW[j.stop][s.id] <= 1);
    take(MAP.stops.filter(s => s.bank), opts.jobs.bank, s => { const crew = s.bank >= 2 ? 3 : 2; return { stop: s.id, kind: 'bank', crew, bags: crew * 2, robbed: 0 }; });
    take(MAP.stops.filter(s => s.rail && !s.bank && far(s)), opts.jobs.train, s => { const crew = R() < 0.5 ? 3 : 2; return { stop: s.id, kind: 'train', crew, bags: crew * 2, robbed: 0 }; });
    take(MAP.stops.filter(s => s.stage && !s.bank && !s.rail && far(s)), opts.jobs.coach, s => { const crew = R() < 0.25 ? 2 : 1; return { stop: s.id, kind: 'coach', crew, bags: crew * 2, robbed: 0 }; });
    return out;
  }
  // where the gang may start (public: the posse's reckoning starts from it)
  function startPool(st) { const law = st.plog[0].init; const J = new Set(st.jobs.map(j => j.stop)); return MAP.starts.jesse.filter(s => !law.includes(s) && !EXIT_STOPS.has(s) && !J.has(s)); }

  // ---- a new game ----
  // o: { players:[{name, cid, bot, side:'j' (the gang)|'l', persona?}], gangAssign?: [player idx x6], lawAssign?: [player idx x5], short, seed, secretless, secretSeed, opts }
  function newGame(o) {
    const opts = Object.assign(defaults(!!o.short), o.opts || {});
    const seed = (o.seed != null ? o.seed : Math.floor(Math.random() * 1e9)) >>> 0;
    const st = { v: 1, mode: 'gang', gid: seed.toString(36) + '-g', seed, rs: seed ^ 0x5bd1e995, opts, phase: 'hide', slot: 0, turn: 0, posseDone: 0,
      players: [], pieces: [], gang: [], jobs: [], log: [], sightings: [], captures: [], awayN: 0, tracked: {}, witness: [], commits: [], plog: [], fx: { seq: 0, ev: [] }, winner: null, reason: '', reveal: null, result: null };
    st.botSeed = fmix(seed ^ 0x9E3779B9);
    const R = () => draw(st);
    st.pieces.push({ kind: 'gang', name: 'The gang' });
    const starts = MAP.starts.law.slice(); for (let i = starts.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [starts[i], starts[j]] = [starts[j], starts[i]]; }
    for (let i = 0; i < 5; i++) { const L = JJ.LAWMEN[i]; st.pieces.push({ kind: 'l', name: L.name, short: L.short, color: L.color, pos: starts[i], tickets: Object.assign({}, opts.lawTickets), moved: 0 }); }
    st.jobs = drawJobs(R, opts);
    for (let r = 0; r < NG; r++) st.gang.push({ name: GANG[r].name, short: GANG[r].short, color: GANG[r].color, out: null });
    const ps = o.players.map((p, i) => ({ id: i, name: p.name, cid: p.cid || null, bot: !!p.bot, side: p.side === 'l' ? 'l' : 'j', pieces: [], riders: [] }));
    const gp = ps.filter(p => p.side === 'j'), lp = ps.filter(p => p.side === 'l');
    if (!gp.length || !lp.length) throw new Error('Gang v Gang needs a gang side and a posse side');
    if (opts.rivals && gp.length !== 2) throw new Error('Rival gangs need two gang players (either can be a bot)');
    if (o.gangAssign) o.gangAssign.forEach((pi, r) => ps[pi].riders.push(r));
    else if (gp.length === 1) for (let r = 0; r < NG; r++) gp[0].riders.push(r);
    else for (let r = 0; r < NG; r++) gp[r < 3 ? 0 : 1].riders.push(r); // Jesse + 2, and 3
    if (o.lawAssign) o.lawAssign.forEach((pi, li) => ps[pi].pieces.push(li + 1));
    else if (lp.length === 1) for (let li = 1; li <= 5; li++) lp[0].pieces.push(li);
    else for (let li = 1; li <= 5; li++) lp[li <= 2 ? 0 : 1].pieces.push(li); // 2 and 3
    for (const p of gp) p.pieces = [0];
    const gPers = ['train', 'coach', 'bank', 'stasher', 'runner'];
    for (let r = 0; r < NG; r++) { const owner = ps.find(p => p.riders.includes(r)); if (owner && owner.bot) st.gang[r].persona = r === 0 ? 'boss' : gPers[Math.floor(R() * gPers.length)]; }
    const lPers = ['tracker', 'cutter', 'steady'];
    for (const p of ps) if (p.bot && p.side === 'l') p.persona = (o.players[p.id] && o.players[p.id].persona) || lPers[Math.floor(R() * 3)];
    st.players = ps;
    st.plog.push({ init: st.pieces.slice(1).map(p => p.pos) });
    if (!o.secretless) return hide(st, o.secretSeed != null ? o.secretSeed : Math.floor(Math.random() * 1e9));
    return st;
  }
  // the gang picks its hideaways and safehouses: on the gang's side only (online: on its own device)
  function hide(st, secretSeed) {
    st = clone(st); if (st.phase !== 'hide') return st;
    const r = rng((secretSeed >>> 0) ^ 0x9e3779b9), pool = startPool(st);
    const pick = list => list[Math.floor(r() * list.length)];
    const a = pick(pool), far = pool.filter(s => D[a][s] >= 4), b = pick(far.length ? far : pool.filter(s => s !== a));
    const pos = [a, a, a, b, b, b];
    // three safehouses: quiet farms and crossings, one in each third of the map (west to east), never a job or an exit
    const J = new Set(st.jobs.map(j => j.stop)), law = st.plog[0].init;
    const cand = MAP.stops.filter(s => !s.town && !s.hideout && !J.has(s.id) && !EXIT_STOPS.has(s.id) && !law.includes(s.id) && s.id !== a && s.id !== b && (s.y > 30 && s.y < 236));
    const safe = []; for (let k = 0; k < 3; k++) { const band = cand.filter(s => s.x >= k * 124 && s.x < (k + 1) * 124 && !safe.some(x => D[x][s.id] < 3)); safe.push(pick(band.length ? band : cand).id); }
    const sec = { seed: (secretSeed >>> 0).toString(36) + '.' + Math.floor(r() * 1e9).toString(36), rs: Math.floor(r() * 1e9), pos, safe,
      nc: pos.map(() => false), nh: pos.map(() => false), hot: pos.map(() => 0), carry: pos.map(() => 0), dest: pos.map(() => null), away: pos.map(() => false), moved: pos.map(() => false),
      tk: pos.map((_, i) => Object.assign({}, i === 0 ? st.opts.jTickets : st.opts.gTickets)), stash: 0, stashLog: [], rec: pos.map(() => null), robs: [], jailed: pos.map(() => false), freed: [], brk: [], dep: [], lost: 0, path: [], gfx: { seq: 0, ev: [] }, dn: 0 };
    const salt = saltOf(sec, 0); sec.path.push({ slot: 0, pos: pos.slice(), away: sec.away.slice(), salt }); st.commits.push(sealPos(sec.path[0]));
    st.secret = sec; st.phase = 'play'; st.slot = 1; st.turn = 0;
    pushFx(st, { kind: 'start' });
    return st;
  }
  const saltOf = (sec, slot) => sha256(sec.seed + ':g:' + slot).slice(0, 20);
  const sealPos = P => seal(P.pos.join(',') + '|' + P.away.map(x => (x ? 1 : 0)).join(''), P.salt);
  // the secret's own random stream for what the gang's side draws (shown riders, escape tickets)
  function sdraw(sec) { const R2 = rng(sec.rs); const v = R2(); sec.rs = (sec.rs * 1103515245 + 12345 + Math.floor(v * 1e6)) >>> 0; return v; }

  // ---- who is where ----
  const onMap = (st, sec, r) => !st.gang[r].out && !(sec && (sec.away[r] || (sec.jailed && sec.jailed[r])));
  // riders in a jail (public once the round is published; the gang's own side knows at once)
  const jailedAt = (st, s) => { const o = []; for (let r = 0; r < NG; r++) if (st.gang[r].out === 'jailed' && st.gang[r].jail && st.gang[r].jail.at === s) o.push(r); return o; };
  const canBreak = (st, sec, s) => jailedAt(st, s).filter(r => !(sec && sec.freed && sec.freed.includes(r))).length > 0 && !(sec && sec.brk && sec.brk.some(x => x.at === s));
  const freeRiders = (st, sec) => { const o = []; for (let r = 0; r < NG; r++) if (onMap(st, sec, r)) o.push(r); return o; };
  const ownerOf = (st, r) => st.players.find(p => p.side === 'j' && p.riders.includes(r));
  const lawOcc = st => new Set(st.pieces.slice(1).map(p => p.pos));
  // a safehouse a lawman has ridden onto is closed down for good (Andy, Dec 14). The list is public: the posse found it.
  const closedAt = (st, s) => !!(st.closedSafe && st.closedSafe.some(c => c.at === s));
  const safeOpen = (st, sec, s) => !!(sec && sec.safe.includes(s)) && !closedAt(st, s);
  const openSafes = (st, sec) => (sec ? sec.safe.filter(s => !closedAt(st, s)) : []);
  const jobAt = (st, s) => st.jobs.find(j => j.stop === s) || null;
  const jobOpen = (st, s) => { const j = jobAt(st, s); return !!(j && !j.robbed && !(st.secret && st.secret.robs.some(x => x.stop === s))); };
  // the next rider to move this round (and so the gang player whose order it is)
  function nextRider(st) { const sec = st.secret; if (!sec || st.turn !== 0 || st.phase !== 'play') return -1; for (let r = 0; r < NG; r++) if (onMap(st, sec, r) && !sec.moved[r]) return r; return -1; }
  function gActor(st) { const r = nextRider(st); const o = r >= 0 ? ownerOf(st, r) : null; return o ? o.id : -1; }
  function whoseTurn(st) {
    if (st.turn > 0) return st.players.find(p => p.pieces.includes(st.turn));
    const a = gActor(st); return a >= 0 ? st.players[a] : st.players.find(p => p.side === 'j');
  }

  // ---- legal legs ----
  // every ride one rider may take now: [{ to, tk, mode, via }] (tk 'b' = a back trail, with the mode it hides)
  function riderLegs(st, sec, r, from, T, nc) {
    const a = from || sec.pos[r]; T = T || sec.tk[r]; nc = nc == null ? sec.nc[r] : nc;
    const occ = lawOcc(st), out = [];
    for (const mode of ['w', 'h', 's', 't']) { if (mode !== 'w' && T[mode] <= 0) continue; for (const d of jLegsFrom(a, occ, T, nc, mode)) out.push({ to: d.to, tk: mode, mode, via: d.via }); }
    if (T.b > 0) for (const mode of ['w', 'h', 's', 't', 'r']) for (const d of jLegsFrom(a, occ, T, nc, mode)) out.push({ to: d.to, tk: 'b', mode, via: d.via });
    return out;
  }
  const canPay = (T, tk) => tk === 'w' || T[tk] > 0;
  // the rides a group (all on one stop) can take together: each rider must afford it and not be barred by clothes
  function groupLegs(st, sec, who, from, Ts, ncs) {
    if (!who.length) return [];
    Ts = Ts || who.map(r => sec.tk[r]); ncs = ncs || who.map(r => sec.nc[r]);
    const anyNc = ncs.some(Boolean);
    return riderLegs(st, sec, who[0], from || sec.pos[who[0]], Ts[0], anyNc).filter(L => Ts.every(T => canPay(T, L.tk)));
  }
  const isReveal = (st, slot) => st.opts.reveal.includes(slot);

  // ---- checking and applying ----
  // gang order: { t:'ride', who:[riders], legs:[{to, tk, mode, via, rob}] } (two legs = fresh horses; rob on the last leg)
  // lawman: { t:'ride', to, tk, via } or { t:'stay' }
  function check(st, pi, act) {
    if (st.phase !== 'play') return 'The game is not under way.';
    if (pi !== st.turn) return 'It is not that side\'s turn.';
    if (!act) return 'Nothing to do.';
    if (pi === 0) {
      const sec = st.secret; if (!sec) return 'Only the gang\'s side knows where they are.';
      const who = act.who || [], legs = act.legs || [];
      if (!who.length || new Set(who).size !== who.length || who.some(r => !(r >= 0 && r < NG))) return 'Pick who rides.';
      if (who.some(r => !onMap(st, sec, r))) return 'That rider is not on the map.';
      if (who.some(r => sec.moved[r])) return 'That rider has already ridden this round.';
      const at = sec.pos[who[0]]; if (who.some(r => sec.pos[r] !== at)) return 'A band rides from one stop.';
      const actor = gActor(st), owner = ownerOf(st, who[0]);
      if (who.some(r => ownerOf(st, r) !== owner) || !owner || owner.id !== actor) return 'Those riders are not yours to move now.';
      if (legs.length < 1 || legs.length > 2) return 'Pick one ride, or two with fresh horses.';
      if (legs.length === 2 && who.some(r => sec.tk[r].f <= 0)) return 'Every rider needs a fresh horse for two rides.';
      if (legs.filter(L => L.rob).length > 1) return 'One job a turn.';
      if (legs.filter(L => L.brk).length > 1 || legs.some(L => L.rob && L.brk)) return 'One job or one jailbreak a turn.';
      let s = Object.assign({}, st, { secret: clone(sec) }); // a dry run on a copy of the secret (the public part is only read)
      for (let i = 0; i < legs.length; i++) {
        const L = legs[i], w2 = who.filter(r => onMap(s, s.secret, r));
        if (!w2.length) break;
        const ok = groupLegs(s, s.secret, w2).find(x => x.to === L.to && x.tk === L.tk && x.mode === (L.mode || L.tk) && (L.via == null || x.via === L.via));
        if (!ok) return 'They can\'t ride there that way.';
        if (L.rob) { const j = jobAt(s, L.to); if (!j || !jobOpen(s, L.to)) return 'There is no job to pull there.'; if (w2.length < j.crew) return `That job needs a crew of ${j.crew}.`; }
        if (L.brk && !canBreak(s, s.secret, L.to)) return 'Nobody of yours is in that jail.';
        s = legGang(s, w2, Object.assign({}, L, { mode: L.mode || L.tk, via: ok.via }), true, 0);
      }
      return null;
    }
    if (act.t === 'stay') return JJ.lawLegs(st, pi).length ? 'That rider can still move.' : null;
    const ok = JJ.lawLegs(st, pi).find(x => x.to === act.to && x.tk === act.tk && (act.via == null || x.via === act.via));
    return ok ? null : 'That rider can\'t go there that way.';
  }
  // one leg for a group of riders (secret only). Returns the state; ev collects what happened for the gang's beat.
  function legGang(st, who, L, dry, li, ev) {
    const sec = st.secret, from = sec.pos[who[0]];
    if (!sec.jailed) { sec.jailed = sec.pos.map(() => false); sec.freed = []; sec.brk = []; } // a game saved before the jail
    const out = { from, to: L.to, mode: L.mode, via: L.via || 0, tk: L.tk };
    if (!sec.dep) sec.dep = [];
    { const first = L.via || L.to; sec.dep.push({ slot: st.slot, at: from, dir: dirOf(from, first), who: who.slice() }); if (L.via) sec.dep.push({ slot: st.slot, at: L.via, dir: dirOf(L.via, L.to), who: who.slice() }); }
    while (sec.dep.length && sec.dep[0].slot < st.slot - WITNESS_ROUNDS - 1) sec.dep.shift();
    for (const r of who) {
      const T = sec.tk[r]; if (L.tk !== 'w') T[L.tk]--;
      const e = { tk: L.tk };
      if (L.tk !== 'b' && (sec.hot[r] > 0 || (L.mode === 'h' && sec.nh[r]))) e.dir = dirOf(from, L.to);
      if (sec.hot[r] > 0) { e.hot = true; sec.hot[r]--; }
      sec.pos[r] = L.to;
      if (sec.nc[r] && STOP[L.to].store) { sec.nc[r] = false; out.clothes = (out.clothes || []).concat(r); }
      if (sec.nh[r] && STOP[L.to].stables) { sec.nh[r] = false; out.horse = (out.horse || []).concat(r); }
      if (li === 0) sec.rec[r] = e; else sec.rec[r] = Object.assign({}, sec.rec[r], { two: e });
    }
    if (L.rob) {
      const j = jobAt(st, L.to), crew = who.slice().sort((a, b) => sec.carry[a] - sec.carry[b] || a - b).slice(0, j.crew);
      for (const r of crew) sec.hot[r] = st.opts.hot || 0;
      for (const r of who) { sec.nc[r] = true; sec.nh[r] = true; } // the whole band was seen: everyone needs new clothes and a stolen horse
      // the luck of the job
      let x = sdraw(sec), luck = LUCK[LUCK.length - 1][0]; for (const [k, p] of LUCK) { if (x < p) { luck = k; break; } x -= p; }
      if (st.opts.luck === false) luck = 'clean';
      let bags = j.bags, jail = [];
      if (luck === 'payroll') bags = j.bags + j.crew;
      else if (luck === 'short') bags = j.bags > 1 ? 1 + Math.floor(sdraw(sec) * (j.bags - 1)) : 0;
      else if (luck === 'empty') bags = 0;
      else if (luck === 'shot') { jail = [crew[Math.floor(sdraw(sec) * crew.length)]]; bags = crew.length > 1 ? Math.round(j.bags * (crew.length - 1) / crew.length) : 0; }
      else if (luck === 'trap') { jail = crew.slice(); bags = 0; }
      const free = crew.filter(r => !jail.includes(r)), got = crew.map(() => 0);
      for (let b = 0; b < bags && free.length; b++) { const r = free[Math.floor(sdraw(sec) * free.length)]; sec.carry[r]++; got[crew.indexOf(r)]++; }
      for (const r of jail) jailOne(st, sec, r, L.to);
      sec.robs.push({ stop: L.to, crew: j.crew, bags, full: j.bags, luck, who: crew.slice(), jailed: jail.slice() });
      out.rob = { stop: L.to, crew: crew.slice(), bags, full: j.bags, got, luck, jailed: jail.slice(), kind: j.kind, share: crew.length ? bags / crew.length : 0 };
    }
    if (L.brk) {
      const inside = jailedAt(st, L.to).filter(r => !sec.freed.includes(r)), band = who.filter(r => onMap(st, sec, r)), p = breakChance(band.length);
      const ok = sdraw(sec) < p, caught = [];
      if (ok) { for (const r of inside) { sec.freed.push(r); sec.nc[r] = true; sec.nh[r] = true; sec.hot[r] = st.opts.hot || 0; } for (const r of band) { sec.nc[r] = true; sec.nh[r] = true; sec.hot[r] = st.opts.hot || 0; } }
      else if (sdraw(sec) < BREAK.caught) { const r = band[Math.floor(sdraw(sec) * band.length)]; caught.push(r); out.brkLost = sec.carry[r]; jailOne(st, sec, r, L.to); } // or they're driven off
      sec.brk.push({ at: L.to, ok, freed: ok ? inside.slice() : [], caught, n: band.length, p });
      out.brk = { at: L.to, ok, freed: ok ? inside.slice() : [], caught, p };
    }
    if (safeOpen(st, sec, L.to)) {
      const dep = who.reduce((a, r) => a + sec.carry[r], 0);
      if (dep > 0) {
        const before = sec.stash; sec.stash += dep; for (const r of who) sec.carry[r] = 0;
        const need = who.filter(r => !sec.dest[r]); let d = null;
        if (need.length) { d = DESTS[Math.floor(sdraw(sec) * DESTS.length)]; for (const r of need) sec.dest[r] = d; }
        sec.stashLog.push({ slot: st.slot, at: L.to, bags: dep, who: who.slice(), dest: d, to: need });
        out.stash = { bags: dep, before, after: sec.stash, dest: d, to: need };
      }
    }
    const gone = who.filter(r => sec.dest[r] && EXIT_OF[L.to] === sec.dest[r]);
    if (gone.length) { for (const r of gone) sec.away[r] = true; out.away = gone; }
    if (ev) ev.push(out);
    return st;
  }
  // a rider jailed during the gang's turn: off the map at once on the gang's side; public when the round is published
  function jailOne(st, sec, r, at) { sec.jailed[r] = true; sec.pos[r] = at; sec.lost += sec.carry[r]; sec.carry[r] = 0; }
  function apply(st0, pi, act) {
    let st = clone(st0);
    if (pi === 0) {
      const sec = st.secret, who = act.who.slice(), ev = [];
      if (act.legs.length === 2) for (const r of who) sec.tk[r].f--;
      for (let i = 0; i < act.legs.length; i++) {
        const L = act.legs[i], w2 = who.filter(r => onMap(st, sec, r)); if (!w2.length) break;
        const ok = groupLegs(st, sec, w2).find(x => x.to === L.to && x.tk === L.tk && x.mode === (L.mode || L.tk));
        legGang(st, w2, Object.assign({}, L, { mode: L.mode || L.tk, via: ok ? ok.via : (L.via || 0) }), false, i, ev);
      }
      for (const r of who) sec.moved[r] = true;
      pushG(sec, { kind: 'order', slot: st.slot, who, legs: ev, double: act.legs.length === 2 });
      if (nextRider(st) < 0) endGangPhase(st);
      return advance(st);
    }
    const p = st.pieces[pi], from = p.pos;
    if (act.t === 'stay') pushFx(st, { kind: 'stay', piece: pi, at: from });
    else {
      if (act.tk !== 'w') { p.tickets[act.tk]--; st.spent = Object.assign({ h: 0, s: 0, t: 0 }, st.spent || {}); st.spent[act.tk]++; } // spent tickets go to Jesse (settle)
      const via = act.via != null ? act.via : (JJ.lawLegs(st0, pi).find(x => x.to === act.to && x.tk === act.tk) || {}).via || 0;
      p.pos = act.to; st.plog.push({ l: pi, to: act.to });
      pushFx(st, { kind: 'law', piece: pi, from, to: act.to, tk: act.tk, via });
    }
    p.moved = st.slot; st.posseDone++;
    st.turn = pi + 1;
    return advance(st);
  }
  // spent lawman tickets go to Jesse. Online the posse's devices don't hold his supply, so the count waits in the
  // public state (st.spent) and the gang's side adds it in when it next holds the state (settle).
  function settle(st) {
    if (!st.secret || !st.spent) return st;
    const T = st.secret.tk[0]; if (!st.secret.settled) st.secret.settled = { h: 0, s: 0, t: 0 };
    for (const k of ['h', 's', 't']) { const d = (st.spent[k] || 0) - st.secret.settled[k]; if (d > 0) { T[k] += d; st.secret.settled[k] += d; } }
    return st;
  }
  // the gang's round is over: one public travel-log entry, the show-yourself draw, the telegraph, the seal
  function endGangPhase(st) {
    const sec = st.secret, slot = st.slot;
    if (!sec.jailed) { sec.jailed = sec.pos.map(() => false); sec.freed = []; sec.brk = []; }
    const ri = st.opts.reveal.indexOf(slot), shown = [], shownR = [];
    if (ri >= 0) {
      let cand = freeRiders(st, sec).filter(r => r !== 0 || st.opts.jesseShown);
      if (st.opts.rivals) { const turnG = ri % 2, own = cand.filter(r => rivalOf(r) === turnG); if (own.length) cand = own; } // the gangs take turns being seen
      for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(sdraw(sec) * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
      for (const r of cand.slice(0, ri + 1)) { sec.nc[r] = true; sec.nh[r] = true; shown.push(sec.pos[r]); shownR.push(r); }
      shown.sort((a, b) => a - b);
    }
    if (!st.tracked) st.tracked = {};
    // a tracked rider's square carries their name (what they rode this round)
    const rides = []; for (let r = 0; r < NG; r++) if (sec.rec[r]) rides.push(st.tracked[r] ? Object.assign({}, sec.rec[r], { who: r }) : sec.rec[r]);
    const key = e => JSON.stringify(e); rides.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    const robs = sec.robs.map(x => ({ stop: x.stop, crew: x.crew, bags: x.bags, full: x.full, luck: x.luck, jailed: x.jailed.length }));
    // the jail, made public: who was locked up this round, and the jailbreaks
    const jailed = [], brk = sec.brk.map(b => ({ at: b.at, ok: b.ok, freed: b.freed.slice(), caught: b.caught.slice() }));
    const trial = slot + (JAIL[st.opts.rounds <= 16 ? 'short' : 'full']); // the day they're let out
    for (let r = 0; r < NG; r++) if (sec.jailed[r] && !st.gang[r].out) {
      const G0 = st.gang[r]; G0.out = 'jailed'; G0.jail = { at: sec.pos[r], slot, trial }; G0.jails = (G0.jails || []).concat([{ from: slot, to: null }]);
      jailed.push({ r, at: sec.pos[r], name: G0.name, jesse: r === 0 });
    }
    for (const r of sec.freed) { const G0 = st.gang[r]; const at = G0.jail ? G0.jail.at : sec.pos[r]; G0.out = null; G0.jail = null; const J = (G0.jails || []).find(q => q.to == null); if (J) J.to = slot; sec.jailed[r] = false; sec.pos[r] = at; }
    const freed = sec.freed.slice(); sec.freed = []; sec.brk = [];
    // time served: riders whose sentence is up are let out on the jail's stop (recognized, and everybody saw it)
    const released = [];
    for (let r = 0; r < NG; r++) { const G0 = st.gang[r]; if (G0.out === 'jailed' && G0.jail && slot >= G0.jail.trial && !jailed.some(x => x.r === r)) {
      const at = G0.jail.at; G0.out = null; G0.jail = null; const J = (G0.jails || []).find(q => q.to == null); if (J) J.to = slot; sec.jailed[r] = false; sec.pos[r] = at; sec.nc[r] = true; sec.nh[r] = true; released.push({ r, at, name: G0.name }); } }
    for (const x of robs) {
      const j = jobAt(st, x.stop); j.robbed = slot; st.sightings.push({ slot, stop: x.stop, why: 'rob', crew: x.crew });
      const rw = st.opts.reward; for (let i = 1; i < st.pieces.length; i++) for (const k of ['h', 's', 't']) st.pieces[i].tickets[k] += rw[k] || 0;
    }
    for (const s of shown) st.sightings.push({ slot, stop: s, why: 'show' });
    const was = st.awayN; let now = 0; for (let r = 0; r < NG; r++) if (sec.away[r]) now++; const awayNew = now - was; st.awayN = now;
    // tracking for the next rounds: cold (new clothes and a stolen horse), expired, or off the map stop it; the robbers
    // start it (named in the newspaper); a show-yourself round adds one of the riders it showed
    const cold = [], track = [];
    for (const k of Object.keys(st.tracked)) { const r = +k, T = st.tracked[r];
      if (st.gang[r].out || sec.away[r] || sec.jailed[r]) { delete st.tracked[r]; continue; }
      if (!sec.nc[r] && !sec.nh[r]) { delete st.tracked[r]; cold.push(r); continue; }
      if (slot >= T.until) delete st.tracked[r]; }
    for (const x of sec.robs) for (const r of x.who) if (!x.jailed.includes(r) && !st.gang[r].out && !sec.jailed[r]) { if (!st.tracked[r]) track.push(r); st.tracked[r] = { since: slot, until: nextReveal(st, slot), why: 'rob' }; }
    if (ri >= 0) { const c = shownR.filter(r => !st.tracked[r]); if (c.length) { const r = c[Math.floor(sdraw(sec) * c.length)]; st.tracked[r] = { since: slot, until: nextReveal(st, slot), why: 'show', at: sec.pos[r] }; track.push(r); } }
    for (const x of robs) { const src = sec.robs.find(y => y.stop === x.stop); x.who = src ? src.who.slice() : []; } // the newspaper names them
    const entry = defined({ slot, rides, shown, robs, away: awayNew, jailed: jailed.length ? jailed : undefined, brk: brk.length ? brk : undefined, freedN: freed.length || undefined, released: released.length ? released : undefined, track: track.length ? track : undefined, cold: cold.length ? cold : undefined });
    st.log.push(entry); st.plog.push({ g: entry });
    const P = { slot, pos: sec.pos.slice(), away: sec.away.slice(), salt: saltOf(sec, slot) }; sec.path.push(P); st.commits.push(sealPos(P));
    pushFx(st, defined({ kind: 'gang', slot, rides, shown, robs, away: awayNew, jailed: entry.jailed, brk: entry.brk, released: entry.released, track: entry.track, cold: entry.cold }));
    for (let r = 0; r < NG; r++) { sec.moved[r] = false; sec.rec[r] = null; }
    sec.robs = [];
    st.slot++; st.turn = 1; st.posseDone = 0;
  }
  // after a move: skip lawmen who can't move, end the round, let the referee look (only with the secret)
  function advance(st) {
    for (let g = 0; g < 12; g++) {
      if (st.phase === 'over') return st;
      if (st.secret) { settle(st); referee(st, true); if (st.phase === 'over') return st; }
      if (st.turn === 0) return st;
      if (st.turn > st.pieces.length - 1) {
        if (st.slot > st.opts.rounds) { st.phase = 'judge'; if (st.secret) return referee(st, true) || st; return st; }
        st.turn = 0; continue;
      }
      if (!JJ.lawLegs(st, st.turn).length) { pushFx(st, { kind: 'stay', piece: st.turn, at: st.pieces[st.turn].pos }); st.pieces[st.turn].moved = st.slot; st.turn++; continue; }
      return st;
    }
    return st;
  }
  // witnesses: each lawman who ended this round's ride in a town hears of riders who rode out of it lately. Only the
  // gang's side can work it out (it needs the secret trail), so it runs in the referee, once per lawman a round.
  function witnesses(st) {
    const sec = st.secret; if (!sec || !sec.dep) return false; if (!st.witness) st.witness = [];
    let did = false;
    for (let i = 1; i < st.pieces.length; i++) {
      const p = st.pieces[i]; if (p.moved !== st.slot || !STOP[p.pos].town) continue;
      if (st.witness.some(w => w.slot === st.slot && w.piece === i)) continue;
      const seen = new Map(); // (round, direction) -> riders
      for (const d of sec.dep) { if (d.at !== p.pos || d.slot < st.slot - WITNESS_ROUNDS) continue; const k = d.slot + ':' + d.dir; if (!seen.has(k)) seen.set(k, { slot: d.slot, dir: d.dir, who: new Set() }); for (const r of d.who) seen.get(k).who.add(r); }
      const reports = [...seen.values()].map(x => ({ ago: st.slot - 1 - x.slot, n: x.who.size, dir: x.dir })).sort((a, b) => a.ago - b.ago || b.n - a.n);
      const w = { slot: st.slot, piece: i, at: p.pos, reports };
      st.witness.push(w); if (st.witness.length > 60) st.witness.shift(); did = true;
      if (reports.length) pushFx(st, Object.assign({ kind: 'witness' }, w));
    }
    return did;
  }
  // the judge's verdict: a jailed rider is caught for good (their loot was lost when they were jailed)
  function toPrison(st, r) {
    const G0 = st.gang[r], at = G0.jail ? G0.jail.at : 0, from = G0.jail ? G0.jail.slot : st.slot;
    G0.out = 'caught'; G0.caughtSlot = Math.min(st.slot, st.opts.rounds); G0.rode = from; G0.caughtAt = at; G0.jail = null;
    const rec = { slot: G0.caughtSlot, at, who: [r], names: [G0.name], bags: 0, by: 0, how: 'prison', jesse: r === 0 };
    st.captures.push(rec); pushFx(st, Object.assign({ kind: 'caught', piece: 0 }, rec));
  }
  function capture(st, who, at, by, how) {
    const sec = st.secret; let bags = 0;
    for (const r of who) { st.gang[r].out = 'caught'; st.gang[r].caughtSlot = Math.min(st.slot, st.opts.rounds); st.gang[r].rode = st.slot - 1; st.gang[r].caughtAt = at; bags += sec.carry[r]; sec.lost += sec.carry[r]; sec.carry[r] = 0; }
    const jFree = onMap(st, sec, 0) ? sec.pos[0] : null, jesse = who.includes(0);
    const rec = defined({ slot: Math.min(st.slot, st.opts.rounds), at, who: who.slice(), names: who.map(r => st.gang[r].name), bags, by, how, jesseAt: !jesse && how !== 'end' ? jFree : undefined, jesse });
    st.captures.push(rec);
    if (how !== 'end') st.plog.push({ cap: { at, n: who.length, jesseAt: rec.jesseAt, jesse, all: how === 'caught' } });
    pushFx(st, Object.assign({ kind: 'caught', piece: by }, rec));
  }
  // the referee: only the gang's side can run it. Returns the state when something happened, or null.
  function referee(st0, inPlace) {
    if (!st0.secret || st0.phase === 'over' || st0.phase === 'hide') return null;
    const st = inPlace ? st0 : clone(st0), sec = st.secret; let did = false;
    for (let i = 1; i < st.pieces.length; i++) {
      const at = st.pieces[i].pos, who = freeRiders(st, sec).filter(r => sec.pos[r] === at);
      if (who.length) { capture(st, who, at, i, 'caught'); did = true; }
      if (safeOpen(st, sec, at)) { // a lawman rode onto a safehouse: he closes it down (the stash already hidden there stays the gang's)
        if (!st.closedSafe) st.closedSafe = [];
        const c = { slot: Math.min(st.slot, st.opts.rounds), at, by: i }; st.closedSafe.push(c); st.plog.push({ closed: c });
        pushFx(st, Object.assign({ kind: 'closed' }, c)); did = true;
      }
    }
    if (st.phase === 'judge') { finish(st); return st; }
    if (witnesses(st)) did = true;
    if (st.turn === 0 && st.phase === 'play') {
      for (const r of freeRiders(st, sec)) if (!sec.moved[r] && !riderLegs(st, sec, r).length) { capture(st, [r], sec.pos[r], 0, 'trapped'); did = true; }
      if (did && nextRider(st) < 0 && freeRiders(st, sec).length && freeRiders(st, sec).every(r => sec.moved[r])) endGangPhase(st);
    }
    if (!freeRiders(st, sec).length) { finish(st); return st; }
    return did ? st : null;
  }
  // the end: everyone still on the map is caught (Andy, 13:34), the trail opens, the result is scored
  function finish(st) {
    const sec = st.secret;
    for (let r = 0; r < NG; r++) if (st.gang[r].out === 'jailed') toPrison(st, r); // still behind bars at the end
    const left = freeRiders(st, sec); if (left.length) {
      const byStop = new Map(); for (const r of left) { if (!byStop.has(sec.pos[r])) byStop.set(sec.pos[r], []); byStop.get(sec.pos[r]).push(r); }
      for (const [at, who] of byStop) capture(st, who, at, 0, 'end');
    }
    const away = [], caught = []; for (let r = 0; r < NG; r++) (sec.away[r] ? away : caught).push(r);
    const escLoot = away.reduce((a, r) => a + sec.carry[r], 0), loot = sec.stash + escLoot;
    const score = loot + away.length * 4 + (away.includes(0) ? 4 : 0);
    const jesseOut = away.includes(0), others = caught.filter(r => r !== 0).length;
    let tier, winner;
    if (!away.length) { tier = 'sweep'; winner = 'posse'; }
    else if (!jesseOut && others >= 1) { tier = 'jesse'; winner = 'posse'; }
    else if (jesseOut && others === NG - 1) { tier = 'gang'; winner = 'posse'; }
    else { tier = 'gangwin'; winner = 'gang'; }
    const rank = RANKS.find(x => score >= x.min) || RANKS[RANKS.length - 1];
    st.result = { tier, away, caught, stash: sec.stash, escLoot, lost: sec.lost, loot, score, rank: winner === 'gang' ? rank.id : null };
    if (st.opts.rivals) { // the richer gang wins (riders away break a tie; still level: they share it)
      const M = rivalMoney(st, sec), k = M[0].money !== M[1].money ? (M[0].money > M[1].money ? 0 : 1) : M[0].away !== M[1].away ? (M[0].away > M[1].away ? 0 : 1) : -1;
      st.result.rivals = { money: M.map(x => x.money), stash: M.map(x => x.stash), out: M.map(x => x.out), away: M.map(x => x.away), top: winner === 'gang' ? k : null };
    }
    st.phase = 'over'; st.winner = winner; st.how = tier;
    st.reason = resultLine(st);
    st.reveal = { path: sec.path.map(p => ({ slot: p.slot, pos: p.pos.slice(), away: p.away.slice(), salt: p.salt })), safe: sec.safe.slice(), stash: sec.stash, stashLog: clone(sec.stashLog), dest: sec.dest.slice(), carry: sec.carry.slice(), pos: sec.pos.slice(), away: sec.away.slice() };
    pushFx(st, { kind: 'over', winner, how: tier });
    return st;
  }
  // the gang's score ranks how well they did (tuned so a careful gang lands in the middle)
  const RANKS = [
    { id: 'legend', min: 38, title: 'Legends of the border', line: 'Dime novels will be written about this one.' },
    { id: 'famous', min: 31, title: 'A famous getaway', line: 'Every newspaper in Missouri ran the story.' },
    { id: 'clean', min: 25, title: 'A clean getaway', line: 'Out with the money and the law left scratching its head.' },
    { id: 'whisker', min: 0, title: 'Out by a whisker', line: 'Some got out. Not much came with them.' }
  ];
  const TIERS = {
    sweep: { title: 'The law\'s clean sweep', line: 'Every one of them caught, Jesse too. The best the law can do.' },
    jesse: { title: 'The law got Jesse', line: 'Jesse James and some of his gang are behind bars.' },
    gang: { title: 'The law broke the gang', line: 'All five of his riders caught, but Jesse slipped away.' },
    gangwin: { title: 'The gang got away', line: '' }
  };
  function resultLine(st) {
    const R = st.result, n = R.away.length, names = R.away.map(r => st.gang[r].short);
    if (R.tier === 'gangwin' && R.rivals) { const t = R.rivals.top, m = R.rivals.money; return t < 0 ? `A dead heat! Both gangs got ${m[0]} bags away. ${names.join(', ')} got away.` : `${RIVALS[t].name} wins the race for the money: ${m[t]} bags to ${m[1 - t]}. ${names.join(', ')} got away.`; }
    if (R.tier === 'gangwin') { const k = RANKS.find(x => x.id === R.rank); return `${k.title}! ${names.join(', ')} got away with ${R.loot} bags (${R.stash} stashed${R.escLoot ? `, ${R.escLoot} carried out` : ''}). Score ${R.score}.`; }
    const caught = R.caught.length;
    return `${TIERS[R.tier].title}: ${caught} of ${NG} caught${n ? `, ${names.join(', ')} got away` : ''}. The gang kept ${R.loot} bags.`;
  }
  // everyone checks the opened trail against the seals and the travel log
  function verify(st) {
    if (!st.reveal) return { ok: false, why: 'not opened yet' };
    const P = st.reveal.path; if (P.length !== st.commits.length) return { ok: false, why: 'wrong number of seals' };
    for (let i = 0; i < P.length; i++) if (sealPos(P[i]) !== st.commits[i]) return { ok: false, why: 'seal ' + i + ' does not match' };
    const pool = new Set(startPool(st)); if (!P[0].pos.every(s => pool.has(s))) return { ok: false, why: 'bad start' };
    for (let i = 1; i < P.length; i++) {
      const e = st.log[i - 1]; if (!e) return { ok: false, why: 'log too short' };
      // who rode this round: on the map at its start, and not caught before riding it
      const inJail = r => (st.gang[r].jails || []).some(J => J.from < e.slot && (J.to == null || J.to >= e.slot));
      const ride = []; for (let r = 0; r < NG; r++) if (!P[i - 1].away[r] && !(st.gang[r].out === 'caught' && st.gang[r].rode < e.slot) && !inJail(r)) ride.push(r);
      if (ride.length !== e.rides.length) return { ok: false, why: 'round ' + e.slot + ': ' + ride.length + ' riders, ' + e.rides.length + ' rides' };
      // match each rider to a ride (a small matching)
      const okFor = (r, x) => { if (x.who != null && x.who !== r) return false; const a = P[i - 1].pos[r], b = P[i].pos[r]; if (!x.two) return legOK(a, b, x); for (let m = 1; m <= NS; m++) if (legOK(a, m, x) && legOK(m, b, x.two)) return true; return false; };
      const used = new Array(e.rides.length).fill(false);
      const match = k => { if (k >= ride.length) return true; for (let j = 0; j < e.rides.length; j++) if (!used[j] && okFor(ride[k], e.rides[j])) { used[j] = true; if (match(k + 1)) return true; used[j] = false; } return false; };
      if (!match(0)) return { ok: false, why: 'round ' + e.slot + ': a ride does not match the log' };
      for (const s of e.shown) if (!ride.some(r => P[i].pos[r] === s)) return { ok: false, why: 'round ' + e.slot + ': a sighting nobody was at' };
      // the crew was there: ended the round on the job, or robbed it on the first of two rides (fresh horses)
      for (const x of e.robs) if (ride.filter(r => P[i].pos[r] === x.stop || (legOK(P[i - 1].pos[r], x.stop, { tk: 'b' }) && e.rides.some(y => y.two && legOK(x.stop, P[i].pos[r], y.two)))).length < x.crew) return { ok: false, why: 'round ' + e.slot + ': a robbery without its crew' };
    }
    return { ok: true };
  }
  function legOK(a, b, x) {
    const can = { w: ADJ.h[a].includes(b), h: H2[a].has(b), s: ADJ.s[a].includes(b), t: ADJ.t[a].includes(b), r: ADJ.r[a].includes(b) };
    const ok = x.tk === 'b' ? (can.w || can.h || can.s || can.t || can.r) : can[x.tk];
    return ok && (x.dir == null || dirOf(a, b) === x.dir);
  }

  // ---- what the posse can know ----
  // Two pictures, folded from the public log (st.plog): where the gang's riders could be (a mass over (stop, needs
  // clothes, needs horse) that adds up to the riders still on the map) and where Jesse could be (adds up to 1).
  // Every true rider is always inside the first; Jesse always inside the second (tests/gang-sim.js checks it).
  const enc = (s, nc, nh) => s * 4 + (nc ? 2 : 0) + (nh ? 1 : 0);
  const SUCC = new Map(); let SUCCN = 0;
  function succOne(code, occ, e, occKey) {
    let C = SUCC.get(occKey); if (!C) { if (SUCC.size > 400) { SUCC.clear(); SUCCN = 0; } C = new Map(); SUCC.set(occKey, C); }
    const k = code * 64 + 'whstbr'.indexOf(e.tk) * 10 + (e.dir == null ? 8 : e.dir) + (e.hot ? 1e6 : 0);
    const hit = C.get(k); if (hit) return hit;
    const a = code >> 2, nc = !!(code & 2), nh = !!(code & 1), out = [];
    if (!(e.tk === 'h' && !e.hot && (e.dir != null) !== nh)) {
      const modes = e.tk === 'b' ? ['w', 'h', 's', 't', 'r'] : [e.tk], seen = new Set();
      for (const m of modes) for (const d of jLegsFrom(a, occ, { h: 1, s: 1, t: 1, b: 1 }, nc, m)) {
        if (e.dir != null && dirOf(a, d.to) !== e.dir) continue;
        const c = enc(d.to, nc && !STOP[d.to].store, nh && !STOP[d.to].stables); if (!seen.has(c)) { seen.add(c); out.push(c); }
      }
    }
    C.set(k, out); SUCCN++; return out;
  }
  function spread(M, e, occ, occKey) {
    const out = new Map(); let tot = 0;
    for (const [x, m] of M) {
      let S = succOne(x, occ, e, occKey);
      if (e.two) { const s2 = new Set(); for (const y of S) for (const z of succOne(y, occ, e.two, occKey)) s2.add(z); S = [...s2]; }
      if (!S.length) continue; const w = m / S.length; tot += m;
      for (const y of S) out.set(y, (out.get(y) || 0) + w);
    }
    return { M: out, tot };
  }
  const scaleTo = (M, n) => { let t = 0; for (const v of M.values()) t += v; if (t <= 0) return M; const f = n / t; for (const [k, v] of M) M.set(k, v * f); return M; };
  const RCACHE = new Map();
  function reckon(st) {
    const L = st.plog.length, key = st.gid + ':' + L + ':' + JSON.stringify(st.plog[L - 1]);
    if (RCACHE.has(key)) return RCACHE.get(key);
    let i = L - 1, base = null;
    for (; i > 0; i--) { const k2 = st.gid + ':' + i + ':' + JSON.stringify(st.plog[i - 1]); if (RCACHE.has(k2)) { base = RCACHE.get(k2); break; } }
    let R;
    if (!base) {
      const occ = st.plog[0].init.slice(), pool = startPool(st), gm = new Map(), jm = new Map();
      for (const s of pool) { gm.set(enc(s, 0, 0), NG / pool.length); jm.set(enc(s, 0, 0), 1 / pool.length); }
      R = { gm, jm, n: NG, occ }; i = 1;
    } else R = { gm: new Map(base.gm), jm: base.jm ? new Map(base.jm) : null, n: base.n, occ: base.occ.slice() };
    for (; i < L; i++) {
      const ev = st.plog[i];
      if (ev.g) {
        const e = ev.g, occ = new Set(R.occ), ok = R.occ.join(',');
        let gm = new Map(); const jParts = [];
        for (const x of e.rides) {
          const a = spread(R.gm, x, occ, ok); scaleTo(a.M, 1); for (const [k, v] of a.M) gm.set(k, (gm.get(k) || 0) + v);
          if (R.jm) { const b = spread(R.jm, x, occ, ok); if (b.tot > 0) jParts.push([scaleTo(b.M, 1), b.tot]); }
        }
        R.n -= e.away;
        // the jail: riders locked up leave the map; riders broken out are back, on the jail's stop
        if (e.jailed) R.n -= e.jailed.length;
        if (e.brk) for (const b of e.brk) R.n += b.freed.length;
        if (e.released) R.n += e.released.length;
        // the known riders: the ones shown, the robbers still free at their job (they end their ride there), the freed
        const pts = e.shown.slice(); for (const x of e.robs) for (let c = 0; c < x.crew - (x.jailed || 0); c++) pts.push(x.stop);
        if (e.brk) for (const b of e.brk) { for (let c = 0; c < b.freed.length; c++) pts.push(b.at); if (b.ok) pts.push(b.at); }
        if (e.released) for (const x of e.released) pts.push(x.at);
        const known = Math.min(pts.length, R.n);
        scaleTo(gm, Math.max(0.3, R.n - known)); for (const s of pts) { const c = enc(s, 1, 1); gm.set(c, (gm.get(c) || 0) + 1); }
        // robbers on fresh horses may have robbed on their first ride and ridden on
        const twos = e.rides.filter(x => x.two);
        if (twos.length) for (const x of e.robs) for (const y of twos) { const S2 = succOne(enc(x.stop, 1, 1), occ, y.two, ok); for (const c of S2) gm.set(c, (gm.get(c) || 0) + 0.5 / S2.length); }
        scaleTo(gm, R.n);
        R.gm = gm;
        if (R.jm) {
          const jm = new Map(); let tw = 0; for (const [, w] of jParts) tw += w; for (const [M, w] of jParts) for (const [k, v] of M) jm.set(k, (jm.get(k) || 0) + v * w / tw);
          // he may have been one of the robbers: then he is recognized where the job was
          for (const x of e.robs) {
            let m = 0; for (const [k, v] of jm) if ((k >> 2) === x.stop) m += v;
            // could he have reached the job this round (on a ride, or the first of two)?
            let could = m > 0; if (!could) for (const y of twos) { const one = Object.assign({}, y); delete one.two; for (const [k] of R.jm) if (succOne(k, occ, one, ok).some(c => (c >> 2) === x.stop)) { could = true; break; } if (could) break; }
            if (!could) continue;
            const c = enc(x.stop, 1, 1); jm.set(c, (jm.get(c) || 0) + Math.max(m, 0.05) * 0.5);
            for (const y of twos) { const S2 = succOne(c, occ, y.two, ok); for (const c2 of S2) jm.set(c2, (jm.get(c2) || 0) + 0.05 / S2.length); }
          }
          R.jm = jm.size ? scaleTo(jm, 1) : R.jm;
        }
        if (e.jailed && e.jailed.some(x => x.jesse)) R.jm = null; // Jesse is in a cell: everybody knows where
        if (e.brk) for (const b of e.brk) if (b.freed.includes(0)) R.jm = new Map([[enc(b.at, 1, 1), 1]]);
        if (e.released) for (const x of e.released) if (x.r === 0) R.jm = new Map([[enc(x.at, 1, 1), 1]]);
      } else if (ev.l) {
        R.occ[ev.l - 1] = ev.to;
        const drop = M => { for (const k of [...M.keys()]) if ((k >> 2) === ev.to) M.delete(k); };
        drop(R.gm); scaleTo(R.gm, R.n); if (R.jm) { drop(R.jm); scaleTo(R.jm, 1); }
      } else if (ev.cap) {
        R.n -= ev.cap.n; if (ev.cap.all) for (const k of [...R.gm.keys()]) if ((k >> 2) === ev.cap.at) R.gm.delete(k); scaleTo(R.gm, R.n); // a lawman catches the whole band; a rider boxed in may leave others there
        if (ev.cap.jesse) R.jm = null;
        else if (ev.cap.jesseAt) { const z = ev.cap.jesseAt; R.jm = new Map([[enc(z, 0, 0), 0.25], [enc(z, 0, 1), 0.25], [enc(z, 1, 0), 0.25], [enc(z, 1, 1), 0.25]]); }
      }
      const res = { gm: R.gm, jm: R.jm, n: R.n, occ: R.occ.slice() };
      if (RCACHE.size > 6000) RCACHE.clear();
      RCACHE.set(st.gid + ':' + (i + 1) + ':' + JSON.stringify(ev), res);
      R = { gm: new Map(res.gm), jm: res.jm ? new Map(res.jm) : null, n: res.n, occ: res.occ.slice() };
    }
    const out = RCACHE.get(key) || R;
    return out;
  }
  // by stop: Map stop -> expected riders there (gang), and Map stop -> chance Jesse is there
  function byStop(M) { const w = new Map(); if (!M) return w; for (const [k, v] of M) if (v > 1e-9) w.set(k >> 2, (w.get(k >> 2) || 0) + v); return w; }
  // the likeliest stops: the fewest that hold 80% of the riders' mass (what the posse's hints and map marks use; every
  // stop with any mass at all stays "possible")
  function likelyOf(M, share) { const L = [...M.entries()].sort((a, b) => b[1] - a[1]); let tot = 0; for (const [, v] of L) tot += v; const out = new Map(); let acc = 0; for (const [k, v] of L) { if (acc >= tot * share) break; out.set(k, v); acc += v; } return out; }
  const PCACHE2 = new Map();
  function possible(st) { const R = reckon(st); if (PCACHE2.has(R)) return PCACHE2.get(R); const gang = byStop(R.gm), jesse = byStop(R.jm), res = { gang, jesse, likely: likelyOf(gang, 0.8), jLikely: likelyOf(jesse, 0.8), n: R.n, jesseKnown: !!R.jm }; if (PCACHE2.size > 200) PCACHE2.clear(); PCACHE2.set(R, res); return res; }

  // ---- bots ----
  const lawReachSet = st => { const m = new Map(); for (let i = 1; i < st.pieces.length; i++) { const add = s => m.set(s, (m.get(s) || 0) + 1); add(st.pieces[i].pos); for (const L of JJ.lawLegs(st, i)) add(L.to); } return m; };
  function botAction(st, pi) { if (pi === 0) { if (st.opts.rivals && st.secret) { const r = nextRider(st); if (r >= 0) return gangBot(maskFor(st, RIVALS[rivalOf(r)].riders)); } return gangBot(st); } /* a rival gang's bot sees only its own riders */ const pub = Object.assign({}, st); delete pub.secret; return lawBot(pub, pi); } // a posse bot only ever sees the public state
  // the gang's bot: one order for the next rider of the current gang player, with that rider's band
  function gangBot(st) {
    const sec = st.secret, r0 = nextRider(st); if (r0 < 0) return null;
    const owner = ownerOf(st, r0), at = sec.pos[r0];
    const band = freeRiders(st, sec).filter(r => !sec.moved[r] && sec.pos[r] === at && ownerOf(st, r) === owner);
    const R = rng((sec.rs ^ Math.imul(st.slot + 1, 2654435761) ^ Math.imul(r0 + 1, 40503) ^ (sec.gfx.seq * 97)) >>> 0);
    const pers = r => GPERS[st.gang[r].persona] || GPERS.boss;
    const left = st.opts.rounds - st.slot + 1, reach = lawReachSet(st);
    const lawD = s => { let m = 9; for (let i = 1; i < st.pieces.length; i++) m = Math.min(m, D[st.pieces[i].pos][s]); return m; };
    const exitStop = (r, from) => EXITS[sec.dest[r]].stops.slice().sort((a, b) => D[from][a] - D[from][b] || lawD(b) - lawD(a))[0];
    const nearSafe = from => openSafes(st, sec).sort((a, b) => D[from][a] - D[from][b])[0];
    // goals: home with loot (a safehouse), out with a ticket (an exit), or a job
    let movers = band, goal = null, role = null, job = null;
    const carriers = band.filter(r => sec.carry[r] > 0), ticketed = band.filter(r => sec.dest[r]);
    const tight = r => left <= D[at][exitStop(r, at)] + 4 + Math.round((pers(r).care - 1) * 3) || (r === 0 && ((st.opts.rivals ? rivalMoney(st, sec)[0].stash : sec.stash) >= 4 || left <= D[at][exitStop(r, at)] + 8));
    // a jailbreak: friends in a jail the band can reach before the judge, and no lawman sitting on it
    const jails = []; for (let r = 0; r < NG; r++) { const G0 = st.gang[r]; if (G0.out === 'jailed' && G0.jail && !jails.includes(G0.jail.at)) jails.push(G0.jail.at); }
    const brkGoal = jails.filter(s => canBreak(st, sec, s) && D[at][s] <= Math.min(4, (st.gang.find(G0 => G0.jail && G0.jail.at === s).jail.trial - st.slot) - 1) && D[at][s] < left - 2 && lawD(s) >= 2)
      .sort((a, b) => D[at][a] - D[at][b])[0];
    if (brkGoal != null && breakChance(band.length) >= 0.8 && (!carriers.length || D[at][brkGoal] <= 1)) { role = 'brk'; goal = brkGoal; }
    else if (carriers.length && openSafes(st, sec).length) { role = 'safe'; goal = nearSafe(at); }
    else if (ticketed.length && ticketed.some(r => tight(r) || pers(r).run > 1.5 || st.jobs.every(j => j.robbed) || (left <= 8))) {
      const r1 = ticketed.find(r => tight(r) || pers(r).run > 1.5) || ticketed[0]; movers = band.filter(r => sec.dest[r] === sec.dest[r1]); role = 'exit'; goal = exitStop(r1, at);
    } else {
      // pick a job this band can crew (or a crew of one off the band), worth the ride and not too hot
      let best = null;
      const open = st.jobs.filter(j => !j.robbed && !sec.robs.some(x => x.stop === j.stop));
      const n = band.length;
      for (const j of open) {
        if (j.crew > n) continue;
        const d = D[at][j.stop], k = pers(band[0]).kind[j.kind] || 1, ld = lawD(j.stop);
        if (d > left - 3) continue;
        const sd = Math.min(9, ...openSafes(st, sec).map(x => D[j.stop][x])), late = left <= 10 ? (10 - left) * 0.6 : 0;
        const sc = (j.bags / j.crew) * 3 * k + j.bags * 0.6 - d * 2.2 - sd * (0.6 + late) - (ld <= 1 ? 6 : ld === 2 ? 2 : 0) * pers(band[0]).care + R() * 1.2;
        if (!best || sc > best.sc) best = { j, sc };
      }
      if (best) {
        job = best.j; role = 'job'; goal = job.stop;
        // a big band splits when the job needs fewer: the extra riders go their own way (their own order later)
        if (n > job.crew && n - job.crew >= 1 && open.some(j => j !== job && j.crew <= n - job.crew)) movers = band.slice(0, job.crew);
      } else if (ticketed.length) { role = 'exit'; goal = exitStop(ticketed[0], at); movers = band.filter(r => sec.dest[r] === sec.dest[ticketed[0]]); }
      else {
        // nothing this band can crew: join the nearest other band of the gang
        let to = null; for (const r of freeRiders(st, sec)) if (sec.pos[r] !== at) { const d = D[at][sec.pos[r]]; if (!to || d < to.d) to = { s: sec.pos[r], d }; }
        role = 'meet'; goal = to ? to.s : nearSafe(at);
      }
    }
    const legs = groupLegs(st, sec, movers);
    if (!legs.length) return { t: 'ride', who: [movers[0]], legs: [riderLegs(st, sec, movers[0])[0]] };
    const care = movers.reduce((a, r) => a + pers(r).care, 0) / movers.length;
    const nc = movers.some(r => sec.nc[r]), nh = movers.some(r => sec.nh[r]);
    // how far the posse could reach in two moves (a softer danger)
    const reach2 = new Map(); for (const [b0] of reach) for (const c of [...H2[b0].keys(), ...ADJ.s[b0], ...ADJ.t[b0]]) reach2.set(c, (reach2.get(c) || 0) + 1);
    const score = (L, robbed) => {
      const b = L.to; let s = 0;
      const dg = reach.get(b) || 0, goalNow = robbed ? nearSafe(b) : goal;
      s -= (D[b][goalNow] || 0) * 10;
      s -= dg * 75 * care + Math.min(reach2.get(b) || 0, 6) * 1.2 * care;
      s += Math.min(lawD(b), 4) * 3 * care;
      if (L.tk === 'b') s -= 7 * (sec.tk[movers[0]].b <= 1 ? 1.5 : 1); else if (L.tk !== 'w') s -= L.tk === 'h' ? 0.8 : 1.6;
      if (nc && STOP[b].store) s += 5; if (nh && STOP[b].stables) s += 3;
      if (!robbed && role === 'exit' && b === goal) s += 300;
      if (!robbed && role === 'safe' && b === goal) s += 200;
      if (!robbed && role === 'brk' && b === goal) s += 120;
      return s + R() * 1.5;
    };
    const canRob = L => role === 'job' && L.to === job.stop && jobOpen(st, job.stop) && movers.length >= job.crew;
    const robVal = job ? 60 + job.bags * 6 : 0;
    let best = null; const take = (sc, legs2) => { if (!best || sc > best.sc) best = { sc, legs: legs2 }; };
    const canBrk = L => role === 'brk' && L.to === goal && canBreak(st, sec, L.to);
    for (const L of legs) { take(score(L, false), [L]); if (canRob(L)) take(score(L, true) + robVal, [Object.assign({}, L, { rob: true })]); if (canBrk(L)) take(score(L, false) + 60, [Object.assign({}, L, { brk: true })]); }
    // fresh horses: when the best ride is in reach, to rob and ride on, or to make the border in time
    const robInReach = job && legs.some(canRob);
    if (movers.every(r => sec.tk[r].f > 0) && ((reach.get(best.legs[best.legs.length - 1].to) || 0) > 0 || robInReach || (role === 'exit' && D[at][goal] === 2))) {
      let b2 = null; const firsts = legs.filter(L => L.tk !== 'b' || movers.every(r => sec.tk[r].b > 1)).slice(0, 40);
      for (const L1 of firsts) {
        const rob1 = canRob(L1);
        const Ts = movers.map(r => Object.assign({}, sec.tk[r], { [L1.tk]: sec.tk[r][L1.tk] - (L1.tk === 'w' ? 0 : 1) }));
        const ncs2 = movers.map(r => rob1 || (sec.nc[r] && !STOP[L1.to].store));
        for (const L2 of groupLegs(st, sec, movers, L1.to, Ts, ncs2)) {
          if (L2.tk === 'b' && Ts.some(T => T.b <= 0)) continue;
          const sc0 = score(L2, false) - 4; if (!b2 || sc0 > b2.sc) b2 = { sc: sc0, legs: [L1, L2] };
          if (rob1) { const sc1 = score(L2, true) + robVal - 4; if (sc1 > b2.sc) b2 = { sc: sc1, legs: [Object.assign({}, L1, { rob: true }), L2] }; }
        }
      }
      if (b2 && b2.sc - 18 > best.sc) best = b2;
    }
    return { t: 'ride', who: movers.slice(), legs: best.legs.map(L => defined({ to: L.to, tk: L.tk, mode: L.mode, via: L.via, rob: !!L.rob, brk: L.brk ? true : undefined })) };
  }
  // a posse bot: hunts the gang's riders where they could be, and Jesse when a catch has shown where he was
  const persOf = (st, pi) => { const p = st.players.find(q => q.pieces.includes(pi)); return JJ.PERSONAS[p && p.persona] || JJ.PERSONAS.tracker; };
  function lawBot(st, pi) {
    const legs = JJ.lawLegs(st, pi); if (!legs.length) return { t: 'stay' };
    const P = possible(st), pers = persOf(st, pi), me = st.pieces[pi], R = rng(((st.botSeed | 0) ^ (pi * 7919) ^ st.slot * 104729) >>> 0);
    const others = st.pieces.filter((p, i) => i > 0 && i !== pi).map(p => p.pos);
    const left = st.opts.rounds - st.slot + 1, G = [...P.gang.entries()], J = [...P.jesse.entries()];
    const jBig = J.length > 40, nextRev = st.opts.reveal.find(r => r >= st.slot) || 99;
    const openJobs = st.jobs.filter(j => !j.robbed);
    const oD = G.map(([x]) => { let d = 9; for (const o of others) d = Math.min(d, D[o][x] + 0.4); return d; });
    let best = null, bs = -1e9;
    for (const L of legs) {
      const b = L.to; let s = 0;
      s += (P.gang.get(b) || 0) * 55 * pers.chase + (P.jesse.get(b) || 0) * (jBig ? 60 : 140) * pers.chase;
      let cov = 0; for (let q = 0; q < G.length; q++) { const [x, w] = G[q]; cov += w * Math.min(D[b][x], oD[q], 5); }
      s -= cov * 2.2 * pers.chase;
      if (!jBig && J.length) { let jc = 0; for (const [x, w] of J) jc += w * Math.min(D[b][x], 5); s -= jc * 9; }
      // jobs the gang will come for: a lawman near an open job is a threat to them
      let jn = 9; for (const j of openJobs) jn = Math.min(jn, D[b][j.stop]); s -= Math.min(jn, 4) * 0.8 * pers.spread;
      // late in the chase the riders head for the borders: watch the exits
      if (left <= 9) { let ex = 9; for (const k of DESTS) for (const x of EXITS[k].stops) { let dd = D[b][x]; for (const o of others) if (D[o][x] < dd) dd = 9; ex = Math.min(ex, dd); } s -= Math.min(ex, 5) * (10 - left) * 0.45; }
      const mob = (ADJ.t[b].length ? 2 : 0) + (ADJ.s[b].length ? 1 : 0); if (nextRev - st.slot <= 1) s += mob * (pers.hub ? 1.4 : 0.7);
      const cost = { w: 0, h: 0.6, s: 0.9, t: 1.6 }[L.tk] * pers.thrift * (left > 6 ? 1 : 0.3); s -= cost * (me.tickets[L.tk] <= 1 ? 2 : 1);
      for (const o of others) if (D[b][o] <= 1) s -= 0.9 * pers.spread;
      s += R() * 0.3;
      if (s > bs) { bs = s; best = L; }
    }
    return { t: 'ride', to: best.to, tk: best.tk, via: best.via };
  }

  // ---- small helpers for the UI ----
  function roundsLeft(st) { return Math.max(0, st.opts.rounds - st.slot + 1); }
  function describeRide(e) { const one = x => (x.tk === 'b' ? 'back trail' : JJ.TICKETS[x.tk].toLowerCase()) + (x.dir != null ? ' ' + JJ.DIRS[x.dir] : ''); return (e.who != null ? GANG[e.who].short + ': ' : '') + one(e) + (e.two ? ' then ' + one(e.two) : ''); }
  function describeRound(e) {
    const bits = [`${e.rides.length} ride${e.rides.length === 1 ? '' : 's'}: ${e.rides.map(describeRide).join(', ')}`];
    for (const x of e.robs) bits.push(`${JOBK[jobKind(x.stop)] ? JOBK[jobKind(x.stop)].name.toLowerCase() : 'job'} at ${STOP[x.stop].name} robbed by ${x.crew} (${x.bags} bags)`);
    if (e.shown.length) bits.push(`seen at ${e.shown.map(s => STOP[s].name).join(', ')}`);
    if (e.away) bits.push(`${e.away} slipped off the map`);
    return bits.join('; ');
  }
  let JOBKIND = null; const jobKind = s => (JOBKIND && JOBKIND[s]) || null;
  function noteJobs(st) { JOBKIND = {}; for (const j of st.jobs) JOBKIND[j.stop] = j.kind; }
  // does this saved secret belong to this public state? (its last sealed round matches the room's)
  const fits = (sec, pub) => { const n = pub.commits.length; return !!(sec && sec.path && sec.path.length === n && sealPos(sec.path[n - 1]) === pub.commits[n - 1]); };
  const JG = { RIVALS, rivalOf, rivalMoney, maskFor, closedAt, safeOpen, openSafes, fits, sealPos, GANG, NG, EXITS, DESTS, EXIT_OF, JOBK, GPERS, TUNED, RANKS, TIERS, JESSE_SHOWN, defaults, isGang, newGame, hide, strip, fog: strip, check, apply, referee, verify, settle,
    riderLegs, groupLegs, freeRiders, onMap, jailedAt, canBreak, breakChance, LUCK, LUCK_TEXT, ownerOf, nextRider, gActor, whoseTurn, jobAt, jobOpen, isReveal, reckon, possible, botAction, gangBot, lawBot, startPool, roundsLeft, describeRide, describeRound, noteJobs, enc };
  if (node) module.exports = JG; else root.JJG = JG;
})(typeof window !== 'undefined' ? window : globalThis);
