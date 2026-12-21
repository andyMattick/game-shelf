/* Iron Fronts — the bots. botAction(state, power) hands the bot fog(state, power) (the dice seed zeroed, the other
 * bots' personalities hidden) and returns one action. Bots never touch the game's dice: every "what if" battle uses a
 * private seeded sequence. Each bot has a secret personality (how bold it is, what it likes to buy), revealed at the
 * end of the game. How they think:
 *  - Buy: infantry where a front is under threat, a mix of artillery, tanks and planes by personality; navies and
 *    transports where the sea matters (more ships when the enemy fleet nearby is stronger).
 *  - Combat move: every reachable enemy territory and fleet is scored (its value, victory cities, capitals, the units
 *    it would kill) against a quick simulation of the battle; units are added until the odds are good enough.
 *    Transports load troops, sail and land them on enemy shores (islands, coasts) when the landing can win.
 *  - Battles: fight on while the odds hold, pull back when they turn.
 *  - Non-combat: land every plane, feed the threatened fronts and the capital, bring the rear forward, keep the fleet
 *    together, and stage loaded transports for next turn.
 *  - Placement: new units go to the factories nearest the danger. */
(function (root) {
  'use strict';
  const E = root.IFE || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const { K, KINDS } = E;
  const isLand = E.isLand, isAir = E.isAir, isSea = E.isSea, fights = E.fights;

  // need: the odds an attack must reach; full: the odds at which a bot stops adding units (see planCombat). The Anvil's
  // full is 0.86, not 0.97: stacking to 97% made its attacks nearly free and it won 60-73% of Eastern wars (Dec 20, 2026)
  const PERSONAS = {
    // the Axis
    blitz: { team: 'axis', th: ['eastern', 'pacific'], name: 'the Blitz', blurb: 'Buys tanks and planes and attacks everywhere at fair odds.', need: 0.6, w: { inf: 1, art: 0.8, tank: 1.6, ftr: 0.9, bmb: 0.4 }, navy: 0.8, deep: 1.3 },
    anvil: { team: 'axis', th: ['eastern'], name: 'the Anvil', blurb: 'Masses infantry and artillery and only strikes with crushing odds.', need: 0.8, full: 0.86, w: { inf: 2, art: 1.4, tank: 0.7, ftr: 0.5, bmb: 0.2 }, navy: 0.5, deep: 0.9 },
    hawk: { team: 'axis', th: ['eastern', 'pacific'], name: 'the Air Marshal', blurb: 'Builds an air force and hits from far away.', need: 0.68, w: { inf: 1.2, art: 0.7, tank: 0.8, ftr: 1.6, bmb: 0.9 }, navy: 0.9, deep: 1.1 },
    island: { team: 'axis', th: ['pacific'], name: 'the Island Hopper', blurb: 'Fills the sea with transports and takes island after island.', need: 0.66, w: { inf: 1.6, art: 0.8, tank: 0.6, ftr: 0.9, bmb: 0.3 }, navy: 1.2, tpt: 1.6, deep: 1.2 },
    // the Allies
    wall: { team: 'allies', th: ['eastern', 'pacific'], name: 'the Wall', blurb: 'Buys infantry by the thousand and only counterattacks sure things.', need: 0.8, w: { inf: 2.2, art: 1, tank: 0.6, ftr: 0.6, bmb: 0.2 }, navy: 0.9, deep: 0.8 },
    hammer: { team: 'allies', th: ['eastern', 'pacific'], name: 'the Hammer', blurb: 'Counterattacks hard with tanks and retakes every city it can.', need: 0.62, w: { inf: 1.3, art: 1, tank: 1.5, ftr: 0.8, bmb: 0.3 }, navy: 1, deep: 1.2 },
    arsenal: { team: 'allies', th: ['eastern', 'pacific'], name: 'the Arsenal', blurb: 'Out-builds the enemy: planes, carriers and a steady stream of reinforcements.', need: 0.7, w: { inf: 1.5, art: 0.9, tank: 0.9, ftr: 1.4, bmb: 0.5 }, navy: 1.3, tpt: 1.2, deep: 1 }
  };
  // how often each (hidden) personality sends a decoy order in simultaneous rounds, when the enemy has codebreakers
  const BLUFF = { blitz: 0.15, anvil: 0.1, hawk: 0.3, island: 0.25, wall: 0.1, hammer: 0.2, arsenal: 0.3 };
  const persona = (st, pw) => PERSONAS[E.controller(st, pw).persona] || (E.team(st, pw) === 'axis' ? PERSONAS.blitz : PERSONAS.wall);

  // ---------- a private dice sequence for "what if" battles ----------
  function lcg(seed) { let x = (seed * 2654435761) >>> 0 || 1; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; }
  const hash = (...xs) => { let h = 2166136261; for (const x of xs) { h = Math.imul(h ^ (x | 0), 16777619); h ^= h >>> 13; } return (h >>> 0); };
  // a quick battle: att and def are arrays of kinds (bb twice for its two hits); land: does the attacker need a land unit left
  const ORDER_A = ['tpt', 'inf', 'art', 'tank', 'sub', 'dd', 'ftr', 'cru', 'bmb', 'cv', 'bb'];
  const costOf = k => K[k].cost;
  function simBattle(att, def, o, seed, trials) {
    o = o || {}; const rnd = lcg(seed || 7), T = trials || 40, res = { win: 0, aLoss: 0, dLoss: 0, rounds: 0 };
    const sortA = a => a.sort((x, y) => (x === 'tpt') - (y === 'tpt') || costOf(x) - costOf(y));
    for (let n = 0; n < T; n++) {
      let A = sortA(att.slice()), D = sortA(def.filter(k => k !== 'aa'));
      let aBB = A.filter(k => k === 'bb').length, dBB = D.filter(k => k === 'bb').length;
      const aa = o.aa || 0; let r = 0, aL = 0, dL = 0;
      if (aa && !o.sea) { const planes = A.filter(k => isAir(k)).length; let h = 0; for (let i = 0; i < Math.min(planes, aa * 3); i++) if (rnd() < 1 / 6) h++; for (let i = 0; i < h; i++) { const j = A.findIndex(k => isAir(k)); if (j < 0) break; aL += costOf(A[j]); A.splice(j, 1); } }
      let bomb = o.bombard || 0;
      while (A.some(k => fights(k)) && D.some(k => fights(k)) && r < 8) {
        r++;
        let art = A.filter(k => k === 'art').length, ha = bomb; bomb = 0;
        for (const k of A) { let v = K[k].att; if (k === 'inf' && art > 0) { v = 2; art--; } if (rnd() * 6 < v) ha++; }
        let hd = 0; for (const k of D) if (rnd() * 6 < K[k].def) hd++;
        const take = (L, h, bbs, keepLand) => {
          let lost = 0; while (h > 0 && bbs > 0) { h--; bbs--; }
          while (h > 0 && L.length) {
            let j = 0; if (keepLand && L.length > 1) { const land = L.filter(k => isLand(k)).length; if (land === 1 && isLand(L[0])) j = 1; }
            lost += costOf(L[j]); L.splice(j, 1); h--;
          }
          return [lost, bbs];
        };
        let x; x = take(D, ha, dBB, false); dL += x[0]; dBB = x[1]; x = take(A, hd, aBB, !o.sea); aL += x[0]; aBB = x[1];
        if (o.retreatAfter && r >= o.retreatAfter) break;
      }
      const won = !D.some(k => fights(k)) && A.some(k => fights(k)) && (o.sea || A.some(k => isLand(k)));
      if (won) res.win++; res.aLoss += aL; res.dLoss += dL; res.rounds += r;
    }
    res.win /= T; res.aLoss /= T; res.dLoss /= T; res.rounds /= T;
    return res;
  }
  const kindsOf = list => { const out = []; for (const u of list) { out.push(u.k); } return out; };

  // ---------- reading the board ----------
  function ctx(st, pw) {
    if (st._bctx && st._bctx.v === st.v && st._bctx.pw === pw) return st._bctx;
    const b = E.B(st), N = b.N, NL = b.NL, T = b.T;
    const c = { v: st.v, pw, b, N, NL, T, per: persona(st, pw), wx: E.wxSet(st) };
    c.at = N.map((_, x) => E.unitsAt(st, x));
    c.enemyLand = N.map((n, x) => !n.sea && E.isEnemy(st, st.own[x], pw));
    // distance from every node to the nearest enemy land (over land and sea alike)
    c.front = N.map((_, x) => { let d = 99; for (let y = 0; y < NL; y++) if (c.enemyLand[y]) d = Math.min(d, b.DA[x][y]); return d; });
    c.frontL = N.map((n, x) => { if (n.sea) return 99; let d = 99; for (let y = 0; y < NL; y++) if (c.enemyLand[y] && b.DL[x][y] < d) d = b.DL[x][y]; return d; });
    // what the enemy could throw at each place next turn (in "attack points": the sum of attack values)
    c.threat = new Array(N.length).fill(0); c.threatU = N.map(() => []);
    for (const u of st.u) {
      if (!E.isEnemy(st, u.pw, pw) || u.on != null) continue;
      const k = u.k, m = K[k].mv;
      if (isLand(k)) { if (k === 'aa') continue; for (let y = 0; y < NL; y++) if (b.DL[u.at] && b.DL[u.at][y] <= m) { c.threat[y] += K[k].att; c.threatU[y].push(k); } }
      else if (isAir(k)) { const r = k === 'ftr' ? 2 : 3; for (let y = 0; y < N.length; y++) if (b.DA[u.at][y] <= r) { c.threat[y] += K[k].att; c.threatU[y].push(k); } }
      else if (isSea(k)) {
        for (let y = 0; y < N.length; y++) if (N[y].sea && b.DS[u.at] && b.DS[u.at][y] <= 2) { c.threat[y] += K[k].att; c.threatU[y].push(k); }
        if (k === 'tpt') { const cargo = st.u.filter(q => q.on === u.id); for (let y = 0; y < NL; y++) if (N[y].adj.some(z => N[z].sea && b.DS[u.at] && b.DS[u.at][z] <= 2)) for (const q of cargo) { c.threat[y] += K[q.k].att; c.threatU[y].push(q.k); } }
      }
    }
    // simultaneous rounds: enemy orders the codebreakers cracked count in full against the place they go to
    if (st.intelThreat) for (const x in st.intelThreat) for (const k of st.intelThreat[x]) { c.threat[+x] += K[k].att; c.threatU[+x].push(k); }
    c.defOf = x => c.at[x].filter(u => E.friendly(st, u.pw, pw) && u.on == null && (N[x].sea ? !isLand(u.k) : !isSea(u.k)));
    c.capital = E.capitalOf(st, pw);
    c.importance = N.map((n, x) => n.sea ? 0 : (x === c.capital ? 40 : 0) + (st.fac[x] ? 8 : 0) + (n.vc ? 10 : 0) + n.value * 2 + 1);
    Object.defineProperty(st, '_bctx', { value: c, enumerable: false, configurable: true, writable: true });
    return c;
  }
  // how badly a place needs more defenders: the chance it falls to what the enemy can bring
  function danger(st, c, x, extra) {
    const def = kindsOf(c.defOf(x)).concat(extra || []), att = c.threatU[x];
    if (!att.length) return 0;
    const aa = c.at[x].filter(u => u.k === 'aa' && u.pw === c.pw).length;
    return simBattle(att, def, { aa, sea: c.N[x].sea }, hash(st.gid, st.round, x, def.length), 16).win;
  }

  // ======================= the decision =======================
  function botAction(real, pw) { return think(E.fog(real, pw), pw); }
  function think(st, pw) {
    if (st.mc) return st.mc.who.includes(st.ctrl[pw]) ? mineReply(st, pw) : null;   // a mine check
    if (st.sr) return simThink(st, pw);   // simultaneous rounds
    const b = st.battle;
    if (b && b.stage === 'need' && E.actor(st) === pw) return { t: 'cas', pick: E.autoPick(st, b, b.need[0]) };
    if (b && b.stage === 'ddecide' && E.actor(st) === pw) {   // Take turns: the defender holds or pulls back (Dec 12)
      const D = E.sideUnits(st, b, 'D').filter(u => u.k !== 'aa'), A = E.sideUnits(st, b, 'A').filter(u => u.k !== 'aa');
      const sim = simBattle(kindsOf(D), kindsOf(A), { sea: E.nodes(st)[b.at].sea }, hash(st.gid, b.at, b.round, D.length, 9), 30);
      return holdOn(st, b, pw, sim) || !E.isLegal(st, pw, { t: 'retreat' }) ? { t: 'fight' } : { t: 'retreat' };
    }
    if (st.step === 'react' && st.sig && st.sig.reactor === pw && E.actor(st) === pw) return planReact(st, ctx(st, pw));
    if (st.turn !== pw) return null;
    const c = ctx(st, pw);
    if (st.step === 'buy' && E.pickFor(st, E.team(st, pw)) === pw) return { t: 'pick', keep: freePick(st, pw) };
    if (st.step === 'buy') { const card = st.ev && st.ev.hand.find(h => E.isLegal(st, pw, { t: 'play', id: h.id })); if (card) return { t: 'play', id: card.id }; return { t: 'buyAll', cart: planBuy(st, c) }; }
    if (st.step === 'orders') return planOrders(st, c);
    if (st.step === 'combat') return withMine(st, c, planCombat(st, c)) || { t: 'next' };
    if (st.step === 'battle') return planBattle(st, c);
    if (st.step === 'noncombat') return withMine(st, c, planNonCombat(st, c)) || turnWire(st, c) || { t: 'next' };
    if (st.step === 'place') return planPlace(st, c) || { t: 'next' };
    return { t: 'next' };
  }

  // ---------- buying ----------
  function planBuy(st, c) {
    const pw = c.pw, P = E.POW(st)[pw], per = c.per, N = c.N;
    let money = st.money[pw]; const cart = {};
    const buy = (k, n) => { n = Math.min(n, Math.floor(money / K[k].cost)); if (n <= 0) return 0; cart[k] = (cart[k] || 0) + n; money -= n * K[k].cost; return n; };
    const allowed = k => !P.buys || P.buys.includes(k);
    // where units can be placed
    let landCap = 0, seaCap = 0; const facs = [];
    for (let x = 0; x < c.NL; x++) if (st.own[x] === pw && st.fac[x]) { facs.push(x); landCap += E.placeLimit(st, x); if (c.b.coastal[x]) seaCap += E.placeLimit(st, x); }
    if (P.noFactory) { landCap = 0; for (let x = 0; x < c.NL; x++) if (st.own[x] === pw) landCap += 2; }
    const held = E.tot(st.held[pw]); landCap = Math.max(0, landCap - held);
    // Signals: a codebreakers' hut early on, and a new cipher when the enemy reads us too well
    if (st.sig) {
      const coin = lcg(hash(st.gid, st.round, pw, 17))();
      if (st.round <= 4 && money >= 30 && coin < (per.hut != null ? per.hut : 0.45) && !E.specialError(st, pw, 'hut', 1)) { cart.hut = 1; money -= E.XCOST.hut; }
      const theirs = Math.max(0, ...E.POW(st).filter(p => E.isEnemy(st, p.id, pw)).map(p => st.sig.lvl[p.id]));
      if ((theirs >= 4 || (theirs === 3 && coin < 0.3)) && money >= 24 && !E.specialError(st, pw, 'cipher', 1)) { cart.cipher = 1; money -= E.XCOST.cipher; }
    }
    if (!landCap) return cart;
    // 1. danger at home: infantry first where a factory or the capital could fall
    let worst = 0; for (const f of (P.noFactory ? [] : facs)) worst = Math.max(worst, danger(st, c, f) * (f === c.capital ? 1.5 : 1));
    if (c.capital >= 0 && st.own[c.capital] === pw) worst = Math.max(worst, danger(st, c, c.capital) * 1.5);
    let slots = landCap;
    if (worst > 0.35 && allowed('inf')) { const n = Math.min(slots, Math.ceil(money / 3 * Math.min(1, worst))); slots -= buy('inf', n); }
    // 2. the sea: transports and warships where we have coastal factories and the sea matters
    const naval = c.T.id === 'pacific' || P.navy;
    if (naval && seaCap > 0 && slots > 0) {
      const myFleet = st.u.filter(u => u.pw === pw && isSea(u.k) && u.k !== 'tpt').reduce((s, u) => s + K[u.k].def, 0);
      const theirFleet = st.u.filter(u => E.isEnemy(st, u.pw, pw) && isSea(u.k) && u.k !== 'tpt').reduce((s, u) => s + K[u.k].att, 0);
      const tpts = st.u.filter(u => u.pw === pw && u.k === 'tpt').length;
      const wantT = Math.round((P.tptWant || 2) * (per.tpt || 1));
      let shipSlots = Math.min(slots, seaCap);
      const rnd = lcg(hash(st.gid, st.round, pw, 3));
      if (myFleet < theirFleet * 0.9 * (per.navy || 1) && shipSlots > 0) {
        const pick = rnd() < 0.4 && allowed('cv') && money >= 24 ? 'cv' : rnd() < 0.5 && allowed('dd') ? 'dd' : allowed('sub') ? 'sub' : null;
        if (pick) { const n = buy(pick, 1); shipSlots -= n; slots -= n; if (pick === 'cv' && n && allowed('ftr')) { const m = buy('ftr', Math.min(slots, 1)); slots -= m; } }
      }
      if (tpts < wantT && shipSlots > 0 && allowed('tpt')) { const n = buy('tpt', Math.min(shipSlots, wantT - tpts, 2)); shipSlots -= n; slots -= n; if (n) { const m = buy('inf', Math.min(slots, n * 2)); slots -= m; } }
      if (money > 40 && shipSlots > 0 && rnd() < 0.35 * (per.navy || 1)) { const pick = allowed('cv') && rnd() < 0.5 ? 'cv' : allowed('cru') ? 'cru' : 'dd'; const n = buy(pick, 1); slots -= n; }
    }
    // 3. the rest by personality: a balanced army, cheap units when slots are short
    const w = Object.assign({}, per.w);
    for (const k of Object.keys(w)) if (!allowed(k)) delete w[k];
    if (!Object.keys(w).length) w.inf = 1;
    const rnd = lcg(hash(st.gid, st.round, pw, 9));
    let guard = 60;
    while (slots > 0 && money >= 3 && guard-- > 0) {
      // keep at most one plane per 4 slots, artillery not above infantry
      const list = Object.keys(w).filter(k => K[k].cost <= money);
      if (!list.length) break;
      const cheap = money / slots < 4.5;
      let tw = 0; const ws = list.map(k => { let v = w[k]; if (cheap && K[k].cost > 4) v *= 0.25; if (k === 'art' && (cart.art || 0) >= (cart.inf || 0)) v *= 0.2; if (isAir(k) && (cart.ftr || 0) + (cart.bmb || 0) >= Math.max(1, landCap / 4)) v *= 0.1; tw += v; return v; });
      let r = rnd() * tw, k = list[0]; for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) { k = list[i]; break; } }
      if (buy(k, 1)) slots--; else break;
    }
    return cart;
  }

  // ---------- combat moves ----------
  // which of my units could reach x this turn for a battle (with the move that would bring each one)
  function attackersFor(st, c, x) {
    const pw = c.pw, N = c.N, out = [];
    for (const u of st.u) {
      if (u.pw !== pw || u.on != null || u.at === x || E.mvLeft(u) < 1 || u.k === 'aa' || u.k === 'tpt' || u.raid) continue;
      if (st.step === 'combat' && c.at[u.at].some(q => E.isEnemy(st, q.pw, pw))) continue;
      if (isLand(u.k) && N[x].sea) continue;
      if (isSea(u.k) && !N[x].sea) continue;
      const d = c.b.DA[u.at][x]; if (d > E.mvLeft(u)) continue;
      if (c.wx.size && (isAir(u.k) ? c.wx.has(u.at) || c.wx.has(x) : c.wx.has(u.at) && !c.wx.has(x))) continue;
      if (isLand(u.k) && (N[u.at].sea || c.b.DL[u.at][x] > E.mvLeft(u))) continue;
      out.push(u);
    }
    return out;
  }
  function scoreTarget(st, c, x) {
    const N = c.N, n = N[x], pw = c.pw;
    if (n.sea) return c.at[x].filter(u => E.isEnemy(st, u.pw, pw)).reduce((s, u) => s + K[u.k].cost, 0) * 0.6 + 2;
    let v = n.value * 3 + (n.vc ? 10 : 0) + (st.fac[x] ? 6 : 0);
    const P = E.POW(st);
    for (const p of P) if (E.capitalOf(st, p.id) === x && E.isEnemy(st, p.id, pw)) v += 60;
    v += c.at[x].filter(u => E.isEnemy(st, u.pw, pw) && u.on == null).reduce((s, u) => s + K[u.k].cost, 0) * 0.35;
    // taking land next to more enemy land: worth a bit more (opens the way), unless we can't hold it
    return v;
  }
  // with sealed orders, a bot keeps to the targets it named (calling an attack off is free); only an enemy capital is
  // worth the level that loose orders cost
  let ALLOW = null;   // simultaneous rounds: while a bot plans its chosen targets again, only those may be attacked
  function allowedTargets(st, pw) {
    if (ALLOW) return ALLOW;
    const s = st.sig; if (!s || !s.sealed || s.dev || st.step !== 'combat' || !s.orders) return null;
    const ok = new Set(s.orders.map(o => o.to));
    for (const p of E.POW(st)) if (E.isEnemy(st, p.id, pw)) { const cap = E.capitalOf(st, p.id); if (cap >= 0) ok.add(cap); }
    return ok;
  }
  function planCombat(st, c) {
    const pw = c.pw, N = c.N, per = c.per, allow = allowedTargets(st, pw);
    const amph = planLanding(st, c, allow); if (amph) return amph;
    let best = null;
    for (let x = 0; x < N.length; x++) {
      if (allow && !allow.has(x)) continue;
      const foes = c.at[x].filter(u => E.isEnemy(st, u.pw, pw) && u.on == null);
      const enemyLand = !N[x].sea && c.enemyLand[x];
      if (!foes.length && !enemyLand) continue;
      if (N[x].sea && !foes.length) continue;
      if (!N[x].sea && E.restricted(st, pw, x)) continue;
      // empty enemy land: walk (or drive) in with the least we can spare
      const here = c.at[x].filter(u => u.pw === pw && u.on == null);
      if (here.some(u => u.raid)) continue;
      if (!N[x].sea && !foes.some(u => fights(u.k))) {
        if (here.some(u => isLand(u.k))) continue;
        const cand = attackersFor(st, c, x).filter(u => isLand(u.k)).sort((a, b) => spare(st, c, a) - spare(st, c, b) || a.id - b.id);
        for (const u of cand) {
          const sc = scoreTarget(st, c, x) - danger(st, c, x, [u.k]) * scoreTarget(st, c, x) * 0.5 - (u.at === c.capital ? 8 : 0);
          if (sc > 1 && (!best || sc > best.sc)) { const a = { t: 'move', from: u.at, to: x, ids: [u.id] }; if (E.isLegal(st, pw, a)) { best = { sc, a }; break; } }
        }
        continue;
      }
      const cand = attackersFor(st, c, x);
      if (!cand.length && !here.length) continue;
      const def = kindsOf(foes.filter(u => !(N[x].sea && isLand(u.k)))).concat(N[x].sea ? [] : reinforcements(st, c, x));
      const aa = N[x].sea ? 0 : foes.filter(u => u.k === 'aa').length;
      // add attackers cheapest-to-risk first until the odds are good
      cand.sort((a, b) => order(a, c, st) - order(b, c, st));
      const chosen = here.slice(); let sim = null;
      const val = scoreTarget(st, c, x);
      const trySim = () => simBattle(kindsOf(chosen.filter(u => !(N[x].sea ? isLand(u.k) : isSea(u.k)))), def, { aa, sea: N[x].sea }, hash(st.gid, st.round, x, chosen.length), 36);
      sim = chosen.length ? trySim() : { win: 0, aLoss: 0, dLoss: 0 };
      for (const u of cand) {
        // stop adding attackers once the odds reach the personality's "full" (default: its need + 0.18, at most 0.97)
        if (sim.win >= Math.min(0.97, per.full || per.need + 0.18)) break;
        if (st.step === 'combat' && isAir(u.k) && !E.canLandWithin(st, pw, x, u.k, E.mvLeft(u) - c.b.DA[u.at][x])) continue;
        if (spare(st, c, u) > 0.85 && u.at === c.capital) continue;
        if (isLand(u.k) && lastGuard(st, c, u.at, chosen)) continue;
        chosen.push(u); sim = trySim();
      }
      if (!N[x].sea && !chosen.some(u => isLand(u.k))) { if (!(sim.dLoss > 6 && sim.aLoss < sim.dLoss * 0.6)) continue; }
      if (sim.win < per.need && !(here.length && sim.win > 0.3)) continue;
      // what we risk at home by sending them
      let risk = 0; const from = new Set(chosen.filter(u => !here.includes(u)).map(u => u.at));
      for (const y of from) { if (N[y].sea) continue; const leaving = chosen.filter(u => u.at === y).map(u => u.k); const stay = kindsOf(c.defOf(y)).filter((k, i, arr) => true); const left = stay.slice(); for (const k of leaving) { const j = left.indexOf(k); if (j >= 0) left.splice(j, 1); } const d1 = c.threatU[y].length ? simBattle(c.threatU[y], left, { sea: false }, hash(st.gid, y, left.length), 12).win : 0; risk += d1 * c.importance[y] * 0.8; }
      const sc = sim.win * val + sim.dLoss * 0.9 - sim.aLoss * (per.need > 0.75 ? 1.1 : 0.8) - risk;
      if (sc > 0 && (!best || sc > best.sc)) {
        // the first move: the biggest group from one place
        const groups = {}; for (const u of chosen) if (!here.includes(u)) (groups[u.at] || (groups[u.at] = [])).push(u);
        const keys = Object.keys(groups).sort((a, b2) => groups[b2].length - groups[a].length);
        for (const y of keys) {
          // land units and planes go separately (their paths differ)
          const g = groups[y], land = g.filter(u => !isAir(u.k)), air = g.filter(u => isAir(u.k));
          for (const part of [land, air]) {
            if (!part.length) continue;
            // infantry and artillery can't move as far as tanks: split by range
            const r1 = part.filter(u => isAir(u.k) || E.mvLeft(u) >= c.b.DA[u.at][x]);
            const a = { t: 'move', from: +y, to: x, ids: r1.map(u => u.id) };
            let ok = E.isLegal(st, pw, a);
            if (!ok) { for (const u of r1) { const a1 = { t: 'move', from: +y, to: x, ids: [u.id] }; if (E.isLegal(st, pw, a1)) { best = { sc, a: a1 }; break; } } if (best && best.sc === sc) break; continue; }
            best = { sc, a }; break;
          }
          if (best && best.sc === sc) break;
        }
      }
    }
    if (best) return best.a;
    // strategic bombing of a factory in reach, if nothing better
    if (st.opts.bombing) for (const u of st.u) {
      if (u.pw !== pw || u.k !== 'bmb' || u.mv || c.at[u.at].some(q => E.isEnemy(st, q.pw, pw))) continue;
      for (let x = 0; x < c.NL; x++) if (c.enemyLand[x] && st.fac[x] && c.b.DA[u.at][x] <= 3 && !c.at[x].some(q => q.pw === pw) && (!allow || allow.has(x))) { const guns = c.at[x].filter(q => q.k === 'aa').length; if (guns > 1) continue; const a = { t: 'move', from: u.at, to: x, ids: [u.id], raid: true }; if (E.isLegal(st, pw, a) && st.money[st.own[x]] > 4) return a; }
    }
    return null;
  }
  // simultaneous rounds: the defenders move while we do, and they reinforce the places they think we will attack.
  // A share of the enemy troops that could step into x this round (the strongest defenders first) is counted with
  // the defenders, so an attack is planned big enough to win against what will most likely be there.
  const REINF = { share: 0.4 };
  function reinforcements(st, c, x) {
    if (!st.simRound) return [];
    if (!c.reinf) c.reinf = {};
    if (c.reinf[x]) return c.reinf[x];
    const b = c.b, cand = [];
    for (const u of st.u) {
      if (!E.isEnemy(st, u.pw, c.pw) || u.on == null && false || u.on != null || u.at === x || u.k === 'aa' || u.cm) continue;
      if (isLand(u.k)) { if (b.DL[u.at] && b.DL[u.at][x] <= K[u.k].mv && !c.N[u.at].sea) cand.push(u.k); }
      else if (u.k === 'ftr' && b.DA[u.at][x] <= 2) cand.push(u.k);
    }
    cand.sort((a, b2) => K[b2].def - K[a].def);
    return (c.reinf[x] = cand.slice(0, Math.ceil(cand.length * REINF.share)));
  }
  // simultaneous rounds: a victory city, factory or capital the enemy could walk into keeps at least one land unit
  // (while we march out, the enemy marches in)
  const guarded = (st, c, x) => !!st.simRound && !c.N[x].sea && st.own[x] === c.pw && (c.N[x].vc || st.fac[x] || x === c.capital) && c.threatU[x].some(k => isLand(k));
  function lastGuard(st, c, x, chosen) {
    if (!guarded(st, c, x)) return false;
    return c.at[x].filter(q => q.pw === c.pw && isLand(q.k) && q.k !== 'aa' && q.on == null && !chosen.includes(q)).length <= 1;
  }
  // how much a unit is needed where it stands (0: free to go, 1: holding something that could fall)
  function spare(st, c, u) { if (c.N[u.at].sea) return 0; const d = c.threatU[u.at].length ? 1 : 0; return d * Math.min(1, c.importance[u.at] / 20); }
  function order(u, c, st) { const base = { inf: 0, art: 1, tank: 3, ftr: 4, bmb: 5, sub: 1, dd: 2, cru: 4, cv: 6, bb: 5 }[u.k] || 3; return base + spare(st, c, u) * 4 + (u.at === c.capital ? 3 : 0); }

  // ---------- amphibious landings ----------
  function planLanding(st, c, allow) {
    const pw = c.pw, N = c.N, b = c.b, per = c.per;
    const my = st.u.filter(u => u.pw === pw && u.k === 'tpt' && !u.ul);
    if (!my.length) return null;
    let best = null;
    for (const t of my) {
      const cargo = st.u.filter(q => q.on === t.id);
      if (c.at[t.at].some(q => E.isEnemy(st, q.pw, pw) && isSea(q.k) && q.k !== 'tpt' && q.k !== 'sub')) continue;
      // troops it could pick up where it is now
      const pick = [];
      if (cargo.length < 2) for (const y of N[t.at].adj) if (!N[y].sea && st.own[y] === pw) for (const q of c.at[y]) if (q.pw === pw && isLand(q.k) && q.k !== 'aa' && E.mvLeft(q) > 0 && !q.cm && spare(st, c, q) < 0.8) pick.push(q);
      pick.sort((a, b2) => (a.k === 'inf' ? 0 : 1) - (b2.k === 'inf' ? 0 : 1) || order(a, c, st) - order(b2, c, st));
      // zones it can reach
      for (let z = c.NL; z < N.length; z++) {
        if (b.DS[t.at][z] > E.mvLeft(t)) continue;
        if (z !== t.at && !E.findPath(st, pw, t.at, z, 'sea', E.mvLeft(t), {})) continue;
        if (c.at[z].some(q => E.isEnemy(st, q.pw, pw) && isSea(q.k) && q.k !== 'tpt' && q.k !== 'sub')) continue;
        if (z !== t.at && minedFor(st, c, z)) continue;
        for (const x of N[z].adj) {
          if (N[x].sea || !c.enemyLand[x] || E.restricted(st, pw, x) || (allow && !allow.has(x))) continue;
          const load = cargo.slice(); const extra = [];
          for (const q of pick) { if (load.length + extra.length >= 2) break; if (q.k !== 'inf' && load.concat(extra).some(r => r.k !== 'inf')) continue; extra.push(q); }
          const troops = load.concat(extra); if (!troops.length) continue;
          const foes = c.at[x].filter(q => E.isEnemy(st, q.pw, pw) && q.on == null && fights(q.k));
          // planes and other attackers that could join
          const helpers = attackersFor(st, c, x).filter(u => isAir(u.k) && E.canLandWithin(st, pw, x, u.k, E.mvLeft(u) - b.DA[u.at][x])).slice(0, 4);
          const bomb = c.at[z].filter(q => q.pw === pw && (q.k === 'cru' || q.k === 'bb')).length;
          const att = kindsOf(troops).concat(kindsOf(helpers));
          const sim = foes.length ? simBattle(att, kindsOf(foes), { bombard: bomb ? 1 : 0, aa: c.at[x].filter(q => q.k === 'aa' && E.isEnemy(st, q.pw, pw)).length }, hash(st.gid, x, z, t.id), 30) : { win: 1, aLoss: 0, dLoss: 0 };
          if (sim.win < per.need) continue;
          const sc = sim.win * scoreTarget(st, c, x) * (per.deep || 1) - sim.aLoss * 0.6 - danger(st, c, x, kindsOf(troops)) * 4;
          if (sc > 2 && (!best || sc > best.sc)) best = { sc, t, z, x, extra, troops };
        }
      }
    }
    if (!best) return null;
    const { t, z, x, extra } = best;
    if (extra.length) { const g = extra.filter(q => q.at === extra[0].at); const a = { t: 'move', from: g[0].at, to: t.at, ids: g.map(q => q.id) }; if (E.isLegal(st, pw, a)) return a; return null; }
    if (t.at !== z) { const a = { t: 'move', from: t.at, to: z, ids: [t.id] }; if (E.isLegal(st, pw, a)) return a; return null; }
    const ids = st.u.filter(q => q.on === t.id).map(q => q.id);
    const a = { t: 'move', from: z, to: x, ids }; if (E.isLegal(st, pw, a)) return a;
    return null;
  }

  // ---------- battles ----------
  function planBattle(st, c) {
    const b = st.battle; if (!b) return { t: 'next' };
    if (b.stage === 'start') return { t: 'fight' };
    if (b.stage !== 'decide') return { t: 'fight' };
    const N = c.N, A = E.sideUnits(st, b, 'A'), D = E.sideUnits(st, b, 'D');
    const sim = simBattle(kindsOf(A.filter(u => u.k !== 'aa')), kindsOf(D), { sea: N[b.at].sea }, hash(st.gid, b.at, b.round, A.length), 30);
    if (E.isLegal(st, c.pw, { t: 'retreat' }) && sim.win < 0.32 && sim.aLoss > sim.dLoss * 0.8) return { t: 'retreat' };
    return { t: 'fight' };
  }

  // ---------- non-combat moves ----------
  function planNonCombat(st, c) {
    const pw = c.pw, N = c.N, b = c.b;
    // 1. planes must land: the safest friendly spot near the front (or a carrier)
    for (const u of st.u) {
      if (u.pw !== pw || !isAir(u.k)) continue;
      const okHere = E.landingOK(st, pw, u.at, u.k, 0) && !(N[u.at].sea && !unitsFit(st, pw, u.at));
      if (okHere && u.mv === 0 && E.mvLeft(u) > 0) continue;   // fresh planes: moved below, with the rest
      if (okHere) continue;
      let bestY = null, bs = -1e9;
      for (let y = 0; y < N.length; y++) {
        if (b.DA[u.at][y] > E.mvLeft(u) || y === u.at) continue;
        const a = { t: 'move', from: u.at, to: y, ids: [u.id] }; if (!E.isLegal(st, pw, a)) continue;
        const s = -danger(st, c, y) * 10 - c.front[y] * 0.5 + (y === c.capital ? 2 : 0) + (N[y].sea ? 1 : 0);
        if (s > bs) { bs = s; bestY = a; }
      }
      if (bestY) return bestY;
    }
    // 2. transports: load troops for next turn, or take loaded ones toward a target
    const tm = planTransports(st, c); if (tm) return tm;
    // 3. land units: to where they are needed most
    const lm = planLandMoves(st, c); if (lm) return lm;
    // 4. warships: stay together, near our transports and coasts, or chase a weaker enemy fleet
    const sm = planFleet(st, c); if (sm) return sm;
    // 5. fresh planes: toward the front, where they can strike next turn
    for (const u of st.u) {
      if (u.pw !== pw || !isAir(u.k) || u.mv !== 0 || N[u.at].sea) continue;
      if (c.front[u.at] <= 2) continue;
      let bestY = null, bs = 0;
      for (let y = 0; y < c.NL; y++) { if (st.own[y] !== pw || b.DA[u.at][y] > E.mvLeft(u)) continue; const s = (c.front[u.at] - c.front[y]) - danger(st, c, y) * 6; if (s > bs) { const a = { t: 'move', from: u.at, to: y, ids: [u.id] }; if (E.isLegal(st, pw, a)) { bs = s; bestY = a; } } }
      if (bestY) return bestY;
    }
    return null;
  }
  const unitsFit = (st, pw, x) => { const here = E.unitsAt(st, x), deck = here.filter(u => u.k === 'cv' && E.friendly(st, u.pw, pw)).length * 2; return here.filter(u => u.k === 'ftr' && E.friendly(st, u.pw, pw)).length <= deck; };
  function planLandMoves(st, c) {
    const pw = c.pw, N = c.N, b = c.b;
    // need: how much each of our territories wants more defenders
    const need = N.map((n, x) => { if (n.sea || st.own[x] !== pw || E.restricted(st, pw, x)) return 0; const d = danger(st, c, x); return d * c.importance[x]; });
    let best = null;
    for (let x = 0; x < c.NL; x++) {
      if (st.own[x] !== pw) continue;
      const mov = c.at[x].filter(u => u.pw === pw && isLand(u.k) && E.mvLeft(u) > 0 && !u.cm && u.on == null);
      if (!mov.length) continue;
      const myNeed = need[x];
      for (const y of N[x].adj.concat(tankReach(st, c, x))) {
        if (N[y].sea || !E.friendly(st, st.own[y], pw) || y === x || E.restricted(st, pw, y)) continue;
        if (st.own[y] !== pw && !c.N[y].china && E.POW(st)[pw].stay) continue;
        // move toward the front, or to a place in more danger
        const gain = (need[y] - myNeed) + (c.frontL[x] - c.frontL[y]) * 3 + (c.front[x] - c.front[y]) * 1.5;
        if (gain <= 0.5) continue;
        // keep enough here if this place is in danger itself
        let keepN = myNeed > 5 ? Math.ceil(mov.length * 0.5) : (c.frontL[x] <= 1 ? Math.ceil(mov.length * 0.3) : 0);
        if (guarded(st, c, x) && !c.at[x].some(u => u.pw === pw && isLand(u.k) && u.k !== 'aa' && !mov.includes(u))) keepN = Math.max(keepN, 1);
        const reach = mov.filter(u => b.DL[x][y] <= E.mvLeft(u));
        const send = reach.slice(keepN); if (!send.length) continue;
        const sc = gain * send.length;
        if (!best || sc > best.sc) { const a = { t: 'move', from: x, to: y, ids: send.map(u => u.id) }; if (E.isLegal(st, pw, a)) best = { sc, a }; else { const a2 = { t: 'move', from: x, to: y, ids: send.filter(u => b.DL[x][y] <= 1).map(u => u.id) }; if (a2.ids.length && E.isLegal(st, pw, a2)) best = { sc, a: a2 }; } }
      }
    }
    return best && best.a;
  }
  const tankReach = (st, c, x) => { const out = []; for (let y = 0; y < c.NL; y++) if (c.b.DL[x][y] === 2) out.push(y); return out; };
  function planTransports(st, c) {
    const pw = c.pw, N = c.N, b = c.b;
    for (const t of st.u) {
      if (t.pw !== pw || t.k !== 'tpt' || t.ul || t.cm) continue;
      const cargo = st.u.filter(q => q.on === t.id);
      // pick up troops the coast can spare
      if (cargo.length < 2) {
        for (const y of N[t.at].adj) {
          if (N[y].sea || st.own[y] !== pw) continue;
          const can = c.at[y].filter(q => q.pw === pw && isLand(q.k) && q.k !== 'aa' && E.mvLeft(q) > 0 && !q.cm);
          if (!can.length) continue;
          const keep = danger(st, c, y) > 0.3 ? Math.ceil(can.length * 0.6) + 1 : (y === c.capital ? 3 : 0);
          const free = can.slice(keep).sort((a, b2) => (a.k === 'inf' ? 0 : 1) - (b2.k === 'inf' ? 0 : 1));
          const take = []; for (const q of free) { if (take.length + cargo.length >= 2) break; if (q.k !== 'inf' && cargo.concat(take).some(r => r.k !== 'inf')) continue; take.push(q); }
          if (take.length) { const a = { t: 'move', from: y, to: t.at, ids: take.map(q => q.id) }; if (E.isLegal(st, pw, a)) return a; }
        }
      }
      if (E.mvLeft(t) < 1) continue;
      // loaded: sail to a safe zone next to enemy shore; empty: sail to troops waiting on our coast
      let bestZ = null, bs = -1e9;
      for (let z = c.NL; z < N.length; z++) {
        if (b.DS[t.at][z] > E.mvLeft(t)) continue;
        const threat = c.threat[z], escort = c.at[z].filter(q => E.friendly(st, q.pw, pw) && isSea(q.k) && q.k !== 'tpt').reduce((s, q) => s + K[q.k].def, 0);
        let s = -Math.max(0, threat - escort) * 1.5;
        if (cargo.length) { let tg = 0; for (const x of N[z].adj) if (!N[x].sea && c.enemyLand[x] && !E.restricted(st, pw, x)) tg = Math.max(tg, scoreTarget(st, c, x) / (1 + c.at[x].filter(q => E.isEnemy(st, q.pw, pw) && fights(q.k)).length)); s += tg; s -= c.front[z] * 2; }
        else { let tr = 0; for (const x of N[z].adj) if (!N[x].sea && st.own[x] === pw) tr = Math.max(tr, c.at[x].filter(q => q.pw === pw && isLand(q.k) && q.k !== 'aa').length - (x === c.capital ? 4 : 1)); s += tr * 2 - c.front[z] * 0.5; }
        if (z === t.at) s += 0.5;
        if (z !== t.at && minedFor(st, c, z)) s -= 30;   // a minefield we know of, with no destroyer there
        if (s > bs) { bs = s; bestZ = z; }
      }
      if (bestZ != null && bestZ !== t.at) { const a = { t: 'move', from: t.at, to: bestZ, ids: [t.id] }; if (E.isLegal(st, pw, a)) return a; }
    }
    return null;
  }
  function planFleet(st, c) {
    const pw = c.pw, N = c.N, b = c.b;
    const ships = st.u.filter(u => u.pw === pw && isSea(u.k) && u.k !== 'tpt' && !u.cm && E.mvLeft(u) > 0);
    if (!ships.length) return null;
    // the rally point: our biggest group of transports, else the biggest fleet, else near our capital
    const score = N.map((n, z) => { if (!n.sea) return -1e9; const mine = c.at[z].filter(q => q.pw === pw); return mine.filter(q => q.k === 'tpt').length * 6 + mine.filter(q => isSea(q.k) && q.k !== 'tpt').reduce((s, q) => s + K[q.k].def, 0) - Math.max(0, c.threat[z] - 6) * 0.5; });
    for (const u of ships) {
      let bestZ = null, bs = score[u.at] + 0.5;
      for (let z = c.NL; z < N.length; z++) { if (z === u.at || b.DS[u.at][z] > E.mvLeft(u)) continue; if (score[z] > bs) { bs = score[z]; bestZ = z; } }
      if (bestZ != null) { const grp = c.at[u.at].filter(q => q.pw === pw && isSea(q.k) && q.k !== 'tpt' && !q.cm && E.mvLeft(q) >= b.DS[u.at][bestZ]); const a = { t: 'move', from: u.at, to: bestZ, ids: grp.map(q => q.id) }; if (E.isLegal(st, pw, a)) return a; }
    }
    return null;
  }

  // ---------- Signals: writing orders ----------
  // The bot plays its whole combat move through on a copy of what it can see, then writes the attacks it made as
  // orders (each group from where its units stand now), plus decoys. After the enemy's reaction it plans again,
  // keeping to the targets it named.
  const planCache = new Map();
  function makePlan(st, pw) {
    let s2 = JSON.parse(JSON.stringify(st)); s2.sig = null; s2.step = 'combat'; s2.log = []; s2.fxq = [];
    const origin = new Map(st.u.map(u => [u.id, u.at])), groups = new Map();
    for (let i = 0; i < 40; i++) {
      const a = planCombat(s2, ctx(s2, pw)); if (!a || a.t !== 'move') break;
      const info = E.moveInfo(s2, pw, a); if (typeof info === 'string') break;
      const tgt = E.attackTarget(s2, pw, a, info);
      if (tgt >= 0) for (const u of info.units) { const from = origin.get(u.id); if (from == null || u.k === 'aa' || u.k === 'tpt') continue; const key = from + '>' + tgt; const g = groups.get(key) || (groups.set(key, { from, to: tgt, u: {} }), groups.get(key)); g.u[u.k] = (g.u[u.k] || 0) + 1; }
      s2 = E.apply(s2, pw, a);
    }
    const orders = [...groups.values()];
    // decoys: the first is free; more when there is money to spare (a seeded coin, by personality)
    const N = E.nodes(st), per = persona(st, pw), real = new Set(orders.map(o => o.to)), cand = [];
    for (let y = 0; y < N.length; y++) {
      if (real.has(y)) continue;
      const tgtOK = N[y].sea ? E.unitsAt(st, y).some(u => E.isEnemy(st, u.pw, pw)) : E.isEnemy(st, st.own[y], pw) && !E.restricted(st, pw, y);
      if (!tgtOK) continue;
      let from = -1, fn = 0; for (const x of N[y].adj) { const n = E.unitsAt(st, x).filter(u => u.pw === pw && u.k !== 'aa').length; if (n > fn && E.decoyFromOK(st, pw, x)) { fn = n; from = x; } }
      if (from < 0) continue;
      const sc = (N[y].vc ? 6 : 0) + (st.fac[y] ? 4 : 0) + (N[y].value || 0) + (hash(st.gid, st.round, y) % 100) / 25;
      const here = E.unitsAt(st, from).filter(u => u.pw === pw && u.k !== 'aa'), cats = {}; for (const u of here) cats[E.CAT(u.k)] = (cats[E.CAT(u.k)] || 0) + 1;
      const kind = Object.keys(cats).sort((a, b) => cats[b] - cats[a])[0] || 'inf';
      cand.push({ sc, from, to: y, size: E.sizeOf(Math.max(2, Math.min(7, fn))), kind });
    }
    cand.sort((a, b) => b.sc - a.sc);
    const rnd = lcg(hash(st.gid, st.round, pw, 23)), want = 1 + (st.money[pw] >= 30 && rnd() < (per.decoy != null ? per.decoy : 0.35) ? 1 : 0) + (st.money[pw] >= 45 && rnd() < 0.25 ? 1 : 0);
    return { orders, decoys: cand.slice(0, want).map(d => ({ from: d.from, to: d.to, size: d.size, kind: d.kind })) };
  }
  function planOrders(st, c) {
    const pw = c.pw, s = st.sig, key = [st.gid, st.round, pw, st.nid, st.money[pw]].join(':');
    let plan = planCache.get(key);
    if (!plan) { plan = makePlan(st, pw); planCache.set(key, plan); if (planCache.size > 40) planCache.delete(planCache.keys().next().value); }
    for (const o of plan.orders) if (!s.orders.some(q => q.from === o.from && q.to === o.to)) { const a = { t: 'order', from: o.from, to: o.to, u: o.u }; if (E.isLegal(st, pw, a)) return a; }
    if (s.decoys.length < plan.decoys.length) { const d = plan.decoys[s.decoys.length], a = { t: 'decoy', from: d.from, to: d.to, size: d.size, kind: d.kind }; if (E.isLegal(st, pw, a)) return a; }
    return { t: 'seal' };
  }

  // ---------- Signals: reacting to an intercept (the bot knows only its telegram) ----------
  function planReact(st, c) {
    const pw = c.pw, s = st.sig, tel = s.tel, N = c.N, left = E.reactLeft(st);
    const w = new Array(N.length).fill(0);
    let known = false;
    if (tel) for (const a of tel.attacks) {
      if (a.flag === 'decoy') continue;
      const k = a.flag === 'suspect' ? 0.4 : 1, sz = a.u ? E.tot(a.u) : a.size ? E.SIZE_N[a.size] : 3;
      if (a.to != null) { w[a.to] += sz * k * 2; known = true; }
      else if (a.big && a.gar) {
        // level 2: the main blow's target is blacked out, but it's next to where it comes from, and (most likely) not one of
        // the places the telegram names: spread the main blow's full weight over those few candidates
        const named = new Set(tel.attacks.filter(b => b.to != null).map(b => b.to)), cand = new Set();
        for (const f of a.from || []) for (const y of N[f].adj) if (!N[y].sea && E.friendly(st, st.own[y], pw)) cand.add(y);
        const best = [...cand].filter(y => !named.has(y)), list = best.length ? best : [...cand];
        for (const y of list) w[y] += sz * k * 2 / Math.sqrt(list.length);
      }
      else if (a.from) for (const f of a.from) for (const y of N[f].adj) if (!N[y].sea && E.friendly(st, st.own[y], pw)) w[y] += sz * k / 2;
    }
    // what the telegram can't say: what the enemy could reach anyway
    for (let x = 0; x < c.NL; x++) if (E.friendly(st, st.own[x], pw) && c.threat[x] > 0) w[x] += (known ? 0.1 : 0.4) * Math.min(4, c.threat[x] / 4);
    const def = x => c.defOf(x).filter(u => u.k !== 'aa' && u.k !== 'tpt').length;
    const need = x => w[x] * (c.importance[x] / 10 + 0.5) / (1 + def(x) * 0.25);
    const mine = []; for (let x = 0; x < c.NL; x++) if (w[x] > 0.3 && E.friendly(st, st.own[x], pw)) mine.push(x);
    mine.sort((a, b) => need(b) - need(a) || a - b);
    const ok = a => E.isLegal(st, pw, a) ? a : null;
    // 1. dig in where it matters most
    if (left.dig) { const src = new Set(E.reactSources(st, pw, 'dig')); const x = mine.find(y => src.has(y)); if (x != null) { const a = ok({ t: 'react', kind: 'dig', from: x }); if (a) return a; } }
    // 2. reinforce the most threatened places from quieter neighbours
    if (left.reinforce > 0) {
      const src = new Set(E.reactSources(st, pw, 'reinforce'));
      for (const x of mine.slice(0, 4)) for (const y of N[x].adj) {
        if (!src.has(y) || w[y] * 1.5 >= w[x] || !E.reactDests(st, pw, 'reinforce', y).includes(x)) continue;
        const can = E.reactUnits(st, pw, 'reinforce', y).filter(u => u.k !== 'aa'); if (can.length < 2 && y === c.capital) continue;
        const keep = w[y] > 0.3 || y === c.capital ? Math.ceil(can.length / 2) : can.length > 1 ? 1 : 0;
        const send = can.slice(keep); if (!send.length) continue;
        const u = {}; for (const q of send) u[q.k] = (u[q.k] || 0) + 1;
        const a = ok({ t: 'react', kind: 'reinforce', from: y, to: x, u }); if (a) return a;
      }
    }
    // 3. scramble fighters into a defended place that is a known target
    // (not when the main blow is blacked out: fighters sent to a side show leave the real target bare)
    if (left.scramble && known && !(tel && tel.attacks.some(b => b.gar))) {
      const src = E.reactSources(st, pw, 'scramble');
      for (const x of mine.slice(0, 3)) { if (!def(x)) continue; for (const y of src) { if (w[y] * 2 >= w[x] || !E.reactDests(st, pw, 'scramble', y).includes(x)) continue; const n = E.reactUnits(st, pw, 'scramble', y).length; const a = ok({ t: 'react', kind: 'scramble', from: y, to: x, n }); if (a) return a; } }
    }
    // 4. pull back from a place a big attack is sure to take, if it isn't worth dying for
    if (left.pull && tel) for (const at of tel.attacks) {
      if (at.to == null || at.flag === 'decoy' || at.flag === 'suspect' || (at.size !== 'L' && !(at.u && E.tot(at.u) >= 6))) continue;
      const x = at.to; if (N[x].sea || N[x].vc || st.fac[x] || x === c.capital || def(x) > 2 || !def(x)) continue;
      const to = E.reactDests(st, pw, 'pull', x).sort((a, b) => w[a] - w[b] || a - b)[0];
      if (to != null) { const a = ok({ t: 'react', kind: 'pull', from: x, to }); if (a) return a; }
    }
    return { t: 'next' };
  }

  // ===================== Barbed wire, mines and aces (engine: "Barbed wire and sea mines", "Aces and victories") =====================
  /* Wire: on fronts it holds (next to enemy land) with troops staying put, the bot wires its most important places
   * (two at a time), and clears enemy wire in places it holds. Mines: a warship leaving a sea zone that enemy
   * transports can reach (and that isn't a lane of its own) drops mines there, once a round. The bot remembers its own
   * minefields by trying its own salts (never another side's), avoids sailing transports and big ships into a
   * minefield it knows of (its own, or one that was found) unless destroyers sail first, and keeps destroyers with its
   * transports (the fleet rallies on them). Aces: casualties come from lower levels first. */
  const mineSalt = (st, seat, r, z) => 'bm' + hash(st.gid, seat, r, z, 61).toString(36);
  const mineCache = new Map();
  // this seat's own minefields: [{ i, at, salt }]
  function ownMines(st, seat) {
    const hs = ((st.mf || {})[seat]) || [], b = E.B(st), out = [];
    hs.forEach((h, i) => {
      const key = st.gid + ':' + seat + ':' + h; let f = mineCache.get(key);
      if (f === undefined) { f = null; for (let r = st.round; r >= 1 && !f; r--) for (let z = b.NL; z < b.N.length; z++) { const sl = mineSalt(st, seat, r, z); if (E.mineHash(z, sl) === h) { f = { at: z, salt: sl }; break; } } mineCache.set(key, f); if (mineCache.size > 4000) mineCache.delete(mineCache.keys().next().value); }
      if (f) out.push({ i, at: f.at, salt: f.salt });
    });
    return out;
  }
  // minefields this power knows of: its side's own (this seat) and every one that was found
  function knownMines(st, pw) { const s = new Set((st.mexp || []).map(e => e.at)); for (const m of ownMines(st, st.ctrl[pw])) s.add(m.at); return s; }
  const minedFor = (st, c, z) => { if (!c.mined) c.mined = knownMines(st, c.pw); return c.mined.has(z) && !c.at[z].some(u => u.k === 'dd' && E.friendly(st, u.pw, c.pw)); };
  // should ships leaving z drop mines there?
  function mineSpot(st, c, z, units) {
    if (!c.N[z] || !c.N[z].sea || E.mineMoveError(st, { from: z }, units)) return false;
    if (minedFor(st, c, z) || knownMines(st, c.pw).has(z)) return false;
    if (st.u.some(u => u.pw === c.pw && u.k === 'tpt')) { /* our own lanes: keep the zones next to our transports clear */ if (c.N[z].adj.concat([z]).some(y => c.at[y] && c.at[y].some(u => u.pw === c.pw && u.k === 'tpt'))) return false; }
    let foe = 0; for (const u of st.u) if (E.isEnemy(st, u.pw, c.pw) && (u.k === 'tpt' || u.k === 'bb') && c.b.DS[u.at] && c.b.DS[u.at][z] <= 2) foe++;
    return foe > 0;
  }
  function wireOrders(st, c, stay) {
    const out = { build: [], clear: [] }, pw = c.pw, cand = [];
    for (let x = 0; x < c.NL; x++) {
      if (!E.friendly(st, st.own[x], pw) || !stay(x)) continue;
      const w = E.wireOf(st, x);
      if (w && w !== E.team(st, pw)) { if (out.clear.length < 2) out.clear.push(x); continue; }
      if (w || c.frontL[x] > 1 || st.own[x] !== pw) continue;
      cand.push([c.importance[x] + c.threat[x] * 0.2, x]);
    }
    cand.sort((a, b2) => b2[0] - a[0] || a[1] - b2[1]);
    out.build = cand.slice(0, 2).map(q => q[1]);
    return out;
  }
  // the answer to a mine check: open this seat's minefields in the zones asked about
  function mineReply(st, pw) { const z = new Set(st.mc.zones); return { t: 'mines', reveal: ownMines(st, st.ctrl[pw]).filter(m => z.has(m.at)) }; }
  // turns: the non-combat move's last work (wire), and mines on a ship move
  function turnWire(st, c) {
    const pw = c.pw, o = wireOrders(st, c, x => E.stayers(st, pw, x).length >= (E.wireOf(st, x) ? 1 : 2));
    for (const x of o.clear) { const a = { t: 'wire', at: x, clear: true }; if (E.isLegal(st, pw, a)) return a; }
    for (const x of o.build) { const a = { t: 'wire', at: x }; if (E.isLegal(st, pw, a)) return a; }
    return null;
  }
  function withMine(st, c, a) {
    if (!a || a.t !== 'move' || st.sr || !c.N[a.from] || !c.N[a.from].sea) return a;
    const info = E.moveInfo(st, c.pw, a); if (typeof info === 'string') return a;
    if ((st.mf && st.mf[st.ctrl[c.pw]] || []).length >= 8 || !mineSpot(st, c, a.from, info.units)) return a;
    const seat = st.ctrl[c.pw], laid = st.log.some(l => l.r === st.round && l.who != null && st.ctrl[l.who] === seat && /drops mines/.test(l.t)); if (laid) return a;
    return Object.assign({}, a, { mine: E.mineHash(a.from, mineSalt(st, seat, st.round, a.from)) });
  }

  // ===================== Simultaneous rounds (engine: "Simultaneous rounds") =====================
  /* A bot plans on its own copy of the board (E.simBase: public information only), with the same planners it uses in
   * a normal turn: buy (planBuy) and place (planPlace) for the buy; attacks (planCombat) then moves (planNonCombat)
   * for the plan. In the revise step it reads the enemy orders its codebreakers cracked: the units in them are taken
   * out of the places they leave (so what they leave behind looks as weak as it will be), and they count in full
   * against the place they go to (so that place gets reinforced). It seals a hash of its plan and opens the same plan
   * later: every plan is worked out again from the same public board, so it comes out the same. */
  const simCache = new Map();
  const simKey = (st, seat, kind) => [st.gid, st.round, kind, seat, st.nid, st.money.join('.'), st.u.length, kind === 'revise' ? E.canon(st.sr.intel) : ''].join(':');
  const simSalt = (st, seat, kind) => 'b' + hash(st.gid, st.round, seat, kind.length, kind.charCodeAt(0), 41).toString(36);
  function simPlan(st, seat, kind) {
    const key = simKey(st, seat, kind); if (simCache.has(key)) return JSON.parse(simCache.get(key));
    let plan;
    if (kind === 'buy') plan = simPlanBuy(st, seat);
    else if (kind === 'reinf') plan = { moves: simPlanReinf(st, seat) };
    else if (kind === 'revise') plan = simPlanRevise(st, seat);
    else plan = simPlanFirst(st, seat);
    simCache.set(key, JSON.stringify(plan)); if (simCache.size > 60) simCache.delete(simCache.keys().next().value);
    return plan;
  }
  // ---------- orders: at most CODEBREAK.maxOrders a plan, labelled (Andy, Dec 12, 07:52 and 07:53) ----------
  // keep the best orders: whole attacks first (every order aimed at one target, biggest first, so no attack is left
  // half-sent), then ordinary moves, biggest first; 'fixed' keys (Definite orders in the revise) always stay
  function capOrders(st, seat, moves, max, fixed, banned) {
    let cur = moves;
    for (let guard = 0; guard < 6; guard++) {
      const os = E.simOrders(st, seat, { moves: cur }); if (os.length <= max && !os.some(o => banned && banned.has(o.key))) return cur;
      const worth = o => o.ids.reduce((n, id) => { const u = st.u.find(q => q.id === id); return n + (u ? K[u.k].cost : 0); }, 0);
      const hostile = o => E.planHostile(st, o.pw, { to: o.to, raid: o.raid });
      const keyOf = new Map(); for (const o of os) for (const id of o.ids) keyOf.set(id, o.key);
      // an order needs the orders of the transports its troops ride (a landing is the troops' order and the boat's)
      const r = E.simProject(st, seat, { moves: cur }), deps = new Map();
      for (const o of os) { const d = new Set([o.key]); for (const id of o.ids) { const rc = r.rec.get(id); for (const L of (rc && rc.legs) || []) if (L.t != null && keyOf.has(L.t)) d.add(keyOf.get(L.t)); } deps.set(o.key, d); }
      const keep = new Set(); let left = max;
      const need = keys => { const n = new Set(); for (const k of keys) for (const q of deps.get(k) || [k]) if (!keep.has(q)) n.add(q); return n; };
      const take = keys => { const n = need(keys); if ([...n].some(k => banned && banned.has(k)) || n.size > left) return false; for (const k of n) keep.add(k); left -= n.size; return true; };
      for (const o of os) if (fixed && fixed.has(o.key) && !keep.has(o.key)) { keep.add(o.key); left--; }
      const free = os.filter(o => !keep.has(o.key) && !(banned && banned.has(o.key)));
      const tg = new Map(); for (const o of free.filter(hostile)) { const g = tg.get(o.to) || (tg.set(o.to, { os: [], w: 0 }), tg.get(o.to)); g.os.push(o); g.w += worth(o); }
      for (const g of [...tg.values()].sort((a, b) => b.w - a.w || a.os[0].to - b.os[0].to)) take(g.os.map(o => o.key));
      for (const o of free.filter(o => !hostile(o)).sort((a, b) => worth(b) - worth(a) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))) if (left > 0) take([o.key]);
      const next = []; for (const m of cur) { const ids = m.ids.filter(id => !keyOf.has(id) || keep.has(keyOf.get(id))); if (ids.length) next.push(Object.assign({}, m, { ids })); }
      cur = E.simFilterMoves(st, seat, next);
    }
    return cur;
  }
  // the main blow (the biggest attack) is Definite; the rest stay Maybe
  function mainBlow(st, seat, moves) {
    let best = null, bw = 0;
    for (const o of E.simOrders(st, seat, { moves })) { if (!E.planHostile(st, o.pw, { to: o.to, raid: o.raid })) continue; const w = o.ids.reduce((n, id) => { const u = st.u.find(q => q.id === id); return n + (u ? K[u.k].cost : 0); }, 0); if (w > bw) { bw = w; best = o.key; } }
    return best;
  }
  // a decoy, now and then (a hidden personality's habit), only against an enemy with codebreakers: a believable attack
  // from one of our front stacks on enemy land next to it that no real order goes to
  function pickDecoy(st, seat, moves) {
    const tm = st.players[seat].team, foe = tm === 'axis' ? 'allies' : 'axis', pw0 = st.players[seat].powers[0];
    if (!E.crackCount(st, foe)) return null;
    const bl = BLUFF[E.controller(st, pw0).persona] != null ? BLUFF[E.controller(st, pw0).persona] : 0.2;
    if (lcg(hash(st.gid, st.round, seat, 53))() >= bl) return null;
    const N = E.nodes(st), os = E.simOrders(st, seat, { moves }), used = new Set(os.map(o => o.to)), keys = new Set(os.map(o => o.key)), base = E.simBase(st, seat);
    let best = null, bs = -1;
    for (const pw of st.players[seat].powers) {
      if (!E.alive(st, pw)) continue;
      for (let x = 0; x < N.length; x++) {
        if (N[x].sea) continue;
        const l = E.unitsAt(st, x).filter(u => u.pw === pw && u.on == null && E.isLand(u.k) && u.k !== 'aa'); if (l.length < 2) continue;
        for (const y of N[x].adj) {
          if (N[y].sea || used.has(y) || keys.has(String(y)) || !E.isEnemy(st, st.own[y], pw)) continue;
          const sc = (N[y].vc ? 10 : 0) + N[y].value * 2 + (st.fac[y] ? 6 : 0) + (hash(st.gid, st.round, x, y, 7) % 5);
          if (sc <= bs) continue;
          const d = { pw, from: x, to: y, ids: l.slice(0, Math.min(4, l.length)).map(u => u.id) };
          const info = E.moveInfo(Object.assign(base, { turn: pw }), pw, { t: 'move', from: x, to: y, ids: d.ids }); if (typeof info === 'string') continue;
          best = d; bs = sc;
        }
      }
    }
    return best;
  }
  const stats = { plans: new Map() };   // read by tests/simul-sim.js only; never part of a decision
  // plan with attacks only on these targets (every unit that can help piles in), then keep at most max orders
  function planOn(st, seat, intel, pre, targets) { ALLOW = targets; try { return simPlanMoves(st, seat, intel, pre); } finally { ALLOW = null; } }
  // the best targets of a free plan: attacks first, biggest first, then ordinary moves (Andy, Dec 12, 10:35: "an order
  // is choosing 5 countries, anyone that can make it can be part of that order")
  function bestTargets(st, seat, moves, max, fixed, banned) { return new Set(E.simOrders(st, seat, { moves: capOrders(st, seat, moves, max, fixed, banned) }).filter(o => E.planHostile(st, o.pw, { to: o.to, raid: o.raid })).map(o => o.to)); }
  // idle artillery next to enemy troops bombards them (Andy, Dec 12, 14:22): the target with most enemy land units,
  // an attack of ours first (the guns soften it up)
  function addBombards(st, seat, moves) {
    const N = E.nodes(st), used = new Set(); for (const m of moves) for (const id of m.ids) used.add(id);
    const att = new Set(E.simOrders(st, seat, { moves }).filter(o => E.planHostile(st, o.pw, { to: o.to })).map(o => o.to));
    let plan = { moves: moves.slice() };
    for (const pw of st.players[seat].powers) for (let x = 0; x < E.B(st).NL; x++) {
      const guns = st.u.filter(u => u.pw === pw && u.at === x && u.k === 'art' && u.on == null && !used.has(u.id)); if (!guns.length) continue;
      let best = null, bs = 0;
      for (const y of N[x].adj) { if (N[y].sea) continue; const n = E.unitsAt(st, y).filter(u => E.isEnemy(st, u.pw, pw) && E.isLand(u.k) && u.on == null).length; if (!n) continue; const sc = n + (att.has(y) ? 5 : 0); if (sc > bs) { bs = sc; best = y; } }
      if (best == null) continue;
      const r = E.simAddMove(st, seat, plan, pw, { from: x, to: best, ids: guns.map(u => u.id), bombard: true }); if (typeof r !== 'string') plan = r.plan;
    }
    return plan.moves;
  }
  function simPlanFirst(st, seat) {
    const MAX = E.CODEBREAK.maxOrders || Infinity;
    let moves = simPlanMoves(st, seat, null), decoy = null;
    { const k = st.gid + ':' + st.round + ':' + seat; if (!stats.plans.has(k)) { const os = E.simOrders(st, seat, { moves }); stats.plans.set(k, { moves: moves.length, wanted: os.length, att: os.filter(o => E.planHostile(st, o.pw, { to: o.to, raid: o.raid })).length }); } }   // for the sims: what the plan wanted before the cap
    decoy = pickDecoy(st, seat, moves); const ban = decoy ? new Set([String(decoy.to)]) : null, max = decoy ? MAX - 1 : MAX;
    if (E.simOrders(st, seat, { moves }).length > max) { const T = bestTargets(st, seat, moves, max, null, ban); if (T.size) moves = planOn(st, seat, null, null, T); }
    moves = capOrders(st, seat, moves, max, null, ban);
    moves = addBombards(st, seat, moves);
    const main = mainBlow(st, seat, moves);
    let plan = Object.assign({ moves }, simWire(st, seat, moves)); if (main) plan.lab = { [main]: 'D' }; if (decoy) plan.decoys = [decoy];
    if (E.simPlanError(st, seat, 'plan', plan)) { delete plan.decoys; if (E.simPlanError(st, seat, 'plan', plan)) plan = { moves }; if (E.simPlanError(st, seat, 'plan', plan)) plan = { moves: [] }; }
    return plan;
  }
  // the revise: Definite orders stay as they were (the planner works around them), decoys stay, the rest is planned
  // again with what the codebreakers cracked; if that doesn't fit the rules, the first plan stands
  function simPlanRevise(st, seat) {
    const p1 = simPlan(st, seat, 'plan'), MAX = E.CODEBREAK.maxOrders || Infinity, lab = p1.lab || {}, decoys = p1.decoys || [];
    const defs = E.simOrders(st, seat, p1).filter(o => lab[o.key] === 'D'), defIds = new Set(); for (const o of defs) for (const id of o.ids) defIds.add(id);
    const pre = []; for (const m of p1.moves) { const ids = m.ids.filter(id => defIds.has(id)); if (ids.length) pre.push(Object.assign({}, m, { ids })); }
    const intel = st.sr.intel.filter(o => E.isEnemy(st, o.pw, st.players[seat].powers[0]));
    const ban = new Set(decoys.map(d => String(d.to))), fixed = new Set(defs.map(o => o.key)), max = MAX - decoys.length;
    let moves = simPlanMoves(st, seat, intel, pre);
    if (E.simOrders(st, seat, { moves }).length > max) { const T = bestTargets(st, seat, moves, max, fixed, ban); for (const o of defs) T.add(o.to); moves = planOn(st, seat, intel, pre, T); }
    moves = capOrders(st, seat, moves, max, fixed, ban);
    moves = addBombards(st, seat, moves);
    const plan = Object.assign({ moves }, simWire(st, seat, moves)); if (defs.length) plan.lab = Object.assign({}, lab); if (decoys.length) plan.decoys = JSON.parse(JSON.stringify(decoys));
    if (plan.lab) { const ks = new Set(E.simOrders(st, seat, plan).map(o => o.key)); for (const k of Object.keys(plan.lab)) if (!ks.has(k)) delete plan.lab[k]; }
    if (E.simPlanError(st, seat, 'revise', plan) || E.simReviseError(st, seat, p1, plan)) return JSON.parse(JSON.stringify(p1));
    return plan;
  }
  // ---------- Reinforce (Andy, Dec 12, 07:55): after the battles, top up the threatened front from the rear ----------
  function simPlanReinf(st, seat) {
    let s = E.simReinfBase(st, seat); const moves = [], N = E.nodes(st);
    for (const pw of st.players[seat].powers) {
      if (!E.alive(s, pw)) continue;
      s.turn = pw; s.step = 'noncombat'; s.battle = null; s.battles = [];
      for (let i = 0; i < 40; i++) {
        const c = ctx(s, pw); let a = planLandMoves(s, c);
        if (!a) a = planFleet(s, c) || planTransports(s, c);   // ships too (Andy, Dec 12, 14:22); the checks below keep them to these rules
        if (!a) for (const u of s.u) {   // fresh planes toward the front, onto our own land
          if (u.pw !== pw || !isAir(u.k) || u.mv !== 0 || N[u.at].sea || c.front[u.at] <= 2) continue;
          let bs = 0; for (let y = 0; y < c.NL; y++) { if (s.own[y] !== pw || c.b.DA[u.at][y] > E.mvLeft(u)) continue; const sc = (c.front[u.at] - c.front[y]) - danger(s, c, y) * 6; if (sc > bs) { const q = { t: 'move', from: u.at, to: y, ids: [u.id] }; if (E.isLegal(s, pw, q)) { bs = sc; a = q; } } }
          if (a) break;
        }
        if (!a || a.t !== 'move') break;
        const info = E.moveInfo(s, pw, a); if (typeof info === 'string') break;
        const foe = E.unitsAt(s, a.to).some(u => E.isEnemy(s, u.pw, pw)), toLand = !N[a.to].sea;
        const bad = foe || (toLand && !E.friendly(s, s.own[a.to], pw)) || (info.kind !== 'unload' && info.kind !== 'load' && info.units.some(u => isSea(u.k)) !== !toLand) || (info.units.some(u => E.isAir(u.k)) && !toLand);
        if (bad) { for (const u of info.units) u.mv = K[u.k].mv; s.v++; continue; }
        moves.push({ pw, from: a.from, to: a.to, ids: info.units.map(u => u.id) });
        try { s = E.apply(s, pw, a); } catch (e) { break; }
      }
    }
    return E.simFilterMoves(st, seat, moves, 'reinf');
  }
  // free units for victories: keep the 3 its front needs most (worth the most; ships only with a naval plan, more
  // infantry when a factory or the capital is in danger)
  function freePick(st, pw) {
    const tm = E.team(st, pw), d = st.draw[tm], P = E.POW(st)[pw], naval = E.B(st).T.id === 'pacific' || P.navy, c = ctx(st, pw);
    const worry = c.capital >= 0 && st.own[c.capital] === pw ? danger(st, c, c.capital) : 0;
    const score = k => K[k].cost * (isSea(k) ? (naval ? 1 : 0.15) : 1) * (k === 'tpt' && !naval ? 0 : 1) + (k === 'inf' && worry > 0.35 ? 8 : 0);
    return d.u.map((k, i) => [score(k), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, E.WINS.keep).map(x => x[1]).sort((a, b) => a - b);
  }
  function simPlanBuy(st, seat) {
    const plan = { buy: {}, place: [] };
    for (const tm of ['axis', 'allies']) { const pp = E.pickFor(st, tm); if (pp != null && st.players[seat].powers.includes(pp)) (plan.pick || (plan.pick = {}))[tm] = freePick(st, pp); }
    for (const pw of st.players[seat].powers) {
      if (!E.alive(st, pw)) continue;
      let s = E.simBase(st, seat); s.turn = pw; s.step = 'buy';
      // intercept stations (the only codebreaking): one early, a second soon, more when rich (more dice: more pairs, read
      // deeper), never past 5
      const tm = E.team(st, pw), have = E.stations(st, tm), want = st.round <= 1 ? 1 : st.round <= 4 ? 2 : s.money[pw] >= 70 ? 5 : s.money[pw] >= 50 ? 4 : 3, coin = lcg(hash(st.gid, st.round, pw, 29))();
      const stn = pw === st.players[seat].powers[0] && have < Math.min(E.CODEBREAK.stn, want) && s.money[pw] >= E.XCOST.stn + 24 && (have === 0 || coin < 0.5) && !E.specialError(st, pw, 'stn', 1) && E.placeSpots(st, pw, 'stn').length;
      if (stn) s.money[pw] -= E.XCOST.stn;
      const cart = planBuy(s, ctx(s, pw)); if (stn) cart.stn = 1;
      for (const k of Object.keys(cart)) if (!cart[k]) delete cart[k];
      if (E.tot(cart)) plan.buy[pw] = cart;
      s.step = 'place'; const h = s.held[pw]; for (const k in cart) if (k !== 'hut' && k !== 'cipher' && k !== 'stn') h[k] = (h[k] || 0) + cart[k];
      for (const tm in plan.pick || {}) if (E.pickFor(st, tm) === pw) for (const i of plan.pick[tm]) { const k = st.draw[tm].u[i]; h[k] = (h[k] || 0) + 1; }
      for (let i = 0; i < 80 && E.tot(s.held[pw]); i++) {
        const a = planPlace(s, ctx(s, pw)); if (!a || a.t !== 'place' || !E.isLegal(s, pw, a)) break;
        plan.place.push([pw, a.k, a.at, a.n || 1]); E.placeOn(s, pw, a.at, a.k, a.n || 1);
      }
    }
    return plan;
  }
  function simPlanMoves(st, seat, intel, pre) {
    let s = E.simBase(st, seat);
    if (intel && intel.length) {
      const extra = {};
      // a cracked order read at its level: at 5 the exact units (they leave where they are); lower, a guess from the
      // size and the kinds of troops; with no target known (levels 1-2), only where it starts
      const GUESS = { arm: 'tank', air: 'ftr', sea: 'dd', inf: 'inf' };
      for (const o of intel) {
        if (o.u) for (const k in o.u) { let n = o.u[k]; for (const u of s.u.slice()) { if (!n) break; if (u.pw === o.pw && u.at === o.from && u.k === k && u.on == null) { s.u.splice(s.u.indexOf(u), 1); n--; } } }
        if (o.to == null) continue;
        const l = extra[o.to] || (extra[o.to] = []);
        if (o.u) { for (const k in o.u) for (let i = 0; i < o.u[k]; i++) l.push(k); continue; }
        const n = E.SIZE_N[o.size] || 3, cats = o.cats && o.cats.length ? o.cats : ['inf'];
        for (let i = 0; i < n; i++) l.push(GUESS[cats[i % cats.length]] || 'inf');
      }
      s.u = s.u.filter(u => u.on == null || s.u.some(t => t.id === u.on));
      s.intelThreat = extra; s.v++;
    }
    const moves = [];
    for (const pw of st.players[seat].powers) {
      if (!E.alive(s, pw)) continue;
      s.turn = pw; s.battle = null; s.battles = [];
      for (const step of ['combat', 'noncombat']) {
        s.step = step;
        for (const m of pre || []) { if (m.pw !== pw || E.planHostile(st, pw, m) !== (step === 'combat')) continue; const a = { t: 'move', from: m.from, to: m.to, ids: m.ids }; if (m.raid) a.raid = true; try { s = E.apply(s, pw, a); moves.push(Object.assign({}, m)); } catch (e) { /* the revise falls back to the first plan */ } }
        for (let i = 0; i < (step === 'combat' ? 40 : 60); i++) {
          const a = step === 'combat' ? planCombat(s, ctx(s, pw)) : planNonCombat(s, ctx(s, pw));
          if (!a || a.t !== 'move') break;
          const info = E.moveInfo(s, pw, a); if (typeof info === 'string') break;
          const m = { pw, from: a.from, to: a.to, ids: info.units.map(u => u.id) }; if (a.raid) m.raid = 1;
          moves.push(m);
          try { s = E.apply(s, pw, a); } catch (e) { break; }
        }
      }
    }
    // drop mines from one ship move a round, where enemy transports can reach and our own lanes aren't
    const c0 = ctx(E.simBase(st, seat), st.players[seat].powers[0]);
    for (const m of moves) { const units = m.ids.map(i => st.u.find(u => u.id === i)).filter(Boolean); if (units.length && mineSpot(st, c0, m.from, units)) { m.mine = { salt: mineSalt(st, seat, st.round, m.from) }; break; } }
    return E.simFilterMoves(st, seat, moves);
  }
  // wire orders for a simultaneous plan: where this seat's land units all stay put
  function simWire(st, seat, moves) {
    const moved = new Set(); for (const m of moves) for (const i of m.ids) moved.add(i);
    const mine = st.players[seat].powers, out = { build: [], clear: [] };
    for (const pw of mine) {
      if (!E.alive(st, pw)) continue;
      const c = ctx(E.simBase(st, seat), pw);
      const o = wireOrders(st, c, x => { const l = E.unitsAt(st, x).filter(u => mine.includes(u.pw) && E.isLand(u.k) && u.k !== 'aa' && u.on == null && !moved.has(u.id)); return l.length >= (E.wireOf(st, x) ? 1 : 2); });
      for (const x of o.build) if (!out.build.includes(x) && out.build.length < 2) out.build.push(x);
      for (const x of o.clear) if (!out.clear.includes(x) && out.clear.length < 2) out.clear.push(x);
    }
    return out;
  }
  // press on or pull back, from this side's point of view
  function simGoOn(st, pw) {
    const b = st.battle, N = E.nodes(st), side = E.team(st, b.A) === E.team(st, pw) ? 'A' : 'D', other = side === 'A' ? 'D' : 'A';
    const me = E.sideUnits(st, b, side).filter(u => u.k !== 'aa'), them = E.sideUnits(st, b, other).filter(u => u.k !== 'aa');
    const sim = simBattle(kindsOf(me), kindsOf(them), { sea: N[b.at].sea }, hash(st.gid, b.at, b.round, me.length, 5), 30);
    if (side === 'D') return holdOn(st, b, pw, sim);
    return !(sim.win < 0.32 && sim.aLoss > sim.dLoss * 0.8);
  }
  // a defender pulls back (the coward's roll, Dec 12) only from a hopeless fight, and never from its capital, a factory
  // or a victory city: there it fights to the last
  function holdOn(st, b, pw, sim) {
    const N = E.nodes(st), x = b.at, key = !N[x].sea && (E.capitalOf(st, st.own[x]) === x || st.fac[x] || N[x].vc);
    if (key) return true;
    // here sim is from the defender's side: its chance to win the battle
    return !(sim.win < 0.12 && sim.aLoss > 2);
  }
  // after a border clash: the winner carries on unless what waits at its destination is too strong; the loser falls
  // back to the place where it has most company
  function clashChoice(st, seat) {
    const c = st.sr.cend, N = E.nodes(st), won = c.won.map(id => st.u.find(u => u.id === id)).filter(Boolean);
    if (st.ctrl[c.win === 'A' ? c.A : c.D] === seat) {
      if (!won.length) return { go: 'on' };
      const g = st.sr.go[won[0].id], to = g ? g.to : null; if (to == null) return { go: 'on' };
      const foes = E.unitsAt(st, to).filter(u => E.isEnemy(st, u.pw, won[0].pw) && u.on == null && (N[to].sea ? !isLand(u.k) : !isSea(u.k)));
      if (!foes.some(u => fights(u.k))) return { go: 'on' };
      const sim = simBattle(kindsOf(won), kindsOf(foes), { sea: N[to].sea }, hash(st.gid, to, won.length, 13), 30);
      return { go: sim.win >= 0.4 ? 'on' : 'stay' };
    }
    const mine = st.players[seat].powers, score = y => E.unitsAt(st, y).filter(u => mine.includes(u.pw)).length * 10 - y * 0.001;
    return { to: c.opts.slice().sort((a, b2) => score(b2) - score(a) || a - b2)[0] };
  }
  function simThink(st, pw) {
    const sr = st.sr, w = sr.wait, seat = st.ctrl[pw], b = st.battle;
    if (w) {
      if (!w.who.includes(seat)) return null;
      if (w.kind === 'buy' && !w.opening && w.seal[seat] == null && st.ev) for (const p of st.players[seat].powers) { const h = st.ev.hand.find(x => E.isLegal(st, p, { t: 'play', id: x.id, pw: p })); if (h) return { t: 'play', id: h.id, pw: p }; }
      const salt = simSalt(st, seat, w.kind);
      const plan = w.kind === 'decide' ? { go: simGoOn(st, pw) || !E.simCanRetreat(st, b, st.ctrl[b.A] === seat ? 'A' : 'D') ? 'fight' : 'retreat' } : w.kind === 'clashend' ? clashChoice(st, seat) : simPlan(st, seat, w.kind);
      if (w.leaking) return st.sr.leak[seat] == null ? { t: 'leak', leak: E.simLeak(st, seat, simPlan(st, seat, 'plan')) } : null;
      if (!w.opening && w.seal[seat] == null) return { t: 'seal', h: E.simHash(plan, salt) };
      if (w.opening && w.open[seat] == null) { const a = { t: 'open', plan, salt }; if (w.kind === 'revise') { a.plan1 = simPlan(st, seat, 'plan'); a.salt1 = simSalt(st, seat, 'plan'); } return a; }
      return null;
    }
    if (!b) return null;
    if (b.stage === 'need' && E.actor(st) === pw) return { t: 'cas', pick: E.autoPick(st, b, b.need[0]) };
    if (b.stage === 'decide' && E.isLegal(st, pw, { t: 'retreat' }) && !simGoOn(st, pw)) return { t: 'retreat' };
    return { t: 'fight' };
  }

  // ---------- placing ----------
  function planPlace(st, c) {
    const pw = c.pw, h = st.held[pw], N = c.N;
    for (const k of ['fac', 'stn', 'bb', 'cv', 'cru', 'dd', 'sub', 'tpt', 'tank', 'art', 'ftr', 'bmb', 'aa', 'inf']) {
      if (!(h[k] > 0)) continue;
      const spots = E.placeSpots(st, pw, k); if (!spots.length) continue;
      let best = null, bs = -1e9;
      for (const x of spots) {
        let s;
        if (k === 'stn') s = c.front[x] * 2 - danger(st, c, x) * 10 - x * 0.001;   // a station goes far from the front
        else if (isSea(k)) { s = c.at[x].filter(q => q.pw === pw && isSea(q.k)).length * 2 - c.threat[x] * 0.3 - c.front[x] * 0.5; }
        else { s = danger(st, c, x) * c.importance[x] * 0.4 - c.front[x] * 2 + (x === c.capital ? 1 : 0); }
        if (s > bs) { bs = s; best = x; }
      }
      const room = isSea(k) || E.POW(st)[pw].noFactory ? 1 : E.placeLimit(st, best) - (st.placed[best] || 0);
      return { t: 'place', at: best, k, n: Math.max(1, Math.min(h[k], room)) };
    }
    return { t: 'next' };
  }

  const IFBots = { PERSONAS, stats, botAction, think, simBattle, ctx, danger, makePlan, planReact, simPlan, simSalt, REINF, ownMines, mineSalt };
  if (typeof module !== 'undefined' && module.exports) module.exports = IFBots;
  root.IFBots = IFBots;
})(typeof window !== 'undefined' ? window : globalThis);
