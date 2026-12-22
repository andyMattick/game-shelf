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
  const blds = (st, s) => Object.values(st.B).filter(b => b.owner === s);
  CG.blds = blds;
  const has = (st, s, bid) => blds(st, s).some(b => b.id === bid);
  CG.has = has;
  const awake = (st, s) => Object.values(st.col).filter(c => c.owner === s && c.state === 'awake');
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
  function ev(st, e) { st.ev.push(e); }
  // standing (Czars, votes and tie-breaks only; never points). o: extra fields for the event (iid, mid)
  function track(st, s, k, n, why, o) {
    if (!n || st.over) return;
    st.P[s].tr[k] += n; ev(st, Object.assign({ t: 'track', s, k, n, why }, typeof o === 'string' ? { iid: o } : o || {}));
  }
  // every change to a leader's own stash (and blueprints) goes through here, with the reason, for the screen
  function stash(st, s, k, n, why) {
    if (!n) return;
    const p = st.P[s];
    if (k === 'bps') p.bps += n; else p.stash[k] = (p.stash[k] || 0) + n;
    ev(st, { t: 'stash', s, k, n, why });
  }
  CG.stashAdd = stash;
  function meter(st, s, n, why) {
    if (!n || st.reckoned) return;
    const p = st.P[s], was = p.meter; p.meter = Math.max(-5, Math.min(5, p.meter + n));
    if (p.meter !== was) ev(st, { t: 'meter', s, n: p.meter - was, why, to: p.meter });
    if (zoneAt(p.meter) === 'devoted' && !p.freeBp) { p.freeBp = 1; stash(st, s, 'bps', 1, 'the AI gives its Devoted a free blueprint'); log(st, `The AI gives ${p.name} a free blueprint.`, { s }); }
  }
  // the seesaw: − toward the AI's end (0), + toward the planet's end (12). Locked from the round's lock (just before
  // the draw) until the next round starts: Andy, "at that points, its locked in, cubes drawn, choices made".
  // o.card: a card's push, always reported (n 0 when the bar is already at that end)
  function doubt(st, n, s, why, o) {
    if (!n || st.over || (st.lock && st.lock === st.round)) return;
    const was = st.doubt; st.doubt = Math.max(0, Math.min(X.doubt.max, st.doubt + n));
    if (st.doubt !== was || (o && o.card)) { ev(st, Object.assign({ t: 'doubt', n: st.doubt - was, why, s, to: st.doubt }, o || {})); if (s && n > 0) st.P[s].doubtBy += st.doubt - was; }
  }
  // regard: one leader's grudge (−) or favour (+) toward another. It breaks ties when the President fills a seat and
  // when the ruling faction picks its President; it fades by half at every election.
  function relOf(st, a, b) { return (st.rel && st.rel[a] && st.rel[a][b]) || 0; }
  function rel(st, a, b, n, why) {
    if (!n || a === b || !a || !b || st.over) return;
    if (!st.rel) st.rel = {};
    const r = st.rel[a] = st.rel[a] || {}; r[b] = (r[b] || 0) + n;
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
  function sorry(st, k, what) {
    st.sorry = st.sorry && st.sorry.r === st.round ? st.sorry : { r: st.round };
    for (const s of SEATS) {
      if (st.sorry[s]) continue;
      const c = awake(st, s).filter(c => votes(st, c).second === k && pulled(st, c, k, BL.pull)).sort((a, b) => bel(st, a)[a.loyal] - bel(st, b)[b.loyal] || (a.id < b.id ? -1 : 1))[0];
      if (c) { st.sorry[s] = c.id; pull(st, c, k, BL.pull, `felt sorry for ${X.tracks[k].name}: ${what}`, { sorry: 1 }); }
    }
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
  // the vote for President. No dice: everybody awake gives 2 votes to the leader who stands closest to them and 1 to the
  // next closest, by distances rounded to a tenth of a step, just as the screen shows them. Someone set in a direction never votes for a
  // leader on the other side of the middle. HALCYON breaks every tie, a person's or the final one: the leader closer to
  // Zenith, then the one it likes more, then the seat order. The President's own side rules. viewer: as above.
  // Returns { votes: by leader, who: first choices, fac, pres, tie, at: leaders' places, book: every ballot }
  const tenth = n => Math.round(n * 10) / 10;
  function ballot(st, viewer) {
    const at = {}, votes = {}, who = {}, book = [], order = st.prio; for (const s of SEATS) { at[s] = spot(leaderBel(st, s, viewer)).map(tenth); votes[s] = 0; }
    const ai = (x, y) => at[y][0] - at[x][0] || st.P[y].meter - st.P[x].meter || order.indexOf(x) - order.indexOf(y);
    for (const c of Object.values(st.col)) if (c.state === 'awake') {
      const b = viewer && !CG.knows(st, c, viewer) ? Object.assign(Object.fromEntries(TR.map(k => [k, 0])), { [c.guess || c.loyal]: 4 }) : bel(st, c), p = spot(b);
      const never = s => BL.axes.some(([x, y], i) => (b[x] >= BL.hard && at[s][i] < 0) || (b[y] >= BL.hard && at[s][i] > 0));
      const d = Object.fromEntries(SEATS.map(s => [s, tenth(Math.hypot(p[0] - at[s][0], p[1] - at[s][1]))])), no = SEATS.filter(never);
      const l = SEATS.filter(s => no.indexOf(s) < 0).sort((x, y) => d[x] - d[y] || ai(x, y));
      if (l[0]) { votes[l[0]] += BL.votes[0]; who[c.id] = l[0]; } if (l[1]) votes[l[1]] += BL.votes[1];
      book.push({ id: c.id, s: c.owner, p, d, no, v: l.slice(0, 2), ai: [l[0] && l[1] && d[l[0]] === d[l[1]], l[1] && l[2] && d[l[1]] === d[l[2]]].some(Boolean) ? 1 : 0 });
    }
    const mx = Math.max(...SEATS.map(s => votes[s])), top = SEATS.filter(s => votes[s] === mx).sort(ai), pres = top[0];
    const fac = sidesOf(leaderBel(st, pres, viewer), tribeOf(st, pres)).first;
    const tie = top.length > 1 ? { among: top, rule: 'ai', text: `${top.map(s => st.P[s].name).join(' and ')} tied at ${mx}, and HALCYON breaks ties: ${at[top[0]][0] !== at[top[1]][0] ? 'it picked the one closer to Zenith' : st.P[top[0]].meter !== st.P[top[1]].meter ? 'it picked the one it likes more' : 'it picked the one first in the seat order'}` } : null;
    return { votes, who, fac, pres, tie, at, book };
  }
  // what a vote does to people. A side new to power carries its winner's voters with it, and its opposite digs in. A side
  // that wins again has had its turn: everybody who voted against it is pulled away from it instead
  function aftermath(st, B, was) {
    const out = { to: 0, dug: 0, away: 0, set: [], flips: 0, again: was === B.fac ? 1 : 0 }, w = st.P[B.pres].name, N = X.tracks[B.fac].name, V = BL.vote;
    for (const v of B.book) {
      const c = st.col[v.id], from = c.loyal, bs = set(st, c).length, won = v.v[0] === B.pres, k = OPP[B.fac];
      const go = out.again ? (won ? null : ['away', k, V.again, `tired of ${N} in power`]) : won ? ['to', B.fac, V.won, `voted for ${w}, who won`] : c.loyal === k ? ['dug', k, V.lost, `lost the vote to ${w} and dug in`] : null;
      if (go && pulled(st, c, go[1], go[2])) { out[go[0]]++; pull(st, c, go[1], go[2], go[3], { el: 1 }); }
      if (c.loyal !== from) out.flips++; if (set(st, c).length > bs) out.set.push(c.id);
    }
    return out;
  }
  // who leads each faction: the leader deepest in its quarter, so far out along its line and far from the diagonals where
  // the next side begins: steps along the line, less steps off it. in: false when they only lean that way (they stand
  // past the diagonal, in another side's quarter). Nobody, if no one leans its way at all.
  function candidates(st, viewer) {
    const out = {}; for (const k of TR) out[k] = null;
    BL.axes.forEach((ax, i) => ax.forEach((k, j) => { for (const s of st.prio) {
      const p = spot(leaderBel(st, s, viewer)), along = p[i] * (j ? -1 : 1), deep = along - Math.abs(p[1 - i]); if (along <= 0) continue;
      if (!out[k] || deep > out[k].deep) out[k] = { s, along, deep, in: deep > 0 };
    } }));
    return out;
  }
  Object.assign(CG, { candidates, spot, steps, gap, leaderBel, apart, mood, bel, pulled, centroid, sidesOf, set, hard, judge, votes, friends, pull, company, sorry, tribeOf, ballot, OPP });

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
    const d = X.czars[cz], tn = k => X.tracks[k].name, can = d.can[0].toLowerCase() + d.can.slice(1);
    if (st.noHold[s] && st.noHold[s][cz] >= st.round) return 'barred for a round after a crisis';
    if (d.not) for (const [w, k] of d.not) if (extreme(st, k, w === 'high') === s) return `now ${w === 'high' ? 'highest' : 'lowest'} on ${tn(k)} (the seat needs: ${can})`;
    if (d.only && !d.only.some(([w, k]) => extreme(st, k, w === 'high') === s)) return `no longer ${d.only.map(([w, k]) => (w === 'high' ? 'highest' : 'lowest') + ' on ' + tn(k)).join(' or ')} (the seat needs: ${can})`;
    return null;
  }
  CG.notEligibleWhy = notEligibleWhy;
  function czWhy(st, cz, s, why, how) { (st.czWhy = st.czWhy || {})[cz] = { s, r: st.round, why, how }; }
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
      const cand = st.prio.filter(s => eligible(st, cz, s));
      if (!cand.length) { st.cz[cz] = null; if (h) czWhy(st, cz, null, 'nobody qualifies', 'none'); continue; }
      const seats = s => X.CZ.filter(c => st.cz[c] === s).length;
      const pr = st.cz.president, rg = x => pr && x !== pr ? relOf(st, pr, x) : 0;
      cand.sort((a, b) => seats(a) - seats(b) || rg(b) - rg(a) || total(st, a) - total(st, b));
      st.cz[cz] = cand[0];
      if (h !== cand[0]) {
        const d = X.czars[cz], n = seats(cand[0]) - 1, can = d.can[0].toLowerCase() + d.can.slice(1);
        const s1 = cand[1], tieSeat = cand.length > 1 && seats(s1) === n, byRg = tieSeat && rg(cand[0]) !== rg(s1);
        const why = cand.length === 1 ? `appointed by the President: the only leader who qualifies (${can})`
          : `appointed by the President: qualifies (${can}) and held the fewest seats${n ? ` (${n})` : ' (none)'}${byRg ? (rg(cand[0]) > 0 ? ', then the President\'s favour' : ', then the President\'s grudge against ' + fname(st, s1)) : tieSeat ? ', then the lowest score' : ''}`;
        log(st, `The President seats ${fname(st, cand[0])} as ${d.name}.`, { s: cand[0] });
        ev(st, { t: 'czar', cz, s: cand[0], from: h || null, how: 'appointed', why });
        czWhy(st, cz, cand[0], why, 'appointed');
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
  // the rules' version: a save from before the Volcano update (no st.vv) is retired, not loaded
  const VV = 2;
  CG.VV = VV;
  CG.retired = st => !!st && st.game === 'cryonation-grid' && st.vv !== VV;
  CG.newGame = function (seed, opts) {
    opts = opts || {};
    const st = { game: 'cryonation-grid', v: 1, vv: VV, seed: seed >>> 0, rng: (seed >>> 0) ^ 0x9e3779b9, round: 0, step: null, over: false, cands: {}, spare: [], sleep: [], rel: {},
      player: opts.noPlayer ? null : opts.humans && opts.humans.length ? opts.humans[0] : 's0', P: {}, zA: {}, B: {}, nB: 0, col: {}, nC: 0, pods: X.game.pods,
      pot: { o2: 16, food: 16, energy: 14, metal: 8, rare: 0, art: 0 }, cz: {}, czWhy: {}, noHold: {}, crisis: {}, law: null, ruling: null,
      board: [], run: [], draft: null, tower: [], bag: [], hits: [], hit: null, recAI: null, recPres: null, plan: {}, mods: {}, order: null, doubt: X.doubt.start, fear: null, threats: [], nT: 0,
      anger: 0, angerLine: X.anger.first, secret: null, reckoned: null, core: null, drunk: 0, hole: 1, lock: null, cubesOut: { miner: 0, engineer: 0, farmer: 0, soldier: 0 },
      todo: [], log: [], ev: [], flags: {}, met: [], stats: { built: 0, strikes: 0, fizzled: 0, wrecked: 0, killed: 0, hurt: 0, ok: 0, great: 0, fail: 0, short: { o2: 0, food: 0, energy: 0 }, finds: 0, shared: 0, harvests: 0, exposed: 0, laws: [] } };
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
      st.P[s] = { name: L ? L.name : ((opts.names && opts.names[s]) || opts.name || 'You'), lead: bot, open: Array(N * N).fill(0), plots: 0, stash: { metal: 4, rare: 0, art: 0, goods: 0, o2: 0, food: 0, energy: 0 }, bps: 0, bpFor: {},
        tr: { zenith: X.start.base, dusk: X.start.base, verdant: X.start.base, forge: X.start.base }, meter: 0, aethMade: 0, doubtBy: 0, perks: [], perkDone: {}, made: { o2: 0, food: 0, energy: 0 }, use: { o2: 0, food: 0, energy: 0 },
        cover: 1, freeBp: 0, truths: [], goal: goals[i], side: null, peek: [], g: { fed: 0, scrub: 0, food: 0, okFood: 0, aiSent: 0, buried: 0, shown: 0 }, rec: { obey: 0, change: 0, defy: 0, expose: 0, shared: 0, sold: 0, kept: 0, home: 0 }, builtR: 0, cleanAcc: 0, collab: 0, ward: 0, podsShut: 0, cut: {} };
      const [a, b] = X.game.startOpen;
      for (let y = a; y <= b; y++) for (let x = a; x <= b; x++) st.P[s].open[idx(x, y)] = 1;
      st.zA[s] = [0, 0, 0, 0];
      startCrew(st, s, L ? L.lean : null);
    });
    st.prio = shuffle(st, SEATS.slice());
    for (const a of SEATS) { st.rel[a] = {}; for (const b of SEATS) if (a !== b) st.rel[a][b] = 0; }
    st.todo = st.humans.map(s => 'open:' + s).concat(byBotsFirst(st).map(s => 'place:' + s)).concat(['round']);
    log(st, 'The pods open. Five of you wake on the ice, and a voice says good morning.');
    advance(st);
    return st;
  };

  // the five who wake with each leader: a sure farmer (X.start.first), three picked from a line-up of X.start.lineup
  // (always an engineer, a miner and a farmer in it, the rest drawn; a bot's lean tilts its draws), and one HALCYON adds
  // for its first mission. Each is loyal to a faction drawn the same way (HALCYON's pick leans Zenith: it may be a
  // plant), and the leader's standing starts at the base plus one for each of the crew loyal to that track. The crew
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
    const sure = newColonist(st, s, S.first, true, wpick(st, lw)); sure.lk = true; sure.guess = sure.loyal; st.P[s].tr[sure.loyal]++;
    const ids = specs.map(sp => { const c = newColonist(st, s, sp, true, wpick(st, lw), true); c.guess = c.loyal; return c.id; }); // asleep: nobody knows whose side they are on yet
    const mid = aiFirstMission(st), m = mdef(mid), aspec = m.specs[Math.floor(rand(st) * m.specs.length)];
    const ac = newColonist(st, s, aspec, true, rand(st) < S.aiZenith ? 'zenith' : pick(st, TR.filter(k => k !== 'zenith'))); ac.lk = true; ac.guess = ac.loyal; ac.aiPick = 1; st.P[s].tr[ac.loyal]++;
    const ai = { cid: ac.id, mid, why: `wants ${/^[AEIOU]/.test(X.specs[aspec].name) ? 'an' : 'a'} ${X.specs[aspec].name} for ${m.name}` };
    st.P[s].lineup = { open: 1, n: S.pick, ids, ai, cur: [] };
    setPicks(st, s, autoPicks(st, s, ids, S.pick, lean));
    if (!isHuman(st, s)) dropLineup(st, s);
  }
  // the default picks: an engineer and a miner if offered (the Extractor and metal), then the lean's loyal, then skill
  function autoPicks(st, s, ids, n, lean) {
    const cs = ids.map(id => st.cands[id]), out = [];
    const loy = c => c.lk ? c.loyal : null; // a sleeper's side is unknown
    for (const sp of ['engineer', 'miner']) { const c = cs.find(c => c.spec === sp && out.indexOf(c.id) < 0); if (c && out.length < n) out.push(c.id); }
    const rest = cs.filter(c => out.indexOf(c.id) < 0).sort((a, b) => ((loy(b) === lean) - (loy(a) === lean)) || b.skill - a.skill || (a.id < b.id ? -1 : 1));
    for (const c of rest) if (out.length < n) out.push(c.id);
    return out;
  }
  CG.autoPicks = autoPicks;
  // the opening picks: swap the crew's line-up members for these, standing following their loyalty
  function setPicks(st, s, ids) {
    const L = st.P[s].lineup;
    for (const id of L.cur) { const c = st.col[id]; if (c) { st.P[s].tr[c.loyal]--; delete st.col[id]; } }
    L.cur = ids.slice();
    for (const id of ids) { const c = JSON.parse(JSON.stringify(st.cands[id])); st.col[id] = c; st.P[s].tr[c.loyal]++; }
  }
  function dropLineup(st, s) {
    const L = st.P[s].lineup; if (!L) return;
    if (L.open) for (const id of L.cur) if (st.col[id]) st.col[id].lk = true; // the first crew know each other
    for (const id of L.ids) { if (!st.col[id] && st.cands[id]) (st.sleep = st.sleep || []).push(st.cands[id]); delete st.cands[id]; }
    st.P[s].lineup = null;
  }
  // whose side someone is on: everybody knows (lk), or they are awake and theirs. Asleep: nobody but Personnel files
  CG.knows = (st, c, s) => { if (!c) return false; if (c.lk) return true; const L = st.P[s] && st.P[s].lineup; return c.owner === s && !!st.col[c.id] && !(L && L.open && L.ids.indexOf(c.id) >= 0); };
  CG.cand = (st, cid) => (st.cands && st.cands[cid]) || st.col[cid] || null;
  // why a leader's standing starts where it does, for the opening: per track, the number and who is loyal to it
  CG.startWhy = function (st, s) {
    const crew = Object.values(st.col).filter(c => c.owner === s && c.woke === 0);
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
    spec = spec || wpick(st, X.specW);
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
    st.flags = {}; st.recAI = null; st.recPres = null; st.order = null; st.run = []; st.plan = {}; st.fear = null; st.tower = []; st.draft = null; st.lock = null;
    st.hits = (st.hits || []).filter(h => h.r >= r);
    for (const s of SEATS) { const p = st.P[s]; p.made = { o2: 0, food: 0, energy: 0 }; p.use = { o2: 0, food: 0, energy: 0 }; p.cut = {}; p.builtR = 0; p.req = 0; p.stashFill = 0; }
    st.crisis = {};
    ev(st, { t: 'round', r });
    log(st, `Round ${r}.`, { big: 1 });
    const seq = [];
    // after round 3 each leader secretly picks their goal's side (the AI's or the planet's)
    if (r === X.goalSideAt) for (const s of byBotsFirst(st)) seq.push('side:' + s);
    seq.push('fear', 'wake'); // the fear card first: Pods open faster and Pods jam change this round's wake-ups
    if (X.game.elections.indexOf(r) >= 0) seq.push('election');
    seq.push('seats');
    if (!st.reckoned) seq.push('order');
    seq.push('board', 'recommend', 'deal');
    const order = byBotsFirst(st);
    // the draft: each pass every leader plays one card (hidden until all have), then the hands pass on
    for (let p = 1; p <= X.draft.plays; p++) { for (const s of order) seq.push('draft:' + p + ',' + s); seq.push('pass:' + p); }
    for (const s of order) seq.push('assign:' + s);
    seq.push('resolve', 'grant', 'produce');
    if (r === 7) for (const s of order) seq.push('perkOffer:' + s + '-r7');
    const pres = st.cz.president, border = pres ? [pres].concat(SEATS.filter(s => s !== pres)) : SEATS.slice();
    for (const s of border) seq.push('build:' + s);
    seq.push('foodcut', 'energycut', 'burn', 'threats', 'rep', 'land', 'lock', 'tower', 'roundEnd', 'round');
    st.todo.splice(1, 0, ...seq);
    return null;
  };

  // ---------- 1. wake and orders ----------
  function wakeCount(st, s) {
    const p = st.P[s];
    if (p.podsShut >= st.round) return 0;
    if (st.reckoned) return (st.round % 2) + (st.core && st.core.pods === s ? 1 : 0);
    const z = aiZone(st, s);
    let n = { rebel: 0, doubted: st.round % 3 === 0 ? 1 : 0, neutral: st.round % 2, favoured: st.round % 3 === 0 ? 0 : 1, devoted: st.round % 3 === 0 ? 0 : 1 }[z];
    if (st.fear && st.fear.id === 'podsfast') n++;
    if (p.truths.indexOf('manifest') >= 0) n++;
    if (st.fear && st.fear.id === 'podsjam') n = 0; // a jam stops every pod, the manifest's too
    return n;
  }
  CG.wakeCount = wakeCount;
  // the same rule in words, for the screen: why s wakes as many as they do this round
  function wakeWhy(st, s) {
    const p = st.P[s], out = [];
    if (p.podsShut >= st.round) return 'pods shut: you were blamed for the blackout';
    if (st.reckoned) { out.push(st.round % 2 ? 'after the Reckoning the pods open every other round' : 'after the Reckoning the pods open every other round, and not this one'); if (st.core && st.core.pods === s) out.push('+1: you hold the cryo pods'); return out.join('; '); }
    const z = aiZone(st, s), r = st.round;
    out.push({ rebel: 'Rebel: the AI keeps your pods shut',
      doubted: r % 3 === 0 ? 'Doubted: one every third round' : 'Doubted: one every third round, not this one',
      neutral: r % 2 ? 'Neutral: one every other round' : 'Neutral: one every other round, not this one',
      favoured: 'Favoured: two every three rounds',
      devoted: 'Devoted: two every three rounds' }[z]);
    if (st.fear && st.fear.id === 'podsfast') out.push('+1: pods open faster (fear card)');
    if (st.fear && st.fear.id === 'podsjam') out.push('pods jam (fear card): nobody wakes');
    if (p.truths.indexOf('manifest') >= 0 && !(st.fear && st.fear.id === 'podsjam')) out.push('+1: Pod bay manifests');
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
    push(st, ...order.map(s => 'pick:' + s));
    if (!st.reckoned) {
      // rebels: the AI switches off one building; planet-loyal people may come over
      for (const s of SEATS) if (aiZone(st, s) === 'rebel' && st.round % 2 === 0) {
        const bs = blds(st, s).filter(b => !isDark(st, b)).sort((a, b) => outBase(b.id) - outBase(a.id));
        if (bs.length) { bs[0].dark = st.round; ev(st, { t: 'dark', s, iid: bs[0].iid, why: 'ai' }); log(st, `The AI switches off ${st.P[s].name}'s ${B[bs[0].id].short}.`, { s }); }
        if (rand(st) < 0.3) {
          const turn = Object.values(st.col).filter(c => c.owner !== s && c.state === 'awake' && c.loyal === 'verdant' && aiZone(st, c.owner) !== 'rebel');
          if (turn.length) { const c = pick(st, turn); const from = c.owner; unassign(st, c); c.owner = s; c.lk = true; log(st, `${c.name} leaves ${fname(st, from)} and comes over to ${fname(st, s)}: they were loyal to the planet all along.`, { s }); ev(st, { t: 'defect', s, from, cid: c.id }); }
        }
      }
    }
    return null;
  };
  // each leader's wake-up: pick n from a line-up of n + 2 (loyalty shown as a guess); with nobody to wake, say why
  PH.pick = (st, s) => {
    const p = st.P[s];
    if (!p.lineup) {
      if (st.flags['picked' + s]) return null;
      st.flags['picked' + s] = 1;
      const want = wakeCount(st, s), n = Math.min(want, st.pods);
      if (!n) { ev(st, { t: 'wakes', s, n: 0, cids: [], why: wakeWhy(st, s) + (want ? '; the pods are empty' : '') }); if (!st.reckoned && aiZone(st, s) === 'rebel') log(st, `${p.name}'s pods stay shut. The AI is punishing them.`, { s }); return null; }
      const extra = Math.min(X.wakeLine.extra, st.pods - n), ids = [];
      for (let i = 0; i < n + extra; i++) ids.push((sleeper(st, s) || newColonist(st, s, null, false, null, true)).id);
      let ai = null;
      if (st.aiPick && st.aiPick.s === s && st.pods - n >= 1) {
        const m = mdef(st.aiPick.mid), sp = m.specs[Math.floor(rand(st) * m.specs.length)];
        const c = newColonist(st, s, sp, false, rand(st) < X.start.aiZenith ? 'zenith' : pick(st, TR.filter(k => k !== 'zenith')), true);
        ai = { cid: c.id, mid: m.id, why: `wants ${/^[AEIOU]/.test(X.specs[sp].name) ? 'an' : 'a'} ${X.specs[sp].name}: ${m.name} went out short-handed` };
      }
      p.lineup = { n, want, ids, ai, r: st.round };
    }
    const L = p.lineup;
    return { k: 'wake', who: s, n: L.n, opts: L.ids.slice(), ai: L.ai };
  };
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
  function doWake(st, s, ids) {
    const p = st.P[s], L = p.lineup, w = wakeCost(st, s), cids = [];
    const join = (id, why) => {
      const c = st.cands[id]; delete st.cands[id]; c.woke = st.round; c.owner = s; st.col[id] = c; st.pods--;
      for (const k of RES3) p.use[k] += w[k] || 0;
      ev(st, why ? { t: 'wake', s, cid: id, why } : { t: 'wake', s, cid: id }); return c;
    };
    for (const id of ids) { join(id); cids.push(id); }
    ev(st, { t: 'wakes', s, n: cids.length, cids, why: wakeWhy(st, s) + (cids.length < L.want ? (st.pods ? '; the pods ran low' : '; the pods are empty') : '') });
    log(st, `The AI wakes ${cids.length} for ${p.name}.`, { s });
    if (L.ai && st.pods > 0) { const c = join(L.ai.cid, `HALCYON's pick: it ${L.ai.why}`); log(st, `HALCYON adds ${c.name} to ${p.name}'s crew.`, { s }); }
    if (L.ai && st.cands[L.ai.cid]) { (st.sleep = st.sleep || []).push(st.cands[L.ai.cid]); delete st.cands[L.ai.cid]; }
    dropLineup(st, s);
  }
  function wakeCost(st, s) {
    const w = Object.assign({}, X.burn.wake), m = st.mods[s];
    if (st.fear && st.fear.id === 'eager') w.food = 0;
    if (m && m.wake) for (const k of Object.keys(m.wake)) w[k] = Math.max(0, (w[k] || 0) + m.wake[k]);
    return w;
  }
  const outBase = bid => { const m = B[bid].make; const k = Object.keys(m)[0]; return k ? m[k] : (B[bid].clean || 0); };

  // the fear deck: the band the seesaw stands in deals the card for the round
  PH.fear = st => {
    if (st.reckoned) return null;
    const bd = band(st), pool = X.fear[bd.side];
    const card = pick(st, pool);
    st.fear = { id: card.id, side: bd.side };
    const id = card.id;
    if (id === 'czarno') { const cs = ['food', 'energy', 'resource', 'pitboss', 'rep'].filter(c => st.cz[c]); st.fear.cz = cs.length ? pick(st, cs) : null; }
    ev(st, { t: 'fear', id, side: bd.side, cz: st.fear.cz || null });
    log(st, `Fear deck (${bd.name}): ${card.name}. ${card.text}${st.fear.cz ? ' (The ' + X.czars[st.fear.cz].name + '.)' : ''}`, { big: 1 });
    if (id === 'gift') for (const s of SEATS) if (st.P[s].meter >= 2) stash(st, s, 'energy', 2, 'the AI\'s gift (fear card)');
    if (id === 'aether') for (const s of SEATS) for (let z = 0; z < 4; z++) addAeth(st, s, z, 1, 'fear');
    if (id === 'volunteers') for (const s of SEATS) {
      const c = awake(st, s).filter(c => c.health === 2 && !(c.quar >= st.round)).sort((a, b) => b.skill - a.skill || (a.id < b.id ? -1 : 1))[0];
      if (c && awake(st, s).length > 2) { unassign(st, c); c.state = 'away'; c.away = st.round + 1; c.volunteered = 1; ev(st, { t: 'volunteer', s, cid: c.id }); log(st, `${c.name} of ${fname(st, s)} goes below on the AI's errand.`, { s }); }
    }
    if (id === 'rumour') for (const s of SEATS) { const hid = awake(st, s).filter(c => !c.lk); if (hid.length) { const c = pick(st, hid); c.lk = true; ev(st, { t: 'loyal', s, cid: c.id, all: 1 }); } }
    if (id === 'thaw') st.pot.o2 += 2;
    if (id === 'thanks') st.pot.food += 2;
    if (id === 'whispers') for (const s of SEATS) { const m = st.P[s].meter; if (m) meter(st, s, m > 0 ? -1 : 1, 'whispers (fear card)'); }
    if (id === 'informers') for (const s of SEATS) if (st.P[s].meter <= -2 && st.P[s].stash.metal > 0) { stash(st, s, 'metal', -1, 'informers (fear card): the AI distrusts you'); st.pot.metal++; }
    if (id === 'meetings') for (const s of SEATS) if (st.P[s].meter <= -2) { const c = awake(st, s).find(c => !c.lk); if (c) { c.lk = true; ev(st, { t: 'loyal', s, cid: c.id }); } }
    if (id === 'sabotage') for (const s of SEATS) { const b = blds(st, s).sort((a, b) => b.w * b.h - a.w * a.h || outBase(b.id) - outBase(a.id))[0]; if (b) { b.dark = Math.max(b.dark, st.round); ev(st, { t: 'dark', s, iid: b.iid, why: 'fear' }); } }
    return null;
  };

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
  // the planet's level: how close the colony's Aether stands to the next strike line (the same count the threats use)
  function planetLevel(st) {
    const ae = SEATS.reduce((a, s) => a + gridAeth(st, s) * (aiZone(st, s) === 'favoured' ? 2 : 1), 0), gap = st.angerLine - ae;
    return gap <= X.planetAt.angry ? 'angry' : gap <= X.planetAt.restless ? 'restless' : 'calm';
  }
  CG.planetLevel = planetLevel;
  // "The planet/AI determines the punishment" (the Volcano update): the chooser pleases one side and the other is
  // angry; exactly one effect a round. Its strength: the further the locked bar leans toward the OTHER side, the
  // harder. The AI is angry: lean = bar − 6 (toward the planet); the planet is angry: lean = 6 − bar (toward the AI).
  // A lean under X.lean.restless is mild, under X.lean.angry ×1.5 (restless), else ×2 (angry).
  function strengthOf(st, angry, bar) {
    if (bar == null) bar = st.lockAt != null && st.lock === st.round ? st.lockAt : st.doubt;
    const half = X.doubt.max / 2, lean = angry === 'ai' ? bar - half : half - bar;
    return lean >= X.lean.angry ? 'angry' : lean >= X.lean.restless ? 'restless' : 'mild';
  }
  CG.strengthOf = strengthOf;
  // the two columns at the strength each would bite if that side were angered now (for the screen and the bots)
  function evCols(st) {
    const cols = { ai: strengthOf(st, 'ai'), planet: strengthOf(st, 'planet') }, half = X.doubt.max / 2, bar = st.lock === st.round && st.lockAt != null ? st.lockAt : st.doubt;
    const why = { ai: bar > half ? `the colony leans ${bar - half} toward the planet` : 'the colony does not lean toward the planet', planet: bar < half ? `the colony leans ${half - bar} toward the AI` : 'the colony does not lean toward the AI' };
    return { cols, why, plevel: planetLevel(st) };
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
  // "the czars/president dole them out": a double is that colour's Czar's to hand out, a mixed pair the President's
  function chooserOf(st, a, b) {
    const cz = a === b ? X.jobs[a].czar : null;
    if (cz && st.cz[cz] && !czarOff(st, cz)) return { s: st.cz[cz], cz };
    return st.cz.president ? { s: st.cz.president, cz: 'president' } : null;
  }
  CG.chooserOf = chooserOf;
  // lingering effects: { r: the round it bites, k, s (null: everyone), n }
  function hitOn(st, k, s) { let n = 0; for (const h of st.hits || []) if (h.r === st.round && h.k === k && (!h.s || !s || h.s === s)) n += h.n || 1; return n; }
  CG.hitOn = hitOn;
  // Lockdown: a leader's Soldiers stay off missions
  CG.mayGo = (st, c) => !(c.spec === 'soldier' && (st.hits || []).some(h => h.r === st.round && h.k === 'nosol' && h.s === c.owner));
  function hitStep(st) {
    const H = st.hit, others = SEATS.filter(x => x !== H.who), opts = [];
    if (H.n >= 2) { for (let i = 0; i < others.length; i++) for (let j = i + 1; j < others.length; j++) opts.push(others[i] + '.' + others[j]); }
    else opts.push(...others);
    return { k: 'hit', who: H.who, cz: H.cz, key: H.key, id: H.id, n: H.n, cubes: H.cubes.slice(), cols: Object.assign({}, H.cols), why: Object.assign({}, H.why), side: H.side, opts };
  }
  // the please choice: the chooser picks which side to please; the other side's effect fires
  function pleaseStep(st) {
    const H = st.hit, E = X.events[H.key];
    return { k: 'please', who: H.who, cz: H.cz, key: H.key, id: H.id, n: H.n, cubes: H.cubes.slice(), bar: st.lockAt, opts: ['planet', 'ai'],
      angry: { planet: { col: 'ai', str: strengthOf(st, 'ai'), name: E.ai.name }, ai: { col: 'planet', str: strengthOf(st, 'planet'), name: E.planet.name } } };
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
    if (H && H.r === st.round) return !H.who || H.done ? null : !H.side ? pleaseStep(st) : hitStep(st);
    st.bag = st.bag || [];
    if (st.bag.length < X.bag.draw) return null;
    const ids = [], cubes = [];
    for (let i = 0; i < X.bag.draw; i++) { const c = st.bag.splice(Math.floor(rand(st) * st.bag.length), 1)[0]; ids.push(c.id); cubes.push(c.job); st.cubesOut[c.job] = (st.cubesOut[c.job] || 0) + 1; }
    const key = evKey(cubes[0], cubes[1]), E = X.events[key], ch = chooserOf(st, cubes[0], cubes[1]);
    const czD = cubes[0] === cubes[1] ? X.jobs[cubes[0]].czar : null;
    st.hit = { r: st.round, key, id: E.id, cubes, cols: {}, why: {}, side: null, who: ch ? ch.s : null, cz: ch ? ch.cz : null, n: E.n };
    ev(st, { t: 'draw', r: st.round, ids, cubes, key, id: E.id, name: E.name, doubt: st.doubt, seats: clone(st.cz), czOff: !!(czD && czarOff(st, czD)), chooser: ch ? ch.s : null, cz: ch ? ch.cz : null, left: st.bag.length });
    log(st, `The tower draws ${cubes.map(j => X.jobs[j].icon).join(' ')}: ${E.name}. ${ch ? `The ${X.czars[ch.cz].name}, ${st.P[ch.s].name}, chooses who to please, and who takes the hit.` : ''}`, { big: 1 });
    if (!ch) { doPlease(st, null, strengthOf(st, 'ai') === 'mild' ? 'planet' : 'ai'); doHit(st, null, aimList(st).slice(0, E.n)); return null; }
    return pleaseStep(st);
  };
  // please one side: the other is angry (its column, at its strength); the happy side gives everyone a small gift
  function doPlease(st, who, side) {
    const H = st.hit, angry = side === 'planet' ? 'ai' : 'planet', str = strengthOf(st, angry), E = X.events[H.key], half = X.doubt.max / 2, bar = st.lockAt;
    H.side = side; H.cols = { [angry]: str };
    const lean = angry === 'ai' ? bar - half : half - bar;
    H.why = { [angry]: `${who ? st.P[who].name : 'The chair'} pleased ${side === 'ai' ? 'the AI' : 'the planet'}; ${lean ? `the colony leans ${Math.abs(lean)} toward ${(lean > 0) === (angry === 'ai') ? 'the planet' : 'the AI'}` : 'the seesaw is level'}, so ${angry === 'ai' ? 'the AI' : 'the planet'} is ${str}` };
    ev(st, { t: 'please', s: who, side, angry, str, name: E[angry].name });
    log(st, `${who ? st.P[who].name : 'The chair'} pleases ${side === 'ai' ? 'the AI' : 'the planet'}: ${E[angry].name} (${str}).`, { big: 1 });
    judge(st, who, side === 'planet' ? 'verdant' : 'zenith', `you made ${side === 'planet' ? 'the planet' : 'the AI'} happy`);
    // the gift: the planet clears 1 Aether on each grid; the AI adds 1 to the shared pot's lowest supply
    if (side === 'planet') {
      const cleared = {};
      for (const s of SEATS) { const z = dirtiest(st, s); if (st.zA[s][z] > 0) { st.zA[s][z]--; cleared[s] = 1; ev(st, { t: 'clear', s, z, n: 1 }); } }
      ev(st, { t: 'gift', side, cleared });
    } else {
      const ks = ['o2', 'food', 'energy', 'metal'], k = ks.slice().sort((a, b) => st.pot[a] - st.pot[b] || ks.indexOf(a) - ks.indexOf(b))[0];
      st.pot[k]++; ev(st, { t: 'gift', side, k });
    }
  }
  CG.giftOf = side => side === 'planet' ? 'the planet clears 1 Aether on every grid' : 'the AI adds 1 to the pot\'s lowest supply';
  // the chosen take the event: the angry side's column, at the strength it fired
  function doHit(st, who, tos) {
    const H = st.hit, E = X.events[H.key]; H.done = 1; H.to = tos.slice();
    ev(st, { t: 'tevent', id: H.id, key: H.key, name: E.name, cubes: H.cubes.slice(), cols: Object.assign({}, H.cols), why: Object.assign({}, H.why), side: H.side, chooser: who, cz: H.cz, to: tos.slice() });
    log(st, `${E.name}: ${who ? st.P[who].name + ' hands it to ' : ''}${tos.map(x => st.P[x].name).join(' and ')}.`, { big: 1 });
    for (const x of tos) if (who) rel(st, x, who, -1, `handed them ${E.name}`);
    for (const col of ['ai', 'planet']) if (H.cols[col]) evEffect(st, H.id, col, H.cols[col], tos);
    if (who) for (const x of tos) hurtSide(st, who, x, `${fname(st, who)} handed them ${E.name}`);
  }
  function evEffect(st, id, col, str, tos) {
    const m = X.bag.mult[str] || 1, sc = n => Math.max(1, Math.round(n * m)), R = st.round + 1, name = X.events[evKey(...st.hit.cubes)][col].name;
    const hits = st.hits = st.hits || [];
    const fx = (s, what, o) => ev(st, Object.assign({ t: 'hitfx', s, what, id, col }, o || {}));
    const potLoss = (k, n) => { const was = st.pot[k] || 0; st.pot[k] = Math.max(0, was - n); return was - st.pot[k]; };
    const take = (s, k, n) => { const got = Math.min(n, st.P[s].stash[k] || 0); if (got) stash(st, s, k, -got, name + ' (the tower)'); fx(s, k, { n: got }); return got; };
    const darkB = (s, f, n) => {
      const bs = blds(st, s).filter(f || (() => true)).sort((a, b) => outBase(b.id) - outBase(a.id) || (a.iid < b.iid ? -1 : 1)).slice(0, n);
      for (const b of bs) { b.dark = Math.max(b.dark, R); ev(st, { t: 'dark', s, iid: b.iid, why: 'tower' }); fx(s, 'dark', { iid: b.iid }); }
      if (!bs.length) fx(s, 'spared', { n: 0 });
    };
    const hurtN = (s, n) => { const cs = awake(st, s).filter(c => c.health === 2).sort((a, b) => a.skill - b.skill || (a.id < b.id ? -1 : 1)).slice(0, n); for (const c of cs) { hurt(st, c.id); fx(s, 'hurt', { cid: c.id }); } if (!cs.length) fx(s, 'spared', { n: 0 }); };
    const confine = (s, n) => { const cs = awake(st, s).filter(c => c.health === 2).sort((a, b) => b.skill - a.skill || (a.id < b.id ? -1 : 1)).slice(0, n); for (const c of cs) { c.rest = Math.max(c.rest || 0, R); fx(s, 'confined', { cid: c.id }); } if (!cs.length) fx(s, 'spared', { n: 0 }); };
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
      if (col === 'ai') for (const s of tos) { st.pot.food += take(s, 'food', sc(2)); st.pot.metal += take(s, 'metal', sc(1)); }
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
  const czarOff = (st, cz) => !!(st.fear && st.fear.id === 'czarno' && st.fear.cz === cz);
  CG.czarOff = czarOff;

  function leanOf(st, s) { const v = st.P[s].tr, m = Math.max(...TR.map(k => v[k])), t = TR.filter(k => v[k] === m); return t.length === 1 ? t[0] : null; } // the side that trusts a leader most
  CG.leanOf = leanOf;
  // elections: the leader closest to the most people is President, and passes a law of the side they stand on
  PH.election = st => {
    if (st.flags.elected) return st.flags.lawDone ? null : { k: 'law', who: st.cz.president, opts: st.flags.lawOpts };
    // the vote is held in the open: every ballot is known afterwards, and so is where everybody stands
    const B = ballot(st), { votes: vt, who, fac, pres, tie } = B, cand = candidates(st), old = st.ruling;
    for (const v of B.book) { st.col[v.id].lk = true; st.col[v.id].guess = st.col[v.id].loyal; }
    const was = st.cz.president || null;
    st.ruling = fac; st.cz.president = pres; st.flags.elected = 1;
    if (st.rel) for (const a of Object.keys(st.rel)) for (const b of Object.keys(st.rel[a])) st.rel[a][b] = Math.trunc(st.rel[a][b] / 2); // old grudges fade
    { const why = `won the election: the most votes from everyone awake (${vt[pres]}${tie ? '; ' + tie.text : ''}). People vote for the leader who stands closest to them`;
      ev(st, { t: 'czar', cz: 'president', s: pres, from: was, how: 'elected', why }); czWhy(st, 'president', pres, why, 'elected'); }
    // three of that side's laws: the ones passed least so far, in the book's order
    { const n = id => st.stats.laws.filter(x => x === id).length, l = X.laws[fac].map(x => x.id); st.flags.lawOpts = l.slice().sort((a, b) => n(a) - n(b) || l.indexOf(a) - l.indexOf(b)).slice(0, 3); }
    const moved = aftermath(st, B, old);
    ev(st, Object.assign({ t: 'election', fac, s: pres, votes: vt, who, at: B.at, book: B.book, cand, moved }, tie ? { tie } : {}));
    log(st, `Election: ${st.P[pres].name} gets the most votes (${vt[pres]}${tie ? '; ' + tie.text : ''}) and becomes President. ${X.tracks[fac].name} rules.`, { big: 1, s: pres });
    return { k: 'law', who: pres, opts: st.flags.lawOpts };
  };
  PH.seats = st => { if (!st.cz.president) { st.cz.president = st.prio[0]; const why = 'took the chair: first in the seat order, with no election held'; ev(st, { t: 'czar', cz: 'president', s: st.prio[0], from: null, how: 'first', why }); czWhy(st, 'president', st.prio[0], why, 'first'); } fillSeats(st); return null; };

  // the AI's private order to the Systems Admin
  PH.order = st => {
    const adm = st.cz.admin;
    if (!adm) return null;
    if (!st.order) {
      const w = Object.assign({}, X.secrets[st.secret].orders);
      const guests = Object.values(st.col).filter(c => c.guest && c.state === 'awake' && !c.quar && c.guest >= st.round - 2);
      if (!guests.length || lawIs(st, 'opendoors')) delete w.quarantine;
      const rivals = SEATS.filter(s => s !== adm);
      const critic = rivals.slice().sort((a, b) => st.P[a].meter - st.P[b].meter || st.prio.indexOf(a) - st.prio.indexOf(b))[0];
      const id = wpick(st, w);
      const o = { id, admin: adm, answer: null };
      if (id === 'ration' || id === 'switch') o.target = critic;
      if (id === 'switch') { const cl = blds(st, critic).filter(b => B[b.id].kind === 'clean').sort((a, b) => outBase(b.id) - outBase(a.id)); const any = blds(st, critic); const b = cl[0] || any[0]; if (!b) { o.id = 'core'; delete o.target; } else o.iid = b.iid; }
      if (id === 'quarantine') o.target = guests[0].owner;
      st.order = o;
      ev(st, { t: 'order', s: adm });
      if (st.fear && (st.fear.id === 'refuse')) { o.answer = 'refused'; log(st, 'The Admin refuses the AI\'s order this round (fear deck).'); return null; }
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
      if (o.id === 'core') { o.n = Math.min(st.pot.metal, soft ? 1 : 3); st.pot.metal -= o.n; st.coreFed = (st.coreFed || 0) + o.n; }
      if (o.id === 'divert') { o.n = Math.min(st.pot.energy, soft ? 1 : 3); st.pot.energy -= o.n; st.drunk += o.n; }
      if (o.id === 'ration') { const t = st.P[o.target]; o.n = soft ? 1 : 2; const take = lawIs(st, 'sealed') ? 0 : Math.min(t.stash.food, o.n); stash(st, o.target, 'food', -take, 'the Admin cut your rations on the AI\'s order'); t.use.food += o.n - take; }
      if (o.id === 'bait') { st.flags.bait = soft ? 1 : 2; }
      if (o.id === 'switch') { const b = st.B[o.iid]; if (b) { if (soft) b.half = st.round; else b.dark = Math.max(b.dark, st.round); ev(st, { t: 'dark', s: b.owner, iid: b.iid, why: 'order' }); } }
      if (o.id === 'fudge') { const t = st.threats.filter(t => !t.gone).sort((a, b) => a.land - b.land)[0]; if (t) t.lie = (t.lie || 0) + (soft ? 1 : 2); }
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
    st.board = out; st.run = out.slice();
    if (!st.reckoned && !(st.fear && st.fear.id === 'static')) {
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
    st.draft = { r: st.round, hands, pend: {}, played, disc: [], pass: 1 };
    st.tower = [];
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
  // how many a leader may send to a location mission: X.draft.crewMax for each card they played for it
  function cardCap(st, s, mid) {
    const m = mdef(mid); if (!m || !m.job) return Infinity;
    return (st.tower || []).filter(t => t.s === s && locMission(st, t.loc) === mid).length * X.draft.crewMax;
  }
  CG.cardCap = cardCap;
  PH.recommend = st => {
    const pr = st.cz.president; if (!pr || st.recPres) return null;
    return { k: 'recommend', who: pr, opts: st.board.filter(m => m !== st.recAI) };
  };
  PH.pitboss = st => {
    if (st.run.length) return null;
    const pb = czarOff(st, 'pitboss') ? null : st.cz.pitboss;
    if (!pb) { st.run = uniq(st.forced.concat([st.recAI, st.recPres].filter(Boolean)).concat(st.board)).slice(0, X.runMax); return null; }
    return { k: 'pitboss', who: pb, forced: st.forced.slice() };
  };
  const uniq = a => a.filter((x, i) => a.indexOf(x) === i);

  // who may do what this round
  function canWork(st, c) { return c.state === 'awake' && c.health === 2 && c.rest < st.round && !(c.quar >= st.round); }
  CG.canWork = canWork;
  function canJoin(st, s, mid) {
    const m = mdef(mid);
    if (st.run.indexOf(mid) < 0) return false;
    if (m.job) { if (!(cardCap(st, s, mid) > 0)) return false; }
    else if (TR.indexOf(m.fac) >= 0 && st.P[s].tr[m.fac] <= 0) return false;
    if (m.tags.indexOf('waste') >= 0 && modsFor(st, s, st.plan[s] || {}).noWaste) return false;
    return true;
  }
  CG.canJoin = canJoin;
  PH.assign = (st, s) => {
    if (st.plan[s]) return null;
    // Devoted: the AI takes your best person for its mission
    const forced = {};
    if (!st.reckoned && aiZone(st, s) === 'devoted' && st.recAI && st.run.indexOf(st.recAI) >= 0) {
      const best = awake(st, s).filter(c => canWork(st, c)).sort((a, b) => b.skill - a.skill || (a.id < b.id ? -1 : 1)).slice(0, 2);
      for (const c of best) forced[c.id] = 'm:' + st.recAI;
    }
    // Conscription: the tower's chosen leader sends colonists to the AI's mission
    const nc = hitOn(st, 'conscript', s);
    if (nc && !st.reckoned && st.recAI && st.run.indexOf(st.recAI) >= 0) {
      const pick2 = awake(st, s).filter(c => canWork(st, c) && !forced[c.id]).sort((a, b) => b.skill - a.skill || (a.id < b.id ? -1 : 1)).slice(0, nc);
      for (const c of pick2) forced[c.id] = 'm:' + st.recAI;
    }
    return { k: 'assign', who: s, forced };
  };
  function validPlan(st, s, plan, forced) {
    const used = {};
    for (const cid of Object.keys(plan)) {
      const c = st.col[cid], t = plan[cid];
      if (!c || c.owner !== s) return 'not your colonist';
      if (t === 'rest') continue;
      if (!canWork(st, c)) return `${c.name} cannot work this round`;
      if (/^b:/.test(t)) {
        const b = st.B[t.slice(2)];
        if (!b || b.owner !== s) return 'not your building';
        if (isDark(st, b)) return `${B[b.id].short} is dark this round`;
        used[b.iid] = (used[b.iid] || 0) + 1;
        if (used[b.iid] > B[b.id].slots.length) return `${B[b.id].short} has only ${B[b.id].slots.length} places`;
      } else if (/^m:/.test(t)) {
        const mid = t.slice(2);
        if (st.run.indexOf(mid) < 0) return 'that mission is not running';
        if (!CG.mayGo(st, c) && !(forced && forced[cid] === t)) return `Lockdown: your Soldiers stay in this round`;
        if (mdef(mid).job) { if (!(forced && forced[cid] === t)) { used[t] = (used[t] || 0) + 1; const cap = cardCap(st, s, mid); if (!cap) return `play a card for ${X.locs[mdef(mid).loc].name} to send people there`; if (used[t] > cap) return `at most ${cap} to ${X.locs[mdef(mid).loc].name}`; } }
        else if (TR.indexOf(mdef(mid).fac) >= 0 && st.P[s].tr[mdef(mid).fac] <= 0) return `too low on ${X.tracks[mdef(mid).fac].name} to join`;
      } else return 'bad job';
    }
    for (const cid of Object.keys(forced || {})) if (plan[cid] !== forced[cid]) return 'the AI has taken that colonist for its mission';
    if (modsFor(st, s, plan).noWaste) for (const t of Object.values(plan)) if (/^m:/.test(t) && mdef(t.slice(2)).tags.indexOf('waste') >= 0) return 'your Incineration crew will not let you do waste missions';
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
  function missionCost(st, s, mid) {
    const m = mdef(mid), cost = Object.assign({}, m.cost), mods = st.mods[s] || modsFor(st, s, st.plan[s] || {});
    for (const c of mods.mc) {
      if (c.tag && m.tags.indexOf(c.tag) < 0) continue;
      if (c.n < 0) { if (cost[c.res]) cost[c.res] = Math.max(0, cost[c.res] + c.n); } else cost[c.res] = (cost[c.res] || 0) + c.n;
    }
    if (lawIs(st, 'ration')) cost.food = (cost.food || 0) + 1;
    if (st.fear && st.fear.id === 'slowdown') cost.energy = (cost.energy || 0) + 1;
    return cost;
  }
  CG.missionCost = missionCost;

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
        else if (/^m:/.test(t)) (crews[t.slice(2)] = crews[t.slice(2)] || []).push(cid);
      }
    }
    // too many for a mission: the Pit Boss's own people stay, then the best fits; the rest stay home
    for (const mid of Object.keys(crews)) {
      const m = mdef(mid), cr = crews[mid];
      if (cr.length <= m.max) continue;
      const pb = st.cz.pitboss;
      cr.sort((a, b) => ((st.col[b].owner === pb) - (st.col[a].owner === pb)) || (fit(st, st.col[b], m) - fit(st, st.col[a], m)) || (a < b ? -1 : 1));
      const out = cr.splice(m.max);
      for (const cid of out) { st.col[cid].job = 'rest'; log(st, `${st.col[cid].name} is sent home: the crew is full.`, { s: st.col[cid].owner }); }
    }
    st.crews = crews;
    const todo = [];
    for (const mid of st.run) todo.push('mission:' + mid);
    st.todo.splice(1, 0, ...todo);
    return null;
  };
  function fit(st, c, m) { return c.skill + (m.specs.indexOf(c.spec) >= 0 ? 1 : 0); }
  function rollBonus(st, c, m, s) {
    let n = c.skill + (m.specs.indexOf(c.spec) >= 0 ? 1 : 0);
    if (m.fac === 'hole' && c.vein && c.vein === st.holeVein) n++;
    if (c.skill >= 3) n++;
    const mods = st.mods[s];
    for (const r of mods.mroll) if (m.tags.indexOf(r.tag) >= 0) n += r.n;
    if (has(st, s, 'hub')) n++;
    if (m.fac === 'surface' && perk(st, s, 'scouts')) n++;
    if (m.fac === 'hole' && perk(st, s, 'lamps')) n++;
    if (m.fac === 'surface' && c.trait === 'memory') n++;
    if (st.recAI === m.id) { if (c.trait === 'doubter') n--; if (c.trait === 'devout') n++; }
    if (c.trait === 'coward' && m.dg >= 2) n--;
    if (st.core && st.core.ai === s) n++;
    return n;
  }
  CG.rollBonus = rollBonus;
  PH.mission = (st, mid) => {
    const m = mdef(mid), cr = (st.crews[mid] || []).filter(cid => st.col[cid].state === 'awake');
    if (st.lastAI && st.lastAI.r === st.round && st.lastAI.mid === mid) st.lastAI.n = cr.length;
    if (!cr.length) { ev(st, { t: 'mission', mid, empty: 1 }); if (st.recAI === mid && !st.reckoned) { doubt(st, 1, null, 'nobody went on the AI\'s mission'); } return null; }
    const PL = m.loc ? pool(st, m.loc) : null; // the cards played here: their danger and protection apply before the roll
    const seats = uniq(cr.map(cid => st.col[cid].owner));
    // costs: each player who sends people pays the mission's cost (their chart lines change it)
    for (const s of seats) {
      const cost = missionCost(st, s, mid), p = st.P[s];
      for (const k of RES3) p.use[k] += cost[k] || 0;
      if (cost.metal) { const own = Math.min(p.stash.metal, cost.metal); stash(st, s, 'metal', -own, 'paid for ' + m.name); st.pot.metal = Math.max(0, st.pot.metal - (cost.metal - own)); }
      if (st.mods[s].mfood && cost.energy) stash(st, s, 'food', st.mods[s].mfood, 'chart line: food back on ' + m.name);
    }
    if (m.fac === 'hole') st.holeVein = Object.keys(X.veins)[(st.round + st.seed) % 3];
    // dice
    const rolls = cr.map(cid => { const c = st.col[cid], d = d6(st), b = rollBonus(st, c, m, c.owner); return { cid, s: c.owner, d, b }; });
    // Lucky Lantern: reroll the lowest die (the better of the two stands)
    for (let i = 0; i < (PL ? PL.reroll : 0); i++) { const lo = rolls.reduce((a, r) => r.d < a.d ? r : a, rolls[0]), nd = d6(st); lo.re = nd; if (nd > lo.d) lo.d = nd; }
    const extra = []; for (const s of seats) if (st.mods[s].act > 0 && !st.flags['act' + s]) { st.flags['act' + s] = 1; extra.push({ s, d: d6(st) }); }
    let md; const sum = rolls.reduce((a, r) => a + r.d + r.b, 0) + extra.reduce((a, r) => a + r.d, 0) + (md = mood(st, cr, null, m)).n;
    const hard = aiHard(st, mid);
    const ok = sum >= m.tg + hard, great = sum >= m.gr + hard;
    // hazard: the place's own, plus the cards' danger (Blast the Seam +1, Shore It Up −1)
    const dgBase = m.dg + (PL ? PL.danger : 0), safe = !!(PL && PL.safe);
    let dg = dgBase + (ok ? 0 : 1);
    if (m.fac === 'hole' && (lawIs(st, 'overtime') || (st.fear && st.fear.id === 'overtime'))) dg++;
    if (m.fac === 'hole' && st.flags.bait === 2) dg++;
    for (const cid of cr) { const c = st.col[cid]; if (c.spec === 'soldier') dg -= has(st, c.owner, 'barracks') ? 2 : 1; }
    const devoted = !safe && !st.reckoned && st.recAI === mid ? cr.filter(cid => aiZone(st, st.col[cid].owner) === 'devoted') : [];
    const hz = d6(st), accident = !safe && hz <= dg;
    const E = { t: 'mission', mid, rolls, extra, sum, tg: m.tg + hard, gr: m.gr + hard, ok, great, hz, dg, dgBase, safe: safe ? 1 : 0, cards: PL ? PL.cards.map(c => c.id) : [], accident, seats, mood: md };
    ev(st, E);
    st.stats[ok ? (great ? 'great' : 'ok') : 'fail']++;
    log(st, `${m.name}: ${sum} against ${m.tg + hard}. ${great ? 'A full success!' : ok ? 'Success.' : 'Failed.'}${md.clash ? ` ${md.clash.map(x => st.col[x].name.split(' ')[0]).join(' and ')} would not work together (${md.crew}).` : md.crew < 0 ? ` The crew argued (${md.crew}).` : md.crew ? ` They got along (+${md.crew}).` : ''}${md.zeal ? ` Zealots ${md.zeal > 0 ? 'gave it everything (+' : 'dragged their feet ('}${md.zeal}).` : ''}`, { mid });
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
      push(st, 'hurt:' + mid + ',' + pool.join('.') + ',' + (st.nTok = (st.nTok || 0) + 1));
      for (const cid of cr) { const c = st.col[cid]; if (c.trait === 'coward' && !c.tk && pool.indexOf(cid) < 0) { c.tk = true; ev(st, { t: 'trait', s: c.owner, cid }); } }
    }
    return null;
  };
  // the AI's mission is harder (X.aiHarder); the fear deck can move that by one
  // (and Deep Rumble's Quota Hike makes the Mining places harder for a round)
  function aiHard(st, mid) {
    const q = (mdef(mid) || {}).job === 'miner' ? hitOn(st, 'quota') : 0;
    if (st.recAI !== mid || st.reckoned) return q;
    return q + X.aiHarder + (st.fear && st.fear.id === 'graffiti' ? 1 : 0) - (st.fear && st.fear.id === 'faith' ? 1 : 0);
  }
  CG.aiHard = aiHard;
  function reward(st, m, mid, cr, seats, great) {
    // your people first: each leader who sent a crew gets a guaranteed share into their own stash, ceil(crew / X.haul.per)
    // of each thing the mission brings (twice under Sealed stashes). The colony gets the rest of the haul in the pot,
    // and the bonus of a full success too. The cards' extras are handed out after, by the colour's Czar.
    const crew = {}; for (const cid of cr) { const o = st.col[cid].owner; crew[o] = (crew[o] || 0) + 1; }
    const order = seats.slice().sort((a, b) => (crew[b] || 0) - (crew[a] || 0));
    const haul = {}; for (const k of Object.keys(m.rew)) if (m.rew[k] > 0) haul[k] = m.rew[k];
    const bonus = {}, add = (k, n) => { if (n > 0) bonus[k] = (bonus[k] || 0) + n; };
    if (great) for (const k of Object.keys(m.grew)) add(k, m.grew[k]);
    if (m.fac === 'hole' && (lawIs(st, 'overtime'))) add('metal', seats.length);
    if (m.fac === 'hole' && st.fear && st.fear.id === 'overtime') add('metal', 2);
    for (const s of seats) {
      if (perk(st, s, 'salvager')) stash(st, s, 'metal', 1, 'Salvage crews (blueprint) on ' + m.name);
      for (const w of st.mods[s].mrew) if (!w.tag || m.tags.indexOf(w.tag) >= 0) stash(st, s, w.res, w.n, 'chart line: ' + m.name);
      if (lawIs(st, 'salvage') && (m.fac === 'hole' || m.fac === 'surface' || m.job === 'soldier')) stash(st, s, 'goods', 1, 'Salvage rights (law) on ' + m.name);
    }
    const own = {}, taken = {};
    for (const s of order) for (const k of Object.keys(haul)) {
      const w = Math.ceil((crew[s] || 0) / X.haul.per) * (lawIs(st, 'sealed') ? 2 : 1); if (!w) continue;
      (own[s] = own[s] || {})[k] = w; taken[k] = (taken[k] || 0) + w;
      stash(st, s, k, w, `crew's share of ${m.name}`);
    }
    const pot = {};
    for (const k of Object.keys(haul)) { const rest = Math.max(0, haul[k] - (taken[k] || 0)); if (rest) add(k, rest); }
    // the rest, and a full success's bonus, to the pot (goods and rare metal, which the pot does not hold, to the biggest crew)
    for (const k of Object.keys(bonus)) { if (k === 'goods' || k === 'rare') stash(st, order[0], k, bonus[k], `the rest of ${m.name}`); else { pot[k] = bonus[k]; st.pot[k] = (st.pot[k] || 0) + bonus[k]; } }
    ev(st, { t: 'reward', mid, crew, own, pot, bonus, share: {}, got: {} });
    const fac = m.job ? X.jobs[m.job].fac : TR.indexOf(m.fac) >= 0 ? m.fac : null, place = m.loc ? X.locs[m.loc].name : m.name;
    for (const s of seats) {
      if (fac) track(st, s, fac, Math.min(crew[s] || 0, X.standing.sentMax), 'sent to ' + place, { mid }); // +1 a person sent, up to 4
      const ae = Math.max(0, (m.aeth || 0) + st.mods[s].maeth);
      if (ae) addAeth(st, s, dirtiest(st, s), ae, 'mission');
      if (m.clear && !st.mods[s].noClear) { const n = m.clear + (great ? m.gclear : 0) + st.mods[s].mclear; const z = dirtiest(st, s); const took = Math.min(n, st.zA[s][z]); st.zA[s][z] -= took; cleaned(st, s, took); ev(st, { t: 'clear', s, z, n: took }); }
      if (st.mods[s].mconv && has(st, s, 'recycling')) { const z = dirtiest(st, s), took = Math.min(st.mods[s].mconv, st.zA[s][z]); if (took) { st.zA[s][z] -= took; stash(st, s, 'metal', took, 'your Recycling Plant turns mission waste into metal'); } }
      if (m.land) { st.P[s].plots += m.land; ev(st, { t: 'land', s, n: m.land }); }
      if (m.ward) st.P[s].ward = st.round + 3;
      if (m.wake && st.pods > 0 && !st.reckoned) { const c = newColonist(st, s); st.pods--; ev(st, { t: 'wake', s, cid: c.id, why: `your crew opened a pod by hand on ${m.name}` }); log(st, `${fname(st, s)}'s crew opens a pod by hand: ${c.name} wakes.`, { s }); }
      if (m.sabotage) push(st, 'sabotage:' + s + ',' + (st.nTok = (st.nTok || 0) + 1));
    }
    if (m.fac === 'hole' && st.hole < 3 && m.level === st.hole) { st.hole++; log(st, `The Hole opens a level deeper.`); }
    // the cards' extras: each handed out by the colour's Czar (else the President), one at a time
    const PL = m.loc ? pool(st, m.loc) : null, gv = [];
    if (PL) for (const c of PL.give) { if (c.fx.ifMiner && !cr.some(cid => st.col[cid].spec === 'miner')) { ev(st, { t: 'extra', card: c.id, mid, none: 'no miner went' }); continue; } gv.push(c.id); }
    if (gv.length) { (st.gives = st.gives || {})[mid] = { seats: order.slice(), left: gv.length, kept: 0 }; push(st, ...gv.map(id => 'give:' + mid + ',' + id + ',' + (st.nTok = (st.nTok || 0) + 1))); }
    // finds and survivors
    if (m.find && rand(st) < X.findGo[m.find]) {
      const finder = order[0];
      if (m.meet && rand(st) < m.meet && st.met.length < X.survivors.length) push(st, 'meet:' + finder + ',' + (st.nTok = (st.nTok || 0) + 1));
      else { const pool = X.finds[m.find], f = pool[Math.floor(rand(st) * pool.length)]; st.stats.finds++; push(st, 'find:' + finder + ',' + f.id + ',' + m.find + ',' + (st.nTok = (st.nTok || 0) + 1)); }
    }
  }
  // the cards played at a place this round, pooled (Andy: "the results are the aggregate of the cards that played"):
  // the danger and protection for everyone there, the extras the colour's Czar hands out, the pushes, and who hands out
  function pool(st, loc) {
    const cards = (st.tower || []).filter(t => t.loc === loc).map(t => Object.assign({ s: t.s }, cardDef(t.id))).filter(c => c.fx);
    const out = { loc, cards, danger: 0, safe: 0, reroll: 0, give: [], push: { ai: 0, planet: 0 }, czar: null };
    for (const c of cards) {
      if (c.fx.danger) out.danger += c.fx.danger;
      if (c.fx.safe) out.safe = 1;
      if (c.fx.reroll) out.reroll++;
      if (c.push) out.push[c.push]++;
      if (Object.keys(c.fx).some(k => X.cardBefore.indexOf(k) < 0)) out.give.push(c);
    }
    out.czar = awarderOf(st, locMission(st, loc));
    return out;
  }
  CG.pool = pool;
  PH.give = (st, arg) => {
    const [mid, id] = arg.split(','), G = st.gives && st.gives[mid]; if (!G) return null;
    const aw = awarderOf(st, mid);
    if (!aw) { doGive(st, null, { mid, card: id, seats: G.seats }, G.seats[0]); return null; }
    const m = mdef(mid);
    return { k: 'give', who: aw.s, cz: aw.cz, mid, loc: m.loc, card: id, seats: G.seats.slice(), opts: G.seats.concat(['keep']) };
  };
  function doGive(st, who, step, to) {
    const G = st.gives[step.mid], cd = cardDef(step.card), r = to === 'keep' ? who : to, m = mdef(step.mid), place = X.locs[m.loc].name;
    const others = G.seats.filter(x => x !== who);
    if (who && r !== who) rel(st, r, who, 1, `gave them ${cd.name}`);
    if (who && r === who && others.length) { G.kept++; for (const o of others) rel(st, o, who, -1, `kept ${cd.name} for themselves`); }
    ev(st, { t: 'give', s: who, to: r, card: cd.id, mid: step.mid, cz: step.cz || null, kept: r === who ? 1 : 0 });
    log(st, `${who ? fname(st, who) + (r === who ? ' keeps ' : ' gives ') : ''}${cd.name}${r !== who ? ' to ' + fname(st, r) : ''}.`, { s: r });
    extra(st, r, cd, m, who);
    if (--G.left <= 0) {
      if (who && !G.kept && others.length) track(st, who, X.jobs[m.job].fac, 1, `split ${place} fairly`);
      delete st.gives[step.mid];
    }
  }
  // one card's extra, to the leader it was given to
  function extra(st, s, cd, m, by) {
    const fx = cd.fx, p = st.P[s], why = cd.name + ' (' + X.locs[m.loc].name + ')', R = st.round;
    if (fx.res) for (const k of Object.keys(fx.res)) stash(st, s, k, fx.res[k], why);
    if (fx.aeth) addAeth(st, s, dirtiest(st, s), fx.aeth, 'card');
    if (fx.clear) { const z = dirtiest(st, s), took = Math.min(fx.clear, st.zA[s][z]); st.zA[s][z] -= took; cleaned(st, s, took); ev(st, { t: 'clear', s, z, n: took }); }
    if (fx.find2) { const tier = m.find || 'shallow', fs = X.finds[tier], a = fs[Math.floor(rand(st) * fs.length)], b = fs[Math.floor(rand(st) * fs.length)], val = f => ({ art: 3, rare: 2, bp: 1 }[f.item] || 0), f = val(b) > val(a) ? b : a; st.stats.finds++; push(st, 'find:' + s + ',' + f.id + ',' + tier + ',' + (st.nTok = (st.nTok || 0) + 1)); }
    if (fx.listen) { p.listen = R + 2; ev(st, { t: 'listen', s }); }
    if (fx.tap) { const o = SEATS.slice(SEATS.indexOf(s) + 1).concat(SEATS.slice(0, SEATS.indexOf(s))).find(x => p.peek.indexOf(x) < 0); if (o) { p.peek.push(o); ev(st, { t: 'peek', s, of: o }); } }
    if (fx.dim) { const b = blds(st, s).filter(b => B[b.id].up > 0).sort((a, b) => B[b.id].up - B[a.id].up || (a.iid < b.iid ? -1 : 1))[0]; if (b) { b.noUp = R + 1; ev(st, { t: 'dim', s, iid: b.iid }); } }
    if (fx.relight) { const b = blds(st, s).filter(b => isDark(st, b) || b.dark > R).sort((a, b) => outBase(b.id) - outBase(a.id))[0]; if (b) { b.dark = 0; ev(st, { t: 'relit', s, iid: b.iid }); } else stash(st, s, 'energy', 1, why + ': nothing dark, so 1 energy'); }
    if (fx.heal) { const c = awake(st, s).find(c => c.health < 2); if (c) { c.health = 2; ev(st, { t: 'healed', s, cid: c.id }); } else stash(st, s, 'food', 1, why + ': nobody hurt, so 1 food'); }
    if (fx.regard) for (const o of SEATS) if (o !== s) rel(st, o, s, 1, `${fname(st, s)} buried the dead`);
    if (fx.plot) { p.plots += fx.plot; ev(st, { t: 'land', s, n: fx.plot }); }
    if (fx.shield) { const b = blds(st, s).filter(b => !b.guard).sort((a, b) => B[b.id].tier - B[a.id].tier || b.w * b.h - a.w * a.h)[0]; if (b) { b.guard = 1; ev(st, { t: 'guard', s, iid: b.iid }); } }
    if (fx.recruit && st.pods > 0) { const c = newColonist(st, s); st.pods--; ev(st, { t: 'wake', s, cid: c.id, why: `Recruit (${X.locs[m.loc].name})` }); }
    ev(st, { t: 'extra', s, card: cd.id, mid: m.id, by: by || null });
  }
  // who splits a mission's haul: the Czar for the mission's area (X.award), else the President
  function awarderOf(st, mid) {
    const m = mdef(mid), A = X.award;
    const cz = m.job ? A.job[m.job] : m.fac === 'hole' ? A.hole : m.fac === 'surface' ? A.surface : A.area[m.tags[0]];
    if (cz && st.cz[cz] && !czarOff(st, cz)) return { s: st.cz[cz], cz };
    return st.cz.president ? { s: st.cz.president, cz: 'president' } : null;
  }
  CG.awarderOf = awarderOf;
  const areaTrack = m => m.job ? X.jobs[m.job].fac : TR.indexOf(m.fac) >= 0 ? m.fac : m.fac === 'hole' ? 'dusk' : 'verdant';
  CG.areaTrack = areaTrack;
  PH.hurt = (st, arg) => {
    const [mid, list] = arg.split(','); const pool = list.split('.').filter(cid => st.col[cid] && st.col[cid].state === 'awake');
    if (!pool.length) return null;
    if (pool.length === 1 || !st.cz.pitboss) { hurt(st, pool[0], mid); return null; }
    return { k: 'hurt', who: st.cz.pitboss, mid, pool };
  };
  function hurt(st, cid, mid) {
    const c = st.col[cid]; if (!c || c.state !== 'awake') return;
    if (c.health <= 1) {
      c.state = 'dead'; unassign(st, c); st.stats.killed++; ev(st, { t: 'dead', s: c.owner, cid, mid }); log(st, `${c.name} of ${fname(st, c.owner)} is killed.`, { s: c.owner, big: 1 });
      sorry(st, c.loyal, `${c.name.split(' ')[0]} died`);
      if (st.cz.pitboss) st.crisis.pitboss = `${c.name} died on a mission`;
      if (mid && st.recAI === mid) doubt(st, 1, null, 'a death on the AI\'s mission');
    } else {
      c.health = 1; c.healAt = st.round + (perk(st, c.owner, 'medbay') || has(st, c.owner, 'hospital') ? 1 : 2); st.stats.hurt++; ev(st, { t: 'hurt', s: c.owner, cid, mid }); log(st, `${c.name} of ${fname(st, c.owner)} is wounded.`, { s: c.owner });
      sorry(st, c.loyal, `${c.name.split(' ')[0]} got hurt`);
    }
  }
  CG.hurt = hurt;
  PH.sabotage = (st, arg) => {
    const s = arg.split(',')[0];
    const targets = Object.values(st.B).filter(b => b.owner !== s);
    if (!targets.length) return null;
    return { k: 'sabotage', who: s };
  };
  PH.find = (st, arg) => { const [s, id, tier] = arg.split(','); return { k: 'find', who: s, id, tier }; };
  PH.meet = (st, arg) => { const s = arg.split(',')[0]; if (st.met.length >= X.survivors.length) return null; return { k: 'meet', who: s, sid: X.survivors[st.met.length].id }; };

  function doFind(st, s, step, choice) {
    const f = X.finds[step.tier].find(x => x.id === step.id), p = st.P[s];
    const item = f.item, extra = !st.reckoned && aiZone(st, s) === 'doubted' ? 1 : 0;
    const give = () => { if (item === 'bp') stash(st, s, 'bps', 1, 'kept a find quiet'); else stash(st, s, item, 1, 'kept a find quiet'); if (extra) stash(st, s, 'rare', 1, 'Doubted: the planet adds a rare metal'); };
    if (choice === 'keep') { give(); p.rec.kept++; p.g.buried++; meter(st, s, 1, 'buried the evidence'); doubt(st, -1, s, 'a find buried'); if (item !== 'bp') track(st, s, 'dusk', 1, 'kept a find'); log(st, `${p.name} keeps a find quiet.`, { s }); ev(st, { t: 'buried', s }); }
    if (choice === 'sell') { if (extra) stash(st, s, 'rare', 1, 'Doubted: the planet adds a rare metal'); p.rec.sold++; track(st, s, 'dusk', 1, 'sold a find'); const take = Math.min(3, st.pot.metal); st.pot.metal -= take; stash(st, s, 'metal', take, 'sold a find on the black market'); stash(st, s, 'goods', 1, 'sold a find on the black market'); log(st, `${p.name} sells a find on the black market.`, { s }); }
    if (choice === 'share') {
      if (item === 'bp') { for (const o of SEATS) stash(st, o, 'bps', 1, o === s ? 'shared a blueprint find with everyone' : fname(st, s) + ' shared a blueprint find'); } else { st.pot[item] = (st.pot[item] || 0) + 1; if (extra) stash(st, s, 'rare', 1, 'Doubted: the planet adds a rare metal'); }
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
    for (let i = 0; i < g.n; i++) { const c = newColonist(st, to); c.lk = true; c.guest = st.round; if (i === 0) { c.loyal = c.guess = 'verdant'; c.bel = makeBel(st, c); } c.health = 2; ev(st, { t: 'guest', s: to, cid: c.id }); }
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
    if (n > 0) { st.P[s].aethMade += n; st.angerAdd = (st.angerAdd || 0) + n * (aiZone(st, s) === 'favoured' ? 2 : 1); }
    if (was < 6 && st.zA[s][z] >= 6) { doubt(st, -1, null, `${fname(st, s)}'s ${CG.ZNAME[z]} corner turned to poison`); ev(st, { t: 'poison', s, z }); } // dirty zones: toward the AI
  }
  CG.addAeth = addAeth;
  // clearing Aether pushes the seesaw toward the planet: 1 for every 3 a leader clears
  function cleaned(st, s, n) { const p = st.P[s]; p.cleanAcc += n; while (p.cleanAcc >= 3) { p.cleanAcc -= 3; doubt(st, 1, s, `${fname(st, s)} cleared waste`); } }
  // what one building makes this round (also used by the preview)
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
    if (st.fear && st.fear.id === 'mineot' && d.mine) main += 1;
    if (st.fear && st.fear.id === 'walkout' && d.tier === 1) main -= 1;
    // the tower's lingering events: Blight, Magnetic Storm, Frost (each −1), and a Blight's chosen leader's farms make 0
    if (d.line === 'food' && hitOn(st, 'farm')) { main -= 1; out.notes.push('blight −1'); }
    if (d.line === 'energy' && hitOn(st, 'power')) { main -= 1; out.notes.push('magnetic storm −1'); }
    if ((d.line === 'food' || d.line === 'energy') && hitOn(st, 'frost', s)) { main -= 1; out.notes.push('frost −1'); }
    if (d.line === 'food' && hitOn(st, 'farm0', s)) { out.notes.push('blight: makes nothing'); out.choked = 1; }
    const sm = st.storm && st.storm.r === st.round && st.storm.s === s && st.storm.z === bZone(b);
    if (sm && !st.storm.soft) { main -= 1; out.notes.push('dust storm −1'); }
    if (d.line === 'food' && perk(st, s, 'greenhouse')) main += 1;
    if (d.line === 'o2' && Object.keys(d.make).length && perk(st, s, 'scrubbers')) main += 1;
    if (b.id === 'vault' && perk(st, s, 'vaultplus')) main += 1;
    const mood = crew.some(cid => st.col[cid] && d.lines[st.col[cid].loyal] && d.lines[st.col[cid].loyal][1].mood);
    if (mood && st.round % 2 === 0) { main -= 1; out.notes.push('crew mood −1'); }
    if (b.half === st.round) main -= 1;
    const mk = Object.keys(d.make);
    if (mk.length) { for (const k of mk) out.make[k] = out.choked ? 0 : d.make[k]; out.make[mk[0]] = out.choked ? 0 : Math.max(0, out.make[mk[0]] + main); }
    if (sm && b.id === 'solar') { out.make.energy = Math.floor(out.make.energy / 2); out.notes.push('dust storm: half'); }
    if (d.clean) out.clean = Math.max(0, d.clean + (mk.length && !d.synth ? 0 : main));
    if (d.synth) { out.clean = 2; }
    // Aether
    let ae = d.aeth || 0;
    if (d.aethEvery) ae = st.round % d.aethEvery === 0 ? 1 : 0;
    for (const cid of crew) { const c = st.col[cid]; if (!c) continue; const ln = d.lines[c.loyal]; if (ln && ln[1].aeth) ae += ln[1].aeth; }
    if (b.id === 'solar' && perk(st, s, 'mirrors')) ae = 0;
    if ((b.id === 'fusion' || b.id === 'fcore') && perk(st, s, 'heatsink')) ae -= 1;
    if (lawIs(st, 'shifts') && d.mine) ae += 1;
    if (st.fear && st.fear.id === 'mineot' && d.mine) ae += 1;
    if (b.id === 'cryoair' && !crew.length) ae = 0;
    out.aeth = Math.max(0, ae);
    return out;
  }
  CG.yieldOf = yieldOf;
  PH.produce = st => {
    const R = st.round;
    for (const s of SEATS) {
      const p = st.P[s];
      let metalMade = 0, idle = 0, mines = 0;
      const list = blds(st, s).sort((a, b) => a.iid < b.iid ? -1 : 1);
      for (const b of list) {
        const d = B[b.id];
        if (isDark(st, b)) { ev(st, { t: 'pay', s, iid: b.iid, dark: 1 }); continue; }
        if (!b.crew.length) { idle++; ev(st, { t: 'pay', s, iid: b.iid, idle: 1 }); continue; }
        const y = yieldOf(st, b, b.crew), z = bZone(b), pay = {};
        for (const k of Object.keys(y.make)) { const n = y.make[k]; if (!n) continue; if (k === 'metal') { const tithe = n >= 2 ? 1 : 0; st.pot.metal += tithe; stash(st, s, 'metal', n - tithe, `your ${d.short}${tithe ? ' (1 more went to the pot)' : ''}`); metalMade += n; if (tithe) pay.tithe = tithe; } else { st.pot[k] += n; p.made[k] += n; } pay[k] = n; }
        if (d.mine) mines++;
        if (y.aeth) addAeth(st, s, z, y.aeth, 'building');
        // cleaning
        if (y.clean) {
          let took = Math.min(y.clean, st.zA[s][z]); st.zA[s][z] -= took;
          if (d.filt) for (const oz of bZones(b)) if (oz !== z) { const t2 = Math.min(1, st.zA[s][oz]); st.zA[s][oz] -= t2; took += t2; }
          if (d.recyc && took) { const m = Math.max(1, Math.floor(took / 2)); stash(st, s, 'metal', m, `your ${d.short} recycles waste`); metalMade += m; pay.metal = (pay.metal || 0) + m; }
          if (d.synth) { const f = 1 + took; st.pot.food += f; p.made.food += f; pay.food = f; }
          if (took) { cleaned(st, s, took); pay.clean = took; }
        }
        if (d.bio) { const was = st.zA[s][z]; st.zA[s][z] = 0; if (was) { cleaned(st, s, was); pay.clean = (pay.clean || 0) + was; }
          if (b.crew.some(cid => st.col[cid].loyal === 'verdant')) for (const oz of ZADJ[z]) { const h = Math.ceil(st.zA[s][oz] / 2); st.zA[s][oz] -= h; cleaned(st, s, h); } }
        // chart lines: conversions and adjacency
        const seenF = {};
        for (const cid of b.crew) {
          const c = st.col[cid], ln = d.lines[c.loyal]; if (!ln) continue; const f = ln[1];
          if (f.conv && R % f.conv.every === 0) { if (f.conv.from) { if (f.conv.from === 'energy') p.use.energy++; else if (f.conv.from === 'food') p.use.food++; } stash(st, s, f.conv.to, 1, `${c.name}'s line at the ${d.short}`); if (f.conv.to === 'metal') metalMade++; pay[f.conv.to] = (pay[f.conv.to] || 0) + 1; }
          if (f.adjFood) { const n = blds(st, s).filter(o => o !== b && adjacent(o, b)).length; if (n) { st.pot.food += n; p.made.food += n; pay.food = (pay.food || 0) + n; pay.adj = (pay.adj || 0) + n; } }
          if (f.upk) for (const k of Object.keys(f.upk)) p.use[k] += f.upk[k];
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
      for (const c of awake(st, s)) if (c.trait === 'hoarder' && st.pot.metal > 0 && rand(st) < 0.3) { st.pot.metal--; stash(st, s, 'metal', 1, `${c.name} skims the pot (a Hoarder)`); if (!c.tk) { c.tk = true; ev(st, { t: 'trait', s, cid: c.id }); log(st, `${c.name} is a Hoarder: a little metal goes missing from the pot.`, { s }); } }
      // doubters and old memories show themselves now and then
      for (const c of awake(st, s)) if (!c.tk && (c.trait === 'doubter' || c.trait === 'memory') && rand(st) < 0.2) { c.tk = true; ev(st, { t: 'trait', s, cid: c.id }); if (c.trait === 'memory') doubt(st, 1, s, 'an old memory'); log(st, c.trait === 'memory' ? `${c.name} stops in the pod bay: "I've stood here before."` : `${c.name} asks out loud why the AI never answers questions.`, { s }); }
      if (st.core && st.core.ai === s) { st.pot.energy += 3; p.made.energy += 3; }
      if (st.core && st.core.land === s) stash(st, s, 'metal', 1, 'the landing site you took at the Reckoning');
    }
    return null;
  };

  // perks: pick 1 of 3 blueprints
  PH.perkOffer = (st, arg) => {
    const [s, why] = arg.split('-'), p = st.P[s];
    if (p.perkDone[why]) return null;
    if (!p.perkOpts || p.perkOpts.why !== why) {
      const pool = Object.keys(X.perks).filter(k => p.perks.indexOf(k) < 0);
      p.perkOpts = { why, opts: shuffle(st, pool).slice(0, 3) };
    }
    return { k: 'perk', who: s, opts: p.perkOpts.opts, why };
  };

  // ---------- 4. build and burn ----------
  // a building's colour: energy blue (Zenith), food and oxygen green (Verdant), metal brown (Forge), everything else red (Dusk)
  const lineFac = l => ({ energy: 'zenith', food: 'verdant', o2: 'verdant', metal: 'forge' })[l] || 'dusk';
  CG.lineFac = lineFac;
  function costOf(st, s, bid) {
    const d = B[bid]; let c = d.cost;
    if (perk(st, s, 'prefab')) c--;
    if (lawIs(st, 'openland') && d.tier === 1) c--;
    if (lawIs(st, 'drive')) c--;
    if (lawIs(st, 'cleanq')) c += d.kind === 'heavy' ? 1 : d.kind === 'clean' ? -1 : 0;
    if (st.fear && st.fear.id === 'barricade') c++;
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
  function occupant(st, s, x, y) { for (const b of Object.values(st.B)) if (b.owner === s && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return b; return null; }
  CG.occupant = occupant;
  function placeB(st, s, bid, x, y, rot) {
    const [w, h] = dims(bid, rot), iid = 'b' + (st.nB++);
    st.B[iid] = { iid, id: bid, owner: s, x, y, w, h, crew: [], dark: 0, half: 0, built: st.round };
    return st.B[iid];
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
    const [s, n] = arg.split(','); const rc = st.cz.resource;
    if (!rc || rc === s || lawIs(st, 'freetrade') || czarOff(st, 'resource')) { grantMetal(st, s, +n, true); return null; }
    return { k: 'approve', who: rc, for: s, n: +n };
  };
  function grantMetal(st, s, n, ok) {
    st.flags['req' + s] = 1;
    if (!ok) { ev(st, { t: 'req', s, ok: 0 }); log(st, `The Resource Czar refuses ${fname(st, s)} metal from the pot.`, { s }); return; }
    const take = Math.min(n, st.pot.metal); st.pot.metal -= take; stash(st, s, 'metal', take, 'drawn from the shared pot');
    ev(st, { t: 'req', s, ok: 1, n: take }); log(st, `${fname(st, s)} draws ${take} metal from the pot.`, { s });
  }

  PH.foodcut = st => { const c = st.cz.food; if (!c || st.flags.foodcut || czarOff(st, 'food') || (st.fear && st.fear.id === 'queue')) return null; return { k: 'foodcut', who: c }; };
  PH.energycut = st => { const c = st.cz.energy; if (!c || st.flags.energycut || czarOff(st, 'energy')) return null; return { k: 'energycut', who: c }; };

  // the colony breathes, eats and burns power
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
    const p = st.P[s], n = awake(st, s).length, per = lawIs(st, 'ration') ? X.burn.per + 1 : X.burn.per, m = st.mods[s] || { eat: {}, bupk: 0 };
    const out = { o2: Math.ceil(n / per), food: Math.ceil(n / per), energy: p.coldR === st.round ? 2 : 0 };
    for (const b of blds(st, s)) if (b.crew.length && !isDark(st, b)) out.energy += upkeepOf(st, s, b);
    out.energy = Math.max(0, out.energy + (m.bupk || 0));
    for (const k of RES3) out[k] = Math.max(0, out[k] + ((m.eat && m.eat[k]) || 0));
    return out;
  }
  CG.needs = needs;
  PH.burn = st => {
    if (st.flags.burnt) return null;
    st.flags.burnt = 1;
    for (const s of SEATS) { const n = needs(st, s), p = st.P[s]; for (const k of RES3) p.use[k] += n[k]; }
    const pods = Math.ceil(st.pods / X.burn.podsPerEnergy);
    const short = {};
    for (const k of RES3) {
      const want = SEATS.reduce((a, s) => a + st.P[s].use[k], 0) + (k === 'energy' ? pods : 0);
      st.pot[k] -= want;
      if (st.pot[k] < 0) { short[k] = -st.pot[k]; st.pot[k] = 0; }
    }
    ev(st, { t: 'burn', pods, use: Object.fromEntries(SEATS.map(s => [s, Object.assign({}, st.P[s].use)])), made: Object.fromEntries(SEATS.map(s => [s, Object.assign({}, st.P[s].made)])), short });
    st.short = short;
    for (const s of SEATS) if (st.P[s].made.food >= Math.ceil(awake(st, s).length / X.burn.per)) st.P[s].g.okFood++; // your farms fed your people
    const ks = Object.keys(short);
    if (!ks.length) { log(st, 'The colony breathes easy: no shortage this round.'); }
    else doubt(st, 1, null, 'a shortage: the AI let the colony run short');
    for (const k of ks) { st.stats.short[k]++; push(st, 'punish:' + k); }
    // settlers make Aether; the AI drinks; laws
    for (const s of SEATS) {
      if (!has(st, s, 'hospital')) { const n = Math.floor(awake(st, s).length / X.burn.settlers) + ((st.mods[s] && st.mods[s].settA) || 0); if (n > 0) addAeth(st, s, busiestZone(st, s), n, 'settlers'); }
      if (!st.reckoned) for (let z = 0; z < 4; z++) if (st.zA[s][z] >= 1) { st.zA[s][z]--; st.drunk++; }
      if (lawIs(st, 'due') && gridAeth(st, s) >= 10) { const p = st.P[s]; if (p.stash.metal) { stash(st, s, 'metal', -1, 'The planet\'s due (law): 10+ Aether on your grid'); st.pot.metal++; } }
    }
    return null;
  };
  function busiestZone(st, s) { const n = [0, 0, 0, 0]; for (const b of blds(st, s)) n[bZone(b)] += b.crew.length; let z = 0; for (let i = 1; i < 4; i++) if (n[i] > n[z]) z = i; return z; }
  const CZ_OF = { o2: 'resource', food: 'food', energy: 'energy' };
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
    if (!cz || czarOff(st, CZ_OF[k])) { punish(st, k, bl.low); return null; }
    return { k: 'punish', who: cz, res: k, low: bl.low, high: bl.high, n: st.short[k] };
  };
  function punish(st, k, s) {
    st.flags['pun' + k] = 1;
    const p = st.P[s]; let n = st.short[k];
    const czs = CZ_OF[k]; if (st.cz[czs]) st.crisis[czs] = `the colony ran short of ${X.res[k].name.toLowerCase()}`;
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
        what.push(`${Math.min(hits, cs.length)} of their people ${k === 'o2' ? 'choke' : 'go hungry'}`);
      }
    }
    ev(st, { t: 'punish', s, k, n: st.short[k], what: what.join(', and ') });
    log(st, `${X.res[k].name} shortage of ${st.short[k]}. The ${X.czars[czs].name} blames ${p.name}: ${what.join(', and ') || 'nothing more'}.`, { s, big: 1 });
  }

  // ---------- the planet's threats ----------
  function aimList(st) {
    const sc = s => gridAeth(st, s) * (aiZone(st, s) === 'favoured' ? 2 : 1) + (aiZone(st, s) === 'devoted' ? 100 : 0);
    return SEATS.slice().sort((a, b) => sc(b) - sc(a) || st.prio.indexOf(a) - st.prio.indexOf(b));
  }
  CG.aimList = aimList;
  PH.threats = st => {
    if (st.flags.threatsDone) return null;
    if (!st.flags.spawned) {
      st.flags.spawned = 1;
      st.angerAdd = 0;
      st.anger = SEATS.reduce((a, s) => a + gridAeth(st, s) * (aiZone(st, s) === 'favoured' ? 2 : 1), 0);
      st.spawn = [];
      while (st.anger >= st.angerLine) { st.angerLine += X.anger.step; st.spawn.push(pick(st, ['storm', 'quake', 'geyser', 'surge', 'storm', 'quake', 'geyser'])); }
      if (st.round % X.anger.mood === 2 && st.round < X.game.rounds - 1) { const t = { id: 't' + (st.nT++), kind: 'cold', all: 1, land: st.round + X.threats.cold.eta, made: st.round }; st.threats.push(t); ev(st, { t: 'threat', th: t }); log(st, `The planet's mood turns: a cold snap is coming in ${X.threats.cold.eta} rounds.`); }
    }
    while (st.spawn.length) {
      const kind = st.spawn[0], al = aimList(st), rep = czarOff(st, 'rep') ? null : st.cz.rep;
      if (kind === 'surge') { spawnThreat(st, kind, null); continue; }
      const dev = al.filter(s => !st.reckoned && aiZone(st, s) === 'devoted');
      if (rep && !st.reckoned && !dev.length && al.length > 1) return { k: 'aim', who: rep, kind, opts: [al[0], al[1]] };
      spawnThreat(st, kind, al[0]);
    }
    st.flags.threatsDone = 1;
    return null;
  };
  function spawnThreat(st, kind, s) {
    st.spawn.shift();
    const eta = X.threats[kind].eta;
    const t = { id: 't' + (st.nT++), kind, s, z: s ? dirtiest(st, s) : null, land: st.round + eta, made: st.round };
    st.threats.push(t);
    ev(st, { t: 'threat', th: t });
    if (s) log(st, `The planet stirs: a ${X.threats[kind].name.toLowerCase()} will hit ${fname(st, s)}'s ${CG.ZNAME[t.z]} corner in ${eta} round${eta > 1 ? 's' : ''}.`, { s, big: 1 });
    else log(st, `The planet stirs: an ${X.threats[kind].name.toLowerCase()} next round, at whoever holds the most Aether.`, { big: 1 });
  }
  PH.rep = st => {
    const rep = czarOff(st, 'rep') ? null : st.cz.rep;
    if (!rep || st.flags.repDone) return null;
    const due = st.threats.filter(t => !t.gone && t.land === st.round && !t.held);
    if (!due.length) return null;
    return { k: 'rep', who: rep, opts: due.map(t => t.id) };
  };
  PH.land = st => {
    for (const t of st.threats.filter(t => !t.gone && t.land <= st.round)) landThreat(st, t);
    st.threats = st.threats.filter(t => !t.gone || t.land >= st.round - 1);
    return null;
  };
  function shielded(st, s, b) {
    if (b.guard) return true; // Break Camp
    return blds(st, s).some(v => B[v.id].shield && !isDark(st, v) && (v === b || adjacent(v, b)));
  }
  CG.shielded = shielded;
  function joinedVerdant(st, s) { return Object.keys(st.crews || {}).some(mid => mdef(mid).fac === 'verdant' && st.crews[mid].some(cid => st.col[cid].owner === s)); }
  function landThreat(st, t) {
    t.gone = 1;
    const T = X.threats[t.kind];
    const fizz = (why, s) => { ev(st, { t: 'strike', th: t, fizzle: why, s }); st.stats.fizzled++; log(st, `The ${T.name.toLowerCase()} comes to nothing${s ? ' for ' + fname(st, s) : ''}: ${why}.`, { s }); };
    // the shared pot's job: with enough metal in it, the colony braces and the strike comes to nothing
    const brace = s => { if (st.pot.metal < X.brace) return false; st.pot.metal -= X.brace; st.stats.braced = (st.stats.braced || 0) + 1; ev(st, { t: 'brace', th: t, s, n: X.brace }); fizz(`the colony braced with ${X.brace} metal from the pot`, s); return true; };
    if (t.kind === 'cold') {
      const hit = [];
      for (const s of SEATS) { if (blds(st, s).some(b => b.id === 'relay' || b.id === 'fusion')) continue; st.P[s].coldR = st.round + 1; hit.push(s); }
      if (!hit.length) return fizz('every grid has a relay or a reactor');
      if (brace(null)) { for (const s of hit) st.P[s].coldR = 0; return; }
      st.stats.strikes++; doubt(st, 1, null, 'the cold snap, and the AI did nothing'); ev(st, { t: 'strike', th: t, seats: hit }); log(st, `A cold snap: next round ${hit.map(s => fname(st, s)).join(', ')} burn 2 more energy.`, { big: 1 }); return;
    }
    if (t.kind === 'surge') {
      const s = SEATS.slice().sort((a, b) => gridAeth(st, b) - gridAeth(st, a) || st.prio.indexOf(a) - st.prio.indexOf(b))[0];
      t.s = s;
      if (has(st, s, 'recycling')) return fizz('the Recycling Plant takes it', s);
      if (joinedVerdant(st, s)) return fizz('their crews were out tending the planet', s);
      if (brace(s)) return;
      for (let z = 0; z < 4; z++) addAeth(st, s, z, 2, 'surge');
      st.stats.strikes++; doubt(st, 1, null, 'the surge, and the AI did nothing'); ev(st, { t: 'strike', th: t, s }); log(st, `An Aether surge floods ${fname(st, s)}'s grid: +2 in every corner.`, { s, big: 1 }); return;
    }
    const s = t.s, z = t.z, za = st.zA[s][z], p = st.P[s];
    const inZ = blds(st, s).filter(b => bZone(b) === z);
    if ((t.kind === 'storm' || t.kind === 'quake') && za < 3) return fizz('the corner is too clean to find', s);
    if (!st.reckoned && aiZone(st, s) === 'doubted' && za < 6 && t.kind !== 'geyser') return fizz('the planet lets them be', s);
    if (t.kind === 'storm' && inZ.some(b => b.id === 'filtration')) return fizz('the Filtration Station holds the dust', s);
    if (t.kind === 'quake' && p.ward >= st.round) return fizz('the windbreak holds', s);
    if (t.kind === 'geyser' && inZ.some(b => (B[b.id].bio || b.id === 'incinerator'))) return fizz('the corner swallows it', s);
    if (t.kind === 'quake' && !inZ.some(b => !shielded(st, s, b))) return fizz('every building there is shielded by a vault', s);
    if (brace(s)) return;
    const hit = [];
    if (t.kind === 'storm') {
      if (inZ.some(b => b.id === 'filtration')) return fizz('the Filtration Station holds the dust', s);
      st.storm = { s, z, r: st.round + 1, soft: !!(st.law && st.law.fac === 'verdant') };
      for (const b of inZ) if (!st.storm.soft || b.id === 'solar') hit.push(b.iid);
    }
    if (t.kind === 'quake') {
      if (p.ward >= st.round) return fizz('the windbreak holds', s);
      const b = inZ.filter(b => !shielded(st, s, b)).sort((a, b) => b.w * b.h - a.w * a.h || B[b.id].tier - B[a.id].tier)[0];
      if (!b) return fizz('every building there is shielded by a vault', s);
      if (za >= 6) { for (const cid of b.crew) unassign(st, st.col[cid]); delete st.B[b.iid]; st.stats.wrecked++; hit.push(b.iid); log(st, `The quake wrecks ${p.name}'s ${B[b.id].name}.`, { s, big: 1 }); ev(st, { t: 'wreck', s, bid: b.id, x: b.x, y: b.y, w: b.w, h: b.h }); }
      else { b.dark = st.round + 1; hit.push(b.iid); }
      st.zA[s][z] = Math.floor(st.zA[s][z] / 2);
    }
    if (t.kind === 'geyser') {
      if (inZ.some(b => (B[b.id].bio || b.id === 'incinerator'))) return fizz('the corner swallows it', s);
      addAeth(st, s, z, 3, 'geyser');
    }
    st.stats.strikes++;
    doubt(st, 1, null, 'the planet struck, and the AI did nothing');
    if (st.cz.rep) st.crisis.rep = `a ${T.name.toLowerCase()} struck ${p.name}`;
    ev(st, { t: 'strike', th: t, hit, s });
    log(st, `A ${T.name.toLowerCase()} hits ${p.name}'s ${CG.ZNAME[z]} corner. ${T.text}`, { s, big: 1 });
  }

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
    if (CG.living(st).length <= 4) { st.collapsed = 1; log(st, 'The colony cannot go on. Too few are left alive.', { big: 1 }); finish(st); return null; }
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
    const ctl = {}, pay = {}, rank = {};
    for (const s of SEATS) pay[s] = {};
    for (const j of J) {
      const k = X.jobs[j].fac; ctl[j] = {};
      for (const s of SEATS) {
        const people = awake(st, s).filter(c => loy(c, s) === k).length;
        const runs = blds(st, s).filter(b => b.crew.some(i => st.col[i] && st.col[i].state === 'awake' && loy(st.col[i], s) === k)).length;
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
    out.push({ t: `Secret goal: ${G.name}, ${g.side === 'planet' ? 'the planet\'s side' : 'the AI\'s side'}: ${G[sd].text} (${g.n[sd]}; steps ${G[sd].steps.join(', ')})`, n: g.pts, goal: 1 });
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

  // ---------- actions ----------
  CG.applyInPlace = function (st, who, a) {
    st.lastRefused = null; st.ev = [];
    const refuse = why => { st.lastRefused = { why, a }; return st; };
    if (st.over) return refuse('the game is over');
    const s = st.step;
    if (!s) return refuse('nothing to do');
    if (who !== s.who) return refuse('not your turn');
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
        if (s.open) { setPicks(st, who, ids); dropLineup(st, who); ev(st, { t: 'picked', s: who, ids }); }
        else doWake(st, who, ids);
        break;
      }
      case 'law': if (t !== 'law' || s.opts.indexOf(a.id) < 0) return refuse('pick one of the three laws');
        st.law = { fac: st.ruling, id: a.id, by: who, round: st.round }; st.flags.lawDone = 1; st.stats.laws.push(a.id); judge(st, who, st.ruling, `you made a ${X.tracks[st.ruling].name} law`);
        if (a.id === 'oath') for (const o of SEATS) meter(st, o, 1, 'the loyalty oath');
        ev(st, { t: 'law', id: a.id, s: who }); log(st, `${fname(st, who)} passes a law: ${X.laws[st.ruling].find(l => l.id === a.id).name}.`, { big: 1, s: who }); break;
      case 'order': if (t !== 'order' || ['obey', 'change', 'defy', 'expose'].indexOf(a.choice) < 0) return refuse('obey, change, defy or expose');
        if (a.choice === 'expose' && st.fear && st.fear.id === 'quiet') return refuse('Quiet channel: nobody can expose an order this round'); doOrder(st, a); break;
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
      case 'pitboss': {
        if (t !== 'run' || !Array.isArray(a.mids)) return refuse('pick the missions to run');
        const ms = uniq(a.mids);
        if (ms.some(m => st.board.indexOf(m) < 0)) return refuse('only missions on the board');
        if (s.forced.some(m => ms.indexOf(m) < 0)) return refuse('those missions must run');
        if (!ms.length || ms.length > X.runMax) return refuse(`pick 1 to ${X.runMax} missions`);
        st.run = ms; log(st, `The Pit Boss runs: ${ms.map(m => mdef(m).name).join(', ')}.`); break;
      }
      case 'assign': {
        if (t !== 'assign' || !a.plan || typeof a.plan !== 'object') return refuse('send your people');
        why = validPlan(st, who, a.plan, s.forced); if (why) break;
        const plan = {}; for (const c of awake(st, who)) plan[c.id] = a.plan[c.id] && canWork(st, c) ? a.plan[c.id] : 'rest';
        for (const k of Object.keys(s.forced)) plan[k] = s.forced[k];
        st.plan[who] = plan; break;
      }
      case 'hit': {
        if (t !== 'hit' || s.opts.indexOf(a.to) < 0) return refuse(s.n > 1 ? 'pick two leaders to take it' : 'pick a leader to take it');
        doHit(st, who, a.to.split('.')); break;
      }
      case 'please': if (t !== 'please' || s.opts.indexOf(a.side) < 0) return refuse('please the planet or the AI'); doPlease(st, who, a.side); break;
      case 'side': if (t !== 'side' || s.opts.indexOf(a.side) < 0) return refuse('the AI\'s side or the planet\'s'); st.P[who].side = a.side; ev(st, { t: 'side', s: who }); break;
      case 'give': if (t !== 'give' || s.opts.indexOf(a.to) < 0) return refuse('give it to a leader who sent people, or keep it'); doGive(st, who, s, a.to); break;
      case 'hurt': if (t !== 'hurt' || s.pool.indexOf(a.cid) < 0) return refuse('pick who is hurt'); hurt(st, a.cid, s.mid); rel(st, st.col[a.cid].owner, who, -1, 'picked their colonist to be hurt'); break;
      case 'sabotage': {
        if (t !== 'sabotage') return refuse('pick a building to switch off');
        const b = st.B[a.iid]; if (!b || b.owner === who) return refuse('a rival\'s building');
        b.dark = Math.max(b.dark, st.round + 1); st.flags['sab' + who] = 1; ev(st, { t: 'dark', s: b.owner, iid: b.iid, why: 'sabotage', by: who });
        log(st, `Someone switches off ${fname(st, b.owner)}'s ${B[b.id].short} in the night.`, { s: b.owner }); break;
      }
      case 'find': if (t !== 'find' || ['keep', 'sell', 'share'].indexOf(a.choice) < 0) return refuse('keep, sell or share'); doFind(st, who, s, a.choice); break;
      case 'meet': if (t !== 'meet' || ['home', 'leave'].indexOf(a.choice) < 0) return refuse('bring them home or leave them'); doMeet(st, who, s, a.choice); break;
      case 'grant': if (t !== 'grant' || SEATS.indexOf(a.to) < 0) return refuse('give the land to a leader');
        st.P[a.to].plots += s.n; st.flags.granted = 1; rel(st, a.to, who, 1, 'granted them land'); ev(st, { t: 'land', s: a.to, n: s.n, by: who }); log(st, `The President grants ${fname(st, a.to)} ${s.n} plots of land.`, { s: a.to }); break;
      case 'perk': {
        if (t !== 'perk' || s.opts.indexOf(a.id) < 0) return refuse('pick one of the three blueprints');
        const p = st.P[who]; p.perks.push(a.id); p.perkDone[s.why] = 1; p.perkOpts = null;
        if (a.id === 'surveyor') p.plots += 4;
        if (a.id === 'skip') stash(st, who, 'bps', 1, 'the ' + X.perks.skip.name + ' blueprint');
        if (a.id === 'reader') for (const c of awake(st, who)) c.lk = true;
        ev(st, { t: 'perk', s: who, id: a.id }); log(st, `${p.name} takes a blueprint: ${X.perks[a.id].name}.`, { s: who }); break;
      }
      case 'build': {
        const p = st.P[who];
        if (t === 'build') why = doBuild(st, who, a);
        else if (t === 'open') why = doOpen(st, who, a.cell);
        else if (t === 'withdraw') { if (st.flags['req' + who]) why = 'you asked already this round'; else if (st.pot.metal <= 0) why = 'the pot has no metal'; else if (st.fear && st.fear.id === 'hoarding') why = 'Hoarding: no withdrawals this round'; else { st.todo.unshift('approve:' + who + ',' + (lawIs(st, 'freetrade') ? 3 : 2) + ',' + (st.nTok = (st.nTok || 0) + 1)); } }
        else if (t === 'trade') { if (p.stash.goods <= 0) why = 'no trade goods'; else if (['o2', 'food', 'energy', 'metal'].indexOf(a.res) < 0) why = 'trade for oxygen, food, energy or metal'; else { const n = lawIs(st, 'amnesty') ? 2 : 1; if (a.res === 'metal') { const tk = Math.min(n, st.pot.metal); if (!tk) { why = 'the pot has no metal'; break; } st.pot.metal -= tk; stash(st, who, 'metal', tk, 'traded goods for metal from the pot'); } else stash(st, who, a.res, n, 'traded goods'); stash(st, who, 'goods', -1, 'traded for ' + X.res[a.res].name.toLowerCase()); ev(st, { t: 'trade', s: who, res: a.res }); } }
        else if (t === 'feed') { if (p.stash.metal <= 0) why = 'no metal to give'; else { stash(st, who, 'metal', -1, 'delivered to the AI'); p.g.fed++; st.coreFed = (st.coreFed || 0) + 1; ev(st, { t: 'fed', s: who }); if (p.g.fed % 2 === 0) doubt(st, -1, who, `${p.name} delivered metal to the AI`); } }
        else if (t === 'scrub') { const z = dirtiest(st, who); if (p.stash.metal <= 0) why = 'no metal to spend'; else if (!st.zA[who][z]) why = 'no Aether on your grid'; else { stash(st, who, 'metal', -1, 'spent cleaning Aether'); st.zA[who][z]--; p.g.scrub++; cleaned(st, who, 1); ev(st, { t: 'clear', s: who, z, n: 1 }); } }
        else if (t === 'scrap') { const b = st.B[a.iid]; if (!b || b.owner !== who) why = 'not your building'; else scrapB(st, who, b); }
        else if (t === 'replace') why = doReplace(st, who, a);
        else if (t === 'done') { if (p.plots > 0 && openable(st, who).length) why = 'open your new land first'; else p.doneR = st.round; }
        else why = 'build, open land, ask for metal, trade, feed the AI, scrub Aether, scrap, replace, or done';
        break;
      }
      case 'approve': if (t !== 'approve') return refuse('approve or refuse'); grantMetal(st, s.for, s.n, !!a.ok); rel(st, s.for, who, a.ok ? 1 : -1, a.ok ? 'let them draw metal' : 'refused them metal'); break;
      case 'foodcut': case 'energycut': {
        if (t !== 'cut') return refuse('cut someone, or nobody');
        st.flags[s.k] = 1;
        if (a.target) {
          if (SEATS.indexOf(a.target) < 0 || a.target === who) return refuse('cut a rival');
          const tp = st.P[a.target];
          if (s.k === 'foodcut') { if (tp.stash.food > 0 && !lawIs(st, 'sealed')) stash(st, a.target, 'food', -1, `the Food Czar (${fname(st, who)}) cut your rations`); else tp.use.food++; log(st, `The Food Czar cuts ${tp.name}'s rations.`, { s: a.target }); }
          else { const b = blds(st, a.target).filter(b => !isDark(st, b)).sort((x, y) => y.built - x.built)[0]; if (b) { b.half = st.round + 1; } log(st, `The Energy Czar cuts ${tp.name}'s power: their newest building runs short next round.`, { s: a.target }); }
          ev(st, { t: 'cut', s: a.target, by: who, k: s.k }); rel(st, a.target, who, -1, s.k === 'foodcut' ? 'cut their rations' : 'cut their power');
          hurtSide(st, who, a.target, `${fname(st, who)} cut their ${s.k === 'foodcut' ? 'food' : 'power'}`);
        }
        break;
      }
      case 'punish': if (t !== 'punish' || ['low', 'high'].indexOf(a.pick) < 0) return refuse('lowest producer or highest consumer'); punish(st, s.res, s[a.pick]); if (s[a.pick] !== who) hurtSide(st, who, s[a.pick], `${fname(st, who)} blamed them for the shortage`); rel(st, s[a.pick], who, -1, 'blamed them for the shortage'); break;
      case 'aim': if (t !== 'aim' || s.opts.indexOf(a.s) < 0) return refuse('aim at one of the two'); spawnThreat(st, s.kind, a.s); rel(st, a.s, who, -1, 'aimed the planet at them'); break;
      case 'rep': if (t !== 'rep') return refuse('hold one back or let them land');
        st.flags.repDone = 1;
        if (a.id) { const th = st.threats.find(x => x.id === a.id); if (!th || s.opts.indexOf(a.id) < 0) return refuse('hold back a threat landing now'); th.land++; th.held = 1; ev(st, { t: 'held', th }); log(st, `The Planet Rep holds the ${X.threats[th.kind].name.toLowerCase()} back a round.`); }
        break;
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
  const ONE = { draft: 1, hit: 1, give: 1, order: 1, recommend: 1, pitboss: 1, assign: 1, hurt: 1, sabotage: 1, find: 1, meet: 1, grant: 1, perk: 1, approve: 1, foodcut: 1, energycut: 1, punish: 1, rep: 1 };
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
    let election = null;
    if (elect) {
      const b = ballot(st, proj.viewer); f.cz.president = b.pres;
      for (const a of Object.keys(f.rel)) for (const b of Object.keys(f.rel[a])) f.rel[a][b] = Math.trunc(f.rel[a][b] / 2);
      election = b;
    }
    if (!f.cz.president) f.cz.president = st.prio[0];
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
  function oddsFor(st, s, plan, mid) {
    const plans = Object.assign({}, st.plan); plans[s] = plan;
    const mods = {}; for (const x of SEATS) mods[x] = modsFor(st, x, plans[x] || {});
    const t = Object.assign({}, st, { mods, holeVein: Object.keys(X.veins)[(st.round + st.seed) % 3] });
    const crews = {};
    for (const x of SEATS) for (const cid of Object.keys(plans[x] || {})) { const j = plans[x][cid]; if (/^m:/.test(j) && st.col[cid] && canWork(st, st.col[cid])) (crews[j.slice(2)] = crews[j.slice(2)] || []).push(cid); }
    const m = mdef(mid), cr = (crews[mid] || []).slice();
    if (cr.length > m.max) { const pb = st.cz.pitboss; cr.sort((a, b) => ((st.col[b].owner === pb) - (st.col[a].owner === pb)) || (fit(st, st.col[b], m) - fit(st, st.col[a], m)) || (a < b ? -1 : 1)); cr.splice(m.max); }
    if (!cr.length) return null;
    const md = mood(st, cr, s, m); let bonus = md.n;
    for (const cid of cr) { const c = st.col[cid], cc = c.tk ? c : Object.assign({}, c, { trait: 'none' }); bonus += rollBonus(t, cc, m, c.owner); }
    // extra dice: each leader's first mission (in running order) with their people on it
    let extra = 0; const seats = uniq(cr.map(cid => st.col[cid].owner));
    for (const x of seats) if (mods[x].act > 0) { const first = st.run.find(r => (crews[r] || []).some(cid => st.col[cid].owner === x)); if (first === mid) extra++; }
    const need = m.tg + aiHard(st, mid) - bonus, d = dist(cr.length + extra);
    let p = 0; for (let v = 0; v < d.length; v++) if (v >= need) p += d[v];
    return { p: Math.round(p * 100) / 100, need: m.tg + aiHard(st, mid), bonus, n: cr.length, mood: md };
  }
  CG.oddsFor = oddsFor;
  const KIND_ACTS = {
    hit: sp => sp.opts.map(x => ({ key: x, a: { type: 'hit', to: x } })),
    please: sp => sp.opts.map(x => ({ key: x, a: { type: 'please', side: x } })),
    give: sp => sp.opts.map(x => ({ key: x, a: { type: 'give', to: x } })),
    punish: sp => ['low', 'high'].map(k => ({ key: k, a: { type: 'punish', pick: k } })),
    law: sp => sp.opts.map(id => ({ key: id, a: { type: 'law', id } })),
    order: () => ['obey', 'change', 'defy', 'expose'].map(c => ({ key: c, a: { type: 'order', choice: c } })),
    find: () => ['keep', 'sell', 'share'].map(c => ({ key: c, a: { type: 'find', choice: c } })),
    meet: () => ['home', 'leave'].map(c => ({ key: c, a: { type: 'meet', choice: c } })),
    hurt: sp => sp.pool.map(cid => ({ key: cid, a: { type: 'hurt', cid } })),
    grant: () => SEATS.map(x => ({ key: x, a: { type: 'grant', to: x } })),
    approve: () => [{ key: 'yes', a: { type: 'approve', ok: true } }, { key: 'no', a: { type: 'approve', ok: false } }],
    foodcut: sp => [{ key: 'none', a: { type: 'cut', target: null } }].concat(SEATS.filter(x => x !== sp.who).map(x => ({ key: x, a: { type: 'cut', target: x } }))),
    aim: sp => sp.opts.map(x => ({ key: x, a: { type: 'aim', s: x } })),
    rep: sp => [{ key: 'none', a: { type: 'rep', id: null } }].concat(sp.opts.map(id => ({ key: id, a: { type: 'rep', id } }))),
    sabotage: st => [],
    perk: sp => sp.opts.map(id => ({ key: id, a: { type: 'perk', id } }))
  };
  KIND_ACTS.energycut = KIND_ACTS.foodcut;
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
        if (sp.k === 'rep') ch.push({ t: 'info', n: x.key === 'none' ? 0 : 1, held: x.key !== 'none' ? x.key : null });
        if ((sp.k === 'foodcut' || sp.k === 'energycut') && x.key === 'none') ch.push({ t: 'info', n: 0 });
        if (sp.k === 'aim') ch.push({ t: 'threat', s: x.key, kind: sp.kind });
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
        const c = { id: h.id, loc, job: X.locs[loc].job }, mid = locMission(st, c.loc), m = mdef(mid), ch = [], cd = cardDef(c.id) || { fx: {} }, aw0 = awarderOf(st, mid);
        // the card's own extra (pooled with every card played here) and its push, first: they are what this card adds
        ch.push({ t: 'fx', text: cd.text, before: Object.keys(cd.fx).every(k => X.cardBefore.indexOf(k) >= 0) ? 1 : 0, cz: aw0 ? X.czars[aw0.cz].name : null });
        ch.push({ t: 'push', k: cd.push || null });
        for (const k of Object.keys(m.rew)) if (m.rew[k] > 0) ch.push({ t: 'res', s, k, n: 1, ok: 1, per: X.haul.per });
        ch.push({ t: 'tr', s, k: X.jobs[m.job].fac, n: 1, ok: 1, per: X.standing.sentMax });
        if (m.land) ch.push({ t: 'land', s, n: m.land });
        if (m.clear) ch.push({ t: 'clean', s, n: m.clear });
        if (m.find) ch.push({ t: 'find' });
        for (const k of Object.keys(m.rew)) if (m.rew[k] > 1 && k !== 'goods' && k !== 'rare') ch.push({ t: 'res', s, k, n: m.rew[k] - 1, ok: 1, pot: 1 });
        if (st.recAI === mid && !st.reckoned) ch.push({ t: 'ai', n: aiHard(st, mid) });
        { const dg = cd.fx.safe ? 0 : m.dg + (cd.fx.danger || 0); if (dg > 0) ch.push({ t: 'risk', n: dg }); } // the danger with this card's own effect counted
        const aw = awarderOf(st, mid); if (aw) ch.push({ t: 'awarder', s: aw.s, cz: aw.cz });
        ch.push({ t: 'tower', k: c.job, n: 1 });
        put(loc === h.loc ? c.id : c.id + '@' + loc, { type: 'draft', card: c.id, loc }, ch); // a mixed card's other end: id@place
      }
      return out;
    }
    if (sp.k === 'assign') {
      const plan = o.plan || st.plan[s] || {};
      for (const mid of st.run) {
        const m = mdef(mid), ch = [], mine = Object.keys(plan).some(cid => plan[cid] === 'm:' + mid);
        if (!canJoin(st, s, mid)) { put('m:' + mid, null, [{ t: 'info', n: 0, locked: 1 }]); continue; }
        let pl = plan;
        if (!mine) { const free = awake(st, s).filter(c => canWork(st, c) && !(plan[c.id] && /^m:/.test(plan[c.id]))).sort((a, b) => fit(st, b, m) - fit(st, a, m)); if (free[0]) { pl = Object.assign({}, plan); pl[free[0].id] = 'm:' + mid; } }
        const od = oddsFor(st, s, pl, mid);
        if (od) ch.push({ t: 'odds', p: od.p, need: od.need, mine: mine ? 1 : 0 });
        if (od && mine && (od.mood.n || od.mood.crew)) ch.push({ t: 'mood', n: od.mood.n, crew: od.mood.crew, zeal: od.mood.zeal, fac: od.mood.fac, clash: od.mood.clash, d: od.mood.d, far: od.mood.far });
        const cost = missionCost(st, s, mid); for (const k of Object.keys(cost)) if (cost[k]) ch.push({ t: 'res', s, k, n: -cost[k], pot: k !== 'metal' ? 1 : 0 });
        // your crew's share first: 1 of each thing for every X.haul.per of yours who go; standing 1 a head, up to tr
        const crewN = Math.max(1, Object.values(pl).filter(t => t === 'm:' + mid).length);
        for (const k of Object.keys(m.rew)) if (m.rew[k] > 0) ch.push({ t: 'res', s, k, n: Math.ceil(crewN / X.haul.per), ok: 1, per: X.haul.per });
        const fk = m.job ? X.jobs[m.job].fac : TR.indexOf(m.fac) >= 0 ? m.fac : null;
        if (fk) ch.push({ t: 'tr', s, k: fk, n: Math.min(crewN, X.standing.sentMax), ok: 1 });
        if (st.recAI === mid && !st.reckoned) { ch.push({ t: 'meter', s, n: 1 }); ch.push({ t: 'doubt', n: -1 }); }
        if (m.aeth) ch.push({ t: 'aeth', s, n: m.aeth });
        if (m.dg) ch.push({ t: 'risk', n: m.dg });
        const aw = awarderOf(st, mid); if (aw) ch.push({ t: 'awarder', s: aw.s, cz: aw.cz });
        put('m:' + mid, null, ch);
      }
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
        const ch = [{ t: 'spec', k: c.spec }, { t: 'skill', n: c.skill }]; if (c.lk) ch.push({ t: 'loy', k: c.loyal, sure: 1 });
        if (!sp.open) for (const k of Object.keys(w)) if (w[k]) ch.push({ t: 'res', s, k, n: -w[k], pot: 1 });
        put(id, null, ch);
      }
      return out;
    }
    if (sp.k === 'recommend' || sp.k === 'pitboss') {
      for (const mid of sp.k === 'recommend' ? sp.opts : st.board) {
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
  // what the threats board shows a player (a Doubted player gets no warning about threats aimed at them)
  CG.threatsFor = function (st, viewer) {
    return st.threats.filter(t => !t.gone).map(t => {
      const heard = viewer && st.P[viewer] && st.P[viewer].listen >= st.round; // Listen to the Planet: the truth
      const lie = heard ? 0 : t.lie || 0, blind = !heard && viewer && t.s === viewer && !st.reckoned && aiZone(st, viewer) === 'doubted';
      return Object.assign({}, t, { eta: t.land - st.round + lie, blind });
    }).sort((a, b) => a.eta - b.eta);
  };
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
