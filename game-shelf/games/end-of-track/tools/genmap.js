// node tools/genmap.js > map.js
// Builds the End of Track board: a pointy-top hex grid (78 x 33 = 2,574 hexes, about 31 km each) over the 1860s West
// from the Pacific to just past the Missouri, worked out from real geography:
//  - an elevation model: anchor heights (inverse-distance blend) + mountain ranges as ridgelines + domes + noise,
//    with rivers carved into valleys and lakes flattened;
//  - terrain per hex from height, local relief, rivers, lakes, deserts, marshes, woods and the named passes;
//  - nations' homelands, sacred places, resource sites (some hidden), the neutral cities and the terminals;
//  - a fine height grid (4 samples per hex width) and water/wood masks for the 3D relief.
'use strict';
const LON0 = -123.2, LON1 = -94.4, LAT0 = 36.5, LAT1 = 44.5;
const KX = 111.32 * Math.cos(40.5 * Math.PI / 180), KY = 111.0;
const WKM = (LON1 - LON0) * KX, HKM = (LAT1 - LAT0) * KY;
const P = (lon, lat) => [(lon - LON0) * KX, (LAT1 - lat) * KY]; // km from the north-west corner, x east, y south
const COLS = 78, ROWS = 33;
const HW = WKM / (COLS + 0.5);            // hex width (flat to flat), km
const R = HW / Math.sqrt(3);              // hex radius
const RH = 1.5 * R;                       // row spacing
const ROWS_FIT = Math.floor((HKM - 2 * R) / RH) + 1;
const OY = (HKM - (ROWS - 1) * RH) / 2;   // centre the rows vertically
const hexXY = (c, r) => [HW * (c + 0.5 + (r & 1 ? 0.5 : 0)), OY + r * RH];
let seed = 1864;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return hash2(xi, zi) * (1 - u) * (1 - v) + hash2(xi + 1, zi) * u * (1 - v) + hash2(xi, zi + 1) * (1 - u) * v + hash2(xi + 1, zi + 1) * u * v; }
const fbm = (x, z) => noise(x, z) * 0.5 + noise(x * 2.1 + 5.2, z * 2.1 + 1.3) * 0.3 + noise(x * 4.3 + 9.7, z * 4.3 + 3.1) * 0.2;
const ridged = (x, z) => { const a = 1 - Math.abs(noise(x, z) * 2 - 1), b = 1 - Math.abs(noise(x * 2.3 + 3.1, z * 2.3 + 7.7) * 2 - 1); return a * a * 0.6 + b * b * 0.4; };
function segDist(px, py, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((px - a[0]) * dx + (py - a[1]) * dy) / l : 0; t = clamp(t, 0, 1); return [Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t), t]; }
function polyDist(x, y, pts) { let m = 1e9, u = 0, acc = 0, best = 0; for (let i = 0; i < pts.length - 1; i++) { const [d, t] = segDist(x, y, pts[i], pts[i + 1]); const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (d < m) { m = d; best = acc + t * L; } acc += L; } return [m, acc ? best / acc : 0]; }
function chaikin(pts, n) { let p = pts.map(q => q.slice()); for (let k = 0; k < n; k++) { const o = [p[0]], L = p.length; for (let i = 0; i < L - 1; i++) { const a = p[i], b = p[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(p[L - 1]); p = o; } return p; }
const kmLL = ll => ll.map(([a, b]) => P(a, b));

// ================= ELEVATION =================
// anchor heights (m): the broad shape of the land under the ranges
const ANCH = [
  // Missouri country and the plains rising west
  [-94.5, 39.1, 260], [-95.9, 41.3, 300], [-96.5, 43.0, 380], [-94.5, 44.4, 330], [-97.5, 38.0, 420], [-98.0, 40.0, 520], [-98.5, 42.5, 600], [-97.5, 44.3, 520],
  [-99.5, 37.0, 680], [-100.0, 39.0, 750], [-100.5, 41.0, 880], [-100.5, 43.0, 760], [-101.5, 44.3, 650],
  [-101.8, 37.2, 1000], [-102.0, 39.0, 1150], [-102.5, 41.0, 1150], [-102.5, 43.0, 1000],
  [-103.6, 37.5, 1350], [-103.8, 39.2, 1500], [-104.0, 41.1, 1600], [-104.0, 42.8, 1350], [-104.5, 44.3, 1250],
  // the Rockies' parks, basins and plateaus
  [-105.0, 37.5, 2000], [-104.9, 38.8, 1850], [-105.0, 39.8, 1650], [-105.0, 40.6, 1550], [-104.9, 41.2, 1850],
  [-105.9, 41.3, 2200], [-106.0, 42.8, 1650], [-106.5, 44.0, 1400], [-106.2, 40.4, 2500], [-106.2, 39.0, 2600],
  [-107.5, 41.6, 2050], [-108.2, 41.9, 2000], [-108.5, 42.4, 2200], [-108.2, 43.3, 1650], [-108.0, 44.3, 1300],
  [-107.6, 40.4, 2000], [-108.0, 39.2, 1700], [-107.5, 38.0, 2400], [-108.9, 37.3, 2000],
  [-109.5, 41.5, 1900], [-110.0, 42.4, 2100], [-110.2, 43.4, 2100], [-110.5, 41.4, 2050], [-109.7, 40.0, 1600], [-110.5, 39.0, 1700], [-110.5, 37.5, 1600], [-111.5, 38.0, 2100],
  // Wasatch front, Salt Lake country, Snake River plain
  [-111.0, 41.9, 1950], [-111.9, 41.0, 1300], [-112.0, 40.3, 1400], [-111.9, 39.3, 1600], [-112.3, 38.0, 1800], [-112.5, 42.6, 1400], [-114.0, 42.6, 1150], [-115.8, 43.2, 950], [-116.9, 43.8, 750],
  // the Great Basin floor: high in the east, low at the Lahontan sinks
  [-113.2, 41.2, 1300], [-113.5, 40.2, 1350], [-113.5, 38.9, 1500], [-114.5, 40.8, 1700], [-114.9, 39.4, 1900], [-115.5, 40.6, 1700], [-115.5, 38.0, 1600], [-116.5, 41.6, 1600], [-116.4, 39.6, 1800], [-117.0, 38.0, 1700],
  [-117.6, 40.8, 1350], [-117.5, 39.3, 1500], [-118.5, 40.0, 1200], [-118.6, 38.5, 1350], [-119.2, 41.5, 1300], [-119.1, 40.6, 1200], [-119.7, 39.5, 1400], [-120.0, 41.8, 1500], [-121.0, 42.6, 1350], [-121.5, 43.8, 1350], [-119.5, 43.5, 1350],
  // California
  [-121.5, 38.6, 10], [-121.3, 38.0, 10], [-121.9, 39.5, 40], [-122.2, 40.5, 150], [-120.8, 37.0, 60], [-120.2, 36.6, 90], [-121.1, 38.9, 400], [-120.3, 37.6, 400],
  [-122.4, 37.8, 0], [-122.6, 38.3, 200], [-123.0, 39.2, 600], [-123.0, 40.2, 900], [-122.5, 41.2, 1000], [-122.5, 42.3, 1200], [-122.8, 43.5, 900], [-121.8, 37.3, 300]
].map(([lo, la, h]) => [...P(lo, la), h]);
function baseH(x, y) { let s = 0, w = 0; for (const [ax, ay, h] of ANCH) { const d2 = (ax - x) ** 2 + (ay - y) ** 2 + 400; const k = 1 / (d2 * d2); s += h * k; w += k; } return s / w; }

// ranges: ridgelines [lon,lat]..., crest height (m above base), half-width km (west/east may differ), sharpness
const RANGES = [
  { n: 'Front Range', p: [[-105.35, 36.6], [-105.45, 37.3], [-105.6, 38.4], [-105.65, 39.2], [-105.7, 39.8], [-105.65, 40.4], [-105.85, 40.9]], h: 2000, w: 38 },
  { n: 'Sangre de Cristo', p: [[-105.5, 35.4], [-105.45, 36.5], [-105.5, 37.3], [-105.7, 38.1], [-105.9, 38.5]], h: 1700, w: 22 },
  { n: 'Sawatch Range', p: [[-106.3, 38.3], [-106.4, 38.9], [-106.45, 39.5]], h: 1900, w: 30 },
  { n: 'Elk Mountains', p: [[-107.3, 38.8], [-106.9, 39.1]], h: 1500, w: 22 },
  { n: 'San Juan Mountains', p: [[-108.3, 37.0], [-108.0, 37.4], [-107.5, 37.75], [-106.9, 37.9]], h: 1600, w: 45 },
  { n: 'Park Range', p: [[-106.7, 40.1], [-106.75, 40.6], [-106.95, 41.2]], h: 1300, w: 24 },
  { n: 'Medicine Bow Mountains', p: [[-106.1, 40.5], [-106.25, 41.0], [-106.3, 41.5]], h: 1300, w: 22 },
  { n: 'Laramie Mountains', p: [[-105.35, 41.0], [-105.3, 41.5], [-105.5, 42.1], [-105.9, 42.5], [-106.4, 42.75]], h: 700, w: 24 },
  { n: 'Sierra Madre', p: [[-107.0, 41.0], [-107.15, 41.3]], h: 800, w: 16 },
  { n: 'Wind River Range', p: [[-110.1, 42.5], [-109.6, 43.0], [-109.15, 43.4], [-108.85, 43.65], [-108.7, 43.8]], h: 1900, w: 30 },
  { n: 'Bighorn Mountains', p: [[-107.7, 45.3], [-107.4, 44.5], [-107.0, 44.0], [-106.9, 43.7]], h: 1700, w: 26 },
  { n: 'Owl Creek Mountains', p: [[-109.0, 43.55], [-108.0, 43.4]], h: 700, w: 16 },
  { n: 'Absaroka Range', p: [[-110.1, 45.3], [-110.0, 44.5], [-109.7, 44.0], [-109.4, 43.75]], h: 1500, w: 25 },
  { n: 'Wyoming Range', p: [[-110.7, 42.1], [-110.65, 42.6], [-110.75, 43.1]], h: 1100, w: 18 },
  { n: 'Gros Ventre', p: [[-110.6, 43.4], [-110.2, 43.35]], h: 1100, w: 16 },
  { n: 'Uinta Mountains', p: [[-111.25, 40.65], [-110.8, 40.72], [-110.2, 40.78], [-109.6, 40.82]], h: 1700, w: 26 },
  { n: 'Wasatch Range', p: [[-111.55, 39.2], [-111.6, 39.8], [-111.65, 40.4], [-111.75, 40.75], [-111.82, 41.15], [-111.82, 41.6], [-111.7, 42.0]], h: 1500, w: 18, ew: 30 },
  { n: 'Bear River Range', p: [[-111.65, 41.6], [-111.6, 42.2]], h: 900, w: 16 },
  { n: 'Oquirrh Mountains', p: [[-112.2, 40.25], [-112.15, 40.7]], h: 1300, w: 11 },
  { n: 'Stansbury Mountains', p: [[-112.6, 40.25], [-112.55, 40.65]], h: 1200, w: 10 },
  { n: 'Promontory Mountains', p: [[-112.5, 41.25], [-112.5, 41.7]], h: 600, w: 10 },
  { n: 'Raft River Mountains', p: [[-113.6, 41.9], [-113.2, 41.95]], h: 900, w: 12 },
  { n: 'Deep Creek Range', p: [[-113.9, 39.7], [-113.85, 40.15]], h: 1400, w: 11 },
  { n: 'Snake Range', p: [[-114.3, 38.8], [-114.25, 39.4]], h: 1700, w: 13 },
  { n: 'Schell Creek Range', p: [[-114.65, 38.9], [-114.6, 39.9]], h: 1200, w: 11 },
  { n: 'Egan Range', p: [[-115.0, 38.6], [-114.95, 39.8]], h: 1000, w: 10 },
  { n: 'Pequop Mountains', p: [[-114.6, 40.6], [-114.55, 41.25]], h: 700, w: 9 },
  { n: 'Toano Range', p: [[-114.3, 40.9], [-114.25, 41.4]], h: 600, w: 8 },
  { n: 'Ruby Mountains', p: [[-115.65, 39.95], [-115.45, 40.4], [-115.25, 40.85]], h: 1500, w: 12 },
  { n: 'East Humboldt Range', p: [[-115.15, 40.85], [-115.0, 41.2]], h: 1200, w: 9 },
  { n: 'Independence Mountains', p: [[-116.05, 41.05], [-116.0, 41.7]], h: 1000, w: 10 },
  { n: 'Cortez Mountains', p: [[-116.4, 40.0], [-116.2, 40.6]], h: 800, w: 9 },
  { n: 'Shoshone Range', p: [[-117.1, 39.9], [-116.9, 40.6]], h: 900, w: 9 },
  { n: 'Toiyabe Range', p: [[-117.35, 38.6], [-117.15, 39.2], [-117.0, 39.7]], h: 1600, w: 12 },
  { n: 'Toquima Range', p: [[-116.85, 38.6], [-116.7, 39.2]], h: 1300, w: 9 },
  { n: 'Monitor Range', p: [[-116.45, 38.5], [-116.4, 39.2]], h: 1200, w: 9 },
  { n: 'Sonoma Range', p: [[-117.65, 40.55], [-117.45, 40.95]], h: 900, w: 8 },
  { n: 'Santa Rosa Range', p: [[-117.7, 41.35], [-117.6, 41.95]], h: 1100, w: 10 },
  { n: 'Humboldt Range', p: [[-118.25, 40.05], [-118.1, 40.55]], h: 1100, w: 8 },
  { n: 'Stillwater Range', p: [[-118.3, 39.4], [-118.0, 40.1]], h: 900, w: 9 },
  { n: 'Wassuk Range', p: [[-118.75, 38.5], [-118.7, 39.0]], h: 1500, w: 9 },
  { n: 'Virginia Range', p: [[-119.6, 39.2], [-119.45, 39.7]], h: 900, w: 10 },
  { n: 'Pine Forest Range', p: [[-118.75, 41.5], [-118.65, 41.85]], h: 1100, w: 9 },
  { n: 'Jarbidge Mountains', p: [[-115.5, 41.6], [-115.3, 42.0]], h: 1200, w: 12 },
  { n: 'Owyhee Mountains', p: [[-116.9, 42.8], [-116.6, 43.2]], h: 900, w: 16 },
  { n: 'Boise Mountains', p: [[-116.2, 43.6], [-115.6, 44.0], [-115.0, 44.3]], h: 1300, w: 40 },
  { n: 'Sawtooth Range', p: [[-115.1, 43.8], [-114.9, 44.4], [-114.8, 45.2]], h: 1600, w: 22 },
  { n: 'Lost River Range', p: [[-113.8, 43.8], [-113.4, 44.4], [-113.2, 45.0]], h: 1500, w: 16 },
  { n: 'Sierra Nevada', p: [[-118.0, 35.2], [-118.25, 36.5], [-118.55, 37.0], [-119.15, 37.7], [-119.65, 38.2], [-119.95, 38.65], [-120.25, 39.2], [-120.45, 39.65], [-120.85, 40.15], [-121.25, 40.45]], h: 2500, w: 95, ew: 18, crest: true },
  { n: 'Carson Range', p: [[-119.95, 38.75], [-119.92, 39.3]], h: 900, w: 9 },
  { n: 'Diablo Range', p: [[-120.4, 35.8], [-120.8, 36.5], [-121.4, 37.1], [-121.75, 37.6], [-121.95, 37.9]], h: 900, w: 22 },
  { n: 'Santa Cruz Mountains', p: [[-121.7, 36.95], [-122.2, 37.35], [-122.45, 37.6]], h: 700, w: 14 },
  { n: 'Coast Ranges', p: [[-122.55, 38.1], [-122.8, 38.6], [-123.05, 39.2], [-123.2, 39.9], [-123.3, 40.6], [-123.4, 41.3]], h: 1300, w: 32 },
  { n: 'Klamath Mountains', p: [[-123.3, 41.2], [-122.9, 41.7], [-123.1, 42.3]], h: 1400, w: 36 },
  { n: 'Cascade Range', p: [[-121.6, 40.6], [-122.0, 41.2], [-122.1, 42.0], [-122.05, 42.9], [-121.9, 43.9], [-121.8, 45.2]], h: 1000, w: 36 },
  { n: 'Warner Mountains', p: [[-120.25, 41.3], [-120.25, 42.1]], h: 1100, w: 12 },
  { n: 'Steens Mountain', p: [[-118.75, 42.5], [-118.55, 42.9]], h: 1400, w: 14 },
  { n: 'Flint Hills', p: [[-96.6, 37.0], [-96.55, 38.3], [-96.5, 39.6]], h: 120, w: 26 },
  { n: 'Pine Ridge', p: [[-104.3, 42.5], [-103.4, 42.7], [-102.5, 42.95]], h: 220, w: 14 },
  { n: 'Wildcat Hills', p: [[-104.0, 41.8], [-103.3, 41.7]], h: 160, w: 10 },
  { n: 'Pawnee Buttes', p: [[-104.0, 40.8], [-103.6, 40.85]], h: 80, w: 10 }
].map(r => ({ ...r, xy: chaikin(kmLL(r.p), 2) }));
// domes: [lon, lat, radius km, height m]
const DOMES = [
  { n: 'Black Hills', c: [-103.6, 44.0], r: 72, h: 1150 }, { n: 'Bear Butte', c: [-103.43, 44.47], r: 8, h: 300 },
  { n: 'Mount Shasta', c: [-122.2, 41.41], r: 22, h: 2400 }, { n: 'Lassen Peak', c: [-121.5, 40.49], r: 18, h: 1300 },
  { n: 'Mount Diablo', c: [-121.91, 37.88], r: 10, h: 600 }, { n: 'Pikes Peak', c: [-105.04, 38.84], r: 18, h: 900 },
  { n: 'Henry Mountains', c: [-110.8, 38.1], r: 18, h: 900 }, { n: 'La Sal Mountains', c: [-109.25, 38.45], r: 16, h: 1200 }
].map(d => ({ ...d, xy: P(...d.c) }));
// valleys and basins pressed down: [lon, lat, rx km, ry km, depth m]
const BASINS = [
  [-121.6, 38.8, 120, 210, 0], [-111.95, 40.7, 22, 70, -150], [-106.0, 40.6, 30, 40, -300] /* North Park */, [-105.75, 39.1, 30, 35, -250] /* South Park */,
  [-106.0, 37.7, 45, 70, -250] /* San Luis Valley */, [-108.3, 41.85, 70, 45, -120], [-111.95, 41.75, 12, 25, -200] /* Cache Valley */
].map(([lo, la, rx, ry, d]) => [...P(lo, la), rx, ry, d]);

// ================= WATER =================
// rivers: size 1 stream, 2 river, 3 great river (lon, lat, upstream to downstream)
const RIVERS = [
  { n: 'Missouri River', s: 3, p: [[-99.5, 44.5], [-100.35, 44.37], [-99.9, 44.1], [-99.4, 43.75], [-98.8, 43.2], [-98.0, 42.85], [-97.4, 42.87], [-96.9, 42.75], [-96.4, 42.5], [-96.15, 42.0], [-96.0, 41.55], [-95.9, 41.27], [-95.85, 40.9], [-95.65, 40.45], [-95.25, 40.0], [-94.9, 39.75], [-95.0, 39.5], [-94.85, 39.25], [-94.6, 39.12], [-94.4, 39.15]] },
  { n: 'Platte River', s: 2, p: [[-100.75, 41.12], [-100.0, 40.97], [-99.1, 40.68], [-98.6, 40.8], [-98.2, 41.0], [-97.4, 41.38], [-96.8, 41.2], [-96.3, 41.03], [-95.88, 41.04]] },
  { n: 'North Platte River', s: 2, p: [[-106.4, 40.6], [-106.75, 41.1], [-106.82, 41.45], [-106.9, 41.9], [-106.65, 42.45], [-106.3, 42.85], [-105.4, 42.75], [-104.9, 42.55], [-104.55, 42.2], [-103.9, 41.95], [-103.65, 41.85], [-102.8, 41.6], [-101.7, 41.2], [-100.75, 41.12]] },
  { n: 'South Platte River', s: 2, p: [[-105.6, 39.0], [-105.1, 39.4], [-104.98, 39.75], [-104.75, 40.3], [-104.4, 40.4], [-103.8, 40.25], [-103.2, 40.6], [-102.35, 41.0], [-101.5, 41.1], [-100.75, 41.12]] },
  { n: 'Loup River', s: 1, p: [[-100.5, 42.0], [-99.4, 41.75], [-98.6, 41.5], [-97.8, 41.4], [-97.4, 41.38]] },
  { n: 'Elkhorn River', s: 1, p: [[-99.0, 42.6], [-97.8, 42.15], [-96.95, 41.85], [-96.3, 41.2]] },
  { n: 'Niobrara River', s: 1, p: [[-104.2, 42.75], [-103.0, 42.6], [-101.5, 42.75], [-100.0, 42.8], [-98.9, 42.75], [-98.05, 42.75]] },
  { n: 'Republican River', s: 1, p: [[-102.5, 39.8], [-101.3, 40.1], [-100.2, 40.15], [-99.0, 40.05], [-97.6, 39.9], [-96.85, 39.05]] },
  { n: 'Smoky Hill River', s: 1, p: [[-102.8, 38.9], [-101.4, 38.85], [-99.8, 38.85], [-98.6, 38.85], [-97.65, 38.8], [-97.2, 38.95], [-96.85, 39.05]] },
  { n: 'Kansas River', s: 2, p: [[-96.85, 39.05], [-96.3, 39.2], [-95.7, 39.07], [-95.24, 38.98], [-94.6, 39.12]] },
  { n: 'Big Blue River', s: 1, p: [[-97.6, 40.8], [-96.9, 40.3], [-96.6, 39.5], [-96.55, 39.2]] },
  { n: 'Arkansas River', s: 2, p: [[-106.3, 39.2], [-106.1, 38.6], [-105.25, 38.45], [-104.6, 38.25], [-103.5, 38.05], [-102.3, 38.05], [-101.0, 37.95], [-100.0, 37.75], [-99.2, 38.1], [-98.4, 38.35], [-97.8, 38.05], [-97.3, 37.7], [-97.0, 37.0], [-96.9, 36.5]] },
  { n: 'Cheyenne River', s: 1, p: [[-104.9, 43.3], [-103.9, 43.25], [-103.2, 43.4], [-102.2, 44.0], [-101.2, 44.5]] },
  { n: 'Belle Fourche', s: 1, p: [[-105.3, 44.0], [-104.4, 44.5]] },
  { n: 'White River', s: 1, p: [[-103.4, 42.9], [-102.2, 43.6], [-101.0, 43.75], [-99.4, 43.75]] },
  { n: 'Powder River', s: 1, p: [[-106.4, 43.3], [-106.0, 43.75], [-105.9, 44.5]] },
  { n: 'Laramie River', s: 1, p: [[-105.9, 40.8], [-105.6, 41.3], [-105.5, 41.7], [-105.2, 42.0], [-104.55, 42.2]] },
  { n: 'Sweetwater River', s: 1, p: [[-109.0, 42.55], [-108.2, 42.5], [-107.4, 42.45], [-106.9, 42.45]] },
  { n: 'Wind River', s: 2, p: [[-109.9, 43.5], [-109.0, 43.2], [-108.4, 43.0], [-108.2, 43.6], [-108.15, 44.5]] },
  { n: 'Green River', s: 2, p: [[-110.1, 43.2], [-110.05, 42.6], [-109.95, 42.0], [-109.47, 41.53], [-109.4, 41.0], [-109.2, 40.85], [-109.45, 40.45], [-109.6, 40.1], [-110.1, 39.2], [-110.05, 38.6], [-109.9, 38.2], [-110.3, 37.6], [-110.9, 37.1]] },
  { n: 'Blacks Fork', s: 1, p: [[-110.6, 40.95], [-110.4, 41.3], [-109.7, 41.5], [-109.47, 41.53]] },
  { n: 'Yampa River', s: 1, p: [[-107.1, 40.35], [-107.8, 40.5], [-108.6, 40.45], [-108.95, 40.53]] },
  { n: 'Grand River', s: 2, p: [[-105.85, 40.2], [-106.4, 40.05], [-107.3, 39.55], [-108.0, 39.25], [-108.55, 39.06], [-109.1, 38.9], [-109.55, 38.6], [-109.9, 38.2]] },
  { n: 'Gunnison River', s: 1, p: [[-106.9, 38.55], [-107.6, 38.55], [-108.0, 38.75], [-108.55, 39.06]] },
  { n: 'Bear River', s: 1, p: [[-110.85, 40.75], [-110.95, 41.25], [-111.0, 41.65], [-111.2, 42.1], [-111.45, 42.55], [-111.85, 42.45], [-111.9, 41.95], [-112.1, 41.55], [-112.2, 41.35]] },
  { n: 'Weber River', s: 1, p: [[-111.05, 40.7], [-111.3, 40.9], [-111.45, 40.97], [-111.65, 41.1], [-111.95, 41.2], [-112.1, 41.25]] },
  { n: 'Provo River', s: 1, p: [[-111.2, 40.55], [-111.5, 40.45], [-111.7, 40.25]] },
  { n: 'Jordan River', s: 1, p: [[-111.85, 40.35], [-111.92, 40.75], [-112.0, 40.95]] },
  { n: 'Sevier River', s: 1, p: [[-112.2, 37.6], [-112.1, 38.4], [-112.0, 39.0], [-112.6, 39.3], [-113.05, 39.0]] },
  { n: 'Snake River', s: 3, p: [[-110.6, 43.6], [-111.4, 43.5], [-111.9, 43.4], [-112.35, 43.05], [-112.85, 42.78], [-113.6, 42.65], [-114.46, 42.56], [-115.1, 42.9], [-115.8, 42.95], [-116.5, 43.3], [-116.95, 43.8], [-117.0, 44.5]] },
  { n: 'Humboldt River', s: 1, p: [[-114.96, 41.11], [-115.4, 40.95], [-115.76, 40.83], [-116.1, 40.71], [-116.5, 40.68], [-116.93, 40.64], [-117.4, 40.85], [-117.73, 40.97], [-118.05, 40.6], [-118.3, 40.3], [-118.47, 40.18], [-118.55, 40.02]] },
  { n: 'Reese River', s: 1, p: [[-117.3, 39.0], [-117.0, 39.6], [-116.95, 40.3], [-116.93, 40.64]] },
  { n: 'Truckee River', s: 1, p: [[-120.15, 39.17], [-120.18, 39.33], [-120.0, 39.45], [-119.81, 39.53], [-119.5, 39.55], [-119.28, 39.63], [-119.45, 39.88], [-119.55, 39.95]] },
  { n: 'Carson River', s: 1, p: [[-119.85, 38.65], [-119.77, 39.0], [-119.6, 39.2], [-119.2, 39.3], [-118.75, 39.45], [-118.4, 39.75]] },
  { n: 'Walker River', s: 1, p: [[-119.4, 38.4], [-119.15, 38.85], [-118.85, 39.0], [-118.75, 38.8]] },
  { n: 'Sacramento River', s: 3, p: [[-122.4, 40.9], [-122.35, 40.58], [-122.2, 40.15], [-122.0, 39.75], [-121.95, 39.3], [-121.75, 38.95], [-121.55, 38.7], [-121.5, 38.55], [-121.6, 38.2], [-121.8, 38.06], [-122.05, 38.05]] },
  { n: 'Feather River', s: 2, p: [[-120.9, 40.1], [-121.2, 39.85], [-121.5, 39.55], [-121.6, 39.2], [-121.55, 38.8]] },
  { n: 'Yuba River', s: 1, p: [[-120.6, 39.5], [-121.0, 39.3], [-121.55, 39.13]] },
  { n: 'Bear River (California)', s: 1, p: [[-120.75, 39.25], [-121.1, 39.05], [-121.5, 38.95]] },
  { n: 'American River', s: 2, p: [[-120.35, 39.0], [-120.75, 38.92], [-121.1, 38.7], [-121.5, 38.58]] },
  { n: 'Mokelumne River', s: 1, p: [[-120.1, 38.5], [-120.6, 38.3], [-121.3, 38.15], [-121.55, 38.1]] },
  { n: 'Stanislaus River', s: 1, p: [[-119.95, 38.3], [-120.6, 37.9], [-121.2, 37.7]] },
  { n: 'Tuolumne River', s: 1, p: [[-119.6, 37.9], [-120.4, 37.65], [-120.9, 37.6], [-121.2, 37.6]] },
  { n: 'San Joaquin River', s: 2, p: [[-119.7, 37.1], [-120.5, 37.0], [-120.9, 37.3], [-121.15, 37.6], [-121.3, 37.95], [-121.6, 38.05]] },
  { n: 'Pit River', s: 1, p: [[-120.5, 41.3], [-121.2, 41.0], [-121.9, 40.85], [-122.35, 40.75]] }
].map(r => ({ ...r, xy: chaikin(kmLL(r.p), 2) }));
// lakes: ellipses [lon, lat, rx km, ry km, rot deg] (rot clockwise from east); kind 'lake' or 'sink' (marsh/salt)
const LAKES = [
  { n: 'Great Salt Lake', c: [-112.55, 41.15], rx: 52, ry: 30, rot: 50, kind: 'lake' },
  { n: 'Utah Lake', c: [-111.8, 40.21], rx: 13, ry: 9, rot: 60, kind: 'lake' },
  { n: 'Bear Lake', c: [-111.33, 41.98], rx: 7, ry: 15, rot: 0, kind: 'lake' },
  { n: 'Pyramid Lake', c: [-119.57, 40.0], rx: 8, ry: 18, rot: 20, kind: 'lake' },
  { n: 'Lake Tahoe', c: [-120.04, 39.09], rx: 9, ry: 17, rot: 0, kind: 'lake' },
  { n: 'Walker Lake', c: [-118.7, 38.7], rx: 5, ry: 13, rot: -10, kind: 'lake' },
  { n: 'Winnemucca Lake', c: [-119.35, 40.15], rx: 4, ry: 14, rot: 0, kind: 'lake' },
  { n: 'Honey Lake', c: [-120.3, 40.25], rx: 10, ry: 6, rot: 0, kind: 'lake' },
  { n: 'Goose Lake', c: [-120.4, 41.95], rx: 8, ry: 18, rot: 0, kind: 'lake' },
  { n: 'Klamath Lake', c: [-121.85, 42.4], rx: 8, ry: 18, rot: -20, kind: 'lake' },
  { n: 'Mono Lake', c: [-119.0, 38.0], rx: 10, ry: 8, rot: 0, kind: 'lake' },
  { n: 'Malheur Lake', c: [-118.85, 43.3], rx: 14, ry: 7, rot: 0, kind: 'lake' },
  { n: 'Humboldt Sink', c: [-118.55, 39.95], rx: 14, ry: 10, rot: 0, kind: 'sink' },
  { n: 'Carson Sink', c: [-118.4, 39.75], rx: 20, ry: 16, rot: 0, kind: 'sink' }
].map(l => ({ ...l, xy: P(...l.c) }));
// the ocean: coastline points (lat ascending), land is east of it
const COAST = [[-121.9, 36.5], [-121.95, 36.95], [-122.1, 36.97], [-122.4, 37.2], [-122.51, 37.5], [-122.52, 37.78], [-122.75, 37.92], [-123.0, 38.0], [-122.95, 38.25], [-123.1, 38.45], [-123.5, 38.8], [-123.75, 39.4], [-123.85, 40.0], [-124.3, 40.4], [-124.4, 44.5]];
function coastLon(lat) { for (let i = 0; i < COAST.length - 1; i++) { const a = COAST[i], b = COAST[i + 1]; if (lat >= a[1] && lat <= b[1]) return a[0] + (b[0] - a[0]) * (lat - a[1]) / (b[1] - a[1]); } return lat < 36.5 ? -121.9 : -124.4; }
// San Francisco Bay and its arms: [lon, lat, rx km, ry km, rot]
const BAY = [[-122.37, 37.8, 9, 14, 20], [-122.15, 37.58, 7, 18, -40], [-122.35, 38.03, 10, 7, 0], [-122.0, 38.08, 13, 5, 0], [-121.75, 38.07, 7, 4, 0]].map(([lo, la, rx, ry, rot]) => ({ xy: P(lo, la), rx, ry, rot }));
function inEll(x, y, e) { const a = (e.rot || 0) * Math.PI / 180, dx = x - e.xy[0], dy = y - e.xy[1], u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a); return (u / e.rx) ** 2 + (v / e.ry) ** 2; }
function water(x, y) { // 0 land, 1 lake, 2 ocean/bay, 3 sink (marsh/salt)
  const lon = LON0 + x / KX, lat = LAT1 - y / KY;
  if (lon < coastLon(lat)) return 2;
  for (const b of BAY) if (inEll(x, y, b) < 1) return 2;
  for (const l of LAKES) if (inEll(x, y, l) < 1) return l.kind === 'sink' ? 3 : 1;
  return 0;
}

// ================= the full height function (m) =================
function heightAt(x, y) {
  const lon = LON0 + x / KX, lat = LAT1 - y / KY;
  let h = baseH(x, y);
  h += (fbm(x / 60, y / 60) - 0.5) * 220 * smooth(150, 900, h) + (fbm(x / 18 + 3, y / 18) - 0.5) * 90;
  for (const [bx, by, rx, ry, d] of BASINS) { const q = ((x - bx) / rx) ** 2 + ((y - by) / ry) ** 2; if (q < 1.6) h += d * (1 - smooth(0.6, 1.6, q)); }
  if (lon > -122.3 && lon < -121.0 && lat < 40.4) { const cv = smooth(-121.0, -121.45, lon) * smooth(40.4, 40.0, lat) * smooth(-122.3, -122.05, lon); h = h * (1 - cv * 0.8); }
  let rk = 0;
  for (const Rg of RANGES) {
    const [d, u] = polyDist(x, y, Rg.xy); const wW = Rg.w, wE = Rg.ew || Rg.w;
    if (d > Math.max(wW, wE) * 1.6) continue;
    // which side of the line: east (x larger) or west
    let side = 1; { let bi = 0, bd = 1e9; for (let i = 0; i < Rg.xy.length - 1; i++) { const [dd] = segDist(x, y, Rg.xy[i], Rg.xy[i + 1]); if (dd < bd) { bd = dd; bi = i; } } const a = Rg.xy[bi], b = Rg.xy[bi + 1], cr = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); side = cr < 0 ? 1 : -1; }
    const w = side > 0 ? wE : wW;
    const end = smooth(0, 0.12, u) * smooth(1, 0.88, u);
    let prof = Math.max(0, 1 - d / w); prof = Rg.crest ? Math.pow(prof, side > 0 ? 0.8 : 1.35) : prof * prof * (3 - 2 * prof);
    const rough = 0.62 + 0.55 * ridged(x / 14 + Rg.h, y / 14);
    let hh = Rg.h * prof * end * rough;
    if (Rg.crest) { const sN = clamp((lat - 37.0) / 3.0, 0, 1); hh *= 1.15 - 0.42 * sN; }
    h += hh; rk = Math.max(rk, prof * end);
  }
  for (const D of DOMES) { const d = Math.hypot(x - D.xy[0], y - D.xy[1]); if (d < D.r * 1.3) h += D.h * Math.pow(Math.max(0, 1 - d / D.r / 1.3), 1.6) * (0.75 + 0.4 * ridged(x / 8, y / 8)); }
  // the Colorado Plateau and the badlands: cut into mesas
  const cp = smooth(140, 60, Math.hypot(...[x - P(-110.0, 38.4)[0], y - P(-110.0, 38.4)[1]].map(v => v / 1.4)));
  if (cp > 0) { const m = smooth(0.45, 0.55, fbm(x / 22, y / 22)); h += cp * (m * 260 - 120); }
  // rivers carve valleys
  for (const Rv of RIVERS) {
    const [d] = polyDist(x, y, Rv.xy); const flat = Rv.s === 3 ? 6 : Rv.s === 2 ? 4 : 2.5, side = Rv.s === 3 ? 26 : Rv.s === 2 ? 20 : 14;
    if (d > flat + side * 1.4) continue;
    const k = 1 - smooth(flat, flat + side, d); const depth = Rv.s === 3 ? 90 : Rv.s === 2 ? 70 : 45;
    h -= k * (depth + Math.min(350, Math.max(0, h - 1400) * 0.18));
  }
  return Math.max(-30, h);
}

