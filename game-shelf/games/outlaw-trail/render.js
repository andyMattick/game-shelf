/* Outlaw Trail — drawing. Everything here only reads the game state; nothing changes the rules, so a 3D view or Unity
 * can replace this file. OTArt: portraits drawn in code (SVG strings). OTRender.Scene: the top-down canvas view of a
 * heist or getaway (tiles, people, horses, cones, tracers, smoke, speech, camera). OTRender.mapSVG: the territory map. */
(function (root) {
  'use strict';
  const C = root.OTContent;
  const TS = 48; // pixels per tile at zoom 1
  const hash = (x, y) => { let h = x * 374761393 + y * 668265263; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };
  // money tokens from the rules' text ({$1400}, a plain number) are formatted here, on screen only
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])).replace(/\{\$(-?\d+)\}/g, (m, n) => '$' + Number(n).toLocaleString());

  // ================= portraits =================
  function portrait(lk, opt) {
    opt = opt || {};
    const id = 'p' + Math.floor(hash(lk.beard * 7 + lk.hatK * 13, (lk.skin || '').length * 31 + (lk.cloth || '').charCodeAt(2)) * 1e9) + '_' + (portrait.n = (portrait.n || 0) + 1); // unique: a gradient in a hidden copy can't be borrowed
    const sk = lk.skin, hr = lk.hair, ht = lk.hat, cl = lk.cloth, bd = lk.band;
    const mood = opt.mood || 'calm';
    const brow = mood === 'hurt' ? 'M38 47 L48 50 M72 47 L62 50' : mood === 'grin' ? 'M38 46 Q43 43 48 46 M62 46 Q67 43 72 46' : 'M38 47 L48 46 M62 46 L72 47';
    const eyeY = 54, eyes = lk.eyes === 1 ? `<path d="M40 ${eyeY} q4 -3 8 0 M62 ${eyeY} q4 -3 8 0" stroke="#2a1a10" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
      : `<ellipse cx="44" cy="${eyeY}" rx="2.6" ry="${mood === 'hurt' ? 1.2 : 2.6}" fill="#2a1a10"/><ellipse cx="66" cy="${eyeY}" rx="2.6" ry="${mood === 'hurt' ? 1.2 : 2.6}" fill="#2a1a10"/>`;
    const mouth = mood === 'grin' ? '<path d="M46 74 Q55 81 64 74" stroke="#5a2a1a" stroke-width="2.5" fill="none" stroke-linecap="round"/>' : mood === 'hurt' ? '<path d="M47 77 Q55 72 63 77" stroke="#5a2a1a" stroke-width="2.5" fill="none" stroke-linecap="round"/>' : '<path d="M47 75 L63 75" stroke="#5a2a1a" stroke-width="2.5" stroke-linecap="round"/>';
    const beard = [
      '',
      `<path d="M40 68 Q55 62 70 68 Q66 73 55 70 Q44 73 40 68Z" fill="${hr}"/>`,
      `<path d="M34 62 Q36 90 55 92 Q74 90 76 62 Q72 76 55 78 Q38 76 34 62Z" fill="${hr}"/><path d="M42 68 Q55 63 68 68 Q62 71 55 69 Q48 71 42 68Z" fill="${hr}"/>`,
      `<path d="M38 70 Q46 64 55 68 Q64 64 72 70 L74 76 Q66 70 55 72 Q44 70 36 76Z" fill="${hr}"/>`][lk.beard || 0];
    const hats = [
      `<path d="M14 40 Q55 30 96 40 Q90 46 55 44 Q20 46 14 40Z" fill="${ht}"/><path d="M30 40 Q32 14 55 14 Q78 14 80 40 Q55 34 30 40Z" fill="${ht}"/><path d="M31 34 Q55 29 79 34 L79 38 Q55 33 31 38Z" fill="rgba(0,0,0,.35)"/><path d="M40 20 Q55 26 70 20" stroke="rgba(0,0,0,.25)" stroke-width="2" fill="none"/>`,
      `<path d="M10 42 Q55 30 100 42 Q92 50 55 47 Q18 50 10 42Z" fill="${ht}"/><path d="M28 42 Q28 18 55 16 Q82 18 82 42 Q55 36 28 42Z" fill="${ht}"/><path d="M29 36 Q55 31 81 36 L81 40 Q55 35 29 40Z" fill="${bd}"/>`,
      `<ellipse cx="55" cy="40" rx="34" ry="7" fill="${ht}"/><path d="M33 40 Q31 18 55 17 Q79 18 77 40Z" fill="${ht}"/><path d="M33 34 L77 34 L77 38 L33 38Z" fill="rgba(0,0,0,.4)"/>`,
      // 3 a derby (bowler)
      `<ellipse cx="55" cy="40" rx="27" ry="5" fill="${ht}"/><path d="M34 40 Q33 15 55 15 Q77 15 76 40Z" fill="${ht}"/><path d="M34 35 Q55 31 76 35 L76 38 Q55 34 34 38Z" fill="rgba(0,0,0,.45)"/><ellipse cx="48" cy="22" rx="8" ry="3" fill="rgba(255,255,255,.12)"/>`,
      // 4 a sombrero
      `<ellipse cx="55" cy="42" rx="52" ry="11" fill="${ht}"/><ellipse cx="55" cy="42" rx="46" ry="8" fill="rgba(0,0,0,.18)"/><path d="M36 42 Q38 8 55 8 Q72 8 74 42Z" fill="${ht}"/><path d="M37 34 Q55 29 73 34 L73 39 Q55 34 37 39Z" fill="${bd}"/><path d="M8 44 Q55 58 102 44" stroke="${bd}" stroke-width="2" fill="none" opacity=".7"/>`,
      // 5 a lady's riding hat with a plume
      `<ellipse cx="52" cy="38" rx="36" ry="7" fill="${ht}" transform="rotate(-8 52 38)"/><path d="M32 38 Q32 18 52 16 Q72 18 72 36Z" fill="${ht}"/><path d="M68 22 Q92 6 100 26 Q88 16 74 28Z" fill="#f6efe0"/><path d="M70 24 Q90 12 96 24" stroke="#c8c0b0" stroke-width="1.5" fill="none"/><path d="M33 33 L71 31 L71 35 L33 37Z" fill="${bd}"/>`,
      // 6 a Ranger's wide brim, pinched crown
      `<path d="M6 42 Q55 32 104 42 Q96 50 55 48 Q14 50 6 42Z" fill="${ht}"/><path d="M30 42 Q30 22 46 14 L55 20 L64 14 Q80 22 80 42 Q55 36 30 42Z" fill="${ht}"/><path d="M31 36 Q55 31 79 36 L79 40 Q55 35 31 40Z" fill="rgba(0,0,0,.35)"/><path d="M50 27 l5 -4 5 4 -5 4z" fill="#e8c35a"/>`][lk.hatK || 0];
    const longHair = lk.long ? `<path d="M31 46 Q26 76 32 96 Q40 92 40 70 Z M79 46 Q84 76 78 96 Q70 92 70 70Z" fill="${hr}"/>` : '';
    const mous = lk.mous ? `<path d="M42 70 Q48 64 55 67 Q62 64 68 70 Q72 74 75 71 Q70 79 62 71 Q55 69 48 71 Q40 79 35 71 Q38 74 42 70Z" fill="${hr}"/>` : '';
    const scar = lk.scar ? '<path d="M66 58 L74 70 M68 62 l3 -1 M70 65 l3 -1" stroke="#8a3a2a" stroke-width="1.8" fill="none"/>' : '';
    const specs = lk.specs ? '<circle cx="44" cy="54" r="6" fill="none" stroke="#3a2a1a" stroke-width="1.6"/><circle cx="66" cy="54" r="6" fill="none" stroke="#3a2a1a" stroke-width="1.6"/><path d="M50 54 L60 54" stroke="#3a2a1a" stroke-width="1.6"/>' : '';
    // Black Bart's flour sack: a cloth hood with two eye holes, under the derby
    const sack = lk.sack ? `<path d="M30 92 Q26 50 34 36 Q55 22 76 36 Q84 50 80 92 Q55 98 30 92Z" fill="#ece3cc"/><path d="M36 80 Q55 86 74 80 M40 44 Q55 40 70 44" stroke="rgba(120,100,70,.35)" stroke-width="2" fill="none"/><ellipse cx="44" cy="55" rx="5" ry="4" fill="#2a1a10"/><ellipse cx="66" cy="55" rx="5" ry="4" fill="#2a1a10"/><circle cx="45" cy="55" r="1.4" fill="#f3e6c8"/><circle cx="67" cy="55" r="1.4" fill="#f3e6c8"/>` : '';
    const role = opt.role && C.ROLES[opt.role];
    const badge = opt.star ? `<path d="M55 100 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1z" fill="#e8c35a" stroke="#8a6a1a" stroke-width="1.5"/>` : '';
    const bandana = opt.mask ? `<path d="M33 66 Q55 60 77 66 L74 84 Q55 96 36 84Z" fill="${bd}"/><path d="M38 70 Q55 66 72 70" stroke="rgba(0,0,0,.25)" stroke-width="2" fill="none"/>` : '';
    const svg = `<svg viewBox="0 0 110 120" class="portrait" role="img" aria-label="${esc(opt.label || 'portrait')}">
      <defs><radialGradient id="${id}b" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="${opt.bg || '#e9cf9d'}"/><stop offset="1" stop-color="${opt.bg2 || '#b8874f'}"/></radialGradient></defs>
      <rect width="110" height="120" rx="12" fill="url(#${id}b)"/>
      <path d="M12 120 Q14 96 38 90 L55 98 L72 90 Q96 96 98 120Z" fill="${cl}"/>
      <path d="M38 90 L55 110 L72 90 L66 88 L55 100 L44 88Z" fill="${bd}"/>
      <rect x="47" y="80" width="16" height="14" fill="${sk}"/>
      <path d="M33 50 Q33 86 55 88 Q77 86 77 50 Q77 30 55 30 Q33 30 33 50Z" fill="${sk}"/>
      <path d="M33 52 Q30 56 34 62 M77 52 Q80 56 76 62" stroke="${sk}" stroke-width="6" stroke-linecap="round"/>
      <path d="M34 46 Q36 34 55 34 Q74 34 76 46 Q70 40 55 40 Q40 40 34 46Z" fill="${hr}"/>
      <path d="${brow}" stroke="${hr}" stroke-width="3" stroke-linecap="round"/>
      ${eyes}<path d="M55 56 Q52 66 55 67" stroke="rgba(90,40,20,.45)" stroke-width="2" fill="none"/>${mouth}${beard}${mous}${scar}${specs}${longHair}${bandana}${sack}${hats}${badge}
      ${role ? `<g transform="translate(78,92)"><circle r="13" fill="${role.color}" stroke="#f6e7c8" stroke-width="2.5"/><text y="5" text-anchor="middle" font-size="14">${role.icon}</text></g>` : ''}
    </svg>`;
    // a locked character: the shape only, in one dark ink (the background stays)
    return opt.sil ? svg.replace(/(fill|stroke)="(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))"/g, (m, k) => `${k}="${k === 'fill' ? '#3a2618' : '#2a1a10'}"`).replace(/<text[^>]*>[^<]*<\/text>/g, '') : svg;
  }

  // ================= the scene =================
  const NPC_LOOK = {
    guard: { body: '#4a5a6a', hat: '#2c343c', star: false }, deputy: { body: '#7a5a3a', hat: '#4a3424', star: true }, pink: { body: '#25262b', hat: '#111214', star: false, bowler: true },
    cav: { body: '#2f4f86', hat: '#22324f', star: false, stripe: '#e3c04a' }, hunter: { body: '#6e5a44', hat: '#3a2e22', star: false, duster: true }, named: { body: '#3b2b22', hat: '#151010', star: false, duster: true },
    teller: { body: '#e8e0cc', hat: null, visor: '#3a7a5a' }, folk: { body: '#9a6a8a', hat: '#6b4a2e' }
  };
  const FOLK = ['#9a6a8a', '#6a8a9a', '#a07a4a', '#7a9a6a', '#b0705a', '#8a7ab0'];

  function Scene(canvas, hooks) {
    const ctx = canvas.getContext('2d');
    let dpr = 1, vw = 0, vh = 0;
    const cam = { x: 0, y: 0, z: 1, follow: true, user: 0, shake: 0 };
    let st = null, sc = null, lastSeq = 0, lastScene = null;
    const fxs = [], bubbles = {}, flash = {}, parts = [];
    let sel = new Set(), hover = null, armed = null, drag = null, hoverInfo = null, intents = [];
    const floats = [];
    let time = 0;

    function resize() {
      dpr = Math.min(2, root.devicePixelRatio || 1);
      const r = canvas.getBoundingClientRect(); vw = r.width; vh = r.height;
      canvas.width = Math.max(1, Math.round(vw * dpr)); canvas.height = Math.max(1, Math.round(vh * dpr));
    }
    function fit(snap) {
      if (!sc) return;
      const ins = hooks.insets ? hooks.insets() : { top: 0, bottom: 0 }, uh = Math.max(200, vh - ins.top - ins.bottom), shift = (ins.top - ins.bottom) / 2;
      if (sc.mode === 'heist') { const z = Math.min(vw / ((sc.w + 0.6) * TS), uh / ((sc.h + 0.4) * TS)); cam.z = Math.max(0.35, Math.min(1.6, z)); cam.x = sc.w * TS / 2; cam.y = sc.h * TS / 2 - shift / cam.z; }
      else { cam.z = Math.max(0.4, Math.min(1.3, uh / ((sc.h + 0.3) * TS))); cam.y = sc.h * TS / 2 - shift / cam.z; followChase(1); }
      if (snap) cam.user = 0;
    }
    function followChase(k) {
      const g = sc.units.filter(u => u.side === 'gang' && !u.out && !u.dead);
      if (!g.length) return;
      const ax = g.reduce((a, u) => a + u.x, 0) / g.length;
      const tx = (ax + 2.5) * TS, minX = vw / 2 / cam.z, maxX = sc.w * TS - vw / 2 / cam.z;
      cam.x += (Math.max(minX, Math.min(maxX, tx)) - cam.x) * k;
    }
    const toScreen = (x, y) => [(x - cam.x) * cam.z + vw / 2, (y - cam.y) * cam.z + vh / 2];
    const toWorld = (sx, sy) => [((sx - vw / 2) / cam.z + cam.x) / TS, ((sy - vh / 2) / cam.z + cam.y) / TS];

    function setState(s) {
      st = s; sc = s && s.scene;
      if (sc !== lastScene) { lastScene = sc; lastSeq = sc && sc.fx.length ? sc.fx[sc.fx.length - 1].seq || 0 : 0; fxs.length = 0; parts.length = 0; floats.length = 0; intents = []; for (const k in bubbles) delete bubbles[k]; sel.clear(); armed = null; if (sc) fit(true); }
    }
    function eatFx() {
      if (!sc) return;
      for (const f of sc.fx) {
        if ((f.seq || 0) <= lastSeq) continue; lastSeq = f.seq || lastSeq;
        hooks.onFx && hooks.onFx(f);
        if (f.k === 'say') { if (f.id) bubbles[f.id] = { text: f.text, until: time + 2.6 }; }
        else if (f.k === 'shot') { fxs.push({ k: 'tracer', x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1, hit: f.hit, t: time, life: 0.22 }); fxs.push({ k: 'flash', x: f.x0, y: f.y0, ang: Math.atan2(f.y1 - f.y0, f.x1 - f.x0), t: time, life: 0.08 }); if (f.hit) { flash[f.to] = time + 0.25; puff(f.x1, f.y1, f.horse ? '#7a4a2a' : '#a02020', 6); } else puff(f.x1 + (hash(f.t, 1) - 0.5), f.y1 + (hash(f.t, 2) - 0.5), '#c9a878', 4); if (!f.hit && hooks.label) floatText(f.x1, f.y1 - 0.6, f.lucky ? 'Lucky!' : 'miss', '#f3e6c8'); }
        else if (f.k === 'boom') { fxs.push({ k: 'boom', x: f.x, y: f.y, t: time, life: f.muffled ? 0.6 : 0.9 }); cam.shake = f.muffled ? 0.25 : 0.6; for (let i = 0; i < (f.muffled ? 12 : 26); i++) parts.push({ x: f.x, y: f.y, vx: (hash(i, f.t) - 0.5) * 7, vy: (hash(f.t, i) - 0.5) * 7, life: 1.4, t: time, c: i % 3 ? '#5a5048' : '#e8a040', r: 0.15 + hash(i, i) * 0.25 }); }
        else if (f.k === 'noise') fxs.push({ k: 'ring', x: f.x, y: f.y, r: f.r, t: time, life: 0.8 });
        else if (f.k === 'grab') floatText(f.x + 0.5, f.y, '+bag', '#f2d36b');
        else if (f.k === 'kick') { cam.shake = Math.max(cam.shake, 0.2); puff(f.x + 0.5, f.y + 0.5, '#b89068', 8); }
        else if (f.k === 'open') floatText(f.x + 0.5, f.y, 'open', '#bfe0a0');
        else if (f.k === 'knock') { const u = byId(f.id); if (u) floatText(u.x, u.y - 0.5, 'out cold', '#f3e6c8'); }
        else if (f.k === 'heal') { const u = byId(f.id); if (u) floatText(u.x, u.y - 0.5, '+1', '#8fe08f'); }
        else if (f.k === 'down') { const u = byId(f.id); if (u) floatText(u.x, u.y - 0.5, 'DOWN', '#ff6a4a'); }
        else if (f.k === 'horse') { const u = byId(f.id); if (u) floatText(u.x, u.y - 0.5, f.dead ? 'horse killed' : 'horse hit', '#ffb07a'); }
        else if (f.k === 'drop') { const u = byId(f.id); if (u) floatText(u.x, u.y - 0.5, 'bag dropped', '#f2d36b'); }
        else if (f.k === 'toss' || f.k === 'fuse') fxs.push({ k: 'spark', x: f.x, y: f.y, t: time, life: f.k === 'fuse' ? 2.5 : 1.2 });
        else if (f.k === 'alarm') cam.shake = Math.max(cam.shake, 0.15);
        else if (f.k === 'card') { const g = sc.units.filter(u => u.side === 'gang' && !u.out && !u.dead); const x = f.x != null ? f.x : g.length ? g.reduce((a, u) => a + u.x, 0) / g.length : sc.w / 2, y = f.y != null ? f.y : g.length ? g.reduce((a, u) => a + u.y, 0) / g.length : sc.h / 2;
          fxs.push({ k: 'cardpop', x, y, text: f.name, t: time, life: 1.6 }); for (let i = 0; i < 14; i++) parts.push({ x, y, vx: Math.cos(i * 0.45) * 2.4, vy: Math.sin(i * 0.45) * 2.4, life: 0.7, t: time, c: i % 2 ? '#ffe27a' : '#f6ead0', r: 0.06 }); }
        else if (f.k === 'cash') { fxs.push({ k: 'banner', text: f.desc + '!', t: time, life: 2.4 }); cam.shake = Math.max(cam.shake, 0.3); }
      }
    }
    function puff(x, y, c, n) { for (let i = 0; i < n; i++) parts.push({ x, y, vx: (hash(i, x * 99) - 0.5) * 2.2, vy: (hash(y * 77, i) - 0.5) * 2.2, life: 0.5, t: time, c, r: 0.06 + hash(i, 3) * 0.08 }); }
    function floatText(x, y, text, c) { fxs.push({ k: 'text', x, y, text, c, t: time, life: 1.2 }); }
    const byId = id => sc && sc.units.find(u => u.id === id);

    // ---------- tiles ----------
    function drawTiles(alpha) {
      const [x0, y0] = toWorld(0, 0), [x1, y1] = toWorld(vw, vh);
      const ax = Math.max(0, Math.floor(x0) - 1), bx = Math.min(sc.w - 1, Math.ceil(x1) + 1), ay = Math.max(0, Math.floor(y0) - 1), by = Math.min(sc.h - 1, Math.ceil(y1) + 1);
      const outside = sc.mode === 'chase' || sc.kind === 'stage';
      // ground first
      for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) ground(x, y, sc.tiles[y][x], outside);
      // things, top to bottom so lower things overlap
      for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) thing(x, y, sc.tiles[y][x]);
      drawCoach();
    }
    function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x * TS, y * TS, w * TS, h * TS); }
    function ground(x, y, c, outside) {
      const px = x * TS, py = y * TS, n = hash(x, y);
      if (c === '.' || c === ',' || c === 'D' || c === 'L' || c === 'S' || c === '$' || c === 'B' || c === '=' || c === 'd' || c === 'h' || c === 'P' || c === 'z' || c === 'T' && !outside) {
        const restricted = c === ',' || isRestrictedAround(x, y, c);
        ctx.fillStyle = restricted ? '#8c5a3c' : '#b88a5c'; ctx.fillRect(px - 0.5, py - 0.5, TS + 1, TS + 1);
        ctx.strokeStyle = restricted ? 'rgba(60,20,10,.35)' : 'rgba(80,50,25,.3)'; ctx.lineWidth = 1;
        for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(px, py + k * TS / 4); ctx.lineTo(px + TS, py + k * TS / 4); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(px + (n * 0.8 + 0.1) * TS, py); ctx.lineTo(px + (n * 0.8 + 0.1) * TS, py + TS / 4); ctx.moveTo(px + ((n * 3) % 1) * TS, py + TS / 2); ctx.lineTo(px + ((n * 3) % 1) * TS, py + 3 * TS / 4); ctx.stroke();
        if (restricted) { ctx.fillStyle = 'rgba(150,30,20,.13)'; ctx.fillRect(px - 0.5, py - 0.5, TS + 1, TS + 1); }
        return;
      }
      if (c === '~') { ctx.fillStyle = '#3f7d8e'; ctx.fillRect(px - 0.5, py - 0.5, TS + 1, TS + 1); ctx.strokeStyle = 'rgba(220,240,240,.35)'; ctx.lineWidth = 2; const o = (time * 12 + n * 40) % TS; ctx.beginPath(); ctx.moveTo(px + 4, py + o * 0.6 + 8); ctx.quadraticCurveTo(px + TS / 2, py + o * 0.6 + 2, px + TS - 4, py + o * 0.6 + 8); ctx.stroke(); return; }
      ctx.fillStyle = sc.mode === 'chase' && sc.kind === 'canyon' ? '#c98a5a' : '#d8b27a'; ctx.fillRect(px - 0.5, py - 0.5, TS + 1, TS + 1);
      ctx.fillStyle = 'rgba(120,80,40,.18)'; for (let k = 0; k < 3; k++) { const a = hash(x * 3 + k, y), b = hash(y * 5 + k, x); ctx.fillRect(px + a * TS, py + b * TS, 2, 2); }
      if (c === 'g') { ctx.fillStyle = 'rgba(110,70,40,.45)'; ctx.fillRect(px, py + TS * 0.2, TS, TS * 0.6); ctx.strokeStyle = 'rgba(70,40,20,.5)'; ctx.beginPath(); ctx.moveTo(px, py + TS * 0.5); ctx.lineTo(px + TS, py + TS * 0.55); ctx.stroke(); }
      if (c === '|') { ctx.fillStyle = '#6b4a2e'; for (let k = 0; k < 3; k++) ctx.fillRect(px + k * TS / 3 + 3, py + TS * 0.15, 6, TS * 0.7); ctx.fillStyle = '#7d7f84'; ctx.fillRect(px, py + TS * 0.28, TS, 4); ctx.fillRect(px, py + TS * 0.66, TS, 4); }
    }
    function isRestrictedAround(x, y, c) { if (c !== 'S' && c !== '$' && c !== 'B' && c !== 'L') return false; return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (sc.tiles[y + dy] || '')[x + dx] === ','); }
    function thing(x, y, c) {
      const px = x * TS, py = y * TS;
      switch (c) {
        case '#': {
          const below = (sc.tiles[y + 1] || '')[x];
          if (sc.mode === 'chase') { ctx.fillStyle = '#8a4f30'; ctx.fillRect(px, py, TS, TS); ctx.fillStyle = 'rgba(255,200,150,.12)'; ctx.fillRect(px, py, TS, TS * 0.25); if (below && below !== '#') { ctx.fillStyle = '#6a3a22'; ctx.fillRect(px, py + TS * 0.7, TS, TS * 0.3); } return; }
          ctx.fillStyle = '#4b2f1f'; ctx.fillRect(px, py, TS, TS);
          ctx.fillStyle = '#6b4630'; ctx.fillRect(px + 2, py + 2, TS - 4, TS * 0.55);
          if (below && below !== '#') { ctx.fillStyle = '#3a2416'; ctx.fillRect(px, py + TS * 0.62, TS, TS * 0.38); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(px, py + TS, TS, 6); }
          return;
        }
        case '=': R(x + 0.02, y + 0.15, 0.96, 0.7, '#6a3e22'); R(x + 0.02, y + 0.15, 0.96, 0.16, '#9a6a3e'); return;
        case 'T': if (sc.mode === 'heist' && sc.kind !== 'stage') { ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.arc(px + TS / 2, py + TS / 2, TS * 0.38, 0, 7); ctx.fill(); ctx.fillStyle = '#9a6a3e'; ctx.beginPath(); ctx.arc(px + TS / 2 - 2, py + TS / 2 - 2, TS * 0.3, 0, 7); ctx.fill(); ctx.fillStyle = '#e9e1c8'; ctx.fillRect(px + TS * 0.4, py + TS * 0.4, 6, 9); } else { R(x + 0.1, y + 0.1, 0.8, 0.8, '#8a6338'); ctx.strokeStyle = '#5a3d20'; ctx.lineWidth = 3; ctx.strokeRect(px + TS * 0.1, py + TS * 0.1, TS * 0.8, TS * 0.8); ctx.beginPath(); ctx.moveTo(px + TS * 0.1, py + TS * 0.1); ctx.lineTo(px + TS * 0.9, py + TS * 0.9); ctx.stroke(); } return;
        case 'r': case 'R': { const s = c === 'R' ? 0.48 : 0.34, n = hash(x, y); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(px + TS / 2 + 3, py + TS * 0.62, TS * s, TS * s * 0.6, 0, 0, 7); ctx.fill(); ctx.fillStyle = c === 'R' ? '#8a6a52' : '#9b7b60'; ctx.beginPath(); ctx.ellipse(px + TS / 2, py + TS / 2, TS * s, TS * s * 0.8, n, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,235,210,.25)'; ctx.beginPath(); ctx.ellipse(px + TS * 0.42, py + TS * 0.4, TS * s * 0.5, TS * s * 0.3, n, 0, 7); ctx.fill(); return; }
        case 'c': ctx.fillStyle = '#4f7a3a'; ctx.fillRect(px + TS * 0.42, py + TS * 0.15, TS * 0.16, TS * 0.7); ctx.fillRect(px + TS * 0.22, py + TS * 0.35, TS * 0.12, TS * 0.25); ctx.fillRect(px + TS * 0.22, py + TS * 0.5, TS * 0.25, TS * 0.1); ctx.fillRect(px + TS * 0.66, py + TS * 0.28, TS * 0.12, TS * 0.25); ctx.fillRect(px + TS * 0.55, py + TS * 0.45, TS * 0.2, TS * 0.1); return;
        case 'D': ctx.fillStyle = '#5a3a22'; ctx.fillRect(px, py, 4, TS); ctx.fillRect(px + TS - 4, py, 4, TS); return;
        // a closed door: you walk through it, nobody sees through it
        case 'd': { const vert = '#'.includes((sc.tiles[y - 1] || '')[x] || '') && '#'.includes((sc.tiles[y + 1] || '')[x] || ''); ctx.fillStyle = '#6e4626';
          if (vert) { ctx.fillRect(px + TS * 0.38, py + 2, TS * 0.24, TS - 4); ctx.fillStyle = '#d8b04a'; ctx.beginPath(); ctx.arc(px + TS / 2, py + TS * 0.62, 3, 0, 7); ctx.fill(); }
          else { ctx.fillRect(px + 2, py + TS * 0.38, TS - 4, TS * 0.24); ctx.fillStyle = '#d8b04a'; ctx.beginPath(); ctx.arc(px + TS * 0.7, py + TS / 2, 3, 0, 7); ctx.fill(); } return; }
        // a hiding spot: a curtained alcove or a closet (dark, with a curtain at its mouth)
        case 'h': ctx.fillStyle = 'rgba(30,18,10,.55)'; ctx.fillRect(px + 2, py + 2, TS - 4, TS - 4); ctx.fillStyle = '#7a2a2a'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(px + 8 + k * (TS - 16) / 3, py + TS / 2, 5, TS * 0.42, 0, 0, 7); ctx.fill(); } ctx.fillStyle = 'rgba(255,230,180,.75)'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('hide', px + TS / 2, py + TS - 5); return;
        case 'P': ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(px + TS / 2 + 4, py + TS / 2 + 5, TS * 0.34, 0, 7); ctx.fill(); ctx.fillStyle = '#cbb894'; ctx.beginPath(); ctx.arc(px + TS / 2, py + TS / 2, TS * 0.34, 0, 7); ctx.fill(); ctx.strokeStyle = '#8a7656'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px + TS / 2, py + TS / 2, TS * 0.25, 0, 7); ctx.stroke(); return;
        case 'z': ctx.fillStyle = '#5a3a22'; for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? '#7a5232' : '#5e3c22'; ctx.fillRect(px, py + k * TS / 4, TS, TS / 4); } return;
        // getaway set pieces: storefronts, the rail crossing and its train, the arroyo and its bridge
        case 'H': { R(x, y, 1, 1, (x + y) % 3 ? '#7a5434' : '#6a4428'); ctx.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 1; k < 4; k++) ctx.fillRect(px, py + k * TS / 4, TS, 2); const edge = y === 1 || y === sc.h - 2; if (edge) { ctx.fillStyle = '#a07a4e'; ctx.fillRect(px, y === 1 ? py + TS - 8 : py, TS, 8); }
          if (y === 0 && x % 5 === 2) { ctx.fillStyle = '#e9d9b0'; ctx.fillRect(px + 4, py + 8, TS * 2 - 8, 16); ctx.fillStyle = '#3a2416'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(['LIVERY', 'SALOON', 'CHURCH'][Math.floor(x / 5) % 3], px + TS, py + 20); } return; }
        case 'A': R(x, y, 1, 1, '#6b4128'); ctx.fillStyle = '#4a2a16'; ctx.fillRect(px + TS * 0.15, py, TS * 0.7, TS); ctx.fillStyle = 'rgba(90,140,150,.5)'; ctx.fillRect(px + TS * 0.4, py, TS * 0.2, TS); return;
        case 'b': R(x, y, 1, 1, '#9a7448'); ctx.strokeStyle = '#5e3e20'; ctx.lineWidth = 2; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(px + k * TS / 5, py); ctx.lineTo(px + k * TS / 5, py + TS); ctx.stroke(); } if (((sc.tiles[y - 1] || '')[x]) === 'A') R(x, y, 1, 0.1, '#3a2416'); if (((sc.tiles[y + 1] || '')[x]) === 'A') R(x, y + 0.9, 1, 0.1, '#3a2416'); return;
        case 'v': ctx.fillStyle = '#6b4a2e'; for (let k = 0; k < 3; k++) ctx.fillRect(px + TS * 0.15, py + k * TS / 3 + 3, TS * 0.7, 6); ctx.fillStyle = '#7d7f84'; ctx.fillRect(px + TS * 0.28, py, 4, TS); ctx.fillRect(px + TS * 0.66, py, 4, TS); return;
        case 'Y': R(x + 0.08, y, 0.84, 1, y % 3 === 0 ? '#2a2a2e' : '#7a2a1e'); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(px + TS * 0.12, py + 2, TS * 0.76, 4); if (y % 3 === 0) { ctx.fillStyle = '#c8c0a0'; ctx.fillRect(px + TS * 0.3, py + TS * 0.3, TS * 0.4, TS * 0.4); } return;
        case 'L': if (sc.iron && sc.iron.includes(x + ',' + y)) { R(x, y + 0.08, 1, 0.84, '#5a6066'); ctx.fillStyle = '#9aa2a8'; for (const [rx, ry] of [[0.18, 0.2], [0.82, 0.2], [0.18, 0.8], [0.82, 0.8]]) { ctx.beginPath(); ctx.arc(px + TS * rx, py + TS * ry, 2.5, 0, 7); ctx.fill(); } ctx.strokeStyle = '#33383c'; ctx.lineWidth = 2; ctx.strokeRect(px + 3, py + TS * 0.08 + 3, TS - 6, TS * 0.84 - 6); return; }
          R(x, y + 0.1, 1, 0.8, '#7a4a26'); ctx.strokeStyle = '#4a2a14'; ctx.lineWidth = 2; ctx.strokeRect(px + 3, py + TS * 0.1 + 3, TS - 6, TS * 0.8 - 6); ctx.fillStyle = '#d8b04a'; ctx.beginPath(); ctx.arc(px + TS * 0.72, py + TS / 2, 4, 0, 7); ctx.fill(); return;
        case 'S': case 'B': case '$': loot(x, y, c); return;
        case 'E': if (sc.mode === 'heist') horse(px + TS / 2, py + TS / 2, 0, '#7a4a2a', true); else { ctx.fillStyle = y % 2 ? 'rgba(255,255,255,.35)' : 'rgba(30,20,10,.35)'; ctx.fillRect(px + TS * 0.4, py, TS * 0.2, TS); } return;
        case 'w': R(x + 0.05, y + 0.2, 0.9, 0.6, '#8a6a42'); ctx.fillStyle = '#efe6cc'; ctx.beginPath(); ctx.ellipse(px + TS / 2, py + TS / 2, TS * 0.42, TS * 0.26, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#3a2a1a'; for (const dx of [0.15, 0.85]) for (const dy of [0.2, 0.8]) { ctx.fillRect(px + dx * TS - 4, py + dy * TS - 3, 8, 6); } return;
        case 'h': horse(px + TS / 2, py + TS / 2, 0.4, '#5a3a22', false, true); return;
      }
    }
    function loot(x, y, c) {
      const L = sc.loot.find(l => l.x === x && l.y === y), px = x * TS, py = y * TS;
      if (c === 'S') { R(x + 0.06, y + 0.06, 0.88, 0.88, '#3c4248'); ctx.fillStyle = '#58616a'; ctx.fillRect(px + 6, py + 6, TS - 12, TS * 0.3); ctx.strokeStyle = '#c9b46a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px + TS / 2, py + TS * 0.62, TS * 0.16, 0, 7); ctx.stroke(); if (L && L.open) { ctx.fillStyle = '#1a1c1e'; ctx.fillRect(px + 8, py + TS * 0.4, TS - 16, TS * 0.45); } }
      else if (c === 'B') { R(x + 0.12, y + 0.22, 0.76, 0.6, '#6a4424'); ctx.fillStyle = '#b08a3a'; ctx.fillRect(px + TS * 0.12, py + TS * 0.34, TS * 0.76, 4); ctx.fillRect(px + TS * 0.12, py + TS * 0.66, TS * 0.76, 4); if (L && L.open) { ctx.fillStyle = '#2a1a0a'; ctx.fillRect(px + TS * 0.18, py + TS * 0.22, TS * 0.64, TS * 0.12); } }
      else { R(x + 0.1, y + 0.15, 0.8, 0.7, '#5c3a20'); ctx.fillStyle = '#8a5a30'; ctx.fillRect(px + TS * 0.14, py + TS * 0.2, TS * 0.72, TS * 0.22); ctx.fillStyle = '#c9a050'; ctx.fillRect(px + TS * 0.45, py + TS * 0.27, 6, 3); }
      if (L && !L.open && L.lock === 'dyn') { ctx.fillStyle = '#b23a2a'; ctx.fillRect(px + 4, py + TS * 0.08, TS - 8, 5); ctx.fillStyle = '#f2e6c8'; ctx.beginPath(); ctx.arc(px + TS * 0.78, py + TS * 0.24, TS * 0.13, 0, 7); ctx.fill(); ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px + TS * 0.78, py + TS * 0.24); ctx.lineTo(px + TS * 0.78, py + TS * 0.15); ctx.moveTo(px + TS * 0.78, py + TS * 0.24); ctx.lineTo(px + TS * 0.84, py + TS * 0.27); ctx.stroke(); }
      if (L && !L.open && L.lock === 'key') { ctx.fillStyle = '#e8c34a'; ctx.beginPath(); ctx.arc(px + TS / 2, py + TS * 0.48, 4, 0, 7); ctx.fill(); ctx.fillRect(px + TS / 2 - 1.5, py + TS * 0.48, 3, 8); }
      if (L && L.burnt && L.open) { ctx.fillStyle = 'rgba(20,14,10,.45)'; ctx.fillRect(px + 4, py + 4, TS - 8, TS - 8); }
      if (L) {
        for (let i = 0; i < Math.min(4, L.bags) && L.open; i++) bag(px + TS * (0.25 + 0.17 * i), py + TS * 0.85, 0.55);
        if (!L.open && L.work > 0) { ctx.strokeStyle = '#f2d36b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(px + TS / 2, py + TS / 2, TS * 0.42, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * L.work / L.need); ctx.stroke(); }
      }
    }
    function bag(x, y, s) { s = s || 1; ctx.fillStyle = '#c9b07a'; ctx.beginPath(); ctx.ellipse(x, y, 8 * s, 9 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x - 4 * s, y - 11 * s, 8 * s, 4 * s); ctx.fillStyle = '#4a7a3a'; ctx.font = `bold ${Math.round(10 * s)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('$', x, y + 4 * s); }
    function drawCoach() {
      let ax = 99, ay = 99, bx = -1, by = -1; for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (sc.tiles[y][x] === 'K') { ax = Math.min(ax, x); ay = Math.min(ay, y); bx = Math.max(bx, x); by = Math.max(by, y); }
      if (bx < 0) return;
      const px = ax * TS, py = ay * TS, w = (bx - ax + 1) * TS, h = (by - ay + 1) * TS;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(px + 6, py + 10, w, h);
      ctx.fillStyle = '#2a1a10'; for (const [wx, wy] of [[0.1, 0], [0.9, 0], [0.1, 1], [0.9, 1]]) { ctx.fillRect(px + wx * w - 8, py + wy * h - 6, 16, 12); }
      ctx.fillStyle = '#8e2a20'; ctx.fillRect(px + 4, py + 6, w - 8, h - 12);
      ctx.fillStyle = '#d4a84a'; ctx.fillRect(px + 4, py + 6, w - 8, 5); ctx.fillRect(px + 4, py + h - 11, w - 8, 5);
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(px + w * 0.25, py + 14, w * 0.5, h - 28);
      horse(px - TS * 0.7, py + TS * 0.5, Math.PI, '#6a4428', true); horse(px - TS * 0.7, py + h - TS * 0.5, Math.PI, '#4a3020', true);
    }
    function horse(x, y, ang, c, standing, dead) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(3, 5, TS * 0.42, TS * 0.18, 0, 0, 7); ctx.fill();
      ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, TS * 0.36, TS * 0.16, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(TS * 0.36, dead ? TS * 0.12 : 0, TS * 0.14, TS * 0.08, dead ? 0.8 : 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(-TS * 0.42, -2, TS * 0.1, 4);
      ctx.restore();
    }

    // ---------- people ----------
    function lookOf(u) {
      if (u.side === 'gang') { const o = st.crew.find(c => c.id === u.oid); return o ? { body: o.look.cloth, hat: o.look.hat, skin: o.look.skin, band: o.look.band, ring: C.ROLES[u.k].color } : u.look ? Object.assign({ ring: '#e0503a' }, u.look) : { body: '#777', hat: '#333', skin: '#d9a77a', ring: '#e0503a' }; }
      const L = NPC_LOOK[u.k] || NPC_LOOK.folk;
      return Object.assign({ skin: ['#f1c9a5', '#c68863', '#e0ac85', '#9c6644'][parseInt(u.id.slice(1)) % 4] }, L, u.k === 'folk' ? { body: FOLK[parseInt(u.id.slice(1)) % FOLK.length] } : {});
    }
    function drawUnit(u, alpha) {
      const x = (u.px + (u.x - u.px) * alpha) * TS, y = (u.py + (u.y - u.py) * alpha) * TS;
      const L = lookOf(u), moving = !!u.path && !u.down;
      const down = u.down || u.dead || u.st === 'dead' || u.st === 'out';
      ctx.save(); ctx.translate(x, y);
      if (u.side === 'gang' && !u.out) {
        if (sel.has(u.id)) { ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -time * 20; ctx.beginPath(); ctx.ellipse(0, 6, TS * 0.42, TS * 0.3, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
        ctx.strokeStyle = L.ring; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 6, TS * 0.32, TS * 0.22, 0, 0, 7); ctx.stroke();
      }
      if (hover === u.id && !down) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, TS * 0.45, 0, 7); ctx.stroke(); }
      const bob = moving ? Math.sin(time * 14 + x) * 2 : 0;
      if (u.mounted && !down) {
        horse(0, 4, u.face, u.horse === 1 ? '#6a3a22' : '#7a4a2a', false);
        if (moving) { ctx.save(); ctx.rotate(u.face); for (const s of [-1, 1]) { ctx.fillStyle = '#4a2a14'; ctx.fillRect(Math.sin(time * 18) * 8 * s - 2, 10 * s - 2 + 4, 5, 4); } ctx.restore(); }
      }
      ctx.fillStyle = 'rgba(0,0,0,.25)'; if (!u.mounted || down) { ctx.beginPath(); ctx.ellipse(2, 8, TS * 0.26, TS * 0.12, 0, 0, 7); ctx.fill(); }
      const fl = flash[u.id] && flash[u.id] > time;
      if (down) {
        ctx.rotate(u.face + Math.PI / 2);
        if (u.dead || u.st === 'dead') { ctx.fillStyle = 'rgba(120,10,10,.45)'; ctx.beginPath(); ctx.ellipse(4, 2, TS * 0.3, TS * 0.2, 0.4, 0, 7); ctx.fill(); }
        ctx.fillStyle = L.body; ctx.fillRect(-TS * 0.14, -TS * 0.3, TS * 0.28, TS * 0.5);
        ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(0, -TS * 0.34, TS * 0.11, 0, 7); ctx.fill();
        if (L.hat) { ctx.fillStyle = L.hat; ctx.beginPath(); ctx.ellipse(TS * 0.25, -TS * 0.4, TS * 0.16, TS * 0.1, 0.5, 0, 7); ctx.fill(); }
        ctx.restore();
        if (u.st === 'out') { ctx.fillStyle = '#fff6d8'; ctx.font = 'bold 13px sans-serif'; ctx.fillText('z', x + 10, y - 10 - Math.sin(time * 3) * 3); ctx.fillText('z', x + 17, y - 18 - Math.cos(time * 3) * 3); }
        if (u.down && !u.dead) { ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(x, y, TS * 0.45 + Math.sin(time * 5) * 3, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
        return;
      }
      ctx.rotate(u.face);
      // arms and gun
      const drawn = u.side === 'law' ? u.st === 'alert' : (sc.combat && !u.hold && u.side === 'gang');
      ctx.fillStyle = L.body; ctx.strokeStyle = L.body; ctx.lineWidth = 6; ctx.lineCap = 'round';
      if (drawn) { ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(TS * 0.34, 3); ctx.stroke(); ctx.fillStyle = '#2a2a2a'; ctx.fillRect(TS * 0.3, 0, u.k === 'sniper' || u.k === 'cav' ? TS * 0.36 : TS * 0.18, 4); }
      else if (u.st === 'flee') { ctx.beginPath(); ctx.moveTo(-2, -8); ctx.lineTo(-6, -TS * 0.36); ctx.moveTo(-2, 8); ctx.lineTo(-6, TS * 0.36); ctx.stroke(); }
      else { const sw = moving ? Math.sin(time * 14) * 5 : 0; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6 + sw, -12); ctx.moveTo(0, 9); ctx.lineTo(6 - sw, 12); ctx.stroke(); }
      // body
      ctx.fillStyle = fl ? '#ff6a5a' : L.body; ctx.beginPath(); ctx.ellipse(0, 0, TS * 0.18, TS * 0.25 + bob * 0.3, 0, 0, 7); ctx.fill();
      if (L.duster) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(-4, 0, TS * 0.2, TS * 0.27, 0, 0, 7); ctx.fill(); }
      if (L.stripe) { ctx.fillStyle = L.stripe; ctx.fillRect(-TS * 0.12, -2, TS * 0.24, 4); }
      if (u.side === 'gang' && L.band) { ctx.fillStyle = L.band; ctx.beginPath(); ctx.ellipse(4, 0, 4, TS * 0.12, 0, 0, 7); ctx.fill(); }
      if (L.star) { ctx.fillStyle = '#e8c35a'; ctx.beginPath(); ctx.arc(3, -5, 3.2, 0, 7); ctx.fill(); }
      // head and hat
      ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(2, 0, TS * 0.12, 0, 7); ctx.fill();
      if (L.hat) {
        ctx.fillStyle = L.hat;
        if (L.bowler) { ctx.beginPath(); ctx.arc(1, 0, TS * 0.15, 0, 7); ctx.fill(); }
        else { ctx.beginPath(); ctx.ellipse(1, 0, TS * 0.2, TS * 0.22, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 0, TS * 0.1, TS * 0.12, 0, 0, 7); ctx.fill(); }
      } else if (L.visor) { ctx.fillStyle = L.visor; ctx.beginPath(); ctx.ellipse(6, 0, 5, TS * 0.12, 0, -1.5, 1.5); ctx.fill(); }
      ctx.restore();
      // bags carried
      if (u.bags) for (let i = 0; i < Math.min(u.bags, 4); i++) bag(x - 12 + i * 8, y + 16, 0.5);
      // action progress
      if (u.busy && u.busy.need < 1e8) { ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, TS * 0.36, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * Math.min(1, u.busy.prog / u.busy.need)); ctx.stroke(); }
      // health pips for the gang and hurt lawmen
      if (u.side === 'gang' || (u.side === 'law' && u.hp < u.max)) {
        for (let i = 0; i < u.max; i++) { ctx.fillStyle = i < u.hp ? (u.side === 'gang' ? '#8fe08f' : '#ff8a6a') : 'rgba(0,0,0,.45)'; ctx.fillRect(x - u.max * 4 + i * 8, y - TS * 0.5, 6, 4); }
      }
      if (u.side === 'law' && u.st === 'look') { ctx.fillStyle = '#ffd34a'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('?', x, y - TS * 0.55); }
      if (u.side === 'law' && u.st === 'alert' && sc.mode === 'heist') { ctx.fillStyle = '#ff5a3a'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', x, y - TS * 0.55); }
      if (u.st === 'talk') { ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('💬', x, y - TS * 0.55); }
      if (u.side === 'gang' && u.hold && sc.combat) { ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🤫', x + 16, y - 14); }
      if (u.name && u.k === 'named') { ctx.fillStyle = '#ffd0a0'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(u.name, x, y + TS * 0.62); }
    }
    // vision cones: rays cast across the cone, stopped by walls
    function drawCone(u) {
      if (sc.alarm || sc.mode !== 'heist' || !u.active || ['out', 'dead', 'gone', 'flee', 'hide'].includes(u.st)) return;
      const R0 = u.sight, a0 = u.face - Math.PI / 4, n = 14, pts = [[u.x, u.y]];
      for (let i = 0; i <= n; i++) {
        const a = a0 + i * (Math.PI / 2) / n; let d = 0.2;
        while (d < R0) { const x = u.x + Math.cos(a) * d, y = u.y + Math.sin(a) * d; const c = (sc.tiles[Math.floor(y)] || '')[Math.floor(x)]; if (c == null || '#LRK'.includes(c)) break; d += 0.15; }
        pts.push([u.x + Math.cos(a) * d, u.y + Math.sin(a) * d]);
      }
      const seeing = u.seeing, dim = u.st === 'talk';
      ctx.fillStyle = dim ? 'rgba(180,200,255,.07)' : seeing ? (u.side === 'law' ? 'rgba(255,90,50,.30)' : 'rgba(255,200,40,.28)') : u.side === 'law' ? 'rgba(255,240,200,.17)' : 'rgba(220,235,255,.12)';
      ctx.beginPath(); ctx.moveTo(pts[0][0] * TS, pts[0][1] * TS); for (const p of pts.slice(1)) ctx.lineTo(p[0] * TS, p[1] * TS); ctx.closePath(); ctx.fill();
      if (seeing) { ctx.strokeStyle = u.side === 'law' ? 'rgba(255,90,50,.6)' : 'rgba(255,200,40,.5)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
    function drawPaths() {
      for (const u of sc.units) if (u.side === 'gang' && u.path && u.path.length && sel.has(u.id)) {
        ctx.strokeStyle = 'rgba(255,233,168,.75)'; ctx.lineWidth = 2; ctx.setLineDash([5, 6]);
        ctx.beginPath(); ctx.moveTo(u.x * TS, u.y * TS); for (const p of u.path) ctx.lineTo(p[0] * TS, p[1] * TS); ctx.stroke(); ctx.setLineDash([]);
        const e = u.path[u.path.length - 1]; ctx.fillStyle = 'rgba(255,233,168,.8)'; ctx.beginPath(); ctx.arc(e[0] * TS, e[1] * TS, 5, 0, 7); ctx.fill();
      }
      // queued orders (Shift+right-click): a dotted line from where they're going now to each next stop, numbered
      for (const u of sc.units) if (u.side === 'gang' && u.q && u.q.length && !u.out && !u.dead) {
        let p = u.path && u.path.length ? u.path[u.path.length - 1] : u.ord && u.ord.x != null ? [u.ord.x + 0.5, u.ord.y + 0.5] : [u.x, u.y];
        ctx.strokeStyle = sel.has(u.id) ? 'rgba(255,233,168,.85)' : 'rgba(255,233,168,.4)'; ctx.lineWidth = 2; ctx.setLineDash([2, 5]);
        u.q.forEach((o, i) => { if (o.x == null) return; const q = [Math.floor(o.x) + 0.5, Math.floor(o.y) + 0.5]; ctx.beginPath(); ctx.moveTo(p[0] * TS, p[1] * TS); ctx.lineTo(q[0] * TS, q[1] * TS); ctx.stroke();
          ctx.fillStyle = 'rgba(255,233,168,.9)'; ctx.beginPath(); ctx.arc(q[0] * TS, q[1] * TS, 8, 0, 7); ctx.fill(); ctx.fillStyle = '#2a1a10'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), q[0] * TS, q[1] * TS + 4); p = q; });
        ctx.setLineDash([]);
      }
      if (st.phase === 'heist' && sc.mode === 'heist') for (const u of sc.units) if (u.side === 'law' && u.route && u.st === 'calm' && st.crew.some(o => o.status === 'ok' && o.role === 'scout' && sc.units.some(g => g.oid === o.id))) {
        ctx.strokeStyle = 'rgba(120,200,255,.35)'; ctx.lineWidth = 2; ctx.setLineDash([2, 6]); ctx.beginPath(); u.route.forEach((p, i) => i ? ctx.lineTo(p[0] * TS + TS / 2, p[1] * TS + TS / 2) : ctx.moveTo(p[0] * TS + TS / 2, p[1] * TS + TS / 2)); if (u.route.length > 2) ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    function drawFx() {
      for (let i = fxs.length - 1; i >= 0; i--) {
        const f = fxs[i], k = (time - f.t) / f.life; if (k >= 1) { fxs.splice(i, 1); continue; }
        if (f.k === 'tracer') { ctx.strokeStyle = `rgba(255,240,180,${1 - k})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(f.x0 * TS, f.y0 * TS); ctx.lineTo((f.x0 + (f.x1 - f.x0) * Math.min(1, k * 3)) * TS, (f.y0 + (f.y1 - f.y0) * Math.min(1, k * 3)) * TS); ctx.stroke(); }
        else if (f.k === 'flash') { ctx.save(); ctx.translate(f.x * TS, f.y * TS); ctx.rotate(f.ang); ctx.fillStyle = `rgba(255,220,120,${1 - k})`; ctx.beginPath(); ctx.moveTo(TS * 0.3, -5); ctx.lineTo(TS * 0.6, 0); ctx.lineTo(TS * 0.3, 5); ctx.fill(); ctx.restore(); }
        else if (f.k === 'boom') { ctx.fillStyle = `rgba(255,${180 - k * 120},60,${0.8 * (1 - k)})`; ctx.beginPath(); ctx.arc(f.x * TS, f.y * TS, TS * (0.5 + k * 1.8), 0, 7); ctx.fill(); ctx.strokeStyle = `rgba(255,255,220,${1 - k})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.x * TS, f.y * TS, TS * (0.3 + k * 2.4), 0, 7); ctx.stroke(); }
        else if (f.k === 'ring') { ctx.strokeStyle = `rgba(255,230,160,${0.6 * (1 - k)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x * TS, f.y * TS, TS * f.r * k, 0, 7); ctx.stroke(); }
        else if (f.k === 'text') { ctx.fillStyle = f.c; ctx.globalAlpha = 1 - k; ctx.font = 'bold 15px "Barlow Semi Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,15,5,.8)'; ctx.strokeText(f.text, f.x * TS, (f.y - k * 0.6) * TS); ctx.fillText(f.text, f.x * TS, (f.y - k * 0.6) * TS); ctx.globalAlpha = 1; }
        else if (f.k === 'cardpop') { const s = 1 + Math.min(1, k * 4) * 0.2; ctx.globalAlpha = Math.min(1, 2 * (1 - k)); ctx.font = `bold ${Math.round(20 * s)}px "Rye", Georgia, serif`; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(40,20,5,.9)'; ctx.strokeText(f.text, f.x * TS, (f.y - 0.9 - k * 0.8) * TS); ctx.fillStyle = '#ffe27a'; ctx.fillText(f.text, f.x * TS, (f.y - 0.9 - k * 0.8) * TS); ctx.strokeStyle = `rgba(255,226,122,${0.8 * (1 - k)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x * TS, f.y * TS, TS * (0.4 + k * 1.6), 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
        else if (f.k === 'banner') continue;
        else if (f.k === 'spark') { ctx.fillStyle = `rgba(255,${200 + 55 * Math.sin(time * 40)},80,1)`; ctx.beginPath(); ctx.arc(f.x * TS, f.y * TS, 3 + Math.random() * 3, 0, 7); ctx.fill(); }
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i], k = (time - p.t) / p.life; if (k >= 1) { parts.splice(i, 1); continue; }
        ctx.fillStyle = p.c; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc((p.x + p.vx * k * p.life) * TS, (p.y + p.vy * k * p.life) * TS, p.r * TS * (1 + k), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      }
    }
    function drawBubbles(alpha) {
      ctx.font = '600 14px "Barlow Semi Condensed", sans-serif'; ctx.textAlign = 'center';
      for (const id in bubbles) {
        const b = bubbles[id]; if (b.until < time) { delete bubbles[id]; continue; }
        const u = byId(id); if (!u) continue;
        const x = (u.px + (u.x - u.px) * alpha) * TS, y = (u.py + (u.y - u.py) * alpha) * TS - TS * 0.85;
        const w = ctx.measureText(b.text).width + 14;
        ctx.fillStyle = u.side === 'gang' ? 'rgba(255,248,230,.95)' : u.side === 'law' ? 'rgba(255,225,210,.95)' : 'rgba(240,240,255,.95)';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y - 14, w, 22, 8) : ctx.rect(x - w / 2, y - 14, w, 22); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 5, y + 8); ctx.lineTo(x, y + 14); ctx.lineTo(x + 5, y + 8); ctx.fill();
        ctx.fillStyle = '#2a1a10'; ctx.fillText(b.text, x, y + 2);
      }
    }
    function drawDrops() { for (const d of sc.drops) if (!d.gone) { bag(d.x * TS, d.y * TS, 0.9); ctx.strokeStyle = `rgba(255,220,120,${0.5 + 0.4 * Math.sin(time * 6)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(d.x * TS, d.y * TS, 14, 0, 7); ctx.stroke(); } }
    function drawBombs() { for (const b of sc.bombs) if (!b.done) { ctx.fillStyle = '#b23a2a'; ctx.fillRect(b.x * TS - 4, b.y * TS - 9, 8, 18); ctx.fillStyle = `rgba(255,${200 + 55 * Math.sin(time * 40)},80,1)`; ctx.beginPath(); ctx.arc(b.x * TS, b.y * TS - 11, 4, 0, 7); ctx.fill(); } }
    // smoke bombs (a card): a soft grey cloud under the people and a wisp over them
    function drawSmokes() { for (const s of sc.smokes || []) { const left = (s.until - sc.t) / 20; if (left <= 0) continue; const a = Math.min(1, left / 2); for (let i = 0; i < 7; i++) { const ang = i * 0.9 + time * 0.15, rr = s.r * (0.55 + 0.25 * Math.sin(time * 0.7 + i)); ctx.fillStyle = `rgba(150,142,132,${0.42 * a})`; ctx.beginPath(); ctx.arc((s.x + Math.cos(ang) * s.r * 0.4) * TS, (s.y + Math.sin(ang) * s.r * 0.4) * TS, rr * TS * 0.75, 0, 7); ctx.fill(); } } }
    function drawSmokeTops() { for (const s of sc.smokes || []) { const left = (s.until - sc.t) / 20; if (left <= 0) continue; const a = Math.min(1, left / 2); for (let i = 0; i < 4; i++) { const ang = -i * 1.3 + time * 0.25; ctx.fillStyle = `rgba(190,184,176,${0.28 * a})`; ctx.beginPath(); ctx.arc((s.x + Math.cos(ang) * s.r * 0.5) * TS, (s.y + Math.sin(ang) * s.r * 0.5) * TS, s.r * TS * 0.5, 0, 7); ctx.fill(); } } }
    // a poker hand cashed in: big words across the middle of the screen
    function drawBanners() { for (const f of fxs) { if (f.k !== 'banner') continue; const k = (time - f.t) / f.life; if (k >= 1) continue; ctx.globalAlpha = Math.min(1, 3 * (1 - k)); ctx.font = `${Math.round(Math.min(44, vw / 14))}px "Rye", Georgia, serif`; ctx.textAlign = 'center'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(40,20,5,.92)'; ctx.strokeText(f.text, vw / 2, vh * 0.36); ctx.fillStyle = '#ffe27a'; ctx.fillText(f.text, vw / 2, vh * 0.36); ctx.globalAlpha = 1; } }
    // intents (help.js): a dashed arrow from a lawman to where he is heading or who he is after
    function drawIntents() {
      for (const it of intents) {
        const u = sc.units.find(x => x.id === it.id); if (!u || !it.to || u.st === 'gone' || u.dead) continue;
        const x0 = u.x * TS, y0 = u.y * TS, x1 = it.to.x * TS, y1 = it.to.y * TS, d = Math.hypot(x1 - x0, y1 - y0); if (d < TS * 0.8) continue;
        const ang = Math.atan2(y1 - y0, x1 - x0), ex = x1 - Math.cos(ang) * TS * 0.35, ey = y1 - Math.sin(ang) * TS * 0.35;
        ctx.save(); ctx.strokeStyle = u.st === 'alert' ? 'rgba(255,110,80,.85)' : 'rgba(255,214,120,.8)'; ctx.lineWidth = 2.5 / Math.max(0.6, cam.z); ctx.setLineDash([7, 5]); ctx.lineDashOffset = -time * 18;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath(); ctx.moveTo(ex + Math.cos(ang) * 9, ey + Math.sin(ang) * 9); ctx.lineTo(ex + Math.cos(ang + 2.5) * 9, ey + Math.sin(ang + 2.5) * 9); ctx.lineTo(ex + Math.cos(ang - 2.5) * 9, ey + Math.sin(ang - 2.5) * 9); ctx.fill(); ctx.restore();
      }
    }
    // money that moves: "+$600" rising from where it happened
    function drawFloats() {
      for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i], k = (time - f.t) / 1.6; if (k >= 1) { floats.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, 2.5 * (1 - k)); ctx.font = 'bold 20px "Barlow Semi Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,18,10,.9)';
        const y = f.y * TS - 18 - k * 46; ctx.strokeText(f.text, f.x * TS, y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x * TS, y); ctx.globalAlpha = 1; }
    }
    function drawHover() {
      if (!hoverInfo) return;
      const { x, y, text, color } = hoverInfo;
      ctx.font = 'bold 16px "Barlow Semi Condensed", sans-serif'; ctx.textAlign = 'left';
      const w = ctx.measureText(text).width + 12;
      ctx.fillStyle = 'rgba(30,18,10,.85)'; ctx.fillRect(x * TS + 14, y * TS - 30, w, 24);
      ctx.fillStyle = color || '#ffe9a8'; ctx.fillText(text, x * TS + 20, y * TS - 12);
    }
    function frame(alpha, dt) {
      time += dt;
      if (!sc) return;
      eatFx();
      if (sc.mode === 'chase' && cam.follow && cam.user <= 0) followChase(Math.min(1, dt * 3));
      if (cam.user > 0) cam.user -= dt;
      cam.shake = Math.max(0, cam.shake - dt);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = sc.mode === 'chase' ? '#b98a58' : '#2a1d14'; ctx.fillRect(0, 0, vw, vh);
      const sx = cam.shake ? (Math.random() - 0.5) * cam.shake * 18 : 0, sy = cam.shake ? (Math.random() - 0.5) * cam.shake * 18 : 0;
      ctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (vw / 2 - cam.x * cam.z + sx), dpr * (vh / 2 - cam.y * cam.z + sy));
      drawTiles(alpha);
      for (const u of sc.units) if (u.side !== 'gang') drawCone(u);
      drawSmokes(); drawPaths(); drawDrops(); drawBombs();
      const order = sc.units.filter(u => !u.out && u.st !== 'gone').sort((a, b) => (a.down || a.st === 'dead' || a.st === 'out' ? -1 : 0) - (b.down || b.st === 'dead' || b.st === 'out' ? -1 : 0) || a.y - b.y);
      for (const u of order) drawUnit(u, alpha);
      if (hooks.badges) drawBadges(alpha);
      if (sc.mode === 'chase') dust(alpha);
      drawIntents(); drawFx(); drawBubbles(alpha); drawFloats(); drawHover();
      drawSmokeTops();
      if (sc.mode === 'chase') { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); edgeGlow(); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); drawBanners();
      if (armed) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.strokeStyle = 'rgba(255,200,80,.6)'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, vw - 6, vh - 6); }
    }
    // big number badges over each outlaw (1-5, the same as the crew cards and the keys), or over the Marshal's men
    function drawBadges(alpha) {
      const side = hooks.badges === 'law' ? 'law' : 'gang';
      const list = side === 'gang' ? sc.units.filter(u => u.side === 'gang') : sc.units.filter(u => u.side === 'law' && u.active && !u.fixed && !['out', 'dead', 'gone'].includes(u.st));
      list.forEach((u, i) => {
        if (u.out || u.dead || u.st === 'gone' || i > 8) return;
        const x = (u.px + (u.x - u.px) * alpha) * TS - TS * 0.42, y = (u.py + (u.y - u.py) * alpha) * TS - TS * 0.42, on = sel.has(u.id), r = Math.max(9, 11 / Math.max(0.6, cam.z));
        ctx.fillStyle = side === 'law' ? (on ? '#ffe9a8' : 'rgba(122,42,26,.92)') : on ? '#ffe9a8' : u.down ? '#c8301e' : 'rgba(29,20,14,.88)';
        ctx.strokeStyle = side === 'law' ? '#e8c35a' : C.ROLES[u.k] ? C.ROLES[u.k].color : '#e8c35a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = on ? '#2a1a10' : '#fff3dc'; ctx.font = `bold ${Math.round(r * 1.25)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y + 1); ctx.textBaseline = 'alphabetic';
      });
    }
    function dust(alpha) { for (const u of sc.units) if (u.mounted && u.path && !u.out && u.active !== false) { const x = (u.px + (u.x - u.px) * alpha), y = (u.py + (u.y - u.py) * alpha); if (Math.random() < 0.35) parts.push({ x: x - Math.cos(u.face) * 0.5, y: y - Math.sin(u.face) * 0.5 + 0.2, vx: -Math.cos(u.face) * 0.8, vy: (Math.random() - 0.5) * 0.6, life: 0.7, t: time, c: 'rgba(210,180,130,.6)', r: 0.1 }); } }
    function edgeGlow() {
      const posse = sc.units.filter(u => u.side === 'law' && u.active && u.st === 'alert');
      const [lx] = toWorld(0, 0);
      const behind = posse.filter(p => p.x < lx).length;
      if (behind) { const g = ctx.createLinearGradient(0, 0, 60, 0); g.addColorStop(0, 'rgba(200,40,20,.55)'); g.addColorStop(1, 'rgba(200,40,20,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 60, vh); ctx.fillStyle = '#ffe0d0'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(`◀ ${behind} rider${behind > 1 ? 's' : ''}`, 8, vh / 2); }
    }
    // the top unit or object under a world point
    function unitAt(wx, wy) {
      if (!sc) return null; let best = null, bd = 0.6;
      for (const u of sc.units) { if (u.out || u.st === 'gone') continue; const d = Math.hypot(u.x - wx, u.y - wy); if (d < bd) { bd = d; best = u; } }
      return best;
    }
    function pan(dx, dy) { cam.x -= dx / cam.z; cam.y -= dy / cam.z; cam.user = 4; clampCam(); }
    function zoom(f, sx, sy) { const [wx, wy] = toWorld(sx == null ? vw / 2 : sx, sy == null ? vh / 2 : sy); cam.z = Math.max(0.35, Math.min(2.2, cam.z * f)); const [nx, ny] = toWorld(sx == null ? vw / 2 : sx, sy == null ? vh / 2 : sy); cam.x += (wx - nx) * TS; cam.y += (wy - ny) * TS; cam.user = 4; clampCam(); }
    function clampCam() { if (!sc) return; cam.x = Math.max(-TS * 2, Math.min(sc.w * TS + TS * 2, cam.x)); cam.y = Math.max(-TS * 2, Math.min(sc.h * TS + TS * 2, cam.y)); }
    function centerOn(u) { if (!u) return; cam.x = u.x * TS; cam.y = u.y * TS; cam.user = 3; clampCam(); }
    return { resize, fit, frame, setState, toWorld, toScreen, unitAt, pan, zoom, centerOn, cam,
      get sel() { return sel; }, set sel(v) { sel = v; }, setHover(id) { hover = id; }, setHoverInfo(h) { hoverInfo = h; }, setArmed(a) { armed = a; }, get armed() { return armed; }, TS,
      setIntents(list) { intents = list || []; }, get intents() { return intents; }, float(x, y, text, color) { floats.push({ x, y, text, color: color || '#ffe08a', t: time }); }, get floats() { return floats; } };
  }

  // ================= the territory map =================
  function mapSVG(st, opt) {
    opt = opt || {};
    const M = st.map, W = 1300, H = 420, cx = c => 70 + c * (W - 140) / (M.cols - 1), cy = r => 70 + r * (H - 140) / 2;
    const here = M.nodes[st.at], next = new Set(M.edges.filter(e => e[0] === st.at).map(e => e[1]));
    let s = `<svg viewBox="0 0 ${W} ${H}" class="mapsvg" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Territory map">
      <defs><pattern id="mapgrain" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#e8d2a6"/><circle cx="7" cy="9" r="1.3" fill="#c8a874"/><circle cx="27" cy="31" r="1" fill="#c8a874"/><circle cx="33" cy="12" r=".8" fill="#b99660"/></pattern>
      <linearGradient id="frontg" x1="0" x2="1"><stop offset="0" stop-color="#7a2a1a" stop-opacity=".55"/><stop offset=".85" stop-color="#9a3a20" stop-opacity=".35"/><stop offset="1" stop-color="#c25a2a" stop-opacity="0"/></linearGradient></defs>
      <rect width="${W}" height="${H}" rx="18" fill="url(#mapgrain)"/>
      <path d="M0 ${H * 0.82} Q ${W * 0.3} ${H * 0.7} ${W * 0.55} ${H * 0.9} T ${W} ${H * 0.8}" stroke="#7fa6b0" stroke-width="7" fill="none" opacity=".55"/>
      <text x="${W - 60}" y="${H - 20}" font-size="16" fill="#8a5a2a" text-anchor="end" font-family="Rye, serif">MEXICO ▶</text>
      <text x="20" y="${H - 20}" font-size="14" fill="#8a5a2a" font-family="Rye, serif">◀ Missouri</text>`;
    const fx = Math.max(0, cx(Math.max(0, st.front)));
    if (st.front > -1) s += `<rect x="0" y="0" width="${fx}" height="${H}" fill="url(#frontg)"/><path d="M${fx} 0 L${fx} ${H}" stroke="#7a2a1a" stroke-width="3" stroke-dasharray="8 8" opacity=".7"/><text x="${Math.max(80, fx - 8)}" y="28" text-anchor="end" font-size="15" fill="#5a1a0a" font-weight="700">${esc(st.marshal.name)}'s front</text>`;
    for (const [a, b] of M.edges) {
      const A = M.nodes[a], B = M.nodes[b]; if (!A.known && !B.known) continue;
      const hot = a === st.at && next.has(b);
      s += `<path d="M${cx(A.col)} ${cy(A.row)} C ${cx(A.col) + 40} ${cy(A.row)}, ${cx(B.col) - 40} ${cy(B.row)}, ${cx(B.col)} ${cy(B.row)}" stroke="${hot ? '#a0401e' : '#8a6a44'}" stroke-width="${hot ? 4 : 2.5}" stroke-dasharray="${hot ? '' : '6 6'}" fill="none" opacity="${B.known ? 1 : 0.4}"/>`;
    }
    for (const n of M.nodes) {
      const N = C.NODES[n.type], x = cx(n.col), y = cy(n.row), isNext = next.has(n.id), isHere = n.id === st.at, job = !!N.jobs;
      const known = n.known;
      s += `<g class="node${isNext ? ' next' : ''}${isHere ? ' here' : ''}" data-node="${n.id}" transform="translate(${x},${y})" ${isNext ? `tabindex="0" role="button" aria-label="Ride to ${esc(known ? n.name : 'unknown place')}"` : ''}>
        ${isNext ? `<circle r="34" fill="rgba(200,90,40,.16)" class="pulse"/>` : ''}
        <circle r="${job ? 24 : 19}" fill="${n.visited ? '#c9b08a' : job && known ? '#f6e2b8' : '#efe0c0'}" stroke="${isHere ? '#a0401e' : n.col <= st.front ? '#7a2a1a' : '#6b4a2e'}" stroke-width="${isHere ? 4 : 2}"/>
        <text y="7" text-anchor="middle" font-size="${job ? 22 : 18}">${known ? N.icon : '❔'}</text>
        ${known ? `<text y="${job ? 44 : 38}" text-anchor="middle" font-size="13" fill="#3a2416" font-weight="700">${esc(n.name)}</text>` : ''}
        ${n.done ? `<text x="18" y="-16" font-size="14">✔️</text>` : ''}
      </g>`;
    }
    const h = here; s += `<g class="gangToken" transform="translate(${cx(h.col)},${cy(h.row) - 38})"><circle r="15" fill="#2a1a10" stroke="#f2d36b" stroke-width="3"/><text y="6" text-anchor="middle" font-size="16">🤠</text></g>`;
    return s + '</svg>';
  }
  const mapPos = (st, id) => { const M = st.map, n = M.nodes[id], W = 1300, H = 420; return [70 + n.col * (W - 140) / (M.cols - 1), 70 + n.row * (H - 140) / 2 - 38]; };

  // ================= cards: a playing-card corner (rank and suit) and the trick or gear drawn in code =================
  // the picture for each card, in a 100 x 70 box (the middle of the card): simple sepia shapes, western style
  const INK = '#2a1a10', BRASS = '#c9a24a', RUST = '#a0401e', SMOKEC = '#8a8278';
  const P = {
    smoke: `<circle cx="38" cy="34" r="16" fill="${SMOKEC}" opacity=".85"/><circle cx="58" cy="28" r="18" fill="#a29a90" opacity=".85"/><circle cx="66" cy="44" r="13" fill="${SMOKEC}" opacity=".8"/><circle cx="34" cy="52" r="8" fill="${INK}"/><path d="M38 46 q6 -8 12 -4" stroke="${INK}" stroke-width="2" fill="none"/><circle cx="50" cy="42" r="2.5" fill="#ffb040"/>`,
    coin: `<circle cx="50" cy="36" r="17" fill="${BRASS}" stroke="#7a5a1a" stroke-width="3"/><text x="50" y="44" font-size="22" font-weight="700" text-anchor="middle" fill="#7a5a1a">$</text><path d="M22 24 q-6 12 0 24 M14 18 q-9 18 0 36 M78 24 q6 12 0 24" stroke="${INK}" stroke-width="2.5" fill="none" opacity=".55"/>`,
    bandage: `<g transform="rotate(-30 50 36)"><rect x="22" y="27" width="56" height="18" rx="9" fill="#efe2c4" stroke="#9a8a6a" stroke-width="2"/><rect x="40" y="27" width="20" height="18" fill="#d9c8a4"/><circle cx="46" cy="33" r="1.6" fill="#9a8a6a"/><circle cx="54" cy="39" r="1.6" fill="#9a8a6a"/><circle cx="54" cy="33" r="1.6" fill="#9a8a6a"/><circle cx="46" cy="39" r="1.6" fill="#9a8a6a"/></g>`,
    quickdraw: `<path d="M18 30 h46 l6 -4 h10 v10 h-14 l-4 6 h-8 l-6 18 h-12 l4 -20 h-22z" fill="${INK}"/><circle cx="56" cy="36" r="5" fill="#5a4a3a"/><path d="M84 30 l10 -4 M84 33 h12 M84 36 l10 4" stroke="#ffcf60" stroke-width="3"/>`,
    cover: `<path d="M12 50 h36 l4 -3 h8 v6 h-10 l-3 5 h-8 l-3 10 h-9 l3 -12 h-18z" fill="${INK}" transform="translate(0 -14)"/><path d="M62 22 l26 -8 M62 30 l30 0 M62 38 l26 8" stroke="#ffcf60" stroke-width="3" stroke-dasharray="6 4"/>`,
    door: `<rect x="32" y="8" width="36" height="56" fill="#7a5232" stroke="${INK}" stroke-width="3"/><rect x="36" y="12" width="12" height="22" fill="#6a4428"/><rect x="52" y="12" width="12" height="22" fill="#6a4428"/><rect x="24" y="34" width="52" height="8" fill="#3a2a1a"/><circle cx="64" cy="48" r="2.5" fill="${BRASS}"/>`,
    grease: `<path d="M30 40 q0 -14 16 -14 h12 q14 0 14 14 v14 h-42z" fill="#7d7f84" stroke="${INK}" stroke-width="2.5"/><path d="M72 36 l18 -16 l3 3 -17 17z" fill="#7d7f84" stroke="${INK}" stroke-width="2"/><rect x="44" y="18" width="10" height="9" fill="#5a5c62"/><circle cx="92" cy="26" r="3" fill="#3a2a10"/><path d="M90 32 q2 6 0 10" stroke="#3a2a10" stroke-width="2" fill="none"/>`,
    rally: `<ellipse cx="50" cy="48" rx="34" ry="7" fill="${INK}"/><path d="M30 46 q2 -24 20 -24 q18 0 20 24z" fill="#6b4a2e"/><rect x="31" y="40" width="38" height="5" fill="${RUST}"/><path d="M50 4 v10 M38 8 l4 8 M62 8 l-4 8" stroke="${BRASS}" stroke-width="3"/>`,
    lasso: `<ellipse cx="44" cy="30" rx="24" ry="14" fill="none" stroke="#b08a4a" stroke-width="4"/><path d="M66 36 q14 8 20 22 M66 36 q6 12 2 26" stroke="#b08a4a" stroke-width="4" fill="none"/><path d="M24 24 q20 -8 40 0" stroke="#8a6a3a" stroke-width="2" fill="none"/>`,
    fastcount: `<ellipse cx="38" cy="54" rx="16" ry="5" fill="${BRASS}" stroke="#7a5a1a" stroke-width="2"/><ellipse cx="38" cy="47" rx="16" ry="5" fill="${BRASS}" stroke="#7a5a1a" stroke-width="2"/><ellipse cx="38" cy="40" rx="16" ry="5" fill="${BRASS}" stroke="#7a5a1a" stroke-width="2"/><circle cx="70" cy="28" r="16" fill="#efe2c4" stroke="${INK}" stroke-width="3"/><path d="M70 28 v-10 M70 28 l8 5" stroke="${INK}" stroke-width="3"/>`,
    secondwind: `<path d="M50 62 l-24 -24 a12 12 0 0 1 24 -14 a12 12 0 0 1 24 14z" fill="${RUST}"/><path d="M50 50 v-26 M40 32 l10 -10 10 10" stroke="#fff3dc" stroke-width="4" fill="none"/>`,
    bribe: `<rect x="20" y="22" width="44" height="22" rx="2" fill="#7a9a5a" stroke="#3a5a2a" stroke-width="2" transform="rotate(-10 42 33)"/><rect x="32" y="30" width="44" height="22" rx="2" fill="#8aaa6a" stroke="#3a5a2a" stroke-width="2"/><circle cx="54" cy="41" r="6" fill="none" stroke="#3a5a2a" stroke-width="2"/><text x="54" y="45" font-size="10" text-anchor="middle" fill="#3a5a2a" font-weight="700">$</text>`,
    badge: `<path d="M50 6 l8 16 18 2 -13 12 4 18 -17 -9 -17 9 4 -18 -13 -12 18 -2z" fill="${BRASS}" stroke="#7a5a1a" stroke-width="2.5"/><circle cx="50" cy="34" r="7" fill="#e8d08a" stroke="#7a5a1a" stroke-width="1.5"/>`,
    diversion: `<path d="M30 62 q-8 -20 8 -34 q-2 12 8 14 q-4 -16 10 -30 q2 18 14 22 q2 -8 -2 -14 q16 12 8 42z" fill="#e07a30"/><path d="M42 62 q-4 -12 6 -20 q0 10 8 10 q4 -6 2 -10 q10 10 2 20z" fill="#ffd060"/>`,
    telegraph: `<rect x="46" y="10" width="7" height="56" fill="#6b4a2e"/><rect x="30" y="16" width="40" height="5" fill="#6b4a2e"/><path d="M4 22 q14 6 26 -2 M70 20 q8 4 12 10" stroke="${INK}" stroke-width="2" fill="none"/><path d="M84 32 l6 -6 M84 26 l6 6" stroke="${RUST}" stroke-width="3"/>`,
    stampede: `<path d="M28 30 q-14 -4 -16 -18 q10 10 22 8z M72 30 q14 -4 16 -18 q-10 10 -22 8z" fill="#efe2c4" stroke="${INK}" stroke-width="2"/><path d="M34 26 q16 -8 32 0 l-4 26 q-12 10 -24 0z" fill="#6a4428"/><circle cx="43" cy="36" r="3" fill="${INK}"/><circle cx="57" cy="36" r="3" fill="${INK}"/><ellipse cx="50" cy="50" rx="9" ry="6" fill="#4a2e18"/>`,
    handsup: `<path d="M28 64 v-34 q0 -6 4 -6 v-10 q0 -4 4 -4 q4 0 4 4 v20 M40 24 v-16 q0 -4 4 -4 q4 0 4 4 v20" stroke="${INK}" stroke-width="3" fill="#e0ac85"/><path d="M60 64 v-34 q0 -6 4 -6 v-10 q0 -4 4 -4 q4 0 4 4 v20 M72 24 v-16 q0 -4 4 -4 q4 0 4 4 v20" stroke="${INK}" stroke-width="3" fill="#e0ac85"/>`,
    siesta: `<ellipse cx="46" cy="46" rx="38" ry="9" fill="#b08a4a" stroke="${INK}" stroke-width="2"/><path d="M30 44 q2 -24 16 -24 q14 0 16 24z" fill="#c8a060" stroke="${INK}" stroke-width="2"/><text x="78" y="26" font-size="14" font-weight="700" fill="${INK}">z</text><text x="86" y="14" font-size="10" font-weight="700" fill="${INK}">z</text>`,
    horses: `<path d="M50 62 q-22 0 -22 -24 q0 -22 22 -26 q22 4 22 26 q0 24 -22 24 m0 -10 q12 0 12 -14 q0 -14 -12 -16 q-12 2 -12 16 q0 14 12 14" fill="#7d7f84" stroke="${INK}" stroke-width="2" fill-rule="evenodd"/><circle cx="34" cy="40" r="2" fill="${INK}"/><circle cx="66" cy="40" r="2" fill="${INK}"/><path d="M80 22 l10 -6 M82 32 l12 0" stroke="${BRASS}" stroke-width="3"/>`,
    ace: `<rect x="32" y="8" width="36" height="52" rx="4" fill="#fff8e8" stroke="${INK}" stroke-width="2.5"/><text x="38" y="22" font-size="12" font-weight="700" fill="${INK}">A</text><path d="M50 26 q-12 12 -8 18 q4 6 8 0 q4 6 8 0 q4 -6 -8 -18z M48 42 l-2 8 h8 l-2 -8z" fill="${INK}"/>`,
    bundle: `<g transform="rotate(-12 50 40)"><rect x="26" y="26" width="48" height="10" rx="3" fill="#b23a2a" stroke="${INK}" stroke-width="1.5"/><rect x="26" y="36" width="48" height="10" rx="3" fill="#c84a32" stroke="${INK}" stroke-width="1.5"/><rect x="26" y="46" width="48" height="10" rx="3" fill="#b23a2a" stroke="${INK}" stroke-width="1.5"/><rect x="44" y="24" width="6" height="34" fill="#8a6a3a"/></g><path d="M74 26 q8 -10 14 -8" stroke="${INK}" stroke-width="2" fill="none"/><circle cx="88" cy="18" r="4" fill="#ffb040"/>`,
    insidejob: `<rect x="24" y="12" width="44" height="48" rx="3" fill="#5a6066" stroke="${INK}" stroke-width="2.5"/><rect x="66" y="14" width="16" height="44" fill="#7d858c" stroke="${INK}" stroke-width="2" transform="skewY(8)"/><rect x="30" y="20" width="32" height="32" fill="#2a2a2e"/><circle cx="42" cy="44" r="5" fill="${BRASS}"/><rect x="48" y="38" width="12" height="10" fill="#8aaa6a"/>`,
    backtrail: `<path d="M12 60 q20 -8 30 -24 q10 -16 40 -22" stroke="#8a6a3a" stroke-width="3" stroke-dasharray="4 6" fill="none"/><path d="M82 14 l8 -2 -4 8" stroke="${RUST}" stroke-width="3" fill="none"/><path d="M20 54 q4 -4 8 0 q-4 4 -8 0 M44 30 q4 -4 8 0 q-4 4 -8 0" fill="${INK}"/>`,
    sig: (t, c) => `<circle cx="50" cy="35" r="24" fill="#f6e2b0" stroke="${c || BRASS}" stroke-width="4"/><path d="M22 54 q-10 -18 0 -36 M78 54 q10 -18 0 -36" stroke="#6a8a3a" stroke-width="3" fill="none"/><text x="50" y="43" font-size="22" text-anchor="middle" fill="${INK}" font-family="Rye, serif">${t}</text>`,
    // gear
    dynamite: `<rect x="30" y="20" width="16" height="44" rx="4" fill="#b23a2a" stroke="${INK}" stroke-width="2"/><rect x="52" y="24" width="16" height="40" rx="4" fill="#c84a32" stroke="${INK}" stroke-width="2"/><path d="M38 20 q2 -10 10 -12 M60 24 q4 -8 12 -8" stroke="${INK}" stroke-width="2" fill="none"/>`,
    picks: `<path d="M24 54 l30 -30" stroke="#7d7f84" stroke-width="5"/><circle cx="58" cy="20" r="8" fill="none" stroke="#7d7f84" stroke-width="4"/><path d="M40 60 l26 -26 l6 2 l-4 4" stroke="${INK}" stroke-width="3" fill="none"/><rect x="62" y="40" width="22" height="10" rx="3" fill="#8a6a3a"/>`,
    rifle: `<path d="M6 40 h60 l4 -4 h22 v6 h-20 l-6 4 h-8 l-10 12 h-16 l6 -12 h-32z" fill="${INK}"/><rect x="36" y="32" width="18" height="5" fill="#5a4a3a"/>`,
    medkit: `<rect x="22" y="20" width="56" height="40" rx="5" fill="#efe2c4" stroke="${INK}" stroke-width="2.5"/><rect x="40" y="14" width="20" height="8" rx="2" fill="none" stroke="${INK}" stroke-width="2.5"/><path d="M50 28 v24 M38 40 h24" stroke="${RUST}" stroke-width="7"/>`,
    bandages: `<circle cx="50" cy="38" r="20" fill="#efe2c4" stroke="#9a8a6a" stroke-width="2.5"/><circle cx="50" cy="38" r="7" fill="#d9c8a4"/><path d="M68 44 h20 v8 h-20" fill="#efe2c4" stroke="#9a8a6a" stroke-width="2"/>`,
    horse: `<path d="M30 62 q4 -18 14 -24 q-10 -6 -6 -22 l10 8 q14 -4 22 6 l10 10 -6 6 -10 -6 q-2 14 -10 22z" fill="#7a4a2a" stroke="${INK}" stroke-width="2"/><circle cx="58" cy="28" r="2" fill="${INK}"/>`,
    disguise: `<path d="M24 46 q10 -10 26 -2 q16 -8 26 2 q-12 6 -26 0 q-14 6 -26 0z" fill="#3a2a1a"/><circle cx="36" cy="28" r="9" fill="none" stroke="${INK}" stroke-width="3"/><circle cx="64" cy="28" r="9" fill="none" stroke="${INK}" stroke-width="3"/><path d="M45 28 h10" stroke="${INK}" stroke-width="3"/>`,
    rope: `<ellipse cx="50" cy="38" rx="26" ry="18" fill="none" stroke="#b08a4a" stroke-width="5"/><ellipse cx="50" cy="38" rx="16" ry="10" fill="none" stroke="#c8a060" stroke-width="4"/><path d="M74 44 q10 8 6 20" stroke="#b08a4a" stroke-width="4" fill="none"/>`,
    lantern: `<rect x="38" y="22" width="24" height="32" rx="3" fill="#ffd060" opacity=".6" stroke="${INK}" stroke-width="2.5"/><path d="M38 22 h24 l-4 -8 h-16z M36 54 h28 v6 h-28z" fill="${INK}"/><path d="M44 8 q6 -6 12 0" stroke="${INK}" stroke-width="2.5" fill="none"/><path d="M62 30 h10 v14 h-10" fill="${INK}"/>`,
    colt: `<path d="M14 30 h48 l6 -4 h12 v10 h-16 l-4 6 h-8 l-6 18 h-12 l4 -20 h-24z" fill="${BRASS}" stroke="#7a5a1a" stroke-width="2"/><path d="M20 34 q10 -4 20 0 q10 4 20 0" stroke="#7a5a1a" stroke-width="1.5" fill="none"/>`,
    vest: `<path d="M30 12 h40 l8 16 -6 34 h-44 l-6 -34z" fill="#9aa2a8" stroke="${INK}" stroke-width="2.5"/><path d="M40 12 q10 10 20 0" fill="#5a6066"/><circle cx="40" cy="36" r="2.5" fill="${INK}"/><circle cx="60" cy="36" r="2.5" fill="${INK}"/><circle cx="50" cy="50" r="2.5" fill="${INK}"/>`,
    thorough: `<path d="M26 62 q4 -18 16 -24 q-12 -6 -8 -24 l12 8 q16 -4 24 6 l10 10 -6 6 -10 -6 q-2 14 -10 24z" fill="#3a2214" stroke="${BRASS}" stroke-width="2.5"/><circle cx="58" cy="28" r="2" fill="${BRASS}"/>`,
    nitro: `<path d="M42 10 h16 v16 l14 30 q2 6 -6 6 h-32 q-8 0 -6 -6 l14 -30z" fill="#dfe8c0" stroke="${INK}" stroke-width="2.5"/><path d="M34 46 h32 l4 10 q0 4 -4 4 h-32 q-4 0 -4 -4z" fill="#c8d870"/><path d="M76 16 l6 -6 M80 24 l8 0" stroke="${RUST}" stroke-width="3"/>`,
    joker: `<path d="M50 30 q-14 -20 -32 -16 q14 6 18 20 M50 30 q14 -20 32 -16 q-14 6 -18 20 M50 30 q0 -18 0 -24" stroke="${INK}" stroke-width="2" fill="none"/><path d="M28 36 q22 -14 44 0 l-6 6 h-32z" fill="#7a2a8a"/><circle cx="18" cy="14" r="4" fill="${BRASS}"/><circle cx="82" cy="14" r="4" fill="${BRASS}"/><circle cx="50" cy="6" r="4" fill="${BRASS}"/><circle cx="50" cy="52" r="12" fill="#f1c9a5" stroke="${INK}" stroke-width="2"/><path d="M44 54 q6 6 12 0" stroke="${INK}" stroke-width="2" fill="none"/>`
  };
  const SIG = { sig_james: ['JJ', '#335c67'], sig_belle: ['BS', '#7d2e24'], sig_wildbunch: ['WB', '#8a6a2a'], sig_dalton: ['D', '#5a6066'], sig_sambass: ['SB', '#5b6b3a'], sig_blackbart: ['Po8', '#1f1f22'], sig_reno: ['R', '#b23a2a'], sig_murrieta: ['JM', '#c8301e'] };
  // a card's picture as an SVG string: c = { k, r, s, up }; opt.big shows more
  function card(c) {
    const D = root.OTDeck, joker = c.k === 'joker', trick = !!C.CARDS[c.k];
    const rar = joker ? 'rare' : trick ? C.CARDS[c.k].rarity : ({ basic: 'common', common: 'common', uncommon: 'uncommon', rare: 'rare', legendary: 'rare' })[C.GEAR_TIER[c.k]];
    const R = C.RARITY[rar], suit = joker ? null : C.SUITS[c.s], col = suit ? suit.color : '#7a2a8a';
    const rank = joker ? '★' : D.RSHORT(c.r), sym = suit ? suit.sym : '';
    const pic = joker ? P.joker : SIG[c.k] ? P.sig(SIG[c.k][0], SIG[c.k][1]) : P[c.k] || '';
    const sky = trick ? (C.CARDS[c.k].mode === 'chase' ? ['#e8a060', '#f6d8a0'] : C.CARDS[c.k].mode === 'heist' ? ['#5a4a6a', '#c8a080'] : ['#c87850', '#f0d098']) : joker ? ['#6a3a7a', '#d8b0e0'] : ['#7a8a6a', '#e0d8b0'];
    const gid = 'g' + c.k + (c.r || 0) + (c.s || 'j');
    return `<svg class="cardsvg" viewBox="0 0 100 140" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>
      <rect x="2" y="2" width="96" height="136" rx="8" fill="#f6ead0" stroke="${R.color}" stroke-width="4"/>
      <rect x="8" y="22" width="84" height="66" rx="4" fill="url(#${gid})"/><path d="M8 76 q20 -8 42 -2 q22 6 42 -2 v14 h-84z" fill="#8a6a42" opacity=".55"/>
      <g transform="translate(0 20) scale(1)">${pic}</g>
      <rect x="8" y="22" width="84" height="66" rx="4" fill="none" stroke="#2a1a10" stroke-opacity=".35" stroke-width="1.5"/>
      <text x="9" y="17" font-size="15" font-weight="800" fill="${col}" font-family="Georgia, serif">${rank}${sym}</text>
      <text x="91" y="131" font-size="18" text-anchor="end" fill="${col}" font-family="Georgia, serif">${sym || '★'}</text>
      ${c.up ? `<path d="M90 92 l-6 0 0 -6 -4 0 0 6 -6 0 0 4 6 0 0 6 4 0 0 -6 6 0z" fill="#3a8a3a"/>` : ''}</svg>`;
  }
  // a charm's medallion (the horseshoe is drawn; the rest use their icon)
  function charmIcon(k) { if (k === 'horseshoe') return `<svg viewBox="0 0 100 70" width="34" height="30" aria-hidden="true">${P.horses.replace(/<path d="M80 22[^>]*>/, '')}</svg>`; return (C.CHARMS[k] && C.CHARMS[k].icon) || '🧿'; }
  root.OTArt = { portrait, card, charmIcon };
  root.OTRender = { Scene, mapSVG, mapPos, TS, esc };
})(typeof window !== 'undefined' ? window : globalThis);
