/* Neoterica 3D world (Babylon.js 7.54.3, vendored). A glass habitat tank on the Maker's bench.
   Owns: scene, camera (own pointer handling so the Flip rotation works), districts, crowd, structures, effects. */
var World = (function () {
  var W = {}, B = window.BABYLON, D = DATA;
  var engine, scene, cam, canvas, ready = false;
  var plates = [], plateTop = [], centers = [], ring = null, hoverRing = null;
  var hutMesh, agentMesh, workerMesh, prepMeshes = {}, decoMeshes = [], markers = [], dome = null, domeRings = [], jars = [], hatchPaper = null;
  var agents = [], MAXA = 170, agentBuf, workerBuf, radMesh, radBuf, radPct = 0, debris = [], rockBase = null, waterBox = null, anims = [], effects = [], shakeT = 0, dotTex = null;
  var lastPrepCount = {}, buildPops = [];
  var V3 = function (x, y, z) { return new B.Vector3(x, y, z); };
  W.lands = []; W.lod = 'mid';
  var C3 = function (r, g, b) { return new B.Color3(r, g, b); };
  W.onPick = null; W.onHover = null; W.fast = false;

  function mat(name, col, opts) {
    var m = new B.StandardMaterial(name, scene); m.diffuseColor = C3(col[0], col[1], col[2]);
    m.specularColor = C3(0.08, 0.08, 0.08);
    if (opts && opts.em) m.emissiveColor = C3(opts.em[0], opts.em[1], opts.em[2]);
    if (opts && opts.alpha != null) m.alpha = opts.alpha;
    if (opts && opts.spec) m.specularColor = C3(opts.spec, opts.spec, opts.spec);
    return m;
  }
  function merge(list, name) { var m = B.Mesh.MergeMeshes(list, true, true, undefined, false, true); m.name = name; return m; }
  function districtPos(d) {
    var dd = D.DISTRICTS[d]; return { x: (dd.col - 1) * 4.0 + (dd.row ? 0.85 : -0.85), z: dd.row ? -1.85 : 1.85 };
  }
  W.center = function (d) { return centers[d]; };

  W.init = function (cv) {
    canvas = cv;
    try { engine = new B.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: false, antialias: true }, true); }
    catch (e) { W.failed = true; return false; }
    W.setQuality(W.lowGfx);
    scene = new B.Scene(engine);
    scene.clearColor = new B.Color4(0.045, 0.055, 0.08, 1);
    scene.ambientColor = C3(0.3, 0.3, 0.35);
    scene.fogMode = B.Scene.FOGMODE_EXP2; scene.fogDensity = 0.012; scene.fogColor = C3(0.045, 0.055, 0.08);
    cam = new B.ArcRotateCamera('cam', -Math.PI / 2, 0.92, 19, V3(0, 0.6, 0), scene);
    cam.lowerRadiusLimit = 2.2; cam.upperRadiusLimit = 30; cam.lowerBetaLimit = 0.3; cam.upperBetaLimit = 1.42; cam.minZ = 0.1;
    var hemi = new B.HemisphericLight('hemi', V3(0.2, 1, -0.3), scene); hemi.intensity = 0.5; hemi.groundColor = C3(0.16, 0.11, 0.1); hemi.diffuse = C3(1, 0.9, 0.78);
    var key = new B.DirectionalLight('key', V3(-0.4, -1, 0.5), scene); key.intensity = 0.7; key.diffuse = C3(1, 0.84, 0.62);
    /* a soft glow on lit windows, machine lights and glowing meeples (off on Lower graphics) */
    if (!W.lowGfx) { try { W.glow = new B.GlowLayer('glow', scene, { mainTextureRatio: 0.35, blurKernelSize: 24 }); W.glow.intensity = 0.5; W.glow.customEmissiveColorSelector = function (mesh, sub, mt, res) { var e = mt && mt.emissiveColor; if (!e) { res.set(0, 0, 0, 0); return; } var k = mesh.metadata && mesh.metadata.meeple ? 0.3 : 1; res.set(e.r * k, e.g * k, e.b * k, 1); }; } catch (e) { W.glow = null; } }
    var lamp = new B.PointLight('lamp', V3(-10.5, 7, 6.9), scene); lamp.intensity = 0.35; lamp.diffuse = C3(1, 0.75, 0.45); lamp.range = 30;
    /* the desk lamp throws a warm pool of light over the tank */
    W.pool = new B.SpotLight('pool', V3(-10.4, 6.0, 6.8), V3(0.72, -0.62, -0.48), 1.05, 2.2, scene); W.pool.intensity = 1.45; W.pool.diffuse = C3(1, 0.8, 0.5); W.pool.specular = C3(0.5, 0.4, 0.25); W.pool.range = 34;
    W.tankLight = new B.PointLight('tank', V3(0, 4, 0), scene); W.tankLight.intensity = 0.25; W.tankLight.diffuse = C3(0.6, 1, 0.95); W.tankLight.range = 12;
    makeDotTex();
    buildLab(); buildTank(); buildDistricts(); buildDetail(); buildCrowd(); buildPrepModels(); buildDome(); buildShadows();
    setupInput();
    engine.runRenderLoop(function () { if (!W.paused) { tick(engine.getDeltaTime() / 1000); scene.render(); } });
    window.addEventListener('resize', function () { W.resize(); });
    ready = true; return true;
  };
  /* graphics quality: phones get a capped pixel ratio; 'Lower graphics' renders at half resolution with fewer particles */
  W.lowGfx = false;
  W.setQuality = function (low) { W.lowGfx = !!low; if (!engine) return; engine.setHardwareScalingLevel(low ? 1.6 : 1 / Math.min(window.devicePixelRatio || 1, 1.5)); W.resize(); };
  W.resize = function () { if (engine) { engine.resize(); W.fitView(); } };
  /* render only into the part of the canvas the panels do not cover, so the tank stays centred in view */
  W.fitView = function () {
    if (!cam) return; var app = document.getElementById('app'), pn = document.getElementById('panel'), hud = document.getElementById('hud');
    var W0 = app.clientWidth, H0 = app.clientHeight, x = 0, y = 0, w = 1, h = 1;
    if (pn && !pn.classList.contains('hidden') && W0 && H0 && !(document.body.classList.contains('side') && !document.body.classList.contains('panelopen'))) {
      var flipped = document.body.classList.contains('flipped'), r = pn.getBoundingClientRect(), pw = flipped ? r.height : r.width, ph = flipped ? r.width : r.height;
      var top = hud && !hud.classList.contains('hidden') ? hud.offsetHeight : 0;
      if (pw >= W0 - 2) { h = Math.max(0.25, 1 - (ph + top) / H0); y = ph / H0; }
      else { w = Math.max(0.3, 1 - pw / W0); h = 1 - top / H0; }
    }
    cam.viewport = new B.Viewport(x, y, w, h);
    /* narrow (portrait) views keep the whole tank in frame by fixing the horizontal field of view */
    var aspect = (w * W0) / Math.max(1, h * H0);
    if (aspect < 1.15) { cam.fovMode = B.Camera.FOVMODE_HORIZONTAL_FIXED; cam.fov = 0.95; } else { cam.fovMode = B.Camera.FOVMODE_VERTICAL_FIXED; cam.fov = 0.8; }
  };
  W.ready = function () { return ready; };

  function makeDotTex() {
    dotTex = new B.DynamicTexture('dot', { width: 64, height: 64 }, scene, false);
    var c = dotTex.getContext(), g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); dotTex.hasAlpha = true; dotTex.update();
  }

  /* ---------- the Maker's lab: bench, back wall, shelf, lamp, speaker, hatch ---------- */
  function buildLab() {
    var wood = mat('wood', [0.36, 0.22, 0.13]), dark = mat('darkwood', [0.2, 0.13, 0.09]), brass = mat('brass', [0.72, 0.56, 0.28], { spec: 0.5 }), wall = mat('wall', [0.14, 0.2, 0.22]);
    var bench = B.MeshBuilder.CreateBox('bench', { width: 22, height: 0.6, depth: 13 }, scene); bench.position.y = -0.62; bench.material = wood;
    for (var i = 0; i < 8; i++) { var pl = B.MeshBuilder.CreateBox('plank' + i, { width: 22.02, height: 0.02, depth: 0.04 }, scene); pl.position.set(0, -0.31, -6.5 + i * 1.65 + 0.8); pl.material = dark; }
    var back = B.MeshBuilder.CreatePlane('backwall', { width: 40, height: 18 }, scene); back.position.set(0, 6, 8.5); back.material = wall;
    for (var t = 0; t < 7; t++) { var tile = B.MeshBuilder.CreateBox('wpanel' + t, { width: 5.4, height: 0.08, depth: 0.1 }, scene); tile.position.set(-16 + t * 5.4, 2.2, 8.4); tile.material = dark; }
    var shelf = B.MeshBuilder.CreateBox('shelf', { width: 12, height: 0.18, depth: 1.1 }, scene); shelf.position.set(0, 4.3, 7.7); shelf.material = dark;
    W.shelfY = 4.39;
    /* desk lamp */
    var lb = B.MeshBuilder.CreateCylinder('lampbase', { diameter: 1.2, height: 0.15 }, scene); lb.position.set(-11.6, -0.25, 7.1); lb.material = brass;
    var la = B.MeshBuilder.CreateCylinder('lamparm', { diameter: 0.12, height: 6.4 }, scene); la.position.set(-11.6, 2.9, 7.1); la.material = brass;
    var lh = B.MeshBuilder.CreateCylinder('lamphead', { diameterTop: 0.5, diameterBottom: 1.6, height: 1, tessellation: 20 }, scene); lh.position.set(-10.8, 6.6, 6.9); lh.rotation.z = -0.5; lh.material = mat('lampshade', [0.15, 0.32, 0.28]);
    var bulb = B.MeshBuilder.CreateSphere('bulb', { diameter: 0.55 }, scene); bulb.position.set(-10.55, 6.1, 6.9); bulb.material = mat('bulb', [1, 0.9, 0.6], { em: [1, 0.8, 0.45] });
    /* notebook and pencil (the Maker's ledger) */
    var nb = B.MeshBuilder.CreateBox('notebook', { width: 2.2, height: 0.12, depth: 1.6 }, scene); nb.position.set(8.4, -0.26, -4.2); nb.rotation.y = 0.3; nb.material = mat('nbcover', [0.45, 0.12, 0.1]);
    var pg = B.MeshBuilder.CreateBox('pages', { width: 2.1, height: 0.13, depth: 1.5 }, scene); pg.position.set(8.42, -0.255, -4.2); pg.rotation.y = 0.3; pg.material = mat('pages', [0.93, 0.9, 0.8]);
    var pen = B.MeshBuilder.CreateCylinder('pencil', { diameter: 0.08, height: 1.8 }, scene); pen.rotation.z = Math.PI / 2; pen.rotation.y = -0.4; pen.position.set(8.2, -0.15, -5.4); pen.material = mat('pencil', [0.9, 0.7, 0.15]);
    /* coffee cup */
    var cup = B.MeshBuilder.CreateCylinder('cup', { diameter: 0.8, height: 0.9 }, scene); cup.position.set(9.4, 0.13, -1.6); cup.material = mat('cup', [0.85, 0.85, 0.82]);
    var cof = B.MeshBuilder.CreateCylinder('coffee', { diameter: 0.7, height: 0.02 }, scene); cof.position.set(9.4, 0.55, -1.6); cof.material = mat('coffee', [0.22, 0.12, 0.06]);
    /* control box with dials (where crises are triggered) */
    var box = B.MeshBuilder.CreateBox('rig', { width: 2.6, height: 1, depth: 1.6 }, scene); box.position.set(-8.6, 0.2, -3.6); box.material = mat('rigmetal', [0.3, 0.32, 0.34], { spec: 0.4 });
    for (var k = 0; k < 4; k++) { var dial = B.MeshBuilder.CreateCylinder('dial' + k, { diameter: 0.36, height: 0.12 }, scene); dial.position.set(-9.5 + k * 0.6, 0.75, -3.6); dial.material = brass; }
    W.rigLights = []; for (var j = 0; j < 3; j++) { var rl = B.MeshBuilder.CreateSphere('rigl' + j, { diameter: 0.18 }, scene); rl.position.set(-9.3 + j * 0.7, 0.72, -4.25); rl.material = mat('rigl' + j, [0.2, 0.2, 0.2], { em: [0.1, 0.1, 0.1] }); W.rigLights.push(rl); }
    /* the ticker-tape machine: messages type out onto a paper strip that feeds into the tank */
    var tk = B.MeshBuilder.CreateBox('ticker', { width: 1.5, height: 0.7, depth: 1.1 }, scene); tk.position.set(-4.3, 0.05, -5.3); tk.material = mat('tickm', [0.18, 0.2, 0.22], { spec: 0.4 });
    var tkTop = B.MeshBuilder.CreateBox('tickertop', { width: 1.3, height: 0.08, depth: 0.9 }, scene); tkTop.position.set(-4.3, 0.44, -5.3); tkTop.material = brass;
    var roll = B.MeshBuilder.CreateCylinder('tickroll', { diameter: 0.34, height: 0.3, tessellation: 20 }, scene); roll.rotation.z = Math.PI / 2; roll.position.set(-4.3, 0.68, -5.45); roll.material = mat('roll', [0.95, 0.93, 0.85]);
    W.tickLamp = B.MeshBuilder.CreateSphere('ticklamp', { diameter: 0.16 }, scene); W.tickLamp.position.set(-4.85, 0.55, -4.8); W.tickLamp.material = mat('ticklampm', [0.3, 0.2, 0.1], { em: [0.2, 0.1, 0.02] });
    W.tapeTex = new B.DynamicTexture('tapetex', { width: 2048, height: 64 }, scene, true); W.tapeTex.hasAlpha = false;
    var strip = B.MeshBuilder.CreateGround('tapestrip', { width: 6.6, height: 0.26 }, scene); strip.position.set(-0.3, 0.2, -4.72); strip.rotation.z = 0.012;
    var sm = new B.StandardMaterial('tapem', scene); sm.diffuseTexture = W.tapeTex; sm.emissiveColor = C3(0.55, 0.55, 0.5); sm.specularColor = C3(0, 0, 0); strip.material = sm; strip.isPickable = false; W.tapeStrip = strip;
    W.drawTape('', -1);
    /* hoses from rig to tank */
    var hose = B.MeshBuilder.CreateTube('hose', { path: [V3(-7.3, 0.2, -3.6), V3(-7, 0.1, -2.2), V3(-6.6, 0.5, -1.2)], radius: 0.09 }, scene); hose.material = mat('hose', [0.12, 0.12, 0.12]);
    buildOutside(brass);
  }
  /* ---------- the lab wall: Market Board (chalkboard), door, window; leaks and agents ---------- */
  function buildOutside(brass) {
    var fr = B.MeshBuilder.CreateBox('boardframe', { width: 7.4, height: 4.6, depth: 0.2 }, scene); fr.position.set(10.5, 6.6, 8.38); fr.material = mat('boardfr', [0.36, 0.24, 0.13]);
    var bd = B.MeshBuilder.CreatePlane('board', { width: 7, height: 4.2 }, scene); bd.position.set(10.5, 6.6, 8.26);
    W.boardTex = new B.DynamicTexture('boardtex', { width: 700, height: 420 }, scene, true);
    var bm = new B.StandardMaterial('boardm', scene); bm.diffuseTexture = W.boardTex; bm.emissiveColor = C3(0.35, 0.38, 0.35); bm.specularColor = C3(0, 0, 0); bd.material = bm;
    bd.metadata = { board: true }; fr.metadata = { board: true };
    W.drawBoard({});
    var door = B.MeshBuilder.CreateBox('labdoor', { width: 3.4, height: 7, depth: 0.2 }, scene); door.position.set(-14.5, 3, 8.36); door.material = mat('doorm', [0.3, 0.19, 0.11]);
    var knob = B.MeshBuilder.CreateSphere('knob', { diameter: 0.35 }, scene); knob.position.set(-13.2, 3, 8.2); knob.material = brass;
    var wf = B.MeshBuilder.CreateBox('winframe', { width: 4.2, height: 3.4, depth: 0.2 }, scene); wf.position.set(17, 7, 8.38); wf.material = mat('winfr', [0.3, 0.2, 0.12]);
    var wg = B.MeshBuilder.CreatePlane('winglass', { width: 3.8, height: 3 }, scene); wg.position.set(17, 7, 8.26); W.winMat = mat('winm', [0.12, 0.16, 0.3], { em: [0.05, 0.08, 0.18] }); wg.material = W.winMat;
    W.puddle = B.MeshBuilder.CreateDisc('puddle', { radius: 1.6, tessellation: 28 }, scene); W.puddle.rotation.x = Math.PI / 2; W.puddle.scaling.y = 0.5; W.puddle.position.set(-13.5, -0.3, 6.2); W.puddle.material = mat('puddlem', [0.25, 0.5, 0.85], { alpha: 0.7, spec: 1 }); W.puddle.setEnabled(false); W.puddle.isPickable = false;
    W.mouse = B.MeshBuilder.CreateSphere('labmouse', { diameterX: 0.5, diameterY: 0.3, diameterZ: 0.3 }, scene); W.mouse.material = mat('mousem', [0.55, 0.55, 0.55]); W.mouse.position.set(-6, -0.15, 6); W.mouse.setEnabled(false); W.mouse.isPickable = false;
    W.agentsM = [0, 1].map(function (i) { var a = B.MeshBuilder.CreateCapsule('agent' + i, { radius: 0.45, height: 2.4 }, scene); a.position.set(16.2 + i * 1.4, 6.6, 8.2); a.material = mat('agentm', [0.05, 0.05, 0.07]); a.setEnabled(false); a.isPickable = false; return a; });
    W.leakSmoke = null;
  }
  W.drawBoard = function (rows) {
    if (!W.boardTex) return; var c = W.boardTex.getContext();
    c.fillStyle = '#1e2a24'; c.fillRect(0, 0, 700, 420); c.fillStyle = '#f3f1e8'; c.font = 'bold 34px sans-serif'; c.fillText('MARKET', 24, 46);
    c.font = '22px sans-serif'; c.fillStyle = '#e8e5d8'; c.fillText(rows.season || '', 210, 44);
    (rows.list || []).slice(0, 9).forEach(function (r, i) { var y = 92 + i * 36; c.fillStyle = '#f3f1e8'; c.font = '26px sans-serif'; c.fillText(r.name, 24, y); c.fillText(r.price, 330, y); c.fillStyle = r.t > 0 ? '#9df09d' : r.t < 0 ? '#ff9a8a' : '#d8d8d8'; c.fillText(r.t > 0 ? '▲' : r.t < 0 ? '▼' : '–', 470, y);
      var h = r.h || []; if (h.length > 1) { var mn = Math.min.apply(null, h), mx = Math.max.apply(null, h), sp = Math.max(1, mx - mn); c.strokeStyle = '#f3f1e8'; c.lineWidth = 2; c.beginPath(); h.forEach(function (v, k) { var x = 520 + k * 22, yy = y - 4 - (v - mn) / sp * 20; if (k) c.lineTo(x, yy); else c.moveTo(x, yy); }); c.stroke(); } });
    W.boardTex.update();
  };
  W.leaks = function (kinds) {
    if (!W.puddle) return; kinds = kinds || [];
    W.puddle.setEnabled(kinds.indexOf('water') >= 0); W.mouse.setEnabled(kinds.indexOf('mouse') >= 0);
    W.winMat.emissiveColor = kinds.indexOf('glow') >= 0 ? C3(0.5, 0.9, 0.6) : C3(0.05, 0.08, 0.18);
    if (kinds.indexOf('smoke') >= 0 && !W.leakSmoke) { var p = new B.ParticleSystem('leaksmoke', 60, scene); p.particleTexture = dotTex; p.emitter = V3(17, 6, 8.1); p.minEmitBox = V3(-1.5, 0, 0); p.maxEmitBox = V3(1.5, 0.5, 0); p.color1 = new B.Color4(0.7, 0.7, 0.7, 0.6); p.color2 = new B.Color4(0.5, 0.5, 0.5, 0.5); p.colorDead = new B.Color4(0.4, 0.4, 0.4, 0); p.minSize = 0.5; p.maxSize = 1.2; p.minLifeTime = 1.5; p.maxLifeTime = 3; p.emitRate = 14; p.direction1 = V3(-0.2, 1, -0.2); p.direction2 = V3(0.2, 1.5, 0.1); p.minEmitPower = 0.5; p.maxEmitPower = 1; p.start(); W.leakSmoke = p; }
    if (kinds.indexOf('smoke') < 0 && W.leakSmoke) { W.leakSmoke.stop(); W.leakSmoke.dispose(); W.leakSmoke = null; }
  };
  W.agents = function (on) { (W.agentsM || []).forEach(function (a) { a.setEnabled(!!on); }); if (W.winMat) W.winMat.emissiveColor = on ? C3(0.3, 0.32, 0.4) : C3(0.05, 0.08, 0.18); };

  /* ---------- the glass tank ---------- */
  var TW = 13.2, TD = 8.6, TH = 4.2;
  function buildTank() {
    var soil = B.MeshBuilder.CreateBox('soil', { width: TW, height: 0.5, depth: TD }, scene); soil.position.y = -0.07; soil.material = mat('soil', [0.42, 0.33, 0.22]);
    var glass = mat('glass', [0.6, 0.85, 0.9], { alpha: 0.1, spec: 0.9 }); glass.backFaceCulling = false;
    var frame = mat('frame', [0.32, 0.24, 0.12], { spec: 0.4 });
    [[0, TD / 2, TW, 0.06], [0, -TD / 2, TW, 0.06]].forEach(function (p, i) { var g = B.MeshBuilder.CreateBox('glassz' + i, { width: p[2], height: TH, depth: p[3] }, scene); g.position.set(0, TH / 2 - 0.3, p[1]); g.material = glass; g.isPickable = false; });
    [[TW / 2], [-TW / 2]].forEach(function (p, i) { var g = B.MeshBuilder.CreateBox('glassx' + i, { width: 0.06, height: TH, depth: TD }, scene); g.position.set(p[0], TH / 2 - 0.3, 0); g.material = glass; g.isPickable = false; });
    /* brass frame edges */
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { var e = B.MeshBuilder.CreateBox('post', { width: 0.18, height: TH + 0.1, depth: 0.18 }, scene); e.position.set(sx * TW / 2, TH / 2 - 0.3, sz * TD / 2); e.material = frame; e.isPickable = false; }); });
    [-0.3, TH - 0.3].forEach(function (y, yi) {
      [-1, 1].forEach(function (sz) { var e = B.MeshBuilder.CreateBox('rail', { width: TW + 0.18, height: 0.16, depth: 0.16 }, scene); e.position.set(0, y, sz * TD / 2); e.material = frame; e.isPickable = false; });
      [-1, 1].forEach(function (sx) { var e = B.MeshBuilder.CreateBox('rail', { width: 0.16, height: 0.16, depth: TD + 0.18 }, scene); e.position.set(sx * TW / 2, y, 0); e.material = frame; e.isPickable = false; });
    });
    /* the speaker grille on the front rail: how the Maker talks to them */
    var spk = B.MeshBuilder.CreateCylinder('speaker', { diameter: 0.9, height: 0.25, tessellation: 24 }, scene); spk.rotation.x = Math.PI / 2; spk.position.set(-5.4, 0.25, -TD / 2 - 0.12); spk.material = mat('spk', [0.25, 0.2, 0.12], { spec: 0.6 });
    W.speakerMesh = spk; W.speakerMat = mat('spkglow', [0.2, 0.2, 0.2], { em: [0.1, 0.25, 0.2] });
    var cone = B.MeshBuilder.CreateDisc('spkcone', { radius: 0.34, tessellation: 24 }, scene); cone.position.set(-5.4, 0.25, -TD / 2 - 0.26); cone.material = W.speakerMat;
    /* the hatch where blueprints slide out */
    var hatch = B.MeshBuilder.CreateBox('hatch', { width: 1.4, height: 0.5, depth: 0.5 }, scene); hatch.position.set(4.6, 0.1, -TD / 2 - 0.25); hatch.material = frame;
    var slot = B.MeshBuilder.CreateBox('slot', { width: 1.1, height: 0.06, depth: 0.52 }, scene); slot.position.set(4.6, 0.12, -TD / 2 - 0.26); slot.material = mat('slotdark', [0.02, 0.02, 0.02]);
    hatchPaper = B.MeshBuilder.CreateBox('paper', { width: 0.9, height: 0.03, depth: 0.7 }, scene); hatchPaper.material = mat('paper', [0.85, 0.9, 1], { em: [0.25, 0.3, 0.4] }); hatchPaper.position.set(4.6, 0.12, -TD / 2 - 0.2); hatchPaper.isVisible = false;
    /* water pool near Shoreline */
    var pool = B.MeshBuilder.CreateDisc('pool', { radius: 1.3, tessellation: 32 }, scene); pool.rotation.x = Math.PI / 2; pool.position.set(Land.POOL.x, Land.POOL.y, Land.POOL.z); pool.material = mat('poolwater', [0.15, 0.45, 0.6], { em: [0.03, 0.12, 0.18], alpha: 0.85, spec: 0.8 });
    /* paths between districts */
    var path = mat('path', [0.55, 0.47, 0.34]);
    /* (the land now covers the whole floor) */
  }

  /* ---------- six districts ---------- */
  function buildDistricts() {
    var decoSpec = { shore: 'shell', grove: 'tree', ridge: 'rock', hollow: 'shroom', flats: 'crystal', spire: 'spire' };
    var deco = {
      tree: function () { var t = B.MeshBuilder.CreateCylinder('trunk', { diameter: 0.07, height: 0.25 }, scene); t.position.y = 0.12; t.material = mat('trunk', [0.35, 0.22, 0.12]); var c = B.MeshBuilder.CreateCylinder('crown', { diameterTop: 0, diameterBottom: 0.34, height: 0.5, tessellation: 7 }, scene); c.position.y = 0.45; c.material = mat('leaf', [0.18, 0.45, 0.2]); return merge([t, c], 'tree'); },
      rock: function () { var r = B.MeshBuilder.CreatePolyhedron('rock', { type: 2, size: 0.13 }, scene); r.position.y = 0.06; r.material = mat('rockm', [0.5, 0.48, 0.47]); return r; },
      shell: function () { var s = B.MeshBuilder.CreateSphere('shell', { diameter: 0.14, slice: 0.5, segments: 6 }, scene); s.material = mat('shellm', [0.95, 0.8, 0.72]); return s; },
      shroom: function () { var st = B.MeshBuilder.CreateCylinder('stem', { diameter: 0.05, height: 0.14 }, scene); st.position.y = 0.07; st.material = mat('stemm', [0.9, 0.88, 0.8]); var cp = B.MeshBuilder.CreateSphere('cap', { diameter: 0.18, slice: 0.5, segments: 8 }, scene); cp.position.y = 0.13; cp.material = mat('capm', [0.55, 0.3, 0.6], { em: [0.15, 0.05, 0.2] }); return merge([st, cp], 'shroom'); },
      crystal: function () { var c = B.MeshBuilder.CreateCylinder('crys', { diameterTop: 0, diameterBottom: 0.1, height: 0.3, tessellation: 4 }, scene); c.position.y = 0.15; c.material = mat('crysm', [0.9, 0.95, 1], { em: [0.2, 0.25, 0.3] }); return c; },
      spire: function () { var parts = [], stone = mat('sprm', [0.78, 0.56, 0.4]), roofm = mat('sprroof', [0.75, 0.22, 0.18]), winm = mat('sprwin', [1, 0.85, 0.45], { em: [1, 0.7, 0.3] });
        var b1 = B.MeshBuilder.CreateCylinder('spb1', { diameter: 0.42, height: 0.32, tessellation: 10 }, scene); b1.position.y = 0.16; b1.material = stone; parts.push(b1);
        var b2 = B.MeshBuilder.CreateCylinder('spb2', { diameter: 0.3, height: 0.3, tessellation: 10 }, scene); b2.position.y = 0.47; b2.material = stone; parts.push(b2);
        var b3 = B.MeshBuilder.CreateCylinder('spb3', { diameter: 0.2, height: 0.22, tessellation: 10 }, scene); b3.position.y = 0.73; b3.material = stone; parts.push(b3);
        [0.2, 0.5, 0.75].forEach(function (y, k) { var w = B.MeshBuilder.CreateBox('spw' + k, { width: 0.06, height: 0.07, depth: 0.02 }, scene); w.position.set(0, y, -(0.21 - k * 0.055)); w.material = winm; parts.push(w); });
        var rf = B.MeshBuilder.CreateCylinder('sprf', { diameterTop: 0, diameterBottom: 0.3, height: 0.3, tessellation: 10 }, scene); rf.position.y = 0.99; rf.material = roofm; parts.push(rf);
        var pole = B.MeshBuilder.CreateCylinder('sppo', { diameter: 0.015, height: 0.22 }, scene); pole.position.y = 1.24; pole.material = mat('sppom', [0.3, 0.2, 0.1]); parts.push(pole);
        var flag = B.MeshBuilder.CreateBox('spfl', { width: 0.12, height: 0.07, depth: 0.005 }, scene); flag.position.set(0.06, 1.31, 0); flag.material = mat('spflm', [1, 0.85, 0.2], { em: [0.4, 0.3, 0.05] }); parts.push(flag);
        var ring = B.MeshBuilder.CreateTorus('spring', { diameter: 0.34, thickness: 0.03, tessellation: 12 }, scene); ring.position.y = 0.33; ring.material = mat('springm', [0.6, 0.4, 0.28]); parts.push(ring);
        return merge(parts, 'spire'); }
    };
    var decoMesh = {};
    /* ONE connected landscape: the six districts are regions of the same land (no slabs, no gaps) */
    Land.setup(D.DISTRICTS.map(function (dd, i) { var p = districtPos(i); return { terrain: dd.terrain, x: p.x, z: p.z, baseY: dd.h - 0.06 + 0.175 }; }));
    Land.roads = []; var rdone = {}; Object.keys(D.NEAR).forEach(function (a) { D.NEAR[a].forEach(function (b) { var k = Math.min(a, b) + '-' + Math.max(a, b); if (rdone[k]) return; rdone[k] = 1; var A = districtPos(+a), Bp = districtPos(+b); if (Math.hypot(Bp.x - A.x, Bp.z - A.z) > 5) return; Land.roads.push([A.x, A.z, Bp.x, Bp.z]); }); });
    var land = Land.buildOne(scene, TW, TD, W.lowGfx ? 80 : 150); W.lands.push(land); W.land = land;
    Land.buildStream(scene, mat('streamw', [0.22, 0.52, 0.7], { em: [0.06, 0.18, 0.28], alpha: 0.85, spec: 1 }));
    D.DISTRICTS.forEach(function (dd, i) {
      var p = districtPos(i), h = dd.h, sk = h - 0.06, baseY = sk + 0.175;
      var plate = new B.Mesh('plate' + i, scene); plate.position.set(p.x, 0, p.z); /* kept for code that shakes a district */
      /* a banner post marks each district's heart */
      var bp = B.MeshBuilder.CreateCylinder('banner' + i, { diameter: 0.035, height: 0.55 }, scene), fl = B.MeshBuilder.CreateBox('flag' + i, { width: 0.22, height: 0.13, depth: 0.01 }, scene);
      var by = baseY + Land.h(i, 0.55, -0.55); bp.position.set(p.x + 0.55, by + 0.27, p.z - 0.55); bp.material = mat('bpost', [0.4, 0.28, 0.16]); fl.position.set(p.x + 0.66, by + 0.47, p.z - 0.55); fl.material = mat('flagm' + i, dd.color, { em: [dd.color[0] * 0.3, dd.color[1] * 0.3, dd.color[2] * 0.3] }); bp.isPickable = fl.isPickable = false;
      plates.push(plate); plateTop.push(baseY); centers.push(V3(p.x, baseY + Land.h(i, 0, 0), p.z)); W.flags = W.flags || []; W.flags.push(fl);
      var kind = decoSpec[dd.terrain]; if (!decoMesh[kind]) { decoMesh[kind] = deco[kind](); decoMesh[kind].isPickable = false; decoMesh[kind].alwaysSelectAsActiveMesh = true; decoMesh[kind]._list = []; }
      var n = kind === 'spire' ? 1 : kind === 'tree' ? 10 : 8;
      for (var k = 0; k < n; k++) { var a = (k / n) * Math.PI * 2 + i * 1.3 + (k % 2) * 0.4, r = kind === 'spire' ? 0 : 0.5 + (k % 4) * 0.32; var lx = Math.cos(a) * r, lz = Math.sin(a) * r; decoMesh[kind]._list.push(B.Matrix.Compose(V3(1, 1, 1).scale(kind === 'spire' ? 1.3 : kind === 'tree' ? 0.55 + ((k * 37) % 10) / 22 : 0.75 + ((k * 37) % 10) / 18), B.Quaternion.RotationYawPitchRoll(a, 0, 0), V3(p.x + lx, baseY + Land.h(i, lx, lz), p.z + lz))); }
    });
    Object.keys(decoMesh).forEach(function (k) { var mm = decoMesh[k], buf = new Float32Array(mm._list.length * 16); mm._list.forEach(function (mx, i) { mx.copyToArray(buf, i * 16); }); mm.thinInstanceSetBuffer('matrix', buf, 16, true); decoMeshes.push(mm); });
    ring = B.MeshBuilder.CreateTorus('selring', { diameter: 3.8, thickness: 0.05, tessellation: 6 }, scene); ring.rotation.y = Math.PI / 6; ring.material = mat('ringm', [1, 0.8, 0.2], { em: [1, 0.7, 0.1] }); ring.isPickable = false; ring.isVisible = false;
    hoverRing = B.MeshBuilder.CreateTorus('hovring', { diameter: 4.0, thickness: 0.05, tessellation: 6 }, scene); hoverRing.rotation.y = Math.PI / 6; hoverRing.material = mat('hovm', [0.6, 1, 0.95], { em: [0.4, 0.9, 0.85], alpha: 0.7 }); hoverRing.isPickable = false; hoverRing.isVisible = false;
    /* huts: one thin-instanced mesh for all districts */
    var body = B.MeshBuilder.CreateCylinder('hutb', { diameter: 0.24, height: 0.17, tessellation: 8 }, scene); body.position.y = 0.085; body.material = mat('hutwall', [0.85, 0.76, 0.58]);
    var roof = B.MeshBuilder.CreateCylinder('hutr', { diameterTop: 0, diameterBottom: 0.32, height: 0.17, tessellation: 8 }, scene); roof.position.y = 0.25; roof.material = mat('hutroof', [0.5, 0.25, 0.18]);
    var wm = mat('hutwin', [1, 0.85, 0.4], { em: [1, 0.78, 0.36] }), win = B.MeshBuilder.CreateBox('hutw', { width: 0.07, height: 0.06, depth: 0.02 }, scene); win.position.set(0, 0.1, -0.12); win.material = wm;
    var win2 = B.MeshBuilder.CreateBox('hutw2', { width: 0.02, height: 0.06, depth: 0.07 }, scene); win2.position.set(0.12, 0.1, 0); win2.material = wm; var win3 = win2.clone('hutw3'); win3.position.x = -0.12;
    hutMesh = merge([body, roof, win, win2, win3], 'huts'); hutMesh.isPickable = false; hutMesh.alwaysSelectAsActiveMesh = true; hutMesh.thinInstanceSetBuffer('matrix', new Float32Array(16), 16, false); hutMesh.thinInstanceCount = 0;
  }
  /* ---------- details on the land: water, fields, fences, market stalls, paths ---------- */
  var detail = [], smoke = [], smokeD = -1, shadowGen = null, scarMeshes = [];
  /* the main camera's view-projection (the lens camera also renders, so never trust the scene's last matrix) */
  function camTM() { return cam.getViewMatrix().multiply(cam.getProjectionMatrix()); }
  W.camTM = camTM;
  function thin(mesh, mats) { var buf = new Float32Array(Math.max(1, mats.length) * 16); mats.forEach(function (m, i) { m.copyToArray(buf, i * 16); }); mesh.thinInstanceSetBuffer('matrix', buf, 16, true); mesh.thinInstanceCount = mats.length; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; return mesh; }
  function buildDetail() {
    var wm = mat('landwater', [0.18, 0.45, 0.62], { em: [0.04, 0.14, 0.22], alpha: 0.82, spec: 0.9 });
    Land.water(scene, 'hollowpond', Land.cx[3], plateTop[3] + 0.11, Land.cz[3], 0.42, wm);
    /* crop rows and fences on gentle ground */
    var crop = B.MeshBuilder.CreateBox('crop', { width: 0.26, height: 0.05, depth: 0.035 }, scene); crop.material = mat('cropm', [0.42, 0.56, 0.2], { em: [0.02, 0.03, 0.01] });
    var post = B.MeshBuilder.CreateCylinder('fpost', { diameter: 0.025, height: 0.09 }, scene); post.material = mat('fpostm', [0.45, 0.32, 0.2]);
    var stall = (function () { var b0 = B.MeshBuilder.CreateBox('stallb', { width: 0.22, height: 0.1, depth: 0.14 }, scene); b0.position.y = 0.05; b0.material = mat('stallbm', [0.6, 0.45, 0.3]); var rf = B.MeshBuilder.CreateBox('stallr', { width: 0.28, height: 0.03, depth: 0.2 }, scene); rf.position.y = 0.16; rf.rotation.x = 0.2; rf.material = mat('stallrm', [0.85, 0.25, 0.2]); var pl = B.MeshBuilder.CreateCylinder('stallp', { diameter: 0.02, height: 0.16 }, scene); pl.position.set(0.11, 0.08, 0.08); pl.material = mat('stallpm', [0.3, 0.25, 0.2]); return merge([b0, rf, pl], 'stall'); })();
    var cm = [], pm = [], sm = [];
    var FIELDS = { 0: [[0.7, 0.4]], 1: [[-0.7, -0.6], [0.5, 0.8]], 3: [[0.9, -0.6]], 4: [[-0.6, 0.5], [0.6, -0.6]], 5: [[0.9, 0.9]] };
    Object.keys(FIELDS).forEach(function (dk) {
      var d = +dk; FIELDS[d].forEach(function (f) {
        W.fieldPos = W.fieldPos || []; W.fieldPos.push({ d: d, x: Land.cx[d] + f[0], z: Land.cz[d] + f[1] });
        for (var r = 0; r < 4; r++) for (var c = 0; c < 2; c++) { var lx = f[0] + c * 0.3 - 0.15, lz = f[1] + r * 0.09 - 0.14; if (!Land.inside(lx, lz)) continue; cm.push(B.Matrix.Compose(one, B.Quaternion.Identity(), V3(Land.cx[d] + lx, plateTop[d] + Land.h(d, lx, lz) + 0.02, Land.cz[d] + lz))); }
        [[-0.33, -0.22], [0.33, -0.22], [-0.33, 0.22], [0.33, 0.22], [0, -0.22], [0, 0.22]].forEach(function (o) { var lx = f[0] + o[0], lz = f[1] + o[1]; if (Land.inside(lx, lz)) pm.push(B.Matrix.Compose(one, B.Quaternion.Identity(), V3(Land.cx[d] + lx, plateTop[d] + Land.h(d, lx, lz) + 0.045, Land.cz[d] + lz))); });
      });
      var sx = -0.35, sz = 0.2; sm.push(B.Matrix.Compose(one, B.Quaternion.RotationYawPitchRoll(d, 0, 0), V3(Land.cx[d] + sx, plateTop[d] + Land.h(d, sx, sz), Land.cz[d] + sz)));
    });
    [1, 2].forEach(function (d) { var sx = 0.2, sz = -0.4; sm.push(B.Matrix.Compose(one, B.Quaternion.RotationYawPitchRoll(d, 0, 0), V3(Land.cx[d] + sx, plateTop[d] + Land.h(d, sx, sz), Land.cz[d] + sz))); });
    detail.push(thin(crop, cm), thin(post, pm), thin(stall, sm));
    /* stone paths between neighbouring districts */
    var pmat = mat('pathstone', [0.62, 0.56, 0.46]), done = {};
    /* roads are painted into the land itself (Land.roads) */
    /* the diorama: round trees, birches and rocks (mid zoom); gardens, crates, laundry lines, workshops and wells (close zoom) */
    var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    var spot = function (d, r0, r1) { for (var t = 0; t < 12; t++) { var a = rnd() * Math.PI * 2, r = r0 + rnd() * (r1 - r0), lx = Math.cos(a) * r, lz = Math.sin(a) * r; if (Land.inside(lx, lz)) return { lx: lx, lz: lz, x: Land.cx[d] + lx, z: Land.cz[d] + lz, y: plateTop[d] + Land.h(d, lx, lz), a: a }; } return null; };
    var mk = function (parts, name) { return merge(parts, name); };
    var trunkM = mat('trunkm', [0.42, 0.28, 0.16]), leafA = mat('leafa', [0.3, 0.6, 0.25], { em: [0.02, 0.05, 0.01] }), leafB = mat('leafb', [0.55, 0.72, 0.3], { em: [0.03, 0.05, 0.01] }), leafC = mat('leafc', [0.85, 0.55, 0.2]);
    var rt = (function () { var tk = B.MeshBuilder.CreateCylinder('rtk', { diameter: 0.04, height: 0.16 }, scene); tk.position.y = 0.08; tk.material = trunkM; var c1 = B.MeshBuilder.CreateSphere('rtc', { diameter: 0.22, segments: 6 }, scene); c1.position.y = 0.24; c1.material = leafA; var c2 = B.MeshBuilder.CreateSphere('rtc2', { diameter: 0.15, segments: 5 }, scene); c2.position.set(0.06, 0.3, 0.03); c2.material = leafB; return mk([tk, c1, c2], 'roundtree'); })();
    var bt = (function () { var tk = B.MeshBuilder.CreateCylinder('btk', { diameter: 0.025, height: 0.26 }, scene); tk.position.y = 0.13; tk.material = mat('birch', [0.92, 0.9, 0.85]); var c1 = B.MeshBuilder.CreateCylinder('btc', { diameterTop: 0.02, diameterBottom: 0.14, height: 0.2, tessellation: 7 }, scene); c1.position.y = 0.3; c1.material = leafC; return mk([tk, c1], 'birch'); })();
    var rk = B.MeshBuilder.CreateIcoSphere('rock', { radius: 0.06, subdivisions: 1, flat: true }, scene); rk.material = mat('rockm', [0.55, 0.53, 0.5]);
    var mats = { rt: [], bt: [], rk: [] };
    for (var d = 0; d < 6; d++) {
      var nT = [5, 7, 3, 6, 2, 3][d], nR = [3, 2, 6, 4, 5, 4][d];
      for (var q = 0; q < nT; q++) { var sp = spot(d, 1.0, 1.45); if (!sp) continue; var sc = 0.75 + rnd() * 0.6; (q % 3 === 2 ? mats.bt : mats.rt).push(B.Matrix.Compose(V3(sc, sc, sc), B.Quaternion.RotationYawPitchRoll(rnd() * 6, 0, 0), V3(sp.x, sp.y, sp.z))); }
      for (q = 0; q < nR; q++) { sp = spot(d, 0.5, 1.5); if (!sp) continue; var s2 = 0.5 + rnd() * 1.1; mats.rk.push(B.Matrix.Compose(V3(s2 * 1.3, s2 * 0.7, s2), B.Quaternion.RotationYawPitchRoll(rnd() * 6, 0, 0), V3(sp.x, sp.y + 0.01, sp.z))); }
    }
    detail.push(thin(rt, mats.rt), thin(bt, mats.bt), thin(rk, mats.rk));
    var tuft = (function () { var parts = []; for (var q2 = 0; q2 < 4; q2++) { var bl = B.MeshBuilder.CreateCylinder('tuft' + q2, { diameterTop: 0, diameterBottom: 0.025, height: 0.09, tessellation: 3 }, scene); bl.position.set((q2 - 1.5) * 0.015, 0.04, (q2 % 2) * 0.012); bl.rotation.z = (q2 - 1.5) * 0.25; bl.material = mat('tuftm', [0.45, 0.68, 0.28]); parts.push(bl); } return merge(parts, 'tufts'); })();
    var reed = (function () { var parts = []; for (var q3 = 0; q3 < 3; q3++) { var st = B.MeshBuilder.CreateCylinder('reed' + q3, { diameter: 0.01, height: 0.18 }, scene); st.position.set(q3 * 0.02 - 0.02, 0.09, 0); st.material = mat('reedm', [0.5, 0.6, 0.3]); var hd = B.MeshBuilder.CreateCylinder('reedh' + q3, { diameter: 0.022, height: 0.05 }, scene); hd.position.set(q3 * 0.02 - 0.02, 0.19, 0); hd.material = mat('reedhm', [0.45, 0.3, 0.18]); parts.push(st, hd); } return merge(parts, 'reeds'); })();
    var salt = (function () { var parts = []; for (var q4 = 0; q4 < 3; q4++) { var cr2 = B.MeshBuilder.CreateCylinder('salt' + q4, { diameterTop: 0, diameterBottom: 0.05, height: 0.08 + q4 * 0.03, tessellation: 4 }, scene); cr2.position.set(q4 * 0.03 - 0.03, 0.04, (q4 % 2) * 0.02); cr2.rotation.z = (q4 - 1) * 0.3; cr2.material = mat('saltm', [0.95, 0.97, 1], { em: [0.25, 0.3, 0.35] }); parts.push(cr2); } return merge(parts, 'salts'); })();
    var flw = (function () { var parts = [], fc = [[1, 0.45, 0.6], [1, 0.9, 0.35], [0.75, 0.55, 1], [1, 1, 1]]; for (var q5 = 0; q5 < 4; q5++) { var f2 = B.MeshBuilder.CreateSphere('flw' + q5, { diameter: 0.028, segments: 4 }, scene); f2.position.set(Math.cos(q5 * 1.6) * 0.04, 0.03, Math.sin(q5 * 1.6) * 0.04); f2.material = mat('flwm' + q5, fc[q5], { em: [fc[q5][0] * 0.3, fc[q5][1] * 0.3, fc[q5][2] * 0.3] }); parts.push(f2); } return merge(parts, 'flowers'); })();
    var dm = { tuft: [], reed: [], salt: [], flw: [] }, rs = 11, r2 = function () { rs = (rs * 16807) % 2147483647; return (rs - 1) / 2147483646; };
    for (var sN = 0; sN < (W.lowGfx ? 260 : 520); sN++) { var xx = (r2() - 0.5) * (TW - 0.6), zz = (r2() - 0.5) * (TD - 0.6), dd2 = Land.districtAt(xx, zz), ter = D.DISTRICTS[dd2].terrain, yy = heightAt(xx, zz), sd2 = Land.streamDist(xx, zz), pdd = Math.hypot(xx - Land.POOL.x, zz - Land.POOL.z);
      if (Land.roadDist(xx, zz) < 0.14) continue; var M3 = B.Matrix.Compose(V3(0.8 + r2() * 0.6, 0.8 + r2() * 0.6, 0.8 + r2() * 0.6), B.Quaternion.RotationYawPitchRoll(r2() * 6, 0, 0), V3(xx, yy, zz));
      if ((sd2 < 0.32 && sd2 > 0.1) || (pdd > Land.POOL.r - 0.1 && pdd < Land.POOL.r + 0.35)) dm.reed.push(M3); else if (ter === 'flats') { if (r2() < 0.5) dm.salt.push(M3); } else if (ter === 'grove' || ter === 'hollow' || ter === 'shore') { if (r2() < 0.75) dm.tuft.push(M3); else dm.flw.push(M3); } else if (r2() < 0.35) dm.tuft.push(M3); }
    detail.push(thin(tuft, dm.tuft), thin(reed, dm.reed), thin(salt, dm.salt), thin(flw, dm.flw));
    var wood = mat('crate', [0.62, 0.44, 0.24]), cloth = [mat('cloth1', [0.9, 0.3, 0.3]), mat('cloth2', [0.3, 0.5, 0.9]), mat('cloth3', [0.95, 0.85, 0.4])];
    var crate = (function () { var c = B.MeshBuilder.CreateBox('crb', { size: 0.07 }, scene); c.position.y = 0.035; c.material = wood; var c2 = B.MeshBuilder.CreateBox('crb2', { size: 0.05 }, scene); c2.position.set(0.06, 0.025, 0.02); c2.material = wood; var c3 = B.MeshBuilder.CreateBox('crb3', { size: 0.05 }, scene); c3.position.set(0.02, 0.095, 0); c3.material = wood; return mk([c, c2, c3], 'crates'); })();
    var laundry = (function () { var p1 = B.MeshBuilder.CreateCylinder('lp1', { diameter: 0.015, height: 0.16 }, scene); p1.position.set(-0.14, 0.08, 0); p1.material = trunkM; var p2 = p1.clone('lp2'); p2.position.x = 0.14; var ln = B.MeshBuilder.CreateBox('lln', { width: 0.28, height: 0.004, depth: 0.004 }, scene); ln.position.y = 0.155; ln.material = mat('rope', [0.9, 0.88, 0.8]); var parts = [p1, p2, ln]; for (var k = 0; k < 3; k++) { var cl = B.MeshBuilder.CreateBox('cl' + k, { width: 0.05, height: 0.06, depth: 0.004 }, scene); cl.position.set(-0.08 + k * 0.08, 0.12, 0); cl.material = cloth[k]; parts.push(cl); } return mk(parts, 'laundry'); })();
    var garden = (function () { var soil = B.MeshBuilder.CreateBox('soil', { width: 0.18, height: 0.025, depth: 0.12 }, scene); soil.position.y = 0.012; soil.material = mat('soilm', [0.35, 0.24, 0.15]); var parts = [soil]; var fc = [mat('fl1', [1, 0.4, 0.6], { em: [0.3, 0.1, 0.15] }), mat('fl2', [1, 0.9, 0.3], { em: [0.3, 0.25, 0.05] }), mat('fl3', [0.7, 0.5, 1], { em: [0.2, 0.15, 0.3] })]; for (var k = 0; k < 6; k++) { var f = B.MeshBuilder.CreateSphere('fl' + k, { diameter: 0.03, segments: 4 }, scene); f.position.set(-0.06 + (k % 3) * 0.06, 0.04, k < 3 ? -0.03 : 0.03); f.material = fc[k % 3]; parts.push(f); } return mk(parts, 'garden'); })();
    var shop = (function () { var b0 = B.MeshBuilder.CreateBox('wsb', { width: 0.2, height: 0.13, depth: 0.15 }, scene); b0.position.y = 0.065; b0.material = mat('wsbm', [0.55, 0.5, 0.45]); var rf = B.MeshBuilder.CreateBox('wsr', { width: 0.23, height: 0.03, depth: 0.18 }, scene); rf.position.y = 0.145; rf.rotation.x = 0.12; rf.material = mat('wsrm', [0.3, 0.32, 0.36]); var ch = B.MeshBuilder.CreateCylinder('wsc', { diameter: 0.035, height: 0.1 }, scene); ch.position.set(0.06, 0.2, 0.03); ch.material = mat('wscm', [0.4, 0.25, 0.2]); var win = B.MeshBuilder.CreateBox('wsw', { width: 0.06, height: 0.04, depth: 0.005 }, scene); win.position.set(-0.04, 0.07, -0.078); win.material = mat('wswm', [1, 0.85, 0.5], { em: [1, 0.7, 0.3] }); var anv = B.MeshBuilder.CreateBox('anv', { width: 0.05, height: 0.03, depth: 0.025 }, scene); anv.position.set(0.08, 0.015, -0.11); anv.material = mat('anvm', [0.2, 0.2, 0.22], { spec: 0.8 }); return mk([b0, rf, ch, win, anv], 'workshop'); })();
    var well = (function () { var ring = B.MeshBuilder.CreateCylinder('wr', { diameter: 0.1, height: 0.05, tessellation: 10 }, scene); ring.position.y = 0.025; ring.material = mat('wellm', [0.6, 0.58, 0.55]); var wtr = B.MeshBuilder.CreateCylinder('ww', { diameter: 0.08, height: 0.01, tessellation: 10 }, scene); wtr.position.y = 0.048; wtr.material = mat('wellw', [0.2, 0.45, 0.65], { em: [0.05, 0.15, 0.25] }); var pA = B.MeshBuilder.CreateBox('wpa', { width: 0.01, height: 0.12, depth: 0.01 }, scene); pA.position.set(-0.045, 0.08, 0); pA.material = trunkM; var pB = pA.clone('wpb'); pB.position.x = 0.045; var rf = B.MeshBuilder.CreateBox('wrf', { width: 0.13, height: 0.012, depth: 0.08 }, scene); rf.position.y = 0.145; rf.material = mat('wrfm', [0.55, 0.25, 0.18]); return mk([ring, wtr, pA, pB, rf], 'well'); })();
    var cl = { crate: [], laundry: [], garden: [], shop: [], well: [] };
    for (d = 0; d < 6; d++) {
      [['crate', 3], ['laundry', 2], ['garden', 3], ['shop', 1], ['well', 1]].forEach(function (it) { for (var q = 0; q < it[1]; q++) { var sp = spot(d, it[0] === 'well' ? 0.05 : 0.55, it[0] === 'well' ? 0.25 : 1.2); if (!sp) continue; cl[it[0]].push(B.Matrix.Compose(one, B.Quaternion.RotationYawPitchRoll(rnd() * 6, 0, 0), V3(sp.x, sp.y, sp.z))); } });
    }
    W.closeDetail = [thin(crate, cl.crate), thin(laundry, cl.laundry), thin(garden, cl.garden), thin(shop, cl.shop), thin(well, cl.well)];
    W.closeDetail.forEach(function (m) { m.isVisible = false; });
    /* drifting motes in the warm light */
    var ps = new B.ParticleSystem('motes', 60, scene); ps.particleTexture = dotTex; ps.emitter = V3(0, 1.6, 0); ps.minEmitBox = V3(-6, -1, -4); ps.maxEmitBox = V3(6, 1.5, 4);
    ps.color1 = new B.Color4(1, 0.9, 0.6, 0.35); ps.color2 = new B.Color4(0.8, 1, 0.9, 0.25); ps.colorDead = new B.Color4(1, 1, 1, 0); ps.minSize = 0.02; ps.maxSize = 0.05; ps.minLifeTime = 4; ps.maxLifeTime = 8; ps.emitRate = W.lowGfx ? 3 : 7;
    ps.direction1 = V3(-0.05, 0.02, -0.05); ps.direction2 = V3(0.05, 0.06, 0.05); ps.minEmitPower = 0.05; ps.maxEmitPower = 0.12; ps.blendMode = B.ParticleSystem.BLENDMODE_ONEONE; ps.start();
  }
  function buildShadows() {
    var app = document.getElementById('app'); if (W.lowGfx || (app && app.clientWidth < 700)) return;
    var key = scene.getLightByName('key'); key.position = V3(6, 14, -6);
    shadowGen = new B.ShadowGenerator(1024, key); shadowGen.bias = 0.002; shadowGen.usePercentageCloserFiltering = true;
    [hutMesh, agentMesh, workerMesh, radMesh].concat(decoMeshes).concat(Object.keys(prepMeshes).map(function (k) { return prepMeshes[k]; })).forEach(function (m) { if (m) shadowGen.addShadowCaster(m); });
    if (W.land) W.land.receiveShadows = true;
  }
  /* zoom detail levels: far = blocks and glow; mid = huts, fields, roads, defenses; close = smoke, people up close */
  function updateLod() {
    var r = cam.radius, lod = r > 26 ? 'far' : r > 8.5 ? 'mid' : 'close';
    if (lod !== W.lod) { W.lod = lod; detail.forEach(function (m) { m.isVisible = lod !== 'far'; }); (W.closeDetail || []).forEach(function (m) { m.isVisible = lod === 'close'; }); }
    if (lod === 'close') {
      var best = 0, bd = 99; for (var i = 0; i < 6; i++) { var dd = B.Vector3.Distance(cam.target, centers[i]); if (dd < bd) { bd = dd; best = i; } }
      if (best !== smokeD) { clearSmoke(); smokeD = best; (W.hutPos || []).filter(function (h) { return h.d === best; }).slice(0, W.lowGfx ? 2 : 4).forEach(function (h) { var p = new B.ParticleSystem('smoke', 30, scene); p.particleTexture = dotTex; p.emitter = V3(h.x, h.y + 0.34, h.z); p.minEmitBox = p.maxEmitBox = V3(0, 0, 0); p.color1 = new B.Color4(0.75, 0.75, 0.75, 0.5); p.color2 = new B.Color4(0.6, 0.6, 0.62, 0.4); p.colorDead = new B.Color4(0.5, 0.5, 0.5, 0); p.minSize = 0.04; p.maxSize = 0.1; p.minLifeTime = 1.2; p.maxLifeTime = 2.4; p.emitRate = 8; p.direction1 = V3(-0.03, 0.25, -0.03); p.direction2 = V3(0.05, 0.4, 0.05); p.minEmitPower = 0.2; p.maxEmitPower = 0.35; p.blendMode = B.ParticleSystem.BLENDMODE_STANDARD; p.start(); smoke.push(p); }); }
    } else if (smoke.length) clearSmoke();
  }
  function clearSmoke() { smoke.forEach(function (p) { p.stop(); p.dispose(); }); smoke = []; smokeD = -1; }
  /* the land remembers: scars from recent crises, memorials and ruins from legends, glowing sick huts */
  var SCARCOL = { flood: [0.3, 0.24, 0.15], fire: [0.08, 0.07, 0.06], quake: [0.2, 0.17, 0.14], freeze: [0.95, 0.97, 1], drought: [0.7, 0.55, 0.3], blight: [0.35, 0.28, 0.15], swarm: [0.3, 0.25, 0.12], fog: [0.55, 0.6, 0.25], dark: [0.1, 0.1, 0.15], germ: [0.3, 0.6, 0.35], social: [0.5, 0.2, 0.2] };
  function syncScars(G) {
    scarMeshes.forEach(function (m) { m.dispose(); }); scarMeshes = []; if (!G.cycle) return;
    (G.scars || []).forEach(function (sc, i) {
      var age = G.cycle - sc.c; if (age > 6) return; var col = SCARCOL[sc.t] || [0.3, 0.3, 0.3], a = (i * 2.1 + sc.d), r = 0.25 + (i % 3) * 0.3, lx = Math.cos(a) * r, lz = Math.sin(a) * r;
      var m = B.MeshBuilder.CreateDisc('scar', { radius: sc.t === 'quake' ? 0.05 : 0.28, tessellation: 12 }, scene); if (sc.t === 'quake') m.scaling.x = 12;
      m.rotation.x = Math.PI / 2; m.rotation.z = a; m.position.set(Land.cx[sc.d] + lx, plateTop[sc.d] + Land.h(sc.d, lx, lz) + 0.012, Land.cz[sc.d] + lz);
      m.material = mat('scarm', col, { alpha: Math.max(0.15, 0.75 - age * 0.1) }); m.isPickable = false; scarMeshes.push(m);
    });
    var l = G.lin; if (l) l.legends.forEach(function (x, i) {
      if (x.d == null) return; var lx = -0.9 + (i % 3) * 0.3, lz = 0.9, y = plateTop[x.d] + Land.h(x.d, lx, lz), cx = Land.cx[x.d] + lx, cz = Land.cz[x.d] + lz, m;
      if (x.kind === 'saved') { m = B.MeshBuilder.CreateCylinder('statue', { diameter: 0.08, height: 0.22 }, scene); m.position.set(cx, y + 0.11, cz); m.material = mat('statuem', [0.85, 0.7, 0.3], { em: [0.25, 0.2, 0.05], spec: 0.6 }); }
      else if (x.kind === 'abandoned') { m = B.MeshBuilder.CreateBox('ruin', { width: 0.2, height: 0.06, depth: 0.05 }, scene); m.position.set(cx, y + 0.03, cz); m.rotation.y = 0.5; m.material = mat('ruinm', [0.4, 0.38, 0.36]); }
      else if (x.kind === 'gift') { m = B.MeshBuilder.CreateDisc('flowers', { radius: 0.12, tessellation: 10 }, scene); m.rotation.x = Math.PI / 2; m.position.set(cx, y + 0.015, cz); m.material = mat('flowm', [0.95, 0.5, 0.7], { em: [0.3, 0.1, 0.2] }); }
      if (m) { m.isPickable = false; scarMeshes.push(m); }
    });
    var sr = G.sickRecent || {}; Object.keys(sr).forEach(function (d) { if (G.cycle - sr[d] > 1) return; d = +d; (W.hutPos || []).filter(function (h) { return h.d === d; }).forEach(function (h) { var g = B.MeshBuilder.CreateSphere('sickglow', { diameter: 0.3, segments: 6 }, scene); g.position.set(h.x, h.y + 0.12, h.z); g.material = mat('sickm', [0.4, 1, 0.5], { em: [0.25, 0.7, 0.3], alpha: 0.22 }); g.isPickable = false; scarMeshes.push(g); }); });
  }
  /* tap up close: the nearest Neoterics or home under the finger */
  W.nearAt = function (p) {
    if (W.lod !== 'close') return null; var vp = cam.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()), k = engine.getHardwareScalingLevel(), off = (1 - 2 * cam.viewport.y - cam.viewport.height) * engine.getRenderHeight(), M = camTM(), best = null, bd = 26;
    agents.forEach(function (a, i) { var v = B.Vector3.Project(V3(a.x, heightAt(a.x, a.z) + 0.1, a.z), B.Matrix.Identity(), M, vp), dx = v.x * k - p.x, dy = (v.y + off) * k - p.y, dd = Math.sqrt(dx * dx + dy * dy); if (dd < bd) { bd = dd; best = { agent: i, home: a.home, job: a.job ? true : false, radical: a.rr < radPct }; } });
    if (best) return best; bd = 26;
    (W.hutPos || []).forEach(function (h, i) { var v = B.Vector3.Project(V3(h.x, h.y + 0.15, h.z), B.Matrix.Identity(), M, vp), dx = v.x * k - p.x, dy = (v.y + off) * k - p.y, dd = Math.sqrt(dx * dx + dy * dy); if (dd < bd) { bd = dd; best = { hut: i, home: h.d }; } });
    return best;
  };
  /* district borders drape over the land as dotted lines: gold when selected, teal on hover */
  var outlines = [];
  function outline(d, col) {
    var pts = [], R0 = 1.8; for (var k = 0; k <= 72; k++) { var a = k / 72 * Math.PI * 2, hr = R0 * Math.cos(Math.PI / 6) / Math.cos(((a + Math.PI / 6) % (Math.PI / 3)) - Math.PI / 6), x = centers[d].x + Math.cos(a) * hr, z = centers[d].z + Math.sin(a) * hr; pts.push(V3(x, heightAt(x, z) + 0.05, z)); }
    var l = B.MeshBuilder.CreateDashedLines('outline' + d, { points: pts, dashNb: 60, dashSize: 3, gapSize: 2 }, scene); l.color = C3(col[0], col[1], col[2]); l.isPickable = false; l.isVisible = false; return l;
  }
  W.select = function (d) { W.selected = d; ring.isVisible = false; outlines.forEach(function (o) { o.sel.isVisible = false; }); if (d == null || d < 0) return; if (!outlines.length) for (var i = 0; i < 6; i++) outlines.push({ sel: outline(i, [1, 0.82, 0.25]), hov: outline(i, [0.55, 1, 0.92]) }); outlines[d].sel.isVisible = true; };
  function hover(d) { hoverRing.isVisible = false; if (!outlines.length) for (var i = 0; i < 6; i++) outlines.push({ sel: outline(i, [1, 0.82, 0.25]), hov: outline(i, [0.55, 1, 0.92]) }); outlines.forEach(function (o, i) { o.hov.isVisible = i === d && W.selected !== i; }); }

  /* ---------- crowd of Neoterics ---------- */
  /* the Neoterics are chunky board-game meeples: round head merged into a body with stubby arms and legs */
  var MEEPLE = null;
  function meepleShape() {
    if (MEEPLE) return MEEPLE; var pts = [], H = 0.22;
    var raw = [[0, 0.17], [0.07, 0.0], [0.36, 0.0], [0.38, 0.05], [0.24, 0.3], [0.46, 0.42], [0.48, 0.5], [0.44, 0.56], [0.16, 0.6]];
    /* right half: feet, leg, arm, shoulder, then the head arc; mirrored for the left half */
    var right = raw.concat([[0.13, 0.66]]), arc = []; for (var q = 0; q <= 8; q++) { var ang = -0.95 + q * (0.95 + Math.PI / 2) / 8; arc.push([Math.cos(ang) * 0.17, 0.82 + Math.sin(ang) * 0.17]); }
    var half = right.concat(arc); /* ends at the top (0, 0.99) */
    half.forEach(function (p) { pts.push(V3(p[0] * H, p[1] * H, 0)); });
    for (var m = half.length - 2; m >= 1; m--) pts.push(V3(-half[m][0] * H, half[m][1] * H, 0));
    MEEPLE = pts; return pts;
  }
  function meeple(name, col, em) {
    var t = 0.075, m = B.MeshBuilder.ExtrudeShape(name, { shape: meepleShape(), path: [V3(0, 0, -t / 2), V3(0, 0, t / 2)], cap: B.Mesh.CAP_ALL, closeShape: true, sideOrientation: B.Mesh.DOUBLESIDE }, scene);
    m.material = mat(name + 'm', col, { em: [em[0] * 0.6, em[1] * 0.6, em[2] * 0.6], spec: 0.45 }); var fp = new B.FresnelParameters(); fp.leftColor = C3(Math.min(1, col[0] * 1.2 + 0.2), Math.min(1, col[1] * 1.2 + 0.2), Math.min(1, col[2] * 1.2 + 0.2)); fp.rightColor = C3(em[0] * 0.5, em[1] * 0.5, em[2] * 0.5); fp.power = 2.2; fp.bias = 0.1; m.material.emissiveFresnelParameters = fp; return m;
  }
  function crowdMesh(parts, name) { var m = merge(parts, name); m.metadata = { meeple: true }; m.scaling.setAll(0.7); m.bakeCurrentTransformIntoVertices(); /* small enough to sit among the huts */ m.isPickable = false; m.alwaysSelectAsActiveMesh = true; var buf = new Float32Array(MAXA * 16); m.thinInstanceSetBuffer('matrix', buf, 16, false); m.thinInstanceCount = 0; return { m: m, buf: buf }; }
  function buildCrowd() {
    /* villagers (teal) */
    var v = meeple('neo', [0.35, 0.92, 0.82], [0.16, 0.5, 0.45]);
    var c = crowdMesh([v], 'agents'); agentMesh = c.m; agentBuf = c.buf;
    /* builders: gold, with a hard hat */
    var wb = meeple('wrk', [1, 0.78, 0.28], [0.55, 0.38, 0.08]);
    var hat = B.MeshBuilder.CreateSphere('wrkhat', { diameterX: 0.11, diameterY: 0.06, diameterZ: 0.11, slice: 0.5 }, scene); hat.position.y = 0.205; hat.material = mat('wrkhat', [1, 0.85, 0.1], { em: [0.4, 0.3, 0.02] });
    var brim = B.MeshBuilder.CreateCylinder('wrkbrim', { diameter: 0.13, height: 0.01, tessellation: 12 }, scene); brim.position.y = 0.205; brim.material = hat.material;
    c = crowdMesh([wb, hat, brim], 'workers'); workerMesh = c.m; workerBuf = c.buf;
    /* farmers: green, straw hat and a basket */
    var fb = meeple('farm', [0.45, 0.85, 0.35], [0.15, 0.35, 0.1]);
    var straw = B.MeshBuilder.CreateCylinder('straw', { diameterTop: 0.03, diameterBottom: 0.16, height: 0.05, tessellation: 10 }, scene); straw.position.y = 0.225; straw.material = mat('strawm', [0.95, 0.82, 0.45]);
    var basket = B.MeshBuilder.CreateCylinder('basket', { diameterTop: 0.07, diameterBottom: 0.05, height: 0.05, tessellation: 8 }, scene); basket.position.set(0.1, 0.1, 0); basket.material = mat('basketm', [0.6, 0.4, 0.2]);
    c = crowdMesh([fb, straw, basket], 'farmers'); W.farmMesh = c.m; W.farmBuf = c.buf;
    /* healers: white with a red cross */
    var hb = meeple('heal', [0.95, 0.95, 0.92], [0.4, 0.4, 0.38]);
    var cr1 = B.MeshBuilder.CreateBox('cr1', { width: 0.05, height: 0.016, depth: 0.012 }, scene); cr1.position.set(0, 0.12, -0.042); cr1.material = mat('crossm', [0.9, 0.1, 0.1], { em: [0.4, 0.02, 0.02] });
    var cr2 = B.MeshBuilder.CreateBox('cr2', { width: 0.016, height: 0.05, depth: 0.012 }, scene); cr2.position.set(0, 0.12, -0.042); cr2.material = cr1.material;
    c = crowdMesh([hb, cr1, cr2], 'healers'); W.healMesh = c.m; W.healBuf = c.buf;
    /* radicals: red with a dark headband */
    var rb = meeple('rad', [1, 0.38, 0.32], [0.5, 0.1, 0.08]);
    var band = B.MeshBuilder.CreateTorus('radband', { diameter: 0.07, thickness: 0.02, tessellation: 12 }, scene); band.position.y = 0.18; band.material = mat('radband', [0.15, 0.05, 0.05]);
    c = crowdMesh([rb, band], 'radicals'); radMesh = c.m; radBuf = c.buf;
    /* researchers glow, with goggles */
    var gb = meeple('glw', [0.7, 1, 1], [0.5, 0.9, 1]);
    var g1 = B.MeshBuilder.CreateCylinder('gog1', { diameter: 0.035, height: 0.02, tessellation: 10 }, scene); g1.rotation.x = Math.PI / 2; g1.position.set(-0.022, 0.185, -0.04); g1.material = mat('gogm', [0.15, 0.12, 0.1], { em: [0.6, 0.5, 0.1] });
    var g2 = g1.clone('gog2'); g2.position.x = 0.022;
    var halo = B.MeshBuilder.CreateSphere('glwh', { diameter: 0.26, segments: 6 }, scene); halo.position.y = 0.12; halo.material = mat('glwhm', [0.6, 1, 1], { em: [0.4, 0.9, 1], alpha: 0.2 });
    c = crowdMesh([gb, g1, g2, halo], 'researchers'); glowMesh = c.m; glowBuf = c.buf;
    /* Shield diggers: violet, with a little pick */
    var db = meeple('dig', [0.55, 0.35, 0.9], [0.35, 0.15, 0.6]); W.digMat = db.material;
    var pick = B.MeshBuilder.CreateBox('pick', { width: 0.012, height: 0.11, depth: 0.012 }, scene); pick.position.set(0.1, 0.12, 0); pick.rotation.z = 0.6; pick.material = mat('pickm', [0.4, 0.3, 0.2]);
    c = crowdMesh([db, pick], 'diggers'); digMesh = c.m; digBuf = c.buf; W.digMat = digMesh.material && digMesh.material.subMaterials ? digMesh.material.subMaterials[0] : digMesh.material;
  }
  var glowMesh, glowBuf, digMesh, digBuf, roleCfg = { farm: 0.3, trade: 0.08, research: 0.1, dig: 0, heal: [], trust: 50, protest: false };
  /* jobs you can see: shares of the crowd by role (set from the game state) */
  W.roles = function (cfg) { for (var k in cfg) roleCfg[k] = cfg[k]; agents.forEach(function (a) { a.role = null; }); };
  function roleOf(a, i) {
    if (a.role) return a.role; var x = a.rr2 == null ? (a.rr2 = Math.random()) : a.rr2, c = roleCfg, acc = 0;
    if (x < (acc += c.dig)) return (a.role = 'dig'); if (x < (acc += c.farm)) return (a.role = 'farm'); if (x < (acc += c.research)) return (a.role = 'research'); if (x < (acc += c.trade)) return (a.role = 'trade');
    return (a.role = 'idle');
  }
  W.digSpot = function () { return { x: Land.cx[2] + 1.15, z: Land.cz[2] + 1.0 }; };
  function newTarget(a) {
    var r = roleOf(a), p;
    if (r === 'farm' && W.fieldPos) { var f = W.fieldPos.filter(function (q) { return q.d === a.home; })[0] || W.fieldPos[0]; a.tx = f.x + (Math.random() - 0.5) * 0.5; a.tz = f.z + (Math.random() - 0.5) * 0.3; a.wait = 1.5 + Math.random() * 2; a.working = true; return; }
    if (r === 'trade') { var nb = D.NEAR[a.home], to = a.away ? a.home : nb[Math.floor(Math.random() * nb.length)]; a.away = !a.away; p = randInPlate(to, 0.6); a.tx = p.x; a.tz = p.z; a.wait = 0.4; return; }
    if (r === 'research') { p = randInPlate(a.home, 0.35); a.tx = p.x; a.tz = p.z; a.wait = 2 + Math.random() * 2; return; }
    if (r === 'dig') { var ds = W.digSpot(); a.tx = ds.x + (Math.random() - 0.5) * 0.4; a.tz = ds.z + (Math.random() - 0.5) * 0.4; a.wait = 1 + Math.random(); a.working = true; return; }
    if (roleCfg.heal.length && Math.random() < 0.25) { var hd = roleCfg.heal[Math.floor(Math.random() * roleCfg.heal.length)]; p = randInPlate(hd, 0.8); a.tx = p.x; a.tz = p.z; a.wait = 1; a.healing = true; return; }
    if (roleCfg.protest && a.rr < radPct && Math.random() < 0.4) { p = randInPlate(5, 0.4); a.tx = p.x; a.tz = p.z; a.wait = 2; return; }
    a.healing = false; a.working = false;
    if (Math.random() < 0.3) { var mates = agents.filter(function (o) { return o !== a && o.home === a.home && !o.job; }); if (mates.length) { var o = mates[Math.floor(Math.random() * mates.length)]; a.tx = o.x + (Math.random() - 0.5) * 0.12; a.tz = o.z + (Math.random() - 0.5) * 0.12; a.wait = 1.5 + Math.random() * 2; a.lookUp = Math.random() < 0.15; return; } } /* huddle with a neighbour */
    p = randInPlate(a.home); a.tx = p.x; a.tz = p.z; a.wait = 0.5 + Math.random() * 2.5; a.lookUp = Math.random() < 0.25;
  }
  /* daily life: crowds at the tape, mourners at the graveyard, a festival */
  W.gather = function (kind, d) {
    var pool = agents.filter(function (a) { return !a.job; }), n = Math.min(pool.length, kind === 'tape' ? 14 : 10);
    for (var i = 0; i < n; i++) { var a = pool[Math.floor(Math.random() * pool.length)], x, z;
      if (kind === 'tape') { x = -1.5 + Math.random() * 3; z = -3.6 + Math.random() * 0.3; }
      else if (kind === 'funeral') { x = -4 + Math.random() * 8; z = 3.6; }
      else { var p = randInPlate(d == null ? 4 : d, 0.5); x = p.x; z = p.z; }
      a.tx = x; a.tz = z; a.wait = 3 + Math.random() * 2; a.lookUp = kind === 'festival'; }
  };
  function randInPlate(d, rmax) { var a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (rmax || 1.35); return { x: centers[d].x + Math.cos(a) * r, z: centers[d].z + Math.sin(a) * r }; }
  function heightAt(x, z) { if (Math.abs(x) < TW / 2 - 0.1 && Math.abs(z) < TD / 2 - 0.1) return Land.H(x, z); return 0.22; }
  W.heightAt = heightAt;
  function syncAgents(pop) {
    var total = pop.reduce(function (a, b) { return a + b; }, 0), scale = total > MAXA ? MAXA / total : 1, want = [];
    for (var d = 0; d < 6; d++) want[d] = Math.round(pop[d] * scale);
    var have = [0, 0, 0, 0, 0, 0]; agents.forEach(function (a) { have[a.home]++; });
    /* remove extras (they vanish quietly: lost or moved) */
    for (d = 0; d < 6; d++) { var extra = have[d] - want[d]; for (var i = agents.length - 1; i >= 0 && extra > 0; i--) if (agents[i].home === d && !agents[i].job) { agents.splice(i, 1); extra--; } }
    for (d = 0; d < 6; d++) { var cnt = agents.filter(function (a) { return a.home === d; }).length; while (cnt < want[d] && agents.length < MAXA) { var p = randInPlate(d); agents.push({ home: d, x: p.x, z: p.z, tx: p.x, tz: p.z, wait: Math.random() * 2, sp: 0.35 + Math.random() * 0.3, ph: Math.random() * 6, job: null, rr: Math.random() }); cnt++; } }
  }
  var tmpM = new B.Matrix(), tmpQ = new B.Quaternion(), one = V3(1, 1, 1), tmpV = V3(0, 0, 0);
  function updateAgents(dt) {
    var na = 0, nw = 0, nr = 0, ngl = 0, ndg = 0, nf = 0, nh = 0, t = performance.now() / 1000;
    for (var i = 0; i < agents.length; i++) {
      var a = agents[i], dx = a.tx - a.x, dz = a.tz - a.z, dist = Math.sqrt(dx * dx + dz * dz);
      var sp = a.job ? 1.4 : a.sp;
      if (dist > 0.03) { var step = Math.min(dist, sp * dt * (W.fast ? 2 : 1)); a.x += dx / dist * step; a.z += dz / dist * step; a.yaw = Math.atan2(dx, dz) + Math.PI; }
      else { a.wait -= dt; if (a.lookUp) { var cy = cam.position.x - a.x, cz2 = cam.position.z - a.z; a.yaw = Math.atan2(cy, cz2) + Math.PI + (roleCfg.trust < 35 ? Math.PI : 0); } if (a.wait <= 0) { if (a.job) { a.job.t -= 1; if (a.job.t <= 0) { a.job = null; } else { var s = a.job.site; a.tx = s.x + (Math.random() - 0.5) * 0.5; a.tz = s.z + (Math.random() - 0.5) * 0.5; a.wait = 0.25; } } if (!a.job) newTarget(a); } }
      var gy = heightAt(a.x, a.z), y = gy + Math.abs(Math.sin(t * (a.job || a.working ? 12 : 6) + a.ph)) * (dist > 0.03 || a.job || a.working ? 0.04 : 0.005);
      if (a.lookUp && dist <= 0.03 && roleCfg.trust >= 60) y += Math.max(0, Math.sin(t * 9 + a.ph)) * 0.05; /* waving at the giant face */
      if (W.waterLevel > gy + 0.06) y = W.waterLevel - 0.1 + Math.sin(t * 5 + a.ph) * 0.025; /* swimming */
      var walking = dist > 0.03, pitch = 0, roll = 0;
      if (walking) roll = Math.sin(t * 11 + a.ph) * 0.2; /* waddle */
      else if (a.job || a.working) pitch = 0.32 + Math.sin(t * 8 + a.ph) * 0.12; /* lean into the work */
      else if (a.lookUp) pitch = -0.38; /* look up at the giant */
      B.Quaternion.RotationYawPitchRollToRef(a.yaw || 0, pitch, roll, tmpQ); tmpV.set(a.x, y, a.z);
      B.Matrix.ComposeToRef(one, tmpQ, tmpV, tmpM);
      var rl = a.role;
      if (a.healing && !a.job) { tmpM.copyToArray(W.healBuf, nh * 16); nh++; } else if (a.job) { tmpM.copyToArray(workerBuf, nw * 16); nw++; } else if (rl === 'farm' && !(a.rr < radPct)) { tmpM.copyToArray(W.farmBuf, nf * 16); nf++; } else if (rl === 'dig') { tmpM.copyToArray(digBuf, ndg * 16); ndg++; } else if (rl === 'research' && dist <= 0.03) { tmpM.copyToArray(glowBuf, ngl * 16); ngl++; } else if (a.rr < radPct) { tmpM.copyToArray(radBuf, nr * 16); nr++; } else { tmpM.copyToArray(agentBuf, na * 16); na++; }
    }
    W.farmMesh.thinInstanceCount = nf; W.healMesh.thinInstanceCount = nh; W.farmMesh.thinInstanceBufferUpdated('matrix'); W.healMesh.thinInstanceBufferUpdated('matrix');
    agentMesh.thinInstanceCount = na; workerMesh.thinInstanceCount = nw; radMesh.thinInstanceCount = nr; glowMesh.thinInstanceCount = ngl; digMesh.thinInstanceCount = ndg;
    agentMesh.thinInstanceBufferUpdated('matrix'); workerMesh.thinInstanceBufferUpdated('matrix'); radMesh.thinInstanceBufferUpdated('matrix'); glowMesh.thinInstanceBufferUpdated('matrix'); digMesh.thinInstanceBufferUpdated('matrix');
  }
  /* send workers from all over the tank to a build site in district d (the 'watch them prepare' moment) */
  W.sendWorkers = function (d, h, n) {
    var site = sitePos(d, h, 2), pool = agents.filter(function (a) { return !a.job; }).sort(function (a, b) { return (a.home === d ? 0 : 1) - (b.home === d ? 0 : 1); });
    pool.slice(0, n).forEach(function (a) { a.job = { site: site, t: 6 + Math.floor(Math.random() * 4) }; a.tx = site.x + (Math.random() - 0.5) * 0.5; a.tz = site.z + (Math.random() - 0.5) * 0.5; a.wait = 0.2; });
  };

  /* ---------- defenses they build (one model per hazard, placed in its own sector of each district) ---------- */
  var HZ = D.CRISIS_KEYS;
  function sitePos(d, h, k) { var hi = HZ.indexOf(h), a = (hi / HZ.length) * Math.PI * 2 + (k || 0) * 0.13 - 0.26, r = 1.28 + (k % 2) * 0.17; return { x: centers[d].x + Math.cos(a) * r, z: centers[d].z + Math.sin(a) * r, a: a }; }
  function buildPrepModels() {
    var mk = {
      flood: function () { var b = B.MeshBuilder.CreateBox('lev', { width: 0.42, height: 0.12, depth: 0.12 }, scene); b.position.y = 0.06; b.material = mat('levm', [0.55, 0.45, 0.35]); return b; },
      freeze: function () { var b = B.MeshBuilder.CreateBox('fur', { width: 0.2, height: 0.16, depth: 0.2 }, scene); b.position.y = 0.08; b.material = mat('furm', [0.4, 0.38, 0.36]); var c = B.MeshBuilder.CreateCylinder('furc', { diameter: 0.06, height: 0.2 }, scene); c.position.set(0.05, 0.24, 0); c.material = mat('furc', [0.3, 0.3, 0.3]); var g = B.MeshBuilder.CreateBox('furg', { width: 0.1, height: 0.06, depth: 0.02 }, scene); g.position.set(0, 0.07, -0.105); g.material = mat('furg', [1, 0.5, 0.1], { em: [1, 0.4, 0.05] }); return merge([b, c, g], 'furnace'); },
      drought: function () { var c = B.MeshBuilder.CreateCylinder('cis', { diameter: 0.24, height: 0.22, tessellation: 12 }, scene); c.position.y = 0.11; c.material = mat('cism', [0.35, 0.5, 0.62]); var r = B.MeshBuilder.CreateTorus('cisr', { diameter: 0.24, thickness: 0.03, tessellation: 12 }, scene); r.position.y = 0.22; r.material = mat('cisr', [0.2, 0.25, 0.3]); return merge([c, r], 'cistern'); },
      blight: function () { var s = B.MeshBuilder.CreateSphere('cli', { diameter: 0.3, slice: 0.5, segments: 10 }, scene); s.material = mat('clim', [0.85, 0.97, 0.9], { em: [0.1, 0.25, 0.15] }); var d = B.MeshBuilder.CreateBox('clid', { width: 0.06, height: 0.08, depth: 0.04 }, scene); d.position.set(0, 0.04, -0.14); d.material = mat('clid', [0.2, 0.5, 0.35]); return merge([s, d], 'clinic'); },
      quake: function () { var parts = []; [-0.1, 0.1].forEach(function (x) { var p = B.MeshBuilder.CreateBox('br', { width: 0.03, height: 0.32, depth: 0.03 }, scene); p.position.set(x, 0.16, 0); parts.push(p); }); var x1 = B.MeshBuilder.CreateBox('brx', { width: 0.3, height: 0.03, depth: 0.03 }, scene); x1.position.y = 0.16; x1.rotation.z = 0.9; parts.push(x1); var x2 = x1.clone('brx2'); x2.rotation.z = -0.9; parts.push(x2); var top = B.MeshBuilder.CreateBox('brt', { width: 0.26, height: 0.03, depth: 0.03 }, scene); top.position.y = 0.31; parts.push(top); var m = mat('brm', [0.85, 0.65, 0.25]); parts.forEach(function (p) { p.material = m; }); return merge(parts, 'brace'); },
      dark: function () { var p = B.MeshBuilder.CreateCylinder('lmp', { diameter: 0.03, height: 0.4 }, scene); p.position.y = 0.2; p.material = mat('lmpm', [0.2, 0.2, 0.22]); var g = B.MeshBuilder.CreateSphere('lmpg', { diameter: 0.1 }, scene); g.position.y = 0.42; g.material = mat('lmpg', [1, 0.95, 0.6], { em: [1, 0.9, 0.5] }); return merge([p, g], 'lamp'); },
      swarm: function () { var parts = [], m = mat('palm', [0.5, 0.33, 0.18]); for (var i = 0; i < 4; i++) { var s = B.MeshBuilder.CreateCylinder('pal', { diameterTop: 0, diameterBottom: 0.06, height: 0.3, tessellation: 5 }, scene); s.position.set(-0.12 + i * 0.08, 0.15, 0); s.material = m; parts.push(s); } return merge(parts, 'palisade'); },
      germ: function () { var t = B.MeshBuilder.CreateCylinder('tent', { diameterTop: 0, diameterBottom: 0.3, height: 0.22, tessellation: 4 }, scene); t.position.y = 0.11; t.rotation.y = Math.PI / 4; t.material = mat('tentm', [0.92, 0.92, 0.85], { em: [0.15, 0.2, 0.12] }); var f = B.MeshBuilder.CreateBox('tflag', { width: 0.07, height: 0.05, depth: 0.01 }, scene); f.position.set(0.03, 0.28, 0); f.material = mat('tflagm', [0.95, 0.8, 0.1], { em: [0.6, 0.45, 0.05] }); var p = B.MeshBuilder.CreateCylinder('tpole', { diameter: 0.015, height: 0.12 }, scene); p.position.set(0, 0.26, 0); p.material = mat('tpolem', [0.3, 0.25, 0.2]); return merge([t, f, p], 'quarantine'); },
      fire: function () { var tr = B.MeshBuilder.CreateBox('fbreak', { width: 0.42, height: 0.03, depth: 0.1 }, scene); tr.position.y = 0.015; tr.material = mat('fbm', [0.25, 0.18, 0.12]); var bk = B.MeshBuilder.CreateCylinder('bucket', { diameterTop: 0.08, diameterBottom: 0.06, height: 0.07 }, scene); bk.position.set(0.12, 0.05, 0.07); bk.material = mat('bkm', [0.3, 0.45, 0.7]); return merge([tr, bk], 'firebreak'); },
      social: function () { var h = B.MeshBuilder.CreateBox('hall', { width: 0.26, height: 0.14, depth: 0.18 }, scene); h.position.y = 0.07; h.material = mat('hallm', [0.88, 0.84, 0.74]); var rf = B.MeshBuilder.CreateCylinder('hallroof', { diameter: 0.3, height: 0.26, tessellation: 3 }, scene); rf.rotation.z = Math.PI / 2; rf.rotation.y = Math.PI / 2; rf.scaling.set(0.35, 1, 1); rf.position.y = 0.17; rf.material = mat('hallr', [0.45, 0.3, 0.3]); var cl = B.MeshBuilder.CreateCylinder('hallcol', { diameter: 0.03, height: 0.14 }, scene); cl.position.set(0.1, 0.07, -0.1); cl.material = mat('hallc', [0.95, 0.95, 0.9]); return merge([h, rf, cl], 'townhall'); },
      fog: function () { var t = B.MeshBuilder.CreateCylinder('fil', { diameter: 0.1, height: 0.45, tessellation: 8 }, scene); t.position.y = 0.22; t.material = mat('film', [0.3, 0.55, 0.55]); var f = B.MeshBuilder.CreateTorus('filf', { diameter: 0.2, thickness: 0.03, tessellation: 12 }, scene); f.position.y = 0.46; f.material = mat('filf', [0.5, 0.9, 0.85], { em: [0.2, 0.5, 0.45] }); return merge([t, f], 'filter'); }
    };
    HZ.forEach(function (h) { var m = mk[h](); m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.thinInstanceSetBuffer('matrix', new Float32Array(16), 16, false); m.thinInstanceCount = 0; prepMeshes[h] = m; });
  }
  function syncPrep(prep, animate) {
    HZ.forEach(function (h) {
      var list = [];
      for (var d = 0; d < 6; d++) {
        var n = Math.round(prep[d][h] * 5), key = d + h, before = lastPrepCount[key] || 0;
        for (var k = 0; k < n; k++) { var s = sitePos(d, h, k), sc = 1; if (animate && k >= before) { buildPops.push({ h: h, idx: list.length, t: 0, x: s.x, z: s.z, d: d, a: s.a }); sc = 0.01; } list.push({ x: s.x, z: s.z, y: heightAt(s.x, s.z), a: s.a, sc: sc }); }
        lastPrepCount[key] = n;
      }
      var m = prepMeshes[h], buf = new Float32Array(Math.max(1, list.length) * 16);
      list.forEach(function (it, i) { B.Matrix.Compose(V3(it.sc, it.sc, it.sc), B.Quaternion.RotationYawPitchRoll(-it.a + Math.PI / 2, 0, 0), V3(it.x, it.y, it.z)).copyToArray(buf, i * 16); });
      m._items = list; m._buf = buf; m.thinInstanceSetBuffer('matrix', buf, 16, false); m.thinInstanceCount = list.length;
    });
  }
  function updateBuildPops(dt) {
    if (!buildPops.length) return;
    var touched = {};
    buildPops = buildPops.filter(function (bp) {
      bp.t += dt * (W.fast ? 3 : 1.4); var m = prepMeshes[bp.h], it = m._items && m._items[bp.idx]; if (!it) return false;
      var e = Math.min(1, bp.t), sc = e < 1 ? e * (1.25 - 0.25 * e) : 1; it.sc = Math.max(0.01, sc);
      var buf = m._buf; if (buf) { B.Matrix.Compose(V3(it.sc, it.sc, it.sc), B.Quaternion.RotationYawPitchRoll(-it.a + Math.PI / 2, 0, 0), V3(it.x, it.y, it.z)).copyToArray(buf, bp.idx * 16); touched[bp.h] = true; }
      if (e >= 1 && !bp.sparked) { bp.sparked = true; sparkle(V3(bp.x, it.y + 0.2, bp.z), [1, 0.85, 0.4], 14); if (window.SFX) SFX.build(); }
      return e < 1;
    });
    Object.keys(touched).forEach(function (h) { prepMeshes[h].thinInstanceBufferUpdated('matrix'); });
  }

  /* quake-toppled huts lean over until the next rebuild (sync) */
  W.topple = function (d) {
    if (!W.hutPos || !hutMesh._buf) return; W.hutPos.forEach(function (h, i) { if (h.d !== d || i % 2) return; B.Matrix.Compose(V3(1, 0.7, 1), B.Quaternion.RotationYawPitchRoll(i, 0.9, 0.3), V3(h.x, h.y - 0.02, h.z)).copyToArray(hutMesh._buf, i * 16); }); hutMesh.thinInstanceBufferUpdated('matrix');
  };
  /* ---------- the giant outside the glass (seen in Neoteric Mode) and its hand ---------- */
  var giant = null;
  W.showGiant = function (on, looking) {
    if (!giant && on) {
      var head = B.MeshBuilder.CreateSphere('ghead', { diameter: 7, segments: 16 }, scene); head.position.set(0, 7.5, 13); head.material = mat('gheadm', [0.16, 0.14, 0.14], { alpha: 0.85 });
      var sh = B.MeshBuilder.CreateBox('gshould', { width: 16, height: 6, depth: 4 }, scene); sh.position.set(0, 1.5, 15); sh.material = head.material;
      var e1 = B.MeshBuilder.CreateSphere('geye1', { diameter: 0.9 }, scene), e2 = e1.clone('geye2'); e1.position.set(-1.4, 8, 9.7); e2.position.set(1.4, 8, 9.7); W.eyeMat = mat('geyem', [0.2, 0.2, 0.2], { em: [0.2, 0.18, 0.1] }); e1.material = e2.material = W.eyeMat;
      giant = [head, sh, e1, e2]; giant.forEach(function (m) { m.isPickable = false; });
    }
    if (giant) { giant.forEach(function (m) { m.isVisible = !!on; }); if (W.eyeMat) W.eyeMat.emissiveColor = looking ? C3(1, 0.85, 0.4) : C3(0.2, 0.18, 0.1); }
  };
  W.hand = function (d, dur) {
    var c = centers[d], parts = [], m = mat('handm', [0.78, 0.62, 0.5]);
    var palm = B.MeshBuilder.CreateBox('palm', { width: 2.4, height: 0.6, depth: 2 }, scene); parts.push(palm);
    for (var i = 0; i < 4; i++) { var f = B.MeshBuilder.CreateBox('fing' + i, { width: 0.42, height: 0.42, depth: 1.6 }, scene); f.position.set(-0.9 + i * 0.6, -0.1, -1.6); f.parent = palm; parts.push(f); }
    parts.forEach(function (p) { p.material = m; p.isPickable = false; });
    var t = 0; dur = dur || 2.4; palm.position.set(c.x, 8, c.z + 0.5);
    anims.push(function (dt) { t += dt; var k = t / dur, y = k < 0.4 ? 8 - (k / 0.4) * 5 : k < 0.7 ? 3 : 3 + ((k - 0.7) / 0.3) * 6; palm.position.y = y; palm.rotation.x = 0.4; if (t >= dur) { parts.forEach(function (p) { p.dispose(); }); return false; } return true; });
  };
  /* the bench machine for a family: the camera visits it while the Maker performs a crisis */
  W.focusProp = function (fam, dur) { var pr = props[fam]; if (!pr) return false; var from = cam.target.clone(), to = pr.top.getAbsolutePosition().clone(), r0 = cam.radius, a0 = cam.alpha, b0 = cam.beta, px = pr.root.position.x, pz = pr.root.position.z, back = pz > 4 && Math.abs(px) < 6, out = Math.atan2(pz, px), a1 = back ? Math.PI / 2 : (out > Math.PI / 2 ? out + 1.5 * Math.PI : out - Math.PI / 2) / 2, b1 = back ? 0.6 : 0.95, r1 = back ? 3.6 : 4.2, t = 0; /* look from outside the tank so its frame never blocks the machine */ while (a0 - a1 > Math.PI) a0 -= 2 * Math.PI; while (a1 - a0 > Math.PI) a0 += 2 * Math.PI; dur = dur || 0.6; anims.push(function (dt) { t += dt; var k = Math.min(1, t / dur), e = k * k * (3 - 2 * k); B.Vector3.LerpToRef(from, to, e, cam.target); cam.radius = r0 + (r1 - r0) * e; cam.alpha = a0 + (a1 - a0) * e; cam.beta = b0 + (b1 - b0) * e; return k < 1; }); return true; };
  W.propSpin = function (fam, v, press) { var pr = props[fam]; if (!pr) return; var k = pr.kind;
    if (k === 'dial') pr.top.rotation.y = v * Math.PI * 4; else if (k === 'crank') pr.top.rotation.x = v * Math.PI * 6; else if (k === 'lever') pr.top.rotation.x = -0.7 + 1.4 * v;
    else if (k === 'hold') pr.top.scaling.y = press ? 0.45 : 1; else if (k === 'squeeze') { var sq = press ? 0.65 : 1; pr.top.scaling.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); } else pr.top.scaling.y = press ? 0.55 : 1;
    pr.needle.rotation.z = 1.1 - 2.2 * Math.min(1, v) + (pr.sput ? (Math.random() - 0.5) * 0.8 : 0); pr.fluid.scaling.y = 1 - 0.6 * Math.min(1, v); pr.glow.emissiveColor = C3(pr.col[0] * (0.7 + v), pr.col[1] * (0.7 + v), pr.col[2] * (0.7 + v)); pr.lamp.material.emissiveColor = pr.sput ? C3(1, 0.25, 0.05) : C3(1, 0.6 + 0.4 * v, 0.2); };
  /* ---------- huts ---------- */
  function syncHuts(pop) {
    var list = [];
    W.hutPos = [];
    for (var d = 0; d < 6; d++) { var n = Math.min(12, Math.ceil(pop[d] / 3)); for (var k = 0; k < n; k++) { var a = k * 2.4 + d, r = 0.3 + (k % 4) * 0.22, hx = centers[d].x + Math.cos(a) * r, hz = centers[d].z + Math.sin(a) * r, hy = heightAt(hx, hz); W.hutPos.push({ d: d, x: hx, y: hy, z: hz, k: k }); list.push(B.Matrix.Compose(one, B.Quaternion.RotationYawPitchRoll(a * 3, 0, 0), V3(hx, hy, hz))); } }
    var buf = new Float32Array(Math.max(1, list.length) * 16); list.forEach(function (m, i) { m.copyToArray(buf, i * 16); });
    hutMesh._buf = buf; hutMesh.thinInstanceSetBuffer('matrix', buf, 16, false); hutMesh.thinInstanceCount = list.length;
  }

  /* ---------- Shield: a cage of rings rising from the base, and a glassy dome when nearly done ---------- */
  function buildDome() {
    var m = mat('domem', [0.3, 0.9, 1], { em: [0.2, 0.7, 0.9], alpha: 0.2 }); m.backFaceCulling = false;
    dome = B.MeshBuilder.CreateSphere('dome', { diameter: 2, slice: 0.5, segments: 24, sideOrientation: B.Mesh.DOUBLESIDE }, scene);
    dome.scaling.set(6.4, 3.6, 4.1); dome.position.y = 0.2; dome.material = m; dome.isPickable = false; dome.isVisible = false;
    var rm = mat('domering', [0.4, 1, 1], { em: [0.3, 0.9, 1], alpha: 0.75 });
    for (var i = 0; i < 10; i++) {
      var phi = (i / 10) * Math.PI / 2, rr = Math.cos(phi), y = Math.sin(phi);
      var t = B.MeshBuilder.CreateTorus('dring' + i, { diameter: 2, thickness: 0.025, tessellation: 40 }, scene);
      t.scaling.set(6.4 * rr, 1, 4.1 * rr); t.position.y = 0.2 + y * 3.6; t.material = rm; t.isPickable = false; t.isVisible = false; domeRings.push(t);
    }
  }
  function syncDome(shield) {
    var n = Math.floor(shield / 10); domeRings.forEach(function (r, i) { r.isVisible = i < n; });
    dome.isVisible = shield >= 50; dome.material.alpha = shield >= 50 ? 0.05 + (shield - 50) / 50 * 0.3 : 0;
  }

  /* ---------- lab shelf jars for kept perks ---------- */
  var CATCOL = { water: [0.2, 0.6, 1], thermal: [1, 0.45, 0.2], agri: [0.5, 0.9, 0.3], medicine: [0.9, 0.4, 0.7], materials: [0.75, 0.75, 0.8], energy: [1, 0.9, 0.3], mech: [0.8, 0.6, 0.35], chem: [0.4, 1, 0.7], social: [1, 0.6, 0.45] };
  function syncJars(perks) {
    jars.forEach(function (j) { j.dispose(); }); jars = [];
    D.CAT_KEYS.forEach(function (c, i) {
      var lv = perks[c] || 0; if (!lv) return; var x = -5.2 + i * 1.5, col = CATCOL[c] || [0.8, 0.8, 0.8];
      var g = B.MeshBuilder.CreateCylinder('jar_' + c, { diameter: 0.8, height: 0.7 + lv * 0.35, tessellation: 16 }, scene); g.position.set(x, W.shelfY + (0.7 + lv * 0.35) / 2, 7.6);
      g.material = mat('jarm' + c, [0.7, 0.85, 0.9], { alpha: 0.25, spec: 0.9 }); g.metadata = { jar: c };
      var fill = B.MeshBuilder.CreateCylinder('jarf_' + c, { diameter: 0.66, height: 0.45 + lv * 0.3, tessellation: 16 }, scene); fill.position.set(x, W.shelfY + (0.45 + lv * 0.3) / 2 + 0.03, 7.6);
      fill.material = mat('jarfm' + c, col, { em: [col[0] * 0.55, col[1] * 0.55, col[2] * 0.55] }); fill.metadata = { jar: c };
      var lid = B.MeshBuilder.CreateCylinder('jarl_' + c, { diameter: 0.86, height: 0.1 }, scene); lid.position.set(x, W.shelfY + 0.7 + lv * 0.35 + 0.05, 7.6); lid.material = scene.getMaterialByName('brass'); lid.isPickable = false;
      jars.push(g, fill, lid);
    });
  }

  /* ---------- floating markers for queued crises ---------- */
  function markerTex(q, told) {
    var tex = new B.DynamicTexture('mk' + q.id + (told ? 't' : ''), { width: 256, height: 160 }, scene, false), c = tex.getContext();
    var col = told ? 'rgba(40,160,120,0.92)' : q.warn === 'honest' ? 'rgba(30,110,170,0.92)' : q.warn === 'lie' ? 'rgba(170,40,40,0.92)' : 'rgba(90,60,140,0.92)';
    c.clearRect(0, 0, 256, 160); c.fillStyle = col; roundRect(c, 6, 6, 244, 120, 22); c.fill();
    c.beginPath(); c.moveTo(108, 124); c.lineTo(148, 124); c.lineTo(128, 154); c.closePath(); c.fill();
    c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,0.9)'; roundRect(c, 6, 6, 244, 120, 22); c.stroke();
    var type = told ? q.toldType : q.type;
    c.font = '64px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
    c.fillText(D.CRISES[type].icon, 70, 66);
    c.font = 'bold 64px system-ui, sans-serif'; c.fillText(String(q.eta), 170, 70);
    c.font = 'bold 20px system-ui, sans-serif'; c.fillText(q.label || (told ? 'WHAT YOU TOLD THEM' : q.warn === 'honest' ? 'WARNED' : q.warn === 'lie' ? 'REAL CRISIS (SECRET)' : 'SECRET'), 128, 112);
    tex.hasAlpha = true; tex.update(); return tex;
  }
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function syncMarkers(queue) {
    markers.forEach(function (m) { if (m.material) { if (m.material.diffuseTexture) m.material.diffuseTexture.dispose(); m.material.dispose(); } m.dispose(); }); markers = [];
    var stack = {};
    queue.forEach(function (q) {
      var mk = function (d, told) {
        var k = stack[d] = (stack[d] || 0) + 1, p = B.MeshBuilder.CreatePlane('marker', { width: 1.5, height: 0.94 }, scene);
        p.billboardMode = B.Mesh.BILLBOARDMODE_ALL; p.position.set(centers[d].x + (k - 1) * 0.5, plateTop[d] + Land.maxH[d] + 1.3 + (k - 1) * 1.0, centers[d].z);
        var m = new B.StandardMaterial('mkm', scene); m.diffuseTexture = markerTex(q, told); m.useAlphaFromDiffuseTexture = true; m.emissiveColor = C3(1, 1, 1); m.disableLighting = true; m.backFaceCulling = false;
        if (told) m.alpha = 0.85; p.material = m; p.isPickable = false; if (W.glow) W.glow.addExcludedMesh(p); /* keep the sign readable: the glow layer turned its white emissive into a blank white blob */ p._bob = Math.random() * 6; p._y = p.position.y; markers.push(p);
      };
      mk(q.dist, false); if (q.warn === 'lie') mk(q.toldDist, true);
    });
  }

  /* ---------- equipment props on the bench: one per crisis family you own (red lamp when broken) ---------- */
  var props = {}, PROPPOS = [[-7.6, -1.2], [-7.6, 0.6], [-7.6, 2.4], [7.6, 2.4], [7.6, 0.6], [7.6, -1.0], [-1.5, 5.4], [1.5, 5.4], [4.5, 5.4], [-4.5, 5.4], [8.4, 4.2]];
  /* real bench machines: cabinet, gauge, glass tank with glowing fluid, pipes, status lights, and a handle you work by hand */
  W.KIND = { flood: 'dial', social: 'dial', freeze: 'lever', dark: 'lever', swarm: 'lever', drought: 'hold', blight: 'squeeze', fog: 'squeeze', germ: 'squeeze', quake: 'crank', fire: 'pump' };
  function propFor(fam, i) {
    var p = PROPPOS[i % PROPPOS.length], col = { flood: [0.3, 0.5, 0.8], freeze: [0.7, 0.85, 1], drought: [0.85, 0.6, 0.3], blight: [0.5, 0.35, 0.55], quake: [0.45, 0.42, 0.4], dark: [0.25, 0.25, 0.32], swarm: [0.55, 0.42, 0.2], fog: [0.5, 0.65, 0.5], fire: [0.8, 0.35, 0.15], social: [0.7, 0.55, 0.3], germ: [0.4, 0.7, 0.4] }[fam] || [0.5, 0.5, 0.5];
    var kind = W.KIND[fam] || 'dial', root = new B.TransformNode('mach_' + fam, scene); root.position.set(p[0], -0.32, p[1]);
    var metal = mat('machm_' + fam, [col[0] * 0.55, col[1] * 0.55, col[2] * 0.55], { spec: 0.5 }), dark = mat('machd_' + fam, [0.12, 0.12, 0.13], { spec: 0.3 }), brass = mat('machb_' + fam, [0.75, 0.58, 0.3], { spec: 0.7 }), glow = mat('machg_' + fam, col, { em: [col[0] * 0.7, col[1] * 0.7, col[2] * 0.7] });
    var meshes = [], add = function (m) { m.parent = root; m.metadata = { prop: fam }; meshes.push(m); return m; };
    var base = add(B.MeshBuilder.CreateBox('prop_' + fam, { width: 1.35, height: 0.85, depth: 1.0 }, scene)); base.position.y = 0.43; base.material = metal;
    var plinth = add(B.MeshBuilder.CreateBox('plinth_' + fam, { width: 1.5, height: 0.1, depth: 1.15 }, scene)); plinth.position.y = 0.05; plinth.material = dark;
    var panel = add(B.MeshBuilder.CreateBox('panel_' + fam, { width: 1.1, height: 0.55, depth: 0.04 }, scene)); panel.position.set(0, 0.46, -0.52); panel.material = dark;
    [[-0.6, 0.8], [0.6, 0.8], [-0.6, 0.1], [0.6, 0.1]].forEach(function (rv, k) { var r = add(B.MeshBuilder.CreateSphere('rivet', { diameter: 0.07, segments: 4 }, scene)); r.position.set(rv[0], rv[1], -0.51); r.material = brass; });
    /* gauge with a needle */
    var gface = add(B.MeshBuilder.CreateCylinder('gauge_' + fam, { diameter: 0.34, height: 0.04, tessellation: 20 }, scene)); gface.rotation.x = Math.PI / 2; gface.position.set(-0.3, 0.5, -0.55); gface.material = mat('gface', [0.95, 0.93, 0.85], { em: [0.3, 0.3, 0.27] });
    var grim = add(B.MeshBuilder.CreateTorus('grim', { diameter: 0.36, thickness: 0.04, tessellation: 20 }, scene)); grim.rotation.x = Math.PI / 2; grim.position.set(-0.3, 0.5, -0.57); grim.material = brass;
    var needle = add(B.MeshBuilder.CreateBox('needle_' + fam, { width: 0.02, height: 0.14, depth: 0.01 }, scene)); needle.setPivotPoint(V3(0, -0.06, 0)); needle.position.set(-0.3, 0.53, -0.58); needle.rotation.z = 1.1; needle.material = mat('needlem', [0.8, 0.1, 0.05]);
    /* status lights */
    var lamp = add(B.MeshBuilder.CreateSphere('propl_' + fam, { diameter: 0.12 }, scene)); lamp.position.set(0.15, 0.62, -0.56); lamp.material = mat('proplm_' + fam, [0.2, 0.2, 0.2], { em: [0.1, 0.6, 0.2] });
    var lamp2 = add(B.MeshBuilder.CreateSphere('propl2_' + fam, { diameter: 0.1 }, scene)); lamp2.position.set(0.35, 0.62, -0.56); lamp2.material = glow;
    /* glass tank with glowing fluid on the back, pipes down and out toward the habitat */
    var glass = add(B.MeshBuilder.CreateCylinder('glass_' + fam, { diameter: 0.42, height: 0.6, tessellation: 16 }, scene)); glass.position.set(0.35, 1.16, 0.22); glass.material = mat('glassm', [0.75, 0.9, 0.95], { alpha: 0.28, spec: 1 });
    var fluid = add(B.MeshBuilder.CreateCylinder('fluid_' + fam, { diameter: 0.36, height: 0.42, tessellation: 16 }, scene)); fluid.position.set(0.35, 1.08, 0.22); fluid.material = glow;
    var cap = add(B.MeshBuilder.CreateCylinder('cap_' + fam, { diameter: 0.46, height: 0.06, tessellation: 16 }, scene)); cap.position.set(0.35, 1.48, 0.22); cap.material = brass;
    var toward = V3(-p[0], 0, -p[1]).normalize();
    var pipe = add(B.MeshBuilder.CreateTube('pipe_' + fam, { path: [V3(0.35, 1.5, 0.22), V3(0.35, 1.7, 0.22), V3(toward.x * 0.9, 1.5, toward.z * 0.9), V3(toward.x * 1.5, 0.3, toward.z * 1.5)], radius: 0.05, tessellation: 8 }, scene)); pipe.material = brass;
    var pipe2 = add(B.MeshBuilder.CreateTube('pipe2_' + fam, { path: [V3(-0.6, 0.2, 0.3), V3(-0.85, 0.25, 0.3), V3(-0.85, 0.05, 0.5)], radius: 0.04, tessellation: 6 }, scene)); pipe2.material = dark;
    /* the handle (what you work by hand) */
    var top;
    if (kind === 'dial') {
      top = add(B.MeshBuilder.CreateTorus('propt_' + fam, { diameter: 0.6, thickness: 0.07, tessellation: 24 }, scene)); top.position.set(-0.1, 0.95, -0.15); top.material = mat('wheel_' + fam, [0.75, 0.15, 0.12], { spec: 0.6 });
      for (var k = 0; k < 4; k++) { var sp = B.MeshBuilder.CreateBox('spoke', { width: 0.56, height: 0.04, depth: 0.05 }, scene); sp.parent = top; sp.rotation.y = k * Math.PI / 4; sp.material = top.material; sp.metadata = { prop: fam }; }
      var hub = B.MeshBuilder.CreateCylinder('hub', { diameter: 0.12, height: 0.12 }, scene); hub.parent = top; hub.material = brass; hub.metadata = { prop: fam };
    } else if (kind === 'crank') {
      top = add(new B.Mesh('propt_' + fam, scene)); top.position.set(0.82, 0.55, -0.1);
      var shaft = B.MeshBuilder.CreateCylinder('shaft', { diameter: 0.08, height: 0.5 }, scene); shaft.parent = top; shaft.rotation.z = Math.PI / 2; shaft.material = brass; shaft.metadata = { prop: fam };
      var arm = B.MeshBuilder.CreateBox('arm', { width: 0.08, height: 0.45, depth: 0.08 }, scene); arm.parent = top; arm.position.set(0.25, 0.2, 0); arm.material = dark; arm.metadata = { prop: fam };
      var knob = B.MeshBuilder.CreateSphere('knob', { diameter: 0.14 }, scene); knob.parent = top; knob.position.set(0.3, 0.42, 0); knob.material = mat('knobm', [0.75, 0.15, 0.12]); knob.metadata = { prop: fam };
    } else if (kind === 'lever') {
      var slot = add(B.MeshBuilder.CreateBox('slot_' + fam, { width: 0.16, height: 0.06, depth: 0.6 }, scene)); slot.position.set(-0.2, 0.88, -0.1); slot.material = dark;
      top = add(new B.Mesh('propt_' + fam, scene)); top.position.set(-0.2, 0.9, -0.1);
      var stick = B.MeshBuilder.CreateCylinder('stick', { diameter: 0.06, height: 0.6 }, scene); stick.parent = top; stick.position.y = 0.3; stick.material = brass; stick.metadata = { prop: fam };
      var ball = B.MeshBuilder.CreateSphere('ball', { diameter: 0.16 }, scene); ball.parent = top; ball.position.y = 0.62; ball.material = mat('ballm', [0.8, 0.12, 0.1], { spec: 0.6 }); ball.metadata = { prop: fam };
      top.rotation.x = -0.7;
    } else if (kind === 'hold') {
      top = add(B.MeshBuilder.CreateCylinder('propt_' + fam, { diameter: 0.34, height: 0.12, tessellation: 20 }, scene)); top.position.set(-0.2, 0.92, -0.15); top.material = mat('btnm_' + fam, [0.85, 0.15, 0.1], { em: [0.25, 0.03, 0.02] });
      var hood = add(B.MeshBuilder.CreateCylinder('hood_' + fam, { diameterTop: 0.15, diameterBottom: 0.5, height: 0.35, tessellation: 16 }, scene)); hood.position.set(0.1, 1.75, -0.4); hood.rotation.x = 0.8; hood.material = metal;
      var post = add(B.MeshBuilder.CreateCylinder('post_' + fam, { diameter: 0.05, height: 0.9 }, scene)); post.position.set(0.1, 1.35, -0.05); post.material = brass;
    } else if (kind === 'squeeze') {
      top = add(B.MeshBuilder.CreateSphere('propt_' + fam, { diameterX: 0.36, diameterY: 0.28, diameterZ: 0.36 }, scene)); top.position.set(-0.25, 1.0, -0.15); top.material = mat('bulbm_' + fam, [0.6, 0.15, 0.2], { spec: 0.2 });
      var nozzle = add(B.MeshBuilder.CreateCylinder('nozzle_' + fam, { diameterTop: 0.03, diameterBottom: 0.1, height: 0.3 }, scene)); nozzle.position.set(-0.25, 1.25, -0.15); nozzle.material = brass;
    } else {
      top = add(new B.Mesh('propt_' + fam, scene)); top.position.set(-0.2, 0.88, -0.1);
      var bel = B.MeshBuilder.CreateBox('bellows', { width: 0.5, height: 0.22, depth: 0.4 }, scene); bel.parent = top; bel.position.y = 0.12; bel.material = mat('belm', [0.45, 0.25, 0.15]); bel.metadata = { prop: fam };
      var board = B.MeshBuilder.CreateBox('board', { width: 0.6, height: 0.04, depth: 0.5 }, scene); board.parent = top; board.position.y = 0.25; board.material = brass; board.metadata = { prop: fam };
      var hdl = B.MeshBuilder.CreateBox('hdl', { width: 0.08, height: 0.06, depth: 0.35 }, scene); hdl.parent = top; hdl.position.set(0, 0.3, -0.35); hdl.material = dark; hdl.metadata = { prop: fam };
    }
    return { root: root, base: base, top: top, lamp: lamp, needle: needle, fluid: fluid, glow: glow, kind: kind, col: col, meshes: meshes };
  }
  /* anything standing between the camera and the machine fades away during the hands-on step */
  var hiddenForView = [];
  W.clearView = function (fam, on) {
    hiddenForView.forEach(function (m) { m.visibility = 1; }); hiddenForView = []; if (!on) return;
    var pr = props[fam]; if (!pr) return; var tp = pr.top.getAbsolutePosition(), dir = tp.subtract(cam.position), len = dir.length(); dir.normalize();
    var ray = new B.Ray(cam.position, dir, len - 0.25), hits = scene.multiPickWithRay(ray, function (m) { return m.isEnabled() && m.isVisible && !(m.metadata && m.metadata.prop) && m !== W.land && !/^(landall|glass|drape|stream|bench|plank)/.test(m.name); }) || [];
    hits.forEach(function (h) { var m = h.pickedMesh; if (m && hiddenForView.indexOf(m) < 0) { m.visibility = 0.12; hiddenForView.push(m); } });
    /* small props right in front of the lens (the paper roll, cups, jars) fade too */
    var fwd = cam.getForwardRay(1).direction;
    scene.meshes.forEach(function (m) { if (!m.isEnabled() || !m.isVisible || m.visibility < 0.5 || (m.metadata && m.metadata.prop) || hiddenForView.indexOf(m) >= 0 || /^(landall|glass|bench|plank|table|floor|room|wall)/.test(m.name)) return; var bi = m.getBoundingInfo && m.getBoundingInfo(); if (!bi || bi.boundingSphere.radiusWorld > 1.2) return; var c = bi.boundingSphere.centerWorld, v = c.subtract(cam.position), d = v.length(); if (d < Math.max(2.4, len * 0.9) && B.Vector3.Dot(v.normalize(), fwd) > 0.45 && B.Vector3.Distance(c, tp) > 0.6) { m.visibility = 0.12; hiddenForView.push(m); } });
  };
  W.propOn = function (pr, on) { if (pr && pr.root) pr.root.setEnabled(!!on); };
  /* where the handle is on screen (canvas-local px), for working it with a finger or mouse */
  W.handleScreen = function (fam) {
    var pr = props[fam]; if (!pr || !cam) return null; var eng = scene.getEngine(), vp = cam.viewport.toGlobal(eng.getRenderWidth(), eng.getRenderHeight());
    var v = B.Vector3.Project(pr.top.getAbsolutePosition(), B.Matrix.Identity(), camTM(), vp), off = (1 - 2 * cam.viewport.y - cam.viewport.height) * eng.getRenderHeight(), k = eng.getHardwareScalingLevel();
    return { x: v.x * k, y: (v.y + off) * k };
  };
  /* the spy lens really magnifies: a second camera draws a zoomed view into the lens circle */
  var lensCam = null;
  W.lensView = function (on, px, py, size) {
    if (!scene || !cam) return;
    if (!on) { if (lensCam) { scene.activeCameras = []; scene.activeCamera = cam; lensCam.dispose(); lensCam = null; } return; }
    var r = canvas.getBoundingClientRect(), fl = document.body.classList.contains('flipped'), lx = fl ? py - r.top : px - r.left, ly = fl ? r.right - px : py - r.top;
    var Wd = fl ? r.height : r.width, Hd = fl ? r.width : r.height, k = scene.getEngine().getHardwareScalingLevel();
    var hit = scene.pick(lx / k, ly / k, function (m) { return m.isPickable && m.isEnabled() && m.isVisible; }, false, cam);
    var tgt = hit && hit.hit ? hit.pickedPoint : cam.target;
    if (!lensCam) { lensCam = new B.ArcRotateCamera('lenscam', cam.alpha, cam.beta, 4, tgt.clone(), scene); lensCam.minZ = 0.05; scene.activeCameras = [cam, lensCam]; scene.cameraToUseForPointers = cam; if (!W._lensObs) W._lensObs = scene.onAfterRenderObservable.add(function () { if (lensCam) scene.activeCamera = cam; }); }
    lensCam.alpha = cam.alpha; lensCam.beta = cam.beta; lensCam.fov = cam.fov * 0.9; lensCam.radius = Math.max(1.6, cam.radius * 0.28); lensCam.setTarget(tgt.clone());
    lensCam.viewport = new B.Viewport(U.clamp((lx - size / 2) / Wd, 0, 1), U.clamp(1 - (ly + size / 2) / Hd, 0, 1), size / Wd, size / Hd);
  };
  /* sabotage during the hands-on step: the machine sputters (sparks, smoke, the needle jumps) */
  W.sputter = function (fam, on) { var pr = props[fam]; if (!pr) return; pr.sput = !!on; if (on) { sparkle(pr.top.getAbsolutePosition(), [1, 0.7, 0.2], 14); } pr.lamp.material.emissiveColor = on ? C3(1, 0.25, 0.05) : C3(0.1, 0.7, 0.25); };
  function syncProps(G) {
    if (!G.equip) { Object.keys(props).forEach(function (f) { W.propOn(props[f], false); }); return; }
    D.CRISIS_KEYS.forEach(function (fam, i) {
      var owned = Object.keys(G.equip).filter(function (k) { return D.OPTS[k] && D.OPTS[k].fam === fam; });
      if (!owned.length) { if (props[fam]) W.propOn(props[fam], false); return; }
      var pr = props[fam] || (props[fam] = propFor(fam, i)); W.propOn(pr, true);
      var broken = owned.some(function (k) { return G.equip[k].broken; }); pr.lamp.material.emissiveColor = broken ? C3(1, 0.15, 0.1) : C3(0.1, 0.7, 0.25);
      pr.broken = broken; pr.root.rotation.z = broken ? 0.06 : 0; pr.owned = owned;
    });
  }
  W.propInfo = function (fam, G) { var pr = props[fam]; if (!pr || !G.equip) return ''; return pr.owned.map(function (k) { return D.OPTS[k].micon + ' <b>' + D.OPTS[k].machine + '</b> L' + G.equip[k].lv + (G.equip[k].broken ? ' (broken)' : ''); }).join('<br>'); };
  /* ---------- the graveyard: a strip behind the districts, one small stone per few lost, named stones larger ---------- */
  var graveMesh = null, namedMesh = null, graveArea = null;
  function syncGrave(lost, named) {
    if (!graveMesh) {
      var st = B.MeshBuilder.CreateBox('stone', { width: 0.09, height: 0.12, depth: 0.03 }, scene); st.material = mat('stonem', [0.62, 0.62, 0.6]); st.position.y = 0.06; graveMesh = st; st.isPickable = false; st.alwaysSelectAsActiveMesh = true;
      var ns = B.MeshBuilder.CreateBox('nstone', { width: 0.16, height: 0.2, depth: 0.04 }, scene); ns.material = mat('nstonem', [0.78, 0.76, 0.7], { em: [0.08, 0.08, 0.06] }); ns.position.y = 0.1; namedMesh = ns; ns.isPickable = false; ns.alwaysSelectAsActiveMesh = true;
      graveArea = B.MeshBuilder.CreateBox('gravearea', { width: 11.5, height: 0.05, depth: 0.55 }, scene); graveArea.position.set(0, 0.2, 3.95); graveArea.material = mat('gravegrass', [0.25, 0.32, 0.22]); graveArea.metadata = { grave: true };
    }
    var n = Math.min(120, Math.ceil((lost || 0) / 3)), buf = new Float32Array(Math.max(1, n) * 16);
    for (var i = 0; i < n; i++) { var x = -5.6 + (i % 40) * 0.28 + ((i * 7) % 3) * 0.02, z = 3.78 + Math.floor(i / 40) * 0.17; B.Matrix.Compose(one, B.Quaternion.RotationYawPitchRoll(((i * 13) % 7 - 3) * 0.03, 0, 0), V3(x, 0.22, z)).copyToArray(buf, i * 16); }
    graveMesh.thinInstanceSetBuffer('matrix', buf, 16, false); graveMesh.thinInstanceCount = n;
    var m = Math.min(16, named || 0), nb = new Float32Array(Math.max(1, m) * 16);
    for (var j = 0; j < m; j++) B.Matrix.Compose(one, B.Quaternion.Identity(), V3(-5.4 + j * 0.7, 0.22, 4.15)).copyToArray(nb, j * 16);
    namedMesh.thinInstanceSetBuffer('matrix', nb, 16, false); namedMesh.thinInstanceCount = m;
    graveArea.isVisible = (lost || 0) > 0;
  }
  /* ---------- sync everything to the game state ---------- */
  W.sync = function (G, opts) {
    if (!ready) return; opts = opts || {};
    var heal = Object.keys(G.sickRecent || {}).filter(function (d) { return G.cycle - G.sickRecent[d] <= 1; }).map(Number);
    if (G.jobs) W.roles({ farm: G.jobs.farm / 100 * 0.8, research: G.jobs.research / 100 * 0.8, trade: 0.05, dig: G.jobs.shield / 100 * 0.8, heal: heal, trust: 100 - (G.susp || 0), protest: false });
    else if (G.trust != null) { var see = window.Sim && (Sim.tech(G, 'sur1') || Sim.has(G, 'instruments')); W.roles({ farm: 0.28, research: 0.08, trade: 0.08, dig: Math.min(0.25, (G.shield || 0) / 300), heal: heal, trust: G.trust, protest: (Sim.radical ? Sim.radical(G) : 0) >= 40 }); if (W.digMat) W.digMat.emissiveColor = see ? C3(0.75, 0.35, 1) : C3(0.22, 0.12, 0.35); }
    if (G.mhist && window.Out) { W.drawBoard({ season: Out.season(G).name, list: DATA.CAT_KEYS.map(function (c) { return { name: DATA.CATS[c].name, price: U.money(Out.listFor(G, c, 2)), t: Out.trend(G, c), h: G.mhist[c] }; }) }); W.leaks((G.leaks || []).map(function (l) { return l.kind; })); } else W.leaks([]);
    syncScars(G); syncProps(G); syncGrave(G.lost != null ? G.lost : (G.stats && G.stats.lost), G.lin ? G.lin.stones.length : 0);
    syncAgents(G.pop); syncHuts(G.pop); radPct = G.trust != null && window.Sim && Sim.radical ? Sim.radical(G) / 100 : 0; syncPrep(G.prep, !!opts.animate); syncDome(G.shield); syncJars(G.perks); syncMarkers(G.queue);
    var col = G.shield >= 50 ? [1, 0.5, 0.5] : G.trust >= 60 ? [0.6, 1, 0.95] : [0.9, 0.9, 0.7]; W.tankLight.diffuse = C3(col[0], col[1], col[2]);
    W.rigLights.forEach(function (l, i) { var on = i < G.queue.length; l.material.emissiveColor = on ? C3(1, 0.25, 0.15) : C3(0.08, 0.08, 0.08); });
  };
  W.pulseSpeaker = function () { var t = 0; anims.push(function (dt) { t += dt; var v = Math.abs(Math.sin(t * 12)) * (1 - t / 1.2); W.speakerMat.emissiveColor = C3(0.2 + v, 0.5 + v * 0.5, 0.4 + v * 0.3); return t < 1.2; }); };
  W.paperOut = function () {
    if (!hatchPaper) return; var t = 0; hatchPaper.isVisible = true; hatchPaper.position.z = -TD / 2 - 0.2;
    anims.push(function (dt) { t += dt; hatchPaper.position.z = -TD / 2 - 0.2 - Math.min(1, t * 1.5) * 0.8; if (t > 2.2) { hatchPaper.isVisible = false; return false; } return true; });
  };

  /* ---------- particles and effects ---------- */
  function particles(pos, col, n, opts) {
    if (W.lowGfx) n = Math.max(4, Math.round(n / 3)); var ps = new B.ParticleSystem('ps', n, scene); ps.particleTexture = dotTex; ps.emitter = pos.clone ? pos.clone() : pos;
    var box = opts.box || 1.3; ps.minEmitBox = V3(-box, 0, -box); ps.maxEmitBox = V3(box, opts.h || 0.2, box);
    ps.color1 = new B.Color4(col[0], col[1], col[2], 1); ps.color2 = new B.Color4(col[0] * 0.8, col[1] * 0.8, col[2] * 0.8, 0.8); ps.colorDead = new B.Color4(col[0], col[1], col[2], 0);
    ps.minSize = opts.min || 0.05; ps.maxSize = opts.max || 0.14; ps.minLifeTime = 0.6; ps.maxLifeTime = opts.life || 1.6; ps.emitRate = opts.rate || n;
    ps.direction1 = opts.d1 || V3(-0.3, 1, -0.3); ps.direction2 = opts.d2 || V3(0.3, 1.5, 0.3); ps.minEmitPower = opts.pow ? opts.pow[0] : 0.3; ps.maxEmitPower = opts.pow ? opts.pow[1] : 0.9;
    ps.gravity = opts.g || V3(0, 0, 0); ps.blendMode = opts.blend == null ? B.ParticleSystem.BLENDMODE_ONEONE : opts.blend; ps.targetStopDuration = opts.dur || 1.2; ps.disposeOnStop = true; ps.start(); return ps;
  }
  function sparkle(pos, col, n) { particles(pos, col, n, { box: 0.08, h: 0.05, rate: n * 6, dur: 0.15, life: 0.7, pow: [0.6, 1.4], g: V3(0, -2, 0), min: 0.04, max: 0.09, d1: V3(-1, 1, -1), d2: V3(1, 2, 1) }); }
  W.sparkle = function (d, col) { sparkle(centers[d].add(V3(0, 0.4, 0)), col || [1, 0.85, 0.3], 30); };
  function overlay(d, col, alpha, h, name) { return drape(d, col, { alpha: alpha, lift: h || 0.04 }).mesh; }
  /* a patch that hugs the land of district d (vertex alpha, so it can creep, pulse or fill downhill) */
  function drape(d, col, o) {
    o = o || {}; var N = W.lowGfx ? 22 : 34, S = 4.2, c = centers[d], g = B.MeshBuilder.CreateGround('drape', { width: S, height: S, subdivisions: N, updatable: true }, scene);
    var pos = g.getVerticesData(B.VertexBuffer.PositionKind), cols = [], info = [], hmin = 9, hmax = -9;
    for (var i = 0; i < pos.length; i += 3) {
      var x = c.x + pos[i], z = c.z + pos[i + 2], hh = heightAt(x, z), lx = pos[i], lz = pos[i + 2], r = Math.sqrt(lx * lx + lz * lz), own = Land.districtAt(x, z) === d ? 1 : 0;
      var edge = Math.max(0, 1 - Math.max(0, r - 1.5) / 0.6) * (own ? 1 : (o.spill ? 0.55 : 0)), n = 0.75 + 0.25 * Math.sin(x * 7.3 + z * 5.1) * Math.cos(x * 3.1 - z * 6.7);
      pos[i] = x; pos[i + 1] = hh + (o.lift || 0.03); pos[i + 2] = z; hmin = Math.min(hmin, hh); hmax = Math.max(hmax, hh);
      info.push({ r: r, h: hh, m: edge * (o.patchy ? n * n : 1) }); cols.push(col[0], col[1], col[2], 0);
    }
    g.updateVerticesData(B.VertexBuffer.PositionKind, pos); g.setVerticesData(B.VertexBuffer.ColorKind, cols, true); g.hasVertexAlpha = true;
    var m = new B.StandardMaterial('drapem', scene); m.diffuseColor = C3(1, 1, 1); m.emissiveColor = C3(col[0] * (o.glow || 0.35), col[1] * (o.glow || 0.35), col[2] * (o.glow || 0.35)); m.specularColor = C3(0.2, 0.2, 0.2); m.backFaceCulling = false; m.alpha = 0.999; g.material = m; g.isPickable = false;
    var obj = { mesh: g, info: info, cols: cols, hmin: hmin, hmax: hmax, alpha: o.alpha || 0.7 };
    /* reveal: 0..1, mode 'center' (spreads out), 'edge' (creeps in), 'low' (fills downhill, lowest ground first), 'all' */
    obj.set = function (k, mode, pulse) {
      for (var v = 0; v < info.length; v++) { var it = info[v], gate;
        if (mode === 'center') gate = U.clamp((k * 2.2 - it.r) / 0.35, 0, 1); else if (mode === 'edge') gate = U.clamp((it.r - (2.1 - k * 2.2)) / 0.35, 0, 1);
        else if (mode === 'low') gate = U.clamp(((hmin + (hmax - hmin + 0.05) * k) - it.h) / 0.06, 0, 1); else gate = k;
        cols[v * 4 + 3] = it.m * gate * obj.alpha * (pulse || 1); }
      g.updateVerticesData(B.VertexBuffer.ColorKind, cols);
    };
    return obj;
  }
  W.drape = drape;
  /* thin dark cracks that run over the ground from the district's heart */
  function cracks(d, n) {
    var c = centers[d], out = [], m = mat('crackm', [0.08, 0.06, 0.05]);
    for (var k = 0; k < n; k++) { var a = k / n * Math.PI * 2 + Math.random() * 0.6, L = [], Rr = []; var x = c.x, z = c.z;
      for (var st = 0; st < 9; st++) { a += (Math.random() - 0.5) * 0.7; x += Math.cos(a) * 0.17; z += Math.sin(a) * 0.17; var w = 0.035 * (1 - st / 10), nx = -Math.sin(a) * w, nz = Math.cos(a) * w; L.push(V3(x + nx, heightAt(x + nx, z + nz) + 0.025, z + nz)); Rr.push(V3(x - nx, heightAt(x - nx, z - nz) + 0.025, z - nz)); }
      var rb = B.MeshBuilder.CreateRibbon('crack', { pathArray: [L, Rr] }, scene); rb.material = m; rb.isPickable = false; out.push(rb); }
    return out;
  }
  /* play one crisis at district d with strength f (1 = full, 0.4 = spill) */
  W.crisisFx = function (type, d, f, dur, sev) {
    dur = dur || 2; var c = centers[d], top = c.add(V3(0, 0.1, 0)), objs = [], sv = sev || 0;
    markers.forEach(function (mk) { mk.isVisible = false; }); setTimeout(function () { markers.forEach(function (mk) { mk.isVisible = true; }); }, dur * 1000 + 300); /* hide the countdown signs during the hit */
    var run = function (dr, mode, holdTo, pulseHz) { anims.push((function () { var tt = 0; return function (dt) { tt += dt; var k = tt < dur * 0.45 ? tt / (dur * 0.45) : tt < dur * 0.75 ? 1 : Math.max(0, 1 - (tt - dur * 0.75) / (dur * 0.25)); var e = k * k * (3 - 2 * k), pz = pulseHz ? 0.7 + 0.3 * Math.sin(tt * pulseHz) : 1; dr.set(tt < dur * 0.75 ? Math.min(holdTo || 1, e) : e * (holdTo || 1), mode, pz); if (tt >= dur) { dr.mesh.dispose(); return false; } return true; }; })()); };
    if (type === 'flood') {
      if (f >= 1 && sv >= 1) {
        if (!waterBox) { waterBox = B.MeshBuilder.CreateBox('water', { width: TW - 0.25, height: 1, depth: TD - 0.25 }, scene); waterBox.material = mat('waterm', [0.2, 0.5, 0.85], { em: [0.05, 0.18, 0.32], alpha: 0.5, spec: 0.9 }); waterBox.isPickable = false; }
        var lvl = c.y + 0.05 + 0.08 * sv, base = 0.18; waterBox.isVisible = true;
        anims.push((function () { var tt = 0; return function (dt) { tt += dt; var k = tt < dur * 0.45 ? tt / (dur * 0.45) : tt < dur * 0.75 ? 1 : Math.max(0, 1 - (tt - dur * 0.75) / (dur * 0.25)); var e = k * k * (3 - 2 * k), tp = base + (lvl - base) * e; waterBox.scaling.y = Math.max(0.01, tp - base); waterBox.position.y = base + (tp - base) / 2; W.waterLevel = tp; if (tt >= dur) { waterBox.isVisible = false; W.waterLevel = -9; return false; } return true; }; })());
      }
      var wd = drape(d, [0.25, 0.55, 0.9], { alpha: 0.88 * f, lift: 0.07, spill: true, glow: 0.5 }); run(wd, 'low', 0.55 + 0.2 * sv); /* water fills the low ground first and spills downhill next door */
      particles(top, [0.6, 0.85, 1], 50 * f, { dur: dur * 0.6, rate: 50, blend: B.ParticleSystem.BLENDMODE_STANDARD, pow: [0.4, 1], g: V3(0, -3, 0) });
    } else if (type === 'freeze') {
      var fr = drape(d, [0.88, 0.96, 1], { alpha: 0.85 * f, lift: 0.035, glow: 0.6 }); run(fr, 'edge'); /* frost creeps in from the edges */
      particles(c.add(V3(0, 2.2, 0)), [1, 1, 1], 120 * f, { dur: dur * 0.8, rate: 120, blend: B.ParticleSystem.BLENDMODE_STANDARD, d1: V3(-0.2, -1, -0.2), d2: V3(0.2, -1, 0.2), pow: [0.4, 0.8], life: 2.2 });
    } else if (type === 'drought') {
      var dr2 = drape(d, [0.72, 0.42, 0.16], { alpha: 0.6 * f, lift: 0.03, patchy: true }); run(dr2, 'center');
      particles(top, [1, 0.7, 0.3], 50 * f, { dur: dur * 0.8, rate: 50, pow: [0.2, 0.5], max: 0.12 });
    } else if (type === 'blight') {
      var bl = drape(d, [0.48, 0.2, 0.55], { alpha: 0.7 * f, lift: 0.03, patchy: true, glow: 0.5 }); run(bl, 'center');
      particles(top, [0.7, 0.3, 0.8], 80 * f, { dur: dur * 0.8, rate: 80, pow: [0.1, 0.4], max: 0.2 });
    } else if (type === 'quake') {
      shakeT = dur * 0.8 * f; if (f >= 1) W.topple(d);
      var cr = cracks(d, f >= 1 ? 5 + sv * 2 : 2); setTimeout(function () { cr.forEach(function (m) { m.dispose(); }); }, dur * 1000 + 2500);
      particles(top, [0.6, 0.5, 0.4], 90 * f, { dur: dur * 0.7, rate: 90, blend: B.ParticleSystem.BLENDMODE_STANDARD, pow: [0.6, 1.4], g: V3(0, -2, 0), max: 0.18 });
      spawnDebris(d, Math.round((10 + 8 * sv) * f));
    } else if (type === 'dark') {
      var dkd = drape(d, [0.01, 0.01, 0.03], { alpha: 0.86 * f, lift: 0.02, glow: 0.01, spill: true }); run(dkd, 'center'); /* huts' lit windows stay bright above it */
      var dome = B.MeshBuilder.CreateSphere('dark', { diameter: 4.2, slice: 0.5, segments: 12 }, scene); dome.position.copyFrom(c); dome.position.y -= 0.3; dome.material = mat('darkm', [0, 0, 0], { alpha: 0.4 * f }); dome.material.backFaceCulling = false; dome.isPickable = false; objs.push(dome);
    } else if (type === 'swarm') {
      particles(top.add(V3(0, 0.3, 0)), [0.12, 0.1, 0.08], 220 * f, { dur: dur * 0.85, rate: 220, blend: B.ParticleSystem.BLENDMODE_STANDARD, pow: [0.5, 1.2], d1: V3(-1, 0.2, -1), d2: V3(1, 0.6, 1), min: 0.04, max: 0.07, life: 1 });
      var sw = drape(d, [0.35, 0.3, 0.12], { alpha: 0.35 * f, patchy: true }); run(sw, 'center');
    } else if (type === 'fog') {
      particles(top.add(V3(0, 0.2, 0)), [0.62, 0.72, 0.55], 80 * f, { dur: dur * 0.85, rate: 80, blend: B.ParticleSystem.BLENDMODE_STANDARD, pow: [0.05, 0.2], min: 0.6, max: 1.3, life: 2.6 });
      var fg = drape(d, [0.7, 0.78, 0.65], { alpha: 0.55 * f, lift: 0.12, spill: true, glow: 0.5 }); run(fg, 'low');
    } else if (type === 'fire') {
      for (var fp = 0; fp < (f >= 1 ? 6 : 2); fp++) { var a = fp * 1.05, rr = 0.3 + (fp % 3) * 0.35, fx = c.x + Math.cos(a) * rr, fz = c.z + Math.sin(a) * rr, fpos = V3(fx, heightAt(fx, fz) + 0.05, fz);
        particles(fpos, [1, 0.5, 0.1], 70, { box: 0.16, h: 0.05, dur: dur * 0.85, rate: 70, pow: [0.5, 1.1], d1: V3(-0.1, 1, -0.1), d2: V3(0.1, 1.6, 0.1), min: 0.12, max: 0.28, life: 0.7, g: V3(0, 0.5, 0) });
        particles(fpos.add(V3(0, 0.3, 0)), [0.35, 0.33, 0.32], 25, { box: 0.15, h: 0.1, dur: dur * 0.9, rate: 25, blend: B.ParticleSystem.BLENDMODE_STANDARD, pow: [0.2, 0.5], d1: V3(-0.2, 1, -0.2), d2: V3(0.2, 1.5, 0.2), min: 0.2, max: 0.45, life: 2 }); }
      var sc = drape(d, [0.12, 0.07, 0.04], { alpha: 0.65 * f, patchy: true, glow: 0.05 }); run(sc, 'center');
    } else if (type === 'germ') {
      var gm = drape(d, [0.4, 1, 0.45], { alpha: 0.65 * f, lift: 0.04, glow: 1 }); run(gm, 'all', 1, 6); /* a sickly glow that pulses */
      particles(top, [0.5, 1, 0.5], 40 * f, { dur: dur * 0.9, rate: 40, pow: [0.05, 0.2], max: 0.08, life: 2 });
    } else if (type === 'social') {
      var so = drape(d, [1, 0.35, 0.25], { alpha: 0.35 * f, glow: 0.7 }); run(so, 'all', 1, 9);
    }
    if (objs.length) anims.push((function () { var tt = 0, a0 = objs.map(function (o) { return o.material.alpha; }); return function (dt) { tt += dt; var k = tt < dur * 0.65 ? 1 : Math.max(0, 1 - (tt - dur * 0.65) / (dur * 0.35)); objs.forEach(function (o, i) { o.material.alpha = a0[i] * k; }); if (tt >= dur) { objs.forEach(function (o) { o.dispose(); }); return false; } return true; }; })());
  };
  W.focus = function (d, dur, rf) {
    var from = cam.target.clone(), to = d == null ? V3(0, 0.6, 0) : centers[d].clone(), r0 = cam.radius, r1 = d == null ? W.homeRadius() : rf ? W.homeRadius() * rf : Math.min(cam.radius, W.homeRadius() * 0.8), t = 0; dur = dur || 0.6;
    anims.push(function (dt) { t += dt; var k = Math.min(1, t / dur), e = k * k * (3 - 2 * k); B.Vector3.LerpToRef(from, to, e, cam.target); cam.radius = r0 + (r1 - r0) * e; return k < 1; });
  };
  W.homeRadius = function () { var app = document.getElementById('app'); if (cam && cam.fovMode === B.Camera.FOVMODE_HORIZONTAL_FIXED) return 15; return app && app.clientWidth < 700 ? 14 : 19; };
  W.recenter = function () { W.focus(null, 0.5); var a0 = cam.alpha, b0 = cam.beta, r0 = cam.radius, r1 = W.homeRadius(), b1 = r1 < 19 ? 0.82 : 0.92, t = 0; anims.push(function (dt) { t += dt; var k = Math.min(1, t / 0.5); cam.alpha = a0 + (-Math.PI / 2 - a0) * k; cam.beta = b0 + (b1 - b0) * k; cam.radius = r0 + (r1 - r0) * k; return k < 1; }); };
  W.zoom = function (f) { cam.radius = U.clamp(cam.radius * f, cam.lowerRadiusLimit, cam.upperRadiusLimit); if (f < 1 && W.selected != null) B.Vector3.LerpToRef(cam.target, centers[W.selected], 0.2, cam.target); };
  W.sealFx = function () { domeRings.forEach(function (r) { r.isVisible = true; }); dome.isVisible = true; var t = 0; anims.push(function (dt) { t += dt; dome.material.alpha = Math.min(0.6, t * 0.3); return t < 2; }); };

  /* quake debris: chunks thrown up by the shake, real-ish ballistic flight, bounce off plates, the tank floor and the glass, then settle and fade */
  function spawnDebris(d, n) {
    if (!rockBase) { rockBase = B.MeshBuilder.CreatePolyhedron('debris', { type: 1, size: 0.05 }, scene); rockBase.material = mat('debm', [0.5, 0.45, 0.4]); rockBase.isPickable = false; rockBase.isVisible = false; }
    if (W.lowGfx) n = Math.ceil(n / 2);
    for (var i = 0; i < n; i++) {
      var m = rockBase.createInstance('deb'), a = Math.random() * Math.PI * 2, r = Math.random() * 1.2, sz = 0.6 + Math.random() * 1.3;
      m.position.set(centers[d].x + Math.cos(a) * r, plateTop[d] + 0.05, centers[d].z + Math.sin(a) * r); m.scaling.set(sz, sz, sz);
      debris.push({ m: m, v: V3(Math.cos(a) * (0.6 + Math.random() * 1.4), 2.2 + Math.random() * 2.4, Math.sin(a) * (0.6 + Math.random() * 1.4)), w: V3(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4), rest: 0, life: 0, r: 0.03 * sz });
    }
  }
  var acc = 0, STEP = 1 / 120, GRAV = -7.5;
  function stepDebris(dt) {
    if (!debris.length) return; acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      debris.forEach(function (o) {
        o.life += STEP; if (o.rest > 0.4) return;
        o.v.y += GRAV * STEP; o.m.position.addInPlace(o.v.scale(STEP));
        o.m.rotation.x += o.w.x * STEP; o.m.rotation.y += o.w.y * STEP; o.m.rotation.z += o.w.z * STEP;
        var p = o.m.position, floor = heightAt(p.x, p.z) + o.r;
        if (p.y < floor) { p.y = floor; if (o.v.y < 0) o.v.y = -o.v.y * 0.35; o.v.x *= 0.62; o.v.z *= 0.62; o.w.scaleInPlace(0.6); if (Math.abs(o.v.y) < 0.25) { o.v.y = 0; } }
        var hx = TW / 2 - 0.12, hz = TD / 2 - 0.12;
        if (p.x > hx || p.x < -hx) { p.x = U.clamp(p.x, -hx, hx); o.v.x = -o.v.x * 0.4; }
        if (p.z > hz || p.z < -hz) { p.z = U.clamp(p.z, -hz, hz); o.v.z = -o.v.z * 0.4; }
        var sp = Math.abs(o.v.x) + Math.abs(o.v.y) + Math.abs(o.v.z); o.rest = (sp < 0.08 && p.y <= floor + 0.001) ? o.rest + STEP : 0;
      });
    }
    debris = debris.filter(function (o) { if (o.life > 7) { var k = Math.max(0, 1 - (o.life - 7) / 1.5); o.m.scaling.scaleInPlace(k > 0 ? 0.97 : 0); if (k <= 0) { o.m.dispose(); return false; } } return true; });
  }
  W.debrisCount = function () { return debris.length; };
  function tick(dt) {
    if (W.mouse && W.mouse.isEnabled()) { W.mouseT = (W.mouseT || 0) + dt; W.mouse.position.x = -6 + Math.sin(W.mouseT * 1.7) * 5; W.mouse.position.z = 6 + Math.sin(W.mouseT * 3.1) * 0.3; }
    dt = Math.min(dt, 0.1);
    updateAgents(dt); updateBuildPops(dt); stepDebris(dt); updateLod(); Land.tick(performance.now() / 1000);
    anims = anims.filter(function (f) { return f(dt); });
    var t = performance.now() / 1000;
    markers.forEach(function (m) { m.position.y = m._y + Math.sin(t * 2 + m._bob) * 0.08; });
    if (shakeT > 0) { shakeT -= dt; cam.target.x += (Math.random() - 0.5) * 0.06; cam.target.z += (Math.random() - 0.5) * 0.06; }
    domeRings.forEach(function (r, i) { if (r.isVisible) r.rotation.y = Math.sin(t * 0.5 + i) * 0.02; });
  }

  /* ---------- input: own camera handling so it also works when the page is CSS-rotated ---------- */
  function local(e) { var r = canvas.getBoundingClientRect(); if (document.body.classList.contains('flipped')) return { x: e.clientY - r.top, y: r.right - e.clientX }; return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function pickDistrict(p) { var hit = scene.pick(p.x, p.y, function (m) { return m.metadata && (m.metadata.land || m.metadata.district != null || m.metadata.jar || m.metadata.prop || m.metadata.grave || m.metadata.board) && m.isVisible; }); if (hit && hit.hit && hit.pickedMesh.metadata.land) return { district: Land.districtAt(hit.pickedPoint.x, hit.pickedPoint.z) }; if (hit && hit.hit) return hit.pickedMesh.metadata; return null; }
  function setupInput() {
    var ptrs = {}, down = null, moved = 0, pinch0 = 0;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', function (e) { if (W.performHandler) { canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); e.preventDefault(); W.performHandler('down', local(e), e); return; } if (window.Hands && Hands.lensOn) { Hands.lensMove(e.clientX, e.clientY); W._lensDown = true; canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); e.preventDefault(); return; } if (W.drawMode) { W._draw = { pts: [local(e)], cx: e.clientX, cy: e.clientY }; canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); e.preventDefault(); return; } canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); ptrs[e.pointerId] = local(e); down = local(e); moved = 0; if (Object.keys(ptrs).length === 2) { var a = Object.values(ptrs); pinch0 = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); } e.preventDefault(); });
    canvas.addEventListener('pointermove', function (e) {
      if (W.performHandler) { W.performHandler('move', local(e), e); return; }
      if (window.Hands && Hands.lensOn) { if (e.pointerType === 'mouse' || W._lensDown) Hands.lensMove(e.clientX, e.clientY); return; }
      if (W._draw) { W._draw.pts.push(local(e)); if (W._draw.pts.length % 3 === 0) { var md0 = pickDistrict(local(e)); if (md0 && md0.district != null) sparkle(centers[md0.district].add(V3((Math.random() - 0.5) * 1.5, 0.3, (Math.random() - 0.5) * 1.5)), [0.9, 0.8, 0.5], 4); } return; }
      var p = local(e);
      if (ptrs[e.pointerId]) {
        var prev = ptrs[e.pointerId], ids = Object.keys(ptrs);
        if (ids.length === 1) { var dx = p.x - prev.x, dy = p.y - prev.y; moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { cam.alpha -= dx * 0.006; cam.beta = U.clamp(cam.beta - dy * 0.005, cam.lowerBetaLimit, cam.upperBetaLimit); U.hideTip(); } }
        ptrs[e.pointerId] = p;
        if (ids.length === 2) { var a = Object.values(ptrs), dd = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); if (pinch0) { cam.radius = U.clamp(cam.radius * pinch0 / dd, cam.lowerRadiusLimit, cam.upperRadiusLimit); } pinch0 = dd; moved = 99; }
      } else if (e.pointerType === 'mouse') {
        var md = pickDistrict(p); hover(md && md.district != null ? md.district : null);
        if (W.onHover) W.onHover(md, e.clientX, e.clientY);
      }
    });
    var up = function (e) {
      if (W.performHandler) { W.performHandler('up', local(e), e); return; }
      if (W._lensDown) { W._lensDown = false; return; }
      if (W._draw) { var dr = W._draw; W._draw = null; W.drawMode = false; var mdx = pickDistrict(dr.pts[Math.floor(dr.pts.length / 2)]); if (mdx && mdx.district != null && dr.pts.length > 4 && W.onDraw) W.onDraw(mdx.district); return; }
      var wasOne = Object.keys(ptrs).length === 1; delete ptrs[e.pointerId]; if (wasOne && moved < 8 && down) { var near = W.nearAt(local(e)); if (near && W.onNear) { W.onNear(near, e.clientX, e.clientY); if (!Object.keys(ptrs).length) pinch0 = 0; return; } var md = pickDistrict(local(e)); if (md && W.onPick) W.onPick(md, e.clientX, e.clientY, e.pointerType); } if (!Object.keys(ptrs).length) pinch0 = 0; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', function (e) { delete ptrs[e.pointerId]; });
    canvas.addEventListener('pointerleave', function () { hover(null); if (W.onHover) W.onHover(null); });
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); W.zoom(e.deltaY > 0 ? 1.1 : 0.9); /* zooming in drifts toward the district under the pointer */ if (e.deltaY < 0) { var md = pickDistrict(local(e)); if (md && md.district != null) B.Vector3.LerpToRef(cam.target, centers[md.district], 0.12, cam.target); } else B.Vector3.LerpToRef(cam.target, V3(0, 0.6, 0), 0.08, cam.target); }, { passive: false });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }
  /* ---------- ticker tape ---------- */
  var tapeJob = null;
  W.drawTape = function (text, smudge, from) {
    if (!W.tapeTex) return; var c = W.tapeTex.getContext(), w = 2048, h = 64;
    c.fillStyle = '#f3efe2'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9d2bd'; for (var x = 0; x < w; x += 22) c.fillRect(x, 4, 4, 4);
    c.font = 'bold 34px "Courier New", Courier, monospace'; c.textBaseline = 'middle';
    var cw = 21, start = Math.max(0, text.length - 92), ox = 40;
    if (from) { c.fillStyle = from === 'neo' ? '#1f6f5f' : '#7a2a10'; c.fillText(from === 'neo' ? '◀ NEO' : 'MAKER ▶', 6, 36); ox = 190; }
    for (var i = start; i < text.length; i++) { c.fillStyle = i === smudge ? 'rgba(40,30,20,0.32)' : '#1d160e'; c.fillText(text[i], ox + (i - start) * cw, 38); if (i === smudge) { c.fillStyle = 'rgba(60,50,40,0.18)'; c.fillRect(ox + (i - start) * cw - 2, 18, cw + 4, 34); } }
    W.tapeTex.update();
  };
  /* type an entry onto the tape, letter by letter, with a clack; done() when finished */
  W.tape = function (entry, done) {
    if (!W.tapeTex || !entry) { if (done) done(); return; }
    var txt = Tape.printed(entry), sm = Tape.smudgeAt(entry), i = 0, t = 0, per = W.fast ? 0.025 : 0.055;
    if (tapeJob) tapeJob.finish();
    W.tickLamp.material.emissiveColor = C3(1, 0.6, 0.15);
    tapeJob = { finish: function () { i = txt.length; W.drawTape(txt, sm, entry.from); W.tickLamp.material.emissiveColor = C3(0.2, 0.1, 0.02); var d = done; done = null; tapeJob = null; if (window.SFX) SFX.ding(); if (d) d(); } };
    var job = tapeJob;
    anims.push(function (dt) {
      if (tapeJob !== job) return false;
      t += dt; var stutter = entry.tell === 'stutter' && i > 6 && i < 9 ? 2.2 : 1;
      while (t > per * stutter && i < txt.length) { t -= per * stutter; i++; if (window.SFX && txt[i - 1] !== ' ' && i % 2) SFX.clack(); }
      W.drawTape(txt.slice(0, i), sm < i ? sm : -1, entry.from);
      if (i >= txt.length) { job.finish(); return false; }
      return true;
    });
  };
  W.tapeSkip = function () { if (tapeJob) tapeJob.finish(); };
  W.tapeBusy = function () { return !!tapeJob; };
  /* ---------- the spy lens, the sheet over the tank, the supply chute ---------- */
  W.peek = function (x, y, rad) {
    var r = canvas.getBoundingClientRect(), p = document.body.classList.contains('flipped') ? { x: y - r.top, y: r.right - x } : { x: x - r.left, y: y - r.top };
    var vp = cam.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()), k = engine.getHardwareScalingLevel(), off = (1 - 2 * cam.viewport.y - cam.viewport.height) * engine.getRenderHeight();
    var ds = W.digSpot(), v = B.Vector3.Project(V3(ds.x, heightAt(ds.x, ds.z), ds.z), B.Matrix.Identity(), camTM(), vp), dd = Math.hypot(v.x * k - p.x, (v.y + off) * k - p.y);
    if (dd < rad * 0.6) return { dig: true };
    var md = pickDistrict(p); return md && md.district != null ? { district: md.district } : null;
  };
  var sheet = null;
  W.sheet = function (on) {
    if (on && !sheet) { sheet = B.MeshBuilder.CreateBox('sheet', { width: TW + 0.6, height: TH + 0.3, depth: TD + 0.6 }, scene); sheet.position.y = TH / 2 - 0.2; sheet.material = mat('sheetm', [0.8, 0.78, 0.72], { alpha: 0.93 }); sheet.isPickable = false; }
    if (sheet) sheet.isVisible = !!on;
  };
  var chute = null;
  function buildChute() { var c = B.MeshBuilder.CreateBox('chute', { width: 0.5, height: 0.08, depth: 3 }, scene); c.position.set(TW / 2 + 0.9, 2.2, 0); c.rotation.x = 0; c.rotation.z = 0.55; c.material = mat('chutem', [0.55, 0.5, 0.42], { spec: 0.4 }); var hop = B.MeshBuilder.CreateCylinder('hopper', { diameterTop: 1.2, diameterBottom: 0.4, height: 0.8 }, scene); hop.position.set(TW / 2 + 1.6, 3.2, 0); hop.material = c.material; chute = c; }
  W.dropCrate = function (d) {
    if (!chute) buildChute(); var c = centers[d], box = B.MeshBuilder.CreateBox('crate', { size: 0.28 }, scene); box.material = mat('cratem', [0.6, 0.42, 0.22]); box.isPickable = false;
    var start = V3(TW / 2 + 1.4, 3, 0), mid = V3(TW / 2 - 0.4, 3.2, c.z * 0.5), end = V3(c.x, heightAt(c.x, c.z) + 0.14, c.z), t = 0;
    anims.push(function (dt) { t += dt; var k = Math.min(1, t / 1.4); var a = B.Vector3.Lerp(start, mid, Math.min(1, k * 2)), b2 = B.Vector3.Lerp(mid, end, Math.max(0, k * 2 - 1)); box.position.copyFrom(k < 0.5 ? a : b2); box.rotation.x += dt * 4; if (k >= 1) { sparkle(end, [1, 0.85, 0.5], 24); box.rotation.x = 0; setTimeout(function () { box.dispose(); }, 2500); return false; } return true; });
  };
  W.pause = function (p) { W.paused = !!p; };
  W.shot = function () { scene.render(); return canvas.toDataURL('image/jpeg', 0.8); };
  return W;
})();