// ================= the hex grid =================
const N = COLS * ROWS;
const id = (c, r) => r * COLS + c;
const NB = [[[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]], [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]]]; // even rows, odd rows
function neighbors(i) { const c = i % COLS, r = (i / COLS) | 0, o = []; for (const [dc, dr] of NB[r & 1]) { const cc = c + dc, rr = r + dr; if (cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS) o.push(id(cc, rr)); } return o; }
const T = { ocean: 0, lake: 1, plains: 2, short: 3, sand: 4, valley: 5, marsh: 6, bad: 7, hills: 8, canyon: 9, mtn: 10, pass: 11, peaks: 12, basin: 13, alkali: 14, salt: 15 };
const HEX = [];
// sample each hex: centre + 6 points at 0.6 R + 6 corners at 0.95 R
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const [x, y] = hexXY(c, r), S = [];
  S.push([x, y]); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; S.push([x + Math.cos(a) * R * 0.55, y + Math.sin(a) * R * 0.55]); S.push([x + Math.cos(a) * R * 0.92, y + Math.sin(a) * R * 0.92]); }
  const hs = S.map(([a, b]) => heightAt(a, b)), ws = S.map(([a, b]) => water(a, b));
  const lon = LON0 + x / KX, lat = LAT1 - y / KY;
  HEX.push({ c, r, x, y, lon, lat, h: hs[0], hmax: Math.max(...hs), hmin: Math.min(...hs), wat: ws, hs });
}
// rivers through hexes
for (const Rv of RIVERS) {
  const pts = []; for (let i = 0; i < Rv.xy.length - 1; i++) { const a = Rv.xy[i], b = Rv.xy[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += 3) pts.push([a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]); }
  pts.push(Rv.xy[Rv.xy.length - 1]);
  for (const H of HEX) { let m = 1e9; for (const p of pts) { const d = Math.hypot(p[0] - H.x, p[1] - H.y); if (d < m) m = d; } if (m < R * 0.62) { H.river = Math.max(H.river || 0, Rv.s); (H.rnames = H.rnames || []).push(Rv.n); } }
}
// named areas
const AREAS = {
  sand: [[-101.0, 42.05, 190, 70]],
  bad: [[-102.3, 43.75, 55, 25], [-108.4, 41.9, 55, 35], [-103.75, 42.5, 25, 18], [-109.85, 41.15, 30, 22], [-110.0, 40.0, 40, 20], [-104.4, 44.25, 30, 25], [-110.4, 39.55, 55, 16]],
  alkali: [[-118.7, 39.65, 35, 22], [-119.1, 40.85, 40, 35], [-119.85, 40.6, 22, 22], [-116.0, 38.4, 45, 30], [-118.2, 38.3, 40, 30], [-113.15, 39.35, 35, 30], [-108.6, 42.05, 35, 22], [-119.4, 42.0, 40, 30]],
  salt: [[-113.55, 40.75, 55, 45], [-113.1, 38.95, 22, 18], [-112.85, 41.85, 18, 12]],
  marsh: [[-118.55, 39.92, 20, 16], [-118.4, 39.75, 22, 18], [-121.65, 38.15, 28, 16], [-112.15, 41.5, 14, 10], [-121.75, 39.3, 18, 30], [-98.9, 40.7, 24, 10], [-119.05, 43.25, 25, 12], [-112.65, 40.75, 14, 10]],
  woodsFlat: [[-95.9, 41.4, 40, 120], [-94.9, 39.4, 40, 80], [-96.6, 39.6, 25, 40], [-121.1, 39.0, 35, 70], [-120.6, 38.2, 35, 70], [-121.6, 40.7, 40, 40], [-103.6, 44.0, 60, 70]]
};
const inArea = (H, list) => list.some(([lo, la, rx, ry]) => { const [ax, ay] = P(lo, la); return ((H.x - ax) / rx) ** 2 + ((H.y - ay) / ry) ** 2 < 1; });
// passes: [name, lon, lat, tunnel work (0 none, 1 summit tunnel)]; the pass hex is forced to 'pass' terrain
const PASSES = [
  ['Sherman Summit', -105.4, 41.15, 0], ['Bridger Pass', -107.5, 41.42, 0], ['South Pass', -108.9, 42.36, 0], ['Berthoud Pass', -105.78, 39.8, 1],
  ['Tennessee Pass', -106.3, 39.36, 0], ['Marshall Pass', -106.25, 38.39, 1], ['La Veta Pass', -105.2, 37.6, 0], ['Soldier Summit', -111.08, 39.93, 0],
  ['Echo Canyon', -111.35, 41.0, 0], ['Weber Canyon', -111.65, 41.12, 0], ['Pequop Summit', -114.6, 41.0, 0], ['Donner Pass', -120.33, 39.32, 1],
  ['Beckwourth Pass', -120.03, 39.79, 0], ['Henness Pass', -120.55, 39.5, 0], ['Carson Pass', -119.99, 38.69, 1], ['Sonora Pass', -119.64, 38.33, 1],
  ['Altamont Pass', -121.66, 37.73, 0], ['Muddy Pass', -106.65, 40.38, 0], ['Rabbit Ears Pass', -106.65, 40.4, 0], ['Raft River Narrows', -113.2, 42.1, 0],
  ['Wind River Gap', -108.0, 43.4, 0], ['Laramie Gap', -105.9, 42.4, 0], ['Antelope Pass', -116.55, 40.0, 0], ['Emigrant Pass', -116.3, 40.7, 0],
  ['Ebbetts Pass', -119.83, 38.54, 1], ['Fredonyer Pass', -120.8, 40.35, 0]
];
const passHex = new Map();
for (const [n, lo, la, tun] of PASSES) { const [x, y] = P(lo, la); let best = null, bd = 1e9; for (const H of HEX) { const d = Math.hypot(H.x - x, H.y - y); if (d < bd) { bd = d; best = H; } } if (!passHex.has(best.r * COLS + best.c)) passHex.set(best.r * COLS + best.c, { n, tun }); }

