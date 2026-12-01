/* Last Stand: 1999 — the map. The continental United States (63 territories: 30 cities, mountains and open land),
 * six Pacific landing zones off the west coast, six staging zones across the Mexican border and six Atlantic landing
 * zones off the east coast. Territories are grown outward from their seeds over a lon/lat grid, so they follow the
 * coasts, the lakes and the borders. Pure JS, deterministic, runs in node and in browsers. */
(function (root) {
  'use strict';
  const LON0 = -128, LON1 = -63, LAT0 = 22, LAT1 = 51.5, SX = 38, SY = 48;
  const W = (LON1 - LON0) * SX, H = (LAT1 - LAT0) * SY;
  const G = 3, GW = Math.round(W / G), GH = Math.round(H / G);
  const toW = (lon, lat) => [(lon - LON0) * SX, (LAT1 - lat) * SY];

  // ---------- outlines (lon, lat) ----------
  const LAND = [[-128, 51.5], [-63, 51.5], [-63, 46.2], [-64.6, 45.4], [-66.2, 45.1], [-67.0, 44.8], [-68.8, 44.3], [-70.2, 43.6], [-70.8, 42.9], [-70.6, 42.6], [-71.0, 42.3], [-70.6, 41.95],
    [-70.05, 42.05], [-69.95, 41.7], [-70.5, 41.55], [-71.4, 41.45], [-72.3, 41.25], [-73.6, 40.95], [-73.9, 40.58], [-74.0, 40.3], [-74.1, 39.7], [-74.9, 38.95], [-75.1, 38.8], [-75.05, 38.4],
    [-75.5, 37.6], [-75.95, 37.1], [-76.0, 36.9], [-75.75, 36.2], [-75.5, 35.4], [-76.5, 34.7], [-77.9, 33.9], [-78.9, 33.6], [-79.9, 32.7], [-80.9, 32.0], [-81.4, 31.0], [-81.4, 30.2], [-81.0, 29.2],
    [-80.5, 28.1], [-80.1, 26.9], [-80.1, 25.8], [-80.4, 25.2], [-81.1, 25.1], [-81.7, 25.9], [-82.1, 26.7], [-82.6, 27.5], [-82.8, 28.2], [-83.6, 29.1], [-84.3, 30.0], [-85.4, 29.7], [-86.5, 30.4],
    [-87.5, 30.3], [-88.1, 30.4], [-89.4, 30.3], [-89.2, 29.5], [-89.4, 29.0], [-90.2, 29.1], [-91.3, 29.3], [-92.3, 29.6], [-93.8, 29.7], [-94.8, 29.3], [-95.9, 28.6], [-96.8, 28.2], [-97.2, 27.6],
    [-97.4, 26.8], [-97.2, 25.95], [-97.6, 24.5], [-97.7, 23.0], [-97.8, 22.0], [-105.6, 22.0], [-106.4, 23.2], [-107.4, 24.6], [-108.9, 25.6], [-109.4, 26.6], [-110.6, 27.9], [-111.9, 29.1],
    [-112.8, 30.4], [-113.5, 31.3], [-114.7, 31.7], [-114.6, 30.6], [-114.1, 28.8], [-112.8, 27.5], [-111.6, 26.0], [-110.4, 24.2], [-109.9, 23.0], [-110.3, 23.4], [-112.1, 24.8], [-112.2, 26.0],
    [-113.6, 26.8], [-114.6, 27.8], [-115.0, 28.6], [-115.8, 29.9], [-116.6, 31.6], [-117.1, 32.5], [-117.3, 33.1], [-118.0, 33.7], [-118.5, 34.0], [-119.2, 34.2], [-120.5, 34.5], [-120.65, 35.2],
    [-121.9, 36.3], [-121.9, 36.6], [-122.4, 37.2], [-122.5, 37.8], [-123.0, 38.0], [-123.7, 38.9], [-123.8, 39.8], [-124.4, 40.4], [-124.1, 41.0], [-124.2, 42.0], [-124.5, 42.8], [-124.0, 44.0],
    [-123.9, 46.0], [-124.1, 46.9], [-124.7, 48.4], [-125.9, 49.2], [-127.3, 50.1], [-128, 50.6]];
  const SOUND = [[-124.8, 48.45], [-123.2, 48.15], [-122.5, 47.2], [-122.2, 47.5], [-122.4, 48.2], [-122.75, 48.75], [-123.3, 48.6], [-124.8, 48.6]];
  const LAKES = [
    [[-92.1, 46.7], [-91.0, 46.9], [-89.6, 46.8], [-88.5, 47.3], [-87.8, 47.5], [-86.6, 46.5], [-85.0, 46.6], [-84.6, 46.9], [-84.8, 47.7], [-86.0, 48.6], [-88.3, 48.9], [-89.5, 48.1], [-90.8, 47.6]],
    [[-87.8, 41.7], [-87.4, 41.65], [-86.6, 42.2], [-86.2, 43.0], [-86.5, 44.0], [-86.1, 44.8], [-85.4, 45.4], [-84.8, 45.8], [-85.5, 46.0], [-86.6, 45.8], [-87.6, 45.1], [-87.9, 44.3], [-87.7, 43.4], [-87.9, 42.4]],
    [[-84.7, 45.8], [-83.5, 45.9], [-82.0, 46.1], [-80.8, 45.9], [-80.3, 45.3], [-80.9, 44.7], [-81.7, 44.9], [-81.7, 44.0], [-82.4, 43.0], [-82.6, 43.6], [-83.4, 44.0], [-83.3, 44.9], [-84.3, 45.5]],
    [[-83.4, 41.7], [-82.5, 41.4], [-81.0, 41.8], [-79.8, 42.2], [-78.9, 42.9], [-79.8, 42.75], [-81.2, 42.5], [-82.6, 42.0]],
    [[-79.8, 43.3], [-78.6, 43.35], [-76.9, 43.3], [-76.2, 43.6], [-76.4, 44.1], [-77.6, 44.0], [-79.0, 43.8], [-79.6, 43.6]],
    [[-112.9, 41.65], [-112.3, 41.55], [-112.0, 41.1], [-112.2, 40.75], [-112.7, 40.95]] // the Great Salt Lake
  ];
  const USA = [[-130, 48.3], [-123.2, 48.3], [-123.0, 49.0], [-95.15, 49.0], [-95.15, 49.4], [-94.8, 49.3], [-94.6, 48.7], [-93.0, 48.6], [-91.4, 48.05], [-89.6, 48.0], [-88.4, 48.3], [-84.9, 46.9],
    [-84.2, 46.5], [-83.5, 46.0], [-82.4, 45.3], [-82.5, 43.0], [-82.4, 42.6], [-83.1, 42.0], [-82.7, 41.7], [-81.0, 42.1], [-79.0, 42.8], [-79.0, 43.4], [-76.4, 43.6], [-76.3, 44.2], [-75.0, 45.0],
    [-71.5, 45.0], [-71.1, 45.3], [-70.3, 45.9], [-70.0, 46.7], [-69.2, 47.45], [-68.2, 47.35], [-67.8, 47.1], [-67.8, 45.7], [-67.4, 45.2], [-66.9, 44.8], [-60, 44], [-60, 23], [-97.15, 25.0],
    [-97.2, 25.9], [-97.7, 26.0], [-98.3, 26.1], [-99.1, 26.5], [-99.5, 27.5], [-100.3, 28.2], [-100.7, 29.1], [-101.4, 29.8], [-102.4, 29.8], [-102.9, 29.2], [-103.3, 29.0], [-104.0, 29.4],
    [-104.7, 30.2], [-105.0, 30.7], [-106.0, 31.4], [-106.5, 31.8], [-108.2, 31.8], [-108.2, 31.35], [-111.1, 31.33], [-114.8, 32.5], [-114.7, 32.7], [-117.1, 32.55], [-130, 32.0]];

  // ---------- territories: name, lon, lat, kind (c city, m mountain, p open land) ----------
  const TER = [
    // 30 cities
    ['Seattle', -122.3, 47.6, 'c'], ['Portland', -122.7, 45.5, 'c'], ['San Francisco', -122.3, 37.8, 'c'], ['Los Angeles', -118.2, 34.05, 'c'], ['San Diego', -117.0, 32.8, 'c'],
    ['Las Vegas', -115.1, 36.2, 'c'], ['Phoenix', -112.1, 33.45, 'c'], ['Salt Lake City', -111.9, 40.6, 'c'], ['Denver', -104.9, 39.7, 'c'], ['Albuquerque', -106.6, 35.1, 'c'],
    ['El Paso', -106.4, 31.85, 'c'], ['Kansas City', -94.6, 39.1, 'c'], ['Oklahoma City', -97.5, 35.5, 'c'], ['Minneapolis', -93.3, 44.98, 'c'], ['Dallas', -96.8, 32.8, 'c'],
    ['Houston', -95.4, 29.8, 'c'], ['San Antonio', -98.5, 29.4, 'c'], ['New Orleans', -90.1, 29.95, 'c'], ['Memphis', -90.0, 35.1, 'c'], ['Atlanta', -84.4, 33.75, 'c'],
    ['Miami', -80.3, 25.9, 'c'], ['Jacksonville', -81.7, 30.3, 'c'], ['Chicago', -87.7, 41.85, 'c'], ['St. Louis', -90.2, 38.6, 'c'], ['Detroit', -83.2, 42.4, 'c'],
    ['Pittsburgh', -80.0, 40.4, 'c'], ['Washington', -77.0, 38.9, 'c'], ['Philadelphia', -75.2, 39.95, 'c'], ['New York', -74.0, 40.75, 'c'], ['Boston', -71.2, 42.35, 'c'],
    // mountains
    ['Cascades', -121.4, 44.2, 'm'], ['Sierra Nevada', -119.6, 38.0, 'm'], ['Glacier Peaks', -113.6, 47.6, 'm'], ['Yellowstone', -109.4, 43.5, 'm'], ['High Rockies', -106.9, 38.6, 'm'],
    ['Sangre de Cristo', -105.3, 36.6, 'm'], ['Black Hills', -102.9, 44.1, 'm'], ['Ozarks', -92.6, 36.3, 'm'], ['Smoky Mountains', -83.8, 35.7, 'm'], ['Blue Ridge', -79.6, 37.6, 'm'],
    ['Alleghenies', -77.7, 41.2, 'm'], ['Adirondacks', -74.8, 43.7, 'm'], ['Green Mountains', -71.8, 44.4, 'm'],
    // open land
    ['Inland Empire', -118.2, 46.9, 'p'], ['Mojave', -116.4, 34.6, 'p'], ['Great Basin', -116.6, 40.4, 'p'], ['Snake River', -114.6, 43.5, 'p'], ['Big Sky', -109.6, 46.9, 'p'],
    ['Canyonlands', -110.6, 37.2, 'p'], ['Sonoran Desert', -110.4, 32.1, 'p'], ['Llano Estacado', -102.4, 33.6, 'p'], ['Big Bend', -103.4, 30.4, 'p'], ['Badlands', -100.8, 46.9, 'p'],
    ['High Plains', -100.6, 40.6, 'p'], ['Flint Hills', -97.2, 38.0, 'p'], ['Hill Country', -99.2, 31.4, 'p'], ['Prairie', -93.4, 42.0, 'p'], ['North Woods', -89.6, 45.3, 'p'],
    ['Delta', -90.9, 32.4, 'p'], ['Gulf Pines', -87.3, 31.6, 'p'], ['Ohio Valley', -85.7, 39.4, 'p'], ['Piedmont', -80.6, 34.3, 'p'], ['Everglades', -81.4, 28.0, 'p'],
    ['Maine Woods', -69.3, 45.3, 'p']
  ];
  // the invasion zones: six for each invader
  const ZONES = [
    // West: the Pacific (sea)
    ['Off Puget Sound', -126.3, 47.6, 1], ['Off Oregon', -125.8, 44.6, 1], ['Off Cape Mendocino', -125.6, 41.0, 1], ['Off the Golden Gate', -124.4, 37.6, 1], ['Off Big Sur', -122.6, 35.0, 1], ['Off San Diego', -119.3, 32.4, 1],
    // South: across the Mexican border (land)
    ['Baja Norte', -115.6, 31.2, 2], ['Sonora', -111.2, 30.2, 2], ['Chihuahua', -106.8, 29.9, 2], ['Coahuila', -102.6, 28.6, 2], ['Nuevo León', -100.0, 26.8, 2], ['Tamaulipas', -98.4, 25.0, 2],
    // East: the Atlantic (sea)
    ['Off Maine', -67.4, 42.9, 3], ['Off Cape Cod', -69.4, 40.6, 3], ['Off New Jersey', -72.4, 39.0, 3], ['Off Hatteras', -74.4, 35.6, 3], ['Off Carolina', -77.6, 31.9, 3], ['Off Florida', -78.8, 27.6, 3]
  ];

  // sectors for the US cards
  const SECTORS = ['Pacific', 'Rockies', 'Plains', 'South', 'East'];
  function sectorOf(lon, lat) {
    if (lon < -115.5 || (lon < -114 && lat > 45)) return 0;
    if (lon < -102.0) return 1;
    if (lat < 36.4 && lon > -102.0) return 3;
    if (lon < -88.8) return 2;
    return lat < 36.4 ? 3 : 4;
  }

  // ---------- decoration: rivers and mountain ridges ----------
  const RIVERS = [
    [[-95.2, 47.6], [-94.0, 46.2], [-93.2, 44.9], [-91.8, 43.8], [-91.0, 42.0], [-90.9, 40.6], [-90.2, 38.8], [-89.4, 37.0], [-89.9, 35.2], [-91.1, 33.6], [-91.1, 31.6], [-91.4, 30.6], [-90.1, 29.95], [-89.3, 29.2]], // Mississippi
    [[-111.4, 45.9], [-109.0, 47.8], [-106.0, 48.0], [-103.6, 48.0], [-101.0, 47.3], [-100.6, 45.6], [-98.2, 42.8], [-96.4, 42.5], [-95.9, 41.3], [-94.6, 39.1], [-92.4, 38.6], [-90.2, 38.8]], // Missouri
    [[-80.0, 40.4], [-81.5, 39.3], [-82.6, 38.6], [-84.5, 39.1], [-85.8, 38.2], [-87.6, 37.9], [-89.1, 37.0]], // Ohio
    [[-106.0, 40.2], [-108.6, 39.1], [-110.0, 38.2], [-111.6, 36.9], [-112.8, 36.1], [-114.0, 36.1], [-114.6, 35.0], [-114.6, 33.2], [-114.8, 32.2], [-114.9, 31.8]], // Colorado
    [[-117.0, 49.0], [-118.2, 47.8], [-119.2, 46.4], [-121.0, 45.7], [-122.8, 45.8], [-123.9, 46.2]], // Columbia
    [[-110.8, 43.8], [-113.0, 42.7], [-115.0, 42.9], [-116.9, 44.2], [-117.0, 46.0], [-118.9, 46.2]], // Snake
    [[-106.6, 37.6], [-106.7, 35.5], [-106.8, 32.4], [-106.5, 31.8], [-105.0, 30.7], [-104.0, 29.4], [-102.9, 29.2], [-101.4, 29.8], [-99.5, 27.5], [-97.2, 25.95]], // Rio Grande
    [[-106.2, 39.0], [-104.6, 38.2], [-101.0, 37.9], [-97.3, 37.6], [-95.4, 35.8], [-92.3, 34.7], [-91.1, 33.9]], // Arkansas
    [[-83.6, 35.9], [-86.0, 34.6], [-88.0, 35.0], [-88.2, 37.1]], // Tennessee
    [[-121.6, 40.6], [-121.6, 38.6], [-122.0, 38.1]], // Sacramento
    [[-74.0, 42.7], [-73.9, 41.5], [-74.0, 40.75]], // Hudson
    [[-100.0, 35.3], [-97.8, 33.9], [-95.0, 33.8], [-93.6, 33.1], [-91.6, 31.0]] // Red
  ];
  const RIDGES = [
    [[-121.7, 48.8], [-121.6, 47.0], [-121.8, 45.4], [-122.0, 44.0], [-122.2, 42.3], [-122.2, 41.2]], // Cascades
    [[-121.0, 40.4], [-120.2, 39.2], [-119.3, 37.8], [-118.4, 36.4], [-118.2, 35.4]], // Sierra Nevada
    [[-123.4, 47.8], [-123.7, 47.6]], [[-123.3, 42.4], [-123.0, 41.0]], [[-117.6, 34.3], [-116.6, 33.8]], // Olympics, Klamath, San Gabriel
    [[-115.0, 48.9], [-113.8, 47.6], [-112.8, 46.0], [-111.2, 45.0], [-110.0, 44.3], [-109.2, 43.2], [-107.8, 42.0], [-106.4, 40.6], [-106.0, 39.2], [-105.6, 37.6], [-105.6, 36.0]], // Rockies
    [[-116.0, 46.6], [-115.2, 45.2], [-114.4, 44.2]], [[-111.6, 41.8], [-111.6, 39.6], [-111.6, 38.2]], [[-108.0, 38.0], [-107.4, 37.4]], [[-107.2, 44.6], [-107.0, 43.4]], // Bitterroot, Wasatch, San Juan, Bighorn
    [[-103.8, 44.6], [-103.5, 43.6]], [[-93.8, 36.0], [-92.0, 36.4]], [[-105.8, 33.4], [-105.6, 32.4]], [[-110.0, 34.4], [-109.4, 33.6]], // Black Hills, Ozarks, Sacramento Mts, Mogollon
    [[-85.4, 34.0], [-83.6, 35.4], [-81.8, 36.4], [-80.2, 37.6], [-78.8, 38.8], [-77.8, 40.0], [-76.8, 41.2], [-75.4, 42.0]], // Appalachians
    [[-74.6, 44.4], [-74.2, 43.4]], [[-72.9, 44.8], [-72.8, 43.0]], [[-71.4, 44.5], [-70.2, 45.4], [-69.0, 46.0]], // Adirondacks, Green, White
    [[-108.6, 30.6], [-106.6, 27.4], [-105.2, 24.6], [-104.4, 22.6]], [[-100.8, 26.6], [-101.6, 25.2], [-100.4, 24.0]], [[-115.6, 31.4], [-114.6, 30.0], [-113.4, 28.4]] // Sierra Madre, Baja
  ];

  // ---------- raster ----------
  function scanFill(mask, poly, val, only) {
    const pts = poly.map(([lon, lat]) => toW(lon, lat));
    for (let j = 0; j < GH; j++) {
      const y = (j + 0.5) * G, xs = [];
      for (let i = 0, n = pts.length; i < n; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.ceil(xs[k] / G - 0.5)), b = Math.min(GW - 1, Math.floor(xs[k + 1] / G - 0.5));
        for (let i = a; i <= b; i++) if (only == null || mask[j * GW + i] === only) mask[j * GW + i] = val;
      }
    }
  }
  function grow(rid, seeds, ok, lim) {
    const dist = new Int32Array(GW * GH).fill(1e9), buckets = [];
    const push = (d, c) => { (buckets[d] || (buckets[d] = [])).push(c); };
    seeds.forEach(([c, id]) => { dist[c] = 0; rid[c] = id; push(0, c); });
    for (let d = 0; d < buckets.length; d++) {
      const b = buckets[d]; if (!b) continue;
      for (const c of b) {
        if (dist[c] !== d) continue;
        const x = c % GW, y = (c / GW) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
          const n = ny * GW + nx; if (!ok(n)) continue;
          const nd = d + (dx && dy ? 3 : 2); if (nd > lim || nd >= dist[n]) continue;
          dist[n] = nd; rid[n] = rid[c]; push(nd, n);
        }
      }
      buckets[d] = null;
    }
  }

  let built = null;
  function build() {
    if (built) return built;
    // 0 ocean, 1 land outside the USA, 2 lake, 3 land in the USA
    const land = new Uint8Array(GW * GH);
    scanFill(land, LAND, 1);
    scanFill(land, SOUND, 0);
    for (const l of LAKES) scanFill(land, l, 2);
    scanFill(land, USA, 3, 1);
    const cell = (lon, lat) => { const [x, y] = toW(lon, lat); return Math.min(GH - 1, Math.max(0, (y / G) | 0)) * GW + Math.min(GW - 1, Math.max(0, (x / G) | 0)); };
    const nearest = (c, want) => { if (land[c] === want) return c; const x0 = c % GW, y0 = (c / GW) | 0; for (let r = 1; r < 60; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= GW || y >= GH) continue; if (land[y * GW + x] === want) return y * GW + x; } return c; };
    const rid = new Int16Array(GW * GH).fill(-1);
    const nodes = [];
    TER.forEach(([name, lon, lat, kind]) => nodes.push({ id: nodes.length, name, lon, lat, zone: false, city: kind === 'c', mountain: kind === 'm', kind, sector: sectorOf(lon, lat) }));
    const NT = nodes.length;
    ZONES.forEach(([name, lon, lat, power]) => nodes.push({ id: nodes.length, name, lon, lat, zone: true, power, sea: power !== 2, city: false, mountain: false, kind: 'z', sector: -1 }));
    grow(rid, nodes.filter(n => !n.zone).map(n => [nearest(cell(n.lon, n.lat), 3), n.id]), c => land[c] === 3, 1e8);
    // Mexican staging zones: a band south of the border
    grow(rid, nodes.filter(n => n.zone && n.power === 2).map(n => [nearest(cell(n.lon, n.lat), 1), n.id]), c => land[c] === 1 && ((c / GW) | 0) * G > (LAT1 - 33.0) * SY, Math.round(3.1 * SX / G * 2));
    // Pacific and Atlantic landing zones: bands of sea along the coast
    grow(rid, nodes.filter(n => n.zone && n.power === 1).map(n => [nearest(cell(n.lon, n.lat), 0), n.id]), c => land[c] === 0 && (c % GW) * G < (-112 - LON0) * SX, Math.round(3.4 * SX / G * 2));
    grow(rid, nodes.filter(n => n.zone && n.power === 3).map(n => [nearest(cell(n.lon, n.lat), 0), n.id]), c => land[c] === 0 && (c % GW) * G > (-81.6 - LON0) * SX && ((c / GW) | 0) * G < (LAT1 - 25.6) * SY, Math.round(3.4 * SX / G * 2));
    // adjacency from shared cell edges
    const cnt = {}, key = (a, b) => a < b ? a + ',' + b : b + ',' + a;
    const sum = nodes.map(() => [0, 0, 0]);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const c = y * GW + x, a = rid[c];
      if (a >= 0) { sum[a][0] += x; sum[a][1] += y; sum[a][2]++; }
      for (const n of [x + 1 < GW ? c + 1 : -1, y + 1 < GH ? c + GW : -1]) {
        if (n < 0) continue; const b = rid[n]; if (a === b || a < 0 || b < 0) continue;
        cnt[key(a, b)] = (cnt[key(a, b)] || 0) + 1;
      }
    }
    nodes.forEach(n => { n.adj = []; n.cells = sum[n.id][2]; });
    for (const [k, v] of Object.entries(cnt)) {
      const [a, b] = k.split(',').map(Number), A = nodes[a], B = nodes[b];
      if (A.zone && B.zone && A.power !== B.power) continue;   // zones of different invaders never link
      if (v < (A.zone || B.zone ? 3 : 2)) continue;
      A.adj.push(b); B.adj.push(a);
    }
    nodes.forEach(n => n.adj.sort((a, b) => a - b));
    // anchors: the centre of mass (pulled to the seed when it falls outside); cities sit at the real city
    nodes.forEach(n => {
      const s = sum[n.id]; let ax = (s[0] / Math.max(1, s[2]) + 0.5) * G, ay = (s[1] / Math.max(1, s[2]) + 0.5) * G;
      const c = ((ay / G) | 0) * GW + ((ax / G) | 0);
      if (rid[c] !== n.id) [ax, ay] = toW(n.lon, n.lat);
      n.x = ax; n.y = ay;
      [n.cx, n.cy] = toW(n.lon, n.lat);
      if (rid[cell(n.lon, n.lat)] !== n.id) { const k = nearest(cell(n.lon, n.lat), land[cell(n.lon, n.lat)]); [n.cx, n.cy] = [(k % GW + 0.5) * G, (((k / GW) | 0) + 0.5) * G]; }
    });
    built = { W, H, G, GW, GH, toW, land, rid, nodes, NT, LAND, SOUND, LAKES, USA, RIVERS, RIDGES, SECTORS, LON0, LAT1, SX, SY };
    return built;
  }
  // which node a world point is in (-1 for none)
  function at(x, y) { const m = build(); const i = (x / G) | 0, j = (y / G) | 0; if (i < 0 || j < 0 || i >= GW || j >= GH) return -1; return m.rid[j * GW + i]; }

  const LSMap = { build, at, W, H, G, GW, GH, toW, SECTORS };
  if (typeof module !== 'undefined' && module.exports) module.exports = LSMap; else root.LSMap = LSMap;
})(typeof window !== 'undefined' ? window : globalThis);
