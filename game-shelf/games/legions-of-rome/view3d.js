/* Legions of Rome: the 3D map on Babylon.js (Andy's "Babylon maneuver", Dec 6, 2026, the same move Pinwheel got).
 *
 * Only the drawing changes. render3d.js still runs the board: it replays the fx queue beat by beat (so bots march,
 * fight and build with the same timing), drives the camera, picks taps on the relief, and draws the labels, unit
 * plates, pins, arrows, weather and effects on its 2D layer. Each frame it hands this view a plain description of the
 * scene (sceneNow: every model with its 4x4 matrix, the rings under your camps, the highlighted provinces, the camera)
 * and this view draws it as a Babylon scene: real lights and shadow maps instead of flattened planar shadows.
 *
 * The scene, so it can be rebuilt elsewhere (Unity) from the same data:
 *   land     the relief (render3d.js buildScene: one grid, vertex colours) with a material plugin for the fields,
 *            rocks, snow line, the owners' tint, the weather and the highlights (from the game's province raster)
 *   sea      the same grid where it is wet, and the rivers: a water shader (depth, waves, glints, surf), blended
 *   trees    the forests, olive groves and the campaign table, cut into chunks so the camera and shadows can skip them
 *   borders  province borders and the owners' frontiers: ribbons a fixed number of pixels wide, draped on the land
 *   models   cities, flags, camps (base, standard, leaders, legionaries, cavalry, catapult), galleys and oars: one
 *            Babylon mesh per model (and per material: painted or polished metal), drawn as thin instances
 *   lights   a warm key light (the sun, casting the shadows) and a cool sky fill; fog toward the far side
 *
 * World units as in render3d.js: one unit is 60 map pixels, x east, z south, y up (a right-handed scene).
 * Babylon.js 9.38.1 (Apache License 2.0, babylon.js in this folder) is loaded only when the 3D map starts with this
 * view chosen (Menu > Map), and the old WebGL 1 board (render3d.js) takes over if it can't start. */