// classify
for (const H of HEX) {
  const i = H.r * COLS + H.c, wc = [0, 0, 0, 0]; for (const w of H.wat) wc[w]++;
  const relief = H.hmax - H.hmin, lon = H.lon, lat = H.lat;
  H.rel = relief;
  let t;
  if (wc[2] >= 7) t = T.ocean;
  else if (wc[1] >= 7) t = T.lake;
  else if (wc[3] >= 5) t = inArea(H, AREAS.salt) || lon > -118.5 ? T.salt : T.marsh;
  else {
    const hi = H.h, top = H.hmax, alpine = top > 3500 || (lon < -118 && top > 2800);
    if (relief > 900 && alpine) t = H.river ? T.canyon : T.peaks;
    else if (relief > 650 || hi > 2500) t = H.river && hi < 2300 ? T.canyon : T.mtn;
    else if (relief > 330 || (hi > 2100 && relief > 220)) t = (H.river && relief > 420) ? T.canyon : T.hills;
    else if (inArea(H, AREAS.marsh)) t = T.marsh;
    else if (inArea(H, AREAS.salt)) t = T.salt;
    else if (inArea(H, AREAS.alkali)) t = T.alkali;
    else if (inArea(H, AREAS.bad)) t = T.bad;
    else if (inArea(H, AREAS.sand)) t = T.sand;
    else if (lon < -120.9 && hi < 260) t = T.valley;
    else if ((lon > -112.15 && lon < -111.6 && lat > 39.9 && lat < 42.0 && hi < 1600) || (lon > -112 && lon < -111.7 && lat > 41.6 && lat < 42.2)) t = T.valley;
    else if (lon < -119.7 && lon < -120.0 + (lat - 38.5) * -0.35 + 0.3) t = hi < 320 ? T.valley : T.short; // California's foothill grass, west of the Sierra crest
    else if (lon < -111.5 && lon > -121) t = T.basin;
    else if (lon > -98.6) t = T.plains;
    else if (lon > -105.2) t = T.short;
    else t = lat > 43.2 || (lon < -107 && lat > 41) ? T.basin : T.short;
    // the Great Basin north of 42 and the Snake plain read as basin; the Wyoming basins as basin/shortgrass
    if (t === T.short && lon < -106.5 && hi > 1800) t = T.basin;
  }
  const ph = passHex.get(i);
  if (ph && t >= T.hills && t <= T.peaks) { t = T.pass; H.pass = ph.n; H.tun = ph.tun; }
  else if (ph && t !== T.ocean && t !== T.lake) { H.pass = ph.n; H.tun = 0; if (t === T.canyon) {} else if (t !== T.pass) { /* an easy pass: keep the open terrain */ } }
  H.t = t;
}
// a canyon pass (Weber, Echo) keeps the canyon
for (const H of HEX) if (H.pass && /Canyon/.test(H.pass)) H.t = T.canyon;
// woods: mountain forests between 1700 and 3200 m (2800 in the Sierra west slope from 600 m), the Black Hills, and the
// river-bottom hardwoods by the Missouri; none in the deserts
for (const H of HEX) {
  if (H.t <= T.lake) { H.wood = 0; continue; }
  const lon = H.lon, h = H.h; let w = 0;
  const sierraW = lon > -121.4 && lon < -119.9 && H.lat > 37.4 && H.lat < 40.8 && h > 500 && h < 2900 && lon < -120.0 + (H.lat - 38.5) * -0.35 + 0.6;
  const rockies = lon > -112 && lon < -104.9 && h > 2150 && h < 3300 && (H.t >= T.hills && H.t <= T.peaks || H.t === T.pass);
  const coast = lon < -121.9 && h > 450 && H.lat > 37.0;
  const cascade = lon < -120.8 && H.lat > 40.4 && h > 1300;
  const bh = Math.hypot(...[H.x - P(-103.6, 44.0)[0], H.y - P(-103.6, 44.0)[1]]) < 60;
  const ruby = (H.t === T.mtn || H.t === T.peaks) && lon < -112 && lon > -118.5 && h > 2500;
  if (sierraW || rockies || coast || cascade || bh) w = 2; else if (ruby || inArea(H, AREAS.woodsFlat)) w = 1;
  if (H.t === T.peaks && h > 3300) w = 0;
  if ([T.alkali, T.salt, T.bad, T.sand].includes(H.t)) w = 0;
  H.wood = w;
}

