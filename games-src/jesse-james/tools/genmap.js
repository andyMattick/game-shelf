// node tools/genmap.js > map.js
// Builds the board for Chasing Jesse James: about 200 numbered stops on the Missouri-Kansas border country of the
// 1870s. Real towns sit at their real places (lon/lat), farms, fords, ranches and camps fill the country between,
// and the three ways to travel are worked out from the geography:
//   horse  - short hops between neighbouring stops (a relative-neighbourhood graph plus a few extra short links),
//            crossing the Missouri only at a ferry town
//   stage  - the stage roads between stage stations (medium distance)
//   train  - the 1870s rail lines, stopping only at the bigger stations
//   river  - riverboat landings on the Missouri, for Jesse's back trail only
'use strict';
const LON0 = -96.3, LON1 = -92.0, LAT0 = 37.75, LAT1 = 40.15;
const KX = 111.32 * Math.cos(39 * Math.PI / 180), KY = 111.0;
const W = (LON1 - LON0) * KX, H = (LAT1 - LAT0) * KY;
const P = (lon, lat) => [(lon - LON0) * KX, (LAT1 - lat) * KY];
let seed = 1870;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- rivers (lon, lat) ----
const RIVERS = [
  { name: 'Missouri River', w: 1.6, big: true, pts: [[-95.45, 40.16], [-95.22, 39.96], [-94.97, 39.86], [-94.88, 39.76], [-95.02, 39.64], [-95.11, 39.55], [-94.99, 39.45], [-94.91, 39.34], [-94.84, 39.22], [-94.63, 39.12], [-94.45, 39.15], [-94.26, 39.22], [-94.02, 39.21], [-93.87, 39.20], [-93.54, 39.23], [-93.26, 39.33], [-93.08, 39.39], [-92.88, 39.26], [-92.79, 39.06], [-92.66, 38.98], [-92.45, 38.91], [-92.31, 38.72], [-92.17, 38.59], [-91.98, 38.62]] },
  { name: 'Kansas River', w: 0.9, pts: [[-96.31, 39.19], [-95.96, 39.15], [-95.68, 39.07], [-95.45, 39.02], [-95.24, 38.985], [-95.0, 39.0], [-94.8, 39.07], [-94.63, 39.12]] },
  { name: 'Osage River', w: 0.8, pts: [[-94.32, 38.22], [-93.95, 38.12], [-93.62, 38.13], [-93.38, 38.23], [-92.95, 38.31], [-92.6, 38.41], [-92.35, 38.5], [-92.17, 38.59]] },
  { name: 'Marais des Cygnes', w: 0.6, pts: [[-95.7, 38.5], [-95.27, 38.6], [-94.95, 38.5], [-94.62, 38.3], [-94.32, 38.22]] },
  { name: 'Grand River', w: 0.7, pts: [[-94.05, 40.16], [-93.92, 39.92], [-93.62, 39.76], [-93.32, 39.6], [-93.08, 39.39]] },
  { name: 'Neosho River', w: 0.6, pts: [[-96.31, 38.42], [-96.0, 38.25], [-95.72, 38.1], [-95.45, 37.88], [-95.35, 37.74]] }
].map(r => ({ ...r, xy: r.pts.map(([a, b]) => P(a, b)) }));
const MO = RIVERS[0].xy;

