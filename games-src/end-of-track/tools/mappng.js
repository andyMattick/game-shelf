// NODE_PATH=$(npm root -g) node tools/mappng.js out.png [nations]: a flat check picture of map.js (terrain colours,
// rivers, passes, cities, sites; with "nations", their lands and sacred hexes)
'use strict';
const MAP = require('../map.js');
const sharp = require('sharp');
const out = process.argv[2] || '/tmp/et-map.png', NAT = process.argv[3] === 'nations';
const S = 0.62; // px per km
const W = Math.round(MAP.wkm * S), H = Math.round(MAP.hkm * S);
const COL = ['#2c5d8a', '#4f86b0', '#b9c46a', '#d6c37a', '#e3d08f', '#8fbf5a', '#6f9a7a', '#b5715a', '#a99460', '#8a5a3a', '#7d6a55', '#ff40ff', '#ffffff', '#c8b98e', '#e6dcc0', '#f0ece4'];
const hx = i => { const c = i % MAP.cols, r = Math.floor(i / MAP.cols); return [MAP.hw * (c + 0.5 + (r & 1 ? 0.5 : 0)), MAP.oy + r * MAP.rh]; };
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#222"/>`;
MAP.hex.forEach((h, i) => {
  const [x, y] = hx(i); let pts = ''; for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; pts += `${((x + Math.cos(a) * MAP.r) * S).toFixed(1)},${((y + Math.sin(a) * MAP.r) * S).toFixed(1)} `; }
  let c = COL[h[0]]; if (h[3] === 2 && h[0] >= 2) c = '#3f6f3a'; else if (h[3] === 1 && h[0] >= 2) c = '#6f9a4a';
  if (NAT && h[4]) c = MAP.nations[h[4] - 1].col;
  const sh = Math.max(0.55, Math.min(1.15, 1.15 - h[1] / 500));
  svg += `<polygon points="${pts}" fill="${c}" fill-opacity="${NAT ? 0.85 : 1}" stroke="#000" stroke-opacity=".18" stroke-width=".6"/>`;
  if (!NAT) svg += `<polygon points="${pts}" fill="#000" fill-opacity="${(1 - sh).toFixed(2)}"/>`;
  if (NAT && (h[5] & 1)) svg += `<polygon points="${pts}" fill="none" stroke="#fff" stroke-width="2"/>`;
});
for (const r of MAP.rivers) svg += `<polyline points="${r.p.map(([a, b]) => (a * S).toFixed(1) + ',' + (b * S).toFixed(1)).join(' ')}" fill="none" stroke="#3a7ad8" stroke-width="${r.s}"/>`;
for (const [i, n] of MAP.passes) { const [x, y] = hx(i); svg += `<circle cx="${x * S}" cy="${y * S}" r="4" fill="#fff" stroke="#000"/><text x="${x * S + 5}" y="${y * S - 4}" font-size="9" fill="#fff">${n}</text>`; }
for (const c of MAP.cities) { const [x, y] = hx(c.hex); svg += `<rect x="${x * S - 4}" y="${y * S - 4}" width="8" height="8" fill="${c.start ? '#ff3' : '#f44'}" stroke="#000"/><text x="${x * S + 6}" y="${y * S + 4}" font-size="10" fill="#ff8">${c.name}</text>`; }
const SC = { wood: '#0a0', coal: '#000', iron: '#a33', game: '#a70' };
for (const s of MAP.sites) { const [x, y] = hx(s.hex); svg += `<circle cx="${x * S}" cy="${y * S}" r="3" fill="${SC[s.kind]}" stroke="${s.hidden ? '#f0f' : '#fff'}"/>`; }
for (const g of MAP.goal) { const [x, y] = hx(g); svg += `<circle cx="${x * S}" cy="${y * S}" r="6" fill="none" stroke="#ff0" stroke-width="2"/>`; }
svg += '</svg>';
sharp(Buffer.from(svg)).png().toFile(out).then(() => console.log('wrote', out, W, H));