// ================= nations =================
const NATIONS = [
  { k: 'lakota', name: 'Lakota', inf: 8, mood: -2, col: '#b8442e', lodge: 'tipi', leader: 'Red Cloud and Spotted Tail', goal: 'Keep the buffalo of the Powder River country. Paha Sapa, the Black Hills, is sacred.', land: [[-101.5, 43.5, 330, 140], [-105.5, 43.6, 170, 110]] },
  { k: 'cheyenne', name: 'Cheyenne', inf: 7, mood: -2, col: '#c9762a', lodge: 'tipi', leader: 'Black Kettle', goal: 'Hold the hunting grounds of the Republican and the Smoky Hill. The herds are their life.', land: [[-100.6, 39.4, 260, 175]] },
  { k: 'arapaho', name: 'Arapaho', inf: 5, mood: 0, col: '#a85a8a', lodge: 'tipi', leader: 'Little Raven', goal: 'Keep the Front Range and the Laramie Plains; trade on fair terms.', land: [[-104.4, 40.6, 120, 170]] },
  { k: 'kiowa', name: 'Kiowa', inf: 6, mood: -1, col: '#8a5a2a', lodge: 'tipi', leader: 'Dohasan', goal: 'Keep the buffalo range below the Arkansas.', land: [[-100.0, 36.9, 250, 90]] },
  { k: 'pawnee', name: 'Pawnee', inf: 3, mood: 3, col: '#5a8a4a', lodge: 'earth', leader: 'the Pawnee chiefs', goal: 'Safety for their earth-lodge villages on the Loup; long friends of the survey parties.', land: [[-98.4, 41.6, 100, 60]] },
  { k: 'shoshone', name: 'Shoshone', inf: 6, mood: 2, col: '#3f7f9a', lodge: 'tipi', leader: 'Washakie', goal: 'Peace and trade, and the Wind River country made secure for Washakie\'s people.', land: [[-109.4, 42.3, 170, 120], [-116.0, 40.6, 200, 140], [-112.8, 42.5, 110, 60]] },
  { k: 'ute', name: 'Ute', inf: 5, mood: 0, col: '#7a6a3a', lodge: 'tipi', leader: 'Ouray', goal: 'Keep the mountain parks and the hunting valleys.', land: [[-107.8, 38.8, 200, 160], [-110.3, 40.0, 90, 50]] },
  { k: 'goshute', name: 'Goshute', inf: 2, mood: 0, col: '#9a7a5a', lodge: 'brush', leader: 'the Goshute elders', goal: 'Water is life here: the springs of Deep Creek must stay clean.', land: [[-113.8, 40.0, 100, 90]] },
  { k: 'paiute', name: 'Paiute', inf: 5, mood: -1, col: '#4a7a6a', lodge: 'brush', leader: 'Numaga and Winnemucca', goal: 'Protect Pyramid Lake\'s fishery and the Truckee.', land: [[-118.9, 40.0, 130, 170], [-118.9, 42.6, 120, 80]] },
  { k: 'washoe', name: 'Washoe', inf: 3, mood: 0, col: '#6a8a4a', lodge: 'bark', leader: 'the Washoe families', goal: 'Da ow (Lake Tahoe) and the pine-nut forests that feed them.', land: [[-119.95, 38.95, 40, 60]] }
];
for (const H of HEX) {
  if (H.t <= T.lake) continue; let best = -1, bq = 1;
  NATIONS.forEach((Nn, k) => { for (const [lo, la, rx, ry] of Nn.land) { const [ax, ay] = P(lo, la); const q = ((H.x - ax) / rx) ** 2 + ((H.y - ay) / ry) ** 2; if (q < bq) { bq = q; best = k; } } });
  if (best >= 0) H.nat = best + 1;
}
// sacred places: Paha Sapa (the Black Hills core), Bear Butte, Da ow (Tahoe's shores), Pyramid Lake's shores
const SACRED = [[-103.6, 44.0, 40, 1], [-103.43, 44.47, 12, 1], [-120.04, 39.09, 22, 10], [-119.57, 40.0, 20, 9]];
for (const H of HEX) { if (H.t <= T.lake) continue; for (const [lo, la, rad, nat] of SACRED) { const [ax, ay] = P(lo, la); if (Math.hypot(H.x - ax, H.y - ay) < rad + R * 0.5) { H.sacred = 1; H.nat = nat; } } }
// buffalo range: plains hexes of the plains nations (track there wears down their influence)
for (const H of HEX) if (H.nat && [1, 2, 3, 4].includes(H.nat) && [T.plains, T.short, T.sand].includes(H.t)) H.buff = 1;

