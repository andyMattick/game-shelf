// Makes src/data/geo.ts, the map's coastlines, lakes, rivers and borders, from Natural Earth's 1:50m data (public
// domain, naturalearthdata.com; licenses/NaturalEarth-public-domain.md). Run once; the output is committed.
//   node tools/make-geo.mjs <folder with ne_50m_land.geojson, ne_50m_lakes.geojson,
//                            ne_50m_rivers_lake_centerlines.geojson, ne_50m_admin_0_boundary_lines_land.geojson>
// Projection: plain equirectangular on a 1000 x 500 sheet (x = (lng + 180) / 360 * 1000, y = (90 - lat) / 180 * 500).
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
const read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const W = 1000, H = 500;
const P = ([lng, lat]) => [((lng + 180) / 360) * W, ((90 - lat) / 180) * H];

function simplify(pts, tol) { // Douglas-Peucker
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let best = -1, bi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) {
      // distance to the chord, or to the point itself when the chord is a point (a closed ring)
      const d = L < 1e-9 ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay) : Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L;
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const area = pts => { let s = 0; for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; s += x1 * y2 - x2 * y1; } return Math.abs(s / 2); };
const fmt = n => (Math.round(n * 10) / 10).toString();
function ringPath(ring, tol, closed) {
  const pts = simplify(ring.map(P), tol);
  if (closed && pts.length < 4) return '';
  let d = '', px = 0, py = 0;
  pts.forEach(([x, y], i) => {
    // relative commands keep the file small
    if (i === 0) d += `M${fmt(x)} ${fmt(y)}`;
    else { const rx = Math.round((x - px) * 10) / 10, ry = Math.round((y - py) * 10) / 10; if (rx || ry) d += `l${rx} ${ry}`; else return; }
    px = i === 0 ? Math.round(x * 10) / 10 : px + Math.round((x - px) * 10) / 10;
    py = i === 0 ? Math.round(y * 10) / 10 : py + Math.round((y - py) * 10) / 10;
  });
  return closed ? d + 'z' : d;
}
function polys(fc, tol, minArea) {
  const out = [];
  for (const f of fc.features) {
    const g = f.geometry; if (!g) continue;
    const list = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const poly of list) for (const ring of poly) { if (area(ring.map(P)) < minArea) continue; const d = ringPath(ring, tol, true); if (d) out.push(d); }
  }
  return out.join('');
}
function lines(fc, tol, filter = () => true) {
  const out = [];
  for (const f of fc.features) {
    if (!filter(f.properties || {})) continue;
    const g = f.geometry; if (!g) continue;
    const list = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const l of list) { const d = ringPath(l, tol, false); if (d.includes('l')) out.push(d); }
  }
  return out.join('');
}
const land = polys(read('ne_50m_land.geojson'), 0.12, 0.04);
const lakes = polys(read('ne_50m_lakes.geojson'), 0.12, 0.6);
const rivers = read('ne_50m_rivers_lake_centerlines.geojson');
const major = lines(rivers, 0.12, p => (p.scalerank ?? 9) <= 4);
// smaller rivers: rank 5, plus the ones the clues name (Thames, Han, Yamuna, Tiber...)
const NAMED = /^(Thames|Han|Yamuna|Tevere|Tiber|Vltava|Spree|Guadalquivir|Chao Phraya|Zeravshan|Kamo|Wei)$/i;
const minor = lines(rivers, 0.15, p => (p.scalerank ?? 9) === 5 || ((p.scalerank ?? 9) > 5 && NAMED.test(p.name || '')));
const borders = lines(read('ne_50m_admin_0_boundary_lines_land.geojson'), 0.12);
const src = `// Made by tools/make-geo.mjs from Natural Earth 1:50m data (public domain). Do not edit by hand.
// Equirectangular, on a 1000 x 500 sheet: x = (lng + 180) / 360 * 1000, y = (90 - lat) / 180 * 500.
export const GEO = {
  land: ${JSON.stringify(land)},
  lakes: ${JSON.stringify(lakes)},
  riversMajor: ${JSON.stringify(major)},
  riversMinor: ${JSON.stringify(minor)},
  borders: ${JSON.stringify(borders)}
};
`;
fs.writeFileSync(new URL('../src/data/geo.ts', import.meta.url), src);
console.log('geo.ts', src.length, 'bytes: land', land.length, 'lakes', lakes.length, 'rivers', major.length + minor.length, 'borders', borders.length);
