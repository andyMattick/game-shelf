/* Game Shelf kit: art.js, pictures for pieces, cards, portraits and textures (arcade-kit/ART.md).
 * A game's art/manifest.json lists the art ids that have a file: {"plane-falcons": "plane-falcons.png", ...}.
 * Only listed files are fetched. Anything not listed, or a file that fails to load, is "no file": the game keeps
 * drawing it in code. ?noart=1 in the page URL ignores the art (to compare, or to screenshot the code-drawn look).
 *
 *   Art.ready          a promise: resolves once the manifest and its images have loaded or failed, or after 2 s,
 *                      whichever is first. Never rejects. Pictures that arrive later still count (see Art.changed).
 *   Art.has(id)        true when that picture is loaded
 *   Art.img(id)        the loaded HTMLImageElement, or null
 *   Art.url(id)        its URL (for CSS backgrounds and <img>), or null
 *   Art.texture(gl, id, opts)  a WebGL texture made once per context and cached, or null.
 *                      opts: { premultiply: false, flipY: false, repeat: false }. Power-of-two pictures get mipmaps;
 *                      other sizes are clamped with no mipmaps (repeat needs a power-of-two picture).
 *   Art.changed(fn)    fn() runs each time a picture becomes ready (redraw anything already drawn in code)
 *   Art.ids()          the ids that are ready; Art.off is true with ?noart=1
 * The folder is art/ next to the page; <script src="art.js" data-base="some/folder/"> changes it. */
(function (root) {
  'use strict';
  const imgs = {}, urls = {}, subs = [];
  const LIMIT_MS = 2000;
  const hasDom = typeof document !== 'undefined' && typeof Image !== 'undefined';
  const off = !hasDom || (function () { try { return new URLSearchParams(root.location.search).get('noart') === '1'; } catch (e) { return false; } })();
  const script = hasDom && document.currentScript;
  const base = (script && script.dataset && script.dataset.base) || 'art/';
  const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
  const FILE = /^(?!\/)(?!.*\.\.)(?!.*:)[A-Za-z0-9_\-./]+\.(png|jpe?g|webp|svg)$/i;

  function tell() { subs.slice().forEach(fn => { try { fn(); } catch (e) { if (root.console) console.error(e); } }); }
  function loadOne(id, file) {
    return new Promise(done => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => { if (im.naturalWidth > 0) { imgs[id] = im; urls[id] = im.src; tell(); } done(); };
      im.onerror = () => done();
      im.src = new URL(base + file, document.baseURI).href;
    });
  }
  function start() {
    if (off || typeof fetch === 'undefined') return Promise.resolve();
    let manUrl; try { manUrl = new URL(base + 'manifest.json', document.baseURI).href; } catch (e) { return Promise.resolve(); }
    return fetch(manUrl, { cache: 'no-cache' })
      .then(r => (r.ok ? r.json() : {}))
      .then(m => {
        if (!m || typeof m !== 'object' || Array.isArray(m)) return;
        const jobs = [];
        for (const id of Object.keys(m)) {
          const f = m[id];
          if (ID.test(id) && typeof f === 'string' && FILE.test(f)) jobs.push(loadOne(id, f));
          else if (root.console) console.warn('art.js: skipped manifest entry', id);
        }
        return Promise.all(jobs);
      })
      .catch(() => {});
  }
  const ready = new Promise(res => { start().then(res, res); setTimeout(res, LIMIT_MS); });

  const texCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  const pot = n => n > 0 && (n & (n - 1)) === 0;
  function texture(gl, id, o) {
    const im = imgs[id]; if (!im || !gl || !texCache) return null;
    o = o || {};
    const key = id + '|' + (o.premultiply ? 1 : 0) + (o.flipY ? 1 : 0) + (o.repeat ? 1 : 0);
    let m = texCache.get(gl); if (!m) texCache.set(gl, (m = {}));
    if (m[key] && gl.isTexture(m[key])) return m[key];
    const prevTex = gl.getParameter(gl.TEXTURE_BINDING_2D);
    const prevFlip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL), prevPre = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
    const t = gl.createTexture();
    try {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flipY);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.premultiply);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      const p2 = pot(im.naturalWidth) && pot(im.naturalHeight);
      const wrap = o.repeat && p2 ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (p2) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    } catch (e) { gl.deleteTexture(t); return null; }
    finally {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, prevFlip);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, prevPre);
      gl.bindTexture(gl.TEXTURE_2D, prevTex);
    }
    return (m[key] = t);
  }

  root.Art = {
    ready, off,
    has: id => !!imgs[id],
    img: id => imgs[id] || null,
    url: id => urls[id] || null,
    texture,
    changed(fn) { if (typeof fn === 'function') subs.push(fn); },
    ids: () => Object.keys(imgs)
  };
})(typeof window !== 'undefined' ? window : globalThis);
