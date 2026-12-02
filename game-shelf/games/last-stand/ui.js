/* Last Stand: 1999 — title and setup, online rooms, the orders dock for every step, the pass-the-device curtain,
 * bots, the results screen and the Game Shelf result report. */
(function () {
  'use strict';
  const LS = window.LS, Help = window.LSHelp, Snd = window.LSSound, Net = window.GameNet, RND = window.LSRender, ART = window.LSArt;
  const N = LS.N, NT = LS.NT, KINDS = LS.KINDS, KIND = LS.KIND, POW = LS.POWERS, tot = LS.tot, Z = LS.Z;
  const GAME_ID = 'last-stand';
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };
  const icons = {}; const icon = (kind, pw, size) => { const k = kind + pw + (size || 60); return icons[k] || (icons[k] = RND.icon(kind, pw, size || 60)); };
  const STEP_NAME = { land: 'Land', reinforce: 'Reinforce', move: 'Move', laser: 'Lasers', battle: 'Battle', advance: 'Advance' };

  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, game: null, room: null, doc: null, viewer: null, sel: null, selU: null, landK: null, laserFrom: null, atkAt: null, atkU: null, skipTower: null,
    acting: false, botT: null, overShown: false, reported: false, lastTurnKey: null, curtainOK: null, hover: -1, bv: null, lastPlayers: null, fastBots: store.get('ls:fast', false), paused: false, pauseShown: false,
    // the game explains itself: the counters as shown, the "while you were away" buffer, the toasts of resource flows, the tour
    hud: { cities: null, lasers: null, hand: null }, handShown: null, seenSeq: 0, seenGid: null, awayBuf: [], away: null, awayClosed: false, flowLog: [], tour: null, tourAsked: null, lookAt: null, cache: {} };
  const prof = Object.assign({ name: '' }, store.get('arcade:profile', {}));
  const myName = () => (prof.name || 'Commander').slice(0, 14);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');

  // ================= TITLE =================
  $('#myName').value = prof.name || '';
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name })); });
  $('#myName').addEventListener('change', () => { if (S.room && S.doc && S.doc.status === 'lobby') S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; s.name = myName(); }); });
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); ['bots', 'pass', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== b.dataset.mode)); });
  const OPTS = [
    ['hand', 'Secret hand', 'The US keeps up to 4 cards hidden and plays them when it likes. Off: play them at once.'],
    ['supply', 'Supply lines', 'Invader units cut off from their zones surrender (classic).'],
    ['turnLimit', 'Ten-round war', 'America wins by holding out 10 rounds. Off: fight to the finish.'],
    ['shortLasers', 'Short-range lasers', 'Towers only reach 3 territories away. Off: anywhere (classic).']
  ];
  const opts = Object.assign({ hand: true, supply: true, turnLimit: 10, shortLasers: false }, store.get('ls:opts', {}));
  function renderOpts() {
    const box = $('#optPick'); box.innerHTML = '';
    for (const [k, name, sub] of OPTS) {
      const on = k === 'turnLimit' ? !!opts.turnLimit : !!opts[k];
      const b = el('button', 'opt', `<i></i><span>${name}<small>${sub}</small></span>`); b.setAttribute('aria-pressed', on);
      b.onclick = () => { if (k === 'turnLimit') opts.turnLimit = opts.turnLimit ? 0 : 10; else opts[k] = !opts[k]; store.set('ls:opts', opts); renderOpts(); };
      box.appendChild(b);
    }
  }
  renderOpts();
  // bots get a neutral commander's name; their personality stays secret until the war ends
  const GENERALS = ['Gen. Kessler', 'Gen. Varga', 'Adm. Sato', 'Gen. Duarte', 'Col. Brandt', 'Gen. Hollis', 'Adm. Reyes', 'Gen. Okafor', 'Col. Whitaker', 'Gen. Lindqvist', 'Gen. Moreau', 'Adm. Tanaka', 'Gen. Albright', 'Col. Navarro'];
  const genNames = (k, taken) => { const pool = GENERALS.filter(n => !taken.includes(n)); const out = []; while (out.length < k && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); return out; };
  // which powers each seat commands, by player count (seat 0 is always the USA)
  const ctrlFor = n => n === 2 ? [0, 1, 1, 1] : n === 3 ? [0, 1, 2, 1] : [0, 1, 2, 3];
  const powersOf = (n, i) => [0, 1, 2, 3].filter(pw => ctrlFor(n)[pw] === i);
  const dots = pws => `<span class="dots">${pws.map(pw => `<i style="--c:${POW[pw].hex}"></i>`).join('')}</span>`;
  const roleName = pws => pws.length === 3 ? 'All three invaders' : pws.map(pw => POW[pw].name).join(' + ');

  let side = store.get('ls:side', 'us'), nInv = store.get('ls:inv', 3);
  function renderBots() {
    const sp = $('#sidePick'); sp.innerHTML = '';
    for (const [k, t, sub] of [['us', 'Defend America', 'Hold the cities with towers and partisans.'], ['inv', 'Lead the invasion', 'Take 18 cities before time runs out.']]) {
      const b = el('button', 'side', `<b>${t}</b><small>${sub}</small>`); b.setAttribute('aria-pressed', side === k); b.onclick = () => { side = k; store.set('ls:side', k); renderBots(); }; sp.appendChild(b);
    }
    const box = $('#invCount'); box.innerHTML = '';
    for (let n = 1; n <= 3; n++) { const b = el('button', 'btn small', n === 1 ? '1 (all three)' : String(n)); b.setAttribute('aria-pressed', n === nInv); b.onclick = () => { nInv = n; store.set('ls:inv', n); renderBots(); }; box.appendChild(b); }
    const list = $('#rivalList'); list.innerHTML = ''; const n = nInv + 1;
    for (let i = 0; i < n; i++) {
      const pws = powersOf(n, i), you = side === 'us' ? i === 0 : i === 1;
      const r = el('div', 'seat', `${dots(pws)}<div class="nm">${you ? esc(myName()) + ' (you)' : 'A bot general'}<small>${roleName(pws)}${you ? '' : ' · a secret personality, revealed when the war ends'}</small></div>`);
      r.style.setProperty('--c', POW[pws[0]].hex); list.appendChild(r);
    }
  }
  renderBots();
  $('#startBots').onclick = () => {
    if (Saves.loadLocal()) return confirmSheet('Start a new war?', 'You have a saved game on this device. A new one replaces it.', 'Start new', go); go();
    function go() {
    const n = nInv + 1, names = genNames(n, []); const players = [];
    for (let i = 0; i < n; i++) { const you = side === 'us' ? i === 0 : i === 1; players.push(you ? { name: myName() } : { name: names[i], bot: true }); }
    startLocal(players);
    }
  };

  // one device
  let seats = store.get('ls:seats', null) || [{ name: myName(), bot: false }, { name: 'Player 2', bot: false }];
  function renderSeats() {
    const box = $('#passSeats'); box.innerHTML = ''; const n = seats.length;
    seats.forEach((s, i) => {
      const pws = powersOf(n, i);
      const r = el('div', 'seat', `${dots(pws)}<div class="nm"><input value="${esc(s.name)}" maxlength="14" aria-label="Player name"><small>${roleName(pws)}</small></div><button class="btn small" data-t>${s.bot ? 'Bot' : 'Person'}</button>${i > 1 ? '<button class="btn small" data-x aria-label="Remove">✕</button>' : ''}`);
      r.style.setProperty('--c', POW[pws[0]].hex);
      r.querySelector('input').oninput = e => { s.name = e.target.value; store.set('ls:seats', seats); };
      r.querySelector('[data-t]').onclick = () => { s.bot = !s.bot; s.name = s.bot ? genNames(1, seats.map(q => q.name))[0] : 'Player ' + (i + 1); store.set('ls:seats', seats); renderSeats(); };
      const x = r.querySelector('[data-x]'); if (x) x.onclick = () => { seats.splice(i, 1); store.set('ls:seats', seats); renderSeats(); };
      box.appendChild(r);
    });
    $('#passAdd').disabled = seats.length >= 4;
  }
  $('#passAdd').onclick = () => { seats.push({ name: 'Player ' + (seats.length + 1), bot: false }); store.set('ls:seats', seats); renderSeats(); };
  $('#startPass').onclick = () => {
    if (seats.every(s => s.bot)) return toast('At least one commander needs to be a person.');
    if (Saves.loadLocal()) return confirmSheet('Start a new war?', 'You have a saved game on this device. A new one replaces it.', 'Start new', () => startLocal(seats.map((s, i) => ({ name: s.name.trim() || 'Player ' + (i + 1), bot: s.bot }))));
    startLocal(seats.map((s, i) => ({ name: s.name.trim() || 'Player ' + (i + 1), bot: s.bot })));
  };
  renderSeats();

  $('#netLabel').innerHTML = adapter.petWorld ? 'Playing inside <b>Pet World</b>.' : adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, rooms only work between tabs in this browser.' : '';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  $('#rulesBtn').onclick = () => rules();
  $('#keyBtn').onclick = () => unitKey();

  // ---- online rooms ----
  // ---- saved games and rooms to come back to (save.js); the Continue card replaces the old "Rejoin room" button ----
  const Saves = window.GameSave;
  // who an online game is waiting on, for "your turn" alerts (save.js writes it into the room as doc.waitOn)
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase === 'over') return []; if (st.phase !== 'play') return []; const p = st.players[st.ctrl[st.turn]]; return p && !p.bot ? [p.cid] : []; };
  const cont = Saves.mountContinue(document.querySelector('#title .panel'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.tabs [data-mode=online]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { document.querySelector('.tabs [data-mode=online]').click(); $('#joinCode').value = qs.toUpperCase(); }
  if (adapter.petWorld) { document.querySelector('.tabs [data-mode=online]').click(); $('#createRoom').textContent = 'Start a game at home'; $('#joinCode').value = 'HOME'; }
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = adapter.petWorld ? 'HOME' : Net.newCode();
      const room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0 && !(adapter.petWorld && d.status !== 'play')) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, options: Object.assign({}, opts), seats: [{ cid: ME, name: myName(), bot: false }] }); });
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
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That war has already begun.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= 4) return false; if (d.seats.some(s => s.cid === ME)) return; d.seats.push({ cid: ME, name: myName(), bot: false }); });
      if (!ok) { room.stop(); return toast('That room is full or already playing.'); }
    }
    enterRoom(room);
  }
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; store.set('ls:lastRoom', { code: room.code, at: Date.now() }); room.start(1000); onDoc(room.doc); }
  $('#addBot').onclick = () => S.room.edit(d => { if (d.seats.length >= 4 || d.status !== 'lobby') return false; d.seats.push({ cid: 'bot-' + d.seats.length + '-' + Math.random().toString(36).slice(2, 5), name: genNames(1, d.seats.map(q => q.name))[0], bot: true }); });
  $('#rotateRoles').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME || d.seats.length < 2) return false; d.seats.push(d.seats.shift()); });
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null; store.set('ls:lastRoom', null);
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME || d.seats.length < 2) return false; d.status = 'play'; d.open = false; d.options = Object.assign({}, opts); d.game = LS.newGame({ players: d.seats.map(s => ({ name: s.name, bot: s.bot, cid: s.cid })), options: d.options }); });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = ''; const host = doc.host === ME, n = doc.seats.length;
    doc.seats.forEach((s, i) => {
      const pws = powersOf(Math.max(2, n), i);
      const r = el('div', 'seat', `${dots(pws)}<div class="nm">${esc(s.name)}<small>${n < 2 ? 'Waiting for a rival' : roleName(pws)}${s.bot ? ' · secret personality' : ''}${s.cid === doc.host ? ' · host' : ''}${s.cid === ME ? ' · you' : ''}</small></div>${s.bot && host ? '<button class="btn small" data-x aria-label="Remove bot">✕</button>' : ''}`);
      r.style.setProperty('--c', POW[pws[0]].hex);
      const x = r.querySelector('[data-x]'); if (x) x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.cid !== s.cid); });
      box.appendChild(r);
    });
    for (let i = n; i < 4; i++) box.appendChild(el('div', 'seat', '<div class="nm" style="color:var(--mut);padding:8px 0">Open seat</div>'));
    ['startOnline', 'addBot', 'rotateRoles'].forEach(id => $('#' + id).classList.toggle('hidden', !host));
    $('#startOnline').disabled = n < 2;
    $('#lobbyNote').textContent = host ? 'The first seat defends America; the rest share the invaders. Swap sides to rotate the seats. Add bots or wait for friends, then start.' : 'Waiting for the host to start the war.';
  }
  function onDoc(doc) {
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); return leaveRoom(); }
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) showTitle(); if (!doc.seats.some(s => s.cid === ME)) { S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; } return renderLobby(doc); }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That war has already begun.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) showGame();
      if (!S.game || doc.game.v !== S.game.v || doc.game.gid !== S.game.gid) { if (S.game && doc.game.gid !== S.game.gid) { S.overShown = false; S.reported = false; } S.game = doc.game; onState(); }
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online war', detail: saveDetail(doc.game) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }
  // An online pause is part of the room: every screen shows it and nobody moves until someone resumes.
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
  const saveDetail = st => `round ${st.round}${st.opts.turnLimit ? ' of ' + st.opts.turnLimit : ''} · ${POW[st.turn].name}`;
  function pause() {
    const st = S.game; if (!st || st.phase === 'over') return;
    if (S.mode === 'online') { S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); if (R) R.freeze(true); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your war is saved on this device. Leave now and pick it up later from Continue on the start screen.',
      resume: () => { S.paused = false; if (R) R.freeze(false); refresh(); scheduleBot(); maybeCurtain(); },
      quit: () => { S.paused = false; if (R) R.freeze(false); S.game = null; showTitle(); }, quitLabel: 'Save and quit' });
  }
  $('#pauseBtn').onclick = () => pause();
  // the save holds the whole state; with people sharing a device the US hand stays behind the curtain on resume, as in play
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    if (st.phase === 'over') return Saves.clearLocal();
    const bots = st.players.filter(p => p.bot).length;
    Saves.saveLocal({ v: 1, game: st, lastPlayers: S.lastPlayers }, { label: humansHere(st).length > 1 ? 'One-device war' : 'War vs ' + (bots === 1 ? 'a bot' : bots + ' bots'), detail: saveDetail(st) });
  }
  function resumeLocal(p) {
    if (!p || !p.game) return;
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } Saves.closePause(); closeOverlay();
    S.mode = 'local'; S.doc = null; S.paused = false; S.pauseShown = false; S.overShown = false; S.reported = false; S.lastTurnKey = null; S.curtainOK = null; S.viewer = null; S.bv = null; clearSel();
    S.lastPlayers = p.lastPlayers; S.game = p.game;
    if (R) { R.freeze(false); R.setState(Object.assign({}, p.game, { gid: -1 }), [], {}); } // a fresh start for the renderer: nothing old replays
    showGame(); onState(); toast('Welcome back. Your war is just as you left it.');
  }

  // ---- title: searchlights and a laser tower over a city at night ----
  let titleRAF = null;
  function startTitle() {
    const cv = $('#titleCanvas'), c = cv.getContext('2d'), t0 = performance.now();
    const B = Array.from({ length: 40 }, (_, i) => ({ x: ART.hash(i, 1), w: 0.025 + ART.hash(i, 2) * 0.05, h: 0.08 + ART.hash(i, 3) * 0.22 }));
    function fr(now) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = (now - t0) / 1000;
      const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#04070e'); sky.addColorStop(0.6, '#10203a'); sky.addColorStop(0.82, '#3a2a40'); sky.addColorStop(1, '#0a0c12');
      c.fillStyle = sky; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + 0.5 * ART.hash(i, 9)})`; c.fillRect(ART.hash(i, 5) * w, ART.hash(i, 6) * h * 0.6, 1.4, 1.4); }
      // searchlights
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const bx = w * (0.2 + i * 0.3), a = -Math.PI / 2 + Math.sin(t * 0.4 + i * 2) * 0.55; const g = c.createLinearGradient(bx, h * 0.86, bx + Math.cos(a) * h, h * 0.86 + Math.sin(a) * h); g.addColorStop(0, 'rgba(200,220,255,.22)'); g.addColorStop(1, 'rgba(200,220,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(bx, h * 0.86); c.lineTo(bx + Math.cos(a - 0.05) * h * 1.2, h * 0.86 + Math.sin(a - 0.05) * h * 1.2); c.lineTo(bx + Math.cos(a + 0.05) * h * 1.2, h * 0.86 + Math.sin(a + 0.05) * h * 1.2); c.fill(); }
      c.restore();
      // the skyline
      const gy = h * 0.86;
      for (const b of B) { const x = b.x * w, bw = b.w * w, bh = b.h * h; c.fillStyle = '#0c1320'; c.fillRect(x, gy - bh, bw, bh); c.fillStyle = 'rgba(255,214,120,.55)'; for (let yy = gy - bh + 6; yy < gy - 4; yy += 9) for (let xx = x + 3; xx < x + bw - 3; xx += 7) if (ART.hash(xx | 0, yy | 0) < 0.35) c.fillRect(xx, yy, 2.5, 3.5); }
      c.fillStyle = '#05080e'; c.fillRect(0, gy, w, h - gy);
      // a laser tower firing at a passing bomber
      const tx = w * 0.82, tt = (t % 6) / 6, bx = -0.2 * w + tt * 1.4 * w, by = h * 0.22 + Math.sin(t) * 6;
      c.fillStyle = '#c3cad6'; c.beginPath(); c.moveTo(tx - 7, gy); c.lineTo(tx - 3, gy - h * 0.3); c.lineTo(tx + 3, gy - h * 0.3); c.lineTo(tx + 7, gy); c.fill();
      const glow = c.createRadialGradient(tx, gy - h * 0.31, 1, tx, gy - h * 0.31, 22); glow.addColorStop(0, 'rgba(220,255,255,1)'); glow.addColorStop(1, 'rgba(90,230,255,0)'); c.fillStyle = glow; c.beginPath(); c.arc(tx, gy - h * 0.31, 22, 0, Math.PI * 2); c.fill();
      const s = ART.sprite('b', '#c8323a'), k = Math.min(1.8, h / 380);
      c.drawImage(s.cv, bx - s.ax * k, by + 44 * k - s.ay * k, s.w * k, s.h * k);
      const hs = ART.sprite('h', '#8a4fc8'); c.drawImage(hs.cv, w * 1.1 - tt * 1.3 * w - hs.ax * k * 0.8, h * 0.42 - hs.ay * k * 0.8, hs.w * k * 0.8, hs.h * k * 0.8);
      if (tt > 0.5 && tt < 0.58) { c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(140,240,255,.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(tx, gy - h * 0.31); c.lineTo(bx, by); c.stroke(); c.restore(); }
      titleRAF = requestAnimationFrame(fr);
    }
    cancelAnimationFrame(titleRAF); titleRAF = requestAnimationFrame(fr);
  }
  const stopTitle = () => cancelAnimationFrame(titleRAF);
  startTitle();

  // ================= GAME =================
  let R = null;
  function startLocal(players) {
    Snd.unlock(); S.mode = 'local'; S.room = null; S.overShown = false; S.reported = false; S.lastTurnKey = null; S.curtainOK = null; S.viewer = null; S.lastPlayers = players;
    S.paused = false; S.game = LS.newGame({ players, options: Object.assign({}, opts) }); saveLocal(); showGame(); onState();
  }
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); stopTitle();
    if (!R) R = RND.Renderer($('#cv'), {
      onTap, hover: onHover, idle: () => { S.bv = null; S.seqText = ''; S.handShown = null; refresh(); scheduleBot(); maybeCurtain(); if (S.autoFire === S.lastTurnKey && canAct() && S.game.step === 'laser') setTimeout(autoFire, 120); }, sound: k => Snd[k] && Snd[k](), fastBots: () => S.fastBots,
      // with several people on this device everyone watches every move, so nobody's moves are "already known"
      watchAll: () => S.mode === 'local' && !!S.game && humansHere(S.game).length > 1,
      seq: info => { S.seqText = info.text || ''; if (Array.isArray(window.__lsSeqLog)) window.__lsSeqLog.push(Object.assign({ t: Math.round(performance.now()) }, info)); const c = document.getElementById('seqCap'); if (c) c.textContent = S.seqText; },
      battle: (f, stage) => { S.bv = { f, stage }; renderDock(); if (stage >= 1) Snd.dice(); }, begin: kind => { if (kind !== 'battle' && S.bv) { S.bv = null; renderDock(); } },
      turn: f => turnBanner(f), wave: f => { if (!mineSeat(S.game.ctrl[f.pw])) banner(`${POW[f.pw].name} lands`, `${tot(f.u)} fresh units arrive from ${POW[f.pw].from}.`, POW[f.pw].hex); flowBeat(f); },
      flow: f => flowBeat(f),
      card: f => { const c = LS.CARDS[f.card]; banner('📻 ' + c.title, c.text, POW[0].hex); },
      round: f => banner(`Round ${f.round}`, S.game.opts.turnLimit ? `${S.game.opts.turnLimit - f.round + 1} rounds left for the invaders.` : 'The war goes on.'),
      laser: () => {}, draw: f => { S.handShown = null; flowBeat(f); }, over: () => {}
    });
    else R.resize();
    setTimeout(() => R && R.overview(), 30);
  }
  function showTitle() { clearTimeout(S.botT); Saves.closePause(); closeOverlay(); $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); startTitle(); renderBots(); cont.render(); }
  $('#zoomIn').onclick = () => R.zoom(1.3); $('#zoomOut').onclick = () => R.zoom(1 / 1.3); $('#fitBtn').onclick = () => R.overview();
  $('#menuBtn').onclick = () => menu();

  const seatOf = pw => S.game.ctrl[pw];
  const mineSeat = i => i != null && S.game.players[i] && (S.mode === 'local' ? !S.game.players[i].bot : S.game.players[i].cid === ME);
  const humansHere = st => st.players.filter(p => mineSeat(p.id));
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);
  function viewerSeat() {
    const st = S.game; if (!st) return null;
    if (S.mode === 'online') { const i = st.players.findIndex(p => p.cid === ME); return i < 0 ? null : i; }
    const a = seatOf(st.turn); if (!st.players[a].bot) return a;
    if (S.viewer != null && !st.players[S.viewer].bot) return S.viewer;
    return humansHere(st)[0].id;
  }
  // a curtain goes up between people on one device when the US hand is secret
  const needCurtain = () => { const st = S.game; return S.mode === 'local' && st && st.phase !== 'over' && humansHere(st).length > 1 && st.opts.hand && !st.players[0].bot; };
  const shown = () => (needCurtain() && S.curtainOK !== S.viewer ? null : S.viewer);
  const viewPowers = () => { const v = shown(); return v == null ? [] : S.game.players[v].powers; };
  const canAct = () => { const st = S.game; return st && st.phase === 'play' && !pausedNow() && seatOf(st.turn) === S.viewer && mineSeat(S.viewer) && shown() === S.viewer && !S.acting && R && !R.busy(); };
  const usView = () => viewPowers().includes(0);

  function scheduleBot() {
    clearTimeout(S.botT); const st = S.game; if (!st || st.phase !== 'play') return;
    const p = st.players[seatOf(st.turn)]; if (!p.bot) return;
    let driver = isHost(); if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 8000) { const h = st.players.find(q => !q.bot && q.cid); driver = h && h.cid === ME; }
    if (!driver || pausedNow()) return;
    S.botT = setTimeout(() => { if (S.game !== st || pausedNow()) return; if (R.busy()) return scheduleBot(); const a = LS.botAction(st, st.turn); if (a) commit(st.turn, a, true); }, S.mode === 'local' ? (S.fastBots ? 60 : 160) : 420);
  }
  async function commit(pw, act, isBot) {
    if (S.acting && !isBot) return; const st = S.game;
    if (pausedNow()) { if (!isBot) toast('The war is paused.'); return; }
    const err = LS.check(st, pw, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return; }
    if (!isBot) { Snd.pick(); if (S.away && !S.awayClosed) S.awayClosed = true; } // the summary was for the start of the turn: your first order puts it away
    if (S.mode === 'local') { S.game = LS.apply(st, pw, act); saveLocal(); return onState(); }
    S.acting = !isBot; const gid = st.gid;
    try {
      const ok = await S.room.edit(d => { if (d.paused || !d.game || d.game.gid !== gid || LS.check(d.game, pw, act)) return false; d.game = LS.apply(d.game, pw, act); });
      if (!ok && !isBot) toast('That didn\'t go through. Try again.');
    } finally { S.acting = false; refresh(); }
  }

  function onState() {
    const st = S.game, prev = S.viewer;
    S.viewer = viewerSeat();
    if (prev !== S.viewer) clearSel();
    const tk = st.gid + ':' + st.round + ':' + st.turn + ':' + st.step;
    if (tk !== S.lastTurnKey) { S.lastTurnKey = tk; clearSel(); }
    // drop a selection that no longer makes sense
    if (S.sel != null && (st.own[S.sel] !== st.turn || !tot(LS.free(st, S.sel)))) { S.sel = null; S.selU = null; }
    if (S.atkAt != null && (st.attacked[S.atkAt] || !tot(st.n[S.atkAt]))) { S.atkAt = null; S.atkU = null; }
    trackAway(st);
    refresh();
    scheduleBot();
    maybeCurtain();
  }
  function clearSel() { S.sel = null; S.selU = null; S.atkAt = null; S.atkU = null; S.laserFrom = null; }
  function maybeCurtain() {
    const st = S.game; if (!st || !needCurtain() || S.curtainOK === S.viewer || (R && R.busy()) || document.querySelector('.overlay.curtain')) return;
    const p = st.players[S.viewer], col = POW[p.powers[0]].hex;
    const o = overlay(`<div class="sheet" style="text-align:center;border-color:${col}"><div style="margin-bottom:8px">${dots(p.powers)}</div><h2 style="color:${col}">Pass to ${esc(p.name)}</h2><p>${esc(roleName(p.powers))}. ${p.powers.includes(0) ? 'Your secret cards are next. Everyone else, look away.' : 'Your orders are next.'}</p><div class="ends" style="justify-content:center"><button class="btn go" id="cOK">I'm ${esc(p.name)}: show me</button></div></div>`, true);
    o.classList.add('curtain');
    o.querySelector('#cOK').onclick = () => { S.curtainOK = S.viewer; closeOverlay(o); Snd.turn(); refresh(); };
  }

  // ---------- what the board highlights ----------
  function sources(st, pw) { const out = []; for (let x = 0; x < N.length; x++) if (st.own[x] === pw && tot(LS.free(st, x)) && LS.reach(st, pw, x, defaultSel(st, x)).size) out.push(x); return out; }
  function defaultSel(st, x) {
    const f = LS.free(st, x), u = Z();
    if (st.step === 'move') { u.m = f.m; u.t = f.t; u.h = f.h; u.b = f.b; u.i = Math.min(f.i, f.m); u.p = Math.min(f.p, f.m - u.i); if (!tot(u)) return u; }
    else Object.assign(u, f);
    return u;
  }
  function battleTargets(st, pw) { const out = []; for (let x = 0; x < NT; x++) if (!st.attacked[x] && LS.enemies(pw, st.own[x]) && tot(st.n[x]) && tot(LS.attackPool(st, pw, x))) out.push(x); return out; }
  function towersReady(st) { return N.filter(n => st.laser[n.id] && st.own[n.id] === 0 && !st.fired[n.id] && LS.laserTargets(st, n.id).length).map(n => n.id); }
  const towerOK = st => !st.laserBuilt && st.lasersLeft > 0 && S.skipTower !== S.lastTurnKey && N.some(n => n.city && st.own[n.id] === 0 && !st.laser[n.id]);
  function uiFor(st) {
    const ui = { hover: S.hover >= 0 ? S.hover : null };
    if (S.bv && R && R.busy()) ui.battleAt = S.bv.f.at;
    const look = S.hover >= 0 ? S.hover : S.lookAt;
    if (look != null && st.phase === 'play' && S.viewer != null && shown() === S.viewer && quiet()) { const I = Help.intentsAt(myIntents(), look).filter(i => i.at != null); if (I.length) ui.intents = I; }
    if (!canAct()) return ui;
    const pw = st.turn, sp = st.step;
    if (sp === 'land') { ui.marks = N.filter(n => n.zone && n.power === pw && tot(st.n[n.id]) < LS.STACK).map(n => n.id); }
    else if (sp === 'reinforce') {
      if (st.pending) ui.marks = LS.cardTargets(st, LS.cardArea(st.pending.card));
      else if (towerOK(st)) { ui.marks = N.filter(n => n.city && st.own[n.id] === 0 && !st.laser[n.id]).map(n => n.id); ui.markRGB = '120,230,255'; }
    } else if (sp === 'move' || sp === 'advance') {
      if (S.sel != null && S.selU && tot(S.selU)) { ui.sel = S.sel; ui.dests = [...LS.reach(st, pw, S.sel, S.selU).entries()].map(([to, r]) => ({ to, enter: r.enter })); }
      else ui.sources = sources(st, pw);
    } else if (sp === 'laser') {
      const ready = towersReady(st); if (S.laserFrom == null || !ready.includes(S.laserFrom)) S.laserFrom = ready[0] != null ? ready[0] : null;
      if (S.laserFrom != null) { ui.sel = S.laserFrom; ui.marks = LS.laserTargets(st, S.laserFrom); ui.markRGB = '120,230,255'; ui.sources = ready.filter(x => x !== S.laserFrom); }
    } else if (sp === 'battle') {
      if (S.atkAt != null) { ui.sel = S.atkAt; ui.targets = [S.atkAt]; ui.sources = N[S.atkAt].adj.filter(y => st.own[y] === pw && tot(LS.unspent(st, y))); }
      else ui.targets = battleTargets(st, pw);
    }
    return ui;
  }
  function refresh() {
    const st = S.game; if (!st || !R) return;
    S.viewer = viewerSeat();
    R.setState(st, viewPowers(), uiFor(st));
    if (S.skipTurn && S.skipTurn === turnTok(st) && R.busy()) R.skip(true); // Skip was pressed: the rest of this turn plays through
    renderHUD(); renderDock(); renderLog(); maybeTour();
    if (st.phase === 'over' && !S.overShown && !R.busy()) { S.overShown = true; setTimeout(gameOver, 900); }
  }

  // ---------- the status strip ----------
  function renderHUD() {
    const st = S.game, lim = st.opts.turnLimit;
    $('#round').textContent = lim ? `${st.round}/${lim}` : String(st.round);
    $('#roundLbl').textContent = 'Round';
    // the counters follow the map on screen (R.visOwn), so they change when the beat that changes them plays
    const own = (R && R.visOwn && R.visOwn()) || st.own, las = (R && R.visLaser && R.visLaser()) || st.laser;
    const c = own.reduce((s, o, x) => s + (x < NT && N[x].city && LS.isInv(o) ? 1 : 0), 0);
    tick('cities', c, v => { $('#cities').textContent = `${v}/${LS.CITY_GOAL}`; $('#meter').style.width = Math.min(100, v / LS.CITY_GOAL * 100) + '%'; }, $('#citiesBox'));
    tick('lasers', las.reduce((s, l, x) => s + (l && own[x] === 0 ? 1 : 0), 0), v => { $('#lasers').innerHTML = `<span style="color:#1aa6c8">◆</span> ${v}`; }, $('#lasers'));
    if (S.handShown == null || !(R && R.busy())) S.handShown = st.hand.length;
    tick('hand', S.handShown, v => { $('#handN').textContent = `📻${v}`; }, $('#handN'));
    const who = $('#who'); who.innerHTML = '';
    for (const pw of [1, 2, 3, 0]) {
      const p = st.players[seatOf(pw)], here = LS.onBoard(st, pw), cities = LS.citiesOf(st, pw);
      const ch = el('button', 'chip' + (pw === st.turn && st.phase === 'play' ? ' turn' : '') + (pw !== 0 && !LS.alive(st, pw) ? ' out' : ''), `<i></i><span>${esc(POW[pw].short)}</span><small>${cities}🏙 ${here}⚔</small>`);
      ch.style.setProperty('--c', POW[pw].hex);
      ch.title = `${POW[pw].name}, commanded by ${p.name}${mineSeat(p.id) && S.mode === 'online' ? ' (you)' : ''}: ${cities} cities, ${here} units on the map${pw !== 0 ? `, ${tot(st.reserve[pw])} in reserve` : `, ${st.hand.length} card${st.hand.length === 1 ? '' : 's'} in hand`}.`;
      ch.onclick = () => toast(ch.title);
      who.appendChild(ch);
    }
  }
  // a counter moves to its new value with a pulse (and counts through the numbers between)
  function tick(key, to, show, box) {
    const from = S.hud[key]; S.hud[key] = to;
    if (from == null || from === to || !box) { show(to); return; }
    const t0 = performance.now(), dur = 700 * Math.max(0.2, window.LS_TEST_SPEED || 1);
    box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump'); setTimeout(() => box.classList.remove('bump'), 1100);
    const fr = now => { if (S.hud[key] !== to) return; const k = Math.min(1, (now - t0) / dur); show(Math.round(from + (to - from) * k)); if (k < 1) requestAnimationFrame(fr); };
    requestAnimationFrame(fr); show(from);
  }
  function renderLog() {
    const st = S.game, lg = $('#log'); if (!lg || getComputedStyle($('#side')).display === 'none') return;
    if (R && R.busy() && R.watching() && lg.childElementCount) return; // another player's action is still playing out: its log line waits, so it doesn't give the result away
    lg.innerHTML = '';
    st.log.slice().reverse().slice(0, 70).forEach(l => { const d = el('div', l.big ? 'big' : '', esc(l.t)); if (l.who != null) d.style.setProperty('--c', POW[l.who].hex); lg.appendChild(d); });
  }

  // ---------- the orders dock ----------
  const turnTok = st => st.gid + ':' + st.round + ':' + st.turn;
  // while another player's actions play out: a Skip button (a tap on the map skips one step)
  const skipRow = () => row([el('span', 'grow'), btn('Skip ▸▸', 'small skip', () => { S.skipTurn = turnTok(S.game); R.skip(true); })]);
  const btn = (text, cls, fn, disabled) => { const b = el('button', 'btn ' + (cls || ''), text); b.onclick = fn; if (disabled) b.disabled = true; return b; };
  const row = items => { const r = el('div', 'acts'); items.forEach(x => r.appendChild(x)); return r; };
  const unitsHTML = (u, pw, size) => KINDS.filter(k => u[k] > 0).map(k => `<span><img alt="${KIND[k].one}" src="${icon(k, pw, size || 44)}">${u[k]}</span>`).join('') || '<small>none</small>';
  const stepTag = (st, pw) => `<span class="step" style="--c:${POW[pw].hex}">${STEP_NAME[st.step] || ''}</span>`;
  function renderDock() { renderDock0(); renderAway(); renderCoach(); tourHi(); }
  function renderDock0() {
    const st = S.game; if (!st) return;
    const hint = $('#hint'), panel = $('#panel'); panel.innerHTML = '';
    if (S.bv && R && R.busy()) return battlePanel(st, S.bv, hint, panel);
    if (st.phase === 'over') { hint.innerHTML = `<b>${st.winner === 'us' ? 'America holds.' : 'America has fallen.'}</b> ${esc(st.reason)}`; panel.appendChild(row([el('span', 'grow'), btn('Results', 'go small', gameOver)])); return; }
    const pw = st.turn, p = st.players[seatOf(pw)];
    if (!canAct()) {
      if (R && R.busy()) { hint.innerHTML = `${stepTag(st, pw)}<span id="seqCap">${S.seqText ? esc(S.seqText) : `<b>${esc(POW[pw].name)}</b>${p.bot ? '' : ' · ' + esc(p.name)}`}</span>`; if (R.watching()) panel.appendChild(skipRow()); }
      else if (needCurtain() && shown() == null) hint.innerHTML = 'Pass the device.';
      else hint.innerHTML = `${stepTag(st, pw)}${p.bot ? `<b>${esc(p.name)}</b> commands the ${esc(POW[pw].name)}.` : `Waiting for <b>${esc(p.name)}</b> (${esc(POW[pw].name)}).`}`;
      if (usView() && st.hand.length) panel.appendChild(handRow(st, false));
      return;
    }
    const sp = st.step;
    if (sp === 'land') return landDock(st, pw, hint, panel);
    if (sp === 'reinforce') return reinforceDock(st, hint, panel);
    if (sp === 'move' || sp === 'advance') return moveDock(st, pw, hint, panel);
    if (sp === 'laser') return laserDock(st, hint, panel);
    if (sp === 'battle') return battleDock(st, pw, hint, panel);
  }
  function landDock(st, pw, hint, panel) {
    const w = st.wave || Z(), kinds = KINDS.filter(k => w[k] > 0);
    if (!kinds.includes(S.landK)) S.landK = kinds[0];
    hint.innerHTML = `${stepTag(st, pw)}<b>${esc(POW[pw].name)}:</b> ${tot(w)} units to land. Pick one, then tap one of your zones (5 a zone).`;
    const wv = el('div', 'wave');
    kinds.forEach(k => { const b = el('button', '', `<img alt="" src="${icon(k, pw, 48)}">${w[k]}`); b.title = KIND[k].name; b.setAttribute('aria-pressed', k === S.landK); b.onclick = () => { S.landK = k; renderDock(); }; wv.appendChild(b); });
    panel.appendChild(wv);
    panel.appendChild(row([btn('Land the rest for me', 'go', () => commit(pw, { t: 'landAll' })), el('span', 'grow'), btn('Keep the rest in reserve', 'ghost small', () => commit(pw, { t: 'next' }))]));
  }
  function handRow(st, playable) {
    const h = el('div', 'hand');
    st.hand.forEach(c => {
      const C = LS.CARDS[c], ts = LS.cardTargets(st, LS.cardArea(c));
      const b = el('button', 'pcard', `<span class="where">${esc(areaText(C.area))}</span><b>${esc(C.title)}</b><span>${esc(C.text)}</span><span class="us">${C.units.map(k => `<img alt="${KIND[k].one}" src="${icon(k, 0, 40)}">`).join('')}</span>${playable && !ts.length ? '<span class="where">Nowhere to place now</span>' : ''}`);
      if (!playable) b.disabled = true; else b.onclick = () => commit(0, { t: 'play', card: c });
      h.appendChild(b);
    });
    return h;
  }
  const areaText = a => a.city ? 'In ' + a.city : a.near ? 'Next to ' + a.near : a.sector != null ? LS.M.SECTORS[a.sector] + ' sector' : a.mountains ? 'Any mountains' : a.airlift ? 'Anywhere, even an empty occupied city' : 'Anywhere';
  function reinforceDock(st, hint, panel) {
    if (st.pending) {
      const C = LS.CARDS[st.pending.card], k = LS.unitFor(st, st.pending.left[0]);
      hint.innerHTML = `${stepTag(st, 0)}<b>${esc(C.title)}:</b> tap a gold territory to place ${k ? 'a ' + KIND[k].one : 'the next unit'} (${st.pending.left.length} left). Empty enemy land you place in is retaken.`;
      panel.appendChild(row([btn('Place the rest for me', 'go', () => commit(0, { t: 'placeAll' })), el('span', 'grow'), btn('Discard the rest', 'ghost small', () => commit(0, { t: 'skip' }))]));
      return;
    }
    if (towerOK(st)) {
      hint.innerHTML = `${stepTag(st, 0)}<b>Build a laser tower:</b> tap a glowing US city (${st.lasersLeft} towers left). Towers shoot one invader unit a turn (hit on 5+ on a d10) and fall with their city.`;
      const T = Help.towerOptions(vw(), S.viewer).slice(0, 4);
      if (T.length) panel.appendChild(choices('Where', T.map((o, i) => ({ top: i === 0, html: `<b>${esc(N[o.at].name)}</b><small>${o.d >= 9 ? 'far from the front' : `${o.d} step${o.d === 1 ? '' : 's'} from the invaders`}</small><small>${o.g} guard${o.g === 1 ? '' : 's'}${o.k ? ` · ${o.k} invader${o.k === 1 ? '' : 's'} next door` : ''}${o.reach != null ? ` · ${o.reach} in range` : ''}</small>`, title: o.text, fn: () => commit(0, { t: 'laserBuild', at: o.at }), at: o.at }))));
      panel.appendChild(row([el('span', 'grow'), btn('No tower this turn', 'ghost small', () => { S.skipTower = S.lastTurnKey; refresh(); })]));
      return;
    }
    hint.innerHTML = `${stepTag(st, 0)}${st.hand.length ? `<b>Your cards:</b> tap one to play it.${st.opts.hand ? ` Cards you keep stay secret (up to ${LS.HAND_MAX}).` : ' Cards you don\'t play now are lost.'}` : '<b>No cards in hand.</b>'}`;
    if (st.hand.length) panel.appendChild(handRow(st, true));
    panel.appendChild(row([el('span', 'grow'), btn('On to movement', 'go', () => commit(0, { t: 'next' }))]));
  }
  function steppers(st, pw, x, cur, max, onChange) {
    const box = el('div', 'steppers');
    KINDS.filter(k => max[k] > 0).forEach(k => {
      const s = el('div', 'stp', `<img alt="${KIND[k].one}" src="${icon(k, pw, 44)}"><button aria-label="Fewer">−</button><b>${cur[k]}<small>of ${max[k]}</small></b><button aria-label="More">+</button>`);
      const [minus, plus] = s.querySelectorAll('button');
      minus.disabled = cur[k] <= 0; plus.disabled = cur[k] >= max[k];
      minus.onclick = () => { cur[k]--; onChange(); }; plus.onclick = () => { cur[k]++; onChange(); };
      box.appendChild(s);
    });
    return box;
  }
  function moveDock(st, pw, hint, panel) {
    const adv = st.step === 'advance';
    if (S.sel != null) {
      const f = LS.free(st, S.sel); if (!S.selU) S.selU = defaultSel(st, S.sel);
      const dests = LS.reach(st, pw, S.sel, S.selU), take = [...dests.values()].filter(r => r.enter).length;
      const rng = (() => { let r = 9; for (const k of KINDS) if (S.selU[k]) r = Math.min(r, KIND[k][adv ? 'm2' : 'm1']); if (!adv && (S.selU.i || S.selU.p)) r = 1; return r; })();
      hint.innerHTML = `${stepTag(st, pw)}From <b>${esc(N[S.sel].name)}</b>: ${tot(S.selU) ? `${LS.desc(S.selU)}, range ${rng}.` : 'pick units.'} ${dests.size ? `Tap a gold territory to move there${take ? ', or orange to take empty enemy land' : ''}.` : tot(S.selU) ? 'Nowhere to go (5 units a territory).' : ''}${!adv && (f.i + f.p) ? ' Foot units ride along with mobile units now, or walk in the advance.' : ''}`;
      panel.appendChild(steppers(st, pw, S.sel, S.selU, f, () => renderDock() || R.setState(st, viewPowers(), uiFor(st))));
      panel.appendChild(row([btn('Back', 'ghost small', () => { S.sel = null; S.selU = null; refresh(); }), el('span', 'grow'), btn(adv ? 'End turn' : 'Done moving', adv ? 'go' : '', () => commit(pw, { t: 'next' }))]));
      return;
    }
    const src = sources(st, pw);
    hint.innerHTML = `${stepTag(st, pw)}${adv ? '<b>Advance:</b> walk into cleared or empty enemy land to take it, and bring up the rear. Foot units can move now.' : '<b>First movement:</b> line up for battle. Hovertanks and mobile units move 1, helicopters 2, bombers 4, through your own land.'} ${src.length ? 'Tap a stack in a gold dashed ring.' : 'Nothing can move.'}`;
    panel.appendChild(row([el('span', 'grow'), btn(adv ? 'End turn' : 'Done moving', 'go', () => commit(pw, { t: 'next' }))]));
  }
  function laserDock(st, hint, panel) {
    const ready = towersReady(st);
    if (S.laserFrom == null) S.laserFrom = ready[0] != null ? ready[0] : null;
    hint.innerHTML = `${stepTag(st, 0)}${S.laserFrom != null ? `<b>The ${esc(N[S.laserFrom].name)} tower</b> is ready. Tap a glowing territory to fire at its strongest unit (5+ on a d10 destroys it). ${ready.length > 1 ? `${ready.length} towers ready.` : ''}` : '<b>No tower has a target.</b>'}`;
    panel.appendChild(row([btn('Fire them all for me', 'zap', () => autoFire()), el('span', 'grow'), btn('Done firing', 'go', () => commit(0, { t: 'next' }))]));
  }
  function autoFire() { const st = S.game; if (!canAct() || st.step !== 'laser') return; S.autoFire = S.lastTurnKey; const a = LS.botAction(st, 0); commit(0, a && a.t === 'fire' ? a : { t: 'next' }); }
  function battleDock(st, pw, hint, panel) {
    if (S.atkAt != null) {
      const at = S.atkAt, pool = LS.attackPool(st, pw, at); if (!S.atkU) S.atkU = Object.assign(Z(), pool);
      const need = LS.needFor(at, S.atkU), hard = LS.hard(at), sim = tot(S.atkU) ? LS.simBattle(at, S.atkU, st.n[at], (st.v * 977 + at) | 0, 80) : { clear: 0 };
      hint.innerHTML = `${stepTag(st, pw)}Attack <b>${esc(N[at].name)}</b> (${LS.desc(st.n[at])}). The defenders fire first. ${hard ? (need === 5 ? 'Combined arms: you hit on <b>5+</b>.' : 'A city or mountains: without foot, mechanized <i>and</i> air units together you only hit on <b>6+</b>.') : 'You hit on <b>5+</b>.'}`;
      panel.appendChild(steppers(st, pw, at, S.atkU, pool, () => renderDock()));
      const odds = el('div', 'odds', tot(S.atkU) ? `Chance to clear it this turn: <b>${Math.round(sim.clear * 100)}%</b> · expected losses ${sim.aLoss.toFixed(1)} vs ${sim.dLoss.toFixed(1)} (in unit worth)` : 'Pick some attackers.');
      panel.appendChild(odds);
      const go = btn('Attack!', 'war', () => { const u = Object.assign({}, S.atkU), c = Help.checklist(vw(), S.viewer, { t: 'attack', at, u }); if (!c.ok) { toast(`Can't attack ${N[at].name}: ${c.missing.length ? c.items.filter(i => !i.ok).map(i => i.text).join(' · ') : ''}`); Snd.bad(); return; } S.atkAt = null; S.atkU = null; commit(pw, { t: 'attack', at, u }); });
      if (!tot(S.atkU)) go.setAttribute('aria-disabled', 'true');
      panel.appendChild(row([btn('Cancel', 'ghost small', () => { S.atkAt = null; S.atkU = null; refresh(); }), el('span', 'grow'), go]));
      return;
    }
    const ts = battleTargets(st, pw);
    hint.innerHTML = `${stepTag(st, pw)}${ts.length ? '<b>Battles:</b> tap a red territory to attack it with your fresh units next to it. Each territory can be attacked once a turn.' : '<b>No one to attack</b> from where your units stand.'}`;
    // the targets side by side, with the odds (a real choice, not one suggested path)
    const opts = Help.attackOptions(vw(), S.viewer).slice(0, 6);
    if (opts.length) panel.appendChild(choices('Targets', opts.map(o => ({ top: false, html: `<b>${esc(N[o.at].name)}</b><span class="pc">${Math.round(o.clear * 100)}% to clear</span><small>${o.prize} · ${tot(o.pool)} vs ${tot(st.n[o.at])} · hits on ${o.need}+</small>`, title: o.text, fn: () => { S.atkAt = o.at; S.atkU = null; refresh(); }, at: o.at }))));
    panel.appendChild(row([el('span', 'grow'), btn('Done with battles', 'go', () => commit(pw, { t: 'next' }))]));
  }
  function battlePanel(st, bv, hint, panel) {
    const f = bv.f, A = f.pw, D = f.def;
    hint.innerHTML = `<span class="step" style="--c:${POW[A].hex}">Battle</span><b>${esc(POW[A].short)}</b> attacks <b>${esc(N[f.at].name)}</b>${f.need === 6 ? ' · no combined arms: hits on 6+' : f.combined && LS.hard(f.at) ? ' · combined arms: hits on 5+' : ''}`;
    const dice = (shots, show) => `<div class="dice">${show ? shots.map((s, i) => `<span class="die d${s.d} ${s.res === 'hit' ? 'hit' : s.res === 'back' ? 'back' : ''} roll" style="animation-delay:${i * 60}ms" title="${KIND[s.k].one}: ${s.r}${s.res === 'hit' ? ', a hit' : s.res === 'back' ? (s === f.dShots[i] ? ', an attacker disengages' : ', a defender falls back') : ''}">${s.r}</span>`).join('') : ''}</div>`;
    const hits = s => s.filter(x => x.res === 'hit').length;
    const b = el('div', 'battle', `
      <div class="bs" style="--c:${POW[A].hex}"><h4>${esc(POW[A].short)} attack</h4><div class="u">${unitsHTML(f.A, A, 34)}</div>${dice(f.aShots, bv.stage >= 2)}<small>${bv.stage >= 2 ? `${hits(f.aShots)} hit${hits(f.aShots) === 1 ? '' : 's'}` : bv.stage >= 1 ? 'taking fire…' : ''}</small></div>
      <div class="mid">VS</div>
      <div class="bs" style="--c:${POW[D].hex}"><h4>${esc(POW[D].short)} defence</h4><div class="u">${unitsHTML(f.D, D, 34)}</div>${dice(f.dShots, bv.stage >= 1)}<small>${bv.stage >= 1 ? `fires first: ${hits(f.dShots)} hit${hits(f.dShots) === 1 ? '' : 's'}` : ''}</small></div>`);
    panel.appendChild(b);
    if (R.watching() && bv.stage < 3) panel.appendChild(skipRow());
    if (bv.stage >= 3) panel.appendChild(el('div', 'odds', `${esc(POW[A].short)} lost <b>${tot(f.aLost)}</b>${tot(f.diseng) ? `, ${tot(f.diseng)} disengaged` : ''} · ${esc(POW[D].short)} lost <b>${tot(f.dLost)}</b>${f.retreat ? `, ${f.retreat.length} fell back` : ''}${f.cleared ? ` · <b>${esc(N[f.at].name)} is clear</b>: advance into it to take it.` : ''}`));
  }

  // ================= THE GAME EXPLAINS ITSELF =================
  // this seat's view (the same fog the bots get), cached per state
  const seatNow = () => (S.viewer != null ? S.viewer : 0);
  function vw() { const st = S.game, k = st.v + ':' + st.gid + ':' + seatNow(); if (S.cache.vk !== k) S.cache = { vk: k, v: Help.view(st, seatNow()) }; return S.cache.v; }
  // results still playing out on the map must not be given away: advice and intents wait until the replay is done
  const quiet = () => !(R && R.busy() && R.watching());
  function myIntents() { const v = vw(), c = S.cache; if (!c.intents) c.intents = Help.intents(v, seatNow()); return c.intents; }
  // options side by side: [{ html, title, fn, top, at }]
  function choices(cap, items) {
    const box = el('div', 'choices'); box.appendChild(el('span', 'cap', esc(cap)));
    for (const it of items) { const b = el('button', 'ch' + (it.top ? ' best' : ''), it.html); b.title = it.title || ''; b.onclick = it.fn; if (it.at != null) { b.onmouseenter = () => { S.hover = it.at; R.setState(S.game, viewPowers(), uiFor(S.game)); }; b.onmouseleave = () => { S.hover = -1; R.setState(S.game, viewPowers(), uiFor(S.game)); }; } box.appendChild(b); }
    return box;
  }
  // which power an event belongs to (US events carry no pw)
  const fxPw = f => (f.pw != null ? f.pw : f.kind === 'round' || f.kind === 'over' ? null : 0);
  // gather the others' turns; when one of this seat's turns starts, sum them up
  function trackAway(st) {
    if (S.seenGid !== st.gid) { S.seenGid = st.gid; S.seenSeq = 0; S.awayBuf = []; S.away = null; S.hud = { cities: null, lasers: null, hand: null }; S.flowLog = []; }
    const seat = S.viewer; if (seat == null) return; const mine = st.players[seat].powers;
    if (S.awaySeat !== seat) { S.awaySeat = seat; S.awayBuf = []; } // people taking turns on one device: each gets their own summary
    for (const f of st.fxq) {
      if (f.seq <= S.seenSeq) continue; S.seenSeq = f.seq;
      if (f.kind === 'turn' && mine.includes(f.pw)) { if (S.awayBuf.length) { const lines = Help.away(S.awayBuf, Help.view(st, seat), seat); S.away = lines.length ? { lines, round: f.round } : null; S.awayClosed = false; } S.awayBuf = []; continue; }
      const pw = fxPw(f); if (pw != null && !mine.includes(pw)) S.awayBuf.push(f);
    }
    if (S.awayBuf.length > 800) S.awayBuf.splice(0, S.awayBuf.length - 800);
  }
  function renderAway() {
    const box = $('#away'), st = S.game;
    if (!st || st.phase !== 'play' || !S.away || S.awayClosed || !canAct() || (R && R.busy())) { box.classList.add('hidden'); return; }
    const L = S.away.lines, show = L.slice(0, 4);
    box.innerHTML = `<h5>While you were away <button aria-label="Close">✕</button></h5>${show.map(l => `<p>${esc(l)}</p>`).join('')}${L.length > show.length ? `<p class="more">and ${L.length - show.length} more${getComputedStyle($('#side')).display !== 'none' ? ' in the war log' : ''}</p>` : ''}`;
    box.querySelector('button').onclick = () => { S.awayClosed = true; renderAway(); };
    box.classList.remove('hidden');
  }
  // a gain or a loss, as its beat lands on the map: a toast with the numbers, the counter ticks, the log keeps it
  function flowBeat(f) {
    const st = S.game; if (!st) return;
    const fl = Help.flow(f, vw(), seatNow(), R && R.visOwn ? R.visOwn() : st.own); if (!fl) return;
    S.flowLog.push({ kind: f.kind, key: fl.key, text: fl.text, at: Date.now() }); if (S.flowLog.length > 60) S.flowLog.shift();
    toast(fl.text, 'flow ' + fl.kind);
    if (f.kind === 'draw') S.handShown = st.hand.length;
    renderHUD();
  }
  // the 💡 line: the most useful next move and why
  const coachOn = () => store.get('ls:coach', true) !== false;
  function renderCoach() {
    const box = $('#coachLine'), st = S.game;
    if (!coachOn() || !st || st.phase !== 'play' || S.viewer == null || shown() !== S.viewer || (S.bv && R && R.busy())) { box.classList.add('hidden'); return; }
    let a;
    if (!quiet()) a = { k: 'watching', text: `Watching the ${POW[st.turn].short} turn. Tap the map to skip a step, or Skip ▸▸ for the rest.` };
    else { const v = vw(), c = S.cache, key = (S.skipTower === S.lastTurnKey) + ''; if (!c.adv || c.advKey !== key) { c.adv = Help.advice(v, seatNow(), { skipTower: S.skipTower === S.lastTurnKey }); c.advKey = key; } a = c.adv[0]; }
    if (!a) { box.classList.add('hidden'); return; }
    box.innerHTML = `<button class="go2">💡 <span>${esc(a.text)}</span></button><button class="x" aria-label="Turn the advice line off" title="Turn the advice line off">✕</button>`;
    box.dataset.k = a.k; box.classList.remove('hidden');
    box.querySelector('.go2').onclick = () => adviceTap(a);
    box.querySelector('.x').onclick = () => { store.set('ls:coach', false); renderCoach(); toast('Advice line off. Turn it back on in the ☰ menu.'); };
  }
  // tapping the advice: fly there, open its card, and set up the order it suggests (you still confirm it)
  function adviceTap(a) {
    const st = S.game; if (!st || a.at == null) return;
    if (canAct()) {
      if (a.k === 'attack' && st.step === 'battle') { S.atkAt = a.at; S.atkU = null; }
      else if (a.from != null && (st.step === 'move' || st.step === 'advance')) { S.sel = a.from; S.selU = Object.assign(Z(), a.u || defaultSel(st, a.from)); }
      else if (a.k === 'fire' && a.from != null) S.laserFrom = a.from;
    }
    R.focusNode(a.at, 2.2); refresh();
    const r = $('#stage').getBoundingClientRect(); showCard(a.at, r.width / 2, r.height * 0.3, true);
  }
  // a tap that tries an order the rules won't take: say why, with the checklist
  const HERE = { land: 'land here', place: 'place a unit here', laserBuild: 'build a tower here', move: 'move here', fire: 'fire here', attack: 'attack here' };
  const VERB = { land: 'land at', place: 'place a unit in', laserBuild: 'build a tower in', move: 'move to', fire: 'fire at', attack: 'attack' };
  function attemptAt(st, id) {
    const pw = st.turn, sp = st.step;
    if (sp === 'land') return N[id].zone ? { t: 'land', at: id, k: S.landK } : null;
    if (sp === 'reinforce') { if (st.pending) return { t: 'place', at: id }; if (towerOK(st) && N[id].city) return { t: 'laserBuild', at: id }; return null; }
    if (sp === 'move' || sp === 'advance') return S.sel != null && id !== S.sel && !(st.own[id] === pw && tot(LS.free(st, id))) ? { t: 'move', from: S.sel, to: id, u: Object.assign({}, S.selU) } : null;
    if (sp === 'laser') return S.laserFrom != null && LS.isInv(st.own[id]) ? { t: 'fire', from: S.laserFrom, at: id } : null;
    if (sp === 'battle') return !N[id].zone && LS.enemies(pw, st.own[id]) ? { t: 'attack', at: id, u: LS.attackPool(st, pw, id) } : null;
    return null;
  }
  function blockedTap(st, id) {
    const a = attemptAt(st, id); if (!a) return null;
    const c = Help.checklist(vw(), seatNow(), a); if (c.ok) return null;
    toast(`Can't ${VERB[a.t]} ${N[id].name}: ${c.items.filter(i => !i.ok).map(i => i.text.slice(2)).join('; ')}`); Snd.bad();
    return { a, c };
  }

  // ---------- the guided first game: coach cards on the real board ----------
  const tourSteps = () => Help.tourFor(S.game && S.viewer != null && S.game.players[S.viewer].side === 'inv' ? 'inv' : 'us');
  function maybeTour() {
    const st = S.game; if (!st || S.tour || S.tourAsked === st.gid || st.phase !== 'play' || store.get('ls:tour', '') === 'done') return;
    if (S.viewer == null || shown() !== S.viewer || !mineSeat(S.viewer) || document.querySelector('.overlay')) return;
    S.tourAsked = st.gid; setTimeout(() => { if (S.game && !S.tour && S.game.phase === 'play') startTour(); }, 900 * (window.LS_TEST_SPEED || 1));
  }
  function startTour() { if (!S.game) return; S.tour = { i: 0 }; renderTour(); }
  function endTour() { S.tour = null; store.set('ls:tour', 'done'); const b = $('#coach'); b.classList.add('hidden'); b.innerHTML = ''; tourHi(); }
  function renderTour() {
    const T = tourSteps(), t = S.tour; if (!t) return; const step = T[t.i], box = $('#coach');
    const waiting = step.wait && !canAct();
    box.innerHTML = `<p><b class="tt">${esc(step.title)}.</b> ${step.text}</p>${waiting ? `<p class="wait">This step waits for your turn: the ${esc(POW[S.game.turn].short)} ${S.game.turn === 0 ? 'are' : 'is'} moving now. Next ▸ goes on without it.</p>` : ''}<div class="cb"><button class="sk" data-skip>Skip tour</button><em>${t.i + 1}/${T.length}</em><span class="tdots">${T.map((_, i) => `<i class="${i === t.i ? 'on' : ''}"></i>`).join('')}</span><button class="btn small" data-back${t.i ? '' : ' disabled'} aria-label="Back">◂</button><button class="btn small go" data-next>${t.i === T.length - 1 ? 'Done ✓' : 'Next ▸'}</button></div>`;
    box.dataset.step = step.id; box.classList.remove('hidden');
    box.querySelector('[data-skip]').onclick = () => { endTour(); toast('Tour skipped. Replay it from the ☰ menu or How to play.'); };
    box.querySelector('[data-back]').onclick = () => { if (t.i > 0) { t.i--; t.armed = null; renderTour(); } };
    box.querySelector('[data-next]').onclick = () => { if (t.i >= T.length - 1) { endTour(); toast('Tour done. The 💡 line keeps suggesting moves.'); } else { t.i++; t.armed = null; renderTour(); } };
    t.wasWaiting = waiting; tourHi();
  }
  // the step's target glows; a "Try it now" step moves on by itself once the real order is given
  function tourHi() {
    document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    const t = S.tour, st = S.game; if (!t || !st) return; const T = tourSteps(), step = T[t.i]; if (!step) return;
    if (step.wait === 'act') {
      const us = st.players[seatNow()].side === 'us';
      if (!t.armed && canAct()) { if (us && st.step === 'reinforce' && !st.laserBuilt) t.armed = { gid: st.gid, r: st.round }; else if (!us && st.step === 'land' && st.wave) t.armed = { gid: st.gid, w: tot(st.wave) }; }
      else if (t.armed && t.armed.gid === st.gid && (us ? st.laserBuilt : st.step !== 'land' || !st.wave || tot(st.wave) < t.armed.w)) { t.armed = null; if (t.i < T.length - 1) { t.i++; return renderTour(); } }
      if (t.wasWaiting !== (step.wait && !canAct())) return renderTour();
    }
    const e = [...document.querySelectorAll(step.target)].find(x => x.offsetWidth > 0); if (!e) return; e.classList.add('coachHi');
    // the card never covers its own target: it moves to the bottom of the map if they meet
    const box = $('#coach'); box.classList.remove('low'); const a = box.getBoundingClientRect(), b = e.getBoundingClientRect();
    if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) box.classList.add('low');
    if (t.shown !== t.i) { t.shown = t.i; if (e.closest('.dock')) try { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (err) { /* old browsers */ } }
  }

  // ---------- taps ----------
  function onTap(id, sx, sy, long) {
    const st = S.game; if (!st) return;
    if (R && R.busy() && R.watching()) R.skip(false); // a tap on the map skips the step on screen
    if (id == null || id < 0) { hideCard(); if (canAct() && S.sel != null) { S.sel = null; S.selU = null; refresh(); } return; }
    if (long) { showCard(id, sx, sy, true); return; } // a long press looks without acting
    if (canAct() && actTap(st, id)) { hideCard(); return; }
    if (canAct()) blockedTap(st, id); // an order the rules won't take says why (and the card lists every requirement)
    showCard(id, sx, sy, true);
  }
  function actTap(st, id) {
    const pw = st.turn, sp = st.step;
    if (sp === 'land') { if (N[id].zone && N[id].power === pw && S.landK) { commit(pw, { t: 'land', at: id, k: S.landK }); return true; } return false; }
    if (sp === 'reinforce') {
      if (st.pending) { if (LS.cardTargets(st, LS.cardArea(st.pending.card)).includes(id)) { commit(0, { t: 'place', at: id }); return true; } return false; }
      if (towerOK(st) && N[id].city && st.own[id] === 0 && !st.laser[id]) { commit(0, { t: 'laserBuild', at: id }); return true; }
      return false;
    }
    if (sp === 'move' || sp === 'advance') {
      if (S.sel != null && S.selU && LS.reach(st, pw, S.sel, S.selU).has(id)) { const a = { t: 'move', from: S.sel, to: id, u: Object.assign({}, S.selU) }; S.sel = null; S.selU = null; commit(pw, a); return true; }
      if (st.own[id] === pw && tot(LS.free(st, id))) { if (S.sel === id) { S.sel = null; S.selU = null; } else { S.sel = id; S.selU = defaultSel(st, id); } refresh(); return true; }
      return false;
    }
    if (sp === 'laser') {
      const ready = towersReady(st);
      if (ready.includes(id) && id !== S.laserFrom) { S.laserFrom = id; refresh(); return true; }
      if (S.laserFrom != null && LS.laserTargets(st, S.laserFrom).includes(id)) { commit(0, { t: 'fire', from: S.laserFrom, at: id }); return true; }
      return false;
    }
    if (sp === 'battle') {
      if (battleTargets(st, pw).includes(id)) { if (S.atkAt === id) return false; S.atkAt = id; S.atkU = null; refresh(); return true; }
      return false;
    }
    return false;
  }
  function onHover(id, sx, sy) { if (id === S.hover) { if (id >= 0) moveCard(sx, sy); return; } S.hover = id; if (id >= 0) showCard(id, sx, sy, false); else if (S.lookAt == null || !$('#card').classList.contains('hidden')) hideCard(); if (R) R.setState(S.game, viewPowers(), uiFor(S.game)); }
  let cardT = null;
  function showCard(id, sx, sy, tapped) {
    const st = S.game, n = N[id], o = st.own[id], u = st.n[id], c = $('#card');
    const kind = n.zone ? `${n.sea ? 'Sea' : 'Border'} landing zone` : n.city ? 'City' : n.mountain ? 'Mountains' : 'Open land';
    let extra = '';
    if (!n.zone && LS.hard(id)) extra += `<div class="mut">Attackers need foot, mechanized and air units together to hit on 5+ here, or only 6+.</div>`;
    if (st.laser[id]) extra += `<div class="good">🗼 Laser tower${st.fired[id] ? ' (fired this turn)' : ''}</div>`;
    if (st.attacked[id]) extra += '<div class="mut">Already attacked this turn.</div>';
    // its status for this seat, what it can do, what the other side will likely do here next turn, and (on your
    // turn) the checklist of the order a tap here would give
    const showFor = S.viewer != null && shown() === S.viewer;
    if (showFor && quiet()) {
      const sv = Help.statusOf(vw(), seatNow(), id); extra += `<div class="st ${sv.level}">${esc(sv.text)}</div>`;
      if (canAct() && st.own[id] === st.turn && (st.step === 'move' || st.step === 'advance')) { const f = LS.free(st, id); if (tot(f)) extra += `<div class="can">Can still move: ${esc(LS.desc(f))}${st.step === 'move' && f.i + f.p > f.m ? ' (foot rides with mobile units now, or walks in the advance)' : ''}</div>`; }
      if (st.laser[id] && o === 0) extra += `<div class="can">Fires once a US turn at any invader stack${st.opts.shortLasers ? ' up to 3 territories away' : ''}: 5+ on a d10.</div>`;
      for (const i of Help.intentsAt(myIntents(), id).slice(0, 3)) extra += `<div class="nx">${esc(i.text)}</div>`;
      const a = canAct() ? attemptAt(st, id) : null;
      if (a) { const ck = Help.checklist(vw(), seatNow(), a); extra += ck.ok ? `<div class="chk"><b>✓ Tap to ${esc(HERE[a.t])}</b></div>` : `<div class="chk"><b>Can't ${esc(HERE[a.t])}</b>${ck.items.filter(i => !i.ok).concat(ck.items.filter(i => i.ok)).map(i => `<span class="${i.ok ? 'yes' : 'no'}">${esc(i.text)}</span>`).join('')}</div>`; }
    }
    c.innerHTML = `<h4>${esc(n.name)}</h4><div class="mut">${kind}${n.zone ? '' : ' · ' + LS.M.SECTORS[n.sector] + ' sector'}</div><div class="own">${n.zone ? POW[n.power].name : (o === 0 ? 'Held by the United States' : 'Occupied by the ' + POW[o].name)}</div><div class="units">${tot(u) ? unitsHTML(u, o, 30) : '<span class="mut">No units</span>'}</div><div class="mut">${tot(u)}/5 units</div>${extra}`;
    c.style.setProperty('--c', POW[n.zone ? n.power : o].hex);
    c.classList.remove('hidden'); moveCard(sx, sy);
    S.lookAt = id; if (R) R.setState(S.game, viewPowers(), uiFor(S.game));
    clearTimeout(cardT); if (tapped) cardT = setTimeout(hideCard, window.LS_CARD_MS || 6000);
  }
  function moveCard(sx, sy) { const c = $('#card'), st = $('#stage').getBoundingClientRect(); const w = c.offsetWidth, h = c.offsetHeight; let x = sx + 16, y = sy + 16; if (x + w > st.width - 6) x = sx - w - 16; if (x < 6) x = 6; if (y + h > st.height - 6) y = sy - h - 16; if (y < 6) y = 6; c.style.left = x + 'px'; c.style.top = y + 'px'; }
  function hideCard() { $('#card').classList.add('hidden'); if (S.lookAt != null) { S.lookAt = null; if (R && S.game) R.setState(S.game, viewPowers(), uiFor(S.game)); } }

  // ---------- banners, toasts, sheets ----------
  function banner(title, sub, col) { const b = $('#banner'); b.innerHTML = esc(title) + (sub ? `<small>${esc(sub)}</small>` : ''); b.style.setProperty('--c', col || 'var(--amber)'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  function turnBanner(f) {
    const st = S.game, p = st.players[seatOf(f.pw)], mineNow = mineSeat(p.id);
    banner(mineNow && (S.mode === 'online' || humansHere(st).length > 1) ? `Your turn: ${POW[f.pw].name}` : POW[f.pw].name, `Round ${f.round} · ${p.name}`, POW[f.pw].hex);
    if (mineNow) Snd.turn();
  }
  function toast(t, cls) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast' + (cls ? ' ' + cls : ''), esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, window.LS_TOAST_MS || 3400); }
  function overlay(html, sticky) {
    const o = el('div', 'overlay', html); $('#overlayRoot').appendChild(o);
    o.querySelectorAll('[data-close]').forEach(b => b.onclick = () => closeOverlay(o));
    if (!sticky) o.addEventListener('click', e => { if (e.target === o) closeOverlay(o); });
    return o;
  }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function menu() {
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide"><button id="mRules">How to play</button><button id="mKey">Unit key</button><button id="mFast" aria-pressed="${S.fastBots}">Fast bots: ${S.fastBots ? 'on' : 'off'}</button><button id="mCoach" aria-pressed="${coachOn()}">💡 Advice line: ${coachOn() ? 'on' : 'off'}</button><button id="mTour">▶ Guided tour (8 short steps on the board)</button><button id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button><button id="mPause">Pause</button><button id="mLeave">${S.mode === 'online' ? 'Leave for now' : 'Save and quit'}</button><button id="mEnd">${S.mode === 'online' ? 'Leave for good' : 'End this war'}</button></div><div class="ends"><button class="btn ghost" data-close>Back</button></div></div>`);
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mKey').onclick = () => { closeOverlay(o); unitKey(); };
    o.querySelector('#mFast').onclick = () => { S.fastBots = !S.fastBots; store.set('ls:fast', S.fastBots); closeOverlay(o); toast(S.fastBots ? 'Fast bots on: other players\' moves play quickly, without the extra beats.' : 'Fast bots off: you see what each player picks and where it goes, then the move.'); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mCoach').onclick = () => { store.set('ls:coach', !coachOn()); closeOverlay(o); renderDock(); toast(coachOn() ? 'Advice line on.' : 'Advice line off.'); };
    o.querySelector('#mTour').onclick = () => { closeOverlay(o); startTour(); };
    o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); };
    o.querySelector('#mLeave').onclick = () => { closeOverlay(o); clearTimeout(S.botT); const on = S.mode === 'online'; if (on) toast('Rejoin from Continue on the start screen.'); else { saveLocal(); Saves.flush(); toast('Saved. Pick it up from Continue.'); } if (S.room) { S.room.stop(); S.room = null; } S.game = null; showTitle(); if (on) { $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); } };
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); const on = S.mode === 'online'; confirmSheet(on ? 'Leave this war for good?' : 'End this war?', on ? 'It comes off your Continue list. You can still rejoin with the room code while it lasts.' : 'Your saved war is thrown away.', on ? 'Leave' : 'End it', () => { if (S.room) { Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); } else Saves.clearLocal(); S.game = null; showTitle(); }); };
  }
  function confirmSheet(title, text, yes, fn) { const c = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn ghost" data-close>Not now</button><button class="btn war" id="yes">${esc(yes)}</button></div></div>`); c.querySelector('#yes').onclick = () => { closeOverlay(c); fn(); }; }
  function gameOver() {
    const st = S.game; if (!st) return; report(st);
    const mineSide = humansHere(st).map(p => p.side), solo = new Set(mineSide).size === 1 && (S.mode !== 'local' || humansHere(st).length === 1 || mineSide.length > 0 && new Set(mineSide).size === 1);
    const won = solo && mineSide[0] === st.winner;
    const title = solo ? (won ? 'Victory!' : 'Defeat') : st.winner === 'us' ? 'America holds!' : 'The invaders win!';
    if (won || !solo) Snd.win(); else Snd.lose();
    const rows = st.players.map(p => `<div class="who" style="--c:${POW[p.powers[0]].hex}">${dots(p.powers)}<div><b>${esc(p.name)}</b> · ${esc(roleName(p.powers))}${p.side === st.winner ? ' · <b>won</b>' : ''}<br><small>${p.powers.reduce((s, pw) => s + LS.citiesOf(st, pw), 0)} cities held · ${p.powers.reduce((s, pw) => s + st.kills[pw], 0)} enemy units destroyed · ${p.powers.reduce((s, pw) => s + st.lost[pw], 0)} lost${p.bot && LS.PERSONAS[p.persona] ? `<br>A bot: <b>${esc(p.name)} ${esc(LS.PERSONAS[p.persona].name)}</b>. ${esc(LS.PERSONAS[p.persona].blurb)}` : ''}</small></div></div>`).join('');
    const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(st.reason)} Round ${st.round}${st.opts.turnLimit ? ' of ' + st.opts.turnLimit : ''}, ${LS.invCities(st)} cities in invader hands, ${st.retaken} retaken by America.</p>${st.players.some(p => p.bot) ? '<h3>Who you fought</h3>' : '<h3>The commanders</h3>'}${rows}<div class="ends" id="goEnds"></div></div>`);
    const ends = o.querySelector('#goEnds'), add = (t, fn, go) => ends.appendChild(btn(t, go ? 'go' : 'ghost', fn));
    add('Look at the map', () => closeOverlay(o));
    if (S.mode === 'local') { Saves.clearLocal(); add('Back to the start', () => { closeOverlay(); S.game = null; showTitle(); }); add('Rematch', () => { closeOverlay(); startLocal((S.lastPlayers || st.players).map(p => ({ name: p.name, bot: p.bot }))); }, true); }
    else {
      if (isHost()) add('New war in this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.seats = st.players.map((p, i) => ({ cid: p.cid || 'bot-' + i, name: p.name, bot: p.bot })); }); }, true);
      add('Leave room', () => { closeOverlay(); Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; S.game = null; store.set('ls:lastRoom', null); showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); });
    }
  }
  function report(st) {
    if (S.reported) return; S.reported = true;
    const score = p => p.powers.reduce((s, pw) => s + LS.citiesOf(st, pw), 0);
    const order = st.players.slice().sort((a, b) => (b.side === st.winner) - (a.side === st.winner) || score(b) - score(a));
    const firstHuman = st.players.find(q => !q.bot);
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : humansHere(st).length > 1 ? 'pass' : 'bots', rounds: st.round,
      players: order.map(p => ({ name: p.name, cid: S.mode === 'online' ? (p.bot ? null : p.cid) : (p.bot ? null : (firstHuman && p.id === firstHuman.id ? ME : null)), bot: p.bot, local: mineSeat(p.id), place: p.side === st.winner ? 1 : 2, won: p.side === st.winner, score: score(p) })) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }
  function unitKey() {
    const r = k => { const K = KIND[k]; return `<tr><td><img alt="" src="${icon(k, k === 'p' ? 0 : 1, 60)}"> <img alt="" src="${icon(k, 0, 60)}"></td><td><b>${K.name[0].toUpperCase() + K.name.slice(1)}</b><br><small>${K.cls === 'foot' ? 'Foot' : K.cls === 'mech' ? 'Mechanized' : 'Air'}</small></td><td>d${K.die}${k === 'p' ? ' (d8 alone)' : ''}</td><td>${K.m1} / ${K.m2}</td></tr>`; };
    overlay(`<div class="sheet"><h2>Unit key</h2><p>Every unit rolls its own die. Defenders and most attacks hit on 5+; a 1 forces a unit out of the fight.</p><table><tr><th></th><th>Unit</th><th>Die</th><th>Moves (1st / 2nd)</th></tr>${KINDS.map(r).join('')}<tr><td><img alt="" src="${icon('tower', 0, 60)}"></td><td><b>Laser tower</b><br><small>US only</small></td><td>d10</td><td>never moves</td></tr></table>
      <h3>Marks on the map</h3><ul><li>Gold ring and ★: your own units. Coloured base: whose units they are.</li><li>Gold dashed ring: a stack that can move. Gold area: where it can go. Orange: empty enemy land it can take.</li><li>Red: a territory you can attack. Cyan: tower targets.</li><li>Dashed coloured water and border lands: the invaders' landing zones.</li></ul><div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
  }
  function rules() {
    const inGame = !!(S.game && S.game.phase === 'play' && !$('#game').classList.contains('hidden'));
    const o = overlay(`<div class="sheet"><h2>How to play</h2>
      ${inGame ? '<button class="btn go" id="rTour" style="width:100%;margin-bottom:10px">▶ Take the guided tour (8 steps on the board)</button>' : '<p class="note">Your first war starts with a short guided tour on the real board. Replay it any time from the ☰ menu.</p>'}
      <p>The year is 1999. Three powers invade the United States at once: the <b style="color:${POW[1].light}">Pacific Dominion</b> from the Pacific, the <b style="color:${POW[2].light}">Sierra Madre Union</b> across the Mexican border, and the <b style="color:${POW[3].light}">Atlantic Concord</b> from the Atlantic. The invaders win together if they hold <b>${LS.CITY_GOAL} of the 30 cities</b> at the end of any US turn. America wins by holding out for 10 rounds, or by destroying every invader.</p>
      <h3>A round</h3><ul><li>Each invader takes a turn (West, South, East), then the United States.</li><li><b>Invader turn:</b> land reinforcements in your zones (20 units at first, then 8 a turn while reserves last), first movement, battles, advance, supply check.</li><li><b>US turn:</b> build one laser tower and play partisan cards, first movement, fire lasers, battles, advance.</li></ul>
      <h3>Moving</h3><ul><li>No more than <b>5 units</b> in a territory or zone at the end of a move.</li><li>First movement, through your own land only: hovertanks and mobile units 1, helicopters 2, bombers 4. Infantry and partisans can't move then, unless a mobile unit carries them (one each).</li><li>Advance (second movement): foot units move 1 too, and any group (except bombers alone) can take an <b>empty enemy territory</b> by moving into it. That is how cities fall and how America takes them back.</li></ul>
      <h3>Battles</h3><ul><li>Attack an enemy territory with your fresh units next to it (they stay where they are). Each territory can be attacked once a turn, and each unit attacks once a turn.</li><li><b>The defender fires first</b>, then the surviving attackers. Infantry, partisans and mobile units roll a d6, hovertanks and helicopters a d8, bombers a d10.</li><li>A <b>5 or more</b> destroys an enemy unit. Attacking a <b>city or mountains</b> needs <b>combined arms</b> (foot, mechanized and air together), or only a 6 or more hits.</li><li>A <b>1</b> rolled by a defender makes one attacker disengage (it stops firing and can't advance). A 1 rolled by an attacker makes one defender fall back to a neighbouring friendly territory, if there's room.</li><li>Hits take foot units first when foot fires, mechanized first when mechanized fires, and aircraft first when aircraft fire. The invaders never fight each other.</li></ul>
      <h3>The United States</h3><ul><li><b>Laser towers:</b> one new tower a turn in a US city (12 in all). Each tower fires once a turn at one invader unit, anywhere on the map (one tower per target territory): 5+ on a d10 destroys it. A tower falls with its city.</li><li><b>Cards:</b> draw 2 a turn, plus one for every city retaken last turn. Each card places partisans (or returning regular units) in a named city, sector or area: in US land with room, or in empty enemy land (which is retaken). ${S.game && !S.game.opts.hand ? 'Cards are played at once.' : 'With the secret hand, keep up to 4 cards hidden for later.'}</li><li>Partisans fight like infantry, but roll a d8 when they fight alone.</li></ul>
      <h3>Supply</h3><p>At the end of an invader's turn, its units that can't trace a chain of its own territories back to one of its zones surrender. A stack's card says when it is cut off; as the US, retaking the right territory cuts the invaders off.</p>
      <h3>Help on screen</h3><ul><li>The <b>💡 line</b> in the dock suggests a good next move and why, with numbers. Tap it to see the place (and set up the order). Turn it off in the ☰ menu.</li><li><b>While you were away</b> sums up the others' turns when yours starts: cities lost or retaken, landings, battles, surrenders.</li><li>Hover, tap or long-press any territory for its card: who holds it, its units, whether it is safe or cut off, and <b>what the other side will likely do there next turn</b> (arrows on the map, "Next Pacific turn: ...").</li><li>If an order can't be given, the tap says why, and the card lists every requirement with ✓ and ✗.</li><li>Targets and tower sites are listed side by side with their odds, so you can compare them.</li><li>Every gain and loss shows where it happens, with a note and the counters ticking: cities, cards (📻), towers, reinforcements and surrenders.</li></ul>
      <h3>Watching the others</h3><p>Every bot or other player's action is shown one at a time: first what it picked (the stack lights up, or the attackers ring the target), then where it's going (a dashed route and a pin), then the move or the battle's dice. Tap the map to skip a step, or <b>Skip</b> for the rest of that turn. Want it quicker? Turn on <b>Fast bots</b> in the menu (remembered on this device).</p>
      <h3>Fair bots</h3><p>Bots see only what their side may know: the US hand is hidden from the invader bots, and nobody knows the deck's order. The game's tests shuffle the hidden cards and check the bot's move doesn't change. Each bot has a secret personality, revealed when the war ends.</p>
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
    const tb = o.querySelector('#rTour'); if (tb) tb.onclick = () => { closeOverlay(o); startTour(); };
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (document.querySelector('.overlay:not(.curtain)')) { const os = document.querySelectorAll('.overlay:not(.curtain)'); closeOverlay(os[os.length - 1]); } else if (S.sel != null || S.atkAt != null) { clearSel(); refresh(); } } });
  window.__ls = { S, LS, Help, commit, refresh, onTap, onHover, onState, get R() { return R; }, startLocal, startTour, endTour, showCard, hideCard, renderHUD, renderDock, vw, attemptAt };
})();
