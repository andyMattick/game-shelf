/* Washington D.C.: wide lawns and white monuments between two rivers, rowhouses on the hill, and long bridges out.
 * One data file per city (docs/ADDING-CONTENT.md). Landmarks are plain descriptions, not the real names. */
(function (root) {
  'use strict';
  const R = root.LSContent, s = (n, name, kind, x, y, o) => Object.assign({ n, name, kind, x, y }, o || {});
  R.addCity({
    id: 'dc', name: 'Washington D.C.', short: 'DC', order: 4, ground: '#5a6650',
    // the wide river along the west and south, and the smaller river in the southeast
    water: [[[0, 44], [6, 47], [12, 58], [20, 70], [32, 77], [44, 82], [52, 92], [55, 100], [46, 100], [40, 90], [30, 85], [16, 78], [6, 66], [0, 60]],
      [[56, 100], [61, 93], [72, 85], [100, 72], [100, 79], [78, 91], [67, 100]]],
    blurb: 'White monuments and wide lawns between two rivers, rowhouses on the hill, and long bridges out.',
    districts: ['The Mall', 'Capitol Hill', 'Northwest', 'Rail and beltway', 'Across the small river', 'The waterfront'],
    spaces: [
      s('1A', 'The great domed hall', 'big', 64, 48, { h: 0.75 }), s('1B', 'The stone museums on the lawn', 'strong', 44, 52), s('1C', 'Metro center', 'under', 52, 36),
      s('2A', 'Hill rowhouses', 'hood', 80, 42), s('2B', 'The old navy yard', 'strong', 70, 70),
      s('3A', 'Northwest homes', 'hood', 40, 18), s('3B', 'The radio tower on the heights', 'relay', 20, 10), s('3C', 'The stone cathedral', 'strong', 16, 32),
      s('4A', 'The grand rail station', 'gate', 74, 24, { gw: 'rail' }), s('4B', 'The beltway ramp', 'gate', 94, 54, { gw: 'hwy' }),
      s('5A', 'Homes over the small river', 'hood', 82, 92), s('5B', 'The fort on the bluff', 'strong', 95, 86),
      s('6A', 'The waterfront', 'hood', 48, 68), s('6B', 'The airfield across the river', 'big', 18, 90, { h: 0.3 }), s('6C', 'The river tunnels', 'under', 60, 82)
    ],
    roads: [['3B', '3C'], ['3B', '3A'], ['3C', '3A'], ['3A', '1C'], ['3A', '4A'], ['1C', '1A'], ['1C', '1B'], ['1B', '1A'], ['1A', '2A'], ['2A', '4A'],
      ['4A', '1C'], ['2A', '4B'], ['4B', '2B'], ['2B', '1A'], ['2B', '5A', 'f'], ['5A', '5B'], ['5B', '4B', 'f'], ['1B', '6A'], ['6A', '6C'], ['6C', '2B'],
      ['6A', '6B', 'f'], ['3C', '1B'], ['1C', '6C', 't'], ['1C', '2A', 't']]
  });
})(typeof window !== 'undefined' ? window : globalThis);
