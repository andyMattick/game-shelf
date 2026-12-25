/* CryoNation: the rules. Pure, seeded and DOM-free: a state is plain JSON, an action is plain JSON.
 *   CG.newGame(seed, opts)  CG.apply(st, seat, action) -> new state  CG.applyInPlace(st, seat, action)
 *   CG.choices(st)  CG.botAction(st, seat) (bots.js)  CG.standings(st)  CG.finalScore(st, seat)
 * The engine runs every automatic phase itself and stops at the next decision: st.step = { k, who, ... }.
 * st.ev collects what happened since the last decision, for the screen to play back (payouts, dice, strikes). */
(function (G) {
  'use strict';
  const X = G.CG_DATA, B = X.buildings, TR = X.TR, N = X.game.grid;
  const CG = G.CG = {};
  const clone = x => JSON.parse(JSON.stringify(x));
  const RES3 = ['o2', 'food', 'energy'];
  const SEATS = ['s0', 's1', 's2', 's3'];
  CG.SEATS = SEATS; CG.clone = clone;

  // ---------- randomness (mulberry32; its state lives in st.rng) ----------
  function rand(st) { let t = (st.rng = (st.rng + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const d6 = st => 1 + Math.floor(rand(st) * 6);
  const pick = (st, a) => a[Math.floor(rand(st) * a.length)];
  function wpick(st, w) { const ks = Object.keys(w); let t = ks.reduce((a, k) => a + w[k], 0) * rand(st); for (const k of ks) { t -= w[k]; if (t < 0) return k; } return ks[ks.length - 1]; }
  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  CG.rand = rand;

  // ---------- geometry ----------
  const idx = (x, y) => y * N + x;
  const zoneOf = (x, y) => (y >= 3 ? 2 : 0) + (x >= 3 ? 1 : 0);
  CG.zoneOf = zoneOf;
  CG.ZNAME = ['north-west', 'north-east', 'south-west', 'south-east'];
  const ZADJ = [[1, 2], [0, 3], [0, 3], [1, 2]];
  CG.ZADJ = ZADJ;
  function cellsOf(b) { const out = []; for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) out.push([x, y]); return out; }
  CG.cellsOf = cellsOf;
  function bZone(b) { const n = [0, 0, 0, 0]; for (const [x, y] of cellsOf(b)) n[zoneOf(x, y)]++; let best = zoneOf(b.x, b.y); for (let z = 0; z < 4; z++) if (n[z] > n[best]) best = z; return best; }
  CG.bZone = bZone;
  function bZones(b) { const s = {}; for (const [x, y] of cellsOf(b)) s[zoneOf(x, y)] = 1; return Object.keys(s).map(Number); }
  function adjacent(a, b) { for (const [x, y] of cellsOf(a)) for (const [u, v] of cellsOf(b)) if (Math.abs(x - u) + Math.abs(y - v) === 1) return true; return false; }
  CG.adjacent = adjacent;
  const dims = (bid, rot) => { const s = B[bid].size; return rot ? [s[1], s[0]] : [s[0], s[1]]; };
  CG.dims = dims;

  // ---------- small readers ----------
  const P = (st, s) => st.P[s];
  const fname = (st, s) => st.P[s].name;
  CG.fname = fname;
  const blds = (st, s) => { const l = [], M = st.B; for (const i in M) if (M[i].owner === s) l.push(M[i]); return l; }; // (asked for many times a turn, so plain loops)
  CG.blds = blds;
  const has = (st, s, bid) => blds(st, s).some(b => b.id === bid);
  CG.has = has;
  const awake = (st, s) => { const l = [], M = st.col; for (const i in M) { const c = M[i]; if (c.owner === s && c.state === 'awake') l.push(c); } return l; };
  CG.awake = awake;
  CG.living = st => Object.values(st.col).filter(c => c.state === 'awake');
  const total = (st, s) => TR.reduce((a, k) => a + st.P[s].tr[k], 0);
  CG.total = total;
  const lawIs = (st, id) => !!(st.law && st.law.id === id);
  CG.lawIs = lawIs;
  const perk = (st, s, id) => st.P[s].perks.indexOf(id) >= 0;
  CG.perk = perk;
  const zoneAt = m => X.zones.find(z => m >= z.min && m <= z.max).id;
  CG.zoneAt = zoneAt;
  const aiZone = (st, s) => st.reckoned ? 'neutral' : zoneAt(st.P[s].meter);
  CG.aiZone = aiZone;
  const band = st => X.doubt.bands.find(b => st.doubt >= b.min && st.doubt <= b.max);
  CG.band = band;
  const isDark = (st, b) => b.dark >= st.round;
  CG.isDark = isDark;
  function gridAeth(st, s) { return st.zA[s].reduce((a, b) => a + b, 0); }
  CG.gridAeth = gridAeth;
  const dirtiest = (st, s) => { const z = st.zA[s]; let b = 0; for (let i = 1; i < 4; i++) if (z[i] > z[b]) b = i; return b; };
  CG.dirtiest = dirtiest;

  function log(st, text, o) { st.log.push(Object.assign({ r: st.round, text }, o || {})); if (st.log.length > 400) st.log.shift(); }
  function ev(st, e) { for (const k in e) if (e[k] === undefined) delete e[k]; st.ev.push(e); } // no undefined fields: a save drops them anyway, and a port wants plain data
  // where a leader's standing comes from: free (everybody starts with it), people (your first crew), trips, build, run,
  // zeal, finds, other. The parts of a track always add up to it
  function trBy(st, s, k, g, n) { const p = st.P[s], b = p.trBy = p.trBy || {}, x = b[k] = b[k] || {}; x[g] = (x[g] || 0) + n; }
  // standing (Czars, votes and tie-breaks only; never points). o: extra fields for the event (iid, mid)
  function track(st, s, k, n, why, o) {
    if (!n || st.over) return;
    st.P[s].tr[k] += n; trBy(st, s, k, (GRP.find(x => x[0].test(why)) || [0, 'other'])[1], n); ev(st, Object.assign({ t: 'track', s, k, n, why }, typeof o === 'string' ? { iid: o } : o || {}));
  }
  // every change to a leader's own stash (and blueprints) goes through here, with the reason, for the screen
  function stash(st, s, k, n, why) {
    if (!n) return;
    const p = st.P[s];
    if (k === 'bps') p.bps += n; else p.stash[k] = (p.stash[k] || 0) + n;
    ev(st, { t: 'stash', s, k, n, why });
  }
  CG.stashAdd = stash;
  // every change to the shared pot goes through here, with the reason. st.led holds this round's lines per thing:
  // what the pot had when the round began plus its lines is always what it has now (never below 0: g 'short' says how
  // much was missing)
  function potMove(st, k, n, why, g, s) {
    if (!n) return 0;
    const was = st.pot[k] || 0, to = Math.max(0, was + n), did = to - was; st.pot[k] = to;
    const L = st.led = st.led || { r: st.round, at: {}, l: [] }; L.l.push({ k, n: did, want: n, why, g, s: s || null });
    return did;
  }
  CG.potMove = potMove;
  const GRP = [[/^sent to /, 'trips'], [/^built /, 'build'], [/runs most buildings$/, 'run'], [/^zealots /, 'zeal'], [/find$/, 'finds']];
  // a leader's people use n of k (taken from the pot at the round's end): eat, wake, power, lines
  function uses(st, s, k, n, g) { const p = st.P[s]; p.use[k] += n; const u = p.useBy = p.useBy || {}, x = u[k] = u[k] || {}; x[g] = (x[g] || 0) + n; }
  function meter(st, s, n, why) {
    if (!n || st.reckoned) return;
    const p = st.P[s], was = p.meter; p.meter = Math.max(-5, Math.min(5, p.meter + n));
    if (p.meter !== was) ev(st, { t: 'meter', s, n: p.meter - was, why, to: p.meter });
    if (zoneAt(p.meter) === 'devoted' && !p.freeBp) { p.freeBp = 1; stash(st, s, 'bps', 1, 'the AI gives its Devoted a free blueprint'); log(st, `The AI gives ${p.name} a free blueprint.`, { s }); }
  }
  // the seesaw: − toward HALCYON's end (0), + toward On our own (12). Locked from the round's lock (just before
  // the draw) until the next round starts: Andy, "at that points, its locked in, cubes drawn, choices made".
  // o.card: a card's push, always reported (n 0 when the bar is already at that end)
  function doubt(st, n, s, why, o) {
    if (!n || st.over || (st.lock && st.lock === st.round)) return;
    const was = st.doubt; st.doubt = Math.max(0, Math.min(X.doubt.max, st.doubt + n));
    if (st.doubt !== was || (o && o.card)) { ev(st, Object.assign({ t: 'doubt', n: st.doubt - was, why, s, to: st.doubt }, o || {})); if (s && n > 0) st.P[s].doubtBy += st.doubt - was; }
  }
  // a leader in a seat helps themselves: every voter notices, and stands X.greed.step farther from them at the next
  // election. It is forgotten after that election
  function greed(st, s, why) { const p = st.P[s]; p.greed = (p.greed || 0) + 1; (p.greedWhy = p.greedWhy || []).push(why); ev(st, { t: 'greed', s, n: 1, why }); }
  // regard: one leader's grudge (−) or favour (+) toward another. It breaks ties when the President fills a seat and
  // when the ruling faction picks its President; it fades by half at every election.
  function relOf(st, a, b) { return (st.rel && st.rel[a] && st.rel[a][b]) || 0; }
  function rel(st, a, b, n, why) {
    if (!n || a === b || !a || !b || st.over) return;
    if (!st.rel) st.rel = {};
    const r = st.rel[a] = st.rel[a] || {}; r[b] = (r[b] || 0) + n;
    const w = st.relWhy = st.relWhy || {}, l = (w[a] = w[a] || {})[b] = (w[a][b] || []); l.push({ n, why, r: st.round }); if (l.length > 6) l.shift(); // for the screen: why they like or dislike each other
    ev(st, { t: 'rel', from: a, to: b, n, why });
  }
  // what everyone else thinks of s, summed (−/+), and kept within the regard bounds
  function backing(st, s) { let n = 0; for (const o of SEATS) if (o !== s) n += relOf(st, o, s); return Math.max(X.rel.min, Math.min(X.rel.max, n)); }
  CG.relOf = relOf; CG.rel = rel; CG.backing = backing;
  CG.track = track; CG.meter = meter; CG.doubtMove = doubt;

  // ---------- beliefs ----------
  // c.bel holds four strengths; c.loyal is the side they add up to, kept in step by setBel. A person whose beliefs are
  // missing (an older save) or don't add up to their side gets a set that does, always the same one for that person.
  const BL = X.beliefs, OPP = {}; for (const [a, b] of BL.axes) { OPP[a] = b; OPP[b] = a; }
  function hash(t) { let h = 2166136261; for (const x of t) h = Math.imul(h ^ x.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return (h ^ h >>> 15) >>> 0; }
  // the middle of the shape: its area's centroid, a third of the difference along each axis
  const centroid = b => BL.axes.map(([p, q]) => (b[p] - b[q]) / 3);
  // where beliefs put someone, in steps on the two axes, and how many steps apart two places are
  const spot = b => BL.axes.map(([p, q]) => b[p] - b[q]);
  const steps = (a, b) => { const x = spot(a), y = spot(b); return Math.hypot(x[0] - y[0], x[1] - y[1]); };
  // the arm nearest the middle, then the arm on the other axis. On the line between two arms they stay as they were
  function sidesOf(b, was) {
    const arms = BL.axes.map(([p, q]) => ({ k: b[p] === b[q] ? null : b[p] > b[q] ? p : q, n: Math.abs(b[p] - b[q]) }));
    const i = arms[0].n !== arms[1].n ? (arms[0].n > arms[1].n ? 0 : 1) : BL.axes[0].indexOf(was) >= 0 ? 0 : 1;
    return { first: arms[i].k || was, second: arms[1 - i].k };
  }
  function makeBel(st, c) {
    const h = i => hash(st.seed + '|' + c.id + '|' + c.name + '|' + i), k = c.loyal, ax = BL.axes.find(a => a.indexOf(k) >= 0), ot = BL.axes.find(a => a !== ax), b = {};
    let r = h(1) % Object.values(BL.home).reduce((a, n) => a + n, 0); for (const n of Object.keys(BL.home)) { if (r < BL.home[n]) { b[k] = +n; break; } r -= BL.home[n]; }
    const near = h(2) % 2; b[ot[near]] = b[k] >= BL.hard && h(5) % BL.both === 0 ? BL.hard : 2 + h(3) % 2; b[ot[1 - near]] = 1; b[OPP[k]] = b[k] >= BL.hard ? 0 : h(4) % 2; if (b[ot[near]] >= BL.hard) { b[ot[1 - near]] = 0; b[k] = Math.max(b[k], BL.hard + 1); }
    if (b[k] - b[OPP[k]] <= b[ot[near]] - 1) b[OPP[k]] = 0;
    return b;
  }
  const bel = (st, c) => c.bel && sidesOf(c.bel, c.loyal).first === c.loyal ? c.bel : makeBel(st, c);
  // a belief at 5 or more is set: it never falls, and nothing can pull that person toward its opposite again. A person
  // can be set in no direction, in one, or in two next to each other. One is enough to be a zealot
  const set = (st, c) => { const b = bel(st, c); return TR.filter(k => b[k] >= BL.hard); };
  const hard = (st, c) => set(st, c).length > 0;
  const votes = (st, c) => { const s = sidesOf(bel(st, c), c.loyal); return { first: c.loyal, second: s.second }; };
  const friends = (a, b) => (a.pals || {})[b.id] >= BL.friendAt;
  // what a pull would do, without doing it: null when nothing would move
  function pulled(st, c, k, n) {
const a = bel(st, c), b = Object.assign({}, a); if (a[OPP[k]] >= BL.hard) return null; // no change of heart
    b[k] = Math.min(BL.max, b[k] + n); b[OPP[k]] = b[k] >= BL.hard ? 0 : Math.max(0, b[OPP[k]] - 1);
    return b[k] === a[k] && b[OPP[k]] === a[OPP[k]] ? null : { bel: b, to: sidesOf(b, c.loyal).first, set: a[k] < BL.hard && b[k] >= BL.hard ? k : null };
  }
  // pull a person n toward a side: that belief grows, and what is left goes against the one opposite. Their side may change
  function pull(st, c, k, n, why, o) {
    const w = pulled(st, c, k, n), from = c.loyal, was = bel(st, c); if (!w) return;
    c.bel = w.bel; c.loyal = w.to; c.hist = (c.hist || []).concat([{ r: st.round, k, n, why, from, to: c.loyal, set: w.set }]).slice(-4); if (c.guess === from) c.guess = c.loyal;
    ev(st, Object.assign({ t: 'belief', s: c.owner, cid: c.id, k, n, why, from, to: c.loyal, was, set: w.set }, o || {}));
  }
  // whom a person is moved by after a good trip: friends first, then the side most of the others are on, then the
  // strongest believer. Someone set in a direction does not hear its opposite at all
  function company(st, c, cr) {
    const ot = cr.filter(x => x.id !== c.id); if (!ot.length) return null;
    const w = {}; for (const x of ot) { const fr = friends(c, x); if (bel(st, c)[OPP[x.loyal]] >= BL.hard) continue; const y = w[x.loyal] = w[x.loyal] || { k: x.loyal, fr: 0, n: 0, top: null }; y.n++; if (fr) y.fr = 1; if (!y.top || (fr && !friends(c, y.top)) || (fr === friends(c, y.top) && bel(st, x)[x.loyal] > bel(st, y.top)[y.top.loyal])) y.top = x; }
    const l = Object.values(w).sort((a, b) => b.fr - a.fr || b.n - a.n || bel(st, b.top)[b.k] - bel(st, a.top)[a.k] || TR.indexOf(a.k) - TR.indexOf(b.k));
    if (!l.length) return null;
    const t = l[0]; return { k: t.k, n: t.fr ? BL.friendPull : BL.pull, by: t.top.id, fr: t.fr };
  }
  // how a crew gets along: the average distance between everyone who goes, pair by pair (friends count half). Close
  // crews roll better, crews far apart argue. viewer: rivals' people nobody has read are left out.
  // Returns { n: the change to the roll, d: the average, far: the two furthest apart }
  // Two on the trip set in opposite directions won't work together: the crew gets the worst roll change, friends or not.
  // And where they go matters to them: each one set for the place's side adds 1, each set against it takes 1 off
  function mood(st, cr, viewer, m) {
    const cs = cr.map(id => st.col[id]).filter(c => c && (!viewer || CG.knows(st, c, viewer))); let sum = 0, k = 0, far = null, fd = -1;
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { const d = steps(bel(st, cs[i]), bel(st, cs[j])) * (friends(cs[i], cs[j]) ? .5 : 1); sum += d; k++; if (d > fd) { fd = d; far = [cs[i].id, cs[j].id]; } }
    const d = k ? sum / k : 0; let n = 0, clash = null, zeal = 0; if (k) for (const [upTo, v] of BL.crew) { n = v; if (d < upTo) break; }
    for (const a of cs) for (const t of set(st, a)) { const b = cs.find(x => bel(st, x)[OPP[t]] >= BL.hard); if (b && !clash) clash = [a.id, b.id]; }
    if (clash) n = BL.crew[BL.crew.length - 1][1];
    const f = m && m.job && X.jobs[m.job].fac; if (f) for (const c of cs) { const b = bel(st, c); zeal += b[f] >= BL.hard ? 1 : b[OPP[f]] >= BL.hard ? -1 : 0; }
    return { n: n + zeal, crew: n, zeal, fac: f || null, clash, d: Math.round(d * 10) / 10, far };
  }
  function goodTrip(st, cr, place) {
    const cs = cr.map(id => st.col[id]).filter(c => c && c.state === 'awake'), sw = cs.map(c => company(st, c, cs)); // everyone at once
    cs.forEach((c, i) => { const w = sw[i]; if (w) pull(st, c, w.k, w.n, `a good trip to ${place} with ${st.col[w.by].name.split(' ')[0]}${w.fr ? ', a friend' : ''}`, { by: w.by }); });
    for (const a of cs) for (const b of cs) if (a !== b) { const p = a.pals = a.pals || {}, was = p[b.id] || 0; p[b.id] = Math.min(BL.friendAt, was + 1); if (was < BL.friendAt && p[b.id] >= BL.friendAt && a.id < b.id) ev(st, { t: 'friends', a: a.id, b: b.id }); }
  }
  // a side is hurt: on each grid, one person who already leans its way (their second vote) feels sorry for it: the one
  // whose own side holds them least. Zealots don't. Once a round on each grid
  const wouldPity = (st, c, k) => votes(st, c).second === k && !!pulled(st, c, k, BL.pull);
  function sorry(st, k, what, mid) { // mid: it happened on a trip, so whoever was there feels it first
    const on = c => (mid && (st.plan[c.owner] || {})[c.id] === 'm:' + mid ? 0 : 1);
    st.sorry = st.sorry && st.sorry.r === st.round ? st.sorry : { r: st.round };
    for (const s of SEATS) {
      if (st.sorry[s]) continue;
      const c = awake(st, s).filter(c => wouldPity(st, c, k)).sort((a, b) => on(a) - on(b) || bel(st, a)[a.loyal] - bel(st, b)[b.loyal] || (a.id < b.id ? -1 : 1))[0];
      if (c) { st.sorry[s] = c.id; pull(st, c, k, BL.pull, `felt sorry for ${X.tracks[k].name}: ${what}`, { sorry: 1 }); }
    }
  }
  // the side a leader is on: where the middle of all their people falls
  const sideOf = (st, s) => sidesOf(leaderBel(st, s), tribeOf(st, s)).first;
  // a leader hurt somebody of their own side: that person turns to the opposite side, however sure they were (nothing else moves a zealot)
  function turnAway(st, who, c) {
    const k = c.loyal, o = OPP[k]; if (!who || c.state !== 'awake' || k !== sideOf(st, who)) return;
    const was = bel(st, c), why = `${fname(st, who)} is ${X.tracks[k].name} too, and hurt them`; c.bel = Object.assign({}, was, { [k]: was[o], [o]: was[k] }); c.loyal = o;
    c.hist = (c.hist || []).concat([{ r: st.round, k: o, n: was[k] - was[o], why, from: k, to: o }]).slice(-4); if (c.guess === k) c.guess = o;
    ev(st, { t: 'belief', s: c.owner, cid: c.id, k: o, n: was[k] - was[o], why, from: k, to: o, was, away: 1, by: who });
  }
  // the side a leader's people mostly follow
  function tribeOf(st, s) { const n = {}; for (const c of awake(st, s)) n[c.loyal] = (n[c.loyal] || 0) + 1; return TR.slice().sort((a, b) => (n[b] || 0) - (n[a] || 0))[0]; }
  // zealots judge every choice their leader makes. Whatever helps a side (or hurts its opposite) pleases those set for it:
  // that side's standing with the leader goes up 1. Those set against it take 1 off their own side's
  function judge(st, who, k, what) {
    if (!who || !st.P[who]) return; const cr = awake(st, who), on = x => cr.some(c => bel(st, c)[x] >= BL.hard);
    if (on(k)) track(st, who, k, 1, `zealots cheered: ${what}`);
    if (on(OPP[k])) track(st, who, OPP[k], -1, `zealots booed: ${what}`);
  }
  // a leader hurts another: their own zealots judge it, and the hurt side is pitied
  function hurtSide(st, who, target, what) {
    const k = tribeOf(st, target); judge(st, who, OPP[k], `you hurt ${X.tracks[k].name}`); sorry(st, k, what);
  }
  // what a viewer can tell somebody believes: a rival's person nobody has read counts only as the side they seem to be on
  const seenBel = (st, c, viewer) => viewer && !CG.knows(st, c, viewer) ? Object.assign(Object.fromEntries(TR.map(k => [k, 0])), { [c.guess || c.loyal]: 4 }) : bel(st, c);
  // where a leader stands: the beliefs of all their people, averaged. viewer: a rival's person nobody has read counts
  // only as the side they seem to be on
  function leaderBel(st, s, viewer) {
    const b = {}, cs = awake(st, s); for (const k of TR) b[k] = 0;
    for (const c of cs) { if (viewer && !CG.knows(st, c, viewer)) b[c.guess || c.loyal] += 4; else { const x = bel(st, c); for (const k of TR) b[k] += x[k]; } }
    for (const k of TR) b[k] = Math.round(10 * b[k] / Math.max(1, cs.length)) / 10;
    return b;
  }
  // how many steps another leader stands from s, and in bands: 0 near, 1 apart, 2 far
  const gap = (st, s, o, viewer) => steps(leaderBel(st, s, viewer), leaderBel(st, o, viewer));
  const apart = (st, s, o, viewer) => { const d = gap(st, s, o, viewer); return d < BL.near ? 0 : d < BL.far ? 1 : 2; };
  // whom a leader may hurt: the two others who stand farthest from them, by what they can tell. The closest one is safe.
  // Equally close: the one first in the order drawn at the start is safe
  const safeFrom = (st, s) => SEATS.filter(o => o !== s).sort((a, b) => tenth(gap(st, s, a, s)) - tenth(gap(st, s, b, s)) || st.prio.indexOf(a) - st.prio.indexOf(b))[0];
  const foes = (st, s) => { const f = safeFrom(st, s); return SEATS.filter(o => o !== s && o !== f); };
  // the vote for President. Leaders do not run: each puts up one of their own people for every side they have people on, up to 16 in all.
  // No dice: everybody awake gives 2 votes to the person running who stands closest to them and 1 to the next closest, by distances rounded to a
  // tenth of a step. Then the lower half goes out and everybody votes again: 16, 8, 4, 2, 1. Someone set in a direction never votes for a person on the
  // other side of the middle. HALCYON breaks every tie: the person closer to Zenith, then the leader it likes more, then the seat order.
  // The last one's own side rules, and the leader they live with is President. viewer: as above. put: { seat: { side: person } }
  // Returns { run: [{ cid, s, k, name, at, r: HALCYON's order }], stages: [{ votes: by person, out }], rank: best to worst, win, pres, fac, tie,
  // votes: the first round's, by seat, book: [{ id, s, p: place, h: set sides, f: first choice of all, v: [choice in the final] }] }
  const tenth = n => Math.round(n * 10) / 10;
  const upFor = (st, s, id) => { const c = id && st.col[id]; return c && c.state === 'awake' && c.owner === s ? c : null; };
  // before anybody is put up, a guess for each side: whoever ran last time, else the strongest believer
  function guessRun(st, s, viewer) {
    const side = c => (viewer && !CG.knows(st, c, viewer) ? c.guess || c.loyal : c.loyal), cs = awake(st, s), was = (st.ran || {})[s] || {}, out = {};
    for (const k of TR) { const l = cs.filter(c => side(c) === k).sort((a, b) => (b.id === was[k]) - (a.id === was[k]) || seenBel(st, b, viewer)[k] - seenBel(st, a, viewer)[k] || (a.id < b.id ? -1 : 1)); if (l.length) out[k] = l[0].id; }
    return out;
  }
  // how far a voter stands from somebody running, as counted: a leader who helped themselves puts their people further away
  const runDist = (e, v, c) => tenth(Math.hypot(v.p[0] - c.at[0], v.p[1] - c.at[1]) + X.greed.step * ((e.greed || {})[c.s] || 0));
  const never = (v, c) => BL.axes.some(([x, y], i) => (v.h.indexOf(x) >= 0 && c.at[i] < 0) || (v.h.indexOf(y) >= 0 && c.at[i] > 0));
  // everybody running a voter could vote for, closest first
  const choices = (e, v) => e.run.filter(c => !never(v, c)).map(c => ({ c, d: runDist(e, v, c) })).sort((a, b) => a.d - b.d || a.c.r - b.c.r);
  // how many voters stand near somebody, and which of a leader's people on a side has the most: the one marked first when they choose
  const nearVoters = (st, id, viewer) => { const p = spot(seenBel(st, st.col[id], viewer)); return Object.values(st.col).filter(c => c.id !== id && c.state === 'awake').filter(c => { const q = spot(seenBel(st, c, viewer)); return Math.hypot(q[0] - p[0], q[1] - p[1]) <= BL.nearby; }).length; };
  const bestRun = (st, s, k) => awake(st, s).filter(c => c.loyal === k).map(c => ({ id: c.id, n: nearVoters(st, c.id, s) })).sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1))[0].id;
  function ballot(st, viewer, put) {
    const run = [], greed = Object.fromEntries(SEATS.map(s => [s, st.P[s].greed || 0])), votes = Object.fromEntries(SEATS.map(s => [s, 0]));
    for (const s of SEATS) { const up = (put || {})[s] || guessRun(st, s, viewer); for (const k of TR) { const c = upFor(st, s, up[k]); if (c) run.push({ cid: c.id, s, k, name: c.name.split(' ')[0], at: spot(seenBel(st, c, viewer)).map(tenth) }); } }
    run.slice().sort((a, b) => b.at[0] - a.at[0] || st.P[b.s].meter - st.P[a.s].meter || st.prio.indexOf(a.s) - st.prio.indexOf(b.s) || TR.indexOf(a.k) - TR.indexOf(b.k)).forEach((c, i) => { c.r = i; });
    const E = { run, greed }, book = [], pref = [];
    for (const c of Object.values(st.col)) if (c.state === 'awake') { const b = seenBel(st, c, viewer), v = { id: c.id, s: c.owner, p: spot(b), h: TR.filter(k => b[k] >= BL.hard), f: null, v: [null] }, l = choices(E, v).map(x => x.c); v.f = l[0] ? l[0].cid : null; book.push(v); pref.push(l); }
    let left = run.slice(), rank = [], tie = null; const stages = [];
    while (left.length > 1) {
      const vt = Object.fromEntries(left.map(c => [c.cid, 0])), on = {}; for (const c of left) on[c.cid] = 1;
      pref.forEach((l, i) => { const m = l.filter(c => on[c.cid]); if (m[0]) vt[m[0].cid] += BL.votes[0]; if (m[1]) vt[m[1].cid] += BL.votes[1]; if (left.length === 2) book[i].v = [m[0] ? m[0].cid : null]; if (!stages.length) { if (m[0]) votes[m[0].s] += BL.votes[0]; if (m[1]) votes[m[1].s] += BL.votes[1]; } });
      const o = left.slice().sort((a, b) => vt[b.cid] - vt[a.cid] || a.r - b.r), keep = left.length > 8 ? 8 : left.length > 4 ? 4 : left.length > 2 ? 2 : 1, out = o.slice(keep);
      const even = vt[o[keep - 1].cid] === vt[out[0].cid]; stages.push(Object.assign({ votes: vt, out: out.map(c => c.cid) }, even ? { tie: 1 } : {}));
      if (keep === 1 && even) tie = { among: o.map(c => c.cid), rule: 'ai', text: `${o[0].name} and ${o[1].name} tied at ${vt[o[0].cid]}, and HALCYON breaks ties: ${o[0].at[0] !== o[1].at[0] ? 'it picked the one closer to Zenith' : st.P[o[0].s].meter !== st.P[o[1].s].meter ? 'it picked the one whose leader it likes more' : 'it picked the one first in its order'}` };
      rank = out.concat(rank); left = o.slice(0, keep);
    }
    rank = left.concat(rank); const w = rank[0], pres = w ? w.s : st.cz.president || st.prio[0];
    return { run, stages, rank: rank.map(c => c.cid), win: w ? w.cid : null, name: w ? w.name : null, pres, fac: w ? w.k : tribeOf(st, pres), tie, votes, book, greed };
  }
  // what a vote does to people. A side new to power carries its winner's voters with it, and its opposite digs in. A side
  // that wins again has had its turn: everybody who voted against it is pulled away from it instead
  function aftermath(st, B, was) {
    const out = { to: 0, dug: 0, away: 0, set: [], flips: 0, again: was === B.fac ? 1 : 0 }, w = B.name || st.P[B.pres].name, N = X.tracks[B.fac].name, V = BL.vote;
    for (const v of B.book) {
      const c = st.col[v.id], from = c.loyal, bs = set(st, c).length, won = v.v[0] === B.win, k = OPP[B.fac];
      const go = out.again ? (won ? null : ['away', k, V.again, `tired of ${N} in power`]) : won ? ['to', B.fac, V.won, `voted for ${w}, who won`] : c.loyal === k ? ['dug', k, V.lost, `lost the vote to ${w} and dug in`] : null;
      if (go && pulled(st, c, go[1], go[2])) { out[go[0]]++; pull(st, c, go[1], go[2], go[3], { el: 1 }); }
      if (c.loyal !== from) out.flips++; if (set(st, c).length > bs) out.set.push(c.id);
    }
    return out;
  }
  // how far a leader's colony stands from the President (the person), to a tenth of a step: a tied Czar seat goes to the nearest
  const nearPres = (st, s, viewer) => { if (st._near) return st._near[s] || 0; const c = st.pres && st.col[st.pres.cid]; return c ? tenth(steps(leaderBel(st, s, viewer), seenBel(st, c, viewer))) : 0; };
  // the President died: whoever came next in the vote and is still alive. Null: nobody died, or nobody is left
  const heir = st => { const p = st.pres, dead = x => !st.col[x.cid] || st.col[x.cid].state === 'dead'; return p && dead(p) ? (p.line || []).find(x => !dead(x)) || null : null; };
  Object.assign(CG, { sideOf, wouldPity, nearVoters, bestRun, ballotFor: choices, runDist, foes, safeFrom, guessRun, nearPres, heir, seenBel, spot, steps, gap, leaderBel, apart, mood, bel, pulled, centroid, sidesOf, set, hard, judge, votes, friends, pull, company, sorry, tribeOf, ballot, OPP });

  // ---------- seats and standings ----------
  // lowest/highest on a track is one player; ties go by the seat order drawn at the start
  function extreme(st, k, hi) {
    let best = null;
    for (const s of st.prio) { const v = st.P[s].tr[k]; if (best === null || (hi ? v > st.P[best].tr[k] : v < st.P[best].tr[k])) best = s; }
    return best;
  }
  CG.extreme = extreme;
  function eligible(st, cz, s) {
    const d = X.czars[cz];
    if (st.noHold[s] && st.noHold[s][cz] >= st.round) return false;
    if (d.not) for (const [w, k] of d.not) if (extreme(st, k, w === 'high') === s) return false;
    if (d.only) return d.only.some(([w, k]) => extreme(st, k, w === 'high') === s);
    return true;
  }
  CG.eligible = eligible;
  // why s may not hold cz now (for the screen), or null
  function notEligibleWhy(st, cz, s) {
    const d = X.czars[cz], tn = k => X.tracks[k].name;
    if (st.noHold[s] && st.noHold[s][cz] >= st.round) return 'barred for a round after a crisis';
    if (d.not) for (const [w, k] of d.not) if (extreme(st, k, w === 'high') === s) return `now ${w === 'high' ? 'highest' : 'lowest'} on ${tn(k)}`;
    if (d.only && !d.only.some(([w, k]) => extreme(st, k, w === 'high') === s)) return `no longer ${d.only.map(([w, k]) => (w === 'high' ? 'highest' : 'lowest') + ' on ' + tn(k)).join(' or ')}`;
    return null;
  }
  CG.notEligibleWhy = notEligibleWhy;
  // every leader's place for a seat, by the very rule that fills it: who fits; then the fewest other seats; then whose
  // colony stands closest to the President; then the least standing in all; then the seat order. A row: { s, ok, bar (just lost it), out (what
  // keeps them out), hit (the lowest or highest they are), tr, seats, near, total, holds }. The holder comes first when `hold` is set (they keep it while they fit)
  function seatRank(st, cz, hold) {
    const d = X.czars[cz], T = d.not || d.only;
    const L = st.prio.map(s => ({ s, ok: eligible(st, cz, s) ? 1 : 0, bar: st.noHold[s] && st.noHold[s][cz] >= st.round ? 1 : 0, holds: hold && st.cz[cz] === s ? 1 : 0,
      out: d.not ? T.filter(([w, k]) => extreme(st, k, w === 'high') === s) : T.some(([w, k]) => extreme(st, k, w === 'high') === s) ? [] : T.slice(),
      hit: T.filter(([w, k]) => extreme(st, k, w === 'high') === s).map(([, k]) => k), tr: Object.fromEntries(T.map(([, k]) => [k, st.P[s].tr[k]])), seats: X.CZ.filter(c => c !== cz && st.cz[c] === s).length, near: nearPres(st, s), total: total(st, s) }));
    return L.sort((a, b) => b.holds - a.holds || b.ok - a.ok || a.seats - b.seats || a.near - b.near || a.total - b.total);
  }
  // what put a over b
  const seatBy = (a, b) => !b || !b.ok ? 'only' : a.seats !== b.seats ? 'seats' : a.near !== b.near ? 'near' : a.total !== b.total ? 'total' : 'order';
  // what s must change to fit a seat, tried out on a copy so it is exactly enough, and where in line that would put them
  function seatPlan(st, cz, s) {
    const d = X.czars[cz], t = Object.assign({}, st, { noHold: Object.assign({}, st.noHold, { [s]: null }),  P: Object.fromEntries(SEATS.map(x => [x, Object.assign({}, st.P[x], { tr: Object.assign({}, st.P[x].tr) })])) }), tr = t.P[s].tr;
    const is = ([w, k]) => extreme(t, k, w === 'high') === s, need = [];
    const move = (w, k, be) => { const v0 = tr[k], up = (w === 'high') === !!be; let n = 0; while (is([w, k]) !== !!be && n < 99) { n++; tr[k] = v0 + (up ? n : -n); } return { k, dir: up ? 'up' : 'down', n, v0 }; };
    if (d.not) { for (const [w, k] of d.not) if (is([w, k])) { const m = move(w, k, 0); need.push(m); } }
    else if (!d.only.some(is)) { const all = d.only.map(([w, k]) => { const m = move(w, k, 1); tr[k] = m.v0; return m; }).sort((a, b) => a.n - b.n), m = all[0]; tr[m.k] = m.v0 + (m.dir === 'up' ? m.n : -m.n); need.push(m); }
    const L = seatRank(t, cz).filter(r => r.ok && st.cz[cz] !== r.s || r.s === s), at = L.findIndex(r => r.s === s), bar = !!(st.noHold[s] && st.noHold[s][cz] >= st.round);
    return { s, need: need.map(({ k, dir, n }) => ({ k, dir, n })), bar, holds: st.cz[cz] === s, place: at + 1, me: L[at], first: at ? L[0] : null, by: at ? seatBy(L[0], L[at]) : null };
  }
  Object.assign(CG, { seatRank, seatPlan, seatBy });
  // how close each leader is to a seat: ok (they qualify), and what is missing, in standing: { k, n: how much, dir }
  CG.seatRace = function (st, cz) {
    if (cz === 'president') return null;
    return SEATS.map(s => { const p = seatPlan(st, cz, s); return { s, holds: p.holds ? 1 : 0, ok: !p.need.length && !p.bar, bar: p.bar, need: p.need, seats: X.CZ.filter(c => st.cz[c] === s).length }; })
      .sort((a, b) => b.holds - a.holds || b.ok - a.ok || a.seats - b.seats || a.need.reduce((x, y) => x + y.n, 0) - b.need.reduce((x, y) => x + y.n, 0));
  };
  function czWhy(st, cz, s, why, how, more) { (st.czWhy = st.czWhy || {})[cz] = Object.assign({ s, r: st.round, why, how }, more); }
  function fillSeats(st) {
    for (const cz of X.CZ) {
      if (cz === 'president') continue;
      const h = st.cz[cz];
      if (h && eligible(st, cz, h)) continue;
      if (h) {
        const why = 'had to give it up: ' + notEligibleWhy(st, cz, h);
        log(st, `${fname(st, h)} gives up the ${X.czars[cz].name}'s seat.`);
        ev(st, { t: 'czar', cz, s: null, from: h, how: 'gaveup', why });
      }
      const tbl = seatRank(st, cz), a = tbl[0], b = tbl[1];
      if (!a.ok) { st.cz[cz] = null; if (h) czWhy(st, cz, null, 'nobody fits', 'none'); continue; }
      st.cz[cz] = a.s;
      if (h !== a.s) {
        const d = X.czars[cz], by = seatBy(a, b), why = X.seatBy[by];
        log(st, `The President seats ${fname(st, a.s)} as ${d.name}.`, { s: a.s });
        ev(st, { t: 'czar', cz, s: a.s, from: h || null, how: 'appointed', why, by, tbl });
        czWhy(st, cz, a.s, why, 'appointed', { by, tbl });
      }
    }
  }
  CG.czarsOf = (st, s) => X.CZ.filter(c => st.cz[c] === s);
  // the people at the table. A save from before online rooms has only st.player
  const humans = st => st.humans || (st.player ? [st.player] : []);
  const isHuman = (st, s) => humans(st).indexOf(s) >= 0;
  CG.humans = humans; CG.isHuman = isHuman;
  // the bots act first, then the people in seat order (one person: the same order as always)
  const byBotsFirst = st => SEATS.filter(s => !isHuman(st, s)).concat(humans(st));
  // a person leaves: a bot leader not at the table takes the seat (keeping its name, crew and standing)
  CG.toBot = function (st, s) {
    if (!isHuman(st, s)) return st;
    st.humans = humans(st).filter(x => x !== s);
    const used = SEATS.map(x => st.P[x].lead).filter(Boolean);
    st.P[s].lead = X.LEADERS.find(l => used.indexOf(l) < 0) || X.LEADERS[0];
    st.P[s].left = 1;
    if (st.player === s) st.player = st.humans[0] || null;
    ev(st, { t: 'tobot', s }); log(st, `${st.P[s].name} has left the colony: a bot takes the seat.`, { big: 1 });
    return st;
  };

  // ---------- a new game ----------
  // the rules' version: a save from before (5: one Supply Czar, trading, no fear deck) is retired, not loaded
  const VV = 5;
  CG.VV = VV;
  CG.retired = st => !!st && st.game === 'cryonation-grid' && st.vv !== VV;
  CG.newGame = function (seed, opts) {
    opts = opts || {};
    const st = { game: 'cryonation-grid', v: 1, vv: VV, seed: seed >>> 0, rng: (seed >>> 0) ^ 0x9e3779b9, round: 0, step: null, over: false, cands: {}, spare: [], sleep: [], rel: {},
      player: opts.noPlayer ? null : opts.humans && opts.humans.length ? opts.humans[0] : 's0', P: {}, zA: {}, B: {}, nB: 0, col: {}, nC: 0, pods: X.game.pods,
      pot: Object.assign({}, X.start.pot), cz: {}, czWhy: {}, noHold: {}, crisis: {}, law: null, ruling: null,
      board: [], run: [], draft: null, tower: [], bag: [], hits: [], hit: null, recAI: null, recPres: null, plan: {}, mods: {}, order: null, doubt: X.doubt.start, miss: {}, train: [],
      secret: null, reckoned: null, core: null, drunk: 0, hole: 1, lock: null, cubesOut: { miner: 0, engineer: 0, farmer: 0, soldier: 0 },
      todo: [], log: [], ev: [], flags: {}, met: [], stats: { built: 0, lost: 0, trained: 0, techs: 0, stopped: 0, dry: 0, killed: 0, hurt: 0, ok: 0, great: 0, fail: 0, short: { o2: 0, food: 0, energy: 0 }, finds: 0, shared: 0, harvests: 0, exposed: 0, laws: [] } };
    st.botSeed = Math.imul((seed >>> 0) ^ 0x2545f491, 0x9e3779b1) >>> 0; // the bots' own coin stream, apart from the game's dice
    st.secret = X.SECRETS[(seed >>> 0) % X.SECRETS.length];
    const goals = shuffle(st, X.GOALS.slice()); // the secret goals: one each, never two the same
    st.names = shuffle(st, X.names.slice()); // this game's colonists, in waking order: no repeats, a new cast each game
    const leaders = shuffle(st, X.LEADERS.slice());
    // the people at the table (online rooms: 2 to 4; one person: s0, as always); bots take the other seats
    st.humans = opts.noPlayer ? [] : opts.humans && opts.humans.length ? SEATS.filter(s => opts.humans.indexOf(s) >= 0) : ['s0'];
    SEATS.forEach((s, i) => {
      const bot = st.humans.indexOf(s) >= 0 ? null : (opts.leaders && opts.leaders[i]) || leaders.pop();
      const L = bot ? X.leaders[bot] : null;
      st.P[s] = { name: L ? L.name : ((opts.names && opts.names[s]) || opts.name || 'You'), lead: bot, open: Array(N * N).fill(0), plots: 0, stash: { metal: X.start.metal, rare: 0, art: 0, goods: 0, o2: 0, food: 0, energy: 0 }, bps: 0, bpFor: {},
        tr: { zenith: X.start.base, dusk: X.start.base, verdant: X.start.base, forge: X.start.base }, meter: 0, aethMade: 0, doubtBy: 0, perks: [], perkDone: {}, made: { o2: 0, food: 0, energy: 0 }, use: { o2: 0, food: 0, energy: 0 }, paid: { o2: 0, food: 0, energy: 0 }, research: { ai: 0, planet: 0, old: 0 }, techs: [],
        cover: 1, freeBp: 0, truths: [], goal: goals[i], side: null, peek: [], g: { fed: 0, scrub: 0, food: 0, okFood: 0, aiSent: 0, buried: 0, shown: 0 }, rec: { obey: 0, change: 0, defy: 0, expose: 0, shared: 0, sold: 0, kept: 0, home: 0 }, builtR: 0, cleanAcc: 0, collab: 0, podsShut: 0, cut: {} };
      const [a, b] = X.game.startOpen;
      for (let y = a; y <= b; y++) for (let x = a; x <= b; x++) st.P[s].open[idx(x, y)] = 1;
      st.zA[s] = [0, 0, 0, 0]; for (const k of TR) trBy(st, s, k, 'free', X.start.base);
      startCrew(st, s, L ? L.lean : null);
    });
    st.prio = shuffle(st, SEATS.slice());
    st.led = { r: 0, at: clone(st.pot), l: [] };
    for (const a of SEATS) { st.rel[a] = {}; for (const b of SEATS) if (a !== b) st.rel[a][b] = 0; }
    st.todo = st.humans.map(s => 'open:' + s).concat(byBotsFirst(st).map(s => 'place:' + s)).concat(['round']);
    log(st, 'The pods open. Five of you wake on the ice, and a voice says good morning.');
    advance(st);
    return st;
  };

  // the ten who wake with each leader: a sure farmer (X.start.first), X.start.pick picked from a line-up of X.start.lineup
  // (always one of each specialist in it, the rest drawn; a bot's lean tilts its draws), one HALCYON adds for its first
  // mission, and three civilians. Each is loyal to a faction drawn the same way (HALCYON's pick leans Zenith: it may be a
  // plant), and the leader's standing starts at the base plus one for each of the specialists loyal to that track. The crew
  // woke together, so their loyalties are known. Bots pick at once by their lean; the player picks on the opening sheet
  // (the default picks stand until then).
  function aiFirstMission(st) {
    const ws = { hunger: 'zenith', loop: 'zenith', bait: 'hole', seed: 'forge' }[st.secret];
    return aiLoc(st, ws, 1 + st.seed);
  }
  function startCrew(st, s, lean) {
    const S = X.start, specs = S.inLineup.slice(), lw = {};
    for (const k of TR) lw[k] = 1; if (lean) lw[lean] = S.tiltLoyal;
    while (specs.length < S.lineup) {
      const w = Object.assign({}, X.specW);
      if (lean) w[S.leanSpec[lean]] = Math.round(w[S.leanSpec[lean]] * S.tiltSpec);
      for (const k of Object.keys(w)) if (specs.filter(x => x === k).length >= S.maxSpec - 1) delete w[k];
      specs.push(wpick(st, w));
    }
    shuffle(st, specs);
    const sure = newColonist(st, s, S.first, true, wpick(st, lw)); sure.lk = true; sure.guess = sure.loyal; st.P[s].tr[sure.loyal]++; trBy(st, s, sure.loyal, 'people', 1);
    const ids = specs.map(sp => { const c = newColonist(st, s, sp, true, wpick(st, lw), true); c.guess = c.loyal; return c.id; }); // asleep: nobody knows whose side they are on yet
    const mid = aiFirstMission(st), m = mdef(mid), aspec = m.specs[Math.floor(rand(st) * m.specs.length)];
    const ac = newColonist(st, s, aspec, true, rand(st) < S.aiZenith ? 'zenith' : pick(st, TR.filter(k => k !== 'zenith'))); ac.lk = true; ac.guess = ac.loyal; ac.aiPick = 1; st.P[s].tr[ac.loyal]++; trBy(st, s, ac.loyal, 'people', 1);
    for (let i = 0; i < S.civilians; i++) { const c = newColonist(st, s, 'civilian', true, wpick(st, lw)); c.lk = true; c.guess = c.loyal; st.P[s].tr[c.loyal]++; trBy(st, s, c.loyal, 'people', 1); }
    const ai = { cid: ac.id, mid, why: `wants ${/^[AEIOU]/.test(X.specs[aspec].name) ? 'an' : 'a'} ${X.specs[aspec].name} for ${m.name}` };
    st.P[s].lineup = { open: 1, n: S.pick, ids, ai, cur: [] };
    setPicks(st, s, autoPicks(st, s, ids, S.pick, lean));
    if (!isHuman(st, s)) dropLineup(st, s);
  }
  // the default picks: an engineer and a miner if offered (the Extractor and metal), then the lean's loyal, then skill
  function autoPicks(st, s, ids, n, lean) {
    const cs = ids.map(id => st.cands[id]), out = [];
    const loy = c => c.lk ? c.loyal : null; // a sleeper's side is unknown
    for (const sp of ['engineer', 'miner', 'scientist']) { const c = cs.find(c => c.spec === sp && out.indexOf(c.id) < 0); if (c && out.length < n) out.push(c.id); }
    const rest = cs.filter(c => out.indexOf(c.id) < 0).sort((a, b) => ((loy(b) === lean) - (loy(a) === lean)) || b.skill - a.skill || (a.id < b.id ? -1 : 1));
    for (const c of rest) if (out.length < n) out.push(c.id);
    return out;
  }
  CG.autoPicks = autoPicks;
  // the opening picks: swap the crew's line-up members for these, standing following their loyalty
  function setPicks(st, s, ids) {
    const L = st.P[s].lineup;
    for (const id of L.cur) { const c = st.col[id]; if (c) { st.P[s].tr[c.loyal]--; trBy(st, s, c.loyal, 'people', -1); delete st.col[id]; } }
    L.cur = ids.slice();
    for (const id of ids) { const c = JSON.parse(JSON.stringify(st.cands[id])); st.col[id] = c; st.P[s].tr[c.loyal]++; trBy(st, s, c.loyal, 'people', 1); }
  }
  function dropLineup(st, s) {
    const L = st.P[s].lineup; if (!L) return;
    if (L.open) for (const id of L.cur) if (st.col[id]) st.col[id].lk = true; // the first crew know each other
    for (const id of L.ids) { if (!st.col[id] && st.cands[id]) (st.sleep = st.sleep || []).push(st.cands[id]); delete st.cands[id]; }
    st.P[s].lineup = null;
  }
  // whose side someone is on: everybody knows (lk), or they are awake and theirs. Asleep: nobody but Personnel files
  CG.knows = (st, c, s) => { if (!c) return false; if (c.lk) return true; if (st._watch) return false; const L = st.P[s] && st.P[s].lineup; return c.owner === s && !!st.col[c.id] && !(L && L.open && L.ids.indexOf(c.id) >= 0); };
  CG.cand = (st, cid) => (st.cands && st.cands[cid]) || st.col[cid] || null;
  // why a leader's standing starts where it does, for the opening: per track, the number and who is loyal to it
  CG.startWhy = function (st, s) {
    const crew = Object.values(st.col).filter(c => c.owner === s && c.woke === 0 && c.spec !== 'civilian');
    return { base: X.start.base, crew, tracks: TR.map(k => ({ k, names: crew.filter(c => c.loyal === k).map(c => c.name), n: X.start.base + crew.filter(c => c.loyal === k).length })) };
  };
  function colonistName(st, i) {
    if (!st.names) { // a save from before the shuffled cast: the old stepping, skipping names already in the colony
      const used = {}; for (const c of Object.values(st.col)) used[c.name] = 1;
      for (let j = 0; j < X.names.length; j++) { const n = X.names[((i + 1 + j) * 7 + (st.seed % 13)) % X.names.length]; if (!used[n]) return n; }
      return X.names[i % X.names.length] + ' II';
    }
    const lap = Math.floor(i / st.names.length);
    return st.names[i % st.names.length] + (lap ? ' ' + ['II', 'III', 'IV', 'V'][Math.min(3, lap - 1)] : '');
  }
  function newColonist(st, s, spec, start, loyalTo, cand) {
    const id = 'c' + st.nC, name = st.spare && st.spare.length ? st.spare.shift() : colonistName(st, st.nC); st.nC++;
    spec = spec || 'civilian';
    const loyal = loyalTo || pick(st, TR);
    const guess = rand(st) < X.loyalMiss ? pick(st, TR.filter(t => t !== loyal)) : loyal;
    const tw = {}; for (const k of Object.keys(X.traits)) tw[k] = X.traits[k].w;
    const c = { id, name, owner: s, spec, vein: spec === 'miner' ? pick(st, Object.keys(X.veins)) : null, health: 2, skill: start ? 1 : Math.floor(rand(st) * 2), xp: 0,
      loyal, guess, lk: perk(st, s, 'reader') || !!st.reckoned, trait: wpick(st, tw), tk: !!st.reckoned, state: 'awake', rest: 0, healAt: 0, quar: 0, away: 0, woke: st.round };
    if (c.trait === 'none') c.tk = true;
    c.bel = makeBel(st, c);
    if (cand) (st.cands = st.cands || {})[id] = c; else st.col[id] = c;
    return c;
  }

  // a person learns a job (a new miner finds the vein they know best)
  function setSpec(st, c, spec) { c.spec = spec; c.vein = spec === 'miner' ? c.vein || pick(st, Object.keys(X.veins)) : null; }
  // how many more people a leader has beds for
  const room = (st, s) => Math.max(0, X.game.cap - Object.values(st.col).filter(c => c.owner === s && (c.state === 'awake' || c.state === 'away')).length);
  CG.room = room;
  const tech = (st, s, id) => st.P[s].techs.indexOf(id) >= 0;
  CG.tech = tech;

  // ---------- the engine loop: run automatic phases until someone must decide ----------
  function advance(st) {
    let guard = 0;
    while (!st.over && st.todo.length) {
      if (++guard > 500) throw new Error('advance runaway at ' + st.todo[0]);
      const t = st.todo[0], [k, arg] = t.split(':');
      const step = st.flags['done:' + t] ? null : PH[k](st, arg);
      if (step) { st.step = step; return; }
      st.todo.shift();
    }
    if (!st.over && !st.todo.length) st.step = null;
  }
  const PH = {};
  const push = (st, ...ts) => st.todo.splice(1, 0, ...ts); // right after the current phase

  // setup: place the two starting buildings
  PH.place = (st, s) => {
    const p = st.P[s];
    if (!p.startPlaced) p.startPlaced = [];
    const need = ['extractor', 'hydro'].filter(b => p.startPlaced.indexOf(b) < 0);
    if (!need.length) return null;
    return { k: 'place', who: s, need };
  };

  PH.round = st => {
    if (st.round >= X.game.rounds) { finish(st); return null; }
    st.round++;
    const r = st.round;
    st.flags = {}; st.recAI = null; st.recPres = null; st.order = null; st.run = []; st.plan = {}; st.report = null; st.lastTally = st.led ? tally(st) : null; st.led = { r, at: clone(st.pot), l: [] }; st.tower = []; st.draft = null; st.lock = null; st.miss = {}; st.sup = null; st.train = [];
    st.hits = (st.hits || []).filter(h => h.r >= r);
    for (const s of SEATS) { const p = st.P[s]; p.made = { o2: 0, food: 0, energy: 0 }; p.use = { o2: 0, food: 0, energy: 0 }; p.paid = { o2: 0, food: 0, energy: 0 }; p.useBy = {}; p.cut = {}; p.builtR = 0; p.req = 0; p.stashFill = 0; }
    st.crisis = {};
    ev(st, { t: 'round', r });
    log(st, `Round ${r}.`, { big: 1 });
    const seq = [];
    // after round 3 each leader secretly picks their goal's side (HALCYON's or the free colony's)
    if (r === X.goalSideAt) for (const s of byBotsFirst(st)) seq.push('side:' + s);
    if (r === X.seam.rich + 1) log(st, 'The rich seams are used up. Metal comes a little slower now.', { big: 1 });
    if (r === X.seam.thin) { ev(st, { t: 'seam' }); log(st, 'The old seams run thin: every mine and every metal trip brings 1 metal less from now on.', { big: 1 }); }
    seq.push('wake');
    if (X.game.elections.indexOf(r) >= 0) { for (const s of byBotsFirst(st)) seq.push('nominate:' + s); seq.push('election'); }
    seq.push('seats');
    if (!st.reckoned) seq.push('order');
    seq.push('board', 'recommend', 'deal');
    const order = byBotsFirst(st);
    // the draft: each pass every leader plays one card, a vote for a place (hidden until all have), then the hands pass on.
    // The Supply Czar says which places get supplies, the Mission Czar announces the trips (never moving the supplies),
    // and every leader secretly gives all their people a job, on a trip or at home. Then all is shown and fed
    for (let p = 1; p <= X.draft.plays; p++) { for (const s of order) seq.push('draft:' + p + ',' + s); seq.push('pass:' + p); }
    seq.push('votes', 'supply', 'pledged', 'announce');
    for (const s of order) seq.push('commit:' + s);
    seq.push('muster', 'resolve', 'report', 'grant', 'produce');
    if (r === 7) for (const s of order) seq.push('perkOffer:' + s + '-r7');
    for (const s of order) seq.push('market:' + s); // trading, before anybody builds
    const pres = st.cz.president, border = pres ? [pres].concat(SEATS.filter(s => s !== pres)) : SEATS.slice();
    for (const s of border) seq.push('build:' + s);
    seq.push('burn', 'lock', 'tower', 'roundEnd', 'round');
    st.todo.splice(1, 0, ...seq);
    return null;
  };

  // ---------- 1. wake and orders ----------
  function wakeCount(st, s) {
    const p = st.P[s];
    if (p.podsShut >= st.round) return 0;
    if (st.reckoned) return (st.round % 2) + (st.core && st.core.pods === s ? 1 : 0);
    const z = aiZone(st, s);
    let n = { rebel: 0, doubted: 1, neutral: 1 + st.round % 2, favoured: 2, devoted: 2 }[z];
    if (tech(st, s, 'podcodes')) n = 2;
    if (p.truths.indexOf('manifest') >= 0) n++;
    return Math.min(n, room(st, s));
  }
  CG.wakeCount = wakeCount;
  // the same rule in words, for the screen: why s wakes as many as they do this round
  function wakeWhy(st, s) {
    const p = st.P[s], out = [];
    if (p.podsShut >= st.round) return 'pods shut: you were blamed for the blackout';
    if (st.reckoned) { out.push(st.round % 2 ? 'after the Reckoning the pods open every other round' : 'after the Reckoning the pods open every other round, and not this one'); if (st.core && st.core.pods === s) out.push('+1: you hold the cryo pods'); return out.join('; '); }
    const z = aiZone(st, s), r = st.round;
    out.push(tech(st, s, 'podcodes') ? 'Our own pod codes: two every round, whatever HALCYON thinks' : { rebel: 'Rebel: HALCYON keeps your pods shut', doubted: 'Doubted: one a round',
      neutral: r % 2 ? 'Neutral: two in odd rounds' : 'Neutral: one in even rounds', favoured: 'Favoured: two a round', devoted: 'Devoted: two a round' }[z]);
    if (p.truths.indexOf('manifest') >= 0) out.push('+1: Pod bay manifests');
    if (!room(st, s)) out.push(`no more beds: ${X.game.cap} people is the most a colony can hold`);
    return out.join('; ');
  }
  CG.wakeWhy = wakeWhy;
  // the opening sheet: your pick of three from the line-up (the default picks stand until you choose)
  PH.open = (st, s) => {
    const L = st.P[s].lineup; if (!L || !L.open) return null;
    return { k: 'wake', who: s, open: 1, n: L.n, opts: L.ids.slice(), ai: L.ai, cur: L.cur.slice() };
  };
  PH.wake = st => {
    // bring back those the AI borrowed
    for (const c of Object.values(st.col)) if (c.state === 'away' && c.away <= st.round) { c.state = 'awake'; if (!c.volunteered) { c.health = 1; c.healAt = st.round + 1; } c.volunteered = 0; ev(st, { t: 'back', s: c.owner, cid: c.id }); log(st, `${c.name} comes back up from the AI's work below, hurt and quiet.`, { s: c.owner }); }
    // HALCYON adds a pick of its own when its last mission went out short-handed: to the waking leader it likes best
    st.aiPick = null;
    const la = st.lastAI;
    if (!st.reckoned && la && la.r === st.round - 1 && la.n < X.wakeLine.aiShort) {
      const ws = SEATS.filter(s => Math.min(wakeCount(st, s), st.pods) > 0).sort((a, b) => st.P[b].meter - st.P[a].meter || st.prio.indexOf(a) - st.prio.indexOf(b));
      if (ws.length) st.aiPick = { s: ws[0], mid: la.mid };
    }
    const order = byBotsFirst(st);
    push(st, 'lineups', ...order.map(s => 'pick:' + s));
    if (!st.reckoned) {
      // rebels: the AI switches off one building; planet-loyal people may come over
      for (const s of SEATS) if (aiZone(st, s) === 'rebel' && st.round % 2 === 0 && !tech(st, s, 'lockout')) {
        const bs = blds(st, s).filter(b => !isDark(st, b)).sort((a, b) => outBase(b.id) - outBase(a.id));
        if (bs.length) { bs[0].dark = st.round; ev(st, { t: 'dark', s, iid: bs[0].iid, why: 'ai' }); log(st, `The AI switches off ${st.P[s].name}'s ${B[bs[0].id].short}.`, { s }); }
        if (rand(st) < 0.3) {
          const turn = Object.values(st.col).filter(c => c.owner !== s && c.state === 'awake' && c.loyal === 'verdant' && aiZone(st, c.owner) !== 'rebel');
          if (turn.length && room(st, s)) { const c = pick(st, turn); const from = c.owner; unassign(st, c); c.owner = s; c.lk = true; log(st, `${c.name} leaves ${fname(st, from)} and comes over to ${fname(st, s)}: they were Verdant all along.`, { s }); ev(st, { t: 'defect', s, from, cid: c.id }); }
        }
      }
    }
    return null;
  };
  // each leader's wake-up: pick n from a line-up of n + 2 (loyalty shown as a guess); with nobody to wake, say why.
  // All line-ups are made at once, so everybody can pick at the same time
  PH.lineups = st => {
    let pods = st.pods;
    for (const s of byBotsFirst(st)) {
      const p = st.P[s], want = wakeCount(st, s), n = Math.min(want, pods);
      if (!n) { ev(st, { t: 'wakes', s, n: 0, cids: [], why: wakeWhy(st, s) + (want ? '; the pods are empty' : '') }); if (!st.reckoned && aiZone(st, s) === 'rebel') log(st, `${p.name}'s pods stay shut. The AI is punishing them.`, { s }); continue; }
      const extra = Math.min(X.wakeLine.extra, pods - n), ids = []; pods -= n;
      for (let i = 0; i < n + extra; i++) ids.push((sleeper(st, s) || newColonist(st, s, null, false, null, true)).id);
      let ai = null;
      if (st.aiPick && st.aiPick.s === s && pods >= 1) {
        const m = mdef(st.aiPick.mid), sp = m.specs[Math.floor(rand(st) * m.specs.length)]; pods--;
        const c = newColonist(st, s, sp, false, rand(st) < X.start.aiZenith ? 'zenith' : pick(st, TR.filter(k => k !== 'zenith')), true);
        ai = { cid: c.id, mid: m.id, why: `wants ${/^[AEIOU]/.test(X.specs[sp].name) ? 'an' : 'a'} ${X.specs[sp].name}: ${m.name} went out short-handed` };
      }
      p.lineup = { n, want, ids, ai, r: st.round };
    }
    return null;
  };
  PH.pick = (st, s) => { const L = st.P[s].lineup; return L ? { k: 'wake', who: s, n: L.n, opts: L.ids.slice(), ai: L.ai } : null; };
  // one passed over in an earlier line-up goes back to sleep and turns up in a later one: the same person, the same
  // job and loyalty (shown again as a guess to whoever sees them next)
  function sleeper(st, s) {
    if (!st.sleep || !st.sleep.length) return null;
    const c = st.sleep.shift();
    c.owner = s; c.woke = st.round; c.lk = perk(st, s, 'reader') || !!st.reckoned;
    c.guess = rand(st) < X.loyalMiss ? pick(st, TR.filter(t => t !== c.loyal)) : c.loyal;
    if (!st.reckoned && c.trait !== 'none') c.tk = false;
    st.cands[c.id] = c; return c;
  }
  // jobs: { person: specialist } for those woken to do a job, 1 metal each; the rest wake as civilians
  function doWake(st, s, ids, jobs) {
    const p = st.P[s], L = p.lineup, w = wakeCost(st, s), cids = [];
    const join = (id, why) => {
      const c = st.cands[id]; delete st.cands[id]; c.woke = st.round; c.owner = s; st.col[id] = c; st.pods--;
      for (const k of RES3) if (w[k]) uses(st, s, k, w[k], 'wake');
      ev(st, why ? { t: 'wake', s, cid: id, why } : { t: 'wake', s, cid: id }); return c;
    };
    for (const id of ids) { const c = join(id), as = jobs && jobs[id]; if (as) { setSpec(st, c, as); if (c.skill < 1) c.skill = 1; stash(st, s, 'metal', -X.wakeAs, `woke ${c.name} as a ${X.specs[as].name}`); } cids.push(id); }
    ev(st, { t: 'wakes', s, n: cids.length, cids, why: wakeWhy(st, s) + (cids.length < L.want ? (st.pods ? '; the pods ran low' : '; the pods are empty') : '') });
    log(st, `The AI wakes ${cids.length} for ${p.name}.`, { s });
    if (L.ai && st.pods > 0 && room(st, s)) { const c = join(L.ai.cid, `HALCYON's pick: it ${L.ai.why}`); log(st, `HALCYON adds ${c.name} to ${p.name}'s crew.`, { s }); }
    if (L.ai && st.cands[L.ai.cid]) { (st.sleep = st.sleep || []).push(st.cands[L.ai.cid]); delete st.cands[L.ai.cid]; }
    dropLineup(st, s);
  }
  function wakeCost(st, s) {
    const w = Object.assign({}, X.burn.wake), m = st.mods[s];
    if (m && m.wake) for (const k of Object.keys(m.wake)) w[k] = Math.max(0, (w[k] || 0) + m.wake[k]);
    return w;
  }
  const outBase = bid => { const m = B[bid].make; const k = Object.keys(m)[0]; return k ? m[k] : (B[bid].clean || 0); };

  // ---------- the World Tower: a bag of coloured cubes; 2 drawn at each round's end pick an event ----------
  // this round's plays per colour (st.tower), or any list of plays
  function towerCount(st, tw) {
    const out = {}; for (const j of X.JOBS) out[j] = 0;
    for (const t of tw || st.tower || []) if (out[t.job] != null) out[t.job]++;
    return out;
  }
  CG.towerCount = towerCount;
  // the cubes in the bag per colour
  const bagCount = st => towerCount(st, st.bag || []);
  CG.bagCount = bagCount;
  const evKey = (a, b) => [a, b].sort().join('+');
  CG.evKey = evKey;
  // how much Aether the whole colony is standing in, and so how hard the Volcano's first bite is
  function aetherLevel(st) {
    const n = SEATS.reduce((a, s) => a + gridAeth(st, s), 0);
    return { n, str: n >= X.aether.angry ? 'angry' : n >= X.aether.restless ? 'restless' : 'mild' };
  }
  CG.aetherLevel = aetherLevel;
  // how hard each side bites. 'planet' (the Aether effect): by the colony's Aether. 'ai' (HALCYON's answer): by how far the
  // locked bar leans to On our own; 'gift' while it leans to HALCYON by X.lean.gift or more
  const barAt = st => st.lockAt != null && st.lock === st.round ? st.lockAt : st.doubt;
  function strengthOf(st, side, bar) {
    if (side === 'planet') return aetherLevel(st).str;
    const lean = (bar == null ? barAt(st) : bar) - X.doubt.max / 2;
    return lean >= X.lean.angry ? 'angry' : lean >= X.lean.restless ? 'restless' : lean <= -X.lean.gift ? 'gift' : 'mild';
  }
  CG.strengthOf = strengthOf;
  // the two bites as they would be now, with the reason (for the screen and the bots)
  function evCols(st) {
    const A = aetherLevel(st), lean = barAt(st) - X.doubt.max / 2, ai = strengthOf(st, 'ai');
    return { cols: { ai, planet: A.str }, aether: A.n, lean,
      why: { planet: `${A.n} dirty air on the four grids`, ai: lean > 0 ? `the colony leans ${lean} to our own way` : lean < 0 ? `the colony leans ${-lean} to HALCYON` : 'the seesaw is level' } };
  }
  CG.evCols = evCols;
  // the odds of each pair if the draw were now, likeliest first
  CG.bagOdds = st => {
    const c = bagCount(st), T = (st.bag || []).length, out = [];
    if (T < X.bag.draw) return out;
    const J = X.JOBS;
    for (let i = 0; i < J.length; i++) for (let j = i; j < J.length; j++) {
      const p = (i === j ? c[J[i]] * (c[J[i]] - 1) : 2 * c[J[i]] * c[J[j]]) / (T * (T - 1));
      if (p > 0) { const key = evKey(J[i], J[j]); out.push({ key, a: J[i], b: J[j], p, id: X.events[key].id, name: X.events[key].name }); }
    }
    return out.sort((x, y) => y.p - x.p || (x.key < y.key ? -1 : 1));
  };
  // Andy: "Penalties distributed by President": both what the Aether does and what HALCYON does, whatever the two cubes
  function chooserOf(st) { return st.cz.president ? { s: st.cz.president, cz: 'president' } : null; }
  CG.chooserOf = chooserOf;
  // lingering effects: { r: the round it bites, k, s (null: everyone), n }
  function hitOn(st, k, s) { let n = 0; for (const h of st.hits || []) if (h.r === st.round && h.k === k && (!h.s || !s || h.s === s)) n += h.n || 1; return n; }
  CG.hitOn = hitOn;
  // Lockdown: a leader's Soldiers stay off missions
  CG.mayGo = (st, c) => !(c.spec === 'soldier' && (st.hits || []).some(h => h.r === st.round && h.k === 'nosol' && h.s === c.owner));
  // first bite: the President picks who takes the Aether effect. Walk softly: never them. When both of those far enough away walk softly,
  // it lands on nobody: the closest leader is safe all the same
  const openTo = (st, not) => { const l = SEATS.filter(x => x !== not && !tech(st, x, 'quiet')); return l.length ? l : SEATS.filter(x => x !== not); };
  function hitStep(st) {
    const H = st.hit, f = foes(st, H.who), others = f.filter(x => !tech(st, x, 'quiet')), opts = [], n = Math.min(H.n, others.length);
    if (n >= 2) { for (let i = 0; i < others.length; i++) for (let j = i + 1; j < others.length; j++) opts.push(others[i] + '.' + others[j]); }
    else opts.push(...others);
    return { k: 'hit', who: H.who, cz: H.cz, key: H.key, id: H.id, n, cubes: H.cubes.slice(), str: H.cols.planet, cols: { planet: H.cols.planet }, why: Object.assign({}, H.why), next: strengthOf(st, 'ai'), opts };
  }
  // the bar locks once the round's work is done: nothing moves it until the next round starts
  PH.lock = st => {
    if (st.lock === st.round) return null;
    st.lockAt = st.doubt; st.lock = st.round;
    ev(st, { t: 'lock', r: st.round, doubt: st.doubt, band: band(st).id });
    log(st, `The seesaw locks at ${band(st).name}.`);
    return null;
  };
  // each leader's secret goal side, chosen after round 3 (only its owner sees it)
  PH.side = (st, s) => st.P[s].side ? null : { k: 'side', who: s, goal: st.P[s].goal, opts: ['ai', 'planet'] };
  PH.tower = st => {
    const H = st.hit;
    if (H && H.r === st.round) { if (!H.who) return null; return H.done ? replyStep(st) : hitOrTake(st); }
    st.bag = st.bag || [];
    if (st.bag.length < X.bag.draw) return null;
    const ids = [], cubes = [];
    for (let i = 0; i < X.bag.draw; i++) { const c = st.bag.splice(Math.floor(rand(st) * st.bag.length), 1)[0]; ids.push(c.id); cubes.push(c.job); st.cubesOut[c.job] = (st.cubesOut[c.job] || 0) + 1; }
    const key = evKey(cubes[0], cubes[1]), E = X.events[key], ch = chooserOf(st);
    st.hit = { r: st.round, key, id: E.id, cubes, cols: { planet: strengthOf(st, 'planet') }, why: { planet: evCols(st).why.planet }, who: ch ? ch.s : null, cz: ch ? ch.cz : null, n: E.n };
    ev(st, { t: 'draw', r: st.round, ids, cubes, key, id: E.id, name: E.name, doubt: st.doubt, seats: clone(st.cz), chooser: ch ? ch.s : null, cz: ch ? ch.cz : null, far: ch && hitStep(st).opts.length < 2 ? 1 : 0, left: st.bag.length });
    log(st, `The tower draws ${cubes.map(j => X.jobs[j].icon).join(' ')}: ${E.name}. ${ch ? `The ${X.czars[ch.cz].name}, ${st.P[ch.s].name}, hands out what comes.` : ''}`, { big: 1 });
    if (!ch) { doHit(st, null, aimList(st).slice(0, E.n)); replyStep(st); return null; }
    return hitOrTake(st);
  };
  // two leaders to hit and only two far enough away: nothing to choose, so it just lands on them
  function hitOrTake(st) { const p = hitStep(st); if (p.opts.length > 1) return p; doHit(st, null, p.opts.length ? p.opts[0].split('.') : [], p.who); return replyStep(st); }
  // the chosen take the Aether effect, at the strength the colony's Aether gives it
  function doHit(st, who, tos, far) {
    const H = st.hit, E = X.events[H.key]; H.done = 1; H.to = tos.slice(); H.by = who;
    ev(st, { t: 'tevent', id: H.id, key: H.key, name: E.planet.name, cubes: H.cubes.slice(), col: 'planet', str: H.cols.planet, why: H.why.planet, chooser: who, far, cz: H.cz, to: tos.slice() });
    log(st, `${E.planet.name}: ${who ? st.P[who].name + ' hands it to ' : ''}${tos.map(x => st.P[x].name).join(' and ') || 'it passes everybody by'}.`, { big: 1 });
    for (const x of tos) if (who) rel(st, x, who, -1, `handed them ${E.planet.name}`);
    evEffect(st, H.id, 'planet', H.cols.planet, tos);
    if (who) for (const x of tos) hurtSide(st, who, x, `${fname(st, who)} handed them ${E.planet.name}`);
  }
  // then HALCYON answers the same two cubes: a bite, or a reward while the colony leans on it. The President hands out either.
  // Who has locked it out can't be picked for a bite. With no President it goes by who HALCYON likes least (or best)
  function aiPicks(st, n) {
    const l = SEATS.filter(s => !tech(st, s, 'lockout'));
    return l.sort((a, b) => st.P[a].meter - st.P[b].meter || st.prio.indexOf(a) - st.prio.indexOf(b)).slice(0, n);
  }
  CG.aiPicks = aiPicks;
  function replyStep(st) {
    const H = st.hit; if (H.answered) return null;
    const E = X.events[H.key], str = strengthOf(st, 'ai'), gift = str === 'gift' ? 1 : 0, all = aiPicks(st, SEATS.length);
    if (!H.who) { doReply(st, null, str, gift ? [SEATS.slice().sort((a, b) => st.P[b].meter - st.P[a].meter)[0]] : all.slice(0, E.n)); return null; }
    const who = gift ? SEATS.slice() : all.filter(s => foes(st, H.who).indexOf(s) >= 0), n = gift ? 1 : Math.min(E.n, who.length), opts = []; if (!n) { doReply(st, null, str, [], H.who); return null; }
    if (n >= 2) { for (let i = 0; i < who.length; i++) for (let j = i + 1; j < who.length; j++) opts.push(who[i] + '.' + who[j]); } else opts.push(...who);
    if (!gift && opts.length === 1) { doReply(st, null, str, opts[0].split('.'), H.who); return null; }
    return { k: 'reply', who: H.who, cz: H.cz, key: H.key, id: H.id, cubes: H.cubes.slice(), gift, n, str, why: evCols(st).why.ai, opts };
  }
  function doReply(st, who, str, tos, far) {
    const H = st.hit, E = X.events[H.key], why = evCols(st).why.ai; H.answered = 1; H.by = who;
    if (!tos.length) { ev(st, { t: 'answer2', none: 1, str, why, far }); return; }
    const by = who ? fname(st, who) + ' hands it to ' : '', names = tos.map(x => fname(st, x)).join(' and ');
    if (str === 'gift') {
      ev(st, { t: 'answer2', gift: 'metal', n: X.lean.reward, str, why, to: tos.slice(), chooser: who }); log(st, `HALCYON rewards those who trust it with ${X.lean.reward} metal. ${by}${names}.`, { big: 1 });
      stash(st, tos[0], 'metal', X.lean.reward, 'HALCYON\'s reward'); if (who && who !== tos[0]) rel(st, tos[0], who, 1, 'gave them HALCYON\'s reward'); if (who === tos[0]) greed(st, who, 'kept HALCYON\'s reward'); return;
    }
    H.cols.ai = str; H.aiTo = tos.slice();
    ev(st, { t: 'answer2', id: H.id, key: H.key, name: E.ai.name, str, why, to: tos.slice(), chooser: who, far });
    log(st, `HALCYON answers with ${E.ai.name}. ${by}${names}.`, { big: 1 });
    for (const x of tos) if (who) rel(st, x, who, -1, `handed them ${E.ai.name}`);
    evEffect(st, H.id, 'ai', str, tos);
    if (who) for (const x of tos) hurtSide(st, who, x, `${fname(st, who)} handed them ${E.ai.name}`);
  }
  // what one side does to the chosen
  function evEffect(st, id, col, str, tos) {
    const m = X.bag.mult[str] || 1, sc = n => Math.max(1, Math.round(n * m)), R = st.round + 1, name = X.events[evKey(...st.hit.cubes)][col].name;
    const hits = st.hits = st.hits || [];
    const fx = (s, what, o) => ev(st, Object.assign({ t: 'hitfx', s, what, id, col }, o || {}));
    const potLoss = (k, n) => -potMove(st, k, -n, name + ' (the Volcano)', 'volcano');
    const take = (s, k, n) => { const got = Math.min(n, st.P[s].stash[k] || 0); if (got) stash(st, s, k, -got, name + ' (the tower)'); fx(s, k, { n: got }); return got; };
    const darkB = (s, f, n) => {
      const bs = blds(st, s).filter(b => col !== 'planet' || !shielded(st, s, b)).filter(f || (() => true)).sort((a, b) => outBase(b.id) - outBase(a.id) || (a.iid < b.iid ? -1 : 1)).slice(0, n);
      for (const b of bs) { b.dark = Math.max(b.dark, R); ev(st, { t: 'dark', s, iid: b.iid, why: 'tower' }); fx(s, 'dark', { iid: b.iid }); }
      if (!bs.length) fx(s, 'spared', { n: 0 });
    };
    // the President's leader's own side is spared while there is anybody else to take it; if not, they are hurt and turn away
    const by = st.hit.by, chose = by || st.hit.who, mine = chose && sideOf(st, chose), own = c => (c.loyal === mine ? 1 : 0);
    const hurtN = (s, n) => { const cs = awake(st, s).filter(c => c.health === 2).sort((a, b) => own(a) - own(b) || a.skill - b.skill || (a.id < b.id ? -1 : 1)).slice(0, n); for (const c of cs) { hurt(st, c.id); fx(s, 'hurt', { cid: c.id }); if (c.loyal === mine) turnAway(st, by, c); } if (!cs.length) fx(s, 'spared', { n: 0 }); };
    const confine = (s, n) => { const cs = awake(st, s).filter(c => c.health === 2).sort((a, b) => own(a) - own(b) || b.skill - a.skill || (a.id < b.id ? -1 : 1)).slice(0, n); for (const c of cs) { c.rest = Math.max(c.rest || 0, R); fx(s, 'confined', { cid: c.id }); if (c.loyal === mine) turnAway(st, by, c); } if (!cs.length) fx(s, 'spared', { n: 0 }); };
    const aeth = (s, n) => { addAeth(st, s, dirtiest(st, s), n, 'planet'); fx(s, 'aether', { n }); };
    const line = l => b => B[b.id].line === l;
    if (id === 'curfew') for (const s of tos) col === 'ai' ? confine(s, sc(1)) : hurtN(s, sc(1));
    if (id === 'overgrowth') {
      if (col === 'ai') { potLoss('food', sc(3)); for (const s of tos) take(s, 'food', sc(2)); }
      else { hits.push({ r: R, k: 'farm', n: 1 }); for (const s of tos) { hits.push({ r: R, k: 'farm0', s }); fx(s, 'blight'); } }
    }
    if (id === 'gridlock') {
      if (col === 'ai') { potLoss('energy', sc(3)); for (const s of tos) darkB(s, null, sc(1)); }
      else { hits.push({ r: R, k: 'power', n: 1 }); for (const s of tos) take(s, 'energy', sc(2)); }
    }
    if (id === 'rumble') {
      if (col === 'ai') { hits.push({ r: R, k: 'quota', n: sc(2) }); for (const s of tos) { if (!take(s, 'metal', sc(2))) take(s, 'food', sc(2)); } }
      else { hits.push({ r: R, k: 'holeShut', n: 1 }); for (const s of tos) aeth(s, sc(2)); }
    }
    if (id === 'requisition') {
      if (col === 'ai') for (const s of tos) { potMove(st, 'food', take(s, 'food', sc(2)), name + ' (the Volcano)', 'volcano', s); potMove(st, 'metal', take(s, 'metal', sc(1)), name + ' (the Volcano)', 'volcano', s); }
      else for (const s of tos) { darkB(s, line('food'), 1); take(s, 'food', sc(3)); }
    }
    if (id === 'lockdown') {
      if (col === 'ai') for (const s of tos) { hits.push({ r: R, k: 'nosol', s }); fx(s, 'lockdown'); }
      else for (const s of tos) darkB(s, null, sc(1));
    }
    if (id === 'conscription') {
      if (col === 'ai') for (const s of tos) { hits.push({ r: R, k: 'conscript', s, n: sc(1) }); fx(s, 'conscript', { n: sc(1) }); }
      else {
        for (const x of SEATS) if (tos.indexOf(x) < 0 && Object.values(st.plan[x] || {}).some(t => /^m:/.test(t) && (mdef(t.slice(2)) || {}).job === 'miner')) hurtN(x, 1);
        for (const s of tos) hurtN(s, sc(2));
      }
    }
    if (id === 'brownout') {
      if (col === 'ai') { potLoss('o2', sc(2)); for (const s of tos) { take(s, 'o2', sc(1)); take(s, 'food', sc(1)); } }
      else for (const s of tos) { hits.push({ r: R, k: 'frost', s, n: 1 }); fx(s, 'frost'); }
    }
    if (id === 'spoiled') {
      if (col === 'ai') for (const s of tos) for (let i = 0; i < sc(1); i++) {
        const p = st.P[s]; let cell = -1;
        for (let k = N * N - 1; k >= 0; k--) if (p.open[k] && !occupant(st, s, k % N, Math.floor(k / N))) { cell = k; break; }
        if (cell >= 0) { p.open[cell] = 0; ev(st, { t: 'claim', s, cell }); fx(s, 'plot', { cell }); }
        else if (p.plots > 0) { p.plots--; fx(s, 'plot', { cell: null }); }
        else fx(s, 'spared', { n: 0 });
      }
      else { for (const x of SEATS) aeth(x, sc(1)); for (const s of tos) aeth(s, sc(2)); }
    }
    if (id === 'overload') {
      if (col === 'ai') { potLoss('metal', sc(3)); for (const s of tos) darkB(s, b => !!B[b.id].make.metal, 1); }
      else { for (const x of SEATS) aeth(x, sc(1)); for (const s of tos) darkB(s, line('energy'), 1); }
    }
  }

  function leanOf(st, s) { const v = st.P[s].tr, m = Math.max(...TR.map(k => v[k])), t = TR.filter(k => v[k] === m); return t.length === 1 ? t[0] : null; } // the side that trusts a leader most
  CG.leanOf = leanOf;
  // before an election each leader puts up one of their own people for every side they have somebody on, all at the same time. Nobody sees whom until the count
  PH.nominate = (st, s) => { const up = st.flags.put = st.flags.put || {}, opts = {}; for (const c of awake(st, s)) (opts[c.loyal] = opts[c.loyal] || []).push(c.id); return up[s] || !Object.keys(opts).length ? null : { k: 'nominate', who: s, opts }; };
  // elections: the person closest to the most people wins. The leader they live with is President, and passes a law of the winner's side
  PH.election = st => {
    if (st.flags.elected) return st.flags.lawDone ? null : { k: 'law', who: st.cz.president, opts: st.flags.lawOpts };
    // the vote is held in the open: every ballot is known afterwards, and so is where everybody stands
    const B = ballot(st, null, st.flags.put), { fac, pres, tie, run } = B, old = st.ruling, jim = B.name || fname(st, pres), vt = B.stages.length ? B.stages[B.stages.length - 1].votes[B.win] : 0;
    for (const v of B.book) { st.col[v.id].lk = true; st.col[v.id].guess = st.col[v.id].loyal; }
    const was = st.cz.president || null;
    st.ruling = fac; st.cz.president = pres; st.flags.elected = 1;
    st.ran = {}; for (const c of run) (st.ran[c.s] = st.ran[c.s] || {})[c.k] = c.cid;
    st.pres = B.win ? { cid: B.win, s: pres, name: jim, r: st.round, line: B.rank.map(id => { const c = run.find(x => x.cid === id); return { s: c.s, cid: id, name: c.name }; }) } : null;
    st.vote = B.win ? { r: st.round, run, stages: B.stages, rank: B.rank, win: B.win, name: jim, s: pres } : null; // the last vote, to look back at
    if (st.rel) for (const a of Object.keys(st.rel)) for (const b of Object.keys(st.rel[a])) st.rel[a][b] = Math.trunc(st.rel[a][b] / 2); // old grudges fade
    { const why = `${jim} won the election, with ${vt} votes in the final${tie ? '. ' + tie.text : ''}`;
      ev(st, { t: 'czar', cz: 'president', s: pres, from: was, how: 'elected', why }); czWhy(st, 'president', pres, why, 'elected'); }
    // three of that side's laws: the ones passed least so far, in the book's order
    { const n = id => st.stats.laws.filter(x => x === id).length, l = X.laws[fac].map(x => x.id); st.flags.lawOpts = l.slice().sort((a, b) => n(a) - n(b) || l.indexOf(a) - l.indexOf(b)).slice(0, 3); }
    const moved = aftermath(st, B, old); for (const s of SEATS) { st.P[s].greed = 0; st.P[s].greedWhy = []; }
    ev(st, Object.assign({ t: 'election', why: (st.czWhy.president || {}).why, fac, s: pres, votes: B.votes, run, stages: B.stages, rank: B.rank, win: B.win, name: jim, book: B.book, greed: B.greed, moved }, tie ? { tie } : {}));
    log(st, `Election: ${jim}, from ${st.P[pres].name}'s colony, wins the final with ${vt} votes (${run.length} people ran${tie ? '; ' + tie.text : ''}) and becomes President. ${X.tracks[fac].name} rules.`, { big: 1, s: pres });
    return { k: 'law', who: pres, opts: st.flags.lawOpts };
  };
  PH.seats = st => {
    const n = heir(st); if (n) { const from = st.cz.president, old = st.pres.name; st.pres = Object.assign({}, st.pres, { cid: n.cid, s: n.s, name: n.name }); st.cz.president = n.s; const why = `President ${old} died, and ${n.name} came next in the vote`; log(st, `${why}. ${fname(st, n.s)} has the President now.`, { big: 1, s: n.s }); if (from !== n.s) ev(st, { t: 'czar', cz: 'president', s: n.s, from, how: 'heir', why }); czWhy(st, 'president', n.s, why, 'heir'); }
    if (!st.cz.president) { st.cz.president = st.prio[0]; const why = 'took the chair: first in the seat order, with no election held'; ev(st, { t: 'czar', cz: 'president', s: st.prio[0], from: null, how: 'first', why }); czWhy(st, 'president', st.prio[0], why, 'first'); } fillSeats(st); return null; };

  // the AI's private order to the Systems Admin
  PH.order = st => {
    const adm = st.cz.admin;
    if (!adm) return null;
    if (!st.order) {
      const w = Object.assign({}, X.secrets[st.secret].orders);
      const guests = Object.values(st.col).filter(c => c.guest && c.state === 'awake' && !c.quar && c.guest >= st.round - 2);
      if (!guests.length || lawIs(st, 'opendoors')) delete w.quarantine;
      const rivals = SEATS.filter(s => s !== adm), safe = rivals.filter(s => !tech(st, s, 'lockout'));
      if (!safe.length) { delete w.switch; delete w.ration; }
      const critic = (safe.length ? safe : rivals).slice().sort((a, b) => st.P[a].meter - st.P[b].meter || st.prio.indexOf(a) - st.prio.indexOf(b))[0];
      const id = wpick(st, w);
      const o = { id, admin: adm, answer: null };
      if (id === 'ration' || id === 'switch') o.target = critic;
      if (id === 'switch') { const cl = blds(st, critic).filter(b => B[b.id].kind === 'clean').sort((a, b) => outBase(b.id) - outBase(a.id)); const any = blds(st, critic); const b = cl[0] || any[0]; if (!b) { o.id = 'core'; delete o.target; } else o.iid = b.iid; }
      if (id === 'quarantine') o.target = guests[0].owner;
      st.order = o;
      ev(st, { t: 'order', s: adm });
    }
    if (st.order.answer) return null;
    return { k: 'order', who: adm };
  };
  CG.orderText = function (st, o, which) {
    const d = X.orders[o.id]; let t = which === 'change' ? d.change : which === 'pub' ? d.pub : which === 'why' ? d.why : d.text;
    return t.replace(/\{p\}/g, o.target ? fname(st, o.target) : '').replace(/\{b\}/g, o.iid && st.B[o.iid] ? B[st.B[o.iid].id].short : 'building').replace(/\{n\}/g, o.n == null ? '' : o.n);
  };
  function doOrder(st, a) {
    const o = st.order, s = o.admin, p = st.P[s];
    o.answer = a.choice;
    const soft = a.choice === 'change';
    if (a.choice === 'obey' || soft) {
      if (o.id === 'core') { o.n = Math.min(st.pot.metal, soft ? 1 : 3); potMove(st, 'metal', -o.n, 'sent to HALCYON\'s core on its order', 'order', s); st.coreFed = (st.coreFed || 0) + o.n; }
      if (o.id === 'divert') { o.n = Math.min(st.pot.energy, soft ? 1 : 3); potMove(st, 'energy', -o.n, 'power sent below on HALCYON\'s order', 'order', s); st.drunk += o.n; }
      if (o.id === 'ration') { const t = st.P[o.target]; o.n = soft ? 1 : 2; const take = lawIs(st, 'sealed') ? 0 : Math.min(t.stash.food, o.n); stash(st, o.target, 'food', -take, 'the Admin cut your rations on the AI\'s order'); uses(st, o.target, 'food', o.n - take, 'cut'); }
      if (o.id === 'bait') { st.flags.bait = soft ? 1 : 2; }
      if (o.id === 'switch') { const b = st.B[o.iid]; if (b) { if (soft) b.half = st.round; else b.dark = Math.max(b.dark, st.round); ev(st, { t: 'dark', s: b.owner, iid: b.iid, why: 'order' }); } }
      if (o.id === 'quarantine') for (const c of Object.values(st.col)) if (c.guest && c.owner === o.target && c.state === 'awake') { c.quar = st.round + (soft ? 0 : 1); unassign(st, c); }
      const pub = CG.orderText(st, o, 'pub'); if (pub) log(st, pub, { s });
    }
    if (a.choice === 'obey') { meter(st, s, 1, 'obeyed'); doubt(st, -1, s, 'an order obeyed'); p.rec.obey++; }
    if (soft) p.rec.change++;
    if (a.choice === 'defy') { meter(st, s, lawIs(st, 'oath') ? -2 : -1, 'defied'); doubt(st, 1, s, 'an order ignored'); p.rec.defy++; devoutReport(st, s); log(st, 'The Admin quietly ignores an order.', { s }); }
    if (a.choice === 'expose') {
      meter(st, s, lawIs(st, 'oath') ? -3 : -2, 'exposed');
      doubt(st, 2, s, 'an order exposed'); p.rec.expose++; st.stats.exposed++; devoutReport(st, s);
      log(st, `${p.name} exposes the AI's order to the colony: "${CG.orderText(st, o)}"`, { s, big: 1 });
      ev(st, { t: 'expose', s, text: CG.orderText(st, o) });
    }
    ev(st, { t: 'answer', s, choice: a.choice });
  }
  function devoutReport(st, s) {
    const d = awake(st, s).find(c => c.trait === 'devout');
    if (d) { meter(st, s, -1, 'reported'); if (!d.tk) { d.tk = true; ev(st, { t: 'trait', s, cid: d.id }); log(st, `${d.name} is Devout, and tells the AI everything.`, { s }); } }
  }

  // ---------- 2. work: the job board ----------
  const byFac = f => X.missions.filter(m => m.fac === f);
  const mdef = id => X.missions.find(m => m.id === id);
  CG.mdef = mdef;
  // the eight locations: every one runs each round; the Hole's mission is its current level
  function locMission(st, loc) { return loc === 'hole' ? 'Lh' + Math.min(3, st.hole || 1) : X.locs[loc].mid; }
  CG.locMission = locMission;
  // the location the AI wants (its secret's faction; the Hole for the bait), turning between the faction's two places
  function aiLoc(st, ws, k) {
    if (ws === 'hole') return locMission(st, 'hole');
    const ls = X.LOCS.filter(l => X.jobs[X.locs[l].job].fac === ws);
    return locMission(st, ls[((k || 0) % ls.length + ls.length) % ls.length]);
  }
  PH.board = st => {
    const r = st.round, shut = hitOn(st, 'holeShut'), out = X.LOCS.filter(l => !(shut && l === 'hole')).map(l => locMission(st, l)); // a Cave-in shuts the Hole
    st.board = out; st.run = out.slice(); st.trips = []; st.voted = []; st.miss = {};
    if (!st.reckoned) {
      const ws = { hunger: ['zenith', 'forge'], loop: ['zenith', 'hole'], bait: ['hole', 'zenith'], seed: ['forge', 'zenith'] }[st.secret];
      st.recAI = aiLoc(st, ws[0] === 'hole' && shut ? ws[1] : ws[0], r + st.seed);
      st.lastAI = { r, mid: st.recAI, n: 0 };
      log(st, `The Admin announces the AI's recommendation: ${mdef(st.recAI).name}.`);
    }
    st.forced = []; // every location runs, so nothing needs forcing (the Pit Boss's pick is gone)
    return null;
  };
  // the deal: one of each card (X.cards), shuffled; each leader gets X.draft.hand. A card: a place (its colour), a push
  // on the seesaw and an extra (the card's id names it in X.cards)
  const cardDef = id => X.cards.find(c => c.id === id);
  CG.cardDef = cardDef;
  PH.deal = st => {
    if (st.draft && st.draft.r === st.round) return null;
    const deck = X.cards.filter(c => !(X.ends(c).indexOf('hole') >= 0 && hitOn(st, 'holeShut'))).map(c => ({ id: c.id, loc: c.loc, job: c.job }));
    shuffle(st, deck);
    const hands = {}, played = {}; for (const s of SEATS) { hands[s] = deck.splice(0, X.draft.hand); played[s] = []; }
    st.draft = { r: st.round, hands, pend: {}, played, disc: [], pass: 1, forced: {} };
    st.tower = [];
    // Devoted: HALCYON takes your two best specialists for its mission. Conscription (the Volcano): it takes the one it named
    for (const s of SEATS) {
      const fc = st.draft.forced[s] = {};
      if (st.reckoned || !st.recAI || st.run.indexOf(st.recAI) < 0 || tech(st, s, 'lockout')) continue;
      const n = (aiZone(st, s) === 'devoted' ? 2 : 0) + hitOn(st, 'conscript', s); if (!n) continue;
      const best = awake(st, s).filter(c => canWork(st, c) && c.spec !== 'civilian').sort((a, b) => b.skill - a.skill || (a.id < b.id ? -1 : 1)).slice(0, n);
      for (const c of best) fc[c.id] = st.recAI;
      if (best.length) ev(st, { t: 'taken', s, cids: best.map(c => c.id), mid: st.recAI });
    }
    ev(st, { t: 'deal', r: st.round });
    return null;
  };
  const nextSeat = s => SEATS[(SEATS.indexOf(s) + 1) % SEATS.length];
  CG.nextSeat = nextSeat;
  PH.draft = (st, arg) => {
    const [p, s] = arg.split(','), d = st.draft;
    if (!d || d.pend[s] || !(d.hands[s] || []).length) return null;
    return { k: 'draft', who: s, pass: +p, to: nextSeat(s), of: X.draft.plays };
  };
  // everyone has played: the plays are shown and go into the tower, and each hand passes to the next seat; after the
  // last pass the card left in each hand is thrown out
  PH.pass = (st, arg) => {
    const p = +arg, d = st.draft; if (!d || d.pass !== p) return null;
    const shown = [];
    for (const s of SEATS) {
      const c = d.pend[s]; if (!c) continue;
      d.hands[s] = d.hands[s].filter(x => x.id !== c.id);
      const t = { s, id: c.id, loc: c.loc, job: c.job, p };
      st.tower.push(t); d.played[s].push(t); shown.push(t);
      (st.bag = st.bag || []).push({ id: 'q' + (st.nQ = (st.nQ || 0) + 1), job: c.job, s, r: st.round }); // a cube of its colour into the tower
    }
    const hs = {}; for (const s of SEATS) hs[nextSeat(s)] = d.hands[s];
    d.hands = hs; d.pend = {}; d.pass = p + 1;
    if (p >= X.draft.plays) for (const s of SEATS) { d.disc.push(...d.hands[s]); d.hands[s] = []; }
    ev(st, { t: 'reveal', p, plays: shown });
    log(st, `Draft ${p}: ${shown.map(t => `${st.P[t.s].name} ${X.jobs[t.job].icon} ${(cardDef(t.id) || {}).name || X.locs[t.loc].name}`).join(', ')}.`);
    // each card's push moves the seesaw when it is played, whatever happens at its place
    for (const t of shown) { const cd = cardDef(t.id); if (cd && cd.push) doubt(st, cd.push === 'ai' ? -1 : 1, t.s, `${st.P[t.s].name} played ${cd.name}`, { card: cd.id }); }
    return null;
  };
  PH.recommend = st => {
    const pr = st.cz.president; if (!pr || st.recPres) return null;
    return { k: 'recommend', who: pr, opts: st.board.filter(m => m !== st.recAI) };
  };
  // ---------- after the draft: what each mission needs, who gets it, and which missions go ----------
  // supplies go out in packs: one pack is 1 food and 1 water, and feeds X.need.per people (one less under Rationing)
  const packFeeds = st => X.need.per - (lawIs(st, 'ration') ? 1 : 0);
  const missionNeed = (st, mid, n) => Math.ceil(n / packFeeds(st));
  CG.packFeeds = packFeeds; CG.missionNeed = missionNeed;
  // the places with votes (cards played there), most votes first: { mid, by: [seat, ...] }
  CG.votes2 = st => { const v = {}; for (const t of st.tower || []) { const m = locMission(st, t.loc); (v[m] = v[m] || []).push(t.s); } return st.run.filter(m => v[m]).map(m => ({ mid: m, by: v[m] })).sort((a, b) => b.by.length - a.by.length); };
  PH.votes = st => { st.miss = {}; st.sup = null; st.commit = {}; st.trips = []; st.voted = CG.votes2(st); ev(st, { t: 'votes', list: clone(st.voted) }); return null; };
  // what one person adds to their leader's group on a trip
  CG.strength = (st, c, mid) => { const m = mdef(mid), S2 = X.strength; return c.spec === 'civilian' ? S2.regular : c.spec === m.job || (c.spec === 'scientist' && (m.research || (st.recAI === mid && !st.reckoned))) ? S2.right : S2.job; };
  // null, or why this person can't go on a trip
  function goWhy(st, s, c) {
    if (!c || c.owner !== s) return 'not your colonist';
    if (!canWork(st, c)) return `${c.name} cannot work this round`;
    if (!CG.mayGo(st, c)) return 'Lockdown: your Soldiers stay in this round';
    if (((st.draft.forced || {})[s] || {})[c.id]) return `HALCYON has taken ${c.name} for its own trip`;
    return null;
  }
  CG.goWhy = goWhy;
  // the Czar who does a job, or the President when the seat is empty
  function doer(st, cz) { if (st.cz[cz]) return { s: st.cz[cz], cz }; return st.cz.president ? { s: st.cz.president, cz: 'president' } : null; }
  CG.doer = doer;
  // HALCYON's own trip goes whether it has votes or not, if it took somebody for it
  const forcedTrip = st => SEATS.some(s => Object.keys(st.draft.forced[s] || {}).length) ? st.recAI : null;
  // the Supply Czar says which places get supplies, and how many packs. Always asked, even with an empty pot
  PH.supply = st => {
    if (st.sup) return null;
    const mids = st.voted.map(v => v.mid), f = forcedTrip(st), d = doer(st, 'supply'), max = Math.min(st.pot.food, st.pot.o2); if (f && mids.indexOf(f) < 0) mids.push(f);
    if (!d) { setSupply(st, null, null, Object.fromEntries(mids.slice(0, X.trips).map(m => [m, Math.floor(max / 2 / Math.min(X.trips, mids.length))]))); return null; }
    return { k: 'supply', who: d.s, cz: d.cz, mids, max, food: st.pot.food, o2: st.pot.o2 };
  };
  function setSupply(st, who, cz, give) { const g = {}; for (const m of Object.keys(give)) if (give[m] > 0) g[m] = give[m]; st.sup = { by: who, cz, was: g, give: clone(g), all: Object.values(g).reduce((a, b) => a + b, 0), max: Math.min(st.pot.food, st.pot.o2) }; }
  PH.pledged = st => {
    const S = st.sup, N = m => X.locs[mdef(m).loc].name; ev(st, { t: 'pledged', s: S.by, cz: S.cz, give: clone(S.was), all: S.all, max: S.max });
    // leaders whose places got nothing hold it against the Supply Czar, but not for an empty pot
    if (S.by && S.all < S.max) for (const s of SEATS) if (s !== S.by) { const mine = st.voted.filter(v => v.by.indexOf(s) >= 0); if (mine.length && !mine.some(v => S.was[v.mid])) rel(st, s, S.by, -1, 'sent supplies to none of the places they voted for'); }
    log(st, S.all ? `Supplies: ${Object.keys(S.was).map(m => `${N(m)} ${S.was[m]}`).join(', ')}.` : 'The trips get no supplies.', { s: S.by });
    return null;
  };
  // the Mission Czar announces the trips: up to X.trips of the places with votes. They can't move supplies.
  // A trip announced with none is on them; when no place got any they may announce no trips at all.
  // Whoever HALCYON took goes on its own trip anyway
  PH.announce = st => {
    if (st.ann && st.ann.r === st.round) return null;
    const d = doer(st, 'pitboss'), l = st.voted.map(v => v.mid);
    if (!d) { announce(st, null, null, l.slice(0, X.trips)); return null; }
    return { k: 'announce', who: d.s, cz: d.cz, mids: l, max: Math.min(X.trips, l.length), min: l.some(m => st.sup.was[m]) ? 1 : 0, give: clone(st.sup.was), all: st.sup.all };
  };
  function announce(st, who, cz, mids) {
    const pick = st.voted.filter(v => mids.indexOf(v.mid) >= 0), out = st.voted.filter(v => mids.indexOf(v.mid) < 0), n = v => X.locs[mdef(v.mid).loc].name, S = st.sup;
    st.trips = pick.map(v => v.mid); st.ann = { r: st.round, by: who, cz, list: st.trips.slice() };
    const f = forcedTrip(st); if (f && st.trips.indexOf(f) < 0) st.trips.push(f);
    S.give = {}; for (const m of st.trips) { if (S.was[m] > 0) S.give[m] = S.was[m]; }
    // an override: a trip sent that got no supplies. Whatever comes of it is the Mission Czar's doing
    S.dry = who ? pick.map(v => v.mid).filter(m => !S.was[m]) : [];
    st.stats.stopped += out.length;
    if (who) for (const s of SEATS) if (s !== who && !pick.some(v => v.by.indexOf(s) >= 0)) rel(st, s, who, -1, 'announced none of the places they voted for');
    ev(st, { t: 'announced', s: who, cz, trips: st.trips.slice(), out: out.map(v => v.mid), give: clone(S.give), dry: S.dry.slice() });
    log(st, `The trips: ${st.trips.map(m => X.locs[mdef(m).loc].name).join(', ') || 'none this round'}.${out.length ? ` Not going: ${out.map(n).join(', ')}.` : ''}${S.dry.length ? ` ${fname(st, who)} sends ${S.dry.map(m => X.locs[mdef(m).loc].name).join(' and ')} with no supplies.` : ''}`, { big: 1 });
  }
  // everybody gives all their people a job in one go: on a trip, at a building, learning, or resting
  const forcedOf = (st, s) => { const o = {}, f = (st.draft.forced || {})[s] || {}; for (const c of Object.keys(f)) if (st.col[c] && canWork(st, st.col[c])) o[c] = 'm:' + f[c]; return o; };
  CG.forcedOf = forcedOf;
  PH.commit = (st, s) => st.commit[s] ? null : { k: 'commit', who: s, mids: st.trips.slice(), give: clone(st.sup.give), forced: forcedOf(st, s) };
  // everybody's people are shown, and each trip eats from its own packs (only those it needs leave the pot). A pack
  // feeds packFeeds people, the strongest first; whoever is left goes hungry
  PH.muster = st => {
    if (st.flags.muster) return null; st.flags.muster = 1;
    const per = packFeeds(st);
    for (const mid of st.trips) {
      const crew = []; for (const s of SEATS) for (const c of Object.keys(st.plan[s] || {})) if (st.plan[s][c] === 'm:' + mid) crew.push(c);
      if (!crew.length) continue;
      const need = missionNeed(st, mid, crew.length), had = (st.sup.give || {})[mid] || 0, got = Math.min(need, had, st.pot.food, st.pot.o2), m = mdef(mid);
      const eat = crew.slice().sort((a, b) => fit(st, st.col[b], m) - fit(st, st.col[a], m)), hungry = eat.slice(got * per);
      for (const k of ['food', 'o2']) if (got) { potMove(st, k, -got, `sent with the trip to ${X.locs[m.loc].name}`, 'trips'); for (let i = 0; i < got; i++) { const p = st.P[st.col[crew[i % crew.length]].owner]; p.use[k]++; p.paid[k]++; } } // whose crew ate it
      st.miss[mid] = { mid, crew, need, had, got, hungry, go: 1 };
    }
    const l = st.trips.filter(mid => st.miss[mid]);
    ev(st, { t: 'muster', list: l.map(mid => { const M = st.miss[mid]; return { mid, crew: M.crew.slice(), need: M.need, had: M.had, got: M.got, hungry: M.hungry.slice() }; }) });
    log(st, `Sent: ${l.map(mid => `${X.locs[mdef(mid).loc].name} ${st.miss[mid].crew.length}${st.miss[mid].hungry.length ? ` (${st.miss[mid].hungry.length} hungry)` : ''}`).join(', ') || 'nobody'}.`);
    return null;
  };
  // the danger hungry people add: X.lack.some, or X.lack.all when nobody on the trip ate
  const hungerDanger = (hungry, n) => !hungry ? 0 : hungry >= n ? X.lack.all : X.lack.some;
  CG.hungerDanger = hungerDanger;
  // why a failed trip failed, and whose fault it is. Announced with no supplies: the Mission Czar's, always. Would it have
  // worked with everybody fed? Then hunger did it: the crowd's fault if more came than were fed; the Supply Czar's if
  // they kept back supplies the pot had; nobody's if the pot was empty.
  // If not: a bad throw, or too few or too weak
  function faultOf(st, M, E) {
    const S = st.sup, mid = M.mid; if (E.ok) return {};
    if (!(st.ann && st.ann.list && st.ann.list.indexOf(mid) >= 0 && st.voted.some(v => v.mid === mid))) return { fault: 'halcyon' }; // nobody announced it
    if (st.ann.by && S.dry.indexOf(mid) >= 0) return { fault: 'mission', who: st.ann.by };
    if (M.hungry.length && E.sum + X.lack.dice * M.hungry.length >= E.tg) {
      const per = packFeeds(st);
      if (M.had && M.had * per < M.crew.length) return { fault: 'crowd' };
      if (S.by && S.max > S.all) return { fault: 'supply', who: S.by };
      return { fault: 'empty' };
    }
    const avg = E.sum - E.rolls.reduce((a, r) => a + r.d, 0) - E.extra.reduce((a, r) => a + r.d, 0) + 3.5 * (E.rolls.length + E.extra.length);
    return { fault: avg >= E.tg ? 'dice' : M.crew.length <= 3 ? 'few' : 'weak' };
  }
  // after the results: one report for everybody. When more than half of the trips failed, the Mission Czar loses the seat
  PH.report = st => {
    if (st.report) return null;
    const rows = (st.tripRows || []).filter(r => r.r === st.round), fail = rows.filter(r => !r.ok).length; if (!rows.length) { st.report = { rows: [] }; return null; }
    // HALCYON's own trip, when nobody announced it, is not the Mission Czar's doing
    const his = rows.filter(r => !r.halcyon), hf = his.filter(r => !r.ok).length, lost = hf * 2 > his.length && st.cz.pitboss ? st.cz.pitboss : null;
    if (lost) st.crisis.pitboss = `${hf} of the ${his.length} trips failed`;
    st.report = { rows: rows.map(({ r, ...x }) => x), went: rows.length, fail, lost };
    ev(st, Object.assign({ t: 'tripreport' }, clone(st.report)));
    // those sent out hungry hold it against whoever's fault it was
    const cross = {}; for (const r of rows) if (r.who) for (const s of r.seats) if (s !== r.who && !cross[s + r.who]) { cross[s + r.who] = 1; rel(st, s, r.who, -1, r.fault === 'mission' ? 'sent their trip with no supplies, and it failed' : 'kept back supplies, and their trip failed'); }
    log(st, `${rows.length - fail} of ${rows.length} trips worked.${lost ? ` ${fname(st, lost)} loses the Mission Czar's seat: most trips failed.` : ''}`, { big: 1 });
    return null;
  };
  const uniq = a => a.filter((x, i) => a.indexOf(x) === i);

  // who may do what this round
  function canWork(st, c) { return c.state === 'awake' && c.health === 2 && c.rest < st.round && !(c.quar >= st.round); }
  CG.canWork = canWork;
  // the people of s who are out on a trip: { person: 'm:mission' }
  function outOf(st, s) { const o = {}; for (const mid of Object.keys(st.miss || {})) if (st.miss[mid].go) for (const cid of st.miss[mid].crew) if (st.col[cid] && st.col[cid].owner === s) o[cid] = 'm:' + mid; return o; }
  CG.outOf = outOf;
  // a building teaches one person a round (two with Training manuals) one of the jobs it uses; they don't work meanwhile
  const teaches = (st, s) => tech(st, s, 'manuals') ? 2 : 1;
  CG.teaches = teaches;
  function trainWhy(st, s, c, b, spec) {
    if (!b || b.owner !== s) return 'not your building';
    if (isDark(st, b)) return `${B[b.id].short} is dark this round`;
    if (B[b.id].slots.indexOf(spec) < 0) return `the ${B[b.id].short} teaches ${uniq(B[b.id].slots).map(x => X.specs[x].name).join(' or ')}`;
    if (c.spec === spec && c.skill >= 3) return `${c.name} is a Master already`;
    return null;
  }
  CG.trainWhy = trainWhy;
  function validPlan(st, s, plan, forced) {
    const used = {};
    for (const cid of Object.keys(plan)) {
      const c = st.col[cid], t = plan[cid];
      if (!c || c.owner !== s) return 'not your colonist';
      if (t === 'rest') continue; if (typeof t !== 'string') return 'bad job';
      if (!canWork(st, c)) return `${c.name} cannot work this round`;
      if (/^b:/.test(t)) {
        const b = st.B[t.slice(2)];
        if (!b || b.owner !== s) return 'not your building';
        if (isDark(st, b)) return `${B[b.id].short} is dark this round`;
        used[b.iid] = (used[b.iid] || 0) + 1;
        if (used[b.iid] > B[b.id].slots.length) return `${B[b.id].short} has only ${B[b.id].slots.length} places`;
      } else if (/^t:/.test(t)) {
        const [, iid, spec] = t.split(':'), b = st.B[iid], w = trainWhy(st, s, c, b, spec); if (w) return w;
        used['t' + iid] = (used['t' + iid] || 0) + 1;
        if (used['t' + iid] > teaches(st, s)) return `the ${B[b.id].short} can teach ${teaches(st, s) > 1 ? 'two people' : 'one person'} a round`;
      } else if (/^m:/.test(t)) {
        if (forced && forced[cid]) { if (forced[cid] !== t) return `HALCYON has taken ${c.name} for its own trip`; continue; }
        if (st.trips.indexOf(t.slice(2)) < 0) return 'only the trips that were announced';
        const w = goWhy(st, s, c); if (w) return w;
      } else return 'bad job';
    }
    for (const cid of Object.keys(forced || {})) if (plan[cid] !== forced[cid]) return `HALCYON has taken ${st.col[cid].name} for its own trip`;
    if (modsFor(st, s, plan).noWaste) for (const t of Object.values(plan)) if (/^m:/.test(t) && mdef(t.slice(2)).tags.indexOf('waste') >= 0) return 'your Verdant people at the Incinerator will not work while your crew is out on a waste mission';
    return null;
  }

  // the chart lines of everyone who will work your buildings this round
  function modsFor(st, s, plan) {
    const m = { mc: [], mroll: [], mrew: [], maeth: 0, mclear: 0, noClear: 0, noWaste: 0, mfood: 0, mconv: 0, act: 0, wake: {}, eat: { o2: 0, food: 0, energy: 0 }, settA: 0, bupk: 0, lines: [] };
    for (const cid of Object.keys(plan)) {
      const t = plan[cid]; if (!/^b:/.test(t)) continue;
      const b = st.B[t.slice(2)], c = st.col[cid]; if (!b || !c) continue;
      const ln = B[b.id].lines[c.loyal]; if (!ln) continue;
      const f = ln[1]; m.lines.push({ iid: b.iid, cid, fac: c.loyal, text: ln[0] });
      if (f.mc) m.mc.push(f.mc); if (f.mroll) m.mroll.push(f.mroll); if (f.mrew) m.mrew.push(f.mrew);
      if (f.maeth) m.maeth += f.maeth; if (f.mclear) m.mclear += f.mclear; if (f.noClear) m.noClear = 1; if (f.noWaste) m.noWaste = 1;
      if (f.mfood) m.mfood += f.mfood; if (f.mconv) m.mconv += f.mconv;
      if (f.act && st.round % f.act === 0) m.act++;
      if (f.wake) for (const k of Object.keys(f.wake)) m.wake[k] = (m.wake[k] || 0) + f.wake[k];
      if (f.eat) for (const k of Object.keys(f.eat)) m.eat[k] += f.eat[k];
      if (f.settA) m.settA += f.settA; if (f.bupk) m.bupk += f.bupk;
    }
    return m;
  }
  CG.modsFor = modsFor;
  // the chart lines that change what a mission costs a leader: { res: n }, + to pay, − saved. Food, water and energy go
  // through the pot, metal through the leader's own stash
  function lineCost(st, s, mid) {
    const m = mdef(mid), out = {}, mods = st.mods[s] || modsFor(st, s, st.plan[s] || {});
    for (const c of mods.mc) { if (c.tag && m.tags.indexOf(c.tag) < 0) continue; out[c.res] = (out[c.res] || 0) + c.n; }
    return out;
  }
  CG.lineCost = lineCost;

  function unassign(st, c) { for (const b of Object.values(st.B)) { const i = b.crew.indexOf(c.id); if (i >= 0) b.crew.splice(i, 1); } if (c.job) c.job = null; }

  // ---------- 3. results ----------
  PH.resolve = st => {
    if (st.flags.resolved) return null;
    st.flags.resolved = 1;
    // staff the buildings and gather the crews
    for (const b of Object.values(st.B)) b.crew = [];
    const crews = {};
    for (const s of SEATS) {
      const plan = st.plan[s] || {};
      st.mods[s] = modsFor(st, s, plan);
      for (const cid of Object.keys(plan)) {
        const c = st.col[cid], t = plan[cid]; c.job = t;
        if (/^b:/.test(t)) st.B[t.slice(2)].crew.push(cid);
        else if (/^t:/.test(t)) st.train.push({ cid, iid: t.split(':')[1], spec: t.split(':')[2] });
        else if (/^m:/.test(t)) (crews[t.slice(2)] = crews[t.slice(2)] || []).push(cid);
      }
    }
    st.crews = crews;
    const todo = [];
    for (const mid of st.run) todo.push('mission:' + mid);
    st.todo.splice(1, 0, ...todo);
    return null;
  };
  // the place's own job gets +1 there
  const own = (c, m) => m.job ? c.spec === m.job : m.specs.indexOf(c.spec) >= 0;
  function fit(st, c, m) { return c.skill + (own(c, m) ? 1 : 0); }
  // what a person adds to their die, part by part: [what, how much]. A trait nobody has seen yet is only 'nature'
  function rollParts(st, c, m, s) {
    const l = [['skill', c.skill + (c.skill >= 3 ? 1 : 0)]], add = (k, n) => { if (n) l.push([k, n]); };
    add('job', own(c, m) ? 1 : 0);
    add('tech', tech(st, s, 'tools') ? 1 : 0);
    add('vein', m.fac === 'hole' && c.vein && c.vein === st.holeVein ? 1 : 0);
    let b = has(st, s, 'hub') ? 1 : 0; for (const r of st.mods[s].mroll) if (m.tags.indexOf(r.tag) >= 0) b += r.n;
    add('buildings', b);
    add('blueprint', (m.fac === 'surface' && perk(st, s, 'scouts')) || (m.fac === 'hole' && perk(st, s, 'lamps')) ? 1 : 0);
    let t = m.fac === 'surface' && c.trait === 'memory' ? 1 : 0;
    if (st.recAI === m.id) { if (c.trait === 'doubter') t--; if (c.trait === 'devout') t++; }
    if (c.trait === 'coward' && m.dg >= 2) t--;
    add('nature', t);
    add('core', st.core && st.core.ai === s ? 1 : 0);
    return l;
  }
  const rollBonus = (st, c, m, s) => rollParts(st, c, m, s).reduce((a, x) => a + x[1], 0);
  CG.rollBonus = rollBonus;
  PH.mission = (st, mid) => {
    const m = mdef(mid), cr = (st.crews[mid] || []).filter(cid => st.col[cid].state === 'awake');
    if (st.lastAI && st.lastAI.r === st.round && st.lastAI.mid === mid) st.lastAI.n = cr.length;
    if (!cr.length) { ev(st, { t: 'mission', mid, empty: 1 }); if (st.recAI === mid && !st.reckoned) { doubt(st, 1, null, 'nobody went on the AI\'s mission'); } return null; }
    const PL = m.loc ? pool(st, m.loc) : null; // the cards played here: their danger and protection apply before the roll
    const seats = uniq(cr.map(cid => st.col[cid].owner));
    const M = st.miss[mid] || { mid, crew: cr, hungry: [] }, hungry = M.hungry.filter(c => cr.indexOf(c) >= 0), hd = hungerDanger(hungry.length, cr.length);
    // the food and water were paid from the pot already; each leader's chart lines may add to it or save some
    for (const s of seats) {
      const cost = lineCost(st, s, mid), p = st.P[s];
      for (const k of RES3) { const n = cost[k] || 0; if (n > 0) uses(st, s, k, n, 'lines'); else if (n < 0) potMove(st, k, -n, `saved by ${fname(st, s)}'s people on ${m.name}`, 'saved', s); }
      if (cost.metal > 0) { const own = Math.min(p.stash.metal, cost.metal); stash(st, s, 'metal', -own, 'paid for ' + m.name); }
      if (cost.metal < 0) stash(st, s, 'metal', -cost.metal, 'chart line: metal saved on ' + m.name);
      if (st.mods[s].mfood && m.tags.indexOf('energy') >= 0) stash(st, s, 'food', st.mods[s].mfood, 'chart line: food back on ' + m.name);
    }
    if (m.fac === 'hole') st.holeVein = Object.keys(X.veins)[(st.round + st.seed) % 3];
    // dice
    const rolls = cr.map(cid => { const c = st.col[cid], d = d6(st), fed = rollBonus(st, c, m, c.owner), lack = hungry.indexOf(cid) >= 0 ? X.lack.dice : 0, p = rollParts(st, c, m, c.owner); return lack ? { cid, s: c.owner, d, b: fed - lack, fed, lack, p } : { cid, s: c.owner, d, b: fed, p }; });
    // Lucky Lantern: reroll the lowest die (the better of the two stands)
    for (let i = 0; i < (PL ? PL.reroll : 0); i++) { const lo = rolls.reduce((a, r) => r.d < a.d ? r : a, rolls[0]), nd = d6(st); lo.re = nd; if (nd > lo.d) lo.d = nd; }
    const extra = []; for (const s of seats) if (st.mods[s].act > 0 && !st.flags['act' + s]) { st.flags['act' + s] = 1; extra.push({ s, d: d6(st) }); }
    let md; const sum = rolls.reduce((a, r) => a + r.d + r.b, 0) + extra.reduce((a, r) => a + r.d, 0) + (md = mood(st, cr, null, m)).n;
    const hard = aiHard(st, mid) + colder(st);
    const ok = sum >= m.tg + hard, great = sum >= m.gr + hard;
    // hazard: the place's own, plus the cards' danger (Blast the Seam +1, Shore It Up −1)
    const dgBase = m.dg + (PL ? PL.danger : 0), safe = !!(PL && PL.safe);
    let dg = dgBase + (ok ? 0 : 1);
    if (m.fac === 'hole' && lawIs(st, 'overtime')) dg++;
    if (m.fac === 'hole' && st.flags.bait === 2) dg++;
    dg += hd;
    if (seats.some(s => tech(st, s, 'footing'))) dg--;
    for (const cid of cr) { const c = st.col[cid]; if (c.spec === 'soldier') dg -= has(st, c.owner, 'barracks') ? 2 : 1; }
    const devoted = !safe && !st.reckoned && st.recAI === mid ? cr.filter(cid => aiZone(st, st.col[cid].owner) === 'devoted' && (st.draft.forced[st.col[cid].owner] || {})[cid]) : [];
    const hz = d6(st), accident = !safe && hz <= dg;
    const E = { t: 'mission', mid, rolls, extra, sum, tp: [['place', m.tg], ['cold', colder(st)], ['harder', aiHard(st, mid)]].filter(x => x[1]), tg: m.tg + hard, gr: m.gr + hard, ok, great, hz, dg, dgBase, safe: safe ? 1 : 0, cards: PL ? PL.cards.map(c => c.id) : [], accident, seats, mood: md, hungry: hungry.length, need: M.need, got: M.got };
    if (hungry.length) st.stats.dry++;
    const F = faultOf(st, M, E); Object.assign(E, F); ev(st, E);
    (st.tripRows = (st.tripRows || []).filter(x => x.r === st.round)).push(Object.assign({ r: st.round, mid, ok, great, sum, tg: E.tg, n: cr.length, hungry: hungry.length, seats, math: { rolls, extra, mood: md.n, tp: E.tp } }, st.trips.indexOf(mid) >= 0 && st.voted.some(v => v.mid === mid) && st.ann && st.ann.list.indexOf(mid) >= 0 ? {} : { halcyon: 1 }, F));
    st.stats[ok ? (great ? 'great' : 'ok') : 'fail']++;
    log(st, `${m.name}: ${sum} against ${m.tg + hard}. ${great ? 'A full success!' : ok ? 'Success.' : 'Failed.'}${hungry.length ? ` ${hungry.length === cr.length ? 'All of them' : hungry.length} went hungry.` : ''}${md.clash ? ` ${md.clash.map(x => st.col[x].name.split(' ')[0]).join(' and ')} would not work together (${md.crew}).` : md.crew < 0 ? ` The crew argued (${md.crew}).` : md.crew ? ` They got along (+${md.crew}).` : ''}${md.zeal ? ` Zealots ${md.zeal > 0 ? 'gave it everything (+' : 'dragged their feet ('}${md.zeal}).` : ''}`, { mid });
    // what the crew learns about each other
    for (const cid of cr) { const c = st.col[cid]; if (!c.lk) { c.lk = true; ev(st, { t: 'loyal', s: c.owner, cid }); } }
    // miners in the Hole rest next round
    if (m.fac === 'hole') for (const cid of cr) { const c = st.col[cid]; if (c.spec === 'miner' && !perk(st, c.owner, 'deepdrill') && !lawIs(st, 'overtime')) c.rest = st.round + 1; }
    if (ok) {
      for (const cid of cr) { const c = st.col[cid]; c.xp++; if (c.xp >= 3 && c.skill < 3) { c.skill++; c.xp = 0; ev(st, { t: 'skill', s: c.owner, cid }); if (c.skill === 3) log(st, `${c.name} is now a Master ${X.specs[c.spec].name}.`, { s: c.owner }); } }
      goodTrip(st, cr, m.loc ? X.locs[m.loc].name : m.name);
      reward(st, m, mid, cr, seats, great);
    }
    // the AI's and the President's recommendations. Crews on the AI's mission push the seesaw toward the AI, win or lose
    const big = s => awake(st, s).length >= 3;
    if (st.recAI === mid && !st.reckoned) {
      for (const s of seats) meter(st, s, 1, 'did the AI\'s mission');
      for (const cid of cr) st.P[st.col[cid].owner].g.aiSent++;
      doubt(st, -1, null, 'crews went on the AI\'s mission');
    }
    const pk = m.job ? X.jobs[m.job].fac : TR.indexOf(m.fac) >= 0 ? m.fac : null;
    if (st.recPres === mid && ok && pk) for (const s of SEATS) if (seats.indexOf(s) < 0 && big(s)) track(st, s, pk, -1, 'skipped the President\'s mission');
    for (const cid of devoted) if (d6(st) <= m.dg + 1) { hurt(st, cid, mid); E.devHurt = (E.devHurt || []).concat([cid]); }
    if (accident) {
      const pool = cr.filter(cid => st.col[cid].trait !== 'coward' || cr.every(x => st.col[x].trait === 'coward'));
      for (let i = 0; i < 1 + (hungry.length === cr.length ? X.lack.hurt : 0); i++) push(st, 'hurt:' + mid + ',' + pool.join('.') + ',' + (st.nTok = (st.nTok || 0) + 1));
      for (const cid of cr) { const c = st.col[cid]; if (c.trait === 'coward' && !c.tk && pool.indexOf(cid) < 0) { c.tk = true; ev(st, { t: 'trait', s: c.owner, cid }); } }
    }
    return null;
  };
  // the AI's mission is harder (X.aiHarder)
  // (and Deep Rumble's Quota Hike makes the Mining places harder for a round)
  function aiHard(st, mid) {
    const q = (mdef(mid) || {}).job === 'miner' ? hitOn(st, 'quota') : 0;
    if (st.recAI !== mid || st.reckoned) return q;
    return q + X.aiHarder;
  }
  CG.aiHard = aiHard;
  // the planet gets colder: every trip needs X.colder more each round after the first. Bigger colonies send bigger trips
  const colder = st => X.colder * Math.max(0, st.round - 1);
  CG.colder = colder; CG.targetOf = (st, mid) => mdef(mid).tg + colder(st) + aiHard(st, mid);
  function reward(st, m, mid, cr, seats, great) {
    // your people first: each leader who sent a crew gets a guaranteed share into their own stash, ceil(their strength / X.haul.per)
    // of each thing the mission brings (twice under Sealed stashes). The colony gets the rest of the haul in the pot.
    // A full success's bonus, the cards' extras and any find are the prizes (PH.prize).
    const crew = {}, str = {}; for (const cid of cr) { const o = st.col[cid].owner; crew[o] = (crew[o] || 0) + 1; str[o] = (str[o] || 0) + CG.strength(st, st.col[cid], mid); }
    const order = seats.slice().sort((a, b) => str[b] - str[a]);
    const haul = {}; for (const k of Object.keys(m.rew)) if (m.rew[k] > 0) haul[k] = m.rew[k];
    const bonus = {}, rest = {}, add = (k, n) => { if (n > 0) bonus[k] = (bonus[k] || 0) + n; };
    if (great) for (const k of Object.keys(m.grew)) add(k, m.grew[k]);
    if (m.fac === 'hole' && (lawIs(st, 'overtime'))) add('metal', seats.length);
    for (const s of seats) {
      if (perk(st, s, 'salvager')) stash(st, s, 'metal', 1, 'Salvage crews (blueprint) on ' + m.name);
      for (const w of st.mods[s].mrew) if (!w.tag || m.tags.indexOf(w.tag) >= 0) stash(st, s, w.res, w.n, 'chart line: ' + m.name);
      if (lawIs(st, 'salvage') && (m.fac === 'hole' || m.fac === 'surface' || m.job === 'soldier')) stash(st, s, 'goods', 1, 'Salvage rights (law) on ' + m.name);
    }
    const own = {}, taken = {};
    for (const s of order) for (const k of Object.keys(haul)) {
      const w = Math.max(1, Math.ceil(str[s] / X.haul.per) + (k === 'metal' ? seam(st) : 0)) * (lawIs(st, 'sealed') ? 2 : 1); if (!str[s]) continue;
      (own[s] = own[s] || {})[k] = w; taken[k] = (taken[k] || 0) + w;
      stash(st, s, k, w, `crew's share of ${m.name}`);
    }
    // (a metal trip that works always leaves the pot at least 1 metal, rich seams or thin)
    for (const k of Object.keys(haul)) { const n = Math.max(k === 'metal' ? 1 : 0, haul[k] - (taken[k] || 0)); if (n) rest[k] = n; }
    const pot = {};
    // the rest to the pot (goods and rare metal, which the pot does not hold, to the strongest group)
    for (const k of Object.keys(rest)) { if (k === 'goods' || k === 'rare') stash(st, order[0], k, rest[k], `the rest of ${m.name}`); else { pot[k] = rest[k]; potMove(st, k, rest[k], `brought home from ${m.loc ? X.locs[m.loc].name : m.name}`, 'haul'); } }
    ev(st, { t: 'reward', mid, crew, str, own, pot, bonus });
    // each Scientist brings research home (2 from level 2): the place's kind, and AI research from HALCYON's own mission
    for (const s of seats) {
      const n = cr.reduce((a, cid) => { const c = st.col[cid]; return a + (c.owner === s && c.spec === 'scientist' ? (c.skill >= 2 ? 2 : 1) : 0); }, 0); if (!n) continue;
      if (m.research) study(st, s, m.research, n, `Scientists at ${X.locs[m.loc].name}`);
      if (st.recAI === mid && !st.reckoned) study(st, s, 'ai', n, 'Scientists on HALCYON\'s mission');
    }
    const fac = m.job ? X.jobs[m.job].fac : TR.indexOf(m.fac) >= 0 ? m.fac : null, place = m.loc ? X.locs[m.loc].name : m.name;
    for (const s of seats) {
      if (fac) track(st, s, fac, Math.min(crew[s] || 0, X.standing.sentMax), 'sent to ' + place, { mid }); // +1 a person sent, up to 4
      const ae = Math.max(0, (m.aeth || 0) + st.mods[s].maeth);
      if (ae) addAeth(st, s, dirtiest(st, s), ae, 'mission');
      if (m.clear && !st.mods[s].noClear) { const n = m.clear + (great ? m.gclear : 0) + st.mods[s].mclear; const z = dirtiest(st, s); const took = Math.min(n, st.zA[s][z]); st.zA[s][z] -= took; cleaned(st, s, took); ev(st, { t: 'clear', s, z, n: took }); }
      if (st.mods[s].mconv && has(st, s, 'recycling')) { const z = dirtiest(st, s), took = Math.min(st.mods[s].mconv, st.zA[s][z]); if (took) { st.zA[s][z] -= took; stash(st, s, 'metal', took, 'your Recycling Plant turns mission waste into metal'); } }
      if (m.land) { st.P[s].plots += m.land; ev(st, { t: 'land', s, n: m.land }); }
      if (m.wake && st.pods > 0 && room(st, s)) { const c = newColonist(st, s); st.pods--; ev(st, { t: 'wake', s, cid: c.id, why: `your crew opened a pod by hand on ${m.name}` }); log(st, `${fname(st, s)}'s crew opens a pod by hand: ${c.name} wakes.`, { s }); }
      if (m.sabotage) push(st, 'sabotage:' + s + ',' + (st.nTok = (st.nTok || 0) + 1));
    }
    if (m.fac === 'hole' && st.hole < 3 && m.level === st.hole) { st.hole++; log(st, `The Hole opens a level deeper.`); }
    // the prizes (up to X.prizes): the bonus, the cards' extras and a find
    const PL = m.loc ? pool(st, m.loc) : null, cards = [];
    if (PL) for (const c of PL.give) { if (c.fx.ifMiner && !cr.some(cid => st.col[cid].spec === 'miner')) { ev(st, { t: 'extra', card: c.id, mid, none: 'no miner went' }); continue; } cards.push(c.id); }
    let find = null;
    if (m.find && rand(st) < X.findGo[m.find]) {
      if (m.meet && rand(st) < m.meet && st.met.length < X.survivors.length) find = { meet: 1 };
      else { const fs = X.finds[m.find]; find = { id: fs[Math.floor(rand(st) * fs.length)].id, tier: m.find }; st.stats.finds++; }
    }
    if (!Object.keys(bonus).length && !cards.length && !find) return;
    st.gives = st.gives || {}; st.gives[mid] = { mid, prizes: bundle(bonus, cards, find), crew: str, left: order.slice(), line: [], n: order.length, turn: 0 };
    push(st, 'prize:' + mid + ',' + (st.nTok = (st.nTok || 0) + 1));
  }
  // what a prize is worth to anyone, roughly: only used to share many extras out into X.prizes even prizes
  const FX_VAL = { find2: 3.5, tap: 1.5, dim: 1, relight: 1.5, heal: 1, regard: 1.5, plot: 2, shield: 2, recruit: 2.5 }, RES_VAL = { rare: 3, art: 3, goods: 1.5, bps: 2 };
  function fxVal(fx) { let v = 0; for (const k of Object.keys(fx.res || {})) v += fx.res[k] * (RES_VAL[k] || 1); for (const k of Object.keys(fx.research || {})) v += fx.research[k] * 2; v += (fx.clear || 0) * 0.7 - (fx.aeth || 0) * 0.5; for (const k of Object.keys(FX_VAL)) if (fx[k]) v += FX_VAL[k]; return v; }
  CG.prizeVal = p => p.cards.reduce((a, id) => a + fxVal(cardDef(id).fx), 0) + fxVal({ res: p.bonus }) + (p.find ? 3 : 0);
  // each extra, the full success's bonus and a find is a prize; past X.prizes of them, the smaller ones join the smallest prizes
  function bundle(bonus, cards, find) {
    const l = cards.map(id => ({ cards: [id], bonus: {}, find: null })); if (Object.keys(bonus).length) l.push({ cards: [], bonus, find: null }); if (find) l.push({ cards: [], bonus: {}, find });
    l.sort((a, b) => CG.prizeVal(b) - CG.prizeVal(a)); const out = l.splice(0, X.prizes);
    for (const p of l) { const t = out.reduce((a, b) => CG.prizeVal(b) <= CG.prizeVal(a) ? b : a); t.cards.push(...p.cards); for (const k of Object.keys(p.bonus)) t.bonus[k] = (t.bonus[k] || 0) + p.bonus[k]; if (p.find) t.find = p.find; }
    return out;
  }
  function study(st, s, k, n, why) { st.P[s].research[k] += n; ev(st, { t: 'research', s, k, n, why }); }
  // the cards played at a place this round, pooled:
  // the danger and protection for everyone there, the extras (prizes), and the pushes
  function pool(st, loc) {
    const cards = (st.tower || []).filter(t => t.loc === loc).map(t => Object.assign({ s: t.s }, cardDef(t.id))).filter(c => c.fx);
    const out = { loc, cards, danger: 0, safe: 0, reroll: 0, give: [], push: { ai: 0, planet: 0 } };
    for (const c of cards) {
      if (c.fx.danger) out.danger += c.fx.danger;
      if (c.fx.safe) out.safe = 1;
      if (c.fx.reroll) out.reroll++;
      if (c.push) out.push[c.push]++;
      if (Object.keys(c.fx).some(k => X.cardBefore.indexOf(k) < 0)) out.give.push(c);
    }
    return out;
  }
  CG.pool = pool;
  // Andy: "Most takes first choice, second takes second, third takes what's left, 4th gets nothing. If only 1 goes they take
  // all. If two: most takes first and third, second takes second." "Most" is strength since the trips are announced (CG.strength).
  PH.prize = (st, arg) => {
    const mid = arg.split(',')[0], G = st.gives && st.gives[mid]; if (!G) return null;
    const loc = mdef(mid).loc;
    for (;;) {
      const open = G.prizes.map((p, i) => i).filter(i => !G.prizes[i].to);
      if (!open.length) { delete st.gives[mid]; return null; }
      if (G.turn >= G.line.length && G.left.length) {
        const mx = Math.max(...G.left.map(s => G.crew[s])), tie = G.left.filter(s => G.crew[s] === mx);
        if (tie.length > 1 && st.cz.president) return { k: 'give', who: st.cz.president, cz: 'president', mid, loc, prizes: shown(G), place: G.turn + 1, n: mx, opts: tie };
        inLine(G, tie[0]);
      }
      const s = G.line[G.turn] || G.line[0], all = G.n === 1; // two went: the first picks again
      if (all || open.length === 1) { for (const i of open) award(st, mid, s, i, open.length === 1 && G.turn > 0); if (!all) G.turn++; continue; }
      return { k: 'claim', who: s, mid, loc, prizes: shown(G), place: G.turn + 1, crew: Object.assign({}, G.crew), line: G.line.slice(), n: G.crew[s], opts: open };
    }
  };
  PH.give = PH.prize;
  const shown = G => G.prizes.map(p => ({ cards: p.cards.slice(), bonus: Object.assign({}, p.bonus), find: p.find ? 1 : 0, to: p.to || null }));
  function inLine(G, s) { G.line.push(s); G.left = G.left.filter(x => x !== s); }
  const again = (st, mid) => push(st, 'prize:' + mid + ',' + (st.nTok = (st.nTok || 0) + 1));
  // the President settles a tie: who picks next
  function doGive(st, who, sp, to) {
    const G = st.gives[sp.mid], place = X.locs[sp.loc].name;
    if (to !== who) rel(st, to, who, 1, `gave them first pick at ${place}`); else greed(st, who, `took first pick at ${place}`); for (const o of sp.opts) if (o !== to && o !== who) rel(st, o, who, -1, `gave first pick at ${place} to ${fname(st, to)}`);
    ev(st, { t: 'give', s: who, to, mid: sp.mid, tie: sp.opts.slice(), place: sp.place, n: sp.n }); log(st, `A tie at ${place}: ${fname(st, who)} lets ${fname(st, to)} pick first.`, { s: to });
    inLine(G, to); again(st, sp.mid);
  }
  function doClaim(st, who, sp, i) { const G = st.gives[sp.mid]; award(st, sp.mid, who, i); G.turn++; again(st, sp.mid); }
  function award(st, mid, to, i, last) {
    const G = st.gives[mid], m = mdef(mid), p = G.prizes[i], place = X.locs[m.loc].name; p.to = to;
    const none = G.prizes.every(x => x.to) ? Object.keys(G.crew).filter(s => !G.prizes.some(x => x.to === s)) : [];
    ev(st, { t: 'prize', to, mid, cards: p.cards.slice(), bonus: Object.assign({}, p.bonus), find: p.find ? 1 : 0, place: G.n === 1 ? 0 : G.turn + 1, n: G.crew[to], of: G.prizes.length, last: last ? 1 : 0, none });
    log(st, `${fname(st, to)} ${G.n === 1 ? 'went alone to' : last ? 'takes what is left at' : 'picks a prize at'} ${place}.`, { s: to });
    for (const k of Object.keys(p.bonus)) stash(st, to, k, p.bonus[k], `a prize from ${place}: a full success`);
    for (const id of p.cards) extra(st, to, cardDef(id), m, null);
    if (p.find) push(st, (p.find.meet ? 'meet:' + to : 'find:' + to + ',' + p.find.id + ',' + p.find.tier) + ',' + (st.nTok = (st.nTok || 0) + 1));
  }
  // one card's extra, to the leader it was given to
  function extra(st, s, cd, m, by) {
    const fx = cd.fx, p = st.P[s], why = cd.name + ' (' + X.locs[m.loc].name + ')', R = st.round;
    if (fx.res) for (const k of Object.keys(fx.res)) stash(st, s, k, fx.res[k], why);
    if (fx.aeth) addAeth(st, s, dirtiest(st, s), fx.aeth, 'card');
    if (fx.clear) { const z = dirtiest(st, s), took = Math.min(fx.clear, st.zA[s][z]); st.zA[s][z] -= took; cleaned(st, s, took); ev(st, { t: 'clear', s, z, n: took }); }
    if (fx.find2) { const tier = m.find || 'shallow', fs = X.finds[tier], a = fs[Math.floor(rand(st) * fs.length)], b = fs[Math.floor(rand(st) * fs.length)], val = f => ({ art: 3, rare: 2, bp: 1 }[f.item] || 0), f = val(b) > val(a) ? b : a; st.stats.finds++; push(st, 'find:' + s + ',' + f.id + ',' + tier + ',' + (st.nTok = (st.nTok || 0) + 1)); }
    if (fx.research) for (const k of Object.keys(fx.research)) study(st, s, k, fx.research[k], why);
    if (fx.tap) { const o = SEATS.slice(SEATS.indexOf(s) + 1).concat(SEATS.slice(0, SEATS.indexOf(s))).find(x => p.peek.indexOf(x) < 0); if (o) { p.peek.push(o); ev(st, { t: 'peek', s, of: o }); } }
    if (fx.dim) { const b = blds(st, s).filter(b => B[b.id].up > 0).sort((a, b) => B[b.id].up - B[a.id].up || (a.iid < b.iid ? -1 : 1))[0]; if (b) { b.noUp = R + 1; ev(st, { t: 'dim', s, iid: b.iid }); } }
    if (fx.relight) { const b = blds(st, s).filter(b => isDark(st, b) || b.dark > R).sort((a, b) => outBase(b.id) - outBase(a.id))[0]; if (b) { b.dark = 0; ev(st, { t: 'relit', s, iid: b.iid }); } else stash(st, s, 'energy', 1, why + ': nothing dark, so 1 energy'); }
    if (fx.heal) { const c = awake(st, s).find(c => c.health < 2); if (c) { c.health = 2; ev(st, { t: 'healed', s, cid: c.id }); } else stash(st, s, 'food', 1, why + ': nobody hurt, so 1 food'); }
    if (fx.regard) for (const o of SEATS) if (o !== s) rel(st, o, s, 1, `${fname(st, s)} buried the dead`);
    if (fx.plot) { p.plots += fx.plot; ev(st, { t: 'land', s, n: fx.plot }); }
    if (fx.shield) { const b = blds(st, s).filter(b => !b.guard).sort((a, b) => B[b.id].tier - B[a.id].tier || b.w * b.h - a.w * a.h)[0]; if (b) { b.guard = 1; ev(st, { t: 'guard', s, iid: b.iid }); } }
    if (fx.recruit && st.pods > 0 && room(st, s)) { const c = newColonist(st, s); st.pods--; ev(st, { t: 'wake', s, cid: c.id, why: `Recruit (${X.locs[m.loc].name})` }); }
    ev(st, { t: 'extra', s, card: cd.id, mid: m.id, by: by || null });
  }
  const areaTrack = m => m.job ? X.jobs[m.job].fac : TR.indexOf(m.fac) >= 0 ? m.fac : m.fac === 'hole' ? 'dusk' : 'verdant';
  CG.areaTrack = areaTrack;
  PH.hurt = (st, arg) => {
    const [mid, list] = arg.split(','); let pool = list.split('.').filter(cid => st.col[cid] && st.col[cid].state === 'awake' && st.col[cid].health === 2);
    if (!pool.length) return null;
    if (st.cz.pitboss) { const f = safeFrom(st, st.cz.pitboss), l = pool.filter(cid => st.col[cid].owner !== f); if (l.length) pool = l; } // the closest leader's people are safe while anybody else is there
    if (pool.length === 1 || !st.cz.pitboss) { hurt(st, pool[0], mid); return null; }
    return { k: 'hurt', who: st.cz.pitboss, mid, pool };
  };
  function hurt(st, cid, mid) {
    const c = st.col[cid]; if (!c || c.state !== 'awake') return;
    if (c.health <= 1) {
      c.state = 'dead'; unassign(st, c); st.stats.killed++; ev(st, { t: 'dead', s: c.owner, cid, mid }); log(st, `${c.name} of ${fname(st, c.owner)} is killed.`, { s: c.owner, big: 1 });
      sorry(st, c.loyal, `${c.name.split(' ')[0]} died`, mid);
      if (mid && st.recAI === mid) doubt(st, 1, null, 'a death on the AI\'s mission');
    } else {
      c.health = 1; c.healAt = st.round + (perk(st, c.owner, 'medbay') || has(st, c.owner, 'hospital') ? 1 : 2); st.stats.hurt++; ev(st, { t: 'hurt', s: c.owner, cid, mid }); log(st, `${c.name} of ${fname(st, c.owner)} is wounded.`, { s: c.owner });
      sorry(st, c.loyal, `${c.name.split(' ')[0]} got hurt`, mid);
    }
  }
  CG.hurt = hurt;
  // what picking somebody to be hurt would set off, the biggest first, 3 at most: who changes sides or makes up their mind, whose leader
  // likes you less, who leans more. A rival's person nobody has read is never named
  CG.reactions = (st, who, cid) => {
    const pv = CG.preview(st, who, { type: 'hurt', cid }), out = []; if (!pv) return out; const mid = st.step.mid;
    for (const e of pv.ev) {
      if (e.t === 'belief' && CG.knows(st, st.col[e.cid], who)) out.push({ t: e.away ? 'away' : e.from !== e.to ? 'turn' : e.set ? 'set' : 'lean', cid: e.cid, s: e.s, k: e.k, from: e.from, to: e.to, trip: (st.plan[e.s] || {})[e.cid] === 'm:' + mid ? 1 : 0 });
      if (e.t === 'rel' && e.to === who && e.n < 0) out.push({ t: 'rel', s: e.from });
    }
    const w = { away: 0, rel: 1, turn: 2, set: 3, lean: 4 }; if (!out.length) out.push({ t: 'none' });
    return out.sort((a, b) => w[a.t] - w[b.t] || (b.trip || 0) - (a.trip || 0) || (b.s === who) - (a.s === who)).slice(0, 3);
  };
  PH.sabotage = (st, arg) => {
    const s = arg.split(',')[0];
    const f = foes(st, s), opts = Object.values(st.B).filter(b => f.indexOf(b.owner) >= 0).map(b => b.iid);
    if (!opts.length) return null;
    return { k: 'sabotage', who: s, opts };
  };
  PH.find = (st, arg) => { const [s, id, tier] = arg.split(','); return { k: 'find', who: s, id, tier }; };
  PH.meet = (st, arg) => { const s = arg.split(',')[0]; if (st.met.length >= X.survivors.length) return null; return { k: 'meet', who: s, sid: X.survivors[st.met.length].id }; };

  function doFind(st, s, step, choice) {
    const f = X.finds[step.tier].find(x => x.id === step.id), p = st.P[s];
    const item = f.item, extra = !st.reckoned && aiZone(st, s) === 'doubted' ? 1 : 0;
    const give = () => { if (item === 'bp') stash(st, s, 'bps', 1, 'kept a find quiet'); else stash(st, s, item, 1, 'kept a find quiet'); if (extra) stash(st, s, 'rare', 1, 'Doubted: you kept a rare metal too'); };
    if (choice === 'keep') { give(); p.rec.kept++; p.g.buried++; meter(st, s, 1, 'buried the evidence'); doubt(st, -1, s, 'a find buried'); if (item !== 'bp') track(st, s, 'dusk', 1, 'kept a find'); log(st, `${p.name} keeps a find quiet.`, { s }); ev(st, { t: 'buried', s }); }
    if (choice === 'sell') { if (extra) stash(st, s, 'rare', 1, 'Doubted: you kept a rare metal too'); p.rec.sold++; track(st, s, 'dusk', 1, 'sold a find'); const take = Math.min(3, st.pot.metal); potMove(st, 'metal', -take, `${p.name} sold a find`, 'taken', s); stash(st, s, 'metal', take, 'sold a find on the black market'); stash(st, s, 'goods', 1, 'sold a find on the black market'); log(st, `${p.name} sells a find on the black market.`, { s }); }
    if (choice === 'share') {
      if (item === 'bp') { for (const o of SEATS) stash(st, o, 'bps', 1, o === s ? 'shared a blueprint find with everyone' : fname(st, s) + ' shared a blueprint find'); } else { potMove(st, item, 1, `${p.name} shared a find`, 'other', s); if (extra) stash(st, s, 'rare', 1, 'Doubted: you kept a rare metal too'); }
      p.rec.shared++; p.g.shown++; st.stats.shared++; track(st, s, 'verdant', 1, 'shared a find'); meter(st, s, -1, 'shared a find');
      doubt(st, step.tier === 'deep' ? 2 : 1, s, 'a find shared');
      log(st, `${p.name} shows the colony what they found: ${f.name}. ${f.text}`, { s, big: 1 });
      ev(st, { t: 'shared', s, id: f.id });
    }
  }
  function doMeet(st, s, step, choice) {
    const g = X.survivors.find(x => x.id === step.sid); st.met.push(g.id);
    let to = s;
    if (choice !== 'home') { const reb = SEATS.filter(o => o !== s && aiZone(st, o) === 'rebel'); if (reb.length && !st.reckoned) to = reb[0]; else { log(st, `${fname(st, s)} leaves ${g.name.toLowerCase()} be.`, { s }); return; } }
    for (let i = 0; i < Math.min(g.n, room(st, to)); i++) { const c = newColonist(st, to); c.lk = true; c.guest = st.round; if (i === 0) { c.loyal = c.guess = 'verdant'; c.bel = makeBel(st, c); } c.health = 2; ev(st, { t: 'guest', s: to, cid: c.id }); }
    st.P[to].rec.home++; if (!lawIs(st, 'opendoors')) meter(st, to, -1, 'brought survivors home'); doubt(st, 1, to, 'survivors brought home');
    log(st, `${g.name} join${g.n > 1 ? '' : 's'} ${fname(st, to)}'s crew. They remember the last colony.`, { s: to, big: 1 });
  }

  // the President's land grant
  PH.grant = st => {
    const pr = st.cz.president; if (!pr || st.flags.granted) return null;
    return { k: 'grant', who: pr, n: lawIs(st, 'openland') ? 4 : 2 };
  };

  // ---------- production: staffed buildings pay out ----------
  function addAeth(st, s, z, n, why) {
    if (!n) return;
    const was = st.zA[s][z]; st.zA[s][z] = Math.max(0, was + n);
    if (n > 0) st.P[s].aethMade += n;
    if (was < 6 && st.zA[s][z] >= 6) { doubt(st, -1, null, `${fname(st, s)}'s ${CG.ZNAME[z]} corner turned to poison`); ev(st, { t: 'poison', s, z }); } // dirty zones: toward the AI
  }
  CG.addAeth = addAeth;
  // clearing Aether pushes the seesaw toward On our own: 1 for every X.cleanPer a leader clears
  function cleaned(st, s, n) { const p = st.P[s]; p.cleanAcc += n; while (p.cleanAcc >= X.cleanPer) { p.cleanAcc -= X.cleanPer; doubt(st, 1, s, `${fname(st, s)} cleared waste`); } }
  // what one building makes this round (also used by the preview)
  // metal is easy at first and hard to find later: +1 for every metal building and every leader's share of a metal trip
  // in the first rounds, 1 less in the last ones (X.seam)
  const seam = st => st.round <= X.seam.rich ? 1 : st.round >= X.seam.thin ? -1 : 0;
  CG.seam = seam;
  function yieldOf(st, b, crew, opt) {
    opt = opt || {};
    const d = B[b.id], s = b.owner, out = { make: {}, aeth: 0, clean: 0, notes: [] };
    if (!crew.length) return out;
    const empty = d.slots.length - crew.length;
    const full = empty === 0 && d.slots.every((sp, i) => crew.map(cid => st.col[cid] ? st.col[cid].spec : opt.spec).filter(x => x === sp).length >= d.slots.filter(x => x === sp).length);
    let main = 0;
    if (empty) { main -= empty; out.notes.push(`${empty} empty place${empty > 1 ? 's' : ''} −${empty}`); }
    if (full) { main += 1; out.notes.push('full crew of specialists +1'); }
    for (const cid of crew) { const c = st.col[cid]; if (!c) continue; const ln = d.lines[c.loyal]; if (ln && ln[1].out) { main += ln[1].out; } }
    const z = bZone(b);
    if (st.zA[s][z] >= X.choke && !d.bio) { out.notes.push('choked corner: makes nothing'); out.choked = 1; }
    else if (st.zA[s][z] >= 6 && !d.bio) { main -= 1; out.notes.push('poisoned corner −1'); }
    if (d.kind === 'clean' && ((!st.reckoned && aiZone(st, s) === 'rebel') || st.ledger)) { main += (!st.reckoned && aiZone(st, s) === 'rebel' ? 1 : 0) + (st.ledger ? 1 : 0); out.notes.push('clean bonus'); }
    if (lawIs(st, 'automate')) main += d.kind === 'heavy' ? 1 : d.kind === 'clean' ? -1 : 0;
    if (lawIs(st, 'iquota') && d.mine) main += 1;
    if (d.make.metal && seam(st)) { main += seam(st); out.notes.push(seam(st) > 0 ? 'rich first seams +1' : 'thin old seams −1'); }
    // the tower's lingering events: Blight, Magnetic Storm, Frost (each −1), and a Blight's chosen leader's farms make 0
    if (d.line === 'food' && hitOn(st, 'farm')) { main -= 1; out.notes.push('blight −1'); }
    if (d.line === 'energy' && hitOn(st, 'power')) { main -= 1; out.notes.push('magnetic storm −1'); }
    if ((d.line === 'food' || d.line === 'energy') && hitOn(st, 'frost', s)) { main -= 1; out.notes.push('frost −1'); }
    if (d.line === 'food' && hitOn(st, 'farm0', s)) { out.notes.push('blight: makes nothing'); out.choked = 1; }
    if (d.line === 'food' && perk(st, s, 'greenhouse')) main += 1;
    if (d.line === 'o2' && Object.keys(d.make).length && perk(st, s, 'scrubbers')) main += 1;
    if (b.id === 'vault' && perk(st, s, 'vaultplus')) main += 1;
    const mood = crew.some(cid => st.col[cid] && d.lines[st.col[cid].loyal] && d.lines[st.col[cid].loyal][1].mood);
    if (mood && st.round % 2 === 0) { main -= 1; out.notes.push('crew mood −1'); }
    if (b.half === st.round) main -= 1;
    const mk = Object.keys(d.make);
    if (mk.length) { for (const k of mk) out.make[k] = out.choked ? 0 : d.make[k]; out.make[mk[0]] = out.choked ? 0 : Math.max(0, out.make[mk[0]] + main); }
    if (d.clean) out.clean = Math.max(0, d.clean + (mk.length && !d.synth ? 0 : main));
    if (d.synth) { out.clean = 2; }
    // Aether
    let ae = d.aeth || 0;
    if (d.aethEvery) ae = st.round % d.aethEvery === 0 ? 1 : 0;
    for (const cid of crew) { const c = st.col[cid]; if (!c) continue; const ln = d.lines[c.loyal]; if (ln && ln[1].aeth) ae += ln[1].aeth; }
    if (b.id === 'solar' && perk(st, s, 'mirrors')) ae = 0;
    if ((b.id === 'fusion' || b.id === 'fcore') && perk(st, s, 'heatsink')) ae -= 1;
    if (lawIs(st, 'shifts') && d.mine) ae += 1;
    if (b.id === 'cryoair' && !crew.length) ae = 0;
    out.aeth = Math.max(0, ae);
    return out;
  }
  CG.yieldOf = yieldOf;
  PH.produce = st => {
    const R = st.round;
    // training: a new job at level 1 (what a civilian was good at, they stay good at), or a level up in the job they have
    for (const t of st.train || []) {
      const c = st.col[t.cid], b = st.B[t.iid]; if (!c || !b || c.state !== 'awake' || c.health < 2) continue;
      const more = tech(st, c.owner, 'manuals') ? 1 : 0, was = c.spec, lv = c.skill;
      if (c.spec === t.spec) c.skill = Math.min(3, c.skill + 1 + more); else { c.skill = Math.min(3, (was === 'civilian' ? Math.max(1, c.skill) : 1) + more); setSpec(st, c, t.spec); c.xp = 0; }
      st.stats.trained++; ev(st, { t: 'trained', s: c.owner, cid: c.id, iid: b.iid, spec: t.spec, was, from: lv, to: c.skill });
      log(st, `${c.name} ${was === t.spec ? 'gets better' : 'learns a job'}: ${X.specs[t.spec].name}, level ${c.skill}.`, { s: c.owner });
    }
    st.train = [];
    for (const s of SEATS) {
      if (tech(st, s, 'stores')) { potMove(st, 'food', 3, `${fname(st, s)}'s stores`, 'made', s); st.P[s].made.food += 3; ev(st, { t: 'techpay', s, id: 'stores', n: 3 }); }
      if (tech(st, s, 'moss')) { const z = dirtiest(st, s), took = Math.min(2, st.zA[s][z]); if (took) { st.zA[s][z] -= took; cleaned(st, s, took); ev(st, { t: 'clear', s, z, n: took }); } }
    }
    for (const s of SEATS) {
      const p = st.P[s];
      let metalMade = 0, idle = 0, mines = 0;
      const list = blds(st, s).sort((a, b) => a.iid < b.iid ? -1 : 1);
      for (const b of list) {
        const d = B[b.id];
        if (isDark(st, b)) { ev(st, { t: 'pay', s, iid: b.iid, dark: 1 }); continue; }
        if (!b.crew.length) { idle++; ev(st, { t: 'pay', s, iid: b.iid, idle: 1 }); continue; }
        const y = yieldOf(st, b, b.crew), z = bZone(b), pay = {};
        for (const k of Object.keys(y.make)) { const n = y.make[k]; if (!n) continue; if (k === 'metal') { const tithe = Math.floor(n / X.tithe); potMove(st, 'metal', tithe, `the pot's share of ${fname(st, s)}'s ${d.short}`, 'made', s); stash(st, s, 'metal', n - tithe, `your ${d.short}${tithe ? ' (1 more went to the pot)' : ''}`); metalMade += n; if (tithe) pay.tithe = tithe; } else { potMove(st, k, n, `${fname(st, s)}'s ${d.short}`, 'made', s); p.made[k] += n; } pay[k] = n; }
        if (d.mine) mines++;
        if (y.aeth) addAeth(st, s, z, y.aeth, 'building');
        // cleaning
        if (y.clean) {
          let took = Math.min(y.clean, st.zA[s][z]); st.zA[s][z] -= took;
          if (d.filt) for (const oz of bZones(b)) if (oz !== z) { const t2 = Math.min(1, st.zA[s][oz]); st.zA[s][oz] -= t2; took += t2; }
          if (d.recyc && took) { const m = Math.max(1, Math.floor(took / 2)); stash(st, s, 'metal', m, `your ${d.short} recycles waste`); metalMade += m; pay.metal = (pay.metal || 0) + m; }
          if (d.synth) { const f = 1 + took; potMove(st, 'food', f, `${fname(st, s)}'s ${d.short}`, 'made', s); p.made.food += f; pay.food = f; }
          if (took) { cleaned(st, s, took); pay.clean = took; }
        }
        if (d.bio) { const was = st.zA[s][z]; st.zA[s][z] = 0; if (was) { cleaned(st, s, was); pay.clean = (pay.clean || 0) + was; }
          if (b.crew.some(cid => st.col[cid].loyal === 'verdant')) for (const oz of ZADJ[z]) { const h = Math.ceil(st.zA[s][oz] / 2); st.zA[s][oz] -= h; cleaned(st, s, h); } }
        // chart lines: conversions and adjacency
        const seenF = {};
        for (const cid of b.crew) {
          const c = st.col[cid], ln = d.lines[c.loyal]; if (!ln) continue; const f = ln[1];
          if (f.conv && R % f.conv.every === 0) { if (f.conv.from) { uses(st, s, f.conv.from, 1, 'lines'); } stash(st, s, f.conv.to, 1, `${c.name}'s line at the ${d.short}`); if (f.conv.to === 'metal') metalMade++; pay[f.conv.to] = (pay[f.conv.to] || 0) + 1; }
          if (f.adjFood) { const n = blds(st, s).filter(o => o !== b && adjacent(o, b)).length; if (n) { potMove(st, 'food', n, `${fname(st, s)}'s ${d.short}`, 'made', s); p.made.food += n; pay.food = (pay.food || 0) + n; pay.adj = (pay.adj || 0) + n; } }
          if (f.upk) for (const k of Object.keys(f.upk)) uses(st, s, k, f.upk[k], 'lines');
          seenF[c.loyal] = 1;
          if (!c.lk) { c.lk = true; ev(st, { t: 'loyal', s, cid }); }
          if (d.mine && c.spec === 'miner' && !perk(st, s, 'deepdrill') && !lawIs(st, 'shifts')) c.rest = R + 1;
        }
        if (d.train) { const c = b.crew.map(id => st.col[id]).filter(c => c.skill < 2)[0]; if (c) { c.skill++; ev(st, { t: 'skill', s, cid: c.id }); } }
        const relayUp = d.up > 0 ? d.up - upkeepOf(st, s, b) : 0; // what the Relays beside it save (shown on the tile)
        ev(st, { t: 'pay', s, iid: b.iid, pay, aeth: y.aeth, notes: y.notes, relayUp });
      }
      // +1 a round to the colour that runs the most of your buildings (every colour tied for most)
      { const runs = {}; for (const b of list) if (!isDark(st, b)) for (const k of uniq(b.crew.map(cid => st.col[cid] && st.col[cid].loyal).filter(Boolean))) runs[k] = (runs[k] || 0) + 1;
        const mx = Math.max(0, ...Object.values(runs)); if (mx) for (const k of TR) if (runs[k] === mx) track(st, s, k, 1, `${X.tracks[k].name} runs most buildings`); }
      p.g.food += p.made.food;
      // hoarders skim
      for (const c of awake(st, s)) if (c.trait === 'hoarder' && st.pot.metal > 0 && rand(st) < 0.3) { potMove(st, 'metal', -1, 'some goes missing', 'taken'); stash(st, s, 'metal', 1, `${c.name} skims the pot (a Hoarder)`); if (!c.tk) { c.tk = true; ev(st, { t: 'trait', s, cid: c.id }); log(st, `${c.name} is a Hoarder: a little metal goes missing from the pot.`, { s }); } }
      // doubters and old memories show themselves now and then
      for (const c of awake(st, s)) if (!c.tk && (c.trait === 'doubter' || c.trait === 'memory') && rand(st) < 0.2) { c.tk = true; ev(st, { t: 'trait', s, cid: c.id }); log(st, c.trait === 'memory' ? `${c.name} stops in the pod bay: "I've stood here before."` : `${c.name} asks out loud why the AI never answers questions.`, { s }); }
      if (st.core && st.core.ai === s) { potMove(st, 'energy', 3, 'the core', 'made', s); p.made.energy += 3; }
      if (st.core && st.core.land === s) stash(st, s, 'metal', 1, 'the landing site you took at the Reckoning');
    }
    return null;
  };

  // perks: pick 1 of 3 blueprints
  PH.perkOffer = (st, arg) => {
    const [s, why] = arg.split('-'), p = st.P[s];
    if (p.perkDone[why]) return null;
    // three this leader doesn't have, the same three however often it is asked
    const h = k => hash(`${st.seed}|${s}|${why}|${k}`), opts = Object.keys(X.perks).filter(k => p.perks.indexOf(k) < 0).sort((a, b) => h(a) - h(b)).slice(0, 3);
    return { k: 'perk', who: s, opts, why };
  };

  // ---------- trading, and a quiet word ----------
  // Before anybody builds, each leader may make X.market.offers offers to the others: things from their own stash for
  // things from the other's. A bot answers at once, a person is asked. And once a round, a private deal with HALCYON or
  // with the rebels: 1 in X.market.found is found out
  const TRADE = X.market.things, have = (st, s, k) => k === 'bps' ? st.P[s].bps : st.P[s].stash[k] || 0;
  CG.have = have;
  // what one more of something is worth to a leader, about: the more they have, the less
  function worth(st, s, k) {
    const n = have(st, s, k), t3 = st.P[s].stash.rare + st.P[s].stash.art;
    if (k === 'metal') return n < 4 ? 1.5 : n < 9 ? 1.1 : n < 16 ? 0.8 : 0.6;
    if (k === 'rare' || k === 'art') return t3 < 1 ? 3.6 : t3 < 2 ? 2.4 : 1.5;
    if (k === 'bps') return n < 1 ? 2.4 : 1.3;
    if (k === 'goods') return n < 2 ? 1.4 : n < 5 ? 1.1 : 0.8;
    return n < 2 ? 0.7 : 0.4;
  }
  CG.worth = worth;
  // would a leader take it? v above 0 is yes. hint: 2 likely, 1 could go either way, 0 unlikely, with the reason in words
  // (who leads is judged by what everybody can see, so neither side learns anything from the answer)
  // memo (optional, one per look at the same state): what things are worth to whom, and who leads, worked out once
  CG.wouldTake = function (st, to, from, give, want, memo) {
    const M = memo || {}, val = b => Object.keys(b).reduce((a, k) => a + (M[to + k] != null ? M[to + k] : (M[to + k] = worth(st, to, k))) * b[k], 0), g = val(give), w = val(want), lead = (M.lead || (M.lead = CG.standings(st, 'public')[0].s)) === from ? 0.4 : 0, r = relOf(st, to, from) * 0.25, v = g - w + r - lead - 0.1, coin = (hash(`${st.seed}|${st.round}|${to}|${from}|${JSON.stringify(give)}`) % 100 / 100 - 0.5) * 0.5;
    const why = g < w ? 'what they get is worth less to them than what they give' : r < 0 && v < 0.25 ? 'they hold a grudge against you' : lead && v < 0.25 ? 'you are in the lead, so they want a better price' : 'it is worth it to them';
    return { ok: v + coin > 0, v, hint: v > 0.25 ? 2 : v > -0.25 ? 1 : 0, why };
  };
  const mk = (st, s) => { const m = st.mk && st.mk.r === st.round ? st.mk : (st.mk = { r: st.round }); return m[s] = m[s] || { left: X.market.offers, done: 0, deal: null }; };
  CG.dealsFor = (st, s) => Object.fromEntries(['halcyon', 'rebel'].map(w => [w, X.deals[w][hash(`${st.seed}|${st.round}|${s}|${w}`) % X.deals[w].length].id]));
  const dealDef = id => X.deals.halcyon.concat(X.deals.rebel).find(d => d.id === id);
  CG.dealDef = dealDef;
  PH.market = (st, s) => { const m = (st.mk && st.mk.r === st.round && st.mk[s]) || { left: X.market.offers, deal: null }; return m.done ? null : { k: 'market', who: s, left: m.left, dealt: m.deal, deals: CG.dealsFor(st, s) }; };
  PH.answer = (st, arg) => { const [s, id] = arg.split(','), o = (st.offers || {})[id]; return o ? { k: 'answer', who: s, id, from: o.from, give: clone(o.give), want: clone(o.want) } : null; };
  function badBag(st, s, bag) { const ks = Object.keys(bag || {}); if (!ks.length) return 'nothing in it'; for (const k of ks) { if (TRADE.indexOf(k) < 0 || !Number.isInteger(bag[k]) || bag[k] < 1) return 'no such thing to trade'; if (have(st, s, k) < bag[k]) return `${st.P[s].name} has only ${have(st, s, k)} ${X.res[k] ? X.res[k].name.toLowerCase() : k === 'bps' ? 'blueprints' : k}`; } return null; }
  CG.badBag = badBag;
  function swap(st, from, to, give, want) {
    for (const k of Object.keys(give)) { stash(st, from, k, -give[k], `traded to ${fname(st, to)}`); stash(st, to, k, give[k], `traded with ${fname(st, from)}`); }
    for (const k of Object.keys(want)) { stash(st, to, k, -want[k], `traded to ${fname(st, from)}`); stash(st, from, k, want[k], `traded with ${fname(st, to)}`); }
    const key = 'swap' + [from, to].sort().join(''); if (!st.flags[key]) { st.flags[key] = 1; rel(st, to, from, 1, 'a fair trade'); rel(st, from, to, 1, 'a fair trade'); }
    st.stats.trades = (st.stats.trades || 0) + 1;
    ev(st, { t: 'swap', from, to, give: clone(give), want: clone(want) }); log(st, `${fname(st, from)} and ${fname(st, to)} trade.`, { s: from });
  }
  function doOffer(st, s, a) {
    const m = mk(st, s); if (m.left < 1) return 'no offers left this round'; if (SEATS.indexOf(a.to) < 0 || a.to === s) return 'pick another leader';
    const why = badBag(st, s, a.give) || badBag(st, a.to, a.want); if (why) return why;
    m.left--;
    if (isHuman(st, a.to)) { const id = 'o' + (st.nTok = (st.nTok || 0) + 1); (st.offers = st.offers || {})[id] = { from: s, to: a.to, give: clone(a.give), want: clone(a.want) }; ev(st, { t: 'offer', from: s, to: a.to, give: a.give, want: a.want }); st.todo.unshift('answer:' + a.to + ',' + id); return null; }
    const y = CG.wouldTake(st, a.to, s, a.give, a.want); ev(st, { t: 'offered', from: s, to: a.to, ok: y.ok ? 1 : 0, why: y.why });
    if (y.ok) swap(st, s, a.to, a.give, a.want);
    return null;
  }
  function doDeal(st, s, w) {
    const m = mk(st, s); if (m.deal) return 'one private deal a round'; const id = CG.dealsFor(st, s)[w], d = id && dealDef(id); if (!d) return 'HALCYON or the rebels';
    m.deal = id; const side = w === 'halcyon' ? -1 : 1, why = w === 'halcyon' ? 'a private deal with HALCYON' : 'a private deal with the rebels'; ev(st, { t: 'dealt', s, w, id });
    for (const k of Object.keys(d.get || {})) stash(st, s, k, d.get[k], why);
    for (const k of Object.keys(d.research || {})) study(st, s, k, d.research[k], why);
    if (d.clear) { const z = dirtiest(st, s), took = Math.min(d.clear, st.zA[s][z]); st.zA[s][z] -= took; ev(st, { t: 'clear', s, z, n: took }); }
    if (d.wake && st.pods > 0 && room(st, s)) { const c = newColonist(st, s); st.pods--; ev(st, { t: 'wake', s, cid: c.id, why }); }
    meter(st, s, -side, why); doubt(st, side, null, 'somebody made a private deal');
    if (!(hash(`${st.seed}|${st.round}|${s}|${w}|found`) % X.market.found)) { ev(st, { t: 'caught', s, w }); log(st, `People find out: ${fname(st, s)} made a private deal with ${w === 'halcyon' ? 'HALCYON' : 'the rebels'}.`, { s, big: 1 }); greed(st, s, why); for (const o of SEATS) if (o !== s) rel(st, o, s, -1, 'made a private deal'); }
    return null;
  }

  // ---------- 4. build and burn ----------
  // a building's colour: energy blue (Zenith), food and water green (Verdant), metal brown (Forge), everything else red (Dusk)
  const lineFac = l => ({ energy: 'zenith', food: 'verdant', o2: 'verdant', metal: 'forge' })[l] || 'dusk';
  CG.lineFac = lineFac;
  // the more you own, the dearer the next one: +1 metal for every X.crowd buildings on your grid
  CG.crowd = (st, s) => Math.floor(blds(st, s).length / X.crowd);
  function costOf(st, s, bid) {
    const d = B[bid]; let c = d.cost;
    if (perk(st, s, 'prefab')) c--;
    if (tech(st, s, 'frames')) c--;
    if (lawIs(st, 'openland') && d.tier === 1) c--;
    if (lawIs(st, 'drive')) c--;
    if (lawIs(st, 'cleanq')) c += d.kind === 'heavy' ? 1 : d.kind === 'clean' ? -1 : 0;
    c += CG.crowd(st, s);
    return Math.max(1, c);
  }
  CG.costOf = costOf;
  // can s build bid at all (ignoring where)? returns null or the reason
  function canBuild(st, s, bid, useBp) {
    const d = B[bid], p = st.P[s];
    if (!d) return 'no such building';
    if (blds(st, s).filter(b => b.id === bid).length >= X.maxCopies[d.tier]) return d.tier === 1 ? 'you have two already' : 'you have one already';
    const miss = d.needs.filter(n => !has(st, s, n));
    if (miss.length && !p.bpFor[bid]) { if (!(useBp && miss.length === 1 && p.bps > 0)) return 'needs ' + miss.map(n => B[n].short).join(' + '); }
    if (p.stash.metal < costOf(st, s, bid)) return `needs ${costOf(st, s, bid)} metal`;
    if (d.tier === 3 && p.stash.rare < 1 && p.stash.art < 1) return 'needs a rare metal or an artifact';
    return null;
  }
  CG.canBuild = canBuild;
  function fits(st, s, bid, x, y, rot) {
    const [w, h] = dims(bid, rot);
    if (x < 0 || y < 0 || x + w > N || y + h > N) return 'off the grid';
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { if (!st.P[s].open[idx(i, j)]) return 'not your land yet'; if (occupant(st, s, i, j)) return 'something is built there'; }
    return null;
  }
  CG.fits = fits;
  function occupant(st, s, x, y) { const M = st.B; for (const i in M) { const b = M[i]; if (b.owner === s && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return b; } return null; }
  CG.occupant = occupant;
  function placeB(st, s, bid, x, y, rot) {
    const [w, h] = dims(bid, rot), iid = 'b' + (st.nB++);
    st.B[iid] = { iid, id: bid, owner: s, x, y, w, h, crew: [], dark: 0, half: 0, built: st.round };
    return st.B[iid];
  }
  // the tech tree: research buys the next thing in a branch, in order. A Lab someone runs makes each cost 1 less
  function techCost(st, s, id) { const lab = blds(st, s).some(b => B[b.id].lab && b.crew.length && !isDark(st, b)); return Math.max(1, X.techs[id].cost - (lab ? 1 : 0)); }
  CG.techCost = techCost;
  function techWhy(st, s, id) {
    const T = X.techs[id], p = st.P[s]; if (!T) return 'no such research';
    if (tech(st, s, id)) return 'you know this already';
    const br = X.TECHS.filter(x => X.techs[x].kind === T.kind), i = br.indexOf(id); if (i > 0 && !tech(st, s, br[i - 1])) return `learn ${X.techs[br[i - 1]].name} first`;
    const c = techCost(st, s, id); if (p.research[T.kind] < c) return `needs ${c} ${X.research[T.kind].full}, and you have ${p.research[T.kind]}`;
    return null;
  }
  CG.techWhy = techWhy;
  function doTech(st, s, id) {
    const why = techWhy(st, s, id); if (why) return why;
    const T = X.techs[id], c = techCost(st, s, id); st.P[s].research[T.kind] -= c; st.P[s].techs.push(id); st.stats.techs++;
    ev(st, { t: 'tech', s, id, n: c }); if (T.kind === 'ai') doubt(st, 1, s, `${fname(st, s)} learned to do without HALCYON`);
    log(st, `${fname(st, s)} learns ${T.name}: ${T.text}`, { s, big: 1 });
    return null;
  }
  PH.build = (st, s) => {
    const p = st.P[s];
    if (p.doneR === st.round) return null;
    return { k: 'build', who: s };
  };
  function doBuild(st, s, a) {
    const p = st.P[s], d = B[a.bid];
    const why = canBuild(st, s, a.bid, a.bp) || fits(st, s, a.bid, a.x, a.y, a.rot);
    if (why) return why;
    const miss = d.needs.filter(n => !has(st, s, n));
    if (miss.length && !p.bpFor[a.bid]) stash(st, s, 'bps', -1, 'used to build ' + d.short + ' without its ' + miss.map(n => B[n].short).join(' + '));
    if (p.bpFor[a.bid]) delete p.bpFor[a.bid];
    stash(st, s, 'metal', -costOf(st, s, a.bid), 'built ' + d.short);
    if (d.tier === 3) { if (p.stash.rare > 0) stash(st, s, 'rare', -1, 'built ' + d.short); else stash(st, s, 'art', -1, 'built ' + d.short); }
    const b = placeB(st, s, a.bid, a.x, a.y, a.rot);
    p.builtR++; st.stats.built++;
    track(st, s, lineFac(d.line), d.tier, 'built ' + d.short); // its tier, in its own colour
    if (d.kind === 'clean') { meter(st, s, -1, 'built clean'); doubt(st, 1, s, 'a clean ' + d.short); }
    if (d.kind === 'heavy') { meter(st, s, 1, 'built heavy'); doubt(st, -1, s, 'the AI is pleased with the new ' + d.short); }
    if (lawIs(st, 'drive')) addAeth(st, s, bZone(b), 1, 'build drive');
    ev(st, { t: 'built', s, iid: b.iid, bid: a.bid, ai: d.kind });
    log(st, `${p.name} builds a ${d.name}.`, { s });
    if (d.tier >= 2 && !p.perkDone['t' + d.tier]) push(st, 'perkOffer:' + s + '-t' + d.tier);
    return null;
  }
  // scrapping gives back half the metal; replacing is a scrap and a build in one step, in the old building's spot
  function scrapB(st, s, b) {
    const p = st.P[s];
    for (const cid of b.crew) unassign(st, st.col[cid]);
    delete st.B[b.iid];
    stash(st, s, 'metal', Math.floor(B[b.id].cost / 2), 'scrapped ' + B[b.id].short + ' (half its cost back)');
    ev(st, { t: 'scrap', s, bid: b.id, iid: b.iid, x: b.x, y: b.y, w: b.w, h: b.h });
    log(st, `${p.name} scraps their ${B[b.id].short}.`, { s });
  }
  // can s put bid where b stands (after scrapping b)? null or the reason; also used by the screen and the bots
  function replaceWhy(st, s, iid, bid, x, y, rot, useBp) {
    const b = st.B[iid];
    if (!b || b.owner !== s) return 'not your building';
    if (!B[bid]) return 'no such building';
    const t = clone(st); scrapB(t, s, t.B[iid]);
    const why = canBuild(t, s, bid, useBp); if (why) return why;
    if (x == null) return CG.placements(t, s, bid).some(pl => overlaps(b, bid, pl)) ? null : 'it does not fit where the ' + B[b.id].short + ' stands';
    const w2 = fits(t, s, bid, x, y, rot); if (w2) return w2;
    if (!overlaps(b, bid, { x, y, rot })) return 'the new building goes where the old one stood';
    return null;
  }
  CG.replaceWhy = replaceWhy;
  function overlaps(b, bid, pl) { const [w, h] = dims(bid, pl.rot); return !(pl.x + w <= b.x || b.x + b.w <= pl.x || pl.y + h <= b.y || b.y + b.h <= pl.y); }
  CG.overlaps = overlaps;
  function doReplace(st, s, a) {
    const why = replaceWhy(st, s, a.iid, a.bid, a.x, a.y, a.rot, a.bp); if (why) return why;
    const old = st.B[a.iid].id;
    scrapB(st, s, st.B[a.iid]);
    const w2 = doBuild(st, s, a); if (w2) return w2;
    ev(st, { t: 'replaced', s, from: old, bid: a.bid });
    return null;
  }
  function doStart(st, s, a) {
    const p = st.P[s], step = st.step;
    if (step.need.indexOf(a.bid) < 0) return 'place your ' + step.need.map(b => B[b].short).join(' and ');
    const why = fits(st, s, a.bid, a.x, a.y, a.rot); if (why) return why;
    const b = placeB(st, s, a.bid, a.x, a.y, a.rot); p.startPlaced.push(a.bid);
    ev(st, { t: 'built', s, iid: b.iid, bid: a.bid });
    return null;
  }
  function doOpen(st, s, cell) {
    const p = st.P[s];
    if (p.plots <= 0) return 'no land to open';
    if (cell < 0 || cell >= N * N || p.open[cell]) return 'that plot is open already';
    const x = cell % N, y = Math.floor(cell / N);
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const u = x + dx, v = y + dy; return u >= 0 && v >= 0 && u < N && v < N && p.open[idx(u, v)]; })) return 'land opens next to land you have';
    p.open[cell] = 1; p.plots--; ev(st, { t: 'open', s, cell });
    return null;
  }

  PH.approve = (st, arg) => {
    const [s, n] = arg.split(','); const rc = st.cz.supply;
    if (!rc || rc === s || lawIs(st, 'freetrade')) { if (rc === s && !lawIs(st, 'freetrade')) greed(st, s, 'gave themselves metal from the pot'); grantMetal(st, s, +n, true); return null; }
    return { k: 'approve', who: rc, for: s, n: +n };
  };
  function grantMetal(st, s, n, ok) {
    st.flags['req' + s] = 1;
    if (!ok) { ev(st, { t: 'req', s, ok: 0 }); log(st, `The Supply Czar refuses ${fname(st, s)} metal from the pot.`, { s }); return; }
    const take = Math.min(n, st.pot.metal); potMove(st, 'metal', -take, `given to ${fname(st, s)}`, 'taken', s); stash(st, s, 'metal', take, 'drawn from the shared pot');
    ev(st, { t: 'req', s, ok: 1, n: take }); log(st, `${fname(st, s)} draws ${take} metal from the pot.`, { s });
  }

  // the colony drinks, eats and burns power
  function upkeepOf(st, s, b) {
    const d = B[b.id]; let u = d.up;
    if (u <= 0 || b.noUp === st.round) return 0; // Dim the Mirrors
    const near = blds(st, s).filter(o => o !== b && B[o.id].relay && !isDark(st, o) && adjacent(o, b));
    u -= near.length;
    for (const o of near) if (o.crew.some(cid => st.col[cid] && st.col[cid].loyal === 'zenith')) u -= 1;
    if (perk(st, s, 'relayplus') && blds(st, s).some(o => B[o.id].relay && bZone(o) === bZone(b))) u = 0;
    return Math.max(0, u);
  }
  CG.upkeepOf = upkeepOf;
  function needs(st, s) {
    const p = st.P[s], n = awake(st, s).length, more = lawIs(st, 'ration') ? 2 : 0, m = st.mods[s] || { eat: {}, bupk: 0 };
    const out = { o2: Math.ceil(n / (X.burn.water + more)), food: Math.ceil(n / (X.burn.per + more)), energy: 0 };
    for (const b of blds(st, s)) if (b.crew.length && !isDark(st, b)) out.energy += upkeepOf(st, s, b);
    out.energy = Math.max(0, out.energy + (m.bupk || 0));
    for (const k of RES3) out[k] = Math.max(0, out[k] + ((m.eat && m.eat[k]) || 0));
    return out;
  }
  CG.needs = needs;
  PH.burn = st => {
    if (st.flags.burnt) return null;
    st.flags.burnt = 1;
    for (const s of SEATS) { const n = needs(st, s); for (const k of RES3) if (n[k]) uses(st, s, k, n[k], k === 'energy' ? 'power' : 'eat'); }
    const pods = Math.ceil(st.pods / X.burn.podsPerEnergy);
    const short = {};
    for (const k of RES3) {
      // the trips' supplies left the pot already; the rest leaves now, one line for each reason
      const by = {}; for (const s of SEATS) for (const g of Object.keys((st.P[s].useBy || {})[k] || {})) by[g] = (by[g] || 0) + st.P[s].useBy[k][g];
      if (k === 'energy' && pods) by.pods = pods;
      let miss = 0;
      for (const g of ['wake', 'eat', 'power', 'pods', 'lines', 'cut']) if (by[g]) miss += by[g] + potMove(st, k, -by[g], X.useWhy[g][k === 'o2' ? 'o2' : 'all'] || X.useWhy[g].all, g);
      if (miss > 0) short[k] = miss;
    }
    ev(st, { t: 'burn', pods, paid: Object.fromEntries(SEATS.map(s => [s, Object.assign({}, st.P[s].paid)])), use: Object.fromEntries(SEATS.map(s => [s, Object.assign({}, st.P[s].use)])), made: Object.fromEntries(SEATS.map(s => [s, Object.assign({}, st.P[s].made)])), short });
    st.short = short; st.tally = tally(st); st.lastMade = Object.fromEntries(RES3.map(k => [k, SEATS.reduce((a, s) => a + st.P[s].made[k], 0)]));
    for (const s of SEATS) if (st.P[s].made.food >= Math.ceil(awake(st, s).length / X.burn.per)) st.P[s].g.okFood++; // your farms fed your people
    const ks = Object.keys(short);
    if (!ks.length) { log(st, 'Everyone has enough: no shortage this round.'); }
    else doubt(st, 1, null, 'a shortage: the AI let the colony run short');
    for (const k of ks) { st.stats.short[k]++; push(st, 'punish:' + k); }
    // settlers make Aether; the AI drinks; laws
    for (const s of SEATS) {
      if (!has(st, s, 'hospital')) { const n = Math.floor(awake(st, s).length / X.burn.settlers) + ((st.mods[s] && st.mods[s].settA) || 0); if (n > 0) addAeth(st, s, busiestZone(st, s), n, 'settlers'); }
      if (!st.reckoned) for (let z = 0; z < 4; z++) if (st.zA[s][z] >= 1) { st.zA[s][z]--; st.drunk++; }
      if (lawIs(st, 'due') && gridAeth(st, s) >= 10) { const p = st.P[s]; if (p.stash.metal) { stash(st, s, 'metal', -1, 'Dirty air tax (law): 10+ Aether on your grid'); potMove(st, 'metal', 1, `${fname(st, s)}'s dirty air tax`, 'other', s); } }
    }
    return null;
  };
  // the round's sums, for the screen: per thing, what the pot had, every reason it moved, and what is left
  function tally(st) {
    const out = {}; for (const k of ['food', 'o2', 'energy', 'metal']) { const g = {}; for (const x of st.led.l) if (x.k === k) { const y = g[x.g] = g[x.g] || { g: x.g, n: 0, miss: 0 }; y.n += x.n; y.miss += Math.max(0, x.n - x.want); } out[k] = { at: st.led.at[k] || 0, rows: Object.values(g), left: st.pot[k] || 0 }; }
    return out;
  }
  CG.tally = tally;
  // what tonight will take, before it happens: eating, waking (this round's so far), power, the sleeping pods. All of it,
  // not only the meals: it is what the pot must hold when the round ends
  CG.tonight = function (st) {
    const out = {}; for (const k of RES3) out[k] = { by: {}, all: 0 };
    const add = (k, g, n) => { if (n) { out[k].by[g] = (out[k].by[g] || 0) + n; out[k].all += n; } };
    for (const s of SEATS) { const n = needs(st, s); for (const k of RES3) { add(k, k === 'energy' ? 'power' : 'eat', n[k]); for (const g of Object.keys((st.P[s].useBy || {})[k] || {})) add(k, g, st.P[s].useBy[k][g]); } }
    add('energy', 'pods', Math.ceil(st.pods / X.burn.podsPerEnergy));
    if (st.flags.burnt) for (const k of RES3) out[k] = { by: {}, all: 0 };
    return out;
  };
  function busiestZone(st, s) { const n = [0, 0, 0, 0]; for (const b of blds(st, s)) n[bZone(b)] += b.crew.length; let z = 0; for (let i = 1; i < 4; i++) if (n[i] > n[z]) z = i; return z; }
  const CZ_OF = { o2: 'supply', food: 'supply', energy: 'energy' };
  CG.CZ_OF = CZ_OF;
  function blameOf(st, k) {
    const low = SEATS.slice().sort((a, b) => st.P[a].made[k] - st.P[b].made[k] || st.prio.indexOf(a) - st.prio.indexOf(b))[0];
    const high = SEATS.slice().sort((a, b) => st.P[b].use[k] - st.P[a].use[k] || st.prio.indexOf(a) - st.prio.indexOf(b))[0];
    return { low, high };
  }
  CG.blameOf = blameOf;
  PH.punish = (st, k) => {
    if (st.flags['pun' + k]) return null;
    const cz = st.cz[CZ_OF[k]];
    const bl = blameOf(st, k);
    if (!cz) { punish(st, k, bl.low); return null; }
    { const f = safeFrom(st, cz), ok = ['low', 'high'].filter(x => bl[x] !== f), other = bl.low === f ? bl.high : bl.low; // the closest leader can't be blamed, unless the only other one is the Czar
      return { k: 'punish', who: cz, res: k, low: bl.low, high: bl.high, n: st.short[k], opts: !ok.length || other === cz ? ['low', 'high'] : ok }; }
  };
  function punish(st, k, s) {
    st.flags['pun' + k] = 1;
    const p = st.P[s]; let n = st.short[k];
    const czs = CZ_OF[k]; if (st.cz[czs]) st.crisis[czs] = `the colony ran short of ${st.crisis[czs] && czs === 'supply' ? 'food and water' : X.res[k].name.toLowerCase()}`;
    st.crisis.president = 1;
    if (!st.reckoned && aiZone(st, s) === 'devoted') { ev(st, { t: 'punish', s, k, n, covered: 'ai' }); log(st, `${p.name} is blamed for the ${X.res[k].name.toLowerCase()} shortage, but the AI covers for them.`, { s }); return; }
    if (!st.reckoned && aiZone(st, s) === 'favoured' && p.cover > 0) { p.cover--; ev(st, { t: 'punish', s, k, n, covered: 'ai' }); log(st, `${p.name} is blamed for the shortage; the AI covers it, once.`, { s }); return; }
    const pay = lawIs(st, 'sealed') ? 0 : Math.min(p.stash[k], n); stash(st, s, k, -pay, `blamed for the ${X.res[k].name.toLowerCase()} shortage`); n -= pay;
    const what = [];
    if (pay) what.push(`pays ${pay} from their stash`);
    if (n > 0) {
      if (k === 'energy') {
        p.podsShut = st.round + 1;
        const bs = blds(st, s).filter(b => !isDark(st, b)).sort((a, b) => b.built - a.built || (a.iid < b.iid ? 1 : -1));
        const go = Math.max(1, Math.ceil(n / 3)), off = bs.slice(0, go);
        for (const b of off) { b.dark = st.round + 1; ev(st, { t: 'dark', s, iid: b.iid, why: 'blackout' }); }
        what.push(`their pods stay shut and ${off.length} building${off.length === 1 ? '' : 's'} go dark next round`);
      } else {
        const hits = Math.max(1, Math.ceil(n / (k === 'o2' ? 2 : 3)));
        const cs = awake(st, s).filter(c => c.state === 'awake').sort((a, b) => a.skill - b.skill || b.health - a.health);
        for (let i = 0; i < Math.min(hits, cs.length); i++) hurt(st, cs[i].id, null);
        what.push(`${Math.min(hits, cs.length)} of their people ${k === 'o2' ? 'go thirsty' : 'go hungry'}`);
      }
    }
    ev(st, { t: 'punish', s, k, n: st.short[k], what: what.join(', and ') });
    log(st, `${X.res[k].name} shortage of ${st.short[k]}. The ${X.czars[czs].name} blames ${p.name}: ${what.join(', and ') || 'nothing more'}.`, { s, big: 1 });
  }

  // no President and no Czar to pick (it can't happen after the first round's seats): the dirtiest grids take it
  function aimList(st) {
    const sc = s => gridAeth(st, s);
    return openTo(st, null).sort((a, b) => sc(b) - sc(a) || st.prio.indexOf(a) - st.prio.indexOf(b));
  }
  CG.aimList = aimList;
  function shielded(st, s, b) {
    if (b.guard) return true; // Break Camp
    return blds(st, s).some(v => B[v.id].shield && !isDark(st, v) && (v === b || adjacent(v, b)));
  }
  CG.shielded = shielded;
  PH.roundEnd = st => {
    const R = st.round;
    // Czars: a crisis costs the seat next round; a clean round earns the colony's thanks
    for (const cz of X.CZ) {
      const h = st.cz[cz]; if (!h) continue;
      if (st.crisis[cz]) {
        (st.noHold[h] = st.noHold[h] || {})[cz] = R + 1;
        if (cz !== 'president') { st.cz[cz] = null; const why = `a crisis on this seat's watch (${typeof st.crisis[cz] === 'string' ? st.crisis[cz] : 'a crisis'}), so that leader is barred from it next round`; ev(st, { t: 'czar', cz, s: null, from: h, how: 'crisis', why }); czWhy(st, cz, null, why, 'crisis'); } // no log line here: the bots' coins read the log's length
      } else if (cz !== 'president') stash(st, h, 'metal', 1, `thanks: a clean round as ${X.czars[cz].name}`);
    }
    // healing
    for (const c of Object.values(st.col)) if (c.state === 'awake' && c.health === 1 && c.healAt <= R) { c.health = 2; ev(st, { t: 'healed', s: c.owner, cid: c.id }); }
    // collapse
    if (CG.living(st).length <= 8) { st.collapsed = 1; log(st, 'The colony cannot go on. Too few are left alive.', { big: 1 }); finish(st); return null; }
    return null;
  };
  // ---------- the end (the Volcano update) ----------
  // After round 10: the cubes left per colour. The 3 biggest colours pay; the smallest pays nothing (tied for last: the
  // one with more cubes drawn out is last; still tied, none of those tied pays). Control of a colour: 1 per living
  // awake citizen of its faction + 1 per building on your board one of them runs. The top 3 split the colour's cubes
  // 1/2, 1/3, 1/6 (ties: the higher standing bar in that colour, then they share those places); no control, nothing.
  // viewer: count a rival's citizen by what the viewer knows (a guess until their loyalty shows); none: the truth.
  function control(st, viewer) {
    const J = X.JOBS, inn = {}, out = {}, left = {};
    for (const j of J) { inn[j] = 0; out[j] = (st.cubesOut || {})[j] || 0; left[j] = 0; }
    for (const c of st.bag || []) left[c.job]++;
    for (const j of J) inn[j] = left[j] + out[j];
    const ord = J.slice().sort((a, b) => left[b] - left[a]), low = left[ord[J.length - 1]], tied = J.filter(j => left[j] === low);
    let noPay = tied, rule = 'fewest';
    if (tied.length > 1) { const mo = Math.max(...tied.map(j => out[j])), t2 = tied.filter(j => out[j] === mo); noPay = t2.length === 1 ? t2 : tied; rule = t2.length === 1 ? 'drawn' : 'tied'; }
    const loy = (c, s) => !viewer || s === viewer || c.lk ? c.loyal : c.guess;
    const ctl = {}, pay = {}, rank = {}, AW = {}, BL = {};
    for (const s of SEATS) { pay[s] = {}; AW[s] = awake(st, s); BL[s] = blds(st, s); }
    for (const j of J) {
      const k = X.jobs[j].fac; ctl[j] = {};
      for (const s of SEATS) {
        const people = AW[s].filter(c => loy(c, s) === k).length;
        const runs = BL[s].filter(b => b.crew.some(i => st.col[i] && st.col[i].state === 'awake' && loy(st.col[i], s) === k)).length;
        ctl[j][s] = { n: people + runs, people, runs };
      }
      const l = SEATS.filter(s => ctl[j][s].n > 0).sort((a, b) => ctl[j][b].n - ctl[j][a].n || st.P[b].tr[k] - st.P[a].tr[k] || SEATS.indexOf(a) - SEATS.indexOf(b));
      rank[j] = [];
      let i = 0;
      while (i < l.length && i < X.win.split.length) {
        const grp = l.filter(s => ctl[j][s].n === ctl[j][l[i]].n && st.P[s].tr[k] === st.P[l[i]].tr[k]);
        let w = 0; for (let q = i; q < Math.min(X.win.split.length, i + grp.length); q++) w += X.win.split[q];
        for (const s of grp) { const n = noPay.indexOf(j) >= 0 ? 0 : Math.round(left[j] * w / X.win.of / grp.length); pay[s][j] = n; rank[j].push({ s, place: i + 1, w: w / grp.length, n, tied: grp.length > 1 }); }
        i += grp.length;
      }
    }
    return { in: inn, out, left, noPay, rule, ctl, rank, pay };
  }
  CG.control = control;
  // the secret goal: progress on both sides (the owner sees it; the end shows everyone's)
  function goalCount(st, s) {
    const p = st.P[s], g = p.g, bs = blds(st, s), clean = z => st.zA[s][z] <= 2;
    let open = 0; for (let i = 0; i < N * N; i++) if (p.open[i] && !occupant(st, s, i % N, Math.floor(i / N)) && clean(zoneOf(i % N, Math.floor(i / N)))) open++;
    return {
      metal: { ai: g.fed, planet: g.scrub },
      power: { ai: bs.filter(b => b.crew.length && !isDark(st, b)).length, planet: bs.filter(b => B[b.id].kind === 'clean' && clean(bZone(b))).length },
      harvest: { ai: g.food, planet: g.okFood },
      crew: { ai: g.aiSent, planet: awake(st, s).filter(c => c.health === 2).length },
      land: { ai: bs.reduce((a, b) => a + b.w * b.h, 0), planet: open },
      secrets: { ai: g.buried, planet: g.shown }
    }[p.goal];
  }
  function goalProgress(st, s) {
    const p = st.P[s], G = X.goals[p.goal], n = goalCount(st, s), side = p.side;
    const stepOf = (sd, v) => G[sd].steps.filter(t => v >= t).length;
    const pts = side ? [0].concat(X.goalPts)[stepOf(side, n[side])] : 0;
    return { goal: p.goal, side, n, steps: { ai: G.ai.steps, planet: G.planet.steps }, step: { ai: stepOf('ai', n.ai), planet: stepOf('planet', n.planet) }, pts };
  }
  CG.goalProgress = goalProgress;
  function finalScore(st, s) {
    const C = control(st);
    return X.JOBS.reduce((a, j) => a + (C.pay[s][j] || 0), 0) + goalProgress(st, s).pts;
  }
  CG.finalScore = finalScore;
  // the same sum in plain words, line by line, for the end screen (tests check it adds up to finalScore)
  function scoreParts(st, s) {
    const C = control(st), out = [], place = ['1st', '2nd', '3rd'];
    for (const j of X.JOBS) {
      const J = X.jobs[j], me = (C.rank[j] || []).find(x => x.s === s), c = C.ctl[j][s];
      if (C.noPay.indexOf(j) >= 0) { out.push({ t: `${J.name} (${J.word}): ${C.left[j]} cubes left, the fewest: pays nothing`, n: 0, j }); continue; }
      if (!me) { out.push({ t: `${J.name} (${J.word}): ${C.left[j]} cubes; your control ${c.n}: not in the top 3`, n: 0, j }); continue; }
      out.push({ t: `${J.name} (${J.word}): ${C.left[j]} cubes; your control ${c.n} (${c.people} ${c.people === 1 ? 'person' : 'people'}, ${c.runs} building${c.runs === 1 ? '' : 's'} run): ${place[me.place - 1]}${me.tied ? ', shared' : ''}`, n: me.n, j });
    }
    const g = goalProgress(st, s), G = X.goals[g.goal], sd = g.side || 'ai';
    out.push({ t: `Secret goal: ${G.name}, ${g.side === 'planet' ? 'the free colony\'s side' : 'HALCYON\'s side'}: ${G[sd].text} (${g.n[sd]}; steps ${G[sd].steps.join(', ')})`, n: g.pts, goal: 1 });
    return out;
  }
  CG.scoreParts = scoreParts;
  // mid-game: the Volcano points each would score now, as the viewer can tell (secret goals left out)
  CG.standings = (st, viewer) => { const C = st.over ? null : control(st, viewer); return SEATS.map(s => ({ s, score: st.over ? finalScore(st, s) : X.JOBS.reduce((a, j) => a + (C.pay[s][j] || 0), 0) })).sort((a, b) => b.score - a.score || st.prio.indexOf(a.s) - st.prio.indexOf(b.s)); };
  function finish(st) {
    if (st.over) return;
    st.over = true; st.step = null; st.todo = [];
    const C = control(st);
    st.final = SEATS.map(s => ({ s, score: finalScore(st, s), base: total(st, s) })).sort((a, b) => b.score - a.score || b.base - a.base || st.prio.indexOf(a.s) - st.prio.indexOf(b.s));
    st.winner = st.final[0].s;
    for (const c of Object.values(st.col)) { c.lk = true; c.tk = true; }
    ev(st, { t: 'over', noPay: C.noPay });
    log(st, `The Volcano settles. ${C.noPay.map(j => X.jobs[j].name).join(' and ')} pay${C.noPay.length > 1 ? '' : 's'} nothing. ${fname(st, st.winner)} leads the colony.`, { big: 1 });
  }

  // ---------- everybody chooses at the same time ----------
  // Where the order doesn't matter (who wakes, the cards of a pass, who is sent where, trading, building, the secret goal
  // and the blueprints), whoever is ready first may go first: their turn is moved to the front. Nothing is shown early:
  // cards and people wait for everybody anyway
  const TOGETHER = { open: 'open', place: 'open', pick: 'pick', side: 'side', nominate: 'nominate', draft: 'draft', commit: 'commit', perkOffer: 'build', build: 'build', approve: 'build', market: 'market', answer: 'market' };
  CG.together = st => !!(st.todo.length && groupOf(st.todo[0])); // may the others choose now too?
  const groupOf = t => { const [k, arg] = t.split(':'); return TOGETHER[k] ? TOGETHER[k] + (k === 'draft' ? arg.split(',')[0] : '') : null; };
  function early(st, who) {
    const g = st.todo.length && groupOf(st.todo[0]); if (!g || st.over) return -1;
    for (let i = 0; i < st.todo.length && groupOf(st.todo[i]) === g; i++) { if (st.flags['done:' + st.todo[i]]) continue; const [k, arg] = st.todo[i].split(':'), x = PH[k](st, arg); if (x && x.who === who) return i; }
    return -1;
  }
  // the choice a leader could make now: the current one if it is theirs, or theirs in the same group. Or null
  CG.stepFor = function (st, who) {
    if (!st || !st.step) return null; if (st.step.who === who) return st.step;
    const i = early(st, who); if (i < 0) return null; const [k, arg] = st.todo[i].split(':'); return PH[k](st, arg);
  };

  // ---------- actions ----------
  CG.applyInPlace = function (st, who, a) {
    st.lastRefused = null; st.ev = [];
    const refuse = why => { st.lastRefused = { why, a }; return st; };
    if (st.over) return refuse('the game is over');
    if (!st.step) return refuse('nothing to do');
    if (who !== st.step.who) { const i = early(st, who); if (i < 0) return refuse('not your turn'); const t = st.todo.splice(i, 1)[0], [k, arg] = t.split(':'); st.todo.unshift(t); st.step = PH[k](st, arg); }
    const s = st.step;
    if (!a || typeof a !== 'object') return refuse('no action');
    const t = a.type;
    let why = null;
    switch (s.k) {
      case 'place': if (t !== 'place') return refuse('place a building'); why = doStart(st, who, a); break;
      case 'wake': {
        if (t !== 'wake' || !Array.isArray(a.ids)) return refuse('pick who wakes');
        const ids = uniq(a.ids);
        if (ids.length !== s.n || ids.length !== a.ids.length) return refuse(`pick ${s.n}`);
        if (ids.some(id => s.opts.indexOf(id) < 0)) return refuse('pick from the line-up');
        const jobs = {}; if (!s.open && a.as) for (const id of ids) if (a.as[id] && a.as[id] !== 'civilian') { if (X.SPECS.indexOf(a.as[id]) < 0) return refuse('no such job'); jobs[id] = a.as[id]; }
        if (Object.keys(jobs).length * X.wakeAs > st.P[who].stash.metal) return refuse(`waking specialists costs ${X.wakeAs} metal each`);
        if (s.open) { setPicks(st, who, ids); dropLineup(st, who); ev(st, { t: 'picked', s: who, ids }); }
        else doWake(st, who, ids, jobs);
        break;
      }
      case 'law': if (t !== 'law' || s.opts.indexOf(a.id) < 0) return refuse('pick one of the three laws');
        st.law = { fac: st.ruling, id: a.id, by: who, round: st.round }; st.flags.lawDone = 1; st.stats.laws.push(a.id); judge(st, who, st.ruling, `you made a ${X.tracks[st.ruling].name} law`);
        if (a.id === 'oath') for (const o of SEATS) meter(st, o, 1, 'the loyalty oath');
        ev(st, { t: 'law', id: a.id, s: who }); log(st, `${fname(st, who)} passes a law: ${X.laws[st.ruling].find(l => l.id === a.id).name}.`, { big: 1, s: who }); break;
      case 'order': if (t !== 'order' || ['obey', 'change', 'defy', 'expose'].indexOf(a.choice) < 0) return refuse('obey, change, defy or expose');
        doOrder(st, a); break;
      case 'draft': {
        if (t !== 'draft') return refuse('play one of your cards');
        const d = st.draft, c = d && (d.hands[who] || []).find(x => x.id === a.card);
        if (!c) return refuse('play a card from your hand');
        // a mixed card: the end you play (a.loc) names the place and the cube
        const ends = X.ends(cardDef(c.id) || c), loc = a.loc || c.loc;
        if (ends.indexOf(loc) < 0) return refuse('pick one end of the card');
        d.pend[who] = { id: c.id, loc, job: X.locs[loc].job }; ev(st, { t: 'drafted', s: who }); break;
      }
      case 'recommend': if (t !== 'recommend' || s.opts.indexOf(a.mid) < 0) return refuse('recommend one of the missions'); st.recPres = a.mid; log(st, `The President recommends ${mdef(a.mid).name}.`, { s: who }); break;
      case 'supply': {
        const g = t === 'supply' && a.give && typeof a.give === 'object' ? a.give : null; if (!g) return refuse('say which places get supplies');
        let sum = 0; for (const m of Object.keys(g)) { if (s.mids.indexOf(m) < 0) return refuse('only the places with votes'); if (!Number.isInteger(g[m]) || g[m] < 0) return refuse('whole packs only'); sum += g[m]; }
        if (sum > s.max) return refuse(`the pot holds ${s.max} packs`);
        setSupply(st, who, s.cz, g); ev(st, { t: 'supplies', s: who }); break;
      }
      case 'announce': {
        const ms = t === 'announce' && Array.isArray(a.mids) ? uniq(a.mids) : [];
        if (ms.length < s.min || ms.length > s.max || ms.some(m => s.mids.indexOf(m) < 0)) return refuse(`announce ${s.min} to ${s.max} of the places with votes`);
        if (a.give) return refuse('the Mission Czar cannot move supplies');
        announce(st, who, s.cz, ms); break;
      }
      case 'commit': {
        if (t !== 'commit' || !a.plan || typeof a.plan !== 'object') return refuse('send your people');
        why = validPlan(st, who, a.plan, s.forced); if (why) break;
        const plan = {}; for (const c of awake(st, who)) plan[c.id] = a.plan[c.id] && canWork(st, c) ? a.plan[c.id] : 'rest';
        for (const k of Object.keys(s.forced)) plan[k] = s.forced[k];
        st.plan[who] = plan; st.commit[who] = 1; ev(st, { t: 'committed', s: who }); break;
      }
      case 'hit': {
        if (t !== 'hit' || s.opts.indexOf(a.to) < 0) return refuse(s.n > 1 ? 'pick two leaders to take it' : 'pick a leader to take it');
        doHit(st, who, a.to.split('.')); break;
      }
      case 'reply': if (t !== 'reply' || s.opts.indexOf(a.to) < 0) return refuse(s.gift ? 'pick who gets the reward' : s.n > 1 ? 'pick two leaders to take it' : 'pick a leader to take it'); doReply(st, who, s.str, a.to.split('.')); break;
      case 'nominate': { const r = a.run; if (t !== 'nominate' || !r || typeof r !== 'object' || Object.keys(r).length !== Object.keys(s.opts).length || Object.keys(s.opts).some(k => s.opts[k].indexOf(r[k]) < 0)) return refuse('put up one of your own people for each side you have'); st.flags.put[who] = Object.assign({}, r); } ev(st, { t: 'nominated', s: who }); break;
      case 'side': if (t !== 'side' || s.opts.indexOf(a.side) < 0) return refuse('HALCYON\'s side or the free colony\'s'); st.P[who].side = a.side; ev(st, { t: 'side', s: who }); break;
      case 'give': if (t !== 'give' || s.opts.indexOf(a.to) < 0) return refuse('pick one of the leaders who tied'); doGive(st, who, s, a.to); break;
      case 'claim': if (t !== 'claim' || s.opts.indexOf(a.i) < 0) return refuse('pick one of the prizes left'); doClaim(st, who, s, a.i); break;
      case 'hurt': if (t !== 'hurt' || s.pool.indexOf(a.cid) < 0) return refuse('pick who is hurt'); hurt(st, a.cid, s.mid); turnAway(st, who, st.col[a.cid]); rel(st, st.col[a.cid].owner, who, -1, 'picked their colonist to be hurt'); break;
      case 'sabotage': {
        if (t !== 'sabotage') return refuse('pick a building to switch off');
        const b = st.B[a.iid]; if (!b || b.owner === who) return refuse('a rival\'s building'); if (foes(st, who).indexOf(b.owner) < 0) return refuse('the closest leader is safe from you');
        b.dark = Math.max(b.dark, st.round + 1); st.flags['sab' + who] = 1; ev(st, { t: 'dark', s: b.owner, iid: b.iid, why: 'sabotage', by: who });
        log(st, `Someone switches off ${fname(st, b.owner)}'s ${B[b.id].short} in the night.`, { s: b.owner }); break;
      }
      case 'find': if (t !== 'find' || ['keep', 'sell', 'share'].indexOf(a.choice) < 0) return refuse('keep, sell or share'); doFind(st, who, s, a.choice); break;
      case 'meet': if (t !== 'meet' || ['home', 'leave'].indexOf(a.choice) < 0) return refuse('bring them home or leave them'); doMeet(st, who, s, a.choice); break;
      case 'grant': if (t !== 'grant' || SEATS.indexOf(a.to) < 0) return refuse('give the land to a leader');
        st.P[a.to].plots += s.n; st.flags.granted = 1; if (a.to === who) greed(st, who, 'kept the land for themselves'); rel(st, a.to, who, 1, 'granted them land'); ev(st, { t: 'land', s: a.to, n: s.n, by: who }); log(st, `The President grants ${fname(st, a.to)} ${s.n} plots of land.`, { s: a.to }); break;
      case 'perk': {
        if (t !== 'perk' || s.opts.indexOf(a.id) < 0) return refuse('pick one of the three blueprints');
        const p = st.P[who]; p.perks.push(a.id); p.perkDone[s.why] = 1;
        if (a.id === 'surveyor') p.plots += 4;
        if (a.id === 'skip') stash(st, who, 'bps', 1, 'the ' + X.perks.skip.name + ' blueprint');
        if (a.id === 'reader') for (const c of awake(st, who)) c.lk = true;
        ev(st, { t: 'perk', s: who, id: a.id }); log(st, `${p.name} takes a blueprint: ${X.perks[a.id].name}.`, { s: who }); break;
      }
      case 'market': {
        if (t === 'offer') why = doOffer(st, who, a); else if (t === 'deal') why = doDeal(st, who, a.with); else if (t === 'done') mk(st, who).done = 1; else why = 'make an offer, a private deal, or done';
        break;
      }
      case 'answer': {
        if (t !== 'answer') return refuse('yes or no'); const o = st.offers[s.id]; delete st.offers[s.id];
        const gone = a.ok && (badBag(st, o.from, o.give) || badBag(st, who, o.want));
        ev(st, { t: 'offered', from: o.from, to: who, ok: a.ok && !gone ? 1 : 0, why: gone ? 'it is not there any more' : a.ok ? 'they said yes' : 'they said no' }); if (a.ok && !gone) swap(st, o.from, who, o.give, o.want); break;
      }
      case 'build': {
        const p = st.P[who];
        if (t === 'build') why = doBuild(st, who, a);
        else if (t === 'open') why = doOpen(st, who, a.cell);
        else if (t === 'withdraw') { if (st.flags['req' + who]) why = 'you asked already this round'; else if (st.pot.metal <= 0) why = 'the pot has no metal'; else { st.flags['req' + who] = 1; st.todo.unshift('approve:' + who + ',' + (lawIs(st, 'freetrade') ? 3 : 2) + ',' + (st.nTok = (st.nTok || 0) + 1)); } }
        else if (t === 'trade') { if (p.stash.goods <= 0) why = 'no trade goods'; else if (['o2', 'food', 'energy', 'metal'].indexOf(a.res) < 0) why = 'trade for water, food, energy or metal'; else { const n = lawIs(st, 'amnesty') ? 2 : 1; if (a.res === 'metal') { const tk = Math.min(n, st.pot.metal); if (!tk) { why = 'the pot has no metal'; break; } potMove(st, 'metal', -tk, `${fname(st, who)} traded goods for it`, 'taken', who); stash(st, who, 'metal', tk, 'traded goods for metal from the pot'); } else stash(st, who, a.res, n, 'traded goods'); stash(st, who, 'goods', -1, 'traded for ' + X.res[a.res].name.toLowerCase()); ev(st, { t: 'trade', s: who, res: a.res }); } }
        else if (t === 'feed') { if (p.stash.metal <= 0) why = 'no metal to give'; else { stash(st, who, 'metal', -1, 'delivered to the AI'); p.g.fed++; st.coreFed = (st.coreFed || 0) + 1; ev(st, { t: 'fed', s: who }); if (p.g.fed % 2 === 0) doubt(st, -1, who, `${p.name} delivered metal to the AI`); } }
        else if (t === 'scrub') { const z = dirtiest(st, who); if (p.stash.metal <= 0) why = 'no metal to spend'; else if (!st.zA[who][z]) why = 'no Aether on your grid'; else { stash(st, who, 'metal', -1, 'spent cleaning Aether'); st.zA[who][z]--; p.g.scrub++; cleaned(st, who, 1); ev(st, { t: 'clear', s: who, z, n: 1 }); } }
        else if (t === 'tech') why = doTech(st, who, a.id);
        else if (t === 'scrap') { const b = st.B[a.iid]; if (!b || b.owner !== who) why = 'not your building'; else scrapB(st, who, b); }
        else if (t === 'replace') why = doReplace(st, who, a);
        else if (t === 'done') { if (p.plots > 0 && openable(st, who).length) why = 'open your new land first'; else p.doneR = st.round; }
        else why = 'build, open land, ask for metal, trade, feed the AI, scrub Aether, scrap, replace, or done';
        break;
      }
      case 'approve': if (t !== 'approve') return refuse('approve or refuse'); grantMetal(st, s.for, s.n, !!a.ok); rel(st, s.for, who, a.ok ? 1 : -1, a.ok ? 'let them draw metal' : 'refused them metal'); break;
      case 'punish': if (t !== 'punish' || (s.opts || ['low', 'high']).indexOf(a.pick) < 0) return refuse('the closest leader is safe from you'); punish(st, s.res, s[a.pick]); if (s[a.pick] !== who) hurtSide(st, who, s[a.pick], `${fname(st, who)} blamed them for the shortage`); rel(st, s[a.pick], who, -1, 'blamed them for the shortage'); break;
      default: return refuse('unknown step');
    }
    if (why) { st.lastRefused = { why, a }; return st; }
    if (ONE[s.k] && st.todo[0]) st.flags['done:' + st.todo[0]] = 1;
    ev(st, { t: 'acted', s: who, k: s.k }); // what the action itself did comes before this; what followed, after
    st.step = null;
    if (st._pv) return st; // a preview (CG.preview): stop here
    advance(st);
    return st;
  };
  const ONE = { reply: 1, answer: 1, draft: 1, give: 1, claim: 1, order: 1, recommend: 1, go: 1, hurt: 1, sabotage: 1, find: 1, meet: 1, grant: 1, perk: 1, approve: 1, punish: 1 };
  CG.apply = function (st, who, a) { return CG.applyInPlace(clone(st), who, a); };
  // ---------- the forecast: who holds which seat next, and who wins the next election ----------
  // Runs the same rules on a light copy: a crisis so far costs its seat at the round's end; the election (if one is
  // due) goes to the most votes (viewer: rivals' people nobody has read count by the guess); the President then fills the seats. proj adds to the standing
  // ({ tr: { s0: { forge: 2 } } }) to show what a plan would do. Nothing random is read: a tie that lots would break
  // is reported as a tie.
  CG.forecast = function (st, proj) {
    proj = proj || {};
    const f = { _fc: 1, round: st.round, P: {}, cz: Object.assign({}, st.cz), noHold: clone(st.noHold || {}), prio: st.prio, rel: clone(st.rel || {}),
      log: [], ev: [], czWhy: {}, flags: {}, over: false, reckoned: st.reckoned };
    for (const s of SEATS) { const tr = Object.assign({}, st.P[s].tr), d = (proj.tr && proj.tr[s]) || {}; for (const k of Object.keys(d)) tr[k] += d[k]; f.P[s] = { name: st.P[s].name, tr }; }
    for (const r of proj.rel || []) (f.rel[r.from] = f.rel[r.from] || {})[r.to] = (f.rel[r.from][r.to] || 0) + r.n; // a grudge or favour the choice would make can tip a tied seat
    const pending = st.todo.indexOf('seats') >= 0;
    let elect;
    if (!pending) {
      if (st.round >= X.game.rounds) return { round: st.round, seats: Object.fromEntries(X.CZ.map(c => [c, st.cz[c] || null])), election: null, how: Object.fromEntries(X.CZ.map(c => [c, c === 'president' ? 'held' : 'rule'])), last: 1 };
      for (const cz of X.CZ) { const h = f.cz[cz]; if (h && st.crisis && st.crisis[cz]) { (f.noHold[h] = f.noHold[h] || {})[cz] = st.round + 1; if (cz !== 'president') f.cz[cz] = null; } }
      f.round = st.round + 1;
      elect = X.game.elections.indexOf(f.round) >= 0;
    } else elect = st.todo.indexOf('election') >= 0 && !st.flags.elected;
    let election = null, pc = st.pres && st.col[st.pres.cid];
    { const n = heir(st); if (n) { f.cz.president = n.s; pc = st.col[n.cid]; } }
    if (elect) {
      const b = ballot(st, proj.viewer, proj.put); f.cz.president = b.pres; pc = b.win ? st.col[b.win] : null;
      for (const a of Object.keys(f.rel)) for (const b of Object.keys(f.rel[a])) f.rel[a][b] = Math.trunc(f.rel[a][b] / 2);
      election = b;
    }
    if (!f.cz.president) f.cz.president = st.prio[0];
    f._near = proj.near || Object.fromEntries(SEATS.map(s => [s, pc ? tenth(steps(leaderBel(st, s, proj.viewer), seenBel(st, pc, proj.viewer))) : 0]));
    fillSeats(f);
    const how = {}; for (const cz of X.CZ) how[cz] = cz === 'president' ? (election ? 'vote' : 'held') : 'rule';
    return { round: f.round, seats: Object.fromEntries(X.CZ.map(c => [c, f.cz[c] || null])), election, how, why: f.czWhy };
  };

  // ---------- chips: what each choice does, by the rules ----------
  // CG.preview applies an action to a copy and stops before the game runs on: the events it returns are the action's own
  CG.preview = function (st, who, a) {
    const c = clone(st); c._pv = 1; CG.applyInPlace(c, who, a);
    if (c.lastRefused) return null;
    const i = c.ev.findIndex(e => e.t === 'acted');
    return { ev: i < 0 ? c.ev : c.ev.slice(0, i), st: c };
  };
  // events -> chips: standing per track, stash, the AI meter, Trust/Doubt, regard, and what else happened
  function evChips(evs) {
    const acc = {}, out = [], add = (key, o, n) => { if (!acc[key]) { acc[key] = Object.assign({ n: 0 }, o); out.push(acc[key]); } acc[key].n += n; };
    for (const e of evs) {
      if (e.t === 'track') add('tr|' + e.s + '|' + e.k, Object.assign({ t: 'tr', s: e.s, k: e.k }, /^zealots /.test(e.why || '') ? { z: 1 } : {}), e.n);
      if (e.t === 'stash') add('res|' + e.s + '|' + e.k, { t: 'res', s: e.s, k: e.k }, e.n);
      if (e.t === 'meter') add('meter|' + e.s, { t: 'meter', s: e.s }, e.n);
      if (e.t === 'doubt') add('doubt', { t: 'doubt' }, e.n);
      if (e.t === 'rel') add('rel|' + e.from + '|' + e.to, { t: 'rel', from: e.from, to: e.to }, e.n);
      if (e.t === 'hurt' || e.t === 'dead') add('hurt|' + e.s, { t: 'hurt', s: e.s }, 1);
      if (e.t === 'dark') add('dark|' + e.s, { t: 'dark', s: e.s }, 1);
      if (e.t === 'greed') add('greed|' + e.s, { t: 'greed', s: e.s }, 1);
      if (e.t === 'land') add('land|' + e.s, { t: 'land', s: e.s }, e.n);
      if (e.t === 'guest') add('crew|' + e.s, { t: 'crew', s: e.s }, 1);
      if (e.t === 'belief') add('bel|' + e.cid, { t: 'bel', s: e.s, cid: e.cid, k: e.k, from: e.from, to: e.to, set: e.set }, e.n);
      if (e.t === 'truth') add('truth|' + e.s, { t: 'truth', s: e.s }, 1);
    }
    return out; // a change that cancels out (+1 then −1) stays, as 0
  }
  CG.evChips = evChips;
  // a seat chip when the standing a choice gives would change the seats s holds next
  function seatChips(st, s, chips, base) {
    const tr = {}; let any = 0;
    for (const c of chips) if (c.t === 'tr' && c.n) { (tr[c.s] = tr[c.s] || {})[c.k] = (tr[c.s][c.k] || 0) + c.n; any = 1; }
    const rel = chips.filter(c => c.t === 'rel' && c.n); if (rel.length) any = 1;
    if (!any) return [];
    const f = CG.forecast(st, { tr, rel, viewer: s }), out = [];
    for (const cz of X.CZ) { const was = base.seats[cz] === s, now = f.seats[cz] === s; if (was !== now) out.push({ t: 'seat', cz, s, n: now ? 1 : -1 }); }
    return out;
  }
  // a mission's chance of success with the crews as planned (yours from plan), by the rules' dice: each crew member
  // rolls a d6 plus their bonus; extra dice from chart lines; the target is the mission's, plus HALCYON's if it is the
  // AI's mission. Traits nobody knows yet are left out.
  function dist(n) { let d = [1]; for (let i = 0; i < n; i++) { const e = Array(d.length + 6).fill(0); d.forEach((p, j) => { for (let f = 1; f <= 6; f++) e[j + f] += p / 6; }); d = e; } return d; }
  // crew: who goes. o.packs: the packs the trip has (left out: everybody eats). s: who is asking (a rival's unread traits
  // stay hidden, and so does what the others plan at home until all is shown)
  function oddsFor(st, s, mid, crew, o) {
    const mods = {}; for (const x of SEATS) mods[x] = modsFor(st, x, x === s ? (o && o.plan) || st.plan[x] || {} : st.flags.muster ? st.plan[x] || {} : {});
    const t = Object.assign({}, st, { mods, holeVein: Object.keys(X.veins)[(st.round + st.seed) % 3] }), m = mdef(mid), cr = crew.filter(id => st.col[id]);
    if (!cr.length) return null;
    const hungry = o && o.packs != null ? Math.max(0, cr.length - o.packs * packFeeds(st)) : 0, md = mood(st, cr, s, m), PL = m.loc ? pool(st, m.loc) : { danger: 0, safe: 0 }; let bonus = md.n - hungry * X.lack.dice;
    for (const cid of cr) { const c = st.col[cid], cc = c.tk ? c : Object.assign({}, c, { trait: 'none' }); bonus += rollBonus(t, cc, m, c.owner); }
    const need = CG.targetOf(st, mid) - bonus, d = dist(cr.length);
    let p = 0; for (let v = 0; v < d.length; v++) if (v >= need) p += d[v];
    let dg = m.dg + PL.danger + hungerDanger(hungry, cr.length) - (uniq(cr.map(c => st.col[c].owner)).some(x => tech(st, x, 'footing')) ? 1 : 0); for (const cid of cr) if (st.col[cid].spec === 'soldier') dg--;
    const cl = x => Math.max(0, Math.min(6, x)) / 6, risk = PL.safe ? 0 : p * cl(dg) + (1 - p) * cl(dg + 1);
    return { p: Math.round(p * 100) / 100, risk: Math.round(risk * 100) / 100, need: CG.targetOf(st, mid), bonus, n: cr.length, mood: md, hungry };
  }
  CG.oddsFor = oddsFor;
  const KIND_ACTS = {
    hit: sp => sp.opts.map(x => ({ key: x, a: { type: 'hit', to: x } })),
    reply: sp => sp.opts.map(x => ({ key: x, a: { type: 'reply', to: x } })),
    give: sp => sp.opts.map(x => ({ key: x, a: { type: 'give', to: x } })),
    claim: sp => sp.opts.map(i => ({ key: 'z' + i, a: { type: 'claim', i } })),
    punish: sp => (sp.opts || ['low', 'high']).map(k => ({ key: k, a: { type: 'punish', pick: k } })),
    law: sp => sp.opts.map(id => ({ key: id, a: { type: 'law', id } })),
    order: () => ['obey', 'change', 'defy', 'expose'].map(c => ({ key: c, a: { type: 'order', choice: c } })),
    find: () => ['keep', 'sell', 'share'].map(c => ({ key: c, a: { type: 'find', choice: c } })),
    meet: () => ['home', 'leave'].map(c => ({ key: c, a: { type: 'meet', choice: c } })),
    hurt: sp => sp.pool.map(cid => ({ key: cid, a: { type: 'hurt', cid } })),
    grant: () => SEATS.map(x => ({ key: x, a: { type: 'grant', to: x } })),
    approve: () => [{ key: 'yes', a: { type: 'approve', ok: true } }, { key: 'no', a: { type: 'approve', ok: false } }],
    sabotage: st => [],
    perk: sp => sp.opts.map(id => ({ key: id, a: { type: 'perk', id } }))
  };
  CG.chips = function (st, s, o) {
    const sp = st.step; o = o || {};
    if (!sp || sp.who !== s || st.over) return [];
    const base = CG.forecast(st, { viewer: s }), out = [];
    // the tower's cube always comes last
    const put = (key, a, chips) => { const tw = chips.filter(c => c.t === 'tower'); chips = chips.filter(c => c.t !== 'tower' && (c.t !== 'bel' || c.s === s)).concat(seatChips(st, s, chips, base), tw); if (!chips.length) chips.push({ t: 'info', n: 0 }); out.push({ key, a, chips }); };
    if (KIND_ACTS[sp.k]) {
      for (const x of KIND_ACTS[sp.k](sp)) {
        const pv = CG.preview(st, s, x.a); if (!pv) continue;
        const ch = evChips(pv.ev);
        if (sp.k === 'law') ch.push({ t: 'law', fac: st.ruling, id: x.key });
        if (sp.k === 'grant' && !ch.some(c => c.t === 'land')) ch.push({ t: 'land', s: x.key, n: sp.n });
        put(x.key, x.a, ch);
      }
      return out;
    }
    if (sp.k === 'draft') {
      // a card, in Andy's order: your people first (your crew's share, 1 of each thing for every X.haul.per who go;
      // your standing; land; a clean-up; a find), then the colony (the rest of the haul, to the pot), then the danger
      // and who splits the bonus, and the cube it drops in the tower last
      for (const h of st.draft.hands[s] || []) for (const loc of X.ends(cardDef(h.id) || h)) {
        const c = { id: h.id, loc, job: X.locs[loc].job }, mid = locMission(st, c.loc), m = mdef(mid), ch = [], cd = cardDef(c.id) || { fx: {} };
        // the card's own extra (pooled with every card played here) and its push, first: they are what this card adds
        ch.push({ t: 'fx', text: cd.text, before: Object.keys(cd.fx).every(k => X.cardBefore.indexOf(k) >= 0) ? 1 : 0 });
        ch.push({ t: 'push', k: cd.push || null });
        if (m.research) ch.push({ t: 'research', k: m.research }); if (st.recAI === mid && !st.reckoned) ch.push({ t: 'research', k: 'ai' });
        for (const k of Object.keys(m.rew)) if (m.rew[k] > 0) ch.push({ t: 'res', s, k, n: 1, ok: 1, per: X.haul.per });
        ch.push({ t: 'tr', s, k: X.jobs[m.job].fac, n: 1, ok: 1, per: X.standing.sentMax });
        if (m.land) ch.push({ t: 'land', s, n: m.land });
        if (m.clear) ch.push({ t: 'clean', s, n: m.clear });
        if (m.find) ch.push({ t: 'find' });
        for (const k of Object.keys(m.rew)) if (m.rew[k] > 1 && k !== 'goods' && k !== 'rare') ch.push({ t: 'res', s, k, n: m.rew[k] - 1, ok: 1, pot: 1 });
        if (st.recAI === mid && !st.reckoned) ch.push({ t: 'ai', n: aiHard(st, mid) });
        { const dg = cd.fx.safe ? 0 : m.dg + (cd.fx.danger || 0); if (dg > 0) ch.push({ t: 'risk', n: dg }); } // the danger with this card's own effect counted
        ch.push({ t: 'tower', k: c.job, n: 1 });
        put(loc === h.loc ? c.id : c.id + '@' + loc, { type: 'draft', card: c.id, loc, crew: [] }, ch); // a mixed card's other end: id@place
      }
      return out;
    }
    if (sp.k === 'commit') {
      const plan = o.plan || st.plan[s] || {};
      for (const b of blds(st, s)) {
        if (isDark(st, b)) continue;
        const d = B[b.id], crew = Object.keys(plan).filter(cid => plan[cid] === 'b:' + b.iid), ch = [];
        const y = yieldOf(st, b, crew.length ? crew : [null], { spec: d.slots[0] });
        for (const k of Object.keys(y.make)) ch.push({ t: 'res', s, k, n: y.make[k], pot: 1 });
        if (y.clean) ch.push({ t: 'clean', s, n: y.clean });
        if (y.aeth) ch.push({ t: 'aeth', s, n: y.aeth });
        const u = upkeepOf(st, s, b); if (u) ch.push({ t: 'res', s, k: 'energy', n: -u, pot: 1, upk: 1 });
        put('b:' + b.iid, null, ch);
      }
      return out;
    }
    if (sp.k === 'build') {
      for (const bid of X.BIDS) {
        const bp = !!canBuild(st, s, bid, false) && !canBuild(st, s, bid, true);
        if (canBuild(st, s, bid, true)) continue;
        const pl = CG.placements(st, s, bid)[0]; if (!pl) continue;
        const a = { type: 'build', bid, x: pl.x, y: pl.y, rot: pl.rot, bp }, pv = CG.preview(st, s, a);
        const ch = pv ? evChips(pv.ev) : [], d = B[bid];
        for (const k of Object.keys(d.make)) ch.push({ t: 'out', k, n: d.make[k] });
        if (d.clean) ch.push({ t: 'clean', s, n: d.clean });
        if (d.up > 0) ch.push({ t: 'upk', n: d.up });
        if (d.aeth) ch.push({ t: 'aeth', s, n: d.aeth });
        put(bid, pv ? a : null, ch);
      }
      const dn = CG.preview(st, s, { type: 'done' });
      if (dn) put('done', { type: 'done' }, evChips(dn.ev));
      else { const cell = openable(st, s)[0]; if (cell != null) { const a = { type: 'open', cell }, pv = CG.preview(st, s, a); if (pv) put('open', a, evChips(pv.ev).concat([{ t: 'land', s, n: -1 }])); } }
      return out;
    }
    if (sp.k === 'wake') {
      const w = wakeCost(st, s);
      for (const id of sp.opts) {
        const c = CG.cand(st, id); if (!c) continue;
        const ch = sp.open ? [{ t: 'spec', k: c.spec }, { t: 'skill', n: c.skill }] : [{ t: 'skill', n: c.skill }]; if (c.lk) ch.push({ t: 'loy', k: c.loyal, sure: 1 });
        if (!sp.open) for (const k of Object.keys(w)) if (w[k]) ch.push({ t: 'res', s, k, n: -w[k], pot: 1 });
        put(id, null, ch);
      }
      return out;
    }
    if (sp.k === 'recommend') {
      for (const mid of sp.opts) {
        const m = mdef(mid), ch = [];
        const fk = m.job ? X.jobs[m.job].fac : TR.indexOf(m.fac) >= 0 ? m.fac : null;
        if (fk) ch.push({ t: 'tr', s, k: fk, n: X.standing.sentMax, ok: 1 });
        for (const k of Object.keys(m.rew)) ch.push({ t: 'res', s, k, n: m.rew[k], ok: 1, haul: 1 });
        if (m.dg) ch.push({ t: 'risk', n: m.dg });
        if (st.recAI === mid) ch.push({ t: 'ai', n: aiHard(st, mid) });
        put(mid, null, ch);
      }
      return out;
    }
    return out;
  };
  function openable(st, s) {
    const p = st.P[s], out = [];
    for (let i = 0; i < N * N; i++) { if (p.open[i]) continue; const x = i % N, y = Math.floor(i / N); if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const u = x + dx, v = y + dy; return u >= 0 && v >= 0 && u < N && v < N && p.open[idx(u, v)]; })) out.push(i); }
    return out;
  }
  CG.openable = openable;
  CG.placements = function (st, s, bid) {
    const out = [];
    for (const rot of B[bid].size[0] === B[bid].size[1] ? [0] : [0, 1]) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!fits(st, s, bid, x, y, rot)) out.push({ x, y, rot });
    return out;
  };
  CG.choices = st => st.step ? Object.assign({}, st.step) : null;
  CG.nextUnlocks = function (st, s) {
    // the tech tree: per line, the next building you don't have and what it still needs
    const out = [];
    for (const bid of X.BIDS) {
      const d = B[bid];
      if (has(st, s, bid)) continue;
      const miss = d.needs.filter(n => !has(st, s, n));
      out.push({ bid, tier: d.tier, line: d.line, miss, cost: costOf(st, s, bid), rare: d.tier === 3, ok: !canBuild(st, s, bid, true) });
    }
    return out;
  };
})(globalThis);
