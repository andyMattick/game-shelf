/* CryoNation: the Colony game's screen. The planet map (colony-art.js) with mission markers, the score strip, the
 * Aether gauge, and a panel that always says whose step it is and what you can do. Bots take their steps one beat at
 * a time; dice, removals, disasters and the planet's cards come up as cards, one at a time. The UI only reads the
 * state and sends actions through CN.colony.apply. Hidden things (the deck, the danger ANGEL can't see, the next
 * planet card it holds back) are never shown. */
(function (G) {
  'use strict';
  const CN = G.CN, C = CN.colony, X = G.CN_DATA.colony, Art = G.ColonyArt, Snd = G.CNSound, GS = G.GameSave;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const qs = new URLSearchParams(location.search);
  const TEST = qs.get('test') === '1';
  const FACS = C.FACS, FX = X.factions;
  const col = f => FX[f] ? FX[f].color : '#9aa3ab', fn = f => FX[f] ? FX[f].short : 'nobody';
  const U = G.__cy = { st: null, ended: false, mq: [], modal: null, timer: 0, pick: { units: [], soldiers: 0, garrison: 0 }, selM: null, walkers: [], laser: 0, flash: 0, guide: null, fast: false, fac: 'midsole', last: null, postEng: null };
  try { U.fast = localStorage.getItem('cn:fast') === '1'; } catch (e) { /* storage blocked */ }
  const onShelf = /\/games\//.test(location.pathname);
  const PHASE = { missions: 'Missions are dealt', wake: 'Colonists wake', assign: 'Colonists are assigned', build: 'Building', personnel: 'Engineers and soldiers', place: 'Sending people out', resolve: 'Missions resolve', laser: 'The laser', planet: 'The planet answers' };
  const STEP_CZAR = { slot: 'mission', wake: 'provisioner', give: 'warden', works: 'warden', build: 'architect', soldiers: 'security', purge: 'overseer', casualty: 'mission', reward: 'mission', stabilize: 'hole', laser: 'hole', power: 'grid', penalty: 'aether' };
  const stepCzar = s => s.k === 'approve' ? (s.what === 'tech' ? 'aether' : 'grid') : STEP_CZAR[s.k];
  const ITEM = k => X.items[k].icon;
  const me = () => U.st.player;
  const mine = s => s && s.who === me();

  // ---------- the map ----------
  const cv = $('cv'), g = cv.getContext('2d');
  let L = null, dpr = 1;
  function resize() {
    const r = $('stage').getBoundingClientRect(); dpr = Math.min(2, G.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    L = Art.layout(Math.round(r.width), Math.round(r.height)); Art._key = null; Art.dpr = dpr;
    renderMarks();
  }
  function frameState(t, st) {
    const glassed = {}, moods = {};
    for (const p of X.places) { const m = C.mood(st, p.id); moods[p.id] = m; glassed[p.id] = m === 'glassed'; }
    const ob = st.world.overbuild, W = st.world;
    const terra = ob.struck ? 0.6 : ob.announced ? Math.min(1, (W.t - ob.announceAt) / (ob.strikeAt - ob.announceAt)) : 0;
    const facColors = {}; for (const f of FACS) facColors[f] = col(f);
    const frozen = {}; for (const f of FACS) frozen[f] = C.frozen(st, f);
    return { time: t, depth: st.hole.depth, glassed, moods, aether: st.aether, terra, facColors, frozen,
      buildings: st.buildings.map(b => ({ on: C.bOn(st, b), ctl: C.controller(st, b) })), walkers: U.walkers, laser: U.laser, flash: U.flash };
  }
  let lastT = 0;
  function loop(ts) {
    const dt = Math.min(100, ts - (lastT || ts)); lastT = ts;
    if (U.st && $('title').style.display === 'none' && L && L.W > 0) {
      U.laser = Math.max(0, U.laser - dt / 1600); U.flash = Math.max(0, U.flash - dt / 1400);
      U.walkers = U.walkers.filter(w => ts / 1000 - w.t0 < w.dur + 0.6);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); Art.dpr = dpr; Art.frame(g, L, frameState(ts / 1000, U.st));
    } else drawTitle(ts / 1000);
    requestAnimationFrame(loop);
  }
  // where a mission's marker sits: on its site; in the Hole, beside the shaft (two at one level go either side)
  function markPos(m, i, all) {
    const d = C.mdef(m.def), p = L.sites[d.site];
    if (/^hole/.test(d.site)) {
      const same = all.filter(x => C.mdef(x.def).site === d.site), k = same.indexOf(m);
      const side = same.length > 1 ? (k === 0 ? -1 : 1) : (C.levelOf(d.site) % 2 ? -1 : 1);
      return { x: L.cx + side * (L.shaftW / 2 + 40 * Math.min(1.3, L.s)), y: p.y };
    }
    const same = all.filter(x => C.mdef(x.def).site === d.site), k = same.indexOf(m);
    return { x: p.x + (same.length > 1 ? (k === 0 ? -30 : 30) : 0), y: L.ground - 24 * Math.min(1.3, L.s) };
  }
  function renderMarks() {
    const box = $('marks'); if (!U.st || !L) { box.innerHTML = ''; return; }
    const st = U.st, all = FACS.map(f => st.slots[f]).filter(Boolean).map(i => st.missions[i]);
    const placing = mine(st.step) && st.step.k === 'place';
    // ANGEL's forecast, bottom right of the map
    const fc = st.planet.forecast, card = fc && fc.card ? X.planet.cards.find(c => c.id === fc.card) : null;
    U.foreText = card ? card.name + (card.mood === 'fight' ? ' ⚠' : card.mood === 'help' ? ' ✦' : '') : 'calm';
    let h = '';
    // site names along the sky line
    const surf = X.places.filter(p => p.kind === 'surface').map(p => p.id).concat(['colony']).sort((a, b) => (a === 'colony' ? L.cx : L.sites[a].x) - (b === 'colony' ? L.cx : L.sites[b].x));
    for (const p of X.places) if (p.kind === 'surface') {
      const up = (surf.indexOf(p.id) % 2) * 22;
      const m = C.mood(st, p.id), cls = m === 'generous' ? 'm' : m === 'hostile' ? 'h' : m === 'closed' ? 'x' : m === 'glassed' ? 'g' : '';
      const tag = m === 'generous' ? ' ✦' : m === 'hostile' ? ' ⚠' : m === 'closed' ? ' (shut)' : m === 'glassed' ? ' (glass)' : '';
      const x = Math.min(L.W - 34, Math.max(34, L.sites[p.id].x));
      h += `<div class="lbl ${cls}" style="left:${x}px;top:${Math.max(4, L.ground - 86 * Math.min(1.3, L.s) - up)}px">${esc(p.short || p.name)}${tag}</div>`;
    }
    for (const l of L.levels) { const m = C.mood(st, 'hole' + l.i); if (l.i <= st.hole.depth && (m === 'generous' || m === 'hostile')) h += `<div class="lbl ${m === 'generous' ? 'm' : 'h'}" style="left:${L.W - 44}px;top:${l.y - 9}px">${m === 'generous' ? '✦ rich' : '⚠ hostile'}</div>`; }
    for (const m of all) {
      const p = markPos(m, 0, all), d = C.mdef(m.def), t = C.threatShown(st, m), cr = C.crew(st, m), closed = C.openMissions(st).indexOf(m) < 0;
      const n = cr.civs.length + cr.soldiers;
      h += `<button class="mk${U.selM === m.iid ? ' sel' : ''}${placing && !U.selM && !closed ? ' hint' : ''}${closed ? ' closed' : ''}" data-m="${m.iid}" style="left:${Math.min(L.W - 30, Math.max(30, p.x))}px;top:${p.y}px;border-color:${col(m.fac)}" aria-label="${esc(d.name)}">
        <b>${t.deep ? '? ' : ''}${t.lo}–${t.hi}</b><small>${esc(X.specs[d.req.engineer].icon)} ${esc(fn(m.fac))}</small>${n ? `<span class="ppl">${n}</span>` : ''}</button>`;
    }
    if (box._h === h) return; // nothing changed: keep the same buttons, so a tap in flight still lands
    box._h = h; box.innerHTML = h;
    for (const b of box.querySelectorAll('[data-m]')) b.onclick = () => { selectMission(b.dataset.m); };
    const mks = [...box.querySelectorAll('.mk')], isHole = b => /^hole/.test(C.mdef(st.missions[b.dataset.m].def).site);
    spread(mks.filter(b => !isHole(b))); for (const b of mks.filter(isHole)) spread([b]);
  }
  // markers never sit on each other: push neighbours apart along the surface, and drop to a second row if needed
  function spread(els) {
    for (const el of els) { const w = el.offsetWidth, x = parseFloat(el.style.left); el.style.left = Math.min(L.W - w / 2 - 3, Math.max(w / 2 + 3, x)) + 'px'; }
    if (els.length < 2) return;
    const it = els.map(el => ({ el, x: parseFloat(el.style.left), w: el.offsetWidth, y: parseFloat(el.style.top) })).sort((a, b) => a.x - b.x);
    const fit = row => {
      for (let i = 1; i < row.length; i++) row[i].x = Math.max(row[i].x, row[i - 1].x + (row[i - 1].w + row[i].w) / 2 + 4);
      const R = L.W - 4; if (row.length) row[row.length - 1].x = Math.min(row[row.length - 1].x, R - row[row.length - 1].w / 2);
      for (let i = row.length - 2; i >= 0; i--) row[i].x = Math.min(row[i].x, row[i + 1].x - (row[i].w + row[i + 1].w) / 2 - 4);
      return row.every(a => a.x - a.w / 2 >= 3);
    };
    if (!fit(it)) {
      const a = it.filter((_, i) => i % 2 === 0), b = it.filter((_, i) => i % 2 === 1);
      for (const x of it) x.x = parseFloat(x.el.style.left);
      fit(a); fit(b); for (const x of b) x.y += 50;
    }
    for (const x of it) { x.el.style.left = x.x + 'px'; x.el.style.top = x.y + 'px'; }
  }
  function selectMission(iid) {
    U.selM = U.selM === iid ? null : iid; Snd.play('tap');
    const st = U.st;
    if (U.selM && mine(st.step) && st.step.k === 'place' && !U.pick.units.length && !U.pick.soldiers && !U.pick.garrison) suggest(st.missions[U.selM]);
    render();
  }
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
    U.pick = pick;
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
      return `<button class="fc${f === me() ? ' you' : ''}" data-f="${f}" style="color:${col(f)}"><span class="n">${f === me() ? '★ ' : ''}${esc(fn(f))}</span><span class="v" style="color:var(--ink)">${st.f[f].inf}</span><span class="z">${seats || '·'}</span>${who === f ? '<i class="turn"></i>' : ''}</button>`;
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
    const who = s && s.who;
    $('nowPh').innerHTML = `<b>${esc(st.over ? 'The colony is done' : PHASE[st.phase])}</b>${who ? `<span class="who" style="background:${col(who)}">${who === me() ? 'You' : esc(fn(who))}</span>` : ''}<span class="fore">${innerWidth < 500 ? 'Forecast' : 'ANGEL forecasts'}: <b>${esc(U.foreText || 'calm')}</b></span>`;
    $('nowLast').textContent = U.last ? U.last.text : '';
    $('supV').innerHTML = `<span>Supply</span><span>${ITEM('food')} <b>${S.food}</b></span><span>${ITEM('scrap')} <b>${S.scrap}</b></span><span>${ITEM('ore')} <b>${S.ore}</b></span><span>${ITEM('energy')} <b>${S.energy}</b></span><span>${ITEM('refined')} <b>${S.refined}</b></span><span>🛡 <b>${st.garrison}</b></span>`;
  }
  function render() {
    if (!U.st) return;
    const s0 = U.st.step, gk0 = s0 && guideKey(s0), guiding = U.guide && gk0 && X.guide[gk0] && !U.guide.seen[gk0];
    document.getElementById('app').className = mine(s0) ? (s0.k === 'place' ? 'plc' : 'dec') : guiding ? 'dec' : '';
    renderTop(); renderMarks(); renderNow(); renderBody();
  }
  const guideNote = (k, waitBtn) => `<div class="guide">${esc(X.guide[k].replace('{you}', FX[me()].name).replace('{czar}', ''))}${waitBtn ? '<div><button class="btn" id="gNext">Next</button></div>' : ''}</div>`;
  function guideKey(s) { return s.k === 'approve' ? null : s.k === 'soldiers' ? null : s.k === 'casualty' || s.k === 'reward' ? null : s.k; }
  function renderBody() {
    const st = U.st, s = st.step, body = $('pbody'); let h = '';
    if (!s || st.over) { body.innerHTML = ''; return; }
    const gk = guideKey(s), showGuide = U.guide && gk && X.guide[gk] && !U.guide.seen[gk];
    if (mine(s)) {
      if (showGuide) h += guideNote(gk, false);
      h += decisionHTML(s);
      body.innerHTML = h; wireDecision(s);
      if (showGuide) U.guide.seen[gk] = true;
      return;
    }
    if (showGuide) h += guideNote(gk, true);
    h += `<p class="muted">${waitingText(s)}</p>`;
    if (U.selM && st.missions[U.selM]) h += missionCard(st.missions[U.selM], null);
    else if (s.k === 'place') h += `<p class="small muted">Tap a mission on the map to see who is on it and what it needs.</p>`;
    body.innerHTML = h;
    if ($('gNext')) $('gNext').onclick = () => { U.guide.seen[gk] = true; U.guide.hold = false; render(); pump(); };
    wireCommon(body);
  }
  function wireCommon(root) { for (const b of root.querySelectorAll('[data-close]')) b.onclick = () => { U.selM = null; render(); }; }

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
      case 'works': return head('You are the Cryo-Warden: the rest go to Public Works', `${s.left.length} left over. Food Plants give +1 food each and Ship Salvage +1 scrap each, into the Public Supply. Training makes each one a garrison soldier.`) +
        `<div class="grid">${opt({ type: 'works', plan: 'food' }, 'All to the Food Plants', '+1 food each')}${opt({ type: 'works', plan: 'salvage' }, 'All to Ship Salvage', '+1 scrap each')}${opt({ type: 'works', plan: 'training' }, 'All to Military Training', 'each becomes a garrison soldier')}${opt({ type: 'works', plan: 'split' }, 'Split them', 'food, scrap, training in turn')}</div>`;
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
    if (!m) h += `<div class="sec"><h3>Your turn: send people out</h3><p class="small"><b>Tap a glowing mission on the map.</b> Then pick who goes. One group to one place a turn; then the others take theirs.</p></div>`;
    else {
      const d = C.mdef(m.def), cr = C.crew(st, m), t = C.threatShown(st, m);
      const addE = P.units.some(id => st.col[id].role === 'engineer' && st.col[id].spec === d.req.engineer);
      const S2 = cr.soldiers + P.soldiers + P.garrison, C2 = cr.civs.length + P.units.length, E2 = cr.met.engineer || addE;
      const ok = S2 >= d.req.soldiers || C2 >= d.req.civilians || E2;
      const tick = b => b ? '<b class="y" style="color:var(--ok)">✓</b>' : '<span class="muted">○</span>';
      h += `<div class="mcard" style="--c:${col(m.fac)};padding:7px 10px;margin-bottom:8px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><h3>${esc(d.name)}</h3><span class="small muted">${esc(fn(m.fac))}'s slot</span></div>
        <p class="small" style="margin:3px 0">Needs any one: ${tick(S2 >= d.req.soldiers)} soldiers ${S2}/${d.req.soldiers} · ${tick(C2 >= d.req.civilians)} civilians ${C2}/${d.req.civilians} · ${tick(E2)} ${esc(X.specs[d.req.engineer].icon)} ${esc(X.specs[d.req.engineer].short)}</p>
        <p class="small" style="margin:3px 0">Threat <b>${t.deep ? 'about ' : ''}${t.lo}–${t.hi}</b>, your soldiers' dice: <b>${S2}</b> · ${ok ? '<b style="color:var(--ok)">it would succeed</b>' : '<b style="color:#ffb4a0">not enough yet</b>'}</p></div>`;
      h += `<button class="btn go big" id="sendBtn" ${n ? '' : 'disabled'}>${n ? `Send ${n} to ${esc(d.name)}` : 'Pick people below first'}</button>`;
    }
    h += `<div class="sec" style="margin-top:10px"><h3>Your people</h3>${hand.length ? `<div class="chips">${hand.map(c => colChip(c, P.units.indexOf(c.id) >= 0, `data-u="${c.id}"`)).join('')}</div>` : '<p class="small muted">Nobody in hand.</p>'}
      <div class="step" style="margin-top:8px"><span style="flex:1">Soldiers: <b>${P.soldiers}</b> of ${F.soldiers}</span><button class="btn" data-sd="-1" aria-label="One soldier fewer">−</button><button class="btn" data-sd="1" aria-label="One soldier more">+</button></div>
      ${sc && st.garrison ? `<div class="step" style="margin-top:6px"><span style="flex:1">Garrison (you are Security): <b>${P.garrison}</b> of ${st.garrison}</span><button class="btn" data-gd="-1" aria-label="One fewer">−</button><button class="btn" data-gd="1" aria-label="One more">+</button></div>` : ''}</div>
      <div class="row"><button class="btn ghost" id="passBtn">Hold the rest back (pass)</button>${m ? '<button class="btn ghost" id="moreBtn">Mission details</button>' : ''}</div>`;
    return h;
  }
  function wireDecision(s) {
    const body = $('pbody');
    for (const b of body.querySelectorAll('[data-a]')) b.onclick = () => act(JSON.parse(b.dataset.a));
    for (const b of body.querySelectorAll('[data-eng]')) b.onclick = () => { U.postEng = b.dataset.eng; render(); };
    for (const b of body.querySelectorAll('[data-u]')) b.onclick = () => { const i = U.pick.units.indexOf(b.dataset.u); if (i >= 0) U.pick.units.splice(i, 1); else U.pick.units.push(b.dataset.u); Snd.play('tap'); render(); };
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
    if (a.type === 'send' || a.type === 'pass') { U.pick = { units: [], soldiers: 0, garrison: 0 }; U.selM = null; }
    Snd.play('tap');
    take(s2);
  }
  function take(s2) {
    const before = U.st.nlog;
    U.st = s2;
    const fresh = s2.log.filter(l => l.n >= before);
    if (fresh.length) U.last = fresh[fresh.length - 1];
    handleFx(s2.fx);
    saveNow();
    render(); pump();
  }
  function flashLast(t) { U.last = { text: t }; renderNow(); }
  const beat = () => U.fast ? 320 : 950;
  function pump() {
    clearTimeout(U.timer);
    if (!U.st || U.ended || U.modal) return;
    if (U.st.over) { endGame(); return; }
    const s = U.st.step; if (!s) return;
    if (s.who === me()) return;
    const gk = guideKey(s);
    if (U.guide && gk && X.guide[gk] && !U.guide.seen[gk]) return; // the guided round waits for Next
    U.timer = setTimeout(() => {
      if (U.modal || !U.st || U.st.step !== s) return;
      const a = C.botAction(U.st, s.who);
      const s2 = C.apply(U.st, s.who, a);
      if (s2.lastRefused) { console.warn('bot refused', a, s2.lastRefused); return; }
      take(s2);
    }, s.k === 'place' ? beat() : beat() * 0.8);
  }

  // ---------- effects: walkers, the laser, and the cards (one at a time) ----------
  function handleFx(list) {
    const st = U.st, t = performance.now() / 1000;
    for (const e of list) {
      if (e.fx === 'send' && L) {
        const m = st.missions[e.iid]; if (!m) continue;
        const all = FACS.map(f => st.slots[f]).filter(Boolean).map(i => st.missions[i]);
        const to = markPos(m, 0, all), hole = /^hole/.test(C.mdef(m.def).site);
        const n = Math.min(8, e.units.length + e.soldiers + e.garrison);
        for (let i = 0; i < n; i++) U.walkers.push({ t0: t + i * 0.18, dur: 1.6, to, hole, col: col(e.fac), dx: (i % 3 - 1) * 6 });
        Snd.play('tap');
      }
      if (e.fx === 'laser') { U.laser = 1; Snd.play('worm'); }
      if (e.fx === 'roll') queue({ kind: 'roll', e });
      if (e.fx === 'raid') queue({ kind: 'raid', e });
      if (e.fx === 'removal') { queue({ kind: 'removal', e }); Snd.play('schism'); }
      if (e.fx === 'disaster') { U.flash = 1; queue({ kind: 'disaster', e }); Snd.play('over'); }
      if (e.fx === 'planet') queue({ kind: 'planet', e });
      if (e.fx === 'overbuild-announce') queue({ kind: 'text', cls: 'over', title: 'The terraformers have published a schedule', text: `The surface will shift in ${e.rounds} rounds. Nothing can stop it. Which site it takes: ANGEL says it is under review.` });
      if (e.fx === 'overbuild-reveal') queue({ kind: 'text', cls: 'over', title: 'Sites confirmed', text: e.site === 'colony' ? 'The shift will cut through the colony itself. It lands at the end of next round.' : `The shift will take the ${C.place(e.site).name}. It lands at the end of next round. Anyone sent there will be pulled back; the site will be glass.` });
      if (e.fx === 'overbuild') { U.flash = 1; queue({ kind: 'text', cls: 'over', title: st.world.overbuild.name, text: e.site === 'colony' ? 'The terraformers cut through the colony. A building is gone.' : `The ${C.place(e.site).name} is under glass, for good. The Crown loses a territory in the stack.` }); Snd.play('over'); }
      if (e.fx === 'declassify') { queue({ kind: 'declassify', record: e.record }); Snd.play('reveal'); }
      if (e.fx === 'creed') queue({ kind: 'text', cls: 'good', title: 'A new creed', text: `${FX[e.fac].name}'s schism in the stack is over. A new creed, ${e.name}, has crystallized. ${fn(e.fac)} gains +${X.world.derivedInfluence} influence, and their colonists will now wake believing it. Who they will serve may change.` });
      if (e.fx === 'round' && U.guide && e.round >= 2) { queue({ kind: 'text', cls: 'good', title: 'Round 1 done', text: X.guide.end }); U.guide = null; try { localStorage.setItem('cn:guide', 'done'); } catch (er) { /* blocked */ } }
    }
  }
  function queue(m) { U.mq.push(m); if (!U.modal) nextModal(); }
  function nextModal() {
    const m = U.mq.shift();
    if (!m) { U.modal = null; $('modal').classList.remove('on'); render(); pump(); return; }
    U.modal = m; $('modal').classList.add('on'); clearTimeout(U.timer);
    const box = $('mbox'); box.className = 'mbox ' + (m.cls || '');
    if (m.kind === 'roll' || m.kind === 'raid') return rollModal(m);
    if (m.kind === 'removal') {
      const e = m.e, z = C.czarDef(e.czar), you = e.from === me(), got = e.to === me();
      box.className = 'mbox bad';
      box.innerHTML = `<h2>${z.icon} ${you ? 'You lose' : esc(fn(e.from)) + ' loses'} the ${esc(z.name)} seat</h2><p>${esc(e.reason.charAt(0).toUpperCase() + e.reason.slice(1))}</p><p class="small muted">The rule: ${esc(z.removal)}</p><p><b>${got ? 'The seat passes to you.' : `The seat passes to ${esc(fn(e.to))}.`}</b> ${esc(fn(e.from))} loses ${-X.influence.removed} influence.</p>${got ? `<p class="small">${esc(z.power)}</p>` : ''}<div class="mbtns"><button class="btn go" id="mOk">Continue</button></div>`;
    } else if (m.kind === 'disaster') {
      box.className = 'mbox dis';
      box.innerHTML = `<h2>${esc(m.e.name)}</h2><p>${esc(m.e.text)}</p>${m.e.at ? `<p class="small muted">The Aether reached ${m.e.at}. Every 10 brings a disaster; at ${X.aether.collapseAt} the planet rejects the colony.</p>` : ''}${m.e.at ? `<p class="small">${esc(fn(C.czar(U.st, 'aether')))}, the Aether Regulator, now decides who pays.</p>` : ''}<div class="mbtns"><button class="btn go" id="mOk">Continue</button></div>`;
    } else if (m.kind === 'planet') {
      const card = X.planet.cards.find(c => c.id === m.e.card);
      box.className = 'mbox ' + (card.mood === 'fight' ? 'bad' : card.mood === 'help' ? 'good' : '');
      const gk = U.guide && !U.guide.seen.planet ? (U.guide.seen.planet = true, `<div class="guide">${esc(X.guide.planet)}</div>`) : '';
      box.innerHTML = `${gk}<p class="small muted" style="margin:0">${card.mood === 'fight' ? 'The planet fights back' : card.mood === 'help' ? 'The planet gives' : 'The planet is quiet'}</p><h2>${esc(card.name)}</h2><p>${esc(card.text)}</p><div class="mbtns"><button class="btn go" id="mOk">Continue</button></div>`;
    } else if (m.kind === 'declassify') {
      const r = U.st.tsp.find(x => x.id === m.record); if (!r) return nextModal();
      box.className = 'mbox angel';
      const did = r.decisions.length ? `While it was withheld, you sent people out ${r.decisions.length} time${r.decisions.length > 1 ? 's' : ''}: ${r.decisions.slice(0, 5).map(d => `${d.n} to ${d.mission} (round ${d.round})`).join('; ')}${r.decisions.length > 5 ? '…' : ''}.` : 'While it was withheld, you sent nobody out.';
      box.innerHTML = `<h2>ANGEL declassified a record</h2><p>In round ${r.round}, it told you: “${esc(r.shown)}”</p><p><b>${esc(r.withheld)}</b></p><p>${esc(did)}</p>${r.outcome ? `<p class="muted">${esc(r.outcome)}</p>` : ''}<p class="small muted">ANGEL's reason: ${esc(r.why)}</p><div class="mbtns"><button class="btn go" id="mOk">Continue</button></div>`;
    } else if (m.kind === 'text') {
      box.innerHTML = `<h2>${esc(m.title)}</h2><p>${esc(m.text)}</p><div class="mbtns"><button class="btn go" id="mOk">${esc(m.ok || 'Continue')}</button></div>`;
    } else if (m.kind === 'html') { box.innerHTML = m.html; for (const [id, f] of Object.entries(m.on || {})) { const el = $(id); if (el) el.onclick = f; } return; }
    $('mOk').onclick = closeModal;
  }
  function closeModal() { nextModal(); }
  U.closeModal = closeModal;
  function rollModal(m) {
    const e = m.e, st = U.st, box = $('mbox');
    const raid = m.kind === 'raid', d = raid ? null : C.mdef(e.def);
    box.className = 'mbox';
    const gk = !raid && U.guide && !U.guide.seen.roll ? (U.guide.seen.roll = true, `<div class="guide">${esc(X.guide.roll)}</div>`) : '';
    const sideC = raid ? '#a9b4bd' : '#e9e2cf';
    box.innerHTML = `${gk}<h2>${raid ? 'Ice worms at the colony' : esc(d.name)}</h2>${raid ? '' : `<p class="small muted">${esc(C.place(d.site).name)} · ${esc(fn(e.slot))}'s slot · ${e.civs} civilian${e.civs === 1 ? '' : 's'}, ${e.soldiers} soldier${e.soldiers === 1 ? '' : 's'}</p>`}
      <p class="small" style="margin-bottom:0">${raid ? 'The worms' : `Threat, rolled by ${esc(fn(C.czar(st, 'hole')))} (Hole Czar)`}:</p>
      <div class="dice">${e.threatDice.map(v => `<span class="die t roll" data-v="${v}">?</span>`).join('')}<span class="dsum">+${e.plus}${!raid && e.mods ? (e.mods > 0 ? ' +' + e.mods : ' −' + -e.mods) : ''} = <span id="tSum">?</span></span></div>
      <p class="small" style="margin-bottom:0">${raid ? 'The garrison' : 'The soldiers'} (${e.soldierDice.length} ${e.soldierDice.length === 1 ? 'die' : 'dice'}):</p>
      <div class="dice">${e.soldierDice.length ? e.soldierDice.map(v => `<span class="die roll" style="background:${sideC}" data-v="${v}">?</span>`).join('') : '<span class="muted small">No soldiers went.</span>'}<span class="dsum">= <span id="sSum">?</span></span></div>
      <div id="verdict"></div><div class="mbtns"><button class="btn go" id="mOk" disabled>Rolling…</button></div>`;
    Snd.play('tick');
    const dice = box.querySelectorAll('.die.roll');
    let n = 0; const iv = setInterval(() => { for (const x of dice) x.textContent = 1 + ((n * 7 + x.dataset.v * 3 + [...dice].indexOf(x)) % 6); n++; }, 70);
    setTimeout(() => {
      clearInterval(iv);
      for (const x of dice) { x.textContent = x.dataset.v; x.classList.remove('roll'); }
      $('tSum').textContent = e.threat; $('sSum').textContent = e.sroll;
      let v;
      if (raid) v = e.won ? '<div class="verdict ok">The garrison drives them off.</div>' : '<div class="verdict bad">They break in: the garrison falls and a building is wrecked.</div>';
      else {
        const out = e.outcome === 'clear' ? 'The soldiers beat the threat: nobody is hurt.' : e.outcome === 'tie' ? 'A tie: the soldiers fall, but the civilians get through.' : `The soldiers ${e.soldiers ? 'fall' : 'were not there'}, and the civilians are attacked${e.need ? `: ${e.need} hurt` : ''}.`;
        const met = Object.keys(e.met).filter(k => e.met[k]).map(k => ({ soldiers: 'enough soldiers', civilians: 'enough civilians', engineer: 'the right engineer' }[k]));
        v = `<div class="verdict ${e.outcome === 'clear' ? 'ok' : e.outcome === 'tie' ? 'mid' : 'bad'}">${out}</div><div class="verdict ${e.success ? 'ok' : 'bad'}">${e.success ? `Success: ${met.join(' and ')}.${e.need ? ' The hurt go to the hospital.' : ''}` : `Failed: no need was met.${e.need ? ' The hurt are lost.' : ''} The slot goes dark next round, and the Hole shudders.`}</div>`;
      }
      $('verdict').innerHTML = v; $('mOk').disabled = false; $('mOk').textContent = 'Continue';
      Snd.play(e.success || e.won ? 'reveal' : 'schism');
    }, U.fast ? 350 : 900);
    $('mOk').onclick = closeModal;
  }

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
      <p class="small">Public Works: ${st.works.food} at the Food Plants, ${st.works.salvage} at Ship Salvage. Garrison: ${st.garrison} soldiers.</p>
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
      <button class="btn opt" id="mFast"><span class="t">Fast bots: ${U.fast ? 'on' : 'off'}</span><span class="c">Tap to switch</span></button>
      <button class="btn opt" id="mSnd"><span class="t">Sound: ${Snd.on ? 'on' : 'off'}</span></button>
      <button class="btn opt" id="mQuit"><span class="t">Save and quit</span><span class="c">Continue later from the title screen</span></button></div>`,
      on: { mRes: closeModal, mHow: () => { closeModal(); howTo(); }, mInf: () => { closeModal(); influenceSheet(me()); }, mStack: () => { closeModal(); stackSheet(); }, mLog: () => { closeModal(); logSheet(); },
        mFast: () => { U.fast = !U.fast; try { localStorage.setItem('cn:fast', U.fast ? '1' : '0'); } catch (e) { /* blocked */ } closeModal(); menu(); }, mSnd: () => { Snd.set(!Snd.on); closeModal(); menu(); }, mQuit: () => { U.mq = []; closeModal(); saveNow(); toTitle(); } } });
  }
  $('menuBtn').onclick = () => { if (U.st) menu(); };

  // ---------- saving ----------
  function saveInfo() { const st = U.st; return { label: `CryoNation · round ${st.round}`, detail: `${FX[me()].name}, ${st.f[me()].inf} influence · ${C.score(st)[0].fac === me() ? 'leading' : fn(C.score(st)[0].fac) + ' leads'}` }; }
  function payload() { return U.st && !U.st.over && !U.ended ? { st: U.st, guide: U.guide } : null; }
  function saveNow() { const p = payload(); if (p && GS) GS.saveLocal(p, saveInfo()); }
  U.saveNow = saveNow;
  if (GS) { GS.whoMoves = () => []; GS.autosave(payload, () => saveInfo(), 10000); }

  // ---------- start, continue, end ----------
  function toTitle() { clearTimeout(U.timer); U.st = null; U.ended = false; U.mq = []; U.modal = null; $('modal').classList.remove('on'); $('title').style.display = 'flex'; if (U.card) U.card.render(); }
  function start(st, opts) {
    opts = opts || {};
    U.st = st; U.ended = false; U.mq = []; U.modal = null; U.selM = null; U.pick = { units: [], soldiers: 0, garrison: 0 }; U.walkers = [];
    U.last = st.log[st.log.length - 1] || null;
    $('modal').classList.remove('on'); $('title').style.display = 'none';
    let seen = false; try { seen = localStorage.getItem('cn:guide') === 'done'; } catch (e) { /* blocked */ }
    U.guide = opts.guide !== undefined ? opts.guide : (opts.fresh && !seen && !TEST ? { seen: {} } : null);
    requestAnimationFrame(() => { resize(); render(); });
    if (opts.fresh && U.guide) queue({ kind: 'text', cls: 'good', title: `You are ${FX[me()].name}`, text: `${X.guide.start.replace('{you}', FX[me()].name)} ${FX[me()].blurb} This first round, a note explains each step as it comes.`, ok: 'Begin round 1' });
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
      <p class="small">${S.missionsOk} missions succeeded and ${S.missionsFail} failed. ${S.hurt} hurt, ${S.killed} lost. ${S.disasters} disaster${S.disasters === 1 ? '' : 's'}; the planet fought back ${S.planetFights} times and gave ${S.planetHelps}. ${S.removals} Czar${S.removals === 1 ? '' : 's'} removed. The Hole reached ${st.hole.depth} levels.</p>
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

  // ---------- the title: the same planet, with nobody on it yet ----------
  const tcv = $('titleCv'), tg = tcv.getContext('2d');
  let TL = null;
  const titleState = { depth: 3, glassed: {}, moods: { vents: 'generous', caves: 'hostile' }, aether: 18, terra: 0.3, facColors: { crown: '#e0bd6a', midsole: '#6fc3b4', warrens: '#d98a55', abyss: '#a996e0' }, frozen: {}, buildings: [{ on: true, ctl: 'crown' }, { on: true, ctl: 'midsole' }, { on: true, ctl: 'warrens' }, { on: false, ctl: null }, { on: true, ctl: 'abyss' }], walkers: [], laser: 0, flash: 0 };
  function drawTitle(t) {
    if ($('title').style.display === 'none') return;
    const r = tcv.getBoundingClientRect(), d = Math.min(2, G.devicePixelRatio || 1);
    const H = Math.round(r.height * (G.__coverFull ? 1 : r.width < 700 && r.height > r.width ? 0.62 : 0.9));
    if (!TL || TL.W !== Math.round(r.width) || TL.H !== H) { tcv.width = r.width * d; tcv.height = r.height * d; TL = Art.layout(Math.round(r.width), H); Art._key = null; }
    tg.setTransform(d, 0, 0, d, 0, 0); Art.dpr = d;
    tg.fillStyle = '#0b0f12'; tg.fillRect(0, 0, r.width, r.height);
    if (!titleState.walkers.length || t - titleState.walkers[0].t0 > 4) titleState.walkers = [0, 1, 2, 3].map(i => ({ t0: t + i * 0.5, dur: 3.2, to: i % 2 ? { x: TL.sites.vents.x, y: TL.ground } : { x: TL.cx + 50, y: TL.levels[1].y }, hole: !(i % 2), col: ['#e0bd6a', '#6fc3b4', '#d98a55', '#a996e0'][i] }));
    Art.frame(tg, TL, Object.assign({}, titleState, { time: t }));
  }

  // ---------- go ----------
  addEventListener('resize', () => { if (U.st) { resize(); render(); } });
  if (G.ResizeObserver) new ResizeObserver(() => { if (U.st) { resize(); } }).observe($('stage'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  requestAnimationFrame(loop);
  if (qs.get('resume') === '1' && GS) { const sv = GS.loadLocal(); if (sv) resume(sv); }
})(window);
