// node tests/sim.js <theater> [games] [offset] [options-json]: all-bot wars. The rules hold after every action, every war ends,
// both sides can win, and bots never peek (every 23rd move the dice to come, the rivals' personalities, the event deck's
// order and, with Signals on, the other side's sealed orders and decoys (or the defender's intercept) are shuffled,
// and the bot's move must not change). The options json is merged over the mixed options, e.g.
// '{"signals":false,"events":false,"weather":false}' for the classic game, or 'off' / 'on' as a shorthand.
const E = require('../engine.js'), Bots = require('../bots.js');
const TH = process.argv[2] || 'eastern', NG = +process.argv[3] || 50, OFF = +process.argv[4] || 0;
const FORCE = process.argv[5] === 'off' ? { signals: false, events: false, weather: false } : process.argv[5] === 'on' ? { signals: true, events: true, weather: true } : JSON.parse(process.argv[5] || 'null');
const { K, KINDS, tot } = E;
let err = 0, peekChecks = 0, peeks = 0, acts = 0, battles = 0, caps = 0;
const wins = { axis: 0, allies: 0 }, byPersona = {}, rounds = [], vcs = [], reasons = {};
const fail = (m, st) => { err++; if (err < 10) console.error('FAIL', m, '| game', st && st.gid, 'round', st && st.round, 'step', st && st.step); };
function shuffleHidden(st, pw, seed) {
  const s = JSON.parse(JSON.stringify(st));
  s.seed = (s.seed ^ 0x5bd1e995 ^ seed) | 0;
  const pers = Object.keys(Bots.PERSONAS);
  s.players.forEach((p, i) => { if (s.ctrl[pw] !== i && p.bot) p.persona = pers[(i + seed) % pers.length]; });
  // the hidden cards and signals: what this power's side must not know
  if (s.ev) s.ev.deck = s.ev.deck.slice().reverse().concat(['ghost-card']);
  if (s.sig) {
    const mine = E.friendly(s, pw, s.turn), N = E.nodes(s);
    if (!mine) { for (const o of s.sig.orders || []) o.to = (o.to + 1 + seed) % N.length; s.sig.decoys = (s.sig.decoys || []).concat([{ from: 0, to: 1, size: 'L', kind: 'arm' }]); }
    else if (s.sig.tel) { s.sig.tel.lvl = 5 - s.sig.tel.lvl; s.sig.tel.attacks = s.sig.tel.attacks.slice().reverse(); }
  }
  return s;
}
const fx = { lvlEnd: [], dev: 0, seals: 0, reacts: {}, decoys: 0, orders: 0, cards: 0, played: 0, wx: 0, wxBlocks: 0, huts: 0, ciphers: 0, pts: 0 };
const t0 = Date.now();
const T = E.TH.byId[TH], seatsN = Object.keys(T.seats).map(Number);
for (let g = OFF; g < OFF + NG; g++) {
  const n = seatsN[g % seatsN.length];
  const options = Object.assign({ length: g % 5 === 3 ? 'finish' : 'short', bombing: g % 4 !== 1, aid: g % 7 !== 2 }, FORCE || {});
  const players = []; for (let i = 0; i < n; i++) players.push({ name: 'Bot' + i, bot: true });
  let st;
  try { st = E.newGame({ theater: TH, seed: g * 7919 + 13, players, options }); } catch (e) { fail('newGame: ' + e.message); continue; }
  let k = 0, seen = 0;
  const units0 = st.u.length;
  try {
    while (st.phase === 'play' && k++ < 60000) {
      const pw = E.actor(st), a = Bots.botAction(st, pw);
      if (!a) throw new Error('no action at ' + st.step + ' for ' + pw);
      if (k % 23 === 5) { peekChecks++; const b = Bots.botAction(shuffleHidden(st, pw, k + g), pw); if (JSON.stringify(a) !== JSON.stringify(b)) { peeks++; fail('bot peeked: ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b), st); } }
      const e = E.check(st, pw, a); if (e) throw new Error('illegal ' + JSON.stringify(a) + ': ' + e + ' (step ' + st.step + ')');
      if (a.t === 'react') fx.reacts[a.kind] = (fx.reacts[a.kind] || 0) + 1; if (a.t === 'order') fx.orders++; if (a.t === 'decoy') fx.decoys++; if (a.t === 'seal' || (a.t === 'next' && st.step === 'orders')) fx.seals++; if (a.t === 'play') fx.played++;
      if (a.t === 'buyAll') { if (a.cart.hut) fx.huts++; if (a.cart.cipher) fx.ciphers++; }
      st = E.apply(st, pw, a); acts++;
      for (const f of st.fxq) if (f.seq > seen) { seen = f.seq; if (f.kind === 'battle') battles++; if (f.kind === 'capture') caps++; if (f.kind === 'leak') fx.dev++; if (f.kind === 'card' && f.played == null) fx.cards++; if (f.kind === 'weather' && f.region) fx.wx++; if (f.kind === 'signal') fx.pts += f.n || 0; }
      // Signals, cards and weather hold together
      if (st.sig) {
        if (st.sig.lvl.some(l => !(l >= 0 && l <= E.MAX_LVL) || l % 1) || st.sig.pts.some(p => !(p >= 0) || p % 1)) throw new Error('bad codebreaking levels ' + st.sig.lvl + ' / ' + st.sig.pts);
        if (st.step === 'react' && !(st.sig.reactor >= 0 && st.sig.tel && E.isEnemy(st, st.sig.reactor, st.turn))) throw new Error('a reaction without a defender or a telegram');
        if (st.sig.react && st.sig.react.rf.length > 2) throw new Error('more than 2 reinforcements');
        if (st.step === 'combat' && st.sig.orders && !st.sig.sealed) throw new Error('combat with unsealed orders');
        for (const tm of ['axis', 'allies']) { const h = st.sig.hut[tm]; if (h != null && E.team(st, st.own[h]) !== tm) throw new Error('a hut in enemy hands'); }
      }
      if (st.ev && (st.ev.era < 1 || st.ev.era > 3 || st.ev.era !== E.eraOf(st, st.round))) throw new Error('wrong event deck ' + st.ev.era + ' in round ' + st.round);
      if (st.ev) for (const h of st.ev.hand) if (!E.board(st.th).cards[h.id].keep) throw new Error('a card held that should have been played');
      // invariants
      const ids = new Set();
      for (const u of st.u) {
        if (ids.has(u.id)) throw new Error('duplicate unit id'); ids.add(u.id);
        if (!K[u.k]) throw new Error('bad kind'); if (u.at < 0 || u.at >= E.nodes(st).length) throw new Error('unit off the map');
        const n = E.nodes(st)[u.at];
        if (u.on != null) { const t = st.u.find(q => q.id === u.on); if (!t || t.k !== 'tpt' || t.at !== u.at || !E.isLand(u.k)) throw new Error('bad cargo'); }
        else if (E.isLand(u.k) && n.sea) throw new Error('land unit at sea');
        if (E.isSea(u.k) && !n.sea) throw new Error('ship on land');
        if (u.hit && u.k !== 'bb') throw new Error('damaged non-battleship');
      }
      for (const t of st.u.filter(u => u.k === 'tpt')) { const c = st.u.filter(q => q.on === t.id); if (c.length > 2 || c.filter(q => q.k !== 'inf').length > 1) throw new Error('overloaded transport'); }
      if (st.money.some(m => m < 0 || m % 1)) throw new Error('bad money ' + st.money);
      if (!st.battle && st.step !== 'battle') for (let x = 0; x < E.B(st).NL; x++) { const foes = E.unitsAt(st, x).filter(u => E.isEnemy(st, u.pw, st.own[x]) && E.isLand(u.k) && u.on == null); if (foes.length && st.step !== 'combat') throw new Error('enemy land units left standing in ' + E.nodes(st)[x].name + ' at ' + st.step); }
      if (st.step === 'buy' && st.turn !== undefined) for (const u of st.u) if (E.isAir(u.k) && !E.landingOK(st, u.pw, u.at, u.k, 0) && !(E.nodes(st)[u.at].sea && u.k === 'ftr')) throw new Error('a plane was left without a landing at ' + E.nodes(st)[u.at].name);
    }
    if (st.phase !== 'over') throw new Error('did not finish (' + k + ' actions, round ' + st.round + ')');
    wins[st.winner]++; rounds.push(st.round); vcs.push(E.vcCount(st, 'axis'));
    if (st.sig) fx.lvlEnd.push(st.sig.lvl.slice());
    const rk = st.reason.replace(/\d+/g, '#').slice(0, 60); reasons[rk] = (reasons[rk] || 0) + 1;
    for (const p of st.players) { const key = p.team + ':' + p.persona; byPersona[key] = byPersona[key] || [0, 0]; byPersona[key][1]++; if (p.team === st.winner) byPersona[key][0]++; }
  } catch (e) { fail(e.stack.split('\n').slice(0, 3).join(' / '), st); }
}
rounds.sort((a, b) => a - b); vcs.sort((a, b) => a - b);
const pct = (a, b) => (100 * a / Math.max(1, b)).toFixed(0) + '%';
console.log(`${TH}: ${NG} wars in ${((Date.now() - t0) / 1000).toFixed(1)}s | Axis wins ${wins.axis} (${pct(wins.axis, NG)}), Allies win ${wins.allies} (${pct(wins.allies, NG)})`);
console.log(`rounds median ${rounds[rounds.length >> 1]}, mean ${(rounds.reduce((x, y) => x + y, 0) / Math.max(1, rounds.length)).toFixed(1)} | Axis victory cities at the end: median ${vcs[vcs.length >> 1]} | per war: actions ${(acts / NG).toFixed(0)}, battles ${(battles / NG).toFixed(1)}, captures ${(caps / NG).toFixed(1)}`);
console.log('wins by personality', JSON.stringify(Object.fromEntries(Object.entries(byPersona).map(([k, [w, n]]) => [k, `${w}/${n}`]))));
console.log('endings', JSON.stringify(reasons));
if (fx.seals || fx.cards || fx.wx) {
  const P = E.TH.byId[TH].powers, avg = i => (fx.lvlEnd.reduce((s2, l) => s2 + l[i], 0) / Math.max(1, fx.lvlEnd.length)).toFixed(1);
  console.log(`signals: ${fx.seals} sealed orders (${(fx.orders / Math.max(1, fx.seals)).toFixed(1)} orders and ${(fx.decoys / Math.max(1, fx.seals)).toFixed(2)} decoys each), reactions ${JSON.stringify(fx.reacts)}, loose orders ${fx.dev}, codebreaking points ${fx.pts}, huts ${fx.huts}, new ciphers ${fx.ciphers} | level at the end: ${P.map((p, i) => p.short + ' ' + avg(i)).join(', ')}`);
  console.log(`cards: ${fx.cards} drawn, ${fx.played} kept and played | weather over a region: ${fx.wx} rounds`);
}
console.log(`peek checks ${peekChecks}, peeks ${peeks} | errors ${err}`);
process.exit(err ? 1 : 0);