// ---- named places: r rail station, s stage station, l riverboat landing, b bank (1 or 2 bags), f ferry, h hideout ----
const TOWNS = [
  ['Kansas City', -94.58, 39.10, 'r s l b2 f'], ['Independence', -94.42, 39.09, 's b1'], ['Liberty', -94.42, 39.25, 's b1'],
  ['St. Joseph', -94.85, 39.77, 'r s l b2 f'], ['Lawrence', -95.24, 38.96, 'r s b1'], ['Topeka', -95.68, 39.04, 'r s b1'],
  ['Leavenworth', -94.92, 39.31, 'r s l f'], ['Atchison', -95.12, 39.56, 'r s l f'], ['Gallatin', -93.96, 39.91, 's b1'],
  ['Richmond', -93.97, 39.28, 's b1'], ['Lexington', -93.88, 39.18, 's l b1 f'], ['Sedalia', -93.23, 38.70, 'r s b1'],
  ['Jefferson City', -92.17, 38.57, 'r s l b2 f'], ['Columbia', -92.33, 38.95, 's b1'], ['Boonville', -92.74, 38.97, 's l f'],
  ['Glasgow', -92.84, 39.22, 's l f'], ['Chillicothe', -93.55, 39.79, 'r s'], ['Cameron', -94.24, 39.74, 'r s'],
  ['Kearney', -94.36, 39.37, 's'], ['Warrensburg', -93.74, 38.76, 'r s'], ['Harrisonville', -94.35, 38.65, 's'],
  ['Clinton', -93.78, 38.37, 's'], ['Osceola', -93.70, 38.05, 's'], ['Nevada', -94.35, 37.84, 'r s'],
  ['Fort Scott', -94.71, 37.84, 'r s'], ['Paola', -94.88, 38.57, 'r s'], ['Olathe', -94.82, 38.88, 's'],
  ['Ottawa', -95.27, 38.62, 's b1'], ['Emporia', -96.18, 38.40, 'r s'], ['Garnett', -95.24, 38.28, 's'],
  ['Iola', -95.40, 37.92, 's'], ['Holton', -95.74, 39.47, 's'], ['Oskaloosa', -95.31, 39.22, 's'],
  ['Platte City', -94.78, 39.37, 's'], ['Plattsburg', -94.45, 39.57, 's'], ['Savannah', -94.83, 39.94, 's'],
  ['Hamilton', -94.00, 39.74, 's'], ['Brookfield', -93.07, 39.78, 's'], ['Carrollton', -93.50, 39.36, 'r s b1'],
  ['Marshall', -93.20, 39.12, 's'], ['Higginsville', -93.72, 39.07, 's'], ["Lee's Summit", -94.38, 38.91, 's'],
  ['Pleasant Hill', -94.27, 38.79, 's'], ['Holden', -93.99, 38.71, ''], ['Tipton', -92.78, 38.66, 's'],
  ['California', -92.57, 38.63, ''], ['Moberly', -92.44, 39.42, 'r s'], ['Macon', -92.47, 39.74, 'r s'],
  ['Huntsville', -92.55, 39.44, ''], ['Fayette', -92.68, 39.15, 's'], ['Keytesville', -92.94, 39.43, 's'],
  ['Brunswick', -93.13, 39.42, 's f'], ['Miami', -93.23, 39.32, 'f'], ['Waverly', -93.52, 39.21, 'f'],
  ['Butler', -94.33, 38.26, 's'], ['Osawatomie', -94.95, 38.50, ''], ['Mound City', -94.81, 38.14, 's'],
  ['Burlington', -95.74, 38.19, 's'], ['Weston', -94.90, 39.41, 'f'], ['Parkville', -94.68, 39.19, 'f'],
  ['Excelsior Springs', -94.23, 39.34, ''], ['Missouri City', -94.30, 39.24, 'f'], ['Versailles', -92.84, 38.43, 's'],
  ['Warsaw', -93.38, 38.24, 's'], ['Trenton', -93.62, 40.08, 's'], ['Linneus', -93.19, 39.88, ''],
  ['Wamego', -96.26, 39.20, 'r s'], ['Hiawatha', -95.54, 39.85, 's'], ['Troy', -95.09, 39.78, 's'],
  ['Valley Falls', -95.46, 39.34, ''], ['Burlingame', -95.83, 38.75, 's'], ['Baldwin City', -95.19, 38.78, ''],
  ['Gardner', -94.93, 38.81, 's'], ['Lone Jack', -94.17, 38.87, ''], ['Centralia', -92.14, 39.21, 'r s'],
  ['Rocheport', -92.56, 38.98, ''], ['Knob Noster', -93.56, 38.77, ''], ['Lathrop', -94.33, 39.55, ''],
  ['Osage City', -95.82, 38.63, ''], ['Lyndon', -95.68, 38.61, ''], ['Seneca', -96.06, 39.83, 's'],
  ['Stockton', -93.80, 37.70 + 0.12, ''], ['Lamar', -94.27, 37.80, ''],
  // hideouts (Jesse escapes from one with enough loot)
  ['Samuel Farm', -94.29, 39.45, 'h'], ['Ozark Hollow', -92.42, 37.92, 'h'], ['Indian Territory Trail', -96.05, 37.87, 'h']
].map(([name, lon, lat, f]) => {
  const fl = f.split(' ').filter(Boolean), b = fl.find(x => /^b\d$/.test(x));
  return { name, xy: P(lon, lat), rail: fl.includes('r'), stage: fl.includes('s'), landing: fl.includes('l'), bank: b ? +b[1] : 0, ferry: fl.includes('f'), hideout: fl.includes('h'), town: !fl.includes('h') };
});
const RAIL_LINES = [ // the routes the track follows (stations in capitals of the list = where the train stops)
  ['St. Joseph', 'Atchison', 'Leavenworth', 'Kansas City'],
  ['St. Joseph', 'Cameron', 'Chillicothe', 'Macon'],
  ['Cameron', 'Kansas City'],
  ['Macon', 'Moberly', 'Centralia'],
  ['Moberly', 'Carrollton', 'Kansas City'],
  ['Kansas City', 'Lawrence', 'Topeka', 'Wamego'],
  ['Atchison', 'Topeka', 'Emporia'],
  ['Kansas City', 'Paola', 'Fort Scott'],
  ['Kansas City', 'Warrensburg', 'Sedalia', 'Jefferson City'],
  ['Sedalia', 'Nevada']
];
// the towns the track passes through between stations (drawing only)
const RAIL_VIA = { 'Kansas City|Warrensburg': ['Independence', "Lee's Summit", 'Pleasant Hill', 'Holden'], 'Warrensburg|Sedalia': ['Knob Noster'], 'Sedalia|Jefferson City': ['Tipton', 'California'], 'Kansas City|Paola': ['Olathe'], 'Sedalia|Nevada': ['Clinton'], 'Atchison|Topeka': ['Valley Falls'], 'Topeka|Emporia': ['Burlingame', 'Osage City'], 'Kansas City|Cameron': ['Liberty', 'Kearney', 'Lathrop'], 'St. Joseph|Cameron': [], 'Cameron|Chillicothe': ['Hamilton'], 'Chillicothe|Macon': ['Brookfield'], 'Moberly|Carrollton': ['Huntsville', 'Keytesville', 'Brunswick'], 'Carrollton|Kansas City': ['Richmond', 'Missouri City'], 'Kansas City|Lawrence': [], 'Macon|Moberly': [] };

