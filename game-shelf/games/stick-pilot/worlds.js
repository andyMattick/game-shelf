/* Stick Pilot's other worlds. World 0 (home) lives in ui.js; these three plug into the same map.
 * strips: five runways each. A strip with deck: true is a ship: you can only stand on it from above, its height moves
 * (amp metres every per seconds), it has a catapult and arresting wires, and deep is how thick it is under the deck.
 * land(x): the ground or sea without the ships, 0 = water (or, in the sky world, the cloud tops you fall through). */
(function (root) {
  'use strict';
  const sm = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
  const isle = (x, c, half, h, edge) => h * sm(1 - (Math.abs(x - c) - half) / (edge || 130));
  const VOLCANO = 7350;
  const ISLES = [[0, 420, 13], [2700, 260, 11], [5500, 330, 20], [9300, 270, 13], [12700, 380, 12]];
  const ship = (n, x, len, e, o) => Object.assign({ n, x, len, e, e0: e, deck: true, deep: e, amp: 1, per: 9 }, o);
  const WORLDS = [
    { n: 'Home country', lv: 1, cost: 0, more: 1, why: 'Hills, one lake, long runways. Where you learned.', ditch: 'put it in the lake', dead: 'That was the lake, Stick Seven.', wet: 'Stick Seven, that is a lake. Can you swim?', swim: 'You can swim, it turns out. The plane cannot.' },
    { n: 'The Coconuts', lv: 2, cost: 100, more: 1.15, sea: true, volcano: VOLCANO,
      why: 'Five small islands and a volcano. Short runways, and every one of them ends at the sea. The volcano throws hot air at you.',
      ditch: 'put it in the sea', dead: 'That was the sea, Stick Seven.', wet: 'Stick Seven, the island is the dry part. Can you swim?', swim: 'You swam ashore. The plane is a reef now.',
      strips: [{ n: 'Coconut Key', x: 0, len: 560, e: 13, m: 20, w: 90 }, { n: 'Crab Cay', x: 2700, len: 380, e: 11, m: 20, w: 90 }, { n: 'Smoky Point', x: 5500, len: 430, e: 20, m: 20, w: 90 }, { n: 'Palm Elbow', x: 9300, len: 390, e: 13, m: 20, w: 90 }, { n: 'Last Island', x: 12700, len: 520, e: 12, m: 20, w: 90 }],
      land(x) {
        let h = 0; for (const [c, w, e] of ISLES) h = Math.max(h, isle(x, c, w, e + 7 * Math.abs(Math.sin(x / 97 + c)), 130));
        const d = (x - VOLCANO) / 430; h = Math.max(h, 215 * Math.exp(-d * d) - 14 - 38 * Math.exp(-(((x - VOLCANO) / 46) ** 2))); return Math.max(0, h);
      } },
    { n: 'The Big Water', lv: 3, cost: 200, more: 1.3, sea: true,
      why: 'Open sea and aircraft carriers. The deck is a third of a runway, and the swell lifts it and drops it as you come in. A catapult throws you off. Wires catch you, if you touch down in the first part of the deck.',
      ditch: 'missed the boat', dead: 'That was the sea, Stick Seven.', wet: 'Stick Seven, the boat was right there. Can you swim?', swim: 'They fished you out with a net. The plane stays down there.',
      strips: [{ n: 'Port Barnacle', x: 0, len: 620, e: 12, m: 20, w: 100 }, ship('The Stubborn', 3000, 270, 20, { amp: 3.6, per: 17 }), ship('The Rusty Duck', 6200, 250, 18, { amp: 4.2, per: 16 }), ship('The Big Lizzie', 9500, 300, 24, { amp: 3.2, per: 21 }), ship('The Sorry', 12800, 240, 17, { amp: 5, per: 17 })],
      land: x => isle(x, 0, 460, 14 + 6 * Math.abs(Math.sin(x / 130)), 140) },
    { n: 'Cloud Country', lv: 4, cost: 300, more: 1.5, sky: true,
      why: 'Carriers that fly. They rise and sink, and there is nothing under them but cloud. You can fly underneath, but not through. More saucers live up here.',
      ditch: 'fell through the clouds', dead: 'Stick Seven went down through the clouds. A long way down.', wet: 'Stick Seven, you fell through the floor. Hold on to something!', swim: 'You fell for a very long time, into the only haystack for miles.',
      strips: [ship('Cloudbase', 0, 420, 130, { deep: 18, amp: 3, per: 30 }), ship('The Lost Balloon', 3000, 300, 170, { deep: 16, amp: 6, per: 28 }), ship('Highstreet', 6200, 340, 215, { deep: 18, amp: 6, per: 34 }), ship('The Slow Whale', 9500, 300, 150, { deep: 20, amp: 7, per: 34 }), ship('Last Rung', 12800, 280, 235, { deep: 14, amp: 5, per: 26 })],
      land: () => 0 }
  ];
  // where a ship's deck is at time t (seconds into the flight): the same on every screen
  const bob = (strips, t) => { for (let i = 0; i < strips.length; i++) { const s = strips[i]; if (s.deck) s.e = s.e0 + s.amp * Math.sin(t * 6.283 / s.per + i * 1.7); } };
  // how fast a deck is going up (metres a second, minus = down)
  const heave = (strips, i, t) => { const s = strips[i]; return s.deck ? s.amp * 6.283 / s.per * Math.cos(t * 6.283 / s.per + i * 1.7) : 0; };
  const api = { WORLDS, bob, heave };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StickWorlds = api;
})(typeof window !== 'undefined' ? window : globalThis);
