/* Chicken Math: sound. Everything is made with Web Audio as it plays: no sound files, nothing from the network.
 * It starts on the first tap (the browser's autoplay rule), and the menu has an on/off button and a volume slider,
 * saved under "cm:sound". Default: on, at 50%.
 *
 * What you hear, and what makes it:
 *   the yard     day: soft birdsong, a breeze and the odd cluck; winter: just the wind and a rare bird;
 *                night (while the night plays on the lot): crickets and a low, uneasy hum
 *   cues         a hen clucks when you tap her (a rooster crows a little, a duck quacks, a drake rasps, a chick
 *                peeps); the rooster crows at the start of every season; coins when you sell or buy; a market's
 *                bustle when you drive in; a hammer when you build; the morning's eggs as one tally, however many;
 *                a predator calls as it comes in (fox yip, owl hoot, hawk screech, snake hiss, raccoon or possum
 *                chitter), then a fence or net thuds, a lock rattles, a trap snaps, or a low sad note for a bird
 *                lost; a hatch cracks and peeps; the fair claps, with a fanfare for your ribbons; a tune at the end.
 *   chores       (chores.js plays these) an egg into the basket plips, a wobbling egg cracks; a broom, a scrub
 *                or straw swishes, the waterer splashes; and a perfect job sparkles.
 *   fair games   (fair-games.js plays these) a fairground organ's little run as a game starts, a pop and a chime for
 *                an egg or a hen found, a soft thud for a miss, and a tada at the end (brighter for +2).
 *
 * It reads the game, never changes it: ui.js passes each new state (CMSound.take) and each news line it shows
 * (CMSound.news); taps on birds are heard here directly. Every cue has a minimum gap and a few at most sound at
 * once, so twenty eggs or a run of rival news never pile up. CMSound.count[cue] counts cue calls (for the tests). */
