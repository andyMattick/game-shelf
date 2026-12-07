/* Patriots’ Road (was Rebels & Redcoats): the map of the colonies. Towns joined by roads, ports joined by the sea lanes.
 * x/z are map coordinates (east is +x, south is +z), from longitude and latitude. */
(function (root) {
  'use strict';
  // [id, name, lon, lat, flags]: k = key city (victory), p = port (sea zone), f = fort, w = frontier
  const T = [
    ['quebec', 'Quebec', -71.2, 46.8, { p: 'stl', f: 1, k: 0 }],
    ['montreal', 'Montreal', -73.6, 45.5, {}],
    ['oswego', 'Oswego', -76.5, 43.45, { w: 1 }],
    ['stanwix', 'Fort Stanwix', -75.45, 43.2, { f: 1, w: 1 }],
    ['ticonderoga', 'Ticonderoga', -73.4, 43.85, { f: 1 }],
    ['saratoga', 'Saratoga', -73.6, 43.1, {}],
    ['albany', 'Albany', -73.75, 42.65, { k: 1 }],
    ['boston', 'Boston', -71.06, 42.36, { k: 1, p: 'ne' }],
    ['worcester', 'Worcester', -71.8, 42.26, {}],
    ['newport', 'Newport', -71.3, 41.49, { p: 'ne' }],
    ['hartford', 'Hartford', -72.7, 41.76, {}],
    ['newhaven', 'New Haven', -72.9, 41.3, { p: 'ny' }],
    ['westpoint', 'West Point', -73.95, 41.4, { f: 1 }],
    ['newyork', 'New York', -74.0, 40.7, { k: 1, p: 'ny' }],
    ['morristown', 'Morristown', -74.48, 40.8, {}],
    ['trenton', 'Trenton', -74.76, 40.22, {}],
    ['philadelphia', 'Philadelphia', -75.16, 39.95, { k: 1, p: 'de' }],
    ['valleyforge', 'Valley Forge', -75.45, 40.1, {}],
    ['lancaster', 'Lancaster', -76.3, 40.04, {}],
    ['fortpitt', 'Fort Pitt', -80.0, 40.44, { f: 1, w: 1 }],
    ['baltimore', 'Baltimore', -76.6, 39.29, { p: 'ch' }],
    ['alexandria', 'Alexandria', -77.05, 38.8, { p: 'ch' }],
    ['richmond', 'Richmond', -77.43, 37.54, {}],
    ['williamsburg', 'Williamsburg', -76.7, 37.27, { k: 1 }],
    ['yorktown', 'Yorktown', -76.5, 37.0, { p: 'ch' }],
    ['hillsborough', 'Hillsborough', -79.1, 36.07, {}],
    ['wilmington', 'Wilmington', -77.94, 34.23, { p: 'ca' }],
    ['camden', 'Camden', -80.6, 34.25, {}],
    ['charleston', 'Charleston', -79.93, 32.78, { k: 1, p: 'ca', f: 1 }],
    ['ninetysix', 'Ninety Six', -82.0, 34.17, { w: 1 }],
    ['augusta', 'Augusta', -81.97, 33.47, {}],
    ['savannah', 'Savannah', -81.1, 32.08, { p: 'ga' }]
  ];
  const ROADS = [
    ['quebec', 'montreal'], ['montreal', 'ticonderoga'], ['montreal', 'oswego'], ['ticonderoga', 'saratoga'], ['saratoga', 'albany'],
    ['albany', 'stanwix'], ['stanwix', 'oswego'], ['albany', 'hartford'], ['albany', 'westpoint'], ['albany', 'worcester'],
    ['boston', 'worcester'], ['worcester', 'hartford'], ['boston', 'newport'], ['newport', 'hartford'], ['hartford', 'newhaven'],
    ['newhaven', 'newyork'], ['newhaven', 'westpoint'], ['westpoint', 'newyork'], ['westpoint', 'morristown'], ['newyork', 'morristown'],
    ['morristown', 'trenton'], ['trenton', 'philadelphia'], ['philadelphia', 'valleyforge'], ['valleyforge', 'lancaster'], ['valleyforge', 'morristown'],
    ['philadelphia', 'baltimore'], ['lancaster', 'baltimore'], ['lancaster', 'fortpitt'], ['fortpitt', 'alexandria'], ['baltimore', 'alexandria'],
    ['alexandria', 'richmond'], ['richmond', 'williamsburg'], ['williamsburg', 'yorktown'], ['richmond', 'hillsborough'], ['hillsborough', 'wilmington'],
    ['hillsborough', 'camden'], ['wilmington', 'charleston'], ['camden', 'charleston'], ['camden', 'ninetysix'], ['ninetysix', 'augusta'],
    ['augusta', 'savannah'], ['charleston', 'savannah']
  ];
  // sea zones in order along the coast; a fleet can carry an army up to two zones
  const SEAS = [
    { id: 'stl', name: 'St. Lawrence', x: 0, z: 0 }, { id: 'ne', name: 'Massachusetts Bay', x: 0, z: 0 }, { id: 'ny', name: 'New York Bight', x: 0, z: 0 },
    { id: 'de', name: 'Delaware Bay', x: 0, z: 0 }, { id: 'ch', name: 'Chesapeake', x: 0, z: 0 }, { id: 'ca', name: 'Carolina Coast', x: 0, z: 0 }, { id: 'ga', name: 'Georgia Coast', x: 0, z: 0 }
  ];
  const SEA_IDX = Object.fromEntries(SEAS.map((s, i) => [s.id, i]));
  // projection: a simple equirectangular centred on the colonies, scaled to ~ 30 x 40 units
  const LON0 = -76.0, LAT0 = 39.5, KX = 2.35 * Math.cos(LAT0 * Math.PI / 180), KZ = 2.35;
  const proj = (lon, lat) => [(lon - LON0) * KX, (LAT0 - lat) * KZ];
  const TOWNS = T.map(([id, name, lon, lat, f], i) => { const [x, z] = proj(lon, lat); return { i, id, name, lon, lat, x, z, key: !!f.k, port: f.p || null, fort: !!f.f, frontier: !!f.w, adj: [] }; });
  const byId = Object.fromEntries(TOWNS.map(t => [t.id, t.i]));
  for (const [a, b] of ROADS) { TOWNS[byId[a]].adj.push(byId[b]); TOWNS[byId[b]].adj.push(byId[a]); }
  // sea zone markers sit off the coast from their ports
  const SEA_POS = { stl: [-69.3, 47.6], ne: [-69.6, 42.0], ny: [-72.6, 40.3], de: [-74.6, 38.9], ch: [-75.4, 37.5], ca: [-77.6, 33.2], ga: [-80.0, 31.4] };
  SEAS.forEach(s => { const [x, z] = proj(...SEA_POS[s.id]); s.x = x; s.z = z; s.ports = TOWNS.filter(t => t.port === s.id).map(t => t.i); });
  // ---- purely visual geography (the rules never read it) ----
  // the mainland coast (lon, lat): along the north shore of the Gulf of St. Lawrence to Quebec, back down the south
  // shore, round New Brunswick and Maine, the bays of New England, Long Island Sound, New York harbour, the Delaware
  // and Chesapeake Bays, the Outer Banks, and the Carolina and Georgia low country. It closes far off the map.
  const COAST = [[-55, 51.5], [-60, 50.3], [-64.5, 50.25], [-66.4, 50.2], [-67.6, 49.35], [-68.6, 48.95], [-69.5, 48.35], [-69.9, 48.0],
    [-70.4, 47.5], [-70.85, 47.08], [-71.08, 46.88], [-71.0, 46.76], [-70.6, 46.9], [-70.1, 47.2], [-69.6, 47.42], [-69.1, 47.72], [-68.5, 48.25],
    [-67.6, 48.65], [-66.4, 49.05], [-65.0, 48.95], [-64.2, 48.6], [-64.8, 48.1], [-65.9, 48.1], [-66.5, 47.95], [-65.2, 47.65], [-64.8, 47.0],
    [-64.5, 46.25], [-63.9, 45.95], [-64.4, 45.45], [-64.95, 45.3], [-65.6, 45.15], [-66.1, 45.2], [-66.7, 45.05], [-67.05, 44.88],
    [-67.4, 44.65], [-67.9, 44.45], [-68.25, 44.25], [-68.6, 44.4], [-68.85, 44.5], [-69.0, 44.15], [-69.5, 43.95], [-69.85, 43.75],
    [-70.2, 43.65], [-70.25, 43.5], [-70.55, 43.25], [-70.75, 43.05], [-70.82, 42.85], [-70.6, 42.65], [-70.85, 42.55], [-71.0, 42.4],
    [-70.95, 42.27], [-70.72, 42.12], [-70.62, 41.95], [-70.52, 41.78], [-70.3, 41.73], [-70.05, 41.77], [-70.02, 41.92], [-70.08, 42.0],
    [-70.2, 42.06], [-70.24, 42.08], [-70.05, 42.05], [-69.94, 41.85], [-69.95, 41.67], [-70.3, 41.63], [-70.66, 41.54], [-70.72, 41.68],
    [-70.95, 41.55], [-71.15, 41.47], [-71.25, 41.62], [-71.35, 41.75], [-71.4, 41.6], [-71.45, 41.42], [-71.6, 41.36], [-71.85, 41.31],
    [-72.1, 41.32], [-72.35, 41.27], [-72.65, 41.25], [-72.92, 41.25], [-73.2, 41.13], [-73.55, 41.0], [-73.78, 40.85], [-73.93, 40.78],
    [-73.97, 40.69], [-74.02, 40.655], [-74.08, 40.63], [-74.18, 40.6], [-74.26, 40.47], [-74.08, 40.44], [-74.0, 40.32], [-74.03, 40.0], [-74.1, 39.7],
    [-74.4, 39.36], [-74.7, 39.08], [-74.95, 38.93], [-74.92, 39.15], [-75.15, 39.28], [-75.42, 39.45], [-75.52, 39.62], [-75.58, 39.6],
    [-75.53, 39.4], [-75.4, 39.15], [-75.18, 38.92], [-75.08, 38.78], [-75.05, 38.4], [-75.25, 38.0], [-75.55, 37.65], [-75.75, 37.35],
    [-75.96, 37.12], [-75.98, 37.35], [-75.92, 37.7], [-75.98, 38.0], [-76.1, 38.25], [-76.28, 38.5], [-76.25, 38.8], [-76.3, 39.05],
    [-76.15, 39.3], [-76.05, 39.55], [-76.2, 39.5], [-76.4, 39.33], [-76.58, 39.25], [-76.45, 39.12], [-76.48, 38.92], [-76.52, 38.65],
    [-76.4, 38.35], [-76.33, 38.06], [-76.28, 37.85], [-76.3, 37.6], [-76.32, 37.38], [-76.38, 37.18], [-76.42, 37.03], [-76.48, 36.94],
    [-76.3, 36.93], [-76.0, 36.92], [-75.92, 36.6], [-75.78, 36.2], [-75.62, 35.75], [-75.47, 35.22], [-75.9, 35.05], [-76.4, 34.68],
    [-76.75, 34.68], [-77.15, 34.6], [-77.55, 34.35], [-77.85, 34.05], [-77.95, 33.85], [-78.3, 33.9], [-78.9, 33.66], [-79.2, 33.32],
    [-79.4, 33.05], [-79.75, 32.85], [-79.98, 32.72], [-80.25, 32.55], [-80.55, 32.42], [-80.72, 32.22], [-80.85, 32.05], [-81.1, 31.75],
    [-81.25, 31.45], [-81.38, 31.12], [-81.45, 30.7], [-81.4, 30.3], [-81.25, 29.8], [-81.0, 29.1], [-80.6, 28.2], [-80.1, 26.6], [-80.3, 25.3],
    [-81.0, 25.1], [-81.6, 25.8], [-82.6, 27.5], [-82.7, 28.8], [-83.6, 29.9], [-84.4, 30.0], [-86.0, 30.4], [-89.0, 30.3], [-100, 29.0], [-100, 56], [-55, 56]];
  // islands (raised above the sea) and lakes (cut out of the land)
  const ISLANDS = [
    [[-73.99, 40.61], [-73.75, 40.58], [-73.2, 40.62], [-72.6, 40.8], [-72.1, 40.95], [-71.86, 41.07], [-72.15, 41.04], [-72.4, 41.08], [-72.7, 40.98], [-73.1, 40.96], [-73.55, 40.9], [-73.8, 40.8], [-73.92, 40.72]], // Long Island
    [[-70.83, 41.35], [-70.45, 41.36], [-70.5, 41.45], [-70.75, 41.46]],                         // Martha's Vineyard
    [[-70.2, 41.24], [-69.98, 41.26], [-70.05, 41.32], [-70.2, 41.3]],                            // Nantucket
    [[-68.45, 44.22], [-68.2, 44.25], [-68.25, 44.42], [-68.42, 44.4]],                           // Mount Desert
    [[-64.4, 49.95], [-61.8, 49.4], [-62.2, 49.0], [-63.8, 49.4]],                                // Anticosti
    [[-64.4, 46.95], [-63.0, 46.45], [-62.0, 46.45], [-62.4, 46.1], [-63.6, 46.2]],               // Prince Edward Island
    [[-71.36, 41.47], [-71.25, 41.47], [-71.22, 41.6], [-71.3, 41.65]]                           // Aquidneck (Newport)
  ];
  const LAKES = [
    [[-79.8, 43.3], [-79.2, 43.17], [-78.0, 43.36], [-77.0, 43.28], [-76.55, 43.52], [-76.2, 43.62], [-76.25, 44.05], [-76.5, 44.22], [-77.2, 44.0], [-78.3, 43.95], [-79.4, 43.68]], // Ontario
    [[-83.4, 41.72], [-82.5, 41.42], [-81.0, 41.78], [-79.8, 42.25], [-78.9, 42.85], [-79.2, 42.98], [-80.4, 42.62], [-81.8, 42.3], [-83.1, 42.05]],   // Erie
    [[-73.4, 43.95], [-73.3, 44.25], [-73.22, 44.6], [-73.3, 45.02], [-73.4, 45.02], [-73.42, 44.6], [-73.48, 44.25]],                                  // Champlain
    [[-73.72, 43.45], [-73.55, 43.83], [-73.48, 43.8], [-73.65, 43.43]],                                                                                // Lake George
    [[-76.75, 36.0], [-76.2, 36.1], [-75.84, 36.05], [-75.7, 35.8], [-75.6, 35.45], [-75.66, 35.28], [-75.95, 35.15], [-76.35, 35.02], [-76.55, 35.12], [-76.3, 35.35], [-76.45, 35.55], [-76.1, 35.68], [-76.4, 35.92]] // Albemarle and Pamlico Sounds
  ];
  const XZ = P => P.map(([lon, lat]) => proj(lon, lat));
  const COAST_XZ = XZ(COAST), ISLANDS_XZ = ISLANDS.map(XZ), LAKES_XZ = LAKES.map(XZ);
  const inPoly = (x, z, P) => { let inside = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside; } return inside; };
  function onLand(x, z) { for (const P of ISLANDS_XZ) if (inPoly(x, z, P)) return true; if (!inPoly(x, z, COAST_XZ)) return false; for (const P of LAKES_XZ) if (inPoly(x, z, P)) return false; return true; }
  const inLake = (x, z) => LAKES_XZ.some(P => inPoly(x, z, P));
  // the Appalachian spine (Blue Ridge to the Catskills, then the Berkshires and Green Mountains), the Allegheny
  // plateau behind it, and the separate ranges: [lon, lat, radius in map units, height]
  const RIDGE = [[-84.6, 34.5], [-83.4, 35.25], [-82.2, 35.85], [-81.2, 36.5], [-80.3, 37.25], [-79.4, 38.15], [-78.6, 39.05], [-77.8, 39.85],
    [-77.0, 40.55], [-76.1, 41.0], [-75.3, 41.35], [-74.6, 41.85], [-74.25, 42.2], [-73.3, 42.55], [-73.0, 43.2], [-72.85, 44.0], [-72.6, 44.9]].map(([a, b]) => proj(a, b));
  const PLATEAU = [[-84.0, 36.6], [-82.4, 37.6], [-80.8, 38.9], [-79.4, 40.3], [-78.0, 41.4], [-76.5, 42.2], [-75.4, 42.4]].map(([a, b]) => proj(a, b));
  const PEAKS = [[-74.15, 44.05, 2.2, 0.75], [-71.35, 44.25, 1.5, 0.8], [-70.2, 45.2, 2.4, 0.45], [-68.9, 45.9, 1.6, 0.4], [-74.3, 42.15, 1.0, 0.25],
    [-82.9, 35.6, 1.6, 0.35], [-70.9, 47.6, 2.2, 0.5], [-72.5, 47.6, 3.0, 0.4], [-67.5, 48.4, 2.0, 0.45], [-66.8, 46.8, 2.5, 0.2]].map(([a, b, r, h]) => { const [x, z] = proj(a, b); return [x, z, r, h]; });
  // rivers (lon, lat) from source to mouth, with their width at the source and at the mouth (map units)
  const R = (w0, w1, pts) => Object.assign(pts.map(([a, b]) => proj(a, b)), { w0, w1 });
  const RIVERS = [
    R(0.07, 0.24, [[-74.05, 43.9], [-73.8, 43.45], [-73.6, 43.25], [-73.62, 42.95], [-73.7, 42.7], [-73.76, 42.4], [-73.9, 42.05], [-73.95, 41.7], [-73.92, 41.4], [-73.88, 41.1], [-73.96, 40.85], [-74.02, 40.7]]), // Hudson
    R(0.05, 0.09, [[-75.6, 43.3], [-75.0, 43.06], [-74.5, 42.95], [-74.0, 42.85], [-73.7, 42.77]]),                     // Mohawk
    R(0.16, 0.32, [[-76.25, 44.12], [-75.5, 44.6], [-74.7, 45.0], [-74.0, 45.3], [-73.55, 45.45], [-73.0, 45.9], [-72.5, 46.3], [-71.8, 46.6], [-71.3, 46.74], [-71.02, 46.8]]), // St. Lawrence
    R(0.05, 0.08, [[-73.33, 45.0], [-73.25, 45.4], [-73.12, 46.0]]),                                                       // Richelieu
    R(0.04, 0.12, [[-71.6, 45.1], [-72.0, 44.4], [-72.3, 43.65], [-72.52, 42.95], [-72.6, 42.2], [-72.64, 41.76], [-72.5, 41.5], [-72.37, 41.29]]), // Connecticut
    R(0.04, 0.09, [[-71.6, 43.65], [-71.48, 42.95], [-71.2, 42.72], [-70.85, 42.82]]),                                    // Merrimack
    R(0.04, 0.1, [[-69.9, 45.5], [-69.72, 44.6], [-69.75, 44.1], [-69.8, 43.8]]),                                         // Kennebec
    R(0.04, 0.12, [[-68.7, 45.7], [-68.7, 45.0], [-68.78, 44.7], [-68.85, 44.5]]),                                        // Penobscot
    R(0.05, 0.2, [[-75.3, 41.95], [-75.0, 41.5], [-74.75, 41.35], [-75.1, 40.97], [-75.2, 40.7], [-75.0, 40.42], [-74.73, 40.2], [-74.95, 40.06], [-75.11, 39.96], [-75.3, 39.84], [-75.55, 39.61]]), // Delaware
    R(0.03, 0.06, [[-76.1, 40.65], [-75.7, 40.3], [-75.45, 40.12], [-75.25, 39.97], [-75.2, 39.88]]),                    // Schuylkill
    R(0.06, 0.17, [[-75.6, 42.1], [-75.9, 41.6], [-75.95, 41.25], [-76.8, 40.86], [-76.92, 40.3], [-76.5, 40.0], [-76.2, 39.7], [-76.08, 39.55]]), // Susquehanna
    R(0.05, 0.4, [[-78.8, 39.65], [-78.2, 39.5], [-77.73, 39.32], [-77.3, 39.05], [-77.08, 38.88], [-77.0, 38.76], [-77.15, 38.6], [-77.25, 38.45], [-77.0, 38.32], [-76.65, 38.2], [-76.36, 38.06]]), // Potomac
    R(0.04, 0.2, [[-77.9, 38.4], [-77.45, 38.3], [-77.0, 37.98], [-76.6, 37.7], [-76.32, 37.58]]),                         // Rappahannock
    R(0.05, 0.25, [[-78.6, 37.65], [-77.9, 37.6], [-77.42, 37.5], [-77.2, 37.3], [-76.95, 37.2], [-76.72, 37.1], [-76.48, 36.95]]), // James
    R(0.04, 0.12, [[-79.0, 35.75], [-78.6, 35.0], [-78.1, 34.45], [-77.9, 34.2], [-77.94, 33.9]]),                        // Cape Fear
    R(0.04, 0.09, [[-80.1, 35.6], [-79.75, 34.6], [-79.35, 33.6], [-79.22, 33.35]]),                                      // Pee Dee
    R(0.04, 0.1, [[-81.0, 35.6], [-80.85, 35.0], [-80.56, 34.3], [-80.45, 33.85], [-80.0, 33.5], [-79.4, 33.1]]),         // Wateree and Santee
    R(0.04, 0.13, [[-82.9, 34.75], [-82.35, 34.1], [-81.93, 33.52], [-81.6, 32.9], [-81.2, 32.2], [-81.06, 32.12], [-80.88, 32.04]]), // Savannah
    R(0.05, 0.09, [[-79.4, 41.85], [-79.6, 41.2], [-79.85, 40.7], [-80.0, 40.46]]),                                       // Allegheny
    R(0.04, 0.08, [[-80.0, 39.5], [-79.88, 40.1], [-79.98, 40.43]]),                                                      // Monongahela
    R(0.1, 0.16, [[-80.02, 40.45], [-80.3, 40.66], [-80.62, 40.6], [-80.72, 40.0], [-81.3, 39.4], [-82.0, 39.0], [-82.6, 38.6], [-83.5, 38.7], [-84.8, 39.1]]) // Ohio
  ];
  const MAP = { TOWNS, ROADS, SEAS, SEA_IDX, byId, proj, onLand, inLake, COAST_XZ, ISLANDS_XZ, LAKES_XZ, RIDGE, PLATEAU, PEAKS, RIVERS, KEYS: TOWNS.filter(t => t.key).map(t => t.i) };
  root.RCMap = MAP;
  if (typeof module !== 'undefined') module.exports = MAP;
})(typeof window !== 'undefined' ? window : globalThis);
