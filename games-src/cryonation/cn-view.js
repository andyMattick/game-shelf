/* What the Midsole can see. Lifecycle position is never shown exactly: every reading is lagged and noisy by ANGEL's
 * knowledge tier of that layer (full, partial, aggregate), narrowed by the player's own surveys, blurred by any
 * Threadworm dose, and, while ANGEL's Truth Suppression Protocol masks it, shifted calm with a falsely narrow band.
 * Noise comes from a hash of (game, cycle, layer), never from the game's dice, so reading the view changes nothing. */
(function (G) {
  'use strict';
  const CN = G.CN;
  const D = () => G.CN_DATA;

  CN.reading = function (st, id) {
    const c = st.civs[id], own = id === st.player;
    const tierId = own ? 'full' : CN.knowledge(st, id), tier = D().layers.knowledgeTiers[tierId];
    let lag = own ? 0 : tier.lag, sigma = own ? 0.2 : tier.sigma;
    const surveyed = !own && st.me && (st.me.survey[id] || 0) > st.t;
    if (surveyed) { sigma *= 0.45; lag = Math.max(0, lag - 1); }
    if (c.dose && c.dose.until > st.t) sigma += D().worms.list.thread.dose.noise;
    const h = c.hist, true0 = h[Math.max(0, h.length - 1 - lag)];
    const masked = !own && st.angel && !!CN.angel.activeTsp(st, 'stage-mask', id);
    let v = true0;
    if (masked) { v = Math.min(v, 2.55); sigma *= 0.5; }
    const n = (CN.hash01(st.noise, st.t, id, 'a') + CN.hash01(st.noise, st.t, id, 'b') + CN.hash01(st.noise, st.t, id, 'c') - 1.5) * 1.15;
    // a schism is public: once a layer has split, nobody's reading puts it below Fracture
    const floor = c.stage >= 4 && !masked ? 4 : 1;
    const est = CN.clamp(CN.r2(v + n * sigma), floor, 5.95);
    const w = sigma * 1.4;
    const lo = CN.clamp(CN.r2(est - w), floor, 5.95), hi = CN.clamp(CN.r2(est + w), floor, 5.99);
    const conf = Math.round(CN.clamp(100 * (1 - sigma / 1.3), 5, 95));
    const dissentTrue = CN.clamp(c.strain / Math.max(1, CN.threshold(st, c)), 0, 1.2);
    const dissent = CN.clamp(Math.round(100 * (masked ? dissentTrue * 0.4 : dissentTrue) + n * 30 * sigma), 0, 100);
    return { civ: id, est, lo, hi, stageLo: Math.floor(lo), stageHi: Math.floor(hi), conf, tier: tierId, tierLabel: tier.label, lagCycles: lag, surveyed, dosed: !!(c.dose && c.dose.until > st.t), dissent };
  };

  CN.view = function (st, seat) {
    const out = { t: st.t, cycles: st.cycles, readings: {} };
    for (const id of CN.ORDER) out.readings[id] = CN.reading(st, id);
    return out;
  };
})(globalThis);