const segX = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
const crossesMO = (a, b) => { for (let i = 0; i < MO.length - 1; i++) if (segX(a, b, MO[i], MO[i + 1])) return true; return false; };
const crossesRiver = (a, b, R) => { for (let i = 0; i < R.xy.length - 1; i++) if (segX(a, b, R.xy[i], R.xy[i + 1])) return true; return false; };
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
const riverDist = p => { let m = 1e9; for (const R of RIVERS) for (let i = 0; i < R.xy.length - 1; i++) m = Math.min(m, segD(p, R.xy[i], R.xy[i + 1])); return m; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---- fill the country between the towns ----
const SUR = ['Miller', 'Hadley', 'Pike', 'Cole', 'Bledsoe', 'Younger', 'Ford', 'Samuels', 'Hite', 'Wymore', 'Clement', 'Todd', 'Thrailkill', 'Poole', 'Shepherd', 'Pence', 'Cummins', 'Wood', 'Bassham', 'Ryan', 'Chiles', 'Hulse', 'Gregg', 'Little', 'McCoy', 'Rucker', 'Dalton', 'Haley', 'Bryant', 'Garrett', 'Tucker', 'Ashby', 'Boone', 'Fletcher', 'Crump', 'Barker', 'Logan', 'Pruitt', 'Hendren', 'Mabry', 'Dunlap', 'Gentry', 'Rowe', 'Weller', 'Stone', 'Talley', 'Harlan', 'Easley', 'Vance', 'Bowman', 'Coburn', 'Lyle', 'Murdock', 'Ralston', 'Teague', 'Prather', 'Lacey', 'Whitlow', 'Kemper', 'Ogden'];
const NAT = ['Cedar', 'Walnut', 'Hickory', 'Turkey', 'Elk', 'Bear', 'Panther', 'Plum', 'Willow', 'Sugar', 'Crooked', 'Big Blue', 'Little Blue', 'Black Jack', 'Lone Elm', 'Bull', 'Coon', 'Mulberry', 'Wildcat', 'Honey', 'Stranger', 'Wakarusa', 'Fishing', 'Sni-A-Bar', 'Tabo', 'Clear', 'Muddy', 'Dry', 'Shoal', 'Spring', 'Buffalo', 'Pony', 'Rattlesnake', 'Deer', 'Owl', 'Beaver', 'Hog', 'Locust', 'Sycamore', 'Pawpaw'];
const FARM = ['farm', 'farm', 'farm', 'place', 'ranch', 'homestead', 'mill', 'tavern', 'store', 'smithy'];
const NATK = ['Creek', 'Ford', 'Crossing', 'Grove', 'Spring', 'Ridge', 'Hollow', 'Bluff', 'Camp', 'Prairie', 'Church', 'Schoolhouse', 'Knob', 'Bottoms'];
const used = new Set(TOWNS.map(t => t.name));
function genName(p) {
  for (let k = 0; k < 50; k++) {
    let n; const r = rnd();
    if (r < 0.48) n = SUR[Math.floor(rnd() * SUR.length)] + ' ' + FARM[Math.floor(rnd() * FARM.length)];
    else n = NAT[Math.floor(rnd() * NAT.length)] + ' ' + NATK[Math.floor(rnd() * NATK.length)];
    if (riverDist(p) < 9 && rnd() < 0.5) n = NAT[Math.floor(rnd() * NAT.length)] + ' ' + (rnd() < 0.5 ? 'Landing' : 'Ford');
    if (!used.has(n)) { used.add(n); return n; }
  }
  return 'Stop ' + used.size;
}
const pts = TOWNS.map(t => t.xy);
const TARGET = 200, MARGIN = 7;
let minD = 19.5, tries = 0;
const extra = [];
while (TOWNS.length + extra.length < TARGET && tries < 200000) {
  tries++; if (tries % 20000 === 0) minD *= 0.95;
  const p = [MARGIN + rnd() * (W - 2 * MARGIN), MARGIN + rnd() * (H - 2 * MARGIN)];
  if (riverDist(p) < 3.2) continue;
  let ok = true; for (const q of pts) if (dist(p, q) < minD) { ok = false; break; }
  if (!ok) continue;
  pts.push(p); extra.push({ name: null, xy: p, rail: false, stage: false, landing: false, bank: 0, ferry: false, hideout: false, town: false });
}
for (const e of extra) e.name = genName(e.xy);
let S = TOWNS.concat(extra);
// number the stops in rows from the top left, like a page of print
const ROW = 22;
S.sort((a, b) => Math.floor(a.xy[1] / ROW) - Math.floor(b.xy[1] / ROW) || a.xy[0] - b.xy[0]);
S.forEach((s, i) => { s.id = i + 1; });
const byName = Object.fromEntries(S.map(s => [s.name, s]));
for (const line of RAIL_LINES) for (const n of line) if (!byName[n]) throw new Error('no town ' + n);

// ---- horse: relative neighbourhood graph, then a few extra short links ----
const key = (a, b) => a < b ? a + '-' + b : b + '-' + a;
const horse = new Map();
const N = S.length;
const ok = (a, b) => { const A = S[a].xy, B = S[b].xy; if (crossesMO(A, B) && !(S[a].ferry || S[b].ferry)) return false; return true; };
for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
  const d = dist(S[i].xy, S[j].xy); if (d > 38) continue;
  let rng = true; for (let k = 0; k < N && rng; k++) { if (k === i || k === j) continue; if (Math.max(dist(S[i].xy, S[k].xy), dist(S[j].xy, S[k].xy)) < d) rng = false; }
  if (rng && ok(i, j)) horse.set(key(i, j), [i, j]);
}
// extra short links: Gabriel edges shorter than 26 km, added sparingly
const deg = new Array(N).fill(0); for (const [a, b] of horse.values()) { deg[a]++; deg[b]++; }
const gab = [];
for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
  if (horse.has(key(i, j))) continue; const A = S[i].xy, B = S[j].xy, d = dist(A, B); if (d > 30) continue;
  const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; let g = true; for (let k = 0; k < N && g; k++) if (k !== i && k !== j && dist(S[k].xy, m) < d / 2) g = false;
  if (g && ok(i, j)) gab.push([i, j, d]);
}
gab.sort((a, b) => a[2] - b[2]);
for (const [i, j] of gab) { if (deg[i] >= 4 || deg[j] >= 4) continue; if (rnd() < 0.55) { horse.set(key(i, j), [i, j]); deg[i]++; deg[j]++; } }
// make sure every stop has at least 2 horse links
for (let i = 0; i < N; i++) {
  while (deg[i] < 2) {
    let best = -1, bd = 1e9; for (let j = 0; j < N; j++) { if (j === i || horse.has(key(i, j)) || !ok(i, j)) continue; const d = dist(S[i].xy, S[j].xy); if (d < bd) { bd = d; best = j; } }
    if (best < 0) break; horse.set(key(i, best), [i, best]); deg[i]++; deg[best]++;
  }
}
// horse links must not cross each other
const hl = [...horse.entries()].sort((a, b) => dist(S[b[1][0]].xy, S[b[1][1]].xy) - dist(S[a[1][0]].xy, S[a[1][1]].xy));
for (const [k, [a, b]] of hl) {
  for (const [k2, [c, d]] of horse) { if (k2 === k || a === c || a === d || b === c || b === d) continue; if (segX(S[a].xy, S[b].xy, S[c].xy, S[d].xy)) { if (deg[a] > 2 && deg[b] > 2) { horse.delete(k); deg[a]--; deg[b]--; } break; } }
}