(function (G) {
  'use strict';
  const KEY = 'cm:sound';
  const S = G.CMSound = { on: true, vol: 0.5, ctx: null, count: {} };
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v) { S.on = v.on !== false; if (typeof v.vol === 'number') S.vol = Math.max(0, Math.min(1, v.vol)); } } catch (e) { /* storage blocked */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ on: S.on, vol: S.vol })); } catch (e) { /* blocked */ } }

  let ac = null, master = null, cueBus = null, ambBus = null, amb = null;
  const level = () => (S.on ? S.vol : 0);
  function ctx() {
    if (ac) return ac;
    const AC = G.AudioContext || G.webkitAudioContext; if (!AC) return null;
    try {
      ac = new AC();
      master = ac.createGain(); master.gain.value = level();
      const lim = ac.createDynamicsCompressor();               // a soft safety net: stacked cues never clip
      lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.2;
      master.connect(lim); lim.connect(ac.destination);
      cueBus = ac.createGain(); cueBus.gain.value = 1; cueBus.connect(master);
      ambBus = ac.createGain(); ambBus.gain.value = 1; ambBus.connect(master);
      S.ctx = ac;
    } catch (e) { ac = null; return null; }
    return ac;
  }
  S.masterGain = () => (master ? master.gain.value : level());
  function applyLevel() { if (!master) return; try { master.gain.cancelScheduledValues(0); } catch (e) { /* */ } master.gain.value = level(); }
  S.set = function (on) { S.on = !!on; save(); applyLevel(); if (S.on) S.unlock(); };
  S.setVol = function (v) { S.vol = Math.max(0, Math.min(1, +v || 0)); save(); applyLevel(); };
  S.unlock = function () {
    const c = ctx(); if (!c) return;
    if (c.state === 'suspended' && !document.hidden) { try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* */ } }
    if (!amb) startAmb();
  };

  // ---------- building blocks (each takes a context and a destination, so they render offline too) ----------
  const NB = new WeakMap();
  function noiseBuf(c) {
    let b = NB.get(c); if (b) return b;
    const n = Math.floor(c.sampleRate * 2); b = c.createBuffer(1, n, c.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    NB.set(c, b); return b;
  }
  function env(g, t, a, peak, d, hold) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    if (hold) g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + (hold || 0) + d);
  }
  // a tone: o = { type, f, f2 (glide to), dur, vol, a (attack), bp/lp (filter freq), q, vib, vibHz }
  function tone(c, out, t, o) {
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || o.dur));
    let node = osc;
    if (o.bp || o.lp) { const f = c.createBiquadFilter(); f.type = o.bp ? 'bandpass' : 'lowpass'; f.frequency.value = o.bp || o.lp; f.Q.value = o.q || (o.bp ? 2 : 0.7); node.connect(f); node = f; }
    if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vibHz || 6; lg.gain.value = o.vib; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + o.dur + 0.05); }
    env(g, t, o.a || 0.008, o.vol, o.dur - (o.a || 0.008), o.hold);
    node.connect(g); g.connect(out); osc.start(t); osc.stop(t + o.dur + (o.hold || 0) + 0.05);
  }
  // a noise burst: o = { dur, vol, a, type ('bandpass' | 'highpass' | 'lowpass'), f, f2, q }
  function noise(c, out, t, o) {
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noiseBuf(c); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur); f.Q.value = o.q || 1;
    env(g, t, o.a || 0.003, o.vol, o.dur - (o.a || 0.003), o.hold);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t, Math.random() * 1.5); src.stop(t + o.dur + (o.hold || 0) + 0.05);
  }
  const R = (a, b) => a + Math.random() * (b - a);

  // ---------- the cues: each returns how long it lasts ----------
  const CUE = {
    cluck(c, o, t, x) {           // bok, bok, b-gawk: a hen talking to herself
      const n = x && x.soft ? 2 : 3, base = R(300, 360), v = (x && x.vol) || (x && x.soft ? 0.16 : 0.24);
      for (let i = 0; i < n; i++) {
        const at = t + i * R(0.13, 0.17), last = i === n - 1 && n > 2;
        tone(c, o, at, { type: 'sawtooth', f: base * (last ? 1.35 : 1), f2: base * (last ? 1.0 : 0.78), dur: last ? 0.16 : 0.08, vol: v, bp: 950, q: 2.5 });
        noise(c, o, at, { dur: 0.025, vol: v * 0.5, f: 1800, q: 1.5 });
      }
      return n * 0.16 + 0.1;
    },
    crow(c, o, t, x) {            // cock-a-doodle-doo
      const v = (x && x.vol) || 0.22, osc = c.createOscillator(), f = c.createBiquadFilter(), f2 = c.createBiquadFilter(), g = c.createGain();
      osc.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.4; f2.type = 'lowpass'; f2.frequency.value = 3200;
      const segs = [[0, 0.11, 520, 600], [0.15, 0.09, 600, 570], [0.28, 0.24, 640, 720], [0.56, 0.62, 760, 520]];
      osc.frequency.setValueAtTime(520, t); g.gain.setValueAtTime(0.0001, t);
      for (const [s, d, a, b] of segs) {
        osc.frequency.setValueAtTime(a, t + s); osc.frequency.exponentialRampToValueAtTime(b, t + s + d);
        g.gain.setValueAtTime(0.0001, t + s); g.gain.exponentialRampToValueAtTime(v, t + s + 0.025);
        g.gain.setValueAtTime(v, t + s + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + s + d);
      }
      const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 7; lg.gain.value = 14; l.connect(lg); lg.connect(osc.frequency);
      osc.connect(f); f.connect(f2); f2.connect(g); g.connect(o); osc.start(t); l.start(t); osc.stop(t + 1.25); l.stop(t + 1.25);
      return 1.25;
    },
    rooster(c, o, t) {            // a rooster you tap: a short, half crow
      tone(c, o, t, { type: 'sawtooth', f: 560, f2: 640, dur: 0.12, vol: 0.18, bp: 1250, q: 1.4 });
      tone(c, o, t + 0.16, { type: 'sawtooth', f: 680, f2: 520, dur: 0.34, vol: 0.18, bp: 1250, q: 1.4, vib: 12, vibHz: 7 });
      return 0.55;
    },
    quack(c, o, t) {              // a duck: quack, quack
      for (let i = 0; i < 2; i++) { const at = t + i * 0.22; tone(c, o, at, { type: 'sawtooth', f: 330, f2: 250, dur: 0.15, vol: 0.3, bp: 1150, q: 4, a: 0.012 }); tone(c, o, at, { type: 'square', f: 165, f2: 125, dur: 0.15, vol: 0.05, lp: 700 }); }
      return 0.45;
    },
    drake(c, o, t) {              // a drake: one low, raspy rhaeb
      tone(c, o, t, { type: 'sawtooth', f: 200, f2: 170, dur: 0.24, vol: 0.3, bp: 800, q: 3, a: 0.02 });
      noise(c, o, t, { dur: 0.22, vol: 0.1, f: 900, q: 2, a: 0.02 });
      return 0.3;
    },
    peep(c, o, t, x) {            // a chick: peep peep
      const n = (x && x.n) || 2;
      for (let i = 0; i < n; i++) tone(c, o, t + i * R(0.11, 0.15), { type: 'sine', f: R(2900, 3300), f2: R(3600, 4000), dur: 0.07, vol: 0.09, glide: 0.05 });
      return n * 0.15 + 0.05;
    },
    tally(c, o, t, x) {           // the morning's eggs: a few soft plops climbing, however many were laid
      const n = Math.max(1, Math.min(5, Math.ceil(((x && x.n) || 1) / 4)));
      for (let i = 0; i < n; i++) tone(c, o, t + i * 0.09, { type: 'sine', f: 520 + i * 70, f2: 190 + i * 25, dur: 0.09, vol: 0.2, glide: 0.06 });
      tone(c, o, t + n * 0.09 + 0.02, { type: 'triangle', f: 1046, dur: 0.3, vol: 0.06 });
      return n * 0.09 + 0.35;
    },
    coin(c, o, t, x) {            // selling: a bright two-note clink; buying: the same, a step lower
      const k = x && x.buy ? 0.75 : 1;
      tone(c, o, t, { type: 'sine', f: 1318 * k, dur: 0.12, vol: 0.12 });
      tone(c, o, t + 0.06, { type: 'sine', f: 1976 * k, dur: 0.22, vol: 0.1 });
      tone(c, o, t + 0.06, { type: 'triangle', f: 3952 * k, dur: 0.08, vol: 0.02 });
      return 0.3;
    },
    bustle(c, o, t) {             // driving into market: a crowd's murmur, a cart, a cluck
      noise(c, o, t, { dur: 1.6, vol: 0.09, f: 600, q: 0.8, a: 0.35, hold: 0.4 });
      for (let i = 0; i < 7; i++) tone(c, o, t + R(0.1, 1.2), { type: 'triangle', f: R(150, 260), f2: R(140, 240), dur: R(0.12, 0.25), vol: 0.035, lp: 900 });
      CUE.cluck(c, o, t + 0.7, { soft: true });
      for (let i = 0; i < 3; i++) noise(c, o, t + 0.2 + i * 0.12, { dur: 0.05, vol: 0.05, f: 400, q: 2 });
      return 1.9;
    },
    hammer(c, o, t) {             // building: tap, tap, tock
      for (let i = 0; i < 3; i++) {
        const at = t + i * 0.17, hard = i === 2;
        noise(c, o, at, { dur: 0.06, vol: hard ? 0.22 : 0.16, type: 'lowpass', f: 1800 });
        tone(c, o, at, { type: 'sine', f: hard ? 170 : 220, f2: 90, dur: 0.1, vol: hard ? 0.22 : 0.15 });
        tone(c, o, at, { type: 'triangle', f: 1240, dur: 0.05, vol: 0.03 });
      }
      return 0.55;
    },
    fox(c, o, t) {                // two sharp yips
      for (let i = 0; i < 2; i++) { const at = t + i * 0.24; tone(c, o, at, { type: 'sawtooth', f: 800, f2: 1300, glide: 0.04, dur: 0.12, vol: 0.28, bp: 1400, q: 2 }); }
      return 0.42;
    },
    owl(c, o, t) {                // hoo ... hoo-hoo
      [[0, 0.32], [0.48, 0.14], [0.66, 0.36]].forEach(([s, d]) => tone(c, o, t + s, { type: 'sine', f: 390, f2: 360, dur: d, vol: 0.16, a: 0.05, lp: 900 }));
      return 1.1;
    },
    hawk(c, o, t) {               // a high, falling screech
      tone(c, o, t, { type: 'sawtooth', f: 2600, f2: 1500, dur: 0.6, vol: 0.2, bp: 2400, q: 3, vib: 60, vibHz: 18, a: 0.03 });
      noise(c, o, t, { dur: 0.55, vol: 0.08, f: 3000, q: 3, a: 0.03 });
      return 0.65;
    },
    snake(c, o, t) {              // a hiss that swells and fades
      noise(c, o, t, { dur: 0.75, vol: 0.12, type: 'highpass', f: 3500, a: 0.2 });
      return 0.8;
    },
    raccoon(c, o, t, x) {         // a quick chitter (a possum's is lower)
      const lo = x && x.lo ? 0.6 : 1;
      for (let i = 0; i < 9; i++) tone(c, o, t + i * 0.045 + R(0, 0.01), { type: 'square', f: R(1300, 1700) * lo, f2: R(900, 1100) * lo, dur: 0.035, vol: 0.13, bp: 1500 * lo, q: 3 });
      return 0.5;
    },
    thud(c, o, t) {               // a fence or netting holds
      tone(c, o, t, { type: 'sine', f: 110, f2: 50, dur: 0.3, vol: 0.28 });
      noise(c, o, t, { dur: 0.12, vol: 0.18, type: 'lowpass', f: 600 });
      return 0.35;
    },
    rattle(c, o, t) {             // a lock holds: the door rattles
      for (let i = 0; i < 6; i++) { const at = t + i * 0.06 + R(0, 0.015); noise(c, o, at, { dur: 0.03, vol: 0.14, f: R(2500, 3400), q: 6 }); tone(c, o, at, { type: 'square', f: R(700, 900), dur: 0.025, vol: 0.02, lp: 2000 }); }
      tone(c, o, t + 0.4, { type: 'sine', f: 140, f2: 80, dur: 0.15, vol: 0.18 });
      return 0.6;
    },
    snap(c, o, t) {               // a trap snaps shut
      noise(c, o, t, { dur: 0.04, vol: 0.35, f: 2500, q: 1 });
      tone(c, o, t + 0.01, { type: 'sine', f: 160, f2: 70, dur: 0.2, vol: 0.3 });
      return 0.25;
    },
    lost(c, o, t) {               // a bird lost: two low notes, falling
      tone(c, o, t, { type: 'triangle', f: 220, dur: 0.7, vol: 0.18, lp: 900, a: 0.04 });
      tone(c, o, t + 0.55, { type: 'triangle', f: 174.6, dur: 1.1, vol: 0.18, lp: 800, a: 0.05 });
      return 1.7;
    },
    hatch(c, o, t) {              // crack, crack, then peeps
      for (let i = 0; i < 3; i++) noise(c, o, t + i * 0.12 + R(0, 0.03), { dur: 0.025, vol: 0.22, f: R(2800, 4200), q: 3 });
      CUE.peep(c, o, t + 0.45, { n: 3 });
      return 0.95;
    },
    broody(c, o, t) {             // a broody hen's low churr
      const osc = c.createOscillator(), g = c.createGain(), am = c.createOscillator(), ag = c.createGain(), trem = c.createGain(), f = c.createBiquadFilter();
      osc.type = 'sawtooth'; osc.frequency.value = 190; f.type = 'lowpass'; f.frequency.value = 700; am.frequency.value = 28; ag.gain.value = 0.5; trem.gain.value = 0.5;
      env(g, t, 0.05, 0.2, 0.45); am.connect(ag); ag.connect(trem.gain);
      osc.connect(f); f.connect(trem); trem.connect(g); g.connect(o); osc.start(t); am.start(t); osc.stop(t + 0.55); am.stop(t + 0.55);
      return 0.55;
    },
    bell(c, o, t) {               // news worth a look: the fair is coming, more land
      tone(c, o, t, { type: 'sine', f: 880, dur: 0.6, vol: 0.12 }); tone(c, o, t, { type: 'sine', f: 2200, dur: 0.3, vol: 0.03 });
      tone(c, o, t + 0.15, { type: 'sine', f: 1320, dur: 0.7, vol: 0.09 });
      return 0.9;
    },
    applause(c, o, t) {           // the fair's crowd: a swell of claps
      for (let i = 0; i < 70; i++) { const at = t + Math.pow(Math.random(), 0.8) * 1.6; noise(c, o, at, { dur: 0.02, vol: 0.22 * (1 - (at - t) / 2.2), f: R(1200, 2600), q: 1.2 }); }
      return 1.75;
    },
    fanfare(c, o, t) {            // your ribbons: ta-ta-ta-taaa
      [[0, 523.3, 0.12], [0.14, 659.3, 0.12], [0.28, 784, 0.12], [0.42, 1046.5, 0.6]].forEach(([s, f, d]) => {
        tone(c, o, t + s, { type: 'sawtooth', f, dur: d, vol: 0.1, lp: 2200 });
        tone(c, o, t + s, { type: 'triangle', f: f / 2, dur: d, vol: 0.06 });
      });
      return 1.1;
    },
    eggpick(c, o, t) {            // an egg into the basket: a soft wooden plip
      tone(c, o, t, { type: 'sine', f: 880, f2: 1320, glide: 0.04, dur: 0.07, vol: 0.13 });
      noise(c, o, t, { dur: 0.03, vol: 0.05, f: 2400, q: 2 });
      return 0.1;
    },
    crack(c, o, t) {              // an egg left too long: a dry crack and a little splat
      for (let i = 0; i < 3; i++) noise(c, o, t + i * 0.035, { dur: 0.02, vol: 0.2 - i * 0.04, f: R(2600, 3800), q: 4 });
      tone(c, o, t + 0.1, { type: 'sine', f: 240, f2: 120, dur: 0.12, vol: 0.12, lp: 700 });
      return 0.25;
    },
    sweep(c, o, t) {              // a broom stroke, a scrub or a forkful of straw: a short soft swish
      noise(c, o, t, { dur: 0.12, vol: 0.08, f: R(1400, 2200), q: 0.9, a: 0.02 });
      return 0.14;
    },
    splash(c, o, t) {             // the waterer rinsed (and the crew's hose): a bubbly splash
      noise(c, o, t, { dur: 0.25, vol: 0.09, f: 700, q: 0.7, a: 0.01 });
      for (let i = 0; i < 3; i++) tone(c, o, t + 0.04 + i * 0.05, { type: 'sine', f: R(500, 900), f2: R(1100, 1600), glide: 0.04, dur: 0.05, vol: 0.05 });
      return 0.3;
    },
    sparkle(c, o, t) {            // a perfect job: three bright chimes up
      [1568, 2093, 2637].forEach((f, i) => tone(c, o, t + i * 0.08, { type: 'sine', f, dur: 0.35, vol: 0.07 }));
      return 0.6;
    },
    fgstart(c, o, t) {            // a fair game starts: a fairground organ's quick run up
      [392, 523.3, 659.3, 784].forEach((f, i) => { tone(c, o, t + i * 0.07, { type: 'square', f, dur: 0.09, vol: 0.05, lp: 1800 }); tone(c, o, t + i * 0.07, { type: 'triangle', f: f / 2, dur: 0.09, vol: 0.05 }); });
      return 0.4;
    },
    fgfind(c, o, t) {             // an egg or a hidden hen found: a pop and a bright chime
      noise(c, o, t, { dur: 0.04, vol: 0.12, f: 1500, q: 1.5 });
      tone(c, o, t + 0.02, { type: 'sine', f: 1046.5, f2: 1568, glide: 0.06, dur: 0.18, vol: 0.1 });
      return 0.22;
    },
    fgmiss(c, o, t) {             // a miss: a soft thud in the straw
      tone(c, o, t, { type: 'sine', f: 180, f2: 110, dur: 0.12, vol: 0.12, lp: 500 });
      noise(c, o, t, { dur: 0.06, vol: 0.05, f: 600, q: 0.8 });
      return 0.15;
    },
    fgdone(c, o, t, x) {          // a fair game over: ta-da (brighter for full points)
      const n = x && x.good ? [523.3, 784, 1046.5] : [440, 523.3, 659.3];
      n.forEach((f, i) => tone(c, o, t + i * 0.11, { type: 'triangle', f, dur: i === 2 ? 0.45 : 0.12, vol: 0.11, lp: 2600 }));
      return 0.7;
    },
    end(c, o, t, x) {             // the last season: a little tune, brighter if you won
      const win = x && x.win, notes = win ? [523.3, 659.3, 784, 1046.5, 784, 1046.5] : [440, 523.3, 659.3, 587.3, 523.3, 440];
      notes.forEach((f, i) => tone(c, o, t + i * 0.2, { type: 'triangle', f, dur: i === notes.length - 1 ? 0.7 : 0.24, vol: 0.12, lp: 2500 }));
      return notes.length * 0.2 + 0.6;
    }
  };
  // the new visitors and the farm's own animals
  CUE.rat = (c, o, t) => {         // squeak-squeak, high and thin, with a scrabble of claws
    for (let i = 0; i < 3; i++) tone(c, o, t + i * 0.11, { type: 'sine', f: R(3400, 3900), f2: R(4300, 4800), dur: 0.05, vol: 0.07, glide: 0.04 });
    noise(c, o, t + 0.05, { dur: 0.28, vol: 0.05, f: 3800, q: 3 });
    return 0.4;
  };
  CUE.weasel = (c, o, t) => {      // a dry, fast chitter
    for (let i = 0; i < 6; i++) { tone(c, o, t + i * 0.055, { type: 'square', f: R(1700, 2100), f2: R(1400, 1600), dur: 0.03, vol: 0.05, bp: 2000, q: 3 }); noise(c, o, t + i * 0.055, { dur: 0.02, vol: 0.04, f: 3000, q: 2 }); }
    return 0.4;
  };
  CUE.stray = (c, o, t) => {       // a big dog: two deep barks
    for (let i = 0; i < 2; i++) { const at = t + i * 0.3; tone(c, o, at, { type: 'sawtooth', f: 260, f2: 150, dur: 0.16, vol: 0.28, bp: 600, q: 1.6, a: 0.01 }); noise(c, o, at, { dur: 0.12, vol: 0.12, f: 700, q: 1.2 }); }
    return 0.65;
  };
  CUE.bark = (c, o, t) => {        // your dog: a brighter woof-woof-woof as he chases it off
    for (let i = 0; i < 3; i++) { const at = t + i * 0.17; tone(c, o, at, { type: 'sawtooth', f: 520, f2: 330, dur: 0.1, vol: 0.22, bp: 1000, q: 1.8, a: 0.008 }); noise(c, o, at, { dur: 0.06, vol: 0.08, f: 1400, q: 1.4 }); }
    return 0.55;
  };
  CUE.meow = (c, o, t) => {        // the barn cat: a short mrr-ow
    tone(c, o, t, { type: 'sawtooth', f: 520, f2: 820, dur: 0.18, vol: 0.12, bp: 1400, q: 3 });
    tone(c, o, t + 0.18, { type: 'sawtooth', f: 820, f2: 480, dur: 0.26, vol: 0.12, bp: 1400, q: 3 });
    return 0.5;
  };
  CUE.creak = (c, o, t) => {       // a defence gives way: a splintering crack and a creak
    noise(c, o, t, { dur: 0.09, vol: 0.22, f: 1500, q: 0.8 });
    tone(c, o, t + 0.08, { type: 'sawtooth', f: 180, f2: 110, dur: 0.4, vol: 0.08, bp: 420, q: 6, vib: 18, vibHz: 22 });
    return 0.55;
  };
  CUE.mend = (c, o, t) => {        // a repair: three taps of the hammer and a bright ping
    for (let i = 0; i < 3; i++) noise(c, o, t + i * 0.12, { dur: 0.04, vol: 0.18, f: 2200, q: 2 });
    tone(c, o, t + 0.4, { type: 'triangle', f: 1318.5, dur: 0.25, vol: 0.07 });
    return 0.7;
  };
  const PRED_CUE = { fox: 'fox', owl: 'owl', hawk: 'hawk', snake: 'snake', raccoon: 'raccoon', possum: 'possum', rat: 'rat', weasel: 'weasel', stray: 'stray' };
  CUE.possum = (c, o, t) => CUE.raccoon(c, o, t, { lo: true });
  // the shortest gap between two of one cue, in seconds
  const GAP = { cluck: 0.35, rooster: 0.6, quack: 0.45, drake: 0.4, peep: 0.25, coin: 0.09, tally: 1.5, hammer: 0.5, bustle: 3, crow: 2, lost: 1.6, hatch: 1, applause: 2, fanfare: 2, end: 3, bell: 1, broody: 0.8, eggpick: 0.06, crack: 0.2, sparkle: 1, sweep: 0.08, splash: 0.15, rat: 0.6, weasel: 0.6, stray: 0.8, bark: 0.8, meow: 1, creak: 0.4, mend: 0.5, fgstart: 1, fgfind: 0.06, fgmiss: 0.08, fgdone: 1 };
  const last = {};
  let busyUntil = [];
  const now = () => (G.performance ? performance.now() : Date.now()) / 1000;
  // play a cue (counted even when silent or there is no audio: the count is what the game asked for)
  S.play = function (k, x, delay) {
    if (!CUE[k]) return false;
    const n = now(), gap = GAP[k] != null ? GAP[k] : 0.25;
    if (last[k] != null && n - last[k] < gap) return false;
    last[k] = n;
    S.count[k] = (S.count[k] || 0) + 1;
    const c = ac; if (!c || !S.on || S.vol <= 0 || c.state === 'closed') return true;
    busyUntil = busyUntil.filter(u => u > n);
    if (busyUntil.length >= 4) return true;           // a few at once at most: the rest are dropped, never queued
    try { let out = cueBus; if (x && x.gain) { out = c.createGain(); out.gain.value = x.gain; out.connect(cueBus); } const d = CUE[k](c, out, c.currentTime + 0.02 + (delay || 0), x || {}); busyUntil.push(n + (delay || 0) + Math.min(d, 1)); } catch (e) { /* never let sound break the game */ }
    return true;
  };
  // later, without piling up: one timer, dropped if the page is hidden
  function later(ms, k, x) { setTimeout(() => { if (!document.hidden) S.play(k, x); }, ms); }

  // ---------- the yard: day, night, winter ----------
  function startAmb() {
    const c = ac; if (!c) return;
    try {
      const src = c.createBufferSource(); src.buffer = noiseBuf(c); src.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
      const bed = c.createGain(); bed.gain.value = 0.0001;
      src.connect(lp); lp.connect(bed); bed.connect(ambBus); src.start();
      const hum = c.createGain(); hum.gain.value = 0.0001; hum.connect(ambBus);
      const oscs = [65.4, 98.3, 103.8].map((f, i) => { const o = c.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = f; const g = c.createGain(); g.gain.value = i === 2 ? 0.25 : 0.5; o.connect(g); g.connect(hum); o.start(); return o; });
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 0.006; lfo.connect(lg); lg.connect(hum.gain); lfo.start();
      amb = { bed, lp, hum, oscs, mode: '', next: 0 };
      setInterval(ambTick, 250);
    } catch (e) { amb = null; }
  }
  function mode() {
    const ui = G.CM_UI; if (!ui || !ui.S || !ui.S.st) return 'off';
    const app = document.getElementById('app'); if (app && app.hidden) return 'off';
    if (ui.U && ui.U.night) return 'night';
    return (ui.S.st.t % 4) === 3 ? 'winter' : 'day';
  }
  const AMB = { off: { bed: 0.0001, lp: 400, hum: 0.0001 }, day: { bed: 0.012, lp: 700, hum: 0.0001 }, winter: { bed: 0.02, lp: 380, hum: 0.0001 }, night: { bed: 0.006, lp: 300, hum: 0.014 } };
  function ambTick() {
    const c = ac; if (!c || !amb || c.state !== 'running') return;
    const m = mode(), t = c.currentTime;
    if (m !== amb.mode) {
      amb.mode = m; const p = AMB[m];
      amb.bed.gain.setTargetAtTime(p.bed, t, 1.2); amb.lp.frequency.setTargetAtTime(p.lp, t, 1.2); amb.hum.gain.setTargetAtTime(p.hum, t, 1.5);
      amb.next = t + 1;
    }
    if (!S.on || m === 'off' || t < amb.next) return;
    const o = ambBus;
    if (m === 'day') {
      if (Math.random() < 0.85) chirp(c, o, t); else CUE.cluck(c, o, t, { soft: true, vol: 0.04 });
      amb.next = t + R(2.5, 7);
    } else if (m === 'winter') {
      if (Math.random() < 0.5) chirp(c, o, t, 0.5);
      amb.next = t + R(8, 16);
    } else if (m === 'night') {
      crickets(c, o, t);
      amb.next = t + R(0.9, 2.2);
    }
  }
  function chirp(c, o, t, k) {           // a small bird: two to four quick whistles
    const n = 2 + Math.floor(Math.random() * 3), f = R(2600, 4200), v = 0.018 * (k || 1);
    for (let i = 0; i < n; i++) tone(c, o, t + i * R(0.08, 0.13), { type: 'sine', f: f * R(0.95, 1.1), f2: f * R(1.15, 1.4), glide: 0.05, dur: 0.07, vol: v });
  }
  function crickets(c, o, t) {           // a cricket's trill: a few fast pulses
    const f = R(4300, 4700), n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) tone(c, o, t + i * 0.055, { type: 'sine', f, dur: 0.035, vol: 0.012 });
  }
  // ---------- what the game does ----------
  const myCash = st => (st && st.farms && st.farms[0] ? st.farms[0].cash : 0);
  // a new state from ui.js: the player's own daytime actions sound straight away
  S.take = function (oldSt, newSt, fromMe) {
    try {
      if (!fromMe || !oldSt || !newSt) return;
      const fresh = newSt.ev.filter(e => e.n > oldSt.evN && e.f === 0);
      const kinds = new Set(fresh.map(e => e.k));
      const d = myCash(newSt) - myCash(oldSt);
      if (kinds.has('build')) S.play('hammer');
      else if (kinds.has('go')) S.play('bustle');
      else if (d > 0) S.play('coin');
      else if (d < 0) S.play('coin', { buy: true });
      if (kinds.has('pet')) S.play('cluck', { soft: true });
      if (kinds.has('mother') || kinds.has('sit') || kinds.has('school')) S.play('peep');
    } catch (e) { /* sound never breaks the game */ }
  };
  // a news line as ui.js shows it (the night on the lot, the season, the fair, rivals' big moments)
  S.news = function (e) {
    try {
      if (!e || !e.k) return;
      const mine = e.f === 0, ui = G.CM_UI;
      switch (e.k) {
        case 'season': S.play('crow', { vol: (e.t % 4) === 3 ? 0.14 : 0.22 }); break;
        case 'fairsoon': case 'land': S.play('bell'); break;
        case 'milestone': case 'fixed': if (mine) S.play('fanfare'); break;   // a milestone, a run-down farm fixed
        case 'buyfarm': if (mine) S.play('bell'); break;
        case 'fair': {
          S.play('applause');
          const st = ui && ui.S && ui.S.st, F = st && st.farms[0];
          if (F && F.ribbons.some(r => r.t === e.t)) later(900, 'fanfare');
          break;
        }
        case 'over': {
          const st = ui && ui.S && ui.S.st, rows = st && st.final;
          S.play('end', { win: !!(rows && rows[0] && rows[0].f === 0) });
          break;
        }
        case 'pred': {
          const k = PRED_CUE[e.pred]; if (k) S.play(k, mine ? null : { gain: 0.5 });   // a rival's, softer: it is down the road
          if (!mine) break;
          // the outcome lands when the predator reaches the end of its walk on the lot
          const fast = (() => { try { return JSON.parse(localStorage.getItem('cm.fast') || 'false'); } catch (x) { return false; } })();
          const step = fast ? 140 : 300;
          const pts = e.sky || e.inside ? 2 : 2 + (e.path || []).length + (e.at && (e.res === 'ate' || e.res === 'dog' || e.res === 'watch') ? 1 : 0) + (e.res === 'nothing' ? 1 : 0);
          const ms = 60 + (pts - 1) * step + 40;
          if (ui && ui.U && ui.U.skip) break;
          if (e.res === 'fence' || e.res === 'net') later(ms, 'thud');
          else if (e.res === 'lock') later(ms, 'rattle');
          else if (e.res === 'trap') later(ms, 'snap');
          else if (e.res === 'ate' && e.who && e.who.length) later(ms, 'lost');
          else if (e.res === 'dog') later(ms, 'bark');
          else if (e.res === 'cat') later(ms, 'meow');
          if (e.broke) later(ms + 250, 'creak');
          break;
        }
        case 'dog': if (mine) S.play('bark'); break;
        case 'cat': if (mine) S.play('meow'); break;
        case 'lay': if (mine && e.eggs) S.play('tally', { n: e.eggs }); break;
        case 'hatch': if (mine && e.n) S.play('hatch'); break;
        case 'broody': if (mine) S.play('broody'); break;
        case 'hunger': case 'ill': case 'cold': case 'crowd': case 'old': if (mine && e.who && e.who.length) S.play('lost'); break;
      }
    } catch (x) { /* sound never breaks the game */ }
  };
  // a tap on a bird: she answers
  function birdTap(id) {
    const ui = G.CM_UI, st = ui && ui.S && ui.S.st; if (!st || (ui.U && ui.U.night)) return;
    const b = st.farms[0].birds.find(x => x.id === id); if (!b) return;
    const CM = G.CM, stage = CM && CM.stageOf ? CM.stageOf(b) : (b.s === 'c' ? 'chick' : b.s === 'r' ? 'rooster' : 'hen');
    const duck = CM && CM.isDuck ? CM.isDuck(b) : b.b === 'duck';
    if (stage === 'chick') S.play('peep');
    else if (duck) S.play(b.s === 'r' ? 'drake' : 'quack');
    else if (b.s === 'r') S.play('rooster');
    else S.play('cluck');
  }

  // ---------- the menu: on/off and volume ----------
  S.menuHtml = function () {
    return `<div class="sndrow"><button class="btn" data-snd="toggle" type="button" aria-pressed="${S.on}">Sound: ${S.on ? 'on' : 'off'}</button>`
      + `<label class="sndvol">Volume <input type="range" min="0" max="100" step="5" value="${Math.round(S.vol * 100)}" data-snd="vol" aria-label="Sound volume"></label></div>`;
  };
  function addStyle() {
    if (!document.head || document.getElementById('cm-sound-css')) return;
    const s = document.createElement('style'); s.id = 'cm-sound-css';
    s.textContent = '.sndrow{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.sndrow .btn{flex:0 0 auto}.sndvol{display:flex;gap:8px;align-items:center;flex:1 1 140px;font-weight:700}.sndvol input{flex:1;min-width:90px;accent-color:#b5452b}';
    document.head.appendChild(s);
  }

  // ---------- listeners ----------
  if (G.addEventListener) {
    const unlock = () => S.unlock();
    G.addEventListener('pointerdown', unlock, { passive: true, capture: true });
    G.addEventListener('touchstart', unlock, { passive: true, capture: true });
    G.addEventListener('keydown', unlock, { capture: true });
    document.addEventListener('click', e => {
      const t = e.target && e.target.closest ? e.target.closest('[data-snd],[data-a="bird"]') : null; if (!t) return;
      if (t.dataset.snd === 'toggle') { S.set(!S.on); t.textContent = `Sound: ${S.on ? 'on' : 'off'}`; t.setAttribute('aria-pressed', String(S.on)); if (S.on) S.play('cluck', { soft: true }); }
      else if (t.dataset.a === 'bird') { const id = +t.dataset.id; if (id === id) birdTap(id); }
    }, true);
    document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.snd === 'vol') S.setVol(+t.value / 100); });
    document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.snd === 'vol') { S.setVol(+t.value / 100); S.play('coin'); } });
    document.addEventListener('visibilitychange', () => {
      if (!ac) return;
      try { const p = document.hidden ? ac.suspend() : ac.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* */ }
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addStyle); else addStyle();
  }

  // ---------- for checking by ear without ears: render one cue offline at full volume ----------
  const AMBFX = { chirp: (c, o, t) => { chirp(c, o, t); return 0.5; }, crickets: (c, o, t) => { crickets(c, o, t); return 0.3; } };
  S.CUES = Object.keys(CUE);
  S.render = function (k, x, secs) {
    const O = G.OfflineAudioContext || G.webkitOfflineAudioContext; if (!O || !(CUE[k] || AMBFX[k])) return Promise.resolve(null);
    const sr = 44100, c = new O(1, Math.ceil(sr * (secs || 3)), sr);
    const d = (CUE[k] || AMBFX[k])(c, c.destination, 0.01, x || {});
    return c.startRendering().then(buf => ({ k, d, sr, data: buf.getChannelData(0) }));
  };
})(window);
