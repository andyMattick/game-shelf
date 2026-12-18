/* Lanternmoor Stage 2 (Dec 11, 2026): jail, impound and hideouts. Andy and Justin's idea (b): "Jail that you get thrown
   into and can escape from if you're smart, and for taken vehicles: getting busted, the impound lot, the jail escape.
   Secret hideouts with a secret entrance. A large in-theme vehicle library, a different mix in each city, saving
   creatures you like, shops, crew."
   - caught by the Watch: a night in the Watch House cells, never a long punishment. A "How do I get out?" card: pick
     the lock and sneak past two guards with lanterns (their sight cones), pay the fine, bribe a guard, wait it out, or
     the Thieves' Guild springs you if they like you. No gold is taken (progress.js NAP.caught)
   - the impound yard (a fenced lot by a warehouse): your arms and the mount you were caught on wait there, and so do
     your own mounts left on a road. Pay the keeper, or sneak them out (notoriety)
   - a secret hideout in every realm (data.js HIDEOUTS) behind a well, a bookcase or a hay cart. You hear a rumour after
     your first quest in a realm (or from the tavern keeper); search the spot to find it. Inside: save and rest, your
     stable, and notoriety drains away while you hide. Ride up on a mount to stable it on the way in
   - your stable: ☰ → Stable & crew lists your mounts; Call one and it trots to you. Each realm has its own mounts
   - crew: hire up to two companions from groups at Trusted (at their halls); they follow you and fight beside you */
