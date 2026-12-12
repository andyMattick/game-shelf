/* Pinwheel Fun Center: the 3D view (Babylon.js), behind Settings > "3D view (try it)".
 *
 * Only the drawing changes: the sim, saves, Coach Spare and every rule stay in sim.js and game.js. game.js hands this
 * module the state each frame (sync) and asks it where a pointer lands on the floor (pick) and where a floor spot is on
 * screen (project), so the 2D canvas on top can keep drawing the ghost, badges, bubbles and floaters in the right place.
 *
 * Look: a clay diorama under a warm key light. The floor and every piece keep their hand-made clay art (clay.js draws
 * it into each piece's top), each piece stands on a raised clay plinth that casts a soft shadow, the walls stand up,
 * and guests and staff are little 3D clay figures. Babylon.js (Apache 2.0, src/babylon.js, 9.38.1) is loaded only when
 * the 3D view is switched on, so the 2D game downloads nothing extra.
 *
 * World units: one tile = 1. Tile (tx, ty) sits at x = tx, z = -ty (north, the top of the 2D map, is +z).
 */
(function (root) {
  'use strict';
  const V = { ready: false, on: false, failed: '' };
  let B = null, engine = null, scene = null, cam = null, cv3 = null, sun = null, shadows = null;
  let floor = null, floorTex = null, floorKey = '', walls = [], board = null, boardTex = null, boardKey = '', clock = null, clockTex = null, clockKey = '';
  const pieces = new Map();             // object id -> { key, base, top, tex, ctx, w, h, hgt, next }
  let people = null;                     // instanced clay figures
  let T = 32, Wt = 48, Ht = 32;
  let refreshI = 0;

  // ---------------------------------------------------------------- loading
  let loading = null;
  V.load = function (src) {
    if (root.BABYLON) return Promise.resolve(true);
    if (loading) return loading;
    loading = new Promise((res) => {
      const s = document.createElement('script'); s.src = src || 'src/babylon.js'; s.async = true;
      s.onload = () => res(!!root.BABYLON); s.onerror = () => { V.failed = 'The 3D engine file did not load.'; res(false); };
      document.head.appendChild(s);
    });
    return loading;
  };

  // ---------------------------------------------------------------- setup
  V.init = function (stage, opts) {
    if (V.ready) return true;
    B = root.BABYLON; if (!B) return false;
    T = opts.T; Wt = opts.W; Ht = opts.H;
    cv3 = document.createElement('canvas'); cv3.id = 'view3d'; cv3.setAttribute('aria-hidden', 'true');
    const v2 = document.getElementById('view'); stage.insertBefore(cv3, v2);
    try {
      engine = new B.Engine(cv3, true, { preserveDrawingBuffer: false, stencil: true, antialias: true, powerPreference: 'high-performance' }, false);
    } catch (e) { V.failed = 'This device could not start the 3D view.'; cv3.remove(); cv3 = null; return false; }
    // crisp but not wasteful on phones: at most 1.5 device pixels per CSS pixel
    engine.setHardwareScalingLevel(1 / Math.min(1.5, root.devicePixelRatio || 1));
    scene = new B.Scene(engine);
    scene.clearColor = B.Color4.FromHexString('#1b1220ff');
    scene.ambientColor = new B.Color3(0.35, 0.3, 0.38);
    scene.skipPointerMovePicking = true; scene.autoClear = true;

    cam = new B.ArcRotateCamera('cam', -Math.PI / 2, 0.82, 30, new B.Vector3(Wt / 2, 0, -Ht / 2), scene);
    cam.fov = 0.62; cam.minZ = 0.5; cam.maxZ = 400; // driven by the 2D camera (pan and zoom), not by its own controls

    const hemi = new B.HemisphericLight('hemi', new B.Vector3(-0.3, 1, 0.2), scene);
    hemi.intensity = 0.62; hemi.diffuse = new B.Color3(1, 0.95, 0.9); hemi.groundColor = new B.Color3(0.42, 0.34, 0.5);
    sun = new B.DirectionalLight('sun', new B.Vector3(0.45, -1, 0.55), scene);
    sun.position = new B.Vector3(Wt / 2 - 20, 40, -Ht / 2 - 25); sun.intensity = 0.72; sun.diffuse = new B.Color3(1, 0.9, 0.78);
    shadows = new B.ShadowGenerator(opts.lowPower ? 1024 : 2048, sun);
    shadows.usePercentageCloserFiltering = true; shadows.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM;
    shadows.bias = 0.0008; shadows.normalBias = 0.02; shadows.darkness = 0.35;

    // floor: the clay floor art (clay.js) as one big texture
    floor = B.MeshBuilder.CreateGround('floor', { width: Wt, height: Ht }, scene);
    floor.position.set(Wt / 2, 0, -Ht / 2); floor.receiveShadows = true; floor.isPickable = false;
    const fm = new B.StandardMaterial('floorM', scene); fm.specularColor = new B.Color3(0.03, 0.03, 0.03);
    const k = Math.min(1.5, 2048 / (Wt * T));
    floorTex = new B.DynamicTexture('floorT', { width: Math.round(Wt * T * k), height: Math.round(Ht * T * k) }, scene, true);
    floorTex.anisotropicLevel = 8; floorTex._k = k; fm.diffuseTexture = floorTex; floor.material = fm;

    // the building walls stand up at the back and sides (the front stays open, like a dollhouse)
    const wm = new B.StandardMaterial('wallM', scene); wm.diffuseColor = B.Color3.FromHexString('#b4553f'); wm.specularColor = new B.Color3(0.05, 0.04, 0.04);
    const cap = new B.StandardMaterial('capM', scene); cap.diffuseColor = B.Color3.FromHexString('#ffd23f'); cap.specularColor = new B.Color3(0.08, 0.08, 0.04);
    const wallH = 1.6, th = 0.38;
    const mk = (name, w, d, x, z) => { const m = B.MeshBuilder.CreateBox(name, { width: w, height: wallH, depth: d }, scene); m.position.set(x, wallH / 2, z); m.material = wm; m.receiveShadows = true; m.isPickable = false; shadows.addShadowCaster(m); walls.push(m);
      const c = B.MeshBuilder.CreateBox(name + 'c', { width: w + 0.06, height: 0.12, depth: d + 0.06 }, scene); c.position.set(x, wallH + 0.06, z); c.material = cap; c.isPickable = false; walls.push(c); };
    mk('wallN', Wt, th, Wt / 2, th / 2);
    mk('wallW', th, Ht, th / 2, -Ht / 2);
    mk('wallE', th, Ht, Wt - th / 2, -Ht / 2);

    // the weekly Top Scores board, on the back wall
    board = B.MeshBuilder.CreatePlane('board', { width: 7, height: 3.2 }, scene);
    board.isPickable = false;
    const bm = new B.StandardMaterial('boardM', scene); bm.specularColor = new B.Color3(0, 0, 0); bm.emissiveColor = new B.Color3(0.35, 0.3, 0.38);
    boardTex = new B.DynamicTexture('boardT', { width: 640, height: 300 }, scene, true); boardTex.hasAlpha = true; bm.diffuseTexture = boardTex; bm.useAlphaFromDiffuseTexture = true; board.material = bm;

    // the wall clock beside the board (Dec 12 2026): the same clay starburst clock as the 2D view, redrawn when its time changes
    clock = B.MeshBuilder.CreatePlane('clock', { width: 2.5, height: 2.5 }, scene);
    clock.isPickable = false;
    const ckm = new B.StandardMaterial('clockM', scene); ckm.specularColor = new B.Color3(0, 0, 0); ckm.emissiveColor = new B.Color3(0.42, 0.38, 0.42);
    clockTex = new B.DynamicTexture('clockT', { width: 256, height: 256 }, scene, true); clockTex.hasAlpha = true; ckm.diffuseTexture = clockTex; ckm.useAlphaFromDiffuseTexture = true; clock.material = ckm;

    people = makePeople(scene);
    V.ready = true;
    return true;
  };

  // ---------------------------------------------------------------- clay figures (guests and staff)
  function makePeople(scene) {
    const mat = new B.StandardMaterial('clayM', scene); mat.specularColor = new B.Color3(0.06, 0.06, 0.06); mat.diffuseColor = new B.Color3(1, 1, 1);
    const body = B.MeshBuilder.CreateCapsule('body', { radius: 0.17, height: 0.5, tessellation: 10, subdivisions: 1 }, scene);
    const head = B.MeshBuilder.CreateSphere('head', { diameter: 0.27, segments: 8 }, scene);
    const shade = B.MeshBuilder.CreateDisc('shade', { radius: 0.2, tessellation: 12 }, scene);
    for (const m of [body, head]) { m.material = mat; m.registerInstancedBuffer('color', 4); m.instancedBuffers.color = new B.Color4(1, 1, 1, 1); m.isPickable = false; m.alwaysSelectAsActiveMesh = true; }
    const sm = new B.StandardMaterial('shadeM', scene); sm.diffuseColor = new B.Color3(0.1, 0.03, 0.14); sm.alpha = 0.28; sm.disableLighting = true; shade.material = sm; shade.rotation.x = Math.PI / 2; shade.isPickable = false;
    body.isVisible = false; head.isVisible = false; shade.isVisible = false;
    const pool = [];
    function get(i) {
      while (pool.length <= i) {
        const n = pool.length, b = body.createInstance('b' + n), h = head.createInstance('h' + n), s = shade.createInstance('s' + n);
        b.instancedBuffers.color = new B.Color4(1, 1, 1, 1); h.instancedBuffers.color = new B.Color4(1, 1, 1, 1);
        shadows.addShadowCaster(b); pool.push({ b, h, s });
      }
      return pool[i];
    }
    return { get, pool, hideFrom(n) { for (let i = n; i < pool.length; i++) { const p = pool[i]; if (p.b.isEnabled()) { p.b.setEnabled(false); p.h.setEnabled(false); p.s.setEnabled(false); } } } };
  }
  const col4 = (hex) => { const c = B.Color3.FromHexString(hex); return new B.Color4(c.r, c.g, c.b, 1); };
  function hsl4(h, s, l) { // HSL -> RGB, the same hues the 2D guests use
    s /= 100; l /= 100; const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return new B.Color4(f(0), f(8), f(4), 1); }
  function setFig(p, x, z, y, scale, bodyC, headC) {
    if (!p.b.isEnabled()) { p.b.setEnabled(true); p.h.setEnabled(true); p.s.setEnabled(true); }
    p.b.position.set(x, y + 0.42 * scale, z); p.b.scaling.setAll(scale);
    p.h.position.set(x, y + 0.82 * scale, z); p.h.scaling.setAll(scale);
    p.s.position.set(x + 0.04, 0.012, z - 0.03); p.s.scaling.setAll(scale);
    p.b.instancedBuffers.color = bodyC; p.h.instancedBuffers.color = headC;
  }

  // ---------------------------------------------------------------- pieces: a clay plinth with the piece's clay art on top
  const HGT = { attraction: 0.34, snack: 0.42, prize: 0.42, shop: 0.42, restroom: 0.5, party: 0.24, decor: 0.18 };
  function heightOf(def, type) { if (type === 'lane') return 0.08; if (type === 'bumper' || type === 'rink' || type === 'minigolf' || type === 'ballpit' || type === 'vr' || type === 'escape' || type === 'drive') return 0.2; if (type === 'laser' || type === 'theater') return 0.42; if (type === 'pool') return 0.3; /* the laser room is a room (Dec 9 2026) */ return HGT[def.kind] || 0.3; }
  function makePiece(o, def) {
    const w = o.w, h = o.h, hgt = heightOf(def, o.type), S = o.type === 'lane' ? 1.6 : 2;
    const base = B.MeshBuilder.CreateBox('p' + o.id, { width: w - 0.06, height: hgt, depth: h - 0.06 }, scene);
    base.position.set(o.x + w / 2, hgt / 2, -(o.y + h / 2)); base.isPickable = false; base.receiveShadows = true;
    const bm = new B.StandardMaterial('pm' + o.id, scene); const c = B.Color3.FromHexString(def.color || '#9a7fb8'); bm.diffuseColor = c.scale(0.8); bm.specularColor = new B.Color3(0.05, 0.05, 0.05); base.material = bm;
    shadows.addShadowCaster(base);
    const top = B.MeshBuilder.CreateGround('t' + o.id, { width: w - 0.06, height: h - 0.06 }, scene);
    top.position.set(o.x + w / 2, hgt + 0.004, -(o.y + h / 2)); top.isPickable = false; top.receiveShadows = true;
    const tex = new B.DynamicTexture('tt' + o.id, { width: Math.round(w * T * S), height: Math.round(h * T * S) }, scene, true);
    tex.hasAlpha = false; tex.anisotropicLevel = 4;
    const tm = new B.StandardMaterial('tm' + o.id, scene); tm.diffuseTexture = tex; tm.specularColor = new B.Color3(0.04, 0.04, 0.04); top.material = tm;
    return { key: o.type + '|' + o.x + ',' + o.y + '|' + (o.rot || 0), base, top, tex, ctx: tex.getContext(), S, w, h, hgt, next: 0 };
  }
  function dropPiece(p) { p.base.dispose(false, true); p.top.dispose(false, true); p.tex.dispose(); }

  // ---------------------------------------------------------------- per frame
  // s: the sim state. g: what game.js supplies: { now, cam2d: {x,y,z}, view: {w,h}, drawPiece(ctx, o, now),
  //    drawFloor(ctx), drawBoard(ctx, w, h), skinOf(id), staffCol(type), board: {x, w} in tiles, bowlers: Set of guest ids }
  V.sync = function (s, g) {
    if (!V.ready) return;
    resize();
    // camera from the 2D camera: same centre, a matching amount of floor in view, tilted toward the back wall
    const vw = g.view.w / g.cam2d.z / T, vh = g.view.h / g.cam2d.z / T, cx = g.cam2d.x / T + vw / 2, cy = g.cam2d.y / T + vh / 2;
    const fit = Math.max(vh, vw * engine.getRenderHeight() / Math.max(1, engine.getRenderWidth()));
    cam.target.set(cx, 0, -cy + 0.6); cam.radius = Math.max(6, fit / (2 * Math.tan(cam.fov / 2)) * 0.92); cam.alpha = -Math.PI / 2; cam.beta = 0.82;
    // floor art (redrawn when the plot grows)
    const fk = s.plot + '|' + (g.floorKey || '');
    if (fk !== floorKey) { floorKey = fk; const c = floorTex.getContext(), k = floorTex._k; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, Wt * T, Ht * T); g.drawFloor(c); floorTex.update(true); }
    // Top Scores board on the back wall above the plot
    if (g.board) { board.position.set(g.board.cx, 1.75, -0.2); const bk = g.boardKey || ''; if (bk !== boardKey) { boardKey = bk; const c = boardTex.getContext(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 640, 300); g.drawBoard(c, 640, 300); boardTex.update(true); } }
    if (g.clock && clock) { clock.position.set(g.clock.x, 1.6, -0.21); const ck = g.clock.key || ''; if (ck !== clockKey) { clockKey = ck; const c = clockTex.getContext(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 256, 256); g.clock.draw(c, 256, 256); clockTex.update(true); } }
    // pieces
    const seen = new Set();
    for (const o of s.objects) {
      const def = g.defs[o.type]; seen.add(o.id);
      let p = pieces.get(o.id);
      const key = o.type + '|' + o.x + ',' + o.y + '|' + (o.rot || 0); // a turned item gets a new plinth (its footprint swapped)
      if (p && p.key !== key) { dropPiece(p); pieces.delete(o.id); p = null; }
      if (!p) { p = makePiece(o, def); p.dirty = true; pieces.set(o.id, p); }
    }
    for (const [id, p] of pieces) if (!seen.has(id)) { dropPiece(p); pieces.delete(id); }
    // repaint the tops: busy lanes every other frame, the rest in turn (about 8 a frame), so moving parts keep moving
    const list = s.objects; let budget = 8; refreshI++;
    for (const o of list) { const p = pieces.get(o.id); if (!p) continue;
      const busy = (o.type === 'lane' && o.anim) || o.users.length > 0;
      if (p.dirty || (busy && (refreshI + o.id) % 2 === 0)) { paint(p, o, g); p.dirty = false; }
    }
    if (list.length) for (let n = 0; n < list.length && budget > 0; n++) { const o = list[(refreshI * 8 + n) % list.length], p = pieces.get(o.id); if (p) { paint(p, o, g); budget--; } }
    // people
    let i = 0; const now = g.now;
    for (const gu of s.guests) {
      if (g.bowlers.has(gu.id)) continue; // a guest bowling is drawn in the lane's art, on the approach
      const pos = g.guestPos(gu); if (!pos) continue;
      const walking = gu.state === 'walk' || gu.state === 'leaving', bob = walking ? Math.abs(Math.sin(now * 12 + gu.id)) * 0.05 : 0;
      const sc = gu.kind === 'kid' ? 0.78 : 1;
      setFig(people.get(i++), pos.x / T, -pos.y / T, bob + (pos.lift || 0), sc, hsl4(gu.hue, 62, 55), gu.marge ? col4('#1d1d1d') : col4(g.skinOf(gu.id))); // Marge: big dark sunglasses-and-scarf head, so you can spot her
    }
    for (const st of s.staff) {
      if ((st.off === 'shift' || st.off === 'dayoff') && !(st.path && st.path.length)) continue; // gone home (off shift or a day off)
      const sc = st.type === 'mascot' ? 1.3 : 1.08;
      setFig(people.get(i++), st.x, -st.y, 0, sc, col4(g.staffCol(st.type)), st.type === 'mascot' ? col4('#8d5524') : col4(g.skinOf(st.id)));
    }
    // event decorations (Dec 7 2026): balloons, banners, the trophy, the party table and cake; the crowd uses clay figures
    syncDecos(g);
    for (const p of (g.decos || [])) if (p.t === 'fan') setFig(people.get(i++), p.x, -p.y, p.jump || 0, 0.9, col4(p.col), col4('#f1c27d'));
    people.hideFrom(i);
    scene.render();
  };
  let decoKey = '', decoMeshes = [], decoMats = {};
  function dmat(hex, emissive) {
    if (decoMats[hex + (emissive ? 'e' : '')]) return decoMats[hex + (emissive ? 'e' : '')];
    const m = new B.StandardMaterial('dm' + hex, scene); const c = B.Color3.FromHexString(hex); m.diffuseColor = c; m.specularColor = new B.Color3(0.25, 0.25, 0.25); if (emissive) m.emissiveColor = c.scale(0.35);
    return (decoMats[hex + (emissive ? 'e' : '')] = m);
  }
  function syncDecos(g) {
    const list = (g.decos || []).filter(p => p.t !== 'fan'), key = JSON.stringify(list.map(p => [p.t, p.x, p.y, p.col, p.text, p.cake, p.shut]));
    if (key === decoKey) { const now = g.now; let k = 0; for (const m of decoMeshes) if (m._bal) { m.position.x = m._bx + Math.sin(now * 1.6 + k++) * 0.05; } return; }
    decoKey = key; for (const m of decoMeshes) m.dispose(false, false); decoMeshes = [];
    const add = (m) => { m.isPickable = false; decoMeshes.push(m); shadows.addShadowCaster(m); return m; };
    for (const p of list) {
      if (p.t === 'window') { const pl = add(B.MeshBuilder.CreatePlane('win', { width: 1.5, height: 0.85, sideOrientation: B.Mesh.DOUBLESIDE }, scene)); pl.position.set(p.x, 0.95, -0.02); // the back wall's windows (starting situations, Dec 11 2026): boarded until the place is fixed
        const tex = new B.DynamicTexture('wt', { width: 150, height: 85 }, scene, true); if (g.drawWindow) g.drawWindow(tex.getContext(), 150, 85, p.text === 'boarded'); tex.update(true);
        const m = new B.StandardMaterial('wm', scene); m.diffuseTexture = tex; m.emissiveColor = new B.Color3(0.3, 0.3, 0.3); m.specularColor = new B.Color3(0, 0, 0); pl.material = m; continue; }
      if (p.t === 'balloon') { const b = add(B.MeshBuilder.CreateSphere('bal', { diameter: 0.32, segments: 8 }, scene)); b.scaling.y = 1.2; b.position.set(p.x, p.h, -p.y); b.material = dmat(p.col, true); b._bal = true; b._bx = p.x;
        const st = add(B.MeshBuilder.CreateCylinder('str', { height: p.h - 0.1, diameter: 0.015 }, scene)); st.position.set(p.x, (p.h - 0.1) / 2, -p.y); st.material = dmat('#ffffff'); }
      else if (p.t === 'banner') { const w = p.w, pl = add(B.MeshBuilder.CreatePlane('ban', { width: w, height: 0.42, sideOrientation: B.Mesh.DOUBLESIDE }, scene)); pl.position.set(p.x, 1.25, -p.y); const tex = new B.DynamicTexture('bt', { width: Math.round(w * 96), height: 40 }, scene, true); const c = tex.getContext(); g.drawBanner(c, Math.round(w * 96), 40, p.text, p.col); tex.update(true); const m = new B.StandardMaterial('bm', scene); m.diffuseTexture = tex; m.emissiveColor = new B.Color3(0.3, 0.3, 0.3); m.specularColor = new B.Color3(0, 0, 0); pl.material = m;
        for (const dx of [-w / 2, w / 2]) { const pole = add(B.MeshBuilder.CreateCylinder('pole', { height: 1.5, diameter: 0.05 }, scene)); pole.position.set(p.x + dx, 0.75, -p.y); pole.material = dmat('#5a4570'); } }
      else if (p.t === 'trophy') { const base = add(B.MeshBuilder.CreateBox('tb', { width: 0.4, height: 0.3, depth: 0.4 }, scene)); base.position.set(p.x, 0.15, -p.y); base.material = dmat('#5a4570');
        const cup = add(B.MeshBuilder.CreateCylinder('tc', { height: 0.4, diameterTop: 0.34, diameterBottom: 0.1, tessellation: 14 }, scene)); cup.position.set(p.x, 0.6, -p.y); cup.material = dmat('#ffd23f', true); }
      else if (p.t === 'marge') { // Marge's empire outside the door: a car, then a food truck, then a shop with a sign
        const hgt = p.stage === 1 ? 0.55 : p.stage === 2 ? 0.95 : 1.6;
        const bx = add(B.MeshBuilder.CreateBox('mg', { width: p.w * 0.95, height: hgt, depth: p.h * 0.8 }, scene)); bx.position.set(p.x, hgt / 2 + (p.stage < 3 ? 0.12 : 0), -p.y); bx.material = dmat(p.col);
        if (p.stage < 3) for (const dx of [-0.32, 0.32]) for (const dz of [-0.3, 0.3]) { const wh = add(B.MeshBuilder.CreateCylinder('mw', { height: 0.12, diameter: 0.3, tessellation: 12 }, scene)); wh.rotation.x = Math.PI / 2; wh.position.set(p.x + dx * p.w, 0.15, -p.y + dz * p.h); wh.material = dmat('#222222'); }
        if (p.stage === 1) { const cab = add(B.MeshBuilder.CreateBox('mgc', { width: p.w * 0.5, height: 0.3, depth: p.h * 0.7 }, scene)); cab.position.set(p.x - p.w * 0.15, 0.82, -p.y); cab.material = dmat('#9d4edd'); }
        if (p.stage === 3) { const roof = add(B.MeshBuilder.CreateBox('mgr', { width: p.w, height: 0.12, depth: p.h * 0.95 }, scene)); roof.position.set(p.x, hgt + 0.06, -p.y); roof.material = dmat('#ffffff'); }
        for (let i = 0; i < (p.stage === 3 ? 6 : 3); i++) { const b = add(B.MeshBuilder.CreateSphere('mb', { diameter: 0.2, segments: 6 }, scene)); b.position.set(p.x - p.w * 0.3 + i * 0.22, hgt * (p.stage === 3 ? 0.4 : 1) + 0.25, -p.y - p.h * 0.42); b.material = dmat(['#3b6fd4', '#d4533b', '#3bb36f', '#a35bd4'][i % 4], true); }
        const w = Math.max(2.4, p.w * 0.9), pl = add(B.MeshBuilder.CreatePlane('mgs', { width: w, height: 0.4, sideOrientation: B.Mesh.DOUBLESIDE }, scene)); pl.position.set(p.x, hgt + 0.55, -p.y + 0.2);
        const tex = new B.DynamicTexture('mgt', { width: Math.round(w * 96), height: 40 }, scene, true); g.drawBanner(tex.getContext(), Math.round(w * 96), 40, p.shut ? 'SHUT BY THE COUNCIL' : p.text, p.shut ? '#b00020' : '#2a1838'); tex.update(true);
        const m = new B.StandardMaterial('mgm', scene); m.diffuseTexture = tex; m.emissiveColor = new B.Color3(0.35, 0.35, 0.35); m.specularColor = new B.Color3(0, 0, 0); pl.material = m; }
      else if (p.t === 'table') { const tb = add(B.MeshBuilder.CreateBox('pt', { width: 1.8, height: 0.32, depth: 0.7 }, scene)); tb.position.set(p.x, 0.16, -p.y); tb.material = dmat(p.col);
        if (p.cake) { const ck = add(B.MeshBuilder.CreateCylinder('ck', { height: 0.22, diameter: 0.45, tessellation: 16 }, scene)); ck.position.set(p.x, 0.43, -p.y); ck.material = dmat('#fff0d2'); const tp = add(B.MeshBuilder.CreateCylinder('ct', { height: 0.05, diameter: 0.47, tessellation: 16 }, scene)); tp.position.set(p.x, 0.5, -p.y); tp.material = dmat('#ff4d6d'); for (let i = 0; i < 4; i++) { const cn = add(B.MeshBuilder.CreateCylinder('cn', { height: 0.12, diameter: 0.03 }, scene)); cn.position.set(p.x - 0.12 + i * 0.08, 0.6, -p.y); cn.material = dmat('#ffd23f', true); } } }
    }
  }
  function paint(p, o, g) {
    const c = p.ctx, S = p.S;
    c.setTransform(S, 0, 0, S, -o.x * T * S, -o.y * T * S);
    c.fillStyle = '#d8cfa8'; c.fillRect(o.x * T, o.y * T, p.w * T, p.h * T);
    try { g.drawPiece(c, o, g.now); } catch (e) { /* one bad piece never stops the view */ }
    p.tex.update(true);
  }

  let lastW = 0, lastH = 0;
  function resize() { const r = cv3.getBoundingClientRect(); if (r.width !== lastW || r.height !== lastH) { lastW = r.width; lastH = r.height; engine.resize(); } }

  // ---------------------------------------------------------------- pointer <-> floor
  // pick(clientX, clientY) -> { px, py } in world pixels (the 2D game's units), or null off the floor plane
  V.pick = function (clientX, clientY) {
    if (!V.ready) return null;
    const r = cv3.getBoundingClientRect(), sx = (clientX - r.left) / r.width * engine.getRenderWidth(), sy = (clientY - r.top) / r.height * engine.getRenderHeight();
    const ray = scene.createPickingRay(sx, sy, B.Matrix.Identity(), cam);
    if (Math.abs(ray.direction.y) < 1e-6) return null;
    const t = -ray.origin.y / ray.direction.y; if (t < 0) return null;
    const x = ray.origin.x + ray.direction.x * t, z = ray.origin.z + ray.direction.z * t;
    return { px: x * T, py: -z * T };
  };
  // project(px, py, lift) -> { x, y } in the 2D canvas's own pixels (w2, h2 = its width and height); lift in tiles
  const tmpV = { v: null };
  V.project = function (px, py, lift, w2, h2) {
    if (!V.ready) return { x: -9999, y: -9999 };
    const rw = engine.getRenderWidth(), rh = engine.getRenderHeight();
    tmpV.v = tmpV.v || new B.Vector3();
    tmpV.v.set(px / T, lift || 0, -py / T);
    const p = B.Vector3.Project(tmpV.v, B.Matrix.Identity(), scene.getTransformMatrix(), cam.viewport.toGlobal(rw, rh));
    return { x: p.x / rw * w2, y: p.y / rh * h2, behind: p.z > 1 };
  };
  // how many 2D pixels one world pixel is at a floor spot (for sizing bubbles and badges)
  V.scaleAt = function (px, py, w2, h2) { const a = V.project(px, py, 0, w2, h2), b = V.project(px + T, py, 0, w2, h2); return Math.max(0.2, Math.hypot(b.x - a.x, b.y - a.y) / T); };

  V.show = function (on) { V.on = !!on; if (cv3) cv3.style.display = on ? 'block' : 'none'; };
  V.info = function () { return V.ready ? { fps: Math.round(engine.getFps()), meshes: scene.meshes.length, w: engine.getRenderWidth(), h: engine.getRenderHeight(), version: B.Engine.Version } : null; };
  root.View3D = V;
})(typeof window !== 'undefined' ? window : globalThis);
