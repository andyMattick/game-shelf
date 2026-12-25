/* San Francisco: hills over the bay, an island prison, coastal guns and one long bridge out. One data file per city
 * (docs/ADDING-CONTENT.md). A road marked 'f' is a ferry or a bridge (a road like any other). */
(function (root) {
  'use strict';
  const R = root.LSContent, s = (n, name, kind, x, y, o) => Object.assign({ n, name, kind, x, y }, o || {});
  R.addCity({
    id: 'sf', name: 'San Francisco', short: 'SF', order: 3, ground: '#5f6650',
    water: [[[0, 0], [100, 0], [100, 100], [96, 100], [97, 70], [95, 45], [97, 20], [72, 3], [40, 3], [6, 3], [0, 6]]],
    blurb: 'Hills over the bay: an island prison, coastal guns and one long bridge out.',
    districts: ['Downtown', 'North shore', 'The bay side', 'West side', 'The Mission', 'South hills'],
    spaces: [
      s('1A', 'Financial towers', 'big', 72, 39, { h: 1 }), s('1B', 'Hilltop radio tower', 'relay', 42, 45), s('1C', 'Transit tunnel', 'under', 64, 58),
      s('2A', 'North beach', 'hood', 59, 18), s('2B', 'The old fort', 'strong', 24, 16), s('2C', 'The island prison', 'strong', 86, 10),
      s('3A', 'The ballpark', 'big', 86, 60, { h: 0.5 }), s('3B', 'Bay bridge', 'gate', 89, 33, { gw: 'hwy' }),
      s('4A', 'Sunset homes', 'hood', 12, 55), s('4B', 'Coastal battery', 'strong', 10, 32),
      s('5A', 'The Mission', 'hood', 48, 74), s('5B', 'Convention hall', 'big', 70, 79, { h: 0.55 }), s('5C', 'Rail depot', 'gate', 87, 90, { gw: 'rail' }),
      s('6A', 'Hillside homes', 'hood', 24, 82), s('6B', 'Underground garage', 'under', 41, 93)
    ],
    roads: [['2B', '2A'], ['2A', '2C', 'f'], ['2A', '1A'], ['2B', '1B'], ['2B', '4B'], ['4B', '4A'], ['4A', '1B'], ['1B', '1A'], ['1B', '5A'],
      ['1A', '3B'], ['1A', '1C'], ['1A', '3A'], ['3A', '1C'], ['3A', '5B'], ['1C', '5A'], ['5A', '5B'], ['5B', '5C'], ['5A', '6A'],
      ['4A', '6A'], ['6A', '6B'], ['6B', '5C'], ['1C', '6B', 't'], ['1C', '1B', 't']]
  });
})(typeof window !== 'undefined' ? window : globalThis);
