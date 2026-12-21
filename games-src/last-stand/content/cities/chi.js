/* Chicago: a lakefront city of towers, rail yards and tunnels under the streets. One data file per city
 * (docs/ADDING-CONTENT.md). water: polygons drawn under the map (the lake). */
(function (root) {
  'use strict';
  const R = root.LSContent, s = (n, name, kind, x, y, o) => Object.assign({ n, name, kind, x, y }, o || {});
  R.addCity({
    id: 'chi', name: 'Chicago', short: 'CHI', order: 2, ground: '#55636a',
    water: [[[91, 0], [100, 0], [100, 100], [95, 100], [97, 70], [94, 40]]],
    blurb: 'A lakefront city of towers, rail yards and tunnels under the streets.',
    districts: ['The Loop', 'North side', 'Lakefront', 'West side', 'South side', 'The yards'],
    spaces: [
      s('1A', 'The Loop towers', 'big', 64, 47, { h: 1 }), s('1B', 'The radio mast', 'relay', 48, 35), s('1C', 'Lower streets', 'under', 57, 63),
      s('2A', 'North side', 'hood', 38, 12), s('2B', 'The ballpark', 'big', 64, 15, { h: 0.5 }), s('2C', 'Lakefront flats', 'hood', 82, 28),
      s('3A', 'The pier', 'big', 84, 52, { h: 0.4 }), s('3B', 'Harbor fort', 'strong', 80, 73),
      s('4A', 'West side', 'hood', 15, 40), s('4B', 'The armory', 'strong', 28, 23),
      s('5A', 'South side', 'hood', 35, 74), s('5B', 'Stockyard fort', 'strong', 16, 88), s('5C', 'Freight tunnels', 'under', 46, 91),
      s('6A', 'The rail yards', 'gate', 13, 62, { gw: 'rail' }), s('6B', 'Expressway ramp', 'gate', 66, 86, { gw: 'hwy' })
    ],
    roads: [['2A', '2B'], ['2A', '4B'], ['2B', '2C'], ['2B', '1B'], ['4B', '1B'], ['4B', '4A'], ['4A', '6A'], ['4A', '1B'], ['1B', '1A'],
      ['2C', '1A'], ['2C', '3A'], ['1A', '3A'], ['1A', '1C'], ['3A', '3B'], ['3B', '6B'], ['1C', '6B'], ['1C', '5A'], ['6A', '5A'],
      ['5A', '5B'], ['5B', '5C'], ['5C', '6B'], ['6A', '5B'], ['1C', '5C', 't'], ['1C', '6A', 't']]
  });
})(typeof window !== 'undefined' ? window : globalThis);