// ================= cities, terminals, goals, sites, town names =================
const nearest = (lo, la, ok) => { const [x, y] = P(lo, la); let best = null, bd = 1e9; for (const H of HEX) { if (ok && !ok(H)) continue; const d = Math.hypot(H.x - x, H.y - y); if (d < bd) { bd = d; best = H; } } return best; };
const landOk = H => H.t > T.lake;
const CITIES = [
  ['Omaha', -95.94, 41.26, 3, 'E1'], ['Kansas City', -94.6, 39.1, 2, 'E2'], ['Sacramento', -121.49, 38.58, 2, 'W1'], ['Stockton', -121.29, 37.96, 2, 'W2'],
  ['Denver', -104.99, 39.74, 3], ['Salt Lake City', -111.89, 40.76, 4], ['Ogden', -111.97, 41.22, 2], ['Provo', -111.66, 40.23, 2], ['Virginia City', -119.65, 39.31, 4],
  ['Carson City', -119.77, 39.16, 2], ['Placerville', -120.8, 38.73, 2], ['Marysville', -121.59, 39.15, 2], ['Boise', -116.2, 43.62, 2], ['Fort Laramie', -104.55, 42.2, 1],
  ['Fort Bridger', -110.39, 41.32, 1], ['Lawrence', -95.24, 38.97, 1], ['Topeka', -95.68, 39.05, 1], ['Pueblo', -104.61, 38.25, 2], ['Central City', -105.51, 39.8, 2], ['Austin', -117.07, 39.49, 2],
  ['Fort Kearny', -98.98, 40.64, 2], ['Fort Hall', -112.44, 43.03, 1], ['Fort Riley', -96.79, 39.06, 1], ['Columbus', -97.37, 41.43, 2]
];
const cities = [];
for (const [n, lo, la, tr, start] of CITIES) { const H = nearest(lo, la, landOk); if (H.city != null) continue; H.city = cities.length; cities.push({ name: n, hex: H.r * COLS + H.c, traffic: tr, start: start || null }); }
const starts = {}; for (const c of cities) if (c.start) starts[c.start] = c.hex;
// the Pacific goal: the terminals and the bay shore
const goal = new Set([starts.W1, starts.W2]);
for (const H of HEX) { if (H.t <= T.lake) continue; const i = H.r * COLS + H.c; if (neighbors(i).some(j => HEX[j].t === T.ocean) && H.lat < 38.3 && H.lat > 37.3) goal.add(i); }
for (const H of HEX) { const i = H.r * COLS + H.c; if (H.t > T.lake && H.lon < -121.2 && H.lat < 38.7 && H.lat > 37.6 && neighbors(i).some(j => goal.has(j))) { /* keep the goal tight */ } }
// resource sites
const SITES = [
  // [kind, name, lon, lat, hidden, prebuilt price]
  ['wood', 'Missouri bottoms', -95.85, 41.45, 0, 12], ['wood', 'Leavenworth timber', -94.95, 39.35, 0], ['wood', 'Black Hills pine', -103.75, 43.9, 0], ['wood', 'Laramie tie camps', -105.45, 41.35, 0],
  ['wood', 'Medicine Bow tie hacks', -106.3, 41.25, 0], ['wood', 'Uinta timber', -110.6, 40.75, 0], ['wood', 'Wasatch timber', -111.55, 40.6, 0], ['wood', 'Dutch Flat', -120.84, 39.2, 0, 12],
  ['wood', 'Truckee pines', -120.15, 39.35, 0], ['wood', 'Placer woods', -120.7, 38.85, 0], ['wood', 'Front Range pine', -105.4, 39.5, 0], ['wood', 'Wind River timber', -109.6, 42.9, 0],
  ['wood', 'Ruby Mountains pine', -115.45, 40.45, 0], ['wood', 'Feather River pine', -121.0, 39.95, 0], ['wood', 'Stanislaus woods', -120.3, 38.1, 0], ['wood', 'Boise pine', -115.9, 43.85, 0],
  ['coal', 'Carbon', -106.37, 41.86, 0, 10], ['coal', 'Mount Diablo', -121.86, 37.95, 0, 10], ['coal', 'Leavenworth coal', -95.0, 39.25, 0], ['coal', 'Boulder field', -105.15, 40.05, 0],
  ['coal', 'Canon City coal', -105.25, 38.4, 0], ['coal', 'Rock Springs', -109.2, 41.6, 1], ['coal', 'Almy', -110.98, 41.3, 1], ['coal', 'Coalville', -111.4, 40.92, 1],
  ['coal', 'Hanna', -106.56, 41.87, 1], ['coal', 'Kemmerer', -110.54, 41.79, 1], ['coal', 'Ione lignite', -120.93, 38.35, 1],
  ['iron', 'Iron Mountain', -105.25, 41.6, 1], ['iron', 'Atlantic City', -108.73, 42.5, 1], ['iron', 'Iron Springs', -113.2, 37.7, 0], ['iron', 'Canon City iron', -105.3, 38.5, 1], ['iron', 'Sierra iron', -120.95, 39.4, 1],
  ['game', 'Republican herds', -101.0, 40.0, 0], ['game', 'Platte forks herds', -101.6, 41.3, 0], ['game', 'Powder River herds', -105.6, 43.8, 0], ['game', 'Smoky Hill herds', -100.0, 38.8, 0],
  ['game', 'Sandhills herds', -100.6, 42.3, 0], ['game', 'Laramie Plains antelope', -105.95, 41.55, 0], ['game', 'Green River elk', -109.85, 42.0, 0], ['game', 'Ruby Valley deer', -115.3, 40.2, 0],
  ['game', 'Bear River valley', -111.4, 42.3, 0], ['game', 'Sacramento elk', -121.85, 39.1, 0], ['game', 'Arkansas herds', -101.5, 38.0, 0]
];
const sites = [];
for (const [kind, name, lo, la, hidden, price] of SITES) { const H = nearest(lo, la, h => landOk(h) && h.site == null && h.city == null); H.site = sites.length; sites.push({ kind, name, hex: H.r * COLS + H.c, hidden: !!hidden, sale: price || 0 }); }
// historical town names for towns players found: [name, lon, lat]
const TOWNS = [
  ['Fremont', -96.5, 41.43], ['Grand Island', -98.34, 40.92], ['Kearney', -99.08, 40.7], ['Plum Creek', -99.75, 40.78], ['North Platte', -100.77, 41.12], ['Ogallala', -101.72, 41.13],
  ['Julesburg', -102.26, 40.99], ['Sidney', -102.98, 41.14], ['Pine Bluffs', -104.07, 41.18], ['Cheyenne', -104.82, 41.14], ['Laramie', -105.59, 41.31], ['Medicine Bow', -106.2, 41.9], ['Benton', -107.0, 41.75],
  ['Rawlins', -107.24, 41.79], ['Creston', -107.75, 41.72], ['Point of Rocks', -108.78, 41.68], ['Green River', -109.47, 41.53], ['Bryan', -109.7, 41.55], ['Granger', -109.97, 41.59], ['Bear River City', -110.95, 41.33],
  ['Evanston', -110.96, 41.27], ['Echo', -111.44, 40.97], ['Uintah', -111.92, 41.14], ['Corinne', -112.11, 41.55], ['Promontory', -112.55, 41.62], ['Kelton', -113.12, 41.75], ['Terrace', -113.5, 41.5],
  ['Lucin', -113.9, 41.35], ['Toano', -114.28, 41.1], ['Wells', -114.96, 41.11], ['Halleck', -115.45, 40.95], ['Elko', -115.76, 40.83], ['Carlin', -116.1, 40.71], ['Palisade', -116.2, 40.6], ['Battle Mountain', -116.93, 40.64],
  ['Golconda', -117.49, 40.95], ['Winnemucca', -117.73, 40.97], ['Mill City', -118.06, 40.68], ['Lovelock', -118.47, 40.18], ['Humboldt Wells', -118.2, 40.3], ['Wadsworth', -119.28, 39.63], ['Reno', -119.81, 39.53],
  ['Verdi', -119.99, 39.52], ['Truckee', -120.18, 39.33], ['Cisco', -120.55, 39.31], ['Emigrant Gap', -120.67, 39.3], ['Dutch Flat', -120.84, 39.2], ['Colfax', -120.95, 39.1], ['Auburn', -121.08, 38.9], ['Roseville', -121.29, 38.75],
  ['Lathrop', -121.28, 37.82], ['Livermore', -121.77, 37.68], ['Oakland', -122.27, 37.8], ['Vallejo', -122.25, 38.1], ['Davis', -121.74, 38.54], ['Woodland', -121.77, 38.68], ['Chico', -121.84, 39.73], ['Oroville', -121.56, 39.51],
  ['Lawrence', -95.24, 38.97], ['Junction City', -96.83, 39.03], ['Abilene', -97.21, 38.92], ['Salina', -97.61, 38.84], ['Ellsworth', -98.23, 38.73], ['Hays', -99.33, 38.88], ['Wallace', -101.59, 38.91], ['Kit Carson', -102.79, 38.76],
  ['Hugo', -103.47, 39.13], ['Deer Trail', -104.04, 39.62], ['Greeley', -104.71, 40.42], ['Evans', -104.69, 40.38], ['Golden', -105.22, 39.76], ['Boulder', -105.27, 40.01], ['Fort Collins', -105.08, 40.59],
  ['Georgetown', -105.7, 39.71], ['Hot Sulphur Springs', -106.1, 40.07], ['Kremmling', -106.39, 40.06], ['Steamboat', -106.83, 40.48], ['Craig', -107.55, 40.52], ['Meeker', -107.91, 40.04], ['Rangely', -108.8, 40.09],
  ['Vernal', -109.53, 40.46], ['Duchesne', -110.4, 40.16], ['Heber', -111.41, 40.51], ['Park City', -111.5, 40.65], ['Lehi', -111.85, 40.39], ['Tooele', -112.3, 40.53], ['Nephi', -111.84, 39.71], ['Fillmore', -112.32, 38.97],
  ['Salida', -106.0, 38.53], ['Leadville', -106.29, 39.25], ['Canon City', -105.24, 38.44], ['Colorado City', -104.88, 38.85], ['Las Animas', -103.22, 38.07], ['La Junta', -103.54, 37.98], ['Dodge City', -100.02, 37.75],
  ['Great Bend', -98.76, 38.36], ['Hutchinson', -97.93, 38.06], ['Newton', -97.35, 38.05], ['Wichita', -97.34, 37.69], ['Emporia', -96.18, 38.4], ['Council Grove', -96.49, 38.66], ['Marysville', -96.65, 39.84], ['Beatrice', -96.75, 40.27],
  ['Lincoln', -96.7, 40.81], ['Nebraska City', -95.86, 40.68], ['Hastings', -98.39, 40.59], ['Red Cloud', -98.52, 40.09], ['McCook', -100.63, 40.2], ['Atwood', -101.04, 39.81], ['Yuma', -102.72, 40.12], ['Sterling', -103.21, 40.63],
  ['Fort Morgan', -103.8, 40.25], ['Scottsbluff', -103.66, 41.87], ['Torrington', -104.18, 42.06], ['Douglas', -105.38, 42.76], ['Casper', -106.31, 42.85], ['Lander', -108.73, 42.83], ['Atlantic City', -108.73, 42.5],
  ['Rock Springs', -109.2, 41.59], ['Kemmerer', -110.54, 41.79], ['Montpelier', -111.3, 42.32], ['Soda Springs', -111.6, 42.65], ['Pocatello', -112.44, 42.87], ['American Falls', -112.86, 42.78], ['Burley', -113.79, 42.54],
  ['Twin Falls', -114.46, 42.56], ['Glenns Ferry', -115.3, 42.95], ['Mountain Home', -115.69, 43.13], ['Caldwell', -116.69, 43.66], ['Ontario', -116.96, 44.03], ['Valentine', -100.55, 42.87], ['Chadron', -103.0, 42.83],
  ['Rapid City', -103.23, 44.08], ['Hot Springs', -103.47, 43.43], ['Belle Fourche', -103.85, 44.67], ['Gillette', -105.5, 44.29], ['Buffalo', -106.7, 44.35], ['Pierre', -100.35, 44.37], ['Yankton', -97.4, 42.87],
  ['Sioux City', -96.4, 42.5], ['Norfolk', -97.42, 42.03], ['Ainsworth', -99.86, 42.55], ['Broken Bow', -99.64, 41.4], ['Ord', -98.93, 41.6], ['Austin', -117.07, 39.49], ['Eureka', -115.96, 39.51], ['Ely', -114.89, 39.25],
  ['Hamilton', -115.49, 39.25], ['Tybo', -116.39, 38.37], ['Belmont', -116.88, 38.59], ['Ione', -117.59, 38.95], ['Fallon', -118.77, 39.47], ['Yerington', -119.16, 38.99], ['Hawthorne', -118.64, 38.52], ['Bridgeport', -119.23, 38.26],
  ['Markleeville', -119.78, 38.69], ['Genoa', -119.84, 39.0], ['Susanville', -120.65, 40.42], ['Quincy', -120.95, 39.94], ['Downieville', -120.83, 39.56], ['Nevada City', -121.02, 39.26], ['Grass Valley', -121.06, 39.22],
  ['Jackson', -120.77, 38.35], ['Sonora', -120.38, 37.98], ['Modesto', -121.0, 37.64], ['Merced', -120.48, 37.3], ['Tracy', -121.43, 37.74], ['Lodi', -121.27, 38.13], ['Galt', -121.3, 38.25], ['Folsom', -121.18, 38.68],
  ['Alturas', -120.54, 41.49], ['Cedarville', -120.17, 41.53], ['Lakeview', -120.35, 42.19], ['Burns', -119.05, 43.59], ['Jordan Valley', -117.05, 42.98], ['McDermitt', -117.72, 41.99], ['Paradise Valley', -117.53, 41.49]
];
const townNames = [];
for (const [n, lo, la] of TOWNS) { const [x, y] = P(lo, la); let best = null, bd = 1e9; for (const H of HEX) { if (H.t <= T.lake) continue; const d = Math.hypot(H.x - x, H.y - y); if (d < bd) { bd = d; best = H; } } if (bd < R * 1.6) townNames.push([n, best.r * COLS + best.c]); }

