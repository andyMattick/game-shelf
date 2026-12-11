/* Lanternmoor Stage 3 (Dec 11, 2026): roads, ferries and flying. Andy and Justin's idea (c): "Highway loop around each
   city with on-ramps in every district. Islands, ship traffic, and travel between the cities by highway, train, ferry
   or plane." In theme:
   - the King's Road: a ring road round every realm (the grid road 20 tiles in from the walls), with a stone gate in
     each of the six districts. Mounts go a third faster on it. Paved edges and milestones in the world, a gold ring on
     the minimap and on the kingdom map
   - the island ferry: shuttles between the harbour pier and the realm's island; walk on board (free) and ride across.
     Sea barges sail along the coast (they can be borrowed like any boat)
   - travel between realms (data.js TRAVEL): the King's Road (your own mount, free, slowest, a road event), the mail
     coach (stops in every realm on the way), the coastal ferry (harbour realms), a griffin flight (fastest, dearest).
     Start from a road gate, the Coaching Inn or the ferry pier, or from the kingdom map ("Travel here" plans the trip
     and the arrow leads you to where it leaves). Locked realms stay locked. Notoriety is left at the border. An arrival
     card says where you are and what is next */
(() => {
const G = window.G, D = G.D, NAP = window.NAP, TC = G.TC, { TS, N, W, VT } = TC, hyp = Math.hypot, ui = G.ui, R = Math.random;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Math.round(n || 0).toLocaleString();
const M5 = d => Math.round(d / TS * 5);
const GOLD = '#f0c040', SEA = '#5ab0d8', ROADC = '#e8c870';
const zname = z => { const L = G.city && G.city.districts; return L && L[z] ? L[z].n : 'town'; };

/* ---------- the King's Road ring ---------- */
const A = 20, B = 160, RX0 = (A + 1) * TS, RX1 = (B + 1) * TS;
const ring = G.kingsRoad = { x0: RX0, y0: RX0, x1: RX1, y1: RX1, a: A, b: B };
const onRing = (x, y) => { const tx = Math.floor(x / TS), ty = Math.floor(y / TS); const band = v => v === A || v === A + 1 || v === B || v === B + 1, inR = v => v >= A && v <= B + 1; return band(ty) && inR(tx) || band(tx) && inR(ty); };
G.onKingsRoad = onRing;
let GATES = [];
const makeGates = () => { GATES = [0, 1, 2, 3, 4, 5].map(z => { const k = [40, 90, 140][z % 3], y = z < 3 ? RX0 : RX1; return { z, x: (k + 6) * TS, y, name: zname(z) }; }); }; /* mid-block, between crossroads */
G.gates = () => GATES;
G.nearestGate = p => { p = p || G.P[0]; let b = null, bd = 1e9; for (const g of GATES) { const d = hyp(g.x - p.x, g.y - p.y); if (d < bd) { bd = d; b = g; } } return b; };
/* faster on the King's Road */
const _ride = G.ride; if (_ride) G.ride = (v, I, dt, top, acc) => { const on = onRing(v.x, v.y) && !VT[v.t].water && !VT[v.t].air; v.onKR = on; return _ride(v, I, dt, on ? top * 1.35 : top, on ? acc * 1.25 : acc); };
const _gait = G.gaitOf; G.gaitOf = v => { const g = _gait(v); return v.onKR && Math.abs(v.spd) > 20 ? g + ' · King\'s Road' : g; };
let toldKR = 0;
/* ---------- the island ferry and the sea barges ---------- */
let FERRY = null, STOPS = null;
const water = (x, y) => { for (let r = 0; r <= 160; r += 16) for (let k = 0; k < (r ? 12 : 1); k++) { const a = k / 12 * Math.PI * 2, qx = x + Math.cos(a) * r, qy = y + Math.sin(a) * r; if (!G.solid(qx, qy, 'boat') && !G.solid(qx + 30, qy, 'boat') && !G.solid(qx - 30, qy, 'boat')) return { x: qx, y: qy }; } return { x, y }; };
const clearLine = (a, b) => { for (let i = 1; i < 20; i++) { const x = a.x + (b.x - a.x) * i / 20, y = a.y + (b.y - a.y) * i / 20; if (G.solid(x, y, 'boat')) return false; } return true; };
const setupBoats = () => {
  FERRY = null; STOPS = null; const CO = G.coast; if (!CO || !CO.isle || !CO.pierEnd) return;
  const I = CO.isle, a = water(CO.pierEnd.x, W + 228), b = water(I.dock.x0 - 40, W + 300);
  let path = [a, b]; if (!clearLine(a, b)) { const m = water((a.x + b.x) / 2, W + 230); path = [a, m, b]; }
  STOPS = { a, b, path, land: { a: G.free(CO.pierEnd.x, W + 140, 'foot'), b: G.free((I.dock.x0 + I.dock.x1) / 2, I.dock.y1 - 14, 'foot') }, isle: I.name };
  FERRY = G.mkVeh('ferry', a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x), { ai: 'ferry', keep: 1, col: '#a8323a' }); FERRY.fs = { st: 'dock', at: 0, t: 10, i: 0 };
  const y = W + 650; for (const [i, x] of [[0, W * .2], [1, W * .7]]) { const p = water(x, y); const v = G.mkVeh('barge', p.x, p.y, i ? Math.PI : 0, { ai: 'barge', keep: 1 }); v.bx = [water(W * .06, y).x, water(W * .94, y).x]; v.bdir = i ? -1 : 1; v.by = p.y; }
};
G.isleFerry = () => FERRY; G.ferryStops = () => STOPS;
const moveTo = (v, t, sp, dt) => { const d = hyp(t.x - v.x, t.y - v.y), a = Math.atan2(t.y - v.y, t.x - v.x); v.ang += G.angD(v.ang, a) * Math.min(1, dt * 2); const s = Math.min(d, sp * dt); v.x += Math.cos(a) * s; v.y += Math.sin(a) * s; v.vx = Math.cos(a) * sp; v.vy = Math.sin(a) * sp; v.spd = sp; return d < 6; };
const stepBoats = dt => {
  const p = G.P[0];
  if (FERRY && FERRY.ai === 'ferry') { const f = FERRY, s = f.fs, P = STOPS.path;
    if (s.st === 'dock') { f.spd = 0; f.vx = f.vy = 0; s.t -= dt; if (s.t <= 0) { s.st = 'sail'; s.dir = s.at ? -1 : 1; s.i = s.at ? P.length - 2 : 1; } }
    else { const tgt = P[s.i]; if (moveTo(f, tgt, 150, dt)) { s.i += s.dir; if (s.i < 0 || s.i >= P.length) { s.st = 'dock'; s.at = s.at ? 0 : 1; s.t = 10; arrive(); } } } }
  if (FERRY && (!G.vehs.includes(FERRY) || FERRY.ai !== 'ferry' && !G.P.some(q => q.veh === FERRY) && p && hyp(FERRY.x - p.x, FERRY.y - p.y) > 700)) { const old = FERRY; if (G.vehs.includes(old)) old.keep = 0; FERRY = G.mkVeh('ferry', STOPS.a.x, STOPS.a.y, 0, { ai: 'ferry', keep: 1, col: '#a8323a' }); FERRY.fs = { st: 'dock', at: 0, t: 10, i: 0 }; }
  for (const v of G.vehs) { if (v.ai !== 'barge') continue; const tx = v.bx[v.bdir > 0 ? 1 : 0]; if (moveTo(v, { x: tx, y: v.by }, 70, dt)) v.bdir *= -1; }
  /* riding the ferry: you stand on deck */
  if (p && p.ride && p.ride === FERRY) { p.x = FERRY.x; p.y = FERRY.y; }
};
const board = p => { const f = FERRY; if (!f || f.fs.st !== 'dock') { G.msg('The ferry is out on the water. Wait for it to dock', '#aaa', 2); return; } p.ride = f; p.veh = null; p.x = f.x; p.y = f.y; G.sfx.door(); G.msg('⛴️ All aboard for ' + (f.fs.at ? 'the harbour' : STOPS.isle) + '. It leaves in ' + Math.ceil(f.fs.t) + ' s', SEA, 3); };
const leave = (p, where) => { p.ride = null; const L = where || (FERRY.fs.at ? STOPS.land.b : STOPS.land.a); const f = G.free(L.x, L.y, 'foot'); p.x = f.x; p.y = f.y; p.cam.x = p.x; p.cam.y = p.y; p.inv = 1; G.sfx.door(); };
function arrive() { const p = G.P[0]; if (p && p.ride === FERRY) { leave(p); G.msg(FERRY.fs.at ? '🏝 Welcome to ' + STOPS.isle + '. The ferry goes back in 10 s' : '⚓ Back at the harbour', SEA, 3); } }
G.boardFerry = () => board(G.P[0]);
const nearFerry = p => FERRY && FERRY.ai === 'ferry' && FERRY.fs.st === 'dock' && !p.veh && !p.ride && hyp(FERRY.x - p.x, FERRY.y - p.y) < 90;
const _sp = G.stepPlayer; G.stepPlayer = (p, dt) => { if (p.ride && p.ride === FERRY) { const I = G.inp(p.id); p.inv = Math.max(0, p.inv - dt); if (I.use) { if (FERRY.fs.st === 'dock') leave(p); else G.msg('Wait until the ferry docks', '#aaa', 1.5); } return; } _sp(p, dt); };
const _en = G.enterVeh; G.enterVeh = (p, v) => { if (v && v === FERRY && v.ai === 'ferry') { board(p); return; } return _en(p, v); };

/* ---------- travel between realms ---------- */
const T = D.TRAVEL;
const path = (a, b) => { const R0 = (G.KINGDOM && G.KINGDOM.routes) || []; const prev = { [a]: -1 }, q = [a]; while (q.length) { const x = q.shift(); if (x === b) break; for (const [u, v] of R0) for (const [s, t] of [[u, v], [v, u]]) if (s === x && prev[t] == null) { prev[t] = x; q.push(t); } } if (prev[b] == null) return [a, b]; const L = [b]; while (L[0] !== a) L.unshift(prev[L[0]]); return L; };
G.travelPath = path;
const costOf = (mode, from, to) => { const t = T[mode], legs = path(from, to).length - 1; return t.cost + t.perLeg * legs; };
const hoursOf = (mode, from, to) => { const t = T[mode], legs = path(from, to).length - 1; return mode === 'griffin' || mode === 'ferry' ? t.hours : t.hours * legs; };
const hrs = n => n + (n === 1 ? ' hour' : ' hours');
G.travelCost = costOf;
/* where a way of travelling leaves from, in this realm (null: not from here) */
const departure = (mode, p) => { p = p || G.P[0];
  if (mode === 'road') { const g = G.nearestGate(p); return g && { x: g.x, y: g.y, label: 'King\'s Road gate · ' + g.name }; }
  if (mode === 'ferry') return G.ferry && D.CITIES[G.S.city].ferry ? { x: G.ferry.x, y: G.ferry.y, label: 'the ferry pier' } : null;
  const pl = G.placeOf && G.placeOf('depot'); return pl && { x: pl.out.x, y: pl.out.y - 14, label: 'the Coaching Inn' }; };
G.departure = departure;
/* can I go there this way? '' = yes, else why not */
const why = (mode, ci) => { const S = G.S, C = D.CITIES[ci];
  if (ci === S.city) return 'You are here';
  if (!S.unlocked.includes(ci)) { const cur = S.unlocked.filter(i => !S.cleared.includes(i)).map(i => D.CITIES[i].target - S.pts[i]).filter(n => n > 0); return 'Locked: free a realm first' + (cur.length ? ' (' + fmt(Math.min(...cur)) + ' gold to go)' : ''); }
  if (mode === 'ferry' && !(D.CITIES[S.city].ferry && C.ferry)) return 'No ferry: ' + (D.CITIES[S.city].ferry ? C.n : D.CITIES[S.city].n) + ' has no harbour';
  if (S.pts[S.city] < costOf(mode, S.city, ci)) return 'Not enough gold (' + fmt(costOf(mode, S.city, ci)) + ')';
  return ''; };
G.travelWhy = why;
const MODES = ['road', 'coach', 'ferry', 'griffin'];
const routeTxt = (mode, ci) => { const P = path(G.S.city, ci), stops = P.slice(1, -1).map(i => D.CITIES[i].n);
  return (mode === 'coach' && stops.length ? 'Stops: ' + stops.join(', ') + ' · ' : mode === 'road' && stops.length ? 'Through ' + stops.join(', ') + ' · ' : '') + 'about ' + hrs(hoursOf(mode, G.S.city, ci)); };
/* the trip card, from the map: one destination, four ways */
G.travelTo = ci => { const S = G.S, C = D.CITIES[ci], p = G.P[0]; if (G.kingdomMap && G.kingdomMap.isOpen()) G.kingdomMap.close();
  const rows = MODES.map(m => { const t = T[m], w = why(m, ci), dep = departure(m, p), dd = dep ? hyp(dep.x - p.x, dep.y - p.y) : 0, here = dep && dd < 260;
    return `<div class="ql-it tv${w ? ' off' : ''}"><span class="ql-ic">${t.ic}</span><span class="ql-tx"><b>${esc(t.n)} · ${costOf(m, S.city, ci) ? fmt(costOf(m, S.city, ci)) + ' gold' : 'free'}</b><small>${esc(w || routeTxt(m, ci))}</small>${!w && dep ? `<small>Leaves from ${esc(dep.label)}${here ? ' (here)' : ' · ' + M5(dd) + ' m'}</small>` : ''}</span>${w ? '' : `<button class="b p ql-go" data-go="${m}">${here ? 'Go' : 'Show me'}</button>`}</div>`; }).join('');
  ui.dismissable = 1; ui.open(`<h2>✈ Travel to ${esc(C.n)}</h2><p class="sub">${esc(C.tag)}. Your notoriety stays behind at the border.</p>${rows}<div class="row"><button class="b" id="tvX">Close</button></div>`);
  document.querySelectorAll('#mcard [data-go]').forEach(b => b.onclick = e => { e.stopPropagation(); G.audio(); const m = b.dataset.go, dep = departure(m, p); if (dep && hyp(dep.x - p.x, dep.y - p.y) < 260) { ui.close(); G.trip(ci, m); return; }
    G.tripPlan = { ci, mode: m }; G.pin = { x: dep.x, y: dep.y, label: T[m].ic + ' ' + T[m].n + ' to ' + C.n, col: GOLD }; G.gps = null; ui.close(); G.msg('➜ ' + T[m].n + ' to ' + C.n + ' leaves from ' + dep.label + '. Follow the arrow', GOLD, 3.5); });
  $('tvX').onclick = e => { e.stopPropagation(); ui.close(); }; };
/* the departure card, at a gate, the inn or the pier: one way, every realm */
G.travelFrom = (mode, pick) => { const S = G.S, t = T[mode];
  const rows = D.CITIES.map((C, ci) => { if (ci === S.city) return ''; const w = why(mode, ci);
    return `<div class="ql-it tv${w ? ' off' : ''}${pick === ci ? ' pick' : ''}"><span class="ql-ic">${S.cleared.includes(ci) ? '✓' : S.unlocked.includes(ci) ? '🏰' : '🔒'}</span><span class="ql-tx"><b>${esc(C.n)}${w ? '' : ' · ' + (costOf(mode, S.city, ci) ? fmt(costOf(mode, S.city, ci)) + ' gold' : 'free')}</b><small>${esc(w || routeTxt(mode, ci))}</small></span>${w ? '' : `<button class="b p ql-go" data-to="${ci}">Go</button>`}</div>`; }).join('');
  ui.dismissable = 1; ui.open(`<h2>${t.ic} ${esc(t.n)}</h2><p class="sub">${esc(t.d)}${mode === 'road' ? ' You keep the mount you ride in on.' : ''} Your notoriety stays behind at the border.</p>${rows}<div class="row"><button class="b" id="tvX">Not now</button></div>`);
  document.querySelectorAll('#mcard [data-to]').forEach(b => b.onclick = e => { e.stopPropagation(); G.audio(); ui.close(); G.trip(+b.dataset.to, mode); });
  $('tvX').onclick = e => { e.stopPropagation(); ui.close(); }; };
/* the old travel menus (Coaching Inn, ferry pier, the King's Road marker) open the new cards */
const MAPM = { train: 'coach', plane: 'griffin', ferry: 'ferry', highway: 'road' };
const _tm = G.travelMenu; G.travelMenu = (how, p) => { if (!MAPM[how] || G.two) return _tm(how, p); const pl = G.tripPlan; G.travelFrom(MAPM[how], pl && pl.mode === MAPM[how] ? pl.ci : null); };
/* go */
G.trip = (ci, mode) => { const S = G.S, from = S.city, p = G.P[0], t = T[mode], w = why(mode, ci); if (w) { G.msg(w, '#e0533d', 2.5); return false; }
  const cost = costOf(mode, from, ci), hrs = hoursOf(mode, from, ci); S.pts[from] -= cost; S.tod = ((S.tod || 8) + hrs) % 24; G.tripPlan = null; G.pin = null;
  const keep = mode === 'road' && p.veh && !VT[p.veh.t].water && !VT[p.veh.t].air ? { t: p.veh.t, col: p.veh.col, up: p.veh.up || {}, gear: p.veh.gear } : null;
  const heat = Math.ceil(G.heat || 0); if (G.set.autosave) G.save(true);
  const legs = mode === 'coach' ? path(from, ci) : [from, ci];
  const hop = i => { if (i >= legs.length - 1) { done(); return; } ui.travelAnim(legs[i], legs[i + 1], t.anim, () => { if (i + 1 < legs.length - 1) G.msg('🐎 Stop: ' + D.CITIES[legs[i + 1]].n, GOLD, 1.5); hop(i + 1); }); };
  const done = () => { G.enterCity(ci, t.anim, keep); if (mode === 'road') { const g = GATES[0] || null, q = G.P[0]; if (g && q) { const o = q.veh || q, f = G.free(g.x + TS * 2, g.y, q.veh ? 'car' : 'foot'); o.x = f.x; o.y = f.y; if (q.veh) { q.x = f.x; q.y = f.y; } q.cam.x = f.x; q.cam.y = f.y; } }
    (S.visited = S.visited || {})[ci] = 1; if (G.set.autosave) G.save(true); arrival(ci, mode, hrs, cost, heat, keep); };
  hop(0); return true; };
const hrsTxt = n => n + (n === 1 ? ' hour' : ' hours');
const arrival = (ci, mode, hrs, cost, heat, keep) => { const S = G.S, C = D.CITIES[ci], t = T[mode], ch = NAP.main(S).chapters[ci], n = G.nextGoal ? G.nextGoal(G.P[0]) : null;
  G.bq = []; G.bigT = null;
  ui.dismissable = 1; ui.open(`<div style="border-left:6px solid ${GOLD};padding-left:14px"><div class="sub" style="color:${GOLD};font-weight:800">${t.ic} ARRIVED BY ${esc(t.n.toUpperCase())}</div><h2>${esc(C.n)}</h2><p class="sub">${esc(C.tag)}</p></div>
    <div class="bfacts"><div><small>ON THE WAY</small>${hrsTxt(hrs)}${cost ? ' · ' + fmt(cost) + ' gold' : ''}${keep ? ' · with your ' + esc(VT[keep.t].n) : ''}</div><div><small>NOTORIETY</small>${heat ? '🛡'.repeat(heat) + ' left at the border' : 'Nobody is after you'}</div>
    <div><small>MAIN QUEST HERE</small>★ ${ch.n} of 5${ch.complete ? ' ✓' : ''}</div><div><small>GOLD HERE</small>${S.cleared.includes(ci) ? '✓ Freed' : fmt(S.pts[ci]) + ' / ' + fmt(C.target)}</div></div>
    ${n ? `<div class="actv" style="border-color:${n.col}"><div class="lbl" style="color:${n.col}">NEXT</div><p style="margin:4px 0">${esc(G.keysToTouch(n.txt))}</p></div>` : ''}<div class="row"><button class="b p" id="arOk">Continue ▶</button></div>`, () => { if (mode === 'road') setTimeout(roadEvent, 400); });
  $('arOk').onclick = e => { e.stopPropagation(); ui.close(); }; };
G.lastArrival = arrival;
/* ---------- something happens on the King's Road ---------- */
let BANDITS = null;
const roadEvent = (kind) => { if (!G.S || G.mode !== 'play' || G.mission || ui.isOpen()) return; kind = kind || ['bandits', 'traveller', 'merchant'][(R() * 3) | 0]; const p = G.P[0], S = G.S;
  if (kind === 'bandits') { const g = G.gangsHere()[0], L = []; for (let i = 0; i < 3; i++) { const a = R() * 7, d = 230 + R() * 80; L.push(G.mkActor('ambush', p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, { gang: g, aggro: 1, wpn: i % 2 ? 'smg' : 'pistol' })); } BANDITS = L; G.big('ROAD BANDITS!', 'Three ' + D.GANGS[g].n + ' jump out at the gate. Beat them for their loot.', '#e0533d', 3.2); return kind; }
  ui.dismissable = 0;
  if (kind === 'traveller') { ui.open(`<h2>🧳 A stranded traveller</h2><p>"My cart lost a wheel at the gate. Could you take me into town? I'll pay what I can."</p><div class="row"><button class="b p" id="evY">Give them a lift · +400 gold</button><button class="b" id="evN">Ride on</button></div>`);
    $('evY').onclick = e => { e.stopPropagation(); ui.close(); G.award(400, null, 'A grateful traveller'); G.respect && G.respect('folk', 4); G.msg('🧺 The townsfolk hear about your kindness', '#bfe8a0', 2.5); }; $('evN').onclick = e => { e.stopPropagation(); ui.close(); }; return kind; }
  const items = [['smoke', .6], ['grenade', .7], ['net', .7]].map(([k, f]) => { const Wd = D.WEAP[k], price = Math.round(Wd.cost * f); return { label: (Wd.ic || '') + ' ' + Wd.n, sub: price.toLocaleString() + ' gold (road price, ' + Math.round((1 - f) * 100) + '% off) · ' + (Wd.d || ''), fn: () => G.buyW(p, k, price) }; });
  ui.menu('🛒 A travelling merchant at the gate', items.concat([{ label: 'No thanks', sub: 'Ride on', fn: () => { } }])); return kind; };
G.roadEvent = roadEvent;
const stepBandits = () => { if (!BANDITS) return; if (BANDITS.every(a => a.dead)) { BANDITS = null; G.award(600, null, 'Road bandits beaten'); G.sfx.good(); } };

/* ---------- gates: stop at one (or tap ✋ on foot) to travel; plans you made on the map start when you arrive ---------- */
let gateStill = 0, planAsked = 0;
const nearGate = p => GATES.find(g => hyp(g.x - (p.veh || p).x, g.y - (p.veh || p).y) < 70);
const step = dt => { const p = G.P[0]; if (!p || !G.M || G.mode !== 'play' || G.two) return;
  stepBoats(dt); stepBandits();
  if (p.room || p.dead || ui.isOpen()) return;
  if (!toldKR && p.veh && p.veh.onKR && Math.abs(p.veh.spd) > 60) { toldKR = 1; G.msg('🛤 The King\'s Road: mounts go faster here. Stop at a gate to travel to another realm', ROADC, 4.5); }
  const g = nearGate(p);
  if (g && p.veh && !G.mission && Math.abs(p.veh.spd) < 14) { gateStill += dt; if (gateStill > .8) { gateStill = -99; const pl = G.tripPlan; G.travelFrom('road', pl && pl.mode === 'road' ? pl.ci : null); } } else if (!g) gateStill = 0;
  const pl = G.tripPlan; if (pl) { const dep = departure(pl.mode, p); if (dep && hyp(dep.x - (p.veh || p).x, dep.y - (p.veh || p).y) < (pl.mode === 'road' ? 60 : 70)) { if (!planAsked && !G.mission) { planAsked = 1; G.travelFrom(pl.mode, pl.ci); } } else planAsked = 0; } };
const _up = G.update; G.update = dt => { _up(dt); step(dt); };
const _ec = G.enterCity; G.enterCity = (...a) => { BANDITS = null; _ec(...a); makeGates(); try { setupBoats(); } catch (e) { FERRY = null; } gateStill = 0; };
if (G.M) { makeGates(); }
const _tu = G.tryUse; G.tryUse = p => { if (!p.id && !p.room && G.mode === 'play') { if (nearFerry(p)) { board(p); return; } if (!p.veh && nearGate(p)) { const pl = G.tripPlan; G.travelFrom('road', pl && pl.mode === 'road' ? pl.ci : null); return; } } return _tu(p); };
const _hud = ui.hud; ui.hud = () => { _hud(); const p = G.P[0], pr = $('prompt'); if (!p || !pr || p.room || p.dead || G.mode !== 'play') return; const K = G.touchUI ? '<b>✋</b> ' : '<b>E</b> '; let t = '';
  if (p.ride && p.ride === FERRY) t = FERRY.fs.st === 'dock' ? K + 'get off the ferry' : '⛴️ On the ferry to ' + (FERRY.fs.at ? 'the harbour' : STOPS.isle);
  else if (nearFerry(p)) t = K + 'board the island ferry (free)';
  else { const g = nearGate(p); if (g) t = p.veh ? '🛤 Stop here to travel the King\'s Road' : K + 'travel the King\'s Road'; }
  if (t) { pr._t = t; pr.innerHTML = t; pr.style.display = 'block'; } };

/* ---------- drawing: the road's paved edges and milestones, the gates; the ring on the minimap ---------- */
const drawGate = (c, g, t) => { const horiz = true; c.save(); c.translate(g.x, g.y);
  for (const s of [-1, 1]) { const y = s * (TS + 10); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(5, y + 6, 14, 0, 7); c.fill(); c.fillStyle = LMfill(c, 0, y, 14, '#b4ad9f'); c.beginPath(); c.arc(0, y, 13, 0, 7); c.fill(); c.strokeStyle = 'rgba(30,22,14,.6)'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#8a3a2a'; c.beginPath(); for (let k = 0; k < 8; k++) c.lineTo(Math.cos(k / 8 * 6.283) * 8, y + Math.sin(k / 8 * 6.283) * 8); c.closePath(); c.fill(); }
  c.strokeStyle = 'rgba(90,58,30,.55)'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -TS - 4); c.quadraticCurveTo(-14, 0, 0, TS + 4); c.stroke();
  const sw = Math.sin(t * 2 + g.x) * .08; c.save(); c.translate(-2, -6); c.rotate(sw); c.fillStyle = GOLD; c.strokeStyle = '#5a3a10'; c.lineWidth = 1; c.beginPath(); c.moveTo(-8, -8); c.lineTo(8, -8); c.lineTo(8, 10); c.lineTo(0, 15); c.lineTo(-8, 10); c.closePath(); c.fill(); c.stroke(); c.font = '9px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('👑', 0, 1); c.restore();
  c.restore(); };
const LMfill = (c, x, y, r, col) => (TC.LM && TC.LM.shadeFill ? TC.LM.shadeFill(c, x, y, r, col) : col);
const _pr = G.drawProps; G.drawProps = (c, vis, t) => { _pr && _pr(c, vis, t); const vw = G.vw, p = G.P[0]; if (!vw || !G.M) return;
  c.save(); c.strokeStyle = 'rgba(232,200,112,.55)'; c.lineWidth = 3; c.setLineDash([]);
  const seg = (x0, y0, x1, y1) => { const lo = Math.max(Math.min(x0, x1), vw.x0 - 50), hi = Math.min(Math.max(x0, x1), vw.x1 + 50), lo2 = Math.max(Math.min(y0, y1), vw.y0 - 50), hi2 = Math.min(Math.max(y0, y1), vw.y1 + 50); if (lo > hi || lo2 > hi2) return; c.beginPath(); c.moveTo(x0 === x1 ? x0 : lo, y0 === y1 ? y0 : lo2); c.lineTo(x0 === x1 ? x0 : hi, y0 === y1 ? y0 : hi2); c.stroke(); };
  const e0 = A * TS + 2, e1 = (A + 2) * TS - 2, f0 = B * TS + 2, f1 = (B + 2) * TS - 2;
  for (const y of [e0, e1, f0, f1]) seg(e0, y, f1, y); for (const x of [e0, e1, f0, f1]) seg(x, e0, x, f1);
  c.strokeStyle = 'rgba(240,192,64,.5)'; c.lineWidth = 3; c.setLineDash([18, 16]); for (const y of [RX0, RX1]) seg(RX0, y, RX1, y); for (const x of [RX0, RX1]) seg(x, RX0, x, RX1); c.setLineDash([]);
  c.restore();
  for (let k = A + 5; k <= B; k += 10) for (const [x, y] of [[(k + 1) * TS, A * TS - 10], [(k + 1) * TS, (B + 2) * TS + 10], [A * TS - 10, (k + 1) * TS], [(B + 2) * TS + 10, (k + 1) * TS]]) { if (!vis({ x, y }, 20)) continue; c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x - 3, y - 2, 9, 9); c.fillStyle = '#c4bca8'; c.beginPath(); c.roundRect(x - 5, y - 6, 10, 12, 3); c.fill(); c.fillStyle = '#8a7a52'; c.fillRect(x - 3, y - 2, 6, 1.5); }
  for (const g of GATES) { if (!vis(g, 80)) continue; drawGate(c, g, t); if (p && hyp(g.x - p.x, g.y - p.y) < 230) G.label('🛤 KING\'S ROAD GATE · ' + g.name.toUpperCase(), g.x, g.y - TS - 26, ROADC, 'rgba(10,10,14,.9)', 10); }
  if (FERRY && STOPS && vis(STOPS.land.a, 120) && p && hyp(STOPS.land.a.x - p.x, STOPS.land.a.y - p.y) < 320) G.label('⛴️ ISLAND FERRY · ' + STOPS.isle.toUpperCase(), STOPS.land.a.x, STOPS.land.a.y - 30, SEA, 'rgba(10,10,14,.9)', 10); };
