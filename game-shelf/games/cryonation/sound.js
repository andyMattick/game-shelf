/* Sound: a few tones synthesised with Web Audio, plus placeholder hooks for the voiced lines and stings a sound
 * designer will replace (CNSound.hook(id): every narrative line and event names one; today it plays a short tone
 * and records the id in CNSound.played, so a tester can check which hooks fired). Starts on the first tap, and
 * plays through the iPhone silent switch (an <audio> element primes the session as "playback"). */
(function (G) {
  'use strict';
  const S = G.CNSound = { on: true, played: [] };
  let ac = null, master = null, drone = null;
  try { S.on = localStorage.getItem('cn:sound') !== 'off'; } catch (e) { /* storage blocked */ }
  function ctx() {
    if (ac) return ac;
    const AC = G.AudioContext || G.webkitAudioContext; if (!AC) return null;
    ac = new AC(); master = ac.createGain(); master.gain.value = S.on ? 0.5 : 0; master.connect(ac.destination);
    try { const a = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='); a.setAttribute('playsinline', ''); a.play().catch(() => {}); } catch (e) { /* no audio element */ }
    return ac;
  }
  S.unlock = function () { const c = ctx(); if (c && c.state === 'suspended') c.resume(); if (c && !drone) startDrone(); };
  function startDrone() {
    const c = ac; drone = c.createGain(); drone.gain.value = 0.05; drone.connect(master);
    for (const f of [55, 82.5, 110.3]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.05 + f / 4000; lg.gain.value = 0.6; lfo.connect(lg); lg.connect(o.frequency); o.connect(drone); o.start(); lfo.start(); }
  }
  function tone(freq, dur, type, vol, when) {
    const c = ctx(); if (!c || !S.on) return;
    const t = c.currentTime + (when || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  S.play = function (k) {
    if (k === 'tick') tone(880, 0.06, 'sine', 0.05);
    else if (k === 'angel') { tone(659, 0.35, 'sine', 0.12); tone(988, 0.5, 'sine', 0.08, 0.12); }
    else if (k === 'schism') { tone(98, 0.9, 'sawtooth', 0.12); tone(92, 0.9, 'sawtooth', 0.1, 0.05); }
    else if (k === 'over') { tone(220, 1.2, 'triangle', 0.18); tone(233, 1.2, 'triangle', 0.14, 0.3); }
    else if (k === 'tap') tone(520, 0.05, 'triangle', 0.06);
    else if (k === 'worm') { tone(330, 0.25, 'square', 0.05); tone(392, 0.25, 'square', 0.04, 0.1); }
    else if (k === 'reveal') { tone(1175, 0.4, 'sine', 0.1); tone(587, 0.6, 'sine', 0.08, 0.15); }
  };
  S.hook = function (id) { S.played.push(id); if (S.played.length > 200) S.played.shift(); tone(/^vo_/.test(id) ? 300 + (id.length * 37) % 200 : 700, 0.12, 'sine', 0.04); };
  S.set = function (on) { S.on = on; try { localStorage.setItem('cn:sound', on ? 'on' : 'off'); } catch (e) { /* blocked */ } if (master) master.gain.value = on ? 0.5 : 0; };
  G.addEventListener && G.addEventListener('pointerdown', S.unlock, { once: false, passive: true });
})(window);