// ---- stage: roads between stage stations ----
// a few more stage stations out in the country so the stage reaches every corner
const stageSet = S.filter(s => s.stage);
for (const s of S.filter(s => !s.stage && !s.hideout).sort(() => rnd() - 0.5)) {
  let near = 1e9; for (const t of stageSet) near = Math.min(near, dist(s.xy, t.xy)); if (near > 34) { s.stage = true; stageSet.push(s); }
}
const stage = new Map();
const SI = stageSet.map(s => S.indexOf(s));
for (let a = 0; a < SI.length; a++) for (let b = a + 1; b < SI.length; b++) {
  const i = SI[a], j = SI[b], A = S[i].xy, B = S[j].xy, d = dist(A, B); if (d > 62) continue;
  const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; let g = true;
  for (const k of SI) if (k !== i && k !== j && dist(S[k].xy, m) < d / 2 * 0.92) { g = false; break; }
  if (!g) continue;
  if (crossesMO(A, B) && !(S[i].ferry || S[j].ferry)) continue;
  stage.set(key(i, j), [i, j]);
}
// prune crossing stage roads (keep the shorter)
const sl = [...stage.entries()].sort((a, b) => dist(S[b[1][0]].xy, S[b[1][1]].xy) - dist(S[a[1][0]].xy, S[a[1][1]].xy));
for (const [k, [a, b]] of sl) for (const [k2, [c, d]] of stage) { if (k2 === k || a === c || a === d || b === c || b === d) continue; if (segX(S[a].xy, S[b].xy, S[c].xy, S[d].xy)) { stage.delete(k); break; } }

