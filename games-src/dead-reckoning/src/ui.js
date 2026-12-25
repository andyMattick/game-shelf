/* ===== DEAD RECKONING — the screen: the map, the dock, the band, the title and the end =====
   Reads the engine only through DRAPI and the run state S; every choice goes through DRAPI.apply. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const paras = t => String(t || '').split(/\n\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('');
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage off */ } } };
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const onShelf = /\/games\//.test(location.pathname);
  const U = { sel: null, walking: null, lastDieKey: '', setup: { bg: null, len: 'standard' }, posted: '' };
  if (window.GameSave) GameSave.whoMoves = () => []; // one player on one device: nobody to alert

  /* ---------- icons ---------- */
  const IC = {
    food: '<path d="M4 13c0-4 3.5-7 8-7s8 3 8 7v4H4z"/><path d="M8 9.5l1 2M12 8.5v2.5M16 9.5l-1 2"/>',
    water: '<path d="M12 3c3 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-6.5 6-11z"/>',
    ammo: '<path d="M9 21V9c0-3 1.5-5 3-6 1.5 1 3 3 3 6v12z"/><path d="M9 17h6"/>',
    meds: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
    scrap: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    pack: '<path d="M6 8h12l1 12H5z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    fuel: '<path d="M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15z"/><path d="M14 9h3l2 3v6a1.5 1.5 0 0 1-3 0v-3h-2"/>'
  };
  const icon = (k, col) => `<svg viewBox="0 0 24 24" fill="none" stroke="${col || 'currentColor'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
  const COATS = ['#2f5d3f', '#9a4a24', '#2f5f8a', '#a0782a', '#6b3a5a', '#3f6b6b', '#7a5a2a', '#58603a', '#8a3a3a'];
  const SKIN = ['#c9a27a', '#a77b55', '#e0b994', '#8a5a3c', '#d4a882'];
  const HAIR = [
    'M12.5 15c0-5 3.5-8 7.5-8s7.5 3 7.5 8c-2-2.5-4-3-7.5-3s-5.5.5-7.5 3z',
    'M12.5 14c0-4.5 3.5-7 7.5-7s7.5 2.5 7.5 7c-1-1-3-2-7.5-2s-6.5 1-7.5 2z',
    'M11.5 22c-1-9 3-15 8.5-15s9.5 6 8.5 15c-1-5-2-8-3-9-2 2-7 2-10 0-1 1-3 4-4 9z',
    'M12 13c1-5 4-7 8-7s7 2 8 7l-3-2-5 1-5-1z'
  ];
  function face(p, size) {
    size = size || 40;
    if (p.dog) return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#e3d2ab" stroke="#5a4127" stroke-width="1.2"/><path d="M10 30c0-8 4-14 10-14s10 6 10 14z" fill="#7a5a3a"/><path d="M12 14l3-7 4 6M28 14l-3-7-4 6" fill="#5a3e26"/><circle cx="20" cy="19" r="7" fill="#8a6a48"/><circle cx="17" cy="18" r="1.2" fill="#2f2114"/><circle cx="23" cy="18" r="1.2" fill="#2f2114"/><circle cx="20" cy="22" r="1.6" fill="#2f2114"/></svg>`;
    const id = p.you ? 0 : p.id;
    const coat = p.you ? '#2f5d3f' : COATS[id % COATS.length], skin = SKIN[(id * 7) % SKIN.length], hair = HAIR[(id * 3) % HAIR.length];
    const kid = p.age === 'child' ? 0.82 : 1;
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#e3d2ab" stroke="#5a4127" stroke-width="1.2"/><g transform="translate(20 22) scale(${kid}) translate(-20 -22)"><path d="M8 38c1-8 6-11 12-11s11 3 12 11" fill="${coat}"/><circle cx="20" cy="16" r="7.5" fill="${skin}"/><path d="${hair}" fill="${p.age === 'elder' ? '#9a948a' : '#2f2114'}"/></g>${p.bitten ? '<circle cx="31" cy="9" r="5" fill="#8e2b1e"/><path d="M29 9h4" stroke="#fff" stroke-width="1.5"/>' : ''}</svg>`;
  }

  /* ---------- engine hooks ---------- */
  G.ui = {
    render() { draw(); },
    save() {},
    onEnd(e) {
      const f = LS.get('dr.fates', {}); f[e.id] = { title: e.title, cat: e.cat, day: S.day }; LS.set('dr.fates', f);
      LS.set('dr.runs', LS.get('dr.runs', 0) + 1);
    }
  };

  /* ---------- saving ---------- */
  function info() { const n = S.crew.filter(c => !isDog(c)).length; return { label: 'Dead Reckoning', detail: `Day ${S.day} · ${S.name}${n ? ' and ' + n + ' more' : ', alone'} · ${S.map && S.map.L ? 'leg ' + S.map.leg + ' of ' + S.map.L : 'on the road'}` }; }
  function saveNow() { if (!S || S.over || !window.GameSave) return; GameSave.saveLocal({ dr: DRAPI.save() }, info()); }

  /* ---------- the top bar ---------- */
  function drawTop() {
    const s = DRAPI.supplies();
    const cell = (k, v, lbl, cls) => `<div class="sc ${cls || ''}"><b>${icon(k)}${v}</b><small>${lbl}</small></div>`;
    const dayCls = d => (d <= 0 ? 'crit' : d <= 1 ? 'crit' : d <= 2 ? 'warn' : '');
    $('sup').innerHTML = cell('food', s.foodDays, 'food, days', dayCls(s.foodDays)) + cell('water', s.waterDays, 'water, days', dayCls(s.waterDays)) +
      cell('ammo', s.ammo, 'ammo') + cell('meds', s.meds, 'meds', s.meds ? '' : '') + cell('scrap', s.scrap, 'scrap') +
      cell('pack', `${s.load}<small style="font-size:12px;color:inherit">/${s.cap}</small>`, 'carried', s.load >= s.cap ? 'warn' : '');
    const m = S.map, g = m ? Math.round((m.leg - m.tide) * 10) / 10 : 9;
    const tide = S.mode !== 'journey' || !m ? '' : g <= 0.01 || m.mustMove ? '<span class="chip hot">The Tide is here</span>' : `<span class="chip ${g <= 1 ? 'warn' : ''}">Tide: ${g <= 1 ? 'under a leg' : Math.floor(g) + ' legs'} back</span>`;
    const tired = m && (m.march || 0) >= 3 ? `<span class="chip tired ${m.march >= 4 ? 'hot' : 'warn'}">${m.march} days, no rest</span>` : '';
    const where = m && S.mode === 'journey' ? (m.L ? ` leg ${m.leg} of ${m.L}` : ' no destination') : S.base ? ' ' + esc(S.base.name) : '';
    $('status').innerHTML = `<span class="day">Day ${S.day}<span class="where">${where}</span></span>${tide}${tired}<button class="iconbtn" data-a="groups" type="button">Groups</button><button class="iconbtn" data-a="log" type="button">Story</button><button class="iconbtn" data-a="pause" type="button" aria-label="Pause"><span class="pz"></span></button>`;
  }

  /* ---------- the map ---------- */
  const W = 400, LEGH = 118, TOP = 70;
  function hash(n) { let x = (n * 2654435761) >>> 0; x ^= x >>> 13; x = Math.imul(x, 1274126177) >>> 0; return (x >>> 0) / 4294967296; }
  function pos(p, lo, hi) { const j = hash((+String(p.id).slice(1) || 0) + 17); return { x: 46 + p.lane * (W - 92) + (j - 0.5) * 26, y: TOP + (hi - p.leg) * LEGH + (hash(+String(p.id).slice(1) + 5) - 0.5) * 22 }; }
  const KIND_ICON = {
    church: '<path d="M-9 4v-11l9-8 9 8v11z" class="f"/><path d="M0-15v-8M-3-20h6" fill="none"/>',
    hospital: '<rect x="-11" y="-14" width="22" height="18" class="f"/><path d="M0-11v10M-5-6h10" stroke="#8e2b1e" stroke-width="2.4"/>',
    pharmacy: '<rect x="-10" y="-13" width="20" height="16" class="f"/><path d="M0-10v9M-4.5-5.5h9" stroke="#8e2b1e" stroke-width="2.2"/>',
    water: '<path d="M-13 0c4-4 8 4 13 0s9 4 13 0M-13 6c4-4 8 4 13 0s9 4 13 0" fill="none" stroke="#4f6c79" stroke-width="2"/>',
    bridge: '<path d="M-15 4C-8-8 8-8 15 4M-15 4h30M-9-2v6M0-5v9M9-2v6" fill="none"/>',
    overpass: '<path d="M-15 0h30M-15-5h30M-10 0v6M10 0v6" fill="none"/>',
    tunnel: '<path d="M-13 5v-6a13 13 0 0 1 26 0v6z" class="f"/><path d="M-7 5v-5a7 7 0 0 1 14 0v5z" fill="#2f2114"/>',
    ferry: '<path d="M-14 2h28l-4 5h-20z" class="f"/><path d="M-16-6h32" stroke-dasharray="2 2" fill="none"/>',
    farmhouse: '<path d="M-10 4v-9l10-8 10 8v9z" class="f"/><path d="M-14 6h28" fill="none"/>',
    barn: '<path d="M-11 4v-10l11-7 11 7v10z" class="f"/><path d="M-4 4v-7h8v7" fill="none"/>',
    cabin: '<path d="M-10 4v-8l10-7 10 7v8z" class="f"/><path d="M-10-2h20M-10 1h20" fill="none"/>',
    goal: '<path d="M-2 6v-22" fill="none"/><path d="M-2-16l14 4-14 5z" fill="#8e2b1e"/>',
    start: '<circle r="5" class="f"/>',
    site: '<path d="M-12 4v-9l5-5 5 5v9z" class="f"/><path d="M-2 4v-12l5-5 5 5v12z" class="f"/>'
  };
  function kindIcon(p) {
    if (p.kind === 'water') return KIND_ICON.water;
    if (p.kind === 'cross') return KIND_ICON[p.key] || KIND_ICON.bridge;
    if (p.kind === 'goal') return KIND_ICON.goal;
    if (p.kind === 'start') return KIND_ICON.start;
    if (['church', 'motel'].includes(p.key)) return KIND_ICON.church;
    if (['hospital', 'police'].includes(p.key)) return KIND_ICON.hospital;
    if (p.key === 'pharmacy') return KIND_ICON.pharmacy;
    if (['farmhouse', 'house'].includes(p.key)) return KIND_ICON.farmhouse;
    if (p.key === 'barn') return KIND_ICON.barn;
    if (['cabin', 'ranger', 'lighthouse'].includes(p.key)) return KIND_ICON.cabin;
    return KIND_ICON.site;
  }
  function decor(i, y, reg) {
    let out = '';
    for (let k = 0; k < 5; k++) {
      const x = 14 + hash(i * 31 + k) * (W - 28), yy = y - 50 + hash(i * 17 + k * 3) * 100;
      if (reg === 'woods' || (reg === 'farmland' && k < 2) || (reg === 'coast' && k < 1)) out += `<path d="M${x} ${yy}l6-12 6 12z" fill="#8b9a63" fill-opacity=".5" stroke="#4b5a35" stroke-width="1.1"/>`;
      else if (reg === 'farmland') out += `<path d="M${x} ${yy}h24M${x} ${yy + 4}h24M${x} ${yy + 8}h24" stroke="#a89a6a" stroke-width="1" opacity=".7"/>`;
      else if (reg === 'coast') out += `<path d="M${x} ${yy}c4-3 8 3 12 0s8 3 12 0" fill="none" stroke="#4f6c79" stroke-width="1.2" opacity=".6"/>`;
      else if (reg === 'city' || reg === 'industrial') out += `<path d="M${x} ${yy}v-${10 + k * 3}h7v${10 + k * 3}" fill="#d8c39a" stroke="#6b5539" stroke-width="1" opacity=".7"/>`;
      else if (reg === 'highway') out += `<path d="M${x - 10} ${yy}h30" stroke="#6b5539" stroke-width="1" stroke-dasharray="5 4" opacity=".6"/>`;
      else out += `<path d="M${x} ${yy}v-6l4-4 4 4v6z" fill="#d8c39a" stroke="#6b5539" stroke-width="1" opacity=".7"/>`;
    }
    return out;
  }
  function figures(n, crew) {
    // you in front with a lantern, then each person in marching order
    let g = `<g class="fig"><circle class="lamp" cx="7" cy="-8" r="4.5" fill="#f2c14e" opacity=".7"/><g transform="scale(1.5)"><circle cy="-11" r="2.7" fill="#2f2114"/><path d="M-2.6-7.5h5.2l1 7h-7.2z" fill="#2f5d3f"/><path d="M-1.5-.5l-1.2 6M1.5-.5l1.2 6M2.4-6.5l2.6 2.5" stroke="#2f2114" stroke-width="1.2" stroke-linecap="round"/></g></g>`;
    crew.forEach((c, i) => {
      const dx = -9 * (i + 1), dy = 12 * (i + 1) * 0.92;
      if (c.dog) g += `<g class="fig" transform="translate(${dx} ${dy})" style="animation-delay:${(i + 1) * 0.15}s"><path d="M-7 0h10l3-4 3 1-2 3v4M-6 0v5M2 0v5M-7 0l-3-3" fill="none" stroke="#2f2114" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
      else { const sc = c.age === 'child' ? 1.15 : 1.5, coat = COATS[c.id % COATS.length]; g += `<g class="fig" transform="translate(${dx} ${dy})" style="animation-delay:${(i + 1) * 0.15}s"><g transform="scale(${sc})"><circle cy="-11" r="2.7" fill="#2f2114"/><path d="M-2.6-7.5h5.2l1 7h-7.2z" fill="${coat}"/><path d="M-1.5-.5l-1.2 6M1.5-.5l1.2 6" stroke="#2f2114" stroke-width="1.2" stroke-linecap="round"/></g>${c.hp < 30 ? '<path d="M-4 3l8-3" stroke="#8e2b1e" stroke-width="1.5"/>' : ''}</g>`; }
    });
    return g;
  }
  // long names go on two lines so neighbours do not run into each other
  function labelText(lbl, fs) {
    const open = `<text class="lbl" y="22" text-anchor="middle" font-size="${fs}" fill="#2f2114" font-variant="small-caps">`;
    if (lbl.length <= 14 || lbl.indexOf(' ') < 0) return open + lbl + '</text>';
    const mid = lbl.length / 2; let cut = -1;
    for (let i = 0; i < lbl.length; i++) if (lbl[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
    return open + `<tspan x="0">${lbl.slice(0, cut)}</tspan><tspan x="0" dy="${fs + 1}">${lbl.slice(cut + 1)}</tspan></text>`;
  }
  function scrollToBand(y) { const wrap = $('mapWrap'), scale = $('map').getBoundingClientRect().width / W || 1; wrap.scrollTop = Math.max(0, y * scale - wrap.clientHeight * 0.74); }
  function drawMap() {
    const svg = $('map'); const m = S.map;
    if (!m || S.mode !== 'journey') { svg.innerHTML = `<rect width="${W}" height="300" fill="#ece0c2"/><text x="${W / 2}" y="150" text-anchor="middle" font-size="22" fill="#5a4127">${esc(S.base ? S.base.name : 'Home')}</text>`; svg.setAttribute('viewBox', `0 0 ${W} 300`); return; }
    const sc = G.cur, hub = sc && sc.hub;
    const cur = m.places[m.at];
    const lo = Math.max(0, Math.min(cur.leg, m.leg) - 3), hi = Math.min(m.L || 1e9, m.leg + 4);
    const H = TOP + (hi - lo) * LEGH + 70;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = 'auto';
    const P = p => pos(p, lo, hi);
    let o = `<defs><linearGradient id="fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4ead2"/><stop offset=".8" stop-color="#f4ead2" stop-opacity=".9"/><stop offset="1" stop-color="#f4ead2" stop-opacity="0"/></linearGradient>
      <linearGradient id="tide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d6a63" stop-opacity="0"/><stop offset=".35" stop-color="#6d6a63" stop-opacity=".55"/><stop offset="1" stop-color="#3f3d39" stop-opacity=".9"/></linearGradient>
      <radialGradient id="vig" cx="50%" cy="50%" r="75%"><stop offset="65%" stop-color="#efe3c6" stop-opacity="0"/><stop offset="100%" stop-color="#b89660" stop-opacity=".45"/></radialGradient></defs>
      <rect width="${W}" height="${H}" fill="#ece0c2"/>`;
    for (let i = lo; i <= hi; i++) {
      const y = TOP + (hi - i) * LEGH; const ids = m.legs[i] || []; const reg = ids.length ? m.places[ids[0]].region : null;
      if (reg) { o += decor(i, y, reg); o += `<text x="8" y="${y - 40}" font-size="12" font-style="italic" fill="#6b5539" opacity=".8">${esc(REGIONS[reg].n)}</text>`; }
    }
    // the road you walked
    const trail = m.trail.map(t => m.places[t.id]).filter(p => p && p.leg >= lo - 1);
    if (trail.length > 1) { const d = trail.map((p, k) => (k ? 'L' : 'M') + P(p).x.toFixed(1) + ' ' + P(p).y.toFixed(1)).join(' '); o += `<path d="${d}" fill="none" stroke="#3b2a1a" stroke-width="5" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#ece0c2" stroke-width="2" stroke-linejoin="round"/>`; }
    // the ways ahead
    const nextIds = hub ? sc.choices.filter(c => c.grp === 'map').map(c => c.place) : [];
    const cp = P(cur);
    nextIds.forEach(id => { const p = m.places[id], q = P(p); const dash = p.tag === 'short' ? '2 5' : p.days >= 2 ? '9 5' : ''; o += `<path d="M${cp.x} ${cp.y}L${q.x} ${q.y}" stroke="${p.tag === 'short' ? '#8e2b1e' : '#5a4127'}" stroke-width="${dash ? 2.4 : 3.6}" ${dash ? `stroke-dasharray="${dash}"` : ''} stroke-linecap="round" opacity=".85"/>`; });
    // faint ways beyond
    nextIds.forEach(id => { const p = m.places[id]; const nl = p.leg + (p.jump || 0) + 1; (m.legs[nl] || []).forEach(nid => { const n2 = m.places[nid]; if (placeView(n2).level >= 1) { const a = P(p), b = P(n2); o += `<path d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="#5a4127" stroke-width="1.2" stroke-dasharray="3 6" opacity=".4"/>`; } }); });
    // places
    for (let i = lo; i <= hi; i++) for (const id of (m.legs[i] || [])) {
      const p = m.places[id]; const v = placeView(p); if (v.level === 0 && !p.visited) continue;
      const q = P(p); const isNext = nextIds.includes(id); const sel = U.sel && U.sel.place === id;
      const faint = !isNext && !p.visited && id !== m.at;
      const ico = v.level >= 2 || p.visited ? kindIcon(p) : '<text y="4" text-anchor="middle" font-size="16" fill="#6b5539">?</text>';
      const lbl = esc(p.name) + (v.level === 1 && !p.visited ? ' ?' : '');
      const fac = p.fac && v.level >= 2 ? `<circle cx="14" cy="-14" r="5" fill="#2f2114"/><text x="14" y="-11" text-anchor="middle" font-size="8" fill="#f6edd8" font-family="sans-serif" font-weight="700">${FACTIONS[p.fac].n.replace(/^the /, '')[0]}</text>` : '';
      o += `<g class="place${sel ? ' sel' : ''}" ${isNext ? `data-place="${id}" tabindex="0" role="button" aria-label="${esc(p.name)}, ${esc(tagWord(p))}"` : ''} transform="translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})" opacity="${faint ? 0.55 : 1}">
        ${isNext ? `<circle class="hit" r="24" fill="#f6edd8" fill-opacity=".001" stroke="none"/>` : ''}
        <g stroke="#3b2a1a" stroke-width="1.4" fill="none" style="--f:#d8c39a">${ico.replace(/class="f"/g, 'fill="#d8c39a"')}</g>${fac}
        ${labelText(lbl, isNext ? 14 : 12)}
        ${isNext && p.days >= 2 ? `<text class="lbl" y="${lbl.length > 14 ? 50 : 36}" text-anchor="middle" font-size="11" fill="#6b5539" font-style="italic">2 days</text>` : ''}</g>`;
    }
    // graves
    for (const g of m.marks.filter(x => x.type === 'grave')) { const p = m.places[g.at]; if (!p || p.leg < lo) continue; const q = P(p), dx = -22 - (hash(g.day) * 14); o += `<g transform="translate(${q.x + dx} ${q.y - 6})" stroke="#7a2418" stroke-width="2" stroke-linecap="round"><path d="M0-7v14M-5-2h10"/><text x="0" y="18" text-anchor="middle" font-size="10" fill="#7a2418" stroke="none" font-style="italic">${esc(g.name)}</text></g>`; }
    // side quests: wax seals off the road
    if (hub) sc.choices.filter(c => c.grp === 'quest').forEach((c, k) => {
      const q = m.side.find(x => x.id === c.quest); if (!q) return;
      const x = q.lane === 'e' ? Math.min(W - 30, cp.x + 96 + k * 8) : Math.max(30, cp.x - 96 - k * 8), y = cp.y - 18 - k * 34;
      const sel = U.sel && U.sel.quest === q.id;
      o += `<path d="M${cp.x} ${cp.y}L${x} ${y}" stroke="#8e2b1e" stroke-width="2" stroke-dasharray="1.5 5" stroke-linecap="round"/>
        <g class="place${sel ? ' sel' : ''}" data-quest="${q.id}" tabindex="0" role="button" aria-label="Side quest: ${esc(q.name)}" transform="translate(${x} ${y})"><circle class="hit" r="22" fill="#f6edd8" fill-opacity=".001"/><circle r="12" fill="#8e2b1e"/><circle r="8.5" fill="none" stroke="#c4614f" stroke-width="1.2"/><path d="M-4-3h8M0-3v8" stroke="#f3dccf" stroke-width="2" stroke-linecap="round"/><text class="lbl" y="26" text-anchor="middle" font-size="12" fill="#7a2418">${esc(q.name)}</text></g>`;
    });
    // fog over the unknown
    const fogLeg = m.leg + (m.vision || 1) + 1.4;
    if (fogLeg < hi + 0.5) { const fy = TOP + (hi - fogLeg) * LEGH; o += `<rect width="${W}" height="${Math.max(0, fy + 30)}" fill="url(#fog)"/>`; }
    if (m.L && hi >= m.L) { const gp = m.places[(m.legs[m.L] || [])[0]]; if (gp && placeView(gp).level === 0) o += `<text x="${W / 2}" y="28" text-anchor="middle" font-size="14" font-style="italic" fill="#6b5539">${esc(S.goal.place || 'the end of the road')}, ${m.L - m.leg} legs</text>`; }
    else if (m.L) o += `<text x="${W / 2}" y="26" text-anchor="middle" font-size="13" font-style="italic" fill="#6b5539">to ${esc(S.goal.place || 'the end of the road')}, ${m.L - m.leg} legs north</text>`;
    // the Tide
    const ty = TOP + (hi - m.tide) * LEGH;
    if (ty < H) { o += `<rect y="${Math.max(0, ty - 40)}" width="${W}" height="${H - Math.max(0, ty - 40)}" fill="url(#tide)"/>`; let z = ''; for (let k = 0; k < 9; k++) { const x = 18 + k * 46 + hash(k) * 12, y = Math.min(H - 12, ty + 18 + hash(k + 3) * 20); z += `<path d="M${x} ${y}v-10l-3 4M${x} ${y - 10}l3 4M${x} ${y}l-3 6M${x} ${y}l3 6"/><circle cx="${x}" cy="${y - 13}" r="2" fill="#2c2b28"/>`; } o += `<g stroke="#2c2b28" stroke-width="1.2" stroke-linecap="round" fill="none" opacity=".8">${z}</g><rect x="${W - 82}" y="${Math.min(H - 26, Math.max(4, ty - 8))}" width="74" height="20" rx="4" fill="#2c2b28" opacity=".85"/><text x="${W - 45}" y="${Math.min(H - 12, Math.max(18, ty + 6))}" text-anchor="middle" font-size="13" fill="#f1ead8" font-variant="small-caps">The Tide</text>`; }
    o += `<rect width="${W}" height="${H}" fill="url(#vig)" pointer-events="none"/>`;
    // the band
    let bp = cp;
    if (U.walking) bp = U.walking.at;
    const crew = DRAPI.band().slice(1);
    o += `<g id="bandFig" transform="translate(${bp.x.toFixed(1)} ${(bp.y + 58).toFixed(1)}) scale(.95)">${figures(crew.length, crew)}</g>`;
    svg.innerHTML = o;
    svg.querySelectorAll('[data-place],[data-quest]').forEach(el => {
      const pick = () => { U.sel = el.dataset.place ? { place: el.dataset.place } : { quest: el.dataset.quest }; drawMap(); drawDock(); };
      el.addEventListener('click', pick); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    });
    if (!U.scrolled || U.scrolled !== m.at) { U.scrolled = m.at; const y = cp.y; scrollToBand(y); requestAnimationFrame(() => scrollToBand(y)); }
  }
  function walkTo(p, then) {
    const m = S.map; const cur = m.places[m.at];
    const lo = Math.max(0, Math.min(cur.leg, m.leg) - 3), hi = Math.min(m.L || 1e9, m.leg + 4);
    const a = pos(cur, lo, hi), b = pos(p, lo, hi);
    if (reduce()) return then();
    const t0 = performance.now(), dur = 1500;
    const fig = () => document.getElementById('bandFig');
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e;
      const f = fig(); if (f) f.setAttribute('transform', `translate(${x.toFixed(1)} ${(y + 58).toFixed(1)}) scale(.95)`);
      scrollToBand(y);
      if (k < 1) requestAnimationFrame(step); else then();
    };
    U.skipWalk = () => { U.skipWalk = null; then = (f => () => {})(then); };
    requestAnimationFrame(step);
  }

  /* ---------- the dock ---------- */
  const DL = { food: 'Food', water: 'Water', ammo: 'Ammo', meds: 'Meds', fuel: 'Fuel', scrap: 'Scrap', hp: 'Health', mind: 'Mind', heat: 'Noise' };
  function deltasHtml(sc) {
    const ds = (sc.delta || []).filter(d => d.k !== 'rep' || FACTIONS[d.f]);
    if (!ds.length) return '';
    return `<div class="deltas">${ds.map(d => { const good = d.k === 'heat' ? d.v < 0 : d.v > 0; const name = d.k === 'rep' ? cap(FACTIONS[d.f].n) : DL[d.k] || d.k; return `<span class="d ${good ? 'up' : 'down'}">${d.v > 0 ? '+' : '−'}${Math.abs(d.v)} ${esc(name)}</span>`; }).join('')}</div>`;
  }
  function oddsOf(sub) { const m = /(\d+)%/.exec(sub || ''); return m ? +m[1] : null; }
  function choiceBtn(c, extra) {
    const o = oddsOf(c.sub); const sub = (c.sub || '').replace(/\s*·?\s*\d+%\s*/, ' ').replace(/^\s*·\s*|\s*·\s*$/g, '').trim();
    const who = c.who != null ? S.crew.find(x => x.id === c.who) : null;
    const fc = who ? `<span class="face">${face({ id: who.id, age: who.age, dog: isDog(who) }, 34)}</span>` : /^You go in/.test(c.t) ? `<span class="face">${face({ you: true }, 34)}</span>` : '';
    return `<button class="choice ${c.cls || ''} ${extra || ''}" data-i="${c.i}" type="button" ${c.off ? 'disabled' : ''}>${fc}<span class="t">${esc(c.t)}${sub || c.off ? `<span class="s">${esc(c.off || sub)}</span>` : ''}</span>${o != null ? `<span class="odds">${o}%</span>` : ''}</button>`;
  }
  function drawDock() {
    const d = $('dock'); const sc = DRAPI.scene(); if (!sc) { d.innerHTML = ''; return; }
    if (sc.end) { d.innerHTML = ''; return showEnd(sc); }
    let h = '';
    if (sc.hub && S.mode === 'journey' && S.map) {
      const pc = sc.choices.filter(c => c.grp === 'map'), qc = sc.choices.filter(c => c.grp === 'quest'), stay = sc.choices.filter(c => c.grp === 'stay'), other = sc.choices.filter(c => !c.grp);
      const selC = U.sel && (U.sel.place ? pc.find(c => c.place === U.sel.place) : qc.find(c => c.quest === U.sel.quest));
      if (selC && selC.card) {
        const cd = selC.card;
        const loot = Object.keys(cd.loot || {}).map(k => `${DL[k] || k} ${'●'.repeat(cd.loot[k])}`).join(', ') || (cd.kind === 'cross' ? 'nothing to find' : '?');
        const skulls = cd.danger ? '<span style="color:#8e2b1e">' + '☠'.repeat(cd.danger) + '</span>' : 'none seen';
        h += `<div class="row"><h2 style="flex:1">${esc(cd.name)}</h2><span class="tag ${cd.tag}">${esc(tagWord({ tag: cd.tag }).toUpperCase())}</span></div>
          <div class="hint" style="margin:0 0 4px">${esc(cd.line || '')}${cd.fac ? ' · held by ' + esc(cd.fac) + ' (' + esc(repWord(repOf(S.map.places[cd.id].fac))) + ')' : ''}</div>
          <div class="facts"><span><b>Inside:</b> ${loot}</span><span><b>Danger:</b> ${skulls}</span><span><b>Roof:</b> ${esc(cd.roof)}</span><span><b>${cd.days >= 2 ? '2 days' : '1 day'}</b>${cd.jump ? ' · skips a leg' : ''}</span>${cd.push ? `<span class="push"><b>Hard push:</b> if you get across, everyone eats and drinks 2 days' share, ends sore (−8 to −12 health, more for the old and young), and has 2 days on their feet</span>` : ''}</div>
          <div class="row"><button class="btn go" data-i="${selC.i}" data-walk="${cd.id}" type="button" ${selC.off ? 'disabled' : ''}>Walk there</button><button class="btn ghost" data-a="unsel" type="button">Back</button></div>`;
      } else if (selC && selC.quest) {
        const q = S.map.side.find(x => x.id === selC.quest);
        h += `<div class="row"><h2 style="flex:1">${esc(q.name)}</h2><span class="tag quest">SIDE QUEST</span></div><p class="text">${esc(q.line)}</p>
          <div class="facts"><span><b>${q.days} days</b> there and back</span><span>The Tide keeps coming while you are gone.</span></div>
          <div class="row"><button class="btn go" data-i="${selC.i}" type="button" ${selC.off ? 'disabled' : ''}>${q.type === 'kin' ? 'Go with them' : 'Go'}</button><button class="btn ghost" data-a="unsel" type="button">Back</button></div>`;
      } else {
        h += `<h2>${esc(sc.head)}</h2><div class="text">${paras(sc.text)}</div>${notesHtml(sc)}${deltasHtml(sc)}`;
        if (other.length) h += `<div class="choices">${other.map(c => choiceBtn(c)).join('')}</div>`;
        if (pc.length) h += `<p class="hint">Tap a place on the map to see what is there${qc.length ? ', or a red seal for a side quest' : ''}.</p>`;
        if (stay.length) h += `<h3 style="margin:10px 0 0;font:400 16px var(--serif);font-variant:small-caps">Or stay here a day</h3><div class="stayrow">${stay.map(c => choiceBtn(c)).join('')}</div>`;
      }
    } else {
      h += `<h2>${esc(sc.title || sc.head)}</h2>`;
      if (sc.check) { const k = sc.check.line + S.day + (S.picks || []).length; const roll = k !== U.lastDieKey && !reduce(); U.lastDieKey = k; h += `<div class="check"><span class="die ${roll ? 'roll' : ''}">${sc.check.roll}</span><span>${esc(sc.check.line.replace(/^(\w+) (\d+)\+(-?\d+)/, (m, s, r, b) => s + ': rolled ' + r + ', +' + b))}</span><span class="${sc.check.ok ? 'ok' : 'no'}">${sc.check.ok ? 'made it' : 'missed'}</span></div>`; }
      h += `<div class="text">${paras(sc.text)}</div>${notesHtml(sc)}${deltasHtml(sc)}<div class="choices">${sc.choices.map(c => choiceBtn(c)).join('')}</div>`;
    }
    d.innerHTML = h; d.scrollTop = 0;
  }
  function notesHtml(sc) { return sc.notes && sc.notes.length ? `<ul class="notes">${sc.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''; }

  /* ---------- the band ---------- */
  function drawBand() {
    const b = DRAPI.band();
    $('band').innerHTML = b.map(p => { const r = p.hp / (p.hpMax || 100); return `<button class="mem ${p.bitten ? 'bit' : ''}" data-who="${p.id}" type="button" aria-label="${esc(p.name)}">${face(p, 38)}<b>${esc(p.you ? 'You' : p.name)}</b><small>${esc(p.dog ? 'dog' : p.you ? (p.role || '').toLowerCase() : p.role)}</small><span class="bar"><i class="${r < 0.3 ? 'low' : r < 0.6 ? 'mid' : ''}" style="width:${Math.max(0, Math.round(r * 100))}%"></i></span><small>${moodWordOf(p)}</small></button>`; }).join('');
  }
  function moodWordOf(p) { const m = p.mood; return m >= 70 ? 'steady' : m >= 50 ? 'okay' : m >= 30 ? 'low' : m >= 15 ? 'struggling' : 'breaking'; }
  function personSheet(id) {
    const b = DRAPI.band().find(x => String(x.id) === String(id)); if (!b) return;
    let h = `<button class="btn small ghost close" data-a="close" type="button">Close</button><div class="row" style="gap:14px">${face(b, 84)}<div><h2>${esc(b.you ? S.name : b.name)}</h2><div class="hint" style="margin:0">${esc(b.you ? (b.role || 'Survivor') + ' · that is you' : b.dog ? 'a good dog' : b.role)}</div>${b.traits ? `<div>${b.traits.map(t => `<b>${esc(TRAITS[t] || t)}</b>: ${esc(TRAIT_DESC[t] || '')}`).join('<br>')}</div>` : ''}</div></div>`;
    h += `<h3>Health ${Math.max(0, Math.round(b.hp))} of ${b.hpMax}</h3><div class="bar" style="width:100%;height:9px"><i style="width:${Math.max(0, Math.round(b.hp / b.hpMax * 100))}%"></i></div>`;
    if (!b.you && !b.dog) { h += `<h3>Trusts you: ${Math.round(b.loy)}</h3><div class="bar" style="width:100%;height:9px"><i style="width:${Math.round(b.loy)}%;background:#2f5d3f"></i></div><p class="hint">${b.loy >= 80 ? 'Would step in front of a blow meant for you.' : b.loy >= 70 ? 'Takes risks for you: +1 when they go alone.' : b.loy <= 25 ? 'Might take what they need and leave in the night.' : 'Watching what kind of leader you are.'}</p>`; }
    if (b.bond && b.bond.with) h += `<p><b>${esc({ friend: 'Friends with', rival: 'Rivals with', love: 'Sweet on' }[b.bond.k])} ${esc(b.bond.with)}.</b></p>`;
    const sk = b.sk || {}, max = b.you ? 7 : 5;
    h += `<h3>Skills</h3>` + STATS.map(s => { const v = b.you ? sk[s] : 2 + (sk[s] || 0); return `<div class="skill"><span>${SN[s]}</span><span class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < v ? 'on' : ''}"></i>`).join('')}</span></div>`; }).join('');
    if (!b.you) h += `<p class="hint">When they go alone, they roll with these. You roll with yours, plus help from the band.</p>`;
    const c = !b.you && S.crew.find(x => x.id === b.id);
    if (c && c.secret && c.secret.known) h += `<h3>What you know</h3><p>${esc(c.name)} ${esc(SECRETS[c.secret.k].n)}.</p>`;
    if (b.mem && b.mem.length) h += `<h3>With you</h3><ul class="memlist">${b.mem.slice().reverse().map(m => `<li><b>Day ${m.d}.</b> ${esc(m.t)}</li>`).join('')}</ul>`;
    openSheet(h);
  }
  function openSheet(h) { const s = $('sheet'); s.innerHTML = `<div class="in" role="dialog" aria-modal="true">${h}</div>`; s.hidden = false; const c = s.querySelector('[data-a="close"]'); if (c) c.focus(); }
  function closeSheet() { $('sheet').hidden = true; $('sheet').innerHTML = ''; }

  /* ---------- drawing it all ---------- */
  function draw() {
    if (!S) return;
    $('title').hidden = true; $('app').hidden = false;
    const sc = G.cur;
    if (sc && sc.hub) { const ok = U.sel && sc.choices.some(c => (U.sel.place && c.place === U.sel.place) || (U.sel.quest && c.quest === U.sel.quest)); if (!ok) U.sel = null; }
    else U.sel = null;
    drawTop(); drawMap(); drawDock(); drawBand();
    if (sc && sc.hub) saveNow();
  }
  function act(i, walkId) {
    if (U.busy) return;
    const sc = G.cur; if (!sc) return;
    const go = () => { U.busy = false; U.walking = null; U.sel = null; DRAPI.apply(+i); if (!S.over) saveNow(); };
    if (walkId && S.map) { U.busy = true; walkTo(S.map.places[walkId], go); }
    else go();
  }

  /* ---------- the end ---------- */
  function showEnd(sc) {
    const r = DRAPI.result();
    postResult(r);
    if (window.GameSave) GameSave.clearLocal();
    try { LS.set('dr.legacy', legacyOut()); } catch (e) { /* keep going */ }
    const gradeLine = { good: 'You made it.', bitter: 'You lived, at a price.', bad: r.cat === 'death' ? 'The road took you.' : 'It was not what you hoped.' }[r.grade];
    const alive = DRAPI.band().slice(1), gone = S.fallen;
    const people = alive.map(p => `<div class="person"><div class="row">${face(p, 34)}<b>${esc(p.name)}</b></div><small>${esc(p.role)} · ${p.dog ? 'still at your side' : 'made it with you'}</small>${(p.mem || []).slice(-2).map(m => `<div class="hint">Day ${m.d}: ${esc(m.t)}</div>`).join('')}</div>`).join('') +
      gone.map(f => `<div class="person gone"><b>${esc(f.name)}</b><br><small>${esc(f.roleN || '')} · ${f.cause === 'left' ? 'left behind' : 'lost'} on day ${f.day}</small></div>`).join('');
    $('app').hidden = true; const t = $('title'); t.hidden = false;
    t.innerHTML = `<div class="wrap"><div class="endcard"><div class="hint" style="margin:0;text-transform:uppercase;letter-spacing:.06em">${esc(sc.cat)} · day ${r.days}</div><h1 style="font:400 36px/1.1 var(--serif);margin:4px 0 6px">${esc(sc.title)}</h1><p class="grade">${gradeLine}</p><div class="text" style="font-family:var(--serif);font-size:17px">${paras(sc.text)}</div>
      <div class="facts"><span><b>${r.days}</b> days</span><span><b>${r.miles}</b> miles</span><span><b>${r.alive}</b> with you at the end</span><span><b>${r.lost}</b> lost</span></div></div>
      ${people ? `<h3 style="font:400 20px var(--serif);margin:4px 0">Who walked with you</h3><div class="people">${people}</div>` : ''}
      <div class="row"><button class="btn go" data-a="new" type="button">New run</button><button class="btn" data-a="title" type="button">Title</button>${onShelf ? '<a class="btn" style="display:inline-flex;align-items:center;text-decoration:none;color:inherit" href="../../index.html">Back to the shelf</a>' : ''}</div>
      <p class="hint">What your band carried at the end is hidden on the road for whoever comes next.</p></div>`;
  }
  function postResult(r) {
    const key = S.seed + ':' + r.ending; if (U.posted === key) return; U.posted = key;
    let prof = {}; try { prof = JSON.parse(localStorage.getItem('arcade:profile') || 'null') || {}; } catch (e) { /* none */ }
    let cid = ''; try { cid = localStorage.getItem('arcade:cid') || ''; } catch (e) { /* none */ }
    const detail = { type: 'arcade:result', v: 1, game: 'dead-reckoning', matchId: 'local-' + S.seed, mode: 'bots', rounds: r.days,
      players: [{ name: prof.name || S.name || 'You', cid, bot: false, local: true, place: 1, won: !!r.won, score: r.days * 10 + r.alive * 50 + (r.won ? 500 : 0) }] };
    try { if (window.parent && window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    try { window.dispatchEvent(new CustomEvent('arcade:result', { detail })); } catch (e) { /* old browser */ }
  }

  /* ---------- title and setup ---------- */
  function profileName() { try { return (JSON.parse(localStorage.getItem('arcade:profile') || 'null') || {}).name || ''; } catch (e) { return ''; } }
  function showTitle() {
    $('app').hidden = true; const t = $('title'); t.hidden = false; closeSheet();
    const fates = LS.get('dr.fates', {}); const nF = Object.keys(fates).length, total = Object.keys(ENDINGS).length;
    t.innerHTML = `<div class="wrap">${onShelf ? '<a class="back" href="../../index.html">← Game Shelf</a>' : ''}
      <h1>Dead Reckoning</h1><p class="sub">The world ended. Walk a band of survivors across an inked map to one far place, with the dead behind you. Every place is a choice; every person is someone you can lose.</p>
      <div id="contHere"></div>
      <button class="btn go" data-a="setup" type="button">New run</button>
      <button class="btn" data-a="fates" type="button">Fates found: ${nF} of ${total}</button>
      <button class="btn" data-a="help" type="button">How it works</button>
      <p class="hint">Grim: death, loss and hard choices. For older players. The game saves after every choice.</p></div>`;
    if (window.GameSave) GameSave.mountContinue($('contHere'), { local: s => resume(s), room() {} });
  }
  function showSetup() {
    const t = $('title');
    const bg = U.setup.bg;
    t.innerHTML = `<div class="wrap"><button class="btn ghost" data-a="title" type="button" style="align-self:flex-start">← Back</button><h1 style="font-size:34px">Who were you?</h1>
      <label class="hint" for="nm">Your name</label><input id="nm" value="${esc(U.setup.name || profileName() || '')}" placeholder="Survivor" style="min-height:44px;font-size:17px;padding:0 10px;border-radius:8px;border:1.5px solid var(--line);background:var(--paper2)">
      <div class="bgs">${BACKGROUNDS.map(b => `<button type="button" data-bg="${b.id}" aria-pressed="${bg === b.id}"><b>${esc(b.n)}</b><small>${esc(b.blurb || '')}</small></button>`).join('')}</div>
      <div class="hint">How far is the trip?</div><div class="seg">${['short', 'standard', 'long'].map(l => `<button type="button" data-len="${l}" aria-pressed="${U.setup.len === l}">${{ short: 'Short · 8 legs', standard: 'Standard · 12', long: 'Long · 16' }[l]}</button>`).join('')}</div>
      <button class="btn go" data-a="begin" type="button">${bg ? 'Begin' : 'Begin (a random past)'}</button></div>`;
  }
  function begin() {
    const nm = ($('nm') && $('nm').value.trim()) || profileName() || 'Survivor';
    U.setup.name = nm;
    const legacy = LS.get('dr.legacy', null);
    U.posted = ''; U.scrolled = null;
    DRAPI.newGame({ name: nm, bg: U.setup.bg, len: U.setup.len, legacy });
    saveNow();
  }
  function resume(save) {
    try { DRAPI.load(save.payload.dr); U.scrolled = null; draw(); }
    catch (e) { console.warn(e); alert('That save could not be read.'); }
  }
  function helpSheet() {
    openSheet(`<button class="btn small ghost close" data-a="close" type="button">Close</button><h2>How it works</h2>
      <h3>The map</h3><p>Each morning, tap a place on the map ahead of you. The card says what is likely inside, how dangerous it looks, whether there is a roof, and how far it is. Walk there and it happens. A shortcut skips a leg, if you get across, but it is a hard push: two days of food and water, sore legs, and two days on your feet.</p>
      <h3>Supplies</h3><p>Food and water are counted in days for your whole band. Everyone eats every day. You can only carry what your people can carry: lose a person and you lose their arms too.</p>
      <h3>Who goes</h3><p>At a building, choose who goes in. You go with the band's help; someone sent alone uses their own skills, takes the risk, and earns the credit. The odds are shown before you choose.</p>
      <h3>The Tide</h3><p>The dead follow, about half a leg a day, faster when you are loud. Each day you stay somewhere, it gains. If it reaches you, the night is a horde, and in the morning you must move.</p>
      <h3>Rest</h3><p>Four days on the road without a day off your feet and everyone starts to break down. A day of rest ends it.</p>
      <h3>Side quests</h3><p>Red seals off the road: a companion's search, a rumour, a flare, an errand. They cost days and the Tide keeps coming, but they are where the best people and the strangest endings are.</p>
      <h3>People</h3><p>Tap a face to see who they are, how much they trust you, and what they remember of the trip. They become friends, rivals and more with each other, and they remember what you did.</p>
      <h3>Groups</h3><p>The Ferrymen, the Tollmen, the Congregation, the Remnant and the Seed Folk hold places on the map. What you do at their doors follows you.</p>`);
  }
  function fatesSheet() {
    const f = LS.get('dr.fates', {});
    const cats = { death: 'Deaths', goal: 'Hopes', settle: 'Settlements', drift: 'Drifters', rare: 'Rare things' };
    let h = `<button class="btn small ghost close" data-a="close" type="button">Close</button><h2>Fates found</h2>`;
    for (const c in cats) { const list = Object.values(ENDINGS).filter(e => e.cat === c); h += `<h3>${cats[c]} · ${list.filter(e => f[e.id]).length} of ${list.length}</h3><div class="fates">${list.map(e => f[e.id] ? `<div>${esc(e.title)}</div>` : '<div class="no">?</div>').join('')}</div>`; }
    openSheet(h);
  }
  function groupsSheet() {
    let h = `<button class="btn small ghost close" data-a="close" type="button">Close</button><h2>Groups on this road</h2>`;
    for (const id in (S.fac || {})) { const r = S.fac[id]; h += `<h3>${esc(cap(FACTIONS[id].n))}: ${esc(repWord(r))}</h3><p class="hint" style="margin:0">${esc(FACTIONS[id].line)}</p><div class="bar" style="width:100%;height:9px;margin-top:6px"><i style="width:${Math.round((r + 100) / 2)}%;background:${r >= 25 ? '#3f5a36' : r <= -25 ? '#8e2b1e' : '#8a5a12'}"></i></div>`; }
    h += `<p class="hint">A dark circle with a letter on the map marks a place they hold.</p>`;
    openSheet(h);
  }
  function logSheet() { openSheet(`<button class="btn small ghost close" data-a="close" type="button">Close</button><h2>The story so far</h2>${S.log.slice(-16).reverse().map(l => `<h3>${esc(l.title || l.h || '')}</h3><p class="hint" style="margin:0">${esc(l.t)}</p>`).join('')}`); }
  function pause() {
    const sheet = GameSave.pauseSheet({ title: 'Paused', text: 'Your run is saved after every choice.', resume: () => {}, quit: () => { saveNow(); GameSave.flush(); showTitle(); }, quitLabel: 'Save and quit' });
    try { const b = document.createElement('button'); b.className = 'btn ghost'; b.type = 'button'; b.textContent = 'End this run'; b.onclick = () => { if (confirm('End this run for good?')) { GameSave.closePause(); GameSave.clearLocal(); S = null; showTitle(); } }; sheet.el.querySelector('.gs-btns').appendChild(b); } catch (e) { /* no extra button */ }
  }

  /* ---------- one listener for every tap ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('button, [data-who]'); if (!t) return;
    if (t.dataset.i != null) return act(t.dataset.i, t.dataset.walk);
    if (t.dataset.who != null) return personSheet(t.dataset.who);
    if (t.dataset.bg) { U.setup.bg = U.setup.bg === t.dataset.bg ? null : t.dataset.bg; U.setup.name = ($('nm') && $('nm').value) || U.setup.name; return showSetup(); }
    if (t.dataset.len) { U.setup.len = t.dataset.len; U.setup.name = ($('nm') && $('nm').value) || U.setup.name; return showSetup(); }
    const a = t.dataset.a;
    if (a === 'setup' || a === 'new') { showSetup(); }
    else if (a === 'begin') begin();
    else if (a === 'title') showTitle();
    else if (a === 'help') helpSheet();
    else if (a === 'fates') fatesSheet();
    else if (a === 'groups') groupsSheet();
    else if (a === 'log') logSheet();
    else if (a === 'pause') pause();
    else if (a === 'close') closeSheet();
    else if (a === 'unsel') { U.sel = null; drawMap(); drawDock(); }
  });
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });
  window.addEventListener('resize', () => { if (S && !S.over && !$('app').hidden) { U.scrolled = null; drawMap(); } });

  // start: the title, or straight back into a saved run (?resume=1 from the shelf)
  showTitle();
  if (window.GameSave && GameSave.wantsResume && GameSave.wantsResume()) { const s = GameSave.loadLocal(); if (s && s.payload && s.payload.dr) resume(s); }
  window.DR_UI = { draw, showTitle, act };
})();