const _mx = G.miniExtra; G.miniExtra = (c, dot, t, sc, p) => { const k = sc / 2; c.save(); c.strokeStyle = 'rgba(232,200,112,.8)'; c.lineWidth = 2.2 / k; c.strokeRect(RX0 / TS * 2, RX0 / TS * 2, (RX1 - RX0) / TS * 2, (RX1 - RX0) / TS * 2); c.restore(); _mx && _mx(c, dot, t, sc, p); for (const g of GATES) dot(g, ROADC, 2.6); if (FERRY) dot(FERRY, SEA, 3); };
const _mi = G.mapIcons; G.mapIcons = () => { const L = _mi();
  for (const g of GATES) L.push({ cat: 'travel', x: g.x, y: g.y, ic: '🛤', label: 'King\'s Road gate · ' + g.name, desc: 'Ride the ring road fast. Stop here on a mount (or tap on foot) to travel to another realm.', col: ROADC, imp: 0 });
  if (STOPS) L.push({ cat: 'travel', x: STOPS.land.a.x, y: STOPS.land.a.y, ic: '⛴️', label: 'Island ferry to ' + STOPS.isle, desc: 'Free. Walk on board when it is in, and ride across.', col: SEA, imp: 1 });
  return L; };
/* ---------- the kingdom map: the King's Road ring in every realm, ferry routes, griffin flights, and Travel ---------- */
G.kingdomLayers = G.kingdomLayers || [];
G.kingdomLayers.push((c, toS, z) => { const K = G.KINGDOM, S = G.S; if (!K || !S) return; const SP = G.kmArt && G.kmArt.SPEC[K.layout];
  /* coastal ferries: dashed lines over the sea, harbour to harbour */
  const fade = Math.max(0, Math.min(1, 1 - (K.RS * z - 160) / 70)); if (fade <= 0) return; /* routes belong to the kingdom view; the town view stays clean */
  c.save(); c.globalAlpha = fade; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [a, b, W1] of (SP && SP.ferries) || []) { const W0 = G.kmArt.seaPath ? G.kmArt.seaPath(K.layout, K.pos, W1) : W1, P = W0.map(([x, y]) => toS(x, y)); c.strokeStyle = 'rgba(30,70,100,.85)'; c.lineWidth = Math.max(1.6, 26 * z); c.setLineDash([Math.max(5, 110 * z), Math.max(4, 80 * z)]);
    c.beginPath(); c.moveTo(P[0].x, P[0].y); for (let i = 1; i < P.length - 1; i++) { const mx = (P[i].x + P[i + 1].x) / 2, my = (P[i].y + P[i + 1].y) / 2; c.quadraticCurveTo(P[i].x, P[i].y, mx, my); } c.lineTo(P[P.length - 1].x, P[P.length - 1].y); c.stroke(); c.setLineDash([]);
    const m = P[Math.floor(P.length / 2)]; c.font = `${Math.max(13, 300 * z)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('⛵', m.x, m.y); c.font = `${Math.max(11, 220 * z)}px sans-serif`; for (const e of [P[0], P[P.length - 1]]) c.fillText('⚓', e.x, e.y); }
  /* griffin flights from where you are: faint dotted arcs */
  c.strokeStyle = 'rgba(80,50,120,.55)'; c.lineWidth = Math.max(1.3, 18 * z); c.setLineDash([Math.max(2, 25 * z), Math.max(4, 90 * z)]);
  const h = K.pos[S.city]; for (let i = 0; i < 5; i++) { if (i === S.city || !S.unlocked.includes(i)) continue; const b = K.pos[i], cx = (h[0] + b[0]) / 2, cy = Math.min(h[1], b[1]) - 1100; const P0 = toS(h[0], h[1]), P1 = toS(cx, cy), P2 = toS(b[0], b[1]); c.beginPath(); c.moveTo(P0.x, P0.y); c.quadraticCurveTo(P1.x, P1.y, P2.x, P2.y); c.stroke(); }
  c.restore();
  /* zoomed in, the King's Road ring, its wall and gates are part of the town plan (lm-mapart.js) */ });
const css = document.createElement('style'); css.textContent = `.tv.off{opacity:.5}.tv.pick{outline:2px solid ${GOLD};outline-offset:1px}.tv .ql-tx small+small{color:#cdbf9e}`; document.head.appendChild(css);
})();