// thin the stage roads: a station keeps at most 4 roads, the longest go first
{ const sd = new Array(N).fill(0); for (const [a, b] of stage.values()) { sd[a]++; sd[b]++; }
  const byLen = [...stage.entries()].sort((a, b) => dist(S[b[1][0]].xy, S[b[1][1]].xy) - dist(S[a[1][0]].xy, S[a[1][1]].xy));
  for (const [k, [a, b]] of byLen) if ((sd[a] > 4 || sd[b] > 4) && sd[a] > 2 && sd[b] > 2) { stage.delete(k); sd[a]--; sd[b]--; }
  for (const [k, [a, b]] of byLen) if (stage.has(k) && sd[a] > 3 && sd[b] > 3 && rnd() < 0.5) { stage.delete(k); sd[a]--; sd[b]--; } }
// ---- train ----
const train = new Map();
const railPaths = [];
for (const line of RAIL_LINES) for (let i = 0; i < line.length - 1; i++) {
  const a = byName[line[i]], b = byName[line[i + 1]]; a.rail = b.rail = true;
  train.set(key(S.indexOf(a), S.indexOf(b)), [S.indexOf(a), S.indexOf(b)]);
  const via = RAIL_VIA[line[i] + '|' + line[i + 1]] || (RAIL_VIA[line[i + 1] + '|' + line[i]] || []).slice().reverse();
  railPaths.push({ a: a.id, b: b.id, via: via.map(n => byName[n].id) });
}
// ---- riverboat: consecutive landings along the Missouri ----
const along = p => { let best = 1e9, at = 0, acc = 0; for (let i = 0; i < MO.length - 1; i++) { const a = MO[i], b = MO[i + 1], l = dist(a, b), d = segD(p, a, b); if (d < best) { best = d; const dx = b[0] - a[0], dy = b[1] - a[1]; at = acc + Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (l * l))) * l; } acc += l; } return at; };
const land = S.filter(s => s.landing).sort((a, b) => along(a.xy) - along(b.xy));
const river = [];
for (let i = 0; i < land.length - 1; i++) river.push([S.indexOf(land[i]), S.indexOf(land[i + 1])]);

