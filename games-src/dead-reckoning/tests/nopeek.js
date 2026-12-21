// No-peek test: the test players must decide only from what a person sees. At sampled mornings on the map, the run is
// copied into a fresh sandbox, everything the player can't see is scrambled (the dice to come, what is really inside
// places still in the fog, whether a rumour is true, companions' unrevealed secrets and hidden bites), and the morning
// is drawn again. The bot's choice must not change. node tests/nopeek.js [runs per style=30]
const load = require('./load'); const { STYLES, botPick } = require('./bots');
const N = +process.argv[2] || 30;
const quiet = { render() {}, save() {}, onEnd() {} };
const mkRand = n => { let x = (n * 2654435761) & 0x7fffffff; return () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }; };
const supOf = D => { const s = D.api.supplies(); s.hurt = D.S.hp < 50 || D.S.crew.some(c => c.hp < 40); return s; };
const J = c => JSON.stringify(c && { i: c.i, t: c.t });
const SECRETS = ['kin', 'thief', 'deserter', 'ill', 'bitten', 'liar'];
function scramble(D, salt) {
  const S = D.S, m = S.map;
  S.rng = (S.rng ^ salt) | 0;
  for (const id in m.places) {
    const p = m.places[id];
    if (p.visited || p.leg - m.leg <= m.vision) continue;          // only what the fog hides
    if (p.site) { p.site.cond = ['untouched', 'picked', 'ransacked', 'sealed'][(salt + p.leg) & 3]; p.site.haz = 'survivor'; p.site.mult = 1.8; p.site.risk += 3; }
    p.days = p.days === 2 ? 1 : 2; p.risk = (p.risk || 0) + 2;
  }
  for (const q of m.side || []) if ('truth' in q) q.truth = !q.truth;
  for (const c of S.crew) {
    if (c.secret && !c.secret.known) c.secret.k = SECRETS[(salt + c.id) % SECRETS.length];
    if (!c.bite && salt & 1) c.bite = { left: 3, hidden: true };
  }
}
let probes = 0, peeks = 0, control = 0;
for (const style of Object.keys(STYLES)) {
  for (let r = 0; r < N; r++) {
    const D = load(); D.G.ui = quiet;
    let n = 0, x = 7 + r * 13; const rand = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; };
    D.api.newGame({ seed: 40000 + r, len: 'standard' });
    while (!D.api.isOver() && n < 3000) {
      const sc = D.api.scene();
      if (sc.hub && n % 4 === 0) {
        const save = D.api.save();
        for (const salt of [0, 0x5bd1e995, 0x2545f491]) {
          const E = load(); E.G.ui = quiet; E.api.load(save);
          if (salt) scramble(E, salt);
          E.hub();                                                   // draw the morning again from the (scrambled) run
          const a = J(botPick(style, sc, supOf(D), mkRand(n)));
          const b = J(botPick(style, E.api.scene(), supOf(E), mkRand(n)));
          if (!salt) { if (a !== b) control++; continue; }
          probes++;
          if (a !== b) { peeks++; if (peeks < 4) console.log('peek', style, 'seed', 40000 + r, 'step', n, a, 'vs', b); }
        }
      }
      D.api.apply(botPick(style, sc, supOf(D), rand).i); n++;
    }
  }
}
console.log(`no-peek: ${probes} probes, ${peeks} peeks (redrawn mornings that differ even unscrambled: ${control})`);
process.exit(peeks ? 1 : 0);
