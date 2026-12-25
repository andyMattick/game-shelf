/* Iron Fronts: the game explains itself. Pure functions over one power's view (IFE.fog(state, power)), shared by the
 * UI and the tests. They never change the state they are given, and they read only what that power may see (the same
 * no-peek rule as the bots: the board is open; the dice to come, the event deck, the rivals' personalities and the
 * other side's sealed orders are not):
 * - threats / placeStatus / powerStatus: what each of your places is facing ("⚠ 12 could attack, 4 hold it: 70% it
 *   falls"), what your factories place, and your treasury and income;
 * - forecast / attackOptions: a battle's odds and likely losses before you attack, for every target in reach;
 * - intents: what each enemy power will most likely attack on its next turn, from the bots' own planner run on what
 *   you can see ("Next Soviet Union turn: likely attacks Warsaw with 9 units"). Take turns only: in simultaneous rounds
 *   the enemy's plans come only from the codebreakers (Dec 12, 2026), so the UI shows no forecast there;
 * - advice: the 💡 "what to do next" line, most useful first, with its numbers;
 * - buyChecklist / placeChecklist / moveChecklist / retreatChecklist: every requirement of a blocked action with a tick
 *   or a cross ("✗ $4 of $6", "✗ no land of yours within 1 move after the battle: this fighter would be lost");
 * - away: the "while you were away" summary of the others' turns;
 * - TOUR: the steps of the guided first game. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const E = node ? require('./engine.js') : root.IFE;
  const Bots = node ? require('./bots.js') : root.IFBots;
  const { K, KINDS, tot } = E;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const pct = x => Math.round(x * 100) + '%';
  const N = v => E.nodes(v);
  const pn = (v, x) => N(v)[x].vc || N(v)[x].name;
  const kinds = u => { const o = []; for (const k in u) for (let i = 0; i < (u[k] || 0); i++) o.push(k); return o; };
  const done = items => { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; };
  const mark = (items, key, ok, text) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : '✗ ') + text });
  const mine = (v, pw) => E.actor(v) === pw;
  // simple memo per view: views are rebuilt per state, so key by the state's version and the power
  const memo = new Map();
  function cached(key, fn) { if (memo.has(key)) return memo.get(key); const r = fn(); memo.set(key, r); if (memo.size > 60) memo.delete(memo.keys().next().value); return r; }
  const vkey = (v, pw, what) => `${what}:${v.th}:${v.gid}:${v.v}:${v.fx && v.fx.seq}:${pw}`;

  // ---------- money and income ----------
  // new units this turn's factories can take: { land, sea }
  function capacity(v, pw) {
    const b = E.board(v.th); let land = 0, sea = 0;
    if (E.POW(v)[pw].noFactory) { for (let x = 0; x < b.NL; x++) if (v.own[x] === pw) land += 2; return { land, sea: 0 }; }
    for (let x = 0; x < b.NL; x++) if (v.own[x] === pw && v.fac[x]) { land += E.placeLimit(v, x); if (b.coastal[x]) sea += E.placeLimit(v, x); }
    return { land, sea };
  }
  // "$38 · +50 a turn (territories 43, Arctic convoy (Murmansk) 3, ...)"
  function powerStatus(v, pw) {
    const inc = E.incomeOf(v, pw), parts = inc.parts.filter(p => p[1]);
    const text = inc.capLost ? `$${v.money[pw]} · ⚠ capital lost: no income until it is retaken` : `$${v.money[pw]} · +$${inc.total} a turn${parts.length > 1 ? ` (${partsText(parts)})` : ''}`;
    return { money: v.money[pw], income: inc.total, parts, capLost: inc.capLost, level: inc.capLost ? 'danger' : 'ok', text };
  }

  // ---------- threats: what each of your places is facing ----------
  // every land place of power pw: the enemy units that could reach it next turn (the bots' own measure), the defenders,
  // and the chance it falls if they all came; sorted by what is at stake
  function threats(v, pw) {
    return cached(vkey(v, pw, 'thr'), () => {
      const c = Bots.ctx(v, pw), b = E.board(v.th), out = [];
      for (let x = 0; x < b.NL; x++) {
        if (v.own[x] !== pw) continue;
        const att = c.threatU[x].length, def = c.defOf(x).filter(u => E.fights(u.k)).length;
        if (!att) { out.push({ x, att, def, danger: 0, imp: c.importance[x], ratio: 0 }); continue; }
        const d = Bots.danger(v, c, x);
        out.push({ x, att, def, danger: d, imp: c.importance[x], ratio: def ? att / def : att });
      }
      return out.sort((a, b2) => b2.danger * b2.imp - a.danger * a.imp || b2.imp - a.imp);
    });
  }
  // how many more infantry make a place hold (danger under 30%), up to 12; null if even 12 won't
  function holdNeed(v, pw, x) {
    const c = Bots.ctx(v, pw); for (let n = 1; n <= 12; n++) if (Bots.danger(v, c, x, new Array(n).fill('inf')) < 0.3) return n; return null;
  }
  const outnumbered = t => t.def ? `outnumbered ${Math.max(2, Math.round(t.att / t.def))} to 1` : `undefended (${plural(t.att, 'enemy unit')} in reach)`;
  const partsText = parts => parts.map(p => `${p[0] === 'Territories' ? 'territories' : p[0]} ${p[1]}`).join(', ');
  // the status line of one of your places (the map card and the dock): threat, factory, victory city
  function placeStatus(v, pw, x) {
    const n = N(v)[x]; if (n.sea || v.own[x] !== pw) return null;
    const t = threats(v, pw).find(q => q.x === x), bits = [];
    let level = 'ok';
    if (t && t.att) {
      if (t.danger >= 0.6) { level = 'danger'; bits.push(`⚠ ${t.att} could attack, ${t.def} hold it: ${pct(t.danger)} it falls`); }
      else if (t.danger >= 0.3) { level = 'warn'; bits.push(`⚠ ${t.att} could attack, ${t.def} hold it: ${pct(t.danger)} it falls`); }
      else bits.push(`🛡 ${t.def} hold it against ${t.att} in reach: safe for now`);
    } else bits.push(t && t.def ? `🛡 ${t.def} hold it · no enemy in reach` : 'no enemy in reach');
    if (v.fac[x]) bits.push(`🏭 places ${E.placeLimit(v, x)} a turn${v.placed && v.placed[x] ? ` (${v.placed[x]} placed)` : ''}`);
    return { x, level, text: bits.join(' · '), danger: t ? t.danger : 0 };
  }

  // ---------- battle forecasts ----------
  // att: the attacking kinds (a list); the defenders are what stands at x now. { win, aLoss, dLoss, empty }
  function forecast(v, pw, att, x) {
    const n = N(v)[x], sea = !!n.sea;
    const foes = E.unitsAt(v, x).filter(u => E.isEnemy(v, u.pw, pw) && u.on == null && (sea ? !E.isLand(u.k) : !E.isSea(u.k)));
    const A = att.filter(k => k !== 'aa' && k !== 'tpt' && (sea ? !E.isLand(k) : !E.isSea(k)));
    if (!foes.some(u => E.fights(u.k))) return { win: A.some(k => sea || E.isLand(k)) || !A.length ? 1 : 0, aLoss: 0, dLoss: foes.reduce((s, u) => s + K[u.k].cost, 0), empty: true, def: E.count(foes) };
    const def = foes.map(u => u.k), aa = sea ? 0 : def.filter(k => k === 'aa').length;
    const r = Bots.simBattle(A, def, { sea, aa }, E.hsh(v.gid | 0, x, A.length, def.length, 31), 120);
    return { win: r.win, aLoss: r.aLoss, dLoss: r.dLoss, empty: false, def: E.count(foes) };
  }
  // the choices for a selected group in the combat move: every target it can attack or take, with its odds and stakes
  function attackOptions(v, pw, from, u) {
    if (v.step !== 'combat' || !mine(v, pw) || !tot(u || {})) return [];
    const out = [], nodes = N(v);
    for (let y = 0; y < nodes.length; y++) {
      if (y === from) continue;
      const a = { t: 'move', from, to: y, u: Object.assign({}, u) }, info = E.moveInfo(v, pw, a);
      if (typeof info === 'string' || E.attackTarget(v, pw, a, info) < 0) continue;
      const here = E.unitsAt(v, y).filter(q => q.pw === pw && q.on == null && !q.raid).map(q => q.k);
      const f = forecast(v, pw, kinds(u).concat(here), y), n = nodes[y];
      const stake = []; if (n.vc) stake.push('★ ' + n.vc); if (!n.sea) stake.push(`+$${n.value} a turn`); if (v.fac[y] && !n.sea) stake.push('🏭');
      const loose = !!(v.sig && E.offOrders(v, pw, a, info));
      const text = f.empty ? `${n.name}: ${n.sea ? 'only transports, sink them' : 'empty, take it at once'}${stake.length ? ' · ' + stake.join(' · ') : ''}` : `${n.name}: ${pct(f.win)} to win · you lose ~$${Math.round(f.aLoss)}, they lose ~$${Math.round(f.dLoss)}${stake.length ? ' · ' + stake.join(' · ') : ''}`;
      out.push({ to: y, a, empty: f.empty, win: f.win, aLoss: f.aLoss, dLoss: f.dLoss, value: n.sea ? 0 : n.value, vc: n.vc || null, loose, text, score: f.win * ((n.sea ? 0 : n.value * 3) + (n.vc ? 10 : 0) + f.dLoss) - f.aLoss * 0.8 });
    }
    return out.sort((a, b) => b.score - a.score);
  }

  // ---------- intents: the enemy's next turn, from the bots' own planner on what you can see ----------
  // the enemy powers that move before your next turn (none while an enemy is moving: its real moves are on screen)
  function nextEnemies(v, pw) {
    const ord = E.board(v.th).order; if (!E.friendly(v, v.turn, pw)) return [];
    const out = []; let i = ord.indexOf(v.turn);
    for (let k = 0; k < ord.length; k++) { i = (i + 1) % ord.length; const p = ord[i]; if (p === pw) break; if (E.isEnemy(v, p, pw) && E.alive(v, p) && !out.includes(p)) out.push(p); }
    return out;
  }
  // a copy of the view as it would be at the start of power e's combat move (nothing hidden is added)
  function asTurnOf(v, e) {
    const c = JSON.parse(JSON.stringify(v));
    Object.assign(c, { turn: e, step: 'combat', battles: [], battle: null, capT: {}, cart: {}, placed: {}, raided: {}, phase: 'play' });
    if (c.ev) c.ev.halt = -1;
    for (const u of c.u) Object.assign(u, { mv: 0, from: null, cm: 0, ul: 0, bomb: 0, amph: null, raid: 0, fought: 0 });
    return c;
  }
  // [{ pw, to, from: [places], u, n, win, text }] the attacks each enemy power will most likely make next turn
  function intents(v, pw) {
    // the board doesn't change while you buy, write orders or react, so those steps share one plan
    return cached(`int:${v.th}:${v.gid}:${v.round}:${v.turn}:${v.step}:${pw}:${['buy', 'orders', 'react'].includes(v.step) ? '' : v.v}`, () => {
      const out = [];
      for (const e of nextEnemies(v, pw)) {
        const c = asTurnOf(v, e); let plan;
        try { plan = Bots.makePlan(c, e); } catch (err) { continue; }
        const by = new Map();
        for (const o of plan.orders) { const g = by.get(o.to) || (by.set(o.to, { pw: e, to: o.to, from: [], u: {} }), by.get(o.to)); if (!g.from.includes(o.from)) g.from.push(o.from); for (const k in o.u) g.u[k] = (g.u[k] || 0) + o.u[k]; }
        for (const g of by.values()) {
          g.n = tot(g.u); const f = forecast(c, e, kinds(g.u), g.to); g.win = f.win;
          g.mine = !N(v)[g.to].sea ? E.friendly(v, v.own[g.to], pw) : E.unitsAt(v, g.to).some(u => E.friendly(v, u.pw, pw));
          g.text = `Next ${E.POW(v)[e].name} turn: likely attacks ${pn(v, g.to)} with ${plural(g.n, 'unit')} from ${g.from.map(x => N(v)[x].name).join(' and ')} (${pct(f.win)} to win if nothing changes)`;
          out.push(g);
        }
      }
      return out.sort((a, b) => b.n - a.n);
    });
  }

  // ---------- the combat move the bots' planner would make for you now ----------
  // [{ to, groups: [{ from, u }], u, n, win, aLoss, dLoss, done }] in the order the planner reaches them
  function planAttacks(v, pw) {
    return cached(vkey(v, pw, 'plan'), () => {
      if (v.step !== 'combat' || !mine(v, pw)) return [];
      let s = JSON.parse(JSON.stringify(v)); const out = new Map(), origin = new Map(v.u.map(u => [u.id, u.at]));
      for (let i = 0; i < 40; i++) {
        let a; try { a = Bots.think(s, pw); } catch (err) { break; }
        if (!a || a.t !== 'move') break;
        const info = E.moveInfo(s, pw, a); if (typeof info === 'string') break;
        const tgt = E.attackTarget(s, pw, a, info);
        // each group by where its units stand now (troops aboard: where their transport is)
        if (tgt >= 0) { const g = out.get(tgt) || (out.set(tgt, { to: tgt, groups: [], u: {} }), out.get(tgt)); for (const q of info.units.filter(q => q.k !== 'tpt')) { const from = origin.has(q.id) ? origin.get(q.id) : a.from; let gr = g.groups.find(x => x.from === from); if (!gr) g.groups.push(gr = { from, u: {}, raid: !!a.raid }); gr.u[q.k] = (gr.u[q.k] || 0) + 1; g.u[q.k] = (g.u[q.k] || 0) + 1; } }
        try { s = E.apply(s, pw, a); } catch (err) { break; }
      }
      return [...out.values()].map(g => { const here = E.unitsAt(v, g.to).filter(q => q.pw === pw && q.on == null).map(q => q.k); const f = forecast(v, pw, kinds(g.u).concat(here), g.to); return Object.assign(g, { n: tot(g.u), win: f.win, aLoss: f.aLoss, dLoss: f.dLoss, empty: f.empty }); });
    });
  }
  // the planes of power pw that have nowhere to land where they are now (they are lost at the end of the non-combat move)
  function planesAdrift(v, pw) {
    return v.u.filter(u => u.pw === pw && E.isAir(u.k) && !(E.landingOK(v, pw, u.at, u.k, 0) && (!N(v)[u.at].sea || seaFits(v, pw, u.at))));
  }
  const seaFits = (v, pw, x) => { const here = E.unitsAt(v, x); return here.filter(u => u.k === 'ftr' && E.friendly(v, u.pw, pw)).length <= here.filter(u => u.k === 'cv' && E.friendly(v, u.pw, pw)).length * 2; };
  // the nearest place a plane can still land this turn, or -1
  function landingFor(v, pw, u) {
    const D = E.airDist(v, u.at), left = E.mvLeft(u); let best = -1;
    for (let y = 0; y < N(v).length; y++) { if (y === u.at || D[y] > left || !E.landingOK(v, pw, y, u.k, 1)) continue; if (best < 0 || D[y] < D[best]) best = y; }
    return best;
  }

  // ---------- the advice line ----------
  // [{ pri, k, text, tab?, target? (a place to fly to), act? (an action the line's button may do) }] most useful first
  function advice(v, pw) {
    const out = [], add = (pri, k, text, o) => out.push(Object.assign({ pri, k, text }, o || {}));
    const P = E.POW(v)[pw]; if (!P || v.phase !== 'play') return out;
    const nodes = N(v), S = v.step;
    if (!mine(v, pw)) {
      const who = E.POW(v)[E.actor(v)];
      if (S === 'react' && v.sig && E.friendly(v, v.turn, pw)) add(40, 'wait', `${who.name} read your signal and is reacting. Your attack comes next.`);
      else if (E.friendly(v, v.turn, pw)) add(30, 'wait', `${E.POW(v)[v.turn].name}, your ally, is moving. Hover or tap any place for its card.`);
      else add(30, 'wait', `${who ? who.name : 'The enemy'} is moving: watch where it goes. Hover or tap any place for its card.`);
      const t = threats(v, pw).find(q => q.danger >= 0.5 && q.imp >= 10);
      if (t) add(35, 'watch', `Watch ${pn(v, t.x)}: ${t.att} enemy units could reach it and ${t.def} hold it.`, { target: t.x });
      return sortA(out);
    }
    if (v.battle && v.battle.stage === 'need') { const nd = v.battle.need[0], want = Math.min(nd.n, E.capacity(E.eligible(v, v.battle, nd.side, nd.f))); add(100, 'cas', `Choose ${plural(want, 'casualty', 'casualties')}: "Cheapest first" keeps your strongest units.`); return sortA(out); }
    if (S === 'buy') {
      const cap = capacity(v, pw), bought = tot(v.cart), held = tot(v.held[pw] || {}), money = v.money[pw];
      const hand = v.ev ? v.ev.hand.filter(h => !E.check(v, pw, { t: 'play', id: h.id })) : [];
      for (const h of hand) { const c = E.board(v.th).cards[h.id]; add(70, 'card', `Play your card "${c.name}" now: it can only be played at the start of your turn.`); }
      const t = threats(v, pw).find(q => q.danger >= 0.5 && q.imp >= 9);
      if (t) {
        const facHere = v.fac[t.x] && v.own[t.x] === pw && !P.noFactory, need = facHere ? holdNeed(v, pw, t.x) : null, afford = Math.floor(money / K.inf.cost);
        const head = t.att > t.def * 1.5 ? `${pn(v, t.x)} is ${outnumbered(t)}` : `${pn(v, t.x)} could fall next turn (${pct(t.danger)})`;
        if (need && need <= Math.min(afford + (v.cart.inf || 0), E.placeLimit(v, t.x))) add(95, 'defend', `${head}: infantry holds it cheapest. ${need} infantry ($${need * K.inf.cost}) placed there should hold it.`, { target: t.x, buy: { k: 'inf', n: need } });
        else add(90, 'defend', `${head}: buy infantry ($${K.inf.cost} each, defence 2) and move troops in during the non-combat move.`, { target: t.x, buy: { k: 'inf', n: Math.min(afford, cap.land) } });
      }
      if (!bought && money >= K.inf.cost) add(80, 'spend', `$${money} to spend; your factories place ${cap.land} new units this turn. Infantry ($3) holds ground, tanks ($6) take it.`);
      if (bought + held > cap.land && !P.noFactory) add(60, 'over', `Your factories place ${cap.land} this turn: ${bought + held - cap.land} of what you buy will wait for a later turn.`);
      else if (bought && money >= K.inf.cost) add(45, 'cash', `$${money} left: room for ${Math.min(Math.floor(money / K.inf.cost), Math.max(0, cap.land - bought - held))} more infantry, or tap Done buying.`);
      add(10, 'done', bought ? 'Done buying? Tap Done buying to plan your attacks.' : 'Tap Done buying when you have spent what you want. Money you keep carries over.');
      return sortA(out);
    }
    if (S === 'orders') {
      const plan = cached(vkey(v, pw, 'mkplan'), () => { try { return Bots.makePlan(asTurnOf(v, pw), pw); } catch (e) { return { orders: [] }; } });
      const written = v.sig.orders || [];
      const nx = plan.orders.find(o => !written.some(q => q.from === o.from && q.to === o.to));
      if (nx) add(90, 'order', `Write an order: ${nodes[nx.from].name} → ${pn(v, nx.to)} (${plural(tot(nx.u), 'unit')}). Tap the stack, then the target.`, { target: nx.to });
      if (!(v.sig.decoys || []).length) add(50, 'decoy', 'Add a decoy (the first is free): the enemy then has to guess which attack is real.');
      add(written.length ? 70 : 20, 'seal', written.length ? `${plural(written.length, 'order')} written: seal them. Calling an attack off later is free; attacking somewhere new costs a level.` : 'No orders yet: tap one of your stacks, then the place to attack. Or seal with none.');
      return sortA(out);
    }
    if (S === 'react') {
      const tel = v.sig.tel; if (tel) {
        const tg = (tel.attacks || []).filter(a => a.to != null && !N(v)[a.to].sea && E.friendly(v, v.own[a.to], pw));
        const big = tg.find(a => a.big) || tg.sort((a, b) => (E.SIZE_N[b.size] || 0) - (E.SIZE_N[a.size] || 0))[0];
        if (big) add(90, 'react', `The telegram names ${pn(v, big.to)}${big.size ? ` (a ${{ S: 'small', M: 'medium', L: 'large' }[big.size]} attack)` : ''}: dig in there (+1 defence in the first round) or reinforce it.`, { target: big.to });
        else add(80, 'react', `Read the telegram: the attacks come ${tel.sectors && tel.sectors.length ? 'in ' + tel.sectors.join(' and ') : 'soon'}. Reinforce or dig in where you are weakest.`);
      }
      add(10, 'next', 'Done reacting? Carry on: the attack comes next.');
      return sortA(out);
    }
    if (S === 'combat') {
      const plan = planAttacks(v, pw);
      const g = plan[0];
      if (g) {
        const fromTxt = g.groups.map(q => nodes[q.from].name).filter((x, i, l) => l.indexOf(x) === i).join(' and ');
        if (g.groups.some(q => q.raid)) add(80, 'raid', `Bomb the factory in ${pn(v, g.to)} from ${fromTxt}: each bomber that gets through costs them up to $6.`, { target: g.to });
        else if (g.empty && nodes[g.to].sea) add(82, 'take', `Only enemy transports in ${nodes[g.to].name}: sail in from ${fromTxt} and sink them.`, { target: g.to });
        else if (g.empty) add(82, 'take', `${nodes[g.to].name} is empty: move in from ${fromTxt} and take it (+$${nodes[g.to].value} a turn).`, { target: g.to });
        else add(85, 'attack', `Attack ${pn(v, g.to)} with ${plural(g.n, 'unit')} from ${fromTxt}: ${pct(g.win)} to win, you lose ~$${Math.round(g.aLoss)}, they lose ~$${Math.round(g.dLoss)}.`, { target: g.to });
      }
      const set = new Set(); for (let x = 0; x < nodes.length; x++) if (E.unitsAt(v, x).some(u => u.pw === pw && u.on == null) && E.unitsAt(v, x).some(u => E.isEnemy(v, u.pw, pw))) set.add(x);
      add(g ? 15 : 60, 'next', g ? 'When your attacks are set, tap Done, to the battles.' : set.size ? `${plural(set.size, 'battle')} set: tap Done, to the battles.` : 'Nothing worth attacking right now: tap Done, to the battles.');
      return sortA(out);
    }
    if (S === 'battle') {
      const b = v.battle;
      if (!b) { add(60, 'next', 'No battles left: on to the non-combat move.'); return sortA(out); }
      if (b.kind === 'raid') { add(80, 'raid', `Bombing raid on ${nodes[b.at].name}: anti-aircraft guns fire first, then each bomber rolls a die of damage.`); return sortA(out); }
      const f = forecast(v, pw, E.sideUnits(v, b, 'A').map(u => u.k), b.at);
      if (b.stage === 'decide' && f.win < 0.35 && !E.check(v, pw, { t: 'retreat' })) add(90, 'retreat', `The odds have turned (${pct(f.win)} to win from here): retreat to save what is left.`);
      else add(80, 'fight', `${pct(f.win)} to win from here: you lose ~$${Math.round(f.aLoss)}, they lose ~$${Math.round(f.dLoss)}. Roll the dice.`);
      return sortA(out);
    }
    if (S === 'noncombat') {
      const adrift = planesAdrift(v, pw);
      for (const u of adrift.slice(0, 1)) { const y = landingFor(v, pw, u); add(95, 'planes', y >= 0 ? `Your ${K[u.k].one} at ${nodes[u.at].name} has nowhere to land yet: fly it to ${nodes[y].name}.` : `Your ${K[u.k].one} at ${nodes[u.at].name} has nowhere to land in reach: it will be lost.`, { target: u.at }); }
      let a = null; try { a = Bots.think(v, pw); } catch (e) { a = null; }
      if (a && a.t === 'move') {
        const t = threats(v, pw).find(q => q.x === a.to), info = E.moveInfo(v, pw, a), what = typeof info === 'string' ? E.desc(a.u || {}) : E.desc(E.count(info.units));
        if (t && t.danger >= 0.3) add(85, 'reinforce', `${pn(v, a.to)} is ${t.att > t.def * 1.5 ? outnumbered(t) : `in danger (${pct(t.danger)})`}: move ${what} in from ${nodes[a.from].name}.`, { target: a.to });
        else if (typeof info !== 'string' && info.units.some(q => E.isAir(q.k))) add(80, 'land', `Land your planes: ${what} from ${nodes[a.from].name} to ${nodes[a.to].name}.`, { target: a.to });
        else add(50, 'forward', `Bring reserves forward: ${what} from ${nodes[a.from].name} to ${nodes[a.to].name}.`, { target: a.to });
      }
      add(10, 'done', 'Done moving? Every plane must end on land you held all turn, or 2 fighters on a carrier.');
      return sortA(out);
    }
    if (S === 'place') {
      const h = v.held[pw] || {};
      if (tot(h)) {
        let a = null; try { a = Bots.think(v, pw); } catch (e) { a = null; }
        if (a && a.t === 'place') { const t = threats(v, pw).find(q => q.x === a.at); add(80, 'place', `Place your ${a.k === 'fac' ? 'factory' : K[a.k].one} at ${nodes[a.at].name}${t && t.danger >= 0.3 ? `: it is in danger (${pct(t.danger)})` : ': nearest the front'}. Or "Place the rest for me".`, { target: a.at }); }
        else add(60, 'wait', `${E.desc(h)} can't be placed this turn: ${tot(h) > 1 ? 'they wait' : 'it waits'} for a later turn.`);
      }
      const ps = powerStatus(v, pw);
      add(tot(h) ? 20 : 70, 'end', ps.capLost ? 'End turn. With your capital lost you collect nothing.' : `End turn: you collect $${ps.income}${ps.parts.length > 1 ? ` (${partsText(ps.parts)})` : ''}.`);
      return sortA(out);
    }
    return sortA(out);
  }
  const sortA = a => a.sort((x, y) => y.pri - x.pri);

  // ---------- checklists for blocked actions (each agrees with IFE.check) ----------
  // buying one more unit of kind k
  function buyChecklist(v, pw, k) {
    const items = [], P = E.POW(v)[pw], sp = !K[k], cost = sp ? E.XCOST[k] : K[k].cost;
    const turn = mine(v, pw) && v.step === 'buy' && !(v.battle && v.battle.stage === 'need');
    mark(items, 'turn', turn, turn ? 'your buy step' : 'units are bought in the buy step, at the start of your turn');
    if (!sp && P.buys) mark(items, 'kind', P.buys.includes(k), P.buys.includes(k) ? `${P.name} can buy ${K[k].many}` : `${P.name} buys only ${P.buys.map(q => K[q].many).join(' and ')}`);
    if (k === 'fac') mark(items, 'option', !!v.opts.factories, v.opts.factories ? 'new factories are on' : 'factories can\'t be bought (the New factories option is off)');
    if (sp && k !== 'fac') { const e = E.specialError(v, pw, k, ((v.cart || {})[k] || 0) + 1); mark(items, 'rule', !e, e ? e.replace(/\.$/, '').replace(/^./, c => c.toLowerCase()) : k === 'hut' ? 'room for a hut at your capital' : 'the enemy reads your code: a new cipher helps'); }
    mark(items, 'money', v.money[pw] >= cost, `$${v.money[pw]} of $${cost}`);
    if (!sp && !P.noFactory) { const cap = capacity(v, pw), n = tot(v.cart || {}) + tot((v.held || [])[pw] || {}); items.push({ key: 'room', ok: true, info: true, text: n < (E.isSea(k) ? cap.sea || cap.land : cap.land) ? `ℹ your factories place ${cap.land} this turn (${n} bought)` : `ℹ more than your factories place this turn: it waits for a later turn` }); }
    return done(items);
  }
  // placing one new unit of kind k at x
  function placeChecklist(v, pw, k, x) {
    const items = [], P = E.POW(v)[pw], n = N(v)[x], h = (v.held || [])[pw] || {};
    const turn = mine(v, pw) && v.step === 'place';
    mark(items, 'turn', turn, turn ? 'your place step' : 'new units are placed at the end of your turn');
    const nm = k === 'fac' ? 'factory' : K[k].one;
    mark(items, 'held', h[k] >= 1, h[k] >= 1 ? `${h[k]} ${h[k] > 1 && k !== 'fac' ? K[k].many : nm} waiting` : `no ${nm} waiting to be placed`);
    if (k === 'fac') {
      mark(items, 'own', !n.sea && v.own[x] === pw && v.orig[x] === pw, !n.sea && v.own[x] === pw && v.orig[x] === pw ? 'your own land' : 'a factory goes in your own home land');
      if (!n.sea) { mark(items, 'free', !v.fac[x], v.fac[x] ? 'there is a factory here already' : 'no factory here yet'); mark(items, 'value', n.value >= 1, `worth ${n.value} (needs 1 or more)`); mark(items, 'held', !v.capT[x], v.capT[x] ? 'taken this turn' : 'held since the turn began'); }
      return done(items);
    }
    if (P.noFactory) {
      mark(items, 'kind', k === 'inf', k === 'inf' ? 'infantry' : 'only infantry joins without a factory');
      const ok = !n.sea && v.own[x] === pw && !(P.stay && E.restricted(v, pw, x));
      mark(items, 'own', ok, ok ? `your land in ${n.name}` : P.stay ? 'Chinese land you hold' : 'land you hold');
      if (ok) { mark(items, 'held', !v.capT[x], v.capT[x] ? 'taken this turn' : 'held since the turn began'); const p = (v.placed || {})[x] || 0; mark(items, 'limit', p < 2, `${p} of 2 placed here this turn`); }
      return done(items);
    }
    if (E.isSea(k)) {
      mark(items, 'sea', !!n.sea, n.sea ? 'a sea zone' : 'ships go into a sea zone');
      if (n.sea) {
        const facs = n.adj.filter(f => !N(v)[f].sea && v.own[f] === pw && v.fac[f]);
        const room = facs.filter(f => !v.capT[f] && ((v.placed || {})[f] || 0) < E.placeLimit(v, f));
        mark(items, 'fac', facs.length > 0, facs.length ? `next to your factory in ${N(v)[facs[0]].name}` : 'next to one of your coastal factories');
        if (facs.length) mark(items, 'room', room.length > 0, room.length ? `room there this turn` : `${N(v)[facs[0]].name} has placed all it can this turn`);
        const foe = E.unitsAt(v, x).some(u => E.isEnemy(v, u.pw, pw)); mark(items, 'clear', !foe, foe ? 'enemy ships in this sea zone' : 'no enemy ships here');
      }
      return done(items);
    }
    const fac = !n.sea && v.own[x] === pw && !!v.fac[x];
    mark(items, 'fac', fac, fac ? `your factory in ${n.name}` : 'new units appear at your factories (gold places)');
    if (fac) { mark(items, 'held', !v.capT[x], v.capT[x] ? 'taken this turn' : 'held since the turn began'); const p = (v.placed || {})[x] || 0, L = E.placeLimit(v, x); mark(items, 'limit', p < L, `${p} of ${L} placed here this turn`); }
    return done(items);
  }
  // a move of the units u (by kind) from one place to another, in the combat or non-combat move. The items are the
  // rules a person runs into; anything else the rules refuse is added as the last item in the rules' own words.
  function moveChecklist(v, pw, from, to, u) {
    const items = [], nodes = N(v), S = v.step, combat = S === 'combat', a = { t: 'move', from, to, u: Object.assign({}, u) };
    const turn = mine(v, pw) && (combat || S === 'noncombat');
    mark(items, 'turn', turn, turn ? (combat ? 'your combat move' : 'your non-combat move') : 'units move in your combat or non-combat move');
    const list = v.u.filter(q => q.pw === pw && q.at === from && q.on == null);
    const ks = Object.keys(u).filter(k => u[k] > 0), ready = ks.every(k => list.filter(q => q.k === k && E.mvLeft(q) > 0).length >= u[k]);
    if (turn && ks.length) {
      mark(items, 'units', ready, ready ? `${E.desc(u)} with moves left` : 'those units have no moves left this turn');
      const air = ks.filter(k => E.isAir(k)), landK = ks.filter(k => E.isLand(k)), seaK = ks.filter(k => E.isSea(k));
      const cls = landK.length ? 'land' : seaK.length ? 'sea' : 'air', T = nodes[to];
      if (ready && !(landK.length && (T.sea || nodes[from].sea))) {
        const picked = k => list.filter(q => q.k === k).sort((a, b) => E.mvLeft(b) - E.mvLeft(a)).slice(0, u[k]);
        const range = Math.min(...ks.map(k => Math.min(...picked(k).map(E.mvLeft)))), blitz = landK.length > 0 && landK.every(k => k === 'tank');
        const path = E.findPath(v, pw, from, to, cls, range, { blitz, sub: seaK.length && seaK.every(k => k === 'sub') });
        const steps = cls === 'land' ? E.board(v.th).DL[from][to] : cls === 'sea' ? (E.board(v.th).DS[from] || [])[to] : E.board(v.th).DA[from][to];
        mark(items, 'reach', !!path, path ? `in reach: ${plural(path.length, 'step')}, ${range} move${range === 1 ? '' : 's'} left` : `out of reach: ${steps == null || steps >= 99 ? 'no way there' : plural(steps, 'step')}${range ? `, ${range} move${range === 1 ? '' : 's'} left` : ''}`);
        if (path && air.length) {
          for (const k of air) {
            const left = Math.min(...picked(k).map(E.mvLeft)) - path.length;
            if (combat) { const okL = E.canLandWithin(v, pw, to, k, left); mark(items, 'land', okL, okL ? `somewhere to land after the battle (${left} move${left === 1 ? '' : 's'} left)` : `no land of yours within ${left} move${left === 1 ? '' : 's'} after the battle: this ${K[k].one} would be lost`); }
            else { const okL = E.landingOK(v, pw, to, k, T.sea ? (u.ftr || 0) : 0); mark(items, 'land', okL, okL ? (T.sea ? 'room on a carrier' : 'land you held all turn') : T.sea ? (k === 'bmb' ? 'bombers can\'t land on carriers' : 'not enough room on carriers there (2 fighters each)') : 'planes land only on land you held all turn'); }
          }
        }
        if (path) {
          const foe = E.unitsAt(v, to).some(q => E.isEnemy(v, q.pw, pw)), enemyLand = !T.sea && E.isEnemy(v, v.own[to], pw);
          if (combat && cls === 'land') mark(items, 'target', enemyLand, enemyLand ? (foe ? 'enemy land with defenders: a battle' : 'empty enemy land: taken at once') : 'your own side\'s land: move there in the non-combat move');
          if (!combat) mark(items, 'target', !foe && (T.sea || E.friendly(v, v.own[to], pw)), foe ? 'the enemy is there: only in the combat move' : T.sea || E.friendly(v, v.own[to], pw) ? 'friendly ground' : 'enemy land: only in the combat move');
        }
      }
    }
    const err = E.check(v, pw, a);
    if (err && items.every(i => i.ok)) mark(items, 'rule', false, err.replace(/\.$/, '').replace(/^./, c => c.toLowerCase()));
    return done(items);
  }
  // retreating from the battle being fought
  function retreatChecklist(v, pw) {
    const items = [], b = v.battle;
    const turn = mine(v, pw) && v.step === 'battle' && !!b && b.A === pw;
    mark(items, 'turn', turn, turn ? 'your attack' : 'only the attacker retreats, during its battle');
    if (!turn) return done(items);
    mark(items, 'round', b.stage === 'decide', b.stage === 'decide' ? 'after a round of fire' : 'retreat comes after a round of fire');
    const back = E.sideUnits(v, b, 'A').some(u => u.amph == null && u.from != null && u.from !== b.at);
    mark(items, 'way', back, back ? 'units that came over land or sea can go back' : 'troops that landed from the sea can\'t retreat');
    const wx = E.wxSet(v).has(b.at); mark(items, 'wx', !wx, wx ? 'weather here: nothing moves out of it this round' : 'no weather in the way');
    return done(items);
  }

  // ---------- while you were away ----------
  // fxs: the events since your last turn; pws: the powers you command. Short lines, the most important first.
  function away(fxs, v, pws) {
    const L = [], P = E.POW(v), nodes = N(v), me = new Set(pws), name = x => pn(v, x), enemy = p => p >= 0 && !me.has(p) && pws.some(q => E.isEnemy(v, p, q));
    const bought = {}, inc = {};
    for (const f of fxs) {
      if (f.kind === 'battleEnd' && me.has(f.D)) L.push([10, `⚔ ${P[f.A].short} attacked ${nodes[f.at].name}: ${f.win === 'A' ? (f.cap ? 'they took it' : 'they won') : f.win === 'D' ? 'you held it' : 'neither side could finish it'} (you lost ${E.desc(f.dLost)}; they lost ${E.desc(f.aLost)})`]);
      else if (f.kind === 'capture' && me.has(f.prev) && enemy(f.by)) { if (!fxs.some(q => q.kind === 'battleEnd' && q.at === f.at && q.seq > f.seq && q.seq < f.seq + 6 && q.cap)) L.push([nodes[f.at].vc ? 10 : 8, `🚩 ${P[f.by].short} took ${nodes[f.at].name}${nodes[f.at].vc ? ` (★ ${nodes[f.at].vc})` : ''}${f.plunder ? ` and $${f.plunder} from your treasury` : ''}`]); }
      else if (f.kind === 'capture' && me.has(f.pw) && f.pw !== f.by) L.push([8, `🚩 ${P[f.by].short} freed ${nodes[f.at].name} for you`]);
      else if (f.kind === 'raid' && me.has(f.def)) L.push([9, `💣 Bombers raided ${nodes[f.at].name}: -$${f.dmg}`]);
      else if (f.kind === 'react' || (f.kind === 'move' && f.react && enemy(f.pw))) L.push([5, `📡 ${P[f.pw].short} reacted to your signal: ${f.react} at ${nodes[f.to].name}`]);
      else if (f.kind === 'income') { if (me.has(f.pw)) L.push([7, `💰 You collected $${f.n}${f.parts && f.parts.filter(p => p[1]).length > 1 ? ` (${partsText(f.parts.filter(p => p[1]))})` : ''}`]); else if (enemy(f.pw)) inc[f.pw] = (inc[f.pw] || 0) + f.n; }
      else if (f.kind === 'buy' && enemy(f.pw)) { const b = bought[f.pw] || (bought[f.pw] = {}); for (const k in f.cart) if (K[k]) b[k] = (b[k] || 0) + f.cart[k]; }
      else if (f.kind === 'money' && me.has(f.pw) && f.n) L.push([6, `🃏 ${f.n > 0 ? '+' : '-'}$${Math.abs(f.n)} from an event card`]);
      else if (f.kind === 'cas' && f.card && me.has(f.pw)) L.push([7, `🃏 An event card cost you ${E.desc(f.lost)} in ${nodes[f.at].name}`]);
      else if (f.kind === 'lost' && enemy(f.pw)) L.push([4, `✈ ${P[f.pw].short} lost ${E.desc(f.u)}: nowhere to land`]);
      else if (f.kind === 'signal' && enemy(f.pw) && f.up) L.push([5, `📡 ${P[f.pw].short} codebreakers reached level ${f.lvl}`]);
      else if (f.kind === 'card' && f.played == null) { const c = E.board(v.th).cards[f.id]; if (c) L.push([4, `🃏 New event card: ${c.name}`]); }
    }
    for (const p in bought) if (tot(bought[p])) L.push([6, `🛒 ${P[p].short} bought ${E.desc(bought[p])}`]);
    for (const p in inc) L.push([3, `💰 ${P[p].short} collected $${inc[p]}`]);
    return L.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  // ---------- the guided first game ----------
  // coach cards on the real board, in the order of a first turn. target: a CSS selector to highlight (the first match on
  // screen); wait: 'act' moves on by itself once you do the thing (buy a unit); need: only when that option is on.
  const TOUR = [
    { id: 'goal', title: 'How to win', target: '#meterBox', text: 'The war is won on <b>victory cities</b> ★. This bar shows how many the Axis holds and the mark it needs by the last round. Taking an enemy <b>capital</b> can end the war at once.' },
    { id: 'round', mode: 'simul', title: 'Everyone at once', target: '#hint .step', text: 'Every round all sides act <b>at the same time</b>: <b>Buy & place</b> → <b>Plan</b> your moves → <b>Codebreakers</b> (a few orders are cracked, both ways; change your plan) → all moves happen at once → <b>Battles</b> → <b>Reinforce</b> (move troops up; they don\'t fight) → income. The ✓ by each power in the top bar shows who is done.' },
    { id: 'steps', mode: 'turns', title: 'A turn in five steps', target: '#hint .step', text: 'Each turn: <b>Buy</b> → <b>Combat move</b> → <b>Battles</b> → <b>Non-combat move</b> → <b>Place</b> new units, then you collect income. This tag always shows the step you are in.' },
    { id: 'buy', title: 'What to buy', target: '#panel .shop', text: 'Each unit shows its price and <b>A</b>ttack, <b>D</b>efence and <b>M</b>oves: it hits on a die roll of its number or less. <b>Infantry</b> ($3, defence 2) holds ground cheapest; <b>tanks</b> ($6) move 2 and take land.' },
    { id: 'try', title: 'Try it now', target: '#panel .buy', wait: 'act', text: 'Tap <b>+</b> on a unit to buy it. The 💡 line under the map says what is most needed and why ("Kiev is outnumbered 3 to 1: infantry holds it cheapest"). Tap the 💡 line to fly to the place.' },
    { id: 'code', mode: 'simul', title: 'Orders in code', target: '#who', text: 'Your plan goes out in code: each order (a target) gets a secret number from 1 to 6, and the numbers repeat after 6. Each side rolls a die per <b>📡 intercept station</b>: a die cracks <b>every</b> enemy order with its number, so a big plan shows more of itself. Two dice on one number read deeper ("Intercepted: 4 infantry Kiev → Smolensk", blue). Yours they crack show 👁 SEEN (orange).' },
    { id: 'orders', mode: 'turns', title: 'Orders and codebreaking', target: '#who', need: 'signals', text: 'With <b>Signals</b> on, you write your attack orders after buying and <b>seal</b> them. The enemy reads them decoded to its <b>cipher wheel</b> level (0 to 5) and can react. Decoys make them guess.' },
    { id: 'plan', mode: 'simul', title: 'Plan your moves', target: '#coachLine', text: 'In the <b>Plan</b> step, tap a stack with a gold ring, then where it goes: red to attack, gold to move. The dock shows your odds against what is there now, but <b>the enemy moves too</b>: bring enough. Planes that attack fly home by themselves after the battle.' },
    { id: 'labels', mode: 'simul', title: 'Orders and their labels', target: '#coachLine', text: '<b>An order is one target</b>: every unit you send there, from anywhere, joins it, and there is no limit. Give each a label: <b>✅ Definite</b> (it can\'t be changed after the codebreakers), <b>❔ Maybe</b> (you can still change it) or <b>🎭 Decoy</b> (it never happens: it only fools their codebreakers). Artillery can also <b>💥 bombard</b> next door without moving in.' },
    { id: 'attack', mode: 'turns', title: 'Attack with a forecast', target: '#coachLine', text: 'In the <b>combat move</b>, tap a stack with a gold ring, then a red place. The dock lists every target in reach with your <b>chance to win</b> and the losses to expect, so you can compare before you commit.' },
    { id: 'enemy', mode: 'turns', title: 'What the enemy plans', target: '#coachLine', text: '<b>⚠ FORECAST</b> arrows, dashed in the enemy\'s colour, are a <b>guess</b> at what it will attack <b>next turn</b>, not its real orders. Hover or tap an enemy stack: its card says "Next ... turn:" and where it is heading. 🗺 Key on the map lists every arrow.' },
    { id: 'enemy', mode: 'simul', title: 'What the enemy plans', target: '#mapKey', text: 'You only learn the enemy\'s plan by <b>breaking its code</b>. <b style="color:#7fd0f0">🔓 Blue arrows</b>: its real orders your stations cracked. <b style="color:#f0b86a">👁 Orange</b>: yours it cracked. <b>No blue arrow doesn\'t mean no attack</b>: what wasn\'t cracked stays hidden. Tap an arrow to learn more; 🗺 Key lists them all.' },
    { id: 'land', mode: 'turns', title: 'Planes must land', target: '#hint', text: 'Planes fight, then must land: in the <b>non-combat move</b> fly each one to land you held all turn, or 2 fighters to a carrier. Tap a place a stack can\'t reach and a checklist says why.' },
    { id: 'defences', title: 'Wire, mines and aces', target: '#who', text: 'Troops that stay put can put up <b>barbed wire</b> (it stops an attacker\'s first hit). Warships can drop <b>mines</b> where they leave; only destroyers find and sweep them. Planes that win battles become <b>aces</b> (★). Every few battles won bring <b>free troops</b> (🎖 in the top bar).' },
    { id: 'clash', mode: 'simul', title: 'Battles, then Reinforce', target: '#hint', text: 'Battles go one at a time: border clashes, sea, landings, land. After each round of dice <b>either side may pull back</b> with a <b>coward\'s roll</b>: make the number and get away clean, miss and they fire once more first. Then <b>Reinforce</b>: units that didn\'t move or fight move up into your own land and seas, everyone at once, no battles.' },
    { id: 'income', mode: 'turns', title: 'Place and get paid', target: '#bank', text: 'New units appear at your <b>factories</b> (as many as the land is worth). Then you <b>collect income</b>: the value of all your land. The treasury ticks up and the 💡 line says how much. Replay this tour from ☰.' }
  ];
  const tourSteps = opts => TOUR.filter(t => (!t.need || (opts && opts[t.need])) && (!t.mode || (t.mode === 'simul') === !!(opts && opts.simul)));

  // ---------- barbed wire, mines, aces and free troops, in plain words (both modes) ----------
  function defenceRules(o) {
    const M = E.MINE, A = E.ACE, W = E.WINS, sim = !!(o && o.simul);
    return `<h3 id="r-defences">Barbed wire, mines, aces and free troops</h3><ul>
      <li><b>🚧 Barbed wire.</b> Troops that stay put can put up wire in a territory their side holds (${sim ? 'tap the stack in the Plan step, then "Wire here"; it goes up at the end of the round' : 'select the stack in the non-combat move, then "Wire here"'}). One line a territory. It stays for the rest of the war, even if the territory changes hands. While the side that built it defends there, <b>the wire stops one of the attacker's hits in the first round</b> of a battle. The other side can clear it the same way ("Clear enemy wire").</li>
      <li><b>💣 Mines.</b> Warships (not transports) can drop mines in the sea zone they move out of: switch on "Drop mines" before you tap where they go. Where your minefields are is secret: only you see them on your map. Any surface ship that sails into a minefield, <b>yours too</b>, rolls a die and is hit on ${M.hitOn === 2 ? '1 or 2' : '1 to ' + M.hitOn} (a transport sinks with its troops; a battleship is damaged first). Submarines pass through.</li>
      <li><b>🧹 Destroyers</b> are the only ships that find and clear mines. A destroyer one sea zone away finds a minefield on ${M.find}-6 and, the same turn, sweeps it on 1-${M.sweep}; found but not swept, it shows on the map. A destroyer that sails into a minefield is struck like any ship first, then, if it is still afloat, sweeps on 1-${M.sweep}. So send destroyers ahead of transports.</li>
      <li><b>✈ Aces.</b> Each plane keeps its record. A battle won (with the plane in it) is a victory: ${A.at[1]} makes it an <b>ace, level 2</b>, ${A.at[2]} level 3, ${A.at[3]} level 4. Aces hit more easily: +${A.bonus[2]} at levels 2 and 3, +${A.bonus[4]} at level 4. A plane keeps its level wherever it flies; stacks don't share levels. Your casualties come from lower levels first. The ★ number on a stack is its best ace.</li>
      <li><b>🎖 Free units.</b> Each side counts the battles it wins (bombing raids don't count). Each side's <b>next draw of ${W.draw} units</b> is always on show to everyone (tap 🎖 in the top bar): "Next at 6 wins: tank, fighter, infantry, infantry, destroyer". At ${W.at.slice(0, 5).join(', ')}… wins the side <b>picks ${W.keep} of the ${W.draw}</b> at its next buy${sim ? ' (in secret, with the rest of the buy)' : ' (in the buy step of the power the draw is for)'}, places them like bought units, and the next draw is rolled. Cheap units come up more often; ships only for a power with a coastal factory.</li></ul>`;
  }

  // ---------- the rules of a simultaneous round, in plain words (How to play shows them) ----------
  function simRules(o) {
    const C = E.CODEBREAK, sig = !!(o && o.signals);
    return `<h3 id="r-round">A round: everyone at once</h3><ul>
      <li><b>1. Buy and place.</b> Every side buys at the same time and puts its new units at its factories (as many a round as the territory is worth; ships in a sea zone next to a coastal factory). Nobody sees what the others bought until everyone presses <b>Done</b>. Units you don't place go to the factory nearest the front. New units defend at once and can move from the next round.</li>
      <li><b>2. Plan.</b> Every side plans all its moves in secret: land, sea and air, attacks and ordinary moves. Moving into enemy land or a sea zone with enemy ships is an attack; anything else is a move. There is <b>no limit</b> on orders. An <b>order is one target</b> (a territory or a sea zone): every unit you send there, from any start, by land, sea or air, joins it. Kiev → Smolensk and Orsha → Smolensk are one order; Kiev → Smolensk and Kiev → Bryansk are two. A landing is part of its target's order, with the transports carrying the troops and the warships in the sea zone they land from. Ordinary moves into your own land are orders too (their target is where they go). Each order has a label: <b>✅ Definite</b> (locked once you press Done: after the codebreakers you can add units to it, but not cancel it, retarget it or take a group out), <b>❔ Maybe</b> (the default: you may still cancel it, send it or one of its groups somewhere else; left alone, it happens as planned) or <b>🎭 Decoy</b> (it never happens: a target named with a stack of yours that could reach it, only to fool the enemy's codebreakers; it is free, it gets a number like any order, and its units stay free for other orders). <b>💥 Artillery bombard:</b> instead of moving, artillery may fire from where it stands into enemy land next door: one shot each at 2, after the sea battles and landings and before the land battles; the target's own artillery fires back once (anti-aircraft guns don't: they only fire at planes). A bombard is an order to that target, like any other. Planes that attack fly home by themselves after the battle (to where you sent them, else where they took off, else the nearest place they can reach; with nowhere to land they are lost). A transport that lands its troops stays where it is.</li>
      <li><b>3. Codebreakers.</b> The plans are sent in code. Only <b>📡 intercept stations</b> break codes: with none, nothing is cracked. When everyone is done, each side rolls <b>one die per station</b> (up to ${C.stn}). <b>Each plan's orders are numbered 1 to ${C.slots} in secret, and the numbers repeat</b> (the 7th order is 1 again; nobody picks which is which), so every order can be cracked. A die cracks <b>every</b> order with its number, in <b>every</b> enemy plan: the more orders a plan has, the more a die finds (a 6 finds nothing in a plan of 5 orders or fewer). A cracked order never shows its label: a decoy reads exactly like a real order. How much of a cracked order you read goes by the codebreaking ladder: ${sig ? 'your side\'s <b>codebreaking level</b> (0 to 5: huts, captured codebooks and new ciphers change it)' : '<b>level ' + C.plain + '</b> (where it starts, its target and its size; with Signals on, your side\'s own codebreaking level)'}, never below 1. <b>Two dice on the same number read that order one level deeper</b>, three dice two levels, up to 5. The levels: <b>1</b> where it comes from (its start places, or their regions if there are more than 3); <b>2</b> + the target (the main blow's stays blacked out, █████); <b>3</b> + its size; <b>4</b> + the kinds of troops, "by sea" for a landing; <b>5</b> every unit and where each group comes from ("Smolensk ← 4 infantry from Kiev, 1 fighter from Orsha"). The roll plays out in the codebreakers step ("📡 3 stations: ⚂ ⚂ ⚅ → order 3 cracked at level 4 (a pair); the 6 missed"), blue arrows on the map. The orders of yours the enemy cracked are marked <b>SEEN</b>. Then everyone may change their plan and presses Done again.</li>
      <li><b>4. Every move at once.</b> All plans are opened together and every unit moves.</li>
      <li><b>Border clash:</b> if enemy groups cross the <b>same border in opposite directions</b> (Kiev → Smolensk while Smolensk → Kiev), they meet on it and fight each other alone, before any other battle, both rolling their attack numbers. After each round of dice either may pull back (it loses the clash). <b>The winner chooses</b> to carry on to where it was going or to stay where it started. <b>The loser falls back to a third place</b>: one of its own, next to where it started, neither side of the clash (it picks, in secret, at the same time as the winner). With no such place it stays where it started.</li>
      <li><b>📡 Intercept station</b> (buy, $${E.XCOST.stn} each, placed in a territory you held all round): one codebreaking die each round, up to ${C.stn} a side (so 1 or 2 is a normal buy, ${C.stn} a big one: $${E.XCOST.stn * C.stn}). More dice crack more orders, and more pairs read deeper. It goes with its territory, like a factory: if the enemy takes it, it rolls for them.${sig ? ' Huts and new ciphers still raise or cut the codebreaking levels that cracks are read at.' : ''}</li>
      <li><b>5. Battles, one at a time, in this order:</b> border clashes, then sea battles, then troops land from the sea (if their transport survived and no enemy warships are left in its sea zone), then land battles and bombing raids. Enemy land with nothing that fights is taken at once; tanks take the empty enemy land they drive through unless the enemy also arrives there.</li>
      <li><b>Who defends:</b> on land, whoever holds the territory (troops that moved in to help it defend too). At sea, the side that was there before the round; if both fleets sailed in, both attack.</li>
      <li><b>Pull back: the coward's roll</b> (Dec 12). After each round of dice <b>either side</b> may pull back, attacker or defender (when both may, both decide at once, in secret). The side rolls one die: <b>${E.RETREAT.need}+</b> gets away clean (${E.RETREAT.need - E.RETREAT.fast}+ when every unit leaving moves 2 or more, ${E.RETREAT.need + E.RETREAT.out}+ when it is outnumbered). On a miss the enemy fires once more, free, at the leaving units; the survivors still go. Attackers go back where they came from; defenders go next door to a place of their own with no enemy in it, and leave this one to the attacker. Before Dec 12: after each round of dice the side that moved in may pull back to where its units came from (or a neighbouring territory of its own with no enemy in it). If both sides moved in, both decide at the same time, in secret. Troops that landed from the sea can't pull back, and nothing pulls back out of weather.</li>
      <li><b>6. Reinforce.</b> After all the battles, units that didn't move or fight this round may move up toward the front, with their normal moves, into land your side already holds with no enemy in it (never empty, neutral or enemy land; planes land on your land). Warships and transports move into sea zones with no enemy ships, and transports may carry fresh troops to land your side holds. If both sides' ships end in one sea zone, they both turn back. New units still wait a round. These moves aren't orders (they don't count toward the ${C.maxOrders} and can't be cracked), every side makes them at the same time, in secret, and they start no battles. A decoy's units can reinforce; units that moved in a real order can't. Press <b>Skip reinforcing</b> if you don't need any.</li>
      <li><b>7. Income.</b> Planes land, battleships are repaired, and every power collects money for the land it holds. Then the next round begins.</li>
      <li><b>Nothing leaks:</b> until everyone is done, your plan stays on your own screen. The game (and an online room) only gets a seal of it: a code that proves later that you didn't change it. Then each screen opens its own plan by itself.</li></ul>`;
  }

  const IFHelp = { clearCache: () => memo.clear(), capacity, powerStatus, threats, holdNeed, placeStatus, forecast, attackOptions, nextEnemies, intents, planAttacks, planesAdrift, landingFor, advice,
    buyChecklist, placeChecklist, moveChecklist, retreatChecklist, away, TOUR, tourSteps, simRules, defenceRules };
  if (node) module.exports = IFHelp; else root.IFHelp = IFHelp;
})(typeof window !== 'undefined' ? window : globalThis);
