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
 * - Money (Andy, Dec 20: "the fare ... should be X dollars, not just bags of gold"): the gang counts dollars (MONEY).
 *   Every rider starts with $100; a horse costs $100, new clothes $25, a fare out of the country $150.
 * - Jobs (public): banks and trains (crew 3, $1,200; $1,500 at a big bank), stagecoaches (crew 2, $600) and quick-cash
 *   jobs for one rider: store tills, saloons and ranch payrolls ($200-250), drawn often (JOBS, Dec 20). A band of at
 *   least that many ending a ride there may rob it (once per job); the take is split evenly in $10s. The telegraph
 *   reports the job, the crew and the take at the end of the round; the robbers are recognized, their next ride shows
 *   a direction (hot trail), and every lawman gets a free horse ticket (the reward).
 * - Safehouses (3, secret): ending a ride there buys a fare for every rider in the band who has none (the band pools
 *   its money; the destination is drawn then: Mexico, Canada, San Francisco or New York), each rider keeps $50 in
 *   pocket and the rest is stashed (it counts even if they're caught later). Each destination has two exit stops.
 * - A rider ending a ride on an exit stop of their own ticket gets away (with what they carry). Andy (13:34): at the end
 *   of the last round, every rider still on the map is caught; their loot is lost.
 * - Show-yourself rounds (the same schedule as the classic chase): in the n-th one, n random free riders are shown
 *   (never named; Jesse is not in the draw, see JESSE_SHOWN). A lawman landing on a band catches every rider in it;
 *   each catch makes them talk: their own leader's stop at that moment is shown to the posse (Jesse, or Bob Younger
 *   for a Younger in rival gangs; Andy, Dec 20).
 * - Result: all six caught = the law's clean sweep; Jesse and some of the gang = the law gets Jesse; all five but not
 *   Jesse = the law breaks the gang; otherwise the gang wins, with a score (loot taken away + riders who got away). */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const JJ = node ? require('./engine.js') : root.JJ;
  const { MAP, STOP, ADJ, H2, D, DW, NS, sha256, seal, rng, dirOf, clone, jLegsFrom, draw, fmix, BACK, doubleOK, keepsHorse, COPS, caughtFrom, copRoll, copsAt, jview, dieResult, trapCatch, copsWaiting, springTrap } = JJ;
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
    sec.masked = hide; sec.stashLog = sec.stashLog.filter(x => mine.includes(x.who[0])); if (sec.bribes) sec.bribes = sec.bribes.filter(x => mine.includes(x.who[0])); sec.stash = sec.stashLog.reduce((a, x) => a + x.bags, 0);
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
  const JOBK = { bank: { name: 'Bank', icon: '🏦' }, coach: { name: 'Stagecoach', icon: '🐴' }, train: { name: 'Express train', icon: '🚂' },
    // quick cash (Andy, Dec 20: "easier and more common to find single robbery locations to pick up some quick cash"): one rider
    store: { name: 'Store till', icon: '🏪', small: true }, saloon: { name: 'Saloon', icon: '🍺', small: true }, ranch: { name: 'Ranch payroll', icon: '🐄', small: true } };
  // Money is in dollars (Andy, Dec 20: "the fare out of the country should be X dollars, not just bags of gold... like
  // horses, clothes, etc. And each person should have X dollars to start with"). The fields keep their old names (carry,
  // stash, bags), but every amount is now dollars. One table, so the prices are easy to change.
  const MONEY = {
    start: 100,   // each rider's pocket money at the start
    horse: 100,   // buying a horse at stables (stealing one stays free, but witnesses report it)
    clothes: 25,  // new clothes at a general store (paid when a recognized rider ends a ride at one)
    fare: 150,    // passage out of the country (Mexico, Canada, San Francisco, New York), bought at a safehouse
    pocket: 50,   // what each rider keeps in his pocket when the band stashes its money at a safehouse
    away: 400,    // the score for each rider who gets away (Jesse counts twice)
    fund: 300,    // the getaway fund's target, a rider: a gang's stash must reach it before any fare is sold (Dec 20; rival gangs)
    fundOne: 100  // the same for the one-gang game (six riders against the posse; scaled to the chase's length: fundPer)
  };
  // the getaway fund (Andy, Dec 20: "the amount at the safehouse determines when they can leave (then the individual
  // contributions)"): a gang's stash must reach its target (MONEY.fund a rider) before the contact sells any fare; after
  // that, fares come out of the stash, and the riders who put the most in are served first: money is held back for every
  // rider with a bigger stake who has no fare yet, so small givers wait for more.
  const gkOf = (st, r) => (st.opts && st.opts.rivals ? rivalOf(r) : 0);
  const gangRiders = (st, k) => (st.opts && st.opts.rivals ? RIVALS[k].riders.slice() : [0, 1, 2, 3, 4, 5]);
  // the target a rider, by mode (Dec 21 fix): MONEY.fund was tuned on rival gangs (two gangs of three, law 45-48%); at
  // $300 a rider the one-gang game (six riders, $1,800, the whole posse after one gang) fell to gang 17%. The one gang
  // uses MONEY.fundOne a rider in the full chase, scaled to the chase's length (the short chase: 16 of 24 rounds, $70),
  // rounded to $10. opts.fund (a rider) overrides both modes (the sims tune with it).
  const fundPer = st => { const o = st.opts || {}; if (o.fund != null) return o.fund; if (o.rivals) return MONEY.fund; return Math.round(MONEY.fundOne * (o.rounds || 24) / 24 / 10) * 10; };
  const fundTarget = (st, k) => gangRiders(st, k).length * fundPer(st);
  const gLog = (st, sec, k) => (sec.stashLog || []).filter(x => gkOf(st, x.who[0]) === k);
  const fundOf = (st, sec, k) => gLog(st, sec, k).reduce((a, x) => a + x.bags, 0);
  function fundOpen(st, sec, k, extra) { let run = 0; for (const x of gLog(st, sec, k)) { run += x.dep != null ? x.dep : x.bags; if (run >= fundTarget(st, k)) return true; run -= x.fares || 0; } return run + (extra || 0) >= fundTarget(st, k); }
  const stakeOf = (sec, r) => (sec.stashLog || []).reduce((a, x) => a + ((x.give && x.give[r]) || 0), 0);
  // who the stash would serve next: the gang's free riders with no fare, biggest stake first, each holding a fare's worth
  function fareQueue(st, sec, k, fund, give) {
    const q = gangRiders(st, k).filter(r => !sec.dest[r] && onMap(st, sec, r) && (!sec.mine || sec.mine.includes(r)));
    const stake = r => stakeOf(sec, r) + ((give && give[r]) || 0);
    q.sort((a, b) => stake(b) - stake(a) || a - b);
    let left = fund; return q.map(r => { const ok = left >= MONEY.fare; if (ok) left -= MONEY.fare; return { r, ok, stake: stake(r) }; });
  }
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  // (Andy, Dec 13: "we should have a little luck in this. A 3-man job with 3 bags is the best scenario, but it could
  // also be 0, 1 (randomly decide who gets it), 2 or 3 bags? Or time in prison for 1 or all if it goes badly? Which
  // gives jail breaking possibilities?") Every job rolls its luck from the gang's secret stream. The posted bags are the
  // full take; a payroll day pays more. Bags go to the crew one at a time, each to a random robber.
  // [id, chance, what happens]; the chances add up to 1
  // (Andy, Dec 18/19) being caught is the die of the hidden officers (engine.js, COPS, dieResult): only officers catch,
  // one robber each, never all of a crew of two; the rest of the luck is how much is in it
  const LUCK = [
    ['payroll', 0.15, 'More in the safe than they bargained for'],
    ['clean', 0.63, 'The full take, no trouble'],
    ['short', 0.16, 'Less in it than they hoped'],
    ['empty', 0.06, 'Somebody got there first']
  ];
  const LUCK_TEXT = { trap: 'Officers sprang a trap', off: 'The town marshal drove them off with nothing' }; for (const [k, , t] of LUCK) LUCK_TEXT[k] = t;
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
    boss: { name: 'the Boss', blurb: 'picked the richest jobs and kept his head down.', kind: { bank: 1.3, train: 1.1, coach: 0.8, store: 0.8, saloon: 0.8, ranch: 0.8 }, care: 1.2, run: 1 },
    train: { name: 'a Train Robber', blurb: 'went after the express trains.', kind: { train: 1.8, bank: 1, coach: 0.6 }, care: 0.9, run: 1 },
    coach: { name: 'a Coach Robber', blurb: 'held up stagecoaches, quick and alone.', kind: { coach: 1.9, bank: 0.8, train: 0.7, store: 1.3, saloon: 1.3, ranch: 1.3 }, care: 0.9, run: 1 },
    bank: { name: 'a Bank Man', blurb: 'loved a bank job.', kind: { bank: 1.8, train: 0.9, coach: 0.6 }, care: 1, run: 1 },
    stasher: { name: 'a Cautious Stasher', blurb: 'stashed every bag at once and never took a risk.', kind: { coach: 1.2, bank: 1, train: 0.9 }, care: 1.6, run: 1.2 },
    runner: { name: 'a Runner', blurb: 'made for the border as soon as he had a ticket.', kind: { coach: 1.2, bank: 1, train: 1 }, care: 1, run: 2 }
  };
  // tuned with tests/gang-sim.js (README, "Gang v Gang: balance"); Dec 13: one more back trail each (3) pays for the
  // job luck and the jail, which on their own cost the gang about 6 points of wins
  const TUNED = {
    // Andy, Dec 18: every outlaw starts with 1 train and 2 stagecoach tickets and 2 back trails, on a horse
    full: { rounds: 24, reveal: [3, 8, 13, 18, 24], law: [9, 7, 3], gang: [0, 2, 1], jesse: [0, 2, 1], back: 2, jback: 2, fresh: 2, hot: 1, reward: { h: 1, s: 0, t: 0 } },
    short: { rounds: 16, reveal: [2, 5, 8, 11, 16], law: [7, 5, 2], gang: [0, 2, 1], jesse: [0, 2, 1], back: 2, jback: 2, fresh: 1, hot: 1, reward: { h: 1, s: 0, t: 0 } }
  };
  function defaults(short) {
    const T = TUNED[short ? 'short' : 'full'];
    return { gang: true, lawmen: 5, rounds: T.rounds, reveal: T.reveal.slice(), lawTickets: { h: T.law[0], s: T.law[1], t: T.law[2] }, gTickets: { h: T.gang[0], s: T.gang[1], t: T.gang[2], b: T.back, f: T.fresh },
      jTickets: { h: T.jesse[0], s: T.jesse[1], t: T.jesse[2], b: T.jback, f: T.fresh }, reward: Object.assign({}, T.reward), hot: T.hot, safehouses: 3, jobs: { bank: 6, coach: 6, train: 4, store: 6, saloon: 4, ranch: 4 }, jesseShown: JESSE_SHOWN, rivals: false, cops: COPS.max, copCost: COPS.cost };
  }
  const isGang = st => !!(st && st.mode === 'gang');
  const defined = o => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; };
  function pushFx(st, e) { defined(e); st.fx.seq++; e.seq = st.fx.seq; st.fx.ev.push(e); if (st.fx.ev.length > 24) st.fx.ev.shift(); return e; }
  function pushG(sec, e) { defined(e); sec.gfx.seq++; e.gseq = sec.gfx.seq; sec.gfx.ev.push(e); if (sec.gfx.ev.length > 24) sec.gfx.ev.shift(); return e; }
  const strip = st => { const s = clone(st); delete s.secret; return s; };

  // ---- the jobs (public, drawn at the start) ----
  const EXIT_STOPS = new Set(Object.keys(EXIT_OF).map(Number));
  // the posted loot by kind and crew (Dec 19 retune, tests/gang-sim.js)
  // (Andy, Dec 20: "banks and trains should take 3, stage coaches should take 2"; the quick-cash jobs take 1)
  const JOBS = { bank: { crew: 3, take: 1200, big: 1500 }, train: { crew: 3, take: 1200 }, coach: { crew: 2, take: 600 }, store: { crew: 1, take: 200 }, saloon: { crew: 1, take: 250 }, ranch: { crew: 1, take: 250 } };
  function drawJobs(R, opts) {
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const used = new Set(), out = [];
    const take = (list, n, mk) => { for (const s of shuffle(list.filter(x => !used.has(x.id) && !EXIT_STOPS.has(x.id) && !x.hideout))) { if (n <= 0) break; used.add(s.id); out.push(mk(s)); n--; } };
    // spread the jobs: never two within one trail of each other
    const far = s => !out.some(j => DW[j.stop][s.id] <= 1);
    const mk = kind => s => ({ stop: s.id, kind, crew: JOBS[kind].crew, bags: kind === 'bank' && s.bank >= 2 ? JOBS.bank.big : JOBS[kind].take, robbed: 0 });
    take(MAP.stops.filter(s => s.bank), opts.jobs.bank, mk('bank'));
    take(MAP.stops.filter(s => s.rail && !s.bank && far(s)), opts.jobs.train, mk('train'));
    take(MAP.stops.filter(s => s.stage && !s.bank && !s.rail && far(s)), opts.jobs.coach, mk('coach'));
    // quick cash: a general store's till, a saloon (a tavern, or a town without a bank), a ranch's payroll strongbox
    const n = k => (opts.jobs[k] == null ? 0 : opts.jobs[k]);
    take(MAP.stops.filter(s => s.store && !s.bank && far(s)), n('store'), mk('store'));
    take(MAP.stops.filter(s => (/ tavern$/.test(s.name) || (s.town && !s.bank && !s.store)) && far(s)), n('saloon'), mk('saloon'));
    take(MAP.stops.filter(s => / (ranch|farm|homestead)$/.test(s.name) && far(s)), n('ranch'), mk('ranch'));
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
    JJ.newLaw(st, o.lawSeed);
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
    for (let r = 0; r < NG; r++) { const owner = ps.find(p => p.riders.includes(r)); if (owner && owner.bot) st.gang[r].persona = r === 0 || (opts.rivals && r === RIVALS[1].riders[0]) ? 'boss' : gPers[Math.floor(R() * gPers.length)]; } // rival gangs: each leader is a boss (fair between the gangs)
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
      nc: pos.map(() => false), nh: pos.map(() => false), mt: pos.map(() => true), hot: pos.map(() => 0), carry: pos.map(() => MONEY.start), dest: pos.map(() => null), away: pos.map(() => false), moved: pos.map(() => false),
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
  const canBreak = (st, sec, s) => jailedAt(st, s).filter(r => !(sec && sec.freed && sec.freed.includes(r)) && !(sec && sec.mine && !sec.mine.includes(r))).length > 0 && !(sec && sec.brk && sec.brk.some(x => x.at === s));
  const freeRiders = (st, sec) => { const o = []; for (let r = 0; r < NG; r++) if (onMap(st, sec, r)) o.push(r); return o; };
  const ownerOf = (st, r) => st.players.find(p => p.side === 'j' && p.riders.includes(r));
  const lawOcc = st => new Set(st.pieces.slice(1).map(p => p.pos));
  // a safehouse a lawman has ridden onto is closed down for good (Andy, Dec 14). The list is public: the posse found it.
  const closedAt = (st, s) => !!(st.closedSafe && st.closedSafe.some(c => c.at === s));
  const safeOpen = (st, sec, s) => !!(sec && sec.safe.includes(s)) && !closedAt(st, s);
  const openSafes = (st, sec) => (sec ? sec.safe.filter(s => !closedAt(st, s)) : []);
  const jobAt = (st, s) => st.jobs.find(j => j.stop === s) || null;
  const jobOpen = (st, s) => { const j = jobAt(st, s); return !!(j && !j.robbed && !(st.secret && (st.secret.robs.some(x => x.stop === s) || (st.secret.rivalRobs || []).includes(s)))); };
  // the next rider to move this round (and so the gang player whose order it is)
  function nextRider(st) { const sec = st.secret; if (!sec || st.turn !== 0 || st.phase !== 'play') return -1; if (sec.mine && st.opts.split && (st.half || 0) !== sec.k) return -1; for (let r = 0; r < NG; r++) if (onMap(st, sec, r) && !sec.moved[r]) return r; return -1; }
  function gActor(st) { const r = nextRider(st); const o = r >= 0 ? ownerOf(st, r) : null; return o ? o.id : -1; }
  function whoseTurn(st) {
    if (st.turn > 0) return st.players.find(p => p.pieces.includes(st.turn));
    if (st.opts.split) return halfPlayer(st, st.half || 0);
    const a = gActor(st); return a >= 0 ? st.players[a] : st.players.find(p => p.side === 'j');
  }

  // ---- legal legs ----
  // every ride one rider may take now: [{ to, tk, mode, via }] (tk 'b' = a back trail, with the mode it hides)
  // a horse ride needs a horse (sec.mt); a train, stagecoach or back trail a ticket; walking and the riverboat are free.
  // first: the kind of the first leg of a double ride (the second must make it a walk plus one other: Andy, Dec 18)
  const mtOf = (sec, r) => !sec.mt || sec.mt[r] !== false; // a game saved before horses: everyone is mounted
  function riderLegs(st, sec, r, from, T, nc, mt, first) {
    const a = from || sec.pos[r]; T = T || sec.tk[r]; nc = nc == null ? sec.nc[r] : nc; mt = mt == null ? mtOf(sec, r) : mt;
    const occ = lawOcc(st), out = [];
    for (const mode of ['w', 'h', 's', 't', 'r', 'b']) {
      if (mode === 'h' && !mt) continue; if ((mode === 's' || mode === 't' || mode === 'b') && !(T[mode] > 0)) continue; if (first && !doubleOK(first, mode)) continue;
      for (const d of jLegsFrom(a, occ, T, nc, mode)) out.push({ to: d.to, tk: mode, mode, via: d.via });
    }
    return out;
  }
  const canPay = (T, tk) => tk === 'w' || tk === 'h' || tk === 'r' || T[tk] > 0;
  // the rides a group (all on one stop) can take together: each rider must afford it, have a horse for a horse ride
  // and not be barred by clothes
  function groupLegs(st, sec, who, from, Ts, ncs, mts, first) {
    if (!who.length) return [];
    Ts = Ts || who.map(r => sec.tk[r]); ncs = ncs || who.map(r => sec.nc[r]); mts = mts || who.map(r => mtOf(sec, r));
    const anyNc = ncs.some(Boolean), allMt = mts.every(Boolean);
    return riderLegs(st, sec, who[0], from || sec.pos[who[0]], Ts[0], anyNc, allMt, first).filter(L => Ts.every(T => canPay(T, L.tk)));
  }
  // horses for a band at stables (Andy, Dec 18): steal them (free; witnesses report a horse stolen near the town) or buy
  // them (a bag from each rider who buys; nobody reports it). Only riders on foot, or on a horse the posse knows, need one.
  const needsHorse = (sec, r) => !mtOf(sec, r) || !!sec.nh[r];
  function horseWhy(st, sec, who, how) {
    const at = sec.pos[who[0]]; if (!STOP[at].stables) return 'only at stables';
    const need = who.filter(r => needsHorse(sec, r)); if (!need.length) return 'every rider already has a horse nobody knows';
    if (how === 'buy' && need.some(r => sec.carry[r] < MONEY.horse)) return `each rider who buys pays ${money(MONEY.horse)}`;
    return null;
  }
  function getHorses(st, sec, who, how) {
    const at = sec.pos[who[0]], need = who.filter(r => needsHorse(sec, r));
    for (const r of need) { sec.mt = sec.mt || sec.pos.map(() => true); sec.mt[r] = true; sec.nh[r] = false; if (how === 'buy') { sec.carry[r] -= MONEY.horse; sec.spent = (sec.spent || 0) + MONEY.horse; } }
    if (how === 'steal') { sec.stole = sec.stole || []; sec.stole.push(JJ.REGION[at]); }
    pushG(sec, { kind: 'horse', how, who: need.slice(), at, slot: st.slot });
    return need;
  }
  // sharing money (Andy, Dec 18): a rider gives dollars to another of their own on the same stop
  function giveWhy(st, sec, act) {
    const { from, to } = act, n = act.n | 0;
    if (!(from >= 0 && from < NG && to >= 0 && to < NG) || from === to) return 'pick who gives and who takes';
    if (!onMap(st, sec, from) || !onMap(st, sec, to)) return 'both must be on the map';
    if (sec.pos[from] !== sec.pos[to]) return 'only to a rider on the same stop';
    const o = ownerOf(st, from); if (!o || o !== ownerOf(st, to) || o.id !== gActor(st)) return 'only between your own riders, on your move';
    if (n < 1 || n > sec.carry[from]) return `${st.gang[from].short} carries ${money(sec.carry[from])}`;
    return null;
  }
  // bribes (Andy, Dec 20: "a thief should be able to pay witnesses. If he is recognized at all, an option on the square
  // should be to silence a witness (cheaper) or get the witness to tell a false story to the newspaper ... pay in dollars,
  // use the money to bribe your way out"). In a town, before the band rides, it may pay (richest first; it doesn't use
  // a ride). Witnesses: only for a band with someone recognized (needs new clothes, or on a hot trail). Silenced, the
  // town's witnesses say nothing of the band's last rides out of it (or the one it's about to make); a false story sends
  // the Gazette, and any lawman who asks there, a wrong direction for its ride out this round. Tickets: one more ride
  // of that kind for every rider in the band. The posse's reckoning never uses witnesses or ticket counts, so it stays
  // honest; nothing about a bribe is public except the false story itself.
  const BRIBES = {
    hush: { name: 'Silence the witnesses', icon: '🤐', cost: 40, each: true, wit: true, what: 'nobody here tells the posse which way you rode' },
    lie: { name: 'A false story for the paper', icon: '📰', cost: 100, each: false, wit: true, what: 'a witness tells the Gazette (and any lawman who asks) you rode the wrong way' },
    train: { name: 'Bribe a conductor', icon: '🚂', cost: 75, each: true, what: '+1 train ride each' },
    stage: { name: 'Bribe a stage driver', icon: '🚌', cost: 50, each: true, what: '+1 stagecoach ride each' },
    fresh: { name: 'Fresh horses waiting', icon: '🐎', cost: 100, each: true, what: '+1 double ride each' }
  };
  const recognized = (sec, r) => !!(sec.nc[r] || sec.hot[r] > 0);
  const bribeCost = (kind, n) => BRIBES[kind].cost * (BRIBES[kind].each ? n : 1);
  function bribeWhy(st, sec, act) {
    const who = act.who || [], b = BRIBES[act.kind]; if (!b) return 'pick a bribe';
    if (!who.length || new Set(who).size !== who.length || who.some(r => !(r >= 0 && r < NG) || !onMap(st, sec, r))) return 'pick riders on the map';
    if (who.some(r => sec.moved[r])) return 'only before they ride this round';
    const at = sec.pos[who[0]]; if (who.some(r => sec.pos[r] !== at)) return 'a band pays on one stop';
    const o = ownerOf(st, who[0]); if (!o || who.some(r => ownerOf(st, r) !== o) || o.id !== gActor(st)) return 'only your own riders, on your move';
    if (!STOP[at].town) return 'only in a town (there\'s nobody to pay out here)';
    if (b.wit && !who.some(r => recognized(sec, r))) return 'nobody here is recognized: the witnesses have nothing to tell';
    if ((sec.bribes || []).some(x => x.slot === st.slot && x.at === at && x.kind === act.kind && x.who.some(r => who.includes(r)))) return 'already paid for that here this round';
    const purse = who.reduce((a, r) => a + sec.carry[r], 0), c = bribeCost(act.kind, who.length); if (purse < c) return `it costs ${money(c)} and the band has ${money(purse)}`;
    return null;
  }
  function payBand(sec, who, c) { let owe = c; for (const q of who.slice().sort((x, y) => sec.carry[y] - sec.carry[x])) { const x = Math.min(owe, sec.carry[q]); sec.carry[q] -= x; owe -= x; if (!owe) break; } sec.spent = (sec.spent || 0) + c; }
  function applyBribe(st, sec, act) {
    const who = act.who.slice(), at = sec.pos[who[0]], c = bribeCost(act.kind, who.length); payBand(sec, who, c);
    if (act.kind === 'train') for (const r of who) sec.tk[r].t++;
    if (act.kind === 'stage') for (const r of who) sec.tk[r].s++;
    if (act.kind === 'fresh') for (const r of who) sec.tk[r].f++;
    const x = { slot: st.slot, at, kind: act.kind, who, cost: c }; if (act.kind === 'lie') x.turn = 3 + Math.floor(sdraw(sec) * 3); // the lie: 3 to 5 eighths round from the truth
    sec.bribes = (sec.bribes || []).concat([x]);
    pushG(sec, { kind: 'bribe', bribe: act.kind, who, at, cost: c, slot: st.slot });
  }
  // what the witnesses at a stop say about one departure (null: silenced), after the gang's bribes
  function witnessed(sec, d) {
    let who = d.who.slice(), dir = d.dir, lie = false;
    for (const b of sec.bribes || []) { if (b.at !== d.at || !(b.kind === 'hush' || b.kind === 'lie')) continue;
      if (b.kind === 'hush' && d.slot >= b.slot - WITNESS_ROUNDS && d.slot <= b.slot) who = who.filter(r => !b.who.includes(r));
      if (b.kind === 'lie' && d.slot === b.slot && d.who.some(r => b.who.includes(r))) { dir = (d.dir + b.turn) % 8; lie = true; } }
    return who.length ? { who, dir, lie } : null;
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
      if (act.t === 'give') { const w = giveWhy(st, sec, act); return w ? 'No: ' + w + '.' : null; }
      if (act.t === 'bribe') { const w = bribeWhy(st, sec, act); return w ? 'No: ' + w + '.' : null; }
      const who = act.who || [], legs = act.legs || [];
      if (!who.length || new Set(who).size !== who.length || who.some(r => !(r >= 0 && r < NG))) return 'Pick who rides.';
      if (who.some(r => !onMap(st, sec, r))) return 'That rider is not on the map.';
      if (who.some(r => sec.moved[r])) return 'That rider has already ridden this round.';
      const at = sec.pos[who[0]]; if (who.some(r => sec.pos[r] !== at)) return 'A band rides from one stop.';
      const actor = gActor(st), owner = ownerOf(st, who[0]);
      if (who.some(r => ownerOf(st, r) !== owner) || !owner || owner.id !== actor) return 'Those riders are not yours to move now.';
      if (legs.length < 1 || legs.length > 2) return 'Pick one ride, or two with fresh horses.';
      if (legs.length === 2 && who.some(r => sec.tk[r].f <= 0)) return 'Every rider needs a double ride for two rides.';
      if (legs.length === 2 && !doubleOK(legs[0].tk, legs[1].tk)) return 'A double ride is a walk plus one other ride.';
      if (legs.filter(L => L.rob).length > 1) return 'One job a turn.';
      if (legs.filter(L => L.brk).length > 1 || legs.some(L => L.rob && L.brk)) return 'One job or one jailbreak a turn.';
      let s = Object.assign({}, st, { secret: clone(sec) }); // a dry run on a copy of the secret (the public part is only read)
      if (act.horse) { if (act.horse !== 'steal' && act.horse !== 'buy') return 'Steal or buy.'; const w = horseWhy(s, s.secret, who, act.horse); if (w) return 'No horses: ' + w + '.'; getHorses(s, s.secret, who, act.horse); }
      for (let i = 0; i < legs.length; i++) {
        const L = legs[i], w2 = who.filter(r => onMap(s, s.secret, r));
        if (!w2.length) break;
        const ok = groupLegs(s, s.secret, w2, null, null, null, null, i === 1 ? legs[0].tk : null).find(x => x.to === L.to && x.tk === L.tk && x.mode === (L.mode || L.tk) && (L.via == null || x.via === L.via));
        if (!ok) return 'They can\'t ride there that way.';
        if (L.rob) { const j = jobAt(s, L.to); if (!j || !jobOpen(s, L.to)) return 'There is no job to pull there.'; if (w2.length < j.crew) return `That job needs a crew of ${j.crew}.`; }
        if (L.brk && !canBreak(s, s.secret, L.to)) return 'Nobody of yours is in that jail.';
        s = legGang(s, w2, Object.assign({}, L, { mode: L.mode || L.tk, via: ok.via }), true, 0);
      }
      return null;
    }
    if (act.t === 'cop') { const w = JJ.copWhy(st, pi, act.at, x => jobOpen(st, x)); return w ? 'No officer: ' + w + '.' : null; }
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
    if (!sec.mt) sec.mt = sec.pos.map(() => true);
    for (const r of who) {
      const T = sec.tk[r]; if (L.tk === 's' || L.tk === 't' || L.tk === 'b') T[L.tk]--;
      const e = { tk: L.tk };
      if (L.tk !== 'b' && (sec.hot[r] > 0 || (L.mode === 'h' && sec.nh[r]))) e.dir = dirOf(from, L.to);
      if (sec.hot[r] > 0) { e.hot = true; sec.hot[r]--; }
      sec.pos[r] = L.to;
      if (sec.nc[r] && STOP[L.to].store) { if (sec.carry[r] >= MONEY.clothes) { sec.carry[r] -= MONEY.clothes; sec.spent = (sec.spent || 0) + MONEY.clothes; sec.nc[r] = false; out.clothes = (out.clothes || []).concat(r); } else out.broke = (out.broke || []).concat(r); } // new clothes cost money
      if (!keepsHorse(L.tk)) { if (sec.mt[r]) out.left = (out.left || []).concat(r); sec.mt[r] = false; sec.nh[r] = false; } // left the horse behind
      if (li === 0) sec.rec[r] = e; else sec.rec[r] = Object.assign({}, sec.rec[r], { two: e });
    }
    if (L.rob) {
      const j = jobAt(st, L.to), crew = who.slice().sort((a, b) => sec.carry[a] - sec.carry[b] || a - b).slice(0, j.crew);
      for (const r of crew) sec.hot[r] = st.opts.hot || 0;
      for (const r of who) { sec.nc[r] = true; sec.nh[r] = sec.mt[r]; } // the whole band was seen: everyone needs new clothes and a new horse
      // the die (Andy, Dec 19): only the posse's hidden officers catch anyone. Where they wait the trap springs (used up,
      // in the paper at the end of the round); when it catches, each officer takes one robber, at random, and in a crew of
      // two or more at least one gets away with his share. No officers: a 6 means the marshal drove them off empty-handed.
      const nCops = copsAt(st, L.to), roll = st.lsec ? copRoll(st.lsec, st.slot, L.to) : 1, res = st.lsec ? dieResult(nCops, roll) : 'clean';
      // the luck of the job
      let x = sdraw(sec), luck = LUCK[LUCK.length - 1][0]; for (const [k, p] of LUCK) { if (x < p) { luck = k; break; } x -= p; }
      if (st.opts.luck === false) luck = 'clean';
      let bags = j.bags, jail = []; const ten = x => Math.round(x / 10) * 10;
      if (luck === 'payroll') bags = ten(j.bags * 1.3);
      else if (luck === 'short') bags = ten(j.bags * (0.3 + 0.5 * sdraw(sec)));
      else if (luck === 'empty') bags = 0;
      if (res === 'off') { luck = 'off'; bags = 0; }
      else if (res === 'caught') {
        luck = 'trap'; const pool = crew.slice(), k = trapCatch(nCops, crew.length);
        for (let q = 0; q < k; q++) jail.push(pool.splice(Math.floor(sdraw(sec) * pool.length), 1)[0]);
        bags = ten(bags * (crew.length - jail.length) / crew.length); // the ones who got away keep their share
      }
      const free = crew.filter(r => !jail.includes(r)), got = crew.map(() => 0);
      if (free.length) { const each = Math.floor(bags / 10 / free.length) * 10; let rest = bags - each * free.length; for (const r of free) { sec.carry[r] += each; got[crew.indexOf(r)] += each; } while (rest > 0) { const r = free[Math.floor(sdraw(sec) * free.length)], d = Math.min(10, rest); sec.carry[r] += d; got[crew.indexOf(r)] += d; rest -= d; } } // split evenly, the odd tens at random
      for (const r of jail) jailOne(st, sec, r, L.to);
      sec.robs.push({ stop: L.to, crew: j.crew, bags, full: j.bags, luck, who: crew.slice(), jailed: jail.slice(), cops: nCops, roll: st.lsec ? roll : undefined });
      out.rob = defined({ stop: L.to, crew: crew.slice(), bags, full: j.bags, got, luck, jailed: jail.slice(), kind: j.kind, share: crew.length ? bags / crew.length : 0, cops: nCops, roll: st.lsec ? roll : undefined });
    }
    if (L.brk) {
      const inside = jailedAt(st, L.to).filter(r => !sec.freed.includes(r) && (!sec.mine || sec.mine.includes(r))), band = who.filter(r => onMap(st, sec, r)), p = breakChance(band.length);
      const ok = sdraw(sec) < p, caught = [];
      if (ok) { for (const r of inside) { sec.freed.push(r); sec.nc[r] = true; sec.nh[r] = false; if (sec.mt) sec.mt[r] = false; sec.hot[r] = st.opts.hot || 0; } for (const r of band) { sec.nc[r] = true; sec.nh[r] = mtOf(sec, r); sec.hot[r] = st.opts.hot || 0; } }
      else if (sdraw(sec) < BREAK.caught) { const r = band[Math.floor(sdraw(sec) * band.length)]; caught.push(r); out.brkLost = sec.carry[r]; jailOne(st, sec, r, L.to); } // or they're driven off
      sec.brk.push({ at: L.to, ok, freed: ok ? inside.slice() : [], caught, n: band.length, p });
      out.brk = { at: L.to, ok, freed: ok ? inside.slice() : [], caught, p };
    }
    if (safeOpen(st, sec, L.to)) {
      // the contact at a safehouse (Andy, Dec 20): each rider keeps a pocket and puts the rest in the gang's stash (his
      // stake); once the stash has reached its target, the contact sells fares out of it, biggest stakes first (fareQueue)
      const k = gkOf(st, who[0]), give = {}; let dep = 0;
      for (const r of who) { const x = Math.max(0, sec.carry[r] - MONEY.pocket); if (x) { give[r] = x; dep += x; sec.carry[r] -= x; } }
      const before = fundOf(st, sec, k), open = fundOpen(st, sec, k, dep), paid = []; let d = null, fares = 0;
      if (open) for (const x of fareQueue(st, sec, k, before + dep, give)) if (x.ok && who.includes(x.r)) { if (!d) d = DESTS[Math.floor(sdraw(sec) * DESTS.length)]; sec.dest[x.r] = d; paid.push(x.r); fares += MONEY.fare; }
      if (dep > 0 || paid.length) {
        sec.stash += dep - fares;
        sec.stashLog.push({ slot: st.slot, at: L.to, bags: dep - fares, dep, fares, give, who: who.slice(), dest: d, to: paid });
        out.stash = { bags: dep, before, after: before + dep - fares, dest: d, to: paid, fare: MONEY.fare, fares, target: fundTarget(st, k), open, short: who.filter(r => !sec.dest[r]) };
      }
    }
    const gone = who.filter(r => sec.dest[r] && EXIT_OF[L.to] === sec.dest[r]);
    if (gone.length) { for (const r of gone) sec.away[r] = true; out.away = gone; }
    if (ev) ev.push(out);
    return st;
  }
  // a rider jailed during the gang's turn: off the map at once on the gang's side; public when the round is published
  function jailOne(st, sec, r, at) { if (sec.mt) sec.mt[r] = false; sec.nh[r] = false; sec.jailed[r] = true; sec.pos[r] = at; sec.lost += sec.carry[r]; sec.carry[r] = 0; }
  function apply(st0, pi, act) {
    let st = clone(st0);
    if (pi === 0) {
      const sec = st.secret;
      if (act.t === 'bribe') { applyBribe(st, sec, act); return st; } // doesn't use a ride
      if (act.t === 'give') { const n = act.n | 0; sec.carry[act.from] -= n; sec.carry[act.to] += n; pushG(sec, { kind: 'give', who: [act.from, act.to], from: act.from, to: act.to, n, slot: st.slot }); return st; } // doesn't use a ride
      const who = act.who.slice(), ev = [];
      if (act.horse) getHorses(st, sec, who, act.horse);
      if (act.legs.length === 2) for (const r of who) sec.tk[r].f--;
      for (let i = 0; i < act.legs.length; i++) {
        const L = act.legs[i], w2 = who.filter(r => onMap(st, sec, r)); if (!w2.length) break;
        const ok = groupLegs(st, sec, w2, null, null, null, null, i === 1 ? act.legs[0].tk : null).find(x => x.to === L.to && x.tk === L.tk && x.mode === (L.mode || L.tk));
        legGang(st, w2, Object.assign({}, L, { mode: L.mode || L.tk, via: ok ? ok.via : (L.via || 0) }), false, i, ev);
      }
      for (const r of who) sec.moved[r] = true;
      pushG(sec, defined({ kind: 'order', slot: st.slot, who, legs: ev, double: act.legs.length === 2, horse: act.horse }));
      if (nextRider(st) < 0) { if (st.opts.split) endHalf(st); else endGangPhase(st); }
      return advance(st);
    }
    if (act.t === 'cop') return JJ.placeCop(st, pi, act.at); // hiding an officer doesn't use his ride
    const p = st.pieces[pi], from = p.pos;
    if (act.t === 'stay') pushFx(st, { kind: 'stay', piece: pi, at: from });
    else {
      if (act.tk !== 'w') p.tickets[act.tk]--; // (Andy, Dec 18: spent tickets no longer go to Jesse)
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
    if (!st.secret || !st.spent || (st.secret.mine && !st.secret.mine.includes(0))) return st;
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
      let cand = freeRiders(st, sec).filter(r => (r !== 0 && !(st.opts.rivals && r === RIVALS[1].riders[0])) || st.opts.jesseShown); // never a leader (rival gangs: Bob Younger too, so the gangs are shown alike)
      if (st.opts.rivals) { const turnG = ri % 2, own = cand.filter(r => rivalOf(r) === turnG); if (own.length) cand = own; } // the gangs take turns being seen
      for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(sdraw(sec) * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
      for (const r of cand.slice(0, ri + 1)) { sec.nc[r] = true; sec.nh[r] = mtOf(sec, r); shown.push(sec.pos[r]); shownR.push(r); }
      shown.sort((a, b) => a - b);
    }
    if (!st.tracked) st.tracked = {};
    // a tracked rider's square carries their name (what they rode this round)
    const rides = []; for (let r = 0; r < NG; r++) if (sec.rec[r]) rides.push(st.tracked[r] ? Object.assign({}, sec.rec[r], { who: r }) : sec.rec[r]);
    const key = e => JSON.stringify(e); rides.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    const robs = sec.robs.map(x => defined({ stop: x.stop, crew: x.crew, bags: x.bags, full: x.full, luck: x.luck, jailed: x.jailed.length, cops: x.cops, roll: x.roll }));
    const stole = (sec.stole || []).slice().sort((a, b) => a - b); sec.stole = []; // witnesses: horses stolen near these towns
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
      const at = G0.jail.at; G0.out = null; G0.jail = null; const J = (G0.jails || []).find(q => q.to == null); if (J) J.to = slot; sec.jailed[r] = false; sec.pos[r] = at; sec.nc[r] = true; sec.nh[r] = false; if (sec.mt) sec.mt[r] = false; released.push({ r, at, name: G0.name }); } }
    for (const x of robs) {
      const j = jobAt(st, x.stop); j.robbed = slot; st.sightings.push({ slot, stop: x.stop, why: 'rob', crew: x.crew });
      if (x.cops) springTrap(st, x.stop, x.cops, x.jailed || 0); // the trap sprang: those officers are used up (in the paper)
      const rw = x.luck === 'off' ? {} : st.opts.reward; for (let i = 1; i < st.pieces.length; i++) for (const k of ['h', 's', 't']) st.pieces[i].tickets[k] += rw[k] || 0;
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
    const entry = defined({ slot, rides, shown, robs, stole: stole.length ? stole : undefined, away: awayNew, jailed: jailed.length ? jailed : undefined, brk: brk.length ? brk : undefined, freedN: freed.length || undefined, released: released.length ? released : undefined, track: track.length ? track : undefined, cold: cold.length ? cold : undefined });
    st.log.push(entry); st.plog.push({ g: entry });
    const P = { slot, pos: sec.pos.slice(), away: sec.away.slice(), salt: saltOf(sec, slot) }; sec.path.push(P); st.commits.push(sealPos(P));
    pushFx(st, defined({ kind: 'gang', slot, rides, shown, robs, stole: entry.stole, away: awayNew, jailed: entry.jailed, brk: entry.brk, released: entry.released, track: entry.track, cold: entry.cold }));
    for (let r = 0; r < NG; r++) { sec.moved[r] = false; sec.rec[r] = null; }
    sec.robs = [];
    st.slot++; st.turn = 1; st.posseDone = 0;
  }

  // ======== Rival gangs online: each gang keeps its own secret (Andy, Dec 18: "1 play the posse, 1 gang 1, 1 gang 2") ========
  // opts.split. Each gang's device holds a secret shaped like the whole gang's, with the rival's riders masked off the map
  // (sec.k, sec.mine). The gang turn has two halves (st.half): Jesse's gang rides, then the Youngers. At the end of its
  // half a gang works out its part of the round (rides, sightings, robberies, jail, tracking) and its half of the seal;
  // Jesse's gang hands its part to the Youngers' device (encrypted by the UI, so the posse never sees which squares were
  // whose), and that device publishes the whole round, shuffled, exactly as one shared secret would. Witness reports go
  // the same way. Each device referees only its own riders (catches, being boxed in). At the end both secrets open and
  // the result is worked out on the merged secret. Trade-offs (README): each gang starts in its own half of the map, a
  // caught Younger can't tell where Jesse is, a jailbreak frees only your own gang, and a lawman landing on riders of both
  // gangs makes two catches.
  const sealPart = (P, mine, salt) => seal(mine.map(r => P.pos[r]).join(',') + '|' + mine.map(r => (P.away[r] ? 1 : 0)).join(''), salt);
  const sealSplit = P => sealPart(P, RIVALS[0].riders, P.salt) + '+' + sealPart(P, RIVALS[1].riders, P.salt2);
  const halfOf = (pub, k, i) => { const c = pub.commits[i]; return c ? c.split('+')[k] : null; };
  function fitsHalf(sec, pub) {
    const n = pub.commits.length, k = sec.k, own = P => sealPart(P, sec.mine, P.salt);
    if (pub.hc && pub.hc[k] && sec.path.length === n + 1) return own(sec.path[n]) === pub.hc[k];
    return n > 0 && sec.path.length === n && own(sec.path[n - 1]) === halfOf(pub, k, n - 1);
  }
  // who rides gang k: its player (a person or a bot)
  const halfPlayer = (st, k) => st.players.find(p => p.side === 'j' && p.riders.includes(RIVALS[k].riders[0]));
  // a gang hides itself: its start in its own half of the map (west for Jesse's, east for the Youngers'), so neither
  // needs the other's; Jesse's gang also picks the three safehouses and hands them over (safe, for the Youngers)
  function hideHalf(st0, k, secretSeed, safeIn) {
    const st = clone(st0); if (st.phase !== 'hide' || !st.opts.split) return st; st.hid = st.hid || [false, false]; st.hc = st.hc || [null, null]; if (st.hid[k]) return st;
    const r = rng(((secretSeed >>> 0) ^ 0x9e3779b9) + k * 7919), pick = list => list[Math.floor(r() * list.length)];
    const all = startPool(st).slice().sort((a, b) => STOP[a].x - STOP[b].x || a - b), mid = Math.floor(all.length / 2);
    let pool = k === 0 ? all.slice(0, mid) : all.slice(mid); if (safeIn) pool = pool.filter(x => !safeIn.includes(x)); if (!pool.length) pool = all;
    const a = pick(pool), mine = RIVALS[k].riders.slice();
    let safe = safeIn ? safeIn.slice() : null;
    if (!safe) { const J = new Set(st.jobs.map(j => j.stop)), law = st.plog[0].init;
      const cand = MAP.stops.filter(s => !s.town && !s.hideout && !J.has(s.id) && !EXIT_STOPS.has(s.id) && !law.includes(s.id) && !all.includes(s.id) && (s.y > 30 && s.y < 236));
      safe = []; for (let q = 0; q < 3; q++) { const band = cand.filter(s => s.x >= q * 124 && s.x < (q + 1) * 124 && !safe.some(x => D[x][s.id] < 3)); safe.push(pick(band.length ? band : cand).id); } }
    const pos = new Array(NG).fill(a), away = pos.map((_, i) => !mine.includes(i));
    const sec = { k, mine, masked: pos.map((_, i) => i).filter(i => !mine.includes(i)), seed: (secretSeed >>> 0).toString(36) + '.' + k + '.' + Math.floor(r() * 1e9).toString(36), rs: Math.floor(r() * 1e9), pos, safe,
      nc: pos.map(() => false), nh: pos.map(() => false), mt: pos.map(() => true), hot: pos.map(() => 0), carry: pos.map((_, i) => (mine.includes(i) ? MONEY.start : 0)), dest: pos.map(() => null), away, moved: away.slice(),
      tk: pos.map((_, i) => (mine.includes(i) ? Object.assign({}, i === 0 ? st.opts.jTickets : st.opts.gTickets) : { h: 0, s: 0, t: 0, b: 0, f: 0 })), stash: 0, stashLog: [], rec: pos.map(() => null), robs: [], jailed: pos.map(() => false), freed: [], brk: [], dep: [], lost: 0, path: [], gfx: { seq: 0, ev: [] }, dn: 0, awayN: 0 };
    const P = { slot: 0, pos: pos.slice(), away: away.slice(), salt: saltOf(sec, 0) }; sec.path.push(P);
    st.hid[k] = true; st.hc[k] = sealPart(P, mine, P.salt); st.secret = sec;
    if (st.hid[0] && st.hid[1]) { st.commits.push(st.hc[0] + '+' + st.hc[1]); st.hc = [null, null]; st.phase = 'play'; st.slot = 1; st.turn = 0; st.half = 0; pushFx(st, { kind: 'start' }); }
    return st;
  }
  // a gang's half of the round, from its own secret: the public part (for the merge) and its sealed stops
  function halfPart(st, sec) {
    const slot = st.slot, ri = st.opts.reveal.indexOf(slot), mine = sec.mine, part = { k: sec.k, rides: [], shown: [], shownR: [], robs: [], stole: [], jailed: [], freed: [], released: [], away: 0, untrack: [], cold: [], track: [] };
    if (ri >= 0 && ri % 2 === sec.k) { // the gangs take turns being seen (the offline rule); never a leader
      const cand = freeRiders(st, sec).filter(r => mine.includes(r) && r !== RIVALS[sec.k].riders[0]);
      for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(sdraw(sec) * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
      for (const r of cand.slice(0, ri + 1)) { sec.nc[r] = true; sec.nh[r] = mtOf(sec, r); part.shown.push(sec.pos[r]); part.shownR.push(r); }
    }
    const tracked = st.tracked || {};
    for (const r of mine) if (sec.rec[r]) part.rides.push(tracked[r] ? Object.assign({}, sec.rec[r], { who: r }) : sec.rec[r]);
    part.robs = sec.robs.map(x => defined({ stop: x.stop, crew: x.crew, bags: x.bags, full: x.full, luck: x.luck, jailed: x.jailed.length, cops: x.cops, roll: x.roll, who: x.who.slice() }));
    part.stole = (sec.stole || []).slice(); sec.stole = [];
    part.brk = sec.brk.map(b => ({ at: b.at, ok: b.ok, freed: b.freed.slice(), caught: b.caught.slice() }));
    const trial = slot + (JAIL[st.opts.rounds <= 16 ? 'short' : 'full']);
    for (const r of mine) if (sec.jailed[r] && !st.gang[r].out) part.jailed.push({ r, at: sec.pos[r], name: st.gang[r].name, jesse: r === 0, trial });
    for (const r of sec.freed) { const G0 = st.gang[r]; const at = G0.jail ? G0.jail.at : sec.pos[r]; sec.jailed[r] = false; sec.pos[r] = at; part.freed.push({ r, at }); }
    sec.freed = []; sec.brk = [];
    for (const r of mine) { const G0 = st.gang[r]; if (G0.out === 'jailed' && G0.jail && slot >= G0.jail.trial && !part.jailed.some(x => x.r === r)) { const at = G0.jail.at; sec.jailed[r] = false; sec.pos[r] = at; sec.nc[r] = true; sec.nh[r] = false; if (sec.mt) sec.mt[r] = false; part.released.push({ r, at, name: G0.name }); } }
    let now = 0; for (const r of mine) if (sec.away[r]) now++; part.away = now - (sec.awayN || 0); sec.awayN = now;
    const jailedNow = r => sec.jailed[r] || part.jailed.some(x => x.r === r);
    for (const k0 of Object.keys(tracked)) { const r = +k0, T = tracked[r]; if (!mine.includes(r)) continue;
      if ((st.gang[r].out && st.gang[r].out !== 'jailed') || (st.gang[r].out === 'jailed' && !part.freed.some(x => x.r === r) && !part.released.some(x => x.r === r)) || sec.away[r] || jailedNow(r)) { part.untrack.push(r); continue; }
      if (!sec.nc[r] && !sec.nh[r]) { part.untrack.push(r); part.cold.push(r); continue; }
      if (slot >= T.until) part.untrack.push(r); }
    const until = nextReveal(st, slot);
    for (const x of sec.robs) for (const r of x.who) if (!x.jailed.includes(r) && !st.gang[r].out && !sec.jailed[r]) part.track.push({ r, why: 'rob', since: slot, until, isNew: !tracked[r] || part.untrack.includes(r) });
    if (part.shownR.length) { const c = part.shownR.filter(r => !(tracked[r] && !part.untrack.includes(r)) && !part.track.some(t => t.r === r)); if (c.length) { const r = c[Math.floor(sdraw(sec) * c.length)]; part.track.push({ r, why: 'show', since: slot, until, at: sec.pos[r], isNew: true }); } }
    const P = { slot, pos: sec.pos.slice(), away: sec.away.slice(), salt: saltOf(sec, slot) }; sec.path.push(P); part.seal = sealPart(P, mine, P.salt);
    for (const r of mine) { sec.moved[r] = false; sec.rec[r] = null; }
    sec.robs = []; sec.rivalRobs = []; delete part.shownR; // which rider was seen stays with its gang (the stop is public)
    return part;
  }
  // the end of a gang's half: Jesse's gang leaves its part on its secret for the UI to hand over (sec.outPart); the
  // Youngers merge it (sec.inPart) with their own and publish the round
  function endHalf(st) {
    const sec = st.secret, part = halfPart(st, sec);
    if (sec.k === 0) { sec.outPart = part; st.hc = [part.seal, null]; st.half = 1; return st; }
    const a = sec.inPart; delete sec.inPart; if (!a || a.slot !== st.slot) throw new Error('the other gang\'s half is missing');
    publishRound(st, [a.part, part]); return st;
  }
  // both halves in: the round is published exactly as the shared-secret game does it (endGangPhase)
  function publishRound(st, parts) {
    const slot = st.slot, all = k => parts.flatMap(p => p[k]);
    if (!st.tracked) st.tracked = {};
    const rides = all('rides'), key = e => JSON.stringify(e); rides.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    const shown = all('shown').sort((a, b) => a - b), stole = all('stole').sort((a, b) => a - b), brk = all('brk');
    const jailed = all('jailed').sort((a, b) => a.r - b.r).map(x => { const G0 = st.gang[x.r]; G0.out = 'jailed'; G0.jail = { at: x.at, slot, trial: x.trial }; G0.jails = (G0.jails || []).concat([{ from: slot, to: null }]); return { r: x.r, at: x.at, name: x.name, jesse: x.jesse }; });
    const freed = all('freed'); for (const x of freed) { const G0 = st.gang[x.r]; G0.out = null; G0.jail = null; const J = (G0.jails || []).find(q => q.to == null); if (J) J.to = slot; }
    const released = all('released').sort((a, b) => a.r - b.r); for (const x of released) { const G0 = st.gang[x.r]; G0.out = null; G0.jail = null; const J = (G0.jails || []).find(q => q.to == null); if (J) J.to = slot; }
    const robs = all('robs').map(x => Object.assign({}, x));
    for (const x of robs) { const j = jobAt(st, x.stop); j.robbed = slot; st.sightings.push({ slot, stop: x.stop, why: 'rob', crew: x.crew }); if (x.cops) springTrap(st, x.stop, x.cops, x.jailed || 0); const rw = x.luck === 'off' ? {} : st.opts.reward; for (let i = 1; i < st.pieces.length; i++) for (const k of ['h', 's', 't']) st.pieces[i].tickets[k] += rw[k] || 0; }
    for (const s0 of shown) st.sightings.push({ slot, stop: s0, why: 'show' });
    const awayNew = parts.reduce((a, p) => a + p.away, 0); st.awayN += awayNew;
    for (const r of all('untrack')) delete st.tracked[r];
    const cold = all('cold').sort((a, b) => a - b), track = [];
    for (const t of all('track')) { if (t.isNew) track.push(t.r); st.tracked[t.r] = defined({ since: t.since, until: t.until, why: t.why, at: t.at }); }
    const entry = defined({ slot, rides, shown, robs, stole: stole.length ? stole : undefined, away: awayNew, jailed: jailed.length ? jailed : undefined, brk: brk.length ? brk : undefined, freedN: freed.length || undefined, released: released.length ? released : undefined, track: track.length ? track : undefined, cold: cold.length ? cold : undefined });
    st.log.push(entry); st.plog.push({ g: entry });
    st.commits.push(parts[0].seal + '+' + parts[1].seal); st.hc = [null, null];
    pushFx(st, defined({ kind: 'gang', slot, rides, shown, robs, stole: entry.stole, away: awayNew, jailed: entry.jailed, brk: entry.brk, released: entry.released, track: entry.track, cold: entry.cold }));
    st.slot++; st.turn = 1; st.posseDone = 0; st.half = 0;
  }
  // one gang's referee: catches of its own riders, a safehouse a lawman found, witnesses, its own riders boxed in at the
  // start of its half, the end of its half when nobody of its own is left to ride, and its part of the end
  function refereeHalf(st0, inPlace) {
    const st = inPlace ? st0 : clone(st0), sec = st.secret, k = sec.k; let did = false;
    if (st.phase === 'judge') { st.rev = st.rev || [null, null]; if (st.rev[k]) return null;
      st.rev[k] = clone(sec); if (!st.rev[1 - k]) return st;
      const n0 = st.commits.length, cut = x => Object.assign({}, x, { path: x.path.slice(0, n0) }); // a half that ended but was never published isn't sealed
      const full = mergeHalves(cut(st.rev[0]), cut(st.rev[1])); delete st.rev; st.secret = full; finish(st); return st; }
    for (let i = 1; i < st.pieces.length; i++) {
      const at = st.pieces[i].pos, who = freeRiders(st, sec).filter(r => sec.pos[r] === at);
      if (who.length) { capture(st, who, at, i, 'caught'); did = true; }
      if (safeOpen(st, sec, at)) { if (!st.closedSafe) st.closedSafe = []; const c = { slot: Math.min(st.slot, st.opts.rounds), at, by: i }; st.closedSafe.push(c); st.plog.push({ closed: c }); pushFx(st, Object.assign({ kind: 'closed' }, c)); did = true; }
    }
    if (witnesses(st)) did = true;
    const anyFree = freeRiders(st, sec).length > 0; if (!anyFree !== !!(st.gone && st.gone[k])) { st.gone = (st.gone || [false, false]).slice(); st.gone[k] = !anyFree; did = true; } // nobody of this gang left on the map (back again if one is let out)
    if (st.turn === 0 && st.phase === 'play' && (st.half || 0) === k) {
      for (const r of freeRiders(st, sec)) if (!sec.moved[r] && !riderLegs(st, sec, r).length) { capture(st, [r], sec.pos[r], 0, 'trapped'); did = true; }
      if (nextRider(st) < 0 && (k === 0 || sec.inPart)) { endHalf(st); did = true; }
    }
    if (st.gone && st.gone[0] && st.gone[1] && st.phase === 'play') { st.phase = 'judge'; did = true; }
    return did ? st : null;
  }
  // the two secrets opened at the end, as one (for the result and the reveal)
  function mergeHalves(a, b) {
    const m = clone(a), B = clone(b);
    for (const r of B.mine) for (const f of ['pos', 'nc', 'nh', 'mt', 'hot', 'carry', 'dest', 'away', 'moved', 'tk', 'rec', 'jailed']) if (m[f] && B[f]) m[f][r] = B[f][r];
    m.stash = a.stash + b.stash; m.stashLog = a.stashLog.concat(B.stashLog).sort((x, y) => x.slot - y.slot); m.lost = (a.lost || 0) + (b.lost || 0);
    m.robs = a.robs.concat(B.robs); m.dep = (a.dep || []).concat(B.dep || []);
    m.path = a.path.map((P, i) => { const Q = B.path[i] || P, pos = P.pos.slice(), away = P.away.slice(); for (const r of B.mine) { pos[r] = Q.pos[r]; away[r] = Q.away[r]; } return { slot: P.slot, pos, away, salt: P.salt, salt2: Q.salt }; });
    delete m.mine; delete m.k; delete m.masked; delete m.outPart; delete m.inPart; delete m.outWit; delete m.inWit;
    return m;
  }
  // after a move: skip lawmen who can't move, end the round, let the referee look (only with the secret)
  function advance(st) {
    for (let g = 0; g < 12; g++) {
      if (st.phase === 'over') return st;
      if (st.secret) { referee(st, true); if (st.phase === 'over') return st; }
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
    // a false story bought this round goes to the Gazette once the band has ridden out (public: nobody can tell it's false)
    if (!(sec.mine && st.opts.split)) for (const b of sec.bribes || []) {
      if (b.kind !== 'lie' || b.pub) continue; const d0 = sec.dep.find(d => d.at === b.at && d.slot === b.slot && d.who.some(r => b.who.includes(r))); if (!d0) continue;
      const d = witnessed(sec, d0); b.pub = true; if (!d) continue;
      st.stories = (st.stories || []).concat([{ slot: d0.slot, at: b.at, n: d.who.length, dir: d.dir }]).slice(-30); pushFx(st, { kind: 'story', slot: d0.slot, at: b.at, n: d.who.length, dir: d.dir }); did = true;
    }
    for (let i = 1; i < st.pieces.length; i++) {
      const p = st.pieces[i]; if (p.moved !== st.slot || !STOP[p.pos].town) continue;
      if (st.witness.some(w => w.slot === st.slot && w.piece === i)) continue;
      if (sec.mine && st.opts.split && sec.k === 0 && (sec.witSent || []).includes(st.slot + ':' + i)) continue;
      const seen = new Map(); // (round, direction) -> riders
      for (const d0 of sec.dep) { if (d0.at !== p.pos || d0.slot < st.slot - WITNESS_ROUNDS) continue; const d = witnessed(sec, d0); if (!d) continue; const k = d0.slot + ':' + d.dir; if (!seen.has(k)) seen.set(k, { slot: d0.slot, dir: d.dir, who: new Set() }); for (const r of d.who) seen.get(k).who.add(r); }
      let reports = [...seen.values()].map(x => ({ ago: st.slot - 1 - x.slot, n: x.who.size, dir: x.dir }));
      if (sec.mine && st.opts.split) { // online rival gangs: Jesse's gang hands its part to the Youngers' device, which tells the posse once
        if (sec.k === 0) { sec.witSent = (sec.witSent || []).concat([st.slot + ':' + i]).slice(-40); sec.outWit = (sec.outWit || []).concat([{ slot: st.slot, piece: i, reports }]); did = true; continue; }
        const a = (sec.inWit || []).find(x => x.slot === st.slot && x.piece === i); if (a) for (const x of a.reports) { const y = reports.find(q => q.ago === x.ago && q.dir === x.dir); if (y) y.n += x.n; else reports.push(Object.assign({}, x)); }
      }
      reports.sort((a, b) => a.ago - b.ago || b.n - a.n);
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
    // every catch makes them talk about their leader (Andy, Dec 20): Jesse's riders give up Jesse; in rival gangs the
    // Youngers give up Bob Younger, never Jesse (they ride for Bob)
    const lead = st.opts.rivals ? RIVALS[rivalOf(who[0])].riders[0] : 0, lFree = onMap(st, sec, lead) && !who.includes(lead) && how !== 'end' ? sec.pos[lead] : undefined, jesse = who.includes(0);
    const rec = defined({ slot: Math.min(st.slot, st.opts.rounds), at, who: who.slice(), names: who.map(r => st.gang[r].name), bags, by, how, jesseAt: lead === 0 ? lFree : undefined, bobAt: lead !== 0 ? lFree : undefined, jesse });
    st.captures.push(rec);
    if (how !== 'end') st.plog.push({ cap: defined({ at, n: who.length, jesseAt: rec.jesseAt, bobAt: rec.bobAt, jesse, all: how === 'caught' }) });
    pushFx(st, Object.assign({ kind: 'caught', piece: by }, rec));
  }
  // the referee: only the gang's side can run it. Returns the state when something happened, or null.
  function referee(st0, inPlace) {
    if (!st0.secret || st0.phase === 'over' || st0.phase === 'hide') return null;
    if (st0.opts.split && st0.secret.mine) return refereeHalf(st0, inPlace);
    const st = inPlace ? st0 : clone(st0), sec = st.secret; let did = false;
    for (let i = 1; i < st.pieces.length; i++) {
      const at = st.pieces[i].pos, who = freeRiders(st, sec).filter(r => sec.pos[r] === at);
      if (who.length) { for (const part of st.opts.rivals ? RIVALS.map(G0 => who.filter(r => G0.riders.includes(r))).filter(x => x.length) : [who]) capture(st, part, at, i, 'caught'); did = true; } // rival gangs: one catch a gang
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
    const score = loot + away.length * MONEY.away + (away.includes(0) ? MONEY.away : 0);
    const jesseOut = away.includes(0), others = caught.filter(r => r !== 0).length;
    let tier, winner;
    if (!away.length) { tier = 'sweep'; winner = 'posse'; }
    // rival gangs (Dec 18, fair between the gangs): each gang has a leader (Jesse; Bob Younger), and the law wins by
    // keeping both leaders from getting away; otherwise the richer gang wins
    else if (st.opts.rivals) { if (!away.includes(0) && !away.includes(RIVALS[1].riders[0])) { tier = 'leaders'; winner = 'posse'; } else { tier = 'gangwin'; winner = 'gang'; } }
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
    st.reveal = { path: sec.path.map(p => defined({ slot: p.slot, pos: p.pos.slice(), away: p.away.slice(), salt: p.salt, salt2: p.salt2 })), safe: sec.safe.slice(), stash: sec.stash, stashLog: clone(sec.stashLog), dest: sec.dest.slice(), carry: sec.carry.slice(), pos: sec.pos.slice(), away: sec.away.slice() };
    pushFx(st, { kind: 'over', winner, how: tier });
    return st;
  }
  // the gang's score ranks how well they did (tuned so a careful gang lands in the middle)
  const RANKS = [
    { id: 'legend', min: 4400, title: 'Legends of the border', line: 'Dime novels will be written about this one.' },
    { id: 'famous', min: 3400, title: 'A famous getaway', line: 'Every newspaper in Missouri ran the story.' },
    { id: 'clean', min: 2400, title: 'A clean getaway', line: 'Out with the money and the law left scratching its head.' },
    { id: 'whisker', min: 0, title: 'Out by a whisker', line: 'Some got out. Not much came with them.' }
  ];
  const TIERS = {
    sweep: { title: 'The law\'s clean sweep', line: 'Every one of them caught, Jesse too. The best the law can do.' },
    jesse: { title: 'The law got Jesse', line: 'Jesse James and some of his gang are behind bars.' },
    gang: { title: 'The law broke the gang', line: 'All five of his riders caught, but Jesse slipped away.' },
    leaders: { title: 'The law kept both leaders', line: 'Neither Jesse nor Bob Younger got away: the law wins the race.' },
    gangwin: { title: 'The gang got away', line: '' }
  };
  function resultLine(st) {
    const R = st.result, n = R.away.length, names = R.away.map(r => st.gang[r].short);
    if (R.tier === 'gangwin' && R.rivals) { const t = R.rivals.top, m = R.rivals.money; return t < 0 ? `A dead heat! Both gangs got ${money(m[0])} away. ${names.join(', ')} got away.` : `${RIVALS[t].name} wins the race for the money: ${money(m[t])} to ${money(m[1 - t])}. ${names.join(', ')} got away.`; }
    if (R.tier === 'gangwin') { const k = RANKS.find(x => x.id === R.rank); return `${k.title}! ${names.join(', ')} got away with ${money(R.loot)} (${money(R.stash)} stashed${R.escLoot ? `, ${money(R.escLoot)} carried out` : ''}). Score ${money(R.score)}.`; }
    const caught = R.caught.length;
    return `${TIERS[R.tier].title}: ${caught} of ${NG} caught${n ? `, ${names.join(', ')} got away` : ''}. The gang kept ${money(R.loot)}.`;
  }
  // everyone checks the opened trail against the seals and the travel log
  function verify(st) {
    if (!st.reveal) return { ok: false, why: 'not opened yet' };
    const P = st.reveal.path; if (P.length !== st.commits.length) return { ok: false, why: 'wrong number of seals' };
    for (let i = 0; i < P.length; i++) if ((st.opts.split ? sealSplit(P[i]) : sealPos(P[i])) !== st.commits[i]) return { ok: false, why: 'seal ' + i + ' does not match' };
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
      for (const x of e.robs) if (ride.filter(r => P[i].pos[r] === x.stop || (legOK(P[i - 1].pos[r], x.stop, { tk: 'any' }) && e.rides.some(y => y.two && legOK(x.stop, P[i].pos[r], y.two)))).length < x.crew) return { ok: false, why: 'round ' + e.slot + ': a robbery without its crew' };
    }
    return { ok: true };
  }
  function legOK(a, b, x) {
    const can = { w: ADJ.h[a].includes(b), h: H2[a].has(b), s: ADJ.s[a].includes(b), t: ADJ.t[a].includes(b), r: ADJ.r[a].includes(b) };
    can.b = BACK[a].includes(b);
    const ok = x.tk === 'any' ? (can.w || can.h || can.s || can.t || can.r || can.b) : can[x.tk];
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
    const a = code >> 2, nc = !!(code & 2), out = [], seen = new Set();
    // at stables he may have stolen or bought a fresh horse before riding (the posse's picture keeps both)
    for (const nh of STOP[a].stables ? [!!(code & 1), false] : [!!(code & 1)]) {
      if (e.tk === 'h' && !e.hot && (e.dir != null) !== nh) continue;
      for (const d of jLegsFrom(a, occ, { h: 1, s: 1, t: 1, b: 1 }, nc, e.tk)) {
        if (e.dir != null && dirOf(a, d.to) !== e.dir) continue;
        // at a store he buys new clothes if he has the money (Dec 20: clothes cost dollars), so the posse keeps both
        for (const nc2 of nc && STOP[d.to].store ? [false, true] : [nc]) { const c = enc(d.to, nc2, nh && keepsHorse(e.tk)); if (!seen.has(c)) { seen.add(c); out.push(c); } }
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
        scaleTo(gm, Math.max(0.3, R.n - known)); for (const s of pts) for (const h of [1, 0]) { const c = enc(s, 1, h); gm.set(c, (gm.get(c) || 0) + 0.5); } // on a known horse, or on foot
        // the rest of the band rode in with the crew and was seen too: when the whole crew was jailed, a rider may still
        // stand at the job, recognized (the posse doesn't know the band's size, so it's a possibility, not a known rider)
        for (const x of e.robs) if (x.crew - (x.jailed || 0) <= 0) for (const h of [1, 0]) { const c = enc(x.stop, 1, h); gm.set(c, (gm.get(c) || 0) + 0.25); }
        // robbers on fresh horses may have robbed on their first ride and ridden on
        const twos = e.rides.filter(x => x.two);
        if (twos.length) for (const x of e.robs) for (const y of twos) for (const h of [1, 0]) { const S2 = succOne(enc(x.stop, 1, h), occ, y.two, ok); for (const c of S2) gm.set(c, (gm.get(c) || 0) + 0.5 / S2.length); }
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
            for (const h of [1, 0]) { const c = enc(x.stop, 1, h); jm.set(c, (jm.get(c) || 0) + Math.max(m, 0.05) * 0.25);
            for (const y of twos) { const S2 = succOne(c, occ, y.two, ok); for (const c2 of S2) jm.set(c2, (jm.get(c2) || 0) + 0.025 / S2.length); } }
          }
          // he may have been in a band that broke friends out of a jail: then he is recognized there
          if (e.brk) for (const b of e.brk) if (b.ok) { let m = 0; for (const [k, v] of jm) if ((k >> 2) === b.at) m += v; if (m > 0) for (const h of [1, 0]) { const c = enc(b.at, 1, h); jm.set(c, (jm.get(c) || 0) + m * 0.5); } }
          R.jm = jm.size ? scaleTo(jm, 1) : R.jm;
        }
        if (e.jailed && e.jailed.some(x => x.jesse)) R.jm = null; // Jesse is in a cell: everybody knows where
        if (e.brk) for (const b of e.brk) if (b.freed.includes(0)) R.jm = new Map([[enc(b.at, 1, 0), 1]]);
        if (e.released) for (const x of e.released) if (x.r === 0) R.jm = new Map([[enc(x.at, 1, 0), 1]]);
      } else if (ev.l) {
        R.occ[ev.l - 1] = ev.to;
        const drop = M => { for (const k of [...M.keys()]) if ((k >> 2) === ev.to) M.delete(k); };
        drop(R.gm); scaleTo(R.gm, R.n); if (R.jm) { drop(R.jm); scaleTo(R.jm, 1); }
      } else if (ev.cap) {
        R.n -= ev.cap.n; if (ev.cap.all) for (const k of [...R.gm.keys()]) if ((k >> 2) === ev.cap.at) R.gm.delete(k); scaleTo(R.gm, R.n); // a lawman catches the whole band; a rider boxed in may leave others there
        if (ev.cap.bobAt) { const z = ev.cap.bobAt; for (const c of [enc(z, 0, 0), enc(z, 0, 1), enc(z, 1, 0), enc(z, 1, 1)]) R.gm.set(c, (R.gm.get(c) || 0) + 0.25); scaleTo(R.gm, R.n); } // a caught Younger gave up Bob Younger's stop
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
  function botAction(st, pi) { if (pi === 0) { st = jview(st); /* the gang's bot never sees the posse's hidden officers */ if (st.opts.rivals && st.secret) { const r = nextRider(st); if (r >= 0) return gangBot(maskFor(st, RIVALS[rivalOf(r)].riders)); } return gangBot(st); } /* a rival gang's bot sees only its own riders */ const pub = Object.assign({}, st); delete pub.secret; return lawBot(pub, pi); } // a posse bot only ever sees the public state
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
    const spare = r => Math.max(0, sec.carry[r] - MONEY.pocket), purse = band.reduce((a, r) => a + sec.carry[r], 0);
    // worth a trip to a safehouse: real money to stash, or the fares out for riders with no ticket (Dec 20: fares cost dollars)
    const gk = gkOf(st, r0), bandSpare = band.reduce((a, r) => a + spare(r), 0), fundNow = fundOf(st, sec, gk) + bandSpare;
    const served = fundOpen(st, sec, gk, bandSpare) ? fareQueue(st, sec, gk, fundNow, Object.fromEntries(band.map(r => [r, spare(r)]))).filter(x => x.ok).map(x => x.r) : [];
    // (Dec 20: the getaway fund) a trip home: real money to stash, the fund about to fill, or a fare waiting for a rider
    const carriers = band.filter(r => spare(r) >= 250 || (spare(r) > 0 && (left <= 10 || fundNow >= fundTarget(st, gk))) || (!sec.dest[r] && served.includes(r))), ticketed = band.filter(r => sec.dest[r]);
    const tight = r => left <= D[at][exitStop(r, at)] + 4 + Math.round((pers(r).care - 1) * 3) || ((r === 0 || (st.opts.rivals && r === RIVALS[1].riders[0])) && ((st.opts.rivals ? rivalMoney(st, sec)[rivalOf(r)].stash >= RIVAL_STASH * 100 : sec.stash >= GANG_STASH * 100) || left <= D[at][exitStop(r, at)] + 8));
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
        const v = j.bags / 100, sc = (v / j.crew) * 3 * k + v * 0.25 + (JOBK[j.kind].small ? (purse < 600 ? 9 : 4) : 0) - d * 2.2 - sd * (0.6 + late) - (ld <= 1 ? 6 : ld === 2 ? 2 : 0) * pers(band[0]).care + R() * 1.2;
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
    // sharing gold (Andy, Dec 18): riders heading out give their bags to whoever stays behind (a robbery puts the
    // carrier at risk); riders who stay give theirs to the ones leaving by an exit with a ticket (it goes out with them)
    // (one hand-over a band a round, so two rules never pass the bags back and forth)
    // (Dec 20) bribes: a recognized band in a town with the posse close pays the witnesses (a false story when it's flush)
    // (Dec 21) the one gang pays only with a lawman a trail away, and less often: it spent about $250 a game hushing
    // witnesses with the posse 2 trails off, money its getaway fund needed (rival gangs keep the Dec 20 habit it was tuned with)
    if (STOP[at].town && band.some(r => recognized(sec, r)) && lawD(at) <= (st.opts.rivals ? 2 : 1) && !(sec.bribes || []).some(x => x.slot >= st.slot - 2 && x.who.some(r => band.includes(r))) && R() < (st.opts.rivals ? 0.6 : 0.3)) {
      const kind = purse >= 500 && R() < 0.5 ? 'lie' : 'hush';
      if (purse >= bribeCost(kind, band.length) + 150 && !bribeWhy(st, sec, { t: 'bribe', who: band, kind })) return { t: 'bribe', who: band.slice(), kind };
    }
    // a band with a fare, the exit far and few rounds left buys train rides at a rail town
    if (STOP[at].town && STOP[at].rail && left <= 8 && ticketed.length === band.length && band.every(r => sec.tk[r].t === 0) && purse >= bribeCost('train', band.length) + 50 && !bribeWhy(st, sec, { t: 'bribe', who: band, kind: 'train' })) return { t: 'bribe', who: band.slice(), kind: 'train' };
    const gave = sec.gfx.ev.some(e => e.kind === 'give' && e.slot === st.slot && band.includes(e.from));
    // with every safehouse closed, bags only count if a rider with an escape ticket carries them out: hand them over
    // (Dec 20, biggest stakes get fares first) on the way home, the band's money goes to its leader so he's served first
    const lead = st.opts.rivals ? RIVALS[gk].riders[0] : 0;
    if (!gave && role === 'safe' && band.includes(lead) && !sec.dest[lead]) { const g = band.filter(r => r !== lead && sec.carry[r] > MONEY.pocket).sort((a, b) => sec.carry[b] - sec.carry[a])[0]; if (g != null && sec.carry[g] - MONEY.pocket >= 50) return { t: 'give', from: g, to: lead, n: sec.carry[g] - MONEY.pocket }; }
    if (gave) { /* already shared this round */ } else if (!openSafes(st, sec).length && ticketed.length) { const g = band.find(r => !sec.dest[r] && sec.carry[r] > 0); if (g != null) return { t: 'give', from: g, to: ticketed[0], n: sec.carry[g] }; }
    // a rider who carries a lot hands half to a friend before a job (a crew that's caught loses what it carries)
    else if (role === 'job' && band.length > 1 && band.some(r => sec.carry[r] >= 400) && band.some(r => sec.carry[r] < 100)) { const rich = band.slice().sort((a, b) => sec.carry[b] - sec.carry[a])[0], poor = band.slice().sort((a, b) => sec.carry[a] - sec.carry[b])[0]; if (sec.carry[rich] >= 400 && sec.carry[poor] < 100) return { t: 'give', from: rich, to: poor, n: Math.floor(sec.carry[rich] / 20) * 10 }; }
    if (!gave && movers.length < band.length) {
      const stay = band.filter(r => !movers.includes(r));
      if (role === 'exit') { const g = stay.find(r => sec.carry[r] > MONEY.pocket); if (g != null) return { t: 'give', from: g, to: movers[0], n: sec.carry[g] - MONEY.pocket }; }
      else if (role === 'job') { const g = movers.find(r => sec.carry[r] > 300); if (g != null) return { t: 'give', from: g, to: stay[0], n: sec.carry[g] - 100 }; }
    }
    // a horse: the band steals (free, but witnesses report it) or buys (a bag each, quietly) when someone is on foot
    // or rides a horse the posse knows, at stables
    let horse = null;
    if (!horseWhy(st, sec, movers, 'steal')) { horse = !horseWhy(st, sec, movers, 'buy') && movers.filter(r => needsHorse(sec, r)).every(r => sec.carry[r] >= MONEY.horse + 200) ? 'buy' : 'steal'; }
    const mts = movers.map(r => (horse ? true : mtOf(sec, r))), nhs = movers.map(r => (horse ? false : !!sec.nh[r]));
    const legs = groupLegs(st, sec, movers, null, null, null, mts);
    if (!legs.length) return { t: 'ride', who: [movers[0]], legs: [riderLegs(st, sec, movers[0])[0]] };
    const care = movers.reduce((a, r) => a + pers(r).care, 0) / movers.length;
    const nc = movers.some(r => sec.nc[r]), nh = nhs.some(Boolean);
    // how far the posse could reach in two moves (a softer danger)
    const reach2 = new Map(); for (const [b0] of reach) for (const c of [...H2[b0].keys(), ...ADJ.s[b0], ...ADJ.t[b0]]) reach2.set(c, (reach2.get(c) || 0) + 1);
    const score = (L, robbed) => {
      const b = L.to; let s = 0;
      const dg = reach.get(b) || 0, goalNow = robbed ? nearSafe(b) : goal;
      s -= (D[b][goalNow] || 0) * 10;
      s -= dg * 75 * care + Math.min(reach2.get(b) || 0, 6) * 1.2 * care;
      s += Math.min(lawD(b), 4) * 3 * care;
      if (L.tk === 'b') s -= 7 * (sec.tk[movers[0]].b <= 1 ? 1.5 : 1); else if (L.tk === 's' || L.tk === 't') s -= 1.6;
      if (nc && STOP[b].store && movers.every(r => !sec.nc[r] || sec.carry[r] >= MONEY.clothes)) s += 5; if (nh && STOP[b].stables) s += 3;
      if (!keepsHorse(L.tk) && mts.some(Boolean)) s -= 3; else if (!keepsHorse(L.tk) && STOP[b].stables) s += 1.5; // leaving the horse
      if (!robbed && role === 'exit' && b === goal) s += 300;
      if (!robbed && role === 'safe' && b === goal) s += 200;
      if (!robbed && role === 'brk' && b === goal) s += 120;
      return s + R() * 1.5;
    };
    const canRob = L => role === 'job' && L.to === job.stop && jobOpen(st, job.stop) && movers.length >= job.crew;
    // (Dec 19) only officers catch, and never the whole of a crew of two; a plain 6 drives them off with nothing
    const openJ = st.jobs.filter(j => !j.robbed).length || 1, guessN = Math.min(1, copsWaiting(st) * 2 / openJ);
    const robVal = job ? 60 + job.bags / 100 * 6 - guessN * 2 / 6 * GANG_AMBUSH_W * care * (job.crew > 1 ? 0.5 : 1) : 0;
    let best = null; const take = (sc, legs2) => { if (!best || sc > best.sc) best = { sc, legs: legs2 }; };
    const canBrk = L => role === 'brk' && L.to === goal && canBreak(st, sec, L.to);
    for (const L of legs) { take(score(L, false), [L]); if (canRob(L)) take(score(L, true) + robVal, [Object.assign({}, L, { rob: true })]); if (canBrk(L)) take(score(L, false) + 60, [Object.assign({}, L, { brk: true })]); }
    // fresh horses: when the best ride is in reach, to rob and ride on, or to make the border in time
    const robInReach = job && legs.some(canRob);
    if (movers.every(r => sec.tk[r].f > 0) && ((reach.get(best.legs[best.legs.length - 1].to) || 0) > 0 || robInReach || (role === 'exit' && D[at][goal] === 2))) {
      let b2 = null; const firsts = legs.slice(0, 40);
      for (const L1 of firsts) {
        const rob1 = canRob(L1);
        const Ts = movers.map(r => Object.assign({}, sec.tk[r], { [L1.tk]: sec.tk[r][L1.tk] - (L1.tk === 's' || L1.tk === 't' || L1.tk === 'b' ? 1 : 0) }));
        const ncs2 = movers.map(r => rob1 || (sec.nc[r] && !(STOP[L1.to].store && sec.carry[r] >= MONEY.clothes))), mts2 = mts.map(m => m && keepsHorse(L1.tk));
        for (const L2 of groupLegs(st, sec, movers, L1.to, Ts, ncs2, mts2, L1.tk)) {
          if (L2.tk === 'b' && Ts.some(T => T.b <= 0)) continue;
          const sc0 = score(L2, false) - 4; if (!b2 || sc0 > b2.sc) b2 = { sc: sc0, legs: [L1, L2] };
          if (rob1) { const sc1 = score(L2, true) + robVal - 4; if (sc1 > b2.sc) b2 = { sc: sc1, legs: [Object.assign({}, L1, { rob: true }), L2] }; }
        }
      }
      if (b2 && b2.sc - 18 > best.sc) best = b2;
    }
    const out = { t: 'ride', who: movers.slice(), legs: best.legs.map(L => defined({ to: L.to, tk: L.tk, mode: L.mode, via: L.via, rob: !!L.rob, brk: L.brk ? true : undefined })) };
    if (horse && best.legs[0].tk === 'h') out.horse = horse; // only worth it for a horse ride now
    else if (best.legs.some(L => L.tk === 'h')) out.horse = horse;
    return out;
  }
  let GANG_AMBUSH_W = 120, RIVAL_STASH = 8, GANG_STASH = 2; // Dec 19: richer small jobs fill the stash sooner, so a leader waits for more before heading out (tests/gang-sim.js, gang-rivals.js). Dec 21: the one gang's Jesse waits for $200 (was $700): since Dec 20 he only has a fare once the getaway fund is full, so waiting on top of it kept him on the map (gang 38% -> 42%)
  const tuneBots = o => { if (o.gambush != null) GANG_AMBUSH_W = o.gambush; if (o.rivalStash != null) RIVAL_STASH = o.rivalStash; if (o.gangStash != null) GANG_STASH = o.gangStash; };
  // a posse bot: hunts the gang's riders where they could be, and Jesse when a catch has shown where he was
  const persOf = (st, pi) => { const p = st.players.find(q => q.pieces.includes(pi)); return JJ.PERSONAS[p && p.persona] || JJ.PERSONAS.tracker; };
  function lawBot(st, pi) {
    const legs = JJ.lawLegs(st, pi); if (!legs.length) return { t: 'stay' };
    const P = possible(st), pers = persOf(st, pi), me = st.pieces[pi], R = rng(((st.botSeed | 0) ^ (pi * 7919) ^ st.slot * 104729) >>> 0);
    // a hidden officer at the open job the gang is likeliest to come for (one a round, 3 a game)
    if (!JJ.copWhy(st, pi, null) && st.slot >= 2 && me.tickets[st.opts.copCost || 's'] >= 2) {
      let best = null, bw = 0.35;
      for (const j of st.jobs) { if (!jobOpen(st, j.stop) || copsAt(st, j.stop) >= COPS.per) continue; let w = 0; for (const [x, m] of P.gang) { const d = D[x][j.stop]; if (d <= 2) w += m * (d === 0 ? 1 : d === 1 ? 0.7 : 0.3); } w *= (j.bags / 400) / (1 + copsAt(st, j.stop)); if (w > bw) { bw = w; best = j.stop; } }
      if (best != null) return { t: 'cop', at: best };
    }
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
    for (const x of e.robs) bits.push(`${JOBK[jobKind(x.stop)] ? JOBK[jobKind(x.stop)].name.toLowerCase() : 'job'} at ${STOP[x.stop].name} robbed by ${x.crew} (${money(x.bags)})`);
    if (e.shown.length) bits.push(`seen at ${e.shown.map(s => STOP[s].name).join(', ')}`);
    if (e.away) bits.push(`${e.away} slipped off the map`);
    return bits.join('; ');
  }
  let JOBKIND = null; const jobKind = s => (JOBKIND && JOBKIND[s]) || null;
  function noteJobs(st) { JOBKIND = {}; for (const j of st.jobs) JOBKIND[j.stop] = j.kind; }
  // does this saved secret belong to this public state? (its last sealed round matches the room's)
  const fits = (sec, pub) => { if (sec && sec.mine && pub.opts && pub.opts.split) return fitsHalf(sec, pub); const n = pub.commits.length; return !!(sec && sec.path && sec.path.length === n && sealPos(sec.path[n - 1]) === pub.commits[n - 1]); };
  const JG = { fundPer, BRIBES, bribeWhy, bribeCost, recognized, fundTarget, fundOf, fundOpen, stakeOf, fareQueue, gangRiders, MONEY, JOBS, money, hideHalf, endHalf, halfPart, publishRound, refereeHalf, mergeHalves, sealPart, sealSplit, fitsHalf, halfPlayer, tuneBots, horseWhy, getHorses, needsHorse, giveWhy, mtOf, RIVALS, rivalOf, rivalMoney, maskFor, closedAt, safeOpen, openSafes, fits, sealPos, GANG, NG, EXITS, DESTS, EXIT_OF, JOBK, GPERS, TUNED, RANKS, TIERS, JESSE_SHOWN, defaults, isGang, newGame, hide, strip, fog: strip, check, apply, referee, verify, settle,
    riderLegs, groupLegs, freeRiders, onMap, jailedAt, canBreak, breakChance, LUCK, LUCK_TEXT, ownerOf, nextRider, gActor, whoseTurn, jobAt, jobOpen, isReveal, reckon, possible, botAction, gangBot, lawBot, startPool, roundsLeft, describeRide, describeRound, noteJobs, enc };
  if (node) module.exports = JG; else root.JJG = JG;
})(typeof window !== 'undefined' ? window : globalThis);
