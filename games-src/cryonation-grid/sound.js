/* Sound: everything synthesised with Web Audio (no files). A low drone under the colony, and short cues for each thing
 * the screen shows: dice clatter, a build thunk, coins ticking up, the AI's chime (colder as the game goes on), a
 * strike's boom, the Reckoning's crack. Starts on the first tap. */
(function (G) {
  'use strict';
  const S = G.CGSound = { on: true };
  let ac = null, master = null, drone = null, droneGain = null;
  try { S.on = localStorage.getItem('cg:sound') !== 'off'; } catch (e) { /* storage blocked */ }
  function ctx() {
    if (ac) return ac;
    const AC = G.AudioContext || G.webkitAudioContext; if (!AC) return null;
    ac = new AC(); master = ac.createGain(); master.gain.value = S.on ? 0.5 : 0; master.connect(ac.destination);
    return ac;
  }
  S.unlock = function () { const c = ctx(); if (c && c.state === 'suspended') c.resume(); if (c && !drone) startDrone(); };
  function startDrone() {
    const c = ac; droneGain = c.createGain(); droneGain.gain.value = 0.035; droneGain.connect(master); drone = [];
    for (const f of [55, 82.4, 110]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.04 + f / 5000; lg.gain.value = 0.7; lfo.connect(lg); lg.connect(o.frequency); o.connect(droneGain); o.start(); lfo.start(); drone.push(o); }
  }
  // the drone darkens as trust turns to doubt (0 warm .. 1 cold)
  S.mood = function (k) { if (!drone) return; drone.forEach((o, i) => o.frequency.setTargetAtTime([55, 82.4, 110][i] * (1 - k * 0.06 * (i + 1)), ac.currentTime, 1.5)); };
  function tone(freq, dur, type, vol, when, slide) {
    const c = ctx(); if (!c || !S.on) return;
    const t = c.currentTime + (when || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, when, hp) {
    const c = ctx(); if (!c || !S.on) return;
    const t = c.currentTime + (when || 0), n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800;
    src.buffer = buf; g.gain.value = vol; src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }
  S.play = function (k, x) {
    if (k === 'tap') tone(520, 0.05, 'triangle', 0.06);
    else if (k === 'pick') { tone(660, 0.06, 'triangle', 0.07); tone(880, 0.07, 'triangle', 0.05, 0.05); }
    else if (k === 'dice') { for (let i = 0; i < 7; i++) noise(0.04, 0.25, i * 0.055 + Math.random() * 0.02, 1500 + i * 200); tone(180, 0.12, 'square', 0.04, 0.4); }
    else if (k === 'land') { noise(0.08, 0.35, 0, 600); tone(140, 0.18, 'triangle', 0.22); }
    else if (k === 'build') { tone(98, 0.35, 'triangle', 0.3, 0, 60); noise(0.18, 0.25, 0.02, 300); tone(392, 0.12, 'sine', 0.06, 0.12); }
    else if (k === 'coin') tone(1200 + (x || 0) * 90, 0.07, 'sine', 0.06);
    else if (k === 'track') { tone(700 + (x || 0) * 60, 0.09, 'triangle', 0.06); }
    else if (k === 'ai') { const w = x == null ? 0 : x; tone(880 - w * 140, 0.5, 'sine', 0.08); tone(1320 - w * 260, 0.6, w > 1 ? 'square' : 'sine', 0.03, 0.12); }
    else if (k === 'strike') { tone(70, 1.1, 'sawtooth', 0.32, 0, 35); noise(0.9, 0.5, 0, 120); }
    else if (k === 'threat') { tone(220, 0.4, 'triangle', 0.1); tone(207, 0.5, 'triangle', 0.08, 0.2); }
    else if (k === 'fear') { tone(330, 0.5, 'sine', 0.08); tone(311, 0.7, 'sine', 0.07, 0.15); }
    else if (k === 'bad') { tone(196, 0.3, 'square', 0.06); tone(185, 0.4, 'square', 0.05, 0.12); }
    else if (k === 'good') { tone(523, 0.12, 'triangle', 0.08); tone(659, 0.12, 'triangle', 0.08, 0.09); tone(784, 0.2, 'triangle', 0.08, 0.18); }
    else if (k === 'crack') { for (let i = 0; i < 5; i++) noise(0.12, 0.6, i * 0.09, 2000 - i * 300); tone(60, 2, 'sawtooth', 0.25, 0.1, 30); }
    else if (k === 'over') { tone(220, 1.2, 'triangle', 0.18); tone(277, 1.2, 'triangle', 0.14, 0.3); tone(330, 1.6, 'triangle', 0.12, 0.6); }
  };
  S.set = function (on) { S.on = on; try { localStorage.setItem('cg:sound', on ? 'on' : 'off'); } catch (e) { /* blocked */ } if (master) master.gain.value = on ? 0.5 : 0; };
  G.addEventListener && G.addEventListener('pointerdown', S.unlock, { passive: true });
})(window);