// ================= what the land holds: visible features, regions, freight contracts =================
// features anyone can see on the map (the survey parties' maps, the emigrant guides): [code, name, lon, lat]
//  coal: a coal seam at the surface (track on or next to it: +1 coal a turn) · timber: a timber stand (+1 timber and
//  +1 ties a turn; the hex itself needs 1 less timber) · spring: good water (the hex and its neighbours need no water
//  stock; +1 water a turn) · hot: hot springs (camp morale) · fort: an army post (raids near it are rarer) · post: a
//  trading post (trade with the nations without food) · mine: a mining camp (ore freight) · mormon: a Mormon settlement
//  (+2 food a turn) · mission: a mission (morale +1 a round once linked) · butte: a landmark (excursion traffic +$1k) ·
//  quarry: building stone (bridges within 3 hexes need 1 less timber) · cattle: a cattle trailhead (cattle freight)
const FEATS = [
  ['coal', 'Carbon County outcrop', -106.6, 41.65], ['coal', 'Bitter Creek seam', -108.6, 41.55], ['coal', 'Point of Rocks seam', -108.9, 41.75], ['coal', 'Bear River seam', -110.9, 41.15],
  ['coal', 'Weber coal', -111.2, 41.05], ['coal', 'Erie seam', -105.05, 40.05], ['coal', 'Trinidad seam', -104.5, 37.4], ['coal', 'Spring Valley coal', -110.3, 41.45], ['coal', 'Lyman seam', -110.3, 41.15],
  ['coal', 'Muddy Creek seam', -107.4, 41.35], ['coal', 'Canon coal bank', -105.0, 38.35], ['coal', 'Mount Diablo seam', -121.75, 38.0], ['coal', 'Kansas lignite', -95.7, 38.8],
  ['timber', 'Platte cottonwoods', -99.2, 40.75], ['timber', 'Big Blue oaks', -96.7, 39.6], ['timber', 'Kaw bottoms timber', -96.0, 39.15], ['timber', 'Black Hills stand', -103.4, 43.7], ['timber', 'Sherman pines', -105.35, 41.15],
  ['timber', 'Medicine Bow stand', -106.2, 41.2], ['timber', 'Uinta north slope', -110.6, 40.95], ['timber', 'Wasatch stand', -111.5, 40.85], ['timber', 'Truckee meadows pine', -120.05, 39.45], ['timber', 'Sierra sugar pine', -120.6, 39.1],
  ['timber', 'Pinon hills', -117.2, 39.3], ['timber', 'Front Range stand', -105.3, 39.95], ['timber', 'Wind River stand', -109.0, 42.7], ['timber', 'Boise forest', -115.8, 43.6],
  ['spring', 'Cold Springs', -117.7, 39.4], ['spring', 'Deep Creek', -113.9, 40.0], ['spring', 'Ruby Valley springs', -115.25, 40.35], ['spring', 'Humboldt Wells', -114.95, 41.1], ['spring', 'Big Spring', -102.07, 41.06],
  ['spring', 'Lone Tree spring', -114.4, 41.0], ['spring', 'Antelope Springs', -112.9, 39.5], ['spring', 'Sulphur Springs', -107.1, 41.5], ['spring', 'Granite Wells', -116.0, 40.6], ['spring', 'Ragtown', -118.8, 39.5],
  ['spring', 'Mud Springs', -103.2, 41.6], ['spring', 'Point of the Mountain spring', -119.25, 40.1], ['spring', 'Snake Creek', -114.1, 39.0],
  ['hot', 'Hot Sulphur Springs', -106.1, 40.07], ['hot', 'Steamboat Springs', -106.83, 40.48], ['hot', 'Soda Springs', -111.6, 42.65], ['hot', 'Brady\'s Hot Springs', -119.0, 39.8], ['hot', 'Warm Springs', -103.47, 43.43],
  ['fort', 'Fort McPherson', -100.6, 41.0], ['fort', 'Fort Sedgwick', -102.25, 40.95], ['fort', 'Fort Sanders', -105.57, 41.28], ['fort', 'Fort Halleck', -106.4, 41.6], ['fort', 'Fort Hays', -99.3, 38.88],
  ['fort', 'Fort Wallace', -101.6, 38.9], ['fort', 'Fort Harker', -98.2, 38.73], ['fort', 'Fort Lyon', -103.1, 38.05], ['fort', 'Fort Churchill', -119.27, 39.29], ['fort', 'Fort Ruby', -115.5, 40.0],
  ['fort', 'Camp Douglas', -111.83, 40.77], ['fort', 'Fort Larned', -99.2, 38.18],
  ['post', 'Bent\'s Fort', -103.43, 38.04], ['post', 'Ash Hollow post', -102.1, 41.3], ['post', 'Reshaw\'s Bridge', -106.25, 42.85], ['post', 'Green River ferry', -109.7, 41.75], ['post', 'Jim Baker\'s post', -107.5, 41.0], ['post', 'Robidoux\'s post', -103.65, 41.85],
  ['mine', 'Black Hawk diggings', -105.5, 39.8], ['mine', 'Georgetown silver', -105.7, 39.7], ['mine', 'California Gulch', -106.29, 39.25], ['mine', 'South Pass City', -108.8, 42.47], ['mine', 'Bingham Canyon', -112.15, 40.53],
  ['mine', 'Aurora', -118.9, 38.29], ['mine', 'Unionville', -118.1, 40.45], ['mine', 'Gold Hill', -119.65, 39.29], ['mine', 'Grass Valley mines', -121.06, 39.22], ['mine', 'Idaho City', -115.83, 43.83], ['mine', 'Hamilton silver', -115.49, 39.25],
  ['mormon', 'Brigham City', -112.02, 41.51], ['mormon', 'Logan', -111.83, 41.74], ['mormon', 'Nephi', -111.84, 39.71], ['mormon', 'Fillmore', -112.32, 38.97], ['mormon', 'Tooele', -112.3, 40.53], ['mormon', 'Heber', -111.41, 40.51],
  ['mormon', 'Genoa (Mormon Station)', -119.84, 39.0], ['mormon', 'Kaysville', -111.94, 41.03],
  ['mission', 'Mission San Jose', -121.92, 37.53], ['mission', 'St. Mary\'s Mission', -96.06, 39.19], ['mission', 'Shawnee Mission', -94.65, 39.0], ['mission', 'Mission of the Pawnee', -97.9, 41.4],
  ['butte', 'Chimney Rock', -103.35, 41.7], ['butte', 'Scotts Bluff', -103.7, 41.83], ['butte', 'Courthouse Rock', -103.12, 41.6], ['butte', 'Independence Rock', -107.13, 42.49], ['butte', 'Devil\'s Gate', -107.2, 42.44],
  ['butte', 'Pilot Butte', -109.25, 41.68], ['butte', 'Church Butte', -110.05, 41.45], ['butte', 'Castle Rock', -104.86, 39.37], ['butte', 'Pyramid Rock', -119.6, 40.1], ['butte', 'Monument Rocks', -100.8, 38.8],
  ['quarry', 'Lyons sandstone', -105.27, 40.22], ['quarry', 'Rocklin granite', -121.24, 38.79], ['quarry', 'Red Butte quarry', -111.8, 40.78], ['quarry', 'Cottonwood limestone', -96.55, 38.37], ['quarry', 'Laramie limestone', -105.5, 41.35],
  ['quarry', 'Platte limestone', -96.2, 41.05], ['quarry', 'Carson granite', -119.75, 39.2], ['quarry', 'Sonora limestone', -120.38, 37.98],
  ['mine', 'Copperopolis', -120.64, 37.98], ['timber', 'Stanislaus stand', -120.1, 38.25], ['spring', 'Walker River meadows', -119.2, 38.75],
  ['cattle', 'Abilene pens', -97.21, 38.92], ['cattle', 'Ellsworth pens', -98.23, 38.73], ['cattle', 'Ogallala pens', -101.72, 41.13], ['cattle', 'Julesburg pens', -102.26, 40.99], ['cattle', 'Schuyler pens', -97.05, 41.45], ['cattle', 'Dodge pens', -100.02, 37.75]
];
const feat = [], featAt = new Map();
for (const [code, name, lo, la] of FEATS) {
  const H = nearest(lo, la, h => landOk(h) && !featAt.has(h.r * COLS + h.c) && h.t !== T.peaks); if (!H) continue;
  const [x, y] = P(lo, la); if (Math.hypot(H.x - x, H.y - y) > R * 2.2) continue;
  const i = H.r * COLS + H.c; featAt.set(i, code); feat.push([i, code, name]);
}
// lake shores: fresh water beside the track (the Great Salt Lake and the sinks are salt)
for (const H of HEX) {
  const i = H.r * COLS + H.c; if (H.t <= T.lake || featAt.has(i)) continue;
  const L = LAKES.find(L => L.kind === 'lake' && inEll(H.x, H.y, L) < 1 + (R * 1.4) ** 2 / Math.min(L.rx, L.ry) ** 2 && inEll(H.x, H.y, Object.assign({}, L, { rx: L.rx + R * 1.4, ry: L.ry + R * 1.4 })) < 1);
  if (L && !/Salt|Mono/.test(L.n)) { featAt.set(i, 'shore'); feat.push([i, 'shore', L.n + ' shore']); }
}
// regions: 1 the Plains, 2 the Rockies (with the Wyoming basins), 3 the Great Basin and the Wasatch front, 4 the Sierra,
// 5 the California valleys. Each builds differently (engine.js: REGION).
const region = HEX.map(H => {
  const lon = H.lon; if (H.t <= T.lake) return 0;
  if (lon < -119.85 && (H.h > 650 || [T.hills, T.mtn, T.pass, T.peaks, T.canyon].includes(H.t))) return 4;
  if (lon < -119.85) return 5;
  if (lon < -111.45) return 3;
  if (lon < -104.85 || (H.h > 1900 && lon < -103.2)) return 2;
  return 1;
}).join('');
// freight, mail and passenger contracts: the first line whose track reaches the place can sign it ([kind, name, lon, lat,
// pay a round, rounds, signing cost])
const CONTRACTS = [
  ['ore', 'Ore from the Black Hawk mills', -105.5, 39.8, 3, 4, 6], ['ore', 'Comstock silver', -119.65, 39.3, 3, 4, 6], ['ore', 'Reese River silver', -117.07, 39.49, 2, 5, 4], ['ore', 'South Pass gold', -108.8, 42.47, 2, 5, 4],
  ['ore', 'Bingham copper', -112.15, 40.53, 2, 5, 3], ['ore', 'Copperopolis copper', -120.64, 37.98, 2, 5, 3], ['ore', 'Grass Valley gold', -121.06, 39.22, 2, 4, 3], ['ore', 'Idaho City gold', -115.83, 43.83, 2, 5, 4], ['ore', 'Aurora silver', -118.9, 38.29, 2, 5, 4],
  ['cattle', 'Abilene cattle', -97.21, 38.92, 2, 5, 4], ['cattle', 'Ogallala cattle', -101.72, 41.13, 2, 5, 4], ['cattle', 'Ellsworth cattle', -98.23, 38.73, 2, 4, 3], ['cattle', 'Julesburg cattle', -102.26, 40.99, 2, 4, 3],
  ['timber', 'Tie contract: Laramie camps', -105.45, 41.35, 2, 4, 3], ['timber', 'Tie contract: Stanislaus woods', -120.3, 38.1, 2, 4, 3], ['timber', 'Lumber for Denver', -105.3, 39.95, 2, 4, 3],
  ['mail', 'U.S. Mail: Denver', -104.99, 39.74, 1, 99, 2], ['mail', 'U.S. Mail: Salt Lake City', -111.89, 40.76, 2, 99, 3], ['mail', 'U.S. Mail: Boise', -116.2, 43.62, 1, 99, 2], ['mail', 'U.S. Mail: Fort Kearny', -98.98, 40.64, 1, 99, 2],
  ['pass', 'Emigrant trains to Salt Lake', -111.97, 41.22, 2, 5, 3], ['pass', 'Excursions to the Rockies', -105.22, 39.76, 2, 4, 3], ['pass', 'Settlers for the Kansas lands', -96.83, 39.03, 2, 4, 3], ['pass', 'Excursions to Yo Semite', -119.9, 37.85, 2, 4, 3]
];
const contracts = CONTRACTS.map(([kind, name, lo, la, pay, rounds, fee]) => { const H = nearest(lo, la, landOk); return { kind, name, hex: H.r * COLS + H.c, pay, rounds, fee }; });

