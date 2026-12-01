/* Spirit of '76: the ten battles of the campaign. Each field is 13 hexes wide and 9 rows deep (odd rows shift right).
 * Terrain: . open  w woods  h hill  t town  r river (impassable)  f ford  b bridge  s stone wall / fence  R redoubt  m marsh
 * Sides: 0 = Patriots (and the French), 1 = British (and Hessians). home: which edge each side falls back to.
 * Units: [side, type, col, row, extras]; types: line, light, dragoon, cannon; extras: o (officer), nat (coat colour), name.
 * Objectives:
 *   hold:  a hex worth vp to `side` while that side holds it (the last side to stand on it holds it)
 *   reach: a hex worth vp to `side` once, the first time one of its units stands on it (sets key)
 *   exit:  vp to `side` for each unit that leaves by its `edge` row (needs key if given)
 * win: the vp each side needs; time: who wins when the rounds run out ('vp' = more vp, else that side). */
(function (root) {
  'use strict';
  const S = [
    {
      id: 'lexington', name: 'Lexington & Concord', date: 'April 19, 1775',
      brief: 'British regulars march out to burn the rebel stores at Concord. Minutemen gather from every farm. The British must reach Concord, burn the stores, then march back out the way they came.',
      goals: ['British: reach the stores at Concord (2), then march units back out the top edge (1 each).', 'Patriots: break British units (1 each). Hold them off until dark and you win.'],
      map: [
        '..w....h..w..',
        '.www.....ww..',
        '..w..t.t..w..',
        'w....s.s....w',
        'ww.h.....h.ww',
        '.w..s.w.s..w.',
        'rrrrrrfrrrrrr',
        '..w..ttt..w..',
        '.ww..h.h..ww.'],
      home: ['bottom', 'top'], first: 1, rounds: 10, orders: [3, 3], win: [5, 5], time: 0,
      units: [
        [1, 'line', 5, 0, { o: 1 }], [1, 'line', 6, 0], [1, 'line', 7, 0], [1, 'line', 4, 1, { o: 1 }], [1, 'light', 8, 1],
        [0, 'light', 1, 3, { nat: 'mil' }], [0, 'light', 11, 3, { nat: 'mil' }], [0, 'light', 4, 5, { nat: 'mil' }], [0, 'light', 8, 5, { nat: 'mil', o: 1 }],
        [0, 'light', 6, 7, { nat: 'mil' }], [0, 'light', 2, 8, { nat: 'mil' }]],
      obj: [{ type: 'reach', hex: [6, 7], side: 1, vp: 2, key: 'burned', label: 'Concord stores' }, { type: 'exit', side: 1, edge: 0, vp: 1, need: 'burned', label: 'March home' }],
      reserve: [[[3, 8], [9, 8]], [[3, 0], [9, 0]]]
    },
    {
      id: 'bunker', name: 'Bunker Hill', date: 'June 17, 1775',
      brief: 'The rebels have dug a redoubt on Breed\'s Hill overnight. General Howe lands his regulars below and sends them up the slope. "Don\'t fire until you see the whites of their eyes."',
      goals: ['British: take the redoubt (2 for each redoubt hex you hold) and break units (1 each).', 'Patriots: break British units (1 each). Hold the hill until the last round and you win.'],
      map: [
        '....hhhhh....',
        '...hhRRhhh...',
        '..hhhRRhhs...',
        '.s.hhhhh.s...',
        '.s..hhh..s..m',
        '.s.......s.mm',
        '...........m.',
        '.............',
        '.............'],
      home: ['top', 'bottom'], first: 1, rounds: 9, orders: [3, 5], win: [7, 5], time: 0,
      units: [
        [0, 'line', 5, 1, { o: 1 }], [0, 'light', 6, 1, { nat: 'mil' }], [0, 'light', 5, 2, { nat: 'mil' }], [0, 'light', 6, 2, { nat: 'mil' }],
        [0, 'light', 1, 3, { nat: 'mil', o: 1 }], [0, 'light', 1, 4, { nat: 'mil' }], [0, 'cannon', 4, 2],
        [1, 'line', 3, 7, { o: 1 }], [1, 'line', 5, 7], [1, 'line', 7, 7], [1, 'line', 9, 7, { o: 1 }], [1, 'line', 4, 8], [1, 'line', 8, 8],
        [1, 'light', 2, 7], [1, 'cannon', 6, 8], [1, 'cannon', 10, 8]],
      obj: [{ type: 'hold', hex: [5, 1], side: 1, vp: 2, label: 'Redoubt' }, { type: 'hold', hex: [6, 1], side: 1, vp: 2, label: 'Redoubt' }, { type: 'hold', hex: [5, 2], side: 1, vp: 1, label: 'Redoubt' }, { type: 'hold', hex: [6, 2], side: 1, vp: 1, label: 'Redoubt' }],
      hold0: [0], reserve: [[[3, 0], [9, 0]], [[1, 8], [11, 8]]]
    },
    {
      id: 'longisland', name: 'Long Island', date: 'August 27, 1776',
      brief: 'Howe\'s army swings around the American flank on the Heights of Guan. Washington\'s men must get back to the Brooklyn lines before the trap closes.',
      goals: ['Patriots: get units off the bottom edge to Brooklyn (1 each) or break British units (1 each).', 'British: break American units (1 each). Close the trap by the last round and you win.'],
      map: [
        '..w..w..w....',
        '.www.hww.ww..',
        '..hhhhhhhh...',
        '..h.w..w.h...',
        '..........w..',
        '.w..s...s....',
        '..........mm.',
        '.t.t.......mm',
        '..t.......mmm'],
      home: ['bottom', 'top'], first: 1, rounds: 9, orders: [4, 4], win: [5, 7], time: 1,
      units: [
        [0, 'line', 3, 2, { o: 1 }], [0, 'line', 6, 2], [0, 'line', 8, 2, { o: 1 }], [0, 'light', 4, 2, { nat: 'mil' }], [0, 'light', 5, 2, { nat: 'mil' }],
        [0, 'light', 7, 2, { nat: 'mil' }], [0, 'light', 9, 2, { nat: 'mil' }], [0, 'cannon', 6, 3],
        [1, 'line', 3, 0, { o: 1 }], [1, 'line', 6, 0], [1, 'light', 1, 0, { nat: 'jag' }], [1, 'light', 7, 0, { nat: 'jag' }], [1, 'cannon', 4, 0],
        [1, 'line', 10, 0, { o: 1 }], [1, 'line', 12, 1], [1, 'dragoon', 11, 0], [1, 'line', 12, 0]],
      obj: [{ type: 'exit', side: 0, edge: 8, vp: 1, label: 'Brooklyn lines' }],
      reserve: [[[4, 4], [8, 4]], [[0, 1], [12, 2]]]
    },
    {
      id: 'trenton', name: 'Trenton', date: 'December 26, 1776',
      brief: 'Christmas night. Washington has crossed the icy Delaware and falls on the Hessian garrison at dawn. The Hessians are caught napping: on their first turn they get only one order.',
      goals: ['Patriots: hold the three town squares (1 each) and break Hessian units (1 each).', 'Hessians: break American units (1 each). Keep the town until the last round and you win.'],
      map: [
        '..w.......w..',
        '.ww...h...ww.',
        '......h......',
        '..h.......h..',
        '....t.t.t....',
        '...tt.t.tt...',
        '..s..t.t..s..',
        'rrrrrfrrrbrrr',
        '..w.......w..'],
      home: ['top', 'bottom'], first: 0, rounds: 8, orders: [4, 3], win: [6, 5], time: 1, surprise: 1,
      units: [
        [0, 'line', 4, 0, { o: 1 }], [0, 'line', 5, 0], [0, 'line', 7, 0, { o: 1 }], [0, 'line', 8, 0], [0, 'line', 3, 1],
        [0, 'cannon', 6, 1], [0, 'cannon', 6, 2], [0, 'light', 9, 1],
        [1, 'line', 4, 4, { nat: 'hes', o: 1 }], [1, 'line', 6, 4, { nat: 'hes' }], [1, 'line', 8, 4, { nat: 'hes' }], [1, 'line', 6, 5, { nat: 'hes' }],
        [1, 'cannon', 5, 6], [1, 'light', 7, 6, { nat: 'jag' }]],
      obj: [{ type: 'hold', hex: [4, 4], side: 0, vp: 1, label: 'King Street' }, { type: 'hold', hex: [6, 5], side: 0, vp: 1, label: 'Town square' }, { type: 'hold', hex: [8, 4], side: 0, vp: 1, label: 'Queen Street' }],
      hold1: [0, 1, 2], reserve: [[[2, 0], [10, 0]], [[3, 8], [9, 8]]]
    },
    {
      id: 'princeton', name: 'Princeton', date: 'January 3, 1777',
      brief: 'Slipping away from Cornwallis by night, Washington runs into British regiments marching out of Princeton. A sharp fight in a frozen orchard decides the morning.',
      goals: ['Both sides: hold the orchard hill (1 each hex) and the town (1 each), and break enemy units (1 each).', 'Patriots score the town squares; the British score the orchard. Most points at the end wins.'],
      map: [
        '..ttt........',
        '..t.t...w....',
        '.....s.www...',
        '...h..s......',
        '..hhh....h...',
        '...h...w.hh..',
        '........ww...',
        '.rrrrbrrrrr..',
        '....w........'],
      home: ['bottom', 'top'], first: 1, rounds: 10, orders: [4, 3], win: [7, 6], time: 'vp',
      units: [
        [0, 'line', 3, 6, { o: 1 }], [0, 'line', 5, 6], [0, 'line', 7, 5], [0, 'line', 11, 6], [0, 'light', 2, 6, { nat: 'mil' }],
        [0, 'light', 4, 5, { nat: 'mil', o: 1 }], [0, 'light', 10, 4, { nat: 'mil' }], [0, 'cannon', 6, 6],
        [1, 'line', 3, 2, { o: 1 }], [1, 'line', 4, 2], [1, 'line', 7, 1], [1, 'line', 10, 2, { o: 1 }], [1, 'light', 2, 3],
        [1, 'dragoon', 11, 1], [1, 'cannon', 6, 1]],
      obj: [{ type: 'hold', hex: [2, 0], side: 0, vp: 1, label: 'Nassau Hall' }, { type: 'hold', hex: [3, 0], side: 0, vp: 1, label: 'Princeton' },
        { type: 'hold', hex: [3, 4], side: 1, vp: 1, label: 'Orchard' }, { type: 'hold', hex: [2, 4], side: 1, vp: 1, label: 'Orchard' }],
      hold1: [0, 1], reserve: [[[1, 8], [8, 8]], [[0, 0], [12, 0]]]
    },
    {
      id: 'brandywine', name: 'Brandywine', date: 'September 11, 1777',
      brief: 'Howe pins Washington at Chadds Ford and marches his main column far around the flank. The British pour across the creek toward the Birmingham meeting house.',
      goals: ['British: take Birmingham meeting house (3 while held) and break units (1 each).', 'Patriots: break British units (1 each). Hold the hill until dark and you win.'],
      map: [
        '..w....w.....',
        '.....h....w..',
        '..w......w...',
        'rrfrrrbrrrfrr',
        '..s.......s..',
        '.w..hhh..w...',
        '...hhthh.....',
        '..w..h..w....',
        '.............'],
      home: ['bottom', 'top'], first: 1, rounds: 12, orders: [4, 5], win: [8, 5], time: 0,
      units: [
        [0, 'line', 2, 4, { o: 1 }], [0, 'line', 4, 5], [0, 'line', 6, 5], [0, 'line', 10, 4, { o: 1 }], [0, 'line', 5, 6],
        [0, 'light', 3, 6, { nat: 'mil' }], [0, 'light', 7, 6, { nat: 'mil' }], [0, 'cannon', 5, 5], [0, 'cannon', 6, 7],
        [1, 'line', 2, 1, { o: 1 }], [1, 'line', 4, 1], [1, 'line', 6, 2, { o: 1 }], [1, 'line', 8, 1], [1, 'line', 10, 2, { nat: 'hes' }], [1, 'line', 11, 1, { nat: 'hes', o: 1 }],
        [1, 'light', 3, 2, { nat: 'jag' }], [1, 'light', 9, 0, { nat: 'jag' }], [1, 'cannon', 5, 0], [1, 'cannon', 7, 0], [1, 'dragoon', 12, 0]],
      obj: [{ type: 'hold', hex: [5, 6], side: 1, vp: 3, label: 'Meeting house' }],
      hold0: [0], reserve: [[[0, 8], [12, 8]], [[0, 0], [12, 1]]]
    },
    {
      id: 'saratoga', name: 'Saratoga', date: 'September 19, 1777',
      brief: 'Burgoyne\'s army must break through the woods at Freeman\'s Farm to reach Albany. Morgan\'s riflemen wait in the trees, and Gates has fortified Bemis Heights.',
      goals: ['British: get units off the bottom edge toward Albany (1 each) and break units (1 each).', 'Patriots: break British units (1 each). Stop the breakthrough and you win.'],
      map: [
        '..w..h..ww...',
        '.www....www..',
        '....t.t......',
        '.ww.......ww.',
        'www..s.s..www',
        '.w...hhh...w.',
        '.w..sRhRs..w.',
        '..w.......w..',
        '.ww...w...ww.'],
      home: ['bottom', 'top'], first: 1, rounds: 10, orders: [4, 5], win: [7, 6], time: 0,
      units: [
        [0, 'light', 2, 3, { nat: 'rif', o: 1 }], [0, 'light', 10, 3, { nat: 'rif' }], [0, 'light', 1, 4, { nat: 'rif' }],
        [0, 'line', 5, 6, { o: 1 }], [0, 'line', 7, 6], [0, 'line', 6, 5], [0, 'line', 4, 6],
        [0, 'light', 5, 4, { nat: 'mil' }], [0, 'light', 7, 4, { nat: 'mil' }],
        [1, 'line', 4, 2, { o: 1 }], [1, 'line', 6, 2], [1, 'line', 3, 0], [1, 'line', 7, 0, { o: 1 }], [1, 'line', 9, 2, { nat: 'hes' }],
        [1, 'light', 5, 1, { nat: 'jag' }], [1, 'cannon', 4, 0], [1, 'cannon', 5, 0]],
      obj: [{ type: 'exit', side: 1, edge: 8, vp: 1, label: 'Road to Albany' }],
      reserve: [[[3, 8], [9, 8]], [[1, 0], [10, 0]]]
    },
    {
      id: 'monmouth', name: 'Monmouth', date: 'June 28, 1778',
      brief: 'After a winter of drill at Valley Forge, the Continentals meet the King\'s best on even terms in blazing heat. Both sides fight for the hill and the farm.',
      goals: ['Both sides score the hill (1 each hex) and the farm (2) while they hold them, and break enemy units (1 each).', 'Most points at the end wins.'],
      map: [
        '..w.....w....',
        '....m.m......',
        '..s..mm..s...',
        '.....h.......',
        '...hhhh.s....',
        '..s..........',
        '......s..w...',
        '.w...t...ww..',
        '..w..........'],
      home: ['bottom', 'top'], first: 1, rounds: 10, orders: [4, 5], win: [8, 7], time: 'vp',
      units: [
        [0, 'line', 2, 6, { o: 1 }], [0, 'line', 4, 6], [0, 'line', 5, 5], [0, 'line', 8, 6, { o: 1 }], [0, 'line', 10, 5],
        [0, 'line', 7, 7], [0, 'cannon', 3, 7], [0, 'cannon', 6, 7], [0, 'light', 11, 6, { nat: 'mil' }],
        [1, 'line', 2, 1, { o: 1 }], [1, 'line', 4, 2], [1, 'line', 7, 2], [1, 'line', 9, 1, { o: 1 }], [1, 'line', 8, 0],
        [1, 'dragoon', 0, 1], [1, 'dragoon', 12, 1], [1, 'cannon', 6, 0], [1, 'light', 10, 2]],
      obj: [{ type: 'hold', hex: [4, 4], side: 'any', vp: 1, label: 'Comb\'s Hill' }, { type: 'hold', hex: [5, 4], side: 'any', vp: 1, label: 'Comb\'s Hill' }, { type: 'hold', hex: [5, 7], side: 'any', vp: 2, label: 'Farm' }],
      hold0: [2], reserve: [[[0, 8], [12, 8]], [[0, 0], [12, 0]]]
    },
    {
      id: 'cowpens', name: 'Cowpens', date: 'January 17, 1781',
      brief: 'Morgan sets a trap: militia in front fire two volleys and fall back, the Continentals hold the rise, and Washington\'s dragoons wait behind the hill. Tarleton charges straight in.',
      goals: ['British: take the rise (2 for each hex held) and break units (1 each).', 'Patriots: break British units (1 each). Hold the rise until the last round and you win.'],
      map: [
        '...hhhhhh....',
        '..h.hhh.h....',
        '.............',
        '.w.........w.',
        'ww.........ww',
        '.w..w...w..w.',
        '.............',
        '..w.......w..',
        '.............'],
      home: ['top', 'bottom'], first: 1, rounds: 9, orders: [4, 5], win: [8, 6], time: 0,
      units: [
        [0, 'light', 3, 4, { nat: 'mil' }], [0, 'light', 6, 4, { nat: 'mil', o: 1 }], [0, 'light', 9, 4, { nat: 'mil' }],
        [0, 'light', 4, 3, { nat: 'rif' }], [0, 'light', 8, 3, { nat: 'rif' }],
        [0, 'line', 4, 1, { o: 1 }], [0, 'line', 5, 1], [0, 'line', 6, 1], [0, 'dragoon', 8, 0],
        [1, 'line', 3, 7, { o: 1 }], [1, 'line', 5, 7], [1, 'line', 7, 7], [1, 'line', 9, 7], [1, 'light', 6, 8],
        [1, 'dragoon', 1, 7], [1, 'dragoon', 11, 7], [1, 'cannon', 6, 7]],
      obj: [{ type: 'hold', hex: [4, 1], side: 1, vp: 2, label: 'The rise' }, { type: 'hold', hex: [5, 1], side: 1, vp: 2, label: 'The rise' }],
      hold0: [0, 1], reserve: [[[2, 0], [10, 0]], [[1, 8], [11, 8]]]
    },
    {
      id: 'yorktown', name: 'Yorktown', date: 'October 14, 1781',
      brief: 'Washington and Rochambeau have Cornwallis trapped against the York River. Tonight American and French columns storm Redoubts 9 and 10 with bayonets. Take them and the war is won.',
      goals: ['Allies: take Redoubts 9 and 10 (2 each while held), the town (3 while held), and break units (1 each).', 'British: break allied units (1 each). Hold out until the last round and you win.'],
      map: [
        'rrrtttttrrrrr',
        '...ss.R.ss...',
        '..s.......s..',
        '.R.........R.',
        '.............',
        '..m.......m..',
        '.............',
        '.h.........h.',
        '.............'],
      home: ['bottom', 'top'], first: 0, rounds: 10, orders: [6, 4], win: [6, 7], time: 1, weight: 2,
      units: [
        [0, 'line', 2, 5, { o: 1 }], [0, 'line', 3, 6], [0, 'line', 5, 6], [0, 'light', 1, 6],
        [0, 'line', 7, 6, { nat: 'fr' }], [0, 'line', 9, 5, { nat: 'fr', o: 1 }], [0, 'line', 10, 6, { nat: 'fr' }], [0, 'line', 6, 7, { o: 1 }],
        [0, 'cannon', 1, 7], [0, 'cannon', 4, 7], [0, 'cannon', 8, 7], [0, 'cannon', 11, 7],
        [1, 'line', 1, 3], [1, 'line', 11, 3], [1, 'line', 6, 1, { o: 1 }], [1, 'line', 4, 1], [1, 'line', 8, 1, { nat: 'hes' }],
        [1, 'light', 5, 2], [1, 'cannon', 3, 1], [1, 'cannon', 9, 1]],
      obj: [{ type: 'hold', hex: [1, 3], side: 0, vp: 2, label: 'Redoubt 9' }, { type: 'hold', hex: [11, 3], side: 0, vp: 2, label: 'Redoubt 10' }, { type: 'hold', hex: [5, 0], side: 0, vp: 3, label: 'York town' }],
      hold1: [0, 1, 2], reserve: [[[0, 8], [12, 8]], [[3, 0], [7, 0]]]
    }
  ];
  root.SV_SCENARIOS = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
