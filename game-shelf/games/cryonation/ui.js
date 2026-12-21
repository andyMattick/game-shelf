/* CryoNation: the screen. Your 6x6 grid is the main screen: buildings sit on their tiles with their crews, and pay
 * out on the tile every round. Around it: HALCYON (the ship's AI) and its voice, your four tracks and AI meter, the
 * planet's threats board, the Czars, the shared pot, the colony's Trust-Doubt seesaw and the law in force. Below: your
 * crew and the three rival leaders' grids, small but readable. Missions run on the shared planet map (map.js).
 * The screen only reads the state and sends actions through CG.apply; bots take their steps one beat at a time, and
 * st.ev is played back as beats (numbers ticking up, dice, strikes, the AI's lines). */
(function (G) {
  'use strict';
  const CG = G.CG, X = G.CG_DATA, B = X.buildings, TR = X.TR, CM = G.ColonyMap, Snd = G.CGSound, GS = G.GameSave;
  const N = X.game.grid, SEATS = CG.SEATS;
  const $ = id => document.getElementById(id);
  const moodLabel = d => { const v = X.doubt.max / 2 - d; return v > 0 ? 'Trust +' + v : v < 0 ? 'Doubt −' + (-v) : 'the middle'; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const qs = new URLSearchParams(location.search);
  const TEST = qs.get('test') === '1';
  const now = () => performance.now() / 1000;
  const onShelf = /\/games\//.test(location.pathname);
  const LINE_COL = { o2: '#8fd0ff', energy: '#f5d061', food: '#9fd88f', metal: '#c4cad2', waste: '#d9a273' };
  const RES4 = ['o2', 'food', 'energy', 'metal'];
  const U = G.__cg = { notes: [], st: null, ended: false, mq: [], modal: null, beats: [], beatUntil: 0, speed: 1, plan: {}, planKey: null, selC: null, bsel: null, rot: 0, hover: null, tap: null,
    guide: null, tab: 'do', map: false, botAt: 0, aiN: 0, disp: {}, pbSel: null, out: {}, dice: [], trk: {}, needRender: false };
  try { const sp = +localStorage.getItem('cg:speed'); U.speed = [1, 2, 4].indexOf(sp) >= 0 ? sp : 1; U.fastBots = localStorage.getItem('cg:fast') === 'on'; } catch (e) { /* storage blocked */ }
  const pace = () => U.speed * (U.fastBots ? 2.5 : 1); // Fast bots shortens every beat of the rivals' turns
  if (TEST) U.speed = 4;
  const me = () => U.st.player;
  const P = s => U.st.P[s];
  const lead = s => P(s).lead ? X.leaders[P(s).lead] : null;
  const seatCol = s => s === me() ? '#e0bd6a' : X.tracks[lead(s).lean].color;
  const nm = s => s === me() ? 'You' : P(s).name;
  const poss = s => s === me() ? 'your' : P(s).name + '\'s';
  const nmL = s => s === me() ? 'you' : P(s).name;
  const phone = () => G.innerWidth <= 760;
  const trI = k => `<b style="color:${X.tracks[k].color}">${X.tracks[k].icon} ${X.tracks[k].name}</b>`;
  const resI = (k, n) => `<span style="color:${X.res[k].color}">${n == null ? '' : n + ' '}${X.res[k].icon}</span>`;
  const costTxt = c => Object.keys(c || {}).filter(k => c[k]).map(k => `${c[k]} ${X.res[k].short}`).join(', ') || 'nothing';
  const rewTxt = c => Object.keys(c || {}).filter(k => c[k]).map(k => `+${c[k]} ${X.res[k].short}`).join(', ');
  const zoneName = z => CG.ZNAME[z];
  const cdef = id => B[id];

  // ---------- the AI's voice ----------
  function warmth() {
    const st = U.st; if (!st) return 0;
    if (st.reckoned) return 3;
    return clamp((st.round >= 4 ? 1 : 0) + (st.round >= 8 ? 1 : 0) + (st.doubt >= 9 ? 1 : 0) + (st.doubt >= 11 ? 1 : 0) - (st.doubt <= 2 ? 1 : 0), 0, 3);
  }
  function aiSay(kind, force) {
    const st = U.st; if (!st || (st.reckoned && !force)) return;
    const L = X.ai.lines[kind]; if (!L) return;
    const w = warmth(), set = L[Math.min(w, L.length - 1)];
    const line = set[(U.aiN++) % set.length].replace('{r}', st.round);
    setAi(line, w);
  }
  function setAi(line, w) {
    const el = $('aiLine'); if (!el) return;
    el.textContent = line; el.classList.remove('glitch'); void el.offsetWidth; if (w >= 2) el.classList.add('glitch');
    const f = $('aiFace'); f.classList.remove('talk'); void f.offsetWidth; f.classList.add('talk');
    U.aiLast = line; Snd.play('ai', w);
    const k = [1, 0.75, 0.45, 0.2][w];
    f.style.boxShadow = `0 0 ${8 + 14 * k}px rgba(242,194,122,${0.3 + 0.6 * k})`;
    f.style.filter = `saturate(${0.4 + k * 0.8})`;
    if (phone()) caption(`HALCYON: “${line}”`, 'ai');
  }

  // ---------- beats: one thing at a time on screen ----------
  function beat(d, fn) { U.beats.push({ d, fn }); }
  const busy = () => !!(U.modal || U.beats.length || now() < U.beatUntil);
  U.busy = busy;
  const touring = () => U.tourAt != null && U.tourAt >= 0 && U.tourAt < 99;
  function tickBeats() {
    if (U.modal || U.paused || touring()) return;
    let guard = 0;
    while (!U.modal && U.beats.length && now() >= U.beatUntil && guard++ < 50) {
      const b = U.beats.shift();
      try { if (b.fn) b.fn(); } catch (e) { console.error(e); }
      U.beatUntil = now() + (b.d || 0) / pace();
      if (b.d) break;
    }
    if (!U.beats.length && U.sshow && !U.modal) { U.sshow = null; renderTop(); renderGrid(); }
    if (!busy() && U.needRender) { U.needRender = false; render(); }
  }
  function skipBeats() { const bs = U.beats; U.beats = []; U.beatUntil = 0; for (const b of bs) { try { if (b.fn && b.keep) b.fn(); } catch (e) { /* skip */ } } }
  let capT = 0;
  // the message stack at the foot of the board: the newest message, and the one before it fading above it (one
  // message per beat, never two drawn on top of each other)
  function caption(text, cls, secs) {
    const el = $('cap'), old = $('capOld');
    if (el.classList.contains('on') && el.innerHTML) {
      const o = document.createElement('div'); o.innerHTML = el.innerHTML; old.appendChild(o);
      while (old.children.length > (phone() ? 0 : 1)) old.firstChild.remove();
      setTimeout(() => { o.classList.add('gone'); setTimeout(() => o.remove(), 450); }, Math.max(900, 1800 / Math.sqrt(U.speed)));
    }
    el.innerHTML = text; el.className = 'on' + (cls ? ' ' + cls : ''); clearTimeout(capT);
    capT = setTimeout(() => el.classList.remove('on'), Math.max(1400, (secs || 2.6) * 1000 / Math.sqrt(U.speed)));
  }
  // the round's list of what happened to you, with why (Your standing, This round, the log)
  function note(r, h, rv) { U.notes.push({ r, h, rv: rv ? 1 : 0, t: now() }); if (U.notes.length > 400) U.notes.shift(); }
  const RESW = { metal: 'metal', rare: 'rare metal', art: 'artifact', goods: 'trade goods', food: 'food', o2: 'oxygen', energy: 'energy', bps: 'blueprint' };
  const STASHK = ['metal', 'rare', 'art', 'goods', 'bps', 'food', 'o2', 'energy'];
  const sgn = n => (n > 0 ? '+' : '−') + Math.abs(n);
  const trLine = (k, n, why) => `<b style="color:${X.tracks[k].color}">${sgn(n)} ${X.tracks[k].name}</b>: ${esc(why)}`;
  const resIco = k => k === 'bps' ? '📜' : X.res[k].icon, resCol = k => k === 'bps' ? '#e6d6a8' : X.res[k].color;
  const stLine = (k, n, why) => `<b style="color:${resCol(k)}">${sgn(n)} ${resIco(k)} ${RESW[k]}${Math.abs(n) > 1 && /t$|blueprint/.test(RESW[k]) ? 's' : ''}</b>: ${esc(why)}`;
  const stashNow = k => k === 'bps' ? P(me()).bps : (P(me()).stash[k] || 0);
  const stashShown = k => U.sshow && U.sshow[k] != null ? U.sshow[k] : stashNow(k);
  const ZS = ['NW', 'NE', 'SW', 'SE'];

  // ---------- modals ----------
  function modal(o) { U.mq.push(o); if (!U.modal) nextModal(); }
  function nextModal() {
    const o = U.mq.shift(); if (!o) { U.modal = null; $('modal').classList.remove('on'); render(); return; }
    U.modal = o;
    $('mbox').className = 'mbox' + (o.cls ? ' ' + o.cls : '');
    $('mbox').innerHTML = o.html + (o.btns === false ? '' : `<div class="mbtns">${(o.btns || [{ id: 'ok', t: o.ok || 'Continue', go: 1 }]).map(b => `<button class="btn${b.go ? ' go' : ''}" data-mb="${b.id}"${b.dis ? ' disabled' : ''}>${b.t}</button>`).join('')}</div>`);
    $('modal').classList.add('on');
    for (const b of $('mbox').querySelectorAll('[data-mb]')) b.onclick = () => { Snd.play('tap'); const id = b.dataset.mb; const cb = o.on && o.on[id]; closeModal(); if (cb) cb(); };
    if (o.mount) o.mount($('mbox'));
  }
  function closeModal() { U.modal = null; $('modal').classList.remove('on'); setTimeout(() => { if (!U.modal) nextModal(); }, 30); }
  $('modal').addEventListener('click', e => { if (e.target === $('modal') && U.modal && U.modal.dismiss) closeModal(); });

  // ---------- acting ----------
  function act(a) {
    const st = U.st; if (!st || !st.step || st.step.who !== me()) return false;
    const n = CG.apply(st, me(), a);
    if (n.lastRefused) { caption('✕ ' + esc(n.lastRefused.why), 'bad'); Snd.play('bad'); return false; }
    U.st = n; Snd.play('pick');
    play(n.ev);
    saveNow();
    render();
    return true;
  }
  function botStep() {
    const st = U.st; if (!st || st.over || !st.step || st.step.who === me()) return;
    const s = st.step.who, a = CG.botAction(st, s);
    const n = CG.apply(st, s, a);
    if (n.lastRefused) { console.error('bot refused', s, a, n.lastRefused); return; }
    U.st = n; play(n.ev); render();
  }
  function tickBots() {
    const st = U.st; if (!st || U.ended) return;
    if (st.over) { if (!busy()) endGame(); return; }
    if (busy() || !st.step || st.step.who === me()) return;
    const t = now();
    if (U.paused || touring()) return;
    if (!U.botAt) { U.botAt = t + 0.45 / pace(); return; }
    if (t < U.botAt) return;
    U.botAt = 0; botStep();
  }

  // ---------- the round's four steps ----------
  const STEPOF = { round: 1, wake: 1, fear: 1, election: 1, seats: 1, order: 1, board: 2, recommend: 2, pitboss: 2, assign: 2, resolve: 3, mission: 3, hurt: 3, sabotage: 3, find: 3, meet: 3, grant: 3, produce: 3, perkOffer: 3, build: 4, approve: 4, foodcut: 4, energycut: 4, burn: 4, punish: 4, threats: 4, aim: 4, rep: 4, land: 4, roundEnd: 4, place: 0 };
  const PHNAME = { place: 'Set up', round: 'A new round', wake: 'Pods open', fear: 'The fear deck', election: 'Election', seats: 'Seats', order: 'The AI\'s order', board: 'Job board', recommend: 'The President\'s pick', pitboss: 'Missions chosen', assign: 'Send your people', resolve: 'Missions', mission: 'Missions', hurt: 'An accident', sabotage: 'Night work', find: 'A find', meet: 'Survivors', grant: 'Land grant', produce: 'Payout', perkOffer: 'Blueprints', build: 'Build', approve: 'Metal request', foodcut: 'Food Czar', energycut: 'Energy Czar', burn: 'The colony breathes', punish: 'A shortage', threats: 'The planet stirs', aim: 'Planet Rep', rep: 'Planet Rep', land: 'Strikes', roundEnd: 'Round end' };
  const phaseKey = st => (st.todo[0] || 'round').split(':')[0];

  // ---------- render ----------
  function render() {
    const st = U.st; if (!st) return;
    // when it becomes your turn to build or place, come back from the planet map to your grid
    const sk = st.step && st.step.who === me() && !busy() ? st.round + ':' + st.step.k : null;
    if (sk && sk !== U.lastSk) { U.lastSk = sk; if (U.map && (st.step.k === 'build' || st.step.k === 'place')) setMap(false); }
    renderTop(); renderLeft(); renderGrid(); renderCrew(); renderRivals(); renderPanel();
    document.body.classList.toggle('reck', !!st.reckoned);
    $('ai').classList.toggle('cracked', !!st.reckoned);
  }
  U.render = render;
  U.act = a => act(a);
  U.skipAll = () => skipBeats();
  U.showInfo = b => showInfoOnly(b); U.whyNot = b => whyNot(b);

  function renderTop() {
    const st = U.st, ph = phaseKey(st), sn = STEPOF[ph];
    $('rndT').textContent = st.round ? `Round ${st.round} / ${X.game.rounds}` : 'Landing';
    $('phT').textContent = (PHNAME[ph] || '') + (phone() && st.round ? ` · you ${CG.total(st, me())} pts` : '');
    for (const el of $('steps').children) { const k = +el.dataset.s; el.className = k === sn ? 'on' : k < sn ? 'done' : ''; }
    // the pot: numbers tick toward the real value
    const need = { o2: 0, food: 0, energy: 0 };
    for (const s of SEATS) { const n = CG.needs(st, s); for (const k of Object.keys(need)) need[k] += n[k]; }
    need.energy += Math.ceil(st.pods / X.burn.podsPerEnergy);
    let h = `<span class="glab">Shared<br>pot</span>`;
    for (const k of RES4) {
      const v = st.pot[k], low = k !== 'metal' && v < need[k];
      h += `<div class="rs${low ? ' low' : ''}" title="${X.res[k].name} in the shared pot${k !== 'metal' ? `; the colony needs about ${need[k]} a round` : `. When a planet strike lands and the pot holds ${X.brace} or more, the colony spends ${X.brace} to brace and the strike comes to nothing. Mines put 1 of their metal in each round; withdrawals and trades take it out`}"><b data-pot="${k}">${resI(k)} ${U.disp[k] == null ? v : U.disp[k]}</b><small>${k === 'metal' ? (v >= X.brace ? 'can brace' : 'brace at ' + X.brace) : 'need ~' + need[k]}</small></div>`;
      U.potGoal = U.potGoal || {}; U.potGoal[k] = v;
    }
    h += `<div class="rs" title="Colonists still asleep in the pods"><b>❄ ${st.pods}</b><small>in pods</small></div>`;
    $('pot').innerHTML = h;
    $('stash').innerHTML = phone() ? '' : stashHtml();
    // the seesaw
    const shown = X.doubt.max / 2 - st.doubt, bd = CG.band(st);
    if (st.reckoned) $('seesaw').innerHTML = `<div class="lab"><span>THE RECKONING</span><b style="color:#ff8a6a">HALCYON offline</b><span>${esc(X.endings[st.ending].name)}</span></div><div class="bar" style="background:#3a1a14"></div>`;
    else $('seesaw').innerHTML = `<div class="lab"><span>Trust</span><b>${bd.name} ${shown > 0 ? '+' + shown : shown}${st.fear ? ' · ' + esc(fearName(st.fear.id)) : ''}</b><span>Doubt</span></div><div class="bar"><i style="left:${100 * st.doubt / X.doubt.max}%"></i></div>`;
    $('lawBox').innerHTML = st.law ? `<b style="color:${X.tracks[st.law.fac].color}">⚖ ${esc(lawDef(st.law.id).name)}</b>${esc(X.tracks[st.law.fac].name)} rules · next vote r${X.game.elections.find(r => r > st.round) || '—'}` : '<b>⚖ No law yet</b>First vote in round 1';
    $('spd').textContent = U.speed + '×';
  }
  // your own stash: what only you can spend. Changes pulse, with the amount, as their reason shows below.
  function stashHtml() {
    const p = P(me()), d = U.sdelta || {}, v = k => stashShown(k);
    const dl = k => d[k] ? `<small class="sd" style="color:${d[k] > 0 ? '#9be39b' : '#ff9a7a'}">${sgn(d[k])}</small>` : '';
    const mini = (k, word) => `<span class="mi${d[k] ? ' pulse' : ''}" title="${esc(word)}">${resIco(k)}<b data-stash="${k}">${v(k)}</b>${dl(k)}</span>`;
    const extra = ['food', 'energy', 'o2'].filter(k => v(k) > 0).map(k => mini(k, 'your own ' + X.res[k].name.toLowerCase() + ': covers you in a shortage')).join('');
    return `<span class="glab" data-a="stashinfo">Your<br>stash</span><div class="rs mine${d.metal ? ' pulse' : ''}" title="Your own metal: you build with it, and only you can spend it. The pot's metal is shared."><b>${resI('metal')} <span data-stash="metal">${v('metal')}</span>${dl('metal')}</b><small>your metal</small></div>`
      + `<div class="rs mine wide"><b>${mini('rare', 'rare metal: Tier 3 needs one')}${mini('art', 'artifacts: Tier 3 can use one')}${mini('goods', 'trade goods: swap for oxygen, food, energy or metal')}${mini('bps', 'blueprints: build without one prerequisite')}${extra}</b><small>rare · artifact · goods · blueprint</small></div>`;
  }
  const fearName = id => { for (const k of Object.keys(X.fear)) { const c = X.fear[k].find(c => c.id === id); if (c) return c.name; } return id; };
  const fearDef = id => { for (const k of Object.keys(X.fear)) { const c = X.fear[k].find(c => c.id === id); if (c) return c; } return null; };
  const lawDef = id => { for (const k of TR) { const l = X.laws[k].find(l => l.id === id); if (l) return Object.assign({ fac: k }, l); } return null; };

  function meHtml() {
    const st = U.st, p = P(me()), tot = CG.total(st, me());
    const mx = Math.max(12, ...SEATS.map(s => Math.max(...TR.map(k => P(s).tr[k]))));
    let h = `<h3>Your standing <small>score ${tot}</small></h3>`;
    for (const k of TR) {
      const v = p.tr[k], d = U.trk[k] || 0;
      h += `<div class="trk${d ? ' pop' : ''}" title="${esc(X.tracks[k].what)}: ${esc(X.tracks[k].up)}"><span>${trI(k)}</span><span class="bar"><i style="width:${100 * clamp(v, 0, mx) / mx}%;background:${X.tracks[k].color}"></i></span><b>${v}${d ? `<small style="color:${d > 0 ? '#9be39b' : '#ff9a7a'};font-size:11px"> ${d > 0 ? '+' : ''}${d}</small>` : ''}</b></div>`;
    }
    if (!st.reckoned) {
      const z = CG.zoneAt(p.meter), zd = X.zones.find(x => x.id === z);
      h += `<div class="small muted" style="margin-top:6px">The AI's view of you: <b style="color:${zd.color}">${zd.icon} ${zd.name}</b></div><div id="meter">`;
      for (let m = -5; m <= 5; m++) { const zz = X.zones.find(x => m >= x.min && m <= x.max); h += `<span class="${m === p.meter ? 'me' : ''}" style="background:${zz.color}">${m === p.meter ? '●' : m}</span>`; }
      h += `</div><div id="meterTxt"><span style="color:#a6e0a0">+ ${esc(zd.gets)}</span><br><span style="color:#f0a98f">− ${esc(zd.costs)}</span></div>`;
    } else {
      const c = st.core, mine = Object.keys(c).filter(k => c[k] === me());
      h += `<div class="small" style="margin-top:6px;color:#ffb39a">The AI is down. ${mine.length ? 'You hold ' + mine.map(k => ({ ai: 'the AI core (+3 energy a round, +1 on every die)', pods: 'the cryo pods (+1 wake-up a round)', land: 'the landing site (+1 metal a round)' })[k]).join(' and ') + '.' : 'You took none of its systems.'}</div>`;
    }
    if (phone()) h += `<div class="small" style="margin-top:6px">Your stash: ${['metal', 'rare', 'art', 'goods', 'bps'].map(k => `${resIco(k)} ${stashShown(k)} ${RESW[k]}`).join(' · ')}</div>`;
    if (p.plots) h += `<div class="small" style="margin-top:4px;color:#b9d98a">⊞ ${p.plots} plots of land to open</div>`;
    // the latest changes to your standing and stash, each with its reason
    const ln = U.notes.filter(n => !n.rv).slice(-12).reverse();
    h += `<div class="notes"><div class="nh">Latest, with why</div>${ln.length ? ln.map(n => `<div class="nl${now() - n.t < 4 / Math.sqrt(U.speed) ? ' fresh' : ''}"><span class="muted">r${n.r}</span> ${n.h}</div>`).join('') : '<div class="tiny muted">Every point and every bit of metal you gain or lose shows here, with the reason.</div>'}</div>`;
    if (p.perks.length) h += `<div class="tiny muted" style="margin-top:4px">Blueprints: ${p.perks.map(k => esc(X.perks[k].name)).join(', ')}</div>`;
    if (p.truths.length) h += `<div class="tiny" style="margin-top:4px;color:#f2c27a">Truth cards: ${p.truths.map(k => `<a href="#" data-a="truth" data-id="${k}" style="color:#f2c27a">${esc(X.truths[k].name)}</a>`).join(', ')}</div>`;
    return h;
  }
  function threatsHtml() {
    const st = U.st, ts = CG.threatsFor(st, me()), intents = threatIntents(st);
    let h = `<h3>Planet threats <small>${st.reckoned && st.ending === 'peace' ? 'the planet is quiet' : `next at ${st.angerLine} colony Aether (now ${SEATS.reduce((a, s) => a + CG.gridAeth(st, s), 0)})`}</small></h3>`;
    if (!ts.length) h += `<div class="small muted">Nothing coming yet. The planet strikes when the colony's Aether piles up: the dirtiest grids are hit first.</div>`;
    for (const t of ts) {
      const T = X.threats[t.kind], mine = t.s === me() || t.all;
      if (t.blind) { h += `<div class="th mine"><div class="ic">?</div><div><div class="nm">Something is coming</div><div class="tg">The AI has stopped warning you.</div></div><div class="eta">?</div></div>`; continue; }
      const tgt = t.all ? 'everyone' : !t.s ? 'whoever holds the most Aether' : `${t.s === me() ? 'your' : esc(P(t.s).name) + '\'s'} ${zoneName(t.z)} corner`;
      const stops = T.stop.slice(); if (st.cz.rep && !st.reckoned) stops.push(`The Planet Rep (${esc(nm(st.cz.rep))}) can hold it back a round`);
      h += `<div class="th${mine ? ' mine' : ''}${t.eta <= 1 ? ' soon' : ''}${U.thOpen === t.id ? ' open' : ''}" data-a="th" data-id="${t.id}" title="${esc(intents[t.id] || '')}"><div class="ic">${T.icon}</div><div><div class="nm">${esc(T.name)}</div><div class="tg">→ ${tgt}</div><div class="st">${esc(T.text)}<br>${stops.map(x => '✓ ' + esc(x)).join('<br>')}</div></div><div class="eta">${t.eta <= 0 ? 'now' : t.eta}<small>${t.eta <= 0 ? 'this round' : t.eta === 1 ? 'round' : 'rounds'}</small></div></div>`;
    }
    return h;
  }
  // threat intents: what each threat on the board will do when it lands, for the board, the grid and its card
  function threatIntents(st) {
    const out = {};
    for (const t of CG.threatsFor(st, me())) {
      const T = X.threats[t.kind];
      if (t.blind) { out[t.id] = 'Unknown: the AI no longer warns you.'; continue; }
      const where = t.all ? 'every grid' : !t.s ? 'whoever holds the most Aether when it lands' : `${t.s === me() ? 'your' : P(t.s).name + '\'s'} ${zoneName(t.z)} corner (Aether ${st.zA[t.s][t.z]} now)`;
      out[t.id] = `${t.eta <= 0 ? 'This round' : 'In ' + t.eta + ' round' + (t.eta > 1 ? 's' : '')} it hits ${where}: ${T.text}`;
    }
    return out;
  }
  U.threatIntents = threatIntents;
  // how a seat was won, in a few words (the full reason is on the seat's card)
  function czHow(w) {
    if (!w) return '';
    if (w.how === 'elected') return `elected in round ${w.r}`;
    if (w.how === 'first') return `first in the seat order, round ${w.r}`;
    if (w.how === 'crisis') return `empty since round ${w.r}: a crisis`;
    if (w.how === 'none') return `empty: nobody qualifies (round ${w.r})`;
    return `appointed in round ${w.r}${/only leader/.test(w.why) ? ': the only one who qualifies' : /fewest/.test(w.why) ? ': fewest seats' : ''}`;
  }
  function czarsHtml() {
    const st = U.st, nx = X.game.elections.find(r => r > st.round);
    let h = `<h3>Czars <small>${nx ? 'next election: round ' + nx : 'no more elections'}</small></h3>`;
    for (const cz of X.CZ) {
      const d = X.czars[cz], s = st.cz[cz], off = CG.czarOff(st, cz), w = (st.czWhy || {})[cz];
      h += `<div class="czr small" data-a="czinfo" data-cz="${cz}" title="${esc(d.can)}. ${esc(d.does)}"><span style="width:16px;text-align:center">${d.icon}</span><span style="flex:1">${esc(d.name)}${w && (w.s === s || !s) ? `<br><span class="tiny muted">${esc(czHow(w))}</span>` : ''}</span><b style="color:${s ? seatCol(s) : '#777'}">${s ? esc(nm(s)) : '—'}${off ? ' (refuses)' : ''}</b></div>`;
    }
    return h;
  }
  function stashSheet() {
    const st = U.st, p = P(me()), row = (k, what) => `<div class="sl"><span>${resIco(k)} <b>${stashNow(k)}</b> ${RESW[k]}${stashNow(k) === 1 || /s$/.test(RESW[k]) ? '' : 's'}</span><span class="muted">${what}</span></div>`;
    modal({ dismiss: 1, html: `<h2>Your stash</h2><p class="small">What only you hold and spend. The <b>shared pot</b> (oxygen, food, energy, metal) belongs to the whole colony: everyone's buildings pay into it and everyone breathes and eats from it.</p>
      <div class="score">${row('metal', 'builds your buildings')}${row('rare', 'a Tier 3 building needs one (or an artifact)')}${row('art', 'stands in for rare metal')}${row('goods', 'swap one for oxygen, food, energy or metal')}${row('bps', 'build without one prerequisite')}${['food', 'o2', 'energy'].filter(k => stashNow(k)).map(k => row(k, 'pays for you if you are blamed for a shortage')).join('')}</div>
      <p class="small muted">Metal comes from your mines and refineries, missions, finds, trades, the pot (ask in the Build step), scrapping (half back), and 1 a round for each Czar seat you hold without a crisis. Every change shows with its reason under Your standing.</p>`, ok: 'Close' });
  }
  function czarSheet(cz) {
    const st = U.st, d = X.czars[cz], s = st.cz[cz], w = (st.czWhy || {})[cz], nx = X.game.elections.find(r => r > st.round);
    modal({ dismiss: 1, html: `<h2>${d.icon} ${esc(d.name)}</h2><p><b>What the seat does:</b> ${esc(d.does)}</p><p class="small"><b>Who can hold it:</b> ${esc(d.can)}. ${cz === 'president' ? `Elections in rounds ${X.game.elections.join(', ')}${nx ? '; the next is round ' + nx : ''}.` : 'The President fills empty seats at the start of each round, with the leader who qualifies and holds the fewest seats. A crisis on the seat\'s watch costs it for a round; a round with no crisis pays its holder 1 metal.'}</p>
      <p class="small"><b>Now:</b> ${s ? `<span style="color:${seatCol(s)}">${esc(nm(s))}</span>${w && w.s === s ? `, since round ${w.r}: ${esc(w.why)}.` : '.'}` : `empty${w ? ` since round ${w.r}: ${esc(w.why)}.` : '.'}`}</p>`, ok: 'Close' });
  }
  function renderLeft() {
    if (phone()) return;
    $('meBox').innerHTML = meHtml(); $('threatBox').innerHTML = threatsHtml(); $('czarBox').innerHTML = czarsHtml();
  }

  // ---------- the grid ----------
  function cellPx() { return $('grid').clientWidth / N; }
  function planCrew(b) {
    const st = U.st, s = st.step;
    if (s && s.k === 'assign' && s.who === me() && b.owner === me()) return Object.keys(U.plan).filter(c => U.plan[c] === 'b:' + b.iid);
    return b.crew || [];
  }
  function tileOut(b, crew) {
    const st = U.st, d = B[b.id];
    if (!crew.length) return '<span style="opacity:.7">idle</span>';
    const y = CG.yieldOf(st, b, crew), out = [];
    for (const k of Object.keys(y.make)) if (y.make[k]) out.push(`<span>+${y.make[k]}${X.res[k].icon}</span>`);
    if (y.clean) out.push(`<span title="clears Aether">−${y.clean}Æ</span>`);
    if (y.aeth) out.push(`<span style="background:rgba(255,190,140,.75)" title="adds Aether to this corner">+${y.aeth}Æ</span>`);
    return out.join('') || (d.shield ? '<span>shield</span>' : '');
  }
  function renderGrid() {
    const st = U.st, s0 = me(), p = P(s0), c = cellPx(), step = st.step, mineStep = step && step.who === s0;
    const placing = mineStep && (step.k === 'build' || step.k === 'place') && U.bsel;
    const landable = mineStep && step.k === 'build' && p.plots > 0 ? CG.openable(st, s0) : [];
    let h = '';
    for (let i = 0; i < N * N; i++) {
      const x = i % N, y = Math.floor(i / N), open = p.open[i];
      const cls = open ? 'open' : landable.indexOf(i) >= 0 ? 'closed landable' : 'closed';
      h += `<div class="cell ${cls}" data-cell="${i}" style="left:${x * c}px;top:${y * c}px"></div>`;
    }
    // zones: lines, haze, Aether labels and threats aimed here
    h += `<div class="zline" style="left:${3 * c - 1}px;top:0;width:2px;height:${6 * c}px"></div><div class="zline" style="top:${3 * c - 1}px;left:0;height:2px;width:${6 * c}px"></div>`;
    for (let z = 0; z < 4; z++) {
      const a = st.zA[s0][z], zx = (z % 2) * 3 * c, zy = Math.floor(z / 2) * 3 * c;
      h += `<div class="haze" style="left:${zx}px;top:${zy}px;width:${3 * c}px;height:${3 * c}px;background:radial-gradient(ellipse at 50% 50%,rgba(243,140,70,${Math.min(0.55, a * 0.07)}),rgba(170,90,200,${Math.min(0.4, a * 0.045)}) 60%,transparent 85%)"></div>`;
      h += `<div class="zlab${a >= 6 ? ' poison' : ''}" style="left:${zx + 4}px;top:${zy + 4}px" title="Aether in your ${zoneName(z)} corner. At 6 it turns poison: buildings there make 1 less. At ${X.choke} it chokes: they make nothing.">${zoneName(z).toUpperCase().replace('NORTH', 'N').replace('SOUTH', 'S').replace('-WEST', 'W').replace('-EAST', 'E')} Æ${a}${a >= X.choke ? ' CHOKED' : a >= 6 ? ' poison' : ''}</div>`;
    }
    { // one warning frame per corner, listing every threat aimed at it, soonest first
      const byZ = {}, ints = threatIntents(st);
      for (const t of CG.threatsFor(st, s0)) if (!t.blind && t.s === s0 && t.z != null) (byZ[t.z] = byZ[t.z] || []).push(t);
      for (const z of Object.keys(byZ)) {
        const ts = byZ[z].sort((a, b) => a.eta - b.eta), zx = (z % 2) * 3 * c, zy = Math.floor(z / 2) * 3 * c;
        const lab = ts.map(t => `${X.threats[t.kind].icon} ${esc(X.threats[t.kind].name)} ${t.eta <= 0 ? 'lands this round' : 'in ' + t.eta}`).join('<br>');
        h += `<div class="zwarn" title="${esc(ts.map(t => ints[t.id] || '').join(' / '))}" style="left:${zx + 2}px;top:${zy + 2}px;width:${3 * c - 4}px;height:${3 * c - 4}px"><em>${lab}</em></div>`;
      }
    }
    // buildings
    for (const b of CG.blds(st, s0)) {
      const d = B[b.id], crew = planCrew(b), dark = CG.isDark(st, b), assigning = mineStep && step.k === 'assign';
      const pad = 3, fresh = U.fresh && U.fresh[b.iid];
      let chips = '';
      for (let i = 0; i < d.slots.length; i++) {
        const cid = crew[i], col = cid && st.col[cid];
        if (col) { const lc = col.lk ? X.tracks[col.loyal].color : '#8a8a8a'; chips += `<i class="w" style="--c:${lc}" data-a="unc" data-cid="${cid}" title="${esc(col.name)}, ${esc(X.specs[col.spec].name)}${col.lk ? ', loyal to ' + X.tracks[col.loyal].name + ': ' + esc((d.lines[col.loyal] || [''])[0]) : ', loyalty unknown'}">${X.specs[col.spec].icon}</i>`; }
        else chips += `<i title="Needs a ${esc(X.specs[d.slots[i]].name)}">${X.specs[d.slots[i]].icon}</i>`;
      }
      const shield = d.shield ? ' shield' : '', idle = !crew.length && !dark ? ' idle' : '';
      const drop = assigning && U.selC && crew.length < d.slots.length && !dark ? ' drop' : '';
      h += `<div class="bt${dark ? ' dark' : ''}${idle}${drop}${fresh ? ' fresh' : ''}${U.selB === b.iid ? ' sel' : ''}${U.replacing === b.iid ? ' repl' : ''}${shield}" data-iid="${b.iid}" style="left:${b.x * c + pad}px;top:${b.y * c + pad}px;width:${b.w * c - 2 * pad}px;height:${b.h * c - 2 * pad}px;background:linear-gradient(160deg,${LINE_COL[d.line]},${shade(LINE_COL[d.line], d.tier)})">
        <span class="gl">${d.glyph}</span><span class="nm">${esc(d.short)}</span><span class="kind">T${d.tier}${d.kind !== 'neutral' ? ' · ' + d.kind : ''}</span><span class="crew">${chips}</span><span class="out">${tileOut(b, crew)}</span></div>`;
    }
    if (placing) {
      const pls = placementsNow(U.bsel);
      const can = {}; for (const pl of pls) for (const [x, y] of CG.cellsOf({ x: pl.x, y: pl.y, w: CG.dims(U.bsel, pl.rot)[0], h: CG.dims(U.bsel, pl.rot)[1] })) can[y * N + x] = 1;
      h = h.replace(/class="cell open" data-cell="(\d+)"/g, (m, i) => can[i] ? `class="cell open can" data-cell="${i}"` : m);
    }
    $('grid').innerHTML = h;
    const p0 = P(s0);
    if (phone()) { const d = U.sdelta || {}; $('gridHead').innerHTML = `<span class="gstash" data-a="stashinfo"><b>Your stash</b> ${['metal', 'rare', 'art', 'goods', 'bps'].map(k => `<span class="mi${d[k] ? ' pulse' : ''}" title="${RESW[k]}">${resIco(k)}<b${k === 'metal' ? ' data-stash="metal"' : ''}>${stashShown(k)}</b>${k === 'metal' ? ' metal' : ''}${d[k] ? `<small class="sd" style="color:${d[k] > 0 ? '#9be39b' : '#ff9a7a'}">${sgn(d[k])}</small>` : ''}</span>`).join('')}</span></span>`; }
    else $('gridHead').innerHTML = `<b>Your colony</b><span>${CG.blds(st, s0).length} buildings · ${CG.awake(st, s0).length} awake · ${p0.open.filter(Boolean).length}/36 plots open${p0.plots ? ` · <span style="color:#b9d98a">${p0.plots} to open</span>` : ''}</span>`;
    drawGhost();
  }
  function shade(hex, tier) { const k = [0, 0.78, 0.62, 0.48][tier]; const n = parseInt(hex.slice(1), 16); const r = (n >> 16) * k, g = ((n >> 8) & 255) * k, b = (n & 255) * k; return `rgb(${r | 0},${g | 0},${b | 0})`; }
  function drawGhost() {
    const old = $('ghost'); if (old) old.remove();
    const st = U.st, step = st && st.step;
    if (!st || !U.bsel || !U.hover || !step || step.who !== me() || (step.k !== 'build' && step.k !== 'place')) { renderPreview(); return; }
    const pl = placeAt(U.hover);
    const c = cellPx(), [w, h] = CG.dims(U.bsel, pl ? pl.rot : U.rot), x = pl ? pl.x : U.hover % N, y = pl ? pl.y : Math.floor(U.hover / N);
    const g = document.createElement('div'); g.id = 'ghost'; g.className = 'pghost' + (pl ? '' : ' bad');
    g.style.cssText = `left:${x * c}px;top:${y * c}px;width:${w * c}px;height:${h * c}px`;
    // what this spot will do: its corner and Aether, the neighbours that boost or shield it, threats aimed here
    if (pl) { const ls = ghostLines(U.bsel, pl); g.innerHTML = `<div class="glab2${y + h > N - 2 && y >= 2 ? ' up' : ''}${x * c + 230 > N * c ? ' r' : ''}">${ls.map(l => `<div>${l}</div>`).join('')}</div>`; }
    $('grid').appendChild(g);
    renderPreview(pl);
  }
  // where the picked building can go: anywhere it fits, or, when replacing, over the old building's spot
  function placementsNow(bid) {
    if (!U.replacing) return CG.placements(U.st, me(), bid);
    const old = U.st.B[U.replacing]; if (!old) return [];
    const t = CG.clone(U.st); delete t.B[U.replacing];
    return CG.placements(t, me(), bid).filter(pl => CG.overlaps(old, bid, pl));
  }
  // the ghost's label: a few short lines on what this spot means
  function ghostLines(bid, pl) {
    const st = U.st, s0 = me(), d = B[bid], [w, h] = CG.dims(bid, pl.rot), fake = { x: pl.x, y: pl.y, w, h, id: bid, owner: s0 };
    const z = CG.bZone(fake), za = st.zA[s0][z], ae = d.aeth || (d.aethEvery ? 1 : 0), after = ae ? za + ae : d.clean ? Math.max(0, za - d.clean) : za;
    const out = [`<b>${ZS[z]} corner · Æ${za}${after !== za ? '→' + after : ''}</b>${after >= X.choke ? ' <span class="bad">choked: makes nothing</span>' : after >= 6 ? ' <span class="bad">poison: −1</span>' : ''}`];
    const nb = CG.blds(st, s0).filter(o => o.iid !== U.replacing && CG.adjacent(o, fake));
    if (nb.some(o => B[o.id].relay)) out.push(d.up > 0 ? '<span class="gd">beside the Relay: upkeep −1</span>' : '<span class="gd">beside the Relay: +1 food for it when a Dusk worker runs it</span>');
    if (!d.shield && nb.some(o => B[o.id].shield)) out.push('<span class="gd">⛉ shielded from quakes by the Vault</span>');
    if (d.relay && nb.length) out.push(`<span class="gd">${nb.filter(o => B[o.id].up > 0).length} neighbour${nb.filter(o => B[o.id].up > 0).length === 1 ? '' : 's'} pay 1 less upkeep; a Dusk worker here makes +${nb.length} food</span>`);
    if (d.shield && nb.length) out.push(`<span class="gd">shields ${nb.length} neighbour${nb.length > 1 ? 's' : ''} from quakes</span>`);
    for (const t of CG.threatsFor(st, s0).filter(t => t.s === s0 && t.z === z && !t.blind)) out.push(`<span class="bad">⚠ ${esc(X.threats[t.kind].name)} lands here ${t.eta <= 0 ? 'this round' : 'in ' + t.eta}</span>`);
    const others = st.zA[s0].filter((a, i) => i !== z);
    if (ae && after > Math.max(...others)) out.push('<span class="bad">your dirtiest corner: the planet aims here</span>');
    else if (after < 3 && !d.shield) out.push('<span class="muted">under Æ3: dust storms and quakes pass it over</span>');
    return out;
  }
  // the placement for the hovered cell: the building's top-left there in the current rotation, else nearby, else rotated
  function placeAt(cell) {
    const st = U.st, x = cell % N, y = Math.floor(cell / N), bid = U.bsel;
    const pls = placementsNow(bid);
    const tries = [];
    for (const rot of [U.rot, 1 - U.rot]) { const [w, h] = CG.dims(bid, rot); for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) tries.push({ x: x - dx, y: y - dy, rot }); }
    for (const t of tries) { const f = pls.find(p => p.x === t.x && p.y === t.y && p.rot === t.rot); if (f) return f; }
    return null;
  }

  // the preview: what the building will make there, its Aether, its upkeep, and the loyalty lines it can fire
  function previewHtml(bid, pl) {
    const st = U.st, s0 = me(), d = B[bid];
    let h = `<h4>${d.glyph} ${esc(d.name)} <small class="muted">T${d.tier} · ${d.size[0]}×${d.size[1]} · ${d.kind}</small></h4>`;
    const mk = Object.keys(d.make).map(k => `+${d.make[k]} ${X.res[k].short}`).join(', ');
    h += `<div class="l">Staffed by ${d.slots.map(s => X.specs[s].icon + ' ' + X.specs[s].name).join(' + ')}: <b>${mk || (d.clean ? 'clears ' + d.clean + ' Aether' : '—')}</b> a round${d.clean && mk ? `, clears ${d.clean} Aether` : ''}.</div>`;
    if (d.note) h += `<div class="l small muted">${esc(d.note)}</div>`;
    if (pl) {
      const fake = { x: pl.x, y: pl.y, w: CG.dims(bid, pl.rot)[0], h: CG.dims(bid, pl.rot)[1], id: bid, owner: s0 };
      const z = CG.bZone(fake), za = st.zA[s0][z], ae = d.aeth || (d.aethEvery ? 1 : 0);
      h += `<div class="l">Corner: <b>${zoneName(z)}</b>, Aether ${za}${ae ? ` → <b style="color:var(--aeth)">${za + ae}${za + ae >= X.choke ? ' (choked: it will make nothing!)' : za + ae >= 6 ? ' (poison!)' : ''}</b> a round` : d.clean ? ` → <b style="color:#9be39b">${Math.max(0, za - d.clean)}</b>` : ''}.</div>`;
      const nb = CG.blds(st, s0).filter(o => CG.adjacent(o, fake));
      const relay = nb.some(o => B[o.id].relay), vault = nb.some(o => B[o.id].shield);
      let up = d.up - (relay ? 1 : 0); if (d.relay) up = 0;
      h += `<div class="l">Upkeep: <b>${Math.max(0, up)} energy</b> a round when staffed${relay ? ' (−1 beside a Relay)' : ''}.${vault || d.shield ? ' <span style="color:#a6e0a0">Shielded from quakes.</span>' : ''}</div>`;
      if (d.relay && nb.length) h += `<div class="l" style="color:#a6e0a0">Next to ${nb.length} building${nb.length > 1 ? 's' : ''}: each pays 1 less upkeep.</div>`;
      if (d.shield && nb.length) h += `<div class="l" style="color:#a6e0a0">Shields ${nb.map(o => B[o.id].short).join(', ')} from quakes.</div>`;
      const th = CG.threatsFor(st, s0).filter(t => t.s === s0 && t.z === z && !t.blind);
      for (const t of th) h += `<div class="l" style="color:#ff9a7a">⚠ ${esc(X.threats[t.kind].name)} hits this corner ${t.eta <= 0 ? 'this round' : 'in ' + t.eta}.</div>`;
    }
    const gain = [`+${d.tier} ${X.tracks.forge.name}`];
    if (d.kind === 'heavy') gain.push(`+1 ${X.tracks.zenith.name}, AI meter +1`); if (d.kind === 'clean') gain.push(`+1 ${X.tracks.verdant.name}, AI meter −1`);
    if (d.shield || d.train || d.hub) gain.push(`+1 ${X.tracks.forge.name} (defences)`);
    h += `<div class="l">Building it: ${gain.join('; ')}.</div>`;
    const mine = CG.awake(st, s0);
    h += `<table class="lineTbl"><tr><td colspan="2" class="tiny muted">Each worker fires the line of the faction they are loyal to:</td></tr>${TR.map(k => { const who = mine.filter(c => c.lk && c.loyal === k && d.slots.indexOf(c.spec) >= 0).map(c => c.name); return `<tr class="${who.length ? 'fire' : ''}"><td style="color:${X.tracks[k].color}">${X.tracks[k].icon} ${X.tracks[k].name}</td><td>${esc(d.lines[k][0])}${who.length ? `<br><span class="tiny" style="color:#f0dfb0">yours: ${esc(who.slice(0, 4).join(', '))}</span>` : ''}</td></tr>`; }).join('')}</table>`;
    return h;
  }
  function renderPreview(pl) {
    const el = $('prev'); if (!el) return;
    if (!U.bsel) { el.style.display = 'none'; return; }
    el.style.display = ''; el.innerHTML = previewHtml(U.bsel, pl) + (pl ? `<div class="tiny muted" style="margin-top:4px">${U.touch ? 'Tap the same plot again to build here.' : 'Click to build here.'}</div>` : `<div class="tiny muted" style="margin-top:4px">Point at a lit plot to see it there.</div>`);
  }

  // grid pointer handling
  const gridEl = $('grid');
  function cellFrom(e) { const r = gridEl.getBoundingClientRect(), c = r.width / N; const x = Math.floor((e.clientX - r.left) / c), y = Math.floor((e.clientY - r.top) / c); return x >= 0 && y >= 0 && x < N && y < N ? y * N + x : null; }
  gridEl.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; U.touch = false; const c = cellFrom(e); if (c !== U.hover) { U.hover = c; if (U.bsel) drawGhost(); } });
  gridEl.addEventListener('pointerleave', () => { if (U.touch) return; U.hover = null; if (U.bsel) drawGhost(); });
  gridEl.addEventListener('click', e => {
    const st = U.st; if (!st) return;
    const step = st.step, mineStep = step && step.who === me(), cell = cellFrom(e);
    const chip = e.target.closest('[data-a="unc"]'), tile = e.target.closest('[data-iid]');
    if (mineStep && step.k === 'assign') {
      if (chip) { U.plan[chip.dataset.cid] = 'rest'; Snd.play('tap'); render(); return; }
      if (tile) return assignToBuilding(tile.dataset.iid);
    }
    if (mineStep && (step.k === 'build' || step.k === 'place')) {
      if (cell != null && step.k === 'build' && !P(me()).open[cell]) { if (P(me()).plots > 0) { if (act({ type: 'open', cell })) { Snd.play('land'); } } else caption('No land to open. Missions to new ground and the President\'s grant bring plots.'); return; }
      if (U.bsel && cell != null) {
        const touch = e.pointerType === 'touch' || U.touch;
        if (touch && U.tap !== cell) { U.tap = cell; U.hover = cell; drawGhost(); return; }
        const pl = placeAt(cell);
        if (!pl) { caption('It doesn\'t fit there.', 'bad'); Snd.play('bad'); return; }
        const bid = U.bsel;
        const a = step.k === 'place' ? { type: 'place', bid, x: pl.x, y: pl.y, rot: pl.rot } : U.replacing ? { type: 'replace', iid: U.replacing, bid, x: pl.x, y: pl.y, rot: pl.rot, bp: true } : { type: 'build', bid, x: pl.x, y: pl.y, rot: pl.rot, bp: true };
        U.tap = null;
        if (act(a)) { Snd.play('build'); U.replacing = null; U.bsel = step.k === 'place' && U.st.step && U.st.step.k === 'place' ? U.st.step.need[0] : null; U.hover = null; render(); }
        return;
      }
    }
    if (tile) showCard('b', tile.dataset.iid);
  });
  gridEl.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') U.touch = true; });

  // ---------- the crew ----------
  function jobLabel(c) {
    const st = U.st;
    if (c.state === 'away') return 'Below, on the AI\'s errand';
    if (c.quar && c.quar >= st.round) return 'Quarantined';
    if (c.health < 2) return `Wounded (heals r${c.healAt})`;
    if (c.rest >= st.round) return 'Resting after the mines';
    const j = assigningNow() ? U.plan[c.id] : c.job;
    if (!j || j === 'rest') return 'Free';
    if (/^b:/.test(j)) { const b = st.B[j.slice(2)]; return b ? '⌂ ' + B[b.id].short : 'Free'; }
    if (/^m:/.test(j)) return '→ ' + CG.mdef(j.slice(2)).name.replace('The Hole: ', 'Hole: ');
    return 'Free';
  }
  const assigningNow = () => { const s = U.st.step; return s && s.k === 'assign' && s.who === me(); };
  function crewCard(c) {
    const lc = c.lk ? X.tracks[c.loyal].color : '#6d6a62', can = CG.canWork(U.st, c);
    const lo = c.lk ? `<span class="lo">${X.tracks[c.loyal].icon} ${X.tracks[c.loyal].name}</span>` : `<span class="lo guess">seems ${X.tracks[c.guess].name}?</span>`;
    const tr = c.tk && c.trait !== 'none' ? ` · ${esc(X.traits[c.trait].name)}` : '';
    return `<button class="cc${U.selC === c.id ? ' sel' : ''}${can ? '' : ' off'}" data-a="selc" data-cid="${c.id}" style="--c:${lc}" title="${esc(c.name)}: ${esc(X.specs[c.spec].name)}, skill ${c.skill}${c.tk && c.trait !== 'none' ? '. ' + esc(X.traits[c.trait].text) : ''}"><span class="hp">${'♥'.repeat(c.health)}</span>${c.woke === U.st.round && U.st.round ? '<span class="newb">new</span>' : ''}<b>${esc(c.name)}</b><span class="sp">${X.specs[c.spec].icon} ${X.specs[c.spec].name} ${'★'.repeat(c.skill)}</span>${lo}<span class="tiny muted">${tr.slice(3)}</span><span class="job">${esc(jobLabel(c))}</span></button>`;
  }
  function crewList() { return CG.awake(U.st, me()).concat(Object.values(U.st.col).filter(c => c.owner === me() && c.state === 'away')).sort((a, b) => (CG.canWork(U.st, b) - CG.canWork(U.st, a)) || (a.id < b.id ? -1 : 1)); }
  function renderCrew() {
    if (phone()) return;
    const cs = crewList();
    $('crew').innerHTML = `<div id="crewHead"><b>Your crew</b><span>${cs.length} awake</span><span class="tiny">${assigningNow() ? 'Tap one, then a building or mission' : 'Ring colour = loyalty'}</span></div>` + cs.map(crewCard).join('');
  }

  // ---------- rivals ----------
  function drawMini(cv, s, px) {
    const st = U.st, d = Math.min(2, G.devicePixelRatio || 1), W = px, c = W / N;
    cv.width = W * d; cv.height = W * d; const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
    const p = P(s);
    for (let i = 0; i < N * N; i++) { const x = i % N, y = Math.floor(i / N); g.fillStyle = p.open[i] ? '#2c3d46' : '#16202a'; g.fillRect(x * c + 0.5, y * c + 0.5, c - 1, c - 1); }
    for (let z = 0; z < 4; z++) { const a = st.zA[s][z]; if (!a) continue; g.fillStyle = a >= 6 ? `rgba(230,90,50,${Math.min(0.5, a * 0.06)})` : `rgba(243,140,70,${Math.min(0.4, a * 0.06)})`; g.fillRect((z % 2) * 3 * c, Math.floor(z / 2) * 3 * c, 3 * c, 3 * c); }
    for (const b of CG.blds(st, s)) {
      const dd = B[b.id], dark = CG.isDark(st, b);
      g.fillStyle = dark ? '#3a3a3a' : LINE_COL[dd.line]; g.globalAlpha = b.crew && b.crew.length ? 1 : 0.55;
      g.fillRect(b.x * c + 1.5, b.y * c + 1.5, b.w * c - 3, b.h * c - 3); g.globalAlpha = 1;
      g.strokeStyle = shade(LINE_COL[dd.line], dd.tier); g.lineWidth = dd.tier; g.strokeRect(b.x * c + 1.5, b.y * c + 1.5, b.w * c - 3, b.h * c - 3);
      if (c * Math.min(b.w, b.h) >= 14) { g.fillStyle = '#10171b'; g.font = `${Math.round(c * 0.6)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(dd.glyph, (b.x + b.w / 2) * c, (b.y + b.h / 2) * c); }
    }
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(3 * c, 0); g.lineTo(3 * c, W); g.moveTo(0, 3 * c); g.lineTo(W, 3 * c); g.stroke();
    for (const t of st.threats) if (!t.gone && t.s === s && t.z != null) { g.strokeStyle = '#ff6a4a'; g.setLineDash([3, 2]); g.lineWidth = 2; g.strokeRect((t.z % 2) * 3 * c + 1, Math.floor(t.z / 2) * 3 * c + 1, 3 * c - 2, 3 * c - 2); g.setLineDash([]); }
  }
  function renderRivals() {
    const st = U.st, rv = SEATS.filter(s => s !== me()), who = st.step && st.step.who;
    $('rivals').innerHTML = rv.map(s => {
      const L = lead(s), z = st.reckoned ? null : X.zones.find(x => x.id === CG.aiZone(st, s)), cz = CG.czarsOf(st, s);
      return `<div class="rv${who === s ? ' turn' : ''}" data-a="rival" data-s="${s}" style="border-top:3px solid ${seatCol(s)}"><canvas data-mini="${s}"></canvas><div class="inf"><b style="color:${seatCol(s)}">${esc(P(s).name)}</b><span class="lean">${esc(L.title)}</span><span class="sc">${CG.total(st, s)}</span><span class="tiny muted"> pts</span><br><span class="tiny">${TR.map(k => `<span style="color:${X.tracks[k].color}">${X.tracks[k].icon}${P(s).tr[k]}</span>`).join(' ')}</span><br>${z ? `<span class="tiny" style="color:${z.color}">${z.icon} ${z.name}</span>` : ''}${cz.length ? `<span class="tiny"> ${cz.map(c => X.czars[c].icon).join('')}</span>` : ''}${who === s ? '<br><span class="tiny" style="color:var(--gilt)">deciding…</span>' : ''}</div></div>`;
    }).join('');
    for (const cv of $('rivals').querySelectorAll('canvas')) drawMini(cv, cv.dataset.mini, phone() ? 46 : 112);
  }
  function rivalSheet(s) {
    const st = U.st, L = lead(s), p = P(s);
    const bl = CG.blds(st, s).map(b => `${B[b.id].glyph} ${esc(B[b.id].short)}${CG.isDark(st, b) ? ' (dark)' : b.crew.length ? '' : ' (idle)'}`).join(', ');
    modal({ dismiss: 1, html: `<h2 style="color:${seatCol(s)}">${esc(p.name)} <small class="muted" style="font-size:14px">${esc(L.title)}</small></h2><p class="small muted">${esc(L.blurb)} Leans ${trI(L.lean)}.</p>
      <canvas id="bigMini" style="width:300px;height:300px;display:block;margin:8px auto;border-radius:10px"></canvas>
      <p class="small">${TR.map(k => `${trI(k)} ${p.tr[k]}`).join(' · ')} · total <b>${CG.total(st, s)}</b></p>
      <p class="small">Buildings: ${bl || 'none'}.</p><p class="small">Aether by corner: ${st.zA[s].map((a, z) => `${zoneName(z)} ${a}`).join(', ')}. Awake: ${CG.awake(st, s).length}. Seats: ${CG.czarsOf(st, s).map(c => X.czars[c].name).join(', ') || 'none'}.</p>`,
      mount: () => drawMini($('bigMini'), s, 300) });
  }
  // info cards: tap a building, a threat or a rival to see everything about it
  function showCard(kind, id) {
    if (kind === 'b') return buildingInfo(id);
    if (kind === 'r') return rivalSheet(id);
    if (kind === 't') { const st = U.st, t = st.threats.find(x => x.id === id); if (!t) return; const T = X.threats[t.kind]; modal({ dismiss: 1, html: `<h2>${T.icon} ${esc(T.name)}</h2><p>${esc(threatIntents(st)[id] || T.text)}</p><p class="small"><b>What stops it:</b><br>${T.stop.map(x => '✓ ' + esc(x)).join('<br>')}</p>`, ok: 'Close' }); }
  }
  U.showCard = showCard;
  function buildingInfo(iid) {
    const st = U.st, b = st.B[iid]; if (!b) return;
    const d = B[b.id], crew = b.crew || [], mine = b.owner === me(), step = st.step;
    const canScrap = mine && step && step.who === me() && step.k === 'build';
    let html = `<div id="prevM">${previewHtml(b.id, null)}</div><p class="small">Crew last round: ${crew.length ? crew.map(cid => esc(st.col[cid].name) + (st.col[cid].lk ? ` (${X.tracks[st.col[cid].loyal].name})` : '')).join(', ') : 'nobody'}. Upkeep now ${CG.upkeepOf(st, b.owner, b)} energy.${CG.isDark(st, b) ? ' <b style="color:#ff8a6a">Dark this round.</b>' : ''}</p>`;
    const opts = canScrap ? replaceOpts(iid) : [];
    modal({ dismiss: 1, html, btns: canScrap ? [{ id: 'scrap', t: `Scrap it (+${Math.floor(d.cost / 2)} metal)` }, { id: 'replace', t: opts.length ? `Replace it… (${opts.length} fit)` : 'Replace: nothing fits', dis: !opts.length }, { id: 'ok', t: 'Close', go: 1 }] : [{ id: 'ok', t: 'Close', go: 1 }], on: { scrap: () => act({ type: 'scrap', iid }), replace: () => replaceMenu(iid) } });
  }
  // ---------- scrapping and replacing ----------
  function replaceOpts(iid) { const st = U.st, b = st.B[iid]; return X.BIDS.filter(bid => (!b || bid !== b.id) && !CG.replaceWhy(st, me(), iid, bid, null, null, null, true)); }
  const payTxt = (cost, back) => cost > back ? `pay ${cost - back} metal` : cost < back ? `get ${back - cost} metal back` : 'costs nothing more';
  function bMenu(iid) {
    const st = U.st, b = st.B[iid]; if (!b) return;
    const d = B[b.id], back = Math.floor(d.cost / 2), opts = replaceOpts(iid);
    modal({ dismiss: 1, html: `<h2>${d.glyph} Your ${esc(d.name)}</h2><p class="small">Scrap it to free its ${b.w}×${b.h} spot and get <b>${back} metal</b> back (half its cost). Or replace it: scrap it and build something new in its spot in one step, paying the difference.</p>${opts.length ? '' : '<p class="small muted">Nothing you can build now fits in its spot.</p>'}`,
      btns: [{ id: 'scrap', t: `Scrap it (+${back} metal)` }, { id: 'replace', t: opts.length ? `Replace it… (${opts.length} fit)` : 'Replace: nothing fits', dis: !opts.length }, { id: 'ok', t: 'Close', go: 1 }],
      on: { scrap: () => act({ type: 'scrap', iid }), replace: () => replaceMenu(iid) } });
  }
  function replaceMenu(iid) {
    const st = U.st, b = st.B[iid]; if (!b) return;
    const d = B[b.id], back = Math.floor(d.cost / 2), opts = replaceOpts(iid), on = {};
    for (const bid of opts) on['rep:' + bid] = () => startReplace(iid, bid);
    modal({ dismiss: 1, html: `<h2>Replace your ${esc(d.short)}</h2><p class="small">You get ${back} metal back for it. Pick what goes in its spot; you then tap where it goes.</p>`,
      btns: opts.map(bid => ({ id: 'rep:' + bid, t: `${B[bid].glyph} ${esc(B[bid].short)}: ${payTxt(CG.costOf(st, me(), bid), back)}` })).concat([{ id: 'ok', t: 'Cancel', go: 1 }]), on });
  }
  const aN = w => /^[aeiou]/i.test(w) ? 'an' : 'a';
  function startReplace(iid, bid) {
    U.replacing = iid; U.bsel = bid; U.rot = 0; U.tap = null; U.hover = null; Snd.play('tap'); render();
    const pb = $('pbody'); if (pb) pb.scrollTop = 0;
    caption(`Replacing your ${esc(B[U.st.B[iid].id].short)} with ${aN(B[bid].short)} ${esc(B[bid].short)}: tap a lit plot over its spot.`);
  }
  // a building you can afford but can't fit: offer to make room
  function noRoom(bid) {
    const st = U.st, d = B[bid], cost = CG.costOf(st, me(), bid), on = {};
    const cands = CG.blds(st, me()).filter(o => !CG.replaceWhy(st, me(), o.iid, bid, null, null, null, true));
    for (const o of cands) on['rp:' + o.iid] = () => startReplace(o.iid, bid);
    modal({ dismiss: 1, html: `<h2>No room for a ${esc(d.name)}</h2><p class="small">It needs ${d.size.join('×')} of open, empty land. ${cands.length ? `Make room: replace one of these with the ${esc(d.short)} in one step (you get half the old building's cost back).` : 'Open more land (missions to new ground, the President\'s land grant), or scrap a building next to free land.'}</p>`,
      btns: cands.map(o => ({ id: 'rp:' + o.iid, t: `Scrap ${esc(B[o.id].short)} to make room: ${payTxt(cost, Math.floor(B[o.id].cost / 2))}` })).concat([{ id: 'ok', t: 'Close', go: 1 }]), on });
  }

  // ---------- assigning ----------
  function ensurePlan() {
    const st = U.st, s = st.step, key = st.round + ':' + me();
    if (U.planKey === key) return;
    U.planKey = key; U.plan = {}; U.selC = null;
    // last round's buildings carry over, so a settled crew needs no re-sending
    for (const c of CG.awake(st, me())) {
      if (!CG.canWork(st, c)) continue;
      const j = c.job; if (j && /^b:/.test(j)) { const b = st.B[j.slice(2)]; if (b && b.owner === me() && !CG.isDark(st, b) && Object.values(U.plan).filter(x => x === j).length < B[b.id].slots.length) U.plan[c.id] = j; }
    }
    for (const k of Object.keys(s.forced || {})) U.plan[k] = s.forced[k];
  }
  function bestFree(spec, specs) {
    const st = U.st, free = CG.awake(st, me()).filter(c => CG.canWork(st, c) && (!U.plan[c.id] || U.plan[c.id] === 'rest'));
    free.sort((a, b) => ((specs ? specs.indexOf(b.spec) >= 0 : b.spec === spec) - (specs ? specs.indexOf(a.spec) >= 0 : a.spec === spec)) || b.skill - a.skill || (a.id < b.id ? -1 : 1));
    return free[0] || null;
  }
  function assignToBuilding(iid) {
    const st = U.st, b = st.B[iid]; if (!b || b.owner !== me()) return;
    if (CG.isDark(st, b)) { caption(`${B[b.id].short} is dark this round.`, 'bad'); return; }
    const forced = st.step.forced || {};
    const n = Object.keys(U.plan).filter(c => U.plan[c] === 'b:' + iid).length, d = B[b.id];
    let c = U.selC ? st.col[U.selC] : null;
    if (c && forced[c.id]) { caption(`The AI has taken ${c.name} for its mission.`, 'bad'); return; }
    if (c && U.plan[c.id] === 'b:' + iid) { U.plan[c.id] = 'rest'; U.selC = null; render(); return; }
    if (n >= d.slots.length) { caption(`${d.short} is full (${d.slots.length} places). Tap a worker on it to take them off.`); return; }
    if (!c) { const need = d.slots.filter((sp, i) => true); const have = Object.keys(U.plan).filter(x => U.plan[x] === 'b:' + iid).map(x => st.col[x].spec); const miss = need.filter(sp => { const i = have.indexOf(sp); if (i >= 0) { have.splice(i, 1); return false; } return true; }); c = bestFree(miss[0], miss); }
    if (!c) { caption('Nobody free to send. Take someone off a job first.'); return; }
    if (!CG.canWork(st, c)) { caption(`${c.name} can't work this round.`, 'bad'); return; }
    U.plan[c.id] = 'b:' + iid; U.selC = null; Snd.play('tap'); render();
  }
  function assignToMission(mid) {
    const st = U.st, m = CG.mdef(mid);
    if (!CG.canJoin(st, me(), mid)) { caption(m.fac !== 'hole' && m.fac !== 'surface' && P(me()).tr[m.fac] <= 0 ? `You need some ${X.tracks[m.fac].name} standing to join.` : 'You can\'t join that one.', 'bad'); return; }
    let c = U.selC ? st.col[U.selC] : bestFree(null, m.specs);
    if (!c) { caption('Nobody free to send. Take someone off a job first.'); return; }
    if ((st.step.forced || {})[c.id]) { caption(`The AI has taken ${c.name} for its mission.`, 'bad'); return; }
    U.plan[c.id] = U.plan[c.id] === 'm:' + mid ? 'rest' : 'm:' + mid; U.selC = null; Snd.play('tap'); render();
  }
  function missionCard(mid, opts) {
    const st = U.st, m = CG.mdef(mid), fac = m.fac, col = X.tracks[fac] ? X.tracks[fac].color : fac === 'hole' ? '#c9a24f' : '#9ac4e0';
    const isAI = st.recAI === mid && !st.reckoned, isP = st.recPres === mid, hard = isAI ? 2 : 0;
    const mineIds = Object.keys(U.plan).filter(c => U.plan[c] === 'm:' + mid);
    const est = mineIds.reduce((a, c) => a + 3.5 + CG.rollBonus(Object.assign({}, st, { mods: Object.assign({}, st.mods, { [me()]: CG.modsFor(st, me(), U.plan) }) }), st.col[c], m, me()), 0);
    const tgs = [];
    if (isAI) tgs.push('<span class="tagx" style="color:#f2c27a">◉ the AI\'s pick: +2 harder</span>');
    if (isP) tgs.push('<span class="tagx">★ President\'s pick</span>');
    if (st.forced && st.forced.indexOf(mid) >= 0) tgs.push('<span class="tagx">must run</span>');
    const rew = [rewTxt(m.rew), m.tr ? `+${m.tr} ${X.tracks[fac].name}` : '', m.trk ? Object.keys(m.trk).map(k => `+${m.trk[k]} ${X.tracks[k].name}`).join(' ') : '', m.clear ? `clears ${m.clear} Aether` : '', m.land ? `+${m.land} plots` : '', m.ward ? 'windbreak vs quakes' : '', m.wake ? 'opens a pod' : '', m.find ? 'may find something' : '', m.sabotage ? 'switch off a rival building' : ''].filter(Boolean).join(', ');
    const ch = mineIds.length ? (est >= m.tg + hard + 2 ? '<b class="ok">likely</b>' : est >= m.tg + hard - 1 ? '<b style="color:#f2d27a">a toss-up</b>' : '<b class="badc">unlikely</b>') : '';
    const join = opts && opts.assign;
    return `<button class="mcard${join && mineIds.length ? ' on' : ''}${opts && opts.off ? ' off' : ''}" style="--c:${col}" data-a="${opts && opts.a || 'mis'}" data-mid="${mid}">
      <h4>${esc(m.name)} ${tgs.join(' ')}</h4>
      <div class="ln">Need <b>${m.tg + hard}</b> on the crew's dice (full reward ${m.gr + hard}) · danger ${m.dg} · up to ${m.max} · best: ${m.specs.map(s => X.specs[s].icon).join('')}</div>
      <div class="ln">Costs each joiner <b>${costTxt(join ? CG.missionCost(Object.assign({}, st, { mods: Object.assign({}, st.mods, { [me()]: CG.modsFor(st, me(), U.plan) }) }), me(), mid) : m.cost)}</b> · brings <b>${esc(rew || '—')}</b>${m.aeth ? ` · +${m.aeth} Æ` : ''}</div>
      ${join ? `<div class="who">${mineIds.map(c => `<span class="tagx" style="background:#2b2515">${X.specs[st.col[c].spec].icon} ${esc(st.col[c].name)}</span>`).join('')}${mineIds.length ? ` <span class="tiny">≈${est.toFixed(0)}: ${ch}</span>` : '<span class="tiny muted">Tap to send someone</span>'}</div>` : ''}
    </button>`;
  }

  // ---------- the side panel: what you can do now ----------
  function guideBox(k) {
    if (!U.guide || U.guide.seen[k] || !X.guide[k]) return '';
    return `<div class="guide">${esc(X.guide[k])}<br><button class="btn" data-a="gotit" data-k="${k}">Got it</button></div>`;
  }
  // the 💡 advice line: one plain sentence on what to do now
  function advice() {
    const st = U.st, step = st.step, s0 = me(), p = P(s0);
    if (st.over) return 'The game is over: see how it ended.';
    if (!step || step.who !== s0) return step ? `Wait: ${P(step.who).name} ${waitWhat(step)}` : 'Watch the round play out.';
    const k = step.k;
    if (k === 'place') return `Tap a lit plot to place your ${B[step.need[0]].short}. Keep a corner free for dirty buildings later.`;
    if (k === 'assign') {
      ensurePlan();
      const idle = CG.blds(st, s0).filter(b => !CG.isDark(st, b) && !Object.values(U.plan).some(x => x === 'b:' + b.iid));
      const free = CG.awake(st, s0).filter(c => CG.canWork(st, c) && (!U.plan[c.id] || U.plan[c.id] === 'rest'));
      if (idle.length && free.length) return `Staff your ${B[idle[0].id].short}: an idle building makes nothing and costs Forge.`;
      if (free.length >= 2) return `${free.length} people are free: send them on a mission (the President's pick pays track points).`;
      return 'Everyone has a job. Send them.';
    }
    if (k === 'build') {
      if (p.plots > 0 && CG.openable(st, s0).length) return 'Open your new plot first: tap a striped green square beside your land.';
      const mz = Math.max(...st.zA[s0]), z = st.zA[s0].indexOf(mz);
      if (mz >= 6) return `Your ${zoneName(z)} corner is poisoned (${mz} Aether): a Vault, Filtration or Recycling there would clean it.`;
      const can = X.BIDS.filter(b => !CG.canBuild(st, s0, b, true)).sort((a, b) => B[b].tier - B[a].tier);
      if (can.length) return `You can afford a ${B[can[0]].short} now. Pick it in the tree, then point at a plot to preview it.`;
      return p.stash.metal < 2 && !st.flags['req' + s0] ? 'Short of metal: ask the pot, or build nothing and save up.' : 'Nothing you can afford: end your build and save metal.';
    }
    if (k === 'order') return 'Obeying pleases the AI (more wake-ups). Exposing it moves the colony toward Doubt and the Reckoning.';
    if (k === 'law') return 'The law binds everyone, you included, until the next election.';
    if (k === 'find') return 'Keeping it quiet pleases the AI; showing the colony gives a truth card and moves it toward Doubt.';
    if (k === 'perk') return 'A blueprint lasts all game. Pick the one that fits your grid.';
    if (k === 'grant') return 'As President you give these plots to one leader: yourself, or a rival you want on your side.';
    return `Make your choice ${matchMedia('(max-width:760px)').matches ? 'below' : 'on the right'}.`;
  }
  function goalText() {
    const st = U.st, s0 = me(), p = P(s0);
    const nu = CG.nextUnlocks(st, s0).filter(u => !u.miss.length || (u.miss.length === 1 && p.bps > 0));
    const ts = CG.threatsFor(st, s0).filter(t => (t.s === s0 || t.all) && !t.blind).sort((a, b) => a.eta - b.eta)[0];
    const parts = [];
    const top = nu.sort((a, b) => b.tier - a.tier || a.cost - b.cost)[0];
    if (top) parts.push(`Next unlock: <b>${esc(B[top.bid].short)}</b> (T${top.tier}, ${top.cost} metal${top.rare ? ' + rare metal or artifact' : ''}; you have ${p.stash.metal})`);
    if (ts) parts.push(`<span style="color:#ff9a7a">${X.threats[ts.kind].icon} ${esc(X.threats[ts.kind].name)} on ${ts.all ? 'everyone' : 'your ' + zoneName(ts.z) + ' corner'} ${ts.eta <= 0 ? 'this round' : 'in ' + ts.eta}</span>`);
    return parts.join(' · ');
  }
  function renderPanel() {
    const st = U.st, step = st.step, mine = step && step.who === me();
    const ph = phaseKey(st);
    $('nowPh').innerHTML = `<b>${esc(PHNAME[step ? step.k : ph] || '')}</b>${step && !mine ? ` <span style="color:${seatCol(step.who)}">${esc(P(step.who).name)} is deciding…</span>` : mine ? ' <span style="color:var(--gilt)">your move</span>' : ''}`;
    $('nowGoal').innerHTML = `<span class="adv">💡 ${esc(advice())}</span>${st.round ? '<br>' + goalText() : ''}`;
    if (phone()) for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.t === U.tab);
    let h = '';
    if (phone() && U.tab !== 'do') {
      h = U.tab === 'crew' ? `<div class="sec"><h3>Your crew</h3><div style="display:flex;flex-wrap:wrap;gap:6px">${crewList().map(crewCard).join('')}</div></div>`
        : U.tab === 'colony' ? `<div class="box" style="margin-bottom:8px"><b style="color:var(--ai);letter-spacing:.1em">HALCYON</b><div style="font-family:var(--serif);font-style:italic">${esc(U.aiLast || '…')}</div></div><div class="box">${meHtml()}</div><div class="box" style="margin-top:8px">${czarsHtml()}</div>`
        : `<div class="box">${threatsHtml()}</div>`;
      $('pbody').innerHTML = h; return;
    }
    if (st.over) h = `<div class="sec"><h3>The game is over</h3><button class="btn go big" data-a="endsheet">See how it ended</button></div>`;
    else if (mine && busy()) { h = `<div class="sec muted small">…</div>`; U.needRender = true; }
    else if (mine) h = stepHtml(step);
    else h = waitHtml();
    $('pbody').innerHTML = h;
    if (mine && step.k === 'build') renderPreview(U.hover != null && U.bsel ? placeAt(U.hover) : null);
  }
  function waitHtml() {
    const st = U.st, step = st.step;
    const L = step ? lead(step.who) : null;
    let h = step ? `<div class="sec small"><span style="color:${seatCol(step.who)}"><b>${esc(P(step.who).name)}</b></span>, ${esc(L ? L.title : '')}, ${esc(waitWhat(step))}</div>` : '';
    h += `<div class="row" style="margin:0 0 10px"><button class="btn sm" data-a="skip">Skip ahead ▸▸</button><button class="btn sm ghost" data-a="log">Full log</button></div>`;
    const lines = st.log.filter(l => l.r === st.round).slice(-14).reverse(), mine = U.notes.filter(n => n.r === st.round).slice().reverse();
    if (mine.length) h += `<div class="sec"><h3>This round, for you</h3>${mine.map(n => `<div class="small" style="margin:3px 0;${n.rv ? 'color:var(--dim)' : ''}">${n.h}</div>`).join('')}</div>`;
    h += `<div class="sec"><h3>This round</h3>${lines.map(l => `<div class="small" style="margin:3px 0;${l.big ? 'color:#f0e6cc;font-weight:600' : 'color:var(--dim)'};${l.s ? `border-left:3px solid ${seatCol(l.s)};padding-left:6px` : ''}">${esc(l.text)}</div>`).join('')}</div>`;
    return h;
  }
  function waitWhat(step) {
    return ({ place: 'is placing their starting buildings.', law: 'is choosing a law.', order: 'is reading the AI\'s private order.', recommend: 'is picking a mission to back.', pitboss: 'is choosing which missions run.', assign: 'is sending their people.', hurt: 'is choosing who gets hurt.', sabotage: 'is out doing night work.', find: 'found something.', meet: 'met survivors out on the ice.', grant: 'is handing out land.', perk: 'is choosing a blueprint.', build: 'is building.', approve: 'is weighing a metal request.', foodcut: 'is deciding on a food cut.', energycut: 'is deciding on a power cut.', punish: 'is picking who to blame for the shortage.', aim: 'is aiming the planet\'s next strike.', rep: 'is deciding whether to hold a strike back.' })[step.k] || 'is deciding.';
  }
  const btn = (a, t, extra, cls) => `<button class="btn opt${cls ? ' ' + cls : ''}" data-a="${a}" ${extra || ''}>${t}</button>`;
  function stepHtml(step) {
    const st = U.st, k = step.k, s0 = me(), p = P(s0);
    let h = '';
    if (k === 'place') {
      if (!U.bsel || step.need.indexOf(U.bsel) < 0) U.bsel = step.need[0];
      h += guideBox('place');
      h += `<div class="sec"><h3>Place your starting buildings</h3>${step.need.map(b => btn('pickb', `<span class="t">${B[b].glyph} ${esc(B[b].name)}</span><span class="c">${B[b].size.join('×')} · makes ${rewTxt(B[b].make)} · +${B[b].aeth} Aether a round in its corner</span>`, `data-b="${b}"`, U.bsel === b ? 'on' : '')).join('')}
        <div class="row"><button class="btn sm" data-a="rot">↻ Rotate</button></div></div><div id="prev"></div>`;
      return h;
    }
    if (k === 'law') {
      h += guideBox('law');
      h += `<div class="sec"><h3>You are President. Pass a ${esc(X.tracks[st.ruling].name)} law</h3><p class="small muted">It binds every leader until the next election (round ${X.game.elections.find(r => r > st.round) || 'never'}).</p>${step.opts.map(id => { const l = lawDef(id); return btn('law', `<span class="t">${esc(l.name)}</span><span class="c">${esc(l.text)}</span>`, `data-id="${id}"`); }).join('')}</div>`;
      return h;
    }
    if (k === 'order') {
      const o = st.order, quiet = st.fear && st.fear.id === 'quiet';
      h += guideBox('order');
      h += `<div class="sec"><h3>A private order from HALCYON</h3><div class="box" style="border-color:var(--ai);font-family:var(--serif);font-size:16px;font-style:italic">“${esc(CG.orderText(st, o))}”</div><p class="small muted">You are the AI Systems Admin: only you see this.</p>
        ${btn('order', `<span class="t">Obey</span><span class="g">+1 Zenith, AI meter +1, the colony trusts a little more</span>`, 'data-c="obey"')}
        ${btn('order', `<span class="t">Change it</span><span class="c">Do the softer version: “${esc(CG.orderText(st, o, 'change'))}” No standing changes.</span>`, 'data-c="change"')}
        ${btn('order', `<span class="t">Defy it</span><span class="w">${st.law && st.law.id === 'oath' ? '−2' : '−1'} Zenith, AI meter −1. Quietly ignored.</span>`, 'data-c="defy"')}
        ${btn('order', `<span class="t">Expose it to the colony</span><span class="w">−2 Zenith, AI meter −2, <span class="g">+2 Verdant</span>, Doubt +2, and you draw a truth card.</span>`, 'data-c="expose"' + (quiet ? ' disabled' : ''))}${quiet ? '<p class="tiny muted">Quiet channel: nobody can expose an order this round.</p>' : ''}</div>`;
      return h;
    }
    if (k === 'recommend') {
      h += guideBox('president');
      h += `<div class="sec"><h3>As President, back one mission</h3><p class="small muted">If it succeeds, everyone on it gains on its track; leaders with 3+ awake who skip it lose 1.</p>${step.opts.map(m => missionCard(m, { a: 'rec' })).join('')}</div>`;
      return h;
    }
    if (k === 'pitboss') {
      if (!U.pbSel) { U.pbSel = step.forced.slice(); for (const m of [st.recAI, st.recPres].concat(st.board)) if (m && U.pbSel.indexOf(m) < 0 && U.pbSel.length < X.runMax) U.pbSel.push(m); }
      h += guideBox('pitboss');
      h += `<div class="sec"><h3>As Pit Boss, pick up to ${X.runMax} missions to run</h3>${st.board.map(m => missionCard(m, { a: 'pb', off: U.pbSel.indexOf(m) < 0 })).join('')}<button class="btn go big" data-a="pbgo">Run ${U.pbSel.length} mission${U.pbSel.length === 1 ? '' : 's'}</button></div>`;
      return h;
    }
    if (k === 'assign') {
      ensurePlan();
      h += guideBox('assign');
      const free = CG.awake(st, s0).filter(c => CG.canWork(st, c) && (!U.plan[c.id] || U.plan[c.id] === 'rest'));
      const idleB = CG.blds(st, s0).filter(b => !CG.isDark(st, b) && !Object.values(U.plan).some(x => x === 'b:' + b.iid));
      if (Object.keys(step.forced || {}).length) h += `<div class="box small" style="border-color:var(--ai);margin-bottom:8px">◉ You are Devoted: the AI takes ${Object.keys(step.forced).map(c => esc(st.col[c].name)).join(' and ')} for its mission. Each may be hurt.</div>`;
      h += `<div class="sec"><h3>Send your people</h3><p class="small">${free.length ? `<b>${free.length} free</b>: ${free.map(c => `<a href="#" data-a="selc" data-cid="${c.id}" style="color:${U.selC === c.id ? '#fff' : 'var(--gilt)'}">${X.specs[c.spec].icon}${esc(c.name)}</a>`).join(' ')}` : 'Everyone has a job.'}${idleB.length ? ` · <span style="color:#ff9a7a">${idleB.length} idle building${idleB.length > 1 ? 's' : ''} (cost Forge)</span>` : ''}</p>
        <div class="row" style="margin-top:0"><button class="btn sm" data-a="autoplan">Suggest a plan</button><button class="btn sm ghost" data-a="clearplan">Clear</button></div></div>`;
      if (phone()) h += `<div class="sec"><div style="display:flex;flex-wrap:wrap;gap:5px">${crewList().map(crewCard).join('')}</div></div>`;
      h += `<div class="sec"><h3>Missions this round</h3>${st.run.map(m => missionCard(m, { assign: 1 })).join('')}${st.board.filter(m => st.run.indexOf(m) < 0).length ? `<p class="tiny muted">Not running: ${st.board.filter(m => st.run.indexOf(m) < 0).map(m => esc(CG.mdef(m).name)).join(', ')}.</p>` : ''}</div>`;
      h += `<button class="btn go big" data-a="sendplan">Send them</button>`;
      return h;
    }
    if (k === 'hurt') {
      h += `<div class="sec"><h3>An accident on ${esc(CG.mdef(step.mid).name)}</h3><p class="small">As Pit Boss, you decide who is hurt. A wounded colonist hit again dies.</p>${step.pool.map(cid => { const c = st.col[cid]; return btn('hurt', `<span class="t" style="color:${seatCol(c.owner)}">${esc(c.name)} (${esc(nm(c.owner))})</span><span class="c">${X.specs[c.spec].name}, ${c.health === 2 ? 'healthy' : 'already wounded: this kills them'}</span>`, `data-cid="${cid}"`); }).join('')}</div>`;
      return h;
    }
    if (k === 'sabotage') {
      h += `<div class="sec"><h3>Night work: switch off one rival building next round</h3>${SEATS.filter(s => s !== s0).map(s => `<p class="small" style="color:${seatCol(s)};margin:6px 0 2px"><b>${esc(P(s).name)}</b></p>` + CG.blds(st, s).map(b => btn('sab', `<span class="t">${B[b.id].glyph} ${esc(B[b.id].name)}</span>`, `data-iid="${b.iid}"`)).join('')).join('')}</div>`;
      return h;
    }
    if (k === 'find') {
      const f = X.finds[step.tier].find(x => x.id === step.id), item = f.item === 'bp' ? 'a blueprint (skip one prerequisite)' : X.res[f.item].name.toLowerCase();
      h += `<div class="sec"><h3>Your crew found something: ${esc(f.name)}</h3><div class="box" style="font-family:var(--serif);font-size:15px">${esc(f.text)}</div><p class="small">It is worth ${esc(item)}.</p>
        ${btn('find', `<span class="t">Keep it quiet</span><span class="c">You get ${esc(item)}. AI meter +1. The colony trusts the AI a little more.${f.item !== 'bp' ? ' +1 Dusk.' : ''}</span>`, 'data-c="keep"')}
        ${btn('find', '<span class="t">Sell it on the black market</span><span class="c">+2 Dusk, up to 3 metal from the pot, 1 trade goods.</span>', 'data-c="sell"')}
        ${btn('find', `<span class="t">Show the colony</span><span class="g">+1 Verdant, a truth card. ${f.item === 'bp' ? 'Everyone gets the blueprint.' : 'It goes to the pot.'}</span><span class="w">AI meter −1. Doubt +${step.tier === 'deep' ? 2 : 1}.</span>`, 'data-c="share"')}</div>`;
      return h;
    }
    if (k === 'meet') {
      const g = X.survivors.find(x => x.id === step.sid);
      h += `<div class="sec"><h3>Survivors: ${esc(g.name)}</h3><div class="box" style="font-family:var(--serif);font-size:15px">${esc(g.text)}</div>
        ${btn('meet', `<span class="t">Bring them home</span><span class="g">${g.n} new colonist${g.n > 1 ? 's' : ''}, loyalty known.</span><span class="w">AI meter −1, Doubt +1.</span>`, 'data-c="home"')}
        ${btn('meet', '<span class="t">Leave them be</span><span class="c">Nothing changes. (A rebel leader may take them in.)</span>', 'data-c="leave"')}</div>`;
      return h;
    }
    if (k === 'grant') {
      h += `<div class="sec"><h3>As President, grant ${step.n} plots of land</h3>${SEATS.map(s => btn('grant', `<span class="t" style="color:${seatCol(s)}">${esc(nm(s))}</span><span class="c">${P(s).open.filter(Boolean).length} plots open, ${CG.blds(st, s).length} buildings</span>`, `data-s="${s}"`)).join('')}</div>`;
      return h;
    }
    if (k === 'perk') {
      h += `<div class="sec"><h3>Pick 1 of 3 blueprints</h3><div class="card3">${step.opts.map(id => `<button class="pk" data-a="perk" data-id="${id}"><b>${esc(X.perks[id].name)}</b><span>${esc(X.perks[id].text)}</span></button>`).join('')}</div></div>`;
      return h;
    }
    if (k === 'build') return buildHtml(step);
    if (k === 'approve') {
      h += `<div class="sec"><h3>As Resource Czar: ${esc(P(step.for).name)} asks for ${step.n} metal from the pot</h3><p class="small">The pot holds ${st.pot.metal} metal.</p>${btn('approve', '<span class="t">Approve</span>', 'data-ok="1"')}${btn('approve', '<span class="t">Refuse</span>', 'data-ok="0"')}</div>`;
      return h;
    }
    if (k === 'foodcut' || k === 'energycut') {
      const food = k === 'foodcut';
      h += `<div class="sec"><h3>As ${food ? 'Food' : 'Energy'} Czar, cut a rival?</h3><p class="small muted">${food ? 'They lose 1 food from their stash (or owe 1 more to the pot).' : 'Their newest building makes 1 less next round.'}</p>${SEATS.filter(s => s !== s0).map(s => btn('cut', `<span class="t" style="color:${seatCol(s)}">${esc(P(s).name)}</span><span class="c">score ${CG.total(st, s)}</span>`, `data-s="${s}"`)).join('')}${btn('cut', '<span class="t">Nobody</span>', 'data-s=""')}</div>`;
      return h;
    }
    if (k === 'punish') {
      h += `<div class="sec"><h3>${esc(X.res[step.res].name)} shortage of ${step.n}: who is blamed?</h3>
        ${btn('punish', `<span class="t" style="color:${seatCol(step.low)}">${esc(nm(step.low))}: lowest producer</span><span class="c">made ${P(step.low).made[step.res]} this round</span>`, 'data-p="low"')}
        ${btn('punish', `<span class="t" style="color:${seatCol(step.high)}">${esc(nm(step.high))}: highest consumer</span><span class="c">used ${P(step.high).use[step.res]} this round</span>`, 'data-p="high"')}
        <p class="tiny muted">${step.res === 'energy' ? 'Blackout: their pods stay shut and buildings go dark next round.' : 'Their people get hurt unless their stash covers it.'}</p></div>`;
      return h;
    }
    if (k === 'aim') {
      h += `<div class="sec"><h3>As Planet Rep: a ${esc(X.threats[step.kind].name.toLowerCase())} is coming. Aim it.</h3><p class="small muted">${esc(X.threats[step.kind].text)}</p>${step.opts.map(s => btn('aim', `<span class="t" style="color:${seatCol(s)}">${esc(nm(s))}</span><span class="c">${CG.gridAeth(st, s)} Aether on their grid</span>`, `data-s="${s}"`)).join('')}</div>`;
      return h;
    }
    if (k === 'rep') {
      h += `<div class="sec"><h3>As Planet Rep: strikes land now</h3>${step.opts.map(id => { const t = st.threats.find(x => x.id === id); return btn('rep', `<span class="t">Hold back the ${esc(X.threats[t.kind].name)}</span><span class="c">aimed at ${t.all ? 'everyone' : t.s ? esc(nm(t.s)) : 'the dirtiest grid'}: lands a round later</span>`, `data-id="${id}"`); }).join('')}${btn('rep', '<span class="t">Let them land</span>', 'data-id=""')}</div>`;
      return h;
    }
    return `<div class="sec">…</div>`;
  }
  function buildHtml(step) {
    const st = U.st, s0 = me(), p = P(s0);
    let h = guideBox('build');
    if (p.plots > 0 && CG.openable(st, s0).length) h += `<div class="box small" style="border-color:#7a9a4a;margin-bottom:8px">⊞ You have <b>${p.plots} plot${p.plots > 1 ? 's' : ''}</b> to open. Tap a striped green plot beside your land.</div>`;
    if (U.replacing && st.B[U.replacing] && U.bsel) { const o = B[st.B[U.replacing].id], back = Math.floor(o.cost / 2); h += `<div class="box small" style="border-color:#ff8a6a;margin-bottom:8px">Replacing your <b>${esc(o.short)}</b> with ${aN(B[U.bsel].short)} <b>${esc(B[U.bsel].short)}</b>: you get ${back} metal back and ${payTxt(CG.costOf(st, s0, U.bsel), back)}. Tap a lit plot over the old spot.<div class="row"><button class="btn sm ghost" data-a="unpick">Cancel</button></div></div>`; }
    if (U.bsel) h += `<div id="prev" style="display:none;margin:0 0 8px"></div>`;
    h += `<div class="sec"><h3>Build <small class="muted" style="font-family:var(--sans);font-size:12px">${resI('metal', p.stash.metal)} metal${p.stash.rare ? ' · ' + resI('rare', p.stash.rare) : ''}${p.stash.art ? ' · ' + resI('art', p.stash.art) : ''}${p.bps ? ` · 📜 ${p.bps} blueprint` : ''}</small></h3>${treeHtml()}</div>`;
    h += `<div class="row">${U.bsel ? '<button class="btn sm" data-a="rot">↻ Rotate</button><button class="btn sm ghost" data-a="unpick">Cancel</button>' : ''}</div>`;
    const wd = st.flags['req' + s0], hoard = st.fear && st.fear.id === 'hoarding';
    h += `<div class="row">${btn('withdraw', `<span class="t">Ask the pot for ${st.law && st.law.id === 'freetrade' ? 3 : 2} metal</span><span class="c">${wd ? 'asked already' : hoard ? 'Hoarding: no withdrawals' : st.cz.resource && st.cz.resource !== s0 ? 'the Resource Czar (' + esc(nm(st.cz.resource)) + ') decides' : 'no approval needed'} · pot ${st.pot.metal}</span>`, wd || hoard || !st.pot.metal ? 'disabled' : '')}</div>`;
    const mineB = CG.blds(st, s0);
    if (mineB.length && !U.replacing) h += `<div class="sec"><h3 style="font-size:14px">Scrap or replace <small class="muted" style="font-family:var(--sans);font-size:12px">half the metal back</small></h3><div class="bchips">${mineB.map(b => `<button class="btn chip" data-a="bmenu" data-iid="${b.iid}">${B[b.id].glyph} ${esc(B[b.id].short)}<small>scrap +${Math.floor(B[b.id].cost / 2)}</small></button>`).join('')}</div></div>`;
    if (p.stash.goods > 0) h += `<div class="sec small">Trade goods (${p.stash.goods}): ${RES4.map(r => `<button class="btn sm" data-a="trade" data-r="${r}">→ ${X.res[r].short}</button>`).join(' ')} <span class="muted">+1 Dusk each</span></div>`;
    h += `<button class="btn go big" data-a="donebuild">${p.builtR ? 'Done building' : 'Build nothing this round'}</button>`;
    return h;
  }
  function treeHtml() {
    const st = U.st, s0 = me(), p = P(s0);
    const lines = ['o2', 'food', 'energy', 'metal', 'waste'];
    let h = `<div id="tree"><span></span><span class="th2">Tier 1</span><span class="th2">Tier 2</span><span class="th2">Tier 3 (+rare/artifact)</span>`;
    const nextTop = {};
    for (const l of lines) {
      h += `<span class="lh" style="color:${LINE_COL[l]}">${esc(X.lines[l])}</span>`;
      for (let t = 1; t <= 3; t++) {
        const ids = X.BIDS.filter(b => B[b].line === l && B[b].tier === t);
        h += `<div style="display:flex;flex-direction:column;gap:3px">${ids.map(bid => {
          const d = B[bid], have = CG.blds(st, s0).filter(b => b.id === bid).length, why = CG.canBuild(st, s0, bid, true), miss = d.needs.filter(n => !CG.has(st, s0, n));
          const room = why === null && !CG.placements(st, s0, bid).length;
          const cls = why === null ? (room ? 'noroom' : 'can') : have ? 'have' : miss.length && !(miss.length === 1 && p.bps) && !p.bpFor[bid] ? 'lock' : 'next';
          const sub = have && why ? `built${have > 1 ? ' ×2' : ''}` : room ? 'no room: tap to make room' : why === null ? `${CG.costOf(st, s0, bid)} metal${miss.length && !p.bpFor[bid] ? ' + 📜' : ''}` : why;
          return `<button class="tb ${cls}${U.bsel === bid ? ' sel' : ''}" data-a="pickb" data-b="${bid}" title="${esc(d.name)}"><b>${d.glyph} ${esc(d.short)}</b><small>${esc(sub)}</small></button>`;
        }).join('')}</div>`;
      }
    }
    return h + '</div>';
  }

  // ---------- one click handler for everything with data-a ----------
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
    if (el.closest('#grid')) return; // the grid has its own handler
    e.preventDefault();
    const a = el.dataset.a, st = U.st;
    Snd.unlock();
    switch (a) {
      case 'gotit': U.guide.seen[el.dataset.k] = 1; Snd.play('tap'); render(); return;
      case 'th': if (U.thOpen === el.dataset.id) { U.thOpen = null; showCard('t', el.dataset.id); } else U.thOpen = el.dataset.id; render(); return;
      case 'rival': showCard('r', el.dataset.s); return;
      case 'truth': truthSheet(el.dataset.id); return;
      case 'log': logSheet(); return;
      case 'skip': U.speed = 4; skipBeats(); caption('Skipping ahead at 4×. Tap the speed button to slow down.'); try { localStorage.setItem('cg:speed', '4'); } catch (er) { /* blocked */ } render(); return;
      case 'endsheet': U.ended = false; endGame(); return;
      case 'pause': pause(); return;
      case 'tourNext': tourStep(1); return;
      case 'tourEnd': endTour(); return;
      case 'card': showCard(el.dataset.k, el.dataset.id); return;
      case 'czinfo': czarSheet(el.dataset.cz); return;
      case 'stashinfo': stashSheet(); return;
    }
    if (!st || !st.step || st.step.who !== me()) return;
    switch (a) {
      case 'pickb': { const b = el.dataset.b; if (st.step.k === 'build') { const why = CG.canBuild(st, me(), b, true); if (why) { showInfoOnly(b); return; } if (!U.replacing && !CG.placements(st, me(), b).length) { noRoom(b); return; } } if (U.replacing && st.step.k === 'build') { if (replaceOpts(U.replacing).indexOf(b) < 0) { caption(`A ${esc(B[b].short)} can't go in that spot.`, 'bad'); return; } U.bsel = b; } else U.bsel = U.bsel === b && st.step.k === 'build' ? null : b; U.rot = 0; U.tap = null; Snd.play('tap'); render(); return; }
      case 'unpick': U.bsel = null; U.replacing = null; render(); return;
      case 'bmenu': bMenu(el.dataset.iid); return;
      case 'rot': U.rot = 1 - U.rot; drawGhost(); return;
      case 'law': act({ type: 'law', id: el.dataset.id }); return;
      case 'order': act({ type: 'order', choice: el.dataset.c }); return;
      case 'rec': act({ type: 'recommend', mid: el.dataset.mid }); return;
      case 'pb': { const m = el.dataset.mid; if (st.step.forced.indexOf(m) >= 0) { caption('That one must run.'); return; } const i = U.pbSel.indexOf(m); if (i >= 0) U.pbSel.splice(i, 1); else if (U.pbSel.length < X.runMax) U.pbSel.push(m); else caption(`At most ${X.runMax}.`); render(); return; }
      case 'pbgo': if (act({ type: 'run', mids: U.pbSel })) U.pbSel = null; return;
      case 'selc': { const c = st.col[el.dataset.cid]; if (st.step.k !== 'assign') return; if (!CG.canWork(st, c)) { caption(`${c.name}: ${jobLabel(c)}.`); return; } U.selC = U.selC === c.id ? null : c.id; Snd.play('tap'); render(); if (U.selC) caption(`${c.name} selected: tap a building on your grid, or a mission.`); return; }
      case 'mis': assignToMission(el.dataset.mid); return;
      case 'autoplan': { const pl = CG.botAction(st, me()); if (pl && pl.plan) { U.plan = Object.assign({}, pl.plan); U.selC = null; Snd.play('pick'); render(); caption('A suggested plan: change anything you like, then send them.'); } return; }
      case 'clearplan': U.plan = {}; for (const k of Object.keys(st.step.forced || {})) U.plan[k] = st.step.forced[k]; render(); return;
      case 'sendplan': { const idle = CG.blds(st, me()).filter(b => !CG.isDark(st, b) && !Object.values(U.plan).some(x => x === 'b:' + b.iid)); const free = CG.awake(st, me()).filter(c => CG.canWork(st, c) && (!U.plan[c.id] || U.plan[c.id] === 'rest')); if (idle.length && free.length && !U.warned) { U.warned = 1; caption(`${idle.length} building${idle.length > 1 ? 's are' : ' is'} idle and ${free.length} people are free. Idle buildings cost Forge. Tap Send again to go anyway.`); return; } U.warned = 0; act({ type: 'assign', plan: U.plan }); return; }
      case 'hurt': act({ type: 'hurt', cid: el.dataset.cid }); return;
      case 'sab': act({ type: 'sabotage', iid: el.dataset.iid }); return;
      case 'find': act({ type: 'find', choice: el.dataset.c }); return;
      case 'meet': act({ type: 'meet', choice: el.dataset.c }); return;
      case 'grant': act({ type: 'grant', to: el.dataset.s }); return;
      case 'perk': act({ type: 'perk', id: el.dataset.id }); return;
      case 'withdraw': act({ type: 'withdraw' }); return;
      case 'trade': act({ type: 'trade', res: el.dataset.r }); return;
      case 'donebuild': if (act({ type: 'done' })) { U.bsel = null; U.replacing = null; } return;
      case 'approve': act({ type: 'approve', ok: el.dataset.ok === '1' }); return;
      case 'cut': act({ type: 'cut', target: el.dataset.s || null }); return;
      case 'punish': act({ type: 'punish', pick: el.dataset.p }); return;
      case 'aim': act({ type: 'aim', s: el.dataset.s }); return;
      case 'rep': act({ type: 'rep', id: el.dataset.id || null }); return;
    }
  });
  // the build checklist: every condition for a building, met or not
  function whyNot(bid) {
    const st = U.st, s0 = me(), p = P(s0), d = B[bid], miss = d.needs.filter(n => !CG.has(st, s0, n));
    const have = CG.blds(st, s0).filter(b => b.id === bid).length;
    return [
      [have < X.maxCopies[d.tier], `Fewer than ${X.maxCopies[d.tier]} on your grid (you have ${have})`],
      [!miss.length || !!p.bpFor[bid] || (miss.length === 1 && p.bps > 0), d.needs.length ? `Prerequisites standing: ${d.needs.map(n => B[n].short + (CG.has(st, s0, n) ? ' ✓' : ' ✗')).join(', ')}${miss.length === 1 && p.bps ? ' (a blueprint covers one)' : ''}` : 'No prerequisites'],
      [p.stash.metal >= CG.costOf(st, s0, bid), `${CG.costOf(st, s0, bid)} metal (you have ${p.stash.metal})`],
      [d.tier < 3 || p.stash.rare + p.stash.art > 0, d.tier === 3 ? `A rare metal or an artifact (you have ${p.stash.rare + p.stash.art})` : 'No rare metal needed'],
      [CG.placements(st, s0, bid).length > 0, `Room for ${d.size.join('×')} on your open land`]
    ];
  }
  function showInfoOnly(bid) { modal({ dismiss: 1, html: `<div>${previewHtml(bid, null)}</div><p class="small"><b>Checklist</b></p>${whyNot(bid).map(([ok, t]) => `<div class="chk ${ok ? 'yes' : 'no'}">${ok ? '✓' : '✗'} ${esc(t)}</div>`).join('')}${B[bid].needs.length ? `<p class="small muted">Needs on your grid: ${B[bid].needs.map(n => esc(B[n].name) + (CG.has(U.st, me(), n) ? ' ✓' : '')).join(', ')}.</p>` : ''}`, ok: 'Close' }); }
  for (const b of $('tabs').children) b.onclick = () => { U.tab = b.dataset.t; Snd.play('tap'); render(); };

  // ---------- playing back what happened ----------
  function floatAt(iid, text, color, delay, dy, small) {
    const st = U.st, b = st.B[iid]; if (!b || b.owner !== me()) return;
    setTimeout(() => {
      const c = cellPx(), el = document.createElement('div'); el.className = 'float' + (small ? ' sm' : '');
      if (Array.isArray(text)) { el.classList.add('stack'); el.style.maxWidth = Math.max(56, b.w * c - 4) + 'px'; if (b.w * c < 120) el.classList.add('narrow'); for (const [t, col, sm] of text) { const d = document.createElement('div'); d.textContent = t; d.style.color = col; if (sm) d.className = 'sm'; el.appendChild(d); } } else { el.textContent = text; el.style.color = color || '#fff'; }
      el.style.left = (b.x * c + b.w * c / 2) + 'px'; el.style.top = (b.y * c + b.h * c / 2 - 12 + (dy || 0)) + 'px';
      $('gfx').appendChild(el); setTimeout(() => el.remove(), Array.isArray(text) ? 2300 : 1700);
    }, (delay || 0) * 1000 / U.speed);
  }
  function flashRival(s) { const el = document.querySelector(`.rv[data-s="${s}"]`); if (el) { el.animate([{ boxShadow: '0 0 0 3px #f6dc96' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 700 }); } }
  function shake() { const a = $('app'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake'); }
  function tickPot() { // numbers tick toward the pot's real values
    if (!U.st || !U.potGoal) return;
    for (const k of RES4) {
      const goal = U.potGoal[k], cur = U.disp[k] == null ? goal : U.disp[k];
      if (cur === goal) { U.disp[k] = goal; continue; }
      const nx = cur + Math.sign(goal - cur) * Math.max(1, Math.round(Math.abs(goal - cur) / 6));
      U.disp[k] = nx; const el = document.querySelector(`[data-pot="${k}"]`); if (el) { el.innerHTML = `${resI(k)} ${nx}`; }
      if (goal > cur) Snd.play('coin', (nx % 6));
    }
  }
  function play(evs) {
    const st = U.st, s0 = me();
    let pays = [], tracks = {}, mineT = [], mineS = [], tileT = {};
    // the round these events belong to (a 'round' event moves it on)
    let curR = st.round; { const re = evs.find(e => e.t === 'round'); if (re) curR = re.r - 1; }
    // your stash shows its old numbers until each change's reason plays, then moves with it
    { const sev = evs.filter(e => e.t === 'stash' && e.s === s0); if (sev.length && !U.sshow) { U.sshow = {}; for (const k of STASHK) U.sshow[k] = stashNow(k) - sev.filter(e => e.k === k).reduce((a, e) => a + e.n, 0); } }
    const flushPays = () => {
      if (!pays.length) return;
      const list = pays, tt = tileT; pays = []; tileT = {};
      beat(0, () => { if (U.map) setMap(false); });
      beat(1.5, () => {
        let i = 0;
        for (const e of list) {
          if (e.s !== s0) { flashRival(e.s); continue; }
          if (e.dark) { floatAt(e.iid, 'dark', '#ff8a6a', i * 0.12); continue; }
          if (e.idle) { floatAt(e.iid, 'idle: −Forge', '#ffb39a', i * 0.12); continue; }
          const parts = Object.keys(e.pay || {}).filter(k => k !== 'clean' && k !== 'tithe' && k !== 'adj').map(k => `+${e.pay[k]}${X.res[k].icon}`);
          if (e.pay && e.pay.tithe) parts.push(`(${e.pay.tithe} to pot)`);
          if (e.pay && e.pay.clean) parts.push(`−${e.pay.clean}Æ`);
          if (e.aeth) parts.push(`+${e.aeth}Æ`);
          // one card per building: what it made, standing the crew earned here, and what the neighbours did
          const lines = [[parts.join(' ') || '✓', '#f6efd0']];
          const tk = tt[e.iid]; if (tk) lines.push([Object.keys(tk).map(k => `${sgn(tk[k])} ${X.tracks[k].name}`).join(' '), '#f0dfb0', 1]);
          const adj = []; if (e.pay && e.pay.adj) adj.push(`+${e.pay.adj}${X.res.food.icon} from neighbours`); if (e.relayUp) adj.push(`upkeep −${e.relayUp}: Relay beside`);
          if (adj.length) lines.push([adj.join(' · '), '#a6e0a0', 1]);
          floatAt(e.iid, lines, null, i * 0.14, -8 * (lines.length - 1));
          i++; setTimeout(() => Snd.play('coin', i), i * 140 / U.speed);
        }
        if (U.guide && !U.guide.seen.results) guideModal('results');
      });
      flushNotes();
    };
    // one beat for every change to your standing and stash since the last one, each line with its reason
    const flushNotes = () => {
      const T = mineT, S = mineS, others = tracks, r = curR; mineT = []; mineS = []; tracks = {};
      for (const s of Object.keys(others)) { const o = others[s], tot = TR.reduce((a, k) => a + (o[k] || 0), 0); if (TR.some(k => o[k])) note(r, `<span style="color:${seatCol(s)}">${esc(P(s).name)}</span> ${sgn(tot)} standing (${TR.filter(k => o[k]).map(k => `${X.tracks[k].name} ${sgn(o[k])}`).join(', ')})`, 1); }
      if (!T.length && !S.length) return;
      const merge = (list, key) => { const m = []; for (const e of list) { const f = m.find(x => key(x) === key(e)); if (f) f.n += e.n; else m.push(Object.assign({}, e)); } return m.filter(x => x.n); };
      const lines = merge(T, e => e.k + '|' + e.why).map(e => trLine(e.k, e.n, e.why)).concat(merge(S, e => e.k + '|' + e.why).map(e => stLine(e.k, e.n, e.why)));
      if (!lines.length) return;
      beat(0.9, () => {
        const sum = {}; for (const e of T) sum[e.k] = (sum[e.k] || 0) + e.n; U.trk = sum; U.trkSum = T.reduce((a, e) => a + e.n, 0);
        const sd = {}; for (const e of S) { sd[e.k] = (sd[e.k] || 0) + e.n; if (U.sshow) U.sshow[e.k] = (U.sshow[e.k] || 0) + e.n; } U.sdelta = sd;
        for (const l of lines) note(r, l);
        const mx = phone() ? 3 : 4, shown = lines.length > mx ? lines.slice(0, mx - 1).concat([`<span class="muted">and ${lines.length - mx + 1} more: see ${phone() ? 'the You tab' : 'Latest, under Your standing'}</span>`]) : lines;
        caption(shown.map(l => `<div class="nl">${l}</div>`).join(''), 'note', 2.4 + 0.7 * shown.length);
        renderTop(); renderLeft(); if (phone()) renderGrid();
        let i = 0; for (const k of Object.keys(sum)) if (sum[k]) setTimeout(() => Snd.play('track', i++), i * 90);
        if (sd.metal > 0) Snd.play('coin', 2);
        setTimeout(() => { U.trk = {}; U.trkSum = 0; U.sdelta = null; if (U.st) { renderTop(); if (phone()) renderGrid(); } }, 2600 / Math.sqrt(U.speed));
      });
    };
    const flushTracks = flushNotes;
    // new colonists: who, how many, and why that many (the AI's wake-up rule)
    const wakeNote = (cids, why) => beat(1.2, () => {
      const cs = cids.map(id => U.st.col[id]).filter(Boolean);
      const who = cs.map(c => `${esc(c.name)} (${X.specs[c.spec].name}, ${c.lk ? 'loyal to ' + X.tracks[c.loyal].name : 'seems ' + X.tracks[c.guess].name + '?'})`).join(', ');
      const h = cs.length ? `<b>❄ ${cs.length} colonist${cs.length > 1 ? 's' : ''} woke</b> for you: ${who}. <span class="why">Why: ${esc(why)}.</span>` : `<b>❄ No colonists woke for you.</b> <span class="why">Why: ${esc(why)}.</span>`;
      caption(h, cs.length ? 'good' : '', 4.5); note(curR, h); renderCrew(); renderLeft(); if (cs.length) Snd.play('good');
    });
    // a Czar seat changing hands: who, which seat, why, and what the seat does
    const czarNote = e => {
      const d = X.czars[e.cz], mine = e.s === s0 || e.from === s0;
      const h = e.s ? `<b>${d.icon} ${esc(nm(e.s))} ${e.s === s0 ? 'are' : 'is'} now ${esc(d.name)}</b>${e.from && e.from !== e.s ? ` (was ${esc(nm(e.from))})` : ''}: ${esc(e.why)}.${mine && e.s === s0 ? ` <span class="why">The ${esc(d.name)}: ${esc(d.does)}</span>` : ''}`
        : `<b>${d.icon} ${esc(nm(e.from))} ${e.from === s0 ? 'lose' : 'loses'} the ${esc(d.name)} seat</b>: ${esc(e.why)}.`;
      if (e.cz === 'president' && e.how === 'elected') { U.presWhy = e; note(curR, h, !mine); return; } // the election sheet says it
      if (!mine) { note(curR, h, 1); return; }
      beat(1.5, () => { caption(h, 'czar', 6); note(curR, h); renderLeft(); Snd.play(e.s === s0 ? 'good' : 'bad'); });
    };
    for (const e of evs) {
      switch (e.t) {
        case 'round': flushPays(); flushTracks(); curR = e.r; beat(0.2, () => { U.out = {}; syncCrowd(); }); beat(1.1, () => { caption(`<b>Round ${e.r}</b>`); aiSay('round'); if (U.guide && e.r === 2 && !U.guide.seen.end) guideModal('end'); }); break;
        case 'wake': if (e.s === s0 && e.why) wakeNote([e.cid], e.why); break;
        case 'wakes': if (e.s === s0) wakeNote(e.cids, e.why); break;
        case 'czar': czarNote(e); break;
        case 'stash': if (e.s === s0) mineS.push(e); break;
        case 'fear': beat(2.0, () => showFear(e)); break;
        case 'election': beat(0, () => electionModal(e)); break;
        case 'law': beat(1.0, () => { caption(`⚖ ${esc(nm(e.s))} pass${e.s === s0 ? '' : 'es'} a law: <b>${esc(lawDef(e.id).name)}</b>. ${esc(lawDef(e.id).text)}`); }); break;
        case 'expose': beat(2.0, () => { caption(`<b>${esc(nm(e.s))}</b> expose${e.s === s0 ? '' : 's'} the AI's order: “${esc(e.text)}”`, 'bad'); aiSay('expose'); Snd.play('fear'); }); break;
        case 'answer': if (e.s === s0 && e.choice === 'obey') beat(0.4, () => aiSay('obey')); if (e.s === s0 && e.choice === 'defy') beat(0.4, () => aiSay('defy')); break;
        case 'truth': if (e.s === s0) beat(0, () => truthSheet(e.id, true)); else beat(0.8, () => caption(`${esc(P(e.s).name)} draws a truth card.`)); break;
        case 'mission': if (!e.empty) { flushPays(); flushNotes(); missionBeat(e); } break;
        case 'reward': break; // what your crew brings home shows as stash lines, each with the mission's name
        case 'hurt': beat(0.7, () => { const c = U.st.col[e.cid]; caption(`${esc(c.name)} (${esc(nm(e.s))}) is wounded.`, 'bad'); if (e.s === s0) Snd.play('bad'); }); break;
        case 'dead': beat(1.4, () => { const c = U.st.col[e.cid]; caption(`<b>${esc(c.name)}</b> of ${esc(nm(e.s))} is ${e.harvest ? 'taken below and never comes back' : 'killed'}.`, 'bad'); if (e.s === s0) { Snd.play('bad'); shake(); } }); break;
        case 'pay': pays.push(e); break;
        case 'track': if (e.s === s0) { mineT.push(e); if (e.iid) { const t = tileT[e.iid] = tileT[e.iid] || {}; t[e.k] = (t[e.k] || 0) + e.n; } } else (tracks[e.s] = tracks[e.s] || {})[e.k] = ((tracks[e.s] || {})[e.k] || 0) + e.n; break;
        case 'meter': if (e.s === s0) beat(0.5, () => caption(`AI meter ${e.n > 0 ? '+' : ''}${e.n} (${esc(e.why)}): now ${X.zones.find(z => e.to >= z.min && e.to <= z.max).name}.`)); break;
        case 'doubt': beat(0.6, () => { caption(`${e.n > 0 ? 'Doubt' : 'Trust'} ${e.n > 0 ? '+' + e.n : '+' + (-e.n)}: ${esc(e.why)}.`); Snd.mood(clamp(e.to / X.doubt.max, 0, 1)); if (e.to >= 9 && e.n > 0 && Math.random() < 0.5) aiSay('doubt'); if (e.to <= 3 && e.n < 0 && Math.random() < 0.5) aiSay('trust'); renderTop(); }); break;
        case 'built': flushPays(); beat(e.s === s0 ? 0.9 : 0.6, () => {
          U.fresh = { [e.iid]: 1 }; setTimeout(() => { U.fresh = null; }, 700); Snd.play('build');
          if (e.s !== s0) { flashRival(e.s); caption(`${esc(P(e.s).name)} builds a ${esc(B[e.bid].name)}.`); }
          if (e.ai === 'heavy' && U.st.round) aiSay('heavy'); if (e.ai === 'clean' && U.st.round) aiSay('clean');
          render();
        }); flushNotes(); break;
        case 'open': if (e.s === s0) beat(0.2, () => Snd.play('land')); break;
        case 'burn': flushPays(); flushTracks(); beat(1.2, () => { const sh = Object.keys(e.short || {}); if (sh.length) { caption(`The colony runs short: ${sh.map(k => `${e.short[k]} ${X.res[k].name.toLowerCase()}`).join(', ')}.`, 'bad'); Snd.play('bad'); shake(); } else caption('The colony breathes easy: no shortage this round.', 'good'); if (U.guide && !U.guide.seen.burn) guideModal('burn'); }); break;
        case 'punish': beat(1.3, () => { caption(e.covered ? `${esc(nm(e.s))} ${e.s === s0 ? 'are' : 'is'} blamed, but the AI covers for ${e.s === s0 ? 'you' : 'them'}.` : `${esc(nm(e.s))} ${e.s === s0 ? 'are' : 'is'} blamed for the ${X.res[e.k].name.toLowerCase()} shortage: ${esc(e.what || 'nothing more')}.`, 'bad'); if (e.s === s0 && !e.covered) { Snd.play('bad'); shake(); } }); break;
        case 'threat': beat(1.2, () => { const t = e.th, T = X.threats[t.kind]; Snd.play('threat'); caption(`${T.icon} <b>${esc(T.name)}</b> coming${t.all ? ' for everyone' : t.s ? ` at ${t.s === s0 ? 'your' : esc(P(t.s).name) + '\'s'} ${zoneName(t.z)} corner` : ''} in ${T.eta} round${T.eta > 1 ? 's' : ''}.`, t.s === s0 ? 'bad' : ''); render(); if (U.guide && !U.guide.seen.threats) guideModal('threats'); }); break;
        case 'strike': beat(e.fizzle ? 1.0 : 1.6, () => strikeFx(e)); break;
        case 'wreck': beat(0.8, () => caption(`The quake wrecks ${esc(poss(e.s))} ${esc(B[e.bid].name)}.`, 'bad')); break;
        case 'dark': if (e.s === s0 && e.why !== 'blackout') beat(0.6, () => caption(`Your ${esc(B[(U.st.B[e.iid] || { id: 'vault' }).id].short)} goes dark${e.why === 'ai' ? ': the AI switched it off' : e.why === 'sabotage' ? ': sabotage' : e.why === 'fear' ? ': cut cables' : ''}.`, 'bad')); break;
        case 'shared': beat(1.0, () => { caption(`${esc(nm(e.s))} show${e.s === s0 ? '' : 's'} the colony a find.`); aiSay('share'); }); break;
        case 'buried': if (e.s === s0) beat(0.4, () => aiSay('bury')); break;
        case 'guest': beat(0.5, () => aiSay('survivors')); break;
        case 'perk': if (e.s !== s0) beat(0.4, () => {}); break;
        case 'poison': if (e.s === s0) beat(0.8, () => caption(`Your ${zoneName(e.z)} corner turns poison (6+ Aether): buildings there make 1 less.`, 'bad')); break;
        case 'defect': beat(1.0, () => caption(`${esc(U.st.col[e.cid].name)} leaves ${esc(nm(e.from))} for ${esc(nm(e.s))}.`)); break;
        case 'trait': if (e.s === s0) beat(0.6, () => { const c = U.st.col[e.cid]; caption(`${esc(c.name)} is a ${esc(X.traits[c.trait].name)}: ${esc(X.traits[c.trait].text)}`); }); break;
        case 'skill': if (e.s === s0) beat(0.3, () => {}); break;
        case 'volunteer': if (e.s === s0) beat(0.8, () => caption(`${esc(U.st.col[e.cid].name)} goes below on the AI's errand.`)); break;
        case 'land': if (e.s === s0) beat(0.5, () => caption(`+${e.n} plots of land to open.`, 'good')); break;
        case 'req': if (e.s === s0 && !e.ok) beat(0.6, () => caption('The Resource Czar refuses you metal.', 'bad')); break;
        case 'cut': if (e.s === s0) beat(0.7, () => caption(`The ${e.k === 'foodcut' ? 'Food' : 'Energy'} Czar (${esc(P(e.by).name)}) cuts you.`, 'bad')); break;
        case 'held': beat(0.6, () => caption(`The Planet Rep holds the ${esc(X.threats[e.th.kind].name.toLowerCase())} back a round.`)); break;
        case 'reckoning': flushPays(); flushTracks(); beat(0, () => reckoning(e)); break;
        case 'harvest': beat(0, () => { aiSay('harvest', true); modal({ cls: 'ai', html: `<h2>Full Trust</h2><p>${esc(X.harvest)}</p><p class="small muted">The colony is shaken: its mood falls to ${moodLabel(X.doubt.swing)}.</p>` }); }); break;
        case 'over': flushPays(); flushTracks(); break;
      }
    }
    flushPays(); flushTracks();
    if (evs.some(e => e.t === 'round') && U.guide && !U.guide.seen.wake && U.st.round === 1) beat(0, () => guideModal('wake'));
  }
  function guideModal(k) { if (!U.guide || U.guide.seen[k]) return; U.guide.seen[k] = 1; modal({ cls: 'good', html: `<h2>How it works</h2><p>${esc(X.guide[k])}</p>`, ok: 'Got it' }); }
  function showFear(e) {
    const c = fearDef(e.id); Snd.play('fear');
    const col = { 'deep trust': '#5aa0ff', trust: '#8fc0f0', uneasy: '#c9c3b4', doubt: '#e0a070', 'deep doubt': '#ef6a4a' }[e.side];
    const el = document.createElement('div'); el.className = 'fearcard'; el.style.cssText = `--c:${col};position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);z-index:40;margin:0`;
    el.innerHTML = `<span class="tiny" style="color:${col};letter-spacing:.12em">FEAR DECK · ${esc(e.side.toUpperCase())}</span><b>${esc(c.name)}</b><span class="small">${esc(c.text)}${e.cz ? ` (${esc(X.czars[e.cz].name)})` : ''}</span>`;
    $('mid').appendChild(el); setTimeout(() => { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 450); }, 2600 / U.speed);
  }
  function electionModal(e) {
    const st = U.st, mx = Math.max(...TR.map(k => e.sums[k]));
    modal({ html: `<h2>Election</h2><p>Every leader's standing on the four tracks is added up. The faction with the most power rules, and its strongest leader becomes President. A tie goes to a runoff on how many leaders lean each way; if still tied, HALCYON votes for Zenith if it is in it, or lots are drawn.</p>
      <div class="bars">${TR.map(k => `<div class="b"><span>${trI(k)}</span><i style="width:${Math.max(4, 100 * e.sums[k] / mx)}%;background:${X.tracks[k].color}"></i><b>${e.sums[k]}</b></div>`).join('')}</div>
      ${e.tie ? `<p class="small"><b>A tie.</b> ${esc(e.tie.text)}.</p>` : ''}
      <p><b style="color:${X.tracks[e.fac].color}">${esc(X.tracks[e.fac].name)}</b> rules. <b style="color:${seatCol(e.s)}">${esc(nm(e.s))}</b> ${e.s === me() ? 'are' : 'is'} President and will pass one of its laws.</p>
      ${U.presWhy && U.presWhy.s === e.s ? `<p class="small">${esc(nm(e.s))} ${e.s === me() ? 'are' : 'is'} President${U.presWhy.from && U.presWhy.from !== e.s ? ` (was ${esc(nm(U.presWhy.from))})` : ''}: ${esc(e.tie ? U.presWhy.why.replace('; ' + e.tie.text, '') : U.presWhy.why)}. The President: ${esc(X.czars.president.does)}</p>` : ''}
      <p class="small muted">Next election: ${X.game.elections.find(r => r > st.round) ? 'round ' + X.game.elections.find(r => r > st.round) : 'none; this one holds to the end'}.</p>` });
  }
  function truthSheet(id, fresh) {
    const st = U.st, t = X.truths[id], fl = X.secrets[st.secret].truth[id];
    modal({ cls: 'ai', dismiss: 1, html: `<h2>${fresh ? 'A truth card: ' : ''}${esc(t.name)}</h2><p style="font-family:var(--serif);font-size:16px;font-style:italic">${esc(fl)}</p><p class="small">${esc(t.text)}</p>` });
    if (fresh) Snd.play('fear');
  }
  function strikeFx(e) {
    const st = U.st, t = e.th, T = X.threats[t.kind], s0 = me();
    if (t.kind === 'quake' && e.s === s0 && t.z != null) { let i = 0; for (const b of CG.blds(st, s0)) if (CG.bZone(b) === t.z && CG.shielded(st, s0, b)) floatAt(b.iid, '⛉ shielded by the Vault', '#a6e0a0', 0.2 * i++, 0, 1); }
    if (e.fizzle) { caption(`${T.icon} The ${esc(T.name.toLowerCase())} comes to nothing${e.s ? ' for ' + esc(nmL(e.s)) : ''}: ${esc(e.fizzle)}.`, 'good'); Snd.play('good'); return; }
    const hitMe = e.s === s0 || (e.seats && e.seats.indexOf(s0) >= 0);
    Snd.play('strike'); if (hitMe) { shake(); aiSay('strike'); }
    caption(`${T.icon} <b>${esc(T.name)}</b> hits ${e.seats ? e.seats.map(nmL).join(', ') : esc(nmL(e.s)) + (t.z != null ? '\'s ' + zoneName(t.z) + ' corner' : '')}. ${esc(T.text)}`, 'bad');
    if (e.s && e.s !== s0) flashRival(e.s);
    render();
  }

  // ---------- the map: missions roll out on the planet ----------
  const mcv = $('mapCv'), mg = mcv.getContext('2d');
  const MV = { sw: 0, sh: 0, dpr: 1, sc: 1, ox: 0, oy: 0, layerScale: 1 };
  U.crowd = new CM.Crowd();
  function mapResize() {
    const r = $('mid').getBoundingClientRect(); MV.dpr = Math.min(2, G.devicePixelRatio || 1); MV.sw = Math.round(r.width); MV.sh = Math.round(r.height);
    if (!MV.sw) return; mcv.width = MV.sw * MV.dpr; mcv.height = MV.sh * MV.dpr;
    MV.sc = Math.min(MV.sw / CM.W, MV.sh / CM.H); MV.ox = (MV.sw - CM.W * MV.sc) / 2; MV.oy = (MV.sh - CM.H * MV.sc) / 2;
    MV.layerScale = Math.min(1.6, Math.max(0.5, Math.round(MV.sc * MV.dpr * 20) / 10));
  }
  const toScreen = p => ({ x: MV.ox + p.x * MV.sc, y: MV.oy + p.y * MV.sc });
  const QK = s => s === me() ? 'zenith' : ['dusk', 'verdant', 'forge', 'zenith'][SEATS.indexOf(s)];
  function syncCrowd(instant) {
    const st = U.st; if (!st) return;
    const out = [], groups = {};
    for (const c of Object.values(st.col)) {
      if (c.state !== 'awake') continue;
      const j = c.job, mid = j && /^m:/.test(j) ? j.slice(2) : null, outNow = mid && U.out[mid];
      const site = outNow ? CG.mdef(mid).site : 'colony', anchor = outNow ? CM.SITES[site] : CM.QUARTERS[QK(c.owner)];
      const gk = site + (outNow ? '' : c.owner); const grp = groups[gk] || (groups[gk] = { anchor, list: [] });
      grp.list.push({ key: c.id, kind: c.spec, col: seatCol(c.owner), place: site, act: outNow ? 'work' : 'idle', hurt: c.health < 2, small: !outNow });
    }
    for (const k of Object.keys(groups)) { const g = groups[k]; g.list.forEach((it, i) => { it.spot = CM.spotAt(g.anchor, i, g.list.length, it.small ? 10 : 15); out.push(it); }); }
    U.crowd.sync(out, instant);
  }
  function setMap(on) {
    U.map = on; $('mapView').classList.toggle('on', on); $('viewBtn').textContent = on ? 'Your grid' : 'Planet map';
    if (on) { mapResize(); syncCrowd(true); }
    if (!on) $('mapMarks').innerHTML = '';
  }
  $('viewBtn').onclick = () => { setMap(!U.map); if (U.map) mapTags(); Snd.play('tap'); };
  function mapTags() {
    const st = U.st; if (!st || !U.map) return;
    const ms = (st.run && st.run.length ? st.run : st.board) || [];
    const W = $('mapView').clientWidth || 600, clampX = (p, m) => ({ x: Math.max(m, Math.min(W - m, p.x)), y: p.y });
    $('mapMarks').innerHTML = ms.map(mid => { const m = CG.mdef(mid), p = clampX(toScreen(CM.SITES[m.site]), 64); const n = Object.values(st.crews || {}).length ? ((st.crews || {})[mid] || []).length : 0; return `<div class="mtag" style="left:${p.x}px;top:${p.y - 6}px;--c:${X.tracks[m.fac] ? X.tracks[m.fac].color : '#c9a24f'}">${st.recAI === mid && !st.reckoned ? '◉ ' : ''}${st.recPres === mid ? '★ ' : ''}${esc(m.name.replace('The Hole: ', 'Hole: '))}${n ? ' · ' + n : ''}</div>`; }).join('') + U.dice.map(d => d.html).join('');
  }
  function missionBeat(e) {
    const m = CG.mdef(e.mid);
    beat(0.9, () => { if (!U.map) setMap(true); U.out[e.mid] = 1; syncCrowd(); U.dice = []; mapTags(); });
    beat(1.3, () => {
      const W = $('mapView').clientWidth || 600, p0 = toScreen(CM.SITES[m.site]), p = { x: Math.max(80, Math.min(W - 80, p0.x)), y: p0.y };
      const st = U.st, rows = e.rolls.map(r => `<span class="die roll" style="border:2px solid ${seatCol(r.s)}">?</span>`).join('');
      U.dice = [{ html: `<div class="dicebox" style="left:${p.x}px;top:${p.y + 6}px"><b class="small">${esc(m.name.replace('The Hole: ', 'Hole: '))}</b><div class="dr">${rows}</div><div class="tiny muted">need ${e.tg}</div></div>` }];
      mapTags(); Snd.play('dice');
    });
    beat(1.6, () => {
      const W = $('mapView').clientWidth || 600, p0 = toScreen(CM.SITES[m.site]), p = { x: Math.max(80, Math.min(W - 80, p0.x)), y: p0.y }, st = U.st;
      const rows = e.rolls.map(r => `<span class="die land" style="border:2px solid ${seatCol(r.s)}" title="${esc(st.col[r.cid].name)}">${r.d}</span><span class="tiny">+${r.b}</span>`).join(' ') + e.extra.map(x => `<span class="die land">${x.d}</span>`).join('');
      const res = e.great ? '<span class="ok">Full success!</span>' : e.ok ? '<span class="ok">Success</span>' : '<span class="badc">Failed</span>';
      U.dice = [{ html: `<div class="dicebox" style="left:${p.x}px;top:${p.y + 6}px"><b class="small">${esc(m.name.replace('The Hole: ', 'Hole: '))}</b><div class="dr">${rows}</div><div class="res">${e.sum} vs ${e.tg}: ${res}</div><div class="tiny ${e.accident ? 'badc' : 'muted'}">hazard die ${e.hz} (danger ${e.dg})${e.accident ? ': an accident!' : ''}</div></div>` }];
      mapTags(); Snd.play(e.ok ? 'good' : 'bad'); Snd.play('land');
      const mine = e.seats.indexOf(me()) >= 0; if (mine) caption(`${esc(m.name)}: ${e.sum} against ${e.tg}. ${e.great ? 'A full success!' : e.ok ? 'Success.' : 'Failed.'}`, e.ok ? 'good' : 'bad');
    });
  }

  // ---------- the Reckoning: the screen breaks open ----------
  function reckoning(e) {
    const st = U.st;
    Snd.play('crack'); shake();
    const fx = $('crackFx');
    fx.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><g stroke="#fff" stroke-width=".35" fill="none" opacity=".85"><path d="M18 0 L24 14 L20 22 L31 35 L28 48 L40 60 L37 74 L46 100"/><path d="M31 35 L44 32 L52 40"/><path d="M100 30 L86 34 L80 45 L68 47 L62 58 L50 61"/><path d="M80 45 L84 60 L78 72"/><path d="M0 70 L12 66 L20 74 L33 71"/></g><g stroke="#000" stroke-width=".9" fill="none" opacity=".6"><path d="M18 0 L24 14 L20 22 L31 35 L28 48 L40 60 L37 74 L46 100"/><path d="M100 30 L86 34 L80 45 L68 47 L62 58 L50 61"/></g></svg>`;
    fx.classList.add('on'); document.body.classList.add('reck');
    const lines = X.ai.reckon; let i = 0;
    const next = () => { if (i < lines.length) { setAi(lines[i], 3); $('aiLine').classList.add('glitch'); i++; setTimeout(next, 900 / Math.sqrt(U.speed)); } else showReveal(); };
    next();
    function showReveal() {
      const c = e.core, E = X.endings[e.ending];
      modal({ cls: 'bad', html: `<h2 style="color:#ff8a6a;letter-spacing:.08em">THE RECKONING</h2><p style="font-family:var(--serif);font-size:16px">${esc(X.secrets[st.secret].reveal)}</p>
        <p>The colony tears HALCYON's systems apart. <b style="color:${seatCol(c.ai)}">${esc(nm(c.ai))}</b> take${c.ai === me() ? '' : 's'} the AI core (+3 energy a round, +1 on every die). <b style="color:${seatCol(c.pods)}">${esc(nm(c.pods))}</b> take${c.pods === me() ? '' : 's'} the cryo pods (+1 wake-up a round). <b style="color:${seatCol(c.land)}">${esc(nm(c.land))}</b> take${c.land === me() ? '' : 's'} the landing site (+2 plots, +1 metal a round). The ones who pushed hardest toward Doubt get the most.</p>
        <p><b>${esc(E.name)}.</b> ${esc(E.text)} Scoring at the end: ${esc(E.score)}${SEATS.some(s => P(s).collab) ? ` Collaborators (${SEATS.filter(s => P(s).collab).map(nm).join(', ')}) lose 10 more.` : ''}</p>
        <p class="small muted">Every colonist's loyalty and trait is now known. No more orders, no more wake-up favours. The game runs to round ${X.game.rounds}.</p>`, ok: 'Carry on' });
      setTimeout(() => fx.classList.remove('on'), 3000);
      render();
    }
  }

  // ---------- the guided tour (first game; again from the menu) ----------
  const TOUR = [
    ['#grid', 'This is your colony: a 6×6 grid. The middle is open; the striped edge opens later. Each 3×3 corner collects Aether (waste). At 6 it turns poison, at 12 it chokes. Where you build matters: beside a Relay a building pays less power, beside a Vault it is safe from quakes, and the planet strikes your dirtiest corner.'],
    ['#pot', 'The shared pot. Everyone\'s buildings pay oxygen, food and energy in, and everyone breathes and eats from it. Metal for building is your own.'],
    ['#seesaw', 'The colony\'s mood toward HALCYON, from Trust to Doubt. A fear card is drawn from where it stands each round. Full Doubt brings the Reckoning.'],
    ['#meBox', 'Your score: four faction tracks added up. Below, the AI meter: how much HALCYON likes you, and what that gets and costs you.'],
    ['#threatBox', 'The planet\'s threats: what is coming, where, how many rounds away, and what stops it. Tap one for its card.'],
    ['#rivals', 'Your three rivals, each with a strong lean. Tap a grid to see it full size.'],
    ['#now', 'The 💡 line always says what to do next. Your choices appear in the panel below it.']
  ];
  function startTour() { U.tourAt = 0; tourStep(0); }
  function endTour() { U.tourAt = 99; $('coach').hidden = true; document.querySelectorAll('.coachon').forEach(x => x.classList.remove('coachon')); try { localStorage.setItem('cg:toured', '1'); } catch (e) { /* blocked */ } }
  function tourStep(d) {
    U.tourAt += d || 0;
    document.querySelectorAll('.coachon').forEach(x => x.classList.remove('coachon'));
    while (U.tourAt < TOUR.length) { const el = document.querySelector(TOUR[U.tourAt][0]); if (el && el.offsetParent) break; U.tourAt++; }
    if (U.tourAt >= TOUR.length) return endTour();
    const [sel, txt] = TOUR[U.tourAt], el = document.querySelector(sel), r = el.getBoundingClientRect(), c = $('coach');
    el.classList.add('coachon'); c.hidden = false;
    const below = r.bottom + 170 < innerHeight, x = clamp(r.left, 8, innerWidth - 350), y = below ? r.bottom + 8 : Math.max(8, r.top - 170);
    c.innerHTML = `<div class="coachbox" style="left:${x}px;top:${y}px"><p style="margin:0 0 8px">${esc(txt)}</p><div class="row" style="margin:0"><button class="btn sm" data-a="tourEnd">Skip tour</button><button class="btn sm" data-a="tourNext">${U.tourAt >= TOUR.length - 1 ? 'Got it' : 'Next'}</button></div></div>`;
  }
  U.startTour = startTour;

  // ---------- menu, help, log ----------
  function logSheet() {
    const st = U.st;
    const mine = U.notes.slice().reverse();
    modal({ dismiss: 1, html: `<h2>What happened</h2><div style="max-height:60vh;overflow:auto">${mine.length ? `<h3 style="font-size:15px;margin:4px 0">To you, and why</h3>${mine.map(n => `<div class="small" style="margin:3px 0;${n.rv ? 'color:var(--dim)' : ''}"><span class="muted">r${n.r}</span> ${n.h}</div>`).join('')}<h3 style="font-size:15px;margin:10px 0 4px">The colony</h3>` : ''}${st.log.slice().reverse().map(l => `<div class="small" style="margin:3px 0;${l.big ? 'font-weight:600' : 'color:var(--dim)'}"><span class="muted">r${l.r}</span> ${esc(l.text)}</div>`).join('')}</div>`, ok: 'Close' });
  }
  function howTo() {
    modal({ dismiss: 1, html: `<h2>How to play</h2>
      <p><b>Your grid.</b> Your colony is a 6×6 grid; the middle 4×4 starts open. Each round you place buildings on it. Bigger buildings take more room, so space runs out. Each corner of the grid collects Aether (waste) from the buildings there; at 6 it turns poison.</p>
      <p><b>Where you build matters.</b> A building beside a Power Relay pays 1 less power upkeep; one beside a Waste Vault is shielded from quakes; the planet aims its strikes at your dirtiest corner, and passes over a corner under 3 Aether. Pick a building and point at a plot: the outline says what that spot will do. To make room, scrap or replace an old building from the Build step (half its metal back).</p>
      <p><b>Your goal.</b> Climb all four tracks: ${trI('zenith')} (the AI), ${trI('dusk')} (black market), ${trI('verdant')} (the planet), ${trI('forge')} (industry). Your score is the sum, changed by how the story ends.</p>
      <p><b>Each round:</b> 1 the AI wakes colonists and a fear card is drawn; 2 send your people to work your buildings or go on missions; 3 missions roll on the planet map and staffed buildings pay out on their tiles; 4 build the next thing in your tech lines, then the colony breathes, eats and burns power from the shared pot.</p>
      <p><b>Your start.</b> Five colonists wake with you, a different crew each game. You know their loyalties, and your standing on each track starts at 2, +1 for each of them loyal to it. The first election is in round 1, so who woke decides it; a tie goes to a runoff on how many leaders lean each way, then the AI's vote for Zenith, then lots.</p>
      <p><b>Loyalty.</b> Every colonist is secretly loyal to one faction. When they work a building, they fire that faction's line on the building's chart and earn +1 on that track for you.</p>
      <p><b>The AI.</b> HALCYON likes heavy industry and obedience, and wakes more people for those it likes. Your AI meter shows where you stand. The colony's mood swings between Trust and Doubt: at full Doubt comes the Reckoning; at full Trust, the AI takes its harvest.</p>
      <p><b>The planet</b> strikes the dirtiest corners. The threats board shows what is coming, where, when, and what stops it.</p>` , ok: 'Close' });
  }
  function menu() {
    modal({ dismiss: 1, html: `<h2>Menu</h2><p class="small muted">Seed ${U.st.seed} · round ${U.st.round}</p>`, btns: [{ id: 'how', t: 'How to play' }, { id: 'tour', t: 'Show me around' }, { id: 'log', t: 'What happened' }, { id: 'fast', t: 'Fast bots: ' + (U.fastBots ? 'on' : 'off') }, { id: 'snd', t: 'Sound: ' + (Snd.on ? 'on' : 'off') }, { id: 'quit', t: 'Save and quit' }, { id: 'ok', t: 'Back to the game', go: 1 }],
      on: { how: howTo, tour: () => startTour(), log: logSheet, fast: () => { U.fastBots = !U.fastBots; try { localStorage.setItem('cg:fast', U.fastBots ? 'on' : 'off'); } catch (e) { /* blocked */ } caption('Fast bots: ' + (U.fastBots ? 'on' : 'off')); }, snd: () => { Snd.set(!Snd.on); }, quit: () => { saveNow(); toTitle(); } } });
  }
  $('menuBtn').onclick = () => { if (U.st) menu(); };
  function pause() {
    if (!U.st || !GS || !GS.pauseSheet) return;
    U.paused = true; saveNow();
    GS.pauseSheet({ title: 'Paused', text: 'Your colony is saved after every move. HALCYON will wait.', resume: () => { U.paused = false; }, quit: () => { U.paused = false; saveNow(); toTitle(); }, quitLabel: 'Save and quit' });
  }
  U.pause = pause;
  $('lawBox').onclick = () => { const st = U.st; if (!st || !st.law) return; const l = lawDef(st.law.id); modal({ dismiss: 1, html: `<h2>⚖ ${esc(l.name)}</h2><p>${esc(l.text)}</p><p class="small muted">Passed by ${esc(nm(st.law.by))} in round ${st.law.round}, for ${esc(X.tracks[l.fac].name)}. Next election: round ${X.game.elections.find(r => r > st.round) || 'none'}.</p>`, ok: 'Close' }); };
  $('seesaw').onclick = () => {
    const st = U.st; if (!st || st.reckoned) return;
    modal({ dismiss: 1, html: `<h2>Trust and Doubt</h2><p>The whole colony's mood toward HALCYON, from Trust +${X.doubt.max / 2} to Doubt −${X.doubt.max / 2}. Each round a fear card is drawn from the band the marker is in.</p>
      <p class="small"><b>Toward Doubt:</b> a find shown to the colony, an order exposed, survivors brought home, the AI's mission failing (2) or skipped, a shortage, a planet strike, an old memory. <b>Toward Trust:</b> the AI's mission paying off (2), a find buried, an order obeyed, an even round with no shortage, and every heavy building (any Tier 2 or 3, and Tier 1 from round 4).</p>
      <p class="small"><b>Full Doubt:</b> the Reckoning (by round 4: Peace; by 8: the Uprising; later: Too Late). <b>Full Trust:</b> the AI's harvest: the leader it trusts least loses a colonist for good and everyone else's best goes back in the pods, then the colony is shaken to ${moodLabel(X.doubt.swing)}. If neither comes, the game ends as the Next Ruin: only the leader highest on Zenith scores.</p>
      ${X.doubt.bands.map(b => `<p class="small"><b>${esc(b.name)}:</b> ${X.fear[b.side].map(c => esc(c.name)).join(', ')}</p>`).join('')}`, ok: 'Close' });
  };
  $('tHow').onclick = howTo;

  // ---------- saving ----------
  function saveInfo() { const st = U.st; return { label: `CryoNation · round ${st.round}`, detail: `Score ${CG.total(st, me())}` }; }
  function payload() { return U.st && !U.st.over && !U.ended ? { st: U.st, guide: U.guide, notes: U.notes.slice(-150) } : null; }
  function saveNow() { const p = payload(); if (p && GS) GS.saveLocal(p, saveInfo()); }
  U.saveNow = saveNow;
  if (GS) { GS.whoMoves = () => []; GS.autosave(payload, () => saveInfo(), 10000); }
  function cycleSpeed() { U.speed = U.speed === 1 ? 2 : U.speed === 2 ? 4 : 1; try { localStorage.setItem('cg:speed', String(U.speed)); } catch (e) { /* blocked */ } $('spd').textContent = U.speed + '×'; caption(`Speed ${U.speed}×`); }
  $('spd').onclick = e => { e.stopPropagation(); cycleSpeed(); Snd.play('tap'); };

  // ---------- start, continue, end ----------
  function toTitle() { U.st = null; U.ended = false; U.mq = []; U.modal = null; U.beats = []; $('modal').classList.remove('on'); $('title').style.display = 'flex'; document.body.classList.remove('reck'); if (U.card) U.card.render && U.card.render(); }
  function start(st, opts) {
    opts = opts || {};
    U.st = st; U.ended = false; U.mq = []; U.modal = null; U.beats = []; U.beatUntil = 0; U.plan = {}; U.planKey = null; U.selC = null; U.bsel = null; U.disp = {}; U.out = {}; U.dice = []; U.pbSel = null; U.crowd = new CM.Crowd(); U.notes = (opts.notes || []).slice(); U.sshow = null; U.sdelta = null; U.replacing = null; U.presWhy = null;
    $('modal').classList.remove('on'); $('title').style.display = 'none';
    let seen = false; try { seen = localStorage.getItem('cg:guide') === 'done'; } catch (e) { /* blocked */ }
    U.guide = opts.guide !== undefined ? opts.guide : (opts.fresh && !seen && !TEST ? { seen: {} } : null);
    if (U.guide && opts.fresh) try { localStorage.setItem('cg:guide', 'done'); } catch (e) { /* blocked */ }
    setMap(false);
    requestAnimationFrame(() => { render(); aiSay('round'); });
    if (opts.fresh) {
      const rv = SEATS.filter(s => s !== me()).map(s => { const ln = CG.leanOf(st, s); return `<li><b style="color:${seatCol(s)}">${esc(P(s).name)}</b>, ${esc(lead(s).title)}: ${esc(lead(s).blurb)}${ln ? ` Their crew leans ${trI(ln)} (${P(s).tr[ln]}).` : ' Their crew is split, with no single lean.'}</li>`; }).join('');
      const sw = CG.startWhy(st, me()), and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
      const crew = sw.crew.map(c => `<b>${esc(c.name)}</b> ${X.specs[c.spec].icon} ${esc(X.specs[c.spec].name.toLowerCase())}, ${esc(X.tracks[c.loyal].name)}-loyal`).join(' · ');
      const why = sw.tracks.map(t => `<div>${trI(t.k)} ${t.n}: ${t.names.length ? `${esc(and(t.names))} ${t.names.length > 1 ? 'are' : 'is'} ${esc(X.tracks[t.k].name)}-loyal` : 'none of your crew'}</div>`).join('');
      modal({ cls: 'ai', html: `<h2>Good morning.</h2><p style="font-family:var(--serif);font-style:italic;font-size:16px">“I am HALCYON, the ship's mind. The voyage is over. You are home. I have woken you and four others to start your colony. Build, work, and listen to me, and everyone will be safe.”</p>
        <p><b>Who woke with you:</b> <span class="small">${crew}</span></p>
        <p class="small">You woke together, so you know where these five stand; the ones the AI wakes later keep their loyalty to themselves. Your standing on each track starts at ${sw.base}, +1 for each of your crew loyal to it:</p><div class="small" style="margin:-2px 0 6px 10px">${why}</div>
        <p>You lead one of four colonies on the ice. Your rivals:</p><ul class="small">${rv}</ul>
        <p class="small">Twelve rounds. Climb all four tracks, keep your grid clean enough that the planet leaves you be, and decide how far you trust the AI.${U.guide ? ' This first time, a note explains each step as it comes.' : ''}</p>`, ok: 'Wake up', on: { ok: () => { let toured = false; try { toured = !!localStorage.getItem('cg:toured'); } catch (e) { /* blocked */ } if (!toured && !TEST) setTimeout(startTour, 300); } } });
    }
    saveNow();
  }
  U.start = start;
  $('tNew').onclick = () => {
    Snd.unlock();
    const sv = GS && GS.loadLocal && GS.loadLocal();
    if (sv && sv.payload && !TEST && !confirm('Start a new colony? Your saved one will be replaced.')) return;
    const seed = +(qs.get('seed') || 0) || ((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    start(CG.newGame(seed, {}), { fresh: true });
  };
  $('tSound').onclick = () => { Snd.set(!Snd.on); $('tSound').textContent = 'Sound: ' + (Snd.on ? 'on' : 'off'); };
  $('tSound').textContent = 'Sound: ' + (Snd.on ? 'on' : 'off');
  function resume(sv) { const p = sv && sv.payload; if (!p || !p.st || p.st.game !== 'cryonation-grid') return; start(p.st, { guide: p.guide || null, notes: p.notes || [] }); if (p.st.reckoned) document.body.classList.add('reck'); }
  if (GS && GS.mountContinue) U.card = GS.mountContinue($('tMenu'), { local: resume });
  if (onShelf) $('back').hidden = false;
  $('titleGrid').innerHTML = Array.from({ length: 36 }, (_, i) => { const x = i % 6, y = Math.floor(i / 6), open = x >= 1 && x <= 4 && y >= 1 && y <= 4; const cols = { 8: LINE_COL.o2, 9: LINE_COL.food, 14: LINE_COL.energy, 15: LINE_COL.energy, 20: LINE_COL.metal, 21: LINE_COL.metal, 27: LINE_COL.waste }; return `<i style="background:${cols[i] || (open ? '#2c3d46' : '#16202a')}"></i>`; }).join('');

  function endGame() {
    if (U.ended) return; U.ended = true;
    const st = U.st, fin = st.final || CG.standings(st), place = fin.findIndex(x => x.s === me()) + 1, mx = Math.max(1, ...fin.map(x => x.score)), E = X.endings[st.ending], S = st.stats;
    Snd.play('over');
    const head = st.winner === me() ? 'You lead the colony' : `${esc(P(st.winner).name)} leads the colony`;
    modal({ cls: st.winner === me() ? 'good' : '', html: `<h2>${head}</h2><p><b>${esc(E.name)}.</b> ${esc(E.text)}</p><p class="small muted">${esc(E.score)}</p>
      ${!st.reckoned ? `<p class="small" style="font-family:var(--serif);font-style:italic;color:#f2c27a">What you never found out: ${esc(X.secrets[st.secret].reveal)}</p>` : ''}
      <div class="bars">${fin.map(x => `<div class="b"><span style="color:${seatCol(x.s)};font-weight:700">${esc(nm(x.s))}${P(x.s).collab ? ' (collaborator)' : ''}</span><i style="width:${Math.max(3, 100 * Math.max(0, x.score) / mx)}%;background:${seatCol(x.s)}"></i><b>${x.score}</b></div>`).join('')}</div>
      <div class="score"><h3>Your score: ${(fin.find(x => x.s === me()) || {}).score}</h3>${CG.scoreParts(st, me()).map(x => `<div class="sl"><span>${esc(x.t)}</span><b>${x.n > 0 ? '+' : x.n < 0 ? '−' : ''}${Math.abs(x.n)}</b></div>`).join('')}</div>
      <p class="small">You came ${['', 'first', 'second', 'third', 'fourth'][place]}. The colony built ${S.built} buildings; ${S.killed} died, ${S.hurt} were wounded; the planet struck ${S.strikes} times and missed ${S.fizzled}. ${CG.living(st).length} are alive.</p>`,
      btns: [{ id: 'log', t: 'What happened' }, { id: 'again', t: 'New colony' }, { id: 'title', t: 'Title', go: 1 }],
      on: { log: () => { logSheet(); }, again: () => { start(CG.newGame((Date.now() ^ (Math.random() * 1e9)) >>> 0, {}), { fresh: true }); }, title: toTitle } });
    if (GS) GS.clearLocal();
    let name = 'You', cid = 'local'; try { name = (JSON.parse(localStorage.getItem('arcade:profile') || '{}').name) || 'You'; cid = localStorage.getItem('arcade:cid') || 'local'; } catch (e) { /* blocked */ }
    const detail = { type: 'arcade:result', v: 1, game: 'cryonation-grid', matchId: 'local-' + st.seed, mode: 'bots', rounds: st.round,
      players: fin.map((x, i) => x.s === me() ? { name, cid, bot: false, local: true, place: i + 1, won: x.s === st.winner, score: x.score } : { name: P(x.s).name, cid: 'bot-' + P(x.s).lead, bot: true, place: i + 1, won: x.s === st.winner, score: x.score }) };
    try { if (G.parent && G.parent !== G) G.parent.postMessage(detail, '*'); } catch (e) { /* no parent */ }
    G.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }

  // ---------- each frame ----------
  let lastT = 0, potT = 0;
  function loop(ts) {
    const dt = Math.min(0.1, (ts - (lastT || ts)) / 1000); lastT = ts;
    try {
      if (U.st) {
        tickBeats(); tickBots();
        if (ts - potT > 60) { potT = ts; tickPot(); }
        if (U.map && MV.sw) { U.crowd.step(dt, U.speed); CM.frame(mg, MV, { time: ts / 1000, depth: Math.min(6, U.st.hole * 2), glassed: {}, moods: {}, aether: SEATS.reduce((a, s) => a + CG.gridAeth(U.st, s), 0) / 2, terra: 0, frozen: {}, lit: Object.fromEntries(Object.keys(U.out).map(m => [CG.mdef(m).site, 1])), hint: [], sel: null, obTarget: null, buildings: [], crowd: U.crowd, fx: [], laser: 0, flash: 0 }); }
      }
    } catch (e) { console.error(e); }
    requestAnimationFrame(loop);
  }
  // the float layer over the grid
  const gfx = document.createElement('div'); gfx.id = 'gfx'; gfx.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;z-index:20'; $('gridWrap').appendChild(gfx);
  addEventListener('resize', () => { if (U.st) { if (U.map) mapResize(); render(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  requestAnimationFrame(loop);
  if (qs.get('resume') === '1' && GS) { const sv = GS.loadLocal(); if (sv) resume(sv); }
})(window);
