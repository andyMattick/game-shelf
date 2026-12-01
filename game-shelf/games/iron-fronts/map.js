/* Iron Fronts — the map builder. A theater is data (theaters/*.js): coastlines and water as (lon, lat) polygons,
 * region polygons (which side of a 1941 border a piece of land is on, or out of play), and seeds for every land
 * territory and sea zone. build(theater) rasterizes the coasts over a lon/lat grid, grows each territory outward from
 * its seeds inside its own region (so territories follow coasts and borders), grows the sea zones over open water,
 * and works out who borders whom from shared cell edges (plus the theater's own links and cuts, for straits).
 * Pure JS, deterministic, runs in node and in browsers. One build per theater id, cached. */
(function (root) {
  'use strict';
  const TH = root.IFTheaters || (root.IFTheaters = { list: [], byId: {}, add(t) { if (!this.byId[t.id]) this.list.push(t); this.byId[t.id] = t; return t; } });

  // cell types: 0 open water in play, 1 land out of play, 2 lake / water out of play, 3 land in play
  function scanFill(G, poly, fn) {
    const pts = poly.map(([lon, lat]) => G.toW(lon, lat)), GW = G.GW, GH = G.GH, C = G.C;
    for (let j = 0; j < GH; j++) {
      const y = (j + 0.5) * C, xs = [];
      for (let i = 0, n = pts.length; i < n; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.ceil(xs[k] / C - 0.5)), b = Math.min(GW - 1, Math.floor(xs[k + 1] / C - 0.5));
        for (let i = a; i <= b; i++) fn(j * GW + i);
      }
    }
  }
  // multi-source growth (chamfer distance), each cell taken by its nearest seed through cells that pass ok()
  function grow(G, rid, seeds, ok, lim) {
    const GW = G.GW, GH = G.GH, dist = new Int32Array(GW * GH).fill(1e9), buckets = [];
    const push = (d, c) => { (buckets[d] || (buckets[d] = [])).push(c); };
    for (const [c, id] of seeds) { dist[c] = 0; rid[c] = id; push(0, c); }
    for (let d = 0; d < buckets.length; d++) {
      const b = buckets[d]; if (!b) continue;
      for (const c of b) {
        if (dist[c] !== d) continue;
        const x = c % GW, y = (c / GW) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
          const n = ny * GW + nx; if (!ok(n, rid[c])) continue;
          const nd = d + (dx && dy ? 3 : 2); if (nd > lim || nd >= dist[n]) continue;
          dist[n] = nd; rid[n] = rid[c]; push(nd, n);
        }
      }
      buckets[d] = null;
    }
  }

  const cache = {};
  function build(th) {
    if (typeof th === 'string') th = TH.byId[th];
    if (cache[th.id]) return cache[th.id];
    const B = th.bounds, lon0 = B[0], lon1 = B[1], lat0 = B[2], lat1 = B[3];
    const kx = Math.cos((th.refLat != null ? th.refLat : (lat0 + lat1) / 2) * Math.PI / 180);
    const SY = 20, SX = SY * kx, C = th.cell * SY;     // map pixels: 20 a degree of latitude
    const W = (lon1 - lon0) * SX, H = (lat1 - lat0) * SY, GW = Math.round(W / C), GH = Math.round(H / C);
    const toW = (lon, lat) => [(lon - lon0) * SX, (lat1 - lat) * SY];
    const toLL = (x, y) => [lon0 + x / SX, lat1 - y / SY];
    const G = { GW, GH, C, toW };
    const n = GW * GH, land = new Uint8Array(n), reg = new Uint8Array(n);
    // the land: a base (everything land, or nothing) with polygons added and carved, then islands on top
    if (th.base === 'land') land.fill(1);
    for (const p of th.land || []) scanFill(G, p, c => { land[c] = 1; });
    for (const p of th.water || []) scanFill(G, p, c => { land[c] = 0; });
    for (const p of th.islands || []) scanFill(G, p, c => { land[c] = 1; });
    for (const p of th.lakes || []) scanFill(G, p, c => { if (land[c]) land[c] = 2; });
    for (const p of th.waterOff || []) scanFill(G, p, c => { if (land[c] === 0) land[c] = 2; });
    // regions: tag 0 is out of play; the theater lists region polygons in order, later ones win
    const tags = ['off'].concat(th.regions.map(r => r.tag).filter((t, i, a) => a.indexOf(t) === i && t !== 'off'));
    const tagId = t => tags.indexOf(t);
    for (const r of th.regions) scanFill(G, r.poly, c => { reg[c] = tagId(r.tag); });
    for (let c = 0; c < n; c++) if (land[c] === 1 && reg[c] > 0) land[c] = 3;
    const cell = (lon, lat) => { const [x, y] = toW(lon, lat); return Math.min(GH - 1, Math.max(0, (y / C) | 0)) * GW + Math.min(GW - 1, Math.max(0, (x / C) | 0)); };
    const nearest = (c, ok) => { if (ok(c)) return c; const x0 = c % GW, y0 = (c / GW) | 0; for (let r = 1; r < 40; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= GW || y >= GH) continue; if (ok(y * GW + x)) return y * GW + x; } return -1; };

    // ---- nodes: land territories first, then the sea zones
    const nodes = [];
    for (const t of th.territories) {
      const seeds = t.seeds || [[t.lon, t.lat]];
      nodes.push(Object.assign({}, t, { id: nodes.length, sea: false, lon: seeds[0][0], lat: seeds[0][1], seeds, rt: tagId(t.region), cityLL: t.city || seeds[0] }));
    }
    const NL = nodes.length;
    for (const s of th.seas) nodes.push(Object.assign({}, s, { id: nodes.length, sea: true, seeds: s.seeds || [[s.lon, s.lat]], value: 0 }));
    const rid = new Int16Array(n).fill(-1);
    const landSeeds = [], seaSeeds = [];
    for (const nd of nodes) for (const [lon, lat] of nd.seeds) {
      const want = nd.sea ? (c => land[c] === 0 && rid[c] < 0) : (c => land[c] === 3 && reg[c] === nd.rt);
      const c = nearest(cell(lon, lat), want);
      if (c < 0) throw new Error(`${th.id}: no room for the seed of ${nd.name}`);
      (nd.sea ? seaSeeds : landSeeds).push([c, nd.id]);
    }
    // a territory with a claim polygon owns every land cell inside it (still within its region)
    for (const nd of nodes) if (!nd.sea && nd.claim) scanFill(G, nd.claim, c => { if (land[c] === 3 && reg[c] === nd.rt) { rid[c] = nd.id; landSeeds.push([c, nd.id]); } });
    grow(G, rid, landSeeds, (c, from) => land[c] === 3 && reg[c] === nodes[from].rt && (rid[c] < 0 || !nodes[rid[c]].claim || rid[c] === from), 1e8);
    grow(G, rid, seaSeeds, c => land[c] === 0, th.seaReach || 1e8);
    for (let c = 0; c < n; c++) { if (land[c] === 3 && rid[c] < 0) land[c] = 1; if (land[c] === 0 && rid[c] < 0) land[c] = 2; }
    // ---- adjacency from shared cell edges (diagonal touches count for islands and straits only with links)
    const cnt = new Map(), key = (a, b) => a < b ? a * 1000 + b : b * 1000 + a;
    const sum = nodes.map(() => [0, 0, 0]);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const c = y * GW + x, a = rid[c];
      if (a >= 0) { sum[a][0] += x; sum[a][1] += y; sum[a][2]++; }
      for (const m of [x + 1 < GW ? c + 1 : -1, y + 1 < GH ? c + GW : -1]) {
        if (m < 0) continue; const b = rid[m]; if (a === b || a < 0 || b < 0) continue;
        const k = key(a, b); cnt.set(k, (cnt.get(k) || 0) + 1);
      }
    }
    const byName = {}; nodes.forEach(nd => { byName[nd.name] = nd.id; });
    const idOf = nm => { if (!(nm in byName)) throw new Error(`${th.id}: unknown place ${nm}`); return byName[nm]; };
    const cut = new Set((th.cuts || []).map(([a, b]) => key(idOf(a), idOf(b))));
    nodes.forEach(nd => { nd.adj = []; nd.cells = sum[nd.id][2]; });
    for (const [k, v] of cnt) {
      const a = Math.floor(k / 1000), b = k % 1000, A = nodes[a], B2 = nodes[b];
      if (cut.has(k)) continue;
      const need = A.sea && B2.sea ? 3 : A.sea || B2.sea ? 1 : 2;
      if (v < need) continue;
      A.adj.push(b); B2.adj.push(a);
    }
    for (const [a, b] of th.links || []) { const x = idOf(a), y = idOf(b); if (!nodes[x].adj.includes(y)) { nodes[x].adj.push(y); nodes[y].adj.push(x); } }
    nodes.forEach(nd => nd.adj.sort((a, b) => a - b));
    // ---- anchors: the centre of mass (pulled to the seed when it falls outside), and the city spot
    nodes.forEach(nd => {
      if (!nd.cells) throw new Error(`${th.id}: ${nd.name} got no cells`);
      const s = sum[nd.id]; let ax = (s[0] / s[2] + 0.5) * C, ay = (s[1] / s[2] + 0.5) * C;
      const c = ((ay / C) | 0) * GW + ((ax / C) | 0);
      if (rid[c] !== nd.id || nd.anchor) { const p = nd.anchor || nd.seeds[0], q = nearest(cell(p[0], p[1]), k => rid[k] === nd.id); ax = (q % GW + 0.5) * C; ay = (((q / GW) | 0) + 0.5) * C; }
      nd.x = ax; nd.y = ay;
      if (!nd.sea) { const p = nd.cityLL, q = nearest(cell(p[0], p[1]), k => rid[k] === nd.id); nd.cx = (q % GW + 0.5) * C; nd.cy = (((q / GW) | 0) + 0.5) * C; }
    });
    const M = { th, id: th.id, W, H, C, GW, GH, SX, SY, lon0, lon1, lat0, lat1, toW, toLL, land, reg, tags, rid, nodes, NL, byName, idOf,
      at(x, y) { const i = (x / C) | 0, j = (y / C) | 0; if (i < 0 || j < 0 || i >= GW || j >= GH) return -1; return rid[j * GW + i]; } };
    cache[th.id] = M;
    return M;
  }

  const IFMap = { build, theaters: TH };
  if (typeof module !== 'undefined' && module.exports) module.exports = IFMap; else root.IFMap = IFMap;
})(typeof window !== 'undefined' ? window : globalThis);