// ---- errands (Andy, Nov 29): a general store (new clothes) in some towns, stables (a fresh, unknown horse) at some
// ranches, farms and liveries. No stop has both, so shaking off a sighting takes at least two stops.
const adjH = Array.from({ length: N }, () => []); for (const [a, b] of horse.values()) { adjH[a].push(b); adjH[b].push(a); }
const within = (i, flag, n) => { let f = [i]; const seen = new Set(f); for (let k = 0; k <= n; k++) { if (f.some(x => S[x][flag])) return true; const nx = []; for (const x of f) for (const y of adjH[x]) if (!seen.has(y)) { seen.add(y); nx.push(y); } f = nx; } return false; };
for (const s of S) { if (s.town && !s.hideout && rnd() < (s.rail ? 0.25 : 0.42)) s.store = true; }
for (const s of S) { if (s.store || s.hideout) continue; if ((!s.town && /ranch|farm|homestead|smithy/.test(s.name) && rnd() < 0.55) || (s.town && !s.rail && rnd() < 0.18)) s.stables = true; }
// every stop has each errand within 3 horse links
for (const flag of ['store', 'stables']) for (let i = 0; i < N; i++) if (!within(i, flag, 3)) {
  let f = [i]; const seen = new Set(f); let done = false;
  for (let k = 0; k < 3 && !done; k++) { const nx = []; for (const x of f) for (const y of adjH[x]) if (!seen.has(y)) { seen.add(y); nx.push(y); } f = nx; for (const y of f.sort(() => rnd() - 0.5)) { const s = S[y]; if (s.hideout || s.store || s.stables) continue; if (flag === 'store' ? s.town || k === 2 : true) { s[flag] = true; done = true; break; } } }
}
console.error('stores', S.filter(s => s.store).length, 'stables', S.filter(s => s.stables).length);
// ---- checks ----
function connected(edges) { const adj = Array.from({ length: N }, () => []); for (const [a, b] of edges) { adj[a].push(b); adj[b].push(a); } const seen = new Set([0]), q = [0]; while (q.length) { const x = q.shift(); for (const y of adj[x]) if (!seen.has(y)) { seen.add(y); q.push(y); } } return seen.size; }
const H_ = [...horse.values()], S_ = [...stage.values()], T_ = [...train.values()];
if (connected(H_) !== N) { console.error('horse graph not connected', connected(H_), N); }
console.error(`stops ${N} (towns ${TOWNS.length}), horse ${H_.length} links, stage ${S_.length} links at ${stageSet.length} stations, train ${T_.length} links at ${S.filter(s => s.rail).length} stations, river ${river.length} links, banks ${S.filter(s => s.bank).length}`);

