/* Spirit of '76: title, campaign ledger, briefings, turns, online rooms, bots and the score pad. */
(function () {
  'use strict';
  const SV = window.SV, Snd = window.SVSound, Net = window.GameNet, RND = window.SVRender, SCN = SV.SCENARIOS;
  const GAME_ID = 'spirit-76';
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* blocked */ } } };
  const SIDE = SV.SIDES, SIDE_COL = RND.SIDE_COL;
  const icons = {}; const icon = (nat, type, size) => icons[nat + type + size] || (icons[nat + type + size] = RND.icon(nat, type, size));
  const adapter = Net.detect(), ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, war: 'campaign', game: null, room: null, doc: null, viewer: null, sel: null, acting: false, botT: null, overShown: false, reported: false, lastKey: null, camp: null, campKey: null, players: null, side: 0, hover: -1, curtainOK: null, paused: false, pauseShown: false };
  const prof = Object.assign({ name: '' }, store.get('arcade:profile', {}));
  const myName = () => (prof.name || 'Colonel').slice(0, 16);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');
  let R = null;
  // Fast bots (menu): skip the beats that show what a bot picked and where it is going. Off by default, kept on this device.
  const fastBots = () => !!store.get('sv:fastBots', false);
  const turnKey = () => S.game ? S.game.gid + ':' + S.game.round + ':' + S.game.turn : '';
  const BOT_NAMES = [['Gen. Greene', 'Gen. Wayne', 'Col. Knox', 'Gen. Putnam', 'Col. Morgan', 'Gen. Stark'], ['Gen. Clinton', 'Lord Percy', 'Gen. Grant', 'Col. Fraser', 'Gen. Pigot', 'Col. Webster']];
  const botName = side => BOT_NAMES[side][Math.floor(Math.random() * BOT_NAMES[side].length)];

  // ================= TITLE =================
  $('#myName').value = prof.name || '';
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name })); });
  let war = store.get('sv:war', 'campaign'), play = 'bots', mySide = store.get('sv:side', 0), battle = store.get('sv:battle', 0);
  let seats = [{ name: myName(), bot: false }, { name: 'Commander 2', bot: false }];
  function renderTitle() {
    document.querySelectorAll('#modePick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === war));
    document.querySelectorAll('#playPick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === play));
    $('#sidesBox').classList.toggle('hidden', play !== 'bots');
    $('#passBox').classList.toggle('hidden', play !== 'pass');
    $('#battleBox').classList.toggle('hidden', war !== 'single');
    $('#campBox').classList.toggle('hidden', war !== 'campaign' || play === 'online');
    $('#localGo').classList.toggle('hidden', play === 'online');
    $('#onlineBox').classList.toggle('hidden', play !== 'online');
    const sp = $('#sidePick'); sp.innerHTML = '';
    [0, 1].forEach(s => { const b = el('button', '', `<img alt="" src="${RND.flag(s)}"><span><b>${SIDE[s]}</b><small>${s ? 'Regulars, Hessians and Jägers. Disciplined volleys.' : 'Continentals, militia and riflemen. Fight for every wall.'}</small></span>`); b.style.setProperty('--c', SIDE_COL[s]); b.setAttribute('aria-pressed', mySide === s); b.onclick = () => { mySide = s; store.set('sv:side', s); renderTitle(); }; sp.appendChild(b); });
    const bp = $('#battlePick'); bp.innerHTML = '';
    SCN.forEach((sc, i) => { const b = el('button', '', `<b>${i + 1}. ${esc(sc.name)}</b><small>${esc(sc.date)}</small>`); b.setAttribute('aria-pressed', battle === i); b.onclick = () => { battle = i; store.set('sv:battle', i); renderTitle(); }; bp.appendChild(b); });
    const ps = $('#passSeats'); ps.innerHTML = '';
    seats.forEach((s, i) => { const r = el('div', 'seat', `<img alt="" src="${RND.flag(i)}" style="width:26px;height:44px"><div class="nm"><input value="${esc(s.name)}" maxlength="16" aria-label="Name"><small>${SIDE[i]}</small></div><button class="btn small ghost">${s.bot ? 'Bot' : 'Person'}</button>`); r.style.setProperty('--c', SIDE_COL[i]); r.querySelector('input').oninput = e => (s.name = e.target.value); r.querySelector('button').onclick = () => { s.bot = !s.bot; renderTitle(); }; ps.appendChild(r); });
    $('#swapPass') || null;
    // the campaign ledger for this way of playing
    if (war === 'campaign' && play !== 'online') {
      const saved = store.get(campKeyFor(), null), L = $('#ledger');
      if (saved && !saved.camp.over) { L.innerHTML = `<b>Campaign in progress</b><div class="note" style="margin:2px 0 0">Next: battle ${saved.camp.i + 1} of 10, ${esc(SCN[saved.camp.i].name)}. Patriots ${saved.camp.points[0]}, British ${saved.camp.points[1]}${play === 'bots' ? ` · you lead the ${SIDE[saved.side]}` : ''}.</div>${trackHTML(saved.camp)}<div class="row"><button class="btn small ghost" id="newCamp">Start over</button></div>`; $('#startBtn').textContent = 'Continue the campaign'; L.querySelector('#newCamp').onclick = () => confirmSheet('Start a new campaign?', 'The campaign in progress will be lost.', 'Start over', () => { const sv = Saves.loadLocal(); if (sv && sv.payload.campKey === campKeyFor()) Saves.clearLocal(); store.set(campKeyFor(), null); renderTitle(); if (cont) cont.render(); }); }
      else { L.innerHTML = `<b>Lexington to Yorktown</b><div class="note" style="margin:2px 0 0">Ten battles. Each winner takes a reward into the next; the loser gets reinforcements. Most campaign points after Yorktown (worth 2) wins the war.</div>`; $('#startBtn').textContent = 'Begin the campaign'; }
    } else $('#startBtn').textContent = 'To arms!';
  }
  const campKeyFor = () => 'sv:camp:' + play;
  function trackHTML(c, now) { return `<div class="track">${SCN.map((sc, i) => { const h = c.history[i]; return `<span class="${h ? (h.winner === 0 ? 'p' : h.winner === 1 ? 'b' : '') : i === c.i ? 'now' : ''}" title="${esc(sc.name)}">${i + 1}</span>`; }).join('')}</div>`; }
  document.querySelectorAll('#modePick button').forEach(b => b.onclick = () => { war = b.dataset.m; store.set('sv:war', war); renderTitle(); });
  document.querySelectorAll('#playPick button').forEach(b => b.onclick = () => { play = b.dataset.p; renderTitle(); });
  renderTitle();
  $('#startBtn').onclick = () => startBtn();
  function startBtn(sure) {
    Snd.unlock();
    const sv = Saves.loadLocal();
    // "Continue the campaign" picks up the battle in progress when the saved game is this campaign
    if (sv && war === 'campaign' && sv.payload.campKey === campKeyFor()) { const c = store.get(campKeyFor(), null); if (c && !c.camp.over) return resumeLocal(sv.payload); }
    if (!sure && sv) return confirmSheet('Start a new battle?', 'You have a saved game on this device. A new one replaces it.', 'Start new', () => startBtn(true));
    let players;
    if (play === 'bots') { players = [0, 1].map(s => s === mySide ? { name: myName() } : { name: botName(s), bot: true }); }
    else { if (seats.every(s => s.bot)) return toast('At least one commander must be a person.'); players = seats.map((s, i) => ({ name: s.name.trim() || SIDE[i], bot: s.bot })); }
    S.mode = 'local'; S.room = null;
    if (war === 'campaign') {
      let saved = store.get(campKeyFor(), null);
      if (!saved || saved.camp.over) saved = { camp: SV.newCampaign(), players, side: mySide };
      else if (play === 'bots') players = saved.players; // keep the same armies and names
      store.set(campKeyFor(), saved);
      S.campKey = campKeyFor(); S.camp = saved.camp; S.players = saved.players; S.side = saved.side || 0;
      startLocal(saved.camp.i, saved.players, saved.camp);
    } else { S.campKey = null; S.camp = null; S.players = players; S.side = mySide; startLocal(battle, players, null); }
  }
  $('#netLabel').innerHTML = adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, rooms only work between tabs in this browser.' : '';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  $('#rulesBtn').onclick = () => rules(); $('#keyBtnT').onclick = () => unitKey(); $('#keyBtn').onclick = () => unitKey();

  // ---- the title painting: a drummer and a line of Continentals on a hill at dawn ----
  (function titleArt() {
    const cv = $('#titleCv'), c = cv.getContext('2d'), t0 = performance.now();
    function fr(now) {
      if ($('#title').classList.contains('hidden')) { requestAnimationFrame(fr); return; }
      const dpr = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); const t = (now - t0) / 1000;
      const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#5b4a6a'); sky.addColorStop(0.45, '#d89a62'); sky.addColorStop(0.7, '#f1cf8e'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,240,200,.8)'; c.beginPath(); c.arc(w * 0.75, h * 0.62, Math.min(w, h) * 0.08, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#6a5a3a'; c.beginPath(); c.moveTo(0, h * 0.72); for (let x = 0; x <= w; x += 20) c.lineTo(x, h * 0.7 - Math.sin(x / 160) * 20); c.lineTo(w, h); c.lineTo(0, h); c.fill();
      c.fillStyle = '#4a3e26'; c.beginPath(); c.moveTo(0, h * 0.82); for (let x = 0; x <= w; x += 20) c.lineTo(x, h * 0.8 - Math.sin(x / 90 + 1) * 10); c.lineTo(w, h); c.lineTo(0, h); c.fill();
      for (let i = 0; i < 16; i++) { const x = ((t * 26 + i * 70) % (w + 200)) - 100, k = Math.min(1.5, h / 520), sp = RND.soldierCanvas(i % 7 === 0 ? 'mil' : 'cont'); if (sp) c.drawImage(sp, x - 20 * k, h * 0.82 - 76 * k + Math.abs(Math.sin(t * 6 + i)) * -2, 40 * k, 80 * k); }
      requestAnimationFrame(fr);
    }
    requestAnimationFrame(fr);
  })();

  // ================= ONLINE =================
  // ---- saved games and rooms to come back to (save.js); the Continue card replaces the old "Rejoin room" button ----
  const Saves = window.GameSave;
  // who an online game is waiting on, for "your turn" alerts (save.js writes it into the room as doc.waitOn)
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase === 'over') return []; if (st.phase !== 'play') return []; const p = st.players[st.turn]; return p && !p.bot ? [p.cid] : []; };
  var cont = Saves.mountContinue(document.querySelector('#title .case'), { local: s => resumeLocal(s.payload), room: code => { play = 'online'; renderTitle(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { play = 'online'; renderTitle(); $('#joinCode').value = qs.toUpperCase(); }
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = Net.newCode(), room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, war, battle, campaign: war === 'campaign' ? SV.newCampaign() : null, seats: [{ cid: ME, name: myName(), bot: false }] }); });
      if (ok) return enterRoom(room); room.stop();
    }
    toast('Could not reach the server. Try again in a moment.');
  };
  $('#joinRoom').onclick = () => joinRoom($('#joinCode').value.trim().toUpperCase());
  $('#joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#joinRoom').click(); });
  async function joinRoom(code) {
    Snd.unlock();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) return toast('Type the 5-letter room code.');
    const room = Net.Room(adapter, code, onDoc), doc = await room.refresh();
    if (!doc) { room.stop(); return toast(room.offline ? 'Could not reach the server.' : `There's no room with code ${code}.`); }
    if (doc.status !== 'lobby') { if (doc.seats.some(s => s.cid === ME)) return enterRoom(room); room.stop(); return toast('That battle has already started.'); }
    if (!doc.seats.some(s => s.cid === ME)) { const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= 2) return false; if (d.seats.some(s => s.cid === ME)) return; d.seats.push({ cid: ME, name: myName(), bot: false }); }); if (!ok) { room.stop(); return toast('That room is full.'); } }
    enterRoom(room);
  }
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; store.set('sv:lastRoom', { code: room.code, at: Date.now() }); room.start(1000); onDoc(room.doc); }
  $('#addBot').onclick = () => S.room.edit(d => { if (d.seats.length >= 2 || d.status !== 'lobby') return false; d.seats.push({ cid: 'bot-' + Math.random().toString(36).slice(2, 6), name: botName(d.seats.length), bot: true }); });
  $('#swapSides').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME) return false; d.seats.reverse(); });
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null; store.set('sv:lastRoom', null);
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => {
    if (d.status !== 'lobby' || d.host !== ME || d.seats.length !== 2) return false;
    d.status = 'play'; d.war = war; d.battle = battle; if (war === 'campaign' && !d.campaign) d.campaign = SV.newCampaign(); if (war !== 'campaign') d.campaign = null;
    d.game = SV.newGame({ battle: war === 'campaign' ? d.campaign.i : battle, players: d.seats.map(s => ({ name: s.name, bot: s.bot, cid: s.cid })), campaign: d.campaign });
  });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = '';
    [0, 1].forEach(i => { const s = doc.seats[i]; const r = el('div', 'seat', `<img alt="" src="${RND.flag(i)}" style="width:26px;height:44px"><div class="nm">${s ? esc(s.name) : '<span style="color:var(--mut)">Open seat</span>'}<small>${SIDE[i]}${s && s.cid === doc.host ? ' · host' : ''}${s && s.cid === ME ? ' · you' : ''}</small></div>${s && s.bot && doc.host === ME ? '<button class="btn small ghost">✕</button>' : ''}`); r.style.setProperty('--c', SIDE_COL[i]); const x = r.querySelector('button'); if (x) x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.cid !== s.cid); }); box.appendChild(r); });
    const host = doc.host === ME;
    ['startOnline', 'addBot', 'swapSides'].forEach(id => $('#' + id).classList.toggle('hidden', !host));
    $('#startOnline').disabled = doc.seats.length !== 2;
    $('#lobbyWait').textContent = host ? `${war === 'campaign' ? (doc.campaign && doc.campaign.i ? `Campaign: next is battle ${doc.campaign.i + 1}, ${SCN[doc.campaign.i].name}.` : 'A 10-battle campaign (the room keeps it between sessions).') : 'Single battle: ' + SCN[battle].name + '.'} Pick War and Battle above before you start.` : 'Waiting for the host to start.';
  }
  function onDoc(doc) {
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); return leaveRoom(); }
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) showTitle(); if (!doc.seats.some(s => s.cid === ME)) { S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; } return renderLobby(doc); }
    if (doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That battle has already started.'); S.room.stop(); S.room = null; return; }
      S.camp = doc.campaign || null;
      if ($('#game').classList.contains('hidden')) showGame();
      const fresh = !S.game || doc.game.gid !== S.game.gid;
      if (fresh || doc.game.v !== S.game.v) { if (fresh) { S.overShown = false; S.reported = false; closeOverlay(); } S.game = doc.game; onState(); if (fresh) { briefing(); setTimeout(() => R && R.fit(), 30); } }
      if (doc.status === 'between' && S.overShown && S.betweenSeen !== doc.campaign.history.length) { S.betweenSeen = doc.campaign.history.length; gameOver(); }
      const goesOn = doc.game.phase !== 'over' || (doc.campaign && !doc.campaign.over);
      if (goesOn) Saves.rememberRoom(doc.code, { label: doc.campaign ? 'Online campaign' : 'Online battle', detail: saveDetail(doc.game, doc.campaign) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }
  // An online pause is part of the room: every screen shows it and nobody moves until someone resumes.
  function onlinePause(doc) {
    if (R && R.hold) R.hold(!!doc.paused && doc.game.phase !== 'over');
    if (!doc.paused || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); if (doc.game.phase !== 'over') toast('Back to battle.'); scheduleBot(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT);
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the battle' : 'Paused by ' + doc.paused.by,
      text: 'Nobody can move until someone presses Resume. You can leave and come back later: the battle waits in the room, and it shows under Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => { S.pauseShown = false; const room = S.room; if (room) room.stop(); S.room = null; S.game = null; S.doc = null; showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); }, quitLabel: 'Leave for now' });
  }
  const pausedNow = () => S.paused || (S.mode === 'online' && S.doc && S.doc.paused);
  function saveDetail(st, camp) {
    const sc = SCN[st.bi];
    if (camp && st.phase === 'over' && camp.history.length > st.bi) return camp.over ? 'the war is over' : `next: battle ${camp.i + 1} of 10, ${SCN[camp.i].name}`;
    return (camp ? `battle ${st.bi + 1} of 10, ` : '') + `${sc.name}, ` + (st.phase === 'over' ? 'battle over' : `round ${st.round} of ${st.rounds}`);
  }
  function pause() {
    const st = S.game; if (!st || st.phase === 'over') return;
    if (S.mode === 'online') { S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); if (R && R.hold) R.hold(true); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: S.camp ? 'Your campaign and this battle are saved on this device. Leave now and pick them up later from Continue on the start screen.' : 'Your battle is saved on this device. Leave now and pick it up later from Continue on the start screen.',
      resume: () => { S.paused = false; if (R && R.hold) R.hold(false); scheduleBot(); refresh(); },
      quit: () => { S.paused = false; S.game = null; showTitle(); }, quitLabel: 'Save and quit' });
  }
  $('#pauseBtn').onclick = () => pause();
  // the local save holds the whole campaign (which battle, results so far, rewards) plus the battle in progress
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    const camp = S.camp, settled = camp && st.phase === 'over' && camp.history.length > st.bi;
    if (st.phase === 'over' && (!camp || (settled && camp.over))) return Saves.clearLocal();
    const two = humans(st).length > 1;
    Saves.saveLocal({ v: 1, game: settled ? null : st, players: S.players, camp, campKey: S.campKey, side: S.side },
      { label: camp ? (two ? 'One-device campaign' : 'Campaign vs a bot') : (two ? 'One-device battle' : 'Battle vs a bot'), detail: saveDetail(st, camp) });
  }
  function resumeLocal(p) {
    if (!p || (!p.game && !p.camp)) return;
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } Saves.closePause(); closeOverlay();
    S.mode = 'local'; S.doc = null; S.paused = false; S.pauseShown = false; S.overShown = false; S.reported = false; S.lastKey = null; S.sel = null; S.curtainOK = null; S.warned = false;
    S.players = p.players; S.camp = p.camp || null; S.campKey = p.campKey || null; S.side = p.side || 0;
    if (S.campKey && S.camp) store.set(S.campKey, { camp: S.camp, players: S.players, side: S.side });
    if (!p.game) return startLocal(S.camp.i, S.players, S.camp); // between battles: the next one begins
    S.game = p.game; showGame(); onState(); setTimeout(() => R && R.fit(), 30);
    toast(S.camp ? 'Welcome back. Your campaign is just as you left it.' : 'Welcome back. Your battle is just as you left it.');
  }

  // ================= GAME =================
  function startLocal(bi, players, camp) {
    S.overShown = false; S.reported = false; S.lastKey = null; S.sel = null; S.curtainOK = null;
    S.paused = false; S.game = SV.newGame({ battle: bi, players, campaign: camp }); saveLocal();
    showGame(); onState(); briefing(); setTimeout(() => R && R.fit(), 30);
  }
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden');
    if (!R) R = RND.Renderer($('#cv'), { onTap, hover: onHover, dragStart, dragOver, drop, idle: () => { refresh(); maybeCurtain(); scheduleBot(); }, sound: k => Snd[k] && Snd[k](), turn: e => turnBanner(e), over: () => refresh(),
      stepwise: () => !fastBots() && S.skipTurn !== turnKey(), isMine: side => mine(side), seq: seqCaption });
    else R.resize();
    if (R.hold) R.hold(false);
  }
  function showTitle() { clearTimeout(S.botT); Saves.closePause(); closeOverlay(); $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); renderTitle(); if (cont) cont.render(); }
  $('#menuBtn').onclick = () => menu();
  $('#sideBtn').onclick = () => $('#side').classList.toggle('open');
  $('#zoomIn').onclick = () => R && R.zoom(1.3); $('#zoomOut').onclick = () => R && R.zoom(1 / 1.3);
  $('#rotL').onclick = () => R && R.rotate && R.rotate(Math.PI / 4); $('#rotR').onclick = () => R && R.rotate && R.rotate(-Math.PI / 4);
  $('#viewBtn').onclick = () => { if (!R) return; const a = (R.angle + 1) % 3; R.setAngle(a); toast(['Low view: down among the troops. Drag to turn the field.', 'Raised view. Drag to turn the field.', 'High view: the whole field.'][a]); };

  const mine = side => side != null && S.game.players[side] && (S.mode === 'local' ? !S.game.players[side].bot : S.game.players[side].cid === ME);
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);
  const humans = st => st.players.filter(p => mine(p.id));
  function viewerSide() { const st = S.game; if (S.mode === 'online') return st.players.findIndex(p => p.cid === ME); if (!st.players[st.turn].bot) return st.turn; if (S.viewer != null && !st.players[S.viewer].bot) return S.viewer; return st.players.find(p => !p.bot).id; }
  const needCurtain = () => S.mode === 'local' && !!S.game && humans(S.game).length > 1 && S.game.phase === 'play';
  const canAct = () => { const st = S.game; return st && st.phase === 'play' && st.turn === S.viewer && mine(S.viewer) && !S.acting && !(R && R.busy()) && !(needCurtain() && S.curtainOK !== S.viewer); };
  function onState() {
    const st = S.game; S.viewer = viewerSide();
    const k = st.gid + ':' + st.round + ':' + st.turn; if (k !== S.lastKey) { S.lastKey = k; S.sel = null; if (needCurtain()) { const was = S.turnSnap; S.handover = was && was.gid === st.gid ? { from: was, events: (st.fxq || []).filter(e => e.seq > (was.fx.seq || 0)) } : null; if (S.handover && S.handover.events.length && S.handover.events[0].seq !== (was.fx.seq || 0) + 1) S.handover = null; S.turnSnap = st; } }
    if (S.sel != null) { const u = st.units[S.sel]; if (!u || !u.alive) S.sel = null; }
    refresh(); maybeCurtain(); scheduleBot();
  }
  function maybeCurtain() {
    if (!needCurtain() || S.curtainOK === S.viewer || (R && R.busy()) || document.querySelector('.overlay')) return;
    const p = S.game.players[S.viewer];
    const o = overlay(`<div class="sheet"><img alt="" src="${RND.flag(S.viewer)}" style="width:60px;height:100px"><h2>${esc(p.name)}, your orders</h2><p>The ${SIDE[S.viewer]} move. Pass the device.</p><div class="ends" style="justify-content:center"><button class="btn go" id="cOK">Ready</button></div></div>`, true);
    o.classList.add('curtain'); o.querySelector('#cOK').onclick = () => { S.curtainOK = S.viewer; closeOverlay(o); Snd.drum(); const h = S.handover; S.handover = null; if (h && R && R.replay && !fastBots()) R.replay(h.from, h.events); refresh(); };
  }
  function scheduleBot() {
    clearTimeout(S.botT); const st = S.game; if (!st || st.phase !== 'play' || !st.players[st.turn].bot) return;
    if (!isHost()) { const h = st.players.find(q => !q.bot && q.cid); if (!(S.doc && Date.now() - (S.doc.at || 0) > 7000 && h && h.cid === ME)) return; }
    if (document.querySelector('.overlay.brief') || pausedNow()) return;
    S.botT = setTimeout(() => { if (S.game !== st || pausedNow()) return; if (R && R.busy()) return scheduleBot(); const a = SV.botAction(st, st.turn); if (a) commit(st.turn, a, true); }, 380);
  }
  async function commit(side, act, isBot) {
    if (S.acting && !isBot) return; const st = S.game;
    if (pausedNow()) { if (!isBot) toast('The battle is paused.'); return; }
    const err = SV.check(st, side, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return; }
    if (S.mode === 'local') { S.game = SV.apply(st, side, act); saveLocal(); return onState(); }
    S.acting = !isBot; const gid = st.gid;
    try { const ok = await S.room.edit(d => { if (d.paused || !d.game || d.game.gid !== gid || SV.check(d.game, side, act)) return false; d.game = SV.apply(d.game, side, act); }); if (!ok && !isBot) toast('That didn\'t go through. Try again.'); } finally { S.acting = false; refresh(); }
  }

  // ---------- a bot's move, step by step: what it picked, where it goes (the renderer's beats call this) ----------
  function seqCaption(info) {
    S.seqInfo = info || null;
    if (window.__svSeqLog) window.__svSeqLog.push(info ? { stage: info.stage, kind: info.kind, side: info.side, u: info.u, t: info.t, at: Date.now() } : null);
    if (S.game) renderHUD();
  }
  function seqText(i) {
    const st = S.game, who = esc(st.players[i.side] ? st.players[i.side].name : SIDE[i.side]), U = id => st.units[id] ? `the <b>${esc(SV.unitName(st.units[id]))}</b>` : 'a unit';
    if (i.stage === 'order') return `<b>${who}</b> orders an officer and the ${i.units.length - 1} unit${i.units.length > 2 ? 's' : ''} beside him.`;
    if (i.stage === 'select') return `<b>${who}</b> orders ${U(i.u)}.`;
    if (i.kind === 'move') return `<b>${who}</b>: ${U(i.u)} march${i.steps > 1 ? ` ${i.steps} hexes` : ' 1 hex'}.`;
    if (i.kind === 'exit') return `<b>${who}</b>: ${U(i.u)} march off the field.`;
    const n = (i.dice || []).length;
    return `<b>${who}</b>: ${U(i.u)} ${i.kind === 'charge' ? 'charge' : i.cannon ? 'fire on' : 'fire at'} ${U(i.t)}, ${n} ${n === 1 ? 'die' : 'dice'}.`;
  }

  // ---------- what the field shows ----------
  function uiFor(st) {
    const ui = { hover: S.hover >= 0 ? S.hover : null };
    if (canAct() && S.sel != null) {
      const u = st.units[S.sel];
      if (u && u.alive && u.side === S.viewer) {
        ui.sel = u.at;
        if (u.ordered || st.orders > 0) {
          ui.moves = [...SV.moveTargets(st, u).keys()];
          ui.fire = SV.fireTargets(st, u).map(at => ({ at, dice: SV.fireDice(st, u, at) }));
          ui.charge = SV.chargeTargets(st, u).map(at => ({ at, dice: SV.meleeDice(st, u, at) }));
        }
      }
    }
    return ui;
  }
  function refresh() { const st = S.game; if (!st || !R) return; R.setState(st, S.viewer, uiFor(st)); renderHUD(); if (st.phase === 'over' && !S.overShown && !R.busy()) { S.overShown = true; setTimeout(gameOver, 900); } }
  function renderHUD() {
    const st = S.game, sc = SCN[st.bi], need = sc.win;
    $('#round').innerHTML = `<span class="bn">${esc(sc.name)} · </span>round ${st.round}/${st.rounds}`;
    // the score and the dispatches wait until the moves on the field have played, so they never give a result away early
    const playing = R && R.busy() && $('#log').childElementCount > 0;
    if (!playing) $('#scores').innerHTML = [0, 1].map(s => `<span class="sc${st.turn === s && st.phase === 'play' ? ' turn' : ''}" title="${SIDE[s]}: ${st.score[s]} of ${need[s]} victory points"><img alt="" src="${RND.flag(s)}">${st.score[s]}/${need[s]}<span class="bar"><i style="width:${Math.min(100, st.score[s] / need[s] * 100)}%;background:${SIDE_COL[s]}"></i></span></span>`).join('');
    // goals and log
    $('#goals').innerHTML = sc.goals.map(g => `<li>${esc(g)}</li>`).join('') + `<li><b>Time:</b> ${sc.time === 'vp' ? 'when the rounds run out, the side with more points wins.' : `if nobody reaches their goal, the ${SIDE[sc.time]} win.`}</li>`;
    if (!playing) $('#log').innerHTML = st.log.slice().reverse().map(l => `<div class="${l.big ? 'big' : ''}" style="--c:${l.who != null ? SIDE_COL[l.who] : '#9a8a6a'}">${esc(l.t)}</div>`).join('');
    const hint = $('#hint'), panel = $('#panel'), seqNow = S.seqInfo && R && R.busy() && st.phase !== 'over', keepSkip = seqNow && panel.querySelector('.seqSkip');
    if (!keepSkip) panel.innerHTML = ''; // the Skip button stays put while the steps play, so a tap on it always lands
    if (st.phase === 'over') { hint.innerHTML = `<b>${st.winner == null ? 'A draw' : SIDE[st.winner] + ' win'}.</b> ${esc(st.reason)}`; panel.appendChild(row([el('span', 'grow'), btn(S.camp ? 'Campaign' : 'Results', 'go small', gameOver)])); return; }
    const orders = `<span class="orders" title="Orders left">${Array.from({ length: st.orders }, () => '<i></i>').join('')}${st.orders ? '' : '<i class="used"></i>'} ${st.orders} order${st.orders === 1 ? '' : 's'}</span>`;
    if (seqNow) { hint.innerHTML = seqText(S.seqInfo); if (!keepSkip) panel.appendChild(row([el('span', 'grow'), btn('Skip ▸▸', 'ghost small seqSkip', () => { S.skipTurn = turnKey(); R.skip(true); })])); return; }
    if (!canAct()) { hint.innerHTML = st.players[st.turn].bot ? `<b>${esc(st.players[st.turn].name)}</b> is giving orders…` : mine(st.turn) ? '<b>Your orders…</b>' : `Waiting for <b>${esc(st.players[st.turn].name)}</b>.`; return; }
    const u = S.sel != null ? st.units[S.sel] : null;
    if (u && u.alive) {
      const T = SV.TYPES[u.type], tt = SV.ter(st, u.at), can = u.ordered || st.orders > 0;
      const bits = [];
      if (!u.ordered) bits.push(can ? (u.o ? 'Ordering it uses 1 order and also orders the units next to it.' : 'Ordering it uses 1 order.') : '<b>No orders left.</b>');
      if (u.ordered && (u.fired || u.charged)) bits.push('It has fought this turn.');
      else bits.push('Gold dots: move. Red rings: fire. ⚔: charge.');
      hint.innerHTML = `<b>${esc(SV.unitName(u))}</b>${u.o ? ' with an officer' : ''}, strength ${u.str}/${u.max}, in ${tt.name.toLowerCase()}. ${bits.join(' ')}`;
      const acts = [];
      if (SV.canExit(st, u) && can) acts.push(btn('March off the field', 'blue small', () => commit(S.viewer, { t: 'exit', u: u.id })));
      panel.appendChild(row([el('span', '', orders), ...acts, el('span', 'grow'), btn('Done', 'ghost small', () => { S.sel = null; refresh(); }), btn('End turn', 'red', endTurn)]));
    } else {
      hint.innerHTML = `<b>Your turn.</b> Tap one of your units. You have ${st.orders} order${st.orders === 1 ? '' : 's'}; an officer's order also moves the units beside him.`;
      panel.appendChild(row([el('span', '', orders), btn('Briefing', 'ghost small', briefing), el('span', 'grow'), btn('End turn', 'red', endTurn)]));
    }
  }
  const row = items => { const r = el('div', 'acts'); items.forEach(x => r.appendChild(x)); return r; };
  const btn = (text, cls, fn, disabled) => { const b = el('button', 'btn ' + (cls || ''), text); b.onclick = fn; if (disabled) b.disabled = true; return b; };
  function endTurn() { const st = S.game; const unused = st.orders; const go = () => { S.sel = null; commit(S.viewer, { t: 'end' }); }; if (unused > 0 && !S.warned) { S.warned = true; confirmSheet('End your turn?', `You still have ${unused} order${unused > 1 ? 's' : ''}.`, 'End turn', go); } else go(); }
  function turnBanner(e) { const st = S.game; if (!st || st.phase !== 'play') return; if (mine(e.side) && (S.mode === 'online' || humans(st).length === 1)) { banner(`Round ${e.round}: your orders`, `${st.orders} orders`); Snd.drum(); } else if (!st.players[e.side].bot) banner(`${st.players[e.side].name}'s turn`, SIDE[e.side]); }

  // ---------- taps ----------
  function onTap(c, sx, sy) {
    Snd.unlock(); const st = S.game; if (!st) return;
    hideCard();
    if (!canAct()) return describe(c, sx, sy);
    const sel = S.sel != null ? st.units[S.sel] : null;
    if (sel && sel.alive && c >= 0) {
      const ui = uiFor(st);
      if ((ui.moves || []).includes(c)) return commit(S.viewer, { t: 'move', u: sel.id, to: c });
      if ((ui.fire || []).some(f => f.at === c)) return commit(S.viewer, { t: 'fire', u: sel.id, at: c });
      if ((ui.charge || []).some(f => f.at === c)) return commit(S.viewer, { t: 'charge', u: sel.id, at: c });
    }
    const u = c >= 0 ? SV.unitAt(st, c) : null;
    if (u && u.side === S.viewer) { S.sel = S.sel === u.id ? null : u.id; Snd.pick(); return refresh(); }
    S.sel = null; refresh(); describe(c, sx, sy);
  }
  let dragging = null;
  function dragStart(c) { const st = S.game; if (!canAct()) return false; const u = SV.unitAt(st, c); if (!u || u.side !== S.viewer) return false; S.sel = u.id; dragging = u.id; refresh(); return true; }
  function dragOver(c) { onHover(c); }
  function drop(c) { S.hover = -1; if (dragging == null) return; dragging = null; if (c >= 0) onTap(c); else refresh(); }
  function onHover(c, sx, sy) {
    S.hover = c; if (R && S.game) R.setState(S.game, S.viewer, uiFor(S.game));
    if (sx != null && c >= 0) showCard(c, sx, sy); else hideCard();
  }
  function cardHTML(c) {
    const st = S.game, t = SV.ter(st, c), u = SV.unitAt(st, c), sc = SCN[st.bi];
    const fx = [t.cover && `cover: shots at it roll ${t.cover} fewer ${t.cover > 1 ? 'dice' : 'die'}`, t.hold && 'troops here shrug off one fall-back', t.stop && 'moving in ends the move', t.block && 'blocks line of sight', t.high && 'high ground', t.exposed && 'troops here are exposed (+1 die against them)', t.no && 'impassable'].filter(Boolean);
    let h = `<h4>${t.name}</h4>${fx.length ? `<div class="mut">${fx.join('; ')}.</div>` : ''}`;
    sc.obj.forEach((o, k) => { if (o.hex && SV.idx(o.hex[0], o.hex[1]) === c) h += `<div>★ <b>${esc(o.label)}</b>: worth ${o.vp} to ${o.side === 'any' ? 'whoever holds it' : 'the ' + SIDE[o.side]}${st.ctrl[k] >= 0 ? `, held by the ${SIDE[st.ctrl[k]]}` : ''}.</div>`; });
    if (u) { const T = SV.TYPES[u.type]; h += `<div style="margin-top:6px;border-left:4px solid ${SIDE_COL[u.side]};padding-left:6px"><b>${esc(SV.unitName(u))}</b>${u.o ? ' · officer' : ''}<br>Strength ${u.str}/${u.max} · moves ${T.move}${T.range ? ` · range ${T.range}` : ''}${u.side === S.viewer && st.turn === u.side && u.ordered ? ' · ordered' : ''}</div>`; }
    return h;
  }
  function showCard(c, sx, sy) { const card = $('#card'); card.innerHTML = cardHTML(c); card.classList.remove('hidden'); const st = $('#stage').getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight; let x = sx + 16, y = sy + 12; if (x + w > st.width - 8) x = sx - w - 16; if (y + h > st.height - 8) y = st.height - h - 8; card.style.left = Math.max(8, x) + 'px'; card.style.top = Math.max(8, y) + 'px'; }
  function hideCard() { $('#card').classList.add('hidden'); }
  function describe(c, sx, sy) { if (c < 0 || sx == null) return; showCard(c, sx, sy); clearTimeout(describe.t); describe.t = setTimeout(hideCard, 3500); }

  // ---------- sheets ----------
  function briefing() {
    const st = S.game, sc = SCN[st.bi], me = S.viewer;
    const bonus = [0, 1].map(s => (st.bonus[s] || []).map(b => b === 'resolve' ? 'Reinforcements (an extra unit of light troops, +1 order)' : SV.REWARDS[b] ? SV.REWARDS[b].name + ' (' + SV.REWARDS[b].text.replace(/\.$/, '') + ')' : b));
    const o = overlay(`<div class="sheet"><div class="date">${S.camp ? `Battle ${st.bi + 1} of 10 · ` : ''}${esc(sc.date)}</div><h2>${esc(sc.name)}</h2>${S.camp ? trackHTML(S.camp) : ''}<p>${esc(sc.brief)}</p>
      <h3>Orders of the day</h3><ul>${sc.goals.map(g => `<li>${esc(g)}</li>`).join('')}<li>${sc.time === 'vp' ? 'When night falls, the side with more points wins.' : `If neither side reaches its goal in ${sc.rounds} rounds, the ${SIDE[sc.time]} win.`}</li></ul>
      <p style="margin-top:8px"><b>${SIDE[me]}:</b> you command the ${me === 0 ? 'blue' : 'red'} side, ${sc.orders[me] + ((st.bonus[me] || []).some(b => b === 'orders' || b === 'resolve') ? 1 : 0)} orders a turn. You need <b>${sc.win[me]}</b> points. ${SIDE[st.first]} move first.</p>
      ${bonus[0].length || bonus[1].length ? `<h3>Carried from the last battle</h3><ul>${[0, 1].map(s => bonus[s].map(b => `<li><b>${SIDE[s]}:</b> ${esc(b)}</li>`).join('')).join('')}</ul>` : ''}
      <div class="ends"><button class="btn go" data-close>To arms!</button></div></div>`);
    o.classList.add('brief');
    o.addEventListener('click', () => setTimeout(() => { if (!document.querySelector('.overlay.brief')) { Snd.drum(); maybeCurtain(); scheduleBot(); } }, 0));
  }
  function gameOver() {
    const st = S.game; if (!st) return; report(st);
    closeOverlay();
    const sc = SCN[st.bi], w = st.winner, iWon = w != null && mine(w), anyMine = st.players.some(p => mine(p.id));
    const title = w == null ? 'A draw' : anyMine && (S.mode === 'online' || humans(st).length === 1) ? (iWon ? 'Victory!' : 'Defeat') : `The ${SIDE[w]} win`;
    if (iWon) Snd.win();
    const reveal = st.players.some(p => p.bot && SV.PERSONAS[p.persona]) ? `<h3>Who you fought</h3><ul>${st.players.filter(p => p.bot).map(p => `<li><b>${esc(p.name)}</b> was <b>${SV.PERSONAS[p.persona].name}</b>: ${esc(SV.PERSONAS[p.persona].blurb)}</li>`).join('')}</ul>` : '';
    const o = overlay(`<div class="sheet"><div class="date">${esc(sc.name)}, ${esc(sc.date)}</div><h2>${esc(title)}</h2><p>${esc(st.reason)}</p><p>Patriots ${st.score[0]} points, British ${st.score[1]}.</p>${reveal}<div id="campPart"></div><div class="ends" id="goEnds"></div></div>`, true);
    const ends = o.querySelector('#goEnds'), add = (t, fn, cls) => ends.appendChild(btn(t, cls || 'ghost', fn));
    add('Look at the field', () => closeOverlay(o));
    if (!S.camp) {
      if (S.mode === 'local') { add('Back to the start', () => { closeOverlay(); S.game = null; showTitle(); }); add('Fight it again', () => { closeOverlay(); startLocal(st.bi, S.players, null); }, 'go'); }
      else { if (isHost()) add('Back to the lobby', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; }); }, 'go'); add('Leave room', leaveOnline); }
      return;
    }
    // the campaign: the winner picks a reward, then the next battle
    const part = o.querySelector('#campPart');
    const camp = S.mode === 'online' ? S.doc.campaign : S.camp;
    const decided = camp.history.length > st.bi;
    if (!decided) {
      const pickerHere = w != null && mine(w), botWins = w != null && st.players[w].bot && isHost();
      if (w == null || botWins) { const pick = SV.REWARD_KEYS[Math.floor(Math.random() * SV.REWARD_KEYS.length)]; return settle(st, pick); }
      if (pickerHere) {
        part.innerHTML = `<h3>Choose your reward for the next battle</h3><div class="wide">${SV.REWARD_KEYS.map(k => `<button data-k="${k}">${SV.REWARDS[k].name}<small>${SV.REWARDS[k].text}</small></button>`).join('')}</div><p class="note">The ${SIDE[1 - w]} get reinforcements (an extra light unit and +1 order).</p>`;
        part.querySelectorAll('[data-k]').forEach(b => b.onclick = () => settle(st, b.dataset.k));
      } else part.innerHTML = `<p>Waiting for the ${SIDE[w]} to choose a reward…</p>`;
    } else {
      const c = camp;
      part.innerHTML = `<h3>The campaign</h3>${trackHTML(c)}<p>Patriots <b>${c.points[0]}</b>, British <b>${c.points[1]}</b>${c.over ? '' : `. Next: battle ${c.i + 1}, ${esc(SCN[c.i].name)}`}.</p>`;
      if (c.over) {
        const cw = SV.campaignWinner(c);
        part.innerHTML += `<h2 style="margin-top:8px">${cw == null ? 'The war ends in a draw' : `The ${SIDE[cw]} win the war!`}</h2><p>${cw === 0 ? 'The colonies are free and independent states.' : cw === 1 ? 'The rebellion is crushed and the colonies remain under the Crown.' : 'An uneasy peace: neither side could win outright.'}</p>`;
        if (S.mode === 'local') { store.set(S.campKey, null); Saves.clearLocal(); add('Back to the start', () => { closeOverlay(); S.game = null; showTitle(); }, 'go'); }
        else { if (isHost()) add('New campaign', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.campaign = SV.newCampaign(); }); }, 'go'); add('Leave room', leaveOnline); }
      } else if (S.mode === 'local') { add('Save and quit', () => { closeOverlay(); S.game = null; showTitle(); }); add('Next battle', () => { closeOverlay(); startLocal(c.i, S.players, c); }, 'go'); }
      else { if (isHost()) add('Next battle', () => { closeOverlay(); S.room.edit(d => { if (d.status !== 'between') return false; d.status = 'play'; d.game = SV.newGame({ battle: d.campaign.i, players: d.game.players.map(p => ({ name: p.name, bot: p.bot, cid: p.cid })), campaign: d.campaign }); }); }, 'go'); else add('Waiting for the host', () => { }); add('Leave room', leaveOnline); }
    }
  }
  function settle(st, pick) {
    if (S.mode === 'local') { S.camp = SV.afterBattle(S.camp, st, pick); const saved = store.get(S.campKey, {}) || {}; saved.camp = S.camp; saved.players = S.players; store.set(S.campKey, saved); saveLocal(); gameOver(); }
    else S.room.edit(d => { if (!d.campaign || d.campaign.history.length > d.game.bi) return false; d.campaign = SV.afterBattle(d.campaign, d.game, pick); d.status = 'between'; });
  }
  function leaveOnline() { closeOverlay(); if (S.room) S.room.stop(); S.room = null; S.game = null; store.set('sv:lastRoom', null); showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); }
  function report(st) {
    if (S.reported) return; S.reported = true;
    const first = st.players.find(q => !q.bot);
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : humans(st).length > 1 ? 'pass' : 'bots', rounds: st.round,
      players: st.players.slice().sort((a, b) => (b.id === st.winner) - (a.id === st.winner)).map((p, i) => ({ name: p.name, cid: S.mode === 'online' ? (p.bot ? null : p.cid) : (p.bot ? null : (first && p.id === first.id ? ME : null)), bot: p.bot, local: mine(p.id), place: st.winner == null ? 1 : i + 1, won: st.winner === p.id, score: st.score[p.id] })) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }
  function banner(text, sub) { const b = $('#banner'); b.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : ''); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  function overlay(html, required) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!required && e.target === o)) closeOverlay(o); }); $('#overlayRoot').appendChild(o); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function confirmSheet(title, text, yes, fn) { const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn ghost" data-close>Not now</button><button class="btn red" id="yes">${esc(yes)}</button></div></div>`); o.querySelector('#yes').onclick = () => { closeOverlay(o); fn(); }; }
  function toast(t) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast', esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 3400); }
  function menu() {
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide"><button id="mBrief">Briefing</button><button id="mKey">Unit key</button><button id="mRules">How to play</button><button id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button><button id="mFast" aria-pressed="${fastBots()}">Fast bots: ${fastBots() ? 'on' : 'off'}<small>${fastBots() ? 'bots move without the step-by-step beats' : 'see what each bot picks, then where it goes'}</small></button><button id="mPause">Pause</button><button id="mResign">Retreat from this battle</button><button id="mLeave">${S.mode === 'online' ? 'Leave for now' : 'Save and quit'}</button><button id="mEnd">${S.mode === 'online' ? 'Leave for good' : S.camp ? 'End this campaign' : 'End this battle'}</button></div><div class="ends"><button class="btn ghost" data-close>Back</button></div></div>`);
    o.querySelector('#mBrief').onclick = () => { closeOverlay(o); briefing(); };
    o.querySelector('#mKey').onclick = () => { closeOverlay(o); unitKey(); };
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mFast').onclick = () => { store.set('sv:fastBots', !fastBots()); closeOverlay(o); toast(fastBots() ? 'Fast bots on: bots move without the step-by-step beats.' : 'Fast bots off: you\'ll see what each bot picks, then where it goes.'); };
    o.querySelector('#mResign').onclick = () => { closeOverlay(o); const s = S.viewer; if (!mine(s)) return; confirmSheet('Retreat from the battle?', 'The enemy wins this battle.', 'Retreat', () => commit(s, { t: 'resign' })); };
    o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); };
    o.querySelector('#mLeave').onclick = () => { closeOverlay(o); clearTimeout(S.botT); if (S.mode === 'online') { toast('Rejoin from Continue on the start screen.'); return leaveOnline(); } saveLocal(); Saves.flush(); toast('Saved. Pick it up from Continue.'); S.game = null; showTitle(); };
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); const on = S.mode === 'online';
      confirmSheet(on ? 'Leave this game for good?' : S.camp ? 'End this campaign?' : 'End this battle?', on ? 'It comes off your Continue list. You can still rejoin with the room code.' : S.camp ? 'Your saved campaign and this battle are thrown away.' : 'Your saved battle is thrown away.', on ? 'Leave' : 'End it',
        () => { if (on) { if (S.room) Saves.forgetRoom(S.room.code); return leaveOnline(); } Saves.clearLocal(); if (S.campKey) store.set(S.campKey, null); S.game = null; showTitle(); }); };
  }
  function unitKey() {
    const rows = [['line', 'cont', 'Line infantry', 'Strength 4. Moves 1 and can still fire. Volleys: 3 dice close, 2 at range 2, 1 at range 3. Strong in a charge (3 dice).'],
      ['light', 'mil', 'Light infantry and militia', 'Strength 3. Moves 2 and can still fire (2 dice to range 2). Weak in a charge. Militia run: every fall-back counts twice. Riflemen add a die at range 2 and 3.'],
      ['dragoon', 'cont', 'Dragoons', 'Strength 3. Moves 3, never fires. Charges with 4 dice; if the enemy breaks or falls back, they ride in and may charge again.'],
      ['cannon', 'brit', 'Cannon', 'Strength 2. Moves 1 but can\'t fire after moving. Fires 3 dice close, out to range 5; +1 die of grapeshot on troops in the open. Can\'t charge.']];
    overlay(`<div class="sheet"><h2>Unit key</h2><div class="keyGrid">${rows.map(([t, n, name, txt]) => `<div class="keyRow"><img alt="" src="${icon(n, t, 88)}"><div><b>${name}</b><span>${txt}</span></div></div>`).join('')}
      <div class="keyRow"><img alt="" src="${RND.flag(0)}" style="width:30px"><div><b>Officers (flag)</b><span>Ordering a unit with an officer also orders every friendly unit next to it. +1 die in a charge, and ignores one fall-back. If its unit breaks, the officer escapes next door or is captured (+1 to the enemy).</span></div></div></div>
      <h3>Dice</h3><ul><li><b>✸ 5–6: a hit</b>, one less strength.</li><li><b>⚑ 1: fall back</b> one hex (cover and officers ignore one each). A unit that can't fall back loses a strength instead.</li><li>Cover (woods, towns, hills, walls, redoubts) takes dice away from shots. Charging uphill or into walls and redoubts rolls fewer dice.</li></ul>
      <h3>On the field</h3><ul><li>The number on the blue or red disc is a unit's strength; the dots under it show what's left of the full strength. Each regiment stands on a base edged in its side's colour. A gold ring round the base and ✦ mean it's been ordered this turn and can still act; a greyed-out unit has finished.</li><li>Gold dots: where the selected unit can move. Red rings: who it can shoot (with how many dice). ⚔: who it can charge.</li><li>Flags with ★ mark objectives and their points, in the colours of whoever holds them.</li></ul>
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
  }
  function rules() {
    overlay(`<div class="sheet"><h2>How to play</h2>
      <p>Two armies fight one battle of the American Revolution. Each battle has its own goals. Reach your victory points first, or hold out until night if the time is on your side.</p>
      <h3>Your turn</h3><ul><li>You get a few <b>orders</b>. Tap a unit and act with it: that uses an order. An officer's order also commands every friendly unit next to him, so keep your lines together.</li><li>An ordered unit may <b>move</b>, then <b>fire</b> or <b>charge</b> (cannon can't fire after moving). Woods, towns, fords and marsh end a move, and so does stepping next to the enemy.</li><li>Tap <b>End turn</b> when you're done.</li></ul>
      <h3>Watching the other side</h3><ul><li>Each enemy order plays out step by step: first the unit it picked is ringed, then its path or target is marked, then it marches, fires or charges and the dice roll. Tap the field to skip a step, or <b>Skip</b> for the rest of that turn.</li><li>Passing one device around, the next commander sees the other side's turn played again after tapping Ready.</li><li>Want it quicker? Turn on <b>Fast bots</b> in the menu.</li></ul>
      <h3>Fighting</h3><ul><li>Fire needs a clear line: woods, towns, hills and other units block it. Charges hit units next to you, and the defender strikes back if it stands.</li><li>Dice: 5–6 hit, 1 forces a fall-back. Break a unit (or capture its officer) for a point.</li></ul>
      <h3>The campaign</h3><ul><li>Ten battles from Lexington to Yorktown, in order. Each win is a campaign point (Yorktown is worth 2).</li><li>The winner picks a reward for the next battle: veterans, an extra order, more guns, horse, a bold officer, or the initiative. The loser gets reinforcements, so nobody is out of it.</li><li>Bots have a secret personality, revealed when the battle ends.</li></ul>
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
  }
  window.__sv = { S, SV, commit, refresh, onTap, get R() { return R; } };
})();
