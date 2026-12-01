/* Outlaw Trail — the gang's cards: the trick deck (Slay the Spire style) and the poker hand (Andy, Nov 30).
 * Every card is a trick (played in a heist or getaway for nerve) or a piece of gear (equipped on a rider), and every card
 * is also a playing card: a rank (2 to ace) and a suit (spades guns, clubs muscle, hearts grit, diamonds money and
 * talk). Jokers are wild. In a scene you draw from the deck and either PLAY a card or HOLD it in your poker hand (up to
 * 5 cards, kept between jobs). The poker hand is cashed in at the trading counter in town (trade credits for gear,
 * charms, upgrades and removals) or in the middle of a scene for a big effect at once.
 * Pure and deterministic (no DOM): window.OTDeck in the browser, module.exports in Node. All chance goes through the
 * run's rng. Scene state lives in sc.cards so a scene re-runs from its capsule (vs-core.js). */
(function (root) {
  'use strict';
  const C = root.OTContent || require('./content.js');
  const E = () => root.OT || require('./engine.js');
  const S = () => root.OTScene || require('./scene.js');
  const TPS = 20;
  const N = C.NERVE;
  const RANKS = { 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };
  const RSHORT = r => r === 0 ? '★' : r <= 10 ? String(r) : { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[r];
  const plural = r => r === 6 ? 'sixes' : RANKS[r] + 's';

  // ---------- cards ----------
  const kindOf = c => c.k === 'joker' ? 'joker' : C.CARDS[c.k] ? 'trick' : 'gear';
  const isTrick = c => kindOf(c) === 'trick';
  function mkCard(st, k, opt) {
    opt = opt || {};
    st.cid = (st.cid || 0) + 1;
    if (k === 'joker') return { id: 'k' + st.cid, k, r: 0, s: null, up: false };
    const r = opt.r || (k === 'ace' ? 14 : E().ri(st, 2, 14));
    return { id: 'k' + st.cid, k, r, s: C.CARD_SUIT[k] || 'S', up: !!opt.up };
  }
  const def = c => C.CARDS[c.k];
  const cost = (c, sc) => { const K = def(c); if (!K) return 0; return c.up && K.ucost != null ? K.ucost : K.cost; };
  const vals = c => { const K = def(c); return Object.assign({}, K.v, c.up ? K.uv : {}); };
  function name(c) { if (c.k === 'joker') return 'Joker'; const K = def(c); return K ? K.name + (c.up ? '+' : '') : C.GEAR[c.k].name; }
  function text(c) { if (c.k === 'joker') return 'Wild: counts as any card you need in a poker hand.'; const K = def(c); if (K) return K.text(vals(c)); const G = C.GEAR[c.k]; return 'Gear: ' + G.text; }
  const rarity = c => c.k === 'joker' ? 'rare' : def(c) ? def(c).rarity : ({ basic: 'common', common: 'common', uncommon: 'uncommon', rare: 'rare', legendary: 'rare' })[C.GEAR_TIER[c.k]];
  const corner = c => c.k === 'joker' ? '★' : RSHORT(c.r) + C.SUITS[c.s].sym;
  function startDeck(st) {
    const CH = st.char && st.char !== 'nobodies' && C.OUTLAWS[st.char];
    let ks = CH ? C.DECKS.named.concat(['sig_' + st.char]) : (C.DECKS[st.gang] || C.DECKS.base).slice();
    if (CH && !C.CARDS['sig_' + st.char]) ks = C.DECKS.base.slice();
    return ks.map(k => mkCard(st, k));
  }

  // ---------- poker ----------
  // the best hand in a set of up to 5 cards (jokers wild). Returns { rank 0-9, name, desc, used: [card ids], suit, hi }.
  // charms: deadhand (two pair aces and eights = full house; a pair of aces or eights = two pair), marked (4-card flushes and straights)
  const cache = new Map();
  function evaluate(cards, charms) {
    cards = (cards || []).slice(0, 5);
    if (!cards.length) return { rank: -1, name: 'Nothing', desc: 'No cards held', used: [] };
    const ch = charms || [];
    const key = cards.map(c => c.id + ':' + c.r + c.s).join(',') + '|' + ch.filter(x => x === 'deadhand' || x === 'marked').join();
    if (cache.has(key)) return cache.get(key);
    const marked = ch.includes('marked'), dead = ch.includes('deadhand');
    let best = null;
    const n = cards.length;
    for (let mask = 1; mask < (1 << n); mask++) {
      const sub = cards.filter((c, i) => mask & (1 << i));
      const jok = sub.filter(c => c.k === 'joker'), real = sub.filter(c => c.k !== 'joker');
      const suits = [...new Set(real.map(c => c.s))]; if (!suits.length) suits.push('S');
      const cands = []; for (let r = 2; r <= 14; r++) for (const s of suits) cands.push({ r, s });
      const tryWith = (fill) => { const h = made(real.concat(fill), marked, dead); if (h && (!best || h.score > best.score || (h.score === best.score && sub.length < best.used.length))) best = Object.assign(h, { used: sub.map(c => c.id) }); };
      if (!jok.length) tryWith([]);
      else if (jok.length === 1) for (const a of cands) tryWith([a]);
      else if (jok.length === 2) for (const a of cands) for (const b of cands) tryWith([a, b]);
      else { const f = []; for (let i = 0; i < jok.length; i++) f.push({ r: 14, s: suits[0] }); tryWith(f); }
    }
    cache.set(key, best); if (cache.size > 5000) cache.clear();
    return best;
  }
  // the hand made by exactly these cards (all of them must count), or null
  function made(cs, marked, dead) {
    const m = cs.length, rs = cs.map(c => c.r).sort((a, b) => b - a);
    const cnt = {}; for (const r of rs) cnt[r] = (cnt[r] || 0) + 1;
    const groups = Object.entries(cnt).map(([r, k]) => [+r, k]).sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    const flush = (m === 5 || (marked && m === 4)) && cs.every(c => c.s === cs[0].s);
    let straightHi = 0;
    if ((m === 5 || (marked && m === 4)) && groups.length === m) {
      if (rs[0] - rs[m - 1] === m - 1) straightHi = rs[0];
      else if (rs[0] === 14 && rs[1] === m && rs[m - 1] === 2) straightHi = m; // the wheel: A-2-3-4-5
    }
    const sc = (rank, hi, extra) => ({ rank, hi, score: rank * 1000 + hi * 15 + (extra || 0) });
    let h = null;
    if (m === 5 && groups[0][1] === 5) h = Object.assign(sc(9, groups[0][0]), { name: 'Five of a kind', desc: `Five ${plural(groups[0][0])}` });
    else if (flush && straightHi) h = straightHi === 14 ? Object.assign(sc(9, 14), { name: 'Royal flush', desc: `Royal flush in ${C.SUITS[cs[0].s].name}` }) : Object.assign(sc(8, straightHi), { name: 'Straight flush', desc: `Straight flush to the ${RANKS[straightHi]}` });
    else if (m === 4 && groups[0][1] === 4) h = Object.assign(sc(7, groups[0][0]), { name: 'Four of a kind', desc: `Four ${plural(groups[0][0])}` });
    else if (m === 5 && groups[0][1] === 3 && groups[1][1] === 2) h = Object.assign(sc(6, groups[0][0], groups[1][0] / 20), { name: 'Full house', desc: `Full house, ${plural(groups[0][0])} over ${plural(groups[1][0])}` });
    else if (flush) h = Object.assign(sc(5, rs[0]), { name: 'Flush', desc: `Flush in ${C.SUITS[cs[0].s].name}` });
    else if (straightHi) h = Object.assign(sc(4, straightHi), { name: 'Straight', desc: `Straight to the ${RANKS[straightHi]}` });
    else if (m === 3 && groups[0][1] === 3) h = Object.assign(sc(3, groups[0][0]), { name: 'Three of a kind', desc: `Three ${plural(groups[0][0])}` });
    else if (m === 4 && groups[0][1] === 2 && groups[1][1] === 2) {
      const a = groups[0][0], b = groups[1][0];
      if (dead && ((a === 14 && b === 8) || (a === 8 && b === 14))) h = Object.assign(sc(6, 14), { name: 'Full house', desc: 'Dead man\'s hand: aces and eights (counts as a full house)' });
      else h = Object.assign(sc(2, Math.max(a, b), Math.min(a, b) / 20), { name: 'Two pair', desc: `Two pair, ${plural(Math.max(a, b))} and ${plural(Math.min(a, b))}` });
    }
    else if (m === 2 && groups[0][1] === 2) {
      const r = groups[0][0];
      if (dead && (r === 14 || r === 8)) h = Object.assign(sc(2, r), { name: 'Two pair', desc: `A pair of ${plural(r)} (Dead man's hand: counts as two pair)` });
      else h = Object.assign(sc(1, r), { name: 'Pair', desc: `Pair of ${plural(r)}` });
    }
    else if (m === 1) h = Object.assign(sc(0, rs[0]), { name: 'High card', desc: `${RANKS[rs[0]][0].toUpperCase() + RANKS[rs[0]].slice(1)} high` });
    if (h) h.suit = flush ? cs[0].s : null;
    return h;
  }
  // what a hand would pay right now: at the counter (credits) or in a scene (an effect)
  const townPay = ev => ev && ev.rank >= 0 ? C.PAY_TOWN[ev.rank] : [];
  const scenePay = ev => ev && ev.rank >= 1 ? C.PAY_SCENE[ev.rank] : null;

  // ---------- in a scene: the hand, nerve and draws (sc.cards) ----------
  const fitsMode = (c, mode) => isTrick(c) && (def(c).mode === 'any' || def(c).mode === mode);
  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(E().rand(st) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function begin(st, sc) {
    const ch = st.charms || [], bible = ch.includes('bible') ? 1 : 0;
    const pool = shuffle(st, (st.deck || []).filter(c => fitsMode(c, sc.mode)).map(c => Object.assign({}, c)));
    sc.charms = ch.slice();
    sc.cards = { draw: pool, hand: [], disc: [], pocket: JSON.parse(JSON.stringify(st.pocket || [])), nerve: N.start + bible, max: N.max + bible, nT: 0, dT: 0, gone: [], played: {}, cashed: [] };
    sc.smokes = [];
    if (ch.includes('horseshoe')) sc.horseshoe = 1;
    draw(st, sc, N.hand[sc.mode] + (ch.includes('deadhand') ? 1 : 0));
  }
  function draw(st, sc, n) {
    const K = sc.cards; if (!K) return 0; let got = 0, guard = 0;
    while (got < n && K.hand.length < N.hand.max && guard++ < 40) {
      if (!K.draw.length) { if (!K.disc.length) break; K.draw = shuffle(st, K.disc); K.disc = []; }
      const c = K.draw.pop();
      if (sc.alarm && def(c).when === 'quiet') { K.disc.push(c); continue; }
      K.hand.push(c); got++;
    }
    return got;
  }
  function tick(st, sc) {
    const K = sc.cards; if (!K) return;
    K.nT++; const every = (sc.charms && sc.charms.includes('watch') ? N.watch : N.every) * TPS;
    if (K.nT >= every) { K.nT = 0; if (K.nerve < K.max) K.nerve++; }
    K.dT++; if (K.dT >= N.drawEvery * TPS) { K.dT = 0; draw(st, sc, 1); }
  }
  function onAlarm(st, sc) {
    const K = sc.cards; if (!K) return;
    const quiet = K.hand.filter(c => def(c).when === 'quiet'); K.hand = K.hand.filter(c => def(c).when !== 'quiet'); K.disc.push(...quiet);
    draw(st, sc, N.alarmDraw); K.nerve = Math.min(K.max + 1, K.nerve + N.alarmNerve);
    if (sc.holdDoor) { sc.nextWave += sc.holdDoor; sc.holdDoor = 0; }
  }
  const onDown = (st, sc) => draw(st, sc, 1);

  // can this card be played now? null if so, else why not (target checks happen on play)
  function whyNot(st, sc, c) {
    const K = def(c); if (!K) return 'Only tricks can be played.';
    if (!fitsMode(c, sc.mode)) return K.mode === 'chase' ? 'Only in a getaway.' : 'Only in a heist.';
    if (K.when === 'quiet' && sc.alarm) return 'Only before the alarm.';
    if (sc.cards.nerve < cost(c, sc)) return `Needs ${cost(c, sc)} nerve.`;
    return null;
  }
  // the scene's orders for cards (logged with the rest, so a scene re-runs exactly):
  //   { t: 'card', cid, x, y, tid } play · { t: 'keep', cid } hold it in the poker hand · { t: 'cash' } cash the poker hand in
  function order(st, o) {
    const sc = st.scene, K = sc && sc.cards; if (!K) return false;
    if (o.t === 'keep') {
      const c = K.hand.find(x => x.id === o.cid); if (!c || K.pocket.length >= C.SHOP.pocket) return false;
      K.hand.splice(K.hand.indexOf(c), 1); K.pocket.push(c); K.gone.push(c.id);
      S().fx(sc, { k: 'keep', card: c.k, r: c.r, s: c.s }); return true;
    }
    if (o.t === 'cash') return cashScene(st, sc);
    const c = K.hand.find(x => x.id === o.cid); if (!c || whyNot(st, sc, c)) return false;
    const done = EFFECT[c.k] && EFFECT[c.k](st, sc, c, o, vals(c));
    if (done !== true) { if (typeof done === 'string') sc.cardWhy = done; return false; }
    K.nerve -= cost(c, sc); K.hand.splice(K.hand.indexOf(c), 1); K.disc.push(c);
    K.played[c.k] = (K.played[c.k] || 0) + 1;
    const at = o.tid ? S().byId(sc, o.tid) : null;
    S().fx(sc, { k: 'card', card: c.k, name: name(c), law: !!def(c).law, x: at ? at.x : o.x != null ? o.x + 0.5 : null, y: at ? at.y : o.y != null ? o.y + 0.5 : null });
    return true;
  }
  // after the scene: the poker hand and the deck go back to the run
  function end(st, sc) {
    const K = sc.cards; if (!K) return;
    st.pocket = K.pocket;
    if (K.gone.length) st.deck = st.deck.filter(c => !K.gone.includes(c.id));
    const S_ = st.stats.cards = st.stats.cards || { played: {}, offered: {}, picked: {}, cashed: {}, held: 0 };
    for (const k in K.played) S_.played[k] = (S_.played[k] || 0) + K.played[k];
    for (const h of K.cashed) { const key = 'scene:' + h; S_.cashed[key] = (S_.cashed[key] || 0) + 1; }
    S_.held += K.gone.length;
  }

  // ---------- the effects ----------
  const T = Math.floor;
  const near = (a, x, y) => Math.hypot(a.x - x, a.y - y);
  const live = sc => sc.units.filter(u => u.side === 'gang' && !u.out && !u.dead && !u.down);
  const lawmen = sc => sc.units.filter(u => S().hostile(u));
  const gangAt = (sc, o) => { const u = o.tid && S().byId(sc, o.tid); return u && u.side === 'gang' && !u.out && !u.dead ? u : null; };
  const lawAt = (sc, o) => { const u = o.tid && S().byId(sc, o.tid); return u && u.side === 'law' && u.active && !['out', 'dead', 'gone'].includes(u.st) ? u : null; };
  const spot = o => (o.x == null || o.y == null) ? null : { x: T(o.x) + 0.5, y: T(o.y) + 0.5 };
  function delayLaw(st, sc, s) {
    if (sc.mode === 'heist') { if (sc.alarm) sc.nextWave += s * TPS; else sc.holdDoor = (sc.holdDoor || 0) + s * TPS; }
    else for (const q of sc.queue) if (!q.done) q.at += s * TPS;
  }
  function slowPosse(sc, range, dur, f) {
    const g = live(sc); if (!g.length) return 0; const rear = Math.min(...g.map(u => u.x)); let n = 0;
    for (const p of lawmen(sc)) if (p.mounted && p.x > rear - range && p.x < Math.max(...g.map(u => u.x)) + 2) { p.slowUntil = sc.t + dur * TPS; p.slowF = f; n++; }
    return n;
  }
  function healAll(sc, full, up) {
    for (const u of sc.units) if (u.side === 'gang' && !u.out && !u.dead) {
      if (u.down) { if (up) { u.down = false; u.hp = full ? u.max : 1; S().fx(sc, { k: 'heal', id: u.id }); } continue; }
      const hp = full ? u.max : Math.min(u.max, u.hp + 1); if (hp > u.hp) { u.hp = hp; S().fx(sc, { k: 'heal', id: u.id }); }
    }
  }
  const calmish = n => n.active && (n.st === 'calm' || n.st === 'look');
  const EFFECT = {
    smoke(st, sc, c, o, v) { const p = spot(o); if (!p) return 'Pick a spot.'; sc.smokes.push({ x: p.x, y: p.y, r: v.r, until: sc.t + v.dur * TPS }); return true; },
    coin(st, sc, c, o, v) { const p = spot(o); if (!p) return 'Pick a spot.';
      for (const n of sc.units) if (n.side !== 'gang' && calmish(n) && near(n, p.x, p.y) <= v.r) { if (n.side === 'law') { n.st = 'look'; n.look = { x: T(p.x), y: T(p.y), until: sc.t + v.dur * TPS }; n.path = null; n.watch = 0; } else n.face = Math.atan2(p.y - n.y, p.x - n.x); }
      S().fx(sc, { k: 'noise', x: p.x, y: p.y, r: 1.5 }); return true; },
    bandage(st, sc, c, o, v) { const u = gangAt(sc, o); if (!u || u.down) return 'Pick an outlaw on their feet.'; if (u.hp >= u.max) return 'Not hurt.'; u.hp = Math.min(u.max, u.hp + v.hp); S().fx(sc, { k: 'heal', id: u.id }); return true; },
    quickdraw(st, sc, c, o, v) { const u = gangAt(sc, o); if (!u || u.down) return 'Pick an outlaw.'; u.qdUntil = sc.t + v.dur * TPS; u.qdAim = v.aim; return true; },
    cover(st, sc, c, o, v) { const p = spot(o); if (!p) return 'Pick a spot.'; for (const n of lawmen(sc)) if (near(n, p.x, p.y) <= v.r) { n.pinUntil = sc.t + v.dur * TPS; } return true; },
    door(st, sc, c, o, v) { delayLaw(st, sc, v.s); return true; },
    grease(st, sc, c, o) { const x = T(o.x), y = T(o.y); if (S().tile(sc, x, y) !== 'L' || S().isIron(sc, x, y)) return 'Pick a locked door (not an iron one).'; S().setTile(sc, x, y, 'D'); S().fx(sc, { k: 'open', x, y }); return true; },
    rally(st, sc, c, o, v) { sc.rallyUntil = sc.t + v.dur * TPS; sc.rallyAim = v.aim; return true; },
    lasso(st, sc, c, o, v) { const n = lawAt(sc, o); if (!n || !n.mounted) return 'Pick a posse rider.'; if (!live(sc).some(g => near(g, n.x, n.y) <= v.r)) return `He's more than ${v.r} squares from your riders.`;
      n.mounted = false; n.path = null; n.slowUntil = 0; S().say(sc, n, 'Whoa! Rope!'); return true; },
    fastcount(st, sc, c, o, v) { sc.fastUntil = sc.t + v.dur * TPS; sc.fastF = v.f; return true; },
    secondwind(st, sc, c, o, v) { const d = sc.units.filter(u => u.side === 'gang' && u.down && !u.dead && !u.out); if (!d.length) return 'Nobody is down.'; for (const u of d) { u.down = false; u.hp = Math.min(u.max, v.hp); S().fx(sc, { k: 'heal', id: u.id }); S().say(sc, u, 'Not done yet!'); } return true; },
    bribe(st, sc, c, o, v) { const n = lawAt(sc, o); if (!n || !calmish(n) && n.st !== 'talk') return 'Pick a lawman who isn\'t fighting.'; const half = n.k === 'pink' || n.k === 'hunter' || n.k === 'named';
      n.st = 'talk'; n.distUntil = sc.t + (half ? v.dur / 2 : v.dur) * TPS; n.path = null; sc.susp = Math.max(0, sc.susp - 10); S().say(sc, n, 'I didn\'t see a thing.'); return true; },
    badge(st, sc, c, o, v) { const u = gangAt(sc, o); if (!u || u.down) return 'Pick an outlaw.'; u.badgeUntil = sc.t + v.dur * TPS; return true; },
    diversion(st, sc, c, o, v) { const p = spot(o); if (!p) return 'Pick a spot.';
      for (const n of sc.units) if (n.side !== 'gang' && calmish(n) && near(n, p.x, p.y) <= v.r) { if (n.side === 'civ') { n.st = 'flee'; n.path = null; } else { n.st = 'look'; n.look = { x: T(p.x), y: T(p.y), until: sc.t + v.dur * TPS }; n.path = null; n.watch = 0; } }
      sc.susp = Math.min(99, sc.susp + v.susp); S().say(sc, null, 'Fire! Fire across the street!'); return true; },
    telegraph(st, sc, c, o, v) { delayLaw(st, sc, v.wave); sc.rec.cut = (sc.rec.cut || 0) + v.posse; return true; },
    stampede(st, sc, c, o, v) { slowPosse(sc, 14, v.dur, 0.15); for (const q of sc.queue) if (!q.done) q.at += v.delay * TPS; S().say(sc, null, 'Stampede! Cattle across the trail behind!'); return true; },
    handsup(st, sc, c, o, v) { const n = lawAt(sc, o); if (!n) return 'Pick a lawman.'; if (!live(sc).some(g => near(g, n.x, n.y) <= 5 && S().seeLine(sc, g, n))) return 'One of your outlaws must be within 5 squares and see him.';
      if (E().rand(st) < v.p) { n.st = 'out'; n.active = false; n.path = null; n.tied = true; n.surrender = true; S().say(sc, n, 'All right! All right! Don\'t shoot!'); } else S().say(sc, n, 'Go to hell!');
      if (!sc.alarm && sc.mode === 'heist') sc.susp = Math.min(99, sc.susp + 15); return true; },
    siesta(st, sc, c, o, v) { sc.siestaUntil = sc.t + v.dur * TPS; return true; },
    horses(st, sc, c, o, v) { sc.spurUntil = sc.t + v.dur * TPS; sc.spurAdd = v.add; for (const u of live(sc)) if (u.mounted && u.horse0) u.horse = u.horse0; return true; },
    ace(st, sc, c, o, v) { const K = sc.cards; K.hand.splice(K.hand.indexOf(c), 1); draw(st, sc, v.draw); K.hand.push(c); K.nerve = Math.min(K.max + 1, K.nerve + v.nerve); return true; },
    bundle(st, sc, c, o, v) { const p = spot(o); if (!p) return 'Pick a spot.'; const by = live(sc).filter(g => near(g, p.x, p.y) <= v.r).sort((a, b) => near(a, p.x, p.y) - near(b, p.x, p.y))[0]; if (!by) return `Within ${v.r} squares of one of your outlaws.`;
      sc.bombs.push({ x: p.x, y: p.y, at: sc.t + T(1.2 * TPS), by: by.id, big: true }); S().fx(sc, { k: 'toss', from: by.id, x: p.x, y: p.y }); return true; },
    insidejob(st, sc, c, o) { const L = sc.loot.find(l => l.x === T(o.x) && l.y === T(o.y)); if (!L || L.open) return 'Pick a closed safe or strongbox.'; L.open = true; L.lock = null; L.work = L.need; S().fx(sc, { k: 'open', x: L.x, y: L.y }); return true; },
    backtrail(st, sc, c, o, v) { slowPosse(sc, 10, v.dur, 0.2); for (const q of sc.queue) if (!q.done) q.at += v.delay * TPS; return true; },
    sig_james(st, sc, c, o, v) { sc.planUntil = Math.max(sc.planUntil || 0, sc.t + v.dur * TPS); S().say(sc, null, 'Just like Jesse planned it. Move!'); return true; },
    sig_belle(st, sc, c, o, v) { const p = spot(o); if (!p) return 'Pick a spot.'; for (const n of sc.units) if (n.side !== 'gang' && calmish(n) && near(n, p.x, p.y) <= v.r) { n.st = 'talk'; n.distUntil = sc.t + v.dur * TPS; n.path = null; } sc.susp = Math.max(0, sc.susp - 10); return true; },
    sig_wildbunch(st, sc, c, o, v) { slowPosse(sc, 16, v.dur, 0.15); for (const q of sc.queue) if (!q.done) q.at += v.delay * TPS; S().say(sc, null, 'Into the Hole-in-the-Wall!'); return true; },
    sig_dalton(st, sc, c, o, v) { sc.badgeAllUntil = sc.t + v.dur * TPS; return true; },
    sig_sambass(st, sc, c, o, v) { sc.spurUntil = sc.t + v.dur * TPS; sc.spurAdd = v.add; return true; },
    sig_blackbart(st, sc, c, o, v) { if (sc.mode === 'heist' && !sc.alarm) sc.susp = Math.max(0, sc.susp - v.susp); else delayLaw(st, sc, v.s); S().say(sc, null, 'Here I lay me down to sleep, to wait the coming morrow...'); return true; },
    sig_reno(st, sc, c, o) { const x = T(o.x), y = T(o.y), t = S().tile(sc, x, y), L = sc.loot.find(l => l.x === x && l.y === y);
      if (L && !L.open) { L.open = true; L.lock = null; L.work = L.need; }
      else if (t === 'L') { S().setTile(sc, x, y, 'D'); if (sc.iron) sc.iron = sc.iron.filter(k => k !== x + ',' + y); }
      else if (t === '#' && x > 0 && y > 0 && x < sc.w - 1 && y < sc.h - 1) S().setTile(sc, x, y, '.');
      else return 'Pick a safe, a strongbox, a locked door or a wall.';
      sc.rec.dyn++; S().fx(sc, { k: 'boom', x: x + 0.5, y: y + 0.5, muffled: true }); S().noise(st, sc, x + 0.5, y + 0.5, 5, 20, 'door'); return true; },
    sig_murrieta(st, sc, c, o, v) { for (const n of sc.units) if (n.side === 'civ' && calmish(n)) { n.st = 'talk'; n.distUntil = sc.t + v.dur * TPS; n.path = null; } sc.corridoUntil = sc.t + v.dur * TPS; sc.susp = Math.max(0, sc.susp - 10); return true; }
  };

  // cash the poker hand in, in the middle of a scene (a pair or better)
  function cashScene(st, sc) {
    const K = sc.cards, ev = evaluate(K.pocket, sc.charms); if (!ev || ev.rank < 1) return false;
    const r = ev.rank;
    const flushFx = s => {
      if (s === 'S') { for (const u of live(sc)) { u.qdUntil = sc.t + 20 * TPS; u.qdAim = 20; } S().say(sc, null, 'Guns blazing!'); }
      else if (s === 'C') { for (const n of lawmen(sc)) if (live(sc).some(g => near(g, n.x, n.y) <= (sc.mode === 'chase' ? 6 : 4))) { if (sc.mode === 'chase' && n.mounted) { n.mounted = false; n.path = null; } else { n.st = 'out'; n.active = false; n.path = null; S().fx(sc, { k: 'knock', id: n.id }); } } S().say(sc, null, 'A brawl! Knock \'em flat!'); }
      else if (s === 'H') { healAll(sc, true, true); S().say(sc, null, 'True grit.'); }
      else if (s === 'D') { if (sc.mode === 'heist' && !sc.alarm) sc.susp = 0; else if (sc.mode === 'heist') { sc.waveI = Math.min(sc.waves.length, sc.waveI + 2); sc.extra = Math.max(sc.extra || 0, 2); sc.nextWave += 10 * TPS; } else { let n = 3; for (const q of sc.queue) if (!q.done && n > 0) { q.done = true; n--; } } S().say(sc, null, 'Money talks. They turn back.'); }
    };
    const four = () => {
      if (sc.mode === 'heist' && sc.alarm) resetAlarm(st, sc);
      else if (sc.mode === 'heist') { sc.susp = 0; sc.siestaUntil = sc.t + 20 * TPS; }
      else { slowPosse(sc, 30, 8, 0.15); for (const q of sc.queue) if (!q.done) q.at += 15 * TPS; }
    };
    const fast = () => { if (sc.mode === 'heist') sc.planUntil = Math.max(sc.planUntil || 0, sc.t + 15 * TPS); else { sc.spurUntil = sc.t + 15 * TPS; sc.spurAdd = 1.5; } };
    if (r === 1) { K.nerve = Math.min(K.max + 2, K.nerve + 2); }
    else if (r === 2) healAll(sc, false, false);
    else if (r === 3) delayLaw(st, sc, 12);
    else if (r === 4) fast();
    else if (r === 5) flushFx(ev.suit);
    else if (r === 6) { healAll(sc, true, true); K.nerve = Math.min(K.max + 2, K.nerve + 2); }
    else if (r === 7) four();
    else { four(); if (ev.suit) flushFx(ev.suit); fast(); }
    K.pocket = K.pocket.filter(c => !ev.used.includes(c.id));
    if (r === 1) draw(st, sc, 1);
    K.cashed.push(ev.name);
    S().fx(sc, { k: 'cash', hand: ev.name, desc: ev.desc, rank: r, law: true });
    S().say(sc, null, `${ev.desc}! ${C.PAY_SCENE[r].name}.`);
    return true;
  }
  // four of a kind: the alarm resets (the law calms down; nobody more rides in until it rings again)
  function resetAlarm(st, sc) {
    sc.alarm = false; sc.everAlarm = true; sc.susp = 40; sc.combat = false;
    for (const n of sc.units) if (n.side === 'law' && n.active && !['out', 'dead', 'gone'].includes(n.st) && !n.fixed) { n.st = 'calm'; n.aware = false; n.path = null; n.watch = 0; if (!n.home) n.home = [T(n.x), T(n.y)]; }
    S().say(sc, null, 'False alarm, folks! Nothing to see here.');
  }

  // ---------- between jobs: the spoils, the trading counter, the hideout ----------
  const SPOIL_TRICKS = C.CARD_IDS.filter(k => C.CARDS[k].rarity !== 'signature');
  function rollRarity(st, ctx) {
    const z = ctx.size === 'big' ? 1 : ctx.size === 'medium' ? 0.5 : 0, clean = ctx.clean ? 1 : ctx.gentle ? 0.4 : 0;
    const rare = 0.04 + 0.06 * z + 0.06 * clean + 0.004 * (st.jobsDone || 0), unc = 0.28 + 0.08 * z + 0.06 * clean;
    const r = E().rand(st); return r < rare ? 'rare' : r < rare + unc ? 'uncommon' : 'common';
  }
  // after a successful job (and some events): pick 1 of 3 cards (4 with the Rabbit's foot), maybe a charm
  function rollSpoils(st, ctx) {
    ctx = ctx || {};
    const n = 3 + ((st.charms || []).includes('rabbit') ? 1 : 0), cards = [], seen = new Set();
    for (let i = 0; i < n; i++) {
      const z = ctx.size === 'big' ? 1 : ctx.size === 'medium' ? 0.5 : 0;
      if (E().rand(st) < 0.012 + 0.012 * z + (ctx.clean ? 0.012 : 0)) { cards.push(mkCard(st, 'joker')); continue; }
      const rar = rollRarity(st, ctx);
      const gear = E().rand(st) < 0.35;
      let pool;
      if (gear) { const tier = rar === 'rare' ? ['rare'] : rar === 'uncommon' ? ['uncommon'] : ['basic', 'common']; pool = Object.keys(C.GEAR_TIER).filter(k => tier.includes(C.GEAR_TIER[k])); }
      else pool = SPOIL_TRICKS.filter(k => C.CARDS[k].rarity === rar);
      pool = pool.filter(k => !seen.has(k)); if (!pool.length) pool = SPOIL_TRICKS.filter(k => !seen.has(k));
      const k = E().pick(st, pool); seen.add(k); cards.push(mkCard(st, k));
    }
    const own = st.charms || [], left = C.CHARM_IDS.filter(k => !own.includes(k));
    const z = ctx.size === 'big' ? 1 : ctx.size === 'medium' ? 0.4 : 0;
    const charm = ctx.charms !== false && left.length && E().rand(st) < 0.04 + 0.06 * z + (ctx.clean ? 0.05 : 0) ? E().pick(st, left) : null;
    const S_ = st.stats.cards = st.stats.cards || { played: {}, offered: {}, picked: {}, cashed: {}, held: 0 };
    for (const c of cards) S_.offered[c.k] = (S_.offered[c.k] || 0) + 1;
    st.spoils = { cards, charm, why: ctx.why || 'job' };
  }
  // the counter's stock in a town: gear by tier (one of each, sold out when traded for) and two charms
  function rollStock(st) {
    const by = t => Object.keys(C.GEAR_TIER).filter(k => C.GEAR_TIER[k] === t);
    const take = (t, n) => E().shuffle(st, by(t)).slice(0, n).map(k => ({ k, tier: t }));
    const own = st.charms || [], charms = E().shuffle(st, C.CHARM_IDS.filter(k => !own.includes(k))).slice(0, 2).map(k => ({ charm: k, tier: 'charm' }));
    return [{ k: 'bandages', tier: 'basic' }].concat(take('common', 3), take('uncommon', 3), take('rare', 2), take('legendary', 2), charms);
  }
  const tierN = t => C.TIERS.indexOf(t);
  // the credit a trade spends: the lowest one that can buy it (a charm needs a charm credit)
  function creditFor(st, tier) {
    const cr = st.credits || [];
    if (tier === 'charm') return cr.indexOf('charm');
    let best = -1; cr.forEach((c, i) => { if (c !== 'charm' && tierN(c) >= tierN(tier) && (best < 0 || tierN(c) < tierN(cr[best]))) best = i; });
    return best;
  }
  function spend(st, tier) {
    const i = creditFor(st, tier); if (i < 0) throw new Error(`You need a ${tier === 'charm' ? 'charm' : C.TIER[tier].name.toLowerCase()} credit (or better) for that. Cash in a poker hand.`);
    const c = st.credits[i]; st.credits.splice(i, 1);
    if (c !== 'charm' && tierN(c) > tierN(tier)) st.credits.push(tier); // spend it lower and keep a credit of that tier
  }
  // engine actions for the cards (called from engine.apply); returns true if handled
  function apply(st, a) {
    const A = E(), statsC = () => (st.stats.cards = st.stats.cards || { played: {}, offered: {}, picked: {}, cashed: {}, held: 0 });
    if (a.t === 'spoil') {
      const P = st.spoils; if (!P) throw new Error('no spoils');
      if (a.skip) { P.cards = []; return finishSpoils(st); }
      const c = P.cards[a.i]; if (!c) throw new Error('no such card');
      const how = a.how || (isTrick(c) ? 'deck' : 'equip');
      if (how === 'hold') { if (st.pocket.length >= C.SHOP.pocket) throw new Error('Your poker hand is full (5 cards). Cash it in or play some cards first.'); st.pocket.push(c); }
      else if (how === 'deck') { if (!isTrick(c)) throw new Error('Only tricks go in the deck.'); st.deck.push(c); }
      else if (how === 'equip') { if (kindOf(c) !== 'gear') throw new Error('Only gear can be worn.'); giveGear(st, c.k, a.who); }
      else throw new Error('take it how?');
      statsC().picked[c.k] = (statsC().picked[c.k] || 0) + 1; if (how === 'hold') statsC().held++;
      P.cards = []; return finishSpoils(st);
    }
    if (a.t === 'charm') { const P = st.spoils; if (!P || !P.charm) throw new Error('no charm'); if (a.take) { st.charms.push(P.charm); A.log(st, `Found a charm: ${C.CHARMS[P.charm].name}.`); } P.charm = null; return finishSpoils(st); }
    if (a.t === 'pocketgear') { // a gear card from the poker hand onto a rider (or the stash)
      if (!['town', 'hideout', 'travel', 'plan'].includes(st.phase)) throw new Error('not now');
      const c = st.pocket.find(x => x.id === a.cid); if (!c || kindOf(c) !== 'gear') throw new Error('no such gear card'); giveGear(st, c.k, a.who); st.pocket.splice(st.pocket.indexOf(c), 1); return true;
    }
    if (a.t === 'unhold') { if (!['town', 'hideout', 'travel', 'plan'].includes(st.phase)) throw new Error('not now'); const c = st.pocket.find(x => x.id === a.cid); if (!c || !isTrick(c)) throw new Error('Only a trick goes back in the deck.'); st.pocket.splice(st.pocket.indexOf(c), 1); st.deck.push(c); return true; }
    if (a.t === 'cashin') { // at the trading counter: the best hand (or the cards picked) for trade credits
      if (st.phase !== 'town') throw new Error('Cash in at the trading counter in town.');
      const cards = a.ids ? st.pocket.filter(c => a.ids.includes(c.id)) : st.pocket; if (!cards.length) throw new Error('No cards to cash in.');
      const ev = evaluate(cards, st.charms); const pay = townPay(ev);
      st.pocket = st.pocket.filter(c => !ev.used.includes(c.id)); st.credits.push(...pay);
      const key = 'town:' + ev.name; statsC().cashed[key] = (statsC().cashed[key] || 0) + 1;
      A.log(st, `Cashed in ${ev.desc.toLowerCase()} for ${pay.join(' and ')} credit${pay.length > 1 ? 's' : ''}.`);
      st.fx.push({ k: 'cashin', ev, pay }); return true;
    }
    if (a.t === 'trade') {
      if (st.phase !== 'town') throw new Error('Trade at the counter in town.');
      const T_ = st.town;
      if (a.svc) {
        const V = C.SERVICES[a.svc]; if (!V) throw new Error('no such trade');
        if (a.svc === 'doctor') { const o = st.crew.find(x => x.id === a.who && x.status === 'ok'); if (!o || o.hp >= o.maxHp) throw new Error('Pick a hurt rider.'); spend(st, V.tier); o.hp = o.maxHp; }
        else if (a.svc === 'remove') { const c = st.deck.find(x => x.id === a.cid); if (!c) throw new Error('Pick a card in your deck.'); if (st.deck.length <= C.SHOP.minDeck) throw new Error(`Keep at least ${C.SHOP.minDeck} cards in the deck.`); spend(st, V.tier); st.deck.splice(st.deck.indexOf(c), 1); }
        else if (a.svc === 'upgrade') { const c = st.deck.concat(st.pocket).find(x => x.id === a.cid); if (!c || !isTrick(c) || c.up) throw new Error('Pick a trick that isn\'t upgraded yet.'); spend(st, V.tier); c.up = true; }
        else if (a.svc === 'bribe') { spend(st, V.tier); st.heat = A.clamp(st.heat - 15, 0, 100); }
        T_.traded.push(a.svc); return true;
      }
      const it = T_.stock[a.i]; if (!it || it.sold) throw new Error('sold out');
      spend(st, it.tier);
      if (it.charm) st.charms.push(it.charm); else giveGear(st, it.k, a.who);
      it.sold = true; T_.traded.push(it.charm || it.k); return true;
    }
    if (a.t === 'burn' || a.t === 'practise') {
      if (st.phase !== 'hideout') throw new Error('At the hideout.');
      const H = st.hideout, c = st.deck.find(x => x.id === a.cid);
      if (a.t === 'burn') { if (H.burnt) throw new Error('One card a stay.'); if (!c) throw new Error('Pick a card in your deck.'); if (st.deck.length <= C.SHOP.minDeck) throw new Error(`Keep at least ${C.SHOP.minDeck} cards.`); st.deck.splice(st.deck.indexOf(c), 1); H.burnt = true; return true; }
      if (!(H.practice > 0)) throw new Error('Lie low a day to practise a card.'); if (!c || c.up) throw new Error('Pick a card that isn\'t upgraded.'); c.up = true; H.practice--; return true;
    }
    return false;
  }
  function finishSpoils(st) { if (st.spoils && !st.spoils.cards.length && !st.spoils.charm) st.spoils = null; return true; }
  function giveGear(st, k, who) {
    const A = E(), o = who ? st.crew.find(x => x.id === who && x.status === 'ok') : null;
    if (who && !o) throw new Error('who?');
    if (o) { if (!A.giveGear(o, k)) throw new Error(`${o.name.split(' ')[0]} can't carry more.`); }
    else st.stash.push(A.mkGear(k));
  }

  const Deck = { mkCard, startDeck, evaluate, made, townPay, scenePay, begin, draw, tick, onAlarm, onDown, whyNot, order, end, EFFECT, cost, vals, name, text, rarity, corner, kindOf, isTrick, def, fitsMode,
    rollSpoils, rollStock, creditFor, apply, resetAlarm, RANKS, RSHORT };
  if (typeof module !== 'undefined' && module.exports) module.exports = Deck; else root.OTDeck = Deck;
})(typeof window !== 'undefined' ? window : globalThis);