(function (root) {
  'use strict';
  const V = { failed: '', version: null };
  let loading = null;
  V.ready = () => !!root.BABYLON;
  // Babylon here needs WebGL 2 (shadow filtering, 32-bit indices, instancing): checked on a throwaway canvas, so the
  // game's own canvas is still free for the old board if it isn't there
  V.webgl2 = () => { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return false; const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return true; } catch (e) { return false; } };
  V.load = function (src) {
    if (root.BABYLON) return Promise.resolve(true);
    if (loading) return loading;
    loading = new Promise(res => {
      const s = document.createElement('script'); s.src = src || 'babylon.js'; s.async = true;
      s.onload = () => { V.version = root.BABYLON && root.BABYLON.Engine && root.BABYLON.Engine.Version; res(!!root.BABYLON); };
      s.onerror = () => { V.failed = 'The 3D engine file did not load.'; loading = null; res(false); };
      document.head.appendChild(s);
    });
    return loading;
  };

  // ---------------------------------------------------------------- shaders
  const NOISE = `float lrHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float lrNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lrHash(i), lrHash(i + vec2(1.0, 0.0)), f.x), mix(lrHash(i + vec2(0.0, 1.0)), lrHash(i + vec2(1.0, 1.0)), f.x), f.y); }`;
  // ribbons: lines draped on the land whose width is kept in screen pixels (borders, frontiers, highlight outlines).
  // Per vertex: rS = (side.xz, distance along * 12, edge -1..1), rC = colour, rP = (offset px, width px, dash, soft),
  // rA = strength (a0 + a1 * pulse)
  const RIB_VS = `precision highp float;
    attribute vec3 position; attribute vec4 rS; attribute vec4 rC; attribute vec4 rP; attribute vec2 rA;
    uniform mat4 uVP; uniform float uPx; uniform float uTime;
    varying vec2 vE; varying vec4 vC; varying vec2 vP;
    void main(){ vec3 p = position; p.xz += rS.xy * (rP.x + rS.w * rP.y) * uPx; vE = rS.zw; float pulse = 0.5 + 0.5 * sin(uTime * 5.0);
      vC = vec4(rC.rgb, rC.a * (rA.x + rA.y * pulse)); vP = rP.zw; gl_Position = uVP * vec4(p, 1.0); }`;
  const RIB_FS = `precision highp float;
    varying vec2 vE; varying vec4 vC; varying vec2 vP; uniform float uTime;
    void main(){ float e = abs(vE.y); float a = vP.y > 0.5 ? pow(1.0 - e, 1.6) : 1.0 - smoothstep(0.55, 1.0, e);
      if (vP.x > 0.0) a *= step(0.45, fract(vE.x * vP.x - uTime * 0.8));
      gl_FragColor = vec4(vC.rgb, vC.a * a); }`;

  // ---------------------------------------------------------------- the view
  V.create = function (canvas, o) {
    const B = root.BABYLON; if (!B) { V.failed = 'The 3D engine is not loaded.'; return null; }
    if (!V.webgl2()) { V.failed = 'This device has no WebGL 2.'; return null; }
    const K = root.LRRender3D.kit, lowPower = !!o.small;
    let engine;
    try { engine = new B.Engine(canvas, true, { alpha: true, premultipliedAlpha: false, stencil: true, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false }, false); }
    catch (e) { V.failed = 'This device could not start the 3D engine.'; return null; }
    if (!engine || engine.webGLVersion < 2) { V.failed = 'This device has no WebGL 2.'; try { engine.dispose(); } catch (e) { /* ignore */ } return null; }
    // crisp but not wasteful: at most 2 device pixels per CSS pixel, 1.5 on a phone
    const hwScale = () => 1 / Math.min(lowPower ? 1.5 : 2, root.devicePixelRatio || 1);
    engine.setHardwareScalingLevel(hwScale());
    engine.disableUniformBuffers = false;
    const scene = new B.Scene(engine);
    scene.useRightHandedSystem = true;
    scene.clearColor = new B.Color4(0, 0, 0, 0); // the dusk behind the table is the page's own background
    scene.ambientColor = new B.Color3(0, 0, 0);
    scene.skipPointerMovePicking = true; scene.skipFrustumClipping = false;
    try { scene.detachControl(); } catch (e) { /* the 2D layer on top takes every tap */ }
    scene.fogMode = B.Scene.FOGMODE_LINEAR; scene.fogColor = new B.Color3(0.24, 0.19, 0.18);
    scene.setRenderingAutoClearDepthStencil(1, false, false, false);
    const cam = new B.TargetCamera('cam', new B.Vector3(0, 30, 30), scene);
    cam.fov = 0.62; cam.minZ = 0.1; cam.maxZ = 400;
    const projM = new B.Matrix(), vpM = new B.Matrix();
    cam.freezeProjectionMatrix(projM);

    // ---- lights: a warm key light from the north-west at dusk, a cool sky fill (render3d.js's own colours)
    const SKY = [0.52, 0.55, 0.64], GROUND = [0.30, 0.24, 0.24], SUN = [1.0, 0.88, 0.70];
    const hemi = new B.HemisphericLight('sky', new B.Vector3(0, 1, 0), scene);
    hemi.specular = new B.Color3(0, 0, 0);
    let sun = null, sg = null;
    const S = { t: 0, detail: 1, snowH: 0.9, grade: [1, 1, 1], ownTex: null, palTex: null, idTex: null, map: [0, 0, 1, 1] };
    const lostCbs = [];
    engine.onContextLostObservable.add(() => { for (const f of lostCbs) f(); });
    engine.onContextRestoredObservable.add(() => o.lost && o.lost());

    // ---- materials
    const paint = new B.StandardMaterial('paint', scene);
    paint.diffuseColor = new B.Color3(1, 1, 1); paint.specularColor = new B.Color3(0, 0, 0);
    paint.backFaceCulling = false; paint.twoSidedLighting = true;
    const metal = new B.StandardMaterial('metal', scene);
    metal.diffuseColor = new B.Color3(1, 1, 1); metal.specularColor = new B.Color3(0.55, 0.5, 0.41); metal.specularPower = 30; metal.emissiveColor = new B.Color3(0.16, 0.13, 0.07); // a little of the bronze glint render3d.js gets from its rim light
    metal.backFaceCulling = false; metal.twoSidedLighting = true;
    // a waving cloth (standards and flags): the cloth hangs along +x from its pole, so the wave grows along x
    class WavePlugin extends B.MaterialPluginBase {
      constructor(m) { super(m, 'LrWave', 210, { LRWAVE: false }, true, true); }
      prepareDefines(d) { d.LRWAVE = true; }
      getClassName() { return 'LrWavePlugin'; }
      getUniforms() { return { ubo: [{ name: 'wTime', size: 1, type: 'float' }], vertex: 'uniform float wTime;', fragment: 'uniform float wTime;' }; }
      bindForSubMesh(ubo) { ubo.updateFloat('wTime', S.t); }
      getCustomCode(type) {
        if (type !== 'vertex') return null;
        return { CUSTOM_VERTEX_UPDATE_WORLDPOS: `{ float fx = positionUpdated.x, ph = finalWorld[3].x * 5.0 + finalWorld[3].z * 3.0;
          float w = (sin(fx * 9.0 - wTime * 6.0 + ph * 1.7) * 0.6 + sin(fx * 17.0 - wTime * 9.0 + ph) * 0.25) * fx * 0.25;
          worldPos.xyz += (finalWorld * vec4(0.0, 0.0, w, 0.0)).xyz; }` };
      }
    }
    const cloth = new B.StandardMaterial('cloth', scene);
    cloth.diffuseColor = new B.Color3(1, 1, 1); cloth.specularColor = new B.Color3(0, 0, 0); cloth.backFaceCulling = false; cloth.twoSidedLighting = true;
    new WavePlugin(cloth);
    // rings under your camps: unlit, tinted per instance (gold for yours, white for the one picked)
    const ringMat = new B.StandardMaterial('ring', scene);
    ringMat.disableLighting = true; ringMat.emissiveColor = new B.Color3(1, 1, 1); ringMat.diffuseColor = new B.Color3(0, 0, 0);
    ringMat.backFaceCulling = false; ringMat.alpha = 0.999; ringMat.disableDepthWrite = true; ringMat.zOffset = -1; ringMat.zOffsetUnits = -2;
    ringMat.fogEnabled = false;
    // the land: Babylon's lights and shadows, plus the relief's own detail and the game's raster on top
    class LandPlugin extends B.MaterialPluginBase {
      constructor(m) { super(m, 'LrLand', 200, { LRLAND: false }, true, true); }
      prepareDefines(d) { d.LRLAND = true; }
      getClassName() { return 'LrLandPlugin'; }
      getAttributes(a) { a.push('terr'); }
      getSamplers(s) { s.push('tId', 'tPal', 'tOwn'); }
      getUniforms() {
        return { ubo: [{ name: 'tMap', size: 4, type: 'vec4' }, { name: 'tTime', size: 1, type: 'float' }, { name: 'tDetail', size: 1, type: 'float' }, { name: 'tSnowH', size: 1, type: 'float' }],
          fragment: 'uniform vec4 tMap; uniform float tTime; uniform float tDetail; uniform float tSnowH;' };
      }
      bindForSubMesh(ubo) {
        ubo.updateFloat4('tMap', S.map[0], S.map[1], S.map[2], S.map[3]); ubo.updateFloat('tTime', S.t); ubo.updateFloat('tDetail', S.detail); ubo.updateFloat('tSnowH', S.snowH);
        ubo.setTexture('tId', S.idTex); ubo.setTexture('tPal', S.palTex); ubo.setTexture('tOwn', S.ownTex);
      }
      getCustomCode(type) {
        if (type === 'vertex') return { CUSTOM_VERTEX_DEFINITIONS: 'attribute vec4 terr; varying vec4 vTerr;', CUSTOM_VERTEX_MAIN_END: 'vTerr = terr;' };
        return {
          CUSTOM_FRAGMENT_DEFINITIONS: 'varying vec4 vTerr; uniform sampler2D tId; uniform sampler2D tPal; uniform sampler2D tOwn;\n' + NOISE +
            '\nvec2 lrUV(vec3 w){ return vec2((w.x - tMap.x) * tMap.z, (w.z - tMap.y) * tMap.w); }',
          // the relief's colour: grain, fields cut round the old provinces, snow on the peaks, hollows, the owner's tint
          CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `{ vec2 p = vPositionW.xz; vec3 c = baseColor.rgb; vec3 nn = normalize(vNormalW);
            c *= 0.9 + 0.12 * lrNoise(p * 7.0) + 0.06 * lrNoise(p * 29.0);
            if (vTerr.x > 0.02) {
              vec2 q = p * 7.0 + vec2(lrNoise(p * 2.0) * 0.6); vec2 cell = floor(q), f = fract(q); float h = lrHash(cell);
              vec3 fc = h < 0.3 ? vec3(0.78, 0.70, 0.42) : h < 0.55 ? vec3(0.55, 0.62, 0.34) : h < 0.7 ? vec3(0.62, 0.50, 0.32) : h < 0.85 ? vec3(0.68, 0.70, 0.42) : vec3(0.50, 0.58, 0.32);
              fc = mix(c, fc, 0.45 + 0.35 * tDetail); fc *= 0.94 + 0.06 * sin((h > 0.5 ? f.x : f.y) * 60.0);
              float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)); fc = mix(fc, c * 0.85, (1.0 - smoothstep(0.02, 0.06, e)) * tDetail * 0.6);
              c = mix(c, fc, smoothstep(0.05, 0.5, vTerr.x) * step(0.2, lrHash(cell + 7.0)) * 0.8);
            }
            float sn = smoothstep(tSnowH, tSnowH + 0.06, vPositionW.y + (lrNoise(p * 5.0) - 0.5) * 0.06) * smoothstep(0.35, 0.8, nn.y); c = mix(c, vec3(0.95, 0.96, 0.98), sn * 0.85);
            c *= mix(1.0, vTerr.y, 0.55);
            vec4 own = texture2D(tOwn, lrUV(vPositionW)); c = mix(c, own.rgb, own.a * 1.15);
            baseColor.rgb = c; }`,
          // rough ground (mountains, steep slopes) gets a little bump, so the ranges catch the light
          CUSTOM_FRAGMENT_BEFORE_LIGHTS: `{ vec2 p = vPositionW.xz; float rough = smoothstep(0.1, 0.35, 1.0 - normalW.y) * 0.5 + clamp(-vTerr.w, 0.0, 1.0);
            if (rough > 0.01) { float e = 0.04, b0 = lrNoise(p * 9.0), bx = lrNoise((p + vec2(e, 0.0)) * 9.0), bz = lrNoise((p + vec2(0.0, e)) * 9.0);
              float b1 = lrNoise(p * 23.0 + 5.0), bx1 = lrNoise((p + vec2(e * 0.4, 0.0)) * 23.0 + 5.0), bz1 = lrNoise((p + vec2(0.0, e * 0.4)) * 23.0 + 5.0);
              normalW = normalize(normalW + vec3((b0 - bx) * 6.0 + (b1 - bx1) * 3.0, 0.0, (b0 - bz) * 6.0 + (b1 - bz1) * 3.0) * min(1.0, rough) * 0.35); } }`,
          // after the light: the weather on each province, the highlight glow, and surf where the land meets the sea
          CUSTOM_FRAGMENT_BEFORE_FOG: `{ float lum = dot(color.rgb, vec3(0.299, 0.587, 0.114)); color.rgb = mix(vec3(lum), color.rgb, 1.12); vec2 uv = lrUV(vPositionW); float id = floor(texture2D(tId, uv).r * 255.0 + 0.5) - 1.0;
            if (id >= 0.0) { float px = (id + 0.5) / 128.0; vec4 wx = texture2D(tPal, vec2(px, 0.625)); color.rgb = mix(color.rgb, wx.rgb, wx.a * (0.55 + 0.45 * lrNoise(vPositionW.xz * 7.0)));
              vec4 hf = texture2D(tPal, vec2(px, 0.125)); color.rgb = mix(color.rgb, hf.rgb, hf.a); }
            float y = vPositionW.y + 0.006 * sin(tTime * 1.6 + vPositionW.x * 3.0 + vPositionW.z * 2.0);
            color.rgb = mix(color.rgb, vec3(0.96, 0.97, 0.95), (1.0 - smoothstep(0.0, 0.01, abs(y - 0.003))) * vTerr.z * 0.7); }`
        };
      }
    }
    const landMat = new B.StandardMaterial('land', scene);
    landMat.diffuseColor = new B.Color3(1, 1, 1); landMat.specularColor = new B.Color3(0, 0, 0);
    landMat.backFaceCulling = false; // the relief's triangles wind the other way in a right-handed scene; its normals point up
    new LandPlugin(landMat);
    const roadMat = new B.StandardMaterial('road', scene);
    roadMat.diffuseColor = new B.Color3(1, 1, 1); roadMat.specularColor = new B.Color3(0, 0, 0); roadMat.backFaceCulling = false; roadMat.twoSidedLighting = true; roadMat.zOffset = -1; roadMat.zOffsetUnits = -3;

    // ---- the water: render3d.js's own sea shader (depth, waves, glints, surf, the highlights on seas)
    const G = K.glsl, toPos = s => s.replace(/\baP\b/g, 'position');
    B.Effect.ShadersStore.lrWaterVertexShader = 'precision highp float;\n' + toPos(G.VS_T);
    B.Effect.ShadersStore.lrWaterFragmentShader = G.FS_W;
    const waterOpts = { attributes: ['position', 'aN', 'aC', 'aM'], uniforms: ['uVP', 'uTime', 'uLight', 'uEye', 'uFogC', 'uFogN', 'uFogF', 'uGrade', 'uMap'], samplers: ['uId', 'uPal', 'uOwn'], needAlphaBlending: true };
    const waterMat = new B.ShaderMaterial('water', scene, { vertex: 'lrWater', fragment: 'lrWater' }, waterOpts);
    waterMat.backFaceCulling = false;
    const riverMat = new B.ShaderMaterial('river', scene, { vertex: 'lrWater', fragment: 'lrWater' }, waterOpts);
    riverMat.backFaceCulling = false; riverMat.zOffset = -2; riverMat.zOffsetUnits = -4;
    B.Effect.ShadersStore.lrRibbonVertexShader = RIB_VS; B.Effect.ShadersStore.lrRibbonFragmentShader = RIB_FS;
    const ribOpts = { attributes: ['position', 'rS', 'rC', 'rP', 'rA'], uniforms: ['uVP', 'uPx', 'uTime'], needAlphaBlending: true };
    const ribMat = new B.ShaderMaterial('ribbons', scene, { vertex: 'lrRibbon', fragment: 'lrRibbon' }, ribOpts);
    ribMat.backFaceCulling = false; ribMat.disableDepthWrite = true; ribMat.zOffset = -2; ribMat.zOffsetUnits = -6;
    const topMat = new B.ShaderMaterial('outlines', scene, { vertex: 'lrRibbon', fragment: 'lrRibbon' }, ribOpts);
    topMat.backFaceCulling = false; topMat.disableDepthWrite = true; topMat.depthFunction = B.Constants.ALWAYS;
    const shaderMats = [waterMat, riverMat, ribMat, topMat];

    // ---- geometry helpers
    const meshOf = (name, pos, nrm, col, idx, extra) => {
      const m = new B.Mesh(name, scene), vd = new B.VertexData();
      vd.positions = pos; if (nrm) vd.normals = nrm; if (col) vd.colors = col;
      vd.indices = idx || seq(pos.length / 3); vd.applyToMesh(m, false);
      if (extra) for (const k in extra) m.setVerticesData(k, extra[k][0], false, extra[k][1]);
      m.isPickable = false; m.doNotSyncBoundingInfo = true;
      return m;
    };
    const seqCache = {}; const seq = n => { if (seqCache[n]) return seqCache[n]; const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; return (seqCache[n] = a); };
    // triangles from a render3d.js Builder (10 floats a vertex: position, normal, colour, material), split by material
    // Builder normals follow each triangle's winding and render3d.js turns them to face the eye on back faces. Babylon
    // does the same with twoSidedLighting, but a right-handed scene counts the other winding as the front, so the
    // normals go in reversed and come out facing the eye again.
    function fromBuilder(name, data, keep) {
      const n = data.length / 10, by = [[], []];
      for (let v = 0; v < n; v += 3) { const mt = data[v * 10 + 9] > 0.5 ? 1 : 0; if (keep && !keep(data, v)) continue; by[mt].push(v); }
      const same = (a, b) => { for (let j = 0; j < 9; j++) if (data[a * 10 + j] !== data[b * 10 + j]) return false; return true; };
      const out = [];
      by.forEach((list, mt) => {
        if (!list.length) return; const nv = list.length * 3, pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 4), idx = new Uint32Array(nv);
        // a quad comes as two triangles (a b c, a c d): the second one reuses a and c, so each quad sends 4 vertices, not 6
        let k = 0, q = 0, prev = -1, pk = 0;
        const put = v => { const o = v * 10; pos[k * 3] = data[o]; pos[k * 3 + 1] = data[o + 1]; pos[k * 3 + 2] = data[o + 2]; nrm[k * 3] = -data[o + 3]; nrm[k * 3 + 1] = -data[o + 4]; nrm[k * 3 + 2] = -data[o + 5]; col[k * 4] = data[o + 6]; col[k * 4 + 1] = data[o + 7]; col[k * 4 + 2] = data[o + 8]; col[k * 4 + 3] = 1; return k++; };
        for (const v0 of list) {
          if (prev >= 0 && same(v0, prev) && same(v0 + 1, prev + 2)) { idx[q++] = pk; idx[q++] = pk + 2; idx[q++] = put(v0 + 2); prev = -1; continue; }
          const a = put(v0); put(v0 + 1); put(v0 + 2); idx[q++] = a; idx[q++] = a + 1; idx[q++] = a + 2; prev = v0; pk = a;
        }
        out.push({ mt, mesh: meshOf(name + (mt ? 'M' : ''), pos.subarray(0, k * 3), nrm.subarray(0, k * 3), col.subarray(0, k * 4), idx.subarray(0, q)) });
      });
      return out;
    }
    // ribbons (render3d.js ribbonBuf: 11 floats a vertex) with their look per vertex
    function ribbonMesh(name, arr, look, mat) {
      const n = arr.length / 11; if (!n) return null;
      const pos = new Float32Array(n * 3), rS = new Float32Array(n * 4), rC = new Float32Array(n * 4), rP = new Float32Array(n * 4), rA = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { const o = i * 11; pos[i * 3] = arr[o]; pos[i * 3 + 1] = arr[o + 1]; pos[i * 3 + 2] = arr[o + 2]; rS[i * 4] = arr[o + 3]; rS[i * 4 + 1] = arr[o + 4]; rS[i * 4 + 2] = arr[o + 5]; rS[i * 4 + 3] = arr[o + 6]; rC[i * 4] = arr[o + 7]; rC[i * 4 + 1] = arr[o + 8]; rC[i * 4 + 2] = arr[o + 9]; rC[i * 4 + 3] = arr[o + 10]; look(i, rP, rA, rC); }
      const m = meshOf(name, pos, null, null, null, { rS: [rS, 4], rC: [rC, 4], rP: [rP, 4], rA: [rA, 2] });
      m.material = mat; m.alwaysSelectAsActiveMesh = true; return m;
    }
    function tex(data, w, h, linear) {
      const t = B.RawTexture.CreateRGBATexture(data, w, h, scene, false, false, linear ? B.Texture.BILINEAR_SAMPLINGMODE : B.Texture.NEAREST_SAMPLINGMODE);
      t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE; return t;
    }

    // ---- the scene's fixed parts, from render3d.js's data (called once, right after its buildScene)
    let land = null, borders = null, front = null, roads = null, top = null, topKey = '', bordersArr = null;
    const decoMeshes = [];
    function build(d) {
      const SC = d.SC; S.map = d.MAPU;
      sun = new B.DirectionalLight('sun', new B.Vector3(-d.LIGHT[0], -d.LIGHT[1], -d.LIGHT[2]), scene);
      sun.specular = new B.Color3(1, 0.92, 0.75); sun.autoUpdateExtends = false; sun.autoCalcShadowZBounds = false; sun.shadowMinZ = 1; sun.shadowMaxZ = 160;
      sg = new B.ShadowGenerator(lowPower ? 1024 : 2048, sun);
      sg.usePercentageCloserFiltering = true; sg.filteringQuality = lowPower ? B.ShadowGenerator.QUALITY_LOW : B.ShadowGenerator.QUALITY_MEDIUM;
      sg.bias = 0.0015; sg.normalBias = 0.012; sg.darkness = 0.38; sg.transparencyShadow = false;
      // the shadow map is redrawn only when something that casts a shadow moved, or the camera did (see render)
      sg.getShadowMap().refreshRate = B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
      S.idTex = tex(d.idData, d.GW, d.GH, false); S.palTex = tex(new Uint8Array(128 * 4 * 4), 128, 4, false); S.ownTex = tex(new Uint8Array(d.GW * d.GH * 4), d.GW, d.GH, true);
      for (const m of [waterMat, riverMat]) { m.setTexture('uId', S.idTex); m.setTexture('uPal', S.palTex); m.setTexture('uOwn', S.ownTex); m.setVector4('uMap', new B.Vector4(d.MAPU[0], d.MAPU[1], d.MAPU[2], d.MAPU[3])); m.setVector3('uLight', new B.Vector3(d.LIGHT[0], d.LIGHT[1], d.LIGHT[2])); m.setColor3('uFogC', new B.Color3(0.24, 0.19, 0.18)); }
      // the land (13 floats a vertex: position, normal, colour, then fields, hollows, surf, mountain)
      const TV = SC.TV, N = TV.length / 13, pos = new Float32Array(N * 3), nrm = new Float32Array(N * 3), col = new Float32Array(N * 4), terr = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) { const o = i * 13; pos[i * 3] = TV[o]; pos[i * 3 + 1] = TV[o + 1]; pos[i * 3 + 2] = TV[o + 2]; nrm[i * 3] = TV[o + 3]; nrm[i * 3 + 1] = TV[o + 4]; nrm[i * 3 + 2] = TV[o + 5]; col[i * 4] = TV[o + 6]; col[i * 4 + 1] = TV[o + 7]; col[i * 4 + 2] = TV[o + 8]; col[i * 4 + 3] = 1; terr[i * 4] = TV[o + 9]; terr[i * 4 + 1] = TV[o + 10]; terr[i * 4 + 2] = TV[o + 11]; terr[i * 4 + 3] = TV[o + 12]; }
      land = meshOf('land', pos, nrm, col, SC.TI instanceof Uint32Array ? SC.TI : new Uint32Array(SC.TI), { terr: [terr, 4] });
      land.material = landMat; land.receiveShadows = true;
      // the sea and the rivers (the same 13 floats: position, normal, (depth, sea, 0), (wave, 0, 0, 0))
      const water = (name, V2, I) => { const n = V2.length / 13, p = new Float32Array(n * 3), aN = new Float32Array(n * 3), aC = new Float32Array(n * 3), aM = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const o = i * 13; p[i * 3] = V2[o]; p[i * 3 + 1] = V2[o + 1]; p[i * 3 + 2] = V2[o + 2]; aN[i * 3] = V2[o + 3]; aN[i * 3 + 1] = V2[o + 4]; aN[i * 3 + 2] = V2[o + 5]; aC[i * 3] = V2[o + 6]; aC[i * 3 + 1] = V2[o + 7]; aC[i * 3 + 2] = V2[o + 8]; aM[i * 4] = V2[o + 9]; aM[i * 4 + 1] = V2[o + 10]; aM[i * 4 + 2] = V2[o + 11]; aM[i * 4 + 3] = V2[o + 12]; } return meshOf(name, p, null, null, I, { aN: [aN, 3], aC: [aC, 3], aM: [aM, 4] }); };
      const sea = water('sea', SC.WV, SC.WI instanceof Uint32Array ? SC.WI : new Uint32Array(SC.WI)); sea.material = waterMat; sea.alphaIndex = 0;
      if (SC.RV.length) { const rv = water('rivers', new Float32Array(SC.RV), null); rv.material = riverMat; rv.alphaIndex = 1; }
      // the trees and the table, in chunks (the camera and the shadow map skip what they can't see)
      const CX = lowPower ? 5 : 7, CZ = lowPower ? 4 : 5, data = SC.deco, w = (d.X1 - d.X0) / CX, h = (d.Z1 - d.Z0) / CZ, cells = new Map();
      for (let v = 0; v < data.length / 10; v += 3) {
        const o = v * 10, x = (data[o] + data[o + 10] + data[o + 20]) / 3, z = (data[o + 2] + data[o + 12] + data[o + 22]) / 3, y = (data[o + 1] + data[o + 11] + data[o + 21]) / 3;
        const k = y < -0.05 || x < d.X0 || x > d.X1 || z < d.Z0 || z > d.Z1 ? 'table' : Math.min(CX - 1, Math.floor((x - d.X0) / w)) + ',' + Math.min(CZ - 1, Math.floor((z - d.Z0) / h));
        (cells.get(k) || cells.set(k, []).get(k)).push(v);
      }
      for (const [k, list] of cells) {
        const arr = new Float32Array(list.length * 30); let q = 0; for (const v of list) { arr.set(data.subarray ? data.subarray(v * 10, v * 10 + 30) : data.slice(v * 10, v * 10 + 30), q); q += 30; }
        for (const part of fromBuilder('deco' + k, arr)) { const m = part.mesh; m.material = part.mt ? metal : paint; m.receiveShadows = k === 'table' || !lowPower; m.refreshBoundingInfo(); m.freezeWorldMatrix(); if (k !== 'table' && !lowPower) sg.addShadowCaster(m, false); decoMeshes.push(m); }
      }
      // province borders: thin and dark between provinces, rust on the frontier, pale between seas
      bordersArr = d.borders;
      borders = ribbonMesh('borders', d.borders, (i, rP, rA) => { rP[i * 4 + 1] = 0.8; rA[i * 2] = 1; }, ribMat); if (borders) borders.alphaIndex = 2;
      land.freezeWorldMatrix(); sea.freezeWorldMatrix();
    }

    // ---- models: one Babylon mesh per model (and material), drawn as thin instances each frame
    const MODELS = new Map(); // model object (render3d.js) -> { parts: [mesh], cap, buf, n, col }
    function modelOf(m, kind) {
      let e = m._bj; if (e) return e;
      const parts = fromBuilder('m:' + (m.key || '?'), m.data).map(p => { const mesh = p.mesh; mesh.material = kind === 'ring' ? ringMat : kind === 'cloth' ? cloth : p.mt ? metal : paint; mesh.alwaysSelectAsActiveMesh = true; if (kind === 'ring') { mesh.hasVertexAlpha = true; mesh.alphaIndex = 4; } else { mesh.receiveShadows = true; sg.addShadowCaster(mesh, false); } return mesh; });
      e = m._bj = { parts, cap: 0, buf: null, n: 0, ring: kind === 'ring', col: null };
      MODELS.set(m, e); return e;
    }
    function putAll(list, kind) {
      for (const it of list) {
        const e = modelOf(it.mesh, kind); if (e.n >= e.cap) grow(e);
        e.buf.set(it.M, e.n * 16); if (e.ring) e.col.set(it.tint || [1, 1, 1, 1], e.n * 4); e.n++; e.used = true;
      }
    }
    function grow(e) {
      const cap = Math.max(4, e.cap * 2), b = new Float32Array(cap * 16); if (e.buf) b.set(e.buf); e.buf = b;
      if (e.ring) { const c = new Float32Array(cap * 4); if (e.col) c.set(e.col); e.col = c; }
      e.cap = cap; e.fresh = true;
    }
    function flushModels() {
      for (const e of MODELS.values()) {
        const on = e.n > 0;
        for (const m of e.parts) {
          if (!on) { if (m.isEnabled()) m.setEnabled(false); continue; }
          if (!m.isEnabled()) m.setEnabled(true);
          if (e.fresh || !m._lrBuf || m._lrBuf !== e.buf) { m.thinInstanceSetBuffer('matrix', e.buf, 16, false); if (e.ring) m.thinInstanceSetBuffer('color', e.col, 4, false); m._lrBuf = e.buf; }
          else { m.thinInstanceBufferUpdated('matrix'); if (e.ring) m.thinInstanceBufferUpdated('color'); }
          m.thinInstanceCount = e.n;
        }
        e.fresh = false; e.n = 0;
      }
    }

    // ---- outlines: rebuilt when the set of highlighted places changes (their pulse runs in the shader)
    function setOutlines(list, byTer) {
      const key = JSON.stringify(list);
      if (key === topKey) return; topKey = key;
      if (top) { top.dispose(); top = null; }
      if (!list.length) return;
      const out = [], look = [];
      for (const o of list) for (const c of byTer[o.x] || []) {
        if (c.kind === 'edge') continue; const sgn = c.L === o.x ? 1 : -1, off = sgn * o.w * 0.5;
        for (const [w, off2, k, dash, soft] of [[o.w * 0.5, off, 1, o.dash, 0], [o.w * 2.2, off + sgn * o.w * 2, 0.35, 0, 1]]) {
          for (let i = c.start; i < c.start + c.count; i++) { for (let j = 0; j < 11; j++) out.push(bordersArr[i * 11 + j]); look.push([off2, w, dash, soft, o.a0 * k, o.a1 * k, o.col]); }
        }
      }
      top = ribbonMesh('outlines', out, (i, rP, rA, rC) => { const L = look[i]; rP[i * 4] = L[0]; rP[i * 4 + 1] = L[1]; rP[i * 4 + 2] = L[2]; rP[i * 4 + 3] = L[3]; rA[i * 2] = L[4]; rA[i * 2 + 1] = L[5]; rC[i * 4] = L[6][0]; rC[i * 4 + 1] = L[6][1]; rC[i * 4 + 2] = L[6][2]; rC[i * 4 + 3] = 1; }, topMat);
      if (top) top.renderingGroupId = 1;
    }

    // ---- per frame
    const v3 = (a, out) => out.set(a[0], a[1], a[2]);
    const tgt = new B.Vector3(), eyeV = new B.Vector3(), dir = new B.Vector3();
    let frames = 0, shadowSig = NaN;
    function render(f) {
      S.t = f.t; S.detail = f.detail; S.snowH = f.snowH; S.grade = f.grade;
      // the camera: exactly render3d.js's (its picking and its 2D layer use the same matrices)
      v3(f.eye, eyeV); cam.position.copyFrom(eyeV); v3(f.center, tgt); cam.setTarget(tgt);
      cam.minZ = f.near; cam.maxZ = f.far; B.Matrix.FromArrayToRef(f.proj, 0, projM);
      const vp = K.M.mul(f.proj, K.M.look(f.eye, f.center, [0, 1, 0])); B.Matrix.FromArrayToRef(vp, 0, vpM);
      // lights: the season grades the light (summer warmer, winter cooler)
      const g = f.grade;
      hemi.diffuse.set(SKY[0] * g[0], SKY[1] * g[1], SKY[2] * g[2]); hemi.groundColor.set(GROUND[0] * g[0], GROUND[1] * g[1], GROUND[2] * g[2]); hemi.intensity = 1;
      sun.diffuse.set(SUN[0] * g[0], SUN[1] * g[1], SUN[2] * g[2]); sun.intensity = 0.95;
      // the shadow map covers what the camera looks at, so close-ups get sharp shadows
      const R = Math.max(2.5, Math.min(40, f.dist * 0.95));
      sun.direction.normalizeToRef(dir); sun.position.set(tgt.x - dir.x * 70, tgt.y - dir.y * 70, tgt.z - dir.z * 70);
      sun.orthoLeft = -R; sun.orthoRight = R; sun.orthoTop = R; sun.orthoBottom = -R;
      // fog: as render3d.js, up to 45% toward the far side
      scene.fogStart = f.dist; scene.fogEnd = f.dist * (1 + 1.4 / 0.45);
      for (const m of [waterMat, riverMat]) { m.setMatrix('uVP', vpM); m.setFloat('uTime', f.t); m.setVector3('uEye', eyeV); m.setFloat('uFogN', f.dist); m.setFloat('uFogF', f.dist * 2.4); m.setVector3('uGrade', new B.Vector3(g[0], g[1], g[2])); }
      for (const m of [ribMat, topMat]) { m.setMatrix('uVP', vpM); m.setFloat('uPx', f.uPx); m.setFloat('uTime', f.t); }
      if (roads) roads.setEnabled(f.roadN > 0);
      putAll(f.items, null);
      let sig = f.items.length * 7.13 + f.eye[0] * 3.1 + f.eye[1] * 5.7 + f.eye[2] * 1.3 + f.center[0] * 2.9 + f.center[2] * 4.3 + f.proj[0] * 11.7;
      for (let i = 0; i < f.items.length; i++) { const M = f.items[i].M; sig += (M[12] * 1.7 + M[13] * 13.1 + M[14] * 3.3 + M[0] * 0.7 + M[5] * 0.3 + M[8] * 0.9) * (1 + (i % 7) * 0.01); }
      if (sig !== shadowSig) { shadowSig = sig; sg.getShadowMap().resetRefreshCounter(); }
      putAll(f.rings, 'ring'); flushModels();
      setOutlines(f.outlines, f.byTer);
      scene.render(); frames++;
    }

    const api = {
      gl: engine._gl, engine, scene, build,
      onLost: cb => lostCbs.push(cb),
      setOwn: data => { S.ownTex.update(data); },
      setPal: data => { S.palTex.update(data); },
      setFront: arr => { if (front) front.dispose(); front = ribbonMesh('front', arr, (i, rP, rA) => { rP[i * 4 + 1] = 1.7; rA[i * 2] = 0.92; }, ribMat); if (front) front.alphaIndex = 3; },
      setRoads: data => { if (roads) { roads.dispose(); roads = null; } if (!data.length) return; const parts = fromBuilder('roads', data); if (!parts.length) return; roads = parts[0].mesh; roads.material = roadMat; roads.receiveShadows = true; },
      resize: () => { engine.setHardwareScalingLevel(hwScale()); engine.resize(); },
      render: f => { prepModels(f.items); render(f); },
      // raw WebGL on Babylon's context (the battle arena, arena3d.js, still draws with render3d.js's own programs)
      rawBegin: () => { const gl = engine._gl; if (gl.bindVertexArray) gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LESS); gl.stencilMask(0xff); gl.blendEquation(gl.FUNC_ADD); gl.frontFace(gl.CCW); gl.disable(gl.CULL_FACE); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.STENCIL_TEST); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.activeTexture(gl.TEXTURE0); gl.depthMask(true); gl.useProgram(null); },
      rawEnd: () => { engine.wipeCaches(true); },
      info: () => ({ version: B.Engine.Version, fps: Math.round(engine.getFps()), frames, meshes: scene.meshes.length, active: scene.getActiveMeshes().length, draws: engine._drawCalls ? engine._drawCalls.current : null, w: engine.getRenderWidth(), h: engine.getRenderHeight(), lowPower, shadowMap: sg ? sg.getShadowMap().getSize().width : 0 })
    };
    // cloth models need the cloth material: decide when a model is first seen, from how render3d.js draws it
    function prepModels(items) { for (const it of items) if (!it.mesh._bj && it.opt && it.opt.flag) modelOf(it.mesh, 'cloth'); }
    return api;
  };
  root.LRView3D = V;
})(typeof window !== 'undefined' ? window : globalThis);
