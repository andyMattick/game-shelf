/* Chasing Jesse James: the title and setup, turns and taps, the hand-over curtain, online rooms (Jesse's secret stays
 * on his own device), pause/save/continue, "your turn" alerts and results for the Game Shelf. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const JJ = window.JJ, Help = window.JJHelp, JG = window.JJG, GH = window.JJGHelp, Net = window.GameNet, Saves = window.GameSave, Snd = window.JJSound, STOP = JJ.STOP, GAME_ID = 'jesse-james';
  const adapter = Net.detect(), ME = Net.clientId(adapter.kind === 'local');
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } } };
  const MODE_COL = { w: '#efe3c4', h: '#d9b35c', s: '#3f9a58', t: '#d43c30', b: '#22252b', r: '#4a9ad8' };
  const MODE_WORD = { w: 'On foot', h: 'Horse', s: 'Stagecoach', t: 'Train', b: 'Back trail', r: 'Riverboat' };
  const MODE_LTR = { w: 'F', h: 'H', s: 'S', t: 'T', b: '?', r: 'R' };
  const DIR_ARROW = ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'];
  const fastBots = () => !!store.get('jj:fast', false);
  const S = { mode: null, game: null, room: null, doc: null, sel: null, plan: null, choice: null, curtainOK: null, botT: null, paused: false, overShown: false, reported: false, setup: null, mySeqs: new Set(), hover: null, pauseShown: false, acting: false,
    tour: null, tourAsked: null, vCache: null, iCache: null, intentShow: null, cardFor: null, cardSticky: false, dt: null, dsec: null, tickNow: new Set(), flowLog: [], tickLog: [], beats: new Set(), awayFrom: null, away: null };
  // ---------- what every button does (Andy, Dec 12, 2026: "explain what all the tabs do (on hover is fine)") ----------
  // Every button, tab and counter carries data-tip-t (its name), data-tip (what it does, what it costs, what the posse
  // sees) and, when it can't be used, data-why. A mouse gets a styled tip on hover; a finger gets it by pressing and
  // holding (the click after a hold is eaten), and the ? in the top bar lists every one on the screen.
  const tipA = (title, text, why) => ` data-tip-t="${esc(title)}" data-tip="${esc(text)}"${why ? ` data-why="${esc(why)}"` : ''}`;
  function setTip(e, title, text, why) { if (!e) return e; e.dataset.tipT = title; e.dataset.tip = text; if (why) e.dataset.why = why; else delete e.dataset.why; e.removeAttribute('title'); return e; }
  const tipBox = el('div', 'tipBox hidden'); tipBox.id = 'tipBox'; tipBox.setAttribute('role', 'tooltip'); document.body.appendChild(tipBox);
  const TIP = { for: null, t: null, held: false, mx: -1, my: -1, lp: null, upAt: 0 };
  function showTip(e, held) {
    TIP.for = e; TIP.held = !!held; const why = e.dataset.why;
    tipBox.innerHTML = `<b>${esc(e.dataset.tipT || '')}</b><span>${esc(e.dataset.tip || '')}</span>${why ? `<span class="why">✗ ${esc(why)}</span>` : ''}${held ? '<span class="tx">Tap anywhere to close.</span>' : ''}`;
    tipBox.classList.remove('hidden');
    const r = e.getBoundingClientRect(), W = innerWidth, H = innerHeight, bw = tipBox.offsetWidth, bh = tipBox.offsetHeight;
    let top = r.top - bh - 10, below = false; if (top < 6) { top = r.bottom + 10; below = true; } if (top + bh > H - 6) { top = Math.max(6, H - bh - 6); }
    const left = Math.max(6, Math.min(W - bw - 6, r.left + r.width / 2 - bw / 2));
    // (pictures, fault 6, Dec 25) in the game a note never lies on the choices it describes: a note for anything in the
    // side panel stands at the foot of the map, and a note for a map button stands beside it, over the map
    const stg = document.getElementById('stage'), gm = document.getElementById('game'), sr = stg && gm && !gm.classList.contains('hidden') ? stg.getBoundingClientRect() : null; let bar = false;
    if (sr && sr.height > 120 && e.closest) {
      if (e.closest('#side')) { const l2 = Math.max(6, Math.min(W - bw - 6, sr.left + sr.width / 2 - bw / 2)), t2 = Math.max(6, sr.bottom - bh - 8); if (t2 + bh <= r.top || l2 + bw <= r.left || l2 >= r.right || t2 >= r.bottom) { tipBox.style.left = Math.round(l2) + 'px'; tipBox.style.top = Math.round(t2) + 'px'; bar = true; } }
      else if (e.closest('#camBar')) { const vert = r.left > sr.left + sr.width * 0.6, l2 = vert ? r.left - bw - 10 : Math.max(6, Math.min(W - bw - 6, r.left + r.width / 2 - bw / 2)), t2 = vert ? Math.max(6, Math.min(H - bh - 6, r.top + r.height / 2 - bh / 2)) : r.top - bh - 10; if (l2 >= 6 && t2 >= 6) { tipBox.style.left = Math.round(l2) + 'px'; tipBox.style.top = Math.round(t2) + 'px'; bar = true; } }
    }
    tipBox.classList.toggle('bar', bar); if (bar) { tipBox.classList.remove('below'); return; }
    tipBox.style.left = Math.round(left) + 'px'; tipBox.style.top = Math.round(top) + 'px'; tipBox.classList.toggle('below', below);
    tipBox.style.setProperty('--ax', Math.round(Math.max(14, Math.min(bw - 14, r.left + r.width / 2 - left))) + 'px');
  }
  function hideTip() { clearTimeout(TIP.t); TIP.for = null; TIP.held = false; tipBox.classList.add('hidden'); }
  // the dock is redrawn often: keep the tip on whatever is now under the mouse
  function retip() { if (!TIP.for || TIP.held || TIP.for.isConnected) return; const u = TIP.mx >= 0 && document.elementFromPoint(TIP.mx, TIP.my), e = u && u.closest && u.closest('[data-tip]'); if (e) showTip(e); else hideTip(); }
  document.addEventListener('pointerover', ev => {
    if (ev.pointerType !== 'mouse') return; TIP.mx = ev.clientX; TIP.my = ev.clientY;
    const e = ev.target.closest && ev.target.closest('[data-tip]'); if (e === TIP.for) return; clearTimeout(TIP.t);
    if (!e) { if (!TIP.held) hideTip(); return; }
    TIP.t = setTimeout(() => { if (e.isConnected) showTip(e); }, TIP.for ? 40 : 260);
  });
  document.addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse') { TIP.mx = ev.clientX; TIP.my = ev.clientY; } const lp = TIP.lp; if (lp && !lp.fired && Math.hypot(ev.clientX - lp.x, ev.clientY - lp.y) > 10) { clearTimeout(lp.t); TIP.lp = null; } }, true);
  document.addEventListener('mouseout', ev => { if (!ev.relatedTarget) hideTip(); });
  document.addEventListener('focusin', ev => { const e = ev.target.closest && ev.target.closest('[data-tip]'); if (e && e.matches(':focus-visible')) showTip(e); });
  document.addEventListener('focusout', () => { if (!TIP.held) hideTip(); });
  // touch: press and hold a button to read its tip (any later tap closes it and still goes through)
  document.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'mouse') { hideTip(); return; }
    if (TIP.held) hideTip();
    const e = ev.target.closest && ev.target.closest('[data-tip]'); if (!e) return;
    const lp = TIP.lp = { e, x: ev.clientX, y: ev.clientY, at: ev.timeStamp, fired: false };
    const fire = () => { if (TIP.lp !== lp || lp.fired || !e.isConnected) return; lp.fired = true; showTip(e, true); try { navigator.vibrate && navigator.vibrate(12); } catch (err) { /* */ } };
    lp.fire = fire; lp.t = setTimeout(fire, 450);
  }, true);
  // a busy phone may handle the finger lifting before the timer: a press of 450 ms or more is a hold either way
  document.addEventListener('pointerup', ev => { const lp = TIP.lp; if (!lp) return; if (!lp.fired && ev.timeStamp - lp.at >= 450) lp.fire(); if (lp.fired) TIP.upAt = Date.now(); else { clearTimeout(lp.t); TIP.lp = null; } }, true);
  document.addEventListener('pointercancel', () => { const lp = TIP.lp; if (lp && !lp.fired) { clearTimeout(lp.t); TIP.lp = null; } }, true);
  document.addEventListener('click', ev => { const lp = TIP.lp; if (lp && lp.fired) { TIP.lp = null; if (Date.now() - TIP.upAt < 800) { ev.preventDefault(); ev.stopPropagation(); } } }, true);
  document.addEventListener('contextmenu', ev => { if (ev.target.closest && ev.target.closest('[data-tip]')) ev.preventDefault(); });
  document.addEventListener('scroll', () => { if (TIP.for && !TIP.held) hideTip(); }, true);

  window.__jj = { S, JJ, Help, get R() { return R; }, commit: (...a) => commit(...a), refresh: () => refresh(), helpSheet: () => helpSheet(), view: () => viewSide(), full: () => full(), hv: () => hv(), its: () => its(), onTap: (...a) => onTap(...a), startTour: s => startTour(s), endTour: () => endTour(), showCard: (...a) => showCard(...a), hideCard: () => hideCard(), startLocal: (setup) => startLocal(setup, true), canAct: () => canAct(), uiNow: () => (S.game ? uiFor(viewSide()) : {}), gsel: () => S.gsel, openFrom: (m, d) => openFrom(m, d), me: () => ME };

  // ---------- profile ----------
  const profile = store.get('arcade:profile', {}) || {};
  $('#myName').value = profile.name || '';
  const myName = () => ($('#myName').value.trim() || 'Stranger').slice(0, 16);
  $('#myName').addEventListener('change', () => { const p = store.get('arcade:profile', {}) || {}; p.name = myName(); store.set('arcade:profile', p); });
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');
  $('#netLabel').textContent = adapter.kind === 'local' ? 'Online rooms work between tabs of this browser until the shelf\'s online play is set up.' : 'Rooms: ' + adapter.label + '.';

  // ---------- title options ----------
  // gm: 'classic' (Jesse alone, the default) or 'gang' (Gang v Gang: Jesse + 5 riders against 5 lawmen; Andy, Dec 12)
  const opt = { mode: 'bots', gm: 'gang', rivals: true, k: 4, short: false, side: 'j', pass: null }; // (Andy, Dec 20: "let's eliminate the posse v jesse and just focus on the gang v gang"): setup offers rival gangs only; the classic code stays for old saves
  // Gang v Gang online: one gang player for now (two gang devices stall in testing; see README, Still weak). Raise to 2
  // to lift the gate: the relay for a second gang device (gangRelay) is built and stays in place.
  const GANG_ONLINE_MAX = 2, GANG_GATE_MSG = 'Two gang players online is coming soon; one person runs the gang for now.';
  const cloudOn = () => store.get('jj:cloud', false) === true; // the possible-places overlay is a handicap, off by default (Andy, Dec 12)
  const GMODE = () => !!(S.game && S.game.mode === 'gang');
  const EN = () => (GMODE() ? JG : JJ); // the rules for the game being played
  const seg = (sel, attr, fn) => $(sel).querySelectorAll('button').forEach(b => b.onclick = () => { $(sel).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); fn(b.dataset[attr]); Snd.tap(); });
  seg('#lawPick', 'n', v => { opt.k = +v; buildPass(); lenNote(); });
  seg('#lenPick', 'l', v => { opt.short = v === 'short'; lenNote(); });
  seg('#sidePick', 's', v => { opt.side = v; sideNote(); });
  seg('#modePick', 'g', v => { opt.gm = v; modeUI(); buildPass(); lenNote(); if (S.room && S.doc && S.doc.host === ME) S.room.edit(d => { if (d.status !== 'lobby') return false; d.gm = v; }); });
  seg('#rivalPick', 'r', v => { opt.rivals = v === 'rivals'; modeUI(); buildPass(); if (S.room && S.doc && S.doc.host === ME) S.room.edit(d => { if (d.status !== 'lobby') return false; d.rivals = opt.rivals; d.sides = {}; d.seats.forEach((x, i) => { d.sides[x.cid] = opt.rivals ? ['j1', 'j2', 'l', 'l'][i] || 'l' : i === 0 ? 'j' : 'l'; }); }); });
  seg('#cloudPick', 'c', v => { store.set('jj:cloud', v === 'on'); });
  $('#cloudPick').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.c === 'on') === cloudOn()));
  function sideNote() { $('#sideNote').textContent = opt.gm === 'gang' && opt.rivals ? (opt.side === 'j' ? 'You ride both gangs, one after the other: Jesse\'s (Jesse, Frank and Jim), then the Youngers (Bob, Clell and Charlie). Each gang plays for itself; bots ride the posse.' : 'You ride all five lawmen against two rival bot gangs.') : opt.gm === 'gang' ? (opt.side === 'j' ? 'You ride all six: Jesse and his five riders. Bots ride the posse.' : 'You ride all five lawmen. Bots ride the gang.') : (opt.side === 'j' ? 'You ride Jesse. Bots ride the posse.' : 'You ride the whole posse. A bot rides Jesse.'); }
  function modeUI() {
    const g = opt.gm === 'gang';
    $('#lawRow').classList.toggle('hidden', g);
    $('#rivalRow').classList.add('hidden'); // always rival gangs (Dec 20) // rival gangs: vs bots, one device, and online (each gang keeps its own secret: Dec 18)
    $('#rivalNote').textContent = opt.rivals ? 'Two rival gangs against a posse of two: Jesse\'s gang (Jesse, Frank, Jim) and the Younger gang (Bob, Clell, Charlie). Each gang sees only its own riders. If the law doesn\'t win, the gang that gets the most money away wins. Show-yourself rounds take turns between the gangs.' : 'One gang: Jesse and all five riders ride together.';
    $('#sideJ').textContent = g ? (opt.rivals ? 'Both gangs' : 'Jesse\'s gang') : 'Jesse James'; $('#sideL').textContent = 'The posse';
    $('#cloudOnBtn').textContent = g ? 'Show where they could be (easier)' : 'Show where he could be (easier)';
    $('#modeNote').innerHTML = g && opt.rivals ? '<b>Two gangs, one posse.</b> Rob, stash a getaway fund at a secret safehouse, then ride out of the country. Anyone still on the map at the end is caught. The rest is in How to play.' : g ? '<b>Gang v Gang:</b> 5 lawmen against Jesse and 5 riders. Everyone starts with $100. Rob stores and saloons alone for quick cash, or banks, trains and stagecoaches together; buy your fares out of the country at secret safehouses and stash the money there, then ride off the map. Anyone still on the map at the end is caught.' : '<b>Classic chase:</b> Jesse alone against 2 to 5 lawmen. Rob banks, shake off the posse, stay free.';
    setTip($('#lenPick [data-l=short]'), 'Short chase', g ? 'Fewer rounds (16), about 20 to 30 minutes, with fewer tickets so both sides still have a fair shot.' : 'Fewer rounds, about 15 to 25 minutes, with the numbers tuned so both sides still have a fair shot.');
    setTip($('#lenPick [data-l=full]'), 'Full chase', g ? 'The whole chase: 24 rounds, about 40 to 60 minutes.' : 'The whole chase, about 30 to 45 minutes.');
    setTip($('#cloudOnBtn'), 'Show where they could be', 'Easier: red marks on the map show every stop the outlaws could be on. Off, you still get the count ("could be on 12 stops") in the riders strip. Change it any time in the ☰ menu.');
    sideNote();
  }
  function lenNote() {
    if (opt.gm === 'gang') { const d = JG.defaults(opt.short); $('#lenNote').textContent = `${d.rounds} rounds, about ${opt.short ? '20 to 30' : '40 to 60'} minutes. Riders show themselves in rounds ${d.reveal.join(', ')} (1 rider, then 2, 3, 4, then all of them).`; return; }
    const d = JJ.defaults(opt.k, opt.short); $('#lenNote').textContent = `${d.rounds} rounds, about ${opt.short ? '15 to 25' : '30 to 45'} minutes. Jesse shows himself in rounds ${d.reveal.join(', ')}.`;
    $('#lawPick').querySelectorAll('button').forEach(b => { const n = +b.dataset.n, e = JJ.defaults(n, opt.short); setTip(b, `${n} lawmen`, `${n} lawmen hunt Jesse. He gets ${e.back} back trail${e.back === 1 ? '' : 's'} and ${e.fresh} double rides, and shows himself ${e.reveal.length} times in ${e.rounds} rounds. Online, people fill the posse first and bots fill the rest.`); });
  }
  // the buttons that are always there: the title screen, the top bar, the camera rail, Skip
  const STATIC_TIPS = {
    '.tabs [data-mode=bots]': ['Vs bots', 'Play on this device against computer riders. Pick your side below.'],
    '.tabs [data-mode=pass]': ['One device', 'Pass one phone or computer around. When Jesse and the posse are both people, a curtain hides the screen between their turns.'],
    '.tabs [data-mode=online]': ['Online', 'Each player on their own device, joined by a room code. Jesse\'s stop never leaves his device.'],
    '#lenPick [data-l=full]': ['Full chase', 'The whole chase, about 30 to 45 minutes.'],
    '#lenPick [data-l=short]': ['Short chase', 'Fewer rounds, about 15 to 25 minutes, with the numbers tuned so both sides still have a fair shot.'],
    '#sidePick [data-s=j]': ['Ride as the outlaws', 'Classic: you are Jesse. Gang v Gang: you ride Jesse and all five of his riders. Move in secret, rob, get away. Bots ride the posse.'],
    '#sidePick [data-s=l]': ['Ride with the posse', 'You move every lawman yourself. You see only how the outlaws travel, never where.'],
    '#modePick [data-g=classic]': ['Classic chase', 'Jesse alone against 2 to 5 lawmen: rob banks, stay free to the end or escape to a hideout.'],
    '#modePick [data-g=gang]': ['Gang v Gang', 'Jesse and five riders against five lawmen. Riders on one stop ride as a band. Rob jobs with the right crew, stash loot at secret safehouses for escape tickets, and ride off the map before the end.'],
    '#cloudPick [data-c=off]': ['Hint only', 'The riders strip says how many stops the outlaws could be on. The map shows no marks: the harder, fairer hunt.'],
    '#gangBotBtn': ['Gang: bots', 'Bots ride the whole gang and everyone here rides in the posse. Your device keeps the gang\'s secret.'],
    '#startBots': ['Ride out', 'Start the chase with these settings.'], '#startPass': ['Ride out', 'Start the chase with these riders.'],
    '#createRoom': ['Create a room', 'Make a room with a code to share. You are the host: you pick who rides as Jesse.'],
    '#joinRoom': ['Join', 'Join a friend\'s room with the code they sent you.'],
    '#copyLink': ['Copy invite link', 'Copies a link that opens this room. Send it to your friends.'],
    '#jesseBot': ['Jesse: a bot', 'A bot rides Jesse and everyone here rides in the posse. Your device keeps his secret.'],
    '#leaveRoom': ['Leave', 'Leave this room before the chase starts.'],
    '#startOnline': ['Start the chase', 'Starts the chase for everyone in the room. Bots fill the empty lawman seats.'],
    '#rulesBtn': ['How to play', 'The rules in short, and what each button does.'],
    '#soundToggle': ['Sound', 'Turns the hoofbeats, whistles and coach sounds on or off.'],
    '#tlog': ['Jesse\'s travel log', 'One square a round, in the colour of how he travelled: pale on foot, tan horse, green stagecoach, red train, black back trail (hidden). Gold-edged rounds: he shows himself. An arrow: the posse saw his direction. A red dot: he was seen.'],
    '#helpBtn': ['? What each button does', 'Lists every button on this screen and what it does. On a computer you can also hover a button; on a phone, press and hold it.'],
    '#logBtn': ['📜 Reports', 'Every report so far (robberies, sightings, rumours, witnesses, catches, tracking) and the game log of every ride, newest first. The number counts new ones. Tap any place or name in it to see it on the map.'],
    '#pauseBtn': ['Pause', 'Stops the chase and saves it. Resume, or leave and pick it up later from Continue.'],
    '#menuBtn': ['Menu', 'How to play, the guided tour, the 💡 advice line, sound, Fast bots, save and quit.'],
    '#camHome': ['Whole map', 'Brings back the view of the whole map.'], '#camL': ['Turn left', 'Turns the map to the left. You can also drag it.'], '#camR': ['Turn right', 'Turns the map to the right. You can also drag it.'],
    '#camT': ['Tilt', 'Tilts the view between flat and low over the land.'], '#camIn': ['Zoom in', 'Closer. You can also pinch or scroll.'], '#camOut': ['Zoom out', 'Further out. You can also pinch or scroll.'],
    '#skipBtn': ['Skip', 'Skips the other riders\' moves until it\'s your turn again. A tap on the map skips one step.']
  };
  for (const [sel, t] of Object.entries(STATIC_TIPS)) document.querySelectorAll(sel).forEach(e => setTip(e, t[0], t[1]));
  lenNote(); modeUI();
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
    document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); opt.mode = b.dataset.mode;
    for (const m of ['bots', 'pass', 'online']) $('#sub-' + m).classList.toggle('hidden', m !== opt.mode);
    if (opt.mode === 'pass') buildPass();
    modeUI();
  });
  // who plays, on one device: each side has a first player and an optional second (Andy, Dec 12: up to 2 per side)
  function seatRows() {
    const g = opt.gm === 'gang';
    if (g && opt.rivals) return [{ key: 'j1', label: 'Jesse\'s gang', side: 'j', color: '#1d1d22', who: 'Jesse, Frank and Jim (a rival gang)' }, { key: 'j2', label: 'The Younger gang', side: 'j', color: '#7a3046', who: 'Bob, Clell and Charlie (a rival gang)' },
      { key: 'l1', label: 'Posse player 1', side: 'l', color: '#d9453a', who: 'all 5 lawmen (Cole and Ford with a second player)' }, { key: 'l2', label: 'Posse player 2', side: 'l', color: '#3a7bd5', who: 'Hale, Moss and Byrd', opt: true }];
    return g ? [{ key: 'j1', label: 'Gang player 1', side: 'j', color: '#1d1d22', who: 'Jesse and all 5 riders (Jesse, Frank and Jim with a second player)' }, { key: 'j2', label: 'Gang player 2', side: 'j', color: '#7a4a2e', who: 'Bob, Clell and Charlie', opt: true },
      { key: 'l1', label: 'Posse player 1', side: 'l', color: '#d9453a', who: 'all 5 lawmen (Cole and Ford with a second player)' }, { key: 'l2', label: 'Posse player 2', side: 'l', color: '#3a7bd5', who: 'Hale, Moss and Byrd', opt: true }]
      : [{ key: 'j1', label: 'Jesse James', side: 'j', color: '#1d1d22', who: 'the outlaw' }, { key: 'l1', label: 'Posse player 1', side: 'l', color: '#d9453a', who: `all ${opt.k} lawmen (half with a second player)` }, { key: 'l2', label: 'Posse player 2', side: 'l', color: '#3a7bd5', who: 'the other half of the posse', opt: true }];
  }
  function buildPass() {
    const box = $('#passSeats'); const old = opt.pass || {}; opt.pass = {};
    box.innerHTML = '';
    for (const r of seatRows()) {
      const prev = old[r.key] || { kind: r.opt ? 'off' : r.key === 'j1' ? 'person' : r.key === 'l1' ? 'person' : 'bot', name: r.key === 'j1' ? myName() : r.key === 'l1' ? 'Partner' : '' };
      const s = { kind: prev.kind, name: prev.name }; opt.pass[r.key] = s;
      const kinds = (r.opt ? ['off'] : []).concat(['person', 'bot']);
      const row = el('div', 'seat' + (r.opt ? ' opt2' : ''), `<span class="dot" style="background:${r.color}"></span><div class="nm">${esc(r.label)}<small class="who">${esc(r.who)}</small></div><input class="field" maxlength="14" placeholder="Name" style="width:100px" value="${esc(s.name)}"><div class="seg">${kinds.map(k => `<button data-k="${k}"${tipA(k === 'off' ? 'No second player' : k === 'person' ? 'Person' : 'Bot', k === 'off' ? `Nobody: ${r.side === 'j' ? 'gang player 1 rides every outlaw' : 'posse player 1 rides every lawman'}.` : k === 'person' ? `Someone at this device plays ${r.label}. Type their name.` : `A computer player takes ${r.label}.`)}>${k === 'off' ? 'Off' : k === 'person' ? 'Person' : 'Bot'}</button>`).join('')}</div>`);
      const inp = row.querySelector('input'), bs = row.querySelectorAll('.seg button');
      const sync = () => { inp.classList.toggle('hidden', s.kind !== 'person'); bs.forEach(b => b.setAttribute('aria-pressed', b.dataset.k === s.kind)); };
      bs.forEach(b => b.onclick = () => { s.kind = b.dataset.k; sync(); Snd.tap(); }); inp.oninput = () => { s.name = inp.value; };
      sync(); box.appendChild(row);
    }
  }
  $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  const sndLabel = () => { $('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off'; };
  sndLabel();
  $('#rulesBtn').onclick = () => rules();

  // ---------- starting a game ----------
  function botName(li) { return JJ.LAWMEN[li - 1].name; }
  $('#startBots').onclick = () => {
    const me = { name: myName(), bot: false };
    if (opt.gm === 'gang' && opt.rivals) { // two rival gangs (you ride Jesse's, a bot the Youngers) against a posse of two
      // (Andy, Dec 20: "if not [multiplayer], 1 person controls both gangs"): you ride both, no curtain between them
      const players = opt.side === 'j' ? [Object.assign({ side: 'j' }, me), { name: me.name, side: 'j', bot: false }, { name: 'Posse bot 1', side: 'l', bot: true }, { name: 'Posse bot 2', side: 'l', bot: true }]
        : [{ name: 'Jesse\'s gang', side: 'j', bot: true }, { name: 'The Younger gang', side: 'j', bot: true }, Object.assign({ side: 'l' }, me)];
      return startLocal({ gm: 'gang', rivals: true, solo: opt.side === 'j', players, short: opt.short, label: opt.side === 'j' ? 'Rival gangs: you ride both gangs' : 'Rival gangs: you ride the posse' });
    }
    if (opt.gm === 'gang') {
      const players = opt.side === 'j' ? [Object.assign({ side: 'j' }, me), { name: 'The posse', side: 'l', bot: true }] : [{ name: 'The James gang', side: 'j', bot: true }, Object.assign({ side: 'l' }, me)];
      return startLocal({ gm: 'gang', players, short: opt.short, label: opt.side === 'j' ? 'Gang v Gang: you ride the gang' : 'Gang v Gang: you ride the posse' });
    }
    const k = opt.k, players = [], assign = [];
    if (opt.side === 'j') { players.push({ name: myName(), side: 'j', bot: false }); for (let i = 1; i <= k; i++) { players.push({ name: botName(i), side: 'l', bot: true }); assign.push(i); } }
    else { players.push({ name: 'Jesse James', side: 'j', bot: true }, { name: myName(), side: 'l', bot: false }); for (let i = 1; i <= k; i++) assign.push(1); } // the player rides the whole posse (Andy, Dec 12)
    startLocal({ players, lawmen: k, short: opt.short, lawAssign: assign, label: opt.side === 'j' ? `Jesse vs ${k} bot lawmen` : `Posse of ${k} vs bot Jesse` });
  };
  $('#startPass').onclick = () => {
    const P = opt.pass, rows = seatRows(), players = [], idx = {};
    for (const r of rows) { const s = P[r.key]; if (!s || s.kind === 'off') continue; idx[r.key] = players.length; players.push({ name: s.kind === 'bot' ? (r.side === 'j' ? (opt.gm === 'gang' ? 'Gang bot' : 'Jesse James') : 'Posse bot') : (s.name || r.label), side: r.side, bot: s.kind === 'bot' }); }
    if (players.every(p => p.bot)) return toast('Make at least one player a person.');
    if (opt.gm === 'gang' && opt.rivals && (idx.j1 == null || idx.j2 == null)) return toast('Rival gangs need both gangs: make the Younger gang a person or a bot.');
    if (opt.gm === 'gang') return startLocal({ gm: 'gang', rivals: !!opt.rivals, players, short: opt.short, label: opt.rivals ? 'One-device rival gangs' : 'One-device Gang v Gang' });
    const k = opt.k, assign = [], two = idx.l2 != null;
    for (let i = 1; i <= k; i++) assign.push(two && i > Math.floor(k / 2) ? idx.l2 : idx.l1); // two posse players split the lawmen (2 and 3 of 5)
    startLocal({ players, lawmen: k, short: opt.short, lawAssign: assign, label: 'One-device chase' });
  };
  function startLocal(setup, sure) {
    if (!sure && Saves.loadLocal()) return confirmSheet('Start a new chase?', 'You have a saved game on this device. A new one replaces it.', 'Start new', () => startLocal(setup, true));
    Snd.unlock(); clearTimeout(S.botT);
    const g = setup.gm === 'gang' ? JG.newGame({ players: setup.players, short: setup.short, opts: setup.rivals ? { rivals: true } : undefined }) : JJ.newGame({ players: setup.players, lawmen: setup.lawmen, short: setup.short, lawAssign: setup.lawAssign });
    Object.assign(S, { mode: 'local', room: null, doc: null, game: g, sel: null, plan: null, choice: null, curtainOK: null, vGang: null, vgHold: false, paused: false, overShown: false, reported: false, setup, mySeqs: new Set(), gsel: null });
    showGame(); saveLocal(); onState(true);
  }
  function resumeLocal(p) {
    if (!p || !p.game) return;
    Snd.unlock(); clearTimeout(S.botT);
    Object.assign(S, { mode: 'local', room: null, doc: null, game: p.game, setup: p.setup, sel: null, plan: null, choice: null, curtainOK: null, vGang: null, vgHold: false, paused: false, overShown: false, reported: false, mySeqs: new Set(), gsel: null });
    showGame(); onState(true);
  }
  function saveLocal() {
    if (S.mode !== 'local' || !S.game) return;
    if (S.game.phase === 'over') return Saves.clearLocal();
    Saves.saveLocal({ v: 1, game: S.game, setup: S.setup }, { label: S.setup.label, detail: `${GMODE() ? 'Gang v Gang, ' : ''}round ${Math.min(S.game.slot, S.game.opts.rounds)} of ${S.game.opts.rounds}` });
  }

  // ---------- who is who ----------
  const st = () => S.game;
  // the gang's turn belongs to whichever gang player owns the next rider to move (only the gang's side can tell)
  function gangActor() { const g = st(); if (!g || g.mode !== 'gang') return null; if (g.opts.split && g.turn === 0) return JG.halfPlayer(g, g.half || 0); const F = realFull(); const a = F && F.secret ? JG.gActor(F) : -1; return a >= 0 ? g.players[a] : g.players.find(p => p.side === 'j'); }
  const playerOf = pi => (pi === 0 && GMODE() ? gangActor() : st().players.find(p => p.pieces.includes(pi)));
  const jessePlayer = () => playerOf(0);
  const humanHere = p => p && !p.bot && (S.mode !== 'online' || p.cid === ME);
  const outlawHuman = () => st().players.some(p => p.side === 'j' && humanHere(p));
  const localPieces = () => { const g = st(); if (!g) return []; const out = []; g.pieces.forEach((_, i) => { if (i === 0 && GMODE() ? outlawHuman() : humanHere(playerOf(i))) out.push(i); }); return out; };
  // Gang v Gang: the riders the people at this device ride
  const myRiders = () => { const g = st(); if (!g || !GMODE()) return []; const out = [], vg = viewGang(); for (const p of g.players) if (p.side === 'j' && humanHere(p) && (vg == null || gangOfP(p) === vg)) out.push(...p.riders); return out.sort((a, b) => a - b); };
  // Rival gangs (Andy, Dec 14): each gang sees only its own riders. On one device with two gang players, a curtain goes
  // up between them and S.vGang says whose eyes are on the screen. Riding both gangs, the screen turns to the other gang
  // only when the last order has played (S.vgHold): it used to turn at once, and that order's ride, ticket note and
  // robbery card were never seen.
  const RIV = () => !!(GMODE() && st() && st().opts.rivals);
  const gangOfP = p => (p && p.riders && p.riders.includes(0) ? 0 : 1);
  const soloBoth = () => !!(S.setup && S.setup.solo && S.mode === 'local');
  function viewGang() { const g = st(); if (!RIV() || !g) return null;
    if (soloBoth()) { if (g.turn === 0 && g.phase === 'play') { const a = gangActor(); if (a && (!S.vgHold || S.vGang == null)) S.vGang = gangOfP(a); } return S.vGang != null ? S.vGang : 0; } const hs = g.players.filter(p => p.side === 'j' && humanHere(p)); if (!hs.length) return null; if (hs.length === 1) return gangOfP(hs[0]); return S.vGang != null ? S.vGang : gangOfP(hs[0]); }
  function rivalCurtainDue() { const g = st(); if (!RIV() || S.mode !== 'local' || soloBoth() || g.phase !== 'play' || g.turn !== 0) return false; const hs = g.players.filter(p => p.side === 'j' && !p.bot); if (hs.length < 2) return false; const a = gangActor(); return !!(a && !a.bot && S.vGang !== gangOfP(a)); }
  const needCurtain = () => S.mode === 'local' && st().players.some(p => p.side === 'j' && !p.bot) && st().players.some(p => p.side === 'l' && !p.bot);
  function wantSide() { const g = st(); if (!g) return null; if (g.phase === 'over') return 'j'; return g.turn === 0 || g.phase === 'hide' || g.phase === 'judge' ? 'j' : 'l'; }
  function viewSide() {
    const g = st(); if (!g) return null;
    if (S.mode === 'online') { const me = g.players.find(p => !p.bot && p.cid === ME); return me && me.side === 'j' ? 'j' : 'l'; }
    if (!g.players.some(p => p.side === 'j' && !p.bot)) return 'l';
    if (!g.players.some(p => p.side === 'l' && !p.bot)) return 'j';
    const w = wantSide(); return g.phase === 'over' ? 'j' : S.curtainOK === w ? w : null;
  }
  // the state this screen may draw: the posse never gets the secret
  function realFull() {
    const g = st(); if (!g) return null;
    if (S.mode !== 'online') return g;
    if (g.opts && g.opts.split) { const k = myGangK(g); return k == null ? null : fullK(g, k); }
    const sec = loadSecret(g); return sec ? Object.assign(JJ.clone(g), { secret: sec }) : null;
  }
  // what this screen may see of the secret: with rival gangs, only its own gang's riders (JG.maskFor)
  function full() { const F = realFull(); if (!F || !RIV() || F.phase === 'over') return F; const vg = viewGang(); return vg == null ? F : JG.maskFor(F, JG.RIVALS[vg].riders); }
  function shownState(side) { if (side === 'j') return JJ.jview(full() || EN().strip(st())); return EN().strip(st()); } // an outlaw's screen never holds the posse's hidden officers
  const isPaused = () => S.paused || !!(S.mode === 'online' && S.doc && S.doc.paused);
  function canAct() {
    if (Watch.on) return false;
    const g = st(); if (!g || g.phase !== 'play' || isPaused() || (R && R.busy())) return false;
    if (GMODE() && S.mode === 'online' && !tokMine()) return false;
    if (GMODE() && g.turn === 0) { const a = gangActor(); return !!(a && humanHere(a)) && viewSide() === 'j' && !!full() && (!RIV() || gangOfP(a) === viewGang()) && !rivalCurtainDue(); }
    if (!localPieces().includes(g.turn)) return false;
    const side = viewSide(); return side === (g.turn === 0 ? 'j' : 'l');
  }

  // ---------- the online secret (only on the outlaws' device) ----------
  const secKey = k => 'jj:sec:' + (S.room ? S.room.code : 'x') + (k != null ? ':' + k + ':' + ME : ''); // (with the device id, so tabs testing as devices never share one) // online rival gangs: one per gang (k)
  // a few versions are kept; the right one is the version whose last seal matches the room's (so a write that failed,
  // or one that went through without us hearing back, never loses or confuses the trail). In Gang v Gang the newest
  // version with the room's seal is the gang's turn so far (its orders stay on this device until the round is done).
  const secFits = (sec, pub) => { if (pub.mode === 'gang') return JG.fits(sec, pub); const n = pub.commits.length; return sec.path.length === n && JJ.seal(sec.path[n - 1].pos, sec.path[n - 1].salt) === pub.commits[n - 1]; };
  // Gang v Gang: each version also remembers which public state it belongs to (_pub = the room's fx.seq), so a version
  // saved for a write that then lost a race is never mistaken for the one that matches the room.
  function loadSecret(pub, k) {
    if (k == null && pub && pub.opts && pub.opts.split) { k = myGangK(pub); if (k == null) return null; }
    const v = store.get(secKey(k), null); if (!v || !pub || v.gid !== pub.gid || !Array.isArray(v.list)) return null;
    const ok = v.list.filter(sec => secFits(sec, pub)); if (!ok.length) return null;
    return ok.find(x => x._pub === pub.fx.seq) || ok.filter(x => x._pub != null && x._pub <= pub.fx.seq).sort((a, b) => b._pub - a._pub)[0] || ok.find(x => x._pub == null) || ok[0];
  }
  function saveSecret(gid, sec, pubSeq) { if (pubSeq != null) sec._pub = pubSeq; const v = store.get(secKey(sec.mine ? sec.k : null), null); const last = x => JSON.stringify(x.path[x.path.length - 1]); // rival gangs online: a version written for a write that lost (a retried hide) never replaces the one in the room
    const list = (v && v.gid === gid && Array.isArray(v.list) ? v.list : []).filter(x => !(x.path.length === sec.path.length && x._pub === sec._pub && (!sec.mine || last(x) === last(sec)))); list.unshift(sec); store.set(secKey(sec.mine ? sec.k : null), { gid, list: list.slice(0, 8) }); }
  // who keeps the secret online: Jesse's device (classic), the first gang player's (Gang v Gang); the host's for bots
  const holdsSecret = g => g && S.mode === 'online' && (() => { const jp = g.players.find(p => p.side === 'j' && !p.bot); return jp ? jp.cid === ME : S.doc && S.doc.host === ME; })();

  // ---------- the game screen ----------
  let R = null;
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); $('#game').classList.toggle('gangMode', !!(S.game && S.game.mode === 'gang'));
    if (!R) {
      R = JJRender.create($('#cv'), {
        onTap, hover: (h, x, y) => { const s2 = h && h.stop || null; if (s2 !== S.hover) { S.hover = s2; refresh(true); } if (!S.cardSticky) { if (h) showCard(h, x, y, false); else hideCard(); } },
        longPress: (h, x, y) => { if (h) showCard(h, x, y, true); },
        caption: text => { capText(text); }, seq: x => onBeat(x),
        idle: () => { if (S.vgHold) { S.vgHold = false; return onState(); } refresh(); scheduleBot(); }, isMine: e => S.mySeqs.has(e.seq) && ((e.kind === 'jesse' || e.kind === 'gang') === (viewSide() === 'j')), isMineG: e => S.mySeqs.has('g' + e.gseq), fast: fastBots,
        logFlash: slot => { const c = document.querySelector(`#tlog .lc[data-slot="${slot}"]`); if (c) { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); c.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } },
        poster: e => poster(e), sound: k => (k === 'rob' ? Snd.rob() : k === 'show' ? Snd.show() : k === 'caught' ? Snd.caught() : null),
        tapWhileBusy: () => R && R.watching()
      });
    }
    setTimeout(() => R.resize(), 30);
  }
  function showTitle() {
    clearTimeout(S.botT); Saves.closePause(); closeOverlay();
    $('#game').classList.add('hidden'); $('#title').classList.remove('hidden');
    if (R) R.setState(null);
    if (!S.room) { $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); }
    cont.render();
  }
  $('#camHome').onclick = () => R.home(); $('#camL').onclick = () => R.rotate(0.5); $('#camR').onclick = () => R.rotate(-0.5);
  $('#camT').onclick = () => R.tilt(R._debug.cam().pitch > 1.1 ? -0.45 : 0.3); $('#camIn').onclick = () => R.zoom(1.35); $('#camOut').onclick = () => R.zoom(1 / 1.35);
  $('#skipBtn').onclick = () => { S.skipRest = true; R.skip(true); }; // the rest, until it's your turn again
  $('#menuBtn').onclick = () => menu(); $('#pauseBtn').onclick = () => pause(); $('#helpBtn').onclick = () => helpSheet(); $('#logBtn').onclick = () => { if (landPhone()) { $('#game').classList.toggle('logMode'); $('#logBtn').setAttribute('aria-pressed', $('#game').classList.contains('logMode')); renderNews(); } else logSheet(); };
  setTip($('#repBack'), 'Back to my move', 'Closes the reports and brings back the riders, your buttons and the best rides.');
  $('#repBack').onclick = () => { $('#game').classList.remove('logMode'); $('#logBtn').setAttribute('aria-pressed', 'false'); };
  $('#logKey').onclick = () => logKeySheet(); setTip($('#logKey'), 'Key to the travel log', 'What every colour and mark in the travel log means, and the story of the chase so far in words.');
  document.querySelectorAll('#sideLog .logTabs button').forEach(b => { setTip(b, b.dataset.lt === 'news' ? 'Reports' : 'The game log', b.dataset.lt === 'news' ? 'Everything the telegraph has told: robberies, sightings, rumours of bribes, witnesses, catches and tracking, newest first. Tap a place or a name to see it on the map.' : 'Every ride so far, round by round. Tap a place or a lawman to see it on the map.'); b.onclick = () => { S.logTab = b.dataset.lt; renderNews(); }; });
  setTip($('#repFold'), 'Fold the reports', 'Folds the 📜 Reports section away to give the dock more room, or opens it again.'); $('#repFold').onclick = () => { store.set('jj:repFold', !(store.get('jj:repFold', false) === true)); renderNews(); };
  let lastCap = null; function capText(t) { lastCap = t; $('#capText').textContent = t || defaultCap(); $('#capBar').classList.toggle('idle', !t && !!S.game && canAct() && !(R && R.busy())); }
  setInterval(() => { const g0 = st(), bp = g0 && g0.phase === 'play' && S.mode !== 'online' ? playerOf(g0.turn) : null; const on = !!(R && g0 && !isPaused() && ((R.busy() && R.watching()) || (bp && bp.bot && !canAct() && !S.acting && !S.skipRest && !S.tour && !document.querySelector('#overlayRoot .overlay')))); /* (L24) there from the first moment of the bots' turn, not once the first ride plays */ const b = $('#skipBtn'); if (b.classList.contains('hidden') === on) b.classList.toggle('hidden', !on); }, 200);
  function defaultCap() {
    const g = st(); if (!g) return ''; if (g.phase === 'over') return g.reason;
    if (isPaused()) return 'Paused.';
    if (g.phase === 'hide') return GMODE() ? 'The gang is picking its hideaways…' : 'Jesse is picking his hideaway…';
    if (g.phase === 'judge') return 'The last round is over: the chase is being judged…';
    const pi = g.turn, who = pi === 0 ? (GMODE() ? 'The gang' : 'Jesse James') : g.pieces[pi] ? g.pieces[pi].name : '';
    if (GMODE() && pi === 0) { if (canAct()) { const a = gangActor(), gs = S.gsel, pl = S.gplan, ob = !!gs && !(pl && (pl.back || pl.fresh || pl.legs.length)) && GH.onlyBack(hv(), gs.who, pl && pl.horse); return `Your move${a && st().players.filter(p => p.side === 'j' && !p.bot).length > 1 ? ', ' + a.name : ''}: ${ob ? 'no open trail for this band. Tap Back trail.' : 'pick a band, then tap a lit stop.'}`; } if (viewSide() !== 'j') return 'The gang is riding, in secret…'; const a = gangActor(); if (RIV() && !S.vgHold && a && viewGang() != null && gangOfP(a) !== viewGang()) return 'The rival gang is riding, in secret…'; return a && !humanHere(a) && !a.bot ? `${a.name}'s riders are riding…` : 'Your riders are riding…'; }
    if (canAct()) return pi === 0 ? 'Your move, Jesse. Tap a lit stop.' : `Your move: ${who}. Tap a lit stop.`;
    return pi === 0 ? 'Jesse is choosing his trail…' : `${who} is riding…`;
  }

  // ---------- reacting to a new state ----------
  let lastTurnKey = null;
  function onState(fresh) {
    const g = st(); if (!g) return; $('#game').classList.toggle('gangMode', g.mode === 'gang');
    S.plan = S.plan && S.plan.key === turnKey() ? S.plan : null; S.choice = null;
    if (S.mode === 'local' && needCurtain() && g.phase !== 'over' && S.curtainOK !== wantSide()) curtain();
    else if (rivalCurtainDue()) curtain(true);
    refresh(false, fresh);
    const myStop = () => { const F = full(); if (g.turn > 0) return g.pieces[g.turn].pos; if (!F || !F.secret) return null; if (GMODE()) { ensureGsel(); return S.gsel ? S.gsel.at : null; } return F.secret.pos; };
    const tk = turnKey(); if (tk !== lastTurnKey && !S.vgHold) { lastTurnKey = tk; if (canAct()) { Snd.turn(); if (g.turn > 0) S.sel = g.turn; R.focusTurn(myStop()); }
      // your turn comes while the others' moves are still playing: the board frames your stop once they've played
      else if (g.phase === 'play' && R.busy() && localPieces().includes(g.turn) && viewSide() === (g.turn === 0 ? 'j' : 'l')) R.focusTurn(myStop()); }
    scheduleBot();
  }
  // a ride on a touch screen takes two taps: the stop (or a Best ride) shows the route and a Ride button, which rides
  // (FINDINGS #10: on a small phone map one mis-tap ended the turn). A mouse still rides on one click.
  const confirmRides = () => !window.JJ_ONE_TAP && store.get('jj:confirm', null) !== false && (store.get('jj:confirm', null) === true || (window.matchMedia && matchMedia('(pointer:coarse)').matches));
  const firstMode = (legs, tk) => legs.slice().sort((a, b) => (b.tk === tk) - (a.tk === tk));
  // the confirm block's last row: back out without riding
  function cancelBtn(c) { const x = el('button', 'opt two ghostOpt', '<span class="lab">✕ Not this one<small>Pick another stop</small></span>'); x.id = 'choiceCancel'; setTip(x, 'Not this one', 'Closes this choice without riding. Tap another lit stop or ride.'); x.onclick = () => { S.choice = null; Snd.tap(); refresh(); }; c.appendChild(x); }
  function showChoice(c) { c.id = 'choiceBox'; const pin = () => { if (!c.isConnected) return; const d = $('#dock'); if (!d) return; const top = c.getBoundingClientRect().top - d.getBoundingClientRect().top + d.scrollTop; d.scrollTop = Math.max(0, top - 4); }; setTimeout(pin, 60); setTimeout(pin, 400); } // the box's top (its instruction) always shows: scroll the dock to it
  // a seat's name in the strips: "you" when one person plays here (FINDINGS #19: every lawman card said "Stranger")
  const seatName = p => (p.bot ? 'bot' : S.mode !== 'online' && st() && st().players.filter(q => !q.bot).length === 1 ? 'you' : p.name);
  const turnKey = () => { const g = st(); return g ? g.gid + ':' + g.slot + ':' + g.turn + ':' + g.phase + (GMODE() && g.turn === 0 ? ':' + ((gangActor() || {}).id) : '') : ''; };
  function refresh(light, noReplay) {
    const g = st(); if (!g || !R) return;
    const side = viewSide();
    R.setState(side ? shownState(side) : EN().strip(g), { side }, Object.assign(uiFor(side), noReplay ? { noReplay: true } : {}));
    if (S.skipRest) { if (canAct() || g.phase === 'over' || !side) S.skipRest = false; else if (R.busy()) R.skip(true); }
    if (S.why && S.why.key !== seatKey()) closeWhy();
    if (light) return;
    { const G0 = $('#game'), cl = $('#coachLine'), on = GMODE() && !!S.choice && canAct(); if (on && !G0.classList.contains('choosing')) G0.style.setProperty('--coachH', cl.offsetHeight + 'px'); G0.classList.toggle('choosing', on); G0.classList.toggle('myMove', GMODE() && canAct() && g.phase === 'play'); G0.classList.toggle('lawPick', on && g.turn > 0); }
    renderPlace(); renderHUD(); renderRiders(); renderDock(); renderKey(); renderNews(); capText(lastCap && R.busy() ? lastCap : null);
    if (caughtCard()) return; // a rider of yours was caught: its own card, before anything else (it can't be skipped past)
    // (Dec 20) the gang reads the Gazette too: last round's paper when its turn comes, once
    if (GMODE() && side === 'j' && g.phase === 'play' && g.turn === 0 && !R.busy() && !document.querySelector('#overlayRoot .overlay')) { const ev = [...g.fx.ev].reverse().find(x => x.kind === 'gang'); if (ev && ev.slot === g.slot - 1 && S.gazSeen !== ev.seq && (S.gazGang || {})[g.gid] !== ev.seq) { S.gazGang = { [g.gid]: ev.seq }; gazetteSheet(ev, GH.view(g, 'l')); } }
    renderAway(); renderCoach(); if (S.cardFor && S.cardSticky) showCard(S.cardFor, S.cardPos[0], S.cardPos[1], true, true); maybeTour(); tourHi(); retip();
    if (canAct() && (g.turn === 0 || GMODE()) && tourDone(tourSide())) setTimeout(trickNote, 600);
    if (g.phase === 'over' && !S.overShown && !R.busy()) { S.overShown = true; setTimeout(gameOver, 700); }
  }
  function uiFor(side) {
    if (GMODE()) return gangUI(side);
    const g = st(), ui = { hover: S.hover, mine: localPieces().filter(i => (side === 'j') === (i === 0)) };
    const pub = JJ.strip(g);
    if (side !== 'j' && g.phase === 'play' && cloudOn()) { ui.cloud = JJ.possible(pub); if (ui.cloud.size > 150) ui.cloud = null; }
    if (side === 'l' && g.lsec) ui.cops = Object.assign({}, g.lsec.at); // the posse's own hidden officers, on its own screen only
    const ls = g.sightings[g.sightings.length - 1]; if (ls && side !== 'j') { ui.lastSeen = ls.stop; ui.lastSeenText = `${ls.why === 'rob' ? 'Robbed' : 'Seen'} in round ${ls.slot}`; if (ls.why === 'show') ui.poster = ls.stop; }
    if (canAct()) {
      if (g.turn === 0) { const o = jesseOptions(); ui.dests = o.dests; ui.sel = 0; if (o.s0 && o.s0.secret) { const a = o.s0.secret.pos; if (o.s0.pieces[0].tickets.b > 0) ui.backTrails = { from: a, to: JJ.BACK[a].slice(), on: !!o.plan.back }; } }
      else { ui.dests = lawDests(g.turn); ui.sel = g.turn; }
      if (S.choice) { ui.target = S.choice.to; const m = S.choice.modes[0]; const f = S.choice.from || (g.turn === 0 ? (full() || { secret: {} }).secret.pos : g.pieces[g.turn].pos); ui.path = JJRender.legPath(m.mode || m.tk, f, S.choice.to, m.via); ui.pathMode = m.tk === 'b' ? 'b' : (m.mode || m.tk); }
    } else if (S.sel != null) ui.sel = S.sel;
    if (S.intentShow) ui.intents = S.intentShow;
    return ui;
  }
  // lawman: where can he ride, grouped by stop (walking beats a one-trail horse ride)
  function lawDests(pi) {
    const by = new Map(); for (const L of JJ.lawLegs(st(), pi)) { if (!by.has(L.to)) by.set(L.to, []); by.get(L.to).push(L); }
    const out = []; for (const [to, Ls] of by) { let ms = Ls; if (ms.some(x => x.tk === 'w')) ms = ms.filter(x => x.tk !== 'h'); ms.sort((a, b) => 'wsht'.indexOf(a.tk) - 'wsht'.indexOf(b.tk)); out.push({ to, modes: ms.map(x => x.tk), legs: ms }); }
    return out;
  }
  // Jesse: his options this leg, given the plan (back trail? fresh horses, first leg done?)
  function jesseOptions() {
    const F0 = full(); if (!F0) return { dests: [], plan: { back: false, fresh: false, legs: [] }, s0: null };
    const F = JJ.jview(F0); // planning never rolls the real die (that needs the posse's secret)
    const plan = S.plan || (S.plan = { key: turnKey(), back: false, fresh: false, legs: [], bribe: null, steal: false });
    let s0 = plan.bribe ? JJ.dryBribe(F, plan.bribe) : F; if (plan.steal && !JJ.stealWhy(s0)) s0 = JJ.stealHorse(JJ.clone(s0)); for (const L of plan.legs) s0 = JJ.dryLeg(s0, L);
    // a double ride's second leg (Andy, Dec 18): a walk plus one other kind of ride
    const first = plan.fresh && plan.legs.length ? plan.legs[0].tk : null;
    const legs = JJ.jesseLegs(s0, null, null, first).filter(L => plan.back ? L.tk === 'b' : L.tk !== 'b');
    const by = new Map(); for (const L of legs) { if (!by.has(L.to)) by.set(L.to, []); by.get(L.to).push(L); }
    const dests = []; for (const [to, Ls] of by) { Ls.sort((a, b) => 'whstr'.indexOf(a.mode) - 'whstr'.indexOf(b.mode)); dests.push({ to, modes: Ls.map(x => x.mode), legs: Ls }); }
    return { dests, s0, plan };
  }

  // ---------- Gang v Gang: bands, their rides, the gang's screen ----------
  // S.gsel = { at, who }: the band being ordered (your riders on one stop who haven't ridden this round; untick to split)
  // S.gplan = { key, back, fresh, legs }: as Jesse's plan in the classic chase (fresh horses: two rides)
  function myUnmoved() { const F = full(); if (!F || !F.secret) return []; const a = gangActor(); if (!a) return []; return a.riders.filter(r => JG.onMap(F, F.secret, r) && !F.secret.moved[r]); }
  function ensureGsel() {
    const F = full(); if (!F || !F.secret || F.turn !== 0) { S.gsel = null; return null; }
    const un = myUnmoved(), sec = F.secret;
    if (S.gsel && S.gsel.who.length && S.gsel.who.every(r => un.includes(r) && sec.pos[r] === S.gsel.at)) return S.gsel;
    if (!un.length) { S.gsel = null; return null; }
    const at = S.gsel && un.some(r => sec.pos[r] === S.gsel.at) ? S.gsel.at : sec.pos[un[0]];
    S.gsel = { at, who: bandDefault(at) }; S.gplan = null; S.choice = null; return S.gsel;
  }
  // Ride together / Split up (Andy, Dec 13: "merge them into a gang ... disband them"). The choice is remembered per
  // game ('jj:split:<gid>': the riders who chose to split): riders who split stay split while they share a stop, until
  // Ride together; riders who meet anyone else ride together by default.
  const splitKey = () => 'jj:split:' + (st() ? st().gid : '');
  const splitSet = () => new Set(store.get(splitKey(), []) || []);
  const setSplit = set => store.set(splitKey(), [...set].sort((a, b) => a - b));
  function bandDefault(at) {
    const F = full(), sec = F.secret, all = myRiders().filter(r => JG.onMap(F, sec, r) && sec.pos[r] === at), un = myUnmoved().filter(r => sec.pos[r] === at), sp = splitSet();
    if (all.length > 1 && all.every(r => sp.has(r))) return un.slice(0, 1); // still split: one rider at a time
    if (all.some(r => sp.has(r))) { for (const r of all) sp.delete(r); setSplit(sp); } // they met someone: together again
    return un;
  }
  function selectBand(at) { const F = full(); const un = myUnmoved().filter(r => F.secret.pos[r] === at); if (!un.length) return false; S.gsel = { at, who: bandDefault(at) }; S.gplan = null; S.choice = null; return true; }
  function rideTogether() { const gs = S.gsel; if (!gs) return; const F = full(), sp = splitSet(); for (const r of myRiders()) if (F.secret.pos[r] === gs.at) sp.delete(r); setSplit(sp); S.gsel = { at: gs.at, who: myUnmoved().filter(r => F.secret.pos[r] === gs.at) }; S.gplan = null; S.choice = null; Snd.tap(); refresh(); }
  function splitUp() { const gs = S.gsel; if (!gs) return; const F = full(), sp = splitSet(), here = myRiders().filter(r => JG.onMap(F, F.secret, r) && F.secret.pos[r] === gs.at); for (const r of here) sp.add(r); setSplit(sp); S.gsel = { at: gs.at, who: myUnmoved().filter(r => F.secret.pos[r] === gs.at).slice(0, 1) }; S.gplan = null; S.choice = null; Snd.tap(); refresh(); }
  function nextRider() { const gs = S.gsel; if (!gs) return; const F = full(), un = myUnmoved().filter(r => F.secret.pos[r] === gs.at); const i = un.indexOf(gs.who[0]); S.gsel = { at: gs.at, who: [un[(i + 1) % un.length]] }; S.gplan = null; S.choice = null; Snd.tap(); refresh(); }
  function gangPlan() { const k = turnKey() + ':' + (S.gsel ? S.gsel.at + '/' + S.gsel.who.join('') : ''); if (!S.gplan || S.gplan.key !== k) S.gplan = { key: k, back: false, fresh: false, legs: [], horse: null }; return S.gplan; }
  // the rides the band can take now (the second of two with fresh horses starts where the first ends)
  function gangLegsNow() {
    const F = full(); const gs = ensureGsel(); if (!F || !gs) return [];
    const sec = F.secret, plan = gangPlan(), who = gs.who; let legs;
    const mts = who.map(r => (plan.horse ? true : JG.mtOf(sec, r))); // a stolen or bought horse rides this turn
    const second = L1 => { const paid = L1.tk === 's' || L1.tk === 't' || L1.tk === 'b'; const Ts = who.map(r => Object.assign({}, sec.tk[r], { [L1.tk]: sec.tk[r][L1.tk] - (paid ? 1 : 0), f: sec.tk[r].f - 1 })); const ncs = who.map(r => !!L1.rob || (sec.nc[r] && !STOP[L1.to].store)); return JG.groupLegs(F, sec, who, L1.to, Ts, ncs, mts.map(m => m && (L1.tk === 'h' || L1.tk === 'b')), L1.tk); };
    if (!plan.legs.length) { legs = JG.groupLegs(F, sec, who, null, null, null, mts);
      // Double ride on: a first ride with no second ride after it is a dead end (a walk to a stop with no station leaves
      // the horses behind and nothing to ride), so it is not lit or listed. plan.dead counts them, for the hint
      if (plan.fresh) { const all = legs.filter(L => (plan.back ? L.tk === 'b' : L.tk !== 'b')); legs = legs.filter(L => second(L).length > 0); plan.dead = all.length - legs.filter(L => (plan.back ? L.tk === 'b' : L.tk !== 'b')).length; } }
    else legs = second(plan.legs[0]);
    return legs.filter(L => (plan.back && !plan.legs.length ? L.tk === 'b' : plan.back || plan.legs.length ? true : L.tk !== 'b'));
  }
  function gangDests() { const by = new Map(); for (const L of gangLegsNow()) { if (!by.has(L.to)) by.set(L.to, []); by.get(L.to).push(L); } const out = []; for (const [to, Ls] of by) { Ls.sort((a, b) => 'whstr'.indexOf(a.mode) - 'whstr'.indexOf(b.mode)); out.push({ to, modes: Ls.map(x => x.mode), legs: Ls }); } return out; }
  const gangFrom = () => { const plan = S.gplan; return plan && plan.legs.length ? plan.legs[0].to : S.gsel ? S.gsel.at : null; };
  function canRobHere(to) { const F = full(), gs = S.gsel, plan = S.gplan || { legs: [] }; if (!F || !gs) return false; const j = JG.jobAt(F, to); return !!(j && JG.jobOpen(F, to) && gs.who.length >= j.crew && !plan.legs.some(l => l.rob || l.brk)); }
  // a jailbreak (Andy, Dec 13): your riders are in the jail at this stop
  function canBreakHere(to) { const F = full(), gs = S.gsel, plan = S.gplan || { legs: [] }; if (!F || !gs) return false; return JG.canBreak(F, F.secret, to) && !plan.legs.some(l => l.rob || l.brk); }
  function gangUI(side) {
    const g = st(), ui = { hover: S.hover, jobs: true, mine: side === 'l' ? localPieces().filter(i => i > 0) : [] }, pub = JG.strip(g);
    if (side !== 'j' && g.phase === 'play' && cloudOn()) { const P = JG.possible(pub); ui.cloud = P.likely; }
    const last = g.log[g.log.length - 1]; if (last && last.shown.length && g.slot === last.slot + 1 && g.phase === 'play' && side !== 'j') { const seen = {}; ui.sights = last.shown.map(sp => ({ stop: sp, slot: last.slot, k: (seen[sp] = (seen[sp] || 0) + 1) - 1 })); }
    const jc = [...g.captures].reverse().find(c => c.jesseAt); if (jc && side !== 'j' && g.gang[0].out !== 'caught' && g.phase === 'play') ui.jesseSeen = { stop: jc.jesseAt, slot: jc.slot };
    const bc = g.opts.rivals ? [...g.captures].reverse().find(c => c.bobAt) : null; if (bc && side !== 'j' && g.gang[3].out !== 'caught' && g.phase === 'play') ui.bobSeen = { stop: bc.bobAt, slot: bc.slot }; // (Dec 20) a caught Younger gave up Bob Younger
    if (g.phase === 'over' && g.reveal) ui.safe = g.reveal.safe.filter(x => !JG.closedAt(g, x));
    if (side === 'l' && g.lsec) ui.cops = Object.assign({}, g.lsec.at); // the posse's own hidden officers
    if (g.closedSafe && g.closedSafe.length) ui.closedSafe = g.closedSafe.map(c => c.at); // public: the posse found them
    if (side === 'j') {
      const F = full(); if (F && F.secret) {
        ui.safe = JG.openSafes(F, F.secret); const tix = {}; for (let r = 0; r < 6; r++) if (F.secret.dest[r] && JG.onMap(F, F.secret, r)) (tix[F.secret.dest[r]] = tix[F.secret.dest[r]] || []).push(g.gang[r].short); for (const k in tix) tix[k] = tix[k].join(', '); ui.tickets = tix;
        ui.mine = myRiders().filter(r => JG.onMap(F, F.secret, r)).map(r => 100 + r);
      }
    }
    if (canAct()) {
      if (g.turn === 0) { ensureGsel(); if (S.gsel) { ui.dests = gangDests(); ui.selG = S.gsel.who.map(r => 100 + r); const F = full(), a = gangFrom(); if (F && F.secret && a && S.gsel.who.every(r => F.secret.tk[r].b > 0)) ui.backTrails = { from: a, to: JJ.BACK[a].slice(), on: !!(S.gplan && S.gplan.back) }; } }
      else { ui.dests = lawDests(g.turn); ui.sel = g.turn; }
      if (S.choice) { ui.target = S.choice.to; const m = S.choice.modes[0], f = S.choice.from || (g.turn === 0 ? gangFrom() : g.pieces[g.turn].pos); ui.path = JJRender.legPath(m.mode || m.tk, f, S.choice.to, m.via); ui.pathMode = m.tk === 'b' ? 'b' : (m.mode || m.tk); }
    } else if (S.sel != null) ui.sel = S.sel;
    if (S.intentShow) ui.intents = S.intentShow;
    return ui;
  }
  function pickGang(L, rob, brk) {
    const plan = gangPlan(), leg = { to: L.to, tk: L.tk, mode: L.mode, via: L.via, rob: !!rob }; if (brk) leg.brk = true;
    if (plan.fresh && plan.legs.length === 0) { plan.legs.push(leg); S.choice = null; Snd.hoof(); refresh(); return; }
    const legs = plan.legs.concat([leg]), who = S.gsel.who.slice(), horse = plan.horse; S.gplan = null; S.choice = null;
    const act = { t: 'ride', who, legs }; if (horse) act.horse = horse; commit(0, act);
  }
  function onTapGang(h, x, y) {
    const g = st(), F = full(), sec = F.secret;
    // a tap on one of your bands (a rider, or the stop it stands on when that stop isn't a ride) picks that band
    const ds = gangDests(), lit = h.stop && ds.find(d => d.to === h.stop);
    const bandAt = h.piece >= 100 ? sec.pos[h.piece - 100] : (!lit && h.stop ? h.stop : null);
    if (bandAt && myUnmoved().some(r => sec.pos[r] === bandAt)) { if (!S.gsel || S.gsel.at !== bandAt) { selectBand(bandAt); Snd.tap(); refresh(); R.focusTurn(bandAt); } else showCard(h, x, y, true); return; }
    if (h.piece != null && !lit) { showCard(h, x, y, true); return; }
    hideCard(); if (!h.stop) return;
    const stop = h.stop, plan = gangPlan();
    if (!lit) { const w = GH.whyNotRide(GH.view(F, 'j'), S.gsel ? S.gsel.who : [], stop, plan.back); if (plan.legs.length) w.c.items.unshift({ ok: true, text: `✓ double ride: your second ride starts at ${STOP[plan.legs[0].to].name}` }); whyToast(w.title, w.c); Snd.bad(); return; }
    S.choice = { to: stop, modes: lit.legs, from: gangFrom() }; Snd.tap();
    if (lit.legs.length === 1 && !canRobHere(stop) && !canBreakHere(stop) && !confirmRides()) return pickGang(lit.legs[0], false);
    refresh();
  }

  // ---------- taps ----------
  function onTap(h, x, y) {
    window.__jjLastTap = h;
    const g = st(); if (!g) return;
    if (!h) { hideCard(); return; } // tapping empty ground closes the card
    if (GMODE()) {
      if (x == null && h.stop && R._debug.stopXY(h.stop)) [x, y] = R._debug.stopXY(h.stop);
      if (canAct() && g.turn === 0) return onTapGang(h, x, y);
      if (h.piece != null && h.piece > 0 && h.piece < 100 && !(canAct() && h.stop && lawDests(g.turn).some(d => d.to === h.stop))) { S.sel = h.piece; R.flyTo(g.pieces[h.piece].pos, 2.4); refresh(); showCard(h, x, y, true); return; }
      if (!canAct()) { if (h.stop || h.piece != null) showCard(h, x, y, true); return; }
    }
    if (x == null && h.stop && R._debug.stopXY(h.stop)) [x, y] = R._debug.stopXY(h.stop);
    if (h.piece != null && h.piece > 0 && !(canAct() && h.stop && (g.turn === 0 ? jesseOptions().dests : lawDests(g.turn)).some(d => d.to === h.stop))) { S.sel = h.piece; R.flyTo(g.pieces[h.piece].pos, 2.4); refresh(); showCard(h, x, y, true); return; }
    if (!canAct()) { if (h.stop || h.piece === 0) showCard(h, x, y, true); return; }
    hideCard();
    const stop = h.stop; if (!stop) return;
    if (g.turn === 0) {
      const o = jesseOptions(), d = o.dests.find(x2 => x2.to === stop);
      if (!d) { const w = Help.whyNotRide(Help.view(o.s0 || full(), 'j'), 0, stop, o.plan.back); whyToast(w.title, w.c); Snd.bad(); return; }
      S.choice = { to: stop, modes: d.legs, from: o.s0.secret.pos }; Snd.tap();
      if (d.legs.length === 1 && !(STOP[stop].bank && !g.banks[stop]) && !confirmRides()) return pickJesse(d.legs[0], false);
      refresh(); return;
    }
    const d = lawDests(g.turn).find(x2 => x2.to === stop);
    if (!d) { const w = Help.whyNotRide(hv(), g.turn, stop); whyToast(w.title, w.c); Snd.bad(); return; }
    Snd.tap();
    if (d.legs.length === 1 && !confirmRides()) return commit(g.turn, { t: 'ride', to: stop, tk: d.legs[0].tk, via: d.legs[0].via });
    S.choice = { to: stop, modes: d.legs }; refresh();
  }
  function stopInfo(id) { const s = STOP[id], g = st(); const what = [s.town ? 'town' : null, s.rail ? 'train station' : null, s.stage ? 'stage station' : null, s.bank ? (g.banks[id] ? 'bank (robbed)' : `bank (${s.bank} bag${s.bank > 1 ? 's' : ''})`) : null, s.store ? 'general store' : null, s.stables ? 'stables' : null, s.landing ? 'riverboat landing' : null, s.hideout ? 'hideout' : null].filter(Boolean); return `${s.name}${what.length ? ' (' + what.join(', ') + ')' : ''}`; }
  function pickJesse(L, rob) {
    const plan = S.plan, leg = { to: L.to, tk: L.tk, mode: L.mode, via: L.via, rob: !!rob };
    if (plan.fresh && plan.legs.length === 0) { plan.legs.push(leg); S.choice = null; Snd.hoof(); refresh(); return; }
    const legs = plan.legs.concat([leg]), bribe = plan.bribe, steal = plan.steal; S.plan = null; S.choice = null;
    const act = { t: 'ride', legs }; if (bribe) act.bribe = bribe; if (steal) act.steal = true;
    commit(0, act);
  }

  // ---------- acting ----------
  function noteMine(before, after, pi, gBefore) {
    for (const e of after.fx.ev) if (e.seq > before && ((pi === 0 && (e.kind === 'jesse' || e.kind === 'gang')) || (pi > 0 && e.piece === pi && (e.kind === 'law' || e.kind === 'stay')))) S.mySeqs.add(e.seq);
    if (pi === 0 && after.secret && after.secret.gfx) for (const e of after.secret.gfx.ev) if (e.gseq > (gBefore || 0)) S.mySeqs.add('g' + e.gseq);
  }
  async function commit(pi, act, isBot) {
    const g = st(); if (!g || g.phase !== 'play') return;
    if (isPaused()) { if (!isBot) toast('The game is paused.'); return; }
    const E = EN();
    if (S.mode === 'local') {
      const err = E.check(g, pi, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return; }
      const n = E.apply(g, pi, act); if (!isBot) { noteMine(g.fx.seq, n, pi, g.secret && g.secret.gfx ? g.secret.gfx.seq : 0); S.away = null; }
      S.vgHold = pi === 0 && !isBot && soloBoth(); S.game = n; soundFor(pi, act); saveLocal(); onState(); if (S.vgHold && !R.busy()) { S.vgHold = false; onState(); } return;
    }
    if (GMODE() && pi === 0) return commitGangOnline(act, isBot);
    // online
    if (S.acting && !isBot) return; S.acting = !isBot; const gid = g.gid, seq0 = g.fx.seq; let newSec = null, after = null;
    try {
      const ok = await S.room.edit(d => {
        if (d.paused || !d.game || d.game.gid !== gid || d.game.fx.seq !== seq0 || d.game.phase !== 'play') return false;
        if (pi === 0) { const sec = loadSecret(d.game); if (!sec) return false; const F = Object.assign(JJ.clone(d.game), { secret: sec }); if (JJ.check(F, 0, act)) return false; const n = JJ.apply(F, 0, act); newSec = n.secret; saveSecret(gid, newSec); d.game = JJ.strip(n); }
        else { if (GMODE() && !(d.tok && d.tok.to === ME)) return false; if (E.check(d.game, pi, act)) return false; if (GMODE()) wlog(d); d.game = E.apply(d.game, pi, act); if (GMODE()) d.tok = d.game.opts.split ? (act.t === 'cop' && d.game.phase === 'play' ? Object.assign({}, d.tok, { seq: d.game.fx.seq, at: Date.now() }) : tokAfterLaw(d.game)) : tokRef(d.game); }
        after = d.game;
      });
      if (ok) { if (newSec) saveSecret(gid, newSec); if (!isBot) { noteMine(seq0, after, pi); S.away = null; } soundFor(pi, act); }
      else if (!isBot) toast('That didn\'t go through. Try again.');
    } finally { S.acting = false; refresh(); }
  }
  // online, the gang's orders stay on this device (in its saved secret) until the gang's round is done; then the round
  // goes into the room in one write, so the room never shows who rode with whom
  async function commitGangOnline(act, isBot) {
    if (st().opts.split) return commitSplit(act, isBot, st().half || 0);
    const g = st(), F = full(); if (!F) { if (!isBot) toast('The gang\'s secret is on another device.'); return; }
    if (!tokMine()) { if (!isBot) toast('Wait a moment: another device is writing.'); return; }
    const err = JG.check(F, 0, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return; }
    const n = JG.apply(F, 0, act); if (!isBot) { noteMine(F.fx.seq, n, 0, F.secret.gfx.seq); S.away = null; }
    if (n.fx.seq === F.fx.seq && n.phase === F.phase && n.turn === F.turn) { saveSecret(g.gid, n.secret, g.fx.seq); soundFor(0, act); refresh(); if (!(await handOff(n))) scheduleBot(); return; }
    if (S.acting && !isBot) return; S.acting = !isBot; const seq0 = g.fx.seq;
    // the round is done: one write with the public round, the next token holder, and the partner's copy of the secret
    const partner = gangHumans(g).find(p => p.cid !== ME); let m = null;
    if (partner && S.doc && S.doc.keys && S.doc.keys[partner.cid] && window.crypto && crypto.subtle) m = Object.assign(await sealFor(partner.cid, Object.assign({}, n.secret, { _pub: n.fx.seq }), S.doc), { gid: g.gid, n: n.commits.length, k: 'round' });
    saveSecret(g.gid, n.secret, n.fx.seq); // kept as the version for that public state; used only if the write lands
    try {
      const ok = await S.room.edit(d => { if (d.paused || !d.game || d.game.gid !== g.gid || d.game.fx.seq !== seq0 || d.game.phase !== 'play' || !(d.tok && d.tok.to === ME)) return false; wlog(d); d.game = JG.strip(n); d.tok = tokAfter(n); if (m) d.gsec = m; });
      if (ok) soundFor(0, act); else if (!isBot) toast('That didn\'t go through. Try again.');
    } finally { S.acting = false; refresh(); }
  }
  function soundFor(pi, act) { const tk = pi === 0 ? (act.legs ? act.legs[act.legs.length - 1].mode : null) : act.tk; /* a give or an officer: no hoofbeats */ if (tk === 't') Snd.whistle(); else if (tk === 's') Snd.coach(); else if (tk) Snd.hoof(); }
  function scheduleBot() {
    clearTimeout(S.botT); const g = st(); if (!g || g.phase === 'over' || isPaused()) return;
    if (S.mode === 'online') return onlineDuties();
    const p = playerOf(g.turn); if (!p || !p.bot || g.phase !== 'play') return;
    S.botT = setTimeout(() => { if (st() !== g || isPaused()) return; if (R && R.busy()) return scheduleBot(); const a = EN().botAction(g, g.turn); if (a) commit(g.turn, a, true); }, S.skipRest ? 30 : fastBots() ? 200 : 450);
  }
  // online: Jesse's device hides him, referees and plays a bot Jesse; the host plays the bot lawmen
  async function onlineDuties() {
    clearTimeout(S.botT); const g = st(); if (!g || !S.room || isPaused() || g.phase === 'over') return;
    if (GMODE()) return gangDuties(g);
    if (holdsSecret(g)) {
      if (g.phase === 'hide') { let sec = null; const ok = await S.room.edit(d => { if (!d.game || d.game.gid !== g.gid || d.game.phase !== 'hide') return false; const F = JJ.hide(d.game, Math.floor(Math.random() * 1e9)); sec = F.secret; saveSecret(g.gid, sec); d.game = JJ.strip(F); }); if (ok && sec) saveSecret(g.gid, sec); return; }
      const F = full(); if (!F) { if (!S.warnedSec) { S.warnedSec = true; toast('Jesse\'s secret trail is on another device. This game can only go on there.'); } return; }
      const r = JJ.referee(F);
      if (r) { let sec2 = null; const ok = await S.room.edit(d => { if (!d.game || d.game.gid !== g.gid || d.game.fx.seq !== g.fx.seq) return false; const s = loadSecret(d.game); const rr2 = s && JJ.referee(Object.assign(JJ.clone(d.game), { secret: s })); if (!rr2) return false; sec2 = rr2.secret; saveSecret(g.gid, sec2); d.game = JJ.strip(rr2); }); if (ok && sec2) saveSecret(g.gid, sec2); return; }
      if (g.turn === 0 && g.phase === 'play' && jessePlayer().bot) { S.botT = setTimeout(() => { if (st() !== g || isPaused()) return; if (R && R.busy()) return onlineDuties(); const F2 = full(); if (F2) commit(0, JJ.botAction(F2, 0), true); }, fastBots() ? 250 : 600); return; }
    }
    if (S.doc && S.doc.host === ME && g.phase === 'play' && g.turn > 0 && playerOf(g.turn).bot) {
      S.botT = setTimeout(() => { if (st() !== g || isPaused()) return; if (R && R.busy()) return onlineDuties(); commit(g.turn, JJ.botAction(JJ.strip(g), g.turn), true); }, fastBots() ? 250 : 550);
    }
  }

  // Gang v Gang online: the gang's device hides the gang, referees (catches, the end), keeps Jesse's ticket count and
  // plays the gang's bots; the host plays the bot lawmen
  // Single writer (Dec 13): the room holds a token, d.tok = { to: cid, why, seq, at }, and only its holder writes the game.
  // The order of play passes it on: the gang's device after hiding; the device of whoever moves next; after every
  // lawman's move, the gang's device ('ref') to look for catches (only it knows where the gang is), which then hands it
  // to the next mover. Between the two gang devices it travels with the encrypted secret. Every game write is checked
  // against the room's fx.seq inside a compare-and-set edit, so a retried write is never applied twice. If a 'ref'
  // holder stays silent for 45 s (a dropped device), the next mover may take the token (catches are found when it's back).
  const leadCid = g => { const jp = g.players.find(p => p.side === 'j' && !p.bot && p.cid); return jp ? jp.cid : (S.doc && S.doc.host); };
  // every game write in a Gang v Gang room notes who wrote it and who held the token (tests check they match)
  const wlog = d => { d.wlog = (d.wlog || []).concat([{ w: ME, t: d.tok ? d.tok.to : null, s: d.game && d.game.fx ? d.game.fx.seq : 0 }]).slice(-40); };
  const tokMine = () => !!(S.doc && (!S.doc.tok || S.doc.tok.to === ME));
  const tokRef = g => ({ to: leadCid(g), why: 'ref', seq: g.fx.seq, at: Date.now() });
  function tokAfter(n) {
    if (n.phase === 'over') return null;
    if (n.phase === 'hide' || n.phase === 'judge') return { to: leadCid(n), why: n.phase, seq: n.fx.seq, at: Date.now() };
    if (n.turn === 0) { if (!n.secret) return tokRef(n); const a = n.players[JG.gActor(n)]; return { to: a && !a.bot ? a.cid : leadCid(n), why: 'gang', seq: n.fx.seq, at: Date.now() }; }
    const p = n.players.find(q => q.pieces.includes(n.turn)); return { to: p && !p.bot && p.cid ? p.cid : S.doc.host, why: 'law', seq: n.fx.seq, at: Date.now() };
  }
  // the next to move is my partner: send them the secret and the token in one write
  async function handOff(n) {
    const nx = tokAfter(n); if (!nx || nx.to === ME) return false;
    const to = n.players.find(p => p.cid === nx.to); if (!to || !S.doc.keys || !S.doc.keys[to.cid]) return false;
    const m = Object.assign(await sealFor(to.cid, Object.assign({}, n.secret, { _pub: n.fx.seq }), S.doc), { gid: n.gid, n: n.commits.length, k: 'turn' });
    return S.room.edit(d => { if (!d.game || d.game.gid !== n.gid || d.game.fx.seq !== n.fx.seq || !(d.tok && d.tok.to === ME)) return false; wlog(d); d.gsec = m; d.tok = nx; });
  }
  async function gangDuties(g) {
    if (g.opts.split) return splitDuties(g);
    if (!tokMine()) return;
    const lead = leadCid(g) === ME;
    if (g.phase === 'hide') { if (!lead) return; const F = JG.hide(g, Math.floor(Math.random() * 1e9)); saveSecret(g.gid, F.secret, F.fx.seq); await S.room.edit(d => { if (!d.game || d.game.gid !== g.gid || d.game.phase !== 'hide' || !(!d.tok || d.tok.to === ME)) return false; wlog(d); d.game = JG.strip(F); d.tok = tokAfter(F); }); return; }
    const F = full(); if (!F) { if (lead && !S.warnedSec) { S.warnedSec = true; toast('The gang\'s secret is on another device. This game can only go on there.'); } return; }
    // Jesse's tickets from the posse (secret only), then the referee: catches, the end
    const before = JSON.stringify(F.secret.tk[0]) + JSON.stringify(F.secret.settled || null); JG.settle(F); if (JSON.stringify(F.secret.tk[0]) + JSON.stringify(F.secret.settled || null) !== before) saveSecret(g.gid, F.secret, g.fx.seq);
    const r = JG.referee(F), nx = tokAfter(r || F);
    const partner = gangHumans(g).find(p => p.cid !== ME), m0 = S.doc.gsec;
    const needStart = partner && (r || F).phase === 'play' && (r || F).turn === 0 && !(r || F).secret.moved.some(Boolean) && !(m0 && m0.to === partner.cid && m0.gid === g.gid && m0.n === g.commits.length && m0.ref === (r || F).fx.seq);
    if (r || (nx && nx.to !== ME) || needStart) {
      const n = r || F; let m = null;
      if (partner && S.doc.keys && S.doc.keys[partner.cid] && window.crypto && crypto.subtle && n.phase !== 'over') m = Object.assign(await sealFor(partner.cid, Object.assign({}, n.secret, { _pub: n.fx.seq }), S.doc), { gid: g.gid, n: n.commits.length, k: nx && nx.to === partner.cid ? 'turn' : 'start', ref: n.fx.seq });
      if (r) saveSecret(g.gid, r.secret, r.fx.seq);
      await S.room.edit(d => { if (!d.game || d.game.gid !== g.gid || d.game.fx.seq !== g.fx.seq || !(!d.tok || d.tok.to === ME)) return false; wlog(d); if (r) d.game = JG.strip(r); d.tok = nx; if (m) d.gsec = m; });
      return;
    }
    const a = gangActor();
    if (g.turn === 0 && g.phase === 'play' && a && a.bot) { S.botT = setTimeout(() => { if (st() !== g || isPaused()) return; if (R && R.busy()) return onlineDuties(); const F2 = full(); if (F2) commit(0, JG.botAction(F2, 0), true); }, fastBots() ? 250 : 600); return; }
    if (g.phase === 'play' && g.turn > 0 && playerOf(g.turn).bot && S.doc.host === ME) {
      S.botT = setTimeout(() => { if (st() !== g || isPaused()) return; if (R && R.busy()) return onlineDuties(); commit(g.turn, JG.botAction(JG.strip(g), g.turn), true); }, fastBots() ? 250 : 550);
    }
  }
  // a dropped 'ref' holder: after 45 s the next mover takes the token (only for the referee step; a player's own turn waits)
  setInterval(() => {
    const d = S.doc, g = st(); if (S.mode !== 'online' || !GMODE() || !d || !d.tok || !g || g.opts.split || g.phase !== 'play' || isPaused() || d.tok.to === ME || d.tok.why !== 'ref' || Date.now() - (d.tok.at || 0) < 45000) return;
    const mine = g.turn > 0 ? (() => { const p = playerOf(g.turn); return p && (p.bot ? d.host === ME : p.cid === ME); })() : !!full();
    if (mine) S.room.edit(x => { if (!x.tok || x.tok.why !== 'ref' || x.tok.at !== d.tok.at || !x.game || x.game.fx.seq !== g.fx.seq) return false; x.tok = { to: ME, why: 'claim', seq: g.fx.seq, at: Date.now() }; });
  }, 5000);


  // ---------- rival gangs online: each gang keeps its own secret (Andy, Dec 18) ----------
  // Gang k's secret lives on the device of its player (or, for a bot gang, a device that isn't the rival's: a posse
  // player's, else the host's). The room holds only the public state. What passes between the gangs (the safehouses at
  // the start, Jesse's gang's part of each round, its witness reports) goes Jesse's gang -> the Youngers, encrypted to
  // the Youngers' device (d.gx), and is only what becomes public anyway once the round is published. The token says
  // whose device acts: {why: 'hide' | 'gang' | 'ref' | 'judge', k} for a gang's device, 'law' for a mover.
  const myGangK = g => { if (!g || !g.opts.split || S.mode !== 'online') return null; const p = g.players.find(q => q.side === 'j' && !q.bot && q.cid === ME); return p ? gangOfP(p) : null; };
  function holderOf(g, k) { const p = JG.halfPlayer(g, k); if (p && !p.bot && p.cid) return p.cid; const l = g.players.find(q => q.side === 'l' && !q.bot && q.cid); return l ? l.cid : S.doc.host; }
  const sver = g => [g.fx.seq, g.phase, g.half || 0, g.commits.length, JSON.stringify(g.hid || 0), JSON.stringify(g.hc || 0), g.rev ? g.rev.map(Boolean).join() : '', JSON.stringify(g.gone || 0)].join('|');
  const tk0 = (to, why, k, n) => ({ to, why, k, seq: n.fx.seq, at: Date.now() });
  function tokAfterSplit(n) {
    if (n.phase === 'over') return null;
    if (n.phase === 'hide') { const k = n.hid && n.hid[0] ? 1 : 0; return tk0(holderOf(n, k), 'hide', k, n); }
    if (n.phase === 'judge') { const k = n.rev && n.rev[0] ? 1 : 0; return tk0(holderOf(n, k), 'judge', k, n); }
    if (n.turn === 0) { const k = n.half || 0; return tk0(holderOf(n, k), 'gang', k, n); }
    const p = n.players.find(q => q.pieces.includes(n.turn)); return tk0(p && !p.bot && p.cid ? p.cid : S.doc.host, 'law', null, n);
  }
  const tokAfterLaw = n => (n.phase === 'play' || n.phase === 'judge' ? tk0(holderOf(n, 0), n.phase === 'judge' ? 'judge' : 'ref', 0, n) : tokAfterSplit(n));
  const nextAfterRef = (k, n) => (n.phase === 'play' && k === 0 ? tk0(holderOf(n, 1), 'ref', 1, n) : tokAfterSplit(n));
  // what Jesse's gang has handed the Youngers (decrypted on the Youngers' device only)
  const inboxKey = () => 'jj:gx:' + (S.room ? S.room.code : 'x') + ':' + ME;
  const inbox = g => { const v = store.get(inboxKey(), null); return v && v.gid === g.gid ? v : { gid: g.gid, part: null, wit: [], safe: null, seen: [] }; };
  async function gxRelay(doc) {
    const g = doc && doc.game, m = doc && doc.gx; if (!g || !g.opts.split || !m || m.to !== ME || m.gid !== g.gid) return;
    const box = inbox(g); if (box.seen.includes(m.id)) return;
    try { const x = await openFrom(m, doc); const b2 = inbox(g); if (b2.seen.includes(m.id)) return; if (x.safe) b2.safe = x.safe; if (x.part) b2.part = x.part; if (x.wit && x.wit.length) b2.wit = b2.wit.concat(x.wit).filter(w => w.slot >= g.slot - 2).slice(-40); b2.seen = b2.seen.concat([m.id]).slice(-30); store.set(inboxKey(), b2); }
    catch (e) { console.error('gx relay', e); }
  }
  // gang k's full view on this device (the Youngers' with what Jesse's gang handed over)
  function fullK(g, k) {
    const sec = loadSecret(g, k); if (!sec) return null; const F = Object.assign(JJ.clone(g), { secret: JJ.clone(sec) });
    if (k === 1) { const b = inbox(g); if (b.part && b.part.slot === g.slot && (g.half || 0) === 1) F.secret.inPart = b.part; F.secret.inWit = b.wit; F.secret.rivalRobs = b.part && b.part.slot === g.slot ? b.part.part.robs.map(x => x.stop) : []; }
    return F;
  }
  // write gang k's new state: the public part to the room, the secret on this device, Jesse's gang's hand-over sealed
  async function writeSplit(g, k, n, tok) {
    const sec = JJ.clone(n.secret); let out = null;
    if (k === 0 && (sec.outPart || (sec.outWit && sec.outWit.length) || sec.outSafe)) out = { gid: g.gid, part: sec.outPart ? { slot: n.slot, part: sec.outPart } : null, wit: sec.outWit || [], safe: sec.outSafe || null };
    delete sec.outPart; delete sec.outWit; delete sec.outSafe; const usedPart = k === 1 && !n.secret.inPart && !!(g.half === 1 && inbox(g).part); delete sec.inPart; delete sec.inWit;
    const m = out ? Object.assign(await sealFor(holderOf(g, 1), out, S.doc), { k: 1, gid: g.gid, id: Math.random().toString(36).slice(2) }) : null;
    if (n.phase !== 'over') saveSecret(g.gid, sec, n.fx.seq);
    S.acting = true; S.actingAt = Date.now(); const v0 = sver(g);
    try {
      S.wsStage = 'edit'; // a write that never comes back (a lost connection) gives up after 60 s; the duties try again
      const ok = await Promise.race([S.room.edit(d => { S.wsStage = 'fn'; if (!d.game || d.game.gid !== g.gid || sver(d.game) !== v0 || !(d.tok && d.tok.to === ME)) return false; wlog(d); d.game = JG.strip(n); d.tok = tok; if (m) d.gx = m; S.wsStage = 'put'; }), new Promise(res => setTimeout(() => { S.wsStage = 'timeout'; res(false); }, 60000))]);
      S.wsStage = 'done:' + ok;
      if (ok && usedPart) { const b = inbox(g); b.part = null; store.set(inboxKey(), b); }
      return ok;
    } finally { S.acting = false; setTimeout(() => onlineDuties(), 300); }
  }
  async function commitSplit(act, isBot, k, F0) {
    const g = st(), F = F0 || fullK(g, k); if (!F) { if (!isBot) toast('Your gang\'s secret is on another device.'); return; }
    if (!tokMine()) { if (!isBot) toast('Wait a moment: another device is writing.'); return; }
    const err = JG.check(F, 0, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return; }
    const n = JG.apply(F, 0, act); if (!isBot) { noteMine(F.fx.seq, n, 0, F.secret.gfx.seq); S.away = null; }
    if (n.fx.seq === F.fx.seq && n.phase === F.phase && n.turn === F.turn && (n.half || 0) === (F.half || 0)) { // more riders to move: the orders stay on this device
      const sec = JJ.clone(n.secret); delete sec.inPart; delete sec.inWit; saveSecret(g.gid, sec, g.fx.seq); soundFor(0, act); refresh(); scheduleBot(); return;
    }
    const ok = await writeSplit(g, k, n, tokAfterSplit(n)); if (ok) soundFor(0, act); else if (!isBot) toast('That didn\'t go through. Try again.');
    refresh();
  }
  async function splitDuties(g) {
    if (S.splitRun) { S.splitAgain = true; return; } S.splitRun = true; // one at a time on a device
    try { await splitDutiesOnce(g); } catch (e) { console.error('split duties', e); S.splitErr = String(e && e.stack || e); } finally { S.splitRun = false; }
    if (S.splitAgain) { S.splitAgain = false; setTimeout(() => onlineDuties(), 50); }
  }
  async function splitDutiesOnce(g) {
    const d = S.doc; if (!d || !d.tok || d.tok.to !== ME || S.acting) return;
    await gxRelay(d); if (S.doc !== d || st() !== g) return;
    const t = d.tok;
    if (g.phase === 'hide') {
      const k = g.hid && g.hid[0] ? 1 : 0; if (holderOf(g, k) !== ME) return;
      const safe = k === 1 ? inbox(g).safe : null; if (k === 1 && !safe) return; // the safehouses haven't come over yet
      const n = JG.hideHalf(g, k, Math.floor(Math.random() * 1e9), safe); if (k === 0) n.secret.outSafe = n.secret.safe.slice();
      await writeSplit(g, k, n, tokAfterSplit(n)); return;
    }
    if (t.why === 'law') { if (g.phase === 'play' && g.turn > 0 && playerOf(g.turn).bot && S.doc.host === ME) S.botT = setTimeout(() => { if (st() !== g || isPaused()) return; if (R && R.busy()) return onlineDuties(); commit(g.turn, JG.botAction(JG.strip(g), g.turn), true); }, fastBots() ? 250 : 550); return; }
    const k = t.k; if (k == null || holderOf(g, k) !== ME) return;
    const F = fullK(g, k); if (!F) { if (!S.warnedSec) { S.warnedSec = true; toast('A gang\'s secret is on another device. This game can only go on there.'); } return; }
    const r = JG.referee(F);
    if (r || t.why === 'ref' || t.why === 'judge') { await writeSplit(g, k, r || F, t.why === 'ref' && (r || F).phase === 'play' ? nextAfterRef(k, r || F) : tokAfterSplit(r || F)); return; }
    if (t.why === 'gang' && g.turn === 0 && (g.half || 0) === k && JG.halfPlayer(g, k).bot) S.botT = setTimeout(() => { if (st() !== g || isPaused()) return; if (R && R.busy()) return onlineDuties(); const F2 = fullK(g, k); if (F2) commitSplit(JG.botAction(F2, 0), true, k, F2); }, fastBots() ? 250 : 600);
  }

  // ---------- Gang v Gang online with two gang players on two devices ----------
  // The gang's secret is shared between its two players only, end to end: each gang device makes an ECDH key pair and
  // puts the public half in the room (d.keys); the secret travels in the room encrypted (AES-GCM, a key only the two
  // gang devices can work out), in d.gsec = { to, from, gid, n, iv, ct }. It travels twice a round at most, when the
  // turn passes from one gang player to the other, so even the number of writes says nothing about the bands.
  const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const EC = { name: 'ECDH', namedCurve: 'P-256' };
  async function myKey() {
    const k0 = 'jj:ek:' + S.room.code + ':' + ME; let k = store.get(k0, store.get('jj:ek:' + S.room.code, null)); // (a game from before the device id kept its key under the room alone)
    if (!k) { const kp = await crypto.subtle.generateKey(EC, true, ['deriveKey']); k = { pub: await crypto.subtle.exportKey('jwk', kp.publicKey), priv: await crypto.subtle.exportKey('jwk', kp.privateKey) }; store.set(k0, k); }
    return k;
  }
  async function pairKey(theirPub) { const k = await myKey(); const priv = await crypto.subtle.importKey('jwk', k.priv, EC, false, ['deriveKey']), pub = await crypto.subtle.importKey('jwk', theirPub, EC, false, []); return crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  async function sealFor(cid, obj, doc) { const key = await pairKey(doc.keys[cid]), iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))); return { to: cid, from: ME, iv: b64(iv), ct: b64(ct) }; }
  async function openFrom(m, doc) { const key = await pairKey(doc.keys[m.from]); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(m.iv) }, key, unb64(m.ct)); return JSON.parse(new TextDecoder().decode(pt)); }
  const gangHumans = g => g.players.filter(p => p.side === 'j' && !p.bot && p.cid);
  async function gangRelay(doc) {
    const g = doc.game; if (!window.crypto || !crypto.subtle || gangHumans(g).length < 2 || !gangHumans(g).some(p => p.cid === ME)) return;
    if (!(doc.keys && doc.keys[ME])) { if (!S.keyAsk) { S.keyAsk = true; const k = await myKey(); await S.room.edit(d => { d.keys = d.keys || {}; if (d.keys[ME]) return false; d.keys[ME] = k.pub; }); S.keyAsk = false; } return; }
    const m = doc.gsec; if (!m || m.to !== ME || m.gid !== g.gid || S.gsecSeen === m.ct) return;
    S.gsecSeen = m.ct;
    try { const sec = await openFrom(m, doc); if (JG.fits(sec, S.game)) { saveSecret(g.gid, sec, sec._pub != null ? sec._pub : S.game.fx.seq); S.vCache = null; refresh(); scheduleBot(); } } catch (e) { console.error('gang relay', e); }
  }
  // ---------- HUD, riders, dock ----------
  function renderHUD() {
    // the round being played: the posse rides in the round Jesse just rode (FINDINGS #12: the posse's first turn said "Round 2")
    const g = st(), rounds = g.opts.rounds, slot = Math.max(1, Math.min(g.phase === 'play' && g.turn !== 0 && g.slot > 1 ? g.slot - 1 : g.slot, rounds));
    const nextRev = g.opts.reveal.find(r => r >= g.slot);
    $('#roundBox').innerHTML = `Round ${slot}<small>of ${rounds}${nextRev ? ` · seen in round ${nextRev}` : ''}</small>`;
    setTip($('#roundBox'), `Round ${slot} of ${rounds}`, `Each round Jesse rides first, in secret, then each lawman rides once. ${nextRev ? `Next show-yourself round: ${nextRev} (a wanted poster goes up where he is).` : 'No show-yourself rounds are left.'} If he is still free after round ${rounds}, he wins.`);
    if (GMODE()) {
      const left = JG.roundsLeft(g), late = g.phase === 'play' && left <= 4;
      $('#roundBox').innerHTML = `Round ${slot}<small>of ${rounds}${late ? ` · <b style="color:#ffb08a">${left === 1 ? 'last round' : left + ' left'}</b>` : nextRev ? ` · seen in round ${nextRev}` : ''}</small>`;
      setTip($('#roundBox'), `Round ${slot} of ${rounds}`, `Each round the gang rides first, in secret (every free rider once), then each lawman rides once. ${nextRev ? `Next show-yourself round: ${nextRev} (${g.opts.reveal.indexOf(nextRev) + 1} rider${g.opts.reveal.indexOf(nextRev) ? 's' : ''} seen, never named).` : ''} After round ${rounds}, every rider still on the map is caught.`);
    }
    const box = $('#tlog'); box.innerHTML = '';
    setTip(box, GMODE() ? 'The gang\'s travel log' : 'Jesse\'s travel log', GMODE() ? 'One square a round for every rider who rode, all mixed together, in the colour of how they travelled: pale on foot, tan horse, green stagecoach, red train, black back trail. Two colours in one square: fresh horses (two rides). A gold ring: a tracked rider (tap the round to see who). $: a job was robbed. Red dot: riders were seen. Gold-edged rounds: show-yourself rounds.' : STATIC_TIPS['#tlog'][1]);
    if (GMODE()) { // the gang's log: every rider's ride each round, mixed together
      for (let s = 1; s <= rounds; s++) {
        const e = g.log[s - 1], c = el('div', lcClass(g, s, e));
        c.dataset.slot = s; c.dataset.sheet = 'no';
        setTip(c, `Round ${s}`, e ? `The gang: ${JG.describeRound(e)}.` : g.opts.reveal.includes(s) ? `Not ridden yet. A show-yourself round: ${g.opts.reveal.indexOf(s) + 1} rider${g.opts.reveal.indexOf(s) ? 's' : ''} will be seen, never named.` : 'Not ridden yet.');
        if (e && s === g.log.length) { c.classList.add('big'); c.innerHTML = bigGang(e); box.appendChild(c); continue; } // (Dec 20) the last round ridden, in words
        c.innerHTML = (e ? `<b>${s}</b>` : lcHTML(s, rounds, null)) + (e ? `<span class="gr">${e.rides.slice(0, 6).map(x => `<i class="${x.two ? 'two' : ''}${x.who != null ? ' trk' : ''}" ${x.who != null ? `title="${esc(JG.GANG[x.who].short)}"` : ''} style="background:${MODE_COL[x.tk]};${x.two ? `--c2:${MODE_COL[x.two.tk]}` : ''}"></i>`).join('')}</span>` + (e.robs.length ? `<span class="rob">$</span>` : '') + (e.shown.length ? '<span class="seen"></span>' : '') : '');
        box.appendChild(c);
      }
      // (pictures, fault 8) last round's card is never cut by the edge: it starts the strip, the round being ridden beside it
      const cur = box.querySelector('.big') || box.querySelector('.now'); if (cur) cur.scrollIntoView({ inline: cur.classList.contains('big') ? 'start' : 'center', block: 'nearest' });
      return;
    }
    for (let s = 1; s <= rounds; s++) {
      const e = g.log[s - 1], c = el('div', lcClass(g, s, e)), at = g.reveal && g.reveal.path ? (g.reveal.path.find(q => q.slot === s) || {}).pos : null;
      c.dataset.slot = s; c.dataset.sheet = 'no'; setTip(c, `Round ${s}${s === rounds ? ' (the last round)' : ''}`, (e ? `Jesse's ride: ${JJ.describeEntry(e)}${e.tk === 'b' ? ' (he hid how he travelled)' : ''}${at ? `. He was at ${at} ${STOP[at].name}` : ''}.` : g.opts.reveal.includes(s) ? 'Not ridden yet. A show-yourself round: a wanted poster goes up where Jesse is.' : 'Not ridden yet.') + (s === rounds ? ` If Jesse is still free after this round, he wins.` : '') + ' Tap "Log key" for what every mark means.');
      c.innerHTML = lcHTML(s, rounds, e && { col: MODE_COL[e.tk], dir: e.dir, seen: !!(e.shown || e.rob), rob: !!e.rob, rum: !!e.rum, hid: !!e.hid });
      if (e && s === g.log.length) { c.classList.add('big'); c.innerHTML = bigJesse(e, at); } // (Dec 20) the last round ridden, in words
      box.appendChild(c);
    }
    const cur = box.querySelector('.now'); if (cur) cur.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  // the last round ridden, big and in words (Andy, Dec 20: "the log at the top is still way too small. I want the
  // current turn (or last turn) to be a bigger deal and easier to read")
  const RIDE_WORD = { w: 'on foot', h: 'by horse', s: 'by stagecoach', t: 'by train', b: 'by back trail', r: 'by riverboat' };
  const RIDE_ICON = { w: '🚶', h: '🐎', s: '🚌', t: '🚂', b: '❓', r: '⛴' };
  function bigJesse(e, at) {
    const bits = [];
    if (e.dir != null) bits.push(`heading ${DIR_ARROW[e.dir]}`);
    if (e.rob) bits.push('<em class="hot">robbed a bank $</em>'); else if (e.shown) bits.push('<em class="hot">seen!</em>');
    if (e.rum) bits.push('💵 a bribe');
    if (at) bits.push(`at ${esc(STOP[at].name)}`);
    return `<span class="bn">Round ${e.slot}</span><span class="bt"><i style="background:${MODE_COL[e.tk]}"></i>${RIDE_ICON[e.tk] || ''} Jesse rode ${RIDE_WORD[e.tk] || ''}</span>${bits.length ? `<span class="bs">${bits.join(' · ')}</span>` : ''}`;
  }
  function bigGang(e) {
    const n = {}; e.rides.forEach(x => { n[x.tk] = (n[x.tk] || 0) + 1; if (x.two) n[x.two.tk] = (n[x.two.tk] || 0) + 1; });
    const rides = Object.keys(n).map(k => `<i style="background:${MODE_COL[k]}"></i>${n[k] > 1 ? n[k] + '×' : ''}${RIDE_ICON[k] || ''}`).join(' ');
    const bits = [];
    if (e.robs.length) bits.push(`<em class="hot">${e.robs.length > 1 ? e.robs.length + ' jobs robbed' : 'a job robbed'} $</em>`);
    if (e.shown.length) bits.push(`<em class="hot">${e.shown.length} seen!</em>`);
    if (e.rides.some(x => x.who != null)) bits.push('a tracked rider');
    return `<span class="bn">Round ${e.slot}</span><span class="bt">${e.rides.length} rode ${rides}</span>${bits.length ? `<span class="bs">${bits.join(' · ')}</span>` : ''}`;
  }
  // the travel log's squares (Andy, Dec 14: "bigger, make the last round biggest, a better key so they tell the story")
  // the pointer sits under the round being played: the posse rides in the round the outlaws just rode (as the round box)
  const curRound = g => (g.phase === 'play' && g.turn !== 0 && g.slot > 1 ? g.slot - 1 : g.slot);
  function lcClass(g, s, e) { const now = s === curRound(g) && g.phase === 'play'; return 'lc' + (g.opts.reveal.includes(s) ? ' rev' : '') + (now ? ' now' : '') + (s === g.opts.rounds ? ' last' : '') + (!e && !now && !(s === g.slot && g.phase === 'play') ? ' fut' : ''); }
  function lcHTML(s, rounds, x) {
    const fin = s === rounds ? '<span class="fin">🏁</span>' : '';
    if (!x) return `<b>${s}</b>` + fin;
    return `<b>${s}</b><i style="background:${x.col}"></i>` + (x.dir != null ? `<span class="dir">${DIR_ARROW[x.dir]}</span>` : '') + (x.seen ? '<span class="seen"></span>' : '') + (x.rob ? '<span class="rb">$</span>' : '') + (x.rum ? '<span class="rm">💵</span>' : '');
  }
  // "Log key": what every mark means, and the story of the chase so far in words (public: the log, sightings, rumours)
  function logKeySheet() {
    const g = st(); if (!g) return; const gm = GMODE(), R0 = g.opts.rounds;
    const cell = (cls, x, n) => `<div class="lc ${cls}">${lcHTML(n || 7, n === R0 ? R0 : 99, x)}</div>`;
    const rows = [
      [cell('', { col: MODE_COL.h }), gm ? 'A round the gang rode: one small square for each rider, in the colour of the ride (pale on foot, tan horse, green stagecoach, red train, black back trail). The squares are shuffled: nobody knows who rode which.' : 'How Jesse rode that round: pale on foot, tan horse, green stagecoach, red train, black back trail (hidden). Never where.'],
      [cell('rev', null), gm ? 'Gold edge 👁: a show-yourself round. Some riders are seen (never named).' : 'Gold edge 👁: a show-yourself round. A wanted poster goes up where he is, and he is recognized.'],
      [cell('', { col: MODE_COL.t, seen: true }), gm ? 'Red dot: riders were seen that round.' : 'Red dot: he was seen that round (a poster or a robbery). The poster stays on the map.'],
      [cell('', { col: MODE_COL.s, rob: true, seen: true }), gm ? '$: a job was robbed that round.' : '$: he robbed a bank that round. Every lawman gets +1 horse ticket, and his next ride shows its direction.'],
      [cell('', { col: MODE_COL.h, dir: 2 }), 'Arrow: the direction the posse saw (a known horse, or a hot trail after a robbery).'],
      ...(gm ? [] : [[cell('', { col: MODE_COL.w, rum: true }), '💵: a bribe. Money changed hands near a town before that ride: he started that round near there.']]),
      [cell('now', null), 'The round being played now (the little pointer).'],
      [cell('last', null, R0), gm ? `The last round (${R0}). After it, every rider still on the map is caught.` : `The last round (${R0}). If Jesse is still free after it, he wins.`]
    ];
    const story = [];
    if (gm) g.log.forEach(e => story.push(`<b>Round ${e.slot}:</b> ${esc(JG.describeRound(e))}`));
    else { const F = viewSide() === 'j' ? full() : null, P = g.reveal && g.reveal.path ? g.reveal.path : F && F.secret ? F.secret.path : null; // his own stops only on his own screen (or at the end)
      const HOW = { w: 'on foot', h: 'by horse', s: 'by stagecoach', t: 'by train', b: 'by a back trail (hidden)', r: 'by riverboat' };
      g.log.forEach(e => { const at = P ? (P.find(q => q.slot === e.slot) || {}).pos : null, rest = JJ.describeEntry(e).split(/, |; /).slice(1); story.push(`<b>Round ${e.slot}:</b> ${F && !g.reveal ? 'you rode' : 'Jesse rode'} ${HOW[e.tk] || ''}${at ? ` to ${at} ${esc(STOP[at].name)}` : ''}${rest.length ? '; ' + esc(rest.join('; ')) : ''}.`); }); }
    overlay(`<div class="sheet keySheet"><h2>Reading the travel log</h2><p class="note" style="margin-top:0">The squares across the top tell the story of the chase, one a round, left to right.</p>${rows.map(r => `<div class="krow">${r[0]}<span>${r[1]}</span></div>`).join('')}<h3>The story so far</h3><div class="story">${story.length ? story.reverse().join('<br>') : 'Nobody has ridden yet.'}</div><div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
  }
  // the counters on screen: held back until each move's beat plays, then they tick (S.dt; synced when the board is idle)
  function shownCounts() {
    const g = st(); if (!g) return null;
    if (!S.dt || S.dt.gid !== g.gid || !R || !R.busy()) { const F = viewSide() === 'j' ? full() : null; S.dt = { gid: g.gid, tk: g.pieces.map(p => Object.assign({}, p.tickets || {})), loot: F && F.secret && !GMODE() ? JJ.carried(F) : g.loot }; S.dsec = F && F.secret && !GMODE() ? { nc: F.secret.needClothes, nh: F.secret.needHorse, m: F.secret.mount !== false } : null; }
    return S.dt;
  }
  const tkSpan = (i, k, n) => `<span class="${S.tickNow.has(i + ':' + k) ? 'tick' : ''}">${n}</span>`;
  // an outlaw's supply: stagecoach and train tickets, back trails (no horse tickets: Andy, Dec 18)
  const jTkHTML = T => ['s', 't'].map(k => `<span class="tk"><i style="background:${MODE_COL[k]}"></i>${tkSpan(0, k, T[k])}<em>${k === 's' ? 'coach' : 'train'}</em></span>`).join('') + `<span class="tk"><i style="background:#22252b"></i>${tkSpan(0, 'b', T.b)}<em>back</em></span>`; // labelled (FINDINGS #19)
  const TK_SIGN = { h: '🐎', s: '🚌', t: '🚂' }; // (pictures, fault 10) three coloured dots and "7 5 2" said nothing: each count carries its sign
  const tkHTML = (T, i) => ['h', 's', 't'].map(k => `<span class="tk"><i class="sg" style="background:${MODE_COL[k]}">${TK_SIGN[k]}</i>${i != null ? tkSpan(i, k, T[k]) : T[k]}</span>`).join('');
  function renderRiders() {
    if (GMODE()) return renderGangRiders();
    const g = st(), box = $('#riders'); box.innerHTML = ''; const side = viewSide();
    const mine = localPieces(), C = shownCounts(), v = hv();
    g.pieces.forEach((p0, i) => {
      const p = Object.assign({}, p0, { tickets: C.tk[i] || p0.tickets }), loot = C.loot;
      if (i === 0 && side !== 'j' && g.phase !== 'over') { // the posse sees what is public about him
        const n = g.phase === 'play' ? JJ.possible(JJ.strip(g)).size : null;
        const b = el('button', 'rc' + (g.turn === 0 ? ' turn' : ''), `<span class="sw" style="background:#1d1d22">J</span><span class="nm">Jesse${g.recog ? ' <small style="color:#a8382c">Recognized in round ' + g.recog + '</small>' : '<small>not yet seen</small>'}<small>${n != null ? `<b class="could">could be on ${n} stop${n === 1 ? '' : 's'}</b> · ` : ''}robbed ${S.tickNow.has('loot') ? `<span class="tick">${loot}</span>` : loot}${JJ.rumours(g).length ? ` (${JJ.rumours(g).length} rumour${JJ.rumours(g).length > 1 ? 's' : ''})` : ''} · back ${tkSpan(0, 'b', p.tickets.b)} · double ${tkSpan(0, 'f', p.tickets.f)}</small></span>`);
        b.dataset.pi = 0; setTip(b, 'Jesse James', `${v ? Help.jesseStatus(v).text + '. ' : ''}Back trails left (${p.tickets.b}): secret trails to a nearby town the posse can't see. Double rides left (${p.tickets.f}): on foot plus one other ride in one turn. Tap to fly to where he was last seen.`);
        b.onclick = () => { const ls = g.sightings[g.sightings.length - 1]; if (ls) R.flyTo(ls.stop, 2.4); else toast('Nobody has seen him yet. The red marks are where he could be.'); };
        box.appendChild(b); return;
      }
      const moved = i > 0 && p.moved === g.slot && g.turn !== i, isTurn = g.turn === i && g.phase === 'play';
      const col = i === 0 ? '#1d1d22' : p.color, who = playerOf(i);
      const sub = i === 0 ? `💰 ${S.tickNow.has('loot') ? `<span class="tick">${loot}</span>` : loot} carried${viewSide() === 'j' && full() && full().secret ? (full().secret.mount ? ' · 🐎' : ' · 🚶 on foot') : ''} · back ${tkSpan(0, 'b', p.tickets.b)} · double ${tkSpan(0, 'f', p.tickets.f)}` : tkHTML(p.tickets, i);
      const b = el('button', 'rc' + (isTurn ? ' turn' : '') + (moved ? ' done' : ''), `<span class="sw" style="background:${col}">${moved ? '✓' : (i === 0 ? 'J' : i)}</span><span class="nm">${esc(i === 0 ? 'Jesse James' : p.short)}${mine.includes(i) && who && who.name ? ` <small>${esc(who.bot ? 'bot' : seatName(who))}${isTurn ? ' · your move' : ''}</small>` : `<small>${who && who.bot ? 'bot' : esc(who ? seatName(who) : '')}</small>`}<small>${sub}</small></span>`);
      b.dataset.pi = i; let stx = ''; if (v && g.phase === 'play') { try { stx = (i === 0 ? Help.jesseStatus(v) : Help.lawStatus(v, i)).text + '. '; } catch (e) { /* */ } }
      setTip(b, i === 0 ? 'You, Jesse James' : `${p.short}${who && who.bot ? ' (bot)' : ''}`, i === 0 ? `${stx}Tap to fly to your stop.` : `${stx}The coloured squares are his horse, stagecoach and train tickets. Tap to fly to him.${who && who.bot ? ' Hover him on the map (or press and hold) to see where he will likely ride next.' : ''}`);
      b.onclick = () => { S.sel = i; const pos = i === 0 ? (full() && full().secret ? full().secret.pos : null) : p.pos; if (pos) R.flyTo(pos, 2.4); refresh(); };
      box.appendChild(b);
    });
  }
  // (Dec 19) at the end the caption over the map says how it ended: the dock says what to look at, not the same line again
  // and one clear thing to do next: the result card again (report() sends the result only once)
  function overBtn(panel) { if (R && R.busy()) return; const b = el('button', 'btn go', '📜 See the result again'); b.id = 'overAgain'; b.style.minHeight = '44px'; b.style.marginTop = '8px'; b.onclick = () => gameOver(); panel.appendChild(b); }
  function overHint() { return R && R.busy() ? '⏳ The last ride is playing…' : '🗺 The chase is over. Every rider\'s whole path is drawn on the map.'; }
  const DBL_HTML = '<b>Double ride</b> = 🚶 on foot <b>+</b> one other, either order (a horse ride goes first: a walk leaves the horse behind):<div class="combos"><span class="combo">horse, then 🚶</span><span class="combo">🚶 + stagecoach</span><span class="combo">🚶 + train</span><span class="combo">🚶 + riverboat</span><span class="combo">🚶 + back trail</span><span class="combo no">✗ two of the same</span></div>';
  function renderDock() {
    if (GMODE()) return renderGangDock();
    const g = st(), hint = $('#hint'), panel = $('#panel'); panel.innerHTML = '';
    const side = viewSide();
    if (g.phase === 'over') { hint.innerHTML = overHint(); overBtn(panel); return; } // the result only once its beat has played; the caption says it, the dock says it once more never (Dec 19)
    if (side === 'j' && full()) { panel.appendChild(jesseStatus()); if (g.turn === 0 && canAct()) { const wc = wantedBox(Help.wantedCard(hv())); if (wc) panel.appendChild(wc); } }
    if (!canAct()) { hint.innerHTML = esc(defaultCap()) + (side === 'l' && g.recog ? `<small>He was recognized in round ${g.recog}: until he gets new clothes he can't take the train or stagecoach, and until he changes horses every horse ride shows a direction. The posse isn't told when he does.</small>` : ''); return; }
    if (g.turn === 0) {
      const o = jesseOptions(), plan = o.plan, F0 = plan.bribe ? JJ.dryBribe(full(), plan.bribe) : full(), T = F0.pieces[0].tickets;
      const hidden = F0.secret.hide && g.opts.reveal.includes(g.slot + plan.legs.length);
      hint.innerHTML = plan.fresh && plan.legs.length ? `Double ride: now your second ride from ${esc(STOP[plan.legs[0].to].name)}: ${plan.legs[0].tk === 'w' ? 'any ride but on foot (horse, stagecoach, train, riverboat or a back trail)' : 'on foot (a double ride is a walk plus one other ride)'}.` : `<small>${g.opts.reveal.includes(g.slot + plan.legs.length) ? (hidden ? '<b>This is a show-yourself round, but your friend hides you: no poster.</b> ' : '<b>This round you show yourself.</b> ') : ''}${plan.bribe ? `<b>Bribe paid when you ride: ${esc(JJ.BRIBES[plan.bribe].short)} (${JJ.BRIBES[plan.bribe].cost} bag${JJ.BRIBES[plan.bribe].cost > 1 ? 's' : ''}).</b> ` : ''}The ring's colour is how you get there (key above).</small>`;
      hint.insertAdjacentHTML('afterbegin', nowHTML(S.choice ? `tap how to go to ${STOP[S.choice.to].name} (top of the panel), or ✕ Not this one` : plan.fresh && !plan.legs.length ? 'pick your first ride: walk first and then ride, or ride first and then walk' : plan.fresh ? 'pick your second ride' : STOP[F0.secret.pos].stables && JJ.horseNeed(F0.secret) && !plan.steal && plan.bribe !== 'horse' ? 'tap 🐎 Steal a horse (free) or 💵 Buy one, then ride. Without a horse you walk one trail a turn' : `tap a lit stop on the map or a ride in Best rides${confirmRides() ? ', then tap how to go' : ''}`));
      const row = el('div', 'opts tricks');
      // each trick says what it does under its name; a greyed one says why instead, and a tap lists its checklist
      const v0 = plan.bribe ? Help.view(F0, 'j') : hv(), vs = Help.view(o.s0 || full(), 'j');
      const tg = (sw, t, on, dis, fn, id, why) => {
        const b = el('button', 'opt two' + (dis ? ' off' : ''), `${sw}<span class="lab">${esc(t.title)}<small>${esc(t.sub)}</small></span>`); if (id) b.id = id;
        b.setAttribute('aria-pressed', on); if (dis) b.setAttribute('aria-disabled', 'true');
        setTip(b, t.title, t.text, dis ? (t.why || 'Not now') : null);
        b.onclick = () => { if (dis) { const w = why(); whyToast(w[0], w[1]); Snd.bad(); return; } fn(); }; row.appendChild(b);
      };
      const bt = Help.trickTip(v0, 'back', { on: plan.back }), ft = Help.trickTip(v0, 'fresh', { on: plan.fresh, firstDone: plan.legs.length > 0 });
      tg('<span class="sw" style="background:#22252b"></span>', bt, plan.back, T.b <= 0 && !plan.back, () => { plan.back = !plan.back; S.choice = null; refresh(); }, 'backBtn', () => ['Back trail', Help.backChecklist(v0)]);
      tg('<span class="sw fh">🚶+</span>', ft, plan.fresh, (T.f <= 0 || g.slot + 1 > g.opts.rounds || plan.legs.length > 0) && !plan.fresh, () => { if (plan.legs.length) { plan.legs = []; } plan.fresh = !plan.fresh; S.choice = null; refresh(); }, 'freshBtn', () => ['Double ride', Help.freshChecklist(v0, plan.legs.length > 0)]);
      if (plan.legs.length) tg('', { title: 'Undo first ride', sub: `Pick again from your stop`, text: `Takes back your first ride (to ${STOP[plan.legs[0].to].name}) so you can pick it again. Double ride stays on.` }, false, false, () => { plan.legs = []; S.choice = null; refresh(); }, 'undoBtn');
      panel.appendChild(row);
      if (plan.fresh && !plan.legs.length) panel.appendChild(el('div', 'note dbl', DBL_HTML));
      // a horse (Andy, Dec 18): at stables, on foot or on a horse the posse knows, steal one (witnesses) or buy one (quiet)
      const hr = horseRow(plan); if (hr) panel.appendChild(hr);
      // bribes (Andy, Dec 14): what a bag buys at the stop you start on; one tap shows the cost, a second confirms
      const bribeBox = bribeRow(plan); if (bribeBox) panel.appendChild(bribeBox);
      if (S.choice) {
        const c = el('div', 'opts'), bank = STOP[S.choice.to].bank && !g.banks[S.choice.to] && !plan.legs.some(l => l.to === S.choice.to);
        c.appendChild(el('div', '', `<b>Ride to ${esc(STOP[S.choice.to].name)}?</b> <small>The route is drawn on the map. Tap how to go:</small>`)).style.flexBasis = '100%';
        for (const L of S.choice.modes) {
          const word = (L.tk === 'b' ? 'Back trail: ' : '') + MODE_WORD[L.mode] + (L.mode === 'h' && L.via ? ' (2 trails)' : ''), mt = Help.modeTip(vs, 0, L);
          const b = el('button', 'opt two', `<span class="sw" style="background:${MODE_COL[L.tk === 'b' ? 'b' : L.mode]}"></span><span class="lab">${esc(word)}<small>${esc(mt.sub)}</small></span>`); setTip(b, word, mt.text); b.onclick = () => pickJesse(L, false); c.appendChild(b);
          if (bank) { const n = JJ.bankBags(S.choice.to), nc = JJ.copsWaiting(g), b2 = el('button', 'opt two', `<span class="lab">💰 ${esc(word)} and rob the bank (+${n})<small>+${n} loot · 🎲 ${nc ? `${nc} officer${nc > 1 ? 's' : ''} waiting somewhere` : 'no officers waiting anywhere'}${/leaves/.test(mt.sub) ? ' · leaves your horse' : ''}</small></span>`); b2.style.background = '#f6e3b0'; setTip(b2, `${word} and rob the bank`, `${mt.text} Then rob the bank: +${n} bags of loot. ${JJ.dieRule(false)} ${nc ? `${nc} officer${nc > 1 ? 's are' : ' is'} still waiting somewhere; you can't know where.` : 'No officers are waiting anywhere right now.'} If you get away, the telegraph tells the posse which bank, you are recognized again, every lawman gets a horse ticket, and your next ride shows its direction (except a back trail).`); b2.onclick = () => pickJesse(L, true); c.appendChild(b2); }
        }
        if (STOP[S.choice.to].bank && !bank) { const rc = Help.robChecklist(v0, S.choice.to), rw = plan.legs.some(l => l.to === S.choice.to) && rc.ok ? 'you were already here on your first ride: a bank is robbed on one ride only' : (rc.first || '✗ not now').replace(/^✗ /, ''); const b3 = el('button', 'opt two off', `<span class="lab">💰 Rob the bank<small>${esc(g.banks[S.choice.to] ? `Robbed in round ${g.banks[S.choice.to]}` : rw)}</small></span>`); b3.setAttribute('aria-disabled', 'true'); b3.id = 'robOff'; setTip(b3, 'Rob the bank', 'Ending a ride in a bank town you may rob it once, for loot. The posse is told which bank.', rw.charAt(0).toUpperCase() + rw.slice(1)); b3.onclick = () => { whyToast(`Rob the bank at ${STOP[S.choice.to].name}`, Help.robChecklist(hv(), S.choice.to)); Snd.bad(); }; c.appendChild(b3); }
        cancelBtn(c);
        if (bank) c.appendChild(el('div', 'note', `Robbing a bank adds to your loot. 🎲 Only hidden officers catch you: if any wait in this bank the trap springs (1 officer catches on 5–6, 2 on 4–6, 3 on 3–6) and is used up. ${JJ.copsWaiting(g)} of ${g.opts.cops == null ? 3 : g.opts.cops} officers are waiting somewhere. No officers: a 6 only drives you off with nothing. If you get away, the telegraph tells the posse where, you are recognized again, every lawman gets a horse ticket, and your next ride shows its direction.`)).style.flexBasis = '100%';
        panel.insertBefore(c, panel.firstChild); showChoice(c);
      } else panel.appendChild(optionsBox(0, Help.view(o.s0 || full(), 'j'), { back: plan.back, first: plan.fresh && plan.legs.length ? plan.legs[0].tk : null }));
      return;
    }
    const p = g.pieces[g.turn];
    hint.innerHTML = `Your move: ${esc(p.name)}.<small>Tap a lit stop. On foot is free; horse, stagecoach and train use a ticket. 👁 Jesse sees every lawman: his stop and his tickets (not your hidden officers).${g.recog ? ` He was recognized in round ${g.recog}: until he gets new clothes, no train or stagecoach; until he changes horses, his horse rides show a direction. You aren't told when he does.` : ''}</small>`;
    hint.insertAdjacentHTML('afterbegin', nowHTML(S.choice ? `tap how ${p.short} goes to ${STOP[S.choice.to].name}, or ✕ Not this one` : `ride ${p.short}: tap a lit stop or a ride in Best rides${confirmRides() ? ', then tap how to go' : ''}. Before that you may 🕵 hide an officer (it doesn't use his ride)`));
    { const cb = copRow(g.turn); if (cb) panel.appendChild(cb); }
    if (S.choice) {
      const c = el('div', 'opts'); c.appendChild(el('div', '', `<b>Ride ${esc(p.short)} to ${esc(STOP[S.choice.to].name)}?</b> <small>Tap how to go:</small>`)).style.flexBasis = '100%';
      for (const L of S.choice.modes) { const mt = Help.modeTip(hv(), g.turn, L), b = el('button', 'opt two', `<span class="sw" style="background:${MODE_COL[L.tk]}"></span><span class="lab">${MODE_WORD[L.tk]}<small>${esc(mt.sub)}</small></span>`); setTip(b, MODE_WORD[L.tk], mt.text); b.onclick = () => { S.choice = null; commit(g.turn, { t: 'ride', to: L.to, tk: L.tk, via: L.via }); }; c.appendChild(b); }
      cancelBtn(c); panel.insertBefore(c, panel.firstChild); showChoice(c);
    } else panel.appendChild(optionsBox(g.turn, hv()));
  }
  // bribes at the stop Jesse starts on: only the kinds this stop sells (a friend to hide you, anywhere), with the cost on
  // the button; a tap opens a card with the cost and the rumour before you confirm; a paid one is taken back with a tap
  function bribeRow(plan) {
    const F = full(), g = st(); if (!F || !F.secret || g.opts.bribes === false || plan.legs.length) return null;
    const have = JJ.carried(F); if (!have && !plan.bribe) return null;
    const list = JJ.bribeChoices(F).filter(c => c.kind !== 'horse' && JJ.BRIBES[c.kind].ok(F.secret.pos)); if (!list.length) return null;
    const box = el('div', 'opts bribes'), v = hv(); box.id = 'bribeBox';
    box.appendChild(setTip(el('div', 'bh', `💵 Bribes at ${esc(STOP[F.secret.pos].name)} · you carry ${have} bag${have === 1 ? '' : 's'}`), 'Bribes', `A bag of loot buys help here, before you ride. ${Help.RUMOUR_NOTE}`));
    for (const c of list) {
      const on = plan.bribe === c.kind, t = Help.bribeTip(v, c.kind, { on }), off = !c.ok && !on, other = plan.bribe && !on;
      const b = el('button', 'opt two' + (off || other ? ' off' : ''), `<span class="sw fh">${JJ.BRIBES[c.kind].icon}</span><span class="lab">${esc(JJ.BRIBES[c.kind].name)}<small>${esc(other ? 'One bribe a turn' : t.sub)}</small></span>`); b.id = 'bribe-' + c.kind;
      b.setAttribute('aria-pressed', on); if (off || other) b.setAttribute('aria-disabled', 'true');
      setTip(b, t.title, t.text, off ? t.why : other ? 'One bribe a turn: take the other back first' : null);
      b.onclick = () => {
        if (on) { plan.bribe = null; S.choice = null; Snd.tap(); refresh(); toast('Bribe taken back: you keep your bags.'); return; }
        if (off || other) { whyToast(JJ.BRIBES[c.kind].name, { items: [{ ok: false, text: '✗ ' + (other ? 'one bribe a turn: take the other back first' : c.why) }] }); Snd.bad(); return; }
        bribeConfirm(c.kind, () => { plan.bribe = c.kind; plan.back = false; plan.steal = false; S.choice = null; Snd.tap(); refresh(); });
      };
      box.appendChild(b);
    }
    return box;
  }
  // Andy, Dec 18: horses. At stables, on foot or on a horse the posse knows: steal one (free, but witnesses tell the
  // posse "a horse was stolen near <town>") or buy one (1 bag, nobody tells). Shown before the ride, like a bribe.
  // where the next horse is (FINDINGS #5): stables here, or the nearest ones and how far
  function stablesLine(at) {
    if (STOP[at].stables) return 'stables here: tap Steal a horse at the start of your turn';
    let b = null; for (const x of JJ.STABLES) { const d = JJ.DW[at][x]; if (!b || d < b.d) b = { x, d }; }
    return `nearest stables ${STOP[b.x].name}, ${b.d} trail${b.d === 1 ? '' : 's'}`;
  }
  function horseRow(plan) {
    const F = full(), g = st(); if (!F || !F.secret || plan.legs.length) return null;
    const sec = F.secret, at = sec.pos; if (!STOP[at].stables || !JJ.horseNeed(sec)) return null;
    const box = el('div', 'opts bribes horses'); box.id = 'horseBox';
    const near = STOP[JJ.REGION[at]].name, have = JJ.carried(F), buyC = JJ.bribeChoices(F).find(c => c.kind === 'horse');
    box.appendChild(setTip(el('div', 'bh', `🐎 Stables at ${esc(STOP[at].name)} · ${sec.mount ? 'the posse knows your horse' : 'you are on foot'}`), 'A horse', 'On a horse you ride up to two trails a turn, free, until you leave it (on foot, coach, train or riverboat). On foot you only walk one trail. Steal one here (free, but witnesses report it) or buy one (1 bag, nobody reports it).'));
    const on = !!plan.steal, b = el('button', 'opt two', `<span class="sw fh">🐎</span><span class="lab">${on ? 'Stealing a horse ✓' : 'Steal a horse'}<small>${on ? 'Tap to take it back' : `Free · witnesses: "stolen near ${esc(near)}"`}</small></span>`); b.id = 'stealBtn';
    b.setAttribute('aria-pressed', on); setTip(b, 'Steal a horse', `Free. You ride off on it this turn. Witnesses tell the posse a horse was stolen near ${near}, so they learn you started this round near there. ${sec.mount ? 'It also gets rid of the horse they know.' : ''}`);
    b.onclick = () => { if (plan.bribe === 'horse') plan.bribe = null; plan.steal = !plan.steal; S.choice = null; Snd.tap(); refresh(); if (plan.steal) toast(`You steal a horse: ride it now (tan rings, up to two trails). Witnesses will report it near ${near}.`); };
    box.appendChild(b);
    if (g.opts.bribes !== false) {
      const onB = plan.bribe === 'horse', okB = buyC && buyC.ok, b2 = el('button', 'opt two' + (!okB && !onB ? ' off' : ''), `<span class="sw fh">💵</span><span class="lab">${onB ? 'Buying a horse ✓' : 'Buy a horse'}<small>${onB ? 'Tap to take it back' : okB ? `1 bag · nobody tells · you carry ${have}` : esc((buyC && buyC.why) || 'not now')}</small></span>`); b2.id = 'bribe-horse';
      b2.setAttribute('aria-pressed', onB); if (!okB && !onB) b2.setAttribute('aria-disabled', 'true'); setTip(b2, 'Buy a horse', `${Help.BRIBE_WHAT.horse} Costs 1 bag (you carry ${have}).`, !okB && !onB ? (buyC && buyC.why) : null);
      b2.onclick = () => { if (onB) { plan.bribe = null; refresh(); return; } if (!okB) { whyToast('Buy a horse', { items: [{ ok: false, text: '✗ ' + ((buyC && buyC.why) || 'not now') }] }); Snd.bad(); return; } bribeConfirm('horse', () => { plan.bribe = 'horse'; plan.steal = false; S.choice = null; Snd.tap(); refresh(); }); };
      box.appendChild(b2);
    }
    return box;
  }
  // Andy, Dec 18: hidden officers. On a lawman's move the posse may hide an officer in any open bank (a stagecoach ticket,
  // 3 a game, one a round). It doesn't use his ride. Jesse only learns how many, never where, until a robbery meets one.
  function copRow(pi) {
    const g = st(); if (!g || !g.lsec) return null; const max = g.opts.cops == null ? 3 : g.opts.cops; if (!max) return null;
    const isPlace = GMODE() ? (x => JG.jobOpen(g, x)) : (x => !!STOP[x].bank && !g.banks[x]);
    const why = JJ.copWhy(g, pi, null, isPlace), n = (g.cops && g.cops.n) || 0;
    const box = el('div', 'opts cops'); box.id = 'copBox';
    const b = el('button', 'opt two' + (why ? ' off' : ''), `<span class="sw fh">🕵</span><span class="lab">Hide an officer<small>${why ? esc(why[0].toUpperCase() + why.slice(1)) : `Any open ${GMODE() ? 'job' : 'bank'} · 1 stagecoach ticket · doesn't use your ride · ${max - n} of ${max} left`}</small></span>`); b.id = 'copBtn';
    setTip(b, 'Hide an officer', `Put a plain-clothes officer in a ${GMODE() ? 'bank, express train or stagecoach job' : 'bank'}. ${JJ.dieRule(GMODE())} The outlaws see how many are waiting, never where. Costs ${g.pieces[pi].short} a stagecoach ticket; it doesn't use his ride. ${max} a game, one a round.`, why);
    b.onclick = () => { if (why) { whyToast('Hide an officer', { items: [{ ok: false, text: '✗ ' + why }] }); Snd.bad(); return; } copSheet(pi, isPlace); };
    box.appendChild(b);
    if (n) { const wait = Object.entries(g.lsec.at).filter(([, k]) => k > 0), sp = (g.cops && g.cops.sprung) || [];
      box.appendChild(el('div', 'note', `🕵 Your officers: ${wait.length ? wait.map(([s0, k]) => `${esc(STOP[s0].name)}${k > 1 ? ' ×' + k : ''}`).join(', ') + ' (waiting; only the posse sees this)' : 'none waiting'}.${sp.length ? ` Traps sprung (used up): ${sp.map(x => `${esc(STOP[x.at].name)}${x.caught ? ` (caught ${x.caught})` : ' (they got away)'}`).join(', ')}.` : ''}`)); }
    return box;
  }
  function copSheet(pi, isPlace) {
    const g = st(), pub = EN().strip(g);
    let P = null; try { P = GMODE() ? JG.possible(pub).gang : JJ.possible(pub); } catch (e) { P = null; }
    const places = (GMODE() ? g.jobs.map(j => j.stop) : JJ.BANKS).filter(x => isPlace(x) && JJ.copsAt(g, x) < JJ.COPS.per);
    const near = x => { if (!P) return 0; let w = 0; for (const [y, m] of P) if (JJ.D[y][x] <= 2) w += m; return w; };
    places.sort((a, b) => near(b) - near(a) || STOP[a].name.localeCompare(STOP[b].name));
    const o = overlay(`<div class="sheet copSheet"><h2>🕵 Hide an officer</h2><p>Pick a ${GMODE() ? 'job' : 'bank'}. ${GMODE() ? 'The ones nearest their likely stops come first.' : 'A robbery there is caught on a wider roll of the die.'} ${g.pieces[pi].short} pays a stagecoach ticket, and it doesn't use his ride: he still rides this turn. The outlaws learn only that one more officer is hidden somewhere.</p>${GMODE() ? '<div id="copWhy"></div>' : ''}<div class="copList">${places.map(x => { const k = JJ.copsAt(g, x), w = near(x); return `<button class="opt two" data-cop="${x}"><span class="lab">${esc(STOP[x].name)}${k ? ` · ${k} already` : ''}<small>${w > 0.005 ? `${GMODE() ? 'outlaws' : 'Jesse'} could be close${GMODE() ? '' : ` (${Math.round(Math.min(1, w) * 100)}% of the marks within 2 rides)`}` : 'nobody likely nearby'}${GMODE() ? `. ${esc(TL.officer(g, pi, x).t)}` : ` · caught on ${JJ.caughtFrom(k + 1)}–6`}</small></span></button>`; }).join('')}</div><div class="ends"><button class="btn ghost" data-close>Not now</button></div></div>`);
    if (GMODE()) o.querySelector('#copWhy').replaceWith(headWhy('What does an officer do for you?', () => whyChain(['officer'])));
    for (const b of o.querySelectorAll('[data-cop]')) b.onclick = () => { closeOverlay(o); commit(pi, { t: 'cop', at: +b.dataset.cop }); };
  }
  function bribeConfirm(kind, yes) {
    const F = full(), B = JJ.BRIBES[kind], have = JJ.carried(F), after = have - B.cost, near = STOP[JJ.REGION[F.secret.pos]].name, rk = JJ.rankOf(after), g = st();
    const o = overlay(`<div class="sheet bribeSheet"><h2>${B.icon} ${esc(B.name)}?</h2><p>${esc(Help.BRIBE_WHAT[kind])}</p>
      <div class="bagsRow" style="display:flex;gap:8px;margin:8px 0"><div style="flex:1;background:#2b1d12;color:#ffe9a8;border-radius:10px;padding:8px 10px"><b style="font:400 28px var(--disp)">${B.cost}</b> <small>bag${B.cost > 1 ? 's' : ''} it costs</small></div><div style="flex:1;background:#fbf3df;border-radius:10px;padding:8px 10px"><b style="font:400 28px var(--disp)">${have} → ${after}</b> <small>bags you carry</small></div></div>
      <p><b>If you get away:</b> ${esc(rk.name)}${after < g.opts.lootGoal && have >= g.opts.lootGoal ? ` · <b style="color:#a8382c">below the ${g.opts.lootGoal} bags a hideout needs</b>` : ''}.</p>
      ${B.silent ? '<p class="luck" style="border:2px solid #3f9a58;border-radius:10px;padding:6px 10px;background:#dff0df"><b>No rumour:</b> nobody reports a horse you paid for. The posse isn\'t told.</p>' : `<p class="luck" style="border:2px solid #a8382c;border-radius:10px;padding:6px 10px;background:#f6d6cc"><b>The rumour:</b> the posse's telegraph will say "money changed hands near ${esc(near)}". They learn you started this round near ${esc(near)}, not which bribe.</p>`}
      <p><small>You pay when you ride. Tap the button again before you ride to take it back.</small></p>
      <div class="ends"><button class="btn ghost" data-close>Not now</button><button class="btn go" id="payBribe">Pay ${B.cost} bag${B.cost > 1 ? 's' : ''}</button></div></div>`);
    o.querySelector('#payBribe').onclick = () => { closeOverlay(o); yes(); };
  }
  // the real choices: the best few rides and what each gives or risks (tap one to ride); Show all lists every legal ride
  // (Andy, Dec 14: "what does 'rides, side by side' mean... It's not everywhere they can go?")
  function rideHeading(who, n, total) { return `Best rides for ${who} (${n < total ? `top ${n} of ${total}` : `all ${total}`})`; }
  const RIDE_NOTE = 'These are the strongest picks. Every lit stop on the map is also a legal ride.';
  function rideListBox(box, list, n, who, tipText, onPick) {
    const all = !!S.showAll && S.showAll === turnKey(), k = all ? list.length : Math.min(n, list.length);
    box.appendChild(setTip(el('div', 'rh', `${esc(rideHeading(who, k, list.length))}:`), 'Best rides', tipText + ' Show all lists every ride you can take this turn (one line for each lit stop on the map).'));
    for (const x of list.slice(0, k)) {
      const b = el('button', x.kind + (x.way ? ' way' : ''), esc(x.text) + (x.eff ? `<small>${esc(x.eff)}</small>` : '')); b.dataset.to = x.to; b.dataset.sheet = 'no'; setTip(b, `Ride to ${STOP[x.to].name}`, `${x.text}. Tap to ride there now.`);
      b.onclick = () => onPick(x);
      b.onpointerenter = () => { S.hover = x.to; refresh(true); }; b.onpointerleave = () => { S.hover = null; refresh(true); };
      box.appendChild(b);
    }
    if (list.length > n) { const m = el('button', 'more', all ? `Show the top ${n} ▴` : `Show all ${list.length} rides ▾`); m.id = 'showAllBtn'; setTip(m, all ? 'Show fewer' : 'Show all', all ? `Back to the ${n} strongest picks.` : `Lists every legal ride this turn (${list.length}, one for each lit stop), each with its numbers.`); m.onclick = () => { S.showAll = all ? null : turnKey(); refresh(); }; box.appendChild(m); }
    box.appendChild(el('div', 'rnote', all || list.length <= n ? 'Every ride you can take, strongest first. Each is a lit stop on the map.' : RIDE_NOTE));
    return box;
  }
  function optionsBox(pi, v, o) {
    const box = el('div', 'ropts'), list = v ? Help.rideOptions(v, pi, o) : [], n = R && R.small() ? 3 : 5;
    if (!list.length) return box;
    box.id = 'rideList';
    return rideListBox(box, list, n, pi === 0 ? 'Jesse' : st().pieces[pi].short, pi === 0 ? 'Your strongest rides this turn, with what each gives or risks: safe or which lawman can reach it, a bank, an errand, a hideout. Tap one to ride there.' : 'This lawman\'s strongest rides, with how many of the stops Jesse could be on each one covers, and the ticket it uses. Tap one to ride there.', x => {
        const g = st(); if (!canAct()) return;
        if (pi > 0) { if (!confirmRides()) return commit(g.turn, { t: 'ride', to: x.to, tk: x.tk, via: x.via }); const d = lawDests(g.turn).find(q => q.to === x.to); if (d) { S.choice = { to: x.to, modes: firstMode(d.legs, x.tk) }; refresh(); } return; }
        if (confirmRides()) { const oo = jesseOptions(), d = oo.dests.find(q => q.to === x.to); if (d) { S.choice = { to: x.to, modes: firstMode(d.legs, x.tk), from: oo.s0.secret.pos }; refresh(); } return; }
        if (STOP[x.to].bank && !g.banks[x.to]) { const oo = jesseOptions(), d = oo.dests.find(q => q.to === x.to); if (d) { S.choice = { to: x.to, modes: d.legs, from: oo.s0.secret.pos }; refresh(); } return; }
        pickJesse({ to: x.to, tk: x.tk, mode: x.mode, via: x.via }, false);
    });
  }
  function jesseStatus() {
    const F = full(), g = st(), C = shownCounts(), T = C.tk[0], box = el('div', 'status'), sec = S.dsec && R && R.busy() ? { needClothes: S.dsec.nc, needHorse: S.dsec.nh, mount: S.dsec.m } : F.secret; box.id = 'jStatus';
    const have = C.loot, rk = JJ.rankOf(have), nx = JJ.nextRank(have), spent = (F.secret.spent || 0);
    const lootT = tipA('💰 Loot and your rank', `You carry ${have} bag${have === 1 ? '' : 's'}${spent ? ` (${spent} spent on bribes)` : ''}: if you get away now, "${rk.name}". ${nx ? `${nx.need} more for "${nx.rank.name}". ` : ''}Ranks: 0–1 bags Got away with his skin, 2–3 A clean getaway, 4–5 A famous getaway, 6+ Legend of the border. Rob banks (the $ stops) for loot. With ${g.opts.lootGoal} bags, ride into a hideout (the dark huts) and you escape at once.`);
    const clothesT = sec.needClothes ? tipA('🧥 Clothes: recognized', 'Wanted posters at the stations: no train or stagecoach (back trails included) until you end a ride at a general store (purple 🧥). The posse is not told when you do.') : tipA('🧥 Clothes', 'Nobody knows your clothes: trains and stagecoaches are open to you.');
    const horseT = !sec.mount ? tipA('🚶 On foot', 'No horse: you walk one trail a turn (or take a stagecoach, train or the riverboat). Get a horse at stables (brown 🐎): steal one (free, but witnesses tell the posse the town nearest) or buy one (1 bag, nobody tells).') : sec.needHorse ? tipA('🐎 On a known horse', 'The posse knows your horse: each horse ride shows a rough direction in your log until you change horses at stables (steal or buy) or leave it. A back trail never shows a direction.') : tipA('🐎 On a horse', 'You ride up to two trails a turn, free, as long as you keep it. Going on foot, by stagecoach, train or riverboat leaves it behind: then you need stables to get another.');
    const plan0 = S.plan && S.plan.key === turnKey() ? S.plan : {}, newHorse = g.turn === 0 && canAct() && (plan0.steal || plan0.bribe === 'horse');
    const tixT = tipA('Your tickets', `Stagecoach ${T.s}, train ${T.t}, back trails ${T.b}, double rides ${T.f}. Every outlaw starts with 2 stagecoach, 1 train and 2 back trails. Walking, your own horse and the riverboat are free. The posse's spent tickets never come to you.`);
    const nCops = (g.cops && g.cops.n) || 0, maxC = g.opts.cops == null ? 3 : g.opts.cops, copT = tipA('🕵 Hidden officers', `The posse has hidden ${nCops} of its ${maxC} officers in banks; ${JJ.copsWaiting(g)} still wait (a sprung trap uses its officers up). You can't see where. ${JJ.dieRule(false)}`);
    box.innerHTML = `<span class="chip loot"${lootT}>💰 ${S.tickNow.has('loot') ? `<span class="tick">${C.loot}</span>` : C.loot} bag${C.loot === 1 ? '' : 's'}<span class="rk">${esc(rk.name)}${nx ? ` · ${nx.need} more: ${esc(nx.rank.name)}` : ''}</span></span>` +
      `<span class="chip clothes ${sec.needClothes ? 'bad' : 'good'}"${clothesT}>🧥 <span class="${sec.needClothes ? 'x' : ''}">clothes</span>${sec.needClothes ? ': find a store' : ''}</span>` +
      `<span class="chip horse ${newHorse ? 'good' : !sec.mount ? 'foot' : sec.needHorse ? 'bad' : 'good'}"${horseT}>${newHorse ? `🐎 new horse ✓ <small>(${plan0.steal ? 'stolen' : 'bought'} when you ride)</small>` : !sec.mount ? `🚶 <b>on foot</b>: ${esc(stablesLine(F.secret.pos))}` : sec.needHorse ? '🐎 <span class="x">known horse</span>' : '🐎 on a horse'}</span>` +
      `<span class="chip tix"${tixT}>${jTkHTML(T)}</span>` + (maxC ? `<span class="chip cops"${copT}>🕵 ${JJ.copsWaiting(g)} officer${JJ.copsWaiting(g) === 1 ? '' : 's'} waiting${nCops > JJ.copsWaiting(g) ? ` · ${nCops - JJ.copsWaiting(g)} used up` : ''}</span>` : '') + (have >= g.opts.lootGoal ? `<span class="chip good"${tipA('Escape!', `You carry the ${g.opts.lootGoal} bags a hideout needs. End a ride on a hideout (the dark huts) and you win at once, ranked by the bags you carry. Or rob more first for a higher rank.`)}>A hideout is open to you</span>` : '');
    return box;
  }
  // Andy, Dec 14 (#20): being seen, in plain words, where you decide: each errand, where, what happens until then, and
  // exactly what the other side sees. The first time in any chase it also opens as a card (once, then it's in the dock).
  function wantedBox(c) {
    if (!c) return null;
    const box = el('div', 'wanted'); box.id = 'wanted';
    box.innerHTML = `<b class="wt">${esc(c.title)}</b>` + c.rows.map(r => `<div class="wr ${r.k}"><span class="wi">${r.icon}</span><span><b>${esc(r.need)}</b>: ${esc(r.where)}. <em>${esc(r.until[0].toUpperCase() + r.until.slice(1))}.</em></span></div>`).join('') + (GMODE() ? '' : `<div class="ws">👁 ${esc(c.sees)}</div>`);
    if (GMODE()) box.replaceChild(headWhy(`<b class="wt">${esc(c.title)}</b>`, () => whyChain(['seen'])), box.firstChild);
    setTip(box, c.title, 'Why it matters and how to shake it off. Errands are done by ending a ride on the right stop; the advice line and the best rides point to the nearest ones.');
    const k = 'jj:wanted:' + (GMODE() ? 'g' : 'c');
    if (!GMODE() && !store.get(k, false) && c.rows.some(r => r.k !== 'hot')) setTimeout(() => { if (document.querySelector('#overlayRoot .overlay') || !canAct() || store.get(k, false)) return; store.set(k, true); const er = c.rows.filter(r => r.k === 'clothes' || r.k === 'horse'), hz = c.rows.filter(r => !er.includes(r)); overlay(`<div class="sheet wantedSheet"><h2>${esc(c.title)}</h2><p>You were seen, so the law knows ${er.some(r => r.k === 'horse') && er.some(r => r.k === 'clothes') ? 'your face and your horse' : er.some(r => r.k === 'horse') ? 'your horse' : 'your face'}. ${er.length === 1 ? 'One errand shakes it off' : `${er.length === 2 ? 'Two' : er.length} errands shake it off`}, done by ending a ride on the right stop:</p>${er.map(r => `<div class="wr"><span class="wi">${r.icon}</span><span><b>${esc(r.need)}</b>: ${esc(r.where)}.<br><em>${esc(r.until[0].toUpperCase() + r.until.slice(1))}.</em></span></div>`).join('')}${hz.length ? `<p style="margin:8px 0 2px"><b>Also:</b></p>${hz.map(r => `<div class="wr"><span class="wi">${r.icon}</span><span><b>${esc(r.need)}</b>: ${esc(r.where)}.<br><em>${esc(r.until[0].toUpperCase() + r.until.slice(1))}.</em></span></div>`).join('')}` : ''}<p class="ws">👁 ${esc(c.sees)}</p><p class="note">This stays in your dock (the red box) until you've done the errands.</p><div class="ends"><button class="btn go" data-close>Got it</button></div></div>`); }, 500);
    return box;
  }
  // ---------- Gang v Gang: the riders strip and the dock ----------
  function lawChip(i) {
    const g = st(), C = shownCounts(), p = Object.assign({}, g.pieces[i], { tickets: C.tk[i] || g.pieces[i].tickets }), who = playerOf(i), mine = localPieces();
    const moved = p.moved === g.slot && g.turn !== i, isTurn = g.turn === i && g.phase === 'play';
    const b = el('button', 'rc' + (isTurn ? ' turn' : '') + (moved ? ' done' : ''), `<span class="sw" style="background:${p.color}">${moved ? '✓' : i}</span><span class="nm">${esc(p.short)}<small>${tkHTML(p.tickets, i)}</small></span>`);
    b.dataset.pi = i; let stx = ''; const v = hv(); if (v && g.phase === 'play') { try { stx = GH.lawStatus(v, i).text + '. '; } catch (e) { /* */ } }
    setTip(b, `${p.short}${who && who.bot ? ' (bot)' : ''}`, `${stx}The coloured squares are his horse, stagecoach and train tickets. Tap to fly to him.`);
    b.onclick = () => { S.sel = i; R.flyTo(p.pos, 2.4); refresh(); };
    return b;
  }
  function renderGangRiders() {
    const g = st(), box = $('#riders'); box.innerHTML = ''; const side = viewSide(), F = side === 'j' ? full() : null;
    if (F && F.secret) {
      const sec = F.secret, v = hv(), mine = myRiders();
      for (let r = 0; r < 6; r++) {
        if (sec.masked && sec.masked.includes(r)) { // a rival rider: only what's public
          const G0 = JG.GANG[r], gg = g.gang[r], pub = gg.out === 'caught' ? `caught (round ${GH.caughtRound(gg)})` : gg.out === 'jailed' && gg.jail ? `🔒 jailed at ${esc(STOP[gg.jail.at].name)}` : soloBoth() ? 'your other gang' : 'rival · secret';
          const b = el('button', 'rc out rival', `<span class="sw" style="background:${G0.color}">${gg.out ? '✗' : '?'}</span><span class="nm">${esc(G0.short)}<small>${esc(pub)}</small></span>`); b.dataset.pi = 100 + r;
          setTip(b, `${G0.name} (${JG.RIVALS[1 - viewGang()].name})`, soloBoth() ? 'A rider of your other gang. Each gang plays for itself, so the screen shows one gang at a time: this rider\'s stop, money and tickets show on that gang\'s own move.' : 'A rival rider. You never see where your rivals ride, what they carry or their tickets: only what the telegraph says (robberies, sightings, catches).');
          b.onclick = () => { if (gg.jail) R.flyTo(gg.jail.at, 2.4); else toast(soloBoth() ? 'Your other gang: it shows on its own move.' : 'Your rivals\' riders are secret from you.'); }; box.appendChild(b); continue;
        }
        const G0 = JG.GANG[r], jailed = g.gang[r].out === 'jailed' || !!(sec.jailed && sec.jailed[r]), out = g.gang[r].out === 'caught' || jailed, away = sec.away[r], moved = !out && !away && sec.moved[r] && g.turn === 0, owner = JG.ownerOf(g, r);
        const tags = []; if (sec.carry[r]) tags.push(`<span class="tag2 loot">${JG.money(sec.carry[r])}</span>`); if (sec.dest[r] && !away) tags.push(`<span class="tag2 tk" title="">🎟${JG.EXITS[sec.dest[r]].icon}</span>`); if (!out && !away && (sec.nc[r] || sec.nh[r])) tags.push('<span class="tag2 bad">⚠</span>');
        const sub = jailed ? `🔒 jailed at ${esc(STOP[g.gang[r].jail ? g.gang[r].jail.at : sec.pos[r]].name)}` : out ? `caught (round ${GH.caughtRound(g.gang[r])})` : away ? `got away` : `${esc(STOP[sec.pos[r]].name)}${JG.mtOf(sec, r) ? "" : " · 🚶"}`;
        const sel = S.gsel && S.gsel.who.includes(r);
        const b = el('button', 'rc own' + (out || away ? ' out' : '') + (moved ? ' done' : '') + (sel && canAct() ? ' turn' : ''), `<span class="sw" style="background:${G0.color}">${jailed ? '🔒' : out ? '✗' : away ? '🏁' : moved ? '✓' : G0.short[0]}</span><span class="nm"><span class="n1">${esc(G0.short)}${tags.join('')}</span><small>${esc(sub)}${owner && !mine.includes(r) && !soloBoth() && !(S.mode === 'local' && !owner.bot) ? ` · ${esc(owner.bot ? 'bot' : owner.name)}` : ''}</small></span>`);
        b.dataset.pi = 100 + r; let stx = ''; try { stx = GH.riderStatus(v, r).text + '. '; } catch (e) { /* */ }
        setTip(b, G0.name + (r === 0 ? ' (the leader)' : ''), `${stx}${!out && !away ? 'Tap to pick the band this rider is in.' : ''}`);
        b.onclick = () => { if (jailed && g.gang[r].jail) { R.flyTo(g.gang[r].jail.at, 2.4); return; } if (out || away) return; if (canAct() && g.turn === 0 && mine.includes(r) && !sec.moved[r]) { selectBand(sec.pos[r]); refresh(); } R.flyTo(sec.pos[r], 2.4); };
        box.appendChild(b);
      }
    } else {
      const sm = GH.gangSummary(JG.strip(g)), b = el('button', 'rc' + (g.turn === 0 ? ' turn' : ''), `<span class="sw" style="background:#1d1d22">G</span><span class="nm">The James gang <small><b class="could">${g.phase === 'play' ? `most likely on ${sm.stops} stop${sm.stops === 1 ? '' : 's'} · ` : ''}</b>${g.phase === 'play' ? `${sm.n} on the map` : 'the chase is over'}${g.gang.some(x => x.out === 'caught') ? ` · caught: ${g.gang.filter(x => x.out === 'caught').map(x => x.short).join(', ')}` : ''}${g.gang.some(x => x.out === 'jailed') ? ` · 🔒 jailed: ${g.gang.filter(x => x.out === 'jailed').map(x => x.short + ' at ' + STOP[x.jail.at].name).join(', ')}` : ''}</small><small>${sm.jesseKnown ? 'Jesse: shown by a catch' : g.gang[0].out ? 'Jesse caught!' : 'Jesse: nobody knows'}</small>${GH.trackedLines(g).map(t => `<small class="trk">${esc(t.text)}</small>`).join('')}${S.lastWitness && S.lastWitness.slot >= g.slot - 1 ? `<small class="wit">${esc(GH.witnessText(S.lastWitness, g))}. <i>More in 📜 Reports.</i></small>` : ''}</span>`);
      b.dataset.pi = 0; setTip(b, 'The James gang', `${sm.text}. Tap to fly to the latest news of them.`);
      b.onclick = () => { const jc = [...g.captures].reverse().find(c => c.jesseAt), ls = g.sightings[g.sightings.length - 1]; const at = jc && (!ls || jc.slot >= ls.slot) ? jc.jesseAt : ls ? ls.stop : null; if (at) R.flyTo(at, 2.4); else toast('Nobody has seen them yet. Their log is at the top.'); };
      box.appendChild(b);
    }
    for (let i = 1; i < g.pieces.length; i++) box.appendChild(lawChip(i));
  }
  // Andy, Dec 18: horses for a band at stables (steal: witnesses report it; buy: a bag each, quietly), and sharing gold
  function gangHorseRow(F, gs, plan) {
    const sec = F.secret; if (plan.legs.length || !STOP[gs.at].stables) return null;
    const need = gs.who.filter(r => JG.needsHorse(sec, r)); if (!need.length) return null;
    const box = el('div', 'opts bribes horses'); box.id = 'horseBox';
    const buy = TL.horse(F, null, gs.who, 'buy'); box.appendChild(headWhy(`🐎 Stables at ${esc(STOP[gs.at].name)} · ${esc(GH.names(st(), need))} ${need.length === 1 ? 'needs' : 'need'} a horse`, () => whyChain(['steal'])));
    for (const how of ['steal', 'buy']) {
      const why = JG.horseWhy(F, sec, gs.who, how), on = plan.horse === how;
      const b = el('button', 'opt two' + (why && !on ? ' off' : ''), `<span class="sw fh">${how === 'steal' ? '🐎' : '💵'}</span><span class="lab">${on ? (how === 'steal' ? 'Stealing ✓' : 'Buying ✓') : how === 'steal' ? 'Steal horses' : 'Buy horses'}<small>${on ? 'Tap to take it back' : why ? esc(why) : how === 'steal' ? `Free · witnesses report it near ${esc(STOP[JJ.REGION[gs.at]].name)}` : `${JG.money(buy.cost)} · leaves ${JG.money(buy.now)} · nobody tells`}</small></span>`); b.id = how === 'steal' ? 'stealBtn' : 'bribe-horse';
      b.setAttribute('aria-pressed', on); setTip(b, how === 'steal' ? 'Steal horses' : 'Buy horses', how === 'steal' ? 'Free, but witnesses tell the posse horses were stolen near the town nearest these stables.' : `Each rider who needs a horse pays ${JG.money(JG.MONEY.horse)} of what they carry. Nobody reports a horse you paid for.`, why && !on ? why : null);
      b.onclick = () => { if (why && !on) { whyToast(b.textContent, { items: [{ ok: false, text: '✗ ' + why }] }); Snd.bad(); return; } plan.horse = on ? null : how; S.choice = null; Snd.tap(); refresh(); };
      box.appendChild(b);
    }
    return box;
  }
  // bribes in a town (Andy, Dec 20): pay the witnesses when someone in the band is recognized, or buy rides; paid at once
  function bribeRow(F, gs, plan) {
    const sec = F.secret; if (plan.legs.length || !STOP[gs.at].town) return null;
    const rec = gs.who.some(r => JG.recognized(sec, r)), kinds = (rec ? ['hush', 'lie'] : []).concat(['train', 'stage', 'fresh']);
    const box = el('div', 'opts bribes' + (rec ? ' witBox' : '')); box.id = 'bribeBox';
    const can = kinds.filter(k => !JG.bribeWhy(F, sec, { t: 'bribe', who: gs.who, kind: k }));
    box.appendChild(setTip(headWhy(rec ? `👀 Recognized in ${esc(STOP[gs.at].name)}: pay the witnesses?` : `💵 Bribes in ${esc(STOP[gs.at].name)}`, () => can.length ? whyLines('What paying does', can.map(k => ({ h: JG.BRIBES[k].name, lines: [TL.bribe(F, null, gs.who, k)] }))) : whyChain(['bribe'])), 'Bribes', 'Paid at once from what the band carries (the richest pays first); it doesn\'t use a ride. The posse never hears of a bribe, only of a false story (and it can\'t tell it\'s false).'));
    for (const k of kinds) {
      const B = JG.BRIBES[k], c = JG.bribeCost(k, gs.who.length), why = JG.bribeWhy(F, sec, { t: 'bribe', who: gs.who, kind: k }), done = (sec.bribes || []).some(x => x.slot === st().slot && x.at === gs.at && x.kind === k && x.who.some(r => gs.who.includes(r)));
      const b = el('button', 'opt two' + (B.wit ? ' wit' : '') + (why && !done ? ' off' : ''), `<span class="sw fh">${B.icon}</span><span class="lab">${esc(B.name)}${done ? ' ✓' : ''}<small>${done ? 'paid' : `${JG.money(c)}${why ? '' : ` · leaves ${JG.money(TL.bribe(F, null, gs.who, k).now)}`} · ${esc(B.what)}`}</small></span>`);
      setTip(b, B.name, `${B.what[0].toUpperCase() + B.what.slice(1)}. ${JG.money(B.cost)}${B.each ? ' a rider' : ''}.`, why && !done ? why : null);
      b.onclick = () => { if (done) return; if (why) { whyToast(B.name, { items: [{ ok: false, text: '✗ ' + why }] }); Snd.bad(); return; } commit(0, { t: 'bribe', who: gs.who.slice(), kind: k }); };
      box.appendChild(b);
    }
    return box;
  }
  // a block of the dock that folds to its heading (Dec 25: six Share money buttons and five bribes stood between the
  // hint and the rides): closed until tapped, and it stays as left for the chase
  function foldBox(box, key) {
    S.dockOpen = S.dockOpen || {}; const open = !!S.dockOpen[key], kids = [...box.children].slice(1), head = box.firstElementChild;
    box.classList.add('fold'); box.classList.toggle('shut', !open); if (!open) for (const k of kids) k.remove();
    const t = el('button', 'foldBtn', open ? 'Hide ▴' : `Show ${kids.length} ▾`); t.dataset.fold = key; t.setAttribute('aria-expanded', open);
    setTip(t, open ? 'Hide these' : 'Show these', open ? 'Folds these buttons away.' : `Opens the ${kids.length} choices here.`);
    t.onclick = ev => { ev.stopPropagation(); S.dockOpen[key] = !open; Snd.tap(); refresh(); }; (head || box).appendChild(t);
    return box;
  }
  function giveRow(F, gs) {
    const sec = F.secret, here = myRiders().filter(r => JG.onMap(F, sec, r) && sec.pos[r] === gs.at); if (here.length < 2) return null;
    const rich = here.filter(r => sec.carry[r] >= 10); if (!rich.length) return null;
    const box = el('div', 'opts gives'); box.id = 'giveBox';
    box.appendChild(setTip(headWhy('💰 Share money (doesn\'t use a ride)', () => whyChain(['give'])), 'Share money', 'A rider can hand money to another of your riders on the same stop: to whoever needs a fare, a horse or clothes, or spread it so one catch doesn\'t lose it all.'));
    for (const a of rich) for (const b of here) if (b !== a) {
      const n = Math.min(sec.carry[a], sec.carry[a] >= 100 ? 50 : sec.carry[a]); // $50 a tap (or what's left)
      const bt = el('button', 'opt two', `<span class="lab">${esc(st().gang[a].short)} → ${esc(st().gang[b].short)}<small>${esc(TL.give(F, a, b, n).t)}</small></span>`); bt.className += ' give'; setTip(bt, 'Share money', `${st().gang[a].short} hands ${JG.money(n)} to ${st().gang[b].short}, here and now. It doesn't use a ride, and the posse never hears of it.`);
      bt.onclick = () => commit(0, { t: 'give', from: a, to: b, n }); box.appendChild(bt);
    }
    return box;
  }
  function renderGangDock() {
    const g = st(), hint = $('#hint'), panel = $('#panel'); panel.innerHTML = '';
    const side = viewSide(), dl = g.phase === 'play' ? GH.deadline(g) : null;
    if (g.phase === 'over') { hint.innerHTML = overHint(); overBtn(panel); return; }
    if (dl) panel.appendChild(setTip(el('div', 'deadline', `⏳ ${esc(dl)}.`), 'The last rounds', 'Andy\'s rule: when the last round ends, every gang rider still on the map is caught, and the loot they carry is lost. Stashed loot still counts. Riders get away only through the exit of their own escape ticket.'));
    if (!canAct()) {
      let extra = ''; const F = side === 'j' ? full() : null;
      if (F && F.secret) { const sec = F.secret; const k0 = g.opts.rivals ? (myRiders()[0] >= 3 ? 1 : 0) : 0; extra = `<small>Getaway fund: ${JG.money(JG.fundOf(g, sec, k0))}${JG.fundOpen(g, sec, k0) ? ' (full: fares on sale, biggest givers first)' : ` of ${JG.money(JG.fundTarget(g, k0))} before any fare is sold`}. Fares paid: ${[0, 1, 2, 3, 4, 5].filter(r => sec.dest[r] && JG.onMap(g, sec, r)).map(r => g.gang[r].short + ' → ' + JG.EXITS[sec.dest[r]].name).join(', ') || 'none yet'}.</small>`; }
      // (Dec 19) the caption already says who is riding ("The rival gang is riding, in secret…"): say it once, so the
      // dock says what is yours while you wait
      hint.innerHTML = `⏳ ${side === 'j' ? 'Your riders wait for their turn.' : 'Your lawmen wait for their turn.'}` + extra; return; // who rides is the caption's to say (L6: this line named the next lawman while the caption showed the one riding)
    }
    if (g.turn === 0) {
      const F = full(), sec = F.secret, gs = ensureGsel(); if (!gs) { hint.innerHTML = 'All your riders have ridden.'; return; }
      const plan = gangPlan(), mineUn = myUnmoved(), bands = [...new Set(mineUn.map(r => sec.pos[r]))].filter(a => a !== gs.at);
      // every open ride is blocked and only back trails are left (about 1 move in 315): the hint said "tap a lit stop"
      // with nothing lit and no ride listed. Say what can be done, and light the Back trail button (below)
      const onlyBack = !plan.back && !plan.fresh && !plan.legs.length && !S.choice && GH.onlyBack(hv(), gs.who, plan.horse);
      // Double ride: how many rides are lit now, so the dock never asks for a ride that isn't there
      const dblN = plan.fresh ? gangDests().length : 1;
      hint.innerHTML = plan.fresh && plan.legs.length ? `Double ride: now the second ride from ${esc(STOP[plan.legs[0].to].name)}: ${plan.legs[0].tk === 'w' ? 'a stagecoach, train, riverboat or back trail (not on foot again, and the horses stayed behind)' : 'on foot (a walk plus one other ride)'}.` : plan.fresh && dblN && plan.dead ? 'A first ride with no second ride after it is not lit.' : '';
      hint.insertAdjacentHTML('afterbegin', nowHTML(S.choice ? `tap how to go to ${STOP[S.choice.to].name}${canRobHere(S.choice.to) ? ' (the gold Rob button robs it)' : ''}, or ✕ Not this one` : plan.fresh && !plan.legs.length ? (dblN ? 'pick the first ride of the double ride' : `no double ride from ${STOP[gs.at].name}: no first ride leaves a second ride after it. Tap Double ride to turn it off`) : plan.fresh ? (dblN ? 'pick the second ride' : `no second ride from ${STOP[plan.legs[0].to].name}. Tap Undo first ride and pick again`) : onlyBack ? `move ${GH.names(g, gs.who)}: lawmen block every open trail, so nothing is lit. Tap ⬛ Back trail to light ${gs.who.length === 1 ? 'the' : 'this band\'s'} secret trails${bands.length ? '. Your other riders move next' : ''}` : `move ${GH.names(g, gs.who)}: tap a ride below, or any lit stop${bands.length ? '. Your other riders move next' : ''}`));
      // the band: who rides (untick to split off), its loot and tickets, and your other bands
      const all = mineUn.filter(r => sec.pos[r] === gs.at), bb = el('div', ''); bb.id = 'bandBox';
      const carry = gs.who.reduce((a, r) => a + sec.carry[r], 0);
      const splitMode = all.length > 1 && gs.who.length === 1 && all.every(r => splitSet().has(r));
      bb.innerHTML = `<div class="bh">${all.length > 1 ? (splitMode ? `Split up at ${esc(STOP[gs.at].name)}` : `Band at ${esc(STOP[gs.at].name)}`) : `${esc(GH.names(g, gs.who))} at ${esc(STOP[gs.at].name)}`}${plan.legs && plan.legs.length ? ` → now at ${esc(STOP[plan.legs[0].to].name)} (first ride of two)` : ''} <small>${all.length > 1 ? (splitMode ? `rider ${all.indexOf(gs.who[0]) + 1} of ${all.length}, each on their own way` : `in this move: ${gs.who.length} of ${all.length} · tap a rider to leave them behind`) : 'riding alone'}${carry ? ` · carries ${JG.money(carry)}` : ''}</small></div><div class="who"></div>${bands.length ? '<div class="others"></div>' : ''}`;
      const wbox = bb.querySelector('.who'); if (all.length > 1) { const h = bb.querySelector('.bh'); h.classList.add('why'); h.innerHTML = `<span>${h.innerHTML}</span>`; h.appendChild(whyBtn(() => whyChain(['band']))); }
      if (all.length > 1) { // the two big choices for riders on one stop
        const tb = el('div', 'bandBtns');
        const b1 = el('button', 'btn small' + (gs.who.length === all.length ? ' go' : ''), `🤝 Ride together (all ${all.length})`); b1.id = 'togetherBtn'; b1.setAttribute('aria-pressed', gs.who.length === all.length);
        setTip(b1, 'Ride together', `All ${all.length} riders on this stop move as one band with one order. Each pays their own ticket. A job needs its crew together (one or two riders), and a lawman who lands on a band catches everyone in it. The game remembers: they ride together until you split them up.`);
        b1.onclick = rideTogether;
        const b2 = el('button', 'btn small' + (splitMode ? ' go' : ''), '↔ Split up'); b2.id = 'splitBtn'; b2.setAttribute('aria-pressed', splitMode);
        setTip(b2, 'Split up', `Each rider on this stop rides on their own way this round, one at a time (Next rider ▸ picks who goes first). The game remembers: they stay split on later rounds while they share a stop, until you tap Ride together. Spreading out means one lawman can't catch them all.`);
        b2.onclick = splitUp; tb.appendChild(b1); tb.appendChild(b2);
        if (splitMode && myUnmoved().filter(r => sec.pos[r] === gs.at).length > 1) { const b3 = el('button', 'btn small ghost', 'Next rider ▸'); b3.id = 'nextRiderBtn'; setTip(b3, 'Next rider', 'Gives this order to the next rider on this stop instead. Every rider here still rides once this round.'); b3.onclick = nextRider; tb.appendChild(b3); }
        bb.insertBefore(tb, wbox);
      }
      for (const r of all) {
        const on = gs.who.includes(r), G0 = JG.GANG[r];
        const t = el('button', 'rt', `<span class="dot" style="background:${G0.color}"></span>${esc(G0.short)}${sec.dest[r] ? ' 🎟' : ''}${sec.carry[r] ? ' ' + JG.money(sec.carry[r]) : ''}`); t.setAttribute('aria-pressed', on);
        setTip(t, `${G0.short}: ${on ? 'riding' : 'staying'}`, `${on ? 'Rides with this band.' : 'Left behind: rides on their own later this round.'} ${GH.riderStatus(hv(), r).text}. Tap to ${on ? 'leave them behind' : 'bring them along'}.`, all.length === 1 ? 'Riding alone: a band needs at least one rider' : null);
        t.onclick = () => { const w = on ? gs.who.filter(x => x !== r) : gs.who.concat([r]).sort((a, b) => a - b); if (!w.length) { toast('A band needs at least one rider.'); Snd.bad(); return; } S.gsel = { at: gs.at, who: w }; S.gplan = null; S.choice = null; Snd.tap(); refresh(); };
        wbox.appendChild(t);
      }
      if (bands.length) { const ob = bb.querySelector('.others'); for (const a of bands) { const w = mineUn.filter(r => sec.pos[r] === a), b2 = el('button', '', `Next band: ${esc(GH.names(g, w))} at ${esc(STOP[a].name)} ▸`); setTip(b2, 'Your other band', `${GH.names(g, w)} at ${STOP[a].name} still ${w.length === 1 ? 'has' : 'have'} to ride this round. Tap to give them their order now.`); b2.onclick = () => { selectBand(a); refresh(); R.focusTurn(a); }; ob.appendChild(b2); } }
      // (first-player L17, Dec 25) the rides come first: the band, its tricks, horses, bribes and Share money follow
      // (first-player L13) a bribe paid this round stays said until the band rides: the money went and nothing showed
      for (const b of (F.secret.bribes || []).filter(b => b.slot === g.slot && b.at === gs.at && b.who.some(r => gs.who.includes(r)))) panel.appendChild(el('div', 'note paid', `${JG.BRIBES[b.kind].icon} <b>Paid (${JG.money(b.cost)}): ${esc(JG.BRIBES[b.kind].name.toLowerCase())}.</b> ${b.kind === 'lie' ? 'It prints in the Gazette when this band rides out.' : b.kind === 'hush' ? 'The witnesses here say nothing of this band\'s ride out.' : esc(JG.BRIBES[b.kind].what || '')}`));
      const v00 = hv(); if (!S.choice) { if (plan.fresh && !plan.legs.length) panel.appendChild(el('div', 'note dbl', DBL_HTML)); panel.appendChild(gangOptionsBox(v00, gs.who, plan)); }
      panel.appendChild(bb);
      const wc = wantedBox(GH.wantedCard(hv(), gs.who)); if (wc) panel.appendChild(wc);
      const row = el('div', 'opts tricks'), v0 = hv();
      const tg = (sw, t, on, dis, fn, id, why) => { const b = el('button', 'opt two' + (dis ? ' off' : ''), `${sw}<span class="lab">${esc(t.title)}<small>${esc(t.sub)}</small></span>`); if (id) b.id = id; b.setAttribute('aria-pressed', on); if (dis) b.setAttribute('aria-disabled', 'true'); setTip(b, t.title, t.text, dis ? (t.why || 'Not now') : null); b.onclick = () => { if (dis) { const w = why(); whyToast(w[0], w[1]); Snd.bad(); return; } fn(); }; row.appendChild(b); };
      const bt = GH.trickTip(v0, gs.who, 'back', { on: plan.back }), ft = GH.trickTip(v0, gs.who, 'fresh', { on: plan.fresh, firstDone: plan.legs.length > 0 });
      tg('<span class="sw" style="background:#22252b"></span>', bt, plan.back, !!bt.why && !plan.back, () => { plan.back = !plan.back; S.choice = null; refresh(); }, 'backBtn', () => ['Back trail', GH.backChecklist(v0, gs.who)]);
      tg('<span class="sw fh">🚶+</span>', ft, plan.fresh, (!!ft.why || plan.legs.length > 0) && !plan.fresh, () => { plan.legs = []; plan.fresh = !plan.fresh; S.choice = null; refresh(); }, 'freshBtn', () => ['Double ride', GH.freshChecklist(v0, gs.who, plan.legs.length > 0)]);
      if (plan.legs.length) tg('', { title: 'Undo first ride', sub: 'Pick again', text: `Takes back the first ride (to ${STOP[plan.legs[0].to].name}) so you can pick it again.` }, false, false, () => { plan.legs = []; S.choice = null; refresh(); }, 'undoBtn');
      panel.appendChild(row);
      if (S.choice && plan.fresh && !plan.legs.length) panel.appendChild(el('div', 'note dbl', DBL_HTML));
      if (onlyBack) { const b0 = row.querySelector('#backBtn'); b0.classList.add('needHi'); if (!plan.nudged) { plan.nudged = true; setTimeout(() => { if (b0.isConnected) try { b0.scrollIntoView({ block: 'nearest' }); } catch (e) { /* */ } }, 80); } }
      { const bb = bribeRow(F, gs, plan); if (bb && bb.classList.contains('witBox')) panel.appendChild(bb); const hb = gangHorseRow(F, gs, plan); if (hb) panel.appendChild(hb); if (bb && !bb.classList.contains('witBox')) panel.appendChild(foldBox(bb, 'bribe')); const gb = giveRow(F, gs); if (gb) panel.appendChild(foldBox(gb, 'give')); }
      if (S.choice) {
        // (Andy, Dec 13: "I go there, but I can't tell I did a job") the job comes first, big, at the top of the dock,
        // so it's never below the fold on a phone; riding there without robbing is the plain choice under it
        // (first-player L9) the horse ride first: "On foot" stood first, both free, and one slip left a gang walking
        // for the chase. The walk says what it is for when a horse ride goes to the same stop
        S.choice.modes = S.choice.modes.slice().sort((a, b) => (b.tk === 'h') - (a.tk === 'h')); const walkNote = L => (L.tk === 'w' && S.choice.modes.some(q => q.tk === 'h') ? ' · only to hide a horse the law knows' : '');
        const c = el('div', 'opts choiceBox'), to = S.choice.to, job = JG.jobAt(g, to), rob = canRobHere(to), brk = canBreakHere(to);
        { const s = seat(), o = { to, tk: S.choice.modes[0].tk, legs: plan.legs, horse: plan.horse }, first = plan.fresh && !plan.legs.length; // the first of two rides: they ride on, so who can reach the stop doesn't matter yet
          const rl = s ? TL.ride(v0, s, gs.who, o).filter(l => !(first && l.k === 'reach')) : [], jl = s && rob ? TL.rob(v0, s, gs.who, o) : [], reach = rl.filter(l => l.k === 'reach'), J = jl.length ? jl.concat(TL.ride(v0, s, gs.who, Object.assign({ rob: true }, o)).filter(l => l.k === 'reach' && !first)) : [];
          choiceTell(c, `<b>${rob || brk ? 'To' : 'Ride to'} ${esc(STOP[to].name)}${rob ? ': a job you can pull!' : brk ? ': your riders are in the jail here!' : '?'}</b>${rob || brk ? '' : ' <small>Tap how to go:</small>'}`, rob ? J.filter(l => ['pay', 'fund', 'cops', 'reach'].includes(l.k)) : rl.filter(l => l.k !== 'reach').slice(0, 2).concat(reach), rob ? [{ h: 'If you rob it', lines: J }, { h: 'If you just ride there', lines: rl }] : [{ lines: rl }]); }
        const word = L => (L.tk === 'b' ? 'Back trail: ' : '') + MODE_WORD[L.mode] + (L.mode === 'h' && L.via ? ' (2 trails)' : '');
        if (rob) for (const L of S.choice.modes) {
          const w = word(L), mt = GH.modeTip(v0, gs.who, L);
          const b2 = el('button', 'opt two jobGo', `<span class="lab">💰 Rob ${esc(GH.jobName(job))}!<small>${esc(w)}${/leaves/.test(mt.sub) ? ' (leaves your horses behind)' : ''} · you get recognized, and the law hears of it</small></span>`); b2.dataset.rob = '1';
          setTip(b2, `Rob ${GH.jobName(job)}`, `${mt.text} Then rob it: about ${JG.money(job.bags)} for a crew of ${job.crew} (the riders carrying least). Luck decides the take: usually all of it, sometimes a payroll day with more, sometimes a thin haul or nothing, and a plain 6 drives them off with nothing. Only hidden officers catch anyone: where they wait the trap springs, each officer catches one robber, and in a crew of two or more at least one gets away with his share (${JJ.copsWaiting(st())} officer${JJ.copsWaiting(st()) === 1 ? '' : 's'} waiting somewhere). The take is split evenly between the robbers. At the end of the round the telegraph tells the posse; the robbers are recognized, their next ride shows its direction, and every lawman gets a horse ticket.${plan.fresh && !plan.legs.length ? ' With fresh horses you rob now and ride on with your second ride: the getaway.' : ''}`);
          b2.onclick = () => pickGang(L, true); c.appendChild(b2);
        }
        if (brk) for (const L of S.choice.modes) {
          const w = word(L), inside = JG.jailedAt(g, to), pct = Math.round(JG.breakChance(gs.who.length) * 100);
          const b4 = el('button', 'opt two jobGo', `<span class="lab">🔓 Break ${esc(GH.names(g, inside))} out!<small>${esc(w)} · ${pct}% with ${gs.who.length} rider${gs.who.length === 1 ? '' : 's'} (more riders, better odds) · if it fails, one of you may be locked up too</small></span>`); b4.dataset.brk = '1';
          setTip(b4, 'Jailbreak', `Ride to the ${STOP[to].name} jail and break ${GH.names(g, inside)} out: ${pct}% with ${gs.who.length} rider${gs.who.length === 1 ? '' : 's'}. If it works they ride with you from here (recognized). If not, you're driven off, and half the time one of you is caught and locked up too. The posse hears about it at the end of the round.`);
          b4.onclick = () => pickGang(L, false, true); c.appendChild(b4);
        }
        for (const L of S.choice.modes) {
          const w = word(L), mt = GH.modeTip(v0, gs.who, L);
          const b = el('button', 'opt two', `<span class="sw" style="background:${MODE_COL[L.tk === 'b' ? 'b' : L.mode]}"></span><span class="lab">${rob || brk ? 'Just ride there: ' : ''}${esc(w)}<small>${esc(mt.sub + walkNote(L))}${rob ? ' · no robbery' : ''}</small></span>`); setTip(b, w, mt.text); b.onclick = () => pickGang(L, false); c.appendChild(b);
        }
        if (job && !rob) { const rc = GH.robChecklist(v0, gs.who, to), rw = (rc.first || '✗ not now').replace(/^✗ /, ''); const b3 = el('button', 'opt two off', `<span class="lab">💰 Rob ${esc(GH.jobName(job))}<small>${esc(rw)}</small></span>`); b3.setAttribute('aria-disabled', 'true'); b3.id = 'robOff'; setTip(b3, 'Rob it', `A job needs its crew: ${job.crew} riders ending a ride here together.`, rw.charAt(0).toUpperCase() + rw.slice(1)); b3.onclick = () => { whyToast(`Rob ${GH.jobName(job)}`, rc); Snd.bad(); }; c.appendChild(b3); }
        cancelBtn(c); panel.insertBefore(c, panel.firstChild); showChoice(c);
      }
      return;
    }
    const p = g.pieces[g.turn];
    hint.innerHTML = '';
    hint.insertAdjacentHTML('afterbegin', nowHTML(S.choice ? `tap how ${p.short} goes to ${STOP[S.choice.to].name}, or ✕ Not this one` : `ride ${p.short}: tap a lit stop or a ride in Best rides${confirmRides() ? ', then tap how to go' : ''}. Land on riders to catch them`));
    { const cb = copRow(g.turn); if (cb) panel.appendChild(cb); }
    if (S.choice) {
      const c = el('div', 'opts'), ll = TL.law(hv(), seat(), g.turn, S.choice.to); choiceTell(c, `<b>Ride ${esc(p.short)} to ${esc(STOP[S.choice.to].name)}?</b> <small>Tap how to go:</small>`, ll.filter(l => l.k !== 'ask').slice(0, 3), [{ lines: ll }]);
      for (const L of S.choice.modes) { const mt = Help.modeTip(hv(), g.turn, L), b = el('button', 'opt two', `<span class="sw" style="background:${MODE_COL[L.tk]}"></span><span class="lab">${MODE_WORD[L.tk]}<small>${esc(TL.lawTicket(hv(), g.turn, L.tk))}</small></span>`); setTip(b, MODE_WORD[L.tk], mt.text); b.onclick = () => { S.choice = null; commit(g.turn, { t: 'ride', to: L.to, tk: L.tk, via: L.via }); }; c.appendChild(b); }
      cancelBtn(c); panel.insertBefore(c, panel.firstChild); showChoice(c);
    } else panel.appendChild(gangOptionsBox(hv(), null, null, g.turn));
  }
  const plural0 = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  function gangOptionsBox(v, who, plan, pi) {
    const list = v ? (who ? GH.rideOptions(v, who, { back: plan && plan.back, any: !!(plan && plan.legs.length), legs: gangLegsNow(), from: gangFrom(), buy: !!(plan && plan.horse === 'buy') }) : GH.lawOptions(v, pi)) : [], n = R && R.small() ? 3 : 5, box = el('div', 'ropts');
    if (!list.length) return box;
    if (who) { const s = seat(); if (s) for (const x of list) { const o = { to: x.to, tk: x.tk, legs: plan ? plan.legs : [], horse: plan && plan.horse }, L = x.job ? TL.rob(v, s, who, o).filter(l => l.k === 'fund') : TL.ride(v, s, who, o); x.eff = (L.find(l => l.k !== 'reach') || {}).t; } }
    box.id = 'rideList';
    return rideListBox(box, list, n, who ? GH.names(st(), who) : st().pieces[pi].short, who ? 'This band\'s strongest rides, with what each gives or risks: safe or which lawman can reach it, a job, a safehouse, an exit.' : 'This lawman\'s strongest rides: where a rider or Jesse could be, how many possible stops it covers, the job it guards.', x => {
        const g = st(); if (!canAct()) return;
        if (!who) { if (!confirmRides()) return commit(g.turn, { t: 'ride', to: x.to, tk: x.tk, via: x.via }); const d = lawDests(g.turn).find(q => q.to === x.to); if (d) { S.choice = { to: x.to, modes: firstMode(d.legs, x.tk) }; refresh(); } return; }
        const d = gangDests().find(q => q.to === x.to); if (!d) return;
        if (canRobHere(x.to) || canBreakHere(x.to) || d.legs.length > 1 || confirmRides()) { S.choice = { to: x.to, modes: d.legs, from: gangFrom() }; refresh(); return; }
        pickGang({ to: x.to, tk: x.tk, mode: x.mode, via: x.via }, false);
    });
  }
  // the telegraph (news) and the game log (every ride), with every place and lawman a link to the map (Andy, Dec 14).
  // Lines come from Help / GH (public state only, plus Jesse's own stops on his own screen).
  function logLines(tab) {
    const g = st(), v = hv() || (g ? (GMODE() ? GH.view(JG.strip(g), 'l') : Help.view(JJ.strip(g), 'l')) : null); if (!v) return [];
    const H = GMODE() ? GH : Help;
    if (tab === 'log') return H.gameLog(v, viewSide() || 'l');
    return H.newsItems(v, viewSide() || 'l');
  }
  function linkify(text) {
    const g = st();
    return esc(text).replace(/\[\[s:(\d+)\]\]/g, (m, id) => { const s0 = STOP[+id]; return s0 ? `<button class="lnk" data-stop="${+id}" data-sheet="no"${tipA(s0.name, 'Tap to see ' + s0.name + ' on the map.')}>${esc(s0.name)}</button>` : esc(id); })
      .replace(/\[\[l:(\d+)\]\]/g, (m, i) => { const p = g && g.pieces[+i]; return p ? `<button class="lnk law" data-law="${+i}" data-sheet="no"${tipA(p.short, 'Tap to see ' + p.short + ' on the map.')}><i style="background:${p.color}"></i>${esc(p.short)}</button>` : ''; });
  }
  // 📜 Reports (Andy, Dec 14: "the witness reports are being cut off, can we make a log section for those on the right
  // that we can reference?"): one shared component for both modes and both sides; a filter, newest first, full text.
  const repCats = () => (GMODE() ? GH : Help).NEWS_CATS;
  function logHTML(tab, cat) {
    const g = st(); let L = logLines(tab);
    if (tab !== 'log' && cat && cat !== 'all') L = L.filter(x => x.cat === cat);
    if (!L.length) return `<div>${tab === 'log' ? 'Nothing has happened yet.' : cat && cat !== 'all' ? 'Nothing of this kind yet.' : `No reports yet. The first show-yourself round is round ${g.opts.reveal[0]}.`}</div>`;
    return L.map(x => `<div class="${x.rum ? 'rum' : ''}" data-cat="${x.cat || ''}">${linkify(x.text)}</div>`).join('');
  }
  function chipsHTML(cat) { return repCats().map(([k, w]) => `<button data-cat="${k}" aria-pressed="${k === (cat || 'all')}" data-sheet="no">${w}${k === 'all' ? '' : ` (${logLines('news').filter(x => x.cat === k).length})`}</button>`).join(''); }
  const repCount = () => logLines('news').filter(x => x.cat !== 'end').length;
  const landPhone = () => matchMedia('(max-width:900px) and (orientation:landscape) and (max-height:520px)').matches;
  const sideLogShown = () => { const e = $('#sideLog'); return e.offsetWidth > 0 && e.offsetHeight > 0 && !e.classList.contains('folded') && !$('#game').classList.contains('hidden'); };
  function renderNews() {
    const g = st(); if (!g) return;
    const tab = S.logTab || 'news', cat = S.repCat || 'all', box = $('#sideLog');
    if (S.repGid !== g.gid) { S.repGid = g.gid; S.repSeen = 0; }
    box.classList.toggle('folded', store.get('jj:repFold', false) === true || (repCount() === 0 && tab === 'news')); // nothing yet: the dock has the room (L18)
    $('#repFold').textContent = box.classList.contains('folded') ? '▸' : '▾'; $('#repFold').setAttribute('aria-expanded', !box.classList.contains('folded'));
    document.querySelectorAll('#sideLog .logTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lt === tab));
    const chips = $('#repChips'); chips.innerHTML = tab === 'log' ? '' : chipsHTML(cat); chips.querySelectorAll('button').forEach(b => { setTip(b, b.textContent, 'Show only these reports.'); b.onclick = () => { S.repCat = b.dataset.cat; renderNews(); }; });
    const keep = $('#news').scrollTop; $('#news').innerHTML = logHTML(tab, cat); $('#news').scrollTop = keep;
    const sh = document.querySelector('#overlayRoot .logSheet'); if (sh) { sh.querySelector('.lines').innerHTML = logHTML(sh.dataset.tab || 'news', sh.dataset.cat || 'all'); }
    // new reports since they were last on screen: a badge on the 📜 button and in the section's head
    const n = repCount(); if (sideLogShown() || sh) S.repSeen = n;
    const fresh = Math.max(0, n - (S.repSeen || 0)), bd = $('#logBadge'), rn = $('#repNew');
    bd.textContent = fresh; bd.classList.toggle('hidden', !fresh); rn.textContent = fresh + ' new'; rn.classList.toggle('hidden', !fresh);
    $('#logBtn').setAttribute('aria-label', `Reports${fresh ? ` (${fresh} new)` : ''}`); $('#logBtn').dataset.n = n;
    $('#logBtn').classList.toggle('fresh', !!fresh);
    renderRibbon(n);
  }
  // the newest report as a headline over the map (Andy, Dec 20: "the reports are way too hidden. They should be a
  // highlight"): it stays up until it's read (tap) or closed, and a newer one replaces it
  function renderRibbon(n) {
    const rb = $('#repRibbon'), g = st(); if (!rb || !g) return;
    if (S.ribGid !== g.gid) { S.ribGid = g.gid; S.ribSeen = 0; }
    const L0 = logLines('news').filter(x => x.cat !== 'end'), fresh0 = n - (S.ribSeen || 0);
    // (first-player L19) "Cole asked around X: nobody saw riders lately" is no news: such lines stay in 📜 Reports and
    // in its badge, and the banner counts and shows the rest
    const L = L0.slice(0, Math.max(0, fresh0)).filter(x => !/nobody saw riders lately/.test(x.text)), fresh = L.length;
    if (!L.length || fresh <= 0 || g.phase !== 'play' || (R && R.busy && R.busy()) || !$('#coach').classList.contains('hidden') || sideLogShown()) { rb.classList.add('hidden'); return; } // the Reports panel open beside the map already shows them (pictures, fault 13)
    const key = n + ':' + L[0].text;
    if (rb.dataset.key !== key) {
      rb.dataset.key = key;
      rb.innerHTML = `<span class="rh">📜 ${fresh > 1 ? `${fresh} new reports` : 'New report'}</span><span class="rt">${linkify(L[0].text)}</span><span class="rbB"><button class="btn small" id="ribAll">${fresh > 1 ? 'Read all' : 'All reports'} ▸</button><button class="ribX" id="ribX" aria-label="Close the report">✕</button></span>`;
      rb.classList.remove('pop'); void rb.offsetWidth; rb.classList.add('pop');
      setTip($('#ribAll'), 'All reports', 'Opens 📜 Reports: every report so far, newest first.'); setTip($('#ribX'), 'Close the report', 'Puts this report away. It stays in 📜 Reports.');
      $('#ribX').onclick = ev => { ev.stopPropagation(); S.ribSeen = n; rb.classList.add('hidden'); };
      $('#ribAll').onclick = ev => { ev.stopPropagation(); S.ribSeen = n; rb.classList.add('hidden'); S.logTab = 'news'; S.repCat = 'all';
        if (matchMedia('(max-width:900px)').matches) { $('#logBtn').click(); return; }
        store.set('jj:repFold', false); renderNews(); $('#news').scrollTop = 0; const s0 = $('#sideLog'); s0.classList.remove('flash'); void s0.offsetWidth; s0.classList.add('flash'); };
    }
    rb.classList.remove('hidden');
  }
  // portrait phones: the 📜 button opens the reports and the game log as a sheet over the map
  function logSheet(tab) {
    tab = tab || S.logTab || 'news'; const cat = S.repCat || 'all';
    const o = overlay(`<div class="sheet logSheet" data-tab="${tab}" data-cat="${cat}"><h2>📜 ${tab === 'log' ? 'Game log' : 'Reports'}</h2><div class="logTabs"><button data-lt="news" aria-pressed="${tab === 'news'}">Reports</button><button data-lt="log" aria-pressed="${tab === 'log'}">Game log</button></div><div class="repChips">${tab === 'log' ? '' : chipsHTML(cat)}</div><p class="note" style="margin:2px 0 6px">Newest first. Tap a place or a name to see it on the map.</p><div class="lines">${logHTML(tab, cat)}</div><div class="ends"><button class="btn go" data-close>Back to the map</button></div></div>`);
    const sh = o.querySelector('.logSheet');
    const wire = () => {
      o.querySelectorAll('.logTabs button').forEach(b => b.onclick = () => { sh.dataset.tab = b.dataset.lt; S.logTab = b.dataset.lt; draw(); });
      o.querySelectorAll('.repChips button').forEach(b => b.onclick = () => { sh.dataset.cat = b.dataset.cat; S.repCat = b.dataset.cat; draw(); });
    };
    const draw = () => { const t = sh.dataset.tab, c = sh.dataset.cat; o.querySelectorAll('.logTabs button').forEach(x => x.setAttribute('aria-pressed', x.dataset.lt === t)); sh.querySelector('h2').textContent = t === 'log' ? '📜 Game log' : '📜 Reports'; sh.querySelector('.repChips').innerHTML = t === 'log' ? '' : chipsHTML(c); sh.querySelector('.lines').innerHTML = logHTML(t, c); wire(); renderNews(); };
    wire(); renderNews();
    return o;
  }
  // a tap on a link: the map centres there with a pulse ring; a lawman is selected when it's your move (his card opens)
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('.lnk'); if (!b || !R || !st()) return;
    ev.preventDefault(); const sh = b.closest('.overlay'); if (sh) closeOverlay(sh);
    const g = st(); Snd.tap();
    if (b.dataset.stop) { const id = +b.dataset.stop; S.linkLog = (S.linkLog || []).concat([{ stop: id }]).slice(-20); R.flyTo(id, 2.6); R.ping(id); return; }
    const i = +b.dataset.law, p = g.pieces[i]; if (!p) return;
    S.linkLog = (S.linkLog || []).concat([{ law: i, stop: p.pos }]).slice(-20); R.flyTo(p.pos, 2.6); R.ping(p.pos);
    if (canAct() && viewSide() === 'l' && localPieces().includes(i)) { S.sel = i; refresh(); setTimeout(() => { const xy = R._debug.stopXY(p.pos); showCard({ piece: i, stop: p.pos }, xy && xy[0], xy && xy[1], true); }, 450); }
  });
  // the colour key while stops are lit (Andy, Dec 14): only the kinds that are lit; folds away
  // the guided first game (Job 1): the dock's first line always names the next thing to tap
  const nowHTML = t => `<span class="now">👉 <b>Now:</b> ${esc(t)}.</span>`;
  const KEY_WORD = { w: 'on foot (free)', h: 'horse', s: 'stagecoach', t: 'train', r: 'riverboat', b: 'back trail (secret)' };
  function litDests() { const g = st(); if (!g || !canAct()) return []; if (GMODE()) return g.turn === 0 ? gangDests() : lawDests(g.turn); return g.turn === 0 ? jesseOptions().dests : lawDests(g.turn); }
  function renderKey() {
    const box = $('#ckey'), ds = litDests(); if (!ds.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    const kinds = new Set(), multi = ds.some(d => new Set(d.modes).size > 1); for (const d of ds) for (const m of d.modes) kinds.add(m);
    const folded = store.get('jj:keyFold', false) === true; box.classList.remove('hidden'); box.classList.toggle('folded', folded);
    if (folded) { box.innerHTML = `<button id="keyOpen">🎨 Ring colours ▸</button>`; setTip(box.querySelector('button'), 'Ring colours', 'Opens the key: what each colour of lit stop means.'); box.querySelector('button').onclick = () => { store.set('jj:keyFold', false); renderKey(); }; return; }
    box.innerHTML = 'Lit stops: ' + ['w', 'h', 's', 't', 'r', 'b'].filter(k => kinds.has(k)).map(k => `<span class="k"><i style="background:${JJRender.MODE_COL[k]}"></i>${KEY_WORD[k]}</span>`).join('') + (multi ? `<span class="k"><i class="split"></i>split: more than one way</span>` : '') + `<button id="keyFold" aria-label="Fold the key">✕</button>`;
    setTip(box, 'Ring colours', `A lit stop is a stop you can ride to now; its colour is how you get there: pale on foot (free), tan horse, green stagecoach, red train, blue riverboat. A split badge means more than one way in: tap it to pick, or hover (press and hold) it to see each way and its ticket.`);
    setTip(box.querySelector('#keyFold'), 'Fold the key', 'Folds the colour key away. "🎨 Ring colours" brings it back.');
    box.querySelector('#keyFold').onclick = () => { store.set('jj:keyFold', true); renderKey(); };
  }

  // ---------- the game explains itself (help.js): what this seat may see ----------
  const myPieces = () => { const side = viewSide(); return localPieces().filter(i => (side === 'j') === (i === 0)); };
  function hv() {
    const g = st(), side = viewSide(); if (!g || !side) return null;
    const F0 = side === 'j' && GMODE() ? full() : null;
    const key = g.gid + ':' + g.fx.seq + ':' + g.phase + ':' + g.turn + ':' + side + ':' + g.commits.length + (F0 && F0.secret ? ':' + viewGang() + ':' + F0.secret.gfx.seq + ':' + JSON.stringify(F0.secret.tk[0]) : '');
    if (S.vCache && S.vCache.key === key) return S.vCache.v;
    const base = side === 'j' ? full() : EN().strip(g); if (!base) return null;
    const v = GMODE() ? GH.view(base, side) : Help.view(base, side); S.vCache = { key, v }; S.iCache = null; return v;
  }
  // the bot lawmen's likely next moves (the engine's own lawman bot on the public view)
  function its() {
    const v = hv(); if (!v) return [];
    if (S.iCache && S.iCache.key === S.vCache.key) return S.iCache.list;
    let list = []; try { list = GMODE() ? GH.intents(v, viewSide()) : Help.intents(v, viewSide()); } catch (e) { list = []; }
    S.iCache = { key: S.vCache.key, list }; return list;
  }

  // ---------- visible resource flows: every ticket, bag and reward as a beat where it happens ----------
  function onBeat(x) {
    if (GMODE()) return onBeatGang(x);
    const g = st(); if (!x || !x.seq || !g) return;
    const k = x.seq + ':' + x.stage; if (S.beats.has(k)) return; S.beats.add(k); if (S.beats.size > 400) S.beats = new Set([...S.beats].slice(-100));
    const e = g.fx.ev.find(q => q.seq === x.seq); if (!e) return;
    const side = viewSide(), v = hv(); if (!side || !v) return;
    const C = S.dt && S.dt.gid === g.gid ? S.dt : shownCounts();
    let f = null;
    if (e.kind === 'law' && x.stage === 'move') f = Help.flowOf(e, C, side, v);
    else if (e.kind === 'cop' && x.stage === 'cop') f = Help.flowOf(e, C, side, v);
    else if (e.kind === 'ambush' && x.stage === 'caught') { flowToast(`🎲 ${e.roll}: officers sprang a trap at ${STOP[e.at].name} (${e.n} waiting): caught in the act`); return; }
    else if (e.kind === 'jesse' && (x.stage === 'move' || x.stage === 'log')) {
      f = Help.flowOf(e, C, side, v);
      if (side === 'j' && x.stage === 'move' && S.dsec) { // his own errands, on his own screen only
        const F = full(), sf = F && F.secret.fx.find(q => q.seq === e.seq);
        if (sf && !e.amb) { for (const t of Help.errandFlow(sf.to, S.dsec, e.hid ? null : !!(e.shown || e.rob))) flowToast(t); const m2 = (sf.mode === 'h' || e.tk === 'b') ? S.dsec.m : false; if (e.shown || e.rob) S.dsec = { nc: true, nh: m2, m: m2 }; else { if (STOP[sf.to].store) S.dsec.nc = false; S.dsec.m = m2; if (!m2) S.dsec.nh = false; } }
      }
      // a bribe (Andy, Dec 14): Jesse hears what he bought; the posse hears the rumour, and the first time, what it means
      if (e.rum && !S.beats.has('rum' + e.seq)) { S.beats.add('rum' + e.seq);
        if (side === 'j' && x.stage === 'move') { const F = full(), b = F && F.secret && (F.secret.bribes || []).find(q => q.slot === e.slot); if (b) { flowToast(`💵 You paid ${b.cost} bag${b.cost > 1 ? 's' : ''} for a ${JJ.BRIBES[b.kind].short}. A rumour goes out: money changed hands near ${STOP[e.rum].name}`); } }
        else if (side !== 'j') { flowToast(`📜 Telegraph, round ${e.slot}: rumour: money changed hands near ${STOP[e.rum].name}`); rumourSheet(e); } }
      if (e.hid && side !== 'j' && !S.beats.has('hid' + e.seq)) { S.beats.add('hid' + e.seq); flowToast(`Round ${e.slot} was a show-yourself round, but no wanted poster went up: somebody hid him`); }
    } else if (x.stage === 'rob' && e.rob) {
      f = Help.flowOf({ kind: 'rob', rob: e.rob, bags: e.bags }, C, side, v);
      if (side === 'j' && e.roll && f) { const L0 = C.loot; applyFlow(f, C); robSheet(e, L0); return; }
      if (side !== 'j' && e.trap && !e.amb) { if (f) applyFlow(f, C); trapPaper(e.rob, e.trap.n, e.slot, `Jesse shot his way out with ${e.bags} bags. A reward is posted: every lawman +1 horse ticket`); return; } // one message: the paper carries the reward line (no toast on top of it) // his own robbery: one card with the die (FINDINGS #6)
    }
    if (!f || !f.text) { if (f && f.d.length) applyFlow(f, C); return; }
    applyFlow(f, C); flowToast(f.text);
  }
  // Gang v Gang flows: the gang's own beats (tickets, loot split, stash and escape tickets, getaways) on its screen; the
  // posse's tickets and the telegraph's rewards on everyone's
  function onBeatGang(x) {
    const g = st(); if (!x || !g) return;
    if (x.gseq) { // the gang's own order
      const k = 'g' + x.gseq + ':' + (x.leg || 0) + ':' + x.stage; if (S.beats.has(k)) return; S.beats.add(k);
      if ((x.stage === 'rob' || x.stage === 'brk') && viewSide() === 'j') { const F = full(); const e = F && F.secret.gfx.ev.find(q => q.gseq === x.gseq); const L = e && e.legs && e.legs[x.leg || 0]; if (L && x.stage === 'rob' && L.rob) jobSheet(L.rob, S.mySeqs.has('g' + x.gseq)); if (L && x.stage === 'brk' && L.brk) jobSheet(null, S.mySeqs.has('g' + x.gseq), L.brk); return; }
      if (x.stage !== 'move' || viewSide() !== 'j') return; const F = full(); if (!F) return;
      const e = F.secret.gfx.ev.find(q => q.gseq === x.gseq); if (!e || !e.legs) return; const L = e.legs[x.leg || 0]; if (!L) return;
      const one = Object.assign({}, e, { legs: [L], double: e.double && (x.leg || 0) === 0 }), card = L.rob && S.mySeqs.has('g' + x.gseq); for (const t of GH.orderFlow(one, hv())) { if (card && /^💰 /.test(t)) { S.flowLog.push({ text: t, at: st().fx.seq }); continue; } flowToast(t); } // (Dec 19) your own robbery: its card says it, no toast under the card
      // (first-player L2) fares bought: the map goes to the exit once, and a line names the stop
      if (L.stash && L.stash.to && L.stash.to.length && L.stash.dest && JG.EXITS[L.stash.dest]) { const ex = JG.EXITS[L.stash.dest]; const rs = L.stash.to.filter(r => !F.secret.away[r] && !st().gang[r].out); let w = null; try { w = rs.length ? GH.wayOut(hv(), rs) : null; } catch (err) { w = null; } const at = w && w.steps.length ? w.steps[w.steps.length - 1].to : ex.stops[0]; flowToast(`🏁 The way out to ${ex.name} is the track at ${STOP[at].name}${w && w.d ? `, ${w.d} move${w.d === 1 ? '' : 's'} from here` : ''}: the map shows it now. The 💡 line names the rides.`); setTimeout(() => { if (st() && R && !R.busy()) R.flyTo(at, 2.4); }, 1200); }
      return;
    }
    if (!x.seq) return; const k = x.seq + ':' + x.stage + ':' + (x.rob || ''); if (S.beats.has(k)) return; S.beats.add(k); if (S.beats.size > 400) S.beats = new Set([...S.beats].slice(-100));
    const e = g.fx.ev.find(q => q.seq === x.seq); if (!e) return; const side = viewSide(), v = hv(); if (!side || !v) return;
    const C = S.dt && S.dt.gid === g.gid ? S.dt : shownCounts();
    if (e.kind === 'law' && x.stage === 'move') { const f = GH.lawFlow(e, v, side, C); applyFlow(f, C); if (f.text) flowToast(f.text); }
    else if (e.kind === 'cop' && x.stage === 'cop') { const f = Help.flowOf(e, C, side, v); applyFlow(f, C); if (f.text) flowToast(f.text); }
    else if (e.kind === 'gang' && x.stage === 'log') { /* the log beat's words are the caption; a rival gang reads the paper on a trap the other gang sprang (Dec 19) */
      if (side === 'j' && RIV() && viewGang() != null) { const rb = e.robs.find(q => q.cops && !(q.who || []).some(r => JG.rivalOf(r) === viewGang())); if (rb) trapPaper(rb.stop, rb.cops, e.slot, GH.trapBody(rb).replace(/ Those officers.*$/, '').replace(/\.$/, ''), true); } }
    else if (e.kind === 'witness' && x.stage === 'witness') { S.lastWitness = e; flowToast(GH.witnessText(e, v)); renderRiders(); }
    else if (e.kind === 'gang' && x.stage === 'jail') { for (const t of GH.jailNews(e, v)) flowToast(t); if (side !== 'j' && !e.robs.length) gazetteSheet(e, v); }
    else if (e.kind === 'gang' && x.stage === 'rob' && side !== 'j') { const first = S.gazSeen !== e.seq; gazetteSheet(e, v); const rb = e.robs.find(q => q.stop === x.rob); if (rb) { if (!first || !GMODE()) flowToast(GH.robFlow(rb, v)); else S.flowLog.push({ text: GH.robFlow(rb, v), at: g.fx.seq }); /* (Dec 19) one message at a time: the Gazette carries it, no toast on top */ const f = { d: [] }; const rw = rb.luck === 'off' ? {} : g.opts.reward; for (let i = 1; i < g.pieces.length; i++) for (const k2 of ['h', 's', 't']) if (rw[k2]) f.d.push({ pi: i, k: k2, n: rw[k2] }); applyFlow(f, C); } }
    else if (e.kind === 'caught' && x.stage === 'caught') flowToast(GH.caughtText(e, v));
    else if (e.kind === 'closed' && x.stage === 'closed') flowToast(GH.closedText(e, v, side));
  }
  // Jesse's robbery in the classic chase: one card with the die that decided it, the loot and what happens next
  function robSheet(e, before) {
    const g = st(), off = !!(e.roll && e.roll.off), n = off ? 0 : (e.bags || JJ.bankBags(e.rob)), r = e.roll || {}, from = JJ.caughtFrom(r.n || 0), after = before + n, rk = JJ.rankOf(after), nx = JJ.nextRank(after);
    const die = off ? `🎲 The die came up <b>6</b>. No officers were waiting here, so nobody could catch you, but the town marshal drove you off with nothing.`
      : `🎲 The die came up <b>${r.roll}</b>. ${r.n ? `<b>Officers sprang a trap here!</b> ${r.n} hidden officer${r.n > 1 ? 's were' : ' was'} waiting, so ${from}–6 would have caught you. You shot your way out, and those officers are used up.` : 'No officers were waiting here, so nobody could catch you.'}`;
    overlay(`<div class="sheet jobSheet"><h2>${off ? `🚫 Driven off at ${esc(STOP[e.rob].name)}` : `💰 You robbed the bank at ${esc(STOP[e.rob].name)}`}</h2>
      <div class="bagsRow"><div><b>+${n}</b><small>bag${n === 1 ? '' : 's'} of loot</small></div><div><b>${after}</b><small>you carry now</small></div></div>
      <p class="luck ${off ? 'bad' : 'good'}">${die}</p>${r.n ? `<p class="gzLine">📰 In the paper for everyone: "Officers sprang a trap at the bank in ${esc(STOP[e.rob].name)}."</p>` : ''}
      <p style="margin:6px 0 2px"><b>${esc(rk.name)}</b>${nx ? ` · ${nx.need} more bag${nx.need > 1 ? 's' : ''}: ${esc(nx.rank.name)}` : ''}${after >= g.opts.lootGoal ? ' · enough to escape at a hideout (the dark huts)' : ` · ${g.opts.lootGoal - after} more to escape at a hideout`}.</p>
      <ul><li>The telegraph tells the posse which bank.${off ? '' : ' Every lawman gets +1 horse ticket.'}</li><li>You are recognized: new clothes at a general store before any train or stagecoach.</li><li>🔥 Your next ride shows the posse its direction (a back trail never does).</li></ul>
      <div class="ends"><button class="btn go" data-close>Ride on</button></div></div>`);
    Snd.tap && Snd.tap();
  }
  // a rider of yours was caught (first-player L5: after Skip a catch was only "⛓ 1 caught" in the paper's small row):
  // one card for the catches since your last move, when your move comes; it waits for a tap. Public facts only (who,
  // where, by whom, what he told), plus what your own rider carried
  function caughtCard() {
    const g = st(); if (!GMODE() || !g || viewSide() !== 'j' || g.phase !== 'play' || g.turn !== 0 || !canAct() || (R && R.busy()) || document.querySelector('#overlayRoot .overlay')) return false;
    if (!S.capSeen || S.capSeen.gid !== g.gid) S.capSeen = { gid: g.gid, n: store.get('jj:capSeen:' + g.gid, 0) || 0 };
    const mine = new Set(soloBoth() ? [0, 1, 2, 3, 4, 5] : myRiders()), fresh = g.captures.slice(S.capSeen.n).filter(c => c.how !== 'end' && c.how !== 'prison' && c.who.some(r => mine.has(r)));
    S.capSeen.n = g.captures.length; store.set('jj:capSeen:' + g.gid, S.capSeen.n); if (!fresh.length) return false;
    const nm2 = c => c.names.join(c.names.length === 2 ? ' and ' : ', '), left = [...mine].filter(r => !g.gang[r].out).length;
    const rows = fresh.map(c => `<div class="capRow"><b>⛓ ${esc(nm2(c))}</b><span>${linkify(`${c.by ? '[[l:' + c.by + ']]' : 'The posse'} caught ${c.who.length === 1 ? 'him' : 'them'} at [[s:${c.at}]] in round ${GH.capRound(g, c)}.`)}${c.bags ? ` <b class="bad">${esc(JG.money(c.bags))} lost.</b>` : ' Nothing was lost with ' + (c.who.length === 1 ? 'him' : 'them') + '.'}${c.jesse ? '' : c.jesseAt || c.bobAt ? ` ${c.who.length === 1 ? 'He' : 'They'} talked: the posse knows where ${c.jesseAt ? 'Jesse' : 'Bob Younger'} was right then.` : ''}</span></div>`).join('');
    const o = overlay(`<div class="sheet capSheet"><h2>⛓ Caught!</h2>${rows}<p>${left ? `${left} of your riders ${left === 1 ? 'is' : 'are'} still free. A caught rider is out of the chase; money already stashed still counts.` : 'None of your riders is free now.'}</p><div class="ends"><button class="btn go" data-close>Ride on</button></div></div>`, true);
    o.querySelector('[data-close]').addEventListener('click', () => setTimeout(refresh, 0)); Snd.caught && Snd.caught();
    return true;
  }
  // a sprung trap (Andy, Dec 19): the newspaper tells everyone, once per trap, on the screens that didn't spring it
  function trapPaper(at, n, slot, how, worded) {
    const k = 'trap:' + at + ':' + slot; if (S.trapSeen === k) return; S.trapSeen = k;
    const where = GMODE() ? GH.trapHead({ stop: at }, st()).replace(/^Officers sprang a trap at /, '') : 'the bank in ' + STOP[at].name;
    overlay(`<div class="sheet gazette"><div class="gzMast"><b>THE BORDER GAZETTE</b><small>Round ${slot} · price 5¢</small></div><h3>Officers sprang a trap at ${esc(where)}</h3><p>${worded ? '' : `${n} hidden officer${n > 1 ? 's were' : ' was'} waiting. `}${esc(how ? how + '.' : '')} Those officers are used up: a trap springs only once.</p><div class="ends"><button class="btn go" data-close>Ride on</button></div></div>`);
  }
  // the posse's first rumour in a chase: what it means, with the town as a link to the map
  function rumourSheet(e) {
    const g = st(), k = 'jj:rum:' + g.gid; if (store.get(k, false)) return; store.set(k, true);
    overlay(`<div class="sheet rumSheet"><h2>A rumour on the telegraph</h2><div class="big">"Money changed hands near ${esc(STOP[e.rum].name)}." <small style="font:600 13px var(--body,sans-serif)">Round ${e.slot}</small></div><p>${esc(Help.RUMOUR_POSSE)}</p><p>${linkify(`See it on the map: ${'[[s:' + e.rum + ']]'}.`)}</p><p><small>Rumours stay in 📜 Reports.</small></p><div class="ends"><button class="btn go" data-close>Ride on</button></div></div>`);
  }
  // the newspaper (Andy, Dec 13: "newspaper reports for robberies that name names"), once a round, on the posse's side
  function gazetteSheet(e, v) {
    if (S.gazSeen === e.seq) return; S.gazSeen = e.seq;
    const items = GH.gazette(e, v); if (!items.length || !GMODE()) return;
    // the front page (Andy, Dec 20: "a major feature"): a lead story with its picture, the wanted, the rest in columns
    const g = st(), T = GH.gazetteTally(v), lead = items.find(it => it.lead) || items[0], rest = items.filter(it => it !== lead);
    const face = r => `<span class="gzFace" style="--c:${JG.GANG[r].color};--b:${JG.GANG[r].band}"><i></i><b>${esc(g.gang[r].short)}</b></span>`;
    const arrow = d => d == null ? '' : `<span class="gzDir" style="transform:rotate(${-d * 45}deg)">➜</span>`;
    overlay(`<div class="sheet gazette gzFront"><div class="gzMast"><small class="gzEar">EXTRA!</small><b>THE BORDER GAZETTE</b><small>Round ${e.slot} of ${g.opts.rounds} · price 5¢</small></div>
      <div class="gzLead"><div class="gzPic">${lead.icon || '📰'}${arrow(lead.dir)}</div><div><h3>${esc(lead.head || 'NEWS FROM THE BORDER')}</h3>${lead.est ? `<div class="gzEst">💰 ${esc(lead.est)} <small>stolen (estimate)</small></div>` : ''}${lead.who && lead.who.length ? `<div class="gzWho">${lead.who.map(face).join('')}</div>` : ''}<p>${linkify(lead.at != null ? lead.body.replace(STOP[lead.at].name, `[[s:${lead.at}]]`) : lead.body)}</p></div></div>
      ${rest.length ? `<div class="gzCols">${rest.map(it => `<div class="gzItem"><span class="gzIc">${it.icon || '•'}${arrow(it.dir)}</span><div>${it.head ? `<h4>${esc(it.head)}</h4>` : ''}${it.est ? `<div class="gzEst sm">💰 ${esc(it.est)}</div>` : ''}${it.who && it.who.length ? `<div class="gzWho sm">${it.who.map(face).join('')}</div>` : ''}<p>${esc(it.body)}</p></div></div>`).join('')}</div>` : ''}
      <div class="gzTally"><span>🏦 ${T.robs} robber${T.robs === 1 ? 'y' : 'ies'}</span><span>💰 ${esc(T.est)} stolen</span><span>🔒 ${T.jailed} jailed</span><span>⛓ ${T.caught} caught</span><span>⏳ ${T.left} round${T.left === 1 ? '' : 's'} left</span></div>
      <div class="ends"><button class="btn go" data-close>${viewSide() === 'j' ? 'Ride on' : 'Ride after them'}</button></div></div>`);
  }
  // the job (Andy, Dec 13: "I can't tell I did a job... it should also show how many bags the people have"): one card
  // after every robbery or jailbreak of yours, with the luck, each robber's bags and who was jailed
  function jobSheet(rob, mine, brk) {
    const g = full() || st(); if (!g) return;
    if (!mine) { flowToast(rob ? GH.robText(rob, g) : GH.brkText(brk, g)); return; } // a partner's or bot's: just the line
    if (brk) {
      const o = overlay(`<div class="sheet jobSheet"><h2>${brk.ok ? '🔓 Jailbreak!' : '🔒 The jailbreak failed'}</h2><p class="luck ${brk.ok ? 'good' : 'bad'}">${esc(GH.brkText(brk, g))}</p><p><small>The posse hears about it at the end of the round.</small></p><div class="ends"><button class="btn go" data-close>Ride on</button></div></div>`);
      Snd.tap && Snd.tap(); void o; return;
    }
    const crew = rob.crew, got = rob.got || crew.map(() => rob.share), jail = rob.jailed || [];
    const good = rob.luck === 'payroll' || rob.luck === 'clean', bad = rob.luck === 'empty' || rob.luck === 'shot' || rob.luck === 'trap' || rob.luck === 'off';
    const rows = crew.map((r, k) => { const G0 = JG.GANG[r], inJ = jail.includes(r), n = got[k] || 0, tot = (g.secret ? g.secret.carry[r] : 0);
      return `<li class="${inJ ? 'jail' : ''}"><span class="dot" style="background:${G0.color}"></span><span>${esc(G0.short)}${inJ ? ' <small>🔒 jailed here</small>' : tot > n ? ` <small>now carries ${JG.money(tot)}</small>` : ''}</span><span class="b">${inJ ? '—' : '+' + JG.money(n)}</span></li>`; }).join('');
    const o = overlay(`<div class="sheet jobSheet"><h2>${esc(GH.LUCKWORD[rob.luck] || 'The job')}</h2><p style="margin:0">${esc(GH.names(g, crew))} hit ${esc(GH.jobName(Object.assign({ stop: rob.stop, kind: rob.kind })))}.</p>
      <div class="bagsRow"><div><b>${JG.money(rob.bags)}</b><small>taken</small></div><div><b>${JG.money(rob.full != null ? rob.full : rob.bags)}</b><small>expected</small></div></div>
      <p class="luck ${good ? 'good' : bad ? 'bad' : ''}">🎲 ${rob.roll ? `The die came up <b>${rob.roll}</b>. ` : ''}${esc(JG.LUCK_TEXT[rob.luck] || '')}.${rob.cops ? ` ${esc(GH.trapBody(Object.assign({}, rob, { crew: rob.crew.length, jailed: jail.length }), jail.length ? { caught: GH.names(g, jail), free: GH.names(g, crew.filter(r => !jail.includes(r))) } : null))}` : rob.roll ? ' No officers were waiting here, so nobody could be caught.' : ''}</p>${rob.cops ? `<p class="gzLine">📰 In the paper for everyone at the end of the round: "${esc(GH.trapHead(rob, g))}."</p>` : ''}<ul>${rows}</ul>
      <p class="jobTags"><b>What it means:</b><span>👀 they are recognized</span><span>🔎 and tracked</span><span>🏚 stash the money at a safehouse</span>${jail.length ? `<span>🔓 break them out at ${esc(STOP[rob.stop].name)}</span>` : ''}</p>
      <div class="ends"><button class="btn go" data-close>Ride on</button></div></div>`);
    if (bad) Snd.bad(); void o;
  }
  function applyFlow(f, C) {
    for (const d of f.d) { const T = C.tk[d.pi]; if (!T) continue; const from = T[d.k]; T[d.k] += d.n; S.tickNow.add(d.pi + ':' + d.k); S.tickLog.push({ pi: d.pi, k: d.k, from, to: T[d.k] }); }
    if (f.loot) { S.tickLog.push({ pi: 0, k: 'loot', from: C.loot, to: C.loot + f.loot }); C.loot += f.loot; S.tickNow.add('loot'); }
    if (S.tickLog.length > 60) S.tickLog.splice(0, S.tickLog.length - 60);
    renderRiders(); const js = $('#jStatus'); if (js && viewSide() === 'j' && full() && !GMODE()) js.replaceWith(jesseStatus());
    S.tickNow.clear(); tourHi();
  }
  function flowToast(t) { S.flowLog.push({ text: t, at: st() ? st().fx.seq : 0 }); if (S.flowLog.length > 60) S.flowLog.shift(); toast(t, 'flow'); }
  // "while you were away": what the others did since your last move, at the start of your turn
  function renderAway() {
    const g = st(), box = $('#away'); if (!g) return; if (GMODE()) return renderRecap();
    if (g.phase === 'play' && canAct() && !R.busy()) {
      if (S.awayFrom == null || S.awayFrom.gid !== g.gid) S.awayFrom = { gid: g.gid, seq: g.fx.seq };
      else if (g.fx.seq > S.awayFrom.seq) {
        const evs = g.fx.ev.filter(e => e.seq > S.awayFrom.seq && !S.mySeqs.has(e.seq));
        S.awayFrom.seq = g.fx.seq;
        let lines = []; try { lines = Help.away(evs, hv(), viewSide(), myPieces()); } catch (e) { lines = []; }
        S.away = lines.length ? lines : null;
      }
    }
    if (!S.away || g.phase !== 'play') { box.classList.add('hidden'); return; }
    box.innerHTML = `<h5>While you were away <button aria-label="Close the summary"${tipA('Close the summary', 'Hides “While you were away” until the others ride again.')}>✕</button></h5>${S.away.map(l => `<p>${esc(l)}</p>`).join('')}`;
    box.classList.remove('hidden'); box.querySelector('button').onclick = () => { S.away = null; box.classList.add('hidden'); };
  }


  // ---------- Gang v Gang explains itself (tell.js): how you stand, what a choice does to you, and a Why? on it ----------
  const TL = window.JJTell;
  // whose words these are: a gang's riders, or the posse. Null behind a curtain, so a hand-over never shows the last seat's
  function seat() {
    if (!GMODE() || !st() || rivalCurtainDue()) return null; const side = viewSide();
    if (side === 'l') return { side: 'l' }; if (side !== 'j') return null;
    const F = full(), mine = myRiders(); return F && F.secret && mine.length ? { side: 'j', mine } : null;
  }
  const seatKey = () => { const s = seat(); return s ? st().gid + s.side + (s.mine || []).join('') : null; };
  function whyBtn(fn, label) { const b = el('button', 'whyb', 'Why?'); b.dataset.sheet = 'no'; b.setAttribute('aria-label', label || 'Why?'); setTip(b, 'Why?', 'Says why this matters, one step at a time. Tap Why? again in the sheet, and again, until it ends at how you win.'); b.onclick = ev => { ev.stopPropagation(); Snd.tap(); fn(); }; return b; }
  const effHTML = l => `<div class="eff${l.good ? ' good' : l.bad ? ' bad' : ''}">${esc(l.t)}</div>`;
  function closeWhy() { if (S.why) { S.why.o.remove(); S.why = null; } }
  // the sheet: a choice's lines, each with its own Why?; or one small answer at a time, down to how you win
  function whyLines(title, groups) {
    const s = seat(), v = hv(); if (!s || !v) return; closeWhy();
    const o = overlay(`<div class="sheet whySheet"><h2>${esc(title)}</h2><div class="wb"></div><div class="ends"><button class="btn go" data-close>Got it</button></div></div>`), wb = o.querySelector('.wb'); S.why = { o, key: seatKey() };
    for (const g of groups) { if (!g.lines.length) continue; if (g.h) wb.appendChild(el('h3', '', esc(g.h))); for (const l of g.lines) { const r = el('div', 'wrow', effHTML(l)); if (l.why) r.appendChild(whyBtn(() => whyChain(l.why, l.t, v, s))); wb.appendChild(r); } }
  }
  function whyChain(why, said, v, s) {
    s = s || seat(); v = v || hv(); if (!s || !v) return; closeWhy();
    const C = (said ? [{ t: said }] : []).concat(TL.steps(v, s, why[0], why[1])); let n = Math.min(said ? 2 : 1, C.length);
    const o = overlay('<div class="sheet whySheet"><div class="wb"></div><div class="ends"><button class="btn ghost" data-close>Got it</button><button class="btn go" id="whyMore">Why?</button></div></div>'); S.why = { o, key: seatKey() };
    const draw = () => { o.querySelector('.wb').innerHTML = C.slice(0, n).map((x, i) => `<p class="${i === n - 1 ? 'now' : ''}">${x.q ? `<b>${esc(x.q)}</b>` : ''}${esc(x.t)}</p>`).join(''); const m = o.querySelector('#whyMore'); m.classList.toggle('hidden', n >= C.length); if (n < C.length) m.textContent = C[n].q; const sh = o.querySelector('.sheet'); sh.scrollTop = sh.scrollHeight; };
    o.querySelector('#whyMore').onclick = () => { n++; Snd.tap(); draw(); }; draw();
  }
  function renderPlace() {
    const box = $('#place'), s = seat(), p = s && st().phase === 'play' ? TL.place(hv(), s) : null; box.classList.toggle('hidden', !p); box.innerHTML = ''; if (!p) return;
    box.appendChild(el('div', 'pt', `<b>${esc(p.top)}</b><small>${esc(p.sub)}</small>`)); box.appendChild(whyBtn(() => whyChain(p.why), 'Why does this matter?'));
  }
  // the round just finished, at the start of your move: what changed for you and why. Worked out from this seat's view
  // each time, so nothing of the last seat's is kept across a hand-over
  function renderRecap() {
    const g = st(), box = $('#away'), s = seat(), key = s && seatKey() + ':' + g.slot; box.classList.add('hidden'); box.innerHTML = '';
    if (!s || !canAct() || S.recapOff === key) return;
    if (s.side === 'j' ? full().secret.moved.some((m, r) => m && s.mine.includes(r)) : localPieces().some(i => i > 0 && i < g.turn)) return;
    const r = TL.recap(hv(), s); if (!r || !r.lines.length) return;
    box.innerHTML = `<h5><span>${esc(r.head)}</span></h5>${r.lines.slice(0, 5).map(effHTML).join('')}`; const h = box.querySelector('h5');
    h.appendChild(whyBtn(() => whyLines(r.head, [{ lines: r.lines }]))); const x = el('button', '', '✕'); x.setAttribute('aria-label', 'Close'); setTip(x, 'Close', 'Hides what changed until the next round.'); x.onclick = () => { S.recapOff = key; renderRecap(); }; h.appendChild(x);
    box.classList.remove('hidden');
  }
  // what the ride being picked does: the lines on the box, and all of them behind its Why?
  function choiceTell(c, title, main, groups) {
    const ct = el('div', 'ct', `<span>${title}</span>`); ct.appendChild(whyBtn(() => whyLines('What this does', groups))); c.appendChild(ct);
    if (main.length) c.appendChild(el('div', 'effs', main.map(effHTML).join('')));
  }
  const headWhy = (html, fn) => { const h = el('div', 'bh why', `<span>${html}</span>`); h.appendChild(whyBtn(fn)); return h; };

  // ---------- the 💡 advice line: the most useful next move, and why, from what your seat can see ----------
  const coachOn = () => !Watch.on && store.get('jj:coach', true) !== false;
  function renderCoach() {
    const box = $('#coachLine'), g = st(), side = viewSide();
    if (!coachOn() || !g || !side || g.phase !== 'play' || !localPieces().some(i => (side === 'j') === (i === 0))) { box.classList.add('hidden'); return; }
    let a = null; try { a = modeAdvice() || (GMODE() ? GH.advice(hv(), side, { mine: myPieces(), riders: myRiders(), who: S.gsel && canAct() ? S.gsel.who : null })[0] : Help.advice(hv(), side, { mine: myPieces() })[0]); } catch (e) { console.error(e); a = null; }
    if (!a) { box.classList.add('hidden'); return; }
    if (box.dataset.text !== a.text) {
      box.innerHTML = `<button class="go2"${tipA('💡 Advice line', 'A good next move and why, with the numbers, from what your side can see. Tap it to fly there and open that ride.')}>💡 <span>${esc(a.text)}</span></button><button class="x" aria-label="Turn the advice line off"${tipA('Turn the advice line off', 'Hides the 💡 line. Turn it back on in the ☰ menu.')}>✕</button>`;
      box.dataset.text = a.text;
      box.querySelector('.x').onclick = () => { store.set('jj:coach', false); renderCoach(); toast('Advice line off. Turn it back on in the ☰ menu.'); };
    }
    box.dataset.k = a.k; box.classList.remove('hidden');
    box.querySelector('.go2').onclick = () => adviceGo(a);
  }
  // with Back trail or Double ride on, the 💡 line speaks about that mode's rides (FINDINGS #18: it kept naming a ride
  // the mode doesn't allow)
  function modeAdvice() {
    const g = st(); if (GMODE() || !g || g.turn !== 0 || !canAct() || viewSide() !== 'j') return null;
    const plan = S.plan && S.plan.key === turnKey() ? S.plan : null; if (!plan || (!plan.back && !plan.fresh)) return null;
    const o = jesseOptions(); if (!o.s0) return null;
    const first = plan.fresh && plan.legs.length ? plan.legs[0].tk : null, list = Help.rideOptions(Help.view(o.s0, 'j'), 0, { back: plan.back, first });
    const best = list.filter(x => !x.danger)[0] || list[0], how = x => `${Help.BY[x.tk === 'b' ? 'b' : x.mode]} to ${STOP[x.to].name}`, why = x => x.text.split(': ').slice(1).join(': ');
    if (plan.fresh && !plan.legs.length) return { k: 'mode', text: `Double ride on: pick your first ride. Walk first and then ride, or ride first and then walk.${best ? ` A good first ride: ${how(best)}.` : ''}`, to: best && best.to };
    if (!best) return { k: 'mode', text: plan.back ? 'Back trail on, but a lawman stands in each of the 3 nearest towns. Tap Back trail again to ride normally.' : 'No second ride fits. Tap Undo first ride to pick again.' };
    if (plan.back) return { k: 'mode', text: `Back trail on: take the secret trail to ${STOP[best.to].name} (${why(best)}). Tap Back trail again to ride normally.`, to: best.to };
    return { k: 'mode', text: `Second ride: ${how(best)} (${why(best)}).`, to: best.to };
  }
  // tap the line: light up the button it means, or fly to the stop and open that ride
  function adviceGo(a) {
    const g = st(); if (!g) return;
    if (a.target) { const b = document.querySelector(a.target); if (b) { b.classList.add('flashHi'); setTimeout(() => b.classList.remove('flashHi'), 1600); } }
    if (a.k === 'risk' && /use a Double ride/.test(a.text || '') && canAct()) { const d = document.querySelector('#freshBtn'); if (d && d.getAttribute('aria-disabled') !== 'true' && d.getAttribute('aria-pressed') !== 'true') { d.click(); return; } } // (L20) the hint named a button: its tap presses it
    if (!a.to) return;
    R.flyTo(a.to, 2.4);
    if (canAct()) {
      if (g.turn === 0 && GMODE()) { const d = gangDests().find(q => q.to === a.to); if (d) { S.choice = { to: a.to, modes: d.legs, from: gangFrom() }; refresh(); return; } }
      else if (g.turn === 0) { const o = jesseOptions(), d = o.dests.find(q => q.to === a.to); if (d) { S.choice = { to: a.to, modes: d.legs, from: o.s0.secret.pos }; refresh(); return; } }
      else { const d = lawDests(g.turn).find(q => q.to === a.to); if (d) { S.choice = { to: a.to, modes: d.legs }; refresh(); return; } }
    }
    setTimeout(() => { const xy = R._debug.stopXY(a.to); if (xy && st()) showCard({ stop: a.to }, xy[0], xy[1], true); }, 800);
  }

  // ---------- cards: hover (mouse) or tap (touch) a stop or a rider; a long press looks without acting ----------
  function cardFor(h) {
    const v = hv(); if (!v || !h) return null; const side = viewSide(), H = GMODE() ? GH : Help; if (h.piece != null) return H.pieceCard(v, h.piece, side, its());
    if (!h.stop) return null; const c = H.stopCard(v, h.stop, side, its()); if (!c) return c;
    // a lit stop: every way in, with its ticket (Andy, Dec 14: one stop, more than one way in)
    const d = litDests().find(q => q.to === h.stop), g = st();
    if (d) { const T = g.turn === 0 ? (GMODE() ? null : (S.plan && S.plan.bribe ? JJ.dryBribe(full(), S.plan.bribe) : full()).pieces[0].tickets) : g.pieces[g.turn].tickets;
      const cost = L => L.tk === 'w' ? 'free' : L.tk === 'b' ? `1 back trail${T ? ` (${T.b} left)` : ' each'}` : `1 ${Help.WORD[L.tk]} ticket${T ? ` (${T[L.tk]} left)` : ' each'}`;
      c.lines = [`Lit: you can ride here ${d.legs.length > 1 ? `${d.legs.length} ways` : 'one way'}: ${d.legs.map(L => `${(L.tk === 'b' ? 'back trail, ' : '') + ({ w: 'on foot', h: 'horse', s: 'stagecoach', t: 'train', r: 'riverboat' })[L.mode || L.tk]}${(L.mode || L.tk) === 'h' && L.via ? ' (2 trails)' : ''}: ${cost(L)}`).join(' · ')}.`].concat(c.lines); }
    return c;
  }
  function showCard(h, x, y, sticky, keep) {
    const box = $('#card'), c = cardFor(h); if (!c) { hideCard(); return; }
    const key = (h.piece != null ? 'p' + h.piece : 's' + h.stop) + (sticky ? '!' : '');
    if (key !== box.dataset.key || keep) {
      box.innerHTML = `<h4>${esc(c.title)}</h4><div class="sub">${esc(c.sub)}</div>${c.status ? `<div class="status ${c.status.level}">${esc(c.status.text)}</div>` : ''}${c.lines.filter(Boolean).map(l => `<p>${esc(l)}</p>`).join('')}${c.intent ? `<div class="intent"><b>Next move (likely):</b> ${esc(c.intent)}</div>` : ''}${sticky ? '<div class="tapx">Tap empty ground to close.</div>' : ''}`;
      box.dataset.key = key;
    }
    const W = $('#stage').clientWidth, Hh = $('#stage').clientHeight; box.classList.remove('hidden');
    x = x == null ? W / 2 : x; y = y == null ? Hh / 2 : y;
    const bw = box.offsetWidth, bh = box.offsetHeight; let L = x + 18; if (L + bw > W - 6) L = x - bw - 18; L = Math.max(6, Math.min(W - bw - 6, L));
    let T = y - bh / 2; T = Math.max(6, Math.min(Hh - bh - 6, T));
    box.style.left = Math.round(L) + 'px'; box.style.top = Math.round(T) + 'px';
    S.cardFor = h; S.cardSticky = !!sticky; S.cardPos = [x, y];
    const want = h.piece > 0 && h.piece < 100 ? its().filter(i => i.pi === h.piece && i.to) : null, was = JSON.stringify(S.intentShow || null);
    S.intentShow = want && want.length ? want : null;
    if (JSON.stringify(S.intentShow || null) !== was && !keep) refresh(true);
  }
  function hideCard() { const box = $('#card'); box.classList.add('hidden'); box.dataset.key = ''; S.cardSticky = false; S.cardFor = null; if (S.intentShow) { S.intentShow = null; if (R && st()) refresh(true); } }
  // a blocked action explains itself: its checklist, ✓ and ✗ with the numbers
  function whyToast(title, c) {
    const n = el('div', 'toast why', `<b>${esc(title)}</b>` + c.items.map(i => `<span class="${i.ok ? '' : 'no'}">${esc(i.text)}</span>`).join(''));
    toastPush(n, 4200, true);
  }

  // ---------- the ? sheet: every button on this screen, what it does, and why a greyed one can't be used ----------
  const visible = e => e.offsetWidth > 0 && e.offsetHeight > 0 && !e.closest('.hidden');
  function helpSheet() {
    hideTip(); hideNote();
    const groups = [[GMODE() ? 'The band\'s tricks' : 'Jesse\'s tricks', '#panel .tricks'], ['Your band', '#bandBox'], ['Your move', '#dock'], ['Riders', '#riders'], ['Top bar', '#hud'], ['Under the map', '#coachLine, #capBar'], ['Camera', '#camBar'], ['The tour', '#coach']];
    const seen = new Set(); let html = '';
    for (const [name, sel] of groups) {
      const rows = [];
      for (const root of document.querySelectorAll(sel)) for (const e of root.querySelectorAll('[data-tip]')) {
        if (e.dataset.sheet === 'no' || !visible(e)) continue;
        const k = e.dataset.tipT + '|' + e.dataset.tip; if (seen.has(k)) continue; seen.add(k);
        // (pictures, fault 12) short first: the title and the note's first sentence; the rest opens on a tap
        const full2 = e.dataset.tip || '', m2 = full2.match(/^(.{20,110}?[.:!?])\s+(\S.*)$/s), cut = !m2 && full2.length > 125 ? full2.lastIndexOf(' ', 105) : -1, first = m2 ? m2[1] : cut > 0 ? full2.slice(0, cut) + ' …' : full2, rest = m2 ? m2[2] : cut > 0 ? '… ' + full2.slice(cut + 1) : '', why2 = e.dataset.why ? `<span class="why">✗ Not now: ${esc(e.dataset.why)}</span>` : '';
        rows.push(rest ? `<details class="hrow${e.dataset.why ? ' off' : ''}"><summary><b>${esc(e.dataset.tipT)}</b><span>${esc(first)}</span>${why2}<i class="more">more ▾</i></summary><span class="rest">${esc(rest)}</span></details>` : `<div class="hrow${e.dataset.why ? ' off' : ''}"><b>${esc(e.dataset.tipT)}</b><span>${esc(first)}</span>${why2}</div>`);
      }
      if (rows.length) html += `<h3>${name}</h3>${rows.join('')}`;
    }
    const o = overlay(`<div class="sheet helpSheet"><h2>What each button does</h2><p class="note">${matchMedia('(hover: hover)').matches ? 'Hover any button for this note.' : 'Press and hold any button for this note.'} A greyed button says why it can't be used now. Tap a line for the rest of it.</p>${html || '<p>Nothing to explain on this screen yet.</p>'}<div class="ends"><button class="btn ghost" id="hsRules">How to play</button><button class="btn go" data-close>Got it</button></div></div>`);
    o.querySelector('#hsRules').onclick = () => { closeOverlay(o); rules(); };
  }

  // ---------- Jesse's tricks: a one-time note the first time each is in reach in a chase (taps go through it) ----------
  const NOTE = { el: null, t: null, at: 0 }, noteLog = t => { const L = S.noteLog = S.noteLog || []; L.push(t); if (L.length > 30) L.shift(); }; // the log is for tests
  function hideNote(why) { if (!NOTE.el) return; noteLog('hide ' + NOTE.el.dataset.id + ' ' + (why || '')); clearTimeout(NOTE.t); const n = NOTE.el; NOTE.el = null; document.querySelectorAll('.noteHi').forEach(e => e.classList.remove('noteHi')); n.classList.remove('on'); setTimeout(() => n.remove(), 300); setTimeout(trickNote, 700); }
  document.addEventListener('pointerdown', () => { if (NOTE.el && Date.now() - NOTE.at > 500) hideNote('tap'); }, true);
  // (Andy, Dec 20: "way too much reading") each note shows once on this device, not once a game
  const notesSeen = gid => { const v = store.get('jj:tricks', null); return v && Array.isArray(v.list) ? v.list : []; };
  const markNotes = (gid, ids) => store.set('jj:tricks', { gid, list: [...new Set(notesSeen(gid).concat(ids))] });
  function trickNote() {
    const g = st(); if (!g || NOTE.el || !tourDone(tourSide()) || g.turn !== 0 || !canAct() || (R && R.busy()) || S.tour || $('#overlayRoot').children.length || TIP.held) return;
    let list; if (GMODE()) return; // Gang v Gang says these at the choice itself (tell.js)
    if (S.choice) return; // never over the ride confirm (Dec 19: a note scrolled the dock and cut off the confirm's top)
    { const o = jesseOptions(); if (!o.s0) return; list = Help.trickNotes(Help.view(o.s0, 'j')); }
    const done = notesSeen(g.gid), n = list.find(x => !done.includes(x.id));
    const a = n && [...document.querySelectorAll(n.anchor)].find(visible); if (!a) return;
    markNotes(g.gid, [n.id]);
    try { a.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* */ }
    const box = el('div', 'trickNote', `<b>${GMODE() ? 'Good to know' : 'New trick'}</b><span>${esc(n.text)}</span><small>Tap anywhere to close · ? at the top explains every button</small>`);
    noteLog('show ' + n.id);
    box.dataset.id = n.id; document.body.appendChild(box); NOTE.el = box; NOTE.at = Date.now(); a.classList.add('noteHi');
    const r = a.getBoundingClientRect(), W = innerWidth, bw = box.offsetWidth, bh = box.offsetHeight;
    let top = r.top - bh - 12, below = false; if (top < 56) { top = r.bottom + 12; below = true; }
    const left = Math.max(6, Math.min(W - bw - 6, r.left + r.width / 2 - bw / 2));
    Object.assign(box.style, { left: Math.round(left) + 'px', top: Math.round(Math.min(top, innerHeight - bh - 6)) + 'px' }); box.classList.toggle('below', below);
    box.style.setProperty('--ax', Math.round(Math.max(16, Math.min(bw - 16, r.left + r.width / 2 - left))) + 'px');
    requestAnimationFrame(() => box.classList.add('on'));
    NOTE.t = setTimeout(() => hideNote('time'), window.JJ_NOTE_MS || 9000);
  }

  // ---------- the guided first game: coach cards on the real board (help.js TOUR) ----------
  const tourSide = () => (GMODE() ? 'g' : '') + (viewSide() || 'j'); // Gang v Gang has its own tour on each side ('gj', 'gl')
  const tourDone = side => { const t = store.get('jj:tour', null); return t === 'done' || !!(t && typeof t === 'object' && t[side]); };
  function markTour(side, all) { const t = store.get('jj:tour', null), o = t && typeof t === 'object' ? t : {}; if (all) { for (const k of GMODE() ? ['gj', 'gl'] : ['j', 'l']) o[k] = 'done'; } else o[side] = 'done'; store.set('jj:tour', o); }
  function maybeTour() {
    const g = st(), side = viewSide(); if (!g || GMODE() || S.tour || !side || g.phase !== 'play' || tourDone(tourSide())) return; // Gang v Gang explains itself (tell.js): its tour waits in the ☰ menu
    if (!canAct() || $('#overlayRoot').children.length) return;
    const key = g.gid + ':' + side; if (S.tourAsked === key) return; S.tourAsked = key;
    setTimeout(() => { if (st() && !S.tour && canAct() && viewSide() === side && !tourDone(tourSide())) startTour(side); }, 700);
  }
  function startTour(side) {if (Watch.on) return; 
    const g = st(); side = side || viewSide(); if (!g || !side) return;
    hideCard(); S.tour = { i: 0, side: (GMODE() ? 'g' : '') + side, steps: GMODE() ? GH.tourFor(side) : Help.tourFor(side, { marks: cloudOn() }) }; renderTour();
  }
  function endTour(all) { const t = S.tour; S.tour = null; if (t) markTour(t.side, all); $('#side').scrollTop = 0; clearInterval(S.spotT); $('#coach').classList.add('hidden'); $('#coach').innerHTML = ''; $('#coachSpot').classList.add('hidden'); tourHi(); setTimeout(trickNote, 900); }
  function renderTour() {
    const t = S.tour; if (!t) return; const T = t.steps, step = T[t.i], box = $('#coach'), last = t.i === T.length - 1;
    box.innerHTML = `<p><b class="tt">${esc(step.title)}.</b> ${step.text.replace('<b>Try it now.</b>', '<b class="tryit">Try it now.</b>')}</p><div class="cb"><em>${t.i + 1}/${T.length}</em><button class="sk" data-skip${tipA('Skip tour', 'Ends the tour for Jesse and the posse. Replay it any time from ☰ or How to play.')}>Skip tour</button><span class="dots">${T.map((_, i) => `<i class="${i === t.i ? 'on' : ''}"></i>`).join('')}</span><button class="btn small" data-back${t.i ? '' : ' aria-disabled="true"'} aria-label="Back"${tipA('Back', 'The step before.', t.i ? null : 'This is the first step')}>◂</button><button class="btn small go" data-next${tipA(last ? 'Done' : 'Next', last ? 'Ends the tour. The 💡 line keeps suggesting moves.' : 'The next step of the tour.')}>${last ? 'Done ✓' : 'Next ▸'}</button></div>`;
    box.dataset.step = step.id; box.dataset.side = t.side; box.classList.remove('hidden');
    if (step.id === 'tricks' && st()) markNotes(st().gid, ['back', 'fresh']); // the tour just taught them
    if (step.id === 'band' && st()) markNotes(st().gid, ['band']);
    t.armed = step.wait === 'act' && canAct(); t.mark = S.mySeqs.size; t.scrolled = false;
    const g = st();
    if (step.fly === 'me') { const F = full(); if (F && F.secret) R.flyTo(F.secret.pos, 2.2); }
    if (step.fly === 'cloud' && g) R.home();
    if ((step.fly === 'job' || step.fly === 'safe' || step.fly === 'exit') && g) { const id = spotStop(); if (id) { R.flyTo(id, 1.8); t.flyUntil = Date.now() + 1200; } }
    clearInterval(S.spotT); if (step.fly) S.spotT = setInterval(() => { placeSpot(); placeCoach(); }, 200);
    box.querySelector('[data-skip]').onclick = () => { endTour(true); toast('Tour skipped. Replay it from the ☰ menu or How to play.'); };
    box.querySelector('[data-back]').onclick = () => { if (t.i > 0) { t.i--; renderTour(); } };
    box.querySelector('[data-next]').onclick = () => { if (last) { endTour(false); toast('Tour done. The 💡 line keeps suggesting moves.'); } else { t.i++; renderTour(); } };
    tourHi();
  }
  // the stop the step is about: a glowing ring on the board (Jesse's own stop, or the middle of the stops he could be on)
  function spotStop() {
    const t = S.tour, g = st(); if (!t || !g) return null; const step = t.steps[t.i];
    if (step.fly === 'me') { const F = full(); return F && F.secret ? F.secret.pos : null; }
    if (GMODE() && step.fly) { // Gang v Gang: the nearest open job, your nearest safehouse, the nearest exit
      const F = full(), from = F && F.secret && S.gsel ? S.gsel.at : (g.pieces[1] && g.pieces[1].pos); if (!from) return null;
      const near = list => list.slice().sort((a, b) => JJ.D[from][a] - JJ.D[from][b])[0];
      if (step.fly === 'job') return near(g.jobs.filter(j => !j.robbed).map(j => j.stop));
      if (step.fly === 'safe') return F && F.secret ? near(F.secret.safe) : null;
      if (step.fly === 'exit') return near(JG.DESTS.flatMap(k => JG.EXITS[k].stops));
      return null;
    }
    if (step.fly === 'cloud') { const P = JJ.possible(JJ.strip(g)); if (!P.size) return null; let x = 0, y = 0; for (const [k, w] of P) { x += STOP[k].x * w; y += STOP[k].y * w; } let b = null, bd = 1e9; for (const [k] of P) { const d = Math.hypot(STOP[k].x - x, STOP[k].y - y); if (d < bd) { bd = d; b = k; } } return b; }
    return null;
  }
  function placeSpot() {
    const sp = $('#coachSpot'), id = spotStop(), xy = id && R._debug.stopXY(id);
    if (!xy) { sp.classList.add('hidden'); return; }
    sp.style.left = Math.round(xy[0]) + 'px'; sp.style.top = Math.round(xy[1]) + 'px'; sp.classList.remove('hidden');
  }
  // the coach card sits at the top of the board, or at the bottom when that would cover its own target (or the ring)
  function placeCoach() {
    const box = $('#coach'); if (box.classList.contains('hidden')) return;
    const tgt = document.querySelector('.coachHi'), sp = $('#coachSpot');
    // (Dec 19) while the board flies to the step's stop the ring sweeps across the screen: it doesn't count until it lands,
    // so the card never jumps back over its own target for a moment
    const flying = S.tour && S.tour.flyUntil && Date.now() < S.tour.flyUntil;
    const hits = () => { const b = box.getBoundingClientRect(), over = r => r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom; return (tgt && over(tgt.getBoundingClientRect())) || (!flying && !sp.classList.contains('hidden') && over(sp.getBoundingClientRect())); };
    box.classList.remove('bottom', 'top'); box.scrollTop = 0;
    const act = S.tour && S.tour.steps[S.tour.i] && S.tour.steps[S.tour.i].wait === 'act';
    if (innerWidth <= 640) { if (act || hits()) { box.classList.add('top'); if (hits()) box.classList.remove('top'); } return; } // a phone: over the dock, or the top when that hides the target
    if (hits()) box.classList.add('bottom');
  }
  // the step's target glows (the dock re-renders often, so this runs after every render)
  function tourHi() {
    document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    const t = S.tour; if (!t) return; const step = t.steps[t.i];
    if (step.wait === 'act' && t.armed && S.mySeqs.size > t.mark) { t.armed = false; if (t.i < t.steps.length - 1) { t.i++; return renderTour(); } }
    placeSpot();
    const e = [...document.querySelectorAll(step.target)].find(x => x.offsetWidth > 0 && !x.classList.contains('hidden'));
    if (e) { e.classList.add('coachHi'); if (!t.scrolled) { t.scrolled = true; try { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (err) { /* */ } } }
    placeCoach();
  }

  // ---------- the curtain (one device, Jesse and the posse both people) ----------
  function curtain(rival) {
    closeWhy(); if (GMODE()) { $('#place').classList.add('hidden'); $('#away').classList.add('hidden'); }
    if (document.querySelector('.overlay.curtain')) return;
    if (rival) { // rival gangs on one device: hand over between the two gangs
      const a = gangActor(), k = gangOfP(a), o = overlay(`<div class="sheet"><h2>${esc(JG.RIVALS[k].name)}'s turn</h2><p>Pass the device to <b>${esc(a.name)}</b>. ${esc(JG.RIVALS[1 - k].name)}, look away: your rivals' riders are secret from you, as yours are from them.</p><div class="ends" style="justify-content:center"><button class="btn go" id="cOK">I'm ${esc(a.name)}: show me</button></div></div>`, true);
      // (Dec 19) the gang that just rode may still be on the board (its last ride playing, its stash toast): finish that
      // behind the curtain and clear its messages first, so the next gang never sees the other gang's riders or words
      const show = () => { toastClear(); S.vGang = k; S.curtainOK = 'j'; S.gsel = null; S.gplan = null; S.vCache = null; closeOverlay(o); Snd.turn(); refresh(); R.home(); scheduleBot(); };
      o.classList.add('curtain'); o.querySelector('#cOK').onclick = () => { if (o.dataset.going) return; o.dataset.going = '1'; toastClear(); if (!R.busy()) return show(); R.skip(true); const t0 = Date.now(), wait = () => (!R.busy() || Date.now() - t0 > 2000 ? show() : setTimeout(wait, 40)); wait(); }; return;
    }
    const w = wantSide(), G2 = GMODE();
    const who = st().players.filter(p => p.side === w && !p.bot).map(p => p.name).join(' and ');
    const o = overlay(`<div class="sheet"><h2>${w === 'j' ? (G2 ? 'The gang\'s turn' : 'Jesse\'s turn') : 'The posse\'s turn'}</h2><p>Pass the device to <b>${esc(who)}</b>.${w === 'j' ? ' Posse, look away!' : ''}</p><div class="ends" style="justify-content:center"><button class="btn go" id="cOK">${w === 'j' ? (G2 ? 'We\'re the gang: show us' : 'I\'m Jesse: show me') : 'We\'re the posse: show us'}</button></div></div>`, true);
    o.classList.add('curtain');
    o.querySelector('#cOK').onclick = () => { S.curtainOK = w; closeOverlay(o); Snd.turn(); refresh(); R.home(); scheduleBot(); };
  }

  // ---------- wanted poster ----------
  function poster(e) {
    if (e.kind === 'gang') { // Gang v Gang: riders seen, never named
      const n = e.shown.length, p2 = el('div', 'poster gangp', `<h4>SEEN</h4><div class="face"><svg viewBox="0 0 90 96" width="90" height="96"><rect width="90" height="96" fill="#7a5a3e"/><path d="M18 40 h54 v6 h-54z M30 18 h30 v24 h-30z" fill="#1d1418"/><circle cx="45" cy="56" r="17" fill="#4a3a30"/><text x="45" y="64" font-size="26" text-anchor="middle" fill="#ecdcae" font-family="Georgia">?</text><path d="M14 96 q31 -26 62 0z" fill="#1d1418"/></svg></div><p>${n === 1 ? 'ONE OF THE GANG' : n + ' OF THE GANG'}</p><small>Seen at ${esc(e.shown.map(x => STOP[x].name).join(', '))}, round ${e.slot}. Nobody can say who.</small>`);
      document.body.appendChild(p2); requestAnimationFrame(() => p2.classList.add('on')); setTimeout(() => { p2.classList.remove('on'); setTimeout(() => p2.remove(), 500); }, 1900 * (window.JJ_TEST_SPEED || 1)); return;
    }
    const p = el('div', 'poster', `<h4>WANTED</h4><div class="face"><svg viewBox="0 0 90 96" width="90" height="96"><rect width="90" height="96" fill="#7a5a3e"/><path d="M18 40 h54 v6 h-54z M30 18 h30 v24 h-30z" fill="#1d1418"/><circle cx="45" cy="56" r="17" fill="#d8b08a"/><path d="M28 62 q17 18 34 0 v14 h-34z" fill="#8a1f1f"/><path d="M14 96 q31 -26 62 0z" fill="#1d1418"/></svg></div><p>JESSE JAMES</p><small>Seen at ${esc(STOP[e.shown].name)}, round ${e.slot}</small>`);
    document.body.appendChild(p); requestAnimationFrame(() => p.classList.add('on'));
    setTimeout(() => { p.classList.remove('on'); setTimeout(() => p.remove(), 500); }, 1900 * (window.JJ_TEST_SPEED || 1));
  }

  // ---------- pause, save, menu ----------
  const Saves_ = Saves;
  Saves.whoMoves = d => { const g = d.game; if (!g || g.phase === 'over') return []; if (g.mode === 'gang' && (g.turn === 0 || g.phase !== 'play')) return g.players.filter(p => p.side === 'j' && !p.bot && p.cid).map(p => p.cid); const pi = g.phase === 'hide' || g.phase === 'judge' ? 0 : g.turn; const p = g.players.find(q => q.pieces.includes(pi)); return p && !p.bot && p.cid ? [p.cid] : []; };
  const cont = Saves.mountContinue(document.querySelector('#title .case'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.tabs [data-mode=online]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  function pause() {
    const g = st(); if (!g || g.phase === 'over') return;
    if (S.mode === 'online') { S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); R.freeze(true); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your chase is saved on this device. Leave now and pick it up later from Continue on the start screen.', resume: () => { S.paused = false; R.freeze(false); scheduleBot(); refresh(); }, quit: () => { S.paused = false; R.freeze(false); S.game = null; showTitle(); }, quitLabel: 'Save and quit' });
  }
  function onlinePause(doc) {
    if (!doc.paused || !doc.game || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); R && R.freeze(false); if (doc.game && doc.game.phase !== 'over') toast('Back to the chase.'); scheduleBot(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT); R && R.freeze(true);
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the chase' : 'Paused by ' + doc.paused.by, text: 'Nobody can ride until someone presses Resume. You can leave and come back later: the chase waits in the room, and it shows under Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => { S.pauseShown = false; R && R.freeze(false); const room = S.room; if (room) room.stop(); S.room = null; S.game = null; S.doc = null; S.mode = null; showTitle(); }, quitLabel: 'Leave for now' });
  }
  function menu() {
    const on = S.mode === 'online';
    const n = S.game && viewSide() ? (GMODE() ? GH : Help).tourFor(viewSide()).length : 9;
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide">` +
      `<button id="mHelp"${tipA('? What each button does', 'Lists every button on your screen and what it does.')}>? What each button does <small>(every button on your screen, explained)</small></button>` +
      `<button id="mRules"${tipA('How to play', 'The rules in short, and the help on the board.')}>How to play</button>` +
      `<button id="mTour"${tipA('Guided tour', `${n} short steps on the real board, for the side you are playing.`)}>▶ Guided tour <small>(${n} short steps on the real board)</small></button>` +
      `<button id="mCoach" aria-pressed="${coachOn()}"${tipA('💡 Advice line', 'A hint under the map: what to do next, and why. Tap to turn it on or off.')}>💡 Advice line: ${coachOn() ? 'on' : 'off'} <small>(a hint under the map: what to do next, and why)</small></button>` +
      `<button id="mCloud" aria-pressed="${cloudOn()}"${tipA('Show where they could be', 'Easier: red marks on the map for every stop the outlaws could be on. Off: only the count in the riders strip.')}>Map marks: ${cloudOn() ? 'on (easier)' : 'off'} <small>(red marks where the outlaws could be)</small></button>` +
      `<button id="mSound"${tipA('Sound', 'Hoofbeats, whistles and coach sounds.')}>${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button>` +
      `<button id="mFast" aria-pressed="${fastBots()}"${tipA('Fast bots', 'Other riders\' moves play quicker. Off: you see each rider picked, the route, then the ride.')}>Fast bots: ${fastBots() ? 'on' : 'off'} <small>(other riders' moves play quicker)</small></button>` +
      `<button id="mPause"${tipA('Pause', 'Stops the chase and saves it.')}>Pause <small>(stops the chase; it is saved)</small></button>` +
      `<button id="mLeave"${tipA(on ? 'Leave for now' : 'Save and quit', on ? 'Back to the start screen. The chase waits in the room; rejoin from Continue.' : 'Back to the start screen. Pick the chase up from Continue.')}>${on ? 'Leave for now' : 'Save and quit'} <small>(pick it up later from Continue)</small></button>` +
      `<button id="mEnd"${tipA(on ? 'Leave for good' : 'End this game', on ? 'Takes this chase off your Continue list. The others can keep playing.' : 'Throws this saved chase away.')}>${on ? 'Leave for good' : 'End this game'} <small>(${on ? 'off your Continue list' : 'the saved chase is thrown away'})</small></button>` +
      `</div><div class="ends"><button class="btn ghost" data-close${tipA('Back', 'Closes the menu and goes back to the chase.')}>Back</button></div></div>`);
    o.querySelector('#mHelp').onclick = () => { closeOverlay(o); helpSheet(); };
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mTour').onclick = () => { closeOverlay(o); if (S.game && viewSide()) startTour(); else toast('The tour plays on your own screen: wait for your side\'s turn.'); };
    o.querySelector('#mCoach').onclick = () => { store.set('jj:coach', !coachOn()); closeOverlay(o); renderCoach(); toast(coachOn() ? 'Advice line on.' : 'Advice line off.'); };
    o.querySelector('#mCloud').onclick = () => { store.set('jj:cloud', !cloudOn()); closeOverlay(o); $('#cloudPick').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.c === 'on') === cloudOn())); refresh(); toast(cloudOn() ? 'Map marks on: red marks show where the outlaws could be.' : 'Map marks off: the riders strip still counts the stops.'); };
    o.querySelector('#mFast').onclick = () => { store.set('jj:fast', !fastBots()); closeOverlay(o); toast(fastBots() ? 'Fast bots on: other riders\' moves play quicker.' : 'Fast bots off: you\'ll see each rider picked, the route, then the ride.'); };
    o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); };
    o.querySelector('#mLeave').onclick = () => { closeOverlay(o); if (S.mode === 'local') { saveLocal(); Saves.flush(); toast('Saved. Pick it up from Continue.'); } clearTimeout(S.botT); if (S.room) { S.room.stop(); S.room = null; } S.game = null; S.mode = null; showTitle(); };
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); confirmSheet(on ? 'Leave this chase for good?' : 'End this chase?', on ? 'It comes off your Continue list. The others can keep playing.' : 'Your saved game is thrown away.', on ? 'Leave' : 'End it', () => { if (S.room) { Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; } else Saves.clearLocal(); S.game = null; S.mode = null; showTitle(); }); };
  }

  // ---------- the end ----------
  function gameOver() {
    const g = st(); if (!g) return; report(g);
    closeOverlay(); // the end sheet replaces whatever card was still open
    if (GMODE()) return gangOver(g);
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const v = JJ.verify(g), mineSides = new Set(localPieces().map(i => (i === 0 ? 'j' : 'l')));
    const won = mineSides.has(g.winner === 'jesse' ? 'j' : 'l'), oneSide = mineSides.size === 1;
    const title = oneSide ? (won ? (g.winner === 'jesse' ? 'You got away!' : 'You caught him!') : (g.winner === 'jesse' ? 'He got away' : 'Caught!')) : g.winner === 'jesse' ? 'Jesse got away!' : 'The posse wins!';
    if (oneSide) (won ? Snd.win : Snd.lose)(); else Snd.win();
    const bots = g.players.filter(p => p.bot && JJ.PERSONAS[p.persona]);
    const path = g.reveal ? g.reveal.path.map(p => p.pos).join(' → ') : '';
    const carried = g.carried != null ? g.carried : g.loot, spent = g.reveal && g.reveal.spent || 0, rk = g.winner === 'jesse' ? JJ.rankOf(carried) : null;
    const ladder = rk ? `<ul class="rankLadder">${JJ.RANKS.map(r => `<li class="${r.id === rk.id ? 'on' : ''}">${r.id === rk.id ? '★ ' : ''}${esc(r.name)} <small>(${r.min === 0 ? '0–1' : r.min === 6 ? '6 or more' : r.min + '–' + (r.min + 1)} bags)</small></li>`).join('')}</ul>` : '';
    const posseSide = mineSides.has('l') && !mineSides.has('j');
    const lootLine = rk ? `<span class="rankBadge" id="rankBadge">${esc(rk.name)}</span><div class="rankBag"><span>💰 ${posseSide ? 'He got away with' : 'Carried away:'} ${carried} bag${carried === 1 ? '' : 's'}</span><span>Robbed: ${g.loot}</span>${spent ? `<span>Spent on bribes: ${spent}</span>` : ''}</div><p style="margin:2px 0">${esc(rk.blurb)}</p>${ladder}`
      : `<div class="rankBag"><span>Robbed: ${g.loot} bag${g.loot === 1 ? '' : 's'}</span>${spent ? `<span>Spent on bribes: ${spent}</span>` : ''}<span>${posseSide ? 'Taken back from him' : 'Lost when caught'}: ${carried}</span></div>`;
    const you = mineSides.has('j') && oneSide, why = g.winner === 'posse' ? lossWhy(g, you) : null;
    const bribes = (g.reveal && g.reveal.bribes || []).map(b => `round ${b.slot}: ${JJ.BRIBES[b.kind].short} at ${STOP[b.at].name} (${b.cost} bag${b.cost > 1 ? 's' : ''})`);
    const o = overlay(`<div class="sheet" id="overSheet"><h2>${esc(title)}</h2><p>${esc(you && why ? why.what : g.reason)}</p>${why ? `<p class="luck" style="border:2px solid #c9a24a;border-radius:10px;padding:6px 10px;background:#fbf1d6">💡 ${esc(why.tip)}</p>` : ''}${lootLine}${bribes.length ? `<p style="font-size:14px"><b>${you ? 'Your' : 'His'} bribes:</b> ${esc(bribes.join('; '))}.</p>` : ''}<p>${v.ok ? `${you ? 'Your' : 'His'} sealed travel log was opened and checked: every ride was honest. ✓` : `${you ? 'Your' : 'His'} sealed travel log did not check out (` + esc(v.why) + ').'}</p><p class="note" id="pathsNote">🗺 <b>Look at the map:</b> every rider's whole path is drawn. Jesse's in dark red with the round numbers, each lawman's in his own colour from the little square where he started.</p><details><summary>${you ? "Your" : "His"} whole trail</summary><p style="font-size:13px">${esc(path)}</p></details>${bots.length ? `<h3>Who you rode with and against</h3><ul>${bots.map(p => `<li><b>${esc(p.side === 'j' ? 'Jesse James' : p.name)}</b> was the <b>${JJ.PERSONAS[p.persona].name}</b>: ${esc(JJ.PERSONAS[p.persona].blurb)}</li>`).join('')}</ul>` : ''}<div class="ends" id="goEnds"></div></div>`);
    const ends = o.querySelector('#goEnds'), add = (t, fn, go) => { const b = el('button', 'btn ' + (go ? 'go' : 'ghost'), esc(t)); b.onclick = fn; ends.appendChild(b); };
    add('Look at the map', () => closeOverlay(o));
    if (S.mode === 'local') { add('Back to the start', () => { closeOverlay(); S.game = null; S.mode = null; showTitle(); }); add('Ride again', () => { closeOverlay(); startLocal(S.setup, true); }, true); }
    else {
      if (S.doc && S.doc.host === ME) add('New chase in this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.paused = null; }); }, true);
      add('Leave room', () => { closeOverlay(); S.room.stop(); S.room = null; S.game = null; S.mode = null; showTitle(); });
    }
  }
  // why the posse won, in plain words, with one tip (FINDINGS #8): second person when it's your own Jesse
  function lossWhy(g, you) {
    const at = g.reveal ? STOP[g.reveal.pos].name : '', last = g.log[g.log.length - 1] || {}, prev = g.log[g.log.length - 2] || {}, c = [...g.fx.ev].reverse().find(e => e.kind === 'caught');
    const J = you ? 'you' : 'Jesse', Jc = you ? 'You' : 'Jesse', your = you ? 'your' : 'his', lw = c ? g.pieces[c.piece].name : 'A lawman';
    if (g.how === 'ambush') { const a = last.amb || {}; return { what: `Officers sprang a trap at the bank in ${at} in round ${last.slot}: ${a.n || 1} hidden officer${a.n > 1 ? 's were' : ' was'} waiting, so ${JJ.caughtFrom(a.n || 1)}–6 caught ${J}, and the die came up ${a.roll}. ${Jc} rode alone, so the trap's one catch was ${you ? 'you' : 'him'}.`, tip: 'Only hidden officers catch a robber, and each trap springs once. The posse hides them in the banks it thinks you will come for: rob a bank far from where they last saw you, and watch the 🕵 count of officers still waiting.' }; }
    if (g.how === 'trapped') return { what: `${Jc} ${you ? 'were' : 'was'} boxed in at ${at} in round ${g.slot}: every ride from there was blocked by a lawman.`, tip: 'Keep a back trail or a double ride for a tight spot, and stay away from stops with only one or two trails out.' };
    const seen = last.shown || last.rob ? last : prev.shown || prev.rob ? prev : null;
    const what = `${lw} rode onto ${your} stop at ${at} in round ${g.slot}.`;
    if (seen && seen.shown) return { what: `${what} ${Jc} showed ${you ? 'yourself' : 'himself'} at ${STOP[seen.shown].name} in round ${seen.slot}, so the posse knew where to ride.`, tip: 'Before a show-yourself round (gold squares in the log), end your ride where no lawman can reach you next move. The 💡 line and Best rides mark the safe ones.' };
    if (seen && seen.rob) return { what: `${what} The robbery at ${STOP[seen.rob].name} in round ${seen.slot} told the posse where ${J} ${you ? 'were' : 'was'}, and ${your} rides after it showed their direction.`, tip: 'After a robbery your next ride shows its direction: a back trail hides it, and a double ride takes you further.' };
    if (last.dir != null) return { what: `${what} ${you ? 'Your' : 'His'} last ride showed the posse its direction (${JJ.DIRS[last.dir]}).`, tip: 'When the posse knows your horse, change it at stables (or leave it): then your rides stop showing a direction.' };
    return { what: `${what} The posse worked out the stops ${J} could be on and guessed right.`, tip: 'Pick rides marked "safe" in Best rides (no lawman can reach them next move), and use back trails to leave no clue at all.' };
  }
  // Gang v Gang: the result, ranked; each rider's fate; the safehouses and the sealed trail opened and checked
  function gangOver(g) {
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const v = JG.verify(g), Rz = g.result, rv = g.reveal, mineSides = new Set(localPieces().map(i => (i === 0 ? 'j' : 'l')));
    const gangWon = g.winner === 'gang', RVo = Rz.rivals, myG = viewGang(), oneSide = mineSides.size === 1;
    const won = RVo && gangWon && mineSides.has('j') && !mineSides.has('l') && myG != null ? (RVo.top < 0 || RVo.top === myG) : mineSides.has(gangWon ? 'j' : 'l');
    if (oneSide) (won ? Snd.win : Snd.lose)(); else Snd.win();
    const rank = Rz.rank ? JG.RANKS.find(x => x.id === Rz.rank) : null, tier0 = JG.TIERS[Rz.tier];
    // (first-player L14) rode the gangs and lost: the sheet says so, and what was kept, where it cheered for the law
    const lostAsGang = !gangWon && oneSide && mineSides.has('j'), nC = 6 - Rz.away.length;
    const tier = lostAsGang ? { title: Rz.away.length ? `The law wins: ${nC} of 6 caught` : 'Caught, all six', line: `${Rz.away.length ? `${Rz.away.length} of your riders got out, but ${RVo ? 'neither leader did' : 'not enough of them'}.` : 'Every rider was caught.'} ${JG.money(Rz.stash)} stayed in the stash; ${JG.money(Rz.lost)} was lost with the riders caught. For the law this is "${tier0.title}"${Rz.tier === 'sweep' ? ', its best result' : ''}.` } : tier0;
    const title = gangWon && RVo ? (RVo.top < 0 ? 'A dead heat!' : `${JG.RIVALS[RVo.top].name} wins!`) : gangWon ? rank.title : tier.title;
    const badge = gangWon && RVo ? `The gangs beat the law · ${RVo.top < 0 ? 'level on money' : `richest: ${JG.RIVALS[RVo.top].name}, ${JG.money(RVo.money[RVo.top])} to ${JG.money(RVo.money[1 - RVo.top])}`}` : gangWon ? `The gang wins · ${rank.title}` : lostAsGang ? 'The law wins · you rode the gangs' : `The law wins · ${['sweep', 'jesse', 'gang'].indexOf(Rz.tier) === 0 ? 'the best result' : Rz.tier === 'jesse' ? 'second best' : Rz.tier === 'leaders' ? 'both leaders held' : 'third best'}`;
    const fate = r => { const G0 = JG.GANG[r], gg = g.gang[r]; if (rv.away[r]) return `<li><span class="dot" style="background:${G0.color}"></span><span><b>${esc(G0.name)}</b> got away to ${esc(JG.EXITS[rv.dest[r]].name)}${rv.carry[r] ? ` with ${JG.money(rv.carry[r])}` : ''}.</span></li>`; const c = g.captures.find(x => x.who.includes(r)); return `<li><span class="dot" style="background:${G0.color}"></span><span><b>${esc(G0.name)}</b> ${c && c.how === 'prison' ? `was still in the ${esc(STOP[c.at].name)} jail at the end: caught` : c && c.how === 'end' ? `was still on the map at the end (${esc(STOP[c.at].name)}): caught` : `caught in round ${GH.caughtRound(gg)} at ${esc(STOP[gg.caughtAt].name)}${c && c.by ? ` by ${esc(g.pieces[c.by].short)}` : ''}`}.</span></li>`; };
    const bots = g.players.filter(p => p.bot && p.side === 'l' && JJ.PERSONAS[p.persona]), gb = g.gang.map((x, r) => [x, r]).filter(([x]) => x.persona && JG.GPERS[x.persona]);
    const o = overlay(`<div class="sheet"><span class="tierBadge">${esc(badge)}</span><h2>${esc(title)}</h2><p>${esc(gangWon ? rank.line : tier.line)}</p>
      ${Rz.rivals ? `<div class="scoreRow rivalsRow">${JG.RIVALS.map((G0, k) => `<span${Rz.rivals.top === k ? ' class="top"' : ''}>${Rz.rivals.top === k ? '🏆 ' : ''}${esc(G0.name)}: ${JG.money(Rz.rivals.money[k])} away (${JG.money(Rz.rivals.stash[k])} stashed, ${JG.money(Rz.rivals.out[k])} carried out), ${Rz.rivals.away[k]} rider${Rz.rivals.away[k] === 1 ? '' : 's'} out</span>`).join('')}</div>` : ''}
      <div class="scoreRow"><span>Riders out: ${Rz.away.length} of 6</span><span>Stashed: ${JG.money(Rz.stash)}</span><span>Carried out: ${JG.money(Rz.escLoot)}</span><span>Lost when caught: ${JG.money(Rz.lost)}</span>${gangWon ? `<span>Gang score: ${JG.money(Rz.score)}</span>` : ''}</div>
      <p style="font-size:13.5px;color:var(--ink2)">The gang's score is the money taken away (stashed plus carried out) plus ${JG.money(JG.MONEY.away)} for each rider who got away and ${JG.money(JG.MONEY.away)} more for Jesse. The law's results, best first: ${RVo ? 'every rider caught; both leaders (Jesse and Bob Younger) kept from getting away' : 'every rider caught; Jesse and some of his gang; all five riders but not Jesse'}.</p>
      <h3>Each rider</h3><ul class="endList">${[0, 1, 2, 3, 4, 5].map(fate).join('')}</ul>
      <p class="note" id="pathsNote">🗺 <b>Look at the map:</b> every rider's whole path is drawn: Jesse's in dark red with the round numbers, each of his riders dashed in their colour (named where they ended), and each lawman's in his own colour from the little square where he started.</p>
      <p>The safehouses were at ${rv.safe.map(x => esc(STOP[x].name) + (JG.closedAt(g, x) ? ' (closed by the law)' : '')).join(', ')}. ${v.ok ? 'The gang\'s sealed trail was opened and checked: every ride was honest. ✓' : 'The sealed trail did not check out (' + esc(v.why) + ').'}</p>
      ${bots.length || gb.length ? `<h3>Who you rode with and against</h3><ul>${gb.map(([x, r]) => `<li><b>${esc(JG.GANG[r].name)}</b> was ${esc(JG.GPERS[x.persona].name)}: ${esc(JG.GPERS[x.persona].blurb)}</li>`).join('')}${bots.map(p => `<li><b>${esc(p.name)}</b> rode the posse as the <b>${JJ.PERSONAS[p.persona].name}</b>: ${esc(JJ.PERSONAS[p.persona].blurb)}</li>`).join('')}</ul>` : ''}<div class="ends" id="goEnds"></div></div>`);
    const ends = o.querySelector('#goEnds'), add = (t, fn, go) => { const b = el('button', 'btn ' + (go ? 'go' : 'ghost'), esc(t)); b.onclick = fn; ends.appendChild(b); };
    add('Look at the map', () => closeOverlay(o));
    if (S.mode === 'local') { add('Back to the start', () => { closeOverlay(); S.game = null; S.mode = null; showTitle(); }); add('Ride again', () => { closeOverlay(); startLocal(S.setup, true); }, true); }
    else { if (S.doc && S.doc.host === ME) add('New chase in this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.paused = null; }); }, true); add('Leave room', () => { closeOverlay(); S.room.stop(); S.room = null; S.game = null; S.mode = null; showTitle(); }); }
  }
  function report(g) {
    if (S.reported) return; S.reported = true;
    if (g.mode === 'gang') {
      const gw = g.winner === 'gang', lawPts = { sweep: 3, jesse: 2, leaders: 2, gang: 1 }[g.result.tier] || 0;
      const RV = g.result.rivals, wonP = p => (p.side === 'j') === gw && (!RV || RV.top < 0 || gangOfP(p) === RV.top); // rival gangs: only the richer gang wins
      const order = g.players.slice().sort((a, b) => wonP(b) - wonP(a));
      const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + g.seed, mode: S.mode === 'online' ? 'online' : g.players.filter(p => !p.bot).length > 1 ? 'pass' : 'bots', rounds: Math.min(g.slot, g.opts.rounds),
        players: order.map(p => { const won = wonP(p), loc = humanHere(p); return { name: p.name, cid: p.bot ? null : (S.mode === 'online' ? p.cid : (loc ? ME : null)), bot: p.bot, local: loc, place: won ? 1 : (RV && p.side === 'j' && gw ? 2 : (p.side === 'j') === gw ? 1 : 3), won, score: p.side === 'j' ? (RV ? RV.money[gangOfP(p)] : g.result.score) : lawPts }; }) };
      try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
      window.dispatchEvent(new CustomEvent('arcade:result', { detail })); return;
    }
    const order = g.players.slice().sort((a, b) => ((b.side === 'j') === (g.winner === 'jesse')) - ((a.side === 'j') === (g.winner === 'jesse')));
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + g.seed, mode: S.mode === 'online' ? 'online' : g.players.filter(p => !p.bot).length > 1 ? 'pass' : 'bots', rounds: Math.min(g.slot, g.opts.rounds),
      players: order.map(p => { const won = (p.side === 'j') === (g.winner === 'jesse'); const loc = humanHere(p); return { name: p.name, cid: p.bot ? null : (S.mode === 'online' ? p.cid : (loc ? ME : null)), bot: p.bot, local: loc, place: won ? 1 : 2, won, score: p.side === 'j' ? (g.carried != null ? g.carried : g.loot) : (won ? 1 : 0) }; }) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }

  // ---------- online rooms ----------
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { document.querySelector('.tabs [data-mode=online]').click(); $('#joinCode').value = qs.toUpperCase(); }
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = Net.newCode(), room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0) return false; const riv = opt.gm === 'gang' && !!opt.rivals; Object.assign(d, { code, host: ME, status: 'lobby', game: null, jesse: ME, gm: opt.gm, rivals: riv, sides: { [ME]: riv ? 'j1' : 'j' }, seats: [{ cid: ME, name: myName(), bot: false }] }); });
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
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That chase has already started. Press Watch to see it.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= (d.gm === 'gang' ? (d.rivals ? 4 : GANG_ONLINE_MAX + 2) : 6)) return false; if (d.seats.some(s => s.cid === ME)) return; d.seats.push({ cid: ME, name: myName(), bot: false }); d.sides = d.sides || {};
        if (d.rivals) { const used = d.seats.map(x => d.sides[x.cid]); d.sides[ME] = ['j1', 'j2'].find(x => !used.includes(x)) || 'l'; return; } const nj = d.seats.filter(s => d.sides[s.cid] === 'j').length, nl = d.seats.filter(s => d.sides[s.cid] === 'l').length; d.sides[ME] = nj < GANG_ONLINE_MAX && (nj < nl || nj === nl) ? 'j' : 'l'; if (nj >= GANG_ONLINE_MAX) d.sides[ME] = 'l'; else if (nl >= 2) d.sides[ME] = 'j'; });
      if (!ok) { room.stop(); return toast('That room is full or already riding.'); }
      const d2 = room.doc; if (d2 && d2.gm === 'gang' && !d2.rivals && d2.sides && d2.sides[ME] === 'l' && d2.seats.some(x => x.cid !== ME && d2.sides[x.cid] === 'j')) toast(GANG_GATE_MSG + ' You ride with the posse.');
    }
    enterRoom(room);
  }
  Watch.mount({ net: Net, adapter, me: ME, toast, name: myName, onDoc, enter: r => enterRoom(r), players: d => d.game && d.game.players,
    again: () => { S.game = null; onDoc(S.room.doc); }, can: p => p.side === 'l', // a lawman's screen, without the officers the posse has hidden: the outlaws' ride is locked to their own device
   
    mask: d => { d.game = JJ.jview(d.game); } }); // someone watching sees none of anybody's secrets
  setTip($('#watchRoom'), 'Watch', 'Type a room code and look on without playing, even in the middle of a chase. You see what the posse sees: nobody\'s secrets.');
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; room.start(900); onDoc(room.doc); }
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.jesse === ME) d.jesse = 'bot'; if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null;
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#jesseBot').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME) return false; d.jesse = 'bot'; });
  $('#gangBotBtn').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME) return false; d.sides = d.sides || {}; for (const s0 of d.seats) d.sides[s0.cid] = 'l'; });
  $('#startOnline').onclick = () => $('#startOnline').getAttribute('aria-disabled') === 'true' ? toast($('#startOnline').dataset.why) : S.room.edit(d => {
    if (d.status !== 'lobby' || d.host !== ME) return false;
    if (d.gm === 'gang' && d.rivals) { // rival gangs online (Dec 18): gang 1, gang 2 and the posse; any seat can be a bot
      const sd = d.sides || {}, people = d.seats.filter(s0 => !s0.bot), who = k => people.find(s0 => sd[s0.cid] === k), ls = people.filter(s0 => sd[s0.cid] === 'l');
      const g1 = who('j1'), g2 = who('j2'); if (ls.length > 2) return false;
      const players = [g1 ? { name: g1.name, cid: g1.cid, side: 'j', bot: false } : { name: 'Jesse\'s gang', side: 'j', bot: true }, g2 ? { name: g2.name, cid: g2.cid, side: 'j', bot: false } : { name: 'The Younger gang', side: 'j', bot: true }];
      for (const s0 of ls) players.push({ name: s0.name, cid: s0.cid, side: 'l', bot: false }); if (!ls.length) players.push({ name: 'The posse', side: 'l', bot: true });
      d.status = 'play'; d.paused = null; d.gsec = null; d.gx = null; d.game = JG.newGame({ players, short: opt.short, secretless: true, opts: { rivals: true, split: true } });
      const g0 = d.game, h0 = (() => { const p = JG.halfPlayer(g0, 0); if (p && !p.bot) return p.cid; const l = g0.players.find(q => q.side === 'l' && !q.bot); return l ? l.cid : d.host; })();
      d.tok = { to: h0, why: 'hide', k: 0, seq: 0, at: Date.now() }; return;
    }
    if (d.gm === 'gang') { // Gang v Gang: up to 2 people a side; a side with nobody gets one bot player
      const sd = d.sides || {}, people = d.seats.filter(s0 => !s0.bot), gs = people.filter(s0 => sd[s0.cid] === 'j'), ls = people.filter(s0 => sd[s0.cid] !== 'j');
      if (gs.length > GANG_ONLINE_MAX || ls.length > 2) return false;
      const players = gs.map(s0 => ({ name: s0.name, cid: s0.cid, side: 'j', bot: false })); if (!players.length) players.push({ name: 'The James gang', side: 'j', bot: true });
      for (const s0 of ls) players.push({ name: s0.name, cid: s0.cid, side: 'l', bot: false }); if (!ls.length) players.push({ name: 'The posse', side: 'l', bot: true });
      d.status = 'play'; d.paused = null; d.gsec = null; d.game = JG.newGame({ players, short: opt.short, secretless: true }); d.tok = { to: leadCid(d.game), why: 'hide', seq: 0, at: Date.now() }; return;
    }
    const people = d.seats.filter(s => !s.bot), jSeat = people.find(s => s.cid === d.jesse);
    const posse = people.filter(s => s !== jSeat); const k = Math.min(5, Math.max(opt.k, posse.length, 2));
    if (posse.length > 5) return false;
    const players = [jSeat ? { name: jSeat.name, cid: jSeat.cid, side: 'j', bot: false } : { name: 'Jesse James', side: 'j', bot: true }], assign = [];
    // the people in the posse share every lawman between them (no bot lawmen when anyone rides the posse)
    posse.forEach(s => players.push({ name: s.name, cid: s.cid, side: 'l', bot: false }));
    if (posse.length) for (let i = 1; i <= k; i++) assign.push(1 + ((i - 1) % posse.length));
    else for (let i = 1; i <= k; i++) { players.push({ name: botName(i), side: 'l', bot: true }); assign.push(players.length - 1); }
    d.status = 'play'; d.paused = null; d.game = JJ.newGame({ players, lawmen: k, short: opt.short, lawAssign: assign, secretless: true });
  });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = ''; const host = doc.host === ME;
    const gm = doc.gm === 'gang' ? 'gang' : 'classic'; if (opt.gm !== gm) { opt.gm = gm; $('#modePick').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === gm)); modeUI(); lenNote(); }
    $('#modePick').querySelectorAll('button').forEach(b => { b.disabled = !host; });
    if (opt.rivals !== !!doc.rivals) { opt.rivals = !!doc.rivals; modeUI(); } $('#rivalPick').querySelectorAll('button').forEach(b => { b.disabled = !host; b.setAttribute('aria-pressed', (b.dataset.r === 'rivals') === !!doc.rivals); });
    ['jesseBot'].forEach(id => $('#' + id).classList.toggle('hidden', !host || gm === 'gang')); $('#gangBotBtn').classList.toggle('hidden', !host || gm !== 'gang');
    if (gm === 'gang') {
      // each device puts its public key in the room while still in the lobby (two gang players will need them to pass
      // the gang's secret between them, end to end encrypted), so no key is written once the chase is under way
      if (window.crypto && crypto.subtle && !(doc.keys && doc.keys[ME]) && !S.keyAsk) { S.keyAsk = true; myKey().then(k => S.room.edit(d => { d.keys = d.keys || {}; if (d.keys[ME] || d.status !== 'lobby') return false; d.keys[ME] = k.pub; })).finally(() => { S.keyAsk = false; }); }
      if (doc.rivals) return renderRivalLobby(doc, host);
      const sd = doc.sides || {}, nj = doc.seats.filter(s0 => sd[s0.cid] === 'j').length, nl = doc.seats.length - nj;
      doc.seats.forEach(s0 => {
        const j = sd[s0.cid] === 'j';
        const r = el('div', 'seat', `<span class="dot" style="background:${j ? '#1d1d22' : '#d9453a'}"></span><div class="nm">${esc(s0.name)}<small>${j ? 'rides with the gang' : 'rides with the posse'}${s0.cid === doc.host ? ' · host' : ''}${s0.cid === ME ? ' · you' : ''}</small></div>${host ? `<button class="btn small ghost"${tipA('Switch side', `${s0.name} rides with the ${j ? 'posse' : 'gang'} instead. One person runs the gang online; up to 2 in the posse.`)}>Switch side</button>` : ''}`);
        const b = r.querySelector('button'); if (b) b.onclick = () => S.room.edit(d => { if (d.host !== ME) return false; d.sides = d.sides || {}; const to = d.sides[s0.cid] === 'j' ? 'l' : 'j'; if (d.seats.filter(x => d.sides[x.cid] === to).length >= (to === 'j' ? GANG_ONLINE_MAX : 2)) { if (to === 'j') toast(GANG_GATE_MSG); return false; } d.sides[s0.cid] = to; });
        box.appendChild(r);
      });
      if (!nj) box.appendChild(el('div', 'seat', '<span class="dot" style="background:#1d1d22"></span><div class="nm">The James gang<small>bots (the host\'s device keeps their secret)</small></div>'));
      if (!nl) box.appendChild(el('div', 'seat', '<span class="dot" style="background:#d9453a"></span><div class="nm">The posse<small>bots</small></div>'));
      $('#startOnline').classList.toggle('hidden', !host);
      $('#lobbyWait').textContent = host ? `Gang v Gang, ${opt.short ? 'short' : 'full'} chase. One person runs the gang online for now (two gang players online is coming soon); up to 2 people in the posse (2 lawmen and 3). A side with nobody is ridden by bots.` : 'Waiting for the host to start the chase.';
      const bad = nj > GANG_ONLINE_MAX || nl > 2; $('#startOnline').setAttribute('aria-disabled', bad); setTip($('#startOnline'), 'Start the chase', 'Starts Gang v Gang for everyone in the room.', bad ? (nj > GANG_ONLINE_MAX ? GANG_GATE_MSG : 'At most 2 people a side') : null);
      return;
    }
    doc.seats.forEach(s => {
      const isJ = doc.jesse === s.cid;
      const r = el('div', 'seat', `<span class="dot" style="background:${isJ ? '#1d1d22' : '#d9b35c'}"></span><div class="nm">${esc(s.name)}<small>${isJ ? 'rides as Jesse James' : 'rides with the posse'}${s.cid === doc.host ? ' · host' : ''}${s.cid === ME ? ' · you' : ''}</small></div>${host && !isJ ? `<button class="btn small ghost"${tipA('Make Jesse', `${s.name} rides as Jesse James; everyone else rides in the posse.`)}>Make Jesse</button>` : ''}`);
      const b = r.querySelector('button'); if (b) b.onclick = () => S.room.edit(d => { if (d.host !== ME) return false; d.jesse = s.cid; });
      box.appendChild(r);
    });
    if (doc.jesse === 'bot') box.appendChild(el('div', 'seat', '<span class="dot" style="background:#1d1d22"></span><div class="nm">Jesse James<small>a bot (the host\'s device keeps his secret)</small></div>'));
    const posse = doc.seats.filter(s => s.cid !== doc.jesse).length, k = Math.min(5, Math.max(opt.k, posse, 2));
    ['startOnline', 'jesseBot'].forEach(id => $('#' + id).classList.toggle('hidden', !host));
    $('#lobbyWait').textContent = host ? `${k} lawmen ride, ${posse ? `shared by the ${posse} ${posse === 1 ? 'person' : 'people'} in the posse` : 'all bots'}, ${opt.short ? 'short' : 'full'} chase. Change the number and length above.` : 'Waiting for the host to start the chase.';
    const tooMany = posse > 5; $('#startOnline').setAttribute('aria-disabled', tooMany); setTip($('#startOnline'), 'Start the chase', 'Starts the chase for everyone in the room. Bots fill the empty lawman seats.', tooMany ? 'More than 5 people want the posse: someone has to leave or ride as Jesse' : null);
  }
  // the rival-gangs lobby: three seats (Jesse's gang, the Younger gang, the posse); the host moves people between them;
  // an empty seat is a bot
  const RSEAT = { j1: { name: 'Jesse\'s gang', who: 'Jesse, Frank and Jim', col: '#1d1d22' }, j2: { name: 'The Younger gang', who: 'Bob, Clell and Charlie', col: '#7a3046' }, l: { name: 'The posse', who: 'all five lawmen', col: '#d9453a' } };
  function renderRivalLobby(doc, host) {
    const box = $('#lobbySeats'), sd = doc.sides || {};
    for (const k of ['j1', 'j2', 'l']) {
      const people = doc.seats.filter(s0 => sd[s0.cid] === k), R0 = RSEAT[k];
      const r = el('div', 'seat', `<span class="dot" style="background:${R0.col}"></span><div class="nm">${esc(R0.name)}<small>${people.length ? people.map(s0 => esc(s0.name) + (s0.cid === ME ? ' (you)' : '') + (s0.cid === doc.host ? ' · host' : '')).join(', ') : 'a bot'} · ${R0.who}</small></div>`);
      box.appendChild(r);
    }
    if (host) for (const s0 of doc.seats) {
      const cur = sd[s0.cid] || 'l';
      const to = (() => { const a = ['j1', 'j2', 'l']; for (let i = 1; i <= 3; i++) { const t = a[(a.indexOf(cur) + i) % 3]; if (t === cur) return null; if (t === 'l' ? doc.seats.filter(x => sd[x.cid] === 'l').length < 2 : !doc.seats.some(x => sd[x.cid] === t)) return t; } return null; })();
      if (!to) continue;
      const b = el('button', 'btn small ghost', `${esc(s0.name)} → ${esc(RSEAT[to].name)}`); setTip(b, 'Move a player', `${s0.name} rides ${RSEAT[to].name} instead. Each gang has one player; up to 2 people share the posse. An empty seat is a bot.`);
      b.onclick = () => S.room.edit(d => { if (d.host !== ME) return false; d.sides = d.sides || {}; d.sides[s0.cid] = to; }); box.appendChild(b);
    }
    $('#startOnline').classList.toggle('hidden', !host); $('#startOnline').setAttribute('aria-disabled', 'false'); setTip($('#startOnline'), 'Start the chase', 'Starts rival gangs for everyone in the room. Empty seats are bots.');
    $('#lobbyWait').textContent = host ? `Rival gangs, ${opt.short ? 'short' : 'full'} chase: Jesse's gang against the Youngers, with the posse after both. Each gang's riders stay secret on its own device: not even the other gang can see them. Empty seats are bots.` : 'Waiting for the host to start the chase.';
  }
  function onDoc(doc) { try { onDocInner(doc); } catch (e) { console.error(e); } }
  // a watchdog for rooms whose store can't compare-and-set across tabs (the shelf's between-tabs rooms): if another
  // device wrote the same revision as our own write, the store's copy wins, so every screen goes back to what is
  // really in the room instead of waiting on a turn that was overwritten
  setInterval(async () => {
    if (S.mode !== 'online' || !S.room || !S.doc || !S.game || S.game.phase === 'over' || S.acting) return;
    let d = null; try { d = await adapter.get(((window.GAME_CONFIG && window.GAME_CONFIG.prefix) || 'shelf') + '-room-' + S.room.code); } catch (e) { return; }
    if (d && S.doc && d.rev === S.doc.rev && d.writer && S.doc.writer && d.writer !== S.doc.writer) onDoc(d);
  }, 4000);
  function onDocInner(doc) {
    doc = Watch.look(doc);
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); return leaveRoom(); }
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) { S.game = null; showTitle(); document.querySelector('.tabs [data-mode=online]').click(); } if (!doc.seats.some(s => s.cid === ME)) { S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; } return renderLobby(doc); }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That chase has already started. Press Watch to see it.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) showGame();
      const fresh = !S.game || S.game.gid !== doc.game.gid;
      if (fresh) { S.overShown = false; S.reported = false; S.plan = null; S.choice = null; S.mySeqs = new Set(); }
      if (fresh || doc.game.fx.seq !== S.game.fx.seq || doc.game.phase !== S.game.phase || doc.game.turn !== S.game.turn || doc.game.slot !== S.game.slot || doc.game.commits.length !== S.game.commits.length || (doc.game.opts.split && sver(doc.game) !== sver(S.game))) { S.game = doc.game; onState(fresh); }
      else if (doc.game.opts.split && S.game !== doc.game) S.game = doc.game; // split rooms: keep every public change (witnesses, flags) even when nothing is redrawn
      if (doc.game.opts.split && doc.tok && doc.tok.to === ME) { const tk = JSON.stringify(doc.tok) + sver(doc.game); if (S.tokSeen !== tk) { S.tokSeen = tk; setTimeout(() => { refresh(); onlineDuties(); }, 0); } }
      if (doc.game.mode === 'gang') gangRelay(doc);
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online chase', detail: `round ${Math.min(doc.game.slot, doc.game.opts.rounds)} of ${doc.game.opts.rounds}` }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }

  // ---------- rules ----------
  function rules() {
    if (S.game ? GMODE() : opt.gm === 'gang') return gangRules();
    // short first, the rest folded (FINDINGS #4 and #21: one current set of words, no wall of text)
    const sec = (t, body, open) => `<details class="rulesSec"${open ? ' open' : ''}><summary>${t}</summary>${body}</details>`;
    overlay(`<div class="sheet rulesSheet"><h2>How to play</h2>
      <p><b>Jesse James</b> hides on the border country of the 1870s. The <b>posse</b> (2 to 5 lawmen) rides out to catch him. Everyone sees the lawmen; nobody sees Jesse, except in the gold rounds.</p>
      ${S.game && viewSide() ? '<button class="btn go" id="rTour" style="width:100%;margin-bottom:6px">▶ Take the guided tour</button>' : ''}
      ${sec('The short version', `<ul><li><b>Jesse</b> rides first each round, in secret. The posse sees only <b>how</b> he travelled (the travel log at the top), never where. Then each lawman rides once.</li><li><b>Your move:</b> tap a lit stop on the map, or a ride in <b>Best rides</b>. On a phone you then tap how to go (horse, train...), which confirms the ride.</li><li><b>Jesse wins</b> by staying free to the last round, or by riding into a hideout with ${JJ.defaults(4, false).lootGoal} bags of loot. <b>The posse wins</b> by landing on his stop, boxing him in, or when the die catches him robbing a bank.</li><li>The <b>💡 line</b> under the map always says a good next move and why.</li></ul>`, true)}
      ${sec('Five ways to travel', `<div class="legend"><span><i style="background:${MODE_COL.w}"></i>On foot: free, one trail</span><span><i style="background:${MODE_COL.h}"></i>Horse: up to two trails (a lawman pays a ticket; Jesse rides his own horse free)</span><span><i style="background:${MODE_COL.s}"></i>Stagecoach: a ticket, one stage road</span><span><i style="background:${MODE_COL.t}"></i>Train: a ticket, one rail line</span><span><i style="background:${MODE_COL.r}"></i>Riverboat: Jesse only, free, between Missouri landings</span></div><p><b>Lit stops</b> on your move are where you can ride, in the colour of the way there. A <b>split</b> badge means more than one way in. Two lawmen can't share a stop, and Jesse can't ride onto a lawman.</p>`)}
      ${sec('Jesse\'s horse and tickets', `<ul><li>He starts with <b>1 train ticket, 2 stagecoach tickets, 2 back trails</b> and a few double rides. Tickets the lawmen spend never come to him.</li><li>He starts <b>on a horse</b>: free, up to two trails a turn, as long as he keeps it. Walking, a stagecoach, a train or the riverboat <b>leaves the horse behind</b>: then he's 🚶 on foot (one trail a turn).</li><li>To get a horse back, <b>end a ride at stables</b> (brown 🐎). At the <b>start of your next turn</b> tap <b>Steal a horse</b> (free; witnesses tell the posse "a horse was stolen near" a town) or <b>Buy</b> one (1 bag, nobody tells). The 💡 line names the nearest stables.</li></ul>`)}
      ${sec('Jesse\'s tricks', `<ul><li><b>Back trail</b> (2 a game): a secret trail to one of the <b>3 towns nearest</b> him. Only Jesse sees these (dotted black lines); the posse can't see or ride them. The log shows a black square, no direction.</li><li><b>Double ride</b>: two rides in one turn, <b>one on foot plus one other</b> (horse, stagecoach, train, riverboat or a back trail), either order. Never two of the same kind.</li><li><b>Bribes 💵</b>, paid with loot at the stop where he starts his turn: a train or stagecoach ticket (1 bag, at that station; he may ride it even while recognized), a horse (1 bag, at stables, nobody tells), or a friend to hide him (2 bags: no poster at his next show-yourself round). Every bribe but a horse starts a <b>rumour</b>: "money changed hands near" a town.</li></ul>`)}
      ${sec('Banks, the die and hidden officers', `<ul><li>End a ride on a bank ($) and pick <b>rob the bank</b>: +2 bags (3 at Kansas City, St. Joseph and Jefferson City). Each bank once. Robbing is how he climbs the loot ranks.</li><li><b>A die is rolled, but only hidden officers catch him.</b> The posse can <b>hide officers</b> in banks (🕵, a stagecoach ticket each, 3 a game, one a round, and it doesn't use the lawman's ride). Where they wait, the <b>trap springs</b>: 1 officer catches on 5–6, 2 on 4–6, 3 on 3–6, and he is caught in the act. <b>A trap springs once:</b> caught or not, those officers are used up, and the newspaper tells everyone. With no officers there, a 6 only means the town marshal drove him off with nothing. Jesse sees how many officers still wait (🕵), never where.</li><li>If he gets away, the telegraph tells the posse which bank, <b>every lawman gets +1 horse ticket</b>, he is recognized, and his <b>next ride shows its direction</b> (a back trail never does).</li></ul>`)}
      ${sec('Recognized!', `<p>Every time he's seen (a show-yourself round or a robbery) Jesse is <b>recognized</b>:</p><ul><li><b>New clothes</b> at a general store (purple 🧥) open trains and stagecoaches again (no train, coach or riverboat until then).</li><li><b>A new horse</b> at stables (or leaving his horse) stops his horse rides showing a rough <b>direction</b> in the log.</li></ul><p>The posse isn't told when he gets new clothes or buys a horse. A <b>stolen</b> horse is reported by witnesses.</p>`)}
      ${sec('Loot and your rank', `<p>When Jesse wins, the bags he <b>carries away</b> rank his getaway: <b>0–1</b> Got away with his skin, <b>2–3</b> A clean getaway, <b>4–5</b> A famous getaway, <b>6 or more</b> Legend of the border. Bags spent on bribes are gone.</p>`)}
      ${sec('Help on the board', `<ul><li><b>Cards:</b> tap (or hover) any stop or rider. A bot lawman's card says where he will likely ride next.</li><li><b>Best rides</b> lists the strongest picks; every lit stop is also a legal ride, and <b>Show all</b> lists them all.</li><li><b>Greyed buttons</b> say why under their name; an unlit stop says why when you tap it (✓ and ✗).</li><li><b>?</b> at the top lists every button on your screen. On a phone, press and hold any button for its note.</li><li><b>📜 Reports</b>: every robbery, sighting, rumour and catch, and the game log. Tap a place to fly there.</li><li>Ticket and loot changes show as a note, one at a time, and the counters tick. <b>While you were away</b> sums up the others' moves.</li></ul>`)}
      ${sec('The board', `<p>Drag to turn and tilt, pinch or scroll to zoom, two fingers or right-drag to slide. 🎯 brings the whole map back. Other riders' moves play step by step; tap the map or <b>Skip</b> to hurry it, or turn on <b>Fast bots</b> in ☰.</p>`)}
      ${sec('Fair play', `<p>Jesse's stop never goes to the posse's screens. Online it stays on his own device; each ride is sealed with a code, and at the end every screen opens the seals and checks his whole trail.</p>`)}
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
    const tb = document.querySelector('#overlayRoot #rTour'); if (tb) tb.onclick = () => { closeOverlay(); startTour(); };
  }

  function gangRules() {
    const d = JG.defaults(S.game ? S.game.opts.rounds < 20 : opt.short), MC = MODE_COL;
    overlay(`<div class="sheet"><h2>Gang v Gang</h2>
      <p><b>Two rival gangs</b>, Jesse's (Jesse James, Frank James, Jim Younger) and the Youngers (Bob Younger, Clell Miller, Charlie Pitts), race for the money while <b>five lawmen</b> hunt them both. ${d.rounds} rounds. Each gang sees only its own riders.</p>
      <h3>Each round</h3><ul><li>The gangs ride first, in secret, Jesse's and then the Youngers: every free rider rides once. Riders on one stop are a <b>band</b>: one tap moves them together, and you can untick a rider to split off.</li><li>The posse sees every rider's ride in the travel log, <b>all mixed together</b>: how they travelled, never where or who.</li><li>Then each lawman rides once. A lawman who lands on a band <b>catches every rider in it</b>, and a caught rider talks: the posse learns where his leader (Jesse or Bob Younger) is right then.</li></ul>
      <h3>Travel</h3><div class="legend"><span><i style="background:${MC.w}"></i>On foot: free</span><span><i style="background:${MC.h}"></i>Horse: up to two trails</span><span><i style="background:${MC.s}"></i>Stagecoach</span><span><i style="background:${MC.t}"></i>Train</span></div>
      <p>Every rider has Jesse's limits and tricks, each from their own supply: <b>1 train and 2 stagecoach tickets</b>, <b>2 back trails</b> (a secret trail to one of the 3 nearest towns, never seen by the posse), <b>double rides</b> (on foot plus one other ride; a horse ride goes first, as a walk leaves the horse behind), and a <b>horse</b>: ridden free until they leave it (on foot, coach, train or riverboat), then on foot until they steal one at stables (witnesses report it) or buy one (${JG.money(JG.MONEY.horse)} each, quietly). Tickets the posse spends never go to the gang. <b>Recognized</b> after being seen: no train or stagecoach until new clothes (${JG.money(JG.MONEY.clothes)} at a general store); horse rides show a direction until a new horse.</p>
      <h3>Money</h3><p>Every rider starts with <b>${JG.money(JG.MONEY.start)}</b>. Money buys horses (${JG.money(JG.MONEY.horse)}), new clothes (${JG.money(JG.MONEY.clothes)}) and each rider's <b>fare out of the country</b> (${JG.money(JG.MONEY.fare)}, at a safehouse). A caught rider loses what he carries.</p>
      <p><b>Sharing money:</b> a rider can hand money to another of your riders on the same stop (💰 Share money in the dock; it doesn't use a ride).</p>
      <h3>Jobs</h3><p><b>Quick cash</b> for one rider: a store's till 🏪, a saloon 🍺 or a ranch payroll 🐄 (about $200 to $250). <b>Big jobs</b> need a crew: a stagecoach two riders (about $600), a bank or an express train three (about $1,200; $1,500 at the big-town banks). Each tag on the map shows the money and the crew (little figures). A band at least that big ending a ride there may rob it, once: tap the stop and pick the gold <b>💰 Rob</b> button at the top. The tag's loot is the full take; <b>luck decides</b> what you really get: usually all of it, sometimes a payroll day with more, sometimes a thin haul or nothing. Every job also rolls a <b>die</b>, but <b>only hidden officers catch anyone</b>. The posse can hide officers at any job not yet robbed, a store's till as much as a bank (🕵, a stagecoach ticket each, 3 a game, one a round). Where they wait, the <b>trap springs</b>: 1 officer catches on 5–6, 2 on 4–6, 3 on 3–6, and <b>each officer catches one robber</b>, picked at random; in a crew of two or more at least one always gets away with his share. Caught or not, those officers are used up (<b>a trap springs once</b>) and the newspaper tells everyone. With no officers there, a 6 only means the town marshal drove you off with nothing. You see how many officers still wait, never where. The take is split evenly between the robbers, and a card shows who got what. The telegraph tells the posse where and how many; the robbers are recognized, their next ride shows its direction, and every lawman gets a free horse ticket.</p>
      <h3>What the posse learns</h3><p><b>Witnesses:</b> a lawman who ends a ride in a town hears of riders who rode out of it in the last two rounds: how many, which way, and when. <b>The newspaper</b> names the robbers after every job. <b>Tracking:</b> the robbers' squares in the travel log carry their names (gold ring), so the posse sees what each of them rides, through the next show-yourself round; each show-yourself round also starts tracking one of the riders it shows. A tracked rider who gets new clothes and a stolen horse goes cold. After a robbery <b>the whole band</b> is recognized, not only the crew: everyone needs new clothes and a stolen horse.</p>
      <h3>Jail and jailbreaks</h3><p>A jailed rider 🔒 sits in the jail at the job, off the map, and loses what they carried. After 5 rounds (4 in the short chase) they serve their time and walk out there, recognized; still inside when the chase ends, they're caught. Before that, any band that ends a ride at that jail may try a <b>jailbreak</b> (pick 🔓 Break out): half a chance alone, better with more riders. If it fails you're driven off, and half the time one of you is locked up too. The posse hears about every jailing, jailbreak and release.</p>
      <h3>Bribes and witnesses</h3><p>In a town, before the band rides, it can pay (it doesn't use a ride; the richest pays first). When someone in the band is <b>recognized</b>: 🤐 <b>silence the witnesses</b> (${JG.money(JG.BRIBES.hush.cost)} a rider: nobody there tells the posse which way you rode) or 📰 <b>a false story</b> (${JG.money(JG.BRIBES.lie.cost)}: a witness tells the Gazette, and any lawman who asks, that you rode the wrong way). Any time: 🚂 a conductor (${JG.money(JG.BRIBES.train.cost)} a rider, +1 train ride), 🚌 a stage driver (${JG.money(JG.BRIBES.stage.cost)}, +1 stagecoach ride) or 🐎 fresh horses waiting (${JG.money(JG.BRIBES.fresh.cost)}, +1 double ride). The posse never hears of a bribe; a false story reads like any other.</p>
      <h3>Safehouses and the getaway fund</h3><p>Each gang has three <b>safehouses</b> 🏚 that only it can see. End a ride there and each rider keeps ${JG.money(JG.MONEY.pocket)} and puts the rest in the gang's <b>stash</b> (his <b>stake</b>): stashed money counts for the gang even if he's caught later. <b>Nobody leaves until the stash reaches its target</b> (${JG.money(JG.MONEY.fund)} a rider: ${JG.money(JG.MONEY.fund * 3)} a gang). After that the safehouse sells <b>fares out</b> (${JG.money(JG.MONEY.fare)} each, paid from the stash) to Mexico, Canada, San Francisco or New York, <b>biggest stakes first</b>: money is held back for every rider who put in more, so small givers wait for more. The <b>escape tracks</b> leave the map's edges, two for each place. A rider who ends a ride on their own fare's exit <b>gets away</b>, with whatever they carry.</p>
      <h3>The end</h3><p><b>When the last round ends, every rider still on the map is caught</b>, and loses what they carry. Stashed money still counts.</p>
      <h3>Show-yourself rounds</h3><p>In rounds ${d.reveal.join(', ')}, riders are seen: 1 in the first, 2 in the second, and so on, up to all of them, the gangs taking turns. A sighting says where, never who. The two leaders are not in the draw.</p>
      <h3>Who wins</h3><ul><li><b>The law</b> wins if neither leader, Jesse nor Bob Younger, gets away.</li><li>Otherwise <b>the gang that got more money away</b> wins: what it stashed plus what its riders carried out. Riders away break a tie.</li></ul>
      <h3>Help on the board</h3><ul><li>Every choice says what it does to you. Tap <b>Why?</b> on it, and again, until it ends at how you win. The guided tour is in the ☰ menu. The 💡 line suggests a move and says why. Hover a stop or rider (or tap it) for its card.</li><li>Hover any button, or press and hold it on a phone; <b>?</b> at the top lists every button on your screen.</li><li><b>Map marks</b> (setup or ☰): red marks where the riders could be. Off by default: the riders strip still counts the stops.</li><li><b>Best rides</b> under the hint are the strongest few picks ("Best rides for Jesse, Frank, top 3 of 14"); every lit stop is a legal ride, and <b>Show all</b> lists them all. <b>Lit stops</b> are in the colour of the way there (pale on foot, tan horse, green stagecoach, red train, blue riverboat; a split badge: more than one way); the key above the hint names them.</li><li><b>📜 Reports:</b> every witness report, robbery, sighting, catch, jail and tracking note, newest first, full text, with filters (Witnesses, Robberies, Sightings, Captures), and the game log of every ride. Tap a place or a lawman to fly the map there. Right-hand column on a computer; the 📜 button on a phone.</li></ul>
      ${S.game && viewSide() ? '<button class="btn go" id="rTour" style="width:100%;margin-bottom:6px">▶ Take the guided tour</button>' : ''}
      <h3>Fair play</h3><p>The gang's stops never go to the posse's screens. Online they stay on the gang's device; each round is sealed with a code, and at the end every screen opens the seals and checks every ride.</p>
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
    const tb = document.querySelector('#overlayRoot #rTour'); if (tb) tb.onclick = () => { closeOverlay(); startTour(); };
  }

  // ---------- small things ----------
  function overlay(html, required) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!required && e.target === o)) closeOverlay(o); }); $('#overlayRoot').appendChild(o); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function confirmSheet(title, text, yes, fn) { const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn ghost" data-close>Not now</button><button class="btn go" id="yes">${esc(yes)}</button></div></div>`); o.querySelector('#yes').onclick = () => { closeOverlay(o); fn(); }; }
  // one message at a time (brief 12; FINDINGS #6: a robbery's toasts landed on top of each other): toasts queue and show
  // one after another; a reply to your own tap (an error, a checklist) jumps the queue
  const TQ = { q: [], cur: null, t: null };
  function toastShow() {
    if (TQ.cur || !TQ.q.length) return; const box = $('#toasts'); const it = TQ.q.shift(); TQ.cur = it.n; box.appendChild(it.n);
    const sp = window.JJ_TEST_SPEED || 1, ms = Math.max(900, (TQ.q.length > 2 ? 1700 : it.ms) * sp);
    TQ.t = setTimeout(() => toastDone(it.n), ms);
  }
  function toastDone(n) { if (TQ.cur !== n) return; clearTimeout(TQ.t); TQ.cur = null; n.style.transition = 'opacity .3s'; n.style.opacity = 0; setTimeout(() => n.remove(), 300); setTimeout(toastShow, 160); }
  function toastPush(n, ms, now) {
    if ($('#game').classList.contains('hidden')) { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); setTimeout(() => n.remove(), ms); return; }
    n.addEventListener('click', () => toastDone(n));
    if (now) { TQ.q.unshift({ n, ms }); if (TQ.cur) { const c = TQ.cur; TQ.cur = null; clearTimeout(TQ.t); c.remove(); } } else TQ.q.push({ n, ms });
    while (TQ.q.length > 8) TQ.q.splice(now ? 1 : 0, 1);
    toastShow();
  }
  function toastClear() { clearTimeout(TQ.t); TQ.q.length = 0; TQ.cur = null; const box = $('#toasts'); if (box) box.innerHTML = ''; }
  function toast(t, cls) { const n = el('div', 'toast' + (cls ? ' ' + cls : ''), esc(t)); toastPush(n, 3200, cls !== 'flow'); }
  void Saves_;
})();
