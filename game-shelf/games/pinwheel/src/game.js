/* ---------------------------------------------------------------------------
 * game.js — presentation layer: canvas renderer, input, HUD, audio, menus.
 * Reads state from Sim (sim.js); never changes rules itself.
 * Unity port: this whole file is replaced by scenes/prefabs/UI Toolkit; the
 * draw* functions become sprite/animation prefabs.
 * ------------------------------------------------------------------------- */
(function () {
  'use strict';
  const { W, H, DEFS, STAFF_DEFS } = Sim;
  const T = 32;
  let VS = Math.min(1152 / (W * T), 768 / (H * T)); // zoom that fits the whole floor (recomputed by resizeView)
  let ZMAX = 2.2;
  const cam = { x: 0, y: 0, z: 1.1 };       // top-left in world pixels, zoom (canvas px per world px)
  const fitCam = { x: 0, y: 0, z: VS };
  function clampCam() {
    cam.z = Math.max(VS, Math.min(ZMAX, cam.z));
    const vw = canvas.width / cam.z, vh = canvas.height / cam.z;
    // room to pan past the edges, so nothing on the floor can stay stuck under the buttons and Coach's card
    // (Andy, Dec 8 2026: "I can't see the bottom 20 percent of the screen on phone")
    const px = vw * 0.12, pt = vh * 0.12, pb = vh * 0.35;
    cam.x = vw >= W * T + 2 * px ? (W * T - vw) / 2 : Math.max(-px, Math.min(W * T - vw + px, cam.x));
    cam.y = vh >= H * T + pt + pb ? (H * T - vh) / 2 + (pb - pt) / 2 : Math.max(-pt, Math.min(H * T - vh + pb, cam.y));
  }
  function zoomAt(factor, cx, cy) { // cx, cy: canvas px (default centre)
    cx = cx === undefined ? canvas.width / 2 : cx; cy = cy === undefined ? canvas.height / 2 : cy;
    const wx = cam.x + cx / cam.z, wy = cam.y + cy / cam.z;
    cam.z *= factor; clampCam();
    cam.x = wx - cx / cam.z; cam.y = wy - cy / cam.z; clampCam();
  }
  function homeCam() { // start zoomed in on the first plot
    const p = Sim.PLOTS[sim ? sim.plot : 0]; cam.z = Math.max(1.1, VS * 1.7);
    { const fitW = canvas.width / ((p.x1 - p.x0 + 1.5) * T); if (fitW < cam.z) cam.z = Math.max(VS, fitW); } // narrow phone: the whole plot fits across (Andy's phone, Dec 8 2026: the left side was cut off)
    cam.x = (p.x0 + p.x1) / 2 * T - canvas.width / cam.z / 2; cam.y = (p.y0 + p.y1) / 2 * T - canvas.height / cam.z / 2 + 3 * T;
    if (canvas.height > canvas.width) cam.y += canvas.height / cam.z * 0.12; // phone upright: lift the plot clear of the buttons at the bottom
    clampCam();
    if (sim && !(canvas.height > canvas.width)) { const R = lbRect(sim); if (R.big) { const K = clockSpot(sim); cam.y = Math.min(R.y, K.cy - K.R * 1.5) - 10; clampCam(); } } // keep the weekly leaderboard and the wall clock in view (not on an upright phone: the floor comes first)
  }
  function fitView() { cam.z = VS; cam.x = 0; cam.y = 0; clampCam(); }
  // Center (Dec 8 2026, Andy: "sometimes the controls go a little crazy and I can't get the game centered"): fit the floor
  // you own on screen, clear of the buttons along the bottom on a phone. A short glide gets there (any drag, pinch or
  // wheel stops it). Pressed again while already centered: the whole lot (all 48 x 32 tiles).
  let glide = null;
  const phoneUI = () => !!(window.matchMedia && window.matchMedia('(max-width: 760px), (max-height: 520px), (orientation: portrait) and (max-width: 1100px)').matches);
  function plotFit() {
    const p = Sim.PLOTS[sim ? sim.plot : 0], top = phoneUI() ? 0.04 : 0.05, bot = phoneUI() ? Math.min(0.22, 90 / Math.max(1, canvas.height)) : 0.07, side = 0.05;
    const pw = (p.x1 - p.x0) * T, ph = (p.y1 - p.y0) * T, wide = v3on() ? 1.32 : 1; /* in 3D the near edge of the floor shows about a third wider than the far edge */
    const z = Math.max(VS, Math.min(ZMAX, canvas.width * (1 - 2 * side) / (pw * wide), canvas.height * (1 - top - bot) / ph));
    const vw = canvas.width / z, vh = canvas.height / z, keep = { x: cam.x, y: cam.y, z: cam.z };
    cam.z = z; cam.x = (p.x0 + p.x1) / 2 * T - vw / 2; cam.y = (p.y0 + p.y1) / 2 * T - vh / 2 + (bot - top) / 2 * vh; clampCam();
    const out = { x: cam.x, y: cam.y, z: cam.z }; Object.assign(cam, keep); return out;
  }
  function camGo(t, sec) { if (settings.reduceMotion || !(sec > 0)) { glide = null; Object.assign(cam, { x: t.x, y: t.y, z: t.z }); clampCam(); return; } glide = { x0: cam.x, y0: cam.y, z0: cam.z, x: t.x, y: t.y, z: t.z, t: 0, d: sec }; }
  function stepGlide(dt) { if (!glide) return; glide.t += dt; const f = Math.min(1, glide.t / glide.d), e = f * f * (3 - 2 * f); cam.z = glide.z0 + (glide.z - glide.z0) * e; cam.x = glide.x0 + (glide.x - glide.x0) * e; cam.y = glide.y0 + (glide.y - glide.y0) * e; clampCam(); if (f >= 1) glide = null; }
  const stopGlide = () => { glide = null; };
  function centerView(now) {
    if (!sim) { fitView(); return; } const f = plotFit(), near = Math.abs(cam.z - f.z) < 0.02 * f.z && Math.abs(cam.x - f.x) < 8 && Math.abs(cam.y - f.y) < 8;
    if (near && !now) { const keep = { x: cam.x, y: cam.y, z: cam.z }; fitView(); const all = { x: cam.x, y: cam.y, z: cam.z }; Object.assign(cam, keep); camGo(all, 0.35); return 'all'; }
    camGo(f, now ? 0 : 0.35); return 'plot';
  }
  // UI lane: ui.js sizes the canvas to its container; this keeps zoom limits and the title-screen camera in step.
  function resizeView(w, h) {
    w = Math.max(320, Math.floor(w)); h = Math.max(240, Math.floor(h));
    const wasFit = cam.z <= VS * 1.0001, ratioX = (cam.x + canvas.width / cam.z / 2), ratioY = (cam.y + canvas.height / cam.z / 2);
    canvas.width = w; canvas.height = h;
    VS = Math.min(w / (W * T), h / (H * T)); ZMAX = Math.max(2.2, VS * 2.6);
    const cover = Math.max(w / (W * T), h / (H * T)); fitCam.z = cover * 1.02; fitCam.x = (W * T - w / fitCam.z) / 2; fitCam.y = Math.max(0, Math.min(H * T - h / fitCam.z, (H * T - h / fitCam.z) / 2 + 40));
    if (wasFit) { cam.z = VS; } else { cam.x = ratioX - w / cam.z / 2; cam.y = ratioY - h / cam.z / 2; }
    clampCam();
  }
  const $ = (id) => document.getElementById(id);
  const canvas = $('view'), ctx0 = canvas.getContext('2d'); let ctx = ctx0;
  // draw with another 2D context for a moment (the 3D view paints each piece's clay art into its own texture)
  function withCtx(c, fn) { const keep = ctx; ctx = c; try { return fn(); } finally { ctx = keep; } }

  // ------------------------------------------------------------------ app state
  let sim = null;              // current game
  let mode = 'title';          // 'title' | 'play'
  let speed = 1, lastSpeed = 1;
  let tab = 'attractions';
  let tool = null;             // item type being placed
  let moving = null;           // id of a placed object being relocated
  let sel = null;              // { kind: 'obj'|'guest'|'staff', id }
  let mouse = { tx: -1, ty: -1, inside: false };
  let ghostOk = { ok: false, reason: '' };
  let settings = Platform.loadSettings();
  let curSlot = 'auto';        // the slot "Save Game" writes to (autosave still runs every day)
  const tutFlags = {};         // things only the UI can know (e.g. the Data screen was opened)
  let tutActive = false, tutSig = '';
  const KEY_ACTIONS = [['pause', 'Pause / resume'], ['speed1', 'Normal speed'], ['speed2', 'Fast speed'], ['speed3', 'Fastest speed'], ['data', 'Data screen'], ['move', 'Move selected'], ['rotate', 'Turn (rotate) the item being placed, or the selected one'], ['repair', 'Repair selected'], ['sell', 'Sell selected'], ['fit', 'Fit whole floor'], ['zoomIn', 'Zoom in'], ['zoomOut', 'Zoom out']];
  const keyLabel = (k) => k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k;
  function keyIs(e, action) {
    const k = (settings.keys && settings.keys[action]) || Platform.DEFAULT_KEYS[action];
    if (e.key === k || (k.length === 1 && e.key.toLowerCase() === k)) return true;
    return (action === 'zoomIn' && e.key === '=' && k === '+') || (action === 'zoomOut' && e.key === '_' && k === '-');
  }
  const pal = () => settings.colorblind ? { good: '#4cc9f0', warn: '#ffd23f', bad: '#ff9f1c', cash: '#8fe3ff' } : { good: '#3ddc97', warn: '#ffd23f', bad: '#ff5d73', cash: '#7dffb0' };
  const root_Clay = () => typeof Clay !== 'undefined';
  function applyAccess() {
    const b = document.body; if (!b || !b.classList) return;
    b.classList.toggle('bigtext', !!settings.bigText); b.classList.toggle('cb', !!settings.colorblind); b.classList.toggle('calm', !!settings.reduceMotion); b.classList.toggle('quiet-ui', calm());
    if (root_Clay()) Clay.setCalm(!!settings.reduceMotion);
  }
  const modalQueue = [];
  let modalOpen = false;
  let floaters = [], bits = [];
  let demo = null;
  const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };

  // ------------------------------------------------------------------ audio
  // Sound lives in src/audio.js (procedural Web Audio: effects + generative music). sfx(name, opts) keeps its old
  // signature; opts may carry world x/y in tiles for panning and distance. Everything is a no-op without AudioContext.
  const GA = (typeof GameAudio !== 'undefined') ? GameAudio : { sfx() {}, tick() {}, unlock() {}, configure() {}, cue() {} };
  function audio() { GA.unlock(); }
  function sfx(name, opts) { GA.sfx(name, opts); }
  let audioCue = null;
  GA.configure(settings);

  // ------------------------------------------------------------------ modals
  function openModal(html, wire) {
    modalQueue.push({ html, wire }); if (!modalOpen) nextModal();
  }
  function nextModal() {
    const m = modalQueue.shift();
    if (!m) { modalOpen = false; GA.cue(null); $('modal').classList.add('hidden'); return; }
    const chained = modalOpen; modalOpen = true;
    $('modalcard').innerHTML = m.html; $('modal').classList.remove('hidden'); $('modal').classList.remove('wide'); $('modalcard').classList.remove('wide'); $('modalcard').classList.remove('rptc'); $('modal').classList.remove('fzfull'); $('modalcard').classList.remove('fzfull'); // (fzfull: the Fun zone's full-screen designers and games, Dec 9 2026)
    // a modal whose wiring throws must not soft-lock the game behind an un-closable card: report it and skip to the next one
    if (m.wire) { try { m.wire($('modalcard')); } catch (e) { if (window.Crash) window.Crash.report(e, 'modal'); else console.error(e); nextModal(); return; } }
    const first = $('modalcard').querySelector('button'); if (first) first.focus();
    // a double-click on "OK" must not also dismiss the modal that opens next (mouse clicks are ignored for a moment; keyboard still works)
    if (chained && $('modalcard').style) { const c = $('modalcard'); c.style.pointerEvents = 'none'; setTimeout(() => { c.style.pointerEvents = ''; }, 280); }
  }
  function closeModal() { rebinding = null; nextModal(); } // (a key-rebind left half-finished must not swallow the next key press)
  // Calm play (Andy, Dec 7 2026: "NO pop-ups ... click on a game object and fix it without opening a card"). The default:
  // nothing pops up while you play; what needs you flashes on the floor and is fixed by tapping it; what happened goes in
  // the end-of-day report (Clarity.dayJournal). Settings > "Show me everything" brings back every toast, card and number.
  const calm = () => !settings.showAll;
  function toast(text) {
    if (calm() && mode === 'play' && sim) { Clarity.logEvent(sim, { type: 'toast', text }); return; } // written down for the day's report, not shown
    const box = $('toasts'); if (!box) return;
    const kids = Array.from(box.children || []);
    if (kids.some(k => k.textContent === text)) return; // no stacked duplicates
    while (kids.length >= 3) { const old = kids.shift(); if (old && old.remove) old.remove(); } // at most 3 on screen
    const d = document.createElement('div'); d.className = 'toast'; d.textContent = text; box.appendChild(d);
    setTimeout(() => d.remove(), 3600);
  }
  // The answer to a button you pressed (Dec 8 2026, Andy: "a lot of the fix it, grab it, show it buttons on the data
  // screen and coach's suggestions don't do anything"). In calm play toast() only writes the day's log, so a refused
  // purchase or a "Hired!" vanished without a word and the button looked dead. say() always answers, in a short line at
  // the top of the screen (over an open card too), and still writes the log.
  let sayEl = null, sayT = 0, lastSay = '', sayN = 0;
  function say(text) {
    if (!text) return; text = String(text); lastSay = text; sayN++;
    if (sim && calm() && mode === 'play') Clarity.logEvent(sim, { type: 'toast', text });
    if (!document.createElement || !document.body || !document.body.appendChild) return;
    if (!sayEl) { sayEl = document.createElement('div'); sayEl.id = 'saynote'; if (sayEl.setAttribute) sayEl.setAttribute('role', 'status'); document.body.appendChild(sayEl); }
    sayEl.textContent = text; sayEl.className = /^(Need|Not |No |Nobody|Cannot|Can't|Too |That |Pick|Locked|Already|Wait|Hire a|Lane \d+ is)/.test(text) ? 'no' : 'yes';
    clearTimeout(sayT); sayT = setTimeout(() => { if (sayEl) sayEl.className = 'gone'; }, 2800);
  }
  const money = (n) => (n < 0 ? '-$' : '$') + Math.abs(Math.floor(n)).toLocaleString('en-US');

  // ------------------------------------------------------------------ menus
  function howToPlay() {
    openModal(`<h2>How to Play</h2><ul class="left">
      <li><b>Build:</b> pick an item on the left, put it on the floor and drag it where you want it, then press <b>✓ Buy</b>. Nothing is bought until you confirm. Esc or ✕ cancels.</li>
      <li><b>Guests</b> arrive, pay to play, and get hungry and need the restroom. Keep them happy to raise your <b>rating</b>.</li>
      <li><b>Wear and tear:</b> attractions break down. Hire a <b>Handyman</b> or repair them yourself. Litter needs a <b>Janitor</b>.</li>
      <li><b>Goals:</b> earn up to 5 stars. Stars unlock new attractions, food, shops and staff. Buying a second or third of anything costs more, and land costs cash.</li>
      <li><b>Staff:</b> hire from three candidates per role. Skill, quirks and morale matter. Train them, give raises, and pay on time or they quit.</li>
      <li><b>Seasons, groups &amp; tournaments:</b> every 7 days the season changes. Families and friends visit together. Host a league tournament from the Data screen.</li>
      <li><b>Tickets &amp; prizes:</b> arcade games, pinball, air hockey, bumper cars, laser tag, VR and high bowling scores pay out tickets. Build a <b>Prize Counter</b> (Amenities) and keep it stocked from Data &gt; Prizes, or guests hoard tickets and sulk.</li>
      <li><b>Regulars &amp; reviews:</b> twelve named regulars drop in with strong opinions, and guests post reviews. Check Data &gt; Reviews and Data &gt; Regulars.</li>
      <li><b>Chaos:</b> parties, league nights, spills, food fights, pigeons, power cuts, inspectors and VIPs will all show up. Security, a Janitor and a Handyman help a lot.</li>
      <li><b>Click</b> anything to inspect it. Lanes show a live scoreboard. Change ticket prices with the slider.</li>
      <li><b>View:</b> mouse wheel or +/- to zoom, arrow keys or right-drag to pan, 0 or Fit to see the whole floor.</li>
      <li><b>Keys:</b> D data &amp; automation &middot; Space pause &middot; 1/2/3 speed &middot; Esc menu &middot; M move selected &middot; Delete sell selected &middot; R repair selected. Every key can be rebound in Settings &gt; Controls.</li></ul>
      <button id="m-ok">Got it</button>`, (c) => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; });
  }
  // Standing orders (Settings): one row per guest problem, "Ask me" or the answer given every time (and the most it may cost)
  function standingRows() {
    const S0 = (sim && sim.standing) || {};
    return '<div class="set-standing"><h4 style="margin:8px 0 2px">Standing orders</h4><p class="muted" style="margin:0 0 4px;font-size:12px">Routine problems with an order are handled the moment they start and never flash. Set one here, or hold a problem on the floor (right-click) and pick "Always do this".</p>' +
      Sim.PROB_IDS.map(k => { const D = Sim.PROBLEMS[k], o = S0[k]; return `<div class="row"><label for="so-${k}">${D.icon} ${D.name}</label><select id="so-${k}" data-standing="${k}"><option value="">Ask me (it flashes)</option>${D.choices.map(c => `<option value="${c.k}" ${o && o.k === c.k ? 'selected' : ''}>${c.label.replace(/\{(\w+)\}/g, '...')}${c.cost ? ' ($' + c.cost + ')' : ''}</option>`).join('')}</select><select data-standmax="${k}" title="The most the order may spend" ${o ? '' : 'disabled'}>${[0, 15, 25, 50, 100].map(m => `<option value="${m}" ${o && o.max === m ? 'selected' : ''}>up to $${m}</option>`).join('')}${o && ![0, 15, 25, 50, 100].includes(o.max) ? `<option value="${o.max}" selected>up to $${o.max}</option>` : ''}</select></div>`; }).join('') + '</div>';
  }
  function wireStanding(c) {
    if (!sim || !c.querySelectorAll) return;
    c.querySelectorAll('[data-standing]').forEach(el => el.onchange = () => { const k = el.dataset.standing, mx = c.querySelector('[data-standmax="' + k + '"]'); Sim.setStanding(sim, k, el.value || null); if (mx) { mx.disabled = !el.value; if (el.value) mx.value = String(sim.standing[k].max); } sfx('ui'); });
    c.querySelectorAll('[data-standmax]').forEach(el => el.onchange = () => { const k = el.dataset.standmax, o = sim.standing && sim.standing[k]; if (o) Sim.setStanding(sim, k, o.k, +el.value); sfx('ui'); });
  }
  function settingsModal(after) {
    // Sections are <section class="set-sec" data-sec="..."> so other lanes can add rows. Rows marked data-ui-setting="key" are wired by ui.js.
    // Audio slots: data-audio-setting="musicVolume|sfxVolume" are saved into settings by ui.js; src/audio.js reads settings.volume (master), settings.musicVolume, settings.sfxVolume.
    openModal(`<h2>Settings</h2>
      <section class="set-sec" data-sec="audio"><h4>Audio</h4>
      <div class="row"><label for="s-vol">Master volume <b id="s-volv">${settings.volume}</b></label><input id="s-vol" type="range" min="0" max="100" value="${settings.volume}" data-audio-slot="master"></div>
      <div class="row"><label for="s-mus">Music <b data-val-for="musicVolume">${settings.musicVolume == null ? 70 : settings.musicVolume}</b></label><input id="s-mus" type="range" min="0" max="100" value="${settings.musicVolume == null ? 70 : settings.musicVolume}" data-audio-slot="music" data-audio-setting="musicVolume"></div>
      <div class="row"><label for="s-sfx">Sound effects <b data-val-for="sfxVolume">${settings.sfxVolume == null ? 70 : settings.sfxVolume}</b></label><input id="s-sfx" type="range" min="0" max="100" value="${settings.sfxVolume == null ? 70 : settings.sfxVolume}" data-audio-slot="sfx" data-audio-setting="sfxVolume"></div>
      <div class="row"><label for="s-mute">Mute all sound</label><input id="s-mute" type="checkbox" ${settings.muted ? 'checked' : ''}></div></section>
      <section class="set-sec" data-sec="display"><h4>Display</h4>
      <div class="row"><label for="s-fs">Fullscreen</label><input id="s-fs" type="checkbox" ${settings.fullscreen ? 'checked' : ''}></div>
      <div class="row"><label for="s-uis">Interface size <b data-val-for="uiScale" data-fmt="pct">${Math.round((settings.uiScale || 1) * 100)}%</b></label><input id="s-uis" type="range" min="0.8" max="1.5" step="0.05" value="${settings.uiScale || 1}" data-ui-setting="uiScale" data-kind="number"></div>
      <div class="row"><label for="s-fps">Frame rate limit</label><select id="s-fps" data-ui-setting="fpsCap" data-kind="number"><option value="0">Match display (vsync)</option><option value="60">60 FPS</option><option value="30">30 FPS (battery saver)</option></select></div>
      <div class="row"><label for="s-hd">Sharp rendering on high-DPI screens (slower)</label><input id="s-hd" type="checkbox" data-ui-setting="hiDpi" data-kind="bool"></div>
      <div class="row"><label for="s-lang">Language</label><select id="s-lang" data-ui-setting="lang" data-kind="string"><option value="en">English</option><option value="" disabled>More languages coming soon</option></select></div></section>
      <section class="set-sec" data-sec="game"><h4>Gameplay</h4>
      <div class="row"><label for="s-th">Show guest thoughts</label><input id="s-th" type="checkbox" ${settings.thoughts ? 'checked' : ''}></div>
      <div class="row"><label for="s-cbub" title="Thought bubbles become a single emoji instead of a sentence">Compact thought bubbles (icons only)</label><input id="s-cbub" type="checkbox" ${settings.compactBubbles ? 'checked' : ''}></div>
      <div class="row"><label for="s-conf" title="Buttons that spend or sell (repair, buy, hire, fire, sell, land) need a second tap within 3 seconds">Tap twice to spend money</label><input id="s-conf" type="checkbox" ${settings.confirmSpend !== false ? 'checked' : ''}></div>
      <div class="row"><label for="s-3d" title="The same game drawn in 3D (Babylon.js). Needs a newer phone or computer; you can switch back any time.">3D view (try it)</label><input id="s-3d" type="checkbox" ${settings.view3d ? 'checked' : ''}></div>
      <div class="row"><label for="s-all" title="Every number, toast, banner and card while you play, the way the game used to be. Off: calm play, where you tap things on the floor to fix them and read about the day at closing time.">Show me everything (all toasts, cards and numbers)</label><input id="s-all" type="checkbox" ${settings.showAll ? 'checked' : ''}></div>
      ${sim ? standingRows() : ''}
      <div class="row"><label for="s-tick" title="A small tick at the top after each autosave. Autosave itself is always on.">Show &#10003; Saved after each autosave</label><input id="s-tick" type="checkbox" ${settings.saveTick !== false ? 'checked' : ''}></div>
      <div class="row"><label for="s-adv" title="Coach Spare suggests the single most useful next step, with a button to do it">Show Coach Spare tips</label><input id="s-adv" type="checkbox" ${settings.advisor !== false ? 'checked' : ''}></div>
      <div class="row"><label for="s-adv2" title="Show every Data tab and every goal from the start, instead of revealing them as they become relevant">Advanced view (show every screen from the start)</label><input id="s-adv2" type="checkbox" ${settings.advancedView ? 'checked' : ''}></div>
      <div class="row"><label for="s-bowl" title="Watchable: every bowler stands up, gets the ball, lines up, bowls, reacts and sits down (a game for 2 is about an in-game hour). Quick: the same, twice as fast, so lanes turn over faster.">Bowling pace</label><select id="s-bowl" data-ui-setting="bowlPace" data-kind="text"><option value="watch">Watchable</option><option value="quick">Quick</option></select></div>
      <div class="row"><label for="s-edge">Scroll the view when the mouse touches the screen edge</label><input id="s-edge" type="checkbox" data-ui-setting="edgePan" data-kind="bool"></div>
      <div class="row"><label for="s-wasd">WASD moves the camera (D then pans right; Data moves to Shift+D)</label><input id="s-wasd" type="checkbox" data-ui-setting="wasd" data-kind="bool"></div></section>
      <section class="set-sec" data-sec="access"><h4>Accessibility</h4>
      <div class="row"><label for="s-cb">Colour-blind friendly palette (blue / orange, plus shapes)</label><input id="s-cb" type="checkbox" ${settings.colorblind ? 'checked' : ''}></div>
      <div class="row"><label for="s-bt">Larger interface text</label><input id="s-bt" type="checkbox" ${settings.bigText ? 'checked' : ''}></div>
      <div class="row"><label for="s-rm">Reduce motion (no confetti, pulses or flashing)</label><input id="s-rm" type="checkbox" ${settings.reduceMotion ? 'checked' : ''}></div></section>
      <div class="btnrow"><button id="s-keys">Controls...</button><button id="s-tut">Replay tutorial</button></div>
      <button id="m-ok" class="big">Back</button>`, (c) => {
      c.querySelector('#s-vol').oninput = (e) => { settings.volume = +e.target.value; c.querySelector('#s-volv').textContent = settings.volume; Platform.saveSettings(settings); GA.configure(settings); };
      { const ms = c.querySelector('#s-mus'), fx = c.querySelector('#s-sfx'), mu = c.querySelector('#s-mute'); // music / sfx / mute (ui.js may also persist these; both write the same fields)
        const lbl = (k, v) => { const b = c.querySelector('[data-val-for="' + k + '"]'); if (b) b.textContent = v; };
        if (ms) ms.addEventListener('input', (e) => { settings.musicVolume = +e.target.value; lbl('musicVolume', settings.musicVolume); Platform.saveSettings(settings); GA.configure(settings); });
        if (fx) { fx.addEventListener('input', (e) => { settings.sfxVolume = +e.target.value; lbl('sfxVolume', settings.sfxVolume); Platform.saveSettings(settings); GA.configure(settings); }); fx.addEventListener('change', () => sfx('ui')); }
        if (mu) mu.addEventListener('change', (e) => { settings.muted = e.target.checked; Platform.saveSettings(settings); GA.configure(settings); }); }
      c.querySelector('#s-vol').onchange = () => sfx('ui');
      c.querySelector('#s-th').onchange = (e) => { settings.thoughts = e.target.checked; Platform.saveSettings(settings); };
      c.querySelector('#s-cbub').onchange = (e) => { settings.compactBubbles = e.target.checked; Platform.saveSettings(settings); };
      { const cf = c.querySelector('#s-conf'); if (cf) cf.onchange = (e) => { settings.confirmSpend = e.target.checked; Platform.saveSettings(settings); }; }
      { const v3 = c.querySelector('#s-3d'); if (v3) v3.onchange = (e) => setView3d(e.target.checked); }
      { const sa = c.querySelector('#s-all'); if (sa) sa.onchange = (e) => { settings.showAll = e.target.checked; Platform.saveSettings(settings); applyAccess(); advSig = ''; goalSig = ''; deskSig = ''; if (sim) refreshAll(true); }; }
      wireStanding(c);
      { const tk = c.querySelector('#s-tick'); if (tk) tk.onchange = (e) => { settings.saveTick = e.target.checked; Platform.saveSettings(settings); }; }
      c.querySelector('#s-adv').onchange = (e) => { settings.advisor = e.target.checked; Platform.saveSettings(settings); advSig = ''; if (sim && curTri) renderAdvisor(); };
      c.querySelector('#s-adv2').onchange = (e) => { settings.advancedView = e.target.checked; Platform.saveSettings(settings); goalSig = ''; advSig = ''; if (sim) { refreshAlerts(true); refreshGoals(); } };
      c.querySelector('#s-fs').onchange = (e) => { settings.fullscreen = e.target.checked; Platform.setFullscreen(settings.fullscreen); Platform.saveSettings(settings); };
      c.querySelector('#s-cb').onchange = (e) => { settings.colorblind = e.target.checked; Platform.saveSettings(settings); applyAccess(); };
      c.querySelector('#s-bt').onchange = (e) => { settings.bigText = e.target.checked; Platform.saveSettings(settings); applyAccess(); };
      c.querySelector('#s-rm').onchange = (e) => { settings.reduceMotion = e.target.checked; Platform.saveSettings(settings); applyAccess(); };
      c.querySelector('#s-keys').onclick = () => { sfx('ui'); closeModal(); controlsModal(() => settingsModal(after)); };
      c.querySelector('#s-tut').onclick = () => { sfx('ui'); if (!sim) { settings.tutorialDone = false; Platform.saveSettings(settings); say('Coach Spare will greet you in your next new game.'); return; } closeModal(); if (TUT.every(st => st.done(sim))) say('Coach Spare: You have already done everything I know. Show-off.'); else { settings.tutorialDone = false; Platform.saveSettings(settings); startTutorial(); } if (after) after(); };
      c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); if (after) after(); };
    });
  }
  // Rebindable controls: click an action, press the new key.
  let rebinding = null;
  function controlsModal(after) {
    const draw = () => `<h2>Controls</h2><p class="muted">Click a key, then press the new one. Esc cancels. Arrow keys always pan; Esc always opens the menu.</p><table>` +
      KEY_ACTIONS.map(([a, n]) => `<tr><td>${n}</td><td><button data-rebind="${a}" style="min-width:90px">${rebinding === a ? 'Press a key...' : keyLabel(settings.keys[a])}</button></td></tr>`).join('') +
      `</table><button id="c-reset">Reset to defaults</button><button id="m-ok" class="big">Done</button>`;
    const wire = (c) => {
      c.querySelectorAll('[data-rebind]').forEach(b => b.onclick = () => { rebinding = b.dataset.rebind; sfx('ui'); c.innerHTML = draw(); wire(c); });
      c.querySelector('#c-reset').onclick = () => { settings.keys = Object.assign({}, Platform.DEFAULT_KEYS); Platform.saveSettings(settings); rebinding = null; sfx('ui'); c.innerHTML = draw(); wire(c); };
      c.querySelector('#m-ok').onclick = () => { rebinding = null; sfx('ui'); closeModal(); if (after) after(); };
    };
    openModal(draw(), wire);
  }
  function captureKey(e) { // runs in the capture phase while a binding is being chosen
    if (!rebinding) return false;
    if (e.preventDefault) e.preventDefault(); if (e.stopPropagation) e.stopPropagation();
    const a = rebinding, c = $('modalcard');
    const finish = () => { rebinding = null; if (c) { c.innerHTML = c.innerHTML; } };
    if (e.key === 'Escape') { rebinding = null; refreshControls(); return true; }
    if (['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'Enter', 'CapsLock'].includes(e.key) || e.key.startsWith('Arrow')) { toast('That key is reserved.'); return true; }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const clash = Object.keys(settings.keys).find(o => o !== a && settings.keys[o] === k);
    if (clash) settings.keys[clash] = settings.keys[a];     // swap so nothing is left unbound
    settings.keys[a] = k; Platform.saveSettings(settings); rebinding = null; refreshControls(); sfx('ui'); return true;
  }
  function refreshControls() { // re-render the Controls screen in place
    const c = $('modalcard'); if (!c || !c.querySelector('[data-rebind]')) return;
    c.querySelectorAll('[data-rebind]').forEach(b => { b.textContent = rebinding === b.dataset.rebind ? 'Press a key...' : keyLabel(settings.keys[b.dataset.rebind]); });
  }
  window.addEventListener('keydown', (e) => { captureKey(e); }, true);
  // ------------------------------------------------------------------ autosave (Dec 11 2026)
  // Andy: "We need a better auto save feature for bowling. We forget to save or it closes and we lose the whole campaign."
  // The whole game (Sim.serialize: the map, the day, goals and medals so far, the situation and its state, contracts,
  // staff and their quirks) goes to the autosave and its backups (Platform.autosave): at every day's end, every in-game
  // hour, soon after any build, purchase, hire, fire, booking or goal, every 10 s of play (and shelf.js quickSave's minute), and at
  // once, synchronously, when the page is hidden or closed (an iPhone often skips beforeunload, so pagehide and
  // visibilitychange both save). Writes are spread out (at most one every AUTO_GAP ms, outside the frame) so play never
  // stutters, and a save with nothing new since the last one is skipped. Saving only reads the game (serialize copies),
  // so a saved game plays on exactly as it would have. Manual slots stay the snapshots the player made.
  const AUTO_GAP = 2500, AUTO_BEAT = 10000, AUTO_HOUR = 10; // one in-game hour in sim seconds (Sim.clockHM: 6 game minutes a sim second)
  const AUTO_EV = { star: 1, scenario: 1, contract: 1, tourney: 1, ach: 1, sit: 1, run: 1 };
  // the Sim calls the player makes (build, buy, hire, fire, book, sign...): each one is saved soon after
  const AUTO_CALLS = ['place', 'sell', 'move', 'rotate', 'buyPlot', 'setPrice', 'repairManual', 'hire', 'fire', 'setAuto', 'trainStaff', 'raiseStaff', 'startTournament', 'buyStock', 'setMenu', 'bookContract', 'cancelContract', 'declineOffer', 'signAd', 'declineAd', 'cancelAd', 'buyPrize', 'checkIn', 'decorate', 'undecorate', 'answerAsk', 'runPromo', 'renew', 'restore', 'setPolicy', 'crewHire', 'buyProStock', 'setShift', 'setDaysOff', 'sendBreak', 'sendHome', 'setCell', 'copyRota', 'swapRota', 'fillHoles', 'planWeek', 'answerRequest', 'callIn', 'handleProblem', 'ignoreProblem', 'setStanding', 'scheduleCoupon', 'cancelCoupon', 'moveBooking', 'deskBook', 'assignJob', 'unassignJob', 'moveJob', 'setCourse', 'upgrade', 'setMusic', 'rinkEvent', 'licenseFilm', 'cinemaEvent', 'theaterSet', 'theaterRestock', 'sitChoose', 'setEarn', 'setCosmicPrice', 'setCosmicStart', 'bookLate', 'cancelLate', 'askLate', 'fillLate', 'askOvertime', 'requestOT', 'fillHole', 'finishOwnerMatch', 'playOwnerMatch'];
  for (const name of AUTO_CALLS) { const f = Sim[name]; if (typeof f !== 'function' || f.__autosave) continue;
    const w = function (s) { const r = f.apply(this, arguments); if (s && s === sim && mode === 'play' && !(r && r.ok === false)) { autoDirty = true; autosaveSoon(name); } return r; };
    w.__autosave = true; Sim[name] = w; }
  let autoT = 0, autoLast = -1e9, autoDirty = false, autoSimT = -1, autoHour = -1, tickAt = -1e9, saveWarned = false, lastSave = null;
  function autoReset() { if (autoT) { clearTimeout(autoT); autoT = 0; } autoDirty = true; autoSimT = -1; autoHour = sim ? Math.floor(sim.dayTime / AUTO_HOUR) : -1; }
  function autosaveSoon(why) {
    if (mode !== 'play' || !sim) return; autoDirty = true; if (autoT) return;
    autoT = setTimeout(() => { autoT = 0; autosaveNow(why); }, Math.max(400, AUTO_GAP - (performance.now() - autoLast)));
  }
  function autosaveNow(why) {
    if (autoT) { clearTimeout(autoT); autoT = 0; }
    if (mode !== 'play' || !sim || (sim.bankrupt && why !== 'dayend') || !Number.isFinite(sim.cash) || !Number.isFinite(sim.dayTime)) return false; // never put a broken game over a good save (a bankruptcy is saved at the day's end, as before)
    if (!autoDirty && sim.time === autoSimT && why !== 'dayend') return true; // nothing new since the last save
    let json; try { json = Sim.serialize(sim); } catch (e) { return false; }
    const r = Platform.autosave(json);
    autoLast = performance.now(); autoSimT = sim.time; autoDirty = false; lastSave = r;
    if (!r.ok) { saveWarn(); return false; }
    try { savedTick(why); } catch (e) { /* the tick is a nicety: never let it stop the game */ } return true;
  }
  // "✓ Saved" in the top bar for a moment, so players can trust it (Settings can hide it; autosave stays on). Not more than
  // one every 8 s while building, and never for the save made as the page goes away.
  function savedTick(why) {
    if (why === 'leave' || settings.saveTick === false || document.hidden) return; const now = performance.now(); if (now - tickAt < 8000 && why !== 'dayend') return; tickAt = now;
    const el = $('savetick'); if (!el || !el.classList || !placeTick(el)) return; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(savedTick.t); savedTick.t = setTimeout(() => el.classList.remove('on'), 1800);
  }
  // the tick goes in the free space just left of the speed buttons, on the same row (a phone's bar wraps onto two rows,
  // and what sits where changes with the alerts); where only a little room is left it is just "✓", and where there is
  // none it is not drawn, so it never covers a number or a button
  function placeTick(el) {
    const bar = $('topbar'), sp = $('speeds'); if (!bar || !sp || !bar.getBoundingClientRect) return false;
    const B = bar.getBoundingClientRect(), S = sp.getBoundingClientRect(); if (!S.width) return false;
    let right = B.left + 4;
    for (const c of Array.from(bar.children)) { if (c === el || c === sp || (c.classList && c.classList.contains('spacer'))) continue; const r = c.getBoundingClientRect();
      if (!r.width || r.left >= S.left || r.bottom <= S.top + 2 || r.top >= S.bottom - 2) continue; right = Math.max(right, r.right); }
    const gap = S.left - right - 12;
    el.textContent = '\u2713 Saved'; el.setAttribute('aria-label', 'Saved'); if (el.offsetWidth > gap) el.textContent = '\u2713'; if (el.offsetWidth > gap) return false;
    el.style.left = (right - B.left + 8) + 'px'; el.style.top = (S.top - B.top + S.height / 2) + 'px'; return true;
  }
  // one clear warning when this browser cannot save (Safari private mode, blocked or full storage): a banner over the floor
  // with a close button, and a line on the title screen
  const SAVE_OFF = 'Saving is off in this browser: use a normal tab';
  function saveWarn() {
    const t = $('t-savewarn'); if (t && t.classList) { t.textContent = '\u26A0 ' + SAVE_OFF; t.classList.remove('hidden'); }
    if (saveWarned || mode !== 'play') return; saveWarned = true;
    const st = $('stage'); if (!st || !st.appendChild || !document.createElement) return;
    const b = document.createElement('div'); if (!b.setAttribute || !b.querySelector) return; b.id = 'savewarn'; b.setAttribute('role', 'alert');
    b.innerHTML = '<span>\u26A0 ' + SAVE_OFF + '. Your progress will be lost when this tab closes.</span><button type="button" aria-label="Close this warning">OK</button>';
    b.querySelector('button').onclick = () => { sfx('ui'); b.remove(); }; st.appendChild(b);
  }
  const agoText = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return !t ? 'a moment ago' : m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  const saveName = (f) => f.run ? f.run.name : f.scenario && Sim.SCENARIOS[f.scenario] ? Sim.SCENARIOS[f.scenario].name : 'Free play';
  const slotName = (id, cap) => id === 'auto' ? 'Autosave' : id === Platform.KEPT ? (cap ? 'Kept campaign' : 'the Kept campaign slot') : (cap ? 'Slot ' : 'slot ') + id;
  // the title's first big button: "Continue: <map> · Day N · saved 2 min ago" whenever there is an autosave
  async function refreshContinue() {
    const btn = $('t-continue'); if (!btn) return;
    let f = null; try { const str = await Platform.loadGame('auto'); if (str) { const o = JSON.parse(str); f = { name: saveName(o), day: o.day, at: Platform.lastLoad ? Platform.lastLoad.at : Platform.autoMeta().at }; } } catch (e) { f = null; }
    if (!f) { btn.style.display = 'none'; if (btn.classList) btn.classList.add('hidden'); }
    else { btn.style.display = ''; if (btn.classList) btn.classList.remove('hidden'); btn.innerHTML = '<span class="ct-h">Continue:</span> <span class="ct-d">' + escHTML(f.name) + ' \u00B7 Day ' + f.day + ' \u00B7 saved ' + agoText(f.at) + '</span>'; if (btn.setAttribute) btn.setAttribute('aria-label', 'Continue: ' + f.name + ', day ' + f.day + ', saved ' + agoText(f.at)); }
    if (!Platform.storageOk()) saveWarn();
    if (window.__pinwheelShelfSync) window.__pinwheelShelfSync();
  }
  const escHTML = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Starting a new game (or loading a slot) when the autosave holds a campaign in progress asks once, and keeps that
  // campaign in a slot first, never overwriting it silently: the slot that already holds exactly this save, else the
  // first empty slot, else the Kept campaign slot (the card says when that replaces an older kept campaign).
  // loadId: the slot about to load (loading a slot that holds this very save asks nothing: nothing is lost).
  function keepCampaignThen(go, loadId) {
    if (mode === 'play' && sim) autosaveNow('switch');
    const r = Platform.loadAuto(null); let o = null; try { o = r && JSON.parse(r.json); } catch (e) { o = null; }
    if (!o || o.scDone || o.scFailed || o.bankrupt || (o.run && o.run.done)) { go(); return; } // nothing in progress to lose
    const copy = Platform.findCopy(r.json);
    if (loadId && copy) { go(); return; }
    const slot = copy || Platform.freeSlot(); if (!slot) { go(); return; }
    const replaces = !copy && slot === Platform.KEPT && Platform.hasSaveSync(Platform.KEPT);
    const what = saveName(o) + ' \u00B7 Day ' + o.day;
    openModal(`<h2>${loadId ? 'Load ' + slotName(loadId) + '?' : 'Start over?'}</h2><p class="keep-p">Your current campaign is autosaved in <b>${slotName(slot)}</b>: ${escHTML(what)}. Load Game brings it back any time.</p>${replaces ? '<p class="muted">That slot already holds an older kept campaign; this one takes its place.</p>' : ''}
      <button id="m-go" class="big">${loadId ? 'Load it' : 'Start a new game'}</button><button id="m-no">Keep playing my campaign</button>`, (c) => {
      c.querySelector('#m-go').onclick = () => { sfx('ui'); closeModal();
        if (!copy && !Platform.copySave('auto', slot)) { say('Could not keep your campaign (' + (Platform.lastError || 'storage error') + '). Use Save As first.'); return; }
        go(); };
      c.querySelector('#m-no').onclick = () => { sfx('ui'); closeModal(); };
    });
  }
  // leaving: the page hidden (app switch, lock, tab change) or closed. Synchronous, so it is written before the page freezes.
  if (window.addEventListener) window.addEventListener('pagehide', () => autosaveNow('leave'));
  if (document.addEventListener) document.addEventListener('visibilitychange', () => { if (document.hidden) autosaveNow('leave'); });
  async function saveNow() { // autosave + the active manual slot (if any)
    const json = Sim.serialize(sim); let ok = await Platform.saveGame(json, 'auto');
    if (curSlot !== 'auto') ok = (await Platform.saveGame(json, curSlot)) && ok; return ok;
  }
  const when = (t) => { if (!t) return ''; try { const d = new Date(t); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  async function slotsModal(kind, after) { // kind: 'load' | 'save'
    const ids = ['auto'].concat(Platform.SLOTS), infos = [];
    if (await Platform.hasSave(Platform.KEPT)) ids.push(Platform.KEPT); // a campaign kept when a new game started (Dec 11 2026)
    for (const id of ids) infos.push(await Platform.slotInfo(id));
    const rows = ids.map((id, i) => {
      const f = infos[i], name = slotName(id, true);
      const sum = !f ? '<span class="muted">Empty</span>' : f.bad ? '<span class="neg">Unreadable save</span>' : `Day ${f.day} &middot; ${money(f.cash)} &middot; ${f.stars}/5 stars &middot; rating ${f.rating}${f.scenario ? ' &middot; ' + f.scenario : ''}<br><small class="muted">${when(f.savedAt)}</small>`;
      let btn = '';
      if (kind === 'load') btn = `<button data-slot="${id}" ${(!f || f.bad) ? 'disabled' : ''}>Load</button>`;
      else if (id !== 'auto' && id !== Platform.KEPT) btn = `<button data-slot="${id}">${f ? 'Overwrite' : 'Save here'}</button>`;
      return `<tr><td><b>${name}</b><br>${sum}</td><td>${btn}</td></tr>`;
    }).join('');
    openModal(`<h2>${kind === 'load' ? 'Load Game' : 'Save As'}</h2><table>${rows}</table><button id="m-ok" class="big">Back</button>`, (c) => {
      c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); if (after) after(); };
      c.querySelectorAll('[data-slot]').forEach(b => b.onclick = async () => {
        const id = b.dataset.slot; sfx('ui');
        if (kind === 'load') { closeModal(); if (id === 'auto') await startContinue(id); else keepCampaignThen(() => startContinue(id), id); }
        else { const ok = await Platform.saveGame(Sim.serialize(sim), id); if (ok) curSlot = id; say(ok ? 'Saved to slot ' + id : 'Save failed'); closeModal(); if (after) after(); }
      });
    });
  }
  function pauseMenu() {
    if (modalOpen) return;
    GA.cue('calm');
    openModal(`<h2>Paused</h2>
      <button id="m-res" class="big">Resume</button><button id="m-save">Save Game${curSlot === 'auto' ? '' : ' (slot ' + curSlot + ')'}</button>
      <button id="m-saveas">Save As...</button><button id="m-load">Load Game</button>
      <button id="m-set">Settings</button><button id="m-how">How to Play</button>
      <button id="m-main">Save &amp; Main Menu</button><button id="m-quit">Quit to Desktop</button>`, (c) => {
      c.querySelector('#m-res').onclick = () => { sfx('ui'); closeModal(); };
      c.querySelector('#m-save').onclick = async () => { const ok = await saveNow(); say(ok ? 'Game saved' : 'Save failed'); sfx('ui'); };
      c.querySelector('#m-saveas').onclick = () => { closeModal(); slotsModal('save', pauseMenu); };
      c.querySelector('#m-load').onclick = () => { closeModal(); slotsModal('load', pauseMenu); };
      c.querySelector('#m-set').onclick = () => { closeModal(); settingsModal(pauseMenu); };
      c.querySelector('#m-how').onclick = () => { closeModal(); howToPlay(); };
      c.querySelector('#m-main').onclick = async () => { const ok = await saveNow(); if (!ok) { say('Could not save (' + (Platform.lastError || 'unknown problem') + '). Staying here so you do not lose your fun center. Try Save As, or free some disk space.'); return; } closeModal(); toTitle(); };
      c.querySelector('#m-quit').onclick = async () => { await saveNow(); Platform.quit(); };
    });
  }
  // Closing time in calm play: the day's report is the logbook (Andy, Dec 7 2026). Top: money and rating. Then "Didn't
  // get fixed today", worst first, each with a plain suggestion and, where it is quick, a one-tap fix. Then the day's log.
  const LOG_NAMES = { problems: 'Guest problems', thefts: 'Thefts', marge: 'Marge', staff: 'Staff news', events: 'Events' };
  // Dec 8 2026 (Andy: "the end of day reports are amazing, but its hard to read them or know what to do ... focus only on
  // things I can do ... organize the plans into do now, do tomorrow, or assign to one of the staff"): money and rating at
  // the top, then Today's wins, then three groups of one-tap actions (Clarity.reportPlan): Do now, Do tomorrow / plan,
  // Assign to staff. At most 6 items show before "Show more". The whole log (and the books) is folded away below.
  function journalReport(r) {
    GA.cue('calm'); ensureDec8Css();
    const J = Clarity.dayJournal(sim, r), P = Clarity.reportPlan(sim, r), done = {}, open = {}; let showAll = false;
    const groups = [['doNow', '✅ Do now', 'One tap, right now.'], ['plan', '\u{1F4C5} Do tomorrow', 'Builds your plan: they go on Your list or the calendar.'], ['assign', '\u{1F477} Assign to staff', 'Someone else handles it from now on.']];
    const draw = () => {
      const rc = J.ratingChange; let shown = 0, hidden = 0, body = '';
      for (const [k, title, sub] of groups) { const items = P[k]; if (!items.length) continue; let g = '';
        items.forEach((it, i) => { if (!showAll && shown >= 6 && !it.job) { hidden++; return; } shown++; const key = k + i; // (a job for a worker's next shift always shows: Dec 9 2026)
          const ok = done[key] || it.done; // Dec 9 2026: "Someone else" opens the others on that job; a job already on someone's list says so
          g += `<div class="ritem"><b>${it.icon} ${it.text}</b>${it.tip ? `<div class="tip">${it.tip}</div>` : ''}<div class="acts">${ok ? `<span class="pos" style="font-weight:800;align-self:center">✓ ${ok}</span>` : ''}${done[key] ? '' : it.acts.map((a, j) => (it.done && a.kind !== 'other') ? '' : `<button class="${a.kind === 'open' ? '' : a.kind}" data-ra="${key}:${j}"${a.kind === 'other' ? ` aria-expanded="${!!open[key]}"` : ''}>${a.kind === 'other' ? (open[key] ? '▴ ' : '▾ ') : a.kind === 'assign' && a.act && a.act.k === 'assign' ? '\u{1F4CB} ' : ''}${a.label}</button>` + (a.kind === 'other' && open[key] ? `<div class="others">${a.others.map((o, m) => `<button class="assign" data-rao="${key}:${j}:${m}">\u{1F4CB} Assign to ${o.label}</button>`).join('')}</div>` : '')).join('')}</div></div>`; });
        if (g) body += `<h3>${title}</h3><div class="rsub">${sub}</div>` + g; }
      const cats = {}; for (const e of J.log) (cats[e.cat] = cats[e.cat] || []).push(e);
      const logHtml = Object.keys(LOG_NAMES).filter(k => cats[k]).map(k => `<details style="text-align:left;margin:3px 0"><summary style="cursor:pointer"><b>${LOG_NAMES[k]}</b> <span class="muted">(${cats[k].length})</span></summary>${cats[k].slice(-40).map(e => `<div class="review"><span class="muted">${Sim.clockOf ? Sim.clockOf(e.t) : ''}</span> ${e.icon} ${e.text}</div>`).join('')}</details>`).join('');
      return `<div class="rpt"><h2>Day ${r.day}: closing time</h2><p style="margin:2px 0 8px;font-size:17px"><b>${J.headline}</b></p>
        <div style="display:flex;gap:8px;justify-content:center;margin-bottom:8px"><div style="flex:1;background:var(--panel2);border-radius:10px;padding:8px 4px"><div class="muted" style="font-size:13px">Money made</div><div class="${r.net >= 0 ? 'pos' : 'neg'}" style="font-size:26px;font-weight:800">${money(r.net)}</div></div><div style="flex:1;background:var(--panel2);border-radius:10px;padding:8px 4px"><div class="muted" style="font-size:13px">Guest rating</div><div style="font-size:26px;font-weight:800">${J.rating} <span class="${rc >= 0 ? 'pos' : 'neg'}" style="font-size:16px">${rc >= 0 ? '+' : ''}${rc}</span></div></div></div>
        ${incomeHTML(r.inc, { more: true, empty: false })}${cosmicRowHTML(r)}${lateRowHTML(r)}
        ${P.wins.length ? `<div class="wins"><div style="font-size:16px;font-weight:900">\u{1F389} Today's wins</div>${P.wins.map(w => `<div>${w.icon} ${w.text}</div>`).join('')}</div>` : ''}
        ${jobSumHTML()}
        ${P.lanes ? `<div class="lanes">\u{1F3B3} ${P.lanes} <button class="small" data-rlanes="1" style="width:auto;display:inline-block;min-height:32px;padding:2px 10px;margin:0 0 0 4px">Lane schedule</button></div>` : ''}
        ${body || '<h3>Nothing to fix tonight. Enjoy it.</h3>'}
        ${hidden ? `<button id="m-daymore" class="small" style="width:auto;display:inline-block;min-height:44px">Show ${hidden} more</button>` : showAll && shown > 6 ? '<button id="m-daymore" class="small" style="width:auto;display:inline-block;min-height:44px">Show fewer</button>' : ''}
        <details style="text-align:left;margin:10px 0 6px"><summary class="muted" style="cursor:pointer;font-size:15px">See the whole day's log</summary>${logHtml || '<p class="muted">A quiet day.</p>'}<h4 style="margin:8px 0 2px">The books</h4><table><tr><td>Ticket &amp; snack income</td><td>${money(r.income)}</td></tr><tr><td>Staff wages</td><td>-${money(r.wages)}</td></tr><tr><td>Upkeep &amp; stocking</td><td>-${money(r.upkeep)}</td></tr><tr><td>Cash</td><td>${money(r.cash)}</td></tr><tr><td>Guests served (total)</td><td>${r.served}</td></tr></table></details>
        <button id="m-ok" class="big">Open for Day ${r.day + 1}</button></div>`;
    };
    // who has jobs for the next shift (Dec 9 2026, Andy: "we give the handyman his order for the next time he's in")
    const jobSumHTML = () => { const Q = Sim.jobQueues(sim); return Q.length ? `<div class="jobsum">${Q.map(q => `<div>\u{1F4CB} <b>${STAFF_DEFS[q.type].name} ${q.name.split(' ')[0]}</b>: ${q.jobs.length} job${q.jobs.length > 1 ? 's' : ''} ${q.now && sim.dayTime >= 2 ? 'now' : 'for the next shift (' + Clarity.whenShort(q.when) + ')'}: ${q.jobs.map(j => j.text).join(', ')}</div>`).join('')}</div>` : ''; };
    const wire = (c) => {
      c.classList.add('rptc');
      c.querySelectorAll('[data-rao]').forEach(b => b.onclick = () => {
        const [key, j, m] = b.dataset.rao.split(':'), k = key.replace(/\d+$/, ''), it = P[k][+key.slice(k.length)], a = it && it.acts[+j], o = a && a.others && a.others[+m]; if (!o) return;
        const res = Clarity.perform(sim, o.act); sfx(res.ok ? 'build' : 'bad'); say(res.msg); if (res.ok) { done[key] = res.msg.replace(/\.$/, ''); open[key] = false; }
        c.innerHTML = draw(); wire(c); refreshAll(true); refreshTodo(true); });
      c.querySelectorAll('[data-ra]').forEach(b => b.onclick = () => {
        const [key, j] = b.dataset.ra.split(':'), k = key.replace(/\d+$/, ''), it = P[k][+key.slice(k.length)], a = it && it.acts[+j]; if (!a) return;
        let res;
        if (a.kind === 'other') { open[key] = !open[key]; sfx('ui'); c.innerHTML = draw(); wire(c); return; }
        if (a.todo) { res = Clarity.planIt(sim, a.todo); if (res.ok) res.msg = 'On your list for tomorrow'; }
        else if (a.fix) res = Clarity.dayFix(sim, a.fix);
        else if (a.act && ['tool', 'cal', 'data', 'staff', 'lanes', 'fz'].includes(a.act.k)) { sfx('ui'); c.classList.remove('rptc'); closeModal(); const pl = a.act.k === 'tool' ? actPlace({ act: a.act }) : null; if (pl) flyThen(pl.at, () => uiAct(a.act, pl.spot)); else uiAct(a.act); refreshAll(true); return; }
        else if (a.act) res = Clarity.perform(sim, a.act);
        sfx(res && res.ok ? 'build' : 'bad'); say(res ? res.msg : 'Nothing to do.'); if (res && res.ok) done[key] = res.msg.replace(/\.$/, '');
        c.innerHTML = draw(); wire(c); refreshAll(true); refreshTodo(true); });
      const more = c.querySelector('#m-daymore'); if (more) more.onclick = () => { showAll = !showAll; sfx('ui'); c.innerHTML = draw(); wire(c); };
      const ln = c.querySelector('[data-rlanes]'); if (ln) ln.onclick = () => { sfx('ui'); c.classList.remove('rptc'); closeModal(); calendarModal({ tab: 'lanes' }); };
      c.querySelectorAll('[data-dtabgo]').forEach(b => b.onclick = () => { sfx('ui'); c.classList.remove('rptc'); closeModal(); dataModal(b.dataset.dtabgo); }); // Income > More ways to earn (Dec 10 2026)
      c.querySelector('#m-ok').onclick = () => { sfx('ui'); c.classList.remove('rptc'); closeModal(); };
    };
    Clarity.newDay(sim);
    openModal(draw(), wire);
  }
  // tonight's cosmic bowling in the closing report (Dec 12 2026): games, takings, what the cosmic price brought, grumbles
  function cosmicRowHTML(r) {
    const c = r && r.cosmic; if (!c || !(c.games || c.late || c.dark)) return '';
    return `<div class="cosrow"><span>${Clarity.cosmicNight(c)}</span><button class="small" data-dtabgo="money">\u{1F319} Cosmic price</button></div>`;
  }
  function dayReport(r) {
    if (calm() && sim) { journalReport(r); return; }
    if (sim) Clarity.newDay(sim);
    GA.cue('calm');
    const cls =r.net >= 0 ? 'pos' : 'neg', R = sim ? Clarity.dayReport(sim, r) : null;
    if (R) { // simplified: headline, three key numbers, tomorrow's tip; the full books are one click away
      openModal(`<h2>Day ${r.day} Report</h2><p style="font-size:18px;margin:2px 0 10px"><b>${R.headline}</b></p>
        <div style="display:flex;gap:8px;justify-content:center;margin-bottom:10px">${R.keys.map(k => `<div style="flex:1;background:var(--panel2);border-radius:10px;padding:8px 4px"><div class="muted" style="font-size:12px">${k.label}</div><div class="${k.cls}" style="font-size:24px;font-weight:800">${k.value}</div><div class="muted" style="font-size:11px">${k.sub}</div></div>`).join('')}</div>
        <div class="goal" style="text-align:left"><b>\u{1F4A1} Tomorrow's tip:</b> ${R.tip}</div>${incomeHTML(r.inc, { empty: false })}${cosmicRowHTML(r)}${lateRowHTML(r)}
        <details style="text-align:left;margin:6px 0"><summary class="muted" style="cursor:pointer">Show the full books</summary><table>
        <tr><td>Ticket &amp; snack income</td><td>${money(r.income)}</td></tr><tr><td>Staff wages</td><td>-${money(r.wages)}</td></tr><tr><td>Upkeep &amp; stocking</td><td>-${money(r.upkeep)}</td></tr><tr><td>Guests served (total)</td><td>${r.served}</td></tr><tr><td>Chaos events today</td><td>${r.events}</td></tr></table></details>
        <button id="m-ok" class="big">Start Day ${r.day + 1}</button>`, (c) => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; c.querySelectorAll('[data-dtabgo]').forEach(b => b.onclick = () => { sfx('ui'); closeModal(); dataModal(b.dataset.dtabgo); }); });
      return;
    }
    openModal(`<h2>Day ${r.day} Report</h2><table>
      <tr><td>Ticket &amp; snack income</td><td>${money(r.income)}</td></tr>
      <tr><td>Staff wages</td><td>-${money(r.wages)}</td></tr>
      <tr><td>Upkeep &amp; stocking</td><td>-${money(r.upkeep)}</td></tr>
      <tr><td><b>Net</b></td><td class="${cls}">${money(r.net)}</td></tr>
      <tr><td>Cash</td><td>${money(r.cash)}</td></tr>
      <tr><td>Guests served (total)</td><td>${r.served}</td></tr>
      <tr><td>Guest rating</td><td>${r.rating}</td></tr>
      <tr><td>Chaos events today</td><td>${r.events}</td></tr></table>
      <button id="m-ok" class="big">Start Day ${r.day + 1}</button>`, (c) => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; });
  }
  function starModal(ev) {
    sfx('star');
    openModal(`<h2>Star ${ev.n} earned!</h2><p style="font-size:44px;margin:4px">${'&#9733;'.repeat(ev.n)}${'&#9734;'.repeat(Sim.MAX_STARS - ev.n)}</p>
      <p><b>${ev.title}</b></p>${ev.unlocks ? `<p>Unlocked: <b>${ev.unlocks}</b></p>` : '<p>You have mastered the fun center business. Keep it running!</p>'}
      <button id="m-ok" class="big">Keep Going</button>`, (c) => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; });
  }
  // ---- More ways to earn (Dec 10 2026: "more money" in the suggestion box; Andy chose "More ways to earn"). The five
  // money makers, each with how it earns and its catch, are listed in Data > Money, switched on where they live (the
  // Front Desk, the Party Room, the Scoreboard; the Lounge in Build > Amenities, the Coach in Staff), and the closing
  // report shows what each source made.
  const cents = (n) => n < 1 ? Math.round(n * 100) + '¢' : '$' + (Math.round(n * 100) / 100).toFixed(n % 1 ? 2 : 0);
  function earners(S) {
    const E = Sim.EARN, I = Sim.earnInfo(S), lk = (n) => S.stars < n ? '\u{1F512} ' + n + '★' : '';
    return [
      { id: 'members', icon: '\u{1F4B3}', name: 'Memberships', where: 'Front Desk', on: I.members.on, st: I.members.status, lock: lk(E.members.stars), toggle: true,
        how: 'Happy guests sign up on the way out. Dues of ' + cents(E.members.dues) + ' a member come in every morning, busy day or not.',
        cat: 'Members bowl free when they visit, and they drift away faster when the rating drops under ' + E.members.low + '.',
        now: I.members.on ? I.members.n + ' members (room for ' + I.members.cap + ') · dues ' + money(I.members.dues) + ' a day' : '' },
      { id: 'lesson', icon: '\u{1F9D1}\u{200D}\u{1F3EB}', name: 'Bowling lessons', where: 'Staff: Bowling Coach', on: S.staff.some(q => q.type === 'coach'), lock: lk(Sim.STAFF_DEFS.coach.unlock), act: { k: 'staff' }, actLabel: 'Hire a Coach',
        how: 'A Bowling Coach teaches beginners (kids, families, new bowlers) during their game: ' + money(E.lesson.fee) + ' a party. They score better and have more fun.',
        cat: 'A wage (' + money(Math.round(Sim.STAFF_DEFS.coach.wage * Sim.STAFF_LIFE.perShift)) + ' a shift) and one lesson at a time. Good bowlers say no thanks.',
        now: I.lessons ? I.lessons + ' lesson' + (I.lessons > 1 ? 's' : '') + ' given' : '' },
      { id: 'lounge', icon: '\u{1F378}', name: 'Lounge', where: 'Build > Amenities', on: Sim.count(S, 'lounge') > 0, lock: lk(Sim.DEFS.lounge.unlock), act: { k: 'tool', type: 'lounge' }, actLabel: 'Build one (' + money(Sim.costOf(S, 'lounge')) + ')',
        how: 'Drinks for grown-ups from 5 PM: ' + money(Sim.DEFS.lounge.price) + ' a drink (you set the price).',
        cat: '4x2 of floor and a Bartender on the evening shift (it stays shut without one). Some mess, and kids near it are less happy.',
        now: Sim.count(S, 'lounge') ? (S.staff.some(q => q.type === 'bartender') ? 'Open 5-10 PM' : 'Shut: no Bartender (Staff tab)') : '' },
      { id: 'after', icon: '\u{1F319}', name: 'Party Room after hours', where: 'Party Room', on: I.after.on, st: I.after.status, lock: lk(E.after.stars), toggle: true,
        how: 'Rent the Party Room out once you close: ' + money(I.after.pay) + ' a night (more with more stars).',
        cat: 'No evening bookings can use the Party Room, a mess to sweep next morning, and now and then a ' + money(E.after.bill) + ' breakage bill.',
        now: I.after.nights ? I.after.nights + ' night' + (I.after.nights > 1 ? 's' : '') + ' rented' : '' },
      { id: 'ads', icon: '\u{1F4FA}', name: 'Scoreboard ads', where: 'Scoreboard', on: I.ads.on, st: I.ads.status, lock: lk(E.ads.stars), toggle: true,
        how: 'Local businesses pay ' + cents(E.ads.perGame) + ' for every bowler\'s game, for a slot between frames.',
        cat: 'Every bowler likes the game a little less (league bowlers a lot less), so your rating dips.', now: '' },
    ];
  }
  function earnCardHTML(S, x, opt) { opt = opt || {};
    const btn = x.lock ? `<span class="muted">${x.lock}</span>` : x.toggle ? (x.on ? `<span class="eon">✓ On</span><button data-earn="${x.id}" style="min-height:44px">Switch off</button>` : x.st.ok ? `<button data-earn="${x.id}" class="on" style="min-height:44px">Switch on</button>` : `<span class="muted" style="font-size:12px">${x.st.reason}</span>`) : (x.act && !opt.noAct ? `<button data-earngo="${x.id}" style="min-height:44px">${x.actLabel}</button>` : '');
    return `<div class="earncard${x.on ? ' on' : ''}"><div class="eh"><b>${x.icon} ${x.name}</b>${opt.where === false ? '' : `<span class="muted"> · ${x.where}</span>`}</div><div class="earnln">\u{1F4B5} ${x.how}</div><div class="ecatch">\u26A0 ${x.cat}</div>${x.now ? `<div class="enow">${x.now}</div>` : ''}<div class="btns">${btn}</div></div>`;
  }
  function wireEarn(c, after) {
    c.querySelectorAll('[data-earn]').forEach(b => b.onclick = () => { const k = b.dataset.earn, on = !Sim.earnOn(sim, k), r = Sim.setEarn(sim, k, on); sfx(r.ok ? (on ? 'cash' : 'ui') : 'bad'); const x = earners(sim).find(q => q.id === k);
      say(!r.ok ? r.reason : on ? x.name + ' is on. Data > Money shows what it makes.' : x.name + ' is off.'); if (after) after(); });
    c.querySelectorAll('[data-earngo]').forEach(b => b.onclick = () => { const x = earners(sim).find(q => q.id === b.dataset.earngo); if (!x || !x.act) return; sfx('ui'); if (modalOpen) closeModal(); uiAct(x.act); });
  }
  const INC_COL = { lanes: '#e9c27c', rentals: '#c1121f', arcade: '#9d4edd', rides: '#4cc9f0', funzone: '#2f9e44', food: '#ff9f1c', shops: '#2a9d8f', bookings: '#ff70a6', sponsors: '#ffd23f', tourneys: '#c9a227', other: '#adb5bd', lounge: '#c77dff', lessons: '#7bd88f', members: '#7bd8ff', afterhours: '#8d99ae', ads: '#f4a261' };
  // income by source: one stacked bar and the top sources, the rest folded away (phones: two short lines)
  function incomeHTML(inc, opt) { opt = opt || {};
    const rows = Object.entries(inc || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), tot = rows.reduce((a, r) => a + r[1], 0);
    if (!tot) return opt.empty === false ? '' : '<p class="muted">No money in yet.</p>';
    const nm = (k) => (Sim.INC_SRC[k] || { name: k }).name, ic = (k) => (Sim.INC_SRC[k] || { icon: '' }).icon;
    const bar = `<div class="incbar" role="img" aria-label="Income by source">${rows.map(([k, v]) => `<i style="width:${(100 * v / tot).toFixed(1)}%;background:${INC_COL[k] || '#888'}" title="${nm(k)} ${money(v)}"></i>`).join('')}</div>`;
    const list = rows.map(([k, v]) => `<div class="incrow"><span><i style="background:${INC_COL[k] || '#888'}"></i>${ic(k)} ${nm(k)}</span><b>${money(v)}</b><span class="muted">${Math.round(100 * v / tot)}%</span></div>`).join('');
    if (opt.full) return bar + list;
    const top = rows.slice(0, 3).map(([k, v]) => `${ic(k)} ${nm(k)} <b>${money(v)}</b>`).join(' · ');
    return `<details class="incd"><summary><b>\u{1F4B5} Income ${money(tot)}</b> <span class="muted">from ${rows.length} source${rows.length > 1 ? 's' : ''} ▾</span>${bar}<div class="inctop">${top}</div></summary>${list}${opt.more ? '<button class="small" data-dtabgo="money" style="width:auto;display:inline-block;min-height:44px;margin-top:4px">\u{1F4B5} More ways to earn</button>' : ''}</details>`;
  }
  function scoreboardModal() {
    const sc = sim.scores || { best: [], recent: [] };
    const lanes = sim.objects.filter(o => o.type === 'lane');
    const live = lanes.map((o, i) => `<div class="goal"><h4>Lane ${i + 1}${o.broken ? ' (out of order)' : ''}</h4>` + (o.anim ? laneScoresHTML(o) : o.lastScore ? `<div class="row"><span>Last: ${o.lastScore.name}</span><b>${o.lastScore.total}</b></div>` : '<p class="muted">Idle</p>') + '</div>').join('');
    openModal(`<h2>Scoreboard</h2><h4>Top 10 this week</h4>` + (Sim.weekTop(sim).length ? Sim.weekTop(sim).map((r, i) => `<div class="row"><span>${i + 1}. ${r.name} (day ${r.day})</span><b>${r.total}</b></div>`).join('') : '<p class="muted">No rounds yet this week.</p>') + `<h4>Hall of Fame</h4>` + (sc.best.length ? sc.best.map((r, i) => `<div class="row"><span>${i + 1}. ${r.name} (day ${r.day})</span><b>${r.total}</b></div>`).join('') : '<p class="muted">No games yet.</p>') +
      (sc.recent.length ? '<h4>Recent games</h4>' + sc.recent.map(r => `<div class="row"><span>${r.name}</span><span>${r.total}</span></div>`).join('') : '') +
      '<h4>Lanes right now</h4><div style="max-height:260px;overflow:auto">' + (live || '<p class="muted">No lanes.</p>') + '</div>' + (earnCardHTML(sim, earners(sim).find(q => q.id === 'ads'), { where: false })) + '<button id="m-ok" class="big">Close</button>', (c) => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; wireEarn(c, () => { closeModal(); scoreboardModal(); }); });
  }
  // Stock & data screen: what guests want vs what you stock, trends, league, automation.
  let dataTab = 'snacks', ctSel = 0, ctOff = 0, ctMsg = null, ctFlash = 0; // the last booking's result and the new booking to light up (Dec 10 2026)
  // ---- Needed for bookings (Dec 10 2026, Andy: "When I have contracts selected (or scheduled) that require items, when we
  // go to the items screen (balls, shoes, etc), can we highlight what we need to fulfill it?"). Sim.bookingNeeds lists what
  // every booking not yet under way still needs, plus the offer you picked (lookOffer); the Balls, Shoes and Snacks tables
  // and the Build list pin those items to the top with a gold outline and a tag ("📋 Needed: ... · 6 more"), and the tag
  // turns to "✓ Enough" once you have enough. "Get what's missing" on a booking or an offer opens the right place.
  let lookOffer = 0, needFlash = '';
  const needsNow = () => (sim ? Sim.bookingNeeds(sim, lookOffer) : {});
  function needWho(b) { return b.client + (b.offer ? ' (the offer)' : ' · ' + b.title + ', ' + (b.day === sim.day ? 'today' : b.day === sim.day + 1 ? 'tomorrow' : DW3[Sim.dowOf(sim, b.day)])); }
  function needTagHTML(N) {
    if (!N) return '';
    const first = (N.short > 0 && N.list.find(b => b.short > 0)) || N.list[0], more = N.list.length - 1, rest = more > 0 ? ` <i>+${more} more</i>` : '';
    return N.short > 0 ? `<span class="needtag" data-needtag="${N.key}">\u{1F4CB} Needed: ${needWho(first)}${rest} · <b>${N.short} more</b></span>`
      : `<span class="needtag ok" data-needtag="${N.key}">✓ Enough for ${needWho(first)}${rest}</span>`;
  }
  const needSubRow = (N, cols) => N ? `<tr class="needsub${N.short > 0 ? '' : ' ok'}" data-needsub="${N.key}"><td colspan="${cols}">${needTagHTML(N)}</td></tr>` : ''; // the tag on its own full-width line under the item (readable on a phone)
  const needRowAttr = (N) => N ? ` class="needrow${N.short > 0 ? '' : ' ok'}${needFlash === N.key ? ' flash' : ''}" data-need="${N.key}"` : '';
  const needFirst = (NS, keyOf) => (a, b) => { const A = NS[keyOf(a)], B = NS[keyOf(b)]; return (A ? (A.short > 0 ? 0 : 1) : 2) - (B ? (B.short > 0 ? 0 : 1) : 2); };
  // the "Get what's missing" link on a booking or an offer: only for things you get on a screen (not staff, a course, a film)
  function getLinkHTML(q) { const k = Sim.needKey(q.r); return !q.ok && k ? ` <button class="mini getmiss" data-getmiss="${k}" title="Open the screen where you get it">Get what's missing</button>` : ''; }
  function getMissing(key, inData) {
    const [k, id] = key.split(':'); needFlash = key; sfx('ui');
    if (k === 'obj') { if (modalOpen) closeModal(); const d = DEFS[id]; if (!d) return; tab = d.cat; tool = null; buildTabs(); drawer('left');
      setTimeout(() => { const b = document.querySelector('#tabbody .item[data-type="' + id + '"]'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'center' }); }, 60); say('Tap ' + d.name + ' (outlined in gold), then place it on the floor.'); return; }
    dataTab = k === 'ball' ? 'balls' : k === 'shoe' ? 'shoes' : 'snacks';
    if (inData) return 'redraw'; dataModal(dataTab);
  }
  const DTABS = [['snacks', 'Snacks'], ['shoes', 'Shoes'], ['balls', 'Balls'], ['contracts', 'Contracts'], ['ads', 'Sponsors'], ['prizes', 'Prizes'], ['gear', 'Gear'], ['league', 'League'], ['reviews', 'Reviews'], ['regulars', 'Regulars'], ['trends', 'Trends'], ['auto', 'Auto']];
  function pct(a, b) { return b ? Math.round(a / b * 100) + '%' : '-'; }
  // ---- information design helpers (content from Clarity; markup here). Inline styles so they work in any layout.
  const sbtn = 'padding:1px 7px;font-size:11px;margin-left:4px;width:auto;display:inline-block;flex:none;min-height:0';
  function hbar(frac, color, label) { // at-a-glance bar with its number beside it (never colour alone)
    const f = Math.max(0, Math.min(1, frac || 0));
    return `<span style="display:inline-flex;align-items:center;gap:5px;min-width:90px"><span style="flex:1;min-width:46px;height:8px;background:#ffffff18;border-radius:4px;overflow:hidden"><i style="display:block;height:8px;width:${Math.round(f * 100)}%;background:${color || 'var(--accent)'}"></i></span><small>${label === undefined ? Math.round(f * 100) + '%' : label}</small></span>`;
  }
  // an alert row: "Fix it" does the fix in one tap where it can (buy, stock, restock, repair, hire), or opens the screen
  // that has it and says so ("Open Balls"); "Show" pans to it; "Later" hides it until tomorrow (Dec 8 2026: before, "Fix"
  // only switched tab, and on a phone nothing seemed to happen)
  function alertRowHTML(r) {
    const col = r.level === 'bad' ? 'var(--bad)' : 'var(--accent)', fx = sim ? Clarity.alertFix(sim, r) : null;
    return `<div class="arow" data-sev="${r.level}" style="display:flex;gap:6px;align-items:flex-start;margin:4px 0;text-align:left"><span aria-hidden="true" style="color:${col};font-size:15px;line-height:18px">${r.icon}</span><span style="flex:1"><b style="color:${col}">${r.level === 'bad' ? 'Next up' : 'Heads-up'}:</b> ${r.text}${r.more ? ` <small class="muted">(+${r.more} more ${r.groupName.toLowerCase()} issue${r.more > 1 ? 's' : ''})</small>` : ''}</span>` +
      (fx ? `<button data-afix="${r.id}" title="${fx.act.k === 'data' ? 'Open the screen that fixes this' : 'Do it now'}" style="${sbtn}">${fx.label}</button>` : '') + (r.focus ? `<button data-focus="${r.focus.x.toFixed(1)},${r.focus.y.toFixed(1)}" title="Move the camera to the problem" style="${sbtn}">Show</button>` : '') + `<button data-asnooze="${r.id}" title="Hide this until tomorrow" style="${sbtn}">Later</button></div>`;
  }
  // run an alert row's fix (from the Data screen or Coach Spare's list). inData: the Data screen is open (redraw it).
  function alertFixDo(id, inData) {
    if (!sim) return; const a = Sim.alerts(sim).find(x => x.id === id), fx = a && Clarity.alertFix(sim, a);
    if (!fx) { sfx('bad'); say('That is already sorted.'); return; }
    if (fx.act.k === 'data') { sfx('ui'); if (inData) { dataTab = fx.act.tab; return 'redraw'; } dataModal(fx.act.tab); return; }
    if (fx.act.k === 'tool' || fx.act.k === 'staff' || fx.act.k === 'cal') { sfx('ui'); if (modalOpen) closeModal(); uiAct(fx.act); return 'closed'; }
    const r = Clarity.perform(sim, fx.act); sfx(r.ok ? 'build' : 'bad'); say(r.msg); refreshAlerts(true); refreshAll(true); return 'redraw';
  }
  function adviceCardHTML(adv, withWhy) {
    if (!adv || adv.id === 'all-good') return `<div class="goal" style="text-align:left"><b>\u{1F44D} Coach Spare:</b> ${adv ? adv.title : ''}</div>`;
    return `<div class="goal" style="text-align:left;border:2px solid ${adv.fire ? '#ff5d2d' : '#7b6cff'}"><div><b>${adv.fire ? '\u{1F525} On fire: ' : '\u{1F4DD} Next on your list: '}${adv.icon}</b></div><div style="margin:3px 0">${adv.title}</div>${withWhy ? `<div class="muted" style="margin-bottom:4px">${adv.why}</div>` : ''}` +
      (adv.act ? `<button data-advdo="1" class="big" style="padding:4px 10px;font-size:13px" title="${adv.why.replace(/"/g, '&quot;')}">${adv.label || 'Do it'}</button><button data-advplan="1" style="${sbtn}" title="Put it on Your list">\u{1F4DD} Plan it</button>` : '') + (adv.hand ? `<button data-advhand="1" style="${sbtn}" title="Hand it to the staff">\u{1F477} ${adv.hand.label}</button>` : '') + (adv.focus ? `<button data-focus="${adv.focus.x.toFixed(1)},${adv.focus.y.toFixed(1)}" style="${sbtn}">Show me</button>` : '') + `</div>`;
  }
  function summaryHTML(S, al) {
    const Y = Clarity.summary(S, al), c = Y.cash, m = Y.mood, P = pal();
    let h = adviceCardHTML(Y.advice, true);
    // cash flow today
    const net = c.netSoFar, pace = c.frac > 0.15 ? Math.round(c.income / c.frac - c.fixed) : null;
    h += `<h4 title="Money in minus wages and upkeep, which are charged at the end of the day">Cash flow today</h4><div class="row"><span>Money in so far</span><b class="pos">${money(c.income)}</b></div><div class="row"><span title="Wages ${money(c.wages)} + upkeep ${money(c.upkeep)}, charged tonight">Costs due tonight</span><b class="neg">-${money(c.fixed)}</b></div><div class="row"><span><b>Net if the day ended now</b></span><b class="${net >= 0 ? 'pos' : 'neg'}">${net >= 0 ? '▲ ' : '▼ '}${money(net)}</b></div>` + (pace !== null ? `<div class="row"><span>On pace for</span><span class="${pace >= 0 ? 'pos' : 'neg'}">${money(pace)}</span></div>` : '') + `<div style="margin:4px 0">${hbar(c.fixed ? c.income / c.fixed : 0, c.income >= c.fixed ? P.good : P.warn, c.income >= c.fixed ? 'covered the bills' : Math.round(c.income / Math.max(1, c.fixed) * 100) + '% of the bills')}</div>` + (c.hist.length > 1 ? lineSvg(c.hist, P.cash, 460, 54, 'Profit per day') : '<p class="muted">The graph appears after your first day closes.</p>');
    // problems and wins
    h += '<h4>Top problems</h4>' + (Y.problems.length ? Y.problems.map(p => `<div class="arow" style="display:flex;gap:6px;margin:3px 0;text-align:left"><span aria-hidden="true" style="color:${p.level === 'bad' ? 'var(--bad)' : 'var(--accent)'}">${p.icon}</span><span style="flex:1">${p.text}</span>${(() => { const fx = p.id && Clarity.alertFix(S, p); return fx ? `<button data-afix="${p.id}" style="${sbtn}">${fx.label}</button>` : ''; })()}${p.focus ? `<button data-focus="${p.focus.x.toFixed(1)},${p.focus.y.toFixed(1)}" style="${sbtn}">Show</button>` : ''}</div>`).join('') : '<p class="muted">✔ Nothing is on fire. Lovely.</p>');
    const snz = Clarity.triage(S, al).snoozed; if (snz) h += `<p class="muted"><small>${snz} snoozed alert${snz > 1 ? 's' : ''} hidden. <button data-unsnooze="1" style="${sbtn}">Show them again</button></small></p>`;
    h += '<h4>Top wins</h4>' + (Y.wins.length ? Y.wins.map(w => `<div class="row" style="text-align:left"><span><span aria-hidden="true">${w.icon}</span> ${w.text}</span></div>`).join('') : '<p class="muted">Wins show up here as your fun center grows.</p>');
    // satisfaction
    h += '<h4 title="Everyone currently inside">How guests feel</h4>';
    if (!m.n) h += '<p class="muted">Nobody is inside right now.</p>';
    else {
      const seg = (n, col) => n ? `<i style="display:block;height:12px;width:${n / m.n * 100}%;background:${col}"></i>` : '';
      h += `<div style="display:flex;border-radius:6px;overflow:hidden;margin:3px 0">${seg(m.happy, P.good)}${seg(m.ok, P.warn)}${seg(m.sad, P.bad)}</div><div class="row"><span>\u{1F604} happy ${m.happy}</span><span>\u{1F610} so-so ${m.ok}</span><span>\u{1F620} unhappy ${m.sad}</span></div>`;
      const need = (lbl, v, tip) => `<div class="row" title="${tip}"><span>${lbl}</span>${hbar(v / 100, v < 30 ? P.bad : v < 60 ? P.warn : P.good, (v < 30 ? 'low ' : v < 60 ? 'ok ' : 'good ') + Math.round(v))}</div>`;
      h += need('Mood', m.mood, 'Overall happiness; drives your rating') + need('Fun', m.fun, 'How entertained they have been') + need('Food (fullness)', m.hunger, 'Low means they are hungry') + need('Bathroom (comfort)', m.bladder, 'Low means they need a restroom');
      if (Y.complaints.length) h += '<p class="muted" style="margin:6px 0 2px">What they grumble about:</p>' + Y.complaints.slice(0, 3).map(q => `<div class="row" style="text-align:left"><span>${q.label} <b>${q.n}</b></span><span class="muted"><small>${q.hint}</small></span></div>`).join('');
    }
    return h;
  }
  function lineSvg(vals, color, w, h, label) {
    if (!vals.length) return '<p class="muted">Not enough data yet.</p>';
    const mx = Math.max(1, ...vals), mn = Math.min(0, ...vals), rg = (mx - mn) || 1, st = vals.length > 1 ? (w - 10) / (vals.length - 1) : 0;
    const pts = vals.map((v, i) => (5 + i * st).toFixed(1) + ',' + (h - 14 - (v - mn) / rg * (h - 24)).toFixed(1)).join(' ');
    const zero = h - 14 - (0 - mn) / rg * (h - 24);
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${label}"><line x1="5" x2="${w - 5}" y1="${zero}" y2="${zero}" stroke="#ffffff33"/><polyline fill="none" stroke="${color}" stroke-width="2" points="${pts}"/><text x="5" y="11" fill="#bbb" font-size="10">${label} (max ${Math.round(mx)})</text></svg>`;
  }
  function barSvg(vals, color, w, h, label) {
    if (!vals.length) return '<p class="muted">Not enough data yet.</p>';
    const mx = Math.max(1, ...vals), bw = (w - 10) / vals.length;
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${label}">` + vals.map((v, i) => `<rect x="${5 + i * bw + 1}" y="${h - 14 - v / mx * (h - 26)}" width="${bw - 2}" height="${v / mx * (h - 26)}" fill="${color}"/>`).join('') + `<text x="5" y="11" fill="#bbb" font-size="10">${label} (max ${mx})</text></svg>`;
  }
  function heatSvg(S) {
    const mx = Math.max(1, ...S.heat); let r = '';
    for (let i = 0; i < S.heat.length; i++) if (S.heat[i] > 0) r += `<rect x="${(i % W) * 6}" y="${Math.floor(i / W) * 6}" width="6" height="6" fill="#ff5d73" opacity="${(0.15 + 0.85 * S.heat[i] / mx).toFixed(2)}"/>`;
    for (const o of S.objects) r += `<rect x="${o.x * 6}" y="${o.y * 6}" width="${o.w * 6}" height="${o.h * 6}" fill="none" stroke="#ffffff66"/>`;
    for (const l of S.litter) r += `<circle cx="${l.x * 6}" cy="${l.y * 6}" r="2" fill="#ffd23f"/>`;
    return `<svg viewBox="0 0 ${W * 6} ${H * 6}" width="100%" style="background:#1a1630" role="img" aria-label="Guest traffic heatmap">${r}</svg>`;
  }
  function dataHTML() {
    const S = sim, D = S.data || { snacks: {}, shoes: {}, balls: {} };
    Clarity.markSeen(S, dataTab);
    const tabs = Clarity.visibleTabs(S, !!settings.advancedView, dataTab).map(t => `<button data-dtab="${t.id}" class="${t.id === dataTab ? 'big' : ''}${t.locked ? ' dlocked' : ''}" title="${t.tip}${t.locked ? ' (not unlocked yet; shown because Advanced view is on)' : ''}" style="padding:4px 9px;font-size:12px${t.locked ? ';opacity:.6' : ''}">${t.label}${t.isNew ? ' <span class="newtag" style="background:#ffb703;color:#231a00;border-radius:8px;padding:0 5px;font-size:10px;font-weight:800">new!</span>' : ''}</button>`).join('');
    const al = Sim.alerts(S), tr = Clarity.triage(S, al, { cap: dataTab === 'summary' ? 0 : 2 });
    const alHtml = (dataTab !== 'summary' && tr.rows.length) ? '<div class="dalerts" style="background:#2c1830;border:1px solid var(--line);border-radius:6px;padding:4px 6px;margin:8px 0;font-size:12px;text-align:left">' + tr.rows.map(alertRowHTML).join('') + (tr.total > tr.rows.length || tr.hiddenRows ? `<div class="muted"><button data-dtab="summary" style="padding:1px 6px;font-size:11px">See all ${tr.total} on the Summary</button></div>` : '') + '</div>' : '';
    ensureNeedCss();
    let h = `<h2>Stock &amp; Data</h2><div class="dtabs">${tabs}</div>${alHtml}<div style="max-height:420px;overflow:auto;margin:8px 0"><table>`;
    if (dataTab === 'summary') {
      h += '</table>' + summaryHTML(S, al) + '<table>';
    } else if (dataTab === 'money') { // more ways to earn (Dec 10 2026)
      const hist = S.hist || [], last = hist[hist.length - 1], wk = {}; for (const x of hist.slice(-7)) for (const k in (x.inc || {})) wk[k] = (wk[k] || 0) + x.inc[k];
      h += `</table><h4 style="margin:4px 0 2px">\u{1F4B5} Where the money came from</h4><p class="muted" style="margin:0 0 4px;font-size:12px">Money in before wages and upkeep.</p>`;
      h += `<h4 style="margin:6px 0 0;font-size:13px">Today so far</h4>${incomeHTML(S.inc, { full: true })}`;
      if (last) h += `<details><summary class="muted" style="cursor:pointer;min-height:32px">Yesterday (day ${last.day}) and the last ${Math.min(7, hist.length)} days</summary><h4 style="margin:6px 0 0;font-size:13px">Yesterday</h4>${incomeHTML(last.inc, { full: true })}<h4 style="margin:6px 0 0;font-size:13px">Last ${Math.min(7, hist.length)} days</h4>${incomeHTML(wk, { full: true })}</details>`;
      h += `<h4 style="margin:10px 0 2px">\u{1F319} Cosmic bowling price</h4><p class="muted" style="margin:0 0 4px;font-size:12px">${Clarity.cosmicLine(S)}</p>${cosmicCtlHTML('m')}${S.lastReport && S.lastReport.cosmic && S.lastReport.cosmic.games ? `<p style="margin:2px 0 0;font-size:13px">Last night: ${Clarity.cosmicNight(S.lastReport.cosmic).replace(/^\S+ Cosmic bowling: /, '')}</p>` : ''}`;
      h += lateHTML('money');
      h += `<h4 style="margin:10px 0 2px">More ways to earn</h4><p class="muted" style="margin:0 0 4px;font-size:12px">Each one brings money in a new way, and each has a catch.</p>` + earners(S).map(x => earnCardHTML(S, x)).join('') + '<table>';
    } else if (dataTab === 'contracts') {
      const C = Sim.ensureContracts(S);
      if (!Sim.contractsOpen(S)) h += '<p class="muted">Contracts unlock at 1 star. Parties, leagues, field trips and weddings book ahead, and you must schedule them and stock up.</p>';
      else {
        const sl = Sim.CSLOTS, reqRow = (st) => st.reqs.map(q => `<span style="display:inline-block;margin:1px 6px 1px 0;color:${q.ok ? '#7bd88f' : '#ff8b9a'}">${q.ok ? '✓' : '✗'} ${q.label}${q.ok ? '' : ' (have ' + q.have + ')'}${getLinkHTML(q)}</span>`).join('');
        const offers = C.offers; if (ctSel >= offers.length) ctSel = 0;
        if (ctMsg && ctMsg.day === S.day) h += `<div class="ctmsg ${ctMsg.ok ? 'ok' : 'no'}" role="status">${ctMsg.text}</div>`; // the last booking's result, on the card itself (Dec 10 2026)
        const booked = Sim.contractsBooked(S).slice().sort((a, b) => a.day - b.day || a.slot - b.slot);
        h += `<p class="muted">${window.Modes ? Modes.repLine(S) : ''}Done ${C.done} (great ${C.great}) · Failed ${C.failed} · Earned ${money(C.earned)}. Pick a request, then click a free slot on the calendar. Attractions are blocked off ${Sim.CPREP}s before it starts; walk-ins can't use them. Miss a requirement and the booking fails.${S.staff.some(q => q.type === 'booker') ? ' Your Booking Assistant also books for you.' : ' Hire a Booking Assistant (Staff tab) to fill the calendar automatically.'}</p>`;
        h += '<h4>Requests (phone is ringing)</h4>' + (offers.length ? offers.map((o, i) => { const T = Sim.CTYPES[o.type], st = Sim.reqStatus(S, o);
          return `<div class="goal" data-offer="${o.id}" style="${i === ctSel ? 'outline:2px solid #ffd23f' : ''}"><div class="row"><span>${T.icon} <b>${T.name}</b> – ${o.client} (${o.n} guests)${o.from === S.day + 1 && !o.map ? ' <span class="ctnew">new</span>' : ''}</span><span class="ctbtns"><button data-ctsel="${i}" style="padding:3px 8px;min-height:40px">${i === ctSel ? '✓ Selected' : 'Select'}</button>${o.map ? '' : `<button data-ctdecline="${o.id}" title="Turn it down: this client stays away a while, and this kind for a couple of days" style="padding:3px 8px;min-height:40px">Not now</button>`}</span></div>${o.twist ? `<div class="cttwist">\u2728 ${o.twist.text}</div>` : ''}${Sim.offerSeries(o) ? `<div class="ctseries">${Sim.offerSeries(o)}</div>` : `<div class="ctone">One booking, one day.</div>`}${Sim.addonText && Sim.addonText(S, o) ? `<div class="row" style="font-size:12px;color:#ffe08a"><span>\u{1F39F} ${Sim.addonText(S, o)}</span></div>` : ''}<div class="row"><span class="muted">Pays ${money(o.pay)} · deposit ${money(o.deposit)} now · penalty ${money(o.penalty)} · ${o.map && !o.by ? 'stays on the board until you play it' : 'book by day ' + o.expires}${o.by ? ', for day ' + o.by + ' at the latest' : ''}${(o.slots || T.slots) ? ' · <b>' + (o.slots || T.slots).map(k => sl[k].name.toLowerCase()).join(' or ') + ' only</b>' : ''}</span></div><div style="font-size:12px">${reqRow(st)}</div></div>`; }).join('') : '<p class="muted">No requests right now. New ones arrive each morning.</p>');
        const days = []; for (let d = S.day + 1 + ctOff; d <= S.day + 7 + ctOff; d++) days.push(d);
        h += `<h4>Calendar <button data-ctpage="-1" style="padding:1px 7px" ${ctOff <= 0 ? 'disabled' : ''} aria-label="Earlier days">◀</button> <button data-ctpage="1" style="padding:1px 7px" ${ctOff >= 7 ? 'disabled' : ''} aria-label="Later days">▶</button></h4><table class="ctcal"><tr><th></th>${days.map(d => `<th>${Sim.DOW[Sim.dowOf(S, d)].slice(0, 3)}<br><small>day ${d}</small></th>`).join('')}</tr>` + sl.map((q, si) => `<tr><td>${q.name}</td>` + days.map(d => { const c = booked.find(b => b.day === d && b.slot === si);
          if (c) return `<td style="background:#3a2f6b;font-size:11px" title="${c.client}">${Sim.CTYPES[c.type].icon}<br>${c.client.slice(0, 9)}</td>`;
          const so = offers[ctSel], sls = so && (so.slots || Sim.CTYPES[so.type].slots), off = !so || (sls && !sls.includes(si)) || (so.by && d > so.by);
          return `<td><button data-ctbook="${d}:${si}" style="padding:3px 6px;font-size:11px;min-height:40px" ${off ? 'disabled' : ''}>Book</button></td>`; }).join('') + '</tr>').join('') + '</table>';
        h += '<h4>Booked</h4>' + (booked.length ? booked.map(c => { const T = Sim.CTYPES[c.type], st = Sim.reqStatus(S, c), when = c.day === S.day ? 'TODAY' : 'Day ' + c.day;
          return `<div class="goal${c.id === ctFlash ? ' ctflash' : ''}" data-booking="${c.id}"><div class="row"><span>${T.icon} <b>${T.name}</b> – ${c.client} · ${when} (${Sim.DOW[Sim.dowOf(S, c.day)].slice(0, 3)}), ${sl[c.slot].name} · ${c.phase === 'active' ? 'IN PROGRESS' : c.phase === 'prep' ? 'prep' : st.ready ? 'ready' : st.missing + ' missing'}</span>${c.phase === 'booked' ? `<button data-ctcancel="${c.id}" style="padding:3px 8px">Cancel</button>` : ''}</div>${Sim.addonText && Sim.addonText(S, c) ? `<div class="row" style="font-size:12px;color:#ffe08a"><span>\u{1F39F} ${Sim.addonText(S, c)}</span></div>` : ''}<div style="font-size:12px">${reqRow(st)}</div></div>`; }).join('') : '<p class="muted">Nothing booked.</p>');
        h += '<h4>History</h4>' + (C.log.length ? C.log.map(l => `<div class="row"><span>Day ${l.day}: ${l.title} – ${l.client}</span><b class="${l.result === 'poor' ? 'neg' : ''}">${l.result} ${money(l.net)}</b></div>`).join('') : '<p class="muted">No events yet.</p>');
      }
    } else if (dataTab === 'snacks') {
      h += '<tr><th align="left">Item</th><th title="How many have been sold">Sold</th><th title="Of the guests who wanted this, how many got their favourite">Got their pick</th><th title="Sales minus what the food cost you">Profit so far</th><th title="Charged every day it is on the menu, whether or not it sells">Costs/day</th><th></th></tr>';
      const sp = (id) => { const q = (D.snacks || {})[id]; return q ? q.rev - q.cogs : 0; }, sids = Sim.MENU_IDS.slice().sort((a, b) => (Sim.servesItem(S, b) ? 1 : 0) - (Sim.servesItem(S, a) ? 1 : 0) || sp(b) - sp(a)), NS = needsNow(), maxP = Math.max(1, ...sids.map(sp));
      sids.sort(needFirst(NS, x => 'menu:' + x)); // needed for a booking: pinned to the top (a stable sort keeps the rest in order)
      for (const id of sids) {
        const m = Sim.MENU[id], r = (D.snacks || {})[id] || { want: 0, hit: 0, sold: 0, rev: 0, cogs: 0 }, on = !!S.menu[id], has = Sim.servesItem(S, id), N = NS['menu:' + id];
        h += `<tr${needRowAttr(N)} style="${has || N ? '' : 'opacity:.55'}"><td>${m.name}<br><small class="muted">${m.at === 'snack' ? 'Snack Bar' : m.at === 'pizza' ? 'Pizza Counter' : 'Soda Machine'}${has ? '' : ' (not built' + (N && N.short ? ': build one first, Build list' : '') + ')'}</small></td><td>${r.sold}</td><td>${r.want ? hbar(r.hit / r.want, r.hit / r.want < 0.5 ? 'var(--bad)' : 'var(--good)', pct(r.hit, r.want) + ' of ' + r.want) : '-'}</td><td>${hbar(Math.max(0, sp(id)) / maxP, sp(id) < 0 ? 'var(--bad)' : 'var(--good)', money(sp(id)))}</td><td>${money(m.fee)}</td><td><button data-menu="${id}">${on ? 'Drop' : 'Stock'}</button></td></tr>` + needSubRow(N, 6);
      }
      h += '</table><p class="muted">"Fav hit" = guests at that counter who got the item they wanted. Every stocked item costs its fee each day, so stock what guests ask for.</p>';
    } else if (dataTab === 'shoes') {
      const tot = Sim.SHOE_BUCKETS.reduce((a, b) => a + (((D.shoes || {})[b.id] || {}).want || 0), 0);
      h += '<tr><th align="left">Size</th><th title="Pairs you own in this size">Owned</th><th title="Clean and ready to rent right now. 0 means guests of this size cannot bowl.">Ready now</th><th title="How many guests asked for this size (share of all guests)">Wanted by</th><th title="Guests turned away because no clean pair was free">Turned away</th><th></th></tr>';
      const NS = needsNow(), sb = Sim.SHOE_BUCKETS.slice().sort((a, b) => needFirst(NS, x => 'shoe:' + x.id)(a, b) || (((D.shoes || {})[b.id] || {}).miss || 0) - (((D.shoes || {})[a.id] || {}).miss || 0) || (((D.shoes || {})[b.id] || {}).want || 0) - (((D.shoes || {})[a.id] || {}).want || 0));
      for (const b of sb) { const r = (D.shoes || {})[b.id] || { want: 0, miss: 0 }, cl = Sim.cleanShoes(S, b.id), N = NS['shoe:' + b.id];
        h += `<tr${needRowAttr(N)}><td>${b.label}</td><td>${S.inv.shoes[b.id] || 0}</td><td class="${cl <= 0 ? 'neg' : ''}">${cl <= 0 ? '⛔ ' : ''}${cl}</td><td>${hbar(tot ? r.want / tot : 0, 'var(--accent)', r.want + ' (' + pct(r.want, tot) + ')')}</td><td class="${r.miss ? 'neg' : ''}">${r.miss}</td><td><button data-buy="shoe:${b.id}" title="Buy one pair of ${b.label} shoes">+1 pair ${money(Sim.SHOE_PAIR_COST)}</button></td></tr>` + needSubRow(N, 6); }
      h += `</table><p class="muted">Storage ${Sim.shoesOwned(S)}/${Sim.shoeCapacity(S)} pairs${Sim.shoeCapacity(S) ? '' : ' (the Front Desk keeps the shoes)'}. Returned shoes are dirty until a Shoe Cleaner (staff) or Shoe Sanitizer (machine) cleans them, and guests cannot bowl without clean shoes in their size. Cleaning speed: ${(Sim.cleanRate(S) * 60).toFixed(1)} pairs/min.</p>`;
    } else if (dataTab === 'balls') {
      const tot = Sim.BALL_WEIGHTS.reduce((a, w) => a + (((D.balls || {})[w] || {}).want || 0), 0);
      h += '<tr><th align="left">Weight</th><th title="Balls you own at this weight">Owned</th><th title="How many guests asked for this weight (share of all guests)">Wanted by</th><th title="Guests who got no ball, or one more than 2 lb off what they wanted">Turned away</th><th></th></tr>';
      const NS = needsNow(), bw = Sim.BALL_WEIGHTS.slice().sort((a, b) => needFirst(NS, x => 'ball:' + x)(a, b) || (((D.balls || {})[b] || {}).miss || 0) - (((D.balls || {})[a] || {}).miss || 0) || (((D.balls || {})[b] || {}).want || 0) - (((D.balls || {})[a] || {}).want || 0));
      for (const w of bw) { const r = (D.balls || {})[w] || { want: 0, miss: 0 }, N = NS['ball:' + w];
        h += `<tr${needRowAttr(N)}><td>${w} lb</td><td>${S.inv.balls[w] || 0}</td><td>${hbar(tot ? r.want / tot : 0, 'var(--accent)', r.want + ' (' + pct(r.want, tot) + ')')}</td><td class="${r.miss ? 'neg' : ''}">${r.miss}</td><td><button data-buy="ball:${w}" title="Buy one ${w} lb ball">+1 ball ${money(Math.round(Sim.ballCost(w) * ((S.mods && S.mods.ballCost) || 1)))}</button></td></tr>` + needSubRow(N, 5); }
      h += `</table><p class="muted">Racks ${Sim.ballsOwned(S)}/${Sim.ballCapacity(S)} balls (3 house balls + 12 per Ball Rack). "Missed" = none free, or more than 2 lb off what the guest wanted.</p>`;
      h += margePanel(S);
    } else if (dataTab === 'ads') {
      const A = Sim.adsS(S);
      if (!Sim.adsOpen(S)) h += '<p class="muted">Sponsors show up at 2 stars. They pay you to advertise, and there is always a catch.</p>';
      else {
        const cl = (st) => st.clauses.map(q => `<div style="font-size:12px;color:${q.ok ? '#7bd88f' : '#ff8b9a'}">${q.ok ? '✓' : '✗'} ${q.hidden ? '<b>Fine print:</b> ' : ''}${q.text}</div>`).join('');
        h += `<p class="muted">Done ${A.done} · Cancelled/fired ${A.broke} · Earned ${money(A.earned)}. ${Sim.adSlots(sim)} sponsor slot${Sim.adSlots(sim) === 1 ? '' : 's'} (${A.active.length} used). Sponsors are standing offers: each runs a fixed term, pays daily while you obey the catch, and pays a loyalty bonus if you never slip. When a deal ends clean you can renew it or drop it, no penalty. Each deal pays while you obey the catch; deals start the day after you sign, and a second breach ends the deal (you repay the signing bonus plus a fee). Every deal has fine print that arrives the day after you sign and says how you LOSE the contract on the spot. A Lawyer (Staff tab) lets you read it before signing. Sponsors bring a few extra guests.</p>`;
        h += '<h4>Offers and renewals (they are very keen)</h4>' + (A.offers.length ? A.offers.map(o => { const st = { clauses: [{ text: Sim.catchText(o.main), ok: true, hidden: false }] };
          return `<div class="goal"><div class="row"><span>${o.icon} <b>${o.name}</b> <small class="muted">"${o.line}"</small></span><span><button data-adsign="${o.id}" style="${sbtn}">${o.renewal ? 'Renew' : 'Sign'}</button><button data-addecl="${o.id}" style="${sbtn}">${o.renewal ? 'Drop (free)' : 'No thanks'}</button></span></div><div class="row"><span class="muted">${o.renewal ? 'RENEWAL, term ' + o.term + ' · same catch and fine print · ' : ''}${o.days} days · ${money(o.daily)}/day · ${money(o.bonus)} signing bonus · breach fee ${money(o.penalty)} · offer ends day ${o.expires}</span></div><div style="font-size:12px;color:#ffd23f">The catch: ${st.clauses[0].text}</div>${S.staff.some(q => q.type === 'lawyer') ? `<div style="font-size:12px">⚖️ Your Lawyer read the fine print: <b>${Sim.fineText(o.fine)}</b> <span class="muted">(${Sim.FINE[o.fine.id].w >= 0.45 ? 'nasty' : Sim.FINE[o.fine.id].w >= 0.3 ? 'fair' : 'mild'})</span></div>` : '<div style="font-size:11px" class="muted">Fine print: arrives the day after you sign, and says how you lose the contract. A Lawyer on staff reads it for you first.</div>'}</div>`; }).join('') : '<p class="muted">No offers right now. Sponsors show up now and then.</p>');
        h += '<h4>Active deals</h4>' + (A.active.length ? A.active.map(d => { const st = Sim.adStatus(S, d), pending = S.day < d.start;
          return `<div class="goal"><div class="row"><span>${d.icon} <b>${d.name}</b> · ${pending ? 'starts day ' + d.start : 'day ' + (S.day - d.start + 1) + ' of ' + d.days} · strikes ${d.strikes}/2</span><button data-adcancel="${d.id}" style="${sbtn}">Cancel (${money(d.bonus + d.daily)})</button></div><div class="row"><span class="muted">${money(d.daily)}/day · paid so far ${money(d.paid)}</span></div>${cl(st)}${d.revealed && d.fine ? `<div style="font-size:12px;color:#ffd23f">Fine print: ${Sim.fineText(d.fine)} <span class="muted">[${Sim.FINE[d.fine.id].now(S, d.fine.p || {})}]</span></div>` : '<div style="font-size:12px" class="muted">Fine print arrives tomorrow...</div>'}</div>`; }).join('') : '<p class="muted">No active sponsors.</p>');
        h += '<h4>History</h4>' + (A.log.length ? A.log.map(l => `<div class="row"><span>Day ${l.day}: ${l.icon} ${l.name}</span><b class="${l.result === 'terminated' || l.result === 'cancelled' ? 'neg' : ''}">${l.result} ${money(l.net)}</b></div>`).join('') : '<p class="muted">No finished deals yet.</p>');
      }
    } else if (dataTab === 'prizes') {
      if (!Sim.count(S, 'prizecounter')) h += '</table><p>Build a <b>Prize Counter</b> from the Amenities tab. Guests earn tickets at arcade cabinets, pinball, air hockey, bumper cars, laser tag and VR, plus 1 ticket per 6 pins bowled, and trade them in here for cheap prizes.</p><table>';
      else {
        const pockets = S.guests.reduce((a, g) => a + (g.tickets || 0), 0);
        h += '<tr><th align="left">Prize</th><th title="Tickets a guest pays for it">Ticket price</th><th title="Prizes on the shelf right now">On shelf</th><th title="Prizes handed out so far">Handed out</th><th title="Guests who wanted it but the shelf was empty">Turned away</th><th></th></tr>';
        for (const id of Sim.PRIZE_IDS) { const P = Sim.PRIZES[id], r = (S.prizes || {})[id] || { stock: 0, given: 0, miss: 0 };
          h += `<tr><td>${P.name}<br><small class="muted">costs you ${money(P.cost)} each</small></td><td>${P.tickets}</td><td class="${r.stock <= 0 ? 'neg' : ''}">${r.stock}</td><td>${r.given}</td><td class="${r.miss ? 'neg' : ''}">${r.miss}</td><td><button data-buyp="${id}">+${Sim.PRIZE_LOT} ${money(P.cost * Sim.PRIZE_LOT)}</button></td></tr>`; }
        h += `</table><p class="muted">${pockets} tickets are in guests' pockets right now. Shelf holds ${Sim.PRIZE_CAP} of each prize. Guests with ${Sim.PRIZE_MIN}+ tickets visit the counter and buy the best prize they can afford; cheapskates pick the cheapest. An empty shelf leaves them furious.</p><table>`;
      }
    } else if (dataTab === 'reviews') {
      const R = S.reviews || [], cnt = [0, 0, 0, 0, 0, 0]; for (const r of R) cnt[r.stars]++;
      const avg = R.length ? (R.reduce((a, r) => a + r.stars, 0) / R.length) : 0, star = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
      h += '</table>' + (R.length ? `<p><b>${avg.toFixed(1)}</b> ${star(Math.round(avg))} from the last ${R.length} reviews</p>` + [5, 4, 3, 2, 1].map(n => `<div class="row"><span>${n}★</span><span style="flex:1;margin:0 8px;background:#ffffff18;border-radius:4px;height:8px;align-self:center"><i style="display:block;height:8px;border-radius:4px;background:var(--accent);width:${Math.round(cnt[n] / R.length * 100)}%"></i></span><span>${cnt[n]}</span></div>`).join('') +
        '<div style="margin-top:8px">' + R.slice(0, 14).map(r => `<div class="review"><b style="color:${r.stars >= 4 ? 'var(--good)' : r.stars <= 2 ? 'var(--bad)' : 'var(--accent)'}">${star(r.stars)}</b> <b>${r.name}</b>${r.reg ? ' <span class="muted">(regular)</span>' : ''} <small class="muted">day ${r.day}</small><br>${r.text}</div>`).join('') + '</div>' : '<p class="muted">No reviews yet. Guests write them as they leave.</p>') + '<table>';
    } else if (dataTab === 'regulars') {
      const RG = S.regs || {}, ids = Object.keys(Sim.REGULARS), met = ids.filter(id => RG[id]).length;
      h += `</table><p class="muted">Met ${met}/${ids.length}. Regulars show up on their own (from day 3) once you have what they care about. Keep them happy 5 times and they become <b>Loyal</b>.</p>` + ids.map(id => {
        const R = Sim.REGULARS[id], r = RG[id];
        if (!r) return `<div class="review" style="opacity:.55"><b>???</b><br><small class="muted">Not met yet. Keep building and wait.</small></div>`;
        return `<div class="review"><b>${R.name}</b> ${r.loyal ? '<span style="color:var(--accent)">★ Loyal</span>' : `<small class="muted">${Math.min(5, r.happy)}/5 happy visits</small>`}<br>${R.bio}<br><small class="muted">"${R.quote}" &middot; ${r.visits} visit${r.visits === 1 ? '' : 's'} &middot; best game ${r.best || '-'}</small></div>`;
      }).join('') + '<table>';
    } else if (dataTab === 'gear') {
      const lanes = Sim.count(S, 'lane'), cov = Math.round(Sim.lanesCovered(S) * 100);
      h += `<tr><td>Lanes</td><td>${lanes}</td></tr><tr><td>Ball Returns</td><td>${Sim.count(S, 'ballreturn')} (cover 2 lanes each)</td></tr><tr><td>Ball Runners</td><td>${S.staff.filter(q => q.type === 'ballrunner').length} (cover 3-5 lanes each by skill)</td></tr><tr><td><b>Lanes with ball coverage</b></td><td><b class="${cov < 100 ? 'neg' : 'pos'}">${cov}%</b></td></tr></table><p class="muted">Uncovered lanes run up to 45% slower and guests lose mood waiting for balls.</p>`;
    } else if (dataTab === 'league') {
      const st = Sim.tourneyStatus(S), T = S.tourney, run = T && T.state === 'running', K = Sim.TOURNEY;
      h += `</table><p>Host a ${K.size}-player tournament: ${K.games} games each, entry ${money(K.entry)} each, ${money(K.prize)} prize pool. Lanes are reserved for the bowlers while it runs, and the buzz brings extra guests afterwards. Needs 3 working lanes; cooldown ${K.cooldown} days.</p>`;
      h += `<button data-act="tourney" ${st.ok ? '' : 'disabled'} class="big">${run ? 'Tournament running...' : 'Host tournament'}</button>${st.ok ? '' : chkHTML(Clarity.tourneyChecklist(sim))}`;
      const os = Sim.ownerStatus(S), OW = S.owner || { wins: 0, losses: 0, best: 0 };
      h += `<h4>Beat the Owner</h4><p>Play ${Sim.OWNER.name} yourself: 10 frames, you aim and set the power. ${money(Sim.OWNER.cost)} stake, ${money(Sim.OWNER.prize)} prize if you win. Once a day. Record ${OW.wins}-${OW.losses}, best game ${OW.best}.</p><button data-act="owner" ${os.ok ? '' : 'disabled'} class="big">Play ${Sim.OWNER.name}</button>${os.ok ? '' : chkHTML(Clarity.ownerChecklist(sim))}`;
      if (T) { const rows = Sim.tourneyStandings(S); h += `<h4>${run ? 'Live standings' : 'Last tournament'}</h4><table><tr><th align="left">Bowler</th><th>Games</th><th>Total</th><th>Best</th></tr>` + rows.map((r, i) => `<tr><td>${i + 1}. ${r.name}</td><td>${r.games}</td><td>${r.total}</td><td>${r.best}</td></tr>`).join('') + '</table>'; }
      h += '<h4>Trophy case</h4>' + (S.trophies.length ? S.trophies.map(t => `<div class="row">Day ${t.day}: ${t.name} &middot; ${t.total} pins</div>`).join('') : '<p class="muted">No champions yet.</p>');
      h += '<table>';
    } else if (dataTab === 'trends') {
      const hist = S.hist || [], sn = Sim.seasonOf(S);
      const byType = {}; for (const o of S.objects) if (Sim.DEFS[o.type].kind !== 'decor') byType[o.type] = (byType[o.type] || 0) + o.earned;
      const types = Object.entries(byType).sort((a, b) => b[1] - a[1]);
      h += `</table><p class="muted">${sn.icon} ${sn.name}: ${sn.blurb}</p>` + lineSvg(hist.map(x => x.net), '#7dffb0', 460, 90, 'Net profit per day') + lineSvg(hist.map(x => x.rating), '#ffd23f', 460, 90, 'Guest rating') + barSvg(((S.hourly && S.hourly.last.length) ? S.hourly.last : S.hourly.cur), '#4cc9f0', 460, 90, 'Guests through the day (previous day)');
      h += '<h4>Income by attraction type</h4>' + (types.length ? types.map(([t, v]) => `<div class="row"><span>${Sim.DEFS[t].name}</span><b>${money(v)}</b></div>`).join('') : '<p class="muted">Nothing yet.</p>');
      h += '<h4>Traffic heatmap</h4>' + heatSvg(S) + '<p class="muted">Red = busy walkways. Yellow dots = litter. Put bins, benches and cleaners where it glows.</p><table>';
    } else {
      const A = S.auto, row = (key, title, on, extra) => `<tr><td><b>${title}</b></td><td><button data-atog="${key}">${on ? 'ON' : 'off'}</button></td><td>${extra}</td></tr>`;
      const step = (key, field, v, unit) => `<button data-astep="${key}:${field}:-1">-</button> ${v}${unit} <button data-astep="${key}:${field}:1">+</button>`;
      h += row('shoes', 'Restock shoes', A.shoes.on, 'keep at least ' + step('shoes', 'min', A.shoes.min, ' pairs/size')) + row('balls', 'Restock balls', A.balls.on, 'keep at least ' + step('balls', 'min', A.balls.min, ' per wanted weight')) +
        (Sim.count(S, 'prizecounter') && A.prizes ? row('prizes', 'Restock prizes', A.prizes.on, 'keep at least ' + step('prizes', 'min', A.prizes.min, ' of each')) : '') + row('price', 'Auto pricing', A.price.on, 'raises price when queues form, lowers it when idle') + row('repair', 'Auto repair ($75)', A.repair.on, 'repair below ' + step('repair', 'below', A.repair.below, '%'));
      h += '</table><h4>Recent actions</h4>' + (S.autolog.length ? S.autolog.map(l => `<div class="row">${l}</div>`).join('') : '<p class="muted">Nothing yet.</p>') + '<p class="muted">Rules run every few seconds and only spend when cash is over $400 (repairs: $1000).</p><table>';
    }
    return h + '</table></div><button id="m-ok" class="big">Close</button>';
  }
  function dataModal(tabName) {
    if (!sim || modalOpen) return; tutFlags.data = true;
    dataTab = tabName || 'summary';   // always open on the at-a-glance summary unless a screen asked for a specific tab
    const wire = (c) => {
      c.querySelectorAll('[data-focus]').forEach(b => b.onclick = () => { const [fx, fy] = b.dataset.focus.split(',').map(Number); sfx('ui'); closeModal(); focusTile(fx, fy); });
      c.querySelectorAll('[data-asnooze]').forEach(b => b.onclick = () => { Clarity.snoozeAlert(sim, b.dataset.asnooze); sfx('ui'); refreshAlerts(true); redraw(); });
      c.querySelectorAll('[data-unsnooze]').forEach(b => b.onclick = () => { Clarity.unsnoozeAll(sim); sfx('ui'); refreshAlerts(true); redraw(); });
      c.querySelectorAll('[data-advdo]').forEach(b => b.onclick = () => { if (advisorDo(true) !== 'closed' && modalOpen) redraw(); }); // Dec 8 2026: in the Data screen "Do it" used to open its panel behind the card, or not at all
      c.querySelectorAll('[data-advplan]').forEach(b => b.onclick = () => { const r = Clarity.planIt(sim, Clarity.best(sim)); sfx('ui'); say(r.msg + (r.ok ? ' (Your list, on the right)' : '')); refreshTodo(true); refreshAlerts(true); redraw(); });
      c.querySelectorAll('[data-advhand]').forEach(b => b.onclick = () => { const a = Clarity.best(sim); if (!a.hand) return; const r = Clarity.perform(sim, a.hand.act); sfx(r.ok ? 'build' : 'bad'); say(r.ok ? 'Handed over: ' + r.msg : r.msg); refreshAlerts(true); redraw(); });
      c.querySelectorAll('[data-afix]').forEach(b => b.onclick = () => { const r = alertFixDo(b.dataset.afix, true); if (r === 'redraw' && modalOpen) redraw(); });
      c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); };
      c.querySelectorAll('[data-dtab]').forEach(b => b.onclick = () => { dataTab = b.dataset.dtab; sfx('ui'); redraw(); });
      wireEarn(c, () => { if (modalOpen) redraw(); }); // more ways to earn (Dec 10 2026)
      wireCosmicCtl(c, 'm'); wireLate(c, () => { if (modalOpen) redraw(); }); // the cosmic price and start, late nights (Dec 12 2026)
      c.querySelectorAll('[data-adsign]').forEach(b => b.onclick = () => { const r = Sim.signAd(sim, +b.dataset.adsign); sfx(r.ok ? 'build' : 'bad'); say(r.ok ? 'Signed! The catch starts tomorrow. Read the small print.' : r.reason); redraw(); });
      c.querySelectorAll('[data-addecl]').forEach(b => b.onclick = () => { Sim.declineAd(sim, +b.dataset.addecl); sfx('ui'); redraw(); });
      c.querySelectorAll('[data-adcancel]').forEach(b => b.onclick = () => { const r = Sim.cancelAd(sim, +b.dataset.adcancel); sfx(r.ok ? 'ui' : 'bad'); say(r.ok ? 'Deal cancelled. They took their logo back.' : r.reason); redraw(); });
      c.querySelectorAll('[data-ctsel]').forEach(b => b.onclick = () => { ctSel = +b.dataset.ctsel; const o = Sim.ensureContracts(sim).offers[ctSel]; lookOffer = o ? o.id : 0; sfx('ui'); redraw(); });
      c.querySelectorAll('[data-getmiss]').forEach(b => b.onclick = () => { const gd = b.closest && b.closest('[data-offer]'); if (gd) lookOffer = +gd.dataset.offer; if (getMissing(b.dataset.getmiss, true) === 'redraw') { redraw(); const r = $('modalcard').querySelector('[data-need="' + b.dataset.getmiss + '"]'); if (r && r.scrollIntoView) r.scrollIntoView({ block: 'center' }); } });
      c.querySelectorAll('[data-ctpage]').forEach(b => b.onclick = () => { ctOff = Math.max(0, Math.min(7, ctOff + 7 * (+b.dataset.ctpage))); sfx('ui'); redraw(); });
      c.querySelectorAll('[data-ctbook]').forEach(b => b.onclick = () => { const o = Sim.ensureContracts(sim).offers[ctSel]; if (!o) return; const [d, sl] = b.dataset.ctbook.split(':').map(Number); const r = Sim.bookContract(sim, o.id, d, sl); sfx(r.ok ? 'build' : 'bad'); const txt = r.ok ? r.text + ' It is under Booked below: make every requirement green.' : '\u2716 Not booked: ' + r.reason; say(r.ok ? r.text : 'Not booked: ' + r.reason); ctMsg = { ok: r.ok, text: txt, day: sim.day }; if (r.ok) { ctSel = 0; ctFlash = r.id; } redraw();
        if (r.ok) { const bk = $('modalcard') && $('modalcard').querySelector('.ctflash'); if (bk && bk.scrollIntoView) bk.scrollIntoView({ block: 'center' }); } });
      c.querySelectorAll('[data-ctdecline]').forEach(b => b.onclick = () => { const r = Sim.declineOffer(sim, +b.dataset.ctdecline); sfx(r.ok ? 'ui' : 'bad'); say(r.ok ? r.text : r.reason); ctMsg = { ok: r.ok, text: r.ok ? r.text : '\u2716 ' + r.reason, day: sim.day }; ctSel = 0; redraw(); });
      c.querySelectorAll('[data-ctcancel]').forEach(b => b.onclick = () => { const r = Sim.cancelContract(sim, +b.dataset.ctcancel); sfx(r.ok ? 'ui' : 'bad'); say(r.ok ? 'Cancelled. Deposit refunded minus a 10% fee, and the client is annoyed.' : r.reason); redraw(); });
      c.querySelectorAll('[data-menu]').forEach(b => b.onclick = () => { Sim.setMenu(sim, b.dataset.menu, !sim.menu[b.dataset.menu]); Clarity.noteRestock(sim); sfx('ui'); redraw(); });
      c.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const [k, v] = b.dataset.buy.split(':'); const r = Sim.buyStock(sim, k, v, 1); if (r.ok) { Clarity.noteRestock(sim); if (k === 'ball' || k === 'shoe') Clarity.remember(sim, { k: k === 'ball' ? 'ball' : 'buy', key: k === 'ball' ? +v || v : v, n: 1 }); } sfx(r.ok ? 'build' : 'bad'); if (!r.ok) say(r.reason); redraw(); });
      c.querySelectorAll('[data-marge]').forEach(b => b.onclick = () => { const r = Sim.reportMarge(sim); sfx(r.ok ? 'star' : 'bad'); if (!r.ok) say(r.reason); redraw(); });
      c.querySelectorAll('[data-pro]').forEach(b => b.onclick = () => { const r = Sim.buyProStock(sim, +b.dataset.pro); sfx(r.ok ? 'build' : 'bad'); if (!r.ok) say(r.reason); redraw(); });
      c.querySelectorAll('[data-buyp]').forEach(b => b.onclick = () => { const r = Sim.buyPrize(sim, b.dataset.buyp, Sim.PRIZE_LOT); if (r.ok) Clarity.noteRestock(sim); sfx(r.ok ? 'build' : 'bad'); if (!r.ok) say(r.reason); redraw(); });
      c.querySelectorAll('[data-atog]').forEach(b => b.onclick = () => { const k = b.dataset.atog; Sim.setAuto(sim, k, { on: !sim.auto[k].on }); sfx('ui'); redraw(); });
      c.querySelectorAll('[data-astep]').forEach(b => b.onclick = () => { const [k, f, d] = b.dataset.astep.split(':'); const big = f === 'below' || k === 'prizes'; const v = sim.auto[k][f] + (+d) * (big ? 5 : 1); Sim.setAuto(sim, k, { [f]: Math.max(f === 'below' ? 10 : 0, Math.min(f === 'below' ? 90 : k === 'prizes' ? 30 : 8, v)) }); sfx('ui'); redraw(); });
      c.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
        if (b.dataset.act === 'owner') { const r = Sim.startOwnerMatch(sim); if (!r.ok) { sfx('bad'); say(r.reason); redraw(); return; } closeModal(); ownerModal(r); return; }
        const r = Sim.startTournament(sim); sfx(r.ok ? 'build' : 'bad'); if (!r.ok) say(r.reason); redraw(); });
    };
    const redraw = () => { const c = $('modalcard'); c.innerHTML = dataHTML(); wire(c); };
    openModal(dataHTML(), wire);
  }
  // ---- campaign progress (medals, best days, seen intros): Platform.loadCampaign / saveCampaign
  let campData = null;
  const MEDAL_ICON = { gold: '\u{1F947}', silver: '\u{1F948}', bronze: '\u{1F949}' };
  function camp() {
    if (!campData) {
      campData = Platform.loadCampaign();
      const old = settings.medals || {}; const rank = { bronze: 1, silver: 2, gold: 3 };
      for (const id of Object.keys(old)) if (!campData.medals[id] || rank[old[id]] > rank[campData.medals[id]]) campData.medals[id] = old[id]; // migrate pre-chapter medals
    }
    return campData;
  }
  function campState() { return Sim.campaignState(camp().medals); }
  // Open every map (accessibility / story-skipping): a setting, so progression never blocks a player.
  function campLocked(it) { return !it.unlocked && !settings.campaignOpenAll; }
  function recordMedal(id, medal, day) {
    const c = camp(), rank = { bronze: 1, silver: 2, gold: 3 };
    if (!c.medals[id] || rank[medal] > rank[c.medals[id]]) c.medals[id] = medal;
    if (!c.best[id] || day < c.best[id]) c.best[id] = day;
    Platform.saveCampaign(c);
    settings.medals = settings.medals || {}; settings.medals[id] = c.medals[id]; Platform.saveSettings(settings);
  }
  const chkHTML = (list) => '<p class="muted chklist">' + list.map(k => `<span class="chk ${k.ok ? 'chk-ok' : 'chk-no'}">${k.ok ? '✓' : '✗'} ${k.text}</span>`).join('') + '</p>'; // a blocked button says what is missing
  function campaignModal() {
    const st = campState(), SC = Sim.SCENARIOS, c = camp(); const inChapters = new Set();
    const card = (it) => {
      const sc = SC[it.id], locked = campLocked(it), best = c.best[it.id], m = sc.medals || [];
      const goal = sc.reqs.length ? 'Goal: ' + sc.reqs.map(r => r.label.toLowerCase() + ' ' + r.target.toLocaleString('en-US')).join(', ') + '.' : '';
      const medalTxt = m.length ? ` Gold by day ${m[0]}, silver by ${m[1]}.` : '';
      return `<button class="item${locked ? ' locked' : ''}" ${locked ? 'disabled aria-disabled="true"' : `data-sc="${it.id}"`}><span class="nm">${locked ? '\u{1F512} ' : ''}${sc.name} <small class="muted">${sc.town}</small> ${MEDAL_ICON[it.medal] || ''}</span><span class="cost">${sc.dayLimit ? sc.dayLimit + ' days' : 'No limit'}</span><span class="bl">${locked ? '<b>Locked.</b> ' + ((it.checks || []).length ? it.checks.map(k => `<span class="chk ${k.ok ? 'chk-ok' : 'chk-no'}">${k.ok ? '✓' : '✗'} ${k.text}</span>`).join('') : it.why) : sc.blurb + ' ' + goal + medalTxt}${best ? ' Best: day ' + best + '.' : ''}</span></button>`;
    };
    let html = `<h2>Campaign</h2><p class="muted">Medal points ${st.points} of ${st.maxPoints}. Gold 3, silver 2, bronze 1. The finale needs ${st.finalePts}.</p><div style="max-height:400px;overflow:auto">`;
    for (const ch of st.chapters) {
      const done = ch.items.filter(i => i.medal).length;
      html += `<h3 style="margin:10px 0 2px">${ch.open || settings.campaignOpenAll ? '' : '\u{1F512} '}${ch.name} <small class="muted">${done}/${ch.items.length}</small></h3><p class="muted" style="margin:0 0 4px">${ch.blurb}</p>` + ch.items.map(it => { inChapters.add(it.id); return card(it); }).join('');
    }
    const extra = Object.keys(SC).filter(id => !inChapters.has(id));
    if (extra.length) html += '<h3 style="margin:10px 0 2px">Free Play</h3>' + extra.map(id => card({ id, medal: c.medals[id], unlocked: true, why: '' })).join('');
    html += `</div><button id="m-open" class="small">${settings.campaignOpenAll ? 'Lock maps again' : 'Open all maps'}</button><button id="m-ok">Back</button>`;
    openModal(html, (cm) => {
      cm.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => {
        const id = b.dataset.sc, it = st.chapters.reduce((a, ch) => a.concat(ch.items), []).find(i => i.id === id);
        if (it && campLocked(it)) { sfx('bad'); toast(it.why); return; }
        closeModal(); pickSituation(id);
      });
      const o = cm.querySelector('#m-open'); if (o) o.onclick = () => { settings.campaignOpenAll = !settings.campaignOpenAll; Platform.saveSettings(settings); sfx('ui'); closeModal(); campaignModal(); };
      cm.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); };
    });
  }
  // Story beat: a short run of dialogue lines, one modal that steps through them. Intro beats show once per map.
  function beatModal(ev) {
    const lines = ev.lines || []; if (!lines.length) return;
    if (ev.stage === 'intro') { const c = camp(); if (c.seen[ev.id]) return; c.seen[ev.id] = 1; Platform.saveCampaign(c); }
    const SP = Sim.SPEAKERS; let i = 0;
    const view = () => { const [who, text] = lines[i], sp = SP[who] || SP.you, last = i === lines.length - 1;
      return `<h2>${ev.stage === 'intro' ? ev.name : ev.stage === 'outro' ? 'Epilogue' : 'Day ' + ev.day}</h2><p style="font-size:44px;margin:4px" aria-hidden="true">${sp.icon}</p><p><b>${sp.name}</b></p><p class="beat-text" style="min-height:3.6em">&ldquo;${text}&rdquo;</p><p class="muted">${i + 1} / ${lines.length}</p><button id="m-ok" class="big">${last ? (ev.stage === 'intro' ? "Let's go" : 'Got it') : 'Next'}</button>`; };
    openModal(view(), (c) => {
      const wire = () => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); if (i < lines.length - 1) { i++; c.innerHTML = view(); wire(); } else closeModal(); }; };
      wire();
    });
  }
  function adEvent(ev) {
    if (ev.stage === 'paid') { floaters.push({ x: 24 * T, y: 14 * T, t: 0, text: '+' + money(ev.amount) + ' ' + ev.name, c: pal().cash }); return; }
    if (ev.stage === 'signed') { toast('Signed with ' + ev.name + '! +' + money(ev.bonus) + ' signing bonus.'); return; }
    if (ev.stage === 'cancel') { toast('Cancelled the deal. Fee ' + money(ev.fee) + '.'); return; }
    if (ev.stage === 'clause') { sfx('chaos'); openModal(`<h2>${ev.icon} ${ev.name}: the fine print</h2><p><i>${ev.intro}</i></p><p class="muted">This is how you lose the contract:</p><p style="font-size:15px"><b>${ev.text}</b></p><p class="muted">You signed it. Cancel in the Sponsors tab (fee applies), or hire a Lawyer to read these before you sign.</p><button id="m-ok" class="big">Cool. Cool cool cool.</button>`, (c) => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; }); return; }
    if (ev.stage === 'voided') { sfx('bad'); openModal(`<h2>${ev.icon} ${ev.name}: contract VOIDED</h2><p>The fine print got you:</p><p><b>${ev.reason}</b></p><p class="neg">You repay the signing bonus plus a fee: ${money(ev.fee)} in all. Rating -4.</p><button id="m-ok" class="big">Read the contract. Read it.</button>`, (c) => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; }); return; }
    if (ev.stage === 'breach') { toast(ev.icon + ' ' + ev.name + ' is unhappy (strike ' + ev.strikes + '/2): ' + ev.missing.map(m => m.split(' (')[0]).join('; ')); return; }
    if (ev.stage === 'terminated') { sfx('bad'); openModal(`<h2>${ev.icon} ${ev.name} has pulled out</h2><p>Two strikes. They want their signing bonus back and a ${money(ev.fee - 0)} total fee.</p><p class="muted">Their lawyer (a raccoon) will be in touch.</p><button id="m-ok" class="big">Ouch</button>`, (c) => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; }); return; }
    if (ev.stage === 'end') { sfx('star'); confetti(); openModal(`<h2>${ev.icon} ${ev.name}: deal complete</h2><p>You earned ${money(ev.paid)} in total${ev.perfect ? ', including a ' + money(ev.bonus) + ' loyalty bonus for zero strikes' : ''}.</p><p class="muted">Their banner comes down, your wall looks bare. Sponsors are always looking...</p><button id="m-ok" class="big">Pleasure doing business</button>`, (c) => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; }); }
  }
  function contractModal(ev) {
    if (ev.stage === 'fail') {
      sfx('bad');
      openModal(`<h2>Contract Failed</h2><p style="font-size:34px;margin:4px">\u{1F4DE}\u{1F4A5}</p><p><b>${ev.title}</b> for ${ev.client} fell through.</p>` + (ev.why && ev.why.length ? '<ul style="text-align:left">' + ev.why.map(w => `<li>${w}</li>`).join('') + '</ul>' : '') + `<p class="neg">You lose ${money(ev.loss || 0)} (deposit and penalty) and some reputation.</p><button id="m-ok" class="big">Ugh</button>`, (c) => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; });
    } else {
      sfx(ev.grade === 'poor' ? 'bad' : 'star'); if (ev.grade !== 'poor') confetti();
      const gl = { great: 'Five stars! Glowing reviews.', ok: 'Solid event. They paid in full.', poor: 'Disaster. They paid a fraction and told friends.' }[ev.grade];
      openModal(`<h2>${ev.title}: ${ev.grade.toUpperCase()}</h2><p><b>${ev.client}</b></p><p>${gl}</p><div class="row"><span>Guest mood</span><b>${ev.avg}</b></div><div class="row"><span>Got to play</span><b>${ev.played}%</b></div><div class="row"><span>Paid on completion</span><b>${money(ev.pay)}</b></div>` + (ev.bonus ? `<div class="row"><span>Bonus included</span><b>${money(ev.bonus)}</b></div>` : '') + '<button id="m-ok" class="big">Next!</button>', (c) => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; });
    }
  }
  function tourneyModal(ev) {
    sfx('star'); confetti();
    openModal(`<h2>Tournament Champion!</h2><p style="font-size:34px;margin:4px">\u{1F3C6}</p><p><b>${ev.champion}</b> wins with ${ev.total} pins and takes the ${money(ev.prize)} prize.</p>` +
      '<table>' + ev.standings.map((r, i) => `<tr><td>${i + 1}. ${r.name}</td><td>${r.total}</td></tr>`).join('') + '</table><p class="muted">Word spreads: expect extra guests for a while.</p><button id="m-ok" class="big">Nice</button>', (c) => { c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; });
  }
  // ---- Beat the Owner: a playable 10-frame match (timing mini-game: lock the aim, then the power).
  let bo = null;
  const fcount = (rolls) => { let i = 0, f = 0; while (f < 9 && i < rolls.length) { if (rolls[i] === 10) { i++; f++; } else if (i + 1 < rolls.length) { i += 2; f++; } else break; } return (f === 9 && Bowling.isComplete(rolls)) ? 10 : f; };
  function ownerModal(info) {
    bo = { name: info.name, skill: info.skill, pr: [], ow: [], phase: 'aim', ph: 0, aim: 0, pow: 0, ballT: 0, ballX: 0, pend: null, wait: 0, msg: 'Click, tap or press Space to lock the aim in the middle, then lock the power in the green zone.', who: 'pl', before: 10, shown: 10, done: false };
    openModal(`<h2>Beat the Owner: You vs ${info.name}</h2><canvas id="bo-cv" width="560" height="330" style="max-width:100%;background:#3a2450;border-radius:12px;cursor:pointer"></canvas>
      <p id="bo-msg" class="muted"></p><div id="bo-sb"></div><button id="bo-go" class="big">Lock it in (Space)</button><button id="bo-quit">Forfeit</button>`, (c) => {
      c.querySelector('#bo-cv').addEventListener('mousedown', (e) => { e.preventDefault(); boLock(); });
      c.querySelector('#bo-go').onclick = () => boLock();
      c.querySelector('#bo-quit').onclick = () => boFinish(true);
      boScoreboards(); boMsg();
    });
  }
  function boMsg() { const m = $('bo-msg'); if (m && bo) m.textContent = bo.msg; }
  function boScoreboards() {
    const e = $('bo-sb'); if (!e || !bo) return;
    const tot = (r) => Bowling.scoreGame(r).total;
    e.innerHTML = `<div class="row"><b>You: ${tot(bo.pr)}</b></div>${scoreboardHTML(bo.pr)}<div class="row"><b>${bo.name}: ${tot(bo.ow)}</b></div>${scoreboardHTML(bo.ow)}`;
  }
  function boLock() {
    if (!bo || bo.done) return;
    if (bo.phase === 'aim') { bo.lockAim = bo.aim; bo.phase = 'power'; bo.ph = 0; bo.msg = 'Now lock the power in the green zone.'; boMsg(); sfx('ui'); }
    else if (bo.phase === 'power') {
      const aimAcc = 1 - Math.min(1, Math.abs(bo.lockAim) * 1.2), powAcc = 1 - Math.min(1, Math.abs(bo.pow - 0.85) * 2.2);
      const eff = Math.max(0.12, Math.min(0.97, 0.18 + 0.5 * aimAcc + 0.3 * powAcc));
      const stand = Bowling.pinsStanding(bo.pr);
      bo.pend = Bowling.rollBall(eff, stand, { oil: 0.6, condition: 1 }, Math.random);
      bo.before = stand; bo.who = 'pl'; bo.phase = 'rolling'; bo.ballT = 0; bo.ballX = bo.lockAim; bo.shown = stand; sfx('ui');
    }
  }
  function boRollOwner() {
    const stand = Bowling.pinsStanding(bo.ow);
    bo.pend = Bowling.rollBall(bo.skill, stand, { oil: 0.6, condition: 1 }, Math.random);
    bo.before = stand; bo.who = 'ow'; bo.phase = 'rolling'; bo.ballT = 0; bo.ballX = (Math.random() - 0.5) * 0.5; bo.shown = stand;
  }
  function boResolve() { // a roll just finished: record it and decide whose turn is next
    const r = bo.who === 'pl' ? bo.pr : bo.ow, k = bo.pend; r.push(k); bo.pend = null;
    const label = k === bo.before ? (bo.before === 10 ? 'STRIKE!' : 'SPARE!') : k === 0 ? 'Gutter...' : k + ' pins';
    bo.react = { who: bo.who, kind: k === bo.before ? (bo.before === 10 ? 'strike' : 'spare') : k === 0 ? 'gutter' : 'ok', at: performance.now() };
    bo.msg = (bo.who === 'pl' ? 'You: ' : bo.name + ': ') + label; if (k === bo.before && bo.before === 10) { sfx('strike'); confetti(); } else if (k === bo.before) sfx('cash');
    bo.shown = Bowling.pinsStanding(r); boScoreboards(); boMsg();
    const pf = fcount(bo.pr), of = fcount(bo.ow);
    if (pf === 10 && of === 10) { bo.phase = 'end'; bo.wait = 1.2; return; }
    const ownerTurn = bo.who === 'pl' ? pf > of : of < pf; // owner bowls once the player's frame is complete
    if (bo.who === 'pl' && pf > of) { bo.phase = 'ownerwait'; bo.wait = 0.9; }
    else if (bo.who === 'ow' && of < pf) { bo.phase = 'ownerwait'; bo.wait = 0.9; }
    else { bo.phase = 'aim'; bo.ph = 0; bo.shown = Bowling.pinsStanding(bo.pr); bo.msg += '  Your turn: lock the aim.'; boMsg(); }
  }
  function boFinish(forfeit) {
    if (!bo) return; const b = bo; bo = null;
    const tot = (r) => Bowling.scoreGame(r).total; let you = tot(b.pr), lou = tot(b.ow);
    if (forfeit) { you = Math.min(you, 0); lou = Math.max(lou, 1); }
    const r = Sim.finishOwnerMatch(sim, you, lou);
    const head = r.result === 'win' ? 'You win!' : r.result === 'tie' ? 'A tie!' : 'Big Lou wins';
    if (r.result === 'win') { sfx('star'); confetti(); } else sfx('bad');
    $('modalcard').innerHTML = `<h2>${head}</h2><p>${forfeit ? 'You forfeited.' : `You ${you} &ndash; ${lou} ${b.name}.`} ${r.result === 'win' ? 'Prize: ' + money(r.reward) + ' and a rating boost.' : r.result === 'tie' ? 'Your stake was returned.' : 'You lose your $' + Sim.OWNER.cost + ' stake.'}</p>${forfeit ? '' : scoreboardHTML(b.pr) + scoreboardHTML(b.ow)}<button id="m-ok" class="big">Close</button>`;
    $('modalcard').querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); };
  }
  function boStep(dt) {
    if (!bo || bo.done) return;
    if (bo.phase === 'aim') { bo.ph += dt * 2.6; bo.aim = Math.sin(bo.ph); }
    else if (bo.phase === 'power') { bo.ph += dt * 3.2; bo.pow = (Math.sin(bo.ph - 1.57) + 1) / 2; }
    else if (bo.phase === 'rolling') { bo.ballT += dt / 0.9; if (bo.ballT >= 0.8) bo.shown = bo.before - bo.pend; if (bo.ballT >= 1.1) boResolve(); }
    else if (bo.phase === 'ownerwait') { bo.wait -= dt; if (bo.wait <= 0) boRollOwner(); }
    else if (bo.phase === 'end') { bo.wait -= dt; if (bo.wait <= 0) { bo.done = true; boFinish(false); } }
  }
  let boFx = null; // visual-only state for the Big Lou canvas (pins keep scattering after a roll resolves)
  function boDraw() {
    if (!bo) return; const cv = $('bo-cv'); if (!cv) return; const c = cv.getContext('2d'); const now = performance.now() / 1000;
    c.clearRect(0, 0, 560, 330);
    c.fillStyle = '#3a2450'; c.fillRect(0, 0, 560, 330); c.fillStyle = '#4a3062'; c.fillRect(0, 0, 560, 38); c.fillStyle = '#5b3d74'; c.fillRect(0, 262, 560, 68);
    Clay.lights(c, 560, -2, now);
    // lane
    const LW = 180, LH = 292, DF = 0.28, lcx = 130, lcy = 178, lx = lcx - LW / 2, ly = lcy - LH / 2;
    const info = Clay.lane(c, lcx, lcy, LW, LH, DF, now, 3), pcx = lx + info.sx + info.sw / 2, SX = 3.4, SY = 2.6;
    const foul = ly + LH - 36, sw2 = info.sw / 2 - 14, gw = Math.max(5, LW * 0.13), hoodP = { x: lx + LW - 26, y: ly + LH - 22 };
    Clay.hood(c, hoodP.x, hoodP.y, 1.5);
    // ---- the throw. A visual-only record (boFx) keeps the pins scattering / the sweep bar running after the roll resolves.
    if (boFx && boFx.bo !== bo) boFx = null;
    if (bo.phase === 'rolling' && bo.ballT >= 0.8 && bo.pend !== null && !boFx) {
      const rl = bo.who === 'pl' ? bo.pr : bo.ow, kn = bo.pend;
      boFx = { bo, t0: now, who: bo.who, before: bo.before, after: bo.before - kn, respotTo: Bowling.pinsStanding(rl.concat([kn])), bx: lcx + bo.ballX * sw2 * 0.6, key: 'bo:' + bo.pr.length + ':' + bo.ow.length + ':' + bo.who };
    }
    if (boFx && bo.phase === 'rolling' && bo.ballT < 0.8) boFx = null;      // a new roll has begun
    if (boFx && (now - boFx.t0) * 1.5 > 2.4) boFx = null;
    const fxt = boFx ? (now - boFx.t0) * 1.5 : -1, ballCol = bo.phase === 'rolling' || boFx ? (((boFx && boFx.who) || bo.who) === 'pl' ? '#3b6fd4' : '#c2413b') : (bo.phase === 'ownerwait' ? '#c2413b' : '#3b6fd4');
    let laneWho = null; // who is standing on the approach
    if (bo.phase === 'aim' || bo.phase === 'power') laneWho = 'pl';
    else if (bo.phase === 'rolling') laneWho = bo.who;
    else if (bo.phase === 'ownerwait') laneWho = (boFx && bo.wait > 0.55) ? boFx.who : 'ow';
    else if (boFx) laneWho = boFx.who;
    const g = { now, key: 'bo:idle', px: pcx, py0: ly + 8 + 24, sx: SX, sy: SY, edge: info.sw / 2 / SX, cx: lcx, half: info.sw / 2, gutX: LW / 2 - 5 - gw / 2, ry: foul - 6, br: 10, ps: 11, sz: 2.1, shoutSize: 26, shout: true, ballCol, before: bo.shown, after: bo.shown, respotTo: 10, ballP: null, vt: -1, ph: null, cel: null, hood: hoodP, bowler: null };
    let bx = lcx;
    if (laneWho === 'pl') bx = lcx + (bo.phase === 'aim' ? bo.aim : (bo.lockAim || 0)) * sw2 * 0.6;
    if (boFx) { Object.assign(g, { key: boFx.key, before: boFx.before, after: boFx.after, respotTo: boFx.respotTo, ballP: 1, vt: fxt }); const kn = boFx.before - boFx.after; g.cel = kn === 0 ? 'gutter' : kn === boFx.before ? (boFx.before === 10 ? 'strike' : 'spare') : null; bx = boFx.bx; }
    if (bo.phase === 'rolling' && bo.ballT < 0.8 && bo.pend !== null) { // ball in flight (or still in the bowler's hand)
      const gb = lcx + bo.ballX * sw2 * 0.6;
      Object.assign(g, { key: 'bo:' + bo.pr.length + ':' + bo.ow.length + ':' + bo.who, before: bo.before, after: bo.before - bo.pend, respotTo: 10, relX: gb + 6, ballP: bo.ballT < 0.1636 ? null : Math.min(1, (bo.ballT - 0.1636) / 0.6364), vt: -1 }); bx = gb;
      g.ph = bo.ballT < 0.5 ? Math.min(1, 0.1 + bo.ballT / 0.3 * 0.9) : null;
    } else {
      if (boFx) g.relX = boFx.bx + 6;
      const reacting = boFx && laneWho === boFx.who;   // still celebrating / sulking from the last roll
      if (bo.phase === 'power') g.ph = 0.1 + 0.2 * bo.pow;
      else if (bo.phase === 'aim' && !reacting) g.ph = 0.04;
      else if (bo.phase === 'ownerwait' && !reacting) g.ph = 0.3 * (1 - Math.max(0, Math.min(1, bo.wait / 0.55)));
    }
    if (laneWho) {
      const lou = laneWho === 'ow';
      g.bowler = { x: bx, y: ly + LH - 6, s: 0.8, shirt: lou ? '#d94f4f' : '#3b82d6', pants: lou ? '#4a3b6b' : '#3b3f6b', skin: lou ? '#efae8c' : '#f3c09f', hair: lou ? '#5a341f' : '#2a1c12', hat: lou ? 'tuft' : 'cap', capCol: '#2f5fb8', num: lou ? 7 : 1, seed: lou ? 11 : 23, noMood: !!(boFx && boFx.who !== laneWho) };
    }
    Clay.bowlScene(c, g);
    if (bo.phase === 'aim' || bo.phase === 'power') {
      const ax = lcx + (bo.phase === 'aim' ? bo.aim : bo.lockAim) * sw2, ay = foul - 70 + Clay.jit(2, now, 0.8);
      c.fillStyle = 'rgba(25,8,35,.3)'; c.beginPath(); c.moveTo(ax + 1.5, ay - 13 + 3); c.lineTo(ax + 12.5, ay + 12 + 3); c.lineTo(ax - 9.5, ay + 12 + 3); c.closePath(); c.fill();
      c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(ax, ay - 13); c.lineTo(ax + 11, ay + 12); c.lineTo(ax - 11, ay + 12); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.arc(ax - 2.5, ay + 3, 2.6, 0, 7); c.fill();
    }
    // power meter: a clay tube with a green zone
    const mx = 268, mt = 50, mh = 240, mw = 32; Clay.blob(c, mx, mt, mw, mh, 16, '#2a2342');
    const g0 = mt + mh * (1 - 0.95), g1 = mt + mh * (1 - 0.75); Clay.blob(c, mx + 4, g0, mw - 8, g1 - g0, 8, '#59c36a', { shadow: false });
    if (bo.phase === 'power') { const py = mt + 12 + (mh - 24) * (1 - bo.pow); Clay.blob(c, mx - 5, py - 7, mw + 10, 14, 7, '#ffd23f'); }
    Clay.tablet(c, mx - 6, 22, mw + 12, 20, '#5a3a6e'); c.fillStyle = '#ffe9b8'; c.font = 'bold 10px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillText('POWER', mx + mw / 2, 36);
    // scoreboard tablet
    const pf = Math.min(10, fcount(bo.pr) + 1), tot = (r) => Bowling.scoreGame(r).total;
    Clay.tablet(c, 326, 28, 222, 92, '#5a3a6e'); c.textAlign = 'left'; c.fillStyle = '#fff0d2'; c.font = 'bold 15px "Trebuchet MS", sans-serif'; c.fillText('Frame ' + pf + ' of 10', 342, 52);
    c.font = 'bold 13px "Trebuchet MS", sans-serif'; c.fillStyle = '#9fd3ff'; c.fillText('You  ' + tot(bo.pr), 342, 74); c.fillStyle = '#ff9d8f'; c.fillText(bo.name + '  ' + tot(bo.ow), 442, 74);
    c.fillStyle = '#ffd23f'; c.font = 'bold 13px "Trebuchet MS", sans-serif';
    c.fillText(bo.phase === 'aim' ? 'Lock the AIM' : bo.phase === 'power' ? 'Lock the POWER' : bo.phase === 'rolling' ? (bo.who === 'pl' ? 'Rolling...' : bo.name + ' rolls...') : bo.phase === 'ownerwait' ? bo.name + ' steps up' : 'Final tally...', 342, 102);
    // the two bowlers react to what just happened
    const rea = bo.react && (performance.now() - bo.react.at < 1900) ? bo.react : null, good = rea && (rea.kind === 'strike' || rea.kind === 'spare'), bad = rea && rea.kind === 'gutter';
    let lou = 'idle', you = 'idle';
    if (rea && rea.who === 'ow') { lou = good ? 'cheer' : bad ? 'sad' : 'smug'; you = good ? 'sad' : bad ? 'cheer' : 'idle'; }
    else if (rea && rea.who === 'pl') { you = good ? 'cheer' : bad ? 'sad' : 'idle'; lou = good ? 'sad' : bad ? 'smug' : 'idle'; }
    // whoever is on the approach is drawn there (back view); the other one watches from the side
    const hideLou = laneWho === 'ow', hideYou = laneWho === 'pl';
    if (!hideLou) Clay.person(c, 468, 318, { scale: 0.95, shirt: '#d94f4f', trim: '#fff0d2', skin: '#efae8c', hat: 'tuft', mustache: true, pose: lou, now, seed: 11, look: -1, tag: 'LOU' });
    if (!hideYou) Clay.person(c, 366, 322, { scale: 0.66, shirt: '#3b82d6', trim: '#fff0d2', skin: '#f3c09f', hat: 'cap', pose: you, now, seed: 23, look: -0.4, tag: 'YOU' });
  }
  function scenarioModal(ev) {
    if (ev.result === 'win') {
      sfx('star'); confetti();
      const before = campState(); recordMedal(ev.id, ev.medal, ev.day); const after = campState();
      const flat = (st) => st.chapters.reduce((a, ch) => a.concat(ch.items), []);
      const newly = after.chapters.filter((ch, i) => ch.open && !before.chapters[i].open && i > 0).map(ch => ch.name);
      const unlockedNow = flat(after).filter(it => it.unlocked && !flat(before).find(b => b.id === it.id).unlocked);
      const nextIt = flat(after).find((it, i, arr) => i > 0 && arr[i - 1].id === ev.id && it.unlocked);
      if (ev.outro && ev.outro.length) beatModal({ stage: 'outro', id: ev.id, name: ev.name, lines: ev.outro });
      openModal(`<h2>${ev.name} complete!</h2><p style="font-size:44px;margin:4px">${MEDAL_ICON[ev.medal]}</p><p>${ev.medal[0].toUpperCase() + ev.medal.slice(1)} medal on day ${ev.day}.</p><p class="muted">Medal points ${after.points} of ${after.maxPoints}.</p>`
        + (newly.length ? `<p><b>New chapter open: ${newly.join(', ')}</b></p>` : '') + (unlockedNow.length ? `<p>Unlocked: <b>${unlockedNow.map(u => u.name).join(', ')}</b></p>` : '')
        + `<button id="m-ok" class="big">Keep playing</button>` + (nextIt ? `<button id="m-next">Next: ${nextIt.name}</button>` : '') + `<button id="m-camp">Back to campaign</button>`, (c) => {
        c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; c.querySelector('#m-camp').onclick = async () => { await Platform.saveGame(Sim.serialize(sim)); closeModal(); toTitle(); campaignModal(); };
        const nx = c.querySelector('#m-next'); if (nx) nx.onclick = async () => { await Platform.saveGame(Sim.serialize(sim)); closeModal(); pickSituation(nextIt.id); };
      });
    } else {
      sfx('bad');
      openModal(`<h2>${ev.why ? 'Mission failed' : 'Out of time'}</h2><p>${ev.why ? ev.name + ': ' + ev.why : ev.name + ': the day limit passed before you hit every goal.'} You can keep playing this alley, or try again.</p><button id="m-ok" class="big">Keep playing</button><button id="m-retry">Try again</button>`, (c) => {
        c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); }; c.querySelector('#m-retry').onclick = () => { closeModal(); pickSituation(ev.id); };
      });
    }
  }
  function bankruptModal() {
    openModal(`<h2>Bankrupt!</h2><p>The bank has repossessed the bowling shoes. Better luck next time.</p>
      <button id="m-new" class="big">New Game</button><button id="m-main">Main Menu</button>`, (c) => {
      c.querySelector('#m-new').onclick = () => { closeModal(); pickSituation(sim && sim.scenario); };
      c.querySelector('#m-main').onclick = () => { closeModal(); toTitle(); };
    });
  }

  // ------------------------------------------------------------------ starting situations (Dec 11 2026)
  // Andy: "every time we start a campaign it's the same thing ... How can we give a different experience every time?"
  // Before a campaign map or free play: three situation cards drawn from the run's seed (the first is the seed's own
  // draw; the one you just played on this map never comes first), or 🎲 Surprise me. The map's goals stay the same.
  function pickSituation(mapId) {
    const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) | 0, key = mapId || 'free', last = (settings.sitLast || {})[key];
    const ids = Sim.sitOffer(seed, mapId, last), SC = mapId && Sim.SCENARIOS[mapId];
    const card = (id, i) => { const D = Sim.SITUATIONS[id]; return `<button class="sitcard${i === 0 ? ' first' : ''}" data-sit="${id}" aria-label="${(D.name + ', ' + D.diff + '. ' + D.story).replace(/"/g, '&quot;')}"><span class="sit-i" aria-hidden="true">${D.icon}</span><span class="sit-b"><span class="sit-n">${D.name}<em class="sit-d d-${D.diff.toLowerCase()}">${D.diff}</em></span><span class="sit-s">${D.hook}</span><span class="sit-w">${D.what.map(w => '<i>' + w + '</i>').join('')}</span></span><span class="sit-go" aria-hidden="true">Start ›</span></button>`; };
    const go = (id) => { sfx('ui'); settings.sitLast = settings.sitLast || {}; settings.sitLast[key] = id; try { Platform.saveSettings(settings); } catch (e) { /* fine */ } closeModal(); keepCampaignThen(() => { startNew(mapId || undefined, { seed, situation: id }); if (!mapId) howToIfFirst(); }); };
    openModal(`<div class="sitpick"><h2>How does your story start?</h2><p class="sit-m">${SC ? '<b>' + SC.name + '</b> · same goals, a different start.' : '<b>Free play</b> · pick where you begin.'} Tap a card.</p><div class="sitlist">${ids.map(card).join('')}</div><div class="sit-row"><button id="sit-rnd" class="sit-rnd">\u{1F3B2} Surprise me</button><button id="sit-back">Back</button></div></div>`, (c) => {
      c.querySelectorAll('[data-sit]').forEach(b => b.onclick = () => go(b.dataset.sit));
      c.querySelector('#sit-rnd').onclick = () => go(Sim.sitSurprise(seed, mapId, last));
      c.querySelector('#sit-back').onclick = () => { sfx('ui'); closeModal(); if (mapId) campaignModal(); };
    });
    const mc = $('modalcard'); if (mc && mc.classList) mc.classList.add('sitcardm');
  }
  // the opening goals in the goals panel, and League HQ's countdown and Get ready list
  function sitGoalsHTML() {
    const P = Sim.sitProgress(sim); if (!P) return '';
    let h = `<div class="goal sitgoal"><h4>${P.icon} ${P.name} <small class="muted">opening</small></h4><p class="sitstory">${Sim.SITUATIONS[P.id].story}</p>`;
    if (P.banner) h += `<div class="sitban">${P.banner}</div>`;
    if (P.ready && P.ready.length) h += '<div class="getready"><div class="gr-h">\u{1F4CB} Get ready</div>' + P.ready.map(b => `<div class="gr-row ${b.ready ? 'ok' : ''}"><div class="gr-t">${b.ready ? '✓' : '○'} <b>${b.title}</b> · ${b.when} ${Sim.CSLOTS[b.slot].name.toLowerCase()}</div>${b.ready ? '<div class="gr-m ok">Ready</div>' : b.missing.map(q => `<div class="gr-m">${q.label} <span class="muted">${q.have}/${q.need}</span>${getLinkHTML({ ok: false, r: q.r })}</div>`).join('')}</div>`).join('') + '</div>';
    h += P.goals.map(g => `<div class="req ${g.done ? 'met' : ''}"><span>${g.done ? '✓ ' : ''}${g.label}</span><span>${g.value.toLocaleString('en-US')}/${g.target.toLocaleString('en-US')}</span></div>${g.done ? '' : `<div style="margin:-1px 0 3px">${hbar(Math.min(1, g.value / g.target), 'var(--accent)', '')}</div>`}`).join('');
    if (P.note) h += `<div class="unl">${P.note}</div>`;
    return h + '</div>';
  }
  // the countdown chip over the floor (League HQ): always in sight, tap it for the Get ready list
  let sitBar = '', sitBarEl = null;
  function refreshSitBar() {
    const P = sim && Sim.sitProgress(sim), next = P && P.ready && P.ready.find(b => !b.ready), txt = P && P.banner ? P.banner + (P.ready && P.ready.length ? ' · ' + (next ? 'not ready yet' : 'all ready ✓') : '') : '';
    if (txt === sitBar) return; sitBar = txt;
    if (!sitBarEl && document.createElement) { sitBarEl = document.createElement('button'); sitBarEl.id = 'sitbar'; sitBarEl.type = 'button'; sitBarEl.title = 'Open the Get ready list'; sitBarEl.onclick = () => { sfx('ui'); sitReadyModal(); }; const st = $('stage'); if (st && st.appendChild) st.appendChild(sitBarEl); }
    if (!sitBarEl) return; sitBarEl.textContent = txt; if (sitBarEl.setAttribute) sitBarEl.setAttribute('aria-label', txt + '. Tap for the Get ready list.'); sitBarEl.className = txt ? (next ? 'on warn' : 'on') : '';
  }
  // what the situations say while you play (calm play: a short line; a booking that is not ready: a choice, never silent)
  function sitEvent(ev) {
    if (ev.stage === 'ask') { sitAskModal(ev); return; }
    const L = { loan: () => '\u{1F3E6} Loan payment ' + ev.paid + ' of 3 made ($' + ev.pay + ')' + (ev.left ? '. ' + ev.left + ' to go.' : '. Paid off!'), missed: () => '\u{1F3E6} Not enough cash for the $' + ev.pay + ' loan payment! The bank gives you one more day. Miss it again and it calls the loan in.',
      called: () => '\u{1F3E6} The bank called the loan in: $' + ev.owed + ' taken.', raise: () => '\u{1F31F} Rosa wants a raise by the end of day ' + ev.by + '. Staff tab > Raise, or tap her.', due: () => '\u{1F3E6} A $' + ev.pay + ' loan payment comes out at closing tonight.',
      insure: () => '\u{1F9FE} Insurance paid ' + money(ev.amount) + ' (' + money(ev.total) + ' of ' + money(ev.claim) + ').', goal: () => (calm() ? '' : '✅ ' + ev.text) };
    const f = L[ev.stage]; const t = f && f(); if (!t) return;
    if (ev.stage === 'missed' || ev.stage === 'called') sfx('bad'); say(t);
  }
  // the Get ready list as a card (the countdown chip opens it): one row per booking, what is missing, Get what's missing
  function sitReadyModal() {
    const P = sim && Sim.sitProgress(sim); if (!P || !P.ready) return;
    const rows = P.ready.map(b => `<div class="gr-row ${b.ready ? 'ok' : ''}"><div class="gr-t">${b.ready ? '✓' : '○'} <b>${b.title}</b> · ${b.client} · ${b.when} ${Sim.CSLOTS[b.slot].name.toLowerCase()}</div>${b.ready ? '<div class="gr-m ok">Ready</div>' : b.missing.map(q => `<div class="gr-m">${q.label} <span class="muted">${q.have}/${q.need}</span>${getLinkHTML({ ok: false, r: q.r })}</div>`).join('')}</div>`).join('');
    openModal(`<h2>\u{1F4CB} Get ready</h2><p class="sit-m">${P.banner || ''}. The last owner booked these; each row ticks off as you buy and build.</p><div class="getready big">${rows}</div><button id="m-ok" class="big">Back to the floor</button>`, (c) => {
      c.querySelectorAll('[data-getmiss]').forEach(b => b.onclick = () => { closeModal(); getMissing(b.dataset.getmiss, false); });
      c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); };
    });
  }
  function sitAskModal(ev) {
    sfx('phone'); const was = speed; setSpeed(0);
    openModal(`<h2>\u{1F4C5} ${ev.client} are here</h2><p>Their <b>${ev.title}</b> is not ready. Still missing:</p><ul class="sit-miss">${ev.missing.map(m => '<li>' + m + '</li>').join('')}</ul><p class="muted">The last owner took their ${money(ev.deposit)} deposit.</p><button id="sit-short" class="big">Run it short-handed <small>(${money(ev.pay)}, a grumpy group)</small></button><button id="sit-cancel">Cancel and refund ${money(ev.deposit)} <small>(buzz down)</small></button>`, (c) => {
      const done = (k) => { const r = Sim.sitChoose(sim, ev.id, k); sfx(r.ok ? 'ui' : 'bad'); closeModal(); say(r.ok ? r.text : r.reason); setSpeed(was || 1); refreshAll(true); };
      c.querySelector('#sit-short').onclick = () => done('short'); c.querySelector('#sit-cancel').onclick = () => done('cancel');
    });
  }
  const quirkTxt = (q) => q && q.quirk && Sim.QUIRKS[q.quirk] ? `<span class="quirk" title="${Sim.QUIRKS[q.quirk].blurb}">${Sim.QUIRKS[q.quirk].icon} ${Sim.QUIRKS[q.quirk].name}</span>` : '';
  // ------------------------------------------------------------------ flow
  function startNew(scenarioId, opts) {
    sim = (opts && opts.sim) || Sim.newGame(opts && opts.seed, scenarioId, opts && opts.situation ? { situation: opts.situation } : undefined); sim.humanDesk = true; sitBar = '-'; refreshSitBar(); celeQ = []; if (celeNow) nextCele(); deskTake = 0; flyQ = null; deskPick = { id: 0, lane: 0 }; mode = 'play'; speed = 1; lastSpeed = 1; sel = null; tool = null; floaters = []; bits = [];
    $('title').classList.add('hidden'); buildTabs(); homeCam(); refreshAll(true); setTimeout(() => { if (mode === 'play' && sim && sim.time < 3) homeCam(); }, 120); // re-home once the canvas has resized
    Platform.setRichPresence('Building a fun center'); curSlot = 'auto'; autoReset(); autosaveSoon('start'); // a new game is in the autosave within seconds
    for (const k of Object.keys(tutFlags)) delete tutFlags[k];
    if ((!scenarioId || scenarioId === 'pinwheel') && !(opts && opts.sim) && !settings.tutorialDone) startTutorial(); // the first campaign map is where most people start (playtest, Dec 2026)
  }
  async function startContinue(slot) {
    slot = slot || 'auto'; const str = await Platform.loadGame(slot);
    if (!str) { toast('No saved game'); return; }
    let loaded; try { loaded = Sim.deserialize(str); } catch (e) { toast('That save cannot be read (damaged, or from a different version of the game).'); return; }
    sim = loaded; sim.humanDesk = true; deskTake = 0; flyQ = null;
    curSlot = slot;
    mode = 'play'; speed = 1; sel = null; tool = null; floaters = []; bits = []; tutActive = false; $('tutorial').classList.add('hidden');
    autoReset(); if (slot !== 'auto') autosaveNow('load'); // the loaded game becomes the autosave at once, so a close right now keeps it
    if (slot === 'auto' && Platform.lastLoad && Platform.lastLoad.from === 'backup') say('The newest autosave was damaged, so the backup from ' + agoText(Platform.lastLoad.at) + ' was loaded.');
    $('title').classList.add('hidden'); buildTabs(); homeCam(); refreshAll(true); setTimeout(() => { if (mode === 'play' && sim && sim.time < 3) homeCam(); }, 120); // re-home once the canvas has resized
    if (sim.bankrupt) bankruptModal(); // a bankrupt autosave would otherwise load as a silent, frozen game
    if (!settings.news9b) { settings.news9b = 1; try { Platform.saveSettings(settings); } catch (e) { /* fine */ } newsLine = { icon: '\u2728', text: NEWS_9B, until: performance.now() + 60000 }; advSig = ''; } // once, on the first Continue after the update
  }
  // what's new (Dec 9 2026): one line in Coach Spare's ticker, the first time you continue a game after the update (no pop-up)
  const NEWS_9B = 'New: \u{1F4DD} Your list, tap a worker to see their jobs, hours on the staff calendar.';
  let newsLine = null;
  const newsOn = () => !!(newsLine && performance.now() < newsLine.until);
  function toTitle() {
    if (mode === 'play' && sim) autosaveNow('title'); // back to the menu: the game is saved first, whatever the button said
    sitBar = ''; if (sitBarEl) sitBarEl.className = '';
    mode = 'title'; sim = null; sel = null; tool = null; $('title').classList.remove('hidden');
    if (autoT) { clearTimeout(autoT); autoT = 0; }
    refreshContinue();
    Promise.all(['auto', Platform.KEPT].concat(Platform.SLOTS).map(id => Platform.hasSave(id))).then(a => { $('t-load').style.display = a.some(Boolean) ? '' : 'none'; });
    $('tutorial').classList.add('hidden'); tutActive = false;
    makeDemo(); if (window.Modes) Modes.refreshTitle();
  }
  function makeDemo() {
    demo = Sim.newGame(2024); demo.stars = 4; demo.cash = 99999;
    Sim.place(demo, 'lane', 19, 16); Sim.place(demo, 'lane', 22, 16); Sim.place(demo, 'bumper', 25, 16);
    demo.plot = 1;
    Sim.place(demo, 'snack', 19, 25); Sim.place(demo, 'restroom', 28, 23); Sim.place(demo, 'laser', 14, 16);
    Sim.place(demo, 'minigolf', 15, 23); Sim.place(demo, 'pinball', 30, 16); Sim.place(demo, 'ballpit', 30, 19);
    Sim.hire(demo, 'mascot'); Sim.hire(demo, 'janitor'); demo.cash = 99999;
    Sim.step(demo, 90);
  }

  // ------------------------------------------------------------------ left panel
  let tabSig = '';
  function buildTabs() {
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    const body = $('tabbody');
    if (tab === 'staff') { body.innerHTML = ''; tabSig = ''; refreshStaffTab(true); return; }
    body.innerHTML = '';
    for (const [type, d] of Object.entries(DEFS)) {
      if (d.cat !== tab) continue;
      const b = document.createElement('button'); b.className = 'item'; b.dataset.type = type;
      b.innerHTML = `<span class="nm">${d.name}</span><span class="cost"></span><span class="bl">${d.blurb}</span>${d.earn ? `<span class="earnln">\u{1F4B5} ${d.earn}</span>` : ''}`; // how it earns (Dec 10 2026)
      b.onclick = () => { if (!sim) return; if (!Sim.isUnlocked(sim, type)) { sfx('bad'); say('Locked: earn more stars'); return; } tool = (tool === type ? null : type); placeRot = 0; moving = null; sel = null; sfx('ui'); refreshItems(); updateGhost(); }; // a new tool re-checks the spot under the mouse
      body.appendChild(b);
    }
    refreshItems();
  }
  function ensureNeedCss() { // the gold "Needed for a booking" mark (Dec 10 2026)
    try {
      const h = document.head || document.documentElement; if (!h || document.getElementById('need-css')) return;
      const st = document.createElement('style'); st.id = 'need-css';
      st.textContent = `.needtag{display:block;margin-top:2px;font-size:12px;line-height:1.3;font-weight:700;color:#ffd23f;white-space:normal;text-align:left}.needtag i{font-style:normal;opacity:.85}.needtag.ok{color:#7bd88f;font-weight:600}
tr.needrow:not(.ok) td,tr.needsub:not(.ok) td{background:rgba(255,210,63,.14)}tr.needrow:not(.ok) td{border-top:2px solid #ffd23f!important}tr.needsub:not(.ok) td{border-bottom:2px solid #ffd23f!important}tr.needrow:not(.ok) td:first-child,tr.needsub:not(.ok) td:first-child{box-shadow:inset 4px 0 0 #ffd23f}tr.needrow:not(.ok) td:last-child{box-shadow:inset -4px 0 0 #ffd23f}tr.needsub td{padding:0 6px 6px!important;border-top:0!important}tr.needsub:not(.ok) td{box-shadow:inset 4px 0 0 #ffd23f,inset -4px 0 0 #ffd23f!important}tr.needrow.ok td{border-bottom:0!important}
#tabbody .item .needwrap{grid-column:1/-1;grid-row:3}
#tabbody .item.needed{outline:3px solid #ffd23f;outline-offset:-2px;box-shadow:0 0 12px rgba(255,210,63,.5)}#tabbody .item .needwrap:empty{display:none}
.needrow.flash td,#tabbody .item.flash{animation:needflash .9s ease-in-out 3}@keyframes needflash{50%{box-shadow:0 0 0 4px #ffd23f,0 0 18px #ffd23f}}
@media (prefers-reduced-motion: reduce){.needrow.flash td,#tabbody .item.flash{animation:none}}
.getmiss{font-size:11px!important;padding:1px 8px!important;min-height:24px;margin:2px 0 2px 4px;background:#ffd23f!important;color:#2a1838!important;border-radius:8px;font-weight:800;vertical-align:middle}`;
      h.appendChild(st);
    } catch (e) { /* the mark is a nicety */ }
  }
  function refreshItems() {
    if (!sim || tab === 'staff') return;
    ensureNeedCss(); const NS = needsNow();
    document.querySelectorAll('#tabbody .item').forEach(b => {
      const type = b.dataset.type, d = DEFS[type], unlocked = Sim.isUnlocked(sim, type);
      { const N = NS['obj:' + type]; let wr = b.querySelector('.needwrap'); if (!wr && N && b.appendChild) { wr = document.createElement('span'); wr.className = 'needwrap'; b.appendChild(wr); } // needed for a booking: outlined, a tag, first in the list
        const html = N ? needTagHTML(N) : ''; if (wr && wr.innerHTML !== html) wr.innerHTML = html;
        b.classList.toggle('needed', !!N && N.short > 0); b.classList.toggle('flash', !!N && N.short > 0 && needFlash === N.key); if (b.style) b.style.order = N ? (N.short > 0 ? '-2' : '-1') : ''; }
      const c = b.querySelector('.cost');
      const cost = Sim.costOf(sim, type);
      c.textContent = unlocked ? money(cost) : '\u{1F512} ' + d.unlock + '★'; // the hover card lists what the star still needs
      c.classList.toggle('no', !unlocked || sim.cash < cost);
      b.classList.toggle('locked', !unlocked); b.classList.toggle('sel', tool === type);
      const tip = Clarity.buildTip(sim, type); if (b.title !== tip) { b.title = tip; b.setAttribute && b.setAttribute('aria-description', tip.replace(/\n/g, '. ')); } // hover: what it does, who likes it, upkeep, unlock
    });
  }
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  let hireShift = 'am'; // the hire screen asks which shift (Dec 7 2026)
  function traitTxt(t) { return t ? Sim.TRAITS[t] : 'No quirks'; }
  function refreshStaffTab(force) {
    if (!sim || tab !== 'staff') return;
    Sim.refreshCandidates(sim);
    const sig = sim.staff.map(s => s.id + ':' + s.skill + ':' + s.wage + ':' + Math.round(s.mood / 10) + ':' + Math.round((s.stress || 0) / 5) + ':' + (s.off || '') + ':' + s.shift + ':' + (s.brk ? Math.ceil(s.brk.left) : '') + ':' + Sim.jobsOf(s).map(j => j.id).join('.') + ':' + (s.job || '') + ':' + (s.jobNote ? s.jobNote.text : '') + ':' + ((Sim.hoursInfo(sim, s) || {}).text || '')).join(',') + '|' + (sel && sel.kind === 'staff' ? sel.id : 0) + '|' + sim.stars + '|' + sim.day + '|' + Math.floor(sim.cash / 50) + '|' + hireShift + '|' + (sim.vacant || []).length + '|' + (sim.dayTime < 54 ? 0 : 1) + '|' + (sim.requests || []).map(r => r.id).join(',') + '|' + Sim.calHoles(sim).length;
    if (!force && sig === tabSig) return; tabSig = sig;
    const body = $('tabbody'); let html = '';
    // shifts (Dec 7 2026): who is on now, and the holes ("No desk clerk this evening")
    const holes = Sim.staffHoles(sim), onNow = sim.staff.filter(q => !q.off), nreq = (sim.requests || []).length, wk = Sim.calHoles(sim).length;
    // your crew (Dec 9 2026): tap a name for the worker panel (Now, Next, the jobs you gave, Add a job); the camera flies to them
    if (sim.staff.length) html += `<h4 style="margin:2px 0 2px">\u{1F465} Your crew <span class="muted" style="font-weight:600;font-size:11px">tap a name: what they are doing and their jobs</span></h4><div id="crew">${sim.staff.map(q => { const stt = Sim.staffStatus(sim, q), nj = Sim.jobsOf(q).length; return `<button data-wopen="${q.id}" class="${sel && sel.kind === 'staff' && sel.id === q.id ? 'sel' : ''}" title="${q.name}, ${STAFF_DEFS[q.type].name}: ${stt.text}"><i class="${stt.k}"></i>${q.name.split(' ')[0]}${nj ? ' \u{1F4CB}' + nj : ''}<small>${STAFF_DEFS[q.type].name}</small></button>`; }).join('')}</div>`;
    html += `<button id="b-cal" class="item" style="min-height:48px;margin:2px 0 6px;border:2px solid ${nreq || wk ? '#ffd23f' : '#ffffff33'}"><span class="nm">\u{1F4C5} Weekly calendar</span><span class="cost">${nreq ? nreq + ' request' + (nreq > 1 ? 's' : '') : ''}</span><span class="bl">${wk ? wk + ' hole' + (wk > 1 ? 's' : '') + ' in the next 7 days' : 'Every post covered for the next 7 days'}${sim.staff.some(q => Sim.sickOn(q, sim.day)) ? ' · \u{1F912} someone is off sick' : ''}</span></button>`;
    html += `<button id="b-lanes" class="item" style="min-height:48px;margin:2px 0 6px;border:2px solid #ffffff33"><span class="nm">\u{1F3B3} Lane schedule</span><span class="cost"></span><span class="bl">Who has which lane today, and when. Tap a booking to move it.</span></button>`;
    html += `<div class="goal" id="staff-now" style="margin:4px 0 8px"><h4 style="margin:0 0 4px">\u{1F552} On now (${onNow.length} of ${sim.staff.length})</h4>` +
      (onNow.length ? `<div style="font-size:12px">${onNow.map(q => `${q.name.split(' ')[0]} <span class="muted">${STAFF_DEFS[q.type].name}</span>`).join(' · ')}</div>` : '<div class="muted" style="font-size:12px">Nobody is on the floor right now.</div>') +
      sim.staff.filter(q => q.off === 'break').map(q => `<div style="font-size:12px;color:#ffd23f">\u2615 ${q.name} on break, back in ${Sim.realSecs(q.brk.left)}</div>`).join('') +
      holes.map(h => `<div class="req" style="color:#ff8fa3;font-size:12px"><span>\u26A0 ${h.text}</span><button class="mini" data-hirehole="${h.type}:${h.half === 'pm' ? 'pm' : 'am'}" title="Hire someone for that shift">Hire</button></div>`).join('') +
      (sim.vacant || []).map(v => `<div style="font-size:12px" class="muted">${v.name} quit on day ${v.day}. <button class="mini" data-closepost="${v.type}" title="Stop counting this post as a hole">Close the post</button></div>`).join('') + '</div>';
    html += `<div class="row" style="font-size:12px;margin:0 0 6px" id="hire-shift"><span>New hires work:</span>${Object.entries(Sim.SHIFTS).map(([k, v]) => `<button data-hshift="${k}" class="${hireShift === k ? 'on' : ''}" title="${v.hours}${k === 'all' ? ' (long hours: stress builds fast)' : ''}" style="padding:2px 6px;font-size:11px;${hireShift === k ? 'outline:2px solid var(--accent)' : ''}">${v.name}</button>`).join('')}</div><p class="muted" style="margin:-2px 0 6px;font-size:11px">${Sim.SHIFTS[hireShift].hours}, 2 days off a week: ${hireShift === 'all' ? '60 h a week, 20 h of it overtime (1.5x pay, more stress)' : '32.5 h a week'}.</p>`;
    for (const [type, d] of Object.entries(STAFF_DEFS)) {
      const n = sim.staff.filter(s => s.type === type).length, lk = sim.stars < d.unlock;
      html += `<h4 style="margin:8px 0 2px">${d.name} <span class="muted">(${n} hired)</span></h4><p class="muted" style="margin:0 0 4px;font-size:12px">${d.blurb}</p>${d.earn ? `<p class="earnln" style="margin:0 0 4px">\u{1F4B5} ${d.earn}</p>` : ''}`; // how it earns (Dec 10 2026)
      if (lk) { html += `<p class="muted">Locked (${d.unlock}★)</p>`; continue; }
      if (type === 'scheduler' && sim.day < Sim.CAL.schedDay) { html += `<p class="muted">Hiring from day ${Sim.CAL.schedDay}.</p>`; continue; }
      if (d.needs && !Sim.count(sim, d.needs)) { html += `<p class="muted">Build a ${DEFS[d.needs].name} first.</p>`; continue; } // the Rink Guard (Dec 9 2026)
      if (d.own && !sim.cands[type]) Sim.refreshCandidates(sim);
      (sim.cands[type] || []).forEach((c, i) => {
        const hw = !Sim.OFFICE[type] && c.hours > 0 ? `<span class="hw">⏱ Wants ${c.hours} h a week (${Sim.wantKind(c.hours)})${c.hours > Sim.HOURS.otOver ? ': happy to do overtime' : ''}</span>` : '';
        html += `<button class="item" data-hire="${type}:${i}" title="${c.trait ? Sim.TRAIT_BLURB[c.trait] : ''}"><span class="nm">${c.name}</span><span class="cost">${Sim.OFFICE[type] ? money(c.wage) + '/day' : money(Math.round(c.wage * Sim.STAFF_LIFE.perShift)) + '/shift'}</span><span class="bl">${stars(c.skill)} &middot; ${traitTxt(c.trait)}${hw}</span></button>`;
      });
    }
    html += '<h4 class="muted" style="margin:10px 0 2px">Your staff</h4>';
    if (!sim.staff.length) html += '<p class="muted">Nobody yet.</p>';
    for (const s of sim.staff) {
      const stt = Sim.staffStatus(sim, s), off = Sim.OFFICE[s.type], str = Math.round(s.stress || 0), DW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const shiftTxt = off ? 'Office hours' : `${Sim.SHIFTS[s.shift || 'all'].name} shift${(s.daysOff || []).length ? ', off ' + s.daysOff.map(d => DW[d]).join(' + ') : ''}`;
      const hi = Sim.hoursInfo(sim, s);
      html += `<div class="row staff-card" data-staffcard="${s.id}" style="font-size:12px;margin:4px 0;padding:4px;border:1px solid ${s.warned ? '#ff4d6d' : '#ffffff22'};border-radius:6px"><button data-wopen="${s.id}" title="Open ${s.name.split(' ')[0]}'s panel: what they are doing, what is next, their jobs" style="padding:2px 8px;font-size:12px;font-weight:800;min-height:32px">${s.name} \u{1F441}</button> <span class="muted">${STAFF_DEFS[s.type].name}</span> <b style="color:${stt.k === 'on' ? '#7ae582' : stt.k === 'break' ? '#ffd23f' : '#adb5bd'}">${stt.text}${stt.k === 'break' ? ' ' + stt.left + ' s' : ''}</b><br>${stars(s.skill)} &middot; ${traitTxt(s.trait)}${s.quirk ? ' &middot; ' + quirkTxt(s) : ''} &middot; ${off ? money(s.wage) + '/day' : money(Math.round(s.wage * Sim.STAFF_LIFE.perShift)) + ' a shift' + (s.shift === 'all' ? ' (2 a day)' : '')}<br>${shiftTxt}${hi ? ' &middot; ' + hoursChip(hi) + (hi.k === 'under' ? ' <span style="color:#ffb703">wants more hours</span>' : '') : ''}` +
        (off ? '' : `<br>Stress ${str} <div class="meter"><i style="width:${str}%;background:${str >= 65 ? 'var(--bad)' : str >= 40 ? 'var(--accent)' : 'var(--good)'}"></i></div>${s.warned ? '<b style="color:#ff4d6d">\u26A0 ' + s.name.split(' ')[0] + ' is stressed and may quit</b>' : str >= 55 ? '<span class="muted">Working slower</span>' : ''}`) + '<br>' +
        (off ? '' : `<button data-break="${s.id}" ${s.off ? 'disabled' : ''} title="Send them on a break now (their post is empty meanwhile)" style="padding:2px 6px;font-size:11px">\u2615 Break</button> <button data-sendhome="${s.id}" ${s.off && s.off !== 'break' ? 'disabled' : ''} title="End their shift now: paid for the half-day, stress drops more than a break, the post is empty for the rest of the shift" style="padding:2px 6px;font-size:11px">\u{1F3E0} Send home</button> <button data-shift="${s.id}" title="Switch shift: Morning, Evening, Double" style="padding:2px 6px;font-size:11px">Shift: ${Sim.SHIFTS[s.shift || 'all'].name}</button> `) +
        `<button data-train="${s.id}" ${s.skill >= 5 || sim.cash < Sim.trainCost(s) ? 'disabled' : ''} style="padding:2px 6px;font-size:11px">Train ${s.skill >= 5 ? '(max)' : money(Sim.trainCost(s))}</button> <button data-raise="${s.id}" title="+$5 a day: mood up, stress down" style="padding:2px 6px;font-size:11px">Raise +$5</button> <button data-fire="${s.id}" style="padding:2px 6px;font-size:11px">Fire</button>${jobQueueHTML(s)}</div>`;
    }
    body.innerHTML = html;
    { const bc = body.querySelector('#b-cal'); if (bc) bc.onclick = () => { sfx('ui'); calendarModal({ tab: 'staff', holes: Sim.calHoles(sim).length > 0 }); }; }
    { const bl = body.querySelector('#b-lanes'); if (bl) bl.onclick = () => { sfx('ui'); calendarModal({ tab: 'lanes' }); }; }
    body.querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { const [t, i] = b.dataset.hire.split(':'); const r = Sim.hire(sim, t, +i, hireShift); sfx(r.ok ? 'build' : 'bad'); if (!r.ok && r.reason) say(r.reason); else if (r.ok) say('Hired for the ' + Sim.SHIFTS[hireShift].name.toLowerCase() + ' shift (' + Sim.SHIFTS[hireShift].hours + ').'); refreshStaffTab(true); });
    body.querySelectorAll('[data-hshift]').forEach(b => b.onclick = () => { hireShift = b.dataset.hshift; sfx('ui'); refreshStaffTab(true); });
    body.querySelectorAll('[data-hirehole]').forEach(b => b.onclick = () => { const [t, h] = b.dataset.hirehole.split(':'); hireShift = h; sfx('ui'); refreshStaffTab(true); const e = body.querySelector(`[data-hire="${t}:0"]`); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'center' }); });
    body.querySelectorAll('[data-closepost]').forEach(b => b.onclick = () => { Sim.closePost(sim, b.dataset.closepost); sfx('ui'); refreshStaffTab(true); });
    body.querySelectorAll('[data-break]').forEach(b => b.onclick = () => { const r = Sim.sendBreak(sim, +b.dataset.break); sfx(r.ok ? 'ui' : 'bad'); if (!r.ok && r.reason) say(r.reason); refreshStaffTab(true); });
    body.querySelectorAll('[data-sendhome]').forEach(b => b.onclick = () => { const q = sim.staff.find(x => x.id === +b.dataset.sendhome), r = Sim.sendHome(sim, +b.dataset.sendhome); sfx(r.ok ? 'ui' : 'bad'); if (!r.ok && r.reason) say(r.reason); else if (r.ok && q) say(q.name + ' went home early. Stress is down; the post is empty until the next shift.'); refreshStaffTab(true); });
    body.querySelectorAll('[data-shift]').forEach(b => b.onclick = () => { const q = sim.staff.find(x => x.id === +b.dataset.shift); if (!q) return; const ks = Object.keys(Sim.SHIFTS), nx = ks[(ks.indexOf(q.shift || 'all') + 1) % ks.length]; Sim.setShift(sim, q.id, nx); sfx('ui'); say(q.name + ' now works the ' + Sim.SHIFTS[nx].name.toLowerCase() + ' shift.'); refreshStaffTab(true); });
    body.querySelectorAll('[data-train]').forEach(b => b.onclick = () => { const r = Sim.trainStaff(sim, +b.dataset.train); sfx(r.ok ? 'star' : 'bad'); if (!r.ok && r.reason) say(r.reason); refreshStaffTab(true); });
    body.querySelectorAll('[data-raise]').forEach(b => b.onclick = () => { const r = Sim.raiseStaff(sim, +b.dataset.raise); sfx(r.ok ? 'cash' : 'bad'); if (!r.ok && r.reason) say(r.reason); refreshStaffTab(true); });
    body.querySelectorAll('[data-fire]').forEach(b => b.onclick = () => { Sim.fire(sim, +b.dataset.fire); sfx('ui'); refreshStaffTab(true); });
    wireJobQ(body, () => refreshStaffTab(true));
    body.querySelectorAll('[data-wopen]').forEach(b => b.onclick = () => { openWorker(+b.dataset.wopen, true); refreshStaffTab(true); });
  }
  // a worker's jobs (Dec 9 2026): the list in your order, ↑ sooner, ↓ later, ✕ off; the next shift they start
  function jobQueueHTML(q) {
    const J = Sim.jobsOf(q), note = q.jobNote && q.jobNote.day >= sim.day - 1 ? q.jobNote.text : ''; if (!J.length && !note) return '';
    const nx = Sim.nextShift(sim, q), when = !J.length ? '' : !nx ? 'no shift this week: hand them to someone else' : nx.now && sim.dayTime >= 2 ? 'now, before the rounds' : nx.at === 0.5 ? 'when back from the break' : 'first thing ' + Clarity.whenShort(nx.text).replace(/^first thing /, '');
    return `<div class="jobq"><b>\u{1F4CB} Jobs you gave (${J.length})</b>${when ? ' <span class="muted">' + when + '</span>' : ''}` + J.map((j, i) => `<div class="jr ${q.job === j.id ? 'doing' : ''}"><span>${i + 1}. ${Sim.jobText(sim, j)}${q.job === j.id ? ' (on it)' : ''}</span><button data-jobup="${q.id}:${j.id}" ${i ? '' : 'disabled'} aria-label="Sooner" title="Sooner">↑</button><button data-jobdn="${q.id}:${j.id}" ${i < J.length - 1 ? '' : 'disabled'} aria-label="Later" title="Later">↓</button><button data-jobdel="${q.id}:${j.id}" aria-label="Take it off the list" title="Take it off the list">✕</button></div>`).join('') + (note ? `<div class="note">${note}</div>` : '') + '</div>';
  }
  function wireJobQ(root, after) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('[data-jobup],[data-jobdn],[data-jobdel]').forEach(b => b.onclick = () => {
      const k = b.dataset.jobup ? 'up' : b.dataset.jobdn ? 'dn' : 'del', [sid, jid] = (b.dataset.jobup || b.dataset.jobdn || b.dataset.jobdel).split(':').map(Number);
      const r = k === 'del' ? Sim.unassignJob(sim, sid, jid) : Sim.moveJob(sim, sid, jid, k === 'up' ? -1 : 1); sfx(r.ok ? 'ui' : 'bad'); say(r.ok ? (k === 'del' ? 'Taken off the list.' : k === 'up' ? 'Moved up: sooner.' : 'Moved down: later.') : r.reason); if (after) after(); refreshAll(true); });
  }
  // ------------------------------------------------------------------ the worker panel (Andy, Dec 9 2026: "I don't see the
  // ability to click on a worker to figure out what is on their list of things to do (specifically the handyman)")
  // Tap a worker on the floor (2D or 3D) or a name in the Staff tab: a card over the floor, on every screen size, with
  // Now, Next, the jobs you gave (↑ ↓ ✕) and Add a job. Always all of it, even with nothing on the list.
  let wcard = null, wcSig = '', wcAdd = false, wcHold = false, wcFor = 0;
  const HOUR_COL = { ok: '#3ddc97', under: '#ffb703', over: '#ff5d73' };
  function hoursChip(hi) { // "32.5 / 40 h · 4 h OT", coloured: green on target, amber under, red over
    if (!hi) return ''; const col = HOUR_COL[hi.k] || '#fff';
    return `<span class="hrs ${hi.k}" style="color:${col}" title="${hi.hours} h scheduled in the next 7 days, ${hi.want} h wanted (${hi.kind})${hi.ot ? ', ' + hi.ot + ' h overtime (1.5x pay, more stress)' : ''}">${hi.hours} / ${hi.want} h${hi.ot ? ' <b class="otb">' + hi.ot + ' h OT</b>' : ''}</span>`;
  }
  function hoursLine(hi, first) {
    if (!hi) return '';
    const why = hi.k === 'under' ? first + ' wants more hours (' + hi.want + ' a week)' : hi.k === 'over' ? 'more hours than ' + first + ' wants (' + hi.want + ')' : 'about the hours ' + first + ' wants';
    return `<div class="wc-hours ${hi.k}">⏱ This week: ${hoursChip(hi)} <span class="muted">· ${why}${hi.ot ? '; overtime is 1.5x pay and more stress' : ''}</span></div>`;
  }
  function emptyJobsText(P) {
    const how = P.type === 'handyman' ? 'something broken' : P.type === 'janitor' ? 'a mess' : 'a guest problem';
    return `None yet. Long-press ${how} and pick <b>Hand to ${P.first}</b>, or tap <b>Add a job</b>.`;
  }
  function workerCardHTML(P) {
    const jobs = P.jobs, add = wcAdd && P.canJobs ? Sim.addableJobs(sim, P.id) : [];
    const wq = sim.staff.find(q => q.id === P.id); let h = `<div class="wc-h"><b>${P.name}</b><span class="muted">${P.role}</span>${wq && wq.quirk ? quirkTxt(wq) : ''}<span class="wc-st ${P.status.k}">${P.status.text}</span><button data-wc="close" aria-label="Close the worker panel" title="Close">✕</button></div>`;
    h += `<div class="wc-sec"><span class="wc-k">Now</span><b class="wc-now">${P.now}</b></div>`;
    h += `<div class="wc-sec"><span class="wc-k">Next</span><ol class="wc-next">${P.next.slice(0, 5).map(t => `<li>${t}</li>`).join('') || '<li class="muted">Nothing planned</li>'}</ol></div>`;
    if (P.hours) h += hoursLine(P.hours, P.first);
    if (P.canJobs) {
      h += `<div class="wc-jobs"><div class="wc-k" style="margin-bottom:2px">\u{1F4CB} Jobs you gave (${jobs.length})${jobs.length ? ' <span class="muted" style="font-weight:600">done first, in this order</span>' : ''}</div>`;
      h += jobs.length ? jobs.map((j, i) => `<div class="jr ${j.doing ? 'doing' : ''}"><span>${i + 1}. ${j.text}${j.doing ? ' (on it)' : ''}</span><button data-jobup="${P.id}:${j.id}" ${i ? '' : 'disabled'} aria-label="Sooner" title="Sooner">↑</button><button data-jobdn="${P.id}:${j.id}" ${i < jobs.length - 1 ? '' : 'disabled'} aria-label="Later" title="Later">↓</button><button data-jobdel="${P.id}:${j.id}" aria-label="Take it off the list" title="Take it off the list">✕</button></div>`).join('') : `<p class="wc-empty">${emptyJobsText(P)}</p>`;
      h += `<button class="wc-add ${wcAdd ? 'on' : ''}" data-wc="add" aria-expanded="${wcAdd}">${wcAdd ? '▴ Close the list' : '➕ Add a job'}</button>`;
      if (wcAdd) h += add.length ? `<div class="wc-pick" role="list">${add.map((a, i) => `<button data-wcadd="${i}" role="listitem">${a.icon} ${a.text}</button>`).join('')}</div>` : `<p class="wc-empty">Nothing for a ${P.role.toLowerCase()} to do right now.</p>`;
      h += '</div>';
    } else h += '<p class="wc-empty">Office staff keep office hours: no floor jobs.</p>';
    h += `<div class="wc-foot"><button data-wc="show">\u{1F4CD} Show me</button>${P.hours ? '<button data-wc="cal">\u{1F4C5} Calendar</button>' : ''}</div>`;
    return h;
  }
  function ensureWorkerCard() {
    if (wcard || !document.createElement) return wcard; const st = $('stage'); if (!st || !st.appendChild) return null;
    wcard = document.createElement('div'); wcard.id = 'wcard'; wcard.className = 'hidden'; if (wcard.setAttribute) { wcard.setAttribute('role', 'dialog'); wcard.setAttribute('aria-label', 'Worker'); }
    st.appendChild(wcard);
    if (wcard.addEventListener) {
      wcard.addEventListener('pointerdown', () => { wcHold = true; }); window.addEventListener('pointerup', () => setTimeout(() => { wcHold = false; }, 0));
      wcard.addEventListener('click', (ev) => { const b = ev.target && ev.target.closest ? ev.target.closest('button') : null; if (b) workerCardClick(b); });
    }
    return wcard;
  }
  function workerCardClick(b) {
    if (!sim || !b || b.disabled) return; const d = b.dataset || {}, q = sel && sel.kind === 'staff' && sim.staff.find(x => x.id === sel.id); if (!q) return;
    if (d.wc === 'close') { sfx('ui'); sel = null; wcAdd = false; refreshInspector(); renderWorkerCard(true); return; }
    if (d.wc === 'add') { sfx('ui'); wcAdd = !wcAdd; renderWorkerCard(true); return; }
    if (d.wc === 'show') { sfx('ui'); if (Sim.staffShown(q)) focusTile(q.x, q.y); else say(q.name.split(' ')[0] + ' is not in right now: ' + Sim.workerPanel(sim, q.id).when + '.'); return; }
    if (d.wc === 'cal') { sfx('ui'); calendarModal({ tab: 'staff' }); return; }
    if (d.wcadd !== undefined) { const a = Sim.addableJobs(sim, q.id)[+d.wcadd]; if (!a) return; const r = Sim.assignJob(sim, q.id, a.job); sfx(r.ok ? 'build' : 'bad'); say(r.ok ? Sim.jobText(sim, a.job) + ': ' + r.text : r.reason); if (r.ok) wcAdd = false; drainJobs(); renderWorkerCard(true); refreshAll(true); return; }
    if (d.jobup || d.jobdn || d.jobdel) { const k = d.jobup ? 'up' : d.jobdn ? 'dn' : 'del', [sid, jid] = (d.jobup || d.jobdn || d.jobdel).split(':').map(Number);
      const r = k === 'del' ? Sim.unassignJob(sim, sid, jid) : Sim.moveJob(sim, sid, jid, k === 'up' ? -1 : 1); sfx(r.ok ? 'ui' : 'bad'); say(r.ok ? (k === 'del' ? 'Taken off the list.' : k === 'up' ? 'Moved up: sooner.' : 'Moved down: later.') : r.reason); renderWorkerCard(true); refreshAll(true); }
  }
  function drainJobs() { if (!sim) return; sim.events = sim.events.filter(ev => !(ev.type === 'job' && ev.stage === 'assign')); } // the say() line already told you
  function renderWorkerCard(force) {
    const el = ensureWorkerCard(); if (!el) return;
    const q = sim && mode === 'play' && sel && sel.kind === 'staff' ? sim.staff.find(x => x.id === sel.id) : null;
    if (!q || modalOpen) { if (!el.classList.contains('hidden')) el.classList.add('hidden'); wcSig = ''; return; }
    if (wcFor !== q.id) { wcFor = q.id; wcAdd = false; }
    if (wcHold && !force) return; // never rebuild under a finger (it would eat the tap)
    const P = Sim.workerPanel(sim, q.id), add = wcAdd ? Sim.addableJobs(sim, q.id).map(a => a.text).join('|') : '';
    const sig = JSON.stringify([P.now, P.next, P.jobs, P.status, P.hours && P.hours.text, P.hours && P.hours.k, wcAdd, add]); if (!force && sig === wcSig && !el.classList.contains('hidden')) return; wcSig = sig;
    el.innerHTML = workerCardHTML(P); el.classList.remove('hidden');
  }
  // open a worker's panel from anywhere (the floor, the Staff tab's crew strip): select him, and fly the camera there
  function openWorker(id, fly) {
    if (!sim) return; const q = sim.staff.find(x => x.id === id); if (!q) return;
    sel = { kind: 'staff', id }; wcAdd = false; sfx('ui'); refreshInspector(); renderWorkerCard(true);
    if (fly) { if (compactUI()) drawer(''); if (Sim.staffShown(q)) focusTile(q.x, q.y); else say(q.name.split(' ')[0] + ' is not in right now: ' + Sim.workerPanel(sim, q.id).when + '.'); }
  }
  // who a tap at floor point (fx, fy) means (Dec 9 2026): staff win over guests when both are close (they are what you
  // tap people for), and the reach grows when the floor is small on screen, so a phone tap lands. Off-shift staff at
  // home are not on the floor and cannot be tapped.
  function personAt(fx, fy, cap) {
    if (!sim) return null; let ppt = 32;
    try { const r = canvas.getBoundingClientRect(); ppt = T * cam.z * (r.width / Math.max(1, canvas.width)); } catch (e) { /* fine */ }
    const reach = Math.min(cap || 2.4, Math.max(v3on() ? 1 : 0.75, (canHover ? 18 : 30) / Math.max(1, ppt))); // 30 px on a touch screen, 18 with a mouse
    let best = null, bd = 1e9;
    for (const st of sim.staff) { if (!Sim.staffShown(st)) continue; const d = Math.min(Math.hypot(st.x - fx, st.y - fy), Math.hypot(st.x - fx, st.y - 0.35 - fy)); if (d < reach && d * 0.7 < bd) { bd = d * 0.7; best = { kind: 'staff', id: st.id }; } }
    for (const g of sim.guests) { if (g.delay > 0) continue; const d = Math.hypot(g.x - fx, g.y - fy); if (d < Math.min(reach, 0.9) && d < bd) { bd = d; best = { kind: 'guest', id: g.id }; } }
    return best;
  }
  // in 3D a figure stands up off the floor, so a tap on his body lands on the floor behind him: match taps against
  // where each worker is drawn on screen instead (his middle, half a tile up)
  function personAtScreen(cx, cy) {
    if (!sim || !v3on()) return null; let r; try { r = canvas.getBoundingClientRect(); } catch (e) { return null; }
    const reach = canHover ? 22 : 34; let best = null, bd = reach;
    for (const st of sim.staff) { if (!Sim.staffShown(st)) continue;
      for (const lift of [0.15, 0.55]) { const q = View3D.project(st.x * T, st.y * T, lift, canvas.width, canvas.height); if (q.behind) continue;
        const d = Math.hypot(r.left + q.x / canvas.width * r.width - cx, r.top + q.y / canvas.height * r.height - cy); if (d < bd) { bd = d; best = { kind: 'staff', id: st.id }; } } }
    return best;
  }
  function ensureDec9bCss() {
    try {
      const h = document.head || document.documentElement; if (!h || document.getElementById('dec9b-css')) return;
      const st = document.createElement('style'); st.id = 'dec9b-css';
      st.textContent = `#wcard{position:absolute;left:.6rem;bottom:.6rem;z-index:26;width:min(23rem,calc(100% - 1.2rem));max-height:calc(100% - 1.2rem);overflow-y:auto;background:rgba(32,20,46,.97);border:2px solid #7b6cff;border-radius:1rem;padding:.55rem .7rem .6rem;color:#fff;font-size:13px;box-shadow:0 .5rem 1.2rem #000a;text-align:left}
#wcard.hidden{display:none}#wcard .wc-h{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 4px}#wcard .wc-h b{font-size:16px}#wcard .wc-h button{margin-left:auto;min-width:44px;min-height:44px;border-radius:12px;padding:0}
#wcard .wc-st{font-size:11px;font-weight:800;border-radius:8px;padding:1px 7px;background:#ffffff1c}#wcard .wc-st.on{background:#3ddc9733;color:#bff5dc}#wcard .wc-st.break{background:#ffd23f33;color:#ffe9a8}
#wcard .wc-sec{display:flex;gap:8px;align-items:flex-start;margin:4px 0}#wcard .wc-k{flex:0 0 auto;min-width:3.2em;font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:.04em;color:#cfc7ff;padding-top:2px}
#wcard .wc-now{font-size:15px}#wcard .wc-next{margin:0;padding-left:1.2em}#wcard .wc-next li{margin:1px 0}
#wcard .wc-hours{margin:6px 0;padding:4px 8px;border-radius:10px;background:#ffffff10;line-height:1.35}#wcard .wc-hours.under{background:#ffb70322}#wcard .wc-hours.over{background:#ff5d7322}
#wcard .hrs{font-weight:900}#wcard .otb,#modalcard .otb{display:inline-block;font-size:10px;font-weight:900;background:#ff5d2d;color:#fff;border-radius:6px;padding:0 4px;margin-left:3px}
#wcard .wc-jobs{margin:6px 0 0;padding:6px 8px;border-radius:10px;background:#7b6cff22;border:1px solid #7b6cff66}#wcard .jr{display:flex;align-items:center;gap:4px;margin:3px 0}#wcard .jr span{flex:1}#wcard .jr.doing span{color:#bff5dc;font-weight:800}
#wcard .jr button{min-width:44px;min-height:44px;padding:0 6px;border-radius:10px;margin:0}#wcard .wc-empty{margin:3px 0;color:#e6defa;line-height:1.35}
#wcard .wc-add{width:100%;min-height:44px;margin:4px 0 0;border-radius:12px;font-weight:800;background:#3ddc97;color:#08321f}#wcard .wc-add.on{background:#4b4370;color:#fff}
#wcard .wc-pick{display:flex;flex-direction:column;gap:4px;margin-top:4px}#wcard .wc-pick button{min-height:44px;text-align:left;border-radius:10px;margin:0;padding:4px 10px;font-weight:700}
#wcard .wc-foot{display:flex;gap:6px;margin-top:6px}#wcard .wc-foot button{flex:1;min-height:44px;border-radius:12px;margin:0;font-weight:800}
@media (max-width:760px),(max-height:520px),(orientation:portrait) and (max-width:1100px){#wcard{left:.4rem;right:.4rem;width:auto;bottom:4.2rem;max-height:56%}}
@media (max-height:520px){#wcard{bottom:.4rem;left:auto;right:.4rem;width:min(22rem,60%);max-height:calc(100% - .8rem)}}
body.on-title #wcard{display:none!important}
#crew{display:flex;flex-wrap:wrap;gap:4px;margin:2px 0 8px}#crew button{min-height:44px;border-radius:12px;padding:3px 9px;margin:0;font-size:12px;font-weight:800;text-align:left;line-height:1.15}#crew button small{display:block;font-weight:600;opacity:.85;font-size:10px}#crew button.sel{outline:3px solid #ffd23f}
#crew button i{font-style:normal;display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px;background:#adb5bd}#crew button i.on{background:#3ddc97}#crew button i.break{background:#ffd23f}
#modalcard .cal .nm .hrs{display:block;font-weight:800;font-size:10px}#modalcard .cal .c .otc{position:absolute;left:1px;bottom:1px;font-size:8px;line-height:1;font-style:normal;font-weight:900;background:#ff5d2d;color:#fff;border-radius:4px;padding:1px 2px}
#modalcard .cal-ask.ot{border:2px solid #ff5d2d;background:#ff5d2d22}#modalcard .cal-ask.otres{border:2px solid #7b6cff}
.item .hw{display:block;font-size:11px;color:#cfc7ff;font-weight:700}`;
      h.appendChild(st);
    } catch (e) { /* styling is optional */ }
  }
  function refreshLand() {
    if (!sim) return;
    const next = Sim.PLOTS[sim.plot + 1];
    const el = $('land');
    if (!next) { el.innerHTML = '<button disabled>Land fully expanded</button>'; return; }
    el.innerHTML = `<button id="b-land" ${sim.cash < next.cost ? 'disabled' : ''}>Expand land ${money(next.cost)}</button>`;
    $('b-land').onclick = () => { const r = Sim.buyPlot(sim); if (r.ok) { sfx('star'); say('Land expanded!'); } else sfx('bad'); };
  }

  // ------------------------------------------------------------------ Your list (Dec 8 2026: "Plan it" puts a card here)
  // One tidy place, at the top of the right panel (the Goals drawer on a phone): what you planned, oldest first. Tap an
  // item to do it; ✕ takes it off. Things that stopped being true drop off by themselves (Clarity.todo).
  let todoEl = null, todoSig = '', todoBtn = null;
  // the 📝 button in the top bar (Dec 9 2026, Andy said yes): the count of things on Your list; tap it to open the list
  // (on a phone the Goals drawer, scrolled to the list; on a desktop the list at the top of the right panel flashes)
  function ensureTodoBtn() {
    if (todoBtn || !document.createElement) return; const tb = $('topbar'), sp = tb && tb.querySelector ? tb.querySelector('.spacer') : null; if (!tb || !sp || !tb.insertBefore) return;
    todoBtn = document.createElement('button'); todoBtn.id = 'btn-todo'; todoBtn.className = 'dim'; todoBtn.type = 'button'; todoBtn.title = 'Your list: the things you planned. Tap to open it.';
    if (todoBtn.setAttribute) todoBtn.setAttribute('aria-label', 'Your list'); tb.insertBefore(todoBtn, sp); todoBtn.onclick = () => openTodo();
  }
  // Dec 9 2026 (Andy: "I didn't see the list of my activities"): the button is always there, "📝 0" dimmed when nothing
  // is planned, and tapping it with an empty list shows the list with one line on how to add to it
  let todoOpen = false;
  function openTodo() {
    if (!sim) return; sfx('ui'); todoOpen = true; refreshTodo(true); const n = Clarity.todo(sim).length, right = $('right');
    if (compactUI()) drawer('right');
    if (right && todoEl) { try { right.scrollTop = Math.max(0, (todoEl.offsetTop || 0) - 6); } catch (e) { /* fine */ } }
    if (todoEl && todoEl.classList) { todoEl.classList.remove('flash'); void todoEl.offsetWidth; todoEl.classList.add('flash'); setTimeout(() => { if (todoEl) todoEl.classList.remove('flash'); }, 1500); }
    if (!compactUI()) say(n ? 'Your list (' + n + ') is at the top right. Tap a thing to go there and do it.' : 'Your list is at the top right. Nothing planned yet: "Plan it" on Coach\'s card puts things there.');
  }
  // Fly there first (Dec 9 2026, Andy said yes): a thing tied to a spot on the floor glides the camera there and the spot
  // pulses, then the action happens (a one-tap job is done, a build tool opens with the ghost on a free spot near it).
  let flyQ = null;
  function flyThen(p, fn) {
    if (!p || !sim) { fn(); return; }
    if (compactUI()) drawer(''); // the drawer would hide the floor
    focusTile(p.x, p.y, p.kind === 'obj' ? p.id : 0);
    if (settings.reduceMotion) { flyQ = null; fn(); return; }
    flyQ = { fn, t: 0, d: 0.8, x: p.x, y: p.y };
  }
  // a free spot for a build near (x, y) (or near the others of its kind, or the middle of the floor): the ghost's top-left
  function buildSpot(type, near) {
    if (!sim || !DEFS[type]) return null; const d = Sim.dimsOf(type, placeRot), P = Sim.PLOTS[sim.plot]; let c = near;
    if (!c) { const same = sim.objects.filter(o => o.type === type); c = same.length ? { x: same.reduce((a, o) => a + o.x + o.w / 2, 0) / same.length, y: same.reduce((a, o) => a + o.y + o.h / 2, 0) / same.length } : { x: (P.x0 + P.x1) / 2, y: (P.y0 + P.y1) / 2 }; }
    const tiles = []; for (let y = P.y0; y + d.h <= P.y1; y++) for (let x = P.x0; x + d.w <= P.x1; x++) tiles.push({ x, y, d: Math.hypot(x + d.w / 2 - c.x, y + d.h / 2 - c.y) });
    tiles.sort((a, b) => a.d - b.d); let n = 0;
    for (const t of tiles) { if (++n > 400) break; if (Sim.canPlace(sim, type, t.x, t.y, { rot: placeRot }).ok) return { x: t.x, y: t.y }; }
    return null;
  }
  // where a card, a list item or a report button points on the floor: { at, spot } (spot: where a build tool's ghost goes)
  function actPlace(t) {
    if (!sim || !t || !t.act) return null;
    if (t.act.k === 'tool') { if (!DEFS[t.act.type] || !Sim.isUnlocked(sim, t.act.type)) return null; const f = Clarity.placeOf(sim, t), sp = buildSpot(t.act.type, f); if (!sp) return f ? { at: f } : null; const d = Sim.dimsOf(t.act.type, placeRot); return { at: { x: sp.x + d.w / 2, y: sp.y + d.h / 2, kind: 'spot' }, spot: sp }; }
    const p = Clarity.placeOf(sim, t); return p ? { at: p } : null;
  }
  function refreshTodo(force) {
    if (!sim) return; const right = $('right'); if (!right || !document.createElement) return; ensureTodoBtn();
    if (!todoEl) { todoEl = document.createElement('section'); todoEl.id = 'todobox'; if (todoEl.setAttribute) todoEl.setAttribute('aria-label', 'Your list'); const gb = $('goalsbox'); if (gb && gb.parentNode === right && right.insertBefore) right.insertBefore(todoEl, gb); else if (right.appendChild) right.appendChild(todoEl);
      if (todoEl.addEventListener) todoEl.addEventListener('click', (ev) => { const b = ev.target && ev.target.closest ? ev.target.closest('button') : null; if (!b || !sim) return;
        if (b.dataset.tododel) { Clarity.todoRemove(sim, b.dataset.tododel); sfx('ui'); refreshTodo(true); return; }
        if (b.dataset.todoclose) { todoOpen = false; sfx('ui'); refreshTodo(true); return; }
        if (b.dataset.todo) { const t = Clarity.todo(sim).find(x => x.id === b.dataset.todo); if (!t) return; const pl = actPlace(t); sfx('ui');
          flyThen(pl && pl.at, () => { if (!sim) return; const r = Clarity.todoDo(sim, t.id); // the camera is there: now do it
            if (r.ui) { sfx('ui'); uiAct(r.ui, pl && pl.spot); } else { sfx(r.ok ? 'build' : 'bad'); say(r.msg); } refreshTodo(true); refreshAll(true); }); } }); }
    const L = Clarity.todo(sim), hot = !!(sim.orphans && sim.orphans.length), sig = L.map(t => t.id + t.title).join('|') + '|' + Math.floor(sim.cash / 25) + '|' + hot + '|' + todoOpen; if (!force && sig === todoSig) return; todoSig = sig;
    if (todoBtn) { todoBtn.textContent = '\u{1F4DD} ' + L.length; if (todoBtn.classList) { todoBtn.classList.remove('hidden'); todoBtn.classList.toggle('dim', !L.length && !hot); todoBtn.classList.toggle('hot', hot); } if (todoBtn.setAttribute) todoBtn.setAttribute('aria-label', 'Your list: ' + L.length + (L.length === 1 ? ' thing' : ' things') + (hot ? ', a job needs a new worker' : '') + '. Tap to open it.'); } // always in the top bar (Dec 9 2026)
    if (L.length) todoOpen = false; // the list shows itself once it has something on it
    if (todoEl.classList) todoEl.classList.toggle('hidden', !L.length && !todoOpen);
    todoEl.innerHTML = !L.length && todoOpen ? `<h3><span>\u{1F4DD} Your list</span><em>0</em><button class="tdel" data-todoclose="1" aria-label="Close Your list" title="Close" style="min-width:44px;min-height:44px">✕</button></h3><p class="todo-empty">Nothing planned yet. Tap <b>\u{1F4DD} Plan it</b> on a Coach card or in the closing report, or long-press something on the floor.</p>` : L.length ? `<h3><span>\u{1F4DD} Your list</span><em>${L.length}</em></h3>` + L.slice(0, 6).map(t => { const pl = Clarity.placeOf(sim, t) || (t.act && t.act.k === 'tool'); return `<div class="todo"><button class="tdo" data-todo="${t.id}" title="${pl ? 'Go there and do it' : 'Do it now'}">${t.icon} ${t.title}<small>${t.label || 'Do it'}${pl ? ' <span class="pin" aria-label="goes there first">\u{1F4CD}</span>' : ''}</small></button><button class="tdel" data-tododel="${t.id}" aria-label="Take it off the list" title="Take it off the list">✕</button></div>`; }).join('') + (L.length > 6 ? `<p class="muted" style="margin:2px 0;font-size:12px">+${L.length - 6} more</p>` : '') : '';
  }

  // ------------------------------------------------------------------ right panel
  let goalSig = '';
  function refreshGoals() {
    const gp = Sim.goalProgress(sim), sc = Sim.scenarioProgress(sim);
    const rg = Sim.rgoalProgress(sim), tr = (sim.trouble || []).filter(t => t.day === sim.day).slice(0, 6), wp = (sim.problems || []).slice().sort((a, b) => a.due - b.due);
    const sig = JSON.stringify([calm(), gp, sc, Sim.sitProgress(sim), !!settings.advancedView, rg, tr.length, tr[0] && tr[0].t, Math.round(sim.buzz || 0), wp.map(p => p.id + (p.worse ? 'w' : '') + Math.ceil((p.due - sim.time) / 5))]); if (sig === goalSig) return; goalSig = sig;
    if (wp.length) ensureCalCss();
    const wpHtml = wp.length ? `<div class="goal waiting"><h4>\u23F3 Waiting for you (${wp.length})</h4>` + wp.map(p => { const D = Sim.PROBLEMS[p.kind]; return `<div class="req"><span>${D.icon} <b>${D.name}</b>${p.worse ? ' <b style="color:#ff8fa3">worse</b>' : ''} <span class="muted">${Sim.realSecs(p.due - sim.time)}</span></span><button class="mini" data-prob="${p.id}" title="Handle it">Handle it</button></div>`; }).join('') + '</div>' : '';
    const rgHtml = rg ? `<div class="goal ${rg.done ? 'done' : ''}"><h4>\u{1F3AF} ${rg.done ? 'Goal met!' : 'Goal of the day'}</h4><div class="req ${rg.done ? 'met' : ''}"><span>${rg.label}</span><span>${rg.value}/${rg.target}</span></div>${rg.done ? '' : hbar(Math.min(1, rg.value / rg.target), 'var(--accent)', '')}<div class="unl">${rg.done ? 'A new one comes tomorrow.' : 'By day ' + rg.until + ' · pays ' + money(rg.reward) + ' and buzz'}</div></div>` : '';
    const trHtml = tr.length ? `<div class="goal trouble"><h4>⚠ Trouble today (${(sim.trouble || []).filter(t => t.day === sim.day).length})</h4>` + tr.map(t => `<div class="req"><span>${t.text}</span><button class="mini" data-show="${t.x},${t.y}" title="Show me">Show</button></div>`).join('') + '</div>' : '';
    const scHtml = sc ? `<div class="goal ${sc.done ? 'done' : ''}"><h4>\u{1F3AF} ${sc.name}${sc.done ? ' \u2713 ' + sc.medal : ''}</h4>` + sc.reqs.map(r => `<div class="req ${r.met ? 'met' : ''}"><span>${r.label}</span><span>${Math.min(r.value, 99999).toLocaleString('en-US')}/${r.target.toLocaleString('en-US')}</span></div>`).join('') + (sc.dayLimit ? `<div class="unl">Day ${sc.day} of ${sc.dayLimit}</div>` : '') + '</div>' : '';
    // progressive disclosure: only the NEXT star is shown in full. Finished stars fold into one line, later ones are teasers.
    const cur = gp.findIndex(g => !g.done), adv = !!settings.advancedView, doneG = gp.filter(g => g.done);
    const reqHtml = (r) => `<div class="req ${r.met ? 'met' : ''}" title="${r.met ? 'Done' : 'Still to do'}"><span>${r.met ? '✓ ' : ''}${r.label}</span><span>${Math.min(r.value, 99999).toLocaleString('en-US')}/${r.target.toLocaleString('en-US')}</span></div>${r.met ? '' : `<div style="margin:-1px 0 3px">${hbar(Math.min(1, r.value / r.target), 'var(--accent)', '')}</div>`}`;
    const full = (g) => `<div class="goal ${g.done ? 'done' : ''}"><h4>${'★'.repeat(g.star)} ${g.title}${g.done ? ' ✓' : ''}</h4>` + g.reqs.map(reqHtml).join('') + (g.unlocks ? `<div class="unl">Unlocks: ${g.unlocks}</div>` : '') + '</div>';
    $('goals').innerHTML = (calm() ? '' : wpHtml + trHtml) + sitGoalsHTML() + scHtml + rgHtml + (adv ? gp.map(full).join('') : (cur >= 0 ? `<div class="muted" style="font-size:12px;margin:0 0 3px">Next star</div>` + full(gp[cur]) : '<div class="goal done"><h4>★★★★★ Every goal complete!</h4></div>') +
      (doneG.length ? `<div class="goal done" style="opacity:.8" title="${doneG.map(g => g.title).join(', ')}"><span class="muted">✓ ${doneG.length} star${doneG.length > 1 ? 's' : ''} earned: ${doneG.map(g => g.title).join(', ')}</span></div>` : '') +
      gp.slice(cur + 1).filter(() => cur >= 0).map(g => `<div class="goal" style="opacity:.6"><span class="muted">\u{1F512} ${'★'.repeat(g.star)} ${g.title}</span></div>`).join(''));
  }
  // every bowler's own scoreboard (Dec 8 2026): the bowler who is up is marked, each row only counts that bowler's own balls
  const curDone = (a) => { const P = a.players && a.players.find(p => p.guest === a.guest); return P ? (P.done || 0) : (a.idx || 0); };
  function laneScoresHTML(o) {
    const a = o.anim;
    if (a && a.players && a.players.length) return a.players.map(P => { const rl = P.rolls.slice(0, P.done || 0), up = P.guest === a.guest;
      return `<div class="row"><span>${up ? '\u25B6 <b>' + P.name + '</b> <span class="muted">bowling</span>' : P.name}</span><b>${Bowling.scoreGame(rl).total}</b></div>${scoreboardHTML(rl)}`; }).join('');
    if (a) { const rl = a.rolls.slice(0, a.idx || 0); return `<div class="row"><span>Now bowling: <b>${a.name}</b></span><b>${Bowling.scoreGame(rl).total}</b></div>${scoreboardHTML(rl)}`; }
    if (o.lastGame && o.lastGame.length) return '<div class="row"><span class="muted">Last game</span></div>' + o.lastGame.map(P => `<div class="row"><span>${P.name}</span><b>${P.total}</b></div>${scoreboardHTML(P.rolls)}`).join('');
    if (o.lastScore) return `<div class="row"><span>Last game: <b>${o.lastScore.name}</b></span><b>${o.lastScore.total}</b></div>${scoreboardHTML(o.lastScore.rolls)}`;
    return '';
  }
  function scoreboardHTML(rolls) {
    const r = Bowling.scoreGame(rolls || []);
    return '<div class="sb">' + r.frames.map((f, i) => `<div><div>${i + 1}</div><div class="m">${f.display.join(' ') || '&nbsp;'}</div><div class="s">${f.score === null ? '&nbsp;' : f.score}</div></div>`).join('') + '</div>';
  }
  function findSel() {
    if (!sel || !sim) return null;
    if (sel.kind === 'obj') return sim.objects.find(o => o.id === sel.id) || null;
    if (sel.kind === 'guest') return sim.guests.find(o => o.id === sel.id) || null;
    return sim.staff.find(o => o.id === sel.id) || null;
  }
  let inspMore = false;
  function objHint(e, d) { // one plain-language line about what is going on with this thing
    if (e.broken) return '⛔ Broken. Nobody can use it' + (e.repairing ? ' (the Handyman is on it).' : '. Repair it ($75) or hire a Handyman.');
    if (d.kind === 'attraction' && e.cond < 55) return '⚠ Wearing out. Repair it before it breaks.';
    if (e.queue.length >= 4) return '⏳ Long queue. Raise the price a little or build another.';
    if (d.kind === 'attraction' && !e.users.length && !e.queue.length && e.uses > 0 && e.price > d.price * 1.5) return '\u{1F4B8} Quiet and pricey. Try lowering the price.';
    return '';
  }
  const meter = (v) => `<div class="meter"><i style="width:${Math.round(v)}%;background:${v < 30 ? 'var(--bad)' : v < 60 ? 'var(--accent)' : 'var(--good)'}"></i></div>`;
  function laneCard(e) { // live scoreboard floats over the floor whenever a lane is selected
    const lc = $('lanecard'); if (!lc) return;
    if (!e || sel.kind !== 'obj' || e.type !== 'lane' || calm()) { lc.classList.add('hidden'); return; } // calm play: the scoreboard is in the Selected panel
    const n = sim.objects.filter(q => q.type === 'lane').indexOf(e) + 1;
    let h = `<h4>Lane ${n}${e.broken ? ' (out of order)' : ''}</h4>`;
    h += laneScoresHTML(e) || '<p class="muted">Nobody has bowled here yet.</p>';
    lc.innerHTML = h; lc.classList.remove('hidden');
  }
  // ---- Late nights (Dec 12 2026, Andy: "we could have events like midnight bowl or bowl all night to make more? if we
  // have staff to cover it"). The same booking card in three places: the Front Desk, Data > Money and (warnings only) the
  // staff calendar. Book a night (tomorrow or later), see who stays late for each post, ask the crew in one tap.
  const dayName = (d) => Sim.DOW[Sim.dowOf(sim, d)].slice(0, 3);
  function lateCrewHTML(st) {
    return `<div class="latecrew">${st.needs.map(n => n.ok ? `<span class="lc ok">\u2713 ${n.name.split(' ')[0]} (${n.role.toLowerCase()}) ${money(n.pay)}</span>` : (n.none ? `<span class="lc no">\u2717 no ${n.role.toLowerCase()} on staff: hire one</span>` : `<span class="lc no">\u2717 ${n.role.toLowerCase()}: not asked yet</span>`)).join('')}</div>`;
  }
  function lateHTML(where) {
    const L = Sim.LATE, up = (sim.late || []).filter(e => e.day >= sim.day);
    let h = `<div class="latebox"><h4>\u{1F319} Late nights</h4><p class="muted" style="margin:0 0 4px">Stay open past 10 PM: the extra hours are cosmic hours at the cosmic price, a late crowd (no kids) pays ${money(L.cover)} at the door. After 10 PM only the late crew works: one each for ${Sim.lateNeeds(sim).map(t => Sim.STAFF_DEFS[t].name.toLowerCase()).join(', ')}. Short-handed, guests get angry and want refunds.</p>`;
    for (const e of up) { const st = Sim.lateStatus(sim, e.day);
      h += `<div class="lateev${st.holes ? ' short' : ''}"><div class="row"><b>${st.icon} ${st.name} \u00b7 ${e.day === sim.day ? 'tonight' : dayName(e.day) + ' (day ' + e.day + ')'} \u00b7 until ${st.until}</b></div>${lateCrewHTML(st)}<div class="btns">${st.holes ? `<button data-latecrew="${e.day}" class="on">Ask them to stay late</button>` : '<span class="pos" style="font-weight:800;align-self:center">\u2713 Crew set</span>'}${e.day > sim.day || sim.dayTime < Sim.DAY_LENGTH ? `<button data-latecancel="${e.day}">Cancel (+${money(Math.round(L[e.kind].ad / 2))} back)</button>` : ''}</div></div>`; }
    for (const k of Sim.LATE_IDS) { const E = L[k], lock = (sim.stars || 0) < E.stars;
      h += `<div class="latebook"><div><b>${E.icon} ${E.name}</b> <span class="muted">until ${E.until} \u00b7 posters ${money(E.ad)}</span></div><div class="btns">${lock ? `<span class="muted">\u{1F512} ${E.stars}\u2605</span>` : [1, 2, 3].map(i => { const d = sim.day + i, taken = !!Sim.lateOf(sim, d); return `<button data-late="${k}:${d}" ${taken ? 'disabled' : ''}>${i === 1 ? 'Tomorrow' : dayName(d)}</button>`; }).join('')}</div></div>`; }
    return h + '</div>';
  }
  function lateWarnHTML() { // the staff calendar: a booked late night with empty posts, and the one-tap fix
    let h = ''; for (const e of (sim.late || []).filter(x => x.day >= sim.day && x.day <= sim.day + 6)) { const st = Sim.lateStatus(sim, e.day); if (!st.holes) continue;
      h += `<div class="latewarn">\u26A0 ${st.icon} <b>${st.name} ${e.day === sim.day ? 'tonight' : dayName(e.day)}</b>: nobody yet for the late ${st.needs.filter(n => !n.ok).map(n => n.role.toLowerCase()).join(' and ')} shift. <button data-latecrew="${e.day}" class="on">Ask them to stay late</button>${st.needs.some(n => !n.ok && n.none) ? ' <button data-lategostaff="1">Hire</button>' : ''}</div>`; }
    return h;
  }
  function wireLate(root, after) {
    root.querySelectorAll('[data-late]').forEach(b => b.onclick = () => { const [k, d] = b.dataset.late.split(':'); const r = Sim.bookLate(sim, +d, k); sfx(r.ok ? 'cash' : 'bad'); if (r.ok) { drainToasts && drainToasts(); say(Sim.LATE[k].icon + ' ' + Sim.LATE[k].name + ' booked for ' + dayName(+d) + '. Now ask a late crew.'); } else say(r.reason); after && after(); });
    root.querySelectorAll('[data-latecrew]').forEach(b => b.onclick = () => { const r = Sim.fillLate(sim, +b.dataset.latecrew); sfx(r.filled ? 'build' : 'bad'); say(r.left && r.left.length ? (r.filled ? 'Asked ' + r.filled + '. ' : '') + r.reason + '.' : 'The late crew is set.'); after && after(); });
    root.querySelectorAll('[data-latecancel]').forEach(b => b.onclick = () => { const r = Sim.cancelLate(sim, +b.dataset.latecancel); sfx(r.ok ? 'ui' : 'bad'); say(r.ok ? 'Cancelled: ' + money(r.back) + ' back for the posters.' : r.reason); after && after(); });
    root.querySelectorAll('[data-lategostaff]').forEach(b => b.onclick = () => { sfx('ui'); closeModal(); uiAct({ k: 'staff' }); });
  }
  function lateRowHTML(r) { const L = r && r.late; if (!L) return ''; return `<div class="cosrow laterow${L.holes ? ' short' : ''}"><span>${Clarity.lateNight(L)}</span></div>`; }
  // The cosmic price control (Dec 12 2026, Andy: "I want to be able to charge more for cosmic bowling too"): a slider from
  // no extra to +$6 in 50-cent steps, under every lane's price and in Data > Money. The line under it says what the night
  // crowd thinks is fair right now, and turns orange past it.
  function cosmicCtlHTML(k) {
    const p = Sim.cosmicPrice(sim), fair = Math.floor(Sim.cosmicFair(sim) * 2) / 2, over = p > fair;
    return `<div class="cosctl"><div class="row"><span>\u{1F319} Cosmic bowling</span><b id="${k}-cosv">${Clarity.cosmicPlus(p)}${p > 0 ? ' a game' : ''}</b></div><input id="${k}-cosmic" type="range" min="0" max="${Sim.COSMIC.max}" step="${Sim.COSMIC.step}" value="${p}" aria-label="Cosmic bowling: extra a lane game costs from ${Sim.cosmicAt(sim)}"><div class="cosnote${over ? ' over' : ''}" id="${k}-cosn">${cosmicNote(p, fair)}</div>${cosmicStartHTML(k)}</div>`;
  }
  // When cosmic starts (Dec 12 2026, Andy: "let users decide when they want it to start"): 6 PM to 9:30 PM in 10-minute
  // steps, with what each crowd thinks right now; the line turns orange when one of them will grumble.
  function cosmicStartHTML(k) {
    const m = Math.round(Sim.cosmicStartMin(sim)), F = Sim.startFeel(sim);
    return `<div class="row cosstart"><span>\u{1F552} Lights go down at</span><b id="${k}-cosst">${Sim.cosmicAt(sim)}</b></div><input id="${k}-cosstart" type="range" min="${Sim.START.min}" max="${Sim.START.max}" step="${Sim.START.step}" value="${m}" aria-label="When cosmic bowling starts"><div class="cosnote${F.early > 0 || F.late > 0 || F.short ? ' over' : ''}" id="${k}-cossn">${startNote()}</div>`;
  }
  const hm = (min) => Sim.clockHM((min - 600) / 6);
  function startNote() {
    const F = Sim.startFeel(sim), dark = Math.ceil((F.darkOK - Sim.START.tol) / 10) * 10, owl = Math.floor((F.owlLate + Sim.START.tol) / 10) * 10;
    const tip = 'Families think it is too dark before ' + hm(dark) + '; night owls want it by ' + hm(owl) + '.';
    return F.early > 0 ? 'Too early for families: kids grumble and leave sooner. ' + tip : F.late > 0 || F.short ? 'Too late for night owls: fewer come in the evening. ' + tip : tip;
  }
  function cosmicNote(p, fair) { return 'From ' + Sim.cosmicAt(sim) + '. Night bowlers think ' + Clarity.cosmicPlus(fair) + ' is fair' + (p > fair ? ': above it they grumble and fewer come.' : p > 0 ? '.' : '. No extra: a few more come at night.'); }
  function wireCosmicCtl(root, k) {
    const r = root.querySelector('#' + k + '-cosmic'); if (!r) return;
    r.oninput = () => { const res = Sim.setCosmicPrice(sim, +r.value), p = res.price, fair = Math.floor(Sim.cosmicFair(sim) * 2) / 2;
      const v = root.querySelector('#' + k + '-cosv'), n = root.querySelector('#' + k + '-cosn'); if (v) v.textContent = Clarity.cosmicPlus(p) + (p > 0 ? ' a game' : ''); if (n) { n.textContent = cosmicNote(p, fair); n.classList.toggle('over', p > fair); } };
    r.onchange = () => sfx('ui');
    const t = root.querySelector('#' + k + '-cosstart'); if (t) { t.oninput = () => { Sim.setCosmicStart(sim, +t.value); const v = root.querySelector('#' + k + '-cosst'), n = root.querySelector('#' + k + '-cossn'), F = Sim.startFeel(sim);
      if (v) v.textContent = Sim.cosmicAt(sim); if (n) { n.textContent = startNote(); n.classList.toggle('over', F.early > 0 || F.late > 0 || F.short); } const c = root.querySelector('#' + k + '-cosn'); if (c) c.textContent = cosmicNote(Sim.cosmicPrice(sim), Math.floor(Sim.cosmicFair(sim) * 2) / 2); refreshDayBar(true); };
      t.onchange = () => sfx('ui'); }
  }
  let inspHold = false, inspJob = 0;
  { const ie = $('inspector'); if (ie && ie.addEventListener) { ie.addEventListener('mousedown', () => { inspHold = true; }); ie.addEventListener('touchstart', () => { inspHold = true; }, { passive: true }); }
    window.addEventListener('mouseup', () => setTimeout(() => { inspHold = false; }, 0)); window.addEventListener('touchend', () => setTimeout(() => { inspHold = false; }, 0)); }
  function refreshInspector() {
    const el = $('inspector'); const e = findSel(); laneCard(e);
    if (!e) { sel = null; const sc = sim.scores || { best: [], recent: [] };
      el.innerHTML = '<p class="muted">Click an attraction, a guest or a staff member.</p><h4>Bowling Hall of Fame</h4>' + (sc.best.length ? sc.best.map((r, i) => `<div class="row"><span>${i + 1}. ${r.name}</span><b>${r.total}</b></div>`).join('') : '<p class="muted">No games yet.</p>') +
        (sc.recent.length ? '<h4>Recent games</h4>' + sc.recent.slice(0, 5).map(r => `<div class="row"><span>${r.name}</span><span>${r.total}</span></div>`).join('') : ''); return; }
    if (document.activeElement && (document.activeElement.id === 'i-price' || document.activeElement.id === 'i-cosmic' || document.activeElement.id === 'i-cosstart')) return; // don't rebuild under the slider
    if (inspHold) return; // nor under a button being pressed: a rebuild between mousedown and mouseup ate the click (playtest, Dec 2026)
    if (sel.kind === 'obj') {
      const d = DEFS[e.type]; const status = e.broken ? 'Out of order' : e.cond < 55 ? 'Needs repair' : 'Running';
      let h = `<h4>${d.name}</h4><div class="row"><span>Status</span><b>${status}</b></div>`;
      if (d.kind !== 'decor') {
        h += `<div class="row"><span>Condition</span><span>${Math.round(e.cond)}%</span></div>${meter(e.cond)}`;
        { const hint = objHint(e, d); if (hint) h += `<p style="margin:3px 0;font-weight:700">${hint}</p>`; }
        h += `<div class="row"><span>Playing / waiting</span><span>${e.users.length}/${d.cap} &middot; ${e.queue.length}</span></div>`;
        h += `<details id="i-more" ${inspMore ? 'open' : ''}><summary class="muted" style="cursor:pointer">Lifetime numbers</summary><div class="row"><span>Plays</span><span>${e.uses}</span></div><div class="row"><span>Earned so far</span><span>${money(e.earned)}</span></div></details>`;
        if (d.price > 0) h += `<div class="row"><span>Price</span><b id="i-pv">${money(e.price)}</b></div><input id="i-price" type="range" min="0" max="${Math.max(12, d.price * 3)}" value="${e.price}" aria-label="Ticket price">`;
        if (e.type === 'lane') h += cosmicCtlHTML('i'); // the cosmic price, for every lane (Dec 12 2026)
      }
      if (e.type === 'lane') {
        if (e.anim) h += laneScoresHTML(e);
        if (e.history && e.history.length) h += '<div class="row"><span>Recent scores</span><span>' + e.history.map(r => r.total).join(', ') + '</span></div>';
        if (!e.anim) h += laneScoresHTML(e);
      }
      if (e.type === 'prizecounter') h += `<div class="row"><span>Prizes in stock</span><b class="${Sim.prizeStockTotal(sim) <= 0 ? 'neg' : ''}">${Sim.prizeStockTotal(sim)}</b></div><div class="btns"><button id="i-prizes">Restock (Data)</button></div>`;
      if (e.type === 'desk') { const L = Sim.deskLine(sim, e.id), ck = Sim.deskClerk(sim, e.id), dep = sim.policy && sim.policy.deposit;
        h += `<div class="row"><span>Waiting</span><b>${L.length} part${L.length === 1 ? 'y' : 'ies'}</b></div><div class="row"><span>Checked in so far</span><span>${(sim.stats.checkins || 0)}${(sim.desk && sim.desk.lost) ? ' · ' + sim.desk.lost + ' walked out' : ''}</span></div><div class="row"><span>Clerk</span><span>${ck ? ck.name : Sim.clerkUnlocked(sim) ? 'None: hire one (Staff tab)' : 'From day ' + Sim.DESK.clerk + ' (or 30 check-ins)'}</span></div>`;
        h += `<div class="row"><span>Buzz</span><b>${Math.round(sim.buzz || 0)}</b></div>${meter(sim.buzz || 0)}<div class="btns"><button id="i-lanes">\u{1F3B3} Lane schedule</button>${L.length ? '<button id="i-checkin">Check in next party</button>' : ''}<button id="i-deposit">${dep ? 'Shoe deposit: ON' : 'Shoe deposit: off'}</button><button id="i-theme" ${Sim.promoStatus(sim, 'theme').ok ? '' : 'disabled'} title="${Sim.PROMOS.theme.blurb}">Theme Night ${money(Sim.PROMOS.theme.cost)}</button><button id="i-promo" ${Sim.promoStatus(sim, 'promo').ok ? '' : 'disabled'} title="${Sim.PROMOS.promo.blurb}">Flyers ${money(Sim.PROMOS.promo.cost)}</button></div>`;
        const cps = (sim.coupons || []).filter(c => c.day >= sim.day);
        h += `<h4>\u{1F39F} Coupon days</h4><p class="muted" style="margin:0 0 3px">${Sim.COUPON.pct}% off games and shoes: a crowd of budget guests, less from each.</p>${cps.map(c => `<div class="row"><span>Day ${c.day}${c.day === sim.day ? ' (today!)' : ''}</span><span>${c.pct}% off</span></div>`).join('')}<div class="btns"><button id="i-cp1">Tomorrow</button><button id="i-cp2">Day ${sim.day + 2}</button><button id="i-cp3">Day ${sim.day + 3}</button></div>` + lateHTML('desk'); }
      { const ek = e.type === 'desk' ? 'members' : e.type === 'party' ? 'after' : e.type === 'scoreboard' ? 'ads' : e.type === 'lounge' ? 'lounge' : ''; // more ways to earn (Dec 10 2026)
        if (ek) { const x = earners(sim).find(q => q.id === ek); h += earnCardHTML(sim, x, { where: false, noAct: true }); } }
      if (d.kind === 'attraction') h += `<div class="row"><span>Age · appeal</span><span>${e.age || 0} days · ${Math.round(e.nov === undefined ? 100 : e.nov)}%</span></div><div class="row"><span>Best repair now</span><span>${Sim.maxCond(e)}%</span></div>`;
      h += '<div class="btns">';
      if (e.closed) h += `<button id="i-restore" ${sim.cash < Sim.restoreCost(e) ? 'disabled' : ''}>Restore ${money(Sim.restoreCost(e))}</button>`;
      else if (d.kind !== 'decor' && d.kind !== 'desk') h += `<button id="i-rep" ${(e.cond > 95 && !e.broken) || sim.cash < 75 ? 'disabled' : ''}>Repair $75</button>`;
      if (d.kind === 'attraction' && (e.age || 0) >= 3) h += `<button id="i-renew" ${sim.cash < Sim.renewCost(e) ? 'disabled' : ''} title="Replace it with a new one: age 0, full condition, feels new">Replace ${money(Sim.renewCost(e))}</button>`;
      if (window.FunZoneUI) { const fzh = FunZoneUI.inspectorHTML(sim, e); if (fzh) h += '</div>' + fzh + '<div class="btns">'; } // the Fun zone (Dec 9 2026): Design course, Watch, Play a rack...
      h += `<button id="i-move">Move (M)</button><button id="i-rot" title="Turn it a quarter turn where it stands (R)" style="min-height:44px;min-width:44px">\u27F3 Turn</button><button id="i-sell">Sell +${money((e.paid || d.cost) * 0.5)}</button></div>`;
      if (el._h === e.id + '|' + h && el.querySelector('#i-move')) return; // nothing changed (same object, same text): keep the buttons (and their clicks) as they are
      el.innerHTML = h; el._h = e.id + '|' + h;
      { const mo = el.querySelector('#i-more'); if (mo) mo.ontoggle = () => { inspMore = !!mo.open; }; }
      const pr = $('i-price'); if (pr) pr.oninput = () => { Sim.setPrice(sim, e.id, +pr.value); $('i-pv').textContent = money(e.price); };
      wireCosmicCtl(el, 'i'); wireLate(el, () => { el._h = ''; refreshInspector(); });
      const rp = $('i-rep'); if (rp) rp.onclick = () => { const r = Sim.repairManual(sim, e.id); sfx(r.ok ? 'build' : 'bad'); if (r.ok) { Clarity.remember(sim, { k: 'repair', id: e.id }); advSig = ''; renderAdvisor(); } };
      const ip = $('i-prizes'); if (ip) ip.onclick = () => { sfx('ui'); dataModal('prizes'); };
      { const b = $('i-restore'); if (b) b.onclick = () => { const r = Sim.restore(sim, e.id); sfx(r.ok ? 'build' : 'bad'); if (!r.ok && r.reason) say(r.reason); el._h = ''; }; }
      { const b = $('i-renew'); if (b) b.onclick = () => { const r = Sim.renew(sim, e.id); sfx(r.ok ? 'build' : 'bad'); if (r.ok) say('Replaced: good as new.'); else if (r.reason) say(r.reason); el._h = ''; }; }
      { const b = $('i-lanes'); if (b) b.onclick = () => { sfx('ui'); calendarModal({ tab: 'lanes' }); }; }
      { const b = $('i-checkin'); if (b) b.onclick = () => { const L = Sim.deskLine(sim, e.id); if (L.length) { deskTake = L[0].id; deskHide = 0; refreshDeskCard(true); } }; }
      { const b = $('i-deposit'); if (b) b.onclick = () => { Sim.setPolicy(sim, 'deposit', !(sim.policy && sim.policy.deposit)); sfx('ui'); say(sim.policy.deposit ? 'Shoe deposit on: rental shoes come back (guests grumble a little).' : 'Shoe deposit off.'); el._h = ''; }; }
      for (const k of [1, 2, 3]) { const b = $('i-cp' + k); if (b) b.onclick = () => { const r = Sim.scheduleCoupon(sim, sim.day + k); sfx(r.ok ? 'ui' : 'bad'); if (!r.ok && r.reason) say(r.reason); el._h = ''; }; }
      for (const id of ['theme', 'promo']) { const b = $('i-' + id); if (b) b.onclick = () => { const r = Sim.runPromo(sim, id); sfx(r.ok ? 'star' : 'bad'); if (!r.ok && r.reason) say(r.reason); el._h = ''; }; }
      $('i-move').onclick = () => startMove(e.id);
      wireEarn(el, () => { el._h = ''; refreshInspector(); });
      if (window.FunZoneUI) FunZoneUI.wire(el, sim, e);
      { const b = $('i-rot'); if (b) b.onclick = () => { rotateSel(); }; }
      $('i-sell').onclick = () => { Sim.sell(sim, e.id); sel = null; sfx('build'); };
    } else if (sel.kind === 'guest') {
      const GT = e.trait ? Sim.GTRAITS[e.trait] : null, FS = Sim.MENU[e.favSnack], SB = Sim.SHOE_BUCKETS.find(b => b.id === e.shoeB), RG = e.reg ? Sim.REGULARS[e.reg] : null, rr0 = e.reg && sim.regs ? sim.regs[e.reg] : null;
      el.innerHTML = (RG ? `<h4>\u2605 ${e.name}</h4><p class="muted">${RG.bio}<br>"${RG.quote}"</p>${rr0 ? `<div class="row"><span>Visits</span><span>${rr0.visits}${rr0.loyal ? ' &middot; Loyal' : ' &middot; ' + Math.min(5, rr0.happy) + '/5 happy'}</span></div>` : ''}` : `<h4>${e.name}</h4>`) + `<div class="row"><span>Type</span><span>${e.kind}</span></div>${GT ? `<div class="row"><span>Trait</span><span title="${GT.blurb}">${GT.name}</span></div><p class="muted" style="margin:0">${GT.blurb}</p>` : ''}
        <div class="row"><span>Feeling</span><b>${e.mood > 60 ? '\u{1F604} Happy' : e.mood > 35 ? '\u{1F610} So-so' : '\u{1F620} Unhappy'}</b></div><div class="row"><span>Needs most</span><b>${e.hunger < 28 ? '\u{1F35F} Food' : e.bladder < 22 ? '\u{1F6BB} A restroom' : e.fun < 30 ? '\u{1F3AE} Something fun' : 'Nothing urgent'}</b></div>
        <div class="row"><span>Doing</span><span>${e.state}</span></div>${e.thought ? `<p class="muted">"${e.thought}"</p>` : ''}
        <details id="i-more" ${inspMore ? 'open' : ''}><summary class="muted" style="cursor:pointer">All details</summary>
        <div class="row"><span>Favourite snack</span><span>${FS ? FS.name : '-'}</span></div><div class="row"><span>Shoes / ball</span><span>${SB ? SB.label : '-'} &middot; ${e.ballW} lb</span></div>
        <div class="row"><span>Tickets</span><span>${e.tickets || 0}</span></div>
        <div class="row"><span>Mood</span><span>${Math.round(e.mood)}</span></div>${meter(e.mood)}
        <div class="row"><span>Fun</span><span>${Math.round(e.fun)}</span></div>${meter(e.fun)}
        <div class="row"><span>Hunger</span><span>${Math.round(e.hunger)}</span></div>${meter(e.hunger)}
        <div class="row"><span>Bladder</span><span>${Math.round(e.bladder)}</span></div>${meter(e.bladder)}
        <div class="row"><span>Wallet</span><span>${money(e.wallet)}</span></div></details>`;
      const mo = el.querySelector('#i-more'); if (mo) mo.ontoggle = () => { inspMore = !!mo.open; };
    } else {
      el.innerHTML = `<h4>${e.name} the ${STAFF_DEFS[e.type].name}</h4><div class="row"><span>Skill</span><span>${stars(e.skill)}</span></div><div class="row"><span>Quirk</span><span>${traitTxt(e.trait)}${e.quirk ? ' ' + quirkTxt(e) : ''}</span></div>
        <div class="row"><span>Mood</span><span>${Math.round(e.mood)}</span></div>${meter(e.mood)}<div class="row"><span>Wage</span><span>${money(e.wage)}/day</span></div>
        <div class="row"><span>Now</span><span>${Sim.workerPanel(sim, e.id).now}</span></div>${Sim.hoursInfo(sim, e) ? '<div class="row"><span>This week</span><span>' + hoursChip(Sim.hoursInfo(sim, e)) + '</span></div>' : ''}<p class="muted" style="margin:2px 0;font-size:12px">Their jobs and Add a job are on the card over the floor.</p><div class="btns"><button id="i-train" ${e.skill >= 5 ? 'disabled' : ''}>Train ${e.skill >= 5 ? '' : money(Sim.trainCost(e))}</button><button id="i-raise">Raise</button><button id="i-fire">Fire</button></div>`;
      wireJobQ(el, () => refreshInspector());
      $('i-train').onclick = () => { const r = Sim.trainStaff(sim, e.id); sfx(r.ok ? 'star' : 'bad'); if (!r.ok && r.reason) say(r.reason); };
      $('i-raise').onclick = () => { const r = Sim.raiseStaff(sim, e.id); sfx(r.ok ? 'cash' : 'bad'); if (!r.ok && r.reason) say(r.reason); };
      $('i-fire').onclick = () => { Sim.fire(sim, e.id); sel = null; sfx('ui'); };
    }
  }

  function hint() {
    if (!sim) return '';
    if (speed === 0 && !modalOpen) return 'Paused. Press Space or the play button and guests will start arriving.';
    const topBad = curTri ? curTri.allRows.find(a => a.level === 'bad') : null;
    if (topBad && !moving && !tool && (settings.advisor === false || tutActive)) return '\u26A0 ' + topBad.text + '  (press D)';
    if (moving) return 'Drag the ' + DEFS[activeType()].name + ' where it should go, then press ✓ Move here. Esc cancels.' + (ghostOk.ok ? '' : '  (' + ghostOk.reason + ')');
    if (tool) return 'Drag the ' + DEFS[tool].name + ' where it should go, then press ✓ Buy. Esc cancels.' + (ghostOk.ok ? '' : '  (' + ghostOk.reason + ')');
    if (!sim.objects.some(o => DEFS[o.type].kind === 'attraction')) return 'Welcome! Pick a Bowling Lane on the left, drag it into place and press ✓ Buy. Guests only come once you have something to play.';
    if (sim.objects.some(o => o.broken) && !sim.staff.some(s => s.type === 'handyman')) return 'Something broke! Hire a Handyman (Staff tab) or click it and repair it yourself.';
    const hungry = sim.guests.filter(g => g.hunger < 28).length, needy = sim.guests.filter(g => g.bladder < 22).length;
    if (hungry > 2 && !sim.objects.some(o => o.type === 'snack')) return 'Guests are hungry. Build a Snack Bar (Amenities tab).';
    if (needy > 2 && !sim.objects.some(o => o.type === 'restroom')) return 'Guests need a restroom. Build one (Amenities tab).';
    if (sim.litter.length > 8 && !sim.staff.some(s => s.type === 'janitor')) return 'Litter is piling up. Hire a Janitor (Staff tab).';
    if (Sim.count(sim, 'lane') >= 1 && Sim.lanesCovered(sim) < 1) return 'Lanes need ball returns (Amenities) or a Ball Runner (Staff), or games run slow.';
    if (sim.cash < 300) return 'Cash is low. Raise ticket prices a little or hold off on building.';
    const next = Sim.goalProgress(sim).find(g => !g.done);
    const gb = $('goalsbox'), folded = !gb || !gb.classList || gb.classList.contains('collapsed');
    if (next && folded) { const r = next.reqs.find(q => !q.met); if (r) return '★ Next goal: ' + r.label.toLowerCase() + ' (' + r.value + '/' + r.target + ')'; }
    return '';
  }

  // ------------------------------------------------------------------ tutorial: Coach Spare
  const TUT = [
    { t: 'Build a Bowling Lane', x: 'Pick "Bowling Lane" in the Fun tab on the left, drag it onto the floor, then press ✓ Buy. No lane, no guests. It is the whole business model.', xp: 'Tap the glowing Build button, pick "Bowling Lane", drag it onto the floor, then press ✓ Buy. No lane, no guests. It is the whole business model.', done: S => Sim.count(S, 'lane') > 0, el: () => tool === 'lane' ? null : (tab === 'attractions' ? '#tabbody .item[data-type="lane"]' : '#tabs [data-tab="attractions"]'), dock: 'left' },
    { t: 'Check in your first party', xc: 'Guests come in parties and stop at the Front Desk first. When the desk flashes \u{1F6CE}, tap it: Coach picks the best lane and they get shoes, a lane and pay in one go. (Hold the desk, or right-click it, to pick another lane.)', x: 'Guests come in parties and stop at the Front Desk first. When the check-in card pops up, pick a lane (the ★ one is best), then press Check in: shoes, lane and payment in one go. Do not keep them waiting.', done: S => (S.stats.checkins || 0) >= 1, el: () => speed === 0 ? '#speeds [data-speed="1"]' : calm() ? null : '#deskcard:not(.hidden) .go' },
    { t: 'Watch the first game', x: 'Watch the party walk to its lane and bowl together, turn by turn. Click the lane to see the live scoreboard. Yes, that is a real score.', done: S => S.stats.lanesPlayed >= 1, el: () => speed === 0 ? '#speeds [data-speed="1"]' : null },
    { t: 'Feed the people', x: 'Guests get hungry. Build a Snack Bar from the Amenities tab. Pretzels: the great equalizer.', done: S => Sim.count(S, 'snack') > 0, el: () => tool === 'snack' ? null : (tab === 'amenities' ? '#tabbody .item[data-type="snack"]' : '#tabs [data-tab="amenities"]'), dock: 'left' },
    { t: 'Build a restroom', x: 'Everyone, eventually, needs one. Amenities tab. Do not skip this. I learned the hard way. Twice.', done: S => Sim.count(S, 'restroom') > 0, el: () => tool === 'restroom' ? null : (tab === 'amenities' ? '#tabbody .item[data-type="restroom"]' : '#tabs [data-tab="amenities"]'), dock: 'left' },
    { t: 'Build a second lane', x: 'Your first star needs 2 lanes and 20 guests served (see Goals on the right). A second lane doubles the bowling. Staff can wait: I will tell you when you need a Handyman.', done: S => Sim.count(S, 'lane') >= 2, el: () => tool === 'lane' ? null : (tab === 'attractions' ? '#tabbody .item[data-type="lane"]' : '#tabs [data-tab="attractions"]'), dock: 'left' },
    { t: 'Add a Ball Return', x: 'Without one, bowlers wait for their ball and games run slow. One Ball Return ($120, Amenities) serves two lanes. Put it next to them.', done: S => Sim.count(S, 'ballreturn') > 0, el: () => tool === 'ballreturn' ? null : (tab === 'amenities' ? '#tabbody .item[data-type="ballreturn"]' : '#tabs [data-tab="amenities"]'), dock: 'left' },
    { t: 'Peek at the Data screen', x: 'Press D or click Data. It shows what guests want, what is running out, reviews, regulars and automation.', done: () => !!tutFlags.data, el: () => '#btn-data' },
    { t: 'Earn your first star', x: 'Check the Goals panel on the right. Hit those targets and new toys unlock, including the arcade and the Prize Counter.', done: S => S.stars >= 1, el: () => '#goalsbox', dock: 'right' },
  ];
  const TUT_CHEERS = ['Nice. That was a good one.', 'Strike! (Figuratively.)', 'You are a natural. Or lucky. Both work.', 'Look at you go.', 'Smooth. Like freshly oiled lanes.', 'Coach Spare is proud.'];
  // the tour lights up the button to press next (and says which drawer it is in on a phone)
  let tutEl = null;
  function tutPoint(st) {
    let el = null; try { const q = st && st.el && st.el(); el = q && document.querySelector ? document.querySelector(q) : null;
      const b = document.body, small = window.matchMedia && window.matchMedia('(max-width: 760px), (max-height: 520px), (orientation: portrait) and (max-width: 1100px)').matches;
      if (el && st.dock && small && b && b.classList && !b.classList.contains('dock-' + st.dock)) el = document.querySelector('#dock [data-dock="' + st.dock + '"]') || el; // on a phone: open the drawer first
    } catch (e) { el = null; }
    if (el === tutEl) return;
    if (tutEl && tutEl.classList) tutEl.classList.remove('tut-target');
    tutEl = el; if (el && el.classList) el.classList.add('tut-target');
  }
  function tutText(st) { // phones have a Build button and drawers, not tabs on the left
    const small = !!(window.matchMedia && window.matchMedia('(max-width: 760px), (max-height: 520px), (orientation: portrait) and (max-width: 1100px)').matches);
    let t = calm() && st.xc ? st.xc : st.x;
    if (small) t = st.xp || t.replace(/ on the left/g, ' in the Build drawer (tap Build)');
    return t;
  }
  function startTutorial() { if (!sim) return; tutActive = true; tutSig = ''; tutDone = {}; refreshTutorial(); }
  let tutDone = {}, tutMin = !!(window.matchMedia && window.matchMedia('(max-width: 760px), (max-height: 520px)').matches); // tap Coach's tutorial card to fold it to one line
  function refreshTutorial() {
    const el = $('tutorial'); if (!el) return;
    if (!tutActive || !sim) { el.classList.add('hidden'); tutPoint(null); return; }
    let first = -1;
    TUT.forEach((st, i) => { const d = st.done(sim); if (d && !tutDone[i]) { tutDone[i] = true; if (tutSig !== '') { toast('Coach Spare: ' + TUT_CHEERS[i % TUT_CHEERS.length]); sfx('star'); } } if (!d && first < 0) first = i; });
    if (first < 0) { tutPoint(null); tutActive = false; settings.tutorialDone = true; Platform.saveSettings(settings); el.classList.add('hidden'); toast('Coach Spare: That is everything I know. You are on your own now. Good luck!'); return; }
    tutPoint(TUT[first]);
    const sig = first + ':' + TUT.map((_, i) => tutDone[i] ? 1 : 0).join('');
    if (sig === tutSig) return; tutSig = sig;
    const st = TUT[first];
    el.classList.remove('hidden');
    el.innerHTML = `<div class="tut-h"><b>Coach Spare</b> <span class="muted">step ${first + 1} of ${TUT.length}</span><button id="tut-skip" title="Skip the tutorial">Skip</button></div><div class="tut-t">${st.t}</div><div class="tut-x">${tutText(st)}</div><div class="tut-dots">${TUT.map((_, i) => `<i class="${tutDone[i] ? 'ok' : i === first ? 'now' : ''}"></i>`).join('')}</div>`;
    el.classList.toggle('tut-min', tutMin);
    el.onclick = (ev) => { if (ev.target && ev.target.id === 'tut-skip') return; tutMin = !tutMin; el.classList.toggle('tut-min', tutMin); };
    const sk = $('tut-skip'); if (sk) sk.onclick = () => { tutPoint(null); tutActive = false; settings.tutorialDone = true; Platform.saveSettings(settings); el.classList.add('hidden'); sfx('ui'); toast('Skipped. You can replay the tutorial in Settings.'); };
  }

  // ------------------------------------------------------------------ HUD refresh
  let hudT = 0, curAlerts = [], seenBad = new Set();
  // ---- Coach Spare advisor + alert triage widget (#advisor, created here so it works with any index.html). Content: clarity.js
  let advEl = null, advSig = '', advWhy = false, advFire = false, advPick = false, curTri = null, focusPulse = null;
  function ensureAdvisor() {
    if (advEl) return advEl;
    try {
      const h = document.head || document.documentElement;
      if (h && typeof h.appendChild === 'function' && !document.getElementById('clarity-css')) {
        const st = document.createElement('style'); st.id = 'clarity-css';
        st.textContent = `#advisor{position:absolute;left:10px;top:10px;width:312px;max-width:calc(100% - 20px);display:flex;flex-direction:column;gap:6px;z-index:6;font-size:13px;pointer-events:none;text-align:left}
#advisor>*{pointer-events:auto}#advisor.hidden{display:none}
#advisor .adv-card{background:#14102af2;border:2px solid var(--accent);border-radius:10px;padding:7px 10px;box-shadow:0 4px 14px #0008}
#advisor .adv-card.urgent{border-color:var(--bad)}
#advisor .adv-h{display:flex;align-items:center;gap:6px;margin-bottom:3px}#advisor .adv-h .pill{font-size:10px;font-weight:800;padding:0 7px;border-radius:9px;background:var(--accent);color:#231a00;text-transform:uppercase;letter-spacing:.5px}
#advisor .adv-card.urgent .pill{background:var(--bad);color:#fff}#advisor .adv-h button{margin-left:auto;padding:0 7px;font-size:12px}
#spendask{position:fixed;z-index:200;width:250px;text-align:center;background:#ffd23f;color:#2a1a00;font-weight:800;font-size:13px;border-radius:12px;padding:7px 10px;box-shadow:0 4px 14px rgba(0,0,0,.35);pointer-events:none}#spendask.hidden{display:none}#placebar{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);z-index:30;display:flex;align-items:center;gap:8px;background:rgba(32,20,48,.94);color:#fff;border-radius:16px;padding:8px 10px 8px 14px;box-shadow:0 6px 18px rgba(0,0,0,.35);max-width:calc(100% - 20px)}#placebar.hidden{display:none}#placebar .pb-t{display:flex;flex-direction:column;min-width:0;margin-right:4px}#placebar .pb-t small{opacity:.8;font-size:12px;line-height:1.25}#placebar button{min-height:40px;padding:6px 14px;border-radius:12px;font-weight:800;white-space:nowrap}#placebar button.go{background:#3ddc97;color:#08321f}#placebar button.go:disabled{background:#6b6478;color:#cfc8d8;opacity:1}@media (max-width:760px),(max-height:520px),(orientation:portrait) and (max-width:1100px){#placebar{bottom:84px}}#advisor .adv-again{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:4px 0;pointer-events:auto}#advisor .adv-again small{color:var(--muted);font-weight:700}#advisor .adv-again button{font-size:12px;padding:3px 9px;border-radius:99px}#advisor .adv-again button:disabled{opacity:.45}#advisor .adv-t{font-weight:700;line-height:1.3;margin-bottom:4px}#advisor .adv-why{color:var(--muted);font-size:12px;line-height:1.35;margin-bottom:4px}
#advisor .adv-b{display:flex;flex-wrap:wrap;gap:4px}#advisor .adv-b button{padding:3px 9px;font-size:12px}#advisor .adv-b button.go{background:var(--accent);color:#231a00;border-color:var(--accent);font-weight:800}
#advisor .adv-chip{align-self:flex-start;background:#14102af2;border:2px solid var(--line);border-radius:16px;padding:3px 11px;font-size:12px;font-weight:700}
#advisor .adv-chip.bad{border-color:var(--bad)}#advisor .adv-chip.warn{border-color:var(--accent)}
#advisor .adv-list{background:#14102af2;border:2px solid var(--line);border-radius:10px;padding:4px 8px}#advisor .adv-list .arow{font-size:12px}
#advisor .adv-mini{align-self:flex-start;background:#14102af2;border:2px solid var(--accent);border-radius:16px;padding:3px 11px;font-size:12px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body.bigtext #advisor{zoom:1.18}`;
        h.appendChild(st);
      }
    } catch (e) { /* styling is optional */ }
    advEl = document.getElementById('advisor');
    if (!advEl) { advEl = document.createElement('div'); advEl.id = 'advisor'; const stg = $('stage'); if (stg && stg.appendChild) stg.appendChild(advEl); }
    return advEl;
  }
  function focusTile(x, y, objId) { // pan the camera to a tile and ping it (and pulse the object there, Dec 9 2026)
    // Dec 8 2026 ("controls go crazy"): it used to jump straight to 1.1x (4x closer than the whole floor on a phone) from
    // wherever you were. Now it keeps your zoom unless you are far out (then a little closer than Center), and glides there.
    const f = sim ? plotFit() : { z: 1.1 }, z = Math.max(VS, Math.min(ZMAX, cam.z < f.z * 0.95 ? f.z * 1.25 : cam.z)), keep = { x: cam.x, y: cam.y, z: cam.z };
    cam.z = z; cam.x = x * T - canvas.width / z / 2; cam.y = y * T - canvas.height / z / 2; clampCam(); const to = { x: cam.x, y: cam.y, z: cam.z }; Object.assign(cam, keep); camGo(to, 0.35);
    focusPulse = { x, y, t: 0, obj: objId || 0 };
  }
  const compactUI = () => !!(window.matchMedia && window.matchMedia('(max-width: 760px), (max-height: 520px), (orientation: portrait) and (max-width: 1100px)').matches);
  function drawer(which) { const b = document.body; if (!b || !b.classList || !compactUI()) return; b.classList.toggle('dock-left', which === 'left'); b.classList.toggle('dock-right', which === 'right'); }
  function uiAct(a, spot) { // actions the advisor cannot do for you (it can only point). spot: where a build tool's ghost starts (Dec 9 2026)
    if (a.k === 'tool') { if (!DEFS[a.type]) return; if (!Sim.isUnlocked(sim, a.type)) { sfx('bad'); say('Locked: ' + DEFS[a.type].name + ' needs ' + DEFS[a.type].unlock + ' star' + (DEFS[a.type].unlock > 1 ? 's' : '') + '.'); return; }
      tab = DEFS[a.type].cat; tool = a.type; placeRot = 0; moving = null; sel = null; buildTabs(); drawer(''); if (spot) { pendKey = curKey(); pend = { x: spot.x, y: spot.y }; } updateGhost(); say(sim.cash < Sim.costOf(sim, a.type) ? 'Need ' + money(Sim.costOf(sim, a.type)) + ' for the ' + DEFS[a.type].name + ' (you have ' + money(sim.cash) + ').' : 'Drag the ' + DEFS[a.type].name + ' where it should go, then press ✓ Buy.'); }
    else if (a.k === 'staff') { tab = 'staff'; tool = null; buildTabs(); drawer('left'); say('The Staff tab: hire, shifts and the weekly calendar.'); } // Dec 8 2026: on a phone the drawer opens (before, nothing seemed to happen)
    else if (a.k === 'data') dataModal(a.tab);
    else if (a.k === 'lanes') calendarModal({ tab: 'lanes' });
    else if (a.k === 'desk') { if (calm()) { const e = ((sim.desk && sim.desk.q) || []).find(x => x.id === a.id); if (e) doTap({ kind: 'obj', id: e.desk }, { lane: Sim.deskInfo(sim, e).suggest || 0, entry: e.id }); } else { deskTake = a.id; refreshDeskCard(true); } }
    else if (a.k === 'cal') calendarModal(a.holes ? { holes: true } : undefined);
    else if (a.k === 'problem') { if (calm()) doTap({ kind: 'problem', id: a.id }); else problemModal(a.id); }
    else if (a.k === 'fz' && window.FunZoneUI) FunZoneUI.act(a); // the Fun zone: Design course, hire a Rink Guard... (Dec 9 2026)
  }
  function advisorDo(inModal, advIn, spot) { // the "Do it" button. Returns 'closed' when it closed the Data screen. advIn: the card (after flying there)
    if (!sim) return; const adv = advIn || Clarity.best(sim); if (!adv.act) { say(adv.hand ? 'Hand this one to the staff, or Plan it.' : 'Nothing to do for this one right now.'); return; }
    const r = Clarity.doIt(sim, adv);
    if (r.ui) {
      sfx('ui'); let closed = false;
      if (modalOpen) { if (inModal && r.ui.k === 'data') { dataTab = r.ui.tab; return; } closeModal(); closed = true; }
      uiAct(r.ui, spot); refreshAll(true); return closed ? 'closed' : undefined;
    }
    sfx(r.ok ? 'build' : 'bad'); say(r.ok ? 'Coach Spare: ' + r.msg : r.msg); refreshAlerts(true); refreshAll(true);
  }
  function refreshAlerts(force) {
    curAlerts = Sim.alerts(sim);
    const tr = curTri = Clarity.triage(sim, curAlerts, { cap: 4 });
    const bad = tr.allRows.filter(r => r.level === 'bad'), ids = new Set(bad.map(a => a.id));
    const fresh = bad.filter(a => !seenBad.has(a.id));
    if (fresh.length && !force && !calm() && sim.time - (Clarity.ui(sim).lastToast === undefined || Clarity.ui(sim).lastToast > sim.time ? -99 : Clarity.ui(sim).lastToast) > 20) { Clarity.ui(sim).lastToast = sim.time; toast(fresh[0].icon + ' ' + fresh[0].text + (fresh.length > 1 ? '  (+' + (fresh.length - 1) + ' more on fire)' : '')); sfx('bad'); }
    seenBad = ids;
    const nu = Clarity.checkUnlocks(sim); if (nu.length) { toast('New in Data: ' + nu.map(x => x.label).join(', ') + '!'); sfx('star'); }
    const fresh2 = Clarity.visibleTabs(sim, !!settings.advancedView).some(t => t.isNew);
    const bd = $('btn-data'); bd.textContent = (tr.total ? 'Data (' + tr.total + ')' : 'Data') + (fresh2 ? ' new!' : ''); bd.classList.toggle('alert', tr.onFire > 0); bd.classList.toggle('warn', !tr.onFire && tr.total > 0);
    const bc = $('btn-contracts'); if (bc) bc.style.display = Clarity.showContractsButton(sim, !!settings.advancedView) ? '' : 'none';
    renderAdvisor();
  }
  function renderAdvisor() {
    const el = ensureAdvisor(); if (!el || !sim) return; const tr = curTri, u = Clarity.ui(sim);
    const showCard = settings.advisor !== false && !tutActive && !modalOpen; // Coach Spare is busy teaching during the tutorial
    el.classList.toggle('hidden', !!tutActive && !tr.total);
    const adv = showCard ? Clarity.best(sim) : null, min = settings.advisorMin != null ? !!settings.advisorMin : (typeof matchMedia === 'function' && matchMedia('(max-width: 700px), (max-height: 520px)').matches); // on a phone Coach Spare starts as a one-line chip so he doesn't cover the floor (Andy, Dec 5, 2026); tap it to open
    const rec = showCard ? Clarity.recent(sim) : [];
    const sig = JSON.stringify([adv && adv.id, adv && adv.title, adv && adv.label, adv && adv.fire, adv && adv.hand && adv.hand.label, adv && adv.hand && adv.hand.cands && adv.hand.cands.map(c => c.id + c.when).join(), advPick, advWhy, min, advFire, rec, tr.rows.map(r => r.id + r.n + r.text), tr.onFire, tr.headsUp, !!tutActive, newsOn(), showCard && (Clarity.ticker(sim) || {}).text, Clarity.onFire(sim).map(f => f.id).join(), adv && adv.fire ? ((Clarity.advise(sim).find(c => !c.fire && c.id !== adv.id && c.act) || {}).title || '') : '']);
    if (sig === advSig) return; advSig = sig;
    let h = '';
    // Dec 8 2026 (Andy: "less DO THIS NOW and more HERE'S THE NEXT THING ON YOUR LIST and leave ON FIRE for things that
    // are costing me money now"): a calm "Next on your list" card, the red ON FIRE one only for Clarity.onFire. Every card
    // has something to press: Do it now, Plan it (Your list), and where it fits, hand it to staff.
    const fireN = Clarity.onFire(sim).length, tick = showCard ? Clarity.ticker(sim) : null, esc = (t) => String(t || '').replace(/"/g, '&quot;');
    if (adv && adv.id !== 'all-good') {
      const fire = !!adv.fire, pill = fire ? '\u{1F525} On fire: costing money' : '\u{1F4DD} Next on your list';
      if (min) h += `<button class="adv-mini ${fire ? 'fire' : 'next'}" data-adv="min" title="${esc(adv.why)}">${fire ? '\u{1F525}' : '\u{1F4DD}'} ${adv.icon} ${fire ? '' : 'Next: '}${adv.title}</button>`;
      else h += `<div class="adv-card ${fire ? 'fire' : 'next'}" role="status" aria-label="Coach Spare's advice: ${fire ? 'on fire' : 'next on your list'}"><div class="adv-h"><b>💡 Coach Spare</b><span class="pill">${pill}</span><button data-adv="min" title="Minimise" aria-label="Minimise Coach Spare">–</button></div><div class="adv-t" title="${esc(adv.why)}">${adv.icon} ${adv.title}</div>${fire && adv.fireText ? `<div class="adv-why" style="color:#ffb08f;font-weight:700">\u{1F525} ${adv.fireText}</div>` : ''}${advWhy ? `<div class="adv-why">${adv.why}</div>` : ''}<div class="adv-b">${adv.act ? `<button class="go" data-adv="do" title="${esc(adv.why)}">${adv.label || 'Do it'}</button><button class="plan" data-adv="plan" title="Put it on Your list (on the right) and show the next thing">\u{1F4DD} Plan it</button>` : ''}${adv.hand ? `<button class="hand" data-adv="hand" title="Hand it to the staff">\u{1F477} ${adv.hand.label}</button>` : ''}${adv.hand && adv.hand.cands && adv.hand.cands.length > 1 ? `<button data-adv="handpick" aria-expanded="${advPick}" title="Give it to someone else on that job">${advPick ? '▴' : '▾'} Someone else</button>` : ''}${adv.focus ? '<button data-adv="show" title="Move the camera there">Show me</button>' : ''}<button data-adv="why" title="Why is this the top tip?">${advWhy ? 'Hide why' : 'Why?'}</button><button data-adv="dismiss" title="Hide this tip for two days" aria-label="Dismiss this tip">✕</button></div>${advPick && adv.hand && adv.hand.cands && adv.hand.cands.length > 1 ? '<div class="adv-picks">' + adv.hand.cands.slice(1).map(c => `<button class="hand" data-advpick="${c.id}">\u{1F4CB} ${c.name.split(' ')[0]} (${c.now ? 'on now' : Clarity.whenShort(c.when)}${c.jobs ? ', ' + c.jobs + ' job' + (c.jobs > 1 ? 's' : '') + ' already' : ''})</button>`).join('') + '</div>' : ''}</div>`;
    }
    // under an ON FIRE card, the calm next thing on your list stays in view (one line, with its own buttons)
    const nxt = adv && adv.fire && !min ? Clarity.advise(sim).find(c => !c.fire && c.id !== adv.id && c.act) : null;
    if (nxt) h += `<div class="adv-card next small" role="status" aria-label="Then, next on your list"><div class="adv-t" style="margin:0 0 3px;font-size:12px" title="${esc(nxt.why)}"><span class="pill" style="font-size:10px;padding:0 6px;border-radius:9px;background:#7b6cff;color:#fff;font-weight:800">\u{1F4DD} Then, next on your list</span> ${nxt.icon} ${nxt.title}</div><div class="adv-b"><button class="go" data-adv2="do">${nxt.label || 'Do it'}</button><button class="plan" data-adv2="plan">\u{1F4DD} Plan it</button></div></div>`;
    if (newsOn()) h += `<div class="adv-tick news" role="note" title="${esc(newsLine.text)}" style="border:1px solid #3ddc97;white-space:normal">${newsLine.icon} ${newsLine.text}</div>`; // what's new (Dec 9 2026): shown even when Coach Spare is folded up
    else if (tick && !min) h += `<div class="adv-tick" role="note" title="${esc(tick.text)}">${tick.icon} ${tick.text}</div>`; // words only: a one-line ticker, never a card
    if (rec.length && !min) h += '<div class="adv-again"><small>Again:</small>' + rec.map(r => `<button data-again="${r.i}" ${r.ok ? '' : 'disabled'} title="Also in ${r.where}">↻ ${r.label}</button>`).join('') + '</div>';
    const listN = tr.total - (tr.fireRows || 0);
    if (tr.total || fireN) h += `<button class="adv-chip ${fireN ? 'bad' : 'warn'}" data-adv="fire" aria-expanded="${advFire}" title="Click to ${advFire ? 'hide' : 'see'} the list">${fireN ? '\u{1F525} ' + fireN + ' costing money' : ''}${fireN && listN > 0 ? ' · ' : ''}${listN > 0 ? '\u{1F4DD} ' + listN + ' to look at' : ''} ${advFire ? '▴' : '▾'}</button>`;
    if ((tr.total || fireN) && advFire) h += '<div class="adv-list">' + Clarity.onFire(sim).map(f => `<div class="arow" data-sev="fire" style="display:flex;gap:6px;align-items:center;margin:4px 0;text-align:left"><span aria-hidden="true">\u{1F525}</span><span style="flex:1"><b style="color:#ff8a5c">On fire:</b> ${f.text}</span>${f.focus ? `<button data-focus="${f.focus.x.toFixed(1)},${f.focus.y.toFixed(1)}" style="${sbtn}">Show</button>` : ''}</div>`).join('') + tr.rows.map(alertRowHTML).join('') + (tr.hiddenRows ? `<div class="muted"><small>+${tr.hiddenRows} more in Data &gt; Summary <button data-dtab="summary" style="${sbtn}">Open</button></small></div>` : '') + '</div>';
    el.innerHTML = h;
    el.querySelectorAll('[data-adv]').forEach(b => b.onclick = () => {
      const a = b.dataset.adv; sfx('ui');
      if (a === 'do') { const c = Clarity.best(sim), pl = c.act ? actPlace(c) : null; if (pl) flyThen(pl.at, () => advisorDo(false, c, pl.spot)); else advisorDo(); } // fly there first (Dec 9 2026)
      else if (a === 'handpick') { advPick = !advPick; advSig = ''; renderAdvisor(); }
      else if (a === 'show') { const c = Clarity.best(sim); if (c.focus) focusTile(c.focus.x, c.focus.y); else say('Nothing to show on the floor for this one.'); }
      else if (a === 'plan') { const c = Clarity.best(sim), r = Clarity.planIt(sim, c); say(r.msg + (r.ok ? ' (Your list, on the right)' : '')); advSig = ''; refreshAlerts(true); refreshTodo(true); }
      else if (a === 'hand') { const c = Clarity.best(sim); if (c.hand) { const r = Clarity.perform(sim, c.hand.act); sfx(r.ok ? 'build' : 'bad'); say(r.ok ? 'Handed over: ' + r.msg : r.msg); advSig = ''; advPick = false; refreshAlerts(true); refreshAll(true); } }
      else if (a === 'why') { advWhy = !advWhy; advSig = ''; renderAdvisor(); } else if (a === 'fire') { advFire = !advFire; advSig = ''; renderAdvisor(); }
      else if (a === 'min') { settings.advisorMin = !settings.advisorMin; Platform.saveSettings(settings); advSig = ''; renderAdvisor(); }
      else if (a === 'dismiss') { Clarity.dismiss(sim, Clarity.best(sim).id); advSig = ''; refreshAlerts(true); say('Tip hidden for two days. Turn tips back on in Settings.'); }
    });
    el.querySelectorAll('[data-afix]').forEach(b => b.onclick = () => alertFixDo(b.dataset.afix));
    el.querySelectorAll('[data-advpick]').forEach(b => b.onclick = () => { const c = Clarity.best(sim); if (!c.hand || !c.hand.job) return; const r = Clarity.perform(sim, { k: 'assign', job: c.hand.job, staff: +b.dataset.advpick }); sfx(r.ok ? 'build' : 'bad'); say(r.ok ? 'Handed over: ' + r.msg : r.msg); advPick = false; advSig = ''; refreshAlerts(true); refreshAll(true); });
    el.querySelectorAll('[data-adv2]').forEach(b => b.onclick = () => { const a = Clarity.best(sim), c = a.fire ? Clarity.advise(sim).find(x => !x.fire && x.id !== a.id && x.act) : null; if (!c) return; sfx('ui');
      if (b.dataset.adv2 === 'plan') { const r = Clarity.planIt(sim, c); say(r.msg + (r.ok ? ' (Your list, on the right)' : '')); refreshTodo(true); }
      else { const pl = actPlace(c), go = () => { const r = Clarity.perform(sim, c.act); if (r.ui) uiAct(r.ui, pl && pl.spot); else { sfx(r.ok ? 'build' : 'bad'); say(r.ok ? 'Coach Spare: ' + r.msg : r.msg); } advSig = ''; refreshAlerts(true); refreshAll(true); }; if (pl) flyThen(pl.at, go); else go(); } // fly there first (Dec 9 2026)
      advSig = ''; refreshAlerts(true); refreshAll(true); });
    el.querySelectorAll('[data-again]').forEach(b => b.onclick = () => { const r = Clarity.again(sim, +b.dataset.again); sfx(r.ok ? 'build' : 'bad'); say(r.msg); advSig = ''; refreshAlerts(true); refreshAll(true); });
    el.querySelectorAll('[data-focus]').forEach(b => b.onclick = () => { sfx('ui'); const [fx, fy] = b.dataset.focus.split(',').map(Number); focusTile(fx, fy); });
    el.querySelectorAll('[data-asnooze]').forEach(b => b.onclick = () => { sfx('ui'); Clarity.snoozeAlert(sim, b.dataset.asnooze); advSig = ''; refreshAlerts(true); });
    el.querySelectorAll('[data-dtab]').forEach(b => b.onclick = () => { sfx('ui'); dataModal(b.dataset.dtab); });
  }
  // The clock in the top bar (Dec 12 2026, Andy: "Can we put a clock in the bowling alley to know what time of day it
  // is"): "Day 3 · 2:40 PM", in 5-minute steps so it reads calmly at any speed, written only when the text changes. At
  // cosmic time the chip turns purple and the sun becomes a moon. Tap it: what time it is and when cosmic starts.
  let clockTxt = '', clockCos = null;
  const clockText = (t) => Sim.clockHM(Math.floor(Math.max(0, t) * 6 / 5) * 5 / 6);
  function refreshClock() {
    const ce = $('clock'); if (!ce) return;
    const tx = clockText(sim.dayTime); if (tx !== clockTxt) { clockTxt = tx; const sp = tx.lastIndexOf(' '); ce.innerHTML = tx.slice(0, sp) + '<small> ' + tx.slice(sp + 1) + '</small>'; } // "2:25" with a smaller "PM"
    const cos = Sim.isCosmic(sim), chip = $('daychip');
    if (cos !== clockCos && chip) { clockCos = cos; if (chip.classList) chip.classList.toggle('cosmic', cos); const ic = chip.querySelector && chip.querySelector('.ic'); if (ic && ic.setAttribute) ic.setAttribute('data-ic', cos ? 'moon' : 'sun');
      chip.title = cos ? 'Cosmic bowling until closing at ' + closeText() : 'The day runs 10 AM to ' + closeText() + '. Cosmic bowling from ' + Sim.cosmicAt(sim) + '.'; }
    refreshDayBar();
  }
  const closeText = () => { const e = Sim.lateTonight(sim); return e ? Sim.LATE[e.kind].until : '10 PM'; };
  // the day bar (Dec 12 2026): as long as tonight's day (to 12 AM or 2 AM on a late night); the purple cosmic stretch and
  // the moon sit where the player set cosmic to start; a late night's extra hours are a deeper purple
  let barKey = '';
  function refreshDayBar(force) {
    const L = Sim.closeAt(sim), f = Sim.cosmicFrom(sim) * Sim.DAY_LENGTH / L * 100, x = Sim.DAY_LENGTH / L * 100, key = f.toFixed(2) + '|' + x.toFixed(2);
    $('daybar').style.width = Math.min(100, sim.dayTime / L * 100) + '%';
    if (key === barKey && !force) return; barKey = key;
    const bar = document.querySelector && document.querySelector('.stat.day .bar'), mm = $('moonmark');
    if (bar && bar.style) bar.style.background = x < 100 ? `linear-gradient(90deg, rgba(0,0,0,.45) ${f}%, rgba(122,58,214,.9) ${f}%, rgba(122,58,214,.9) ${x}%, rgba(64,20,140,1) ${x}%)` : '';
    if (mm && mm.style) mm.style.left = f + '%';
  }
  function clockSay() {
    if (!sim) return; sfx('ui'); const p = Sim.cosmicPrice(sim), plus = Clarity.cosmicPlus(p);
    const e = Sim.lateTonight(sim), ev = e ? ' Tonight: ' + Sim.LATE[e.kind].name + '.' : '';
    say(Sim.isCosmic(sim) ? '\u{1F319} ' + clockText(sim.dayTime) + ': cosmic bowling until closing at ' + closeText() + '. Lane games are ' + (p > 0 ? plus + ' each' : 'at the day price') + '.' + ev
      : '\u{1F552} ' + clockText(sim.dayTime) + '. Cosmic bowling from ' + Sim.cosmicAt(sim) + ' (' + (p > 0 ? plus + ' a game' : 'no extra') + '); closing at ' + closeText() + '.' + ev);
  }
  { const dc = $('daychip'); if (dc && dc.addEventListener) { dc.addEventListener('click', clockSay); dc.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); clockSay(); } }); } }
  let lastCash = null;
  function refreshAll(force) {
    if (!sim) return;
    refreshSitBar();
    $('cash').textContent = money(sim.cash); $('cash').style.color = sim.cash < 0 ? 'var(--bad)' : '';
    { const d = sim.cash - (lastCash === null ? sim.cash : lastCash), chip = document.querySelector && document.querySelector('.chip-cash'); lastCash = sim.cash; // money you can see move: the counter pops up or dips
      if (chip && chip.classList && Math.abs(d) >= 15) { chip.classList.remove('pop', 'drop'); void chip.offsetWidth; chip.classList.add(d > 0 ? 'pop' : 'drop'); } }
    $('day').textContent = sim.day;
    refreshClock();
    { const sn = Sim.seasonOf(sim); $('season').textContent = sn.icon + ' ' + sn.name; $('season').title = sn.blurb; }
    $('guests').textContent = sim.guests.length; $('rating').textContent = Math.round(sim.rating);
    const rs = Math.round(sim.rating / 20); $('ratingstars').textContent = '★'.repeat(rs) + '☆'.repeat(5 - rs);
    $('stars').textContent = sim.stars + '/' + Sim.MAX_STARS;
    if ($('buzz')) { const bz = Math.round(sim.buzz === undefined ? 70 : sim.buzz); $('buzz').textContent = bz; $('buzzbar').style.width = bz + '%'; $('buzzbar').style.background = bz < 30 ? 'var(--bad)' : bz < 55 ? 'var(--accent)' : 'var(--good)'; }
    if ($('value')) { const v = Sim.valueRating(sim), ve = $('value'); ve.textContent = v.word; if (ve.style) ve.style.color = v.level > 150 ? 'var(--bad)' : v.level > 115 ? 'var(--accent)' : ''; if (ve.parentNode && ve.parentNode.parentNode) ve.parentNode.parentNode.title = 'Value for money: prices at ' + v.level + '% of usual. Arrivals x' + v.mult.toFixed(2) + '. High prices scare guests off; low prices bring crowds.'; }
    refreshDeskCard(); refreshStrip();
    document.querySelectorAll('#speeds button').forEach(b => b.classList.toggle('on', +b.dataset.speed === speed));
    if (force || hudT <= 0 || !curAlerts) {
      refreshAlerts(force);
    }
    $('hint').textContent = hint(); refreshTutorial();
    if (force || hudT <= 0) { hudT = 0.3; ensureDec9bCss(); refreshItems(); refreshStaffTab(); refreshLand(); refreshGoals(); refreshInspector(); refreshTodo(); renderWorkerCard(); if (hoverHit) showHover(); const ms = Clarity.milestone(sim); if (ms) celebrate(ms); }
  }

  // ------------------------------------------------------------------ events from sim
  function drainEvents() {
    const evs = sim.events; sim.events = [];
    for (const ev of evs) {
      Clarity.logEvent(sim, ev); // the day's log, read at closing time
      { const cel = Clarity.celebrationFor(sim, ev); if (cel) celebrate(cel); } // a first contract, a birthday party, a tournament... (Dec 8 2026)
      if (AUTO_EV[ev.type] && !(ev.type === 'sit' && ev.stage !== 'goal')) autosaveSoon(ev.type); // a goal, a star, a map won, a contract done: saved
      if (calm() && calmEvent(ev)) continue;
      switch (ev.type) {
        case 'fz': if (window.FunZoneUI) FunZoneUI.onEvent(ev); break; // a skater fell, Couples Skate, a new course (Dec 9 2026)
        case 'pa': $('pa').textContent = ev.text; break;
        case 'cash': if (ev.amount < 0) { floaters.push({ x: ev.x * T, y: ev.y * T, t: 0, text: '-' + money(-ev.amount), c: '#ff6b7f' }); break; } // spending shows where the money went
          if (!(calm() && ev.amount < 20)) floaters.push({ x: ev.x * T, y: ev.y * T, t: 0, text: '+' + money(ev.amount), c: pal().cash }); if (Math.random() < 0.5) sfx('cash', { x: ev.x, y: ev.y, vol: 0.8 }); break;
        case 'sfx': sfx(ev.name, ev); if (ev.name === 'strike') confetti(); break;
        case 'ach': toast('Achievement: ' + ev.name); Platform.unlockAchievement(ev.id); break;
        case 'star': starModal(ev); break;
        case 'dayend': autosaveNow('dayend'); sfx('daychime'); dayReport(ev.report); break;
        case 'bankrupt': sfx('sad'); bankruptModal(); break;
        case 'tourney': tourneyModal(ev); break;
        case 'contract': contractModal(ev); break;
        case 'ad': adEvent(ev); break;
        case 'scenario': scenarioModal(ev); break;
        case 'run': if (window.Modes) Modes.runModal(ev); break;
        case 'beat': beatModal(ev); break;
        case 'sit': sitEvent(ev); break; // starting situations (Dec 11 2026)
        case 'request': { sfx('phone'); const box = $('toasts'); if (box) { const d = document.createElement('div'); d.className = 'toast trouble'; d.textContent = '\u{1F4C5} ' + ev.text; const b = document.createElement('button'); b.className = 'show handle'; b.textContent = 'Answer'; b.onclick = () => { sfx('ui'); d.remove(); calendarModal(); }; d.appendChild(b); box.appendChild(d); setTimeout(() => d.remove(), 7000); } break; }
        case 'toast': toast(ev.text); if (ev.text && ev.text.indexOf('☎') === 0) sfx('phone'); break;
        case 'review': if ((ev.stars === 5 || ev.stars === 1) && Math.random() < 0.6) toast((ev.stars === 5 ? '\u2605\u2605\u2605\u2605\u2605 ' : '\u2605\u2606\u2606\u2606\u2606 ') + ev.name + ': ' + (ev.text.length > 90 ? ev.text.slice(0, 88) + '...' : ev.text)); break;
        case 'confetti': confetti(); sfx('pop'); break;
        case 'trouble': troubleMoment(ev); break;
        case 'alert': { sfx(ev.kind === 'rival' ? 'bad' : 'phone'); const box = $('toasts'); if (box) { const d = document.createElement('div'); d.className = 'toast trouble'; d.textContent = ev.text; box.appendChild(d); setTimeout(() => d.remove(), 6500); } break; }
        case 'strikefx': if (!settings.reduceMotion) { const cols = ev.kind === 'league' || ev.kind === 'tournament' ? ['#2f6fd6', '#e63946', '#ffd23f'] : null; for (let i = 0; i < 26; i++) bits.push({ x: ev.x * T + (Math.random() - 0.5) * 30, y: ev.y * T, vx: (Math.random() - .5) * 170, vy: -60 - Math.random() * 140, t: 0, c: cols ? cols[i % 3] : `hsl(${Math.random() * 360},90%,60%)` }); } sfx('pop', { x: ev.x, y: ev.y }); break;
        case 'buzz': toast('\u{1F4E3} Buzz +' + ev.n + ': ' + ev.why); break;
        case 'checkin': sfx('cash', { vol: 0.6 }); break;
        case 'job': if (ev.stage !== 'assign') toast('\u{1F4CB} ' + ev.text); break;
        case 'deco': if (ev.on) toast((ev.kind === 'birthday' ? '\u{1F388} Birthday decorations are up on the party lanes!' : ev.kind === 'league' ? '\u{1F3C6} League night: team banners are up and the monitors show the standings.' : ev.kind === 'tournament' ? '\u{1F3C6} Tournament lanes are dressed and the trophy is out.' : ev.kind === 'theme' ? '\u{1F31F} Theme night: the lanes glow.' : '\u{1F389} The lanes are dressed for the event.')); break;
      }
    }
  }
  // calm play: what a pushed event becomes instead of a toast, banner or card. Returns true when handled here.
  // Funny and dramatic moments (thefts, Marge, her crew) still get a short bubble on the floor where they happened.
  function calmEvent(ev) {
    switch (ev.type) {
      case 'ach': Platform.unlockAchievement(ev.id); return true;
      case 'star': sfx('star'); confetti(); return true;
      case 'tourney': sfx('star'); confetti(); return true;
      case 'contract': sfx(ev.stage === 'fail' || ev.grade === 'poor' ? 'bad' : 'star'); return true;
      case 'ad': if (ev.stage === 'paid') return false; return true;
      case 'sit': if (ev.stage === 'ask') return false; sitEvent(ev); return true; // a booking not ready: always a choice (Dec 11 2026)
      case 'beat': return ev.stage !== 'intro'; // the map's opening lines still play before the doors open
      case 'request': sfx('phone'); return true; // the worker who asks flashes: tap them to say yes
      case 'job': if (ev.stage === 'drop') floorSay(ev.x, ev.y, shortLine(ev.text), 4); else if (ev.stage === 'done') floatText(ev.x, ev.y, '✓ ' + (ev.name || '').split(' ')[0] + ': job done', pal().cash); return true; // a job you gave (Dec 9 2026)
      case 'toast': case 'review': case 'buzz': case 'deco': case 'alert': case 'checkin': return ev.type !== 'checkin';
      case 'trouble': {
        const funny = ev.kind === 'theft' || ev.who === 'marge' || ev.who === 'crew';
        if (ev.kind === 'problem' || ev.kind === 'worse') { sfx('phone', { x: ev.x, y: ev.y, vol: 0.6 }); return true; } // the marker on the floor flashes
        if (!settings.reduceMotion && (funny || ev.kind === 'break' || ev.kind === 'spill' || ev.kind === 'fight' || ev.kind === 'vandal')) skits.push({ kind: ev.kind, who: ev.who || '', x: ev.x, y: ev.y, t: 0, dur: ev.kind === 'theft' ? 3.4 : 2.2, tx: Sim.ENTRANCE.x + 0.5, ty: Sim.H - 1 });
        if (funny) { sfx('chaos', { x: ev.x, y: ev.y }); floorSay(ev.x, ev.y, shortLine(ev.text), 4.5); }
        else if (ev.kind === 'break') sfx('break', { x: ev.x, y: ev.y });
        return true; }
    }
    return false;
  }
  // ------------------------------------------------------------------ celebrations (Dec 8 2026)
  // Andy: "the feeling of fulfilling my first contract and tournament are exhilarating, let's highlight those
  // celebrations more. a successful playdate or birthday party should be a big deal." A short joyful moment, never a
  // card to dismiss: a big banner, fireworks and confetti over the party's lane (or the desk), the guests there jumping
  // and cheering, disco lights on the spot, a cheer. About 3 s in REAL time (so it reads the same at the fastest speed);
  // tap the banner to skip it. One at a time; the game never pauses. What it is about comes from Clarity.celebrationFor.
  let celeQ = [], celeNow = null, celeEl = null; const cheers = new Map();
  function celebrate(c) { if (!c || mode !== 'play') return; celeQ.push(c); if (celeQ.length > 4) celeQ.shift(); if (!celeNow) nextCele(); }
  function nextCele() {
    celeNow = celeQ.shift() || null;
    if (!celeNow) { if (celeEl) celeEl.className = 'gone'; return; }
    const c = celeNow; c.t0 = performance.now(); c.dur = (c.big ? 3 : 2.4) * 1000; c.fx = 0;
    if (!celeEl && document.createElement) { celeEl = document.createElement('button'); celeEl.id = 'celebrate'; celeEl.type = 'button'; celeEl.title = 'Tap to skip'; celeEl.onclick = () => { sfx('ui'); nextCele(); }; const st = $('stage'); if (st && st.appendChild) st.appendChild(celeEl); }
    if (celeEl) { celeEl.innerHTML = `<span class="ce-i" aria-hidden="true">${c.icon}</span><span class="ce-t">${c.title}</span>${c.line ? `<span class="ce-l">${c.line}</span>` : ''}`; celeEl.className = 'on ' + (c.kind || ''); if (celeEl.setAttribute) celeEl.setAttribute('aria-label', c.title + (c.line ? ', ' + c.line : '') + '. Tap to skip.'); }
    sfx('star'); sfx('cheer', { crowd: 1 }); setTimeout(() => sfx('pop'), 260);
    const until = c.t0 + c.dur; if (sim) { for (const id of (c.guests || [])) cheers.set(id, until); for (const g of sim.guests) if (g.delay <= 0 && Math.hypot(g.x - c.x, g.y - c.y) < 6) cheers.set(g.id, until); }
    burst(c.x, c.y, c.big ? 70 : 40);
  }
  // confetti over a spot (world tiles) and a firework now and then while the moment lasts
  function burst(x, y, n) { if (settings.reduceMotion) return; for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 170; bits.push({ x: x * T, y: y * T - 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, t: 0, c: `hsl(${Math.random() * 360},95%,62%)` }); } }
  function stepCele() {
    if (!celeNow) return; const c = celeNow, el = performance.now() - c.t0;
    if (el >= c.dur) { nextCele(); return; }
    if (!settings.reduceMotion && el > c.fx * 420 + 300) { c.fx++; const ox = (Math.random() - 0.5) * 5, oy = -2 - Math.random() * 3; burst(c.x + ox, c.y + oy, 26); sfx('pop', { x: c.x, y: c.y }); }
  }
  // disco lights on the spot while it lasts (2D world space; render3d draws them projected)
  function celeLights(c2, at, k, now) {
    const c = celeNow; if (!c || settings.reduceMotion) return; const f = 1 - (performance.now() - c.t0) / c.dur; if (f <= 0) return;
    const p = at(c.x * T, c.y * T); c2.save(); c2.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) { const a = now * 2.2 + i * 1.05, r = (34 + 20 * Math.sin(now * 3 + i)) * k; c2.fillStyle = `hsla(${(now * 160 + i * 60) % 360},95%,60%,${0.22 * Math.min(1, f * 2)})`; c2.beginPath(); c2.arc(p.x + Math.cos(a) * 30 * k, p.y + Math.sin(a) * 18 * k, r, 0, 7); c2.fill(); }
    c2.restore();
  }
  const cheering = (g) => { const u = cheers.get(g.id); if (u === undefined) return 0; if (u < performance.now()) { cheers.delete(g.id); return 0; } return 1; };
  function shortLine(t) { t = String(t || '').replace(/\s*\(.*?\)\s*/g, ' ').trim(); const m = /^[^.!?]*[.!?]/.exec(t); t = m ? m[0] : t; return t.length > 46 ? t.slice(0, 44) + '…' : t; }
  // a speech bubble on the floor (world tiles), drawn by the renderer and gone after a few seconds
  let says = [];
  function floorSay(x, y, text, dur) { says = says.filter(q => !(Math.abs(q.x - x) < 1 && Math.abs(q.y - y) < 1)); says.push({ x, y, text, t: 0, dur: dur || 3 }); if (says.length > 5) says.shift(); }
  function confetti() {
    if (settings.reduceMotion) return;
    for (let i = 0; i < 24; i++) bits.push({ x: cam.x + (0.2 + Math.random() * 0.6) * canvas.width / cam.z, y: cam.y + 60 / cam.z, vx: (Math.random() - .5) * 160, vy: -Math.random() * 120, t: 0, c: `hsl(${Math.random() * 360},90%,60%)` });
  }

  // ------------------------------------------------------------------ tap twice to spend
  // Andy (Dec 2026): "confirm if I am hitting/buying anything. Too much of I click and it happens." The first tap on a
  // button that spends or sells only asks; a second tap on the same button within 3 seconds does it. Panels redraw
  // several times a second, so the question lives in its own bubble and the button is matched by its id or data key.
  const SPEND_SEL = '[data-marge],[data-pro],#i-renew,#i-restore,#i-theme,#i-promo,#i-rep,#i-sell,#i-fire,#i-train,#i-raise,#b-land,[data-again],[data-buy],[data-buyp],[data-hire],[data-fire],[data-train],[data-raise],[data-ctcancel],[data-adv="do"],[data-advdo]';
  let spendAsk = null, spendBubble = null;
  function spendKey(b) {
    if (b.id) return '#' + b.id;
    const a = Array.from(b.attributes || []).filter(x => /^data-/.test(x.name)).map(x => x.name + '=' + x.value).join('&');
    // Coach Spare's one Do-it button: keyed as itself, not by its words, because the advice text and price refresh every
    // moment ("Buy $90" can become "Buy $82") and a changed key made every tap ask again (Andy, Dec 5, 2026).
    return (b.matches && b.matches('[data-adv="do"],[data-advdo]')) ? 'coach-do' : a;
  }
  const spends = (b) => { if (!b.matches || !b.matches(SPEND_SEL)) return false; if (b.matches('[data-adv="do"],[data-advdo]')) return /\$|Hire|Buy|Repair/.test(b.textContent); return true; };
  function askSpend(b) {
    if (!spendBubble) { spendBubble = document.createElement('div'); spendBubble.id = 'spendask'; spendBubble.setAttribute('role', 'status'); document.body.appendChild(spendBubble); }
    const r = b.getBoundingClientRect(), what = b.textContent.replace(/\s+/g, ' ').trim();
    spendBubble.textContent = 'Tap again to confirm: ' + what;
    spendBubble.style.left = Math.max(8, Math.min(window.innerWidth - 260, r.left + r.width / 2 - 125)) + 'px';
    spendBubble.style.top = Math.max(8, r.top - 44) + 'px';
    spendBubble.classList.remove('hidden'); clearTimeout(askSpend.t); askSpend.t = setTimeout(() => { spendAsk = null; spendBubble.classList.add('hidden'); }, 3000);
  }
  if (document.addEventListener) document.addEventListener('click', (e) => {
    if (settings.confirmSpend === false || mode !== 'play') return;
    const b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b || b.disabled || !spends(b)) return;
    const k = spendKey(b), now = performance.now();
    if (spendAsk && spendAsk.k === k && now < spendAsk.until) { spendAsk = null; if (spendBubble) spendBubble.classList.add('hidden'); return; } // second tap: let it through
    spendAsk = { k, until: now + 3000 }; e.preventDefault(); e.stopImmediatePropagation(); sfx('ui'); askSpend(b);
  }, true);

  // ------------------------------------------------------------------ input
  function setMouse(ev) {
    const r = canvas.getBoundingClientRect();
    let px = (ev.clientX - r.left) / r.width * canvas.width / cam.z + cam.x, py = (ev.clientY - r.top) / r.height * canvas.height / cam.z + cam.y;
    if (v3on()) { const q = View3D.pick(ev.clientX, ev.clientY); if (q) { px = q.px; py = q.py; } else { px = py = -9999; } }
    mouse.px = px; mouse.py = py; mouse.inside = px >= 0 && py >= 0 && px < W * T && py < H * T;
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (tx !== mouse.tx || ty !== mouse.ty) { mouse.tx = tx; mouse.ty = ty; updateGhost(); }
  }
  function activeType() { if (moving && sim) { const o = sim.objects.find(q => q.id === moving); if (o) return o.type; moving = null; } return tool; }
  // Place-then-confirm (Andy, Dec 2026: "drag an item when I buy it and confirm... too much of I click and it happens").
  // Picking something to build (or Move) shows a ghost; pressing or touching the floor puts it there and dragging moves
  // it; nothing is bought or moved until ✓ in the bar (or Enter). Shift-click still places at once on a desktop.
  let pend = null, pendKey = '', pendDrag = false, placeRot = 0; // placeRot: quarter turns of what is being placed or moved (R, right-click, ⟳)
  const curKey = () => (moving ? 'm' + moving : tool ? 't' + tool : '');
  const ghostDims = () => Sim.dimsOf(activeType(), placeRot);
  function mouseGhost() { const d = ghostDims(); return { x: mouse.tx - Math.floor(d.w / 2), y: mouse.ty - Math.floor(d.h / 2) }; }
  function ghostPos() { if (pendKey !== curKey()) { pend = null; pendKey = curKey(); } return pend ? { x: pend.x, y: pend.y } : mouseGhost(); }
  function setPend() { if (!activeType()) return; pendKey = curKey(); pend = mouseGhost(); updateGhost(); }
  function pendAtCentre() { // touch screens have no hover, so the ghost starts in the middle of the view
    if (!activeType() || pend) return; const d = ghostDims();
    const cx = Math.floor((cam.x + canvas.width / cam.z / 2) / T), cy = Math.floor((cam.y + canvas.height / cam.z / 2) / T);
    pendKey = curKey(); pend = { x: Math.max(0, Math.min(W - d.w, cx - Math.floor(d.w / 2))), y: Math.max(0, Math.min(H - d.h, cy - Math.floor(d.h / 2))) }; updateGhost();
  }
  function confirmPlace(keepTool) {
    if (!sim || !activeType()) return false; const p = ghostPos();
    if (moving) { const r = Sim.move(sim, moving, p.x, p.y, placeRot); if (r.ok) { moving = null; pend = null; sfx('build'); refreshAll(true); return true; } sfx('bad'); say(r.reason); return false; }
    const placed = tool, r = Sim.place(sim, tool, p.x, p.y, placeRot);
    if (!r.ok) { sfx('bad'); say(r.reason); return false; }
    sfx('build'); pend = null;
    // attractions and amenities drop the tool after one (a first-timer built three lanes by clicking on); decor keeps it for rows. Shift keeps any tool.
    if (!keepTool && DEFS[placed].cat !== 'decor') { tool = null; refreshItems(); if (DEFS[placed].kind !== 'decor') toast(DEFS[placed].name + ' built. Click it to see its numbers, or pick the next thing.'); }
    refreshAll(true); updateGhost(); return true;
  }
  function cancelPlace() { moving = null; tool = null; pend = null; placeRot = 0; refreshItems(); }
  // turn what is in hand a quarter turn (it turns about its middle, so it stays where you put it)
  function rotateGhost() {
    if (!activeType()) return; const d0 = ghostDims(), p = ghostPos(); placeRot = (placeRot + 1) & 3; const d1 = ghostDims();
    pendKey = curKey(); pend = { x: Math.max(0, Math.min(W - d1.w, Math.round(p.x + d0.w / 2 - d1.w / 2))), y: Math.max(0, Math.min(H - d1.h, Math.round(p.y + d0.h / 2 - d1.h / 2))) };
    sfx('ui'); placeSig = ''; updateGhost();
  }
  function rotateSel() {
    if (!sim || !sel || sel.kind !== 'obj') return false; const o = sim.objects.find(q => q.id === sel.id); if (!o) return false;
    const r = Sim.rotate(sim, o.id); sfx(r.ok ? 'build' : 'bad'); floatText(o.x + o.w / 2, o.y, r.ok ? '\u27F3 Turned' : r.reason, r.ok ? '#fff' : '#ff9aa8'); const ie = $('inspector'); if (ie) ie._h = ''; refreshAll(true); return r.ok;
  }
  let placeBar = null, placeSig = '';
  function renderPlaceBar() {
    if (!placeBar) {
      const st = $('stage'); if (!document.createElement || !st || !st.appendChild) return;
      const el = document.createElement('div'); if (!el || !el.classList) return; el.id = 'placebar';
      if (el.setAttribute) { el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Confirm placement'); }
      el.onclick = (e) => { const b = e && e.target && e.target.closest ? e.target.closest('button') : null; if (!b || b.disabled) return; if (b.dataset.pb === 'ok') confirmPlace(false); else if (b.dataset.pb === 'rot') rotateGhost(); else { sfx('ui'); cancelPlace(); } };
      st.appendChild(el); placeBar = el;
    }
    const t = mode === 'play' && !modalOpen ? activeType() : null;
    if (!t) { if (placeSig !== 'off') { placeSig = 'off'; placeBar.classList.add('hidden'); } return; }
    const d = DEFS[t], have = !!pend, cost = moving ? 0 : Sim.costOf(sim, t), poor = !moving && sim.cash < cost;
    const sig = [t, moving, have, ghostOk.ok, ghostOk.reason, cost, poor, placeRot].join('|'); if (sig === placeSig) return; placeSig = sig;
    const msg = !have ? (canHover ? 'Click the floor where it should go. You can drag it, then confirm.' : 'Drag it where it should go, then confirm.') : poor ? 'Not enough cash (' + money(cost) + ').' : ghostOk.ok ? 'Drag to adjust, or confirm.' : (ghostOk.reason || "It doesn't fit here.");
    const okTxt = moving ? '✓ Move here' : '✓ Buy ' + money(cost);
    placeBar.innerHTML = `<div class="pb-t"><b>${moving ? 'Move: ' : ''}${d.name}</b><small>${msg}</small></div><button data-pb="rot" title="Turn it a quarter turn (R, or right-click)" aria-label="Turn it" style="min-width:44px;min-height:44px">\u27F3</button><button data-pb="ok" class="go" ${have && ghostOk.ok && !poor ? '' : 'disabled'}>${okTxt}</button><button data-pb="no">✕ Cancel</button>`;
    placeBar.classList.remove('hidden');
  }
  function updateGhost() { if (activeType() && sim) { const p = ghostPos(); ghostOk = moving ? Sim.canMove(sim, moving, p.x, p.y, placeRot) : Sim.canPlace(sim, tool, p.x, p.y, { rot: placeRot }); } }

  canvas.addEventListener('mousemove', setMouse);
  canvas.addEventListener('mousemove', (e) => { if (pendDrag && (e.buttons & 1) && activeType()) setPend(); });
  window.addEventListener('mouseup', () => { pendDrag = false; });
  // touch: one finger drags the ghost while something is being placed (ui.js stops panning then)
  const touchAt = (t) => ({ clientX: t.clientX, clientY: t.clientY });
  canvas.addEventListener('touchstart', (e) => { if (mode !== 'play' || modalOpen || !activeType() || !e.touches || e.touches.length !== 1) return; setMouse(touchAt(e.touches[0])); setPend(); pendDrag = true; }, { passive: true });
  canvas.addEventListener('touchmove', (e) => { if (!pendDrag || !activeType() || !e.touches || e.touches.length !== 1) return; setMouse(touchAt(e.touches[0])); setPend(); if (e.cancelable) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('touchend', () => { pendDrag = false; }, { passive: true });
  // hover card: what is under the mouse, and for guests and staff what they will do next (intents, from clarity.js)
  let hoverEl = null, hoverHit = null;
  function hitAt(px, py) {
    if (!sim) return null; const fx = px / T, fy = py / T; let hit = personAt(fx, fy); // staff first, a bigger reach on a phone (Dec 9 2026)
    if (!hit) { const o = sim.objects.find(q => fx >= q.x && fx < q.x + q.w && fy >= q.y - (q.type === 'lane' ? 0.55 : 0) && fy < q.y + q.h); if (o) hit = { kind: 'obj', id: o.id }; }
    return hit;
  }
  function showHover(cx, cy) {
    if (!hoverEl) { hoverEl = document.createElement('div'); hoverEl.id = 'hovercard'; hoverEl.className = 'hidden'; hoverEl.setAttribute('role', 'tooltip'); const st = $('stage'); if (st && st.appendChild) st.appendChild(hoverEl); }
    const card = hoverHit && sim ? Clarity.hoverCard(sim, hoverHit) : null;
    if (!card || tool || moving || modalOpen || mode !== 'play' || (pan && pan.moved)) { hoverEl.classList.add('hidden'); return; }
    hoverEl.innerHTML = `<b>${card.title}</b>` + card.lines.map(l => `<div>${l}</div>`).join('');
    if (cx !== undefined && hoverEl.style) { const r = $('stage').getBoundingClientRect(); hoverEl.style.left = Math.min(cx - r.left + 16, r.width - 250) + 'px'; hoverEl.style.top = Math.max(8, cy - r.top + 18) + 'px'; }
    hoverEl.classList.remove('hidden');
  }
  const canHover = !!(window.matchMedia && window.matchMedia('(hover: hover)').matches);
  canvas.addEventListener('mousemove', (e) => { if (!canHover || !sim) return; hoverHit = hitAt(mouse.px, mouse.py); showHover(e.clientX, e.clientY); });
  canvas.addEventListener('mouseleave', () => { hoverHit = null; if (hoverEl) hoverEl.classList.add('hidden'); });
  let pan = null, lastEmpty = null; const keysDown = new Set();
  canvas.addEventListener('wheel', (e) => {
    if (mode !== 'play' || modalOpen) return; if (e.preventDefault) e.preventDefault();
    const r = canvas.getBoundingClientRect(); glide = null;
    // proportional to how far the wheel turned (Dec 8 2026: a trackpad sends dozens of small events, each used to zoom 15%)
    const dy = (e.deltaY || 0) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), f = Math.max(1 / 1.15, Math.min(1.15, Math.exp(-dy * 0.0015)));
    zoomAt(f, (e.clientX - r.left) / r.width * canvas.width, (e.clientY - r.top) / r.height * canvas.height); updateGhost();
  }, { passive: false });
  canvas.addEventListener('mousedown', (e) => { if (e.button === 1 || e.button === 2) { if (e.preventDefault) e.preventDefault(); glide = null; pan = { sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y, moved: false }; } });
  canvas.addEventListener('mousemove', (e) => {
    if (!pan) return; if (e.buttons !== undefined && !(e.buttons & 6)) { pan = null; return; } // the button came up outside the window: the drag is over (Dec 8 2026: the view kept sliding with the mouse, "controls go crazy")
    const r = canvas.getBoundingClientRect(), k = canvas.width / r.width / cam.z;
    const dx = e.clientX - pan.sx, dy = e.clientY - pan.sy; if (Math.abs(dx) + Math.abs(dy) > 5) pan.moved = true;
    if (pan.moved) { cam.x = pan.cx - dx * k; cam.y = pan.cy - dy * k; clampCam(); }
  });
  window.addEventListener('mouseup', () => { if (pan && pan.moved) pan.justPanned = true; setTimeout(() => { pan = null; }, 0); });
  $('z-in').onclick = () => { glide = null; zoomAt(1.25); sfx('ui'); }; $('z-out').onclick = () => { glide = null; zoomAt(1 / 1.25); sfx('ui'); }; $('z-fit').onclick = () => { centerView(); sfx('ui'); };
  { const zf = $('z-fit'); if (zf && zf.setAttribute) { zf.setAttribute('title', 'Center: fit your floor on screen (0). Again: the whole lot.'); zf.setAttribute('aria-label', 'Center the view on your floor'); } }
  if ($('z-3d')) $('z-3d').onclick = () => { sfx('ui'); setView3d(!settings.view3d); };
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
  // right-click: while placing it turns the item (Esc or ✕ cancels); otherwise, in calm play, the choices at the object
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); if (pan && (pan.moved || pan.justPanned)) return; if (activeType()) { rotateGhost(); return; } if (mode === 'play' && !modalOpen && sim) { setMouse(e); openRadialAt(e.clientX, e.clientY); } });
  canvas.addEventListener('mousedown', (e) => {
    if (mode !== 'play' || modalOpen || e.button !== 0) return;
    audio(); setMouse(e);
    if (moving || tool) {
      setPend();
      if (e.shiftKey) { confirmPlace(true); return; } // desktop shortcut: Shift-click places at once (and keeps the tool)
      pendDrag = true; sfx('ui'); return;
    }
    { const R = lbRect(sim); if (mouse.px >= R.x && mouse.px <= R.x + R.w && mouse.py >= R.y && mouse.py <= R.y + R.h) { sfx('ui'); scoreboardModal(); return; } }
    // selection: a waiting problem's marker first, then guests, staff, then objects
    const fx = mouse.px / T, fy = mouse.py / T;
    if (performance.now() < lpUntil) return; // a long-press just opened the choices: the tap that follows it is not a tap
    if (radialEl && !radialEl.classList.contains('hidden')) closeRadial();
    const near = personAtScreen(e.clientX, e.clientY) || personAt(fx, fy, 1), who = near || personAt(fx, fy), onHim = !!(near && near.kind === 'staff'); // (Dec 9 2026) a tap right on a worker opens his panel, even next to something broken
    if (calm()) { const t = fixTargetAt(fx, fy); if (t && (t.kind === 'problem' || !onHim || (t.kind === 'staff' && t.id === who.id))) { doTap(t); return; } } // tap to fix: no card in between
    { const p = problemAt(fx, fy); if (p) { sfx('ui'); problemModal(p.id); return; } }
    let hit = who; // a worker or a guest; staff first, with a reach that suits a finger on a phone, in 2D and 3D (Dec 9 2026)
    if (!hit) { const o = sim.objects.find(q => fx >= q.x && fx < q.x + q.w && fy >= q.y - (q.type === 'lane' ? 0.55 : 0) && fy < q.y + q.h); if (o) hit = { kind: 'obj', id: o.id }; }
    if (!hit && sim) { const tx = Math.floor(fx), ty = Math.floor(fy), nx = Sim.PLOTS[sim.plot + 1], P = Sim.PLOTS[sim.plot];
      if (nx && !Sim.walkable(sim, tx, ty) && tx >= nx.x0 && tx < nx.x1 && ty >= nx.y0 && ty < nx.y1 && !(tx >= P.x0 && tx < P.x1 && ty >= P.y0 && ty < P.y1)) { sfx('ui'); landModal(); return; } }
    if (!hit) { const now = performance.now(); if (lastEmpty && now - lastEmpty.t < 400 && Math.hypot(e.clientX - lastEmpty.x, e.clientY - lastEmpty.y) < 36) { lastEmpty = null; centerView(); sfx('ui'); return; } lastEmpty = { t: now, x: e.clientX, y: e.clientY }; } // double-tap empty floor: Center (Dec 8 2026)
    sel = hit; sfx('ui'); refreshInspector(); if (hit && hit.kind === 'staff') { wcAdd = false; renderWorkerCard(true); } // the worker panel (Dec 9 2026)
    if (window.FunZoneUI) { const fo = hit && hit.kind === 'obj' ? sim.objects.find(q => q.id === hit.id) : null; if (fo) FunZoneUI.tapped(sim, fo); else FunZoneUI.hideCard(); } // the Fun zone's card over the floor (Dec 9 2026)
    if (hit && hit.kind === 'obj') { const o = sim.objects.find(q => q.id === hit.id); if (o && o.type === 'scoreboard') scoreboardModal();
      if (o && o.type === 'desk') { const L = Sim.deskLine(sim, o.id); if (L.length) { deskTake = L[0].id; refreshDeskCard(true); } else say('Nobody is waiting at the Front Desk.'); } }
  });

  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { tab = b.dataset.tab; tool = null; sfx('ui'); buildTabs(); });
  document.querySelectorAll('#speeds button').forEach(b => b.onclick = () => { setSpeed(+b.dataset.speed); });
  $('btn-data').onclick = () => { if (mode === 'play') dataModal(); };
  $('btn-contracts').onclick = () => { if (mode === 'play') { if (!Sim.contractsOpen(sim)) { say('Contracts unlock at 1 star.'); return; } dataModal('contracts'); } };
  $('btn-menu').onclick = () => { if (mode === 'play') pauseMenu(); };
  function startMove(id) { if (!sim || !sim.objects.some(o => o.id === id)) return; moving = id; placeRot = Sim.rotOf(sim.objects.find(o => o.id === id)); tool = null; sfx('ui'); refreshItems(); updateGhost(); }
  function setSpeed(s) { if (mode !== 'play') return; speed = s; if (s) lastSpeed = s; sfx('ui'); }
  window.addEventListener('keyup', (e) => { keysDown.delete(e.key); });
  window.addEventListener('keydown', (e) => {
    if (mode === 'play' && !modalOpen) { if (keyIs(e, 'zoomIn')) { zoomAt(1.25); return; } if (keyIs(e, 'zoomOut')) { zoomAt(1 / 1.25); return; } if (keyIs(e, 'fit')) { centerView(); return; } if (e.key.startsWith('Arrow')) { keysDown.add(e.key); if (e.preventDefault) e.preventDefault(); return; } }
    if (bo && (e.key === ' ' || e.key === 'Enter')) { if (e.preventDefault) e.preventDefault(); boLock(); return; }
    if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'text') return;
    if (e.key === 'Escape') {
      if (modalOpen) { return; }
      if (mode === 'play') { if (radialEl && !radialEl.classList.contains('hidden')) { closeRadial(); } else if (moving || tool) { cancelPlace(); } else if (sel) { sel = null; } else pauseMenu(); }
      return;
    }
    if (mode !== 'play' || modalOpen) return;
    if (e.key === 'Enter' && activeType()) { if (e.preventDefault) e.preventDefault(); confirmPlace(false); return; }
    if (keyIs(e, 'rotate') && !e.ctrlKey && !e.metaKey) { if (activeType()) { rotateGhost(); return; } if (sel && sel.kind === 'obj') { rotateSel(); return; } }
    if (keyIs(e, 'pause')) { e.preventDefault(); setSpeed(speed === 0 ? lastSpeed : 0); }
    else if (keyIs(e, 'speed1')) setSpeed(1); else if (keyIs(e, 'speed2')) setSpeed(2); else if (keyIs(e, 'speed3')) setSpeed(4);
    else if (keyIs(e, 'sell') && sel && sel.kind === 'obj') { Sim.sell(sim, sel.id); sel = null; sfx('build'); }
    else if (keyIs(e, 'repair') && sel && sel.kind === 'obj') { Sim.repairManual(sim, sel.id); }
    else if (keyIs(e, 'data')) dataModal();
    else if (keyIs(e, 'move') && sel && sel.kind === 'obj') { startMove(sel.id); }
  });
  // pause automatically if the window loses focus (Steam overlay, alt-tab)
  // (Steam build only: in a browser tab, clicking elsewhere on the page would otherwise freeze the game.)
  // alt-tab / focus loss while a key is held never delivers the keyup: forget held keys and half-finished drags so the camera cannot scroll forever
  window.addEventListener('blur', () => { keysDown.clear(); pan = null; });
  window.addEventListener('blur', () => { if (Platform.isSteam && mode === 'play' && speed !== 0 && !modalOpen) { setSpeed(0); } });

  // title buttons
  $('t-new').onclick = () => { audio(); sfx('ui'); pickSituation(null); };
  $('t-camp').onclick = () => { audio(); sfx('ui'); campaignModal(); };
  $('t-continue').onclick = () => { audio(); sfx('ui'); startContinue(); };
  { const iv = setInterval(() => { if (mode === 'title') refreshContinue(); }, 30000); if (iv && iv.unref) iv.unref(); } // "saved 2 min ago" keeps up (unref: the node tests may end)
  $('t-load').onclick = () => { audio(); sfx('ui'); slotsModal('load'); };
  $('t-how').onclick = () => { audio(); sfx('ui'); howToPlay(); };
  $('t-settings').onclick = () => { audio(); sfx('ui'); settingsModal(); };
  $('t-quit').onclick = () => Platform.quit();
  $('ver').textContent = 'v' + Platform.version;
  if (window.Modes) Modes.bindUI({ openModal, closeModal, sfx, toast, confetti, toTitle, audio, getSettings: () => settings, start: (s) => keepCampaignThen(() => startNew(null, { sim: s })) }); // replay modes: daily/weekly/random/sandbox/franchise
  function howToIfFirst() { try { if (!localStorage.getItem('pinwheel_seen_help')) { localStorage.setItem('pinwheel_seen_help', '1'); welcome(); } } catch (e) { /* ignore */ } }
  // First game: three lines, then Coach Spare teaches on the real floor. The full rules stay in How to Play.
  function welcome() {
    openModal(`<h2>Welcome to Pinwheel!</h2><p style="font-size:44px;margin:4px" aria-hidden="true">\u{1F3B3}</p>
      <p>You own an empty bowling alley. Build lanes, keep guests fed and happy, and earn stars to unlock bumper cars, laser tag and more.</p>
      <p class="muted">Coach Spare will show you the first steps right on the floor. The full rules are in How to Play (Menu).</p>
      <button id="m-ok" class="big">Let's go</button><button id="m-rules">Read the full rules</button>`, (c) => {
      c.querySelector('#m-ok').onclick = () => { sfx('ui'); closeModal(); };
      c.querySelector('#m-rules').onclick = () => { sfx('ui'); closeModal(); howToPlay(); };
    });
  }

  // ------------------------------------------------------------------ drawing helpers
  function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function label(text, x, y, color, size) { ctx.font = `bold ${size || 11}px "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = color || '#fff'; ctx.fillText(text, x, y); }

  const PIN_POS = Clay.PIN_POS, PIN_KEEP = Clay.PIN_KEEP; // pin-deck layout + the order pins fall (head pin first, corners last) live in clay.js

  function drawFloor(s, now) {
    const plot = Sim.PLOTS[s.plot];
    Clay.floor(ctx, { W, H, T, plot, ent: Sim.ENTRANCE, last: plot === Sim.PLOTS[Sim.PLOTS.length - 1] }); // clay tiles, rope, brick walls, welcome mat (clay.js)
    if (s.sit) Clay.sitFloor(ctx, Object.assign({ T, plot }, sitLook(s))); // grime, flood water, the windows (starting situations, Dec 11 2026)
    if (s.sit && Sim.sitShut(s)) { const E = Sim.ENTRANCE, cx = (E.x + E.w / 2) * T, cy = (H - 2.2) * T; Clay.tablet(ctx, cx - 70, cy - 16, 140, 30, '#2a1d4a'); label('\u{1F319} OPENS 4 PM', cx, cy + 5, '#ffd23f', 15); }
    { const E = Sim.ENTRANCE; ctx.fillStyle = 'rgba(216,207,168,.85)'; ctx.fillRect((E.x - 2) * T, plot.y1 * T, (E.w + 4) * T, (H - plot.y1) * T - 12); } // the lobby from the door to the floor
    const nx = Sim.PLOTS[s.plot + 1];
    if (nx) { // the next piece of land: dashed outline and a sign you can tap (fix 2: make expansion a visible goal)
      ctx.save(); ctx.setLineDash([10, 8]); ctx.strokeStyle = 'rgba(255,210,63,.55)'; ctx.lineWidth = 3; ctx.strokeRect(nx.x0 * T + 2, nx.y0 * T + 2, (nx.x1 - nx.x0) * T - 4, (nx.y1 - nx.y0) * T - 4); ctx.restore();
      const nxc = Sim.plotCost(s, s.plot + 1), afford = s.cash >= nxc, col = afford ? '#2f7d4f' : '#5a4570', sy = (plot.y0 + plot.y1) / 2 * T;
      for (const [a, b] of [[nx.x0, plot.x0], [plot.x1, nx.x1]]) { if (b - a < 2) continue; const sx = (a + b) / 2 * T, w = Math.min((b - a) * T - 10, 150); // a sign on each new strip of land
        Clay.tablet(ctx, sx - w / 2, sy - 46, w, 92, col); label(afford ? '\u{1F3D7}' : '\u{1F512}', sx, sy - 18, '#fff', 22); label(afford ? 'EXPAND' : 'MORE FLOOR', sx, sy + 6, '#ffe9b8', 13); label(money(nxc), sx, sy + 24, afford ? '#b9ffd2' : '#ffe9b8', 15); label(afford ? 'tap here' : 'save up', sx, sy + 39, '#ffffffb0', 10); }
    }
  }

  const BALL_COLS = ['#3b6fd4', '#d4533b', '#3bb36f', '#a35bd4'];
  // overhead score monitor: bowler, running score and a 10-frame strip (2D draws it above the lane; 3D floats it over the lane's head)
  function laneMonitor(o, x, y, w) {
      const mx = x + 2, my = y - 17, mw = w - 4, mh = 17;
      { const dl = curS && Sim.decoOnLane(curS, o.id); // league night: the monitors switch to the standings
        if (dl && (dl.kind === 'league' || dl.kind === 'tournament')) { Clay.tablet(ctx, mx, my, mw, mh, '#0b2a5a'); ctx.font = 'bold 7px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left';
          if (dl.kind === 'league' && dl.teams) { ctx.fillStyle = '#7bb4ff'; ctx.fillText('BLUE ' + dl.teams[0], mx + 4, my + 8); ctx.fillStyle = '#ff8a95'; ctx.fillText('RED ' + dl.teams[1], mx + 4, my + 15); }
          else { const st = Sim.tourneyStandings(curS); ctx.fillStyle = '#ffd23f'; ctx.fillText('1. ' + (st[0] ? st[0].name.split(' ')[0] + ' ' + st[0].total : '---'), mx + 4, my + 8); ctx.fillStyle = '#fff0d2'; ctx.fillText('2. ' + (st[1] ? st[1].name.split(' ')[0] + ' ' + st[1].total : '---'), mx + 4, my + 15); }
          return; } } let nm = 'LANE ' + (curS.objects.filter(q => q.type === 'lane').indexOf(o._src || o) + 1), sc2 = '', done = 0, cur = -1, marks = [];
      const fr = (rolls) => Bowling.scoreGame(rolls).frames;
      if (o.anim) { const rl = o.anim.rolls.slice(0, curDone(o.anim)), F = fr(rl); nm = o.anim.name; done = F.filter(f => f.score !== null).length; sc2 = String(done ? F.filter(f => f.score !== null).slice(-1)[0].score : 0); cur = Math.min(9, F.filter(f => f.complete !== false && f.rolls && f.rolls.length && (f.rolls[0] === 10 || f.rolls.length > 1)).length); marks = F.map(f => f.rolls && f.rolls[0] === 10 ? 'X' : f.rolls && f.rolls.length > 1 && f.rolls[0] + f.rolls[1] === 10 ? '/' : ''); }
      else if (o.lastScore) { nm = o.lastScore.name; sc2 = String(o.lastScore.total); done = 10; }
      Clay.tablet(ctx, mx, my, mw, mh, '#2f1d45');
      ctx.font = 'bold 7px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = o.anim || o.lastScore ? '#fff0d2' : '#8d76a8'; ctx.fillText(nm.length > 9 ? nm.slice(0, 8) + '.' : nm, mx + 5, my + 8);
      ctx.textAlign = 'right'; ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 9px "Trebuchet MS", sans-serif'; ctx.fillText(sc2, mx + mw - 5, my + 9);
      const cw = (mw - 10) / 10;
      for (let i = 0; i < 10; i++) { ctx.fillStyle = i < done ? (marks[i] === 'X' ? '#ff9f1c' : marks[i] === '/' ? '#7bd88f' : '#e8c36a') : i === done && o.anim ? '#ffffff' : '#5a4570'; ctx.fillRect(mx + 5 + i * cw, my + 12, cw - 1.5, 2.6); }
  }
  function drawLane(o, now) {
    const x = o.x * T, y = o.y * T, w = o.w * T, h = o.h * T, cx = x + w / 2, DF = 0.24;
    const info = Clay.lane(ctx, cx, y + h / 2, w, h, DF, now, o.id), rot = Sim.rotOf(o._src || o); // rot: the lane's turn (its art is drawn unturned)
    const px = x + info.sx + info.sw / 2, py0 = y + 8 + 17, ballCol = BALL_COLS[o.id % 4], hoodP = { x: x + w - 13, y: y + h - 15 }, gw = Math.max(5, w * 0.13);
    // score plate (bottom-left of the approach), then the ball-return hood
    let txt = 'LANE', col = '#b99ad0';
    if (o.anim) { const fr = Bowling.scoreGame(o.anim.rolls.slice(0, curDone(o.anim))).frames.filter(f => f.score !== null); txt = String(fr.length ? fr[fr.length - 1].score : 0); col = '#ffe08a'; }
    else if (o.lastScore) { txt = String(o.lastScore.total); col = '#ffd23f'; }
    upright(x + 17.5, y + h - 9.5, (X, Y) => { Clay.tablet(ctx, X - 12.5, Y - 5.5, 25, 11, '#4a2d5e'); label(txt, X, Y + 3.1, col, txt === 'LANE' ? 6.5 : 8.5); });
    if (!(typeof View3D !== 'undefined' && View3D.on)) { if (!rot) laneMonitor(o, x, y, w); else upright(x + w / 2, y, () => { const m = monitorSpot(o._src); laneMonitor(o, m.x, m.y, m.w); }); } // a turned lane: the monitor stands upright past its head
    Clay.hood(ctx, hoodP.x, hoodP.y, 0.7);
    // the whole throw: bowler walks up, swings, ball curves down the lane, pins scatter, sweep bar, respot, ball return
    const g = { now, key: o.id + ':0', px, py0, sx: 1.15, sy: 1.2, edge: info.sw / 2 / 1.15, cx, half: info.sw / 2, gutX: w / 2 - 5 - gw / 2, ry: y + h - 25 - BOWLER_AT[rot].up, br: 5.2, ps: 3.9, sz: 0.5, shoutSize: 10, shout: true, ballCol, before: 10, after: 10, respotTo: 10, ballP: null, vt: -1, ph: null, cel: null, hood: hoodP, bowler: null };
    if (o.anim && o.anim.plan) { // the bowling rhythm (Dec 8 2026): Sim.animLane says whose turn, which phase and how far
      const a = o.anim, n = a.rolls.length, idx = Math.min(a.idx || 0, n - 1), ph = a.ph, pt = a.pt || 0, gst = curS && curS.guests.find(q => q.id === a.guest);
      const before = Bowling.pinsStanding(a.rolls.slice(0, idx)), sm = (k) => k * k * (3 - 2 * k), seg = (lo, hi) => Math.max(0, Math.min(1, (pt - lo) / (hi - lo)));
      g.key = o.id + ':' + a.guest + ':' + idx; g.noIdleBall = true; g.hoodT = 0;
      if (ph === 'ball') {
        const tl = Clay.sliceTimeline(pt, true, false, true, false), knocked = a.rolls[idx];
        g.before = before; g.after = Math.max(0, before - knocked); g.respotTo = 10; g.ballP = tl.ballP; g.vt = tl.vt; g.ph = tl.ph;
        g.cel = knocked === 0 && before > 0 ? 'gutter' : knocked === before ? (before === 10 ? 'strike' : 'spare') : null;
      } else {
        const after = (ph === 'react' || ph === 'back' || ph === 'beat') ? 10 : before; g.before = g.after = g.respotTo = after; g.vt = -1; g.ballP = null; g.ph = null;
        if (ph === 'pick') { g.walk = 1; g.carry = pt > 0.6; g.hoodBall = !g.carry; }                                   // at the ball return: the ball pops up, they lift it
        else if (ph === 'aim') { g.walk = 1 - sm(seg(0, 0.55)); g.carry = true; if (pt > 0.55) g.ph = 0.3 * seg(0.55, 1); } // step up, pause, line up
        else if (ph === 'fetch') { const out = seg(0, 0.3), back = seg(0.55, 0.85); g.walk = sm(out) * (1 - sm(back)); g.carry = pt > 0.45; g.hoodBall = pt > 0.15 && pt <= 0.45; if (pt > 0.85) g.ph = 0.3 * seg(0.85, 1); }
        else if (ph === 'react') { g.walk = 0; const v = Math.floor(hash(a.guest * 7 + idx) * 2), r = a.res;
          g.mood = r === 'strike' ? (v ? 'cheer' : 'pump') : r === 'spare' ? (v ? 'pump' : 'cheer') : r === 'good' ? 'pump' : r === 'bad' ? (v ? 'sad' : 'slump') : 'shrug'; g.mt = pt * 0.6;
          if ((r === 'strike' || r === 'spare') && pt < 0.85) upright(cx, y + h * 0.45, (X, Y) => label(r === 'strike' ? 'STRIKE!' : 'SPARE!', X, Y - pt * 10, r === 'strike' ? '#ffd23f' : '#7bd88f', 11));
          else if (r === 'bad' && pt < 0.8) upright(cx, y + h - 46, (X, Y) => label(['Ugh!', 'Nooo!', 'Rigged!', 'Gutter...'][Math.floor(hash(a.guest + idx) * 4)], X, Y, '#ff9aa8', 9)); }
      }
      if (ph !== 'up' && ph !== 'back' && ph !== 'beat') { // on the approach: the clay bowler (walking up and back is the guest's own figure: seatAtTable)
        const gid = gst ? gst.id : a.guest, kid = gst && gst.kind === 'kid';
        g.bowler = { x: cx + BOWLER_AT[rot].dx, y: y + h - BOWLER_AT[rot].up, s: kid ? 0.25 : 0.3, shirt: gst ? `hsl(${gst.hue},62%,55%)` : '#d94f4f', pants: '#3b3f6b', skin: skin(gid), hair: ['#3a2418', '#5a341f', '#c98a2b', '#1d1d1d'][gid % 4], hat: gst && gst.kind === 'teen' ? 'cap' : gid % 5 === 0 ? 'bald' : 'tuft', capCol: '#2f5fb8', num: gid % 100, seed: gid, mood: g.mood || null, mt: g.mt || 0, view: BOWLER_AT[rot].view, dir: BOWLER_AT[rot].dir };
      }
    } else if (o.anim) { // a game from an older save: no rhythm, just the throw
      const a = o.anim, n = a.rolls.length, idx = Math.min(a.idx || 0, n - 1), tl = Clay.sliceTimeline(a.sub || 0, idx === 0, idx + 1 < n, a.fast !== false, false);
      g.before = Bowling.pinsStanding(a.rolls.slice(0, idx)); g.after = Math.max(0, g.before - a.rolls[idx]); g.ballP = tl.ballP; g.vt = tl.vt; g.ph = tl.ph;
    }
    g.put = upright; g.depth = uprightY; Clay.bowlScene(ctx, g);
    const dl = curS && Sim.decoOnLane(curS, o.id);
    if (dl) {
      const K = Sim.DECO_KINDS[dl.kind] || {};
      if (K.bumpers) for (const bx of [x + 3.5, x + w - 8.5]) { ctx.fillStyle = '#ffd23f'; rrect(bx, y + 18, 5, h - 50, 2.5); ctx.fill(); ctx.fillStyle = '#ff70a6'; for (let yy = y + 26; yy < y + h - 34; yy += 22) ctx.fillRect(bx, yy, 5, 4); } // bumper rails over the gutters
      if (dl.kind === 'theme') { const a = 0.35 + (settings.reduceMotion ? 0 : 0.2 * Math.sin(now * 4 + o.id)); ctx.strokeStyle = `rgba(157,78,221,${a})`; ctx.lineWidth = 4; ctx.strokeRect(x + 3, y + 3, w - 6, h - 6); ctx.strokeStyle = `rgba(76,201,240,${a})`; ctx.lineWidth = 2; ctx.strokeRect(x + 7, y + 7, w - 14, h - 14); }
      if (dl.kind === 'birthday') { ctx.fillStyle = 'rgba(255,112,166,.10)'; ctx.fillRect(x, y, w, h); }
      if (dl.kind === 'wedding') { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.strokeRect(x + 2, y + 2, w - 4, h - 4); }
    }
  }
  function drawBumper(o, now) {
    Clay.item(ctx, 'bumper', o.x * T, o.y * T, o.w * T, o.h * T, now, { id: o.id, n: o.users.length }); // clay arena + bumper cars (clay.js)
  }
  function drawLaser(o, now) {
    const x = o.x * T, y = o.y * T, w = o.w * T, h = o.h * T;
    Clay.item(ctx, 'laser', x, y, w, h, now, { id: o.id, n: o.users.length, fz: fzDraw(o) }); // the laser room: a side room, its door and sign (clay.js; the arena behind the door is the course, Dec 9 2026)
  }
  function drawSmall(o, now) {
    const x = o.x * T, y = o.y * T, w = o.w * T, h = o.h * T;
    // every other attraction / amenity / decor piece is a clay sprite with live moving parts (clay.js)
    const best = o.type === 'scoreboard' && curS && curS.scores && curS.scores.best[0];
    Clay.item(ctx, o.type, x, y, w, h, now, { id: o.id, n: o.users.length, text: best ? 'HI ' + best.total : '0-0-0', fz: fzDraw(o), cake: o.type === 'party' && !!curS && Sim.partyCake(curS, o) });
  }
  // what the Fun zone's clay art needs to know (Dec 9 2026): a rink event, the course's theme, the upgrade level, the day's best drive
  function fzDraw(o) {
    const s = curS; if (!s || !(o.type === 'laser' || o.type === 'rink' || o.type === 'drive' || o.type === 'pool' || o.type === 'minigolf' || o.type === 'djbooth' || o.type === 'theater')) return null;
    if (o.type === 'theater') { const src = o._src || o; let film = '', sold = false; try { const sh = Sim.showsOf(s, src), nx = sh.find(x => s.dayTime < x.end) || sh[sh.length - 1]; if (nx) { film = Sim.FILM[nx.film].title; sold = nx.sold >= nx.cap; } } catch (e) { /* */ } return { film, sold, lv: src.lv | 0, inside: s.guests.filter(g => g.show && g.target === src.id && g.state === 'using').length, reduce: !!settings.reduceMotion }; }
    const src = o._src || o, ev = s.rinkEv && s.rinkEv.id === src.id && s.time < s.rinkEv.until ? s.rinkEv.kind : null, D = s.drives && s.drives.day === s.day && s.drives.top[0];
    return { ev, theme: src.course && src.course.theme, lv: src.lv | 0, best: D ? D.yards : 0, music: src.music || 'disco', guard: o.type === 'rink' && Sim.dutyStaff(s, 'rinkguard').length > 0, dj: o.type === 'rink' && !!Sim.djNear(s, src), reduce: !!settings.reduceMotion };
  }
  function drawObject(o, now) {
    const d = DEFS[o.type];
    if (d.kind !== 'decor') { const a = Sim.accessOf(o); ctx.fillStyle = 'rgba(255,210,63,.22)'; ctx.fillRect(a.x * T, a.y * T, T, T); }
    drawTurned(o, now);
    const x = o.x * T, y = o.y * T, w = o.w * T, h = o.h * T;
    if (d.kind !== 'decor' && !o.broken && o.cond < 55) Clay.wear(ctx, x, y, w, h, (55 - o.cond) / 110);
    if (o.derelict) Clay.boarded(ctx, x, y, w, h, o.id * 17); else if (o.broken && !o.flood) Clay.broken(ctx, x, y, w, h, now);
    if (o.flood) Clay.flooded(ctx, x, y, w, h, now);
    if (o.closed) { ctx.save(); ctx.fillStyle = 'rgba(30,20,40,.45)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke(); ctx.setLineDash([]); Clay.tablet(ctx, x + w / 2 - 34, y + h / 2 - 10, 68, 20, '#a4161a'); label('CLOSED', x + w / 2, y + h / 2 + 5, '#fff', 12); ctx.restore(); }
    if (o.type === 'desk') { const away = curS.staff.find(q => q.type === 'clerk' && q.off === 'break'); if (away && !Sim.deskClerk(curS, o.id)) label('\u2615 CLERK ON BREAK ' + Sim.realSecs(away.brk.left, true), x + w / 2, y + h + 12, '#ffd23f', 10); }
    if (o.type === 'desk') { drawDeskRope(o); const n = Sim.deskLine(curS, o.id).length; if (n) Clay.badge(ctx, x + w - 4, y - 4, 10, n >= 3 ? '#b00020' : '#2a1838', String(n), '#ffd23f', 12); if (!Sim.deskClerk(curS, o.id) && curS.humanDesk && n) label('TAP TO CHECK IN', x + w / 2, y - 6, '#ffd23f', 10); }
    if (o.pins) label(o.pins + ' pins missing', x + w / 2, y + 22, '#ff9aa8', 9);
    if (o.resv) { ctx.save(); ctx.fillStyle = 'rgba(255,210,63,0.22)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); ctx.setLineDash([]); ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; const tw = Math.min(w, 58); ctx.fillRect(x + w / 2 - tw / 2, y + 2, tw, 13); ctx.fillStyle = '#2b1a00'; ctx.fillText('RESERVED', x + w / 2, y + 12); ctx.restore(); }
    { const al = (curAlerts || []).find(a => a.level === 'bad' && a.types.includes(o.type)); if (al) Clay.badge(ctx, x + w - 6, y + 6, 9, Math.floor(now * 3) % 2 ? '#ff2d55' : '#b00020', '!', '#fff', 13); }
    if (o.queue.length && o.type !== 'desk') { const a = Sim.accessOf(o); Clay.badge(ctx, a.x * T + 26, a.y * T + 8, 8, '#2a1838', String(o.queue.length), '#ffd23f', 11); }
    if (moving === o.id) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x, y, w, h); }
    if (sel && sel.kind === 'obj' && sel.id === o.id) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 + Math.sin(now * 6); ctx.strokeRect(x - 2, y - 2, w + 4, h + 4); }
    if (calm() && moving !== o.id) { const fi = fixIcon(o); if (fi) { if (fi.hot && flashOn(now)) { ctx.save(); ctx.strokeStyle = 'rgba(255,45,85,.85)'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); ctx.restore(); } drawFixFlash(ctx, x + 8, y + 8, 1, fi.icon, now, fi.hot); } }
  }
  // which flashing badge an object wears in calm play (null: nothing for a tap to fix)
  function fixIcon(o) {
    if (o.type === 'desk') return curS.humanDesk && Sim.deskLine(curS, o.id).length && !Sim.deskClerk(curS, o.id) ? { icon: '\u{1F6CE}', hot: Sim.deskLine(curS, o.id).length >= 3 } : null;
    if ((curS.decos || []).some(d => d.ask && !d.ask.done && !d.ask.missed && d.lanes[0] === o.id)) return { icon: '\u{1F382}', hot: false };
    if (!Sim.needsFix(o)) return null;
    if (curS.staff.some(q => q.type === 'handyman' && q.target === o.id)) return o.broken ? { icon: '\u23F3', hot: false } : null; // help is on the way
    return { icon: o.closed ? '\u{1F6A7}' : '\u{1F527}', hot: o.broken || o.closed };
  }
  // an item drawn turned: its art is drawn in its own unturned frame and turned about its middle (Dec 7 2026)
  function drawTurned(o, now) {
    const fn = o.type === 'lane' ? drawLane : o.type === 'bumper' ? drawBumper : o.type === 'laser' ? drawLaser : drawSmall, r = Sim.rotOf(o);
    if (!r) { fn(o, now); return; }
    const w0 = r & 1 ? o.h : o.w, h0 = r & 1 ? o.w : o.h, cx = (o.x + o.w / 2) * T, cy = (o.y + o.h / 2) * T;
    const p = Object.create(o); p.x = o.x + o.w / 2 - w0 / 2; p.y = o.y + o.h / 2 - h0 / 2; p.w = w0; p.h = h0; p._src = o;
    const keep = upQ, keepT = upT; upQ = []; upT = { cx, cy, r }; // people and words drawn by the turned art wait here and are drawn upright after (Dec 11 2026)
    try { ctx.save(); ctx.translate(cx, cy); ctx.rotate(r * Math.PI / 2); ctx.translate(-cx, -cy); try { fn(p, now); } finally { ctx.restore(); }
      for (const u of upQ) { const q = turnPt(u.x, u.y, cx, cy, r); u.f(q.x, q.y, r); }
    } finally { upQ = keep; upT = keepT; }
  }
  // Upright pieces of a turned item's art (Dec 11 2026, Andy: "putting lanes sideways makes the bowlers look weird"). The
  // lane's art is drawn in its own unturned frame and turned as a whole, which turned the bowler on his side and wrote
  // STRIKE! and the names sideways. upright(x, y, draw) takes a point of the unturned frame: on an unturned item it draws
  // at once; on a turned one it waits until the turn is undone and draws at the turned point, so people stand up and
  // words read. turnPt is the same quarter turn about the item's middle that drawTurned applies.
  let upQ = null, upT = null;
  function upright(x, y, f) { if (upQ) upQ.push({ x, y, f }); else f(x, y, 0); }
  const uprightY = (x, y) => upT ? turnPt(x, y, upT.cx, upT.cy, upT.r).y : y; // how far down the screen a point of the art ends up (what overlaps what)
  function turnPt(x, y, cx, cy, r) { const dx = x - cx, dy = y - cy; return r === 1 ? { x: cx - dy, y: cy + dx } : r === 2 ? { x: cx - dx, y: cy - dy } : r === 3 ? { x: cx + dy, y: cy - dx } : { x, y }; }
  // where the bowler stands on a lane's approach (tiles): the middle of the lane, 11 px from its foot end, at any turn
  // where the bowler stands on a lane's approach (tiles), at any turn: Sim.bowlerSpot (BOWLER_AT: art pixels from the
  // approach end and across, and which side of the bowler we see)
  const BOWLER_AT = Sim.BOWLER_AT;
  const bowlerFeet = (o) => Sim.bowlerSpot(o);
  // where a lane's overhead monitor stands (pixels, laneMonitor's x, y, w): over the head of the lane, and past the head of a
  // turned lane so it never covers the pins (2D and the 3D overlay use the same spot)
  function monitorSpot(o) {
    const r = Sim.rotOf(o), w0 = (r & 1 ? o.h : o.w) * T, hp = Sim.localPt(o, (r & 1 ? o.h : o.w) / 2, 0), hx = hp.x * T, hy = hp.y * T;
    return r === 0 ? { x: o.x * T, y: o.y * T, w: w0 } : r === 2 ? { x: hx - w0 / 2, y: hy + 19, w: w0 } : r === 1 ? { x: hx + 1, y: hy + 8.5, w: w0 } : { x: hx - 1 - w0, y: hy + 8.5, w: w0 };
  }


  let curS = null;
  function skin(id) { return ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'][Math.floor(hash(id) * 5)]; }
  function drawGuest(g, now) {
    if (g.state === 'using' && curS) { const ro = curS.objects.find(q => q.id === g.target && q.type === 'party'); if (ro) { g._px = ro.x + 0.6 + hash(g.id) * (ro.w - 1.2); g._py = ro.y + 0.8 + hash(g.id + 7) * (ro.h - 1.4) + Math.sin(now * 5 + g.id) * 0.05; } else seatAtTable(curS, g); }
    else g._px = undefined;
    if (g.state === 'using' && curS) { // a guest bowling on a lane is shown as the clay bowler on the approach instead (drawLane)
      const lo = curS.objects.find(q => q.id === g.target && q.type === 'lane' && q.anim && (q.anim.plan ? Sim.bowlerOnLane(q, g.id) : q.anim.guest === g.id));
      if (lo) { if (sel && sel.kind === 'guest' && sel.id === g.id) { const f = bowlerFeet(lo); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x * T, f.y * T - 13, 14, 0, 7); ctx.stroke(); } return; }
    }
    const ch = cheering(g), gp = guestXY(g), x = gp.x, y = gp.y - (gp.lift || 0) * T - (ch && !settings.reduceMotion ? Math.abs(Math.sin(now * 9 + g.id)) * 7 : 0);
    const bob = (g.state === 'walk' || g.state === 'leaving' || g._walkB) ? Math.sin(now * 12 + g.id) * 1.5 : 0;
    if (ch) label('\u{1F64C}', x, y - 21, '#ffe08a', 12); // celebrating (Dec 8 2026)
    if (g._five && g.state === 'using') label('\u270B', x + 7, y - 20, '#ffe08a', 11); // high five
    const sz = g.kind === 'kid' ? 0.8 : 1, jx = Clay.jit(g.id, now, 0.5), jy = Clay.jit(g.id + 3, now, 0.5);
    ctx.fillStyle = 'rgba(25,8,35,.28)'; ctx.beginPath(); ctx.ellipse(x + 1, y + 8, 7 * sz, 3, 0, 0, 7); ctx.fill();
    const bw = 12 * sz, bh = 13 * sz;
    Clay.blob(ctx, x - bw / 2 + jx, y - bh / 2 + 1 + bob + jy, bw, bh, 5.5 * sz, `hsl(${g.hue},62%,55%)`, { shadow: false, prints: false });
    if (g.kind === 'vip') { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y + bob, 10, 0, 7); ctx.stroke(); }
    else if (g.kind === 'league') { ctx.fillStyle = '#1d3557'; ctx.fillRect(x - 5 * sz, y + bob - 1, 10 * sz, 3); }
    else if (g.kind === 'teen') { ctx.fillStyle = '#2a1830'; ctx.fillRect(x - 5, y - 12 + bob, 10, 3); }
    Clay.blob(ctx, x - 4.6 * sz + jx, y - 12 * sz + bob + jy, 9.2 * sz, 9.2 * sz, 4.6 * sz, skin(g.id), { shadow: false, prints: false });
    ctx.fillStyle = '#2a1830'; ctx.fillRect(x - 2.4 * sz + jx, y - 8.4 * sz + bob + jy, 1.5, 1.8); ctx.fillRect(x + 1.2 * sz + jx, y - 8.4 * sz + bob + jy, 1.5, 1.8);
    { const P = pal(), hi = g.mood > 60, mid = g.mood > 35; ctx.fillStyle = hi ? P.good : mid ? P.warn : P.bad; const bw = settings.colorblind ? (hi ? 8 : mid ? 5 : 2) : 6; ctx.fillRect(x - bw / 2, y - 14 + bob, bw, 2); }
    if (g.hat === 'party') { ctx.fillStyle = BALLOONS[g.id % 6]; ctx.beginPath(); ctx.moveTo(x - 3.5 * sz, y - 11.5 * sz + bob); ctx.lineTo(x + 3.5 * sz, y - 11.5 * sz + bob); ctx.lineTo(x, y - 20 * sz + bob); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y - 20 * sz + bob, 1.6, 0, 7); ctx.fill(); }
    else if (g.hat === 'veil') { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(x - 5, y - 14 + bob, 10, 3); }
    if (g.marge) drawMarge(ctx, g, x, y + bob, sz);
    else if (g.crewOf) drawCrew(ctx, g, x, y + bob, sz);
    if (g.team !== undefined) { ctx.fillStyle = '#fff'; ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(g.team ? 'R' : 'B', x, y + 2 + bob); }
    if (g.group && sel && sel.kind === 'guest' && sel.id !== g.id) { const sg = curS && curS.guests.find(q => q.id === sel.id); if (sg && sg.group === g.group) { ctx.strokeStyle = `hsl(${g.hue},90%,70%)`; ctx.lineWidth = 1.5; ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.arc(x, y - 2 + bob, 10, 0, 7); ctx.stroke(); ctx.setLineDash([]); } }
    if (g.regular) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y - 2 + bob, 10, 0, 7); ctx.stroke(); label('\u2605', x, y - 18 + bob, '#ffd23f', 11); }
    if (sel && sel.kind === 'guest' && sel.id === g.id) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 2 + bob, 11, 0, 7); ctx.stroke(); }
    if (calm() && g.mood < 35 && g.delay <= 0) drawFixFlash(ctx, x + 8, y - 16 + bob, 0.7, '\u{1F620}', now, false);
  }
  // bowlers waiting their turn sit on the stools of the lane's table (Lane Table), if it has one
  const STOOLS = [[0.28, 0.2], [1.72, 0.2], [0.28, 0.82], [1.72, 0.82]];
  function seatAtTable(s, g) {
    g._px = undefined; g._lift = 0; g._walkB = false; g._five = false;
    const lo = s.objects.find(q => q.id === g.target && q.type === 'lane'), a = lo && lo.anim; if (!a || !a.players) return;
    const k = a.players.findIndex(p => p.guest === g.id); if (k < 0) return;
    if (Sim.bowlerOnLane(lo, g.id)) return; // up on the approach: drawn in the lane's art
    const r = Sim.rotOf(lo), h0 = r & 1 ? lo.w : lo.h, w0 = r & 1 ? lo.h : lo.w, lp = (lx, ly) => r ? Sim.localPt(lo, lx, ly) : { x: lo.x + lx, y: lo.y + ly };
    let seat;
    if (a.table == null) seat = lp(0.3 + (k % 4) * 0.47, h0 + 0.38); // no Lane Table: the party waits its turn in a row behind the approach
    else { const t = s.objects.find(q => q.id === a.table); if (!t) return; seat = Sim.localPt(t, STOOLS[k % 4][0], STOOLS[k % 4][1]); } // a turned table's stools turn with it (Dec 11 2026)
    g._px = seat.x; g._py = seat.y;
    const pt = a.pt || 0, good = a.res === 'strike' || a.res === 'spare';
    if (a.guest === g.id && (a.ph === 'up' || a.ph === 'back')) { // the bowler stands up and walks to the ball return, or walks back and sits
      const hood = lp(w0 - 13 / T, h0 - 15 / T + 0.15), f = a.ph === 'up' ? pt : 1 - pt, e = f * f * (3 - 2 * f);
      g._px = seat.x + (hood.x - seat.x) * e; g._py = seat.y + (hood.y - seat.y) * e; g._walkB = pt > 0.05 && pt < 0.95;
      if (a.ph === 'back' && good && pt > 0.6) g._five = true; // a high five as they get back to the seats
    } else if (a.guest !== g.id && good && (a.ph === 'react' || (a.ph === 'back' && pt < 0.7))) { // mates cheer a strike or a spare
      g._lift = Math.abs(Math.sin((typeof performance !== 'undefined' ? performance.now() / 1000 : 0) * 9 + k)) * 0.18; if (a.ph === 'back' && pt > 0.45) g._five = true;
    }
  }
  function guestXY(g) { // where a guest stands, in world pixels (a party guest wanders their room; idle guests spread out a little)
    if (g.away) return null; // gone home until their booked lane time (Dec 8 2026)
    if (g.state === 'deskwait') { const p = deskSlots.get(g.id); if (p) return { x: p.x * T, y: p.y * T }; }
    const inRoom = g._px !== undefined, still = !(g.state === 'walk' || g.state === 'leaving');
    return { x: inRoom ? g._px * T : g.x * T + (still ? (hash(g.id) - 0.5) * 12 : 0), y: inRoom ? g._py * T : g.y * T + (still ? (hash(g.id + 99) - 0.5) * 8 : 0), lift: inRoom ? g._lift || 0 : 0 };
  }
  let bubbleOK = new Set();
  function drawThought(g) {
    if (!settings.thoughts || !g.thought || !bubbleOK.has(g.id)) return;   // only the few that matter (unhappy / selected / regulars) so the floor is not a wall of text
    Clay.bubble(ctx, settings.compactBubbles ? Clarity.compactBubble(g.thought) : g.thought, g.x * T, g.y * T - 24);
  }
  function drawStaff(st, now) {
    const x = st.x * T, y = st.y * T;
    Clay.staff(ctx, x, y, st.type, { now, id: st.id, working: st.state === 'work', skin: skin(st.id) }); // clay handyman / janitor / bear mascot / guard / runner / shoe cleaner
    if (sel && sel.kind === 'staff' && sel.id === st.id) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 2, 14, 0, 7); ctx.stroke(); }
    staffBubble(st, x, y - 26, 1);
    if (st.jobs && st.jobs.length) jobChip(x - 14, y - 30, '\u{1F4CB}' + st.jobs.length, 1, false, now); // the jobs you gave him (Dec 9 2026)
    if (calm() && curS) { const r = (curS.requests || []).some(q => q.staff === st.id); if (r || (!st.off && !Sim.OFFICE[st.type] && (st.warned || (st.stress || 0) >= 55))) drawFixFlash(ctx, x + 11, y - 22, 0.9, r ? '\u{1F4C5}' : '\u{1F635}', now, !!st.warned); }
  }
  // Assigned jobs on the floor (Dec 9 2026): a small clipboard chip over a worker with his count, and over each job's spot
  // the first name of who is coming ("📋 Rex"); a job whose worker left flashes red ("📋 needs someone")
  function jobChip(x, y, text, k, hot, now) {
    k = k || 1; ctx.save(); ctx.font = `bold ${Math.round(11 * k)}px "Trebuchet MS", sans-serif`; const tw = (ctx.measureText(text).width || 30) + 10 * k, h = 16 * k;
    ctx.globalAlpha = hot && !flashOn(now) ? 0.6 : 1; ctx.fillStyle = hot ? '#d0103a' : 'rgba(102,86,240,.94)'; rrect(x - tw / 2, y - h / 2, tw, h, 7 * k); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2 * k; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 0.5); ctx.textBaseline = 'alphabetic'; ctx.restore();
  }
  function drawJobMarks(s, at, k, now) {
    const seen = {};
    for (const st of s.staff) for (const j of Sim.jobsOf(st)) { const p = Sim.jobAt(s, j); if (!p) continue; const key = Math.round(p.x) + ',' + Math.round(p.y), n = seen[key] = (seen[key] || 0) + 1, q = at(p.x * T, p.y * T - 10);
      jobChip(q.x, q.y - (n - 1) * 18 * k, '\u{1F4CB} ' + st.name.split(' ')[0] + (st.job === j.id ? ' \u{1F6B6}' : ''), k, false, now); }
    for (const j of (s.orphans || [])) { const p = Sim.jobAt(s, j); if (!p) continue; const q = at(p.x * T, p.y * T - 10); jobChip(q.x, q.y - 18 * k, '\u{1F4CB} needs someone', k, true, now); }
  }
  // shifts (Dec 7 2026): "☕ on break 8" over a worker on a break; "⚠" over one who may quit
  function staffBubble(st, x, y, k) {
    if (st.off === 'break' && st.brk) Clay.bubble(ctx, '\u2615 on break ' + Sim.realSecs(st.brk.left, true), x, y);
    else if (st.warned && !st.off) label('\u26A0 stressed', x, y + 6 * (k || 1), '#ff8fa3', 11);
  }

  // wall leaderboard: top 10 rounds of the week (above the plot, or tucked into the top corner when the plot reaches the wall)
  function lbRect(s) {
    const plot = Sim.PLOTS[s.plot], w = 214, rows = Math.max(3, Math.min(10, Sim.weekTop(s).length)), hgt = 34 + rows * 10.8, cx = (plot.x0 + plot.x1) * T / 2; // only as tall as the scores it holds
    if (plot.y0 * T >= hgt + 24) return { x: cx - w / 2, y: plot.y0 * T - hgt - 10, w, h: hgt, big: true };
    return { x: plot.x0 * T + 18, y: Math.max(18, plot.y0 * T + 4), w: 250, h: 70, big: false };
  }
  // the wall clock (Dec 12 2026): on the back wall beside the weekly leaderboard, its bottom level with the board's, so it
  // never moves as the board grows; when the floor reaches the back wall, a smaller one hangs on the strip of wall above
  // the floor. Drawn only: taps go through it to the land and the board as before.
  function clockSpot(s) {
    const P = Sim.PLOTS[s.plot], L = lbRect(s), top = P.y0 * T;
    if (L.big) { const R = 30; return { cx: L.x + L.w + 18 + R * 1.45, cy: top - 12 - R * 1.48, R, rays: true }; } // right of the board: the hint ticker sits over the top-left corner
    const space = top - 15, R = Math.max(12, Math.min(24, space / 2 - 6));
    return { cx: (P.x0 + P.x1) * T / 2 + 170, cy: 15 + space / 2 + 3, R, rays: R >= 22 };
  }
  const clockMin = (s) => 600 + Math.floor(s.dayTime * 6); // minutes since midnight: the day runs 10 AM (600) to 10 PM (1320)
  function drawWallClock(s, now, c, at) {
    const K = clockSpot(s), f = Sim.isCosmic(s) && !(s.blackout > 0) ? cosmicFrac(s) : 0;
    Clay.wallClock(c || ctx, at ? at.x : K.cx, at ? at.y : K.cy, at ? at.R : K.R, { min: clockMin(s), cosFrom: 600 + Sim.DAY_LENGTH * Sim.cosmicFrom(s) * 6, cosTo: 600 + Sim.closeAt(s) * 6, cosmic: f, now: settings.reduceMotion ? 0 : now, rays: at ? true : K.rays });
  }
  function drawLeaderboard(s) {
    const R = lbRect(s), top = Sim.weekTop(s), wk = Math.floor((s.day - 1) / 7) + 1;
    ctx.save();
    if (!R.big) ctx.globalAlpha = 0.9;
    Clay.tablet(ctx, R.x, R.y, R.w, R.h, '#2a1b40');
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 11px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★ TOP SCORES · WEEK ' + wk + ' ★', R.x + R.w / 2, R.y + 15);
    ctx.font = 'bold 9px "Trebuchet MS", sans-serif';
    if (R.big) {
      const rows = Math.max(3, Math.min(10, top.length));
      if (!top.length) { ctx.textAlign = 'center'; ctx.fillStyle = '#cdb8e8'; ctx.fillText('No games yet this week.', R.x + R.w / 2, R.y + 40); ctx.fillText('Build a lane!', R.x + R.w / 2, R.y + 52); }
      else for (let i = 0; i < rows; i++) { const r = top[i], yy = R.y + 28 + i * 10.8; ctx.textAlign = 'left'; ctx.fillStyle = i === 0 ? '#ffd23f' : i < 3 ? '#ffe9b8' : '#cdb8e8'; ctx.fillText((i + 1) + '.', R.x + 12, yy);
        ctx.fillText(r ? (r.name.length > 14 ? r.name.slice(0, 13) + '.' : r.name) : '---', R.x + 30, yy); ctx.textAlign = 'right'; ctx.fillText(r ? String(r.total) : '', R.x + R.w - 12, yy); }
    } else {
      for (let i = 0; i < 10; i++) { const r = top[i], cx2 = R.x + 10 + (i < 5 ? 0 : 124), yy = R.y + 27 + (i % 5) * 8.4; ctx.font = 'bold 7px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = i === 0 ? '#ffd23f' : '#cdb8e8';
        ctx.fillText((i + 1) + ' ' + (r ? (r.name.length > 10 ? r.name.slice(0, 9) + '.' : r.name) : '---'), cx2, yy); ctx.textAlign = 'right'; ctx.fillText(r ? String(r.total) : '', cx2 + 104, yy); }
    }
    ctx.restore();
  }
  function render(s, now, dt, withUI) {
    if (withUI && v3on()) return render3d(s, now, dt);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const vc = withUI ? cam : fitCam; ctx.save(); ctx.scale(vc.z, vc.z); ctx.translate(-vc.x, -vc.y);
    curS = s; drawFloor(s, now); drawLeaderboard(s);
    if (Sim.adClosed(s)) { const pl = Sim.PLOTS[s.plot], cx = (pl.x0 + pl.x1) * T / 2, cy = (pl.y1 - 1.6) * T; Clay.tablet(ctx, cx - 150, cy - 18, 300, 30, '#7a1f2e'); label("CLOSED: sponsor's orders", cx, cy + 2, '#ffe9b8', 14); }
    for (const l of s.litter) Clay.litter(ctx, l.x * T, l.y * T, Math.floor(l.x * 50 + l.y * 900));
    const sorted = s.objects.slice().sort((a, b) => (a.y + a.h) - (b.y + b.h));
    computeDeskSlots(s);
    for (const o of sorted) drawObject(o, now);
    drawDecos(s, now); drawMargeStand(s, now);
    if (withUI) celeLights(ctx, (x, y) => ({ x, y }), 1, now);
    for (const o of sorted) {
      if (o.ghostT > 0) { const x = o.x * T, y = o.y * T, w = o.w * T, h = o.h * T; Clay.ghost(ctx, x, y, w, h, now, o.id); label('BOO', x + w / 2, y + 12, '#fff', 11); }
      if (o.wizardT > 0) { const x = o.x * T, y = o.y * T, w = o.w * T, h = o.h * T; ctx.fillStyle = 'rgba(160,80,255,.28)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#ffe66d';
        for (let i = 0; i < 5; i++) { const sx = x + 6 + hash(i + o.id) * (w - 12), sy = y + ((settings.reduceMotion ? 0.4 : (now * 0.5 + hash(i + 9)) % 1)) * h; ctx.fillRect(sx - 1, sy - 3, 2, 6); ctx.fillRect(sx - 3, sy - 1, 6, 2); } label('WIZARD', x + w / 2, y + 12, '#f3e1ff', 10); }
    }
    { // perf: no per-person closures, and people outside the camera are not drawn (300 guests at 4x on a 60-object venue)
      const cx0 = vc.x - 64, cy0 = vc.y - 64, cx1 = vc.x + canvas.width / vc.z + 64, cy1 = vc.y + canvas.height / vc.z + 64, vis = [];
      for (const g of s.guests) { if (g.away || (g.show && g.state === 'using')) continue; /* in the movie theater: inside, watching (Dec 9 2026) */ const px = g.x * T, py = g.y * T; if (px >= cx0 && px <= cx1 && py >= cy0 && py <= cy1) vis.push(g); } // away: a booked party gone home until its lane time (Dec 8 2026)
      for (const st of s.staff) if (Sim.staffShown(st)) vis.push(st);
      vis.sort((a, b) => a.y - b.y);
      for (const p of vis) { if (p.type !== undefined) drawStaff(p, now); else drawGuest(p, now); }
    }
    if (s.pigeon) Clay.pigeon(ctx, s.pigeon.x * T, s.pigeon.y * T, now);
    if (withUI) for (const p of (s.problems || [])) drawProblemMarker(ctx, p, p.x * T, p.y * T, 1, now);
    if (withUI) drawJobMarks(s, (x, y) => ({ x, y }), 1, now);
    if (withUI) { for (const k of skits) { k.t += dt; const p = skitPos(k.kind === 'theft' ? k : { x: k.x, y: k.y, tx: k.x, ty: k.y, t: k.t, dur: k.dur }); drawSkit(ctx, k, p.x * T, p.y * T, 1.35, now); } skits = skits.filter(k => k.t < k.dur); }
    bubbleOK = Clarity.pickBubbles(s.guests, Math.round((settings.compactBubbles ? 8 : 4) * (vc.z < 0.9 ? 0.5 : 1)), sel && sel.kind === 'guest' ? sel.id : -1);
    for (const g of s.guests) drawThought(g);
    if (Sim.isCosmic(s) && !(s.blackout > 0)) cosmic2d(s, now);
    drawWallClock(s, now); // after the cosmic lights, so it glows over them
    if (Sim.couponToday(s)) { const pl = Sim.PLOTS[s.plot], cx = (pl.x0 + pl.x1) * T / 2, cy = pl.y0 * T + 26; Clay.tablet(ctx, cx - 120, cy - 14, 240, 26, '#c1121f'); label('\u{1F39F} COUPON DAY: ' + Sim.couponToday(s).pct + '% OFF', cx, cy + 4, '#ffe9b8', 14); }
    if (s.discoT > 0) { if (settings.reduceMotion) { ctx.fillStyle = 'rgba(190,90,255,.10)'; ctx.fillRect(0, 0, W * T, H * T); } else for (let i = 0; i < 7; i++) { const cx2 = (hash(i) * 0.5 + 0.5 * Math.sin(now * 0.7 + i * 1.3) * 0.5 + 0.25) * W * T, cy2 = (hash(i + 20) * 0.6 + 0.2 + 0.1 * Math.sin(now * 0.9 + i)) * H * T; const hue = (now * 90 + i * 50) % 360; ctx.fillStyle = `hsla(${hue},95%,60%,.14)`; ctx.beginPath(); ctx.arc(cx2, cy2, 110, 0, 7); ctx.fill(); ctx.fillStyle = `hsla(${hue},95%,65%,.12)`; ctx.beginPath(); ctx.arc(cx2, cy2, 55, 0, 7); ctx.fill(); } label('DISCO FEVER', W * T / 2, 60, '#ffd6ff', 20); }
    if (s.rain > 0) { ctx.strokeStyle = 'rgba(160,200,255,.45)'; ctx.lineWidth = 1; for (let i = 0; i < 60; i++) { const rx = hash(i) * W * T, ry = ((now * 380 + hash(i + 70) * 900) % (H * T)); ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 10); ctx.stroke(); } ctx.fillStyle = 'rgba(40,60,100,.12)'; ctx.fillRect(0, 0, W * T, H * T); }
    if (s.blackout > 0) { ctx.fillStyle = 'rgba(0,0,10,.72)'; ctx.fillRect(0, 0, W * T, H * T); label('POWER OUTAGE', W * T / 2, 60, '#ffd23f', 22); }
    if (!withUI) { ctx.restore(); return; }
    // ghost
    if (activeType() && !canHover) pendAtCentre();
    if (activeType() && (mouse.inside || pend)) {
      const d = Object.assign({}, DEFS[activeType()], ghostDims()), p = ghostPos();
      ctx.fillStyle = ghostOk.ok ? (settings.colorblind ? 'rgba(76,201,240,.45)' : 'rgba(61,220,151,.45)') : (settings.colorblind ? 'rgba(255,159,28,.5)' : 'rgba(255,93,115,.5)'); ctx.fillRect(p.x * T, p.y * T, d.w * T, d.h * T);
      ctx.strokeStyle = ghostOk.ok ? pal().good : pal().bad; if (!ghostOk.ok && settings.colorblind) ctx.setLineDash([6, 4]); ctx.lineWidth = 2; ctx.strokeRect(p.x * T, p.y * T, d.w * T, d.h * T); ctx.setLineDash([]);
      if (d.kind !== 'decor') { const A = Sim.accessOf({ x: p.x, y: p.y, w: d.w, h: d.h, rot: placeRot }), ax = A.x, ay = A.y; ctx.fillStyle = 'rgba(255,210,63,.4)'; ctx.fillRect(ax * T, ay * T, T, T); label('door', ax * T + T / 2, ay * T + T / 2 + 3, '#4a3300', 9); }
      { // UI lane: name + price tag (and the reason when it cannot go here) floats above the ghost so the cost is never a surprise
        const fs = Math.max(9, Math.min(18, 12 / cam.z)), txt = d.name + (moving ? ' (move: free)' : ' ' + money(Sim.costOf(sim, activeType()))) + (ghostOk.ok ? '' : ' - ' + (ghostOk.reason || 'blocked'));
        ctx.font = `bold ${fs}px "Trebuchet MS", sans-serif`; const tw = (ctx.measureText(txt).width || 60) + fs * 1.2, tx = Math.max(tw / 2 + 2, Math.min(W * T - tw / 2 - 2, (p.x + d.w / 2) * T)), ty = Math.max(fs * 2, p.y * T - fs * 0.6);
        ctx.fillStyle = 'rgba(26,18,40,.86)'; rrect(tx - tw / 2, ty - fs * 1.15, tw, fs * 1.6, fs * 0.5); ctx.fill();
        label(txt, tx, ty, ghostOk.ok ? '#fff' : (settings.colorblind ? '#ffc46b' : '#ff9aa8'), fs);
      }
    }
    // floaters + confetti
    renderPlaceBar();
    for (const f of floaters) { const L = f.life || 1.2; f.t += dt; f.y -= (f.life ? 10 : 22) * dt; ctx.globalAlpha = Math.max(0, Math.min(1, (L - f.t) / 0.5)); if (f.life) { ctx.font = 'bold 12px "Trebuchet MS", sans-serif'; const tw = (ctx.measureText(f.text).width || 60) + 12; ctx.fillStyle = 'rgba(26,18,40,.82)'; rrect(f.x - tw / 2, f.y - 12, tw, 17, 7); ctx.fill(); label(f.text, f.x, f.y, f.c, 12); } else label(f.text, f.x, f.y, f.c, 13); ctx.globalAlpha = 1; }
    floaters = floaters.filter(f => f.t < (f.life || 1.2));
    for (const q of says) { q.t += dt; ctx.globalAlpha = Math.max(0, Math.min(1, (q.dur - q.t) / 0.6)); Clay.bubble(ctx, q.text, q.x * T, q.y * T - 26); ctx.globalAlpha = 1; } says = says.filter(q => q.t < q.dur);
    for (const b of bits) { b.t += dt; b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; Clay.bit(ctx, b.x, b.y, b.c, b.t); }
    bits = bits.filter(b => b.t < 2);
    if (focusPulse) { // "look here" ring after clicking Show on an alert or advice
      focusPulse.t += dt; const a = 1 - focusPulse.t / 2.6;
      if (a > 0 && focusPulse.obj) { const o = s.objects.find(q => q.id === focusPulse.obj); if (o) { const pz = settings.reduceMotion ? 0 : (Math.sin(focusPulse.t * 9) + 1) * 3; ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3 + pz / 2; ctx.strokeRect(o.x * T - pz, o.y * T - pz, o.w * T + 2 * pz, o.h * T + 2 * pz); ctx.fillStyle = 'rgba(255,210,63,' + (0.10 + pz * 0.02) + ')'; ctx.fillRect(o.x * T, o.y * T, o.w * T, o.h * T); ctx.restore(); } } // the thing itself pulses (Dec 9 2026)
      if (a <= 0) focusPulse = null; else { const r = 22 + (settings.reduceMotion ? 6 : (focusPulse.t * 46) % 34); ctx.globalAlpha = a; ctx.strokeStyle = pal().warn; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(focusPulse.x * T, focusPulse.y * T, r, 0, 7); ctx.stroke(); ctx.strokeStyle = '#14102a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(focusPulse.x * T, focusPulse.y * T, r + 3, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ Dec 7 2026: the Front Desk card, trouble moments, land, event decorations
  let deskTake = 0, deskPick = { id: 0, lane: 0 }, deskSig = '', deskEl = null, skits = [];
  function ensureDeskCard() {
    if (deskEl) return deskEl;
    try {
      const h = document.head || document.documentElement;
      if (h && !document.getElementById('desk-css')) { const st = document.createElement('style'); st.id = 'desk-css';
        st.textContent = `#deskcard{position:absolute;left:12px;bottom:14px;z-index:25;width:min(460px,calc(100% - 20px));background:#14102af5;border:2px solid #ffd23f;border-radius:14px;padding:9px 11px;box-shadow:0 8px 22px #000a;color:#fff;font-size:13px}
#deskcard.hidden{display:none}#deskcard .dk-h{display:flex;align-items:center;gap:7px;font-weight:800;font-size:15px}#deskcard .dk-h small{font-weight:600;color:var(--muted);font-size:12px;margin-left:auto}
#deskcard .dots{display:inline-flex;gap:3px}#deskcard .dots i{display:inline-block;width:13px;height:13px;border-radius:50%;border:2px solid #fff8}#deskcard .dots i.kid{width:10px;height:10px;margin-top:3px}
#deskcard .pbar{height:6px;border-radius:4px;background:#ffffff22;margin:5px 0 6px;overflow:hidden}#deskcard .pbar i{display:block;height:100%;background:var(--good)}
#deskcard .row2{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:4px 0}#deskcard .row2>b{font-size:12px;color:var(--muted);min-width:44px}
#deskcard .chip{font-size:12px;font-weight:700;border-radius:99px;padding:3px 9px;background:#ffffff18}#deskcard .chip.no{background:#ff5d7340;color:#ffc2cb}#deskcard .chip.ok{background:#3ddc9730}
#deskcard button.ln{min-height:40px;min-width:62px;padding:4px 10px;border-radius:11px;font-weight:800;font-size:13px;line-height:1.15}#deskcard button.ln small{display:block;font-weight:600;font-size:11px;opacity:.85}
#deskcard button.ln.on{background:#ffd23f;color:#231a00;border-color:#ffd23f}#deskcard .dk-b{display:flex;gap:8px;margin-top:7px}#deskcard .dk-b button{min-height:44px;border-radius:12px;font-weight:800;flex:1}
#deskcard .dk-b button.go{background:#3ddc97;color:#08321f;flex:2}#deskcard .note{font-size:12px;color:var(--muted);margin-top:3px}
#deskcard .dk-h button.mini{margin-left:6px;min-width:44px;min-height:34px;padding:0 8px;border-radius:10px;font-size:14px}#deskcard.mini .pbar{margin:4px 0 0}
#deskcard .mrow{display:flex;align-items:center;gap:8px;margin-top:5px}#deskcard .mrow span{flex:1;font-size:12px;color:var(--muted)}#deskcard .mrow button{min-height:44px;border-radius:12px;font-weight:800;padding:4px 12px}#deskcard .mrow button.go{background:#3ddc97;color:#08321f}
@media (max-width:760px),(max-height:520px),(orientation:portrait) and (max-width:1100px){#deskcard{bottom:62px;left:8px;right:56px;width:auto;transform:none;padding:6px 8px;font-size:12px;border-radius:12px}
#deskcard .note{display:none}#deskcard .dk-h{font-size:13px}#deskcard .row2{flex-wrap:nowrap;overflow-x:auto;margin:3px 0;scrollbar-width:none}#deskcard .row2>b{min-width:36px;font-size:11px}#deskcard .chip{white-space:nowrap;font-size:11px;padding:2px 7px}
#deskcard button.ln{min-height:44px;min-width:58px;flex:0 0 auto;font-size:12px}#deskcard .dk-b{margin-top:4px}#deskcard .dk-b button{min-height:44px;font-size:12px;padding:2px 6px}}
@media (max-height:520px) and (min-width:600px){#deskcard{left:auto;right:58px;width:min(430px,56%);bottom:8px}#deskcard .row2.shoes{display:none}}
@media (max-width:760px),(max-height:520px),(orientation:portrait) and (max-width:1100px){body.desk-up #tutorial{bottom:auto!important;top:6.2rem!important}}
@media (max-height:520px) and (min-width:600px){#tutorial{right:auto!important;width:min(18rem,36%)!important;bottom:4rem!important}body.desk-up #tutorial{top:4.4rem!important;bottom:auto!important}#tutorial .tut-x{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}}
@media (max-width:760px),(orientation:portrait) and (max-width:1100px){#tutorial .tut-x{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}body.desk-up #tutorial{padding:.45rem .7rem}body.desk-up #tutorial .tut-x{-webkit-line-clamp:2}}
#toasts .toast .show{margin-left:8px;padding:1px 9px;border-radius:9px;font-weight:800;font-size:12px;pointer-events:auto}#toasts .toast.trouble{border-color:var(--bad);pointer-events:auto}
.goal.trouble{border-color:var(--bad)!important}.goal.trouble .req span{font-size:12px}.goal .mini{padding:0 7px;font-size:11px;min-height:22px}`;
        h.appendChild(st); }
    } catch (e) { /* styling is optional */ }
    deskEl = document.createElement('div'); deskEl.id = 'deskcard'; deskEl.className = 'hidden'; if (deskEl.setAttribute) { deskEl.setAttribute('role', 'dialog'); deskEl.setAttribute('aria-label', 'Front Desk check-in'); }
    const stg = $('stage'); if (stg && stg.appendChild) stg.appendChild(deskEl);
    if (deskEl.addEventListener) deskEl.addEventListener('click', (ev) => {
      const b = ev.target && ev.target.closest ? ev.target.closest('button') : null; if (!b || !sim) return;
      const e = deskShown(); if (!e) return;
      if (b.dataset.lane !== undefined) { deskPick = { id: e.id, lane: +b.dataset.lane }; deskSig = ''; sfx('ui'); refreshDeskCard(true); return; }
      if (b.dataset.dk === 'in') { const r = Sim.checkIn(sim, e.id, { lane: deskPick.id === e.id ? deskPick.lane : undefined }); sfx(r.ok ? 'cash' : 'bad'); if (r.ok) { const o = sim.objects.find(q => q.id === r.lanes[0]); say('\u{1F6CE} Checked in' + (o ? ': lane ' + Sim.laneNo(sim, o) : ': no lane, they will look around') + (r.paid ? ', paid ' + money(r.paid) : '') + (r.swapped ? '. ' + r.swapped + ' got the nearest shoe size.' : '.')); } else if (r.reason) say(r.reason); deskTake = 0; deskSig = ''; refreshDeskCard(true); refreshAll(true); }
      else if (b.dataset.dk === 'away') { Sim.checkIn(sim, e.id, { away: true }); sfx('bad'); say('Turned the party away.'); deskTake = 0; deskSig = ''; refreshDeskCard(true); }
      else if (b.dataset.dk === 'later') { deskTake = 0; deskHide = e.id; deskSig = ''; refreshDeskCard(true); }
      else if (b.dataset.dk === 'mini') { deskMini = !deskMini; deskSig = ''; sfx('ui'); refreshDeskCard(true); }
    });
    return deskEl;
  }
  // body.desk-up moves the tour card out of the check-in card's way on phones. Only touch the class when it changes:
  // ui.js re-fits the canvas on every body class mutation (which clears it), even a no-op add
  let deskUpNow = false; function deskUp(on) { if (on === deskUpNow || !document.body || !document.body.classList) return; deskUpNow = on; document.body.classList.toggle('desk-up', on); }
  let deskHide = 0, deskMini = false; // the check-in card folds to one line (Andy, Dec 7 2026: cards must leave the floor visible)
  function deskShown() {
    if (!sim || mode !== 'play' || !sim.humanDesk) return null;
    const Q = (sim.desk && sim.desk.q) || [];
    if (deskTake) { const e = Q.find(x => x.id === deskTake && x.state === 'wait'); if (e) return e; deskTake = 0; }
    const h = Sim.deskHead(sim, false); return h && h.id !== deskHide ? h : null;
  }
  function refreshDeskCard(force) {
    const el = ensureDeskCard(), e = deskShown();
    if (!e || modalOpen || tool || moving || calm()) { if (!el.classList.contains('hidden')) el.classList.add('hidden'); deskSig = ''; deskUp(false); return; }
    deskUp(true);
    const inf = Sim.deskInfo(sim, e);
    if (deskPick.id !== e.id) deskPick = { id: e.id, lane: inf.suggest };
    if (deskPick.lane && !inf.lanes.some(l => l.id === deskPick.lane)) deskPick.lane = inf.suggest;
    const left = Math.max(0, inf.patience - inf.waited), frac = left / inf.patience;
    const sig = [deskMini, e.id, deskPick.lane, inf.lanes.map(l => l.id + (l.free ? 'f' : 'b') + Math.round(l.wait / 15)).join(','), inf.short.length, inf.size, !!inf.by, Math.floor(left / 10)].join('|');
    const bar = el.querySelector && el.querySelector('.pbar i');
    if (!force && sig === deskSig && bar) { bar.style.width = Math.round(frac * 100) + '%'; bar.style.background = frac < 0.35 ? 'var(--bad)' : frac < 0.6 ? 'var(--accent)' : 'var(--good)'; return; }
    deskSig = sig;
    const L = Sim.deskLine(sim, e.desk).length, ck = Sim.deskClerk(sim, e.desk), lanePick = inf.lanes.find(l => l.id === deskPick.lane);
    const dots = inf.kinds.map(k => `<i class="${k === 'kid' ? 'kid' : ''}" style="background:hsl(${inf.hue},62%,55%)"></i>`).join('');
    const shoes = !inf.shoesOn ? '<span class="chip">Own shoes (no Front Desk)</span>' : inf.shoes.map(x => `<span class="chip ${x.have >= x.need ? 'ok' : 'no'}">${x.label} x${x.need} ${x.have >= x.need ? '✓' : '✗ ' + x.have + ' left'}</span>`).join('');
    const lanes = inf.booked ? '<span class="chip ok">Booked: their reserved lanes are ready</span>' : inf.lanes.filter((l, i) => i < 4 || l.id === deskPick.lane).map((l, i) => `<button class="ln ${l.id === deskPick.lane ? 'on' : ''}" data-lane="${l.id}" title="${l.free ? 'Free now' : l.at === null ? 'Booked up tonight' : 'Free at ' + l.atText}${', condition ' + l.cond + '%'}" ${l.at === null && l.wait >= 999 ? 'disabled' : ''}>Lane ${l.n}${i === 0 ? ' ★' : ''}<small>${l.free ? 'free now' : l.atText || '~' + l.wait + ' s'}</small></button>`).join('') + `<button class="ln ${deskPick.lane === 0 ? 'on' : ''}" data-lane="0" title="No lane: they play the arcade and eat">No lane<small>look around</small></button>`;
    const total = inf.booked ? 0 : lanePick ? sim.objects.find(o => o.id === lanePick.id).price * inf.size : 0;
    el.classList.toggle('mini', deskMini);
    if (deskMini) { el.innerHTML = `<div class="dk-h">\u{1F6CE} ${inf.booked ? 'Booked group' : 'Party of ' + inf.size} <span class="dots">${dots}</span><small>${L > 1 ? '+' + (L - 1) + ' · ' : ''}${Math.round(left)} s</small><button class="mini" data-dk="mini" title="Show the whole check-in card" aria-label="Show the whole check-in card">\u25B4</button></div><div class="pbar"><i style="width:${Math.round(frac * 100)}%;background:${frac < 0.35 ? 'var(--bad)' : frac < 0.6 ? 'var(--accent)' : 'var(--good)'}"></i></div><div class="mrow"><span>${inf.booked ? 'Reserved lanes ready' : lanePick ? 'Lane ' + lanePick.n + (lanePick.free ? ', free now' : ', ' + (lanePick.atText || '~' + lanePick.wait + ' s')) : 'No lane'}${inf.short.length ? ', nearest shoes' : ''}</span><button data-dk="later">Later</button><button class="go" data-dk="in">Check in${total ? ' ' + money(total) : ''}</button></div>`; el.classList.remove('hidden'); return; }
    el.innerHTML = `<div class="dk-h">\u{1F6CE} ${inf.booked ? 'Booked group' : 'Party of ' + inf.size} <span class="dots">${dots}</span><small>${inf.want ? inf.want + ' · ' : ''}${L > 1 ? '+' + (L - 1) + ' waiting · ' : ''}${Math.round(left)} s patience</small><button class="mini" data-dk="mini" title="Fold the card to one line" aria-label="Fold the check-in card">\u25BE</button></div>
      <div class="pbar"><i style="width:${Math.round(frac * 100)}%;background:${frac < 0.35 ? 'var(--bad)' : frac < 0.6 ? 'var(--accent)' : 'var(--good)'}"></i></div>
      <div class="row2 shoes"><b>Shoes</b>${shoes}</div>
      <div class="row2"><b>Lane</b>${lanes}</div>
      ${inf.short.length ? '<div class="note">Out of a size: Check in gives them the nearest size (a bit unhappy), or turn them away.</div>' : ''}
      ${ck ? `<div class="note">${ck.name} the clerk is on it. Your tap takes over.</div>` : (sim.stats.checkins || 0) < 3 ? '<div class="note">Coach Spare: the ★ lane is the best free one. Tap Check in: shoes, lane and payment in one go.</div>' : ''}
      <div class="dk-b"><button data-dk="away" title="Send them home">Turn away</button><button data-dk="later" title="Hide this card (they keep waiting)">Later</button><button class="go" data-dk="in">Check in${total ? ' ' + money(total) : ''}${inf.short.length ? ' (nearest shoes)' : ''}</button></div>`;
    el.classList.remove('hidden');
  }
  function landModal() {
    const nx = Sim.PLOTS[sim.plot + 1]; if (!nx) return; const P = Sim.PLOTS[sim.plot], add = (nx.x1 - nx.x0) * (nx.y1 - nx.y0) - (P.x1 - P.x0) * (P.y1 - P.y0);
    openModal(`<h2>\u{1F3D7} More floor</h2><p>Buy land size ${sim.plot + 2} for <b>${money(nx.cost)}</b>: ${add} more tiles to build on, and room for ${Sim.GUEST_CAP[sim.plot + 1] - Sim.GUEST_CAP[sim.plot]} more guests at once.</p><p class="muted">You have ${money(sim.cash)}.</p><div class="btns"><button id="lm-buy" ${sim.cash < nx.cost ? 'disabled' : ''}>Buy ${money(nx.cost)}</button><button id="lm-no">Not now</button></div>`, (c) => {
      c.querySelector('#lm-buy').onclick = () => { const r = Sim.buyPlot(sim); closeModal(); if (r.ok) { sfx('star'); say('Land expanded! New floor to build on.'); confetti(); } else { sfx('bad'); say(r.reason || 'Not enough cash.'); } };
      c.querySelector('#lm-no').onclick = () => closeModal(); });
  }
  // Marge (Dec 7 2026): sunglasses, a big handbag, and a new disguise each time she is banned
  function drawMarge(c, g, x, y, sz) {
    const lk = (g.look || 0) % 5;
    c.fillStyle = '#111'; c.fillRect(x - 4 * sz, y - 9.6 * sz, 3.4 * sz, 2.2 * sz); c.fillRect(x + 0.6 * sz, y - 9.6 * sz, 3.4 * sz, 2.2 * sz); c.fillRect(x - 1 * sz, y - 9 * sz, 2 * sz, 0.8 * sz); // sunglasses
    if (lk === 1) { c.fillStyle = '#e9c46a'; c.beginPath(); c.arc(x, y - 13 * sz, 5.4 * sz, Math.PI, 0); c.fill(); c.fillStyle = '#fff'; for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(x + i * 1.8 * sz, y - 4 * sz, 0.9 * sz, 0, 7); c.fill(); } } // wig and pearls
    else if (lk === 2) { c.fillStyle = '#3b2314'; c.fillRect(x - 3 * sz, y - 6.6 * sz, 6 * sz, 1.4 * sz); } // fake moustache
    else if (lk === 3) { c.fillStyle = '#2a9d8f'; c.fillRect(x - 5.5 * sz, y - 13 * sz, 11 * sz, 2 * sz); } // tennis visor
    else if (lk === 4) { c.fillStyle = '#8d6e48'; c.fillRect(x - 6.5 * sz, y - 4 * sz, 13 * sz, 9 * sz); } // trench coat
    c.fillStyle = '#7b2cbf'; c.strokeStyle = '#2a1838'; c.lineWidth = 1; c.beginPath(); c.roundRect ? c.roundRect(x + 4.5 * sz, y - 1 * sz, 7 * sz, 6 * sz, 1.5 * sz) : c.rect(x + 4.5 * sz, y - 1 * sz, 7 * sz, 6 * sz); c.fill(); c.stroke(); // the handbag
    c.beginPath(); c.arc(x + 8 * sz, y - 1 * sz, 2.4 * sz, Math.PI, 0); c.stroke();
    c.font = 'bold 6px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = '#2a1838'; c.lineWidth = 2; c.strokeText('MARGE', x, y + 13 * sz); c.fillText('MARGE', x, y + 13 * sz);
  }
  // Data > Balls: "Marge's empire", with a timeline of her stages, her crew and their catch counts, the Report button and
  // the Pro Shop (Dec 7 2026)
  function margePanel(S) {
    const M = S.marge || { stolen: 0, caught: 0, visits: 0 }, E = Sim.EMPIRE, st = M.stage || 0, P = S.proshop || { stock: 0, sold: 0 };
    let h = `<h3 style="margin:12px 0 4px">\u{1F45C} Marge's empire</h3><p><b>Balls Marge has stolen: ${M.stolen || 0}</b> (visits ${M.visits || 0}, caught ${M.caught || 0} time${M.caught === 1 ? '' : 's'}${M.earned ? ', she has taken ' + money(Math.round(M.earned)) + ' of your takings' : ''}).</p>`;
    h += '<div class="mtl" style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0">' + [0, 1, 2, 3].map(i => { const lg = (M.log || []).find(l => l.stage === i && !l.report && !l.hire), on = i <= st;
      return `<div style="flex:1;min-width:92px;padding:6px;border-radius:10px;border:2px solid ${on ? '#ffd23f' : '#5a4570'};opacity:${on ? 1 : 0.55}"><b>${['\u{1F45C} Handbag', '\u{1F697} The car', '\u{1F69A} Food truck', '\u{1F3EC} The shop'][i]}</b><br><small>${i ? (lg ? 'Day ' + lg.day : 'at ' + (E.at[i - 1] + (M.delay || 0)) + ' balls') : 'from day 3'}${i ? ' · bite ' + Math.round(E.cut.shop[i] * 100) + '%' : ''}</small></div>`; }).join('') + '</div>';
    if (M.crew && M.crew.length || M.formerCrew) h += '<p><b>Her crew:</b> ' + (M.crew || []).map(c => `${c.name} the ${c.rel} (${c.look}): ${c.stolen} stolen, caught ${c.caught}`).join('; ') + ((M.formerCrew || []).length ? '. <span class="muted">Quit after getting caught: ' + M.formerCrew.map(c => c.name).join(', ') + '.</span>' : '') + '</p>';
    if (st) h += `<p>${Sim.margeShut(S) ? 'Shut by the council until day ' + M.shutUntil + '.' : 'Open for business.'} Her bite now: ${Math.round(Sim.margeCut(S, 'shop') * 100)}% of shop and shoe takings${Sim.margeCut(S, 'food') ? ', ' + Math.round(Sim.margeCut(S, 'food') * 100) + '% of food' : ''}. <button data-marge="report" ${Sim.margeShut(S) ? 'disabled' : ''}>Report her (${money(E.reportCost)}, shut ${E.reportDays} days)</button></p>`;
    h += `<p class="muted">Catching her or her crew (Security, Cameras) slows her down; Ball Lockers keep her to one ball. A stocked Pro Shop priced at or under $${Sim.DEFS.proshop.price} wins customers back.</p>`;
    if (Sim.count(S, 'proshop')) h += `<p>\u{1F3EA} <b>Pro Shop:</b> ${P.stock}/${Sim.PROSHOP.cap} on the shelves, ${P.sold} sold${P.robbed ? ', ' + P.robbed + ' taken by Marge' : ''}. ${S.staff.some(q => q.type === 'clerk' || q.type === 'server') ? '' : '<b>Needs a Desk Clerk or a Server to mind it.</b> '}Winning back ${Math.round(Sim.proPull(S) * 100)}% of her customers. <button data-pro="10">+10 stock ${money(Sim.PROSHOP.item * 10)}</button></p>`;
    return h;
  }
  // Marge's crew: a look each (hoodie, tracksuit, fanny pack...) and a first-name tag
  function drawCrew(c, g, x, y, sz) {
    const lk = g.crewLook || '';
    if (lk === 'hoodie') { c.fillStyle = '#2f3e46'; c.beginPath(); c.arc(x, y - 11 * sz, 5.6 * sz, Math.PI, 0); c.fill(); }
    else if (lk === 'tracksuit') { c.fillStyle = '#fff'; c.fillRect(x - 5 * sz, y - 4 * sz, 1.4 * sz, 9 * sz); c.fillRect(x + 3.6 * sz, y - 4 * sz, 1.4 * sz, 9 * sz); }
    else if (lk === 'fanny pack') { c.fillStyle = '#ff9f1c'; c.fillRect(x - 5 * sz, y + 1 * sz, 10 * sz, 3 * sz); }
    else if (lk === 'roller skates') { c.fillStyle = '#ff70a6'; c.fillRect(x - 5 * sz, y + 5 * sz, 4 * sz, 2.4 * sz); c.fillRect(x + 1 * sz, y + 5 * sz, 4 * sz, 2.4 * sz); }
    else if (lk === 'tennis visor') { c.fillStyle = '#2a9d8f'; c.fillRect(x - 5.5 * sz, y - 13 * sz, 11 * sz, 2 * sz); }
    else { c.fillStyle = '#111'; c.fillRect(x - 4 * sz, y - 9.6 * sz, 8 * sz, 2.2 * sz); }
    const nm = (g.name || '').split(' ').pop().toUpperCase();
    c.font = 'bold 6px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffd23f'; c.strokeStyle = '#2a1838'; c.lineWidth = 2; c.strokeText(nm, x, y + 13 * sz); c.fillText(nm, x, y + 13 * sz);
  }
  // Marge's empire outside the door (Dec 7 2026): her car with the trunk open, then a food truck, then a whole shop
  function drawMargeStand(s, now) {
    const M = s.marge; if (!M || !M.stage) return; const sp = Sim.EMPIRE.spot[M.stage], x = sp.x * T, y = sp.y * T, w = sp.w * T, h = sp.h * T, shut = Sim.margeShut(s);
    ctx.save();
    if (M.stage === 1) { // a little purple hatchback, trunk up, balls in the boot
      Clay.blob(ctx, x, y + h * 0.25, w, h * 0.6, 8, '#7b2cbf', { prints: false }); Clay.blob(ctx, x + w * 0.2, y, w * 0.5, h * 0.45, 6, '#9d4edd', { prints: false });
      ctx.fillStyle = '#222'; for (const fx of [0.2, 0.8]) { ctx.beginPath(); ctx.arc(x + w * fx, y + h * 0.88, 5, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#5a189a'; ctx.fillRect(x + w * 0.78, y - 6, w * 0.24, 8);
      BALL_COLS.forEach((c2, i) => { ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x + w * 0.84 + (i % 2) * 7, y + h * 0.42 - Math.floor(i / 2) * 6, 3.6, 0, 7); ctx.fill(); });
    } else if (M.stage === 2) { // the food truck: a big box with a serving hatch, an awning and a pretzel on the roof
      Clay.blob(ctx, x, y, w, h * 0.85, 8, '#ff9f1c', { prints: false }); ctx.fillStyle = '#2a1838'; ctx.fillRect(x + w * 0.15, y + h * 0.2, w * 0.55, h * 0.32);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#e63946'; ctx.fillRect(x + w * 0.15 + i * w * 0.55 / 6, y + h * 0.12, w * 0.55 / 6, 5); }
      ctx.fillStyle = '#222'; for (const fx of [0.18, 0.82]) { ctx.beginPath(); ctx.arc(x + w * fx, y + h * 0.9, 5.5, 0, 7); ctx.fill(); }
      ctx.strokeStyle = '#c68b59'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + w * 0.85, y - 4, 5, 0, 7); ctx.stroke();
    } else { // the shop next door: a storefront with a striped awning and a "SURPLUS" window full of suspiciously familiar balls
      Clay.blob(ctx, x, y, w, h, 10, '#6d597a', { prints: false }); ctx.fillStyle = '#cfe8ef'; ctx.fillRect(x + w * 0.08, y + h * 0.35, w * 0.55, h * 0.45); ctx.fillStyle = '#3d405b'; ctx.fillRect(x + w * 0.72, y + h * 0.35, w * 0.18, h * 0.6);
      for (let i = 0; i < 10; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#7b2cbf'; ctx.fillRect(x + i * w / 10, y + h * 0.18, w / 10, 8); }
      for (let i = 0; i < 8; i++) { ctx.fillStyle = BALL_COLS[i % 4]; ctx.beginPath(); ctx.arc(x + w * 0.13 + i * w * 0.065, y + h * 0.7, 4, 0, 7); ctx.fill(); }
      if (Sim.margeCouponDay(s)) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(x + w * 0.1, y + h * 0.4, w * 0.4, 10); ctx.fillStyle = '#2a1838'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('COUPON DAY!', x + w * 0.12, y + h * 0.4 + 8); }
    }
    label(Sim.EMPIRE.names[M.stage].toUpperCase(), x + w / 2, y - 8, '#ffd23f', M.stage === 3 ? 12 : 10);
    // Marge (and her crew) minding the stand
    const staff = 1 + Math.min((M.crew || []).length, 3);
    for (let i = 0; i < staff; i++) { const px = x + w * (0.2 + 0.2 * i), py = y + h + 4 + Math.sin(now * 3 + i) * 1.2; Clay.blob(ctx, px - 5, py - 6, 10, 11, 5, i ? `hsl(${(M.crew[i - 1] || {}).hue || 0},62%,55%)` : '#c77dff', { prints: false, shadow: false }); Clay.blob(ctx, px - 4, py - 15, 8, 8, 4, '#f1c27d', { prints: false, shadow: false }); if (!i) { ctx.fillStyle = '#111'; ctx.fillRect(px - 3.5, py - 12.5, 7, 2); ctx.fillStyle = '#7b2cbf'; ctx.fillRect(px + 4, py - 3, 6, 5); } }
    if (shut) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 6; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(x - 4, y + h / 2); ctx.lineTo(x + w + 4, y + h / 2); ctx.stroke(); ctx.setLineDash([]); label('SHUT BY THE COUNCIL', x + w / 2, y + h / 2 + 4, '#fff', 10); }
    ctx.restore();
  }
  // ------------------------------------------------------------------ Dec 7 2026: the weekly staff calendar and guest problems that wait
  function ensureCalCss() {
    try {
      const h = document.head || document.documentElement; if (!h || document.getElementById('cal-css')) return;
      const st = document.createElement('style'); st.id = 'cal-css';
      st.textContent = `#modal.wide{padding:6px}#modalcard.wide{width:min(64rem,99vw);padding:.9rem 1rem 1rem;text-align:left}
#modalcard .cal-sub{font-size:13px;color:var(--muted);margin:.1rem 0 .5rem}#modalcard .cal-tools{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
#modalcard .cal-tools button,#modalcard .cal-ask button{min-height:44px;padding:4px 12px;border-radius:12px;font-weight:800;font-size:13px}#modalcard .cal-tools button.on{background:#ffd23f;color:#231a00}
#modalcard .cal-ask{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:6px 8px;margin:4px 0;border-radius:12px;background:#ffffff12;font-size:13px}#modalcard .cal-ask .q{flex:1 1 220px}#modalcard .cal-ask .yes{background:#3ddc97;color:#08321f}#modalcard .cal-ask small{color:var(--muted)}
#modalcard .cal button,#modalcard .cal-tools button,#modalcard .cal-ask button{margin:0;width:auto;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}#modalcard .cal button{width:100%}
#modalcard .cal .nm{display:block;text-align:left}#modalcard .cal-tools button{min-width:44px}#modalcard .cal-ask button{min-width:60px}#modalcard .cal-tools button[data-cal=close]{background:#3ddc97;color:#08321f;padding:4px 18px}
#modalcard .prob .ch{display:block!important;width:100%!important;margin:6px 0!important}#modalcard .prob .foot button{margin:0;width:auto}
#modalcard .cal-wrap{overflow-x:auto;margin-top:4px;-webkit-overflow-scrolling:touch}
#modalcard .cal{display:grid;grid-template-columns:minmax(50px,128px) repeat(7,minmax(44px,1fr));gap:2px;min-width:0}
#modalcard .cal .dh{font-size:11px;font-weight:800;text-align:center;padding:3px 0;border-radius:8px;color:var(--muted)}#modalcard .cal .dh.today{background:#ffd23f;color:#231a00}
#modalcard .cal .post{grid-column:1/-1;font-size:12px;font-weight:800;margin-top:6px;display:flex;gap:6px;align-items:center}#modalcard .cal .post i{font-style:normal;font-weight:600;color:var(--muted)}
#modalcard .cal .nm{min-height:44px;font-size:11px;line-height:1.15;text-align:left;padding:3px 5px;border-radius:10px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#modalcard .cal .nm.pick{outline:3px solid #ffd23f}
#modalcard .cal .nm small{display:block;color:var(--muted);font-weight:600}#modalcard .cal .nm .sb{display:block;height:4px;border-radius:3px;background:#ffffff22;margin-top:2px}#modalcard .cal .nm .sb i{display:block;height:100%;border-radius:3px}
#modalcard .cal .day{display:flex;flex-direction:column;gap:2px}#modalcard .cal .c{min-height:44px;min-width:44px;padding:0;border-radius:9px;font-size:15px;line-height:1;background:#ffffff10;border:2px solid transparent;color:#fff;position:relative}
#modalcard .cal .c.on{background:var(--pc,#3a86ff);box-shadow:inset 0 -3px 0 #0004}#modalcard .cal .c.now{border-color:#ffd23f;box-shadow:0 0 0 2px #ffd23f88}#modalcard .cal .c.past{opacity:.38}
#modalcard .cal .c.once{border-style:dashed;border-color:#fff9}#modalcard .cal .c.sick{background:#7d1d2e}#modalcard .cal .c.call{background:#b5651d}#modalcard .cal .c .pin{position:absolute;right:3px;top:2px;width:6px;height:6px;border-radius:50%;background:#ffd23f}
#modalcard .cal .hole{display:flex;flex-direction:column;gap:2px}#modalcard .cal .hole b{font-size:10px;text-align:center;border-radius:6px;padding:2px 0;background:#3ddc9726;color:#bff5dc}#modalcard .cal .hole b.no{background:#ff5d73;color:#fff}
#modalcard .cal .hl{font-size:11px;color:var(--muted);align-self:center}#modalcard .cal-key{display:flex;flex-wrap:wrap;gap:10px;font-size:11px;color:var(--muted);margin-top:8px}
#modalcard .prob .ch{display:block;width:100%;text-align:left;min-height:52px;margin:6px 0;padding:8px 12px;border-radius:14px;font-weight:800;font-size:15px}#modalcard .prob .ch small{display:block;font-weight:600;font-size:12px;opacity:.85;margin-top:2px}
#modalcard .prob .ch:disabled{opacity:.45}#modalcard .prob .pbar{height:8px;border-radius:5px;background:#ffffff22;overflow:hidden;margin:6px 0 4px}#modalcard .prob .pbar i{display:block;height:100%}
#modalcard .prob .worse{color:#ffb3c0;font-weight:700}#modalcard .prob .foot{display:flex;gap:8px;margin-top:6px}#modalcard .prob .foot button{flex:1;min-height:44px;border-radius:12px}
.goal.waiting{border-color:#ffd23f!important}.goal.waiting .req{align-items:center}.goal.waiting .mini{min-height:36px;padding:0 10px;font-weight:800}@media (max-width:760px),(orientation:portrait) and (max-width:1100px){.goal.waiting .mini{min-height:44px}}
#toasts .toast .show.handle{background:#ffd23f;color:#231a00}
@media (max-width:520px){#modalcard.wide{padding:.6rem .25rem .8rem;border-radius:1.1rem}#modalcard.wide h2{font-size:1.25rem}#modalcard .cal{grid-template-columns:52px repeat(7,minmax(42px,1fr));gap:1px}#modalcard .cal .nm small,#modalcard .cal .hl{font-size:9px}#modalcard .cal .nm{padding:2px 3px;font-size:10px}#modalcard .cal .dh{font-size:10px}#modalcard .cal-tools button{padding:4px 8px;font-size:12px}#modalcard .cal-sub{font-size:12px}}`;
      h.appendChild(st);
    } catch (e) { /* styling is optional */ }
  }
  // ---- Dec 8 2026: styles for the say() note, the Coach cards (next / on fire), Your list, the lane timeline, the holes,
  // the sorted closing report and the celebration banner. Injected once (works with any index.html).
  function ensureDec8Css() {
    try {
      const h = document.head || document.documentElement; if (!h || document.getElementById('dec8-css')) return;
      const st = document.createElement('style'); st.id = 'dec8-css';
      st.textContent = `#saynote{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:220;max-width:min(32rem,92vw);background:#14102af7;color:#fff;border:2px solid #3ddc97;border-radius:14px;padding:8px 14px;font-weight:800;font-size:15px;line-height:1.3;box-shadow:0 6px 18px #000a;pointer-events:none;text-align:center;transition:opacity .3s}
#saynote.no{border-color:#ffb703}#saynote.gone{opacity:0}
#advisor .adv-card.next .pill,#advisor .adv-card.fire .pill{white-space:nowrap;text-transform:none;letter-spacing:0;font-size:11px}#advisor .adv-card.next .pill{background:#7b6cff;color:#fff}#advisor .adv-card.fire .pill{background:#ff5d2d;color:#fff}
#stage #advisor .adv-card.next{box-shadow:inset 0 .12rem 0 rgba(255,255,255,.2),0 .18rem 0 var(--edge),0 0 0 .14rem #7b6cff,0 .5rem .9rem var(--shadow)}
#stage #advisor .adv-card.fire{background:linear-gradient(135deg,rgba(110,22,18,.96),rgba(40,24,48,.96) 70%);box-shadow:inset 0 .12rem 0 rgba(255,255,255,.2),0 .18rem 0 var(--edge),0 0 0 .2rem #ff5d2d,0 0 1rem rgba(255,93,45,.55),0 .5rem .9rem var(--shadow)}
#stage #advisor .adv-card.small{padding:.4rem .6rem}@media (max-height:520px){#stage #advisor .adv-card.small{display:none}}
#advisor .adv-b button{min-height:40px;min-width:40px}#advisor .adv-b button.plan{background:#2b2350;border-color:#7b6cff;color:#fff}#advisor .adv-b button.hand{background:#123c33;border-color:#3ddc97;color:#fff}
#advisor .adv-tick{align-self:flex-start;max-width:100%;font-size:12px;color:#e6defa;background:#14102acc;border-radius:10px;padding:3px 9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
#advisor .adv-mini.fire{border-color:#ff5d2d;background:#4a1210f2}#advisor .adv-mini.next{border-color:#7b6cff}
@media (max-width:760px),(max-height:520px),(orientation:portrait) and (max-width:1100px){#advisor .adv-b button{min-height:44px}}
#todobox{background:#241638;border:2px solid #7b6cff;border-radius:12px;padding:6px 8px;margin-bottom:6px}#todobox.hidden{display:none}#todobox h3{display:flex;align-items:center;gap:6px;margin:0 0 4px;font-size:14px}#todobox h3 em{margin-left:auto;font-style:normal;background:#7b6cff;border-radius:9px;padding:0 7px;font-size:12px}
#todobox .todo{display:flex;gap:4px;margin:3px 0}#todobox .tdo{flex:1;text-align:left;min-height:44px;font-size:13px;line-height:1.25;padding:4px 8px;border-radius:10px}#todobox .tdo small{display:block;color:#bff5dc;font-weight:800}#todobox .tdel{min-width:44px;min-height:44px;border-radius:10px;padding:0}
#celebrate{position:absolute;left:50%;top:14%;transform:translateX(-50%) scale(.6);z-index:28;display:flex;flex-direction:column;align-items:center;gap:2px;max-width:min(36rem,94%);padding:12px 22px 14px;border-radius:22px;border:3px solid #fff;background:linear-gradient(135deg,#ffb703,#ff5d8f 55%,#7b6cff);color:#fff;text-shadow:0 2px 0 #0006;box-shadow:0 10px 30px #000a,0 0 0 6px #ffffff33;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .2s,transform .25s cubic-bezier(.2,1.6,.4,1)}
#celebrate.on{opacity:1;transform:translateX(-50%) scale(1);pointer-events:auto}#celebrate.gone{opacity:0}#celebrate .ce-i{font-size:44px;line-height:1}#celebrate .ce-t{font-size:clamp(18px,3.4vw,28px);font-weight:900;text-align:center;line-height:1.15}#celebrate .ce-l{font-size:clamp(14px,2.4vw,18px);font-weight:800;opacity:.95}
body.calm #celebrate{transition:none}@media (max-width:760px),(orientation:portrait) and (max-width:1100px){#celebrate{top:36%}}@media (max-height:520px){#celebrate{top:22%;padding:8px 16px 10px}#celebrate .ce-i{font-size:32px}}
#modalcard .vtabs{display:flex;gap:6px;margin:0 0 8px}#modalcard .vtabs button{min-height:44px;flex:1;border-radius:12px;font-weight:800;font-size:15px;margin:0}#modalcard .vtabs button.on{background:#ffd23f;color:#231a00;border-color:#ffd23f}
#modalcard .tl-key{display:flex;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--muted);margin:6px 0}#modalcard .tl-key i{display:inline-block;width:12px;height:12px;border-radius:4px;vertical-align:-2px;margin-right:3px}
#modalcard .tl-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:4px 0}#modalcard .tl{position:relative;min-width:560px;user-select:none;-webkit-user-select:none;touch-action:pan-x}
#modalcard .tl-hrs{position:relative;height:18px;margin-left:58px;font-size:10px;color:var(--muted)}#modalcard .tl-hrs span{position:absolute;transform:translateX(-50%);white-space:nowrap}
#modalcard .tl-row{display:flex;align-items:stretch;height:48px;margin:3px 0}#modalcard .tl-ln{width:54px;flex:none;font-weight:800;font-size:13px;display:flex;align-items:center;gap:3px;padding-right:4px}#modalcard .tl-ln.bad{color:#ff8fa3}
#modalcard .tl-tr{position:relative;flex:1;border-radius:10px;background:repeating-linear-gradient(90deg,#ffffff10 0,#ffffff10 1px,transparent 1px,transparent calc(100% / 24));background-color:#ffffff08;cursor:pointer}
#modalcard .tl-tr.drop{outline:3px dashed #ffd23f}#modalcard .tl-tr.out{background-color:#7d1d2e55}
#modalcard .tl-b{position:absolute;top:3px;bottom:3px;border-radius:9px;padding:2px 5px!important;font-size:11px;font-weight:800;line-height:1.25;color:#fff;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;border:2px solid #0004;text-align:left!important;display:block!important;min-height:0!important;min-width:0!important;margin:0!important;box-shadow:inset 0 -3px 0 #0003;justify-content:flex-start}
#modalcard .tl-b small{display:block;font-weight:600;opacity:.9}#modalcard .tl-b.done{opacity:.45}#modalcard .tl-b.sel{outline:3px solid #ffd23f;outline-offset:1px;z-index:3}#modalcard .tl-b.stuck{border-color:#ff5d2d;animation:tlstuck .8s steps(2) infinite}
@keyframes tlstuck{50%{border-color:#fff}}body.calm #modalcard .tl-b.stuck{animation:none}
#modalcard .tl-now{position:absolute;top:-18px;bottom:0;width:2px;background:#ffd23f;box-shadow:0 0 6px #ffd23f;pointer-events:none;z-index:4}#modalcard .tl-now::before{content:'now';position:absolute;top:0;left:3px;font-size:10px;font-weight:800;color:#ffd23f}
#modalcard .tl-late{position:absolute;top:0;bottom:0;right:0;background:#00000040;pointer-events:none;border-left:2px dashed #ff8fa3}
#modalcard .tl-sel{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 8px;margin:6px 0;border-radius:12px;background:#ffffff12;font-size:13px}#modalcard .tl-sel button{min-height:44px;border-radius:12px;margin:0;width:auto;padding:4px 12px;font-weight:800}
#modalcard .holebar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 8px;margin:6px 0;border-radius:12px;background:#4a121433;border:2px solid #ff5d73;font-size:13px}#modalcard .holebar b{color:#ff8fa3}
#modalcard .holebar button{min-height:40px;margin:0;width:auto;padding:3px 10px;border-radius:10px;font-size:12px;font-weight:800}
#modalcard .cal .c.gap{border:2px dashed #ff5d73}#modalcard .cal .hole b.no{cursor:pointer;outline:2px solid #ff5d73;outline-offset:1px}#modalcard .cal .hole button.hb{min-height:30px;padding:0;margin:0;font-size:10px;font-weight:800;border-radius:6px;background:#ff5d73;color:#fff;border:0;outline:2px solid #fff;width:100%}
#modalcard .cal .flash{animation:holeflash .5s steps(2) 4}@keyframes holeflash{50%{box-shadow:0 0 0 4px #ffd23f}}
#modalcard .hole-act{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 8px;margin:6px 0;border-radius:12px;background:#ffd23f22;border:2px solid #ffd23f;font-size:13px}#modalcard .hole-act button{min-height:44px;margin:0;width:auto;border-radius:12px;padding:4px 12px;font-weight:800}
#modalcard.rptc{font-size:16px}#modalcard .rpt h3{font-size:18px;margin:12px 0 4px;text-align:left}#modalcard .rpt .rsub{font-size:13px;color:var(--muted);text-align:left;margin:-2px 0 4px}
#modalcard .rpt .ritem{text-align:left;margin:6px 0;padding:8px 10px;border-radius:12px;background:var(--panel2,#2a1d40)}#modalcard .rpt .ritem b{font-size:16px;line-height:1.3;display:block}#modalcard .rpt .ritem .tip{font-size:13px;color:var(--muted);margin:2px 0 4px;line-height:1.3}
#modalcard .rpt .acts{display:flex;flex-wrap:wrap;gap:6px}#modalcard .rpt .acts button{min-height:44px;width:auto;margin:0;padding:4px 12px;border-radius:12px;font-weight:800;font-size:14px}#modalcard .rpt .acts button.do{background:#3ddc97;color:#08321f}#modalcard .rpt .acts button.assign{background:#123c33;border-color:#3ddc97;color:#fff}#modalcard .rpt .acts button.plan{background:#2b2350;border-color:#7b6cff;color:#fff}
#modalcard .rpt .wins{text-align:left;margin:6px 0;padding:8px 10px;border-radius:12px;background:linear-gradient(135deg,#ffb70333,#ff5d8f33);border:2px solid #ffb703}#modalcard .rpt .wins div{font-size:15px;font-weight:700;margin:2px 0}
#modalcard .rpt .lanes{font-size:13px;color:var(--muted);text-align:left;margin:4px 0}
#topbar>#btn-todo{min-height:44px;min-width:44px;padding:.3rem .6rem;border-radius:.8rem;font-weight:800;font-size:.95rem;white-space:nowrap;--c:#7b6cff;--e:#3b2f99;color:#fff}#topbar>#btn-todo::before{display:none}#topbar>#btn-todo.hidden{display:none}#btn-todo.hot{--c:#c4162f;--e:#5e0a18;animation:pulse 1s infinite}body.calm #btn-todo.hot{animation:none}
#todobox{flex:0 0 auto}@media (max-width:760px),(max-height:520px),(orientation:portrait) and (max-width:1100px){#right>#todobox,#right>#goalsbox,#right>#selbox{flex:0 0 auto}#right>#selbox{position:static;min-height:0}}
#todobox.flash{animation:todoflash .45s 3 steps(2)}@keyframes todoflash{50%{border-color:#ffd23f;box-shadow:0 0 0 3px #ffd23f88}}body.calm #todobox.flash{animation:none;border-color:#ffd23f}
#todobox .tdo .pin{font-size:11px;opacity:.85;margin-left:4px}#btn-todo.dim{opacity:.6;--c:#4b4370;--e:#2a2346}#todobox .todo-empty{margin:2px 0 4px;font-size:13px;line-height:1.35;color:#e6defa}#todobox h3 .tdel{margin-left:2px}
.jobq{margin:4px 0 2px;padding:4px 6px;border-radius:8px;background:#7b6cff22;border:1px solid #7b6cff66;font-size:12px;text-align:left}.jobq b{color:#cfc7ff}.jobq .jr{display:flex;align-items:center;gap:4px;margin:2px 0}.jobq .jr span{flex:1}.jobq .jr.doing span{color:#bff5dc;font-weight:800}
.jobq button{min-width:44px;min-height:44px;padding:0 6px;font-size:13px;border-radius:9px;margin:0}.jobq .note{color:var(--muted);font-size:11px}
#modalcard .rpt .jobsum{text-align:left;margin:6px 0;padding:6px 10px;border-radius:12px;background:#7b6cff22;border:2px solid #7b6cff;font-size:14px}#modalcard .rpt .jobsum div{margin:2px 0}
#modalcard .rpt .acts button.other{background:#3a3155;color:#fff}#modalcard .rpt .acts .others{display:flex;flex-wrap:wrap;gap:6px;flex-basis:100%}
#modalcard .cal .c .jobb{position:absolute;right:1px;top:1px;font-size:10px;line-height:1;background:#7b6cff;color:#fff;border-radius:6px;padding:1px 3px;font-style:normal;font-weight:800}#modalcard .cal .c{position:relative}
#advisor .adv-picks{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}#advisor .adv-picks button{min-height:36px;padding:3px 9px;font-size:12px}`;
      h.appendChild(st);
    } catch (e) { /* styling is optional */ }
  }
  const POST_COL = { clerk: '#3a86ff', handyman: '#f77f00', janitor: '#2a9d8f', security: '#5a67d8', server: '#e63946', shoecleaner: '#00a896', mascot: '#8d5524', ballrunner: '#6a4c93', rinkguard: '#e76f51', projectionist: '#2b2d42', usher: '#a4161a', concession: '#ffb703' };
  const DW3 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  let calMode = null, calPick = 0, calTab = 'staff', calHole = null, calOnlyHoles = false, tlSel = 0, tlPtT = 0;
  let calOT = null, calOTres = null; // overtime (Dec 9 2026): the ask waiting for your answer, and the last answer
  // the shift a time of day belongs to, for a hire from a hole
  const holeKey = (h) => h.day + ':' + h.half + ':' + h.type;
  function calendarHTML(S) {
    const half = S.dayTime / Sim.DAY_LENGTH >= Sim.SHIFTS.am.to ? 1 : 0, staff = S.staff.filter(q => !Sim.OFFICE[q.type] && q.rota !== undefined), sched = Sim.hasScheduler(S);
    // the holes (Dec 8 2026, Andy: "the scheduler often said there were holes, but it wasn't always clear on the schedule
    // when they were"): one list, Sim.calHoles, used by every count in the game, marked here cell by cell in red
    const holes = Sim.calHoles(S), hk = new Set(holes.map(holeKey)), sel = calHole && hk.has(holeKey(calHole)) ? calHole : null;
    let h = `<h2 style="margin:0 0 .2rem">\u{1F4C5} Staff calendar</h2><p class="cal-sub">The next 7 days, starting today. Tap a cell to switch a shift on or off: ☀ morning ${Sim.SHIFTS.am.hours}, \u{1F319} evening ${Sim.SHIFTS.pm.hours} (${Sim.HOURS.half} h each, ${Sim.HOURS.double} h for both). A cell you set repeats every week. Next to each name: hours this week / hours they want. Over ${Sim.HOURS.otOver} h is overtime (OT): 1.5x pay and more stress.${sched ? ' Your Scheduler plans the rest every morning; cells you set stay as you set them.' : ''}</p>`;
    // overtime (Dec 9 2026): Fill holes, the Scheduler and Copy a week never plan it; when only overtime would cover a hole, you are asked
    if (calOT) { const o = calOT, q = S.staff.find(x => x.id === o.id);
      if (q) { const what = o.copy !== undefined ? 'take ' + ((S.staff.find(x => x.id === o.copy) || {}).name || 'that').split(' ')[0] + "'s week (" + o.hours + ' h)' : o.swap !== undefined ? 'swap weeks (' + o.hours + ' h for ' + q.name.split(' ')[0] + ')' : 'cover ' + Sim.holeText(S, o).split(':')[0].toLowerCase() + ' (' + o.hours + ' h this week)';
        h += `<div class="cal-ask ot" role="alertdialog" aria-label="Overtime question"><span class="q">⏱ <b>Ask ${q.name.split(' ')[0]} to work overtime?</b> to ${what}<br><small>${o.ot} h of overtime at 1.5x pay${o.cost ? ' (+' + money(o.cost) + ')' : ''}, and more stress. ${q.name.split(' ')[0]} may say no.</small></span><button class="yes" data-otask="1">Ask ${q.name.split(' ')[0]}</button><button data-otask="0">Not now</button></div>`; }
      else calOT = null; }
    if (calOTres) h += `<div class="cal-ask otres" role="status"><span class="q">${calOTres.yes ? '\u{1F44D}' : '\u{1F645}'} ${calOTres.text}</span><button data-otask="ok">OK</button></div>`;
    if (holes.length) h += `<div class="holebar" role="status"><b>⚠ ${holes.length} hole${holes.length > 1 ? 's' : ''} this week</b> <span class="muted">(red ✗ below; tap one)</span>${holes.slice(0, 8).map(x => `<button data-holepick="${holeKey(x)}" class="${sel && holeKey(sel) === holeKey(x) ? 'on' : ''}">${Sim.holeText(S, x).replace(': no ', ' · ')}</button>`).join('')}${holes.length > 8 ? `<span class="muted">+${holes.length - 8} more</span>` : ''}<button data-cal="only" class="${calOnlyHoles ? 'on' : ''}" title="Show only the jobs with holes">${calOnlyHoles ? 'Show everyone' : 'Only the holes'}</button></div>`;
    else h += '<div class="holebar" style="border-color:#3ddc97;background:#3ddc9722"><b style="color:#bff5dc">✓ No holes: every post is covered for the next 7 days.</b></div>';
    if (sel) { Sim.refreshCandidates(S); const nm = STAFF_DEFS[sel.type].name, bc = (S.cands && S.cands[sel.type] || [])[0];
      h += `<div class="hole-act" id="hole-act"><span style="flex:1 1 200px"><b>${Sim.holeText(S, sel)}</b><br><small>Fill it from the crew, hire someone for ${sel.half ? 'evenings' : 'mornings'}, or let the Scheduler plan it.</small></span><button data-holedo="fill">\u{1F9E9} Fill</button>${S.stars >= (STAFF_DEFS[sel.type].unlock || 0) ? `<button data-holedo="hire">\u{1F464} Hire a ${nm}${bc ? ' (' + money(Math.round(bc.wage * Sim.STAFF_LIFE.perShift)) + '/shift)' : ''}</button>` : ''}${sched ? '<button data-holedo="sched">\u{1F916} Ask the Scheduler</button>' : S.day >= Sim.CAL.schedDay ? '<button data-holedo="hiresched">\u{1F916} Hire a Scheduler</button>' : ''}</div>`; }
    for (const r of (S.requests || [])) { const q = S.staff.find(x => x.id === r.staff); if (!q) continue; const hn = Sim.requestHoles(S, r);
      h += `<div class="cal-ask"><span class="q">\u{1F4AC} <b>${q.name}</b> <span class="muted">(${STAFF_DEFS[q.type].name})</span> asks: "${r.text}"<br><small>${hn ? 'A yes leaves ' + hn + ' hole' + (hn > 1 ? 's' : '') + '.' : 'Nobody is left short by a yes.'}${Sim.requestOT(S, r) ? ' <b class="otb">OT</b> A yes is ' + Sim.requestOT(S, r) + ' h of overtime (1.5x pay).' : ''} Yes: stress -${Sim.CAL.grant}. No: stress +${Sim.CAL.deny}. Answer by day ${r.until}.</small></span><button class="yes" data-req="${r.id}:1">Yes</button><button data-req="${r.id}:0">No</button></div>`; }
    const calls = Sim.callInOptions(S), sickToday = staff.filter(q => Sim.sickOn(q, S.day));
    for (const q of sickToday) { const opts = calls.filter(o => o.type === q.type).slice(0, 2);
      h += `<div class="cal-ask"><span class="q">\u{1F912} <b>${q.name}</b> called in sick today.${opts.length ? ' Call someone in (' + Sim.CAL.callPay + 'x pay, stress +' + Sim.CAL.callStress + '):' : ' Nobody else on this job can come in.'}</span>${opts.map(o => `<button data-callin="${o.id}:${o.half}">${o.name.split(' ')[0]} for the ${o.half ? 'evening' : 'morning'} ${money(o.pay)}</button>`).join('')}</div>`; }
    { const Q = Sim.jobQueues(S); if (Q.length) h += `<div class="cal-ask" style="display:block"><b>\u{1F4CB} Jobs you gave</b> <span class="muted">(done first on each worker's next shift; ↑ ↓ to reorder, ✕ to take off)</span>${Q.map(q => { const st = S.staff.find(x => x.id === q.id); return `<div style="margin-top:4px"><b>${q.name}</b> <span class="muted">(${STAFF_DEFS[q.type].name})</span>${jobQueueHTML(st)}</div>`; }).join('')}</div>`; } // Dec 9 2026
    h += `<div class="cal-tools"><button data-cal="fill" title="Give each hole to the least busy person on that job (no 7th day, a double only if nobody else can, never overtime without asking you)">\u{1F9E9} Fill holes</button><button data-cal="copy" class="${calMode === 'copy' ? 'on' : ''}" title="Copy one person's week onto another's">\u{1F4CB} Copy a week</button><button data-cal="swap" class="${calMode === 'swap' ? 'on' : ''}" title="Swap two people's weeks">\u{1F501} Swap two</button>${sched ? '<button data-cal="plan" title="The Scheduler plans every cell you have not set">\u{1F916} Plan the week</button>' : ''}<button data-cal="close" style="margin-left:auto">Done</button></div>`;
    if (calMode) h += `<p class="cal-sub" style="color:#ffd23f">${calMode === 'copy' ? (calPick ? 'Now tap the person who gets this week.' : 'Tap the person whose week you want to copy.') : (calPick ? 'Now tap the second person.' : 'Tap the first of the two people to swap.')}</p>`;
    if (!staff.length && !holes.length) return h + '<p class="muted">No floor staff yet. Hire someone in the Staff tab.</p>';
    h += '<div class="cal-wrap"><div class="cal"><div></div>';
    for (let i = 0; i < 7; i++) { const d = S.day + i; h += `<div class="dh ${i ? '' : 'today'}">${i ? DW3[Sim.dowOf(S, d)] : 'Today'}<br>${i ? 'day ' + d : DW3[Sim.dowOf(S, d)]}</div>`; }
    for (const type of Sim.posts(S)) {
      const mine = staff.filter(q => q.type === type), col = POST_COL[type] || '#3a86ff', ph = holes.filter(x => x.type === type);
      if (calOnlyHoles && !ph.length) continue;
      h += `<div class="post"><span style="width:10px;height:10px;border-radius:3px;background:${col}"></span>${STAFF_DEFS[type].name} <i>${mine.length} on the job${ph.length ? ' · <b style="color:#ff8fa3">' + ph.length + ' hole' + (ph.length > 1 ? 's' : '') + '</b>' : ' · covered'}</i></div>`;
      for (const q of mine) {
        const str = Math.round(q.stress || 0), n = Sim.halvesOf(q.rota), nj = Sim.jobsOf(q).length, nx = nj ? Sim.nextShift(S, q) : null, jd = nx ? nx.day : -1, jh = nx ? (nx.now ? half : nx.half) : -1; // the jobs you gave wait on his next shift (Dec 9 2026)
        const hi = Sim.hoursInfo(S, q), otk = new Set(hi ? hi.cells.map(c => c.day + ':' + c.half) : []); // hours this week / wanted, and the shifts past 40 h (Dec 9 2026)
        h += `<button class="nm ${calPick === q.id ? 'pick' : ''}" data-calname="${q.id}" title="${q.name}: ${n} shifts, ${hi ? hi.hours + ' h this week, wants ' + hi.want + ' h (' + hi.kind + ')' + (hi.ot ? ', ' + hi.ot + ' h overtime' : '') + (hi.k === 'under' ? ': wants more hours' : hi.k === 'over' ? ': more than wanted' : '') : ''}, stress ${str}">${q.name.split(' ')[0]}${nj ? ' \u{1F4CB}' + nj : ''}<span class="hrs" style="color:${hi ? HOUR_COL[hi.k] : '#fff'}">${hi ? hi.hours + '/' + hi.want + ' h' : n + ' shifts'}</span>${hi && hi.ot ? '<small style="color:#ff8a5c;font-weight:800">' + hi.ot + ' h OT</small>' : hi && hi.k === 'under' ? '<small style="color:#ffb703">wants more</small>' : ''}<span class="sb"><i style="width:${str}%;background:${str >= 65 ? 'var(--bad)' : str >= 40 ? 'var(--accent)' : 'var(--good)'}"></i></span></button>`;
        for (let i = 0; i < 7; i++) { const d = S.day + i; h += '<div class="day">';
          for (let hh = 0; hh < 2; hh++) {
            const on = Sim.worksOn(S, q, d, hh), ex = (q.ex || []).find(e => e.day === d && (e.half === 2 || e.half === hh)), sick = ex && ex.why === 'sick', call = ex && ex.why === 'call' && on, bit = 1 << (Sim.dowOf(S, d) * 2 + hh);
            const past = i === 0 && hh < half, now = i === 0 && hh === half, lock = (q.lock || 0) & bit && sched, gap = !on && hk.has(d + ':' + hh + ':' + type);
            const cls = ['c', on ? 'on' : '', sick ? 'sick' : '', call ? 'call' : '', ex && !sick && !call ? 'once' : '', past ? 'past' : '', now ? 'now' : '', gap ? 'gap' : '', gap && sel && holeKey(sel) === d + ':' + hh + ':' + type ? 'flash' : ''].join(' ');
            const isOT = on && otk.has(d + ':' + hh), tip = (hh ? 'Evening' : 'Morning') + ' ' + (i ? DW3[Sim.dowOf(S, d)] : 'today') + ': ' + (sick ? 'off sick' : call ? 'called in' : on ? 'working' : gap ? 'off: nobody is on this job then (a hole)' : 'off') + (ex && !sick && !call ? (ex.why === 'ot' ? ' (overtime you asked for, this date only)' : ' (this date only)') : '') + (isOT ? ', OVERTIME: past ' + Sim.HOURS.otOver + ' h this week (1.5x pay, more stress)' : '') + (lock ? ', set by you' : '');
            h += `<button class="${cls}" style="--pc:${col}" data-cell="${q.id}:${d}:${hh}" aria-label="${q.name.split(' ')[0]}, ${tip}" title="${tip}">${sick ? '\u{1F912}' : call ? '\u{1F4DE}' : on ? (hh ? '\u{1F319}' : '☀') : ''}${lock ? '<i class="pin"></i>' : ''}${isOT ? '<i class="otc">OT</i>' : ''}${nj && d === jd && hh === jh ? `<i class="jobb" title="${nj} job${nj > 1 ? 's' : ''} you gave: done first this shift">\u{1F4CB}${nj}</i>` : ''}</button>`;
          }
          h += '</div>'; }
      }
      h += '<div class="hl">holes</div>';
      for (let i = 0; i < 7; i++) { h += '<div class="hole">'; for (let hh = 0; hh < 2; hh++) { const d = S.day + i, n = Sim.cover(S, d, hh, type), k = d + ':' + hh + ':' + type, gone = i === 0 && hh < half;
        h += hk.has(k) ? `<button class="hb ${sel && holeKey(sel) === k ? 'flash' : ''}" data-holepick="${k}" title="A hole: nobody on this job ${hh ? 'this evening' : 'this morning'}. Tap for Fill, Hire or the Scheduler." aria-label="Hole: ${Sim.holeText(S, { day: d, half: hh, type })}">✗</button>` : `<b title="${n} working">${gone ? '·' : n}</b>`; } h += '</div>'; }
    }
    h += '</div></div><div class="cal-key"><span style="color:#ff8fa3">✗ / dashed red: a hole (tap it)</span><span>☀ \u{1F319} working</span><span>dashed: this date only (a request, overtime)</span><span>\u{1F912} sick</span><span>\u{1F4DE} called in</span><span style="color:#ffd23f">▢ now</span><span><b class="otb">OT</b> overtime: past ' + Sim.HOURS.otOver + ' h a week, 1.5x pay, more stress</span><span>hours: <b style="color:' + HOUR_COL.ok + '">on target</b> · <b style="color:' + HOUR_COL.under + '">under (wants more)</b> · <b style="color:' + HOUR_COL.over + '">over what they want</b></span>' + (sched ? '<span><i style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#ffd23f"></i> set by you</span>' : '') + `<span>${Sim.CAL.steadyDays} days unchanged, ${Sim.CAL.steadyMax} shifts or fewer: calmer. No day off in a week: more stress.</span></div>`;
    return h;
  }
  // ---- the lane timeline (Dec 8 2026): lanes as rows, 10 AM to 10 PM across, every booking a block coloured by who
  // booked it, now as a line. Tap a booking, then a lane and a time, to move it (or drag it there).
  const TL_COL = { walkin: '#3a86ff', phone: '#2a9d8f', live: '#8d99ae', birthday: '#ff5d8f', playdate: '#f77f00', league: '#5a67d8', corporate: '#6c757d', fieldtrip: '#d4a017', wedding: '#c77dff', reserve: '#4361ee', tourney: '#e0a100' };
  const TL_NAME = { walkin: 'Walk-in', phone: 'Phone booking', live: 'Playing (no booking)', birthday: 'Birthday', playdate: 'Playdate', league: 'League', corporate: 'Corporate', fieldtrip: 'Field trip', wedding: 'Wedding', reserve: 'Reservation', tourney: 'Tournament' };
  function lanesHTML(S) {
    const L = Sim.laneTimeline(S), pct = (t) => (Math.max(0, Math.min(L.close, t)) / L.close * 100).toFixed(2) + '%', st = L.stats, keeper = Sim.laneKeeper(S);
    let h = `<h2 style="margin:0 0 .2rem">\u{1F3B3} Lane schedule · day ${L.day}</h2><p class="cal-sub">Each party books a lane for its game (about an hour for 2, two for 4). No lane free: the desk offers the next free time. Tap a booking, then a lane and a time, to move it. ${keeper ? 'The desk moves bookings off a broken lane for you.' : 'A Desk Clerk or a Scheduler would move bookings off a broken lane for you.'}</p>`;
    h += `<p class="cal-sub"><b>Today:</b> ${st.booked || 0} booked · ${st.ahead || 0} for later · ${st.phone || 0} by phone · ${(st.declined || 0) + (st.full || 0)} went home with no lane free${st.moved ? ' · ' + st.moved + ' moved' : ''}</p>`;
    const b = tlSel && L.rows.map(r => r.blocks.find(x => x.id === tlSel)).find(Boolean);
    if (b) { const r = L.rows.find(x => x.blocks.includes(b)); h += `<div class="tl-sel"><span style="flex:1 1 200px"><b>${b.label}</b> (${b.n}) · Lane ${r.n} · ${Sim.clockHM(b.from)} to ${Sim.clockHM(b.to)}<br><small>Now tap a lane and a time below to move them${b.stuck ? '. Their lane is out of order!' : ''}.</small></span><button data-tl="next">Next free time</button><button data-tl="unsel">Cancel</button></div>`; }
    if (!L.rows.length) return h + '<p class="muted">No lanes yet. Build a Bowling Lane (Fun tab).</p>';
    h += '<div class="tl-wrap"><div class="tl" id="tl">';
    h += '<div class="tl-hrs">' + Array.from({ length: 13 }, (_, i) => `<span style="left:${(i / 12 * 100).toFixed(2)}%">${((9 + i) % 12) + 1}${i < 2 ? 'am' : 'pm'}</span>`).join('') + '</div>';
    for (const r of L.rows) {
      h += `<div class="tl-row"><div class="tl-ln ${r.broken || r.closed ? 'bad' : ''}">Lane ${r.n}${r.broken || r.closed ? ' \u{1F527}' : ''}</div><div class="tl-tr ${r.broken || r.closed ? 'out' : ''}" data-tllane="${r.id}" title="Lane ${r.n}${r.broken || r.closed ? ' (out of order)' : ''}">`;
      for (const x of r.blocks) { const col = x.kind === 'walkin' || x.kind === 'phone' ? `hsl(${x.hue || 210},55%,42%)` : (TL_COL[x.kind] || '#666');
        h += `<button class="tl-b ${x.state === 'done' ? 'done' : ''} ${x.stuck ? 'stuck' : ''} ${tlSel === x.id ? 'sel' : ''}" ${x.movable ? `data-tlb="${x.id}"` : 'tabindex="-1"'} style="left:${pct(x.from)};width:calc(${((Math.max(0.4, x.to - x.from)) / L.close * 100).toFixed(2)}% - 2px);background:${col};border-left:5px solid ${TL_COL[x.kind] || '#fff'}" title="${TL_NAME[x.kind] || x.kind}: ${x.label}${x.n ? ' (' + x.n + ')' : ''}, ${Sim.clockHM(x.from)} to ${Sim.clockHM(x.to)}${x.away ? ', coming back at their time' : ''}${x.stuck ? ', LANE OUT OF ORDER' : ''}${x.movable ? '. Tap to move.' : ''}">${x.label}<small>${x.n ? x.n + ' · ' : ''}${Sim.clockHM(x.from)}${x.state === 'on' ? ' · bowling' : x.away ? ' · back then' : ''}</small></button>`; }
      h += '</div></div>';
    }
    h += `<div class="tl-now" style="left:calc(58px + (100% - 58px) * ${(L.now / L.close).toFixed(4)})"></div><div class="tl-late" style="left:calc(58px + (100% - 58px) * ${(L.lastStart / L.close).toFixed(4)})" title="No booking starts after ${Sim.clockHM(L.lastStart)} (last lane call)"></div></div></div>`;
    h += '<div class="tl-key">' + ['walkin', 'phone', 'live', 'birthday', 'playdate', 'league', 'tourney'].map(k => `<span><i style="background:${TL_COL[k]}"></i>${TL_NAME[k]}</span>`).join('') + '<span>dimmed: played · red flashing: lane out of order · grey strip: after the last booking</span></div>';
    h += `<div class="cal-tools"><button data-cal="close" style="margin-left:auto">Done</button></div>`;
    return h;
  }
  function calendarModal(opts) {
    if (!sim) return; opts = opts || {}; ensureCalCss(); ensureDec8Css(); ensureDec9bCss(); calMode = null; calPick = 0; calOT = null; calOTres = null; tutFlags.cal = true;
    calTab = opts.tab || (opts.holes ? 'staff' : calTab || 'staff'); calOnlyHoles = false; calHole = opts.holes ? (Sim.calHoles(sim)[0] || null) : null; tlSel = opts.book || 0;
    const html = () => `<div class="vtabs" role="tablist"><button role="tab" data-vtab="lanes" class="${calTab === 'lanes' ? 'on' : ''}" aria-selected="${calTab === 'lanes'}">\u{1F3B3} Lanes</button><button role="tab" data-vtab="staff" class="${calTab === 'staff' ? 'on' : ''}" aria-selected="${calTab === 'staff'}">\u{1F465} Staff${Sim.calHoles(sim).length ? ' <b style="color:#ff5d73">(' + Sim.calHoles(sim).length + ' holes)</b>' : ''}</button></div>` + lateWarnHTML() + (calTab === 'lanes' ? lanesHTML(sim) : calendarHTML(sim));
    const redraw = () => { const c = $('modalcard'); c.innerHTML = html(); wire(c); };
    const tlAt = (tr, clientX) => { const r = tr.getBoundingClientRect(); return Math.max(0, Math.min(Sim.DAY_LENGTH, (clientX - r.left) / Math.max(1, r.width) * Sim.DAY_LENGTH)); };
    const moveTo = (id, lane, t) => { const r = Sim.moveBooking(sim, id, lane, t), o = sim.objects.find(q => q.id === lane); sfx(r.ok ? 'build' : 'bad'); say(r.ok ? 'Moved to lane ' + Sim.laneNo(sim, o) + ' at ' + Sim.clockHM(r.from) + '.' : r.reason); if (r.ok) tlSel = 0; redraw(); };
    const wire = (c) => {
      $('modal').classList.add('wide'); c.classList.add('wide');
      c.querySelectorAll('[data-vtab]').forEach(b => b.onclick = () => { calTab = b.dataset.vtab; sfx('ui'); redraw(); });
      wireLate(c, redraw);
      wireJobQ(c, redraw);
      c.querySelectorAll('[data-cell]').forEach(b => b.onclick = () => { const [id, d, hh] = b.dataset.cell.split(':').map(Number); const r = Sim.setCell(sim, id, d, hh); sfx(r.ok ? 'ui' : 'bad'); if (!r.ok && r.reason) say(r.reason); redraw(); });
      c.querySelectorAll('[data-req]').forEach(b => b.onclick = () => { const [id, y] = b.dataset.req.split(':').map(Number); Sim.answerRequest(sim, id, !!y); sfx(y ? 'cash' : 'bad'); say(y ? 'Said yes.' : 'Said no.'); drainToasts(); redraw(); });
      c.querySelectorAll('[data-callin]').forEach(b => b.onclick = () => { const [id, hh] = b.dataset.callin.split(':').map(Number); const r = Sim.callIn(sim, id, hh); sfx(r.ok ? 'phone' : 'bad'); say(r.ok ? 'Called in.' : r.reason || 'Nobody to call in.'); drainToasts(); redraw(); });
      c.querySelectorAll('[data-calname]').forEach(b => b.onclick = () => { const id = +b.dataset.calname; if (!calMode) { sfx('ui'); say('Tap Copy a week or Swap two first, then the people.'); return; }
        if (!calPick) { calPick = id; sfx('ui'); redraw(); return; }
        const r = calMode === 'copy' ? Sim.copyRota(sim, calPick, id) : Sim.swapRota(sim, calPick, id); calOTres = null; calOT = !r.ok && r.ot ? r.ot : null; // a week past 40 h: ask first (Dec 9 2026)
        sfx(r.ok ? 'build' : calOT ? 'ui' : 'bad'); say(r.ok ? (calMode === 'copy' ? 'Week copied.' : 'Weeks swapped.') : (r.reason || 'Pick two different people.')); calMode = null; calPick = 0; redraw(); });
      c.querySelectorAll('[data-otask]').forEach(b => b.onclick = () => { const k = b.dataset.otask, o = calOT;
        if (k === 'ok') { calOTres = null; sfx('ui'); redraw(); return; }
        if (k === '0' || !o) { calOT = null; sfx('ui'); say('Not asked. The hole stays.'); redraw(); return; }
        const r = Sim.askOvertime(sim, o.id, o.copy !== undefined ? { copy: o.copy } : o.swap !== undefined ? { swap: o.swap } : { day: o.day, half: o.half }); calOT = null;
        if (!r.ok) { sfx('bad'); say(r.reason || 'That did not work.'); redraw(); return; }
        calOTres = { yes: r.yes, text: r.text + (r.yes ? '' : ' Try someone else, call someone in on the day, or hire.') }; sfx(r.yes ? 'cash' : 'bad'); drainToasts();
        if (!r.yes && o.day !== undefined) { const nx = Sim.otOffer(sim, o.day, o.half, o.type); if (nx) calOT = nx; } // someone else could still say yes
        calHole = Sim.calHoles(sim)[0] || null; redraw(); refreshAll(true); });
      c.querySelectorAll('[data-holepick]').forEach(b => b.onclick = () => { const [d, hh, ...t] = b.dataset.holepick.split(':'); calHole = { day: +d, half: +hh, type: t.join(':') }; sfx('ui'); redraw(); const a = $('modalcard').querySelector('#hole-act'); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' }); });
      c.querySelectorAll('[data-holedo]').forEach(b => b.onclick = () => { const k = b.dataset.holedo, H = calHole; if (!H) return; let msg = '', ok = false;
        if (k === 'fill') { const r = Sim.fillHole(sim, H.day, H.half, H.type); ok = r.ok; msg = r.ok ? r.name.split(' ')[0] + ' takes ' + Sim.holeText(sim, H).split(':')[0].toLowerCase() + '.' : r.reason; calOTres = null; if (!r.ok && r.ot) { calOT = r.ot; sfx('ui'); say(msg); redraw(); return; } }
        else if (k === 'hire') { const r = Sim.hire(sim, H.type, 0, H.half ? 'pm' : 'am'); ok = r.ok; msg = r.ok ? 'Hired a ' + STAFF_DEFS[H.type].name + ' for ' + (H.half ? 'evenings' : 'mornings') + '.' : r.reason || 'Could not hire.'; }
        else if (k === 'sched') { const r = Sim.planWeek(sim); ok = r.ok; msg = r.ok ? 'The Scheduler planned the week' + (r.left ? ': ' + r.left + ' hole' + (r.left > 1 ? 's' : '') + ' left (nobody free without overwork).' : '.') : r.reason; }
        else if (k === 'hiresched') { const r = Sim.hire(sim, 'scheduler', 0); ok = r.ok; msg = r.ok ? 'Hired a Scheduler: it plans the week every morning.' : r.reason || 'Could not hire.'; if (r.ok) Sim.planWeek(sim); }
        sfx(ok ? 'build' : 'bad'); say(msg); if (ok) { const nx = Sim.calHoles(sim); calHole = nx[0] || null; } redraw(); refreshAll(true); });
      c.querySelectorAll('[data-cal]').forEach(b => b.onclick = () => { const k = b.dataset.cal;
        if (k === 'close') { sfx('ui'); $('modal').classList.remove('wide'); c.classList.remove('wide'); closeModal(); refreshAll(true); return; }
        if (k === 'fill') { const r = Sim.fillHoles(sim); calOTres = null; calOT = r.ot || null; sfx(r.filled ? 'build' : r.ot ? 'ui' : 'bad'); say((r.filled ? 'Filled ' + r.filled + ' hole' + (r.filled > 1 ? 's' : '') + (r.left ? '; ' + r.left + ' left' : '.') : r.left ? 'Nobody can take more shifts without overtime' : 'No holes this week.') + (r.left ? (r.ot ? ': only overtime would cover them. Ask?' : ': hire someone for those.') : '')); calHole = Sim.calHoles(sim)[0] || null; }
        else if (k === 'plan') { const r = Sim.planWeek(sim); sfx(r.ok ? 'build' : 'bad'); say(r.ok ? 'The Scheduler planned the week' + (r.left ? ', ' + r.left + ' hole' + (r.left > 1 ? 's' : '') + ' it would not fill without overworking someone (marked in red).' : '.') : r.reason); calHole = Sim.calHoles(sim)[0] || null; }
        else if (k === 'only') { calOnlyHoles = !calOnlyHoles; sfx('ui'); }
        else { calMode = calMode === k ? null : k; calPick = 0; sfx('ui'); }
        redraw(); });
      // the lane timeline: tap a booking, then a spot; or drag it there
      c.querySelectorAll('[data-tl]').forEach(b => b.onclick = () => { if (b.dataset.tl === 'unsel') { tlSel = 0; sfx('ui'); redraw(); return; }
        const bk = Sim.lbById(sim, tlSel), f = bk && Sim.bookingFix(sim, bk); if (!f) { sfx('bad'); say('No free lane for them before the last booking time.'); return; } moveTo(tlSel, f.lane, f.from); });
      const tl = c.querySelector('#tl'); let drag = null;
      c.querySelectorAll('[data-tlb]').forEach(b => b.onclick = () => { if (performance.now() - tlPtT < 500) return; const id = +b.dataset.tlb; tlSel = tlSel === id ? 0 : id; sfx('ui'); redraw(); }); // a keyboard (or a plain click): pick it
      c.querySelectorAll('[data-tlb]').forEach(b => { b.onpointerdown = (e) => { drag = { id: +b.dataset.tlb, x: e.clientX, y: e.clientY, moved: false }; if (b.setPointerCapture && e.pointerId !== undefined) { try { b.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } } };
        b.onpointermove = (e) => { if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) { drag.moved = true; if (tl) tl.querySelectorAll('.tl-tr').forEach(t => t.classList.remove('drop')); const el = document.elementsFromPoint ? document.elementsFromPoint(e.clientX, e.clientY).find(x => x.classList && x.classList.contains('tl-tr')) : null; if (el) el.classList.add('drop'); } };
        b.onpointerup = (e) => { const d = drag; drag = null; if (!d) return; tlPtT = performance.now(); if (!d.moved) { tlSel = tlSel === d.id ? 0 : d.id; sfx('ui'); redraw(); return; }
          const el = document.elementsFromPoint ? document.elementsFromPoint(e.clientX, e.clientY).find(x => x.classList && x.classList.contains('tl-tr')) : null; if (!el) { redraw(); return; } moveTo(d.id, +el.dataset.tllane, tlAt(el, e.clientX)); }; });
      c.querySelectorAll('[data-tllane]').forEach(tr => tr.onclick = (e) => { if (e.target !== tr) return; if (!tlSel) { sfx('ui'); say('Tap a booking first, then the spot to move it to.'); return; } moveTo(tlSel, +tr.dataset.tllane, tlAt(tr, e.clientX)); });
      if (calHole) { const f = c.querySelector('.cal .flash'); if (f && f.scrollIntoView) setTimeout(() => { try { f.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (er) { /* fine */ } }, 30); }
    };
    openModal(html(), wire);
  }
  // a problem's card: what happened, the timer, and the real choices (the game is paused while it is open)
  function probText(p, t) { return String(t || '').replace(/\{(\w+)\}/g, (m, k) => (p.v && p.v[k] !== undefined ? p.v[k] : m)); }
  function problemModal(id) {
    if (!sim) return; ensureCalCss(); const p = (sim.problems || []).find(q => q.id === id); if (!p) { say('That has already been dealt with.'); return; }
    const D = Sim.PROBLEMS[p.kind], left = Math.max(0, p.due - sim.time), f = left / Math.max(1, p.due - p.t0), ch = Sim.probChoices(sim, p);
    openModal(`<div class="prob" style="text-align:left"><h2 style="margin:0 0 .3rem">${D.icon} ${D.name}</h2><p style="margin:.2rem 0">${probText(p, D.ask)}</p>${p.worse ? `<p class="worse">⚠ ${probText(p, D.worse)}</p>` : ''}
      <div class="pbar"><i style="width:${Math.round(f * 100)}%;background:${f < 0.35 ? 'var(--bad)' : f < 0.6 ? 'var(--accent)' : 'var(--good)'}"></i></div><small class="muted">${Math.round(left)} s left (the game waits while this card is open). If nobody deals with it: ${probText(p, D.ignored)}</small>
      ${ch.map(c => `<button class="ch" data-pk="${c.k}" ${c.ok ? '' : 'disabled'}>${c.label}${c.cost ? ' <span style="color:#ffd23f">' + money(c.cost) + '</span>' : ''}<small>${c.ok ? c.note : c.why + ' ' + c.note}</small></button>`).join('')}
      <div class="foot"><button data-pk="show">Show me</button><button data-pk="later">Later</button></div></div>`, (c) => {
      c.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { const k = b.dataset.pk;
        if (k === 'later') { sfx('ui'); closeModal(); return; }
        if (k === 'show') { sfx('ui'); closeModal(); focusTile(p.x, p.y); return; }
        const r = Sim.handleProblem(sim, p.id, k, 'player'); sfx(r.ok ? 'cash' : 'bad'); if (!r.ok) { say(r.reason || 'That did not work.'); return; } closeModal(); drainToasts(); refreshAll(true); });
    });
  }
  function drainToasts() { if (!sim) return; const keep = []; for (const ev of sim.events) { if (ev.type === 'toast') toast(ev.text); else keep.push(ev); } sim.events = keep; }
  // the marker on the spot: a badge with the problem's icon and a ring that runs down; red once it gets worse
  function drawProblemMarker(c, p, x, y, k, now) {
    const left = Math.max(0, p.due - sim.time), f = left / Math.max(1, p.due - p.t0), bob = settings.reduceMotion ? 0 : Math.sin(now * 4 + p.id) * 2.5, r = 15 * k, cy = y - 26 * k + bob;
    c.save(); c.fillStyle = 'rgba(20,10,30,.35)'; c.beginPath(); c.ellipse(x, y, 10 * k, 3.5 * k, 0, 0, 7); c.fill();
    c.strokeStyle = '#2a1838'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x, cy + r); c.stroke();
    c.fillStyle = p.worse ? (Math.floor(now * 3) % 2 ? '#ff2d55' : '#b00020') : '#ffd23f'; c.beginPath(); c.arc(x, cy, r, 0, 7); c.fill();
    c.strokeStyle = '#ffffff55'; c.lineWidth = 4 * k; c.beginPath(); c.arc(x, cy, r + 4 * k, 0, 7); c.stroke();
    c.strokeStyle = f < 0.35 ? '#ff5d73' : '#3ddc97'; c.beginPath(); c.arc(x, cy, r + 4 * k, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); c.stroke();
    c.fillStyle = '#fff8'; c.beginPath(); c.arc(x, cy, r - 3 * k, 0, 7); c.fill();
    c.font = `${Math.round(19 * k)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(Sim.PROBLEMS[p.kind].icon, x, cy + 1); c.textBaseline = 'alphabetic';
    c.restore(); label(Sim.realSecs(left, true), x, cy + r + 15 * k, p.worse ? '#ff9aa8' : '#ffe9b8', Math.round(11 * k));
  }
  // ------------------------------------------------------------------ tap to fix (Dec 7 2026)
  // What a tap at floor point (fx, fy) would fix: a problem's marker, a worker who needs you, an upset guest, something
  // broken or worn, the desk line, an event's request on a lane, litter. null: nothing to fix there (the tap selects).
  function fixTargetAt(fx, fy) {
    if (!sim) return null; const has = (t) => { const o = Sim.tapOptions(sim, t); return o.def !== null && o.def !== undefined; };
    const p = problemAt(fx, fy); if (p) return { kind: 'problem', id: p.id };
    let best = null, bd = 0.8;
    for (const st of sim.staff) { if (!Sim.staffShown(st)) continue; const d = Math.hypot(st.x - fx, st.y - 0.3 - fy); if (d < bd && has({ kind: 'staff', id: st.id })) { bd = d; best = { kind: 'staff', id: st.id }; } }
    if (best) return best; bd = 0.7;
    for (const g of sim.guests) { if (g.delay > 0 || g.mood >= 35) continue; const q = guestXY(g), d = Math.hypot(q.x / T - fx, q.y / T - 0.2 - fy); if (d < bd) { bd = d; best = { kind: 'guest', id: g.id }; } }
    if (best) return best;
    const o = sim.objects.find(q => fx >= q.x && fx < q.x + q.w && fy >= q.y - (q.type === 'lane' ? 0.55 : 0) && fy < q.y + q.h);
    if (o && has({ kind: 'obj', id: o.id })) return { kind: 'obj', id: o.id };
    if (!o) for (const l of sim.litter) if (Math.hypot(l.x - fx, l.y - fy) < 0.75) return { kind: 'litter', x: l.x, y: l.y };
    return null;
  }
  // a small label that floats up from the spot (world tiles): what happened and what it cost
  function floatText(x, y, text, c) { floaters = floaters.filter(f => !(f.life && Math.abs(f.x - x * T) < 20 && Math.abs(f.y - y * T) < 40)); floaters.push({ x: x * T, y: y * T - 8, t: 0, text, c: c || '#fff', life: 2.4 }); }
  function tapPoint(t) {
    if (t.kind === 'problem') { const p = (sim.problems || []).find(q => q.id === t.id); return p ? { x: p.x, y: p.y - 1.2 } : null; }
    if (t.kind === 'obj') { const o = sim.objects.find(q => q.id === t.id); return o ? { x: o.x + o.w / 2, y: o.y + 0.4 } : null; }
    if (t.kind === 'staff') { const q = sim.staff.find(x => x.id === t.id); return q ? { x: q.x, y: q.y - 0.8 } : null; }
    if (t.kind === 'guest') { const g = sim.guests.find(x => x.id === t.id); return g ? { x: g.x, y: g.y - 0.8 } : null; }
    return { x: t.x, y: t.y - 0.4 };
  }
  function doTap(t, opt, always) {
    if (!sim || !t) return null;
    const at = tapPoint(t) || { x: 24, y: 20 }, kind = t.kind === 'problem' ? ((sim.problems || []).find(q => q.id === t.id) || {}).kind : null;
    const r = Sim.tap(sim, t, opt);
    if (r.ok && always && kind) { const k = opt === undefined ? Sim.tapOptions(sim, t).def : opt; Sim.setStanding(sim, kind, k || (Clarity.STAND_DEF || {})[kind]); }
    if (r.ok) { sfx(t.kind === 'problem' ? 'cash' : 'build', { x: at.x, y: at.y }); floatText(at.x, at.y, (r.text || 'Done') + (r.cost ? ' · ' + money(r.cost) : '') + (always && kind ? ' · always' : ''), r.cost ? '#ffe08a' : pal().cash); }
    else { sfx('bad'); floatText(at.x, at.y, r.reason || 'That did not work.', '#ff9aa8'); }
    tutFlags.tapped = true; refreshAll(true); return r;
  }
  // ---- the choices right at the object: long-press (touch) or right-click. Never a card: a small ring of buttons there.
  let radialEl = null, lpUntil = 0, lpTimer = null;
  function closeRadial() { if (radialEl) { radialEl.classList.add('hidden'); radialEl.innerHTML = ''; } }
  function openRadialAt(cx, cy) {
    if (!sim) return false; const fx = mouse.px / T, fy = mouse.py / T;
    let t = fixTargetAt(fx, fy); const hit = hitAt(mouse.px, mouse.py), obj = hit && hit.kind === 'obj' ? sim.objects.find(o => o.id === hit.id) : (t && t.kind === 'obj' ? sim.objects.find(o => o.id === t.id) : null);
    const O = t ? Sim.tapOptions(sim, t) : { list: [] }, items = [];
    O.list.forEach((c, i) => items.push({ i, label: c.label + (c.cost ? ' $' + c.cost : ''), ok: c.ok !== false, def: JSON.stringify(c.k) === JSON.stringify(O.def), go: (always) => doTap(t, c.k, always) }));
    { const j = t && (t.kind === 'obj' || t.kind === 'problem' || t.kind === 'litter') ? Sim.jobFor(sim, t) : null; // hand it to a worker (Dec 9 2026): his list, ahead of his rounds
      if (j) for (const c of Sim.jobCands(sim, j).filter(c => t.kind !== 'problem' || c.now).slice(0, 4)) items.push({ label: '\u{1F4CB} Hand to ' + c.name.split(' ')[0] + ' (' + (c.now && sim.dayTime >= 2 ? 'on now' : Clarity.whenShort(c.when)) + ')', ok: true, go: () => { const r = Sim.assignJob(sim, c.id, j), pt = tapPoint(t) || { x: 24, y: 20 }; sfx(r.ok ? 'build' : 'bad'); floatText(pt.x, pt.y, r.ok ? r.text : r.reason, r.ok ? pal().cash : '#ff9aa8'); refreshAll(true); } }); }
    if (obj && (obj.type === 'desk' || obj.type === 'lane')) items.push({ label: '\u{1F3B3} Lane schedule', ok: true, go: () => { const b = obj.type === 'lane' && (Sim.lbS(sim).list.find(x => x.lane === obj.id && (x.state === 'wait')) || null); calendarModal({ tab: 'lanes', book: b ? b.id : 0 }); } });
    if (obj && window.FunZoneUI) for (const it of FunZoneUI.radialItems(sim, obj)) items.push(it); // Design course, Watch, Play a rack... (Dec 9 2026)
    if (obj && !moving && !tool) { items.push({ label: '⟳ Turn', ok: true, go: () => { sel = { kind: 'obj', id: obj.id }; rotateSel(); } }); items.push({ label: '✥ Move', ok: true, go: () => startMove(obj.id) }); }
    if (!items.length) return false;
    if (!radialEl) { radialEl = document.createElement('div'); radialEl.id = 'radial'; radialEl.className = 'hidden'; if (radialEl.setAttribute) { radialEl.setAttribute('role', 'menu'); radialEl.setAttribute('aria-label', 'Choices'); } const st = $('stage'); if (st && st.appendChild) st.appendChild(radialEl);
      if (radialEl.addEventListener) radialEl.addEventListener('click', (ev) => { const b = ev.target && ev.target.closest ? ev.target.closest('button') : null; if (!b || b.disabled || !radialEl._items) return; if (b.dataset.rad === 'x') { sfx('ui'); closeRadial(); return; } if (b.dataset.rad === 'always') { radialEl._always = !radialEl._always; b.classList.toggle('on', radialEl._always); b.setAttribute('aria-pressed', String(radialEl._always)); sfx('ui'); return; } const it = radialEl._items[+b.dataset.rad]; const al = radialEl._always; closeRadial(); if (it) it.go(al); }); }
    const kind = t && t.kind === 'problem' ? ((sim.problems || []).find(q => q.id === t.id) || {}).kind : null;
    radialEl._items = items; radialEl._always = false;
    radialEl.innerHTML = items.map((it, i) => `<button data-rad="${i}" class="${it.def ? 'def' : ''}" ${it.ok ? '' : 'disabled'} role="menuitem">${it.label}</button>`).join('') + (kind ? `<button data-rad="always" aria-pressed="false" title="Answer every ${Sim.PROBLEMS[kind].name.toLowerCase()} this way from now on (Settings lists it)">★ Always do this</button>` : '') + '<button data-rad="x" aria-label="Close">✕</button>';
    const st = $('stage'), r = st && st.getBoundingClientRect ? st.getBoundingClientRect() : { left: 0, top: 0, width: 800, height: 600 };
    radialEl.classList.remove('hidden');
    if (radialEl.style) { const w = 230, h = 50 * (items.length + (kind ? 2 : 1)); radialEl.style.left = Math.max(6, Math.min(r.width - w - 6, cx - r.left - w / 2)) + 'px'; radialEl.style.top = Math.max(6, Math.min(r.height - h - 6, cy - r.top - h / 2)) + 'px'; }
    sfx('ui'); return true;
  }
  // long-press on a touch screen opens the same choices
  let lpAt = null;
  canvas.addEventListener('touchstart', (e) => { clearTimeout(lpTimer); lpAt = null; glide = null; if (mode !== 'play' || modalOpen || activeType() || !e.touches || e.touches.length !== 1) return; /* a second finger (a pinch) cancels the long-press */ const t0 = touchAt(e.touches[0]); lpAt = t0; lpTimer = setTimeout(() => { lpAt = null; setMouse(t0); if (openRadialAt(t0.clientX, t0.clientY)) lpUntil = performance.now() + 900; }, 520); }, { passive: true });
  canvas.addEventListener('touchmove', (e) => { if (lpAt && e.touches && e.touches[0] && Math.hypot(e.touches[0].clientX - lpAt.clientX, e.touches[0].clientY - lpAt.clientY) > 10) { clearTimeout(lpTimer); lpAt = null; } }, { passive: true });
  canvas.addEventListener('touchend', () => clearTimeout(lpTimer), { passive: true });
  // the flashing alerts: what a tap would fix flashes on the floor, and a count of them flashes in the top strip
  function fixList() {
    if (!sim) return []; const out = [], has = (t) => { const o = Sim.tapOptions(sim, t); return o.def !== null && o.def !== undefined; };
    for (const p of (sim.problems || [])) out.push({ pri: p.worse ? 100 : 90, x: p.x, y: p.y });
    for (const o of sim.objects) if (!(o.type === 'desk' && Sim.deskClerk(sim, o.id)) && has({ kind: 'obj', id: o.id })) out.push({ pri: o.closed ? 80 : o.broken ? 75 : o.type === 'desk' ? 70 : 40, x: o.x + o.w / 2, y: o.y + o.h / 2 });
    for (const st of sim.staff) if (Sim.staffShown(st) && has({ kind: 'staff', id: st.id })) out.push({ pri: 60, x: st.x, y: st.y });
    for (const j of (sim.orphans || [])) { const p = Sim.jobAt(sim, j); if (p) out.push({ pri: 66, x: p.x, y: p.y }); } // a job whose worker left (Dec 9 2026)
    return out.sort((a, b) => b.pri - a.pri);
  }
  const flashOn = (now) => settings.reduceMotion ? true : Math.floor(now * 2.5) % 2 === 0;
  function drawFixFlash(c, x, y, k, icon, now, hot) { // a flashing badge over something that wants a tap
    const on = flashOn(now), r = 10 * k; c.save(); c.globalAlpha = on ? 1 : 0.55; c.fillStyle = hot ? (on ? '#ff2d55' : '#b00020') : (on ? '#ffb703' : '#a86a00'); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 1.6 * k; c.stroke(); c.font = `${Math.round(12 * k)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(icon, x, y + 0.5); c.textBaseline = 'alphabetic'; c.restore();
  }
  // the slim top strip (calm play): money, day, rating, one mood face, the flashing "needs a tap" count, and ⋯ for the rest
  let stripEl = null, fixSig = '';
  function ensureStrip() {
    if (stripEl || !document.createElement) return; const tb = $('topbar'), sp = tb && tb.querySelector ? tb.querySelector('.spacer') : null; if (!tb || !sp || !tb.insertBefore) return;
    stripEl = document.createElement('div'); stripEl.id = 'calmstrip';
    stripEl.innerHTML = '<span class="stat moodchip" title="How the guests feel right now"><span id="moodface">\u{1F642}</span></span><button id="btn-fix" class="hidden" title="Things that need a tap. Tap here to look at the most urgent one, then tap it on the floor." aria-label="Things to fix"></button><button id="btn-more" title="Show every number in the top bar" aria-label="More numbers" aria-pressed="false">⋯</button>';
    tb.insertBefore(stripEl, sp);
    const fb = stripEl.querySelector('#btn-fix'); if (fb) fb.onclick = () => { const L = fixList(); if (L.length) { sfx('ui'); focusTile(L[0].x, L[0].y); } };
    const mb = stripEl.querySelector('#btn-more'); if (mb) mb.onclick = () => { const b = document.body; b.classList.toggle('hud-more'); mb.setAttribute('aria-pressed', String(b.classList.contains('hud-more'))); sfx('ui'); };
  }
  function refreshStrip() {
    ensureStrip(); if (!stripEl || !sim) return;
    const m = Clarity.guestMood(sim), face = !m.n ? '\u{1F642}' : m.mood > 65 ? '\u{1F604}' : m.mood > 50 ? '\u{1F642}' : m.mood > 35 ? '\u{1F610}' : '\u{1F61F}';
    const mf = $('moodface'); if (mf && mf.textContent !== face) mf.textContent = face;
    const n = calm() ? fixList().length : 0, fb = $('btn-fix'), sig = n + '|' + calm();
    if (fb && sig !== fixSig) { fixSig = sig; fb.textContent = '⚠ ' + n; fb.classList.toggle('hidden', !n); }
  }
  function problemAt(fx, fy) { for (const p of (sim && sim.problems) || []) if (Math.hypot(p.x - fx, p.y - 0.8 - fy) < 1.1) return p; return null; }
  // trouble you can see: a toast with "Show me", a sound and a little scene on the spot (fix 10)
  const TROUBLE_ICON = { problem: '', sick: '\u{1F912}', crew: '\u{1F9E2}', marge: '\u{1F45C}', theft: '\u{1F575}', break: '\u{1F527}', closed: '\u{1F6A7}', walkout: '\u{1F6AA}', spill: '\u{1F9C0}', fight: '\u{1F968}', vandal: '\u{1F58C}', onbreak: '\u2615', quit: '\u{1F6AA}', stress: '\u{1F635}', hole: '\u{1F552}' };
  function troubleMoment(ev) {
    sfx(ev.kind === 'theft' ? 'chaos' : ev.kind === 'break' ? 'break' : 'bad', { x: ev.x, y: ev.y });
    if (!settings.reduceMotion) skits.push({ kind: ev.kind, who: ev.who || '', x: ev.x, y: ev.y, t: 0, dur: ev.kind === 'theft' ? 3.4 : 2.2, tx: Sim.ENTRANCE.x + 0.5, ty: Sim.H - 1 });
    const box = $('toasts'); if (!box) return;
    const kids = Array.from(box.children || []); while (kids.length >= 3) { const old = kids.shift(); if (old && old.remove) old.remove(); }
    const d = document.createElement('div'); d.className = 'toast trouble'; d.textContent = (ev.who === 'problem' ? '' : (TROUBLE_ICON[ev.who === 'marge' || ev.who === 'crew' ? ev.who : ev.kind] || '⚠') + ' ') + ev.text;
    const b = document.createElement('button'); b.className = 'show'; b.textContent = 'Show me'; b.onclick = () => { focusTile(ev.x, ev.y); sfx('ui'); d.remove(); }; d.appendChild(b);
    if (ev.pid && sim && (sim.problems || []).some(p => p.id === ev.pid)) { const hb = document.createElement('button'); hb.className = 'show handle'; hb.textContent = 'Handle it'; hb.onclick = () => { sfx('ui'); d.remove(); problemModal(ev.pid); }; d.appendChild(hb); }
    box.appendChild(d); setTimeout(() => d.remove(), ev.pid ? 7000 : 5200);
  }
  { const gl = $('goals'); if (gl && gl.addEventListener) gl.addEventListener('click', (ev) => { const pb = ev.target && ev.target.closest ? ev.target.closest('[data-prob]') : null; if (pb) { sfx('ui'); problemModal(+pb.dataset.prob); return; } const b = ev.target && ev.target.closest ? ev.target.closest('[data-show]') : null; if (!b) return; const [x, y] = b.dataset.show.split(',').map(Number); focusTile(x, y); sfx('ui'); }); }
  function skitPos(k) { const f = Math.min(1, k.t / k.dur), e = f * f * (3 - 2 * f); return { x: k.x + (k.tx - k.x) * e, y: k.y + (k.ty - k.y) * e, f }; }
  function drawSkit(c, k, x, y, sc, now) { // drawn at screen/world point x,y, scale sc
    const f = Math.min(1, k.t / k.dur);
    c.save(); c.translate(x, y); c.scale(sc, sc); c.globalAlpha = f > 0.85 ? (1 - f) / 0.15 : 1;
    if (k.kind === 'theft') { // a sneaky clay thief in a striped shirt carrying a ball to the door, with a big "!"
      const bob = Math.sin(now * 16) * 1.5; c.fillStyle = 'rgba(25,8,35,.3)'; c.beginPath(); c.ellipse(1, 9, 8, 3, 0, 0, 7); c.fill();
      Clay.blob(c, -6, -6 + bob, 12, 13, 5.5, '#1d1d1d', { shadow: false, prints: false }); c.fillStyle = '#f4f1de'; c.fillRect(-6, -2 + bob, 12, 2); c.fillRect(-6, 2 + bob, 12, 2);
      Clay.blob(c, -4.6, -17 + bob, 9.2, 9.2, 4.6, '#f1c27d', { shadow: false, prints: false }); c.fillStyle = '#111'; c.fillRect(-5, -14 + bob, 10, 2.6);
      c.fillStyle = BALL_COLS[Math.floor(k.x * 7) % 4]; c.beginPath(); c.arc(8, -1 + bob, 4.6, 0, 7); c.fill();
      if (k.who === 'marge' || k.who === 'crew') { c.fillStyle = '#7b2cbf'; c.fillRect(3, -3 + bob, 11, 8); c.fillStyle = '#111'; c.fillRect(-4.5, -14.5 + bob, 9, 2.4); } // Marge: the ball goes in the handbag, sunglasses on
      c.font = 'bold 18px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ff2d55'; c.fillText('!', 0, -24 + Math.sin(now * 10) * 2);
    } else { // a puff and a shout on the spot
      const r = 10 + f * 26; c.strokeStyle = k.kind === 'break' || k.kind === 'closed' ? '#ff9f1c' : '#ff5d73'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke();
      c.font = 'bold 15px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = '#2a1838'; c.lineWidth = 3;
      const w = { marge: 'CAUGHT!', break: 'CLUNK!', closed: 'CLOSED', walkout: 'WE QUIT!', spill: 'SPLAT!', fight: 'FOOD FIGHT!', vandal: 'HEY!' }[k.kind] || '!'; c.strokeText(w, 0, -r - 4); c.fillText(w, 0, -r - 4);
    }
    c.restore();
  }
  // decorations that dress the place for an event (fix 3): drawn by drawDecos (2D) and listed for the 3D view by decoPrims
  const DECO_TEXT = { birthday: 'HAPPY BIRTHDAY!', league: 'LEAGUE NIGHT', tournament: 'TOURNAMENT', corporate: '', school: 'FIELD TRIP!', wedding: 'JUST MARRIED', reserve: '', theme: 'GLOW NIGHT' };
  const DECO_COL = { birthday: '#ff70a6', league: '#2f6fd6', tournament: '#c99a1a', corporate: '#1d3557', school: '#2a9d8f', wedding: '#f4f1de', reserve: '#6d597a', theme: '#9d4edd' };
  const BALLOONS = ['#ff4d6d', '#ffd23f', '#4cc9f0', '#7bd88f', '#c77dff', '#ff9f1c'];
  function decoLanes(s, d) { return d.lanes.map(id => s.objects.find(o => o.id === id)).filter(Boolean); }
  function decoBanner(d) { return d.kind === 'corporate' ? (d.client || 'TEAM OUTING').toUpperCase() : d.kind === 'reserve' ? 'RESERVED: ' + (d.client || '').toUpperCase() : DECO_TEXT[d.kind] || ''; }
  function crowdOn(s, d) { return (d.kind === 'league' || d.kind === 'tournament') && (s.time - d.t0) / Math.max(1, d.until - d.t0) > 0.45; }
  function drawDecos(s, now) {
    for (const d of (s.decos || [])) {
      const ls = decoLanes(s, d); if (!ls.length) continue; const col = DECO_COL[d.kind] || '#ffd23f';
      const x0 = Math.min(...ls.map(o => o.x)) * T, x1 = Math.max(...ls.map(o => o.x + o.w)) * T, y0 = Math.min(...ls.map(o => o.y)) * T, yb = Math.max(...ls.map(o => o.y + o.h)) * T;
      // banner strung across the top of the lanes
      const txt = decoBanner(d);
      if (txt) { const bw = Math.max(x1 - x0 - 6, 70), by = y0 - 34; ctx.strokeStyle = '#5a4570'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0 - 4, by + 6); ctx.lineTo(x1 + 4, by + 6); ctx.stroke();
        Clay.tablet(ctx, (x0 + x1) / 2 - bw / 2, by, bw, 15, col); label(txt, (x0 + x1) / 2, by + 11, d.kind === 'wedding' ? '#6d597a' : '#fff', 10);
        if (d.kind === 'league' || d.kind === 'tournament') for (let i = 0; i < 6; i++) { const fx = x0 + (i + 0.5) * (x1 - x0) / 6; ctx.fillStyle = d.kind === 'tournament' ? (i % 2 ? '#ffd23f' : '#c99a1a') : (i % 2 ? '#e63946' : '#2f6fd6'); ctx.beginPath(); ctx.moveTo(fx - 6, by + 16); ctx.lineTo(fx + 6, by + 16); ctx.lineTo(fx, by + 27); ctx.closePath(); ctx.fill(); } }
      if (d.kind === 'birthday' || d.kind === 'school' || d.kind === 'wedding') for (const o of ls) for (const side of [0, 1]) { // balloon bunches at both top corners of each lane
        const bx = (o.x + (side ? o.w : 0)) * T + (side ? 4 : -4), by = o.y * T + 6;
        for (let i = 0; i < 3; i++) { const sway = settings.reduceMotion ? 0 : Math.sin(now * 1.6 + i + o.id) * 2.2, cx = bx + (i - 1) * 6 + sway, cy = by - 20 - (i % 2) * 7;
          ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(cx, cy + 6); ctx.stroke();
          ctx.fillStyle = d.kind === 'wedding' ? (i % 2 ? '#ffffff' : '#ffd6e0') : BALLOONS[(i + side * 3 + o.id) % 6]; ctx.beginPath(); ctx.ellipse(cx, cy, 5.2, 6.4, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ffffff88'; ctx.beginPath(); ctx.arc(cx - 1.6, cy - 2.4, 1.5, 0, 7); ctx.fill(); } }
      if (d.table) { const tx = d.table.x * T, ty = d.table.y * T; // party table: tablecloth, plates, and the cake once it is ordered
        Clay.blob(ctx, tx + 2, ty + 6, 2 * T - 4, T - 6, 6, d.kind === 'wedding' ? '#f4f1de' : '#ff9fbd', { shadow: true, prints: false });
        for (let i = 0; i < 4; i++) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(tx + 9 + i * 15, ty + 22, 3.4, 0, 7); ctx.fill(); }
        if (d.cake || (d.ask && d.ask.done) || !d.ask) { Clay.blob(ctx, tx + T - 11, ty - 4, 22, 14, 5, '#fff0d2', { shadow: false, prints: false }); ctx.fillStyle = '#ff4d6d'; ctx.fillRect(tx + T - 11, ty + 2, 22, 3); for (let i = 0; i < 4; i++) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(tx + T - 8 + i * 5, ty - 10, 2, 6); if (!settings.reduceMotion || true) { ctx.fillStyle = '#ff9f1c'; ctx.beginPath(); ctx.arc(tx + T - 7 + i * 5, ty - 12 + Math.sin(now * 12 + i) * 0.6, 1.8, 0, 7); ctx.fill(); } } }
        else label('cake?', tx + T, ty + 4, '#ffe9b8', 9); }
      if (d.kind === 'league' || d.kind === 'tournament') { // the trophy on a little plinth by the first lane
        const px = x0 - 22, py = y0 - 18; Clay.blob(ctx, px - 9, py + 6, 18, 10, 3, '#5a4570', { shadow: true, prints: false });
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(px - 7, py - 12); ctx.lineTo(px + 7, py - 12); ctx.lineTo(px + 4, py - 2); ctx.lineTo(px - 4, py - 2); ctx.closePath(); ctx.fill(); ctx.fillRect(px - 1.5, py - 2, 3, 6); ctx.fillRect(px - 5, py + 3, 10, 3);
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px - 8, py - 8, 3, 1.2, 4.6); ctx.stroke(); ctx.beginPath(); ctx.arc(px + 8, py - 8, 3, -1.5, 1.9); ctx.stroke(); }
      if (crowdOn(s, d)) for (let i = 0; i < Math.round((x1 - x0) / 13); i++) { // the crowd gathers behind the approach for the final frames
        const cx = x0 + 6 + i * 13, cy = yb + 22 + (i % 2) * 7, h = hash(i * 13 + d.id), jump = settings.reduceMotion ? 0 : Math.max(0, Math.sin(now * 7 + i * 1.7)) * 3;
        Clay.blob(ctx, cx - 5, cy - 6 - jump, 10, 11, 4.5, i % 2 ? '#2f6fd6' : '#e63946', { shadow: false, prints: false }); Clay.blob(ctx, cx - 4, cy - 15 - jump, 8, 8, 4, ['#f1c27d', '#c68642', '#8d5524', '#ffdbac'][Math.floor(h * 4)], { shadow: false, prints: false }); }
    }
  }
  // 3D: the same decorations as simple primitives (balloons, banners, trophy, cake, crowd figures)
  // how a situation looks on the floor right now: grime fades as the mess is swept and the boards come off, the water
  // recedes as flooded machines reopen, and the boarded windows come clear one by one as the place is fixed up
  function sitLook(s) {
    const S = s.sit; if (!S) return {};
    const out = {};
    if (S.id === 'fixer') { const total = (S.ids || []).length + (S.mess || 0), left = s.objects.filter(o => o.derelict).length + s.litter.filter(l => l.old).length; out.grime = total ? Math.round(10 * left / total) / 10 : 0;
      const fixed = (S.ids || []).filter(id => !s.objects.some(o => o.id === id && o.derelict)).length, n = S.windows || 4; out.windows = { n, boarded: Math.ceil(n * (1 - fixed / Math.max(1, (S.ids || []).length))) }; }
    if (S.id === 'storm') { out.windows = { n: 4, boarded: S.flood ? 2 : 0 }; if (S.flood) out.flood = { x0: S.flood.x0, y0: S.flood.y0, x1: S.flood.x1, y1: S.flood.y1 }; }
    return out;
  }
  function drawWindow3d(c, w, h, bd) { // one window for the 3D back wall
    c.fillStyle = '#5a3a6e'; c.fillRect(0, 0, w, h);
    if (!bd) { c.fillStyle = Clay.lgrad(c, 0, 0, w, h, [[0, '#bfe9ff'], [1, '#6fb6e8']]); c.fillRect(8, 8, w - 16, h - 16); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(w * 0.2, h - 8); c.lineTo(w * 0.38, 8); c.lineTo(w * 0.5, 8); c.lineTo(w * 0.32, h - 8); c.fill(); c.fillStyle = '#5a3a6e'; c.fillRect(w / 2 - 4, 8, 8, h - 16); return; }
    c.fillStyle = '#2a1d24'; c.fillRect(8, 8, w - 16, h - 16); Clay.plank(c, -4, h * 0.22, w + 4, h * 0.3, h * 0.2, 3); Clay.plank(c, -4, h * 0.78, w + 4, h * 0.66, h * 0.2, 7); Clay.plank(c, w * 0.08, h * 0.1, w * 0.9, h * 0.9, h * 0.18, 11);
  }
  function decoPrims(s, now) {
    const out = [];
    { const L = s.sit ? sitLook(s) : null; if (L && L.windows) { const P = Sim.PLOTS[s.plot]; for (let i = 0; i < L.windows.n; i++) out.push({ t: 'window', x: P.x0 + (P.x1 - P.x0) * (i + 0.5) / L.windows.n, y: 0, text: i < L.windows.boarded ? 'boarded' : 'clear', col: '#5a3a6e' }); } }
    for (const d of (s.decos || [])) {
      const ls = decoLanes(s, d); if (!ls.length) continue; const col = DECO_COL[d.kind] || '#ffd23f';
      const x0 = Math.min(...ls.map(o => o.x)), x1 = Math.max(...ls.map(o => o.x + o.w)), y0 = Math.min(...ls.map(o => o.y)), yb = Math.max(...ls.map(o => o.y + o.h));
      const txt = decoBanner(d); if (txt) out.push({ t: 'banner', x: (x0 + x1) / 2, y: y0 - 0.15, w: Math.max(x1 - x0, 2.6), col, text: txt, key: d.id + txt });
      if (d.kind === 'birthday' || d.kind === 'school' || d.kind === 'wedding') ls.forEach((o, j) => [0, 1].forEach(side => { for (let i = 0; i < 3; i++) out.push({ t: 'balloon', x: o.x + (side ? o.w : 0) + (i - 1) * 0.2, y: o.y + 0.2, h: 1.5 + (i % 2) * 0.25, col: d.kind === 'wedding' ? (i % 2 ? '#ffffff' : '#ffd6e0') : BALLOONS[(i + side * 3 + o.id) % 6] }); }));
      if (d.table) out.push({ t: 'table', x: d.table.x + 1, y: d.table.y + 0.5, cake: !!(d.cake || (d.ask && d.ask.done) || !d.ask), col: d.kind === 'wedding' ? '#f4f1de' : '#ff9fbd' });
      if (d.kind === 'league' || d.kind === 'tournament') out.push({ t: 'trophy', x: x0 - 0.6, y: y0 - 0.4 });
      if (crowdOn(s, d)) for (let i = 0; i < Math.round((x1 - x0) * 2.4); i++) out.push({ t: 'fan', x: x0 + 0.2 + i * 0.42, y: yb + 0.7 + (i % 2) * 0.22, col: i % 2 ? '#2f6fd6' : '#e63946', jump: settings.reduceMotion ? 0 : Math.max(0, Math.sin(now * 7 + i * 1.7)) * 0.08 });
    }
    { const M = s.marge; if (M && M.stage) { const sp = Sim.EMPIRE.spot[M.stage]; out.push({ t: 'marge', stage: M.stage, x: sp.x + sp.w / 2, y: sp.y + sp.h / 2, w: sp.w, h: sp.h, text: Sim.EMPIRE.names[M.stage].toUpperCase(), col: ['', '#7b2cbf', '#ff9f1c', '#6d597a'][M.stage], shut: Sim.margeShut(s) });
      const n = 1 + Math.min((M.crew || []).length, 3); for (let i = 0; i < n; i++) out.push({ t: 'fan', x: sp.x + sp.w * (0.2 + 0.2 * i), y: sp.y + sp.h + 0.4, col: i ? hslHex((M.crew[i - 1] || {}).hue || 0) : '#c77dff', jump: settings.reduceMotion ? 0 : Math.max(0, Math.sin(now * 3 + i)) * 0.04 }); } }
    return out;
  }
  function hslHex(h) { const f = (n) => { const k = (n + h / 30) % 12, a = 0.62 * Math.min(0.55, 0.45); return Math.round(255 * (0.55 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); }
  // cosmic bowling at the end of every day (fix 12): lights down, coloured beams sweep the lanes, glowing pins, a disco ball
  function cosmicFrac(s) { return Math.min(1, (s.dayTime / Sim.DAY_LENGTH - Sim.cosmicFrom(s)) / 0.03); }
  function cosmic2d(s, now) {
    const f = cosmicFrac(s), pl = Sim.PLOTS[s.plot];
    ctx.fillStyle = `rgba(10,4,30,${0.42 * f})`; ctx.fillRect(0, 0, W * T, H * T);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const o of s.objects) { if (o.type !== 'lane') continue; const x = o.x * T, y = o.y * T, w = o.w * T, h = o.h * T;
      const hue = (settings.reduceMotion ? o.id * 70 : now * 60 + o.id * 70) % 360; ctx.fillStyle = `hsla(${hue},95%,60%,${0.16 * f})`; ctx.fillRect(x, y, w, h);
      for (let i = 0; i < 10; i++) { const p = Clay.PIN_POS ? Clay.PIN_POS[i] : null; const px = x + w / 2 + (p ? p[0] * 0.95 : 0), py = y + 12 + (p ? p[1] * 0.95 : 0); ctx.fillStyle = `rgba(190,255,250,${0.55 * f})`; ctx.beginPath(); ctx.arc(px, py, 3.2, 0, 7); ctx.fill(); } }
    const cx = (pl.x0 + pl.x1) * T / 2, cy = pl.y0 * T + 8;
    for (let i = 0; i < 5; i++) { const a = (settings.reduceMotion ? i : now * 0.7 + i * 1.26) % (Math.PI * 2), len = (pl.y1 - pl.y0) * T * 1.1; ctx.fillStyle = `hsla(${(i * 72 + now * 40) % 360},95%,60%,${0.1 * f})`; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - 0.12) * len, cy + Math.abs(Math.sin(a - 0.12)) * len); ctx.lineTo(cx + Math.cos(a + 0.12) * len, cy + Math.abs(Math.sin(a + 0.12)) * len); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    const g = ctx.createRadialGradient && ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 14); if (g && g.addColorStop) { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8a8fa8'); } ctx.fillStyle = g || '#c9cbd8'; ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 7); ctx.fill();
    for (let i = 0; i < 8; i++) { ctx.fillStyle = `hsl(${(i * 45 + now * 90) % 360},90%,75%)`; ctx.fillRect(cx - 10 + (i % 4) * 5, cy - 6 + Math.floor(i / 4) * 6, 3, 3); }
    label('✨ COSMIC BOWLING ✨', cx, cy + 32, `hsl(${(now * 80) % 360},95%,75%)`, 16);
  }
  // the desk line: each waiting party stands in its own row in front of the desk
  let deskSlots = new Map();
  function computeDeskSlots(s) {
    deskSlots = new Map();
    for (const o of s.objects) { if (o.type !== 'desk') continue; const a = Sim.accessOf(o), P = Sim.PLOTS[s.plot];
      const F = Sim.facingOf(o); if (F.y !== 1) { Sim.deskLine(s, o.id).forEach((e, row) => { e.ids.forEach((id, k) => { const along = 0.45 + row * 0.62, across = -0.75 + k * 0.5; deskSlots.set(id, { x: a.x + 0.5 + F.x * along - F.y * across, y: a.y + 0.5 + F.y * along + F.x * across }); }); }); continue; } // a turned desk: the line runs out from its front
      Sim.deskLine(s, o.id).forEach((e, row) => { e.ids.forEach((id, k) => { let x = a.x + 0.5 - 0.75 + k * 0.5, y = a.y + 0.45 + row * 0.62; if (y > Sim.H - 1.4) { y = a.y + 0.45 + (row % 4) * 0.62; x += 2.2 * Math.floor(row / 4); } deskSlots.set(id, { x, y }); }); }); }
  }
  function drawDeskRope(o) { // queue posts and a velvet rope in front of the desk
    const a = Sim.accessOf(o), x = a.x * T - 10, y = a.y * T + 4;
    for (const px of [x, x + T + 20]) { Clay.blob(ctx, px - 3, y - 4, 6, 14, 3, '#c99a1a', { shadow: true, prints: false }); }
    ctx.strokeStyle = '#a4161a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (T + 20) / 2, y + 8, x + T + 20, y); ctx.stroke();
  }

  // ------------------------------------------------------------------ 3D view (src/view3d.js, Babylon.js), Settings > "3D view"
  // The rules, input and panels are the same; only the floor is drawn by Babylon. The 2D canvas stays on top, clear, and
  // draws what floats over the floor (the ghost, badges, bubbles, floaters) at the spots View3D.project gives it.
  const STAFF_COL3 = { server: '#e63946', handyman: '#f77f00', janitor: '#2ec4b6', mascot: '#8d5524', security: '#1d3557', ballrunner: '#6a4c93', shoecleaner: '#00a896', lawyer: '#2b2d42', booker: '#d62839', scheduler: '#4361ee', rinkguard: '#e76f51', projectionist: '#2b2d42', usher: '#a4161a', concession: '#ffb703' };
  let v3state = 'off'; // 'off' | 'loading' | 'on' | 'failed'
  function v3on() { return v3state === 'on' && mode === 'play' && typeof View3D !== 'undefined' && View3D.ready; }
  function v3apply() {
    const want = !!settings.view3d;
    if (!want) { v3state = 'off'; if (typeof View3D !== 'undefined') View3D.show(false); canvas.classList.remove('over3d'); refreshV3Btn(); return; }
    if (v3state === 'on' || v3state === 'loading') { refreshV3Btn(); return; }
    if (typeof View3D === 'undefined') { v3state = 'failed'; toast('The 3D view is not in this copy of the game.'); return; }
    v3state = 'loading'; refreshV3Btn(); toast('Loading the 3D view…');
    View3D.load('src/babylon.js').then(ok => {
      if (!settings.view3d) { v3state = 'off'; return; }
      if (!ok || !View3D.init($('stage'), { T, W, H, lowPower: !canHover })) { v3state = 'failed'; settings.view3d = false; Platform.saveSettings(settings); toast(View3D.failed || 'The 3D view could not start here. Back to 2D.'); refreshV3Btn(); return; }
      v3state = 'on'; View3D.show(true); canvas.classList.add('over3d'); refreshV3Btn();
    });
  }
  function refreshV3Btn() { const b = $('z-3d'); if (!b || !b.setAttribute) return; b.setAttribute('aria-pressed', String(!!settings.view3d)); b.textContent = v3state === 'loading' ? '…' : '3D'; b.title = settings.view3d ? 'Back to the 2D view' : 'Try the 3D view'; }
  function setView3d(on) { settings.view3d = !!on; Platform.saveSettings(settings); v3apply(); }
  function piece3d(c, o, now) {
    withCtx(c, () => {
      drawTurned(o, now);
      const d = DEFS[o.type], x = o.x * T, y = o.y * T, w = o.w * T, h = o.h * T;
      if (d.kind !== 'decor' && !o.broken && o.cond < 55) Clay.wear(ctx, x, y, w, h, (55 - o.cond) / 110);
      if (o.derelict) Clay.boarded(ctx, x, y, w, h, o.id * 17); else if (o.broken && !o.flood) Clay.broken(ctx, x, y, w, h, now);
      if (o.flood) Clay.flooded(ctx, x, y, w, h, now);
    });
  }
  function render3d(s, now, dt) {
    curS = s;
    const plot = Sim.PLOTS[s.plot], R = lbRect(s), top = Sim.weekTop(s), bowlers = new Set();
    for (const o of s.objects) if (o.type === 'lane' && o.anim && (o.anim.plan ? Sim.bowlerOnLane(o, o.anim.guest) : true)) bowlers.add(o.anim.guest); // walking up and back, the bowler is a figure
    computeDeskSlots(s);
    for (const g of s.guests) { if (g.state === 'using') { const ro = s.objects.find(q => q.id === g.target && q.type === 'party'); if (ro) { g._px = ro.x + 0.6 + hash(g.id) * (ro.w - 1.2); g._py = ro.y + 0.8 + hash(g.id + 7) * (ro.h - 1.4); continue; } seatAtTable(s, g); continue; } g._px = undefined; }
    View3D.sync(s, {
      now, cam2d: cam, view: { w: canvas.width, h: canvas.height }, defs: DEFS, bowlers, skinOf: skin, staffCol: t => STAFF_COL3[t] || '#888',
      guestPos: guestXY, drawPiece: piece3d, drawFloor: c => withCtx(c, () => drawFloor(s, now)), floorKey: s.plot + '|' + (s.cash >= (Sim.PLOTS[s.plot + 1] ? Sim.plotCost(s, s.plot + 1) : 1e12) ? 1 : 0) + '|' + (s.sit ? JSON.stringify(sitLook(s)) : ''),
      decos: decoPrims(s, now), drawWindow: drawWindow3d, drawBanner: (c, w, h, text, col) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.font = 'bold ' + Math.round(h * 0.62) + 'px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillStyle = col === '#f4f1de' ? '#6d597a' : '#fff'; c.fillText(text, w / 2, h * 0.74); },
      board: { cx: (plot.x0 + plot.x1) / 2, w: R.w, h: R.h }, boardKey: Math.floor((s.day - 1) / 7) + '|' + top.map(r => r.name + r.total).join(','),
      drawBoard: (c, bw, bh) => withCtx(c, () => { c.setTransform(bw / R.w, 0, 0, bh / R.h, -R.x * bw / R.w, -R.y * bh / R.h); drawLeaderboard(s); }),
      clock: { x: (plot.x0 + plot.x1) / 2 + 3.5 + 1.6, key: clockMin(s) + '|' + Sim.cosmicFrom(s) + '|' + Sim.closeAt(s) + '|' + (Sim.isCosmic(s) && !(s.blackout > 0) ? Math.round(cosmicFrac(s) * 4) + '|' + (settings.reduceMotion ? 0 : Math.floor(now * 2) % 12) : 0), // the wall clock (Dec 12 2026)
        draw: (c, w, h) => withCtx(c, () => drawWallClock(s, now, c, { x: w / 2, y: h / 2 + 4, R: w * 0.33 })) },
    });
    // ---- what floats over the floor, in screen space
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cw = canvas.width, ch = canvas.height, at = (px, py, lift) => View3D.project(px, py, lift || 0, cw, ch);
    const k = View3D.scaleAt((plot.x0 + plot.x1) / 2 * T, (plot.y0 + plot.y1) / 2 * T, cw, ch);
    const poly = (x, y, w, h, lift) => { const a = at(x, y, lift), b = at(x + w, y, lift), c2 = at(x + w, y + h, lift), d = at(x, y + h, lift); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(d.x, d.y); ctx.closePath(); };
    for (const l of s.litter) { const q = at(l.x * T, l.y * T); ctx.save(); ctx.translate(q.x, q.y); ctx.scale(k, k); Clay.litter(ctx, 0, 0, Math.floor(l.x * 50 + l.y * 900)); ctx.restore(); }
    if (Sim.adClosed(s)) { const q = at((plot.x0 + plot.x1) / 2 * T, (plot.y1 - 1.6) * T, 0.5); label("CLOSED: sponsor's orders", q.x, q.y, '#ffe9b8', 16); }
    for (const o of s.objects) {
      const d = DEFS[o.type], x = o.x * T, y = o.y * T, w = o.w * T, h = o.h * T, lift = o.type === 'lane' ? 0.1 : 0.4;
      if (o.resv) { poly(x, y, w, h, lift); ctx.fillStyle = 'rgba(255,210,63,0.22)'; ctx.fill(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]); const q = at(x + w / 2, y + h / 2, lift); label('RESERVED', q.x, q.y, '#ffd23f', 12); }
      if (moving === o.id) { poly(x, y, w, h, lift); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill(); }
      if (sel && sel.kind === 'obj' && sel.id === o.id) { poly(x - 2, y - 2, w + 4, h + 4, lift); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5 + Math.sin(now * 6); ctx.stroke(); }
      { const al = (curAlerts || []).find(a => a.level === 'bad' && a.types.includes(o.type)); if (al) { const q = at(x + w - 6, y + 6, 1); Clay.badge(ctx, q.x, q.y, 10, Math.floor(now * 3) % 2 ? '#ff2d55' : '#b00020', '!', '#fff', 14); } }
      if (o.queue.length && d.kind !== 'decor') { const a = Sim.accessOf(o), q = at(a.x * T + 26, a.y * T + 8, 0.9); Clay.badge(ctx, q.x, q.y, 9, '#2a1838', String(o.queue.length), '#ffd23f', 12); }
      if (o.ghostT > 0) { poly(x, y, w, h, lift + 0.3); ctx.fillStyle = 'rgba(240,240,255,.35)'; ctx.fill(); const q = at(x + w / 2, y + h / 2, 1.2); label('BOO', q.x, q.y, '#fff', 14); }
      if (o.wizardT > 0) { poly(x, y, w, h, lift); ctx.fillStyle = 'rgba(160,80,255,.28)'; ctx.fill(); const q = at(x + w / 2, y + h / 2, 1.2); label('WIZARD', q.x, q.y, '#f3e1ff', 12); }
    }
    for (const o of s.objects) { if (o.type !== 'lane') continue; // the lane's overhead score monitor, standing over the head of the lane
      const m = monitorSpot(o), w = m.w, x = m.x, y = m.y, q = at(x + w / 2, y, 0.3); /* a turned lane: the monitor stands past its head, as wide as the lane (the same spot as in 2D) */ ctx.save(); ctx.translate(q.x, q.y); ctx.scale(k, k); ctx.translate(-(x + w / 2), -y); laneMonitor(o, x, y, w); ctx.restore(); }
    for (const g of s.guests) { if (!(sel && sel.kind === 'guest' && sel.id === g.id) && !g.regular) continue; const p = guestXY(g); if (!p) continue; const q = at(p.x, p.y, 1.05);
      if (sel && sel.kind === 'guest' && sel.id === g.id) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(q.x, q.y + 10 * k, 13 * k + 4, 0, 7); ctx.stroke(); }
      if (g.regular) label('\u2605', q.x, q.y - 4, '#ffd23f', 13); }
    for (const st of s.staff) if (Sim.staffShown(st)) { const q = at(st.x * T, st.y * T, 1.6); staffBubble(st, q.x, q.y - 8, k); if (st.jobs && st.jobs.length) jobChip(q.x - 14 * k, q.y - 14 * k, '\u{1F4CB}' + st.jobs.length, Math.max(0.8, k), false, now); }
    drawJobMarks(s, (x, y) => at(x, y, 1.2), Math.max(0.8, k), now);
    for (const st of s.staff) if (sel && sel.kind === 'staff' && sel.id === st.id) { const q = at(st.x * T, st.y * T, 1.1); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(q.x, q.y + 10 * k, 14 * k + 4, 0, 7); ctx.stroke(); }
    if (s.pigeon) { const q = at(s.pigeon.x * T, s.pigeon.y * T, 0.6); ctx.save(); ctx.translate(q.x, q.y); ctx.scale(k, k); Clay.pigeon(ctx, 0, 0, now); ctx.restore(); }
    for (const kk of skits) { kk.t += dt; const p = skitPos(kk.kind === 'theft' ? kk : { x: kk.x, y: kk.y, tx: kk.x, ty: kk.y, t: kk.t, dur: kk.dur }), q = at(p.x * T, p.y * T, 0.4); drawSkit(ctx, kk, q.x, q.y, k, now); } skits = skits.filter(kk => kk.t < kk.dur);
    for (const p of (s.problems || [])) { const q = at(p.x * T, p.y * T, 0.2); drawProblemMarker(ctx, p, q.x, q.y, Math.max(0.8, k), now); }
    celeLights(ctx, (x, y) => at(x, y, 0.2), k, now); for (const g of s.guests) if (cheering(g) && g.delay <= 0 && !g.away) { const p = guestXY(g), q = at(p.x, p.y, 1.6 + (settings.reduceMotion ? 0 : Math.abs(Math.sin(now * 9 + g.id)) * 0.4)); label('\u{1F64C}', q.x, q.y, '#ffe08a', 15); } // celebrating (Dec 8 2026)
    if (calm()) { for (const o of s.objects) { const fi = fixIcon(o); if (fi) { const q = at((o.x + 0.3) * T, (o.y + 0.3) * T, 1); drawFixFlash(ctx, q.x, q.y, Math.max(0.9, k), fi.icon, now, fi.hot); } }
      for (const st of s.staff) if (Sim.staffShown(st) && ((s.requests || []).some(r => r.staff === st.id) || (!st.off && !Sim.OFFICE[st.type] && (st.warned || (st.stress || 0) >= 55)))) { const q = at(st.x * T, st.y * T, 2); drawFixFlash(ctx, q.x + 10, q.y, Math.max(0.8, k), (s.requests || []).some(r => r.staff === st.id) ? '\u{1F4C5}' : '\u{1F635}', now, !!st.warned); }
      for (const g of s.guests) if (g.mood < 35 && g.delay <= 0) { const p = guestXY(g), q = at(p.x, p.y, 1.5); drawFixFlash(ctx, q.x + 6, q.y, Math.max(0.6, k * 0.7), '\u{1F620}', now, false); } }
    for (const o of s.objects) if (o.type === 'desk') { const away = s.staff.find(q => q.type === 'clerk' && q.off === 'break'); if (away && !Sim.deskClerk(s, o.id)) { const q = at((o.x + o.w / 2) * T, (o.y + o.h) * T + 14, 1); label('\u2615 CLERK ON BREAK ' + Sim.realSecs(away.brk.left, true), q.x, q.y, '#ffd23f', 12); } }
    for (const o of s.objects) { if (o.type === 'desk') { const n = Sim.deskLine(s, o.id).length; if (n) { const q = at((o.x + o.w) * T - 4, o.y * T - 4, 1); Clay.badge(ctx, q.x, q.y, 11, n >= 3 ? '#b00020' : '#2a1838', String(n), '#ffd23f', 13); if (!Sim.deskClerk(s, o.id) && s.humanDesk) { const q2 = at((o.x + o.w / 2) * T, o.y * T, 1.2); label('TAP TO CHECK IN', q2.x, q2.y, '#ffd23f', 12); } } }
      if (o.closed) { const q = at((o.x + o.w / 2) * T, (o.y + o.h / 2) * T, 0.8); Clay.tablet(ctx, q.x - 36, q.y - 11, 72, 22, '#a4161a'); label('CLOSED', q.x, q.y + 5, '#fff', 13); } }
    { const nx = Sim.PLOTS[s.plot + 1]; if (nx) { const nxc = Sim.plotCost(s, s.plot + 1), afford = s.cash >= nxc, txt = (afford ? "\u{1F3D7} EXPAND: " : "\u{1F512} MORE FLOOR: ") + money(nxc);
      for (const [a, b] of [[nx.x0, plot.x0], [plot.x1, nx.x1]]) { if (b - a < 2) continue; const q = at((a + b) / 2 * T, (plot.y0 + plot.y1) / 2 * T, 0.3); if (q.x < 0 || q.x > cw) continue; const w = Math.max(150, txt.length * 7.4); Clay.tablet(ctx, q.x - w / 2, q.y - 13, w, 26, afford ? '#2f7d4f' : '#5a4570'); label(txt, q.x, q.y + 5, '#ffe9b8', 13); } } }
    bubbleOK = Clarity.pickBubbles(s.guests, Math.round((settings.compactBubbles ? 8 : 4) * (cam.z < 0.9 ? 0.5 : 1)), sel && sel.kind === 'guest' ? sel.id : -1);
    if (settings.thoughts) for (const g of s.guests) { if (!g.thought || !bubbleOK.has(g.id)) continue; const q = at(g.x * T, g.y * T, 1.3); Clay.bubble(ctx, settings.compactBubbles ? Clarity.compactBubble(g.thought) : g.thought, q.x, q.y); }
    if (s.discoT > 0) { ctx.fillStyle = settings.reduceMotion ? 'rgba(190,90,255,.10)' : `hsla(${(now * 90) % 360},95%,60%,.13)`; ctx.fillRect(0, 0, cw, ch); label('DISCO FEVER', cw / 2, 60, '#ffd6ff', 20); }
    if (Sim.isCosmic(s) && !(s.blackout > 0)) { const f = cosmicFrac(s); ctx.fillStyle = `rgba(10,4,30,${0.38 * f})`; ctx.fillRect(0, 0, cw, ch); ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const o of s.objects) if (o.type === 'lane') { poly(o.x * T, o.y * T, o.w * T, o.h * T, 0.12); ctx.fillStyle = `hsla(${((settings.reduceMotion ? 0 : now * 60) + o.id * 70) % 360},95%,60%,${0.2 * f})`; ctx.fill(); }
      const q0 = at((plot.x0 + plot.x1) / 2 * T, plot.y0 * T, 2.2); for (let i = 0; i < 5; i++) { const a = (settings.reduceMotion ? i : now * 0.7 + i * 1.26) % (Math.PI * 2); ctx.fillStyle = `hsla(${(i * 72 + now * 40) % 360},95%,60%,${0.09 * f})`; ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q0.x + Math.cos(a - 0.15) * ch, q0.y + Math.abs(Math.sin(a - 0.15)) * ch); ctx.lineTo(q0.x + Math.cos(a + 0.15) * ch, q0.y + Math.abs(Math.sin(a + 0.15)) * ch); ctx.closePath(); ctx.fill(); }
      ctx.restore(); const g2 = ctx.createRadialGradient && ctx.createRadialGradient(q0.x - 5, q0.y - 5, 2, q0.x, q0.y, 18); if (g2 && g2.addColorStop) { g2.addColorStop(0, '#fff'); g2.addColorStop(1, '#8a8fa8'); } ctx.fillStyle = g2 || '#c9cbd8'; ctx.beginPath(); ctx.arc(q0.x, q0.y, 17, 0, 7); ctx.fill(); label('✨ COSMIC BOWLING ✨', cw / 2, 92, `hsl(${(now * 80) % 360},95%,75%)`, 18); }
    if (Sim.couponToday(s)) { Clay.tablet(ctx, cw / 2 - 125, 104, 250, 26, '#c1121f'); label('\u{1F39F} COUPON DAY: ' + Sim.couponToday(s).pct + '% OFF', cw / 2, 122, '#ffe9b8', 14); }
    if (s.rain > 0) { ctx.strokeStyle = 'rgba(160,200,255,.45)'; ctx.lineWidth = 1; for (let i = 0; i < 70; i++) { const rx = hash(i) * cw, ry = ((now * 380 + hash(i + 70) * 900) % ch); ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 10); ctx.stroke(); } ctx.fillStyle = 'rgba(40,60,100,.12)'; ctx.fillRect(0, 0, cw, ch); }
    if (s.blackout > 0) { ctx.fillStyle = 'rgba(0,0,10,.72)'; ctx.fillRect(0, 0, cw, ch); label('POWER OUTAGE', cw / 2, 60, '#ffd23f', 22); }
    // the ghost of what is being placed, its door and its price
    if (activeType() && !canHover) pendAtCentre();
    if (activeType() && (mouse.inside || pend)) {
      const d = Object.assign({}, DEFS[activeType()], ghostDims()), p = ghostPos(), gx = p.x * T, gy = p.y * T;
      poly(gx, gy, d.w * T, d.h * T, 0.02); ctx.fillStyle = ghostOk.ok ? (settings.colorblind ? 'rgba(76,201,240,.45)' : 'rgba(61,220,151,.45)') : (settings.colorblind ? 'rgba(255,159,28,.5)' : 'rgba(255,93,115,.5)'); ctx.fill();
      ctx.strokeStyle = ghostOk.ok ? pal().good : pal().bad; if (!ghostOk.ok && settings.colorblind) ctx.setLineDash([6, 4]); ctx.lineWidth = 2.5; ctx.stroke(); ctx.setLineDash([]);
      poly(gx, gy, d.w * T, d.h * T, 0.45); ctx.strokeStyle = ghostOk.ok ? 'rgba(61,220,151,.9)' : 'rgba(255,93,115,.9)'; ctx.lineWidth = 1.5; ctx.stroke();
      if (d.kind !== 'decor') { const A = Sim.accessOf({ x: p.x, y: p.y, w: d.w, h: d.h, rot: placeRot }), ax = A.x, ay = A.y; poly(ax * T, ay * T, T, T, 0.02); ctx.fillStyle = 'rgba(255,210,63,.45)'; ctx.fill(); const q = at((ax + 0.5) * T, (ay + 0.5) * T); label('door', q.x, q.y + 3, '#4a3300', 10); }
      const fs = 13, txt = d.name + (moving ? ' (move: free)' : ' ' + money(Sim.costOf(sim, activeType()))) + (ghostOk.ok ? '' : ' - ' + (ghostOk.reason || 'blocked'));
      const q = at((p.x + d.w / 2) * T, p.y * T, 0.9); ctx.font = `bold ${fs}px "Trebuchet MS", sans-serif`; const tw = (ctx.measureText(txt).width || 60) + fs * 1.2, tx = Math.max(tw / 2 + 2, Math.min(cw - tw / 2 - 2, q.x)), ty = Math.max(fs * 2, q.y);
      ctx.fillStyle = 'rgba(26,18,40,.86)'; rrect(tx - tw / 2, ty - fs * 1.15, tw, fs * 1.6, fs * 0.5); ctx.fill(); label(txt, tx, ty, ghostOk.ok ? '#fff' : (settings.colorblind ? '#ffc46b' : '#ff9aa8'), fs);
    }
    renderPlaceBar();
    for (const f of floaters) { const L = f.life || 1.2; f.t += dt; f.y -= (f.life ? 10 : 22) * dt; const q = at(f.x, f.y, 0.8); ctx.globalAlpha = Math.max(0, Math.min(1, (L - f.t) / 0.5)); if (f.life) { ctx.font = 'bold 13px "Trebuchet MS", sans-serif'; const tw = (ctx.measureText(f.text).width || 60) + 12; ctx.fillStyle = 'rgba(26,18,40,.82)'; rrect(q.x - tw / 2, q.y - 13, tw, 18, 7); ctx.fill(); } label(f.text, q.x, q.y, f.c, 14); ctx.globalAlpha = 1; }
    floaters = floaters.filter(f => f.t < (f.life || 1.2));
    for (const s2 of says) { s2.t += dt; const q = at(s2.x * T, s2.y * T, 1.4); ctx.globalAlpha = Math.max(0, Math.min(1, (s2.dur - s2.t) / 0.6)); Clay.bubble(ctx, s2.text, q.x, q.y); ctx.globalAlpha = 1; } says = says.filter(q => q.t < q.dur);
    for (const b of bits) { b.t += dt; b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; const q = at(b.x, b.y, 0.5); Clay.bit(ctx, q.x, q.y, b.c, b.t); }
    bits = bits.filter(b => b.t < 2);
    if (focusPulse) { focusPulse.t += dt; const a = 1 - focusPulse.t / 2.6;
      if (a > 0 && focusPulse.obj) { const o = s.objects.find(q2 => q2.id === focusPulse.obj); if (o) { const pz = settings.reduceMotion ? 0 : (Math.sin(focusPulse.t * 9) + 1) * 3; ctx.save(); ctx.globalAlpha = a; poly(o.x * T - pz, o.y * T - pz, o.w * T + 2 * pz, o.h * T + 2 * pz, 0.3); ctx.fillStyle = 'rgba(255,210,63,0.16)'; ctx.fill(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3 + pz / 2; ctx.stroke(); ctx.restore(); } }
      if (a <= 0) focusPulse = null; else { const q = at(focusPulse.x * T, focusPulse.y * T), r = (22 + (settings.reduceMotion ? 6 : (focusPulse.t * 46) % 34)) * k; ctx.globalAlpha = a; ctx.strokeStyle = pal().warn; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(q.x, q.y, r, r * 0.68, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; } }
  }

  // ------------------------------------------------------------------ main loop
  let last = performance.now();
  // Robustness: the loop re-arms FIRST and the body is guarded, so one bad frame can never freeze the game; errors go to the crash boundary.
  function frame(nowMs) {
    requestAnimationFrame(frame);
    try { frameBody(nowMs); } catch (e) { if (window.Crash) window.Crash.report(e, 'frame'); else console.error(e); }
  }
  function frameBody(nowMs) {
    if (!(nowMs >= 0)) nowMs = last; // NaN / undefined timestamps
    const dt = Math.max(0, Math.min(0.1, (nowMs - last) / 1000)); last = nowMs; const now = nowMs / 1000; // clamp: tab-hidden / alt-tab / debugger pauses must not explode the sim
    { const hw = canvas.width / cam.z / 2 / T, hh = canvas.height / cam.z / 2 / T; // camera centre + half extent in tiles, for pan/distance
      GA.tick({ dt, mode, sim: mode === 'play' ? sim : null, settings, speed: modalOpen ? 0 : speed, dayLen: Sim.DAY_LENGTH, listener: { x: cam.x / T + hw, y: cam.y / T + hh, hw, hh } }); }
    if (mode === 'play' && sim) {
      stepGlide(dt);
      if (flyQ) { flyQ.t += dt; if (flyQ.t >= flyQ.d) { const f = flyQ.fn; flyQ = null; f(); } } // flew there: now do it (Dec 9 2026)
      if (!modalOpen && keysDown.size) { glide = null; const v = 700 * dt / cam.z; if (keysDown.has('ArrowLeft')) cam.x -= v; if (keysDown.has('ArrowRight')) cam.x += v; if (keysDown.has('ArrowUp')) cam.y -= v; if (keysDown.has('ArrowDown')) cam.y += v; clampCam(); }
      const eff = modalOpen ? 0 : speed * (sim.sit && Sim.sitShut(sim) && !sim.guests.length ? 6 : 1); // the night owl's closed afternoon skips ahead (Dec 11 2026)
      if (eff > 0) { sim.bowlTempo = settings.bowlPace === 'quick' ? 'quick' : undefined; const sd = dt * eff / Sim.REAL; Sim.step(sim, sd); Clarity.trackDay(sim, sd); } // real seconds -> sim seconds (Sim.REAL: a day is 24 minutes at 1x)
      drainEvents(); stepCele(); hudT -= dt; refreshAll(false);
      { const hr = Math.floor(sim.dayTime / AUTO_HOUR); if (hr !== autoHour) { if (autoHour >= 0) autosaveSoon('hour'); autoHour = hr; } // every in-game hour
        if (!autoT && sim.time !== autoSimT && performance.now() - autoLast > AUTO_BEAT) autosaveSoon('beat'); } // and every few seconds of play, so a page that dies loses seconds, not minutes
      if (v3state === 'on' && View3D.on !== v3on()) View3D.show(v3on());
      render(sim, now, dt, true);
      if (bo) { boStep(dt); boDraw(); }
      if (window.FunZoneUI) FunZoneUI.frame(dt, now); // the Fun zone's designers and mini-games (Dec 9 2026)
    } else if (demo) {
      if (v3state === 'on' && View3D.on) View3D.show(false);
      Sim.step(demo, dt * 2 / Sim.REAL); demo.events = []; render(demo, now, dt, false);
    }
  }

  // ------------------------------------------------------------------ boot
  (async function boot() {
    applyAccess(); ensureDec8Css(); toTitle(); if (settings.view3d) v3apply(); else refreshV3Btn();
    requestAnimationFrame(frame);
    if (settings.fullscreen) Platform.setFullscreen(true);
  })();

  // test hook (harmless in production; used by the headless smoke test)
  window.__pinwheel = { clockSpot: (s) => clockSpot(s || sim), lbRect: (s) => lbRect(s || sim), openModal, floatText, pickSituation, refreshGoals, howToIfFirst, get sim() { return sim; }, get settings() { return settings; }, camp, campaignModal, beatModal, settingsModal, controlsModal, slotsModal, applyAccess, startNew, Sim, get bo() { return bo; }, fitView, cam, boLock, ownerModal, setTab(t) { tab = t; tool = null; buildTabs(); },
    // UI lane (ui.js) hooks
    resizeView, clampCam, centerView, plotFit, stopGlide, get zmin() { return VS; }, get zmax() { return ZMAX; }, get glide() { return glide; }, say, get lastSay() { return lastSay; }, get sayN() { return sayN; }, closeModal() { closeModal(); }, refreshTodo, celebrate, calendarModal, alertFixDo, uiAct, get dataTab() { return dataTab; }, get celeNow() { return celeNow; },
    get tool() { return tool; }, get moving() { return moving; }, get ghostOk() { return ghostOk; }, get mode() { return mode; }, get speed() { return speed; }, get modalOpen() { return modalOpen; }, get tab() { return tab; },
    doTap, fixTargetAt, fixList, openRadialAt, closeRadial, openTodo, flyThen, actPlace, buildSpot, get flyQ() { return flyQ; }, get todoBtn() { return todoBtn; }, get todoEl() { return todoEl; }, jobQueueHTML, openWorker, renderWorkerCard, personAt, hitAt, workerCardClick, get wcard() { return wcard; }, get wcAdd() { return wcAdd; }, get newsLine() { return newsOn() ? newsLine : null; }, get calOT() { return calOT; }, get calOTres() { return calOTres; }, get focusPulse() { return focusPulse; }, get advPick() { return advPick; }, rotateGhost, rotateSel, get placeRot() { return placeRot; }, journalReport, calm, get floaters() { return floaters; },
    setSpeed, setTool(t) { if (!sim || !t) { tool = null; refreshItems(); return false; } if (!Sim.isUnlocked(sim, t)) { sfx('bad'); say('Locked: earn more stars'); return false; } tool = t; moving = null; sel = null; sfx('ui'); refreshItems(); updateGhost(); return true; },
    cancelTool() { cancelPlace(); }, setView3d, get view3d() { return v3on(); }, View3D: () => (typeof View3D !== 'undefined' ? View3D : null), confirmPlace, get pend() { return pend; }, pauseMenu, howToPlay, toTitle, startContinue, autosaveNow, autosaveSoon, refreshContinue, keepCampaignThen, get lastSave() { return lastSave; }, get curSlot() { return curSlot; }, money, sfx, toast, refreshItems, Clarity, advisorDo, refreshAlerts, focusTile, dataModal, dayReport, refreshGoals, get sel() { return sel; }, set sel(v) { sel = v; refreshInspector(); renderWorkerCard(true); } };
})();
