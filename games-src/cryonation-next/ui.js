/* CryoNation (next): the screen. The planet from above (map.js): the colony and its cryo vault in the middle, the
 * sites out on the ice, every colonist a little figure who walks out to a mission and home again. The top bar shows the
 * round, the colony's stores and the Aether, and the four factions' scores; the panel says whose step it is and, on
 * yours, what you can do. Bots take their steps one beat at a time; dice roll beside the site; one caption at a time
 * tells what just happened. The screen only reads the state and sends actions through CX.apply; walking is
 * presentation only. Hidden things (the bots' plans before the reveal, other factions' stashes, anything private to
 * another seat) are never shown. Steps 2 and 3 add panels through U.ext (see ui-ai.js). */
(function (G) {
  'use strict';
  const CX = G.CX, X = G.CX_DATA, CM = G.ColonyMap, Snd = G.CNSound, GS = G.GameSave;
  const SITES = CM.SITES, FACS = CX.FACS, FX = X.factions;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const qs = new URLSearchParams(location.search);
  const TEST = qs.get('test') === '1';
  const col = f => FX[f] ? FX[f].color : f === 'hole' ? '#c9a24f' : '#9aa3ab', fn = f => CX.fname(f);
  const now = () => performance.now() / 1000;
  const U = G.__cx = { st: null, ended: false, mq: [], modal: null, guide: null, speed: 1, fac: 'zenith', last: null, beats: [], beat: null, caps: [], cap: null, mfx: [],
    cam: { x: CM.W / 2, y: CM.H / 2, z: 1 }, crowd: new CM.Crowd(), botAt: 0, plan: {}, selM: null, pickSet: null, bsel: null, ext: [] };
  try { const sp = +localStorage.getItem('cnx:speed'); U.speed = [1, 2, 4].indexOf(sp) >= 0 ? sp : 1; } catch (e) { /* storage blocked */ }
  const onShelf = /\/games\//.test(location.pathname);
  const PHASE = { start: 'A new round', wake: 'Pods open', orders: 'The AI\'s orders', propose: 'Missions posted', admin: 'The AI recommends', president: 'The President backs one', pitboss: 'Choosing missions', assign: 'Sending people', resolve: 'Missions', build: 'Building', share: 'Food', planet: 'The planet', end: 'Round end' };
  const STEP_CZAR = { admin: 'admin', president: 'president', pitboss: 'pitboss', hurt: 'pitboss', build: 'president', approve: 'resource', share: 'food', strike: 'rep' };
  const me = () => U.st.player;
  const mine = s => s && s.who === me();
  const siteOf = iid => CX.mdef(U.st.missions[iid].def).site;
  const tagSite = site => /^hole\d/.test(site) ? 'hole' : site;
  const spot = site => site === 'colony' ? CM.SPOTS.plaza : SITES[site];
  const RESV = ['o2', 'energy', 'food', 'metal'];
  const hearts = c => '♥'.repeat(Math.max(0, c.health));
  const specI = c => X.specs[c.spec].icon;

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
  function camShow(site) {
    const p = SITES[site]; if (!p || U.cam.z <= 1.01) return;
    const s = toScreen(p); if (s.x > 40 && s.x < V.sw - 40 && s.y > 50 && s.y < V.sh - 30) return;
    U.camGoal = { x: p.x, y: p.y, z: U.cam.z };
  }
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
    if (gest.moved) U.noClickUntil = now() + 0.25;
    else if (gest.kind === 'pan' && e.type === 'pointerup' && e.target === cv) { const r = stage.getBoundingClientRect(); const s = siteAt(toWorld(e.clientX - r.left, e.clientY - r.top)); if (s) siteTap(s); }
    if (!Object.keys(ptrs).length) gest = null;
  };
  stage.addEventListener('pointerup', endPtr); stage.addEventListener('pointercancel', endPtr);
  stage.addEventListener('wheel', e => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, U.cam.z * (e.deltaY < 0 ? 1.18 : 1 / 1.18)); }, { passive: false });
  function siteAt(w) {
    let best = null, bd = 1e9;
    for (const k of Object.keys(SITES)) {
      const p = SITES[k]; if (p.kind === 'level') continue;
      const d = Math.hypot(w.x - p.x, w.y - p.y), reach = Math.max(p.r, 24 / V.sc);
      if (d < reach && d / reach < bd) { bd = d / reach; best = k; }
    }
    return best;
  }

  // ---------- the people ----------
  function targets(st) {
    const groups = {}, out = [];
    const put = (key, kind, colr, place, anchor, act, opt) => {
      const gk = place + '|' + Math.round(anchor.x) + ',' + Math.round(anchor.y);
      const grp = groups[gk] || (groups[gk] = { anchor, items: [], spread: (opt && opt.spread) || 15 });
      grp.items.push(Object.assign({ key, kind, col: colr, place, act, ring: opt && opt.ring }, opt || {}));
    };
    const bpos = {}; st.b.forEach((b, i) => { bpos[b.iid] = CM.domePos(i); });
    const atB = {}; for (const b of st.b) for (const id of b.crew || []) atB[id] = b.iid;
    const preview = st.step && mine(st.step) && st.step.k === 'assign' ? U.plan : {};
    for (const id of Object.keys(st.col)) {
      const c = st.col[id]; if (c.state === 'pod' || c.state === 'dead' || c.state === 'lost') continue;
      const kind = c.spec, cc = col(c.fac), ring = c.lk && c.loyal !== c.fac ? col(c.loyal) : null;
      const iid = c.state === 'mission' ? c.at : preview[id];
      if (iid && st.missions[iid]) { const site = siteOf(iid); put(id, kind, cc, site, spot(site), 'work', { spread: 15, ring }); continue; }
      if (c.state === 'hurt') { put(id, kind, cc, 'colony', CM.SPOTS.hospital, 'heal', { hurt: true, spread: 16, ring }); continue; }
      const from = c.woke === st.round ? CM.SPOTS.vault : null;
      if (atB[id] && bpos[atB[id]] && !(c.away === st.round)) put(id, kind, cc, 'colony', bpos[atB[id]], 'work', { spread: 9, from, ring });
      else put(id, kind, cc, 'colony', CM.QUARTERS[c.fac], c.rest >= st.round ? 'idle' : 'idle', { spread: 13, small: true, from, ring });
    }
    for (const gk of Object.keys(groups)) { const grp = groups[gk]; grp.items.sort((a, b) => a.key < b.key ? -1 : 1); grp.items.forEach((it, i) => { it.spot = CM.spotAt(grp.anchor, i, grp.items.length, grp.spread); out.push(it); }); }
    return out;
  }
  U.targets = targets;
  function syncCrowd(instant) { if (U.st) U.crowd.sync(targets(U.st), instant); }
  U.syncCrowd = syncCrowd;

  // ---------- each frame ----------
  function frameState(t, st) {
    const lit = {}, hint = [];
    for (const c of Object.values(st.col)) if (c.state === 'mission' && st.missions[c.at]) lit[siteOf(c.at)] = true;
    const s = st.step;
    if (s && mine(s) && s.k === 'assign') for (const i of st.attempt) { const k = tagSite(siteOf(i)); if (hint.indexOf(k) < 0 && U.selM !== i) hint.push(k); }
    return { time: t, depth: Math.min(6, st.hole.depth * 2), glassed: {}, moods: {}, aether: st.aether * 40 / X.aether.max, terra: 0, frozen: {}, lit, hint, sel: U.selM ? tagSite(siteOf(U.selM)) : null,
      obTarget: null, buildings: st.b.map((b, i) => { const d = CX.bdef(b.def); return { pos: CM.domePos(i), on: b.staffed && !(b.off >= st.round), ctl: b.owner, def: b.def, mark: d.mark, shape: d.shape, fresh: U.fresh && U.fresh[b.iid] }; }),
      crowd: U.crowd, fx: U.mfx, laser: 0, flash: U.flash || 0, names: U.inked || [] };
  }
  let lastT = 0;
  function loop(ts) {
    const dt = Math.min(0.1, (ts - (lastT || ts)) / 1000); lastT = ts;
    try {
      if (U.st && $('title').style.display === 'none' && V.sw > 0) {
        const t = ts / 1000;
        U.flash = Math.max(0, (U.flash || 0) - dt / 1.4);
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
  U.addFx = addFx;

  // ---------- site tags ----------
  function missionsAt(st, k) { return st.offer.filter(i => tagSite(siteOf(i)) === k); }
  function siteInfo(st, k) {
    const p = SITES[k];
    const picked = st.attempt && st.attempt.length;
    const badges = missionsAt(st, k).map(i => {
      const m = st.missions[i], d = CX.mdef(m.def), on = !picked || st.attempt.indexOf(i) >= 0;
      const n = m.crew.length || (mine(st.step) && st.step.k === 'assign' ? Object.values(U.plan).filter(x => x === i).length : 0);
      return { iid: i, owner: d.owner, text: `${st.aiPick === i ? '◈ ' : ''}${st.presPick === i ? '★ ' : ''}${d.short || d.name}`, n, on };
    });
    let sub = '';
    if (k === 'hole') sub = ['', 'shallow', 'middle', 'deep'][st.hole.depth] + ' levels open';
    if (k === 'colony') sub = `${CX.living(st).length} awake · ${CX.podsLeft(st)} in pods`;
    return { p, label: p.label, sub, badges };
  }
  const short = n => { const d = X.missions.find(x => x.name === n); return d && d.short || n; };
  function renderChips() {
    const box = $('marks'), st = U.st; if (!st || !V.sw) { box.innerHTML = ''; return; }
    const assigning = mine(st.step) && st.step.k === 'assign';
    const keys = ['wreck', 'salvage', 'training', 'heliostat', 'spire', 'caves', 'colony', 'food', 'vents', 'hole'];
    let h = ''; const tight = V.sc < 0.42; U.inked = [];
    for (const k of keys) {
      const I = siteInfo(st, k), live = assigning && I.badges.some(b => b.on);
      h += `<button class="hit${live ? ' live' : ''}" data-site="${k}" aria-label="${esc(I.label)}"></button>`;
      if (tight && !I.badges.length && k !== 'hole' && k !== 'colony') { U.inked.push(k); continue; }
      const sel = U.selM && tagSite(siteOf(U.selM)) === k;
      h += `<button class="tag${live ? ' live' : ''}${sel ? ' sel' : ''}" data-site="${k}" data-tag="${k}"><span class="pill">${tight && I.badges.length ? '' : `<b>${esc(I.label)}</b>`}${I.sub && !tight ? `<small>${esc(I.sub)}</small>` : ''}${I.badges.length ? `<span class="bds">${I.badges.map(b => `<i class="bd${b.on ? '' : ' off'}" style="--c:${col(b.owner)}">${esc(b.text)}${b.n ? ` <u>${b.n}</u>` : ''}</i>`).join('')}</span>` : ''}</span></button>`;
    }
    const key = h + '|' + U.cam.z.toFixed(1) + '|' + V.sw + 'x' + V.sh;
    if (U.chipKey === key) return;
    U.chipKey = key; box.innerHTML = h; box.classList.toggle('tight', tight);
    for (const b of box.querySelectorAll('[data-site]')) b.onclick = e => { e.stopPropagation(); if (now() < (U.noClickUntil || 0)) return; siteTap(b.dataset.site); };
    placeChips();
  }
  U.renderChips = renderChips;
  function placeChips() {
    const box = $('marks'); if (!box.firstChild) return;
    const taken = [];
    for (const id of ['cap', 'mapCtl']) { const el = $(id); if (el && el.offsetParent && el.offsetWidth) taken.push({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }); }
    const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const offMap = s => s.x < -10 || s.y < -10 || s.x > V.sw + 10 || s.y > V.sh + 10;
    for (const el of box.querySelectorAll('[data-site]')) el.style.display = offMap(toScreen(SITES[el.dataset.site])) ? 'none' : '';
    for (const el of box.querySelectorAll('.hit')) {
      const p = SITES[el.dataset.site], s = toScreen(p);
      if (el.style.display === 'none') continue;
      const size = clamp(p.r * 2 * V.sc * (p.kind === 'colony' || p.kind === 'hole' ? 0.85 : 1), 44, 200);
      el.style.width = el.style.height = size + 'px'; el.style.transform = `translate(${s.x - size / 2}px,${s.y - size / 2}px)`;
      taken.push({ x: s.x - size / 2 + 6, y: s.y - size / 2 + 6, w: size - 12, h: size - 12, k: p.kind === 'colony' || p.kind === 'hole' ? 1.5 : 4 });
    }
    for (const k of U.inked || []) { const r = CM.nameBox(k, V.sc), a = toScreen(r); taken.push({ x: a.x, y: a.y, w: r.w * V.sc, h: r.h * V.sc, k: 3 }); }
    for (const el of box.querySelectorAll('.hit')) { const s = toScreen(SITES[el.dataset.site]); taken.push({ x: s.x - 12, y: s.y - 12, w: 24, h: 24 }); }
    const tags = [...box.querySelectorAll('.tag')].filter(el => el.style.display !== 'none').sort((a, b) => b.querySelectorAll('.bd').length - a.querySelectorAll('.bd').length);
    for (const el of tags) {
      const pill = el.firstChild, p = SITES[el.dataset.site], s = toScreen(p), w = pill.offsetWidth + 4, h = pill.offsetHeight + 4, rr = Math.max(14, p.r * V.sc * (p.kind === 'colony' || p.kind === 'hole' ? 0.8 : 0.85));
      const th = el.offsetHeight, tw = el.offsetWidth;
      const cands = [[s.x - w / 2, s.y + rr - 6], [s.x - w / 2, s.y - rr - h + 6], [s.x + rr - 4, s.y - h / 2], [s.x - rr - w + 4, s.y - h / 2], [s.x + rr * 0.5, s.y + rr * 0.5], [s.x - rr * 0.5 - w, s.y + rr * 0.5], [s.x + rr * 0.5, s.y - rr * 0.5 - h], [s.x - rr * 0.5 - w, s.y - rr * 0.5 - h], [s.x - w / 2, s.y + rr + 18], [s.x - w / 2, s.y - rr - h - 16], [s.x + rr + 24, s.y - h / 2], [s.x - rr - w - 24, s.y - h / 2]];
      const others = Object.keys(SITES).filter(k => SITES[k].kind !== 'level' && k !== el.dataset.site).map(k => toScreen(SITES[k]));
      let best = null, bo = 1e9;
      for (const [x0, y0] of cands) {
        const x = clamp(x0, 2, V.sw - w - 2), y = clamp(y0, 2, V.sh - h - 2), R = { x, y, w, h };
        let o = 0; for (const T of taken) if (hit(R, T)) o += (T.k || 1) * (Math.min(R.x + R.w, T.x + T.w) - Math.max(R.x, T.x)) * (Math.min(R.y + R.h, T.y + T.h) - Math.max(R.y, T.y)) / 12;
        o = o * 3 + Math.abs(x - x0) + Math.abs(y - y0);
        const tc = { x: x + w / 2, y: y + h / 2 }, dOwn = Math.hypot(tc.x - s.x, tc.y - s.y);
        o += dOwn * 0.4; if (others.some(q => Math.hypot(tc.x - q.x, tc.y - q.y) < dOwn * 0.8)) o += 400;
        if (o < bo) { bo = o; best = R; }
      }
      el.style.transform = `translate(${best.x + w / 2 - tw / 2}px,${best.y + h / 2 - th / 2}px)`; taken.push(best);
    }
  }

  // ---------- tapping the map ----------
  function siteTap(k) {
    const st = U.st; if (!st) return;
    Snd.play('tap');
    if (U.cap && !U.caps.length) U.cap.until = 0;
    const ms = missionsAt(st, k);
    if (mine(st.step) && st.step.k === 'assign') {
      const open = ms.filter(i => st.attempt.indexOf(i) >= 0);
      if (open.length) { const j = open.indexOf(U.selM); U.selM = open[(j + 1) % open.length]; camShow(k); render(); return; }
    }
    if (mine(st.step) && (st.step.k === 'pitboss' || st.step.k === 'president' || st.step.k === 'admin') && ms.length) { U.focusM = ms[0]; render(); return; }
    if (k === 'colony' && !ms.length) { colonySheet(); return; }
    if (ms.length) { sheet(`<h2>${esc(SITES[k].label)}</h2>${ms.map(i => missionCard(i, { plain: true })).join('')}`); return; }
    sheet(`<h2>${esc(SITES[k].label)}</h2><p class="muted">${k === 'hole' ? 'Nothing is posted in the Hole this round.' : 'No mission here this round.'}</p>`);
  }
  U.siteTap = siteTap;

  // ---------- the top bar ----------
  function renderTop() {
    const st = U.st, need = CX.needs(st);
    $('rndT').textContent = (V.sw && innerWidth < 500 ? '' : 'Round ') + `${st.round}/${X.game.rounds}`; if (innerWidth < 500) $('phT').dataset.r = 1; $('phT').textContent = innerWidth < 500 ? 'round' : st.over ? 'The end' : PHASE[st.phase] || '';
    const nextStrike = (st.struck + 1) * X.aether.every, shown = CX.shownAether ? CX.shownAether(st) : st.aether, warn = !(CX.esc && CX.esc(st, me()) >= 1);
    let h = RESV.map(k => { const R = X.resources[k], v = st.pot[k], n = need[k] || 0, low = n && v < n; return `<button class="rs${low ? ' low' : ''}" data-r="${k}" style="color:${R.color}"><b>${R.icon} ${v}</b><small>${k === 'metal' ? 'metal' : 'use ' + n}</small></button>`; }).join('');
    h += `<button id="aeth" aria-label="Aether"><span class="al"><span>Aether</span><b>${shown}</b><span>${warn ? 'strike ' + nextStrike : 'no warning'}</span></span><span class="bar"><i style="width:${clamp(100 * (shown - st.struck * X.aether.every) / X.aether.every, 0, 100)}%"></i></span></button>`;
    for (const e of U.ext) if (e.top) h += e.top(st);
    $('res').innerHTML = h;
    for (const b of $('res').querySelectorAll('.rs')) b.onclick = () => colonySheet();
    $('aeth').onclick = aetherSheet;
    for (const e of U.ext) if (e.wireTop) e.wireTop(st);
    const who = st.step && st.step.who;
    $('facs').innerHTML = FACS.map(f => {
      const z = CX.seats(st, f).map(id => CX.czdef(id).icon).join('');
      return `<button class="fc${f === me() ? ' you' : ''}" data-f="${f}" style="color:${col(f)}"><span class="n">${esc(fn(f))}</span><span class="v">${CX.finalScore ? CX.finalScore(st, f) : CX.score(st, f)}</span><span class="z">${z || '·'}</span>${who === f && !st.over ? '<i class="turn"></i>' : ''}</button>`;
    }).join('');
    for (const b of $('facs').querySelectorAll('[data-f]')) b.onclick = () => factionSheet(b.dataset.f);
  }

  // ---------- the panel ----------
  function stepTitle(s) {
    const z = STEP_CZAR[s.k] || (s.k === 'cut' ? s.what : null);
    return z ? `${fn(s.who)}, the ${CX.czdef(z).name}` : fn(s.who);
  }
  function waitingText(s) {
    const st = U.st;
    switch (s.k) {
      case 'admin': return `${stepTitle(s)}, is choosing which mission the AI recommends.`;
      case 'president': return `${stepTitle(s)}, is choosing a mission to back.`;
      case 'pitboss': return `${stepTitle(s)}, is choosing which missions to attempt.`;
      case 'assign': return `${fn(s.who)} is sending their people (in secret).`;
      case 'hurt': return `${stepTitle(s)}, is deciding who gets hurt at ${esc(CX.mname(st, s.mission))}.`;
      case 'build': return `${stepTitle(s)}, is choosing what to build.`;
      case 'approve': return `${stepTitle(s)}, is deciding whether to allow the ${esc(CX.bdef(s.def).name)}.`;
      case 'share': return `${stepTitle(s)}, is deciding whether to share out food.`;
      case 'cut': return `${stepTitle(s)}, is deciding who pays for the ${s.what} shortage.`;
      case 'strike': return `${stepTitle(s)}, is deciding who takes the planet's blow.`;
    }
    for (const e of U.ext) if (e.waiting) { const t = e.waiting(st, s); if (t) return t; }
    return `${fn(s.who)} is deciding.`;
  }
  function renderNow() {
    const st = U.st, s = st.step;
    let ph = '';
    if (st.over) ph = '<b>The end</b>';
    else if (U.beat && U.beat.card) ph = `<b>${esc(U.beat.kicker || 'What happened')}</b>`;
    else if (s) ph = mine(s) ? '<b>Your decision</b>' : `<span class="who" style="background:${col(s.who)}">${esc(fn(s.who))}</span> <span>${PHASE[st.phase] || ''}</span>`;
    for (const e of U.ext) if (e.now) ph += e.now(st);
    $('nowPh').innerHTML = ph;
    $('nowLast').textContent = U.last ? U.last.text : '';
  }
  function render() {
    if (!U.st) return;
    renderTop(); renderNow(); renderBody(); U.chipKey = null; renderChips();
    $('app').classList.toggle('dec', !!(U.st.step && mine(U.st.step) && !U.beat));
  }
  U.render = render;
  function guideNote(k, next) {
    if (!U.guide || !X.guide[k] || U.guide.seen[k]) return '';
    return `<div class="guide">${esc(X.guide[k])}${next ? '<div><button class="btn" id="gNext">Next</button></div>' : ''}</div>`;
  }
  const GUIDE_STEP = U.GUIDE_STEP = { order: 'order', admin: 'admin', president: 'president', pitboss: 'pitboss', assign: 'assign', build: 'build', approve: 'build' };
  function renderBody() {
    const st = U.st, s = st.step, body = $('pbody');
    if (U.beat && U.beat.card) { body.innerHTML = beatCard(U.beat); $('bOk').onclick = () => { Snd.play('tap'); closeBeat(); }; return; }
    if (st.over) { body.innerHTML = '<p class="muted">The game is over.</p>'; return; }
    if (!s) { body.innerHTML = '<p class="muted">…</p>'; return; }
    const gk = GUIDE_STEP[s.k];
    if (!mine(s)) {
      const note = gk ? guideNote(gk, true) : '';
      body.innerHTML = note + `<p>${esc(waitingText(s))}</p>` + roundSummary();
      if ($('gNext')) $('gNext').onclick = () => { U.guide.seen[gk] = true; Snd.play('tap'); render(); pump(); };
      wireCommon(body); return;
    }
    let h = gk ? guideNote(gk, false) : '';
    h += decisionHTML(s);
    body.innerHTML = h;
    wireDecision(s);
  }
  // what is on this round so far (shown while others decide)
  function roundSummary() {
    const st = U.st; if (!st.offer.length) return '';
    const list = (st.attempt.length ? st.attempt : st.offer);
    return `<div class="sec"><h3>${st.attempt.length ? 'Attempted this round' : 'Posted this round'}</h3>${list.map(i => missionCard(i, { plain: true, compact: true })).join('')}</div>`;
  }
  function wireCommon(root) { for (const b of root.querySelectorAll('[data-sheet-m]')) b.onclick = () => sheet(missionCard(b.dataset.sheetM, { plain: true, full: true })); }
  function rewardText(R) {
    const out = [];
    if (R.track) for (const k of Object.keys(R.track)) out.push(`${R.track[k] > 0 ? '+' : ''}${R.track[k]} ${X.tracks[k].short}`);
    if (R.res) for (const k of Object.keys(R.res)) out.push(`${R.res[k]} ${X.resources[k].short}`);
    if (R.stash) out.push('stores');
    if (R.aether) out.push(`${R.aether > 0 ? '+' : ''}${R.aether} Aether`);
    if (R.tech) out.push(X.techs[R.tech].name);
    if (R.sabotage) out.push('sabotage a rival');
    if (R.shield) out.push(`brace for ${R.shield} strike${R.shield > 1 ? 's' : ''}`);
    if (R.overwork) out.push('miners rest a round');
    if (R.find) out.push('a chance of a find');
    return out.join(', ');
  }
  function failText(F) {
    const out = [];
    if (F.home) out.push(`${F.home} on the owner's track`); if (F.hurt) out.push(`${F.hurt} more hurt`); if (F.pot) out.push(Object.keys(F.pot).map(k => `${F.pot[k]} ${X.resources[k].short}`).join(', '));
    if (F.aether) out.push(`+${F.aether} Aether`); if (F.shutdown) out.push('a building goes dark'); if (F.blowback) out.push('blowback on Dusk');
    return out.join(', ') || 'nothing more';
  }
  function missionCard(iid, o) {
    o = o || {};
    const st = U.st, m = st.missions[iid], d = CX.mdef(m.def), owner = d.owner;
    const tags = [];
    if (st.aiPick === iid) tags.push('<span class="tagx ai">◈ AI recommends</span>');
    if (st.presPick === iid) tags.push('<span class="tagx">★ President backs</span>');
    const lock = CX.lockedOut(st, me(), iid); if (lock) tags.push(`<span class="tagx lock">needs ${lock.min} ${X.tracks[lock.track].short}</span>`);
    const ownerT = owner in FX ? fn(owner) + '\'s mission' : owner === 'hole' ? 'The Hole' : 'The surface';
    const tgt = d.target + (st.aiPick === iid ? X.aiPick.target : 0);
    let h = `<${o.tap ? `button data-m="${iid}"` : 'div'} class="mcard${o.on ? ' on' : ''}" style="--c:${col(owner)}"><h3>${esc(d.name)} ${tags.join('')}</h3>`;
    h += `<div class="ln">${esc(ownerT)} · ${esc(SITES[d.site] ? SITES[d.site].label : 'the colony')}${d.site.startsWith('hole') ? '' : ''}. ${o.compact ? '' : esc(d.text)}</div>`;
    if (!o.compact) {
      h += `<div class="ln">Crew ${d.min}–${d.max}, helped by <b>${d.crew.map(sp => X.specs[sp].name.toLowerCase() + 's').join(', ')}</b>${d.ore ? ` (${X.ores[d.ore]} miners best)` : ''}. Target <b>${tgt}</b>, full <b>${d.full + (st.aiPick === iid ? X.aiPick.target : 0)}</b>. Danger <b>${d.danger}</b>.${d.cost ? ` Costs ${Object.keys(d.cost).map(k => d.cost[k] + ' ' + X.resources[k].short).join(', ')}.` : ''}</div>`;
      h += `<div class="ln">Pays: <b>${esc(rewardText(d.reward))}</b>; full: ${esc(rewardText(d.fullReward))}.</div>`;
      if (o.full) h += `<div class="ln">If it fails: ${esc(failText(d.fail))}.</div>`;
    } else h += `<div class="ln">Target ${tgt} · danger ${d.danger} · pays ${esc(rewardText(d.reward))}</div>`;
    if (m.res) h += `<div class="ln">${m.res.success ? `<b style="color:var(--ok)">${m.res.isFull ? 'Full success' : 'Success'}</b>` : '<b style="color:var(--bad)">Failed</b>'}: rolled ${m.res.tot} vs ${m.res.target}.</div>`;
    else if (m.crew.length) h += `<div class="ln">Crew: ${m.crew.map(id => `<span style="color:${col(st.col[id].fac)}">${esc(st.col[id].name)}</span>`).join(', ')}</div>`;
    if (o.extra) h += o.extra;
    h += `</${o.tap ? 'button' : 'div'}>`;
    return h;
  }
  U.missionCard = missionCard;
  function opt(a, t, c, w, cls, dis) { return `<button class="btn opt ${cls || ''}" data-a='${esc(JSON.stringify(a))}' ${dis ? 'disabled' : ''}><span class="t">${t}</span>${c ? `<span class="c">${c}</span>` : ''}${w ? `<span class="w">${w}</span>` : ''}</button>`; }
  U.opt = opt;
  function colChip(c, on, extra) {
    const q = c.qk && X.quirks[c.quirk].icon ? ` <span title="${esc(X.quirks[c.quirk].name)}">${X.quirks[c.quirk].icon}</span>` : '', l = c.lk && c.loyal !== c.fac ? ` <span style="color:${col(c.loyal)}">(${esc(fn(c.loyal))})</span>` : '';
    return `<button class="chip${on ? ' on' : ''}" data-u="${c.id}" style="--c:${col(c.fac)}"><b>${specI(c)} ${esc(c.name)}${c.master ? ' ★' : ''}${q}${l}</b><small>${esc(X.specs[c.spec].name)}${c.ore ? ` (${X.ores[c.ore]})` : ''} · skill ${c.skill} · ${hearts(c)}${extra ? ' · ' + extra : ''}</small></button>`;
  }
  U.colChip = colChip;

  function decisionHTML(s) {
    const st = U.st;
    for (const e of U.ext) if (e.decision) { const h = e.decision(st, s); if (h != null) return h; }
    switch (s.k) {
      case 'admin': return `<div class="sec"><h3>You are the AI Systems Admin</h3><p class="small muted">The AI would like one of these done. Announce one: those who join it gain AI Favor (if it succeeds); those who skip it lose 1. Its target is 1 lower.</p>${s.options.map(i => missionCard(i, { extra: `<div class="row"><button class="btn go" data-a='${esc(JSON.stringify({ type: 'announce', mission: i }))}'>Announce this one</button></div>` })).join('')}</div>`;
      case 'president': {
        const list = st.offer.filter(i => i !== st.aiPick);
        return `<div class="sec"><h3>You are the President</h3><p class="small muted">Back one mission. If it succeeds, factions who joined gain 1 on their own track; those who skipped lose 1.</p>${list.map(i => missionCard(i, { compact: true, extra: `<div class="row"><button class="btn" data-a='${esc(JSON.stringify({ type: 'back', mission: i }))}'>Back ${esc(CX.mname(st, i))}</button></div>` })).join('')}${opt({ type: 'back', mission: null }, 'Back none of them')}</div>`;
      }
      case 'pitboss': {
        if (!U.pickSet) U.pickSet = CX.botAction(st, me()).missions.slice();
        const ready = FACS.reduce((a, f) => a + CX.ready(st, f).length, 0);
        return `<div class="sec"><h3>You are the Pit Boss</h3><p class="small muted">Choose up to ${X.game.maxMissions} missions to attempt (${U.pickSet.length} chosen). ${ready} people are ready across the colony; whoever stays home runs the buildings.${st.pbForce ? ` <b>You told the AI you would attempt ${esc(CX.mname(st, st.pbForce))}.</b>` : ''}${st.pbForbid ? ` <b>You told the AI you would leave ${esc(CX.mname(st, st.pbForbid))} alone.</b>` : ''}</p>${st.offer.map(i => missionCard(i, { compact: true, tap: true, on: U.pickSet.indexOf(i) >= 0 })).join('')}
          <div class="row"><button class="btn go big" id="pbGo" ${U.pickSet.length ? '' : 'disabled'}>Attempt ${U.pickSet.length} mission${U.pickSet.length === 1 ? '' : 's'}</button></div></div>`;
      }
      case 'assign': return assignHTML(s);
      case 'hurt': return `<div class="sec"><h3>An accident at ${esc(CX.mname(st, s.mission))}</h3><p class="small muted">You are the Pit Boss: choose who is hurt. Someone with one ♥ left dies.</p><div class="chips">${s.cands.map(id => colChip(st.col[id], false, fn(st.col[id].fac))).join('')}</div></div>`;
      case 'build': return buildHTML(s);
      case 'approve': {
        const d = CX.bdef(s.def);
        return `<div class="sec"><h3>You are the Resource Czar</h3><p>The President (${esc(fn(s.by))}) wants to build a <b>${esc(d.name)}</b> for <b style="color:${col(s.owner)}">${esc(fn(s.owner))}</b>, with ${Object.keys(d.cost).map(k => d.cost[k] + ' ' + X.resources[k].name.toLowerCase()).join(' and ')} from the pot.</p><p class="small muted">${esc(bText(d))}</p>
          ${opt({ type: 'approve', ok: true }, 'Approve it', 'The colony builds it.')}${opt({ type: 'approve', ok: false }, 'Block it', 'Nothing is built this round. The metal stays in the pot.')}</div>`;
      }
      case 'share': {
        let h = `<div class="sec"><h3>You are the Food Czar</h3><p class="small muted">The pot has ${st.pot.food} food. You may share some out evenly: each faction's stash gets a quarter. A stash softens a shortage for its owner later.</p>`;
        for (let n = 0; n <= s.max; n += 4) h += opt({ type: 'share', n }, n ? `Share ${n} (${n / 4} each)` : 'Share nothing');
        return h + '</div>';
      }
      case 'cut': {
        const what = s.what === 'energy' ? 'power' : 'food';
        return `<div class="sec"><h3>${s.what === 'energy' ? 'Power' : 'Food'} shortage: ${s.n} short</h3><p class="small muted">You are the ${CX.czdef(s.what).name}. Pick which of the two biggest users pays. Their stash covers what it can; then ${s.what === 'energy' ? 'their buildings shut down next round' : 'their people go hungry and get hurt'}. Whoever you pick may remember it. You can't hold this seat next round.</p>
          ${s.cands.map(f => opt({ type: 'cut', fac: f }, `${fn(f)} pays`, f === me() ? 'Your own faction.' : `${CX.awake(st, f).length} awake, ${st.b.filter(b => b.owner === f).length} buildings.`, '', '', false)).join('')}</div>${void what || ''}`;
      }
      case 'strike': {
        const a = X.attacks.find(x => x.id === s.attack);
        return `<div class="sec"><h3>${esc(a.name)}</h3><p>${esc(a.text)}</p><p class="small muted">You are the Planet Rep. Choose who takes the blow: ${[a.hurt ? `${a.hurt} hurt` : '', a.shut ? `${a.shut} building${a.shut > 1 ? 's' : ''} dark` : '', a.stash ? `${a.stash} stores lost` : ''].filter(Boolean).join(', ')}.${st.shield ? ` The colony's defenses turn ${st.shield} hurt aside.` : ''}</p>
          ${FACS.map(f => opt({ type: 'strike', fac: f }, fn(f), `${f === me() ? 'Your own faction. ' : ''}Made ${Math.round(st.f[f].aetherMade)} Aether so far.`)).join('')}</div>`;
      }
    }
    return `<p>${esc(s.k)}</p>`;
  }
  // a building in a line: what it does
  function bText(d) {
    const out = [];
    for (const k of Object.keys(d.out)) out.push(`+${d.out[k]} ${X.resources[k].name.toLowerCase()}`);
    if (d.aether) out.push(`${d.aether > 0 ? '+' : ''}${d.aether} Aether a round`);
    if (d.workers.length) out.push(`${d.workers.length} worker${d.workers.length > 1 ? 's' : ''} (${d.workers.map(w => X.specs[w].name.toLowerCase()).join(', ')})`); else out.push('needs nobody');
    if (d.power) out.push(`${d.power} power`);
    if (d.text) out.push(d.text);
    return out.join(' · ');
  }
  U.bText = bText;
  function relText(e) { return e.t === 'prod' ? `${e.n > 0 ? '+' : ''}${e.n} output while they own it` : e.t === 'stash' ? `+${e.n} ${X.resources[e.r].name.toLowerCase()} a round to their stash` : `${e.n > 0 ? '+' : ''}${e.n} ${X.tracks[e.k].short} when built`; }
  function buildHTML() {
    const st = U.st, list = CX.buildable(st);
    let h = `<div class="sec"><h3>You are the President: build</h3><p class="small muted">The pot has ${st.pot.metal} metal${st.pot.rare ? ` and ${st.pot.rare} rare` : ''}. Pick a building, then who gets it. Its owner gains Steel; some factions like a building and some don't.</p>`;
    for (const d of list) {
      const on = U.bsel === d.id;
      h += `<button class="mcard${on ? ' on' : ''}" data-b="${d.id}" style="--c:${X.resources[Object.keys(d.out)[0]] ? X.resources[Object.keys(d.out)[0]].color : '#f39a4a'}"><h3>${esc(d.name)} <span class="tagx">tier ${d.tier} · ${Object.keys(d.cost).map(k => d.cost[k] + ' ' + X.resources[k].short).join(' + ')}</span></h3><div class="ln">${esc(bText(d))}</div>`;
      if (on) h += `<div class="ln">${FACS.map(f => { const L = d.likes && d.likes[f], Dl = d.dislikes && d.dislikes[f]; return L ? `<span style="color:${col(f)}">${fn(f)}</span> likes it (${esc(relText(L))})` : Dl ? `<span style="color:${col(f)}">${fn(f)}</span> doesn't (${esc(relText(Dl))})` : ''; }).filter(Boolean).join('; ')}</div>`;
      h += '</button>';
      if (on) h += `<div class="row">${FACS.map(f => `<button class="btn" data-a='${esc(JSON.stringify({ type: 'build', def: d.id, owner: f }))}' style="border-left:4px solid ${col(f)}">For ${esc(fn(f))}</button>`).join('')}</div>`;
    }
    h += opt({ type: 'build', def: null }, 'Build nothing this round', 'Keep the metal in the pot.');
    return h + '</div>';
  }

  // ---------- assigning your people ----------
  function assignHTML() {
    const st = U.st, ready = CX.ready(st, me());
    if (U.selM && st.attempt.indexOf(U.selM) < 0) U.selM = null;
    if (!U.selM) U.selM = st.attempt.find(i => !CX.lockedOut(st, me(), i)) || st.attempt[0];
    const out = Object.keys(U.plan).length, homeN = ready.length - out;
    const need = st.b.filter(b => !(b.off >= st.round)).filter(b => CX.bdef(b.def).workers.length).length;
    const othersReady = FACS.filter(f => f !== me()).reduce((a, f) => a + CX.ready(st, f).length, 0);
    let h = `<div class="sec"><p class="small muted">Tap a mission, then tap who goes. ${ready.length} of yours are ready. <b>${homeN}</b> stay home to run the buildings (the colony has ${need} buildings that need at least one person each; the other factions have ${othersReady} people ready between them).</p>`;
    for (const i of st.attempt) {
      const d = CX.mdef(st.missions[i].def), mineN = Object.values(U.plan).filter(x => x === i).length, crew = ready.filter(c => U.plan[c.id] === i);
      const est = crew.reduce((a, c) => a + 3.5 + CX.bonusOf(st, st.missions[i], d, c), 0);
      const extra = `<div class="ln">${mineN ? `You send <b>${mineN}</b>: about <b>${Math.round(est)}</b> on their own vs target ${d.target + (st.aiPick === i ? X.aiPick.target : 0)}.` : 'You send nobody.'}${st.aiPick === i ? ' Skipping it costs 1 AI Favor if it succeeds.' : ''}${st.presPick === i ? ' Skipping it costs 1 on your track if it succeeds.' : ''}</div>`;
      h += missionCard(i, { tap: true, on: U.selM === i, compact: U.selM !== i, extra });
      if (U.selM === i) {
        if (CX.lockedOut(st, me(), i)) h += `<p class="small" style="color:var(--bad)">Your faction is too low on ${X.tracks[d.lock.track].name} to send anyone here.</p>`;
        else h += `<div class="chips" style="margin:-2px 0 10px">${ready.map(c => { const at = U.plan[c.id], helps = d.crew.indexOf(c.spec) >= 0; return colChip(c, at === i, at && at !== i ? 'at ' + short(CX.mname(st, at)) : helps ? '+1 here' : '').replace('class="chip', `class="chip${at && at !== i ? ' away' : ''}`); }).join('')}</div>`;
      }
    }
    h += `<div class="row"><button class="btn" id="asClear">Keep everyone home</button><button class="btn" id="asBot">Suggest</button></div><div class="row"><button class="btn go big" id="asGo">Send ${out} · keep ${homeN} home</button></div></div>`;
    return h;
  }

  function wireDecision(s) {
    const body = $('pbody');
    for (const b of body.querySelectorAll('[data-a]')) b.onclick = () => act(JSON.parse(b.dataset.a));
    for (const b of body.querySelectorAll('[data-b]')) b.onclick = () => { U.bsel = U.bsel === b.dataset.b ? null : b.dataset.b; Snd.play('tap'); render(); };
    if (s.k === 'pitboss') {
      for (const b of body.querySelectorAll('[data-m]')) b.onclick = () => { const i = b.dataset.m, k = U.pickSet.indexOf(i); if (k >= 0) U.pickSet.splice(k, 1); else if (U.pickSet.length < X.game.maxMissions) U.pickSet.push(i); else { flashLast(`At most ${X.game.maxMissions}. Tap one to drop it first.`); return; } Snd.play('tap'); render(); };
      if ($('pbGo')) $('pbGo').onclick = () => act({ type: 'attempt', missions: U.pickSet.slice() });
    }
    if (s.k === 'assign') {
      for (const b of body.querySelectorAll('[data-m]')) b.onclick = e => { if (e.target.closest('.chip')) return; U.selM = b.dataset.m; Snd.play('tap'); render(); camShow(tagSite(siteOf(U.selM))); };
      for (const b of body.querySelectorAll('[data-u]')) b.onclick = () => { const id = b.dataset.u; if (U.plan[id] === U.selM) delete U.plan[id]; else U.plan[id] = U.selM; Snd.play('tap'); syncCrowd(false); render(); };
      $('asClear').onclick = () => { U.plan = {}; syncCrowd(false); render(); };
      $('asBot').onclick = () => { U.plan = CX.planFor(U.st, me()); syncCrowd(false); render(); caption('A suggestion: change anything you like.', false, me()); };
      $('asGo').onclick = () => act({ type: 'assign', plan: Object.assign({}, U.plan) });
    }
    if (s.k === 'hurt') for (const b of body.querySelectorAll('[data-u]')) b.onclick = () => act({ type: 'hurt', col: b.dataset.u });
    for (const e of U.ext) if (e.wire) e.wire(U.st, s, body);
    wireCommon(body);
  }

  // ---------- acting, and the bots' beat ----------
  function act(a) {
    const s = U.st.step;
    const s2 = CX.apply(U.st, me(), a);
    if (s2.lastRefused) { flashLast('Not yet: ' + s2.lastRefused.why.join('; ')); return; }
    if (U.guide && s && GUIDE_STEP[s.k]) U.guide.seen[GUIDE_STEP[s.k]] = true;
    if (s && s.k === 'assign') { U.plan = {}; U.selM = null; }
    if (s && s.k === 'pitboss') U.pickSet = null;
    if (s && s.k === 'build') U.bsel = null;
    Snd.play('tap');
    take(s2);
  }
  U.act = act;
  const visible = l => !l.pv || l.pv === me();
  function take(s2) {
    const before = U.st.nlog, byMe = U.st.step && U.st.step.who === me();
    U.st = s2;
    const fresh = s2.log.filter(l => l.n >= before && visible(l));
    if (fresh.length) U.last = fresh[fresh.length - 1];
    if (byMe) { U.caps = U.caps.filter(c => c.big); if (U.cap && !U.cap.big) U.cap.until = 0; }
    handleFx(s2.fx);
    const dice = U.beats.filter(b => b.kind === 'dice' && !b.landed); let cur = null, di = 0;
    for (const l of fresh) {
      if (l.kind === 'roll') { cur = dice[di++] || null; continue; }
      if (l.quiet) continue; // in the log, but not worth a caption (a card already says it)
      if (cur) (cur.after = cur.after || []).push(l); else caption(l.text, l.big, l.fac);
    }
    if (U.beats.some(b => b.kind === 'dice') || (U.beat && U.beat.kind === 'dice' && !U.beat.landed)) U.syncLater = true;
    else syncCrowd(false);
    saveNow(); render(); pump();
  }
  U.take = take;
  function flashLast(t) { U.last = { text: t }; renderNow(); caption(t, false); }
  U.flashLast = flashLast;
  const beat = () => 0.95 / U.speed;
  function pump() { U.botAt = now() + beat(); }
  U.pump = pump;
  function tickBots(t) {
    if (!U.st || U.ended || U.modal || !U.botAt || t < U.botAt) return;
    if (U.st.over) { if (!U.beat && !U.beats.length) { U.botAt = 0; endGame(); } return; }
    const s = U.st.step; if (!s || s.who === me()) return;
    const gk = GUIDE_STEP[s.k];
    if (U.guide && gk && X.guide[gk] && !U.guide.seen[gk]) return;
    if (U.beat || U.beats.length) return;
    if (U.caps.length > 1) return;
    if (U.crowd.busy(U.speed) > 1.2 && t - U.botAt < 3.5 / U.speed) return;
    U.botAt = 0;
    const a = CX.botAction(U.st, s.who), s2 = CX.apply(U.st, s.who, a);
    if (s2.lastRefused) { console.warn('bot refused', a, s2.lastRefused); return; }
    take(s2);
  }

  // ---------- captions ----------
  function caption(text, big, fac) {
    if (!text || $('gNext')) return;
    U.caps.push({ text, big, fac });
    while (U.caps.length > 5) { const i = U.caps.findIndex(c => !c.big); U.caps.splice(i >= 0 ? i : 0, 1); }
    if (!U.cap) nextCaption();
  }
  U.caption = caption;
  function nextCaption() {
    const c = U.caps.shift(), el = $('cap');
    U.cap = c ? Object.assign({ until: now() + (c.big ? 2.4 : 1.4) / U.speed }, c) : null;
    if (!c) { el.classList.remove('on'); return; }
    el.innerHTML = `${c.fac && FX[c.fac] ? `<i style="background:${col(c.fac)}"></i>` : ''}${esc(c.text)}`; el.classList.add('on'); el.classList.toggle('big', !!c.big);
  }
  function tickCaption(t) {
    const dicing = !!(U.beat && U.beat.kind === 'dice'), el = $('cap');
    if (el.classList.contains('hold') !== dicing) { el.classList.toggle('hold', dicing); if (!dicing && U.cap) U.cap.until = Math.max(U.cap.until, t + (U.cap.big ? 2.4 : 1.4) / U.speed); }
    if (dicing) return;
    if ($('gNext') && el.classList.contains('on')) { U.caps = []; U.cap = null; el.classList.remove('on'); return; }
    if (U.cap && t >= U.cap.until && (U.caps.length || t >= U.cap.until + (U.st && U.st.step && mine(U.st.step) ? 0 : 2.5))) nextCaption();
  }

  // ---------- beats: dice at a site, or a card in the panel ----------
  function addBeat(b) { U.beats.push(b); if (!U.beat) nextBeat(); }
  U.addBeat = addBeat;
  function nextBeat() {
    U.beat = U.beats.shift() || null; hideDice();
    const b = U.beat;
    if (!b) { render(); pump(); return; }
    b.t0 = now();
    if (b.site) camShow(b.site);
    if (b.start) b.start();
    if (b.kind === 'dice') showDice(b);
    if (b.card && b.title) { U.caps = []; caption((b.kicker ? b.kicker + ': ' : '') + b.title, true); if (U.cap) U.cap.until = 0; }
    render();
  }
  function closeBeat() { if (!U.beat) return; const b = U.beat; U.beat = null; if (b.done) b.done(); nextBeat(); }
  U.closeBeat = closeBeat;
  U.skipBeats = () => { U.beats = []; U.beat = null; hideDice(); U.caps = []; nextCaption(); if (U.syncLater) { U.syncLater = false; syncCrowd(false); } };
  function tickBeats(t) {
    tickCaption(t);
    const b = U.beat; if (!b) return;
    if (b.kind === 'dice') {
      if (!U.camGoal && !gest) camShow(b.site);
      if (!b.landed && t - b.t0 > 0.9 / Math.sqrt(U.speed)) landDice(b);
      if (b.landed && !b.hold && t - b.landedAt > 2.4 / U.speed) closeBeat();
    }
  }
  function showDice(b) {
    const e = b.e, el = $('diceAt'), d = CX.mdef(e.def);
    el.innerHTML = `<div class="dh">${esc(d.name)}</div>
      <div class="dr"><span class="dl">Crew</span>${e.dice.length ? e.dice.slice(0, 8).map(v => `<span class="die roll" data-v="${v}">?</span>`).join('') : '<span class="small muted">nobody went</span>'}<span class="dsum">${e.bonus ? `+${e.bonus}` : ''} = <b class="tS">?</b> / ${e.target}</span></div>
      <div class="dr"><span class="dl">Hazard</span>${e.dice.length ? `<span class="die h roll" data-v="${e.hz}">?</span><span class="dsum">${e.danger ? `hurt on ${e.danger} or less` : 'safe'}</span>` : '<span class="small muted">—</span>'}</div>
      <div class="dv"></div>`;
    el.className = 'on' + (V.sw < 520 || V.sh < 330 ? ' compact' : '');
    const dice = el.querySelectorAll('.die.roll'); let n = 0;
    b.iv = setInterval(() => { for (const x of dice) x.textContent = 1 + ((n * 7 + x.dataset.v * 3 + [...dice].indexOf(x)) % 6); n++; }, 70);
    Snd.play('tick'); placeDice();
  }
  function landDice(b) {
    const e = b.e, el = $('diceAt'); b.landed = true; b.landedAt = now(); clearInterval(b.iv);
    for (const x of el.querySelectorAll('.die.roll')) { x.textContent = x.dataset.v; x.classList.remove('roll'); }
    const t = el.querySelector('.tS'); if (t) t.textContent = e.tot;
    el.querySelector('.dv').innerHTML = `<b class="${e.success ? 'ok' : 'bad'}">${e.success ? (e.isFull ? 'Full success!' : 'Success.') : e.why ? 'Failed: ' + esc(e.why) + '.' : 'Failed.'}</b>${e.accident ? ' <b class="bad">An accident.</b>' : ''}`;
    for (const l of b.after || []) caption(l.text, l.big, l.fac);
    U.last = { text: `${CX.mdef(e.def).name}: ${e.tot} vs ${e.target}. ${e.success ? 'Success.' : 'Failed.'}` };
    if (U.syncLater && !U.beats.some(x => x.kind === 'dice')) { U.syncLater = false; syncCrowd(false); }
    Snd.play(e.success ? 'reveal' : 'schism');
    addFx(e.success ? 'gold' : 'red', b.site, 1.6);
    placeDice(); render();
  }
  function hideDice() { const el = $('diceAt'); el.className = ''; el.innerHTML = ''; }
  function placeDice() {
    const el = $('diceAt'), b = U.beat; if (!b || b.kind !== 'dice' || !el.className) return;
    const p = SITES[b.site] || SITES.colony, s = toScreen(p), w = el.offsetWidth, h = el.offsetHeight, rr = Math.max(18, (p.r || 30) * V.sc * 0.6);
    const str = $('stage').getBoundingClientRect(), avoid = [];
    for (const t of document.querySelectorAll('#marks .tag, #mapCtl')) { const r = t.getBoundingClientRect(); if (r.width) avoid.push({ x: r.left - str.left, y: r.top - str.top, w: r.width, h: r.height, k: t.id === 'mapCtl' ? 30 : t.dataset.site === b.site ? 0.4 : 1 }); }
    avoid.push({ x: s.x - rr, y: s.y - rr, w: 2 * rr, h: 2 * rr, k: 10 });
    for (const f of U.crowd.list) { if (f.gone) continue; const q = toScreen(f.path.length ? f.path[f.path.length - 1] : f); avoid.push({ x: q.x - 9, y: q.y - 14, w: 18, h: 20, k: 1.5 }); }
    const ov = (x, y) => avoid.reduce((a, r) => a + r.k * Math.max(0, Math.min(x + w, r.x + r.w) - Math.max(x, r.x)) * Math.max(0, Math.min(y + h, r.y + r.h) - Math.max(y, r.y)), 0);
    let best = null;
    for (const [x0, y0] of [[s.x + rr + 8, s.y - h / 2], [s.x - rr - 8 - w, s.y - h / 2], [s.x - w / 2, s.y + rr + 8], [s.x - w / 2, s.y - rr - 8 - h], [s.x + rr + 4, s.y + rr * 0.3], [s.x - rr - 4 - w, s.y + rr * 0.3], [s.x + rr + 4, s.y - rr * 0.3 - h], [s.x - rr - 4 - w, s.y - rr * 0.3 - h]]) {
      const x = clamp(x0, 4, V.sw - w - 4), y = clamp(y0, 4, V.sh - h - 4), sc = ov(x, y) + Math.hypot(x - x0, y - y0) * 4;
      if (!best || sc < best.sc) best = { x, y, sc };
    }
    el.style.transform = `translate(${best.x}px,${best.y}px)`;
  }
  function beatCard(b) {
    return `<div class="bcard ${b.cls || ''}">${b.guide ? `<div class="guide">${esc(b.guide)}</div>` : ''}${b.kicker ? `<p class="small muted" style="margin:0">${esc(b.kicker)}</p>` : ''}<h3>${esc(b.title)}</h3>${b.html || `<p>${esc(b.body || '')}</p>`}
      <div class="row"><button class="btn go big" id="bOk">${esc(b.ok || 'Continue')}</button></div></div>`;
  }

  // ---------- effects ----------
  const ATTACK_FX = { dust: 'wind', geyser: 'gas', quake: 'tremor', acid: 'frost', backlash: 'storm' };
  function handleFx(list) {
    const st = U.st;
    for (const e of list) {
      if (e.fx === 'wake') Snd.play('reveal');
      if (e.fx === 'build') { U.fresh = U.fresh || {}; U.fresh[e.b] = now(); const i = st.b.findIndex(b => b.iid === e.b); if (i >= 0) addFx('build', null, 1.4, { pos: CM.domePos(i) }); }
      if (e.fx === 'roll') {
        addBeat({ kind: 'dice', e, site: tagSite(e.site) });
        if (U.guide && !U.guide.seen.roll) { U.guide.seen.roll = true; addBeat({ card: true, cls: 'good', kicker: 'How a mission rolls', title: 'The dice', body: X.guide.roll, site: tagSite(e.site) }); }
      }
      if (e.fx === 'attack') { const a = X.attacks.find(x => x.id === e.id); addBeat({ card: true, cls: 'dis', kicker: `The Aether passed ${st.struck * X.aether.every}`, title: a.name, html: `<p>${esc(a.text)}</p><p class="small muted">The planet strikes each time the Aether passes a multiple of ${X.aether.every}. ${st.czars.rep ? `${esc(fn(st.czars.rep))}, the Planet Rep, decides who takes it.` : ''}</p>`, site: 'colony', start() { U.flash = 1; addFx(ATTACK_FX[e.id] || 'red', 'colony', 3.2); Snd.play('over'); } }); }
      if (e.fx === 'strike') addFx('red', 'colony', 2);
      if (e.fx === 'dead') Snd.play('schism');
      if (e.fx === 'deeper') addBeat({ card: true, cls: 'good', kicker: 'The Hole', title: `The ${['', 'shallow', 'middle', 'deep'][e.depth]} levels open`, body: e.depth === 3 ? 'The Hole goes as deep as anyone has gone. The walls are warm down there.' : 'The miners broke through. New missions can be posted deeper down.', site: 'hole', start() { addFx('tremor', 'hole', 2); } });
      if (e.fx === 'planet' && U.guide && !U.guide.seen.planet) { U.guide.seen.planet = true; addBeat({ card: true, cls: 'good', kicker: 'The planet', title: 'Breathe, eat, burn', body: X.guide.planet, site: 'colony' }); }
      if (e.fx === 'short') addFx('red', 'colony', 1.6);
      if (e.fx === 'round' && U.guide && e.round >= 2) { addBeat({ card: true, cls: 'good', kicker: 'The guided round', title: 'Round 1 done', body: X.guide.end, site: 'colony' }); U.guide = null; try { localStorage.setItem('cnx:guide', 'done'); } catch (er) { /* blocked */ } }
      for (const x of U.ext) if (x.fx) x.fx(st, e);
    }
  }

  // ---------- modal and sheets ----------
  function queue(m) { U.mq.push(m); if (!U.modal) nextModal(); }
  U.queue = queue;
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
  U.sheet = (html, on) => sheet(html, on);
  function sheet(html, on) { queue({ kind: 'html', html: html + '<div class="mbtns"><button class="btn go" id="shOk">Close</button></div>', on: Object.assign({ shOk: closeModal }, on || {}) }); }
  U.sheet = sheet;
  function factionSheet(f) {
    const st = U.st, F = st.f[f], h = CX.home(f);
    const rows = CX.TRACKS.map(k => `<div class="b"><span style="color:${X.tracks[k].color};font-weight:700">${X.tracks[k].icon} ${X.tracks[k].short}${k === h ? ' ×2' : ''}</span><i style="width:${Math.max(3, Math.min(100, F.track[k] * 3))}%;background:${X.tracks[k].color}"></i><b>${F.track[k]}</b></div>`).join('');
    const seats = CX.seats(st, f).map(z => `${CX.czdef(z).icon} ${CX.czdef(z).name}`).join(', ') || 'none';
    const why = f === me() ? F.why.slice(-8).reverse().map(w => `<div style="--c:${X.tracks[w.k].color}">${w.n > 0 ? '+' : ''}${w.n} ${X.tracks[w.k].short}: ${esc(w.why)} (round ${w.round})</div>`).join('') : '';
    const T = X.traits[f];
    sheet(`<h2 style="color:${col(f)}">${esc(FX[f].name)}${f === me() ? ' (you)' : ''}</h2><p class="small"><i>${esc(FX[f].motto)}.</i> ${esc(FX[f].blurb)}</p>
      <p><b>Score ${CX.score(st, f)}</b> <span class="small muted">= their own track (${X.tracks[h].name}) counted twice, plus the other three.</span></p><div class="bars">${rows}</div>
      <p class="small"><b>${esc(T.name)}:</b> ${esc(T.text)}</p>
      <p class="small">Seats: ${esc(seats)}. ${CX.awake(st, f).length} awake, ${CX.podsOf(st, f).length} still in pods (a pod opens every ${Math.ceil(4 / CX.wakeRate(st, f) * 10) / 10} rounds or so).</p>
      ${U.ext.map(e => e.faction ? e.faction(st, f) : '').join('')}
      ${f === me() ? `<p class="small">Your stash: ${CX.RES.filter(k => F.stash[k]).map(k => `${F.stash[k]} ${X.resources[k].short}`).join(', ') || 'empty'}. <span class="muted">Only you can see it.</span></p>${why ? `<h3 style="font-size:16px;margin-top:10px">Lately</h3><div class="loglist">${why}</div>` : ''}` : ''}`);
  }
  U.factionSheet = factionSheet;
  function colonySheet() {
    const st = U.st, need = CX.needs(st);
    const bl = st.b.map(b => { const d = CX.bdef(b.def), on = b.staffed && !(b.off >= st.round); return `<tr><td><b>${esc(d.name)}</b><br><small class="muted">${esc(bText(d))}</small></td><td style="color:${col(b.owner)}">${b.owner ? esc(fn(b.owner)) : '—'}</td><td>${b.off >= st.round ? 'dark' : on ? `${(b.crew || []).length || ''}${d.workers.length ? '/' + d.workers.length : ''} ✓` : 'idle'}</td></tr>`; }).join('');
    const cz = X.czars.map(z => `<tr><td>${z.icon} <b>${esc(z.name)}</b><br><small class="muted">${esc(z.power)}</small></td><td style="color:${col(st.czars[z.id])}">${esc(fn(st.czars[z.id]))}</td></tr>`).join('');
    sheet(`<h2>The colony</h2><p>The pot: ${RESV.concat(['rare']).map(k => `<b style="color:${X.resources[k].color}">${st.pot[k]} ${X.resources[k].short}</b>`).join(' · ')}. Each round it uses ${need.o2} O₂, ${need.food} food and ${need.energy} energy (1 O₂ and 1 food per ${X.burn.o2PerPeople} awake; 1 energy per powered building and per ${X.burn.podsPerEnergy} sleeping pods).</p>
      <p class="small muted">Buildings run if at least one person stays home for them; the right specialist adds 1. People sent on missions can't run them that round.</p>
      <table class="tbl"><tr><th>Building</th><th>Owner</th><th>Running</th></tr>${bl}</table>
      ${Object.keys(st.techs).length ? `<p class="small">Tech: ${Object.keys(st.techs).map(t => `<b>${esc(X.techs[t].name)}</b> (${esc(X.techs[t].text)})`).join('; ')}</p>` : ''}
      <h3 style="font-size:17px;margin-top:10px">The Czars</h3><table class="tbl">${cz}</table>`);
  }
  U.colonySheet = colonySheet;
  function aetherSheet() {
    const st = U.st;
    sheet(`<h2>The Aether</h2><p>The colony's waste: almost every building and dig makes it. It is at <b style="color:var(--aeth)">${st.aether}</b>. Each time it passes a multiple of ${X.aether.every}, the planet strikes back, and the Planet Rep decides who takes the blow.</p><p class="small muted">Cleanup missions, the Waste Vault, recycling and the incinerator bring it down. It also seems to sink a little on its own each night.</p>`);
  }
  function logSheet() {
    const st = U.st;
    sheet(`<h2>What happened</h2><div class="loglist">${st.log.filter(visible).slice(-80).reverse().map(l => `<div style="--c:${col(l.fac)}"><span class="muted">R${l.round}</span> ${esc(l.text)}</div>`).join('')}</div>`);
  }
  U.logSheet = logSheet;
  function howTo() {
    sheet(`<h2>How to play</h2>
      <p>You lead one of four factions waking from cryo on a hostile planet. Three bots lead the others. The AI that runs the ship is all anyone knows.</p>
      <p><b>Score</b> = your own track counted twice, plus the other three tracks. Most after ${X.game.rounds} rounds wins.</p>
      <p><b>A round:</b> pods open (faster with more AI Favor) · six missions are posted · the AI recommends one, announced by the AI Systems Admin · the President backs one · the Pit Boss picks up to ${X.game.maxMissions} to attempt · every faction secretly sends people · the dice roll at each site · the President builds · the colony breathes, eats and burns power, and the planet strikes when the Aether passes each ${X.aether.every}.</p>
      <p><b>People:</b> anyone can do anything; a specialist the mission wants adds 1, skill adds more, a Master 1 more. Whoever stays home runs the buildings. ♥ is health: at one ♥ the next hurt kills.</p>
      <p><b>The AI's orders:</b> every round the AI sends each Czar a private order. Obey it, change it, defy it, or expose it (refuse, and tell the colony what was asked: Suspicion rises). The colony only hears what an obeying Czar passes on. Defy and the AI goes quiet with your faction (no supplies, no warnings, your pods open at half speed); defy again and it punishes you. Obeying eases it. After an order plays out, you learn what it was really for.</p>
      <p><b>Colonists</b> each have a hidden quirk and a hidden loyalty. You find out when it matters.</p>
      <p><b>Finds and survivors:</b> missions on the surface and in the Hole turn things up: wrecks, empty pod bays, logs. The Czar who sees a find first shares it with the colony, sells it to Dusk, or buries it. Sometimes a crew meets people still living out there: bring them home, talk and trade, fight, or leave them.</p>
      <p><b>Suspicion</b> rises as the colony learns things the AI would rather it didn't (shared finds, survivors who talk, forecasts that lied, orders that cost lives) and falls when the AI's missions pay off. When it fills, the Reckoning: every loyalty comes out, every faction's record is read, and the AI is shut down. When it fills decides the ending: by round 4, Peace with the planet; by round 8, the Uprising; after that, Too Late. If it never fills, the colony becomes the Next Ruin, and only a still-loyal Zenith wins.</p>
      <p><b>The Czars</b> are seats your faction may hold, set by where you stand on the tracks (tap the stores to see them). The President is the faction with the highest total, elected in rounds 1, 6 and 11.</p>
      <p><b>The map:</b> drag to pan, pinch or wheel to zoom, ⌖ for the whole map, and 1×/2×/4× to speed up the others' turns. Tap a site for its missions, a faction for its tracks, the stores for the colony.</p>`);
  }
  function menu() {
    queue({ kind: 'html', html: `<h2>Menu</h2><div style="display:flex;flex-direction:column;gap:8px">
      <button class="btn opt" id="mRes"><span class="t">Resume</span></button>
      <button class="btn opt" id="mHow"><span class="t">How to play</span></button>
      <button class="btn opt" id="mYou"><span class="t">Your faction</span><span class="c">Tracks, seats, stash</span></button>
      <button class="btn opt" id="mCol"><span class="t">The colony</span><span class="c">Stores, buildings, Czars</span></button>
      <button class="btn opt" id="mLog"><span class="t">What happened</span><span class="c">The round log</span></button>
      <button class="btn opt" id="mSpd"><span class="t">Speed: ${U.speed}×</span><span class="c">The others' turns and the walking</span></button>
      <button class="btn opt" id="mSnd"><span class="t">Sound: ${Snd.on ? 'on' : 'off'}</span></button>
      <button class="btn opt" id="mQuit"><span class="t">Save and quit</span><span class="c">Continue later from the title screen</span></button></div>`,
      on: { mRes: closeModal, mHow: () => { closeModal(); howTo(); }, mYou: () => { closeModal(); factionSheet(me()); }, mCol: () => { closeModal(); colonySheet(); }, mLog: () => { closeModal(); logSheet(); },
        mSpd: () => { cycleSpeed(); closeModal(); menu(); }, mSnd: () => { Snd.set(!Snd.on); closeModal(); menu(); }, mQuit: () => { U.mq = []; closeModal(); saveNow(); toTitle(); } } });
  }
  $('menuBtn').onclick = () => { if (U.st) menu(); };
  $('tHow').onclick = howTo;

  // ---------- saving ----------
  function saveInfo() { const st = U.st; return { label: `CryoNation · round ${st.round}`, detail: `${FX[me()].name}, score ${CX.score(st, me())}` }; }
  function payload() { return U.st && !U.st.over && !U.ended ? { st: U.st, guide: U.guide } : null; }
  function saveNow() { const p = payload(); if (p && GS) GS.saveLocal(p, saveInfo()); }
  U.saveNow = saveNow;
  if (GS) { GS.whoMoves = () => []; GS.autosave(payload, () => saveInfo(), 10000); }

  // ---------- speed and map buttons ----------
  function cycleSpeed() { U.speed = U.speed === 1 ? 2 : U.speed === 2 ? 4 : 1; try { localStorage.setItem('cnx:speed', String(U.speed)); } catch (e) { /* blocked */ } $('spd').textContent = U.speed + '×'; caption(`Speed ${U.speed}×: the others' turns and the walking go ${U.speed === 1 ? 'at their normal pace' : U.speed + ' times as fast'}.`); }
  $('spd').textContent = U.speed + '×';
  $('spd').onclick = e => { e.stopPropagation(); cycleSpeed(); Snd.play('tap'); };
  $('home').onclick = e => { e.stopPropagation(); camHome(); Snd.play('tap'); };
  $('zin').onclick = e => { e.stopPropagation(); zoomAt(V.sw / 2, V.sh / 2, U.cam.z * 1.5); };
  $('zout').onclick = e => { e.stopPropagation(); zoomAt(V.sw / 2, V.sh / 2, U.cam.z / 1.5); };

  // ---------- start, continue, end ----------
  function toTitle() { U.botAt = 0; U.st = null; U.ended = false; U.mq = []; U.modal = null; U.skipBeats(); $('modal').classList.remove('on'); $('title').style.display = 'flex'; if (U.card) U.card.render(); }
  function start(st, opts) {
    opts = opts || {};
    U.st = st; U.ended = false; U.mq = []; U.modal = null; U.selM = null; U.plan = {}; U.pickSet = null; U.bsel = null; U.mfx = []; U.crowd = new CM.Crowd(); U.beats = []; U.beat = null; U.caps = []; U.cap = null;
    U.cam = { x: CM.W / 2, y: CM.H / 2, z: 1 }; U.camGoal = null;
    U.last = st.log[st.log.length - 1] || null;
    $('modal').classList.remove('on'); $('title').style.display = 'none';
    let seen = false; try { seen = localStorage.getItem('cnx:guide') === 'done'; } catch (e) { /* blocked */ }
    U.guide = opts.guide !== undefined ? opts.guide : (opts.fresh && !seen && !TEST ? { seen: {} } : null);
    for (const e of U.ext) if (e.start) e.start(st, opts);
    syncCrowd(true);
    requestAnimationFrame(() => { resize(); render(); });
    if (opts.fresh) queue({ kind: 'text', cls: 'ai', title: `You are the ${FX[me()].name}`, text: `${X.guide.start.replace('{you}', 'the ' + FX[me()].name)} ${FX[me()].blurb} Your people are the figures in ${FX[me()].short} colour.${U.guide ? ' This first round, a note explains each step as it comes.' : ''}`, ok: 'Begin' });
    else setTimeout(() => { render(); pump(); }, 50);
    saveNow();
  }
  U.start = start;
  function renderPicker() {
    $('tFac').innerHTML = FACS.map(f => `<button class="btn${U.fac === f ? ' on' : ''}" data-f="${f}" style="--c:${col(f)}"><b style="color:${col(f)}">${esc(FX[f].name)}</b><small>${esc(FX[f].motto)}</small></button>`).join('');
    for (const b of $('tFac').querySelectorAll('[data-f]')) b.onclick = () => { U.fac = b.dataset.f; renderPicker(); Snd.play('tap'); };
  }
  renderPicker();
  $('tNew').onclick = () => {
    Snd.unlock();
    const sv = GS && GS.loadLocal();
    if (sv && sv.payload && !TEST && !confirm('Start a new colony? Your saved one will be replaced.')) return;
    const seed = +(qs.get('seed') || 0) || ((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    start(CX.newGame(seed, { faction: U.fac }), { fresh: true });
  };
  $('tSound').onclick = () => { Snd.set(!Snd.on); $('tSound').textContent = 'Sound: ' + (Snd.on ? 'on' : 'off'); };
  $('tSound').textContent = 'Sound: ' + (Snd.on ? 'on' : 'off');
  function resume(sv) { const p = sv && sv.payload; if (!p || !p.st || p.st.game !== 'cryonation-next') return; start(p.st, { guide: p.guide || null }); }
  if (GS) U.card = GS.mountContinue($('tMenu'), { local: resume });
  if (onShelf) $('back').hidden = false;

  function endGame() {
    if (U.ended) return; U.ended = true;
    const st = U.st, sc = st.final || CX.standings(st), place = sc.findIndex(x => x.fac === me()) + 1, max = Math.max(1, sc[0].score);
    const S = st.stats;
    let head = st.winner === me() ? 'Your faction leads the colony' : st.winner ? `${esc(FX[st.winner].name)} leads the colony` : 'Nobody wins';
    let why = st.endText || `The ${X.game.rounds} rounds are over.`;
    for (const e of U.ext) if (e.endHead) { const r = e.endHead(st); if (r) { head = r.head || head; why = r.why || why; } }
    queue({ kind: 'html', cls: st.winner === me() ? 'good' : '', html: `<h2>${head}</h2><p>${esc(why)}</p>
      <div class="bars">${sc.map(x => `<div class="b"><span style="color:${col(x.fac)};font-weight:700">${esc(fn(x.fac))}${x.fac === me() ? ' (you)' : ''}</span><i style="width:${Math.max(4, 100 * Math.max(0, x.score) / max)}%;background:${col(x.fac)}"></i><b>${x.score}</b></div>`).join('')}</div>
      <p class="small">You came ${['', 'first', 'second', 'third', 'fourth'][place]}. ${S.missionsOk} missions succeeded and ${S.missionsFail} failed; ${S.hurt} hurt, ${S.killed} lost. The planet struck ${S.attacks} time${S.attacks === 1 ? '' : 's'}; the colony built ${S.built} building${S.built === 1 ? '' : 's'}. ${CX.living(st).length} are alive.</p>
      ${U.ext.map(e => e.endExtra ? e.endExtra(st) : '').join('')}
      <div class="mbtns"><button class="btn" id="eLog">What happened</button><button class="btn go" id="eDone">Back to the title</button></div>`,
      on: { eLog: () => { closeModal(); logSheet(); U.mq.push(U.lastEnd); }, eDone: () => { closeModal(); toTitle(); } } });
    U.lastEnd = U.mq[U.mq.length - 1];
    if (GS) GS.clearLocal();
    let name = 'You', cid = 'local'; try { name = (JSON.parse(localStorage.getItem('arcade:profile') || '{}').name) || 'You'; cid = localStorage.getItem('arcade:cid') || 'local'; } catch (e) { /* blocked */ }
    const detail = { type: 'arcade:result', v: 1, game: 'cryonation-next', matchId: 'local-' + st.seed, mode: 'bots', rounds: st.round,
      players: sc.map((x, i) => x.fac === me() ? { name, cid, bot: false, local: true, place: i + 1, won: x.fac === st.winner, score: x.score } : { name: FX[x.fac].name, cid: 'bot-' + x.fac, bot: true, place: i + 1, won: x.fac === st.winner, score: x.score }) };
    try { if (G.parent && G.parent !== G) G.parent.postMessage(detail, '*'); } catch (e) { /* no parent */ }
    G.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }

  // ---------- the title: the planet from above, people at work ----------
  const tcv = $('titleCv'), tg = tcv.getContext('2d');
  const TV = { sw: 0, sh: 0, dpr: 1, sc: 1, ox: 0, oy: 0, layerScale: 1 };
  const tCrowd = new CM.Crowd(); let tNext = 0, tPhase = 0;
  const tSites = ['wreck', 'vents', 'hole2', 'caves', 'food', 'heliostat', 'salvage', 'hole1', 'spire', 'training'];
  function titleTargets() {
    const out = [], kinds = ['miner', 'engineer', 'soldier', 'farmer'];
    for (let i = 0; i < 16; i++) { const f = FACS[i % 4], site = tSites[(i + tPhase) % tSites.length], away = (i + tPhase) % 3 !== 0; const anchor = away ? SITES[site] : CM.QUARTERS[f]; out.push({ key: 't' + i, kind: kinds[(i >> 2) % 4], col: col(f), place: away ? site : 'colony', spot: CM.spotAt(anchor, i % 5, 5, 15), act: away ? 'work' : 'idle' }); }
    return out;
  }
  function drawTitle(t, dt) {
    if ($('title').style.display === 'none') return;
    const r = tcv.getBoundingClientRect(), d = Math.min(2, G.devicePixelRatio || 1);
    const H = Math.round(r.height * (r.width < 700 && r.height > r.width ? 0.6 : 0.86));
    if (TV.sw !== Math.round(r.width) || TV.shF !== H) {
      TV.sw = Math.round(r.width); TV.sh = Math.round(r.height); TV.shF = H; TV.dpr = d; tcv.width = r.width * d; tcv.height = r.height * d;
      TV.sc = Math.max(TV.sw / CM.W, H / CM.H) * 1.05; TV.layerScale = Math.min(1.6, Math.max(0.5, Math.round(TV.sc * d * 20) / 10));
      TV.ox = TV.sw / 2 - CM.W * 0.56 * TV.sc; TV.oy = H / 2 - CM.H * 0.6 * TV.sc;
      if (!tCrowd.list.length) tCrowd.sync(titleTargets(), true);
    }
    if (t > tNext) { tNext = t + 4.5; tPhase++; tCrowd.sync(titleTargets(), false); }
    tCrowd.step(dt || 0.016, 1);
    CM.frame(tg, TV, { time: t, depth: 3, glassed: {}, moods: {}, aether: 14, terra: 0, frozen: {}, lit: { wreck: 1, vents: 1, hole2: 1, food: 1 }, hint: [], sel: null, obTarget: null,
      buildings: [0, 1, 2, 3, 4, 5, 6].map(i => ({ pos: CM.domePos(i), on: i !== 4, ctl: [null, 'dusk', 'zenith', 'verdant', 'forge', 'zenith', 'verdant'][i], mark: ['other', 'o2', 'energy', 'food', 'metal', 'energy', 'food'][i] })), crowd: tCrowd, fx: [], laser: 0, flash: 0 });
  }

  // ---------- go ----------
  addEventListener('resize', () => { if (U.st) { resize(); render(); } });
  if (G.ResizeObserver) new ResizeObserver(() => { if (U.st) resize(); }).observe($('stage'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  U.boot = () => { requestAnimationFrame(loop); if (qs.get('resume') === '1' && GS) { const sv = GS.loadLocal(); if (sv) resume(sv); } };
  setTimeout(() => U.boot(), 0); // after the step 2 and 3 screens (loaded after this file) have added themselves to U.ext
})(window);
