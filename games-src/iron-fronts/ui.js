/* Iron Fronts — the title screen and setup, online rooms, the orders dock for every step of a turn (buy, combat move,
 * battles with dice and casualty choice, non-combat move, placement), bots, pause and save, the results screen and
 * the Game Shelf result report. */
(function () {
  'use strict';
  const E = window.IFE, Bots = window.IFBots, Help = window.IFHelp, Snd = window.IFSound, Net = window.GameNet, RND = window.IFRender, Saves = window.GameSave;
  const K = E.K, KINDS = E.KINDS, tot = E.tot;
  const GAME_ID = 'iron-fronts';
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };
  const STEP_NAME = { buy: 'Buy', orders: 'Orders', react: 'Intercept', combat: 'Combat move', battle: 'Battles', noncombat: 'Non-combat', place: 'Place', sbuy: 'Buy & place', splan: 'Plan', srevise: 'Codebreakers', sreinf: 'Reinforce', sbattle: 'Battles' };

  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, game: null, room: null, doc: null, viewer: null, sel: null, selU: null, placeK: null, bv: null, acting: false, botT: null, overShown: false, reported: false,
    lastTurnKey: null, hover: -1, paused: false, pauseShown: false, lastPlayers: null, fastBots: store.get('if:fast', false), casU: null, autoBattle: false,
    ord: null, rx: null, telSeen: null, cardSeen: null, curtain: null, handSeat: null,
    // simultaneous rounds: this device's own plans (drafts), the power in hand, the real state behind the planning view
    drafts: {}, simPw: null, projBase: null, lostDraft: false,
    // the game explains itself: the tour, "while you were away", the money counter's beat and the flows seen
    tour: null, tourAsked: null, away: null, awayBuf: [], awayClosed: false, lastTurnPw: null, fxPlayed: 0, bank: { pw: null, shown: null, raf: 0 }, flowLog: [] };
  const prof = Object.assign({ name: '' }, store.get('arcade:profile', {}));
  const myName = () => (prof.name || 'Commander').slice(0, 14);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');
  const TH = () => E.TH.byId[S.th];
  // the intercept station's picture: a mast with radio rings
  const stnIcon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect x="6" y="31" width="28" height="4" rx="1" fill="#4a3d2a"/><path d="M20 8 L14 31 M20 8 L26 31 M16 24 L24 24 M17 18 L23 18" stroke="#c9d2da" stroke-width="2" fill="none"/><circle cx="20" cy="8" r="2.5" fill="#ffd36b"/><path d="M13 5 Q9 9 13 13 M27 5 Q31 9 27 13 M10 2 Q4 9 10 16 M30 2 Q36 9 30 16" stroke="#7fd0f0" stroke-width="1.6" fill="none"/></svg>');
  const icons = {}; const icon = (k, pw, size, th) => { if (k === 'stn') return stnIcon; const P = E.TH.byId[th || (S.game ? S.game.th : S.th)].powers[pw]; const key = k + (P ? P.hex : pw) + (size || 60); return icons[key] || (icons[key] = RND.icon(k, P ? P.hex : '#888888', size || 60)); };

  // ================= TITLE =================
  S.th = store.get('if:th', 'eastern'); if (!E.TH.byId[S.th]) S.th = 'eastern';
  $('#myName').value = prof.name || '';
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name })); renderBots(); });
  $('#myName').addEventListener('change', () => { if (S.room && S.doc && S.doc.status === 'lobby') S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; s.name = myName(); }); });
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); ['bots', 'pass', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== b.dataset.mode)); });
  const opts = Object.assign({ length: 'short', bombing: true, aid: true, factories: false, rounds: 8, target: 'standard', signals: true, events: true, weather: true, turns: false }, store.get('if:opts', {}));
  // what a new game is given: simultaneous rounds unless "Take turns" is on
  const gameOpts = o => Object.assign({}, o, { simul: !o.turns, army: 1 });
  let choose = store.get('if:choose', false);
  const dotsOf = (th, pws) => `<span class="dots">${pws.map(pw => `<i style="--c:${E.TH.byId[th].powers[pw].hex}"></i>`).join('')}</span>`;
  const pwIdx = (th, key) => E.TH.byId[th].powers.findIndex(p => p.key === key);
  const seatPowers = (th, n, i) => (E.TH.byId[th].seats[n] || [])[i].map(k => pwIdx(th, k));
  const roleName = (th, pws) => pws.map(pw => E.TH.byId[th].powers[pw].name).join(' + ');
  function renderTheaters() {
    const box = $('#thPick'); box.innerHTML = '';
    for (const T of E.TH.list) {
      const b = el('button', 'thc', `<b>${esc(T.name)}</b><small>${esc(T.blurb)}</small><span class="pw">${T.powers.map(p => `<i style="--c:${p.hex}" title="${esc(p.name)}"></i>`).join('')}</span><small>${Object.keys(T.seats).join(' or ')} players</small>`);
      b.setAttribute('aria-pressed', T.id === S.th);
      b.onclick = () => { if (S.room && S.doc && S.doc.status === 'lobby' && S.doc.host !== ME) return toast('The host picks the theater.'); S.th = T.id; store.set('if:th', T.id); if (S.room && S.doc && S.doc.status === 'lobby') S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME) return false; d.theater = T.id; d.seats = d.seats.slice(0, maxSeats(T.id)); }); renderAll(); };
      box.appendChild(b);
    }
  }
  const maxSeats = th => Math.max(...Object.keys(E.TH.byId[th].seats).map(Number));
  const minSeats = th => Math.min(...Object.keys(E.TH.byId[th].seats).map(Number));
  function renderLen() {
    const T = TH(), V = E.vic(T.id, gameOpts(opts)), box = $('#lenPick'); box.innerHTML = '';
    for (const [k, t, sub] of [['short', `Short: ${V.shortRounds} rounds`, `About ${Math.round(V.shortRounds * 6.5 / 5) * 5} minutes. Victory cities decide it.`], ['finish', 'To the finish', 'A capital, or enough victory cities.']]) {
      const b = el('button', 'side', `<b>${t}</b><small>${sub}</small>`); b.setAttribute('aria-pressed', opts.length === k); b.onclick = () => { opts.length = k; store.set('if:opts', opts); renderAll(); }; box.appendChild(b);
    }
    // the details: how long a short war lasts, and how many victory cities the Axis needs
    const tune = el('div', 'tune', '');
    const row = (label, list, key) => {
      const r = el('div', 'tuneRow', `<span>${label}</span>`);
      for (const [v, t] of list) { const b = el('button', 'chip', t); b.type = 'button'; b.setAttribute('aria-pressed', String(opts[key]) === String(v)); b.onclick = () => { opts[key] = v; store.set('if:opts', opts); renderAll(); }; r.appendChild(b); }
      return r;
    };
    if (opts.length === 'short') tune.appendChild(row('Rounds', [[6, '6'], [8, '8'], [10, '10'], [12, '12']], 'rounds'));
    const go = gameOpts(opts), std = E.vic(T.id, Object.assign({}, go, { target: 'standard' })), need = opts.length === 'short' ? 'axisShort' : 'axisFinish';
    tune.appendChild(row('Axis cities', [['easier', String(E.vic(T.id, Object.assign({}, go, { target: 'easier' }))[need])], ['standard', `${std[need]} · standard`], ['harder', String(E.vic(T.id, Object.assign({}, go, { target: 'harder' }))[need])]], 'target'));
    box.appendChild(tune);
    $('#vicText').innerHTML = victoryText(T, opts.length, go);
    const wb = el('button', 'whyb', 'Why?'); wb.type = 'button'; wb.onclick = () => titleWhy(T.id, go); $('#vicText').appendChild(wb);
  }
  function victoryText(T, len, o) {
    const b = E.board(T.id), V = E.vic(T.id, o), all = b.vcs.length, nAx = T.powers.filter(p => p.team === 'axis').length, nAl = T.powers.filter(p => p.team === 'allies').length, wx = nAx > 1 ? 'win' : 'wins', wl = nAl > 1 ? 'win' : 'wins', ax = T.powers.filter(p => p.team === 'axis').map(p => p.name).join(' and '), al = T.powers.filter(p => p.team === 'allies').map(p => p.name).join(', ');
    const axStart = b.vcs.filter(x => T.powers[b.pk[b.N[x].owner]].team === 'axis').length;
    const caps = T.powers.filter(p => p.capWin !== false).map(p => `${p.team === 'axis' ? 'the Allies' : 'the Axis'} win at once by taking ${b.N[E.board(T.id).M.idOf(T.territories.find(t => t.cap && t.owner === p.key).name)].vc}`);
    const capText = caps.length ? ' ' + caps.map(c => c[0].toUpperCase() + c.slice(1)).join('; ') + '.' : '';
    // the opening army Germany gets when both sides move at once (simulSetup)
    const more = o.simul && T.simulSetup ? Object.values(T.simulSetup).join(' ').match(/\d+/g).reduce((n, x) => n + +x, 0) : 0;
    const army = more ? ` ${esc(ax)} starts with ${more} extra units on the border, because the enemy can move while ${nAx > 1 ? 'they attack' : 'it attacks'}.` : '';
    if (len === 'short') return `<b>Short war:</b> after ${V.shortRounds} rounds, ${esc(ax)} ${wx} by holding <b>${V.axisShort} of the ${all}</b> victory cities (${nAx > 1 ? 'they start' : 'it starts'} with ${axStart}); otherwise ${esc(al)} ${wl}.${capText}${army}`;
    return `<b>To the finish:</b> ${esc(ax)} ${wx} by holding <b>${V.axisFinish} of the ${all}</b> victory cities at the end of a round.${capText} If nobody has won after ${V.finishCap} rounds, ${esc(ax)} ${wx} if ${nAx > 1 ? 'they' : 'it'} still ${nAx > 1 ? 'hold' : 'holds'} ${V.capAxis} victory cities; otherwise ${esc(al)} ${wl}.${army}`;
  }
  const OPTS = [['turns', 'Take turns', 'The old way: one power at a time buys, attacks, fights, moves and places. Off (the default): every side plans at once, intercept stations roll dice to crack enemy orders, then all moves happen together.'],
    ['signals', 'Signals: codebreaking', 'Seal your attack orders first; the enemy intercepts them, decoded to its codebreaking level, and may react.'],
    ['events', 'Event cards', 'A card from real history each round: the early deck favours the Axis, the middle is even, the late deck favours the Allies.'],
    ['weather', 'Weather', 'Mud, snow, typhoons and monsoon: a region under weather is cut off for the round.'],
    ['bombing', 'Strategic bombing', 'Bombers can raid enemy factories to cut their production.'], ['aid', null, null], ['factories', 'New factories', 'Factories can be bought (15) and built in land you held all turn.']];
  function renderOpts() {
    const box = $('#optPick'); box.innerHTML = '';
    const T = TH(), ex = T.extras.filter(x => x.opt === 'aid');
    for (const [k, name0, sub0] of OPTS) {
      let name = name0, sub = sub0;
      if (k === 'signals' && !opts.turns) sub = 'Codebreaking levels (0 to 5), huts and new ciphers. When you Take turns: sealed orders and decoys too. In simultaneous rounds intercept stations roll the dice, and your level sets how much of each cracked order you read (without this option: level 3).';
      if (k === 'aid') { if (!ex.length) continue; name = ex.map(x => x.name).join(' and '); sub = ex.map(x => x.text).join(' '); }
      const b = el('button', 'opt', `<i></i><span>${esc(name)}<small>${esc(sub)}</small></span>`); b.setAttribute('aria-pressed', !!opts[k]);
      b.onclick = () => { opts[k] = !opts[k]; store.set('if:opts', opts); renderOpts(); if (k === 'turns') renderLen(); if (S.room && S.doc && S.doc.status === 'lobby') renderLobby(S.doc); };
      box.appendChild(b);
    }
    const c = el('button', 'opt', `<i></i><span>I choose my casualties<small>Off: the game takes your cheapest units first (you can change this in the menu).</small></span>`); c.setAttribute('aria-pressed', choose);
    c.onclick = () => { choose = !choose; store.set('if:choose', choose); renderOpts(); };
    box.appendChild(c);
  }
  // bots get a neutral commander's name; their personality stays secret until the war ends
  const GENERALS = ['Gen. Hartmann', 'Gen. Volkov', 'Adm. Kurita', 'Gen. Brennan', 'Adm. Halloran', 'Gen. Ostrow', 'Gen. Mercer', 'Adm. Ishida', 'Col. Lindgren', 'Gen. Thorne', 'Gen. Kasprzak', 'Adm. Wexley', 'Gen. Achterberg', 'Gen. Petrova'];
  const genNames = (k, taken) => { const pool = GENERALS.filter(n => !taken.includes(n)); const out = []; while (out.length < k && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); return out; };
  let side = store.get('if:side', 'axis'), split = store.get('if:split', 2);
  function renderBots() {
    const T = TH(), sp = $('#sidePick'); sp.innerHTML = '';
    for (const s of T.sides) { const b = el('button', 'side', `<b>${esc(s.name)}</b><small>${esc(s.blurb)}</small>`); b.setAttribute('aria-pressed', side === s.team); b.onclick = () => { side = s.team; store.set('if:side', side); renderBots(); }; sp.appendChild(b); }
    const ns = Object.keys(T.seats).map(Number);
    $('#splitBox').classList.toggle('hidden', ns.length < 2);
    if (!ns.includes(split)) split = ns[0];
    const box = $('#splitPick'); box.innerHTML = '';
    for (const n of ns) { const b = el('button', 'btn small', n === 2 ? 'One' : 'Two'); b.setAttribute('aria-pressed', n === split); b.onclick = () => { split = n; store.set('if:split', n); renderBots(); }; box.appendChild(b); }
    const list = $('#rivalList'); list.innerHTML = '';
    botSeats().forEach((p, i) => {
      const pws = seatPowers(S.th, split, i);
      const r = el('div', 'seat', `${dotsOf(S.th, pws)}<div class="nm">${p.bot ? 'A bot commander' : esc(myName()) + ' (you)'}<small>${esc(roleName(S.th, pws))}${p.bot ? ' · a secret personality, revealed when the war ends' : ''}</small></div>`);
      r.style.setProperty('--c', T.powers[pws[0]].hex); list.appendChild(r);
    });
  }
  // the seats for a game against bots: you take the first seat of your side
  function botSeats() { const T = TH(); const out = []; for (let i = 0; i < split; i++) { const team = T.powers[seatPowers(S.th, split, i)[0]].team; out.push({ bot: !(team === side && !out.some(q => !q.bot)) }); } return out; }
  $('#startBots').onclick = () => {
    const go = () => { const seats = botSeats(), names = genNames(seats.length, []); startLocal(seats.map((s, i) => s.bot ? { name: names[i], bot: true } : { name: myName(), choose })); };
    if (Saves.loadLocal()) return confirmSheet('Start a new war?', 'You have a saved game on this device. A new one replaces it.', 'Start new', go);
    go();
  };
  // one device
  let seats = store.get('if:seats', null) || [{ name: myName(), bot: false }, { name: 'Player 2', bot: false }, { name: 'Player 3', bot: true }];
  let passN = store.get('if:passN', 2);
  function renderSeats() {
    const T = TH(), box = $('#passSeats'); box.innerHTML = '';
    const ns = Object.keys(T.seats).map(Number); if (!ns.includes(passN)) passN = ns[0];
    while (seats.length < passN) seats.push({ name: 'Player ' + (seats.length + 1), bot: false });
    seats.slice(0, passN).forEach((s, i) => {
      const pws = seatPowers(S.th, passN, i);
      const r = el('div', 'seat', `${dotsOf(S.th, pws)}<div class="nm"><input value="${esc(s.name)}" maxlength="14" aria-label="Player name"><small>${esc(roleName(S.th, pws))}</small></div><button class="btn small" data-t>${s.bot ? 'Bot' : 'Person'}</button>`);
      r.style.setProperty('--c', T.powers[pws[0]].hex);
      r.querySelector('input').oninput = e => { s.name = e.target.value; store.set('if:seats', seats); };
      r.querySelector('[data-t]').onclick = () => { s.bot = !s.bot; s.name = s.bot ? genNames(1, seats.map(q => q.name))[0] : 'Player ' + (i + 1); store.set('if:seats', seats); renderSeats(); };
      box.appendChild(r);
    });
    const nb = $('#passSeatsN'); nb.textContent = passN + ' players'; nb.disabled = ns.length < 2;
  }
  $('#passSeatsN').onclick = () => { const ns = Object.keys(TH().seats).map(Number); passN = ns[(ns.indexOf(passN) + 1) % ns.length]; store.set('if:passN', passN); renderSeats(); };
  $('#startPass').onclick = () => {
    const list = seats.slice(0, passN).map((s, i) => ({ name: s.name.trim() || 'Player ' + (i + 1), bot: s.bot, choose: !s.bot && choose }));
    if (list.every(s => s.bot)) return toast('At least one commander needs to be a person.');
    if (Saves.loadLocal()) return confirmSheet('Start a new war?', 'You have a saved game on this device. A new one replaces it.', 'Start new', () => startLocal(list));
    startLocal(list);
  };
  function renderAll() { renderTheaters(); renderLen(); renderOpts(); renderBots(); renderSeats(); if (S.doc && S.doc.status === 'lobby') renderLobby(S.doc); }
  renderAll();

  $('#netLabel').innerHTML = adapter.petWorld ? 'Playing inside <b>Pet World</b>.' : adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, rooms only work between tabs in this browser.' : '';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  $('#rulesBtn').onclick = () => rules();
  $('#lessonBtn').onclick = () => startLesson();   // the Codebreaker school (Dec 12)
  $('#keyBtn').onclick = () => unitKey();

  // ---- saved games and rooms to come back to (save.js) ----
  // who an online game is waiting on: the people who must act now (the turn's commander, or a side choosing casualties)
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase !== 'play') return []; if (st.sr) return [...new Set(E.simActors(st).map(q => st.players[st.ctrl[q]]).filter(p => p && !p.bot && p.cid).map(p => p.cid))]; const pw = E.actor(st); if (pw < 0) return []; const p = st.players[st.ctrl[pw]]; return p && !p.bot ? [p.cid] : []; };
  const cont = Saves.mountContinue(document.querySelector('#title .panel'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.tabs [data-mode=online]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { document.querySelector('.tabs [data-mode=online]').click(); $('#joinCode').value = qs.toUpperCase(); }
  if (adapter.petWorld) { document.querySelector('.tabs [data-mode=online]').click(); $('#createRoom').textContent = 'Start a game at home'; $('#joinCode').value = 'HOME'; }

  // ---- online rooms ----
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = adapter.petWorld ? 'HOME' : Net.newCode();
      const room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0 && !(adapter.petWorld && d.status !== 'play')) return false; Object.assign(d, { code, host: ME, status: 'lobby', open: Net.wantPublic ? Net.wantPublic() : true, theater: S.th, game: null, options: Object.assign({}, opts), seats: [{ cid: ME, name: myName(), bot: false, choose }] }); });
      if (ok) return enterRoom(room);
      room.stop(); if (adapter.petWorld) return joinRoom('HOME');
    }
    toast('Could not reach the server. Try again in a moment.');
  };
  $('#joinRoom').onclick = () => joinRoom($('#joinCode').value.trim().toUpperCase());
  $('#joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#joinRoom').click(); });
  async function joinRoom(code) {
    Snd.unlock();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) return toast('Type the 5-letter room code.');
    const room = Net.Room(adapter, code, onDoc);
    const doc = await room.refresh();
    if (!doc) { room.stop(); return toast(room.offline ? 'Could not reach the server.' : `There's no room with code ${code}.`); }
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That war has already begun. Press Watch to see it.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= maxSeats(d.theater || 'eastern')) return false; if (d.seats.some(s => s.cid === ME)) return; d.seats.push({ cid: ME, name: myName(), bot: false, choose }); });
      if (!ok) { room.stop(); return toast('That room is full or already playing.'); }
    }
    enterRoom(room);
  }
  Watch.mount({ net: Net, adapter, me: ME, toast, name: myName, onDoc, enter: r => enterRoom(r), players: d => d.game && d.game.players,
    again: () => { S.game = null; onDoc(S.room.doc); },
    mask: d => { const g = d.game, f = E.fog(g, -1); g.seed = 0; g.players.forEach(p => { p.persona = null; }); if (f.sig) Object.assign(g.sig, { orders: null, decoys: null, tel: null }); if (g.ev) { g.ev.deck = g.ev.deck.map(() => null); }
      if (g.sr) { g.sr.intel = []; g.sr.leak = {}; if (g.sr.wait) { g.sr.wait.open = {}; for (const k in g.sr.wait.seal) g.sr.wait.seal[k] = true; } } } }); // someone watching sees none of anybody's secrets
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; S.simPw = null; S.lostDraft = false; loadDrafts(); room.start(1000); onDoc(room.doc); }
  $('#addBot').onclick = () => S.room.edit(d => { if (d.seats.length >= maxSeats(d.theater) || d.status !== 'lobby') return false; d.seats.push({ cid: 'bot-' + d.seats.length + '-' + Math.random().toString(36).slice(2, 5), name: genNames(1, d.seats.map(q => q.name))[0], bot: true }); });
  $('#rotateRoles').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME || d.seats.length < 2) return false; d.seats.push(d.seats.shift()); });
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null;
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => {
    if (d.status !== 'lobby' || d.host !== ME || !E.TH.byId[d.theater].seats[d.seats.length]) return false;
    d.status = 'play'; d.open = false; d.options = gameOpts(opts);
    d.game = E.newGame({ theater: d.theater, players: d.seats.map(s => ({ name: s.name, bot: s.bot, cid: s.cid, choose: !!s.choose })), options: d.options });
  });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const th = doc.theater || 'eastern', T = E.TH.byId[th];
    if (S.th !== th) { S.th = th; renderTheaters(); renderLen(); renderOpts(); }
    const box = $('#lobbySeats'); box.innerHTML = ''; const host = doc.host === ME, n = doc.seats.length, plan = T.seats[Math.max(minSeats(th), n)] ? Math.max(minSeats(th), n) : maxSeats(th);
    doc.seats.forEach((s, i) => {
      const pws = i < plan ? seatPowers(th, plan, i) : [];
      const r = el('div', 'seat', `${dotsOf(th, pws)}<div class="nm">${esc(s.name)}<small>${n < 2 ? 'Waiting for a rival' : esc(roleName(th, pws))}${s.bot ? ' · secret personality' : ''}${s.cid === doc.host ? ' · host' : ''}${s.cid === ME ? ' · you' : ''}</small></div>${s.bot && host ? '<button class="btn small" data-x aria-label="Remove bot">✕</button>' : ''}`);
      if (pws.length) r.style.setProperty('--c', T.powers[pws[0]].hex);
      const x = r.querySelector('[data-x]'); if (x) x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.cid !== s.cid); });
      box.appendChild(r);
    });
    for (let i = n; i < maxSeats(th); i++) box.appendChild(el('div', 'seat', `<div class="nm" style="color:var(--mut);padding:8px 0">Open seat${i >= minSeats(th) ? ' (optional)' : ''}</div>`));
    ['startOnline', 'addBot', 'rotateRoles'].forEach(id => $('#' + id).classList.toggle('hidden', !host));
    $('#addBot').disabled = n >= maxSeats(th);
    $('#startOnline').disabled = !T.seats[n];
    $('#lobbyNote').textContent = host ? `${T.name}: ${Object.keys(T.seats).join(' or ')} players. Swap sides to rotate the seats; add bots or wait for friends, then start.` : 'Waiting for the host to start the war.';
  }
  function onDoc(doc) {
    doc = Watch.look(doc);
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); return leaveRoom(); }
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) showTitle(); if (!doc.seats.some(s => s.cid === ME)) { S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; } return renderLobby(doc); }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That war has already begun. Press Watch to see it.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) showGame(doc.game.th);
      // (the same v from another writer: two screens' moves raced and only theirs was stored, so take it; ours is made again)
      const raced = S.game && doc.game.v === S.game.v && doc.game.gid === S.game.gid && S.gameFrom && doc.writer && doc.writer !== S.gameFrom && JSON.stringify(doc.game) !== JSON.stringify(S.game);
      S.gameFrom = doc.writer;
      if (!S.game || raced || doc.game.v !== S.game.v || doc.game.gid !== S.game.gid) { if (!S.game || doc.game.gid !== S.game.gid) { S.overShown = false; S.reported = false; S.fxPlayed = doc.game.fx.seq; S.awayBuf = []; S.away = null; } S.game = doc.game; onState(); }
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online war: ' + E.TH.byId[doc.game.th].short, detail: saveDetail(doc.game) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }
  // an online pause is part of the room: every screen shows it and nobody moves until someone resumes
  function onlinePause(doc) {
    if (!doc.paused || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); if (R) R.freeze(false); if (doc.game.phase !== 'over') toast('Back to the war.'); refresh(); scheduleBot(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT); if (R) R.freeze(true);
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the war' : 'Paused by ' + doc.paused.by,
      text: 'Nobody can move until someone presses Resume. You can leave and come back later: the war waits in the room, and it shows under Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => { S.pauseShown = false; if (R) R.freeze(false); const room = S.room; if (room) room.stop(); S.room = null; S.game = null; S.doc = null; showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); }, quitLabel: 'Leave for now' });
  }
  const pausedNow = () => S.paused || (S.mode === 'online' && S.doc && S.doc.paused);
  const saveDetail = st => `round ${st.round}${st.opts.length === 'short' ? ' of ' + E.vic(st.th, st.opts).shortRounds : ''} · ${st.sr ? STEP_NAME[st.step] || 'everyone at once' : E.POW(st)[st.turn].name}`;
  function pause() {
    const st = S.game; if (!st || st.phase === 'over') return;
    if (S.mode === 'online') { S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); if (R) R.freeze(true); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your war is saved on this device. Leave now and pick it up later from Continue on the start screen.',
      resume: () => { S.paused = false; if (R) R.freeze(false); refresh(); scheduleBot(); },
      quit: () => { S.paused = false; if (R) R.freeze(false); S.game = null; showTitle(); }, quitLabel: 'Save and quit' });
  }
  $('#pauseBtn').onclick = () => pause();
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st || S.lesson) return;   // (the Codebreaker school is never saved)
    if (st.phase === 'over') return Saves.clearLocal();
    const bots = st.players.filter(p => p.bot).length, T = E.TH.byId[st.th];
    Saves.saveLocal({ v: 1, game: st, lastPlayers: S.lastPlayers, drafts: S.drafts }, { label: (humansHere(st).length > 1 ? 'One-device war' : 'War vs ' + (bots === 1 ? 'a bot' : bots + ' bots')) + ': ' + T.short, detail: saveDetail(st) });
  }
  function resumeLocal(p) {
    if (!p || !p.game || !E.TH.byId[p.game.th]) return;
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } Saves.closePause(); closeOverlay();
    S.mode = 'local'; S.doc = null; S.paused = false; S.pauseShown = false; S.overShown = false; S.reported = false; S.lastTurnKey = null; S.viewer = null; S.bv = null; clearSel();
    S.lastPlayers = p.lastPlayers; S.game = p.game; S.drafts = p.drafts || {}; S.simPw = null; S.lostDraft = false; S.handSeat = -1; S.curtain = null; S.telSeen = null; S.cardSeen = p.game.gid + ':' + p.game.round;
    showGame(p.game.th);
    if (R) { R.freeze(false); R.setState(Object.assign({}, p.game, { gid: -1 }), [], {}); } // a fresh start for the renderer: nothing old replays
    onState(); toast('Welcome back. Your war is just as you left it.');
  }

  // ---- title: searchlights over a relief map at night ----
  let titleRAF = null;
  function startTitle() {
    const cv = $('#titleCanvas'), c = cv.getContext('2d'), t0 = performance.now();
    const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    function fr(now) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = (now - t0) / 1000;
      const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#060a08'); sky.addColorStop(0.55, '#14201a'); sky.addColorStop(0.85, '#2a2a1c'); sky.addColorStop(1, '#0b0f0c');
      c.fillStyle = sky; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(255,250,230,${0.25 + 0.5 * hash(i, 9)})`; c.fillRect(hash(i, 5) * w, hash(i, 6) * h * 0.55, 1.3, 1.3); }
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) { const bx = w * (0.12 + i * 0.26), a = -Math.PI / 2 + Math.sin(t * 0.35 + i * 1.7) * 0.6; const g = c.createLinearGradient(bx, h * 0.9, bx + Math.cos(a) * h, h * 0.9 + Math.sin(a) * h); g.addColorStop(0, 'rgba(255,240,200,.18)'); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(bx, h * 0.9); c.lineTo(bx + Math.cos(a - 0.045) * h * 1.2, h * 0.9 + Math.sin(a - 0.045) * h * 1.2); c.lineTo(bx + Math.cos(a + 0.045) * h * 1.2, h * 0.9 + Math.sin(a + 0.045) * h * 1.2); c.fill(); }
      c.restore();
      // planes crossing the searchlights
      for (let i = 0; i < 5; i++) { const tt = ((t * 0.05 + i * 0.21) % 1), x = -0.1 * w + tt * 1.2 * w, y = h * (0.16 + 0.06 * i) + Math.sin(t + i) * 4; c.fillStyle = 'rgba(12,16,14,.9)'; c.beginPath(); c.moveTo(x + 12, y); c.lineTo(x - 10, y - 2); c.lineTo(x - 12, y + 2); c.closePath(); c.fill(); c.fillRect(x - 3, y - 9, 4, 18); c.fillRect(x - 11, y - 4, 2, 8); }
      // hills
      c.fillStyle = '#0a0e0b'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * 0.88 - Math.sin(x * 0.013) * 14 - Math.sin(x * 0.031 + 2) * 7); c.lineTo(w, h); c.fill();
      titleRAF = requestAnimationFrame(fr);
    }
    cancelAnimationFrame(titleRAF); titleRAF = requestAnimationFrame(fr);
  }
  const stopTitle = () => cancelAnimationFrame(titleRAF);
  startTitle();

  // ================= GAME =================
  let R = null, Rth = null;
  function startLocal(players) {
    Snd.unlock(); S.mode = 'local'; S.room = null; S.overShown = false; S.reported = false; S.lastTurnKey = null; S.viewer = null; S.lastPlayers = players; S.bv = null;
    S.paused = false; S.handSeat = null; S.curtain = null; S.telSeen = null; S.cardSeen = null; S.drafts = {}; S.simPw = null; S.lostDraft = false; S.game = E.newGame({ theater: S.th, players, options: gameOpts(opts) }); saveLocal(); showGame(S.game.th); onState();
  }
  // during a war the page itself never zooms (the map has its own pinch zoom); the title screen zooms as usual
  const VPM = document.querySelector('meta[name=viewport]'), VP0 = VPM ? VPM.content : '';
  const lockPageZoom = on => { if (VPM) VPM.content = on ? VP0 + ', maximum-scale=1, user-scalable=no' : VP0; };
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => { if (!$('#game').classList.contains('hidden')) e.preventDefault(); }, { passive: false }));
  function showGame(th) {
    lockPageZoom(true);
    S.fxPlayed = S.game ? S.game.fx.seq : 0; S.awayBuf = []; S.away = null; S.lastTurnPw = S.game ? S.game.turn : null; S.bank = { pw: null, shown: null, raf: 0 }; S.flowLog = []; S.tour = null; S.rec = null; S.recNew = !!S.game && S.game.round === 1 && S.game.v < 2; $('#coach').classList.add('hidden');
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); stopTitle(); closeOverlay();
    if (R && Rth !== th) { R.dispose(); R = null; }
    if (!R) {
      Rth = th;
      R = RND.Renderer($('#cv'), th, {
        onTap, onArrow: (o, sx, sy) => explainArrow(o, sx, sy), dblTapOK: () => !S.placeK, hover: onHover, idle: () => { refresh(); scheduleBot(); }, sound: k => Snd[k] && Snd[k](), fastBots: () => S.fastBots,
        fx: f => { try { onFx(f); } catch (e) { console.warn("fx", f.kind, e); } }   // one bad note never stops the map
      });
    } else R.resize();
    $('#camBar').classList.toggle('flat', R.mode !== '3d');
    setTimeout(() => R && !(S.game && S.game.battle) && R.overview(), 30);
  }
  function showTitle() { if (S.lesson) lessonCleanup(); lockPageZoom(false); clearTimeout(S.botT); cbStop(); Saves.closePause(); closeOverlay(); closeTelegram(); hideEventCard(); S.curtain = null; $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); startTitle(); renderAll(); cont.render(); }
  // the camera rail: 🎯 snaps back to the whole board; turn, tilt and zoom
  // a touch screen: one finger moves the map (turning is on the ⟲ ⟳ buttons)
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches) { const tip = $('#camBar .camTip'); if (tip) tip.textContent = 'Drag to move · pinch to zoom'; }
  $('#zoomIn').onclick = () => R && R.zoom(1.3); $('#zoomOut').onclick = () => R && R.zoom(1 / 1.3); $('#fitBtn').onclick = () => R && R.overview();
  $('#rotL').onclick = () => R && R.rotate(Math.PI / 4); $('#rotR').onclick = () => R && R.rotate(-Math.PI / 4);
  $('#tiltBtn').onclick = () => { if (!R || !R.tilt) return; const k = R.tilt(); toast(['Raised view.', 'Low view: close to the ground.', 'Straight down: the whole map like a chart.'][k]); };
  $('#menuBtn').onclick = () => menu();
  $('#sitBtn').onclick = () => situation();

  const P = () => E.POW(S.game);
  const mineSeat = i => i != null && S.game.players[i] && (S.mode === 'local' ? !S.game.players[i].bot : !Watch.on && S.game.players[i].cid === ME);
  const humansHere = st => st.players.filter(p => (S.mode === 'local' ? !p.bot : p.cid === ME));
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);
  const actorPw = () => E.actor(S.game);
  const actorSeat = () => { const pw = actorPw(); return pw < 0 ? null : S.game.ctrl[pw]; };
  function viewerSeat() {
    const st = S.game; if (!st) return null;
    if (S.mode === 'online') { const i = st.players.findIndex(p => p.cid === ME); return i < 0 ? null : i; }
    if (st.sr) { const must = E.simActors(st).map(q => st.ctrl[q]).filter(i => !st.players[i].bot); if (must.length) return must.includes(S.viewer) ? S.viewer : must[0]; }
    const a = actorSeat(); if (a != null && !st.players[a].bot) return a;
    if (S.viewer != null && st.players[S.viewer] && !st.players[S.viewer].bot) return S.viewer;
    const h = humansHere(st)[0]; return h ? h.id : null;
  }
  const viewPowers = () => { const v = S.viewer; return v == null ? [] : S.game.players[v].powers; };
  const canAct = () => {
    const st = S.game; if (!st || st.phase !== 'play' || pausedNow() || S.acting || !R || S.curtain != null || S.viewer == null || !mineSeat(S.viewer)) return false;
    // simultaneous rounds: every side plans at once (battles still go one at a time)
    if (st.sr && st.sr.wait) return E.simActors(st).some(q => st.ctrl[q] === S.viewer) && !st.sr.wait.opening;
    return actorSeat() === S.viewer && !R.busy();
  };

  function scheduleBot() {
    clearTimeout(S.botT); const st = S.game; if (!st || st.phase !== 'play') return;
    if (st.mc) return mineSchedule(st);
    if (st.sr) return simSchedule(st);
    const pw = E.actor(st); if (pw < 0) return;
    const p = st.players[st.ctrl[pw]];
    let driver = isHost(); if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 8000) { const h = st.players.find(q => !q.bot && q.cid); driver = h && h.cid === ME; }
    if (!driver || pausedNow()) return;
    // a person who chose "fight it out" keeps rolling until a choice is needed
    if (!p.bot) { if (S.autoBattle && S.autoBattle === battleKey(st) && st.battle && st.battle.A === pw && (st.battle.stage === 'decide' || st.battle.stage === 'start') && mineSeat(st.ctrl[pw])) S.botT = setTimeout(() => { if (S.game === st && !R.busy() && !pausedNow()) commit(pw, { t: 'fight' }, true); else scheduleBot(); }, 250); return; }
    S.botT = setTimeout(() => { if (S.game !== st || pausedNow()) return; if (R.busy()) return scheduleBot(); const a = Bots.botAction(st, pw); if (a) commit(pw, a, true); }, S.mode === 'local' ? (S.fastBots ? 40 : 140) : 420);
  }
  async function commit(pw, act, isBot) {
    if (S.acting && !isBot) return; const st = S.game;
    if (pausedNow()) { if (!isBot) toast('The war is paused.'); return; }
    const err = E.check(st, pw, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return; }
    if (!isBot) Snd.pick();
    if (S.mode === 'local') { S.game = E.apply(st, pw, act); saveLocal(); return onState(); }
    S.acting = !isBot; const gid = st.gid;
    try {
      const ok = await S.room.edit(d => { if (d.paused || !d.game || d.game.gid !== gid || E.check(d.game, pw, act)) return false; d.game = E.apply(d.game, pw, act); });
      if (!ok && !isBot) toast('That didn\'t go through. Try again.');
    } finally { S.acting = false; refresh(); }
  }
  function onState() {
    const st = S.game, prev = S.viewer;
    S.viewer = viewerSeat();
    if (prev !== S.viewer) clearSel();
    const tk = st.gid + ':' + st.round + ':' + st.turn + ':' + st.step + (st.sr && st.sr.wait ? ':' + st.sr.wait.kind + ':' + (S.viewer != null && st.sr.wait.seal[S.viewer] != null) : '');
    if (tk !== S.lastTurnKey) { S.lastTurnKey = tk; clearSel(); if (st.step !== 'battle' && st.step !== 'sbattle') S.autoBattle = false; if (st.step !== 'react') closeTelegram(); }
    curtainCheck();
    if (S.sel != null && !selectable(st.sr ? simView(st) : st, S.sel)) { S.sel = null; S.selU = null; }
    if (!st.battle || st.battle.stage !== 'need') S.casU = null;
    refresh(); scheduleBot();
  }
  function clearSel() { S.sel = null; S.selU = null; S.placeK = null; if (S.ord) { S.ord.from = null; S.ord.u = null; } S.rx = null; }

  // ---------- selection and highlights ----------
  const myUnits = (st, x) => E.unitsAt(st, x).filter(u => u.pw === st.turn);
  const movable = (st, x) => myUnits(st, x).filter(u => u.on == null && E.mvLeft(u) > 0 && !(st.step === 'combat' && u.k === 'aa') && !((st.step === 'noncombat' || st.step === 'plan') && u.cm && !E.isAir(u.k)) && !(st.step === 'combat' && E.unitsAt(st, x).some(q => E.isEnemy(st, q.pw, st.turn))));
  const cargoHere = (st, x) => myUnits(st, x).filter(u => u.on != null && (() => { const t = st.u.find(q => q.id === u.on); return t && !t.ul; })());
  const selectable = (st, x) => (st.step === 'combat' || st.step === 'noncombat' || st.step === 'plan') && (movable(st, x).length > 0 || cargoHere(st, x).length > 0);
  function defaultSel(st, x) {
    const u = {}; for (const q of movable(st, x)) u[q.k] = (u[q.k] || 0) + 1;
    const c = {}; return { u, c };
  }
  // where the selection can go: [{ to, type }]
  function dests(st) {
    const out = [], x = S.sel, N = E.nodes(st); if (x == null || !S.selU) return out;
    const u = S.selU.u, c = S.selU.c, pw = st.turn;
    const cargoAll = {}; for (const q of cargoHere(st, x)) cargoAll[q.k] = (cargoAll[q.k] || 0) + 1;
    const cargo = tot(c) ? c : cargoAll;
    for (let y = 0; y < N.length; y++) {
      if (y === x) continue;
      let info = tot(u) ? E.moveInfo(st, pw, { t: 'move', from: x, to: y, u }) : 'none';
      let a = { t: 'move', from: x, to: y, u: Object.assign({}, u) };
      if (typeof info === 'string' && N[x].sea && !N[y].sea && tot(cargo)) { info = E.moveInfo(st, pw, { t: 'move', from: x, to: y, u: cargo }); a = { t: 'move', from: x, to: y, u: Object.assign({}, cargo) }; }
      // bombers alone next to an enemy factory may also raid it
      let raid = null;
      if ((st.step === 'combat' || st.step === 'plan') && st.opts.bombing && tot(u) && Object.keys(u).every(k => k === 'bmb' || !u[k]) && !N[y].sea && st.fac[y] && E.isEnemy(st, st.own[y], pw)) { const ri = E.moveInfo(st, pw, { t: 'move', from: x, to: y, u, raid: true }); if (typeof ri !== 'string') raid = { t: 'move', from: x, to: y, u: Object.assign({}, u), raid: true }; }
      if (typeof info === 'string') { if (raid) out.push({ to: y, type: 'raid', a: raid }); continue; }
      const foe = E.unitsAt(st, y).some(q => E.isEnemy(st, q.pw, pw));
      let type = info.kind === 'load' ? 'load' : info.kind === 'unload' ? (foe ? 'attack' : st.step === 'combat' || (st.step === 'plan' && E.isEnemy(st, st.own[y], pw)) ? 'take' : 'unload') : info.kind === 'raid' ? 'raid' : foe ? 'attack' : (!N[y].sea && E.isEnemy(st, st.own[y], pw)) ? 'take' : 'move';
      if (st.sig && st.step === 'combat' && E.offOrders(st, pw, a, info)) type = 'loose';   // not in the sealed orders: costs a level
      out.push({ to: y, type, a, raid });
    }
    return out;
  }
  function sources(st) { const out = []; for (let x = 0; x < E.nodes(st).length; x++) if (selectable(st, x)) out.push(x); return out; }
  function uiFor(st) {
    const ui = { hover: S.hover >= 0 ? S.hover : null };
    if (st.sr) return simUi(st, ui);
    if (st.battle) ui.battleAt = st.battle.at;
    // Signals: your own side's orders as arrows; the intercept's marks for the side that read it
    const vt = S.viewer != null && st.players[S.viewer] ? st.players[S.viewer].team : null, sg = st.sig;
    if (sg && vt && S.curtain == null && st.phase === 'play') {
      if (sg.orders && vt === E.team(st, st.turn) && ['orders', 'react', 'combat'].includes(st.step)) ui.orders = sg.orders.map(o => ({ from: o.from, to: o.to, n: tot(o.u), kind: 'order', pw: st.turn })).concat((sg.decoys || []).map(d => ({ from: d.from, to: d.to, decoy: true, kind: 'decoy', pw: st.turn })));
      if (sg.tel && vt !== E.team(st, st.turn) && ['react', 'combat'].includes(st.step)) { ui.intel = intelOf(st, sg.tel); ui.intelX = ui.intel.filter(i => i.kind === 'target').map(i => i.x); }
    }
    { const km = S.curtain == null ? knownMines(st) : []; if (km.length) ui.mines = km; }
    const me = myPw();
    if (me != null && st.phase === 'play' && S.curtain == null && E.friendly(st, st.turn, me)) {
      const early = ['buy', 'orders', 'place'].includes(st.step) && intentsOn(), hov = S.hover >= 0 ? S.hover : null;
      if (early || (hov != null && E.unitsAt(st, hov).some(u => E.isEnemy(st, u.pw, me)))) {
        const list = Help.intents(E.fog(st, me), me).filter(g => early || g.from.includes(hov)).slice(0, 6), out = [];
        for (const g of list) for (const x of g.from.slice(0, 2)) out.push({ from: x, to: g.to, n: g.n, col: P()[g.pw].hex, intent: true, kind: 'forecast', pw: g.pw, win: g.win, all: g.from });
        if (out.length) ui.intents = out;
      }
    }
    if (!canAct()) return ui;
    const sp = st.step, pw = st.turn;
    if (sp === 'orders') {
      const o = S.ord || { mode: 'order' };
      if (o.from == null) ui.sources = o.mode === 'decoy' ? decoySources(st, pw) : orderSources(st, pw);
      else { ui.sel = o.from; ui.dests = (o.mode === 'decoy' ? E.decoyTargets(st, pw, o.from) : E.orderTargets(st, pw, o.from, o.u || E.orderPool(st, pw, o.from))).map(to => ({ to, type: o.mode === 'decoy' ? 'decoy' : 'order' })); }
      return ui;
    }
    if (sp === 'react') {
      const rx = S.rx, R2 = actorPw(); if (!rx) return ui;
      if (rx.from == null) { ui.marks = E.reactSources(st, R2, rx.kind); ui.markGlyph = REACT_NAME[rx.kind][0]; ui.markCol = '#3e8f5a'; }
      else { ui.sel = rx.from; ui.dests = E.reactDests(st, R2, rx.kind, rx.from).map(to => ({ to, type: 'react' })); }
      return ui;
    }
    if (sp === 'combat' || sp === 'noncombat') {
      if (S.sel != null) { ui.sel = S.sel; ui.dests = dests(st).filter(d => actOK(d, S.stg && S.stg.act)).map(d => ({ to: d.to, type: S.stg && S.stg.act === 'raid' ? 'raid' : d.type })); }
      else ui.sources = sources(st);
      if (sp === 'combat') ui.targets = st.battles ? [] : [];
    } else if (sp === 'place') {
      const h = st.held[pw]; if (!S.placeK || !(h[S.placeK] > 0)) S.placeK = KINDS.concat(['fac']).find(k => h[k] > 0 && E.placeSpots(st, pw, k).length) || null;
      if (S.placeK) { ui.marks = E.placeSpots(st, pw, S.placeK); ui.markRGB = '255,214,120'; }
    } else if (sp === 'battle' && st.battle) ui.battleAt = st.battle.at;
    return ui;
  }
  function refresh() {
    const st = S.game; if (!st || !R) return;
    S.infoShown = false;
    // staged planning: start at the first group when a plan or a move step begins, and go on to the next group after
    // each move (the list skips units that already have an order)
    { const c = staged() && stageCtx(), key = c ? `${st.gid}:${st.round}:${st.step}:${st.turn}:${S.viewer}` : null;
      // (the revise step starts with nothing picked: first what was cracked, your plan and the stages to add moves from)
      if (c && key !== S.stgKey) { S.stgKey = key; S.stg = null; if (c.revise) { S.sel = null; S.selU = null; } else S.stgAdv = true; }
      if (!c) S.stgKey = null;
      if (c && S.stgAdv) { S.stgAdv = false; stageGo(S.stg ? S.stg.si : 0, S.stg ? S.stg.gi : 0); return; } }
    if ((cbRun || S.cb || S.cbGrow) && (st.step !== 'srevise' || S.curtain != null)) cbStop();
    S.viewer = viewerSeat();
    // simultaneous rounds: while you plan, the map shows your own plan played out (the real board stays behind it)
    const view = st.sr ? simView(st) : st, ui = uiFor(st);
    if (view !== st) { R.setState(view, viewPowers(), ui); if (R.sync && !R.busy()) R.sync(); S.projBase = st; }
    else { const pb = S.projBase; S.projBase = null; if (pb && pb !== st && pb.gid === st.gid && R.sync && !R.busy()) { R.setState(pb, viewPowers(), ui); R.sync(); } R.setState(st, viewPowers(), ui); }
    renderHUD(); renderDock(); renderLog(); maybeTour(); maybeRecap(); renderKey(st, ui); arrowTips(ui); if (!S.infoShown) clearSideInfo();
    if (st.ev && st.ev.card && st.ev.cardRound === st.round && st.phase === 'play' && S.cardSeen !== st.gid + ':' + st.round && !R.busy() && S.curtain == null) { S.cardSeen = st.gid + ':' + st.round; showEventCard(st.ev.card, 'drawn'); }
    if (st.phase === 'over' && !S.overShown && !R.busy()) { S.overShown = true; setTimeout(gameOver, 900); }
  }

  // ---------- the status strip ----------
  function renderHUD() {
    placeBar(); const st = S.game, T = E.TH.byId[st.th], V = E.vic(st.th, st.opts), all = E.board(st.th).vcs.length, ax = E.vcCount(st, 'axis');
    $('#round').textContent = st.opts.length === 'short' ? `${st.round}/${V.shortRounds}` : String(st.round);
    const goal = st.opts.length === 'short' ? V.axisShort : V.axisFinish;
    $('#vcs').textContent = `${ax}/${goal}`;
    const axHex = T.powers.find(p => p.team === 'axis').hex;
    $('#meterBox').style.setProperty('--ax', axHex); $('#meter').style.width = Math.min(100, ax / all * 100) + '%'; $('#meterGoal').style.left = (goal / all * 100) + '%';
    $('#meterBox').title = `The Axis holds ${ax} of the ${all} victory cities; it needs ${goal}.`;
    const pw = viewPowers().includes(st.turn) ? st.turn : (viewPowers()[0] != null ? viewPowers()[0] : st.turn);
    $('#bankLbl').textContent = P()[pw].short; setBank(pw, st.money[pw] - (R && R.busy() ? pendingMoney(st, pw) : 0));
    const who = $('#who'); who.innerHTML = '';
    for (const pw2 of E.board(st.th).order) {
      const p = st.players[st.ctrl[pw2]], Pw = P()[pw2];
      // with Signals on, each power's dot is a cipher wheel: its codebreaking level against the enemy
      const dot = st.sig ? `<i class="dialI">${dialSVG(st.sig.lvl[pw2], Pw.hex, 24, st.sig.pts[pw2])}</i>` : '<i></i>';
      // simultaneous rounds: ✓ done or … still planning, for every side at once
      const w = st.sr && st.sr.wait, sd = w && w.who.includes(st.ctrl[pw2]) && st.phase === 'play' ? ((w.opening ? w.open : w.seal)[st.ctrl[pw2]] != null ? '<b class="dn" title="Done">✓</b>' : '<b class="dn thinking" title="Still planning">…</b>') : '';
      const ch = el('button', 'chip' + (pw2 === st.turn && st.phase === 'play' ? ' turn' : '') + (!E.alive(st, pw2) ? ' out' : '') + (st.sig ? ' sig' : ''), `${dot}<span>${esc(Pw.short)}</span><small>$${st.money[pw2]}</small>${sd}`);
      ch.style.setProperty('--c', Pw.hex);
      const inc = E.incomeOf(st, pw2);
      ch.title = `${Pw.name}, commanded by ${p.name}${mineSeat(p.id) && S.mode === 'online' ? ' (you)' : ''}: $${st.money[pw2]} in the treasury, income ${inc.total} a turn${inc.capLost ? ' (capital lost: no income)' : ''}.${st.sig ? ` Codebreakers at level ${st.sig.lvl[pw2]} of 5 (${st.sig.pts[pw2]} of 3 points toward the next).` : ''}`;
      ch.onclick = () => st.sig || st.ev ? situation() : toast(ch.title);
      who.appendChild(ch);
    }
    // battles won and the next free troops, for each side
    { const w = st.wins || { axis: 0, allies: 0 }, nx = tm => E.nextWins(st, tm), vt = S.viewer != null && st.players[S.viewer] ? st.players[S.viewer].team : 'axis';
      const ch = el('button', 'chip wins', `<b class="wn">🎖 ${w[vt]}${nx(vt) ? '/' + nx(vt) : ''}</b>`); ch.title = drawLine(st, 'axis') + ' ' + drawLine(st, 'allies'); ch.onclick = () => drawsSheet(); who.appendChild(ch); }
    // the situation button: the event deck in play and this round's weather
    const sb = $('#sitBtn'); sb.classList.toggle('hidden', !(st.sig || st.ev || st.opts.weather));
    if (st.ev || st.opts.weather) { $('#sitDeck').textContent = st.ev ? ROMAN[st.ev.era] || 'I' : ''; $('#sitWx').textContent = wxGlyph(st); } else { $('#sitDeck').textContent = ''; $('#sitWx').textContent = '📡'; }
    sb.title = `${st.ev ? `Event deck ${ROMAN[st.ev.era]} in play. ` : ''}${st.opts.weather ? (st.wx.length ? st.wx.map(w => `${w.name} over ${w.region}`).join('; ') : 'No weather this round') + (st.season ? ` (${st.season})` : '') + '.' : ''} Tap for the situation.`;
  }
  function placeBar() {
    const box = $('#placeBar'), st = S.game, pw = myPw(); if (!box) return;
    if (!st || pw == null || S.lesson || S.curtain != null || st.phase !== 'play') { box.classList.add('hidden'); return; }
    const a = Tl.place(E.fog(st, pw), pw);
    box.innerHTML = `<span><b>${esc(a.a)}</b><small>${esc(a.b)}</small></span><u>Why?</u>`; box.classList.remove('hidden'); box.classList.toggle('good', !!a.good);
    box.onclick = () => whyOpen(E.fog(st, pw), pw, a.why);
  }
  function renderLog() {
    const st = S.game, lg = $('#log'); if (!lg || getComputedStyle($('#side')).display === 'none') return;
    lg.innerHTML = '';
    st.log.slice().reverse().slice(0, 80).forEach(l => { const d = el('div', l.big ? 'big' : '', esc(l.t)); if (l.who != null) d.style.setProperty('--c', P()[l.who].hex); lg.appendChild(d); });
  }

  // ---------- the orders dock ----------
  const btn = (text, cls, fn, disabled) => { const b = el('button', 'btn ' + (cls || ''), text); b.onclick = fn; if (disabled) b.disabled = true; return b; };
  const row = items => { const r = el('div', 'acts'); items.forEach(x => { if (x) r.appendChild(x); }); return r; };
  const unitsHTML = (u, pw, size) => KINDS.filter(k => u[k] > 0).map(k => `<span title="${esc(K[k].name)}"><img alt="${esc(K[k].one)}" src="${icon(k, pw, size || 44)}">${u[k]}</span>`).join('') || '<small>none</small>';
  const stepTag = (st, pw) => `<span class="step" style="--c:${P()[pw].hex}">${STEP_NAME[st.step] || ''}</span>`;
  function renderDock() { renderDock0(); hintWhy(); renderAway(); renderCoach(); tourHi(); }
  function renderDock0() {
    const st = S.game; if (!st) return;
    const hint = $('#hint'), panel = $('#panel'); panel.innerHTML = '';
    panel.classList.toggle('sim44', !!st.sr);
    cowardBox(panel);   // (the coward's roll stays in view a few seconds, whatever the dock shows next)
    if (st.phase === 'over') { hint.innerHTML = `<b>${st.winner === 'axis' ? 'The Axis wins.' : 'The Allies win.'}</b> ${esc(st.reason)}`; panel.appendChild(row([el('span', 'grow'), btn('Results', 'go small', gameOver)])); return; }
    if (st.sr) return simDock(st, hint, panel);
    if ((st.step === 'battle' && (st.battle || S.bv)) || (S.bv && R && R.busy())) return battlePanel(st, hint, panel);
    const pw = st.turn, p = st.players[st.ctrl[pw]];
    if (!canAct()) {
      if (S.curtain != null) { hint.innerHTML = `${stepTag(st, actorPw())}Hand the device to <b>${esc(st.players[S.curtain].name)}</b>.`; return; }
      const apw = actorPw(), ap = apw >= 0 ? st.players[st.ctrl[apw]] : p;
      if (st.step === 'orders' && !(R && R.busy())) { hint.innerHTML = `${stepTag(st, pw)}<b>${esc(P()[pw].name)}</b> is writing its orders${p.bot ? '' : ' (' + esc(p.name) + ')'}.${st.sig ? ` Your codebreakers will read them at level ${Math.max(...viewPowers().map(q => st.sig.lvl[q]).concat([0]))}.` : ''}`; return; }
      if (st.step === 'react' && !(R && R.busy())) { hint.innerHTML = `${stepTag(st, apw)}<b>${esc(P()[apw].name)}</b> reads an intercepted signal and reacts${ap.bot ? '' : ' (' + esc(ap.name) + ')'}.${viewPowers().includes(pw) ? ` Their codebreakers are at level ${st.sig.lvl[apw]}.` : ''}`; return; }
      if (R && R.busy()) hint.innerHTML = `${stepTag(st, pw)}<b>${esc(P()[pw].name)}</b>${p.bot ? '' : ' · ' + esc(p.name)}`;
      else hint.innerHTML = `${stepTag(st, pw)}${p.bot ? `<b>${esc(p.name)}</b> commands ${esc(P()[pw].name)}.` : `Waiting for <b>${esc(p.name)}</b> (${esc(P()[pw].name)}).`}`;
      return;
    }
    if (st.step === 'orders') return ordersDock(st, pw, hint, panel);
    if (st.step === 'react') return reactDock(st, actorPw(), hint, panel);
    if (st.step === 'battle') { hint.innerHTML = `${stepTag(st, pw)}<b>No battles left.</b>`; panel.appendChild(row([el('span', 'grow'), btn('On to non-combat moves', 'go', () => commit(pw, { t: 'next' }))])); return; }
    if (st.step === 'buy') return buyDock(st, pw, hint, panel);
    if (st.step === 'combat' || st.step === 'noncombat') return moveDock(st, pw, hint, panel);
    if (st.step === 'place') return placeDock(st, pw, hint, panel);
  }
  // ---------- the game explains itself (tell.js): what a choice does to you, and Why? down to how you win ----------
  // (the board with your sealed plan on it is played as a turn: tell.js needs this war's own rules to say how it is won)
  const planFog = (v, pw) => Object.assign(E.fog(v, pw), { opts: S.game.opts });
  const Tl = window.IFTell, phone = () => innerWidth <= 640 || innerHeight <= 560;
  // the sheet a Why? opens. what: a topic [name, arg], or the lines of a choice (each with its own Why?)
  function whyOpen(v, pw, what) {
    const o = overlay('<div class="sheet whybox"></div>'), box = o.firstChild; let ch = null, n = 1;
    const lines = Array.isArray(what) && what[0] && typeof what[0] === 'object' ? what : null;
    const start = w => { ch = Tl.steps(v, pw, w[0], w[1]); n = 1; draw(); };
    function draw() {
      box.innerHTML = ''; const ends = el('div', 'ends');
      if (!ch) { box.appendChild(el('h3', '', 'What this does to you')); for (const l of lines) box.appendChild(tellRow(l, () => start(l.why))); }
      else {
        ch.slice(0, n).forEach((x, i) => box.appendChild(el('p', i === n - 1 ? 'now' : '', `<b>${esc(x.q)}</b><span>${esc(x.t)}</span>`)));
        if (n < ch.length) { const m = btn(esc(ch[n].q), 'askNext', () => { n++; Snd.pick && Snd.pick(); draw(); }); m.dataset.why = 'more'; ends.appendChild(m); }
        if (lines) ends.appendChild(btn('Back', 'ghost', () => { ch = null; draw(); }));
      }
      const x = btn('Got it', 'go', () => closeOverlay(o)); x.dataset.close = '1'; ends.appendChild(x); box.appendChild(ends);
      box.scrollTop = box.scrollHeight;
    }
    if (lines) draw(); else start(what);
    return o;
  }
  const whyBtn = (v, pw, what, cls) => { const b = el('button', 'whyb' + (cls ? ' ' + cls : ''), 'Why?'); b.type = 'button'; b.onclick = e => { e.stopPropagation(); whyOpen(v, pw, what); }; return b; };
  // one sentence and its Why?
  function tellRow(l, fn) { const r = el('div', 'tellRow' + (l.good ? ' good' : l.bad ? ' bad' : ''), `<span>${esc(l.t)}</span>`); if (l.why) { const b = el('button', 'whyb', 'Why?'); b.type = 'button'; b.onclick = fn; r.appendChild(b); } return r; }
  const tellAdd = (box, v, pw, l) => box.appendChild(tellRow(l, () => whyOpen(v, pw, l.why)));
  // the step you are in has its own Why?, beside its line
  function hintWhy() {
    const h = $('#hint'), st = S.game, pw = myPw(), on = !!(st && h && pw != null && st.phase === 'play' && !S.lesson && S.curtain == null);
    h.classList.toggle('hw', on); if (on) h.appendChild(whyBtn(E.fog(st, pw), pw, [Tl.stepTopic(st)], 'hWhy'));
  }
  // before a war starts: how the side you picked wins this theater
  function titleWhy(th, go) {
    const mineT = !$('#sub-bots').classList.contains('hidden') ? side : 'axis', T = E.TH.byId[th], n = Math.min(...Object.keys(T.seats).map(Number));
    const st = E.newGame({ theater: th, seed: 1, players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), options: go }), pw = T.powers.findIndex(p => p.team === mineT); whyOpen(E.fog(st, pw), pw, ['rounds']);
  }
  // the shop: under each unit, what one more does for you; tap it for Why?
  function shopTell(b, v, pw, k, base) {
    const a = Tl.buy(v, pw, k, base), inf = el('button', 'inf'); inf.type = 'button';
    for (const q of [...b.children]) if (q.tagName === 'B' || q.tagName === 'SMALL') inf.appendChild(q);
    inf.appendChild(el('span', 'tell', `${esc(a.short)} <u>Why?</u>${a.help ? `<i>${esc(a.helpShort)}</i>` : ''}`));
    inf.onclick = () => whyOpen(v, pw, a.lines); b.insertBefore(inf, b.querySelector('.q'));
  }
  // choices one under the other: name and odds, what it does to your place, what it may cost, and a Why? beside each
  function optRows(v, pw, title, list) {
    const box = el('div', 'aopts'); if (title) box.appendChild(el('div', 'aoH', title));
    for (const o of list) {
      const w = el('div', 'aoW'), b = el('button', 'aopt ' + (o.cls || ''), `<span class="l1"><b>${esc(o.name)}</b>${o.right ? `<span>${o.right}</span>` : ''}</span>${o.gain ? `<em${o.flat ? ' class="flat"' : ''}>${esc(o.gain)}</em>` : ''}${o.cost ? `<small>${o.cost}</small>` : ''}${o.warn ? `<span class="wn">⚠ ${esc(o.warn)}</span>` : ''}`);
      b.dataset.to = o.to; if (o.title) b.title = o.title; b.onclick = o.fn; w.appendChild(b); w.appendChild(whyBtn(v, pw, o.lines)); box.appendChild(w);
    }
    return box;
  }
  const attackRow = (v, pw, from, u, o, base) => { const N = E.nodes(v), a = Tl.attack(v, pw, from, u, o, base); return { to: o.to, cls: (o.loose ? 'loose' : '') + (o.empty ? ' take' : ''), name: N[o.to].vc ? N[o.to].vc + ' ★' : N[o.to].name, right: o.empty ? (N[o.to].sea ? 'sink the transports' : base && base.opts.simul ? 'empty now' : 'empty: take it') : a.stuck ? '' : `<i>${Math.round(o.win * 100)}%</i> to win`, gain: a.gain, flat: !a.take || (a.take.n0 === a.take.n1 && !a.take.ends), cost: o.empty ? '' : `you lose ~$${Math.round(o.aLoss)} · they lose ~$${Math.round(o.dLoss)}`, warn: a.warn, title: o.text, lines: a.lines, fn: () => actTap(S.game, o.to) }; };
  const spotRow = (v, o) => ({ to: o.x, cls: 'go2p', name: E.nodes(v)[o.x].vc ? E.nodes(v)[o.x].vc + ' ★' : E.nodes(v)[o.x].name, gain: o.short, flat: o.flat, warn: o.warn, lines: o.lines, fn: () => actTap(S.game, o.x) });
  // the choices for the stack in hand: what it can attack, or else the best places to move it to
  function choiceRows(panel, v, pw, from, u, ds, attacks, base, title) {
    let box = null;
    if (attacks.length) box = optRows(v, pw, title, attacks.map(o => attackRow(v, pw, from, u, o, base)));
    else { const l = Tl.spots(v, pw, from, u, ds.filter(q => q.type === 'move' || q.type === 'unload').map(q => q.to), base); if (l.length) box = optRows(v, pw, '', l.map(o => spotRow(v, o))); }
    if (!box) return; panel.appendChild(box);
    // on a phone the choices come first, right under the group's name; the stages and unit numbers follow
    const bar = panel.querySelector('.stgBar'); if (!phone() || S.lesson || !bar) return;
    panel.insertBefore(box, bar.nextSibling); const chips = bar.querySelector('.stgChips'); if (chips && bar.querySelector('.stgNav')) { const b2 = el('div', 'stgBar'); b2.appendChild(chips); panel.insertBefore(b2, box.nextSibling); }
  }
  // the recap at the start of your next buy: what changed for you since the last one, and what is coming
  // (kept for each person on this device; only a whole stretch from one buy to the next is ever told)
  function recTrack(f) {
    const st = S.game, start = f.kind === 'sphase' && f.ph === 'buy' ? st.players.map(p => p.id) : f.kind === 'turn' && !st.sr ? [st.ctrl[f.pw]] : [];
    S.rec = S.rec || {};
    for (const p of st.players) { if (!mineSeat(p.id)) continue; const q = S.rec[p.id] || (S.rec[p.id] = { on: !!S.recNew, fx: [], r: S.recNew ? 1 : 0, show: null }); if (start.includes(p.id) && f.round !== q.r) { if (q.on && f.round === q.r + 1) q.show = { round: f.round, fx: q.fx }; q.on = true; q.r = f.round; q.fx = []; } else if (q.on) q.fx.push(f); }
  }
  function maybeRecap() {
    const st = S.game, q = S.rec && S.viewer != null ? S.rec[S.viewer] : null; if (!q || !q.show || !st || S.lesson || st.phase !== 'play') return;
    if (q.show.round !== st.round || (st.step !== 'buy' && st.step !== 'sbuy')) { if (q.show.round < st.round || st.round === q.show.round && !R.busy()) q.show = null; return; }
    if (S.curtain != null || !canAct() || R.busy() || document.querySelector('.overlay')) return;
    const pw = myPw(), v = E.fog(st, pw), rc = Tl.recap(v, pw, viewPowers(), q.show.fx), a = Tl.place(v, pw); q.show = null; S.awayClosed = true; renderAway();
    const o = overlay(`<div class="sheet recap"><h2>Round ${st.round}${st.opts.length === 'short' ? ` of ${E.vic(st.th, st.opts).shortRounds}` : ''}</h2></div>`), box = o.firstChild;
    tellAdd(box, v, pw, { t: `${a.a}. ${a.b}.`, why: a.why, good: a.good, bad: !a.good });
    if (rc.happened.length) { box.appendChild(el('h3', '', 'What happened')); rc.happened.forEach(l => tellAdd(box, v, pw, l)); }
    if (rc.next.length) { box.appendChild(el('h3', '', 'What comes next')); rc.next.forEach(l => tellAdd(box, v, pw, l)); }
    const e2 = el('div', 'ends'), g = btn('Go!', 'go', () => closeOverlay(o)); g.dataset.close = '1'; e2.appendChild(g); box.appendChild(e2);
  }
  // capacity for new units this turn
  function capacity(st, pw) {
    const N = E.nodes(st); let land = 0, sea = 0;
    if (P()[pw].noFactory) { for (let x = 0; x < E.board(st.th).NL; x++) if (st.own[x] === pw) land += 2; return { land, sea: 0 }; }
    for (let x = 0; x < E.board(st.th).NL; x++) if (st.own[x] === pw && st.fac[x]) { land += E.placeLimit(st, x); if (E.board(st.th).coastal[x]) sea += E.placeLimit(st, x); }
    return { land, sea };
  }
  // ---- free units for victories: the next draw of each side, on show to everyone; pick 3 at the buy ----
  const drawLine = (st, tm) => { const d = st.draw && st.draw[tm], w = (st.wins || {})[tm] || 0, due = (st.winsDue || {})[tm] || 0, nx = E.nextWins(st, tm); return `${tm === 'axis' ? 'Axis' : 'Allies'}: ${w} battle${w === 1 ? '' : 's'} won.${d ? ` ${due ? `${P()[d.pw].name} picks 3 now from` : nx ? `Next at ${nx} wins:` : 'Next:'} ${d.u.map(k => K[k].one).join(', ')}.` : ''}`; };
  function drawsSheet() {
    const st = S.game; if (!st) return;
    const row1 = tm => { const d = st.draw && st.draw[tm]; return `<div class="drw"><p>${esc(drawLine(st, tm))}</p>${d ? `<div class="drwU">${d.u.map(k => `<img alt="${esc(K[k].one)}" title="${esc(K[k].name)}" src="${icon(k, d.pw, 44)}">`).join('')}</div>` : ''}</div>`; };
    overlay(`<div class="sheet"><h2>🎖 Free units for victories</h2><p>Every battle won counts. At ${E.WINS.at.slice(0, 5).join(', ')}… wins a side picks ${E.WINS.keep} of its next ${E.WINS.draw} units, which everyone can see coming.</p>${row1('axis')}${row1('allies')}<div class="ends"><button class="btn go" data-close>Back to the map</button></div></div>`);
  }
  // the pick: 5 toggles, 3 to keep (cur: the indices kept so far; onDone(keep) when the turn's pick button is pressed)
  function pickRow(st, tm, cur, onChange, onDone) {
    const d = st.draw[tm], box = el('div', 'pick');
    box.appendChild(el('div', 'pickH', `🎖 <b>Free units for your victories:</b> pick ${E.WINS.keep} (${cur.length} of ${E.WINS.keep})`)); box.firstChild.appendChild(whyBtn(E.fog(st, d.pw), d.pw, ['pick'], 'oWhy'));
    const r = el('div', 'pickU');
    d.u.forEach((k, i) => { const on = cur.includes(i), b = el('button', 'pk' + (on ? ' on' : ''), `<img alt="" src="${icon(k, d.pw, 44)}"><span>${esc(K[k].short)}</span>`); b.title = K[k].name; b.setAttribute('aria-pressed', on); b.onclick = () => { const c2 = on ? cur.filter(j => j !== i) : cur.length < E.WINS.keep ? cur.concat([i]) : cur; onChange(c2.sort((a, b2) => a - b2)); }; r.appendChild(b); });
    if (onDone) r.appendChild(btn('✓ Take these', 'go', () => onDone(cur), cur.length !== E.WINS.keep));
    box.appendChild(r); return box;
  }
  function buyDock(st, pw, hint, panel) {
    if (E.pickFor(st, E.team(st, pw)) === pw) { S.pickCur = S.pickCur || []; panel.appendChild(pickRow(st, E.team(st, pw), S.pickCur, c => { S.pickCur = c; renderDock(); }, keep => { S.pickCur = null; commit(pw, { t: 'pick', keep }); })); }
    const Pw = P()[pw], cap = capacity(st, pw), cart = st.cart, n = tot(cart) + tot(st.held[pw]);
    const inc = E.incomeOf(st, pw);
    hint.innerHTML = `${stepTag(st, pw)}<b>${esc(Pw.name)}:</b> $${st.money[pw]} to spend<span class="more"> (income ${inc.total} a turn; A attack, D defence, M moves)</span>. ${Pw.noFactory ? 'New infantry joins your armies in Chinese land (2 a territory).' : `Your factories can take <b>${cap.land}</b> new units this turn${cap.sea ? '<span class="more">, ships in the sea next to a coastal factory</span>' : ''}.`}${n > cap.land ? ' <b>More than that waits for later turns.</b>' : ''}`;
    const shop = el('div', 'shop');
    const kinds = KINDS.filter(k => (!Pw.buys || Pw.buys.includes(k)) && !(E.isSea(k) && !cap.sea && !Pw.navy)).concat(st.opts.factories && !Pw.noFactory ? ['fac'] : []).concat(st.sig ? ['hut', 'cipher'] : []);
    // event cards this power holds: play one now (at the start of the turn)
    const hand = st.ev ? st.ev.hand.filter(h => !E.check(st, pw, { t: 'play', id: h.id })) : [];
    if (hand.length) { const r = el('div', 'olist'); for (const h of hand) { const c = E.board(st.th).cards[h.id], b = el('span', 'och card', `<b>🃏 ${esc(c.name)}</b><small>${esc(c.text.replace(/^Keep this card\. [^:]*: /, ''))}</small><button class="play">Play</button>`); b.querySelector('b').onclick = () => showEventCard(h.id, 'view'); b.querySelector('.play').onclick = () => commit(pw, { t: 'play', id: h.id }); r.appendChild(b); } panel.appendChild(r); }
    const XN = { fac: ['Factory', 'build in land held all turn'], hut: ["Codebreakers' hut", '+1 codebreaking point a turn'], cipher: ['New cipher', "enemy's level -2"] };
    for (const k of kinds) {
      const sp = !K[k], c = sp ? E.XCOST[k] : K[k].cost, have = cart[k] || 0;
      const sub = sp ? `$${c} · ${XN[k][1]}` : `$${c} · A${K[k].att} D${K[k].def} M${K[k].mv}`;
      const b = el('div', 'buy' + (have ? ' has' : '') + (sp ? ' sp' : ''), `<img alt="" src="${k === 'hut' ? hutIcon : k === 'cipher' ? cipherIcon : icon(k, pw, 88)}"><b>${sp ? XN[k][0] : esc(K[k].name)}</b><small>${sub}</small><span class="q"><button aria-label="One fewer">−</button><span>${have}</span><button aria-label="One more">+</button></span>`);
      const [minus, plus] = b.querySelectorAll('button');
      minus.disabled = !have; const plusOff = !!E.check(st, pw, { t: 'buy', k, n: 1 });
      // a + that can't buy stays tappable and lists what is missing ("✗ $4 of $6")
      plus.classList.toggle('off', plusOff); plus.setAttribute('aria-disabled', plusOff ? 'true' : 'false');
      minus.onclick = () => commit(pw, { t: 'buy', k, n: -1 }); plus.onclick = () => { if (plusOff) return toastChk(`Can't buy ${sp ? XN[k][0].toLowerCase() : K[k].one}`, Help.buyChecklist(E.fog(st, pw), pw, k)); commit(pw, { t: 'buy', k, n: 1 }); };
      if (!S.lesson) shopTell(b, E.fog(st, pw), pw, k);
      b.title = k === 'fac' ? 'A new factory' : k === 'hut' ? "A codebreakers' hut at your capital: 1 codebreaking point a turn while it stands (one a side)." : k === 'cipher' ? "A new cipher: the enemy's codebreaking level against you drops by 2." : `${K[k].name}: ${K[k].note || ''}`;
      shop.appendChild(b);
    }
    panel.appendChild(shop);
    panel.appendChild(row([el('span', 'odds', tot(cart) ? `Buying ${[E.desc(cart) === 'nothing' ? '' : E.desc(cart), cart.fac ? 'a factory' : '', cart.hut ? 'a hut' : '', cart.cipher ? 'a cipher' : ''].filter(Boolean).join(', ')}: $${E.worthCart(cart)}` : 'Nothing bought yet.'), el('span', 'grow'), btn(tot(cart) ? 'Done buying' : 'Buy nothing', 'go', () => commit(pw, { t: 'next' }))]));
  }
  function steppers(st, pw, max, cur, onChange, cls) {
    const box = el('div', 'steppers');
    KINDS.filter(k => max[k] > 0).forEach(k => {
      const s = el('div', 'stp ' + (cls || ''), `<img alt="${esc(K[k].one)}" src="${icon(k, pw, 44)}"><button aria-label="Fewer ${esc(K[k].many)}">−</button><b>${cur[k] || 0}<small>of ${max[k]}${cls === 'cargo' ? ' aboard' : ''}</small></b><button aria-label="More ${esc(K[k].many)}">+</button>`);
      const [minus, plus] = s.querySelectorAll('button');
      minus.disabled = !(cur[k] > 0); plus.disabled = (cur[k] || 0) >= max[k];
      minus.onclick = () => { cur[k] = (cur[k] || 0) - 1; if (!cur[k]) delete cur[k]; onChange(); }; plus.onclick = () => { cur[k] = (cur[k] || 0) + 1; onChange(); };
      s.title = K[k].name;
      box.appendChild(s);
    });
    return box;
  }
  function moveDock(st, pw, hint, panel) {
    const combat = st.step === 'combat', N = E.nodes(st);
    const next = combat ? btn('Done: to the battles', 'go', () => commit(pw, { t: 'next' })) : btn('Done moving', 'go', () => doneMoving(st, pw));
    if (S.sel != null) {
      const x = S.sel; if (!S.selU) S.selU = defaultSel(st, x);
      const mv = {}; for (const q of movable(st, x)) mv[q.k] = (mv[q.k] || 0) + 1;
      const cg = {}; for (const q of cargoHere(st, x)) cg[q.k] = (cg[q.k] || 0) + 1;
      const dsAll = dests(st), ds = dsAll.filter(d => actOK(d, S.stg && S.stg.act)), att = ds.filter(d => d.type === 'attack').length, take = ds.filter(d => d.type === 'take').length, loose = ds.filter(d => d.type === 'loose').length;
      hint.innerHTML = `${stepTag(st, pw)}From <b>${esc(N[x].name)}</b>: ${tot(S.selU.u) || tot(S.selU.c) ? esc(E.desc(Object.assign({}, S.selU.u, S.selU.c))) + '.' : 'pick units.'} ${ds.length ? `Tap a highlighted place${att ? ' (red: attack)' : ''}${take ? ' (orange: take empty land)' : ''}${loose ? ' (purple: not in your orders, costs a level)' : ''}.` : 'Nowhere to go with these.'}${tot(cg) && !tot(S.selU.c) ? ' Tap a shore to land the troops aboard.' : ''}`;
      const ch = () => { renderDock(); R.setState(st, viewPowers(), uiFor(st)); };
      stageBar(panel, st, pw, dsAll);
      if (tot(mv)) panel.appendChild(steppers(st, pw, mv, S.selU.u, ch));
      if (tot(cg)) panel.appendChild(steppers(st, pw, cg, S.selU.c, ch, 'cargo'));
      if (tot(S.selU.u)) {
        const vf = E.fog(st, pw), opts2 = combat ? Help.attackOptions(vf, pw, x, S.selU.u).slice(0, 4) : [];
        choiceRows(panel, vf, pw, x, S.selU.u, combat ? [] : ds, opts2, vf, opts2.some(o => o.loose) ? 'Purple: not in your orders' : 'The odds with these units');
      }
      const extra = [];
      if (N[x].sea && movable(st, x).some(u => E.isSea(u.k) && u.k !== 'tpt')) extra.push(whyBtn(E.fog(st, pw), pw, ['mines']), btn(S.dropMine ? '💣 Drop mines: on' : '💣 Drop mines as they leave', S.dropMine ? 'go' : '', () => { S.dropMine = !S.dropMine; renderDock(); }));
      if (!combat && !N[x].sea) for (const clear of [false, true]) if (!E.check(st, pw, { t: 'wire', at: x, clear })) extra.push(btn(clear ? '✂ Clear enemy wire' : '🚧 Wire here', '', () => commit(pw, { t: 'wire', at: x, clear })), clear ? null : whyBtn(E.fog(st, pw), pw, ['wire']));
      panel.appendChild(row([btn('Back', 'ghost small', () => { S.sel = null; S.selU = null; S.dropMine = false; refresh(); })].concat(extra, [el('span', 'grow'), next])));
      return;
    }
    const src = sources(st);
    const lost = !combat ? planesAdrift(st, pw) : [];
    const sealed = combat && st.sig && st.sig.sealed ? ` <b>Sealed orders: ${new Set(st.sig.orders.map(o => o.to)).size} target${new Set(st.sig.orders.map(o => o.to)).size === 1 ? '' : 's'}.</b> ${st.sig.dev ? 'Loose orders already cost you a level this turn.' : 'Any other target (purple) costs a level of code security.'}` : '';
    hint.innerHTML = `${stepTag(st, pw)}${combat ? '<b>Combat move:</b> tap one of your stacks, then an enemy territory or fleet to attack it. Troops board a transport by moving into its sea zone, and land by moving from it onto a shore.' + sealed : '<b>Non-combat move:</b> bring up reinforcements and land every plane (in land you held all turn, or 2 fighters a carrier).'} ${src.length ? 'Your stacks that can move have a gold ring.' : 'Nothing can move.'}${lost.length ? ` <b>${lost.length} plane${lost.length > 1 ? 's have' : ' has'} nowhere to land yet</b> and will be lost.` : ''}`;
    stageBar(panel, st, pw, null);
    panel.appendChild(row([el('span', 'grow'), next]));
  }
  const planesAdrift = (st, pw) => st.u.filter(u => u.pw === pw && E.isAir(u.k) && !(E.landingOK(st, pw, u.at, u.k, 0) && (!E.nodes(st)[u.at].sea || seaFits(st, pw, u.at))));
  const seaFits = (st, pw, x) => { const here = E.unitsAt(st, x); return here.filter(u => u.k === 'ftr' && E.friendly(st, u.pw, pw)).length <= here.filter(u => u.k === 'cv' && E.friendly(st, u.pw, pw)).length * 2; };
  function doneMoving(st, pw) {
    const lost = planesAdrift(st, pw);
    if (lost.length) return confirmSheet('Planes with nowhere to land', `${E.desc(E.count(lost))} can't land where ${lost.length > 1 ? 'they are' : 'it is'} and will be lost at the end of the move. Move them first to land you held all turn, or onto a carrier.`, 'Lose them', () => commit(pw, { t: 'next' }));
    commit(pw, { t: 'next' });
  }
  function placeDock(st, pw, hint, panel) {
    const h = st.held[pw], kinds = KINDS.concat(['fac']).filter(k => h[k] > 0);
    const ok = kinds.filter(k => E.placeSpots(st, pw, k).length);
    hint.innerHTML = `${stepTag(st, pw)}<b>Place new units:</b> ${S.placeK ? `tap a gold place for your ${S.placeK === 'fac' ? 'factory' : esc(K[S.placeK].one)}.` : 'nowhere left to place them; they wait for next turn.'} ${P()[pw].noFactory ? 'Infantry joins any Chinese land you hold (2 a territory).' : '<span class="more">Each factory takes as many units a turn as its territory is worth; ships go into a sea zone next to a coastal factory.</span>'}`;
    const wv = el('div', 'held');
    kinds.forEach(k => { const b = el('button', '', `<img alt="" src="${icon(k, pw, 44)}">${h[k]}`); b.title = k === 'fac' ? 'Factory' : K[k].name; b.setAttribute('aria-pressed', k === S.placeK); b.disabled = !ok.includes(k); b.onclick = () => { S.placeK = k; refresh(); }; wv.appendChild(b); });
    panel.appendChild(wv);
    if (K[S.placeK]) { const vf = E.fog(st, pw), l = Tl.spots(vf, pw, null, { [S.placeK]: 1 }, E.placeSpots(st, pw, S.placeK), vf, 3); if (l.length) panel.appendChild(optRows(vf, pw, 'Where to put it', l.map(o => spotRow(vf, o)))); }
    panel.appendChild(row([btn('Place the rest for me', '', () => commit(pw, { t: 'placeAll' }), !ok.length), el('span', 'grow'), btn('End turn', 'go', () => { if (tot(h) && ok.length) return confirmSheet('End the turn?', `${E.desc(h)} still wait${tot(h) > 1 ? '' : 's'} to be placed. Unplaced units wait for a later turn.`, 'End turn', () => commit(pw, { t: 'next' })); commit(pw, { t: 'next' }); })]));
  }

  // ---------- battles: the dice panel ----------
  // S.bv follows the renderer: the battle being shown and the dice rolled so far (in replay order)
  function onFx(f) {
    const st = S.game; if (!st) return;
    const N = E.nodes(st), Pw = P();
    if (f.seq > S.fxPlayed) S.fxPlayed = f.seq;
    flowBeat(f); awayTrack(f); recTrack(f);
    if (f.kind === 'coward') { S.coward = { f, t: Date.now() }; Snd.pick && Snd.pick(); renderDock(); setTimeout(() => renderDock(), 6600); }
    if (f.kind === 'battle') { S.bv = { at: f.at, A: f.A, D: f.D, a: f.a, d: f.d, rolls: [], aLost: {}, dLost: {}, end: null, type: f.type }; Snd.alarm(); }
    else if (f.kind === 'roll') { if (!S.bv || S.bv.at !== f.at) S.bv = bvFrom(st); if (S.bv) { S.bv.rolls.push(f); Snd.dice(); } }
    else if (f.kind === 'cas' && S.bv && S.bv.at === f.at) { const t = f.side === 'A' ? S.bv.aLost : S.bv.dLost; for (const k in f.lost) t[k] = (t[k] || 0) + f.lost[k]; }
    else if (f.kind === 'battleEnd' && S.bv && S.bv.at === f.at) { S.bv.end = f; setTimeout(() => { if (S.bv && S.bv.end === f && !(S.game.battle)) { S.bv = null; renderDock(); } }, 1600); }
    else if (f.kind === 'raid' && S.bv && S.bv.at === f.at) { S.bv.end = Object.assign({ raid: f.dmg }, f); }
    else if (f.kind === 'turn') turnBanner(f);
    else if (f.kind === 'sphase') simBanner(f);
    else if (f.kind === 'mine' && (f.lost || f.dmg) && (E.tot(f.lost || {}) || E.tot(f.dmg || {}))) toast(`💥 Mines in ${N[f.at].name}: ${Pw[f.pw].short} loses ${E.desc(f.lost || {})}${E.tot(f.dmg || {}) ? ' (a battleship damaged)' : ''}.`);
    else if (f.kind === 'mine' && f.swept) toast(`🧹 ${Pw[f.pw].short} destroyers sweep a minefield in ${N[f.at].name}.`);
    else if (f.kind === 'ace') toast(`✈ Ace level ${f.lvl}: a ${Pw[f.pw].short} ${K[f.k].one} at ${N[f.at].name}.`);
    else if (f.kind === 'victories') { const d = st.draw && st.draw[f.tm]; banner('Free units earned', `${f.tm === 'axis' ? 'The Axis' : 'The Allies'} have won ${f.n} battles: pick 3 of ${d ? d.u.map(k => K[k].one).join(', ') : 'the next 5'} at the next buy.`); }
    else if (f.kind === 'freepick') toast(`🎖 ${Pw[f.pw].name} takes ${E.desc(f.u || {})} for its victories.`);
    else if (f.kind === 'wire') toast(`${f.clear ? '✂ Wire cleared' : '🚧 Barbed wire'} in ${N[f.at].name}.`);
    else if (f.kind === 'sealed' && S.game.sr && !mineSeat(f.seat)) toast(`${st.players[f.seat].name} is done.`);
    else if (f.kind === 'reseal') toast(`${Pw[f.by].name} played a card: everyone checks their buy and presses Done again.`);
    else if (f.kind === 'reveal') { banner('The orders are opened', 'Every move at once, then the battles one by one.'); Snd.alarm && Snd.alarm(); }
    else if (f.kind === 'round') banner(`Round ${f.round}`, st.opts.length === 'short' ? `${E.vic(st.th, st.opts).shortRounds - f.round + 1} round${E.vic(st.th, st.opts).shortRounds - f.round ? 's' : ''} left.` : 'The war goes on.');
    else if (f.kind === 'capture' && N[f.at].vc) banner(`${N[f.at].vc} ${f.pw !== f.by ? 'is liberated' : 'falls'}`, `${Pw[f.by].name} ${f.pw !== f.by ? 'frees' : 'takes'} ${N[f.at].name}${f.plunder ? ` and seizes $${f.plunder}` : ''}.`, Pw[f.by].hex);
    else if (f.kind === 'buy' && !mineSeat(st.ctrl[f.pw])) toast(`${Pw[f.pw].name} buys ${E.desc(f.cart)}${f.cart.fac ? ' and a factory' : ''}.`);
    else if (f.kind === 'lost') toast(`${Pw[f.pw].short} loses ${E.desc(f.u)}: no place to land.`);
    else if (f.kind === 'card') { S.cardSeen = st.gid + ':' + f.round; if (S.curtain == null) showEventCard(f.id, f.played != null ? 'played' : 'drawn'); }
    else if (f.kind === 'intercept') { if (mineSeat(st.ctrl[f.pw])) { banner('Signal intercepted', `Decoded at level ${f.lvl}: react before ${Pw[f.by].name} attacks.`, Pw[f.pw].hex); Snd.turn(); } }
    else if (f.kind === 'orders' && mineSeat(st.ctrl[f.pw]) === false) toast(`${Pw[f.pw].name} seals its orders.`);
    else if (f.kind === 'leak') toast(`Loose orders: ${Pw[f.pw].name} attacked ${f.where} without orders. Its enemy's codebreakers gain a level.`);
    else if (f.kind === 'signal' && (f.up || f.n === 0)) toast(`${Pw[f.pw].short} codebreakers reach level ${f.lvl}${f.why ? ` (${f.why})` : ''}.`);
    else if (f.kind === 'cipher') toast(`${Pw[f.pw].name} brings in a new cipher: the enemy's codebreakers drop 2 levels.`);
    else if (f.kind === 'weather' && f.region) toast(`${f.name} over ${f.region}: nothing moves out of it, and no plane flies into, out of or through it this round.`);
    if (f.kind === 'battle' || f.kind === 'roll' || f.kind === 'battleEnd' || f.kind === 'cas') renderDock();
  }
  // a battle view made from the engine's own record (after a resume, or joining a room mid-battle)
  function bvFrom(st) { const b = st.battle; if (!b) return null; const E2 = E; return { at: b.at, A: b.A, D: b.D, a: E2.count(E2.sideUnits(st, b, 'A')), d: E2.count(E2.sideUnits(st, b, 'D').filter(u => u.k !== 'aa')), rolls: [], aLost: {}, dLost: {}, end: null, type: b.kind, fromState: true }; }
  // "Fight it out" runs one battle by itself, not every battle after it (Dec 12)
  const battleKey = st => st && st.battle ? [st.gid, st.round, st.battle.at, st.battle.kind, st.battle.A].join(':') : null;
  // the coward's roll in words (Andy, Dec 12, 14:22): what a side needs to get away clean
  function pullText(st, b, side) {
    const leaving = E.sideUnits(st, b, side).filter(u => u.on == null), need = E.retreatNeed(st, b, side, leaving), p = Math.round(Math.max(0, 7 - need) / 6 * 100);
    return `Pull back: <b>${need}+</b> to get away clean (${p}%), or they get a free shot`;
  }
  function cowardBox(panel) {
    const c = S.coward; if (!c || Date.now() - c.t > 6500) return;
    const f = c.f, Pw = P()[f.pw], fresh = !c.shown; c.shown = true;
    panel.appendChild(el('div', 'coward' + (fresh ? ' roll' : '') + (f.ok ? ' ok' : ' bad'), `<span class="cDie" style="--c:${Pw.hex}">${FACE[f.r]}</span><div><b>🎲 Coward's roll: ${esc(Pw.short)} needs ${f.need}+</b><small>${f.ok ? `Rolled ${f.r}: a clean getaway.` : `Rolled ${f.r}: caught! The enemy fires once more${E.tot(f.lost || {}) ? `: ${esc(E.desc(f.lost))} lost` : ' (no hits)'}. The rest still get away.`}</small></div>`));
  }
  function battlePanel(st, hint, panel) {
    const b = st.battle, N = E.nodes(st);
    if (b && (!S.bv || S.bv.at !== b.at) && !(R && R.busy())) { S.bv = bvFrom(st); if (b.rolls.length) S.bv.rolls = b.rolls.slice(-1); }
    const bv = S.bv;
    const at = b ? b.at : bv.at, A = b ? b.A : bv.A, D = b ? b.D : bv.D;
    const showing = bv && bv.at === at ? bv : null;
    const kind = b ? b.kind : bv.type;
    const more = st.sr ? st.sr.q.length : st.battles.length, clash = b ? b.clash : bv.clash, meet = b ? b.meet : bv.meet;
    hint.innerHTML = `<span class="step" style="--c:${P()[A].hex}">Battle</span>${clash ? `<b>Border clash</b> between <b>${esc(N[at].name)}</b> and <b>${esc(N[b ? b.to : bv.to].name)}</b>: both sides crossed the same border` : meet ? `<b>${esc(P()[A].short)}</b> and <b>${esc(P()[D].short)}</b> both sail into <b>${esc(N[at].name)}</b>` : `<b>${esc(P()[A].short)}</b> ${kind === 'raid' ? 'bombers raid' : 'attacks'} <b>${esc(N[at].name)}</b>`}${more && st.battle ? ` · ${more} more battle${more > 1 ? 's' : ''} after this` : ''}`;
    // the two sides: what is there now (or what was there when the battle was shown)
    const sideU = side => { if (b && (!R.busy() || !showing)) return E.count(E.sideUnits(st, b, side).filter(u => side === 'A' || u.k !== 'aa' || true)); const base = side === 'A' ? showing.a : showing.d, lost = side === 'A' ? showing.aLost : showing.dLost, o = {}; for (const k in base) { const n = base[k] - (lost[k] || 0); if (n > 0) o[k] = n; } return o; };
    const last = showing && showing.rolls.length ? showing.rolls[showing.rolls.length - 1] : null;
    const fresh = last && last.seq !== S.diceSeen; if (last) S.diceSeen = last.seq;
    const diceHTML = (list, side) => `<div class="dice">${(list || []).map((s, i) => `<span class="die ${s.h ? 'hit' : ''} ${s.k === 'aa' ? 'aa' : ''} ${fresh ? 'roll' : ''}" style="animation-delay:${i * 50}ms" title="${esc(K[s.k] ? K[s.k].one : s.k)}: rolled ${s.r}${s.v ? ', needed ' + s.v + ' or less' : ''}${s.h ? ': a hit' : ''}">${s.r}<sup>${s.v || ''}</sup></span>`).join('')}</div>`;
    const phaseName = r => r ? (r.phase === 'coward' ? 'A free shot at the retreat' : r.phase === 'aa' ? 'Anti-aircraft fire' : r.phase === 'sub' ? 'Submarines strike first' : r.phase === 'raid' ? 'Bombing raid' : `Round ${r.round}`) : '';
    const hits = l => (l || []).filter(s => s.h).length;
    const aDice = last ? last.a.concat(last.bomb || []) : [], dDice = last ? last.d : [];
    const B = el('div', 'battle', `
      <div class="bs" style="--c:${P()[A].hex}"><h4>${esc(P()[A].short)} · ${clash ? 'crossing' : 'attacking'}</h4><div class="u">${unitsHTML(sideU('A'), A, 30)}</div>${diceHTML(aDice, 'A')}<small>${last ? (aDice.length ? `${hits(aDice)} hit${hits(aDice) === 1 ? '' : 's'}${last.bomb && last.bomb.length ? ' (with shore bombardment)' : ''}${last.wire ? ' · 🚧 the wire stopped one' : ''}` : '') : ''}</small></div>
      <div class="mid">VS<small>${esc(phaseName(last))}</small></div>
      <div class="bs" style="--c:${P()[D].hex}"><h4>${esc(P()[D].short)} · ${clash ? 'crossing' : meet ? 'attacking' : 'defending'}</h4><div class="u">${unitsHTML(sideU('D'), D, 30)}</div>${diceHTML(dDice, 'D')}<small>${last && dDice.length ? `${hits(dDice)} hit${hits(dDice) === 1 ? '' : 's'}` : ''}</small></div>`);
    panel.appendChild(B);
    if (showing && showing.end) {
      const f = showing.end;
      panel.appendChild(el('div', 'odds', f.raid != null ? `The raid costs ${esc(P()[f.def].short)} <b>$${f.dmg}</b>.` : `${f.win === 'A' ? `<b>${esc(P()[A].short)} wins</b>${f.cap ? ` and takes ${esc(N[at].name)}` : ''}` : f.win === 'D' ? `<b>${esc(P()[D].short)} holds</b>` : '<b>Neither side can finish it.</b>'} · ${esc(P()[A].short)} lost ${esc(E.desc(f.aLost))}; ${esc(P()[D].short)} lost ${esc(E.desc(f.dLost))}.`));
    }
    if (!b) { if (!st.sr && canAct() && st.step === 'battle') panel.appendChild(row([el('span', 'grow'), btn('On to non-combat moves', 'go', () => { S.bv = null; commit(st.turn, { t: 'next' }); })])); return; }
    if (R.busy() || pausedNow()) return;
    // casualties to choose
    if (b.stage === 'need') {
      const need = b.need[0], side = need.side, pw = side === 'A' ? b.A : b.D, seat = st.ctrl[pw];
      if (!(mineSeat(seat) && S.viewer === seat) && !(S.mode === 'local' && !st.players[seat].bot)) { panel.appendChild(el('div', 'odds', `Waiting for <b>${esc(st.players[seat].name)}</b> to choose ${esc(P()[pw].short)} casualties.`)); return; }
      const list = E.eligible(st, b, side, need.f), want = Math.min(need.n, E.capacity(list));
      if (!S.casU) S.casU = E.autoPick(st, b, need);
      const max = {}; for (const u of list) max[u.k] = (max[u.k] || 0) + (u.k === 'bb' && !u.hit ? 2 : 1);
      const cur = S.casU, n = tot(cur);
      hint.innerHTML = `<span class="step" style="--c:${P()[pw].hex}">Casualties</span><b>${esc(P()[pw].name)}:</b> choose <b>${want}</b> casualt${want === 1 ? 'y' : 'ies'}${need.f === 'air' ? ' among your planes' : need.f === 'notAir' ? ' (submarines can\'t hit planes)' : need.f === 'notSub' ? ' (planes can\'t hit submarines without a destroyer)' : ''}. A battleship's first hit only damages it.`;
      panel.appendChild(steppers(st, pw, max, cur, () => renderDock()));
      if (!S.lesson) tellAdd(panel, E.fog(st, pw), pw, Tl.cas(cur));
      panel.appendChild(row([btn('Cheapest first', 'ghost small', () => { S.casU = E.autoPick(st, b, need); renderDock(); }), el('span', 'grow'), btn(`Remove ${n === want ? 'them' : n + ' of ' + want}`, 'war', () => { const pick = Object.assign({}, S.casU); S.casU = null; commit(pw, { t: 'cas', pick }); }, n !== want)]));
      return;
    }
    // simultaneous rounds: both sides moved in, so both decide at once, in secret, whether to press on or pull back
    const w = st.sr && st.sr.wait;
    if (w && w.kind === 'decide') {
      const me = S.viewer, mine = me != null && mineSeat(me) && w.who.includes(me) && S.curtain == null, side = mine && st.ctrl[b.A] === me ? 'A' : 'D';
      if (!mine || w.opening || w.seal[me] != null) { const waiting = w.who.filter(q => (w.opening ? w.open : w.seal)[q] == null); panel.appendChild(el('div', 'odds', waiting.length ? `Both commanders decide at once: press on or pull back. Waiting for ${waiting.map(q => '<b>' + esc(st.players[q].name) + '</b>').join(' and ')}.` : 'Both have decided…')); return; }
      const mineU = E.sideUnits(st, b, side).filter(u => u.k !== 'aa').map(u => u.k), theirU = E.sideUnits(st, b, side === 'A' ? 'D' : 'A').filter(u => u.k !== 'aa').map(u => u.k);
      const o2 = Bots.simBattle(mineU, theirU, { sea: N[at].sea }, (st.v * 977 + at) | 0, 120);
      { const bv2 = E.fog(st, st.ctrl[b.A] === me ? b.A : b.D), t2 = Tl.battle(bv2, bv2.fogFor, b); if (!S.lesson) for (const l of t2.lines) tellAdd(panel, bv2, bv2.fogFor, l); }
      panel.appendChild(el('div', 'odds', `Press on: <b>${Math.round(o2.win * 100)}%</b> to win from here · ${E.simCanRetreat(st, b, side) ? pullText(st, b, side) : 'Pull back: nowhere safe to go'}. ${b.clash ? 'If you pull back, your units stay where they started.' : side === 'D' && !b.meet ? 'If you pull back, they take this place.' : 'If you pull back, your units go back where they came from.'} The other side decides at the same time.`));
      const choose = go => { const d = draftFor(st, me, 'decide'); d.plan = { go }; saveDrafts(); commit(seatPw(st, me), { t: 'seal', h: E.simHash(d.plan, d.salt) }); };
      panel.appendChild(row([btn('↩ Pull back', 'ghost', () => choose('retreat'), !E.simCanRetreat(st, b, side)), el('span', 'grow'), btn('⚔ Press on', 'war', () => choose('fight'))]));
      return;
    }
    const dp = (st.sr && b.dec === 'D') || b.stage === 'ddecide' ? b.D : b.A, dSide = dp === b.A ? 'A' : 'D';
    if (!canAct()) { const p = st.players[st.ctrl[dp]]; panel.appendChild(el('div', 'odds', p.bot ? `${esc(p.name)} is fighting.` : `Waiting for <b>${esc(p.name)}</b>.`)); return; }
    const odds = Bots.simBattle(E.sideUnits(st, b, dSide).filter(u => u.k !== 'aa').map(u => u.k), E.sideUnits(st, b, dSide === 'A' ? 'D' : 'A').filter(u => dSide === 'A' || u.k !== 'aa').map(u => u.k), { sea: N[at].sea, aa: b.round === 0 && dSide === 'A' ? E.sideUnits(st, b, 'D').filter(u => u.k === 'aa').length : 0 }, (st.v * 977 + at) | 0, 120);
    const canPull = (b.stage === 'decide' || b.stage === 'ddecide') && E.isLegal(st, dp, { t: 'retreat' });
    if (!S.lesson) { const vb = E.fog(st, dp), tb = Tl.battle(vb, dp, b); tellAdd(panel, vb, dp, tb.go); if (canPull && tb.back) tellAdd(panel, vb, dp, tb.back); }
    panel.appendChild(el('div', 'odds', kind === 'raid' ? 'Anti-aircraft guns fire first; each bomber that gets through rolls a die of damage.' : `${b.stage === 'ddecide' ? 'They press on. ' : ''}${b.stage === 'decide' || b.stage === 'ddecide' ? 'Press on' : 'Chance to win from here'}: <b>${Math.round(odds.win * 100)}%</b> to win${canPull ? ' · ' + pullText(st, b, dSide) + (dSide === 'D' ? ' (they take this place)' : '') : ''} · expected losses $${Math.round(odds.aLoss)} against $${Math.round(odds.dLoss)}`));
    const items = [];
    if (canPull) items.push(btn('↩ Pull back', '', () => commit(dp, { t: 'retreat' })));
    else if (kind !== 'raid') { const rb = btn('↩ Pull back', 'ghost off', () => st.sr ? toast(b.stage !== 'decide' ? 'You can pull back after a round of dice.' : 'These units can\'t pull back: troops that landed from the sea, or nowhere safe to go.') : toastChk('Can\'t retreat now', Help.retreatChecklist(E.fog(st, b.A), b.A))); rb.setAttribute('aria-disabled', 'true'); rb.id = 'retreatBtn'; items.push(rb); }
    items.push(el('span', 'grow'));
    if (kind !== 'raid' && b.stage !== 'ddecide') items.push(btn('Fight it out', '', () => { S.autoBattle = battleKey(st); commit(dp, { t: 'fight' }); }));
    items.push(btn(b.stage === 'ddecide' ? '🛡 Hold' : b.stage === 'start' ? (kind === 'raid' ? 'Drop the bombs' : 'Roll the dice') : 'Next round', 'war', () => { S.autoBattle = false; commit(dp, { t: 'fight' }); }));
    panel.appendChild(row(items));
  }

  // ================= Signals, event cards and weather =================
  const ROMAN = ['', 'I', 'II', 'III'];
  const WXG = { snow: '❄️', rain: '🌧️', storm: '⛈️' };
  const wxGlyph = st => st.wx && st.wx.length ? WXG[st.wx[0].kind] || '🌧️' : st.season === 'winter' ? '🌨️' : '☀️';
  const LVL_TEXT = ['the region and roughly how many attacks', 'where the attacks start', 'every target but the main blow\'s', 'every target and its size', 'the kind of troops; decoys look suspect', 'everything: decoys exposed'];
  const SIZE_W = { S: 'small', M: 'medium', L: 'large' };
  // a cipher wheel: five arcs light up with the level; the dots under it are points toward the next level
  function dialSVG(lvl, col, size, pts) {
    let s = `<svg class="dial" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#1c1a12"/>`;
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; s += `<line x1="${(20 + 17 * Math.cos(a)).toFixed(1)}" y1="${(20 + 17 * Math.sin(a)).toFixed(1)}" x2="${(20 + 19 * Math.cos(a)).toFixed(1)}" y2="${(20 + 19 * Math.sin(a)).toFixed(1)}" stroke="#c9a24a" stroke-width="1.1"/>`; }
    for (let i = 0; i < 5; i++) { const a0 = (-90 + i * 72 + 7) * Math.PI / 180, a1 = (-90 + (i + 1) * 72 - 7) * Math.PI / 180; s += `<path d="M${(20 + 13 * Math.cos(a0)).toFixed(2)} ${(20 + 13 * Math.sin(a0)).toFixed(2)} A13 13 0 0 1 ${(20 + 13 * Math.cos(a1)).toFixed(2)} ${(20 + 13 * Math.sin(a1)).toFixed(2)}" stroke="${i < lvl ? col : 'rgba(236,227,204,.2)'}" stroke-width="4" fill="none" stroke-linecap="round"/>`; }
    s += `<circle cx="20" cy="20" r="8.2" fill="${col}" stroke="#f1ecdf" stroke-width="1.2"/><text x="20" y="24.3" text-anchor="middle" font-family="Oswald,Impact,sans-serif" font-weight="700" font-size="12" fill="#fff">${lvl}</text>`;
    for (let i = 0; i < (pts || 0) && i < 2; i++) s += `<circle cx="${18 + i * 4}" cy="34.2" r="1.3" fill="#e8c878"/>`;
    return s + '</svg>';
  }
  const hutIcon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path d="M5 31 Q5 12 20 12 Q35 12 35 31Z" fill="#7b8a6a" stroke="#2c3326" stroke-width="1.5"/><path d="M9 31 Q9 16 20 16 Q31 16 31 31" fill="none" stroke="#5c6a4e" stroke-width="1"/><rect x="16" y="22" width="8" height="9" fill="#2c3326"/><rect x="17.5" y="23.5" width="5" height="3" fill="#ffd36b"/><line x1="29" y1="13" x2="29" y2="3" stroke="#c9a24a" stroke-width="1.5"/><path d="M25 5 L33 5 M26 8 L32 8" stroke="#c9a24a" stroke-width="1.3"/><rect x="3" y="31" width="34" height="3" rx="1" fill="#4a3d2a"/></svg>');
  const cipherIcon = 'data:image/svg+xml,' + encodeURIComponent(dialSVG(0, '#c8402f', 40).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/>0</, '>⟳<'));

  // ---- the event cards ----
  const sideHex = (th, side) => (E.TH.byId[th].powers.find(p => p.team === side) || {}).hex || '#888';
  function cardHTML(st, id, how) {
    const c = E.board(st.th).cards[id], pk = E.board(st.th).pk, by = P()[pk[c.pw]], who = how === 'played' ? `${esc(by.name)} plays it.` : c.keep ? `Kept by ${esc(by.name)}: played at the start of one of its turns.` : '';
    return `<div class="evcard ${c.side}" style="--c:${sideHex(st.th, c.side)}"><div class="evTop"><span class="evDeck">Deck ${ROMAN[c.deck]}</span><span class="evSide">${new Set(humansHere(st).map(p => p.team)).size === 1 ? (c.side === humansHere(st)[0].team ? 'Helps you' : 'Helps the enemy') : c.side === 'axis' ? 'Favours the Axis' : 'Favours the Allies'}</span></div>
      <div class="evStamp">${esc((E.TH.byId[st.th].events.decks[c.deck - 1] || {}).name || '')}</div><h2>${esc(c.name)}</h2><p class="evText">${esc(c.text)}</p>${who ? `<p class="evKeep">${who}</p>` : ''}<div class="evNote"><b>History</b>${esc(c.note)}</div></div>`;
  }
  let evT = null;
  function showEventCard(id, how) {
    const st = S.game; if (!st || !st.ev) return; hideEventCard();
    const box = el('div', 'evpop', cardHTML(st, id, how) + `<div class="evEnds"><button class="btn go small" type="button">Carry on</button></div>`); box.id = 'evpop';
    { const pw = myPw(); if (pw != null && !S.lesson) { const wb = btn('Why?', 'small', () => { clearTimeout(evT); whyOpen(E.fog(st, pw), pw, ['card', id]); }); box.querySelector('.evEnds').prepend(wb); } }
    box.querySelector('.evEnds .go').onclick = hideEventCard; box.addEventListener('click', e => { if (e.target === box) hideEventCard(); });
    $('#stage').appendChild(box);
    if (how !== 'view') { const spd = window.IF_TEST_SPEED || 1; evT = setTimeout(hideEventCard, (how === 'played' ? 4200 : 5200) * spd); box.addEventListener('pointerdown', () => clearTimeout(evT)); }
  }
  function hideEventCard() { clearTimeout(evT); const b = $('#evpop'); if (b) b.remove(); }

  // ---- the situation: this round's card, cards held, weather, the codebreakers ----
  function situation() {
    const st = S.game; if (!st) return; const T = E.TH.byId[st.th], b = E.board(st.th), Pw = P();
    let h = `<div class="sheet sit"><h2>The situation</h2><p>Round ${st.round}${st.season ? `, ${esc(st.season)}` : ''}.</p>`;
    if (st.opts.weather) h += `<h3>Weather</h3><p>${st.wx.length ? st.wx.map(w => `${WXG[w.kind] || ''} <b>${esc(w.name)}</b> over ${esc(w.region)} (${w.nodes.map(x => esc(b.N[x].name)).join(', ')}): nothing moves out of it and no plane flies into, out of or through it this round.`).join('<br>') : 'No weather to speak of this round.'}</p>`;
    if (st.ev) {
      const [a, z] = [1, 2].map(k => { let r = 1; while (E.eraOf(st, r) <= k && r < 40) r++; return r - 1; });
      h += `<h3>Event cards: deck ${ROMAN[st.ev.era]} in play</h3><div class="decks">${[1, 2, 3].map(k => { const cs = T.events.cards.filter(c => c.deck === k); return `<div class="dk${k === st.ev.era ? ' on' : ''}"><b>Deck ${ROMAN[k]}</b><small>${esc(T.events.decks[k - 1].name)}</small><small>${k === 1 ? `rounds 1-${a}` : k === 2 ? `rounds ${a + 1}-${z}` : `round ${z + 1} on`} · ${cs.filter(c => c.side === 'axis').length} Axis / ${cs.filter(c => c.side === 'allies').length} Allied</small></div>`; }).join('')}</div>`;
      if (st.ev.card) h += `<p>This round: <button class="lnk" data-card="${esc(st.ev.card)}">${esc(b.cards[st.ev.card].name)}</button></p>`;
      if (st.ev.hand.length) h += `<p>Cards held: ${st.ev.hand.map(x => `<button class="lnk" data-card="${esc(x.id)}">${esc(b.cards[x.id].name)}</button> (${esc(Pw[b.pk[b.cards[x.id].pw]].short)})`).join(', ')}</p>`;
      const used = st.ev.used.filter(x => x !== st.ev.card); if (used.length) h += `<p class="mutp">Played so far: ${used.map(x => `<button class="lnk" data-card="${esc(x)}">${esc(b.cards[x].name)}</button>`).join(', ')}</p>`;
    }
    if (st.sig) {
      h += `<h3>Codebreakers</h3><div class="cbs">${Pw.map((p, i) => `<div class="cb">${dialSVG(st.sig.lvl[i], p.hex, 44, st.sig.pts[i])}<div><b>${esc(p.name)}</b><small>Level ${st.sig.lvl[i]}: reads ${LVL_TEXT[st.sig.lvl[i]]}. ${st.sig.pts[i]} of 3 points to the next level.${st.sig.hutPw[p.team] === i && st.sig.hut[p.team] != null ? ` Codebreakers' hut in ${esc(b.N[st.sig.hut[p.team]].name)}.` : ''}</small></div></div>`).join('')}</div>`;
    }
    h += `<div class="ends"><button class="btn ghost" id="sitRules">How it works</button><button class="btn go" data-close>Back to the map</button></div></div>`;
    const o = overlay(h);
    o.querySelectorAll('[data-card]').forEach(x => x.onclick = () => { closeOverlay(o); showEventCard(x.dataset.card, 'view'); });
    o.querySelector('#sitRules').onclick = () => { closeOverlay(o); rules('signals'); };
  }

  // ---- the telegram ----
  const telKey = st => st.gid + ':' + st.round + ':' + st.turn + ':' + (st.sig && st.sig.tel ? st.sig.tel.lvl : '');
  function telLines(st, tel) {
    const N = E.nodes(st), Pw = P(), nm = x => (N[x].vc || N[x].name).toUpperCase(), L = [];
    L.push(`FROM ${Pw[tel.by].name.toUpperCase()} HIGH COMMAND STOP`);
    if (tel.bucket === 'none') { L.push('NO ATTACK ORDERS ON THE AIR STOP'); return L; }
    L.push(`${{ '1-2': 'ONE OR TWO', '3-5': 'THREE TO FIVE', '6+': 'SIX OR MORE' }[tel.bucket]} ATTACKS ORDERED STOP`);
    if (tel.sectors.length) L.push(`IN ${tel.sectors.map(x => x.toUpperCase()).join(' AND ')} STOP`);
    if (tel.lvl < 1) { L.push('REST UNREADABLE STOP'); return L; }
    tel.attacks.forEach((a, i) => {
      let l = `ATTACK ${i + 1}:`;
      if (a.size) l += ` ${SIZE_W[a.size].toUpperCase()} FORCE`;
      if (a.u) l += ` (${E.desc(a.u).toUpperCase()})`; else if (a.cats) l += ` (${a.cats.map(c => E.CAT_NAME[c].toUpperCase()).join(' AND ')})`;
      l += ` FROM ${a.from.map(nm).join(' AND ')} TO ${a.to != null ? nm(a.to) : a.gar || '█████'}${a.big ? ' MAIN BLOW' : ''} STOP`;
      if (a.flag === 'suspect') l += ' SUSPECT STOP'; else if (a.flag === 'decoy') l += ' DECOY STOP';
      L.push(l);
    });
    return L;
  }
  // what the telegram marks on the map
  function intelOf(st, tel) {
    const out = [], seen = new Set();
    for (const a of tel.attacks) if (a.to != null && !seen.has(a.to)) { seen.add(a.to); out.push({ x: a.to, kind: a.flag === 'decoy' ? 'decoy' : a.flag === 'suspect' ? 'suspect' : 'target', text: [a.size ? SIZE_W[a.size] : '', a.u ? E.tot(a.u) + ' units' : a.cats ? a.cats.map(c => E.CAT_NAME[c]).join('+') : '', a.big ? 'main' : ''].filter(Boolean).join(' · ') }); }
    for (const a of tel.attacks) if (a.flag !== 'decoy') for (const f of a.from || []) if (!seen.has(f)) { seen.add(f); out.push({ x: f, kind: 'from' }); }
    return out;
  }
  let teleT = null;
  function openTelegram() {
    const st = S.game, tel = st && st.sig && st.sig.tel; if (!tel) return; closeTelegram();
    S.telSeen = telKey(st);
    const Pw = P(), text = telLines(st, tel).join('\n');
    const box = el('div', 'tele', `<div class="teleHead"><div><small>Intercept · round ${tel.round}</small><b>${esc(Pw[tel.to].name)} codebreakers</b><span>Decoded at level ${tel.lvl} of 5: ${esc(LVL_TEXT[tel.lvl])}${tel.lvl ? '' : ' only'}.</span></div>${dialSVG(tel.lvl, Pw[tel.to].hex, 56)}</div>
      <pre class="teleBody" aria-label="${esc(text)}"></pre><div class="teleKey"><span class="k t">⚔ target</span><span class="k f">◎ attack starts</span><span class="k s">? suspect</span><span class="teleStamp">MOST SECRET</span></div><div class="teleEnds"><button class="btn go small" type="button">To the reaction</button></div>`); box.id = 'tele';
    box.querySelector('.teleEnds button').onclick = closeTelegram;
    $('#stage').appendChild(box);
    // decode it letter by letter: scrambled cipher groups resolve from the left
    const pre = box.querySelector('.teleBody'), chars = [...text], G = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let k = 0, last = performance.now(); const rate = 95 / (window.IF_TEST_SPEED || 1);
    const tick = () => {
      if (!pre.isConnected) return; const now = performance.now(); k = Math.min(chars.length, k + (now - last) / 1000 * rate); last = now;
      const n = Math.floor(k); let out = chars.slice(0, n).join('');
      for (let i = n; i < Math.min(chars.length, n + 14); i++) out += chars[i] === '\n' || chars[i] === ' ' || chars[i] === '█' ? chars[i] : G[(Math.random() * G.length) | 0];
      pre.textContent = out; if (n < chars.length) teleT = requestAnimationFrame(tick); else box.classList.add('done');
    };
    pre.onclick = () => { k = chars.length; }; teleT = requestAnimationFrame(tick); Snd.pick && Snd.pick();
  }
  function closeTelegram() { cancelAnimationFrame(teleT); const b = $('#tele'); if (b) b.remove(); }

  // ---- the pass-and-play curtain: orders and intercepts are secret ----
  function curtainCheck() {
    const st = S.game; if (S.mode !== 'local' || !st || st.phase !== 'play' || !(st.sig || st.sr) || S.curtain != null) return S.curtain != null;
    if (humansHere(st).length < 2) return false;
    const a = st.sr ? (E.simActors(st).map(q => st.ctrl[q]).find(i => !st.players[i].bot)) : actorSeat(); if (a == null || st.players[a].bot) return false;
    if (S.handSeat === a) return false;
    if (S.handSeat == null) { S.handSeat = a; return false; }
    S.curtain = a; closeTelegram(); hideEventCard();
    const p = st.players[a], o = overlay(`<div class="sheet curtain"><div class="curtainMark">${st.sig ? dialSVG(st.sig.lvl[p.powers[0]], P()[p.powers[0]].hex, 64) : '<span style="font-size:48px">🎖️</span>'}</div><h2>Pass the device</h2><p>To <b>${esc(p.name)}</b> (${esc(roleName(st.th, p.powers))}).${st.step === 'react' ? ' An intercepted signal is waiting: it is for their eyes only.' : st.sr ? ' Plans are secret: everyone else, look away.' : st.step === 'orders' || st.step === 'buy' ? ' Orders are secret: everyone else, look away.' : ''}</p><div class="ends"><button class="btn go" id="cOk">I'm ${esc(p.name)}: show me</button></div></div>`, true);
    o.classList.add('curtainO');
    // the top bar (public: round, cities, money, codebreaking levels) stays usable: pause, menu, save and quit
    const top = document.querySelector('#game .top'); if (top && !$('#game').classList.contains('hidden')) o.style.top = Math.round(top.getBoundingClientRect().bottom) + 'px';
    o.querySelector('#cOk').onclick = () => { S.handSeat = a; S.viewer = a; S.curtain = null; closeOverlay(o); refresh(); };
    return true;
  }

  // ---- writing orders ----
  function orderSources(st, pw) { const out = []; for (let x = 0; x < E.nodes(st).length; x++) { const pool = E.orderPool(st, pw, x); if (tot(pool) && E.orderTargets(st, pw, x, pool).length) out.push(x); } return out; }
  function decoySources(st, pw) { const N = E.nodes(st), out = []; for (let x = 0; x < N.length; x++) if (E.decoyFromOK(st, pw, x) && N[x].adj.some(y => E.decoyTargets(st, pw, x).includes(y))) out.push(x); return out; }
  function ordersDock(st, pw, hint, panel) {
    const s = st.sig, N = E.nodes(st), o = S.ord || (S.ord = { mode: 'order', size: 'M', kind: 'inf' }), cost = E.decoyCost(st), next = E.decoyCost(st, s.decoys.length + 1);
    const nm = x => esc(N[x].vc || N[x].name);
    hint.innerHTML = `${stepTag(st, pw)}<b>Orders.</b> ${o.mode === 'decoy' ? `A decoy: tap where it "starts", then its target. ${s.decoys.length ? `This one costs $${next - cost}.` : 'The first is free; each more costs $' + E.DECOY_COST + '.'}` : o.from != null ? `From <b>${nm(o.from)}</b>: choose the units, then tap the target.` : 'Tap a stack, then the target of its attack. Write every attack you plan, then seal them.'} The enemy intercepts them, decoded to its level (${P().filter(p => E.isEnemy(st, p.id, pw)).map(p => `${esc(p.short)} ${s.lvl[p.id]}`).join(', ')}).`;
    const seg = el('div', 'seg2'); for (const [m, t] of [['order', '✎ Attack'], ['decoy', '🎭 Decoy']]) { const b = el('button', 'chip2', t); b.setAttribute('aria-pressed', o.mode === m); b.onclick = () => { S.ord = Object.assign({}, o, { mode: m, from: null, u: null }); refresh(); }; seg.appendChild(b); } panel.appendChild(seg);
    if (o.mode === 'decoy') {
      const r1 = el('div', 'seg2'); for (const [k, t] of [['S', 'Small'], ['M', 'Medium'], ['L', 'Large']]) { const b = el('button', 'chip2', t); b.setAttribute('aria-pressed', o.size === k); b.onclick = () => { o.size = k; renderDock(); }; r1.appendChild(b); } panel.appendChild(r1);
      const r2 = el('div', 'seg2'); for (const k of ['inf', 'arm', 'air', 'sea']) { const b = el('button', 'chip2', E.CAT_NAME[k][0].toUpperCase() + E.CAT_NAME[k].slice(1)); b.setAttribute('aria-pressed', o.kind === k); b.onclick = () => { o.kind = k; renderDock(); }; r2.appendChild(b); } panel.appendChild(r2);
    } else if (o.from != null) { const pool = E.orderPool(st, pw, o.from); if (!o.u) o.u = Object.assign({}, pool); panel.appendChild(steppers(st, pw, pool, o.u, () => { renderDock(); R.setState(st, viewPowers(), uiFor(st)); }));
      if (tot(o.u)) { const vf = E.fog(st, pw), ok = E.orderTargets(st, pw, o.from, o.u), l = Help.attackOptions(Object.assign({}, vf, { step: 'combat' }), pw, o.from, o.u).filter(q => ok.includes(q.to)).slice(0, 4).map(q => Object.assign(q, { loose: false })); if (l.length) { const bx = optRows(vf, pw, 'What each attack would do', l.map(q => attackRow(vf, pw, o.from, o.u, q, vf))); if (phone()) panel.insertBefore(bx, panel.lastChild); else panel.appendChild(bx); } } }
    if (s.orders.length || s.decoys.length) {
      const list = el('div', 'olist');
      s.orders.forEach((q, i) => { const b = el('span', 'och', `<b>${nm(q.from)} → ${nm(q.to)}</b><small>${esc(E.desc(q.u))}</small><button aria-label="Cancel this order">✕</button>`); b.querySelector('button').onclick = () => commit(pw, { t: 'unorder', i }); list.appendChild(b); });
      s.decoys.forEach((q, i) => { const b = el('span', 'och decoy', `<b>${nm(q.from)} → ${nm(q.to)}</b><small>decoy · ${SIZE_W[q.size]} ${E.CAT_NAME[q.kind]}</small><button aria-label="Cancel this decoy">✕</button>`); b.querySelector('button').onclick = () => commit(pw, { t: 'undecoy', i }); list.appendChild(b); });
      panel.appendChild(list);
    }
    const items = [];
    if (o.from != null) items.push(btn('Back', 'ghost small', () => { o.from = null; o.u = null; refresh(); }));
    items.push(el('span', 'grow'));
    items.push(btn(s.orders.length ? `Seal ${s.orders.length} order${s.orders.length > 1 ? 's' : ''}${cost ? ` ($${cost})` : ''}` : 'Seal: no attacks', 'go', () => { if (!s.orders.length && !s.decoys.length) return confirmSheet('No attacks this turn?', 'With no orders, any attack you make costs a level of code security. Seal anyway?', 'Seal', () => commit(pw, { t: 'seal' })); commit(pw, { t: 'seal' }); }));
    panel.appendChild(row(items));
  }

  // ---- reacting to an intercept ----
  const REACT_NAME = { reinforce: ['⇢', 'Reinforce', 'units from up to 2 places step into a neighbouring territory of yours'], scramble: ['✈', 'Scramble', 'fighters fly into your land within 2'], dig: ['⛏', 'Dig in', 'one territory +1 defence in the first round'], pull: ['↩', 'Pull back', 'everything in one territory steps back'] };
  function telSummary(st, tel) {
    if (tel.bucket === 'none') return 'no attack orders on the air';
    const known = tel.attacks.filter(a => a.to != null && a.flag !== 'decoy').map(a => esc(E.nodes(st)[a.to].vc || E.nodes(st)[a.to].name));
    return `${{ '1-2': '1 or 2', '3-5': '3 to 5', '6+': '6 or more' }[tel.bucket]} attacks${tel.sectors.length ? ' in ' + esc(tel.sectors.join(' and ')) : ''}${known.length ? `; targets: <b>${known.join(', ')}</b>` : ''}`;
  }
  function reactDock(st, pw, hint, panel) {
    const s = st.sig, N = E.nodes(st), left = E.reactLeft(st), rx = S.rx;
    if (S.telSeen !== telKey(st)) openTelegram();
    const nm = x => esc(N[x].name);
    hint.innerHTML = `${stepTag(st, pw)}<b>Intercepted:</b> ${telSummary(st, s.tel)}. ${rx ? (rx.from == null ? `${REACT_NAME[rx.kind][1]}: tap a gold-marked place.` : rx.kind === 'reinforce' ? `From <b>${nm(rx.from)}</b>: choose the units, then tap where they go.` : `From <b>${nm(rx.from)}</b>: tap where they go.`) : 'React before they attack, or let them come.'}`;
    const grid = el('div', 'rgrid');
    for (const k of E.REACT) {
      const [ic, name, sub] = REACT_NAME[k], n = left[k], can = n > 0 && E.reactSources(st, pw, k).length > 0;
      const b = el('button', 'rbtn', `<i>${ic}</i><b>${name}${k === 'reinforce' ? ` <em>${n} left</em>` : n ? '' : ' <em>done</em>'}</b><small>${sub}</small>`); b.setAttribute('aria-pressed', !!(rx && rx.kind === k)); b.disabled = !can;
      b.onclick = () => { S.rx = rx && rx.kind === k ? null : { kind: k, from: null }; refresh(); }; grid.appendChild(b);
    }
    panel.appendChild(grid);
    if (rx && rx.kind === 'reinforce' && rx.from != null) { const can = {}; for (const u of E.reactUnits(st, pw, 'reinforce', rx.from)) can[u.k] = (can[u.k] || 0) + 1; if (!rx.u) rx.u = Object.assign({}, can); panel.appendChild(steppers(st, pw, can, rx.u, () => renderDock())); }
    { const vf = E.fog(st, pw); if (rx && rx.kind === 'reinforce' && rx.from != null && tot(rx.u)) { const l = Tl.spots(vf, pw, rx.from, rx.u, E.reactDests(st, pw, 'reinforce', rx.from), vf, 3); if (l.length) panel.appendChild(optRows(vf, pw, 'Where they would help', l.map(q => spotRow(vf, q)))); }
      else if (rx && rx.kind === 'dig') { const l = Tl.weak(vf, [pw], 3, E.reactSources(st, pw, 'dig')); if (l.length) panel.appendChild(optRows(vf, pw, 'Most likely to fall', l.map(q => spotRow(vf, { x: q.x, flat: true, short: `May fall: ${Math.round(q.p * 100)}% if all ${q.att} nearby come`, lines: [{ t: `Dig in and your troops there guard 1 better in the first round.`, why: ['danger', q.x], good: 1 }] })))); } }
    panel.appendChild(row([btn('📨 Telegram', 'ghost small', openTelegram), rx ? btn('Back', 'ghost small', () => { S.rx = null; refresh(); }) : el('span', ''), el('span', 'grow'), btn('Done: let them come', 'go', () => { S.rx = null; closeTelegram(); commit(pw, { t: 'next' }); })]));
  }

  // ================= Simultaneous rounds (the default since Dec 8, 2026) =================
  /* Every side plans at once. While a side plans, its plan (the draft) lives only on its own screen: in the local save
   * for a game on this device, in this browser's storage for an online room. The game (and the room) only ever gets a
   * hash of it (the seal) and, after the first plan, the orders the enemy's codebreakers cracked. When everyone is done
   * each screen opens its own plan by itself, and the engine checks it against its seal. */
  // ---- mines and wire on this screen ----
  // the zones of this seat's own minefields stay on this device (never in the game or the room): { at, salt }
  const mineKey = (st, seat) => 'mines:' + st.gid + ':' + seat;
  function addMineSecret(st, seat, at, salt) { const k = mineKey(st, seat); (S.drafts[k] || (S.drafts[k] = [])).push({ at, salt }); saveDrafts(); }
  // what this seat knows of its own minefields (and any found): [{ at, own }]
  function knownMines(st) {
    const out = [], seen = new Set(), me = S.viewer; if (me == null || !mineSeat(me)) return out;
    const hs = (st.mf || {})[me] || [], sec = S.drafts[mineKey(st, me)] || [];
    for (const m of sec) if (hs.includes(E.mineHash(m.at, m.salt)) && !seen.has(m.at)) { seen.add(m.at); out.push({ at: m.at, own: true }); }
    for (const e of st.mexp || []) if (!seen.has(e.at)) { seen.add(e.at); out.push({ at: e.at, own: false }); }
    return out;
  }
  // a mine check: open this device's minefields in the zones asked about (bots' are worked out by the bot)
  function mineReveal(st, seat) {
    const hs = (st.mf || {})[seat] || [], z = new Set(st.mc.zones), out = [], used = new Set();
    for (const m of (S.drafts[mineKey(st, seat)] || []).concat(Bots.ownMines(st, seat))) { const i = hs.indexOf(E.mineHash(m.at, m.salt)); if (i >= 0 && !used.has(i) && z.has(m.at)) { used.add(i); out.push({ i, at: m.at, salt: m.salt }); } }
    return out;
  }
  function mineSchedule(st) {
    if (pausedNow()) return;
    const mc = st.mc; let driver = isHost(); if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 8000) { const h = st.players.find(q => !q.bot && q.cid); driver = h && h.cid === ME; }
    for (const s of mc.who) { if (mc.done[s]) continue; const p = st.players[s]; if ((!p.bot && mineSeat(s)) || (p.bot && driver)) { const pw = seatPw(st, s), a = p.bot ? Bots.botAction(st, pw) : { t: 'mines', reveal: mineReveal(st, s) }; S.botT = setTimeout(() => { if (S.game === st && !pausedNow() && !S.acting) commit(pw, a, true); else scheduleBot(); }, 120); return; } }
  }
  const SIM_PHASE = {
    buy: ['Buy & place', 'Round {r}: buy and place', 'Everyone at once. Your buys stay secret until all are done.'],
    plan: ['Plan', 'Plan your moves', 'In secret. Your orders go out in code.'],
    revise: ['Revise plan', 'Revise your plan', 'The intercept stations rolled. Change your plan, then Done.'],
    reinf: ['Reinforce', 'Reinforce: move troops up to the front', 'They won\'t fight this round. Everyone moves at once, in secret.'],
    decide: ['Press on?', 'Press on or pull back?', 'Both sides decide at once.'],
    clashend: ['Border clash', 'After the clash', 'The winner chooses; the loser falls back.']
  };
  const simMust = st => E.simActors(st).map(pw => st.ctrl[pw]);
  const seatPw = (st, seat) => { const l = st.players[seat].powers, a = l.find(p => E.alive(st, p)); return a != null ? a : l[0]; };
  const draftStoreKey = () => 'if:drafts:' + (S.mode === 'online' && S.room ? S.room.code : 'local');
  function newSalt() { try { return Array.from(crypto.getRandomValues(new Uint32Array(3))).map(x => x.toString(36)).join(''); } catch (e) { return Math.random().toString(36).slice(2) + Date.now().toString(36); } }
  function saveDrafts() { if (S.mode === 'online') store.set(draftStoreKey(), S.drafts); else saveLocal(); }
  function loadDrafts() { if (S.mode === 'online') S.drafts = store.get(draftStoreKey(), {}) || {}; else S.drafts = S.drafts || {}; }
  const decideKey = st => 'decide:' + (st.battle ? st.battle.at + ':' + st.battle.round : '');
  // this seat's draft for the phase in progress (a fresh one at the start of each phase; the revise starts from the plan)
  function draftFor(st, seat, kind) {
    const k = st.gid + ':' + st.round + ':' + seat; let D = S.drafts[k];
    if (!D) { for (const q of Object.keys(S.drafts)) if (!q.startsWith(st.gid + ':' + st.round + ':') && !q.startsWith('mines:' + st.gid + ':')) delete S.drafts[q]; D = S.drafts[k] = {}; }
    const ce = st.sr && st.sr.cend, key = kind === 'decide' ? decideKey(st) : kind === 'clashend' ? 'clashend:' + (ce ? ce.at + ':' + ce.to : '') : kind;
    if (!D[key]) {
      if (kind === 'buy') D.buy = { plan: { buy: {}, place: [] }, salt: newSalt() };
      else if (kind === 'plan') D.plan = { plan: { moves: [] }, salt: newSalt() };
      else if (kind === 'revise') D.revise = { plan: Object.assign({ moves: D.plan ? E.simFilterMoves(st, seat, D.plan.plan.moves) : [] }, D.plan && D.plan.plan.build ? { build: D.plan.plan.build.slice() } : {}, D.plan && D.plan.plan.clear ? { clear: D.plan.plan.clear.slice() } : {}, D.plan && D.plan.plan.lab ? { lab: Object.assign({}, D.plan.plan.lab) } : {}, D.plan && D.plan.plan.decoys ? { decoys: JSON.parse(JSON.stringify(D.plan.plan.decoys)) } : {}), salt: newSalt() };
      else if (kind === 'reinf') D.reinf = { plan: { moves: [] }, salt: newSalt() };
      else if (kind === 'clashend') D[key] = { plan: {}, salt: newSalt() };
      else D[key] = { plan: { go: 'fight' }, salt: newSalt() };
    }
    return D[key];
  }
  const myWait = st => { const w = st && st.sr && st.sr.wait; return w && S.viewer != null && mineSeat(S.viewer) && w.who.includes(S.viewer) ? w : null; };
  // what this screen shows while you plan: the board with your own draft played on it
  let simViewC = { key: null, v: null };
  function simView(st) {
    const w = myWait(st); if (!w || w.kind === 'decide' || w.opening || S.curtain != null) return st;
    const d = draftFor(st, S.viewer, w.kind), key = st.gid + ':' + st.v + ':' + S.viewer + ':' + w.kind + ':' + E.canon(d.plan);
    if (simViewC.key !== key) {
      const r = w.kind === 'buy' ? E.simBuyProject(st, S.viewer, d.plan) : w.kind === 'reinf' ? E.simProject(st, S.viewer, d.plan, E.simReinfBase(st, S.viewer)) : E.simProject(st, S.viewer, d.plan);
      const v = r.proj; v.fx = st.fx; v.fxq = st.fxq; v.log = st.log; simViewC = { key, v, r };
    }
    const v = simViewC.v, mine = st.players[S.viewer].powers;
    v.turn = S.simPw != null && mine.includes(S.simPw) ? S.simPw : seatPw(st, S.viewer);
    return v;
  }
  function simSeal(seat) {
    const st = S.game, w = st.sr.wait, d = draftFor(st, seat, w.kind), pw = seatPw(st, seat);
    const p1 = w.kind === 'revise' ? firstPlan(st, seat) : null;
    const e = E.simPlanError(st, seat, w.kind, d.plan) || (p1 ? E.simReviseError(st, seat, p1, d.plan) : null); if (e) { toast(e); Snd.bad(); return; }
    saveDrafts(); clearSel();
    const a = { t: 'seal', h: E.simHash(d.plan, d.salt) };   // the cracked orders follow, after the stations' dice
    commit(pw, a);
  }
  // the first plan this screen sealed this round (the revise may not change its Definite orders)
  const firstPlan = (st, seat) => { const D = S.drafts[st.gid + ':' + st.round + ':' + seat]; return D && D.plan && st.sr && st.sr.s1 && E.simHash(D.plan.plan, D.plan.salt) === st.sr.s1[seat] ? D.plan.plan : null; };
  // everyone is done: open this seat's plan (it happens by itself)
  function simOpen(seat) {
    const st = S.game, w = st.sr.wait, D = S.drafts[st.gid + ':' + st.round + ':' + seat] || {}, ce = st.sr.cend, key = w.kind === 'decide' ? decideKey(st) : w.kind === 'clashend' ? 'clashend:' + (ce ? ce.at + ':' + ce.to : '') : w.kind, d = D[key];
    const mineA = d && Object.assign({ t: 'open', plan: d.plan, salt: d.salt }, w.kind === 'revise' && D.plan ? { plan1: D.plan.plan, salt1: D.plan.salt } : {});
    if (!d || E.check(st, seatPw(st, seat), mineA)) {   // sealed by the game's own planner (the autopilot in tests, or a seat a bot played for you): it opens its own
      const pw = seatPw(st, seat), b = Bots.botAction(st, pw); if (b && b.t === 'open' && !E.check(st, pw, b)) return commit(pw, b, true);
      if (!S.lostDraft) { S.lostDraft = true; toast('Your plan was written on another device or browser: open the war there to carry on.'); } return;
    }
    const a = { t: 'open', plan: d.plan, salt: d.salt };
    if (w.kind === 'revise') { if (!D.plan) return; a.plan1 = D.plan.plan; a.salt1 = D.plan.salt; }
    commit(seatPw(st, seat), a, true);
  }
  function simSchedule(st) {
    if (pausedNow()) return;
    const w = st.sr.wait, pws = E.simActors(st);
    // the stations' dice are rolled: send the orders of mine they point at (worked out on this screen, from my plan)
    if (w && w.leaking) for (const pw of pws) { const seat = st.ctrl[pw]; if (!st.players[seat].bot && mineSeat(seat)) { S.botT = setTimeout(() => { if (S.game !== st || pausedNow() || S.acting) return scheduleBot(); const D = S.drafts[st.gid + ':' + st.round + ':' + seat] || {}, d = D.plan; const ok = d && E.simHash(d.plan, d.salt) === st.sr.s1[seat]; const a = ok ? { t: 'leak', leak: E.simLeak(st, seat, d.plan) } : Bots.botAction(st, pw); if (a && a.t === 'leak') commit(pw, a, true); }, 120); return; } }
    if (w && w.opening) for (const pw of pws) { const seat = st.ctrl[pw]; if (!st.players[seat].bot && mineSeat(seat)) { S.botT = setTimeout(() => { if (S.game === st && !pausedNow() && !S.acting) simOpen(seat); else scheduleBot(); }, 120); return; } }
    let driver = isHost(); if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 8000) { const h = st.players.find(q => !q.bot && q.cid); driver = h && h.cid === ME; }
    if (!driver) return;
    const bp = pws.find(pw => st.players[st.ctrl[pw]].bot);
    if (bp != null) { S.botT = setTimeout(() => { if (S.game !== st || pausedNow()) return; if ((!w || w.kind === 'decide') && R.busy()) return scheduleBot(); const a = Bots.botAction(st, bp); if (a) commit(bp, a, true); }, S.mode === 'local' ? (S.fastBots ? 40 : 140) : 420); return; }
    const pw = pws[0], b = st.battle;
    if (pw != null && !w && b && S.autoBattle && S.autoBattle === battleKey(st) && mineSeat(st.ctrl[pw]) && (b.stage === 'decide' || b.stage === 'start')) S.botT = setTimeout(() => { if (S.game === st && !R.busy() && !pausedNow()) commit(pw, { t: 'fight' }, true); else scheduleBot(); }, 250);
  }
  // the powers this seat can plan for, and the one in hand
  const simPws = st => S.viewer == null ? [] : st.players[S.viewer].powers.filter(p => E.alive(st, p) || E.tot(st.held[p] || {}));
  function simPwPick(st, panel) {
    const list = simPws(st); if (S.simPw == null || !list.includes(S.simPw)) S.simPw = list[0];
    if (list.length < 2) return;
    const seg = el('div', 'seg2'); for (const p of list) { const b = el('button', 'chip2', `<i class="pdot" style="--c:${P()[p].hex}"></i>${esc(P()[p].short)}`); b.setAttribute('aria-pressed', p === S.simPw); b.onclick = () => { S.simPw = p; S.sel = null; S.selU = null; S.placeK = null; refresh(); }; seg.appendChild(b); }
    panel.appendChild(seg);
  }
  const names = (st, seats) => seats.map(s => `<b>${esc(st.players[s].name)}</b>`).join(', ');
  const stepTag2 = (st, kind, pw) => `<span class="step" style="--c:${pw != null && pw >= 0 ? P()[pw].hex : '#c9a24a'}">${SIM_PHASE[kind] ? SIM_PHASE[kind][0] : 'Battles'}</span>`;
  function simDock(st, hint, panel) {
    const w = st.sr.wait;
    if (st.battle && (!w || w.kind === 'decide')) return battlePanel(st, hint, panel);
    if (S.bv && R && R.busy()) return battlePanel(st, hint, panel);
    if (!w) { hint.innerHTML = `${stepTag2(st, 'x')}<b>The orders are opened.</b> Every move happens at once, then the battles are fought one by one.`; return; }
    const waiting = w.who.filter(s => (w.opening ? w.open[s] == null : w.seal[s] == null));
    if (w.kind === 'clashend') return clashEndDock(st, hint, panel, waiting);
    if (S.curtain != null) { hint.innerHTML = `${stepTag2(st, w.kind)}Hand the device to <b>${esc(st.players[S.curtain].name)}</b>.`; return; }
    const me = S.viewer, mine = me != null && mineSeat(me) && w.who.includes(me), pw = mine ? (S.simPw != null && st.players[me].powers.includes(S.simPw) ? S.simPw : seatPw(st, me)) : null;
    if (!mine) { hint.innerHTML = `${stepTag2(st, w.kind)}<b>${SIM_PHASE[w.kind][1].replace('{r}', st.round)}</b>: everyone at once. ${waiting.length ? `Still planning: ${names(st, waiting)}.` : 'Opening the plans…'}`; return; }
    if (w.opening) { hint.innerHTML = `${stepTag2(st, w.kind, pw)}<b>Everyone is done.</b> The plans are opened${w.kind === 'buy' ? ' and the new units placed' : ''}…`; return; }
    if (w.seal[me] != null) {
      hint.innerHTML = `${stepTag2(st, w.kind, pw)}<b>✓ Done.</b> ${waiting.length ? `Waiting for ${names(st, waiting)}.` : ''} Your ${w.kind === 'buy' ? 'buy' : 'plan'} is sealed: nobody sees it until everyone is done.`;
      panel.appendChild(row([btn('↶ Change my ' + (w.kind === 'buy' ? 'buy' : 'plan'), 'ghost', () => commit(seatPw(st, me), { t: 'unseal' })), el('span', 'grow')]));
      if (w.kind !== 'buy') simIntelBox(st, panel);
      return;
    }
    if (w.kind === 'buy') return simBuyDock(st, me, hint, panel);
    return simPlanDock(st, me, hint, panel);
  }
  // ---- the end of a border clash: the winner carries on or stays; the loser picks a third place to fall back to ----
  function clashEndDock(st, hint, panel, waiting) {
    const w = st.sr.wait, c = st.sr.cend, N = E.nodes(st), me = S.viewer, mine = me != null && mineSeat(me) && w.who.includes(me) && S.curtain == null && !w.opening && w.seal[me] == null;
    const winPw = c.win === 'A' ? c.A : c.D, isWinner = mine && st.ctrl[winPw] === me, won = c.won.map(id => st.u.find(u => u.id === id)).filter(Boolean);
    hint.innerHTML = `${stepTag2(st, 'clashend', winPw)}<b>${esc(P()[winPw].short)}</b> wins the border clash between <b>${esc(N[c.at].name)}</b> and <b>${esc(N[c.to].name)}</b>. ${mine ? (isWinner ? 'Carry on, or stay where you started?' : 'Fall back to which place?') : `Waiting for ${names(st, waiting)}.`}`;
    if (!mine) return;
    const choose = plan => { const d = draftFor(st, me, 'clashend'); d.plan = plan; saveDrafts(); commit(seatPw(st, me), { t: 'seal', h: E.simHash(d.plan, d.salt) }); };
    { const cp = seatPw(st, me); tellAdd(panel, E.fog(st, cp), cp, { t: isWinner ? 'Carry on and you may fight again there.' : 'Your group is safe there for now.', why: ['clash'] }); }
    if (isWinner) { const g = won.length ? (st.sr.go || {})[won[0].id] : null; panel.appendChild(row([btn(`⏸ Stay in ${esc(N[won.length ? won[0].at : c.at].name)}`, 'ghost', () => choose({ go: 'stay' })), el('span', 'grow'), btn(`➜ Carry on${g ? ' to ' + esc(N[g.to].name) : ''}`, 'war', () => choose({ go: 'on' }))])); }
    else panel.appendChild(row(c.opts.map(x => btn(`↩ ${esc(N[x].name)}`, '', () => choose({ to: x })))));
  }
  // ---- 1. buy and place ----
  function simBuyDock(st, seat, hint, panel) {
    const d = draftFor(st, seat, 'buy'), v = simView(st);
    simPwPick(st, panel); const pw = S.simPw, Pw = P()[pw], cart = (d.plan.buy[pw] = d.plan.buy[pw] || {}), left = v.money[pw], cap = capacity(st, pw);
    const set = fn => { const old = JSON.stringify(d.plan); fn(); cleanPlace(st, seat, d.plan); const rr = E.simBuyProject(st, seat, d.plan), e = rr.pick ? null : rr.err; if (e) { d.plan = JSON.parse(old); toast(e); Snd.bad(); } saveDrafts(); refresh(); };
    const held = Object.assign({}, v.held[pw] || {}); for (const k of Object.keys(held)) if (!(held[k] > 0)) delete held[k];
    const okK = KINDS.concat(['fac', 'stn']).filter(k => held[k] > 0 && E.placeSpots(v, pw, k).length);
    if (!S.placeK || !okK.includes(S.placeK)) S.placeK = okK[0] || null;
    hint.innerHTML = `${stepTag2(st, 'buy', pw)}<b>${esc(Pw.name)}:</b> $${left} left. Tap <b>+</b> to buy, then a gold place to put it (${Pw.noFactory ? 'Chinese land, 2 a territory' : `room for ${cap.land}`}). <span class="more">New units defend now and move next round; any you don't place go nearest the front.</span>`;
    for (const tm of ['axis', 'allies']) { const pp = E.pickFor(st, tm); if (pp == null || !st.players[seat].powers.includes(pp)) continue; const cur = (d.plan.pick || {})[tm] || []; panel.appendChild(pickRow(st, tm, cur, c => set(() => { d.plan.pick = Object.assign({}, d.plan.pick, { [tm]: c }); }))); }
    const hand = st.ev ? st.ev.hand.filter(h => !E.check(st, pw, { t: 'play', id: h.id, pw })) : [];
    if (hand.length) { const r = el('div', 'olist'); for (const h of hand) { const c = E.board(st.th).cards[h.id], b = el('span', 'och card', `<b>🃏 ${esc(c.name)}</b><small>${esc(c.text.replace(/^Keep this card\. [^:]*: /, ''))}</small><button class="play">Play</button>`); b.querySelector('b').onclick = () => showEventCard(h.id, 'view'); b.querySelector('.play').onclick = () => commit(pw, { t: 'play', id: h.id, pw }); r.appendChild(b); } panel.appendChild(r); }
    const XN = { fac: ['Factory', 'build in land held all turn'], hut: ["Codebreakers' hut", '+1 codebreaking point a round (cracks read deeper)'], cipher: ['New cipher', "enemy's level -2 (they read your orders less)"], stn: ['Intercept station', `a codebreaking die each round (up to ${E.CODEBREAK.stn})`] };
    const kinds = KINDS.filter(k => (!Pw.buys || Pw.buys.includes(k)) && !(E.isSea(k) && !cap.sea && !Pw.navy)).concat(st.opts.factories && !Pw.noFactory ? ['fac'] : []).concat(Pw.noFactory ? [] : ['stn']).concat(st.sig ? ['hut', 'cipher'] : []);   // simultaneous rounds: stations roll the dice; with Signals on, huts and ciphers set the level they read at
    const shop = el('div', 'shop'), vf = planFog(v, pw), stf = E.fog(st, pw);
    for (const k of kinds) {
      const sp = !K[k], c = sp ? E.XCOST[k] : K[k].cost, have = cart[k] || 0;
      const b = el('div', 'buy' + (have ? ' has' : '') + (sp ? ' sp' : ''), `<img alt="" src="${k === 'hut' ? hutIcon : k === 'cipher' ? cipherIcon : icon(k, pw, 88)}"><b>${sp ? XN[k][0] : esc(K[k].name)}</b><small>${sp ? `$${c} · ${XN[k][1]}` : `$${c} · A${K[k].att} D${K[k].def} M${K[k].mv}`}</small><span class="q"><button aria-label="One fewer">−</button><span>${have}</span><button aria-label="One more">+</button></span>`);
      const [minus, plus] = b.querySelectorAll('button'), plusOff = c > left || !!E.specialError(st, pw, k, have + 1);
      minus.disabled = !have; plus.classList.toggle('off', plusOff); plus.setAttribute('aria-disabled', plusOff ? 'true' : 'false');
      minus.onclick = () => set(() => { cart[k] = have - 1; if (!cart[k]) delete cart[k]; });
      plus.onclick = () => { if (plusOff) return toastChk(`Can't buy ${sp ? XN[k][0].toLowerCase() : K[k].one}`, { items: [{ ok: c <= left, text: (c <= left ? '✓ ' : '✗ ') + `$${left} of $${c}` }].concat(E.specialError(st, pw, k, have + 1) ? [{ ok: false, text: '✗ ' + E.specialError(st, pw, k, have + 1) }] : []) }); set(() => { cart[k] = have + 1; }); };
      if (!S.lesson) shopTell(b, vf, pw, k, stf);
      b.title = k === 'fac' ? 'A new factory' : sp ? XN[k][1] : `${K[k].name}: ${K[k].note || ''}`;
      shop.appendChild(b);
    }
    panel.appendChild(shop);
    if (Object.keys(held).length) {
      const wv = el('div', 'held'); wv.appendChild(el('span', 'heldL', 'To place:'));
      for (const k of KINDS.concat(['fac', 'stn'])) { if (!(held[k] > 0)) continue; const b = el('button', '', `<img alt="" src="${icon(k, pw, 44)}">${held[k]}`); b.title = k === 'fac' ? 'Factory' : k === 'stn' ? 'Intercept station' : K[k].name; b.setAttribute('aria-pressed', k === S.placeK); b.disabled = !okK.includes(k); b.onclick = () => { S.placeK = k; refresh(); }; wv.appendChild(b); }
      panel.appendChild(wv);
      if (K[S.placeK] && !S.lesson) { const l = Tl.spots(vf, pw, null, { [S.placeK]: 1 }, E.placeSpots(v, pw, S.placeK), stf, 2); if (l.length) panel.appendChild(optRows(vf, pw, `Where to put it`, l.map(o => spotRow(vf, o)))); }
    }
    const n = E.tot(cart);
    { const ur = row([btn('↶ Undo place', 'ghost small', () => set(() => { d.plan.place.pop(); }), !d.plan.place.length), !n && phone() ? null : el('span', 'odds', n ? `Buying ${E.desc(cart)}${cart.hut ? ', a hut' : ''}${cart.cipher ? ', a cipher' : ''}${cart.stn ? (cart.stn > 1 ? `, ${cart.stn} stations` : ', a station') : ''}: $${E.worthCart(cart)}` : 'Nothing bought yet.'), el('span', 'grow'), btn(n ? '✓ Done' : '✓ Done: buy nothing', 'go', () => simSeal(seat))]); panel.appendChild(ur); }
  }
  // placements that no longer fit (after taking a unit back) drop out
  function cleanPlace(st, seat, plan) {
    const keep = [];
    for (const p of plan.place || []) { const r = E.simBuyProject(st, seat, Object.assign({}, plan, { place: keep.concat([p]) })); if (!r.err || r.pick) keep.push(p); }
    plan.place = keep;
  }
  // ---- 2 and 3. plan and revise ----
  // ---- the codebreakers: the stations' dice and the orders they cracked, each read at its level ----
  const FACE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'], SIZE_WD = { S: 'small', M: 'medium', L: 'large' };
  const cbKind = n => n === 2 ? 'a pair' : n === 3 ? 'a triple' : n > 3 ? n + ' of a kind' : '';
  // a cracked order in words, at its level (level 5 reads like "4 infantry Kiev → Smolensk")
  function crackWords(st, o) {
    const N = E.nodes(st), nm = x => esc(N[x].name), to = o.to != null ? nm(o.to) : '█████';
    const fromW = o.region ? `from ${o.region.map(esc).join(' and ')}` : `from ${(o.froms || [o.from]).map(nm).join(', ')}`;
    if (o.u) return `${o.parts ? o.parts.map(p => `${esc(E.desc(p.u))} from ${nm(p.from)}`).join(', ') : esc(E.desc(o.u))} → ${to}${o.sea ? ' (by sea)' : ''}`;
    const what = o.size ? `a ${SIZE_WD[o.size]} force${o.cats ? ' (' + o.cats.map(c => E.CAT_NAME[c]).join(' and ') + (o.sea ? ', by sea' : '') + ')' : ''}` : 'an attack';
    return o.to == null && !o.gar ? `${what} ${fromW} (target unreadable)` : `${what} ${fromW} → ${to}${o.gar ? ' (the main blow)' : ''}`;
  }
  // the telegram's five lines for one order (the Signals ladder); the lines above its level stay blacked out
  function crackLadder(st, o) {
    const N = E.nodes(st), U = x => (N[x].vc || N[x].name).toUpperCase();
    return [['FROM', o.region ? o.region.join(' + ').toUpperCase() : (o.froms || [o.from]).map(U).join(', ')], ['TARGET', o.to != null ? U(o.to) + (o.big ? ' · MAIN BLOW' : '') : o.gar ? '█████ · MAIN BLOW' : null],
      ['SIZE', o.size ? SIZE_WD[o.size].toUpperCase() + ' FORCE' : null], ['TROOPS', o.cats ? o.cats.map(c => E.CAT_NAME[c].toUpperCase()).join(' + ') + (o.raid ? ' · BOMBING RAID' : '') + (o.sea ? ' · BY SEA' : '') : null],
      ['UNITS', o.u ? (o.parts ? o.parts.map(p => E.desc(p.u).toUpperCase() + ' FROM ' + U(p.from)).join('; ') : E.desc(o.u).toUpperCase()) + (o.mine ? ' · DROPS MINES' : '') : null]].map((r, i) => ({ k: r[0], v: i < o.lvl ? r[1] : null }));
  }
  // what a side's dice did: "order 3 cracked at level 4 (a pair); the 6 missed"
  function diceResult(st, tm) {
    const d = ((st.sr.dice || {})[tm]) || [], c = E.diceCracks(d), six = d.filter(v => v > E.CODEBREAK.slots).length;
    const hit = c.map(x => st.sr.intel.some(o => E.team(st, o.pw) !== tm && o.v === x.v) ? `order ${x.v} cracked at level ${E.crackLevel(st, tm, x.n)}${x.n > 1 ? ` (${cbKind(x.n)})` : ''}` : `no order ${x.v}`);
    return { d, c, six, text: (hit.length ? hit.join(', ') : 'nothing') + (six ? `; ${six === 1 ? 'the 6' : six + ' sixes'} missed` : '') };
  }
  // what was cracked and what wasn't, so "no intercept" never reads as "no attack"
  function hiddenNote(st, tm) {
    const r = diceResult(st, tm), C = E.CODEBREAK, n = st.sr.intel.filter(o => E.team(st, o.pw) !== tm).length;
    if (!r.d.length) return 'You have no 📡 intercept stations, so <b>every enemy order is still hidden</b>. Buy one in the next buy to crack some.';
    const rolled = new Set(r.d.filter(v => v <= C.slots)), miss = []; for (let v = 1; v <= C.slots; v++) if (!rolled.has(v)) miss.push(v);
    return `🔓 Cracked: <b>${n} enemy order${n === 1 ? '' : 's'}</b>. 🔒 Not cracked: ${miss.length ? `any order numbered ${miss.join(', ')} (no die landed there)` : 'nothing more this round'}. <b>No blue arrow doesn't mean no attack.</b>`;
  }
  function diceLine(st, tm, who) {
    const r = diceResult(st, tm);
    if (!r.d.length) return `<div class="ic dice"><b>📡 ${who}: no stations</b> (nothing cracked)</div>`;
    return `<div class="ic dice"><b>📡 ${who}: ${r.d.length} station${r.d.length === 1 ? '' : 's'}</b> <span class="faces">${r.d.map(v => FACE[v]).join(' ')}</span> → ${r.text}</div>`;
  }
  function simIntelBox(st, panel) {
    const sr = st.sr, vt = st.players[S.viewer].team; if (st.step !== 'srevise') return;
    const foeT = vt === 'axis' ? 'allies' : 'axis', Pw = P();
    const mineI = sr.intel.filter(o => E.team(st, o.pw) === vt), theirs = sr.intel.filter(o => E.team(st, o.pw) !== vt).sort((a, b) => a.v - b.v);
    const box = el('div', 'intel');
    box.innerHTML = (theirs.length ? theirs.map(o => `<div class="ic lv${o.lvl}"><b>🔓 ${o.lvl >= 5 ? 'Intercepted:' : `Intercepted (level ${o.lvl}):`}</b> ${crackWords(st, o)}<small>${esc(Pw[o.pw].short)} · order ${o.v} · level ${o.lvl} of 5${o.n > 1 ? ` (${cbKind(o.n)})` : ''}${o.raid ? ' · bombing raid' : ''}${o.mine ? ` · 💣 drops mines in ${esc(E.nodes(st)[o.from].name)}` : ''}</small><div class="ck"></div></div>`).join('') : '<div class="ic"><b>🔓 Intercepted:</b> nothing this round.</div>') + diceLine(st, vt, 'You') + diceLine(st, foeT, 'The enemy') +
      `<div class="ic hid">${hiddenNote(st, vt)}</div>` + (mineI.length ? `<div class="ic seen"><b>👁 The enemy cracked:</b> ${mineI.map(o => `${crackWords(st, o)} <small>(level ${o.lvl})</small>`).join('; ')}</div>` : '');
    if (!S.lesson) { const cp = myPw() != null ? myPw() : seatPw(st, S.viewer), vf = E.fog(st, cp); box.querySelectorAll('.ck').forEach((q, i) => tellAdd(q, vf, cp, Tl.cracked(vf, cp, theirs[i]))); }
    if ((sr.dice[vt] || []).length + (sr.dice[foeT] || []).length) { const rb = btn('▶ Replay the codebreakers', 'ghost small', () => cbPlay(S.game)); rb.classList.add('cbReplay'); box.appendChild(rb); }
    panel.appendChild(box);
    cbAuto(st);
  }

  // ---- the codebreakers' reveal (Andy, Dec 8, 19:20: "make sure the codebreaking phase has good animations, this
  // will be a highlight"): the stations pulse and send radio waves; the dice tumble and land (a 6 fizzles, matching
  // dice snap together); each cracked order decodes line by line, split-flap style, to its level, then its arrow
  // draws itself across the map; then, briefly, what the enemy cracked of yours. About 4-8 seconds; a tap skips to the
  // end; Replay in the dock. Only this screen's own side, never behind a pass-the-device curtain, and none with reduced
  // motion. Purely a show: the game had already moved on, so bots and tests never wait for it.
  const cbReduced = () => !!((window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || window.IF_NO_ANIM);
  var cbRun = null;   // var: refresh() may ask before this line has run
  function cbAuto(st) {
    const key = st.gid + ':' + st.round + ':' + S.viewer;
    if (S.cbSeen === key || S.curtain != null || S.viewer == null || !mineSeat(S.viewer)) return;
    S.cbSeen = key;
    if (cbReduced() || !((st.sr.dice.axis || []).length + (st.sr.dice.allies || []).length)) return;
    setTimeout(() => cbPlay(st), 30);
  }
  function cbMap() { const st = S.game; if (st && R) R.setState(st.sr ? simView(st) : st, viewPowers(), uiFor(st)); }
  function cbStop() {
    if (cbRun) { cbRun.timers.forEach(clearTimeout); cancelAnimationFrame(cbRun.raf); document.removeEventListener('pointerdown', cbRun.skip, true); if (cbRun.away) document.removeEventListener('pointerdown', cbRun.away, true); cbRun = null; }
    const b = $('#cbShow'); if (b) b.remove(); const had = S.cb || S.cbGrow; S.cb = null; S.cbGrow = null; if (had) cbMap();
  }
  function cbPlay(st) {
    cbStop();
    if (!st || !st.sr || st.step !== 'srevise' || S.viewer == null || S.curtain != null || !st.players[S.viewer]) return;
    const sr = st.sr, vt = st.players[S.viewer].team, foeT = vt === 'axis' ? 'allies' : 'axis', N = E.nodes(st), Pw = P();
    const sp = window.IF_TEST_SPEED || 1, ms = v => Math.round(v * sp), G = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const mine = sr.intel.map((o, i) => Object.assign({ i }, o)).filter(o => E.team(st, o.pw) !== vt).sort((a, b) => a.v - b.v);
    const seen = sr.intel.map((o, i) => Object.assign({ i }, o)).filter(o => E.team(st, o.pw) === vt).sort((a, b) => a.v - b.v);
    const myR = diceResult(st, vt), foeR = diceResult(st, foeT);
    // the stations on the map: each aims its waves at the nearest place the other side holds
    const stl = []; (st.stn || []).forEach((v, x) => { if (!v || st.own[x] < 0) return; const own = E.team(st, st.own[x]); let aim = null, bd = 1e9; N.forEach((n, y) => { if (n.sea || st.own[y] < 0 || E.team(st, st.own[y]) === own) return; const d = Math.hypot(n.x - N[x].x, n.y - N[x].y); if (d < bd) { bd = d; aim = y; } }); stl.push({ x, mine: own === vt, aim }); });
    const run = cbRun = { timers: [], raf: 0, dec: [], done: false, skip: null };
    const at = (t, f) => run.timers.push(setTimeout(() => { if (cbRun === run) f(); }, ms(t)));
    // the box: a telegram form over the map
    const box = el('div', 'tele cb', `<div class="teleHead"><div><small>Intercept stations · round ${st.round}</small><b>Codebreakers</b><span>${myR.d.length ? `Your ${myR.d.length} station${myR.d.length === 1 ? '' : 's'} roll: one die each. 1-5 cracks that enemy order; a pair or triple reads it deeper; a 6 misses.` : 'You have no intercept stations: nothing to crack.'}</span></div></div>
      <div class="cbDice"></div><div class="cbOut"></div><div class="cbStrips"></div><div class="cbHid"></div><div class="cbSeen"></div>
      <div class="teleEnds"><span class="cbSkip">Tap to skip</span><button class="btn ghost small cbAgain" type="button">▶ Replay</button><button class="btn go small cbClose" type="button">See the map</button></div>`);
    box.id = 'cbShow'; $('#stage').appendChild(box);
    box.querySelector('.cbAgain').onclick = e => { e.stopPropagation(); cbPlay(S.game); };
    box.querySelector('.cbClose').onclick = e => { e.stopPropagation(); if (run.goAway) { run.away({ target: document.body }); } else cbStop(); };
    const diceEl = box.querySelector('.cbDice'), out = box.querySelector('.cbOut'), strips = box.querySelector('.cbStrips'), seenEl = box.querySelector('.cbSeen');
    // the map: waves now, arrows hidden until their crack has decoded
    S.cb = { t0: performance.now(), dur: 3 * sp + 0.6 * sp * (mine.length + 2), st: stl }; S.cbGrow = {}; for (const o of sr.intel) S.cbGrow[o.v + ':' + o.pw + ':' + o.from] = performance.now() + 1e9; cbMap();
    Snd.rotor && Snd.rotor();
    // the dice: one per station, tumbling in and landing in turn
    const dice = myR.d.map((v, i) => { const d = el('span', 'cbDie', `<i>${FACE[1 + ((i * 3 + 2) % 6)]}</i>`); d.style.setProperty('--i', i); diceEl.appendChild(d); return d; });
    const LAND = 900, STEP = 170, landed = LAND + STEP * Math.max(0, dice.length - 1);
    at(150, () => { dice.forEach(d => d.classList.add('roll')); Snd.dice && Snd.dice(); });
    // while tumbling, the faces flicker
    myR.d.forEach((v, i) => { for (let k = 1; k < 5; k++) at(150 + k * 120 + i * STEP * 0.5, () => { if (!dice[i].classList.contains('land')) dice[i].firstChild.textContent = FACE[1 + ((k + i * 2) % 6)]; }); at(LAND + STEP * i, () => { dice[i].classList.add('land'); dice[i].firstChild.textContent = FACE[v]; if (v > E.CODEBREAK.slots || !myR.c.some(c => c.v === v && mine.some(o => o.v === v))) { dice[i].classList.add('six'); dice[i].insertAdjacentHTML('beforeend', '<em>NO SIGNAL</em>'); Snd.static && Snd.static(); } }); });
    // matching dice snap together, with a flash and a badge
    at(landed + 200, () => {
      for (const c of myR.c) if (c.n > 1) { myR.d.forEach((v, i) => { if (v === c.v) dice[i].classList.add('match'); }); const badge = el('b', 'cbBadge', c.n === 2 ? `PAIR of ${c.v}s: deeper` : c.n === 3 ? `TRIPLE ${c.v}s: two deeper` : `${c.n} × ${c.v}: deeper`); diceEl.appendChild(badge); }
      if (myR.c.some(c => c.n > 1)) Snd.chime && Snd.chime();
      out.textContent = myR.d.length ? '→ ' + myR.text : '';
    });
    // each crack: a scrambled strip that decodes line by line to its level; a deeper crack unscrambles one more line;
    // then its arrow draws itself on the map
    const c0 = landed + 600, per = Math.max(350, Math.min(1600, 4200 / Math.max(1, mine.length)));   // (many cracks since Dec 12: the reveal still lasts about 4-6 s)
    const strip = (o, cls, fast) => {
      const L = crackLadder(st, o), s = el('div', 'cbStrip ' + cls, `<div class="cbTop"><b>ORDER ${o.v}</b> · ${esc(Pw[o.pw].short.toUpperCase())}<span class="cbLv">LEVEL <i>${Math.max(1, o.lvl - (o.n || 1) + 1)}</i> / 5</span></div><div class="cbSum">${crackWords(st, o)}</div>` + L.map(r => `<div class="cbRow"><span>${r.k}</span><code>${'█'.repeat(r.v ? Math.min(14, r.v.length) : 10)}</code></div>`).join(''));
      return { s, L, rows: [...s.querySelectorAll('.cbRow code')], lv: s.querySelector('.cbLv i') };
    };
    const decode = (code, text, dur) => run.dec.push({ code, text, t0: performance.now(), dur: ms(dur) });
    const scramble = code => { code.classList.add('scr'); };
    mine.forEach((o, j) => {
      const t = c0 + j * per;
      at(t, () => {
        strips.querySelectorAll('.cbStrip').forEach(x => x.classList.add('mini'));   // the ones before fold to one line
        const S1 = strip(o, 'theirs'); strips.appendChild(S1.s); box.scrollTop = box.scrollHeight;
        const base = Math.max(1, o.lvl - (o.n || 1) + 1), D = per * 0.5 / base;
        S1.rows.forEach((c, i) => { if (i < base) { scramble(c); at(t + 80 + i * D, () => { decode(c, S1.L[i].v, D * 1.4); Snd.tick && Snd.tick(); }); } });
        if (o.lvl > base) at(t + per * 0.55, () => { S1.s.classList.add('deeper'); const bd = el('b', 'cbBadge', o.n === 2 ? 'PAIR: deeper' : 'TRIPLE: deeper'); S1.s.querySelector('.cbTop').appendChild(bd); Snd.chime && Snd.chime();
          for (let i = base; i < o.lvl; i++) { const c = S1.rows[i]; scramble(c); at(t + per * 0.6 + (i - base) * 160, () => { decode(c, S1.L[i].v, per * 0.25); S1.lv.textContent = i + 1; }); } });
        at(t + per * 0.8, () => { S1.s.classList.add('cracked'); S1.lv.textContent = o.lvl; if (o.to != null) { S.cbGrow[o.v + ':' + o.pw + ':' + o.from] = performance.now(); cbMap(); } });
      });
    });
    // then, briefly, what the enemy cracked of yours, from their side
    const e0 = c0 + mine.length * per + (mine.length ? 200 : 0), per2 = Math.max(200, Math.min(800, 1800 / Math.max(1, seen.length)));
    if (foeR.d.length) at(e0, () => {
      seenEl.innerHTML = `<div class="cbSeenHead">⚠ The enemy's ${foeR.d.length} station${foeR.d.length === 1 ? '' : 's'}: <span class="faces">${foeR.d.map(v => FACE[v]).join(' ')}</span> → ${seen.length ? `cracked ${seen.length} of your orders` : 'nothing of yours'}</div>`;
      strips.querySelectorAll('.cbStrip').forEach(x => x.classList.add('mini')); box.scrollTop = box.scrollHeight;
      seen.forEach((o, j) => at(e0 + 150 + j * per2, () => { seenEl.querySelectorAll('.cbStrip').forEach(x => x.classList.add('mini')); const S2 = strip(o, 'seen'); seenEl.appendChild(S2.s); box.scrollTop = box.scrollHeight; S2.lv.textContent = o.lvl; S2.rows.forEach((c, i) => { if (i < o.lvl) { scramble(c); decode(c, S2.L[i].v, per2 * 0.8); } }); at(e0 + 150 + j * per2 + per2 * 0.8, () => { if (o.to != null) { S.cbGrow[o.v + ':' + o.pw + ':' + o.from] = performance.now(); cbMap(); } }); }));
    });
    const end = (foeR.d.length ? e0 + 150 + seen.length * per2 : e0) + 300;
    // the split-flap decoder: one loop for every line that is decoding (text only, no layout work)
    const loop = () => {
      const now = performance.now();
      for (const c of box.querySelectorAll('code.scr')) if (!run.dec.some(d => d.code === c)) c.textContent = [...c.textContent].map(ch => ch === ' ' ? ' ' : G[(Math.random() * G.length) | 0]).join('');
      run.dec = run.dec.filter(d => { const k = Math.min(1, (now - d.t0) / d.dur), n = Math.floor(d.text.length * k); d.code.textContent = d.text.slice(0, n) + [...d.text.slice(n)].map(ch => ch === ' ' || ch === '·' ? ch : G[(Math.random() * G.length) | 0]).join(''); if (k >= 1) { d.code.textContent = d.text; d.code.classList.remove('scr'); d.code.classList.add('ok'); return false; } return true; });
      if (cbRun === run && !run.done) run.raf = requestAnimationFrame(loop);
    };
    run.raf = requestAnimationFrame(loop);
    // the end (or a tap: straight to it): every die landed, every line at its level, every arrow drawn
    const finish = () => {
      if (cbRun !== run || run.done) return; run.done = true; run.timers.forEach(clearTimeout); run.timers = []; cancelAnimationFrame(run.raf); document.removeEventListener('pointerdown', run.skip, true);
      dice.forEach((d, i) => { d.classList.add('roll', 'land'); d.firstChild.textContent = FACE[myR.d[i]]; if ((myR.d[i] > E.CODEBREAK.slots || !mine.some(o => o.v === myR.d[i])) && !d.classList.contains('six')) { d.classList.add('six'); d.insertAdjacentHTML('beforeend', '<em>NO SIGNAL</em>'); } if (myR.c.some(c => c.n > 1 && c.v === myR.d[i])) d.classList.add('match'); });
      if (!diceEl.querySelector('.cbBadge')) for (const c of myR.c) if (c.n > 1) diceEl.appendChild(el('b', 'cbBadge', c.n === 2 ? `PAIR of ${c.v}s: deeper` : c.n === 3 ? `TRIPLE ${c.v}s: two deeper` : `${c.n} × ${c.v}: deeper`));
      out.textContent = myR.d.length ? '→ ' + myR.text : '';
      strips.innerHTML = ''; seenEl.innerHTML = ''; box.querySelector('.cbHid').innerHTML = hiddenNote(st, vt);
      for (const o of mine) { const S1 = strip(o, 'theirs cracked mini' + (o.n > 1 ? ' deeper' : '')); S1.lv.textContent = o.lvl; S1.rows.forEach((c, i) => { if (S1.L[i].v) { c.textContent = S1.L[i].v; c.classList.add('ok'); } }); if (o.n > 1) S1.s.querySelector('.cbTop').appendChild(el('b', 'cbBadge', o.n === 2 ? 'PAIR: deeper' : 'TRIPLE: deeper')); strips.appendChild(S1.s); }
      if (!mine.length && myR.d.length) strips.innerHTML = '<div class="cbNone">No enemy order cracked this round.</div>';
      if (foeR.d.length) { seenEl.innerHTML = `<div class="cbSeenHead">⚠ The enemy's ${foeR.d.length} station${foeR.d.length === 1 ? '' : 's'}: <span class="faces">${foeR.d.map(v => FACE[v]).join(' ')}</span> → ${seen.length ? `cracked ${seen.length} of your orders` : 'nothing of yours'}</div>`; for (const o of seen) { const S2 = strip(o, 'seen cracked mini'); S2.lv.textContent = o.lvl; S2.rows.forEach((c, i) => { if (S2.L[i].v) { c.textContent = S2.L[i].v; c.classList.add('ok'); } }); seenEl.appendChild(S2.s); } }
      // on a phone the box covers the map: it goes away by itself, and then the arrows draw themselves
      const stg = $('#stage').getBoundingClientRect(), bb = box.getBoundingClientRect(), tall = bb.width * bb.height > stg.width * stg.height * 0.45;
      const past = performance.now() - 5000; for (const k in S.cbGrow || {}) S.cbGrow[k] = tall ? performance.now() + 1e9 : past; if (S.cb) S.cb.dur = Math.min(S.cb.dur, (performance.now() - S.cb.t0) / 1000 + 1.2); cbMap();
      box.classList.add('done'); box.scrollTop = 0; window.__cbDone = (window.__cbDone || 0) + 1;   // (tests read it)
      // done: a tap outside the box puts it away (the arrows stay on the map; Replay is in the dock)
      run.away = e => { if (!box.isConnected) return document.removeEventListener('pointerdown', run.away, true); if (e.target && e.target.closest && e.target.closest('#lessonCard')) return; if (!box.contains(e.target)) { document.removeEventListener('pointerdown', run.away, true); box.classList.add('away'); if (run.goAway) run.goAway(); setTimeout(() => { if (cbRun === run) { const b = $('#cbShow'); if (b) b.remove(); } }, 260); } };
      setTimeout(() => document.addEventListener('pointerdown', run.away, true), 350);
      if (tall && !S.lesson) { run.goAway = () => { const now = performance.now(); let k = 0; for (const o of mine.concat(seen)) if (o.to != null) S.cbGrow[o.v + ':' + o.pw + ':' + o.from] = now + 350 * k++; cbMap(); }; setTimeout(() => { if (cbRun === run && box.isConnected && !box.classList.contains('away')) run.away({ target: document.body }); }, ms(2600)); }
    };
    run.skip = e => { if (box.contains(e.target) && e.target.closest('button')) return; S.swallowTap = performance.now() + 700; finish(); };   // (the tap that skips does nothing else)
    document.addEventListener('pointerdown', run.skip, true);   // (the tap that started it has already gone down)
    at(end, finish);
  }
  // ================= staged planning (Andy, Dec 12, 2026) =================
  // "When I go to move, I want to move in stages, since each troop does a different thing. Ground troops (cycle through
  // each group of them in my army), then artillery (either move or attack), then planes (raid, support or bomb), then
  // boats (subs first since they have the special attack), then all of the other ones. As I cycle through the unit type,
  // somewhere on the screen I should see their attack and defense values as well as other special rules."
  // Only how a person enters moves: each group is selected and moved with the same calls as a tap on the map, so the
  // moves (and the plan, the seal, bots and online play) are exactly as before. The stages come from the unit table's
  // classes (E.K[k].cls); "Free planning" (store if:freePlan) turns them off.
  const KCLS = k => E.K[k].cls;
  const STAGES = [
    { id: 'ground', icon: '🪖', name: 'Ground', title: 'Ground troops', passes: [E.KINDS.filter(k => KCLS(k) === 'land' && k !== 'art' && k !== 'aa')] },
    { id: 'art', icon: '💥', name: 'Artillery', title: 'Artillery', passes: [['art']] },
    { id: 'air', icon: '✈', name: 'Planes', title: 'Planes', passes: [E.KINDS.filter(k => KCLS(k) === 'air')] },
    // subs first (they fire first), then every other warship
    { id: 'sea', icon: '⚓', name: 'Boats', title: 'Boats', passes: [['sub'], E.KINDS.filter(k => KCLS(k) === 'sea' && k !== 'sub' && k !== 'tpt')] },
    { id: 'other', icon: '📦', name: 'Other', title: 'Everything else', passes: [] }
  ];
  STAGES[4].passes = [E.KINDS.filter(k => !STAGES.slice(0, 4).some(sg => sg.passes.some(p => p.includes(k))))];
  const STAGE_OF = k => STAGES.findIndex(sg => sg.passes.some(p => p.includes(k)));
  const staged = () => store.get('if:freePlan', false) !== true;
  // the actions a group has, from the places it can really reach (dests): only what the rules allow
  const ACT_TYPES = { attack: ['attack', 'take', 'loose'], move: ['move', 'load', 'unload'], raid: ['raid'], bombard: ['bombard'] };
  // artillery bombard (Andy, Dec 12, 14:22): the places next door the guns here can fire into (the engine's own check)
  function bombTargets(v, pw, x, n) {
    const st = S.game, w = st && st.sr && st.sr.wait; if (!w || (w.kind !== 'plan' && w.kind !== 'revise') || !n) return [];
    return E.nodes(v)[x].adj.filter(y => typeof E.moveInfo(v, pw, { t: 'move', from: x, to: y, u: { art: n }, bombard: true }) !== 'string');
  }
  const selDests = (v, all) => S.stg && S.stg.act === 'bombard' && S.sel != null ? bombTargets(v, v.turn, S.sel, (S.selU && S.selU.u.art) || 0).map(to => ({ to, type: 'bombard' })) : all.filter(q => actOK(q, S.stg && S.stg.act));
  function actionsFor(stage, u, ds) {
    const has = t => ds.some(d => ACT_TYPES[t].includes(d.type) || (t === 'raid' && d.raid));
    const kinds = Object.keys(u).filter(k => u[k]), out = [];
    const sub = kinds.includes('sub'), art = kinds.includes('art'), air = kinds.some(k => KCLS(k) === 'air');
    if (has('attack')) out.push({ id: 'attack', label: air ? '⚔ Support a battle' : art ? '⚔ Attack & support' : sub ? '⚔ Attack (first strike)' : '⚔ Attack', line: air ? 'Fly into a battle and fight in it; the planes fly home after it.' : art ? 'Attack with them: each artillery lifts one attacking infantry to 2.' : sub ? 'Attack a fleet: subs fire first, before the enemy can shoot back (unless it has a destroyer).' : 'Move into enemy land or a fleet and fight for it (empty land is taken at once).' });
    if (has('raid')) out.push({ id: 'raid', label: '✸ Bomb a factory', line: 'Strategic bombing: each bomber that gets past the AA guns costs the owner a die of money.' });
    if (art && S.sel != null && S.game && S.game.sr) { const v = simView(S.game); if (bombTargets(v, v.turn, S.sel, u.art).length) out.push({ id: 'bombard', label: '💥 Bombard (stay put)', line: 'Fire into a next-door enemy space without moving in: one shot each at 2. It is an order to that target. Their artillery fires back.', only: { art: u.art } }); }
    if (has('move')) out.push({ id: 'move', label: air ? '➜ Fly (no fight)' : '➜ Move', line: air ? 'Fly to friendly land or a carrier without fighting.' : 'Move to your own side\'s land or sea, without fighting (boarding and landing too).' });
    return out;
  }
  const actOK = (d, act) => !act || (act === 'raid' ? !!d.raid || d.type === 'raid' : ACT_TYPES[act].includes(d.type));
  // the places nearest the front come first: steps to the nearest enemy-held land or enemy units
  function frontDist(st, pw) {
    const N = E.nodes(st), D = N.map(() => 1e9), q = [];
    for (let x = 0; x < N.length; x++) { const foe = (!N[x].sea && st.own[x] >= 0 && E.isEnemy(st, st.own[x], pw)) || E.unitsAt(st, x).some(u => E.isEnemy(st, u.pw, pw)); if (foe) { D[x] = 0; q.push(x); } }
    for (let i = 0; i < q.length; i++) for (const y of N[q[i]].adj) if (D[y] > D[q[i]] + 1) { D[y] = D[q[i]] + 1; q.push(y); }
    return D;
  }
  // the groups of a stage: one place's stack of the pass's kinds at a time (units not yet given an order)
  const reinfReach = (v, pw, x, u) => { const N = E.nodes(v); for (let y = 0; y < N.length; y++) if (y !== x && typeof E.moveInfo(v, pw, { t: 'move', from: x, to: y, u }) !== 'string') return true; return false; };
  function stageGroups(v, pw, si, skipIds) {
    const N = E.nodes(v), D = frontDist(v, pw), out = [], keep = v.turn; v.turn = pw;
    for (const pass of STAGES[si].passes) {
      const g = [];
      for (let x = 0; x < N.length; x++) { const u = {}; for (const q of movable(v, x)) if (pass.includes(q.k) && !(skipIds && skipIds.has(q.id))) u[q.k] = (u[q.k] || 0) + 1; if (tot(u) && !(v.reinf && !reinfReach(v, pw, x, u))) g.push({ x, u, pw, d: D[x] }); }   // (Reinforce: only groups with somewhere to go, e.g. not troops on an island)
      g.sort((a, b) => (v.reinf ? b.d - a.d : a.d - b.d) || N[a.x].name.localeCompare(N[b.x].name)); out.push(...g);   // (Reinforce: from the back first)
    }
    v.turn = keep; return out;
  }
  // the view and powers the stages work on: a simultaneous round's plan (its projected board), or your turn
  function stageCtx() {
    const st = S.game; if (!st) return null;
    if (st.sr) { const w = myWait(st); if (!w || w.opening || w.seal[S.viewer] != null || (w.kind !== 'plan' && w.kind !== 'revise' && w.kind !== 'reinf')) return null; const d = draftFor(st, S.viewer, w.kind), ids = new Set(); for (const m of d.plan.moves) for (const id of m.ids) ids.add(id); return { st, v: simView(st), pws: simPws(st), ids, revise: w.kind === 'revise', reinf: w.kind === 'reinf' }; }
    if ((st.step === 'combat' || st.step === 'noncombat') && canAct()) return { st, v: st, pws: [st.turn], ids: null };
    return null;
  }
  function stageAll(c) { return STAGES.map((sg, si) => { let g = []; for (const pw of c.pws) g = g.concat(stageGroups(c.v, pw, si, c.ids)); return g; }); }
  // pick a group: select its stack with only the stage's kinds, centre the camera, and show where it can go
  function stageGo(si, gi) {
    const c = stageCtx(); if (!c) return; const all = stageAll(c);
    if (!(all[si] || []).length) { const f = stageFirst(all, si); if (f < 0) { const f2 = stageFirst(all, 0); if (f2 < 0) { S.stg = null; S.sel = null; S.selU = null; refresh(); return; } si = f2; } else si = f; gi = 0; }
    const g = all[si] || [];
    S.stg = { si, gi: g.length ? ((gi % g.length) + g.length) % g.length : 0, act: null };
    const grp = g[S.stg.gi]; S.dropMine = false;
    if (grp) { if (c.st.sr) S.simPw = grp.pw; S.sel = grp.x; S.selU = { u: Object.assign({}, grp.u), c: {} }; stageFocus(grp.x); }
    else { S.sel = null; S.selU = null; }
    refresh();
  }
  // centre the camera on a group, once the map has finished replaying what just happened (a replay moves the camera)
  function stageFocus(x) {
    S.stgFocus = x; clearTimeout(S.stgFocusT);
    const go = () => { if (S.stgFocus !== x || S.sel !== x || !R) return; if (R.busy && R.busy()) { S.stgFocusT = setTimeout(go, 250); return; } if (R.focusNode) R.focusNode(x, 2.4); if (R.cam) R.cam.user = 2.5; S.stgFocus = null; };
    go();
  }
  // the first stage with groups, from si on (empty stages are skipped)
  function stageFirst(all, si, dir) { for (let k = 0; k < STAGES.length; k++) { const i = si + (dir || 1) * k; if (i < 0 || i >= STAGES.length) break; if (all[i].length) return i; } return -1; }
  // a stack tapped on the map in staged mode: jump to that group (the stage of its first unit kind)
  function stageFromTap(c, x) {
    const all = stageAll(c), cur = S.stg ? S.stg.si : -1;
    const order = cur >= 0 ? [cur].concat(STAGES.map((_, i) => i).filter(i => i !== cur)) : STAGES.map((_, i) => i);
    for (const si of order) { const gi = all[si].findIndex(g => g.x === x && (!c.st.sr || g.pw === S.simPw || true)); if (gi >= 0) { const grp = all[si][gi]; S.stg = { si, gi, act: null }; if (c.st.sr) S.simPw = grp.pw; S.sel = x; S.selU = { u: Object.assign({}, grp.u), c: {} }; return true; } }
    return false;
  }
  // the stage bar, the group's actions and its unit info, above the usual move controls
  function stageBar(panel, v, pw, ds) {
    const c = stageCtx(); if (!c) return;
    const all = stageAll(c), free = !staged();
    const bar = el('div', 'stgBar');
    if (!free) {
      if (!S.stg || !all[S.stg.si] || (!all[S.stg.si].length && S.sel == null)) { const f = stageFirst(all, 0); S.stg = f >= 0 ? { si: f, gi: 0, act: null } : null; }
      const chips = el('div', 'stgChips');
      STAGES.forEach((sg, si) => { if (!all[si].length && !(S.stg && S.stg.si === si)) return; const on = S.stg && S.stg.si === si, b = el('button', 'stgChip' + (on ? ' on' : ''), `${sg.icon}<span class="nm"> ${sg.name}</span>${on && all[si].length ? ` <small>${Math.min(S.stg.gi + 1, all[si].length)}/${all[si].length}</small>` : all[si].length ? ` <small>${all[si].length}</small>` : ''}`); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', sg.title); b.onclick = () => stageGo(si, 0); chips.appendChild(b); });
      if (!all.some(g => g.length)) chips.appendChild(el('span', 'stgNone', c.reinf ? 'No more units can move up: those that moved or fought this round stay put.' : c.revise ? 'Every unit has an order. Tap ✕ on an order below to free its units.' : 'Every unit that can move has an order.'));
      bar.appendChild(chips);
      if (S.stg && all[S.stg.si].length) {
        const g = all[S.stg.si], si = S.stg.si, nextSi = stageFirst(all, si + 1), prevSi = stageFirst(all, si - 1, -1);
        const nav = el('div', 'stgNav');
        nav.appendChild(btn('◀', 'ghost small', () => stageGo(si, S.stg.gi - 1), g.length < 2)); nav.lastChild.setAttribute('aria-label', 'Previous group');
        nav.appendChild(el('span', 'stgCount', S.sel == null ? `${g.length} group${g.length === 1 ? '' : 's'} without orders<small>▶ or tap a stack to add a move</small>` : `Group <b>${S.stg.gi + 1}</b> of ${g.length}<small>${esc(E.nodes(S.game)[g[S.stg.gi].x].name)}</small>`));
        nav.appendChild(btn(S.sel == null ? 'Start ▶' : 'Skip ▶', 'ghost small', () => S.sel == null ? stageGo(si, S.stg.gi) : S.stg.gi + 1 < g.length ? stageGo(si, S.stg.gi + 1) : nextSi >= 0 ? stageGo(nextSi, 0) : stageGo(si, 0))); nav.lastChild.setAttribute('aria-label', 'Skip to the next group');
        if (nextSi >= 0) nav.appendChild(btn(`${STAGES[nextSi].icon} ▸`, 'ghost small', () => stageGo(nextSi, 0))), nav.lastChild.setAttribute('aria-label', 'Next stage: ' + STAGES[nextSi].title);
        else if (prevSi >= 0) nav.appendChild(btn(`◂ ${STAGES[prevSi].icon}`, 'ghost small', () => stageGo(prevSi, 0))), nav.lastChild.setAttribute('aria-label', 'Back a stage: ' + STAGES[prevSi].title);
        bar.appendChild(nav);
      }
    }
    const fb = btn(free ? '🪖 Staged planning' : 'Free planning', 'ghost small stgFree', () => { store.set('if:freePlan', !free); S.stg = null; S.sel = null; S.selU = null; refresh(); if (!free) toast('Free planning: tap any of your stacks, in any order.'); }); fb.setAttribute('aria-label', free ? 'Switch to staged planning' : 'Switch to free planning');
    const chipsEl = bar.querySelector('.stgChips'); if (chipsEl) { fb.classList.add('inChips'); chipsEl.appendChild(fb); } else bar.appendChild(fb);
    panel.appendChild(bar);
    unitInfo(panel, v, pw);   // one line on a phone (tap for the numbers and rules), above the actions
    // the group's actions: choose first, then the target
    if (S.sel != null && S.selU && tot(S.selU.u) && ds) {
      const acts = actionsFor(S.stg ? S.stg.si : -1, S.selU.u, ds);
      // bombers with fighters: only bombers alone can bomb a factory, so offer it as "the bombers only"
      if (S.selU.u.bmb && Object.keys(S.selU.u).some(k => k !== 'bmb' && S.selU.u[k]) && !acts.some(a => a.id === 'raid')) {
        const keep = S.selU; S.selU = { u: { bmb: keep.u.bmb }, c: {} }; let d2 = []; try { const vv = v.turn === pw ? v : Object.assign({}, v, { turn: pw }); d2 = dests(vv); } catch (e) { d2 = []; } S.selU = keep;
        if (d2.some(d => d.raid || d.type === 'raid')) acts.push({ id: 'raid', label: '✸ Bomb a factory (bombers only)', line: 'Strategic bombing with the bombers alone (the fighters stay): each bomber past the AA guns costs the owner a die of money.', only: { bmb: keep.u.bmb } });
      }
      if (S.stg && S.stg.act && !acts.some(a => a.id === S.stg.act)) S.stg.act = null;
      if (acts.length > 1 || (acts.length === 1 && acts[0].id === 'raid')) {
        const box = el('div', 'stgActs');
        for (const a of acts) { const on = S.stg && S.stg.act === a.id, b = el('button', 'stgAct' + (on ? ' on' : ''), `<b>${a.label}</b><small>${esc(a.line)}</small>`); b.setAttribute('aria-pressed', on); b.onclick = () => { S.stg = S.stg || { si: STAGE_OF(Object.keys(S.selU.u)[0]), gi: 0 }; S.stg.act = on ? null : a.id; if (a.only && !on) S.selU = { u: Object.assign({}, a.only), c: {} }; refresh(); }; box.appendChild(b); }
        panel.appendChild(box);
      }
    }
  }
  // the unit info: the engine's own numbers and rules for the kinds in this group, and what applies where it stands
  const RULES = {
    inf: ['Holds ground cheapest: defence 2 for $3.'], art: ['Supports infantry: each artillery lifts one attacking infantry from 1 to 2.', 'Or bombard (simultaneous rounds): fire into a next-door enemy space without moving in, one shot each at 2; their artillery fires back.'],
    tank: ['Blitz: drives through empty enemy land and takes it on the way.'], aa: ['Fires at up to 3 attacking planes in the first round, hitting on a 1. Never attacks.'],
    ftr: ['Lands on your land or a carrier (2 a carrier). Aces hit more easily (+1 from level 2).'], bmb: ['Can bomb a factory instead (strategic bombing).', 'Aces hit more easily (+1 from level 2).'],
    sub: ['First strike: fires before the enemy shoots back, unless the enemy has a destroyer.', 'Can\'t hit planes; planes hit it only with a destroyer along.'],
    dd: ['Cancels enemy subs\' first strike. Finds and sweeps mines.'], cru: ['Bombards the shore when troops land from its sea zone.'], cv: ['Carries 2 fighters.'],
    bb: ['Takes 2 hits to sink; repaired at the end of the round.', 'Bombards the shore.'], tpt: ['Carries 2 land units (at most one that isn\'t infantry). Can\'t fight.']
  };
  function unitInfo(panel, v, pw) {
    if (S.sel == null || !S.selU || !tot(S.selU.u)) return;
    const st = S.game, x = S.sel, u = S.selU.u, N = E.nodes(st), kinds = E.KINDS.filter(k => u[k]);
    const mods = [];
    const wt = !N[x].sea && E.wireOf(st, x); if (wt) mods.push(`🚧 Barbed wire here (${wt === st.players[S.viewer != null ? S.viewer : 0].team ? 'yours: it stops an attacker\'s first hit while you defend here' : 'the enemy\'s'})`);
    const wx = (st.wx || []).find(w => w.nodes.includes(x)); if (wx) mods.push(`🌧 ${esc(wx.name || 'Bad weather')}: nothing moves out of here, and planes can't fly in or out`);
    const aces = E.unitsAt(v, x).filter(q => q.pw === pw && u[q.k] && E.isAir(q.k) && E.aceLevel(q) > 1); if (aces.length) mods.push(`★ Aces: ${aces.length} plane${aces.length === 1 ? '' : 's'} at level ${Math.max(...aces.map(E.aceLevel))} (+${E.aceBonus ? E.aceBonus(aces[0]) : 1} to hit)`);
    if (st.sig && st.sig.dig === x) mods.push('⛏ Dug in: +1 defence in the first round');
    const wide = innerWidth >= 1100 && !!$('#side'), open = wide || store.get('if:infoOpen', !(innerWidth <= 640 || innerHeight <= 560));
    const head = kinds.map(k => `${u[k]} ${esc(u[k] === 1 ? E.K[k].one : E.K[k].many)}`).join(', ');
    const box = el('div', 'uInfo' + (open ? ' open' : ''));
    box.innerHTML = `<button class="uiHead" aria-expanded="${open}"><span><b>${head}</b> at ${esc(N[x].name)}</span><span class="uiNums">${kinds.slice(0, 2).map(k => `A${E.K[k].att} D${E.K[k].def} M${E.K[k].mv}`).join(' · ')}</span><i>${open ? '▴' : '▾'}</i></button>` +
      (open ? `<div class="uiBody">${kinds.map(k => `<div class="uiK"><img alt="" src="${icon(k, pw, 40)}"><div><b>${esc(E.K[k].name)}</b> ×${u[k]} <span class="uiStats"><i>Attack ${E.K[k].att}</i><i>Defence ${E.K[k].def}</i><i>Moves ${E.K[k].mv}</i><i>Cost $${E.K[k].cost}</i></span><ul>${(RULES[k] || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul></div></div>`).join('')}${mods.length ? `<div class="uiMods"><b>Here:</b> ${mods.join('; ')}</div>` : ''}<p class="uiHit">A unit hits on a die roll of its number or less.</p></div>` : '');
    box.querySelector('.uiHead').onclick = () => { if (wide) return; store.set('if:infoOpen', !open); S.infoScroll = !open; renderDock(); };
    if (S.infoScroll && open && !wide) { S.infoScroll = false; requestAnimationFrame(() => box.scrollIntoView({ block: 'start', behavior: 'smooth' })); }
    // wide screens: the side panel (above the war diary); phones: in the dock, folding to one line
    if (wide) { let h = $('#uInfoSide'); if (!h) { h = el('div', ''); h.id = 'uInfoSide'; $('#side').insertBefore(h, $('#side').firstChild); } h.innerHTML = ''; h.appendChild(box); S.infoShown = true; }
    else panel.appendChild(box);
  }
  function clearSideInfo() { const h = $('#uInfoSide'); if (h) h.remove(); }

  // ---- orders (Andy, Dec 12): at most 5 a plan, one line each, labelled Definite, Maybe or Decoy ----
  // the order count (no cap since Andy, Dec 12, 14:24; "Orders n of max" again if CODEBREAK.maxOrders is ever set)
  const ordCount = n => E.CODEBREAK.maxOrders ? `Orders ${n} of ${E.CODEBREAK.maxOrders}` : `${n} order${n === 1 ? '' : 's'}`;
  const LAB = { D: ['✅', 'Definite', 'It happens; after the codebreakers you can add units but not change it.'], M: ['❔', 'Maybe', 'It happens unless you change it after the codebreakers.'], X: ['🎭', 'Decoy', 'It never happens: it only fools their codebreakers.'] };
  const ordName = i => 'Order ' + String.fromCharCode(65 + i);   // letters, so nobody takes them for the secret numbers 1-5
  const partsTxt = (st, o) => o.parts.map(p => `${E.nodes(st)[p.from].vc || E.nodes(st)[p.from].name}${o.parts.length > 1 ? ` (${plusDesc(p.u)})` : ''}`).join(', ');
  const plusDesc = u => E.KINDS.filter(k => u[k]).map(k => `${u[k]} ${u[k] === 1 ? E.K[k].one : E.K[k].many}`).join(' + ') || 'nothing';
  function tidyLabels(st, seat, plan) {
    if (!plan.lab) return; const ks = new Set(E.simOrders(st, seat, plan).filter(o => !o.decoy).map(o => o.key));
    for (const k of Object.keys(plan.lab)) if (!ks.has(k)) delete plan.lab[k]; if (!Object.keys(plan.lab).length) delete plan.lab;
  }
  // change the draft only if the engine would take it (and the revise keeps every Definite order); else say why
  function tryPlan(st, seat, w, d, fn, msg) {
    const p2 = JSON.parse(JSON.stringify(d.plan)); try { fn(p2); } catch (err) { toast(typeof err === 'string' ? err : 'That can\'t be done now.'); Snd.bad(); return false; }
    p2.moves = E.simFilterMoves(st, seat, p2.moves || [], w.kind); if (p2.decoys && !p2.decoys.length) delete p2.decoys; tidyLabels(st, seat, p2);
    const p1 = w.kind === 'revise' ? firstPlan(st, seat) : null;
    const e = E.simPlanError(st, seat, w.kind, p2) || (p1 ? E.simReviseError(st, seat, p1, p2) : null);
    if (e) { toast(/Definite orders/.test(e) ? e + ' That change would break it.' : e); Snd.bad(); return false; }
    d.plan = p2; saveDrafts(); if (msg) toast(msg); refresh(); return true;
  }
  const withoutIds = (moves, ids) => { const out = []; for (const m of moves) { const l = m.ids.filter(i => !ids.includes(i)); if (l.length) out.push(Object.assign({}, m, { ids: l })); } return out; };
  // the plan so far, one line per order: what goes where, its label, ✕ (cancel) and ↪ (send those units somewhere
  // else). In the revise step Definite orders are locked and orders the enemy cracked are marked SEEN.
  function planList(st, seat, w, d, panel) {
    const N = E.nodes(st), nm = x => esc(N[x].vc || N[x].name), MAX = E.CODEBREAK.maxOrders;
    if (w.kind === 'reinf') {
      if (!d.plan.moves.length) return;
      const list = el('div', 'olist'); list.appendChild(el('div', 'olH', `Reinforcements: ${d.plan.moves.length} move${d.plan.moves.length === 1 ? '' : 's'}. They aren't orders (no limit, nothing to crack). ✕ takes one back.`));
      d.plan.moves.forEach((m, i) => { const u = {}; for (const id of m.ids) { const q = st.u.find(z => z.id === id); if (q) u[q.k] = (u[q.k] || 0) + 1; }
        const b = el('span', 'och mv', `<b>🚚 ${nm(m.from)} → ${nm(m.to)}</b><small>${esc(plusDesc(u))}</small><button aria-label="Take this move back">✕</button>`);
        b.querySelector('button').onclick = () => tryPlan(st, seat, w, d, p => { p.moves = p.moves.filter((_, j) => j !== i); });
        list.appendChild(b); });
      panel.appendChild(list); return;
    }
    const os = E.simOrders(st, seat, d.plan), p1 = w.kind === 'revise' ? firstPlan(st, seat) : null;
    const locked = new Set(p1 ? E.simOrders(st, seat, p1).filter(o => o.lab === 'D').map(o => o.key) : []);
    if (!os.length) return;
    const list = el('div', 'olist');
    const myTeam = st.players[seat].team, seenL = w.kind === 'revise' ? (st.sr.intel || []).filter(o => E.team(st, o.pw) === myTeam) : [];
    list.appendChild(el('div', 'olH', `<b class="oCount${MAX && os.length >= MAX ? ' full' : ''}">${ordCount(os.length)}</b> ${w.kind === 'revise' ? 'Definite orders are locked (you may add units). ✕ cancels a Maybe, ↪ sends its units somewhere else.' : 'Tap a label: ✅ Definite, ❔ Maybe or 🎭 Decoy. ✕ cancels, ↪ sends the units somewhere else.'}`));
    if (!S.lesson) list.firstChild.appendChild(whyBtn(E.fog(st, seatPw(st, seat)), seatPw(st, seat), ['labels'], 'oWhy'));
    os.forEach((o, i) => {
      // ↪ a group: take its units out of the order and pick them up again at their start, ready for a new target
      const redo = part => { if (!tryPlan(st, seat, w, d, p => { p.moves = withoutIds(p.moves, part.ids); })) return; S.simPw = o.pw; const v2 = simView(st); v2.turn = o.pw; const have = {}; for (const q of movable(v2, part.from)) have[q.k] = (have[q.k] || 0) + 1; const pick = {}; for (const k in part.u) if (have[k]) pick[k] = Math.min(part.u[k], have[k]); S.sel = part.from; S.selU = { u: pick, c: {} }; S.stg = S.stg ? Object.assign(S.stg, { act: null }) : null; if (R && R.focusNode) R.focusNode(part.from, 2.4); toast('Now tap the new place for them.'); refresh(); };
      const hostile = !o.decoy && E.planHostile(st, o.pw, { to: o.to, raid: o.raid }), seen = seenL.some(q => q.pw === o.pw && q.from === o.from && (q.to == null || q.to === o.to)), lk = locked.has(o.key);
      const tag = o.decoy ? 'never happens' : hostile ? (o.bomb && o.u.art === E.tot(o.u) ? '💥 bombard: the guns stay put' : o.bomb ? 'attack, with 💥 artillery fire' : o.raid ? 'bombing raid' : o.sea ? 'attack, with a landing' : 'attack') : o.sea ? 'landing on your own shore' : 'move';
      const b = el('div', 'och ord' + (o.decoy ? ' decoy' : hostile ? '' : ' mv') + (seen ? ' seen' : '') + (lk ? ' lock' : ''));
      b.innerHTML = `<div class="oTxt"><b>${ordName(i)} → ${nm(o.to)}: ${esc(plusDesc(o.u))}</b><small>from ${esc(partsTxt(st, o))} · ${LAB[o.lab][0]} ${LAB[o.lab][1]} · ${tag}${o.mine ? ' · 💣 mines' : ''}${seen ? ' · 👁 SEEN by the enemy: they already know your first plan' : ''}</small></div>`;
      const ctl = el('div', 'oCtl');
      if (lk) ctl.appendChild(el('span', 'oLock', '🔒 Definite: can\'t be changed'));
      else {
        const seg = el('div', 'oLab');
        for (const L of ['D', 'M', 'X']) {
          const on = o.lab === L, no = (w.kind === 'revise' && ((L === 'X') !== !!o.decoy)) || (L === 'X' && !o.decoy && (o.sea || o.parts.length > 1)), lb = el('button', 'oL' + (on ? ' on' : ''), LAB[L][0]);
          lb.setAttribute('aria-pressed', on); lb.setAttribute('aria-label', `${LAB[L][1]}: ${LAB[L][2]}`); lb.title = `${LAB[L][1]}: ${LAB[L][2]}`;
          if (no) { lb.classList.add('off'); lb.setAttribute('aria-disabled', 'true'); }
          lb.onclick = () => {
            if (on) return toast(`${LAB[L][0]} ${LAB[L][1]}: ${LAB[L][2]}`);
            if (no && w.kind !== 'revise' && L === 'X') { toast('A decoy is one stack heading for its target. Cancel the groups you don\'t want first (✕ on a group), then tap 🎭.'); Snd.bad(); return; }
            if (no) { toast(o.decoy ? 'A decoy never happens: it can\'t become a real order now.' : 'Decoys go in the first plan: the codebreakers have already listened.'); Snd.bad(); return; }
            if (L === 'X') return tryPlan(st, seat, w, d, p => { p.moves = withoutIds(p.moves, o.ids); const pw = o.pw, ids = o.ids.filter(id => { const q = st.u.find(z => z.id === id); return q && q.pw === pw && q.at === o.from; }); (p.decoys = p.decoys || []).push(Object.assign({ pw, from: o.from, to: o.to, ids }, o.raid ? { raid: 1 } : {})); }, `🎭 The order → ${N[o.to].name} is now a decoy: it never happens, and its units are free for another order.`);
            if (o.decoy) return tryPlan(st, seat, w, d, p => { p.decoys = (p.decoys || []).filter(q => q.to !== o.to); const r = E.simAddMove(st, seat, p, o.pw, Object.assign({ from: o.from, to: o.to, ids: o.ids }, o.raid ? { raid: true } : {})); if (typeof r === 'string') throw r; p.moves = r.plan.moves; if (L === 'D') p.lab = Object.assign({}, p.lab, { [o.key]: 'D' }); });
            tryPlan(st, seat, w, d, p => { p.lab = Object.assign({}, p.lab); if (L === 'D') p.lab[o.key] = 'D'; else delete p.lab[o.key]; });
          };
          seg.appendChild(lb);
        }
        ctl.appendChild(seg);
        const chg = el('button', 'chg', '↪'), x2 = el('button', '', '✕'); chg.setAttribute('aria-label', 'Send these units somewhere else'); x2.setAttribute('aria-label', 'Cancel this order');
        if (o.decoy || o.parts.length > 1) chg.classList.add('hidden');   // several starts: ↪ and ✕ on each group below
        x2.onclick = () => tryPlan(st, seat, w, d, p => { if (o.decoy) p.decoys = (p.decoys || []).filter(q => q.to !== o.to); else p.moves = withoutIds(p.moves, o.ids); }, `Cancelled: the order → ${N[o.to].name}. ${o.decoy ? 'The decoy is gone.' : 'All its units stay where they are, with no order.'}`);
        // ↪ a group: take its units out of the order and pick them up again at their start, ready for a new target
        chg.onclick = () => redo(o.parts[0]);
        ctl.appendChild(chg); ctl.appendChild(x2);
      }
      b.appendChild(ctl);
      // an order from several starts: one row a group, each with ↪ (send it elsewhere) and ✕ (it gets no order)
      if (!o.decoy && o.parts.length > 1) for (const part of o.parts) {
        const gr = el('div', 'oGrp', `<span>from <b>${nm(part.from)}</b>: ${esc(plusDesc(part.u))}</span>`);
        const stays = !part.ids.some(id => d.plan.moves.some(m => m.ids.includes(id)));   // a transport that stays put while its troops board and land
        if (stays) gr.appendChild(el('small', '', 'carries the troops'));
        else if (!lk) { const c2 = el('button', 'chg', '↪'), x3 = el('button', '', '✕'); c2.setAttribute('aria-label', 'Send this group somewhere else'); x3.setAttribute('aria-label', 'Take this group out of the order');
          c2.onclick = () => redo(part);
          x3.onclick = () => tryPlan(st, seat, w, d, p => { p.moves = withoutIds(p.moves, part.ids); }, `The group from ${N[part.from].name} is out of the order → ${N[o.to].name}: it stays where it is.`);
          gr.appendChild(c2); gr.appendChild(x3); }
        b.appendChild(gr);
      }
      list.appendChild(b);
    });
    panel.appendChild(list);
  }
  // the order a tap on this target would join (its key), or null when it would make a new one
  function capState(st, seat, d) {
    const os = E.simOrders(st, seat, d.plan), keys = new Set(os.map(o => o.key));
    return { n: os.length, full: !!E.CODEBREAK.maxOrders && os.length >= E.CODEBREAK.maxOrders, keys };
  }
  // at the cap: which of the lit targets would need a new order (asked of the engine, so landings and orders that run on
  // are judged exactly as the plan check will judge them); cached per plan and selection
  let fullC = { key: null, set: null };
  function fullTargets(st, seat, d, v, ds) {
    const key = E.canon(d.plan) + '|' + S.sel + '|' + JSON.stringify(S.selU) + '|' + S.simPw + '|' + ds.map(q => q.to).join(',');
    if (fullC.key === key) return fullC.set;
    const set = new Set(), cap = /orders already/;
    for (const q of ds) { const a = q.raid && S.stg && S.stg.act === 'raid' ? q.raid : q.a; if (!a) continue; const r = E.simAddMove(st, seat, d.plan, S.simPw, { from: a.from, to: a.to, u: a.u, raid: a.raid }, 'plan'); if (typeof r === 'string' && cap.test(r)) set.add(q.to); }
    fullC = { key, set }; return set;
  }
  function startOf(x) { const c = simViewC.r, v = simViewC.v; if (!c || !v || !S.selU) return x; for (const q of movable(v, x)) if (S.selU.u[q.k]) { const rc = c.rec.get(q.id); return rc && rc.legs.length ? rc.legs[0].from : x; } return x; }
  function simPlanDock(st, seat, hint, panel) {
    const w = st.sr.wait, d = draftFor(st, seat, w.kind), v = simView(st), N = E.nodes(st);
    simPwPick(st, panel); const pw = S.simPw; v.turn = pw;
    const foe = st.players[seat].team === 'axis' ? 'allies' : 'axis', nC = E.crackCount(st, foe), myC = E.crackCount(st, st.players[seat].team), nm = x => esc(N[x].vc || N[x].name);
    const done = btn('✓ Done', 'go', () => simSeal(seat));
    if (S.sel != null) {
      const x = S.sel; if (!S.selU) S.selU = defaultSel(v, x);
      const mv = {}; for (const q of movable(v, x)) mv[q.k] = (mv[q.k] || 0) + 1;
      const cg = {}; for (const q of cargoHere(v, x)) cg[q.k] = (cg[q.k] || 0) + 1;
      const dsAll = dests(v), ds = selDests(v, dsAll), att = ds.filter(q => q.type === 'attack').length, take = ds.filter(q => q.type === 'take').length;
      const cs = w.kind === 'reinf' ? null : capState(st, seat, d);
      hint.innerHTML = `${stepTag2(st, w.kind, pw)}${w.kind === 'reinf' ? '<b>Reinforce: move troops up to the front. They won\'t fight this round.</b> ' : `<b class="oCount${cs.full ? ' full' : ''}">${ordCount(cs.n)}</b>${cs.full ? ': grey places would need a new order; add to one of yours or cancel one.' : ''} ${w.kind === 'revise' ? '<b>Revise:</b> your orders are listed below. ' : ''}`}From <b>${esc(N[x].name)}</b>: ${tot(S.selU.u) || tot(S.selU.c) ? esc(E.desc(Object.assign({}, S.selU.u, S.selU.c))) + '.' : 'pick units.'} ${ds.length ? (S.stg && S.stg.act === 'bombard' ? 'Now tap the place to fire into (the guns stay put).' : S.stg && S.stg.act ? 'Now tap a highlighted place.' : `Tap where they go${att ? ' (red: attack)' : ''}${take ? ' (orange: take empty land)' : ''}.`) : 'Nowhere to go with these.'}`;
      stageBar(panel, v, pw, dsAll);
      if (w.kind === 'revise') { planList(st, seat, w, d, panel); simIntelBox(st, panel); }
      if (w.kind === 'reinf') planList(st, seat, w, d, panel);
      const ch = () => { renderDock(); R.setState(simView(S.game), viewPowers(), uiFor(S.game)); };
      if (tot(mv)) panel.appendChild(steppers(v, pw, mv, S.selU.u, ch));
      if (tot(cg)) panel.appendChild(steppers(v, pw, cg, S.selU.c, ch, 'cargo'));
      if (tot(S.selU.u)) {
        const vf = planFog(v, pw), opts2 = w.kind === 'reinf' || (S.stg && S.stg.act === 'move') ? [] : Help.attackOptions(Object.assign({}, v, { step: 'combat' }), pw, x, S.selU.u).slice(0, 4);
        choiceRows(panel, vf, pw, x, S.selU.u, ds, opts2, E.fog(st, pw), 'The odds against who is there now');
      }
      const extra = [];
      // barbed wire: troops that stay put here build it (or clear the enemy's)
      if (w.kind !== 'reinf' && !N[x].sea && E.friendly(st, st.own[x], pw)) {
        const wt = E.wireOf(st, x), mineT = st.players[seat].team, k = wt && wt !== mineT ? 'clear' : !wt ? 'build' : null, on = k && (d.plan[k] || []).includes(x);
        if (k && (!staged() || !S.stg || STAGES[S.stg.si].id === 'ground' || on)) extra.push(btn(on ? (k === 'build' ? '🚧 Wire ordered ✓' : '✂ Clearing ✓') : (k === 'build' ? '🚧 Wire here' : '✂ Clear enemy wire'), on ? 'go' : '', () => { const p2 = JSON.parse(JSON.stringify(d.plan)); p2[k] = (p2[k] || []).filter(q => q !== x); if (!on) p2[k].push(x); const e = E.simPlanError(st, seat, w.kind, p2); if (e && !on) { toast(e); Snd.bad(); return; } d.plan = p2; saveDrafts(); refresh(); }), k === 'build' && !S.lesson ? whyBtn(E.fog(st, pw), pw, ['wire']) : null);
      }
      // mines: ships moving out of a sea zone may drop them there
      if (w.kind !== 'reinf' && N[x].sea && movable(v, x).some(u => E.isSea(u.k) && u.k !== 'tpt')) extra.push(S.lesson ? null : whyBtn(E.fog(st, pw), pw, ['mines']), btn(S.dropMine ? '💣 Drop mines: on' : '💣 Drop mines as they leave', S.dropMine ? 'go' : '', () => { S.dropMine = !S.dropMine; renderDock(); }));
      // (Reinforce with nothing moved yet: Skip reinforcing in Back's place, so Done stays on the same line on a phone)
      const skipR = w.kind === 'reinf' && !d.plan.moves.length;
      if (skipR) extra.push(btn('Skip reinforcing', 'ghost', () => { d.plan = { moves: [] }; saveDrafts(); simSeal(seat); }));
      panel.appendChild(row([skipR ? null : btn('Back', 'ghost small', () => { S.sel = null; S.selU = null; S.dropMine = false; refresh(); })].concat(extra, [el('span', 'grow'), done])));
      return;
    }
    if (w.kind === 'reinf') return reinfDock(st, seat, w, d, v, pw, hint, panel, done);
    hint.innerHTML = `${stepTag2(st, w.kind, pw)}${w.kind === 'plan' ? `<b>In secret:</b> tap a stack, then where it goes (red: attack). An order is a target: every unit you send there joins it. Then Done. <span class="more">Intercept stations: the enemy rolls <b>${nC}</b> ${nC === 1 ? 'die' : 'dice'} against your orders, you roll <b>${myC}</b>. Planes that attack fly home after the battle.</span>` : `${(n => `<b>Your codebreakers cracked ${n} enemy order${n === 1 ? '' : 's'}.</b> You can still change your plan: send more troops, or cancel moves. Press Done when ready.`)((st.sr.intel || []).filter(o => E.team(st, o.pw) !== st.players[seat].team).length)} <span class="more"><b style="color:#7fd0f0">🔓 Blue:</b> enemy orders you cracked. <b style="color:#f0b86a">👁 Orange:</b> yours they cracked.</span>`}`;
    // revise: your plan (✕ / ↪) and the stages to add moves first, then what the codebreakers rolled and cracked
    if (w.kind === 'revise') { simIntelBox(st, panel); planList(st, seat, w, d, panel); stageBar(panel, v, pw, null); }   // (what they are about to do to you comes first)
    else { stageBar(panel, v, pw, null); planList(st, seat, w, d, panel); }
    const works = (d.plan.build || []).map(x => ['build', x]).concat((d.plan.clear || []).map(x => ['clear', x]));
    if (works.length) { const list = el('div', 'olist'); for (const [k, x] of works) { const b = el('span', 'och mv', `<b>${k === 'build' ? '🚧 Wire' : '✂ Clear wire'}: ${nm(x)}</b><small>troops stay put</small><button aria-label="Take this order back">✕</button>`); b.querySelector('button').onclick = () => { d.plan[k] = d.plan[k].filter(q => q !== x); saveDrafts(); refresh(); }; list.appendChild(b); } panel.appendChild(list); }
    const src = simSources(v);
    const cs = capState(st, seat, d), clear = () => tryPlan(st, seat, w, d, p => { p.moves = []; delete p.lab; delete p.decoys; });
    // (the revise has no "clear all": each Maybe has its own ✕, and the row keeps Done beside the counter on a phone)
    panel.appendChild(row([w.kind === 'revise' ? null : btn('Clear all', 'ghost small', clear, !cs.n), el('span', 'odds', `<b class="oCount${cs.full ? ' full' : ''}">${ordCount(cs.n)}</b>${src.length ? '' : ' · nothing else can move'}`), el('span', 'grow'), done]));
  }
  // ---- 5. Reinforce (Andy, Dec 12, 07:55): move up units that didn't move or fight; they don't fight this round ----
  function reinfDock(st, seat, w, d, v, pw, hint, panel, done) {
    hint.innerHTML = `${stepTag2(st, 'reinf', pw)}<b>Reinforce: move troops up to the front. They won't fight this round.</b> <span class="more">Units that didn't move or fight can go into your own land (planes land there too). Everyone moves at once, in secret. These aren't orders: no limit, nothing to crack.</span>`;
    stageBar(panel, v, pw, null); planList(st, seat, w, d, panel);
    const skip = btn('Skip reinforcing', 'ghost', () => { d.plan = { moves: [] }; saveDrafts(); simSeal(seat); });
    panel.appendChild(row([d.plan.moves.length ? btn('Clear all', 'ghost small', () => tryPlan(st, seat, w, d, p => { p.moves = []; })) : skip, el('span', 'odds', d.plan.moves.length ? `${d.plan.moves.length} move${d.plan.moves.length === 1 ? '' : 's'} up` : 'No moves yet'), el('span', 'grow'), done]));
  }
  // the places with units this seat can still move (any of its powers)
  function simSources(v) {
    const keep = v.turn, out = new Set();
    for (const p of simPws(S.game)) { v.turn = p; for (const x of sources(v)) out.add(x); }
    v.turn = keep; return [...out];
  }
  function simTap(st, id) {
    const w = myWait(st); if (!w || w.opening || w.seal[S.viewer] != null) return false;
    const seat = S.viewer, v = simView(st), d = draftFor(st, seat, w.kind);
    if (w.kind === 'buy') {
      const pw = S.simPw; if (S.placeK && E.placeSpots(v, pw, S.placeK).includes(id)) { const last = d.plan.place[d.plan.place.length - 1]; if (last && last[0] === pw && last[1] === S.placeK && last[2] === id) last[3]++; else d.plan.place.push([pw, S.placeK, id, 1]); if ((r0 => r0.err && !r0.pick)(E.simBuyProject(st, seat, d.plan))) { if (last && last[2] === id && last[1] === S.placeK) last[3]--; else d.plan.place.pop(); toast('That factory is full this round.'); return true; } saveDrafts(); Snd.pick(); refresh(); return true; }
      if (S.placeK) { const c = Help.placeChecklist(Object.assign({}, v, { step: 'place', turn: pw }), pw, S.placeK, id); if (!c.ok) toastChk(`Can't place ${S.placeK === 'fac' ? 'a factory' : K[S.placeK].one} in ${E.nodes(st)[id].name}`, c); }
      return false;
    }
    if (S.sel != null) {
      v.turn = S.simPw; const act = S.stg && S.stg.act;
      if (act === 'bombard' && w.kind !== 'reinf') {
        if (!bombTargets(v, S.simPw, S.sel, (S.selU && S.selU.u.art) || 0).includes(id)) return false;
        const r = E.simAddMove(st, seat, d.plan, S.simPw, { from: S.sel, to: id, u: { art: S.selU.u.art }, bombard: true }, w.kind);
        if (typeof r === 'string') { toast(r); Snd.bad(); return true; }
        d.plan = r.plan; S.sel = null; S.selU = null; if (S.stg) S.stg.act = null; if (staged()) S.stgAdv = true; saveDrafts(); Snd.pick(); toast(`💥 The guns will fire into ${E.nodes(st)[id].name} (they stay put).`); refresh(); return true;
      }
      const dd = dests(v).find(q => q.to === id && actOK(q, act));
      if (dd && w.kind !== 'reinf') { const cs = capState(st, seat, d); if (cs.full && fullTargets(st, seat, d, v, dests(v).filter(q => actOK(q, act))).has(id)) { toast(`${E.CODEBREAK.maxOrders} orders already: add to one of your orders, or cancel one.`); Snd.bad(); return true; } }
      if (dd) {
        const add = a => { const mi = S.dropMine && E.nodes(st)[a.from].sea && w.kind !== 'reinf' ? { salt: newSalt() } : null; const r = E.simAddMove(st, seat, d.plan, S.simPw, Object.assign({ from: a.from, to: a.to, u: a.u, raid: a.raid }, mi ? { mine: mi } : {}), w.kind);
          if (mi && typeof r !== 'string') { if (E.simPlanError(st, seat, w.kind, r.plan)) { toast('Only warships drop mines (not transports).'); delete r.plan.moves[r.plan.moves.length - 1].mine; } else addMineSecret(st, seat, a.from, mi.salt); } S.dropMine = false; if (typeof r === 'string') { toast(r); Snd.bad(); return; } d.plan = r.plan; draftFor(st, seat, w.kind).plan = r.plan; S.sel = null; S.selU = null; if (staged()) S.stgAdv = true; saveDrafts(); Snd.pick(); refresh(); };
        if (act === 'raid' && dd.raid) { add(dd.raid); return true; }
        if (act && dd.a) { add(dd.a); return true; }
        if (dd.raid && dd.a !== dd.raid) { const o = overlay(`<div class="sheet"><h2>Attack or bomb?</h2><p>Your bombers can join the battle for ${esc(E.nodes(st)[id].name)}, or bomb its factory.</p><div class="ends"><button class="btn" id="bAtt">Attack</button><button class="btn war" id="bRaid">Bomb the factory</button></div></div>`); o.querySelector('#bAtt').onclick = () => { closeOverlay(o); add(dd.a); }; o.querySelector('#bRaid').onclick = () => { closeOverlay(o); add(dd.raid); }; return true; }
        add(dd.a); return true;
      }
    }
    // a stack: pick the power whose units are there
    const mineHere = simPws(st).filter(p => { v.turn = p; return selectable(v, id); });
    if (mineHere.length && staged()) { const c = stageCtx(); if (c && stageFromTap(c, id)) { refresh(); return true; } }
    if (mineHere.length) { if (S.sel === id && mineHere.includes(S.simPw)) { S.sel = null; S.selU = null; } else { if (!mineHere.includes(S.simPw)) S.simPw = mineHere[0]; v.turn = S.simPw; S.sel = id; S.selU = defaultSel(v, id); } refresh(); return true; }
    if (S.sel != null && S.selU && tot(S.selU.u)) { v.turn = S.simPw; const c = Help.moveChecklist(Object.assign({}, v, { step: 'combat' }), S.simPw, S.sel, id, S.selU.u); if (!c.ok) { toastChk(`Can't go to ${E.nodes(st)[id].name}`, c); return false; } }
    return false;
  }
  // the map's extra marks in a simultaneous round: your plan's arrows, the cracked orders, where to tap
  function simUi(st, ui) {
    const sr = st.sr, w = sr.wait, me = S.viewer, vt = me != null && st.players[me] ? st.players[me].team : null, orders = [];
    if (vt && st.step === 'srevise' && S.curtain == null) for (const o of sr.intel || []) { if (o.to == null) continue; const theirs = E.team(st, o.pw) !== vt, g = S.cbGrow && S.cbGrow[o.v + ':' + o.pw + ':' + o.from];
      // the arrow's tag at its level: the units (5), the size and kinds (3-4), nothing more below
      const n = o.u ? tot(o.u) : o.size ? ({ S: 'SMALL', M: 'MEDIUM', L: 'LARGE' })[o.size] : '';   // (the kinds of troops are in the dock and its explainer: a phone tag stays short)
      // (yours they cracked: just SEEN and how many of yours, which you know; the level is in its explainer)
      orders.push({ from: o.from, to: o.to, n: theirs ? n : (o.u ? tot(o.u) : ''), cracked: theirs, seen: !theirs, kind: theirs ? 'intercepted' : 'seen', pw: o.pw, lvl: o.lvl, size: o.size, cats: o.cats, u: o.u, raid: o.raid, col: P()[o.pw].hex, grow: g || 0 }); }
    if (S.cb && vt && st.step === 'srevise' && S.curtain == null) ui.cb = S.cb;
    const mw = myWait(st);
    // your own plan, one arrow an order, its label on the tag (✅ Definite, ❔ Maybe); a decoy dashed and ghosted
    if (mw && (mw.kind === 'plan' || mw.kind === 'revise') && S.curtain == null) for (const o of E.simOrders(st, me, draftFor(st, me, mw.kind).plan)) for (const part of o.parts) { if (part.from === o.to) continue; orders.push(o.decoy ? { from: part.from, to: o.to, decoy: true, kind: 'sdecoy', pw: o.pw, n: tot(part.u), col: P()[o.pw].light } : { from: part.from, to: o.to, n: `${o.lab === 'D' ? '✅' : '❔'}${o.bomb && part.u.art === tot(part.u) ? ' 💥' : ''} ${tot(part.u)}`, cnt: tot(part.u), lab: o.lab, mine: true, kind: 'mine', pw: o.pw, hostile: E.planHostile(st, o.pw, { to: o.to, raid: o.raid }), col: P()[o.pw].light }); }
    if (mw && mw.kind === 'reinf' && S.curtain == null) for (const m of draftFor(st, me, 'reinf').plan.moves) orders.push({ from: m.from, to: m.to, n: `🚚 ${m.ids.length}`, cnt: m.ids.length, mine: true, kind: 'reinf', pw: m.pw, col: P()[m.pw].light });
    if (orders.length) ui.orders = orders;
    const km = knownMines(st); if (km.length) ui.mines = km;
    if (st.battle) ui.battleAt = st.battle.at;
    if (!canAct() || !mw || mw.opening || mw.seal[me] != null || mw.kind === 'decide') return ui;
    const v = simView(st);
    if (mw.kind === 'buy') { if (S.placeK && S.simPw != null) { ui.marks = E.placeSpots(v, S.simPw, S.placeK); ui.markRGB = '255,214,120'; } return ui; }
    v.turn = S.simPw != null ? S.simPw : v.turn;
    if (S.sel != null) { const dl = draftFor(st, me, mw.kind), cs = mw.kind === 'reinf' ? null : capState(st, me, dl), ds = dests(v).filter(q => actOK(q, S.stg && S.stg.act)), fs = cs && cs.full ? fullTargets(st, me, dl, v, ds) : null; ui.sel = S.sel; ui.dests = (S.stg && S.stg.act === 'bombard' ? selDests(v, []) : ds).map(q => ({ to: q.to, type: fs && fs.has(q.to) ? 'full' : S.stg && S.stg.act === 'raid' ? 'raid' : q.type })); } else ui.sources = simSources(v);
    // (no forecast arrows here: in simultaneous rounds the enemy's plans come only from the codebreakers, Dec 12)
    return ui;
  }
  function simBanner(f) {
    const st = S.game, k = f.ph, ph = SIM_PHASE[k]; if (!ph || !st) return;
    if (k === 'decide') return;
    const me = S.viewer, mine = me != null && mineSeat(me) && st.sr && st.sr.wait && st.sr.wait.who.includes(me);
    let sub = ph[2];
    if (k === 'revise' && st.sr && me != null) { const vt = st.players[me].team, n = (st.sr.intel || []).filter(o => E.team(st, o.pw) !== vt).length; sub = `Your codebreakers cracked ${n} enemy order${n === 1 ? '' : 's'}. You can still change your plan: send more troops, or cancel moves. Press Done when ready.`; }
    banner(ph[1].replace('{r}', f.round), sub, me != null ? P()[seatPw(st, me)].hex : null);
    if (mine) Snd.turn();
  }

  // ---------- taps ----------
  function onTap(id, sx, sy, look) {
    S.taps = (S.taps || 0) + 1;   // (the browser tests count taps: a pinch or a pan must never make one)
    const st = S.game; if (!st) return;
    if (S.swallowTap && performance.now() < S.swallowTap) { S.swallowTap = 0; return; }
    if (id == null || id < 0) { hideCard(); if (canAct() && S.sel != null && !look) { S.sel = null; S.selU = null; refresh(); } return; }
    if (look) { showCard(id, sx, sy, true); return; }   // a long press looks without acting
    if (canAct() && actTap(st, id)) { hideCard(); return; }
    // a tap right on an arrow (that did nothing else) explains the arrow
    const ar = R && R.arrowAt ? R.arrowAt(sx, sy, true) : null; if (ar) { explainArrow(ar, sx, sy); return; }
    showCard(id, sx, sy, true);
  }
  function actTap(st, id) {
    if (st.sr) return simTap(st, id);
    const pw = st.turn, sp = st.step;
    if (sp === 'orders') {
      const o = S.ord || (S.ord = { mode: 'order', size: 'M', kind: 'inf' });
      if (o.from != null) {
        const ok = o.mode === 'decoy' ? E.decoyTargets(st, pw, o.from).includes(id) : E.orderTargets(st, pw, o.from, o.u || E.orderPool(st, pw, o.from)).includes(id);
        if (ok) { const a = o.mode === 'decoy' ? { t: 'decoy', from: o.from, to: id, size: o.size, kind: o.kind } : { t: 'order', from: o.from, to: id, u: Object.assign({}, o.u || E.orderPool(st, pw, o.from)) }; o.from = null; o.u = null; commit(pw, a); return true; }
      }
      const src = o.mode === 'decoy' ? decoySources(st, pw) : orderSources(st, pw);
      if (src.includes(id)) { o.from = o.from === id ? null : id; o.u = null; if (o.mode === 'decoy' && o.from != null) { const here = E.unitsAt(st, id).filter(u => u.pw === pw && u.k !== 'aa'), c = {}; for (const u of here) c[E.CAT(u.k)] = (c[E.CAT(u.k)] || 0) + 1; o.kind = Object.keys(c).sort((a, b) => c[b] - c[a])[0] || o.kind; o.size = E.sizeOf(Math.max(2, here.length)); } refresh(); return true; }
      if (o.from != null) { o.from = null; o.u = null; refresh(); return true; }
      return false;
    }
    if (sp === 'react') {
      const rx = S.rx, R2 = actorPw(); if (!rx) return false;
      if (rx.from != null && E.reactDests(st, R2, rx.kind, rx.from).includes(id)) { const a = { t: 'react', kind: rx.kind, from: rx.from, to: id }; if (rx.kind === 'reinforce') a.u = Object.assign({}, rx.u); if (rx.kind === 'scramble') a.n = E.reactUnits(st, R2, 'scramble', rx.from).length; S.rx = null; commit(R2, a); return true; }
      if (E.reactSources(st, R2, rx.kind).includes(id)) { if (rx.kind === 'dig') { S.rx = null; commit(R2, { t: 'react', kind: 'dig', from: id }); return true; } rx.from = id; rx.u = null; refresh(); return true; }
      if (rx.from != null) { rx.from = null; refresh(); return true; }
      return false;
    }
    if (sp === 'combat' || sp === 'noncombat') {
      const act = S.stg && S.stg.act;
      if (S.sel != null) { const d = dests(st).find(q => q.to === id && actOK(q, act)); if (d) {
        S.sel = null; S.selU = null; if (staged()) S.stgAdv = true;
        if (act === 'raid' && d.raid) { commit(pw, d.raid); return true; }
        if (act === 'attack' && d.raid && d.a !== d.raid && d.type !== 'loose') { commit(pw, d.a); return true; }
        if (d.raid && d.a !== d.raid) { const o = overlay(`<div class="sheet"><h2>Attack or bomb?</h2><p>Your bombers can join the battle for ${esc(E.nodes(st)[id].name)}, or bomb its factory: each bomber that gets past the anti-aircraft guns rolls a die, and ${esc(P()[st.own[id]].name)} loses that much money (up to what the territory is worth).</p><div class="ends"><button class="btn" id="bAtt">Attack</button><button class="btn war" id="bRaid">Bomb the factory</button></div></div>`); o.querySelector('#bAtt').onclick = () => { closeOverlay(o); commit(pw, d.a); }; o.querySelector('#bRaid').onclick = () => { closeOverlay(o); commit(pw, d.raid); }; refresh(); return true; }
        if (d.type === 'loose') { const nm = E.nodes(st)[id].vc || E.nodes(st)[id].name; confirmSheet('Loose orders', `${nm} wasn't in your sealed orders. Attacking it gives the enemy's codebreakers a level (once this turn). Calling off an attack is always free.`, 'Attack anyway', () => commit(pw, d.a)); refresh(); return true; }
        if (S.dropMine && E.nodes(st)[d.a.from].sea) { const salt = newSalt(), a2 = Object.assign({}, d.a, { mine: E.mineHash(d.a.from, salt) }); S.dropMine = false; if (!E.check(st, pw, a2)) { addMineSecret(st, st.ctrl[pw], d.a.from, salt); commit(pw, a2); return true; } toast('Only warships drop mines (not transports).'); }
        commit(pw, d.a); return true; } }
      if (selectable(st, id) && staged()) { const c = stageCtx(); if (c && stageFromTap(c, id)) { refresh(); return true; } }   // (in stages a tap on a stack picks it, never un-picks it: Back does that)
      if (selectable(st, id)) { if (S.sel === id) { S.sel = null; S.selU = null; } else { S.sel = id; S.selU = defaultSel(st, id); } refresh(); return true; }
      // a place the selection can't go: say why, with a checklist
      if (S.sel != null && S.selU && tot(S.selU.u)) { const c = Help.moveChecklist(E.fog(st, pw), pw, S.sel, id, S.selU.u); if (!c.ok) { toastChk(`Can't go to ${E.nodes(st)[id].name}`, c); return false; } }
      return false;
    }
    if (sp === 'place') { if (S.placeK && E.placeSpots(st, pw, S.placeK).includes(id)) { commit(pw, { t: 'place', at: id, k: S.placeK, n: 1 }); return true; } if (S.placeK) { const c = Help.placeChecklist(E.fog(st, pw), pw, S.placeK, id); if (!c.ok) toastChk(`Can't place ${S.placeK === 'fac' ? 'a factory' : K[S.placeK].one} in ${E.nodes(st)[id].name}`, c); } return false; }
    return false;
  }
  function onHover(id, sx, sy) { if (id === S.hover) { if (id >= 0) moveCard(sx, sy); return; } S.hover = id; if (id >= 0) showCard(id, sx, sy, false); else hideCard(); if (R) R.setState(S.game, viewPowers(), uiFor(S.game)); }
  let cardT = null;
  function showCard(id, sx, sy, tapped) {
    const st = S.game, n = E.nodes(st)[id], c = $('#card'), o = st.own[id];
    const by = {}; for (const u of E.unitsAt(st, id)) { const g = by[u.pw] || (by[u.pw] = { u: {}, c: {}, d: 0 }); if (u.on != null) g.c[u.k] = (g.c[u.k] || 0) + 1; else { g.u[u.k] = (g.u[u.k] || 0) + 1; if (u.hit) g.d++; } }
    const groups = Object.keys(by).map(Number).map(pw => `<div class="grp"><span class="own" style="--c:${P()[pw].hex};color:${P()[pw].light}">${esc(P()[pw].short)}</span><div class="units">${unitsHTML(by[pw].u, pw, 30)}</div>${tot(by[pw].c) ? `<div class="mut">Aboard: ${esc(E.desc(by[pw].c))}</div>` : ''}${by[pw].d ? `<div class="warn">${by[pw].d} damaged battleship${by[pw].d > 1 ? 's' : ''}</div>` : ''}</div>`).join('');
    let kind = n.sea ? 'Sea zone' : `${n.island ? 'Islands' : 'Territory'} · worth ${n.value}`;
    const extra = [];
    if (n.vc) { const tp = myPw(), tl = tp != null && st.phase === 'play' ? Tl.mapLine(E.fog(st, tp), tp, id) : null; extra.push(`<div class="good" style="color:var(--brass2);font-weight:700">★ Victory city: ${esc(n.vc)}${tl ? `. ${esc(tl)}` : ''}</div>`); }
    if (!n.sea && st.fac[id]) extra.push(`<div class="mut">🏭 Factory: up to ${E.placeLimit(st, id)} new units a turn</div>`);
    if (!n.sea && E.capitalOf(st, st.orig[id]) === id) extra.push(`<div class="mut">Capital of ${esc(P()[st.orig[id]].name)}</div>`);
    if (n.china) extra.push('<div class="mut">Chinese land: Chinese units stay inside China.</div>');
    // what it is facing, what the enemy plans for it, and the odds of attacking it with your selection
    const me = myPw();
    if (me != null && st.phase === 'play') {
      const v = E.fog(st, me);
      if (st.sr) {
        // simultaneous rounds: one source of enemy plans, the codebreakers. The card says how exposed a place is (enemy
        // units within reach, no guess at their plan) and repeats any cracked order that starts or ends here.
        if (!n.sea && viewPowers().includes(o)) { const t = Help.threats(E.fog(st, o), o).find(q => q.x === id), f = st.fac[id] ? ` · 🏭 places ${E.placeLimit(st, id)} a round` : '';
          if (t && t.att) extra.push(`<div class="stat ${t.att > t.def ? 'warn' : 'ok'}">⚠ Exposed: up to ${t.att} enemy unit${t.att === 1 ? '' : 's'} within reach · ${t.def} hold${t.def === 1 ? 's' : ''} it${f}</div>`);
          else extra.push(`<div class="stat ok">🛡 No enemy within reach${t && t.def ? ` · ${t.def} hold${t.def === 1 ? 's' : ''} it` : ''}${f}</div>`); }
        const vt = S.viewer != null && st.players[S.viewer] ? st.players[S.viewer].team : null;
        if (vt && st.step === 'srevise') for (const q of (st.sr.intel || []).filter(q => q.from === id || q.to === id).slice(0, 2)) { const theirs = E.team(st, q.pw) !== vt; extra.push(`<div class="intent" style="--c:${theirs ? '#3fb6e0' : '#f0a23a'}">${theirs ? '🔓 Intercepted: ' : '👁 Seen by the enemy: '}${crackWords(st, q)}</div>`); }
      } else {
        if (!n.sea && viewPowers().includes(o)) { const ps = Help.placeStatus(E.fog(st, o), o, id); if (ps) extra.push(`<div class="stat ${ps.level}">${esc(ps.text)}</div>`); }
        for (const g of Help.intents(v, me).filter(g => g.from.includes(id) || g.to === id).slice(0, 2)) extra.push(`<div class="intent" style="--c:${P()[g.pw].hex}">${g.to === id ? `⚠ Forecast (a guess, not their orders): ${esc(P()[g.pw].name)} may attack here next turn from ${esc(g.from.map(x => E.nodes(st)[x].name).join(' and '))} with ${g.n} unit${g.n === 1 ? '' : 's'} (${Math.round(g.win * 100)}% to win if nothing changes)` : '⚠ Forecast: ' + esc(g.text)}</div>`);
      }
      if (canAct() && st.step === 'combat' && S.sel != null && S.selU && tot(S.selU.u)) { const op = Help.attackOptions(E.fog(st, st.turn), st.turn, S.sel, S.selU.u).find(q => q.to === id); if (op) extra.push(`<div class="fc">${op.empty ? 'Empty: your units take it at once.' : `If you attack with these: <b>${Math.round(op.win * 100)}%</b> to win · you lose ~$${Math.round(op.aLoss)}, they lose ~$${Math.round(op.dLoss)}`}</div>`); }
    }
    c.innerHTML = `<h4>${esc(n.name)}</h4><div class="mut">${kind}</div>${n.sea ? '' : `<div class="own" style="--c:${P()[o].hex}">${o === st.orig[id] ? 'Held by ' : 'Occupied by '}${esc(P()[o].name)}</div>`}${extra.join('')}${groups || '<div class="mut">No units</div>'}`;
    c.style.setProperty('--c', n.sea ? '#4f7f8f' : P()[o].hex);
    c.classList.remove('hidden'); moveCard(sx, sy);
    clearTimeout(cardT); if (tapped) cardT = setTimeout(hideCard, 4200);
  }
  function moveCard(sx, sy) { const c = $('#card'), st = $('#stage').getBoundingClientRect(); const w = c.offsetWidth, h = c.offsetHeight; let x = sx + 16, y = sy + 16; if (x + w > st.width - 6) x = sx - w - 16; if (x < 6) x = 6; if (y + h > st.height - 6) y = sy - h - 16; if (y < 6) y = 6; c.style.left = x + 'px'; c.style.top = y + 'px'; }
  function hideCard() { $('#card').classList.add('hidden'); }

  // ================= the arrows explain themselves (Dec 12, 2026) =================
  // Andy: "I don't know what the 'next' words mean or what the arrows mean. Are these suggestions?" Every arrow on the
  // map now says what it is on its tag; 🗺 Key lists each kind for this mode; the first time a kind shows, a one-line
  // tip says what it is (once, never blocking); a tap on an arrow or its tag explains it in a sentence or two.
  const ARROW = {
    mine: { t: 'Your plan', d: 'Your own moves. Only you see them until everyone is done.' },
    intercepted: { t: '🔓 INTERCEPTED', c: '#3fb6e0', d: 'An enemy order your codebreakers cracked. It may be a decoy: a crack never shows that.' },
    seen: { t: '👁 SEEN', c: '#f0a23a', d: 'One of your orders the enemy cracked. They know it is coming.' },
    order: { t: 'Your order', c: '#d9483a', d: 'Your sealed attack orders, as the enemy may read them.' },
    decoy: { t: '🎭 DECOY', c: '#e8c878', d: 'Your fake order, to make their codebreakers guess.' },
    sdecoy: { t: '🎭 DECOY', c: '#e8c878', d: 'Your decoy order: it never happens. Their codebreakers can\'t tell it from a real one.' },
    reinf: { t: '🚚 Reinforce', d: 'Your units moving up after the battles. They don\'t fight this round.' },
    forecast: { t: '⚠ FORECAST', d: 'A guess at the enemy\'s next attacks, not its real orders.' }
  };
  function keyKinds(st) {
    if (st.sr) return st.step === 'sreinf' ? ['reinf'] : ['mine', 'sdecoy', 'intercepted', 'seen'];
    const k = []; if (st.sig) k.push('order', 'decoy'); else k.push('order'); if (intentsOn()) k.push('forecast'); return k;
  }
  const swatch = (col, dash) => `<svg width="34" height="12" viewBox="0 0 34 12" aria-hidden="true"><line x1="2" y1="6" x2="24" y2="6" stroke="rgba(0,0,0,.7)" stroke-width="6" stroke-linecap="round"/><line x1="2" y1="6" x2="24" y2="6" stroke="${col}" stroke-width="3.5" stroke-linecap="round"${dash ? ' stroke-dasharray="6 4"' : ''}/><path d="M24 1 L33 6 L24 11 Z" fill="${col}"/></svg>`;
  function kindCol(st, k) { const me = myPw(); if (k === 'mine' || k === 'reinf') return me != null ? P()[me].light : '#e8c060'; if (k === 'forecast') { const e = P().find(p => me != null && E.isEnemy(st, p.id, me)); return e ? e.hex : '#c0392b'; } return ARROW[k].c; }
  function renderKey(st, ui) {
    let box = $('#mapKey');
    if (!st || st.phase !== 'play') { if (box) box.classList.add('hidden'); return; }
    if (!box) { box = el('div', ''); box.id = 'mapKey'; $('#stage').appendChild(box); box.addEventListener('pointerdown', e => e.stopPropagation()); }
    const kinds = keyKinds(st), sig = kinds.join() + (S.keyOpen ? 1 : 0) + (myPw() || 0); box.classList.remove('hidden');
    if (box.dataset.sig === sig) return; box.dataset.sig = sig;
    box.innerHTML = `<button class="keyBtn" aria-expanded="${!!S.keyOpen}" aria-label="Map key: what the arrows mean">🗺 Key ${S.keyOpen ? '▴' : '▾'}</button>` + (S.keyOpen ? `<div class="keyBody">${kinds.map(k => `<div class="kr">${swatch(kindCol(st, k), k !== 'mine' && k !== 'order' && k !== 'reinf')}<div><b>${ARROW[k].t}</b><small>${ARROW[k].d}</small></div></div>`).join('')}${st.sr && st.step === 'sreinf' ? '<p class="kn">Reinforcements aren\'t orders: nothing to crack. Your own land lights up, and seas with no enemy ships for your ships.</p>' : st.sr ? `<p class="kn">Your tags: ✅ Definite (locked after Done), ❔ Maybe (you may still change it). An order is a target, any number of them, numbered 1-${E.CODEBREAK.slots} in secret (repeating); each die cracks every order with its number. 💥 on a tag: artillery bombarding. No blue arrow doesn't mean no attack: orders your codebreakers didn't crack stay hidden.</p>` : st.sig ? '<p class="kn">When you defend: ⚔ a target named in the telegram, ◎ where an attack starts.</p>' : ''}<p class="kn">Tap any arrow to learn more.</p></div>` : '');
    box.querySelector('.keyBtn').onclick = () => { S.keyOpen = !S.keyOpen; renderKey(S.game, {}); };
  }
  // the first time a kind of arrow shows: a one-line tip under the key, one at a time, never in the way of play
  function arrowTips(ui) {
    const seen = store.get('if:arrowTips', []) || [], now = (ui.orders || []).concat(ui.intents || []).map(o => o.kind).filter(Boolean);
    for (const k of now) if (!seen.includes(k) && !(S.tipQ || []).includes(k) && ARROW[k]) (S.tipQ = S.tipQ || []).push(k);
    tipNext();
  }
  function tipNext() {
    if (S.tipOn || !(S.tipQ || []).length || S.lesson) return;
    if ($('#cbShow') || !$('#coach').classList.contains('hidden') || S.curtain != null) { clearTimeout(S.tipT); S.tipT = setTimeout(tipNext, 1500); return; }
    const k = S.tipQ.shift(), seen = store.get('if:arrowTips', []) || []; if (seen.includes(k)) return tipNext();
    store.set('if:arrowTips', seen.concat(k)); S.tipOn = true;
    const t = el('button', 'arrowTip', `${swatch(kindCol(S.game, k), k !== 'mine' && k !== 'order')}<span><b>${ARROW[k].t}:</b> ${ARROW[k].d} <u>Tap an arrow for more.</u></span>`); t.type = 'button'; t.tabIndex = -1;   // (taps go through it to the map: it never blocks play)
    $('#stage').appendChild(t); requestAnimationFrame(() => t.classList.add('on'));
    const close = () => { if (!t.isConnected) return; t.classList.remove('on'); setTimeout(() => { t.remove(); S.tipOn = false; tipNext(); }, 300); };
    t.onclick = () => { close(); S.keyOpen = true; renderKey(S.game, {}); };
    setTimeout(close, 6500);
  }
  // one arrow, in a sentence or two: what it is, how sure it is, and what you could do about it
  function arrowText(o) {
    const st = S.game, N = E.nodes(st), nm = x => esc(N[x].vc || N[x].name), who = o.pw != null ? esc(P()[o.pw].name) : 'The enemy', n = typeof o.n === 'number' ? `${o.n} unit${o.n === 1 ? '' : 's'}` : '';
    if (o.kind === 'intercepted') { const q = (st.sr && st.sr.intel || []).find(i => i.pw === o.pw && i.from === o.from && i.to === o.to) || o;
      return { col: '#3fb6e0', h: '🔓 Intercepted: their real order', p: `${who}: ${crackWords(st, q)}. Your codebreakers read it at level ${o.lvl || q.lvl} of 5${(o.lvl || q.lvl) < 5 ? ' (the rest of it stayed scrambled)' : ' (every unit)'}. It is in their sealed plan, though it may be a 🎭 decoy (a crack never says) and, if it is a ❔ Maybe, they may still change it now, as you can.`, a: `You could: send more troops into ${nm(o.to)}, pull out of it, or strike ${nm(o.from)} first.` }; }
    if (o.kind === 'seen') return { col: '#f0a23a', h: '👁 Seen: the enemy cracked this order', p: `Your move ${nm(o.from)} → ${nm(o.to)} was read by their codebreakers at level ${o.lvl || '?'} of 5. They know your first plan.`, a: 'You can still change it: bring more units, pick another target, or keep it as a feint.' };
    if (o.kind === 'mine') { const c = o.cnt != null ? `${o.cnt} unit${o.cnt === 1 ? '' : 's'}` : n, lk = st.step === 'srevise' && o.lab === 'D';
      return { col: o.col || '#e8c060', h: `Your order: ${o.lab === 'D' ? '✅ Definite' : '❔ Maybe'}`, p: `${c} ${nm(o.from)} → ${nm(o.to)}${o.hostile ? ': an attack' : ': a move'}. Only you see it until everyone is done; the enemy's stations may crack it, but never see its label.`, a: lk ? '🔒 Definite: it can\'t be changed now, but you can send more units to join it.' : o.lab === 'D' ? 'Definite: after the codebreakers you can add units but not change it. Switch it to ❔ Maybe in the orders list to keep it open.' : 'Change its label, cancel it (✕) or send it somewhere else (↪) in the orders list.' }; }
    if (o.kind === 'sdecoy') return { col: '#e8c878', h: '🎭 Your decoy', p: `A fake order, ${nm(o.from)} → ${nm(o.to)}: it never happens, and its units are free for other orders. It counts as an order and gets a secret number like the others; if their stations crack it, it reads exactly like a real order.`, a: 'Cancel it with ✕ in the orders list, or make it real with ✅ or ❔ (in the first plan).' };
    if (o.kind === 'reinf') return { col: o.col || '#e8c060', h: '🚚 Your reinforcements', p: `${o.cnt} unit${o.cnt === 1 ? '' : 's'} ${nm(o.from)} → ${nm(o.to)}, after the battles. They don't fight this round, and nobody can crack them.`, a: 'Take it back with ✕ in the list under the map.' };
    if (o.kind === 'forecast') return { col: o.col, h: '⚠ Forecast: a guess, not their orders', p: `Our planner's best guess at what ${who} attacks next turn, from what you can see now: ${n} from ${(o.all || [o.from]).map(nm).join(' and ')} into ${nm(o.to)}${o.win != null ? ` (${Math.round(o.win * 100)}% to win if nothing changes)` : ''}.`, a: `You could reinforce ${nm(o.to)} or pull back. Turn forecasts off in ☰.` };
    if (o.kind === 'decoy') return { col: '#e8c878', h: '🎭 Your decoy', p: 'A fake order: it moves nothing. Their codebreakers may take it for real; from level 4 it looks suspect, and at level 5 they see through it.', a: 'Cancel it with ✕ in the orders list.' };
    return { col: '#d9483a', h: 'Your sealed order', p: `${n} ${nm(o.from)} → ${nm(o.to)}. The enemy reads your orders at its codebreaking level.`, a: 'Calling it off is free; attacking somewhere not in your orders costs a level.' };
  }
  function explainArrow(o, sx, sy) {
    const c = $('#card'), x = arrowText(o);
    c.innerHTML = `<h4>${x.h}</h4><div class="arrowWhy">${x.p}</div><div class="arrowDo">${x.a}</div>`; c.style.setProperty('--c', x.col || '#c9a24a');
    c.classList.remove('hidden'); moveCard(sx, sy); clearTimeout(cardT); cardT = setTimeout(hideCard, 7000); Snd.pick && Snd.pick();
  }

  // ================= the game explains itself =================
  // the power the help is for: the one acting, if it is yours, else your first
  function myPw() { const st = S.game, vp = viewPowers(); if (!st || !vp.length) return null; if (st.sr && S.simPw != null && vp.includes(S.simPw)) return S.simPw; const a = actorPw(); if (vp.includes(a)) return a; if (vp.includes(st.turn)) return st.turn; return vp[0]; }
  const coachOn = () => !Watch.on && store.get('if:coach', true) !== false;
  const intentsOn = () => store.get('if:intents', true) !== false;
  // the 💡 line: the most useful next move and why, from what your seat can see
  function renderCoach() {
    const box = $('#coachLine'), st = S.game, pw = myPw();
    if (box && S.lesson) { box.classList.add('hidden'); return; }   // (the Codebreaker school does the talking)
    if (box && staged() && S.sel != null && S.stg && (innerWidth <= 640 || innerHeight <= 560)) { box.classList.add('hidden'); return; }
    if (!box || !coachOn() || !st || pw == null || st.phase !== 'play' || S.curtain != null || (st.step === 'battle' && st.battle && R && R.busy())) { if (box) box.classList.add('hidden'); return; }
    let a;
    if (st.sr) {   // simultaneous rounds: the advice for your own plan, as if it were your turn
      const w = myWait(st); if (!w || w.opening || w.seal[S.viewer] != null || w.kind === 'decide' || w.kind === 'revise') { box.classList.add('hidden'); return; }
      const v = simView(st), v0 = Object.assign({}, v, { step: w.kind === 'buy' ? 'buy' : 'combat', turn: pw, sr: null });
      try { a = Help.advice(E.fog(v0, pw), pw).filter(x => !/battles|non-combat|end the turn|End turn/i.test(x.text))[0]; } catch (e) { a = null; }
      if (a) a = Object.assign({}, a, { text: a.text.replace(/next turn/g, 'this round').replace(/this turn/g, 'this round') });
    } else a = Help.advice(E.fog(st, pw), pw)[0];
    if (!a || (phone() && (a.k === 'spend' || a.k === 'cash' || a.k === 'done') && /buy$/.test(st.step))) { box.classList.add('hidden'); return; }   // (the shop says what each unit does)
    if (box.dataset.text !== a.text || box.classList.contains('hidden')) {
      box.innerHTML = `<button class="go2">💡 <span>${esc(a.text)}</span></button><button class="x" aria-label="Turn the advice line off" title="Turn the advice line off">✕</button>`;
      box.dataset.text = a.text;
      box.querySelector('.go2').onclick = () => { if (a.target != null && R) { R.focusNode(a.target, 3); const r = $('#stage').getBoundingClientRect(); setTimeout(() => showCard(a.target, r.width / 2, Math.max(40, r.height * 0.18), true), 400); } else toast(a.text); };
      box.querySelector('.x').onclick = () => { store.set('if:coach', false); renderCoach(); toast('Advice line off. Turn it back on in the ☰ menu.'); };
    }
    box.dataset.k = a.k; box.classList.remove('hidden'); box.classList.toggle('watching', a.k === 'wait' || a.k === 'watch');
  }
  // "While you were away": the others' turns, summed up at the start of yours
  function awayTrack(f) {
    const st = S.game;
    if (f.kind === 'turn') {
      const mineNow = mineSeat(st.ctrl[f.pw]) && viewPowers().includes(f.pw), wasMine = S.lastTurnPw != null && mineSeat(st.ctrl[S.lastTurnPw]) && st.ctrl[S.lastTurnPw] === st.ctrl[f.pw];
      if (mineNow && !wasMine) { const L = Help.away(S.awayBuf, E.fog(st, f.pw), viewPowers()); S.away = L.length ? { lines: L, round: f.round, seat: st.ctrl[f.pw] } : null; S.awayClosed = false; }
      else if (!mineNow) S.away = null;
      if (mineNow) S.awayBuf = [];
      S.lastTurnPw = f.pw; return;
    }
    S.awayBuf.push(f); if (S.awayBuf.length > 400) S.awayBuf.splice(0, S.awayBuf.length - 400);
  }
  function renderAway() {
    const box = $('#away'), st = S.game; if (!box) return;
    if (!st || st.phase !== 'play' || !S.away || S.awayClosed || S.viewer !== S.away.seat || S.curtain != null || !viewPowers().includes(st.turn) || st.step !== 'buy') { box.classList.add('hidden'); return; }   // (from round 2 the recap says it)
    const L = S.away.lines, show = L.slice(0, 4);
    box.innerHTML = `<h5>While you were away <button aria-label="Close">✕</button></h5>${show.map(l => `<p>${esc(l)}</p>`).join('')}${L.length > show.length ? `<p class="more">and ${L.length - show.length} more in the war diary</p>` : ''}`;
    box.querySelector('button').onclick = () => { S.awayClosed = true; renderAway(); };
    box.classList.remove('hidden');
  }
  // money that changes hands in events the map hasn't shown yet (the counter waits for the beat)
  function pendingMoney(st, pw) {
    let d = 0;
    for (const f of st.fxq) {
      if (f.seq <= S.fxPlayed) continue;
      if ((f.kind === 'income' || f.kind === 'money') && f.pw === pw) d += f.n || 0;
      else if (f.kind === 'capture' && f.plunder) { if (f.by === pw) d += f.plunder; if (f.prev === pw) d -= f.plunder; }
      else if (f.kind === 'raid' && f.def === pw) d -= f.dmg || 0;
    }
    return d;
  }
  // the treasury counter ticks to its new value and pulses (gold up, red down)
  function setBank(pw, val) {
    const b = S.bank, e = $('#bank');
    if (b.pw !== pw || b.shown == null) { cancelAnimationFrame(b.raf); b.pw = pw; b.shown = val; b.to = val; e.textContent = '$' + val; return; }
    if (val === b.to) return;
    const from = b.shown, t0 = performance.now(), dur = 700 * Math.max(0.5, window.IF_TEST_SPEED || 1); b.to = val;
    const box = $('#bankBox'); box.classList.remove('up', 'down'); void box.offsetWidth; box.classList.add(val > from ? 'up' : 'down');
    cancelAnimationFrame(b.raf);
    const tick = () => { const k = Math.min(1, (performance.now() - t0) / dur); b.shown = Math.round(from + (val - from) * k); e.textContent = '$' + b.shown; if (k < 1) b.raf = requestAnimationFrame(tick); };
    tick(); setTimeout(() => { if (b.shown !== b.to) { b.shown = b.to; e.textContent = '$' + b.to; } }, dur + 80);
  }
  // every gain and loss of money is a beat: the map shows it (coins over the capital), a note gives the numbers,
  // the counter ticks, and the war diary keeps it
  function flowBeat(f) {
    const st = S.game, Pw = P(), N = E.nodes(st), mineP = pw => viewPowers().includes(pw);
    let t = null;
    if (f.kind === 'income' && mineP(f.pw) && f.n) { const parts = (f.parts || []).filter(q => q[1]); t = `💰 +$${f.n} income for ${Pw[f.pw].name}${parts.length > 1 ? ` (${parts.map(q => `${q[0] === 'Territories' ? 'territories' : q[0]} ${q[1]}`).join(', ')})` : ''}`; }
    else if (f.kind === 'income' && mineP(f.pw) && f.capLost) t = `💰 ${Pw[f.pw].name} has lost its capital: no income this turn`;
    else if (f.kind === 'capture' && f.plunder && (mineP(f.by) || mineP(f.prev))) t = mineP(f.by) ? `💰 +$${f.plunder}: ${Pw[f.by].short} seizes the ${Pw[f.prev].short} treasury in ${N[f.at].name}` : `💰 -$${f.plunder}: ${Pw[f.by].short} seized your treasury in ${N[f.at].name}`;
    else if (f.kind === 'raid' && (mineP(f.def) || mineP(f.pw))) t = mineP(f.def) ? `💣 -$${f.dmg}: bombers hit your factory in ${N[f.at].name}` : `💣 Your bombers cost ${Pw[f.def].short} $${f.dmg} in ${N[f.at].name}`;
    else if (f.kind === 'money' && mineP(f.pw) && f.n) t = `🃏 ${f.n > 0 ? '+' : '-'}$${Math.abs(f.n)} for ${Pw[f.pw].name} from the event card`;
    if (!t) return;
    S.flowLog.push({ seq: f.seq, kind: f.kind, text: t }); if (S.flowLog.length > 60) S.flowLog.shift();
    toast(t, 'money');
    setTimeout(() => { if (S.game) renderHUD(); }, 0);
  }
  // a checklist as a note: what a blocked action still needs
  function toastChk(title, c) {
    const box = $('#toasts'), n = el('div', 'toast chk', `<b>${esc(title)}</b>${c.items.map(i => `<span class="${i.info ? 'i' : i.ok ? 'y' : 'n'}">${esc(i.text)}</span>`).join('')}`);
    box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); Snd.bad && Snd.bad();
    setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 7000);
    return n;
  }
  // ---------- the guided first game: coach cards on the real board ----------
  const tourList = () => Help.tourSteps(S.game ? S.game.opts : gameOpts(opts));
  function maybeTour() {
    const st = S.game; if (!st || S.lesson || S.tour || S.tourAsked === st.gid || st.phase !== 'play' || store.get('if:tour', '') !== 'ask') return;   // (only when you asked for it: the game explains itself as it goes)
    if (!canAct() || (st.step !== 'buy' && st.step !== 'sbuy')) return;
    S.tourAsked = st.gid; setTimeout(() => { if (S.game && !S.tour && canAct()) startTour(); }, 900 * Math.max(0.05, window.IF_TEST_SPEED || 1));
  }
  function startTour() { if (Watch.on) return; if (!S.game) return; S.tour = { i: 0 }; renderTour(); }
  function endTour() { S.tour = null; store.set('if:tour', 'done'); const c = $('#coach'); c.classList.add('hidden'); c.innerHTML = ''; tourHi(); }
  function renderTour() {
    const T = tourList(), t = S.tour; if (!t) return; const step = T[t.i], box = $('#coach');
    box.innerHTML = `<p><b class="tt">${esc(step.title)}.</b> ${step.text}</p><div class="cb"><em>${t.i + 1}/${T.length}</em><button class="sk" data-skip>Skip tour</button><span class="dots">${T.map((_, i) => `<i class="${i === t.i ? 'on' : ''}"></i>`).join('')}</span><button class="btn small" data-back${t.i ? '' : ' disabled'} aria-label="Back">◂ Back</button><button class="btn small go" data-next>${t.i === T.length - 1 ? 'Done ✓' : 'Next ▸'}</button></div>`;
    box.dataset.step = step.id; box.classList.remove('hidden', 'low');
    // "Try it now": the step moves on by itself once you buy something (only while it is showing in your buy step)
    t.armed = step.wait === 'act' && !!S.game && canAct() && (S.game.step === 'buy' || S.game.step === 'sbuy');
    box.querySelector('[data-skip]').onclick = () => { endTour(); toast('Tour skipped. Replay it from the ☰ menu or How to play.'); };
    box.querySelector('[data-back]').onclick = () => { if (t.i > 0) { t.i--; renderTour(); } };
    box.querySelector('[data-next]').onclick = () => { if (t.i >= T.length - 1) { endTour(); toast('Tour done. The 💡 line keeps suggesting moves.'); } else { t.i++; renderTour(); } };
    tourHi();
  }
  // the step's target glows (the dock re-renders often, so this runs after every render); on a small screen the card
  // moves to the other end of the map if it would cover its own target
  function tourHi() {
    document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    const t = S.tour; if (!t) return; const T = tourList(), step = T[t.i], st = S.game; if (!step) return;
    const bought = st && (st.sr ? (() => { const w = myWait(st); if (!w || w.kind !== 'buy') return 0; const c = draftFor(st, S.viewer, 'buy').plan.buy; return Object.values(c).reduce((n, q) => n + tot(q), 0); })() : tot(st.cart));
    if (step.wait === 'act' && t.armed && bought > 0) { t.armed = false; if (t.i < T.length - 1) { t.i++; return renderTour(); } }
    if (!step.target) return; const e = [...document.querySelectorAll(step.target)].find(x => x.offsetWidth > 0); if (!e) return; e.classList.add('coachHi');
    const box = $('#coach'), r = e.getBoundingClientRect();
    box.classList.remove('low'); const a = box.getBoundingClientRect();
    if (a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom) box.classList.add('low');
    if (t.shown !== t.i) { t.shown = t.i; try { if (e.closest('.dock')) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (err) { /* old browsers */ } }
  }

  // ================= Codebreaker school (Andy, Dec 12, 14:09) =================
  /* "a codebreaker tutorial in the game that shows the original orders, reads the code reports and shows how to
   * reinforce the area or run". One scripted round on a slice of the Eastern Front, played by the real engine: you make
   * 3 orders (Definite, Maybe, Decoy), the enemy seals 3, your 3 stations roll a pair on the number of its attack on
   * East Prussia and a 6, the report is read line by line, then you answer in the revise (reinforce or run, and the
   * other way if you like), fight, reinforce, and finish. The enemy's plan is scripted (Bots.botAction is wrapped while
   * the lesson runs); the dice come from a seed picked so they land that way. Never saved, never reported. */
  const LN = { ep: 'East Prussia', pol: 'Poland', bel: 'Belorussia', wu: 'Western Ukraine', bal: 'Baltic States', ger: 'Germany', smo: 'Smolensk', slo: 'Slovakia' };
  let lessonRealBot = null;
  function lessonRand(r) { r.seed = (r.seed + 0x6D2B79F5) | 0; let t = r.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }   // (the engine's own dice, to pick the seed)
  function lessonGame() {
    const players = [{ name: myName() }, { name: 'Gen. Volkov', bot: true }];
    let st = E.newGame({ theater: 'eastern', seed: 1941, players, options: { simul: true, signals: false, events: false, weather: false, length: 'short', bombing: false, aid: false } });
    const id = nm => E.idOf(st, nm), U = [], put = (pw, k, at, n) => { for (let i = 0; i < n; i++) U.push({ id: st.nid++, k, pw, at: id(at), mv: 0, hit: 0, on: null, from: null, cm: 0, ul: 0, bomb: 0, amph: null, raid: 0 }); };
    put(0, 'inf', LN.ep, 2); put(0, 'inf', LN.pol, 3); put(0, 'tank', LN.pol, 2); put(0, 'art', LN.pol, 1); put(0, 'inf', LN.ger, 3); put(0, 'ftr', LN.ger, 1);
    put(1, 'inf', LN.bal, 4); put(1, 'tank', LN.bal, 2); put(1, 'inf', LN.bel, 2); put(1, 'inf', LN.wu, 1); put(1, 'inf', LN.smo, 3); put(1, 'inf', 'Moscow', 2);
    st.u = U; st.stn = E.nodes(st).map(() => 0); for (const nm of [LN.ger, 'West Germany', 'Bohemia']) st.stn[id(nm)] = 1;
    // nobody buys: the lesson starts at the plan
    for (const s of [0, 1]) st = E.apply(st, st.players[s].powers[0], { t: 'seal', h: E.simHash({ buy: {}, place: [] }, 'lessonbuy' + s) });
    for (const s of [0, 1]) st = E.apply(st, st.players[s].powers[0], { t: 'open', plan: { buy: {}, place: [] }, salt: 'lessonbuy' + s });
    // the enemy's sealed plan: a big attack on East Prussia, a move up into Belorussia, and a decoy at Slovakia
    let ep = { moves: [] }; const addE = (f, t) => { const r = E.simAddMove(st, 1, ep, 1, { from: id(f), to: id(t), ids: st.u.filter(u => u.pw === 1 && u.at === id(f)).map(u => u.id) }); if (typeof r !== 'string') ep = r.plan; };
    addE(LN.bal, LN.ep); addE(LN.smo, LN.bel);
    ep.lab = { [String(id(LN.ep))]: 'D' }; ep.decoys = [{ pw: 1, from: id(LN.wu), to: id(LN.slo), ids: st.u.filter(u => u.pw === 1 && u.at === id(LN.wu)).map(u => u.id) }];
    // the number of its attack on East Prussia, and a seed whose 3 dice are a pair on it and a 6
    let v = 1; for (; v <= 5; v++) { const q = JSON.parse(JSON.stringify(st)); q.sr.dice = { axis: [v], allies: [] }; const l = E.simLeak(q, 1, ep); if (l[0] && l[0].to === id(LN.ep)) break; }
    for (let s = 1; s < 200000; s++) { const r = { seed: s }, d = [0, 1, 2].map(() => 1 + Math.floor(lessonRand(r) * 6)); if (d.filter(x => x === v).length === 2 && d.includes(6)) { st.seed = s; break; } }
    return { st, ep, v, id };
  }
  function startLesson() {
    const back = S.game && S.mode === 'local' && !S.lesson ? true : false; if (S.mode === 'local' && S.game && !S.lesson) saveLocal();
    if (S.room) { S.room.stop(); S.room = null; }
    const g = lessonGame();
    S.lesson = { i: 0, branch: null, tried: {}, ep: g.ep, v: g.v, id: g.id, back, free: store.get('if:freePlan', false), shownFocus: -1 };
    store.set('if:freePlan', true);
    if (!lessonRealBot) { lessonRealBot = Bots.botAction; Bots.botAction = lessonBot; }
    Snd.unlock(); S.mode = 'local'; S.room = null; S.overShown = false; S.reported = true; S.lastTurnKey = null; S.viewer = null; S.lastPlayers = null; S.bv = null;
    S.paused = false; S.handSeat = null; S.curtain = null; S.telSeen = null; S.cardSeen = null; S.drafts = {}; S.simPw = null; S.lostDraft = false; S.stg = null;
    S.th = 'eastern'; S.game = g.st; showGame('eastern'); onState(); lessonRender();
    setTimeout(() => { if (S.lesson && R && R.focusNode) R.focusNode(S.lesson.id(LN.pol), 2.2); }, 300);
  }
  // the enemy's side in the lesson: its scripted plan (sealed, cracked, opened like anyone's); battles and the rest by the bot
  function lessonBot(st, pw) {
    const L = S.lesson, w = st && st.sr && st.sr.wait;
    if (L && S.game && st.gid === S.game.gid && st.ctrl[pw] === 1 && w && (w.kind === 'plan' || w.kind === 'revise')) {
      const salt = 'lessonE' + w.kind;
      if (w.leaking) return st.sr.leak[1] == null ? { t: 'leak', leak: E.simLeak(st, 1, L.ep) } : null;
      if (!w.opening && w.seal[1] == null) return { t: 'seal', h: E.simHash(L.ep, salt) };
      if (w.opening && w.open[1] == null) return Object.assign({ t: 'open', plan: L.ep, salt }, w.kind === 'revise' ? { plan1: L.ep, salt1: 'lessonEplan' } : {});
      return null;
    }
    return lessonRealBot(st, pw);
  }
  function lessonCleanup() {
    const L = S.lesson; if (!L) return null; S.lesson = null; store.set('if:freePlan', L.free); store.set('if:lessonDone', true);
    if (lessonRealBot) { Bots.botAction = lessonRealBot; lessonRealBot = null; }
    for (const q of ['#lessonCard', '#lessonDim', '#lessonDim2']) { const e = $(q); if (e) e.remove(); } cbStop(); document.body.classList.remove('lnNoCb');
    clearTimeout(S.botT); S.game = null; S.drafts = {}; return L;
  }
  function endLesson(go) {
    const L = lessonCleanup(); if (!L) return;
    const saved = Saves.loadLocal();
    if (go === 'war') { if (saved && L.back) return resumeLocal(saved.payload); showTitle(); setTimeout(() => $('#startBots').click(), 50); return; }
    showTitle();
  }
  // ---- what the steps read ----
  const lnId = nm => S.lesson.id(nm);
  const lnPlan = () => { const st = S.game, w = st && st.sr && st.sr.wait; const kind = w && (w.kind === 'plan' || w.kind === 'revise' || w.kind === 'reinf') ? w.kind : null; return kind && S.viewer != null && w.seal[S.viewer] == null ? draftFor(st, S.viewer, kind).plan : null; };
  const lnOrders = () => { const p = lnPlan(); return p ? E.simOrders(S.game, S.viewer, p) : []; };
  const lnOrd = nm => lnOrders().find(o => o.to === lnId(nm));
  const lnLine = nm => { const os = lnOrders(), i = os.findIndex(o => o.to === lnId(nm)); return i < 0 ? null : document.querySelectorAll('#panel .och.ord')[i] || null; };
  const lnStep = () => S.game ? S.game.step : '';
  const lnPull = () => [...document.querySelectorAll('#panel button')].find(b => /Pull back/.test(b.textContent) && !b.disabled && !b.classList.contains('off') && b.offsetParent);
  const lnIntel = () => (S.game && S.game.sr && S.game.sr.intel || []).find(o => o.pw === 1);
  const lnRow = k => { const s = document.querySelector('#cbShow .cbStrips .cbStrip'); if (!s) return null; s.classList.remove('mini'); return s.querySelectorAll('.cbRow')[k] || null; };
  // the odds East Prussia holds against the cracked attack (a large force of infantry and armour: our guess, 7 units)
  function lnHold() {
    const st = S.game, v = simView(st), x = lnId(LN.ep), o = lnIntel(); if (!o) return null;
    const def = v.u.filter(u => u.at === x && u.pw === 0 && u.on == null && !E.isAir(u.k)).map(u => u.k), n = E.SIZE_N[o.size] || 7, cats = o.cats || ['inf'], G = { arm: 'tank', inf: 'inf', air: 'ftr' }, att = [];
    for (let i = 0; i < n; i++) att.push(G[cats[i % cats.length]] || 'inf');
    if (!def.length) return { n: 0, hold: 0 };
    return { n: def.length, hold: 1 - Bots.simBattle(att, def, { sea: false }, 4242, 400).win };
  }
  // tap like a player: pick a stack (these units), then a place
  function lnTap(from, u, to) { const st = S.game; S.simPw = 0; S.sel = lnId(from); S.selU = { u: Object.assign({}, u), c: {} }; refresh(); onTap(lnId(to), 200, 150); }
  const pct = x => Math.round(x * 100) + '%';
  const LSTEPS = [
    { id: 'intro', title: 'Codebreaker school', hi: () => null, text: () => `One round on a slice of the Eastern Front, about 3 minutes. You are <b>Germany</b>. You will write your orders, crack the enemy's code, read the report, and choose: <b>reinforce</b> or <b>run</b>. Nothing here is saved.` },
    { id: 'planA', title: '1. Your main blow', hi: () => S.sel === lnId(LN.pol) ? { node: lnId(LN.bel) } : { node: lnId(LN.pol) }, done: () => !!lnOrd(LN.bel), act: () => lnTap(LN.pol, { tank: 2, art: 1 }, LN.bel),
      text: () => S.sel === lnId(LN.pol) ? 'Now tap <b>Belorussia</b> (red: an attack). That makes an <b>order</b>: one target, with every unit you send there.' : 'Tap your stack in <b>Poland</b>. The lesson picks the 2 tanks and the artillery for you.' },
    { id: 'labelD', title: '2. Make it Definite', hi: () => { const l = lnLine(LN.bel); return l ? { el: l.querySelector('.oLab button') } : null; }, done: () => { const o = lnOrd(LN.bel); return o && o.lab === 'D'; }, act: () => { const l = lnLine(LN.bel); if (l) l.querySelector('.oLab button').click(); },
      text: () => 'Every order has a label. Tap <b>✅ Definite</b>: it is locked once you press Done, so the enemy can\'t make you blink. Use it for your main blow.' },
    { id: 'planB', title: '3. A Maybe order', hi: () => S.sel === lnId(LN.pol) ? { node: lnId(LN.wu) } : { node: lnId(LN.pol) }, done: () => !!lnOrd(LN.wu), act: () => lnTap(LN.pol, { inf: 3 }, LN.wu),
      text: () => S.sel === lnId(LN.pol) ? 'Tap <b>Western Ukraine</b>. New orders start as <b>❔ Maybe</b>: after the codebreakers you can still cancel or retarget them.' : 'Tap <b>Poland</b> again: its 3 infantry attack <b>Western Ukraine</b> (one defender).' },
    { id: 'decoy', title: '4. A decoy', hi: () => { const o = lnOrd(LN.bal); if (!o) return S.sel === lnId(LN.ep) ? { node: lnId(LN.bal) } : { node: lnId(LN.ep) }; const l = lnLine(LN.bal); return l ? { el: l.querySelectorAll('.oLab button')[2] } : null; },
      done: () => { const o = lnOrd(LN.bal); return o && o.decoy; }, act: () => { if (!lnOrd(LN.bal)) lnTap(LN.ep, { inf: 2 }, LN.bal); setTimeout(() => { const l = lnLine(LN.bal); if (l) l.querySelectorAll('.oLab button')[2].click(); }, 150); },
      text: () => lnOrd(LN.bal) ? 'Now tap <b>🎭 Decoy</b> on it. A decoy never happens: its units stay home. It only fools the enemy\'s codebreakers, who can\'t tell it from a real order.' : 'Tap <b>East Prussia</b>, then <b>Baltic States</b>. We will turn it into a fake.' },
    { id: 'count', title: '5. No limit on orders', hi: () => ({ el: [...document.querySelectorAll('#panel .oCount')].pop() }), text: () => `<b>${lnOrders().length} orders.</b> An order is a target, and you may have as many as you like. Each gets a secret number from 1 to 6 (the 7th is 1 again), and a die cracks <b>every</b> order with its number: a big plan shows more of itself. Artillery could also <b>💥 bombard</b> next door without moving in.` },
    { id: 'seal', title: '6. Seal your plan', hi: () => ({ el: [...document.querySelectorAll('#panel .btn.go')].filter(x => x.offsetParent).pop() || $('#hint') }), done: () => lnStep() === 'srevise' || (S.game.sr.wait && S.game.sr.wait.seal[0] != null), act: () => { const b = [...document.querySelectorAll('#panel .btn.go')].pop(); if (b) b.click(); },
      text: () => 'Press <b>✓ Done</b>. Your plan goes out in code: the enemy\'s screen only gets a seal of it.' },
    { id: 'enemy', title: '7. The enemy\'s sealed plan', hi: () => ({ el: $('#cbShow .teleHead') || $('#who') }), wait: () => lnStep() === 'srevise',
      text: () => `The enemy sealed its plan too: <span class="lnSeal"><i>🔒 ?</i><i>🔒 ?</i><i>🔒 ?</i></span> Three orders, each with a secret number from 1 to 6 (nobody picks which is which). You can't see any of them yet.` },
    { id: 'dice', title: '8. Your codebreakers roll', hi: () => ({ el: $('#cbShow .cbDice') }), wait: () => !!$('#cbShow .cbDie.land'),
      text: () => `You hold <b>3 📡 intercept stations</b>: one die each. A die cracks every enemy order with its number. Two dice on one number (a <b>pair</b>) read deeper. You rolled a pair of ${FACE[S.lesson.v]}: order ${S.lesson.v} is cracked at level 4. The ⚅ finds nothing: they have only 3 orders, so there is no order 6.` },
    { id: 'from', title: '9. Reading the report: where from', hi: () => ({ el: lnRow(0), node2: lnId(LN.bal) }), wait: () => !!lnRow(0), text: () => 'Line 1, <b>FROM</b>: where the order comes from. Baltic States (lit on the map). With many starts it names the regions instead.' },
    { id: 'target', title: '10. The target', hi: () => ({ el: lnRow(1), node2: lnId(LN.ep) }), text: () => 'Line 2, <b>TARGET</b>: <b>East Prussia</b>, yours. (A plan\'s biggest order stays blacked out ███ at level 2.)' },
    { id: 'size', title: '11. The size', hi: () => ({ el: lnRow(2) }), text: () => { const o = lnIntel(); return `Line 3, <b>SIZE</b>: a <b>${o ? SIZE_WD[o.size] : 'large'}</b> force (small: 1-2 units, medium: 3-5, large: 6 or more).`; } },
    { id: 'kinds', title: '12. The kinds', hi: () => ({ el: lnRow(3) }), text: () => 'Line 4, <b>TROOPS</b>: infantry and armour (tanks). Your pair read this extra line; a single die stops at level 3. "By sea" here would mean a landing.' },
    { id: 'hidden', title: '13. What the report hides', hi: () => ({ el: lnRow(4) || $('#cbShow .cbHid') }),
      text: () => 'Line 5, <b>UNITS</b>, stays scrambled: you don\'t know exactly how many. And remember: <b>no blue arrow doesn\'t mean no attack</b> (2 enemy orders weren\'t cracked), and a crack <b>may be a decoy</b>: it reads just like a real order.' },
    { id: 'choose', title: '14. Your answer', hi: () => ({ node: lnId(LN.ep) }), choose: true,
      text: () => { const h = lnHold(); return `A large attack is coming at <b>East Prussia</b>, held by 2 infantry. ${h ? `Our guess: it holds <b>${pct(h.hold)}</b> of the time.` : ''} You may change any ❔ Maybe order now. Pick one:`; } },
    { id: 'reinf', title: 'Reinforce East Prussia', branch: 'reinf', hi: () => { const o = lnOrd(LN.wu); if (o) { const l = lnLine(LN.wu); return l ? { el: l.querySelector('.oCtl button.chg') } : null; } return S.sel === lnId(LN.pol) ? { node: lnId(LN.ep) } : null; },
      done: () => { const o = lnOrd(LN.ep); return !!(o && o.u.inf >= 3); }, act: () => { const l = lnLine(LN.wu); if (l) l.querySelector('.oCtl button.chg').click(); setTimeout(() => { S.selU = { u: { inf: 3 }, c: {} }; onTap(lnId(LN.ep), 200, 150); }, 200); },
      text: () => { const o = lnOrd(LN.ep), h = lnHold(); if (o && o.u.inf >= 3) return `Done: 3 more infantry go into East Prussia. It now holds about <b>${h ? pct(h.hold) : '?'}</b> of the time (it was ${S.lesson.h0 != null ? pct(S.lesson.h0) : '?'}). The cost: no attack on Western Ukraine this round.`; return lnOrd(LN.wu) ? 'Your Poland infantry have a ❔ Maybe order on Western Ukraine. Tap its <b>↪</b> to take them out of it…' : '…then tap <b>East Prussia</b>: they reinforce it instead.'; } },
    { id: 'run', title: 'Run from East Prussia', branch: 'run', hi: () => S.sel === lnId(LN.ep) ? { node: lnId(LN.pol) } : { node: lnId(LN.ep) },
      done: () => { const o = lnOrd(LN.pol); return !!(o && o.froms.includes(lnId(LN.ep))); }, act: () => lnTap(LN.ep, { inf: 2 }, LN.pol),
      text: () => { const o = lnOrd(LN.pol); if (o && o.froms.includes(lnId(LN.ep))) return `Done: the 2 infantry pull back to Poland before the fight, free and safe. What you give up: <b>East Prussia</b> ($${E.nodes(S.game)[lnId(LN.ep)].value} a round) falls without a fight. The other way to run is mid-battle: stay, fight a round, then pull back with a <b>coward\'s roll</b> (you\'ll see one in the battles).`; return S.sel === lnId(LN.ep) ? 'Tap <b>Poland</b>: they pull back to your main army.' : 'Tap your 2 infantry in <b>East Prussia</b>. Running now is free; running mid-battle takes a coward\'s roll.'; } },
    { id: 'definite', title: '15. Definite means definite', hi: () => ({ el: $('#panel .och.lock .oLock') || lnLine(LN.bel) }),
      text: () => 'Your ✅ order on Belorussia shows <b>🔒 Definite: can\'t be changed</b>: no ✕, no ↪. You can still add units to it. That is the price of Definite, and the point: no second thoughts.' },
    { id: 'seal2', title: '16. Go', hi: () => ({ el: [...document.querySelectorAll('#panel .btn.go')].filter(x => x.offsetParent).pop() || $('#hint') }), done: () => lnStep() !== 'srevise', act: () => { const b = [...document.querySelectorAll('#panel .btn.go')].pop(); if (b) b.click(); },
      text: () => 'Press <b>✓ Done</b>. When both sides are done, every plan opens and every unit moves at once. (Their decoy at Slovakia never happens.)' },
    { id: 'battles', title: '17. Battles', hi: () => { const pb = lnPull(); if (pb) return { el: pb }; const b = [...document.querySelectorAll('#panel .btn.war, #panel .btn.go')].filter(x => x.offsetParent).pop(); return b ? { el: b } : $('#panel .battle') ? { el: $('#panel .battle') } : S.game && S.game.battle ? { node: S.game.battle.at } : null; },
      done: () => lnStep() === 'sreinf' || lnStep() === 'sbuy', act: () => { const pb = lnPull(); if (pb) pb.click(); }, canAct: () => !!lnPull(),
      text: () => { const c = S.coward && Date.now() - S.coward.t < 6000 ? S.coward.f : null, st = S.game, b = st.battle;
        if (c) return `<b>The coward\'s roll:</b> needed ${c.need}+, rolled ${FACE[c.r]}: ${c.ok ? 'a clean getaway.' : 'caught! The enemy fired once more at the leaving units; the rest still got away.'}`;
        if (lnPull() && b) { const side = st.ctrl[b.A] === 0 ? 'A' : 'D'; return `After a round of dice you may <b>press on</b> or <b>pull back</b>. ${pullText(st, b, side)}. That is the <b>coward\'s roll</b>: make the number and leave clean; miss and they fire once more first.`; }
        return 'Battles are fought one at a time. Press the <b>red button</b> to roll each round of dice. After a round, either side may pull back with a coward\'s roll.'; } },
    { id: 'reinforce', title: '18. Reinforce', hi: () => lnStep() !== 'sreinf' ? { el: $('#panel .battle') || $('#hint') } : S.sel === lnId(LN.ger) ? { node: lnId(LN.pol) } : { node: lnId(LN.ger) }, done: () => lnStep() === 'sbuy' || ((lnPlan() || {}).moves || []).length > 0, act: () => lnTap(LN.ger, { inf: 3 }, LN.pol),
      text: () => lnStep() !== 'sreinf' ? 'Waiting for the battles to end…' : 'After the battles: <b>Reinforce</b>. Units that didn\'t move or fight may move up into land you already hold (ships into seas with no enemy ships). They don\'t fight this round, and it isn\'t an order: nothing to crack. Tap <b>Germany</b>, then <b>Poland</b>.' },
    { id: 'reinfDone', title: '19. Done', hi: () => ({ el: [...document.querySelectorAll('#panel .btn.go')].filter(x => x.offsetParent).pop() || $('#hint') }), done: () => lnStep() === 'sbuy', act: () => { const b = [...document.querySelectorAll('#panel .btn.go')].pop(); if (b) b.click(); },
      text: () => 'Press <b>✓ Done</b>: both sides\' reinforcements arrive together. Then income, and the next round.' },
    { id: 'finish', title: 'You can read the code', hi: () => null, finish: true,
      text: () => `<ul class="lnRecap"><li>An order is <b>one target</b>: as many as you like, each with a secret number 1-6 (repeating).</li><li>✅ Definite is locked, ❔ Maybe can change, 🎭 Decoy never happens. 💥 Artillery can bombard next door.</li><li>Each 📡 station rolls a die: it cracks every order with its number; a pair reads deeper.</li><li>Reports read from, target, size, kinds, units, as deep as the level allows. No blue arrow doesn't mean no attack.</li><li>Answer in the revise: <b>reinforce</b> or <b>run</b>. In a battle, pull back with a <b>coward's roll</b>. After the battles, <b>Reinforce</b> moves troops (and ships) up.</li></ul>` }
  ];
  const lnCur = () => S.lesson && LSTEPS[S.lesson.i];
  function lnGo(i) { const L = S.lesson; if (!L) return; L.i = Math.max(0, Math.min(LSTEPS.length - 1, i)); L.shownFocus = -1; (L.seen || (L.seen = [])).includes(LSTEPS[L.i].id) || L.seen.push(LSTEPS[L.i].id); if (S.sel != null) { S.sel = null; S.selU = null; if (S.stg) S.stg.act = null; refresh(); } if (LSTEPS[L.i].id === 'choose') { cbStop(); const bx = $('#cbShow'); if (bx) bx.remove(); }   // (the answer is on the map: the codebreakers' box steps aside)
    lessonRender(); }   // (each step starts with nothing picked)
  function lnNext() { const L = S.lesson, s = lnCur(); if (!s) return; if (s.branch) return lnGo(LSTEPS.findIndex(q => q.id === 'definite')); lnGo(L.i + 1); }
  function lnBack() { const L = S.lesson, s = lnCur(); if (!L || !L.i) return; if (s.id === 'definite' || s.branch) return lnGo(LSTEPS.findIndex(q => q.id === 'choose')); let j = L.i - 1; while (j > 0 && LSTEPS[j].branch) j--; lnGo(j); }
  function lnBranch(b) {
    const L = S.lesson, st = S.game; if (!L) return;
    if (L.h0 == null) { const h = lnHold(); L.h0 = h ? h.hold : null; }
    // trying the other way: the revise starts again from your first plan
    if (L.branch && L.branch !== b) { const D = S.drafts[st.gid + ':' + st.round + ':' + S.viewer]; if (D) delete D.revise; S.sel = null; S.selU = null; saveDrafts(); refresh(); }
    L.branch = b; L.tried[b] = 1; cbStop(); const box = $('#cbShow'); if (box) box.remove();
    lnGo(LSTEPS.findIndex(q => q.id === b));
  }
  function lessonRender() {
    const L = S.lesson, s = lnCur(); if (!L || !s) return;
    let c = $('#lessonCard'); if (!c) { c = el('div', ''); c.id = 'lessonCard'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Codebreaker school'); document.body.appendChild(c); c.addEventListener('pointerdown', e => e.stopPropagation()); }
    const n = LSTEPS.filter(q => !q.branch).length, k = LSTEPS.slice(0, L.i + 1).filter(q => !q.branch).length;
    const doneNow = s.done && s.done(), waiting = s.wait && !s.wait();
    let main = '';
    if (s.finish) main = `<button class="btn go" data-war>${L.back && Saves.loadLocal() ? 'Back to my war' : 'Start a real war'}</button><button class="btn ghost small" data-title>Start screen</button>`;
    else if (s.choose) main = `<button class="btn go" data-b="reinf">🛡 Reinforce it</button><button class="btn war" data-b="run">🏃 Run</button>`;
    else if (s.branch) main = `<button class="btn ghost small" data-other>Show me the other way</button>${doneNow ? '<button class="btn go" data-next>Next ▸</button>' : '<button class="btn small" data-act>Do it for me</button>'}`;
    else if (s.done && !doneNow) main = s.act && (!s.canAct || s.canAct()) ? `<button class="btn small" data-act>${s.id === 'battles' ? 'Pull back for me' : 'Do it for me'}</button>` : '';
    else main = `<button class="btn go" data-next${waiting ? ' disabled' : ''}>${waiting ? 'Wait…' : 'Next ▸'}</button>`;
    const sig = s.id + '|' + s.text() + '|' + main;
    if (c.dataset.sig !== sig) {
      c.dataset.sig = sig; c.dataset.step = s.id;
      c.innerHTML = `<div class="lnTop"><span class="lnBadge">🎓 Codebreaker school</span><em>${Math.min(k, n)}/${n}</em></div><h3>${esc(s.title)}</h3><div class="lnText">${s.text()}</div><div class="lnBtns"><button class="sk" data-skip>${s.finish ? 'Close' : 'Skip lesson'}</button><button class="btn ghost small" data-back${L.i ? '' : ' disabled'} aria-label="Back">◂ Back</button><span class="grow"></span>${main}</div>`;
      c.querySelector('[data-skip]').onclick = () => endLesson();
      c.querySelector('[data-back]').onclick = () => lnBack();
      const q = sel => c.querySelector(sel);
      if (q('[data-next]')) q('[data-next]').onclick = () => lnNext();
      if (q('[data-act]')) q('[data-act]').onclick = () => { if (s.done && s.done() && !s.branch) return; try { s.act(); } catch (e) { console.warn(e); } };
      if (q('[data-other]')) q('[data-other]').onclick = () => lnBranch(s.branch === 'reinf' ? 'run' : 'reinf');
      c.querySelectorAll('[data-b]').forEach(b => b.onclick = () => lnBranch(b.dataset.b));
      if (q('[data-war]')) q('[data-war]').onclick = () => endLesson('war');
      if (q('[data-title]')) q('[data-title]').onclick = () => endLesson();
    }
    lessonHi();
  }
  // the spotlight: the step's target (a button, a report line, an arrow or a place on the map) stays lit, the rest dims;
  // the card sits at the other end of the map from it
  function lessonHi() {
    const L = S.lesson, s = lnCur(), c = $('#lessonCard'); if (!L || !s || !c) return;
    document.body.classList.toggle('lnNoCb', L.i >= LSTEPS.findIndex(q => q.id === 'choose'));   // (from the answer on, the map, not the codebreakers' box)
    let d = $('#lessonDim'); if (!d) { d = el('div', ''); d.id = 'lessonDim'; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); }
    let d2 = $('#lessonDim2'); if (!d2) { d2 = el('div', 'lnRing'); d2.id = 'lessonDim2'; document.body.appendChild(d2); }
    const t = s.hi && s.hi(); let r = null, r2 = null;
    const nodeRect = x => { if (!R || !R.screenOf) return null; const p = R.screenOf(x), cv = $('#cv').getBoundingClientRect(); if (!p) return null; const rad = innerWidth <= 640 ? 30 : 38; return { left: cv.left + p[0] - rad, top: cv.top + p[1] - rad, width: rad * 2, height: rad * 2, round: 1 }; };
    if (t && t.el && t.el.offsetParent !== null) { if (L.scrolled !== s.id + t.el.className) { L.scrolled = s.id + t.el.className; try { t.el.scrollIntoView({ block: 'nearest' }); } catch (e) { /* old browsers */ } } const b = t.el.getBoundingClientRect(); if (b.width) r = { left: b.left, top: b.top, width: b.width, height: b.height }; }
    else if (t && t.node != null) { if (L.shownFocus !== t.node && R && R.focusNode) { L.shownFocus = t.node; R.focusNode(t.node, 2.2); } r = nodeRect(t.node); }
    if (t && t.node2 != null) r2 = nodeRect(t.node2);
    L.hiNow = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, el: t && t.el ? (t.el.className || t.el.tagName) : null, node: t && t.node != null ? t.node : null } : null;
    const P = 6;
    if (r) Object.assign(d.style, { left: r.left - P + 'px', top: r.top - P + 'px', width: r.width + 2 * P + 'px', height: r.height + 2 * P + 'px', borderRadius: r.round ? '50%' : '12px', opacity: 1 });
    else Object.assign(d.style, { left: '50%', top: '-40px', width: '0px', height: '0px', opacity: s.finish || s.id === 'intro' ? 1 : 0.6 });
    if (r2) Object.assign(d2.style, { display: 'block', left: r2.left - 4 + 'px', top: r2.top - 4 + 'px', width: r2.width + 8 + 'px', height: r2.height + 8 + 'px' }); else d2.style.display = 'none';
    // the card goes where the target isn't: over the dock when the target is on the map (or in the codebreakers' box
    // over it), over the map when the target is in the dock; at the end of that area away from the target
    const stg = $('#stage').getBoundingClientRect(), dk = ($('.dock') || $('#panel')).getBoundingClientRect();
    const cx = r ? r.left + r.width / 2 : 0, cy = r ? r.top + r.height / 2 : 0, inMap = r && cx >= stg.left && cx <= stg.right && cy >= stg.top && cy <= stg.bottom;
    const area = !r ? stg : inMap ? dk : stg, cw = Math.min(440, area.width - 12);
    c.style.width = cw + 'px'; c.style.maxHeight = Math.min(innerHeight - 8, innerHeight < 500 ? innerHeight * 0.92 : 440) + 'px';
    const ch = c.offsetHeight;
    let top;
    if (!r) top = stg.top + Math.max(8, (stg.height - ch) / 2);
    else { const far = cy < area.top + area.height / 2; top = far ? area.bottom - ch - 6 : area.top + 6;
      if (top < 4) top = 4; if (top + ch > innerHeight - 4) top = innerHeight - ch - 4;
      // still covering it (a short area): the other end of the screen
      if (cy > top && cy < top + ch) top = cy < innerHeight / 2 ? innerHeight - ch - 4 : 4; }
    if (top + ch > innerHeight - 4) top = innerHeight - ch - 4;   // (a tall card on a short screen: it scrolls inside, but stays on screen)
    Object.assign(c.style, { left: area.left + (area.width - cw) / 2 + 'px', top: Math.max(4, top) + 'px', width: cw + 'px' });
    // a step that waits for something to happen moves on by itself
    if (s.done && s.done() && !s.branch && !s.choose) { if (!L.adv) { L.adv = setTimeout(() => { L.adv = 0; if (S.lesson === L && lnCur() === s && s.done()) lnGo(L.i + 1); }, 650); } }
    if (s.wait && s.wait() && c.querySelector('[data-next][disabled]')) lessonRender();
    if (s.branch && s.done && s.done() && !c.querySelector('[data-next]')) lessonRender();
  }
  // keep the spotlight on its target while the map moves and the dock re-renders
  (function lessonLoop() { if (S.lesson) { try { lessonHi(); const c = $('#lessonCard'), s = lnCur(); if (c && s && c.dataset.sig && !c.dataset.sig.startsWith(s.id + '|' + s.text())) lessonRender(); } catch (e) { console.warn('lesson', e); } } setTimeout(lessonLoop, 250); })();
  // ---------- banners, toasts, sheets ----------
  function banner(title, sub, col) { const b = $('#banner'); b.innerHTML = esc(title) + (sub ? `<small>${esc(sub)}</small>` : ''); b.style.setProperty('--c', col || 'var(--brass)'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  function turnBanner(f) {
    const st = S.game, p = st.players[st.ctrl[f.pw]], mineNow = mineSeat(p.id);
    banner(mineNow && (S.mode === 'online' || humansHere(st).length > 1 || true) ? (mineNow ? `Your turn: ${P()[f.pw].name}` : P()[f.pw].name) : P()[f.pw].name, `Round ${f.round} · ${p.name}${mineNow && S.mode === 'local' && humansHere(st).length > 1 ? ' · pass the device' : ''}`, P()[f.pw].hex);
    if (mineNow) Snd.turn();
  }
  function toast(t, cls) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast' + (cls ? ' ' + cls : ''), esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, cls === 'money' ? 5000 : 3400); }
  function overlay(html, sticky) {
    const o = el('div', 'overlay', html); $('#overlayRoot').appendChild(o);
    o.querySelectorAll('[data-close]').forEach(b => b.onclick = () => closeOverlay(o));
    if (!sticky) o.addEventListener('click', e => { if (e.target === o) closeOverlay(o); });
    return o;
  }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function menu() {
    const st = S.game, mySeats = st ? st.players.filter(p => mineSeat(p.id)) : [], ch = mySeats.length && mySeats[0].choose;
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide"><button id="mRules">How to play</button><button id="mTour">Replay the guided tour</button><button id="mLesson">🎓 Codebreaker school (3 min)</button><button id="mCoach">${coachOn() ? '💡 Advice line: on' : '💡 Advice line: off'}</button><button id="mIntents">${S.game && S.game.sr ? 'Enemy plans: from your codebreakers' : intentsOn() ? 'Enemy forecasts on the map: on' : 'Enemy forecasts on the map: off'}</button><button id="mKey">Unit chart</button><button id="mCas">${ch ? 'Casualties: I choose' : 'Casualties: cheapest first'}</button><button id="mFast">${S.fastBots ? 'Bots: fast' : 'Bots: normal speed'}</button><button id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button><button id="mPause">Pause</button><button id="mLeave">${S.mode === 'online' ? 'Leave for now' : 'Save and quit'}</button><button id="mEnd">${S.mode === 'online' ? 'Leave for good' : 'End this war'}</button></div><div class="ends"><button class="btn ghost" data-close>Back</button></div></div>`);
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mKey').onclick = () => { closeOverlay(o); unitKey(); };
    o.querySelector('#mTour').onclick = () => { closeOverlay(o); startTour(); };
    o.querySelector('#mLesson').onclick = () => { closeOverlay(o); if (S.lesson) { lnGo(0); return; } if (S.mode === 'online') return toast('Leave the online war first (☰ Leave for now): the lesson plays on this device.'); startLesson(); };
    o.querySelector('#mCoach').onclick = () => { store.set('if:coach', !coachOn()); closeOverlay(o); renderDock(); toast(coachOn() ? 'Advice line on.' : 'Advice line off.'); };
    o.querySelector('#mIntents').onclick = () => { if (S.game && S.game.sr) { closeOverlay(o); toast('Enemy plans come from your codebreakers this mode: 🔓 blue arrows. Forecasts are for Take turns games.'); return; } store.set('if:intents', !intentsOn()); closeOverlay(o); refresh(); toast(intentsOn() ? 'Forecasts show on the map: ⚠ a guess at the enemy\'s next attacks.' : 'Forecasts hidden (their cards still say them).'); };
    o.querySelector('#mCas').onclick = () => { closeOverlay(o); choose = !ch; store.set('if:choose', choose); for (const p of mySeats) commit(p.powers[0], { t: 'pref', seat: p.id, choose }); toast(choose ? 'You choose your own casualties.' : 'Your cheapest units are taken first.'); };
    o.querySelector('#mFast').onclick = () => { S.fastBots = !S.fastBots; store.set('if:fast', S.fastBots); closeOverlay(o); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); };
    o.querySelector('#mLeave').onclick = () => { closeOverlay(o); clearTimeout(S.botT); const on = S.mode === 'online'; if (on) toast('Rejoin from Continue on the start screen.'); else { saveLocal(); Saves.flush(); toast('Saved. Pick it up from Continue.'); } if (S.room) { S.room.stop(); S.room = null; } S.game = null; showTitle(); if (on) { $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); } };
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); const on = S.mode === 'online'; confirmSheet(on ? 'Leave this war for good?' : 'End this war?', on ? 'It comes off your Continue list. The others can keep playing.' : 'Your saved war is thrown away.', on ? 'Leave' : 'End it', () => { if (S.room) { Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); } else Saves.clearLocal(); S.game = null; showTitle(); }); };
  }
  function confirmSheet(title, text, yes, fn) { const c = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn ghost" data-close>Not now</button><button class="btn war" id="yes">${esc(yes)}</button></div></div>`); c.querySelector('#yes').onclick = () => { closeOverlay(c); fn(); }; }
  function gameOver() {
    const st = S.game; if (!st) return; report(st);
    const mine = humansHere(st).map(p => p.team), solo = new Set(mine).size === 1;
    const won = solo && mine[0] === st.winner;
    const title = solo ? (won ? 'Victory!' : 'Defeat') : st.winner === 'axis' ? 'The Axis wins' : 'The Allies win';
    if (won || !solo) Snd.win(); else Snd.lose();
    const T = E.TH.byId[st.th];
    const rows = st.players.map(p => { const per = Bots.PERSONAS[p.persona]; const pws = p.powers; return `<div class="who" style="--c:${P()[pws[0]].hex}">${dotsOf(st.th, pws)}<div><b>${esc(p.name)}</b> · ${esc(roleName(st.th, pws))}${p.team === st.winner ? ' · <b>won</b>' : ''}<br><small>${pws.reduce((s, pw) => s + E.board(st.th).vcs.filter(x => st.own[x] === pw).length, 0)} victory cities · income ${pws.reduce((s, pw) => s + E.incomeOf(st, pw).total, 0)} · ${pws.reduce((s, pw) => s + st.kills[pw], 0)} enemy units destroyed · ${pws.reduce((s, pw) => s + st.lost[pw], 0)} lost${p.bot && per ? `<br>A bot: <b>${esc(p.name)}, ${esc(per.name)}</b>. ${esc(per.blurb)}` : ''}</small></div></div>`; }).join('');
    const wc = (T.powers.find(q => q.team === st.winner) || T.powers[0]).hex;
    const o = overlay(`<div class="sheet over${solo ? (won ? ' won' : ' lost') : ''}" style="--c:${wc}"><h2>${esc(title)}</h2><p>${esc(st.reason)} ${esc(T.name)}, round ${st.round}. The Axis held ${E.vcCount(st, 'axis')} of the ${E.board(st.th).vcs.length} victory cities.</p>${st.players.some(p => p.bot) ? '<h3>Who you fought</h3>' : '<h3>The commanders</h3>'}${rows}<div class="ends" id="goEnds"></div></div>`);
    const ends = o.querySelector('#goEnds'), add = (t, fn, go) => ends.appendChild(btn(t, go ? 'go' : 'ghost', fn));
    add('Look at the map', () => closeOverlay(o));
    if (S.mode === 'local') { Saves.clearLocal(); add('Back to the start', () => { closeOverlay(); S.game = null; showTitle(); }); add('Rematch', () => { closeOverlay(); S.th = st.th; startLocal((S.lastPlayers || st.players).map(p => ({ name: p.name, bot: p.bot, choose: p.choose }))); }, true); }
    else {
      if (isHost()) add('New war in this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.seats = st.players.map((p, i) => ({ cid: p.cid || 'bot-' + i, name: p.name, bot: p.bot, choose: p.choose })); }); }, true);
      add('Leave room', () => { closeOverlay(); Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; S.game = null; showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); });
    }
  }
  function report(st) {
    if (S.reported || S.lesson) return; S.reported = true;   // (no result for the Codebreaker school)
    const score = p => p.powers.reduce((s, pw) => s + E.board(st.th).vcs.filter(x => st.own[x] === pw).length, 0);
    const order = st.players.slice().sort((a, b) => (b.team === st.winner) - (a.team === st.winner) || score(b) - score(a));
    const firstHuman = st.players.find(q => !q.bot);
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : humansHere(st).length > 1 ? 'pass' : 'bots', rounds: st.round,
      players: order.map(p => ({ name: p.name, cid: S.mode === 'online' ? (p.bot ? null : p.cid) : (p.bot ? null : (firstHuman && p.id === firstHuman.id ? ME : null)), bot: p.bot, local: S.mode === 'local' ? !p.bot : p.cid === ME, place: p.team === st.winner ? 1 : 2, won: p.team === st.winner, score: score(p) })) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }
  function unitKey() {
    const th = S.game ? S.game.th : S.th;
    const r = k => `<tr><td><img alt="" src="${icon(k, 0, 60, th)}"></td><td><b>${esc(K[k].name)}</b><br><small>${esc(K[k].note || '')}</small></td><td>$${K[k].cost}</td><td>${K[k].att}</td><td>${K[k].def}</td><td>${K[k].mv}</td></tr>`;
    overlay(`<div class="sheet"><h2>Unit chart</h2><p>Every unit rolls one die a round: it hits on its attack number or less when attacking, its defence number or less when defending.</p><table><tr><th></th><th>Unit</th><th>Cost</th><th>Att</th><th>Def</th><th>Move</th></tr>${KINDS.map(r).join('')}</table>
      <h3>On the map</h3><ul><li>A gold ring under a stack: yours. A dashed gold ring: it can still move.</li><li>Gold places: where the selected units can go. Red: an attack. Orange: empty enemy land to take.</li><li>★ on a flag: a victory city. Smoke over a city: it is occupied.</li></ul><div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
  }
  // How to play: the three newer options, explained from the theater's own data
  function newRules(T, vo, th) {
    const Pw = T.powers, b = E.board(th); let h = '';
    if (T.signals) {
      const st0 = T.signals.start || {};
      h += `<h3 id="r-signals">Signals: orders and codebreaking ${vo.signals ? '(on)' : '(option, off in this game)'}</h3><ul>
        <li><b>Orders:</b> at the start of your combat move you write your orders on the map: for each attack, a group from where it stands to its target. Add <b>decoys</b> to mislead (the first is free, each more costs ${E.DECOY_COST}). Then seal them.</li>
        <li><b>The intercept:</b> the defender (the enemy power with most at stake) reads a telegram decoded to its codebreaking level. <b>0:</b> the region and roughly how many attacks. <b>1:</b> + where the attacks start. <b>2:</b> + every target except the main blow's, which is listed first and blacked out (█████). <b>3:</b> every target and its size (small, medium, large); decoys look real. <b>4:</b> + the kind of troops (armour, infantry, air, fleet); decoys are flagged "suspect" (and now and then a small real attack too). <b>5:</b> everything, decoys exposed.</li>
        <li><b>The reaction</b> (small): before the battles the defender may <b>reinforce</b> (units from up to 2 of its territories step into a neighbouring territory of its side), <b>scramble</b> fighters into its own land within 2, <b>dig in</b> (one territory: +1 defence in the first round of a battle there) and <b>pull back</b> (everything in one territory steps back into a neighbour).</li>
        <li><b>Then the attack:</b> you make your combat moves as usual. Calling an attack off is free. Attacking a target that wasn't in your orders costs a level of code security: the enemy's codebreakers gain a level (once a turn).</li>
        <li><b>Codebreaking points</b> (3 points make a level, up to 5): <b>1</b> for winning a battle in which the enemy lost a tank, bomber, carrier or battleship, or whenever the enemy retreats from a battle; <b>2</b> for taking a victory city; <b>3</b> for taking a city with an enemy factory (its codebooks); <b>1</b> a turn while you have a <b>codebreakers' hut</b> (buy, $${E.XCOST.hut}, one a side, at your capital; lost if the capital falls).</li>
        <li><b>A new cipher</b> (buy, $${E.XCOST.cipher}): the enemy's level against you drops by 2.</li>
        <li><b>Head starts:</b> ${Pw.map(p => `${esc(p.name)} ${st0[p.key] || 0}`).join(', ')}. The cipher wheels by each power in the top bar show the levels now.</li></ul>`;
    }
    if (T.events) {
      const len = vo.length === 'short' ? E.vic(th, vo).shortRounds : null, a = len ? Math.ceil(len / 3) : T.events.eras[0], z = len ? Math.ceil(2 * len / 3) : T.events.eras[1];
      h += `<h3 id="r-events">Event cards ${vo.events ? '(on)' : '(option, off in this game)'}</h3><ul><li>At the start of each round one card from real history is drawn face up and takes effect at once; a card marked <b>keep</b> waits until its power plays it at the start of one of its turns (in the buy step). Effects last for the round.</li>
        <li><b>Three decks, in order:</b> ${[1, 2, 3].map(k => { const cs = T.events.cards.filter(c => c.deck === k); return `<b>deck ${ROMAN[k]}</b> (${esc(T.events.decks[k - 1].name)}; ${k === 1 ? `rounds 1-${a}` : k === 2 ? `rounds ${a + 1}-${z}` : `round ${z + 1} on`}): ${cs.filter(c => c.side === 'axis').length} Axis cards, ${cs.filter(c => c.side === 'allies').length} Allied`; }).join('; ')}. ${len ? `A short war of ${len} rounds uses its thirds.` : 'A war to the finish uses these eras.'} The top bar shows the deck in play; tap it to see this round's card.</li></ul>`;
    }
    if (T.weather) {
      const W = T.weather;
      h += `<h3 id="r-weather">Weather ${vo.weather ? '(on)' : '(option, off in this game)'}</h3><ul><li>Each round a weather card is drawn for the season (round 1 is ${esc(W.seasons[W.start || 0])}; the seasons turn each round). Some rounds are clear.</li>
        <li>Weather hits a <b>region</b> for the round: <b>no unit may move out of it, and planes may not fly into, out of or through it.</b> Units may still move into it (and stop there), and units in it fight normally if attacked. Attackers caught in it can't retreat out.</li>
        <li>On the map: snow, rain or a storm falls over the region. Regions here: ${Object.keys(W.regions).map(esc).join(', ')}.</li></ul>`;
    }
    return h;
  }
  function rules(focus) {
    const th = S.game ? S.game.th : S.th, T = E.TH.byId[th], len = S.game ? S.game.opts.length : opts.length, vo = S.game ? S.game.opts : opts;
    const o = overlay(`<div class="sheet"><h2>How to play</h2>
      <p class="lnHow"><button class="btn go small" id="rLesson">🎓 Codebreaker school</button> A 3-minute lesson: write orders, crack the enemy's code, read the report, then reinforce or run.</p>
      <p><b>${esc(T.name)}.</b> ${esc(T.blurb)}</p>
      <h3>Winning</h3><p>${victoryText(T, len, vo)}</p>
      ${vo.simul || (!S.game && !opts.turns) ? Help.simRules(vo) + '<p class="mutp">Everything below (units, battles, transports) works the same in both modes. "Take turns" (a setup option) plays one power at a time instead:</p>' : ''}
      <h3>${vo.simul || (!S.game && !opts.turns) ? 'Take turns: a turn' : 'A turn'}</h3><ul><li><b>Buy</b> units with your treasury. They arrive at the end of the turn.</li><li><b>Combat move:</b> move into enemy territory or sea zones with enemy ships. Moving into <b>empty</b> enemy land takes it at once; tanks can drive through empty enemy land and keep going.</li><li><b>Battles</b> are fought in rounds of dice (see below).</li><li><b>Non-combat move:</b> move units that didn't fight into friendly land, and <b>land your planes</b> in land you held all turn (or 2 fighters on a carrier). Planes left with nowhere to land are lost.</li><li><b>Place</b> new units at your factories (as many a turn as the territory is worth); ships go in a sea zone next to a coastal factory.</li><li><b>Collect income:</b> the value of every territory you hold${T.extras.length ? ', plus ' + T.extras.map(x => x.name).join(', ').toLowerCase() : ''}. A power whose capital is taken collects nothing and its treasury goes to the captor.</li></ul>
      <h3>Battles</h3><ul><li><b>Pull back with a coward's roll</b> (both modes, either side): after a round of dice the attacker may pull back, and so may the defender (in Take turns it is asked after the attacker presses on). Roll one die: ${E.RETREAT.need}+ gets away clean (one less if every unit leaving moves 2 or more, one more if outnumbered); miss and the enemy fires once more, free, first. A defender that leaves gives up the place.</li><li>Each round, every attacking unit rolls one die and hits on its attack number or less; every defender hits on its defence number or less. Both sides fire at once.</li><li>Each hit removes one unit, chosen by the side that loses it: <b>cheapest first</b> by default, or choose yourself (menu). A battleship takes 2 hits; it is repaired at the end of its turn.</li><li>After each round the attacker may <b>retreat</b> to where the units came from (troops that landed from the sea can't).</li><li>Anti-aircraft guns fire once at up to 3 attacking planes each, hitting on a 1. Submarines fire first unless the enemy has a destroyer, can't hit planes, and can only be hit by planes when a destroyer is with them.</li><li>Cruisers and battleships bombard the shore once when troops land from their sea zone.</li><li>Land is only taken by land units. Planes alone can't take it.</li></ul>
      <h3>Transports</h3><ul><li>A transport carries 2 land units (at most one that isn't infantry). Troops board by moving from the shore into its sea zone; the transport sails; troops land by moving from the sea zone onto a shore.</li><li>Clear enemy warships out of a sea zone before landing troops from it. Transports can't fight: left alone with enemy warships, they are sunk.</li></ul>
      ${T.extras.length ? `<h3>Special rules</h3><ul>${T.extras.map(x => `<li><b>${esc(x.name)}${x.opt ? ' (optional)' : ''}:</b> ${esc(x.text)}</li>`).join('')}${T.powers.filter(p => p.stay).map(p => `<li><b>${esc(p.name)}</b> buys only ${p.buys.map(k => K[k].many).join(' and ')}, places them in any Chinese land it holds (2 a territory) and never leaves China.</li>`).join('')}</ul>` : ''}
      ${Help.defenceRules(vo)}
      ${newRules(T, vo, th)}
      <h3>Help on screen</h3><ul><li>Tap <b>Why?</b> beside any choice. Each tap gives one short answer, down to how you win.</li><li>The <b>💡 line</b> under the map suggests a next move and says why, with numbers ("Kiev is outnumbered 3 to 1: infantry holds it cheapest"). Tap it to fly there. Turn it off in the ☰ menu.</li><li><b>Before you attack</b>, pick a stack in the combat move: the dock lists every target in reach with your chance to win and the losses to expect.</li><li><b>Enemy plans:</b> dashed arrows in the enemy's colour show what it will most likely attack next turn (worked out by the bots' own planner from what you can see). Hover or tap an enemy stack for its "Next ... turn:" line.</li><li><b>Can't do something?</b> Tap the greyed button or the place anyway: a checklist says what is missing ("✗ $4 of $6", "✗ no land of yours within 1 move after the battle").</li><li><b>Money:</b> income rises from your capital, a note gives the sum and the treasury ticks up. At the start of your turn, <b>While you were away</b> sums up the others' turns.</li><li>Hover or tap any place for its card; press and hold to look without acting.</li></ul>
      <div class="ends" style="justify-content:flex-start"><button class="btn small" id="rTour">Replay the guided tour</button></div>
      <h3>Fair bots</h3><p>Everyone sees the whole board. Bots never see the dice to come or the order of the event deck; their "what if" battles use their own private dice. With Signals on, a bot never sees the other side's sealed orders: it knows only its own intercept, decoded to its level. The tests check that shuffling everything a bot shouldn't know doesn't change its move. Each bot has a secret personality, revealed when the war ends.</p>
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
    o.querySelector('#rLesson').onclick = () => { closeOverlay(o); if (S.lesson) { lnGo(0); return; } if (S.mode === 'online' && S.game) return toast('Leave the online war first (☰ Leave for now): the lesson plays on this device.'); startLesson(); };
    const tb = o.querySelector('#rTour'); tb.onclick = () => { closeOverlay(o); if (S.game) startTour(); else { store.set('if:tour', 'ask'); toast('The tour starts on the first turn of your next war.'); } };
    if (focus) { const h = o.querySelector('#r-' + focus); if (h) setTimeout(() => h.scrollIntoView({ block: 'start' }), 30); }
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (document.querySelector('.overlay')) { const os = document.querySelectorAll('.overlay'); closeOverlay(os[os.length - 1]); } else if (S.sel != null) { clearSel(); refresh(); } } });
  window.__if = { S, E, Help, Tell: Tl, whyOpen, ME, commit, refresh, onTap, lesson: { start: () => startLesson(), ids: () => LSTEPS.map(q => q.id), cur: () => S.lesson && { seen: (S.lesson.seen || []).slice(), i: S.lesson.i, id: LSTEPS[S.lesson.i].id, hi: S.lesson.hiNow, branch: S.lesson.branch, tried: Object.assign({}, S.lesson.tried), v: S.lesson.v } }, stages: { STAGES, stageAll, stageCtx, stageGo, actionsFor, actOK, staged, draftFor: (st, seat, k) => draftFor(st, seat, k), myWait: st => myWait(st) }, explainArrow, arrowText, uiFor: st => uiFor(st), onState, startTour, endTour, showCard, hideCard, renderDock, myPw: () => myPw(), get R() { return R; }, startLocal, dests: () => S.game ? dests(S.game.sr ? simView(S.game) : S.game) : [], canAct, showEventCard, situation, openTelegram, actorPw,
    simView: () => S.game ? (S.game.sr ? simView(S.game) : S.game) : null, uiFor: () => S.game ? uiFor(S.game) : null };
})();