// ================= labels for the 3D map =================
const LABELS = [
  ['Great Plains', -100.5, 40.5, 'region'], ['Nebraska Sandhills', -100.9, 42.15, 'region'], ['Badlands', -102.3, 43.75, 'region'], ['Black Hills', -103.6, 44.05, 'range'],
  ['Rocky Mountains', -106.4, 39.3, 'range'], ['Front Range', -105.8, 39.95, 'range'], ['Laramie Mountains', -105.6, 42.2, 'range'], ['Medicine Bow Mountains', -106.3, 41.0, 'range'], ['Wind River Range', -109.6, 43.1, 'range'],
  ['Red Desert', -108.3, 41.85, 'region'], ['Uinta Mountains', -110.4, 40.8, 'range'], ['Wasatch Range', -111.7, 40.4, 'range'], ['Great Salt Lake', -112.55, 41.15, 'water'], ['Great Salt Lake Desert', -113.6, 40.7, 'region'],
  ['Great Basin', -116.3, 39.2, 'region'], ['Ruby Mountains', -115.45, 40.4, 'range'], ['Forty Mile Desert', -118.75, 39.65, 'region'], ['Black Rock Desert', -119.1, 40.9, 'region'], ['Sierra Nevada', -119.4, 38.0, 'range'],
  ['Lake Tahoe', -120.04, 39.1, 'water'], ['Pyramid Lake', -119.57, 40.0, 'water'], ['Sacramento Valley', -121.9, 39.4, 'region'], ['San Francisco Bay', -122.3, 37.75, 'water'], ['Pacific Ocean', -122.95, 37.3, 'water'],
  ['Colorado Plateau', -110.2, 38.3, 'region'], ['Snake River Plain', -114.0, 43.1, 'region'], ['Sangre de Cristo', -105.6, 37.6, 'range'], ['Bighorn Mountains', -107.2, 44.2, 'range'], ['Cascade Range', -121.9, 42.3, 'range']
].map(([n, lo, la, k]) => ({ n, xy: P(lo, la), k }));
const riverLabels = RIVERS.filter(r => r.s >= 2 || /Humboldt|Truckee|Weber|Bear River$|Sweetwater|Republican|Smoky/.test(r.n)).map(r => { const m = r.xy[Math.floor(r.xy.length * 0.45)]; return { n: r.n, xy: m, k: 'river' }; });

