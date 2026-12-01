/* Legions of Rome: the map. Coastlines (lon/lat polygons), 45 provinces and 17 sea zones of the 2nd century empire.
 * Provinces and sea zones are grown outward from their centres over a grid (so they follow the coast and never jump
 * the sea); land too far from any centre is barbarian wilderness. Pure JS, deterministic, runs in node and browsers. */
(function (root) {
  'use strict';
  const LON0 = -11, LON1 = 43, LAT0 = 25.5, LAT1 = 56.5, SX = 40, SY = 50;
  const W = (LON1 - LON0) * SX, H = (LAT1 - LAT0) * SY;
  const G = 2.5, GW = Math.round(W / G), GH = Math.round(H / G);
  const toW = (lon, lat) => [(lon - LON0) * SX, (LAT1 - lat) * SY];

  // ---------- coastlines (lon, lat) ----------
  const MED = [[-6.1, 36.02], [-5.4, 36.1], [-4.4, 36.7], [-2.1, 36.7], [-0.8, 37.6], [-0.5, 38.3], [0.2, 38.8], [-0.3, 39.5], [0.9, 40.7], [2.2, 41.4], [3.2, 42.0], [3.1, 43.1], [4.8, 43.4], [6.0, 43.1], [7.3, 43.7], [8.9, 44.4], [10.2, 43.9], [10.5, 43.0], [11.0, 42.4], [12.3, 41.7], [13.6, 41.2], [14.3, 40.8], [14.9, 40.3], [15.6, 40.0], [16.0, 38.9], [15.6, 38.0], [16.1, 37.95], [16.6, 38.4], [17.2, 39.0], [16.5, 39.7], [17.1, 40.5], [18.0, 40.3], [18.5, 40.1], [18.0, 40.6], [17.0, 41.1], [15.9, 41.6], [16.1, 41.95], [14.3, 42.3], [13.6, 43.6], [12.3, 44.5], [12.3, 45.4], [13.6, 45.75], [13.6, 45.0], [14.5, 45.3], [15.0, 44.3], [16.4, 43.5], [17.5, 43.0], [18.6, 42.4], [19.4, 41.8], [19.5, 40.9], [19.4, 40.3], [20.2, 39.5], [20.7, 38.8], [21.2, 38.3], [21.3, 37.6], [21.7, 36.8], [22.4, 36.4], [22.8, 36.75], [23.2, 36.4], [23.1, 37.3], [23.7, 37.85], [24.0, 38.2], [23.3, 38.6], [22.8, 39.3], [23.3, 39.9], [22.9, 40.6], [23.7, 40.25], [24.4, 40.9], [26.0, 40.8], [26.2, 40.35], [26.7, 40.45], [27.5, 40.97], [28.9, 41.05], [29.4, 40.8], [29.0, 40.4], [27.8, 40.35], [26.6, 40.05], [26.2, 39.5], [26.8, 38.4], [27.3, 37.9], [27.5, 37.0], [28.2, 36.7], [29.2, 36.35], [30.5, 36.3], [30.7, 36.9], [32.0, 36.5], [33.5, 36.15], [34.6, 36.8], [36.0, 36.9], [35.9, 36.2], [35.8, 35.5], [35.9, 34.6], [35.5, 33.9], [35.1, 33.0], [34.8, 32.1], [34.3, 31.3], [32.3, 31.2], [31.0, 31.6], [30.0, 31.4], [29.9, 31.2], [28.5, 30.9], [25.2, 31.6], [23.1, 32.6], [22.0, 32.9], [20.1, 32.3], [19.5, 30.6], [17.5, 30.9], [15.5, 31.6], [15.2, 32.4], [13.2, 32.9], [11.5, 33.2], [10.3, 33.7], [10.1, 34.4], [11.1, 35.2], [10.6, 36.0], [11.0, 36.95], [10.3, 36.8], [10.0, 37.3], [8.7, 36.95], [7.7, 36.9], [6.2, 37.05], [5.1, 36.7], [3.0, 36.8], [1.0, 36.5], [-0.6, 35.8], [-1.9, 35.1], [-3.0, 35.3], [-4.4, 35.2], [-5.3, 35.9], [-6.1, 35.85]];
  const ATLANTIC = [[-11.5, 25], [-11.5, 57], [8.2, 57], [8.4, 55.5], [8.6, 53.9], [6.8, 53.4], [4.8, 52.9], [4.0, 51.5], [2.5, 51.1], [1.6, 50.2], [0.2, 49.4], [-1.3, 49.6], [-1.6, 48.7], [-3.0, 48.8], [-4.7, 48.5], [-4.5, 47.8], [-2.5, 47.3], [-1.2, 46.0], [-1.2, 44.6], [-1.8, 43.4], [-5.0, 43.5], [-8.0, 43.7], [-9.3, 43.0], [-8.9, 42.6], [-8.8, 41.2], [-9.5, 39.4], [-8.8, 38.7], [-8.9, 37.0], [-7.4, 37.2], [-6.3, 36.5], [-5.9, 36.05], [-5.9, 35.8], [-6.2, 35.2], [-6.8, 34.0], [-7.6, 33.6], [-8.5, 33.2], [-9.3, 32.4], [-9.8, 31.2], [-9.6, 30.4], [-10.2, 29.0], [-11.0, 28.0], [-11.5, 27.5]];
  const EUXINE = [[27.6, 42.5], [28.0, 43.4], [28.7, 44.3], [29.7, 45.2], [30.7, 46.5], [31.6, 46.6], [32.6, 46.0], [33.6, 45.9], [33.4, 44.6], [34.5, 44.5], [35.5, 45.0], [36.6, 45.4], [37.6, 46.8], [39.2, 47.2], [38.0, 46.0], [37.5, 44.7], [39.0, 44.0], [39.8, 43.4], [41.6, 41.6], [41.0, 41.1], [39.7, 41.0], [37.5, 41.1], [36.3, 41.4], [35.0, 42.0], [33.5, 42.0], [32.3, 41.7], [31.4, 41.2], [29.1, 41.2], [28.2, 41.5], [27.9, 42.0]];
  const RED = [[32.6, 29.95], [32.9, 29.0], [33.8, 27.5], [34.6, 25.5], [36.5, 25.5], [35.2, 27.5], [34.5, 28.0], [34.9, 29.5], [34.6, 28.2], [33.6, 28.0], [32.9, 29.7]];
  const ISLANDS = [
    [[-5.7, 50.1], [-3.5, 50.4], [-1.0, 50.7], [1.4, 51.1], [1.7, 52.6], [0.3, 53.4], [-0.1, 54.5], [-1.6, 55.6], [-2.0, 57], [-6.0, 57], [-5.6, 55.3], [-4.9, 54.8], [-3.4, 54.9], [-3.0, 53.4], [-4.6, 53.3], [-4.1, 52.8], [-4.2, 52.2], [-5.2, 51.8], [-4.0, 51.6], [-3.0, 51.5], [-4.5, 51.2]], // Britannia
    [[-6.0, 52.2], [-6.2, 53.3], [-5.9, 54.6], [-6.3, 55.2], [-7.3, 55.3], [-8.4, 55.1], [-10.0, 54.2], [-9.9, 53.4], [-10.3, 51.9], [-9.6, 51.5], [-8.2, 51.8], [-6.4, 52.1]], // Hibernia
    [[12.4, 38.1], [13.4, 38.2], [15.6, 38.3], [15.1, 37.3], [15.2, 36.7], [14.4, 36.8], [12.6, 37.6]], // Sicilia
    [[8.2, 41.25], [9.2, 41.25], [9.8, 40.5], [9.6, 39.2], [9.0, 39.0], [8.4, 39.0], [8.4, 39.9], [8.5, 40.9]], // Sardinia
    [[8.6, 41.6], [9.3, 41.45], [9.55, 42.2], [9.45, 42.9], [9.3, 43.0], [8.6, 42.4]], // Corsica
    [[23.5, 35.55], [24.3, 35.6], [25.5, 35.35], [26.3, 35.3], [26.2, 35.0], [24.7, 34.95], [23.5, 35.2]], // Creta
    [[32.3, 35.0], [33.0, 35.4], [34.0, 35.5], [34.6, 35.7], [33.9, 35.0], [33.0, 34.6], [32.4, 34.7]], // Cyprus
    [[2.4, 39.6], [3.1, 39.9], [3.5, 39.7], [3.2, 39.3], [2.7, 39.5]], // Baliares
    [[23.0, 38.9], [24.3, 38.2], [24.6, 37.95], [23.7, 38.7]], // Euboea
    [[27.8, 36.2], [28.2, 36.45], [28.0, 35.9]], // Rhodus
    [[25.9, 39.1], [26.6, 39.35], [26.4, 38.9]], // Lesbos
    [[25.8, 38.5], [26.15, 38.6], [26.0, 38.2]] // Chios
  ];

  // ---------- provinces: name, lon, lat, tribute, terrain ----------
  const PROV = [
    ['Hispania', -3.6, 40.0, 10], ['Italia', 12.6, 42.5, 10], ['Macedonia', 22.2, 40.7, 10], ['Galatia', 32.8, 39.6, 10], ['Egyptus', 30.2, 29.9, 10], ['Numidia', 6.8, 35.8, 10],
    ['Lusitania', -7.8, 39.4, 5], ['Baetica', -5.0, 37.5, 5], ['Tarraconensis', 0.4, 41.9, 5],
    ['Aquitania', 0.0, 44.6, 5], ['Narbonensis', 4.6, 43.9, 10], ['Lugdunensis', 1.4, 47.7, 5], ['Belgica', 4.6, 50.0, 5], ['Germania', 8.3, 49.6, 5], ['Britannia', -1.6, 52.4, 10],
    ['Raetia', 10.4, 47.3, 5], ['Noricum', 14.3, 47.1, 5], ['Pannonia', 18.4, 46.2, 10], ['Dalmatia', 17.4, 43.9, 5], ['Moesia', 23.0, 43.6, 5], ['Dacia', 24.3, 46.0, 10], ['Thracia', 26.6, 42.0, 5],
    ['Cisalpina', 10.0, 45.2, 10], ['Neapolis', 15.8, 40.6, 5], ['Sicilia', 14.1, 37.5, 10], ['Sardinia', 9.0, 40.0, 5], ['Corsica', 9.1, 42.2, 5],
    ['Epirus', 20.8, 39.6, 5], ['Achaea', 22.3, 37.6, 10], ['Creta', 24.9, 35.25, 5],
    ['Asia', 28.6, 38.5, 10], ['Bithynia', 31.0, 40.8, 5], ['Cilicia', 33.4, 37.3, 5], ['Cappadocia', 36.3, 38.8, 5], ['Pontus', 37.8, 40.6, 5], ['Armenia', 41.0, 39.4, 5], ['Mesopotamia', 40.6, 36.6, 10], ['Syria', 37.0, 34.8, 10], ['Judaea', 35.3, 31.6, 5], ['Arabia', 37.0, 29.6, 5], ['Cyprus', 33.2, 35.05, 5],
    ['Tingitana', -5.6, 34.0, 5], ['Caesariensis', 1.6, 35.0, 5], ['Africa', 9.8, 35.6, 10], ['Tripolitania', 13.6, 31.6, 5], ['Cyrenaica', 21.6, 32.2, 5], ['Marmarica', 26.4, 31.0, 5]
  ];
  const SEAS = [
    ['Oceanus Atlanticus', -9.5, 45.5], ['Oceanus Hesperius', -9.5, 34.0], ['Mare Britannicum', -3.5, 49.8], ['Mare Germanicum', 3.5, 53.6],
    ['Mare Balearicum', 3.2, 39.0], ['Mare Ligusticum', 8.2, 43.5], ['Mare Sardoum', 7.6, 38.5], ['Mare Tyrrhenum', 12.2, 40.0], ['Mare Africum', 13.2, 35.6],
    ['Mare Adriaticum', 15.4, 43.0], ['Mare Ionium', 18.8, 37.2], ['Mare Aegaeum', 25.0, 38.6], ['Mare Libycum', 24.0, 33.9], ['Mare Alexandrinum', 29.0, 32.4],
    ['Mare Syriacum', 34.0, 34.0], ['Propontis', 28.2, 40.75], ['Pontus Euxinus', 34.0, 43.3]
  ];
  // the homes, in turn order (clockwise round the sea), and which are used at each player count (1984 rulebook)
  const HOME_ORDER = ['Macedonia', 'Galatia', 'Egyptus', 'Numidia', 'Hispania', 'Italia'];
  const HOMES_BY_N = { 2: ['Egyptus', 'Hispania'], 3: ['Macedonia', 'Egyptus', 'Hispania'], 4: ['Macedonia', 'Galatia', 'Numidia', 'Hispania'], 5: ['Macedonia', 'Galatia', 'Egyptus', 'Hispania', 'Italia'], 6: HOME_ORDER.slice() };
  // straits: land links across a narrow sea, and land links that need a galley (1984 rulebook)
  const LAND_LINKS = [['Sicilia', 'Neapolis']];
  const SEA_LINKS = [['Propontis', 'Pontus Euxinus'], ['Oceanus Hesperius', 'Mare Balearicum']];
  const NEED_GALLEY = [['Baetica', 'Tingitana'], ['Sardinia', 'Corsica'], ['Thracia', 'Asia'], ['Thracia', 'Bithynia']];

  // ---------- decoration ----------
  const RIVERS = [
    [[9.5, 47.6], [8.2, 48.9], [7.6, 50.3], [6.8, 51.2], [5.8, 51.9], [4.5, 51.9]],
    [[8.5, 48.0], [11.0, 48.8], [13.5, 48.5], [16.4, 48.2], [18.9, 47.6], [18.9, 46.0], [20.3, 45.2], [22.5, 44.6], [24.5, 43.7], [27.0, 44.1], [28.2, 45.3], [29.6, 45.2]],
    [[6.2, 46.2], [4.8, 45.8], [4.8, 44.5], [4.7, 43.5]], [[4.5, 48.0], [2.4, 48.8], [1.0, 49.3], [0.2, 49.45]], [[4.0, 46.5], [2.5, 47.5], [0.7, 47.4], [-2.0, 47.25]],
    [[0.6, 43.2], [0.6, 44.2], [-0.5, 44.9], [-1.1, 45.5]], [[-4.0, 43.0], [-1.6, 42.0], [0.0, 41.3], [0.8, 40.75]], [[-2.0, 40.5], [-4.0, 39.9], [-6.5, 39.6], [-9.0, 38.75]],
    [[-3.0, 38.0], [-4.8, 37.9], [-6.0, 37.3], [-6.3, 36.85]], [[7.6, 45.0], [9.5, 45.1], [11.5, 45.0], [12.35, 44.95]], [[12.0, 43.5], [12.4, 42.5], [12.3, 41.75]],
    [[32.9, 25.6], [32.6, 26.3], [31.7, 27.2], [31.0, 28.5], [31.2, 30.0], [31.0, 30.6], [30.4, 31.35]], [[38.6, 39.6], [38.2, 37.8], [38.6, 36.5], [40.2, 35.4], [41.2, 34.4], [43.2, 33.2]],
    [[39.6, 38.3], [41.2, 37.4], [42.6, 36.5], [43.0, 35.5], [43.6, 34.2]], [[-2.0, 51.7], [-0.9, 51.5], [0.6, 51.5]], [[20.6, 44.3], [21.5, 43.2], [21.9, 42.0]]
  ];
  const RIDGES = [
    [[-1.8, 43.2], [0.5, 42.7], [2.8, 42.5]], [[6.0, 44.0], [7.0, 45.8], [9.0, 46.4], [11.5, 46.9], [13.5, 47.2], [15.5, 47.4]], [[9.5, 44.3], [11.5, 43.8], [13.2, 42.8], [14.5, 41.6], [15.8, 40.4], [16.2, 39.2]],
    [[15.0, 45.0], [17.0, 43.8], [19.5, 42.3], [20.5, 41.0], [21.5, 39.6], [22.3, 37.6]], [[22.5, 43.2], [25.0, 42.7], [26.8, 42.6]], [[19.0, 49.2], [22.5, 48.9], [25.0, 47.6], [25.8, 45.6], [23.0, 45.4], [22.2, 44.8]],
    [[29.5, 37.2], [32.5, 37.0], [35.0, 37.6], [38.0, 38.0], [41.5, 38.6]], [[32.0, 41.2], [36.0, 40.8], [40.0, 40.5], [42.5, 41.2]], [[-8.0, 31.2], [-5.0, 32.5], [-2.0, 33.5], [1.5, 34.4], [5.0, 35.2], [8.0, 35.3]],
    [[36.0, 33.6], [36.5, 35.0]], [[40.0, 43.2], [43.0, 42.7]], [[-6.5, 40.3], [-3.5, 40.8]], [[-4.0, 37.1], [-2.5, 37.1]], [[2.6, 45.6], [3.0, 44.8]], [[-4.6, 56.5], [-3.6, 55.7]], [[-4.0, 52.9], [-3.6, 51.9]], [[-5.5, 43.0], [-3.5, 43.1]],
    [[8.9, 41.8], [9.2, 42.6]], [[9.2, 40.3], [9.4, 39.8]], [[14.3, 37.8], [15.0, 37.75]], [[24.0, 35.25], [25.8, 35.15]], [[32.8, 34.95], [33.6, 35.1]], [[34.9, 29.3], [35.6, 31.7]], [[23.0, 46.6], [21.8, 46.2]]
  ];

  // ---------- raster ----------
  function scanFill(mask, poly, val) {
    const pts = poly.map(([lon, lat]) => toW(lon, lat));
    for (let j = 0; j < GH; j++) {
      const y = (j + 0.5) * G, xs = [];
      for (let i = 0, n = pts.length; i < n; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.max(0, Math.ceil(xs[k] / G - 0.5)), b = Math.min(GW - 1, Math.floor(xs[k + 1] / G - 0.5)); for (let i = a; i <= b; i++) mask[j * GW + i] = val; }
    }
  }
  // grow regions out from seed cells over cells that pass ok(), up to lim (chamfer distance, x2 orth / x3 diag)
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
    const land = new Uint8Array(GW * GH).fill(1);
    for (const sea of [MED, ATLANTIC, EUXINE, RED]) scanFill(land, sea, 0);
    for (const isl of ISLANDS) scanFill(land, isl, 1);
    const cell = (lon, lat) => { const [x, y] = toW(lon, lat); return Math.min(GH - 1, Math.max(0, (y / G) | 0)) * GW + Math.min(GW - 1, Math.max(0, (x / G) | 0)); };
    // a seed must sit on the right kind of cell: walk out to the nearest one
    const nearest = (c, want) => { if (land[c] === want) return c; const x0 = c % GW, y0 = (c / GW) | 0; for (let r = 1; r < 40; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= GW || y >= GH) continue; if (land[y * GW + x] === want) return y * GW + x; } return c; };
    const rid = new Int16Array(GW * GH).fill(-1);
    const provinces = PROV.map(([name, lon, lat, value], id) => ({ id, name, value, lon, lat, home: HOME_ORDER.includes(name) }));
    grow(rid, provinces.map(p => [nearest(cell(p.lon, p.lat), 1), p.id]), n => land[n] === 1, Math.round(5.4 * SX / G * 2));
    const seas = SEAS.map(([name, lon, lat], k) => ({ id: k, name, lon, lat }));
    grow(rid, seas.map(s => [nearest(cell(s.lon, s.lat), 0), 100 + s.id]), n => land[n] === 0, 1e8);
    // adjacency from shared cell edges
    const P = provinces.length, S = seas.length;
    const pp = {}, ps = {}, ss = {}, key = (a, b) => a < b ? a + ',' + b : b + ',' + a;
    const sum = provinces.map(() => [0, 0, 0]), ssum = seas.map(() => [0, 0, 0]);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const c = y * GW + x, a = rid[c];
      if (a >= 0 && a < 100) { sum[a][0] += x; sum[a][1] += y; sum[a][2]++; } else if (a >= 100) { ssum[a - 100][0] += x; ssum[a - 100][1] += y; ssum[a - 100][2]++; }
      for (const n of [x + 1 < GW ? c + 1 : -1, y + 1 < GH ? c + GW : -1]) {
        if (n < 0) continue; const b = rid[n]; if (a === b || a < 0 || b < 0) continue;
        const k = key(a, b);
        if (a < 100 && b < 100) pp[k] = (pp[k] || 0) + 1; else if (a >= 100 && b >= 100) ss[k] = (ss[k] || 0) + 1; else ps[k] = (ps[k] || 0) + 1;
      }
    }
    const byName = Object.fromEntries(provinces.map(p => [p.name, p.id]));
    provinces.forEach(p => { p.adj = []; p.seas = []; p.cells = sum[p.id][2]; });
    seas.forEach(s => { s.adj = []; s.coast = []; });
    for (const [k, n] of Object.entries(pp)) if (n >= 2) { const [a, b] = k.split(',').map(Number); provinces[a].adj.push(b); provinces[b].adj.push(a); }
    for (const [k, n] of Object.entries(ss)) if (n >= 2) { const [a, b] = k.split(',').map(Number); seas[a - 100].adj.push(b - 100); seas[b - 100].adj.push(a - 100); }
    for (const [k, n] of Object.entries(ps)) if (n >= 2) { const [a, b] = k.split(',').map(Number); const p = Math.min(a, b), s = Math.max(a, b) - 100; provinces[p].seas.push(s); seas[s].coast.push(p); }
    for (const [a, b] of LAND_LINKS) { const x = byName[a], y = byName[b]; if (!provinces[x].adj.includes(y)) { provinces[x].adj.push(y); provinces[y].adj.push(x); } }
    for (const [a, b] of NEED_GALLEY) { const x = byName[a], y = byName[b]; provinces[x].adj = provinces[x].adj.filter(q => q !== y); provinces[y].adj = provinces[y].adj.filter(q => q !== x); }
    const seaByName = Object.fromEntries(seas.map(q => [q.name, q.id]));
    for (const [a, b] of SEA_LINKS) { const x = seaByName[a], y = seaByName[b]; if (!seas[x].adj.includes(y)) { seas[x].adj.push(y); seas[y].adj.push(x); } }
    provinces.forEach(p => { p.adj.sort((a, b) => a - b); p.seas.sort((a, b) => a - b); });
    seas.forEach(s => { s.adj.sort((a, b) => a - b); s.coast.sort((a, b) => a - b); });
    // anchor points (world units): the centre of mass, pulled onto the province if it falls outside
    const anchor = (sx, sy, n, id, lon, lat) => {
      let ax = (sx / n + 0.5) * G, ay = (sy / n + 0.5) * G;
      const c = ((ay / G) | 0) * GW + ((ax / G) | 0);
      if (rid[c] !== id) [ax, ay] = toW(lon, lat);
      return [ax, ay];
    };
    provinces.forEach(p => { [p.x, p.y] = anchor(sum[p.id][0], sum[p.id][1], sum[p.id][2], p.id, p.lon, p.lat); p.coastal = p.seas.length > 0; });
    seas.forEach(s => { [s.x, s.y] = toW(s.lon, s.lat); });
    built = { W, H, G, GW, GH, toW, land, rid, provinces, seas, byName, HOME_ORDER, HOMES_BY_N, MED, ATLANTIC, EUXINE, RED, ISLANDS, RIVERS, RIDGES };
    return built;
  }
  // which province or sea a world point is in (-1 for wilderness or off the map)
  function at(x, y) { const m = build(); const i = (x / G) | 0, j = (y / G) | 0; if (i < 0 || j < 0 || i >= GW || j >= GH) return -1; return m.rid[j * GW + i]; }

  const LRMap = { build, at, W, H, G, GW, GH, toW, HOME_ORDER, HOMES_BY_N };
  if (typeof module !== 'undefined' && module.exports) module.exports = LRMap; else root.LRMap = LRMap;
})(typeof window !== 'undefined' ? window : globalThis);
