/* Last Fleet: setup, online rooms, pause/save/continue, the HUD and the dock (your relay of stations, where to jump,
 * the worlds and the station panels, End turn), hover/tap info cards for every planet, station and system, the action
 * sheets (land, pick up, attack, defences), the infestation card, the battle scenes' watch/skip, bots and their pacing,
 * the end sheet with the wealth table, the traitor and "Who you fought", and the arcade:result report.
 * Every rule is in engine.js: this file asks LF.check() what can be done and sends the choice to LF.apply(). */
(function () {
  'use strict';
  const LF = window.LF, Help = window.LFHelp, Bots = window.LFBots, Snd = window.LFSound, Net = window.GameNet, Saves = window.GameSave;
  const GAME_ID = 'last-fleet';
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };
  const cr = v => `${v} ₵`;
  const KIND = LF.KIND_NAME;

  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, game: null, room: null, doc: null, tab: 'worlds', acting: false, botT: null, overShown: false, reported: false, paused: false, pauseShown: false, setup: null, viewer: null, skipping: false, traitorShown: null, sel: null,
    hud: { cred: null, cargo: null }, hudHold: 0, ticking: { cred: 0, cargo: 0 }, seenSeq: 0, seenGid: null, awayBuf: [], away: null, awayClosed: false, oreLog: [], tour: null };
  const prof = Object.assign({ name: '' }, store.get('arcade:profile', {}));
  const myName = () => (prof.name || 'Commander').slice(0, 16);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');

  // ================= TITLE =================
  $('#myName').value = prof.name || '';
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name })); });
  $('#myName').addEventListener('change', () => { if (S.room && S.doc && S.doc.status === 'lobby') S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; s.name = myName(); }); });
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); ['bots', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== b.dataset.mode)); });
  const segPick = (box, opts, key, def, after) => { const render = () => { box.innerHTML = ''; for (const [k, n] of opts) { const b = el('button', 'btn small', n); b.setAttribute('aria-pressed', String(store.get(key, def)) === String(k)); b.onclick = () => { store.set(key, k); render(); after && after(k); }; box.appendChild(b); } }; render(); return render; };
  const setupNote = () => { const P = LF.PRESETS[store.get('lf:len', 'standard')], n = store.get('lf:count', 4); $('#setupNote').innerHTML = `<b>${P.name}:</b> ${P.ring + 1} star systems (${P.ring} on the track and the Core), ${P.rounds} rounds, ${P.minutes}, ${LF.SURGES[store.get('lf:len', 'standard')]} surges, and the Reach falls at ${LF.OUTBREAK_MAX[store.get('lf:len', 'standard')]} outbreaks. Each fleet runs 4 battle stations; the richest fleet after the last round wins. ${n} fleets.`; };
  segPick($('#countPick'), [[2, '2'], [3, '3'], [4, '4'], [5, '5']], 'lf:count', 4, setupNote);
  segPick($('#lenPick'), [['short', 'Short'], ['standard', 'Standard'], ['long', 'Long']], 'lf:len', 'standard', setupNote);
  const renderHouses = () => { const box = $('#housePick'); box.innerHTML = ''; const cur = store.get('lf:house', 'azure'); for (const H of LF.HOUSES) { const b = el('button', 'house', `<i></i>${H.short}`); b.style.setProperty('--c', H.color); b.setAttribute('aria-pressed', H.key === cur); b.title = H.name; b.onclick = () => { store.set('lf:house', H.key); renderHouses(); }; box.appendChild(b); } };
  renderHouses(); setupNote();
  $('#traitorOpt').checked = !!store.get('lf:traitor', false); $('#traitorOpt').onchange = e => store.set('lf:traitor', e.target.checked);
  const BOT_NAMES = ['Admiral Vance', 'Captain Oyelaran', 'Commodore Rask', 'Captain Ilse', 'Admiral Tey', 'Captain Moreau', 'Commodore Haldane', 'Captain Suvi', 'Admiral Kade', 'Captain Ferro', 'Commodore Nakashima', 'Captain Brann'];
  const botName = taken => { const pool = BOT_NAMES.filter(n => !taken.includes(n)); return pool[Math.floor(Math.random() * pool.length)] || 'A commodore'; };
  $('#startBots').onclick = () => {
    const n = store.get('lf:count', 4), mine = store.get('lf:house', 'azure'), taken = [];
    const others = LF.HOUSES.map(h => h.key).filter(k => k !== mine).slice(0, n - 1), houses = [mine].concat(others);
    const players = houses.map((h, i) => { if (i === 0) return { name: myName(), bot: false }; const nm = botName(taken); taken.push(nm); return { name: nm, bot: true }; });
    startLocal({ players, houses, len: store.get('lf:len', 'standard'), traitor: !!store.get('lf:traitor', false) });
  };
  $('#netLabel').innerHTML = adapter.petWorld ? 'Playing inside <b>Pet World</b>.' : adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, rooms only work between tabs in this browser.' : '';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  $('#rulesBtn').onclick = () => rules();

  // ---- saved games and rooms (save.js) ----
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase !== 'play') return []; const a = LF.actor(st); const p = st.players[a]; return p && !p.bot && p.cid ? [p.cid] : []; };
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
      const ok = await room.edit(d => { if (d.rev > 0 && !(adapter.petWorld && d.status !== 'play')) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, options: { n: store.get('lf:count', 4), len: store.get('lf:len', 'standard'), traitor: !!store.get('lf:traitor', false) }, seats: [{ cid: ME, name: myName(), bot: false, house: store.get('lf:house', 'azure') }] }); });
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
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That game has already begun. Press Watch to see it.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { const n = (d.options && d.options.n) || 4; if (d.status !== 'lobby' || d.seats.length >= n) return false; if (d.seats.some(s => s.cid === ME)) return; const free = LF.HOUSES.map(h => h.key).find(k => !d.seats.some(s => s.house === k)); d.seats.push({ cid: ME, name: myName(), bot: false, house: free }); });
      if (!ok) { room.stop(); return toast('That room is full or already playing.'); }
    }
    enterRoom(room);
  }
  Watch.mount({ net: Net, adapter, me: ME, toast, name: myName, onDoc, enter: r => enterRoom(r), players: d => d.game && d.game.players,
    again: () => { S.game = null; onDoc(S.room.doc); },
    mask: d => { d.game = LF.view(d.game, null); } }); // someone watching sees none of anybody's secrets
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; room.start(1000); onDoc(room.doc); }
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null;
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => {
    if (d.status !== 'lobby' || d.host !== ME) return false;
    const n = (d.options && d.options.n) || 4, taken = d.seats.map(s => s.name), used = d.seats.map(s => s.house);
    const players = [], houses = [];
    for (const s of d.seats.slice(0, n)) { players.push({ name: s.name, bot: false, cid: s.cid }); houses.push(s.house); }
    for (const H of LF.HOUSES) { if (players.length >= n) break; if (used.includes(H.key)) continue; const nm = botName(taken); taken.push(nm); players.push({ name: nm, bot: true }); houses.push(H.key); }
    d.status = 'play'; d.paused = null; d.game = LF.newGame({ players, houses, len: (d.options && d.options.len) || 'standard', traitor: !!(d.options && d.options.traitor) });
  });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const host = doc.host === ME, o = doc.options || {}, n = o.n || 4;
    const opt = (k, v) => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME) return false; d.options = Object.assign({}, d.options, { [k]: v }); if (k === 'n') d.seats = d.seats.slice(0, v); });
    const seg = (box, opts, cur, key) => { box.innerHTML = ''; for (const [k, nm] of opts) { const b = el('button', 'btn small', nm); b.setAttribute('aria-pressed', String(cur) === String(k)); b.disabled = !host; b.onclick = () => opt(key, k); box.appendChild(b); } };
    seg($('#countOnline'), [[2, '2'], [3, '3'], [4, '4'], [5, '5']], n, 'n'); seg($('#lenOnline'), [['short', 'Short'], ['standard', 'Standard'], ['long', 'Long']], o.len || 'standard', 'len');
    $('#traitorOnline').checked = !!o.traitor; $('#traitorOnline').disabled = !host; $('#traitorOnline').onchange = e => opt('traitor', e.target.checked);
    const box = $('#lobbySeats'); box.innerHTML = '';
    for (let i = 0; i < n; i++) {
      const s = doc.seats[i], H = s ? LF.HOUSES.find(h => h.key === s.house) : null;
      const r = el('div', 'seat', `<span class="ic">${s ? '🧑‍🚀' : '🤖'}</span><div class="nm">${s ? esc(s.name) : 'A bot commander'}<small>${H ? H.name : 'a free house'}${s && s.cid === doc.host ? ' · host' : ''}${s && s.cid === ME ? ' · you' : ''}${s ? '' : ' · secret personality'}</small></div>`);
      r.style.setProperty('--c', H ? H.color : '#5a6a88');
      if (s && s.cid === ME) { const pick = el('div', 'row'); for (const HH of LF.HOUSES) { if (doc.seats.some(q => q.house === HH.key && q.cid !== ME)) continue; const b = el('button', 'btn small', HH.short); b.style.boxShadow = `inset 0 0 0 2px ${HH.color}`; b.setAttribute('aria-pressed', HH.key === s.house); b.onclick = () => S.room.edit(d => { const me = d.seats.find(q => q.cid === ME); if (!me || d.status !== 'lobby' || d.seats.some(q => q.house === HH.key && q.cid !== ME)) return false; me.house = HH.key; }); pick.appendChild(b); } r.appendChild(pick); r.style.flexWrap = 'wrap'; }
      box.appendChild(r);
    }
    $('#startOnline').classList.toggle('hidden', !host);
    $('#lobbyNote').textContent = host ? 'Empty seats are bots with secret personalities. Wait for friends, then start.' : 'Waiting for the host to start.';
  }
  function onDoc(doc) {
    doc = Watch.look(doc);
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); return leaveRoom(); }
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) showTitle(); if (!doc.seats.some(s => s.cid === ME)) { S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; } return renderLobby(doc); }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That game has already begun. Press Watch to see it.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) showGame();
      if (!S.game || doc.game.v !== S.game.v || doc.game.gid !== S.game.gid) { if (S.game && doc.game.gid !== S.game.gid) { S.overShown = false; S.reported = false; } S.game = doc.game; onState(); }
      const mep = doc.game.players.find(p => p.cid === ME);
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: `Online: ${mep.short} fleet`, detail: saveDetail(doc.game) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }
  const pausedNow = () => S.paused || (S.mode === 'online' && S.doc && !!S.doc.paused);
  function onlinePause(doc) {
    if (!doc.paused || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); if (doc.game.phase !== 'over') toast('Back to the Reach.'); scheduleBot(); refresh(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT);
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the game' : 'Paused by ' + doc.paused.by, text: 'Nobody can move until someone presses Resume. You can leave and come back later: the game waits in the room, under Continue on the start screen.', resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); }, quit: () => { S.pauseShown = false; leaveGame(); }, quitLabel: 'Leave for now' });
  }
  const saveDetail = st => `round ${Math.min(st.round, st.rounds)} of ${st.rounds} · ${LF.PRESETS[st.opts.len].name.toLowerCase()} map`;
  function pause() {
    const st = S.game; if (!st || st.phase === 'over') return;
    if (S.mode === 'online') { S.room && S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your game is saved on this device. Leave now and pick it up later from Continue on the start screen.', resume: () => { S.paused = false; refresh(); scheduleBot(); }, quit: () => { S.paused = false; leaveGame(); }, quitLabel: 'Save and quit' });
  }
  $('#pauseBtn').onclick = () => pause();
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    if (st.phase === 'over') return Saves.clearLocal();
    const me = st.players[S.viewer]; Saves.saveLocal({ v: 1, game: st, setup: S.setup }, { label: `${me ? me.short : 'Your'} fleet vs ${st.players.length - 1} bot${st.players.length > 2 ? 's' : ''}`, detail: saveDetail(st) });
  }
  function resumeLocal(p) {
    if (!p || !p.game) return;
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } S.doc = null; Saves.closePause();
    S.mode = 'local'; S.overShown = false; S.reported = false; S.paused = false; S.pauseShown = false; S.setup = p.setup || null; S.skipping = false; S.traitorShown = p.game.gid;
    if (R) R.setState(null);
    S.game = p.game; showGame(); onState(); toast('Welcome back, Commander. The relay is as you left it.');
  }
  function leaveGame() {
    clearTimeout(S.botT); Saves.closePause(); closeOverlay();
    if (S.mode === 'local' && S.game) { saveLocal(); Saves.flush(); }
    if (S.room) { S.room.stop(); S.room = null; } S.doc = null; S.paused = false;
    S.game = null; if (R) R.setState(null); showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); cont.render();
  }

  // ---- the title: stars drifting past, a carrier group crossing a nebula ----
  let titleRAF = null;
  function startTitle() {
    const cv = $('#titleCanvas'), c = cv.getContext('2d'), t0 = performance.now(); const stars = []; for (let i = 0; i < 260; i++) stars.push([Math.random(), Math.random(), Math.random()]);
    function ship(x, y, s, col) { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#1a2234'; c.beginPath(); c.moveTo(-60, -8); c.lineTo(40, -10); c.lineTo(70, -2); c.lineTo(70, 4); c.lineTo(40, 10); c.lineTo(-60, 9); c.closePath(); c.fill(); c.fillStyle = '#2c3850'; c.fillRect(-20, -18, 16, 9); c.fillStyle = col; c.fillRect(30, -9, 26, 3); c.fillRect(-50, -3, 70, 2); c.fillStyle = '#8fe6ff'; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(-62, -4 + k * 5, 2.6, 0, 7); c.fill(); } c.fillStyle = 'rgba(143,230,255,.25)'; c.beginPath(); c.ellipse(-80, 1, 26, 9, 0, 0, 7); c.fill(); c.fillStyle = '#ffd27a'; for (let k = 0; k < 8; k++) c.fillRect(-40 + k * 9, 6, 2, 1.5); c.restore(); }
    function fr(now) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); const t = (now - t0) / 1000;
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#04060f'); g.addColorStop(0.5, '#0a0f24'); g.addColorStop(1, '#130620'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (const [cx, cy, col, r] of [[0.75, 0.3, 'rgba(160,50,180,.22)', 0.5], [0.2, 0.7, 'rgba(40,140,200,.18)', 0.55], [0.55, 0.85, 'rgba(255,140,80,.1)', 0.4]]) { const rg = c.createRadialGradient(cx * w, cy * h, 0, cx * w, cy * h, r * Math.max(w, h)); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = rg; c.fillRect(0, 0, w, h); }
      for (const s of stars) { const x = ((s[0] - t * 0.004 * (0.3 + s[2])) % 1 + 1) % 1 * w, y = s[1] * h; c.fillStyle = `rgba(255,255,255,${0.25 + s[2] * 0.7})`; c.fillRect(x, y, 1 + s[2] * 1.4, 1 + s[2] * 1.4); }
      // a star with a planet, the lanes of the track
      const sx = w * 0.82, sy = h * 0.22; const sg = c.createRadialGradient(sx, sy, 0, sx, sy, 80); sg.addColorStop(0, 'rgba(255,240,200,.95)'); sg.addColorStop(0.15, 'rgba(255,200,120,.6)'); sg.addColorStop(1, 'rgba(255,160,60,0)'); c.fillStyle = sg; c.beginPath(); c.arc(sx, sy, 80, 0, 7); c.fill();
      c.strokeStyle = 'rgba(95,212,255,.25)'; c.setLineDash([6, 8]); c.lineDashOffset = -t * 12; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-20, h * 0.62); c.quadraticCurveTo(w * 0.5, h * 0.42, w + 20, h * 0.58); c.stroke(); c.setLineDash([]);
      const px = w * 0.18, py = h * 0.32, pr = Math.min(w, h) * 0.09; const pg = c.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr); pg.addColorStop(0, '#6aa0c8'); pg.addColorStop(0.6, '#2a4a6a'); pg.addColorStop(1, '#0a1020'); c.fillStyle = pg; c.beginPath(); c.arc(px, py, pr, 0, 7); c.fill(); c.fillStyle = 'rgba(200,40,170,.35)'; c.beginPath(); c.arc(px + pr * 0.3, py + pr * 0.2, pr * 0.35, 0, 7); c.fill();
      const k = (t * 0.035) % 1.4 - 0.2; ship(k * w, h * 0.52 + Math.sin(t) * 4, Math.min(w, h) / 520, '#4fc8ff'); ship((k - 0.12) * w, h * 0.6, Math.min(w, h) / 900, '#ffb23e'); ship((k + 0.1) * w, h * 0.47, Math.min(w, h) / 1100, '#6fe07b');
      titleRAF = requestAnimationFrame(fr);
    }
    cancelAnimationFrame(titleRAF); titleRAF = requestAnimationFrame(fr);
  }
  const stopTitle = () => cancelAnimationFrame(titleRAF);
  startTitle();

  // ================= GAME =================
  let R = null;
  function startLocal(setup, sure) {
    if (!sure && Saves.loadLocal()) return confirmSheet('Start a new game?', 'You have a saved game on this device. A new one replaces it.', 'Start new', () => startLocal(setup, true));
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } S.doc = null; S.mode = 'local'; S.overShown = false; S.reported = false; S.paused = false; S.pauseShown = false; S.setup = setup; S.skipping = false; S.traitorShown = null;
    if (R) R.setState(null);
    S.game = LF.newGame({ players: setup.players, houses: setup.houses, len: setup.len, traitor: setup.traitor, seed: setup.seed }); showGame(); onState(); saveLocal();
  }
  const fastBots = () => !!store.get('lf:fastBots', false);
  const scenesOn = () => store.get('lf:scenes', true) !== false;
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); stopTitle(); layout();
    if (!R) {
      const hooks = {
        safe: () => { const st = $('#stage').getBoundingClientRect(), o = { l: 0, t: 0, r: 0, b: 0 }; const vc = $('#viewCtl'); if (vc && vc.offsetWidth) { const r = vc.getBoundingClientRect(); if (r.width > r.height * 1.4) o.b = st.bottom - r.top + 4; else o.r = st.right - r.left + 4; } const co = $('#coach'); if (co && co.offsetWidth) o.t = Math.max(o.t, co.getBoundingClientRect().bottom - st.top + 4); return o; },
        blocked: () => { const st = $('#stage').getBoundingClientRect(), out = []; for (const e of document.querySelectorAll('#viewCtl button, #capText.on, #seqSkip:not(.hidden), #side.open, #card:not(.hidden), #toasts .toast, #coach:not(.hidden)')) { if (!e.offsetWidth) continue; const r = e.getBoundingClientRect(); out.push({ x0: r.left - st.left, x1: r.right - st.left, y0: r.top - st.top, y1: r.bottom - st.top }); } return out; },
        headline: (text, color, sub) => banner(text, sub, color), caption: t => setCaption(t),
        onTap, hover: onHover, inspect: (h, sx, sy) => onTap(h, sx, sy, true, true), tapWhileBusy: () => !myTurn(),
        idle: () => { if (S.skipping && (myTurn() || !S.game || S.game.phase !== 'play')) S.skipping = false; refresh(); scheduleBot(); maybeOver(); },
        sound: k => Snd[k] && Snd[k](), paused: () => pausedNow(), fastBots, isMine: pid => !!S.game && pid != null && pid >= 0 && mine(pid),
        seq: info => { if (window.__lfSeqLog) window.__lfSeqLog.push(Object.assign({ at: performance.now() }, info)); if (S.skipping && info && info.busy) setTimeout(() => R && R.skip(true), 0); $('#seqSkip').classList.toggle('hidden', !(info && info.busy) || myTurn() || (R && R.arenaOn())); },
        turn: e => { if (mine(e.pid)) { const s = e.sid != null ? S.game.stations[e.sid] : null; banner('Your turn', s ? `${s.name} is next in your relay: it must jump` : 'You have no station this turn', S.game.players[e.pid].color); Snd.turn(); } },
        card: f => showInfestation(f), watch: f => watchBattle(f), arena: on => { $('#game').classList.toggle('arena', on); $('#arenaSkip').classList.toggle('hidden', !on); $('#seqSkip').classList.add('hidden'); hideCard(); renderDock(); },
        battle: f => battleToast(f), shake: () => {}, ore: f => oreBeat(f),
        lost: () => { if (S.mode === 'local' && S.game) { saveLocal(); Saves.flush(); location.href = location.pathname + '?resume=1'; } else if (S.room) location.href = location.pathname + '?room=' + S.room.code + '&join=1'; else location.reload(); }
      };
      const flat = /[?&]flat=1/.test(location.search);
      R = (!flat && window.LFRender && window.LFRender.create($('#cv'), hooks)) || window.LFRender2D.create($('#cv'), hooks);
    } else R.resize();
    $('#viewCtl').classList.toggle('hidden', !R.is3D);
  }
  function layout() {
    const w = innerWidth, h = innerHeight, side = (w / h >= 1.15 && w >= 900) || (h <= 520 && w > h);
    const g = $('#game'), was = g.classList.contains('side'); g.classList.toggle('side', side);
    if (R && was !== side) R.resize();
  }
  addEventListener('resize', () => { if (!$('#game').classList.contains('hidden')) layout(); });
  const logOpen = open => { const sd = $('#side'), on = open == null ? !sd.classList.contains('open') : open; sd.classList.toggle('open', on); if (on) { renderLog(); const lg = $('#log'); lg.scrollTop = lg.scrollHeight; } };
  $('#logBtn').onclick = () => logOpen(); $('#logX').onclick = () => logOpen(false); $('#ticker').onclick = () => logOpen(true);
  function showTitle() { clearTimeout(S.botT); closeOverlay(); hideCard(); $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); startTitle(); }
  $('#zoomIn').onclick = () => R.zoom(1.35); $('#zoomOut').onclick = () => R.zoom(1 / 1.35);
  $('#rotL').onclick = () => R.rotate(-Math.PI / 4); $('#rotR').onclick = () => R.rotate(Math.PI / 4);
  $('#tiltBtn').onclick = () => R.tilt(); $('#homeBtn').onclick = () => R.home();
  $('#stBtn').onclick = () => { const s = activeOrNext(); if (s) R.flyStation(s.id); };
  $('#menuBtn').onclick = () => menu();
  $('#seqSkip').onclick = () => { S.skipping = true; R && R.skip(true); };
  $('#arenaSkip').onclick = () => { R && R.arenaSkip(); };
  $('#statCred').onclick = () => wealthSheet(); $('#statSwarm').onclick = () => swarmSheet(); $('#statCargo').onclick = () => wealthSheet();

  const mine = pid => { const p = S.game && S.game.players[pid]; if (!p) return false; return S.mode === 'local' ? !p.bot : !Watch.on && p.cid === ME; };
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);
  function viewerPid() { const st = S.game; if (!st) return null; if (S.mode === 'online') { const i = st.players.findIndex(p => p.cid === ME); return i < 0 ? null : i; } const h = st.players.find(p => !p.bot); return h ? h.id : 0; }
  const actorPid = () => (S.game ? LF.actor(S.game) : -1);
  const myTurn = () => { const a = actorPid(); return a >= 0 && !!S.game && mine(a); };
  const canAct = () => !!S.game && S.game.phase === 'play' && myTurn() && !S.acting && R && !R.busy() && !pausedNow();
  const me = () => (S.game && S.viewer != null ? S.game.players[S.viewer] : null);
  const vw = () => LF.view(S.game, S.viewer);
  const activeSt = () => { const st = S.game; return st && st.turn && st.turn.sid != null && mine(st.turn.pid) ? st.stations[st.turn.sid] : null; };
  function activeOrNext() { const st = S.game, p = me(); if (!st || !p) return null; const a = activeSt(); if (a) return a; for (let i = 0; i < p.relay.length; i++) { const s = st.stations[p.relay[(p.next + i) % p.relay.length]]; if (s && s.alive) return s; } return null; }

  function scheduleBot() {
    clearTimeout(S.botT); const st = S.game; if (!st || st.phase !== 'play') return;
    const a = LF.actor(st); if (a < 0 || !st.players[a].bot) return;
    let driver = isHost(); if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 8000) { const h = st.players.find(q => !q.bot && q.cid); driver = h && h.cid === ME; }
    if (!driver || pausedNow()) return;
    S.botT = setTimeout(() => { if (S.game !== st || pausedNow()) return; if (R.botWait()) return scheduleBot(); const act = Bots.botAction(st, a); if (act) commit(a, act, true); }, (S.skipping ? 30 : S.mode === 'local' ? 260 : 450) * (window.LF_TEST_SPEED || 1));
  }
  async function commit(pid, act, isBot) {
    if (S.acting && !isBot) return false; const st = S.game; if (!st) return false;
    if (pausedNow()) { if (!isBot) toast('The game is paused.'); return false; }
    const err = LF.check(st, pid, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return false; }
    if (!isBot) Snd.click();
    if (S.mode === 'local') { S.game = LF.apply(st, pid, act); saveLocal(); onState(); return true; }
    // compare-and-set: a waiting action (a plan) goes onto whatever the room holds now if it is still allowed; an action
    // of the player on turn needs the turn version it was made on (other seats' plans in between don't count)
    const wait = act.t === 'plan' || act.t === 'unplan';
    S.acting = !isBot; const tv = LF.turnVersion(st), gid = st.gid; let ok = false, why = null;
    try {
      ok = await S.room.edit(d => { why = null; if (d.paused || !d.game || d.game.gid !== gid) return false; if (!wait && LF.turnVersion(d.game) !== tv) return false; why = LF.check(d.game, pid, act); if (why) return false; d.game = LF.apply(d.game, pid, act); });
      if (!ok && !isBot) toast(wait ? (why ? `Your plan wasn't saved: ${why}` : "Someone moved at the same moment, so your plan wasn't saved. Tap Save plan again.") : "That didn't go through. Try again.");
    } finally { S.acting = false; refresh(); }
    return ok;
  }
  function onState() {
    const st = S.game; S.viewer = viewerPid();
    const v = LF.view(st, S.viewer); if (S.seenGid !== st.gid) { S.seenGid = st.gid; S.seenSeq = 0; S.awayBuf = []; S.away = null; S.hud = { cred: null, cargo: null }; }
    const fresh = v.fxq.filter(f => f.seq > S.seenSeq); S.seenSeq = v.fx.seq;
    const oreN = fresh.filter(f => (f.kind === 'collect' || f.kind === 'sell') && f.pid === S.viewer && f.ore != null).length;
    R.setState(v, S.viewer, uiFor());
    if (oreN && R.busy()) S.hudHold += oreN; else if (oreN) for (const f of fresh) if ((f.kind === 'collect' || f.kind === 'sell') && f.pid === S.viewer) oreBeat(f);
    trackAway(fresh, v); maybeTour();
    if (fresh.some(f => f.auto && f.pid === S.viewer && f.kind === 'jump') || (fresh.some(f => f.kind === 'turn' && f.pid === S.viewer) && v.plans[S.viewer] && v.plans[S.viewer].held)) { const l = v.log.filter(x => x.priv === S.viewer && /^📋/.test(x.text)).pop(); if (l) toast(l.text, 'ore'); }
    refresh(); scheduleBot(); maybeOver();
    if (st.phase === 'over' && S.mode === 'local') Saves.clearLocal();
    const p = me(); if (p && p.traitor && S.traitorShown !== st.gid && st.phase === 'play') { S.traitorShown = st.gid; setTimeout(traitorSheet, 400); }
  }
  function uiFor() {
    const st = S.game, u = { sel: S.sel }; if (!st) return u;
    const s = activeSt(); if (s) { u.active = s.id; if (st.turn.step === 'jump' && canPlan()) { u.from = s.sys; u.targets = LF.reach(st, s.sys).map(o => ({ to: o.to, via: o.via, ok: s.fuel >= (o.d === 1 ? 1 : 3) || o.d === 1 })); } }
    else { const n = activeOrNext(); if (n) u.next = n.id; }
    if (st.turn && st.turn.sid != null && !mine(st.turn.pid)) u.active = st.turn.sid;
    return u;
  }
  const canPlan = () => myTurn() && !pausedNow();
  function pushUI() { if (R) R.setUI(uiFor()); }

  // ---------- the HUD ----------
  function refresh() {
    const st = S.game; if (!st) return; const p = me();
    $('#roundTxt').textContent = `${Math.min(st.round, st.rounds)}/${st.rounds}`;
    refreshHud();
    $('#swarmTxt').textContent = `☣ ${st.outbreaks}/${LF.obMax(st)}`; $('#swarmTxt').className = st.outbreaks >= LF.obMax(st) - 2 ? 'warn' : 'hv'; $('#swarmTxt').title = `Outbreaks ${st.outbreaks} of ${LF.obMax(st)}: at ${LF.obMax(st)} the Reach falls. Escalation ${st.E}.`;
    const wb = $('#whoBar'); wb.innerHTML = ''; const act = LF.actor(st);
    for (const q of st.players) { const c = el('button', 'chip' + (q.id === act && st.phase === 'play' ? ' turn' : '') + (q.out ? ' out' : ''), `<i></i><b>${esc(q.short)}</b><span> ${esc(q.name)}</span>`); c.style.setProperty('--c', q.color); c.title = `${q.hname}: ${q.name}${q.bot ? ' (bot)' : ''}`; c.onclick = () => showCard(playerCard(q.id), null, null, true); wb.appendChild(c); }
    const lg = st.log.filter(l => l.priv == null || l.priv === S.viewer); const last = lg[lg.length - 1]; $('#ticker').textContent = last ? last.text : '';
    if ($('#side').classList.contains('open')) renderLog();
    renderDock(); pushUI();
  }
  // ---------- the credits and cargo counters: they hold still until the ore beats play, then tick up ----------
  const myCargo = (st, pid, skip) => st.stations.filter(s => s.alive && s.pid === pid && s.id !== skip).reduce((n, s) => n + (s.cargo || 0), 0);
  function refreshHud() {
    const st = S.game, p = me(); if (!st || !p) return;
    const hold = S.hudHold > 0 && R && R.busy(); if (!hold) S.hudHold = 0;
    if (!hold && !S.ticking.cred) { S.hud.cred = p.credits; $('#credTxt').textContent = cr(p.credits); }
    if (!hold && !S.ticking.cargo) { const cg = myCargo(st, p.id); S.hud.cargo = cg; $('#cargoTxt').textContent = `◆ ${cg}`; }
  }
  function tick(field, to) {
    const out = field === 'cred' ? $('#credTxt') : $('#cargoTxt'), box = field === 'cred' ? $('#statCred') : $('#statCargo'), fmt = field === 'cred' ? cr : n => `◆ ${n}`;
    const from = S.hud[field] == null ? to : S.hud[field]; S.hud[field] = to; if (from === to) { out.textContent = fmt(to); return; }
    S.ticking[field]++; const t0 = performance.now(), dur = 1000 * Math.max(0.25, window.LF_TEST_SPEED || 1);
    box.classList.remove('bump', 'bumpDown'); void box.offsetWidth; box.classList.add(to > from ? 'bump' : 'bumpDown');
    const fr = now => { const k = Math.min(1, (now - t0) / dur); out.textContent = fmt(Math.round(from + (to - from) * k)); if (k < 1) requestAnimationFrame(fr); else { S.ticking[field]--; setTimeout(() => box.classList.remove('bump', 'bumpDown'), 600); refreshHud(); } };
    requestAnimationFrame(fr);
  }
  // a lift or a sale of yours, as its beat plays: a toast, the counters tick, the station card and log say it too
  function oreBeat(f) {
    const st = S.game; if (!st || !mine(f.pid) || f.ore == null) return;
    S.hudHold = Math.max(0, S.hudHold - 1);
    const others = myCargo(st, f.pid, f.sid), names = (f.from || []).map(([id]) => st.map.planets[id].name);
    const text = f.kind === 'collect' ? `+${f.ore} ore lifted from ${names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0] || 'your worlds'} (cargo ${f.cargo})` : `+${f.ore} ₵ sold at ${f.where || 'the market'}`;
    S.oreLog.push({ kind: f.kind, text, at: Date.now() }); toast(text, 'ore');
    if (f.kind === 'collect') tick('cargo', others + (f.cargo || 0)); else { tick('cargo', others); if (f.credits != null) tick('cred', f.credits); }
  }
  // the others' turns, gathered for "While you were away" at the start of yours
  function trackAway(fresh, v) {
    for (const f of fresh) {
      if (f.kind === 'turn' && f.pid === S.viewer) { const lines = Help.away(S.awayBuf, v, S.viewer); S.away = lines.length ? { lines, round: v.round } : null; S.awayClosed = false; S.awayBuf = []; }
      else if (f.kind === 'end' && f.pid === S.viewer) { S.away = null; S.awayBuf = []; }
      else S.awayBuf.push(f);
    }
    if (S.awayBuf.length > 500) S.awayBuf.splice(0, S.awayBuf.length - 500);
  }
  // the Swarm index as this seat can tell it (unscouted worlds count as unknown)
  function knownSwarm() { const v = vw(); let n = 0, unk = 0; for (const p of v.map.planets) { if (!LF.isGround(p)) continue; const q = v.pl[p.id]; if (q.bugs == null) { unk++; continue; } n += q.bugs + (q.hive > 0 ? 6 : 0); } return unk ? `${n}+?` : String(n); }
  function renderLog() { const st = S.game; if (!st) return; const lg = $('#log'); lg.innerHTML = ''; let r = -1; for (const l of st.log) { if (l.priv != null && l.priv !== S.viewer) continue; if (l.r !== r) { r = l.r; lg.appendChild(el('div', 'rd', `ROUND ${r}`)); } lg.appendChild(el('div', l.big ? 'big' : '', esc(l.text))); } }
  function setCaption(t) { const c = $('#capText'); if (t) { c.textContent = t; c.classList.add('on'); } else c.classList.remove('on'); }

  // ---------- the dock ----------
  function btn(t, cls, fn, title, dis) { const b = el('button', 'btn ' + (cls || ''), t); b.onclick = fn; if (title) b.title = title; if (dis) b.disabled = true; return b; }
  function renderRelay() {
    const st = S.game, p = me(), box = $('#relay'); box.innerHTML = ''; if (!p) return;
    const act = activeSt(), nxt = act ? null : activeOrNext();
    for (const id of st.stations.filter(s => s.pid === p.id).map(s => s.id).slice(-6).sort((a, b) => (p.relay.indexOf(a) < 0 ? 99 : p.relay.indexOf(a)) - (p.relay.indexOf(b) < 0 ? 99 : p.relay.indexOf(b))).slice(0, 4)) {
      const s = st.stations[id], n = p.relay.indexOf(id);
      const b = el('button', 'rs' + (act && act.id === id ? ' act' : '') + (nxt && nxt.id === id ? ' next' : '') + (s.alive ? '' : ' dead'), `<b><em>${n >= 0 ? '①②③④⑤⑥⑦⑧'[n] : '✕'}</em> ${esc(s.name)}</b>${s.alive ? `${esc(st.map.systems[s.sys].name)} · ${LF.sumShips(s.ships)} ships<div class="bars"><i title="fuel"><span style="width:${100 * s.fuel / LF.STATION.fuel}%;--g:#ffd36b;background:#ffd36b"></span></i><i title="hull"><span style="width:${100 * s.hull / LF.STATION.hull}%"></span></i></div>` : 'destroyed'}`);
      b.style.setProperty('--c', p.color); b.title = s.alive ? `${s.name}: ${LF.sumShips(s.ships)} ships, fuel ${s.fuel}/${LF.STATION.fuel}, hull ${s.hull}/${LF.STATION.hull}` : `${s.name} was destroyed`;
      b.onclick = () => { if (!s.alive) return; R.flyStation(id); showCard(stationCard(id), null, null, true); }; box.appendChild(b);
    }
  }
  function renderDock() { renderDock0(); renderAway(); renderCoach(); tourHi(); }
  function renderDock0() {
    renderRelay();
    const st = S.game, p = me(), hint = $('#hint'), panel = $('#panel'), tabs = $('#dtabs'); panel.innerHTML = ''; tabs.classList.add('hidden');
    if (!st || !p) return;
    if (R && R.arenaOn()) { hint.innerHTML = '<b>Battle!</b> The fight plays out below; the results come back to the station when it ends.'; panel.appendChild(btn('Skip battle ▸', 'gold', () => R.arenaSkip())); return; }
    if (st.phase === 'over') { hint.innerHTML = '<b>The game is over.</b> See the results.'; panel.appendChild(btn('Results', 'go', () => gameOver())); return; }
    if (p.out) { hint.innerHTML = 'Your fleet is gone. You can watch the rest of the game.'; return; }
    const a = LF.actor(st), A = st.players[a];
    if (!myTurn()) {
      const s = st.turn.sid != null ? st.stations[st.turn.sid] : null; hint.innerHTML = '';
      // whose turn, what they've done, and the Swarm: the panel stays useful while the others move
      const tc = el('div', 'turnCard', `<i></i><div><b>${esc(A.short)}</b> <small>${esc(A.name)}${A.bot ? ' · bot' : ''}</small><span>${s ? `${esc(s.name)} in ${esc(st.map.systems[s.sys].name)} · ${LF.sumShips(s.ships)} ships` : 'no station this turn'}</span></div><em>Round ${Math.min(st.round, st.rounds)}/${st.rounds}</em>`); tc.style.setProperty('--c', A.color); panel.appendChild(tc);
      const lg = st.log.filter(l => (l.priv == null || l.priv === S.viewer) && l.r === st.round).slice(-5);
      if (lg.length) { const box = el('div', 'botlog', `<h5>This round</h5>${lg.map(l => `<p class="${l.big ? 'big' : ''}">${esc(l.text)}</p>`).join('')}`); box.onclick = () => logOpen(true); panel.appendChild(box); }
      const v = vw(), mx = LF.obMax(st), recent = v.discard.slice(-4).reverse();
      const sw = el('button', 'swarmBox', `<h5>☣ The Swarm <small>tap for the deck</small></h5><div class="meter">${Array.from({ length: mx }, (_, i) => `<i class="${i < st.outbreaks ? (i >= mx - 2 ? 'hot' : 'on') : ''}"></i>`).join('')}</div><p>Outbreaks <b>${st.outbreaks}/${mx}</b> · deck <b>${st.deck.length}</b> · discard <b>${v.discard.length}</b> · escalation <b>${st.E}</b></p>${recent.length ? `<p class="disc">Last cards: ${recent.map(id => `<span>${esc(v.map.planets[id].name)}${v.pl[id].hive > 0 ? ' 👑' : ''}</span>`).join('')}</p>` : ''}`);
      sw.onclick = () => swarmSheet(); panel.appendChild(sw);
      panel.appendChild(planBox(st, p));
      const row = el('div', 'acts'); row.appendChild(btn('My stations', 'small', () => { const n = activeOrNext(); if (n) { R.flyStation(n.id); showCard(stationCard(n.id), null, null, true); } })); row.appendChild(btn('The Reach', 'small', () => R.home())); panel.appendChild(row); return;
    }
    const s = activeSt(), busy = !canAct();
    if (!s) {
      hint.innerHTML = `<b>No station flies this turn.</b> All your stations are gone. ${p.credits >= LF.REBUILD ? `Commission one at a base (${LF.REBUILD} ₵).` : `A new one costs ${LF.REBUILD} ₵ at one of your bases.`}`;
      const row = el('div', 'acts'); for (const q of st.pl) if (q.base && q.base.owner === p.id) row.appendChild(btn(`Commission at ${st.map.planets[q.id].name}`, 'gold', () => commit(p.id, { t: 'rebuild', planet: q.id }), null, !!LF.check(st, p.id, { t: 'rebuild', planet: q.id }) || busy));
      row.appendChild(btn('End turn', 'go grow', () => commit(p.id, { t: 'end' }), null, busy)); panel.appendChild(row); return;
    }
    const sysN = st.map.systems[s.sys].name;
    if (st.turn.step === 'jump') {
      hint.innerHTML = `<b>${esc(s.name)}</b> must jump on from <b>${esc(sysN)}</b>. Pick a system (gold rings on the map). Fuel <b>${s.fuel}/${LF.STATION.fuel}</b>: one lane costs 1, two lanes 3.`;
      const held = vw().plans[p.id]; if (held && held.held) hint.innerHTML = `<b>📋 Your plan waits for you:</b> ${esc(held.held)}. Jump to <b>${esc(st.map.systems[held.to].name)}</b> as planned, or pick another. ` + hint.innerHTML;
      const box = el('div', 'jumps');
      for (const o of LF.reach(st, s.sys)) {
        const cost = o.d === 1 ? LF.FUEL.one : LF.FUEL.two, can = s.fuel >= cost, coast = !can && o.d === 1;
        const b = el('button', '', `${esc(st.map.systems[o.to].name)}${o.via != null ? ` <small>via ${esc(st.map.systems[o.via].name)}, 2 lanes · ⛽${cost}</small>` : ` <small>1 lane · ⛽${cost}</small>`}<small>${esc(sysNote(o.to))}</small>`);
        b.disabled = busy || (!can && !coast); if (coast) b.innerHTML += '<small style="color:#ff9a8a">coast on empty tanks: −3 hull</small>';
        if (held && held.to === o.to) { b.classList.add('planned'); b.innerHTML = '📋 ' + b.innerHTML + '<small>your plan</small>'; }
        b.onclick = () => commit(p.id, can ? { t: 'jump', to: o.to } : { t: 'coast', to: o.to });
        b.onmouseenter = () => R.flySys && null; box.appendChild(b);
      }
      panel.appendChild(box); return;
    }
    // acting in the system
    const yard = Help.shipyard(vw(), p.id, s);
    const T = [['worlds', '🪐 Worlds'], ['station', '🛰 Station'], ['yard', '🛒 Shipyard']]; const rivals = st.stations.filter(x => x.alive && x.sys === s.sys && x.pid !== p.id); if (rivals.length || st.pl.some(q => st.map.planets[q.id].sys === s.sys && LF.unitsOfWorld(st, q.id).length && ownerOf(q) !== p.id)) T.push(['rivals', `⚔ Rivals${rivals.length ? ' ' + rivals.length : ''}`]);
    if (!T.some(x => x[0] === S.tab)) S.tab = 'worlds';
    tabs.classList.remove('hidden'); tabs.innerHTML = ''; for (const [k, n] of T) { const b = el('button', k === 'yard' && yard.open ? 'open' : '', n); b.setAttribute('aria-selected', S.tab === k); if (k === 'yard') b.title = yard.open ? `Buy ships at ${yard.where}` : yard.why; b.dataset.tab = k; b.onclick = () => { S.tab = k; renderDock(); }; tabs.appendChild(b); }
    hint.innerHTML = `<b>${esc(s.name)}</b> is in <b>${esc(sysN)}</b>${st.map.systems[s.sys].core ? ' (Meridian Yards: ships, fuel, repairs, cargo sold)' : st.map.systems[s.sys].port ? ' (a trade port: fuel, cargo sold)' : ''}. ${S.tab === 'worlds' ? 'Land troopers to clear the bugs, miners to dig.' : S.tab === 'station' ? 'Refuel, repair, upgrade, probe.' : S.tab === 'yard' ? (yard.open ? 'Buy ships for this station.' : 'Ships are sold at the Core or your bases.') : 'Attack a rival here.'}`;
    if (p.traitor) hint.innerHTML += ` <span class="hv">🕷 You are the traitor${st.turn.stirred ? '' : ': you may stir a nest'}.</span>`;
    if (S.tab === 'worlds') worldsTab(panel, st, p, s, busy, yard); else if (S.tab === 'station') stationTab(panel, st, p, s, busy); else if (S.tab === 'yard') yardTab(panel, st, p, s, busy, yard); else rivalsTab(panel, st, p, s, busy);
    const end = el('div', 'acts endrow'); end.appendChild(el('span', 'grow')); const eb = btn('End turn ▸', 'go', () => commit(p.id, { t: 'end' }), null, busy); eb.id = 'endTurn'; end.appendChild(eb); panel.appendChild(end);
  }
  const ownerOf = q => (q.holder != null ? q.holder : q.base ? q.base.owner : null);
  function sysNote(sys) {
    const v = vw(), S2 = v.map.systems[sys], ps = LF.planetsIn(v, sys).filter(LF.isGround); const bits = [];
    if (S2.core) bits.push('shipyard'); else if (S2.port) bits.push('trade port');
    const mineN = ps.filter(p => ownerOf(v.pl[p.id]) === S.viewer).length; if (mineN) bits.push(`${mineN} of yours`);
    const ore = ps.reduce((n, p) => n + (v.pl[p.id].holder === S.viewer ? v.pl[p.id].ore || 0 : 0), 0); if (ore) bits.push(`◆${ore} waiting`);
    const unk = ps.filter(p => v.pl[p.id].bugs == null).length; if (unk) bits.push(`${unk} unscouted`);
    const riv = v.stations.filter(x => x.alive && x.sys === sys && x.pid !== S.viewer).length; if (riv) bits.push(`⚔ ${riv} rival`);
    return bits.join(' · ') || `${ps.length} worlds`;
  }
  function planetLine(v, id) {
    const pl = v.map.planets[id], q = v.pl[id], own = ownerOf(q), P = v.players;
    const b = [], lv = LF.level(q); b.push(q.bugs == null ? '<span class="bug">🪲 unscouted</span>' : q.bugs > 0 ? `<span class="bug">🪲 ${q.bugs} bugs ${'●'.repeat(lv)}${'○'.repeat(3 - lv)}</span>` : '✓ no bugs'); if (q.hive > 0) b.push('<span class="bug">👑 hive mother</span>');
    if (pl.rich != null) b.push(`◆ richness ${pl.rich}`); b.push(pl.site ? 'base site' : 'no site');
    if (own != null) b.push(`<span style="color:${P[own].color}">${esc(P[own].short)}</span>${q.trp ? ` 🪖${q.trp}` : ''}${q.min ? ` ⛏${q.min}` : ''}${q.pik ? ` 🛡${q.pik}` : ''}${q.sct ? ` 🛰${q.sct}` : ''}`);
    if (q.base) b.push(`🏠 base${q.base.owner != null ? '' : ' (abandoned)'}${q.bugs > 0 || q.hive > 0 ? ' <span class="bug">suppressed</span>' : ''}${LF.defCount(q.base) ? ' + ' + LF.defCount(q.base) + ' def.' : ''}`);
    if (q.ore && own === S.viewer) b.push(`◆${q.ore} waiting`);
    return b.join(' · ');
  }
  // the base button: on every world with a site (no base yet) in your station's system; when a requirement is missing
  // it stays tappable and says what is missing (a toast and the world's card) instead of greying out silently
  function baseBtn(st, p, s, plid, busy, small) {
    const c = Help.baseChecklist(vw(), p.id, plid, s), bad = c.items.filter(i => !i.ok);
    const b = btn(c.ok ? `🏗 Build base · ${LF.BASE.cost} ₵` : `🏗 Base <small>${bad.length} missing</small>`, (small ? 'small ' : '') + (c.ok ? 'gold' : 'dis'), () => {
      if (c.ok) { if (busy) return; hideCard(); return commit(p.id, { t: 'base', planet: plid }); }
      toast(`Base on ${st.map.planets[plid].name}: ${bad.map(i => i.text).join(' · ')}`);
    }, c.ok ? `Found a base on ${st.map.planets[plid].name}` : bad.map(i => i.text).join('\n'), c.ok && busy);
    b.dataset.base = plid; if (!c.ok) b.setAttribute('aria-disabled', 'true'); return b;
  }
  const chkHTML = (c, skip) => `<div class="chk">${c.items.filter(i => !(skip || []).includes(i.key)).map(i => `<span class="${i.ok ? 'y' : 'n'}">${esc(i.text)}</span>`).join('')}</div>`;
  function worldsTab(panel, st, p, s, busy, yard) {
    const v = vw(), list = el('div', 'list');
    list.appendChild(minersRow(v, p, s));
    if (yard && yard.open) { const yb = el('button', 'yardBanner', `<b>🛒 Shipyard open</b> <span>${esc(yard.where)} · ${p.credits} ₵ · 🪖 ${yard.caps.trp[0]}/${yard.caps.trp[1]} · ⛏ ${yard.caps.min[0]}/${yard.caps.min[1]}</span><em>Buy ▸</em>`); yb.onclick = () => { S.tab = 'yard'; renderDock(); }; list.appendChild(yb); }
    for (const pl of LF.planetsIn(v, s.sys)) {
      if (!LF.isGround(pl)) { list.appendChild(el('div', 'prow', `<div class="h">${pl.kind === 'core' ? '🛠' : '🛰'} ${esc(pl.name)}<small>${KIND[pl.kind]}</small></div><div class="s">${pl.kind === 'core' ? 'Buy ships (🛒 Shipyard tab), refuel, repair; your cargo sells here.' : 'Fuel only (no ships); your cargo sells here.'}</div>`)); continue; }
      const q = v.pl[pl.id], own = ownerOf(q), ws = Help.worldStatus(v, p.id, pl.id);
      const r = el('div', 'prow', `<div class="h">${esc(pl.name)}<small>${KIND[pl.kind]}</small></div><div class="s">${planetLine(v, pl.id)}</div>${ws.kind ? `<div class="ws lv-${ws.level}">${esc(ws.text)}</div>` : ''}`);
      r.dataset.pl = pl.id; if (own != null) r.style.setProperty('--c', v.players[own].color);
      const bb = el('div', 'b');
      const rivalHeld = own != null && own !== p.id;
      if (!rivalHeld || s.ships.trp > 0) bb.appendChild(btn(rivalHeld ? '🪖 Invade' : '⬇ Land', rivalHeld ? 'small red' : 'small go', () => dropSheet(pl.id), rivalHeld ? 'Land troopers on a rival\'s world' : 'Drop ships on this world', busy || (rivalHeld && (!s.ships.trp || !!LF.check(st, p.id, { t: 'drop', planet: pl.id, ships: { trp: 1 } })))));
      if (q.holder === p.id && q.trp + q.min + q.pik + q.sct > 0) bb.appendChild(btn('⬆ Pick up', 'small', () => liftSheet(pl.id), 'Pick your ships back up', busy));
      if (pl.site && !q.base) bb.appendChild(baseBtn(st, p, s, pl.id, busy, true));
      if (q.base && q.base.owner === p.id) bb.appendChild(btn('🛡 Defences', 'small', () => defSheet(pl.id), 'Build planetary defences', busy));
      if (rivalHeld && LF.unitsOfWorld(st, pl.id).length) bb.appendChild(btn('⚔ Attack orbit', 'small red', () => attackSheet({ planet: pl.id }), 'Fight its pickets and orbital guns', busy || st.turn.attacked));
      if (p.traitor && !st.turn.stirred) bb.appendChild(btn('🕷 Stir', 'small hive', () => confirmSheet('Stir the nest?', `${3 + st.E} more bugs on ${pl.name}. Nobody will know it was you.`, 'Stir it', () => commit(p.id, { t: 'stir', planet: pl.id })), 'Traitor: add bugs here', busy));
      bb.appendChild(btn('ⓘ', 'small', () => { R.flyPlanet(pl.id); showCard(planetCard(pl.id), null, null, true); }, 'Show this world'));
      r.appendChild(bb);
      // the base checklist, under the buttons, on worlds you hold
      if (pl.site && !q.base && q.holder === p.id) r.appendChild(el('div', '', chkHTML(Help.baseChecklist(v, p.id, pl.id, s), ['station', 'site'])));
      list.appendChild(r);
    }
    panel.appendChild(list);
  }
  // the shipyard: at the Core or one of your bases; elsewhere it explains where ships are sold
  function yardTab(panel, st, p, s, busy, y) {
    panel.appendChild(el('div', 'yardHead' + (y.open ? ' open' : ''), y.open
      ? `<b>🛒 Shipyard · ${esc(y.where)}</b><span>${p.credits} ₵ · room aboard ${esc(s.name)}: ${y.room} · Troopers ${y.caps.trp[0]}/${y.caps.trp[1]} · Miners ${y.caps.min[0]}/${y.caps.min[1]}</span>`
      : `<b>🛒 No shipyard here</b><span>Ships are sold at the Core (Meridian Yards) or your own bases${y.port ? '; this trade port sells only fuel' : ''}.${y.near ? ` Nearest for you: ${esc(y.near.name)}, ${y.near.d} jump${y.near.d === 1 ? '' : 's'} away.` : ''}</span>`));
    const box = el('div', 'yard');
    for (const x of y.ships) {
      const r = el('div', 'yr' + (x.err ? ' no' : ''), `<div class="nm">${x.ico} ${esc(x.name)}${LF.CAPS[x.k] ? ` <em>${y.caps[x.k][0]}/${y.caps[x.k][1]}</em>` : ''}<small>${esc(x.blurb)}</small>${x.err && y.open ? `<small class="why">${esc(x.err)}</small>` : ''}</div>`);
      const b = btn(`${x.err ? '' : 'Buy · '}${x.cost} ₵`, 'small ' + (x.err ? 'dis' : 'go'), () => { if (x.err) return toast(x.err); if (!busy) commit(p.id, { t: 'buy', ship: x.k, n: 1 }); }, x.err || `Buy a ${x.name.toLowerCase()} for ${s.name}`);
      b.dataset.buy = x.k; if (x.err) b.setAttribute('aria-disabled', 'true'); r.appendChild(b);
      // several in one tap: x3, x5 and Max (the most you can buy here: credits, room aboard, the caps; up to 6)
      if (!x.err && y.open) { let mx = 1; while (mx < 6 && !LF.check(st, p.id, { t: 'buy', ship: x.k, n: mx + 1 })) mx++; const many = el('div', 'many'); for (const n of [3, 5, mx].filter((n, i, a) => n > 1 && n <= mx && a.indexOf(n) === i)) { const m = btn(`${n === mx && n !== 3 && n !== 5 ? 'Max ' : ''}×${n} · ${x.cost * n} ₵`, 'small go', () => { if (!busy) commit(p.id, { t: 'buy', ship: x.k, n }); }, `Buy ${n} ${x.name.toLowerCase()}s for ${s.name} in one go`); m.dataset.buyN = n; many.appendChild(m); } if (many.children.length) r.appendChild(many); }
      box.appendChild(r);
    }
    panel.appendChild(box);
    panel.appendChild(el('p', 'fine', `People are limited: at most ${LF.CAPS.trp} trooper companies and ${LF.CAPS.min} miners in all, aboard and landed. Income comes only from ore and bases.`));
  }
  // ---------- while you wait: plan your next station's jump (the Tempo pass, Dec 4, 2026) ----------
  // The engine's 'plan' rule: only your next station, only while someone else is on turn, private to you; it runs on
  // your turn right after your cards, and waits for you if a card hits its route.
  const canWait = () => !!S.game && S.game.phase === 'play' && !myTurn() && !pausedNow() && !!me() && !me().out;
  function planText(v, pl) { const s = v.stations[pl.sid], L = pl.land; return `${esc(s ? s.name : 'Your station')} → <b>${esc(v.map.systems[pl.to].name)}</b>${pl.coast ? ' (coasting)' : ''}${L ? `, then land ${[L.ships.trp ? `${L.ships.trp} 🪖` : '', L.ships.min ? `${L.ships.min} ⛏` : ''].filter(Boolean).join(' + ')} on ${esc(v.map.planets[L.planet].name)}` : ''}${pl.end ? ', then end the turn' : ''}`; }
  function planBox(st, p) {
    const v = vw(), pl = v.plans[p.id], nx = LF.nextStation(st, p.id);
    if (!nx) return el('div', 'planBox', '<p>No station of yours flies next turn.</p>');
    const box = el('div', 'planBox' + (pl ? ' set' : ''), pl
      ? `<h5>📋 Your next turn is planned</h5><p>${planText(v, pl)}. It goes right after your infestation cards; a card on the route makes it wait for you.</p>`
      : `<h5>📋 You can plan now, before your turn</h5><p><b>${esc(nx.name)}</b> flies next (in ${esc(st.map.systems[nx.sys].name)}). Pick its jump and a landing now, so your turn starts moving at once.</p>`);
    const row = el('div', 'acts'); const b = btn(pl ? 'Change plan' : `Plan ${esc(nx.name)}'s jump ▸`, pl ? 'small' : 'small gold', () => planSheet(), null, !canWait()); b.id = 'planBtn'; row.appendChild(b);
    if (pl) { const c = btn('Cancel plan', 'small', () => commit(p.id, { t: 'unplan' }), null, !canWait()); c.id = 'unplanBtn'; row.appendChild(c); }
    box.appendChild(row); return box;
  }
  function planSheet() {
    const st = S.game, p = me(); if (!st || !p || !canWait()) return; const v = vw(), s = LF.nextStation(st, p.id); if (!s) return;
    const old = v.plans[p.id] && v.plans[p.id].sid === s.id ? v.plans[p.id] : null;
    let to = old ? old.to : null, land = old && old.land ? old.land : null, end = !!(old && old.end);
    const o = overlay(`<div class="sheet planSheet"><h2>📋 Plan ${esc(s.name)}'s next jump</h2><p>It flies on your next turn from <b>${esc(st.map.systems[s.sys].name)}</b> (fuel ${s.fuel}/${LF.STATION.fuel}). The plan runs right after your infestation cards. If a card hits a system on the route, it waits for you to choose again. Only you can see it.</p><div class="jumps" id="pj"></div><div id="pland"></div><label class="lbl endopt"><input type="checkbox" id="pend"> Then end my turn</label><div class="ends"><button class="btn" data-close>Not now</button><button class="btn go" id="pgo">Save plan</button></div></div>`);
    const jb = o.querySelector('#pj'), lb = o.querySelector('#pland'), eb = o.querySelector('#pend'), gb = o.querySelector('#pgo');
    const act = () => { const r = LF.reach(st, s.sys).find(x => x.to === to); const coast = !!r && r.d === 1 && s.fuel < LF.FUEL.one; const a = { t: 'plan', sid: s.id, to, coast, end }; if (land) a.land = land; return a; };
    const draw = () => {
      jb.innerHTML = '';
      for (const r of LF.reach(st, s.sys)) {
        const cost = r.d === 1 ? LF.FUEL.one : LF.FUEL.two, coast = s.fuel < cost && r.d === 1, can = s.fuel >= cost || coast;
        const b = el('button', to === r.to ? 'planned' : '', `${esc(st.map.systems[r.to].name)} <small>${r.via != null ? `via ${esc(st.map.systems[r.via].name)}, 2 lanes` : '1 lane'} · ⛽${cost}${coast ? ' · coast: −3 hull' : ''}</small><small>${esc(sysNote(r.to))}</small>`);
        b.setAttribute('aria-pressed', to === r.to); b.disabled = !can; b.dataset.to = r.to; b.onclick = () => { if (to !== r.to) land = null; to = r.to; draw(); }; jb.appendChild(b);
      }
      lb.innerHTML = '';
      if (to != null) {
        lb.appendChild(el('div', 'lbl', `When it reaches ${esc(st.map.systems[to].name)} (optional)`));
        const opts = el('div', 'opts'), none = el('button', '', 'Nothing yet<small>I\'ll decide when I get there</small>'); none.setAttribute('aria-pressed', !land); none.onclick = () => { land = null; draw(); }; opts.appendChild(none);
        for (const pl of LF.planetsIn(v, to)) {
          if (!LF.isGround(pl)) continue; const q = v.pl[pl.id], own = ownerOf(q); if (q.bugs == null || (own != null && own !== p.id)) continue;
          const choices = [];
          if (q.bugs === 0 && !(q.hive > 0) && s.ships.min > 0) { const n = Math.min(s.ships.min, Math.max(1, LF.BASE.miners - (q.holder === p.id ? q.min : 0))), t = q.holder === p.id && q.trp > 0 ? 0 : Math.min(1, s.ships.trp); choices.push({ ships: t ? { min: n, trp: t } : { min: n }, text: `⛏ Land ${n} miner${n === 1 ? '' : 's'}${t ? ' + 1 trooper' : ''} on ${pl.name}`, sub: 'it was clear when you last saw it' }); }
          if ((q.bugs > 0 || q.hive > 0) && s.ships.trp > 0) { const n = Math.min(s.ships.trp, Math.max(1, Math.ceil(q.bugs / 4))); choices.push({ ships: { trp: n }, text: `🪖 Land ${n} trooper compan${n === 1 ? 'y' : 'ies'} on ${pl.name}`, sub: `${q.bugs} bugs when you last saw it: clear them`, order: q.hive > 0 ? 'raid' : 'clear' }); }
          for (const c of choices) { const L = { planet: pl.id, ships: c.ships, order: c.order || 'clear' }, on = !!land && land.planet === pl.id && JSON.stringify(land.ships) === JSON.stringify(c.ships); const b = el('button', '', `${esc(c.text)}<small>${esc(c.sub)}</small>`); b.setAttribute('aria-pressed', on); b.dataset.land = pl.id; b.onclick = () => { land = L; draw(); }; opts.appendChild(b); }
        }
        if (opts.children.length === 1) lb.appendChild(el('p', 'note', 'Nothing to land there that you can plan now: scouted worlds you or nobody holds, with miners or troopers aboard.')); else lb.appendChild(opts);
      }
      eb.checked = end; gb.disabled = to == null || !!LF.check(st, p.id, act());
      const e = to != null && LF.check(st, p.id, act()); if (e) gb.title = e;
    };
    eb.onchange = () => { end = eb.checked; draw(); };
    gb.onclick = async () => { if (to == null) return; const a = act(), e = LF.check(S.game, p.id, a); if (e) return toast(e); closeOverlay(o); if (await commit(p.id, a)) toast(`📋 Planned: ${s.name} jumps to ${st.map.systems[to].name}${land ? ' and lands' : ''}${end ? ', then ends the turn' : ''}. It runs on your turn.`); };
    draw();
  }
  // "While you were away": what happened to you on the others' turns
  function renderAway() {
    const box = $('#away'), st = S.game;
    if (!st || st.phase !== 'play' || !myTurn() || !S.away || S.awayClosed || (R && R.arenaOn())) { box.classList.add('hidden'); return; }
    const L = S.away.lines, show = L.slice(0, 4);
    box.innerHTML = `<h5>While you were away <button aria-label="Close">✕</button></h5>${show.map(l => `<p>${esc(l)}</p>`).join('')}${L.length > show.length ? `<p class="more">and ${L.length - show.length} more in the 📜 log</p>` : ''}`;
    box.querySelector('button').onclick = () => { S.awayClosed = true; renderAway(); };
    box.classList.remove('hidden');
  }
  // the "what to do next" line
  const coachOn = () => !Watch.on && store.get('lf:coach', true) !== false;
  function renderCoach() {
    const box = $('#coachLine'), st = S.game, p = me();
    if (!coachOn() || !st || !p || p.out || st.phase !== 'play' || (R && R.arenaOn())) { box.classList.add('hidden'); return; }
    const adv = Help.advice(vw(), p.id), a = adv[0];
    if (!a) { box.classList.add('hidden'); return; }
    box.innerHTML = `<button class="go2">💡 <span>${esc(a.text)}</span></button><button class="x" aria-label="Turn advice off" title="Turn the advice line off">✕</button>`;
    box.dataset.k = a.k; box.classList.remove('hidden');
    box.querySelector('.go2').onclick = () => {
      if (a.k === 'plan' && !myTurn()) return planSheet();
      if (myTurn() && activeSt() && S.game.turn.step === 'act') {
        if (a.k === 'land' || a.k === 'miners') return dropSheet(a.pl, 'miners');
        if (a.k === 'nominers' && a.fix === 'pickhere') return liftSheet(a.pl, { min: a.n }, a.target);
        if (a.k === 'nominers' && a.fix === 'station') { R.flyStation(a.sid); return showCard(stationCard(a.sid), null, null, true); }
        if (a.k === 'nominers') return dropSheet(a.target);
      }
      if (a.tab && myTurn()) { S.tab = a.tab; renderDock(); } if (a.pl != null) { R.flyPlanet(a.pl); showCard(planetCard(a.pl), null, null, true); } else if (a.sys != null) R.flySys(a.sys); };
    box.querySelector('.x').onclick = () => { store.set('lf:coach', false); renderCoach(); toast('Advice line off. Turn it back on in the ☰ menu.'); };
  }
  function stationTab(panel, st, p, s, busy) {
    const ships = Object.keys(LF.SHIPS).filter(k => s.ships[k]).map(k => `${LF.SHIPS[k].ico}${s.ships[k]}`).join(' ');
    panel.appendChild(el('div', 'prow', `<div class="h">${esc(s.name)}<small>⛽ ${s.fuel}/${LF.STATION.fuel} · hull ${s.hull}/${LF.STATION.hull} · ◆ ${s.cargo} cargo${s.stars ? ` · ${'★'.repeat(Math.min(6, s.stars))}` : ''}</small></div><div class="s">${ships || 'no ships aboard'} · lifts ${LF.liftCap(s)} ore a visit</div>${lastOre(s)}`));
    const row = el('div', 'acts');
    const fq = LF.refuelQuote(st, s), rq = LF.repairQuote(st, s);
    row.appendChild(btn(fq ? `⛽ Refuel ${fq.cost ? fq.cost + ' ₵' : 'free'}` : '⛽ Refuel', 'small', () => commit(p.id, { t: 'refuel' }), fq ? `at ${fq.where}${fq.to != null ? ` (paid to ${st.players[fq.to].short})` : ''}` : LF.check(st, p.id, { t: 'refuel' }), busy || !!LF.check(st, p.id, { t: 'refuel' })));
    row.appendChild(btn(rq ? `🔧 Repair ${rq.cost ? 'up to ' + rq.cost + ' ₵' : 'free'}` : '🔧 Repair', 'small', () => commit(p.id, { t: 'repair' }), rq ? '' : LF.check(st, p.id, { t: 'repair' }), busy || !!LF.check(st, p.id, { t: 'repair' })));
    for (const to of st.map.systems[s.sys].lanes) { const e = LF.check(st, p.id, { t: 'probe', to }); if (s.ships.sct) row.appendChild(btn(`🛰 Probe ${st.map.systems[to].name}`, 'small', () => commit(p.id, { t: 'probe', to }), e || 'Send the scout next door (1 fuel)', busy || !!e)); }
    panel.appendChild(row);
    // standing stance
    const so = el('div', 'opts'); for (const k of Object.keys(LF.STANCES)) { const b = el('button', '', `${LF.STANCES[k]}<small>${k === 'aggressive' ? 'hits 55%' : k === 'balanced' ? 'hits 45%' : 'hits 35%, blocks 1, shields soft ships'}</small>`); b.setAttribute('aria-pressed', s.stance === k); b.disabled = busy; b.onclick = () => commit(p.id, { t: 'stance', stance: k }); so.appendChild(b); }
    panel.appendChild(el('div', 'lbl', 'Stance when attacked')); panel.appendChild(so);
    if (LF.myBaseIn(st, p.id, s.sys)) { const ur = el('div', 'acts'); for (const k of ['weapons', 'armour']) { const lv = p[k], c = LF.UPG[k][lv]; ur.appendChild(btn(lv >= 2 ? `${k === 'weapons' ? '🎯 Weapons' : '🦾 Armour'} max` : `${k === 'weapons' ? '🎯 Weapons' : '🦾 Armour'} ${lv + 1}: ${c} ₵`, 'small', () => commit(p.id, { t: 'upgrade', kind: k }), k === 'weapons' ? '+5% to hit for every ship' : '+1 power for every trooper company', busy || !!LF.check(st, p.id, { t: 'upgrade', kind: k }))); } panel.appendChild(ur); }
    const gy = btn(LF.hasYard(st, p.id, s.sys) ? '🛒 Buy ships here ▸' : '🛒 Shipyard: ships are sold at the Core or your bases', 'small', () => { S.tab = 'yard'; renderDock(); }); panel.appendChild(gy);
  }
  function rivalsTab(panel, st, p, s, busy) {
    const v = vw(), list = el('div', 'list');
    for (const T of v.stations.filter(x => x.alive && x.sys === s.sys && x.pid !== p.id)) {
      const P2 = v.players[T.pid]; const r = el('div', 'prow', `<div class="h" style="color:${P2.color}">${esc(T.name)}<small>${esc(P2.short)} · ${LF.STANCES[T.stance]}</small></div><div class="s">${shipsLine(T.ships)} · hull ${T.hull}/${LF.STATION.hull}${T.stars ? ' · ' + '★'.repeat(Math.min(6, T.stars)) : ''}</div>`);
      r.style.setProperty('--c', P2.color); const bb = el('div', 'b'); bb.appendChild(btn('⚔ Attack', 'small red', () => attackSheet({ station: T.id }), null, busy || st.turn.attacked)); bb.appendChild(btn('ⓘ', 'small', () => showCard(stationCard(T.id), null, null, true))); r.appendChild(bb); list.appendChild(r);
    }
    for (const pl of LF.planetsIn(v, s.sys)) { const q = v.pl[pl.id], own = ownerOf(q); if (own == null || own === p.id || !LF.unitsOfWorld(v, pl.id).length) continue; const r = el('div', 'prow', `<div class="h" style="color:${v.players[own].color}">${esc(pl.name)}<small>guarded world</small></div><div class="s">${planetLine(v, pl.id)}</div>`); const bb = el('div', 'b'); bb.appendChild(btn('⚔ Attack orbit', 'small red', () => attackSheet({ planet: pl.id }), null, busy || st.turn.attacked)); r.appendChild(bb); list.appendChild(r); }
    if (st.turn.attacked) list.appendChild(el('div', 's', '<span style="color:var(--mut)">One attack a turn: done.</span>'));
    panel.appendChild(list);
  }
  function lastOre(s) { const L = s.last || {}, a = []; if (L.lift) a.push(`⛏ last lift: +${L.lift.n} ore from ${L.lift.from.map(id => esc(S.game.map.planets[id].name)).join(', ')} (round ${L.lift.r})`); if (L.sell) a.push(`💰 last sale: +${L.sell.n} ₵ at ${esc(L.sell.at)} (round ${L.sell.r})`); return a.length ? `<div class="s ore">${a.join('<br>')}</div>` : ''; }
  const shipsLine = sh => LF.SHIP_KEYS.filter(k => sh[k]).map(k => `${LF.SHIPS[k].ico}${sh[k]}`).join(' ') || 'no ships';

  // ---------- action sheets ----------
  function counterRows(box, keys, max, vals, onChange, showZero, where) {
    const outs = {};
    for (const k of keys) {
      if (!max[k] && !showZero) continue; const r = el('div', 'ctr' + (max[k] ? '' : ' none'), `<div class="nm">${LF.SHIPS[k].ico} ${LF.SHIPS[k].plural}<small>${max[k] ? `${esc(LF.SHIPS[k].blurb)} (${max[k]} ${where || 'here'})` : `none ${where || 'here'}`}</small></div>`);
      r.dataset.k = k; const o = el('output', '', String(vals[k] || 0)); const minus = el('button', '', '−'), plus = el('button', '', '+');
      minus.setAttribute('aria-label', `One fewer ${LF.SHIPS[k].name.toLowerCase()}`); plus.setAttribute('aria-label', `One more ${LF.SHIPS[k].name.toLowerCase()}`);
      minus.onclick = () => { vals[k] = Math.max(0, (vals[k] || 0) - 1); o.textContent = vals[k]; onChange(); }; plus.onclick = () => { vals[k] = Math.min(max[k] || 0, (vals[k] || 0) + 1); o.textContent = vals[k]; onChange(); };
      if (!max[k]) minus.disabled = plus.disabled = true;
      r.append(minus, o, plus); box.appendChild(r); outs[k] = o;
    }
    return outs;
  }
  // the landing sheet. On a clear world it leads with a one-tap "Land 2 miners"; when this station has no miners aboard it
  // says so and offers the fixes (pick some up here, buy here, which station carries them, the cap), from Help.minerPlan
  function dropSheet(plid, focus) {
    const st = S.game, p = me(), s = activeSt(); if (!s) return; const v = vw(), pl = v.map.planets[plid], q = v.pl[plid], own = ownerOf(q), rival = own != null && own !== p.id;
    const max = rival ? { trp: s.ships.trp } : { trp: s.ships.trp, min: s.ships.min, pik: s.ships.pik, sct: s.ships.sct };
    const clear = q.bugs === 0 && !(q.hive > 0), guarded = q.holder === p.id && q.trp > 0, mp = Help.minerPlan(v, p.id, plid, v.stations[s.id]);
    const vals = { trp: Math.min(max.trp || 0, q.bugs == null ? 2 : q.bugs > 0 ? Math.max(1, Math.ceil(q.bugs / 4)) : 0), min: 0, pik: 0, sct: 0 };
    if (!rival && clear && s.ships.min && (!vals.trp || focus === 'miners')) { vals.min = Math.min(mp.want, s.ships.min); vals.trp = guarded ? 0 : Math.min(1, s.ships.trp); }
    let order = q.hive > 0 ? 'raid' : 'clear';
    const o = overlay(`<div class="sheet landSheet"><h2>${rival ? '🪖 Invade' : '⬇ Land on'} ${esc(pl.name)}</h2><p>${planetLine(v, plid)}</p><div id="presets" class="presets"></div><div id="nomin"></div><div id="ctrs"></div><div class="lbl">Orders for the troopers</div><div class="opts" id="ord"></div><p class="note" id="dn"></p><div class="ends"><button class="btn" data-close>Cancel</button><button class="btn go" id="dgo">${rival ? 'Invade' : 'Land'}</button></div></div>`);
    o.dataset.pl = plid;
    const go = sh => { const a = { t: 'drop', planet: plid, ships: sh, order }; const e = LF.check(S.game, p.id, a); if (e) return toast(e); closeOverlay(o); hideCard(); commit(p.id, a); };
    // one-tap presets
    const pr = o.querySelector('#presets');
    if (!rival && clear && s.ships.min > 0) { const n = Math.min(mp.want, s.ships.min), t = guarded ? 0 : Math.min(1, s.ships.trp); const b = btn(`⛏ Land ${n} miner${n === 1 ? '' : 's'}${t ? ' + 1 trooper company' : ''}`, 'gold', () => go(t ? { min: n, trp: t } : { min: n }), guarded ? 'Your troopers already guard this world' : 'Troopers guard the miners from new bugs'); b.dataset.preset = 'miners'; pr.appendChild(b); }
    if (!clear && s.ships.trp > 0 && q.bugs != null) { const n = Math.min(s.ships.trp, Math.max(1, Math.ceil((q.bugs || 0) / 4))); const b = btn(`🪖 Land ${n} trooper compan${n === 1 ? 'y' : 'ies'} to clear it`, 'small', () => go({ trp: n }), 'About one company for every 4 bugs'); b.dataset.preset = 'troops'; pr.appendChild(b); }
    // no miners aboard: say so, with the fixes
    const nm = o.querySelector('#nomin');
    if (!rival && !s.ships.min) {
      const box = el('div', 'nomin', `<b>⛏ ${esc(s.name)} carries no miners.</b> <span>Miners ${mp.total}/${mp.cap} in all.</span>`);
      if (mp.block) box.appendChild(el('p', '', esc(mp.block)));
      for (const f of mp.fixes) {
        const r = el('div', 'fix', `<span>${esc(f.text)}</span>`); r.dataset.fix = f.k;
        if (f.k === 'pickhere') r.appendChild(btn(`⬆ Pick up ${f.n}`, 'small go', () => { closeOverlay(o); liftSheet(f.pl, { min: f.n }, plid); }));
        else if (f.k === 'buy') r.appendChild(btn(`🛒 Buy 1 · ${LF.SHIPS.min.cost} ₵`, 'small gold', async () => { closeOverlay(o); if (await commit(p.id, { t: 'buy', ship: 'min', n: 1 })) dropSheet(plid, 'miners'); }));
        else if (f.k === 'station') r.appendChild(btn('Show it', 'small', () => { closeOverlay(o); R.flyStation(f.sid); showCard(stationCard(f.sid), null, null, true); }));
        else if (f.k === 'full' && f.pl != null) r.appendChild(btn('Show it', 'small', () => { closeOverlay(o); R.flyPlanet(f.pl); showCard(planetCard(f.pl), null, null, true); }));
        else if (f.k === 'yard' && f.sys != null) r.appendChild(btn('Show it', 'small', () => { closeOverlay(o); R.flySys(f.sys); }));
        box.appendChild(r);
      }
      const wb = btn('⛏ Where are my miners?', 'small', () => { closeOverlay(o); minersSheet(); }); wb.dataset.where = '1'; box.appendChild(wb);
      nm.appendChild(box);
    }
    const note = () => { const pow = LF.trooperPower(st, p.id), air = LF.airSupport(st, p.id, s.sys); let t = `Each company has power ${pow}${air ? `; air support +${air} from your gunships and carriers here` : ''}.`; if (!rival && vals.min && (q.bugs == null || q.bugs > 0) && !vals.trp && !q.trp) t += ' <b style="color:#ff9a8a">Miners without troopers on a world with bugs are wiped out.</b>'; if (q.bugs == null) t += ' This world is unscouted: nobody knows how many bugs wait there.'; if (rival) t += ` ${esc(v.players[own].short)} holds it with ${q.trp} compan${q.trp === 1 ? 'y' : 'ies'}${q.base ? ' and a base' : ''}.`; o.querySelector('#dn').innerHTML = t; o.querySelector('#dgo').disabled = !Object.values(vals).some(x => x > 0); };
    counterRows(o.querySelector('#ctrs'), rival ? ['trp'] : ['trp', 'min', 'pik', 'sct'], max, vals, note, !rival, 'aboard');
    const ob = o.querySelector('#ord'); const drawO = () => { ob.innerHTML = ''; for (const k of Object.keys(LF.ORDERS)) { const b = el('button', '', `${LF.ORDERS[k]}<small>${k === 'clear' ? 'a straight fight' : k === 'hold' ? 'dig in: lose less, kill less' : 'go for the hive mother'}</small>`); b.setAttribute('aria-pressed', order === k); b.onclick = () => { order = k; drawO(); }; ob.appendChild(b); } }; drawO(); note();
    o.querySelector('#dgo').onclick = () => { const sh = {}; for (const k in vals) if (vals[k]) sh[k] = vals[k]; go(sh); };
  }
  // the miners row at the top of the Worlds tab: how many this station carries, the cap, and where the rest are
  function minersRow(v, p, s) {
    const total = LF.crew(v, p.id, 'min'), cap = LF.CAPS.min, n = s.ships.min;
    const b = el('button', 'minersRow' + (n ? '' : ' empty'), `<span>⛏ <b>${n ? `${n} miner${n === 1 ? '' : 's'}` : 'No miners'}</b> aboard ${esc(s.name)} · <b class="${total >= cap ? 'full' : ''}">${total}/${cap}</b> in all</span><em>Where ▸</em>`);
    b.title = 'Where your miners are: aboard which station, on which world'; b.onclick = () => minersSheet(); return b;
  }
  // "where are my miners": every group, aboard or landed, tap to fly there
  function minersSheet() {
    const v = vw(), p = me(); if (!p) return; const G = Help.minerGroups(v, p.id), total = LF.crew(v, p.id, 'min'), cap = LF.CAPS.min;
    const o = overlay(`<div class="sheet minersSheet"><h2>⛏ Where are my miners?</h2><p>${total} of ${cap} in all${total >= cap ? ': all are out, so the shipyard can\'t sell you more. Pick some up from a world to move them' : `: you can buy ${cap - total} more at the Core or your bases`}. Only the station that is moving can land or pick up, in its own system.</p><div class="wide" id="mg"></div><div class="ends"><button class="btn" data-close>Close</button></div></div>`);
    const box = o.querySelector('#mg'); if (!G.length) box.appendChild(el('p', '', 'You have no miners right now.'));
    for (const g of G) { const b = el('button', g.kind, `${g.kind === 'station' ? '🛰' : '🪐'} ${esc(g.text)}<small>${g.kind === 'station' ? 'tap to show the station' : g.idle ? 'tap to show the world: you could move these' : 'tap to show the world'}</small>`); b.onclick = () => { closeOverlay(o); if (g.kind === 'station') { R.flyStation(g.sid); showCard(stationCard(g.sid), null, null, true); } else { R.flyPlanet(g.pl); showCard(planetCard(g.pl), null, null, true); } }; box.appendChild(b); }
  }
  function liftSheet(plid, preset, then) {
    const st = S.game, p = me(), s = activeSt(); if (!s) return; const q = st.pl[plid]; const max = { trp: q.trp, min: q.min, pik: q.pik, sct: q.sct }, vals = preset ? Object.assign({ trp: 0, min: 0, pik: 0, sct: 0 }, preset) : { trp: q.trp, min: q.min, pik: q.pik, sct: q.sct };
    const o = overlay(`<div class="sheet"><h2>⬆ Pick up from ${esc(st.map.planets[plid].name)}</h2><p>Ships you take aboard are safe with the station; the world is left as it is. ${q.base ? 'Your base stays and keeps paying.' : 'Leave nobody and you give up the world.'}</p><div id="ctrs"></div><p class="note" id="ln"></p><div class="ends"><button class="btn" data-close>Cancel</button><button class="btn go" id="lgo">Pick up</button></div></div>`);
    const note = () => { const n = Object.values(vals).reduce((a, b) => a + b, 0); o.querySelector('#ln').innerHTML = (q.min - vals.min > 0 && q.trp - vals.trp <= 0 ? '<b style="color:#ff9a8a">Miners left with no troopers are wiped out by the next bugs.</b> ' : '') + `Room aboard: ${LF.STATION.cap - LF.sumShips(s.ships)} ships.`; o.querySelector('#lgo').disabled = !n; };
    counterRows(o.querySelector('#ctrs'), ['trp', 'min', 'pik', 'sct'], max, vals, note); note();
    o.querySelector('#lgo').onclick = async () => { const sh = {}; for (const k in vals) if (vals[k]) sh[k] = vals[k]; const a = { t: 'lift', planet: plid, ships: sh }; const e = LF.check(S.game, p.id, a); if (e) return toast(e); closeOverlay(o); const done = await commit(p.id, a); if (done && then != null && sh.min) dropSheet(then, 'miners'); };
  }
  function defSheet(plid) {
    const st = S.game, p = me(), b = st.pl[plid].base;
    const o = overlay(`<div class="sheet"><h2>🛡 Defences over ${esc(st.map.planets[plid].name)}</h2><p>${LF.defCount(b)} of ${LF.MAX_DEFS} built. They shoot rivals who attack here or invade, and help against the bugs. Upkeep: 1 ₵ a round for every 2. You have ${p.credits} ₵.</p><div class="wide" id="dl"></div><div class="ends"><button class="btn" data-close>Done</button></div></div>`);
    const box = o.querySelector('#dl');
    for (const k of LF.DEF_KEYS) { const D = LF.DEFS[k], e = LF.check(st, p.id, { t: 'def', planet: plid, kind: k }); const bt = el('button', '', `${D.ico} ${D.name}: ${D.cost} ₵ ${b.def[k] ? `(have ${b.def[k]})` : ''}<small>${esc(D.blurb)}${e ? ` · ${esc(e)}` : ''}</small>`); bt.disabled = !!e || !canAct(); bt.onclick = () => { closeOverlay(o); commit(p.id, { t: 'def', planet: plid, kind: k }); }; box.appendChild(bt); }
  }
  function attackSheet(target) {
    const st = S.game, p = me(), s = activeSt(); if (!s) return; const v = vw();
    let stance = 'aggressive', aim = 'war';
    const tName = target.station != null ? `${v.players[v.stations[target.station].pid].short}'s ${v.stations[target.station].name}` : `the orbit of ${v.map.planets[target.planet].name}`;
    const o = overlay(`<div class="sheet"><h2>⚔ Attack ${esc(tName)}</h2><p id="an"></p><div class="lbl">Stance</div><div class="opts" id="sta"></div><div class="lbl">Targets</div><div class="opts" id="aim"></div><div class="ends"><button class="btn" data-close>Cancel</button><button class="btn red" id="ago">Attack</button></div></div>`);
    const draw = () => {
      const sa = o.querySelector('#sta'); sa.innerHTML = ''; for (const k of Object.keys(LF.STANCES)) { const b = el('button', '', `${LF.STANCES[k]}<small>${k === 'aggressive' ? 'hit 55%' : k === 'balanced' ? 'hit 45%' : 'hit 35%, block 1'}</small>`); b.setAttribute('aria-pressed', stance === k); b.onclick = () => { stance = k; draw(); }; sa.appendChild(b); }
      const am = o.querySelector('#aim'); am.innerHTML = ''; for (const k of Object.keys(LF.AIMS)) { const b = el('button', '', `${LF.AIMS[k]}<small>${k === 'war' ? 'break their guns' : k === 'soft' ? 'miners, freighters, troops' : 'go for the kill'}</small>`); b.setAttribute('aria-pressed', aim === k); b.onclick = () => { aim = k; draw(); }; am.appendChild(b); }
    };
    let mineA = LF.STATION.atk, theirs = 0; for (const k of LF.SHIP_KEYS) mineA += LF.SHIPS[k].atk * s.ships[k];
    if (target.station != null) { const T = v.stations[target.station]; for (const x of v.stations) if (x.alive && x.sys === s.sys && x.pid === T.pid) { theirs += LF.STATION.atk; for (const k of LF.SHIP_KEYS) theirs += LF.SHIPS[k].atk * x.ships[k]; } }
    for (const pl of LF.planetsIn(v, s.sys)) { const q = v.pl[pl.id]; const own = ownerOf(q), tp = target.station != null ? v.stations[target.station].pid : ownerOf(v.pl[target.planet]); if (own !== tp) continue; if (target.planet != null && pl.id !== target.planet) continue; theirs += q.pik * 2 + (q.base ? q.base.def.gun * 2 + q.base.def.plat * 3 + q.base.def.sil * 4 : 0); }
    o.querySelector('#an').innerHTML = `Your guns: <b>${mineA}</b> attack. Theirs here (stations, pickets, defences): about <b>${theirs}</b>. Up to 3 rounds; a station whose hull reaches 0 is lost with everything aboard, and the winner loots half its cargo.`;
    draw();
    o.querySelector('#ago').onclick = () => { const a = Object.assign({ t: 'attack', stance, aim }, target); const e = LF.check(S.game, p.id, a); if (e) return toast(e); closeOverlay(o); hideCard(); commit(p.id, a); };
  }
  function traitorSheet() {
    const st = S.game; if (!st) return;
    overlay(`<div class="sheet" style="border-color:var(--hive)"><h2 style="color:#ffb3ea">🕷 You are the traitor</h2><p>You work for the Swarm. Play your fleet like everyone else, but once a turn you may <b>stir a nest</b>: ${3 + st.E} more bugs on a world where your station is (the log only says "something stirred the nest").</p><p>You win alone if the <b>Swarm index</b> (every bug in the Reach, plus 6 for each hive mother) reaches <b>${LF.traitorBar(st)}</b> when the deck runs out. Otherwise you are ranked by wealth like everyone else. Nobody else knows.</p><div class="ends"><button class="btn hive" data-close>Understood</button></div></div>`);
  }

  // ---------- info cards ----------
  let cardPinned = false;
  function cardBox(title, kind, body, color) { const n = el('div', '', `<h4>${title}<button data-x aria-label="Close">✕</button></h4><div class="kind">${kind}</div>${body}`); if (color) n.style.setProperty('--c', color); return n; }
  function planetCard(id) {
    const v = vw(), pl = v.map.planets[id], q = v.pl[id], own = ownerOf(q), P = v.players, sys = v.map.systems[pl.sys];
    if (!LF.isGround(pl)) return cardBox(esc(pl.name), `${KIND[pl.kind]} · ${esc(sys.name)}`, pl.kind === 'core' ? '<p>Meridian Yards, the neutral shipyard at the heart of the Reach. Every ship is for sale here; fuel and repairs cost 1 ₵ a point; cargo sells at 1 ₵ an ore. No bugs ever come here.</p>' : '<p>A neutral trade port. Fuel at 1 ₵ a point; cargo sells at 1 ₵ an ore.</p>');
    let body = '<div class="g">';
    body += `<b>BUGS</b><span class="bug">${q.bugs == null ? 'unknown (not scouted)' : q.bugs > 0 ? `${q.bugs} bugs, level ${LF.level(q)} of 3` : 'none: cleared'}${q.hive > 0 ? ' · 👑 a hive mother: a card here is an outbreak' : LF.level(q) === 3 ? ' · the next card here raises a hive mother' : ''}</span>`;
    body += `<b>ORE</b><span>${pl.rich == null ? 'unknown' : `richness ${pl.rich}: each miner digs ${pl.rich} a round`}</span>`;
    body += `<b>SITE</b><span>${pl.site ? 'a base can be built here' : 'no base site'}</span>`;
    body += `<b>HELD BY</b><span>${own == null ? 'nobody' : `<b style="color:${P[own].color}">${esc(P[own].short)}</b> ${q.trp ? ` · 🪖 ${q.trp} trooper compan${q.trp === 1 ? 'y' : 'ies'}` : ''}${q.min ? ` · ⛏ ${q.min} miner${q.min === 1 ? '' : 's'}` : ''}${q.pik ? ` · 🛡 ${q.pik} picket${q.pik === 1 ? '' : 's'}` : ''}${q.sct ? ' · 🛰 scout' : ''}`}</span>`;
    const ws = Help.worldStatus(v, S.viewer, id);
    if (ws.kind === 'mine') body += `<b>MINING</b><span class="lv-${ws.level}">${esc(ws.text)}<br><small>${esc(ws.why)}</small></span>`;
    else if (q.holder === S.viewer && pl.rich) body += `<b>MINING</b><span>no miners here: each would dig ${pl.rich} ore a round${q.bugs > 0 || q.hive > 0 ? ', once the bugs are cleared' : ''}</span>`;
    if (q.ore != null && own != null && (q.ore > 0 || own === S.viewer)) body += `<b>STOCKPILE</b><span>◆ ${q.ore} ore${own === S.viewer ? `: the next of your stations to jump into ${esc(sys.name)} lifts it` : ` (${esc(P[own].short)}'s)`}</span>`;
    if (v.discard.includes(id)) body += `<b>DECK</b><span>in the discard pile: it comes back after a surge</span>`;
    if (q.base) body += `<b>BASE</b><span>${q.bugs > 0 || q.hive > 0 ? '<b class="bug">suppressed: no pay, fuel or shipyard until troopers clear the bugs' + (q.trp ? '' : '; alone with a hive mother it is destroyed') + '</b><br>' : ''}${q.base.owner == null ? 'abandoned' : `<b style="color:${P[q.base.owner].color}">${esc(P[q.base.owner].short)}</b>`}: pays its owner ${LF.BASE.tax} ₵ a round; rivals refuelling pay its owner ${LF.FUEL.fee} ₵ + 1 a fuel${LF.defCount(q.base) ? '<br>' + LF.DEF_KEYS.filter(k => q.base.def[k]).map(k => `${LF.DEFS[k].ico} ${q.base.def[k]} ${LF.DEFS[k].name.toLowerCase()}`).join(', ') : ''}</span>`;
    body += '</div>';
    const s = activeSt(), st = S.game; let acts = '';
    if (pl.site && !q.base && S.viewer != null) { const c = Help.baseChecklist(v, S.viewer, id, s && s.sys === pl.sys ? v.stations[s.id] : null); body += `<div class="chkc"><b>BASE CHECKLIST</b>${c.ok ? ' <span class="y">ready to build</span>' : ''}${chkHTML(c, ['site'])}</div>`; }
    if (s && st.turn.step === 'act' && s.sys === pl.sys && canAct()) acts = '<div class="acts" id="cacts"></div>';
    const n = cardBox(esc(pl.name), `${KIND[pl.kind]} · ${esc(sys.name)} system`, body + acts, own != null ? P[own].color : null);
    const box = n.querySelector('#cacts');
    if (box) { const p = me(), rivalHeld = own != null && own !== p.id; if (!rivalHeld || s.ships.trp) box.appendChild(btn(rivalHeld ? '🪖 Invade' : '⬇ Land', 'small ' + (rivalHeld ? 'red' : 'go'), () => dropSheet(id))); if (q.holder === p.id && q.trp + q.min + q.pik + q.sct) box.appendChild(btn('⬆ Pick up', 'small', () => liftSheet(id))); if (pl.site && !q.base) box.appendChild(baseBtn(st, p, s, id, !canAct(), true)); if (q.base && q.base.owner === p.id) box.appendChild(btn('🛡 Defences', 'small', () => defSheet(id))); }
    return n;
  }
  function stationCard(id) {
    const v = vw(), s = v.stations[id], P = v.players[s.pid], mineS = s.pid === S.viewer;
    let body = `<div class="ships">${LF.SHIP_KEYS.filter(k => s.ships[k]).map(k => `<span title="${LF.SHIPS[k].name}">${LF.SHIPS[k].ico} ${s.ships[k]} ${s.ships[k] === 1 ? LF.SHIPS[k].name.toLowerCase() : LF.SHIPS[k].plural}</span>`).join('') || '<span>no ships aboard</span>'}</div><div class="g">`;
    body += `<b>WHERE</b><span>${esc(v.map.systems[s.sys].name)}</span><b>FUEL</b><span>${s.fuel} of ${LF.STATION.fuel}</span><b>HULL</b><span>${s.hull} of ${LF.STATION.hull}</span><b>STANCE</b><span>${LF.STANCES[s.stance]}</span>`;
    body += `<b>CARGO</b><span>${s.cargo == null ? 'hidden' : '◆ ' + s.cargo + ' ore'}${mineS ? `<br><small>lifts ${LF.liftCap(s)} a visit (6, +8 a freighter); sells at your bases, trade ports and the Core</small>` : ''}</span>`;
    if (mineS && s.last) { const L = s.last; if (L.lift) body += `<b>LIFTED</b><span>+${L.lift.n} ore from ${L.lift.from.map(x => esc(v.map.planets[x].name)).join(', ')} (round ${L.lift.r})</span>`; if (L.sell) body += `<b>SOLD</b><span>+${L.sell.n} ₵ at ${esc(L.sell.at)} (round ${L.sell.r})</span>`; }
    if (s.stars) body += `<b>BATTLES</b><span>${'★'.repeat(Math.min(6, s.stars))} ${s.stars >= 6 ? 'elite (+10% to hit)' : s.stars >= 3 ? 'veteran (+5% to hit)' : ''}</span>`;
    const n0 = P.relay.indexOf(id); body += `<b>RELAY</b><span>${n0 >= 0 ? `station ${n0 + 1} of ${P.relay.length}` : 'out of the relay'}${mineS && v.turn && v.turn.sid === id ? ' · <b>acting now</b>' : ''}</span></div>`;
    const n = cardBox(esc(s.name), `${esc(P.hname)} · battle station${mineS ? ' · yours' : ''}`, body, P.color);
    const a = activeSt(); if (a && !mineS && a.sys === s.sys && S.game.turn.step === 'act' && canAct() && !S.game.turn.attacked) { const box = el('div', 'acts'); box.appendChild(btn('⚔ Attack', 'small red', () => attackSheet({ station: id }))); n.appendChild(box); }
    return n;
  }
  function systemCard(id) {
    const v = vw(), S2 = v.map.systems[id]; let body = `<div class="g"><b>LANES</b><span>${S2.lanes.map(x => esc(v.map.systems[x].name)).join(', ')}</span></div>`;
    for (const pid of S2.planets) { const pl = v.map.planets[pid]; body += `<div style="margin-top:4px"><b>${esc(pl.name)}</b> <span class="mut">${KIND[pl.kind]}</span><br><small>${LF.isGround(pl) ? planetLine(v, pid) : ''}</small></div>`; }
    const sts = v.stations.filter(x => x.alive && x.sys === id); if (sts.length) body += `<div style="margin-top:6px">${sts.map(x => `<span style="color:${v.players[x.pid].color}">■ ${esc(x.name)}</span>`).join(' ')}</div>`;
    const n = cardBox(esc(S2.name), S2.core ? 'the Core · Meridian Yards' : `star system${S2.port ? ' · trade port' : ''}`, body);
    const s = activeSt(), st = S.game; if (s && st.turn.step === 'jump' && canAct()) { const o = LF.reach(st, s.sys).find(x => x.to === id); if (o) { const cost = o.d === 1 ? 1 : 3, can = s.fuel >= cost; const box = el('div', 'acts'); box.appendChild(btn(can ? `🚀 Jump here (⛽${cost})` : o.d === 1 ? 'Coast here (−3 hull)' : 'Too little fuel', 'small gold', () => { hideCard(); commit(me().id, can ? { t: 'jump', to: id } : { t: 'coast', to: id }); }, null, !can && o.d !== 1)); n.appendChild(box); } }
    return n;
  }
  function playerCard(pid) {
    const v = vw(), P = v.players[pid]; const sts = v.stations.filter(s => s.pid === pid && s.alive), bases = v.pl.filter(q => q.base && q.base.owner === pid).length, held = v.pl.filter(q => ownerOf(q) === pid).length;
    let ships = 0; for (const s of sts) ships += 1 + LF.sumShips(s.ships); for (const q of v.pl) if (q.holder === pid) ships += q.trp + q.min + q.pik + q.sct;
    return cardBox(`<span style="color:${P.color}">${esc(P.hname)}</span>`, `${esc(P.name)}${P.bot ? ' · bot (personality hidden)' : ''}${pid === S.viewer ? ' · you' : ''}`, `<div class="g"><b>CREDITS</b><span>${P.credits} ₵</span><b>STATIONS</b><span>${sts.length} (${sts.map(s => esc(s.name)).join(', ') || 'none'})</span><b>SHIPS</b><span>${ships}</span><b>WORLDS</b><span>${held} held, ${bases} base${bases === 1 ? '' : 's'}</span><b>UPGRADES</b><span>weapons ${P.weapons}, armour ${P.armour}, trooper rank ${P.vet}</span>${P.out ? '<b>OUT</b><span>no ships left</span>' : ''}</div>`, P.color);
  }
  function showCard(node, sx, sy, pin) {
    const c = $('#card'); c.innerHTML = ''; c.appendChild(node); c.classList.remove('hidden'); cardPinned = !!pin; c.style.pointerEvents = pin ? 'auto' : 'none'; c.style.borderColor = node.style.getPropertyValue('--c') || 'var(--cyan)';
    const x = c.querySelector('[data-x]'); if (x) x.onclick = () => hideCard();
    const st = $('#stage').getBoundingClientRect(), w = c.offsetWidth, h = c.offsetHeight;
    let left, top; if (sx == null || innerWidth < 600) { left = (st.width - w) / 2; top = Math.max(50, st.height - h - 64); } else { left = sx + 18; top = sy - h / 2; if (left + w > st.width - 60) left = sx - w - 18; }
    c.style.left = Math.max(6, Math.min(st.width - w - 6, left)) + 'px'; c.style.top = Math.max(6, Math.min(st.height - h - 6, top)) + 'px';
  }
  function hideCard() { $('#card').classList.add('hidden'); cardPinned = false; if (S.sel) { S.sel = null; pushUI(); } }
  function cardFor(h) { if (!h || !S.game) return null; if (h.kind === 'planet') return planetCard(h.id); if (h.kind === 'station') return stationCard(h.id); if (h.kind === 'system') return systemCard(h.id); return null; }
  function onHover(h, sx, sy) { if (cardPinned) return; if (!h) { if (!$('#card').classList.contains('hidden')) $('#card').classList.add('hidden'); return; } const n = cardFor(h); if (n) showCard(n, sx, sy, false); }
  function onTap(h, sx, sy) {
    if (!S.game) return; if (!h) { hideCard(); return; }
    S.sel = h.kind === 'planet' ? { kind: 'planet', id: h.id } : null; pushUI();
    const n = cardFor(h); if (n) showCard(n, sx, sy, true);
  }
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#stage') && !e.target.closest('#overlayRoot')) { if (!$('#card').classList.contains('hidden')) hideCard(); } }, true);

  // ---------- the infestation card, battles ----------
  function showInfestation(f) {
    const c = f.card, C = LF.CARDS[c.k] || LF.CARDS.infest, st = S.game, pl = c.pl != null ? st.map.planets[c.pl] : null;
    const box = $('#icard'), h0 = c.hits.find(h => h.pl === c.pl), more = c.jumps && c.jumps.length ? `<p style="margin-top:6px"><b>Chain:</b> ${esc([...new Set(c.jumps.map(j => st.map.planets[j[1]].name))].join(', '))}</p>` : '';
    box.innerHTML = `<div class="k">Infestation card · ${f.deck} in the deck · ${f.discard} discarded</div><div class="ico">${C.ico}</div><h3>${esc(C.name)}</h3><div class="where">${pl ? esc(pl.name) + ' · ' + esc(st.map.systems[pl.sys].name) : ''}${h0 && h0.add != null ? ` · +${h0.add} bugs` : ''}</div><p>${esc(C.text.replace('3 + E', String(LF.HIT_BUGS + c.E)).replace('1 + E', String(1 + c.E)))}</p>${more}<div class="e">☣ Outbreaks ${f.outbreaks} of ${LF.obMax(st)} · escalation ${f.E}</div>`;
    box.classList.remove('show'); void box.offsetWidth; box.classList.add('show');
    box.style.borderColor = c.k === 'outbreak' ? '#ff4a4a' : c.k === 'surge' ? '#ffa030' : 'var(--hive)';
    box.style.animationDuration = `${(c.k === 'outbreak' || c.k === 'surge' ? 3.4 : 2.6) * (window.LF_TEST_SPEED || 1) * (fastBots() && !myTurn() ? 0.5 : 1)}s`;
  }
  function watchBattle(f) {
    if (!scenesOn() || S.skipping) return false;
    const involved = mine(f.pid) || (f.def != null && f.def >= 0 && mine(f.def));
    if (f.why === 'round' && !involved) return false;
    if (fastBots() && !involved) return false;
    return true;
  }
  function battleToast(f) {
    const st = S.game, P = st.players;
    if (f.kind === 'ground' && (mine(f.pid))) toast(f.res.cleared ? `${st.map.planets[f.pl].name} cleared: ${f.res.killed} bugs killed${f.res.lostT ? `, ${f.res.lostT} compan${f.res.lostT === 1 ? 'y' : 'ies'} lost` : ''}${f.res.hiveKilled ? `. Hive mother dead: +${f.res.bounty} ₵` : ''}.` : f.after.trp > 0 ? `${st.map.planets[f.pl].name}: holding, ${f.res.killed} bugs killed.` : `${st.map.planets[f.pl].name}: overrun.`);
    else if (f.kind === 'invade' && (mine(f.pid) || mine(f.def))) toast(f.res.won ? `${P[f.pid].short} takes ${st.map.planets[f.pl].name}.` : `${P[f.def].short} holds ${st.map.planets[f.pl].name}.`);
    else if (f.kind === 'space' && (mine(f.pid) || mine(f.def))) toast(f.res.aDead ? `${P[f.pid].short}'s attacker is destroyed.` : f.res.dDead.length ? `${P[f.def].short} loses a station.` : 'Both sides pull back.');
    else if (f.kind === 'swarm' && mine(f.pid)) toast(`The swarm cost you ${f.res.lost} ship${f.res.lost === 1 ? '' : 's'}${f.res.dead.length ? ' and a station' : ''}.`);
  }

  // ---------- banners, sheets, toasts ----------
  function banner(text, sub, color) { const b = $('#banner'); b.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : ''); b.style.borderColor = color || 'var(--cyan)'; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  function overlay(html, required) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!required && e.target === o)) closeOverlay(o); }); $('#overlayRoot').appendChild(o); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function confirmSheet(title, text, yes, fn) { const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn" data-close>Not now</button><button class="btn go" id="yes">${esc(yes)}</button></div></div>`); o.querySelector('#yes').onclick = () => { closeOverlay(o); fn(); }; }
  function toast(t, cls) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast' + (cls ? ' ' + cls : ''), esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 3800); }
  function wealthSheet() {
    const st = S.game; if (!st) return; const v = vw();
    const rows = v.players.map(q => { const w = q.id === S.viewer ? LF.wealth(st, q.id) : null; let ships = 0, sts = 0; for (const s of v.stations) if (s.alive && s.pid === q.id) { sts++; ships += LF.sumShips(s.ships); } const bases = v.pl.filter(x => x.base && x.base.owner === q.id).length; return `<tr class="${q.id === S.viewer ? 'me' : ''}"><td><span style="color:${q.color}">■</span> ${esc(q.short)}</td><td class="n">${q.credits}</td><td class="n">${sts}</td><td class="n">${ships}</td><td class="n">${bases}</td><td class="n">${w ? w.total : '?'}</td></tr>`; }).join('');
    overlay(`<div class="sheet"><h2>The fleets</h2><p>Wealth at the end: credits + ore (cargo and stockpiles) + ships at half cost (a station 12) + bases 20 + defences at half cost. Rivals' cargo is hidden.</p><table><tr><th>Fleet</th><th class="n">₵</th><th class="n">Stations</th><th class="n">Ships aboard</th><th class="n">Bases</th><th class="n">Your wealth</th></tr>${rows}</table><div class="ends"><button class="btn go" data-close>Close</button></div></div>`);
  }
  function swarmSheet() {
    const st = S.game; if (!st) return; const v = vw(), mx = LF.obMax(st);
    const meter = Array.from({ length: mx }, (_, i) => `<i style="display:inline-block;width:${Math.max(14, Math.floor(300 / mx))}px;height:16px;margin:1px;border-radius:4px;background:${i < st.outbreaks ? (i >= mx - 2 ? '#ff4a4a' : '#ff5adf') : 'rgba(255,255,255,.1)'}"></i>`).join('');
    const disc = v.discard.slice().reverse().map(id => { const q = v.pl[id], lv = LF.level(q); return `<span style="display:inline-block;margin:2px;padding:2px 7px;border-radius:6px;background:rgba(255,90,223,.12)">${esc(v.map.planets[id].name)}${q.hive > 0 ? ' 👑' : lv ? ' ' + '●'.repeat(lv) : ''}</span>`; }).join('') || '<span style="color:var(--mut)">empty</span>';
    const hives = v.map.planets.filter(p => LF.isGround(p) && v.pl[p.id].hive > 0).map(p => esc(p.name));
    overlay(`<div class="sheet" style="border-color:var(--hive)"><h2 style="color:#ffb3ea">☣ The Swarm</h2>
      <h3>Outbreaks: ${st.outbreaks} of ${mx}</h3><div>${meter}</div><p style="margin-top:6px">At ${mx} outbreaks the Reach falls and the game ends at once${st.opts.traitor ? ' (and the traitor wins)' : ''}.</p>
      <h3>How it spreads (like Pandemic)</h3><p>Each card names a world. A hit adds ${LF.HIT_BUGS} + escalation bugs (levels: ● 1-4 bugs, ●● 5-8, ●●● 9+). A hit on a level-3 world raises a <b>hive mother</b>; a hit on a hive mother's world is an <b>outbreak</b>: bugs jump to the other worlds in the system and the cleanest world next door, other hive mothers they reach break out too, and the hive launches a swarm at the stations there. Hive mothers also spread every round with no card. <b>Surge</b> cards raise the escalation and shuffle the discard pile back on top.</p>
      <h3>The deck</h3><p>${st.deck.length} cards in the deck · ${v.surgesLeft != null ? v.surgesLeft : '?'} surges to come · about ${(LF.rate(st)).toFixed(1)} cards a round · escalation ${st.E}</p>
      <h3>Discard pile (most recent first: these come back after a surge)</h3><div>${disc}</div>
      ${hives.length ? `<h3>Hive mothers you know of</h3><p>${hives.join(', ')}</p>` : ''}
      <p>Swarm index (scouted worlds): <b>${knownSwarm()}</b>.${st.opts.traitor ? ` A hidden traitor wins alone if the whole Reach's index reaches ${LF.traitorBar(st)} at the end.` : ''}</p>
      <div class="ends"><button class="btn go" data-close>Close</button></div></div>`);
  }
  function menu() {
    const on = S.mode === 'online', live = S.game && S.game.phase !== 'over';
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide"><button id="mRules">How to play</button><button id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button><button id="mFast" aria-pressed="${fastBots()}">Fast bots: <b>${fastBots() ? 'on' : 'off'}</b> <small>${fastBots() ? 'the others move quickly, their battles flash on the map' : 'see each pick, target and move'}</small></button><button id="mScenes">Battle scenes: <b>${scenesOn() ? 'on' : 'off'}</b> <small>${scenesOn() ? 'space and surface battles play in the arena (watch or skip)' : 'battles flash on the map'}</small></button><button id="mCoach">💡 Advice line: <b>${coachOn() ? 'on' : 'off'}</b> <small>a hint in the dock about what to do next</small></button>${live ? '<button id="mTour">▶ Guided tour <small>eight short steps on the real board</small></button>' : ''}${live ? `<button id="mPause">⏸ Pause</button><button id="mLeave">${on ? 'Leave for now' : 'Save and quit'}</button>` : ''}<button id="mEnd">${on ? 'Leave for good' : 'End this game'}</button></div><div class="ends"><button class="btn" data-close>Back</button></div></div>`);
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mFast').onclick = () => { store.set('lf:fastBots', !fastBots()); closeOverlay(o); toast(fastBots() ? 'Fast bots on.' : "Fast bots off: you'll see each pick, target and move."); };
    o.querySelector('#mCoach').onclick = () => { store.set('lf:coach', !coachOn()); closeOverlay(o); renderDock(); toast(coachOn() ? 'Advice line on.' : 'Advice line off.'); };
    if (live) o.querySelector('#mTour').onclick = () => { closeOverlay(o); startTour(); };
    o.querySelector('#mScenes').onclick = () => { store.set('lf:scenes', !scenesOn()); closeOverlay(o); toast(scenesOn() ? 'Battle scenes on.' : 'Battle scenes off: battles flash on the map.'); };
    if (live) { o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); }; o.querySelector('#mLeave').onclick = () => { closeOverlay(o); toast(on ? 'Rejoin from Continue on the start screen.' : 'Saved. Pick it up from Continue.'); leaveGame(); }; }
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); confirmSheet(on ? 'Leave this game for good?' : 'End this game?', on ? 'It comes off your Continue list. The others can keep playing.' : 'Your saved game is thrown away.', on ? 'Leave' : 'End it', () => { if (S.room) Saves.forgetRoom(S.room.code); else Saves.clearLocal(); S.game = null; leaveGame(); }); };
  }
  function maybeOver() { const st = S.game; if (!st || st.phase !== 'over' || S.overShown) return; if (R && R.busy()) return; S.overShown = true; setTimeout(gameOver, 600 * (window.LF_TEST_SPEED || 1)); }
  function gameOver() {
    const st = S.game; if (!st) return; clearTimeout(S.botT);
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const v = S.viewer, W = st.players[st.winner], iWin = v === st.winner, T = st.players.find(q => q.traitor);
    const head = st.why === 'fallen' ? 'The Reach falls' : st.traitorWon ? 'The Swarm wins' : st.why === 'last' ? 'The last fleet' : 'The last round';
    const rows = st.final.map((f, i) => { const q = st.players[f.pid]; return `<tr class="${f.pid === v ? 'me' : ''}"><td>${i + 1}. <span style="color:${q.color}">■</span> ${esc(q.name)}<br><small style="color:var(--mut)">${esc(q.hname)}${q.out ? ' · out' : ''}${q.traitor ? ' · 🕷 traitor' : ''}</small></td><td class="n">${f.credits}</td><td class="n">${f.ore}</td><td class="n">${f.ships}</td><td class="n">${f.bases + f.defs}</td><td class="n"><b>${f.total}</b></td></tr>`; }).join('');
    const who = st.players.filter(q => q.bot && q.persona).map(q => `<li><b style="color:${q.color}">${esc(q.name)}</b> (${esc(q.short)}) was <b>${LF.PERSONAS[q.persona].name}</b>: ${esc(LF.PERSONAS[q.persona].blurb)}</li>`).join('');
    const stats = st.players.map(q => `<li><b style="color:${q.color}">${esc(q.short)}</b>: ${q.st.bases} base${q.st.bases === 1 ? '' : 's'} founded, ${q.st.cleared} worlds cleared, ${q.st.kills} bugs killed, ${q.st.hives} hive mother${q.st.hives === 1 ? '' : 's'}, ${q.st.mined} ore dug, ${q.st.tolls} ₵ in fuel tolls, ${q.st.sunk} station${q.st.sunk === 1 ? '' : 's'} sunk</li>`).join('');
    const o = overlay(`<div class="sheet" style="width:min(740px,100%)"><div class="big2" style="color:${st.traitorWon ? '#ff9ae9' : W.color}">${esc(head)}</div><p style="text-align:center">${st.why === 'fallen' ? `${LF.obMax(st)} outbreaks: the Swarm overruns the Reach and the fleets scatter. ` : ''}${st.traitorWon ? `The Swarm index reached ${st.swarmEnd} (the traitor needed ${st.traitorBar}). <b>${esc(W.name)}</b> (${esc(W.short)}) was the traitor, and wins alone.` : iWin ? '<b>You are the richest fleet: you win.</b>' : `<b>${esc(W.name)}</b> (${esc(W.short)}) ends the richest.`}${T && !st.traitorWon ? ` The traitor was <b style="color:${T.color}">${esc(T.name)}</b> (${esc(T.short)}); the Swarm index ended at ${st.swarmEnd} of the ${st.traitorBar} needed.` : ''}</p>
      <div style="overflow:auto"><table><tr><th>Wealth</th><th class="n">₵</th><th class="n">Ore</th><th class="n">Ships</th><th class="n">Bases</th><th class="n">Total</th></tr>${rows}</table></div>
      ${who ? `<h3>Who you fought</h3><ul>${who}</ul>` : ''}<h3>The record</h3><ul>${stats}</ul>
      <div class="ends" style="justify-content:center" id="overBtns"></div></div>`, true);
    const box = o.querySelector('#overBtns');
    const add = (t, fn, go) => { const b = el('button', 'btn' + (go ? ' go' : ''), t); b.onclick = fn; box.appendChild(b); };
    add('See the Reach', () => closeOverlay(o));
    if (S.mode === 'local') { add('Play again', () => { closeOverlay(); const s = S.setup || { players: st.players.map(p => ({ name: p.name, bot: p.bot })), houses: st.players.map(p => p.house), len: st.opts.len, traitor: st.opts.traitor }; startLocal(Object.assign({}, s, { seed: null, players: s.players.map(p => Object.assign({}, p, { persona: null })) }), true); }, true); add('Back to the start', () => { closeOverlay(); S.game = null; leaveGame(); }); }
    else { if (isHost()) add('New game with this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.paused = null; }); }, true); add('Leave room', () => { closeOverlay(); if (S.room) Saves.forgetRoom(S.room.code); S.game = null; leaveGame(); }); }
    if (iWin) Snd.win(); else Snd.lose();
    report(st);
  }
  function report(st) {
    if (S.reported) return; S.reported = true;
    const firstHuman = st.players.find(p => !p.bot), place = {}; st.final.forEach((f, i) => { place[f.pid] = i + 1; });
    const players = st.players.map(p => ({ name: p.name, cid: S.mode === 'online' ? (p.bot ? null : p.cid) : (!p.bot && firstHuman && p.id === firstHuman.id ? ME : null), bot: p.bot, local: mine(p.id), place: place[p.id], won: p.id === st.winner, score: st.final.find(f => f.pid === p.id).total }));
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : 'bots', rounds: Math.min(st.round, st.rounds), players };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }
  function rules() {
    const inGame = !!S.game && S.game.phase === 'play' && !$('#game').classList.contains('hidden');
    const o = overlay(`<div class="sheet"><h2>How to play</h2>
      ${inGame ? '<button class="btn go" id="rTour" style="width:100%;margin-bottom:10px">▶ Take the guided tour (8 steps on the board)</button>' : '<p class="note">Your first game starts with a short guided tour on the real board. Replay it any time from the ☰ menu.</p>'}
      <p>You command four <b>battle stations</b> (carrier groups) on a ring of star systems with the Core, Meridian Yards, in the middle. <b>The richest fleet after the last round wins</b>: credits, ore, ships and bases all count. Income comes only from <b>ore</b> and <b>bases</b>.</p>
      <h3>1. The relay</h3><p>Each turn only the <b>next station</b> in your relay (①②③④, then round again) moves, and it <b>must jump</b>: one lane (1 fuel) or two (3 fuel). Tap a gold ring on the map or a jump button. It then works in the system it reaches; the other three hold where they are.</p>
      <h3>2. Clear the bugs</h3><p>Land <b>troopers</b> 🪖 (⬇ Land) on a world with bugs 🪲: they fight at once, with air support from your gunships and carriers in the system. Orders: <b>Clear</b>, <b>Hold</b> (lose less, kill less), <b>Raid the hive</b> (go for a hive mother: ${LF.BOUNTY} ₵ bounty). Infestation cards keep adding bugs back, so leave troopers on worlds you want to keep.</p>
      <h3>3. Mine</h3><p><b>Miners</b> ⛏ dig only on a world <b>you hold</b> with <b>no bugs</b>. Miners left with bugs and no troopers are <b>wiped out</b>, so land them with a trooper company. At the <b>end of each round</b> every miner adds the world's <b>richness (1 to 3)</b> to that world's stockpile (up to ${LF.STOCK_CAP}). The ⛏ tag on the map shows "+2/round · stockpile 4", or why a world isn't digging.</p><p><b>Each station carries its own miners.</b> Once a station has dropped its miners, it has none for the next world: the Worlds tab says how many are aboard and how many you have in all (at most ${LF.CAPS.min}), <b>Where ▸</b> lists every group, and the ⬇ Land sheet offers the fixes: pick some up from a world in this system, buy one at a shipyard, or wait for the station that carries some.</p>
      <h3>4. Lift and sell</h3><p>The <b>next of your stations to jump into that system lifts the stockpile automatically</b>: ${LF.STATION.lift} ore, plus ${LF.STATION.liftFrt} for each freighter aboard. Crates fly up and <b>CARGO</b> ticks up. Cargo sells for <b>1 ₵ an ore</b> as soon as the station reaches <b>your base, a trade port or the Core</b>.</p>
      <h3>5. Build a base</h3><p>A base needs: a <b>site</b> (a gold mark under the world), <b>no bugs</b>, the world <b>held</b> by you, <b>${LF.BASE.miners} miners</b> there, <b>${LF.BASE.ore} ore</b> (its stockpile plus your station's cargo) and <b>${LF.BASE.cost} ₵</b>. The 🏗 Base button and the world's card tick each one off. A base pays <b>${LF.BASE.tax} ₵ a round</b>, sells you ships, refuels and repairs you free, buys your cargo, and <b>charges rivals who refuel there</b> (${LF.FUEL.fee} ₵ plus 1 a fuel). Defences (guns, shields, silos, minefields, platforms) guard it.</p>
      <h3>6. Buy ships</h3><p>Ships are sold at the <b>Core</b> (Meridian Yards) or <b>your own bases</b>: open the <b>🛒 Shipyard</b> tab there. Trade ports sell only fuel. People are limited: at most <b>${LF.CAPS.trp} trooper companies</b> and <b>${LF.CAPS.min} miners</b> (you start with 8 of each, and ${LF.START_CREDITS} ₵).</p>
      <h3>7. The Swarm (like Pandemic)</h3><p>Infestation cards come at the Swarm's rate. Each hit adds bugs (levels ● 1-4, ●● 5-8, ●●● 9+). A hit on a level-3 world raises a <b>hive mother</b> 👑; a hit on a hive mother's world is an <b>outbreak</b>: the bugs jump to the other worlds in the system and next door, other hive mothers break out too, and a swarm hits the stations there. Hive mothers also spread every round. <b>Surges</b> raise the escalation. Fill the outbreak meter and the Reach falls. Bugs on a base <b>suppress</b> it until troopers clear them; a base alone with a hive mother is destroyed.</p>
      <h3>Fighting</h3><p>Once a turn you may attack a rival's station in your system, or the guards over his world, with a <b>stance</b> and <b>targets</b>. A station that loses its hull is destroyed with everything aboard, and the winner loots half its cargo. Troopers can invade a rival's world once its orbit is clear.</p>
      <h3>While the others move</h3><p>You can <b>plan your next turn</b>: the 📋 box in the dock (or the 💡 line) picks where your next station jumps, a landing when it gets there, and whether to end the turn after. Only you see the plan. It runs on your turn, right after your infestation cards, and every step still plays on everyone's screen. If a card hits a system on the route, the plan waits for you to choose again. In the 🛒 Shipyard, <b>×3, ×5 and Max</b> buy several ships in one tap.</p>
      <h3>Help on screen</h3><p>The <b>💡 line</b> in the dock suggests a next move (turn it off in the ☰ menu). <b>While you were away</b> sums up the others' turns. Hover or tap any world, station or system for its card. 📜 is the fleet log.</p>
      <h3>The hidden traitor (option)</h3><p>One player, chosen in secret, works for the Swarm: once a turn he can stir a nest. He wins alone if the Swarm index reaches its mark at the end.</p>
      <h3>Watching and camera</h3><p>Others' moves play step by step: tap the map to skip a step, <b>Skip ▸▸</b> for the rest, or turn on <b>Fast bots</b> in the menu. Drag to turn, pinch or scroll to zoom, two fingers or right-drag to pan. ⭐ goes to your station, 🎯 shows the whole galaxy.</p>
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
    const tb = o.querySelector('#rTour'); if (tb) tb.onclick = () => { closeOverlay(o); startTour(); };
  }
  // ---------- the guided first game: coach steps on the real board ----------
  function maybeTour() {
    const st = S.game; if (S.tour || S.tourAsked === st.gid || st.phase !== 'play' || store.get('lf:tour', '') === 'done') return;
    if (!myTurn() || st.turn.step !== 'jump') return;
    S.tourAsked = st.gid; setTimeout(() => { if (S.game && !S.tour && myTurn()) startTour(); }, 1400 * (window.LF_TEST_SPEED || 1));
  }
  function startTour() { if (Watch.on) return; if (!S.game) return; S.tour = { i: 0 }; renderTour(); }
  function endTour() { S.tour = null; store.set('lf:tour', 'done'); $('#coach').classList.add('hidden'); $('#coach').innerHTML = ''; tourHi(); if (R) R.resize(); }
  function renderTour() {
    const T = Help.TOUR, t = S.tour; if (!t) return; const step = T[t.i], box = $('#coach');
    box.innerHTML = `<p><b class="tt">${esc(step.title)}.</b> ${step.text}</p><div class="cb"><em>${t.i + 1}/${T.length}</em><button class="sk" data-skip>Skip tour</button><span class="dots">${T.map((_, i) => `<i class="${i === t.i ? 'on' : ''}"></i>`).join('')}</span><button class="btn small" data-back${t.i ? '' : ' disabled'} aria-label="Back">◂</button><button class="btn small go" data-next>${t.i === T.length - 1 ? 'Done ✓' : 'Next ▸'}</button></div>`;
    box.dataset.step = step.id; box.classList.remove('hidden');
    // a step that waits for the game (the jump) moves on by itself only if the game gets there while it is showing
    t.armed = !!step.wait && !!S.game && myTurn() && S.game.turn.step === 'jump';
    box.querySelector('[data-skip]').onclick = () => { endTour(); toast('Tour skipped. Replay it from the ☰ menu or How to play.'); };
    box.querySelector('[data-back]').onclick = () => { if (t.i > 0) { t.i--; renderTour(); } };
    box.querySelector('[data-next]').onclick = () => { if (t.i >= T.length - 1) { endTour(); toast('Tour done. The 💡 line keeps suggesting moves.'); } else { t.i++; renderTour(); } };
    tourHi(); if (R) R.resize();
  }
  // the step's target glows (the dock re-renders often, so this runs after every render)
  function tourHi() {
    document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    const t = S.tour; if (!t) return; const step = Help.TOUR[t.i], st = S.game;
    if (step.wait === 'act' && t.armed && st && myTurn() && st.turn.step === 'act') { t.armed = false; t.i++; return renderTour(); }
    if (!step.target) return; const e = [...document.querySelectorAll(step.target)].find(x => x.offsetWidth > 0); if (!e) return; e.classList.add('coachHi');
    if (t.shown !== t.i) { t.shown = t.i; const dock = document.querySelector('.dock'); if (!e.closest('.dock')) dock.scrollTop = 0; else try { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (err) { /* old browsers */ } }
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = [...document.querySelectorAll('#overlayRoot .overlay')].pop(); if (o && !o.querySelector('#overBtns')) closeOverlay(o); else hideCard(); } });
  document.addEventListener('pointerdown', () => Snd.unlock(), { once: true });
  window.__lf = { S, LF, Help, Bots, commit, startTour, endTour, renderDock, refresh, onState, pause, ME, get R() { return R; }, showCard, hideCard, planetCard, stationCard, systemCard, dropSheet, liftSheet, minersSheet, attackSheet, gameOver };
})();
