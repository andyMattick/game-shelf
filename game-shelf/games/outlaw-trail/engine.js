/* Outlaw Trail — the run: territory map, the Marshal's front, plan and scouting, notoriety and heat, hideout, town,
 * event cards, win and loss. Pure and deterministic (no DOM): window.OT in the browser, module.exports in Node.
 * The real-time heist and getaway levels live in scene.js (OT.Scene); the Marshal, guard and gang bots in bots.js.
 * Everything mutates the run state in place; the state is plain JSON, so a save is JSON.stringify(st).
 * Randomness comes only from st.rng (seeded), so a run replays from its seed and its list of actions. */
(function (root) {
  'use strict';
  const C = root.OTContent || require('./content.js');
  const Bots = () => root.OTBots || require('./bots.js');
  const Scene = () => root.OTScene || require('./scene.js');
  const D = () => root.OTDeck || require('./deck.js');

  const pr = (who, he, she) => (who && who.she ? she : he);
  const aan = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
  const COLS = 13, GOAL = +(typeof process !== 'undefined' && process.env && process.env.OT_GOAL) || 12000, START_CASH = 300, CREW_MAX = 5, START_CREW = 3, ROSTER_MAX = 7;
  const SHARE = 0.10;            // each rider's personal share of every job they ride on (of the take)
  const WAGE = 0.35;              // (Andy, Nov 30: money is for paying your people) 35% of it is paid as wages at the fence; the rest is their stake, paid if they quit
  const RETIRE = [900, 1800];   // the share at which a rider starts to think about quitting
  const CATCH = [0.4, 0.04, 0.65]; // chance a target has a catch: base, + per job done, cap

  // ---------- rng ----------
  function rand(st) { st.rng = (st.rng + 0x6D2B79F5) | 0; let t = st.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const ri = (st, a, b) => a + Math.floor(rand(st) * (b - a + 1));
  const pick = (st, arr) => arr[Math.floor(rand(st) * arr.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---------- outlaws ----------
  function look(st) { return { skin: pick(st, C.SKIN), hair: pick(st, C.HAIR), hat: pick(st, C.HATS), cloth: pick(st, C.CLOTH), band: pick(st, C.CLOTH), beard: ri(st, 0, 3), hatK: ri(st, 0, 2), eyes: ri(st, 0, 2) }; }
  function mkOutlaw(st, role, trait) {
    const used = new Set(st.crew.map(o => o.name));
    let name; for (let k = 0; k < 20; k++) { name = pick(st, C.FIRST) + ' ' + pick(st, C.LAST); if (!used.has(name)) break; }
    const o = { id: 'o' + (st.nid++), name, nick: rand(st) < 0.45 ? pick(st, C.NICKS) : '', role, trait: trait || pick(st, C.TRAIT_IDS), level: 1, xp: 0, hp: 0, maxHp: 0, aimBonus: 0, status: 'ok', jobs: 0, kills: 0, look: look(st),
      ups: [], picks: 0, offer: null, gear: [], earned: 0, retire: 0 };
    o.retire = retireAt(st, o);
    o.maxHp = o.hp = stat(o, 'hp');
    return o;
  }
  // the personal share (earned) at which a rider starts to think about quitting with it
  function retireAt(st, o) { return Math.round((RETIRE[0] + rand(st) * (RETIRE[1] - RETIRE[0])) * (o.trait === 'greedy' ? 0.7 : 1) / 50) * 50; }
  const hasUp = (o, id) => !!(o && o.ups && o.ups.includes(id));
  function stat(o, k) {
    const R = C.ROLES[o.role]; let v = R[k] != null ? R[k] : 0;
    const rifle = gearN(o, 'rifle') > 0;
    if (k === 'aim') { v += (o.level - 1) * 5 + (o.aimBonus || 0); if (o.trait === 'quick') v += 15; if (o.trait === 'drunk') v -= 10; if (hasUp(o, 'marksman')) v += 10; if (rifle) v += 10; }
    if (k === 'hp') { if (o.trait === 'tough') v += 1; if (o.level >= 3) v += 1; if (hasUp(o, 'thick')) v += 1; }
    if (k === 'speed' && o.trait === 'light') v += 1;
    if (k === 'carry') { if (o.trait === 'greedy') v += 1; if (o.role === 'bulk' && o.level >= 2) v += 1; if (hasUp(o, 'mule')) v += 1; if (hasUp(o, 'bk_mule')) v += 2; }
    if (k === 'range') v = Math.max(R.range || 6, rifle ? 9 : 0) + (o.role === 'sniper' && rifle ? 2 : 0);
    return v;
  }

  // ---------- gear (carried per rider) ----------
  const slots = o => 2 + (o.role === 'bulk' ? 1 : 0) + (hasUp(o, 'mule') ? 1 : 0);
  const gearN = (o, k) => (o && o.gear ? o.gear.filter(g => g.k === k).reduce((a, g) => a + (g.n == null ? 1 : g.n), 0) : 0);
  const mkGear = k => ({ k, n: C.GEAR[k].uses == null ? null : C.GEAR[k].uses });
  function giveGear(o, g) { if (o.gear.length >= slots(o)) return false; o.gear.push(typeof g === 'string' ? mkGear(g) : g); return true; }
  // spend one use of k from this rider; returns true if they had it
  function useGear(o, k) {
    const g = o && o.gear && o.gear.find(x => x.k === k && (x.n == null || x.n > 0)); if (!g) return false;
    if (g.n != null) { g.n--; if (g.n <= 0) o.gear.splice(o.gear.indexOf(g), 1); }
    return true;
  }
  // everything the gang owns of k: riders who are still with the gang, plus the stash
  const gearAll = (st, k) => alive(st).reduce((a, o) => a + gearN(o, k), 0) + st.stash.filter(g => g.k === k).reduce((a, g) => a + (g.n == null ? 1 : g.n), 0);
  function loseGear(st, o, why) { if (o.gear && o.gear.length) { log(st, `${o.name}'s ${o.gear.map(g => C.GEAR[g.k].name.toLowerCase()).join(' and ')} ${o.gear.length > 1 ? 'are' : 'is'} lost${why ? ' ' + why : ''}.`); o.gear = []; } }

  // ---------- levels and skill upgrades ----------
  const LEVEL_XP = [0, 2, 5, 9]; // xp for level 1, 2, 3, 4
  const levelFor = xp => xp >= LEVEL_XP[3] ? 4 : xp >= LEVEL_XP[2] ? 3 : xp >= LEVEL_XP[1] ? 2 : 1;
  function upOptions(o) {
    const tree = C.UPGRADE_IDS.filter(id => { const U = C.UPGRADES[id]; return U.role === o.role && !hasUp(o, id) && (!U.adv || o.ups.some(x => C.UPGRADES[x].role === o.role && !C.UPGRADES[x].adv)); });
    const gen = C.UPGRADE_IDS.filter(id => { const U = C.UPGRADES[id]; return U.gen && U.not !== o.role && !hasUp(o, id); });
    return { tree, gen };
  }
  function rollOffer(st, o) {
    if (!(o.picks > 0) || (o.offer && o.offer.length) || o.status !== 'ok') return;
    const { tree, gen } = upOptions(o);
    const t = shuffle(st, tree.slice()).slice(0, 2), g = shuffle(st, gen.slice()).slice(0, 3 - t.length);
    o.offer = t.concat(g);
    if (!o.offer.length) { o.picks = 0; o.offer = null; }
  }
  function rollOffers(st) { for (const o of st.crew) rollOffer(st, o); }
  function takeUpgrade(st, o, id) {
    o.ups.push(id); o.picks = Math.max(0, o.picks - 1); o.offer = null;
    const hp = stat(o, 'hp'); if (hp > o.maxHp) { o.hp += hp - o.maxHp; o.maxHp = hp; }
    rollOffer(st, o);
  }
  const alive = st => st.crew.filter(o => o.status === 'ok');
  const has = (st, role) => alive(st).some(o => o.role === role);
  const crewOf = (st, ids) => ids.map(id => st.crew.find(o => o.id === id)).filter(Boolean);
  function gainXp(o, n) { o.xp += n; const lv = levelFor(o.xp); if (lv > o.level) { const dh = lv >= 3 && o.level < 3 ? 1 : 0; o.picks = (o.picks || 0) + (lv - o.level); o.level = lv; o.maxHp += dh; o.hp += dh; return true; } return false; }

  const GANGS = {
    quiet: { name: 'The Quiet Ones', roles: ['scout', 'brains', 'hands'], gear: [['bandages', 'lantern'], [], ['rope']], text: 'Look first, touch nothing, leave before anyone knows.' },
    hard:  { name: 'The Hard Cases', roles: ['bulk', 'sniper', 'demo'], gear: [['horse', 'medkit'], ['horse'], ['dynamite', 'dynamite']], text: 'In the front door, out the back wall.' },
    charm: { name: 'The Charmers',   roles: ['talker', 'hands', 'doc'], gear: [['disguise'], ['horse'], ['horse']], text: 'Smile at the teller, ride the fastest horses in the county.' }
  };

  // ---------- new run ----------
  function newRun(opt) {
    opt = opt || {};
    const seed = opt.seed != null ? opt.seed | 0 : (Date.now() & 0x7fffffff);
    const st = { v: 3, seed, rng: seed, stash: [], phase: 'travel', cash: START_CASH, goal: GOAL, heat: 5, notor: 0, goodwill: 0, crew: [], nid: 1,
      jumps: 0, days: 0, jobsDone: 0, front: -1.6, at: null, map: null,
      marshal: null, plan: null, scene: null, job: null, hideout: null, town: null, event: null, news: null, jobs: [], log: [],
      stats: { kills: { guard: 0, law: 0, civ: 0 }, dead: [], jailed: [], taken: 0, fenced: 0, ambushes: 0 }, result: null, evSeen: [], gang: opt.roles ? 'custom' : (opt.gang || 'quiet'), style: opt.style || null, fx: [] };
    rand(st); rand(st);
    let g = GANGS[st.gang];
    const kit = r => r === 'demo' ? ['dynamite'] : ['bandages'];
    if (!g && opt.roles) g = { name: 'Your Gang', roles: opt.roles.slice(0, START_CREW) };
    // a named gang from the collection (content.js OUTLAWS): its riders, its name and its quirk
    const CH = opt.char && opt.char !== 'nobodies' && C.OUTLAWS[opt.char];
    if (CH) { opt = Object.assign({}, opt, { riders: CH.riders }); g = { name: CH.name, roles: CH.riders.map(r => r.role) }; st.gang = 'char'; }
    st.char = CH ? opt.char : 'nobodies'; st.quirk = CH ? CH.quirk.id : null;
    if (!g) { const roles = shuffle(st, C.ROLE_IDS.slice()).slice(0, START_CREW); g = { name: 'A Random Gang', roles }; st.gang = 'random'; }
    if (!g.gear) g = Object.assign({}, g, { gear: g.roles.map(kit) });
    st.gangName = g.name;
    // named characters (a later unlockable collection, like FTL's ships): opt.riders = [{ role, trait, name, nick, look, ups, gear, quirk }]
    if (opt.riders) g = Object.assign({}, g, { roles: opt.riders.slice(0, START_CREW).map(r => r.role), gear: opt.riders.slice(0, START_CREW).map(r => r.gear || kit(r.role)), defs: opt.riders });
    g.roles.forEach((r, i) => { const o = mkOutlaw(st, r, g.defs && g.defs[i].trait); const d = g.defs && g.defs[i];
      if (d) { if (d.name) o.name = d.name; if (d.nick != null) o.nick = d.nick; if (d.look) o.look = Object.assign(o.look, d.look); if (d.ups) o.ups = d.ups.slice(); if (d.quirk) o.quirk = d.quirk; if (d.id) o.char = d.id; if (d.she) o.she = true; } o.founder = true; if (!(d && d.trait) && !C.TRAITS[o.trait].good && rand(st) < 0.5) o.trait = pick(st, C.TRAIT_IDS.filter(t => C.TRAITS[t].good)); o.retire = retireAt(st, o); o.maxHp = o.hp = stat(o, 'hp'); for (const k of g.gear[i] || []) giveGear(o, k); st.crew.push(o); });
    st.marshal = { name: pick(st, C.MARSHALS), she: false, look: look(st), force: { deputy: 3, pink: 0, hunter: 0, cav: 0 }, habits: {}, cnt: { loud: 0, gk: 0, lk: 0, ck: 0 }, hunter: null, says: '' };
    st.marshal.she = /Ruth/.test(st.marshal.name);
    const LM = opt.vs && opt.mchar && C.LAWMEN[opt.mchar];
    if (LM) { st.marshal.name = LM.name; st.marshal.she = false; st.marshal.look = Object.assign({}, LM.look); }
    if (st.quirk === 'robin') st.goodwill = 1;
    if (opt.persona) st.persona = opt.persona;
    // 1-v-1: a human plays the Marshal (vs-core.js); his men, money and cards come in from his device as actions
    if (opt.vs) { st.vs = { on: true, round: 0, push: null, informer: false, posters: 0, telegraph: false, reserve: [], sights: [], hireNews: [], cards: [], done: [], cap: null }; st.marshal.force = Object.assign({}, LM && LM.force || C.VS.startForce); st.vs.mchar = LM ? opt.mchar : null; st.vs.mods = Object.assign({}, LM && LM.mods); if (st.vs.mods.frontStart) st.front += st.vs.mods.frontStart; }
    // the cards: the trick deck, the poker hand (held cards), charms and trade credits (deck.js)
    st.deck = D().startDeck(st); st.pocket = []; st.charms = []; st.credits = []; st.spoils = null;
    st.map = genMap(st); st.at = st.map.nodes[0].id; st.map.nodes[0].visited = true;
    reveal(st);
    st.marshal.says = `${st.marshal.name} has your names. ${pr(st.marshal, 'He', 'She')}'s starting from Kansas City.`;
    log(st, `${st.gangName} ride out. Get to the Mexico border with ${cashTok(GOAL)}.`);
    return st;
  }
  function spend(st, k, n) { const S = st.stats.spent = st.stats.spent || {}; S[k] = (S[k] || 0) + n; }
  // money in text the state keeps: a token with the plain number ({$1400}); the UI formats it (render.js esc), so the
  // state is the same on every machine (no locale formatting in the rules)
  const cashTok = n => '{$' + Math.round(n) + '}';
  function log(st, t) { st.log.push({ t, j: st.jumps }); if (st.log.length > 80) st.log.shift(); }

  // ---------- the territory map ----------
  function genMap(st) {
    const nodes = [], edges = [];
    const towns = shuffle(st, C.TOWNS.slice());
    let ti = 0;
    nodes.push({ id: 0, col: 0, row: 1, type: 'start', name: C.NODES.start.name, visited: false, known: true, done: false });
    for (let c = 1; c < COLS - 1; c++) {
      const n = rand(st) < 0.55 ? 3 : 2;
      const rows = n === 3 ? [0, 1, 2] : (rand(st) < 0.5 ? [0, 2] : [0.5, 1.5]);
      const jobSlot = ri(st, 0, n - 1);
      for (let k = 0; k < n; k++) {
        let type;
        if (k === jobSlot || rand(st) < 0.3) type = pick(st, ['town', 'town', 'junction', 'rivertown']);
        else type = pick(st, ['canyon', 'water', 'ranch', 'crossing', 'ghost', 'rail']);
        const name = C.NODES[type].jobs ? towns[ti++ % towns.length] : pick(st, C.WILD_NAMES[type]);
        nodes.push({ id: nodes.length, col: c, row: rows[k] + (rand(st) - 0.5) * 0.3, type, name, visited: false, known: false, done: false });
      }
    }
    nodes.push({ id: nodes.length, col: COLS - 1, row: 1, type: 'border', name: C.NODES.border.name, visited: false, known: false, done: false });
    for (let c = 0; c < COLS - 1; c++) {
      const A = nodes.filter(n => n.col === c), B = nodes.filter(n => n.col === c + 1);
      for (const a of A) {
        const near = B.slice().sort((p, q) => Math.abs(p.row - a.row) - Math.abs(q.row - a.row));
        edges.push([a.id, near[0].id]);
        if (near[1] && Math.abs(near[1].row - a.row) <= 1.2 && rand(st) < 0.7) edges.push([a.id, near[1].id]);
      }
      for (const b of B) if (!edges.some(e => e[1] === b.id)) { const a = A.slice().sort((p, q) => Math.abs(p.row - b.row) - Math.abs(q.row - b.row))[0]; edges.push([a.id, b.id]); }
    }
    return { nodes, edges, cols: COLS };
  }
  const node = (st, id) => st.map.nodes[id];
  const here = st => node(st, st.at);
  const nextNodes = st => st.map.edges.filter(e => e[0] === st.at).map(e => node(st, e[1]));
  function reveal(st) { const see = here(st).col + 1 + (has(st, 'scout') ? 1 : 0); for (const n of st.map.nodes) if (n.col <= see) n.known = true; }
  const frontStep = st => 0.55 + st.heat / 250;
  // what one ride adds to the front, riding into column col (Missouri kin; a lawman's own country)
  function rideStep(st, col) {
    let v = frontStep(st);
    if (st.quirk === 'kin' && col <= 5) v *= 0.5;
    const M = st.vs && st.vs.mods;
    if (M) { v += M.frontRide || 0; if (M.frontEarly && col <= M.frontEarly.cols) v += M.frontEarly.add; if (M.frontLate && col >= COLS - 1 - M.frontLate.cols) v += M.frontLate.add; }
    return Math.max(0.1, v);
  }
  // 1-v-1: the Marshal pushes his front harder along one trail (north, middle or south) and less on the other two
  const bandOf = n => n.row < 0.75 ? 'north' : n.row > 1.25 ? 'south' : 'middle';
  const frontAt = (st, n) => st.front + (st.vs && st.vs.push && st.vs.push !== 'even' ? (bandOf(n) === st.vs.push ? C.VS.push : -C.VS.pushOff) : 0);
  const day = st => st.jumps + st.days + st.jobsDone;
  function sight(st, why, nodeId) { if (!st.vs) return; const id = nodeId == null ? st.at : nodeId; const s = st.vs.sights, last = s[s.length - 1]; if (last && last.node === id && last.why === why) return; s.push({ node: id, day: day(st), j: st.jumps, why }); if (s.length > 30) s.shift(); }

  // ---------- notoriety, the Marshal's men ----------
  const poolSize = st => Math.max(1, 3 + Math.floor(st.notor / 8) + Math.floor(st.heat / 20) + ((st.vs && st.vs.mods && st.vs.mods.poolBonus) || 0));
  const reward = st => Math.max(500, Math.round(st.notor * 100 / 50) * 50 + 500);
  function rehire(st) {
    const m = st.marshal, c = m.cnt, n = poolSize(st);
    const w = { deputy: 3, pink: 0.5 + 0.5 * c.loud + 0.7 * c.gk, hunter: 1.0 * c.lk, cav: 1.5 * c.ck + (st.notor >= 40 ? 2 : 0) };
    const tot = Object.values(w).reduce((a, b) => a + b, 0);
    const f = {}; let given = 0; const rem = [];
    for (const k of C.MEN) { const x = n * w[k] / tot; f[k] = Math.floor(x); given += f[k]; rem.push([x - f[k], k]); }
    rem.sort((a, b) => b[0] - a[0]); for (let i = 0; given < n; i++, given++) f[rem[i % rem.length][1]]++;
    const hires = [];
    for (const k of C.MEN) if (f[k] > (m.force[k] || 0)) hires.push({ k, n: f[k] - (m.force[k] || 0) });
    m.force = f;
    return hires;
  }
  // the men he can send this round, as a list of kinds (strongest first)
  function menList(st) { const f = st.marshal.force, out = []; for (const k of ['hunter', 'pink', 'cav', 'deputy']) for (let i = 0; i < (f[k] || 0); i++) out.push(k); return out; }

  // ---------- plan ----------
  function newPlan(st) {
    const n = here(st), pool = C.NODES[n.type].jobs;
    // one small, one medium and one big job where the place has them
    const kinds = ['small', 'medium', 'big'].map(z => { const k = pool.filter(t => C.JOBS[t].size === z).concat(st.quirk === 'rail' && z === 'big' && n.type === 'town' ? ['train'] : []); return k.length ? pick(st, k) : null; }).filter(Boolean);
    while (kinds.length < 3) kinds.push(pick(st, pool.filter(t => !kinds.includes(t))));
    const targets = kinds.map((type, i) => {
      const J = C.JOBS[type], Z = C.SIZES[J.size];
      const qb = type === 'train' ? (st.quirk === 'gold' ? 1.3 : st.quirk === 'rail' ? 1.35 : 1) : type === 'stage' && st.quirk === 'poet' ? 1.2 : 1;
      const loot = Math.round((J.loot[0] + rand(st) * (J.loot[1] - J.loot[0])) * (1 + 0.06 * st.jobsDone) * qb / 50) * 50;
      // the catch: something only scouting finds out
      const can = C.REQ_IDS.filter(r => C.REQS[r].jobs.includes(type));
      const req = can.length && rand(st) < Z.catches * Math.min(CATCH[2], CATCH[0] + CATCH[1] * st.jobsDone) ? pick(st, can) : null;
      return { i, type, size: J.size, crewMin: J.crew[0], crewMax: J.crew[1], map: J.map, town: n.name, loot, men: [], posted: [], waves: [], looks: 0, exact: false, est: null, spotted: false, req, reqKnown: false, trail: false };
    });
    if (st.vs) { st.vs.round++; for (const t of targets) { t.men = null; t.posted = []; t.waves = []; } sight(st, 'town'); }
    else Bots().marshalSpread(st, targets);
    const a = alive(st);
    const looks = 2 + a.filter(o => o.role === 'scout').length + (has(st, 'brains') ? 1 : 0) + a.filter(o => hasUp(o, 'sc_extra')).length;
    st.plan = { node: n.id, targets, looks, notes: [], looked: [] };
    if (st.vs) st.plan.vs = { n: st.vs.round, stage: 'placing' };
    // Inside man: the Brains learns the catch at one target (the richest-looking one he hasn't heard about)
    const inside = a.find(o => hasUp(o, 'br_inside'));
    if (inside) { const t = targets.slice().sort((p, q) => q.loot - p.loot)[0]; t.reqKnown = true; st.plan.notes.push(`${inside.name} has a friend inside the ${C.JOBS[t.type].name.toLowerCase()}: ${t.req ? 'there\'s a catch: ' + C.REQS[t.req].name.toLowerCase() + '.' : 'no nasty surprises there.'}`); }
    st.phase = 'plan';
    if (st.vs) { st.marshal.says = `${st.marshal.name} knows you're in ${n.name}. ${pr(st.marshal, 'His', 'Her')} men are taking their places.`; return; }
    const top = targets.slice().sort((a, b) => b.men.length - a.men.length)[0];
    st.marshal.says = sayLine(st, top);
  }
  function sayLine(st, top) {
    const m = st.marshal, J = C.JOBS[top.type].name.toLowerCase();
    const habit = Object.entries(m.habits).sort((a, b) => b[1] - a[1])[0];
    if (m.hunter && m.hunter.alive && st.jobsDone > 0) return `${m.hunter.name} is in the territory, asking about you by name.`;
    if (habit && habit[1] >= 2) return `${m.name} knows you like ${aan(C.JOBS[habit[0]].name.toLowerCase())}. ${pr(m, 'He', 'She')}'s guarding them hard.`;
    if (st.heat >= 60) return `${m.name} has wired every county ahead of you. Men are on every road.`;
    return `${m.name} has heard talk about the ${J} in ${top.town}.`;
  }
  function estimate(st, t, exact) {
    if (exact) return { loot: [t.loot, t.loot], law: [t.men.length, t.men.length], kinds: t.men.slice() };
    const lo = Math.round(t.loot * (0.75 + rand(st) * 0.15) / 50) * 50, hi = Math.round(t.loot * (1.1 + rand(st) * 0.15) / 50) * 50;
    const n = t.men.length; return { loot: [lo, hi], law: [Math.max(0, n - ri(st, 0, 1)), n + ri(st, 0, 1)], kinds: null };
  }
  const SCOUT_CAP = 2; // never all three: at most two targets get looked at in one plan
  function spotChance(st, o) {
    let base = o.role === 'scout' ? 0.07 : o.role === 'talker' || o.role === 'sniper' ? 0.1 : 0.2;
    if (hasUp(o, 's_spot')) base *= 0.5; if (gearN(o, 'lantern')) base *= 0.5;
    const posters = st.vs && st.vs.posters && st.vs.posters === st.vs.round ? 0.12 : 0;
    const disg = (st.vs && st.vs.mods && st.vs.mods.spotAdd) || 0;
    return clamp(base + st.heat / 400 - st.goodwill * 0.02 + posters + disg, 0.03, 0.6);
  }
  // can this crew deal with a catch? returns who/what does it, or null
  function beats(st, req, ids) {
    const cr = crewOf(st, ids).filter(o => o.status === 'ok');
    const with_ = f => cr.find(f);
    let o = null;
    switch (req) {
      case 'timelock': case 'ironcar': o = with_(x => x.role === 'demo' && (gearN(x, 'dynamite') || hasUp(x, 'd_powder'))) || with_(x => gearN(x, 'nitro')) || with_(x => gearN(x, 'dynamite')); break;
      case 'clerkkey': o = with_(x => x.role === 'talker' || hasUp(x, 'silver')) || with_(x => gearN(x, 'dynamite') || gearN(x, 'nitro')); break;
      case 'rifleman': o = with_(x => x.role === 'sniper') || with_(x => gearN(x, 'rifle')); break;
      case 'longride': o = with_(x => x.role === 'doc') || with_(x => gearN(x, 'medkit')); break;
    }
    return o;
  }

  // ---------- job record, notoriety ----------
  function newRecord(st, t, crewIds) { const cr = crewOf(st, crewIds); return { roles: cr.map(o => o.role), gear: [...new Set(cr.flatMap(o => o.gear.map(g => g.k)))], ups: cr.flatMap(o => o.ups), req: t.req || null, reqKnown: !!t.reqKnown, reqBeaten: t.req ? !!beats(st, t.req, crewIds) : null, size: t.size, type: t.type, town: t.town, target: t.i, crew: crewIds.slice(), take: 0, bags: 0, alarm: false, kills: { guard: 0, law: 0, civ: 0 }, dyn: 0, doors: 0, shots: 0, jailed: [], dead: [], clean: false, gentle: false, ambush: false, mcard: t.mcard || null, char: st.char }; }
  function score(st, rec) {
    const k = rec.kills, kt = k.guard + k.law + k.civ;
    rec.clean = !rec.alarm && !rec.shots && !kt && !rec.dyn;
    rec.gentle = rec.alarm && !kt && !rec.hurtCiv;
    let notor = 2 * rec.take / 1000, heat = 2 * rec.take / 1000;
    const z = (C.SIZES[(C.JOBS[rec.type] || {}).size] || { heat: 1 }).heat; // a small job barely makes the papers, a big one makes every paper
    if (rec.alarm) { notor += 2 * z; heat += 8 * z; } else heat += 3 * z;
    notor += 2 * rec.dyn + rec.doors; heat += 2 * rec.dyn + rec.doors;
    notor += 4 * k.guard + 6 * k.law + 12 * k.civ; heat += 5 * k.guard + 6 * k.law + 10 * k.civ;
    notor += 3 * rec.jailed.length; heat += 8 * rec.jailed.length;
    for (const id of rec.crew) { const o = st.crew.find(x => x.id === id); if (o && o.trait === 'famous') heat += 4; }
    if (!rec.ambush) { if (st.quirk === 'kin') notor += 2; if (st.quirk === 'poet') { notor += 4; heat += 4; } if (st.quirk === 'robin' && !kt && !rec.alarm && !rec.hurtCiv) st.goodwill += 1; }
    if (st.quirk === 'exlaw') heat += 4 * k.law;
    if (rec.gentle && !rec.ambush) { notor -= 2; st.goodwill += 1; }
    notor = Math.max(0, Math.round(notor)); heat = Math.round(heat);
    const m = st.marshal;
    m.cnt.loud += rec.dyn + rec.doors * 0.5; m.cnt.gk += k.guard; m.cnt.lk += k.law; m.cnt.ck += k.civ;
    if (!rec.ambush) m.habits[rec.type] = (m.habits[rec.type] || 0) + 1;
    st.notor += notor; st.heat = clamp(st.heat + heat, 0, 100);
    rec.dNotor = notor; rec.dHeat = heat;
    const hires = st.vs ? [] : rehire(st);
    const news = { headline: C.headline(rec, st.gangName), rec, hires: st.vs ? st.vs.hireNews.splice(0) : hires.map(h => `${h.n} ${C.NPCS[h.k].name.toLowerCase()}${h.n > 1 ? 's' : ''}`), lines: [], reward: reward(st) };
    if (k.law && !m.hunter) {
      m.hunter = { name: pick(st, C.HUNTERS), alive: true, look: look(st) }; m.hunter.she = /^Ma /.test(m.hunter.name);
      news.lines.push(`The railroad has put ${m.hunter.name} on your trail. ${pr(m.hunter, 'He', 'She')} works alone and ${pr(m.hunter, 'he', 'she')} doesn't miss.`);
    }
    if (rec.req === 'rifleman' && !rec.reqBeaten) news.lines.push('A deputy\'s rifle covered the road out of town.');
    if (rec.bled && rec.bled.length) news.lines.push(`Blood on the trail: ${rec.bled.length} of the robbers were badly hurt on the long ride out.`);
    if (rec.req === 'timelock' && !rec.reqBeaten) news.lines.push('The bank\'s new time-lock safe held: the robbers had to leave it.');
    if (rec.clean) news.lines.push('The law doesn\'t even know who did it.');
    else if (rec.gentle) news.lines.push('Witnesses say the robbers were polite. Folks in town won\'t help the Marshal.');
    if (k.civ) news.lines.push('Townsfolk are joining the posse. The cavalry has been called in.');
    else if (k.law) news.lines.push('Every lawman in the territory takes this personally.');
    else if (rec.dyn) news.lines.push('The Pinkerton Agency is sending more agents.');
    news.reward = reward(st);
    st.news = news;
    return news;
  }

  // ---------- events ----------
  function eventsFor(st, where) { return C.EVENTS.filter(e => e.where.includes(where) && !st.evSeen.includes(e.id)); }
  function startEvent(st, ev, after) { st.event = { id: ev.id, hide: !!ev.hideout, after, result: null }; if (!st.evSeen.includes(ev.id)) st.evSeen.push(ev.id); }
  function eventDef(st) { if (!st.event) return null; if (st.event.id === 'quit') return quitEvent(st); if (st.event.id === 'unpaid') return unpaidEvent(st); return C.EVENTS.find(e => e.id === st.event.id) || C.HIDEOUT_EVENTS.find(e => e.id === st.event.id); }
  // the cut a quitting rider rides off with, and what it costs to keep them
  const quitCut = o => Math.floor((o.stake != null ? o.stake : o.earned || 0) / 50) * 50;
  const keepCost = o => Math.round(0.35 * (o.earned || 0) / 50) * 50;
  function quitEvent(st) {
    const o = st.crew.find(x => x.id === st.event.who) || st.crew[0], cut = quitCut(o), keep = keepCost(o), first = o.name.split(' ')[0];
    return { id: 'quit', title: `${first} wants out`, who: o.id,
      text: `${fullNameOf(o)} has made ${cashTok(cut)} riding with you. "That's a ranch in Montana. I'm done." ${pr(o, 'He', 'She')} wants ${pr(o, 'his', 'her')} share, out of the stash.`,
      choices: [
        { label: `Let ${first} go with ${cashTok(cut)}`, win: { text: `${first} shakes every hand, takes the money and rides north.`, fx: { quit: 1 } } },
        { label: `Pay ${first} a bonus to stay (${cashTok(keep)})`, need: 'cash:' + keep, win: { text: `"One more job. Maybe two." ${first} pockets the money.`, fx: { keep: keep } } },
        { label: `Talk ${first} round (Smooth Talker)`, need: 'talker', chance: 0.7, boost: {}, win: { text: `By the bottom of the bottle ${first} is planning the next job.`, fx: { keep: 0 } }, lose: { text: `${first} isn't having it, takes the share and goes.`, fx: { quit: 1 } } }
      ] };
  }
  // (Andy, Nov 29: "we should lose people if they don't get paid in X amount of jobs") a rider who goes unpaid (a
  // job that pays them under $100, sitting on the bench, the gang riding past a town's jobs) grows restless; at their
  // patience (3; Loyal 5, Greedy 2) they want out: let them go, pay a stipend, or a Smooth Talker talks them round.
  // A retainer at the hideout ($60) takes one off.
  const PATIENCE = 3, PAID_MIN = 60, RETAINER = 60;
  const patience = o => o.trait === 'loyal' ? 5 : o.trait === 'greedy' ? 2 : PATIENCE;
  const stipend = o => 150 + 50 * (o.level - 1);
  function unpaidEvent(st) {
    const o = st.crew.find(x => x.id === st.event.who) || st.crew[0], first = o.name.split(' ')[0], pay = stipend(o);
    return { id: 'unpaid', title: `${first} hasn't been paid`, who: o.id,
      text: `${fullNameOf(o)} hasn't seen a dollar in ${o.unpaid} ${o.unpaid > 1 ? 'jobs' : 'job'}. "I didn't ride all this way to watch you lot count money I never see. I'm leaving." ${pr(o, 'His', 'Her')} gear would stay in the stash.`,
      choices: [
        { label: `Let ${first} go`, win: { text: `${first} saddles up and rides off without a word.`, fx: { leave: 1 } } },
        { label: `Pay ${first} a stipend to stay (${cashTok(pay)})`, need: 'cash:' + pay, win: { text: `${first} counts it twice and stays.`, fx: { stipend: pay } } },
        { label: `Talk ${first} round (Smooth Talker)`, need: 'talker', chance: 0.7, win: { text: `"The next one's a big one, ${first}. You'll see." It works, for now.`, fx: { calm: 1 } }, lose: { text: `${first} isn't buying it, and rides off.`, fx: { leave: 1 } } }
      ] };
  }
  // after a job (or riding past a town's jobs): who went unpaid, and does anyone want out because of it?
  function payday(st, rec) {
    for (const o of alive(st)) {
      const rode = rec && rec.crew.includes(o.id);
      if (rode && SHARE * rec.take >= PAID_MIN) o.unpaid = 0;
      else o.unpaid = (o.unpaid || 0) + 1;
    }
  }
  function restless(st) { return alive(st).length > 1 ? alive(st).filter(o => (o.unpaid || 0) >= patience(o)).sort((a, b) => (b.unpaid - patience(b)) - (a.unpaid - patience(a)))[0] : null; }
  const fullNameOf = o => o.nick ? `${o.name.split(' ')[0]} "${o.nick}" ${o.name.split(' ').slice(1).join(' ')}` : o.name;
  function canChoose(st, ch) {
    if (!ch.need) return true;
    if (ch.need.startsWith('cash:')) return st.cash >= +ch.need.slice(5);
    if (ch.need.startsWith('item:')) return gearAll(st, ch.need.slice(5)) > 0;
    return has(st, ch.need);
  }
  function choiceChance(st, ch) { let p = ch.chance == null ? 1 : ch.chance; if (ch.boost) for (const r in ch.boost) if (has(st, r)) p += ch.boost[r]; return clamp(p, 0, 1); }
  function applyFx(st, fx) {
    const said = [];
    const a = alive(st);
    if (fx.cash) st.cash = Math.max(0, st.cash + fx.cash);
    if (fx.heat) st.heat = clamp(st.heat + fx.heat, 0, 100);
    if (fx.notor) st.notor = Math.max(0, st.notor + fx.notor);
    if (fx.goodwill) st.goodwill = Math.max(0, st.goodwill + fx.goodwill);
    if (fx.front) st.front += fx.front;
    if (fx.item) for (const k in fx.item) {
      const n = fx.item[k];
      for (let i = 0; i < n; i++) { const g = mkGear(k), o = alive(st).find(x => x.gear.length < slots(x)); if (o) { o.gear.push(g); said.push(`${o.name} takes the ${C.GEAR[k].name.toLowerCase()}.`); } else { st.stash.push(g); said.push(`The ${C.GEAR[k].name.toLowerCase()} goes in the stash.`); } }
      for (let i = 0; i < -n; i++) { const o = alive(st).find(x => gearN(x, k)); if (o) useGear(o, k); else { const s = st.stash.find(g => g.k === k); if (s) { if (s.n != null && s.n > 1) s.n--; else st.stash.splice(st.stash.indexOf(s), 1); } } }
    }
    if (fx.quit && st.event) { const o = st.crew.find(x => x.id === st.event.who); if (o) { let cut = quitCut(o); const fromLoot = Math.min(st.pendingLoot || 0, cut); st.pendingLoot = (st.pendingLoot || 0) - fromLoot; cut -= fromLoot; st.cash = Math.max(0, st.cash - cut); spend(st, 'quits', quitCut(o)); o.status = 'retired'; st.stats.retired = (st.stats.retired || []).concat(o.name); st.stash.push(...o.gear); o.gear = []; said.push(`${o.name} leaves the gang with ${cashTok(quitCut(o))}. ${pr(o, 'His', 'Her')} gear stays in the stash.`); log(st, `${o.name} retired with ${cashTok(quitCut(o))}.`); } }
    if (fx.keep != null && st.event) { const o = st.crew.find(x => x.id === st.event.who); if (o) { st.cash = Math.max(0, st.cash - fx.keep); spend(st, 'quits', fx.keep); o.retire = Math.round((o.earned + (fx.keep ? 1400 : 1000)) / 50) * 50; said.push(`${o.name} stays (wants out again at ${cashTok(o.retire)}).`); } }
    if ((fx.leave || fx.stipend || fx.calm) && st.event) { const o = st.crew.find(x => x.id === st.event.who); if (o) {
      if (fx.leave) { o.status = 'left'; st.stats.unpaidLeft = (st.stats.unpaidLeft || []).concat(o.name); st.stash.push(...o.gear); o.gear = []; said.push(`${o.name} leaves the gang. ${pr(o, 'His', 'Her')} gear stays in the stash.`); log(st, `${o.name} left: never paid.`); }
      if (fx.stipend) { st.cash = Math.max(0, st.cash - fx.stipend); spend(st, 'stipends', fx.stipend); o.unpaid = 0; said.push(`${o.name} stays.`); }
      if (fx.calm) { o.unpaid = Math.max(0, patience(o) - 2); said.push(`${o.name} stays (for now).`); } } }
    if (fx.spoils) D().rollSpoils(st, { size: 'medium', charms: false, why: 'event' });
    if (fx.xp) rollOffers(st);
    if (fx.heal) for (const o of a) o.hp = Math.min(o.maxHp, o.hp + fx.heal);
    if (fx.xp) for (const o of a) gainXp(o, fx.xp);
    if (fx.hurt) for (let i = 0; i < fx.hurt; i++) { const v = alive(st).filter(o => o.hp > 1); if (!v.length) break; const o = pick(st, v); o.hp--; said.push(`${o.name} is hurt.`); }
    if (fx.recruit) { const role = fx.recruit === 'random' ? pick(st, C.ROLE_IDS) : fx.recruit; const o = mkOutlaw(st, role); st.crew.push(o); said.push(`${o.name} (${C.ROLES[role].name}) joins the gang.`); }
    if (fx.lose) { const v = a.filter(o => o.trait !== 'loyal'); if (v.length > 1) { const o = pick(st, v); o.status = 'left'; said.push(`${o.name} is gone.`); } }
    return said;
  }

  // ---------- phases ----------
  function arrive(st) {
    const n = here(st);
    n.visited = true; reveal(st);
    if (n.type === 'border') return finish(st);
    if (frontAt(st, n) >= n.col - 0.01) return ambush(st);
    const pool = eventsFor(st, n.type);
    const chance = C.NODES[n.type].jobs ? 0.35 : 0.8;
    if (pool.length && rand(st) < chance) return startEvent(st, pick(st, pool), 'arrive');
    afterArrive(st);
  }
  function afterArrive(st) {
    const n = here(st);
    if (C.NODES[n.type].jobs && !n.done && alive(st).length) newPlan(st);
    else st.phase = 'travel';
  }
  function ambush(st) {
    st.stats.ambushes++; sight(st, 'ambush');
    const rec = { type: 'ambush', town: here(st).name, crew: alive(st).map(o => o.id), take: 0, bags: 0, alarm: true, kills: { guard: 0, law: 0, civ: 0 }, dyn: 0, doors: 0, shots: 0, jailed: [], dead: [], ambush: true };
    st.job = { rec, target: null, riders: alive(st).map(o => ({ id: o.id, bags: 0, val: 0 })), ambush: true };
    log(st, `${st.marshal.name}'s posse catches you at ${here(st).name}!`);
    Scene().newChase(st, { ambush: true }); capsule(st);
    st.phase = 'chase';
  }
  function finish(st) {
    st.phase = 'over';
    const won = st.cash >= st.goal && alive(st).length > 0;
    st.result = { won, why: won ? 'mexico' : alive(st).length ? 'broke' : 'wiped', cash: st.cash, jobs: st.jobsDone, jumps: st.jumps, notor: st.notor, survivors: alive(st).map(o => o.name) };
    log(st, won ? 'Across the border with the money. Retired.' : alive(st).length ? 'Across the border, but broke.' : 'The gang is finished.');
  }
  function wiped(st) { if (!alive(st).length) { finish(st); return true; } return false; }

  // after the heist scene: build the getaway from whoever rode out
  function heistDone(st) {
    const sc = st.scene, rec = st.job.rec;
    D().end(st, sc);
    Object.assign(rec, { cut: sc.rec.cut || 0, alarm: sc.alarm || !!sc.everAlarm, dyn: sc.rec.dyn, doors: sc.rec.doors, shots: sc.rec.shots, hurtCiv: sc.rec.hurtCiv, keyed: !!sc.rec.keyed, demoLock: !!sc.rec.demoLock, lawDead: (rec.lawDead || []).concat(sc.rec.lawDead || []) });
    for (const k in sc.rec.kills) rec.kills[k] += sc.rec.kills[k];
    const riders = [];
    for (const u of sc.units) if (u.side === 'gang') {
      const o = st.crew.find(x => x.id === u.oid); if (!o) continue;
      o.hp = Math.max(0, u.hp); o.kills += u.kills || 0;
      if (u.dead) { o.status = 'dead'; rec.dead.push(o.id); st.stats.dead.push(o.name); loseGear(st, o, 'with them'); }
      else if (u.down || !u.out) { o.status = 'jailed'; o.hp = Math.max(1, o.hp); rec.jailed.push(o.id); st.stats.jailed.push(o.name); loseGear(st, o, 'to the sheriff'); }
      else riders.push({ id: o.id, bags: u.bags, val: u.bagVal || 0, loot: u.loot || 0 });
    }
    st.job.riders = riders; st.job.wasAlarm = sc.alarm; st.job.waveLeft = sc.waves.slice(sc.waveI); st.job.cut = sc.rec.cut || 0;
    // a quick smash-and-grab: out within 14 s of the alarm, and the posse is still saddling up
    st.job.lead = sc.alarm ? Math.max(0, 14 - (sc.t - sc.alarmT) / Scene().TPS) : 0;
    st.scene = null;
    if (!riders.length) return jobDone(st);
    Scene().newChase(st, { alarm: sc.alarm }); capsule(st);
    st.phase = 'chase';
  }
  // 1-v-1: what the Marshal's device needs to re-run a scene and check it (the scene's start and the run's rng)
  function capsule(st) { if (!st.vs) return; st.vs.sceneN = (st.vs.sceneN || 0) + 1; st.scene.sid = st.vs.sceneN; st.vs.cap = JSON.parse(JSON.stringify({ rng: st.rng, crew: st.crew, scene: st.scene, marshal: { name: st.marshal.name, she: st.marshal.she }, phase: st.scene.mode })); }
  function chaseDone(st) {
    const sc = st.scene, rec = st.job.rec;
    D().end(st, sc);
    rec.shots += sc.rec.shots; rec.dyn += sc.rec.dyn; rec.lawDead = (rec.lawDead || []).concat(sc.rec.lawDead || []);
    for (const k in sc.rec.kills) rec.kills[k] += sc.rec.kills[k];
    if (sc.rec.hunterDown && st.marshal.hunter) st.marshal.hunter.alive = false;
    let take = 0, bags = 0;
    for (const u of sc.units) if (u.side === 'gang') {
      const o = st.crew.find(x => x.id === u.oid); if (!o) continue;
      o.hp = Math.max(0, u.hp); o.kills += u.kills || 0;
      if (u.dead) { o.status = 'dead'; rec.dead.push(o.id); st.stats.dead.push(o.name); loseGear(st, o, 'with them'); }
      else if (!u.out) { o.status = 'jailed'; o.hp = Math.max(1, o.hp); rec.jailed.push(o.id); st.stats.jailed.push(o.name); loseGear(st, o, 'to the posse'); }
      else { take += u.loot || 0; bags += u.bags; }
    }
    st.scene = null;
    // a long ride out: wounds bleed unless a Doc or a medical kit rode out with them
    const tgt = st.job.target;
    if (tgt && tgt.req === 'longride') {
      const out = sc.units.filter(u => u.side === 'gang' && u.out && !u.dead).map(u => st.crew.find(x => x.id === u.oid)).filter(o => o && o.status === 'ok');
      const doc = out.find(o => o.role === 'doc');
      rec.bled = [];
      for (const o of out) {
        if (o.hp >= o.maxHp) continue;
        if (doc) continue;
        const kit = out.find(x => gearN(x, 'medkit')); if (kit) { useGear(kit, 'medkit'); continue; }
        o.hp--; rec.bled.push(o.name);
        if (o.hp <= 0) { o.status = 'dead'; o.hp = 0; rec.dead.push(o.id); st.stats.dead.push(o.name); loseGear(st, o, 'on the trail'); take -= 0; }
      }
      rec.longride = doc ? 'doc' : out.some(x => gearN(x, 'medkit')) || !rec.bled.length ? 'kit' : 'bled';
      if (rec.bled.length) log(st, `The long ride out: ${rec.bled.join(', ')} bled on the way.`);
    }
    rec.take = Math.round(take); rec.bags = bags; rec.lostBags = sc.rec.lostBags || 0;
    if (st.job.ambush) {
      score(st, rec); st.news = null; // an ambush still counts kills
      st.front = Math.min(st.front, here(st).col - 1.5);
      st.job = null;
      if (wiped(st)) return;
      if (!rec.dead.length && !rec.jailed.length) st.stats.cleanAmbush = (st.stats.cleanAmbush || 0) + 1;
      log(st, 'You shake the posse off.');
      D().rollSpoils(st, { size: 'medium', charms: false, why: 'ambush' });
      return afterArrive(st);
    }
    jobDone(st);
  }
  function jobDone(st) {
    const rec = st.job.rec;
    st.jobsDone++; here(st).done = true;
    st.stats.taken += rec.take;
    for (const id of rec.crew) { const o = st.crew.find(x => x.id === id); if (o && o.status === 'ok') { o.jobs++; gainXp(o, 1 + Math.min(2, o.kills ? 1 : 0)); const sh = (st.quirk === 'gold' ? 0.15 : SHARE) * rec.take; o.earned = Math.round((o.earned || 0) + sh); o.stake = Math.round((o.stake || 0) + sh * (1 - WAGE)); st.wages = Math.round((st.wages || 0) + sh * WAGE); } }
    if (st.vs && st.vs.mods && st.vs.mods.informAfterJob) st.vs.informer = true; // Bass Reeves tracks them from the job
    score(st, rec);
    st.jobs.push(rec);
    st.front += 0.6;
    st.pendingLoot = (st.pendingLoot || 0) + rec.take;
    st.job = null;
    if (wiped(st)) return;
    st.phase = 'hideout';
    st.hideout = { days: 0, healed: [] };
    // rest: everyone heals 1, a Doc heals everyone fully
    // rest: everyone heals 1, a Doc heals everyone fully; riders who stayed behind (the bench) rest up fully
    const doc = has(st, 'doc');
    for (const o of alive(st)) { const before = o.hp, bench = !rec.crew.includes(o.id); o.hp = doc || bench ? o.maxHp : Math.min(o.maxHp, o.hp + 1); if (o.hp > before) st.hideout.healed.push(o.id); if (o.hp < 1) o.hp = 1; }
    rollOffers(st);
    payday(st, rec);
    // the spoils (a pick of cards, maybe a charm): after every job that took some money
    if (rec.take > 0) D().rollSpoils(st, { size: rec.size, clean: rec.clean, gentle: rec.gentle, why: 'job' });
    if ((st.charms || []).includes('flask')) for (const o of alive(st)) if (rec.crew.includes(o.id)) o.hp = Math.min(o.maxHp, o.hp + 1);
    // a rider whose share has grown big enough wants out (FTL-style: let them go, pay them to stay, or talk them round)
    const q = alive(st).filter(o => o.trait !== 'loyal' && o.earned >= o.retire && alive(st).length > 1).sort((a, b) => (b.earned - b.retire) - (a.earned - a.retire))[0];
    if (q) { st.event = { id: 'quit', who: q.id, hide: true, after: 'hideout', result: null }; return; }
    const u = restless(st); if (u) { st.event = { id: 'unpaid', who: u.id, hide: true, after: 'hideout', result: null }; return; }
    if (rand(st) < 0.5) { const pool = C.HIDEOUT_EVENTS.filter(e => !st.evSeen.includes(e.id)); if (pool.length) startEvent(st, pick(st, pool), 'hideout'); }
  }
  function enterTown(st, fence) {
    st.phase = 'town';
    const cut = (alive(st).some(o => hasUp(o, 'tk_fence')) ? 0.18 : has(st, 'talker') ? 0.27 : 0.30) - ((st.charms || []).includes('goldtooth') ? 0.05 : 0);
    let got = 0, greedy = 0;
    if (fence && st.pendingLoot) {
      got = Math.round(st.pendingLoot * (1 - cut));
      for (const o of alive(st)) if (o.trait === 'greedy') { greedy += 100; }
      got = Math.max(0, got - greedy);
      st.cash += got; st.stats.fenced += got;
    }
    // wages: half of every rider's share, paid at the fence
    let wages = 0;
    if (fence && st.wages) { wages = st.wages; st.cash = Math.max(0, st.cash - wages); spend(st, 'wages', wages); st.wages = 0;
    }
    const recruits = [];
    const n = ri(st, 2, 3);
    for (let i = 0; i < n; i++) {
      const o = mkOutlaw(st, pick(st, C.ROLE_IDS)); o.level = rand(st) < 0.3 ? 2 : 1; o.xp = o.level === 2 ? 2 : 0; o.picks = o.level - 1;
      let cost = 380 + (o.level - 1) * 250 + (C.TRAITS[o.trait].good ? 100 : -60); // money is for people now: hired guns cost more if (o.trait === 'drunk') cost = Math.round(cost * 0.6);
      if (has(st, 'talker')) cost = Math.round(cost * 0.8);
      o.cost = Math.round(cost / 10) * 10; o.maxHp = o.hp = stat(o, 'hp');
      recruits.push(o);
    }
    st.town = { name: here(st).name, fenced: got, wages, cut, gross: fence ? st.pendingLoot || 0 : 0, greedy, recruits, bought: [], traded: [], stock: D().rollStock(st) };
    if (st.quirk === 'horses' && !st.stash.some(g => g.k === 'horse')) { st.stash.push(mkGear('horse')); st.heat = clamp(st.heat + 8, 0, 100); st.town.stolen = true; log(st, 'A fast horse goes missing from the livery. It\'s in your stash now.'); }
    rollOffers(st);
    if (fence) st.pendingLoot = 0;
  }

  // ---------- 1-v-1: the Marshal's sealed placements, once opened, and his public cards ----------
  // p: { men: [{ k, inside }], card } for one target (already checked against his seal by vs-core.js)
  function placeAt(t, p) {
    const men = (p && p.men) || [];
    t.men = men.map(m => m.k); t.posted = men.filter(m => m.inside).map(m => m.k); t.waves = men.filter(m => !m.inside).map(m => m.k);
    const card = p && p.card && C.VS.cards[p.card];
    if (card && card.kind === 'target' && (!card.jobs || card.jobs.includes(t.type))) { const r = card.req(t.type); if (t.req !== r) { t.req = r; t.reqKnown = false; } t.mcard = p.card; }
  }
  // all three opened at the end of the plan: who he kept back rides with the posse
  function openAll(st, P, open) {
    P.targets.forEach((t, i) => { if (!t.men || t.looks === 0) placeAt(t, open[i]); });
    const left = Object.assign({}, st.marshal.force);
    for (const t of P.targets) for (const k of t.men || []) if (left[k] > 0) left[k]--;
    st.vs.reserve = menList({ marshal: { force: left } });
  }
  function mcard(st, id) {
    const K = C.VS.cards[id]; if (!K || K.kind !== 'public') throw new Error('no such card');
    st.vs.cards.push({ id, day: day(st) });
    if (id === 'wire') { st.front += C.VS.wireFront; log(st, `${st.marshal.name} wires ahead: the front jumps forward.`); }
    else if (id === 'posters') { st.vs.posters = st.phase === 'plan' ? st.vs.round : st.vs.round + 1; log(st, 'Reward posters with your faces go up in every town.'); }
    else if (id === 'informer') { st.vs.informer = true; sight(st, 'informer'); log(st, 'Someone in town is asking questions about you. The Marshal has an informer.'); }
    else if (id === 'telegraph') { st.vs.telegraph = true; log(st, 'The telegraph wires hum: the next posse will saddle up quickly.'); }
  }

  // ---------- actions (everything outside the real-time scenes) ----------
  // returns the state (mutated); throws on an illegal action
  function apply(st, a) {
    st.fx = [];
    if (st.phase === 'over') throw new Error('run is over');
    // 1-v-1: what the Marshal's device sends (his men and his public cards) can arrive in any phase
    if (a.t === 'mforce' && st.vs) { st.marshal.force = Object.assign({ deputy: 0, pink: 0, hunter: 0, cav: 0 }, a.force); if (a.hires && a.hires.length) st.vs.hireNews.push(...a.hires); st.vs.sharp = a.sharp || 0; return st; }
    if (a.t === 'mcard' && st.vs) { mcard(st, a.id); return st; }
    if (st.event) {
      if (a.t !== 'choose') throw new Error('an event is waiting');
      const ev = eventDef(st);
      if (st.event.result) { // the result card was read: carry on
        const after = st.event.after; st.event = null;
        if (wiped(st)) return st;
        if (after === 'arrive') afterArrive(st);
        return st;
      }
      const ch = ev.choices[a.i]; if (!ch || !canChoose(st, ch)) throw new Error('bad choice');
      const ok = rand(st) < choiceChance(st, ch);
      const out = ok || !ch.lose ? ch.win : ch.lose;
      const said = applyFx(st, out.fx || {});
      st.event.result = { ok, text: out.text, said, label: ch.label };
      return st;
    }
    // the spoils wait for a pick (or a skip) before anything else between the scenes
    if (st.spoils && !['spoil', 'charm', 'upgrade', 'equip', 'unequip', 'pass', 'pocketgear', 'unhold', 'retain', 'burn', 'practise'].includes(a.t)) throw new Error('Pick your spoils first (or skip them).');
    if (D().apply(st, a)) return st;
    // anywhere between the action scenes: pick a skill upgrade, move gear between riders and the stash
    if (a.t === 'upgrade') {
      const o = st.crew.find(x => x.id === a.who && x.status === 'ok'); if (!o || !o.offer || !o.offer.includes(a.id)) throw new Error('no such upgrade on offer');
      takeUpgrade(st, o, a.id); log(st, `${o.name} learns ${C.UPGRADES[a.id].name}.`); return st;
    }
    if (a.t === 'equip' || a.t === 'unequip' || a.t === 'pass') {
      if (!['town', 'hideout', 'plan', 'travel'].includes(st.phase)) throw new Error('not now');
      const o = st.crew.find(x => x.id === a.who && x.status === 'ok'); if (!o) throw new Error('who?');
      if (a.t === 'equip') { const g = st.stash[a.i]; if (!g) throw new Error('nothing there'); if (o.gear.length >= slots(o)) throw new Error(`${o.name.split(' ')[0]} can't carry more.`); st.stash.splice(a.i, 1); o.gear.push(g); return st; }
      const g = o.gear[a.i]; if (!g) throw new Error('nothing there');
      if (a.t === 'pass') { const to = st.crew.find(x => x.id === a.to && x.status === 'ok'); if (!to || to.gear.length >= slots(to)) throw new Error('they can\'t carry more'); o.gear.splice(a.i, 1); to.gear.push(g); return st; }
      o.gear.splice(a.i, 1); st.stash.push(g); return st;
    }
    switch (st.phase) {
      case 'travel': {
        if (a.t === 'town') { if (!C.NODES[here(st).type].jobs) throw new Error('no town here'); enterTown(st, false); return st; }
        if (a.t !== 'go') throw new Error('bad action');
        const to = nextNodes(st).find(n => n.id === a.node); if (!to) throw new Error('no trail there');
        if (st.vs) { // the Marshal sealed which trail his front pushes along before this ride; his device opened it
          if (a.push === undefined) throw new Error('waiting for the Marshal');
          st.vs.push = a.push; if (st.vs.informer) { st.vs.informer = false; sight(st, 'informer', to.id); }
        }
        st.at = to.id; st.jumps++; st.front += rideStep(st, to.col);
        log(st, `You ride to ${to.name}.`);
        arrive(st); return st;
      }
      case 'plan': {
        const P = st.plan;
        if (a.t === 'look') {
          const t = P.targets[a.target], o = st.crew.find(x => x.id === a.by && x.status === 'ok');
          if (!t || !o || P.looks <= 0) throw new Error('cannot look');
          P.looked = P.looked || [];
          if (!P.looked.includes(t.i) && P.looked.length >= SCOUT_CAP) throw new Error(`You can only scout ${SCOUT_CAP} of the 3 targets. Spend the rest on deeper looks.`);
          if (st.vs && !t.men) { if (!a.open) throw new Error('waiting for the Marshal'); placeAt(t, a.open); }
          if (!P.looked.includes(t.i)) P.looked.push(t.i);
          P.looks--; t.looks++;
          const sharp = o.role === 'scout' || hasUp(o, 's_spot') || st.quirk === 'exlaw';
          const exact = sharp || t.looks >= 2;
          t.est = estimate(st, t, exact); t.exact = t.exact || exact;
          // the catch: a sharp eye or a second look always finds it; a first look by anyone else, half the time
          const foundReq = !t.reqKnown && (sharp || t.looks >= 2 || rand(st) < 0.5);
          if (foundReq) t.reqKnown = true;
          // deeper looks (a third and on) mark a back trail out: the posse starts later
          if (t.looks >= 3 && !t.trail) { t.trail = true; P.notes.push(`${o.name} marks a back trail out of the ${C.JOBS[t.type].name.toLowerCase()}: the posse will start later.`); }
          const spotted = rand(st) < spotChance(st, o);
          if (spotted) {
            st.heat = clamp(st.heat + 6, 0, 100); t.spotted = true;
            const extra = Bots().marshalReact(st, t);
            P.notes.push(`${o.name} was spotted at the ${C.JOBS[t.type].name.toLowerCase()}. ${st.marshal.name} wires ${extra ? 'another ' + C.NPCS[extra].name.toLowerCase() : 'a warning'} there.`);
            if (t.exact) t.est = estimate(st, t, true);
          } else P.notes.push(`${o.name} looked over the ${C.JOBS[t.type].name.toLowerCase()} unseen.`);
          if (foundReq) P.notes.push(t.req ? `The catch at the ${C.JOBS[t.type].name.toLowerCase()}: ${C.REQS[t.req].name.toLowerCase()}. ${C.REQS[t.req].text}` : `No nasty surprises at the ${C.JOBS[t.type].name.toLowerCase()}.`);
          st.fx.push({ k: 'look', target: t.i, by: o.id, spotted });
          return st;
        }
        if (a.t === 'rob') {
          const t = P.targets[a.target]; const ids = (a.crew || []).filter((id, i, arr) => arr.indexOf(id) === i);
          if (!t) throw new Error('pick a target');
          if (ids.length < t.crewMin || ids.length > t.crewMax) throw new Error(`The ${C.JOBS[t.type].name.toLowerCase()} needs ${t.crewMin} to ${t.crewMax} riders.`);
          if (crewOf(st, ids).some(o => o.status !== 'ok')) throw new Error('not in the gang');
          if (st.vs) { if (!a.open) throw new Error('waiting for the Marshal'); openAll(st, P, a.open); }
          st.job = { rec: newRecord(st, t, ids), target: t };
          st.plan = null;
          Scene().newHeist(st, t, ids); capsule(st);
          st.phase = 'heist'; return st;
        }
        if (a.t === 'skip') { if (st.vs && a.open) openAll(st, P, a.open); st.plan = null; here(st).done = true; enterTown(st, false); payday(st, null); const u = restless(st); if (u) st.event = { id: 'unpaid', who: u.id, hide: true, after: 'town', result: null }; return st; }
        throw new Error('bad action');
      }
      case 'heist': case 'chase': {
        if (a.t === 'order') { Scene().order(st, a.o); return st; }
        if (a.t === 'step') { Scene().step(st, a.n || 1); return st; }
        throw new Error('bad action');
      }
      case 'hideout': {
        if (a.t === 'laylow') {
          st.hideout.days++; st.days++;
          const hole = st.quirk === 'hole', kin = st.quirk === 'kin' && here(st).col <= 5;
          st.heat = clamp(st.heat - (hole ? 25 : 12), 0, 100); st.front += kin ? 0 : hole ? 0.1 : 0.35;
          st.hideout.practice = (st.hideout.practice || 0) + 1; // a quiet day to practise a card (upgrade one)
          for (const o of alive(st)) o.hp = Math.min(o.maxHp, o.hp + 1);
          log(st, `A day lying low. Heat ${st.heat}.`); return st;
        }
        if (a.t === 'retain') { const o = st.crew.find(x => x.id === a.who && x.status === 'ok'); if (!o || !(o.unpaid > 0)) throw new Error('nothing owed'); if (st.cash < RETAINER) throw new Error('not enough money'); st.hideout.retained = st.hideout.retained || []; if (st.hideout.retained.includes(o.id)) throw new Error('already paid this time'); st.cash -= RETAINER; spend(st, 'stipends', RETAINER); o.unpaid--; st.hideout.retained.push(o.id); return st; }
        if (a.t === 'leave') { st.hideout = null; enterTown(st, true); return st; }
        throw new Error('bad action');
      }
      case 'town': {
        const T = st.town;
        // (Andy, Nov 30: "you're trading in the cards that you get for the gear in the store... money is for paying
        // your people or buying new outlaws"): gear, charms and services come from the trading counter (deck.js 'trade')
        if (a.t === 'buy') throw new Error('The store doesn\'t take money any more: trade cards at the counter.');
        if (a.t === 'recruit') {
          const o = T.recruits[a.i]; if (!o || st.cash < o.cost || alive(st).length >= ROSTER_MAX) throw new Error('cannot hire');
          st.cash -= o.cost; spend(st, 'hires', o.cost); T.recruits.splice(a.i, 1); delete o.cost; st.crew.push(o); rollOffer(st, o);
          log(st, `${o.name} joins as ${C.ROLES[o.role].name}.`); return st;
        }
        if (a.t === 'leave') { st.town = null; st.phase = 'travel'; if (here(st).type === 'start') st.phase = 'travel'; return st; }
        throw new Error('bad action');
      }
    }
    throw new Error('bad action for ' + st.phase);
  }

  // an older save (v1: gang-wide supplies in st.items, no gear, upgrades or shares) -> v2
  function migrate(st) {
    if (st && st.v === 2) { for (const o of st.crew) if (o.stake == null) o.stake = o.earned || 0; st.deck = D().startDeck(st); st.pocket = []; st.charms = []; st.credits = []; st.spoils = null; if (st.town && !st.town.stock) { st.town.stock = D().rollStock(st); st.town.traded = []; } st.v = 3; return st; }
    if (!st || st.v >= 2) return st;
    const map = { horses: 'horse', dynamite: 'dynamite', disguise: 'disguise', bandages: 'bandages' };
    st.stash = st.stash || [];
    for (const o of st.crew) { o.ups = o.ups || []; o.gear = o.gear || []; o.picks = o.picks || 0; o.offer = o.offer || null; o.earned = o.earned || 0; o.retire = o.retire || 2400; if (o.level > 1 && !o.ups.length) o.picks = o.level - 1; }
    const I = st.items || {};
    for (const k in map) for (let i = 0; i < (I[k] || 0); i++) { const g = mkGear(map[k]); if (k === 'dynamite') g.n = 1; const o = alive(st).find(x => x.gear.length < slots(x)); if (o) o.gear.push(g); else st.stash.push(g); }
    delete st.items;
    if (st.plan) { st.plan.looked = st.plan.targets.filter(t => t.looks).map(t => t.i); for (const t of st.plan.targets) { t.req = t.req || null; t.reqKnown = !!t.reqKnown; t.size = t.size || C.JOBS[t.type].size; t.crewMin = t.crewMin || 1; t.crewMax = t.crewMax || 4; } }
    st.v = 2; rollOffers(st);
    return migrate(st);
  }

  const OT = { WAGE, log, patience, stipend, RETAINER, PAID_MIN, rideStep, bandOf, frontAt, day, sight, C, COLS, GOAL, GANGS, CREW_MAX, START_CREW, ROSTER_MAX, SCOUT_CAP, SHARE, migrate, hasUp, slots, gearN, gearAll, giveGear, useGear, mkGear, upOptions, rollOffers, beats, quitCut, keepCost, levelFor, LEVEL_XP, rand, ri, pick, clamp, shuffle, newRun, apply, stat, alive, has, node, here, nextNodes, frontStep, poolSize, reward, menList,
    pr, eventDef, canChoose, choiceChance, spotChance, heistDone, chaseDone, gainXp, mkOutlaw, rehire };
  if (typeof module !== 'undefined' && module.exports) module.exports = OT; else root.OT = OT;
})(typeof window !== 'undefined' ? window : globalThis);
