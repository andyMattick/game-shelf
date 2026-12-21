/* Last Stand: the illustrated city map (the default 2D view). A night-time city seen from above at a slant: districts on
 * the ground, the river, streets with their centre lines, a city fabric of rooftops and trees between, and every space
 * a raised city block with its own art, drawn in code: houses for a neighborhood, a tower block for a big building, a
 * walled fort for a stronghold, a subway entrance, a lattice radio mast, a rail yard, a highway ramp. What the war does
 * shows on the block itself: rubble, fire, gutted shells, pens, alien growth, cave-ins, the Spire's site, nests,
 * scorched ground, wired blocks, pods.
 *   base(C): the parts that never change for a city (cached): ground, districts, water, fabric, streets
 *   block(p, sp, o): one block: { plate colour by owner, art by kind and terrain }
 * Units are drawn by the screen (ui.js) as small figures standing on the blocks. All original art; an artist's set can
 * replace this module. Pure: returns SVG markup strings, no DOM. */
(function (root) {
  'use strict';
  const DIST = ['#4a5a48', '#4a5466', '#5e5440', '#46605e', '#5e4a52', '#56603f'];
  const hash = (...a) => { let h = 2166136261; for (const x of a.join('|')) { h ^= x.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const f1 = n => Math.round(n * 100) / 100;
  // a small box drawn at a slant: front face, side face, roof (x, y: the front face's bottom-left corner)
  function box(x, y, w, h, d, cf, cs, ct) {
    return `<path d="M${f1(x)} ${f1(y)}h${f1(w)}v${f1(-h)}h${f1(-w)}z" fill="${cf}"/><path d="M${f1(x + w)} ${f1(y)}l${f1(d)} ${f1(-d * 0.6)}v${f1(-h)}l${f1(-d)} ${f1(d * 0.6)}z" fill="${cs}"/><path d="M${f1(x)} ${f1(y - h)}l${f1(d)} ${f1(-d * 0.6)}h${f1(w)}l${f1(-d)} ${f1(d * 0.6)}z" fill="${ct}"/>`;
  }
  function windows(x, y, w, h, cols, rows, seed, dark) {
    let s = ''; const cw = w / cols, rh = h / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const lit = !dark && hash(seed, i, j) % 5 < 3; s += `<rect x="${f1(x + i * cw + cw * 0.25)}" y="${f1(y - h + j * rh + rh * 0.25)}" width="${f1(cw * 0.5)}" height="${f1(rh * 0.45)}" fill="${lit ? '#ffd98a' : '#1a2230'}" opacity="${lit ? 0.9 : 0.8}"/>`; }
    return s;
  }
  const tree = (x, y, r) => `<circle cx="${f1(x)}" cy="${f1(y + r * 0.35)}" r="${f1(r)}" fill="#0f1a12" opacity=".5"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="#2f5a34"/><circle cx="${f1(x - r * 0.3)}" cy="${f1(y - r * 0.3)}" r="${f1(r * 0.45)}" fill="#4a7d4a"/>`;
  const house = (x, y, w, h, roof, seed) => `${box(x, y, w, h, 0.9, '#c9b48e', '#9a8a6a', '#b0a080')}<path d="M${f1(x - 0.3)} ${f1(y - h)}l${f1(w / 2 + 0.3)} ${f1(-w * 0.45)}l${f1(w / 2 + 0.3)} ${f1(w * 0.45)}z" fill="${roof}"/><path d="M${f1(x + w + 0.3)} ${f1(y - h)}l${f1(0.9)} ${f1(-0.54)}l${f1(-w / 2 - 0.1)} ${f1(-w * 0.45 + 0.2)}l${f1(-w / 2 + 0.3)} ${f1(-0.3)}z" fill="${roof}" opacity=".7"/><rect x="${f1(x + w * 0.35)}" y="${f1(y - h * 0.62)}" width="${f1(w * 0.3)}" height="${f1(h * 0.32)}" fill="${hash(seed) % 3 ? '#ffd98a' : '#2a2a30'}"/>`;

  // ---------- the art of each kind of space, standing ----------
  const ART = {
    hood: (p, seed) => tree(-5.2, -1.2, 1.3) + house(-4.4, 1.2, 3.2, 2.2, '#8a3a2a', seed + 1) + house(-0.6, 0.4, 3, 2.4, '#5a4a6a', seed + 2) + house(2.8, 1.6, 2.8, 2, '#3a5a6a', seed + 3) + tree(5, -1.6, 1.1),
    big: (p, seed) => { const h = 6 + (p.h || 0.6) * 5; return `<ellipse cx="0.6" cy="1.8" rx="6" ry="1.4" fill="#000" opacity=".3"/>${box(-3.2, 1.6, 5, h, 1.8, '#5d6a80', '#3d475a', '#7a879c')}${windows(-3.2, 1.6, 5, h - 0.6, 3, Math.round(h / 1.7), seed)}${box(2.6, 1.8, 2.6, h * 0.45, 1, '#4d586c', '#333c4c', '#66728a')}<path d="M${f1(-0.6 + 0.9)} ${f1(1.6 - h - 1.1)}v-2.2" stroke="#9aa6b8" stroke-width=".3"/><circle cx="${f1(0.3)}" cy="${f1(1.6 - h - 3.4)}" r=".4" fill="#ff5a4a"/>`; },
    strong: (p, seed) => `<ellipse cx="0" cy="2" rx="6.4" ry="1.6" fill="#000" opacity=".3"/>${box(-5, 2, 10, 2.6, 1.6, '#8a7d62', '#6a5f4a', '#a39572')}<path d="M-5 -0.6${[0, 1, 2, 3, 4].map(i => `h1v-.9h1v.9`).join('')}" fill="none" stroke="#a39572" stroke-width=".01"/>${[0, 1, 2, 3, 4].map(i => `<rect x="${-5 + i * 2}" y="-1.5" width="1" height=".9" fill="#8a7d62"/>`).join('')}${box(-1.4, 0.6, 2.8, 4.6, 1, '#7a6d52', '#5a4f3a', '#958766')}<path d="M0.4 -4v-3" stroke="#d9d2c0" stroke-width=".3"/><path d="M0.55 -7l2.2 .7l-2.2 .7z" fill="#4fb3ff"/><rect x="-0.5" y="-1.6" width="1" height="2.2" fill="#2a2418"/>`,
    under: (p, seed) => `<path d="M-5.5 2.2h11l-1.2 -2.2h-8.6z" fill="#2a2f38"/>${[0, 1, 2].map(i => `<path d="M${-4.4 + i * 0.4} ${1.6 - i * 0.6}h${8.8 - i * 0.8}" stroke="#5a6070" stroke-width=".35"/>`).join('')}${box(-3, -0.4, 6, 2.6, 1, '#3d6a8a', '#2a4a62', '#5a8aaa')}<path d="M-1.5 -0.4v-1.4a1.5 1.5 0 0 1 3 0v1.4z" fill="#0f141c"/><circle cx="3.6" cy="-4.6" r="1.3" fill="#2f6fd6" stroke="#e8eef6" stroke-width=".3"/><path d="M3 -4.2l.6-.9l.6.9" stroke="#fff" stroke-width=".3" fill="none"/><path d="M3.6 -3.3v1.4" stroke="#9aa6b8" stroke-width=".3"/>`,
    relay: (p, seed) => `<ellipse cx="0" cy="2" rx="4.6" ry="1.2" fill="#000" opacity=".3"/>${box(-3, 2, 6, 1.4, 1, '#4a5466', '#333c4c', '#5a6478')}<g stroke="#c9d3df" stroke-width=".35" fill="none"><path d="M-2 0.6L0 -10.6L2 0.6"/><path d="M-1.6 -1.6h3.2M-1.2 -4h2.4M-0.8 -6.4h1.6M-0.4 -8.6h0.8M-1.6 -1.6L1.2 -4M1.6 -1.6L-1.2 -4M-1.2 -4L0.8 -6.4M1.2 -4L-0.8 -6.4"/></g><path d="M-2.2 -7.6a3 3 0 0 1 0 -2.4M2.2 -7.6a3 3 0 0 0 0 -2.4" stroke="#ffd27a" stroke-width=".3" fill="none" opacity=".8"/><circle cx="0" cy="-11" r=".7" fill="#ff5a4a"/>`,
    gate: (p, seed) => p.gw === 'rail'
      ? `<path d="M-6 2.4L6 -0.8M-6 0.6L6 -2.6" stroke="#6a6a6a" stroke-width=".6"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${f1(-5.6 + i * 1.4)} ${f1(2.9 - i * 0.37)}l0 -2.6" stroke="#5a4a3a" stroke-width=".45"/>`).join('')}<path d="M-6 2.4L6 -0.8M-6 0.6L6 -2.6" stroke="#b9b9c0" stroke-width=".3"/>${box(-3.6, 0.9, 4.6, 2, 1, '#a8432f', '#7a2f20', '#c25a40')}${box(1.4, -0.4, 3.6, 2, 1, '#2f5a8a', '#1f3f62', '#4a7aaa')}<rect x="-3" y="-0.6" width="0.9" height=".6" fill="#ffd98a"/><rect x="-1.4" y="-0.6" width="0.9" height=".6" fill="#ffd98a"/>`
      : `<path d="M-6.4 3Q0 -1 6.4 -3.4" stroke="#1b2028" stroke-width="3.6" fill="none"/><path d="M-6.4 3Q0 -1 6.4 -3.4" stroke="#3a404a" stroke-width="3" fill="none"/><path d="M-6.4 3Q0 -1 6.4 -3.4" stroke="#e9d9a0" stroke-width=".25" stroke-dasharray="1 .8" fill="none"/><path d="M2.6 -1.6v-4.6M5 -2.6v-4.4" stroke="#9aa6b8" stroke-width=".35"/><rect x="2" y="-8.6" width="3.8" height="2.4" rx=".3" fill="#2a7a4a" stroke="#e8eef6" stroke-width=".25"/><path d="M2.8 -7.4h2.2M4.4 -8l.6.6l-.6.6" stroke="#fff" stroke-width=".3" fill="none"/>`
  };
  // ---------- what the war made of a block ----------
  const rubble = seed => { let s = '<ellipse cx="0" cy="1.6" rx="6" ry="1.6" fill="#000" opacity=".3"/>'; for (let i = 0; i < 11; i++) { const a = hash(seed, i), x = (a % 100) / 100 * 10 - 5, y = ((a >> 8) % 100) / 100 * 4 - 2, r = 0.6 + ((a >> 16) % 10) / 10; s += `<path d="M${f1(x - r)} ${f1(y + r * 0.5)}l${f1(r * 0.8)} ${f1(-r * 1.2)}l${f1(r * 1.3)} ${f1(r * 0.4)}l${f1(-r * 0.2)} ${f1(r * 0.8)}z" fill="${['#7a6a58', '#5a4e42', '#8a7a66', '#4a4038'][i % 4]}"/>`; } return s + '<path d="M-3 0v-3.4l1 .6v-1.6l1 .9v3.5z" fill="#6a5e50"/><path d="M2.4 0.4v-2.2l1.2 .5v1.9z" fill="#5a4e42"/>'; };
  const shellArt = (seed, col) => `<ellipse cx="0.6" cy="1.8" rx="5.6" ry="1.4" fill="#000" opacity=".3"/><path d="M-3.2 1.6v-6.4l1 -.6l.8 .9l1.2-1.4l1 .8l1-.4v7.1z" fill="none" stroke="${col || '#7a7e88'}" stroke-width=".7"/><path d="M1.8 1.6l1.8-1.1v-5.4l-1.8 1.1" fill="none" stroke="${col || '#7a7e88'}" stroke-width=".6"/>${[0, 1, 2].map(j => `<rect x="-2.4" y="${f1(-3.8 + j * 1.6)}" width="3.6" height=".8" fill="#0b0f16" opacity=".7"/>`).join('')}`;
  const TERRAIN = {
    rubble: (p, seed) => rubble(seed),
    fire: (p, seed) => rubble(seed) + `<g class="fx-fire"><path d="M-3 0q-1-3 1-5q0 2 1.4 2.4q.4-2.4 2.2-3.6q-.4 2.6 1.4 4q.6-1 .4-2q1.6 1.6.4 4.2z" fill="#ff7a2a"/><path d="M-1.6 0q-.4-2 .8-3q.2 1.4 1.2 1.6q.4-1.4 1.4-2q0 1.6.8 2.4q-.4 1-.6 1z" fill="#ffd27a"/></g><circle cx="0" cy="-8" r="2.4" fill="#4a4a4a" opacity=".35"/><circle cx="1.6" cy="-10.4" r="1.8" fill="#4a4a4a" opacity=".25"/>`,
    shell: (p, seed, sp) => sp.tc === 'stripped' ? `<ellipse cx="0.6" cy="1.8" rx="5.6" ry="1.4" fill="#000" opacity=".3"/><g stroke="#3fb6a8" stroke-width=".45" fill="none"><path d="M-3.2 1.6v-7h5v7M-3.2 -1.9h5M-3.2 -5.4l5 3.5M1.8 -5.4l-5 3.5M1.8 1.6l1.6-1v-7l-1.6 1"/></g>` : sp.tc === 'burstPod' ? `<ellipse cx="0" cy="1.6" rx="5.6" ry="1.4" fill="#000" opacity=".3"/><g fill="#5a2a44" stroke="#c2457f" stroke-width=".3"><path d="M-4 1q-1-3 1-4q2 0 1.6 4z"/><path d="M-0.6 1.2q-1.4-4 1.2-5q2.6 1 .8 5z"/><path d="M2.8 0.8q-.4-3 1.4-3q1.6 1 .2 3.2z"/></g><path d="M-3 -2l.6 .8M.4 -3.2v1M3.6 -1.6l-.4.8" stroke="#ffd6ea" stroke-width=".25"/>` : sp.tc === 'ruinedPen' ? shellArt(seed, '#8a6a3a') + '<path d="M-4 2v-3M-2.6 2v-2.2M3 2v-2.8M4.2 2v-1.6" stroke="#e0913a" stroke-width=".35"/>' : shellArt(seed),
    pen: (p, seed) => ART.big(p, seed) + `<path d="M-5.6 2.8h11.2" stroke="#e0913a" stroke-width=".4"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${f1(-5.4 + i * 1.35)} 2.8v-3.6" stroke="#e0913a" stroke-width=".35"/>`).join('')}<path d="M-5.6 -0.4h11.2" stroke="#e0913a" stroke-width=".3"/>`,
    growth: (p, seed, sp, col) => (ART[p.kind] ? ART[p.kind](p, seed) : '') + `<g stroke="${col || '#8a6cff'}" stroke-width=".55" fill="none" opacity=".95"><path d="M-5 2q2-4 4-1q2 3 4-2q1-3 2.4-1"/><path d="M-3.6 -3q3 2 6 0"/><path d="M-1 1q-1-4 1-6"/></g><g fill="${col || '#8a6cff'}"><circle cx="3" cy="1" r=".7"/><circle cx="-4" cy="-1.6" r=".55"/><circle cx="0" cy="-5" r=".5"/></g>`,
    caved: (p, seed) => `<ellipse cx="0" cy="0.6" rx="5" ry="2.4" fill="#0b0d12"/><ellipse cx="0" cy="0.2" rx="4" ry="1.7" fill="#05070a"/><path d="M-5 0.6l-1.2-1.4M4.8 0.8l1.4-.8M-2 2.8l-.6 1M2 -1.8l.6-1.2" stroke="#2a2a2a" stroke-width=".4"/>${rubble(seed).slice(0, 0)}`,
    spire: (p, seed) => `<ellipse cx="0" cy="1.4" rx="5.8" ry="2" fill="#1f4a46" stroke="#3fb6a8" stroke-width=".35"/><path d="M-4.6 1.4h9.2M0 -0.6v4" stroke="#3fb6a8" stroke-width=".25" opacity=".6"/>`,
    nest: (p, seed) => `<ellipse cx="0" cy="1.6" rx="6" ry="1.8" fill="#000" opacity=".3"/><path d="M-6 2q0-4 3-4.4q1-3 4-2.4q3-1.6 4.4 1.6q2 1 .6 5.2z" fill="#3d4a1c"/><path d="M-4.6 1.2q.4-3 2.6-3.2q1-2.2 3-1.6" fill="none" stroke="#7a9a2a" stroke-width=".5"/>${[[-3, -0.6, 0.9], [0.4, -2.2, 1.1], [3, -0.4, 0.8], [-0.8, 0.8, 0.7]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#9bc23a"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${f1(r * 0.4)}" fill="#e9ff9a"/>`).join('')}`,
    scorched: (p, seed) => `<ellipse cx="0" cy="1" rx="6" ry="2.4" fill="#141010"/>${Array.from({ length: 7 }, (_, i) => { const a = hash(seed, 'e', i); return `<circle cx="${f1((a % 100) / 100 * 9 - 4.5)}" cy="${f1(((a >> 8) % 100) / 100 * 3 - 0.6)}" r=".3" fill="#ff7a2a" opacity=".8"/>`; }).join('')}<path d="M-2 0.4l-1-1.6M1.6 0.6l.8-1.8" stroke="#2a2420" stroke-width=".5"/>`,
    wired: (p, seed) => (ART[p.kind] ? ART[p.kind](p, seed) : '') + `<g stroke="#5fd0ff" stroke-width=".35" fill="none" opacity=".95"><path d="M-6 2.4h3v-2h3v1.6h3.4v-2.6h2.6"/><path d="M-4 -2h2v-2h2.4"/></g><g fill="#e6f8ff"><circle cx="-3" cy="0.4" r=".45"/><circle cx="3.4" cy="-0.6" r=".45"/><circle cx="0.4" cy="-4" r=".4"/></g><circle cx="0" cy="-1" r="6" fill="#5fd0ff" opacity=".08"/>`,
    pod: (p, seed) => (ART[p.kind] ? ART[p.kind](p, seed) : '') + `<g>${[[-2.6, -1, 1.6], [-0.2, -2.6, 1.8], [2.2, -0.8, 1.5], [0, 0.6, 1.4], [-1.4, -4, 1.2], [1.6, -3.8, 1.1]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#a8326e" stroke="#5a1036" stroke-width=".25"/><circle cx="${f1(x - r * 0.35)}" cy="${f1(y - r * 0.35)}" r="${f1(r * 0.3)}" fill="#ffd6ea" opacity=".8"/>`).join('')}</g>`
  };

  // the parts of a city that never change: ground, district patches, water, the fabric between, streets (cached)
  const cache = {};
  function base(C) {
    if (cache[C.id]) return cache[C.id];
    let s = `<defs><pattern id="wv-${C.id}" width="6" height="3" patternUnits="userSpaceOnUse"><rect width="6" height="3" fill="#183a5a"/><path d="M0 1.5q1.5-1 3 0t3 0" stroke="#2e5a82" stroke-width=".35" fill="none"/></pattern><radialGradient id="vig"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient></defs>`;
    s += `<rect x="-4" y="-4" width="108" height="108" fill="${C.ground || '#4a5546'}"/><rect x="-4" y="-4" width="108" height="108" fill="#0b111b" opacity=".22"/>`;
    // districts: soft patches of ground colour around their spaces
    C.spaces.forEach(p => { s += `<circle cx="${p.x}" cy="${p.y}" r="16" fill="${DIST[(p.d - 1) % 6]}" opacity=".7"/>`; });
    for (const poly of C.water || []) s += `<polygon points="${poly.map(p => p.join(',')).join(' ')}" fill="url(#wv-${C.id})" stroke="#4a7aa0" stroke-width=".5" stroke-linejoin="round"/>`;
    // the fabric: rooftops and trees in the gaps (never on the water, the streets or a block)
    const inWater = (x, y) => (C.water || []).some(poly => { let inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; });
    const segD = (x, y, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L)); return Math.hypot(x - a.x - t * dx, y - a.y - t * dy); };
    for (let gx = -1; gx <= 101; gx += 5.2) for (let gy = -1; gy <= 101; gy += 4.6) {
      const h = hash(C.id, gx, gy), x = gx + (h % 30) / 10 - 1.5, y = gy + ((h >> 6) % 30) / 10 - 1.5;
      if (inWater(x, y) || C.spaces.some(p => Math.hypot(p.x - x, p.y - y) < 10.5) || C.edges.some(e => segD(x, y, C.spaces[e.a], C.spaces[e.b]) < 2.6)) continue;
      if (h % 11 < 3) s += tree(x, y, 0.9 + (h % 5) / 10);
      else if (h % 11 < 5) continue;
      else { const w = 2.4 + (h % 4) * 0.5, hh = 1.6 + ((h >> 3) % 3) * 0.5; s += `<g opacity=".38">${box(x - w / 2, y + hh / 2, w, hh, 0.8, '#2e3542', '#232a34', '#3c4452')}</g>`; }
    }
    // streets: asphalt, a kerb, a dashed centre line; tunnels as dashed earth, the ferry as a dotted line on the water
    C.edges.forEach(e => {
      const a = C.spaces[e.a], b = C.spaces[e.b];
      if (e.t === 'road') s += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#151a21" stroke-width="3.8" stroke-linecap="round"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#3a414c" stroke-width="3" stroke-linecap="round"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#d9c27a" stroke-width=".25" stroke-dasharray="1.2 1.4" opacity=".7"/>`;
      else if (e.t === 'tunnel') s += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#6a4e34" stroke-width="1.1" stroke-dasharray="1.6 1.2" opacity=".85"/>`;
      else s += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#9fd0f0" stroke-width=".7" stroke-dasharray=".6 1.1" opacity=".9"/>`;
    });
    return (cache[C.id] = s);
  }
  // one block: a raised plate (edged in its owner's colour) and its art
  function block(p, sp, o) {
    o = o || {}; const seed = hash(p.n, p.name);
    const plate = { hood: '#4b5a3e', big: '#4a5262', strong: '#5a5444', under: '#3e4654', relay: '#4a5060', gate: '#454a52' }[p.kind] || '#4a5262';
    const ring = o.ring || 'rgba(0,0,0,0)';
    let s = `<g transform="translate(${p.x} ${p.y})">`;
    s += `<path d="M-7.4 3.6l1.2 1.6h13.4l1.2 -1.6z" fill="#11161d" opacity=".9"/><rect x="-7.4" y="-3.4" width="14.8" height="7" rx="1.6" fill="${sp.t === 'scorched' || sp.t === 'caved' ? '#2a2826' : plate}" stroke="${ring}" stroke-width="${o.ring ? 0.75 : 0}"/>`;
    const T = sp.t !== 'ok' && TERRAIN[sp.t] ? TERRAIN[sp.t] : null;
    s += `<g transform="translate(0 -0.6)">${T ? T(p, seed, sp, o.growCol) : (ART[p.kind] || ART.big)(p, seed)}</g>`;
    return s + '</g>';
  }
  const M = { base, block, ART, TERRAIN };
  root.LSMapArt = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