// ================= fine heights for the relief (4 per hex width) =================
const FS = HW / 4, FW = Math.ceil(WKM / FS) + 1, FH = Math.ceil(HKM / FS) + 1;
const FHGT = new Uint8Array(FW * FH), FWAT = new Uint8Array(FW * FH);
for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
  const x = Math.min(WKM, i * FS), y = Math.min(HKM, j * FS), w = water(x, y);
  let h = heightAt(x, y);
  if (w === 2) h = -60; else if (w === 1) h = Math.min(h, 1280);
  FHGT[j * FW + i] = clamp(Math.round((h + 100) / 20), 0, 255);
  FWAT[j * FW + i] = w;
}
// flatten lakes to their surface: the lowest shore height around each
for (const L of LAKES) { if (L.kind !== 'lake') continue; let lo = 1e9; for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { const x = i * FS, y = j * FS, q = inEll(x, y, L); if (q >= 1 && q < 1.6) lo = Math.min(lo, FHGT[j * FW + i]); } L.level = lo * 20 - 100; for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { const x = i * FS, y = j * FS; if (inEll(x, y, L) < 1.15) FHGT[j * FW + i] = Math.min(FHGT[j * FW + i], Math.max(0, lo - 1)); } }

// ================= output =================
const enc = a => Buffer.from(a).toString('base64');
const hexOut = HEX.map(H => [H.t, Math.round(H.h / 10), H.river || 0, H.wood || 0, H.nat || 0, (H.sacred ? 1 : 0) | (H.buff ? 2 : 0) | (H.tun ? 4 : 0), Math.round(H.rel / 10)]);
const passes = []; for (const H of HEX) if (H.pass) passes.push([H.r * COLS + H.c, H.pass]);
const rivers = RIVERS.map(r => ({ n: r.n, s: r.s, p: r.xy.filter((_, i) => i % 2 === 0 || i === r.xy.length - 1).map(([a, b]) => [+a.toFixed(1), +b.toFixed(1)]) }));
const lakes = LAKES.map(l => ({ n: l.n, kind: l.kind, xy: l.xy.map(v => +v.toFixed(1)), rx: l.rx, ry: l.ry, rot: l.rot, level: l.level || 0 }));
const out = {
  v: 1, cols: COLS, rows: ROWS, hw: +HW.toFixed(3), r: +R.toFixed(3), rh: +RH.toFixed(3), oy: +OY.toFixed(3), wkm: +WKM.toFixed(1), hkm: +HKM.toFixed(1),
  lon0: LON0, lat1: LAT1, kx: +KX.toFixed(4), ky: KY,
  terrainKeys: Object.keys(T), hex: hexOut, passes, rivers, lakes, cities, sites, starts, goal: [...goal].sort((a, b) => a - b), townNames,
  nations: NATIONS.map(n => ({ k: n.k, name: n.name, inf: n.inf, mood: n.mood, col: n.col, lodge: n.lodge, leader: n.leader, goal: n.goal, c: P(n.land[0][0], n.land[0][1]).map(v => +v.toFixed(1)) })),
  labels: LABELS.concat(riverLabels).map(l => ({ n: l.n, k: l.k, xy: l.xy.map(v => +v.toFixed(1)) })),
  feat, region, contracts,
  fine: { s: +FS.toFixed(4), w: FW, h: FH, hgt: enc(FHGT), wat: enc(FWAT) }
};
if (process.argv[2] === 'stats') {
  const cnt = {}; for (const H of HEX) cnt[Object.keys(T)[H.t]] = (cnt[Object.keys(T)[H.t]] || 0) + 1;
  console.error('hexes', N, 'rows that fit', ROWS_FIT, 'hex width km', HW.toFixed(1), cnt, 'rivers', HEX.filter(h => h.river).length, 'woods', HEX.filter(h => h.wood).length, 'nation', HEX.filter(h => h.nat).length, 'sacred', HEX.filter(h => h.sacred).length, 'passes', passes.map(p => p[1]).join(', '), 'towns', townNames.length, 'fine', FW, FH);
}
process.stdout.write('/* End of Track: the board. Generated by tools/genmap.js from real geography: do not edit by hand. */\n(function (root) { const MAP = ' + JSON.stringify(out) + ';\n if (typeof module !== "undefined" && module.exports) module.exports = MAP; else root.ET_MAP = MAP; })(typeof window !== "undefined" ? window : globalThis);\n');
