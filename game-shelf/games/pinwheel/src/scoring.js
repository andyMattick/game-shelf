/* ---------------------------------------------------------------------------
 * scoring.js — pure bowling rules. No DOM, no globals besides the export.
 * Maps 1:1 to a Unity C# static class (BowlingRules). Tested in tests/.
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';

  /**
   * Score a (possibly partial) game from a flat list of rolls.
   * Returns { frames: [{rolls, score|null, display[]}], total, complete }
   * `score` is the cumulative score once it is determinable, else null.
   */
  function scoreGame(rolls) {
    const frames = [];
    let i = 0;
    for (let f = 0; f < 10; f++) {
      const fr = { rolls: [], score: null, display: [] };
      if (i >= rolls.length) { frames.push(fr); continue; }
      if (f < 9) {
        if (rolls[i] === 10) {
          fr.rolls = [10]; i += 1;
        } else {
          fr.rolls = rolls.slice(i, i + 2); i += fr.rolls.length;
        }
      } else {
        fr.rolls = rolls.slice(i, i + 3); i += fr.rolls.length;
      }
      frames.push(fr);
    }

    // cumulative scoring
    let running = 0;
    let idx = 0; // index of the first roll of the current frame
    for (let f = 0; f < 10; f++) {
      const fr = frames[f];
      if (fr.rolls.length === 0) break;
      let pts = null;
      if (f < 9) {
        if (fr.rolls[0] === 10) { // strike: need next two rolls
          if (idx + 2 < rolls.length) pts = 10 + rolls[idx + 1] + rolls[idx + 2];
          idx += 1;
        } else if (fr.rolls.length === 2) {
          if (fr.rolls[0] + fr.rolls[1] === 10) { // spare: need next roll
            if (idx + 2 < rolls.length) pts = 10 + rolls[idx + 2];
          } else pts = fr.rolls[0] + fr.rolls[1];
          idx += 2;
        } else { idx += 1; }
      } else {
        const need = (fr.rolls[0] === 10 || (fr.rolls.length > 1 && fr.rolls[0] + fr.rolls[1] === 10)) ? 3 : 2;
        if (fr.rolls.length === need) pts = fr.rolls.reduce((a, b) => a + b, 0);
      }
      if (pts === null) break;
      running += pts;
      fr.score = running;
    }

    // display marks (X, /, -, digits)
    frames.forEach((fr, f) => {
      const d = [];
      let standing = 10; // pins up before this ball
      fr.rolls.forEach((r) => {
        if (r === standing) d.push(standing === 10 ? 'X' : '/');
        else d.push(r === 0 ? '-' : String(r));
        standing -= r;
        if (standing === 0 && f === 9) standing = 10; // 10th frame re-racks
      });
      fr.display = d;
    });

    const complete = isComplete(rolls);
    const last = frames.filter(f => f.score !== null).pop();
    return { frames, total: last ? last.score : 0, complete };
  }

  /** Is the game over (all 10 frames fully rolled)? */
  function isComplete(rolls) {
    let i = 0;
    for (let f = 0; f < 9; f++) {
      if (i >= rolls.length) return false;
      if (rolls[i] === 10) i += 1;
      else { if (i + 1 >= rolls.length) return false; i += 2; }
    }
    const rest = rolls.slice(i);
    if (rest.length < 2) return false;
    if (rest[0] === 10 || rest[0] + rest[1] === 10) return rest.length === 3;
    return rest.length === 2;
  }

  /** Pins standing at the start of the next roll, given the rolls so far. */
  function pinsStanding(rolls) {
    let i = 0;
    for (let f = 0; f < 9; f++) {
      if (i >= rolls.length) return 10;
      if (rolls[i] === 10) { i += 1; continue; }
      if (i + 1 >= rolls.length) return 10 - rolls[i];
      i += 2;
    }
    const rest = rolls.slice(i);
    if (rest.length === 0) return 10;
    if (rest.length === 1) return rest[0] === 10 ? 10 : 10 - rest[0];
    if (rest.length === 2) {
      if (rest[0] === 10) return rest[1] === 10 ? 10 : 10 - rest[1];
      return 10; // spare in 10th -> fresh rack for bonus ball
    }
    return 0;
  }

  /**
   * Roll one ball. `skill` 0..1 (guest ability), `lane` has {oil (0..1), condition (0..1)}.
   * rng: function returning [0,1). Returns pins knocked (0..standing).
   */
  function rollBall(skill, standing, lane, rng) {
    const oil = lane ? lane.oil : 0.5;
    const cond = lane ? lane.condition : 1;
    // accuracy blends skill with lane quality; mean of knocked fraction
    const quality = Math.max(0, Math.min(1, 0.75 * skill + 0.15 * oil + 0.10 * cond));
    const mean = 0.15 + 0.80 * quality; // fraction of standing pins
    // triangular-ish noise
    const noise = (rng() + rng() - 1) * 0.55;
    const frac = Math.max(0, Math.min(1, mean + noise));
    let knocked = Math.round(frac * standing);
    // rare gutter for low-skill players on a fresh rack
    if (standing === 10 && rng() < (1 - skill) * 0.08) knocked = 0;
    // luck of the full strike
    if (standing === 10 && frac > 0.97) knocked = 10;
    return Math.max(0, Math.min(standing, knocked));
  }

  /** Simulate an entire game. Returns the flat rolls array. */
  function simulateGame(skill, lane, rng) {
    const rolls = [];
    while (!isComplete(rolls)) {
      const stand = pinsStanding(rolls);
      rolls.push(rollBall(skill, stand, lane, rng));
    }
    return rolls;
  }

  const api = { scoreGame, isComplete, pinsStanding, rollBall, simulateGame };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Bowling = api;
})(typeof window !== 'undefined' ? window : globalThis);
