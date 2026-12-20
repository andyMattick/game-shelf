/* Chicken Math: every picture is drawn here in SVG (no image files). Each function returns SVG markup.
 * Birds: hen, rooster, chick, mother hen (with a chick under her wing), broody hen (on a straw nest).
 * Places: a coop that shows its improvements (roof, door or lock, fence, dig guard, heater, lights, water, feeder,
 * traps), the pasture, the meat coop, the brooder. Predators: hawk, owl, snake, raccoon, possum, fox. Dice, ribbons. */
var Draw = (function () {
  'use strict';
  const HEN = ['#c8742c', '#f3ead8', '#7b4a24', '#2f2a26', '#d9a441', '#b9b2a6'];
  const hues = (seed, i) => HEN[(seed * 3 + i * 5) % HEN.length];

  // a hen facing right, about 34 x 30 units, origin at her feet's centre
  function hen(x, y, s, color, o) {
    o = o || {};
    const c = color || '#c8742c', dark = shade(c, -0.25);
    const flip = o.left ? -1 : 1;
    return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
      <path d="M-4 -2 L-4 3 M3 -2 L3 3" stroke="#d98a1f" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M-15 -14 C-22 -20 -20 -28 -12 -26 C-9 -16 -6 -14 -2 -14 Z" fill="${dark}"/>
      <ellipse cx="0" cy="-10" rx="13" ry="9.5" fill="${c}"/>
      <path d="M-6 -11 C-1 -6 5 -7 7 -11" stroke="${dark}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
      <circle cx="10" cy="-20" r="6" fill="${c}"/>
      <path d="M7 -26 q1.5 -3 3 0 q1.5 -3 3 0 q1.5 -2 2 1 l-8 1 z" fill="#d7322b"/>
      <path d="M15.5 -21 l5 1.5 l-5 1.6 z" fill="#f0a419"/>
      <path d="M13.5 -17 q1.5 3.5 -1 4" fill="#d7322b"/>
      <circle cx="11.5" cy="-21.5" r="1.3" fill="#1d1a17"/>
      ${o.heart ? '<path d="M-2 -34 c-2 -3 -6 0 -3 3 l3 3 l3 -3 c3 -3 -1 -6 -3 -3z" fill="#e0475b"/>' : ''}
    </g>`;
  }
  function rooster(x, y, s, o) {
    o = o || {};
    const flip = o.left ? -1 : 1;
    return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
      <path d="M-4 -2 L-4 4 M3 -2 L3 4" stroke="#d98a1f" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M-12 -12 C-26 -18 -26 -36 -14 -38 C-16 -30 -12 -24 -6 -18 Z" fill="#1f5c45"/>
      <path d="M-12 -14 C-22 -22 -20 -32 -12 -31 C-12 -24 -9 -20 -5 -17 Z" fill="#2c2620"/>
      <ellipse cx="0" cy="-11" rx="13" ry="10" fill="#a8431f"/>
      <path d="M2 -18 C8 -14 10 -8 6 -4" stroke="#e0a33a" stroke-width="3" fill="none"/>
      <circle cx="10" cy="-23" r="6.5" fill="#b4502a"/>
      <path d="M5 -29 q1.5 -5 3.5 -1 q1.5 -5 3.5 -1 q2 -4 3 0 q2 -2 2 2 l-12 1 z" fill="#e02a24"/>
      <path d="M16 -24 l5.5 1.5 l-5.5 1.8 z" fill="#f0a419"/>
      <path d="M13.5 -19 q2.5 5 -1.5 6.5" fill="#e02a24"/>
      <circle cx="11.5" cy="-24.5" r="1.3" fill="#1d1a17"/>
    </g>`;
  }
  function chick(x, y, s) {
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <path d="M-2 -1 L-2 2 M2 -1 L2 2" stroke="#e08a10" stroke-width="1.2" stroke-linecap="round"/>
      <ellipse cx="0" cy="-6" rx="7" ry="6" fill="#f7d33a"/>
      <circle cx="5" cy="-12" r="4" fill="#f9dc4d"/>
      <path d="M8.5 -12.5 l3 1 l-3 1 z" fill="#f08c19"/>
      <circle cx="6" cy="-13" r="0.9" fill="#1d1a17"/>
      <path d="M-5 -7 q2 2 5 0" stroke="#e3b81d" stroke-width="1" fill="none"/>
    </g>`;
  }
  function mother(x, y, s) {
    return hen(x, y, s, '#8a5a35', { heart: true }) + chick(x + 16 * s, y, s * 0.7) + chick(x - 12 * s, y + 1, s * 0.6);
  }
  function broody(x, y, s) {
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <ellipse cx="0" cy="0" rx="18" ry="6" fill="#d8b45c"/>
      <path d="M-18 -1 q4 -4 8 0 q4 -4 8 0 q4 -4 8 0 q4 -4 8 0" stroke="#b58c35" stroke-width="1.4" fill="none"/>
      <ellipse cx="-1" cy="-7" rx="14" ry="8" fill="#e9e1cf"/>
      <path d="M-14 -8 C-20 -14 -18 -20 -11 -18 Z" fill="#cfc4ad"/>
      <circle cx="11" cy="-15" r="5.5" fill="#e9e1cf"/>
      <path d="M8 -20.5 q1.5 -3 3 0 q1.5 -3 3 0 l-6 1 z" fill="#d7322b"/>
      <path d="M16 -16 l4.5 1.4 l-4.5 1.5 z" fill="#f0a419"/>
      <path d="M10 -16 l3 0" stroke="#1d1a17" stroke-width="1.2"/>
      <text x="-26" y="-12" font-size="9" fill="#7b5a17">z</text>
    </g>`;
  }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
  }

  // a flock drawn as a little crowd: up to 9 birds stand for it, the specials always shown
  function flockGroup(f, x, y, w, seed) {
    let out = '';
    const show = Math.min(f.n, f.meat ? 6 : 7);
    const young = f.age < 2;
    const cols = 4, gap = Math.min(30, (w - 20) / cols);
    let i = 0;
    for (; i < show; i++) {
      const cx = x + 14 + (i % cols) * gap + (Math.floor(i / cols) % 2) * gap / 2, cy = y + 4 + Math.floor(i / cols) * 16;
      out += young ? chick(cx, cy, 1.05) : f.meat ? hen(cx, cy, 0.6, '#f6f1e6', { left: i % 2 === 1 }) : hen(cx, cy, 0.62, hues(seed, i), { left: i % 3 === 2 });
    }
    let sx = x + w - 24;
    if (f.rooster) { out += rooster(sx, y + 6, 0.72, { left: true }); sx -= 26; }
    if (f.mother) { out += mother(sx, y + 6, 0.6); sx -= 30; }
    if (f.broody) { out += broody(sx, y + 6, 0.62); }
    return out;
  }

  // ---------- places ----------
  function coop(p, flocks, w, h, label) {
    const I = p.imp, roofC = I.roof >= 2 ? '#56708a' : I.roof ? '#8d3b2a' : '#a99b84';
    const wx = 8, ww = 120, wy = 30, wh = h - 44;
    let s = `<svg viewBox="0 0 ${w} ${h}" class="scene" role="img" aria-label="${label}">
      <rect x="0" y="0" width="${w}" height="${h}" fill="#cfe7f5"/>
      <rect x="0" y="${h - 22}" width="${w}" height="22" fill="#9cc56b"/>
      <path d="M0 ${h - 22} q40 -6 80 0 t80 0 t80 0 t80 0 t80 0 t80 0" fill="#8fb95e"/>`;
    // the house
    s += `<rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="${p.kind === 'meat' ? '#c9b48a' : '#d9a35b'}" stroke="#6b4a28" stroke-width="2"/>`;
    for (let k = 1; k < 5; k++) s += `<line x1="${wx}" y1="${wy + k * wh / 5}" x2="${wx + ww}" y2="${wy + k * wh / 5}" stroke="#b9853f" stroke-width="1"/>`;
    s += `<path d="M${wx - 8} ${wy + 2} L${wx + ww / 2} ${wy - 24} L${wx + ww + 8} ${wy + 2} Z" fill="${roofC}" stroke="#4a2f1a" stroke-width="2"/>`;
    if (I.roof >= 2) for (let k = 0; k < 6; k++) s += `<line x1="${wx + k * 22}" y1="${wy - 1}" x2="${wx + ww / 2}" y2="${wy - 22}" stroke="#9fb5c9" stroke-width="1"/>`;
    // door and lock
    const dx = wx + 44, dy = wy + wh - 34;
    s += `<rect x="${dx}" y="${dy}" width="30" height="34" fill="${I.door ? '#7a4b25' : '#3a2a1c'}" stroke="#4a2f1a" stroke-width="1.5"/>`;
    if (!I.door) s += `<text x="${dx + 15}" y="${dy + 22}" text-anchor="middle" font-size="10" fill="#e9d9b8">open</text>`;
    if (I.door >= 2) s += `<rect x="${dx + 20}" y="${dy + 14}" width="8" height="7" rx="1" fill="#d4af37" stroke="#6b5414"/><path d="M${dx + 21.5} ${dy + 14} v-3 a2.5 2.5 0 0 1 5 0 v3" stroke="#6b5414" fill="none"/>`;
    // window, heater glow, lights
    s += `<rect x="${wx + 12}" y="${wy + 10}" width="22" height="18" fill="${I.lights ? '#ffe680' : '#9bc3db'}" stroke="#6b4a28" stroke-width="1.5"/>`;
    if (I.lights) s += `<circle cx="${wx + 23}" cy="${wy + 4}" r="5" fill="#fff3a0" opacity=".9"/>`;
    if (I.heater) s += `<g transform="translate(${wx + 96} ${wy + 10})"><rect width="16" height="20" rx="3" fill="#c0392b"/><path d="M4 5 q3 3 0 6 q-3 3 0 6 M9 5 q3 3 0 6 q-3 3 0 6" stroke="#ffd2a0" fill="none" stroke-width="1.4"/></g>`;
    if (p.kind === 'meat') s += `<text x="${wx + ww / 2}" y="${wy + 26}" text-anchor="middle" font-size="11" font-weight="700" fill="#5a3d1e">MEAT</text>`;
    // ground protection
    if (I.ground) s += `<rect x="${wx - 4}" y="${h - 24}" width="${ww + 8}" height="6" fill="${I.ground >= 2 ? '#6d7d8a' : '#9aa6ae'}" opacity=".9"/><path d="M${wx - 4} ${h - 21} h${ww + 8}" stroke="#4b5862" stroke-dasharray="3 3"/>`;
    // run area with fence
    const rx = wx + ww + 10, rw = w - rx - 6;
    s += `<rect x="${rx}" y="${h - 70}" width="${rw}" height="50" fill="#a9cf78" opacity=".55"/>`;
    if (I.fence) {
      const step = I.fence >= 2 ? 10 : 18;
      for (let fx = rx; fx <= rx + rw; fx += step) s += `<line x1="${fx}" y1="${h - 74}" x2="${fx}" y2="${h - 20}" stroke="${I.fence >= 2 ? '#5e6a72' : '#a07a4a'}" stroke-width="${I.fence >= 2 ? 1.5 : 3}"/>`;
      s += `<line x1="${rx}" y1="${h - 66}" x2="${rx + rw}" y2="${h - 66}" stroke="#8a6a3a" stroke-width="2"/><line x1="${rx}" y1="${h - 40}" x2="${rx + rw}" y2="${h - 40}" stroke="#8a6a3a" stroke-width="2"/>`;
    }
    // water, feeder, traps
    let ix = wx + 4;
    if (I.water) { s += `<g transform="translate(${ix} ${h - 20})"><path d="M0 0 h14 l-2 -12 h-10 z" fill="${I.water >= 2 ? '#3d7fb8' : '#6aa7d6'}"/><ellipse cx="7" cy="-12" rx="5" ry="2" fill="#bfe1f7"/></g>`; ix += 18; }
    if (I.feeder) { s += `<g transform="translate(${ix} ${h - 20})"><rect y="-14" width="12" height="14" fill="${I.feeder >= 2 ? '#707a80' : '#b28b4e'}"/><rect x="-2" y="-2" width="16" height="3" fill="#5b4630"/></g>`; ix += 18; }
    for (let k = 0; k < I.trap; k++) s += `<g transform="translate(${wx + ww - 18 - k * 16} ${h - 21})"><rect width="13" height="6" fill="#57606a"/><path d="M1 0 l5 -5 l6 5" stroke="#2c3238" fill="none"/></g>`;
    if (I.clean) s += `<text x="${wx + ww - 10}" y="${wy + 22}" font-size="13">✨</text>`;
    // the birds in the run
    const per = Math.max(1, flocks.length);
    flocks.forEach((f, i) => { s += flockGroup(f, rx + 2, h - 56 + i * (36 / per), rw - 4, f.id); });
    return s + '</svg>';
  }
  function pasture(p, flocks, w, h) {
    const I = p.imp;
    let s = `<svg viewBox="0 0 ${w} ${h}" class="scene" role="img" aria-label="Pasture">
      <rect width="${w}" height="${h}" fill="#cfe7f5"/>
      <path d="M0 40 q60 -22 120 -6 t130 -4 t${w - 250} 6 V${h} H0 Z" fill="#a8d07a"/>
      <path d="M0 60 q80 -14 160 0 t${w - 160} 0 V${h} H0 Z" fill="#94c364"/>`;
    for (let k = 0; k < 8; k++) s += `<path d="M${20 + k * 45} ${h - 10 - (k % 3) * 22} q3 -8 6 0 M${26 + k * 45} ${h - 12 - (k % 3) * 22} q3 -6 6 0" stroke="#6f9e45" fill="none"/>`;
    if (I.fence) {
      const step = I.fence >= 2 ? 14 : 24;
      for (let fx = 4; fx < w; fx += step) s += `<line x1="${fx}" y1="${h - 16}" x2="${fx}" y2="${h - 2}" stroke="${I.fence >= 2 ? '#5e6a72' : '#a07a4a'}" stroke-width="${I.fence >= 2 ? 1.6 : 3}"/>`;
      s += `<line x1="0" y1="${h - 12}" x2="${w}" y2="${h - 12}" stroke="#8a6a3a" stroke-width="2"/>`;
    }
    if (I.grazing) s += `<g transform="translate(${w - 70} 22)"><path d="M0 18 h44 v-14 l-22 -10 l-22 10 z" fill="#e5d3a8" stroke="#6b4a28"/><circle cx="8" cy="20" r="5" fill="#3a3a3a"/><circle cx="36" cy="20" r="5" fill="#3a3a3a"/></g>`;
    if (I.water) s += `<g transform="translate(10 ${h - 22})"><path d="M0 0 h14 l-2 -12 h-10 z" fill="#6aa7d6"/></g>`;
    for (let k = 0; k < I.trap; k++) s += `<g transform="translate(${40 + k * 16} ${h - 22})"><rect width="13" height="6" fill="#57606a"/></g>`;
    if (I.clean) s += `<text x="${w - 22}" y="18" font-size="13">✨</text>`;
    const cols = Math.min(3, Math.max(1, flocks.length)), cw = (w - 10) / cols;
    flocks.forEach((f, i) => { s += flockGroup(f, 5 + (i % cols) * cw, 62 + Math.floor(i / cols) * 34, cw, f.id); });
    if (!flocks.length) s += `<text x="${w / 2}" y="${h / 2 + 10}" text-anchor="middle" font-size="13" fill="#3d5a26">Empty pasture</text>`;
    return s + '</svg>';
  }
  function brooder(b, w, h) {
    let s = `<svg viewBox="0 0 ${w} ${h}" class="scene" role="img" aria-label="Chick training brooder">
      <rect width="${w}" height="${h}" fill="#fdf1d6"/>
      <rect x="10" y="20" width="${w - 20}" height="${h - 30}" rx="10" fill="#e8c98a" stroke="#9a7438" stroke-width="2"/>
      <rect x="18" y="${h - 30}" width="${w - 36}" height="12" fill="#f1dca8"/>
      <circle cx="${w / 2}" cy="14" r="10" fill="#ffb347"/><path d="M${w / 2 - 6} 24 l-14 18 M${w / 2 + 6} 24 l14 18" stroke="#ffcf7a" stroke-width="3" opacity=".7"/>`;
    if (b) {
      const n = Math.min(b.n, 14);
      for (let i = 0; i < n; i++) s += chick(30 + (i % 7) * ((w - 60) / 7), h - 24 - Math.floor(i / 7) * 18, 1.15);
      if (b.mother) s += mother(w - 60, h - 30, 0.5);
      if (b.broody) s += broody(w - 100, h - 26, 0.55);
    } else s += `<text x="${w / 2}" y="${h / 2 + 8}" text-anchor="middle" font-size="13" fill="#7a5a28">Empty: buy chicks or hatch eggs</text>`;
    return s + '</svg>';
  }
  function incubator(n, w, h) {
    let s = `<svg viewBox="0 0 ${w} ${h}" class="scene" role="img" aria-label="Incubator"><rect width="${w}" height="${h}" fill="#eef3f6"/>
      <rect x="10" y="10" width="${w - 20}" height="${h - 20}" rx="10" fill="#d7e1e8" stroke="#6b7c88" stroke-width="2"/>
      <rect x="22" y="20" width="${w - 44}" height="${h - 40}" rx="6" fill="#fff6dc" stroke="#9aa9b4"/>`;
    const k = Math.min(n, 24);
    for (let i = 0; i < k; i++) s += `<ellipse cx="${34 + (i % 12) * ((w - 68) / 11)}" cy="${h / 2 - 8 + Math.floor(i / 12) * 18}" rx="6" ry="7.5" fill="#e9d2a8" stroke="#b89462"/>`;
    if (!n) s += `<text x="${w / 2}" y="${h / 2 + 5}" text-anchor="middle" font-size="13" fill="#5b6b76">Empty</text>`;
    return s + '</svg>';
  }

  // ---------- predators (about 60 x 50) ----------
  const PRED = {
    hawk: `<path d="M30 22 C18 8 6 6 0 10 C10 14 16 20 22 26 Z M30 22 C42 8 54 6 60 10 C50 14 44 20 38 26 Z" fill="#7a5532"/><ellipse cx="30" cy="27" rx="8" ry="11" fill="#9b6b3c"/><circle cx="30" cy="16" r="6" fill="#8a5c33"/><path d="M28 19 l2 5 l2 -5 z" fill="#f0b429"/><circle cx="28" cy="15" r="1.2" fill="#000"/><circle cx="32" cy="15" r="1.2" fill="#000"/><path d="M26 37 l-2 7 M34 37 l2 7" stroke="#e0a32e" stroke-width="2"/>`,
    owl: `<ellipse cx="30" cy="28" rx="17" ry="20" fill="#8b6d4c"/><ellipse cx="30" cy="34" rx="10" ry="12" fill="#c9ab84"/><path d="M14 12 l4 9 l6 -6 z M46 12 l-4 9 l-6 -6 z" fill="#6f5338"/><circle cx="23" cy="22" r="6.5" fill="#fff3c4"/><circle cx="37" cy="22" r="6.5" fill="#fff3c4"/><circle cx="23" cy="22" r="3.2" fill="#1b1b1b"/><circle cx="37" cy="22" r="3.2" fill="#1b1b1b"/><path d="M28 27 l2 4 l2 -4 z" fill="#e3a52b"/>`,
    snake: `<path d="M6 40 C6 30 22 30 22 38 C22 46 38 46 38 36 C38 26 52 24 54 16" stroke="#4f8a2f" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M6 40 C6 30 22 30 22 38 C22 46 38 46 38 36 C38 26 52 24 54 16" stroke="#8cc05a" stroke-width="2" fill="none" stroke-dasharray="3 5"/><ellipse cx="55" cy="14" rx="6" ry="4.5" fill="#4f8a2f"/><circle cx="57" cy="12.5" r="1.2" fill="#000"/><path d="M60 15 l5 1 m-5 -1 l5 -2" stroke="#c0392b" stroke-width="1"/>`,
    raccoon: `<ellipse cx="30" cy="34" rx="18" ry="12" fill="#7d7d7d"/><circle cx="30" cy="20" r="12" fill="#9a9a9a"/><path d="M19 10 l3 -7 l5 6 z M41 10 l-3 -7 l-5 6 z" fill="#6c6c6c"/><path d="M18 19 q12 -6 24 0 q-2 6 -12 5 q-10 1 -12 -5z" fill="#2a2a2a"/><circle cx="25" cy="19" r="2" fill="#fff"/><circle cx="35" cy="19" r="2" fill="#fff"/><ellipse cx="30" cy="27" rx="4" ry="3" fill="#e6e6e6"/><circle cx="30" cy="26" r="1.5" fill="#111"/><path d="M48 36 q10 -2 10 6" stroke="#555" stroke-width="5" fill="none" stroke-dasharray="3 3"/>`,
    possum: `<ellipse cx="28" cy="34" rx="17" ry="11" fill="#c9c3b8"/><path d="M38 20 q14 2 18 10 q-10 4 -20 -2 z" fill="#efe9df"/><circle cx="36" cy="22" r="8" fill="#e8e2d6"/><circle cx="34" cy="15" r="4" fill="#3b3b3b"/><circle cx="41" cy="22" r="1.5" fill="#111"/><circle cx="56" cy="30" r="1.8" fill="#e58f9b"/><path d="M11 38 q-10 0 -8 -10" stroke="#e5a5ad" stroke-width="2.5" fill="none"/>`,
    fox: `<path d="M8 40 q-6 -14 10 -16 l20 -2 q14 4 14 16 z" fill="#d4692a"/><path d="M4 44 q-4 -10 6 -14 q-2 8 4 14 z" fill="#f3efe6"/><path d="M36 10 l4 -9 l4 10 l8 -6 l-2 12 q2 10 -10 14 q-12 -4 -10 -12 z" fill="#e07b33"/><path d="M38 24 q4 4 8 0 l-4 6 z" fill="#f6efe2"/><circle cx="42" cy="29" r="1.6" fill="#111"/><circle cx="39" cy="17" r="1.4" fill="#111"/><circle cx="46" cy="17" r="1.4" fill="#111"/>`
  };
  function predator(type, size) {
    return `<svg viewBox="0 0 64 50" width="${size || 64}" height="${Math.round((size || 64) * 50 / 64)}" class="pred" aria-label="${type}">${PRED[type] || ''}</svg>`;
  }
  // ---------- dice, ribbons, small icons ----------
  const PIPS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
  function die(n, size) {
    const s = size || 30;
    return `<svg viewBox="0 0 30 30" width="${s}" height="${s}" class="die" aria-label="die showing ${n}"><rect x="1.5" y="1.5" width="27" height="27" rx="6" fill="#fffdf6" stroke="#5b4630" stroke-width="2"/>${(PIPS[n] || []).map(([x, y]) => `<circle cx="${8 + x * 7}" cy="${8 + y * 7}" r="2.6" fill="#3b2a1a"/>`).join('')}</svg>`;
  }
  function ribbon(place, size) {
    const c = ['#2a6fd6', '#d23a3a', '#f4f1ea'][place] || '#ccc', t = ['1st', '2nd', '3rd'][place];
    const s = size || 34;
    return `<svg viewBox="0 0 34 46" width="${s}" height="${Math.round(s * 46 / 34)}" class="ribbon" aria-label="${t} place ribbon"><path d="M10 24 l-6 20 l7 -4 l4 6 l3 -20 z M24 24 l6 20 l-7 -4 l-4 6 l-3 -20 z" fill="${c}" stroke="#555" stroke-width=".8"/><circle cx="17" cy="16" r="13" fill="${c}" stroke="#555"/><circle cx="17" cy="16" r="9" fill="#fff8" /><text x="17" y="20" text-anchor="middle" font-size="9" font-weight="700" fill="#222">${t}</text></svg>`;
  }
  function egg(size, color) {
    const s = size || 18;
    return `<svg viewBox="0 0 16 20" width="${s * 0.8}" height="${s}" class="egg" aria-hidden="true"><ellipse cx="8" cy="11" rx="6.5" ry="8" fill="${color || '#f2dfc0'}" stroke="#b89462"/></svg>`;
  }
  function logo(w) {
    return `<svg viewBox="0 0 320 168" width="${w || 320}" class="logo" role="img" aria-label="Chicken Math">
      <rect x="0" y="130" width="320" height="38" rx="10" fill="#9cc56b"/>
      ${hen(70, 150, 1.9, '#c8742c')}${rooster(250, 152, 1.9, { left: true })}${chick(150, 152, 1.6)}${chick(178, 154, 1.4)}
      <text x="160" y="40" text-anchor="middle" font-size="40" font-weight="800" fill="#7a3b12" font-family="'Trebuchet MS', 'Segoe UI', sans-serif" stroke="#fff5dc" stroke-width="6" paint-order="stroke">Chicken Math</text>
      <text x="152" y="70" text-anchor="middle" font-size="16" fill="#5a4127" font-family="'Trebuchet MS', 'Segoe UI', sans-serif">2 + 2 = 37 chickens</text>
    </svg>`;
  }
  return { hen, rooster, chick, mother, broody, coop, pasture, brooder, incubator, predator, die, ribbon, egg, logo, flockGroup };
})();
