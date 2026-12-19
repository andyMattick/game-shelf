/* ===== DEAD RECKONING — engine core ===== */

let S = null; // the run state (always JSON-serialisable)
const G = { cur: null, queue: [], ui: null, prefix: '', pendingCheck: null };
const EVENTS = [];   // {id,k,w,reg?,when?,rep?,heat?,run}
const GOALS = {};    // {n,w,setup,pitch,hud,clue,finale}
const ENDINGS = {};  // id -> {id,cat,title,text}
const SETTLE = {};   // {start,hub,dawn,...}   (settle.js)
const CREWEV = [];   // companion events {id,w,when(c),run(c)}

/* ---------- rng & small utils ---------- */
function rnd() {
  if (!S) return Math.random();
  let t = (S.rng = (S.rng + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
const chance = p => rnd() < p;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function wpick(items, wf) {
  wf = wf || (x => x.w || 1);
  let tot = 0; const ws = items.map(x => { const w = Math.max(0, wf(x)); tot += w; return w; });
  if (tot <= 0) return items[0];
  let r = rnd() * tot;
  for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
}
const plural = (n, a, b) => n === 1 ? a : (b || a + 's');
const listNames = arr => arr.length === 0 ? 'no one' : arr.length === 1 ? arr[0] : arr.length === 2 ? arr[0] + ' and ' + arr[1] : arr.slice(0, -1).join(', ') + ', and ' + arr[arr.length - 1];

// a run draws place words from a shuffled bag, so a name comes back only after all the others are used
function freshA() {
  if (!S) return freshA();
  if (!S._names || !S._names.length) { const b = PL_A.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } S._names = b; }
  return S._names.pop();
}
function placeName(kind) {
  const a = freshA();
  const b = pick(PL_B[kind] || PL_B.town);
  return kind === 'fort' ? `${b} ${a}` : `${a} ${b}`;
}

/* ---------- scene flow ---------- */
function show(sc) {
  if (!S || (S.over && !sc.end)) return;
  sc.text = (G.prefix || '') + (sc.text || '');
  G.prefix = '';
  sc.delta = S.delta; S.delta = [];
  sc.notes = S.notes; S.notes = [];
  if (G.pendingCheck) { sc.check = G.pendingCheck; G.pendingCheck = null; }
  sc.choices = sc.choices || [];
  G.cur = sc;
  S.log.push({ t: sc.text, h: sc.head || '', title: sc.title || '' });
  if (S.log.length > 40) S.log.shift();
  if (G.ui) G.ui.render(sc);
}
function disabled(c) {
  if (c.cost) for (const k in c.cost) if ((S.res[k] || 0) < c.cost[k]) return 'Need ' + c.cost[k] + ' ' + RN[k].toLowerCase();
  if (c.dis) { const r = c.dis(); if (r) return r; }
  return '';
}
function choose(i) {
  const sc = G.cur; if (!sc || !S) return;
  if (S.over && !sc.end) return;
  const c = sc.choices[i]; if (!c || disabled(c)) return;
  S.delta = []; S.notes = [];
  G.cur = null;
  if (c.cost) for (const k in c.cost) addRes(k, -c.cost[k]);
  if (c.chk) {
    const r = check(c.chk[0], c.chk[1], c.o || {});
    G.pendingCheck = r;
    (r.ok ? c.ok : c.no)(r);
  } else if (c.do) c.do();
  if (!G.cur && !S.over) next();
}
function next() {
  let guard = 0;
  while (S && !S.over && guard++ < 60) {
    const f = G.queue.shift();
    G.cur = null;
    if (!f) { hub(); return; }
    f();
    if (G.cur || S.over) return;
  }
}
const push = f => { G.queue.unshift(f); };    // run before the rest
const later = f => { G.queue.push(f); };      // run after the rest
function say(text, then, fxo, head) {
  if (fxo) fx(fxo);
  show({ text, head, choices: [{ t: 'Continue', do: then || next }] });
}
function scene(text, choices, head) { show({ text, choices, head }); }
function note(t) { S.notes.push(t); }

/* ---------- resource / meter changes ---------- */
function addRes(k, n) {
  const before = S.res[k] || 0;
  S.res[k] = clamp(before + n, 0, 99);
  const d = S.res[k] - before;
  if (d) S.delta.push({ k, v: d });
  return d;
}
function heal(n) {
  const before = S.hp; S.hp = clamp(S.hp + n, 0, S.hpMax);
  if (S.hp - before) S.delta.push({ k: 'hp', v: S.hp - before });
}
function hurt(n, cause) {
  n = Math.max(0, Math.round(n));
  if (!n) return false;
  S.hp -= n; S.cause = cause || S.cause || 'bleed';
  S.delta.push({ k: 'hp', v: -n });
  if (n >= 12 && !S.fever && chance(0.18)) { S.fever = 3; note('The wound feels hot. Fever may be setting in.'); }
  if (S.hp <= 0) { die(S.cause); return true; }
  return false;
}
function mind(n) {
  const before = S.mind; S.mind = clamp(S.mind + n, 0, 100);
  if (S.mind - before) S.delta.push({ k: 'mind', v: S.mind - before });
}
function heatUp(n) {
  const before = S.heat; S.heat = clamp(S.heat + n, 0, 100);
  if (S.heat - before) S.delta.push({ k: 'heat', v: S.heat - before });
}
function fx(o, cause) {
  for (const k in o) {
    const v = o[k];
    if (RES.includes(k)) addRes(k, v);
    else if (k === 'hp') { if (v >= 0) heal(v); else hurt(-v, cause); }
    else if (k === 'mind') mind(v);
    else if (k === 'heat') heatUp(v);
    else if (k === 'xp') xpUp(v);
  }
}
function xpUp(stat) { S.xp[stat] = (S.xp[stat] || 0) + 2; levelCheck(stat); }
function levelCheck(stat) {
  if (S.xp[stat] >= 8 + S.stats[stat] * 2 && S.stats[stat] < 7) {
    S.xp[stat] = 0; S.stats[stat]++; note('▲ Your ' + SN[stat] + ' improves to ' + S.stats[stat] + '.');
  }
}

/* ---------- gear / perks ---------- */
const has = g => !!S.gear[g];
function giveGear(g) {
  if (S.gear[g]) return false;
  S.gear[g] = true; note('Gained: ' + GEAR[g].n + '.');
  return true;
}
function bestMelee() { let b = null, v = -1; for (const g in S.gear) { const d = GEAR[g]; if (d && d.kind === 'melee' && (d.brawn || 0) > v) { v = d.brawn || 0; b = g; } } return b; }
function bestGun() { let b = null, v = -1; for (const g in S.gear) { const d = GEAR[g]; if (d && d.kind === 'gun' && d.gun > v) { v = d.gun; b = g; } } return b; }
const perk = p => S.perk === p || S.crew.some(c => c.perk === p && c.hp > 15);
function ableCrew() { return S.crew.filter(c => c.age !== 'child' && c.age !== 'dog' && c.hp > 20); }
function crewBonus(stat) {
  const vals = ableCrew().map(c => c.sk[stat] || 0).sort((a, b) => b - a);
  return Math.min(2, (vals[0] || 0) + (vals[1] ? Math.min(1, vals[1]) : 0) * 0);
}
function mindPenalty() { return S.mind < 20 ? -2 : S.mind < 40 ? -1 : 0; }

/* ---------- skill checks ---------- */
function bonusFor(stat, o) {
  let b = S.stats[stat] + crewBonus(stat) + mindPenalty() + (S.hp < 30 ? -1 : 0) + (o.bonus || 0) + ((S.tmp && S.tmp[stat]) || 0);
  if (o.melee) { const m = bestMelee(); if (m) b += GEAR[m].brawn || 0; }
  if (o.gun) { const g = bestGun(); if (g) b += GEAR[g].gun; }
  if (stat === 'stealth' && has('flash') && S.weather === 'fog') b += 0;
  return b;
}
function odds(stat, dc, o) {
  const b = bonusFor(stat, o || {});
  return clamp(Math.round((11 - (dc - b)) * 10), 5, 95);
}
function check(stat, dc, o) {
  o = o || {};
  const b = bonusFor(stat, o);
  const roll = ri(1, 10);
  const total = roll + b;
  const ok = total >= dc;
  if (ok && dc >= 7) { S.xp[stat] = (S.xp[stat] || 0) + 1; levelCheck(stat); }
  return { ok, roll, total, dc, stat, margin: total - dc, line: `${SN[stat]} ${roll}+${b} = ${total} vs ${dc}` };
}

/* ---------- crew ---------- */
let _uid = 1;
function makeCrew(o) {
  o = o || {};
  const id = S.nextId++;
  if (o.dog) {
    return { id, name: pick(DOGS), nick: '', age: 'dog', role: 'dog', roleN: 'dog', perk: 'nose', sk: { stealth: 1 }, traits: [pick(['loyal', 'brave', 'quiet', 'wry'])], hp: 60, hpMax: 60, loy: 95, mood: 70, secret: null, bite: null, joined: S.day, tags: {} };
  }
  const age = o.age || wpick([['adult', 8], ['teen', 1.4], ['elder', 1.2], ['child', 1.1]], x => x[1])[0];
  let role;
  if (age === 'child') role = { id: 'kid', n: 'kid', perk: '', sk: { stealth: 1 } };
  else if (age === 'teen') role = { id: 'teen', n: 'teenager', perk: '', sk: { stealth: 1, nerve: 1 } };
  else role = o.role ? ROLES.find(r => r.id === o.role) : wpick(ROLES, r => r.w);
  const first = o.name || pick(FIRST);
  const name = first;
  const tk = Object.keys(TRAITS);
  const t1 = pick(tk); let t2 = pick(tk); while (t2 === t1) t2 = pick(tk);
  const sk = Object.assign({}, role.sk);
  if (chance(0.3) && age !== 'child') { const s = pick(STATS); sk[s] = (sk[s] || 0) + 1; }
  const hpMax = age === 'child' ? 60 : age === 'elder' ? 75 : age === 'teen' ? 90 : 100;
  let secret = null;
  if (age !== 'child' && chance(o.noSecret ? 0 : 0.42)) {
    const k = wpick(Object.keys(SECRETS), k => SECRETS[k].w);
    secret = { k, known: false };
    if (k === 'kin') secret.who = pick(FAMILY_REL);
    if (k === 'bitten') secret.after = ri(2, 6);
  }
  return {
    id, name, last: chance(0.5) ? pick(LAST) : '', nick: '', age, role: role.id, roleN: role.n, perk: role.perk || '', sk,
    traits: [t1, t2], hp: hpMax, hpMax, loy: o.loy != null ? o.loy : ri(35, 60), mood: ri(50, 75), secret, bite: null, joined: S.day, tags: {}
  };
}
function addCrew(c, why) {
  if (S.crew.length >= 8) return false;
  S.crew.push(c); S.n.met++;
  if (c.secret && c.secret.k === 'immune') c.immune = true;
  note(c.name + ' joins you.' + (why ? ' ' + why : ''));
  return true;
}
function crewRand(f) { const l = f ? S.crew.filter(f) : S.crew; return l.length ? pick(l) : null; }
const isDog = c => c.age === 'dog';
const cname = c => c.name;
const moodC = (c, n) => { c.mood = clamp(c.mood + n, 0, 100); };
const loyC = (c, n) => { c.loy = clamp(c.loy + n, 0, 100); };
function moodAll(n) { S.crew.forEach(c => moodC(c, n)); }
function loyAll(n) { S.crew.forEach(c => loyC(c, n)); }
function healC(c, n) { c.hp = clamp(c.hp + n, 0, c.hpMax); }
const CAUSE_PHRASE = {
  stairs: 'was pulled down in the dark', alley: 'was cornered', runner: 'was run down', bloater: 'did not make it out of the gas',
  scream: 'was lost in the chaos the screamer started', brute: 'was crushed', horde: 'was taken by the horde', door: 'was at the door when it gave',
  watch: 'was on watch when it came', turn: 'turned', putdown: 'was put down', raiders: 'was shot by raiders', ambush: 'was killed in the ambush',
  starve: 'did not survive the hunger', thirst: 'did not survive the thirst', sepsis: 'died of fever', fall: 'fell', fire: 'was caught by the fire',
  crash: 'died in the crash', drown: 'drowned', gas: 'did not wake up', poison: 'died of the poison', bleed: 'bled out', cold: 'froze', heat: 'collapsed in the heat',
  sacrifice: 'gave their life so the rest could leave', betray: 'was killed in the betrayal', cult: 'was taken by the cult', boobytrap: 'triggered a trap', exile: 'was cast out'
};
function killC(c, cause, silent) {
  if (!S.crew.includes(c)) return;
  S.crew = S.crew.filter(x => x !== c);
  S.fallen.push({ name: c.name, id: c.id, day: S.day, cause, roleN: c.roleN, age: c.age, perk: c.perk });
  S.n.lost++;
  S.crew.forEach(o => moodC(o, isDog(c) ? -8 : -10));
  mind(isDog(c) ? -8 : -6);
  if (!silent) note(c.name + ' is dead.');
  if (c.perk === 'medic') S.flags.lostMedic = true;
}
function hurtC(c, n, cause) {
  n = Math.round(n); c.hp -= n;
  if (c.hp <= 0) { killC(c, cause); return true; }
  if (n >= 12 && !c.fever && chance(0.15)) c.fever = 3;
  return false;
}
function biteC(c, hidden) { if (!c.bite && !c.immune) c.bite = { left: ri(2, 4), hidden: !!hidden }; else if (c.immune && !c.bite) c.bite = { left: ri(2, 4), hidden: !!hidden, immune: true }; }
function pickVictim() {
  const w = [{ v: 'me', w: 3 }].concat(S.crew.map(c => ({ v: c, w: c.age === 'child' ? 0.7 : 1 })));
  return wpick(w).v;
}
function woundVictim(v, dmg, cause, biteP) {
  if (v === 'me') {
    if (biteP && chance(biteP)) { bitePlayer(); }
    hurt(dmg, cause);
    return 'me';
  }
  if (biteP && chance(biteP)) biteC(v, false);
  hurtC(v, dmg, cause);
  return v;
}

/* ---------- region & route ---------- */
function genRegions(n, start, end) {
  const seq = [start];
  for (let i = 1; i < n; i++) seq.push(pick(REGION_NEXT[seq[i - 1]]));
  if (end) { seq[n - 1] = end; if (n > 2 && REGION_NEXT[end].includes(seq[n - 3])) seq[n - 2] = end; }
  return seq;
}
function regionAt(p) {
  const idx = Math.floor(p / 14);
  while (idx >= S.regionSeq.length) S.regionSeq.push(pick(REGION_NEXT[S.regionSeq[S.regionSeq.length - 1]]));
  return S.regionSeq[idx];
}
const REG = () => REGIONS[S.region];

/* ---------- ending machinery ---------- */
function fmt(s) {
  const c1 = S.crew[0], c2 = S.crew[1];
  const dog = S.crew.find(isDog);
  const last = S.fallen[S.fallen.length - 1];
  const map = {
    name: S.name, day: S.day, c1: c1 ? c1.name : 'no one', c2: c2 ? c2.name : 'no one', crew: S.crew.length,
    lost: S.fallen.length, lastlost: last ? last.name : 'someone', place: (S.goal && S.goal.place) || (S.base && S.base.name) || 'the road',
    target: (S.goal && S.goal.target) || 'them', rel: (S.goal && S.goal.rel) || 'family', dog: dog ? dog.name : 'the dog',
    base: (S.base && S.base.name) || 'the settlement', region: S.region ? REGIONS[S.region].n : 'the road', miles: Math.round(S.miles)
  };
  return String(s).replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
}
function defEnd(id, cat, title, text) { ENDINGS[id] = { id, cat, title, text }; }
function runSummary() {
  return { days: S.day, miles: Math.round(S.miles), met: S.n.met, lost: S.n.lost, kills: S.n.kills, crew: S.crew.length, hope: GOALS[S.goal.id] ? GOALS[S.goal.id].n : 'None' };
}
function endRun(id) {
  if (!S || S.over) return;
  const e = ENDINGS[id] || ENDINGS.d_bleed || { id: 'd_bleed', cat: 'death', title: 'The Road Takes You', text: 'The road took {name}, as it takes everyone.' };
  S.over = true; S.ending = e.id; G.queue = []; G.cur = null;
  const text = typeof e.text === 'function' ? e.text(S) : e.text;
  if (G.ui && G.ui.onEnd) G.ui.onEnd(e);
  show({ end: true, head: e.cat, title: e.title, text: fmt(text), id: e.id, cat: e.cat, summary: runSummary(), choices: [] });
}
function die(cause) {
  if (!S || S.over) return;
  const id = 'd_' + cause;
  endRun(ENDINGS[id] ? id : 'd_bleed');
}

/* ---------- save / load ---------- */
function serialize() { return JSON.stringify(S); }
function restore(str) {
  S = JSON.parse(str);
  S.delta = []; S.notes = [];
  G.queue = []; G.cur = null; G.prefix = ''; G.pendingCheck = null;
  return S;
}

;
'use strict';