(() => {
const G = window.G, D = G.D, NAP = window.NAP, TC = G.TC, { TS, VT } = TC, hyp = Math.hypot, ui = G.ui, R = Math.random;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Math.round(n || 0).toLocaleString();
const M5 = d => Math.round(d / TS * 5);
const BLUE = '#6a9ad8', KEY = '#c9a24a', F = D.FACTIONS;
const zname = z => { const L = G.city && G.city.districts; return L && L[z] ? L[z].n : 'town'; };
const money = () => G.S.pts[G.S.city];
const pay = n => { if (money() < n) { G.msg('Not enough gold (' + fmt(n) + ')', '#e0533d', 2); G.sfx.bad(); return false; } G.S.pts[G.S.city] -= n; G.sfx.coin(); return true; };
const imp = () => { const S = G.S, A = S.impound = S.impound || {}; return A[S.city] = A[S.city] || { mounts: [], w: null, armor: 0 }; };
const impEmpty = I => !I.mounts.length && !I.w && !I.armor;
const landMount = v => v && !VT[v.t].water && !VT[v.t].air && !VT[v.t].prop && !VT[v.t].boss && v.t !== 'trailer';
G.WALKIN.jail = 'cell'; G.WALKIN.secret = 'secret';

/* ---------- places: the impound yard and the hideout's hidden way in (fixed per map) ---------- */
let YARD = null, HIDE = null;
const findYard = () => { const M = G.M, pl = G.placeOf('police'); if (!pl) return null;
  let best = null, bd = 1e9;
  for (const b of M.bld) { if (b.kind !== 'warehouse' || b.sign || b.hall || b.castle || b.cathedral || b.crypt || b.manor) continue; const d = hyp(b.cx - pl.door.x, b.cy - pl.door.y); if (d > 250 && d < bd) { bd = d; best = b; } }
  if (best) return { x: best.x + 8, y: best.y + best.h + 6, w: best.w - 16, h: TS * 3 - 20, b: best };
  const f = G.free(pl.out.x + 260, pl.out.y + 120, 'foot'); return { x: f.x - 110, y: f.y - 60, w: 220, h: 120 }; };
const findHide = () => { const H = D.HIDEOUTS[G.S.city]; if (!H) return null; const r = G.zoneRect(H.z), taken = (G.places || []).map(q => q.door).concat(G.posts || [], (G.M.phones || []));
  for (const rad of [180, 300, 420, 140, 560]) for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2 + 1.3, x = r.cx + Math.cos(a) * rad, y = r.cy + Math.sin(a) * rad * .8; if (G.zoneAt(x, y) !== H.z) continue;
    const f = G.free(x, y, 'foot'); if (hyp(f.x - x, f.y - y) > 40 || G.zoneAt(f.x, f.y) !== H.z) continue; if (taken.some(o => hyp(o.x - f.x, o.y - f.y) < 110)) continue; return { x: f.x, y: f.y, H }; }
  const f = G.free(r.cx, r.cy, 'foot'); return { x: f.x, y: f.y, H }; };
const spawnImpound = () => { if (!YARD) return; const I = imp(); I.mounts.forEach((m, i) => { m.id = m.id || ('i' + Date.now().toString(36) + i + (R() * 1e4 | 0));
  const x = YARD.x + 40 + (i % 4) * (YARD.w - 60) / 3, y = YARD.y + 36 + ((i / 4 | 0) % 2) * 44; const v = G.mkVeh(m.t, x, y, Math.PI / 2, { ai: 'park', col: m.col, up: m.up || {}, impId: m.id, owned: m.owned ? 1 : 0 }); if (m.gear) v.gear = m.gear; }); };
const _ec = G.enterCity; G.enterCity = (...a) => { _ec(...a); const M = G.M; try { if (!M.lmYard) M.lmYard = findYard(); YARD = M.lmYard; if (!M.lmHide) M.lmHide = findHide(); HIDE = M.lmHide; spawnImpound(); } catch (e) { YARD = null; HIDE = null; } spawnCrewAll(); };
G.yard = () => YARD; G.hideSpot = () => HIDE;
const hideFound = () => !!(G.S.hideFound && G.S.hideFound[G.S.city]);
const heardRumour = () => !!(G.S.rumour && G.S.rumour[G.S.city]) || hideFound();
const hearRumour = (loud) => { const S = G.S; if (heardRumour() || !HIDE) return; (S.rumour = S.rumour || {})[S.city] = 1; if (loud) G.msg('🗝 A rumour: a secret hideout in ' + zname(HIDE.H.z) + '. ☰ → Quest log', KEY, 4.5); };
G.hearRumour = () => hearRumour(true);

/* ---------- caught: to the cells ---------- */
let JAILPL = null;
const jailPlace = () => { const pl = G.placeOf('police'); if (!pl) return null; return { k: 'jail', b: pl.b, door: pl.door, out: pl.out, label: 'Watch House cells' }; };
const _bu = G.busted; G.busted = p => {
  if (p.id || G.two) return _bu(p);
  const I = imp(), v = p.veh, w = {};
  for (const k in p.w) if (k !== 'fist' && p.w[k] > 0) w[k] = p.w[k];
  if (Object.keys(w).length) { I.w = I.w || {}; for (const k in w) I.w[k] = (I.w[k] || 0) + (D.WEAP[k] && D.WEAP[k].melee ? 0 : w[k]) || 1; }
  if (p.armor > 0) I.armor = Math.max(I.armor || 0, p.armor);
  let took = null; if (landMount(v)) { took = { t: v.t, col: v.col, up: v.up || {}, gear: v.gear, owned: v.owned ? 1 : 0 }; I.mounts.push(took); }
  _bu(p);
  if (took) { const i = G.vehs.indexOf(v); if (i >= 0) G.vehs.splice(i, 1); took.id = 'i' + Date.now().toString(36) + (R() * 1e4 | 0); if (YARD) { const n = I.mounts.length - 1; const x = YARD.x + 40 + (n % 4) * (YARD.w - 60) / 3, y = YARD.y + 36 + ((n / 4 | 0) % 2) * 44; const nv = G.mkVeh(took.t, x, y, Math.PI / 2, { ai: 'park', col: took.col, up: took.up, impId: took.id, owned: took.owned }); if (took.gear) nv.gear = took.gear; } }
  if (G.bigT && G.bigT.t === 'CAUGHT BY THE WATCH') G.bigT.sub = 'To the cells! Your arms' + (took ? ' and your ' + VT[took.t].n : '') + ' go to the impound yard.';
  G.bq = (G.bq || []).filter(b => b.t !== 'QUEST FAILED');
  toCell(p, 1);
};
const toCell = (p, card) => { JAILPL = jailPlace(); if (!JAILPL) return; p.dead = 0; G.enterRoom(p, JAILPL); const r = p.room; if (!r) return; p.ix = 120; p.iy = 110; r.locked = 1; if (card) setTimeout(() => { if (p.room === r && !ui.isOpen()) jailCard(p); }, 40); };
G.toCell = () => toCell(G.P[0], 1);
const freeFromCell = (p, how) => { const r = p.room; if (!r || r.k !== 'cell') return; G.exitRoom(p); G.heat = 0; G.clearLaw();
  const I = imp(), stuff = !impEmpty(I);
  G.big('FREE!', how + (stuff ? ' Your things wait in the impound yard (the arrow).' : ''), '#7fbf5a', 3.2); G.sfx.good();
  if (stuff && YARD && G.showMe) { G.pin = { x: YARD.x + YARD.w / 2, y: YARD.y + YARD.h + 24, label: 'The impound yard: your things', col: BLUE }; } if (G.set.autosave) G.save(true); };
const jailCard = p => {
  const S = G.S, fine = NAP.jailFine(S), br = NAP.bribe(S), th = NAP.thievesFree(S), I = imp();
  const things = [I.w ? 'your arms' : '', I.mounts.length ? I.mounts.map(m => 'your ' + VT[m.t].n).join(', ') : ''].filter(Boolean).join(' and ');
  const opt = (id, icon, t, d, off) => `<button class="tile jl${off ? ' off' : ''}" id="${id}"${off ? ' disabled' : ''}><span class="t">${icon} ${t}</span><span class="d">${d}</span></button>`;
  ui.dismissable = 0;
  ui.open(`<div style="border-left:6px solid ${BLUE};padding-left:14px"><div class="sub" style="color:${BLUE};font-weight:800">🔒 THE WATCH HOUSE CELLS</div><h2>How do I get out?</h2>
    <p class="sub">The Watch caught you. Nothing is lost: ${things ? esc(things) + ' wait' + (things.includes(' and ') || I.mounts.length > 1 ? '' : 's') + ' in the impound yard' : 'you had nothing on you'}. Pick a way out:</p></div>
    <div class="grid jlg">${p.room && p.room.scn && !p.room.scnDone ? opt('jlScn', SCN[p.room.scn].ic, 'Tonight only: ' + SCN[p.room.scn].t, SCN[p.room.scn].d) : ''}${opt('jlPick', '🗝️', 'Pick the lock', 'Free. Pick the cell door, then sneak past the two guards to the way out. Seen = back in the cell.')}
    ${opt('jlPay', '💰', 'Pay the fine · ' + fmt(fine), 'Out at once, no trouble.', money() < fine)}
    ${opt('jlBribe', '🤝', 'Bribe a guard · ' + (br == null ? '—' : fmt(br)), br == null ? 'The Watch hates you: nobody takes your coin.' : 'Out at once. Cheaper, a bit shady.', br == null || money() < br)}
    ${opt('jlWait', '⏳', 'Wait it out · 20 s', 'Sit on the bench. They let you go.')}
    ${opt('jlTh', '🗝️', 'The thieves spring you', th ? 'Free: Little Fen picks the lock for a friend.' : 'Be Friendly with the Thieves\' Guild first.', !th)}</div>`);
  const on = (id, fn) => { const b = $(id); if (b && !b.disabled) b.onclick = e => { e.stopPropagation(); G.audio(); fn(); }; };
  on('jlPick', () => { ui.close(); G.msg('Walk to the cell door and tap ✋ to pick the lock', '#f6e7b8', 3); });
  on('jlPay', () => { if (!pay(fine)) return; ui.close(); freeFromCell(p, 'Fine paid.'); });
  on('jlBribe', () => { if (!pay(br)) return; ui.close(); freeFromCell(p, 'The guard looks the other way.'); });
  on('jlWait', () => { ui.close(); const r = p.room; if (r) { r.wait = 20; p.ix = 70; p.iy = 70; } G.msg('⏳ Waiting it out on the bench...', '#f6e7b8', 2.5); });
  on('jlTh', () => { ui.close(); freeFromCell(p, 'Little Fen picks the lock and winks.'); });
  on('jlScn', () => { ui.close(); const r = p.room, sc = r && SCN[r.scn]; if (sc) { G.pin = null; G.msg(sc.ic + ' Walk to the glowing spot (' + sc.spot + ') and tap ✋. Then stay still.', '#f6e7b8', 3.5); } });
};
G.jailCard = () => jailCard(G.P[0]);
/* Dec 18, 2026 (suggestion #11, "multiple scenarios for escaping jail"): every night in the cells also brings one
   chance of its own, a different one from last time: a loose drain, a cake with a file in it, a kitchen fire, the
   cellmate's tunnel, or the keys left on a hook. Each is a spot in the cell: walk to it and hold still. */
const SCN = {
  drain: { ic: '🕳️', t: 'The loose drain', d: 'A grate in the corner wobbles. Pry it up and crawl out by the river. 1 shield.', x: 190, y: 55, hold: 4, spot: 'Loose drain', sub: 'Pry it up (stay still)', how: 'drain', msg: 'You squeezed down the old drain and came up behind the Watch House.', heat: 1 },
  cake: { ic: '🎂', t: 'A cake from a friend', d: 'Someone left you a cake. There is a file baked inside: saw the window bars. 1 shield.', x: 30, y: 135, hold: 4.5, spot: 'Barred window', sub: 'Saw the bars with the file (stay still)', how: 'free', msg: 'Through the window and over the wall. Thank you, mysterious baker!', heat: 1 },
  fire: { ic: '🔥', t: 'Kitchen fire!', d: 'Smoke is pouring from the guards\' kitchen. Shout "Fire!" at the bars: they drop the keys and run. Walk out while they are busy.', x: 215, y: 120, hold: 1, spot: 'Shout "Fire!"', sub: 'The guards run off for a while', how: 'fire', msg: 'The guards ran for the buckets and dropped the keys. Walk out now!' },
  tunnel: { ic: '⛏️', t: 'The cellmate\'s tunnel', d: 'Old Mags has dug for a year. Help her shift the last stones, and you both slip out unseen. No shield.', x: 175, y: 160, hold: 6, spot: 'Old Mags\' tunnel', sub: 'Help her dig (stay still)', how: 'free', msg: 'Out through Mags\' tunnel. Nobody saw a thing.', heat: 0 },
  keys: { ic: '🔑', t: 'Keys on the hook', d: 'The night guard dozed off with the keys on a hook by the bars. Hook them with the bench leg, then sneak out.', x: 215, y: 60, hold: 3, spot: 'Keys on the hook', sub: 'Fish for the keys (stay still)', how: 'unlock', msg: 'Got the keys! The cell is open. Sneak to the way out.' } };
G.JAIL_SCN = SCN;
const pickScn = () => { const S = G.S, L = Object.keys(SCN).filter(k => k !== S.jailScn); const k = L[(R() * L.length) | 0]; S.jailScn = k; return k; };
const runScn = (p, r) => { const sc = SCN[r.scn]; if (!sc) return; r.scnDone = 1; const i = r.spots.indexOf(r.scnSpot); if (i >= 0) r.spots.splice(i, 1); G.sfx.coin();
  if (sc.how === 'drain' || sc.how === 'free') { freeFromCell(p, sc.msg); if (sc.heat) G.addHeat(sc.heat); return; }
  r.locked = 0; const j = r.solids.indexOf(r.cellDoor); if (j >= 0) r.solids.splice(j, 1);
  if (sc.how === 'fire') r.noGuards = 14;
  G.big(sc.ic + ' ' + sc.t.toUpperCase(), sc.msg, '#f0c040', 3.2); };

/* ---------- rooms: the cells and the secret hideout ---------- */
const box = (x, y, w, h, col, o) => Object.assign({ x, y, w, h, col }, o || {});
const walls = r => r.solids.push(box(-20, -20, r.w + 40, 20), box(-20, r.h, r.door.x + 20, 20), box(r.door.x + r.door.w, r.h, r.w - r.door.x - r.door.w + 20, 20), box(-20, 0, 20, r.h), box(r.w, 0, 20, r.h));
const GUARDS = () => [{ x: 80, y: 300, ax: 80, bx: 560, axis: 'x', sp: 70, ang: 0 }, { x: 440, y: 40, ay: 40, by: 230, axis: 'y', sp: 55, ang: Math.PI / 2 }];
const _mk = G.mkRoom; G.mkRoom = (k, pl) => {
  if (k === 'cell') { const r = { k, place: pl, solids: [], spots: [], deco: [], w: 640, h: 400, floor: '#6e6a62', title: 'The Watch House Cells', noMenu: 1, guards: GUARDS() };
    r.solids.push(box(230, 0, 14, 210, '#3a3a44', { name: 'bars' }), box(0, 200, 90, 14, '#3a3a44', { name: 'bars' }), box(160, 200, 84, 14, '#3a3a44', { name: 'bars' }));
    r.cellDoor = box(90, 200, 70, 14, '#7a5232', { name: 'counter' }); r.solids.push(r.cellDoor);
    r.solids.push(box(20, 20, 90, 30, '#6b4f35', { name: 'bench' }), box(300, 140, 120, 40, '#33415c', { name: 'desk' }), box(560, 20, 60, 110, '#5a4a3a', { name: 'shelf' }));
    r.spots.push({ x: 125, y: 175, r: 32, label: '🗝️ Cell door', get sub() { return r.locked ? 'Pick the lock (stay still)' : 'Open: sneak to the way out'; }, act: p => { if (!r.locked) { G.msg('It is open. Sneak to the way out (bottom right)', '#f6e7b8', 2); return; } r.pick = 2.6; r.px = p.ix; r.py = p.iy; G.msg('Picking the lock... stay still', '#f6e7b8', 2.6); } },
      { x: 65, y: 75, r: 32, label: '⏳ Bench', get sub() { return r.wait > 0 ? Math.ceil(r.wait) + ' s left' : 'How do I get out?'; }, act: p => jailCard(p) });
    r.scn = pickScn(); const sc = SCN[r.scn]; r.scnSpot = { x: sc.x, y: sc.y, r: 30, scn: 1, label: sc.ic + ' ' + sc.spot, sub: sc.sub, act: p => { if (r.scnDone) return; r.hold = sc.hold; r.hold0 = sc.hold; r.hx = p.ix; r.hy = p.iy; G.msg(sc.ic + ' ' + sc.sub, '#f6e7b8', Math.min(3, sc.hold)); } }; r.spots.push(r.scnSpot);
    r.door = { x: 520, y: r.h - 14, w: 100, h: 14 }; walls(r); return r; }
  if (k === 'secret') { const H = D.HIDEOUTS[G.S.city] || D.HIDEOUTS[0], S = G.S, r = { k, place: pl, solids: [], spots: [], deco: [], w: 600, h: 380, floor: '#4a3f36', title: '🗝 ' + H.n + ' · your secret hideout', noMenu: 1 };
    for (let i = 0; i < 4; i++) { const car = S.garage[i]; r.deco.push(box(24 + i * 100, 24, 90, 150, '#2b2e34', { bay: i, car })); }
    r.solids.push(box(440, 30, 130, 50, '#7a3b4a', { name: 'bed' }), box(440, 200, 120, 60, '#6b4f35', { name: 'counter' }), box(30, 250, 40, 100, '#5a4a3a', { name: 'shelf' }));
    r.spots.push({ x: 505, y: 110, r: 36, label: '🛏 Bed', sub: 'Save, rest and heal', act: p => { p.hp = 100; G.healBody && G.healBody(p); S.tod = 8; G.save(); G.msg('Rested and saved', '#7fbf5a', 2); } },
      { x: 500, y: 300, r: 36, label: '🗺 Lie low', get sub() { return G.heat > 0 ? 'Notoriety drops while you hide here' : 'Nobody knows you are here'; }, act: () => G.msg(G.heat > 0 ? 'Stay a moment: the Watch is losing your trail' : 'Safe. Nobody is looking for you.', '#7fbf5a', 2.5) },
      { x: 220, y: 215, r: 36, label: '🐴 Your stable', get sub() { return S.garage.length + ' of 4 stalls · call a mount'; }, act: () => ui.stable() });
    r.door = { x: 250, y: r.h - 14, w: 90, h: 14 }; walls(r); return r; }
  return _mk(k, pl);
};
/* the cells: guards walk their beats with lanterns; picking the lock; waiting it out */
const _sr = G.stepRoom; G.stepRoom = (p, dt) => {
  const r = p.room; if (!r || r.k !== 'cell') { _sr(p, dt); if (p.room && p.room.k === 'secret' && G.heat > 0) { G.heat = Math.max(0, G.heat - dt * .7); if (G.heat <= 0) { G.clearLaw(); G.msg('The Watch lost your trail', '#7fbf5a', 2.5); } } return; }
  if (r.pick > 0 && hyp(p.ix - r.px, p.iy - r.py) > 14) { r.pick = 0; G.msg('You moved: start again', '#aaa', 1.5); }
  const was = { x: p.ix, y: p.iy }; _sr(p, dt); if (p.room !== r) return; if (r.pick > 0) { p.ix = was.x; p.iy = was.y; }
  if (r.pick > 0) { r.pick -= dt; if (r.pick <= 0) { r.locked = 0; const i = r.solids.indexOf(r.cellDoor); if (i >= 0) r.solids.splice(i, 1); G.sfx.coin(); G.big('CLICK!', 'The cell is open. Sneak to the way out, bottom right. Stay out of the lantern light.', '#f0c040', 3); } }
  if (r.wait > 0) { r.wait -= dt; if (r.wait <= 0) { freeFromCell(p, 'Time served.'); return; } }
  if (r.hold > 0) { if (hyp(p.ix - r.hx, p.iy - r.hy) > 14) { r.hold = 0; G.msg('You moved: start again', '#aaa', 1.5); } else { r.hold -= dt; if (r.hold <= 0) { runScn(p, r); if (p.room !== r) return; } } }
  if (r.noGuards > 0) { r.noGuards -= dt; if (r.noGuards <= 0) G.msg('The guards are coming back!', '#f08a24', 2); }
  for (const g of r.guards) { const k = g.axis, a = g['a' + k], b = g['b' + k]; g.dir = g.dir || 1; g[k] += g.dir * g.sp * dt; if (g[k] > b) { g[k] = b; g.dir = -1; } if (g[k] < a) { g[k] = a; g.dir = 1; } g.ang = k === 'x' ? (g.dir > 0 ? 0 : Math.PI) : (g.dir > 0 ? Math.PI / 2 : -Math.PI / 2); g.step = (g.step || 0) + dt * 9;
    if (!r.locked && p.iy > 214 && !(r.noGuards > 0)) { const d = hyp(p.ix - g.x, p.iy - g.y), da = Math.abs(G.angD(g.ang, Math.atan2(p.iy - g.y, p.ix - g.x))); if (d < 34 || d < 120 && da < .6) { caughtAgain(p, r); return; } } }
};
const caughtAgain = (p, r) => { r.locked = 1; if (!r.solids.includes(r.cellDoor)) r.solids.push(r.cellDoor); p.ix = 120; p.iy = 110; G.sfx.bad(); G.big('SPOTTED!', 'Back in the cell. Try again, or tap the bench for other ways out.', '#e0533d', 3); };
G.angD = G.angD || ((a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; });
/* in the cells you can only leave by the way out once the cell door is open */
const _xr = G.exitRoom; G.exitRoom = p => { const r = p.room; if (r && r.k === 'cell' && r.locked && !r.freeing) { r.freeing = 0; } if (r && r.k === 'cell' && !r.locked && !r.out) { r.out = 1; _xr(p); if (!(G.bigT && G.bigT.t === 'FREE!')) { G.addHeat(1); G.big('ESCAPED!', 'You slipped out. 1 shield: they will notice soon.', '#7fbf5a', 3); const I = imp(); if (!impEmpty(I) && YARD) G.pin = { x: YARD.x + YARD.w / 2, y: YARD.y + YARD.h + 24, label: 'The impound yard: your things', col: BLUE }; } return; } _xr(p); };
/* paid, bribed, waited, sprung: leave through the front */
const _fc = freeFromCell;
/* drawing inside: guards, lantern cones, the lock timer and the wait timer */
const roomXf = (vp, r) => { const V = G.roomView ? G.roomView(vp, r) : vp, s = Math.min((V.w - 40) / r.w, (V.h - 190) / r.h, 1.8); return { s, x: V.x + V.w / 2 - r.w * s / 2, y: V.y + 110 + (V.h - 190 - r.h * s) / 2, top: V.y }; };
const _drm = G.drawRoom; G.drawRoom = (vp, p) => { _drm(vp, p); const r = p.room; if (!r || r.k !== 'cell') return; const c = G.c, X = roomXf(vp, r);
  c.save(); c.beginPath(); c.rect(vp.x, vp.y, vp.w, vp.h); c.clip(); c.translate(X.x, X.y); c.scale(X.s, X.s);
  /* way-out arrow */ c.fillStyle = r.locked ? 'rgba(240,192,64,.18)' : 'rgba(127,191,90,.35)'; c.fillRect(r.door.x, r.h - 40, r.door.w, 40);
  if (r.scnSpot && !r.scnDone) { const sc = SCN[r.scn], k = (G.time * .9) % 1; c.strokeStyle = '#f0c040'; c.globalAlpha = (1 - k) * .9; c.lineWidth = 3; c.beginPath(); c.arc(sc.x, sc.y, 12 + k * 22, 0, 7); c.stroke(); c.globalAlpha = 1; c.font = '22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sc.ic, sc.x, sc.y); }
  if (r.hold > 0) { const k = 1 - r.hold / r.hold0; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(p.ix - 24, p.iy - 40, 48, 8); c.fillStyle = '#f0c040'; c.fillRect(p.ix - 24, p.iy - 40, 48 * k, 8); }
  for (const g of r.noGuards > 0 ? [] : r.guards) { const gr = c.createRadialGradient(g.x, g.y, 4, g.x, g.y, 120); gr.addColorStop(0, 'rgba(255,214,120,.42)'); gr.addColorStop(1, 'rgba(255,214,120,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(g.x, g.y); c.arc(g.x, g.y, 120, g.ang - .6, g.ang + .6); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,214,120,.5)'; c.lineWidth = 1.2; c.stroke();
    TC.drawPerson(c, g.x, g.y, g.ang, g.step, { shirt: '#2f4a8a', tabard: '#2f4a8a', hat: 'helm', skin: '#e8c4a0', sc: 1.4 }); }
  if (r.pick > 0) { const k = 1 - r.pick / 2.6; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(p.ix - 24, p.iy - 40, 48, 8); c.fillStyle = '#f0c040'; c.fillRect(p.ix - 24, p.iy - 40, 48 * k, 8); }
  c.restore();
  const t = r.noGuards > 0 ? '🔥 The guards are fighting the fire: walk out now! ' + Math.ceil(r.noGuards) + ' s' : r.wait > 0 ? '⏳ Waiting it out: ' + Math.ceil(r.wait) + ' s' : r.locked ? '🔒 Tap the bench for ways out, or pick the cell door' : '🗝 Open! Sneak to the way out (bottom right)';
  G.label(t, vp.x + vp.w / 2, X.top + (G.touchUI && !G.two ? 82 : 60) + 34, r.locked ? '#f6e7b8' : '#7fbf5a', 'rgba(10,10,14,.9)', 13); };

/* ---------- the impound yard: pay the keeper, or sneak your things out ---------- */
const nearKeeper = p => YARD && !p.veh && !p.room && hyp(p.x - (YARD.x + YARD.w / 2 + 30), p.y - (YARD.y + YARD.h + 22)) < 34;
const chestAt = () => YARD && { x: YARD.x + YARD.w - 26, y: YARD.y + 22 };
const nearChest = p => { const ch = chestAt(); return ch && imp().w && !p.veh && !p.room && hyp(p.x - ch.x, p.y - ch.y) < 32; };
const giveArms = (p, I) => { for (const k in I.w) { const Wd = D.WEAP[k] || {}; p.w[k] = Wd.melee ? 1 : (p.w[k] || 0) + I.w[k]; } if (I.armor) p.armor = Math.max(p.armor || 0, I.armor); I.w = null; I.armor = 0; const o = G.owned ? G.owned(p) : []; p.cur = o[o.length - 1] || 'fist'; };
const keeperCard = p => { const I = imp(), L = [];
  if (I.w || I.armor) L.push({ label: '⚔️ Your arms' + (I.armor ? ' and armour' : ''), sub: Object.keys(I.w || {}).map(k => (D.WEAP[k] || {}).n).filter(Boolean).join(', ') + ' · ' + fmt(NAP.impoundFee('arms')) + ' gold', fn: () => { if (!pay(NAP.impoundFee('arms'))) return; giveArms(p, I); G.msg('Your arms are back', '#7fbf5a', 2); } });
  for (const m of I.mounts.slice()) L.push({ label: (VT[m.t].emo || '🐎') + ' Your ' + VT[m.t].n, sub: fmt(NAP.impoundFee('mount')) + ' gold · it waits inside, ride it out', fn: () => { if (!pay(NAP.impoundFee('mount'))) return; const i = I.mounts.indexOf(m); if (i >= 0) I.mounts.splice(i, 1); const v = G.vehs.find(v => v.impId === m.id); if (v) { v.impId = null; v.owned = 1; } G.msg('Paid. Your ' + VT[m.t].n + ' is free to go', '#7fbf5a', 2.5); } });
  if (!L.length) { G.msg('Keeper Dunmore: "Nothing of yours in here. Keep it that way."', '#f6e7b8', 3); return; }
  ui.menu('⚖️ The impound yard · Keeper Dunmore', L.concat([{ label: 'Not now', sub: 'Or sneak them out yourself (the Watch will notice)', fn: () => { } }]));
};
const _en = G.enterVeh; G.enterVeh = (p, v) => { const r = _en(p, v); if (p.veh === v && v.impId) { const I = imp(), i = I.mounts.findIndex(m => m.id === v.impId); if (i >= 0) I.mounts.splice(i, 1); v.impId = null; v.owned = 1; G.addHeat(2); G.msg('You took it back without paying! The Watch is coming', '#e0533d', 3); } return r; };

/* ---------- the secret hideout's way in ---------- */
const nearHide = p => HIDE && !p.room && hyp(p.x - HIDE.x, p.y - HIDE.y) < (p.veh ? 60 : 36);
const enterHide = p => { const S = G.S; if (p.veh) { const v = p.veh; if (landMount(v) && S.garage.length < 4) { S.garage.push({ t: v.t, col: v.col, up: Object.assign({}, v.up), gear: v.gear }); G.exitVeh(p, true); const i = G.vehs.indexOf(v); if (i >= 0) G.vehs.splice(i, 1); G.msg(VT[v.t].n + ' stabled in your hideout', '#7fbf5a', 2.5); } else { G.exitVeh(p, true); if (landMount(v)) G.msg('Your stable is full (4). The ' + VT[v.t].n + ' waits outside', '#f08a24', 2.5); } }
  const pl = { k: 'secret', b: null, door: { x: HIDE.x, y: HIDE.y }, out: { x: HIDE.x, y: HIDE.y + 34 }, label: HIDE.H.n }; const hot = G.heat > 0; G.enterRoom(p, pl); if (hot) G.clearLaw(); if (G.set.autosave) G.save(true); };
const useHide = p => { const S = G.S;
  if (hideFound()) { enterHide(p); return; }
  if (!heardRumour()) { G.msg('Just ' + HIDE.H.look + '.', '#aaa', 2); return; }
  (S.hideFound = S.hideFound || {})[S.city] = 1; G.pin = null; G.sfx.good(); G.big('SECRET HIDEOUT FOUND', HIDE.H.n + ': save, rest, keep mounts and hide from the Watch here.', KEY, 3.4); enterHide(p); };
G.useHide = () => useHide(G.P[0]);

/* ---------- use, prompts ---------- */
const _tu = G.tryUse; G.tryUse = p => { if (!p.id && !p.room && G.mode === 'play') {
    if (nearHide(p) && (heardRumour() || !p.veh)) { useHide(p); return; }
    if (!p.veh && nearKeeper(p)) { keeperCard(p); return; }
    if (nearChest(p)) { const I = imp(); giveArms(p, I); G.addHeat(2); G.big('GRABBED!', 'Your arms are back, but a watchman saw you. Run!', '#e0533d', 2.8); return; } }
  return _tu(p); };
const _hud = ui.hud; ui.hud = () => { _hud(); const p = G.P[0], pr = $('prompt'); if (!p || !pr || p.room || p.dead || G.mode !== 'play') return; let t = '';
  const K = G.touchUI ? '<b>✋</b> ' : '<b>E</b> ';
  if (nearHide(p) && (heardRumour() || !p.veh)) t = K + (hideFound() ? (p.veh ? 'stable it and go into your hideout' : 'go into your secret hideout') : heardRumour() ? 'search ' + HIDE.H.look : 'look at ' + HIDE.H.look);
  else if (!p.veh && nearKeeper(p)) t = K + 'talk to the impound keeper';
  else if (nearChest(p)) t = K + 'grab your arms (the Watch will notice)';
  if (t) { pr._t = t; pr.innerHTML = t; pr.style.display = 'block'; } };

/* ---------- mounts left in the Watch's way get towed ---------- */
const _ex = G.onExit; G.onExit = (p, v) => { _ex && _ex(p, v); if (v && (v.owned || v.gear)) v.leftAt = G.time; };
let towT = 3;
const stepTow = dt => { towT -= dt; if (towT > 0 || !G.M) return; towT = 3; const P = G.P.filter(q => !q.dead);
  for (const v of G.vehs.slice()) { if (!v.leftAt || v.impId || v.ai !== 'park' || G.P.some(q => q.veh === v) || !landMount(v)) continue; if (G.time - v.leftAt < 45 || G.tile(v.x, v.y) !== TC.T.ROAD) continue; if (P.some(q => hyp(q.x - v.x, q.y - v.y) < 900)) continue;
    const I = imp(), m = { t: v.t, col: v.col, up: v.up || {}, gear: v.gear, owned: 1, id: 'i' + Date.now().toString(36) + (R() * 1e4 | 0) }; I.mounts.push(m); G.vehs.splice(G.vehs.indexOf(v), 1);
    if (YARD) { const n = I.mounts.length - 1, nv = G.mkVeh(m.t, YARD.x + 40 + (n % 4) * (YARD.w - 60) / 3, YARD.y + 36 + ((n / 4 | 0) % 2) * 44, Math.PI / 2, { ai: 'park', col: m.col, up: m.up, impId: m.id, owned: 1 }); if (m.gear) nv.gear = m.gear; }
    G.msg('🚧 The Watch towed your ' + VT[v.t].n + ' off the road. It is in the impound yard', BLUE, 3.5); } };
G.towNow = () => { towT = 0; stepTow(0); };

/* ---------- your stable: call a mount ---------- */
const callMount = i => { const S = G.S, p = G.P[0], m = S.garage[i]; if (!m || !p) return; if (p.room) { G.msg('Step outside first', '#aaa', 2); return; }
  S.garage.splice(i, 1); const sp = G.nearestRoad(p.x, p.y, 180, 360) || G.free(p.x + 120, p.y, 'car'); const v = G.mkVeh(m.t, sp.x, sp.y, Math.atan2(p.y - sp.y, p.x - sp.x), { ai: 'come', col: m.col, up: m.up || {}, owned: 1 }); if (m.gear) v.gear = m.gear; v.comeT = 12;
  G.tone('triangle', 1200, 0, .12, .05); G.tone('triangle', 1500, .14, .18, .05); G.msg('🎶 You whistle. Your ' + VT[m.t].n + ' trots over', '#7fbf5a', 2.5); return v; };
G.callMount = callMount;
const stepCome = dt => { const p = G.P[0]; if (!p) return; for (const v of G.vehs) { if (v.ai !== 'come') continue; v.comeT -= dt; const d = hyp(p.x - v.x, p.y - v.y);
    if (d < 70 || v.comeT <= 0 || G.P.some(q => q.veh === v)) { v.ai = 'park'; v.spd = 0; v.vx = v.vy = 0; if (v.comeT <= 0 && d > 70) { const f = G.free(p.x + 40, p.y + 30, 'car'); v.x = f.x; v.y = f.y; } continue; }
    try { G.aiDrive(v, p.x, p.y, dt, {}); v.spd = Math.min(v.spd, 170); } catch (e) { v.ai = 'park'; } } };

/* ---------- crew: one or two companions from groups that trust you ---------- */
const CR = [];
const crewG = g => { if (F[g] && F[g].human) return null; const C = D.CITIES[G.S.city]; return C.gangs.find(k => D.GANGS[k].kind === g) || Object.keys(D.GANGS).find(k => D.GANGS[k].kind === g); };
const spawnCrew = (e, i) => { const p = G.P[0]; if (!p || !G.M) return; const f = G.free(p.x - 40 - i * 24, p.y + 30, 'foot'); const gid = crewG(e.g);
  const q = G.mkCiv(f.x, f.y, Object.assign({ spd: 0 }, gid ? { gang: gid } : { shirt: F[e.g].col })); q.goto = { x: f.x, y: f.y }; q.pt = 999; q.crew = e; q.uv = 0; CR.push(q); return q; };
function spawnCrewAll() { CR.length = 0; for (const [i, e] of (G.S && G.S.crew || []).entries()) spawnCrew(e, i); }
G.crewHere = () => CR;
G.hireCrew = g => { const S = G.S, L = S.crew = S.crew || []; if (G.std(g) < 30) { G.msg('Only groups that trust you (Trusted) lend you a companion', '#aaa', 2.5); return false; } if (L.length >= 2) { G.msg('Two companions is the most. Send one home first (☰ → Stable & crew)', '#f08a24', 3); return false; }
  const names = D.CREW[g] || ['A friend'], n = names.find(x => !L.some(e => e.n === x)) || names[0]; if (L.some(e => e.g === g && e.n === n)) { G.msg(n + ' is already with you', '#aaa', 2); return false; }
  if (!pay(D.CREW_FEE)) return false; const e = { g, n }; L.push(e); spawnCrew(e, L.length - 1); G.msg(F[g].crest + ' ' + n + ' joins your crew', '#7fbf5a', 3); if (G.set.autosave) G.save(true); return e; };
G.dismissCrew = i => { const S = G.S, e = (S.crew || [])[i]; if (!e) return; S.crew.splice(i, 1); const q = CR.find(q => q.crew === e); if (q) { const k = G.crit.indexOf(q); if (k >= 0) G.crit.splice(k, 1); CR.splice(CR.indexOf(q), 1); } G.msg(e.n + ' heads home', '#aaa', 2); };
G.crewRow = g => { const S = G.S, L = S.crew || [], on = G.std(g) >= 30, n = (D.CREW[g] || ['A friend']).find(x => !L.some(e => e.n === x)) || (D.CREW[g] || [''])[0];
  return `<div class="gear${on ? '' : ' off'}"><span>${on ? '🔓' : '🔒'} 🤝 Companion: ${esc(n)}</span>${on ? (L.length >= 2 ? '<em>crew full (2)</em>' : `<button class="b p" data-crew="${g}">Hire · ${fmt(D.CREW_FEE)}</button>`) : '<em>opens at Trusted</em>'}</div>`; };
const foes = () => G.actors.filter(a => !a.dead && (a.role === 'target' || a.role === 'ambush' || a.role === 'rampage' || a.beast || a.aggro && !(G.clanFriend && G.clanFriend(a))));
let crewT = 0;
const stepCrew = dt => { const S = G.S, p = G.P[0]; if (!S || !p || G.mode !== 'play' || G.two) return;
  const want = S.crew || []; for (const [i, e] of want.entries()) { const q = CR.find(q => q.crew === e); if (!q || !G.crit.includes(q)) { if (q) CR.splice(CR.indexOf(q), 1); if (!p.room && (crewT -= dt) <= 0) { crewT = 4; spawnCrew(e, i); } } }
  if (p.room) return; const E = foes().filter(a => hyp(a.x - p.x, a.y - p.y) < 420), tg = p.veh || p;
  CR.forEach((q, i) => { if (!G.crit.includes(q)) return; let tx, ty, e = null, ed = 1e9;
    for (const o of E) { const d = hyp(o.x - q.x, o.y - q.y); if (d < ed) { ed = d; e = o; } }
    if (e && ed < 300) { tx = e.x; ty = e.y; } else { const a = (p.ang || 0) + Math.PI + (i ? .6 : -.6); tx = tg.x + Math.cos(a) * 46; ty = tg.y + Math.sin(a) * 46; }
    const d = hyp(tx - q.x, ty - q.y);
    if (hyp(tg.x - q.x, tg.y - q.y) > 650) { const f = G.free(tg.x - 40 - i * 20, tg.y + 30, 'foot'); q.x = f.x; q.y = f.y; }
    else if (d > (e ? 26 : 14)) { const sp = Math.min(d, (e ? 190 : 175) * dt), an = Math.atan2(ty - q.y, tx - q.x), nx = q.x + Math.cos(an) * sp, ny = q.y + Math.sin(an) * sp; q.ang = an; q.step = (q.step || 0) + dt * 12; if (!G.solid(nx, ny, 'foot')) { q.x = nx; q.y = ny; } else if (!G.solid(nx, q.y, 'foot')) q.x = nx; else if (!G.solid(q.x, ny, 'foot')) q.y = ny; }
    else if (e && (q.acd = (q.acd || 0) - dt) <= 0) { q.acd = .8; G.hurtActor(e, 20, 'ally', Math.atan2(e.y - q.y, e.x - q.x)); G.text(q, 'Hah!', '#bfe8a0'); }
    q.goto = { x: q.x, y: q.y }; q.tx = Math.floor(q.x / TS); q.ty = Math.floor(q.y / TS); }); };

/* ---------- each frame ---------- */
const _up = G.update; G.update = dt => { _up(dt); if (G.mode !== 'play') return; stepTow(dt); stepCome(dt); stepCrew(dt); };
/* the rumour: after your first quest in a realm */
const _cm = G.completeMission; G.completeMission = () => { _cm(); const S = G.S; if (!G.mission && HIDE && !heardRumour() && (S.doneCity[S.city] || 0) >= 1) hearRumour(true); };
/* the tavern keeper knows the rumour too */
const _mk2 = G.mkRoom; G.mkRoom = (k, pl) => { const r = _mk2(k, pl); if (k === 'diner' && HIDE) r.spots.push({ x: 420, y: 300, r: 34, label: '🗝 Rumours', get sub() { return hideFound() ? 'You found ' + HIDE.H.n : 'Ask about secret places'; }, act: p => { hearRumour(false); G.msg('Bess: "' + HIDE.H.rumour + '"', KEY, 6); if (!hideFound()) G.pin = { x: HIDE.x, y: HIDE.y, label: '🗝 ' + HIDE.H.look + ' (rumour)', col: KEY }; } }); return r; };

/* ---------- drawing outside: the yard, the keeper, the chest, the hideout's way in, crew names ---------- */
const drawWell = (c, x, y, t, hot) => { c.save(); c.translate(x, y); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(4, 5, 17, 9, 0, 0, 7); c.fill(); c.fillStyle = '#9a9282'; c.beginPath(); c.arc(0, 0, 15, 0, 7); c.fill(); c.strokeStyle = '#4a4438'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#1e1a16'; c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill();
  c.strokeStyle = '#5a3a1e'; c.lineWidth = 3; c.beginPath(); c.moveTo(-15, -4); c.lineTo(15, -4); c.stroke(); c.fillStyle = '#7a5232'; c.fillRect(-3, -8, 6, 8); if (hot) { c.globalAlpha = .5 + .3 * Math.sin(t * 4); c.fillStyle = KEY; c.font = '12px sans-serif'; c.textAlign = 'center'; c.fillText('🗝', 0, 4); } c.restore(); };
const drawShelf = (c, x, y, t, hot) => { c.save(); c.translate(x, y); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-16, -2, 36, 10); c.fillStyle = '#6a4424'; c.fillRect(-18, -14, 36, 14); c.strokeStyle = '#2a1a0c'; c.lineWidth = 1.2; c.strokeRect(-18, -14, 36, 14);
  const cols = ['#a8323a', '#2f5a8a', '#3f7a3a', '#d8a83a', '#6a3a7a', '#efe6d2']; for (let i = 0; i < 10; i++) { c.fillStyle = cols[(i * 7 + (x | 0)) % cols.length]; c.fillRect(-16 + i * 3.4, -12, 2.6, 10); } if (hot) { c.globalAlpha = .5 + .3 * Math.sin(t * 4); c.fillStyle = KEY; c.font = '11px sans-serif'; c.textAlign = 'center'; c.fillText('🗝', 0, -18); } c.restore(); };
const drawHay = (c, x, y, t, hot) => { c.save(); c.translate(x, y); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(4, 6, 22, 10, 0, 0, 7); c.fill(); c.fillStyle = '#4a301a'; for (const s of [-1, 1]) c.fillRect(-10, s * 12 - 2, 20, 4); c.fillStyle = '#8a5d34'; c.fillRect(-20, -10, 40, 20); c.strokeStyle = '#3a2414'; c.lineWidth = 1.2; c.strokeRect(-20, -10, 40, 20);
  c.fillStyle = '#e0bf5a'; c.beginPath(); c.ellipse(0, 0, 18, 9, 0, 0, 7); c.fill(); c.strokeStyle = '#b8963a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-14 + i * 5, -6); c.lineTo(-11 + i * 5, 6); c.stroke(); } c.strokeStyle = '#5a3a1e'; c.lineWidth = 2; c.beginPath(); c.moveTo(20, 0); c.lineTo(34, -3); c.moveTo(20, 4); c.lineTo(34, 7); c.stroke(); if (hot) { c.globalAlpha = .5 + .3 * Math.sin(t * 4); c.fillStyle = KEY; c.font = '12px sans-serif'; c.textAlign = 'center'; c.fillText('🗝', 0, 4); } c.restore(); };
const _pr = G.drawProps; G.drawProps = (c, vis, t) => { _pr && _pr(c, vis, t); const p = G.P[0];
  if (YARD && vis({ x: YARD.x + YARD.w / 2, y: YARD.y + YARD.h / 2 }, 260)) { const Y = YARD, gx = Y.x + Y.w / 2;
    c.save(); c.strokeStyle = '#5a3a1e'; c.lineWidth = 3; c.setLineDash([]); c.beginPath(); c.moveTo(gx - 26, Y.y + Y.h); c.lineTo(Y.x, Y.y + Y.h); c.lineTo(Y.x, Y.y); c.lineTo(Y.x + Y.w, Y.y); c.lineTo(Y.x + Y.w, Y.y + Y.h); c.lineTo(gx + 26, Y.y + Y.h); c.stroke();
    c.fillStyle = '#3a2414'; for (let x = Y.x; x <= Y.x + Y.w; x += 20) for (const y of [Y.y, Y.y + Y.h]) if (y === Y.y || Math.abs(x - gx) > 26) c.fillRect(x - 2, y - 2, 4, 4); for (let y = Y.y; y <= Y.y + Y.h; y += 20) { c.fillRect(Y.x - 2, y - 2, 4, 4); c.fillRect(Y.x + Y.w - 2, y - 2, 4, 4); }
    c.restore(); TC.drawPerson(c, gx + 30, Y.y + Y.h + 22, -Math.PI / 2, 0, { shirt: '#2f4a8a', tabard: '#2f4a8a', hat: 'helm', skin: '#d8b090', sc: 1.15 });
    const ch = chestAt(), I = imp(); if (I.w) { c.save(); c.translate(ch.x, ch.y); c.fillStyle = '#6a4424'; c.fillRect(-11, -7, 22, 14); c.strokeStyle = '#2a1a0c'; c.strokeRect(-11, -7, 22, 14); c.fillStyle = '#d8a83a'; c.fillRect(-11, -1, 22, 2); c.fillRect(-2, -3, 4, 5); c.restore(); }
    if (p && hyp(p.x - gx, p.y - (Y.y + Y.h)) < 300) G.label('⚖️ WATCH IMPOUND' + (impEmpty(I) ? '' : ' · YOUR THINGS ARE HERE'), gx, Y.y - 14, BLUE, 'rgba(10,10,14,.9)', 10); }
  if (HIDE && vis(HIDE, 60)) { const hot = heardRumour(), fn = HIDE.H.door === 'well' ? drawWell : HIDE.H.door === 'bookcase' ? drawShelf : drawHay; fn(c, HIDE.x, HIDE.y, t, hot);
    if (hot && p && hyp(p.x - HIDE.x, p.y - HIDE.y) < 220) G.label(hideFound() ? '🗝 YOUR SECRET HIDEOUT' : '🗝 ' + HIDE.H.look.toUpperCase() + '?', HIDE.x, HIDE.y - 34, KEY, 'rgba(10,10,14,.9)', 10); }
  for (const q of CR) { if (!vis(q, 60) || !p || hyp(q.x - p.x, q.y - p.y) > 200) continue; const e = q.crew; G.label(F[e.g].crest + ' ' + e.n, q.x, q.y - 26, F[e.g].col, 'rgba(10,10,14,.8)', 9); } };
const _mx = G.miniExtra; G.miniExtra = (c, dot, t, sc, p) => { _mx && _mx(c, dot, t, sc, p); if (hideFound() && HIDE) dot(HIDE, KEY, 3.2); if (YARD && !impEmpty(imp())) dot({ x: YARD.x + YARD.w / 2, y: YARD.y + YARD.h / 2 }, BLUE, 3.2); };
const _mi = G.mapIcons; G.mapIcons = () => { const L = _mi();
  if (YARD) L.push({ cat: 'shops', x: YARD.x + YARD.w / 2, y: YARD.y + YARD.h, ic: '⚖️', label: 'Watch impound yard', desc: impEmpty(imp()) ? 'Nothing of yours here.' : 'Your things are here: pay the keeper, or sneak them out.', col: BLUE, imp: impEmpty(imp()) ? 0 : 1 });
  /* hideouts stay hidden on the map until you have found them */
  if (HIDE && hideFound()) L.push({ cat: 'home', x: HIDE.x, y: HIDE.y, ic: '🗝', label: HIDE.H.n + ' (your secret hideout)', desc: 'Save, rest, stable mounts, hide from the Watch.', col: KEY, imp: 1 });
  return L; };

/* ---------- ☰ → Stable & crew ---------- */
ui.stable = () => { const S = G.S, C = D.CITIES[S.city], p = G.P[0];
  const mix = [...new Set((C.D.cars || []).concat(C.D.traffic || []))].filter(t => VT[t] && !VT[t].water).map(t => (VT[t].emo || '') + ' ' + VT[t].n);
  const I = imp(); let h = `<h2>🐴 Stable &amp; crew</h2><p class="sub">Mounts of ${esc(C.n)}: ${esc(mix.slice(0, 7).join(', '))}</p>`;
  h += `<h3 class="ql-h">Your stable <small>${S.garage.length} of 4 stalls</small></h3>` + (S.garage.length ? S.garage.map((m, i) => `<div class="ql-it"><span class="ql-ic">${VT[m.t].emo || '🐎'}</span><span class="ql-tx"><b>${esc(VT[m.t].n)} <span class="sw" style="background:${m.col};vertical-align:middle;width:14px;height:14px;display:inline-block;border-radius:50%"></span></b><small>In your stable · it comes when you whistle</small></span><button class="b p ql-go" data-call="${i}">Call</button></div>`).join('') : '<p class="sub">Empty. Ride a mount into your hideout to keep it, then call it from anywhere.</p>');
  h += `<h3 class="ql-h">Your crew <small>${(S.crew || []).length} of 2</small></h3>` + ((S.crew || []).length ? S.crew.map((e, i) => `<div class="ql-it" style="border-left-color:${F[e.g].col}"><span class="ql-ic">${F[e.g].crest}</span><span class="ql-tx"><b>${esc(e.n)}</b><small>${esc(F[e.g].n)} · follows you and fights beside you</small></span><button class="b r ql-go" data-dis="${i}">Send home</button></div>`).join('') : '<p class="sub">Nobody yet. A group that trusts you (Trusted) lends you a companion at its post or halls, for ' + fmt(D.CREW_FEE) + ' gold.</p>');
  h += `<h3 class="ql-h">Hideout and impound</h3>` + `<div class="ql-it" style="border-left-color:${KEY}"><span class="ql-ic">🗝</span><span class="ql-tx"><b>${hideFound() ? esc(HIDE.H.n) : heardRumour() ? 'A rumour' : 'Somewhere in ' + esc(C.n)}</b><small>${hideFound() ? 'Your secret hideout · ' + M5(hyp(HIDE.x - p.x, HIDE.y - p.y)) + ' m' : heardRumour() ? esc(HIDE.H.rumour) : 'Finish a quest here, or ask at the tavern, to hear where.'}</small></span>${heardRumour() ? '<button class="b p ql-go" data-show="hide">Show me</button>' : ''}</div>`
    + `<div class="ql-it" style="border-left-color:${BLUE}"><span class="ql-ic">⚖️</span><span class="ql-tx"><b>Impound yard</b><small>${impEmpty(I) ? 'Nothing of yours here' : esc([I.w ? 'your arms' : '', ...I.mounts.map(m => VT[m.t].n)].filter(Boolean).join(', '))}</small></span>${YARD ? '<button class="b p ql-go" data-show="yard">Show me</button>' : ''}</div>`;
  h += '<div class="row"><button class="b" id="stBk">◀ Back</button><button class="b p" id="stCl">Close</button></div>';
  ui.dismissable = 1; ui.open(h); const card = $('mcard'), on = (sel, fn) => card.querySelectorAll(sel).forEach(el => el.onclick = e => { e.stopPropagation(); G.audio(); fn(el); });
  on('[data-call]', el => { ui.close(); callMount(+el.dataset.call); }); on('[data-dis]', el => { G.dismissCrew(+el.dataset.dis); ui.stable(); });
  on('[data-show="hide"]', () => G.showMe(HIDE, '🗝 ' + (hideFound() ? HIDE.H.n : HIDE.H.look), KEY)); on('[data-show="yard"]', () => G.showMe({ x: YARD.x + YARD.w / 2, y: YARD.y + YARD.h + 24 }, 'The impound yard', BLUE));
  on('#stBk', () => ui.drawer()); on('#stCl', () => ui.close()); };
const _dr = ui.drawer; ui.drawer = page => { _dr(page); if (page) return; const gr = $('mcard').querySelector('.grid'); if (!gr) return; const S = G.S;
  const b = document.createElement('button'); b.className = 'tile'; b.innerHTML = `<span class="t">🐴 Stable &amp; crew</span><span class="d">${S.garage.length} mount${S.garage.length === 1 ? '' : 's'} to call · ${(S.crew || []).length} companion${(S.crew || []).length === 1 ? '' : 's'}</span><span class="k">${hideFound() ? '🗝 Hideout found' : heardRumour() ? '🗝 A rumour to follow' : 'Hideout: not found yet'}</span>`;
  b.onclick = e => { e.stopPropagation(); G.audio(); ui.stable(); }; gr.insertBefore(b, gr.children[1] || null); };
const css = document.createElement('style'); css.textContent = `.jlg .tile{min-height:0;padding:11px 14px;gap:3px}.jlg .tile.off{opacity:.45}.jlg .tile .t{font-size:17px}`; document.head.appendChild(css);
})();