// ---- starting stops: spread out, away from towns ----
const generic = S.filter(s => !s.town && !s.hideout && !s.bank);
const pick = (n, avoid, far) => { const out = []; const pool = generic.filter(s => !avoid.includes(s)); for (let k = 0; k < 4000 && out.length < n; k++) { const s = pool[Math.floor(rnd() * pool.length)]; if (out.includes(s)) continue; if (out.some(o => dist(o.xy, s.xy) < far)) continue; out.push(s); } return out; };
const startL = pick(14, [], 45), startJ = pick(14, startL, 40);

const r1 = v => Math.round(v * 10) / 10;
const out = {
  name: 'Missouri-Kansas border country, 1870s', W: r1(W), H: r1(H), LON0, LON1, LAT0, LAT1, KX: r1(KX * 1000) / 1000, KY,
  stops: S.map(s => { const o = { id: s.id, name: s.name, x: r1(s.xy[0]), y: r1(s.xy[1]) }; if (s.town) o.town = 1; if (s.rail) o.rail = 1; if (s.stage) o.stage = 1; if (s.landing) o.landing = 1; if (s.bank) o.bank = s.bank; if (s.ferry) o.ferry = 1; if (s.hideout) o.hideout = 1; if (s.store) o.store = 1; if (s.stables) o.stables = 1; return o; }),
  edges: { h: H_.map(([a, b]) => [S[a].id, S[b].id]), s: S_.map(([a, b]) => [S[a].id, S[b].id]), t: T_.map(([a, b]) => [S[a].id, S[b].id]), r: river.map(([a, b]) => [S[a].id, S[b].id]) },
  rails: railPaths,
  rivers: RIVERS.map(r => ({ name: r.name, w: r.w, big: !!r.big, pts: r.xy.map(p => [r1(p[0]), r1(p[1])]) })),
  starts: { jesse: startJ.map(s => s.id), law: startL.map(s => s.id) }
};
for (const k of ['h', 's', 't', 'r']) out.edges[k].forEach(e => e.sort((a, b) => a - b));
process.stdout.write(`/* Chasing Jesse James: the board. Generated by tools/genmap.js (node tools/genmap.js > map.js); edit that, not this.
 * ${out.stops.length} numbered stops on the Missouri-Kansas border country of the 1870s. x and y are kilometres from the
 * north-west corner (${LON0}, ${LAT1}); real towns sit at their real places. Edges: h horse, s stage, t train, r riverboat. */
(function (root) {
  const MAP = ${JSON.stringify(out)};
  if (typeof module !== 'undefined' && module.exports) module.exports = MAP; else root.JJMap = MAP;
})(typeof window !== 'undefined' ? window : globalThis);
`);
