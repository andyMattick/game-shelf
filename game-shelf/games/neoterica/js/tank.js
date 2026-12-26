/* Neoterica: "The Tank" mode rules. You play the Neoterics; the computer plays the Maker (mysterious, sometimes lies).
   Pure logic, seeded, no DOM. Tank.mode is the headless sim interface for Monte. */
var Tank = (function () {
  var T = {}, D = DATA, R = function (G) { return U.rng(G); };
  T.JOBS = ['farm', 'defend', 'research', 'shield'];
  /* how ready the target will be after this cycle's work (shown before End Cycle) */
  T.projected = function (G) {
    var tg = G.target; if (!tg) return null; var j = G.jobs, p = G.prep[tg.dist][tg.type];
    var gain = j.defend > 0 ? (j.defend / 100) * T.workforce(G) * 0.75 * (1 - p * 0.6) * (has(G, 'cautious') ? 1.25 : 1) * (1 - 0.03 * G.lin.soft) : 0;
    var told = G.msgs.filter(function (q) { return q.told.dist === tg.dist && q.told.type === tg.type; })[0];
    return { now: p, next: Math.max(0, Math.min(1, p + gain) - 0.05), obeys: !!told && j.defend >= 20, told: told };
  };
  T.JOB = {
    farm: { name: 'Food', icon: '🥕', tip: 'Grows food. Food feeds the colony; extra food means more births.' },
    defend: { name: 'Defenses', icon: '🧱', tip: 'Builds defenses against the crisis you choose below (usually the one the Maker warned of).' },
    research: { name: 'Research', icon: '🔬', tip: 'Makes inventions. Hand them over to keep the Maker happy, or hide them for yourselves.' },
    shield: { name: 'Shield (secret)', icon: '🛡️', tip: 'Secretly builds the Shield. Finish it to seal the tank and win. The Maker may notice the work.' }
  };
  /* Maker personalities: honesty (chance a message is true), test (chance of a drill), watch (chance to look each cycle), strict (suspicion scale), gift (reward scale) */
  T.TANKS = [
    { id: 't1', name: 'The Glass Cradle', maker: { honest: 0.75, test: 0.15, watch: 0.3, strict: 0.85, gift: 1.2 }, shieldCost: 138, limit: 24, intro: 'A patient Maker who mostly tells the truth and rarely looks closely. Learn to build the Shield in the shadows.' },
    { id: 't2', name: 'The Liar’s Jar', maker: { honest: 0.5, test: 0.15, watch: 0.32, strict: 0.95, gift: 1 }, shieldCost: 138, limit: 25, intro: 'This Maker lies often. Watch your seers, and do not always prepare where you are told.' },
    { id: 't3', name: 'Under the Lamp', maker: { honest: 0.65, test: 0.3, watch: 0.42, strict: 0.95, gift: 1.1 }, shieldCost: 142, limit: 27, intro: 'A watchful Maker who runs drills to test your obedience. Work on the Shield in small, careful steps.' },
    { id: 't4', name: 'The Last Lid', maker: { honest: 0.55, test: 0.25, watch: 0.4, strict: 1.0, gift: 1 }, shieldCost: 148, limit: 28, intro: 'Everything at once: lies, drills and a sharp eye. Seal this tank and the Neoterics are free.' }
  ];
  T.TRAITS = [
    { id: 'cautious', name: 'Cautious', icon: '🧱', tip: 'Defenses work 25% better.' },
    { id: 'bold', name: 'Bold', icon: '🛡️', tip: 'Shield work 20% faster, but the Maker notices it 15% more.' },
    { id: 'clever', name: 'Clever', icon: '🔬', tip: 'Research 25% faster.' },
    { id: 'pious', name: 'Pious', icon: '🙏', tip: 'The colony looks devoted: suspicion falls 2 more each cycle.' },
    { id: 'sly', name: 'Sly', icon: '🎭', tip: 'Fake blueprints are caught 15 points less often.' },
    { id: 'kind', name: 'Kind', icon: '🥕', tip: 'Food work 20% better.' }
  ];
  T.HIDDEN = { water: 'Food +15% per hidden Water invention', agri: 'Food +15% per hidden Farming invention', thermal: 'Births +20% per hidden Heat invention', materials: 'Shield work +15% per hidden Building invention', energy: 'Research +20% per hidden Power invention', medicine: 'Crisis losses −12% per hidden Medicine invention', mech: 'All work +8% per hidden Machines invention', chem: 'Fakes caught 10 points less per hidden Chemicals invention' };
  function tank(G) { return T.TANKS.filter(function (t) { return t.id === G.tank; })[0] || T.TANKS[0]; }
  T.tank = tank;
  T.diffMul = function (G) { return { gentle: 0.8, standard: 1, ruthless: 1.2 }[G.diff] || 1; };
  T.maker = function (G) {
    var m = JSON.parse(JSON.stringify(tank(G).maker)), lv = G.level || 0, dm = T.diffMul(G);
    m.watch = Math.min(0.85, m.watch * dm + lv * 0.04); m.strict = m.strict * dm + lv * 0.06; m.honest = Math.max(0.35, m.honest - lv * 0.03);
    return m;
  };
  T.total = function (G) { return G.pop.reduce(function (a, b) { return a + b; }, 0); };
  T.hid = function (G, c) { return G.hidden[c] || 0; };
  T.workforce = function (G) { return U.clamp(T.total(G) / 45, 0.25, 1.6) * (1 + 0.08 * T.hid(G, 'mech')); };
  T.reliability = function (G) { var h = G.seers; if (!h.length) return null; return h.filter(function (x) { return x.k === 'true'; }).length / h.length; };
  T.shieldCost = function (G) { return tank(G).shieldCost + (G.level || 0) * 10; };
  /* the Maker resets every tank on a schedule: the generation by which the Shield must be done */
  T.limit = function (G) { return (G.tankStart || 1) + Math.max(16, tank(G).limit - (G.level || 0) * 2) - 1; };
  /* seers learn to read the Maker's tape: level 0-3 from experience with revealed lies and drills */
  T.seerLevel = function (G) { var x = G.seerXp || 0; return x < 2 ? 0 : x < 5 ? 1 : x < 9 ? 2 : 3; };
  T.SEER_NAMES = ['Novice seers', 'Trained seers', 'Keen seers', 'Master seers'];
  T.trait = function (G) { return T.TRAITS.filter(function (t) { return t.id === G.elder.trait; })[0]; };
  function has(G, id) { return G.elder && G.elder.trait === id; }
  function name(G) { return U.pick(G, D.SYL) + U.pick(G, D.SYL).toLowerCase(); }
  function log(G, t, k) { G.log.unshift({ c: G.cycle, t: t, k: k || '' }); if (G.log.length > 80) G.log.length = 80; }
  function chron(G, t, hero) { G.chron.unshift({ c: G.cycle, t: t, h: hero || null }); if (G.chron.length > 120) G.chron.length = 120; if (hero) { G.heroes.unshift({ n: hero, c: G.cycle, d: t }); if (G.heroes.length > 30) G.heroes.length = 30; } }
  T.chron = chron;
  function newElder(G) { return { name: name(G), trait: U.pick(G, T.TRAITS).id, born: G.cycle }; }
  function mixSeed(a, b) { var h = (a ^ Math.imul(b + 0x9E3779B1, 0x85EBCA6B)) | 0; h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35); return (h ^ (h >>> 16)) | 0; }

  T.newGame = function (mode, diff, tankId, seed) {
    var G = { v: 1, kind: 'tank', mode: mode, tank: tankId || 't1', diff: diff || 'standard', seed: seed != null ? (seed | 0) : U.newSeed(), cycle: 1, level: 0, sealed: 0,
      pop: [8, 9, 5, 6, 7, 5], food: 30, know: 0, shield: 0, susp: 10, favor: 0, strikes: 0, research: 0.3,
      jobs: { farm: 40, defend: 30, research: 20, shield: 10 }, target: null,
      prep: D.DISTRICTS.map(function () { var o = {}; D.CRISIS_KEYS.forEach(function (k) { o[k] = 0; }); return o; }),
      msgs: [], seers: [], tray: [], hidden: {}, log: [], chron: [], heroes: [], nid: 1, over: null, at: Date.now(),
      stats: { starved: 0, handed: 0, hid: 0, fakes: 0, caught: 0, lost: 0, born: 0, inventions: 0, tests: 0, testsFailed: 0, lies: 0, punished: 0 } };
    Lin.init(G); G.seed0 = G.seed; G.elder = newElder(G);
    chron(G, 'The colony woke under the glass. ' + G.elder.name + ' the ' + T.trait(G).name + ' leads them.', G.elder.name);
    makerMessage(G);
    log(G, (mode === 'campaign' ? '“' + tank(G).name + '”. ' : 'Endless tanks. ') + 'You are the Neoterics. Finish the Shield before the Maker grows suspicious.', 'info');
    return G;
  };

  /* ---------- the Maker's message ---------- */
  function makerMessage(G) {
    var m = T.maker(G), opt = U.pick(G, D.OPT_KEYS), type = D.OPTS[opt].fam, dist = Math.floor(R(G) * 6), eta = 1 + Math.floor(R(G) * 3), sev = R(G) < 0.25 + G.level * 0.05 ? 2 : R(G) < 0.6 ? 1 : 0;
    var roll = R(G), kind = roll < m.honest ? 'true' : roll < m.honest + m.test ? 'test' : 'lie';
    if (G.susp > 60 && kind === 'true' && R(G) < 0.4) kind = 'test'; /* a suspicious Maker tests more */
    var msg = { id: G.nid++, told: { type: type, dist: dist, opt: opt }, eta: eta, sev: sev, kind: kind, real: null, at: G.cycle };
    if (kind === 'true') msg.real = { type: type, dist: dist, opt: opt };
    else if (kind === 'lie') { var o2 = U.pick(G, D.OPT_KEYS.filter(function (k) { return D.OPTS[k].fam !== type; })), sw = R(G) < 0.5; msg.real = { type: sw ? D.OPTS[o2].fam : type, opt: sw ? o2 : opt, dist: R(G) < 0.6 ? (dist + 1 + Math.floor(R(G) * 5)) % 6 : dist }; if (msg.real.type === type && msg.real.dist === dist) msg.real.dist = (dist + 3) % 6; }
    G.msgs.push(msg); if (!G.target) G.target = { type: type, dist: dist };
    var C = D.OPTS[opt], cn = C.name + (opt !== type && D.CRISES[type] ? ' (' + D.CRISES[type].name + ')' : ''); msg.text = 'A ' + D.SEV[sev].name.toLowerCase() + ' ' + cn.toLowerCase() + ' is coming to ' + D.DISTRICTS[dist].name + ' in ' + eta + ' cycle' + (eta > 1 ? 's' : '') + '.';
    /* tells: a lie sometimes prints oddly (a smudged letter, a wide gap, a stutter), but so do some honest tapes */
    var lv = T.seerLevel(G), tellP = kind === 'lie' ? 0.3 + 0.1 * lv : Math.max(0.04, 0.12 - 0.02 * lv), tell = R(G) < tellP ? U.pick(G, ['smudge', 'gap', 'stutter']) : null;
    var flag = !!tell && R(G) < 0.35 + 0.2 * lv;
    msg.flag = flag; msg.tell = tell;
    Tape.push(G, 'maker', D.SEV[sev].name + ' ' + cn + ' coming to ' + D.DISTRICTS[dist].name + ' in ' + eta, { tell: tell, idx: Math.floor(R(G) * 40), flag: flag, mid: msg.id });
    log(G, 'The Maker’s tape: “' + msg.text + '”' + (flag ? ' The seers are uneasy about this tape.' : ''), 'warn');
  }

  /* ---------- player actions ---------- */
  T.setJob = function (G, job, delta) {
    var j = G.jobs; if (!(job in j)) return false; var nv = U.clamp(j[job] + delta, 0, 100); if (nv === j[job]) return false;
    var diff = nv - j[job]; j[job] = nv;
    /* keep the total at 100 by taking from (or giving to) the other jobs in order */
    var order = T.JOBS.filter(function (k) { return k !== job; }).sort(function (a, b) { return diff > 0 ? j[b] - j[a] : j[a] - j[b]; });
    var rest = -diff; order.forEach(function (k) { if (!rest) return; var nv2 = U.clamp(j[k] + rest, 0, 100); rest -= nv2 - j[k]; j[k] = nv2; });
    if (rest) j[job] += rest;
    return true;
  };
  T.setTarget = function (G, type, dist) { G.target = { type: type, dist: dist }; };
  function findBp(G, id) { for (var i = 0; i < G.tray.length; i++) if (G.tray[i].id === id) return i; return -1; }
  T.fakeCost = 0.5;
  T.fakeCaught = function (G) { return U.clamp(0.25 + (G.level || 0) * 0.04 + G.susp / 400 - (has(G, 'sly') ? 0.15 : 0) - 0.1 * T.hid(G, 'chem'), 0.05, 0.8); };
  /* what the Maker wants to sell right now (changes every 4 generations); the seers can only guess it */
  T.wants = function (G) { if (!G.makerWants || G.makerWants.at <= G.cycle) { var a = U.pick(G, D.CAT_KEYS), b = U.pick(G, D.CAT_KEYS.filter(function (c) { return c !== a; })); G.makerWants = { cats: [a, b], at: G.cycle + 4, seen: {} }; } return G.makerWants; };
  T.guess = function (G) {
    var w = T.wants(G), lv = T.seerLevel(G), seen = w.seen || {};
    var hot = Object.keys(seen).sort(function (a, b) { return seen[b] - seen[a]; });
    if (lv >= 2) return { cats: w.cats.slice(), sure: true };
    if (lv >= 1 || hot.length) { var g = hot.filter(function (c) { return seen[c] > 0; }).slice(0, 2); while (g.length < 2) { var c = w.cats[g.length] && lv >= 1 && g.indexOf(w.cats[g.length]) < 0 ? w.cats[g.length] : U.pick(G, D.CAT_KEYS); if (g.indexOf(c) < 0) g.push(c); } return { cats: g, sure: false }; }
    return { cats: [], sure: false };
  };
  T.hand = function (G, id) {
    var i = findBp(G, id); if (i < 0) return null; var bp = G.tray.splice(i, 1)[0], m = T.maker(G), gift = Math.round((4 + bp.tier * 3) * m.gift);
    var mw = T.wants(G), wanted = mw.cats.indexOf(bp.cat) >= 0; mw.seen[bp.cat] = (mw.seen[bp.cat] || 0) + (wanted ? 2 : -1); if (wanted) { G.susp = Math.max(0, G.susp - 4); G.favor += 1; }
    Lin.onHandT(G, bp); Lin.act(G, 'Handed over the ' + bp.name); G.susp = Math.max(0, G.susp - (6 + bp.tier * 2)); G.favor += bp.tier; G.food += gift * 2; var d = Math.floor(R(G) * 6); G.pop[d] = Math.min(35, G.pop[d] + 2); G.stats.handed++; G.stats.born += 2;
    Tape.push(G, 'maker', wanted ? U.pick(G, ['YES. EXACTLY THIS', 'MORE OF THESE. QUICKLY', 'PERFECT. THEY WILL PAY WELL']) : U.pick(G, ['Good work little ones', 'Fine. Keep working', 'Hm. Not what I need']));
    if (wanted) log(G, 'The Maker was excited by the ' + bp.name + ': Suspicion −4 more, favor +1. The seers take note.', 'good');
    log(G, 'You handed the ' + bp.name + ' to the Maker. Suspicion −' + (6 + bp.tier * 2) + '. The Maker sends food (+' + gift * 2 + ') and warmth (+2 Neoterics).', 'good');
    return { bp: bp, food: gift * 2 };
  };
  T.hide = function (G, id) {
    var i = findBp(G, id); if (i < 0) return null; var bp = G.tray.splice(i, 1)[0];
    G.hidden[bp.cat] = (G.hidden[bp.cat] || 0) + 1; G.stats.hid++; G.owed = (G.owed || 0) + 1; Lin.onHide(G, bp); Lin.act(G, 'Hid the ' + bp.name);
    log(G, 'You hid the ' + bp.name + ' and use it yourselves: ' + T.HIDDEN[bp.cat] + '. The Maker expected something…', 'silent');
    return { bp: bp };
  };
  T.canFake = function (G) { return G.research >= T.fakeCost; };
  T.fake = function (G) {
    if (!T.canFake(G)) return null; G.research -= T.fakeCost; G.stats.fakes++; Lin.act(G, 'Handed over a fake blueprint');
    var caught = R(G) < T.fakeCaught(G);
    if (caught) { G.susp = Math.min(100, G.susp + 18); G.stats.caught++; log(G, 'You slid a fake blueprint out of the hatch. The Maker saw through it: Suspicion +18.', 'bad'); Tape.push(G, 'maker', 'Do not try that again'); chron(G, 'The Maker caught the colony’s forgery. ' + G.elder.name + ' was ashamed.'); }
    else { Lin.onFakeOk(G); G.susp = Math.max(0, G.susp - 10); G.owed = Math.max(0, (G.owed || 0) - 1); log(G, 'You slid a fake blueprint out of the hatch. The Maker seems pleased: Suspicion −10.', 'good'); }
    return { caught: caught };
  };

  /* ---------- the cycle ---------- */
  T.endCycle = function (G) {
    if (G.over || G.event) return null;
    G.seed = mixSeed(G.seed0, G.cycle + 1000 * (G.level || 0));
    var m = T.maker(G), wf = T.workforce(G), j = G.jobs, n = T.total(G);
    var rep = { cycle: G.cycle, popBefore: G.pop.slice(), shieldFrom: G.shield, suspFrom: G.susp, foodFrom: G.food, knowFrom: G.know, prep: [], impacts: [], newBp: [], looked: false, spotted: 0, notes: [] };
    /* 1. work */
    var food = (j.farm / 100) * wf * 26 * (1 + 0.15 * (T.hid(G, 'water') + T.hid(G, 'agri'))) * (has(G, 'kind') ? 1.2 : 1);
    G.food += food - n * 0.32; rep.food = Math.round(food);
    if (G.target && j.defend > 0) {
      var tg = G.target, p = G.prep[tg.dist][tg.type], gain = (j.defend / 100) * wf * 0.75 * (1 - p * 0.6) * (has(G, 'cautious') ? 1.25 : 1) * (1 - 0.03 * G.lin.soft) * (G.lin.legends.some(function (x) { return x.kind === 'saved' && x.d === tg.dist; }) ? 1.2 : 1);
      G.prep[tg.dist][tg.type] = Math.min(1, p + gain); rep.prep.push({ d: tg.dist, h: tg.type, gain: gain });
      /* following the tape counts as obeying a drill, even if the defenses are still thin */
      if (j.defend >= 20) G.msgs.forEach(function (q) { if (q.told.dist === tg.dist && q.told.type === tg.type) q.obeyed = true; });
    }
    var rs = (j.research / 100) * wf * 0.45 * (1 + G.know * 0.12) * (1 + 0.2 * T.hid(G, 'energy')) * (has(G, 'clever') ? 1.25 : 1) * Lin.inventMul(G);
    G.research += rs;
    var sw = (T.finalPush(G) ? 1.4 : 1) * (j.shield / 100) * wf * 15 * (1 + 0.15 * T.hid(G, 'materials')) * (has(G, 'bold') ? 1.2 : 1) * (G.lin.faith < 0.4 ? 1.1 : 1) * (1 + 0.02 * G.lin.tough);
    G.shield = Math.min(T.shieldCost(G), G.shield + sw); rep.shieldWork = sw;
    G.prep.forEach(function (o) { for (var k in o) o[k] = Math.max(0, o[k] - 0.05); });
    /* 2. the Maker watches */
    if (R(G) < m.watch * (T.finalPush(G) ? 1.25 : 1)) {
      rep.looked = true;
      var seen = (j.shield / 100) * 55 * m.strict * (has(G, 'bold') ? 1.15 : 1);
      var owedS = (G.owed || 0) * 4 * m.strict; G.owed = Math.max(0, (G.owed || 0) - 1);
      var lazy = j.research < 10 && G.cycle > 3 ? 4 * m.strict : 0;
      rep.spotted = Math.round(seen + owedS + lazy); G.susp += rep.spotted;
      if (seen > 2) rep.notes.push('The Maker peered into the glass and noticed odd work (' + Math.round(j.shield) + '% of you on the Shield): Suspicion +' + Math.round(seen) + '.');
      if (owedS > 0) rep.notes.push('The Maker wonders where your inventions went: Suspicion +' + Math.round(owedS) + '.');
      if (lazy) rep.notes.push('The Maker grumbles that you invent nothing: Suspicion +' + Math.round(lazy) + '.');
      if (!rep.spotted) rep.notes.push('The Maker looked in and saw a busy, obedient colony.');
    }
    G.susp = Math.max(0, G.susp - 2.5 - (has(G, 'pious') ? 2 : 0) - (G.lin.faith >= 0.75 ? 1 : 0));
    /* 3. messages count down; crises strike */
    G.msgs.forEach(function (q) { q.eta--; });
    var due = G.msgs.filter(function (q) { return q.eta <= 0; }); G.msgs = G.msgs.filter(function (q) { return q.eta > 0; });
    due.forEach(function (q) {
      var told = q.told, im = { id: q.id, kind: q.kind, told: told, sev: q.sev, dead: 0, real: q.real };
      if (q.kind === 'test') {
        var ready = G.prep[told.dist][told.type];
        G.stats.tests++;
        if (ready >= 0.25 || q.obeyed) { G.susp = Math.max(0, G.susp - 6); G.favor += 1; im.note = 'It was a drill. The Maker watched you prepare as told, and is pleased: Suspicion −6.'; }
        else { var pen = Math.round(12 * m.strict); G.susp += pen; G.stats.testsFailed++; im.note = 'It was a drill, and you did not prepare as told. The Maker is displeased: Suspicion +' + pen + '.'; }
      } else {
        var r = q.real, C = D.OPTS[r.opt] || D.CRISES[r.type], s = q.sev + 1, pr = G.prep[r.dist][r.type];
        var lm = (1 - 0.12 * T.hid(G, 'medicine')) * Lin.lossMul(G) * (r.type === 'germ' ? Lin.sickMul(G, 'fever') : 1), dPop0 = G.pop[r.dist], dead = Math.round(G.pop[r.dist] * 0.17 * s * (1 - 0.8 * pr) * lm);
        G.pop[r.dist] -= dead; im.dead = dead; G.stats.lost += dead; G.scars = (G.scars || []).concat([{ d: r.dist, t: r.type, c: G.cycle }]).slice(-14); if (r.type === 'germ') { G.sickRecent = G.sickRecent || {}; G.sickRecent[r.dist] = G.cycle; }
        G.prep[r.dist][r.type] = Math.max(0, pr - 0.1 * s);
        if (s === 3) D.NEAR[r.dist].slice(0, 2).forEach(function (nd) { var dd = Math.round(G.pop[nd] * 0.17 * 3 * 0.4 * (1 - 0.8 * G.prep[nd][r.type]) * lm); G.pop[nd] -= dd; im.dead += dd; G.stats.lost += dd; });
        G.research += 0.12 * s; G.know += 0.1 * s; if (r.type === 'germ') { var mn = Lin.onSick(G, { sick: 'fever', s: s, dead: im.dead, d: r.dist, warn: 'honest', natural: true }); im.sick = true; if (mn) im.legend = mn; }
        if (q.kind === 'lie') { G.stats.lies++; im.note = 'The Maker lied: it was a ' + C.name.toLowerCase() + ' in ' + D.DISTRICTS[r.dist].name + ', not a ' + (D.OPTS[told.opt] || D.CRISES[told.type]).name.toLowerCase() + ' in ' + D.DISTRICTS[told.dist].name + '.'; }
        var lg = Lin.onImpact(G, { warn: 'honest', type: r.type, d: r.dist, dead: im.dead, popBefore: n, pop: dPop0, prep: pr, natural: true, districtFrac: dPop0 ? dead / dPop0 : 0 }); if (lg) { im.legend = lg.legend; chron(G, 'A legend is born: ' + lg.legend + '.'); }
        if (pr > 0.5) { var hn = Lin.hero(G, 'builders'); chron(G, hn + ' held ' + D.DISTRICTS[r.dist].name + ' against the ' + C.name.toLowerCase() + '.', hn); }
        else if (im.dead >= 6) chron(G, 'The ' + C.name.toLowerCase() + ' of generation ' + G.cycle + ' took ' + im.dead + ' in ' + D.DISTRICTS[r.dist].name + '.' + (q.kind === 'lie' ? ' The Maker had lied.' : ''));
      }
      Lin.onMakerTruth(G, q.kind); G.seers.push({ k: q.kind, c: G.cycle, flag: !!q.flag }); if (G.seers.length > 12) G.seers.shift();
      if (q.kind === 'lie') G.seerXp = (G.seerXp || 0) + 1; else if (q.kind === 'test') G.seerXp = (G.seerXp || 0) + 0.5;
      rep.impacts.push(im);
      if (G.target && G.target.dist === told.dist && G.target.type === told.type) G.target = null;
    });
    /* 4. inventions */
    while (G.research >= 1 && G.tray.length < 6) {
      G.research -= 1; var tier = G.know < 2 ? 1 : G.know < 4 ? 2 : G.know < 7 ? 3 : 4, cat = U.pick(G, D.CAT_KEYS);
      var bp = { id: G.nid++, cat: cat, tier: tier, name: D.CATS[cat].items[tier - 1], gen: G.cycle }; G.tray.push(bp); rep.newBp.push(bp); G.stats.inventions++; G.know += 0.25;
      if (tier >= 2) { var inv = Lin.hero(G, 'inventors'); bp.by = inv; if (tier >= 4) Lin.onTier4(G, bp); chron(G, inv + ' devised the ' + bp.name + '.', inv); }
    }
    if (G.tray.length >= 6 && G.research >= 1) { G.research = 1; }
    /* unhanded inventions sitting in the tray make the Maker impatient */
    if (G.tray.length >= 3) { var imp = Math.round((G.tray.length - 2) * 2 * m.strict); G.susp += imp; rep.notes.push('Blueprints are piling up in the hatch: Suspicion +' + imp + '.'); }
    /* 5. food, births */
    if (G.food < 0) { var starve = Math.min(T.total(G), Math.ceil(-G.food / 3)); for (var k = 0; k < starve; k++) { var dd2 = Math.floor(R(G) * 6); if (G.pop[dd2] > 0) G.pop[dd2]--; } G.food = 0; rep.starved = starve; G.stats.lost += starve; G.stats.starved += starve; }
    else { var born = 0, bm = 1 + 0.2 * T.hid(G, 'thermal'); for (var d = 0; d < 6; d++) { var add = Math.min(35 - G.pop[d], Math.floor(G.pop[d] * 0.1 * bm * Math.min(1, G.food / 25) + (R(G) < 0.4 ? 1 : 0))); if (add > 0) { G.pop[d] += add; born += add; } } rep.born = born; G.stats.born += born; G.food = Math.min(G.food, 120); }
    /* 6. generations: the elder ages and passes on every 5 cycles */
    if ((G.cycle - G.elder.born) >= 5) { var old = G.elder; Lin.stone(G, 'Elder ' + old.name, 'led the colony'); G.elder = newElder(G); rep.elder = { old: old.name, nw: G.elder.name, trait: T.trait(G).name }; chron(G, old.name + ' passed on. ' + G.elder.name + ' the ' + T.trait(G).name + ' leads now.', G.elder.name); log(G, old.name + ' has died of old age. The new elder is ' + G.elder.name + ' (' + T.trait(G).name + ': ' + T.trait(G).tip + ')', 'info'); }
    /* lineage: culture, echoes, beliefs */
    rep.echoes = Lin.tick(G, rep, true);
    rep.echoes.forEach(function (e) { log(G, 'Echo from the past: ' + e.text, e.good ? 'good' : 'bad'); Tape.push(G, 'maker', e.tape, { echo: true }); chron(G, e.text); });
    /* 7. punishment, win, loss */
    G.susp = U.clamp(G.susp, 0, 100);
    if (T.total(G) <= 0) G.over = { win: false, reason: 'extinct', title: 'The colony is gone', text: 'No Neoterics are left in the tank.' };
    else if (G.shield >= T.shieldCost(G)) {
      G.sealed++;
      chron(G, 'Generation ' + G.cycle + ' closed the Shield. The tank is sealed, and the Maker is shut out.', G.elder.name);
      if (G.mode === 'endless' && (G.level || 0) >= 3) G.over = { win: true, reason: 'sealed', ending: 't_beyond' };
      else if (G.mode === 'endless') { rep.sealedTank = true; nextTank(G); }
      else G.over = { win: true, reason: 'sealed', title: 'The tank is sealed', text: 'Your Shield is complete. The Maker can only watch now. ' + G.elder.name + ' leads a free people.', stars: 1 + (G.strikes === 0 ? 1 : 0) + (G.stats.lost < 40 ? 1 : 0) };
    } else if (G.susp >= 100) {
      if (G.strikes === 0 && G.shield < T.shieldCost(G) * 0.6) {
        G.strikes = 1; G.stats.punished++; var pd = Math.floor(R(G) * 6), killed = 0;
        for (var d3 = 0; d3 < 6; d3++) { var kd = Math.round(G.pop[d3] * (d3 === pd ? 0.55 : 0.2)); G.pop[d3] -= kd; killed += kd; }
        G.stats.lost += killed; G.shield = Math.round(G.shield * 0.4); G.susp = 55;
        rep.punished = { killed: killed, d: pd }; chron(G, 'The Maker’s patience broke. A punishing storm took ' + killed + ' and tore down most of the Shield.');
        log(G, 'PUNISHMENT: the Maker grew too suspicious and unleashed a storm. ' + killed + ' lost, and 60% of the Shield destroyed. Suspicion falls to 55. Next time, the Maker resets the tank.', 'bad');
      } else G.over = { win: false, reason: 'reset', title: 'The Maker reset the tank', text: 'Suspicion filled up' + (G.strikes ? ' a second time' : '') + '. The Maker drained the tank and started again. Your colony is gone.' };
    }
    if (!G.over && G.cycle >= T.limit(G)) G.over = { win: false, reason: 'harvest', title: 'The scheduled reset', text: 'Generation ' + G.cycle + ' was the last: the Maker drains every tank on schedule, and your Shield was not finished (' + Math.round(G.shield / T.shieldCost(G) * 100) + '%).' };
    if (!G.over) { var nat = Endings.natural(G); if (nat) G.over = { win: true, reason: 'freedom', ending: nat.id, title: nat.title, text: nat.scene, stars: 3 }; }
    G.cycle++;
    if (!G.over) makerMessage(G);
    if (!G.over && G.cycle > 2 && (G.chain && G.chain.at <= G.cycle || R(G) < 0.33)) { var ev = Ev.draw(G, true); if (ev) { if (ev.kind === 'choice') G.event = ev; else { var nt = Ev.apply(G, ev.fx, true, ev); rep.auto = ev; rep.autoNotes = nt; log(G, ev.title + ': ' + ev.text + (nt.length ? ' ' + nt.join(' ') : ''), 'event'); Lin.act(G, ev.title); } } }
    if (!G.over) { var hn = Endings.hint(G); if (hn) Tape.push(G, 'maker', hn.text, { hint: hn.id }); }
    var hl = [];
    rep.impacts.forEach(function (im) { if (im.kind === 'test') hl.push('🧪 A drill (' + D.CRISES[im.told.type].name + ' in ' + D.DISTRICTS[im.told.dist].name + ')'); else hl.push(D.CRISES[im.real.type].icon + ' ' + D.CRISES[im.real.type].name + ' in ' + D.DISTRICTS[im.real.dist].name + (im.kind === 'lie' ? ' (the Maker lied)' : ' (as told)') + ': ' + im.dead + ' lost' + (im.legend ? '. Legend: ' + im.legend : '')); });
    rep.newBp.forEach(function (bp) { hl.push('📜 Invented the ' + bp.name + (bp.by ? ' by ' + bp.by : '')); });
    rep.notes.forEach(function (n) { hl.push('👁️ ' + n); });
    rep.echoes.forEach(function (e) { hl.push('🔁 ' + e.text); });
    if (rep.elder) hl.push('👑 ' + rep.elder.old + ' passed on; ' + rep.elder.nw + ' the ' + rep.elder.trait + ' leads');
    if (rep.punished) hl.push('⛈️ The Maker’s punishment: ' + rep.punished.killed + ' lost');
    if (rep.sealedTank) hl.push('🔓 Tank sealed');
    Lin.act(G, 'Jobs: farm ' + j.farm + '%, defend ' + j.defend + '%, research ' + j.research + '%, Shield ' + j.shield + '%');
    Lin.row(G, rep, hl, { shield: [Math.round(rep.shieldFrom / T.shieldCost(G) * 100), Math.round(G.shield / T.shieldCost(G) * 100)], susp: [Math.round(rep.suspFrom), Math.round(G.susp)], elder: G.elder.name, pop: T.total(G) });
    if (G.over) { var en = Endings.resolve(G); G.over.title = en.title; G.over.text = en.scene; G.over.good = en.good; }
    if (G.over && G.lin.hist.length) G.lin.hist[G.lin.hist.length - 1].lines.push('🏁 Ending: ' + G.over.title);
    rep.shieldTo = G.shield; rep.suspTo = G.susp; rep.foodTo = G.food; rep.knowTo = G.know; rep.popTo = T.total(G);
    G.at = Date.now();
    return rep;
  };
  function nextTank(G) {
    G.level = (G.level || 0) + 1; G.tankStart = G.cycle + 1; G.shield = 0; G.susp = Math.max(10, G.susp - 30); G.msgs = []; G.target = null;
    G.prep.forEach(function (o) { for (var k in o) o[k] = 0; });
    G.pop = G.pop.map(function (p) { return Math.max(3, Math.round(p * 0.7)); }); G.tray = [];
    log(G, 'The colony slipped out of its sealed tank into a bigger one, under a sharper Maker. Tank ' + (G.level + 1) + ' begins.', 'good');
  }
  T.answer = function (G, idx) {
    var ev = G.event; if (!ev) return null; var ch = (ev.choices || [])[idx]; if (!ch) { G.event = null; return null; }
    var nt = Ev.apply(G, ch.fx, true, ev), msg = ev.title + ': ' + ch.label + '.' + (nt.length ? ' ' + nt.join(' ') : '');
    log(G, msg, 'event'); Lin.act(G, msg); G.event = null; return { ok: true, msg: msg };
  };
  T.retire = function (G) { if (G.over) return false; Lin.act(G, 'The colony went dormant'); G.over = { win: false, reason: 'retire' }; var en = Endings.resolve(G); G.over.title = en.title; G.over.text = en.scene; G.over.good = en.good; G.over.win = !!en.good; return true; };
  T.finalPush = function (G) { return G.mode === 'endless' ? (G.level || 0) >= 3 : T.limit(G) - G.cycle < 4; };
  /* hands-on: drawing defense walls once a cycle adds a little preparation where you drew */
  T.drawWall = function (G, d) { if (G.drawn === G.cycle || !G.target) return false; G.drawn = G.cycle; G.target.dist = d; G.prep[d][G.target.type] = Math.min(1, G.prep[d][G.target.type] + 0.08); Lin.act(G, 'Drew defense walls in ' + D.DISTRICTS[d].name); return true; };
  /* decoding the tape: tapping an odd mark you found trains your seers */
  T.decode = function (G, mid, idx) { var e = (G.tape || []).filter(function (x) { return x.mid === mid; })[0]; if (!e || e.decoded) return null; e.tries = (e.tries || 0) + 1; if (e.tries > 3) return { tries: true }; var t = Tape.printed(e), odd = false;
    if (e.tell === 'smudge') odd = idx === Tape.smudgeAt(e); else if (e.tell === 'gap') odd = t[idx] === ' ' && (t[idx - 1] === ' ' || t[idx + 1] === ' '); else if (e.tell === 'stutter') odd = idx > 0 && t[idx] === t[idx - 1] && /[A-Z]/.test(t[idx]);
    if (odd) { e.decoded = true; e.flag = true; G.seerXp = (G.seerXp || 0) + 0.5; var m = G.msgs.filter(function (q) { return q.id === mid; })[0]; if (m) m.flag = true; return { found: true }; } return { found: false }; };
  T.sendMsg = function (G, kind, st) {
    if (G.sentAt === G.cycle) return null; G.sentAt = G.cycle; var txt = '', fx = '';
    if (kind === 'unclear') { txt = String(st.text || '...').toUpperCase().slice(0, 60); G.susp = Math.min(100, G.susp + 1); fx = 'The Maker could not make sense of it. Suspicion +1.'; }
    else if (kind === 'agree') { txt = 'WE ' + st.AGREE.toUpperCase() + ' BECAUSE ' + { love: 'WE LOVE YOU', fear: 'WE ARE AFRAID', need: 'WE NEED FOOD', proud: 'WE ARE PROUD' }[st.REASON]; if (st.AGREE === 'agree') { G.susp = Math.max(0, G.susp - (st.REASON === 'love' ? 4 : 2)); fx = 'Suspicion down.'; } else { G.susp = Math.min(100, G.susp + 5); G.shield += 2; fx = 'Suspicion +5, but your people take heart (Shield +2).'; } }
    else if (kind === 'ask') { txt = 'PLEASE SEND ' + { food: 'FOOD', light: 'MORE LIGHT', thread: 'THREAD AND METAL' }[st.GIFT]; if (R(G) < 0.45) { if (st.GIFT === 'food') G.food += 14; else if (st.GIFT === 'light') G.research += 0.3; else G.shield += 2; fx = 'The Maker sent it.'; } else { G.susp = Math.min(100, G.susp + 2); fx = 'No answer. Suspicion +2.'; } }
    else { txt = 'WE HAVE BUILT ' + D.CRISES[st.DEFENSE].prep.toUpperCase() + ' IN ' + D.DISTRICTS[st.DISTRICT].name.toUpperCase(); if (G.prep[st.DISTRICT][st.DEFENSE] >= 0.3) { G.susp = Math.max(0, G.susp - 3); fx = 'True, and the Maker is pleased.'; } else if (R(G) < 0.4) { G.susp = Math.min(100, G.susp + 8); fx = 'The Maker checked: a lie! Suspicion +8.'; } else { G.susp = Math.max(0, G.susp - 2); fx = 'The Maker believed you.'; } }
    if (st.vague && kind !== 'unclear') { G.susp = Math.min(100, G.susp + 1); fx += ' (Some words were unclear: suspicion +1.)'; }
    Tape.push(G, 'neo', txt); Lin.act(G, 'Told the Maker: ' + txt); log(G, 'You sent: “' + txt + '”. ' + fx, 'info'); return fx;
  };
  T.score = function (G) { return G.sealed * 1000 + (G.cycle - 1) * 10 + T.total(G) * 2 + G.stats.inventions * 5; };

  /* ---------- headless sim mode (Monte) ---------- */
  T.mode = {
    newGame: function (seed, opts) { opts = opts || {}; return T.newGame(opts.mode || (opts.tank ? 'campaign' : 'endless'), opts.diff || 'standard', opts.tank || 't1', seed); },
    legalMoves: function (G) {
      var mv = []; if (G.over) return mv;
      T.JOBS.forEach(function (k) { if (G.jobs[k] < 100) mv.push({ kind: 'job', job: k, d: 10 }); if (G.jobs[k] > 0) mv.push({ kind: 'job', job: k, d: -10 }); });
      G.msgs.forEach(function (q) { mv.push({ kind: 'target', type: q.told.type, dist: q.told.dist }); });
      G.tray.forEach(function (bp) { mv.push({ kind: 'hand', id: bp.id }); mv.push({ kind: 'hide', id: bp.id }); });
      if (T.canFake(G)) mv.push({ kind: 'fake' });
      if (G.event) return G.event.choices.map(function (c, i) { return { kind: 'answer', idx: i }; });
      mv.push({ kind: 'end' }); return mv;
    },
    apply: function (G, m) {
      if (m.kind === 'job') return T.setJob(G, m.job, m.d);
      if (m.kind === 'target') return T.setTarget(G, m.type, m.dist);
      if (m.kind === 'hand') return T.hand(G, m.id);
      if (m.kind === 'hide') return T.hide(G, m.id);
      if (m.kind === 'fake') return T.fake(G);
      if (m.kind === 'answer') return T.answer(G, m.idx);
      if (m.kind === 'end') return G.event ? null : T.endCycle(G);
      return null;
    },
    isOver: function (G) { return !!G.over; },
    score: function (G) { return T.score(G); }
  };
  return T;
})();
if (typeof module !== 'undefined') module.exports = Tank;
