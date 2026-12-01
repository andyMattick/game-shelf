/* Outlaw Trail: 1-v-1 (the gang against a human Marshal). The protocol, with no DOM: window.OTVs in the browser,
 * module.exports in Node (tests/vs-rules.js runs a whole match through it with a bot on each side).
 *
 * One room document (arcade-kit/net.js) holds only what both players may see:
 *   game.pub   written by the gang's device: the public face of the run (day, heat, notoriety, the map, sightings,
 *              the papers, the town the gang is in and its three targets, requests to the Marshal's device)
 *   game.mar   written by the Marshal's device: his men (hires are in the papers), seals over his placements and
 *              his front, the answers his device gives to scouts, his public cards and his orders inside a scene
 *   game.live  the gang's device, during a heist or getaway: what the law's men can see right now (Scene.lawView)
 *   game.caps  the gang's device, after each scene: its start and every order, so the Marshal's device can re-run it
 * The gang's device runs the authoritative run (engine.js, scene.js) and keeps it to itself (the full state is in its
 * localStorage, never in the doc). The Marshal's device keeps his secrets (placements, salts, his OT key, his front,
 * his money and his hand of cards). Seals (seal.js) make every secret checkable when it is opened. */
(function (root) {
  'use strict';
  const OT = root.OT || require('./engine.js'), Sc = root.OTScene || require('./scene.js'), Bots = root.OTBots || require('./bots.js');
  const C = root.OTContent || require('./content.js'), Seal = root.OTSeal || require('./seal.js');
  const V = C.VS, BANDS = ['north', 'middle', 'south'];
  const clone = o => JSON.parse(JSON.stringify(o));
  const menCount = f => Object.values(f || {}).reduce((a, b) => a + b, 0);

  // the Marshal's character (content.js LAWMEN): what he pays, what he starts with, what he can't hire
  const LM = id => C.LAWMEN[id] || C.LAWMEN.county;
  function hireCost(mchar, k) { const H = (LM(mchar).hire || {})[k]; return k === 'sharp' ? V.sharp.cost : H && H.cost != null ? H.cost : V.hire[k].cost; }
  function hireNotor(mchar, k) { const H = (LM(mchar).hire || {})[k]; return k === 'sharp' ? 0 : H && H.notor != null ? H.notor : V.hire[k].notor; }
  function cardCost(mchar, id) { const c = (LM(mchar).cards || {})[id]; return c != null ? c : V.cards[id].cost; }
  const income = (mchar, notor, heat) => Math.max(100, V.income(notor, heat) + (LM(mchar).income || 0));
  function newGame(o) {
    const mchar = o.mchar && C.LAWMEN[o.mchar] ? o.mchar : 'county', char = o.char && C.OUTLAWS[o.char] ? o.char : 'nobodies';
    return { v: 1, gid: Seal.randomHex(6), seed: o.seed != null ? o.seed : Math.floor(Math.random() * 2e9), gang: o.gang || 'quiet', char, mchar, solo: o.solo ? { rideOk: 0 } : undefined, seats: { gang: o.gangCid, marshal: o.marshalCid }, names: { gang: o.gangName || 'The gang', marshal: o.marshalName || 'The Marshal' },
      pub: null, mar: { force: clone(LM(mchar).force || V.startForce), sharp: 0, hires: [], round: null, pushSeals: {}, pushOpen: {}, cards: [], orders: [], deadSeen: 0, verify: [], ready: false }, live: null, caps: [] };
  }
  // who the game waits on (GameSave.whoMoves): the Marshal while he places his men, otherwise the gang
  function waitingOn(g) {
    if (!g || !g.pub || g.pub.result) return [];
    if (g.pub.round && g.pub.round.stage === 'placing' && !(g.mar.round && g.mar.round.n === g.pub.round.n)) return [g.seats.marshal];
    return [g.seats.gang];
  }

  // ================= the gang's device =================
  // store: { get(key), set(key, value) } (localStorage in the browser). The run never leaves this device.
  function GangSide(store, gid) {
    const KEY = 'ot:vs:' + gid + ':gang';
    let L = store.get(KEY) || null; // { st, pending, lookN, opened: { round: { i: text } }, fair: [] }
    const self = {
      get st() { return L && L.st; }, get pending() { return L ? L.pending : {}; }, get local() { return L; },
      save() { store.set(KEY, L); },
      start(game, extra) {
        if (L && L.st) return false;
        const st = OT.newRun({ seed: game.seed, gang: game.gang, vs: true, char: game.char, mchar: game.mchar, persona: extra && extra.persona });
        st.vs.mapPub = { nodes: st.map.nodes.map(n => ({ id: n.id, col: n.col, row: Math.round(n.row * 100) / 100, type: n.type, name: n.name })), edges: st.map.edges, cols: st.map.cols };
        L = { st, pending: {}, lookN: 0, opened: {}, fair: [], seen: { cards: 0, orders: 0, force: '' } };
        self.save(); return true;
      },
      // read what the Marshal's device has written and bring it into the run; true if the run changed
      sync(game) {
        if (!L || !L.st || !game || !game.mar) return false;
        const st = L.st, M = game.mar, P = L.pending; let ch = false;
        const apply = a => { try { OT.apply(st, a); ch = true; return true; } catch (e) { return false; } };
        if (st.phase === 'over') return false;
        // his men (and the newspaper's list of new hires)
        const fk = JSON.stringify([M.force, M.sharp]);
        if (fk !== L.seen.force) { const hires = (M.hires || []).slice(L.seen.hires || 0).map(h => `a ${C.NPCS[h.k] ? C.NPCS[h.k].name.toLowerCase() : 'sharpshooter'}`); apply({ t: 'mforce', force: M.force, sharp: M.sharp, hires }); L.seen.force = fk; L.seen.hires = (M.hires || []).length; ch = true; }
        // his public cards
        for (const c of M.cards || []) if (c.seq > L.seen.cards) { L.seen.cards = c.seq; apply({ t: 'mcard', id: c.id }); }
        // his orders inside a scene (applied between two ticks, and logged by the scene so it replays)
        for (const o of M.orders || []) if (o.id > L.seen.orders) { L.seen.orders = o.id; if (st.scene && st.scene.sid === o.sid) { Sc.order(st, o.o); ch = true; } }
        // the plan: his seals arrive, then answers to the scouts, then everything opened when the gang rides in
        const R = M.round, plan = st.plan;
        if (plan && plan.vs && R && R.n === plan.vs.n) {
          if (plan.vs.stage === 'placing' && R.seals) { plan.vs.stage = 'scout'; ch = true; }
          if (P.look && R.answers && R.answers[P.look.id]) {
            const lk = P.look, text = Seal.otOpen(R.A, lk.chooser, R.answers[lk.id], lk.target);
            const val = text && Seal.open(text, R.seals[lk.target]);
            if (val) { (L.opened[R.n] = L.opened[R.n] || {})[lk.target] = text; apply({ t: 'look', target: lk.target, by: lk.by, open: val }); }
            else L.fair.push(`round ${R.n}: a scout's answer didn't match the Marshal's seal`);
            P.look = null; ch = true;
          }
          if ((P.rob || P.skip) && R.open) {
            const vals = R.open.map((t, i) => Seal.open(t, R.seals[i]));
            const why = checkPlacement(st, R, vals, L.opened[R.n] || {});
            if (why) L.fair.push(`round ${R.n}: ${why}`);
            const open = vals.map(v => v || { men: [] });
            L.lastRound = { n: R.n, node: plan.node, town: OT.here(st).name, targets: plan.targets.map(t => ({ type: t.type, size: t.size, map: t.map })), stage: 'done', looks: [], spotted: plan.targets.filter(t => t.spotted).map(t => t.i), rob: P.rob ? P.rob.target : null, skip: !!P.skip };
            if (P.rob) apply({ t: 'rob', target: P.rob.target, crew: P.rob.crew, open }); else apply({ t: 'skip', open });
            P.rob = null; P.skip = false; ch = true;
          }
        }
        // the front: his sealed choice of trail, opened when the gang has ridden
        if (P.jump && M.pushOpen && M.pushOpen[P.jump.n]) {
          const seal = M.pushSeals[P.jump.n], v = Seal.open(M.pushOpen[P.jump.n], seal);
          const push = v && (BANDS.includes(v.push) || v.push === 'even') ? v.push : null;
          if (!v) L.fair.push(`day ${OT.day(st)}: the Marshal's front didn't match his seal`);
          const node = P.jump.node; P.jump = null;
          apply({ t: 'go', node, push }); ch = true;
        }
        if (ch) self.save();
        return ch;
      },
      // a gang action. Returns 'done', 'wait' (sent to the Marshal's device; the answer comes in through sync) or throws.
      act(a, game) {
        const st = L.st, P = L.pending, M = game && game.mar;
        if (P.look || P.rob || P.skip || P.jump) throw new Error('Waiting for the Marshal\'s answer.');
        if (a.t === 'look' && st.phase === 'plan') {
          const plan = st.plan, t = plan.targets[a.target];
          if (!t) throw new Error('pick a target');
          if (!t.men) {
            if (plan.vs.stage !== 'scout' || !M.round || M.round.n !== plan.vs.n) throw new Error('The Marshal is still placing his men.');
            if (!(plan.looks > 0)) throw new Error('No looks left.');
            if (!(plan.looked || []).includes(t.i) && (plan.looked || []).length >= OT.SCOUT_CAP) throw new Error(`You can only scout ${OT.SCOUT_CAP} of the 3 targets.`);
            const ch = Seal.otChoose(M.round.A, a.target);
            P.look = { id: ++L.lookN, target: a.target, by: a.by, chooser: ch };
            L.looks = L.looks || {}; (L.looks[plan.vs.n] = L.looks[plan.vs.n] || []).push({ id: P.look.id, B: ch.B }); self.save(); return 'wait';
          }
        }
        if (a.t === 'rob' && st.phase === 'plan') {
          const t = st.plan.targets[a.target]; if (!t) throw new Error('pick a target');
          if (st.plan.vs.stage !== 'scout') throw new Error('The Marshal is still placing his men.');
          const ids = (a.crew || []).filter((id, i, arr) => arr.indexOf(id) === i);
          if (ids.length < t.crewMin || ids.length > t.crewMax) throw new Error(`The ${C.JOBS[t.type].name.toLowerCase()} needs ${t.crewMin} to ${t.crewMax} riders.`);
          P.rob = { target: a.target, crew: ids }; self.save(); return 'wait';
        }
        if (a.t === 'skip' && st.phase === 'plan') {
          if (st.plan.vs.stage !== 'scout') throw new Error('The Marshal is still placing his men.');
          P.skip = true; self.save(); return 'wait';
        }
        if (a.t === 'go' && st.phase === 'travel' && !st.event) {
          if (!OT.nextNodes(st).some(n => n.id === a.node)) throw new Error('no trail there');
          const n = st.jumps + 1; if (!M || !M.pushSeals || !M.pushSeals[n]) throw new Error('The Marshal\'s riders haven\'t set out yet.');
          P.jump = { n, node: a.node }; self.save(); return 'wait';
        }
        OT.apply(st, a); self.save(); return 'done';
      },
      waiting() { const P = L && L.pending; return !!(P && (P.look || P.rob || P.skip || P.jump)); },
      // write the public face of the run into the doc (idempotent: the same st gives the same pub)
      publish(game) {
        if (!L || !L.st) return;
        const st = L.st, P = L.pending, plan = st.plan;
        let round = L.lastRound || null; // the plan is over: what was robbed (or that they rode on) is public
        if (plan && plan.vs) {
          round = { n: plan.vs.n, node: plan.node, town: OT.here(st).name, targets: plan.targets.map(t => ({ type: t.type, size: t.size, map: t.map })), stage: plan.vs.stage,
            looks: ((L.looks || {})[plan.vs.n] || []).slice(), spotted: plan.targets.filter(t => t.spotted).map(t => t.i), rob: P.rob ? P.rob.target : null, skip: !!P.skip };
        }
        const k = st.stats.kills;
        game.pub = {
          day: OT.day(st), jumps: st.jumps, jumpN: st.jumps + 1, jobsDone: st.jobsDone, notor: st.notor, heat: st.heat, reward: OT.reward(st), pool: OT.poolSize(st), goodwill: st.goodwill,
          front: Math.round(st.front * 100) / 100, push: st.vs.push, frontStep: Math.round(OT.frontStep(st) * 100) / 100, goal: st.goal, gangName: st.gangName, marshal: { name: st.marshal.name, she: st.marshal.she, look: st.marshal.look },
          hunter: st.marshal.hunter ? { name: st.marshal.hunter.name, alive: st.marshal.hunter.alive, look: st.marshal.hunter.look } : null,
          map: st.vs.mapPub, sights: st.vs.sights.slice(), habits: Object.assign({}, st.marshal.habits), kills: { guard: k.guard, law: k.law, civ: k.civ }, cnt: Object.assign({}, st.marshal.cnt),
          phase: st.phase === 'over' ? 'over' : st.phase, riders: OT.alive(st).length,
          faces: st.crew.filter(o => o.jobs > 0 || o.status !== 'ok').map(o => ({ name: o.name, look: o.look, status: o.status === 'ok' ? 'free' : o.status })),
          jobs: st.jobs.map(j => ({ town: j.town, type: j.type, take: j.take, alarm: j.alarm, kills: j.kills, dyn: j.dyn, jailed: j.jailed.length, dead: j.dead.length, headline: C.headline(j, st.gangName), lawDead: j.lawDead || [], sharpDown: !!j.sharpDown, trap: !!(j.mcard && j.req && !j.reqBeaten) })),
          char: st.char || 'nobodies', mchar: st.vs.mchar || 'county',
          news: st.news ? { headline: st.news.headline, lines: st.news.lines.slice(), reward: st.news.reward, hires: st.news.hires.slice() } : null,
          round, jumpReq: P.jump ? { n: P.jump.n } : null,
          cards: st.vs.cards.slice(), seen: Object.assign({}, L.seen), scene: st.scene ? { sid: st.scene.sid, mode: st.scene.mode } : null, fair: L.fair.slice(),
          result: st.result ? Object.assign({}, st.result, { survivors: st.result.survivors.length }) : null,
          // the run is over: nothing is secret any more ("Who you hunted")
          reveal: st.result ? { persona: st.persona || null, char: st.char, cash: st.cash, taken: st.stats.taken, crew: st.crew.map(o => ({ name: o.name, nick: o.nick, role: o.role, trait: o.trait, level: o.level, status: o.status, look: o.look, jobs: o.jobs, kills: o.kills, founder: !!o.founder })) } : null
        };
        // finished scenes: their start and orders, so the Marshal's device can re-run them and check
        const dn = st.vs.done.slice(-2);
        game.caps = dn.map(d => ({ sid: d.cap.scene.sid, mode: d.mode, t: d.t, key: Seal.sha256(d.key), cap: d.cap, orders: d.orders }));
        if (!st.scene) game.live = null;
      },
      live(game, paused, pauseLeft) {
        const st = L.st; if (!st.scene) { game.live = null; return; }
        game.live = Object.assign(Sc.lawView(st), { sid: st.scene.sid, paused: !!paused, pauseLeft: pauseLeft == null ? null : Math.round(pauseLeft), at: Date.now() });
      }
    };
    return self;
  }
  // the opened placements must match his seals, the answers the scouts got, and the men he really has
  function checkPlacement(st, R, vals, opened) {
    if (vals.some(v => !v)) return 'an opened placement didn\'t match its seal';
    for (const i in opened) if (R.open[i] !== opened[i]) return 'the Marshal changed a placement after it was scouted';
    const used = {}; let extra = 0, cards = 0;
    for (const v of vals) { for (const m of v.men || []) used[m.k] = (used[m.k] || 0) + 1; if (v.card) cards++; if (v.deputize) extra += 2; }
    if (cards > V.plays) return 'more cards than he may play';
    for (const k in used) if (used[k] > (st.marshal.force[k] || 0) + (k === 'deputy' ? extra : 0)) return `more ${k}s placed than he has`;
    return null;
  }

  // ================= the Marshal's device =================
  // L: { funds, paid, rounds: { n: { texts, seals, ot, hand, plays, deputize } }, push, pushSeals: { n: { text } }, dead, seed }
  function MarshalSide(store, gid, mchar) {
    const KEY = 'ot:vs:' + gid + ':marshal';
    let L = store.get(KEY) || { mchar: mchar || 'county', funds: V.startFunds + (LM(mchar).funds || 0), paid: 0, jailSeen: 0, rounds: {}, push: 'even', pushSeals: {}, seed: parseInt(Seal.randomHex(4), 16), verified: {} };
    const save = () => store.set(KEY, L);
    const lcg = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    function dealHand(n) { const r = lcg(L.seed + n * 7919), ids = Object.keys(V.cards).slice(); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; } return ids.slice(0, V.hand); }
    const self = {
      get local() { return L; }, save,
      round(n) { return L.rounds[n]; },
      // the doc changes his device must make on its own (answers, openings, seals, money): an edit function or null.
      // Each piece is idempotent: run again on a newer doc, it does only what is still missing.
      duty(game) {
        if (!game || !game.pub) return null;
        const pub = game.pub, R = pub.round;
        let localCh = false;
        // money each round (each town the gang rides into) and a new hand of cards
        if (R && R.n > L.paid) { L.funds += income(L.mchar, pub.notor, pub.heat); L.paid = R.n; L.rounds[R.n] = L.rounds[R.n] || { hand: dealHand(R.n), plays: [], draft: null }; localCh = true; }
        // the front for the next ride: sealed with whatever trail he has picked
        const n = pub.jumpN;
        if (!L.pushSeals[n]) { L.pushSeals[n] = Seal.seal({ push: L.push }); for (const k in L.pushSeals) if (+k < n - 4) delete L.pushSeals[k]; localCh = true; }
        // Tilghman: reward money for every outlaw brought in alive
        const pay = LM(L.mchar).jailPay; if (pay) { const jl = (pub.faces || []).filter(f => f.status === 'jailed').length; if (jl > (L.jailSeen || 0)) { L.funds += pay * (jl - (L.jailSeen || 0)); L.jailSeen = jl; localCh = true; } }
        if (localCh) save();
        const need = [];
        const M = game.mar;
        if (M.pushSeals[n] !== L.pushSeals[n].seal && !(pub.jumpReq && pub.jumpReq.n === n)) need.push('pushSeal');
        if (pub.jumpReq && L.pushSeals[pub.jumpReq.n] && !M.pushOpen[pub.jumpReq.n]) need.push('pushOpen');
        const mine = R && L.rounds[R.n];
        if (R && mine && mine.texts && M.round && M.round.n === R.n) {
          if ((R.looks || []).some(l => !(M.round.answers || {})[l.id])) need.push('answers');
          if ((R.rob != null || R.skip || R.stage === 'done') && !M.round.open) need.push('open');
        }
        const deaths = (pub.jobs || []).length > (M.deadSeen || 0);
        const verify = (game.caps || []).some(c => !L.verified[c.sid]);
        if (verify) for (const c of game.caps) if (!L.verified[c.sid]) { let ok = false; try { ok = Seal.sha256(Sc.resim(c.cap, c.orders, (c.t || 0) + 5)) === c.key; } catch (e) { ok = false; } L.verified[c.sid] = { ok, mode: c.mode }; save(); }
        const verNeed = (game.caps || []).some(c => L.verified[c.sid] && !(M.verify || []).some(v => v.sid === c.sid));
        if (!need.length && !deaths && !verNeed) return null;
        return g => {
          const M2 = g.mar, p2 = g.pub, R2 = p2.round, mine2 = R2 && L.rounds[R2.n];
          if (M2.pushSeals[p2.jumpN] !== L.pushSeals[p2.jumpN].seal && !(p2.jumpReq && p2.jumpReq.n === p2.jumpN)) { M2.pushSeals[p2.jumpN] = L.pushSeals[p2.jumpN].seal; for (const k in M2.pushSeals) if (+k < p2.jumpN - 3) delete M2.pushSeals[k]; }
          if (p2.jumpReq && L.pushSeals[p2.jumpReq.n] && !M2.pushOpen[p2.jumpReq.n]) { M2.pushOpen[p2.jumpReq.n] = L.pushSeals[p2.jumpReq.n].text; for (const k in M2.pushOpen) if (+k < p2.jumpReq.n - 3) delete M2.pushOpen[k]; }
          if (R2 && mine2 && mine2.texts && M2.round && M2.round.n === R2.n) {
            M2.round.answers = M2.round.answers || {};
            for (const l of R2.looks || []) if (!M2.round.answers[l.id]) M2.round.answers[l.id] = Seal.otAnswer(mine2.ot, l.B, mine2.texts); // he can't tell which target the scout took
            if ((R2.rob != null || R2.skip || R2.stage === 'done') && !M2.round.open) M2.round.open = mine2.texts.slice();
          }
          // men lost on the job leave his force for good
          const jobs = p2.jobs || [];
          for (let i = M2.deadSeen || 0; i < jobs.length; i++) { for (const k of jobs[i].lawDead || []) if (M2.force[k] > 0) M2.force[k]--; if (jobs[i].sharpDown) M2.sharp = 0; }
          M2.deadSeen = jobs.length;
          M2.verify = (M2.verify || []).filter(v => (g.caps || []).some(c => c.sid === v.sid) || v.keep);
          for (const c of g.caps || []) if (L.verified[c.sid] && !M2.verify.some(v => v.sid === c.sid)) M2.verify.push({ sid: c.sid, mode: c.mode, ok: L.verified[c.sid].ok });
          if (M2.verify.length > 6) M2.verify = M2.verify.slice(-6);
        };
      },
      // ---- his choices (the UI or the bot) ----
      funds() { return L.funds; },
      hand(n) { const r = L.rounds[n]; return r ? r.hand.filter(id => !r.plays.includes(id)) : []; },
      mchar: () => L.mchar || 'county', cost: k => hireCost(L.mchar, k), needs: k => hireNotor(L.mchar, k), cardCost: id => cardCost(L.mchar, id),
      canHire(game, k) { const pub = game.pub, cost = hireCost(L.mchar, k), no = LM(L.mchar).no || []; if (no.includes(k)) return `${LM(L.mchar).name} won't hire ${k === 'sharp' ? 'a sharpshooter' : 'them'}.`; if (L.funds < cost) return 'Not enough money.'; if (k === 'sharp') return game.mar.sharp ? 'You already have a sharpshooter.' : null; if (pub.notor < hireNotor(L.mchar, k)) return `Needs notoriety ${hireNotor(L.mchar, k)}.`; if (menCount(game.mar.force) >= pub.pool) return `Your pool is full (${pub.pool} men; it grows with their notoriety and heat).`; return null; },
      // returns an edit function for the doc, or throws
      hire(game, k) {
        const why = self.canHire(game, k); if (why) throw new Error(why);
        return g => { if (self.canHire(g, k)) return false; if (k === 'sharp') g.mar.sharp = 1; else g.mar.force[k] = (g.mar.force[k] || 0) + 1; g.mar.hires.push({ k, day: g.pub.day }); };
      },
      paid(k) { L.funds -= hireCost(L.mchar, k); save(); },
      setPush(band) { if (band !== 'even' && !BANDS.includes(band)) throw new Error('bad trail'); L.push = band; save(); },
      // re-seal the next ride's front if the gang hasn't ridden yet (called after setPush)
      resealPush(game) { const n = game.pub.jumpN; if (game.pub.jumpReq && game.pub.jumpReq.n === n) return null; L.pushSeals[n] = Seal.seal({ push: L.push }); save(); return g => { if (g.pub.jumpReq && g.pub.jumpReq.n === g.pub.jumpN) return false; if (g.pub.jumpN === n) g.mar.pushSeals[n] = L.pushSeals[n].seal; }; },
      // a public card: paid from his purse, both screens see it at once
      playPublic(game, id) {
        const K = V.cards[id], R = game.pub.round, rn = R ? R.n : 0, mine = L.rounds[rn];
        if (!K || K.kind !== 'public') throw new Error('not a public card');
        if (!mine || !mine.hand.includes(id) || mine.plays.includes(id)) throw new Error('That card is not in your hand.');
        if (mine.plays.length >= V.plays) throw new Error(`${V.plays} cards a round at most.`);
        const kc = cardCost(L.mchar, id);
        if (L.funds < kc) throw new Error('Not enough money.');
        if (game.pub.scene) throw new Error('Not during a job.');
        L.funds -= kc; mine.plays.push(id); save();
        return g => { const seq = (g.mar.cards.length ? g.mar.cards[g.mar.cards.length - 1].seq : 0) + 1; g.mar.cards.push({ id, seq, day: g.pub.day }); if (g.mar.cards.length > 20) g.mar.cards.shift(); };
      },
      // seal this round's placement. place: [{ men: [{k, inside}], card }] x3; target and place cards come out of his hand
      sealRound(game, place) {
        const R = game.pub.round; if (!R || R.stage !== 'placing') throw new Error('Nothing to place right now.');
        const mine = L.rounds[R.n]; if (!mine) throw new Error('wait a moment');
        if (mine.texts) throw new Error('Already sealed.');
        const used = {}; let cost = 0, deputize = false; const plays = [];
        for (const p of place) { for (const m of p.men) used[m.k] = (used[m.k] || 0) + 1; if (p.card) { const K = V.cards[p.card]; if (!K || K.kind !== 'target') throw new Error('bad card'); plays.push(p.card); cost += cardCost(L.mchar, p.card); } if (p.deputize) { deputize = true; } }
        if (deputize) { plays.push('deputize'); cost += cardCost(L.mchar, 'deputize'); }
        for (const id of plays) if (!mine.hand.includes(id) || mine.plays.includes(id)) throw new Error('That card is not in your hand.');
        if (plays.length + mine.plays.length > V.plays) throw new Error(`${V.plays} cards a round at most.`);
        if (cost > L.funds) throw new Error('Not enough money for those cards.');
        for (const k in used) if (used[k] > (game.mar.force[k] || 0) + (k === 'deputy' && deputize ? 2 : 0)) throw new Error(`You only have ${(game.mar.force[k] || 0)} ${C.NPCS[k].name.toLowerCase()}s.`);
        const packs = place.map((p, i) => Seal.seal({ i, men: p.men.map(m => ({ k: m.k, inside: !!m.inside })), card: p.card || null, deputize: i === 0 && deputize ? true : undefined }));
        const ot = Seal.otSender();
        Object.assign(mine, { texts: packs.map(p => p.text), seals: packs.map(p => p.seal), ot, place: clone(place) });
        mine.plays.push(...plays); L.funds -= cost; save(); // the secrets are on this device before anything goes out
        return g => { if (!g.pub.round || g.pub.round.n !== R.n) return false; g.mar.round = { n: R.n, seals: mine.seals.slice(), A: ot.A, answers: {}, open: null }; };
      },
      order(game, o) {
        const lv = game.live; if (!lv) throw new Error('No job going on.');
        return g => { const id = (g.mar.orders.length ? g.mar.orders[g.mar.orders.length - 1].id : 0) + 1; g.mar.orders.push({ id, sid: lv.sid, o }); if (g.mar.orders.length > 30) g.mar.orders.shift(); };
      }
    };
    return self;
  }

  // ================= a Marshal bot that plays from the public view only (tests, and "Let my deputy decide") =================
  const PRIOR = t => (C.JOBS[t.type].loot[0] + C.JOBS[t.type].loot[1]) / 2;
  function botPlace(game, side) {
    const pub = game.pub, R = pub.round, f = game.mar.force, hand = side.hand(R.n);
    const men = []; for (const k of ['hunter', 'pink', 'cav', 'deputy']) for (let i = 0; i < (f[k] || 0); i++) men.push(k);
    const w = R.targets.map(t => (1 + PRIOR(t) / 2000 + (pub.habits[t.type] || 0) * 0.6) * C.SIZES[t.size].law);
    const keep = Math.floor(men.length / 4), place = R.targets.map(() => ({ men: [], card: null }));
    men.slice(0, men.length - keep).forEach((k, j) => { let bi = 0; for (let i = 1; i < 3; i++) if (w[i] > w[bi]) bi = i; place[bi].men.push({ k, inside: place[bi].men.length % 2 === 0 }); w[bi] *= 0.7; });
    // a target card on the richest-looking job it fits
    let funds = side.funds(), left = V.plays - ((side.round(R.n) || {}).plays || []).length;
    const order = [0, 1, 2].sort((a, b) => PRIOR(R.targets[b]) - PRIOR(R.targets[a]));
    for (const id of hand) { const K = V.cards[id], kc = side.cardCost ? side.cardCost(id) : K.cost; if (left < 1 || K.kind !== 'target' || kc > funds - 150) continue; const i = order.find(i => !K.jobs || K.jobs.includes(R.targets[i].type)); if (i != null) { place[i].card = id; funds -= kc; left--; break; } }
    if (left > 0 && hand.includes('deputize') && funds > 400) { place[0].deputize = true; place[order[0]].men.push({ k: 'deputy', inside: true }, { k: 'deputy', inside: false }); }
    return place;
  }
  function botHires(game, side) { const out = []; for (const k of ['sharp', 'hunter', 'pink', 'cav', 'deputy']) { if (k === 'sharp' && game.pub.jobsDone < 2) continue; if (!side.canHire(game, k) && side.funds() > (k === 'deputy' ? 150 : 350)) out.push(k); } return out.slice(0, 1); }
  // his front: push along the trail of the last sighting (where they were seen, they probably still are)
  function botPush(game) { const s = game.pub.sights[game.pub.sights.length - 1]; if (!s) return 'even'; const n = game.pub.map.nodes[s.node]; return n ? OT.bandOf(n) : 'even'; }
  // inside a scene, from the law's view
  function botOrder(lv, mem) {
    if (!lv || lv.paused || lv.tok < 1) return null;
    const gang = lv.units.filter(u => u.side === 'gang' && !u.dead), law = lv.units.filter(u => u.side === 'law' && u.active && !['out', 'dead', 'gone'].includes(u.st));
    if (lv.mode === 'heist') {
      if (lv.alarm && lv.waveLeft > 0 && mem.waveSet !== lv.waveLeft && lv.ents.length) { mem.waveSet = lv.waveLeft; return { t: 'm_wave', ent: (mem.n = (mem.n || 0) + 1) % lv.ents.length, aim: mem.n % 2 ? 'horses' : 'fight' }; }
      if (!lv.alarm && gang.length && lv.susp > 30) { const g = gang[0], u = law.filter(n => n.st === 'calm').sort((a, b) => Math.hypot(a.x - g.x, a.y - g.y) - Math.hypot(b.x - g.x, b.y - g.y))[0]; if (u && mem.looked !== u.id) { mem.looked = u.id; return { t: 'm_unit', id: u.id, cmd: 'look', x: g.x, y: g.y }; } }
      return null;
    }
    if (!mem.posse) { mem.posse = 1; return { t: 'm_posse', mode: 'close' }; }
    const lead = lv.lead; if (lead + V.roadAhead + 4 >= lv.w - 3) return null;
    if (lv.sharp > 0) return { t: 'm_rifle', x: Math.floor(lead + V.roadAhead + 4), y: 0 };
    if (lv.tok >= 2) { const g = gang.sort((a, b) => b.x - a.x)[0]; return { t: 'm_road', x: Math.floor(lead + V.roadAhead + 3), y: Math.floor(g ? g.y : lv.h / 2) }; }
    return null;
  }

  // the Marshal bot's whole turn on his device (sims, tests; the human's stand-in). mem: { cards: play public cards }
  function marshalBotTurn(g, marsh, mem) {
    const d = marsh.duty(g); if (d) d(g);
    const R = g.pub && g.pub.round;
    if (R && R.stage === 'placing' && !(g.mar.round && g.mar.round.n === R.n) && marsh.round(R.n)) {
      for (let k = 0; k < 4; k++) { const h = botHires(g, marsh)[0]; if (!h) break; marsh.hire(g, h)(g); marsh.paid(h); }
      const pc = marsh.hand(R.n).find(id => V.cards[id].kind === 'public' && marsh.cardCost(id) < marsh.funds() - 300);
      if (pc && mem.cards && !g.pub.scene) marsh.playPublic(g, pc)(g);
      marsh.sealRound(g, botPlace(g, marsh))(g);
    }
    const want = botPush(g); if (want !== marsh.local.push) { marsh.setPush(want); const e = marsh.resealPush(g); if (e) e(g); }
    if (g.live) { const o = botOrder(g.live, mem); if (o) marsh.order(g, o)(g); }
    if (g.solo && g.pub) g.solo.rideOk = g.pub.jumpN; // a bot ends his day at once
  }

  // ================= solo Marshal: a person plays the Marshal, a bot gang rides on the same device =================
  // The bot gang goes through GangSide exactly as a gang player's device would: its run lives in its own store, and it
  // learns the Marshal's placements only through his seals and the oblivious transfer (a scout's look opens one job,
  // and all three open when it rides in), so it can't peek any more than a person could. The Marshal's screens read
  // only the room document (game.pub, game.live), as in 1-v-1. Its personality (content.js PERSONAS) is in its own
  // store, and only goes public in pub.reveal when the run is over.
  function soloPersona(seed) { return C.PERSONA_IDS[Math.abs(seed | 0) % C.PERSONA_IDS.length]; }
  function soloChar(seed) { const ids = C.OUTLAW_IDS; return ids[Math.abs(Math.floor((seed | 0) / 7)) % ids.length]; }
  function newSolo(o) {
    const seed = o.seed != null ? o.seed : Math.floor(Math.random() * 2e9);
    const char = o.char || soloChar(seed);
    return newGame({ seed, gang: o.gang || ['quiet', 'charm', 'hard', 'random'][Math.abs(seed) % 4], char, mchar: o.mchar, gangCid: 'bot-gang', marshalCid: o.me || 'me', gangName: C.OUTLAWS[char].name, marshalName: o.name || 'You', solo: true });
  }
  // one step of the bot gang. o: { ticks (scene ticks to run, real time: 20 a second), paused (the Marshal paused),
  // gate (wait at each ride until the Marshal ends his day: game.solo.rideOk) }. Returns what it did.
  function gangBotStep(gang, g, o) {
    o = o || {};
    if (!gang.st) return 'none';
    gang.sync(g);
    const st = gang.st; let r = 'idle';
    if (st.phase === 'over') r = 'over';
    else if (gang.waiting()) r = 'wait';
    else if (st.scene) {
      if (!o.paused) { const n = o.ticks == null ? 10 : o.ticks; for (let i = 0; i < n && st.scene; i++) { if (st.scene.t % 10 === 0) Bots.botAct(st); OT.apply(st, { t: 'step', n: 1 }); } r = 'scene'; }
      else r = 'paused';
    } else {
      const a = Bots.botAct(st);
      if (a && a.t === 'go' && o.gate && !(g.solo && g.solo.rideOk >= st.jumps + 1)) r = 'ready';
      else if (a) { try { r = gang.act(a, g) === 'wait' ? 'sent' : a.t; } catch (e) { if (!/Marshal|waiting|riders haven/i.test(e.message)) throw e; r = 'wait'; } }
    }
    gang.publish(g); if (st.scene) gang.live(g, !!o.paused, null);
    return r;
  }

  const VSApi = { newGame, waitingOn, GangSide, MarshalSide, checkPlacement, botPlace, botHires, botPush, botOrder, BANDS, marshalBotTurn, gangBotStep, newSolo, soloPersona, soloChar, hireCost, hireNotor, cardCost, income };
  if (typeof module !== 'undefined' && module.exports) module.exports = VSApi; else root.OTVs = VSApi;
})(typeof window !== 'undefined' ? window : globalThis);
