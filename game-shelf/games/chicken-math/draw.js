/* Chicken Math: every picture is drawn here in SVG (no image files). Each function returns SVG markup.
 * Birds as themselves (breed colours, comb, markings, hearts, a bow for an old pet hen), the lot seen from above
 * with every building, bird and marker on its tile and the season on the ground, predators, dice, ribbons. */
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

  // ---------- predators (about 60 x 50) ----------
  const PRED = {
    hawk: `<path d="M30 22 C18 8 6 6 0 10 C10 14 16 20 22 26 Z M30 22 C42 8 54 6 60 10 C50 14 44 20 38 26 Z" fill="#7a5532"/><ellipse cx="30" cy="27" rx="8" ry="11" fill="#9b6b3c"/><circle cx="30" cy="16" r="6" fill="#8a5c33"/><path d="M28 19 l2 5 l2 -5 z" fill="#f0b429"/><circle cx="28" cy="15" r="1.2" fill="#000"/><circle cx="32" cy="15" r="1.2" fill="#000"/><path d="M26 37 l-2 7 M34 37 l2 7" stroke="#e0a32e" stroke-width="2"/>`,
    owl: `<ellipse cx="30" cy="28" rx="17" ry="20" fill="#8b6d4c"/><ellipse cx="30" cy="34" rx="10" ry="12" fill="#c9ab84"/><path d="M14 12 l4 9 l6 -6 z M46 12 l-4 9 l-6 -6 z" fill="#6f5338"/><circle cx="23" cy="22" r="6.5" fill="#fff3c4"/><circle cx="37" cy="22" r="6.5" fill="#fff3c4"/><circle cx="23" cy="22" r="3.2" fill="#1b1b1b"/><circle cx="37" cy="22" r="3.2" fill="#1b1b1b"/><path d="M28 27 l2 4 l2 -4 z" fill="#e3a52b"/>`,
    snake: `<path d="M6 40 C6 30 22 30 22 38 C22 46 38 46 38 36 C38 26 52 24 54 16" stroke="#4f8a2f" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M6 40 C6 30 22 30 22 38 C22 46 38 46 38 36 C38 26 52 24 54 16" stroke="#8cc05a" stroke-width="2" fill="none" stroke-dasharray="3 5"/><ellipse cx="55" cy="14" rx="6" ry="4.5" fill="#4f8a2f"/><circle cx="57" cy="12.5" r="1.2" fill="#000"/><path d="M60 15 l5 1 m-5 -1 l5 -2" stroke="#c0392b" stroke-width="1"/>`,
    raccoon: `<ellipse cx="30" cy="34" rx="18" ry="12" fill="#7d7d7d"/><circle cx="30" cy="20" r="12" fill="#9a9a9a"/><path d="M19 10 l3 -7 l5 6 z M41 10 l-3 -7 l-5 6 z" fill="#6c6c6c"/><path d="M18 19 q12 -6 24 0 q-2 6 -12 5 q-10 1 -12 -5z" fill="#2a2a2a"/><circle cx="25" cy="19" r="2" fill="#fff"/><circle cx="35" cy="19" r="2" fill="#fff"/><ellipse cx="30" cy="27" rx="4" ry="3" fill="#e6e6e6"/><circle cx="30" cy="26" r="1.5" fill="#111"/><path d="M48 36 q10 -2 10 6" stroke="#555" stroke-width="5" fill="none" stroke-dasharray="3 3"/>`,
    possum: `<ellipse cx="28" cy="34" rx="17" ry="11" fill="#c9c3b8"/><path d="M38 20 q14 2 18 10 q-10 4 -20 -2 z" fill="#efe9df"/><circle cx="36" cy="22" r="8" fill="#e8e2d6"/><circle cx="34" cy="15" r="4" fill="#3b3b3b"/><circle cx="41" cy="22" r="1.5" fill="#111"/><circle cx="56" cy="30" r="1.8" fill="#e58f9b"/><path d="M11 38 q-10 0 -8 -10" stroke="#e5a5ad" stroke-width="2.5" fill="none"/>`,
    weasel: `<path d="M6 36 q10 -10 26 -6 q12 2 18 -8" stroke="#8a5a2b" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M14 38 q10 -6 22 -4" stroke="#f1e2c4" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="52" cy="19" rx="8" ry="6" fill="#8a5a2b"/><circle cx="48" cy="13" r="2.6" fill="#6b4220"/><circle cx="54" cy="17" r="1.4" fill="#111"/><circle cx="59.5" cy="20" r="1.4" fill="#2a1a10"/><path d="M50 23 q4 2 8 0" stroke="#f1e2c4" stroke-width="2" fill="none"/><path d="M6 36 q-6 2 -6 -6" stroke="#4a2e14" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    stray: `<path d="M8 22 q-8 -8 -2 -14" stroke="#7d6248" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="8" y="20" width="34" height="16" rx="8" fill="#9c7b58"/><path d="M12 34 v12 M20 34 v12 M32 34 v12 M39 34 v12" stroke="#7d6248" stroke-width="4" stroke-linecap="round"/><ellipse cx="46" cy="18" rx="10" ry="9" fill="#9c7b58"/><path d="M40 11 l-3 -9 l8 6 z" fill="#5e4632"/><ellipse cx="55" cy="22" rx="6" ry="4.5" fill="#b8987a"/><circle cx="60" cy="21" r="2" fill="#1b1b1b"/><circle cx="47" cy="15" r="1.6" fill="#111"/><path d="M53 27 q3 2 6 0" stroke="#7a1f1f" stroke-width="1.5" fill="none"/><path d="M22 22 l2 6 l3 -4 l2 6" stroke="#5e4632" stroke-width="1.2" fill="none"/>`,
    rat: `<path d="M12 36 q-12 4 -10 -6" stroke="#d99aa2" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="28" cy="34" rx="16" ry="10" fill="#6f6a66"/><ellipse cx="44" cy="30" rx="9" ry="7" fill="#7b7672"/><circle cx="41" cy="23" r="4.5" fill="#8a8480"/><circle cx="41" cy="23" r="2.4" fill="#d99aa2"/><circle cx="48" cy="28" r="1.5" fill="#111"/><circle cx="53" cy="31" r="1.6" fill="#d99aa2"/><path d="M52 32 l7 -2 M52 33 l7 1" stroke="#555" stroke-width=".7"/><path d="M22 43 v4 M34 43 v4" stroke="#d99aa2" stroke-width="2"/>`,
    fox: `<path d="M8 40 q-6 -14 10 -16 l20 -2 q14 4 14 16 z" fill="#d4692a"/><path d="M4 44 q-4 -10 6 -14 q-2 8 4 14 z" fill="#f3efe6"/><path d="M36 10 l4 -9 l4 10 l8 -6 l-2 12 q2 10 -10 14 q-12 -4 -10 -12 z" fill="#e07b33"/><path d="M38 24 q4 4 8 0 l-4 6 z" fill="#f6efe2"/><circle cx="42" cy="29" r="1.6" fill="#111"/><circle cx="39" cy="17" r="1.4" fill="#111"/><circle cx="46" cy="17" r="1.4" fill="#111"/>`
  };
  // the farm's own animals: the barn cat and the farm dog (about 40 x 32)
  const PET = {
    cat: `<path d="M8 30 q-8 -2 -6 -12" stroke="#d98a3a" stroke-width="3.5" fill="none" stroke-linecap="round"/><ellipse cx="18" cy="26" rx="11" ry="7" fill="#e39b4a"/><circle cx="29" cy="17" r="7" fill="#e39b4a"/><path d="M23 12 l1 -7 l5 5 z M35 12 l-1 -7 l-5 5 z" fill="#c97a2a"/><circle cx="27" cy="16" r="1.2" fill="#2a5a1a"/><circle cx="31.5" cy="16" r="1.2" fill="#2a5a1a"/><path d="M28.5 19 l1 1 l1 -1" stroke="#7a3b12" stroke-width=".8" fill="none"/><path d="M14 24 l3 4 M19 22 l2 5" stroke="#c97a2a" stroke-width="1.4"/>`,
    dog: `<path d="M6 16 q-5 -6 0 -11" stroke="#3b2c22" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="6" y="14" width="22" height="11" rx="5.5" fill="#3b2c22"/><path d="M9 24 v7 M14 24 v7 M22 24 v7 M26 24 v7" stroke="#3b2c22" stroke-width="3" stroke-linecap="round"/><ellipse cx="31" cy="12" rx="7" ry="6.5" fill="#3b2c22"/><path d="M27 7 q-4 4 -2 9 l3 -4 z" fill="#1f1611"/><ellipse cx="37" cy="15" rx="4.5" ry="3.4" fill="#f1e6d6"/><circle cx="40.5" cy="14" r="1.4" fill="#111"/><circle cx="31.5" cy="10" r="1.2" fill="#fff"/><path d="M10 18 h14" stroke="#f1e6d6" stroke-width="2" opacity=".6"/><rect x="25" y="16" width="6" height="2" rx="1" fill="#c0392b"/>`
  };
  function farmAnimal(k, size) { return `<svg viewBox="0 0 44 34" width="${size || 44}" height="${Math.round((size || 44) * 34 / 44)}" class="pet" aria-label="${k}">${PET[k] || ''}</svg>`; }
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
  // an egg; color is a hex or one of the engine's egg colours (white, cream, brown, blue, olive, choc); chocolate eggs are speckled
  function egg(size, color) {
    const s = size || 18, E = typeof CM !== 'undefined' && CM.EGG_COL && CM.EGG_COL[color], fill = E ? E.c : color || '#f2dfc0';
    const dots = color === 'choc' ? '<circle cx="6" cy="8" r=".8" fill="#4a2a18"/><circle cx="10" cy="12" r=".7" fill="#4a2a18"/><circle cx="7" cy="15" r=".6" fill="#4a2a18"/>' : '';
    return `<svg viewBox="0 0 16 20" width="${s * 0.8}" height="${s}" class="egg" aria-hidden="true"><ellipse cx="8" cy="11" rx="6.5" ry="8" fill="${fill}" stroke="#b89462"/>${dots}</svg>`;
  }
  function logo(w) {
    return `<svg viewBox="0 0 320 168" width="${w || 320}" class="logo" role="img" aria-label="Chicken Math">
      <rect x="0" y="130" width="320" height="38" rx="10" fill="#9cc56b"/>
      ${hen(70, 150, 1.9, '#c8742c')}${rooster(250, 152, 1.9, { left: true })}${chick(150, 152, 1.6)}${chick(178, 154, 1.4)}
      <text x="160" y="40" text-anchor="middle" font-size="40" font-weight="800" fill="#7a3b12" font-family="'Trebuchet MS', 'Segoe UI', sans-serif" stroke="#fff5dc" stroke-width="6" paint-order="stroke">Chicken Math</text>
      <text x="152" y="70" text-anchor="middle" font-size="16" fill="#5a4127" font-family="'Trebuchet MS', 'Segoe UI', sans-serif">2 + 2 = 37 chickens</text>
    </svg>`;
  }
  // ---------- one bird, as herself: breed colours, comb, markings ----------
  const PAL = {
    red: ['#b5532a', '#c8742c', '#94401d', '#d9944e'],
    barred: ['#6f6f6f', '#585858', '#8b8580', '#46423e'],
    silkie: ['#f6f1e6', '#35302b', '#d8b27a', '#b9b2a6'],
    // crosses wear both parents: a Sex-link is red with its Barred parent's bars and a pale neck; the Silkie crosses
    // keep the Silkie's fluff in the other parent's colours; a Barnyard mix is patched in several
    sexlink: ['#a9552e', '#b9683a', '#9b4b27', '#c27c4a'],
    redsilkie: ['#c8742c', '#b5532a', '#d9944e', '#a8602f'],
    barredsilkie: ['#7c7a76', '#5f5d59', '#93908b', '#6a6661'],
    mix: ['#9b6b3d', '#6d6258', '#c49a5c', '#7d4b2e'],
    // the new breeds: a white Leghorn, a muffed Easter Egger, a dark copper Marans, a big buff Orpington; an Olive Egger
    // keeps the Easter Egger's muffs in darker colours
    leghorn: ['#fbfaf5', '#f4f1e8', '#efe9dc', '#fffdf8'],
    eeg: ['#a0703f', '#8a8580', '#c9a15a', '#6d5a48'],
    marans: ['#2b2522', '#3a2f29', '#33291f', '#463a30'],
    orpington: ['#e0ac5c', '#d99d48', '#e8b96d', '#cf9442'],
    olive: ['#5f5a3c', '#6d6650', '#7c6a46', '#4e4a3a']
  };
  const MUFFS = { eeg: 1, olive: 1 };
  const FLUFFY = { silkie: 1, redsilkie: 1, barredsilkie: 1 }, BARS = { barred: 1, sexlink: 1, barredsilkie: 1 };
  const COMB = [
    'M7 -26 q1.5 -3 3 0 q1.5 -3 3 0 q1.5 -2 2 1 l-8 1 z',          // single
    'M7 -25 q4 -4 8 0 l-8 1 z',                                   // rose
    'M8 -25 q1 -2.5 2 0 q1 -3 2 0 q1 -2.5 2 0 z'                 // pea
  ];
  // a Pekin duck: long white body, upturned tail, flat orange bill; a drake has the curl in his tail
  function duckLook(b, x, y, s, o) {
    const flip = o.left ? -1 : 1, lk = b.lk || { col: 0 }, c = ['#fbfaf4', '#f6f3e8', '#fffdf6', '#f2efe2'][lk.col % 4], dark = shade(c, -0.18);
    const curl = b.s === 'r' ? `<path d="M-15 -12 q-3 -6 1 -7 q3 0 1 3" stroke="${dark}" stroke-width="1.4" fill="none" stroke-linecap="round"/>` : '';
    const bits = `${o.heart ? '<path d="M-2 -34 c-2 -3 -6 0 -3 3 l3 3 l3 -3 c3 -3 -1 -6 -3 -3z" fill="#e0475b"/>' : ''}${o.sick ? '<text x="-4" y="-32" font-size="10" fill="#3f8f3f">~</text>' : ''}${o.bow ? '<path d="M5 -27 l-3 -2 v4 z M5 -27 l3 -2 v4 z" fill="#e0679b"/>' : ''}`;
    return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
      <ellipse cx="0" cy="-12" rx="19" ry="13" fill="transparent"/>
      <path d="M-5 -1 l-3 3 h5 z M3 -1 l-3 3 h5 z" fill="#f0a030"/>
      <path d="M-16 -10 L-20 -16 L-12 -12 Z" fill="${dark}"/>${curl}
      <ellipse cx="-1" cy="-8" rx="15" ry="8" fill="${c}" stroke="${dark}" stroke-width=".6"/>
      <path d="M-9 -9 C-3 -5 4 -6 7 -9" stroke="${dark}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
      <path d="M6 -12 C7 -16 7 -19 9 -21" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round"/>
      <circle cx="10" cy="-21" r="5.5" fill="${c}" stroke="${dark}" stroke-width=".5"/>
      <path d="M14 -22 q5 -1 8 1 q-1 2.5 -8 2 z" fill="#f09a1e" stroke="#c9761a" stroke-width=".5"/>
      <circle cx="11.5" cy="-22.5" r="1.2" fill="#1d1a17"/>${bits}</g>`;
  }
  function lookBird(b, x, y, s, o) {
    o = o || {};
    if (b.s === 'c') return chickLook(b, x, y, s);
    if (b.b === 'duck') return duckLook(b, x, y, s, o);
    const lk = b.lk || { col: 0, comb: 0, mark: 0 }, pal = PAL[b.b] || PAL.red;
    const c = pal[lk.col % pal.length], dark = shade(c, -0.28), light = shade(c, 0.55);
    const flip = o.left ? -1 : 1, silk = !!FLUFFY[b.b], roo = b.s === 'r';
    let marks = '';
    if (lk.mark === 1) marks = `<g fill="${light}" opacity=".85"><circle cx="-6" cy="-12" r="1.3"/><circle cx="-1" cy="-8" r="1.3"/><circle cx="4" cy="-12" r="1.2"/><circle cx="-8" cy="-7" r="1.1"/><circle cx="1" cy="-14" r="1.1"/></g>`;
    else if (lk.mark === 2) marks = BARS[b.b] ? `<g stroke="${light}" stroke-width="1.3" opacity=".8"><path d="M-10 -14 l18 0 M-12 -10 l22 0 M-11 -6 l20 0"/></g>` : `<g fill="none" stroke="${dark}" stroke-width="1.2"><path d="M-9 -9 q2 3 4 0 q2 3 4 0 q2 3 4 0 M-7 -13 q2 3 4 0 q2 3 4 0"/></g>`;
    if (BARS[b.b] && lk.mark !== 2) marks += `<g stroke="${b.b === 'sexlink' ? '#f1e4c8' : light}" stroke-width="1" opacity="${b.b === 'barred' ? 0.55 : 0.75}"><path d="M-9 -12 l16 0 M-10 -8 l18 0${b.b === 'barred' ? '' : ' M-8 -4 l14 0'}"/></g>`;
    if (b.b === 'sexlink') marks += `<path d="M7 -15 C10 -13 12 -9 9 -6 C6 -8 5 -11 7 -15 Z" fill="#f1e4c8" opacity=".9"/>`;      // the pale neck
    if (b.b === 'redsilkie') marks += `<g fill="${shade(c, -0.25)}" opacity=".7"><circle cx="-7" cy="-13" r="2.6"/><circle cx="-1" cy="-6" r="2.2"/></g>`;
    if (b.b === 'mix') { const p2 = PAL.mix[(lk.col + 2) % 4]; marks += `<g fill="${p2}" opacity=".95"><path d="M-11 -12 q4 -5 8 -1 q-2 5 -8 1 z"/><path d="M0 -6 q5 -3 7 1 q-4 3 -7 -1 z"/><circle cx="-4" cy="-15" r="2"/></g>`; }
    if (MUFFS[b.b]) marks += `<g fill="${b.b === 'eeg' ? '#e3c79a' : '#8a7f58'}"><circle cx="14" cy="-16" r="3.2"/><circle cx="9.5" cy="-15" r="2.6"/><path d="M12 -14 q2 4 -2 4 q-3 -1 -1 -4 z"/></g>`;   // muffs and beard
    if (b.b === 'marans') marks += `<path d="M5 -24 C10 -18 11 -12 7 -6" stroke="#c06a2a" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;                 // copper hackles
    if (b.b === 'leghorn') marks += `<ellipse cx="13" cy="-18.5" rx="1.6" ry="1.3" fill="#fff" stroke="#d8d2c4" stroke-width=".4"/>`;                                  // white earlobe
    // a Leghorn's big floppy comb; an Easter Egger's small pea comb
    const ck = MUFFS[b.b] ? 2 : lk.comb % 3, combT = b.b === 'leghorn' ? (roo ? 'translate(-3 -4) scale(1.4)' : 'translate(-2 -2) scale(1.3) rotate(-8 11 -25)') : roo ? 'translate(-1 -1) scale(1.15)' : '';
    const comb = `<path d="${COMB[ck]}" fill="#d7322b" transform="${combT}"/>`;
    const tail = roo ? `<path d="M-12 -12 C-26 -18 -26 -36 -14 -38 C-16 -30 -12 -24 -6 -18 Z" fill="${shade(c, -0.45)}"/><path d="M-12 -14 C-22 -22 -20 -32 -12 -31 C-12 -24 -9 -20 -5 -17 Z" fill="${b.b === 'red' ? '#1f5c45' : dark}"/>`
      : `<path d="M-15 -14 C-22 -20 -20 -28 -12 -26 C-9 -16 -6 -14 -2 -14 Z" fill="${dark}"/>`;
    const big = b.b === 'orpington';   // a big, round, soft bird
    const body = silk ? `<ellipse cx="0" cy="-11" rx="14" ry="11" fill="${c}"/><circle cx="10" cy="-21" r="7.5" fill="${c}"/><circle cx="8" cy="-26" r="4.5" fill="${light}" opacity=".7"/>`
      : big ? `<ellipse cx="-1" cy="-11" rx="16" ry="12.5" fill="${c}"/><path d="M-8 -12 C-2 -6 6 -7 8 -12" stroke="${dark}" stroke-width="1.4" fill="none" stroke-linecap="round"/><circle cx="10" cy="-21" r="6.5" fill="${c}"/>`
      : `<ellipse cx="0" cy="-10" rx="13" ry="${roo ? 10 : 9.5}" fill="${c}"/><path d="M-6 -11 C-1 -6 5 -7 7 -11" stroke="${dark}" stroke-width="1.4" fill="none" stroke-linecap="round"/><circle cx="10" cy="-20" r="6" fill="${c}"/>`;
    const neck = roo && !silk ? `<path d="M2 -18 C8 -14 10 -8 6 -4" stroke="#e0a33a" stroke-width="3" fill="none"/>` : '';
    const bits = `${o.heart ? '<path d="M-2 -36 c-2 -3 -6 0 -3 3 l3 3 l3 -3 c3 -3 -1 -6 -3 -3z" fill="#e0475b"/>' : ''}${o.sick ? '<text x="-4" y="-34" font-size="10" fill="#3f8f3f">~</text>' : ''}${o.rosette ? '<circle cx="-3" cy="-9" r="3.2" fill="#2a6fd6" stroke="#fff" stroke-width=".8"/>' : ''}${o.bow ? '<path d="M5 -28 l-3 -2 v4 z M5 -28 l3 -2 v4 z" fill="#e0679b"/>' : ''}`;
    const legs = b.b === 'marans' ? `<path d="M-4 -2 L-4 3 M3 -2 L3 3" stroke="#8b8378" stroke-width="1.8" stroke-linecap="round"/><path d="M-6 0 l2 -1 M1 0 l2 -1 M-6 2 l2 -1 M1 2 l2 -1" stroke="${dark}" stroke-width="1"/>`   // feathered legs
      : `<path d="M-4 -2 L-4 3 M3 -2 L3 3" stroke="${b.b === 'leghorn' ? '#f0c419' : '#d98a1f'}" stroke-width="1.6" stroke-linecap="round"/>`;
    return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
      ${legs}
      ${tail}${body}${neck}${marks}${comb}
      <path d="M15.5 -21 l5 1.5 l-5 1.6 z" fill="#f0a419"/><path d="M13.5 -17 q1.5 3.5 -1 4" fill="#d7322b"/>
      <circle cx="11.5" cy="-21.5" r="1.3" fill="#1d1a17"/>${bits}</g>`;
  }
  function chickLook(b, x, y, s) {
    if (b.b === 'duck') return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 -1 l-2 2 h3 z M2 -1 l-2 2 h3 z" fill="#f0a030"/>
      <ellipse cx="-1" cy="-5" rx="8" ry="5.5" fill="#f9e27a"/><path d="M-9 -6 l-3 -3 l4 1 z" fill="#efcf5a"/><circle cx="5" cy="-11" r="4" fill="#fbe88c"/>
      <path d="M8 -12 q3 -.5 5 .8 q-1 1.6 -5 1.2 z" fill="#f09a1e"/><circle cx="6" cy="-12" r=".9" fill="#1d1a17"/></g>`;   // a duckling: yellow, with a flat bill
    const CH = { silkie: ['#f3ecd9', '#3a332d', '#d9b67e', '#c9c2b6'], barred: ['#4a4440', '#5c5650', '#f7d33a', '#3f3a36'], sexlink: ['#d9a35a', '#e0b066', '#cf9450', '#e6bd78'],
      redsilkie: ['#e8b56c', '#d99d58', '#f0c98a', '#cf8f4c'], barredsilkie: ['#8e8a84', '#a19d96', '#7a7670', '#b3ada4'], mix: ['#c9a46a', '#8f8378', '#e0c07a', '#9c7650'],
      leghorn: ['#fbf3b0', '#fff5c2', '#f6eca0', '#fdf6c8'], eeg: ['#a5774a', '#8c6a4c', '#b98e5c', '#7a6048'], marans: ['#3a3330', '#4a403a', '#2f2a27', '#554a42'],
      orpington: ['#f2cf7a', '#eec36a', '#f5d78c', '#e8bb60'], olive: ['#6f6a4c', '#7c7560', '#5e5a40', '#868062'] };
    const lk = b.lk || { col: 0 }, cols = CH[b.b] || ['#f7d33a', '#f2c24a', '#e8b04a', '#f9dc4d'];
    // a Sex-link shows its sex at hatch: pullets red-buff, cockerels pale yellow
    const c = b.b === 'sexlink' && b.sx ? (b.sx === 'h' ? '#c97a3a' : '#f3e2a0') : cols[lk.col % 4];
    const extra = b.b === 'eeg' || b.b === 'olive' ? `<path d="M-6 -9 q6 -4 12 0 M-6 -6 q6 -4 12 0" stroke="#4a3626" stroke-width="1.2" fill="none" opacity=".7"/>`   // chipmunk stripes
      : b.b === 'marans' ? `<circle cx="-2" cy="-7" r="2.5" fill="#f2e6c8" opacity=".55"/>`                                                          // a pale belly patch
      : b.b === 'orpington' ? `<ellipse cx="0" cy="-6" rx="8" ry="6.6" fill="none" stroke="${shade(c, -0.15)}" stroke-width="1"/>`                   // round and fluffy
      : b.b === 'mix' || b.b === 'sexlink' ? `<path d="M-4 -9 q3 -3 6 0 q-3 3 -6 0 z" fill="${b.b === 'mix' ? cols[(lk.col + 1) % 4] : '#4a4440'}" opacity=".6"/>` : FLUFFY[b.b] ? `<circle cx="4" cy="-15" r="2.6" fill="${shade(c, 0.3)}"/>` : '';
    return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-2 -1 L-2 2 M2 -1 L2 2" stroke="#e08a10" stroke-width="1.2" stroke-linecap="round"/>
      <ellipse cx="0" cy="-6" rx="7" ry="6" fill="${c}"/>${extra}<circle cx="5" cy="-12" r="4" fill="${shade(c, 0.12)}"/><path d="M8.5 -12.5 l3 1 l-3 1 z" fill="#f08c19"/><circle cx="6" cy="-13" r="0.9" fill="#1d1a17"/></g>`;
  }
  function nest(x, y, s) { return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="18" ry="6" fill="#d8b45c"/><path d="M-18 -1 q4 -4 8 0 q4 -4 8 0 q4 -4 8 0 q4 -4 8 0" stroke="#b58c35" stroke-width="1.4" fill="none"/></g>`; }
  // a portrait for the bird card
  function portrait(b, size) {
    const s = size || 120;
    const bg = b.s === 'c' ? '#fdf1d6' : '#e9f4dc';
    // a chick whose sex we know (chick school, or a Sex-link's colour) wears a little sign in the corner
    const sexed = b.s === 'c' && b.sx ? `<circle cx="24" cy="-40" r="7" fill="#fff" stroke="#8a6a3a"/><text x="24" y="-36.5" text-anchor="middle" font-size="10" font-weight="800" fill="${b.sx === 'h' ? '#b0386a' : '#2f6fa8'}">${b.sx === 'h' ? '♀' : '♂'}</text>` : '';
    return `<svg viewBox="-34 -50 68 58" width="${s}" height="${Math.round(s * 58 / 68)}" class="portrait" aria-hidden="true"><rect x="-34" y="-50" width="68" height="58" rx="10" fill="${bg}"/><ellipse cx="0" cy="3" rx="22" ry="4" fill="#00000018"/>${b.br ? nest(0, 2, 1.1) : ''}${lookBird(b, 0, b.br ? -1 : 2, b.s === 'c' ? 2.4 : b.a < 2 ? 0.95 : 1.25, { bow: b.pet })}${sexed}</svg>`;
  }

  // the picture on top of a market tab: the birds in stock in it, at home in a little scene.
  // kind: hens | roosters | chicks | ducks; list: [{ b, s }] of what to draw (up to 6), in stock order.
  function marketScene(kind, list, w) {
    list = kind === 'ducks' ? list.filter(x => x.s !== 'c').slice(0, 3).concat(list.filter(x => x.s === 'c').slice(0, 3)) : list.slice(0, kind === 'chicks' ? 6 : 4);
    const W = 300, H = 92, n = list.length;
    const sky = `<rect width="${W}" height="${H}" rx="12" fill="#dff0f8"/>`;
    let bg = '', fg = '';
    const look = (x, i) => x.lk ? x : ({ b: x.b, s: x.s, lk: { col: i % 2, comb: x.s === 'r' ? 0 : 1, mark: 0 } });
    const hv = (x, g) => x.hv ? `<g class="hvb" data-hv="${escA(x.hv)}">${g}</g>` : g;
    if (kind === 'chicks') {
      // a heat lamp over a bed of straw
      bg = `<rect y="52" width="${W}" height="40" fill="#f3e2b3"/><path d="M0 56 q20 -5 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" stroke="#d8b45c" stroke-width="2" fill="none"/>
        <path d="M150 0 v14" stroke="#6b5b4a" stroke-width="2"/><path d="M136 26 q14 -16 28 0 z" fill="#c0612b"/><ellipse cx="150" cy="27" rx="9" ry="3" fill="#ffd36b"/><ellipse cx="150" cy="62" rx="70" ry="9" fill="#fff1b8" opacity=".7"/>`;
      list.forEach((x, i) => { const cx = W / 2 + (i - (n - 1) / 2) * 42; fg += hv(x, chickLook(look(x, i), cx, 78 - (i % 2) * 6, 2.1)); });
    } else if (kind === 'ducks') {
      // a pond, the grown ducks on the water and the ducklings on the bank
      bg = `<rect y="58" width="${W}" height="34" fill="#9ccc6a"/><ellipse cx="160" cy="70" rx="120" ry="18" fill="#6fb4d9"/><ellipse cx="160" cy="66" rx="100" ry="8" fill="#9fd3ec" opacity=".6"/>
        <path d="M30 64 q4 -18 8 0 M40 64 q3 -14 6 0 M270 66 q4 -16 8 0" stroke="#4f8a2f" stroke-width="3" fill="none"/>`;
      const big = list.filter(x => x.s !== 'c'), small = list.filter(x => x.s === 'c');
      big.forEach((x, i) => { fg += hv(x, duckLook(look(x, i), 110 + i * 52, 72, 1.25, { left: i % 2 === 1 })); });
      small.forEach((x, i) => { fg += hv(x, chickLook(look(x, i), 36 + i * 22, 86, 1.5)); });
    } else {
      // grass, a fence, and the coop behind: hens scratching, or roosters with one up on the post
      bg = `<rect y="56" width="${W}" height="36" fill="#a9cf78"/><g stroke="#a7815a" stroke-width="3"><path d="M0 50 h${W} M0 40 h${W}"/></g>
        <g fill="#c79a6a">${[10, 70, 130, 190, 250, 290].map(x => `<rect x="${x}" y="30" width="6" height="28" rx="1"/>`).join('')}</g>
        <path d="M222 22 l28 -16 l28 16 z" fill="#8e3420"/><rect x="226" y="22" width="48" height="30" fill="#b5452b"/><rect x="244" y="34" width="12" height="18" rx="2" fill="#5a2a18"/>`;
      // a rooster crows from a stump
      if (kind === 'roosters' && n) fg += `<rect x="122" y="54" width="24" height="26" rx="3" fill="#8a6a3a"/><ellipse cx="134" cy="54" rx="12" ry="3.5" fill="#b58c5a"/>`;
      const at = kind === 'roosters' ? [[134, 54], [50, 86], [205, 86], [262, 88]] : [[40, 84], [92, 86], [144, 84], [196, 86]];
      list.forEach((x, i) => { fg += hv(x, lookBird(look(x, i), at[i][0], at[i][1], kind === 'roosters' && !i ? 1.1 : 1.35, { left: i % 2 === 1 })); });
    }
    const breeds = [...new Set(list.map(x => x.b))].join(' ');
    return `<svg viewBox="0 0 ${W} ${H}" width="${w || W}" height="${Math.round((w || W) * H / W)}" class="bscene" style="overflow:hidden" role="img" aria-label="${escA(kind)}" data-breeds="${escA(breeds)}">${sky}${bg}${fg}</svg>`;
  }

  // ---------- the lot ----------
  const TS = 64, FIELD = 58, ROAD = 42, SIDE = 26;   // SIDE: the west woods and the east hedge strips
  const SEASON_GROUND = ['#a9cf78', '#8fc35a', '#b8b464', '#eef2f4'];
  const HOME_COL = ['#c0612b', '#2f7fb8', '#8b5bb5', '#2f9a6a', '#c79a1d', '#c23e6a', '#5b6f8a', '#8a6a3a'];
  const homeColor = L => HOME_COL[('ABCDEFGHIJKLMNOP'.indexOf(L) + 16) % HOME_COL.length];
  // the graveyard: a strip beyond the field, under an old apple tree, that appears with the first bird we lose.
  // Up to 14 headstones a row, up to 3 rows; past that the oldest share one stone ("+N") and all are in the list.
  const escA = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const GY_ROW = 14, GY_ROWS = 3, GY_PITCH = 22, GY_X = 72;
  const gyRows = F => { const n = (F.graves || []).length; return n ? Math.min(GY_ROWS, Math.ceil(n / GY_ROW)) : 0; };
  const gyH = F => gyRows(F) ? 38 + gyRows(F) * 24 : 0;
  function lotSize(F) { return { w: SIDE * 2 + TS * 6, h: FIELD + TS * F.H + ROAD + gyH(F) }; }
  // one headstone; the newest has fresh flowers
  function headstone(g, x, y, fresh) {
    const ini = String(g.nm || '?').charAt(0).toUpperCase();
    return `<path d="M${x - 7} ${y} v-13 a7 7 0 0 1 14 0 v13 z" fill="${fresh ? '#e2ddd3' : '#cfc8bb'}" stroke="#7d7466" stroke-width="1"/>
      <text x="${x}" y="${y - 5}" text-anchor="middle" font-size="8.5" font-weight="800" fill="#6d6457" font-family="Georgia, serif">${escA(ini)}</text>
      <rect x="${x - 9}" y="${y - 1}" width="18" height="3" rx="1.5" fill="#8a7f6c" opacity=".5"/>
      ${fresh ? `<circle cx="${x - 5}" cy="${y + 1}" r="2" fill="#e0679b"/><circle cx="${x - 2}" cy="${y + 2}" r="1.8" fill="#f2c94c"/><circle cx="${x + 5}" cy="${y + 1}" r="2" fill="#e0679b"/>` : `<circle cx="${x + 5}" cy="${y + 1}" r="1.6" fill="${g.s === 'r' ? '#d9782b' : '#e0679b'}" opacity=".8"/>`}`;
  }
  function graveyard(F, o, w, season) {
    const graves = F.graves || [], H = gyH(F); if (!H) return '';
    const snow = season === 3;
    let s = `<g class="graveyard"><rect x="0" y="0" width="${w}" height="${H}" fill="${snow ? '#e9eef0' : ['#9cc06a', '#93b95a', '#b9b56a'][season]}"/>`;
    // the old apple tree (blossom in spring, apples in autumn, bare in winter), with the way into the list of graves
    const tx = 32, ty = H - 6;
    s += `<g ${o.mini ? '' : 'data-a="graveyard" role="button" aria-label="The old apple tree: everyone we lost"'}><rect x="0" y="0" width="${GY_X - 8}" height="${H}" fill="transparent"/>
      <path d="M${tx - 3} ${ty} q2 -14 0 -26 h6 q-2 12 0 26 z" fill="#7a5636"/>`;
    if (!snow) s += `<circle cx="${tx - 12}" cy="${ty - 30}" r="12" fill="${season === 2 ? '#c99a3a' : '#5e9a35'}"/><circle cx="${tx + 11}" cy="${ty - 31}" r="13" fill="${season === 2 ? '#d58a2e' : '#6aa83c'}"/><circle cx="${tx}" cy="${ty - 41}" r="13" fill="${season === 2 ? '#c99a3a' : '#5e9a35'}"/>`;
    else s += `<path d="M${tx} ${ty - 24} l-12 -12 M${tx} ${ty - 24} l12 -14 M${tx} ${ty - 26} v-14" stroke="#7a5636" stroke-width="2.5" stroke-linecap="round"/><path d="M${tx - 14} ${ty - 37} l4 1 M${tx + 10} ${ty - 39} l4 0" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`;
    if (season === 0) for (const [dx, dy] of [[-14, -34], [-6, -44], [6, -36], [14, -28], [2, -50], [-18, -26]]) s += `<circle cx="${tx + dx}" cy="${ty + dy}" r="2" fill="#f7c6d9"/>`;
    if (season === 1 || season === 2) for (const [dx, dy] of [[-10, -28], [9, -38], [16, -26]]) s += `<circle cx="${tx + dx}" cy="${ty + dy}" r="2.4" fill="#c0392b"/>`;
    s += `</g>`;
    // a low picket fence round the plot
    const fx0 = GY_X - 12, fx1 = w - 4;
    s += `<g stroke="#a89a80" stroke-width="1.5"><path d="M${fx0} ${H - 9} H${fx1} M${fx0} ${H - 4} H${fx1}"/></g>`;
    for (let x = fx0; x <= fx1; x += 12) s += `<path d="M${x - 2} ${H - 1} v-11 l2 -3 l2 3 v11 z" fill="${snow ? '#fbfbf8' : '#f3eee2'}" stroke="#a89a80" stroke-width=".8"/>`;
    if (!o.mini) s += `<text x="${w - 8}" y="12" text-anchor="end" font-size="10" font-weight="700" fill="#4d5a35" opacity=".75">IN MEMORY</text>`;
    // the stones, oldest first; when there are more than fit, the oldest share the first stone
    const room = GY_ROW * gyRows(F), extra = Math.max(0, graves.length - room), shown = extra ? room - 1 : graves.length;
    const list = graves.map((g, i) => ({ g, i })).slice(graves.length - shown);
    const slots = (extra ? [null] : []).concat(list);
    slots.forEach((it, j) => {
      const r = Math.floor(j / GY_ROW), c = j % GY_ROW, x = GY_X + c * GY_PITCH + (r % 2) * 6, y = 34 + r * 24;
      if (!it) { s += `<g ${o.mini ? '' : 'data-a="graveyard" role="button" aria-label="Everyone we lost"'}><rect x="${x - 10}" y="${y - 22}" width="20" height="26" fill="transparent"/><path d="M${x - 7} ${y} v-13 a7 7 0 0 1 14 0 v13 z" fill="#cfc8bb" stroke="#7d7466"/><text x="${x}" y="${y - 4}" text-anchor="middle" font-size="7.5" font-weight="800" fill="#6d6457">+${extra + 1}</text></g>`; return; }
      const fresh = it.i === graves.length - 1;
      s += `<g class="stone" ${o.mini ? '' : `data-a="grave" data-i="${it.i}" data-id="${it.g.id}" role="button" tabindex="0" aria-label="${escA(it.g.nm)}'s headstone"`}><rect x="${x - 10}" y="${y - 22}" width="20" height="26" fill="transparent"/>${headstone(it.g, x, y, fresh)}</g>`;
    });
    return s + `</g>`;
  }
  function tileXY(F, k) { const [r, c] = k.split(',').map(Number); return { x: SIDE + c * TS, y: FIELD + (F.H - 1 - r) * TS }; }
  function hashN(n) { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  function ground(x, y, season, k) {
    const h = hashN(k), g = SEASON_GROUND[season];
    let s = `<rect x="${x}" y="${y}" width="${TS}" height="${TS}" fill="${g}"/>`;
    if (season === 0 && h < 0.22) s += `<ellipse cx="${x + 18 + h * 60}" cy="${y + 40 - h * 20}" rx="10" ry="4.5" fill="#8a6a42" opacity=".55"/>`;
    if (season === 1) s += `<path d="M${x + 12 + h * 30} ${y + 50} q3 -8 6 0 M${x + 40 - h * 20} ${y + 22} q3 -7 6 0" stroke="#5e9a35" fill="none"/>${h < 0.3 ? `<circle cx="${x + 46}" cy="${y + 46}" r="2.4" fill="#f6e25c"/>` : ''}`;
    if (season === 2) s += `<g fill="#d9782b" opacity=".8"><ellipse cx="${x + 14 + h * 30}" cy="${y + 18}" rx="3" ry="1.8"/><ellipse cx="${x + 44}" cy="${y + 40 + h * 10}" rx="3" ry="1.8" fill="#b8462a"/><ellipse cx="${x + 24}" cy="${y + 52}" rx="2.6" ry="1.6" fill="#e3a33a"/></g>`;
    if (season === 3) s += `<path d="M${x + 10 + h * 20} ${y + 48} q3 -5 6 0" stroke="#a9b6bd" fill="none"/><circle cx="${x + 40}" cy="${y + 20 + h * 20}" r="1.5" fill="#fff"/>`;
    return s;
  }
  function building(F, k, T, season, x, y) {
    const snow = season === 3;
    let s = '';
    if (T.k === 'coop' && T.tr) {
      // the chicken tractor: a light A-frame pen on wheels, on fresh grass
      const col = homeColor(T.L), fresh = CM.freshGrass && CM.freshGrass(F, k, curT);
      s += `<g data-tractor="${k}"><rect x="${x + 3}" y="${y + 3}" width="58" height="58" fill="${snow ? '#eef2f4' : '#9ccf63'}" opacity="${fresh ? 0.9 : 0.35}"/>
        <path d="M${x + 6} ${y + 54} L${x + 22} ${y + 14} L${x + 42} ${y + 14} L${x + 58} ${y + 54} Z" fill="#f3e2b8" fill-opacity=".35" stroke="#8a6a3a" stroke-width="2.4"/>
        <path d="M${x + 22} ${y + 14} L${x + 42} ${y + 14} L${x + 44} ${y + 30} L${x + 20} ${y + 30} Z" fill="${snow ? '#f4f7f9' : '#c0763a'}" stroke="#6b4a28" stroke-width="1.5"/>
        <g stroke="#a89a80" stroke-width=".8" opacity=".9"><path d="M${x + 12} ${y + 40} h40 M${x + 9} ${y + 47} h46 M${x + 26} ${y + 30} v24 M${x + 38} ${y + 30} v24"/></g>
        <circle cx="${x + 8}" cy="${y + 56}" r="4.5" fill="#5a4632" stroke="#2f241a" stroke-width="1.2"/><circle cx="${x + 56}" cy="${y + 56}" r="4.5" fill="#5a4632" stroke="#2f241a" stroke-width="1.2"/>
        <path d="M${x + 58} ${y + 50} l5 -6" stroke="#8a6a3a" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="${x + 50}" cy="${y + 10}" r="8" fill="${col}" stroke="#fff" stroke-width="1.5"/><text x="${x + 50}" y="${y + 14}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${T.L}</text></g>`;
    } else if (T.k === 'coop' && T.pen) {
      // a brood pen: a low hutch in a little fenced yard, a nest at its door
      const col = homeColor(T.L);
      s += `<g data-pen="${k}"><rect x="${x + 4}" y="${y + 8}" width="56" height="52" rx="4" fill="${snow ? '#eef2f4' : '#e8d49a'}" stroke="#a88650" stroke-width="2.4" stroke-dasharray="7 3"/>
        <rect x="${x + 9}" y="${y + 16}" width="28" height="18" rx="2" fill="#e0b56c" stroke="#6b4a28" stroke-width="1.6"/><path d="M${x + 6} ${y + 17} L${x + 23} ${y + 5} L${x + 40} ${y + 17} Z" fill="${snow ? '#f4f7f9' : '#5b8c8a'}" stroke="#36524f" stroke-width="1.6"/><path d="M${x + 18} ${y + 34} v-8 a5 5 0 0 1 10 0 v8 z" fill="${T.lock ? '#7a4b25' : '#3a2a1c'}"/>
        <circle cx="${x + 50}" cy="${y + 16}" r="8" fill="${col}" stroke="#fff" stroke-width="1.5"/><text x="${x + 50}" y="${y + 20}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${T.L}</text></g>`;
    } else if (T.k === 'coop') {
      const col = homeColor(T.L);
      s += `<rect x="${x + 6}" y="${y + 18}" width="52" height="40" rx="3" fill="#d9a35b" stroke="#6b4a28" stroke-width="2"/>
        <path d="M${x + 2} ${y + 20} L${x + 32} ${y + 3} L${x + 62} ${y + 20} Z" fill="${snow ? '#f4f7f9' : '#8d3b2a'}" stroke="#4a2f1a" stroke-width="2"/>
        <rect x="${x + 25}" y="${y + 36}" width="14" height="22" fill="${T.lock ? '#7a4b25' : '#3a2a1c'}" stroke="#4a2f1a"/>
        <rect x="${x + 10}" y="${y + 26}" width="10" height="8" fill="#9bc3db" stroke="#6b4a28"/>`;
      if (T.lock) s += `<rect x="${x + 33}" y="${y + 44}" width="6" height="5" rx="1" fill="#d4af37" stroke="#6b5414"/><path d="M${x + 34} ${y + 44} v-2 a2 2 0 0 1 4 0 v2" stroke="#6b5414" fill="none"/>`;
      s += `<circle cx="${x + 50}" cy="${y + 28}" r="8" fill="${col}" stroke="#fff" stroke-width="1.5"/><text x="${x + 50}" y="${y + 32}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${T.L}</text>`;
      // how clean it is: grime on the walls and old straw out the door when dirty, a shine when spotless
      const cl = CM.cleanOf ? CM.cleanOf(F, k) : null;
      if (cl && cl.lvl < CM.CLEAN.clean) {
        const d = cl.dirty ? 0.85 : 0.4;
        s += `<g class="grimy" opacity="${d}"><path d="M${x + 7} ${y + 57} q6 -7 12 -2 q5 -6 9 1 M${x + 40} ${y + 57} q5 -6 10 -1 q4 -4 7 1" stroke="#6b5226" stroke-width="3" fill="#7d6230"/><ellipse cx="${x + 14}" cy="${y + 46}" rx="4" ry="3" fill="#6b5226" opacity=".7"/><ellipse cx="${x + 50}" cy="${y + 50}" rx="3.5" ry="2.5" fill="#6b5226" opacity=".7"/>`
          + (cl.dirty ? `<path d="M${x + 24} ${y + 59} l-4 4 M${x + 30} ${y + 59} l1 5 M${x + 36} ${y + 59} l4 4" stroke="#9a8040" stroke-width="2"/>` : '') + '</g>';
      } else if (cl && cl.lvl >= CM.CLEAN.max) s += `<g class="shine" fill="#fff" opacity=".9"><path d="M${x + 16} ${y + 21} l1.2 3 l3 1.2 l-3 1.2 l-1.2 3 l-1.2 -3 l-3 -1.2 l3 -1.2z"/><path d="M${x + 44} ${y + 42} l1 2.4 l2.4 1 l-2.4 1 l-1 2.4 l-1 -2.4 l-2.4 -1 l2.4 -1z"/></g>`;
      for (let i = 0; i < Math.min(T.rb || 0, 4); i++) s += `<g transform="translate(${x + 8 + i * 7} ${y + 6})"><path d="M0 4 l-2 6 l2 -1 l1 2 l1 -7z" fill="#2a6fd6"/><circle cx="1" cy="3" r="3" fill="#2a6fd6" stroke="#fff" stroke-width=".7"/></g>`;
    } else if (T.k === 'run') {
      const col = homeColor((F.lot[T.own] || {}).L || 'A');
      s += `<rect x="${x + 1}" y="${y + 1}" width="${TS - 2}" height="${TS - 2}" fill="${snow ? '#e4e9e2' : season === 2 ? '#c4b071' : '#b9cf86'}"/><rect x="${x + 1}" y="${y + 1}" width="${TS - 2}" height="${TS - 2}" fill="${col}" opacity=".10"/>`;
      // wire on the edges that do not meet the same home
      const [r, c] = k.split(',').map(Number);
      const same = n => { const t = F.lot[n]; return t && ((t.k === 'run' && t.own === T.own) || n === T.own); };
      const edges = [[`${r + 1},${c}`, `M${x} ${y + 1} h${TS}`], [`${r - 1},${c}`, `M${x} ${y + TS - 1} h${TS}`], [`${r},${c - 1}`, `M${x + 1} ${y} v${TS}`], [`${r},${c + 1}`, `M${x + TS - 1} ${y} v${TS}`]];
      for (const [n, d] of edges) if (!same(n)) s += `<path d="${d}" stroke="#8a6a3a" stroke-width="3"/><path d="${d}" stroke="#d9cdb0" stroke-width="1" stroke-dasharray="2 3"/>`;
      if (T.net) s += `<g stroke="#5b6670" stroke-width=".7" opacity=".55"><path d="M${x} ${y} l${TS} ${TS} M${x + 16} ${y} l${TS - 16} ${TS - 16} M${x + 32} ${y} l32 32 M${x} ${y + 16} l48 48 M${x} ${y + 32} l32 32 M${x + TS} ${y} l${-TS} ${TS} M${x + 48} ${y} l-48 48 M${x + 32} ${y} l-32 32 M${x + TS} ${y + 16} l-48 48 M${x + TS} ${y + 32} l-32 32"/></g>`;
    } else if (T.k === 'brooder') {
      s += `<rect x="${x + 6}" y="${y + 14}" width="52" height="42" rx="8" fill="#e8c98a" stroke="#9a7438" stroke-width="2"/><rect x="${x + 11}" y="${y + 40}" width="42" height="11" fill="#f1dca8"/>
        <circle cx="${x + 32}" cy="${y + 12}" r="6" fill="#ffb347"/><path d="M${x + 28} ${y + 17} l-8 12 M${x + 36} ${y + 17} l8 12" stroke="#ffcf7a" stroke-width="3" opacity=".7"/>`;
      if (T.lock) s += `<rect x="${x + 50}" y="${y + 18}" width="6" height="5" rx="1" fill="#d4af37" stroke="#6b5414"/>`;
    } else if (T.k === 'incubator') {
      s += `<rect x="${x + 8}" y="${y + 14}" width="48" height="38" rx="8" fill="#d7e1e8" stroke="#6b7c88" stroke-width="2"/><rect x="${x + 14}" y="${y + 20}" width="36" height="26" rx="4" fill="#fff6dc" stroke="#9aa9b4"/>`;
      for (let i = 0; i < Math.min(T.inc || 0, 10); i++) s += `<ellipse cx="${x + 19 + (i % 5) * 6.5}" cy="${y + 28 + Math.floor(i / 5) * 10}" rx="2.8" ry="3.5" fill="#e9d2a8" stroke="#b89462" stroke-width=".7"/>`;
    } else if (T.k === 'shed') {
      s += `<rect x="${x + 6}" y="${y + 18}" width="52" height="40" fill="#b88a56" stroke="#5d4026" stroke-width="2"/><path d="M${x + 3} ${y + 20} L${x + 61} ${y + 12} L${x + 61} ${y + 20} Z" fill="${snow ? '#f4f7f9' : '#7d6a55'}" stroke="#4a3520" stroke-width="1.5"/>`;
      const bags = Math.min(F.feed, 8);
      for (let i = 0; i < bags; i++) s += `<rect x="${x + 10 + (i % 4) * 11}" y="${y + 44 - Math.floor(i / 4) * 12}" width="9" height="11" rx="2" fill="#efe2bf" stroke="#9a8455"/>`;
      if (T.lock) s += `<rect x="${x + 50}" y="${y + 34}" width="6" height="5" rx="1" fill="#d4af37" stroke="#6b5414"/>`;
    } else if (T.k === 'garden') {
      s += `<rect x="${x + 4}" y="${y + 4}" width="56" height="56" rx="4" fill="${snow ? '#dfe6ea' : '#7a5636'}"/>`;
      if (!snow) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s += `<circle cx="${x + 14 + i * 18}" cy="${y + 14 + j * 18}" r="${season === 2 ? 4 : 6}" fill="${season === 2 ? '#d9782b' : '#4f9a3a'}"/>`;
    } else if (T.k === 'fence') {
      // a broken fence: the rails hang down and two pickets lie in the grass
      if (T.dm) {
        s += `<g stroke="#8a6a3a" stroke-width="3"><path d="M${x} ${y + 26} h${TS * 0.38} l6 10 M${x + TS} ${y + 26} h${-TS * 0.32} M${x} ${y + 40} h${TS * 0.3} M${x + TS} ${y + 40} h${-TS * 0.3}"/></g>`;
        for (const i of [0, 1, 4]) s += `<path d="M${x + 6 + i * 13} ${y + 46} v-28 l3 -4 l3 4 v28 z" fill="${snow ? '#f4f1ea' : '#e9dcbf'}" stroke="#8a6a3a"/>`;
        s += `<path d="M${x + 28} ${y + 54} l-4 -26 l3 -3 l3 4 l4 25 z" transform="rotate(-62 ${x + 30} ${y + 50})" fill="#d9c9a4" stroke="#8a6a3a"/><path d="M${x + 38} ${y + 58} l14 -6" stroke="#8a6a3a" stroke-width="5" stroke-linecap="round" opacity=".8"/>`;
      } else {
        s += `<g stroke="#8a6a3a" stroke-width="3"><path d="M${x} ${y + 26} h${TS} M${x} ${y + 40} h${TS}"/></g>`;
        for (let i = 0; i < 5; i++) s += `<path d="M${x + 6 + i * 13} ${y + 46} v-28 l3 -4 l3 4 v28 z" fill="${snow ? '#f4f1ea' : '#e9dcbf'}" stroke="#8a6a3a"/>`;
      }
      if (T.wire) s += `<path d="M${x} ${y + 50} h${TS}" stroke="#7d868f" stroke-width="2" stroke-dasharray="3 2"/><path d="M${x} ${y + 53} h${TS}" stroke="#7d868f" stroke-width="2" stroke-dasharray="3 2"/>`;
    } else if (T.k === 'pond') {
      // a pond: clear water with reeds and a lily pad, or brown mud when the water bill was skipped; ice in Winter
      const water = T.mud ? '#8a6a42' : snow ? '#d6e6ee' : '#6fb2d6', rim = T.mud ? '#6b4f2e' : '#4f8fb3';
      s += `<g class="pond${T.mud ? ' mud' : ''}"><ellipse cx="${x + 32}" cy="${y + 36}" rx="28" ry="22" fill="${water}" stroke="${rim}" stroke-width="2"/>
        <ellipse cx="${x + 24}" cy="${y + 30}" rx="12" ry="4" fill="#ffffff" opacity="${T.mud ? 0.08 : 0.28}"/>
        ${T.mud ? `<circle cx="${x + 20}" cy="${y + 44}" r="3" fill="#5e4426"/><circle cx="${x + 42}" cy="${y + 30}" r="2.4" fill="#5e4426"/><circle cx="${x + 36}" cy="${y + 50}" r="2" fill="#5e4426"/>` : `<ellipse cx="${x + 45}" cy="${y + 47}" rx="5" ry="3" fill="#5e9a35"/><path d="M${x + 45} ${y + 47} l4 -2" stroke="${water}" stroke-width="1"/>`}
        <path d="M${x + 6} ${y + 26} v-14 M${x + 9} ${y + 24} v-17 M${x + 12} ${y + 26} v-12" stroke="#5e8a35" stroke-width="2" stroke-linecap="round"/><ellipse cx="${x + 9}" cy="${y + 8}" rx="1.6" ry="3.4" fill="#7a5636"/></g>`;
    } else if (T.k === 'school') {
      // a little red schoolhouse with a bell, and a chalkboard of chick sums by the door
      s += `<rect x="${x + 10}" y="${y + 22}" width="44" height="34" fill="#b5452b" stroke="#6b2a1a" stroke-width="2"/>
        <path d="M${x + 6} ${y + 24} L${x + 32} ${y + 8} L${x + 58} ${y + 24} Z" fill="${snow ? '#f4f7f9' : '#5b4630'}" stroke="#3a2a1c" stroke-width="1.5"/>
        <rect x="${x + 28}" y="${y + 2}" width="8" height="8" fill="#f3eee2" stroke="#6b5414"/><path d="M${x + 30} ${y + 9} q2 -5 4 0 z" fill="#d4af37"/>
        <rect x="${x + 27}" y="${y + 40}" width="10" height="16" fill="#f3eee2" stroke="#6b2a1a"/>
        <rect x="${x + 13}" y="${y + 28}" width="12" height="9" fill="#2f3a32" stroke="#f3eee2" stroke-width="1"/><text x="${x + 19}" y="${y + 35}" text-anchor="middle" font-size="5.5" fill="#fff">2+2</text>
        <rect x="${x + 41}" y="${y + 28}" width="9" height="8" fill="#9bc3db" stroke="#6b2a1a"/>`;
    } else if (T.k === 'kennel') {
      s += `<path d="M${x + 12} ${y + 30} L${x + 32} ${y + 12} L${x + 52} ${y + 30} Z" fill="${snow ? '#f4f7f9' : '#a0452c'}" stroke="#5a2a1a" stroke-width="2"/><rect x="${x + 15}" y="${y + 29}" width="34" height="24" fill="#c98f52" stroke="#6b4a28" stroke-width="2"/><path d="M${x + 25} ${y + 53} v-10 a7 7 0 0 1 14 0 v10 z" fill="#3a2a1c"/><ellipse cx="${x + 50}" cy="${y + 56}" rx="6" ry="2.5" fill="#b3b8bd" stroke="#6b7c88"/>`;
    } else if (T.k === 'trap') {
      s += `<g transform="translate(${x + 14} ${y + 22})"><rect width="36" height="22" fill="none" stroke="#57606a" stroke-width="2"/><path d="M0 0 l36 22 M12 0 v22 M24 0 v22" stroke="#57606a" stroke-width="1"/>${T.armed ? '' : '<path d="M-4 -6 l44 0" stroke="#c0392b" stroke-width="3"/>'}</g>
        ${T.armed ? '' : `<text x="${x + 32}" y="${y + 58}" text-anchor="middle" font-size="9" font-weight="700" fill="#b3261e">SPRUNG</text>`}`;
    }
    return s;
  }
  // where each bird of a home stands: the coop holds a few by the door, the runs the rest
  function placeBirds(F, list, tiles) {
    const out = [];
    const slots = [[20, 34], [46, 36], [32, 56], [13, 59], [52, 60], [34, 21]];
    const per = Math.max(1, Math.ceil(list.length / Math.max(1, tiles.length)));
    list.forEach((b, i) => {
      const ti = tiles.length > 1 ? 1 + (i % (tiles.length - 1)) : 0;
      const t = tiles[b.br || b.pet ? 0 : (tiles.length > 1 ? ti : 0)];
      const n = Math.floor(i / Math.max(1, tiles.length - 1));
      const sl = slots[n % slots.length], j = hashN(b.id) * 6 - 3;
      out.push({ b, k: t, dx: sl[0] + j + (n >= slots.length ? 6 : 0), dy: sl[1] + (n >= slots.length ? -8 : 0) + j / 2, crowd: per > 6 });
    });
    return out;
  }
  // the whole lot as SVG. o: { season, threats, mini, sel, night, graves }
  // a little price tag over a bird marked for sale
  function saleTag(x, y) { return `<g class="forsale" pointer-events="none" transform="translate(${x} ${y})"><path d="M-9 -5 h13 l5 5 l-5 5 h-13 z" fill="#fff3c4" stroke="#b8860b" stroke-width="1.2"/><circle cx="3" cy="0" r="1.4" fill="#b8860b"/><text x="-3.5" y="3" text-anchor="middle" font-size="8" font-weight="800" fill="#7a5a00">$</text></g>`; }
  // a hired helper: the farm kid, the hand, the night watch
  // props a hired helper can carry; each job's look (engine HELP[k].look) names one
  const HELPER_PROP = {
    strawhat: `<path d="M-8 -1 h16 l-3 -4 h-10 z" fill="#d9b45a"/><path d="M9 4 v26" stroke="#8a6a3a" stroke-width="1.6"/><path d="M6 2 l3 2 l3 -2" stroke="#8a6a3a" stroke-width="1.4" fill="none"/>`,
    lantern: `<path d="M-6 -1 q6 -7 12 0 z" fill="#26324f"/><path d="M6 12 l4 4" stroke="#333" stroke-width="1.2"/><rect x="8" y="15" width="6" height="8" rx="1.5" fill="#ffd85a" stroke="#8a6a00"/>`,
    hair: `<path d="M-5.5 1 q5.5 -9 11 0" fill="#7a4a22"/>`,
    basket: `<path d="M-5.5 1 q5.5 -9 11 0" fill="#c98a3a"/><path d="M5 16 h10 l-2 7 h-6 z" fill="#c98a3a" stroke="#7a5428" stroke-width="1"/><path d="M6 16 q4 -6 8 0" stroke="#7a5428" fill="none" stroke-width="1.2"/><ellipse cx="8.5" cy="15.5" rx="1.8" ry="2.2" fill="#fbf4e4"/><ellipse cx="11.5" cy="15.8" rx="1.8" ry="2.2" fill="#d29a62"/>`,
    broom: `<path d="M-5.5 1 q5.5 -9 11 0" fill="#3a3a3a"/><path d="M9 6 l3 22" stroke="#8a6a3a" stroke-width="1.6"/><path d="M8 27 l8 0 l-1 6 l-6 0 z" fill="#d9b45a" stroke="#8a6a3a" stroke-width=".8"/>` };
  function helperFig(x, X, Y) {
    const H = CM.HELP[x.k] || CM.HELP.hand, [shirt, legs, sc, prop] = H.look;
    let f = `<rect x="-6" y="8" width="12" height="14" rx="4" fill="${shirt}"/><rect x="-5" y="21" width="4" height="10" fill="${legs}"/><rect x="1" y="21" width="4" height="10" fill="${legs}"/><circle cx="0" cy="3" r="5.5" fill="#f0c8a0"/>`;
    f += HELPER_PROP[prop] || HELPER_PROP.hair;
    return `<g class="helper" data-a="helper" data-k="${x.k}" role="button" tabindex="0" aria-label="${x.nm}, your hired help" transform="translate(${X} ${Y})"><rect x="-20" y="-6" width="40" height="40" fill="transparent"/><g transform="scale(${sc}) translate(0 ${sc < 1 ? 6 : 0})">${f}</g><text x="0" y="38" text-anchor="middle" font-size="7" font-weight="700" fill="#fff">${x.nm}</text></g>`;
  }
  // a basket of eggs over a coop, with how many wait: a 46 x 34 tap target
  function eggBadge(k, x, y, n) {
    return `<g class="eggbadge" data-a="eggs" data-k="${k}" role="button" tabindex="0" aria-label="${n} eggs waiting: collect them" transform="translate(${x} ${y})"><rect x="0" y="0" width="46" height="34" rx="10" fill="#fffbe9" stroke="#c98a3a" stroke-width="2"/>
      <path d="M6 15 h20 l-3 12 h-14 z" fill="#c98a3a" stroke="#7a5428" stroke-width="1.2"/><path d="M8 15 q8 -10 16 0" stroke="#7a5428" fill="none" stroke-width="1.6"/>
      <ellipse cx="12" cy="14" rx="3.6" ry="4.4" fill="#fbf4e4" stroke="#b89462" stroke-width=".7"/><ellipse cx="19" cy="13.5" rx="3.6" ry="4.4" fill="#d29a62" stroke="#a8743e" stroke-width=".7"/>
      <text x="36" y="22" text-anchor="middle" font-size="12" font-weight="800" fill="#7a3b12">${n}</text><animateTransform attributeName="transform" type="translate" values="${x} ${y};${x} ${y - 2};${x} ${y}" dur="1.6s" repeatCount="indefinite"/></g>`;
  }
  // the four sides predators come from: the field (north, top), the road (south, bottom), the west woods (left) and
  // the east hedge (right). Each strip carries data-edge, for the screen and the tests.
  function edges(F, w, h, season, o) {
    const snow = season === 3, top = FIELD - 3, bot = h - ROAD, len = bot - top;
    let s = `<g class="edge" data-edge="field"><rect x="0" y="0" width="${w}" height="${FIELD - 3}" fill="none"/></g><g class="edge" data-edge="road"><rect x="0" y="${bot}" width="${w}" height="${ROAD}" fill="none"/></g>`;
    // the west woods: dark trunks and round crowns
    s += `<g class="edge woods" data-edge="woods"><rect x="0" y="${top}" width="${SIDE - 3}" height="${len}" fill="${snow ? '#dfe6e8' : '#3f6a34'}"/>`;
    for (let yy = top + 10, i = 0; yy < bot - 6; yy += 22, i++) { const xx = 4 + (i % 2) * 9; s += `<path d="M${xx + 5} ${yy + 10} v8" stroke="#5a3d22" stroke-width="2.5"/><circle cx="${xx + 5}" cy="${yy + 6}" r="${7 + (i % 3)}" fill="${snow ? '#f3f6f7' : i % 2 ? '#2f5a28' : '#37652e'}" stroke="${snow ? '#c9d3d8' : '#24461f'}" stroke-width="1"/>`; }
    const mid = FIELD + Math.floor(F.H / 2) * TS, lab = (x, rot, txt, fill) => `<text transform="translate(${x} ${mid}) rotate(${rot})" text-anchor="middle" font-size="13" font-weight="800" fill="${fill}" opacity=".95" letter-spacing=".5" paint-order="stroke" stroke="${snow ? '#ffffff' : '#1f3a1a'}" stroke-width="${snow ? 0 : 2.5}" stroke-opacity=".55">${txt}</text>`;
    // a side's name is drawn large, down its strip, while nothing comes from it: when something does, the way-in
    // marks take the strip, and the name stands above it, level, under the animal's badge
    const flat = (x, anchor, txt) => `<text x="${x}" y="${FIELD - 9}" text-anchor="${anchor}" font-size="13" font-weight="800" fill="${snow ? '#5b6b70' : '#3b3216'}" opacity=".9">${txt}</text>`;
    const inPlay = ed => (o.threats || []).some(th => th.edge === ed && (th.when === 'tonight' || th.clue || th.den));
    if (!o.mini) s += inPlay('woods') ? flat(4, 'start', '▼ WEST WOODS') : lab(16, -90, 'WEST WOODS', snow ? '#5b6b70' : '#f2f6e6');
    s += `</g>`;
    // the east hedge: a clipped green wall with berries
    const hx = w - SIDE + 3;
    s += `<g class="edge hedge" data-edge="hedge"><rect x="${hx}" y="${top}" width="${SIDE - 3}" height="${len}" fill="${snow ? '#e6ecee' : '#5f8f3e'}"/>`;
    for (let yy = top + 6, i = 0; yy < bot - 4; yy += 14, i++) s += `<ellipse cx="${hx + (SIDE - 3) / 2 + (i % 2 ? 3 : -3)}" cy="${yy + 4}" rx="${(SIDE - 3) / 2}" ry="7" fill="${snow ? '#f6f8f9' : i % 2 ? '#548536' : '#6a9a45'}"/>` + (snow ? '' : `<circle cx="${hx + 6 + (i * 5) % 12}" cy="${yy + 2}" r="1.4" fill="#b8323a"/>`);
    if (!o.mini) s += inPlay('hedge') ? flat(w - 4, 'end', 'EAST HEDGE ▼') : lab(hx + 7, 90, 'EAST HEDGE', snow ? '#5b6b70' : '#f2f6e6');
    s += `</g>`;
    return s;
  }
  // where a lane meets its side, in lot pixels: the point just outside the lot it walks in from
  function laneEntry(F, edge, lane, h) {
    const bot = h - ROAD;
    if (edge === 'woods') return { x: (SIDE - 3) / 2, y: FIELD + (F.H - 1 - lane) * TS + TS / 2 };
    if (edge === 'hedge') return { x: SIDE * 2 + TS * 6 - (SIDE - 3) / 2, y: FIELD + (F.H - 1 - lane) * TS + TS / 2 };
    if (edge === 'road') return { x: SIDE + lane * TS + TS / 2, y: bot + 8 };
    return { x: SIDE + lane * TS + TS / 2, y: FIELD - 9 };
  }
  let curT = null;   // the season being drawn (for the tractor's fresh grass)
  function lot(F, o) {
    o = o || {}; curT = o.t;
    const { w } = lotSize(F), gy = gyH(F), h = FIELD + TS * F.H + ROAD, season = o.season || 0, snow = season === 3;
    let s = `<svg viewBox="0 0 ${w} ${h + gy}" class="lotsvg${o.mini ? ' mini' : ''}" role="img" aria-label="${o.mini ? F.name + "'s lot" : 'Your lot'}" xmlns="http://www.w3.org/2000/svg">`;
    // the graveyard sits beyond the field; everything else moves down to make room for it
    const yard = graveyard(F, o, w, season);
    s += yard + (gy ? `<g transform="translate(0 ${gy})">` : '');
    // the field along the top, the road along the bottom
    s += `<rect x="0" y="0" width="${w}" height="${FIELD}" fill="${snow ? '#f2f5f7' : season === 2 ? '#d7b863' : season === 1 ? '#cdb75a' : '#a8c56a'}"/>`;
    for (let i = 0; i < 26; i++) { const xx = (i * 37) % w, yy = 8 + (i * 13) % (FIELD - 18); s += snow ? `<path d="M${xx} ${yy + 6} q3 -5 6 0" stroke="#c7d1d6" fill="none"/>` : `<path d="M${xx} ${yy + 10} l2 -9 l2 9" stroke="${season === 2 ? '#a98a3a' : season === 1 ? '#a58f3a' : '#6f9e45'}" fill="none"/>`; }
    if (!o.mini) s += `<text x="${w - 8}" y="16" text-anchor="end" font-size="13" font-weight="700" fill="#5b4a26" opacity=".85">NORTH FIELD</text>`;
    s += `<rect x="0" y="${h - ROAD}" width="${w}" height="${ROAD}" fill="#8c8478"/><path d="M0 ${h - ROAD / 2} h${w}" stroke="#e8dfa8" stroke-width="2" stroke-dasharray="14 10"/>`;
    if (!o.mini) s += `<text x="8" y="${h - 6}" font-size="13" font-weight="700" fill="#efe7d0" opacity=".9">SOUTH ROAD</text>`;
    s += `<rect x="${SIDE - 3}" y="${FIELD - 3}" width="${TS * 6 + 6}" height="${TS * F.H + 6}" fill="${snow ? '#cfd8dd' : '#6e8f43'}" rx="3"/>`;
    s += edges(F, w, h, season, o);
    // tiles
    const keys = [];
    for (let r = F.H - 1; r >= 0; r--) for (let c = 0; c < 6; c++) keys.push(r + ',' + c);
    for (const k of keys) { const { x, y } = tileXY(F, k); s += ground(x, y, season, x * 7 + y * 13) + `<rect x="${x}" y="${y}" width="${TS}" height="${TS}" fill="none" stroke="#00000014"/>`; }
    // a run-down farm: worn-out ground is bare brown earth, waterlogged ground has standing puddles
    for (const k of F.bare || []) { const { x, y } = tileXY(F, k); s += `<g class="bare" data-k="${k}" pointer-events="none"><rect x="${x + 1}" y="${y + 1}" width="${TS - 2}" height="${TS - 2}" fill="#9a7650" opacity=".85"/><path d="M${x + 8} ${y + 14} l10 3 M${x + 30} ${y + 40} l12 -2 M${x + 14} ${y + 48} l8 2" stroke="#6d5034" stroke-width="2" stroke-linecap="round"/></g>`; }
    for (const k of keys) { const T = F.lot[k]; if (T) { const { x, y } = tileXY(F, k); s += building(F, k, T, season, x, y); } }
    // (puddles on top: a coop standing in water shows it)
    for (const k of F.wet || []) { const { x, y } = tileXY(F, k); s += `<g class="wet" data-k="${k}" pointer-events="none"><ellipse cx="${x + TS / 2 - 6}" cy="${y + TS / 2 + 8}" rx="${TS / 3}" ry="${TS / 6}" fill="#5f9fc6" opacity=".7"/><ellipse cx="${x + TS / 2 + 12}" cy="${y + 14}" rx="${TS / 6}" ry="${TS / 12}" fill="#5f9fc6" opacity=".6"/><path d="M${x + 12} ${y + TS / 2 + 6} q6 -3 12 0" stroke="#e6f3fb" fill="none" stroke-width="1.5"/></g>`; }
    // broken defences: a red wrench badge (tap the tile to repair); a bent latch gets an amber one
    if (CM.defence) for (const k of keys) {
      const d = F.lot[k] && CM.defence(F, k); if (!d || d.kind === 'trap' || !d.dm) continue;
      const { x, y } = tileXY(F, k), bad = d.broken, bx = d.kind === 'lock' ? x + 36 : x + 46, by = d.kind === 'lock' ? y + 40 : y + 4;
      if (d.kind === 'net') s += `<g pointer-events="none"><circle cx="${x + 30}" cy="${y + 30}" r="12" fill="${SEASON_GROUND[season]}" stroke="#5b6670" stroke-width="1" stroke-dasharray="2 2"/><path d="M${x + 20} ${y + 24} l6 4 l-3 6 M${x + 40} ${y + 36} l-6 -2 l2 -6" stroke="#5b6670" stroke-width=".8" fill="none"/></g>`;
      if (d.kind === 'lock') s += `<path d="M${x + 33} ${y + 46} l6 -3" stroke="#b3261e" stroke-width="2"/>`;
      s += `<g class="broken" data-broken="${d.broken ? 'broken' : 'bent'}" data-k="${k}" pointer-events="none" transform="translate(${bx} ${by})"><circle cx="7" cy="7" r="8" fill="${bad ? '#b3261e' : '#d98a1a'}" stroke="#fff" stroke-width="1.5"/><path d="M3.5 10.5 l5 -5 m-1 -2 a2.6 2.6 0 1 0 3 3" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;
    }
    // rats in a coop: grey rats along its foot
    for (const k of keys) { const T = F.lot[k]; if (!T || T.k !== 'coop' || !T.rats) continue; const { x, y } = tileXY(F, k); s += `<g class="rats" data-rats="${T.rats}" data-k="${k}" pointer-events="none">`; for (let i = 0; i < T.rats; i++) s += `<svg x="${x + 2 + i * 15}" y="${y + 47}" width="20" height="16" viewBox="0 0 64 50">${PRED.rat}</svg>`; s += '</g>'; }
    // homes: crowded ones get a red outline
    const homes = CM.allHomes ? CM.allHomes(F) : CM.homes(F);
    for (const H of homes) if (H.crowded) for (const k of [H.key].concat(H.runs)) { const { x, y } = tileXY(F, k); s += `<rect x="${x + 2}" y="${y + 2}" width="${TS - 4}" height="${TS - 4}" fill="none" stroke="#d12b2b" stroke-width="2.5" stroke-dasharray="6 4"/>`; }
    // birds
    for (const H of homes) {
      const tiles = [H.key].concat(H.runs);
      const grown = H.birds.filter(b => b.s !== 'c'), chicks = H.birds.filter(b => b.s === 'c');
      for (const p of placeBirds(F, grown, tiles)) {
        const t = tileXY(F, p.k);
        const tag = o.mini ? '' : `data-a="bird" data-id="${p.b.id}" role="button" aria-label="${p.b.nm}"`;
        s += `<g class="bird${o.sel === p.b.id ? ' sel' : ''}" ${tag}>${p.b.br ? nest(t.x + p.dx, t.y + p.dy + 1, 0.5) : ''}${lookBird(p.b, t.x + p.dx, t.y + p.dy, p.b.a < 2 ? 0.5 : p.b.s === 'r' ? 0.8 : 0.72, { left: hashN(p.b.id + 3) < 0.5, heart: p.b.c >= 4, sick: p.b.sick, rosette: p.b.rb && p.b.rb.length, bow: p.b.pet })}${p.b.fs && !o.mini ? saleTag(t.x + p.dx, t.y + p.dy - 22) : ''}</g>`;
      }
      chicks.forEach((b, i) => { const mom = grown.find(m => m.id === b.m); const t = tileXY(F, H.key); const bx = t.x + 10 + (i % 5) * 9, by = t.y + 60 - Math.floor(i / 5) * 6; s += `<g class="bird" ${o.mini ? '' : `data-a="bird" data-id="${b.id}" role="button" aria-label="${b.nm}"`}>${chickLook(b, bx, by, 0.6)}${b.fs && !o.mini ? saleTag(bx, by - 12) : ''}</g>`; void mom; });
    }
    // the night's eggs waiting in a home's nest boxes: a basket to tap (opens the egg game)
    if (!o.mini && !o.night && CM.nestN) for (const H of homes) { const n = CM.nestN(F, H.key); if (!n) continue; const t = tileXY(F, H.key); s += eggBadge(H.key, t.x + 2, t.y - 4, n); }
    // flies buzz over a dirty coop (below 2): tap the coop to clean it
    if (!o.night && !o.mini && CM.cleanOf) for (const k of CM.tilesOf(F, 'coop')) {
      if (!CM.cleanOf(F, k).dirty) continue;
      const t = tileXY(F, k), cx = t.x + 32, cy = t.y + 10;
      s += `<g class="flies" aria-hidden="true"><path d="M${cx - 18} ${cy + 4} q3 -5 0 -10 M${cx + 14} ${cy + 2} q-3 -5 0 -10" stroke="#7a6a2a" stroke-width="1.6" fill="none" opacity=".7"/>${[[0, 0, 0], [10, 5, 0.4], [-8, 7, 0.8], [4, -8, 0.2]].map(([dx, dy, b]) => `<g><ellipse cx="${cx + dx - 2}" cy="${cy + dy - 2.6}" rx="2.6" ry="1.6" fill="#e3f1f8" stroke="#555" stroke-width=".4"/><ellipse cx="${cx + dx + 2}" cy="${cy + dy - 2.6}" rx="2.6" ry="1.6" fill="#e3f1f8" stroke="#555" stroke-width=".4"/><circle cx="${cx + dx}" cy="${cy + dy}" r="2.6" fill="#1d1d1d"/><animateTransform attributeName="transform" type="translate" values="0 0;3 -3;-2 -5;-4 1;0 0" dur="1.3s" begin="${b}s" repeatCount="indefinite"/></g>`).join('')}</g>`;
    }
    // hired help stand by the road
    if (!o.mini) (F.help || []).forEach((x, i) => { s += helperFig(x, w - 34 - i * 46, h - ROAD + 4); });
    for (const bk of CM.tilesOf(F, 'brooder')) { const t = tileXY(F, bk); CM.birdsIn(F, bk).forEach((b, i) => { s += `<g class="bird" ${o.mini ? '' : `data-a="bird" data-id="${b.id}" role="button" aria-label="${b.nm}"`}>${chickLook(b, t.x + 14 + (i % 5) * 9, t.y + 48 - Math.floor(i / 5) * 9, 0.7)}</g>`; }); }
    // tracks and dens at the sides: tonight's visitor marks every way in from its side (green where something stops
    // it, red where it would get in), so the lot looks the same whichever way it really takes. After looking for
    // tracks, the other half of the side is dimmed. A den knows its way in: one marker, on that lane.
    if (o.threats) for (const th of o.threats) {
      if (!th.edge || !PRED[th.k]) continue;
      const lanes = th.lane != null ? [th.lane] : Array.from({ length: CM.laneCount(F, th.edge) }, (_, i) => i);
      const tonight = th.when === 'tonight' && !o.mini && CM.wouldMeet;
      let reds = 0, food = 0;
      for (const l of lanes) {
        const dim = th.clue && (l < th.clue[0] || l > th.clue[1]), p = laneEntry(F, th.edge, l, h);
        const m = tonight && !dim ? CM.wouldMeet(F, th.k, th.edge, l) : null, bad = m && m.res === 'open' && !m.guard;
        if (bad) reds++; if (m && m.res !== 'nothing') food++;
        if (m && m.at && bad) {
          const tp = tileXY(F, m.at), cx = tp.x + TS / 2, cy = tp.y + TS / 2, side = th.edge === 'woods' || th.edge === 'hedge';
          s += `<path d="M${p.x} ${p.y} L${side ? cx : p.x} ${side ? p.y : cy} L${cx} ${cy}" fill="none" stroke="#c0392b" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round" opacity=".8" pointer-events="none"/>`;
          s += `<circle cx="${cx}" cy="${cy}" r="${TS / 2 - 4}" fill="none" stroke="#c0392b" stroke-width="2.5" stroke-dasharray="5 4" pointer-events="none"><animate attributeName="opacity" values="1;.3;1" dur="1.4s" repeatCount="indefinite"/></circle>`;
        }
        const fill = dim ? '#d8d4cc' : !m ? (th.den ? '#fbe1d6' : '#fff3d1') : bad ? '#fde0d8' : '#e3f2d3', stroke = dim ? '#a8a29a' : !m ? '#c9a868' : bad ? '#c0392b' : '#5b8c32', ink = bad ? '#a3201a' : '#2f5a17';
        const mark = !m ? '' : bad ? '!' : m.res === 'nothing' ? '·' : '✓';
        s += `<g class="lane${dim ? ' dim' : ''}" data-lane-mark="${bad ? 'open' : m ? 'safe' : 'unknown'}" pointer-events="none" opacity="${dim ? 0.45 : 1}"><circle cx="${p.x}" cy="${p.y}" r="9.5" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/><text x="${p.x}" y="${p.y + 4}" text-anchor="middle" font-size="11" font-weight="900" fill="${ink}">${mark}</text></g>`;
      }
      // the animal's badge, at the corner of its side (tap it for the card)
      const bw = 112, bh = 28;
      const pos = { field: [w / 2 - bw / 2, 3], road: [w / 2 - bw / 2, h - bh], woods: [2, 3], hedge: [w - bw - 2, 3] }[th.edge];
      const label = th.den ? 'DEN' : tonight ? (reds ? `${reds} OPEN` : food ? 'ALL SAFE' : 'NO FOOD') : 'TRACKS';   // NO FOOD: nothing here that it eats
      const bad = tonight && reds > 0;
      s += `<g class="track${th.den ? ' den' : ''}" ${o.mini ? '' : `data-a="threat" data-k="${th.k}" data-edge="${th.edge}" role="button" aria-label="${escA(CM.PRED[th.k].n)} from ${escA(CM.EDGE_N[th.edge])}"`} transform="translate(${pos[0]} ${pos[1]})"><rect width="${bw}" height="${bh}" rx="8" fill="${bad ? '#fde0d8' : tonight ? '#e3f2d3' : '#fff3d1'}" stroke="${bad ? '#c0392b' : tonight ? '#5b8c32' : '#c9a868'}" stroke-width="1.5" opacity=".96"/><svg x="3" y="1" width="31" height="24" viewBox="0 0 64 50">${PRED[th.k]}</svg><text x="${(bw + 34) / 2}" y="${bh / 2 + 4.5}" text-anchor="middle" font-size="13" font-weight="800" fill="${bad ? '#a3201a' : '#2f5a17'}">${label}</text></g>`;
    }
    // birds of prey circle over the field
    if (o.threats && !o.mini) o.threats.filter(th => !th.edge && !th.at && th.when === 'tonight' && PRED[th.k] && !(CM.PRED[th.k] || {}).ground && !(CM.PRED[th.k] || {}).inside).slice(0, 1).forEach(th => {
      s += `<g class="track sky" data-a="threat" data-k="${th.k}" transform="translate(${w / 2} 4)"><ellipse cx="0" cy="38" rx="44" ry="7" fill="none" stroke="#5b4a26" stroke-dasharray="4 4" opacity=".45"/><svg x="-24" y="0" width="48" height="38" viewBox="0 0 64 50">${PRED[th.k]}</svg><text x="34" y="22" font-size="8.5" font-weight="700" fill="#7a3b12">OVERHEAD</text></g>`;
    });
    // the farm dog at his kennel (the squares he guards, faintly), and the barn cat on the coop with the most rats
    if (F.dog && CM.kennelOf) {
      const kk = CM.kennelOf(F);
      if (kk) {
        const t = tileXY(F, kk), ok = CM.trained(F);
        if (!o.mini && !o.night) { const [r, c] = kk.split(',').map(Number), c0 = Math.max(0, c - 1), c1 = Math.min(5, c + 1), r0 = Math.max(0, r - 1), r1 = Math.min(F.H - 1, r + 1); const a = tileXY(F, r1 + ',' + c0); s += `<rect x="${a.x + 3}" y="${a.y + 3}" width="${(c1 - c0 + 1) * TS - 6}" height="${(r1 - r0 + 1) * TS - 6}" rx="10" fill="none" stroke="${ok ? '#3b6fb6' : '#b0a080'}" stroke-width="2" stroke-dasharray="3 6" opacity=".55" pointer-events="none"/>`; }
        s += `<g class="farmanimal" ${o.mini ? '' : `data-a="animal" data-k="dog" role="button" aria-label="${escA(F.dog.nm)}, the farm dog"`} transform="translate(${t.x + 2} ${t.y + 36})"><rect x="-2" y="-4" width="44" height="34" fill="transparent"/>${PET.dog}${o.mini ? '' : `<text x="22" y="34" text-anchor="middle" font-size="8" font-weight="800" fill="#fff" stroke="#3b2c22" stroke-width="2.4" paint-order="stroke">${escA(F.dog.nm)}${ok ? '' : ' (pup)'}</text>`}</g>`;
      }
    }
    if (F.cat) {
      const cs = CM.tilesOf(F, 'coop').filter(k => !F.lot[k].tr).sort((a, b) => (F.lot[b].rats || 0) - (F.lot[a].rats || 0));
      const at = cs[0] || CM.tilesOf(F, 'shed')[0] || CM.tilesOf(F, 'brooder')[0];
      if (at) { const t = tileXY(F, at); s += `<g class="farmanimal" ${o.mini ? '' : `data-a="animal" data-k="cat" role="button" aria-label="${escA(F.cat.nm)}, the barn cat"`} transform="translate(${t.x + 30} ${t.y - 6})"><rect x="0" y="0" width="40" height="30" fill="transparent"/>${PET.cat}</g>`; }
    }
    // tap targets for tiles (under the birds)
    let taps = '';
    if (!o.mini) for (const k of keys) { const { x, y } = tileXY(F, k); taps += `<rect class="tap${o.selTile === k ? ' on' : ''}" data-a="tile" data-k="${k}" x="${x}" y="${y}" width="${TS}" height="${TS}" fill="transparent"/>`; }
    // tile taps go first so birds sit on top of them
    s = s.replace('<!--taps-->', '');
    const birdStart = s.indexOf('<g class="bird');
    if (birdStart > 0) s = s.slice(0, birdStart) + taps + s.slice(birdStart); else s += taps;
    if (o.night) s += `<rect y="${-gy}" width="${w}" height="${h + gy}" fill="#0b1636" opacity=".38" pointer-events="none"/>`;
    s += `<g id="fx"></g>` + (gy ? '</g>' : '') + `</svg>`;
    return s;
  }
  function predSvg(type, w) { return `<svg viewBox="0 0 64 50" width="${w}" height="${Math.round(w * 50 / 64)}">${PRED[type] || ''}</svg>`; }
  function predSvgInner(type) { return PRED[type] || ''; }
  return { farmAnimal, laneEntry, hen, rooster, chick, mother, broody, lookBird, chickLook, portrait, marketScene, nest, lot, lotSize, tileXY, homeColor, predator, predSvg, predSvgInner, die, ribbon, egg, logo, TS, FIELD, ROAD, SIDE };
})();
