/* Iron Fronts — theater: Eastern Front, summer 1941. Germany (with its minor allies' land counted as German) against
 * the Soviet Union, from the North Cape to the Caucasus. All outlines are our own simplified (lon, lat) polygons.
 * Water is carved out of a land base; the 1941 frontier is a region polygon, so territories grow on the right side
 * of it. Sweden, Turkey, Iran, Italy and the West are out of play. */
(function (root) {
  'use strict';
  const TH = root.IFTheaters || (root.IFTheaters = { list: [], byId: {}, add(t) { if (!this.byId[t.id]) this.list.push(t); this.byId[t.id] = t; return t; } });

  // ---------- water ----------
  const ATLANTIC = [[3, 52.0], [4.4, 52.2], [4.8, 52.9], [5.6, 53.35], [6.9, 53.5], [8.0, 53.55], [8.5, 53.9], [8.85, 54.3], [8.6, 54.9], [8.15, 55.5], [8.1, 56.4], [8.5, 57.0], [9.6, 57.4],
    [10.6, 57.75], [11.2, 58.3], [11.2, 59.0], [10.7, 59.9], [10.4, 59.3], [9.5, 59.0], [8.0, 58.1], [7.0, 58.0], [5.6, 58.6], [5.0, 59.3], [5.0, 60.5], [4.9, 61.5], [5.0, 62.0], [6.2, 62.6],
    [8.0, 63.2], [9.5, 63.8], [10.6, 64.6], [12.2, 65.6], [13.0, 66.7], [14.0, 67.6], [15.2, 68.4], [16.4, 69.1], [18.0, 69.7], [19.8, 70.0], [21.8, 70.3], [23.7, 70.8], [25.7, 71.1], [27.9, 71.0],
    [29.0, 70.4], [31.0, 70.3], [32.8, 69.6], [33.1, 69.1], [35.0, 69.2], [37.5, 68.6], [39.8, 68.0], [41.2, 67.2], [40.4, 66.4], [39.0, 66.0], [36.5, 66.3], [34.8, 66.6], [33.0, 66.8], [32.5, 67.1],
    [33.6, 66.4], [34.7, 65.8], [34.6, 64.5], [36.0, 64.0], [37.8, 64.4], [39.5, 64.6], [40.5, 64.6], [40.0, 65.1], [41.8, 66.1], [43.5, 66.3], [44.2, 66.0], [44.5, 66.8], [43.8, 68.3], [46.0, 68.2],
    [48.5, 67.7], [52.5, 68.5], [54.0, 68.3], [56.0, 68.6], [58.5, 68.9], [60.5, 69.0], [63, 69.4], [63, 73], [3, 73]];
  const BALTIC = [[10.6, 57.75], [10.5, 57.3], [10.2, 56.6], [10.9, 56.4], [10.3, 55.95], [9.75, 55.6], [9.6, 55.25], [9.85, 54.9], [10.1, 54.5], [11.0, 54.0], [11.6, 54.1], [12.4, 54.4],
    [13.4, 54.6], [14.2, 53.95], [15.5, 54.2], [16.8, 54.6], [18.3, 54.8], [18.7, 54.4], [19.6, 54.5], [20.0, 54.95], [21.1, 55.25], [21.0, 56.1], [21.0, 56.9], [21.6, 57.4], [22.6, 57.75],
    [23.3, 57.1], [24.1, 57.0], [24.4, 57.6], [23.7, 58.4], [23.4, 58.9], [23.5, 59.25], [24.7, 59.45], [26.0, 59.6], [27.8, 59.45], [28.8, 59.8], [29.9, 59.95], [29.2, 60.2], [28.1, 60.5],
    [26.8, 60.45], [25.0, 60.15], [23.2, 59.85], [22.4, 60.3], [21.4, 60.7], [21.5, 61.2], [21.3, 62.0], [21.6, 63.1], [22.5, 63.8], [23.8, 64.6], [24.9, 65.0], [25.4, 65.0], [25.2, 65.6],
    [24.5, 65.85], [23.0, 65.8], [22.2, 65.6], [21.5, 65.2], [21.1, 64.5], [20.3, 63.8], [19.0, 63.2], [17.8, 62.6], [17.3, 61.7], [17.2, 60.7], [18.4, 60.2], [18.9, 59.8], [18.2, 59.3],
    [17.0, 58.6], [16.8, 58.2], [16.5, 57.3], [16.0, 56.6], [15.0, 56.15], [14.3, 55.9], [13.0, 55.4], [12.9, 55.6], [12.6, 56.0], [12.6, 56.6], [11.9, 57.6], [11.6, 58.3], [11.2, 58.3]];
  const BLACK = [[29.1, 41.2], [28.1, 41.6], [27.6, 42.4], [27.9, 43.2], [28.6, 43.8], [28.8, 44.4], [29.6, 44.85], [29.7, 45.4], [30.2, 45.8], [30.8, 46.4], [31.6, 46.6], [32.5, 46.1], [33.5, 45.95],
    [32.6, 45.4], [33.5, 44.9], [33.5, 44.55], [34.4, 44.45], [35.4, 45.0], [36.4, 45.05], [36.5, 45.35], [35.5, 45.4], [35.0, 45.75], [35.4, 46.6], [36.8, 46.75], [38.2, 47.1], [39.2, 47.2],
    [38.3, 46.6], [38.2, 46.0], [37.4, 45.4], [36.85, 45.4], [36.8, 45.1], [37.4, 44.75], [37.8, 44.65], [38.9, 44.3], [39.7, 43.6], [40.9, 43.0], [41.6, 42.2], [41.6, 41.6], [40.5, 41.0],
    [39.7, 41.0], [37.9, 41.0], [36.3, 41.3], [35.1, 42.0], [33.3, 42.0], [31.4, 41.3], [30.0, 41.2]];
  const CASPIAN = [[47.9, 45.8], [49.2, 46.3], [51.0, 46.9], [51.9, 47.1], [53.2, 46.4], [53.0, 45.3], [51.5, 45.0], [51.3, 44.4], [52.3, 42.9], [52.8, 41.8], [53.0, 40.6], [52.9, 40.0], [53.9, 39.5],
    [53.9, 37.5], [49.0, 37.5], [49.0, 38.4], [49.3, 39.4], [49.5, 40.2], [50.4, 40.4], [49.9, 40.4], [49.4, 41.0], [48.6, 41.8], [47.6, 42.9], [47.3, 44.0], [46.9, 44.6], [47.4, 45.4]];
  const AEGEAN = [[22.6, 40.55], [23.6, 40.2], [24.2, 40.75], [25.9, 40.85], [26.2, 40.2], [26.5, 39.4], [26.8, 38.5], [22.8, 38.5], [22.9, 39.4], [22.6, 40.0]];
  const MARMARA = [[26.7, 40.4], [27.5, 40.95], [29.0, 41.0], [29.2, 40.7], [28.0, 40.35], [27.2, 40.35]];
  const ADRIATIC = [[12.3, 45.4], [13.6, 45.75], [13.6, 45.0], [14.5, 45.2], [15.2, 44.4], [16.4, 43.5], [17.6, 42.9], [18.6, 42.4], [19.4, 41.8], [19.5, 41.0], [19.3, 40.3], [20.0, 39.6],
    [20.6, 38.5], [16.0, 38.5], [16.6, 39.6], [17.2, 40.4], [18.5, 40.1], [17.9, 40.6], [16.9, 41.1], [16.1, 41.9], [15.0, 42.0], [14.0, 42.6], [13.6, 43.5], [12.6, 44.1], [12.3, 44.9]];
  const TYRRHENIAN = [[3, 43.4], [4.5, 43.4], [6.0, 43.1], [7.4, 43.7], [8.8, 44.4], [10.2, 43.9], [10.5, 42.9], [11.1, 42.4], [12.2, 41.8], [13.0, 41.3], [14.3, 40.8], [15.0, 40.2], [15.7, 40.0],
    [16.0, 38.5], [3, 38.5]];
  const ISLANDS = [
    [[18.1, 57.1], [18.7, 56.9], [19.2, 57.8], [18.8, 57.95], [18.2, 57.6]], // Gotland
    [[21.9, 58.3], [22.5, 57.95], [23.3, 58.5], [22.3, 58.65]], // Saaremaa
    [[11.0, 55.4], [11.3, 55.2], [12.1, 55.0], [12.6, 55.6], [12.5, 56.1], [11.8, 55.95], [11.0, 55.75]], // Zealand
    [[9.7, 55.5], [10.1, 55.1], [10.8, 55.2], [10.8, 55.5], [10.4, 55.6]], // Funen
    [[11.0, 54.85], [12.1, 54.6], [12.2, 54.9], [11.2, 54.95]], // Lolland
    [[8.6, 41.9], [9.2, 41.4], [9.55, 42.1], [9.4, 43.0], [8.7, 42.6]], // Corsica
    [[8.2, 40.9], [8.5, 39.1], [9.0, 38.9], [9.7, 39.4], [9.8, 40.6], [9.2, 41.25]], // Sardinia
    [[14.7, 55.15], [15.15, 55.0], [15.1, 55.3]] // Bornholm
  ];
  const LAKES = [
    [[31.0, 59.95], [32.6, 60.2], [32.9, 60.8], [32.0, 61.6], [30.9, 61.7], [30.0, 61.0], [30.6, 60.4]], // Ladoga
    [[35.0, 60.95], [36.2, 61.2], [36.5, 61.8], [35.6, 62.8], [34.6, 62.6], [34.3, 61.6]], // Onega
    [[27.4, 58.0], [27.9, 58.1], [27.7, 58.9], [27.2, 58.8]], // Peipus
    [[12.5, 58.8], [13.9, 58.6], [14.0, 59.3], [12.9, 59.4]], // Vänern
    [[37.3, 59.0], [38.3, 58.6], [38.9, 58.2], [38.2, 58.8]] // Rybinsk
  ];

  // ---------- regions: the German side, the Soviet side (its June 1941 frontier), and land out of play ----------
  const AXIS = [[3, 73], [33, 73], [33, 40], [3, 40]];
  const SOVIET = [[31.5, 73], [31.5, 69.9], [30.6, 69.6], [28.6, 68.8], [29.0, 68.0], [28.8, 67.2], [29.6, 66.4], [29.7, 65.4], [30.0, 64.2], [30.8, 63.2], [31.3, 62.5], [29.9, 61.6], [28.6, 61.1],
    [27.6, 60.5], [26.0, 60.0], [21.0, 58.5], [20.5, 56.5], [21.07, 55.95], [21.7, 55.6], [22.0, 55.08], [22.8, 54.4], [22.6, 53.8], [22.0, 53.2], [22.3, 52.6], [23.2, 52.3], [23.6, 52.0],
    [23.9, 51.4], [24.1, 50.8], [23.6, 50.3], [22.8, 49.75], [22.7, 49.05], [23.6, 48.8], [24.6, 48.0], [25.3, 47.85], [26.1, 47.95], [26.6, 48.25], [27.3, 48.1], [28.0, 47.3], [28.2, 46.4],
    [28.1, 45.5], [28.7, 45.25], [29.8, 45.1], [31, 44], [41.55, 41.45], [42.5, 41.4], [43.5, 41.1], [43.6, 40.5], [44.8, 39.7], [45.5, 39.0], [46.5, 38.9], [48.0, 38.5], [48.9, 38.4], [53, 38],
    [64, 38], [64, 73]];
  const WEST = [[2, 37], [2, 53.6], [7.2, 53.45], [7.0, 52.2], [6.0, 51.8], [6.1, 50.8], [6.1, 50.1], [6.5, 49.5], [7.6, 49.1], [8.2, 49.0], [7.6, 47.6], [8.6, 47.7], [9.6, 47.5], [9.6, 47.05],
    [10.5, 46.9], [12.2, 47.05], [13.7, 46.5], [14.4, 46.2], [14.2, 45.4], [13.9, 44.9], [19, 40], [16, 37]];
  const SOUTH = [[18.5, 42.3], [19.3, 42.2], [19.8, 42.6], [20.6, 42.0], [20.6, 41.1], [21.0, 40.9], [22.4, 41.15], [24.5, 41.55], [25.5, 41.3], [26.3, 41.7], [27.0, 42.1], [28.2, 42.0],
    [29.5, 41.5], [41.55, 41.45], [42.5, 41.4], [43.5, 41.1], [43.6, 40.5], [44.8, 39.7], [45.5, 39.0], [46.5, 38.9], [48.0, 38.5], [48.9, 38.4], [50, 37], [18, 37]];
  const SWEDEN = [[11.4, 59.1], [12.4, 60.1], [12.4, 61.3], [12.1, 62.5], [12.3, 63.6], [14.0, 64.6], [15.0, 66.0], [16.2, 67.3], [17.5, 68.1], [19.0, 68.5], [20.5, 69.05], [22.3, 68.5],
    [23.6, 67.9], [23.7, 66.9], [24.15, 65.85], [22, 64], [18, 60], [19.6, 58.2], [19.6, 56.5], [16, 55.8], [12.85, 55.35], [12.75, 56.0], [11.9, 57.4], [11.0, 58.6]];
  const KAZAKH = [[51.9, 46.9], [51.5, 48.5], [51.0, 50.0], [52.5, 51.2], [55.0, 51.4], [57.5, 51.0], [61.5, 50.5], [64, 50.4], [64, 37], [52, 37]];

  // ---------- rivers and mountains (decoration for the 3D board) ----------
  const RIVERS = [
    [[32.2, 55.8], [31.0, 54.6], [30.5, 53.3], [30.6, 51.9], [30.5, 50.45], [31.8, 49.4], [33.4, 49.0], [34.5, 48.4], [35.1, 47.8], [34.2, 47.2], [33.4, 46.8], [32.5, 46.6]], // Dnieper
    [[37.4, 54.5], [38.6, 52.0], [39.2, 51.0], [40.6, 50.2], [42.0, 49.8], [43.4, 48.9], [42.3, 47.8], [40.8, 47.5], [39.4, 47.2]], // Don
    [[33.0, 57.2], [35.9, 56.85], [38.0, 57.6], [40.0, 57.7], [43.9, 56.35], [46.5, 56.1], [49.1, 55.75], [49.5, 54.3], [50.0, 53.2], [48.0, 52.5], [46.0, 51.5], [45.2, 50.1], [44.5, 48.7],
      [46.4, 47.6], [47.9, 46.4], [48.2, 45.9]], // Volga
    [[16.3, 48.2], [18.9, 47.8], [19.0, 47.5], [18.9, 46.0], [20.5, 44.8], [22.4, 44.6], [24.0, 43.7], [26.0, 44.0], [27.9, 44.1], [28.1, 45.3], [29.6, 45.2]], // Danube
    [[11.0, 48.7], [13.4, 48.6], [16.3, 48.2]], // upper Danube
    [[14.6, 53.4], [15.5, 51.9], [16.9, 51.1], [18.2, 50.1]], // Oder
    [[18.6, 54.3], [18.8, 53.0], [19.7, 52.6], [21.0, 52.25], [21.7, 51.4], [21.8, 50.5], [20.0, 50.0], [19.2, 49.6]], // Vistula
    [[9.0, 53.9], [10.0, 53.5], [11.6, 52.1], [12.2, 51.2], [14.0, 50.5]], // Elbe
    [[24.1, 57.0], [26.5, 55.9], [27.6, 55.4], [28.6, 55.5]], // Daugava
    [[40.7, 64.5], [42.0, 63.0], [44.6, 61.1], [46.0, 60.7]], // Northern Dvina
    [[49.1, 55.75], [52.0, 55.8], [53.0, 56.6], [56.2, 58.0], [57.6, 59.2]], // Kama
    [[29.1, 46.7], [28.7, 47.6], [28.0, 48.4], [26.9, 48.8], [25.5, 49.0]], // Dniester
    [[51.4, 47.1], [51.4, 49.0], [51.4, 50.2], [52.6, 51.4], [55.1, 51.8], [57.6, 51.2], [58.8, 51.6]], // Ural
    [[36.2, 47.0], [37.8, 48.2], [39.2, 49.1], [38.6, 50.3], [37.1, 50.9]] // Donets
  ];
  const RANGES = [
    { pts: [[19.0, 49.5], [21.0, 49.3], [23.0, 48.9], [24.6, 47.9], [25.6, 47.2], [26.0, 46.0], [25.7, 45.4], [24.3, 45.4], [22.6, 45.3], [22.0, 45.0]], h: 0.42, w: 0.55, sharp: true }, // Carpathians
    { pts: [[6.9, 45.9], [8.0, 46.3], [9.5, 46.6], [11.0, 46.9], [12.6, 47.1], [14.0, 47.1], [15.6, 47.4]], h: 0.85, w: 0.55, sharp: true }, // Alps
    { pts: [[13.6, 45.9], [15.0, 45.2], [16.8, 44.0], [18.0, 43.2], [19.6, 42.6], [20.8, 42.2]], h: 0.42, w: 0.6, sharp: true }, // Dinaric Alps
    { pts: [[22.4, 43.2], [24.0, 42.75], [26.0, 42.75]], h: 0.36, w: 0.4, sharp: true }, // Balkan Mountains
    { pts: [[23.0, 41.8], [24.5, 41.65]], h: 0.4, w: 0.35, sharp: true }, // Rila and Rhodopes
    { pts: [[37.5, 44.8], [40.0, 43.7], [42.5, 43.1], [44.5, 42.7], [46.5, 41.8], [48.5, 41.0], [49.5, 40.6]], h: 1.0, w: 0.5, sharp: true }, // Caucasus
    { pts: [[43.0, 41.4], [44.8, 40.8], [46.2, 39.6]], h: 0.5, w: 0.5, sharp: true }, // Lesser Caucasus
    { pts: [[59.5, 68.5], [59.8, 66.0], [59.2, 64.0], [59.3, 62.0], [59.0, 60.0], [59.6, 57.5], [59.2, 55.5], [58.6, 53.6], [58.0, 51.8]], h: 0.34, w: 0.7, sharp: true }, // Urals
    { pts: [[6.5, 59.5], [8.0, 61.0], [9.5, 62.0], [12.0, 63.5], [14.0, 65.5], [16.5, 67.5], [19.5, 69.0]], h: 0.55, w: 0.85, sharp: true }, // Scandinavian mountains
    { pts: [[33.6, 44.75], [34.5, 44.8]], h: 0.16, w: 0.2, sharp: false }, // Crimean mountains
    { pts: [[12.5, 50.4], [14.5, 50.8], [16.5, 50.3]], h: 0.2, w: 0.3, sharp: false }, // Ore and Sudeten
    { pts: [[33.0, 67.6], [34.0, 67.7]], h: 0.18, w: 0.35, sharp: false }, // Khibiny
    { pts: [[7.5, 47.9], [8.5, 48.6], [9.8, 48.4]], h: 0.14, w: 0.35, sharp: false } // Black Forest and Swabian Jura
  ];

  // ---------- the territories ----------
  // value: income a turn; vc: a victory city; cap: the power's capital; fac: a factory at the start
  const T = (name, owner, value, extra) => Object.assign({ name, owner, value, region: owner === 'de' ? 'axis' : 'sov' }, extra);
  const territories = [
    T('Germany', 'de', 8, { seeds: [[12.6, 52.4]], city: [13.4, 52.5], vc: 'Berlin', cap: true, fac: true }),
    T('West Germany', 'de', 4, { seeds: [[8.2, 51.0]], city: [7.0, 51.45], vc: null, fac: true, town: 'Essen' }),
    T('South Germany', 'de', 3, { seeds: [[10.8, 48.6]], city: [11.58, 48.14], town: 'Munich' }),
    T('East Prussia', 'de', 2, { seeds: [[20.8, 54.2]], city: [20.5, 54.7], town: 'Königsberg' }),
    T('Poland', 'de', 3, { seeds: [[20.8, 51.6], [18.0, 52.2]], city: [21.0, 52.23], vc: 'Warsaw' }),
    T('Bohemia', 'de', 2, { seeds: [[15.0, 49.8]], city: [14.42, 50.08], town: 'Prague' }),
    T('Austria', 'de', 3, { seeds: [[14.5, 47.6]], city: [16.37, 48.2], vc: 'Vienna' }),
    T('Slovakia', 'de', 1, { seeds: [[19.6, 48.75]], city: [17.1, 48.15], town: 'Bratislava' }),
    T('Hungary', 'de', 2, { seeds: [[19.5, 47.0], [23.2, 47.2]], city: [19.04, 47.5], vc: 'Budapest' }),
    T('Romania', 'de', 3, { seeds: [[25.8, 45.0], [27.0, 46.8]], city: [26.1, 44.43], vc: 'Bucharest' }),
    T('Bulgaria', 'de', 2, { seeds: [[25.0, 42.7]], city: [23.32, 42.7], town: 'Sofia' }),
    T('Yugoslavia', 'de', 2, { seeds: [[18.5, 44.2]], city: [20.46, 44.8], town: 'Belgrade' }),
    T('Denmark', 'de', 2, { seeds: [[9.2, 56.1], [11.8, 55.5], [10.3, 55.35], [11.6, 54.8]], city: [12.57, 55.68], town: 'Copenhagen' }),
    T('Norway', 'de', 2, { seeds: [[9.5, 60.8]], city: [10.75, 59.91], town: 'Oslo' }),
    T('Northern Norway', 'de', 1, { seeds: [[15.5, 67.3]], city: [17.4, 68.43], town: 'Narvik' }),
    T('Finland', 'de', 2, { seeds: [[25.5, 61.8]], city: [24.94, 60.17], vc: 'Helsinki' }),
    T('Lapland', 'de', 1, { seeds: [[26.5, 67.8]], city: [25.7, 66.5], town: 'Rovaniemi' }),
    // the Soviet Union
    T('Moscow', 'su', 6, { seeds: [[37.6, 55.6]], city: [37.62, 55.75], vc: 'Moscow', cap: true, fac: true }),
    T('Leningrad', 'su', 3, { seeds: [[31.2, 59.2]], city: [30.32, 59.94], vc: 'Leningrad', fac: true }),
    T('Karelia', 'su', 1, { seeds: [[33.5, 63.4]], city: [34.36, 61.79], town: 'Petrozavodsk' }),
    T('Murmansk', 'su', 1, { seeds: [[35.0, 67.9]], city: [33.08, 68.97], town: 'Murmansk', port: true }),
    T('Archangel', 'su', 1, { seeds: [[43.0, 64.0]], city: [40.54, 64.54], town: 'Archangel', port: true }),
    T('Vologda', 'su', 1, { seeds: [[41.0, 60.2]], city: [39.9, 59.22], town: 'Vologda' }),
    T('Kalinin', 'su', 1, { seeds: [[34.0, 57.3]], city: [35.9, 56.86], town: 'Kalinin' }),
    T('Smolensk', 'su', 1, { seeds: [[31.6, 54.7]], city: [32.05, 54.78], town: 'Smolensk' }),
    T('Belorussia', 'su', 1, { seeds: [[27.3, 53.2]], city: [27.56, 53.9], vc: 'Minsk' }),
    T('Baltic States', 'su', 1, { seeds: [[24.6, 56.7], [25.6, 58.6], [22.6, 58.3]], city: [24.11, 56.95], vc: 'Riga' }),
    T('Western Ukraine', 'su', 1, { seeds: [[25.4, 50.3]], city: [24.03, 49.84], town: 'Lvov' }),
    T('Ukraine', 'su', 2, { seeds: [[30.6, 49.6]], city: [30.52, 50.45], vc: 'Kiev' }),
    T('Bessarabia', 'su', 1, { seeds: [[29.3, 47.3]], city: [30.73, 46.48], town: 'Odessa' }),
    T('Crimea', 'su', 1, { seeds: [[34.3, 45.2]], city: [33.52, 44.6], vc: 'Sevastopol', claim: [[32.4, 46.0], [33.6, 46.05], [34.6, 45.95], [35.3, 45.6], [36.7, 45.5], [36.7, 44.3], [32.4, 44.3]] }),
    T('Kharkov', 'su', 2, { seeds: [[36.6, 49.5]], city: [36.23, 49.99], town: 'Kharkov', fac: true }),
    T('Bryansk', 'su', 1, { seeds: [[34.8, 52.9]], city: [34.37, 53.25], town: 'Bryansk' }),
    T('Voronezh', 'su', 1, { seeds: [[40.2, 51.6]], city: [39.2, 51.67], town: 'Voronezh' }),
    T('Rostov', 'su', 2, { seeds: [[39.4, 48.2]], city: [39.72, 47.23], town: 'Rostov' }),
    T('Stalingrad', 'su', 2, { seeds: [[44.2, 48.8]], city: [44.52, 48.71], vc: 'Stalingrad', fac: true }),
    T('Kuban', 'su', 1, { seeds: [[40.0, 45.3]], city: [38.98, 45.04], town: 'Krasnodar' }),
    T('North Caucasus', 'su', 1, { seeds: [[44.3, 44.2]], city: [45.7, 43.32], town: 'Grozny' }),
    T('Transcaucasia', 'su', 2, { seeds: [[46.4, 41.0]], city: [49.87, 40.41], vc: 'Baku', oil: true }),
    T('Gorky', 'su', 2, { seeds: [[44.6, 56.9]], city: [44.0, 56.33], town: 'Gorky', fac: true }),
    T('Kazan', 'su', 1, { seeds: [[50.4, 56.2]], city: [49.12, 55.79], town: 'Kazan' }),
    T('Kuibyshev', 'su', 1, { seeds: [[51.0, 53.2]], city: [50.1, 53.2], town: 'Kuibyshev' }),
    T('Saratov', 'su', 1, { seeds: [[46.6, 51.4]], city: [46.03, 51.53], town: 'Saratov' }),
    T('Urals', 'su', 2, { seeds: [[58.8, 57.0]], city: [60.6, 56.84], town: 'Sverdlovsk', fac: true }),
    T('Kirov', 'su', 1, { seeds: [[51.5, 60.5]], city: [49.66, 58.6], town: 'Kirov' }),
    T('Astrakhan', 'su', 1, { seeds: [[46.8, 46.6]], city: [48.03, 46.35], town: 'Astrakhan' })
  ];
  const seas = [
    { name: 'North Sea', lon: 5.6, lat: 55.8 },
    { name: 'Norwegian Sea', lon: 6.5, lat: 66.0 },
    { name: 'Barents Sea', lon: 36.0, lat: 71.0, convoy: true },
    { name: 'White Sea', lon: 38.6, lat: 65.6, convoy: true },
    { name: 'South Baltic', lon: 16.8, lat: 55.4 },
    { name: 'North Baltic', lon: 21.2, lat: 58.9 },
    { name: 'Gulf of Bothnia', lon: 20.4, lat: 62.6 },
    { name: 'West Black Sea', lon: 30.8, lat: 43.6 },
    { name: 'East Black Sea', lon: 37.0, lat: 43.2, seeds: [[37.0, 43.2], [37.0, 46.2]] }
  ];

  TH.add({
    id: 'eastern', name: 'Eastern Front 1941', short: 'Eastern Front', year: 1941,
    blurb: 'Germany against the Soviet Union, from the North Cape to the Caucasus. Mostly armies and air power, with small fleets in the Baltic, the Black Sea and the Arctic.',
    bounds: [4.5, 62.5, 39.0, 71.5], refLat: 55, cell: 0.15, base: 'land', seaReach: 1e8,
    water: [ATLANTIC, BALTIC, BLACK, CASPIAN, AEGEAN, MARMARA, ADRIATIC, TYRRHENIAN], islands: ISLANDS, lakes: LAKES, waterOff: [CASPIAN, AEGEAN, MARMARA, ADRIATIC, TYRRHENIAN],
    regions: [{ tag: 'axis', poly: AXIS }, { tag: 'sov', poly: SOVIET }, { tag: 'off', poly: WEST }, { tag: 'off', poly: SOUTH }, { tag: 'off', poly: SWEDEN }, { tag: 'off', poly: KAZAKH }],
    territories, seas,
    links: [['Crimea', 'Kuban'], ['North Sea', 'South Baltic']],
    cuts: [['Norwegian Sea', 'South Baltic'], ['North Sea', 'North Baltic']],
    rivers: RIVERS, ranges: RANGES, climate: 'eastern',
    labels: [['BARENTS SEA', 40, 70.6], ['NORWEGIAN SEA', 4.2, 67.5], ['BALTIC SEA', 18.6, 55.7], ['BLACK SEA', 34.0, 43.0], ['CASPIAN SEA', 50.6, 42.5], ['S W E D E N', 15.4, 62.5], ['T U R K E Y', 34.5, 40.0],
      ['NORTH SEA', 5.2, 57.0], ['K A Z A K H S T A N', 57.5, 47.0]],
    powers: [
      { key: 'de', name: 'Germany', short: 'Germany', team: 'axis', hex: '#5b6670', light: '#c9d2da', ink: '#11161b', emblem: 'cross', money: 0 },
      { key: 'su', name: 'Soviet Union', short: 'Soviets', team: 'allies', hex: '#b8322b', light: '#ff9f93', ink: '#2a0806', emblem: 'star', money: 20 }
    ],
    order: ['de', 'su'],
    seats: { 2: [['de'], ['su']] },
    sides: [{ team: 'axis', name: 'Germany', blurb: 'Strike fast and take the Soviet cities before their factories catch up.' }, { team: 'allies', name: 'The Soviet Union', blurb: 'Trade land for time, then turn the tide.' }],
    // victory: a short war of N rounds counts victory cities; to the finish, a capital (or enough cities) decides it
    // simul: extra victory cities (or fewer) in simultaneous rounds. The target is the same in both ways of playing:
    // Germany's stronger opening army (simulSetup) makes up for a defender who moves at the same time. simulOld: wars
    // saved before that army (before Dec 23, 2026) keep the lower target they started with. See README "Balance".
    victory: { shortRounds: 8, axisShort: 8, axisFinish: 12, alliesFinish: null, simul: 0, simulOld: -3 },
    // added to setup in simultaneous rounds only: the armies massed on the border in June 1941
    simulSetup: { 'Poland': 'inf3 tank3', 'East Prussia': 'inf2 art1 tank2', 'Romania': 'inf2 tank2' },
    setup: {
      'Germany': 'inf3 art1 tank1 ftr1 bmb1 aa1', 'West Germany': 'inf2 aa1 ftr1', 'South Germany': 'inf2', 'East Prussia': 'inf4 art2 tank2 ftr1', 'Poland': 'inf6 art2 tank4 ftr2 bmb1',
      'Bohemia': 'inf1', 'Austria': 'inf2 art1', 'Slovakia': 'inf1', 'Hungary': 'inf2 tank1', 'Romania': 'inf4 art1 tank1 ftr1', 'Bulgaria': 'inf1', 'Yugoslavia': 'inf1', 'Denmark': 'inf1',
      'Norway': 'inf2 ftr1', 'Northern Norway': 'inf2', 'Finland': 'inf3 art1', 'Lapland': 'inf2',
      'Moscow': 'inf6 art1 tank1 ftr1 aa1', 'Leningrad': 'inf5 art1 ftr1 aa1', 'Baltic States': 'inf3 tank1', 'Belorussia': 'inf5 art1 tank1', 'Western Ukraine': 'inf5 art1 tank2', 'Ukraine': 'inf5 art1 tank1 ftr1',
      'Bessarabia': 'inf2', 'Crimea': 'inf1', 'Karelia': 'inf2', 'Murmansk': 'inf1', 'Smolensk': 'inf4', 'Bryansk': 'inf1', 'Kharkov': 'inf1 tank1', 'Stalingrad': 'inf1', 'Urals': 'inf1', 'North Caucasus': 'inf1',
      'Transcaucasia': 'inf2', 'Kalinin': 'inf1', 'Rostov': 'inf1'
    },
    fleets: [['South Baltic', 'de', 'cru1 tpt1 sub1'], ['Norwegian Sea', 'de', 'bb1 sub2'], ['North Sea', 'de', 'dd1 tpt1'],
      ['North Baltic', 'su', 'cru1 dd1 sub1'], ['East Black Sea', 'su', 'cru1 sub1'], ['Barents Sea', 'su', 'dd1']],
    // ---------- Signals, event cards and weather (data the engine reads; a World theater can reuse the same shape) ----------
    // signals.start: each power's codebreaking level at the start (0-5). History-flavoured head starts: the Soviets
    // had spy networks in place (Sorge in Tokyo, the Red Orchestra in Europe, later the Lucy ring); Germany starts blind.
    signals: {
      start: { de: 0, su: 2 },
      // the telegram's "somewhere in...": every place belongs to the nearest of these
      sectors: [{ name: 'the far north', at: [33, 67] }, { name: 'the Baltic and Leningrad', at: [27, 58.5] }, { name: 'the centre', at: [31, 54] }, { name: 'the Ukraine', at: [30, 48.5] },
        { name: 'the Don and the Volga', at: [42, 50] }, { name: 'the Caucasus', at: [43, 43.5] }, { name: 'the Reich', at: [13, 51] }, { name: 'the Balkans', at: [23, 44.5] }, { name: 'the Urals', at: [52, 57] }]
    },
    // weather: a card each round from the season's pool; a region under weather is cut off for the round
    weather: {
      seasons: ['summer', 'autumn', 'winter', 'spring'], start: 0,
      regions: {
        'the far north': ['Karelia', 'Murmansk', 'Archangel', 'Lapland', 'Northern Norway', 'Barents Sea', 'White Sea'],
        'the Leningrad front': ['Leningrad', 'Baltic States', 'Finland', 'Karelia'],
        'the centre': ['Belorussia', 'Smolensk', 'Kalinin', 'Moscow', 'Bryansk'],
        'the Ukraine': ['Western Ukraine', 'Ukraine', 'Bessarabia', 'Kharkov', 'Crimea'],
        'the steppe': ['Rostov', 'Voronezh', 'Stalingrad', 'Kuban', 'Astrakhan', 'Saratov'],
        'the Baltic Sea': ['South Baltic', 'North Baltic', 'Gulf of Bothnia'],
        'the Black Sea': ['West Black Sea', 'East Black Sea']
      },
      cards: [
        { id: 'clear-s', name: 'Clear skies', seasons: ['summer'], w: 5 }, { id: 'clear-a', name: 'Fair weather', seasons: ['autumn', 'spring'], w: 2 }, { id: 'clear-w', name: 'A hard frost', seasons: ['winter'], w: 1, text: 'The ground freezes hard: the roads are open.' },
        { id: 'storm-baltic', name: 'Summer storms', kind: 'storm', region: 'the Baltic Sea', seasons: ['summer'], w: 1 },
        { id: 'storm-black', name: 'Thunderstorms', kind: 'storm', region: 'the Black Sea', seasons: ['summer'], w: 1 },
        { id: 'mud-centre', name: 'Rasputitsa mud', kind: 'rain', region: 'the centre', seasons: ['autumn'], w: 2 },
        { id: 'mud-ukraine', name: 'Rasputitsa mud', kind: 'rain', region: 'the Ukraine', seasons: ['autumn', 'spring'], w: 2 },
        { id: 'gales-baltic', name: 'Autumn gales', kind: 'storm', region: 'the Baltic Sea', seasons: ['autumn'], w: 1 },
        { id: 'snow-centre', name: 'Deep snow', kind: 'snow', region: 'the centre', seasons: ['winter'], w: 2 },
        { id: 'snow-leningrad', name: 'Blizzard', kind: 'snow', region: 'the Leningrad front', seasons: ['winter'], w: 2 },
        { id: 'snow-north', name: 'Polar night', kind: 'snow', region: 'the far north', seasons: ['winter'], w: 1 },
        { id: 'snow-steppe', name: 'Steppe blizzard', kind: 'snow', region: 'the steppe', seasons: ['winter'], w: 1 },
        { id: 'thaw-centre', name: 'Spring thaw', kind: 'rain', region: 'the centre', seasons: ['spring'], w: 1 },
        { id: 'thaw-leningrad', name: 'The ice breaks', kind: 'rain', region: 'the Leningrad front', seasons: ['spring'], w: 1 }
      ]
    },
    // event cards: three decks by stage of the war. Deck 1 favours the Axis (6 to 3), deck 2 is even (4 to 4), deck 3
    // favours the Allies (3 to 6). A short war uses its thirds; a war to the finish uses eras (rounds 1-4, 5-8, 9+).
    events: {
      eras: [4, 8],
      decks: [{ name: '1941: Barbarossa' }, { name: '1942-43: Stalingrad' }, { name: '1943-45: Bagration' }],
      cards: [
        { id: 'barbarossa', deck: 1, side: 'axis', pw: 'de', name: 'Barbarossa surprise', text: 'This round German tanks and planes attack at +1 in the first round of every battle.', note: '22 June 1941: three million men crossed the frontier at dawn, and some 1,200 Soviet aircraft were destroyed on the first day, many on the ground.', fx: [{ type: 'mod', kind: 'att', pw: 'de', n: 1, k: ['tank', 'ftr', 'bmb'] }] },
        { id: 'purges', deck: 1, side: 'axis', pw: 'de', name: "The purges' aftermath", text: 'The first time the Soviets defend this round, their units defend at -1 in the first round.', note: "Stalin's purges of 1937-38 removed thousands of experienced officers; in 1941 many divisions were led by men promoted far too fast.", fx: [{ type: 'mod', kind: 'def', pw: 'su', n: -1, once: true }] },
        { id: 'kiev', deck: 1, side: 'axis', pw: 'de', name: 'The Kiev cauldron', text: 'The Soviets lose 2 infantry in the Ukraine (Kiev), if they are there.', note: 'September 1941: four Soviet armies were encircled east of Kiev; more than 600,000 men were taken prisoner.', fx: [{ type: 'kill', pw: 'su', at: 'Ukraine', u: 'inf2' }] },
        { id: 'stukas', deck: 1, side: 'axis', pw: 'de', name: 'Air supremacy', text: 'This round German fighters and bombers attack at +1.', note: 'In the summer of 1941 the Luftwaffe ruled the sky; Stuka dive-bombers worked as flying artillery for the panzers.', fx: [{ type: 'mod', kind: 'unit', pw: 'de', k: ['ftr', 'bmb'], att: 1 }] },
        { id: 'ploiesti', deck: 1, side: 'axis', pw: 'de', name: 'Romanian oil', text: 'Germany gains 5.', note: 'The Ploiesti oilfields in Romania supplied most of the Axis armies\' crude oil.', fx: [{ type: 'money', pw: 'de', n: 5 }] },
        { id: 'finland', deck: 1, side: 'axis', pw: 'de', name: 'Finland marches', text: 'Germany gets 2 infantry in Finland.', note: 'In June 1941 Finland went to war again to win back the land it lost in the Winter War of 1939-40: the Continuation War.', fx: [{ type: 'units', pw: 'de', at: ['Finland', 'Lapland'], u: 'inf2' }] },
        { id: 'siberians', deck: 1, side: 'allies', pw: 'su', keep: true, name: 'Siberian divisions', text: 'Keep this card. The Soviets play it at the start of one of their turns: 3 infantry join the army at Moscow.', note: 'Told that Japan would strike south, not north, Stalin moved fresh divisions from the Far East; from October 1941 they reached Moscow.', fx: [{ type: 'units', pw: 'su', at: ['Moscow', 'Gorky'], u: 'inf3' }] },
        { id: 'sorge', deck: 1, side: 'allies', pw: 'su', name: "Sorge's report", text: 'The Soviet codebreakers gain a level (without Signals: the Soviets gain 4).', note: 'Richard Sorge, a Soviet spy in Tokyo, warned of Barbarossa and in September 1941 reported that Japan would not attack the USSR.', fx: [{ type: 'level', pw: 'su', n: 1, need: 'signals', alt: { type: 'money', pw: 'su', n: 4 } }] },
        { id: 'winter41', deck: 1, side: 'allies', pw: 'su', seasons: ['autumn', 'winter'], name: 'General Winter', text: 'Deep snow falls over the centre this round, and Soviet units defend at +1 in the first round of battles.', note: 'December 1941: the cold fell below -30 °C before Moscow; German troops had no winter clothing, and on 5 December the Soviet counter-offensive began.', fx: [{ type: 'weather', region: 'the centre', kind: 'snow', name: 'General Winter', need: 'weather' }, { type: 'mod', kind: 'def', pw: 'su', n: 1 }] },
        { id: 'blue', deck: 2, side: 'axis', pw: 'de', name: 'Case Blue', text: 'This round German tanks and planes attack at +1 in the first round of every battle.', note: 'June 1942: the German summer offensive drove for Stalingrad and the oil of the Caucasus.', fx: [{ type: 'mod', kind: 'att', pw: 'de', n: 1, k: ['tank', 'ftr', 'bmb'] }] },
        { id: 'manstein', deck: 2, side: 'axis', pw: 'de', name: "Manstein's counterstroke", text: 'This round German tanks attack and defend at +1.', note: 'February-March 1943: after Stalingrad, Manstein\'s armoured counterstroke retook Kharkov and steadied the front.', fx: [{ type: 'mod', kind: 'unit', pw: 'de', k: ['tank'], att: 1, def: 1 }] },
        { id: 'siege', deck: 2, side: 'axis', pw: 'de', name: 'The siege of Leningrad', text: 'The Soviets lose 4.', note: 'From September 1941 to January 1944 Leningrad was cut off; around a million civilians died.', fx: [{ type: 'money', pw: 'su', n: -4 }] },
        { id: 'maikop', deck: 2, side: 'axis', pw: 'de', name: 'Caucasus oil', text: 'Germany gains 4.', note: 'The drive on Maikop and Grozny in 1942 aimed to take the Soviet oil and fuel the Reich.', fx: [{ type: 'money', pw: 'de', n: 4 }] },
        { id: 'standfast', deck: 2, side: 'allies', pw: 'su', name: 'Hitler takes command', text: "This round Germany's biggest army at the front may not move in the combat move.", note: 'Hitler overruled his generals again and again; at Stalingrad the Sixth Army was ordered to stand fast, and was destroyed.', fx: [{ type: 'mod', kind: 'halt', pw: 'de' }] },
        { id: 'lendlease', deck: 2, side: 'allies', pw: 'su', name: 'Lend-Lease convoy', text: 'The Soviets gain 6.', note: 'Arctic convoys and the Persian Corridor brought tanks, aircraft, food and some 400,000 American trucks.', fx: [{ type: 'money', pw: 'su', n: 6 }] },
        { id: 'partisans', deck: 2, side: 'allies', pw: 'su', name: 'Partisans', text: 'This round Germany collects 1 less for each Soviet territory it occupies (up to 4 less).', note: 'Behind the German lines, partisan bands cut rail lines and tied down whole divisions.', fx: [{ type: 'mod', kind: 'income', pw: 'de', occ: -1, max: 4 }] },
        { id: 'katyusha', deck: 2, side: 'allies', pw: 'su', name: 'Katyushas', text: 'This round Soviet artillery attacks at +1.', note: 'BM-13 rocket launchers on trucks, nicknamed Katyushas, fired whole salvoes at once; German soldiers called them Stalin\'s organs.', fx: [{ type: 'mod', kind: 'unit', pw: 'su', k: ['art'], att: 1 }] },
        { id: 'tigers', deck: 3, side: 'axis', pw: 'de', name: 'Tigers and Panthers', text: 'This round German tanks attack and defend at +1.', note: 'The heavy Tiger and the Panther outclassed Soviet tanks one to one, but they were few and hard to keep running.', fx: [{ type: 'mod', kind: 'unit', pw: 'de', k: ['tank'], att: 1, def: 1 }] },
        { id: 'volkssturm', deck: 3, side: 'axis', pw: 'de', keep: true, name: 'Volkssturm', text: 'Keep this card. Germany plays it at the start of one of its turns: 3 infantry join the army in Germany.', note: 'October 1944: the last levy called up men from 16 to 60 to defend the Reich.', fx: [{ type: 'units', pw: 'de', at: ['Germany', 'West Germany', 'South Germany'], u: 'inf3' }] },
        { id: 'elastic', deck: 3, side: 'axis', pw: 'de', name: 'Elastic defence', text: 'This round German units defend at +1 in the first round of battles.', note: 'Commanders like Model and Heinrici gave ground and struck back, making every Soviet breakthrough costly.', fx: [{ type: 'mod', kind: 'def', pw: 'de', n: 1 }] },
        { id: 'bagration', deck: 3, side: 'allies', pw: 'su', name: 'Operation Bagration', text: 'This round Soviet units attack at +1 in the first round of every battle.', note: 'June 1944: in a few weeks Army Group Centre was destroyed and the Red Army reached the Vistula.', fx: [{ type: 'mod', kind: 'att', pw: 'su', n: 1 }] },
        { id: 'railwar', deck: 3, side: 'allies', pw: 'su', name: 'The rail war', text: 'This round Germany collects 1 less for each Soviet territory it occupies (up to 4 less).', note: 'August 1943: partisans set off thousands of charges on the rail lines in a single night (Operation Rail War).', fx: [{ type: 'mod', kind: 'income', pw: 'de', occ: -1, max: 4 }] },
        { id: 'studebakers', deck: 3, side: 'allies', pw: 'su', name: 'Studebakers', text: 'The Soviets gain 6.', note: 'Lend-Lease trucks put the Red Army on wheels for the deep operations of 1944-45.', fx: [{ type: 'money', pw: 'su', n: 6 }] },
        { id: 'secondfront', deck: 3, side: 'allies', pw: 'su', name: 'The second front', text: 'Germany loses 3 infantry in West Germany, sent to France.', note: '6 June 1944: the Allies landed in Normandy, and Germany had to fight on two fronts.', fx: [{ type: 'kill', pw: 'de', at: 'West Germany', u: 'inf3' }] },
        { id: 'reichbombed', deck: 3, side: 'allies', pw: 'su', name: 'Bombs on the Reich', text: 'Germany loses 5.', note: 'By 1944 the RAF by night and the US Air Force by day were bombing German cities, oil plants and factories.', fx: [{ type: 'money', pw: 'de', n: -5 }] },
        { id: 'lucy', deck: 3, side: 'allies', pw: 'su', name: 'The Lucy ring', text: 'The Soviet codebreakers gain a level (without Signals: the Soviets gain 4).', note: 'A spy ring in Switzerland passed German plans to Moscow; the Kursk offensive of July 1943 met deep, waiting defences.', fx: [{ type: 'level', pw: 'su', n: 1, need: 'signals', alt: { type: 'money', pw: 'su', n: 4 } }] }
      ]
    },
    // special income: Allied aid by the Arctic convoys and through Persia, and Soviet industry moved east
    extras: [
      { id: 'convoy', name: 'Arctic convoys', opt: 'aid', pw: 'su', text: 'The Soviets get +3 a turn while they hold Murmansk and no German warship is in the Barents Sea, and +2 while they hold Archangel and the White Sea is clear too.' },
      { id: 'persia', name: 'Persian corridor', opt: 'aid', pw: 'su', text: 'The Soviets get +2 a turn while they hold Transcaucasia.' },
      { id: 'evac', name: 'Factories moved east', opt: null, pw: 'su', text: 'From round 2 the Soviets get +1 a round more (up to +6) while they hold the Urals: the evacuated factories coming back into production.' }
    ],
    bonus(E, st, pw) {
      const P = E.POW(st), N = E.nodes(st), out = [];
      if (P[pw].key !== 'su') return out;
      const own = nm => st.own[E.idOf(st, nm)] === pw;
      const clear = nm => !E.unitsAt(st, E.idOf(st, nm)).some(u => E.isEnemy(st, u.pw, pw) && E.K[u.k].sea && u.k !== 'tpt');
      if (st.opts.aid) {
        if (own('Murmansk') && clear('Barents Sea')) out.push(['Arctic convoy (Murmansk)', 3]);
        if (own('Archangel') && clear('Barents Sea') && clear('White Sea')) out.push(['Arctic convoy (Archangel)', 2]);
        if (own('Transcaucasia')) out.push(['Persian corridor', 2]);
      }
      if (own('Urals') && st.round >= 2) out.push(['Factories moved east', Math.min(6, st.round - 1)]);
      return out;
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
