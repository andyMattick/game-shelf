/* Iron Fronts — theater: the Pacific, December 1941. Japan against the United States, Britain and the Commonwealth,
 * and China. Longitudes run past 180 so the ocean is one piece (San Francisco is at 237.6). All outlines are our own
 * simplified (lon, lat) polygons; small islands are drawn a little larger than life so they can be seen and tapped.
 * Water is the base; land is added. Regions mark the December 1941 lines (occupied China, Manchukuo, the mandated
 * islands); Siberia, Mongolia, Tibet and Canada are out of play. */
(function (root) {
  'use strict';
  const TH = root.IFTheaters || (root.IFTheaters = { list: [], byId: {}, add(t) { if (!this.byId[t.id]) this.list.push(t); this.byId[t.id] = t; return t; } });
  // a small island as a rounded polygon
  const blob = (lon, lat, rx, ry, n) => { const out = []; n = n || 10; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, w = 1 + 0.12 * Math.sin(a * 3 + lon); out.push([lon + Math.cos(a) * rx * w, lat + Math.sin(a) * (ry || rx) * w]); } return out; };

  // ---------- land ----------
  const ASIA = [[80, 10], [80.3, 13.1], [80.2, 15.5], [81.5, 16.4], [82.3, 17.0], [83.3, 17.7], [84.6, 18.9], [85.8, 19.8], [86.8, 20.8], [87.0, 21.6], [88.2, 21.7], [89.0, 21.8], [90.0, 22.0],
    [91.0, 22.6], [91.5, 22.4], [91.9, 21.5], [92.3, 20.8], [92.9, 20.1], [94.1, 18.8], [94.3, 16.0], [95.4, 15.8], [96.2, 16.8], [97.6, 16.5], [97.8, 15.0], [98.3, 13.0], [98.6, 10.2], [98.3, 8.3],
    [99.3, 6.9], [100.1, 6.4], [100.3, 5.4], [100.8, 4.0], [101.3, 2.8], [102.5, 1.9], [103.4, 1.25], [104.2, 1.4], [103.4, 3.8], [103.1, 5.3], [102.2, 6.2], [101.3, 6.9], [100.3, 7.4], [100.0, 9.0],
    [99.2, 10.3], [99.9, 12.5], [100.1, 13.4], [100.9, 13.0], [101.8, 12.6], [102.5, 12.1], [103.4, 10.8], [104.5, 10.4], [105.0, 8.7], [106.4, 9.5], [107.1, 10.4], [108.9, 11.5], [109.2, 12.6],
    [109.3, 13.8], [108.8, 15.4], [108.2, 16.1], [107.0, 17.0], [106.0, 18.5], [105.7, 19.2], [106.6, 20.3], [107.0, 21.3], [108.0, 21.6], [109.0, 21.6], [110.0, 20.3], [110.6, 21.2], [111.8, 21.7],
    [113.0, 22.2], [113.6, 22.2], [114.3, 22.4], [116.0, 22.9], [117.0, 23.6], [118.1, 24.5], [119.6, 25.8], [120.3, 27.2], [121.4, 28.6], [121.9, 30.0], [121.9, 30.9], [121.0, 32.0], [120.9, 32.6],
    [120.5, 33.6], [119.3, 34.7], [119.9, 35.6], [120.6, 36.1], [122.5, 36.9], [121.4, 37.6], [120.0, 37.4], [118.9, 37.4], [118.5, 38.6], [117.7, 38.9], [119.4, 39.9], [121.0, 40.8], [122.2, 40.4],
    [121.2, 38.8], [122.0, 39.6], [124.2, 39.9], [125.2, 38.7], [126.6, 37.5], [126.4, 36.0], [126.3, 34.7], [127.5, 34.6], [129.1, 35.1], [129.5, 36.0], [129.4, 37.5], [128.6, 38.3], [127.5, 39.8],
    [128.6, 40.3], [129.7, 41.0], [130.7, 42.3], [131.9, 43.1], [133.1, 42.8], [135.3, 43.9], [137.7, 45.8], [140.3, 48.5], [140.6, 50.0], [141.4, 52.3], [140.5, 53.5], [137.5, 54.3], [135.2, 54.6],
    [137.0, 56.5], [140.6, 58.5], [143.2, 59.4], [148.5, 59.4], [152.0, 59.0], [154.5, 59.6], [156.7, 61.4], [158.5, 61.8], [160, 61.0], [156.0, 57.8], [156.4, 52.7], [156.7, 51.0], [158.6, 52.9],
    [160.0, 54.0], [162.0, 56.0], [163.2, 57.9], [164.0, 59.8], [166, 62.5], [80, 62.5]];
  const AMERICA = [[196.0, 54.6], [197.5, 55.5], [200.0, 56.8], [201.8, 57.6], [203.5, 58.3], [205.0, 59.3], [208.0, 60.5], [210.1, 61.2], [212.5, 60.6], [214.0, 60.9], [216.5, 60.0], [219.0, 60.0],
    [220.7, 59.5], [222.5, 58.6], [224.5, 58.3], [225.5, 57.0], [226.5, 56.0], [228.3, 55.2], [229.5, 54.3], [230.5, 53.0], [231.5, 51.8], [232.4, 50.9], [235.0, 49.5], [236.6, 49.2], [235.3, 48.3],
    [235.6, 47.0], [235.9, 46.0], [236.0, 44.0], [235.5, 42.8], [235.8, 41.0], [236.2, 39.8], [237.0, 38.0], [237.6, 37.6], [238.1, 36.8], [239.3, 34.5], [241, 33.5], [241, 62.5], [194, 62.5],
    [194, 60.5], [196.2, 59.8], [198.0, 58.8], [201.6, 58.8], [199.0, 57.6], [197.0, 55.9]];
  const LAND = [ASIA, AMERICA,
    [[129.8, 33.2], [129.7, 32.6], [130.2, 31.4], [130.6, 31.0], [131.4, 31.4], [131.7, 32.6], [131.6, 33.6], [131.0, 33.9], [130.4, 33.9]], // Kyushu
    [[132.5, 33.0], [133.0, 32.7], [134.3, 33.3], [134.6, 34.0], [133.5, 34.4], [132.6, 33.9]], // Shikoku
    [[131.0, 34.0], [132.2, 34.3], [133.6, 34.6], [135.2, 34.6], [135.1, 33.7], [135.8, 33.5], [136.8, 34.3], [137.0, 34.6], [138.3, 34.6], [138.9, 34.6], [139.2, 35.2], [139.8, 35.0], [140.0, 34.9],
      [140.9, 35.7], [140.6, 36.8], [141.0, 38.3], [141.6, 38.9], [142.0, 39.5], [141.7, 40.5], [141.3, 41.4], [140.7, 41.2], [139.9, 40.6], [140.0, 39.7], [139.8, 38.6], [139.0, 37.9], [138.5, 37.3],
      [137.3, 36.8], [136.9, 37.3], [136.7, 36.9], [136.0, 35.7], [135.4, 35.6], [133.2, 35.5], [132.3, 35.0], [131.4, 34.5], [130.9, 34.3]], // Honshu
    [[140.1, 41.4], [140.2, 42.7], [141.3, 43.2], [141.7, 44.4], [141.9, 45.4], [142.9, 44.6], [144.4, 43.9], [145.5, 43.3], [144.3, 42.9], [143.3, 42.0], [141.7, 42.6], [141.0, 42.2], [140.5, 41.8]], // Hokkaido
    [[141.8, 46.1], [142.7, 46.7], [143.4, 49.3], [144.3, 49.0], [143.1, 51.6], [143.2, 53.2], [142.6, 54.4], [142.2, 53.5], [141.7, 52.3], [142.0, 50.0], [142.1, 48.0]], // Sakhalin
    [[120.1, 23.0], [120.7, 22.0], [121.0, 22.6], [121.6, 24.0], [121.9, 25.0], [121.4, 25.3], [120.8, 24.6], [120.2, 23.8]], // Formosa
    [[108.6, 18.5], [109.5, 18.2], [110.5, 18.8], [111.0, 19.6], [110.6, 20.1], [109.6, 20.0], [108.7, 19.6]], // Hainan
    [[120.6, 18.5], [121.3, 18.6], [122.2, 18.5], [122.3, 17.0], [121.6, 15.8], [121.6, 14.2], [122.9, 14.0], [124.0, 13.0], [123.3, 12.9], [121.9, 13.8], [120.6, 13.9], [120.9, 14.6], [120.1, 15.0],
      [119.8, 16.3], [120.4, 16.6]], // Luzon
    [[122.0, 10.8], [123.5, 12.2], [125.5, 12.0], [125.6, 10.0], [124.0, 9.6], [122.4, 9.9]], // the Visayas
    [[122.0, 7.0], [123.5, 7.8], [124.5, 8.5], [125.5, 9.7], [126.5, 8.0], [126.2, 6.3], [125.3, 5.6], [124.0, 6.5], [122.1, 6.9]], // Mindanao
    [[109.0, 1.8], [109.6, 1.9], [111.0, 1.6], [112.5, 3.0], [113.5, 4.0], [115.0, 5.0], [116.0, 6.0], [117.0, 7.0], [117.7, 6.0], [119.2, 5.3], [118.3, 4.4], [117.7, 3.0], [118.8, 1.0], [117.9, 0.8],
      [117.4, -0.5], [116.7, -1.5], [116.5, -2.5], [116.2, -3.9], [114.6, -4.0], [113.0, -3.2], [111.6, -3.0], [110.2, -2.9], [110.0, -1.4], [109.0, -0.5], [109.0, 1.0]], // Borneo
    [[95.3, 5.6], [97.5, 5.2], [98.7, 3.8], [100.4, 2.1], [101.5, 1.6], [103.4, -1.0], [104.5, -2.3], [105.9, -3.0], [105.9, -5.8], [104.6, -5.9], [103.0, -4.6], [101.0, -2.6], [100.3, -1.0], [99.2, 0.4],
      [98.6, 1.7], [97.1, 3.0], [96.0, 4.2]], // Sumatra
    [[105.2, -6.8], [106.0, -5.9], [108.3, -6.2], [110.4, -6.9], [112.6, -6.9], [114.4, -7.7], [114.5, -8.7], [112.5, -8.4], [110.0, -8.1], [108.0, -7.8], [106.0, -7.4]], // Java
    [[118.9, -2.8], [119.4, -5.5], [120.5, -5.6], [120.6, -3.0], [121.3, -1.8], [123.4, -1.0], [124.9, 1.5], [125.2, 1.2], [123.0, 0.2], [120.4, 0.6], [120.0, -1.0]], // Celebes
    [[131.0, -1.0], [132.5, -0.4], [134.1, -1.0], [135.5, -3.3], [137.8, -1.5], [140.0, -2.4], [141.0, -2.6], [143.5, -3.4], [144.6, -3.9], [145.8, -5.0], [147.5, -6.1], [147.8, -6.7], [147.1, -8.0],
      [148.2, -8.6], [149.8, -9.9], [150.8, -10.6], [149.6, -10.4], [147.2, -9.5], [146.1, -8.1], [144.0, -7.6], [143.0, -9.1], [141.0, -9.1], [139.5, -8.2], [138.8, -8.4], [137.6, -5.2], [135.0, -4.4],
      [133.5, -4.0], [132.6, -3.0], [131.2, -1.6]], // New Guinea
    [[148.5, -5.5], [150.3, -5.4], [152.0, -4.1], [152.4, -4.6], [151.3, -5.5], [150.0, -6.2]], // New Britain
    [[113.9, -22.0], [116.5, -20.6], [118.5, -20.3], [121.0, -19.6], [122.2, -18.0], [123.5, -16.6], [125.0, -15.0], [126.9, -13.9], [128.2, -15.0], [129.6, -14.9], [130.2, -12.9], [130.8, -12.4],
      [132.6, -11.5], [134.5, -12.0], [136.0, -12.2], [136.8, -12.3], [135.9, -13.6], [135.5, -15.0], [137.6, -16.2], [139.3, -17.4], [140.8, -17.4], [141.6, -15.0], [141.5, -12.9], [142.5, -10.7],
      [143.6, -14.0], [145.3, -15.0], [146.0, -17.2], [146.3, -18.8], [148.8, -20.3], [150.2, -22.4], [151.2, -23.9], [153.1, -25.3], [153.6, -28.2], [153.0, -31.0], [152.5, -32.5], [151.2, -33.9],
      [150.8, -35.0], [150.0, -37.5], [148.3, -37.8], [146.4, -39.1], [144.9, -37.9], [143.5, -38.8], [141.0, -38.1], [139.7, -37.2], [139.0, -35.6], [138.5, -34.8], [137.6, -35.6], [136.8, -35.0],
      [135.6, -34.8], [135.2, -34.0], [134.2, -32.8], [131.1, -31.5], [128.9, -31.7], [126.0, -32.3], [124.0, -33.5], [121.9, -33.9], [119.9, -34.0], [117.9, -35.1], [115.6, -34.3], [115.0, -33.5],
      [115.7, -31.7], [115.0, -30.0], [114.6, -28.5], [113.5, -26.5], [113.6, -24.5]], // Australia
    [[144.6, -40.7], [146.6, -41.1], [148.3, -40.9], [148.3, -42.2], [147.3, -43.3], [146.0, -43.6], [145.2, -42.2], [144.7, -41.2]], // Tasmania
    [[172.7, -34.4], [174.3, -35.3], [175.0, -36.6], [176.0, -37.6], [178.5, -37.7], [177.9, -39.1], [176.9, -39.6], [176.2, -41.0], [175.2, -41.6], [174.6, -41.3], [175.0, -40.0], [174.0, -39.3],
      [174.6, -38.0], [174.4, -36.6]], // North Island
    [[172.6, -40.5], [174.2, -41.0], [174.0, -42.0], [173.0, -43.0], [172.7, -43.8], [171.2, -44.4], [170.7, -45.9], [169.0, -46.6], [166.6, -46.0], [168.4, -44.0], [170.2, -43.1], [171.5, -41.8],
      [172.1, -40.9]], // South Island
    [[123.5, -10.3], [125.0, -9.0], [127.3, -8.4], [126.5, -9.1], [124.5, -10.2]], // Timor
    [[114.5, -8.1], [116.0, -8.3], [119.0, -8.5], [119.3, -8.8], [116.0, -8.9], [114.5, -8.6]], // Bali and the Lesser Sundas
    [[164.0, -20.3], [165.0, -21.0], [167.0, -22.3], [166.6, -22.6], [164.5, -21.3]], // New Caledonia
    blob(178.2, -17.8, 0.7, 0.5), blob(187.6, -13.8, 0.6, 0.35), // Fiji, Samoa
    blob(127.8, 26.4, 0.7, 0.5), blob(141.3, 24.8, 0.45), blob(145.75, 15.3, 0.55, 0.62), blob(144.8, 13.4, 0.55, 0.55), blob(151.8, 7.4, 0.75), blob(134.5, 7.5, 0.5, 0.65), blob(158.2, 6.9, 0.5),
    blob(167.7, 9.0, 0.7, 0.8), blob(171.2, 7.1, 0.5), blob(166.6, 19.3, 0.6), blob(182.6, 28.2, 0.6), blob(173.0, 1.4, 0.55, 0.65),
    blob(204.5, 19.6, 0.75, 0.7), blob(203.7, 20.85, 0.42, 0.32), blob(202.0, 21.45, 0.45, 0.35), blob(200.5, 22.05, 0.38, 0.3), blob(160.0, -9.6, 0.75, 0.35), blob(155.3, -6.2, 0.45, 0.65), blob(158.2, -8.2, 0.5, 0.3),
    blob(193.5, 53.9, 0.6, 0.3), blob(187.0, 52.0, 0.5, 0.25), blob(178.0, 51.8, 0.45, 0.25)];

  // ---------- regions ----------
  const R = (tag, poly) => ({ tag, poly });
  const regions = [
    R('chn', [[97.5, 21.5], [97.5, 29], [102, 33.5], [100, 36.5], [103.5, 38.5], [105.5, 41.5], [111, 41.8], [117, 41.2], [119.8, 39.9], [122, 39], [123, 30], [120, 25], [112, 21], [108, 21.6], [106.7, 22.8],
      [105.3, 23.3], [103.5, 22.6], [102.1, 22.4], [101.15, 21.55]]),
    R('jpn', [[119.8, 39.9], [117.0, 40.6], [115.8, 41.8], [117.0, 44.5], [119.6, 47.0], [117.8, 49.5], [120.0, 52.6], [123.0, 53.5], [126.0, 52.9], [127.6, 49.8], [130.5, 48.8], [134.6, 48.3], [133.5, 45.8],
      [131.0, 44.9], [131.3, 43.0], [130.7, 42.3], [131.5, 38], [129.8, 34.0], [125.5, 33.5], [124.0, 38.5], [122.0, 40.5]]),
    R('jpn', [[111.0, 41.8], [117.0, 41.2], [119.8, 39.9], [122.0, 39.0], [123.0, 36.5], [122.5, 30.5], [120.3, 30.0], [118.5, 29.8], [115.9, 28.6], [113.0, 29.3], [111.3, 30.9], [113.8, 31.2], [114.5, 33.0],
      [113.5, 34.5], [111.0, 35.0], [111.5, 37.5]]),
    R('jpn', [[112.3, 24.0], [114.8, 23.6], [114.6, 22.3], [112.0, 21.4], [108.2, 20.5], [108.2, 17.5], [111.5, 17.5], [111.5, 21.0]]),
    R('jpn', [[102.1, 22.4], [103.5, 22.6], [105.3, 23.3], [106.7, 22.8], [108.0, 21.6], [108, 18], [110, 8], [103.5, 9.5], [102.9, 11.7], [102.4, 13.6], [103.0, 14.3], [104.8, 14.4], [105.5, 15.3],
      [104.8, 16.5], [103.9, 17.9], [102.6, 17.9], [101.1, 17.6], [101.2, 19.6], [100.5, 20.3], [101.2, 21.3], [101.7, 22.4]]),
    R('jpn', [[128, 30], [146.5, 30], [146.5, 46], [140.5, 46], [128, 35]]), // the home islands
    R('jpn', [[119.5, 21.5], [122.5, 21.5], [122.5, 25.8], [119.5, 25.8]]), // Formosa
    R('uk', [[80, 10], [80, 26.8], [88.1, 26.5], [89, 26.8], [92, 26.9], [95.5, 28.2], [97.3, 28.3], [98.6, 27.6], [98.0, 25.3], [97.6, 24.1], [98.9, 24.0], [99.5, 22.2], [101.15, 21.55], [100.1, 20.4],
      [98.0, 19.8], [97.7, 17.9], [98.9, 16.4], [98.5, 15.2], [99.0, 14.0], [99.4, 12.6], [99.1, 11.5], [98.5, 10.3], [95, 10]]),
    R('uk', [[90, -50], [185, -50], [185, 4.5], [119, 4.5], [119, 7.6], [90, 7.6]]),
    R('siam', [[98.0, 19.8], [100.1, 20.4], [101.2, 19.6], [101.1, 17.6], [102.6, 17.9], [103.9, 17.9], [104.8, 16.5], [105.5, 15.3], [104.8, 14.4], [103.0, 14.3], [102.4, 13.6], [102.9, 11.7],
      [101.5, 7.5], [102.1, 6.2], [101.1, 6.2], [100.4, 6.5], [100.0, 6.5], [98.0, 8.0], [98.5, 10.3], [99.1, 11.5], [99.4, 12.6], [99.0, 14.0], [98.5, 15.2], [98.9, 16.4], [97.7, 17.9]]),
    R('usa', [[116.5, 4.5], [127.5, 4.5], [127.5, 20], [119, 20], [116.5, 10]]),
    R('usa', [[185, 50], [185, 62.5], [219, 62.5], [219, 60.3], [221, 59.8], [223, 59.0], [225, 58.6], [226.5, 57.0], [229.5, 55.5], [230, 54.6], [226, 54], [205, 54], [195, 51]]),
    R('usa', [[230, 49], [245, 49], [245, 30], [230, 30]]),
    R('usa', [[199, 18.5], [206, 18.5], [206, 23], [199, 23]]), R('usa', [[181.5, 27.2], [183.7, 27.2], [183.7, 29.2], [181.5, 29.2]]), R('usa', [[165.7, 18.4], [167.5, 18.4], [167.5, 20.2], [165.7, 20.2]]),
    R('usa', [[144.1, 12.7], [145.4, 12.7], [145.4, 14.1], [144.1, 14.1]]),
    R('jpn', [[126.8, 25.6], [128.8, 25.6], [128.8, 27.2], [126.8, 27.2]]), R('jpn', [[144.9, 14.3], [146.6, 14.3], [146.6, 16.2], [144.9, 16.2]]),
    R('jpn', [[133.5, 6.3], [159.5, 6.3], [159.5, 8.6], [133.5, 8.6]]), R('jpn', [[166.4, 6.0], [172.5, 6.0], [172.5, 10.2], [166.4, 10.2]]),
    R('uk', [[172, 0.4], [174, 0.4], [174, 2.4], [172, 2.4]])
  ];

  // ---------- rivers and mountains (decoration) ----------
  const RIVERS = [
    [[91.0, 30.0], [95.0, 29.3], [94.2, 27.6], [92.0, 26.3], [89.8, 25.3], [89.6, 23.6], [90.4, 22.6]], // Brahmaputra
    [[80.5, 25.6], [83.0, 25.3], [85.2, 25.6], [87.9, 24.9], [88.5, 23.0], [88.2, 22.0]], // Ganges
    [[97.8, 26.0], [96.0, 23.5], [95.9, 21.9], [95.0, 19.0], [95.3, 16.5]], // Irrawaddy
    [[99.0, 26.5], [100.0, 23.0], [101.2, 21.3], [102.6, 17.9], [104.8, 16.5], [105.8, 15.2], [105.9, 13.0], [106.0, 11.0], [106.4, 9.8]], // Mekong
    [[91.0, 33.5], [97.0, 32.0], [101.0, 27.5], [104.6, 28.8], [106.5, 29.5], [109.5, 31.0], [111.3, 30.7], [113.1, 29.4], [114.3, 30.6], [116.4, 29.7], [118.8, 32.0], [121.0, 31.6]], // Yangtze
    [[97.0, 34.8], [101.5, 36.0], [103.8, 36.1], [106.4, 39.0], [108.0, 40.6], [111.0, 40.3], [110.6, 37.0], [110.3, 34.6], [113.6, 34.8], [116.0, 35.8], [118.7, 37.7]], // Yellow River
    [[102.8, 24.9], [106.5, 23.5], [109.0, 23.4], [111.3, 23.5], [113.3, 23.0]], // West River
    [[126.5, 46.0], [129.5, 47.5], [133.0, 48.0], [135.0, 48.4]], // Sungari and Amur
    [[203.9, 60.0], [208.5, 60.8]], [[237.9, 45.9], [240.0, 45.7]], // Alaska, the Columbia
    [[139.0, -34.0], [140.5, -34.2], [142.0, -34.2], [144.5, -35.8], [147.0, -36.0]] // Murray
  ];
  const RANGES = [
    { pts: [[80, 29.5], [84, 28.6], [87, 27.9], [90, 28.0], [93, 28.4], [95.5, 29.0], [97.5, 28.6]], h: 1.4, w: 1.1, sharp: true }, // the Himalaya
    { pts: [[97.5, 28.3], [98.8, 26.0], [99.0, 23.5]], h: 0.7, w: 0.8, sharp: true }, // the Hengduan
    { pts: [[94.4, 26.0], [93.8, 23.5], [93.0, 21.0], [94.0, 18.5]], h: 0.4, w: 0.6, sharp: true }, // the Arakan
    { pts: [[98.7, 19.5], [99.0, 16.5], [98.8, 13.0], [99.2, 10.5]], h: 0.3, w: 0.5, sharp: true }, // Tenasserim
    { pts: [[102.5, 21.5], [104.5, 19.5], [106.5, 17.0], [108.0, 14.5]], h: 0.42, w: 0.6, sharp: true }, // Annamite
    { pts: [[101.5, 6.0], [101.6, 3.5]], h: 0.3, w: 0.35, sharp: false }, // Malaya
    { pts: [[103.0, 32.5], [106.0, 33.8], [109.0, 33.8], [111.5, 33.6]], h: 0.55, w: 0.7, sharp: true }, // Qinling
    { pts: [[100.0, 36.5], [103.0, 37.5]], h: 0.9, w: 1.0, sharp: true }, // Qilian
    { pts: [[110.5, 26.0], [114.0, 25.3], [116.5, 25.8]], h: 0.28, w: 0.6, sharp: false }, // Nanling
    { pts: [[113.8, 36.5], [114.2, 39.5], [115.5, 40.5]], h: 0.38, w: 0.45, sharp: true }, // Taihang
    { pts: [[122.5, 49.5], [120.5, 46.5], [118.5, 43.5]], h: 0.4, w: 0.7, sharp: false }, // the Greater Khingan
    { pts: [[127.5, 41.8], [128.4, 40.0], [128.0, 37.5], [127.8, 36.0]], h: 0.38, w: 0.45, sharp: true }, // Korea
    { pts: [[131.5, 34.0], [134.0, 35.0], [136.5, 35.6], [138.0, 36.0], [139.0, 37.5], [140.3, 39.5], [140.8, 41.0]], h: 0.42, w: 0.4, sharp: true }, // Japan
    { pts: [[138.73, 35.36], [138.75, 35.37]], h: 0.6, w: 0.25, sharp: false }, // Fuji
    { pts: [[120.9, 22.3], [121.3, 24.3]], h: 0.5, w: 0.3, sharp: true }, // Formosa
    { pts: [[137.0, -3.8], [140.0, -4.5], [143.5, -5.4], [146.0, -6.3], [148.0, -8.5]], h: 0.85, w: 0.55, sharp: true }, // New Guinea
    { pts: [[96.5, 3.5], [100.5, -0.5], [103.0, -3.5], [104.5, -5.2]], h: 0.5, w: 0.4, sharp: true }, // Barisan
    { pts: [[115.8, 4.8], [114.5, 2.0], [113.5, 0.5]], h: 0.42, w: 0.6, sharp: true }, // Borneo
    { pts: [[106.5, -7.2], [110.5, -7.4], [113.0, -7.8]], h: 0.3, w: 0.3, sharp: false }, // Java's volcanoes
    { pts: [[120.8, 17.5], [121.2, 15.5]], h: 0.38, w: 0.3, sharp: true }, { pts: [[124.5, 7.5], [125.5, 8.5]], h: 0.3, w: 0.35, sharp: false }, // Luzon, Mindanao
    { pts: [[145.5, -16.0], [147.5, -21.0], [150.5, -27.0], [151.0, -31.0], [149.5, -34.5], [147.0, -37.0], [144.0, -37.3]], h: 0.3, w: 0.8, sharp: false }, // the Great Dividing Range
    { pts: [[117.5, -22.8], [119.5, -23.0]], h: 0.14, w: 0.5, sharp: false }, { pts: [[132.0, -23.6], [135.0, -23.7]], h: 0.14, w: 0.45, sharp: false }, // Hamersley, MacDonnell
    { pts: [[168.0, -44.8], [170.0, -43.6], [172.5, -42.0]], h: 0.7, w: 0.45, sharp: true }, { pts: [[175.6, -39.3], [176.2, -40.0]], h: 0.4, w: 0.35, sharp: false }, // NZ Alps, Ruapehu
    { pts: [[204.5, 19.5], [204.6, 19.8]], h: 0.4, w: 0.35, sharp: false }, // Mauna Kea
    { pts: [[211.0, 61.3], [214.0, 61.6], [217.0, 60.8], [221.0, 59.8]], h: 0.7, w: 0.7, sharp: true }, { pts: [[199.0, 57.0], [205.0, 59.8]], h: 0.4, w: 0.45, sharp: true }, // Alaska
    { pts: [[226.0, 56.5], [230.0, 53.5], [234.0, 50.0], [238.4, 47.5], [238.2, 45.0], [237.9, 42.5]], h: 0.6, w: 0.65, sharp: true }, // Coast Mountains, Cascades
    { pts: [[239.2, 40.0], [240.6, 37.5], [241, 36.0]], h: 0.7, w: 0.5, sharp: true }, // Sierra Nevada
    { pts: [[154.0, 58.5], [158.5, 54.5]], h: 0.6, w: 0.5, sharp: true }, { pts: [[135.5, 48.0], [138.5, 45.5]], h: 0.35, w: 0.5, sharp: false } // Kamchatka, Sikhote-Alin
  ];

  // ---------- the territories ----------
  const T = (name, owner, value, region, extra) => Object.assign({ name, owner, value, region }, extra);
  const territories = [
    T('Japan', 'jp', 8, 'jpn', { seeds: [[138.0, 36.5], [130.8, 32.6], [133.5, 33.7], [142.8, 43.5]], city: [139.7, 35.68], vc: 'Tokyo', cap: true, fac: true }),
    T('Korea', 'jp', 2, 'jpn', { seeds: [[127.4, 37.0]], city: [127.0, 37.55], town: 'Seoul' }),
    T('Manchuria', 'jp', 3, 'jpn', { seeds: [[126.0, 45.0]], city: [123.43, 41.8], vc: 'Mukden', fac: true }),
    T('North China', 'jp', 2, 'jpn', { seeds: [[114.5, 37.5]], city: [116.4, 39.9], town: 'Peiping' }),
    T('Kiangsu', 'jp', 2, 'jpn', { seeds: [[118.8, 31.6]], city: [121.47, 31.23], vc: 'Shanghai' }),
    T('Kwangtung', 'jp', 2, 'jpn', { seeds: [[113.4, 23.2], [109.8, 19.2]], city: [113.26, 23.13], town: 'Canton' }),
    T('Formosa', 'jp', 1, 'jpn', { seeds: [[120.9, 23.7]], city: [121.5, 25.03], town: 'Taihoku' }),
    T('Okinawa', 'jp', 1, 'jpn', { seeds: [[127.8, 26.4]], city: [127.68, 26.21], island: true }),
    T('Marianas', 'jp', 0, 'jpn', { seeds: [[145.75, 15.2]], island: true, town: 'Saipan' }),
    T('Caroline Islands', 'jp', 0, 'jpn', { seeds: [[151.8, 7.4], [134.5, 7.5], [158.2, 6.9]], island: true, town: 'Truk' }),
    T('Marshall Islands', 'jp', 0, 'jpn', { seeds: [[167.7, 9.0], [171.2, 7.1]], island: true, town: 'Kwajalein' }),
    T('Indochina', 'jp', 2, 'jpn', { seeds: [[106.2, 15.5]], city: [105.85, 21.03], town: 'Hanoi' }),
    T('Siam', 'jp', 1, 'siam', { seeds: [[101.5, 15.5]], city: [100.5, 13.75], town: 'Bangkok' }),
    // the United States
    T('Western United States', 'us', 10, 'usa', { seeds: [[239.0, 42.0]], city: [237.6, 37.78], vc: 'San Francisco', cap: true, fac: true }),
    T('Alaska', 'us', 1, 'usa', { seeds: [[212.0, 61.0], [193.5, 53.9], [187.0, 52.0], [178.0, 51.8]], city: [210.1, 61.2], town: 'Anchorage' }),
    T('Hawaiian Islands', 'us', 1, 'usa', { seeds: [[204.5, 19.6], [203.7, 20.85], [202.0, 21.45], [200.5, 22.05]], city: [202.1, 21.35], vc: 'Honolulu', island: true }),
    T('Midway', 'us', 0, 'usa', { seeds: [[182.6, 28.2]], island: true }),
    T('Wake Island', 'us', 0, 'usa', { seeds: [[166.6, 19.3]], island: true }),
    T('Guam', 'us', 0, 'usa', { seeds: [[144.8, 13.45]], island: true }),
    T('Philippines', 'us', 2, 'usa', { seeds: [[121.2, 16.5], [123.8, 11.0], [124.8, 7.6]], city: [120.98, 14.6], vc: 'Manila' }),
    // China (a land power: infantry and artillery only, never leaves China, no factories)
    T('Szechwan', 'cn', 2, 'chn', { seeds: [[104.0, 30.0]], city: [106.55, 29.56], vc: 'Chungking', cap: true, china: true }),
    T('Yunnan', 'cn', 1, 'chn', { seeds: [[101.5, 25.2]], city: [102.71, 25.04], town: 'Kunming', china: true }),
    T('Hunan', 'cn', 2, 'chn', { seeds: [[112.0, 27.0]], city: [112.94, 28.23], town: 'Changsha', china: true }),
    T('Shensi', 'cn', 1, 'chn', { seeds: [[106.5, 36.0]], city: [108.94, 34.34], town: 'Sian', china: true }),
    T('Kwangsi', 'cn', 1, 'chn', { seeds: [[108.5, 24.0]], city: [110.29, 25.27], town: 'Kweilin', china: true }),
    T('Fukien', 'cn', 1, 'chn', { seeds: [[117.5, 26.0]], city: [119.3, 26.08], town: 'Foochow', china: true }),
    // Britain and the Commonwealth (and the Dutch islands they defend)
    T('India', 'uk', 6, 'uk', { seeds: [[86.0, 24.0]], city: [88.36, 22.57], vc: 'Calcutta', cap: true, fac: true }),
    T('Burma', 'uk', 1, 'uk', { seeds: [[96.5, 21.0]], city: [96.2, 16.85], vc: 'Rangoon' }),
    T('Malaya', 'uk', 2, 'uk', { seeds: [[102.2, 3.8]], city: [103.82, 1.35], vc: 'Singapore' }),
    T('Sumatra', 'uk', 3, 'uk', { seeds: [[101.5, -0.5]], city: [104.75, -2.98], town: 'Palembang', oil: true }),
    T('Java', 'uk', 3, 'uk', { seeds: [[110.0, -7.3]], city: [106.85, -6.2], vc: 'Batavia' }),
    T('Borneo', 'uk', 3, 'uk', { seeds: [[114.5, 0.5]], city: [116.85, -1.25], town: 'Balikpapan', oil: true }),
    T('Celebes', 'uk', 1, 'uk', { seeds: [[120.2, -3.5]], city: [119.4, -5.15], town: 'Makassar' }),
    T('New Guinea', 'uk', 1, 'uk', { seeds: [[143.0, -5.5], [150.8, -5.0]], city: [147.18, -9.45], town: 'Port Moresby' }),
    T('Solomon Islands', 'uk', 0, 'uk', { seeds: [[160.0, -9.6], [155.3, -6.2], [158.2, -8.2]], island: true, town: 'Guadalcanal' }),
    T('Gilbert Islands', 'uk', 0, 'uk', { seeds: [[173.0, 1.4]], island: true, town: 'Tarawa' }),
    T('Northern Australia', 'uk', 1, 'uk', { seeds: [[128.0, -20.0]], city: [130.84, -12.46], town: 'Darwin' }),
    T('Queensland', 'uk', 2, 'uk', { seeds: [[145.0, -22.0]], city: [153.03, -27.47], town: 'Brisbane' }),
    T('New South Wales', 'uk', 3, 'uk', { seeds: [[147.0, -33.0]], city: [151.21, -33.87], vc: 'Sydney', fac: true }),
    T('New Zealand', 'uk', 2, 'uk', { seeds: [[175.5, -38.5], [170.5, -44.0]], city: [174.78, -41.29], town: 'Wellington' })
  ];
  const S = (name, lon, lat, extra) => Object.assign({ name, lon, lat }, extra);
  const seas = [
    S('Bay of Bengal', 88.5, 15.0), S('Andaman Sea', 96.0, 10.0), S('Eastern Indian Ocean', 91.0, -6.0), S('Off Western Australia', 106.0, -25.0), S('Great Australian Bight', 128.0, -39.0),
    S('Gulf of Siam', 101.8, 9.6), S('South China Sea', 113.0, 12.0), S('Java Sea', 112.0, -5.0), S('Celebes Sea', 122.5, 3.5), S('Banda Sea', 126.0, -6.0), S('Timor Sea', 125.5, -12.5),
    S('Arafura Sea', 137.0, -9.5), S('Bismarck Sea', 150.0, -2.5), S('Solomon Sea', 158.0, -8.0), S('Coral Sea', 155.0, -17.0), S('Tasman Sea', 160.0, -36.0), S('Fiji Waters', 177.0, -21.0),
    S('Philippine Sea', 131.0, 15.0), S('East China Sea', 125.5, 29.0), S('Yellow Sea', 123.0, 36.0), S('Sea of Japan', 135.0, 40.0), S('Off Tokyo', 144.0, 34.0), S('Sea of Okhotsk', 150.0, 54.0),
    S('Kuril Waters', 160.0, 46.0), S('Aleutian Waters', 182.0, 49.0), S('Gulf of Alaska', 212.0, 55.0), S('Bonin Waters', 142.0, 26.0), S('Marianas Waters', 149.0, 17.0), S('Caroline Waters', 151.0, 4.5),
    S('Marshall Waters', 169.0, 9.5), S('Wake Waters', 168.0, 21.0), S('Midway Waters', 182.0, 32.0), S('Hawaiian Waters', 202.5, 19.5), S('Line Islands', 200.0, 4.0), S('Gilbert Waters', 175.0, 0.0),
    S('Samoa Waters', 190.0, -14.0), S('South Pacific', 205.0, -32.0), S('Eastern Pacific', 222.0, 26.0), S('Off California', 232.0, 36.0), S('Off Oregon', 229.0, 46.0)
  ];

  TH.add({
    id: 'pacific', name: 'Pacific 1941', short: 'Pacific', year: 1941,
    blurb: 'Japan against the United States, Britain and China, from Calcutta to San Francisco. Islands, carriers, transports and landings, with a land war in China.',
    bounds: [84, 238.5, -47.5, 61.5], refLat: 12, cell: 0.36, base: 'water', land: LAND, lakes: [], waterOff: [],
    regions, territories, seas,
    links: [['Malaya', 'Sumatra'], ['Japan', 'Korea'], ['Java', 'Sumatra'], ['Malaya', 'South China Sea'], ['Malaya', 'Java Sea'], ['Formosa', 'South China Sea'], ['Formosa', 'Philippine Sea']],
    cuts: [],
    rivers: RIVERS, ranges: RANGES, climate: 'pacific',
    labels: [['PACIFIC OCEAN', 200, 12], ['INDIAN OCEAN', 98, -18], ['A U S T R A L I A', 133, -26], ['S I B E R I A', 118, 57], ['M O N G O L I A', 104, 45], ['C A N A D A', 230, 58], ['T I B E T', 89, 33]],
    powers: [
      { key: 'jp', name: 'Japan', short: 'Japan', team: 'axis', hex: '#d98b2b', light: '#ffd08a', ink: '#2a1400', emblem: 'sun', money: 6, navy: true, tptWant: 4 },
      { key: 'us', name: 'United States', short: 'USA', team: 'allies', hex: '#4d8a3e', light: '#b6e3a6', ink: '#0c1d08', emblem: 'star', money: 12, navy: true, capWin: false, tptWant: 3 },
      { key: 'cn', name: 'China', short: 'China', team: 'allies', hex: '#8a6bc9', light: '#d6c6ff', ink: '#170d2b', emblem: 'sun', money: 0, buys: ['inf', 'art'], noFactory: true, stay: 'china', capWin: false },
      { key: 'uk', name: 'British Commonwealth', short: 'Britain', team: 'allies', hex: '#b5895a', light: '#f0d2ac', ink: '#26170a', emblem: 'roundel', money: 8, navy: true, capWin: false, tptWant: 2 }
    ],
    order: ['jp', 'us', 'cn', 'uk'],
    seats: { 2: [['jp'], ['us', 'cn', 'uk']], 3: [['jp'], ['us', 'cn'], ['uk']] },
    sides: [{ team: 'axis', name: 'Japan', blurb: 'Seize the islands and the oil before America\'s factories wake up.' }, { team: 'allies', name: 'The Allies', blurb: 'The United States, Britain and China: hold on, then strike back across the ocean.' }],
    // simul: in simultaneous rounds the Axis needs this many cities fewer (see eastern.js and README "Balance"); 0 since
    // Andy's border-clash rule (Dec 8, 16:13): -1 then gave Japan 77% in 100 all-bot wars, 0 gives 60%
    victory: { shortRounds: 8, axisShort: 5, axisFinish: 7, alliesFinish: null, finishCap: 24, capAxis: 3, simul: 0 },
    setup: {
      'Japan': 'inf4 art1 tank1 ftr2 bmb1 aa1', 'Korea': 'inf2', 'Manchuria': 'inf4 art1 tank1 ftr1', 'North China': 'inf4 art1', 'Kiangsu': 'inf4 art1 tank1 ftr1', 'Kwangtung': 'inf3 art1',
      'Formosa': 'inf1 ftr1', 'Okinawa': 'inf1', 'Marianas': 'inf1', 'Caroline Islands': 'inf2', 'Marshall Islands': 'inf1', 'Indochina': 'inf3 art1 ftr1', 'Siam': 'inf1',
      'Western United States': 'inf3 art1 tank1 ftr1 bmb1 aa1', 'Alaska': 'inf1', 'Hawaiian Islands': 'inf2 ftr1 aa1', 'Midway': 'inf1', 'Wake Island': 'inf1', 'Guam': 'inf1', 'Philippines': 'inf3 art1 ftr1',
      'Szechwan': 'inf4', 'Yunnan': 'inf2', 'Hunan': 'inf5', 'Shensi': 'inf4', 'Kwangsi': 'inf2', 'Fukien': 'inf2',
      'India': 'inf5 art1 ftr1 aa1', 'Burma': 'inf1', 'Malaya': 'inf3', 'Borneo': 'inf1', 'Sumatra': 'inf1', 'Java': 'inf2', 'Celebes': 'inf1', 'New Guinea': 'inf1', 'Queensland': 'inf1',
      'New South Wales': 'inf2 ftr1', 'Northern Australia': 'inf1', 'New Zealand': 'inf1'
    },
    fleets: [['Off Tokyo', 'jp', 'bb1 cv1 ftr2 dd1 tpt1'], ['East China Sea', 'jp', 'cru1 dd1 tpt1'], ['Caroline Waters', 'jp', 'cv1 ftr2 cru1 dd1 sub1'], ['South China Sea', 'jp', 'bb1 dd1 tpt2'],
      ['Marshall Waters', 'jp', 'sub1'], ['Hawaiian Waters', 'us', 'cv1 ftr2 cru1 dd1 sub1'], ['Off California', 'us', 'bb1 dd1 tpt1'], ['Celebes Sea', 'us', 'cru1 sub2'],
      ['Bay of Bengal', 'uk', 'bb1 cru1 dd1 tpt1'], ['Java Sea', 'uk', 'cru1 dd1 sub1'], ['Tasman Sea', 'uk', 'cru1 tpt1']],
    // ---------- Signals, event cards and weather (data the engine reads; a World theater can reuse the same shape) ----------
    // History-flavoured head starts: US cryptanalysts already read Japan's diplomatic cipher (Magic) and were breaking
    // into the naval code JN-25; Britain's Far East Combined Bureau worked on it too; Japan starts blind.
    signals: {
      start: { jp: 0, us: 3, cn: 0, uk: 1 },
      sectors: [{ name: 'China', at: [110, 30] }, { name: 'Manchuria and Korea', at: [126, 42] }, { name: 'the Home Islands', at: [138, 35] }, { name: 'South-East Asia', at: [102, 12] },
        { name: 'the Indies', at: [112, -3] }, { name: 'the Philippines', at: [123, 13] }, { name: 'the South Pacific', at: [155, -10] }, { name: 'Australia', at: [138, -28] },
        { name: 'the Central Pacific', at: [168, 14] }, { name: 'Hawaii', at: [202, 21] }, { name: 'the North Pacific', at: [185, 52] }, { name: 'the West Coast', at: [234, 40] }, { name: 'India and Burma', at: [90, 20] }]
    },
    // weather: typhoons and the monsoon over the seas; round 1 is the winter of 1941
    weather: {
      seasons: ['winter', 'spring', 'summer', 'autumn'], start: 0,
      regions: {
        'the Philippine Sea': ['Philippine Sea', 'Bonin Waters', 'Marianas Waters'],
        'the South China Sea': ['South China Sea', 'Gulf of Siam', 'Celebes Sea'],
        'the Coral Sea': ['Coral Sea', 'Solomon Sea', 'Bismarck Sea'],
        'the Bay of Bengal': ['Bay of Bengal', 'Andaman Sea', 'Burma'],
        'the North Pacific': ['Aleutian Waters', 'Gulf of Alaska', 'Kuril Waters', 'Sea of Okhotsk'],
        'the Central Pacific': ['Midway Waters', 'Wake Waters', 'Marshall Waters'],
        'the East China Sea': ['East China Sea', 'Yellow Sea', 'Sea of Japan'],
        'the Indies': ['Java Sea', 'Banda Sea', 'Timor Sea']
      },
      cards: [
        { id: 'clear-w', name: 'Clear skies', seasons: ['winter', 'spring'], w: 3 }, { id: 'clear-s', name: 'Fair weather', seasons: ['summer', 'autumn'], w: 2 },
        { id: 'gales-north', name: 'North Pacific gales', kind: 'storm', region: 'the North Pacific', seasons: ['winter'], w: 2 },
        { id: 'monsoon-ecs', name: 'Winter monsoon', kind: 'storm', region: 'the East China Sea', seasons: ['winter'], w: 1 },
        { id: 'squalls-coral', name: 'Squalls', kind: 'storm', region: 'the Coral Sea', seasons: ['spring'], w: 1 },
        { id: 'fog-north', name: 'Aleutian fog', kind: 'rain', region: 'the North Pacific', seasons: ['spring', 'summer'], w: 1 },
        { id: 'typhoon-phil', name: 'Typhoon', kind: 'storm', region: 'the Philippine Sea', seasons: ['summer', 'autumn'], w: 2 },
        { id: 'monsoon-bengal', name: 'Monsoon', kind: 'rain', region: 'the Bay of Bengal', seasons: ['summer'], w: 2 },
        { id: 'typhoon-scs', name: 'Typhoon', kind: 'storm', region: 'the South China Sea', seasons: ['summer', 'autumn'], w: 1 },
        { id: 'typhoon-ecs', name: 'Typhoon', kind: 'storm', region: 'the East China Sea', seasons: ['autumn'], w: 1 },
        { id: 'rains-indies', name: 'Monsoon rains', kind: 'rain', region: 'the Indies', seasons: ['autumn', 'winter'], w: 1 }
      ]
    },
    // event cards: deck 1 favours the Axis (6 to 3), deck 2 is even (4 to 4), deck 3 favours the Allies (3 to 6).
    // A war to the finish runs longer here: rounds 1-5, 6-10, 11+.
    events: {
      eras: [5, 10],
      decks: [{ name: '1941-42: the Japanese onslaught' }, { name: '1942-43: Midway and Guadalcanal' }, { name: '1944-45: island hopping' }],
      cards: [
        { id: 'pearl', deck: 1, side: 'axis', pw: 'jp', name: 'Pearl Harbor surprise', text: 'This round Japanese fighters and bombers attack at +1.', note: '7 December 1941: 353 Japanese planes from six carriers struck the US fleet at Pearl Harbor; eight battleships were hit.', fx: [{ type: 'mod', kind: 'unit', pw: 'jp', k: ['ftr', 'bmb'], att: 1 }] },
        { id: 'zero', deck: 1, side: 'axis', pw: 'jp', name: 'The Zero', text: 'This round Japanese fighters attack at +1.', note: 'In 1941-42 the long-ranged, nimble A6M Zero outclassed almost every Allied fighter it met.', fx: [{ type: 'mod', kind: 'unit', pw: 'jp', k: ['ftr'], att: 1 }] },
        { id: 'longlance', deck: 1, side: 'axis', pw: 'jp', name: 'Long Lance torpedoes', text: 'This round Japanese destroyers and cruisers attack at +1.', note: 'The Type 93 torpedo ran farther and hit harder than any Allied torpedo; at Savo Island it sank four Allied cruisers in one night.', fx: [{ type: 'mod', kind: 'unit', pw: 'jp', k: ['dd', 'cru'], att: 1 }] },
        { id: 'forcez', deck: 1, side: 'axis', pw: 'jp', name: 'Force Z sunk', text: 'Britain loses a cruiser.', note: '10 December 1941: the battleship Prince of Wales and the battlecruiser Repulse were sunk off Malaya by Japanese bombers; capital ships without air cover were finished.', fx: [{ type: 'kill', pw: 'uk', u: 'cru1' }] },
        { id: 'malaya', deck: 1, side: 'axis', pw: 'jp', name: 'The Malayan blitz', text: 'Britain loses 1 infantry in Malaya, if it is there.', note: 'Yamashita\'s men, many on bicycles, drove down the Malay peninsula; on 15 February 1942 some 80,000 troops surrendered at Singapore.', fx: [{ type: 'kill', pw: 'uk', at: 'Malaya', u: 'inf1' }] },
        { id: 'oilboom', deck: 1, side: 'axis', pw: 'jp', name: 'The southern resources', text: 'Japan gains 3.', note: 'The oil, rubber and tin of the south were what Japan went to war for; Palembang and Balikpapan were taken almost intact.', fx: [{ type: 'money', pw: 'jp', n: 3 }] },
        { id: 'doolittle', deck: 1, side: 'allies', pw: 'us', keep: true, name: 'The Doolittle Raid', text: 'Keep this card. The United States plays it at the start of one of its turns: Japan loses 6.', note: 'April 1942: sixteen B-25 bombers flew off the carrier Hornet and bombed Tokyo; Japan pulled fighters home and pushed on to Midway.', fx: [{ type: 'money', pw: 'jp', n: -6 }] },
        { id: 'flyingtigers', deck: 1, side: 'allies', pw: 'cn', name: 'The Flying Tigers', text: 'China gets a fighter in Yunnan (or its capital) and gains 3.', note: 'The American Volunteer Group flew P-40s with shark-mouth noses for China, defending Kunming and the Burma Road.', fx: [{ type: 'units', pw: 'cn', at: ['Yunnan', 'Szechwan'], u: 'ftr1' }, { type: 'money', pw: 'cn', n: 3 }] },
        { id: 'magic', deck: 1, side: 'allies', pw: 'us', name: 'Magic', text: 'The US codebreakers gain a level (without Signals: the United States gains 5).', note: 'US cryptanalysts read Japan\'s diplomatic cipher, Purple, from 1940; the decrypts were called Magic.', fx: [{ type: 'level', pw: 'us', n: 1, need: 'signals', alt: { type: 'money', pw: 'us', n: 5 } }] },
        { id: 'express', deck: 2, side: 'axis', pw: 'jp', name: 'The Tokyo Express', text: 'Japan lands 2 infantry in the Solomon Islands (or New Guinea, or the Caroline Islands), if it holds one.', note: 'Night after night Japanese destroyers ran troops down "the Slot" to Guadalcanal.', fx: [{ type: 'units', pw: 'jp', at: ['Solomon Islands', 'New Guinea', 'Caroline Islands'], u: 'inf2' }] },
        { id: 'burmacut', deck: 2, side: 'axis', pw: 'jp', name: 'The Burma Road cut', text: 'China loses 3.', note: 'In 1942 Japan took Burma and closed the road; supplies reached China only by air, over "the Hump".', fx: [{ type: 'money', pw: 'cn', n: -3 }] },
        { id: 'nightfight', deck: 2, side: 'axis', pw: 'jp', name: 'Night fighting', text: 'This round Japanese destroyers, cruisers and battleships attack at +1.', note: 'Trained hard for night battles, the Japanese navy won fight after fight in the dark waters off Guadalcanal.', fx: [{ type: 'mod', kind: 'unit', pw: 'jp', k: ['dd', 'cru', 'bb'], att: 1 }] },
        { id: 'santacruz', deck: 2, side: 'axis', pw: 'jp', name: 'Santa Cruz', text: 'The United States loses a carrier, if it has one.', note: 'October 1942: the Hornet was sunk at the Battle of the Santa Cruz Islands, leaving one US carrier fit for action in the Pacific.', fx: [{ type: 'kill', pw: 'us', u: 'cv1' }] },
        { id: 'midway', deck: 2, side: 'allies', pw: 'us', name: 'Midway', text: 'Japan loses a carrier, if it has one.', note: '4 June 1942: forewarned by codebreakers, US dive-bombers sank four Japanese carriers in a single day.', fx: [{ type: 'kill', pw: 'jp', u: 'cv1' }] },
        { id: 'coralsea', deck: 2, side: 'allies', pw: 'us', name: 'The Coral Sea', text: 'This round US carriers and fighters defend at +1.', note: 'May 1942: the first battle fought between carriers out of sight of each other turned back the invasion of Port Moresby.', fx: [{ type: 'mod', kind: 'unit', pw: 'us', k: ['cv', 'ftr'], def: 1 }] },
        { id: 'guadalcanal', deck: 2, side: 'allies', pw: 'us', name: 'Guadalcanal', text: 'This round US units attack at +1 in the first round of every battle.', note: 'August 1942: the Marines landed on Guadalcanal, the first Allied offensive in the Pacific.', fx: [{ type: 'mod', kind: 'att', pw: 'us', n: 1 }] },
        { id: 'hump', deck: 2, side: 'allies', pw: 'cn', name: 'Over the Hump', text: 'China gains 4.', note: 'Transport planes flew supplies from India to China over the Himalaya, the most dangerous air route of the war.', fx: [{ type: 'money', pw: 'cn', n: 4 }] },
        { id: 'kamikaze', deck: 3, side: 'axis', pw: 'jp', name: 'Kamikaze', text: 'This round Japanese fighters and bombers attack at +1.', note: 'From October 1944 special attack pilots dived their planes into Allied ships; off Okinawa they sank or damaged hundreds.', fx: [{ type: 'mod', kind: 'unit', pw: 'jp', k: ['ftr', 'bmb'], att: 1 }] },
        { id: 'ichigo', deck: 3, side: 'axis', pw: 'jp', name: 'Ichi-Go', text: 'This round Japanese units attack at +1 in the first round of every battle.', note: '1944: the largest Japanese offensive of the war overran Hunan and Kwangsi and the US airfields in China.', fx: [{ type: 'mod', kind: 'att', pw: 'jp', n: 1 }] },
        { id: 'fortress', deck: 3, side: 'axis', pw: 'jp', name: 'Fortress islands', text: 'This round Japanese units defend at +1 in the first round of battles.', note: 'On Peleliu and Iwo Jima the defenders fought from tunnels and caves instead of on the beaches.', fx: [{ type: 'mod', kind: 'def', pw: 'jp', n: 1 }] },
        { id: 'hopping', deck: 3, side: 'allies', pw: 'us', name: 'Island hopping', text: 'This round US units attack at +1 in the first round of every battle.', note: 'The Allies took the islands they needed for airfields and bypassed the strongholds, like Rabaul and Truk, leaving them to wither.', fx: [{ type: 'mod', kind: 'att', pw: 'us', n: 1 }] },
        { id: 'silentservice', deck: 3, side: 'allies', pw: 'us', name: 'The silent service', text: 'Japan loses 7.', note: 'US submarines sank more than half of Japan\'s merchant fleet, starving its factories of oil and ore.', fx: [{ type: 'money', pw: 'jp', n: -7 }] },
        { id: 'b29', deck: 3, side: 'allies', pw: 'us', name: 'B-29 raids', text: 'Japan loses 6.', note: 'From the Marianas, B-29 Superfortresses burned Japan\'s cities; the Tokyo raid of 9-10 March 1945 was the deadliest air raid in history.', fx: [{ type: 'money', pw: 'jp', n: -6 }] },
        { id: 'ledo', deck: 3, side: 'allies', pw: 'cn', name: 'The road reopened', text: 'China gains 3 and gets 2 infantry in Yunnan.', note: 'January 1945: the first convoy came through on the new Ledo Road from India.', fx: [{ type: 'money', pw: 'cn', n: 3 }, { type: 'units', pw: 'cn', at: ['Yunnan', 'Szechwan'], u: 'inf2' }] },
        { id: 'liberty', deck: 3, side: 'allies', pw: 'us', name: 'Liberty ships', text: 'The United States gains 8.', note: 'American yards launched a cargo ship every few days; by 1945 there were more than 2,700 Liberty ships.', fx: [{ type: 'money', pw: 'us', n: 8 }] },
        { id: 'slim', deck: 3, side: 'allies', pw: 'uk', keep: true, name: 'The Forgotten Army', text: 'Keep this card. Britain plays it at the start of one of its turns: 2 infantry and 1 artillery join the army in India.', note: 'Slim\'s Fourteenth Army held Imphal and Kohima in 1944 and then drove the Japanese out of Burma.', fx: [{ type: 'units', pw: 'uk', at: ['India', 'Burma'], u: 'inf2 art1' }] }
      ]
    },
    extras: [
      { id: 'arsenal', name: 'Arsenal of democracy', opt: null, pw: 'us', text: 'From round 2 the United States gets +2 a round more (up to +12) while it holds the Western United States: American factories switching to war.' },
      { id: 'burma', name: 'The Burma Road', opt: 'aid', pw: 'cn', text: 'China gets +2 a turn while the Allies hold Burma and China holds Yunnan.' },
      { id: 'oil', name: 'Oil of the Indies', opt: 'aid', pw: 'jp', text: 'Japan gets +1 a turn for each of Sumatra, Borneo and Java it holds.' }
    ],
    bonus(E, st, pw) {
      const P = E.POW(st), out = [], key = P[pw].key, own = nm => st.own[E.idOf(st, nm)];
      if (key === 'us' && own('Western United States') === pw && st.round >= 2) out.push(['Arsenal of democracy', Math.min(12, (st.round - 1) * 2)]);
      if (st.opts.aid && key === 'cn' && own('Yunnan') === pw && E.team(st, own('Burma')) === 'allies') out.push(['The Burma Road', 2]);
      if (st.opts.aid && key === 'jp') { const n = ['Sumatra', 'Borneo', 'Java'].filter(nm => own(nm) === pw).length; if (n) out.push(['Oil of the Indies', n]); }
      return out;
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
