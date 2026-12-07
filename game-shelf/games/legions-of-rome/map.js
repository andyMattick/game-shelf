/* Legions of Rome: the map. Coastlines (lon/lat polygons) from Hibernia to Parthia and Aethiopia, 78 provinces and 23
 * sea zones of the 2nd century empire and its neighbours, grown outward from their centres over a grid (so they follow
 * the coast and never jump the sea); land too far from any centre is barbarian wilderness.
 * Every new war gets its own map (Andy, Dec 7, 2026): about 12 provinces a player, made by merging neighbouring
 * provinces from the game's seed, with starting homes picked from the seed at least 5 steps apart and checked for
 * fairness (generate). The old 47-province board is kept as the 'classic' map so saved wars from before still load.
 * The map in use is one object (build()) changed in place by use(spec), so every module that holds its arrays sees
 * the war's own map. Pure JS, deterministic, runs in node and browsers. */
(function (root) {
  'use strict';
  // the board: wider than the classic one (Dec 7, 2026) to take in Caledonia, the Caspian, Parthia and Aethiopia
  const LON0 = -13, LON1 = 56, LAT0 = 21, LAT1 = 59.5, SX = 40, SY = 50;
  const W = (LON1 - LON0) * SX, H = (LAT1 - LAT0) * SY;
  const G = 2.5, GW = Math.round(W / G), GH = Math.round(H / G);
  const toW = (lon, lat) => [(lon - LON0) * SX, (LAT1 - lat) * SY];
  // the classic board's box (lon -11..43, lat 25.5..56.5), on the same grid: provinces and seas of the classic map grow
  // only inside it, so its shapes and neighbours stay as they were
  const CBOX = { x0: Math.round((-11 - LON0) * SX / G), y0: Math.round((LAT1 - 56.5) * SY / G), w: Math.round(54 * SX / G), h: Math.round(31 * SY / G) };

  // ---------- coastlines (lon, lat) ----------
  const MED = [[-6.1, 36.02], [-5.4, 36.1], [-4.4, 36.7], [-2.1, 36.7], [-0.8, 37.6], [-0.5, 38.3], [0.2, 38.8], [-0.3, 39.5], [0.9, 40.7], [2.2, 41.4], [3.2, 42.0], [3.1, 43.1], [4.8, 43.4], [6.0, 43.1], [7.3, 43.7], [8.9, 44.4], [10.2, 43.9], [10.5, 43.0], [11.0, 42.4], [12.3, 41.7], [13.6, 41.2], [14.3, 40.8], [14.9, 40.3], [15.6, 40.0], [16.0, 38.9], [15.6, 38.0], [16.1, 37.95], [16.6, 38.4], [17.2, 39.0], [16.5, 39.7], [17.1, 40.5], [18.0, 40.3], [18.5, 40.1], [18.0, 40.6], [17.0, 41.1], [15.9, 41.6], [16.1, 41.95], [14.3, 42.3], [13.6, 43.6], [12.3, 44.5], [12.3, 45.4], [13.6, 45.75], [13.6, 45.0], [14.5, 45.3], [15.0, 44.3], [16.4, 43.5], [17.5, 43.0], [18.6, 42.4], [19.4, 41.8], [19.5, 40.9], [19.4, 40.3], [20.2, 39.5], [20.7, 38.8], [21.2, 38.3], [21.3, 37.6], [21.7, 36.8], [22.4, 36.4], [22.8, 36.75], [23.2, 36.4], [23.1, 37.3], [23.7, 37.85], [24.0, 38.2], [23.3, 38.6], [22.8, 39.3], [23.3, 39.9], [22.9, 40.6], [23.7, 40.25], [24.4, 40.9], [26.0, 40.8], [26.2, 40.35], [26.7, 40.45], [27.5, 40.97], [28.9, 41.05], [29.4, 40.8], [29.0, 40.4], [27.8, 40.35], [26.6, 40.05], [26.2, 39.5], [26.8, 38.4], [27.3, 37.9], [27.5, 37.0], [28.2, 36.7], [29.2, 36.35], [30.5, 36.3], [30.7, 36.9], [32.0, 36.5], [33.5, 36.15], [34.6, 36.8], [36.0, 36.9], [35.9, 36.2], [35.8, 35.5], [35.9, 34.6], [35.5, 33.9], [35.1, 33.0], [34.8, 32.1], [34.3, 31.3], [32.3, 31.2], [31.0, 31.6], [30.0, 31.4], [29.9, 31.2], [28.5, 30.9], [25.2, 31.6], [23.1, 32.6], [22.0, 32.9], [20.1, 32.3], [19.5, 30.6], [17.5, 30.9], [15.5, 31.6], [15.2, 32.4], [13.2, 32.9], [11.5, 33.2], [10.3, 33.7], [10.1, 34.4], [11.1, 35.2], [10.6, 36.0], [11.0, 36.95], [10.3, 36.8], [10.0, 37.3], [8.7, 36.95], [7.7, 36.9], [6.2, 37.05], [5.1, 36.7], [3.0, 36.8], [1.0, 36.5], [-0.6, 35.8], [-1.9, 35.1], [-3.0, 35.3], [-4.4, 35.2], [-5.3, 35.9], [-6.1, 35.85]];
  // the ocean, now up to the Norwegian coast in the north and down the Saharan coast in the south
  const ATLANTIC = [[-13.5, 20], [-13.5, 60], [5.2, 60], [5.4, 59.2], [6.2, 58.4], [7.2, 58.0], [8.2, 58.2], [9.4, 58.8], [10.6, 59.2], [10.6, 57.75], [9.6, 57.4], [8.2, 57], [8.4, 55.5], [8.6, 53.9], [6.8, 53.4], [4.8, 52.9], [4.0, 51.5], [2.5, 51.1], [1.6, 50.2], [0.2, 49.4], [-1.3, 49.6], [-1.6, 48.7], [-3.0, 48.8], [-4.7, 48.5], [-4.5, 47.8], [-2.5, 47.3], [-1.2, 46.0], [-1.2, 44.6], [-1.8, 43.4], [-5.0, 43.5], [-8.0, 43.7], [-9.3, 43.0], [-8.9, 42.6], [-8.8, 41.2], [-9.5, 39.4], [-8.8, 38.7], [-8.9, 37.0], [-7.4, 37.2], [-6.3, 36.5], [-5.9, 36.05], [-5.9, 35.8], [-6.2, 35.2], [-6.8, 34.0], [-7.6, 33.6], [-8.5, 33.2], [-9.3, 32.4], [-9.8, 31.2], [-9.6, 30.4], [-10.2, 29.0], [-11.0, 28.0], [-12.9, 27.95], [-13.5, 27.3]];
  const EUXINE = [[27.6, 42.5], [28.0, 43.4], [28.7, 44.3], [29.7, 45.2], [30.7, 46.5], [31.6, 46.6], [32.6, 46.0], [33.6, 45.9], [33.4, 44.6], [34.5, 44.5], [35.5, 45.0], [36.6, 45.4], [37.6, 46.8], [39.2, 47.2], [38.0, 46.0], [37.5, 44.7], [39.0, 44.0], [39.8, 43.4], [41.6, 41.6], [41.0, 41.1], [39.7, 41.0], [37.5, 41.1], [36.3, 41.4], [35.0, 42.0], [33.5, 42.0], [32.3, 41.7], [31.4, 41.2], [29.1, 41.2], [28.2, 41.5], [27.9, 42.0]];
  // the Red Sea, now down past Berenice to the Nubian coast
  const RED = [[32.6, 29.95], [32.9, 29.0], [33.8, 27.5], [34.6, 25.5], [35.6, 23.9], [36.9, 22.0], [37.3, 21.0], [38.6, 20.4], [39.2, 21.5], [38.1, 24.1], [36.5, 25.5], [35.2, 27.5], [34.5, 28.0], [34.9, 29.5], [34.6, 28.2], [33.6, 28.0], [32.9, 29.7]];
  const CASPIAN = [[47.6, 46.4], [47.4, 45.5], [47.3, 44.0], [47.5, 43.0], [48.3, 42.0], [49.1, 41.2], [49.6, 40.6], [50.3, 40.4], [49.5, 40.0], [49.2, 39.3], [48.9, 38.6], [48.9, 38.0], [49.5, 37.5], [50.4, 37.1], [51.5, 36.8], [53.0, 36.8], [54.0, 36.9], [53.9, 37.4], [53.8, 38.5], [53.1, 39.3], [53.3, 40.0], [52.8, 40.6], [53.0, 41.0], [52.8, 41.8], [52.5, 42.6], [51.3, 43.2], [50.8, 44.4], [51.4, 45.0], [53.0, 45.3], [53.1, 46.5], [51.5, 46.9], [49.5, 46.6]];
  const PERSIC = [[48.5, 30.2], [48.0, 29.5], [48.5, 28.4], [49.8, 26.8], [50.2, 26.2], [50.6, 25.4], [50.8, 24.8], [52.0, 24.1], [54.5, 24.2], [55.3, 25.3], [56.1, 26.0], [56.6, 26.5], [56.6, 27.2], [54.8, 26.6], [53.0, 27.0], [51.4, 28.0], [50.8, 28.9], [50.2, 29.9], [49.2, 30.2]];
  const ISLANDS = [
    [[-5.7, 50.1], [-3.5, 50.4], [-1.0, 50.7], [1.4, 51.1], [1.7, 52.6], [0.3, 53.4], [-0.1, 54.5], [-1.6, 55.6], [-2.1, 56.0], [-2.6, 56.3], [-2.1, 57.1], [-1.8, 57.6], [-3.6, 57.65], [-4.1, 57.55], [-3.8, 58.0], [-3.1, 58.45], [-3.4, 58.65], [-5.0, 58.6], [-5.4, 58.2], [-5.7, 57.6], [-5.8, 56.9], [-5.6, 56.3], [-5.7, 55.4], [-4.9, 54.8], [-3.4, 54.9], [-3.0, 53.4], [-4.6, 53.3], [-4.1, 52.8], [-4.2, 52.2], [-5.2, 51.8], [-4.0, 51.6], [-3.0, 51.5], [-4.5, 51.2]], // Britannia and Caledonia
    [[-6.0, 52.2], [-6.2, 53.3], [-5.9, 54.6], [-6.3, 55.2], [-7.3, 55.3], [-8.4, 55.1], [-10.0, 54.2], [-9.9, 53.4], [-10.3, 51.9], [-9.6, 51.5], [-8.2, 51.8], [-6.4, 52.1]], // Hibernia
    [[12.4, 38.1], [13.4, 38.2], [15.6, 38.3], [15.1, 37.3], [15.2, 36.7], [14.4, 36.8], [12.6, 37.6]], // Sicilia
    [[8.2, 41.25], [9.2, 41.25], [9.8, 40.5], [9.6, 39.2], [9.0, 39.0], [8.4, 39.0], [8.4, 39.9], [8.5, 40.9]], // Sardinia
    [[8.6, 41.6], [9.3, 41.45], [9.55, 42.2], [9.45, 42.9], [9.3, 43.0], [8.6, 42.4]], // Corsica
    [[23.5, 35.55], [24.3, 35.6], [25.5, 35.35], [26.3, 35.3], [26.2, 35.0], [24.7, 34.95], [23.5, 35.2]], // Creta
    [[32.3, 35.0], [33.0, 35.4], [34.0, 35.5], [34.6, 35.7], [33.9, 35.0], [33.0, 34.6], [32.4, 34.7]], // Cyprus
    [[2.4, 39.6], [3.1, 39.9], [3.5, 39.7], [3.2, 39.3], [2.7, 39.5]], // Baliares
    [[22.85, 39.0], [23.3, 39.05], [23.6, 38.75], [24.2, 38.55], [24.65, 38.1], [24.5, 37.95], [24.0, 38.25], [23.6, 38.5], [23.2, 38.75]], // Euboea
    [[27.7, 36.15], [28.0, 36.45], [28.25, 36.4], [28.1, 35.9], [27.75, 35.9]], // Rhodus
    [[25.85, 39.2], [26.2, 39.4], [26.6, 39.3], [26.5, 38.95], [26.0, 39.0]], // Lesbos
    [[25.8, 38.5], [26.15, 38.6], [26.0, 38.2]] // Chios
  ];

  // ---------- the generated map's provinces: name, lon, lat, tribute, region, terrain (d desert, h high) ----------
  // Tribute comes in steps of 3 talents (3, 6 or 9 a province; Dec 7, 2026: our own values, no longer the old 5 and 10). The region names a merged
  // province: "Gallia (Narbonensis + Aquitania)".
  const TRIB_STEP = 3;
  const PROV = [
    ['Hispania', -3.6, 40.0, 9, 'Hispania'], ['Lusitania', -7.8, 39.4, 6, 'Hispania'], ['Baetica', -5.0, 37.5, 6, 'Hispania'], ['Tarraconensis', 0.4, 41.9, 6, 'Hispania'],
    ['Aquitania', 0.0, 44.6, 6, 'Gallia'], ['Narbonensis', 4.6, 43.9, 6, 'Gallia'], ['Lugdunensis', 1.4, 47.7, 6, 'Gallia', 'h'], ['Belgica', 4.6, 50.0, 6, 'Gallia', 'h'],
    ['Germania', 8.3, 49.6, 6, 'Germania', 'h'], ['Raetia', 10.4, 47.3, 3, 'Alpes', 'h'], ['Noricum', 14.3, 47.1, 3, 'Alpes', 'h'],
    ['Pannonia', 18.4, 46.2, 6, 'Illyricum', 'h'], ['Dalmatia', 17.4, 43.9, 3, 'Illyricum', 'h'], ['Moesia', 23.0, 43.6, 6, 'Illyricum', 'h'], ['Dacia', 24.3, 46.0, 6, 'Dacia', 'h'], ['Thracia', 26.6, 42.0, 6, 'Thracia', 'h'],
    ['Italia', 12.6, 42.5, 9, 'Italia'], ['Cisalpina', 10.0, 45.2, 6, 'Italia', 'h'], ['Neapolis', 15.8, 40.6, 6, 'Italia'], ['Sicilia', 14.1, 37.5, 6, 'Sicilia'], ['Sardinia', 9.0, 40.0, 3, 'Insulae'], ['Corsica', 9.1, 42.2, 3, 'Insulae'],
    ['Macedonia', 22.0, 40.9, 9, 'Graecia', 'h'], ['Epirus', 20.6, 39.8, 3, 'Graecia'], ['Thessalia', 22.2, 39.4, 6, 'Graecia'], ['Aetolia', 21.6, 38.7, 3, 'Graecia'], ['Attica', 23.4, 38.3, 6, 'Graecia'], ['Achaea', 22.0, 37.8, 6, 'Graecia'],
    ['Laconia', 22.5, 36.95, 3, 'Graecia'], ['Euboea', 23.8, 38.55, 3, 'Graecia'], ['Creta', 24.9, 35.25, 6, 'Creta'],
    ['Asia', 28.6, 38.5, 9, 'Asia Minor'], ['Bithynia', 31.0, 40.8, 6, 'Asia Minor'], ['Galatia', 32.8, 39.6, 6, 'Asia Minor', 'h'], ['Cilicia', 33.4, 37.3, 6, 'Asia Minor'], ['Cappadocia', 36.3, 38.8, 6, 'Asia Minor', 'h'],
    ['Pontus', 37.8, 40.6, 6, 'Asia Minor', 'h'], ['Lesbos', 26.2, 39.2, 3, 'Asia Minor'], ['Rhodus', 28.0, 36.2, 3, 'Asia Minor'],
    ['Armenia', 42.3, 39.5, 6, 'Caucasus', 'h'], ['Colchis', 42.0, 42.2, 3, 'Caucasus', 'h'], ['Iberia', 44.5, 41.9, 3, 'Caucasus', 'h'], ['Albania', 47.3, 41.0, 3, 'Caucasus', 'h'],
    ['Syria', 37.0, 34.8, 9, 'Oriens'], ['Judaea', 35.3, 31.6, 6, 'Oriens', 'd'], ['Arabia', 37.0, 29.6, 3, 'Oriens', 'd'], ['Cyprus', 33.2, 35.05, 6, 'Oriens'], ['Mesopotamia', 40.0, 36.6, 6, 'Oriens', 'd'],
    ['Adiabene', 43.9, 36.4, 6, 'Parthia', 'h'], ['Babylonia', 44.4, 32.6, 6, 'Parthia', 'd'], ['Characene', 47.0, 30.7, 3, 'Parthia', 'd'], ['Media', 48.3, 34.6, 6, 'Parthia', 'h'], ['Atropatene', 47.0, 38.3, 3, 'Parthia', 'h'],
    ['Parthia', 52.6, 34.6, 6, 'Parthia', 'd'], ['Hyrcania', 54.0, 37.0, 3, 'Parthia'],
    ['Tingitana', -5.6, 34.0, 6, 'Mauretania'], ['Gaetulia', -7.5, 30.8, 3, 'Mauretania', 'd'], ['Caesariensis', 1.6, 35.0, 6, 'Mauretania'],
    ['Sitifensis', 5.0, 35.9, 3, 'Africa'], ['Numidia', 7.2, 35.4, 6, 'Africa'], ['Africa', 9.7, 36.5, 9, 'Africa'], ['Byzacena', 10.0, 34.6, 6, 'Africa'], ['Tripolitania', 13.6, 31.6, 6, 'Africa', 'd'],
    ['Phazania', 13.5, 26.8, 3, 'Libya', 'd'], ['Cyrenaica', 21.6, 32.2, 6, 'Libya', 'd'], ['Marmarica', 26.4, 31.0, 3, 'Libya', 'd'], ['Ammonium', 25.2, 28.8, 3, 'Libya', 'd'],
    ['Aegyptus', 30.6, 30.4, 9, 'Aegyptus', 'd'], ['Thebais', 32.6, 26.0, 6, 'Aegyptus', 'd'], ['Aethiopia', 31.8, 22.4, 3, 'Aegyptus', 'd'],
    ['Cantium', 0.3, 51.5, 6, 'Britannia', 'h'], ['Flavia', -0.8, 52.8, 6, 'Britannia', 'h'], ['Britannia Prima', -3.6, 52.3, 3, 'Britannia', 'h'], ['Dumnonia', -4.0, 50.6, 3, 'Britannia', 'h'],
    ['Brigantia', -1.9, 54.3, 3, 'Britannia', 'h'], ['Valentia', -3.4, 55.5, 3, 'Britannia', 'h'], ['Caledonia', -4.3, 57.2, 3, 'Britannia', 'h'], ['Hibernia', -8.0, 53.2, 3, 'Hibernia', 'h']
  ];
  const SEAS = [
    ['Oceanus Atlanticus', -9.5, 45.5], ['Oceanus Hesperius', -9.5, 34.0], ['Mare Britannicum', -3.5, 49.8], ['Mare Germanicum', 3.5, 53.6],
    ['Mare Balearicum', 3.2, 39.0], ['Mare Ligusticum', 8.2, 43.5], ['Mare Sardoum', 7.6, 38.5], ['Mare Tyrrhenum', 12.2, 40.0], ['Mare Africum', 13.2, 35.6],
    ['Mare Adriaticum', 15.4, 43.0], ['Mare Ionium', 18.8, 37.2], ['Mare Aegaeum', 25.0, 38.6], ['Mare Libycum', 24.0, 33.9], ['Mare Alexandrinum', 29.0, 32.4],
    ['Mare Syriacum', 34.0, 34.0], ['Propontis', 28.2, 40.75], ['Pontus Euxinus', 34.0, 43.3],
    // new seas (Dec 7, 2026), after the classic seventeen so a classic sea keeps its number
    ['Mare Hibernicum', -4.9, 53.9], ['Oceanus Caledonius', -7.5, 57.8], ['Mare Thracium', 24.8, 40.2], ['Mare Caspium', 50.6, 41.5], ['Sinus Persicus', 51.0, 27.0], ['Sinus Arabicus', 37.6, 22.6]
  ];
  // straits: land links across a narrow sea, and land links that need a galley
  const LAND_LINKS = [['Sicilia', 'Neapolis'], ['Euboea', 'Attica']];
  const SEA_LINKS = [['Propontis', 'Pontus Euxinus'], ['Oceanus Hesperius', 'Mare Balearicum']];
  const NEED_GALLEY = [['Baetica', 'Tingitana'], ['Sardinia', 'Corsica'], ['Thracia', 'Asia'], ['Thracia', 'Bithynia'], ['Lesbos', 'Asia'], ['Rhodus', 'Asia']];
  // islands that may join the province across their strait when the map merges provinces
  const MERGE_LINKS = [['Sardinia', 'Corsica'], ['Lesbos', 'Asia'], ['Rhodus', 'Asia']];

  // ---------- the classic map (before Dec 7, 2026): kept so saved wars load and replay ----------
  const CLASSIC_PROV = [
    ['Hispania', -3.6, 40.0, 9], ['Italia', 12.6, 42.5, 9], ['Macedonia', 22.2, 40.7, 9], ['Galatia', 32.8, 39.6, 9], ['Egyptus', 30.2, 29.9, 9], ['Numidia', 6.8, 35.8, 9],
    ['Lusitania', -7.8, 39.4, 6], ['Baetica', -5.0, 37.5, 6], ['Tarraconensis', 0.4, 41.9, 6],
    ['Aquitania', 0.0, 44.6, 6], ['Narbonensis', 4.6, 43.9, 9], ['Lugdunensis', 1.4, 47.7, 6], ['Belgica', 4.6, 50.0, 6], ['Germania', 8.3, 49.6, 6], ['Britannia', -1.6, 52.4, 9],
    ['Raetia', 10.4, 47.3, 6], ['Noricum', 14.3, 47.1, 6], ['Pannonia', 18.4, 46.2, 9], ['Dalmatia', 17.4, 43.9, 6], ['Moesia', 23.0, 43.6, 6], ['Dacia', 24.3, 46.0, 9], ['Thracia', 26.6, 42.0, 6],
    ['Cisalpina', 10.0, 45.2, 9], ['Neapolis', 15.8, 40.6, 6], ['Sicilia', 14.1, 37.5, 9], ['Sardinia', 9.0, 40.0, 6], ['Corsica', 9.1, 42.2, 6],
    ['Epirus', 20.8, 39.6, 6], ['Achaea', 22.3, 37.6, 9], ['Creta', 24.9, 35.25, 6],
    ['Asia', 28.6, 38.5, 9], ['Bithynia', 31.0, 40.8, 6], ['Cilicia', 33.4, 37.3, 6], ['Cappadocia', 36.3, 38.8, 6], ['Pontus', 37.8, 40.6, 6], ['Armenia', 41.0, 39.4, 6], ['Mesopotamia', 40.6, 36.6, 9], ['Syria', 37.0, 34.8, 9], ['Judaea', 35.3, 31.6, 6], ['Arabia', 37.0, 29.6, 6], ['Cyprus', 33.2, 35.05, 6],
    ['Tingitana', -5.6, 34.0, 6], ['Caesariensis', 1.6, 35.0, 6], ['Africa', 9.8, 35.6, 9], ['Tripolitania', 13.6, 31.6, 6], ['Cyrenaica', 21.6, 32.2, 6], ['Marmarica', 26.4, 31.0, 6]
  ];
  const CLASSIC_DESERT = ['Egyptus', 'Arabia', 'Marmarica', 'Cyrenaica', 'Tripolitania', 'Judaea', 'Mesopotamia'];
  const CLASSIC_HIGH = ['Raetia', 'Noricum', 'Armenia', 'Cappadocia', 'Dacia', 'Galatia', 'Pontus', 'Dalmatia', 'Moesia', 'Pannonia', 'Germania', 'Britannia', 'Belgica', 'Lugdunensis', 'Cisalpina', 'Macedonia', 'Thracia'];
  // the classic homes, in turn order, and which are used at each player count
  const HOME_ORDER = ['Macedonia', 'Galatia', 'Egyptus', 'Numidia', 'Hispania', 'Italia'];
  const HOMES_BY_N = { 2: ['Egyptus', 'Hispania'], 3: ['Macedonia', 'Egyptus', 'Hispania'], 4: ['Macedonia', 'Galatia', 'Numidia', 'Hispania'], 5: ['Macedonia', 'Galatia', 'Egyptus', 'Hispania', 'Italia'], 6: HOME_ORDER.slice() };
  const CLASSIC_LAND_LINKS = [['Sicilia', 'Neapolis']];
  const CLASSIC_NEED_GALLEY = [['Baetica', 'Tingitana'], ['Sardinia', 'Corsica'], ['Thracia', 'Asia'], ['Thracia', 'Bithynia']];

  // ---------- decoration ----------
  const RIVERS = [
    [[9.5, 47.6], [8.2, 48.9], [7.6, 50.3], [6.8, 51.2], [5.8, 51.9], [4.5, 51.9]],
    [[8.5, 48.0], [11.0, 48.8], [13.5, 48.5], [16.4, 48.2], [18.9, 47.6], [18.9, 46.0], [20.3, 45.2], [22.5, 44.6], [24.5, 43.7], [27.0, 44.1], [28.2, 45.3], [29.6, 45.2]],
    [[6.2, 46.2], [4.8, 45.8], [4.8, 44.5], [4.7, 43.5]], [[4.5, 48.0], [2.4, 48.8], [1.0, 49.3], [0.2, 49.45]], [[4.0, 46.5], [2.5, 47.5], [0.7, 47.4], [-2.0, 47.25]],
    [[0.6, 43.2], [0.6, 44.2], [-0.5, 44.9], [-1.1, 45.5]], [[-4.0, 43.0], [-1.6, 42.0], [0.0, 41.3], [0.8, 40.75]], [[-2.0, 40.5], [-4.0, 39.9], [-6.5, 39.6], [-9.0, 38.75]],
    [[-3.0, 38.0], [-4.8, 37.9], [-6.0, 37.3], [-6.3, 36.85]], [[7.6, 45.0], [9.5, 45.1], [11.5, 45.0], [12.35, 44.95]], [[12.0, 43.5], [12.4, 42.5], [12.3, 41.75]],
    [[31.2, 21.0], [31.5, 22.0], [32.3, 22.8], [32.9, 24.1], [32.9, 25.0], [32.6, 25.5], [32.7, 26.1], [32.6, 26.3], [31.7, 27.2], [31.0, 28.5], [31.2, 30.0], [31.0, 30.6], [30.4, 31.35]],
    [[38.6, 39.6], [38.2, 37.8], [38.6, 36.5], [40.2, 35.4], [41.2, 34.4], [43.2, 33.2], [44.3, 32.3], [45.5, 31.3], [46.6, 31.0], [47.6, 30.6], [48.4, 30.1]],
    [[39.6, 38.3], [41.2, 37.4], [42.6, 36.5], [43.0, 35.5], [43.6, 34.2], [44.4, 33.3], [45.5, 32.6], [46.6, 31.6], [47.6, 30.7]], [[-2.0, 51.7], [-0.9, 51.5], [0.6, 51.5]], [[20.6, 44.3], [21.5, 43.2], [21.9, 42.0]],
    [[43.5, 41.8], [45.0, 41.4], [46.5, 40.6], [48.5, 39.6], [49.3, 39.3]], [[-3.0, 55.9], [-4.2, 56.1]], [[22.4, 39.6], [21.8, 39.5]]
  ];
  const RIDGES = [
    [[-1.8, 43.2], [0.5, 42.7], [2.8, 42.5]], [[6.0, 44.0], [7.0, 45.8], [9.0, 46.4], [11.5, 46.9], [13.5, 47.2], [15.5, 47.4]], [[9.5, 44.3], [11.5, 43.8], [13.2, 42.8], [14.5, 41.6], [15.8, 40.4], [16.2, 39.2]],
    [[15.0, 45.0], [17.0, 43.8], [19.5, 42.3], [20.5, 41.0], [21.5, 39.6], [22.3, 37.6]], [[22.5, 43.2], [25.0, 42.7], [26.8, 42.6]], [[19.0, 49.2], [22.5, 48.9], [25.0, 47.6], [25.8, 45.6], [23.0, 45.4], [22.2, 44.8]],
    [[29.5, 37.2], [32.5, 37.0], [35.0, 37.6], [38.0, 38.0], [41.5, 38.6]], [[32.0, 41.2], [36.0, 40.8], [40.0, 40.5], [42.5, 41.2]], [[-8.0, 31.2], [-5.0, 32.5], [-2.0, 33.5], [1.5, 34.4], [5.0, 35.2], [8.0, 35.3]],
    [[36.0, 33.6], [36.5, 35.0]], [[40.0, 43.2], [43.0, 42.7]], [[-6.5, 40.3], [-3.5, 40.8]], [[-4.0, 37.1], [-2.5, 37.1]], [[2.6, 45.6], [3.0, 44.8]], [[-4.6, 56.5], [-3.6, 55.7]], [[-4.0, 52.9], [-3.6, 51.9]], [[-5.5, 43.0], [-3.5, 43.1]],
    [[8.9, 41.8], [9.2, 42.6]], [[9.2, 40.3], [9.4, 39.8]], [[14.3, 37.8], [15.0, 37.75]], [[24.0, 35.25], [25.8, 35.15]], [[32.8, 34.95], [33.6, 35.1]], [[34.9, 29.3], [35.6, 31.7]], [[23.0, 46.6], [21.8, 46.2]],
    // the new lands (Dec 7, 2026): Zagros, Alborz, the Caucasus, the Highlands, the Pennines, the Red Sea hills, the Atlas
    [[44.5, 37.2], [46.0, 35.2], [48.0, 33.3], [50.5, 30.8], [52.5, 29.2]], [[48.6, 37.8], [50.5, 36.4], [52.5, 36.0], [54.6, 36.7]], [[37.6, 44.6], [40.0, 43.3], [42.5, 42.8], [45.0, 42.0], [47.5, 41.2], [49.2, 40.6]],
    [[-5.2, 57.8], [-4.0, 57.0], [-3.0, 56.8]], [[-2.2, 55.0], [-2.0, 53.4]], [[33.0, 28.0], [34.0, 25.5], [35.5, 22.5]], [[-9.0, 30.8], [-6.5, 31.3], [-4.5, 32.0]], [[22.35, 37.3], [22.4, 36.6]]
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
  function grow(rid, seeds, ok, lim, wt) {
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
          const nd = d + (dx && dy ? 3 : 2) * (wt ? wt[n] : 1); if (nd > lim || nd >= dist[n]) continue;
          dist[n] = nd; rid[n] = rid[c]; push(nd, n);
        }
      }
      buckets[d] = null;
    }
  }

  let land = null;
  function landMask() {
    if (land) return land;
    land = new Uint8Array(GW * GH).fill(1);
    for (const sea of [MED, ATLANTIC, EUXINE, RED, CASPIAN, PERSIC]) scanFill(land, sea, 0);
    for (const isl of ISLANDS) scanFill(land, isl, 1);
    return land;
  }
  const cellOf = (lon, lat) => { const [x, y] = toW(lon, lat); return Math.min(GH - 1, Math.max(0, (y / G) | 0)) * GW + Math.min(GW - 1, Math.max(0, (x / G) | 0)); };

  /* One raster: the provinces and seas grown over the land mask (inside box, if given), their neighbours by shared
   * cell edges, the straits, and anchors. Returns { rid, provinces, seas } with provinces carrying adj, seas, cells and
   * the cell sums (for the anchors of merged provinces). */
  // ground that is harder or easier to cross (a smooth noise, 3 to 8): on the generated map the land's edge at the
  // wilderness wanders over it like a real frontier instead of running in straight lines (Dec 7, 2026)
  let WT = null;
  function weights() {
    if (WT) return WT;
    const h = (x, y) => { let v = (x * 374761393 + y * 668265263) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return h(xi, yi) * (1 - u) * (1 - v) + h(xi + 1, yi) * u * (1 - v) + h(xi, yi + 1) * (1 - u) * v + h(xi + 1, yi + 1) * u * v; };
    WT = new Uint8Array(GW * GH);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const n = vn(x / 9, y / 9) * 0.6 + vn(x / 3 + 31, y / 3 + 17) * 0.4; WT[y * GW + x] = 3 + Math.min(5, Math.floor(n * 6)); }
    return WT;
  }
  function raster(PL, SL, links, box, wiggle) {
    const L = landMask();
    const inBox = box ? c => { const x = c % GW, y = (c / GW) | 0; return x >= box.x0 && y >= box.y0 && x < box.x0 + box.w && y < box.y0 + box.h; } : () => true;
    const nearest = (c, want) => { if (L[c] === want) return c; const x0 = c % GW, y0 = (c / GW) | 0; for (let r = 1; r < 40; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= GW || y >= GH) continue; if (L[y * GW + x] === want) return y * GW + x; } return c; };
    const rid = new Int16Array(GW * GH).fill(-1);
    const provinces = PL.map((p, id) => Object.assign({ id }, p));
    const seedsP = provinces.map(p => [nearest(cellOf(p.lon, p.lat), 1), p.id]), LIM = Math.round(5.4 * SX / G * 2);
    grow(rid, seedsP, n => L[n] === 1 && inBox(n), LIM);
    // wiggle: the borders between provinces stay as grown; only the edge at the wilderness wanders (a second growth over
    // harder and easier ground decides how far the land reaches)
    if (wiggle) { const r2 = new Int16Array(GW * GH).fill(-1); grow(r2, seedsP, n => L[n] === 1, LIM * 5, weights()); for (let c = 0; c < rid.length; c++) if (rid[c] >= 0 && r2[c] < 0) rid[c] = -1; }
    const seas = SL.map(([name, lon, lat], k) => ({ id: k, name, lon, lat }));
    grow(rid, seas.map(s => [nearest(cellOf(s.lon, s.lat), 0), 100 + s.id]), n => L[n] === 0 && inBox(n), 1e8);
    const pp = {}, ps = {}, ss = {}, key = (a, b) => a < b ? a + ',' + b : b + ',' + a;
    const sum = provinces.map(() => [0, 0, 0]);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const c = y * GW + x, a = rid[c];
      if (a >= 0 && a < 100) { sum[a][0] += x; sum[a][1] += y; sum[a][2]++; }
      for (const n of [x + 1 < GW ? c + 1 : -1, y + 1 < GH ? c + GW : -1]) {
        if (n < 0) continue; const b = rid[n]; if (a === b || a < 0 || b < 0) continue;
        const k = key(a, b);
        if (a < 100 && b < 100) pp[k] = (pp[k] || 0) + 1; else if (a >= 100 && b >= 100) ss[k] = (ss[k] || 0) + 1; else ps[k] = (ps[k] || 0) + 1;
      }
    }
    const byName = Object.fromEntries(provinces.map(p => [p.name, p.id]));
    provinces.forEach(p => { p.adj = []; p.seas = []; p.cells = sum[p.id][2]; p.sum = sum[p.id]; });
    seas.forEach(s => { s.adj = []; s.coast = []; });
    for (const [k, n] of Object.entries(pp)) if (n >= 2) { const [a, b] = k.split(',').map(Number); provinces[a].adj.push(b); provinces[b].adj.push(a); }
    for (const [k, n] of Object.entries(ss)) if (n >= 2) { const [a, b] = k.split(',').map(Number); seas[a - 100].adj.push(b - 100); seas[b - 100].adj.push(a - 100); }
    for (const [k, n] of Object.entries(ps)) if (n >= 2) { const [a, b] = k.split(',').map(Number); const p = Math.min(a, b), s = Math.max(a, b) - 100; provinces[p].seas.push(s); seas[s].coast.push(p); }
    for (const [a, b] of links.land) { const x = byName[a], y = byName[b]; if (!provinces[x].adj.includes(y)) { provinces[x].adj.push(y); provinces[y].adj.push(x); } }
    for (const [a, b] of links.galley) { const x = byName[a], y = byName[b]; provinces[x].adj = provinces[x].adj.filter(q => q !== y); provinces[y].adj = provinces[y].adj.filter(q => q !== x); }
    const seaByName = Object.fromEntries(seas.map(q => [q.name, q.id]));
    for (const [a, b] of SEA_LINKS) { const x = seaByName[a], y = seaByName[b]; if (!seas[x].adj.includes(y)) { seas[x].adj.push(y); seas[y].adj.push(x); } }
    provinces.forEach(p => { p.adj.sort((a, b) => a - b); p.seas.sort((a, b) => a - b); });
    seas.forEach(s => { s.adj.sort((a, b) => a - b); s.coast.sort((a, b) => a - b); });
    provinces.forEach(p => { [p.x, p.y] = anchorOf(rid, [p.id], p.sum, p.lon, p.lat); p.coastal = p.seas.length > 0; });
    seas.forEach(s => { [s.x, s.y] = toW(s.lon, s.lat); });
    return { rid, provinces, seas, byName };
  }
  // the centre of mass of ids' cells (world units), pulled onto the province if it falls outside it
  function anchorOf(rid, ids, s, lon, lat) {
    if (!s[2]) return toW(lon, lat);
    let ax = (s[0] / s[2] + 0.5) * G, ay = (s[1] / s[2] + 0.5) * G;
    const c = ((ay / G) | 0) * GW + ((ax / G) | 0);
    if (!ids.includes(rid[c])) [ax, ay] = toW(lon, lat);
    return [ax, ay];
  }

  // ---------- the two base rasters (built when first needed) ----------
  let CLASSIC = null, BASE = null;
  function classicBase() {
    if (CLASSIC) return CLASSIC;
    const PL = CLASSIC_PROV.map(([name, lon, lat, value]) => ({ name, lon, lat, value, home: HOME_ORDER.includes(name), desert: CLASSIC_DESERT.includes(name), high: CLASSIC_HIGH.includes(name) }));
    CLASSIC = raster(PL, SEAS.slice(0, 17), { land: CLASSIC_LAND_LINKS, galley: CLASSIC_NEED_GALLEY }, CBOX);
    return CLASSIC;
  }
  function genBase() {
    if (BASE) return BASE;
    const PL = PROV.map(([name, lon, lat, value, region, t]) => ({ name, lon, lat, value, region, desert: (t || '').includes('d'), high: (t || '').includes('h') }));
    BASE = raster(PL, SEAS, { land: LAND_LINKS, galley: NEED_GALLEY }, null, true);
    const byName = BASE.byName;
    // which provinces may merge: land neighbours, the land links, and the islands across their straits
    BASE.mergeAdj = BASE.provinces.map(p => p.adj.slice());
    for (const [a, b] of MERGE_LINKS) { const x = byName[a], y = byName[b]; if (!BASE.mergeAdj[x].includes(y)) { BASE.mergeAdj[x].push(y); BASE.mergeAdj[y].push(x); } }
    BASE.mergeAdj.forEach(l => l.sort((a, b) => a - b));
    // every step between base provinces (land, and a crossing of one sea), for the merged map's distances
    BASE.links = BASE.provinces.map(p => { const s = new Set(p.adj); for (const z of p.seas) for (const b of BASE.seas[z].coast) if (b !== p.id) s.add(b); return [...s].sort((a, b) => a - b).map(b => [b, 1]); });
    return BASE;
  }

  // ---------- the map in use: one object, changed in place ----------
  const CUR = { kind: null, key: null, W, H, G, GW, GH, LON0, LON1, LAT0, LAT1, toW, land: null, rid: new Int16Array(GW * GH).fill(-1), provinces: [], seas: [], byName: {}, HOME_ORDER, HOMES_BY_N, MED, ATLANTIC, EUXINE, RED, CASPIAN, PERSIC, ISLANDS, RIVERS, RIDGES, TRIB_STEP };
  const keyOf = spec => !spec || spec.kind !== 'gen' ? 'classic' : 'g' + spec.seed + ':' + spec.n + ':' + spec.variant + ':' + (spec.homes || []).join('.');
  const fill = (arr, items) => { arr.length = 0; for (const x of items) arr.push(x); };
  function setCur(kind, key, rid, provinces, seas) {
    CUR.kind = kind; CUR.key = key; CUR.rid.set(rid); fill(CUR.provinces, provinces); fill(CUR.seas, seas);
    for (const k of Object.keys(CUR.byName)) delete CUR.byName[k];
    provinces.forEach(p => { CUR.byName[p.name] = p.id; if (p.parts) for (const n of p.parts) if (CUR.byName[n] == null) CUR.byName[n] = p.id; });
    for (const f of listeners) f(CUR);
  }
  const listeners = [];
  function build() {
    if (!CUR.land) { CUR.land = landMask(); use(null); }
    return CUR;
  }
  const clean = p => { const o = Object.assign({}, p); delete o.sum; return o; };
  const cache = new Map();
  // use(spec): make the war's map the one in use (null or { kind: 'classic' }: the classic board)
  function use(spec) {
    if (!CUR.land) CUR.land = landMask();
    const key = keyOf(spec);
    if (key === CUR.key) return CUR;
    if (key === 'classic') { const C = classicBase(); setCur('classic', key, C.rid, C.provinces.map(clean), C.seas.map(s => Object.assign({}, s, { adj: s.adj.slice(), coast: s.coast.slice() }))); return CUR; }
    let m = cache.get(key);
    if (!m) { m = mergedMap(spec.groups, spec.homes || []); cache.set(key, m); if (cache.size > 8) cache.delete(cache.keys().next().value); }
    setCur('gen', key, m.rid, m.provinces, m.seas);
    return CUR;
  }

  // ---------- merging ----------
  const plusJoin = names => names.join(' + ');
  // the merged map from groups of base province ids (each group one province, numbered in order)
  function mergedMap(groups, homes) {
    const B = genBase(), BP = B.provinces, of = new Int16Array(BP.length).fill(-1);
    groups.forEach((g, i) => g.forEach(b => { of[b] = i; }));
    const rid = new Int16Array(GW * GH);
    for (let c = 0; c < rid.length; c++) { const r = B.rid[c]; rid[c] = r >= 0 && r < 100 ? of[r] : r; }
    const provinces = groups.map((g, id) => {
      const parts = g.map(b => BP[b]).sort((a, b) => b.cells - a.cells || a.id - b.id), big = parts[0];
      const s = [0, 0, 0]; for (const q of parts) { s[0] += q.sum[0]; s[1] += q.sum[1]; s[2] += q.sum[2]; }
      const sameRegion = parts.every(q => q.region === big.region), named = parts.some(q => q.name === big.region);
      const name = parts.length === 1 ? big.name : sameRegion && !named ? `${big.region} (${plusJoin(parts.map(q => q.name))})` : plusJoin(parts.map(q => q.name));
      const value = Math.max(TRIB_STEP, Math.round(parts.reduce((t, q) => t + q.value, 0) / TRIB_STEP) * TRIB_STEP);
      const adj = new Set(), seas = new Set();
      for (const q of parts) { for (const a of q.adj) if (of[a] !== id) adj.add(of[a]); for (const z of q.seas) seas.add(z); }
      const [x, y] = anchorOf(rid, [id], s, big.lon, big.lat);
      return { id, name, short: big.name, region: big.region, parts: parts.map(q => q.name), base: g.slice().sort((a, b) => a - b), value, lon: big.lon, lat: big.lat, x, y,
        desert: big.desert, high: big.high, home: homes.includes(id), adj: [...adj].sort((a, b) => a - b), seas: [...seas].sort((a, b) => a - b), cells: s[2], coastal: seas.size > 0 };
    });
    // the label on the map: the region when the parts share one and no other province uses that word, else the biggest part
    const used = new Map(); provinces.forEach(p => used.set(p.short, 1)); // every biggest part's name is taken already
    for (const p of provinces) if (p.parts.length > 1) { const sameRegion = p.parts.every(n => BP[B.byName[n]].region === p.region); if (sameRegion && !used.has(p.region) && !p.parts.includes(p.region)) { p.short = p.region; used.set(p.region, 1); } }
    const seas = B.seas.map(s => ({ id: s.id, name: s.name, lon: s.lon, lat: s.lat, x: s.x, y: s.y, adj: s.adj.slice(), coast: provinces.filter(p => p.seas.includes(s.id)).map(p => p.id) }));
    return { rid, provinces, seas };
  }

  // ---------- generating a war's map ----------
  const PER_PLAYER = 12, START_GAP = 5, NEAR = 2, FAIR = 0.2, RES_MIN = 3, RES_MAX = 5, MAX_VARIANTS = 400, START_TRIES = 60;
  const GAP_BY_N = { 2: START_GAP, 3: START_GAP, 4: START_GAP, 5: 4, 6: 4 };
  const gapFor = n => (GAP_BY_N[n] != null ? GAP_BY_N[n] : START_GAP);
  // six starts 4 apart leave the fewest choices: the tribute near them may differ by 25% (default, flagged)
  const FAIR_BY_N = { 6: 0.25 };
  const fairFor = n => (FAIR_BY_N[n] != null ? FAIR_BY_N[n] : FAIR);
  function rng(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const mixSeed = (seed, n, v) => { let h = (seed ^ Math.imul(n + 1, 0x9E3779B1) ^ Math.imul(v + 7, 0x85EBCA6B)) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0; return (h ^ (h >>> 16)) | 0; };
  const targetFor = n => Math.min(PROV.length, Math.max(2, Math.round(n * PER_PLAYER)));
  /* merge neighbours, smallest first (by tribute and size, a little at random), until the map has its target size.
   * The starts (base ids) are picked first; a merge that joins two starts or brings two starts closer than the gap is
   * never made, so the starts stay as far apart as they began. */
  function mergeGroups(n, R, starts) {
    const B = genBase(), BP = B.provinces, T = targetFor(n), gap = gapFor(n);
    const meanCells = BP.reduce((t, p) => t + p.cells, 0) / BP.length, meanVal = BP.reduce((t, p) => t + p.value, 0) / BP.length;
    const groups = BP.map(p => ({ ids: [p.id], cells: p.cells, value: p.value }));
    const owner = BP.map(p => p.id); // base id -> group index
    const nbrs = gi => { const s = new Set(); for (const b of groups[gi].ids) for (const a of B.mergeAdj[b]) if (owner[a] !== gi) s.add(owner[a]); return [...s]; };
    const weight = g => g.value / meanVal + g.cells / meanCells + g.ids.length * 0.35;
    const isHome = gi => starts.some(b => owner[b] === gi);
    // steps between the starts on the merged map: a 0-1 search over the base provinces (inside a group costs nothing);
    // returns null when two starts come too close, else the spread of the tribute within NEAR steps of each start
    const check = o => {
      const sums = [];
      for (let i = 0; i < starts.length; i++) {
        const d = BP.map(() => 99), dq = [starts[i]]; d[starts[i]] = 0;
        while (dq.length) { const a = dq.shift(); for (const [b, w] of B.links[a]) { const c = d[a] + (o[a] === o[b] ? 0 : w); if (c < d[b]) { d[b] = c; if (o[a] === o[b]) dq.unshift(b); else dq.push(b); } } }
        for (let j = i + 1; j < starts.length; j++) if (d[starts[j]] < gap) return null;
        let t = 0; for (let b = 0; b < BP.length; b++) if (d[b] <= NEAR) t += BP[b].value; sums.push(t);
      }
      const mean = sums.reduce((a, b) => a + b, 0) / sums.length;
      return Math.max(...sums.map(v => Math.abs(v - mean) / mean));
    };
    let live = groups.length;
    while (live > T) {
      const cand = []; groups.forEach((g, i) => { if (g && nbrs(i).length) cand.push(i); });
      cand.sort((a, b) => weight(groups[a]) - weight(groups[b]) || a - b);
      // a few of the lightest, in a seeded order: the first merge that keeps the starts apart and the tribute near them
      // fair is made; if none is fair yet, the fairest of them
      const top = cand.slice(0, 6); for (let i = top.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [top[i], top[j]] = [top[j], top[i]]; }
      let pick = null, tries = 0;
      for (const gi of top.concat(cand.slice(6))) {
        const ns = nbrs(gi).sort((a, b) => weight(groups[a]) - weight(groups[b]) || a - b);
        if (ns.length > 1 && R() < 0.4) [ns[0], ns[1]] = [ns[1], ns[0]];
        for (const hi of ns.slice(0, 3)) {
          if (isHome(gi) && isHome(hi)) continue;
          const o = owner.slice(); for (const b of groups[hi].ids) o[b] = gi;
          const sp = check(o); if (sp == null) continue;
          tries++; if (!pick || sp < pick.sp) pick = { gi, hi, sp };
          if (sp <= fairFor(n)) break;
        }
        if (pick && (pick.sp <= fairFor(n) || tries >= 8)) break;
      }
      if (!pick) return null;
      const g = groups[pick.gi], h = groups[pick.hi];
      g.ids = g.ids.concat(h.ids); g.cells += h.cells; g.value += h.value;
      for (const b of h.ids) owner[b] = pick.gi;
      groups[pick.hi] = null; live--;
    }
    return groups.filter(Boolean).map(g => g.ids.slice().sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
  }
  // steps apart (a sea crossing counts as one), and land steps (for the resources rule)
  function bfs(provinces, seas, from, bySea) {
    const d = provinces.map(() => 99); d[from] = 0; const q = [from];
    while (q.length) { const a = q.shift(), nb = provinces[a].adj.slice(); if (bySea) for (const z of provinces[a].seas) for (const b of seas[z].coast) if (b !== a) nb.push(b); for (const b of nb) if (d[b] > d[a] + 1) { d[b] = d[a] + 1; q.push(b); } }
    return d;
  }
  // the distance tables of one map: steps (a sea crossing counts as one) and land steps (the resources rule)
  function tables(m) { const P = m.provinces, S = m.seas; return { D: P.map(p => bfs(P, S, p.id, true)), LD: P.map(p => bfs(P, S, p.id, false)) }; }
  // the fairness numbers of one map with its starts
  function fairness(m, homes, T) {
    const P = m.provinces; T = T || tables(m); const { D, LD } = T;
    let gap = 99; for (let i = 0; i < homes.length; i++) for (let j = i + 1; j < homes.length; j++) gap = Math.min(gap, D[homes[i]][homes[j]]);
    const near = homes.map(h => P.reduce((t, p) => t + (D[h][p.id] <= NEAR ? p.value : 0), 0)), mean = near.reduce((a, b) => a + b, 0) / near.length;
    const spread = Math.max(...near.map(v => Math.abs(v - mean) / mean));
    const ring = Math.min(...homes.map(h => P.filter(p => !homes.includes(p.id) && LD[h][p.id] >= RES_MIN && LD[h][p.id] <= RES_MAX).length));
    const reach = D[homes[0]].every(d => d < 99);
    return { gap, near, mean, spread, ring, reach, ok: gap >= gapFor(homes.length) && spread <= fairFor(homes.length) + 1e-9 && ring >= 2 && reach };
  }
  /* pick the starts: from the seed, each far enough from the others (a search over the candidates in a seeded order,
   * so a map that has a fair set of starts is very likely to find one), then check the map is fair */
  function pickStarts(m, n, R, any) {
    const P = m.provinces, T = tables(m), { D, LD } = T, gap = gapFor(n);
    const cand = P.filter(p => P.filter(q => LD[p.id][q.id] >= RES_MIN && LD[p.id][q.id] <= RES_MAX).length >= 3).map(p => p.id);
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    let best = null, evals = 0, steps = 0; const pick = [];
    const rec = start => {
      if (pick.length === n) { if (any) return { homes: pick.slice() }; evals++; const f = fairness(m, pick, T); if (f.ok) return { homes: pick.slice(), f }; if (!best || f.spread < best.f.spread) best = { homes: pick.slice(), f }; return null; }
      for (let i = start; i < cand.length; i++) {
        if (evals >= START_TRIES || ++steps > 40000) return null;
        const c = cand[i]; if (!pick.every(h => D[h][c] >= gap)) continue;
        pick.push(c); const r = rec(i + 1); if (r) return r; pick.pop();
      }
      return null;
    };
    const r = rec(0);
    return r || (best ? Object.assign(best, { failed: true }) : null);
  }
  /* generate(seed, n): the war's map. Merges and starts come from the seed; a variant that fails the fairness check is
   * dropped and the next one (variant + 1) is tried, so the same seed always gives the same map. */
  function generate(seed, n) {
    n = Math.max(2, Math.min(6, n | 0)); seed = seed | 0;
    let fallback = null;
    const B = genBase();
    for (let v = 0; v < MAX_VARIANTS; v++) {
      const R = rng(mixSeed(seed, n, v));
      const st = pickStarts(B, n, R, n < 5); if (!st) continue; // starts on the whole map, far enough apart (and, for 5 or 6, as fair as the whole map allows)
      const groups = mergeGroups(n, R, st.homes); if (!groups) continue;
      // then the starts are picked again on the merged map, now checked for fairness (the first ones are one fair-gapped
      // set among many; the search tries others)
      const m0 = mergedMap(groups, []), s2 = pickStarts(m0, n, R);
      const homes = s2 ? s2.homes : st.homes.map(b => groups.findIndex(g => g.includes(b)));
      const m = mergedMap(groups, homes), f = fairness(m, homes);
      const spec = { kind: 'gen', v: 1, seed, n, variant: v, groups, homes, fair: { gap: f.gap, spread: Math.round(f.spread * 1000) / 1000, ring: f.ring, near: f.near } };
      if (f.ok) return spec;
      if (!fallback || f.spread < fallback.fair.spread) fallback = Object.assign(spec, { unfair: true });
    }
    return fallback;
  }
  // which province or sea a world point is in (-1 for wilderness or off the map)
  function at(x, y) { const m = build(); const i = (x / G) | 0, j = (y / G) | 0; if (i < 0 || j < 0 || i >= GW || j >= GH) return -1; return m.rid[j * GW + i]; }

  const LRMap = { build, use, generate, fairness, keyOf, gapFor, fairFor, GAP_BY_N, FAIR_BY_N, at, onChange: f => listeners.push(f), base: () => genBase(), classic: () => classicBase(), PROV, SEAS, CLASSIC_PROV, PER_PLAYER, START_GAP, NEAR, FAIR, RES_MIN, RES_MAX, TRIB_STEP, targetFor, W, H, G, GW, GH, LON0, LON1, LAT0, LAT1, toW, HOME_ORDER, HOMES_BY_N };
  if (typeof module !== 'undefined' && module.exports) module.exports = LRMap; else root.LRMap = LRMap;
})(typeof window !== 'undefined' ? window : globalThis);
