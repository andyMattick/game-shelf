/* Atlanta: a rail and interstate hub in the hills, ringed by old forts and bunkers. One data file per city
 * (docs/ADDING-CONTENT.md). x, y: 0-100 on the map; h: how tall the space's buildings stand in 3D (0-1). */
(function (root) {
  'use strict';
  const R = root.LSContent, s = (n, name, kind, x, y, o) => Object.assign({ n, name, kind, x, y }, o || {});
  R.addCity({
    id: 'atl', name: 'Atlanta', short: 'ATL', order: 1, ground: '#5d6b4a', water: [],
    blurb: 'A rail and interstate hub in the hills, ringed by old forts and bunkers.',
    districts: ['Downtown', 'North end', 'East side', 'West side', 'Southwest', 'Southeast'],
    spaces: [
      s('1A', 'Downtown towers', 'big', 52, 47, { h: 1 }), s('1B', 'The radio tower', 'relay', 69, 35), s('1C', 'Transit hub', 'under', 45, 63),
      s('2A', 'Midtown', 'hood', 45, 24), s('2B', 'The big mall', 'big', 73, 11, { h: 0.45 }), s('2C', 'North hills', 'hood', 22, 11),
      s('3A', 'East side', 'hood', 87, 52), s('3B', 'The old armory', 'strong', 89, 28),
      s('4A', 'West End', 'hood', 13, 50), s('4B', 'The stadium', 'big', 24, 31, { h: 0.5 }),
      s('5A', 'The old fort', 'strong', 14, 78), s('5B', 'Subway yards', 'under', 36, 88), s('5C', 'The rail yard', 'gate', 28, 65, { gw: 'rail' }),
      s('6A', 'The bunker', 'strong', 69, 86), s('6B', 'Interstate exit', 'gate', 89, 74, { gw: 'hwy' })
    ],
    roads: [['2C', '2A'], ['2A', '2B'], ['2C', '4B'], ['2A', '1A'], ['2A', '1B'], ['2B', '1B'], ['2B', '3B'], ['1B', '3B'], ['1B', '1A'],
      ['1A', '4B'], ['4B', '4A'], ['4A', '5C'], ['5C', '1C'], ['1C', '1A'], ['3B', '3A'], ['3A', '1A'], ['3A', '6B'], ['6B', '6A'], ['6A', '1C'],
      ['5A', '4A'], ['5A', '5B'], ['5B', '5C'], ['5B', '6A'], ['1C', '5B', 't'], ['1C', '2A', 't']]
  });
})(typeof window !== 'undefined' ? window : globalThis);
