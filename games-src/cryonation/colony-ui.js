/* CryoNation: the Colony game's screen. The planet seen from above (colony-map.js): the colony and its cryo vault in
 * the middle, the work sites out on the ice, and every colonist a little figure who walks out along the trails to where
 * they were sent, works there, and walks home. Tap a site (or drag people onto it) to send them. The score strip, the
 * Aether gauge, and a panel that always says whose step it is and what you can do. Bots take their steps one beat at a
 * time; their people walk too, and a speed control keeps watching from dragging. What happens is told one caption at
 * a time over the map; dice roll at the site; disasters, finds and the Overbuild happen on the map, with a card in the
 * panel. The UI only reads the state and sends actions through CN.colony.apply; walking is presentation only. Hidden
 * things (the deck, the danger ANGEL can't see, the next planet card it holds back) are never shown. */
(function (G) {
  'use strict';
  const CN = G.CN, C = CN.colony, X = G.CN_DATA.colony, CM = G.ColonyMap, Snd = G.CNSound, GS = G.GameSave;
  const SITES = CM.SITES;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const qs = new URLSearchParams(location.search);
  const TEST = qs.get('test') === '1';
  const FACS = C.FACS, FX = X.factions;
  const col = f => FX[f] ? FX[f].color : '#9aa3ab', fn = f => FX[f] ? FX[f].short : 'nobody';
  const U = G.__cy = { st: null, ended: false, mq: [], modal: null, timer: 0, pick: { units: [], soldiers: 0, garrison: 0 }, selM: null, selSite: null, laser: 0, flash: 0, guide: null, speed: 1, fac: 'midsole', last: null, postEng: null,
    beats: [], beat: null, caps: [], cap: null, mfx: [], tok: {}, cam: { x: CM.W / 2, y: CM.H / 2, z: 1 }, crowd: new CM.Crowd(), botAt: 0 };
  try { const sp = +localStorage.getItem('cn:speed'); U.speed = [1, 2, 4].indexOf(sp) >= 0 ? sp : localStorage.getItem('cn:fast') === '1' ? 2 : 1; } catch (e) { /* storage blocked */ }
  Object.defineProperty(U, 'fast', { get: () => U.speed > 1, set: v => { U.speed = v ? 4 : 1; } }); // the tests' old switch
  const onShelf = /\/games\//.test(location.pathname);
  const PHASE = { missions: 'Missions are dealt', wake: 'Colonists wake', assign: 'Colonists are assigned', build: 'Building', personnel: 'Engineers and soldiers', place: 'Sending people out', resolve: 'Missions resolve', laser: 'The laser', planet: 'The planet answers' };
  const STEP_CZAR = { slot: 'mission', wake: 'provisioner', give: 'warden', works: 'warden', build: 'architect', soldiers: 'security', purge: 'overseer', casualty: 'mission', reward: 'mission', stabilize: 'hole', laser: 'hole', power: 'grid', penalty: 'aether' };
  const stepCzar = s => s.k === 'approve' ? (s.what === 'tech' ? 'aether' : 'grid') : STEP_CZAR[s.k];
  const ITEM = k => X.items[k].icon;
  const me = () => U.st.player;
  const mine = s => s && s.who === me();
  const siteOf = m => C.mdef(m.def).site;
  const WORKS = { food: 'food', salvage: 'salvage', training: 'training' };
  const now = () => performance.now() / 1000;

  // ---------- the map: camera, pan and zoom ----------
  const cv = $('cv'), g = cv.getContext('2d');
  const V = { sw: 0, sh: 0, dpr: 1, fit: 1, sc: 1, ox: 0, oy: 0, layerScale: 1 };
  U.V = V;
  function resize() {
    const r = $('stage').getBoundingClientRect(); V.dpr = Math.min(2, G.devicePixelRatio || 1);
    V.sw = Math.round(r.width); V.sh = Math.round(r.height);
    if (!V.sw || !V.sh) return;
    cv.width = Math.round(V.sw * V.dpr); cv.height = Math.round(V.sh * V.dpr);
    V.fit = Math.min(V.sw / CM.W, V.sh / CM.H);
    V.layerScale = Math.min(1.6, Math.max(0.5, Math.round(V.fit * V.dpr * 30) / 10));
    camClamp(); U.chipKey = null; renderChips();
  }
  function camClamp() {
    const c = U.cam; c.z = clamp(c.z, 1, 4); V.sc = V.fit * c.z;
    const hw = V.sw / 2 / V.sc, hh = V.sh / 2 / V.sc;
    c.x = CM.W <= 2 * hw ? CM.W / 2 : clamp(c.x, hw, CM.W - hw);
    c.y = CM.H <= 2 * hh ? CM.H / 2 : clamp(c.y, hh, CM.H - hh);
    V.ox = V.sw / 2 - c.x * V.sc; V.oy = V.sh / 2 - c.y * V.sc;
    U.camMoved = true;
  }
  const toScreen = p => ({ x: V.ox + p.x * V.sc, y: V.oy + p.y * V.sc });
  const toWorld = (x, y) => ({ x: (x - V.ox) / V.sc, y: (y - V.oy) / V.sc });
  U.toScreen = toScreen;
  function zoomAt(sx, sy, z) { const w = toWorld(sx, sy); U.cam.z = clamp(z, 1, 4); V.sc = V.fit * U.cam.z; U.cam.x = w.x - (sx - V.sw / 2) / V.sc; U.cam.y = w.y - (sy - V.sh / 2) / V.sc; U.camGoal = null; camClamp(); }
  function camHome() { U.camGoal = { x: CM.W / 2, y: CM.H / 2, z: 1 }; }
  // bring a site into view if it is off screen (dice, a disaster): never moves a camera the player can already see by
  function camShow(site) {
    const p = SITES[site]; if (!p || U.cam.z <= 1.01) return;
    const s = toScreen(p); if (s.x > 40 && s.x < V.sw - 40 && s.y > 50 && s.y < V.sh - 30) return;
    U.camGoal = { x: p.x, y: p.y, z: U.cam.z };
  }
  // pointer: one finger pans, two pinch; a tap without a drag picks the site under it; the wheel zooms
  const ptrs = {}; let gest = null;
  const stage = $('stage');
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest && e.target.closest('#mapCtl,#diceAt')) return;
    ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    const ids = Object.keys(ptrs);
    if (ids.length === 1) gest = { kind: 'pan', x0: e.clientX, y0: e.clientY, cx: U.cam.x, cy: U.cam.y, moved: false, id: e.pointerId };
    else if (ids.length === 2) { const [a, b] = ids.map(i => ptrs[i]); gest = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), z0: U.cam.z, moved: true }; }
  });
  stage.addEventListener('pointermove', e => {
    if (!ptrs[e.pointerId] || !gest) return;
    ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (gest.kind === 'pan' && e.pointerId === gest.id) {
      const dx = e.clientX - gest.x0, dy = e.clientY - gest.y0;
      if (!gest.moved && Math.hypot(dx, dy) > 8) { gest.moved = true; try { stage.setPointerCapture(e.pointerId); } catch (er) { /* gone */ } }
      if (gest.moved) { U.camGoal = null; U.cam.x = gest.cx - dx / V.sc; U.cam.y = gest.cy - dy / V.sc; camClamp(); }
    } else if (gest.kind === 'pinch') {
      const ids = Object.keys(ptrs); if (ids.length < 2) return;
      const [a, b] = ids.map(i => ptrs[i]), d = Math.hypot(a.x - b.x, a.y - b.y), r = stage.getBoundingClientRect();
      zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, gest.z0 * d / Math.max(20, gest.d0));
    }
  });
  const endPtr = e => {
    const had = ptrs[e.pointerId]; delete ptrs[e.pointerId];
    if (!had || !gest) return;
    if (gest.moved) { U.noClickUntil = now() + 0.25; }
    else if (gest.kind === 'pan' && e.type === 'pointerup' && e.target === cv) { const r = stage.getBoundingClientRect(); const w = toWorld(e.clientX - r.left, e.clientY - r.top); const s = siteAt(w); if (s) siteTap(s); }
    if (!Object.keys(ptrs).length) gest = null;
  };
  stage.addEventListener('pointerup', endPtr); stage.addEventListener('pointercancel', endPtr);
  stage.addEventListener('wheel', e => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, U.cam.z * (e.deltaY < 0 ? 1.18 : 1 / 1.18)); }, { passive: false });
  // the site under a point of the map (generous: a finger is wide)
  function siteAt(w) {
    let best = null, bd = 1e9;
    for (const k of Object.keys(SITES)) {
      const p = SITES[k]; if (p.kind === 'level' && (U.cam.z < 2.2 || !U.st || p.level > U.st.hole.depth)) continue;
      const d = Math.hypot(w.x - p.x, w.y - p.y), reach = Math.max(p.kind === 'level' ? 20 : p.r, 24 / V.sc);
      if (d < reach && d / reach < bd) { bd = d / reach; best = k; }
    }
    return best;
  }

  // ---------- the people: every colonist and soldier as a figure, placed from the state ----------
  function targets(st) {
    const groups = {}, out = [];
    const put = (key, kind, colr, ring, place, anchor, act, opt) => {
      const gk = place + '|' + Math.round(anchor.x) + ',' + Math.round(anchor.y);
      const grp = groups[gk] || (groups[gk] = { anchor, items: [], spread: (opt && opt.spread) || 15 });
      grp.items.push(Object.assign({ key, kind, col: colr, ring, place, act }, opt || {}));
    };
    const bpos = {}; st.buildings.forEach((b, i) => { bpos[b.iid] = CM.domePos(i); });
    const out2 = (f, r) => { const q = CM.QUARTERS[f], a = Math.atan2(q.y - SITES.colony.y, q.x - SITES.colony.x); return { x: SITES.colony.x + Math.cos(a + (r || 0)) * 150, y: SITES.colony.y + Math.sin(a + (r || 0)) * 150 }; };
    for (const id of Object.keys(st.col)) {
      const c = st.col[id]; if (c.state === 'deck' || c.state === 'dead' || c.state === 'enlisted') continue;
      const hold = c.holder || c.fac, colr = col(hold), ring = c.holder && c.holder !== c.fac ? col(c.fac) : null;
      const kind = c.role === 'engineer' ? 'engineer' : c.role === 'soldier' ? 'soldier' : 'miner';
      if (c.state === 'woken') put(id, kind, col(c.fac), null, 'colony', CM.SPOTS.plaza, 'idle', { from: CM.SPOTS.vault, spread: 13 });
      else if (c.state === 'hand') put(id, kind, colr, ring, 'colony', CM.QUARTERS[hold], 'idle', { spread: 13 });
      else if (c.state === 'settled') put(id, kind, colr, ring, 'colony', out2(hold), 'idle', { small: true, spread: 12 });
      else if (c.state === 'posted') put(id, kind, colr, ring, 'colony', bpos[c.at] || CM.SPOTS.plaza, 'work', { spread: 9 });
      else if (c.state === 'hospital') put(id, kind, colr, ring, 'colony', CM.SPOTS.hospital, 'heal', { hurt: true, spread: 16 });
      else if (c.state === 'works') put(id, kind, colr, ring, c.at, SITES[c.at], 'work', { spread: 17 });
      else if (c.state === 'mission') { const m = st.missions[c.at], site = m ? siteOf(m) : 'colony'; put(id, kind, colr, ring, site, m ? SITES[site] : CM.SPOTS.plaza, 'work', { spread: 15 }); }
    }
    // soldiers are counts in the rules; here they are people too, up to 8 at a place
    const tokens = (prefix, locs, colr) => {
      const want = {}; for (const l of locs) want[l.id] = Math.min(8, l.n);
      const prev = U.tok[prefix] || {}, next = {}, have = {};
      for (const k of Object.keys(prev)) { const id = prev[k]; if ((want[id] || 0) > (have[id] || 0)) { next[k] = id; have[id] = (have[id] || 0) + 1; } }
      const free = Object.keys(prev).filter(k => next[k] === undefined).map(Number).sort((a, b) => a - b); let n = 0;
      for (const l of locs) while ((have[l.id] || 0) < want[l.id]) { let k = free.length ? free.shift() : null; if (k == null) { while (next[n] !== undefined || prev[n] !== undefined) n++; k = n++; } next[k] = l.id; have[l.id] = (have[l.id] || 0) + 1; }
      U.tok[prefix] = next;
      for (const k of Object.keys(next)) { const l = locs.find(x => x.id === next[k]); put(prefix + k, 'soldier', colr, null, l.place, l.anchor, l.act, { spread: l.spread || 15 }); }
    };
    const missionLocs = key => { const L = []; for (const f of FACS) { const iid = st.slots[f], m = iid && st.missions[iid]; if (!m) continue; const n = key === 'garrison' ? m.garrison : m.soldiers[key] || 0; if (n) L.push({ id: m.iid, n, place: siteOf(m), anchor: SITES[siteOf(m)], act: 'guard' }); } return L; };
    for (const f of FACS) tokens('S' + f + '-', missionLocs(f).concat([{ id: 'home', n: st.f[f].soldiers, place: 'colony', anchor: out2(f, f === 'crown' || f === 'warrens' ? 0.32 : -0.32), act: 'guard', spread: 11 }]), col(f));
    tokens('G-', missionLocs('garrison').concat([{ id: 'home', n: st.garrison, place: 'colony', anchor: CM.SPOTS.garrison, act: 'guard', spread: 12 }]), '#a9b4c0');
    for (const gk of Object.keys(groups)) { const grp = groups[gk]; grp.items.sort((a, b) => a.key < b.key ? -1 : 1); grp.items.forEach((it, i) => { it.spot = CM.spotAt(grp.anchor, i, grp.items.length, grp.spread); out.push(it); }); }
    return out;
  }
  U.targets = targets;
  function syncCrowd(instant) { if (U.st) U.crowd.sync(targets(U.st), instant); }

  // ---------- each frame ----------
  function frameState(t, st) {
    const glassed = {}, moods = {};
    for (const p of X.places) { const m = C.mood(st, p.id); moods[p.id] = m; glassed[p.id] = m === 'glassed'; }
    const ob = st.world.overbuild, W = st.world;
    const terra = ob.struck ? 0 : ob.announced ? Math.min(1, (W.t - ob.announceAt) / (ob.strikeAt - ob.announceAt)) : 0;
    const frozen = {}; for (const f of FACS) frozen[f] = C.frozen(st, f);
    const lit = {};
    for (const id of Object.keys(st.col)) { const c = st.col[id]; if (c.state === 'works') lit[c.at] = true; else if (c.state === 'mission' && st.missions[c.at]) lit[siteOf(st.missions[c.at])] = true; }
    const hint = []; const s = st.step;
    if (s && mine(s) && s.k === 'place' && !U.selM) for (const m of C.openMissions(st)) if (hint.indexOf(siteOf(m)) < 0) hint.push(siteOf(m));
    if (s && mine(s) && s.k === 'works') hint.push('food', 'salvage', 'training');
    for (const k of guideFocus()) if (hint.indexOf(k) < 0) hint.push(k);
    return { time: t, depth: st.hole.depth, glassed, moods, aether: st.aether, terra, frozen, lit, hint, sel: U.selSite,
      obTarget: ob.revealed && !ob.struck ? C.obSite(ob) : null,
      buildings: st.buildings.map((b, i) => ({ pos: CM.domePos(i), on: C.bOn(st, b), ctl: C.controller(st, b), def: b.def, fresh: U.fresh && U.fresh[b.iid] })),
      crowd: U.crowd, fx: U.mfx, laser: U.laser, flash: U.flash, names: U.inked || [] };
  }
  let lastT = 0;
  function loop(ts) {
    const dt = Math.min(0.1, (ts - (lastT || ts)) / 1000); lastT = ts;
    try {
      if (U.st && $('title').style.display === 'none' && V.sw > 0) {
        const t = ts / 1000;
        U.laser = Math.max(0, U.laser - dt / 1.6); U.flash = Math.max(0, U.flash - dt / 1.4);
        if (U.camGoal) { const c = U.cam, gq = U.camGoal, k = Math.min(1, dt * 5); c.x += (gq.x - c.x) * k; c.y += (gq.y - c.y) * k; c.z += (gq.z - c.z) * k; if (Math.abs(gq.x - c.x) + Math.abs(gq.y - c.y) < 1 && Math.abs(gq.z - c.z) < 0.01) { c.x = gq.x; c.y = gq.y; c.z = gq.z; U.camGoal = null; } camClamp(); }
        U.crowd.step(dt, U.speed);
        U.mfx = U.mfx.filter(e => t - e.t0 < (e.dur || 2));
        CM.frame(g, V, frameState(t, U.st));
        if (U.camMoved) { U.camMoved = false; placeChips(); placeDice(); }
        tickBeats(t); tickBots(t);
      } else drawTitle(ts / 1000, dt);
    } catch (e) { console.error(e); }
    requestAnimationFrame(loop);
  }
  function addFx(type, site, dur, extra) { U.mfx.push(Object.assign({ type, site, t0: now(), dur: (dur || 2.4) / Math.sqrt(U.speed) }, extra || {})); }

  // ---------- site buttons: a tap target over each site, and its name tag (with what is on it) placed so none overlap ----------
  function siteInfo(st, k) {
    const p = SITES[k], open = C.openMissions(st), here = FACS.map(f => st.slots[f]).filter(Boolean).map(i => st.missions[i]).filter(m => k === 'hole' ? /^hole/.test(siteOf(m)) : siteOf(m) === k);
    const mood = X.places.find(x => x.id === k) ? C.mood(st, k) : 'calm';
    let sub = '';
    if (k === 'hole') sub = `${st.hole.depth} of ${st.hole.max} deep`;
    else if (WORKS[k] && k !== 'training') { const n = C.worksAt(st, k); sub = n ? `${n} at work` : ''; }
    const badges = here.map(m => { const t = C.threatShown(st, m), cr = C.crew(st, m), n = cr.civs.length + cr.soldiers, isOpen = open.indexOf(m) >= 0; return { iid: m.iid, fac: m.fac, text: `${k === 'hole' ? 'L' + C.levelOf(siteOf(m)) + ' ' : ''}⚔ ${t.deep ? '~' : ''}${t.lo}–${t.hi}`, n, open: isOpen }; });
    return { p, label: p.label, sub, badges, mood };
  }
  function renderChips() {
    const box = $('marks'), st = U.st; if (!st || !V.sw) { box.innerHTML = ''; return; }
    const placing = mine(st.step) && st.step.k === 'place', working = mine(st.step) && st.step.k === 'works';
    const keys = ['wreck', 'salvage', 'training', 'heliostat', 'spire', 'caves', 'colony', 'food', 'vents', 'hole'];
    let h = '';
    const tags = { generous: ' ✦', hostile: ' ⚠', closed: ' · shut', glassed: ' · glass' };
    const tight = V.sc < 0.42 * 1.0; U.inked = [];
    for (const k of keys) {
      const I = siteInfo(st, k), canSend = placing && I.badges.some(b => b.open), canWork = working && WORKS[k];
      const live = canSend || canWork;
      h += `<button class="hit${live ? ' live' : ''}${U.selSite === k ? ' sel' : ''}" data-site="${k}" aria-label="${esc(I.label)}"></button>`;
      // on a small map only places with something on them get a tag; the rest are named on the chart itself
      if (tight && !live && !I.badges.length && U.selSite !== k && k !== 'hole' && (I.mood === 'calm' || I.mood === 'glassed')) { U.inked.push(k); continue; }
      h += `<button class="tag${live ? ' live' : ''}${U.selSite === k ? ' sel' : ''} md-${I.mood}" data-site="${k}" data-tag="${k}"><span class="pill"><b>${esc(I.label)}${tags[I.mood] || ''}</b>${I.sub ? `<small>${esc(I.sub)}</small>` : ''}${I.badges.length ? `<span class="bds">${I.badges.map(b => `<i class="bd${b.open ? '' : ' off'}" style="--c:${col(b.fac)}">${esc(b.text)}${b.n ? ` <u>${b.n}</u>` : ''}</i>`).join('')}</span>` : ''}</span></button>`;
    }
    if (U.cam.z >= 2.2) for (let i = 1; i <= st.hole.depth; i++) h += `<button class="hit lvl" data-site="hole${i}" aria-label="Level ${i}"></button>`;
    const key = h + '|' + U.cam.z.toFixed(1) + '|' + V.sw + 'x' + V.sh;
    if (U.chipKey === key) return;
    U.chipKey = key; box.innerHTML = h; box.classList.toggle('tight', V.sc < 0.42);
    for (const b of box.querySelectorAll('[data-site]')) b.onclick = e => { e.stopPropagation(); if (now() < (U.noClickUntil || 0)) return; siteTap(b.dataset.site); };
    placeChips();
  }
  // where each name tag goes: under its site if there is room, else above, right or left; never on another tag or the controls
  function placeChips() {
    const box = $('marks'); if (!box.firstChild) return;
    const taken = [];
    for (const id of ['cap', 'mapCtl']) { const el = $(id); if (el && el.offsetParent && el.offsetWidth) taken.push({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }); }
    const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    // the tap targets over the sites first
    const offMap = s => s.x < -10 || s.y < -10 || s.x > V.sw + 10 || s.y > V.sh + 10; // zoomed in: places out of view have no tag
    for (const el of box.querySelectorAll('[data-site]')) el.style.display = offMap(toScreen(SITES[el.dataset.site])) ? 'none' : '';
    for (const el of box.querySelectorAll('.hit')) {
      const p = SITES[el.dataset.site], s = toScreen(p), lvl = p.kind === 'level';
      if (el.style.display === 'none') continue;
      const size = lvl ? 44 : clamp(p.r * 2 * V.sc * (p.kind === 'colony' || p.kind === 'hole' ? 0.85 : 1), 44, 200);
      el.style.width = el.style.height = size + 'px'; el.style.transform = `translate(${s.x - size / 2}px,${s.y - size / 2}px)`;
      if (!lvl) taken.push({ x: s.x - size / 2 + 6, y: s.y - size / 2 + 6, w: size - 12, h: size - 12, k: p.kind === 'colony' || p.kind === 'hole' ? 1.5 : 4 }); // a site and its people: cover them last of all
    }
    for (const k of U.inked || []) { const r = CM.nameBox(k, V.sc), a = toScreen(r); taken.push({ x: a.x, y: a.y, w: r.w * V.sc, h: r.h * V.sc, k: 3 }); }
    // keep the middle of every site clear, so a tap there always reaches the site
    for (const el of box.querySelectorAll('.hit:not(.lvl)')) { const s = toScreen(SITES[el.dataset.site]); taken.push({ x: s.x - 12, y: s.y - 12, w: 24, h: 24 }); }
    const tags = [...box.querySelectorAll('.tag')].filter(el => el.style.display !== 'none').sort((a, b) => (b.querySelectorAll('.bd').length - a.querySelectorAll('.bd').length));
    for (const el of tags) {
      const pill = el.firstChild, p = SITES[el.dataset.site], s = toScreen(p), w = pill.offsetWidth + 4, h = pill.offsetHeight + 4, rr = Math.max(14, p.r * V.sc * (p.kind === 'colony' || p.kind === 'hole' ? 0.8 : 0.85));
      const th = el.offsetHeight, tw = el.offsetWidth;
      const cands = [[s.x - w / 2, s.y + rr - 6], [s.x - w / 2, s.y - rr - h + 6], [s.x + rr - 4, s.y - h / 2], [s.x - rr - w + 4, s.y - h / 2], [s.x + rr * 0.5, s.y + rr * 0.5], [s.x - rr * 0.5 - w, s.y + rr * 0.5], [s.x + rr * 0.5, s.y - rr * 0.5 - h], [s.x - rr * 0.5 - w, s.y - rr * 0.5 - h], [s.x - w / 2, s.y + rr + 18], [s.x - w / 2, s.y - rr - h - 16], [s.x + rr + 24, s.y - h / 2], [s.x - rr - w - 24, s.y - h / 2], [s.x + rr, s.y + rr * 0.7], [s.x - rr - w, s.y + rr * 0.7], [s.x + rr, s.y - rr * 0.7 - h], [s.x - rr - w, s.y - rr * 0.7 - h]];
      const others = Object.keys(SITES).filter(k => SITES[k].kind !== 'level' && k !== el.dataset.site).map(k => toScreen(SITES[k]));
      let best = null, bo = 1e9;
      for (const [x0, y0] of cands) {
        const x = clamp(x0, 2, V.sw - w - 2), y = clamp(y0, 2, V.sh - h - 2), R = { x, y, w, h };
        let o = 0; for (const T of taken) if (hit(R, T)) o += (T.k || 1) * (Math.min(R.x + R.w, T.x + T.w) - Math.max(R.x, T.x)) * (Math.min(R.y + R.h, T.y + T.h) - Math.max(R.y, T.y)) / 12; // by area: a sliver costs little, sitting on top costs a lot
        o = o * 3 + Math.abs(x - x0) + Math.abs(y - y0);
        const tc = { x: x + w / 2, y: y + h / 2 }, dOwn = Math.hypot(tc.x - s.x, tc.y - s.y);
        o += dOwn * 0.4; if (others.some(q => Math.hypot(tc.x - q.x, tc.y - q.y) < dOwn * 0.8)) o += 400; // a name nearer another site than its own misleads
        if (o < bo) { bo = o; best = R; }
      }
      el.style.transform = `translate(${best.x + w / 2 - tw / 2}px,${best.y + h / 2 - th / 2}px)`; taken.push(best);
    }
  }
  U.placeChips = placeChips;

  // ---------- tapping a site ----------
  function missionsAt(st, k, openOnly) {
    const open = C.openMissions(st);
    return FACS.map(f => st.slots[f]).filter(Boolean).map(i => st.missions[i]).filter(m => (k === 'hole' ? /^hole/.test(siteOf(m)) : siteOf(m) === k) && (!openOnly || open.indexOf(m) >= 0));
  }
  U.missionsAt = (k, o) => missionsAt(U.st, k, o);
  function siteTap(k) {
    const st = U.st; if (!st) return;
    Snd.play('tap');
    if (U.cap && !U.caps.length) U.cap.until = 0; // tapping the map: the old line gives way
    if (/^hole\d$/.test(k)) { const ms = missionsAt(st, 'hole', true).filter(m => siteOf(m) === k); U.selSite = 'hole'; U.selM = ms.length ? ms[0].iid : null; afterSelect(); return; }
    U.selSite = U.selSite === k && !(mine(st.step) && (st.step.k === 'place' || st.step.k === 'works')) ? null : k;
    if (mine(st.step) && st.step.k === 'works' && WORKS[k]) { U.worksPick = k; render(); return; }
    if (k === 'colony' && !(mine(st.step) && st.step.k === 'place')) { U.selSite = null; render(); colonySheet(); return; }
    const ms = missionsAt(st, k, mine(st.step) && st.step.k === 'place');
    U.selM = ms.length === 1 ? ms[0].iid : null;
    afterSelect();
  }
  U.siteTap = siteTap;
  function afterSelect() {
    const st = U.st;
    if (U.selM && mine(st.step) && st.step.k === 'place' && !U.pick.units.length && !U.pick.soldiers && !U.pick.garrison) suggest(st.missions[U.selM]);
    if (U.selSite) camShow(U.selSite);
    render();
  }
  function selectMission(iid) { U.selM = iid; const m = U.st.missions[iid]; if (m) U.selSite = /^hole/.test(siteOf(m)) ? 'hole' : siteOf(m); Snd.play('tap'); afterSelect(); }
  // a first suggestion for a send, so a new player sees what to do; they can change it
  function suggest(m) {
    const st = U.st, d = C.mdef(m.def), cr = C.crew(st, m), hand = C.handOf(st, me());
    const pick = { units: [], soldiers: 0, garrison: 0 };
    const eng = hand.find(c => c.role === 'engineer' && c.spec === d.req.engineer);
    if (eng && !cr.met.engineer) pick.units.push(eng.id);
    else { const civs = hand.filter(c => c.role !== 'engineer'); for (const c of civs.slice(0, Math.max(1, Math.min(2, d.req.civilians - cr.civs.length)))) pick.units.push(c.id); }
    const t = C.threatShown(st, m);
    pick.soldiers = Math.min(st.f[me()].soldiers, Math.max(0, Math.ceil(t.mid / 3.5) - cr.soldiers));
    if (!pick.units.length && !pick.soldiers && hand.length) pick.units.push(hand[0].id);
    if (!pick.units.length && !pick.soldiers && st.f[me()].soldiers) pick.soldiers = 1;
    U.pick = pick;
  }
  // which sites the guided first round points at, step by step
  function guideFocus() {
    const st = U.st, s = st && st.step; if (!U.guide || !s) return [];
    const k = guideKey(s); if (!k || U.guide.seen[k] && !mine(s)) return [];
    switch (k) {
      case 'slot': return [siteOf(st.missions[s.mission])].map(x => /^hole/.test(x) ? 'hole' : x);
      case 'wake': case 'give': case 'build': case 'post': case 'purge': case 'power': case 'penalty': return ['colony'];
      case 'works': return ['food', 'salvage', 'training'];
      case 'laser': case 'stabilize': return ['hole'];
    }
    return [];
  }

  // ---------- the top bar ----------
  function renderTop() {
    const st = U.st;
    $('rndT').textContent = 'Round ' + st.round; $('phT').textContent = st.over ? 'The end' : PHASE[st.phase];
    const thr = X.aether.thresholds.find(t => t.at > st.aether);
    $('aethV').textContent = `${st.aether} / ${X.aether.collapseAt}${thr ? ` · ${$('aeth').offsetWidth < 330 ? 'next' : thr.name + ' at'} ${thr.at}` : ''}`;
    $('aethBar').style.width = Math.min(100, 100 * st.aether / X.aether.collapseAt) + '%';
    const who = st.step && st.step.who;
    $('facs').innerHTML = C.score(st).map(x => x.fac).sort((a, b) => FACS.indexOf(a) - FACS.indexOf(b)).map(f => {
      const seats = C.seatsOf(st, f).map(z => C.czarDef(z).icon).join('');
      return `<button class="fc${f === me() ? ' you' : ''}" data-f="${f}" style="color:${col(f)}"><span class="n">${f === me() ? '<span class="st">★ </span>' : ''}${esc(fn(f))}</span><span class="v" style="color:var(--ink)">${st.f[f].inf}</span><span class="z">${seats || '·'}</span>${who === f ? '<i class="turn"></i>' : ''}</button>`;
    }).join('');
    for (const b of $('facs').querySelectorAll('[data-f]')) b.onclick = () => influenceSheet(b.dataset.f);
  }

  // ---------- the panel: whose step, the last thing that happened, the Public Supply, then the step itself ----------
  function waitingText(s) {
    const st = U.st, w = s.who, z = stepCzar(s), title = z ? `${fn(w)}, the ${C.czarDef(z).name},` : fn(w);
    switch (s.k) {
      case 'slot': return `${title} is dealing ${esc(C.mdef(st.missions[s.mission].def).name)} to a faction's slot.`;
      case 'wake': return `${title} is deciding how many colonists to wake.`;
      case 'give': return `${title} is choosing who goes to ${fn(s.fac)}.`;
      case 'works': return `${title} is sending the rest to Public Works.`;
      case 'build': return `${title} is looking at three buildings.`;
      case 'approve': return s.what === 'tech' ? `${title} is deciding whether to allow a ${esc(C.bdef(s.id).name)}.` : `${title} is deciding whether to power the laser.`;
      case 'post': return `${fn(w)} is posting engineers and playing Soldier cards.`;
      case 'soldiers': return `${title} is deciding whether ${fn(s.fac)} may raise soldiers.`;
      case 'purge': return `${title} may pull one engineer off a shared building.`;
      case 'place': return `${fn(w)} is choosing where to send people.`;
      case 'casualty': return `${title} is choosing who gets hurt.`;
      case 'reward': return `${title} is handing out the reward.`;
      case 'stabilize': return `${title} is deciding whether to shore up the Hole.`;
      case 'laser': return `${title} is deciding whether to fire the laser.`;
      case 'power': return `${title} must shut something down: power is short.`;
      case 'penalty': return `${title} is deciding who pays for the disaster.`;
    }
    return '';
  }
  function renderNow() {
    const st = U.st, s = st.step, S = st.supply;
    const fc = st.planet.forecast, card = fc && fc.card ? X.planet.cards.find(c => c.id === fc.card) : null;
    U.foreText = card ? card.name + (card.mood === 'fight' ? ' ⚠' : card.mood === 'help' ? ' ✦' : '') : 'calm';
    const who = s && s.who;
    $('nowPh').innerHTML = `<b>${esc(st.over ? 'The colony is done' : PHASE[st.phase])}</b>${who ? `<span class="who" style="background:${col(who)}">${who === me() ? 'You' : esc(fn(who))}</span>` : ''}<span class="fore">${innerWidth < 500 ? 'Forecast' : 'ANGEL forecasts'}: <b>${esc(U.foreText || 'calm')}</b></span>`;
    $('nowLast').textContent = U.last ? U.last.text : '';
    $('supV').innerHTML = `<span>Supply</span><span>${ITEM('food')} <b>${S.food}</b></span><span>${ITEM('scrap')} <b>${S.scrap}</b></span><span>${ITEM('ore')} <b>${S.ore}</b></span><span>${ITEM('energy')} <b>${S.energy}</b></span><span>${ITEM('refined')} <b>${S.refined}</b></span><span>🛡 <b>${st.garrison}</b></span>`;
    const F = C.foodForecast(st); $('supV').title = `Food: +${F.make} made, ${F.eat} eaten a round`;
  }
  function render() {
    if (!U.st) return;
    const s0 = U.st.step, gk0 = s0 && guideKey(s0), guiding = U.guide && gk0 && X.guide[gk0] && !U.guide.seen[gk0];
    document.getElementById('app').className = U.beat && U.beat.card ? 'dec' : mine(s0) ? (s0.k === 'place' ? 'plc' : 'dec') : guiding ? 'dec' : '';
    renderTop(); renderNow(); renderBody(); renderChips();
    $('spd').textContent = U.speed + '×';
  }
  U.render = render;
  const guideNote = (k, waitBtn) => `<div class="guide">${esc(X.guide[k].replace('{you}', FX[me()].name).replace('{czar}', ''))}${waitBtn ? '<div><button class="btn" id="gNext">Next</button></div>' : ''}</div>`;
  function guideKey(s) { return s.k === 'approve' ? null : s.k === 'soldiers' ? null : s.k === 'casualty' || s.k === 'reward' ? null : s.k; }
  function renderBody() {
    const st = U.st, s = st.step, body = $('pbody'); let h = '';
    if (U.beat && U.beat.card) {
      const b = U.beat;
      if (b.kind === 'dice') { const d = b.raid ? null : C.mdef(b.e.def); body.innerHTML = `<div class="bcard">${b.guide ? `<div class="guide">${esc(b.guide)}</div>` : ''}<h3>${esc(d ? d.name : 'Ice worms')}</h3><p class="small">The dice are rolled at the site, on the map.</p><div class="row"><button class="btn go big" id="bOk" ${b.landed ? '' : 'disabled'}>${b.landed ? 'Continue' : 'Rolling…'}</button></div></div>`; }
      else body.innerHTML = beatCard(b);
      if ($('bOk')) $('bOk').onclick = () => { if (U.beat === b) closeBeat(); };
      return;
    }
    if (!s || st.over) { body.innerHTML = ''; return; }
    const gk = guideKey(s), showGuide = U.guide && gk && X.guide[gk] && !U.guide.seen[gk];
    if (showGuide && U.guideTop !== gk) { U.guideTop = gk; body.scrollTop = 0; } // a new guide note is read from its first word
    if (mine(s)) {
      const after = s.k === 'place' && U.selM; // once a site is chosen, the Send button comes first
      if (showGuide && !after) h += guideNote(gk, false);
      h += decisionHTML(s);
      if (showGuide && after) h += guideNote(gk, false);
      body.innerHTML = h; wireDecision(s);
      if (showGuide) U.guide.seen[gk] = true;
      return;
    }
    const quiet = !U.beat && !U.beats.length; // a guide note waits until the dice and cards before it have been seen
    if (showGuide && quiet) h += guideNote(gk, true);
    h += `<p class="muted">${waitingText(s)}</p>`;
    if (U.selSite) h += siteCard(U.selSite);
    else h += `<p class="small muted">Tap any place on the map to see what it needs, its danger and its pay. ${U.speed === 1 ? 'The ' + U.speed + '× button on the map speeds the others up.' : ''}</p>`;
    body.innerHTML = h;
    if ($('gNext')) $('gNext').onclick = () => { U.guide.seen[gk] = true; U.guide.hold = false; render(); pump(); };
    wireCommon(body);
  }
  function wireCommon(root) {
    for (const b of root.querySelectorAll('[data-close]')) b.onclick = () => { U.selM = null; U.selSite = null; render(); };
    for (const b of root.querySelectorAll('[data-pickm]')) b.onclick = () => selectMission(b.dataset.pickm);
  }
  // what a place is, what it needs and pays, and who is there (tap any place on the map)
  function siteCard(k) {
    const st = U.st, p = SITES[k], pl = X.places.find(x => x.id === k), ms = missionsAt(st, k, false);
    let h = `<div class="mcard" style="--c:#cfdde3"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><h3>${esc(pl ? pl.name : p.label)}</h3><button class="btn ghost" data-close="1">Close</button></div>`;
    if (pl) h += `<p class="small muted">${esc(pl.text)}</p>`;
    if (k === 'hole') h += `<p class="small">${st.hole.depth} of ${st.hole.max} levels drilled. The laser opens more: richer missions, more room for buildings, fouler air.</p>`;
    if (k === 'food' || k === 'salvage') { const n = C.worksAt(st, k); h += `<p class="small">${n} colonist${n === 1 ? '' : 's'} at work. ${esc(X.works[k].text)}${C.everyRound() ? ', while they stay' : ''}: <b>+${n} ${k === 'food' ? ITEM('food') : ITEM('scrap')} a round</b> to the Public Supply.</p><p class="small muted">The Cryo-Warden sends the colonists nobody gets here each round.</p>`; }
    if (k === 'training') h += `<p class="small">Colonists sent here become soldiers in the garrison (${st.garrison} now). The Security Commander sends the garrison out with missions; it fights the ice worms at the colony.</p>`;
    if (!ms.length && pl) h += `<p class="small muted">No mission here this round.</p>`;
    h += '</div>';
    for (const m of ms) h += missionCard(m, null).replace(/<div class="row"><button class="btn ghost" data-close="1">Close<\/button><\/div><\/div>$/, '</div>');
    return h;
  }

  // a mission, with what it needs (and, when you are sending, what your pick would add)
  function missionCard(m, pick) {
    const st = U.st, d = C.mdef(m.def), cr = C.crew(st, m), t = C.threatShown(st, m), p = C.place(d.site), mood = C.mood(st, d.site);
    let addS = 0, addC = 0, addE = false;
    if (pick) { addS = pick.soldiers + pick.garrison; addC = pick.units.length; addE = pick.units.some(id => st.col[id].role === 'engineer' && st.col[id].spec === d.req.engineer); }
    const row = (ok, label, have, need) => `<span class="${ok ? 'y' : 'n'}">${ok ? '✓' : '○'}</span><span>${label}</span><span>${have}${need != null ? ' / ' + need : ''}</span>`;
    const S2 = cr.soldiers + addS, C2 = cr.civs.length + addC, E2 = cr.met.engineer || addE;
    const who = {}; for (const c of cr.civs) who[c.holder] = (who[c.holder] || 0) + 1;
    for (const f of Object.keys(m.soldiers)) who[f] = (who[f] || 0) + m.soldiers[f];
    return `<div class="mcard" style="--c:${col(m.fac)}"><h3>${esc(d.name)}</h3>
      <p class="small muted">${esc(p.name)} · ${m.fac ? `${esc(fn(m.fac))}'s slot (+${X.influence.slotSuccess} to ${esc(fn(m.fac))} if it succeeds)` : 'not dealt to a slot yet'}${mood !== 'calm' ? ` · <b style="color:${mood === 'generous' ? '#ffd88a' : '#ffb4a0'}">${mood === 'generous' ? 'generous: +1 reward' : mood}</b>` : ''}</p>
      <p class="small" style="margin:6px 0 2px">Succeeds if <b>any one</b> is met${pick ? ' (with your pick)' : ''}:</p>
      <div class="need">${row(S2 >= d.req.soldiers, 'Soldiers', S2, d.req.soldiers)}${row(C2 >= d.req.civilians, 'Civilians (workforce)', C2, d.req.civilians)}${row(E2, `A ${esc(X.specs[d.req.engineer].name.toLowerCase())} ${esc(X.specs[d.req.engineer].icon)}`, E2 ? 'yes' : 'no')}</div>
      <p class="small">Threat <b>${t.deep ? 'about ' : ''}${t.lo}–${t.hi}</b> <span class="muted">(${esc(t.label)})</span>. Each soldier rolls a die; beat the threat and nobody is hurt.</p>
      <p class="small">Rewards: ${d.reward.map(i => `${ITEM(i)} ${esc(X.items[i].name)}`).join(', ')}. <span class="muted">Each faction with a civilian who comes back gets one.</span></p>
      ${Object.keys(who).length ? `<p class="small">On it: ${Object.keys(who).map(f => `<b style="color:${col(f)}">${esc(fn(f))} ${who[f]}</b>`).join(', ')}${m.garrison ? `, garrison ${m.garrison}` : ''}.</p>` : '<p class="small muted">Nobody on it yet.</p>'}
      ${pick ? '' : '<div class="row"><button class="btn ghost" data-close="1">Close</button></div>'}</div>`;
  }

  // ---------- your decisions ----------
  function opt(a, t, c, w, cls) { return `<button class="btn opt ${cls || ''}" data-a='${esc(JSON.stringify(a))}' ${w ? 'disabled' : ''}><span class="t">${t}</span>${c ? `<span class="c">${c}</span>` : ''}${w ? `<span class="w">${w}</span>` : ''}</button>`; }
  function colChip(c, on, extra) {
    const role = c.role === 'engineer' ? `${X.specs[c.spec].icon} ${X.specs[c.spec].name}` : c.role === 'soldier' ? '🛡 Soldier card' : 'Miner';
    return `<button class="chip${on ? ' on' : ''}" ${extra || ''} style="--c:${col(c.fac)}"><b>${esc(c.name)}</b><small>${esc(role)} · ${esc(fn(c.fac))}${c.doctrine ? ' · ' + esc(C.docName(U.st, c.doctrine)) : ''}</small></button>`;
  }
  function decisionHTML(s) {
    const st = U.st, ch = C.choices(st), F = st.f[me()];
    const zn = stepCzar(s) ? C.czarDef(stepCzar(s)) : null;
    const head = (t, p) => `<div class="sec"><h3>${t}</h3>${p ? `<p class="small">${p}</p>` : ''}</div>`;
    switch (s.k) {
      case 'slot': {
        const m = st.missions[s.mission];
        return head(`You are the Mission Czar: deal this mission`, 'Put it in a faction\'s slot. That faction gets +' + X.influence.slotSuccess + ' if it succeeds. Give the good ones to yourself, or to whoever you need on your side.') + missionCard(m, null).replace(/<div class="row">.*?<\/div><\/div>$/s, '</div>') +
          `<div class="grid">${ch.map(c => opt(c, `${esc(fn(c.fac))}'s slot`, c.fac === me() ? 'yours' : '')).join('')}</div>`;
      }
      case 'wake': {
        const free = C.hasB(st, 'wakeFree') ? ' (the Cryo Annex wakes 2 free)' : '';
        return head('You are the Provisioner-General: how many wake?', `Every ${X.wake.colonistsPerFood} colonists cost 1 food${free}. The Supply has ${st.supply.food}. Wake fewer than 4 and you lose the seat. ${s.frozen.length ? `ANGEL has frozen the ${s.frozen.map(fn).join(' and ')} pods.` : ''}`) +
          `<div class="grid">${ch.map(c => opt(c, `Wake ${c.n}`, `${C.wakeCost(st, c.n)} food`, '', c.n < 4 ? 'warn' : '')).join('')}</div>`;
      }
      case 'give': return head(`You are the Cryo-Warden: who goes to ${esc(fn(s.fac))}?`, 'Only colonists whose creed will serve them are shown. Leave someone with nobody while only opposed ones remain, and you lose the seat.') +
        `<div class="chips">${s.cands.map(id => colChip(st.col[id], false, `data-a='${esc(JSON.stringify({ type: 'give', fac: s.fac, colonist: id }))}'`)).join('')}</div>`;
      case 'works': {
        const F = C.foodForecast(st), every = C.everyRound(), wp = U.worksPick;
        const lab = { food: 'the Food Plants', salvage: 'Ship Salvage', training: 'Military Training' };
        let h = head('You are the Cryo-Warden: send the rest to work', `${s.left.length} left over. <b>Tap a work site on the map</b>, or pick below. Food Plants give +1 food each and Ship Salvage +1 scrap each${every ? ', <b>every round</b> while they stay' : ''}. Training makes each one a garrison soldier. The colony makes ${F.make} food a round and eats ${F.eat}.`);
        if (wp) h += `<div class="row"><button class="btn go big" data-a='${esc(JSON.stringify({ type: 'works', plan: wp }))}'>Send all ${s.left.length} to ${lab[wp]}</button></div>`;
        h += `<div class="grid">${opt({ type: 'works', plan: 'food' }, 'All to the Food Plants', `+${s.left.length} food${every ? ' a round' : ''}`, '', wp === 'food' ? 'on' : '')}${opt({ type: 'works', plan: 'salvage' }, 'All to Ship Salvage', `+${s.left.length} scrap${every ? ' a round' : ''}`, '', wp === 'salvage' ? 'on' : '')}${opt({ type: 'works', plan: 'training' }, 'All to Military Training', 'each becomes a garrison soldier', '', wp === 'training' ? 'on' : '')}${opt({ type: 'works', plan: 'split' }, 'Split them', 'food, scrap, training in turn')}</div>`;
        return h;
      }
      case 'build': {
        let h = head('You are the Colony Architect', `Room: ${st.buildings.length} of ${s.space} plots (the Hole's depth adds room). Paid from the Public Supply. ${st.ph.fullAtStart && !st.ph.demolished ? '<b style="color:#ffb4a0">The colony is full: tear one down this round, or lose the seat.</b>' : ''}`);
        h += '<div class="grid">';
        for (const id of s.offer) {
          const d = C.bdef(id), a = ch.find(c => c.type === 'build' && c.id === id);
          const why = a ? '' : st.buildings.length >= s.space ? 'No room' : (st.ph.refused || []).includes(id) ? 'The Regulator said no' : st.ph.built >= 3 ? '' : 'Not enough in the Supply';
          h += opt({ type: 'build', id }, `Build: ${esc(d.name)}`, `${esc(d.text)} Costs ${Object.keys(d.cost).map(k => d.cost[k] + ' ' + ITEM(k)).join(' ')}${d.power ? `, uses ${d.power} ⚡ a round` : ''}.${d.critical ? ' Critical.' : ''}`, why);
        }
        h += '</div>';
        const dem = ch.filter(c => c.type === 'demolish');
        if (dem.length) h += `<details ${st.ph.fullAtStart && !st.ph.demolished ? 'open' : ''}><summary class="btn ghost" style="display:block;margin:8px 0">Tear a building down…</summary><div class="grid">${dem.map(c => { const b = st.buildings.find(x => x.iid === c.b), ctl = C.controller(st, b); return opt(c, `Tear down: ${esc(C.bdef(b.def).name)}`, ctl ? `${fn(ctl)} controls it` : 'nobody controls it', '', 'warn'); }).join('')}</div></details>`;
        h += `<div class="row"><button class="btn go big" data-a='${esc(JSON.stringify({ type: 'buildDone' }))}'>Done building</button></div>`;
        return h;
      }
      case 'approve': {
        if (s.what === 'tech') { const d = C.bdef(s.id); return head('You are the Aether Regulator: allow a risky building?', `${esc(fn(C.czar(st, 'architect')))} wants a <b>${esc(d.name)}</b>: ${esc(d.text)} Aether now ${st.aether}.`) + `<div class="grid">${opt({ type: 'approve', ok: true }, 'Allow it')}${opt({ type: 'approve', ok: false }, 'Refuse', '', '', 'warn')}</div>`; }
        return head('You are the Grid Marshal: power the laser?', `${esc(fn(C.czar(st, 'hole')))} wants to fire ${s.levels} level${s.levels > 1 ? 's' : ''} down. It needs ${s.levels * X.laser.energyPerLevel} ⚡ of the Supply's ${st.supply.energy}. ${s.refined ? 'They will burn Refined Aether: clean air.' : `Without Refined Aether: +${C.laserAether(s.levels, false)} Aether.`}`) + `<div class="grid">${opt({ type: 'approve', ok: true }, 'Release the power')}${opt({ type: 'approve', ok: false }, 'Refuse', '', '', 'warn')}</div>`;
      }
      case 'post': {
        const hand = C.handOf(st, me()), engs = hand.filter(c => c.role === 'engineer');
        let h = head('Your engineers and soldiers', `Post an engineer to a building to control it: <b>+1 influence every round it runs</b>. The engineer's own layer gets the control. Or keep them for a mission that needs their skill.`);
        if (engs.length) {
          if (!U.postEng || !engs.some(e => e.id === U.postEng)) U.postEng = engs[0].id;
          h += `<div class="chips">${engs.map(c => colChip(c, c.id === U.postEng, `data-eng="${c.id}"`)).join('')}</div><p class="small" style="margin-top:8px">Post ${esc(st.col[U.postEng].name)} to:</p><div class="grid">`;
          for (const c of ch.filter(x => x.type === 'post' && x.eng === U.postEng)) { const b = st.buildings.find(x => x.iid === c.b), ctl = C.controller(st, b); h += opt(c, esc(C.bdef(b.def).name), ctl ? `${fn(ctl)} holds it (${b.eng.length}/2)` : 'nobody holds it', ''); }
          h += '</div>';
        }
        const en = ch.find(c => c.type === 'enlist');
        if (en) h += `<div class="sec" style="margin-top:10px">${opt(en, `Play a Soldier card: +${X.soldiers.perCard + (X.traits[me()].extraSoldiers || 0)} soldiers`, `Costs ${X.soldiers.cost.scrap} ${ITEM('scrap')} from your own stock (you have ${F.stock.scrap}).${C.czar(st, 'security') !== me() ? ` ${fn(C.czar(st, 'security'))}, the Security Commander, must approve.` : ''}`)}</div>`;
        h += `<div class="row"><button class="btn go big" data-a='${esc(JSON.stringify({ type: 'ready' }))}'>Done</button></div>`;
        return h;
      }
      case 'soldiers': return head('You are the Security Commander', `${esc(fn(s.fac))} wants to play a Soldier card (+${X.soldiers.perCard + (X.traits[s.fac].extraSoldiers || 0)} soldiers).`) + `<div class="grid">${opt({ type: 'approveSoldiers', ok: true }, 'Approve')}${opt({ type: 'approveSoldiers', ok: false }, 'Refuse', '', '', 'warn')}</div>`;
      case 'purge': {
        let h = head('You are the Operations Overseer', 'You may pull one engineer off a building two of them share. If the same faction still controls it afterwards, you lose the seat.') + '<div class="grid">';
        for (const c of ch.filter(x => x.eng)) { const b = st.buildings.find(x => x.eng.indexOf(c.eng) >= 0), before = C.controller(st, b), after = C.controller(st, { eng: b.eng.filter(e => e !== c.eng) }); const e = st.col[c.eng]; h += opt(c, `Pull ${esc(e.name)} (${esc(fn(e.fac))})`, `${esc(C.bdef(b.def).name)}: ${after !== before ? `control goes to ${after ? fn(after) : 'nobody'}` : `${fn(before)} keeps it: you would lose the seat`}`, '', after === before ? 'warn' : ''); }
        return h + opt({ type: 'purge', eng: null }, 'Leave everyone where they are') + '</div>';
      }
      case 'place': return placeHTML(s);
      case 'casualty': {
        const m = st.missions[s.iid], hurt = st.ph.cur.hurt;
        const tot = FACS.reduce((a, f) => a + (st.roundHurt[f] || 0), 0) + hurt.length;
        return head(`You are the Mission Czar: choose who is hurt (${s.need} more)`, `${esc(C.mdef(m.def).name)} was attacked. ${st.ph.cur.success ? 'It succeeded, so the hurt go to the hospital.' : 'It failed: whoever you pick is lost for good.'} If 2 or more are hurt this round and all are from one faction, you lose the seat${tot ? ` (so far this round: ${tot})` : ''}.`) +
          `<div class="chips">${s.cands.map(id => colChip(st.col[id], false, `data-a='${esc(JSON.stringify({ type: 'hurt', colonist: id }))}'`)).join('')}</div>`;
      }
      case 'reward': return head(`You are the Mission Czar: what does ${esc(fn(s.fac))} get?`, `${esc(fn(s.fac))} had someone come back from ${esc(C.mdef(st.missions[s.iid].def).name)}. Whatever nobody gets goes to the Public Supply.`) +
        `<div class="grid">${ch.map(c => opt(c, `${ITEM(s.items[c.item])} ${esc(X.items[s.items[c.item]].name)}`, s.items[c.item] === 'renown' ? '+1 influence' : s.items[c.item] === 'relic' ? `+${X.influence.relic} influence; draws the terraformers` : 'to their own stock')).join('')}</div>`;
      case 'stabilize': return head('You are the Hole Czar: shore up the Hole?', `${s.why === 'tremor' ? 'A tremor shakes the Hole.' : 'A mission failed, and the Hole shudders.'} Shoring it up costs ${C.hasB(st, 'freeStabilize') && !st.ph.rigUsed ? 'nothing (the Drill Rig)' : `${X.hole.stabilizeCost.ore} ${ITEM('ore')} and ${X.hole.stabilizeCost.energy} ${ITEM('energy')}`}. If not, it loses a level (and missions down there). Lose 2 levels in a round and you lose the seat.`) +
        `<div class="grid">${ch.map(c => opt(c, c.ok ? 'Shore it up' : 'Let it go', c.ok ? '' : `the Hole drops to ${st.hole.depth - 1} levels`, '', c.ok ? '' : 'warn')).join('')}</div>`;
      case 'laser': return head('You are the Hole Czar: fire the laser?', `The Hole is ${st.hole.depth} of ${st.hole.max} levels deep. Deeper levels have richer missions and make room for buildings. Each level needs ${X.laser.energyPerLevel} ⚡${C.czar(st, 'grid') !== me() ? ` (${fn(C.czar(st, 'grid'))}, the Grid Marshal, must agree)` : ''}. Without Refined Aether ✦ it fouls the air: +3 Aether for one level, +9 for two.`) +
        `<div class="grid">${ch.map(c => opt(c, c.levels ? `Fire ${c.levels} level${c.levels > 1 ? 's' : ''}${c.refined ? ' with ✦' : ''}` : 'Leave it cold', c.levels ? `${c.levels * X.laser.energyPerLevel} ⚡${c.refined ? `, ${c.levels} ✦, no Aether` : `, +${C.laserAether(c.levels, false)} Aether`}` : '')).join('')}</div>`;
      case 'power': return head('You are the Grid Marshal: power is short', `The colony needs ${s.short} more ⚡ than it has. Shut something down. Shut a critical building and you lose the seat.`) +
        `<div class="grid">${ch.map(c => { const b = st.buildings.find(x => x.iid === c.b), d = C.bdef(b.def), ctl = C.controller(st, b); return opt(c, `Shut the ${esc(d.name)}`, `${d.power} ⚡${ctl ? `, ${fn(ctl)}'s` : ''}`, '', d.critical ? 'warn' : ''); }).join('')}</div>`;
      case 'penalty': {
        const thr = X.aether.thresholds.find(t => t.id === s.thr);
        return head(`You are the Aether Regulator: who pays for the ${esc(thr.name)}?`, `They lose ${-thr.penalty} influence${thr.hurt ? ' and have a colonist hurt' : ''}. ${s.cause ? `<b>${esc(fn(s.cause))}</b> pushed the Aether most this time.${s.cause === me() ? ' That was you: make anyone else pay and you lose the seat.' : ''}` : 'Nobody in particular pushed it over.'}`) +
          `<div class="grid">${ch.map(c => opt(c, esc(fn(c.fac)) + (c.fac === me() ? ' (you)' : ''), c.fac === s.cause ? 'caused it' : '', '', s.cause === me() && c.fac !== me() ? 'warn' : '')).join('')}</div>`;
      }
    }
    return '';
  }
  function placeHTML(s) {
    const st = U.st, F = st.f[me()], hand = C.handOf(st, me()), m = U.selM && st.missions[U.selM] && C.openMissions(st).indexOf(st.missions[U.selM]) >= 0 ? st.missions[U.selM] : null;
    const P = U.pick; P.units = P.units.filter(id => F.hand.indexOf(id) >= 0); P.soldiers = Math.min(P.soldiers, F.soldiers);
    const sc = C.czar(st, 'security') === me(); P.garrison = sc ? Math.min(P.garrison, st.garrison) : 0;
    let h = '';
    const n = P.units.length + P.soldiers + P.garrison;
    const here = U.selSite ? missionsAt(st, U.selSite, true) : [];
    if (!m && here.length > 1) h += `<div class="sec"><h3>${esc(SITES[U.selSite].label)}: which mission?</h3><div class="grid">${here.map(x => { const d = C.mdef(x.def), t = C.threatShown(st, x); return `<button class="btn opt" data-pickm="${x.iid}" style="border-left:5px solid ${col(x.fac)}"><span class="t">${esc(d.name)}</span><span class="c">${esc(fn(x.fac))}'s slot · threat ${t.deep ? 'about ' : ''}${t.lo}–${t.hi}</span></button>`; }).join('')}</div></div>`;
    else if (!m) h += `<div class="sec"><h3>Your turn: send people out</h3><p class="small"><b>Tap a glowing site on the map</b>, or drag one of your people onto it. Then pick who goes. One group to one place a turn; then the others take theirs.</p></div>`;
    else {
      const d = C.mdef(m.def), cr = C.crew(st, m), t = C.threatShown(st, m);
      const addE = P.units.some(id => st.col[id].role === 'engineer' && st.col[id].spec === d.req.engineer);
      const S2 = cr.soldiers + P.soldiers + P.garrison, C2 = cr.civs.length + P.units.length, E2 = cr.met.engineer || addE;
      const ok = S2 >= d.req.soldiers || C2 >= d.req.civilians || E2;
      const tick = b => b ? '<b class="y" style="color:var(--ok)">✓</b>' : '<span class="muted">○</span>';
      h += `<button class="btn go big" id="sendBtn" ${n ? '' : 'disabled'}>${n ? `Send ${n} to ${esc(d.name)}` : 'Pick people below first'}</button>`;
      if (n && !U.dragTip) h += `<p class="small muted" style="margin:4px 0 0">They walk out along the trail and work there until the dice are rolled.</p>`;
      h += `<div class="mcard" style="--c:${col(m.fac)};padding:7px 10px;margin:8px 0"><div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><h3>${esc(d.name)}</h3><span class="small muted">${esc(fn(m.fac))}'s slot</span></div>
        <p class="small" style="margin:3px 0">Needs any one: ${tick(S2 >= d.req.soldiers)} soldiers ${S2}/${d.req.soldiers} · ${tick(C2 >= d.req.civilians)} civilians ${C2}/${d.req.civilians} · ${tick(E2)} ${esc(X.specs[d.req.engineer].icon)} ${esc(X.specs[d.req.engineer].short)}</p>
        <p class="small" style="margin:3px 0">Threat <b>${t.deep ? 'about ' : ''}${t.lo}–${t.hi}</b>, your soldiers' dice: <b>${S2}</b> · ${ok ? '<b style="color:var(--ok)">it would succeed</b>' : '<b style="color:#ffb4a0">not enough yet</b>'}</p></div>`;
    }
    h += `<div class="sec" style="margin-top:10px"><h3>Your people <span class="small muted" style="font-weight:400;font-family:var(--sans)">(tap to pick, or drag onto the map)</span></h3>${hand.length ? `<div class="chips">${hand.map(c => colChip(c, P.units.indexOf(c.id) >= 0, `data-u="${c.id}"`)).join('')}</div>` : '<p class="small muted">Nobody in hand.</p>'}
      <div class="step" style="margin-top:8px"><span style="flex:1">Soldiers: <b>${P.soldiers}</b> of ${F.soldiers}</span><button class="btn" data-sd="-1" aria-label="One soldier fewer">−</button><button class="btn" data-sd="1" aria-label="One soldier more">+</button></div>
      ${sc && st.garrison ? `<div class="step" style="margin-top:6px"><span style="flex:1">Garrison (you are Security): <b>${P.garrison}</b> of ${st.garrison}</span><button class="btn" data-gd="-1" aria-label="One fewer">−</button><button class="btn" data-gd="1" aria-label="One more">+</button></div>` : ''}</div>
      <div class="row"><button class="btn ghost" id="passBtn">Hold the rest back (pass)</button>${m ? '<button class="btn ghost" id="moreBtn">Mission details</button>' : ''}</div>`;
    return h;
  }
  function wireDecision(s) {
    const body = $('pbody');
    for (const b of body.querySelectorAll('[data-a]')) b.onclick = () => act(JSON.parse(b.dataset.a));
    for (const b of body.querySelectorAll('[data-eng]')) b.onclick = () => { U.postEng = b.dataset.eng; render(); };
    for (const b of body.querySelectorAll('[data-u]')) { b.onclick = () => { if (now() < (U.noClickUntil || 0)) return; const i = U.pick.units.indexOf(b.dataset.u); if (i >= 0) U.pick.units.splice(i, 1); else U.pick.units.push(b.dataset.u); Snd.play('tap'); render(); }; dragFrom(b); }
    for (const b of body.querySelectorAll('[data-sd]')) b.onclick = () => { U.pick.soldiers = Math.max(0, Math.min(U.st.f[me()].soldiers, U.pick.soldiers + +b.dataset.sd)); render(); };
    for (const b of body.querySelectorAll('[data-gd]')) b.onclick = () => { U.pick.garrison = Math.max(0, Math.min(U.st.garrison, U.pick.garrison + +b.dataset.gd)); render(); };
    if ($('sendBtn')) $('sendBtn').onclick = () => { const p = U.pick; act({ type: 'send', mission: U.selM, units: p.units.slice(), soldiers: p.soldiers, garrison: p.garrison }); };
    if ($('passBtn')) $('passBtn').onclick = () => act({ type: 'pass' });
    if ($('moreBtn')) $('moreBtn').onclick = () => sheet(missionCard(U.st.missions[U.selM], U.pick).replace(/<div class="row">.*?<\/div><\/div>$/s, '</div>'));
    wireCommon(body);
  }

  // ---------- acting, and the bots' beat ----------
  function act(a) {
    const s2 = C.apply(U.st, me(), a);
    if (s2.lastRefused) { flashLast('Not yet: ' + s2.lastRefused.why.join('; ')); return; }
    if (a.type === 'send' || a.type === 'pass') { U.pick = { units: [], soldiers: 0, garrison: 0 }; U.selM = null; U.selSite = null; }
    if (a.type === 'works') U.worksPick = null;
    Snd.play('tap');
    take(s2);
  }
  function take(s2) {
    const before = U.st.nlog, byMe = U.st.step && U.st.step.who === me();
    U.st = s2;
    const fresh = s2.log.filter(l => l.n >= before);
    if (fresh.length) U.last = fresh[fresh.length - 1];
    if (byMe) { U.caps = U.caps.filter(c => c.big); if (U.cap && !U.cap.big) U.cap.until = 0; } // your own move is told at once
    const nb = U.beats.length + (U.beat ? 1 : 0);
    handleFx(s2.fx);
    // what follows a roll is told after its dice land, and people stay at the site until then
    const dice = U.beats.filter(b => b.kind === 'dice' && !b.landed); let cur = null, di = 0;
    for (const l of fresh) {
      if (l.kind === 'roll') { cur = dice[di++] || null; continue; }
      if (l.kind === 'pass' || l.kind === 'upkeep' || l.kind === 'influence') continue;
      if (cur) (cur.after = cur.after || []).push(l); else caption(l.text, l.big, l.fac);
    }
    void nb;
    if (U.beats.some(b => b.kind === 'dice') || (U.beat && U.beat.kind === 'dice' && !U.beat.landed)) { U.syncLater = true; const fr = U.beats.find(b => b.kind === 'dice') || U.beat; U.last = { text: `The dice are rolled at ${fr.raid ? 'the colony' : C.mdef(fr.e.def).name}…` }; }
    else syncCrowd(false);
    saveNow();
    render(); pump();
  }
  U.take = take;
  function flashLast(t) { U.last = { text: t }; renderNow(); caption(t, false); }
  const beat = () => 0.95 / U.speed;
  // the bots act from the frame loop, once the last beat has had its time: cards closed, dice settled, people arrived
  function pump() { U.botAt = now() + beat(); }
  function tickBots(t) {
    if (!U.st || U.ended || U.modal || !U.botAt || t < U.botAt) return;
    if (U.st.over) { if (!U.beat && !U.beats.length) { U.botAt = 0; endGame(); } return; }
    const s = U.st.step; if (!s || s.who === me()) return;
    const gk = guideKey(s);
    if (U.guide && gk && X.guide[gk] && !U.guide.seen[gk]) return; // the guided round waits for Next
    if (U.beat || U.beats.length) return;
    if (U.caps.length > 1) return; // let the story catch up
    if (U.crowd.busy(U.speed) > (s.k === 'place' ? 0.4 : 1.2) && t - U.botAt < 3.5 / U.speed) return; // people still walking
    U.botAt = 0;
    const a = C.botAction(U.st, s.who), s2 = C.apply(U.st, s.who, a);
    if (s2.lastRefused) { console.warn('bot refused', a, s2.lastRefused); return; }
    take(s2);
  }

  // ---------- captions: one line at a time over the map ----------
  function caption(text, big, fac) {
    if (!text || $('gNext')) return;
    U.caps.push({ text, big, fac });
    while (U.caps.length > 5) { const i = U.caps.findIndex(c => !c.big); U.caps.splice(i >= 0 ? i : 0, 1); }
    if (!U.cap) nextCaption();
  }
  function nextCaption() {
    const c = U.caps.shift(), el = $('cap');
    U.cap = c ? Object.assign({ until: now() + (c.big ? 2.4 : 1.4) / U.speed }, c) : null;
    if (!c) { el.classList.remove('on'); return; }
    el.innerHTML = `${c.fac ? `<i style="background:${col(c.fac)}"></i>` : ''}${esc(c.text)}`; el.classList.add('on'); el.classList.toggle('big', !!c.big);
  }
  // while dice are up, the dice are the message: the caption steps aside and waits
  function tickCaption(t) {
    const dicing = !!(U.beat && U.beat.kind === 'dice'), el = $('cap');
    if (el.classList.contains('hold') !== dicing) { el.classList.toggle('hold', dicing); if (!dicing && U.cap) U.cap.until = Math.max(U.cap.until, t + (U.cap.big ? 2.4 : 1.4) / U.speed); }
    if (dicing) return;
    if ($('gNext') && el.classList.contains('on')) { U.caps = []; U.cap = null; el.classList.remove('on'); return; } // a guide note waiting for Next is the one message: older news is dropped
    if (U.cap && t >= U.cap.until && (U.caps.length || t >= U.cap.until + (U.st && U.st.step && mine(U.st.step) ? 0 : 2.5))) nextCaption(); // on your own step old news clears off the map
  }

  // ---------- beats: things that happen on the map in turn (dice at a site, a disaster, a find), with a card in the panel ----------
  function addBeat(b) { U.beats.push(b); if (!U.beat) nextBeat(); }
  function nextBeat() {
    U.beat = U.beats.shift() || null; hideDice();
    const b = U.beat;
    if (!b) { render(); pump(); return; }
    b.t0 = now();
    if (b.site) camShow(b.site);
    if (b.start) b.start();
    if (b.kind === 'dice') showDice(b);
    if (b.text) caption(b.text, true, b.fac);
    if (b.card && b.title && b.kind !== 'dice') { U.caps = []; caption((b.kicker ? b.kicker + ': ' : '') + b.title, true); if (U.cap) U.cap.until = 0; } // the card's news is the caption now
    render();
  }
  function closeBeat() { if (!U.beat) return; const b = U.beat; U.beat = null; if (b.lastAfter) U.last = b.lastAfter; if (b.done) b.done(); nextBeat(); }
  U.closeBeat = closeBeat;
  U.skipBeats = () => { U.beats = []; U.beat = null; hideDice(); U.caps = []; nextCaption(); if (U.syncLater) { U.syncLater = false; syncCrowd(false); } };
  function tickBeats(t) {
    tickCaption(t);
    const b = U.beat; if (!b) return;
    if (b.kind === 'dice') {
      if (!U.camGoal && !gest) camShow(b.site); // zoomed in elsewhere: bring the site the dice are for into view
      if (!b.landed && t - b.t0 > 0.9 / Math.sqrt(U.speed)) landDice(b);
      if (b.landed && !b.hold && t - b.landedAt > 2.2 / U.speed) closeBeat();
    }
  }
  // the dice, next to the site they are rolled at
  function showDice(b) {
    const e = b.e, raid = b.raid, el = $('diceAt'), d = raid ? null : C.mdef(e.def);
    el.innerHTML = `<div class="dh">${raid ? 'Ice worms at the colony' : esc(d.name)}</div>
      <div class="dr"><span class="dl" title="${raid ? 'Worms' : 'Threat'}">${raid ? 'Worms' : 'Threat'}</span>${e.threatDice.map(v => `<span class="die t roll" data-v="${v}">?</span>`).join('')}<span class="dsum">${e.plus || e.mods ? `+${e.plus + (raid ? 0 : e.mods)}` : ''} = <b class="tS">?</b></span></div>
      <div class="dr"><span class="dl">${raid ? 'Garrison' : 'Soldiers'}</span>${e.soldierDice.length ? e.soldierDice.slice(0, 8).map(v => `<span class="die s roll" data-v="${v}">?</span>`).join('') + (e.soldierDice.length > 8 ? `<span class="small">+${e.soldierDice.length - 8}</span>` : '') : '<span class="small muted">none went</span>'}<span class="dsum">= <b class="sS">?</b></span></div>
      <div class="dv"></div>`;
    el.className = 'on' + (V.sw < 520 || V.sh < 330 ? ' compact' : '');
    const dice = el.querySelectorAll('.die.roll'); let n = 0;
    b.iv = setInterval(() => { for (const x of dice) x.textContent = 1 + ((n * 7 + x.dataset.v * 3 + [...dice].indexOf(x)) % 6); n++; }, 70);
    Snd.play('tick');
    placeDice();
  }
  function landDice(b) {
    const e = b.e, el = $('diceAt'); b.landed = true; b.landedAt = now(); clearInterval(b.iv);
    for (const x of el.querySelectorAll('.die.roll')) { x.textContent = x.dataset.v; x.classList.remove('roll'); }
    el.querySelector('.tS').textContent = e.threat; el.querySelector('.sS').textContent = e.sroll;
    let v, cap;
    if (b.raid) { v = e.won ? '<b class="ok">Driven off.</b>' : '<b class="bad">They break in.</b>'; cap = e.won ? `Ice worms: the garrison rolls ${e.sroll} against ${e.threat} and drives them off.` : `Ice worms: the garrison rolls ${e.sroll} against ${e.threat}. They break in and wreck a building.`; }
    else {
      const out = e.outcome === 'clear' ? 'Beat the threat: nobody hurt.' : e.outcome === 'tie' ? 'A tie: the soldiers fall, the civilians get through.' : `${e.soldiers ? 'The soldiers fall' : 'No soldiers'}: ${e.need ? e.need + ' hurt' : 'the civilians are attacked'}.`;
      v = el.classList.contains('compact') // a phone: one short line, so the box covers little of the map
        ? `<b class="${e.success ? 'ok' : 'bad'}">${e.success ? 'Success' : 'Failed'}${e.outcome === 'clear' ? ', nobody hurt.' : e.need ? `, ${e.need} hurt.` : e.outcome === 'tie' ? ': a tie.' : ': attacked.'}</b>`
        : `<b class="${e.outcome === 'clear' ? 'ok' : e.outcome === 'tie' ? 'mid' : 'bad'}">${out}</b> <b class="${e.success ? 'ok' : 'bad'}">${e.success ? 'Success.' : 'Failed: no need met.'}</b>`;
      cap = `${C.mdef(e.def).name}: threat ${e.threat}, soldiers ${e.sroll}. ${out} ${e.success ? 'Success.' : 'It fails.'}`;
    }
    el.querySelector('.dv').innerHTML = v;
    void cap; // the result is in the dice box and the panel; what follows is told when they close
    for (const l of b.after || []) caption(l.text, l.big, l.fac);
    U.last = { text: cap }; if (b.after && b.after.length) b.lastAfter = b.after[b.after.length - 1];
    if (U.syncLater && !U.beats.some(x => x.kind === 'dice')) { U.syncLater = false; syncCrowd(false); }
    Snd.play(e.success || e.won ? 'reveal' : 'schism');
    addFx(e.success || e.won ? 'gold' : 'red', b.site, 1.6);
    placeDice(); render();
  }
  function hideDice() { const el = $('diceAt'); el.className = ''; el.innerHTML = ''; }
  function placeDice() {
    const el = $('diceAt'), b = U.beat; if (!b || b.kind !== 'dice' || !el.className) return;
    const p = SITES[b.site] || SITES.colony, s = toScreen(p), w = el.offsetWidth, h = el.offsetHeight, rr = Math.max(18, p.r * V.sc * 0.6);
    // beside the site, wherever it covers least: the site and its people, the colony, and the other places' tags
    const st = $('stage').getBoundingClientRect(), avoid = [];
    for (const t of document.querySelectorAll('#marks .tag, #mapCtl')) { const r = t.getBoundingClientRect(); if (r.width) avoid.push({ x: r.left - st.left, y: r.top - st.top, w: r.width, h: r.height, k: t.id === 'mapCtl' ? 30 : t.dataset.site === b.site ? 0.4 : 1 }); }
    const c = toScreen(SITES.colony), cr = SITES.colony.r * V.sc;
    if (b.site !== 'colony') avoid.push({ x: c.x - cr, y: c.y - cr, w: 2 * cr, h: 2 * cr, k: 0.6 });
    avoid.push({ x: s.x - rr, y: s.y - rr, w: 2 * rr, h: 2 * rr, k: 10 }); // never on the site the dice are for
    for (const f of U.crowd.list) { if (f.gone) continue; const q = toScreen(f.path.length ? f.path[f.path.length - 1] : f); avoid.push({ x: q.x - 9, y: q.y - 14, w: 18, h: 20, k: 1.5 }); } // the people, where they stand or are going
    const ov = (x, y) => avoid.reduce((a, r) => a + r.k * Math.max(0, Math.min(x + w, r.x + r.w) - Math.max(x, r.x)) * Math.max(0, Math.min(y + h, r.y + r.h) - Math.max(y, r.y)), 0);
    let best = null;
    for (const [x0, y0] of [[s.x + rr + 8, s.y - h / 2], [s.x - rr - 8 - w, s.y - h / 2], [s.x - w / 2, s.y + rr + 8], [s.x - w / 2, s.y - rr - 8 - h],
      [s.x + rr + 4, s.y + rr * 0.3], [s.x - rr - 4 - w, s.y + rr * 0.3], [s.x + rr + 4, s.y - rr * 0.3 - h], [s.x - rr - 4 - w, s.y - rr * 0.3 - h]]) {
      const x = clamp(x0, 4, V.sw - w - 4), y = clamp(y0, 4, V.sh - h - 4), sc = ov(x, y) + Math.hypot(x - x0, y - y0) * 4;
      if (!best || sc < best.sc) best = { x, y, sc };
    }
    el.style.transform = `translate(${best.x}px,${best.y}px)`;
  }
  // a card in the panel for a beat that wants reading (disasters, the planet's cards, removals, ANGEL)
  function beatCard(b) {
    const hd = `<p class="small muted" style="margin:0">${esc(b.kicker || '')}</p>`;
    return `<div class="bcard ${b.cls || ''}">${b.guide ? `<div class="guide">${esc(b.guide)}</div>` : ''}${b.kicker ? hd : ''}<h3>${esc(b.title)}</h3>${b.html || `<p>${esc(b.body || '')}</p>`}
      <div class="row"><button class="btn go big" id="bOk">${esc(b.ok || 'Continue')}</button></div></div>`;
  }

  // ---------- effects: what the map shows, and the beats ----------
  const PLANET_FX = { thaw: ['gold', 'food'], calmspell: ['gold', 'colony'], wreckshift: ['gold', 'wreck'], warm: ['gold', 'vents'], melt: ['gold', 'caves'], quiet: ['quiet', 'hole'], night: ['night', 'colony'],
    storm: ['wind', 'colony'], whiteout: ['whiteout', 'caves'], tremor: ['tremor', 'hole'], gas: ['gas', 'hole'], worms: ['worms', 'colony'], bloom: ['bloom', 'hole'], snap: ['frost', 'colony'], crust: ['red', 'caves'], vein: ['gold', 'hole'] };
  const DIS_FX = { fog: 'fog', surge: 'surge', storm: 'storm', famine: 'famine' };
  function handleFx(list) {
    const st = U.st;
    for (const e of list) {
      if (e.fx === 'send') { const m = st.missions[e.iid]; if (m) addFx('build', null, 1.2, { pos: CM.SPOTS.plaza }); Snd.play('tap'); }
      if (e.fx === 'wake') Snd.play('reveal');
      if (e.fx === 'build') { U.fresh = U.fresh || {}; U.fresh[e.b] = now(); const i = st.buildings.findIndex(b => b.iid === e.b); if (i >= 0) addFx('build', null, 1.4, { pos: CM.domePos(i) }); }
      if (e.fx === 'demolish') addFx('dust', 'colony', 1.4);
      if (e.fx === 'laser') { U.laser = 1; Snd.play('worm'); }
      if (e.fx === 'collapse') addFx('collapse', 'hole', 1.6);
      if (e.fx === 'roll') addBeat({ kind: 'dice', e, site: siteOf({ def: e.def }), hold: !!(U.guide && !U.guide.seen.roll), start() { if (this.hold) { U.guide.seen.roll = true; this.guide = X.guide.roll; this.card = true; } } });
      if (e.fx === 'raid') addBeat({ kind: 'dice', raid: true, e, site: 'colony' });
      if (e.fx === 'removal') { Snd.play('schism'); const z = C.czarDef(e.czar), you = e.from === me(), got = e.to === me(); addBeat({ card: true, cls: 'bad', kicker: 'A Czar loses the seat', title: `${z.icon} ${you ? 'You lose' : fn(e.from) + ' loses'} the ${z.name} seat`, html: `<p>${esc(e.reason.charAt(0).toUpperCase() + e.reason.slice(1))}</p><p class="small muted">The rule: ${esc(z.removal)}</p><p><b>${got ? 'The seat passes to you.' : `The seat passes to ${esc(fn(e.to))}.`}</b> ${esc(fn(e.from))} loses ${-X.influence.removed} influence.</p>${got ? `<p class="small">${esc(z.power)}</p>` : ''}`, site: 'colony' }); }
      if (e.fx === 'disaster') { const ty = DIS_FX[e.id] || 'red'; addBeat({ card: true, cls: 'dis', kicker: e.at ? `The Aether reached ${e.at}` : 'A disaster', title: e.name, html: `<p>${esc(e.text)}</p>${e.at ? `<p class="small muted">Every 10 Aether brings a disaster; at ${X.aether.collapseAt} the planet rejects the colony. ${esc(fn(C.czar(U.st, 'aether')))}, the Aether Regulator, now decides who pays.</p>` : ''}`, site: ty === 'famine' ? 'food' : 'hole', start() { U.flash = 1; addFx(ty, this.site, 3.2); Snd.play('over'); } }); }
      if (e.fx === 'planet') {
        const card = X.planet.cards.find(c => c.id === e.card), pf = PLANET_FX[e.card] || [card.mood === 'help' ? 'gold' : 'red', 'colony'];
        let site = pf[1];
        if (e.card === 'vein') { const lv = Object.keys(st.moods).find(k => /^hole\d/.test(k) && st.moods[k].mood === 'generous'); if (lv) site = lv; }
        const gk = U.guide && !U.guide.seen.planet ? (U.guide.seen.planet = true, X.guide.planet) : null;
        addBeat({ card: true, cls: card.mood === 'fight' ? 'bad' : card.mood === 'help' ? 'good' : '', guide: gk, kicker: card.mood === 'fight' ? 'The planet fights back' : card.mood === 'help' ? 'The planet gives' : 'The planet is quiet', title: card.name, body: card.text, site,
          start() { addFx(pf[0], site, 3.4, { sites: e.card === 'whiteout' ? ['caves', 'spire'] : null }); } });
      }
      if (e.fx === 'overbuild-announce') addBeat({ card: true, cls: 'over', kicker: 'The terraformers', title: 'The terraformers have published a schedule', body: `The surface will shift in ${e.rounds} rounds. Nothing can stop it. Which site it takes: ANGEL says it is under review. Watch the east edge of the map.`, site: 'spire' });
      if (e.fx === 'overbuild-reveal') addBeat({ card: true, cls: 'over', kicker: 'The terraformers', title: 'Sites confirmed', body: e.site === 'colony' ? 'The shift will cut through the colony itself. It lands at the end of next round.' : `The shift will take the ${C.place(e.site).name} (ringed in red on the map). It lands at the end of next round. Anyone sent there will be pulled back; the site will be glass.`, site: e.site === 'colony' ? 'colony' : e.site });
      if (e.fx === 'overbuild') addBeat({ card: true, cls: 'over', kicker: 'The Overbuild', title: st.world.overbuild.name, body: e.site === 'colony' ? 'The terraformers cut through the colony. A building is gone.' : `The ${C.place(e.site).name} is under glass, for good. The Crown loses a territory in the stack.`, site: e.site === 'colony' ? 'colony' : e.site, start() { U.flash = 1; addFx('glass', this.site, 3.4); Snd.play('over'); } });
      if (e.fx === 'declassify') { Snd.play('reveal'); const r = U.st.tsp.find(x => x.id === e.record); if (r) { const did = r.decisions.length ? `While it was withheld, you sent people out ${r.decisions.length} time${r.decisions.length > 1 ? 's' : ''}: ${r.decisions.slice(0, 4).map(d => `${d.n} to ${d.mission} (round ${d.round})`).join('; ')}${r.decisions.length > 4 ? '…' : ''}.` : 'While it was withheld, you sent nobody out.'; addBeat({ card: true, cls: 'angel', kicker: 'ANGEL', title: 'ANGEL declassified a record', html: `<p>In round ${r.round}, it told you: “${esc(r.shown)}”</p><p><b>${esc(r.withheld)}</b></p><p>${esc(did)}</p>${r.outcome ? `<p class="muted">${esc(r.outcome)}</p>` : ''}<p class="small muted">ANGEL's reason: ${esc(r.why)}</p>` }); } }
      if (e.fx === 'creed') addBeat({ card: true, cls: 'good', kicker: 'The stack underneath', title: 'A new creed', body: `${FX[e.fac].name}'s schism in the stack is over. A new creed, ${e.name}, has crystallized. ${fn(e.fac)} gains +${X.world.derivedInfluence} influence, and their colonists will now wake believing it. Who they will serve may change.`, site: 'colony' });
      if (e.fx === 'round' && U.guide && e.round >= 2) { addBeat({ card: true, cls: 'good', kicker: 'The guided round', title: 'Round 1 done', body: X.guide.end, site: 'colony' }); U.guide = null; try { localStorage.setItem('cn:guide', 'done'); } catch (er) { /* blocked */ } }
    }
  }

  // ---------- the modal: sheets, the menu, the welcome and the end (never the game's own events) ----------
  function queue(m) { U.mq.push(m); if (!U.modal) nextModal(); }
  function nextModal() {
    const m = U.mq.shift();
    if (!m) { U.modal = null; $('modal').classList.remove('on'); render(); pump(); return; }
    U.modal = m; $('modal').classList.add('on');
    const box = $('mbox'); box.className = 'mbox ' + (m.cls || '');
    if (m.kind === 'text') box.innerHTML = `<h2>${esc(m.title)}</h2><p>${esc(m.text)}</p><div class="mbtns"><button class="btn go" id="mOk">${esc(m.ok || 'Continue')}</button></div>`;
    else if (m.kind === 'html') { box.innerHTML = m.html; for (const [id, f] of Object.entries(m.on || {})) { const el = $(id); if (el) el.onclick = f; } return; }
    $('mOk').onclick = closeModal;
  }
  function closeModal() { nextModal(); }
  U.closeModal = () => { if (U.modal) closeModal(); else if (U.beat) closeBeat(); else if (U.st) render(); };

  // ---------- sheets ----------
  function sheet(html, on) { queue({ kind: 'html', html: html + '<div class="mbtns"><button class="btn go" id="shOk">Close</button></div>', on: Object.assign({ shOk: closeModal }, on || {}) }); }
  function influenceSheet(f) {
    const st = U.st, F = st.f[f], P = F.parts;
    const names = { building: 'Buildings controlled', slot: 'Missions in their slot', renown: 'Renown', trait: 'Their trait', relic: 'Relics', world: 'The stack (creeds, schisms)', materials: 'Materials at the end', removed: 'Czar seats lost', aether: 'Aether penalties' };
    const hand = C.handOf(st, f);
    sheet(`<h2 style="color:${col(f)}">${esc(FX[f].name)}${f === me() ? ' (you)' : ''}: ${F.inf} influence</h2>
      <p class="small">${esc(FX[f].blurb)} Creed now: <b>${esc(C.docName(st, C.doctrineOf(st, f)))}</b>.</p>
      <p class="small"><b>${esc(X.traits[f].name)}.</b> ${esc(X.traits[f].text)}</p>
      <p class="small">Seats: ${C.seatsOf(st, f).map(z => `${C.czarDef(z).icon} ${esc(C.czarDef(z).name)}`).join(', ') || 'none'}.</p>
      <p class="small">Holds ${hand.length} colonist${hand.length === 1 ? '' : 's'} and ${F.soldiers} soldier${F.soldiers === 1 ? '' : 's'}. Stock: ${Object.keys(F.stock).filter(k => F.stock[k]).map(k => `${F.stock[k]} ${ITEM(k)}`).join(' ') || 'nothing'}.</p>
      <h3 style="margin-top:10px">Where it came from</h3>${Object.keys(names).filter(k => P[k]).map(k => `<p class="small">${esc(names[k])}: <b>${P[k] > 0 ? '+' : ''}${P[k]}</b></p>`).join('') || '<p class="small muted">Nothing yet.</p>'}
      <h3 style="margin-top:10px">How influence is earned</h3>${X.influence.sources.map(x => `<p class="small">· ${esc(x)}</p>`).join('')}<p class="small muted">The game ends when the cryo deck is empty. Most influence wins.</p>`);
  }
  function colonySheet() {
    const st = U.st, E = C.powerBalance(st);
    const bs = st.buildings.map(b => { const d = C.bdef(b.def), c = C.controller(st, b); return `<p class="small"><b>${esc(d.name)}</b>${c ? ` <span style="color:${col(c)}">· ${esc(fn(c))}</span>` : ' · nobody'}${C.bOn(st, b) ? '' : ' · <span style="color:#ffb4a0">offline</span>'}${b.eng.length ? ` · engineers: ${b.eng.map(id => esc(st.col[id].name)).join(', ')}` : ''}<br><span class="muted">${esc(d.text)}${d.power ? ` Uses ${d.power} ⚡.` : ''}</span></p>`; }).join('');
    sheet(`<h2>The colony</h2><p class="small">${st.buildings.length} of ${C.space(st)} plots built. Power: makes ${E.make} ⚡ a round (the Ark gives ${X.energy.ark}), buildings use ${E.need}; ${st.supply.energy} in store.</p>${bs}
      <p class="small">Public Works: ${C.worksAt(st, 'food')} at the Food Plants, ${C.worksAt(st, 'salvage')} at Ship Salvage${C.everyRound() ? ' (+1 each, every round)' : ''}. Garrison: ${st.garrison} soldiers. Food: makes ${C.foodForecast(st).make} a round, eats ${C.foodForecast(st).eat}.</p>
      <p class="small">Hospital: ${st.hospital.length} of ${C.hospitalCap(st)} beds${st.hospital.length ? ': ' + st.hospital.map(h => `${esc(st.col[h.id].name)} (back in round ${h.back})`).join(', ') : ''}. Beyond the beds, the hurt die.</p>
      <p class="small">The Hole: ${st.hole.depth} of ${st.hole.max} levels. The cryo deck: ${st.deck.length} still asleep.</p>`);
  }
  function stackSheet() {
    const st = U.st, w = st.world;
    const rows = FACS.map(f => { const c = w.civs[f], r = CN.reading(w, f), d = CN.doc(w, c.doctrine), rung = CN.angel.rung(w, f); const S = ['', 'Seeding', 'Consolidation', 'Strain', 'Fracture', 'Collapse or Reform']; return `<p class="small"><b style="color:${col(f)}">${esc(c.name)}</b>, Layer ${c.layer}: <b>${esc(d.name)}</b>. Belief reads ${esc(S[r.stageLo])}${r.stageHi !== r.stageLo ? ' to ' + esc(S[Math.min(5, r.stageHi)]) : ''} (${r.conf}% sure).${c.schism ? ' <b>Split by a schism.</b>' : ''} ANGEL: ${esc(G.CN_DATA.angel.ladder.rungs[rung].name)}${C.frozen(st, f) ? ' (pods frozen)' : ''}.</p>`; }).join('');
    const recs = st.tsp.filter(r => r.revealed);
    const ob = w.overbuild;
    sheet(`<h2>The stack underneath</h2><p class="small">The cryo-stack your colonists wake from. Each layer's creed ages, strains and can split, and its colonists carry whatever it believes when they wake. Deaths and hunger up here strain the layer they came from. ANGEL watches all of it.</p>${rows}
      <p class="small">${ob.struck ? `The Overbuild has struck.` : ob.announced ? `The Overbuild is coming: ${Math.max(0, Math.ceil((ob.strikeAt - w.t) / X.world.cyclesPerRound))} round${Math.ceil((ob.strikeAt - w.t) / X.world.cyclesPerRound) === 1 ? '' : 's'} left.` : 'The terraformers have published nothing yet.'}</p>
      <h3 style="margin-top:10px">Declassified</h3>${recs.length ? recs.map(r => `<p class="small">Round ${r.round}: “${esc(r.shown)}” <b>${esc(r.withheld)}</b></p>`).join('') : '<p class="small muted">Nothing yet. ANGEL may be holding something back.</p>'}
      <p class="small"><a href="stack.html" style="color:var(--gilt)">Open the stack sandbox (the Dec 18 slice) ›</a></p>`);
  }
  function logSheet() {
    const st = U.st;
    sheet(`<h2>What happened</h2><div class="loglist">${st.log.slice(-60).reverse().map(l => `<div style="--c:${l.fac ? col(l.fac) : l.kind === 'disaster' ? '#a07ae0' : '#555'}"><span class="muted">R${l.r}</span> ${esc(l.text)}</div>`).join('')}</div>`);
  }
  function aetherSheet() {
    const st = U.st, ae = X.aether;
    sheet(`<h2>Aether: ${st.aether} of ${ae.collapseAt}</h2><p class="small">The colony fouls the planet: +${ae.perRound} a round, +1 more for every ${ae.perBuildings} buildings, more from risky buildings and from the laser fired without Refined Aether. Scrubbers and quiet ice bring it down.</p>
      ${ae.thresholds.map(t => `<p class="small"><b>${t.at}: ${esc(t.name)}</b>${st.aether >= t.at ? ' (happened)' : ''}. ${esc(t.text)} Whoever the Regulator chooses loses ${-t.penalty} influence.</p>`).join('')}
      <p class="small"><b>${ae.collapseAt}: the planet rejects the colony.</b> The game ends at once.</p><p class="small muted">ANGEL forecasts the planet's next card. It is not always honest about the hard ones.</p>`);
  }
  $('aeth').onclick = () => { if (U.st) aetherSheet(); };
  $('colonyBtn').onclick = () => { if (U.st) colonySheet(); };
  function howTo() {
    sheet(`<h2>How to play</h2>
      <p>You lead one of four factions, one per layer of the cryo-stack, waking onto a frozen planet. <b>Most influence when the cryo deck runs out wins.</b> A game is about 10 rounds and 20 to 40 minutes.</p>
      <p><b>The map</b> is the planet from above: the colony and its cryo vault in the middle, the work sites out on the ice, the Hole to the south-east. Every colonist is a figure (hooded miners, engineers in yellow hard hats, soldiers in helmets) in the colour of the faction they serve. Drag to look around, pinch or use the wheel to zoom, ⌖ to see it all. Tap any place to see what it needs, its danger and its pay.</p>
      <p><b>Every round:</b> the Mission Czar deals missions onto the map, one in each faction's slot. The Provisioner-General wakes colonists; the Cryo-Warden gives each faction one (some creeds won't serve each other) and sends the rest to Public Works. The Architect builds. Everyone posts engineers to control buildings (+1 a round each). Then everyone takes turns <b>sending people to missions</b>.</p>
      <p><b>Missions</b> succeed if any one need is met: enough soldiers, enough civilians, or the right engineer. Each soldier rolls a die against the threat. Lose, and the soldiers fall and civilians are hurt. A failed mission loses its people and shakes the Hole.</p>
      <p><b>Czars</b> hold real power and lose their seat automatically when they break their rule. Tap a faction at the top to see its seats and how influence is earned.</p>
      <p><b>The planet</b> answers each round: some cards help, some fight. The Aether gauge brings disasters at 10, 20 and 30, and ends the colony at 40. The laser digs the Hole deeper: richer missions, fouler air.</p>
      <p><b>Underneath</b>, the stack's creeds age and split; ANGEL freezes pods, forecasts the planet, and sometimes holds the truth back. The terraformers' Overbuild will take part of the surface. Nobody can stop it.</p>`);
  }
  $('tHow').onclick = howTo;
  function menu() {
    queue({ kind: 'html', html: `<h2>Menu</h2><div class="grid" style="grid-template-columns:1fr">
      <button class="btn opt" id="mRes"><span class="t">Resume</span></button>
      <button class="btn opt" id="mHow"><span class="t">How to play</span></button>
      <button class="btn opt" id="mInf"><span class="t">Influence: how to win</span></button>
      <button class="btn opt" id="mStack"><span class="t">The stack underneath</span><span class="c">Creeds, schisms, ANGEL, the Overbuild</span></button>
      <button class="btn opt" id="mLog"><span class="t">What happened</span><span class="c">The round log</span></button>
      <button class="btn opt" id="mFast"><span class="t">Speed (fast bots): ${U.speed}×</span><span class="c">How fast the others' turns and the walking go. Tap to switch (1×, 2×, 4×)</span></button>
      <button class="btn opt" id="mSnd"><span class="t">Sound: ${Snd.on ? 'on' : 'off'}</span></button>
      <button class="btn opt" id="mQuit"><span class="t">Save and quit</span><span class="c">Continue later from the title screen</span></button></div>`,
      on: { mRes: closeModal, mHow: () => { closeModal(); howTo(); }, mInf: () => { closeModal(); influenceSheet(me()); }, mStack: () => { closeModal(); stackSheet(); }, mLog: () => { closeModal(); logSheet(); },
        mFast: () => { cycleSpeed(); closeModal(); menu(); }, mSnd: () => { Snd.set(!Snd.on); closeModal(); menu(); }, mQuit: () => { U.mq = []; closeModal(); saveNow(); toTitle(); } } });
  }
  $('menuBtn').onclick = () => { if (U.st) menu(); };

  // ---------- saving ----------
  function saveInfo() { const st = U.st; return { label: `CryoNation · round ${st.round}`, detail: `${FX[me()].name}, ${st.f[me()].inf} influence · ${C.score(st)[0].fac === me() ? 'leading' : fn(C.score(st)[0].fac) + ' leads'}` }; }
  function payload() { return U.st && !U.st.over && !U.ended ? { st: U.st, guide: U.guide } : null; }
  function saveNow() { const p = payload(); if (p && GS) GS.saveLocal(p, saveInfo()); }
  U.saveNow = saveNow;
  if (GS) { GS.whoMoves = () => []; GS.autosave(payload, () => saveInfo(), 10000); }

  // ---------- drag one of your people onto a site ----------
  function dragFrom(el) {
    el.addEventListener('pointerdown', e => {
      const id = el.dataset.u, x0 = e.clientX, y0 = e.clientY; let ghost = null;
      const move = ev => {
        if (!ghost && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) { ghost = el.cloneNode(true); ghost.id = 'ghost'; ghost.classList.add('on'); document.body.appendChild(ghost); try { el.setPointerCapture(ev.pointerId); } catch (er) { /* gone */ } }
        if (ghost) { ghost.style.transform = `translate(${ev.clientX - 40}px,${ev.clientY - 26}px)`; const k = dropSite(ev.clientX, ev.clientY); for (const h of document.querySelectorAll('#marks .drop')) h.classList.remove('drop'); if (k) for (const h of document.querySelectorAll(`#marks [data-site="${k}"]`)) h.classList.add('drop'); }
      };
      const up = ev => {
        el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
        if (!ghost) return;
        ghost.remove(); U.noClickUntil = now() + 0.3;
        const k = dropSite(ev.clientX, ev.clientY); if (!k) return;
        const ms = missionsAt(U.st, /^hole\d/.test(k) ? 'hole' : k, true).filter(m => !/^hole\d/.test(k) || siteOf(m) === k);
        if (!ms.length) { flashLast(`No mission at the ${SITES[k].label} this round.`); return; }
        U.selSite = /^hole/.test(k) ? 'hole' : k;
        if (ms.length === 1 || ms.some(m => m.iid === U.selM)) U.selM = ms.some(m => m.iid === U.selM) ? U.selM : ms[0].iid;
        if (U.pick.units.indexOf(id) < 0) U.pick.units.push(id);
        U.dragTip = true; Snd.play('tap'); render();
        caption(`${U.st.col[id].name} will go to ${ms.length === 1 || U.selM ? C.mdef(U.st.missions[U.selM].def).name : SITES[k].label}. Drag more, or tap Send.`, false, me());
      };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }
  function dropSite(cx, cy) {
    const r = $('stage').getBoundingClientRect(); if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
    const hitEl = [...document.querySelectorAll('#marks [data-site]')].find(h => { const b = h.getBoundingClientRect(); return cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom; });
    return hitEl ? hitEl.dataset.site : siteAt(toWorld(cx - r.left, cy - r.top));
  }

  // ---------- the map's own buttons: speed, see it all, zoom ----------
  function cycleSpeed() { U.speed = U.speed === 1 ? 2 : U.speed === 2 ? 4 : 1; try { localStorage.setItem('cn:speed', String(U.speed)); } catch (e) { /* blocked */ } $('spd').textContent = U.speed + '×'; caption(`Speed ${U.speed}×: the others' turns and the walking go ${U.speed === 1 ? 'at their normal pace' : U.speed + ' times as fast'}.`); }
  $('spd').onclick = e => { e.stopPropagation(); cycleSpeed(); Snd.play('tap'); };
  $('home').onclick = e => { e.stopPropagation(); camHome(); Snd.play('tap'); };
  $('zin').onclick = e => { e.stopPropagation(); zoomAt(V.sw / 2, V.sh / 2, U.cam.z * 1.5); };
  $('zout').onclick = e => { e.stopPropagation(); zoomAt(V.sw / 2, V.sh / 2, U.cam.z / 1.5); };

  // ---------- start, continue, end ----------
  function toTitle() { U.botAt = 0; U.st = null; U.ended = false; U.mq = []; U.modal = null; U.skipBeats(); $('modal').classList.remove('on'); $('title').style.display = 'flex'; if (U.card) U.card.render(); }
  function start(st, opts) {
    opts = opts || {};
    U.st = st; U.ended = false; U.mq = []; U.modal = null; U.selM = null; U.selSite = null; U.pick = { units: [], soldiers: 0, garrison: 0 }; U.mfx = []; U.tok = {}; U.crowd = new CM.Crowd(); U.beats = []; U.beat = null; U.caps = []; U.cap = null; U.worksPick = null;
    U.cam = { x: CM.W / 2, y: CM.H / 2, z: 1 }; U.camGoal = null;
    U.last = st.log[st.log.length - 1] || null;
    $('modal').classList.remove('on'); $('title').style.display = 'none';
    let seen = false; try { seen = localStorage.getItem('cn:guide') === 'done'; } catch (e) { /* blocked */ }
    U.guide = opts.guide !== undefined ? opts.guide : (opts.fresh && !seen && !TEST ? { seen: {} } : null);
    syncCrowd(true);
    requestAnimationFrame(() => { resize(); render(); });
    if (opts.fresh && U.guide) queue({ kind: 'text', cls: 'good', title: `You are ${FX[me()].name}`, text: `${X.guide.start.replace('{you}', FX[me()].name)} ${FX[me()].blurb} The map is the planet from above: your people are the figures in your colour. This first round, a note explains each step as it comes, and the map lights up where to look.`, ok: 'Begin round 1' });
    else setTimeout(() => { render(); pump(); }, 50);
    saveNow();
  }
  U.start = start;
  // the faction picker
  U.fac = 'midsole';
  function renderPicker() {
    $('tFac').innerHTML = FACS.map(f => `<button class="btn${U.fac === f ? ' on' : ''}" data-f="${f}" style="--c:${col(f)}"><b style="color:${col(f)}">${esc(FX[f].name)}</b><small>${X.czars.filter(z => z.start === f).map(z => z.icon + ' ' + z.short).join(', ')}</small></button>`).join('');
    for (const b of $('tFac').querySelectorAll('[data-f]')) b.onclick = () => { U.fac = b.dataset.f; renderPicker(); Snd.play('tap'); };
  }
  renderPicker();
  $('tNew').onclick = () => {
    Snd.unlock();
    const sv = GS && GS.loadLocal();
    if (sv && sv.payload && !confirm('Start a new colony? Your saved one will be replaced.')) return;
    const seed = +(qs.get('seed') || 0) || ((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    start(C.newGame(seed, { faction: U.fac }), { fresh: true });
  };
  $('tSound').onclick = () => { Snd.set(!Snd.on); $('tSound').textContent = 'Sound: ' + (Snd.on ? 'on' : 'off'); };
  $('tSound').textContent = 'Sound: ' + (Snd.on ? 'on' : 'off');
  function resume(sv) { const p = sv && sv.payload; if (!p || !p.st || p.st.game !== 'cryonation-colony') return; start(p.st, { guide: p.guide || null }); }
  if (GS) U.card = GS.mountContinue($('tMenu'), { local: resume });
  if (onShelf) $('back').hidden = false;

  function endGame() {
    if (U.ended) return; U.ended = true; clearTimeout(U.timer);
    const st = U.st, sc = C.score(st), place = sc.findIndex(x => x.fac === me()) + 1, max = Math.max(1, sc[0].inf);
    const why = st.end === 'deck' ? 'Every colonist is awake. The colony stands.' : st.end === 'collapse-aether' ? 'The Aether reached 40 and the planet rejected the colony.' : st.end === 'collapse-famine' ? 'Two famines in a row broke the colony.' : 'The charter ran out.';
    const P = st.f[me()].parts, names = { building: 'buildings', slot: 'your slot\'s missions', renown: 'renown', trait: X.traits[me()].name, relic: 'relics', world: 'the stack', materials: 'materials', removed: 'seats lost', aether: 'Aether penalties' };
    const S = st.stats;
    queue({ kind: 'html', html: `<h2>${st.winner === me() ? 'Your faction leads the colony' : `${esc(FX[st.winner].name)} leads the colony`}</h2><p>${esc(why)} ${st.round} rounds.</p>
      <div class="bars">${sc.map(x => `<div class="b"><span style="color:${col(x.fac)};font-weight:700">${esc(fn(x.fac))}${x.fac === me() ? ' (you)' : ''}</span><i style="width:${Math.max(4, 100 * Math.max(0, x.inf) / max)}%;background:${col(x.fac)}"></i><b>${x.inf}</b></div>`).join('')}</div>
      <p class="small">You came ${['', 'first', 'second', 'third', 'fourth'][place]}. Your influence: ${Object.keys(names).filter(k => P[k]).map(k => `${names[k]} ${P[k] > 0 ? '+' : ''}${P[k]}`).join(', ')}.</p>
      <p class="small">${S.missionsOk} missions succeeded and ${S.missionsFail} failed. ${S.hurt} hurt, ${S.killed} lost. ${S.disasters} disaster${S.disasters === 1 ? '' : 's'}; the planet fought back ${S.planetFights} times and gave ${S.planetHelps}. ${S.removals} Czar${S.removals === 1 ? '' : 's'} removed. The Hole reached ${st.hole.depth} level${st.hole.depth === 1 ? '' : 's'}.</p>
      <p class="small">${st.tsp.filter(r => r.revealed).length} things ANGEL held back were declassified.</p><p style="font-family:var(--serif);font-style:italic">Was ANGEL protecting you, or steering you?</p>
      <div class="mbtns"><button class="btn" id="eLog">What happened</button><button class="btn go" id="eDone">Back to the title</button></div>`,
      on: { eLog: () => { closeModal(); logSheet(); U.mq.push(U.lastEnd); }, eDone: () => { closeModal(); toTitle(); } } });
    U.lastEnd = U.mq[U.mq.length - 1];
    if (GS) GS.clearLocal();
    let name = 'You', cid = 'local'; try { name = (JSON.parse(localStorage.getItem('arcade:profile') || '{}').name) || 'You'; cid = localStorage.getItem('arcade:cid') || 'local'; } catch (e) { /* blocked */ }
    const detail = { type: 'arcade:result', v: 1, game: 'cryonation', matchId: 'local-' + st.seed, mode: 'bots', rounds: st.round,
      players: sc.map((x, i) => x.fac === me() ? { name, cid, bot: false, local: true, place: i + 1, won: i === 0, score: x.inf } : { name: FX[x.fac].name, cid: 'bot-' + x.fac, bot: true, place: i + 1, won: i === 0, score: x.inf }) };
    try { if (G.parent && G.parent !== G) G.parent.postMessage(detail, '*'); } catch (e) { /* no parent */ }
    G.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }

  // ---------- the title: the same planet from above, with a few people out working ----------
  const tcv = $('titleCv'), tg = tcv.getContext('2d');
  const TV = { sw: 0, sh: 0, dpr: 1, sc: 1, ox: 0, oy: 0, layerScale: 1 };
  const tCrowd = new CM.Crowd(); let tNext = 0, tPhase = 0;
  const tSites = ['wreck', 'vents', 'hole2', 'caves', 'food', 'heliostat', 'salvage', 'hole1', 'spire', 'training'];
  function titleTargets() {
    const out = [], facs = ['crown', 'midsole', 'warrens', 'abyss'], kinds = ['miner', 'engineer', 'soldier', 'miner'];
    for (let i = 0; i < 16; i++) { const f = facs[i % 4], site = tSites[(i + tPhase) % tSites.length], away = (i + tPhase) % 3 !== 0; const anchor = away ? SITES[site] : CM.QUARTERS[f]; out.push({ key: 't' + i, kind: kinds[i % 4], col: CM.FAC_COL[f], place: away ? site : 'colony', spot: CM.spotAt(anchor, i % 5, 5, 15), act: away ? 'work' : 'idle' }); }
    return out;
  }
  function drawTitle(t, dt) {
    if ($('title').style.display === 'none') return;
    const r = tcv.getBoundingClientRect(), d = Math.min(2, G.devicePixelRatio || 1);
    const H = Math.round(r.height * (G.__coverFull ? 1 : r.width < 700 && r.height > r.width ? 0.62 : 0.86));
    if (TV.sw !== Math.round(r.width) || TV.shF !== H) {
      TV.sw = Math.round(r.width); TV.sh = Math.round(r.height); TV.shF = H; TV.dpr = d; tcv.width = r.width * d; tcv.height = r.height * d;
      TV.sc = Math.max(TV.sw / CM.W, H / CM.H) * 1.05; TV.layerScale = Math.min(1.6, Math.max(0.5, Math.round(TV.sc * d * 20) / 10));
      TV.ox = TV.sw / 2 - CM.W * 0.56 * TV.sc; TV.oy = H / 2 - CM.H * 0.6 * TV.sc;
      if (!tCrowd.list.length) tCrowd.sync(titleTargets(), true);
    }
    if (t > tNext) { tNext = t + 4.5; tPhase++; tCrowd.sync(titleTargets(), false); }
    tCrowd.step(dt || 0.016, 1);
    CM.frame(tg, TV, { time: t, depth: 3, glassed: {}, moods: { vents: 'generous', caves: 'hostile' }, aether: 16, terra: 0, frozen: {}, lit: { wreck: 1, vents: 1, hole2: 1, food: 1 }, hint: [], sel: null, obTarget: null,
      buildings: [0, 1, 2, 3, 4, 5, 6].map(i => ({ pos: CM.domePos(i), on: i !== 4, ctl: ['crown', 'midsole', 'warrens', null, 'abyss', 'midsole', 'crown'][i], def: ['greenhouse', 'yard', 'thermal', 'barracks', 'ward', 'hydro', 'annex'][i] })), crowd: tCrowd, fx: [], laser: 0, flash: 0 });
  }

  // ---------- go ----------
  addEventListener('resize', () => { if (U.st) { resize(); render(); } });
  if (G.ResizeObserver) new ResizeObserver(() => { if (U.st) { resize(); } }).observe($('stage'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  requestAnimationFrame(loop);
  if (qs.get('resume') === '1' && GS) { const sv = GS.loadLocal(); if (sv) resume(sv); }
})(window);
