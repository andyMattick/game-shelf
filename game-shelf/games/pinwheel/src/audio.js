/* ---------------------------------------------------------------------------
 * audio.js — procedural Web Audio: sound effects + generative music. No audio files, no network.
 *
 * Layers (so the Unity port can swap the back end and keep the logic):
 *   1. PURE LOGIC (node-testable, no Web Audio): seeded RNG, genSong (the generative score), moodFor +
 *      MoodGovernor (game state -> music mood), spatial (world x/y -> pan + volume), VoiceLimiter
 *      (polyphony + cooldowns), Scheduler (lookahead step scheduler), normSettings.
 *   2. ENGINE: createEngine(ctx) builds the node graph on any AudioContext/OfflineAudioContext and
 *      synthesizes every effect and instrument. Used by the game and by the offline render checks.
 *   3. FACADE: GameAudio.{sfx, tick, configure, unlock, cue} — lazy, autoplay-safe, a no-op when
 *      AudioContext is missing (headless tests, old browsers).
 * The sfx(name, opts) call signature is the one game.js always used; opts may carry world x/y (tiles).
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';

  // ============================================================== 1. PURE LOGIC
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const fin = (v, d) => (Number.isFinite(v) ? v : d);
  function mulberry32(a) {
    a = a >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = (...xs) => { let h = 2166136261 >>> 0; for (const x of xs) { const s = String(x); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= 0x9e37; h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // ---------- settings
  const DEFAULTS = { volume: 70, musicVolume: 60, sfxVolume: 85, muted: false };
  function normSettings(s) {
    s = s || {};
    const num = (v, d) => clamp(Math.round(fin(+v, d)), 0, 100);
    return { volume: num(s.volume === undefined ? DEFAULTS.volume : s.volume, DEFAULTS.volume), musicVolume: num(s.musicVolume === undefined ? DEFAULTS.musicVolume : s.musicVolume, DEFAULTS.musicVolume), sfxVolume: num(s.sfxVolume === undefined ? DEFAULTS.sfxVolume : s.sfxVolume, DEFAULTS.sfxVolume), muted: !!s.muted };
  }
  // slider 0-100 -> linear gain (squared = roughly perceptual)
  const sliderGain = (v) => { const x = clamp(v / 100, 0, 1); return x * x; };
  function busGains(s) { s = normSettings(s); const m = s.muted ? 0 : sliderGain(s.volume); return { master: m, music: sliderGain(s.musicVolume), sfx: sliderGain(s.sfxVolume) }; }

  // ---------- state -> mood
  const MOOD_IDS = ['title', 'day', 'rush', 'evening', 'tournament', 'disco', 'calm', 'party'];
  const EVENING_AT = 0.66, RUSH_ON = 18, RUSH_OFF = 12;
  // st: { mode:'title'|'play', cue:null|'calm', dayFrac, day, guests, tourney, disco, rush(prev) }
  function rawMood(st, rushFlag) {
    if (st.mode !== 'play') return 'title';
    if (st.cue === 'calm') return 'calm';
    if (st.disco) return 'disco';
    if (st.party) return 'party'; // a birthday party on the lanes (Dec 7 2026)
    if (st.tourney) return 'tournament';
    if (rushFlag) return 'rush';
    if (st.dayFrac >= EVENING_AT) return 'evening';
    return 'day';
  }
  const seasonIndex = (day) => Math.floor((((Math.max(1, day | 0) - 1) % 28) + 28) % 28 / 7);
  const moodFor = (st) => rawMood(st, (st.guests | 0) >= RUSH_ON);
  const IMMEDIATE = { title: 1, calm: 1, disco: 1, tournament: 1, party: 1 };
  class MoodGovernor {
    constructor(minDwell) { this.minDwell = minDwell === undefined ? 20 : minDwell; this.mood = null; this.since = -1e9; this.rush = false; }
    update(st, now) {
      const g = st.guests | 0; this.rush = this.rush ? g >= RUSH_OFF : g >= RUSH_ON;
      const want = rawMood(st, this.rush);
      if (this.mood === null) { this.mood = want; this.since = now; return this.mood; }
      if (want !== this.mood && (IMMEDIATE[want] || IMMEDIATE[this.mood] || now - this.since >= this.minDwell)) { this.mood = want; this.since = now; }
      return this.mood;
    }
  }

  // ---------- spatial: world tile x/y -> pan and gain relative to the camera
  // listener: { x, y, hw, hh } camera centre and half-extent in tiles.
  function spatial(x, y, L) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !L) return { pan: 0, vol: 1 };
    const hw = Math.max(4, fin(L.hw, 24)), hh = Math.max(3, fin(L.hh, 16));
    const dx = (x - fin(L.x, 24)) / hw, dy = (y - fin(L.y, 16)) / hh;
    const pan = clamp(Math.tanh(dx * 1.1) * 0.85, -0.85, 0.85);
    const d = Math.hypot(dx, dy * 0.8);
    const vol = clamp(1 / (1 + 0.9 * Math.max(0, d - 0.55) * Math.max(0, d - 0.55) * 2.2), 0.1, 1);
    return { pan, vol };
  }

  // ---------- polyphony: per-name caps, global cap, cooldowns, priority bypass
  const SFX_LIMITS = { ui: [3, 0.02], hover: [2, 0.05], cash: [3, 0.07], coin: [3, 0.1], roll: [4, 0.2], pins: [4, 0.15], gutter: [2, 0.3], ballreturn: [2, 0.4], break: [2, 0.4], bad: [2, 0.15], alert: [2, 0.4], chaos: [2, 0.5], build: [3, 0.06], sell: [2, 0.1], ticket: [2, 0.5], register: [2, 0.15], prize: [2, 0.4] };
  const SFX_PRIO = { strike: 3, spare: 2, star: 3, phone: 2, daychime: 2, sad: 2, cheer: 2, tourney: 3 };
  class VoiceLimiter {
    constructor(globalMax) { this.max = globalMax || 28; this.v = []; this.last = {}; }
    tryPlay(name, now, dur) {
      this.v = this.v.filter(e => e.end > now);
      const lim = SFX_LIMITS[name] || (name.indexOf('use:') === 0 ? [2, 0.15] : [3, 0.05]), prio = SFX_PRIO[name] || 0;
      if (prio < 2) {
        if (this.v.length >= this.max) return false;
        if (this.v.filter(e => e.name === name).length >= lim[0]) return false;
        if (now - (this.last[name] === undefined ? -1e9 : this.last[name]) < lim[1]) return false;
      }
      this.v.push({ name, end: now + Math.max(0.05, dur || 0.3) }); this.last[name] = now; return true;
    }
    active(now) { return this.v.filter(e => e.end > now).length; }
  }

  // ---------- lookahead scheduler over a 16th-note grid
  class Scheduler {
    constructor(lookahead) { this.lookahead = lookahead || 0.6; this.next = null; this.step = 0; }
    reset() { this.next = null; this.step = 0; }
    // stepDur: () => seconds of the *next* step; onStep(globalStep, time). Returns steps scheduled.
    run(now, stepDur, onStep) {
      if (this.next === null || this.next < now - 0.5) this.next = now + 0.06; // first start or resync after a stall
      let n = 0;
      while (this.next < now + this.lookahead && n < 64) { const sd = stepDur(); onStep(this.step, this.next); this.next += sd; this.step++; n++; }
      return n;
    }
  }

  // ---------- generative score
  const MODES = { maj: [0, 2, 4, 5, 7, 9, 11], pent: [0, 2, 4, 7, 9], minpent: [0, 3, 5, 7, 10], dor: [0, 2, 3, 5, 7, 9, 10], mix: [0, 2, 4, 5, 7, 9, 10], lyd: [0, 2, 4, 6, 7, 9, 11], min: [0, 2, 3, 5, 7, 8, 10] };
  const CH = { maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], dom7: [0, 4, 7, 10], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], six: [0, 4, 7, 9], m6: [0, 3, 7, 9], maj: [0, 4, 7], min: [0, 3, 7], sus: [0, 5, 7, 10], dom9: [0, 4, 7, 10, 14] };
  // each progression = 4 one-bar chords [semitones above key, quality]
  const P = {
    lounge: [[[0, 'maj7'], [9, 'm7'], [2, 'm7'], [7, 'dom7']], [[0, 'six'], [5, 'maj7'], [2, 'm7'], [7, 'dom7']], [[0, 'maj7'], [4, 'm7'], [9, 'm7'], [2, 'dom7']]],
    surf: [[[9, 'm7'], [5, 'maj7'], [7, 'dom7'], [4, 'dom7']], [[9, 'm7'], [2, 'm7'], [7, 'dom7'], [0, 'maj7']], [[0, 'six'], [9, 'm7'], [5, 'maj7'], [7, 'dom7']]],
    drive: [[[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj']], [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']], [[9, 'min'], [5, 'maj'], [0, 'maj'], [7, 'maj']]],
    night: [[[2, 'm9'], [7, 'dom9'], [0, 'maj9'], [9, 'm7']], [[9, 'm9'], [2, 'm9'], [7, 'dom9'], [0, 'maj9']], [[0, 'maj9'], [5, 'maj7'], [4, 'm7'], [9, 'dom7']]],
    fanfare: [[[0, 'maj'], [5, 'maj'], [7, 'maj'], [0, 'maj']], [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'dom7']], [[0, 'maj'], [7, 'maj'], [5, 'maj'], [0, 'maj']]],
    funk: [[[9, 'm7'], [2, 'dom9'], [7, 'maj7'], [0, 'maj7']], [[9, 'm9'], [9, 'm9'], [5, 'maj7'], [4, 'dom7']], [[2, 'm7'], [7, 'dom9'], [0, 'maj7'], [9, 'm7']]],
    calm: [[[0, 'maj9'], [5, 'maj7'], [9, 'm7'], [2, 'm7']], [[0, 'maj7'], [4, 'm7'], [5, 'maj9'], [7, 'sus']], [[5, 'maj9'], [0, 'maj9'], [2, 'm7'], [7, 'sus']]],
  };
  // drum patterns: 16-char strings. x = hit, o = soft/ghost, . = rest
  const D = {
    soft: { kick: 'x.......o.......', rim: '....o.......o...', shk: 'x.x.x.x.x.x.x.x.' },
    bounce: { kick: 'x.....o.x.......', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.o.' },
    drive: { kick: 'x..ox...x..ox...', snare: '....x.......x..o', hat: 'xoxoxoxoxoxoxoxo', shk: 'xxxxxxxxxxxxxxxx', cow: 'x.....x...x.....' },
    brush: { kick: 'x.......o.......', snare: '....o.......o...', brush: 'x.x.x.x.x.x.x.x.' },
    march: { kick: 'x.......x.......', snare: 'x.xxx.x.x.xxx.xx', cym: 'x...............' },
    disco: { kick: 'x...x...x...x...', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', ohat: '..x...x...x...x.' },
    calm: { shk: 'o...o...o...o...' },
  };
  const MOOD_DEF = {
    title:      { bpm: 100, swing: 0.22, key: 0, prog: P.lounge, mode: 'pent', bass: 'walk', bassI: 'upright', comp: 'title', chordI: 'ep', lead: 'marimba', dens: 0.62, drums: D.soft, range: [67, 88], skip: 0.0 },
    day:        { bpm: 112, swing: 0.2, key: 5, prog: P.surf, mode: 'minpent', bass: 'bounce', bassI: 'upright', comp: 'offbeat', chordI: 'ep', lead: 'surf', dens: 0.5, drums: D.bounce, range: [64, 86], skip: 0.25, alt: { prog: P.lounge, mode: 'pent', lead: 'vibes' } },
    rush:       { bpm: 130, swing: 0.1, key: 7, prog: P.drive, mode: 'pent', bass: 'drive8', bassI: 'synth', comp: 'offbeat', chordI: 'organ', lead: 'synth', dens: 0.62, drums: D.drive, range: [67, 91], skip: 0.1 },
    evening:    { bpm: 84, swing: 0.3, key: 2, prog: P.night, mode: 'dor', bass: 'half', bassI: 'upright', comp: 'half', chordI: 'pad', lead: 'vibes', dens: 0.34, drums: D.brush, range: [62, 82], skip: 0.35 },
    tournament: { bpm: 118, swing: 0.0, key: 0, prog: P.fanfare, mode: 'maj', bass: 'march', bassI: 'tuba', comp: 'stab', chordI: 'brass', lead: 'brass', dens: 0.5, drums: D.march, range: [64, 86], skip: 0.15 },
    party:      { bpm: 126, swing: 0.08, key: 7, prog: P.fanfare, mode: 'maj', bass: 'bounce', bassI: 'synth', comp: 'offbeat', chordI: 'organ', lead: 'marimba', dens: 0.6, drums: D.bounce, range: [67, 91], skip: 0.1 },
    disco:      { bpm: 118, swing: 0.06, key: 9, prog: P.funk, mode: 'dor', bass: 'octave16', bassI: 'synth', comp: 'funk16', chordI: 'ep', lead: 'synth', dens: 0.5, drums: D.disco, range: [66, 90], skip: 0.2 },
    calm:       { bpm: 70, swing: 0.15, key: 5, prog: P.calm, mode: 'pent', bass: 'long', bassI: 'sine', comp: 'sustain', chordI: 'pad', lead: 'kalimba', dens: 0.26, drums: D.calm, range: [70, 90], skip: 0.3 },
  };
  // season flavour: key shift, tempo scale, optional lead mode override, sparkle bells
  const SEASON_DEF = [
    { name: 'spring', shift: 0, tempo: 1.0, sparkle: 0.0 },
    { name: 'summer', shift: 5, tempo: 1.04, sparkle: 0.0, surf: true },
    { name: 'fall',   shift: 2, tempo: 0.97, sparkle: 0.0, dark: true },
    { name: 'winter', shift: 7, tempo: 0.94, sparkle: 0.5 },
  ];
  // melody rhythm templates: [step, lenSteps] onsets inside one bar
  const RHY = {
    A: [[[0, 3], [3, 1], [6, 2], [8, 4], [12, 2]], [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 3]], [[2, 2], [4, 2], [6, 2], [8, 6]]],
    B: [[[0, 6], [6, 2], [8, 4], [12, 4]], [[0, 4], [4, 2], [6, 2], [8, 8]], [[0, 2], [4, 4], [10, 2], [12, 4]]],
    S: [[[0, 8], [8, 6]], [[4, 6], [10, 6]], [[0, 12]]],
    F: [[[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2]], [[0, 1], [1, 1], [2, 2], [4, 2], [6, 2], [8, 1], [9, 1], [10, 2], [12, 4]]],
  };

  function chordMidis(root, q, lo, hi) { // chord tones folded into [lo,hi], sorted, no doubled pitch class
    const out = []; for (const iv of CH[q]) { let m = root + iv; while (m < lo) m += 12; while (m > hi) m -= 12; if (m >= lo && m <= hi && out.indexOf(m) < 0) out.push(m); }
    return out.sort((a, b) => a - b);
  }

  function bassBar(def, ch, nextRoot, rng) {
    const r = ch.root, f = r + 7, o = r + 12, ev = [], add = (s, m, len, v) => ev.push({ s, m, len, v: v === undefined ? 1 : v });
    const approach = nextRoot + (rng() < 0.5 ? -1 : 1) + (nextRoot < r - 6 ? 12 : 0);
    switch (def.bass) {
      case 'walk': add(0, r, 4); add(4, r + (rng() < 0.5 ? 4 : 7), 3, 0.8); add(8, f, 4, 0.9); add(12, approach < r - 7 ? approach + 12 : approach, 3, 0.7); break;
      case 'bounce': add(0, r, 5); add(6, o, 2, 0.7); add(8, f, 4, 0.9); if (rng() < 0.7) add(12, r + 4, 2, 0.6); add(14, approach, 2, 0.7); break;
      case 'drive8': { const pat = [0, 0, 12, 0, 0, 12, 7, 0]; pat.forEach((iv, i) => add(i * 2, r + iv, 2, i % 4 === 0 ? 1 : 0.8)); break; }
      case 'half': add(0, r, 7, 0.9); add(8, rng() < 0.6 ? f : r + 3 + (ch.q === 'maj9' || ch.q === 'maj7' ? 1 : 0), 6, 0.7); break;
      case 'march': add(0, r, 3); add(4, f, 3, 0.8); add(8, r, 3, 0.9); add(12, f, 3, 0.8); break;
      case 'octave16': for (let i = 0; i < 8; i++) add(i * 2, r + (i % 2 ? 12 : 0), 1, i % 2 ? 0.7 : 1); if (rng() < 0.5) add(15, r + 10, 1, 0.5); break;
      default: add(0, r, 16, 0.8); break; // 'long'
    }
    return ev;
  }
  function compBar(def, ch, rng) {
    const ev = [], tones = chordMidis(ch.root, ch.q, 57, 76), add = (s, len, v) => ev.push({ s, m: tones, len, v });
    switch (def.comp) {
      case 'title': add(0, 6, 0.8); add(6, 2, 0.6); add(8, 6, 0.7); if (rng() < 0.5) add(14, 2, 0.5); break;
      case 'offbeat': add(2, 2, 0.8); add(6, 2, 0.7); add(10, 2, 0.8); add(14, 2, 0.65); break;
      case 'half': add(0, 8, 0.8); add(8, 8, 0.65); break;
      case 'stab': add(0, 4, 1); add(6, 2, 0.7); add(8, 4, 0.9); add(12, 2, 0.7); add(14, 2, 0.7); break;
      case 'funk16': [2, 3, 6, 10, 11, 14].forEach(s => add(s, 1, s % 4 === 2 ? 0.8 : 0.6)); break;
      default: add(0, 16, 0.8); break; // sustain
    }
    return ev;
  }
  function drumBar(def, barIx, isLast, rng) {
    const ev = [];
    for (const k of Object.keys(def.drums)) { const pat = def.drums[k]; for (let s = 0; s < 16; s++) { const c = pat[s]; if (c === 'x') ev.push({ s, k, v: 1 }); else if (c === 'o') ev.push({ s, k, v: 0.45 }); } }
    if (isLast && def.drums.snare && rng() < 0.7) for (let s = 12; s < 16; s++) ev.push({ s, k: 'snare', v: 0.5 + (s - 12) * 0.12 });
    if (barIx === 0 && (def.drums.cym || def.drums.kick) && rng() < 0.5) ev.push({ s: 0, k: 'cym', v: 0.5 });
    return ev;
  }

  function genSong(moodId, seasonIx, seed) {
    const base = MOOD_DEF[moodId] || MOOD_DEF.day, sea = SEASON_DEF[((seasonIx | 0) % 4 + 4) % 4];
    const rng = mulberry32(hash('song', moodId, seasonIx, seed));
    // alt flavour for day (lounge) chosen by seed or summer/winter
    let def = base;
    if (base.alt && (rng() < 0.4 || (sea.name === 'winter' && rng() < 0.5))) def = Object.assign({}, base, base.alt);
    if (sea.dark && (def.mode === 'pent' || def.mode === 'maj')) def = Object.assign({}, def, { mode: 'dor' });
    const key = ((def.key + sea.shift) % 12 + 12) % 12, keyMidi = 36 + key;
    const prog = def.prog[Math.floor(rng() * def.prog.length)].map(c => ({ root: keyMidi + c[0], q: c[1] }));
    const bars = prog.concat(prog.map((c, i) => (i === 3 ? (rng() < 0.6 ? { root: keyMidi + 7, q: 'dom7' } : c) : c)));
    // bass roots: keep them in 36..47 (bass register)
    for (const c of bars) { while (c.root > 47) c.root -= 12; while (c.root < 36) c.root += 12; }
    const bpm = def.bpm * sea.tempo * (1 + (rng() - 0.5) * 0.03);
    const scale = MODES[def.mode], pool = [];
    for (let m = def.range[0]; m <= def.range[1]; m++) if (scale.indexOf(((m - key) % 12 + 12) % 12) >= 0) pool.push(m);
    // ---- lead
    const lead = [], leadOn = !(rng() < def.skip);
    const rA = RHY.A[Math.floor(rng() * RHY.A.length)], rA2 = RHY.A[Math.floor(rng() * RHY.A.length)], rB = RHY.B[Math.floor(rng() * RHY.B.length)], rS = RHY.S[Math.floor(rng() * RHY.S.length)];
    const rhy = [rA, rA2, rA, rS, rB, rB, rA, rS];
    if (def.dens > 0.55 && rng() < 0.5) rhy[3] = RHY.F[Math.floor(rng() * RHY.F.length)];
    const deltas = {}; const motif = (k) => deltas[k] || (deltas[k] = Array.from({ length: 16 }, () => [-2, -1, -1, 0, 1, 1, 2, 3][Math.floor(rng() * 8)]));
    let ci = Math.floor(pool.length * 0.5);
    for (let b = 0; b < 8 && leadOn; b++) {
      // bars thinned by density so it breathes; first bar of each half always plays a phrase
      if (b % 4 !== 0 && rng() > def.dens + 0.35) continue;
      if (b % 2 === 1 && rng() > def.dens + 0.2) continue;
      const tones = chordMidis(bars[b].root + 12, bars[b].q, def.range[0], def.range[1]);
      const rh = rhy[b], dl = motif(b < 4 ? (b % 2) + 'a' : (b % 2) + 'b');
      rh.forEach((on, i) => {
        let t = clamp(ci + dl[i] + (b === 3 || b === 7 ? -1 : 0), 0, pool.length - 1);
        if (on[0] % 8 === 0 || i === rh.length - 1 && (b === 3 || b === 7)) { // strong beat or cadence: snap to nearest chord tone
          let best = pool[t], bd = 99; for (const m of tones) { const d = Math.abs(m - pool[t]); if (d < bd) { bd = d; best = m; } }
          t = Math.max(0, pool.indexOf(best)); if (t < 0) t = 0;
        }
        ci = t; if (rng() < 0.08 && on[1] <= 2) return; // occasional dropped note keeps it human
        lead.push({ b, s: on[0], m: pool[t], len: Math.max(1, on[1] - (on[1] > 2 ? 1 : 0)), v: 0.7 + rng() * 0.3 });
      });
    }
    // ---- assemble grid events[bar][step]
    const grid = Array.from({ length: 8 }, () => Array.from({ length: 16 }, () => []));
    bars.forEach((ch, b) => {
      const nextRoot = bars[(b + 1) % 8].root;
      for (const e of bassBar(def, ch, nextRoot, rng)) grid[b][e.s].push({ i: 'bass', m: e.m, len: e.len, v: e.v });
      for (const e of compBar(def, ch, rng)) grid[b][e.s].push({ i: 'chord', m: e.m, len: e.len, v: e.v });
      for (const e of drumBar(def, b, b === 7, rng)) grid[b][e.s].push({ i: 'drum', k: e.k, v: e.v });
    });
    for (const e of lead) grid[e.b][e.s].push({ i: 'lead', m: e.m, len: e.len, v: e.v });
    if (sea.sparkle > 0) for (let b = 0; b < 8; b++) if (rng() < sea.sparkle) { const m = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))] + 12; grid[b][[3, 7, 11, 15][Math.floor(rng() * 4)]].push({ i: 'spark', m: Math.min(m, 100), len: 2, v: 0.5 }); }
    return { mood: moodId, season: sea.name, key, bpm, swing: def.swing, def: { bassI: def.bassI, chordI: def.chordI, lead: sea.surf && moodId === 'day' ? 'surf' : def.lead, mode: def.mode }, bars, grid, leadOn, leadCount: lead.length };
  }
  // swing: delay (in seconds) for a given 16th step
  const swingOffset = (step, stepDur, swing) => (step % 4 === 2 ? swing * 2 * stepDur : step % 4 === 3 ? swing * 2 * stepDur : 0) * (step % 4 === 3 ? 0.9 : 1);

  // ---------- which attractions make ambient noise while in use
  const AMBIENT_SFX = { arcade: 'arcade', pinball: 'pinball', claw: 'claw', bumper: 'bonk', laser: 'laser', airhockey: 'airhockey', photobooth: 'photobooth', minigolf: 'minigolf', ballpit: 'ballpit', soda: 'soda', snack: 'sizzle', pizza: 'sizzle', vr: 'whoosh', rink: 'whoosh', escape: 'prize', prizecounter: 'prize' };
  function pickAmbient(objs, rng, maxN, chance) {
    const out = [];
    for (const o of objs || []) {
      if (out.length >= maxN) break;
      const nm = AMBIENT_SFX[o.type]; if (!nm || o.broken || !(o.users && o.users.length) || o.type === 'prizecounter') continue;
      if (rng() < (chance === undefined ? 0.3 : chance)) out.push({ name: nm, x: o.x + (o.w || 1) / 2, y: o.y + (o.h || 1) / 2, type: o.type });
    }
    return out;
  }
  const sfxForUse = (type) => AMBIENT_SFX[type] || null;

  // ============================================================== 2. ENGINE
  function createEngine(ctx, eopts) {
    eopts = eopts || {};
    const rng = eopts.rng || Math.random;
    const rnd = (a, b) => a + (b - a) * rng();
    const sr = ctx.sampleRate || 44100;
    const now0 = () => fin(ctx.currentTime, 0);

    // ---- buffers
    const mkBuf = (kind) => { const n = Math.floor(sr * 2), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let last = 0; const r = mulberry32(kind === 'brown' ? 77 : 99); for (let i = 0; i < n; i++) { const w = r() * 2 - 1; if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; } return b; };
    const WHITE = mkBuf('white'), BROWN = mkBuf('brown');

    // ---- master graph: buses -> master -> compressor -> tanh shaper -> out
    const G = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const master = G(1), sfxBus = G(1), musicVol = G(1), duckNode = G(1), sfxVol = G(1);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.22;
    const shaper = ctx.createWaveShaper();
    { const n = 2049, c = new Float32Array(n), k = 1.4, nrm = Math.tanh(k); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = 0.97 * Math.tanh(k * x) / nrm; } shaper.curve = c; }
    sfxBus.connect(sfxVol); sfxVol.connect(master); musicVol.connect(duckNode); duckNode.connect(master);
    master.connect(comp); comp.connect(shaper); shaper.connect(ctx.destination);

    // ---- convolution-free reverbs: parallel feedback combs with damping, alternating pan
    function reverb(lens, fb, lp, out) {
      const input = G(1), mix = G(1);
      lens.forEach((L, i) => {
        const dl = ctx.createDelay(1); dl.delayTime.value = L; const f = ctx.createGain(); f.gain.value = fb;
        const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = lp;
        input.connect(dl); dl.connect(damp); damp.connect(f); f.connect(dl);
        let tap = damp; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = i % 2 ? 0.7 : -0.7; damp.connect(p); tap = p; }
        const tg = G(1 / Math.sqrt(lens.length)); tap.connect(tg); tg.connect(mix);
      });
      mix.connect(out); return input;
    }
    const sfxVerb = reverb([0.0297, 0.0371, 0.0411, 0.0437], 0.42, 3600, sfxBus);
    const musVerb = reverb([0.0613, 0.0733, 0.0877, 0.1031, 0.1237], 0.6, 2600, musicVol);
    // tape-ish echo for lead
    const echoIn = G(1); { const dl = ctx.createDelay(1); dl.delayTime.value = 0.21; const fb = G(0.32), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; echoIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(musicVol); }

    // ---- synthesis primitives
    function env(g, t, a, peak, dur) { // fast attack, exponential decay to silence
      const p = Math.max(0.0002, fin(peak, 0.1)); a = Math.max(0.001, a);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + Math.max(0.01, dur));
    }
    function toSend(node, p) { if (p.send && p.verb) { const s = G(p.send); node.connect(s); s.connect(p.verb); } if (p.echo) { const e = G(p.echo); node.connect(e); e.connect(echoIn); } }
    function tone(dest, t, f, dur, p) {
      p = p || {}; f = Math.max(20, fin(f, 440));
      const o = ctx.createOscillator(), g = ctx.createGain(), a = p.a || 0.004;
      o.type = p.type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (p.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, p.to), t + (p.slideT || dur));
      if (p.det) o.detune.value = p.det;
      if (p.sustain) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0002, p.vol || 0.2), t + a); g.gain.setValueAtTime(Math.max(0.0002, p.vol || 0.2) * (p.sus || 0.6), t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + (p.rel || 0.15)); }
      else env(g, t, a, p.vol === undefined ? 0.2 : p.vol, dur - a);
      let n = o;
      if (p.lp) { const bf = ctx.createBiquadFilter(); bf.type = p.ft || 'lowpass'; bf.frequency.setValueAtTime(p.lp, t); if (p.lpTo) bf.frequency.exponentialRampToValueAtTime(Math.max(30, p.lpTo), t + dur); bf.Q.value = p.q || 0.7; o.connect(bf); n = bf; }
      if (p.vib) { const l = ctx.createOscillator(), lg = G(p.vib[1]); l.frequency.value = p.vib[0]; l.connect(lg); lg.connect(o.detune); l.start(t + (p.vibDelay || 0)); l.stop(t + dur + (p.rel || 0.15) + 0.06); }
      n.connect(g); g.connect(dest); toSend(g, p);
      const end = t + dur + (p.sustain ? (p.rel || 0.15) : 0) + 0.05; o.start(t); o.stop(end);
    }
    function noise(dest, t, dur, p) {
      p = p || {}; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = p.brown ? BROWN : WHITE; s.loop = true;
      let n = s;
      const chain = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur); b.Q.value = q || 0.7; n.connect(b); n = b; };
      if (p.hp) chain('highpass', p.hp, 0.7);
      if (p.lp) chain('lowpass', p.lp, 0.7, p.lpTo);
      if (p.bp) chain('bandpass', p.bp, p.q || 1, p.bpTo);
      env(g, t, p.a || 0.002, p.vol === undefined ? 0.2 : p.vol, dur - (p.a || 0.002));
      n.connect(g); g.connect(dest); toSend(g, p);
      s.start(t, rnd(0, 1.6)); s.stop(t + dur + 0.05);
    }
    // metallic bell: inharmonic partials
    function bell(dest, t, f, dur, vol, p) { p = p || {}; [[1, 1, 1], [2.76, 0.45, 0.6], [5.4, 0.22, 0.35], [8.93, 0.1, 0.2]].forEach(([r, a, d]) => tone(dest, t, f * r, dur * d, Object.assign({ type: 'sine', vol: vol * a, a: 0.002 }, p))); }

    // ============ SFX recipes: (dest, t, o, pf) -- pf is a per-play pitch factor, o.k is intensity 0..1
    const R = {};
    R.ui = (d, t, o, pf) => { const f = rnd(820, 940) * pf; tone(d, t, f, 0.07, { type: 'triangle', vol: 0.3, to: f * 0.72 }); tone(d, t, f * 2.01, 0.035, { vol: 0.08 }); noise(d, t, 0.012, { hp: 3500, vol: 0.1 }); };
    R.hover = (d, t, o, pf) => { tone(d, t, 1560 * pf, 0.04, { vol: 0.1 }); };
    R.build = (d, t, o, pf) => { tone(d, t, 150 * pf, 0.16, { vol: 0.55, to: 62 }); noise(d, t, 0.07, { lp: 1100, vol: 0.28 }); tone(d, t + 0.075, 1250 * pf, 0.025, { type: 'square', vol: 0.06, lp: 3000 }); tone(d, t + 0.1, 118 * pf, 0.14, { vol: 0.4, to: 55 }); noise(d, t + 0.1, 0.06, { lp: 800, vol: 0.2 }); };
    R.sell = (d, t, o, pf) => { R.build(d, t, o, pf * 0.9); R.coin(d, t + 0.16, o, pf); };
    R.cash = (d, t, o, pf) => { const f = rnd(1750, 2150) * pf; tone(d, t, f, 0.09, { type: 'triangle', vol: 0.2 }); bell(d, t + 0.05, f * 1.5, 0.25, 0.1, { send: 0.2, verb: sfxVerb }); };
    R.coin = (d, t, o, pf) => { const f = (rnd(0, 1) < 0.5 ? 2637 : 3136) * pf; let tt = t, gap = 0.11; for (let i = 0; i < 3; i++) { bell(d, tt, f * (i ? 1.12 : 1), 0.22 / (i + 1), 0.16 / (i + 1)); tt += gap; gap *= 0.6; } };
    R.ticket = (d, t, o, pf) => { const n = Math.floor(rnd(26, 40)), sp = 0.033; tone(d, t, 170 * pf, n * sp, { type: 'square', vol: 0.05, lp: 650, sustain: true, rel: 0.08, vib: [14, 40] }); for (let i = 0; i < n; i++) noise(d, t + i * sp + rnd(0, 0.004), 0.01, { bp: rnd(2600, 3400), q: 2, vol: 0.13 }); tone(d, t + n * sp + 0.03, 2400 * pf, 0.05, { vol: 0.1 }); };
    R.prize = (d, t, o, pf) => { bell(d, t, 1318 * pf, 0.9, 0.2, { send: 0.3, verb: sfxVerb }); bell(d, t + 0.16, 1760 * pf, 1.1, 0.18, { send: 0.3, verb: sfxVerb }); for (let i = 0; i < 4; i++) tone(d, t + 0.35 + i * 0.05, rnd(2600, 4200), 0.12, { vol: 0.05 }); };
    R.register = (d, t, o, pf) => { noise(d, t, 0.015, { hp: 2500, vol: 0.2 }); tone(d, t + 0.01, 210, 0.1, { vol: 0.35, to: 85 }); noise(d, t + 0.09, 0.012, { hp: 2000, vol: 0.14 }); bell(d, t + 0.12, 2093 * pf, 1.0, 0.2, { send: 0.25, verb: sfxVerb }); bell(d, t + 0.12, 2793 * pf, 0.8, 0.1); };
    R.arcade = (d, t, o, pf) => { const sc = [0, 2, 4, 7, 9, 12], n = Math.floor(rnd(4, 8)); let tt = t, base = rnd(520, 700) * pf; for (let i = 0; i < n; i++) { const f = base * Math.pow(2, sc[Math.floor(rnd(0, sc.length))] / 12); tone(d, tt, f, 0.07, { type: 'square', vol: 0.09, lp: 3800 }); tt += 0.065; } tone(d, tt, base * 2, 0.22, { type: 'square', vol: 0.08, to: base * 0.6, lp: 3000 }); };
    R.pinball = (d, t, o, pf) => { const n = Math.floor(rnd(2, 5)); let tt = t; for (let i = 0; i < n; i++) { bell(d, tt, rnd(1400, 2200) * pf, 0.35, 0.13, { send: 0.2, verb: sfxVerb }); tone(d, tt, 420, 0.05, { vol: 0.2, to: 150 }); tt += rnd(0.07, 0.16); } noise(d, tt + 0.1, 0.18, { bp: 1600, q: 1, vol: 0.08 }); tone(d, tt + 0.28, 190, 0.1, { vol: 0.3, to: 90 }); };
    R.claw = (d, t, o, pf) => { let tt = t; for (let i = 0; i < 12; i++) { tone(d, tt, (230 + i * 9) * pf, 0.04, { type: 'square', vol: 0.05, lp: 1200 }); tt += 0.052; } tone(d, tt + 0.05, 330, 0.28, { type: 'sawtooth', vol: 0.05, to: 120, lp: 900 }); const gx = tt + 0.38; tone(d, gx, 110, 0.12, { vol: 0.4, to: 60 }); noise(d, gx, 0.04, { bp: 2200, q: 3, vol: 0.14 }); if (rng() < 0.55) [523, 659, 784, 1047].forEach((f, i) => tone(d, gx + 0.2 + i * 0.07, f * pf, 0.2, { type: 'triangle', vol: 0.12 })); else { tone(d, gx + 0.25, 330, 0.18, { type: 'triangle', vol: 0.12, to: 300 }); tone(d, gx + 0.45, 250, 0.3, { type: 'triangle', vol: 0.12, to: 180 }); } };
    R.bonk = (d, t, o, pf) => { tone(d, t, 190 * pf, 0.2, { vol: 0.6, to: 52 }); noise(d, t, 0.1, { lp: 450, vol: 0.3 }); tone(d, t + 0.03, 720 * pf, 0.22, { type: 'triangle', vol: 0.09, to: 1150 }); tone(d, t, 68, 0.2, { type: 'sawtooth', vol: 0.07, lp: 700 }); };
    R.laser = (d, t, o, pf) => { const n = Math.floor(rnd(2, 4)); for (let i = 0; i < n; i++) { const tt = t + i * rnd(0.08, 0.13), f = rnd(1700, 2100) * pf; tone(d, tt, f, 0.17, { type: 'sawtooth', vol: 0.11, to: 240, lp: 4200 }); tone(d, tt, f * 2, 0.1, { vol: 0.05, to: 500 }); } };
    R.airhockey = (d, t, o, pf) => { let tt = t; const n = Math.floor(rnd(5, 9)); for (let i = 0; i < n; i++) { noise(d, tt, 0.025, { bp: rnd(2200, 3000), q: 4, vol: 0.2 }); tone(d, tt, 820 * pf, 0.025, { vol: 0.12, to: 500 }); tt += rnd(0.07, 0.13); } };
    R.photobooth = (d, t, o, pf) => { noise(d, t, 0.015, { hp: 2000, vol: 0.2 }); noise(d, t + 0.09, 0.02, { hp: 1500, vol: 0.18 }); tone(d, t + 0.1, 2800, 0.3, { vol: 0.04, to: 7500 }); };
    R.minigolf = (d, t, o, pf) => { tone(d, t, 820 * pf, 0.06, { vol: 0.28, to: 420 }); noise(d, t, 0.02, { bp: 3000, q: 2, vol: 0.14 }); tone(d, t + 0.55, 520, 0.09, { vol: 0.25, to: 250 }); bell(d, t + 0.62, 1568 * pf, 0.4, 0.08); };
    R.ballpit = (d, t, o, pf) => { const n = Math.floor(rnd(5, 9)); for (let i = 0; i < n; i++) noise(d, t + rnd(0, 0.5), 0.05, { lp: rnd(600, 1200), vol: 0.14 }); };
    R.soda = (d, t, o, pf) => { noise(d, t, 0.02, { bp: 1500, q: 2, vol: 0.2 }); tone(d, t, 900, 0.05, { vol: 0.14, to: 300 }); noise(d, t + 0.05, 0.6, { hp: 6000, vol: 0.09 }); };
    R.sizzle = (d, t, o, pf) => { noise(d, t, 0.7, { hp: 5000, vol: 0.05 }); for (let i = 0; i < 14; i++) noise(d, t + rnd(0, 0.65), 0.012, { hp: 3500, vol: 0.08 }); };
    R.whoosh = (d, t, o, pf) => { noise(d, t, 0.6, { bp: 400, bpTo: 2800, q: 1.2, vol: 0.14, a: 0.25 }); tone(d, t + 0.1, 300 * pf, 0.5, { type: 'sine', vol: 0.05, to: 900, a: 0.2 }); };
    R.star = (d, t, o, pf) => { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => bell(d, t + i * 0.085, f * pf, 0.7, 0.13, { send: 0.3, verb: sfxVerb })); noise(d, t + 0.3, 0.7, { hp: 7000, vol: 0.04, a: 0.1 }); };
    R.daychime = (d, t, o, pf) => { [523.25, 659.25, 783.99].forEach((f, i) => bell(d, t + i * 0.22, f * pf, 1.2, 0.1, { send: 0.4, verb: sfxVerb })); };
    R.bad = (d, t, o, pf) => { tone(d, t, 330 * pf, 0.11, { type: 'triangle', vol: 0.3, lp: 1500 }); tone(d, t + 0.1, 247 * pf, 0.2, { type: 'triangle', vol: 0.3, lp: 1300, to: 235 }); };
    R.alert = (d, t, o, pf) => { for (let i = 0; i < 3; i++) tone(d, t + i * 0.13, 880 * pf, 0.08, { type: 'square', vol: 0.1, lp: 2200 }); };
    R.sad = (d, t, o, pf) => { [[311, 0], [293, 0.38], [277, 0.76], [233, 1.14]].forEach(([f, dt], i) => tone(d, t + dt, f * pf, i === 3 ? 0.9 : 0.34, { type: 'sawtooth', vol: 0.18, lp: 900, lpTo: 500, vib: [5.5, i === 3 ? 25 : 8], vibDelay: 0.1, sustain: true, rel: 0.1 })); };
    R.chaos = (d, t, o, pf) => { tone(d, t, 190 * pf, 0.18, { vol: 0.28, to: 720, vib: [9, 30] }); tone(d, t + 0.17, 720 * pf, 0.22, { vol: 0.28, to: 280, vib: [9, 30] }); tone(d, t + 0.36, 233 * pf, 0.2, { type: 'sawtooth', vol: 0.12, lp: 900, to: 220 }); noise(d, t + 0.36, 0.05, { bp: 1500, q: 1, vol: 0.12 }); };
    R.break = (d, t, o, pf) => { noise(d, t, 0.3, { bp: 2400, q: 1.5, vol: 0.28 }); tone(d, t, 90, 0.3, { vol: 0.45, to: 40 }); tone(d, t + 0.05, 420 * pf, 0.5, { type: 'sawtooth', vol: 0.1, to: 70, lp: 1600 }); [0.18, 0.32, 0.43].forEach((dt) => noise(d, t + dt, 0.03, { bp: rnd(3000, 5000), q: 3, vol: 0.12 })); tone(d, t + 0.5, 180, 0.4, { type: 'sine', vol: 0.12, to: 400, vib: [14, 40] }); };
    R.phone = (d, t, o, pf) => { for (let burst = 0; burst < 2; burst++) { const b0 = t + burst * 0.62; for (let i = 0; i < 16; i++) { const t0 = b0 + i * 0.026; tone(d, t0, 440, 0.02, { vol: 0.09, type: 'triangle' }); tone(d, t0, 480, 0.02, { vol: 0.09, type: 'triangle' }); } } noise(d, t, 0.01, { hp: 3000, vol: 0.05 }); };
    R.pop = (d, t, o, pf) => { noise(d, t, 0.06, { bp: 1100, q: 0.8, vol: 0.4 }); tone(d, t, 320 * pf, 0.09, { vol: 0.35, to: 110 }); for (let i = 0; i < 7; i++) tone(d, t + 0.05 + i * rnd(0.03, 0.07), rnd(2400, 5200), 0.07, { vol: 0.04 }); };
    R.thunk = (d, t, o, pf) => { tone(d, t, 130 * pf, 0.12, { vol: 0.5, to: 60 }); noise(d, t, 0.04, { lp: 900, vol: 0.2 }); };
    R.roll = (d, t, o, pf) => {
      const dur = clamp(fin(o.dur, 0.8), 0.25, 3.5), s = ctx.createBufferSource(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      s.buffer = BROWN; s.loop = true; lp.type = 'lowpass'; lp.Q.value = 1.2; lp.frequency.setValueAtTime(190 * pf, t); lp.frequency.linearRampToValueAtTime(420 * pf, t + dur * 0.85); lp.frequency.exponentialRampToValueAtTime(260, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.9, t + Math.min(0.12, dur * 0.2)); g.gain.setValueAtTime(0.8, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      s.connect(lp); lp.connect(g); g.connect(d); s.start(t, rnd(0, 1.5)); s.stop(t + dur + 0.05);
      tone(d, t, 52 * pf, dur, { vol: 0.12, a: 0.1, sustain: true, rel: 0.05, sus: 0.5, vib: [rnd(6, 9), 14] });
      const ticks = Math.floor(dur * 9); for (let i = 0; i < ticks; i++) noise(d, t + (i + 0.5) / 9, 0.008, { bp: 900, q: 2, vol: 0.05 * (1 - i / ticks * 0.4) });
    };
    R.gutter = (d, t, o, pf) => { noise(d, t, 0.5, { brown: true, lp: 500, lpTo: 150, vol: 0.5, a: 0.02 }); tone(d, t, 85 * pf, 0.35, { vol: 0.4, to: 48 }); tone(d, t + 0.28, 150, 0.1, { vol: 0.15, to: 90 }); };
    R.ballreturn = (d, t, o, pf) => { noise(d, t, 0.7, { bp: 220, bpTo: 700, q: 1.3, vol: 0.2, a: 0.25 }); tone(d, t + 0.62, 125 * pf, 0.14, { vol: 0.5, to: 58 }); noise(d, t + 0.62, 0.05, { bp: 1500, q: 2, vol: 0.18 }); tone(d, t + 0.75, 980 * pf, 0.03, { type: 'triangle', vol: 0.07 }); };
    // wood clack: bandpassed noise tick + short pitched knock
    const clack = (d, t, v, pf) => { noise(d, t, 0.03, { bp: rnd(1800, 4200) * pf, q: rnd(4, 8), vol: 0.5 * v }); tone(d, t, rnd(520, 1500) * pf, 0.045, { type: 'triangle', vol: 0.22 * v, to: rnd(300, 700) }); };
    R.pins = (d, t, o, pf) => {
      if (o.gutter || o.pins === 0) { R.gutter(d, t, o, pf); return; }
      const n = clamp(Math.round(fin(o.pins, 6)), 1, 10), big = o.strike ? 1 : n / 10;
      tone(d, t, 98 * pf, 0.22, { vol: 0.7 * (0.5 + big * 0.5), to: 44 }); noise(d, t, 0.22, { lp: 1400, lpTo: 400, vol: 0.45 * (0.5 + big * 0.5) });
      const hits = Math.round(3 + n * (o.strike ? 2.1 : 1.5));
      for (let i = 0; i < hits; i++) { const at = t + 0.01 + Math.pow(rng(), 1.7) * (0.22 + n * 0.035); clack(d, at, rnd(0.4, 1) * (0.55 + big * 0.45), pf * rnd(0.9, 1.12)); }
      const tail = Math.round(2 + n * 0.9); for (let i = 0; i < tail; i++) noise(d, t + 0.3 + Math.pow(rng(), 1.3) * (o.strike ? 0.85 : 0.55), 0.02, { bp: rnd(1500, 3600), q: 5, vol: 0.14 * rnd(0.3, 1) });
      noise(d, t + 0.05, 0.6 + big * 0.4, { brown: true, lp: 700, vol: 0.18 * big, a: 0.05 }); // deck rumble
    };
    const cheerVox = (d, t, dur, f, q, vol) => {
      const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = G(0.35 * vol);
      s.buffer = WHITE; s.loop = true; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * 0.65, t + dur * 0.28); g.gain.linearRampToValueAtTime(vol * 0.5, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      l.frequency.value = rnd(8, 15); l.connect(lg); lg.connect(g.gain);
      s.connect(bp); bp.connect(g); g.connect(d); s.start(t, rnd(0, 1.5)); l.start(t); s.stop(t + dur + 0.05); l.stop(t + dur + 0.05);
    };
    R.cheer = (d, t, o, pf) => {
      const k = clamp(fin(o.crowd, 0.6), 0.2, 1), dur = 1.1 + k * 1.1;
      cheerVox(d, t, dur, 700 * pf, 2.2, 0.55 * k); cheerVox(d, t, dur, 1750 * pf, 3, 0.4 * k); cheerVox(d, t + 0.05, dur * 0.9, 3400, 2, 0.12 * k);
      const claps = Math.round(8 + k * 14); for (let i = 0; i < claps; i++) noise(d, t + 0.1 + rnd(0, dur * 0.85), 0.03, { bp: rnd(1100, 1900), q: 0.9, vol: 0.12 * k });
    };
    R.strike = (d, t, o, pf) => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { tone(d, t + i * 0.065, f * pf, 0.4, { type: 'sawtooth', vol: 0.08, lp: 3200, send: 0.25, verb: sfxVerb }); tone(d, t + i * 0.065, f * pf * 2, 0.3, { vol: 0.07 }); });
      noise(d, t + 0.18, 1.0, { hp: 5200, vol: 0.12, a: 0.01 }); tone(d, t + 0.15, 62, 0.45, { vol: 0.4, to: 40 });
      const cr = clamp(0.5 + (o.streak || 0) * 0.15, 0.5, 1); R.cheer(d, t + 0.15, { crowd: Math.min(1, o.crowd === undefined ? cr : (o.crowd + cr) / 2) }, pf);
      if ((o.streak || 0) >= 2) R.pop(d, t + 0.45, o, pf);
    };
    R.spare = (d, t, o, pf) => { [659.25, 783.99, 987.77].forEach((f, i) => tone(d, t + i * 0.07, f * pf, 0.3, { type: 'triangle', vol: 0.14, send: 0.2, verb: sfxVerb })); R.cheer(d, t + 0.1, { crowd: 0.4 }, pf); };

    // ---- per-play output chain (gain -> pan -> bus, with reverb send)
    function mkOut(vol, pan, send) {
      const g = G(vol); let head = g;
      if (ctx.createStereoPanner && Math.abs(pan) > 0.001) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); head = p; }
      head.connect(sfxBus); if (send) { const s = G(send); head.connect(s); s.connect(sfxVerb); } return g;
    }
    const DUR = { ui: 0.15, hover: 0.06, build: 0.4, sell: 0.8, cash: 0.4, coin: 0.7, ticket: 1.5, prize: 1.6, register: 1.3, arcade: 0.9, pinball: 0.9, claw: 1.6, bonk: 0.4, laser: 0.5, airhockey: 1.2, photobooth: 0.5, minigolf: 1.1, ballpit: 0.6, soda: 0.8, sizzle: 0.8, whoosh: 0.8, star: 1.4, daychime: 1.6, bad: 0.4, alert: 0.5, sad: 2.2, chaos: 0.7, break: 1.0, phone: 1.4, pop: 0.5, thunk: 0.2, roll: 1.2, gutter: 0.8, ballreturn: 1.6, pins: 1.4, cheer: 2.4, strike: 2.8, spare: 1.8 };
    const SEND = { pins: 0.18, strike: 0.25, cheer: 0.25, gutter: 0.1, ballreturn: 0.2, roll: 0.05, build: 0.08, break: 0.15 };
    const BASEVOL = { hover: 0.7, roll: 0.55, ballreturn: 0.8, ticket: 0.8 };
    const limiter = new VoiceLimiter(eopts.maxVoices || 28);
    const ALIAS = { click: 'ui', register: 'register', tourney: 'strike' };

    function duck(depth, hold, release) {
      const t = now0(), p = duckNode.gain; depth = clamp(fin(depth, 0.5), 0.1, 1);
      try { p.cancelScheduledValues(t); p.setTargetAtTime(depth, t, 0.04); p.setTargetAtTime(1, t + (hold || 0.8), (release || 1.0) / 3); } catch (e) { /* ignore */ }
    }

    // returns true if the effect started
    function sfx(name, opts) {
      opts = opts || {}; name = ALIAS[name] || name;
      if (name.indexOf('use:') === 0) name = sfxForUse(name.slice(4)); if (!name || !R[name]) return false;
      const t = opts.at !== undefined ? opts.at : now0() + (opts.delay || 0);
      if (!limiter.tryPlay(name, t, DUR[name] || 0.5)) return false;
      const sp = (opts.x !== undefined && opts.listener) ? spatial(opts.x, opts.y, opts.listener) : { pan: 0, vol: 1 };
      const vol = fin(opts.vol, 1) * (BASEVOL[name] === undefined ? 1 : BASEVOL[name]) * sp.vol * rnd(0.92, 1.0);
      const out = mkOut(vol, sp.pan, SEND[name] || 0.06), pf = fin(opts.pf, 1) * rnd(0.95, 1.05);
      try { R[name](out, t, opts, pf); } catch (e) { return false; }
      if (name === 'strike' || name === 'star') duck(0.5, 1.3, 1.4); else if (name === 'spare' || name === 'phone' || name === 'sad') duck(0.65, 0.8, 1.0);
      if (name === 'pins' && !opts.noReturn) sfx('ballreturn', Object.assign({}, opts, { at: t + (opts.returnDelay || 1.1), noReturn: true }));
      return true;
    }

    // ============ MUSIC instruments (dest = song bus)
    const hz = mtof;
    const I = {
      bass(dest, t, m, dur, v, kind) {
        const f = hz(m);
        if (kind === 'synth') { tone(dest, t, f, dur, { type: 'sawtooth', vol: 0.14 * v, lp: 1400, lpTo: 300, q: 4, a: 0.004 }); tone(dest, t, f / 2, dur, { vol: 0.1 * v }); }
        else if (kind === 'tuba') { tone(dest, t, f, dur, { type: 'sawtooth', vol: 0.14 * v, lp: 520, lpTo: 300, a: 0.01 }); }
        else if (kind === 'sine') { tone(dest, t, f, dur, { vol: 0.17 * v, sustain: true, a: 0.25, rel: 0.6, sus: 0.8 }); }
        else { tone(dest, t, f, dur, { type: 'triangle', vol: 0.2 * v, lp: 700, lpTo: 300, a: 0.006 }); tone(dest, t, f * 2, 0.1, { vol: 0.1 * v }); noise(dest, t, 0.015, { lp: 900, vol: 0.05 * v }); }
      },
      chord(dest, t, ms, dur, v, kind) {
        const pk = 0.8 / Math.sqrt(Math.max(1, ms.length));
        for (const m of ms) {
          const f = hz(m), dt = rnd(-4, 4);
          if (kind === 'pad') { tone(dest, t, f, dur, { type: 'sawtooth', vol: 0.05 * pk * v, lp: 1000, a: 0.5, sustain: true, rel: 0.8, det: -7 + dt, send: 0.5, verb: musVerb }); tone(dest, t, f, dur, { type: 'sawtooth', vol: 0.05 * pk * v, lp: 1000, a: 0.5, sustain: true, rel: 0.8, det: 7 + dt }); }
          else if (kind === 'organ') { tone(dest, t, f, dur, { vol: 0.07 * pk * v, sustain: true, a: 0.01, rel: 0.05, vib: [6, 6] }); tone(dest, t, f * 2, dur, { vol: 0.04 * pk * v, sustain: true, a: 0.01, rel: 0.05 }); tone(dest, t, f * 3, dur, { vol: 0.02 * pk * v, sustain: true, a: 0.01, rel: 0.05 }); }
          else if (kind === 'brass') { tone(dest, t, f, dur, { type: 'sawtooth', vol: 0.07 * pk * v, lp: 600, lpTo: 2600, a: 0.03, sustain: true, rel: 0.1, det: dt }); tone(dest, t, f, dur, { type: 'sawtooth', vol: 0.05 * pk * v, lp: 800, lpTo: 2200, a: 0.03, sustain: true, rel: 0.1, det: dt + 9 }); }
          else { tone(dest, t, f, dur * 1.4 + 0.2, { type: 'triangle', vol: 0.11 * pk * v, det: dt, send: 0.35, verb: musVerb }); tone(dest, t, f * 4.01, 0.18, { vol: 0.035 * pk * v }); tone(dest, t, f * 2, 0.4, { vol: 0.035 * pk * v }); }
        }
      },
      lead(dest, t, m, dur, v, kind) {
        const f = hz(m), D = Math.max(0.12, dur);
        if (kind === 'surf') { tone(dest, t, f, D, { type: 'sawtooth', vol: 0.08 * v, lp: 3000, lpTo: 900, q: 2.5, vib: [5.5, 10], vibDelay: 0.15, send: 0.4, verb: musVerb, echo: 0.55 }); tone(dest, t, f, D, { type: 'square', vol: 0.03 * v, lp: 2000, det: 6 }); }
        else if (kind === 'vibes') { tone(dest, t, f, D * 2 + 0.3, { vol: 0.16 * v, send: 0.45, verb: musVerb, echo: 0.3, vib: [4.8, 5] }); tone(dest, t, f * 4, 0.3, { vol: 0.04 * v }); }
        else if (kind === 'marimba') { tone(dest, t, f, 0.35, { vol: 0.22 * v, send: 0.3, verb: musVerb, echo: 0.2 }); tone(dest, t, f * 3.93, 0.1, { vol: 0.07 * v }); noise(dest, t, 0.012, { bp: 2500, q: 2, vol: 0.04 * v }); }
        else if (kind === 'brass') { tone(dest, t, f, D, { type: 'sawtooth', vol: 0.09 * v, lp: 700, lpTo: 2800, a: 0.025, sustain: true, rel: 0.08, vib: [5.5, 8], vibDelay: 0.1, send: 0.2, verb: musVerb }); }
        else if (kind === 'synth') { tone(dest, t, f, D, { type: 'sawtooth', vol: 0.06 * v, lp: 3200, lpTo: 1000, q: 3, det: -6, send: 0.3, verb: musVerb, echo: 0.4 }); tone(dest, t, f, D, { type: 'sawtooth', vol: 0.06 * v, lp: 3200, lpTo: 1000, q: 3, det: 6 }); }
        else { tone(dest, t, f, 0.7, { vol: 0.17 * v, send: 0.5, verb: musVerb, echo: 0.35 }); tone(dest, t, f * 5.4, 0.12, { vol: 0.03 * v }); }
      },
      spark(dest, t, m, v) { bell(dest, t, hz(m), 0.9, 0.05 * v, { send: 0.6, verb: musVerb, echo: 0.4 }); },
      drum(dest, t, k, v) {
        switch (k) {
          case 'kick': tone(dest, t, 125, 0.16, { vol: 0.42 * v, to: 42 }); noise(dest, t, 0.01, { lp: 3000, vol: 0.08 * v }); break;
          case 'snare': noise(dest, t, 0.13, { bp: 1900, q: 0.8, vol: 0.2 * v }); tone(dest, t, 190, 0.09, { vol: 0.14 * v, to: 140 }); break;
          case 'rim': tone(dest, t, 1700, 0.03, { type: 'square', vol: 0.06 * v, lp: 3000 }); noise(dest, t, 0.015, { bp: 3000, q: 3, vol: 0.08 * v }); break;
          case 'hat': noise(dest, t, 0.035, { hp: 7500, vol: 0.075 * v }); break;
          case 'ohat': noise(dest, t, 0.22, { hp: 7000, vol: 0.075 * v }); break;
          case 'shk': noise(dest, t, 0.05, { bp: 6500, q: 1.2, vol: 0.07 * v, a: 0.012 }); break;
          case 'brush': noise(dest, t, 0.09, { bp: 4200, q: 0.8, vol: 0.05 * v, a: 0.03 }); break;
          case 'clap': for (let i = 0; i < 3; i++) noise(dest, t + i * 0.011, i === 2 ? 0.1 : 0.015, { bp: 1300, q: 0.9, vol: 0.12 * v }); break;
          case 'cow': tone(dest, t, 587, 0.14, { type: 'square', vol: 0.04 * v, lp: 1800 }); tone(dest, t, 845, 0.14, { type: 'square', vol: 0.04 * v, lp: 1800 }); break;
          case 'cym': noise(dest, t, 0.9, { hp: 5000, vol: 0.06 * v }); break;
          default: break;
        }
      },
    };

    // ============ music sequencer
    const M = { on: false, song: null, bus: null, mood: null, want: null, season: 0, seed: 1, cycle: 0, bar: 0, sched: new Scheduler(eopts.lookahead || 0.6), pendingFade: null, started: false };
    function fadeBus(bus, to, t, tc) { try { bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(to, t, tc); } catch (e) { /* ignore */ } }
    function newBus(t, fadeIn) { const b = G(fadeIn ? 0.0001 : 1); b.connect(musicVol); if (fadeIn) fadeBus(b, 1, t, 0.5); return b; }
    function setMood(mood, season, seed) { if (!MOOD_DEF[mood]) mood = 'day'; M.want = { mood, season: (season | 0) & 3, seed: seed | 0 }; }
    function applyWant(t) { // at a bar boundary
      const w = M.want, changed = !M.song || !w || w.mood !== M.mood || w.season !== M.season;
      if (w && changed) {
        const old = M.bus; M.bus = newBus(t, !!old); M.mood = w.mood; M.season = w.season; M.seed = w.seed; M.cycle = 0; M.bar = 0;
        if (old) { fadeBus(old, 0, t, 0.5); if (typeof setTimeout === 'function' && !eopts.offline) setTimeout(() => { try { old.disconnect(); } catch (e) { /* ignore */ } }, 7000); }
        M.song = genSong(M.mood, M.season, M.seed + M.cycle);
      } else if (M.bar >= 8) { M.bar = 0; M.cycle++; M.song = genSong(M.mood, M.season, M.seed + M.cycle); }
    }
    function playStep(bar, s, t, sd) {
      const song = M.song, ev = song.grid[bar][s], bus = M.bus; if (!ev || !ev.length) return;
      const tt = t + swingOffset(s, sd, song.swing) + rnd(-0.004, 0.004) * (s % 2 ? 1 : 0.4);
      for (const e of ev) {
        const dur = (e.len || 1) * sd * 0.95;
        if (e.i === 'bass') I.bass(bus, tt, e.m, dur, e.v, song.def.bassI);
        else if (e.i === 'chord') I.chord(bus, tt, e.m, dur, e.v, song.def.chordI);
        else if (e.i === 'lead') I.lead(bus, tt, e.m, dur, e.v, song.def.lead);
        else if (e.i === 'spark') I.spark(bus, tt, e.m, e.v);
        else if (e.i === 'drum') I.drum(bus, t + (e.k === 'kick' ? 0 : swingOffset(s, sd, song.swing)), e.k, e.v * (0.9 + rng() * 0.15));
      }
    }
    // global step -> (bar, step), advancing the song every 16 steps
    let barStep = 0;
    function onStep(_g, t) {
      if (barStep === 0) { applyWant(t); }
      const song = M.song; if (!song) return;
      const sd = 60 / song.bpm / 4; playStep(M.bar % 8, barStep, t, sd);
      barStep++; if (barStep >= 16) { barStep = 0; M.bar++; }
    }
    function pump() {
      if (!M.on || !M.want) return 0;
      const sdFn = () => 60 / (M.song ? M.song.bpm : 100) / 4;
      return M.sched.run(now0(), sdFn, onStep);
    }
    // offline helper: schedule `bars` bars of a mood starting at t0 (uses the same instruments)
    function renderMusic(mood, season, seed, bars, t0) {
      M.bus = newBus(t0, false); const song = genSong(mood, season, seed); M.song = song; let t = t0;
      for (let b = 0; b < bars; b++) { const sd = 60 / song.bpm / 4; for (let s = 0; s < 16; s++) { playStep(b % 8, s, t, sd); t += sd; } }
      return t;
    }

    function configure(settings) {
      const g = busGains(settings), t = now0();
      try { master.gain.setTargetAtTime(g.master, t, 0.03); sfxVol.gain.setTargetAtTime(g.sfx * 0.9, t, 0.03); musicVol.gain.setTargetAtTime(g.music * 0.55, t, 0.05); } catch (e) { /* ignore */ }
      M.on = g.master > 0.0005 && g.music > 0.0005;
    }
    configure(DEFAULTS);
    return { ctx, sfx, duck, setMood, pump, configure, renderMusic, limiter, sfxNames: () => Object.keys(R), musicState: M, nodes: { master, comp, shaper, musicVol, sfxVol, duckNode } };
  }

  // ============================================================== 3. FACADE
  const F = { engine: null, ctx: null, settings: normSettings(), listener: null, speed: 1, guests: 0, cueName: null, gov: new MoodGovernor(20), now: 0, ambT: 0, ambRng: mulberry32(12345), hidden: false, unlocked: false, pumpTimer: null };
  function getCtx() {
    if (F.ctx) return F.ctx;
    try { const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null; F.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { F.ctx = new (root.AudioContext || root.webkitAudioContext)(); } catch (e2) { F.ctx = null; } }
    return F.ctx;
  }
  function ensure() {
    if (F.engine) return F.engine;
    const c = getCtx(); if (!c) return null;
    try { F.engine = createEngine(c); F.engine.configure(F.settings); } catch (e) { F.engine = null; if (typeof console !== 'undefined') console.warn('audio disabled:', e && e.message); return null; }
    if (typeof setInterval === 'function' && !F.pumpTimer) F.pumpTimer = setInterval(() => { if (!F.hidden && F.engine) { try { F.engine.pump(); } catch (e) { /* ignore */ } } }, 120);
    return F.engine;
  }
  function unlock() {
    const e = ensure(); if (!e) return null;
    try { if (e.ctx.state === 'suspended' && !F.hidden && e.ctx.resume) e.ctx.resume(); } catch (er) { /* ignore */ }
    F.unlocked = true; return e.ctx;
  }
  function configure(s) { F.settings = normSettings(s); if (F.engine) F.engine.configure(F.settings); }
  function sfx(name, opts) {
    if (F.settings.muted || F.settings.volume <= 0 || F.settings.sfxVolume <= 0) return false;
    const e = F.engine; if (!e || !F.unlocked || e.ctx.state !== 'running') return false;
    opts = opts ? Object.assign({}, opts) : {};
    if (opts.x !== undefined && F.listener) opts.listener = F.listener;
    const sp = Math.max(0.5, F.speed || 1);
    if (opts.dur) opts.dur = opts.dur / sp; opts.returnDelay = 1.1 / sp;
    if (opts.crowd === undefined) opts.crowd = clamp(0.3 + F.guests / 30, 0.3, 1);
    try { return e.sfx(name, opts); } catch (er) { return false; }
  }
  // per-frame: st = { mode, sim, dt, speed, listener, dayLen, cue }
  function tick(st) {
    if (!st) return; const dt = clamp(fin(st.dt, 0.016), 0, 0.25); F.now += dt; F.speed = fin(st.speed, 1); F.listener = st.listener || F.listener;
    if (st.settings) { const n = normSettings(st.settings), j = JSON.stringify(n); if (j !== F.sjson) { F.sjson = j; configure(n); } } // picks up changes from any UI that writes settings
    const sim = st.sim; F.guests = sim && sim.guests ? sim.guests.length : 0;
    const e = F.engine; if (!e || !F.unlocked) return;
    const state = { mode: st.mode === 'play' && sim ? 'play' : 'title', cue: st.cue || F.cueName, dayFrac: sim ? clamp(fin(sim.dayTime, 0) / (st.dayLen || 120), 0, 1) : 0, day: sim ? sim.day : 1, guests: F.guests, tourney: !!(sim && sim.tourney && sim.tourney.state === 'running'), disco: !!(sim && (sim.discoT > 0 || (sim.dayTime >= (st.dayLen || 120) * 0.86))), party: !!(sim && sim.decos && sim.decos.some(d => d.kind === 'birthday')) };
    const mood = F.gov.update(state, F.now);
    e.setMood(mood, sim ? seasonIndex(sim.day) : 0, sim ? hash('day', sim.day, sim.seed || 0) % 100000 : 7);
    e.pump();
    if (sim && st.speed > 0) { F.ambT += dt; if (F.ambT >= 0.45) { F.ambT = 0; for (const a of pickAmbient(sim.objects, F.ambRng, 2, 0.22)) sfx(a.name, { x: a.x, y: a.y, vol: 0.55 }); } }
  }
  function onVisibility() {
    const hid = typeof document !== 'undefined' && !!document.hidden; F.hidden = hid;
    const c = F.ctx; if (!c) return;
    try { if (hid) { if (c.state === 'running' && c.suspend) c.suspend(); } else if (F.unlocked && c.state === 'suspended' && c.resume) c.resume(); } catch (e) { /* ignore */ }
  }
  if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
    const kick = () => { if (!F.unlocked || (F.ctx && F.ctx.state === 'suspended')) unlock(); };
    // iPhone and iPad Safari only let audio start on touchend or click, not touchstart or pointerdown: without these, a
    // reload that resumes straight into the game (no title-screen button pressed) stayed silent (Andy, Dec 2026).
    ['pointerdown', 'mousedown', 'keydown', 'touchstart', 'touchend', 'pointerup', 'click'].forEach(n => document.addEventListener(n, kick, { capture: true, passive: true }));
    // also try again when the page comes back from the browser's back/forward cache
    if (typeof root.addEventListener === 'function') root.addEventListener('pageshow', () => { if (F.unlocked && F.ctx && F.ctx.state === 'suspended') unlock(); });
    document.addEventListener('visibilitychange', onVisibility);
  }

  const API = {
    sfx, tick, configure, unlock, cue(c) { F.cueName = c || null; }, isRunning: () => !!(F.engine && F.ctx && F.ctx.state === 'running'),
    createEngine, Logic: { mulberry32, hash, mtof, normSettings, sliderGain, busGains, moodFor, MoodGovernor, rawMood, seasonIndex, spatial, VoiceLimiter, Scheduler, genSong, swingOffset, pickAmbient, sfxForUse, MOOD_IDS, MOOD_DEF, SEASON_DEF, DEFAULTS, EVENING_AT, RUSH_ON, RUSH_OFF, MODES, CH },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.GameAudio = API;
})(typeof window !== 'undefined' ? window : globalThis);
