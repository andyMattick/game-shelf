/* San Antonio: a river walk winding through downtown, the old mission chapel at its heart, and stone missions to the
 * south. One data file per city (docs/ADDING-CONTENT.md). Landmarks are plain descriptions, not the real names. */
(function (root) {
  'use strict';
  const R = root.LSContent, s = (n, name, kind, x, y, o) => Object.assign({ n, name, kind, x, y }, o || {});
  R.addCity({
    id: 'sa', name: 'San Antonio', short: 'SA', order: 5, ground: '#6b6448',
    // the narrow river, winding from the north through downtown and on to the missions
    water: [[[37, 0], [41, 0], [44, 18], [40, 34], [48, 46], [39, 60], [50, 80], [56, 100], [52, 100], [46, 82], [35, 60], [44, 46], [36, 34], [40, 18]]],
    blurb: 'A river walk winding through downtown, the old mission chapel at its heart, and stone missions to the south.',
    districts: ['Downtown', 'East side', 'North side', 'West side', 'Southtown', 'The missions'],
    spaces: [
      s('1A', 'Downtown towers', 'big', 52, 38, { h: 0.8 }), s('1B', 'The old mission chapel', 'strong', 70, 24), s('1C', 'The river walk', 'under', 40, 56),
      s('2A', 'The observation tower', 'relay', 80, 44), s('2B', 'The convention hall', 'big', 70, 64, { h: 0.5 }),
      s('3A', 'North side homes', 'hood', 28, 14), s('3B', 'The old army post', 'strong', 62, 10), s('3C', 'The airport road', 'gate', 90, 14, { gw: 'hwy' }),
      s('4A', 'West side homes', 'hood', 14, 48), s('4B', 'The rail depot', 'gate', 18, 28, { gw: 'rail' }),
      s('5A', 'The old mansions', 'hood', 50, 78), s('5B', 'The stadium dome', 'big', 84, 82, { h: 0.45 }),
      s('6A', 'The stone missions', 'strong', 62, 94), s('6B', 'South side homes', 'hood', 24, 84), s('6C', 'The flood tunnel', 'under', 24, 64)
    ],
    roads: [['3A', '3B'], ['3B', '3C'], ['3A', '4B'], ['3A', '1A'], ['3B', '1B'], ['3C', '2A'], ['1B', '1A'], ['1B', '2A'], ['1A', '1C'],
      ['2A', '2B'], ['2B', '5B'], ['1C', '5A'], ['1C', '4A'], ['4A', '4B'], ['4A', '6B'], ['6B', '6C'], ['6B', '6A'], ['5A', '6A'], ['6A', '5B'],
      ['2B', '5A'], ['6C', '1C', 't'], ['4B', '1C', 't']]
  });
})(typeof window !== 'undefined' ? window : globalThis);
