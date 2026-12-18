/* Lanternmoor: the campaign rules, as plain functions on the save (S). No window, document or timers.
   The game calls these when a quest ends, a realm fills its gold bar, the Watch catches you or you are knocked out,
   so the rules live in one place; api.js plays whole campaigns with them for the pipeline checks and a Unity port. */
(function (root) {
const D = () => root.NA_DATA;
const NAP = {
  chain: g => (D().STORY[g] || []),
  gangsOf: city => D().CITIES[city].gangs,
  /* a quest finished: counters and standing. Story quests: + the person who asked (10), - the clan it was against (10).
     Group jobs (g 'fac'): + the group (15), - its rivals (8 each), - the job's target (12). The changes are kept in
     S.lastShift so the page can show one short note. */
  recordQuest(S, g, def) {
    S.done++; S.doneCity[S.city] = (S.doneCity[S.city] || 0) + 1; S.lastShift = [];
    if (g === 'heist') { S.heists[D().CITIES[S.city].id] = 1; return; }
    if (g === 'side' || g === 'tutorial') return;
    if (g === 'fac') { const f = def && def.fac; if (!f) return; S.fdone = S.fdone || {}; S.fdone[f] = (S.fdone[f] || 0) + 1; S.lastShift = NAP.shift(S, f, def.target, 15, 12); return; }
    S.mis[g] = (S.mis[g] || 0) + 1;
    const d = def || NAP.chain(g)[S.mis[g] - 1] || {};
    if (d.giver) S.lastShift = NAP.shift(S, d.giver, d.target, 10, 10, true);
  },
  /* the original game's respect, now kept per group (-100 to 100) */
  respect(S, g, d) { const r = S.respect = S.respect || {}; r[g] = Math.max(-100, Math.min(100, (r[g] || 0) + d)); },
  std: (S, g) => (S.respect && S.respect[g]) || 0,
  rank(v) { const R = D().RANKS; let n = R[0][1]; for (const [lo, name] of R) if (v >= lo) n = name; return n; },
  rankIdx(v) { const R = D().RANKS; let i = 0; R.forEach(([lo], k) => { if (v >= lo) i = k; }); return i; },
  rivalsOf: g => D().RIVALS.filter(p => p.includes(g)).map(p => (p[0] === g ? p[1] : p[0])),
  /* who goes up and who goes down for a job, before you take it: [[group, +n or -n], ...] */
  effects(giver, target, up, down, noRivals) {
    const L = [[giver, up]];
    if (target && target !== giver) L.push([target, -down]);
    if (!noRivals) for (const r of NAP.rivalsOf(giver)) if (r !== target) L.push([r, -8]);
    return L;
  },
  shift(S, giver, target, up, down, noRivals) {
    const out = [];
    for (const [g, d] of NAP.effects(giver, target, up, down, noRivals)) { const a = NAP.std(S, g); NAP.respect(S, g, d); const b = NAP.std(S, g); out.push({ g, d, from: NAP.rank(a), to: NAP.rank(b) }); }
    return out;
  },
  /* a group's jobs at its post: the plain ones, plus its best job from Trusted up */
  jobsFor(S, g) { return D().FJOBS.filter(j => j.fac === g && (!j.best || NAP.std(S, g) >= 30)); },
  nextJob(S, g, ok) { const L = NAP.jobsFor(S, g).filter(j => !ok || ok(j)); if (!L.length) return null; S.fnext = S.fnext || {}; const i = (S.fnext[g] || 0) % L.length; return L[i]; },
  tookJob(S, g) { S.fnext = S.fnext || {}; S.fnext[g] = (S.fnext[g] || 0) + 1; },
  /* a job as it is offered in this realm: '@foe' becomes a clan that lives here, {foe} its name */
  resolveJob(j, city) {
    const C = D().CITIES[city], G = D().GANGS, here = C.gangs;
    const byKind = k => here.find(g => G[g].kind === k);
    let foe = null;
    if (JSON.stringify(j).includes('@foe')) {
      for (const k of j.foe || []) if (k !== j.fac && byKind(k)) { foe = byKind(k); break; }
      if (!foe) for (const k of NAP.rivalsOf(j.fac)) if (byKind(k)) { foe = byKind(k); break; }
      if (!foe) foe = here.find(g => G[g].kind !== j.fac) || here[0];
    }
    const name = foe ? G[foe].n : '';
    const txt = t => typeof t === 'string' ? t.replace(/\{foe\}/g, name) : t;
    const d = JSON.parse(JSON.stringify(j));
    d.title = txt(d.title); d.intro = txt(d.intro);
    if (d.target === '@foe') d.target = foe ? G[foe].kind : null;
    d.foeGang = foe;
    for (const st of d.steps) { st.txt = txt(st.txt); if (st.gang === '@foe') st.gang = foe; if (st.camp === '@foe') st.camp = foe; }
    return d;
  },
  /* +10% gold from every quest for each Champion clan and a Champion thieves' guild */
  goldBonus(S) { let b = 0; for (const g in D().FACTIONS) if ((g === 'thieves' || !D().FACTIONS[g].human) && NAP.std(S, g) >= 60) b += .1; return b; },
  /* the folk's prices: Hated = no service (null) */
  priceMul(S) { const v = NAP.std(S, 'folk'); return v <= -60 ? null : v <= -30 ? 1.25 : v <= -10 ? 1.1 : v >= 60 ? .7 : v >= 30 ? .8 : v >= 10 ? .9 : 1; },
  /* Dec 18, 2026 (suggestion #12, "money is too easy to earn"): the multiplier grows half as fast (+0.5 a quest, was +1) and tops out at x5 (was x10) */
  nextMult: m => Math.min(5, m + .5),
  /* Dec 18, 2026 (#10): a group's jobs pay more the more it trusts you (standing when you take the job):
     Friendly +10%, Trusted +25%, Champion +50% */
  payBonus: v => (v >= 60 ? .5 : v >= 30 ? .25 : v >= 10 ? .1 : 0),
  award(S, base, mult) { const pts = Math.round(base * mult); S.pts[S.city] += pts; return pts; },
  /* gold bar full: the realm is freed, +1 life, the next locked realm opens. Returns the realm opened (or -1), or null */
  clearRealm(S) {
    const i = S.city, C = D().CITIES[i];
    if (S.pts[i] < C.target || S.cleared.includes(i)) return null;
    S.cleared.push(i); S.lives++;
    const nx = [2, 3, 4].find(k => !S.unlocked.includes(k));
    if (nx != null) S.unlocked.push(nx);
    return nx == null ? -1 : nx;
  },
  heistNeed: 2,
  heistReady: S => !S.heists[D().CITIES[S.city].id] && (S.doneCity[S.city] || 0) >= NAP.heistNeed,
  /* caught by the Watch (Stage 2): multiplier down one and a night in the Watch House cell. No gold is taken: you
     choose how to get out (pay the fine, bribe a guard, wait, pick the lock, or the thieves spring you), and your arms
     and mount wait in the impound yard */
  caught(S) { S.mult = Math.max(1, S.mult - 1); S.jailed = (S.jailed || 0) + 1; return 0; },
  /* the ways out of the cell and what they cost: fine (always works), bribe (not if the Watch hates you), the
     thieves (free from Friendly with them) */
  jailFine: S => 400 + 100 * Math.min(6, (S.jailed || 1) - 1),
  bribe: S => (NAP.std(S, 'crown') <= -30 ? null : 200),
  thievesFree: S => NAP.std(S, 'thieves') >= 10,
  /* getting your things back from the impound yard: per mount, and for your arms */
  impoundFee: (kind) => (kind === 'arms' ? 300 : 200),
  /* knocked out: a life and the multiplier */
  knockedOut(S) { S.lives--; S.mult = 1; return S.lives >= 0; },
  /* the main quest (data.js MAIN), read from the save: an objective is done when its clan's chain has passed it, or
     when the realm's dragon is beaten. Returns every chapter with its objectives and the first one not yet done */
  objDone(S, ci, o) { return o.q === 'dragon' ? !!(S.heists && S.heists[D().CITIES[ci].id]) : ((S.mis && S.mis[o.q[0]]) || 0) > o.q[1]; },
  main(S) {
    const out = { chapters: [], done: 0, total: 0, cur: null };
    D().MAIN.chapters.forEach((ch, ci) => {
      const objs = ch.obj.map((o, k) => ({ ci, k, o, done: NAP.objDone(S, ci, o) })), n = objs.filter(x => x.done).length;
      const next = objs.find(x => !x.done) || null;
      out.chapters.push({ ci, n, of: objs.length, objs, next, open: S.unlocked.includes(ci), complete: !next });
      out.done += n; out.total += objs.length;
      if (!out.cur && next) out.cur = next;
    });
    out.complete = out.done === out.total;
    return out;
  },
  /* the main objective to do in this realm (null if its chapter is done) */
  mainHere(S) { const ch = NAP.main(S).chapters[S.city]; return ch && ch.next; },
  questsLeft(S) { const L = []; for (const g of NAP.gangsOf(S.city)) { const n = S.mis[g] || 0, ch = NAP.chain(g); if (n < ch.length) L.push({ g, n, def: ch[n] }); } return L; }
};
root.NAP = NAP;
})(typeof window !== 'undefined' ? window : globalThis);
