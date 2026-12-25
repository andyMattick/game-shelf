/* Last Stand: the screens. Title and setup, the online lobby (net.js, lobby.js, unchanged), the city maps in 2D (SVG)
 * and 3D (render3d.js), the overview of the three cities, the dock for every step (cards, place, plan), the reveal
 * played back beat by beat (moves, battles, the city changing, the fog lifting), the Field Guide, the pass-the-device
 * curtain, bots, saves and the end screen.
 *
 * Secrets on this device: each alien seat this device plays (a person here, or a bot this device runs) keeps its vault
 * in S.vaults. The vaults never go into the game state or the room. A one-device save keeps them scrambled next to the
 * game (this device runs those seats anyway); online, a remote alien player's vault reaches only them, sealed with a key
 * only their device can open (ECDH + AES-GCM, WebCrypto). */
(function () {
  'use strict';
  const E = window.LS, B = window.LSBots, H = window.LSHelp, A = window.LSArt, R = E.R(), Snd = window.LSSound, Net = window.GameNet, Saves = window.GameSave;
  const W = window.LSWords, ADV = window.LSAdvisors, MA = window.LSMapArt;
  const GAME_ID = 'last-stand', HUMAN = 0;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = {
    mode: null, game: null, vaults: {}, drafts: {}, setup: null, room: null, doc: null, viewer: 0, city: 0, view: '2d', overview: false,
    sel: null, selIds: null, placeK: null, placePool: null, aMode: null, acting: false, botT: null, paused: false, fast: store.get('ls:fast', false),
    fxSeen: 0, fxq: [], playing: false, skip: false, beat: null, arrows: null, overShown: false, reported: false, curtainFor: null, curtainOK: null,
    picks: {}, guideCity: null, tour: null, hover: -1, lastRender: 0, R3: null, fogLift: {}, flash: {},
    advI: 0, advKey: '', advDone: new Set(), advSkip: new Set(), cardsSeen: {}, sumFx: [], sumShown: 0, simple: store.get('ls:simpleMap', false), tipsSeen: store.get('ls:tips', {}), tipQ: []
  };
  window.__ls = { S, E, B, R, H, W, ADV, get zoom() { return Z; }, get advise() { return advisorList; }, get doIt() { return doAdvice; }, get summary() { return showSummary; }, get easyMerge() { return easyMerge; }, get commit() { return commit; }, get cardReader() { return cardReader; }, get act() { return actFor; }, get refresh() { return refresh; }, get auto() { return autoDraft; }, get seal() { return sealDraft; }, get guide() { return fieldGuide; }, get overview() { return overview; }, get play() { return play; }, load: loadWar };
  // tests and screenshots: open a given war (its state and the vaults this device would hold) as a one-device game
  function loadWar(st, vaults, viewer, setupX) { Snd.unlock(); S.paused = false; S.mode = 'bots'; S.setup = setupX || { easy: null }; S.game = E.migrate(st); S.vaults = vaults || {}; S.drafts = {}; S.room = null; S.doc = null; S.viewer = viewer || 0; S.game.seats.forEach((p, i) => { p.bot = i !== S.viewer; }); for (const k in S.vaults) S.vaults[k] = E.vaultSync(S.game, S.vaults[k]); S.city = S.viewer ? S.game.seats[S.viewer].c : 0; newGameReset(); showGame(); saveLocal(); pump(); }
  const prof = Object.assign({ name: '' }, store.get('arcade:profile', {}));
  const myName = () => (prof.name || 'Leader').slice(0, 14);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');

  // ================= TITLE =================
  $('#myName').value = prof.name || '';
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name })); });
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); ['bots', 'pass', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== b.dataset.mode)); });
  const setup = Object.assign({ side: 0, mode: 'hold', diff: 'medium', tight: 1 }, store.get('ls:setup', {}));   // Tighter movement: on by default (Andy, Dec 12, 2026)
  const saveSetup = () => store.set('ls:setup', setup);
  function picks(box, items, cur, on) {
    box.innerHTML = '';
    for (const [k, name, sub] of items) { const b = el('button', 'pick', `<b>${esc(name)}</b><small>${esc(sub)}</small>`); b.setAttribute('aria-pressed', k === cur); b.onclick = () => on(k); box.appendChild(b); }
  }
  function renderTitle() {
    picks($('#sidePick'), [[0, 'The resistance', 'Hold three cities against three unknown alien races.'], [1, 'An alien race', 'Take one city for your race. You learn which race when the war starts.']], setup.side ? 1 : 0, k => { setup.side = k; saveSetup(); renderTitle(); });
    picks($('#modePick'), Object.keys(R.MODES).map(k => [k, R.MODES[k].name, R.MODES[k].line]), setup.mode, k => { setup.mode = k; saveSetup(); renderTitle(); });
    picks($('#diffPick'), [['easy', 'Easy', 'Fewer landings; a longer clock to hold.'], ['medium', 'Medium', 'The war as designed.'], ['hard', 'Hard', 'More landings each round.']], setup.diff, k => { setup.diff = k; saveSetup(); renderTitle(); });
    picks($('#movePick'), [[1, 'Tighter movement', 'The default. ' + H.TIGHT_LINE], [0, 'Open movement', 'The old way: every road, tunnel and bridge costs 1 move, and nothing stops your troops early. Pick this to turn Tighter movement off.']], setup.tight ? 1 : 0, k => { setup.tight = k; saveSetup(); renderTitle(); });
  }
  renderTitle();
  // one device: four seats, each a person or a bot
  let passSeats = store.get('ls:pass', null) || [{ name: myName(), bot: false }, { name: 'Alien 1', bot: true }, { name: 'Alien 2', bot: true }, { name: 'Alien 3', bot: true }];
  function renderPass() {
    const box = $('#passSeats'); box.innerHTML = '';
    passSeats.forEach((s, i) => {
      const r = el('div', 'seat', `<div class="nm"><input value="${esc(s.name)}" maxlength="14" aria-label="Player name"><small>${i === 0 ? 'The resistance (all three cities)' : `Alien city ${i} (race dealt in secret)`}</small></div><button class="btn small" data-t>${s.bot ? 'Bot' : 'Person'}</button>`);
      r.style.setProperty('--c', i === 0 ? A.HUM : R.MARKS.sig[i].col);
      r.querySelector('input').oninput = e => { s.name = e.target.value; store.set('ls:pass', passSeats); };
      r.querySelector('[data-t]').onclick = () => { s.bot = !s.bot; store.set('ls:pass', passSeats); renderPass(); };
      box.appendChild(r);
    });
  }
  renderPass();
  const BOTN = ['Bot (patient)', 'Bot (hungry)', 'Bot (cold)'];
  // Easy start: one city of attention on easy (a bot partner runs the other two), a gentle set of races, the advisors and
  // Learn as you go on
  const EASY_RACES = ['takers', 'swarm', 'grapes'];
  $('#startEasy').onclick = () => { const seats = [0, 1, 2, 3].map(i => i === 0 ? { name: myName(), bot: false } : { name: 'Alien bot ' + i, bot: true }); maybeNew(() => startLocal('bots', seats, { easy: true })); };
  $('#startBots').onclick = () => { const seats = [0, 1, 2, 3].map(i => i === (setup.side ? 1 : 0) ? { name: myName(), bot: false } : { name: i === 0 ? 'Resistance bot' : 'Alien bot ' + i, bot: true }); maybeNew(() => startLocal('bots', seats)); };
  $('#startPass').onclick = () => { if (passSeats.every(s => s.bot)) return toast('At least one seat needs to be a person.'); maybeNew(() => startLocal('pass', passSeats.map((s, i) => ({ name: (s.name || '').trim() || (i ? 'Alien ' + i : 'Resistance'), bot: s.bot })))); };
  function maybeNew(go) { if (Saves.loadLocal()) return confirmSheet('Start a new war?', 'You have a saved war on this device. A new one replaces it.', 'Start new', go); go(); }
  $('#netLabel').innerHTML = adapter.petWorld ? 'Playing inside <b>Pet World</b>.' : adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, rooms only work between tabs in this browser.' : '';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  $('#rulesBtn').onclick = () => rules();
  $('#achBtn').onclick = () => achievements();

  // the title backdrop: a city skyline at night under three strange lights
  (function titleArt() {
    const cv = $('#titleCanvas'), g = cv.getContext && cv.getContext('2d'); if (!g) return;
    let t0 = performance.now();
    const blds = Array.from({ length: 60 }, (_, i) => ({ x: i / 60, w: 0.012 + ((i * 37) % 11) / 600, h: 0.08 + ((i * 53) % 17) / 90 }));
    function fr(now) {
      if ($('#title').classList.contains('hidden')) return requestAnimationFrame(fr);
      const W = cv.width = innerWidth, Hh = cv.height = innerHeight, t = (now - t0) / 1000;
      const sky = g.createLinearGradient(0, 0, 0, Hh); sky.addColorStop(0, '#05070d'); sky.addColorStop(1, '#151b28'); g.fillStyle = sky; g.fillRect(0, 0, W, Hh);
      [['#e0913a', 0.22], ['#d9473b', 0.5], ['#8a6cff', 0.78]].forEach(([c, x], i) => { const y = Hh * (0.18 + 0.03 * Math.sin(t * 0.5 + i)), r = Math.min(W, Hh) * 0.035; const gr = g.createRadialGradient(W * x, y, 0, W * x, y, r * 5); gr.addColorStop(0, c); gr.addColorStop(1, 'transparent'); g.globalAlpha = 0.35; g.fillStyle = gr; g.fillRect(W * x - r * 5, y - r * 5, r * 10, r * 10); g.globalAlpha = 1; g.fillStyle = c; g.beginPath(); g.ellipse(W * x, y, r, r * 0.35, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = c; g.globalAlpha = 0.12 + 0.08 * Math.sin(t * 2 + i); g.beginPath(); g.moveTo(W * x - r * 0.8, y); g.lineTo(W * x - r * 3, Hh); g.lineTo(W * x + r * 3, Hh); g.lineTo(W * x + r * 0.8, y); g.fill(); g.globalAlpha = 1; });
      g.fillStyle = '#090c14'; for (const b of blds) g.fillRect(b.x * W, Hh * (1 - b.h), b.w * W, b.h * Hh);
      g.fillStyle = 'rgba(255,210,122,.5)'; for (const b of blds) for (let k = 0; k < 4; k++) if ((b.x * 997 + k * 13 + Math.floor(t / 3)) % 7 < 1.2) g.fillRect(b.x * W + 2 + k * 3, Hh * (1 - b.h) + 6 + k * 9, 2, 3);
      requestAnimationFrame(fr);
    }
    requestAnimationFrame(fr);
  })();

  // ================= starting, saving, coming back =================
  const randKey = () => { try { return Array.from(crypto.getRandomValues(new Uint32Array(4))).map(x => x.toString(36)).join(''); } catch (e) { return Math.random().toString(36).slice(2) + Date.now().toString(36); } };
  function startLocal(mode, seats, extra) {
    Snd.unlock();
    const seed = (crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.floor(Math.random() * 4e9)) | 0;
    const easy = !!(extra && extra.easy), wm = easy ? 'hold' : setup.mode, wd = easy ? 'easy' : setup.diff;
    const tight = !!setup.tight;   // Tighter movement: on by default; Open movement turns it off (Easy start keeps your choice)
    const w = E.newWar(Object.assign({ seed, seats, mode: wm, diff: wd, dealKey: randKey() }, easy ? { races: EASY_RACES } : {}, tight ? { tight: true } : {}));
    store.set('ls:games', (store.get('ls:games', 0) || 0) + 1);
    S.mode = mode; S.game = w.st; S.vaults = w.vaults; S.drafts = {}; S.setup = { seats, mode: wm, diff: wd, tight, easy: easy ? { focus: 0 } : null }; S.room = null; S.doc = null;
    S.viewer = seats.findIndex(s => !s.bot); if (S.viewer < 0) S.viewer = 0;
    S.city = S.viewer ? w.st.seats[S.viewer].c : 0;
    newGameReset();
    showGame(); saveLocal(); pump();
  }
  function newGameReset() { const cd = document.querySelector("#card"); if (cd) cd.classList.add("hidden"); S.advDone = new Set(); S.advSkip = new Set(); S.advI = 0; S.cardsSeen = {}; S.sumFx = []; S.sumShown = S.game.round; S.tipQ = []; hideTip(); S.hover = -1; S.wallFrom = null; S.flashE = {}; S.fxSeen = S.game.fxn || 0; S.fxq = []; S.playing = false; S.overShown = false; S.reported = false; S.sel = null; S.selIds = null; S.placeK = null; S.aMode = null; S.picks = store.get('ls:picks:' + S.game.gid, {}); S.cardLog = store.get('ls:cards:' + S.game.gid, []); S.battles = []; S.newClues = {}; S.coach = null; S.curtainOK = null; S.fogLift = {}; S.arrows = null; }
  // scrambled (not encrypted): a one-device save holds the bots' secrets because this device runs those bots
  const scr = (txt, key) => { let o = ''; for (let i = 0; i < txt.length; i++) o += String.fromCharCode(txt.charCodeAt(i) ^ key.charCodeAt(i % key.length)); return o; };
  const seal = (obj, key) => btoa(unescape(encodeURIComponent(scr(JSON.stringify(obj), 'ls~' + key))));
  const unseal = (txt, key) => JSON.parse(scr(decodeURIComponent(escape(atob(txt))), 'ls~' + key));
  function saveLocal() {
    if (!S.game || S.mode === 'online') return;
    if (S.game.phase === 'over') { Saves.clearLocal(); return; }
    const st = S.game, me = st.seats[S.viewer];
    Saves.saveLocal({ v: R.CONTENT_VERSION, game: st, box: seal({ vaults: S.vaults, drafts: S.drafts }, st.gid), mode: S.mode, setup: S.setup, viewer: S.viewer, picks: S.picks }, { label: 'Last Stand', detail: `Round ${st.round} · ${me ? (me.side === 'human' ? 'resistance' : 'alien') : ''} · ${R.MODES[st.opts.mode].name}` });
  }
  function resumeLocal(p) {
    // saves of the old Last Stand (1999) can't carry over: say so, and start fresh
    if (!p || !p.game || !p.game.cities || p.game.game !== 'last-stand' || !p.box || (p.game.v || 0) < (R.MIN_LOAD || R.CONTENT_VERSION)) {
      Saves.clearLocal();
      return sheet(`<h2>A new war</h2><p>Your saved game is from the old version of Last Stand, which has been rebuilt from the ground up. It can't be carried over, so it has been put away.</p><p>Start a new war from the menu: three cities, three unknown alien races.</p><div class="ends"><button class="btn go" data-close>OK</button></div>`);
    }
    try {
      const box = unseal(p.box, p.game.gid);
      S.mode = p.mode || 'bots'; S.game = E.migrate(p.game); S.vaults = box.vaults || {}; S.drafts = box.drafts || {}; S.setup = p.setup; S.viewer = p.viewer || 0; S.room = null; S.doc = null;
      for (const s in S.vaults) S.vaults[s] = E.vaultSync(S.game, S.vaults[s]);
      S.city = S.viewer ? S.game.seats[S.viewer].c : 0;
      newGameReset(); if (p.picks) { S.picks = p.picks; savePicks(); } showGame(); pump();
    } catch (e) { Saves.clearLocal(); sheet(`<h2>Couldn't load that war</h2><p>The saved war couldn't be read, so it has been put away. Start a new one.</p><div class="ends"><button class="btn go" data-close>OK</button></div>`); }
  }
  // "your turn" alerts: the people a room waits on
  Saves.whoMoves = d => { const st = d && d.game; if (!st || st.phase !== 'play' || !st.wait) return []; const w = st.wait; if (w.kind !== 'place' && w.kind !== 'plan') return []; return w.who.filter(s => w.seal[s] == null).map(s => (d.seats || []).find(q => q.seat === s && !q.bot)).filter(Boolean).map(q => q.cid); };
  const cont = Saves.mountContinue(document.querySelector('#title .panel'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.tabs [data-mode=online]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);

  // ================= ONLINE =================
  // keys for sealed boxes: an ECDH key pair kept on this device; the public half goes into the lobby seat
  async function myKeys() {
    let k = store.get('ls:ecdh', null);
    if (!k) { const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']); k = { pub: await crypto.subtle.exportKey('jwk', kp.publicKey), priv: await crypto.subtle.exportKey('jwk', kp.privateKey) }; store.set('ls:ecdh', k); }
    return k;
  }
  async function boxKey(privJwk, pubJwk) { const priv = await crypto.subtle.importKey('jwk', privJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']); const pub = await crypto.subtle.importKey('jwk', pubJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, []); return crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function sealBox(obj, theirPub) { const k = await myKeys(), key = await boxKey(k.priv, theirPub), iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))); return { iv: b64(iv), ct: b64(ct), from: k.pub }; }
  async function openBox(box) { const k = await myKeys(), key = await boxKey(k.priv, box.from); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct)); return JSON.parse(new TextDecoder().decode(pt)); }
  const cryptoOk = () => !!(window.crypto && crypto.subtle);
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { document.querySelector('.tabs [data-mode=online]').click(); $('#joinCode').value = qs.toUpperCase(); }
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    const pk = cryptoOk() ? (await myKeys()).pub : null;
    for (let i = 0; i < 5; i++) {
      const code = Net.newCode(), room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, cv: R.CONTENT_VERSION, opts: Object.assign({ mode: setup.mode, diff: setup.diff }, setup.tight ? { tight: 1 } : {}), seats: [{ cid: ME, name: myName(), bot: false, seat: 0, pk }] }); });
      if (ok) return enterRoom(room);
      room.stop();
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
    if (doc.status === 'play') { if ((doc.seats || []).some(s => s.cid === ME)) return enterRoom(room); room.stop(); return toast('That war has already begun. Press Watch to see it.'); }
    const pk = cryptoOk() ? (await myKeys()).pub : null;
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby') return false; const free = [0, 1, 2, 3].find(i => !d.seats.some(q => q.seat === i)); if (free == null) return false; d.seats.push({ cid: ME, name: myName(), bot: false, seat: free, pk }); });
      if (!ok) { room.stop(); return toast('That room is full.'); }
    }
    enterRoom(room);
  }
  Watch.mount({ net: Net, adapter, me: ME, toast, name: myName, onDoc, enter: r => enterRoom(r), players: d => d.game && d.seats,
    again: () => { S.game = null; onDoc(S.room.doc); }, can: q => q.seat === 0, // the resistance's screen: the aliens' plans are locked to their own players
   
    mask: d => {  } }); // someone watching sees none of anybody's secrets
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; room.start(1000); onDoc(room.doc); }
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    if (S.doc && S.doc.status === 'lobby') await room.edit(d => { d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; } });
    room.stop(); S.room = null; S.doc = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#leaveRoom').onclick = leaveRoom;
  $('#copyLink').onclick = () => { const u = location.href.split('?')[0] + '?room=' + (S.room && S.room.code); try { navigator.clipboard.writeText(u); toast('Invite link copied.'); } catch (e) { toast(u); } };
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden');
    $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = ''; const host = doc.host === ME;
    for (let i = 0; i < 4; i++) {
      const s = doc.seats.find(q => q.seat === i);
      const r = el('div', 'seat', `<div class="nm">${s ? esc(s.name) + (s.cid === ME ? ' (you)' : '') : '<i>Open seat</i>'}<small>${i === 0 ? 'The resistance' : 'Alien city ' + i}${s && s.bot ? ' · bot' : ''}${s && s.cid === doc.host ? ' · host' : ''}</small></div>`);
      r.style.setProperty('--c', i === 0 ? A.HUM : R.MARKS.sig[i].col);
      const mine = s && s.cid === ME;
      if (!s) { const b = el('button', 'btn small', 'Sit here'); b.onclick = () => S.room.edit(d => { const me = d.seats.find(q => q.cid === ME); if (!me || d.seats.some(q => q.seat === i)) return false; me.seat = i; }); r.appendChild(b); if (host) { const bb = el('button', 'btn small', '+ Bot'); bb.onclick = () => S.room.edit(d => { if (d.seats.some(q => q.seat === i)) return false; d.seats.push({ cid: 'bot' + i + Math.random().toString(36).slice(2, 5), name: i ? 'Alien bot ' + i : 'Resistance bot', bot: true, seat: i }); }); r.appendChild(bb); } }
      else if (s.bot && host) { const x = el('button', 'btn small', '✕'); x.setAttribute('aria-label', 'Remove bot'); x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.seat !== i); }); r.appendChild(x); }
      box.appendChild(r);
    }
    $('#startOnline').classList.toggle('hidden', !host);
    const people = doc.seats.filter(s => !s.bot).length;
    $('#lobbyNote').textContent = (host ? (people < 2 ? 'Waiting for players. Empty seats become bots when you start.' : 'Ready. Empty seats become bots.') : 'Waiting for the host to start.') + (doc.opts && doc.opts.tight ? ' Tighter movement is on.' : '');
  }
  $('#startOnline').onclick = async () => {
    const doc = S.doc; if (!doc || doc.host !== ME) return;
    const remoteAliens = doc.seats.filter(s => !s.bot && s.cid !== ME && s.seat > 0);
    if (remoteAliens.length && !cryptoOk()) return toast('Online alien players need a secure connection (https).');
    if (remoteAliens.some(s => !s.pk)) return toast('A player\'s device can\'t keep secrets (no secure connection). Ask them to rejoin over https.');
    const seats = [0, 1, 2, 3].map(i => { const s = doc.seats.find(q => q.seat === i); return s ? { name: s.name, bot: !!s.bot } : { name: i ? 'Alien bot ' + i : 'Resistance bot', bot: true }; });
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] | 0;
    // (tests/online.js, on this machine only: it may ask for the races dealt, to check the Chorus's secrets online)
    const testDeal = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && Array.isArray(window.__lsTestDeal) ? { races: window.__lsTestDeal, fixedDeal: true } : {};
    const w = E.newWar(Object.assign({ seed, seats, mode: doc.opts.mode, diff: doc.opts.diff, dealKey: randKey() }, doc.opts.tight ? { tight: true } : {}, testDeal));
    // vaults: this device keeps its own alien seat's and the bots'; each remote alien player gets theirs sealed for them
    const keep = {}, boxes = {};
    for (let i = 1; i < 4; i++) { const s = doc.seats.find(q => q.seat === i); if (!s || s.bot || s.cid === ME) keep[i] = w.vaults[i]; else boxes[i] = await sealBox(w.vaults[i], s.pk); }
    store.set('ls:vault:' + w.st.gid + ':' + ME, seal(keep, w.st.gid));
    const ok = await S.room.edit(d => {
      if (d.status !== 'lobby') return false;
      for (let i = 0; i < 4; i++) if (!d.seats.some(q => q.seat === i)) d.seats.push({ cid: 'bot' + i + randKey().slice(0, 4), name: seats[i].name, bot: true, seat: i });
      d.status = 'play'; d.game = w.st; d.boxes = boxes; d.cv = R.CONTENT_VERSION; d.open = false;
    });
    if (!ok) toast('Could not start. Try again.');
  };
  async function loadVaults(doc) {
    const st = doc.game; let mine = {};
    try { const raw = store.get('ls:vault:' + st.gid + ':' + ME, null); if (raw) mine = unseal(raw, st.gid); } catch (e) { mine = {}; }
    const me = (doc.seats || []).find(s => s.cid === ME);
    if (me && me.seat > 0 && !mine[me.seat] && doc.boxes && doc.boxes[me.seat]) { try { mine[me.seat] = await openBox(doc.boxes[me.seat]); } catch (e) { toast('Could not open your sealed race. Rejoin from the device you joined with.'); } }
    for (const s in mine) mine[s] = E.vaultSync(st, mine[s]);
    S.vaults = mine; store.set('ls:vault:' + st.gid + ':' + ME, seal(mine, st.gid));
  }
  let vaultLoading = null;
  async function onDoc(doc) {
    doc = Watch.look(doc);
    if (!doc) return; const prev = S.doc; S.doc = doc;
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) showTitle(); renderLobby(doc); return; }
    if (doc.status !== 'play' || !doc.game) return;
    if (doc.game.v < R.CONTENT_VERSION) doc = Object.assign({}, doc, { game: E.migrate(doc.game) });   // a stage-1 room: carry on
    if ((doc.cv || 0) > R.CONTENT_VERSION) { toast('This room was made with a newer version of the game. Reload the page.'); return; }
    const fresh = !S.game || S.game.gid !== doc.game.gid;
    if (fresh) {
      if (vaultLoading) return; vaultLoading = loadVaults(doc); await vaultLoading; vaultLoading = null;
      const me = doc.seats.find(s => s.cid === ME); S.viewer = me ? me.seat : 0; S.game = doc.game; S.city = S.viewer ? S.game.seats[S.viewer].c : 0;
      newGameReset(); loadDrafts(); S.fxSeen = Math.max(0, (doc.game.fxn || 0) - 30); Saves.rememberRoom(doc.code, { label: 'Last Stand', detail: 'online' }); showGame();
    } else { S.game = doc.game; for (const s in S.vaults) S.vaults[s] = E.vaultSync(S.game, S.vaults[s]); store.set('ls:vault:' + S.game.gid + ':' + ME, seal(S.vaults, S.game.gid)); }
    if (doc.paused && !S.pauseShown) onlinePause(doc); else if (!doc.paused && S.pauseShown) { Saves.closePause(); S.pauseShown = false; }
    takeFx(); refresh(); pump();
  }
  // self-heal: if two writers ever left the room with a different document under the same revision (the "this browser
  // only" rooms can lose a write that way), take the room's copy so nobody waits forever on a seal that isn't there
  setInterval(async () => {
    if (S.mode !== 'online' || !S.room || !S.doc || S.doc.status !== 'play' || S.acting) return;
    let raw = null; try { raw = await adapter.get(((window.GAME_CONFIG && window.GAME_CONFIG.prefix) || 'sa') + '-room-' + S.room.code); } catch (e) { return; }
    if (raw && (raw.rev === S.doc.rev || adapter.kind === 'local') && raw.writer !== S.doc.writer && raw.game) onDoc(raw);   // (between tabs, the late write can also put the room back a revision or two)
  }, 3000);
  function onlinePause(doc) { S.pauseShown = true; Saves.pauseSheet({ title: 'Paused', text: `${esc((doc.seats.find(s => s.cid === doc.paused.by) || {}).name || 'Someone')} paused the war.`, resume: () => S.room.edit(d => { d.paused = null; }), quit: () => { showTitle(); }, quitLabel: 'To the title' }); }

  // ================= who controls what =================
  const seatIsBotHere = s => { const p = S.game.seats[s]; if (!p.bot) return false; if (S.mode !== 'online') return true; return S.doc && S.doc.host === ME; };
  const seatIsMine = s => { if (Watch.on) return false; const p = S.game.seats[s]; if (p.bot) return false; if (S.mode !== 'online') return true; const me = S.doc && S.doc.seats.find(q => q.cid === ME); return !!me && me.seat === s; };
  const vaultOf = s => S.vaults[s] || null;
  function commitHere(s, a, pend) {
    if (pend && S.vaults[s]) S.vaults[s] = Object.assign({}, S.vaults[s], { pend });
    if (S.mode === 'online') {
      return S.room.edit(d => { if (!d.game || E.check(d.game, s, a)) return false; d.game = E.apply(d.game, s, a); }).then(ok => { if (!ok) return false; return true; });
    }
    const err = E.check(S.game, s, a); if (err) { toast(err, 'bad'); return Promise.resolve(false); }
    S.game = E.apply(S.game, s, a);
    for (const k in S.vaults) S.vaults[k] = E.vaultSync(S.game, S.vaults[k]);
    saveLocal(); takeFx(); refresh();
    return Promise.resolve(true);
  }
  async function commit(s, a, pend) {
    if (S.acting) return false; S.acting = true;
    try { return await commitHere(s, a, pend); } finally { S.acting = false; setTimeout(pump, 30); }
  }
  // what a seat on this device does now without a person deciding: bots act; a person's opening, answer and audit are
  // automatic (they follow from what was sealed, or from the vault)
  function actFor(s) {
    const st = S.game, w = st.wait; if (!w || !w.who.includes(s)) return null;
    if (seatIsBotHere(s)) return B.decide(st, s, vaultOf(s));
    if (!seatIsMine(s)) return null;
    if (w.kind === 'answer' || w.kind === 'audit') return vaultOf(s) ? B.decide(st, s, vaultOf(s)) : null;
    if (w.opening && w.open[s] == null) { const d = draftOf(s, w.kind); if (d && d.sealed) return { a: { t: 'open', plan: d.plan, salt: d.salt }, pend: d.pend || null }; }
    // sealed here but the plan is gone (another device, or storage cleared): take the seal back so it can be planned again
    if (!w.opening && w.seal[s] != null && !(draftOf(s, w.kind) || {}).sealed) return { a: { t: 'unseal' } };
    // sealed here but the seal never reached the room (a lost write): send the same seal again
    if (!w.opening && w.seal[s] == null) { const d = draftOf(s, w.kind); if (d && d.sealed && d.plan) return { a: { t: 'seal', h: E.simHash(d.plan, d.salt) } }; }
    return null;
  }
  function pump() {
    clearTimeout(S.botT);
    if (!S.game || S.paused || (S.doc && S.doc.paused) || S.acting) return;
    if (S.game.phase !== 'play') { if (!S.playing) gameOver(); return; }
    if (S.playing) { S.botT = setTimeout(pump, 200); return; }
    for (const s of E.actors(S.game)) {
      const d = actFor(s); if (!d) continue;
      const delay = seatIsBotHere(s) && (S.game.wait.kind === 'place' || S.game.wait.kind === 'plan') && !S.game.wait.opening ? (S.fast ? 60 : 380) : 40;
      S.botT = setTimeout(() => { if (S.acting || S.playing) return pump(); const d2 = actFor(s); if (d2) commit(s, d2.a, d2.pend); }, delay);
      return;
    }
    maybeCurtain();
  }
  // the pass-the-device curtain: a person's secret step on a shared device
  function maybeCurtain() {
    if (S.mode !== 'pass') return;
    const st = S.game, w = st.wait; if (!w || (w.kind !== 'place' && w.kind !== 'plan') || w.opening) return;
    const people = w.who.filter(s => seatIsMine(s) && w.seal[s] == null);
    if (!people.length) return;
    const key = st.round + ':' + w.kind + ':' + people[0];
    if (people.includes(S.viewer) && S.curtainOK === key) return;
    if (S.curtainFor === key) return; S.curtainFor = key;
    const s = people[0], p = st.seats[s];
    const o = overlay(`<div class="sheet"><h2>Pass the device</h2><p>To <b>${esc(p.name)}</b> (${s === HUMAN ? 'the resistance' : 'alien city ' + s}). ${w.kind === 'place' ? 'Placing' : 'Planning'} is secret: everyone else, look away.</p><div class="ends"><button class="btn go" id="cOk">I'm ${esc(p.name)}: show me</button></div></div>`, 'curtain');
    o.querySelector('#cOk').onclick = () => { closeOverlay(o); S.viewer = s; S.curtainOK = key; S.curtainFor = null; S.sel = null; if (s) S.city = st.seats[s].c; refresh(); };
  }

  // ================= drafts: a seat's plan before it is sealed =================
  const draftKey = (s, kind) => S.game.gid + ':' + S.game.round + ':' + kind + ':' + s;
  function draftOf(s, kind) { return S.drafts[draftKey(s, kind)] || null; }
  function newDraft(s, kind) {
    const k = draftKey(s, kind); if (S.drafts[k]) return S.drafts[k];
    for (const x in S.drafts) if (!x.startsWith(S.game.gid + ':' + S.game.round + ':')) delete S.drafts[x];
    const d = { kind, salt: randKey(), sealed: false };
    if (s === HUMAN) d.plan = kind === 'place' ? { place: [] } : { orders: [] };
    else d.ch = kind === 'place' ? { place: [], nodeAt: [] } : { moves: [] };
    S.drafts[k] = d; return d;
  }
  // build an alien draft's plan from its choices (the same builders as the bots)
  function alienBuild(s, d) {
    const V = vaultOf(s); if (!V) return null;
    const ch = Object.assign({}, d.ch);
    if (d.kind === 'place' && S.game.round > 1 && E.goalMet(S.game, s, R.races[V.race].motive.goal.type)) ch.claim = R.races[V.race].motive.goal.type;
    const out = d.kind === 'place' ? B.buildPlace(S.game, s, V, ch) : B.buildOrders(S.game, s, V, ch);
    return out;
  }
  async function sealDraft(s) {
    const st = S.game, w = st.wait, d = draftOf(s, w.kind); if (!d) return;
    let plan = d.plan, pend = null, salt = d.salt;
    if (s === HUMAN && easyFocus() != null) plan = easyMerge(st, w.kind, plan);
    if (s !== HUMAN) { const b = alienBuild(s, d); if (!b) return toast('Your race\'s secrets aren\'t on this device.', 'bad'); plan = b.plan; pend = b.pend; salt = b.salt; }
    const err = w.kind === 'place' ? E.placeError(st, s, plan) : E.planError(st, s, plan);
    if (err) { toast(err, 'bad'); Snd.bad(); return; }
    d.plan = plan; d.pend = pend; d.salt = salt; d.sealed = true; keepDrafts();
    const ok = await commit(s, { t: 'seal', h: E.simHash(plan, salt) });
    if (!ok) d.sealed = false; else { Snd.radio(); S.sel = null; S.placeK = null; S.aMode = null; }
    refresh();
  }
  // online, a sealed plan must survive a reload until it is opened: kept on this device, scrambled like the vaults
  function keepDrafts() { if (S.mode === 'online' && S.game) store.set('ls:drafts:' + S.game.gid + ':' + ME, seal(S.drafts, S.game.gid)); }
  function loadDrafts() { try { const raw = store.get('ls:drafts:' + S.game.gid + ':' + ME, null); if (raw) S.drafts = unseal(raw, S.game.gid); } catch (e) { S.drafts = {}; } }
  async function unsealDraft(s) { const d = draftOf(s, S.game.wait.kind); const ok = await commit(s, { t: 'unseal' }); if (ok && d) d.sealed = false; refresh(); }
  function autoDraft(s) {
    const st = S.game, kind = st.wait.kind, d = newDraft(s, kind);
    if (s === HUMAN) { d.plan = B.humanPlan(st, kind).plan; }
    else { toast('The bot\'s plan is filled in: change anything, then Done.'); const V = vaultOf(s); const pl = B.alienPlan(st, s, V, kind); d.ch = kind === 'place' ? fromPlacePlan(st, s, V, pl) : fromOrdersPlan(st, s, V, pl); }
    refresh();
  }
  // turn a built alien plan back into choices (for the Auto button)
  function fromPlacePlan(st, s, V, pl) {
    const ch = { place: [], nodeAt: [] }, p = pl.plan;
    for (const k of ['surge', 'disguise', 'pen', 'turn', 'spread', 'site', 'nest', 'wire', 'whisper', 'pod', 'walls']) if (p[k] != null) ch[k] = JSON.parse(JSON.stringify(p[k]));
    if (pl.pend && pl.pend.tap && pl.pend.tap.id != null) ch.tap = pl.pend.tap.id;
    if (pl.pend && pl.pend.nodes) ch.nodeAt = pl.pend.nodes.map(n => n.at);
    if (p.place) ch.place = p.place.map(q => q.slice());
    if (p.uh && pl.pend && pl.pend.units) { const old = new Set(V.units.map(q => q.vid)); const m = new Map(); for (const q of pl.pend.units) if (!old.has(q.vid)) m.set(q.k + ':' + q.at, [q.k, q.at, (m.has(q.k + ':' + q.at) ? m.get(q.k + ':' + q.at)[2] : 0) + 1]); ch.place = [...m.values()]; }
    return ch;
  }
  function fromOrdersPlan(st, s, V, pl) {
    const ch = { moves: [] }, p = pl.plan; if (p.combo) ch.combo = p.combo; if (p.spring) ch.spring = p.spring;
    if (p.orders) for (const o of p.orders) for (const id of o.ids) ch.moves.push({ id, to: o.to, act: o.act });
    if (p.uh && pl.pend) {
      for (const q of pl.pend.units) { const was = V.units.find(v => v.vid === q.vid); if (was && was.at !== q.at) ch.moves.push({ id: q.vid, to: q.at, act: 'move' }); }
      p.strikes.forEach((k, i) => { for (const sk in pl.pend.surf) if (sk.startsWith(`s${st.round}:${i}:`)) ch.moves.push({ id: pl.pend.surf[sk], to: k.to, act: k.act === 'claim' ? 'claim' : 'move' }); });
    }
    return ch;
  }

  // ================= the game screen =================
  // during a war the page itself never zooms (the map has its own zoom); the title screen and its pages zoom as usual
  const VP = document.querySelector('meta[name=viewport]'), VP0 = VP ? VP.content : '';
  const lockPageZoom = on => { if (VP) VP.content = on ? VP0 + ', maximum-scale=1, user-scalable=no' : VP0; };
  function showGame() { $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); lockPageZoom(true); fitMap(); Z.reset(); refresh(); maybeTour(); }
  function showTitle() { clearTimeout(S.botT); Saves.closePause(); closeOverlay(); if (S.room && S.mode === 'online') { S.room.stop(); S.room = null; } S.game = null; $('#game').classList.add('hidden'); lockPageZoom(false); $('#title').classList.remove('hidden'); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); cont.render(); }
  addEventListener('resize', () => { fitMap(); if (S.R3) S.R3.resize(); });
  if (window.ResizeObserver) new ResizeObserver(() => { fitMap(); if (S.R3) S.R3.resize(); }).observe($('#stage'));
  function fitMap() {
    // the zoom buttons get their own strip beside the map (wide stage) or under it (tall stage); the map, zoomed or not,
    // stays inside the rest, so the buttons never cover it
    const st = $('#stage').getBoundingClientRect(), w = $('#mapWrap'), m = $('#map'), row = st.height - st.width > 0, G = row ? 58 : 56;
    const bar = $('#zoomBar'); if (bar) bar.classList.toggle('row', row);
    const r = row ? 0 : G, b = row ? G : 0, sz = Math.max(120, Math.min(st.width - r, st.height - b) - 4);
    if (m.style.width === sz + 'px' && w.style.right === r + 'px' && w.style.bottom === b + 'px') return;
    w.style.right = r + 'px'; w.style.bottom = b + 'px'; m.style.width = sz + 'px'; m.style.height = sz + 'px'; Z.apply(false);
  }

  function refresh() {
    if (!S.game) return;
    renderTop(); renderMap(); renderDock(); renderLog(); fitMap(); Z.badge();
    if (S.view === '3d' && S.R3) S.R3.set(S.game, S.city, viewInfo());
  }
  const isAre = p => (R.many(p.name) ? 'are' : 'is');
  const cityName = c => E.CITY(S.game, c).name;
  // the top bar: the round, rounds to hold out, one alert badge, the city switcher and the menu (everything else is in
  // the menu or the city panel)
  function renderTop() {
    const st = S.game;
    $('#round').textContent = st.round;
    const left = W.holdOut(st), clk = $('#clock'), was = clk.textContent; clk.textContent = left; $('#clockUnit').textContent = left === 1 ? ' round' : ' rounds';
    if (was && was !== String(left)) { const b = $('#clockBox'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
    $('#clockBox').setAttribute('aria-label', `Hold out: ${left} more round${left === 1 ? '' : 's'} until help arrives`);
    const al = alerts(st), ab = $('#alertBtn'); $('#alertN').textContent = al.length || '✓'; $('#alertIc').textContent = al.length ? '⚠' : '';
    ab.className = 'alertb' + (!al.length ? ' calm' : al.some(a => a.hot) ? ' hot' : ''); ab.setAttribute('aria-label', al.length ? `${al.length} alert${al.length > 1 ? 's' : ''}` : 'No alerts');
    const box = $('#cityTabs'); box.innerHTML = ''; const ez = easyFocus();
    st.cities.forEach((cs, c) => {
      const C = E.CITY(st, c), word = cityWord(st, c), partner = ez != null && c !== ez && cs.status === 'fight';
      const b = el('button', 'ctab ' + (cs.status !== 'fight' ? cs.status : ''), `${C.short}<small class="${word === 'at risk' ? 'risk' : partner ? 'bot' : ''}">${partner ? 'partner' : word}</small>`);
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', !S.overview && S.city === c); b.setAttribute('aria-label', `${C.name}: ${partner ? 'run by your partner' : word}`);
      b.onclick = () => { if (S.city === c && !S.overview) return cityPanel(c); S.city = c; S.overview = false; S.sel = null; hideCard(); closeOverlay(); refresh(); };
      box.appendChild(b);
    });
    const ov = el('button', 'ctab', '◎<small>all</small>'); ov.setAttribute('aria-label', 'All three cities'); ov.onclick = () => overview(); box.appendChild(ov);
  }
  // a city in one word: holding, at risk, fallen, free
  function cityWord(st, c) {
    const cs = st.cities[c]; if (cs.status === 'fallen') return 'fallen'; if (cs.status === 'freed') return 'free';
    const ph = st.seats[cs.seat].ph || [], p = ph.length ? ph[ph.length - 1].p : 0;
    const soon = (st.caps || []).some(q => q.c === c && capLeft(st, q) <= 1);
    return p >= 60 || soon || E.cutOff(st, c) ? 'at risk' : 'holding';
  }
  // the alert badge: what needs attention now, in plain words (each jumps to its place)
  function alerts(st) {
    const out = [];
    st.cities.forEach((cs, c) => {
      if (cs.status !== 'fight') return; const C = E.CITY(st, c), name = C.name, s = cs.seat, ph = st.seats[s].ph || [], p = ph.length ? ph[ph.length - 1].p : 0;
      for (const q of (st.caps || []).filter(z => z.c === c)) { const left = capLeft(st, q); out.push({ c, at: q.at, hot: left <= 1, t: `${name}: ${q.n} ${q.n > 1 ? 'people' : 'person'} held at ${C.spaces[q.at].name}, shipped off ${left <= 1 ? 'at the end of this round' : `in ${left} rounds`}.` }); }
      if (p >= 60) out.push({ c, hot: p >= 80, t: `${name}: the aliens are ${p}% of the way to taking the city.` });
      if (E.cutOff(st, c)) out.push({ c, at: C.relay, t: `${name} is cut off: ${E.isolated(st, c) ? 'no open line out' : ''}${E.isolated(st, c) && E.silent(st, c) ? ' and ' : ''}${E.silent(st, c) ? 'no radio tower' : ''}. Help comes later.` });
      if (E.enraged(st, s)) out.push({ c, t: `${name}: the aliens are enraged. They hit harder for a while.` });
      for (const u of st.u.filter(q => q.hj && q.c === c)) out.push({ c, at: u.at, hot: true, t: `${name}: your ${R.UNIT.human[u.k].one} at ${C.spaces[u.at].name} is hijacked.` });
      if (cs.dark) out.push({ c, t: `${name} has gone dark: no Reinforcements or shared notes there.` });
      const rw = E.ringWalls(st, s), need = E.wallNeed(st, c); if (rw && rw >= need - 3) out.push({ c, hot: rw >= need - 1, t: `${name}: ${rw} of ${need} roads into your tower and gateways are walled.` });
    });
    return out;
  }
  function alertSheet() {
    const st = S.game, al = alerts(st);
    const o = sheet(`<h2>Alerts</h2>${al.length ? '<p>Tap one to go there.</p>' : '<p>Nothing urgent right now. Keep it that way.</p>'}<div class="alerts">${al.map((a, i) => `<button data-i="${i}" style="--c:${a.hot ? '#d8433a' : '#f2b33d'}">${a.hot ? '🔴' : '🟠'} ${esc(a.t)}</button>`).join('')}</div><div class="ends"><button class="btn go" data-close>Back</button></div>`);
    o.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const a = al[+b.dataset.i]; closeOverlay(o); jumpTo(a.c, a.at); });
  }
  $('#alertBtn').onclick = () => alertSheet();
  // jump the map to a place (and pulse it)
  function jumpTo(c, at, card) {
    if (c == null) return; S.city = c; S.overview = false; hideCard(); refresh();
    if (at != null) { S.flash[c + ':' + at] = { cls: 'fx-ring', col: '#ffd27a' }; refresh(); Z.ensure(at); setTimeout(() => { delete S.flash[c + ':' + at]; refresh(); if (card !== false && S.city === c && !S.playing) showCard(at); }, 900); }
  }
  // the city panel: everything about one city, in plain words (tap the city's tab again)
  function cityPanel(c) {
    const st = S.game, cs = st.cities[c], C = E.CITY(st, c), s = cs.seat, k = E.knowledge(st, c, s), L = looks(st, c, s), seat = st.seats[s], ph = seat.ph || [], p = ph.length ? ph[ph.length - 1].p : 0;
    const who = k.id ? R.races[k.id].name : 'the ' + L.who;
    const line = (t, v, term) => `<div class="line"><b${term ? ` class="term" data-term="${term}"` : ''}>${t}</b><span>${v}</span></div>`;
    let h = `<h2>${esc(C.name)}</h2><p>${esc(cs.status === 'fallen' ? 'This city has fallen.' : cs.status === 'freed' ? 'This city is free.' : `You are fighting ${who} here.`)}${easyFocus() != null && c !== easyFocus() && cs.status === 'fight' ? ' Your partner (a bot) gives the orders here.' : ''}</p><div class="cpanel">`;
    if (cs.status === 'fight') {
      h += line('Alien hold', `${cs.grip}: ${cs.grip} more mission${cs.grip === 1 ? '' : 's'} here drive${cs.grip === 1 ? 's' : ''} them out.`, 'alienHold');
      h += line('Their progress', `${p}% of the way to taking the city${ph.length > 1 ? (ph[ph.length - 1].d > 0 ? ' (up this round)' : ph[ph.length - 1].d < 0 ? ' (down this round)' : '') : ''}.`, 'progress');
      h += line('Radio tower', E.towerHeld(st, c) ? 'Yours: Reinforcements and shared notes reach here.' : cs.tower === 'gone' ? 'Destroyed.' : 'Lost: retake it.', 'tower');
      h += line('Lines out', E.isolated(st, c) ? 'Cut: no troops in or out.' : 'Open.', 'gateway');
      if (E.cutOff(st, c)) h += line('Cut off', 'Yes: aliens land more, help comes later.', 'cutOff');
      if (cs.dark) h += line('Dark', 'Every radio is off here.', 'dark');
      if (E.enraged(st, s)) h += line('Enraged', 'Yes: they hit harder for a while.', 'rage');
      const rw = E.ringWalls(st, s); if (rw) h += line('Walls', `${rw} of ${E.wallNeed(st, c)} roads into your tower and gateways.`, 'wall');
      const held = (st.caps || []).filter(q => q.c === c); if (held.length) h += line('In pods', held.map(q => `${q.n} at ${esc(C.spaces[q.at].name)} (${capLeft(st, q)} round${capLeft(st, q) === 1 ? '' : 's'})`).join('; '), 'pod');
      h += line('Beacons', `${seat.nk.length} found, ${seat.nd.filter(Boolean).length} destroyed.`, 'beacon');
      h += line('Field Guide', `${k.count} of ${k.total} traits confirmed${k.full ? ': fully known' : k.unlocked ? ': counter-moves work' : `; counter-moves at ${R.KNOW.counters}`}.`, 'confirmed');
    }
    h += `</div><div class="ends"><button class="btn" id="cpGuide">📖 Field Guide</button><button class="btn go" data-close>Back</button></div>`;
    const o = sheet(h); o.classList.add('cityp'); o.querySelector('#cpGuide').onclick = () => { closeOverlay(o); fieldGuide(c); };
  }

  // ---------- what the viewer may see ----------
  function viewInfo() {
    const st = S.game, c = S.city, C = E.CITY(st, c);
    const labels = C.spaces.map((p, x) => ({ t: esc(W.label(p.name)), sub: st.cities[c].sp[x].t !== 'ok' ? esc(terrainName(st, c, x)) : '' }));
    return { viewer: S.viewer, vault: S.viewer ? vaultOf(S.viewer) : null, labels };
  }
  // how the viewer sees seat s's units in city c: marks only, or its race once known
  function looks(st, c, s) {
    const seat = st.seats[s], sig = R.MARKS.sig.find(m => m.id === seat.mark.sig) || {}, out = { sig: seat.mark.sig, col: sig.col, mk: seat.mark, who: sig.who };
    let race = null;
    if (S.viewer === s && vaultOf(s)) race = vaultOf(s).race;
    else if (S.viewer > 0 && vaultOf(S.viewer)) race = (vaultOf(S.viewer).allies || {})[s] || null;
    else { const e = (st.guide[c] || {})[s]; if (e && e.id) race = e.id; }
    if (race) { const D = R.races[race]; out.race = race; out.raceCol = shade(D.color, 0.45); out.glow = D.glow || D.color; out.name = D.name; }
    out.disguised = st.disg[s] === st.round && !(S.viewer === s) && !race;
    return out;
  }
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f); return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); };
  function unitName(st, c, u) { if (u.o === HUMAN) return R.UNIT.human[u.k][u.n > 1 ? 'name' : 'one']; const L = looks(st, c, u.o); return L.race ? R.races[L.race].units[u.k][u.n > 1 ? 'name' : 'one'] : `${L.who} ${R.UNIT.alien[u.k].one}`; }

  // ---------- the 2D map ----------
  const P = (st, c, x) => E.CITY(st, c).spaces[x];
  const VB = [-4, -4, 108, 108], toPct = (v, i) => ((v - VB[i]) / VB[2]) * 100;
  function renderMap() {
    const st = S.game, c = S.city, C = E.CITY(st, c), cs = st.cities[c], ui = mapUI(st, c);
    Z.sync();
    const seat = cs.seat, hiddenRace = st.seats[seat].hidden && S.viewer !== seat;
    let svg = `<svg viewBox="${VB.join(' ')}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(C.name)}">`;
    svg += `<defs><pattern id="rub" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#5a4a3a"/><circle cx="1" cy="1" r=".6" fill="#8a7458"/><circle cx="2.3" cy="2.2" r=".45" fill="#3a2e24"/></pattern><pattern id="shl" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.4" height="2.4" fill="#3a3d44"/><line x1="0" y1="0" x2="0" y2="2.4" stroke="#55585f" stroke-width=".7"/></pattern><pattern id="pen" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="2" height="2" fill="#4a3418"/><line x1="1" y1="0" x2="1" y2="2" stroke="#e0913a" stroke-width=".55"/></pattern><pattern id="nst" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#3d4a1c"/><circle cx="1" cy="1.1" r=".9" fill="#9bc23a" opacity=".75"/><circle cx="2.4" cy="2.4" r=".55" fill="#d9ff8a" opacity=".6"/></pattern><pattern id="sco" width="2.6" height="2.6" patternUnits="userSpaceOnUse"><rect width="2.6" height="2.6" fill="#1c1714"/><circle cx="1.3" cy="1.3" r=".35" fill="#ff7a2a" opacity=".55"/></pattern><pattern id="wir" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#15303d"/><path d="M0 2 h1.5 v-1.5 h2.5 M2 4 v-1 h2" stroke="#5fd0ff" stroke-width=".35" fill="none"/><circle cx="1.5" cy="2" r=".35" fill="#e6f8ff"/></pattern><pattern id="stp" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="2.4" height="2.4" fill="#2e3a3c"/><line x1="0" y1="0" x2="0" y2="2.4" stroke="#3fb6a8" stroke-width=".5" opacity=".7"/></pattern><pattern id="pod" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#3a1430"/><circle cx="1.1" cy="1.2" r=".95" fill="#a8326e"/><circle cx="2.9" cy="1.5" r=".85" fill="#c2457f"/><circle cx="2" cy="3" r=".95" fill="#a8326e"/><circle cx=".8" cy=".9" r=".3" fill="#ffd6ea" opacity=".8"/><circle cx="2.6" cy="1.2" r=".25" fill="#ffd6ea" opacity=".8"/><circle cx="1.7" cy="2.7" r=".3" fill="#ffd6ea" opacity=".8"/></pattern><radialGradient id="fireg"><stop offset="0" stop-color="#ffd27a"/><stop offset=".6" stop-color="#ff6a2a"/><stop offset="1" stop-color="#7a1a0a"/></radialGradient><radialGradient id="fogg"><stop offset="0" stop-color="#1c1530" stop-opacity=".96"/><stop offset=".65" stop-color="#2a2140" stop-opacity=".75"/><stop offset="1" stop-color="#2a2140" stop-opacity="0"/></radialGradient></defs>`;
    const illus = !S.simple && MA;
    if (illus) svg += MA.base(C);
    else {
      svg += `<rect x="-4" y="-4" width="108" height="108" fill="${C.ground || '#55604a'}" opacity=".55"/>`;
      for (const poly of C.water || []) svg += `<polygon points="${poly.map(p => p.join(',')).join(' ')}" fill="#1a3a5a" opacity=".85"/>`;
    }
    // roads: cut ones (craters, cave-ins) in both views; the simple view draws every road as a line
    C.edges.forEach((e, i) => {
      const a = C.spaces[e.a], b = C.spaces[e.b], cut = cs.cut[i];
      if (!illus) { const col = e.t === 'tunnel' ? '#8a6a4a' : e.t === 'ferry' ? '#6ab0e0' : '#c9c2b0', dash = e.t === 'tunnel' ? '1.4 1.2' : e.t === 'ferry' ? '.8 1' : ''; svg += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${cut ? '#7a3a30' : col}" stroke-width="${e.t === 'road' ? 1.3 : 0.9}" stroke-dasharray="${cut ? '2 1.6' : dash}" opacity="${cut ? 0.7 : 0.8}"/>`; }
      if (cut) { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; svg += `<g transform="translate(${mx} ${my})"><circle r="2" fill="#2a1a14" stroke="#d8433a" stroke-width=".5"/><path d="M-1 -1 L1 1 M1 -1 L-1 1" stroke="#d8433a" stroke-width=".5"/></g>`; }
    });

    // walls across roads (pale ridged stone, edged in its builder's colour); once a race has started walling the roads
    // into the tower and the gateways, the ones still open show as slots
    const ringOn = C.ring.some(i => (cs.wall || [])[i] != null);
    C.edges.forEach((e, i) => {
      const a = C.spaces[e.a], b = C.spaces[e.b], o = (cs.wall || [])[i], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, half = Math.max(1.2, Math.min(3.4, d / 2 - 6.4)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
      const x1 = mx - ux * half, y1 = my - uy * half, x2 = mx + ux * half, y2 = my + uy * half;
      if (o != null) { const L = looks(st, c, o), hot = S.flashE && S.flashE[c + ':' + i]; svg += `<g pointer-events="none" class="wall${hot ? ' fx-ring' : ''}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#0b111b" stroke-width="3.6" stroke-linecap="round"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#e9dfc4" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="1.5 .45"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${L.col || '#b9b0a2'}" stroke-width=".55"/>${hot ? `<circle cx="${mx}" cy="${my}" r="3.6" fill="none" stroke="#ffd27a" stroke-width=".7"/>` : ''}</g>`; }
      else if (ringOn && C.ring.includes(i) && !cs.cut[i]) svg += `<line x1="${mx - uy * 1.8}" y1="${my + ux * 1.8}" x2="${mx + uy * 1.8}" y2="${my - ux * 1.8}" stroke="#e9dfc4" stroke-width=".55" stroke-dasharray=".6 .5" opacity=".75" pointer-events="none"/>`;
    });
    // gateway arrows to the other cities
    for (const L of st.lines) { if (L.a !== c && L.b !== c) continue; const g = C.gw[L.t]; if (g == null) continue; const p = C.spaces[g], dx = p.x > 50 ? 1 : -1, open = E.lineOpen(st, L, c); svg += `<path d="M${p.x + dx * 7.6} ${p.y + 1} l${dx * 3} 0 m${-dx * 1.2} -1.2 l${dx * 1.2} 1.2 l${-dx * 1.2} 1.2" stroke="${L.blown ? '#d8433a' : open ? '#ffd27a' : '#8d9bb0'}" stroke-width=".8" fill="none" stroke-linecap="round" pointer-events="none"/>`; }
    // spaces: a city block each (illustrated), or a disc (the simple map)
    // the movement tags on tunnels and bridges (Tighter movement, troops picked): names keep off them
    // (a short way's midpoint sits under the unit badges: the tag moves off the way, square to it, and points back)
    const tagAt = i => { const e = C.edges[i], a = C.spaces[e.a], b = C.spaces[e.b], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, d = Math.hypot(b.x - a.x, b.y - a.y) || 1; if (d >= 22) return { mx, my, ox: mx, oy: my }; const nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d, sg = nx < 0 ? -1 : 1, off = 7; return { mx, my, ox: mx + nx * off * sg, oy: my + ny * off * sg }; };
    const tags = (ui.cost2 || []).map(i => { const q = tagAt(i); return { tok: 1, x1: q.ox - 6, x2: q.ox + 6, y1: q.oy - 2.6, y2: q.oy + 2.6 }; });
    const labels = placeLabels(C, illus, tags); let lbls = '';
    for (let x = 0; x < C.spaces.length; x++) {
      const p = C.spaces[x], sp = cs.sp[x], t = sp.t;
      const ring = sp.own === HUMAN ? A.HUM : E.isAlien(sp.own) ? looks(st, c, sp.own).col : null;
      const flash = S.flash[c + ':' + x], lb = labels[x];
      svg += `<g data-x="${x}" style="cursor:pointer" role="button" aria-label="${esc(p.name)}">`;
      svg += `<circle cx="${p.x}" cy="${p.y}" r="7.4" fill="rgba(0,0,0,.001)"/>`;
      if (illus) svg += MA.block(p, sp, { ring, growCol: sp.t === 'growth' && sp.go != null ? looks(st, c, sp.go).col : null });
      else {
        const own = sp.own === HUMAN ? '#1d4f7a' : E.isAlien(sp.own) ? shade(looks(st, c, sp.own).col || '#888', 0.45) : '#2a3140';
        const fill = t === 'rubble' ? 'url(#rub)' : t === 'shell' ? (sp.tc === 'stripped' ? 'url(#stp)' : 'url(#shl)') : t === 'pen' ? 'url(#pen)' : t === 'fire' ? 'url(#fireg)' : t === 'nest' ? 'url(#nst)' : t === 'scorched' ? 'url(#sco)' : t === 'wired' ? 'url(#wir)' : t === 'spire' ? shade('#3fb6a8', 0.4) : t === 'pod' ? 'url(#pod)' : own;
        svg += `<circle cx="${p.x}" cy="${p.y}" r="5.6" fill="${fill}" stroke="${ring || '#8d9bb0'}" stroke-width="${sp.own != null ? 0.9 : 0.5}" ${t === 'fire' ? 'class="fx-fire"' : ''}/>`;
        if (t === 'growth') { const L = sp.go != null ? looks(st, c, sp.go) : {}; svg += `<g stroke="${L.col || '#8a6cff'}" stroke-width=".55" fill="none" opacity=".9"><path d="M${p.x - 4} ${p.y + 3} q2 -4 4 -1 q2 3 4 -2"/><path d="M${p.x - 3} ${p.y - 3} q3 2 6 0"/><circle cx="${p.x + 3}" cy="${p.y + 2}" r=".8"/></g>`; }
        if (t === 'caved') svg += `<path d="M${p.x - 3} ${p.y - 2} l2 2 l-1 2 l3 1" stroke="#0b111b" stroke-width=".8" fill="none"/>`;
        svg += `<g transform="translate(${p.x} ${p.y}) scale(.62)" color="#f4efe2" opacity="${t === 'rubble' || t === 'shell' ? 0.55 : 0.95}">${A.kindIcon(p.kind)}</g>`;
      }
      lbls += `<text class="mlbl" x="${lb.x}" y="${lb.y}" font-size="${lb.fs}" style="font-size:calc(${lb.fs}px * var(--lz, 1))" text-anchor="middle" fill="#f1f4f8" paint-order="stroke" stroke="#0b111b" stroke-width=".75" pointer-events="none">${esc(lb.t)}</text>`;
      // people: civilians (👥) and prisoners (⛓), small badges at the block's front corners
      if (sp.civ) svg += `<g transform="translate(${p.x + 6.2} ${p.y + 3.2})" pointer-events="none"><rect x="-2.3" y="-1.8" width="4.6" height="3.2" rx="1.6" fill="#0b111b" opacity=".85"/><text class="badge" x="0" y=".6" font-size="2.3" text-anchor="middle" fill="#fff" font-weight="800" font-family="Barlow Condensed,sans-serif">👥${sp.civ}</text></g>`;
      if (sp.pris) svg += `<g transform="translate(${p.x - 6.2} ${p.y + 3.2})" pointer-events="none"><rect x="-2.3" y="-1.8" width="4.6" height="3.2" rx="1.6" fill="#3a1a0a" opacity=".9"/><text class="badge" x="0" y=".6" font-size="2.3" text-anchor="middle" fill="#ffd08a" font-weight="800" font-family="Barlow Condensed,sans-serif">⛓${sp.pris}</text></g>`;
      if (sp.bar) svg += `<text x="${p.x + 4.2}" y="${p.y - 4}" font-size="3" pointer-events="none">🚧</text>`;
      if (sp.rig) svg += `<text x="${p.x + 4.2}" y="${p.y - 4}" font-size="3" pointer-events="none">💣</text>`;
      if (p.kind === 'relay' && cs.tower === 'gone') svg += `<text x="${p.x - 2}" y="${p.y - 4}" font-size="4" fill="#d8433a" pointer-events="none">✕</text>`;
      if (flash) svg += `<circle cx="${p.x}" cy="${p.y}" r="6.4" fill="${flash.col}" class="${flash.cls}" opacity=".8" pointer-events="none"/>`;
      if (ui.dim && ui.dim[x]) svg += `<ellipse cx="${p.x}" cy="${p.y - 1.5}" rx="9.4" ry="8.4" fill="#05070d" opacity=".58" pointer-events="none"/>`;
      if (ui.hi[x]) svg += ui.reach ? `<ellipse cx="${p.x}" cy="${p.y + 0.4}" rx="8.8" ry="5.8" fill="${ui.hi[x]}" fill-opacity=".2" stroke="${ui.hi[x]}" stroke-width="1.25" class="sel-ring" pointer-events="none"/>` : `<ellipse cx="${p.x}" cy="${p.y + 0.4}" rx="8.6" ry="5.6" fill="${ui.hi[x]}" fill-opacity=".14" stroke="${ui.hi[x]}" stroke-width="1.1" stroke-dasharray="2 1.2" class="sel-ring" pointer-events="none"/>`;
      if (ui.part && ui.part[x]) svg += `<ellipse cx="${p.x}" cy="${p.y + 0.4}" rx="8.6" ry="5.6" fill="none" stroke="#ffffff" stroke-width=".8" stroke-dasharray="1.6 1.1" opacity=".85" pointer-events="none"/>`;
      if (ui.warn && ui.warn[x]) svg += `<g transform="translate(${p.x - 7.2} ${p.y - 5.6})" pointer-events="none" class="warnmk"><circle r="2.5" fill="#ffd27a" stroke="#0b111b" stroke-width=".5"/><text x="0" y="1.15" font-size="3.4" text-anchor="middle" font-weight="900" fill="#1c1204">!</text></g>`;
      if (S.viewer === HUMAN && R.WITNESS && R.WITNESS.search.on.includes(sp.t) && !sp.wsr && cs.status === 'fight' && E.humansAt(st, c, x).some(u => R.WITNESS.search.kinds.includes(u.k)) && !E.aliensAt(st, c, x).length) svg += `<g transform="translate(${p.x + 6.6} ${p.y - 5.6})" pointer-events="none"><circle r="2.5" fill="#fff6dc" stroke="#7a4e0a" stroke-width=".5"/><text x="0" y="1.1" font-size="2.9" text-anchor="middle">🔎</text></g>`;
      if (S.sel && S.sel.c === c && S.sel.at === x) svg += `<ellipse cx="${p.x}" cy="${p.y + 0.4}" rx="9" ry="6" fill="none" stroke="#ffd27a" stroke-width="1.4" pointer-events="none"/>`;
      if (S.cardLit && S.cardLit.c === c && S.cardLit.at === x) svg += `<g pointer-events="none" class="cardlit"><ellipse cx="${p.x}" cy="${p.y + 0.4}" rx="10.5" ry="7" fill="#ffd27a" fill-opacity=".18" stroke="#ffd27a" stroke-width="1.4" class="fx-ring"/><text x="${p.x}" y="${p.y - 8.6}" font-size="4.2" text-anchor="middle">📍</text></g>`;
      if (S.beat && S.beat.c === c && S.beat.at === x) svg += `<circle cx="${p.x}" cy="${p.y}" r="9" fill="none" stroke="#ff5a4a" stroke-width="1.2" class="fx-ring" pointer-events="none"/>`;
      svg += `</g>`;
    }
    // the names go on top of every block (a later block's art must not cut a name off)
    svg += `<g class="mlbls">${lbls}</g>`;

    // link nodes the viewer knows: found ones (everyone), and its own (an alien viewer)
    const sseat = st.seats[seat];
    for (const n of sseat.nk) { const p = C.spaces[n.at], L = looks(st, c, seat), dead = sseat.nd[n.i]; svg += `<g transform="translate(${p.x + 5} ${p.y - 5})" opacity="${dead ? 0.45 : 1}">${A.node(L.race || 'plain', dead ? '#777' : L.col)}${dead ? '<path d="M-3 -3 L3 3" stroke="#d8433a" stroke-width=".8"/>' : ''}</g>`; }
    if (S.viewer === seat && vaultOf(seat)) for (const [i, n] of vaultOf(seat).nodes.entries()) if (!sseat.nk.some(k => k.i === i)) { const p = C.spaces[n.at]; svg += `<g transform="translate(${p.x + 5} ${p.y - 5})" opacity="${sseat.nd[i] ? 0.4 : 0.95}">${A.node(vaultOf(seat).race, R.races[vaultOf(seat).race].glow)}<circle r="4.2" fill="none" stroke="#fff" stroke-width=".3" stroke-dasharray="1 1"/></g>`; }
    // stage 2: the Spire rising on its site, the haulers on the roads, the signal holding your gear, a dark city
    for (let s2 = 1; s2 < st.seats.length; s2++) { const o = st.seats[s2]; if (o.c !== c || o.site == null) continue; const p = C.spaces[o.site]; if (cs.sp[o.site].t !== 'spire') continue; svg += `<g transform="translate(${p.x} ${p.y - 0.6}) scale(.72)" pointer-events="none">${A.spire(E.spireStage(st, s2), '#9ff2e4')}</g>`; }
    const hn = {}; for (const h of st.hauls || []) if (h.c === c) { const p = C.spaces[h.at], i = hn[h.at] = (hn[h.at] || 0) + 1; svg += `<g transform="translate(${p.x - 5.4} ${p.y - 6.8 - (i - 1) * 3.2}) scale(.8)" pointer-events="none" class="haul">${A.hauler('#9ff2e4', h.n)}</g>`; }
    for (const u of st.u) if (u.hj && u.c === c) { const p = C.spaces[u.at], src = u.hj.src, q = typeof src === 'number' ? (st.u.find(v => v.id === src) || {}).at : src === 'tower' ? C.relay : typeof src === 'string' ? +src.slice(1) : null; if (q != null && C.spaces[q]) { const a2 = C.spaces[q]; svg += `<line x1="${a2.x}" y1="${a2.y}" x2="${p.x}" y2="${p.y}" stroke="${A.TELL}" stroke-width=".55" stroke-dasharray=".8 1" opacity=".8" pointer-events="none"/>`; } }
    // captives held on a countdown (the countdown is public pressure; who is inside shows only where you can see)
    { const by = {}, seeSet = hiddenRace ? new Set(E.revealSet(st, c)) : null; for (const k of st.caps || []) if (k.c === c) (by[k.at] = by[k.at] || []).push(k);
      // one badge a space: everyone held there, and the soonest countdown (the info card lists each group)
      for (const at in by) { const p = C.spaces[at], n = by[at].reduce((m, k) => m + k.n, 0), left = Math.min(...by[at].map(k => capLeft(st, k))), fog = seeSet && !seeSet.has(+at); svg += `<g transform="translate(${p.x - 2.6} ${p.y - 6.4})" pointer-events="none" class="cap${left <= 1 ? ' last' : ''}"><rect x="-6.4" y="-2.5" width="12.8" height="3.7" rx="1.2" fill="${left <= 1 ? '#5a0f1c' : '#2a0f22'}" stroke="${left <= 1 ? '#ff5a4a' : '#ff9ccf'}" stroke-width=".4"/><text x="0" y=".35" font-size="2.6" text-anchor="middle" fill="#ffe0f0" font-weight="800" font-family="Barlow Condensed,sans-serif">${fog ? '' : `${n}👤 `}⏳${left}</text></g>`; } }
    if (cs.dark) svg += `<rect x="-4" y="-4" width="108" height="108" fill="#05070d" opacity=".38" pointer-events="none"/><text x="50" y="3" font-size="3.6" text-anchor="middle" fill="#c9d3df" font-family="Barlow Condensed,sans-serif" letter-spacing=".3">🌑 DARK: RADIOS OFF</text>`;
    // traces: where the hidden ones struck this round
    for (const t of st.trace) if (t.c === c) { const p = C.spaces[t.at]; svg += `<circle cx="${p.x}" cy="${p.y}" r="7" fill="none" stroke="#c7b8ff" stroke-width=".7" class="trace"/>`; }
    // the reveal's arrows
    if (S.arrows && S.arrows.c === c) for (const m of S.arrows.list) { const a = C.spaces[m.from], b = C.spaces[m.to]; if (!a || !b) continue; const col = m.o === HUMAN ? '#4fb3ff' : m.o === -1 ? '#9ff2e4' : '#ff7a6a'; svg += `<line x1="${a.x}" y1="${a.y}" x2="${a.x + (b.x - a.x) * 0.8}" y2="${a.y + (b.y - a.y) * 0.8}" stroke="${col}" stroke-width=".9" opacity=".85" stroke-linecap="round"/><circle cx="${a.x + (b.x - a.x) * 0.8}" cy="${a.y + (b.y - a.y) * 0.8}" r="1" fill="${col}"/>`; }
    // the viewer's own planned orders
    for (const o of ui.orders) { const a = C.spaces[o.from], b = C.spaces[o.to]; if (!a || !b || o.from === o.to) continue; svg += `<line x1="${a.x}" y1="${a.y}" x2="${a.x + (b.x - a.x) * 0.82}" y2="${a.y + (b.y - a.y) * 0.82}" stroke="${o.col}" stroke-width="1.1" stroke-dasharray="1.6 .8" stroke-linecap="round"/><circle cx="${a.x + (b.x - a.x) * 0.82}" cy="${a.y + (b.y - a.y) * 0.82}" r="1.2" fill="${o.col}"/>`; }
    // Tighter movement, while troops are picked: what a tunnel or bridge costs, and where they would stop next to aliens
    // (the way itself is traced in parchment, with a parchment tag: the movement marks, unlike the amber unit badges)
    for (const i of ui.cost2 || []) { const e = C.edges[i], a = C.spaces[e.a], b = C.spaces[e.b], q = tagAt(i); svg += `<g pointer-events="none" class="cost2"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#0b111b" stroke-width="1.5" opacity=".55"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#fff6dc" stroke-width=".7" stroke-dasharray="1.4 .9"/>${q.ox !== q.mx ? `<line x1="${q.mx}" y1="${q.my}" x2="${q.ox}" y2="${q.oy}" stroke="#fff6dc" stroke-width=".45"/><circle cx="${q.mx}" cy="${q.my}" r=".8" fill="#fff6dc"/>` : ''}<g transform="translate(${q.ox} ${q.oy})"><rect x="-6" y="-2.3" width="12" height="4.6" rx="2.3" fill="#fff6dc" stroke="#7a4e0a" stroke-width=".45"/><text y="1.1" font-size="3.1" text-anchor="middle" font-weight="800" fill="#3a2408" font-family="Barlow Condensed,sans-serif" textLength="9.6" lengthAdjust="spacingAndGlyphs">${E.edgeCost(st, c, i)} moves</text></g></g>`; }
    for (const x in ui.stop || {}) { const p = C.spaces[x]; svg += `<g transform="translate(${p.x - 7.2} ${p.y - 5.6})" pointer-events="none" class="stopmk"><circle r="2.7" fill="#fff6dc" stroke="#7a4e0a" stroke-width=".5"/><text x="0" y="1.2" font-size="3.2" text-anchor="middle">✋</text></g>`; }
    // fog over a hidden race's city (for anyone but that race): lifted over what is revealed
    if (hiddenRace && cs.status === 'fight') {
      const see = new Set(E.revealSet(st, c));
      for (let x = 0; x < C.spaces.length; x++) { if (see.has(x) && !S.fogLift[c + ':' + x]) continue; const p = C.spaces[x]; const lifting = S.fogLift[c + ':' + x]; svg += `<circle cx="${p.x}" cy="${p.y}" r="10" fill="url(#fogg)" class="fog${lifting === 2 ? ' lift' : ''}" pointer-events="none"/>`; }
    }
    svg += '</svg>';
    $('#svgBox').innerHTML = svg;
    $('#svgBox').querySelectorAll('[data-x]').forEach(g => {
      const x = +g.dataset.x;
      g.addEventListener('click', () => onTap(x));
      g.addEventListener('contextmenu', e => { e.preventDefault(); showCard(x); });
      let lp = null, lp0 = null; g.addEventListener('touchstart', e => { clearTimeout(lp); if (e.touches.length > 1) return; lp0 = { x: e.touches[0].clientX, y: e.touches[0].clientY }; lp = setTimeout(() => { if (Z.busy() || S.attackAsk != null) return; lp = 'done'; showCard(x); }, 520); }, { passive: true }); g.addEventListener('touchmove', e => { if (lp !== 'done' && (e.touches.length > 1 || Z.busy() || (lp0 && Math.hypot(e.touches[0].clientX - lp0.x, e.touches[0].clientY - lp0.y) > 9))) { clearTimeout(lp); lp = null; } }, { passive: true }); g.addEventListener('touchend', e => { if (lp === 'done') e.preventDefault(); clearTimeout(lp); lp = null; });
      g.addEventListener('mouseenter', () => { if (S.attackAsk == null && matchMedia('(hover:hover)').matches) showCard(x, true); }); g.addEventListener('mouseleave', e => { if (S.attackAsk != null) return; const to = e.relatedTarget; if (to && to.closest && to.closest('#card')) return; if (S.hover === x) hideCard(); });
    });
    renderTokens(st, c);
    if (S.beat && S.beat.c === c) Z.ensure(S.beat.at);
  }
  // map labels: short names (the card has the full name) placed so no two overlap: under the block, else above it,
  // else nudged sideways; a gateway's label says where its line goes
  function placeLabels(C, illus, extra) {
    const st = S.game, c = S.city, out = [], boxes = [], mw = ($('#map').offsetWidth || 390) / 108, fs = +(Math.max(illus ? 2 : 1.9, Math.min(illus ? 2.6 : 2.5, 13.5 / mw))).toFixed(2);
    const plates = C.spaces.map(p => ({ x1: p.x - 7.4, x2: p.x + 7.4, y1: p.y - 3.4, y2: p.y + 5.2 }));
    // the art standing on each block (illustrated map): keep other blocks' labels off it
    if (illus) C.spaces.forEach(p => { const tall = { big: 13, relay: 12.5, strong: 8, gate: p.gw === 'hwy' ? 9.5 : 5, under: 6.5, hood: 5 }[p.kind] || 8; plates.push({ x1: p.x - 6, x2: p.x + 6, y1: p.y - tall, y2: p.y - 3.4, art: p.i }); });
    // the people badges at a block's front corners (👥 civilians, ⛓ prisoners)
    for (const b of extra || []) boxes.push(b);
    C.spaces.forEach((p, x) => { const sp = st.cities[c].sp[x]; if (sp.civ) boxes.push({ tok: 1, x1: p.x + 3.7, x2: p.x + 8.7, y1: p.y + 1.2, y2: p.y + 5.2 }); if (sp.pris) boxes.push({ tok: 1, x1: p.x - 8.7, x2: p.x - 3.7, y1: p.y + 1.2, y2: p.y + 5.2 }); });
    // unit figures stand on the blocks: keep labels off them (the same layout as renderTokens)
    if (illus && !Z.split()) { const big = innerWidth >= 1100, side = new Map();
      // one figure per side and kind of stack (hijacked gear stands apart), with its count badge at the top right
      for (const q of st.u) { if (q.c !== c) continue; const key = q.at + (q.o === HUMAN ? 'h' : 'a'); if (!side.has(key)) side.set(key, new Set()); side.get(key).add(q.hj ? 'j' : q.o === S.viewer ? 'm' : 'o'); }
      for (const [key, set] of side) { const at = parseInt(key, 10), hum = key.endsWith('h'), p = C.spaces[at]; [...set].forEach((k, i) => { const u = (k === 'm' && hum ? (big ? 36 : 30) : (big ? 32 : 28)) / mw, gx = p.x + (hum ? -1 : 1) * ((hum ? 5 : 4.4) + i * 6.2), gy = p.y + 1.4; boxes.push({ tok: 1, x1: gx - u / 2, x2: gx + u / 2 + 8 / mw, y1: gy - u / 2 - 7 / mw, y2: gy + u / 2 + 3 / mw }); }); } }   // (+ the ⚔ strength tag on the figure's lower edge)
    else if (illus) { const px = innerWidth >= 1100 ? 32 : 24, u = px / mw, side = new Map();
      for (const q of st.u) { if (q.c !== c) continue; const key = q.at + (q.o === HUMAN ? 'h' : 'a'), g = `${q.o}:${q.k}:${q.vet ? 'v' : ''}${q.turned ? 't' : ''}${q.hj ? 'j' : ''}`; if (!side.has(key)) side.set(key, new Set()); side.get(key).add(g); }
      for (const [key, set] of side) { const at = parseInt(key, 10), hum = key.endsWith('h'), p = C.spaces[at]; for (let i = 0; i < set.size; i++) { const col = i < 2 ? i : i - 2, row = i < 2 ? 0 : 1, gx = p.x + (hum ? -1 : 1) * (3.2 + col * 5.4), gy = p.y + 1.4 - row * 5.4; boxes.push({ tok: 1, x1: gx - u / 2, x2: gx + u / 2 + u * 0.3, y1: gy - u / 2 - u * 0.25, y2: gy + u / 2 + 3 / mw }); } } }
    const hit = (b, own) => boxes.some(q => !(b.x2 < q.x1 || b.x1 > q.x2 || b.y2 < q.y1 || b.y1 > q.y2)) || plates.some((q, i) => i !== own && !(b.x2 < q.x1 || b.x1 > q.x2 || b.y2 < q.y1 || b.y1 > q.y2));
    C.spaces.forEach((p, x) => {
      const base = W.label(p.name), L = st.lines.find(l => (l.a === c || l.b === c) && C.gw[l.t] === x), texts = L ? [base + ' → ' + E.CITY(st, L.a === c ? L.b : L.a).short, base] : [base];
      const below = illus ? 8.3 : 8.6, above = illus ? -(({ big: 13, relay: 12.5, strong: 8, gate: p.gw === 'hwy' ? 9.5 : 5, under: 6.5, hood: 5 }[p.kind] || 8) + 1.2) : -7.4, h = fs * 1.15;
      let pick = null, t = texts[0], best = null;
      const cost = (b, own) => boxes.reduce((n, q) => n + (!(b.x2 < q.x1 || b.x1 > q.x2 || b.y2 < q.y1 || b.y1 > q.y2) ? (q.lbl ? 12 : q.tok ? 10 : 3) : 0), 0) + plates.reduce((n, q, i) => n + ((q.art != null ? q.art !== own : i !== own) && !(b.x2 < q.x1 || b.x1 > q.x2 || b.y2 < q.y1 || b.y1 > q.y2) ? 2 : 0), 0);
      for (const tt of texts) {
        const w = tt.length * fs * 0.56 + 1;   // a little room to spare: a fallback font runs wider than Barlow
        const cands = [[0, below], [0, above], [w * 0.35, below], [-w * 0.35, below], [w * 0.35, above], [-w * 0.35, above], [w * 0.65, below], [-w * 0.65, below], [0, below + 3], [0, above - 3], [w * 0.5, below + 3], [-w * 0.5, below + 3], [w * 0.5, above - 3], [-w * 0.5, above - 3], [0, below + 6], [0, above - 6], [w * 0.5 + 8, 2], [-w * 0.5 - 8, 2], [w * 0.65, below + 6], [-w * 0.65, below + 6]];
        for (const [dx, dy] of cands) { const cx = Math.max(-3 + w / 2, Math.min(103 - w / 2, p.x + dx)), cy = Math.max(-3.4 + h * 0.8, Math.min(103.4 - h * 0.25, p.y + dy)), b = { x1: cx - w / 2, x2: cx + w / 2, y1: cy - h * 0.8, y2: cy + h * 0.25 }, k = cost(b, x); if (!k) { pick = { x: cx, y: cy, b }; break; } if (!best || k < best.k) best = { k, x: cx, y: cy, b, t: tt }; }
        if (pick) { t = tt; break; }
      }
      if (!pick) { pick = best; t = best.t; }
      boxes.push(Object.assign({ lbl: 1 }, pick.b)); out[x] = { x: +pick.x.toFixed(2), y: +pick.y.toFixed(2), t, fs };
    });
    return out;
  }
  // rounds left before captives are shipped off (counting this one: 1 means at the end of this round)
  const capLeft = H.capLeft;
  function terrainName(st, c, x) {
    const sp = st.cities[c].sp[x];
    if (sp.t === 'growth' && sp.go != null) { const L = looks(st, c, sp.go); return L.race && R.races[L.race].growth ? R.TERRAIN_CAUSE[R.races[L.race].growth] || 'Alien growth' : 'Alien growth'; }
    if (sp.tc && R.TERRAIN_CAUSE[sp.tc] && sp.t !== 'fire') return R.TERRAIN_CAUSE[sp.tc];
    return R.TERRAIN[sp.t].name;
  }
  // unit counters, one per side and type on each space; keyed so a group slides when it moves
  function renderTokens(st, c) {
    const C = E.CITY(st, c), layer = $('#tokens'), keep = new Set();
    const groups = new Map();
    const add = (key, at, o, k, n, cls, look, str) => { const g = groups.get(key); if (g) { g.n += n; g.str += str || 0; return; } groups.set(key, { key, at, o, k, n, cls, look, str: str || 0 }); };
    for (const u of st.u) { if (u.c !== c) continue; const key = `${u.o}:${u.k}:${u.at}:${u.vet ? 'v' : ''}${u.turned ? 't' : ''}${u.hj ? 'j' : ''}`; add(key, u.at, u.o, u.k, 1, (u.o === HUMAN && E.hiddenNow(st, u) ? 'hid' : '') + (u.sf ? ' sf' : '') + (u.hj ? ' hj' : ''), u, H.strengthOf(H.needSeen(st, u, u.at, null).need, u.hp)); }
    // last seen: a hidden race's units where the fog lifted this round
    const seen = st.cities[c].seen; if (seen && seen.r === st.round && S.viewer !== seen.s) for (const at in seen.at) for (const v of seen.at[at]) add(`seen:${seen.s}:${v[0]}:${at}`, +at, seen.s, v[0], 1, 'seen');
    // the viewer's own hidden units (only on its own device)
    const sv = st.cities[c].seat; if (S.viewer === sv && vaultOf(sv) && st.seats[sv].hidden) for (const q of vaultOf(sv).units) add(`v:${q.k}:${q.at}`, q.at, sv, q.k, 1, 'vault');
    const typ = g => g.cls.includes('seen') ? 's' : g.cls.includes('vault') ? 'v' : g.cls.includes('hj') ? 'j' : '';
    const illus = !S.simple && MA; layer.classList.toggle('illus', !!illus);
    // zoomed out: one figure per side on each space, with a count (fighters, trucks and drones
    // spread out into their own figures once there is room, when zoomed in)
    const stacked = !Z.split();
    if (stacked) {
      const m = new Map();
      for (const g of groups.values()) {
        const mk = `${g.o}:${typ(g)}:${g.at}`, q = m.get(mk), vet = !!(g.look && g.look.vet), turned = !!(g.look && g.look.turned);
        if (!q) { m.set(mk, Object.assign({}, g, { parts: { [g.k]: g.n }, allHid: g.cls.includes('hid'), vet, turned })); continue; }
        q.n += g.n; q.str += g.str; q.parts[g.k] = (q.parts[g.k] || 0) + g.n; q.allHid = q.allHid && g.cls.includes('hid'); q.vet = q.vet || vet; q.turned = q.turned || turned;
      }
      groups.clear();
      for (const q of m.values()) { q.k = ['g', 'h', 'f'].filter(k => q.parts[k]).sort((a, b) => q.parts[b] - q.parts[a])[0] || q.k; if (!q.allHid) q.cls = q.cls.replace('hid', ''); q.look = { vet: q.vet, turned: q.turned }; groups.set(q.key, q); }
    }
    const per = new Map();
    // beside the space: humans on the left, aliens on the right, stacked; the name stays readable underneath
    const sideN = new Map(); for (const g of groups.values()) { const k = g.at + (g.o === HUMAN ? 'h' : 'a'); sideN.set(k, (sideN.get(k) || 0) + 1); }
    for (const g of groups.values()) { const p = C.spaces[g.at], k = g.at + (g.o === HUMAN ? 'h' : 'a'); const i = per.get(k) || 0; per.set(k, i + 1); const n = sideN.get(k); if (stacked && illus) { g.x = p.x + (g.o === HUMAN ? -1 : 1) * ((g.o === HUMAN ? 5 : 4.4) + i * 6.2); g.y = p.y + 1.4; } else if (stacked) { g.x = p.x + (g.o === HUMAN ? -1 : 1) * (9.6 + i * 7.5); g.y = p.y - 0.6; } else if (illus) { const col = i < 2 ? i : i - 2, row = i < 2 ? 0 : 1; g.x = p.x + (g.o === HUMAN ? -1 : 1) * (3.2 + col * 5.4); g.y = p.y + 1.4 - row * 5.4; } else { g.x = p.x + (g.o === HUMAN ? -1 : 1) * (9.6 + (i >= 3 ? 7.5 : 0)); g.y = p.y + ((i % 3) - (Math.min(n, 3) - 1) / 2) * 7.2 - 0.6; } }
    // stable keys: the same side and type moving from one space to another keeps its element
    const old = new Map([...layer.children].map(e => [e.dataset.k, e]));
    for (const g of groups.values()) {
      const sk = `${g.o}:${g.k}:${typ(g)}:${g.at}`;
      let e = old.get(sk);
      if (!e) {
        // find an element of the same kind that moved (left behind at another space)
        for (const [k2, e2] of old) { if (keep.has(k2)) continue; const [o2, kk2, t2] = k2.split(':'); if (o2 === String(g.o) && kk2 === g.k && t2 === typ(g) && !groups.has(k2) && ![...groups.values()].some(q => `${q.o}:${q.k}:${typ(q)}:${q.at}` === k2)) { e = e2; old.delete(k2); break; } }
        if (!e) { e = el('div', 'tok'); e.style.left = toPct(g.x, 0) + '%'; e.style.top = toPct(g.y, 1) + '%'; layer.appendChild(e); }
      } else old.delete(sk);
      e.dataset.k = sk; keep.add(sk);
      const L = g.o === HUMAN ? null : looks(st, c, g.o);
      // the viewer's own units: a bright round badge with a white rim and a halo (aliens stay dark silhouettes)
      const mine = g.o === S.viewer && !g.cls.includes('hj') && !g.cls.includes('seen'), disc = mine && g.o === HUMAN;
      e.className = 'tok ' + g.cls + (mine ? ' me' : '') + (disc ? ' disc' : '');
      e.style.setProperty('--c', g.o === HUMAN ? A.HUM : g.cls.includes('hj') ? A.TELL : L.col);
      const art = disc ? A.human(g.k, '#ffffff').replace(/<circle cx="20" cy="20" r="19"[^>]*\/>/, '<circle cx="20" cy="20" r="18.3" fill="#1769d8" stroke="#ffffff" stroke-width="2.6"/>') : g.o === HUMAN ? A.human(g.k) : g.cls.includes('hj') ? A.hijacked(g.k) : A.alien(g.k, { sig: L.sig, mk: L.mk[g.k], col: L.col, race: L.race, raceCol: L.raceCol, glow: L.glow, disguised: L.disguised && !g.cls.includes('vault') });
      const extra = (g.look && g.look.vet ? '★' : '') + (g.look && g.look.turned ? '↺' : '');
      // the stack's strength under the figure (⚔: the die faces that hit × health, added up)
      const sw = g.str ? `<span class="sw">⚔${g.str}</span>` : '';
      e.innerHTML = illus ? (disc ? art : art.replace(/<circle cx="20" cy="20" r="19"[^>]*\/>/, '<ellipse cx="20" cy="37" rx="10" ry="2.6" fill="#000" opacity=".5"/>')) + (g.n > 1 || extra ? `<span class="n">${g.n > 1 ? g.n : ''}${extra}</span>` : '') + sw : art + (g.n > 1 ? g.n : '') + extra + sw;
      const nameOf = (k, n) => g.o === HUMAN ? R.UNIT.human[k][n > 1 ? 'name' : 'one'] : g.cls.includes('hj') ? `Your ${R.UNIT.human[k].one}, hijacked: it follows other orders` : (L.race ? R.races[L.race].units[k][n > 1 ? 'name' : 'one'] : `${L.who}: ${R.UNIT.alien[k].one}`);
      e.title = (g.str ? `Strength ⚔${g.str}: ` : '') + (g.parts && Object.keys(g.parts).length > 1 ? ['g', 'h', 'f'].filter(k => g.parts[k]).map(k => `${g.parts[k]} ${nameOf(k, g.parts[k])}`).join(', ') : (g.n > 1 ? g.n + ' ' : '') + nameOf(g.k, g.n)) + (mine && g.o === HUMAN ? ' (yours)' : '') + (g.cls.includes('hid') ? ' (hidden)' : '') + (g.cls.includes('seen') ? ' (seen this round)' : '');
      e.setAttribute('aria-label', e.title);
      requestAnimationFrame(() => { e.style.left = toPct(g.x, 0) + '%'; e.style.top = toPct(g.y, 1) + '%'; });
    }
    for (const [k, e] of old) { e.classList.add('dying'); setTimeout(() => e.remove(), 520); }
  }

  // ---------- zoom and pan (phone first) ----------
  // Pinch zooms the map around the point between the fingers, one finger drags it, a double-tap zooms in (again at the
  // closest zoom: back to the whole city), and + / − / fit buttons do the same. The wheel zooms on a computer. The page
  // itself never zooms (touch-action on the map, the viewport while a war is on). Taps still land on the block under
  // the finger at any zoom: the browser hit-tests the zoomed map. Units keep a finger-sized look at every zoom.
  const Z = (() => {
    const wrap = $('#mapWrap'), map = $('#map'), by = {}, pts = new Map();
    let z = 1, tx = 0, ty = 0, city = null, pan = null, pinch = null, moved = false, quiet = 0, lastTap = null, bar = null, wasSplit = null;
    const box = () => ({ W: wrap.clientWidth, H: wrap.clientHeight, L: map.offsetLeft, T: map.offsetTop, n: map.offsetWidth || 1 });
    const maxZ = () => Math.max(2.5, Math.min(4, 1250 / box().n));
    const local = (x, y) => { const r = wrap.getBoundingClientRect(); return [x - r.left, y - r.top]; };
    function clamp() {
      const b = box(); z = Math.max(1, Math.min(maxZ(), z));
      const fix = (t, L, W) => { const w = b.n * z; if (w <= W + 0.5) return (W - w) / 2 - L; if (L + t > 0) return -L; if (L + t + w < W) return W - w - L; return t; };
      tx = fix(tx, b.L, b.W); ty = fix(ty, b.T, b.H);
    }
    // the tokens shrink back part of the way (a unit grows a little when zoomed in, never below its finger size)
    const split = () => { const u = (map.offsetWidth || 390) / 108 * z; return u * 5.4 >= (innerWidth >= 1100 ? 36 : 31); };
    function apply(animate) {
      clamp(); if (z <= 1.0001) { z = 1; tx = 0; ty = 0; }
      if (animate) { map.classList.add('zanim'); clearTimeout(apply.t); apply.t = setTimeout(() => map.classList.remove('zanim'), 320); }
      map.style.transform = z === 1 && !tx && !ty ? '' : `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${z.toFixed(4)})`;
      map.style.setProperty('--ts', Math.pow(z, -0.6).toFixed(4)); map.style.setProperty('--lz', Math.pow(z, -0.5).toFixed(4));
      if (city != null) by[city] = { z, tx, ty };
      if (bar) { bar.querySelector('[data-z="out"]').disabled = z <= 1.001; bar.querySelector('[data-z="fit"]').disabled = z <= 1.001; bar.querySelector('[data-z="in"]').disabled = z >= maxZ() - 0.001; }
      const sp = split(); if (wasSplit !== null && sp !== wasSplit && S.game && S.view === '2d') renderTokens(S.game, S.city); wasSplit = sp;
    }
    function zoomAt(sx, sy, nz, animate) { const b = box(), mx = (sx - b.L - tx) / z, my = (sy - b.T - ty) / z; z = Math.max(1, Math.min(maxZ(), nz)); tx = sx - b.L - mx * z; ty = sy - b.T - my * z; apply(animate); }
    const center = () => { const b = box(); return [b.W / 2, b.H / 2]; };
    // where a space is on the stage right now
    function spot(at) { const p = P(S.game, S.city, at), b = box(); return [b.L + tx + toPct(p.x, 0) / 100 * b.n * z, b.T + ty + toPct(p.y, 1) / 100 * b.n * z]; }
    function focus(at, minZ) { const p = P(S.game, S.city, at), b = box(); z = Math.max(z, minZ || 1); z = Math.min(maxZ(), z); tx = b.W / 2 - b.L - toPct(p.x, 0) / 100 * b.n * z; ty = b.H / 2 - b.T - toPct(p.y, 1) / 100 * b.n * z; apply(true); }
    // keep a space in view when something happens there (a battle) while zoomed in
    function ensure(at) { if (z <= 1.001 || at == null) return; const [x, y] = spot(at), b = box(), m = 50; if (x < m || y < m || x > b.W - m || y > b.H - m) focus(at); }
    // the city changed: each city keeps its own zoom
    function sync() { if (S.city === city) return; city = S.city; const o = by[city]; z = o ? o.z : 1; tx = o ? o.tx : 0; ty = o ? o.ty : 0; wasSplit = null; apply(false); wasSplit = split(); }
    // ----- gestures -----
    // fingers on the map, or on the info card over it (a pinch there still zooms the map; one finger scrolls the card)
    $('#stage').addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const t = e.target, onCard = !!(t.closest && t.closest('#card'));
      if (!onCard && !(t.closest && t.closest('#mapWrap'))) return; if (t.closest && t.closest('button, a, input, select')) return;
      const [x, y] = local(e.clientX, e.clientY); pts.set(e.pointerId, { x, y, type: e.pointerType, card: onCard });
      map.classList.remove('zanim');
      if (pts.size === 1) { moved = false; pan = onCard ? null : { x, y, tx, ty }; pinch = null; }
      else if (pts.size === 2) { const [a, c] = [...pts.values()]; pinch = { d: Math.hypot(a.x - c.x, a.y - c.y) || 1, mx: (a.x + c.x) / 2, my: (a.y + c.y) / 2, z, tx, ty }; moved = true; pan = null; if (S.attackAsk == null) hideCard(); }
    });
    addEventListener('pointermove', e => {
      const q = pts.get(e.pointerId); if (!q) return;
      const [x, y] = local(e.clientX, e.clientY); q.x = x; q.y = y;
      if (pts.size >= 2 && pinch) {
        const [a, c] = [...pts.values()], d = Math.hypot(a.x - c.x, a.y - c.y) || 1, mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2, b = box();
        const cx = (pinch.mx - b.L - pinch.tx) / pinch.z, cy = (pinch.my - b.T - pinch.ty) / pinch.z;
        z = Math.max(1, Math.min(maxZ(), pinch.z * d / pinch.d)); tx = mx - b.L - cx * z; ty = my - b.T - cy * z; apply(false);
      } else if (pan) {
        const dx = x - pan.x, dy = y - pan.y;
        if (!moved && Math.hypot(dx, dy) > (q.type === 'mouse' ? 4 : 9)) { moved = true; if (S.attackAsk == null) hideCard(); }
        if (moved) { tx = pan.tx + dx; ty = pan.ty + dy; apply(false); }
      }
    });
    const up = e => {
      const q = pts.get(e.pointerId); if (!q) return; pts.delete(e.pointerId);
      const now = e.timeStamp || performance.now();
      if (moved) { quiet = performance.now() + 380; lastTap = null; if (!pts.size && S.attackAsk != null) placeCard(S.attackAsk); }
      // one finger left after a pinch: it carries on dragging from here
      if (pts.size === 1) { const r = [...pts.values()][0]; pan = { x: r.x, y: r.y, tx, ty }; pinch = null; return; }
      if (pts.size) return;
      pan = null; pinch = null;
      if (moved || e.type === 'pointercancel' || q.card) return;   // a finger scrolling the card is never a map tap
      // a double-tap zooms in where it landed (not while placing troops or marking spaces: there a second tap means "one more")
      if (lastTap && now - lastTap.t < 400 && Math.hypot(q.x - lastTap.x, q.y - lastTap.y) < 34 && !S.placeK && !S.aMode && S.wallFrom == null) {
        lastTap = null; quiet = performance.now() + 380;
        if (z >= maxZ() - 0.01) { z = 1; tx = 0; ty = 0; apply(true); } else zoomAt(q.x, q.y, Math.min(maxZ(), z * 2), true);
      } else lastTap = { t: now, x: q.x, y: q.y };
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    // a drag, a pinch or a double-tap's second tap is not a tap on a block
    wrap.addEventListener('click', e => { if (performance.now() < quiet) { e.stopPropagation(); e.preventDefault(); } }, true);
    wrap.addEventListener('contextmenu', e => { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);
    wrap.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = local(e.clientX, e.clientY); zoomAt(x, y, z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), false); }, { passive: false });
    // iPhone Safari: its own pinch gesture would zoom the whole page
    ['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => { if (!$('#game').classList.contains('hidden')) e.preventDefault(); }, { passive: false }));
    // ----- the buttons: + / − / fit, and "my units" -----
    const fitIc = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    bar = el('div', '', `<button data-z="in" aria-label="Zoom in">+</button><button data-z="out" aria-label="Zoom out">−</button><button data-z="fit" aria-label="Show the whole city">${fitIc}</button><button data-z="me" class="zme" aria-label="Find my units"><span class="zic"></span><small>Mine</small><b class="zn"></b></button>`);
    bar.id = 'zoomBar'; $('#stage').appendChild(bar);
    bar.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !S.game) return; const k = b.dataset.z; hideCard();
      if (k === 'in') zoomAt(...center(), z * 1.6, true);
      else if (k === 'out') zoomAt(...center(), z / 1.6, true);
      else if (k === 'fit') { z = 1; tx = 0; ty = 0; apply(true); }
      else if (k === 'me') nextMine();
    });
    // my units: every space where the viewer has units, this city first; while giving orders, the ones still waiting first
    function mineList() {
      const st = S.game, me = S.viewer, w = st.wait, by2 = new Map();
      const units = me > 0 && st.seats[me].hidden ? ((vaultOf(me) || { units: [] }).units.map(q => ({ c: st.seats[me].c, at: q.at, id: q.vid }))) : st.u.filter(u => u.o === me && !u.hj).map(u => ({ c: u.c, at: u.at, id: u.id }));
      const ordering = w && w.kind === 'plan' && seatIsMine(me) && w.who.includes(me) && w.seal[me] == null;
      for (const u of units) { if (u.at == null || !E.CITY(st, u.c).spaces[u.at]) continue; const k = u.c + ':' + u.at; const o = by2.get(k) || { c: u.c, at: u.at, n: 0, wait: 0 }; o.n++; if (ordering && !planned(st, me, u.id)) o.wait++; by2.set(k, o); }
      return [...by2.values()].sort((a, b) => (a.c !== S.city) - (b.c !== S.city) || a.c - b.c || (ordering ? (b.wait > 0) - (a.wait > 0) : 0) || a.at - b.at);
    }
    function nextMine() {
      const st = S.game, list = mineList(); if (!list.length) return toast('You have no units on the map right now.');
      const last = S.mineAt, i = last ? list.findIndex(o => o.c + ':' + o.at === last) : -1;
      // start again from the top when the city changed under us, else take the next one
      const it = list[(i + 1) % list.length] || list[0]; S.mineAt = it.c + ':' + it.at;
      if (it.c !== S.city) { S.city = it.c; S.overview = false; if (S.sel && S.sel.c !== it.c) S.sel = null; }
      const w = st.wait, me = S.viewer;
      if (it.wait && w && w.kind === 'plan' && seatIsMine(me) && w.who.includes(me) && w.seal[me] == null && !S.playing) { S.sel = { c: it.c, at: it.at }; S.selIds = null; Snd.pick(); }
      S.flash[it.c + ':' + it.at] = { cls: 'fx-ring', col: '#7fd0ff' }; refresh(); sync();
      focus(it.at, Math.max(z, Math.min(maxZ(), 2.2)));
      const here = list.filter(o => o.c === it.c), j = here.indexOf(it) + 1, name = W.label(P(st, it.c, it.at).name);
      toast(`${S.viewer === HUMAN ? 'Your troops' : 'Your units'} at ${esc(name)}${here.length > 1 ? ` (${j} of ${here.length})` : ''}`, 'good');
      setTimeout(() => { delete S.flash[it.c + ':' + it.at]; if (S.game) refresh(); }, 900);
    }
    // the count on the "my units" button: units the viewer has in this city
    function badge() {
      if (!bar || !S.game) return; const list = mineList().filter(o => o.c === S.city), n = list.reduce((m, o) => m + o.n, 0);
      const ic = bar.querySelector('.zic'), want = S.viewer === HUMAN ? 'h' : 'a'; if (ic.dataset.k !== want) { ic.dataset.k = want; ic.innerHTML = S.viewer === HUMAN ? A.human('g', '#ffffff').replace(/<circle cx="20" cy="20" r="19"[^>]*\/>/, '<circle cx="20" cy="20" r="18.3" fill="#1769d8" stroke="#ffffff" stroke-width="2.6"/>') : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/></svg>'; }
      bar.querySelector('.zn').textContent = n || ''; bar.querySelector('.zme').classList.toggle('none', !n);
      bar.classList.toggle('hidden', S.view !== '2d');
    }
    addEventListener('resize', () => apply(false));
    return { split, sync, ensure, busy: () => moved || pts.size > 1, focus, badge, apply, get z() { return z; }, reset() { for (const k in by) delete by[k]; city = null; z = 1; tx = 0; ty = 0; apply(false); } };
  })();

  // ---------- the map's highlights for the step at hand ----------
  function mapUI(st, c) {
    const ui = { hi: {}, orders: [] }; const w = st.wait, me = S.viewer;
    if (!w || !w.who.includes(me) || w.seal[me] != null || w.opening || S.playing || !seatIsMine(me)) { return addOrders(st, c, ui); }
    if (w.kind === 'place') {
      if (me === HUMAN && S.placeK) { const pool = E.humanPools(st).find(p => p.i === S.placePool); if (pool && (pool.kind !== 'rally' || E.rallyOk(st, c)) && (pool.kind !== 'city' || pool.c === c)) for (const x of E.placeSpots(st, HUMAN, c, pool.kind)) ui.hi[x] = '#7dff9a'; }
      if (me > 0 && st.seats[me].c === c) { const d = draftOf(me, 'place'); if (S.aMode === 'node') E.CITY(st, c).spaces.forEach((p, x) => { if (st.cities[c].sp[x].own !== HUMAN && !E.humansAt(st, c, x).length) ui.hi[x] = '#c7b8ff'; }); else if (S.aMode === 'pen') E.CITY(st, c).spaces.forEach((p, x) => { if (p.kind === 'big' && st.cities[c].sp[x].own === me && st.cities[c].sp[x].t === 'ok') ui.hi[x] = '#e0913a'; }); else if (S.aMode === 'spread') E.CITY(st, c).spaces.forEach((p, x) => { if (!E.spreadError(st, me, x)) ui.hi[x] = '#c7b8ff'; }); else if (S.aMode === 'site') E.CITY(st, c).spaces.forEach((p, x) => { if (!E.siteError(st, me, x)) ui.hi[x] = '#9ff2e4'; }); else if (S.aMode === 'nest') E.CITY(st, c).spaces.forEach((p, x) => { if (!E.nestError(st, me, x)) ui.hi[x] = '#d9ff8a'; }); else if (S.aMode === 'wire') E.CITY(st, c).spaces.forEach((p, x) => { if (!E.wireError(st, me, x)) ui.hi[x] = '#5fd0ff'; }); else if (S.aMode === 'tap') E.CITY(st, c).spaces.forEach((p, x) => { if (E.humansAt(st, c, x).some(u => R.HIJACK.kinds.includes(u.k))) ui.hi[x] = E.hijackSource(st, me, c, x) != null ? '#e6f8ff' : '#6a7686'; }); else if (S.aMode === 'pod') E.CITY(st, c).spaces.forEach((p, x) => { if (!E.podError(st, me, x)) ui.hi[x] = '#ff9ccf'; }); else if (S.aMode === 'wall') { const C = E.CITY(st, c); if (S.wallFrom == null) C.edges.forEach((e, i) => { if (!E.wallError(st, me, i)) { ui.hi[e.a] = '#e9dfc4'; ui.hi[e.b] = '#e9dfc4'; } }); else { ui.hi[S.wallFrom] = '#ffd27a'; C.edges.forEach((e, i) => { if ((e.a === S.wallFrom || e.b === S.wallFrom) && !E.wallError(st, me, i)) ui.hi[e.a === S.wallFrom ? e.b : e.a] = '#e9dfc4'; }); } } else if (S.placeK) for (const x of E.placeSpots(st, me, c)) ui.hi[x] = '#7dff9a'; }
    }
    if (w.kind === 'plan' && S.sel && S.sel.c === c) {
      // the spaces this group can reach this round are bright (red: a fight), the rest are dimmed (tap one: why not)
      const rs = reachFor(st, me, S.sel), us = selUnits(st, me, S.sel); ui.dim = {}; ui.part = {}; ui.reach = true;
      for (const x of rs) ui.hi[x] = isFoe(st, me, c, x) ? '#ff5a4a' : '#ffffff';
      // only some of the group can get there (trucks and drones move differently from fighters): a dashed ring, not dimmed
      E.CITY(st, c).spaces.forEach((p, x) => { if (x === S.sel.at || rs.includes(x)) return; if (us.some(u => E.pathFor(st, u, x))) ui.part[x] = 1; else ui.dim[x] = 1; });
      // Tighter movement: a "2" on each tunnel and bridge these troops could use, and a ✋ where they would have to stop
      if (E.tightOn(st) && us.length) {
        const C = E.CITY(st, c), foot = us.some(u => !E.UT(u).fly && u.k !== 'h');
        ui.cost2 = C.edges.map((e, i) => i).filter(i => E.edgeCost(st, c, i) > 1 && (C.edges[i].t !== 'tunnel' || foot) && !st.cities[c].cut[i] && (st.cities[c].wall || [])[i] == null);
        ui.stop = {}; for (const x of rs.concat(Object.keys(ui.part).map(Number))) if (us.some(u => E.zocAt(st, u, x)) && !isFoe(st, me, c, x)) ui.stop[x] = 1;
      }
    }
    // the first-game tutorial points at your troops
    if (w.kind === 'plan' && me === HUMAN && S.coach && S.coach.i === 1 && !S.sel) for (const u of st.u) if (u.o === HUMAN && u.c === c && !planned(st, me, u.id)) ui.hi[u.at] = '#ffd27a';
    // warnings before Done: your troops that alien groups can reach this round
    if (w.kind === 'plan' && me === HUMAN && !S.sel) { const d = draftOf(HUMAN, 'plan'); ui.warn = {}; if (st.cities[c].status === 'fight') for (const t of H.threats(st, c, d && d.plan).slice(0, 3)) ui.warn[t.at] = 1; }
    return addOrders(st, c, ui);
  }
  function addOrders(st, c, ui) {
    const me = S.viewer; if (!st.wait || st.wait.kind !== 'plan' || !seatIsMine(me)) return ui;
    const d = draftOf(me, 'plan'); if (!d) return ui;
    if (me === HUMAN) for (const o of d.plan.orders) { const u = st.u.find(q => q.id === o.ids[0]); if (u && u.c === c && o.to != null && typeof o.to === 'number' && o.act !== 'hwy') ui.orders.push({ from: u.at, to: o.to, col: '#4fb3ff' }); }
    else if (st.seats[me].c === c) for (const m of d.ch.moves) { const u = st.seats[me].hidden ? (vaultOf(me) || { units: [] }).units.find(q => q.vid === m.id) : st.u.find(q => q.id === m.id); if (u) ui.orders.push({ from: u.at, to: m.to, col: '#ff9a6a' }); }
    return ui;
  }
  const isFoe = (st, me, c, x) => me === HUMAN ? E.aliensAt(st, c, x).length > 0 || E.isAlien(st.cities[c].sp[x].own) : E.humansAt(st, c, x).length > 0;
  // the units in the selection (real units, or a hidden race's vault units as stand-ins)
  function selUnits(st, me, sel) {
    if (me > 0 && st.seats[me].hidden) { const V = vaultOf(me); return V ? V.units.filter(q => q.at === sel.at && (!S.selIds || S.selIds.includes(q.vid))).map(q => ({ id: q.vid, o: me, c: sel.c, at: q.at, k: q.k, hp: q.hp, vault: 1 })) : []; }
    return st.u.filter(u => u.o === me && u.c === sel.c && u.at === sel.at && (!S.selIds || S.selIds.includes(u.id)) && !planned(st, me, u.id));
  }
  function planned(st, me, id) { const d = draftOf(me, 'plan'); if (!d) return false; return me === HUMAN ? d.plan.orders.some(o => o.ids.includes(id)) : d.ch.moves.some(m => m.id === id); }
  function reachFor(st, me, sel) { const us = selUnits(st, me, sel); if (!us.length) return []; const C = E.CITY(st, sel.c), out = []; for (let x = 0; x < C.spaces.length; x++) if (x !== sel.at && us.every(u => E.pathFor(st, u, x))) out.push(x); return out; }

  // ---------- taps ----------
  function onTap(x) {
    const st = S.game, c = S.city, me = S.viewer, w = st.wait;
    hideCard();
    if (S.playing) { S.skip = true; return; }
    if (!w || !seatIsMine(me) || !w.who.includes(me) || w.seal[me] != null || w.opening) return showCard(x);
    if (w.kind === 'place') return me === HUMAN ? tapPlaceHuman(st, c, x) : tapPlaceAlien(st, me, c, x);
    if (w.kind === 'plan') return tapPlan(st, me, c, x);
    showCard(x);
  }
  function tapPlaceHuman(st, c, x) {
    if (!S.placeK) return showCard(x);
    const d = newDraft(HUMAN, 'place'), pool = E.humanPools(st).find(p => p.i === S.placePool); if (!pool) return;
    const used = d.plan.place.filter(q => q[4] === pool.i && q[0] === S.placeK).reduce((n, q) => n + q[3], 0);
    if (used >= (pool.u[S.placeK] || 0)) { S.placeK = null; return refresh(); }
    const q = d.plan.place.find(q => q[0] === S.placeK && q[1] === c && q[2] === x && q[4] === pool.i);
    const trial = JSON.parse(JSON.stringify(d.plan)); if (q) trial.place.find(t => t[0] === S.placeK && t[1] === c && t[2] === x && t[4] === pool.i)[3]++; else trial.place.push([S.placeK, c, x, 1, pool.i]);
    const err = E.placeError(st, HUMAN, trial); if (err) { toast(err, 'bad'); Snd.bad(); return; }
    d.plan = trial; Snd.place();
    if (used + 1 >= (pool.u[S.placeK] || 0)) S.placeK = null;
    refresh();
  }
  function tapPlaceAlien(st, me, c, x) {
    if (st.seats[me].c !== c) return showCard(x);
    const d = newDraft(me, 'place');
    if (S.aMode === 'node') { const i = d.ch.nodeAt.indexOf(x); if (i >= 0) d.ch.nodeAt.splice(i, 1); else if (d.ch.nodeAt.length < R.NET.max && st.cities[c].sp[x].own !== HUMAN && !E.humansAt(st, c, x).length) d.ch.nodeAt.push(x); else toast(`Up to ${R.NET.max} nodes, on spaces the humans don't hold.`); return refresh(); }
    if (S.aMode === 'pen') { const sp = st.cities[c].sp[x]; if (P(st, c, x).kind !== 'big' || sp.own !== me || sp.t !== 'ok') return toast('Wall in a big building you hold.', 'bad'); d.ch.pen = x; S.aMode = null; return refresh(); }
    if (S.aMode === 'spread') { const e = E.spreadError(st, me, x); if (e) return toast(e, 'bad'); d.ch.spread = x; S.aMode = null; return refresh(); }
    if (S.aMode === 'site') { const e = E.siteError(st, me, x); if (e) return toast(e, 'bad'); d.ch.site = x; S.aMode = null; return refresh(); }
    if (S.aMode === 'nest') { const e = E.nestError(st, me, x); if (e) return toast(e, 'bad'); d.ch.nest = x; S.aMode = null; return refresh(); }
    if (S.aMode === 'wire') { const e = E.wireError(st, me, x); if (e) return toast(e, 'bad'); d.ch.wire = x; S.aMode = null; return refresh(); }
    if (S.aMode === 'tap') { const g = E.humansAt(st, c, x).filter(u => R.HIJACK.kinds.includes(u.k)); if (!g.length) return toast('Tap a space with one of their Technicals or Scouts.', 'bad'); if (!E.signalOn(st, c)) return toast('The city is dark: no signal reaches anything.', 'bad'); d.ch.tap = g.sort((a, b) => (b.k === 'h') - (a.k === 'h') || a.id - b.id)[0].id; S.aMode = null; toast('A sleeper: their gear will listen to you. Spring it in a later round, while a shell or a wired block is next to it.'); return refresh(); }
    if (S.aMode === 'pod') { const e = E.podError(st, me, x); if (e) return toast(e, 'bad'); d.ch.pod = x; S.aMode = null; toast('A pod grows there this round: the people you take are held in your nearest pod.'); return refresh(); }
    if (S.aMode === 'wall') {
      // two taps: one end of the road, then the other
      const C = E.CITY(st, c), D = R.races[vaultOf(me).race], room = wallRoom(st, me, D); d.ch.walls = d.ch.walls || [];
      if (S.wallFrom == null || S.wallFrom === x) { if (S.wallFrom === x) { S.wallFrom = null; return refresh(); } if (!C.edges.some((e, i) => (e.a === x || e.b === x) && !E.wallError(st, me, i))) return toast('No road from there can be walled (you must hold the space or stand on it, with no humans there).', 'bad'); S.wallFrom = x; return refresh(); }
      const ei = C.edges.findIndex(e => (e.a === S.wallFrom && e.b === x) || (e.b === S.wallFrom && e.a === x)); S.wallFrom = null;
      if (ei < 0) { toast('Pick a space next to the first one: the wall goes across the road between them.', 'bad'); return refresh(); }
      const j = d.ch.walls.indexOf(ei); if (j >= 0) { d.ch.walls.splice(j, 1); return refresh(); }
      const e = E.wallError(st, me, ei); if (e) { toast(e, 'bad'); return refresh(); }
      if (d.ch.walls.length >= room) { toast(`Your race can build ${room} more wall${room === 1 ? '' : 's'} this round.`, 'bad'); return refresh(); }
      d.ch.walls.push(ei); Snd.build(); if (d.ch.walls.length >= room) S.aMode = null; return refresh();
    }
    if (!S.placeK) return showCard(x);
    if (!E.placeSpots(st, me, c).includes(x)) return toast('Land at a big building or a space you hold, where no humans are.', 'bad');
    const want = landWant(st, me, d), have = d.ch.place.filter(q => q[0] === S.placeK).reduce((n, q) => n + q[2], 0);
    if (have >= (want[S.placeK] || 0)) { S.placeK = null; return refresh(); }
    const q = d.ch.place.find(q => q[0] === S.placeK && q[1] === x); if (q) q[2]++; else d.ch.place.push([S.placeK, x, 1]);
    Snd.place(); if (have + 1 >= (want[S.placeK] || 0)) S.placeK = null; refresh();
  }
  // how many walls this race may still build this round (its own limits; the audit checks them)
  function wallRoom(st, me, D) { const WL = D.walls || R.WALL.race, built = (st.seats[me].wb || []).reduce((n, w) => n + w.n, 0); return Math.max(0, Math.min(WL.round, R.WALL.perRound, WL.war - built)); }
  function landWant(st, me, d) { const card = st.cards.land[me], w = Object.assign({ g: 0, h: 0, f: 0 }, card ? card.u : {}); w.g += d.ch.surge || 0; return w; }
  function tapPlan(st, me, c, x) {
    const mineHere = me === HUMAN ? E.humansAt(st, c, x).filter(u => !planned(st, me, u.id)) : st.seats[me].hidden ? ((vaultOf(me) || { units: [] }).units.filter(q => q.at === x && !planned(st, me, q.vid))) : E.aliensAt(st, c, x).filter(u => u.o === me && !planned(st, me, u.id));
    if (S.sel && S.sel.c === c && S.sel.at !== x) {
      const us = selUnits(st, me, S.sel);
      // an attack: first a compare card (your strength against theirs) with a clear Attack button
      if (me === HUMAN && us.length && us.every(u => E.pathFor(st, u, x)) && E.aliensAt(st, c, x).length) { S.attackAsk = x; Snd.pick(); return showCard(x); }
      if (us.length && us.every(u => E.pathFor(st, u, x))) return addMove(st, me, us, x);
      // some of them can get there: those go, the rest stay picked (trucks and drones move differently from fighters)
      const can = us.filter(u => E.pathFor(st, u, x));
      if (can.length) { const left = us.filter(u => !can.includes(u)); toast(`${H.unitsWords(st, c, left)} can't get to ${P(st, c, x).name.replace(/^The /, 'the ')} (${(whyMove(st, left[0], x) || '').replace(/\.$/, '').toLowerCase()}): they stay. The rest go.`); return addMove(st, me, can, x); }
      if (!mineHere.length) { const u = us[0]; toast(u ? whyMove(st, u, x) : 'Pick your units first.', 'bad'); Snd.bad(); return; }
    }
    if (mineHere.length) { S.sel = { c, at: x }; S.selIds = null; Snd.pick(); return refresh(); }
    S.sel = null; showCard(x); refresh();
  }
  function whyMove(st, u, x) { return (u.o === HUMAN ? H.moveWhy(st, u, x) : null) || `${E.UT(u).name} can't reach ${P(st, u.c, x).name} this round (too far, a cut road, or enemies in the way).`; }
  function addMove(st, me, us, to) {
    const c = S.sel.c;
    if (me === HUMAN) { const d = newDraft(HUMAN, 'plan'); const o = { ids: us.map(u => u.id), to, act: 'move' }; const e = E.orderError(st, HUMAN, o, new Set(d.plan.orders.flatMap(q => q.ids))); if (e) return toast(e, 'bad'); d.plan.orders.push(o); }
    else {
      const d = newDraft(me, 'plan'), D = R.races[vaultOf(me).race], p = P(st, c, to), sp = st.cities[c].sp[to];
      const hiddenHumans = E.humansAt(st, c, to).some(h => E.hiddenNow(st, h)) && !E.humansAt(st, c, to).some(h => !E.hiddenNow(st, h));
      let act = S.aAct || 'move';
      if (act === 'move') { if (hiddenHumans && D.acts.includes('search')) act = 'search'; else if (D.acts.includes('snatch') && p.kind === 'hood' && sp.civ) act = 'snatch'; else if (D.acts.includes('flatten') && ['strong', 'hood'].includes(p.kind) && sp.t === 'ok') act = 'flatten'; else if (D.acts.includes('strip') && st.seats[me].site != null && R.SALVAGE.kinds.includes(p.kind) && R.SALVAGE.from.includes(sp.t)) act = 'strip'; else if (st.seats[me].hidden && ['strong', 'relay'].includes(p.kind) && R.TERRAIN[sp.t].hold) act = 'claim'; }
      for (const u of us) d.ch.moves.push({ id: u.id, to, act });
    }
    S.sel = null; S.selIds = null; Snd.pick(); refresh();
  }

  // ---------- the dock: one step at a time ----------
  // Each step shows one short instruction and one main button. The advisors' cards stack under it; this round's cards
  // are a small stack ("3 new cards"); the radio log is a one-line ticker.
  function renderDock() {
    const st = S.game, hint = $('#hint'), panel = $('#panel'), me = S.viewer, w = st.wait;
    // the tutorial moves on when you press Done (the dock shows "Done. Waiting…" then, not the orders)
    if (S.coach && w && w.seal && w.seal[HUMAN] != null) { if (w.kind === 'place' && S.coach.i === 0) S.coach.i = 1; if (w.kind === 'plan' && S.coach.i <= 3) S.coach.i = 4; }
    // a re-render never throws the player back to the top (Andy, Dec 12: "when i scroll to attack, i lose it")
    const dockEl = panel.closest('.dock'), keepTop = dockEl ? dockEl.scrollTop : 0; requestAnimationFrame(() => { if (dockEl && dockEl.scrollTop !== keepTop) dockEl.scrollTop = Math.min(keepTop, dockEl.scrollHeight); });
    panel.innerHTML = ''; const mr = $('#mainRow'); if (mr) mr.remove(); renderAdvice(); renderAdvisors(); renderTicker();
    const say = (step, txt, cards) => { hint.innerHTML = `<span class="txt"><span class="step">${esc(step)}</span>${txt}</span>`; if (cards) cardStack(st, hint); };
    if (S.playing && S.beat && S.beat.html) { hint.innerHTML = S.beat.hint || ''; panel.innerHTML = S.beat.html; const sk = el('div', 'mainrow skiprow'); const b = el('button', 'btn small', 'Skip ⏭'); b.onclick = () => { S.skip = true; }; sk.appendChild(el('span', 'grow')); sk.appendChild(b); panel.appendChild(sk); return; }
    if (S.playing) { say('Watch', 'Everything happens at once.'); const sk = el('div', 'mainrow skiprow'); const b = el('button', 'btn small', 'Skip ⏭'); b.onclick = () => { S.skip = true; }; sk.appendChild(el('span', 'grow')); sk.appendChild(b); panel.appendChild(sk); return; }
    if (st.phase !== 'play') { say('War over', st.result ? esc(R.LEVELS[st.result.level].name) : ''); const b = el('button', 'btn go', 'See the result'); b.onclick = () => gameOver(true); panel.appendChild(b); return; }
    const kind = w.kind;
    if (!seatIsMine(me)) { say(stepName(kind), waitLine(st), true); return; }
    if (kind === 'answer') { say('Spotting', 'The aliens show what your troops walked into and looked at…', true); return; }
    if (kind === 'audit') { say('The end', 'The aliens open their sealed secrets for the fair-play check…'); return; }
    if (!w.who.includes(me)) { say(stepName(kind), `Nothing to do for you this step. ${waitLine(st)}`, true); return; }
    if (w.seal[me] != null) {
      say(stepName(kind), `Done. ${waitLine(st) || 'Waiting…'}`, true);
      if (!w.opening) { const a = el('div', 'mainrow'); a.appendChild(el('span', 'grow')); const b = el('button', 'btn small ghost', 'Change my plan'); b.onclick = () => unsealDraft(me); a.appendChild(b); panel.appendChild(a); }
      return;
    }
    if (me === HUMAN) return kind === 'place' ? dockPlaceHuman(st, hint, panel) : dockPlanHuman(st, hint, panel);
    return kind === 'place' ? dockPlaceAlien(st, me, hint, panel) : dockPlanAlien(st, me, hint, panel);
  }
  const stepName = k => ({ place: 'Place troops', plan: 'Orders', answer: 'Spotting', audit: 'The end' }[k] || k);
  function waitLine(st) { const w = st.wait; const left = w.who.filter(s => (w.kind === 'answer' || w.kind === 'audit') ? w.open[s] == null : w.opening ? w.open[s] == null : w.seal[s] == null); if (!left.length) return ''; return `<span class="waitline">Waiting for <b>${left.map(s => esc(st.seats[s].name)).join(', ')}</b>${w.opening ? ' to open' : ''}.</span>`; }
  // the 💡 advice line: kept for an alien seat (the human has the advisors instead)
  function renderAdvice() {
    const box = $('#advice'), st = S.game, me = S.viewer;
    const a = me !== HUMAN && seatIsMine(me) && st.wait && st.wait.who.includes(me) && st.wait.seal[me] == null && !S.playing && !advisorList().length ? H.advice(st, me, vaultOf(me)) : null;
    if (!a) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden'); box.innerHTML = '';
    const b = el('button', '', esc(W.plain(a.text, st))); b.onclick = () => { if (a.guide != null) return fieldGuide(a.guide); if (a.c != null) jumpTo(a.c, a.at); };
    box.appendChild(b);
  }
  // ---------- the advisors ----------
  function myDraftUsed() { const d = draftOf(HUMAN, 'plan'); return new Set(d && d.plan ? d.plan.orders.flatMap(o => o.ids) : []); }
  function advisorList() {
    const st0 = S.game, me0 = S.viewer;
    // an alien player: its race's own council (Dec 12, 2026), from its own vault and the public state only
    if (st0 && me0 !== HUMAN && seatIsMine(me0) && st0.wait && st0.wait.who.includes(me0) && st0.wait.seal[me0] == null && !st0.wait.opening && !S.playing && ['place', 'plan'].includes(st0.wait.kind)) { const d = draftOf(me0, st0.wait.kind); return ADV.alienCouncil(st0, me0, vaultOf(me0), { draft: d && d.ch, skip: new Set([...S.advSkip, ...S.advDone]) }); }
    const st = S.game; if (!st || S.viewer !== HUMAN || !seatIsMine(HUMAN) || !st.wait || !st.wait.who.includes(HUMAN) || st.wait.seal[HUMAN] != null || st.wait.opening || S.playing) return [];
    const dp = draftOf(HUMAN, 'place'), picks = S.picks;
    const list = ADV.advise(st, { used: myDraftUsed(), placed: dp && dp.plan ? dp.plan.place : [], only: easyFocus(), picks, skip: new Set([...S.advSkip, ...S.advDone]) });
    return list;
  }
  function renderAdvisors() {
    const box = $('#advisors'); box.innerHTML = '';
    const list = advisorList(); if (!list.length || S.sel) return tourNote(box);   // one thing at a time: while you have troops picked, the advisors wait
    const key = S.game.round + ':' + S.game.wait.kind; if (S.advKey !== key) { S.advKey = key; S.advI = 0; }
    if (S.advI >= list.length) S.advI = 0;
    const a = list[S.advI], T = ADV.member(a.who);
    const card = el('div', 'adv'); card.style.setProperty('--c', T.col);
    card.innerHTML = `<div class="face">${ADV.faceOf(a.who)}</div><div><p class="who">${esc(T.name)}<i>${esc(T.role)}</i>${a.sure && a.sure !== 'sure' ? `<span class="sure">${esc(a.sure)}</span>` : ''}</p><p class="say">${esc(a.text)}</p><p class="why"><b>${esc(a.whyLabel || 'Why')}:</b> ${esc(a.why)}</p>${a.more ? `<details class="advmore"${S.advMore === a.id ? ' open' : ''}><summary>What each outcome tells you</summary><p>${esc(a.more)}</p></details>` : ''}</div>`;
    { const dm = card.querySelector('.advmore'); if (dm) dm.ontoggle = () => { S.advMore = dm.open ? a.id : null; }; }
    const row = el('div', 'row');
    if (a.act) { const d = el('button', 'btn go small', 'Do it'); d.id = 'advDo'; d.onclick = () => doAdvice(a); row.appendChild(d); }
    if (a.c != null) { const m = el('button', 'btn small', 'Show me'); m.onclick = () => jumpTo(a.c, a.at); row.appendChild(m); }
    const n = el('button', 'btn small ghost', 'Not now'); n.onclick = () => { S.advSkip.add(a.id); refresh(); }; row.appendChild(n);
    // the reason always shows, in one plain line (Andy, Dec 12 2026: "I'm doing what they say because I don't know what
    // else to do"): an advisor suggests and says why; the player chooses, between ideas or their own orders
    card.classList.add('showWhy');
    if (list.length > 1) { const nx = el('button', 'btn small ghost nav', `Idea ${S.advI + 1} of ${list.length} ▸`); nx.setAttribute('aria-label', 'Another idea'); nx.onclick = () => { S.advI = (S.advI + 1) % list.length; refresh(); }; row.appendChild(nx); }
    card.appendChild(row); box.appendChild(card);
    learnTip('ui:advisors');
  }
  // the tour's "Your advisors" step when no advisor has an idea (round 1 with no new troops to place, about 1 war in 4;
  // or the tour replayed while you wait): the panel is shown anyway, saying what they will do and when, so the step
  // never points at nothing. Words on the screen only: the war is not touched.
  function tourNote(box) {
    const old = box.querySelector('.tournote'); if (old) old.remove();
    if (!S.tour || !S.game || H.TOUR[S.tour.i].at !== '#advisors' || box.querySelector('.adv')) return;
    const w = S.game.wait, none = S.viewer === HUMAN && w && w.kind === 'place' && w.seal[HUMAN] == null && !advisorList().length;
    const n = el('div', 'adv tournote', `<p class="who">Your advisors</p><p class="say">${none ? 'No new troops this round, so they have nothing to suggest yet. Their first ideas come with your orders, right after you press Done.' : 'Nothing to suggest right now. Their ideas show here when you have troops to place or orders to give.'}</p>`);
    n.style.display = 'block'; n.style.setProperty('--c', 'var(--amber2)'); box.appendChild(n);
  }
  // "Do it": set the suggestion up (an order, a placement, Field Guide picks, a Share intel) and jump the map there;
  // the player still presses Done
  function doAdvice(a) {
    // a field scientist's test: remember it, so the clue toast can say when it worked
    if (a.test) { S.labTests = (S.labTests || []).filter(t => t.r >= S.game.round - 1); S.labTests.push(Object.assign({ r: S.game.round }, a.test)); }
    const st = S.game, x = a.act; if (!x) return false;
    if (x.t === 'order') {
      const d = newDraft(HUMAN, 'plan'), used = new Set(d.plan.orders.flatMap(o => o.ids)), e = E.orderError(st, HUMAN, x.o, used);
      if (e) { toast(e, 'bad'); S.advSkip.add(a.id); refresh(); return false; }
      d.plan.orders.push(JSON.parse(JSON.stringify(x.o))); keepDrafts();
    } else if (x.t === 'place') {
      const d = newDraft(HUMAN, 'place'), trial = JSON.parse(JSON.stringify(d.plan));
      for (const q of x.list) { const m = trial.place.find(t => t[0] === q[0] && t[1] === q[1] && t[2] === q[2] && t[4] === q[4]); if (m) m[3] += q[3]; else trial.place.push(q.slice()); }
      const e = E.placeError(st, HUMAN, trial); if (e) { toast(e, 'bad'); S.advSkip.add(a.id); refresh(); return false; }
      d.plan = trial; S.placeK = null;
    } else if (x.t === 'alien') {   // an alien council's suggestion: into this seat's draft choices
      const me = S.viewer, d = newDraft(me, st.wait.kind); d.ch = ADV.applyAlien(d.ch, x); keepDrafts();
    } else if (x.t === 'picks' || x.t === 'share') {
      Object.assign(picksOf(x.c, x.s), x.picks); savePicks();
      if (x.t === 'share') { const d = draftOf(HUMAN, 'plan'); const on = d && d.plan && (d.plan.share || []).some(q => q.c === x.c); if (!on) toggleShare(x.c, x.s); }
    }
    S.advDone.add(a.id); Snd.pick();
    if (x.t === 'share') toast('Share intel is set up. Press Done when you are ready.', 'good');
    if (x.t === 'picks') { fieldGuide(x.c); return true; }
    jumpTo(a.c, a.at, false); return true;
  }
  // this round's cards: a small stack; tap to read them one at a time
  function cardList(st) {
    const out = []; if (!st.cards) return out;
    for (const g of st.cards.guer) {
      const def = R.GUERRILLA.find(x => x.id === g.id) || {}, kind = { rally: ['Reinforcements', 'reinforcements'], city: ['Pop-up: you pick the spot', 'popup'], zone: ['Pop-up: a set spot', 'popup'], roll: ['Pop-up: dice pick the spot', 'diceCard'], tactic: ['Tactic', 'tactic'] }[g.kind] || [g.kind, null];
      const where = g.c != null ? (g.at != null ? `${cityName(g.c)}: ${P(st, g.c, g.at).name}` : cityName(g.c)) : g.kind === 'rally' ? 'Any city whose radio tower you hold' : '';
      out.push({ cls: '', c: g.c, at: g.at, kind: kind[0], term: kind[1], name: g.kind === 'rally' && g.id === 'rally' ? 'Reinforcements' : g.name, units: unitsText(g.u), where, dice: g.dice, line: W.plain(def.line || '', st) });
    }
    for (const ev of st.cards.ev) if (ev) { const def = R.EVENTS.find(e => e.id === ev.id) || {}; out.push({ cls: 'ev ' + (ev.good === true ? 'good' : ev.good === false ? 'bad' : ''), c: ev.c, at: ev.at, kind: `City event: ${E.CITY(st, ev.c).name}`, name: ev.name, units: '', where: ev.at != null ? P(st, ev.c, ev.at).name : 'The whole city', dice: ev.dice, line: def.line || '' }); }
    for (const s in st.cards.land) { const L = st.cards.land[s], c = st.seats[s].c; out.push({ cls: 'land', c, s: +s, kind: `Aliens land: ${E.CITY(st, c).name}`, name: L.name, units: unitsText(L.u, true), where: '', line: L.disguise ? '🎭 With a disguise: they show no marks this round.' : 'They land in secret at their big buildings or ground they hold.' }); }
    // what each card means for the one looking: its tag (your move, or plays itself), when, and whom it helps
    const F = H.cardFacts(st, S.viewer); out.forEach((q, i) => Object.assign(q, F[i] || {}));
    return out;
  }
  function cardStack(st, hint) {
    const list = cardList(st); if (!list.length) return;
    const seen = S.cardsSeen[st.round];
    const b = el('button', seen ? 'seen' : '', seen ? `🂠 ${list.length} cards` : `🂠 ${list.length} new<br>cards`); b.id = 'cardStack'; b.setAttribute('aria-label', `${list.length} cards this round${seen ? '' : ', new'}`);
    b.onclick = () => seen ? roundList() : cardReader(0); hint.appendChild(b);
  }
  function cardReader(i) {
    const st = S.game, list = cardList(st); if (!list.length) return; S.cardsSeen[st.round] = true;
    const q = list[i];
    S.cardLit = q.c != null && q.at != null ? { c: q.c, at: q.at } : null; if (S.cardLit && S.cardLit.c !== S.city && !S.sel) { S.city = q.c; hideCard(); }
    const changed = H.cardChanged(st, q.c, q.at, q.name);
    const facts = `<div class="cfacts"><span class="ctag ${q.yours ? 'yours' : 'auto'}">${esc(q.tag || '')}</span><span><b>When:</b> ${esc(q.when || '')}</span><span><b>${/^Hurts/.test(q.helps || '') ? '⚠' : '✓'}</b> ${esc(q.helps || '')}</span>${q.at != null ? `<span>📍 Lit on the map: ${esc(P(st, q.c, q.at).name)}${q.c !== S.city ? ` (${esc(cityName(q.c))})` : ''}</span>` : ''}${changed.length ? `<span class="cchg"><b>What it changed:</b> ${changed.map(esc).join(' ')}</span>` : ''}</div>`;
    const o = overlay(`<div class="sheet reader">${facts}<div class="pcard ${q.cls}"><span class="kind">${q.term ? `<span class="term" data-term="${q.term}">${esc(q.kind)}</span>` : esc(q.kind)}</span><b>${esc(q.name)}</b>${q.units}${q.where ? `<span class="where">${q.dice ? `<span class="roll">🎲 ${q.dice[0]} and ${q.dice[1]} →</span> ` : ''}${esc(q.where)}</span>` : ''}<span>${esc(q.line)}</span></div><div class="count">Card ${i + 1} of ${list.length}</div><div class="ends"><button class="btn" id="crAll">This round</button>${q.c != null ? '<button class="btn" id="crShow">Show me</button>' : ''}${i + 1 < list.length ? '<button class="btn go" id="crNext">Next card</button>' : '<button class="btn go" data-close>Got it</button>'}</div></div>`, 'readerov'); o.addEventListener('click', e => { if (e.target === o) { closeOverlay(o); S.cardLit = null; refresh(); } });
    const n = o.querySelector('#crNext'); if (n) n.onclick = () => { closeOverlay(o); cardReader(i + 1); };
    const sh = o.querySelector('#crShow'); if (sh) sh.onclick = () => { closeOverlay(o); S.cardLit = null; jumpTo(q.c, q.at); };
    o.querySelector('#crAll').onclick = () => { closeOverlay(o); roundList(); };
    o.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { S.cardLit = null; refresh(); }));
    refresh();
  }
  // "This round": every card dealt, what it is for you and when; played ones say what they changed. Tap one to open it
  function roundList() {
    const st = S.game, list = cardList(st); if (!list.length) return; S.cardsSeen[st.round] = true; S.cardLit = null;
    const rows = list.map((q, i) => { const ch = H.cardChanged(st, q.c, q.at, q.name); return `<button class="rrow ${q.yours ? 'yours' : ''}" data-ci="${i}" title="${esc((q.helps || '') + ' ' + (q.when || ''))}"><b>${esc(q.name)}</b><span class="ctag ${q.yours ? 'yours' : 'auto'}">${esc(q.tag || '')}</span><span>${esc(q.when || '')}${q.where ? ` · ${esc(q.where)}` : ''}</span>${ch.length ? `<span class="cchg">Played: ${esc(ch[0])}</span>` : ''}</button>`; }).join('');
    const o = overlay(`<div class="sheet roundlist"><h2>This round: ${list.length} cards</h2><p class="smallp">Only the cards marked <b>Your move</b> need you. The rest play themselves. Tap a card to see what it does.</p>${rows}<div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
    o.querySelectorAll('[data-ci]').forEach(b => b.onclick = () => { closeOverlay(o); cardReader(+b.dataset.ci); });
  }
  function unitsText(u, alien) { const parts = []; for (const k of ['g', 'h', 'f']) if (u && u[k]) parts.push(`${u[k]} ${(alien ? R.UNIT.alien : R.UNIT.human)[k][u[k] > 1 ? 'name' : 'one'].toLowerCase()}`); return parts.length ? `<span>${parts.join(', ')}</span>` : ''; }
  // the main row: the Field Guide and More on the left, the one main button (Done) on the right
  function doneRow(panel, s, ok, extra) {
    const a = el('div', 'mainrow');
    if (s === HUMAN) { const nc = Object.keys(S.newClues || {}).length; const g = el('button', 'btn small' + (nc ? ' newclue' : ''), nc ? `📖 Guide 🔎${nc}` : '📖 Guide'); g.id = 'guideBtn'; g.setAttribute('aria-label', 'Field Guide'); g.onclick = () => fieldGuide(S.city); a.appendChild(g); }
    const more = el('button', 'btn small ghost', 'More ▾'); more.onclick = () => moreSheet(s, extra || []); a.appendChild(more);
    a.appendChild(el('span', 'grow'));
    const d = el('button', 'btn go', 'Done'); d.id = 'doneBtn'; d.onclick = () => sealDraft(s); if (!ok) d.setAttribute('aria-disabled', 'true'); a.appendChild(d);
    // the main row stays at the bottom of the dock, always in view (the rest scrolls above it)
    a.id = 'mainRow'; $('.dock').appendChild(a);
  }
  // More: the orders and options a new player rarely needs, one tap away
  function moreSheet(s, extra) {
    const o = sheet(`<h2>More</h2><div class="wide" id="mWide"></div><div class="ends"><button class="btn go" data-close>Back</button></div>`), box = o.querySelector('#mWide');
    const add = (label, fn) => { const b = el('button', '', label); b.onclick = () => { closeOverlay(o); fn(); }; box.appendChild(b); };
    add('🤖 Auto: let the bot fill in this step', () => autoDraft(s));
    for (const x of extra) add(x.label, x.fn);
    add('📖 Glossary: what the words mean', () => glossary());
  }
  function dockPlaceHuman(st, hint, panel) {
    const d = newDraft(HUMAN, 'place'), ez = easyFocus(), pools = E.humanPools(st).filter(p => ez == null || p.kind !== 'city' || p.c === ez);
    const left = pools.some(pool => ['g', 'h', 'f'].some(k => (pool.u[k] || 0) > d.plan.place.filter(q => q[4] === pool.i && q[0] === k).reduce((m, q) => m + q[3], 0)));
    const none = !left && !d.plan.place.length;   // nothing to place this round: the tutorial's first line says so, and what to press
    const coachTxt = (left || none) && !S.placeK ? coachLine(st, none) : null;
    hint.innerHTML = `<span class="txt"><span class="step">Place troops</span>${coachTxt || (!pools.length ? 'No new troops this round. Press <b>Done</b>.' : S.placeK ? 'Now tap a <b>green</b> space on the map.' : left ? 'Tap a troop below, then a <b>green</b> space. Then <b>Done</b>.' : 'All placed. Press <b>Done</b>.')}</span>`; if (coachTxt) coachSkip(hint); cardStack(st, hint);
    for (const pool of pools) {
      const g = st.cards.guer[pool.i], label = g.kind === 'rally' ? (g.id === 'rally' ? 'Reinforcements' : g.name) : g.name;
      if (!['g', 'h', 'f'].some(k => (pool.u[k] || 0) > d.plan.place.filter(q => q[4] === pool.i && q[0] === k).reduce((m, q) => m + q[3], 0))) continue;
      const row = el('div', 'pool', `<span class="nm">${esc(label)}${pool.kind === 'city' ? ' · ' + esc(cityName(pool.c)) : ''}</span>`);
      for (const k of ['g', 'h', 'f']) { const n = pool.u[k] || 0; if (!n) continue; const used = d.plan.place.filter(q => q[4] === pool.i && q[0] === k).reduce((m, q) => m + q[3], 0); if (used >= n) continue; const b = el('button', 'uchip', A.human(k) + `${n - used}<small style="font-size:12px;opacity:.75;margin-left:3px">${esc(R.UNIT.human[k][n - used === 1 ? 'one' : 'name'].toLowerCase())}</small>`); b.setAttribute('aria-pressed', S.placeK === k && S.placePool === pool.i); b.setAttribute('aria-label', `${R.UNIT.human[k].name}: ${n - used} left`); b.disabled = used >= n; b.onclick = () => { S.placeK = S.placeK === k && S.placePool === pool.i ? null : k; S.placePool = pool.i; if (pool.kind === 'city') S.city = pool.c; else if (ez != null) S.city = ez; refresh(); }; row.appendChild(b); }
      panel.appendChild(row);
    }
    if (d.plan.place.length) { const l = el('div', 'olist'); d.plan.place.forEach((q, i) => { const r = el('div', '', `<span>${q[3]} ${R.UNIT.human[q[0]][q[3] > 1 ? 'name' : 'one'].toLowerCase()} → ${esc(P(st, q[1], q[2]).name)}${q[1] !== S.city ? `, ${esc(cityName(q[1]))}` : ''}</span>`); const x = el('button', '', '✕'); x.setAttribute('aria-label', 'Undo'); x.onclick = () => { d.plan.place.splice(i, 1); refresh(); }; r.appendChild(x); l.appendChild(r); }); panel.appendChild(l); }
    doneRow(panel, HUMAN, true);
  }
  // an order in plain words
  function orderText(st, o) {
    const u = st.u.find(q => q.id === o.ids[0]); if (!u) return '';
    const by = {}; for (const id of o.ids) { const q = st.u.find(z => z.id === id); if (q) by[q.k] = (by[q.k] || 0) + 1; }
    const what = ['g', 'h', 'f'].filter(k => by[k]).map(k => `${by[k]} ${R.UNIT.human[k][by[k] > 1 ? 'name' : 'one'].toLowerCase()}`).join(' and '), from = P(st, u.c, u.at).name;
    if (o.act === 'move') return `${what}: ${from} → ${P(st, u.c, o.to).name}`;
    if (o.act === 'hwy') return `${what} at ${from} → ${cityName(o.to)} (arrive next round)`;
    if (o.act === 'dark') return `${E.CITY(st, u.c).name} ${st.cities[u.c].dark ? 'lights up again' : 'goes dark'}`;
    if (o.act === 'breach') return `${what} at ${from}: knock down the wall toward ${P(st, u.c, o.to).name}`;
    return `${what} at ${from}: ${({ dig: 'dig in', barricade: 'barricade', rig: 'rig to blow', collapse: 'collapse the tunnels', blow: 'blow it up', summit: 'call a summit', survivors: 'search for survivors' })[o.act] || o.act}`;
  }
  function dockPlanHuman(st, hint, panel) {
    const d = newDraft(HUMAN, 'plan'), c = S.city, ez = easyFocus();
    const partner = ez != null && c !== ez && st.cities[c].status === 'fight';
    const coachTxt = coachLine(st);
    hint.innerHTML = `<span class="txt"><span class="step">Orders</span>${coachTxt || (partner ? `Your partner runs ${esc(cityName(c))}. Tap <b>${esc(cityName(ez))}</b> up top to give your orders.` : S.sel ? (E.tightOn(st) && S.viewer === HUMAN ? '<b>Bright</b>: they can go there (<b style="color:#ff8a7a">red</b> = a fight). <b>✋</b>: they stop there, next to aliens. <b>2 moves</b>: a tunnel or bridge. Dashed: only some can. Dimmed: tap to see why.' : '<b>Bright</b>: they can go there this round (<b style="color:#ff8a7a">red</b> = a fight). Dashed: only some of them can. Dimmed: out of reach, tap to see why.') : 'Tap your troops on the map, then where they go. Then <b>Done</b>.')}</span>`; if (coachTxt) coachSkip(hint); cardStack(st, hint);
    if (S.sel) {
      const us = selUnits(st, HUMAN, S.sel), all = st.u.filter(u => u.o === HUMAN && u.c === S.sel.c && u.at === S.sel.at && !planned(st, HUMAN, u.id));
      // what is picked, how strong it is and how far it goes
      if (us.length) { const mv = Math.min(...us.map(u => E.UT(u).mv)), str = H.groupStrength(st, us, S.sel.at, null).n; const info = el('div', 'selinfo', `<span><b>${esc(H.unitsWords(st, S.sel.c, us))}</b> · strength ⚔${str} · move ${mv} a round</span>`); const ib = el('button', 'btn small ghost', 'ℹ Units'); ib.onclick = () => unitSheet(S.sel.c, S.sel.at, us); info.appendChild(ib); panel.appendChild(info); }
      // searching for survivors, when it can be done here: said plainly, as the main thing to do
      { const so = { ids: us.filter(u => R.WITNESS.search.kinds.includes(u.k)).map(u => u.id), act: 'survivors' }; if (so.ids.length && !E.orderError(st, HUMAN, so, new Set(d.plan.orders.flatMap(q => q.ids)))) { const box = el('div', 'survbox', `<p><b>🔎 People may be hiding in this rubble.</b> Your troops here can look for them: whoever you find may have seen the aliens up close, a clue for the Field Guide. ${esc(H.SURVIVORS.risk)}</p>`); const b = el('button', 'btn go small', '🔎 Search for survivors'); b.id = 'survBtn'; b.onclick = () => { d.plan.orders.push(so); S.sel = null; S.selIds = null; Snd.pick(); toast(`Your troops at ${P(st, c, so.ids.length ? st.u.find(u => u.id === so.ids[0]).at : 0).name} will search for survivors this round.`, 'good'); refresh(); }; box.appendChild(b); panel.appendChild(box); } }
      const row = el('div', 'acts');
      for (const k of ['g', 'h', 'f']) { const of = all.filter(u => u.k === k); if (!of.length) continue; const on = us.filter(u => u.k === k).length; const b = el('button', 'uchip', A.human(k) + `${on}/${of.length}`); b.setAttribute('aria-pressed', on > 0); b.setAttribute('aria-label', `${R.UNIT.human[k].name}: ${on} of ${of.length} picked`); b.onclick = () => { const ids = new Set((S.selIds || all.map(u => u.id))); const cur = of.filter(u => ids.has(u.id)); if (cur.length === of.length) of.forEach(u => ids.delete(u.id)); else if (cur.length === 0) ids.add(of[0].id); else { const nx = of.find(u => !ids.has(u.id)); if (nx) ids.add(nx.id); } S.selIds = [...ids]; refresh(); }; row.appendChild(b); }
      panel.appendChild(row);
      const acts = el('div', 'acts');
      const order = (label, act, extra, title) => { const o = Object.assign({ ids: us.map(u => u.id), act }, extra || {}); const e = us.length ? E.orderError(st, HUMAN, o, new Set(d.plan.orders.flatMap(q => q.ids))) : 'Pick units first.'; if (e && !['dig'].includes(act)) return; const b = el('button', 'btn small', label); if (title) b.title = title; if (e) { b.setAttribute('aria-disabled', 'true'); b.onclick = () => { toast(e, 'bad'); Snd.bad(); }; } else b.onclick = () => { d.plan.orders.push(o); S.sel = null; S.selIds = null; Snd.pick(); refresh(); }; acts.appendChild(b); };
      order('🛡 Dig in', 'dig', null, 'Stay and defend one better this round');
      order('🚧 Barricade', 'barricade', null, 'Fighters: 3 rounds of better defence; aliens must stop here');
      order('💣 Rig to blow', 'rig', null, 'Fighters: the space blows when aliens walk in');
      if (P(st, S.sel.c, S.sel.at).kind === 'under') order('Collapse tunnels', 'collapse', null, 'Fighters: bring the tunnels down');
      if (['relay', 'gate'].includes(P(st, S.sel.c, S.sel.at).kind)) order('💥 Blow it up', 'blow', null, 'Nobody uses it again');
      { const Cw = E.CITY(st, S.sel.c); Cw.edges.forEach((e, i) => { if ((e.a !== S.sel.at && e.b !== S.sel.at) || !E.isAlien(st.cities[S.sel.c].wall[i])) return; const y = e.a === S.sel.at ? e.b : e.a; order(`🔨 Knock down wall → ${W.label(P(st, S.sel.c, y).name)}`, 'breach', { to: y }, `Knock down the wall on the road to ${P(st, S.sel.c, y).name}: 2 fighters or a technical; the rubble may hurt one. It may enrage them.`); }); }
      for (const L of st.lines) { if (L.a !== S.sel.c && L.b !== S.sel.c) continue; if (E.CITY(st, S.sel.c).gw[L.t] !== S.sel.at) continue; const to = L.a === S.sel.c ? L.b : L.a; order(`${L.t === 'hwy' ? '🛣' : '🚆'} To ${cityName(to)}`, 'hwy', { to }, 'Arrive next round'); }
      if (us.length === 1 && us[0].k === 'g') order('🤝 Call a summit', 'summit', null, 'Every connected city shares its Field Guide');
      const x = el('button', 'btn small ghost', 'Cancel'); x.onclick = () => { S.sel = null; S.selIds = null; refresh(); }; acts.appendChild(x);
      panel.appendChild(acts);
    }
    if (d.plan.orders.length || (d.plan.share || []).length) {
      const l = el('div', 'olist');
      d.plan.orders.forEach((o, i) => { const u = st.u.find(q => q.id === o.ids[0]); const r = el('div', '', `<span>${esc(orderText(st, o))}${u && u.c !== c ? ` <small>(${esc(cityName(u.c))})</small>` : ''}</span>`); const xb = el('button', '', '✕'); xb.setAttribute('aria-label', 'Remove order'); xb.onclick = () => { d.plan.orders.splice(i, 1); refresh(); }; r.appendChild(xb); l.appendChild(r); });
      (d.plan.share || []).forEach((k, i) => { const r = el('div', '', `<span>📡 Share intel about the ${esc(E.markWho(st, k.s))} in ${esc(cityName(k.c))}: ${Object.keys(k.picks).length} guess${Object.keys(k.picks).length > 1 ? 'es' : ''} (troops there hold still)</span>`); const xb = el('button', '', '✕'); xb.setAttribute('aria-label', 'Cancel Share intel'); xb.onclick = () => { d.plan.share.splice(i, 1); if (!d.plan.share.length) delete d.plan.share; keepDrafts(); refresh(); }; r.appendChild(xb); l.appendChild(r); });
      panel.appendChild(l);
    }
    for (const wv of H.planWarnings(st, d.plan)) panel.appendChild(el('div', 'warnline' + (wv.bad ? ' bad' : ' good'), esc(W.plain(wv.text, st))));
    // likely attacks this round, from what you can see: where alien groups can reach your troops
    if (!S.sel && !partner && st.cities[c].status === 'fight') { const ab = $('#advisors'), list = H.threats(st, c, d.plan).slice(0, 2); for (const t of list.reverse()) { const r = el('button', 'warnline bad threat', `${esc(t.text)} <u>Show</u>`); r.onclick = () => jumpTo(c, t.at); ab.insertBefore(r, ab.firstChild); } }
    // going dark: a city order (one unit carries the word), under More
    const extra = [];
    if (st.cities[c].status === 'fight' && !partner) {
      const cs = st.cities[c], di = d.plan.orders.findIndex(o => o.act === 'dark' && (st.u.find(q => q.id === o.ids[0]) || {}).c === c);
      extra.push({ label: di >= 0 ? (cs.dark ? `✓ Lighting up ${cityName(c)} (tap to cancel)` : `✓ ${cityName(c)} goes dark (tap to cancel)`) : cs.dark ? `💡 Light up ${cityName(c)}: radios back on` : `🌑 Go dark in ${cityName(c)}: radios off, no hijacks`, fn: () => { if (di >= 0) { d.plan.orders.splice(di, 1); return refresh(); } const u = st.u.find(q => q.o === HUMAN && q.c === c && !planned(st, HUMAN, q.id)); if (!u) return toast('Keep one unit free in this city to carry the word.', 'bad'); d.plan.orders.push({ ids: [u.id], act: 'dark' }); Snd.radio(); refresh(); } });
    }
    doneRow(panel, HUMAN, true, extra);
  }
  function dockPlaceAlien(st, me, hint, panel) {
    const V = vaultOf(me); if (!V) { hint.innerHTML = 'Your race\'s secrets aren\'t on this device.'; return; }
    const D = R.races[V.race], d = newDraft(me, 'place'), c = st.seats[me].c, want = landWant(st, me, d);
    if (S.city !== c) S.city = c;
    hint.innerHTML = `<span class="txt"><span class="step">Place</span> You are <b>${esc(D.name)}</b>${D.hidden ? ' (your units are hidden: only you see them)' : ''}. ${st.round === 1 ? 'Plant 1 to 3 link nodes in secret, then ' : ''}land your units at big buildings or spaces you hold.</span>`;
    const row = el('div', 'pool', `<span class="nm">Landing</span>`);
    for (const k of ['g', 'h', 'f']) { const n = want[k] || 0; if (!n) continue; const used = d.ch.place.filter(q => q[0] === k).reduce((m, q) => m + q[2], 0); const L = looks(st, c, me); const b = el('button', 'uchip', A.alien(k, { sig: L.sig, mk: L.mk[k], col: L.col, race: L.race, raceCol: L.raceCol, glow: L.glow }) + `${n - used}`); b.setAttribute('aria-pressed', S.placeK === k); b.setAttribute('aria-label', `${D.units[k].name}: ${n - used} left`); b.disabled = used >= n; b.onclick = () => { S.placeK = S.placeK === k ? null : k; S.aMode = null; refresh(); }; row.appendChild(b); }
    panel.appendChild(row);
    const acts = el('div', 'acts');
    const mode = (label, m) => { const b = el('button', 'btn small', label); b.setAttribute('aria-pressed', S.aMode === m); b.onclick = () => { S.aMode = S.aMode === m ? null : m; S.wallFrom = null; S.placeK = null; refresh(); }; acts.appendChild(b); };
    if (st.round === 1) mode(`Nodes ${d.ch.nodeAt.length}/${R.NET.max}`, 'node');
    if (D.acts.includes('pen')) mode(d.ch.pen != null ? `Pen: ${W.label(P(st, c, d.ch.pen).name)}` : 'Build a pen', 'pen');
    if (D.acts.includes('spread')) mode(d.ch.spread != null ? `Spread: ${W.label(P(st, c, d.ch.spread).name)}` : 'Spread growth', 'spread');
    if (D.acts.includes('strip') && st.seats[me].site == null) mode(d.ch.site != null ? `Build site: ${W.label(P(st, c, d.ch.site).name)}` : 'Lay the build site', 'site');
    if (D.acts.includes('nest')) mode(d.ch.nest != null ? `Nest: ${W.label(P(st, c, d.ch.nest).name)}` : 'Grow a nest', 'nest');
    if (D.acts.includes('wire')) mode(d.ch.wire != null ? `Wire: ${W.label(P(st, c, d.ch.wire).name)}` : 'Wire a block', 'wire');
    if (D.acts.includes('pod')) mode(d.ch.pod != null ? `Pod: ${W.label(P(st, c, d.ch.pod).name)}` : `Grow a pod (${E.podsOf(st, me).length}/${R.POD.max})`, 'pod');
    { const room = wallRoom(st, me, D); if (room) mode(`🧱 Walls ${(d.ch.walls || []).length}/${room}${S.aMode === 'wall' && S.wallFrom != null ? ': tap the other end' : ''}`, 'wall'); }
    if (D.acts.includes('hijack') && st.taps) { const u = d.ch.tap != null ? st.u.find(q => q.id === d.ch.tap) : null; mode(u ? `Sleeper: ${R.UNIT.human[u.k].one} at ${W.label(P(st, c, u.at).name)}` : 'Reach their gear', 'tap'); }
    if (D.acts.includes('listen') && st.heard[me] === st.round - 1) { const b = el('button', 'btn small', '🎧 Whisper'); b.setAttribute('aria-pressed', !!d.ch.whisper); b.title = 'You overheard their radio: plant one false sighting in their Field Guide'; b.onclick = () => { if (d.ch.whisper) delete d.ch.whisper; else { const k2 = E.knowledge(st, c, me), fs = st.seats[me].fields.filter(f => f !== 'marks' && f !== 'motive' && k2.ver[f] == null); if (fs.length) { const f = fs[0]; d.ch.whisper = { f, v: V.vals[f] }; } } refresh(); }; acts.appendChild(b); }
    if (D.acts.includes('turn')) { const t = st.cities[c].sp.map((s, x) => x).filter(x => st.cities[c].sp[x].po === me && st.cities[c].sp[x].pris >= 2); if (t.length) { const b = el('button', 'btn small', `Turn prisoners (${t.length})`); b.setAttribute('aria-pressed', !!(d.ch.turn && d.ch.turn.length)); b.onclick = () => { d.ch.turn = d.ch.turn && d.ch.turn.length ? [] : t; refresh(); }; acts.appendChild(b); } }
    const sMax = B.surgeNow(st, me, D); if (sMax) { const b = el('button', 'btn small', `Extra landings: ${d.ch.surge || 0}/${sMax}`); b.title = `Supplies left: ${B.supplyLeft(st, me, D)}`; b.onclick = () => { d.ch.surge = ((d.ch.surge || 0) + 1) % (sMax + 1); d.ch.place = []; refresh(); }; acts.appendChild(b); }
    if ((st.cards.land[me] || {}).disguise) { const b = el('button', 'btn small', '🎭 Disguise'); b.setAttribute('aria-pressed', !!d.ch.disguise); b.title = 'Your units show no marks this round'; b.onclick = () => { d.ch.disguise = !d.ch.disguise; refresh(); }; acts.appendChild(b); }
    panel.appendChild(acts);
    const k = E.knowledge(st, c, me); panel.appendChild(el('div', 'waitline', `The humans here have verified <b>${k.count} of your ${k.total}</b> traits${k.full ? ': you are fully known' : k.unlocked ? ': their counters work' : ''}. Your meter: <b>${E.progressOf(st, me, vaultOf(me).vals.motive)}%</b>.${(st.trig[me] || {})[vaultOf(me).vals.reward] ? ' ⭐ Your reward fired last round: you gain a bonus.' : ''}${V.vals.provoked && ((st.ptrig || {})[me] || {})[V.vals.provoked] ? ' 😠 You were provoked last round: you are enraged.' : E.enraged(st, me) ? ' 😠 Still enraged.' : ''}${D.motive.goal.type === 'enclose' ? ` 🧱 Walls around their tower and gateways: ${E.ringWalls(st, me)} / ${E.wallNeed(st, c)}.` : ''}${(st.caps || []).some(k => k.s === me) ? ` 🍇 Held: ${(st.caps || []).filter(k => k.s === me).reduce((n, k) => n + k.n, 0)}; shipped off: ${st.seats[me].shipped || 0} / ${E.goalN(st, 'shipped')}.` : ''}`));
    const placed = Object.keys(want).every(k2 => d.ch.place.filter(q => q[0] === k2).reduce((m, q) => m + q[2], 0) === (want[k2] || 0));
    doneRow(panel, me, placed && (st.round > 1 || d.ch.nodeAt.length >= 1));
  }
  function dockPlanAlien(st, me, hint, panel) {
    const V = vaultOf(me); if (!V) { hint.innerHTML = 'Your race\'s secrets aren\'t on this device.'; return; }
    const D = R.races[V.race], d = newDraft(me, 'plan'), c = st.seats[me].c;
    if (S.city !== c && !S.sel) S.city = c;
    hint.innerHTML = `<span class="txt"><span class="step">Plan</span> ${S.sel ? 'Tap where they go. The order: ' + esc(S.aAct || 'move (or your race\'s act there)') + '.' : `Tap your units, then where they go. ${D.hidden ? 'Only strikes show: the rest move unseen.' : ''}`}</span>`;
    const acts = el('div', 'acts');
    const pickAct = (label, a) => { const b = el('button', 'btn small', label); b.setAttribute('aria-pressed', (S.aAct || 'move') === a); b.onclick = () => { S.aAct = a; refresh(); }; acts.appendChild(b); };
    pickAct('Move / attack', 'move');
    for (const a of ['snatch', 'flatten', 'strip']) if (D.acts.includes(a)) pickAct(R.ACTS[a].name, a);
    if (D.acts.includes('search')) pickAct('Search', 'search');
    if (D.hidden) pickAct('Claim', 'claim');
    if (S.sel) {
      const us = selUnits(st, me, S.sel);
      const one = (label, act, to) => { const b = el('button', 'btn small', label); b.onclick = () => { for (const u of us) d.ch.moves.push({ id: u.id, to: to == null ? u.at : to, act }); S.sel = null; refresh(); }; acts.appendChild(b); };
      if (!D.hidden) { one('Dig in', 'dig'); if (['relay', 'gate'].includes(P(st, c, S.sel.at).kind)) one('Blow up', 'blow'); if (D.acts.includes('crater')) for (const y of E.adjAll(st, c, S.sel.at)) { const ei = E.CITY(st, c).edges.findIndex(e => e.t !== 'tunnel' && ((e.a === S.sel.at && e.b === y) || (e.b === S.sel.at && e.a === y))); if (ei >= 0 && !st.cities[c].cut[ei]) { const b = el('button', 'btn small', `Crater road → ${W.label(P(st, c, y).name)}`); b.onclick = () => { d.ch.moves.push({ id: us[0].id, to: y, act: 'crater' }); S.sel = null; refresh(); }; acts.appendChild(b); } } }
    }
    panel.appendChild(acts);
    // a combined attack through the alien network
    const combos = [];
    for (let b = 1; b < st.seats.length; b++) { if (b === me) continue; const pr = (V.allies || {})[b]; const def = pr && R.comboFor(V.race, pr); if (!def) continue; const cityOf = def.city === V.race ? me : b, cc = st.seats[cityOf].c; for (let x = 0; x < E.CITY(st, cc).spaces.length; x++) { const k = { id: def.id, b, cityOf, at: x }; if (!E.comboError(st, me, k)) { combos.push({ k, def, cc }); break; } } }
    if (combos.length) { const r = el('div', 'acts'); for (const q of combos) { const b = el('button', 'btn small', `🔗 ${q.def.name}${d.ch.combo && d.ch.combo.id === q.def.id ? ' ✓' : ''}`); b.title = q.def.line; b.onclick = () => { if (d.ch.combo && d.ch.combo.id === q.def.id) { delete d.ch.combo; return refresh(); } S.aMode = 'combo:' + q.def.id; S.city = q.cc; toast(`${q.def.name}: tap the target in ${R.atEnd(cityName(q.cc))}.`); refresh(); }; r.appendChild(b); } panel.appendChild(r); }
    if (S.aMode && S.aMode.startsWith('combo:')) { const id = S.aMode.slice(6), q = combos.find(z => z.def.id === id); if (q) { const old = onTapOverride; onTapOverride = x => { const k = Object.assign({}, q.k, { at: x }); const e = E.comboError(st, me, k); if (e) return toast(e, 'bad'); d.ch.combo = k; S.aMode = null; onTapOverride = null; S.city = c; refresh(); }; } }
    // the machine mind: spring a sleeper (the gear turns now)
    if (D.acts.includes('hijack') && st.taps) {
      const ready = (V.taps || []).filter(t => t.id != null && t.r < st.round && !E.springError(st, me, [{ i: t.r - 1, id: t.id, salt: t.salt }]));
      if (ready.length) { const r = el('div', 'acts'); for (const t of ready) { const u = st.u.find(q => q.id === t.id), on = (d.ch.spring || []).some(q => q.id === t.id); const b = el('button', 'btn small' + (on ? ' go' : ''), `📶 ${on ? '✓ ' : ''}Spring: ${R.UNIT.human[u.k].one} at ${W.label(P(st, c, u.at).name)}`); b.title = 'Their gear turns now and follows your orders until the signal is cut'; b.onclick = () => { d.ch.spring = (d.ch.spring || []).filter(q => q.id !== t.id); if (!on) d.ch.spring.push({ i: t.r - 1, id: t.id, salt: t.salt }); if (!d.ch.spring.length) delete d.ch.spring; refresh(); }; r.appendChild(b); } panel.appendChild(r); }
    }
    if (d.ch.moves.length) { const l = el('div', 'olist'); d.ch.moves.forEach((m, i) => { const u = D.hidden ? V.units.find(q => q.vid === m.id) : st.u.find(q => q.id === m.id); const r = el('div', '', `<span>${u ? D.units[u.k].one + ' at ' + W.label(P(st, c, u.at).name) : '?'} → ${m.act === 'dig' ? 'dig in' : P(st, c, m.to).name + ' (' + m.act + ')'}</span>`); const xb = el('button', '', '✕'); xb.onclick = () => { d.ch.moves.splice(i, 1); refresh(); }; r.appendChild(xb); l.appendChild(r); }); panel.appendChild(l); }
    doneRow(panel, me, true);
  }
  let onTapOverride = null;
  const _onTap = onTap;
  onTap = function (x) { if (onTapOverride) return onTapOverride(x); return _onTap(x); };

  // ---------- the info card on a space ----------
  function showCard(x, hover) {
    const st = S.game, c = S.city, C = E.CITY(st, c), p = C.spaces[x], sp = st.cities[c].sp[x], card = $('#card'), s = st.cities[c].seat;
    S.hover = x;
    const L = looks(st, c, s), mean = L.race ? (R.races[L.race].meanings || {})[p.kind] : null;
    const units = E.unitsAt(st, c, x), lines = [];
    const byO = {}; for (const u of units) { const k = u.o + ':' + u.k; byO[k] = (byO[k] || 0) + 1; }
    for (const k in byO) { const [o, kk] = k.split(':'); lines.push(`${byO[k]} ${+o === HUMAN ? R.UNIT.human[kk][byO[k] > 1 ? 'name' : 'one'] : unitName(st, c, { o: +o, k: kk, n: byO[k] })}`); }
    const hid = units.filter(u => E.hiddenNow(st, u)).length;
    const own = sp.own === HUMAN ? 'Held by you' : E.isAlien(sp.own) ? `Held by ${E.alienName(st, c, sp.own)}` : R.TERRAIN[sp.t].hold ? 'Nobody holds it' : 'Nobody can hold it';
    const intents = H.intents(st, c).filter(q => q.at === x);
    if (S.attackAsk === x && S.sel && S.sel.c === c) { const atk = selUnits(st, HUMAN, S.sel); if (atk.length) { const pv = H.attackPreview(st, atk, c, x), foes = units.filter(u => u.o !== HUMAN);
      card.innerHTML = `<h4>⚔ Attack ${esc(p.name)}?</h4><div class="row atkrow"><button class="btn small ghost" id="atkNo">Cancel</button><button class="btn small war" id="atkGo">⚔ Attack</button></div><div class="cmp ${pv.verdict.replace(/ /g, '-')}"><span><b>You:</b> ${esc(H.unitsWords(st, c, atk))}, ⚔${pv.mine}</span><span><b>Them:</b> ${esc(H.unitsWords(st, c, foes))}, ~⚔${pv.theirs}</span><b class="verdict">${esc(pv.verdict === 'likely win' ? 'Likely win' : pv.verdict === 'close' ? 'Close fight' : 'Likely loss')}</b><span class="mut">${esc(pv.line.replace(/^Your .*?: (likely win|close|likely loss)\. ?/, ''))}</span></div><button class="x" aria-label="Close">✕</button>`;
      card.style.setProperty('--c', '#ff5a4a'); card.classList.remove('hidden'); card.querySelector('.x').onclick = hideCard;
      card.querySelector('#atkGo').onclick = () => { const us = selUnits(st, HUMAN, S.sel); S.attackAsk = null; hideCard(); addMove(st, HUMAN, us, x); }; card.querySelector('#atkNo').onclick = () => { hideCard(); refresh(); };
      const stg = $('#stage').getBoundingClientRect(), mp = $('#map').getBoundingClientRect(), px = mp.left - stg.left + toPct(p.x, 0) / 100 * mp.width, py = mp.top - stg.top + toPct(p.y, 1) / 100 * mp.height; let lx = px + 30, ly = py - 30; if (lx + card.offsetWidth > stg.width - 6) lx = px - card.offsetWidth - 30; if (lx < 6) lx = 6; if (ly + card.offsetHeight > stg.height - 6) ly = stg.height - card.offsetHeight - 6; if (ly < 6) ly = 6; card.style.left = lx + 'px'; card.style.top = ly + 'px'; return; } }
    let html = `<h4>${esc(p.name)}</h4><div class="mut">${esc(R.KIND_NAME[p.kind])}${mean ? ' · ' + esc(mean) : ''} · ${esc(C.districts[p.d - 1] || '')}</div>`;
    html += `<div class="st ${sp.own === HUMAN ? 'ok' : E.isAlien(sp.own) ? 'danger' : ''}">${own}</div>`;
    if (sp.t !== 'ok') html += `<div class="st warn">${esc(terrainName(st, c, x))}: ${esc(R.TERRAIN[sp.t].line)}</div>`;
    html += `<div class="mut">${esc(R.KIND_LINE[p.kind])}</div>`;
    if (lines.length) html += `<div class="st">${lines.map(esc).join(' · ')}${hid ? ` (${hid} <span class="term" data-term="hidden">hidden</span>)` : ''}</div>`;
    // strength at a glance: each side's total here, and a button for the unit cards
    { const hu = units.filter(u => u.o === HUMAN), au = units.filter(u => u.o !== HUMAN); if (units.length) html += `<div class="strow">${hu.length ? `<span class="sv me">You ⚔${H.groupStrength(st, hu, x, null).n}</span>` : ''}${au.length ? `<span class="sv them" style="--c:${L.col}">Them ⚔${H.groupStrength(st, au, x, null).n}</span>` : ''}<button class="btn small ghost" id="unitInfo">ℹ Units</button></div>`; }

    if (sp.civ) html += `<div class="mut">👥 ${sp.civ} ${sp.civ === 1 ? 'civilian' : 'civilians'}</div>`; if (sp.pris) html += `<div class="st danger">⛓ ${sp.pris} ${sp.pris === 1 ? 'prisoner' : 'prisoners'}</div>`;
    if (sp.bar) html += `<div class="mut">🚧 Barricade (${sp.bar} more rounds)</div>`; if (sp.rig) html += `<div class="mut">💣 Rigged to blow</div>`;
    if (sp.t === 'spire' && sp.go != null) { const o = st.seats[sp.go]; html += `<div class="st danger">🏗 The Spire: ${o.salv || 0} of ${E.goalN(st, 'spire')} salvage (stage ${E.spireStage(st, sp.go)} of 4). Stand here alone at the end of a round to tear ${R.SALVAGE.wreck} down.</div>`; }
    const hs = (st.hauls || []).filter(h => h.c === c && h.at === x); if (hs.length) html += `<div class="st warn">🚚 A salvage hauler (${hs.reduce((n, h) => n + h.n, 0)} load${hs.reduce((n, h) => n + h.n, 0) > 1 ? 's' : ''}) heading for their build site. Catch it here with no aliens around: the parts arm your fighters.</div>`;
    if (sp.t === 'nest') html += `<div class="st danger">A nest: it breeds one of them each round. Hold it alone at the end of a round to burn it.</div>`;
    { const caps = (st.caps || []).filter(k => k.c === c && k.at === x), fog = st.seats[s].hidden && S.viewer !== s && !E.revealSet(st, c).includes(x);
      if (sp.t === 'pod') html += `<div class="st danger">🍇 A cluster pod: ${caps.length ? 'people are held inside' : 'empty for now'}. Hold it alone at the end of a round to burst it open.</div>`;
      for (const k of caps) { const left = capLeft(st, k); html += `<div class="st danger">⏳ ${fog ? 'Captives' : `${k.n} ${k.n > 1 ? 'people' : 'person'}${k.f ? ` (${k.f} of your fighters)` : ''}`} held here: shipped off for good ${left <= 1 ? 'at the end of this round' : `in ${left} rounds`}. Win this space to get them out.</div>`; } }
    { const ws = C.edges.map((e, i) => i).filter(i => (C.edges[i].a === x || C.edges[i].b === x) && (st.cities[c].wall || [])[i] != null);
      if (ws.length) html += `<div class="st warn">🧱 Walled road${ws.length > 1 ? 's' : ''} to ${ws.map(i => esc(C.spaces[C.edges[i].a === x ? C.edges[i].b : C.edges[i].a].name)).join(', ')}: shut for everyone but their builders. Knock one down with 2 fighters or a technical (🔨).</div>`;
      if (C.keys.includes(x) && E.ringWalls(st, s)) html += `<div class="mut">Walls around your tower and gateways in ${esc(C.name)}: ${E.ringWalls(st, s)} of ${E.wallNeed(st, c)}.</div>`; }
    if (E.enraged(st, s)) html += `<div class="st danger">😠 They are enraged in ${esc(C.name)}: they hit harder and land more until they calm down.</div>`;
    for (const u of units.filter(q => q.hj)) { const tl = R.TELLS.find(t => t.id === u.hj.tell) || R.TELLS[0]; html += `<div class="st danger">📶 Your ${esc(R.UNIT.human[u.k].one)} here is hijacked (${esc(tl.name.toLowerCase())}). Cut its signal: destroy the shell that holds it, cut the power, or go dark.</div>`; }
    if (st.cities[c].dark) html += `<div class="mut">🌑 This city has gone dark: no radio, no signal.</div>`;
    if (intents.length) html += `<div class="st danger">Likely target: ${esc(intents[0].why)}</div>`;
    // and what they are not after: their goals your Field Guide has crossed out (while the goal is still unconfirmed)
    else if (S.viewer === HUMAN && (units.some(u => u.o === s) || sp.own === s)) { const NW = H.notWhat(st, { c, s, r: -1, at: -1 }); if (NW.notAfter.length) html += notHTML(NW, { c, s }); }
    if (W && R.WITNESS && R.WITNESS.search.on.includes(sp.t) && !sp.wsr && st.cities[c].status === 'fight') html += `<div class="mut">🔎 People may be hiding in here. Fighters or a scout can search it for survivors (they may have seen something).</div>`;
    const seen = st.cities[c].seen; if (seen && seen.r === st.round && seen.at[x] && seen.at[x].length) html += `<div class="st warn">Seen here this round: ${seen.at[x].length} hidden aliens</div>`;
    // a checklist: what your selected units can and can't do here
    if (S.sel && S.sel.c === c && S.viewer === HUMAN && st.wait && st.wait.kind === 'plan') { const us = selUnits(st, HUMAN, S.sel); if (us.length && S.sel.at !== x) { const chk = H.whyNot(st, HUMAN, { ids: us.map(u => u.id), to: x, act: 'move' }); html += `<div class="chk"><b>Checklist: move here</b>${chk.ok ? '<span class="yes">✓ They can get here this round.</span>' : chk.lines.map(l => `<span class="no">✗ ${esc(W.plain(l, st))}</span>`).join('')}</div>`; } }
    card.innerHTML = html + (hover ? '' : '<button class="x" aria-label="Close">✕</button>');
    const xb = card.querySelector('.x'); if (xb) xb.onclick = hideCard;
    const ui2 = card.querySelector('#unitInfo'); if (ui2) ui2.onclick = () => unitSheet(c, x);

    card.style.setProperty('--c', sp.own === HUMAN ? A.HUM : E.isAlien(sp.own) ? L.col : '#f2b33d');
    card.classList.remove('hidden');
    const stg = $('#stage').getBoundingClientRect(), mp = $('#map').getBoundingClientRect(), px = mp.left - stg.left + toPct(p.x, 0) / 100 * mp.width, py = mp.top - stg.top + toPct(p.y, 1) / 100 * mp.height;
    let lx = px + 24, ly = py - 30; if (lx + card.offsetWidth > stg.width - 6) lx = px - card.offsetWidth - 24; if (lx < 6) lx = 6; if (ly + card.offsetHeight > stg.height - 6) ly = stg.height - card.offsetHeight - 6; if (ly < 6) ly = 6;
    card.style.left = lx + 'px'; card.style.top = ly + 'px';
  }
  // the unit cards: strength, health, movement, traits, good and bad against (tap ℹ Units on a space's card)
  function unitSheet(c, x, list) {
    const st = S.game, us = list || E.unitsAt(st, c, x), seen = new Set(), cards = [];
    for (const u of us) { const key = u.o + ':' + u.k; if (seen.has(key)) continue; seen.add(key); const n = us.filter(q => q.o === u.o && q.k === u.k).length, q = H.unitCard(st, c, u.o, u.k), col = u.o === HUMAN ? A.HUM : looks(st, c, u.o).col;
      cards.push(`<div class="ucard" style="--c:${col}"><h3>${n} ${esc(n === 1 ? (u.o === HUMAN ? R.UNIT.human[u.k].one : H.unitsWords(st, c, [u]).replace(/^1 /, '')) : q.name)} <span class="sv">⚔${H.groupStrength(st, us.filter(z => z.o === u.o && z.k === u.k), x, null).n}</span></h3><div class="unums"><span><b>${q.hit === 6 ? '6' : q.hit + '+'}</b>to hit</span><span><b>${q.hp}</b>health</span><span><b>${q.mv}</b>moves</span><span><b>⚔${q.strength}</b>each</span></div>${q.lines.map(l => `<p>${esc(l)}</p>`).join('')}<p class="good"><b>Good at:</b> ${esc(q.good.join('; '))}</p><p class="bad"><b>Weak at:</b> ${esc(q.bad.join('; '))}</p></div>`); }
    sheet(`<h2>Units at ${esc(P(st, c, x).name)}</h2><p class="smallp">Strength ⚔ = the die faces that hit × health. A fighter is ⚔2, a technical ⚔6. Walls, rubble and digging in make a unit hit more often (a bigger ⚔).</p>${cards.join('') || '<p>Nobody here.</p>'}<div class="ends"><button class="btn go" data-close>Got it</button></div>`);
  }
  // put the open card back next to its space (after the map was dragged or pinched), keeping what it shows and its scroll
  function placeCard(x) {
    const card = $('#card'); if (!card || card.classList.contains('hidden') || !S.game) return; const p = P(S.game, S.city, x); if (!p) return;
    const stg = $('#stage').getBoundingClientRect(), mp = $('#map').getBoundingClientRect(), px = mp.left - stg.left + toPct(p.x, 0) / 100 * mp.width, py = mp.top - stg.top + toPct(p.y, 1) / 100 * mp.height;
    let lx = px + 30, ly = py - 30; if (lx + card.offsetWidth > stg.width - 6) lx = px - card.offsetWidth - 30; if (lx < 6) lx = 6; if (ly + card.offsetHeight > stg.height - 6) ly = stg.height - card.offsetHeight - 6; if (ly < 6) ly = 6;
    card.style.left = lx + 'px'; card.style.top = ly + 'px';
  }
  function hideCard() { $('#card').classList.add('hidden'); S.hover = -1; S.attackAsk = null; }

  // ---------- the radio log: a one-line ticker on phones, the side panel on a wide screen ----------
  const logLine = (st, l) => `<b>Round ${l.r}</b> ${l.c != null ? esc(E.CITY(st, l.c).name) + ': ' : ''}${esc(W.plain(l.t, st))}`;
  function renderLog() {
    const box = $('#log'); if (!box || !box.offsetParent) return;
    const st = S.game; box.innerHTML = '';
    for (const l of st.log.slice(-90).reverse()) { const d = el('div', ['fall', 'freed', 'end', 'mission', 'guide'].includes(l.k) ? 'big' : '', logLine(st, l)); d.style.setProperty('--c', { battle: '#d8433a', mission: '#7dff9a', guide: '#e9d9a8', alien: '#c59cff', human: '#4fb3ff', fall: '#d8433a', freed: '#7dff9a', event: '#8fd3ff' }[l.k] || 'rgba(255,255,255,.15)'); box.appendChild(d); }
  }
  function renderTicker() {
    const t = $('#ticker'), st = S.game; if (!t) return; t.onclick = radioLog; if (t.classList.contains('flash')) return; const l = st.log[st.log.length - 1];
    t.innerHTML = l ? `📻 ${logLine(st, l)}` : '📻 Radio quiet.'; t.onclick = radioLog;
  }
  function radioLog() {
    const st = S.game, by = {}; for (const l of st.log.slice(-120)) (by[l.r] = by[l.r] || []).push(l);
    const rounds = Object.keys(by).map(Number).sort((a, b) => b - a);
    const bs = new Map(); for (const f of (st.fxl || []).filter(q => q.k === 'battle').concat(S.battles || [])) bs.set(f.n, f);
    const blist = [...bs.values()].sort((a, b) => b.n - a.n).slice(0, 8);
    const bhtml = blist.length ? `<h3>⚔ Battles</h3>${blist.map(f => `<div class="rlb"><span>Round ${f.r}, ${esc(cityName(f.c))}: ${esc(H.battleModel(st, f, { focus: easyFocus() }).line)}</span><button class="btn small" data-replay="${f.n}">▶ Replay</button></div>`).join('')}` : '';
    const cl = (S.cardLog || []).slice(-12).reverse(), chtml = cl.length ? `<h3>🂠 Cards played</h3>${cl.map(q => `<div class="rlb"><span>Round ${q.r}: <b>${esc(q.name)}</b>${q.where ? ` (${esc(q.where)})` : ''}: ${esc(q.effect)}</span></div>`).join('')}` : '';
    const o = sheet(`<h2>Radio log</h2><p>Everything that was heard, newest first.</p>${bhtml}${chtml}${rounds.map(r => `<h3>Round ${r}</h3>${by[r].slice().reverse().map(l => `<div style="padding:4px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:14px;line-height:1.35">${l.c != null ? `<b style="color:var(--amber2)">${esc(E.CITY(st, l.c).name)}:</b> ` : ''}${esc(W.plain(l.t, st))}</div>`).join('')}`).join('')}<div class="ends"><button class="btn go" data-close>Close</button></div>`);
    o.querySelectorAll('[data-replay]').forEach(b => b.onclick = () => { const f = bs.get(+b.dataset.replay); if (!f || S.playing) return; closeOverlay(o); S.fxq.push(Object.assign({}, f, { replay: true })); play(); });
  }

  // ---------- Learn as you go: a one-line tip the first time something appears ----------
  function learnOn() { const v = store.get('ls:learn', 'auto'); return v === 'on' || (v !== 'off' && (store.get('ls:games', 0) || 0) <= 2); }
  function learnTip(by) {
    if (!learnOn() || S.viewer !== HUMAN) return;
    const t = W.TIPS.find(q => q.by.includes(by) && !S.tipsSeen[q.id]); if (!t) return;
    S.tipsSeen[t.id] = Date.now(); store.set('ls:tips', S.tipsSeen);
    S.tipQ.push(t); if (S.tipQ.length === 1) showTip();
  }
  function showTip() {
    const box = $('#tip'), t = S.tipQ[0]; if (!t || S.tour || S.playing || S.coach) { box.classList.add('hidden'); return; }   // one message at a time: tips wait while a reveal plays
    box.innerHTML = `<div style="flex:1"><b>New</b>${esc(t.t)}</div>`; const b = el('button', 'btn small go', 'Got it'); const next = () => { clearTimeout(showTip.t); if (S.tipQ[0] === t) { S.tipQ.shift(); showTip(); } }; b.onclick = next; box.appendChild(b); box.classList.remove('hidden'); clearTimeout(showTip.t); showTip.t = setTimeout(next, 12000);
  }
  function hideTip() { const box = $('#tip'); if (box) box.classList.add('hidden'); }

  // ---------- the end-of-round summary: per city, what happened and what to do next ----------
  function showSummary(round) {
    const st = S.game; if (!st || S.viewer !== HUMAN || store.get('ls:summary', true) === false) return;
    const list = W.summary(st, S.sumFx, round); S.sumFx = S.sumFx.filter(f => f.r > round);
    const adv = ADV.advise(st, { used: new Set(), only: easyFocus() }) || [];
    const next = c => { const a = adv.find(q => q.c === c && q.act); return a ? `Next: ${a.text}` : ''; };
    const logs = c => st.log.filter(l => l.r === round && l.c === c).map(l => W.plain(l.t, st));
    const html = list.filter(q => st.cities[q.c]).map(q => { const cs = st.cities[q.c], L = looks(st, q.c, cs.seat), more = q.more.concat(logs(q.c)); return `<div class="city" style="--c:${L.col}"><h3>${esc(q.name)} <small>${esc(cityWord(st, q.c))}</small></h3><ul>${q.lines.map(t => `<li>${esc(t)}</li>`).join('')}</ul>${cs.status === 'fight' && next(q.c) ? `<div class="next">${esc(next(q.c))}</div>` : ''}${more.length ? `<details><summary>Show details</summary><ul>${more.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>` : ''}</div>`; }).join('');
    closeSummary();
    const o = overlay(`<div class="sheet sum"><h2>Round ${round}: what happened</h2><p>Hold out ${W.holdOut(st)} more round${W.holdOut(st) === 1 ? '' : 's'} until help arrives.</p>${html}<div class="ends"><button class="btn go" data-close>On to round ${st.round}</button></div></div>`, 'sumo');
    o.classList.add('summary');
  }
  function closeSummary() { document.querySelectorAll('.overlay.summary').forEach(o => o.remove()); }

  // ================= the reveal, played back beat by beat =================
  function takeFx() {
    const st = S.game; const list = (st.fxl || []).filter(f => f.n > S.fxSeen);
    if (!list.length) return; S.fxSeen = list[list.length - 1].n;
    S.fxq.push(...list);
    if (!S.playing) play();
  }
  // every effect, as it arrives: new Field Guide clues (a toast, and the Guide button glows), this round's cards (logged)
  // what a new clue crossed out in your Field Guide (from the guide itself: values newly crossed out since the last
  // look), for the clue toast: "✗ Prisoners not "Never""
  function clueRuled(st, c, sx) {
    if (S.viewer !== HUMAN) return ''; const e = ((st.guide || {})[c] || {})[sx]; if (!e || !e.fo) return '';
    const snap = S.foSnap = S.foSnap || {}, key = st.gid + ':' + c + ':' + sx, kn = E.knowledge(st, c, sx), cur = [];
    for (const fl in e.fo) if (fl !== 'marks' && R.FIELDS[fl]) for (const v of e.fo[fl]) cur.push([fl, v]);
    const prev = snap[key] || (st.round <= 1 ? [] : null); snap[key] = cur.map(q => JSON.stringify(q)); if (!prev) return '';
    const nw = cur.filter(q => !prev.includes(JSON.stringify(q)) && kn.ver[q[0]] == null); if (!nw.length) return '';
    return `: ✗ ${nw.slice(0, 2).map(([fl, v]) => `${R.FIELDS[fl].name} not "${H.valueName(fl, v)}"`).join(', ')}${nw.length > 2 ? ` +${nw.length - 2} more` : ''}`;
  }
  function noteFx(f) {
    const st = S.game; if (!st || S.viewer !== HUMAN) return;
    if (f.k === 'clue' && f.c != null && st.cities[f.c]) { S.newClues = S.newClues || {}; S.newClues[f.c + ':' + f.s + ':' + (f.f || 'marks')] = f.r; const ruled = clueRuled(st, f.c, f.s);
      const lt = f.f && !f.single && f.why === 'battle' && (S.labTests || []).find(t => !t.done && t.c === f.c && t.s === f.s && t.r === f.r && t.fields.includes(f.f));
      if (lt) { lt.done = true; S.clueT = Date.now(); toast(`🔬 Your ${lt.label} test worked: crossed out ${R.FIELDS[f.f].name} ${(f.out || []).map(v => `"${H.valueName(f.f, v)}"`).join(', ')}.`, 'guide'); }
      else if (!S.clueT || Date.now() - S.clueT > 4000) { S.clueT = Date.now(); toast(`🔎 New clue: Field Guide${f.c !== S.city ? ` (${cityName(f.c)})` : ''}${ruled}`, 'guide'); } }
    if (f.k === 'cards' && st.cards && st.cards.round === f.round) { S.cardLog = (S.cardLog || []).filter(q => q.r !== f.round).concat(H.cardsPlayed(st).map(q => ({ r: f.round, name: q.name, where: q.where, effect: q.effect, who: q.who, c: q.c }))).slice(-60); store.set('ls:cards:' + st.gid, S.cardLog); }
  }
  const bigCard = (q, tag) => `<div class="bigcard ${q.who || ''}${q.good === true ? ' good' : q.good === false ? ' bad' : ''}"><span class="tag">${esc(tag)}</span><b>${esc(q.name)}</b><span>${esc(q.effect)}</span>${q.where ? `<span class="where">📍 ${esc(q.where)}</span>` : ''}</div>`;
  const BEAT = { step: 1, witness: 1, pod: 1, held: 1, shipOff: 1, podBurst: 1, podFree: 1, wall: 1, breach: 1, enraged: 1, calm: 1, site: 1, strip: 1, haul: 1, deliver: 1, ambushHaul: 1, wreck: 1, nest: 1, breed: 1, nestBurn: 1, wire: 1, flicker: 1, spring: 1, unhijack: 1, springFail: 1, dark: 1, battle: 1, terrain: 1, fog: 1, combo: 1, quiet: 1, intel: 1, unlocked: 1, tideTurns: 1, bonus: 1, prog: 1, popup: 1, fallen: 1, freed: 1, cutoff: 1, mission: 1, opening: 1, cards: 1, move: 1, identified: 1, nodeDown: 1, towerDown: 1, lineDown: 1, snatch: 1, strike: 1, surface: 1, warEnd: 1, captive: 1, node: 1, turned: 1, vanish: 1, blast: 1 };
  async function play() {
    // only a beat the player will watch clears the screen: other seats sealing their plans (bots, partners, online
    // players) must not close the attack question the player is reading (Andy, Dec 12: "i lose it and it starts over")
    S.playing = true; S.skip = false; if (S.fxq.some(f => BEAT[f.k])) { hideCard(); hideTip(); }
    try {
      while (S.fxq.length) {
        const f = S.fxq.shift(); if (!f.replay) { S.sumFx.push(f); if (S.sumFx.length > 400) S.sumFx.splice(0, S.sumFx.length - 400); }
        if (f.k === 'battle' && !f.replay) S.battles = (S.battles || []).filter(q => q.n !== f.n).concat([f]).slice(-30);
        if (!f.replay) noteFx(f);
        for (const t of W.TIPS) if (t.by.includes(f.k)) learnTip(f.k);
        if (!BEAT[f.k]) continue;
        await beat(f);
      }
    } catch (e) { console.error(e); }
    S.playing = false; S.beat = null; S.arrows = null; S.skip = false; if (S.coach && S.coach.i === 4 && S.game && S.game.step !== 'plan') coachEnd(); refresh(); pump(); showTip();
    if (S.game && S.game.round > S.sumShown && S.game.phase === 'play') { const r = S.game.round - 1; S.sumShown = S.game.round; if (r >= 1) showSummary(r); }
  }
  // a pause holds what is playing where it is, until Resume (battles must not go by behind the "The war waits" sheet)
  const held = async () => { while (S.game && (S.paused || (S.doc && S.doc.paused))) await sleep(120); };
  const T = ms => S.skip ? Promise.resolve() : sleep(S.fast ? ms * 0.35 : ms).then(held);
  const cap1 = t => t.charAt(0).toUpperCase() + t.slice(1);
  function follow(c) { if (c != null && c !== S.city && !S.sel) { S.city = c; hideCard(); } }
  async function beat(f) {
    const st = S.game;
    // Easy start: the partner's cities play quietly (the end-of-round summary tells what happened there)
    { const ez = easyFocus(); if (ez != null && f.c != null && f.c !== ez && !f.replay && !['fallen', 'freed', 'cutoff', 'combo', 'cards', 'opening'].includes(f.k)) return; }
    if (f.k === 'cards') {
      banner(`Round ${f.round}`, 'New cards are face up', '#f2b33d'); Snd.turn();
      if (!st.cards || st.cards.round !== f.round || f.replay || (S.viewer !== HUMAN && !seatIsMine(S.viewer))) return T(700);
      if (S.viewer !== HUMAN) {   // an alien player: its own landing, and the cards in its city, explained from its side
        const mc = st.seats[S.viewer].c, list = H.cardsPlayed(st).map((q, i) => Object.assign(q, { i })).filter(q => (q.who === 'aliens' && q.s === S.viewer) || (q.who !== 'aliens' && q.c === mc)).slice(0, 4), all = cardList(st);
        S.beat = { c: S.city, at: null, hint: `<span class="txt"><span class="step">Round ${f.round}</span>New cards, face up. <b>You play</b> your landing; the rest <b>play themselves</b>.</span>`, html: `<div class="deal">${list.map(q => { const fq = all[q.i] || {}; return `<button class="mini ${q.who}" data-cardi="${q.i}" title="${esc((fq.helps || '') + ' ' + (fq.when || ''))}"><b>${esc(q.name)}</b><span class="ctag ${fq.yours ? 'yours' : 'auto'}">${esc(fq.tag || '')}</span>${q.where ? `<span>${esc(q.where)}</span>` : ''}</button>`; }).join('')}</div><p class="waitline" style="margin:0">Tap a card to see what it does.</p>` };
        refresh(); await T(2600); S.beat = null; return;
      }
      // the deal: your cards, and the ones for the city you lead, face up with what each does and when
      const ez = easyFocus(), list = H.cardsPlayed(st).map((q, i) => Object.assign(q, { i })).filter(q => q.who === 'you' || ez == null || q.c === ez).slice(0, 4);   // (q.i: its place in the full deal, for the reader)
      S.beat = { c: S.city, at: null, hint: `<span class="txt"><span class="step">Round ${f.round}</span>New cards, face up. <b>You play</b> Reinforcements; the rest <b>play themselves</b>.</span>`, html: `<div class="deal">${list.map(q => { const all = cardList(st), ci = q.i; const f = all[ci] || {}; return `<button class="mini ${q.who}${q.good === true ? ' good' : q.good === false ? ' bad' : ''}" data-cardi="${ci}" title="${esc((f.helps || '') + ' ' + (f.when || ''))}"><b>${esc(q.name)}</b><span class="ctag ${f.yours ? 'yours' : 'auto'}">${esc(f.tag || (q.auto ? 'Plays itself' : 'Your move'))}</span>${q.where ? `<span>${esc(q.where)}</span>` : ''}</button>`; }).join('')}</div><p class="waitline" style="margin:0">Tap a card to see what it does.</p>` };
      refresh(); await T(2600); S.beat = null; return;
    }
    // after everyone has placed: the cards that played themselves, big, one at a time (pop-ups have their own beat)
    if (f.k === 'step') {
      if (f.step !== 'plan' || S.viewer !== HUMAN || f.replay || !st.cards) return;
      const ez = easyFocus(), list = H.cardsPlayed(st).filter(q => q.auto && q.who !== 'aliens' && !(q.who === 'you' && q.at != null) && (q.c == null || ez == null || q.c === ez || q.who === 'you')).slice(0, 3);
      for (const q of list) { S.beat = { c: S.city, at: null, hint: '<span class="txt"><span class="step">Card played</span>It plays itself this round.</span>', html: bigCard(q, q.who === 'city' ? `City event · ${cityName(q.c)}` : 'Your card') }; refresh(); Snd.flag(); await T(1500); }
      S.beat = null; return;
    }
    if (f.k === 'opening') { if (f.step === 'plan') { banner('Reveal', 'Every order shows at once', '#f2b33d'); Snd.radio(); } return T(400); }
    if (f.k === 'move') {
      // gather this reveal's moves into arrows for each city
      const moves = [f]; while (S.fxq.length && S.fxq[0].k === 'move') moves.push(S.fxq.shift());
      const cs = [...new Set(moves.map(m => m.c))]; const c = cs.includes(S.city) ? S.city : cs[0]; follow(c);
      S.arrows = { c, list: moves.filter(m => m.c === c) }; refresh(); Snd.engine(); await T(1300); S.arrows = null; return;
    }
    if (f.k === 'battle') {
      clearBanner();   // one message at a time: the Reveal banner (2.8 s) must not fade on over the battle
      follow(f.c); S.beat = { c: f.c, at: f.at };
      const L = looks(st, f.c, f.s), p = P(st, f.c, f.at), M = H.battleModel(st, f, { focus: easyFocus(), neutral: S.viewer !== HUMAN }), youT = S.viewer === HUMAN ? 'You' : 'Resistance';
      const coach = S.coach && S.coach.i === 4 ? '<p class="bcoach"><b>Your first battle.</b> ⚔ adds up each side\'s strength. Each unit rolls a die and hits on its number or more (5+ means 5 or 6); walls and rubble lower the number.</p>' : '';
      const sideHTML = (sd, title, col, dice, hits) => `<div class="brow" style="--c:${col}"><h4>${esc(title)} <span class="sv">⚔${sd.str}</span></h4><div class="bun">${sd.groups.map(g => `<span class="bu">${g.n} ${esc(g.name)} <i>hit ${g.need === 6 ? 'on 6' : g.need + '+'}</i></span>`).join('')}${sd.why.length ? `<span class="bm">${sd.why.map(esc).join(' · ')}</span>` : ''}</div>${dice != null ? `<div class="dice">${dice}<small>${hits} hit${hits === 1 ? '' : 's'}</small></div>` : ''}</div>`;
      const dieH = (list, side) => (list || []).map(q => `<span class="die roll ${q.hit ? (side === 'h' ? 'hit' : 'ahit') : ''}" title="needs ${q.need}">${q.d}<i>${q.need}+</i></span>`).join('');
      const head = (step) => `<span class="txt"><span class="step">Battle</span>${esc(p.name)}, ${esc(cityName(f.c))}${step ? ` · ${esc(step)}` : ''}</span>`;
      const whyL = `<p class="bwhy ${M.why.by}">${M.why.by === 'them' ? '⚠ ' : M.why.by === 'you' ? '⚔ ' : '⇄ '}${esc(M.why.line)}</p>`;
      const themName = L.name || ('The ' + L.who);
      // what they are NOT: from your own Field Guide only (crossed-out values), with what this battle itself rules out
      const notL = S.viewer === HUMAN ? notHTML(H.notWhat(st, f, { noGoal: M.why.by !== 'them' }), f) : '';
      // 1. who and why, and the two sides with their strength
      S.beat.hint = head(f.replay ? 'replay' : ''); S.beat.html = `${coach}${whyL}${notL}<div class="bpanel">${sideHTML(M.you, youT, A.HUM)}${sideHTML(M.them, themName, L.col)}</div>`;
      refresh(); if (M.why.by === 'them') Snd.alarm(); else Snd.dice(); await T(S.coach && S.coach.i === 4 ? 3200 : 1700);
      // 2. the volleys, one at a time, with every die and the number it needed
      for (let i = 0; i < M.volleys.length; i++) {
        const v = M.volleys[i];
        if (v.chase) { S.beat.html = `${whyL}<div class="battle"><div class="bs" style="--c:${A.HUM}"><h4>You fall back</h4></div><div class="mid">⚔</div><div class="bs" style="--c:${L.col}"><h4>They give chase</h4><small>${v.chase} hit${v.chase === 1 ? '' : 's'} as you go</small></div></div>`; refresh(); await T(1200); continue; }
        S.beat.hint = head(`volley ${i + 1}${v.first ? (v.first === 'h' ? ': you strike first' : ': they strike first') : ''}`);
        S.beat.html = `${whyL}<div class="bpanel">${sideHTML(M.you, youT, A.HUM, dieH(v.you, 'h'), v.youHits)}${sideHTML(M.them, themName, L.col, dieH(v.them, 'a'), v.themHits)}</div>${v.back ? '<p class="waitline">They pull back after the first exchange.</p>' : ''}<p class="waitline" style="margin:0">Each unit rolls a die: coloured dice hit. The small number is what it needed.</p>`;
        refresh(); Snd.dice(); await T(380); if (v.youHits + v.themHits) Snd.guns(); await T(1050);
      }
      // 3. the result, in one sentence that explains itself
      S.beat.hint = head('result');
      S.beat.html = `<div class="bres ${f.win === 'h' ? 'won' : f.win === 'a' ? 'lost' : ''}"><b>${f.win === 'h' ? '✓' : f.win === 'a' ? '✗' : '='} ${esc(cap1(M.end))}</b><span>${esc(M.vs)}.</span><span>${esc(M.losses)}</span></div>${notL}<p class="waitline" style="margin:0">▶ Replay it any time from the radio log (tap the radio line).</p>`;
      refresh(); if (f.win === 'h') Snd.capture(); else if (f.win === 'a') Snd.bad(); await T(2300); S.beat = null;
      if (S.coach && S.coach.i === 4) coachEnd();
      return;
    }
    if (f.k === 'terrain') {
      if (['spire', 'nest', 'wired', 'pod'].includes(f.to) || (f.to === 'shell' && (f.tc === 'stripped' || f.tc === 'burstPod'))) return;   // their own beats show these
      const cls = f.to === 'rubble' ? 'fx-dust' : f.to === 'fire' ? 'fx-fire' : f.to === 'growth' ? 'fx-grow' : 'fx-ring', col = f.to === 'fire' ? '#ff7a2a' : f.to === 'growth' ? '#8a6cff' : f.to === 'pen' ? '#e0913a' : f.to === 'scorched' ? '#5a3a2a' : '#b9a58a';
      if (f.c !== S.city && !S.fast) follow(f.c);
      S.flash[f.c + ':' + f.at] = { cls, col }; refresh(); if (f.to === 'rubble' || f.to === 'fire') Snd.boom(); else Snd.build();
      toast(`${cityName(f.c)}: ${P(st, f.c, f.at).name} ${isAre(P(st, f.c, f.at))} now ${(f.tc && R.TERRAIN_CAUSE[f.tc] && f.to !== 'fire' ? R.TERRAIN_CAUSE[f.tc] : R.TERRAIN[f.to].name).toLowerCase()}.`);
      await T(900); delete S.flash[f.c + ':' + f.at]; return;
    }
    if (f.k === 'fog') {
      follow(f.c); for (const x of f.spaces) S.fogLift[f.c + ':' + x] = 1; refresh(); await T(80);
      for (const x of f.spaces) S.fogLift[f.c + ':' + x] = 2; refresh(); banner('The fog lifts', `A signal node is down: you can see around ${P(st, f.c, f.at).name} for good`, '#c7b8ff'); Snd.laser();
      await T(1700); for (const x of f.spaces) delete S.fogLift[f.c + ':' + x]; return;
    }
    if (f.k === 'combo') { follow(f.c); S.beat = { c: f.c, at: f.at }; banner(`Team attack: ${f.name}`, `${E.alienName(st, f.c, f.s)} and ${E.alienName(st, f.c, f.b)} strike together`, '#ff5a4a'); refresh(); Snd.alarm(); Snd.boom(); await T(1600); S.beat = null; return; }
    if (f.k === 'quiet') { banner('Gone quiet', f.text, '#c7b8ff'); Snd.radio(); return T(1800); }
    if (f.k === 'intel') { if (S.viewer === HUMAN || S.fast !== true) await intelBeat(f); else toast(f.ok ? `📡 The humans verified ${f.fields.length} traits about the ${E.markWho(st, f.s)}.` : `📡 The humans' intel was wrong (${f.wrong}).`, f.ok ? 'bad' : 'good'); return; }
    if (f.k === 'unlocked') { toast(`🗝 ${cityName(f.c)}: ${f.count} traits confirmed. Your counter-moves work now.`, 'guide'); Snd.build(); return T(700); }
    if (f.k === 'tideTurns') { follow(f.c); banner('FULLY KNOWN: the tide turns', `${cityName(f.c)}: you strike first and hit ${E.alienName(st, f.c, f.s)} one better`, '#7dff9a'); Snd.win(); return T(2200); }
    if (f.k === 'bonus') { toast(`⭐ ${cityName(f.c)}: ${E.alienName(st, f.c, f.s)} gained a bonus: more of them land (the Field Guide's "Rewarded by" says why).`, 'bad'); return T(500); }
    if (f.k === 'prog' && f.d < 0) { toast(`▼ ${cityName(f.c)}: their progress falls to ${f.p}%.`, 'good'); return T(450); }
    if (f.k === 'identified') { toast(`📖 Field Guide: the ${E.markWho(st, f.s)} in ${cityName(f.c)} are ${R.races[f.race].name}.`, 'guide'); Snd.build(); return T(500); }
    if (f.k === 'popup') { follow(f.c); S.beat = { c: f.c, at: f.at }; const cd = R.GUERRILLA.find(q => q.id === f.card) || { name: 'Pop-up', line: '' }; const q = { who: 'you', name: cd.name, effect: `${cd.line} ${f.n} troops pop up${E.aliensAt(st, f.c, f.at).length || f.amb ? '' : ''}.`, where: `${cityName(f.c)}: ${P(st, f.c, f.at).name}` };
      S.beat.hint = `<span class="txt"><span class="step">Card played</span>${f.dice ? 'The dice pick the spot.' : 'It plays itself.'}</span>`; S.beat.html = `${bigCard(q, 'Your card')}${f.dice ? `<div class="acts" style="justify-content:center"><span class="die big roll">${f.dice[0]}</span><span class="die big roll">${f.dice[1]}</span><span class="waitline">The dice pick <b>${esc(P(st, f.c, f.at).name)}</b></span></div>` : ''}`; Snd.dice(); refresh(); await T(1700); S.beat = null; return; }
    if (f.k === 'fallen') { banner(`${cityName(f.c)} has fallen`, E.alienName(st, f.c, f.s) + ' took the city', '#d8433a'); Snd.lose(); return T(2000); }
    if (f.k === 'freed') { banner(`${cityName(f.c)} is free`, 'The aliens withdraw', '#7dff9a'); Snd.win(); return T(2000); }
    if (f.k === 'cutoff') { banner(`${cityName(f.c)} is cut off`, 'Help comes a round later', '#d8433a'); Snd.alarm(); return T(1400); }
    if (f.k === 'mission') { toast(`🎯 Mission: ${f.what}. Help comes sooner.`, 'good'); Snd.flag(); return T(600); }
    if (f.k === 'nodeDown') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: '#c7b8ff' }; refresh(); Snd.boom(); await T(800); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'node') { toast(`📍 An alien beacon found in ${R.atEnd(cityName(f.c))}.`, 'guide'); return T(400); }
    if (f.k === 'towerDown' || f.k === 'lineDown') { Snd.boom(); return T(600); }
    if (f.k === 'snatch') { toast(`${cityName(f.c)}: ${f.num} ${f.num === 1 ? 'civilian' : 'civilians'} taken from ${P(st, f.c, f.at).name}.`, 'bad'); return T(500); }
    if (f.k === 'strike' || f.k === 'surface') { if (f.c === S.city) { S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: '#c7b8ff' }; refresh(); await T(500); delete S.flash[f.c + ':' + f.at]; } return; }
    if (f.k === 'captive') { toast('🧪 An alien is taken alive: a strong clue.', 'guide'); return T(500); }
    if (f.k === 'vanish') { toast(`${cityName(f.c)}: the aliens landed and vanished.`); return T(500); }
    if (f.k === 'blast') { S.flash[f.c + ':' + f.at] = { cls: 'fx-dust', col: '#ffb347' }; refresh(); Snd.boom(); await T(700); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'site') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: '#9ff2e4' }; refresh(); toast(`${cityName(f.c)}: a build site is laid out at ${P(st, f.c, f.at).name}. Something tall is going up.`); Snd.build(); await T(900); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'strip') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-dust', col: '#3fb6a8' }; refresh(); toast(`${cityName(f.c)}: ${P(st, f.c, f.at).name} ${isAre(P(st, f.c, f.at))} stripped to the bones. A hauler loads the parts.`, 'bad'); Snd.build(); await T(900); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'haul') { const moves = [f]; while (S.fxq.length && S.fxq[0].k === 'haul') moves.push(S.fxq.shift()); const c = moves.some(m => m.c === S.city) ? S.city : moves[0].c; follow(c); S.arrows = { c, list: moves.filter(m => m.c === c).map(m => ({ from: m.from, to: m.to, o: -1 })) }; refresh(); Snd.engine(); await T(900); S.arrows = null; return; }
    if (f.k === 'deliver') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: '#9ff2e4' }; refresh(); if (f.grew) banner('The Spire grows', `${cityName(f.c)}: stage ${f.stage} of 4`, '#3fb6a8'); else toast(`${cityName(f.c)}: salvage reaches the build site.`, 'bad'); Snd.build(); await T(f.grew ? 1500 : 700); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'ambushHaul') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-dust', col: '#ffb347' }; refresh(); banner('Salvage run ambushed', `${cityName(f.c)}: ${f.vets ? `the parts arm ${f.vets} of your fighters` : 'the hauler is wrecked'}`, '#7dff9a'); Snd.boom(); await T(1300); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'wreck') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-dust', col: '#ffb347' }; refresh(); toast(`🏗 ${cityName(f.c)}: you tear ${f.num} salvage off their Spire.`, 'good'); Snd.boom(); await T(900); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'nest') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-grow', col: '#9bc23a' }; refresh(); toast(`${cityName(f.c)}: ${P(st, f.c, f.at).name} ${isAre(P(st, f.c, f.at))} overgrown. A nest.`, 'bad'); Snd.build(); await T(800); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'breed') { if (f.c === S.city) { S.flash[f.c + ':' + f.at] = { cls: 'fx-grow', col: '#d9ff8a' }; refresh(); await T(260); delete S.flash[f.c + ':' + f.at]; } return; }
    if (f.k === 'nestBurn') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-fire', col: '#ff7a2a' }; refresh(); banner(f.num > 1 ? `${f.num} nests burn` : 'A nest burns', `${cityName(f.c)}: scorched ground, never to nest again`, '#ff9a4a'); Snd.boom(); await T(1300); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'wire') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-grow', col: '#5fd0ff' }; refresh(); toast(`${cityName(f.c)}: the lights at ${P(st, f.c, f.at).name} blink in a new, polite rhythm. A wired block.`, 'bad'); Snd.radio(); await T(800); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'flicker') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: A.TELL }; refresh(); const tl = R.TELLS.find(t => t.id === f.tell) || R.TELLS[0]; toast(`📻 ${cityName(f.c)}: ${tl.name.toLowerCase()} on your ${R.UNIT.human[f.uk].one} at ${W.label(P(st, f.c, f.at).name)}.`, 'guide'); Snd.radio(); await T(900); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'spring') { follow(f.c); S.beat = { c: f.c, at: f.at }; S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: A.TELL }; refresh(); banner('Your gear turns', `${cityName(f.c)}: your ${R.UNIT.human[f.uk].one} at ${P(st, f.c, f.at).name} follows other orders now`, '#5fd0ff'); Snd.alarm(); await T(1600); S.beat = null; delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'unhijack') { follow(f.c); toast(`🔌 ${cityName(f.c)}: the signal is cut. Your gear at ${P(st, f.c, f.at).name} answers you again.`, 'good'); Snd.flag(); return T(700); }
    if (f.k === 'springFail') { toast(`${cityName(f.c)}: a signal reached for your gear and found nothing to hold.`, 'good'); return T(500); }
    if (f.k === 'dark') { follow(f.c); refresh(); banner(f.on ? `${cityName(f.c)} goes dark` : `${cityName(f.c)} lights up`, f.on ? 'Every signal cut: no hijacks, but no Rally and no sharing intel' : 'Radios and the tower back on', f.on ? '#8d9bb0' : '#ffd27a'); Snd.radio(); return T(1300); }
    // stage 3: pods and captives, walls, rage
    if (f.k === 'pod') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-grow', col: '#ff9ccf' }; refresh(); toast(`${cityName(f.c)}: glossy pods swell out of ${P(st, f.c, f.at).name}. A cluster pod.`, 'bad'); Snd.build(); await T(800); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'held') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: '#ff9ccf' }; refresh(); toast(`🍇 ${cityName(f.c)}: ${f.num} sealed into ${P(st, f.c, f.at).name}. ${R.POD.timer} rounds to get them out.`, 'bad'); Snd.bad(); await T(900); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'shipOff') { follow(f.c); S.beat = { c: f.c, at: f.at }; S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: '#a8326e' }; refresh(); banner(`${f.num} shipped off`, `${cityName(f.c)}: from ${P(st, f.c, f.at).name}, gone for good`, '#c2457f'); Snd.lose(); await T(1700); S.beat = null; delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'podBurst') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-dust', col: '#ff9ccf' }; refresh(); banner(f.num ? 'Rescued in time' : 'Pod burst open', `${cityName(f.c)}: ${f.num ? `${f.num} freed from the pod at ${P(st, f.c, f.at).name}` : `the pod at ${P(st, f.c, f.at).name} is an empty husk`}`, '#7dff9a'); Snd.win(); await T(1500); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'podFree') { if (f.how !== 'rescue') toast(`${cityName(f.c)}: ${f.num} captive${f.num > 1 ? 's' : ''} get away from the wreck of ${P(st, f.c, f.at).name}.`, 'good'); else if (!S.fxq.some(q => q.k === 'podBurst' && q.c === f.c && q.at === f.at)) { follow(f.c); banner('Rescued in time', `${cityName(f.c)}: ${f.num} freed at ${P(st, f.c, f.at).name}`, '#7dff9a'); Snd.win(); return T(1300); } return T(400); }
    if (f.k === 'wall') {
      // the walls that go up together, shown together
      const ws = [f]; while (S.fxq.length && S.fxq[0].k === 'wall') ws.push(S.fxq.shift());
      const c = ws.some(w => w.c === S.city) ? S.city : ws[0].c; follow(c); const mine = ws.filter(w => w.c === c), C = E.CITY(st, c);
      S.flashE = {}; for (const w of mine) S.flashE[c + ':' + w.e] = 1; refresh(); Snd.build();
      const ring = mine.filter(w => w.ring).length; toast(`🧱 ${cityName(c)}: ${mine.length > 1 ? `${mine.length} walls go up` : `a wall goes up between ${C.spaces[C.edges[mine[0].e].a].name} and ${C.spaces[C.edges[mine[0].e].b].name}`}${ring ? ` (${ring > 1 ? ring + ' of them' : 'one'} on a road into your tower or a gateway)` : ''}.`, ring ? 'bad' : '');
      await T(1000); S.flashE = {}; return;
    }
    if (f.k === 'breach') { follow(f.c); S.flashE = { [f.c + ':' + f.e]: 1 }; S.flash[f.c + ':' + f.at] = { cls: 'fx-dust', col: '#e9dfc4' }; refresh(); toast(`🔨 ${cityName(f.c)}: your crew knocks down the wall ${W.label(P(st, f.c, f.at).name)}-${W.label(P(st, f.c, f.to).name)}${f.num > 1 ? ` and ${f.num - 1} more` : ''}${f.lost ? '. The rubble takes one of them.' : '.'}`, 'good'); Snd.boom(); await T(900); S.flashE = {}; delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'enraged') { follow(f.c); refresh(); banner(`${cap1(E.alienName(st, f.c, f.s))} in ${cityName(f.c)} are ${f.more ? 'angrier still' : 'enraged'}!`, 'They hit harder and land more while it lasts. Why? The Field Guide\'s "Provoked by".', '#ff5a4a'); Snd.alarm(); return T(1900); }
    if (f.k === 'calm') { toast(`${cityName(f.c)}: ${E.alienName(st, f.c, f.s)} calm down.`, 'good'); return T(500); }
    if (f.k === 'witness') { toast(`🗣 ${cityName(f.c)}: ${f.name}, who ${(R.WITNESS.how || {})[f.from] || 'got away'}, saw them up close${f.muddled ? ' (but is muddled)' : ''}. See the Field Guide.`, 'guide'); return T(600); }
    if (f.k === 'warEnd') return T(300);
  }

  // ================= the Field Guide =================
  // A card per alien race in this city: its 10 traits (names shown from the start), each a big dropdown on a phone
  // and a compact grid on a wide screen. Clues strike values out; your picks are kept on this device; Share intel
  // sends them (all right: verified ✓ and locked; any wrong: you're told how many, and pay for it).
  const pickKey = (c, s) => c + ':' + s;
  function picksOf(c, s) { return S.picks[pickKey(c, s)] || (S.picks[pickKey(c, s)] = {}); }
  function savePicks() { if (S.game) store.set('ls:picks:' + S.game.gid, S.picks); }
  // the progress meter's history, as a strip (▲ rises, ▼ drops)
  function meterHTML(st, s) {
    const ph = st.seats[s].ph || []; if (!ph.length) return '';
    const last = ph[ph.length - 1].p;
    return `<div class="meter" aria-label="Their progress: ${last} percent"><div style="font-size:12px;margin-bottom:2px"><span class="term" data-term="progress">Their progress</span> toward taking the city</div><div class="mbar"><i style="width:${last}%"></i><span>${last}%</span></div><div class="mhist"><span style="min-width:0;margin-right:4px">Round:</span>${ph.slice(-12).map(h => `<span class="${h.d > 0 ? 'up' : h.d < 0 ? 'down' : ''}" title="Round ${h.r}: ${h.p}%">${h.d > 0 ? '▲' : h.d < 0 ? '▼' : '·'}<small>${h.r}</small></span>`).join('')}</div></div>`;
  }
  // the provoked meter's history: when it was enraged (the reason is a trait you work out)
  function rageHTML(st, s) {
    const rg = (st.seats[s].rg || []).slice(-12), on = E.enraged(st, s);
    return `<div class="rage ${on ? 'on' : ''}" aria-label="${on ? 'Enraged' : 'Calm'}"><b>Mood: ${on ? `😠 <span class="term" data-term="rage">Enraged</span>` : '😐 Calm'}</b>${rg.map(h => `<span class="${h.n ? 'up' : ''}" title="Round ${h.r}${h.n ? ': provoked' : ''}">${h.n ? '😠' : '·'}<small>${h.r}</small></span>`).join('')}</div>`;
  }
  function knowBar(k) {
    return `<div class="kbar" aria-label="${k.count} of ${k.total} traits confirmed">${Array.from({ length: k.total }, (x, i) => `<i class="${i < k.count ? 'on' : ''}${i === R.KNOW.counters - 1 ? ' five' : ''}"></i>`).join('')}<span>${k.count} of ${k.total} confirmed${k.full ? ' · FULLY KNOWN' : k.unlocked ? ' · counter-moves work' : ` · counter-moves at ${R.KNOW.counters}`}</span></div>`;
  }
  // the ✗ lines under a battle's "why": what the Field Guide has crossed out (tap: that trait in the Field Guide)
  function notHTML(NW, f) {
    if (!NW || !NW.all.length) return '';
    const first = (NW.groups[0] && NW.groups[0].items[0]) || NW.notAfter[0] || NW.all[0], more = NW.more ? ` <i>+${NW.more} more in the Field Guide</i>` : '';
    const a = NW.groups.length ? `<span>✗ This battle rules out: ${NW.groups.map(g => esc(g.text)).join('; ')}</span>` : '';
    const b = NW.notAfter.length ? `<span>✗ Not after (crossed out): ${NW.notAfter.map(q => esc(q.text)).join(', ')}</span>` : '';
    return `<button class="bnot" data-trait="${f.c}:${f.s}:${first.f}" aria-label="What they are not: open the Field Guide">${a}${b}${more}</button>`;
  }
  // open the Field Guide at one trait of one race (and pulse it)
  function openTrait(c, s, f) {
    fieldGuide(c);
    setTimeout(() => { const el2 = document.getElementById(`fs-${s}-${f}`); const fld = el2 && el2.closest('.fld'); if (fld) { fld.scrollIntoView({ block: 'center' }); fld.classList.add('pulse'); } }, 60);
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-cardi]'); if (!b || +b.dataset.cardi < 0) return; cardReader(+b.dataset.cardi); });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-trait]'); if (!b) return; const [c, s, f] = b.dataset.trait.split(':'); openTrait(+c, +s, f); });
  function fieldGuide(c0) {
    const st = S.game; S.guideCity = c0 == null ? S.city : c0;
    const o = overlay('<div class="guide" role="dialog" aria-label="Field Guide"></div>');
    const box = o.querySelector('.guide');
    const draw = () => {
      const st = S.game, c = S.guideCity, g = st.guide[c] || {}, me = S.viewer;
      let h = `<h2>📖 Field Guide <small>${esc(cityName(c))} cell · round ${st.round}</small></h2><div class="classif">EYES ONLY</div>`;
      h += `<div class="gtabs" role="tablist">${st.cities.map((x, k) => `<button role="tab" data-c="${k}" aria-selected="${k === c}">${esc(E.CITY(st, k).name)}${E.cutOff(st, k) && x.status === 'fight' ? ' ✂' : ''}</button>`).join('')}</div>`;
      // an alien seat: what the humans have verified about it, city by city, and its own values
      if (me > 0) {
        const V = vaultOf(me);
        h += `<p>You are <b>${esc(V ? R.races[V.race].name : 'an alien')}</b>. What the humans have confirmed about you:</p><ul>${st.cities.map((x, k) => { const kk = E.knowledge(st, k, me); return `<li>${esc(E.CITY(st, k).name)}: ${kk.count} of ${kk.total}${kk.full ? ' (fully known)' : kk.unlocked ? ' (their counters work)' : ''}</li>`; }).join('')}</ul>`;
        if (V && V.vals) h += `<div class="fields mine">${st.seats[me].fields.filter(f => f !== 'marks').map(f => `<div class="fld"><b>${esc(R.FIELDS[f].name)}</b><span class="val">${esc(H.valueName(f, V.vals[f]))}</span></div>`).join('')}</div>${meterHTML(st, me)}`;
      }
      const seat = st.cities[c].seat, species = Object.keys(g).map(Number).filter(s => g[s].seen);
      if (me === HUMAN && !species.length) h += `<p>No aliens sighted here yet. Their ${R.KNOW.active} traits show once you meet them. Clues come from battles, their progress, bonuses, wrecks, captives, scouts, intel and witnesses (people you rescue).</p>`;
      if (me === HUMAN) h += `<p class="gintro"><b>What this is for:</b> working out how these aliens fight. Clues cross out what a trait <i>can't</i> be, and each ✗ says which clue did it. Pick what you think, then <b>Share intel</b> to confirm 5 at once: confirmed traits unlock counter-moves and warnings. <button class="linkbtn" id="fgWhat">More</button></p>`;
      const d = draftOf(HUMAN, 'plan'), shares = (d && d.plan && d.plan.share) || [];
      const canShare = me === HUMAN && st.wait && st.wait.kind === 'plan' && st.wait.seal[HUMAN] == null && seatIsMine(HUMAN);
      if (me === HUMAN) for (const s of species) {
        const e = g[s], k = E.knowledge(st, c, s), L = looks(st, c, s), mk = st.seats[s].mark, pk = picksOf(c, s);
        const mname = (t, id) => (R.MARKS[t].find(m => m.id === id) || {}).name || id;
        h += `<div class="gsp"><div class="sil">${A.alien('g', { sig: L.sig, mk: mk.g, col: L.col })}</div><div><h3>The ${esc(L.who)}</h3><div class="marks">Signature: ${esc(mname('sig', mk.sig))}.</div>${knowBar(k)}${s === seat ? meterHTML(st, s) + rageHTML(st, s) : ''}</div></div>`;
        h += `<div class="fields">`;
        for (const f of st.seats[s].fields) {
          const F = R.FIELDS[f], ver = k.ver[f];
          if (f === 'marks') { const seenK = (e.mk || []); h += `<div class="fld ${ver ? 'ver' : ''}"><label>${esc(F.name)} ${ver ? '✓' : ''}</label><div class="sub">${['g', 'h', 'f'].map(t => seenK.includes(t) ? `${esc(mname(t, mk[t]))} (${t === 'g' ? 'ground' : t === 'h' ? 'heavy' : 'flyer'})` : '').filter(Boolean).join('; ') || 'Not seen yet'}${ver ? '' : ' · confirmed once two kinds are seen'}</div></div>`; continue; }
          const out = (e.fo || {})[f] || [], single = (e.fs || {})[f] || [], left = F.values.filter(v => !out.includes(v));
          const nk = `${c}:${s}:${f}`, fresh = S.newClues && S.newClues[nk] != null;
          if (ver != null) { const po = H.payoff(st, c, s, f, ver); h += `<div class="fld ver${fresh ? ' pulse' : ''}"><label>${esc(F.name)} ✓</label><div class="locked">${esc(H.valueName(f, ver))}</div><div class="sub ctr ${po.now ? 'now' : ''}">🗝 ${esc(po.text)}</div></div>`; continue; }
          if (pk[f] != null && out.includes(pk[f])) delete pk[f];
          const opts = `<option value="">${left.length === 1 ? 'Only one left: pick it' : `? (${left.length} left)`}</option>` + F.values.map(v => `<option value="${esc(v)}" ${out.includes(v) ? 'disabled' : ''} ${pk[f] === v ? 'selected' : ''}>${out.includes(v) ? '✗ ' : ''}${esc(H.valueName(f, v))}${single.includes(v) && !out.includes(v) ? ' (unconfirmed tip: maybe not)' : ''}</option>`).join('');
          // the evidence: every crossed-out value and every tip, with the clue behind it
          const evs = out.map(v => ({ v, x: true, e: H.evidence(st, c, s, f, v) })).concat(single.filter(v => !out.includes(v)).map(v => ({ v, x: false, e: H.evidence(st, c, s, f, v, { single: true }) }))).sort((a, b) => (b.e.r || 0) - (a.e.r || 0));
          const warnP = pk[f] ? H.pickWarning(st, c, s, f, pk[f]) : null, leftTxt = left.length <= 3 && left.length > 1 ? `Still possible: ${left.map(v => H.valueName(f, v)).join(', ')}.` : left.length === 1 ? `Only "${H.valueName(f, left[0])}" is left: pick it.` : '';
          h += `<div class="fld ${pk[f] ? 'picked' : ''}${fresh ? ' pulse' : ''}"><label for="fs-${s}-${f}">${esc(F.name)}${fresh ? ' <span class="newc">🔎 new clue</span>' : ''}</label><select id="fs-${s}-${f}" data-f="${f}" data-s="${s}">${opts}</select><div class="sub">${esc(H.fieldLine(f))}${leftTxt ? ' ' + esc(leftTxt) : ''}</div>${warnP ? `<div class="sub pwarn">⚠ ${esc(warnP)}</div>` : ''}${me === HUMAN ? `<details class="howto"${S.howOpen === s + ':' + f ? ' open' : ''}><summary>🔬 How to find out</summary><p>${esc(H.howToFind(st, c, s, f))}</p></details>` : ''}${evs.length ? `<details class="evid" ${fresh ? 'open' : ''}><summary>${(() => { const nt = single.filter(v => !out.includes(v)).length, a = out.length ? `✗ ${out.length} crossed out` : '', b = nt ? `? ${nt} unconfirmed tip${nt > 1 ? 's' : ''}` : ''; return [a, b].filter(Boolean).join(', '); })()}: why?</summary><ul>${(() => { const gs = new Map(); for (const q of evs) { const k2 = q.e.key + (q.x ? '' : ':tip'); if (!gs.has(k2)) gs.set(k2, { head: q.e.head, tip: !q.x, vals: [] }); gs.get(k2).vals.push(q); } return [...gs.values()].map(g => `<li class="${g.tip ? 'tip' : ''}">${esc(g.head)}<span class="evv">${g.vals.map(q => `<b>${g.tip ? '?' : '✗'} ${esc(H.valueName(f, q.v))}</b>${q.e.why ? ` <i>(${esc(q.e.why)})</i>` : ''}`).join(' ')}</span></li>`).join(''); })()}</ul></details>` : '<div class="sub">No clue yet: battles, witnesses and studied wrecks will cross values out.</div>'}</div>`;
        }
        h += `</div>`;
        // Share intel: needs 5 filled (verified plus your picks)
        const nPick = Object.keys(pk).filter(f => k.ver[f] == null).length, filled = k.count + nPick, on = shares.find(q => q.c === c && q.s === s);
        if (s === seat && !k.full) {
          h += `<div class="sharerow"><button class="btn ${on ? 'go' : ''}" data-share="${s}" ${canShare ? '' : 'aria-disabled="true"'}>${on ? '✓ Sharing intel this round (tap to cancel)' : `📡 Share intel: check my guesses (${filled} of ${R.KNOW.share})`}</button><span>${canShare ? `Takes ${esc(cityName(c))}'s round: your troops there hold still. All right: confirmed. Any wrong: you're told how many, and it costs you.` : 'You can share intel while giving orders.'}</span></div>`;
          learnTip('ui:share');
        }
        if (k.full && k.weak) h += `<p class="gfacts">Fully known: the tide turns here. Their weakness also opens up.</p>`;
        // witnesses: people you recovered, and what they saw
        const wl = (st.wit || []).filter(q => q.c === c && q.s === s).slice(-5).reverse();
        if (wl.length) h += `<h3 style="font:400 17px var(--type);margin:10px 0 0">🗣 Witnesses</h3><ul class="wit">${wl.map(q => `<li class="${q.muddled ? 'mud' : ''}"><b>Witness: ${esc(q.name)}</b> <span style="font-size:12px">(${esc(R.WITNESS.how[q.from] || '')}, round ${q.r})</span><br>${q.f ? `"${esc((q.muddled ? R.WITNESS.muddledQuote : (R.WITNESS.quote[q.f] || R.WITNESS.quote.other)).replace('{v}', H.valueName(q.f, q.v)))}" <span style="font-size:12px">(${esc(R.FIELDS[q.f].name)}${q.muddled ? ': muddled, unconfirmed' : ''})</span>` : q.muddled ? '"I... I don\'t remember. Sorry."' : '<i>Still talking: their clue comes in at the next spotting.</i>'}</li>`).join('')}</ul>`;
        const tw = k.ver.team; if (tw) h += `<p class="gfacts">${esc(R.TEAMWORK[tw].name)}: ${esc(R.TEAMWORK[tw].line)}${['thrives', 'leans', 'leader'].includes(tw) ? ' Cut its link: it is weaker alone.' : tw === 'lone' ? ' Leave its link alone: it fights better cut off.' : ''}</p>`;
      }
      // tells: how your own gear looks once something else is listening through it
      if (me === HUMAN) { const fl = (st.flk || []).filter(f => f.c === c).slice(-4).reverse(); h += `<div class="tells"><b>📻 Tells on your own gear</b><span>If a mind reaches your Technicals or Scouts, they keep your colours but show a tell: ${R.TELLS.map(t => esc(t.name.toLowerCase())).join('; ')}. Going dark cuts every signal in a city.</span>${fl.length ? `<span>Seen here: ${fl.map(f => { const u = st.u.find(q => q.id === f.id); return `R${f.r} ${u ? esc(R.UNIT.human[u.k].one) : 'gear'}`; }).join(', ')}</span>` : ''}</div>`; }
      h += `<div class="ends" style="justify-content:space-between"><span style="font-size:12px">${me === HUMAN ? 'Crossed-out values can\'t be picked. Cities whose tower you hold share what is confirmed by radio.' : ''}</span><button class="btn go" data-close>Close</button></div>`;
      box.innerHTML = h;
      const fw = box.querySelector('#fgWhat'); if (fw) fw.onclick = guideIntro;
      // the new clues are seen now: they pulse this time only
      if (me === HUMAN && S.newClues) for (const key of Object.keys(S.newClues)) if (key.startsWith(c + ':')) delete S.newClues[key];
      box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { S.guideCity = +b.dataset.c; draw(); });
      box.querySelectorAll('select[data-f]').forEach(sel => sel.onchange = () => { const pk = picksOf(S.guideCity, +sel.dataset.s); if (sel.value) pk[sel.dataset.f] = sel.value; else delete pk[sel.dataset.f]; savePicks(); Snd.pick(); const dd = draftOf(HUMAN, 'plan'); if (dd && dd.plan && dd.plan.share) { const q = dd.plan.share.find(z => z.c === S.guideCity && z.s === +sel.dataset.s); if (q) q.picks = sharePicksNow(S.guideCity, +sel.dataset.s); } draw(); });
      box.querySelectorAll('[data-share]').forEach(b => b.onclick = () => toggleShare(S.guideCity, +b.dataset.share, draw));
      box.querySelector('[data-close]').onclick = () => closeOverlay(o);
    };
    draw();
    if (S.viewer === HUMAN && !store.get('ls:fgIntro', null)) { store.set('ls:fgIntro', 1); guideIntro(); }
  }
  // what the Field Guide is for: shown the first time it opens, and from "More" on its top line
  function guideIntro() {
    sheet(`<h2>📖 The Field Guide</h2><p><b>A deduction sheet.</b> Every war, each alien race rolls 10 secret traits: when it strikes first, whether it takes prisoners, what it is after, what enrages it, and so on. They change every war, so you work them out each time.</p><ul class="gl"><li><b>Clues cross values out.</b> A battle, a witness, a studied wreck or their progress bar shows what a trait <i>can't</i> be. Tap "why?" under a trait to see which clue crossed each one out.</li><li><b>You pick, then check.</b> Pick what you think each trait is. <b>Share intel</b> checks 5 picks at once: all right and they are confirmed.</li><li><b>Confirmed traits pay off.</b> Some work at once: "Strongest against" and "Weakest against" flag good and bad matchups, "Motive" shows their likely targets on the map, "Provoked by" and "Rewarded by" warn you before a plan feeds them. With 5 confirmed, counter-moves start: you strike first when they would, keep your people from being taken, and more. All 10: the tide turns.</li></ul><div class="ends"><button class="btn go" data-close>Got it</button></div>`);
  }
  function sharePicksNow(c, s) { const st = S.game, k = E.knowledge(st, c, s), pk = picksOf(c, s), out = {}; for (const f in pk) if (k.ver[f] == null && st.seats[s].fields.includes(f)) out[f] = pk[f]; return out; }
  function toggleShare(c, s, after) {
    const st = S.game; if (!(st.wait && st.wait.kind === 'plan' && st.wait.seal[HUMAN] == null && seatIsMine(HUMAN))) return toast('You can share intel while planning.', 'bad');
    const d = newDraft(HUMAN, 'plan'); d.plan.share = d.plan.share || [];
    const i = d.plan.share.findIndex(q => q.c === c);
    if (i >= 0) { d.plan.share.splice(i, 1); if (!d.plan.share.length) delete d.plan.share; Snd.pick(); keepDrafts(); after && after(); return refresh(); }
    const q = { c, s, picks: sharePicksNow(c, s) }, keep = d.plan.orders.filter(o => !o.ids.some(id => { const u = st.u.find(z => z.id === id); return u && u.c === c; }));
    const err = E.shareError(st, d.plan.share.concat([q]), keep); if (err) { toast(err, 'bad'); Snd.bad && Snd.bad(); if (!d.plan.share.length) delete d.plan.share; return; }
    if (keep.length !== d.plan.orders.length) toast(`Your orders in ${cityName(c)} are cleared: sharing takes the city's round.`);
    d.plan.orders = keep; d.plan.share.push(q); Snd.build(); keepDrafts(); after && after(); refresh();
  }
  // the Share intel moment: each field stamped ✓ in turn, or a red INTEL WRONG and its penalty
  async function intelBeat(f) {
    const st = S.game, names = (f.fields || []).map(q => R.FIELDS[q] ? R.FIELDS[q].name : q);
    const o = overlay(`<div class="guide intel" role="dialog" aria-label="Share intel"><h2>📡 Share intel <small>${esc(cityName(f.c))}</small></h2><ul class="ilist">${names.map(n => `<li>${esc(n)}<b></b></li>`).join('')}</ul></div>`);
    const lis = [...o.querySelectorAll('.ilist li')];
    for (const li of lis) { await T(S.fast ? 60 : 380); li.classList.add('chk'); li.querySelector('b').textContent = f.ok ? '✓' : '?'; Snd.pick(); }
    await T(S.fast ? 80 : 300);
    const box = o.querySelector('.guide'), sEl = el('div', 'stamp' + (f.ok ? ' ok' : ''), f.ok ? 'VERIFIED' : `INTEL WRONG: ${f.wrong}`); box.appendChild(sEl);
    if (!f.ok) { const pen = R.INTEL_PENALTY.find(p => p.id === f.pen); box.appendChild(el('p', 'penl', `${f.wrong} of your ${f.num} picks ${f.wrong > 1 ? 'are' : 'is'} wrong, not which. ${pen ? esc(pen.name + ': ' + pen.line) : ''}`)); Snd.bad(); }
    else {
      lis.forEach(li => li.classList.add('ok')); Snd.win();
      // what the confirmed traits unlock, in plain words
      if (S.viewer === HUMAN) { const pay = (f.fields || []).map(q => { const v = E.knowledge(st, f.c, f.s).ver[q]; return v == null ? '' : `<li><b>${esc(R.FIELDS[q].name)}: ${esc(H.valueName(q, v))}.</b> ${esc(H.payoff(st, f.c, f.s, q, v).text)}</li>`; }).filter(Boolean); if (pay.length) { box.appendChild(el('div', 'payoff', `<h3>Now you know</h3><ul>${pay.join('')}</ul><button class="btn go small" id="payOk">Got it</button>`)); let go; const tap = new Promise(r => { go = r; }); box.querySelector('#payOk').onclick = () => go(); await Promise.race([tap, T(S.fast ? 900 : 6500)]); } }
    }
    // a wrong share: forget those picks, so the player thinks again
    if (!f.ok) { const pk = picksOf(f.c, f.s); for (const q of f.fields || []) delete pk[q]; savePicks(); }
    await T(S.fast ? 300 : 1900); closeOverlay(o);
  }

  // ================= the overview: three cities, the human lines, the alien links as the viewer knows them =================
  function overview() {
    const st = S.game, me = S.viewer, V = vaultOf(me);
    const pos = [[70, 60], [290, 60], [180, 200]];
    let svg = `<svg viewBox="0 0 360 250" role="img" aria-label="The three cities and the links between them">`;
    // alien links: the human's view is a guess (dotted) until a city goes quiet; an alien sees its own network
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
      if (!st.cities[a] || !st.cities[b]) continue;
      const sa = st.cities[a].seat, sb = st.cities[b].seat, broken = st.seats[sa].quiet || st.seats[sb].quiet;
      const [x1, y1] = pos[a], [x2, y2] = pos[b], alienView = me > 0 && (sa === me || sb === me);
      const mx = (x1 + x2) / 2 + (b === 2 ? (a === 0 ? -34 : 34) : 0), my = (y1 + y2) / 2 + (b === 2 ? 0 : 44);
      svg += `<path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="#c59cff" stroke-width="${alienView && !broken ? 4 : 3}" stroke-dasharray="${broken ? '3 12' : alienView ? '' : '4 7'}" opacity="${broken ? 0.4 : 0.85}"/>`;
      svg += `<text x="${mx}" y="${my + (b === 2 ? 0 : 6)}" font-size="17" text-anchor="middle" fill="#c59cff" font-family="Barlow Condensed,sans-serif" paint-order="stroke" stroke="#0f1724" stroke-width="4">${broken ? '✕' : alienView ? 'your link' : '?'}</text>`;
    }
    for (const L of st.lines) {
      const [x1, y1] = pos[L.a], [x2, y2] = pos[L.b], open = E.lineOpen(st, L, L.a) || E.lineOpen(st, L, L.b);
      svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${L.blown ? '#d8433a' : open ? '#ffd27a' : '#6a7686'}" stroke-width="${L.t === 'rail' ? 4 : 7}" stroke-dasharray="${L.blown ? '6 6' : L.t === 'rail' ? '12 5' : ''}"/>`;
      svg += `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 9}" font-size="17" text-anchor="middle" fill="${open ? '#ffd27a' : '#c9d3df'}" font-family="Barlow Condensed,sans-serif" paint-order="stroke" stroke="#0f1724" stroke-width="4">${L.t === 'hwy' ? '🛣' : '🚆'} ${L.blown ? 'blown' : open ? 'open' : 'cut'}</text>`;
    }
    st.cities.forEach((cs, c) => {
      const [x, y] = pos[c], col = cs.status === 'fallen' ? '#d8433a' : cs.status === 'freed' ? '#7dff9a' : E.cutOff(st, c) ? '#ff9a6a' : '#ffd27a';
      svg += `<g data-c="${c}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="34" fill="#1b2738" stroke="${col}" stroke-width="3"/><text x="${x}" y="${y + 2}" font-size="22" font-weight="800" text-anchor="middle" fill="${col}" font-family="Barlow Condensed,sans-serif">${esc(E.CITY(st, c).short)}</text><text x="${x}" y="${y + 21}" font-size="14" text-anchor="middle" fill="#e8eef6" font-family="Barlow Condensed,sans-serif">${cs.status === 'fallen' ? 'fallen' : cs.status === 'freed' ? 'free' : E.cutOff(st, c) ? '✂ cut off' : 'holding'}</text></g>`;
    });
    svg += '</svg>';
    const cards = st.cities.map((cs, c) => {
      const s = cs.seat, seat = st.seats[s], k = E.knowledge(st, c, s), L = looks(st, c, s);
      const who = me === s && V ? R.races[V.race].name + ' (you)' : k.id || L.race ? R.races[k.id || L.race].name : 'The ' + L.who;
      const nodes = me === s && V ? `${V.nodes.length - seat.nd.filter(Boolean).length} of your ${V.nodes.length} beacons live` : `${seat.nk.length} alien beacon${seat.nk.length === 1 ? '' : 's'} found, ${seat.nd.filter(Boolean).length} destroyed`;
      return `<div class="who" style="--c:${L.col}" data-c="${c}" role="button"><div style="flex:1"><b>${esc(cityName(c))}</b> · ${cs.status === 'fallen' ? '☠ fallen' : cs.status === 'freed' ? '🕊 free' : 'alien hold ' + cs.grip}<br><small>📡 Tower: ${E.towerHeld(st, c) ? 'yours' : cs.tower === 'gone' ? 'destroyed' : 'lost'} · Lines: ${E.isolated(st, c) ? 'cut (no troop moves)' : 'open'}${E.silent(st, c) && cs.status === 'fight' ? ' · no radio: no shared notes, no Reinforcements' : ''}${cs.dark && cs.status === 'fight' ? ' · 🌑 dark' : ''}<br>${esc(who)} · ${esc(nodes)}${seat.quiet ? ' · gone quiet' : ''}${E.enraged(st, s) && cs.status === 'fight' ? ' · 😠 enraged' : ''}${(cs.wall || []).some(w => w != null) ? ` · 🧱 ${(cs.wall || []).filter(w => w != null).length} walls` : ''}${(st.caps || []).some(q => q.c === c) ? ` · 🍇 ${(st.caps || []).filter(q => q.c === c).reduce((n, q) => n + q.n, 0)} held` : ''} · ${k.count} of ${k.total} traits confirmed${(seat.ph || []).length ? ` · their progress ${seat.ph[seat.ph.length - 1].p}%` : ''}${me === HUMAN && k.ver.team ? (['thrives', 'leans', 'leader'].includes(k.ver.team) ? ' · cut this link: they\'re weaker alone' : k.ver.team === 'lone' ? ' · they fight better cut off' : '') : ''}</small></div></div>`;
    }).join('');
    const o = overlay(`<div class="sheet ovw"><h2>The three cities</h2>${svg}<div class="ovkey"><span>🛣 highway</span><span>🚆 rail</span><span style="color:#c59cff">┄ alien link: a guess until its beacons fall</span></div>${cards}<div class="ends"><button class="btn go" data-close>Back</button></div></div>`);
    o.querySelectorAll('[data-c]').forEach(g => g.addEventListener('click', () => { S.city = +g.dataset.c; closeOverlay(o); refresh(); }));
  }
  // ================= the end =================
  function gameOver(force) {
    const st = S.game; if (!st || !st.result) return; if (S.overShown && !force) return; S.overShown = true;
    clearTimeout(S.botT); report(st);
    const res = st.result, Lv = R.LEVELS[res.level], human = S.viewer === HUMAN, won = human ? res.humansWin : !res.humansWin || st.cities[st.seats[S.viewer].c].status === 'fallen';
    const ach = store.get('ls:ach', {}); if (human || res.level === 'annihilation' || res.level === 'alien') { ach['lvl-' + res.level] = ach['lvl-' + res.level] || Date.now(); store.set('ls:ach', ach); }
    if (S.mode === 'online' && S.doc) Saves.forgetRoom(S.doc.code); else Saves.clearLocal();
    if (won) Snd.win(); else Snd.lose();
    const cityRow = (cs, c) => { const s = cs.seat, a = st.audit[s]; const race = a ? R.races[a.race].name : E.alienName(st, c, s); return `<tr><td><b>${esc(cityName(c))}</b></td><td>${cs.status === 'fallen' ? '☠ fallen' : cs.status === 'freed' ? '🕊 freed' : 'held'}</td><td>${esc(race)}</td><td>${a ? (a.ok ? '✓ fair play' : '⚠ ' + esc(a.problems.join('; '))) : '…'}</td></tr>`; };
    const before = st.cities.map((cs, c) => `<figure><figcaption>${esc(cityName(c))}: before</figcaption>${miniMap(st, c, true)}</figure><figure><figcaption>after</figcaption>${miniMap(st, c, false)}</figure>`).join('');
    const o = overlay(`<div class="sheet"><h2>${esc(Lv.name)}</h2><p>${esc(Lv.line)} ${res.humansWin ? 'The resistance wins the war.' : Lv.side === 'alien' ? 'The aliens win the war.' : 'Nobody wins outright.'} Round ${res.round}; ${st.missions} missions; ${st.cutoffs} cities cut off.</p>
      <table>${st.cities.map(cityRow).join('')}</table>
      <h3>Achievements</h3>${H.ACH.map(a => `<div class="ach ${ach[a.id] ? 'got' : 'no'}"><span>${ach[a.id] ? '🏅' : '🔒'}</span><div><b>${esc(a.name)}</b><br><small>${esc(a.line)}</small></div></div>`).join('')}
      <h3>The cities, before and after</h3><div class="endcity">${before}</div>
      <div class="ends"><button class="btn" id="eLog">Stay and look</button><button class="btn go" id="eNew">New war</button></div></div>`);
    o.querySelector('#eNew').onclick = () => { closeOverlay(o); showTitle(); };
    o.querySelector('#eLog').onclick = () => closeOverlay(o);
  }
  function miniMap(st, c, before) {
    const C = E.CITY(st, c), cs = st.cities[c];
    let s = `<svg viewBox="-4 -4 108 108" style="width:100%;height:auto;display:block">`;
    C.edges.forEach((e, i) => { const a = C.spaces[e.a], b = C.spaces[e.b], w = !before && (cs.wall || [])[i] != null; s += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${w ? '#e9dfc4' : '#8d9bb0'}" stroke-width="${w ? 2.4 : 1}" opacity="${w ? 0.95 : 0.5}"/>`; });
    C.spaces.forEach((p, x) => { const t = before ? 'ok' : cs.sp[x].t; const col = { ok: '#3a5a7a', rubble: '#7a6450', fire: '#ff6a2a', shell: before || cs.sp[x].tc !== 'stripped' ? '#55585f' : '#2e5a56', pen: '#e0913a', growth: '#8a6cff', caved: '#222', spire: '#3fb6a8', nest: '#9bc23a', scorched: '#1c1714', wired: '#5fd0ff', pod: '#a8326e' }[t] || '#3a5a7a'; s += `<circle cx="${p.x}" cy="${p.y}" r="5" fill="${col}"/>`; });
    return s + '</svg>';
  }
  function report(st) {
    if (S.reported) return; S.reported = true;
    const humanWon = st.result.humansWin;
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : S.mode === 'pass' ? 'pass' : 'bots', rounds: st.round,
      players: st.seats.map((p, i) => ({ name: p.name, cid: S.mode === 'online' ? (p.bot ? null : ((S.doc.seats.find(q => q.seat === i) || {}).cid || null)) : (p.bot ? null : (i === S.viewer ? ME : null)), bot: p.bot, local: seatIsMine(i), place: (i === HUMAN) === humanWon ? 1 : 2, won: (i === HUMAN) === humanWon })) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }

  // ================= small UI parts =================
  function clearBanner() { const b = $('#banner'); if (b) { b.classList.remove('show'); b.innerHTML = ''; } }
  function banner(title, sub, col) { const b = $('#banner'); b.innerHTML = esc(title) + (sub ? `<small>${esc(sub)}</small>` : ''); b.style.setProperty('--c', col || 'var(--amber)'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  // toasts never cover the map: a note about the city on screen flashes in the ticker (the dock's top line) for 3
  // seconds; notes about other cities stay in the radio log and the alert badge
  function toast(t, cls) {
    const txt = W.plain(t, S.game), onGame = !$('#game').classList.contains('hidden');
    if (!onGame) { const n = el('div', 'toast' + (cls ? ' ' + cls : ''), esc(txt)); Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); setTimeout(() => n.remove(), window.LS_TOAST_MS || 3000); return; }
    {
      const st = S.game; if (st) { const other = st.cities.some((cs, c) => c !== S.city && txt.startsWith(E.CITY(st, c).name + ':')); if (other) return; }
      const tk = $('#ticker'); if (!tk) return; tk.innerHTML = esc(txt.replace(st ? E.CITY(st, S.city).name + ': ' : '', '')); tk.className = 'flash' + (cls ? ' ' + cls : '');
      clearTimeout(toast.t); toast.t = setTimeout(() => { tk.className = ''; renderTicker(); }, window.LS_TOAST_MS || 3000); return;
    }
    const box = $('#toasts'); if ([...box.children].some(q => q.textContent === txt)) return;
    const n = el('div', 'toast' + (cls ? ' ' + cls : ''), esc(txt)); box.appendChild(n); while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, window.LS_TOAST_MS || 3000);
  }
  function overlay(html, cls) { const o = el('div', 'overlay' + (cls ? ' ' + cls : ''), html); $('#overlayRoot').appendChild(o); o.querySelectorAll('[data-close]').forEach(b => b.onclick = () => closeOverlay(o)); if (!cls) o.addEventListener('click', e => { if (e.target === o) closeOverlay(o); }); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function sheet(html) { return overlay(`<div class="sheet">${html}</div>`); }
  function confirmSheet(title, text, yes, fn) { const c = sheet(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn ghost" data-close>Not now</button><button class="btn war" id="yes">${esc(yes)}</button></div>`); c.querySelector('#yes').onclick = () => { closeOverlay(c); fn(); }; }
  function rules() { const o = sheet(`<h2>How to play</h2>${W.plain(H.rulesHTML())}<div class="ends"><button class="btn go" data-close>Got it</button></div>`); return o; }
  function achievements() { const ach = store.get('ls:ach', {}); sheet(`<h2>Achievements</h2><p>One for each way a war can end.</p>${H.ACH.map(a => `<div class="ach ${ach[a.id] ? 'got' : 'no'}"><span>${ach[a.id] ? '🏅' : '🔒'}</span><div><b>${esc(a.name)}</b><br><small>${esc(a.line)}</small></div></div>`).join('')}<div class="ends"><button class="btn go" data-close>Close</button></div>`); }
  function menu() {
    const learn = learnOn();
    const o = sheet(`<h2>Menu</h2><div class="wide"><button id="mRules">How to play</button><button id="mGlos">📖 Glossary: what the words mean</button><button id="mGuide">📖 Field Guide</button><button id="mOver">◎ The three cities</button><button id="mLog">📻 Radio log</button><button id="mPause">⏸ Pause</button><button id="mLearn">Learn as you go: ${learn ? 'on' : 'off'}</button><button id="mSimple">Simple map: ${S.simple ? 'on' : 'off'}</button><button id="mView">${S.view === '3d' ? '2D map' : '3D view'}</button><button id="mFast">Fast bots: ${S.fast ? 'on' : 'off'}</button><button id="mSound">Sound: ${Snd.on ? 'on' : 'off'}</button><button id="mTour">Replay the tour and tutorial</button><button id="mQuit">Save and quit to title</button></div><div class="ends"><button class="btn go" data-close>Back</button></div>`);
    const on = (id, fn) => { o.querySelector(id).onclick = () => { closeOverlay(o); fn(); }; };
    on('#mRules', rules); on('#mGlos', glossary); on('#mGuide', () => fieldGuide(S.city)); on('#mOver', overview); on('#mLog', radioLog); on('#mPause', pause);
    on('#mLearn', () => { store.set('ls:learn', learn ? 'off' : 'on'); if (learn) { S.tipQ = []; hideTip(); } menu(); });
    on('#mSimple', () => { S.simple = !S.simple; store.set('ls:simpleMap', S.simple); refresh(); menu(); });
    on('#mView', toggleView);
    on('#mFast', () => { S.fast = !S.fast; store.set('ls:fast', S.fast); menu(); });
    on('#mSound', () => { Snd.toggle(); sndLabel(); menu(); });
    on('#mTour', () => { store.set('ls:coach', null); startTour(); });
    on('#mQuit', () => { saveLocal(); Saves.flush(); showTitle(); });
  }
  $('#menuBtn').onclick = menu;
  // the glossary: every game term in one place; a dotted word anywhere opens its line
  function glossary() { sheet(`<h2>Glossary</h2><p>What the words in the game mean.</p><dl class="glos">${Object.keys(W.GLOSSARY).map(k => `<dt>${esc(W.GLOSSARY[k][0])}</dt><dd>${esc(W.GLOSSARY[k][1])}</dd>`).join('')}</dl><div class="ends"><button class="btn go" data-close>Close</button></div>`); }
  function explain(id, x, y) {
    const g = W.GLOSSARY[id] || (id === 'round' ? ['Round', 'Each round everyone places, then gives orders in secret, then it all happens at once.'] : null); if (!g) return;
    const pop = $('#pop'); pop.innerHTML = `<b>${esc(g[0])}</b>${esc(g[1])}`; pop.classList.remove('hidden');
    const w = pop.offsetWidth, h = pop.offsetHeight; pop.style.left = Math.max(6, Math.min(innerWidth - w - 6, x - w / 2)) + 'px'; pop.style.top = (y + h + 16 > innerHeight ? Math.max(6, y - h - 12) : y + 14) + 'px';
    clearTimeout(explain.t); explain.t = setTimeout(() => pop.classList.add('hidden'), 6000);
  }
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-term]');
    if (t && (t.classList.contains('term') || t.closest('.top'))) { e.preventDefault(); e.stopPropagation(); const r = t.getBoundingClientRect(); explain(t.dataset.term, r.left + r.width / 2, r.bottom); return; }
    $('#pop').classList.add('hidden');
  }, true);
  // a long press on anything with a meaning explains it too
  { let lp = null; document.addEventListener('touchstart', e => { const t = e.target.closest && e.target.closest('[data-term]'); if (!t) return; lp = setTimeout(() => { const r = t.getBoundingClientRect(); explain(t.dataset.term, r.left + r.width / 2, r.bottom); }, 520); }, { passive: true }); document.addEventListener('touchend', () => clearTimeout(lp), { passive: true }); }
  function pause() {
    if (S.mode === 'online') { if (S.room) S.room.edit(d => { d.paused = { by: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'The war waits. Your game is saved on this device.', resume: () => { S.paused = false; pump(); }, quit: () => { S.paused = false; showTitle(); }, quitLabel: 'Save and quit' });
  }
  function toggleView() {
    if (S.view === '2d') { if (!window.LSRender3D) return toast('3D isn\'t available on this device.'); try { if (!S.R3) S.R3 = window.LSRender3D.Renderer($('#cv3d'), { tap: x => onTap(x) }); S.view = '3d'; $('#cv3d').classList.remove('hidden'); $('#mapWrap').classList.add('hidden'); S.R3.resize(); } catch (e) { S.R3 = null; return toast('3D isn\'t available on this device.'); } }
    else { S.view = '2d'; $('#cv3d').classList.add('hidden'); $('#mapWrap').classList.remove('hidden'); }
    refresh();
  }

  // ---------- Easy start: you lead one city; a bot partner gives the orders in the other two ----------
  function easyFocus() {
    const ez = S.setup && S.setup.easy; if (!ez || !S.game || S.viewer !== HUMAN) return null;
    const st = S.game; if (st.cities[ez.focus] && st.cities[ez.focus].status === 'fight') return ez.focus;
    const c = st.cities.findIndex(cs => cs.status === 'fight'); if (c >= 0) ez.focus = c; return c >= 0 ? c : null;
  }
  // the human's plan plus the partner's (the human bot's) for the other cities: placements from cards that name another
  // city, and orders and Share intel for units elsewhere; whatever the rules refuse is left out
  function easyMerge(st, kind, plan) {
    const f = easyFocus(); if (f == null) return plan;
    const bot = B.humanPlan(st, kind).plan, out = JSON.parse(JSON.stringify(plan));
    if (kind === 'place') {
      const pools = E.humanPools(st);
      for (const q of bot.place || []) { const pool = pools.find(p => p.i === q[4]); if (!pool || pool.kind !== 'city' || pool.c === f) continue; const t = { place: out.place.concat([q]) }; if (!E.placeError(st, HUMAN, t)) out.place = t.place; }
      // Reinforcements when the focus city can't take them (its tower lost): the partner places them
      for (const q of bot.place || []) { const pool = pools.find(p => p.i === q[4]); if (!pool || pool.kind !== 'rally' || E.rallyOk(st, f)) continue; const t = { place: out.place.concat([q]) }; if (!E.placeError(st, HUMAN, t)) out.place = t.place; }
      return out;
    }
    const used = new Set(out.orders.flatMap(o => o.ids));
    for (const o of bot.orders || []) { const us = o.ids.map(id => st.u.find(u => u.id === id)); if (us.some(u => !u || u.c === f || used.has(u.id))) continue; const t = Object.assign({}, out, { orders: out.orders.concat([o]) }); if (!E.planError(st, HUMAN, t)) { out.orders = t.orders; o.ids.forEach(id => used.add(id)); } }
    for (const sh of bot.share || []) { if (sh.c === f || (out.share || []).some(q => q.c === sh.c)) continue; const t = Object.assign({}, out, { share: (out.share || []).concat([sh]) }); if (!E.planError(st, HUMAN, t)) out.share = t.share; }
    return out;
  }

  // ---------- the guided tour (the first war as the resistance) ----------
  function maybeTour() { if (S.viewer === HUMAN && !store.get('ls:tour', null) && S.game.round === 1) { S.tour = { i: 0, pending: 1 }; hideTip(); setTimeout(startTour, 600); } }
  function startTour() { if (Watch.on) return; S.tour = { i: 0 }; renderTour(); }
  function renderTour() {
    const box = $('#coach'); document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    if (!S.tour) { box.classList.add('hidden'); tourNote($('#advisors')); return; }
    const t = H.TOUR[S.tour.i]; box.classList.remove('hidden');
    box.innerHTML = `<p><b>${esc(t.t)}</b> (${S.tour.i + 1}/${H.TOUR.length})</p><p>${esc(t.x)}</p><div class="cb"><button class="btn small ghost" id="tSkip">Skip tour</button><span style="flex:1"></span><button class="btn small go" id="tNext">${S.tour.i + 1 < H.TOUR.length ? 'Next' : 'Done'}</button></div>`;
    tourNote($('#advisors')); const tg = document.querySelector(t.at); if (tg) tg.classList.add('coachHi');
    box.querySelector('#tSkip').onclick = () => { S.tour = null; store.set('ls:tour', 'done'); renderTour(); afterTour(); };
    box.querySelector('#tNext').onclick = () => { S.tour.i++; if (S.tour.i >= H.TOUR.length) { S.tour = null; store.set('ls:tour', 'done'); afterTour(); } renderTour(); };
  }
  // ---------- the first-turn tutorial: four "Try it" steps in the instruction line (it can be skipped and replayed) ----------
  function afterTour() { if (S.game && S.viewer === HUMAN && store.get('ls:coach', null) !== 'done' && S.game.phase === 'play') { S.coach = { i: S.game.step === 'place' ? 0 : 1 }; } showTip(); refresh(); }
  function coachEnd() { S.coach = null; store.set('ls:coach', 'done'); setTimeout(showTip, 50); }
  function coachLine(st, none) {
    const C = S.coach; if (!C || S.viewer !== HUMAN || !st.wait) return null; const w = st.wait, sealed = w.seal[HUMAN] != null;
    if (w.kind === 'place') { if (C.i > 0) return null; if (sealed) { C.i = 1; return null; } return none ? '<b>Try it (1 of 4):</b> no new troops this round, so there is nothing to place. Press <b>Done</b> to go on to your orders.' : '<b>Try it (1 of 4):</b> new troops! Tap one below, then a <b>green</b> space. Then <b>Done</b>.'; }
    if (w.kind !== 'plan') return null;
    if (C.i === 0) C.i = 1;
    const d = draftOf(HUMAN, 'plan'), has = d && d.plan && d.plan.orders.length;
    if (sealed) { if (C.i <= 3) C.i = 4; return null; }
    if (C.i === 1 && S.sel) C.i = 2;
    if (C.i <= 2 && has && !S.sel) C.i = 3;
    if (C.i === 1) return '<b>Try it (2 of 4):</b> tap your troops on the map (the ones ringed in <b>gold</b>).';
    if (C.i === 2) return S.sel ? '<b>Try it (3 of 4):</b> they can reach the <b>bright</b> spaces this round. Dimmed: too far or blocked (tap to see why). Tap a bright one.' : '<b>Try it (3 of 4):</b> tap your troops, then a bright space.';
    if (C.i === 3) return '<b>Try it (4 of 4):</b> order set (the dashed arrow). Press <b>Done</b>: everyone moves at once, and battles play out here.';
    return null;
  }
  function coachSkip(hint) { const b = el('button', 'linkskip', 'Skip tutorial'); b.id = 'coachSkip'; b.onclick = () => { coachEnd(); refresh(); }; const t = hint.querySelector('.txt'); (t || hint).appendChild(b); }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (S.playing) S.skip = true; hideCard(); } });
})();
