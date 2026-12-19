/* ===== DEAD RECKONING — the engine API (UNITY.md): plain data in, plain data out =====
   A run is a seed, a few setup choices, and the list of choices made. Replaying the list rebuilds the run exactly. */
// how each ending that isn't a death should count: a real win, a bittersweet survival, or a loss in disguise
const ENDING_GRADE = {
  bad: ['e_left_behind', 'e_pier', 'e_captive', 'f_mercy', 'f_toolate', 'c_ashes', 'c_placebo', 's_chorus', 's_static', 'w_open', 'w_ghost', 't_raid', 't_famine', 't_plague', 't_herd', 't_coup', 't_fire'],
  bitter: ['e_fence', 'f_join', 'f_walkaway', 'c_changed', 'w_stolen', 't_wall', 't_iron', 'r_betrayer', 'x_walking', 'x_caravan', 'x_hermit']
};
function endingGrade(id, cat) { if (cat === 'death') return 'bad'; if (ENDING_GRADE.bad.includes(id)) return 'bad'; if (ENDING_GRADE.bitter.includes(id)) return 'bitter'; return 'good'; }
const DRAPI = {
  newGame(o) {
    o = o || {};
    rollRun(o.name || 'Survivor', o.bg || null, o.seed != null ? o.seed : null, { len: o.len || 'standard', legacy: o.legacy || null });
    S.picks = [];
    // keep the setup exactly as asked (not as rolled), so a replay takes the same path through the rng
    S.setup = { name: o.name || null, bg: o.bg || null, seed: S.seed, len: S.map.len, legacy: o.legacy || null };
    startRun();
    return S;
  },
  // the scene on screen, as data
  scene() {
    const sc = G.cur; if (!sc) return null;
    return {
      head: sc.head || '', title: sc.title || '', text: sc.text || '', hub: !!sc.hub, end: !!sc.end, id: sc.id || null, cat: sc.cat || null,
      check: sc.check || null, delta: sc.delta || [], notes: sc.notes || [],
      choices: sc.choices.map((c, i) => ({ i, t: c.t, sub: c.sub || '', grp: c.grp || '', place: c.place || null, quest: c.quest || null, who: c.who || null, cls: c.cls || '', card: c.card || null, off: disabled(c) || '' }))
    };
  },
  apply(i) {
    const sc = G.cur; if (!sc || !sc.choices[i] || disabled(sc.choices[i])) return false;
    S.picks.push(i);
    choose(i);
    return true;
  },
  isOver() { return !!(S && S.over); },
  result() {
    if (!S || !S.over) return null;
    const e = ENDINGS[S.ending] || {};
    const grade = endingGrade(S.ending, e.cat || 'death');
    return { ending: S.ending, cat: e.cat || 'death', title: e.title || '', grade, won: grade === 'good', days: S.day, alive: S.crew.filter(c => !isDog(c)).length, lost: S.fallen.length, miles: Math.round(S.miles) };
  },
  // save = setup + picks; load = replay them
  save() { return JSON.stringify({ v: 2, setup: S.setup, picks: S.picks }); },
  load(str) {
    const d = typeof str === 'string' ? JSON.parse(str) : str;
    const ui = G.ui; G.ui = Object.assign({}, ui || {}, { render() {}, save() {}, onEnd() {} });
    try {
      DRAPI.newGame({ seed: d.setup.seed, name: d.setup.name, bg: d.setup.bg, len: d.setup.len, legacy: d.setup.legacy });
      for (const i of d.picks) { if (!DRAPI.apply(i)) break; }
    } finally { G.ui = ui; }
    return S;
  },
  // what each person in the band looks like on their card
  band() {
    return [{ id: 0, you: true, name: S.name, role: (BACKGROUNDS.find(b => b.id === S.bg) || {}).n || '', hp: S.hp, hpMax: S.hpMax, mood: S.mind, sk: S.stats }]
      .concat(S.crew.map(c => ({ id: c.id, name: c.name, role: c.roleN, age: c.age, hp: Math.max(0, c.hp), hpMax: c.hpMax, mood: c.mood, loy: c.loy, sk: c.sk, traits: c.traits, mem: c.mem || [], bond: c.bond ? { k: c.bond.k, with: (S.crew.find(x => x.id === c.bond.id) || {}).name } : null, bitten: !!(c.bite && !c.bite.hidden), dog: isDog(c) })));
  },
  supplies() {
    const fN = foodNeed(), wN = waterNeed();
    return { food: S.res.food, water: S.res.water, ammo: S.res.ammo, meds: S.res.meds, scrap: S.res.scrap, fuel: S.res.fuel, foodDays: Math.floor(S.res.food / Math.max(1, fN)), waterDays: Math.floor(S.res.water / Math.max(1, wN)), load: packLoad(), cap: carryCap(), march: S.map ? S.map.march || 0 : 0, tideGap: S.map ? Math.round((S.map.leg - S.map.tide) * 10) / 10 : 9 };
  }
};
if (typeof module !== 'undefined') module.exports = DRAPI;
