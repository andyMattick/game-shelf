// Test players (used by tests/ and by api.js for the pipeline; the page does not load this file). Each sees only the scene a person would see (text, choices, odds, place cards, supplies).
const pct = c => { const m = /(\d+)%/.exec(c.sub || ''); return m ? +m[1] : null; };
const STYLES = {
  careful: { tag: ['safe', 'mid', 'rich', 'short'], quest: 0, stay: 0.35, dark: 0 },
  greedy: { tag: ['rich', 'mid', 'safe', 'short'], quest: 0.2, stay: 0.25, dark: 0.2 },
  loyal: { tag: ['safe', 'mid', 'rich', 'short'], quest: 1, kinOnly: true, stay: 0.3, dark: 0 },
  hard: { tag: ['rich', 'short', 'mid', 'safe'], quest: 0.1, stay: 0.2, dark: 1 },
  explorer: { tag: ['safe', 'mid', 'rich', 'short'], quest: 1, stay: 0.25, dark: 0.1 },
  rusher: { tag: ['short', 'safe', 'mid', 'rich'], quest: 0, stay: 0, dark: 0.3 }
};
function botPick(style, sc, sup, rand) {
  const st = STYLES[style];
  const ok = sc.choices.filter(c => !c.off);
  if (!ok.length) return null;
  if (sc.hub) {
    const places = ok.filter(c => c.grp === 'map'), quests = ok.filter(c => c.grp === 'quest'), stay = ok.filter(c => c.grp === 'stay');
    const thirsty = sup.waterDays <= 1, hungry = sup.foodDays <= 1;
    const special = ok.find(c => /^Go into/.test(c.t));
    if (special) return special;
    if (quests.length && rand() < st.quest && sup.foodDays >= 2 && sup.waterDays >= 2) { const q = st.kinOnly ? quests.find(q => /'s /.test(q.t)) || (rand() < 0.5 ? quests[0] : null) : quests[0]; if (q) return q; }
    if ((thirsty || hungry) && places.length) { const w = places.find(c => c.card && c.card.kind === 'water'); if (thirsty && w) return w; const rich = places.find(c => c.card && c.card.loot && (c.card.loot.food || 0) >= 2); if (hungry && rich) return rich; }
    if (stay.length && sup.march >= 4 && sup.tideGap > 1.5) { const r = stay.find(c => /^Rest/.test(c.t)); if (r) return r; }
    if (stay.length && rand() < st.stay) { const hurt = sup.hurt; const r = stay.find(c => /Rest/.test(c.t)); if (hurt && r) return r; const f = stay.find(c => /forage/i.test(c.t)); if ((hungry || thirsty) && f) return f; const s = stay.find(c => /Search .* again/.test(c.t)); if (s && rand() < 0.5) return s; }
    if (places.length) { for (const t of st.tag) { const p = places.filter(c => c.card && c.card.tag === t); if (p.length) return p[Math.floor(rand() * p.length)]; } return places[0]; }
    const other = ok.filter(c => !/^Build/.test(c.t));
    return (other.length ? other : ok)[Math.floor(rand() * (other.length || ok.length))];
  }
  // a scene: take the best odds; avoid dark choices unless the style takes them
  const dark = ok.filter(c => c.cls === 'dark'), light = ok.filter(c => c.cls !== 'dark');
  if (dark.length && rand() < st.dark * 0.5) return dark[0];
  const pool = light.length ? light : ok;
  const withOdds = pool.filter(c => pct(c) != null);
  if (withOdds.length && rand() < 0.8) { withOdds.sort((a, b) => pct(b) - pct(a)); return withOdds[0]; }
  // never "Pull back" / "Leave it" by habit
  const keen = pool.filter(c => !/^(Pull back|Leave it|Not today|Never mind|Keep your distance|Back)\b/.test(c.t) && !/^Build/.test(c.t));
  const from = keen.length ? keen : pool;
  return from[Math.floor(rand() * from.length)];
}
if (typeof module !== "undefined") module.exports = { STYLES, botPick };
