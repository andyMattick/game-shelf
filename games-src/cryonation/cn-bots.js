/* A stand-in player for the Midsole, for the sims, the goldens and the replay checks. It decides from what the
 * Midsole can see (CN.view and public state), never from the game's dice or from anything ANGEL withholds. Its own
 * randomness is a hash of public numbers. At most one decision per cycle, then it lets time run.
 * CN.botAction(st, seat, style): style 'passive' only ticks (the "no player input" runs). */
(function (G) {
  'use strict';
  const CN = G.CN;
  const D = () => G.CN_DATA;

  CN.botAction = function (st, seat, style) {
    const T = { type: 'tick' };
    if (!st.player || seat !== st.player || style === 'passive') return T;
    for (const k of ['doublewrit', 'sovereign']) if (CN.narrative.pending(st, k)) {
      const opts = D().narrative[k].choices.map(c => c.id).filter(id => CN.can(st, { type: 'encounter', kind: k, choice: id }).ok);
      const leave = { type: 'encounter', kind: k, choice: k === 'sovereign' ? 'leave' : 'return' };
      if (!opts.length) return CN.can(st, leave).ok ? leave : T;
      return { type: 'encounter', kind: k, choice: opts[Math.floor(roll(st, k) * opts.length)] };
    }
    const last = st.me.decisions[st.me.decisions.length - 1];
    if (last && last.t === st.t) return T;
    const V = CN.view(st, seat), me = st.civs[seat], r = roll(st, 'm');
    const can = a => CN.can(st, a).ok ? a : null;
    const tries = [];
    const live = st.me.worms.filter(w => !w.spent && w.expires >= st.t);
    for (const w of live) {
      if (w.type === 'thread') tries.push({ type: 'deploy', item: w.id, target: 'warrens' });
      if (w.type === 'barrow') tries.push({ type: 'deploy', item: w.id, target: 'warrens', mode: st.civs.warrens.schism ? 'back-reform' : 'implant', doctrine: me.doctrine });
      if (w.type === 'core') tries.push({ type: 'deploy', item: w.id, target: st.me.auth.core ? st.me.auth.core.target : 'abyss', doctrine: me.doctrine });
    }
    if (!st.pacts.length) tries.push({ type: 'pact', target: 'crown' });
    if (me.scarcity > 0.05) tries.push({ type: 'pact', target: 'warrens' }, { type: 'envoy', target: 'warrens' });
    const off = CN.liveOffer(st);
    if (off && me.stock.credit > 30 && r < 0.5) tries.push({ type: 'invest', node: off.nodes[0] });
    for (const k of st.conflicts) if (!k.end && r < 0.4) tries.push({ type: 'mediate', conflict: k.id });
    if (V.readings.warrens.est > 3.6 && st.civs.warrens.schism) tries.push({ type: 'backFaction', target: 'warrens', side: 'reform' });
    if (st.t % 9 === 3) tries.push({ type: 'survey', target: 'warrens' });
    if (V.readings.warrens.est > 2.7 && r < 0.4) tries.push({ type: 'requestAuth', worm: 'barrow', target: 'warrens' });
    if (st.me.auth.barrow && st.me.auth.barrow.until >= st.t) tries.push({ type: 'synthesize', worm: 'barrow' });
    if (V.readings.warrens.est > 3.2 && r < 0.3) tries.push({ type: 'synthesize', worm: 'thread' });
    if (st.t > 20 && r < 0.12) tries.push({ type: 'requestAuth', worm: 'core', target: 'abyss' });
    if (st.me.auth.core && st.me.auth.core.until >= st.t && st.civs[st.me.auth.core.target].revivalIn <= 3) tries.push({ type: 'synthesize', worm: 'core' });
    if (st.civs.abyss.scarcity > 0.3 && r > 0.7) tries.push({ type: 'aid', target: 'abyss' });
    if (r > 0.85) tries.push({ type: 'envoy', target: 'crown' });
    for (const a of tries) { const ok = can(a); if (ok) return ok; }
    return T;
  };
  function roll(st, salt) {
    let s = 0; for (const id of CN.ORDER) s += Math.round(st.civs[id].pop * 10);
    return CN.hash01('bot', st.t, s, st.me.decisions.length, salt);
  }
})(globalThis);
