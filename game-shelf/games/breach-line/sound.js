/* Breach Line: synthesized sound (Web Audio, no files): sonar pings, hydraulics, giant stomps, bug chitter,
 * crashing waves, the rift's drone, the boss roar and the hive cavern's sting. */
(function (root) {
  'use strict';
  let ac = null, on = true, master = null;
  try { on = localStorage.getItem('bl:sound') !== 'off'; } catch (e) { /* storage blocked */ }
  function ctx() { if (!ac) { try { ac = new (root.AudioContext || root.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); } catch (e) { return null; } } if (ac.state === 'suspended') ac.resume(); return ac; }
  function unlock() {
    try { if (root.navigator && navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS */ }
    const a = ctx(); if (!a) return;
    if (a.state !== 'running') { try { a.resume(); } catch (e) { /* ignore */ } }
    try { const b = a.createBuffer(1, 1, 22050), s = a.createBufferSource(); s.buffer = b; s.connect(a.destination); s.start(0); } catch (e) { /* ignore */ }
  }
  if (root.document) ['touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, function f() { unlock(); if (ac && ac.state === 'running') document.removeEventListener(ev, f, true); }, true));
  function tone(freq, dur, type, vol, when, slide) {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + (when || 0);
    const o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, f0, f1, when, q, type) {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + (when || 0);
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = q || 3; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1 || f0, t + dur);
    const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  const S = {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('bl:sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ } return on; },
    unlock,
    sonar() { tone(1320, 0.6, 'sine', 0.08); tone(1320, 0.5, 'sine', 0.03, 0.25); },
    click() { tone(900, 0.05, 'triangle', 0.06); },
    tick() { tone(1500, 0.04, 'square', 0.03); },
    bad() { tone(200, 0.2, 'sawtooth', 0.05, 0, 120); },
    turn() { tone(523, 0.16, 'triangle', 0.08); tone(784, 0.26, 'triangle', 0.08, 0.13); },
    card() { noise(0.08, 0.12, 2400, 1200, 0, 2); tone(660, 0.08, 'triangle', 0.05, 0.02); },
    shot() { noise(0.18, 0.25, 1800, 300, 0, 1.5); tone(160, 0.2, 'sawtooth', 0.08, 0, 60); },
    rail() { tone(2400, 0.25, 'sawtooth', 0.05, 0, 300); noise(0.3, 0.2, 4000, 800, 0.02, 2); tone(90, 0.3, 'sine', 0.2, 0.05, 40); },
    boom() { tone(80, 0.6, 'sine', 0.35, 0, 30); noise(0.7, 0.35, 600, 80, 0, 0.9); noise(0.4, 0.2, 2400, 300, 0.02, 1.5); },
    splash() { noise(0.5, 0.25, 1400, 300, 0, 0.9); noise(0.4, 0.12, 3500, 1200, 0.05, 1.2); },
    squish() { noise(0.18, 0.25, 500, 180, 0, 2); tone(220, 0.12, 'sawtooth', 0.05, 0, 90); noise(0.2, 0.18, 1600, 500, 0.08, 3); },
    chitter() { for (let i = 0; i < 6; i++) noise(0.03, 0.12, 3000 + Math.random() * 2000, 2400, i * 0.045, 6); },
    stomp() { tone(55, 0.35, 'sine', 0.35, 0, 35); noise(0.25, 0.2, 300, 90, 0, 1); },
    servo() { tone(220, 0.25, 'sawtooth', 0.035, 0, 330); tone(110, 0.25, 'square', 0.02, 0, 160); },
    punch() { tone(70, 0.25, 'sine', 0.35, 0, 40); noise(0.15, 0.35, 900, 200, 0, 1.5); noise(0.1, 0.2, 3200, 2000, 0.02, 5); },
    clang() { tone(1800, 0.25, 'square', 0.04, 0, 900); tone(2300, 0.2, 'triangle', 0.05, 0.01); noise(0.12, 0.2, 4000, 2400, 0, 6); },
    plasma() { tone(180, 0.45, 'sawtooth', 0.1, 0, 1400); noise(0.4, 0.18, 2000, 6000, 0, 2); },
    missiles() { for (let i = 0; i < 4; i++) { noise(0.35, 0.1, 1200, 3200, i * 0.08, 2); } setTimeout(() => S.boom(), 420); },
    lance() { tone(3000, 1.0, 'sine', 0.06, 0, 200); noise(1.0, 0.3, 200, 6000, 0, 0.6); setTimeout(() => S.boom(), 700); },
    freeze() { for (let i = 0; i < 5; i++) tone(2000 + i * 400, 0.2, 'sine', 0.04, i * 0.04); noise(0.4, 0.1, 6000, 3000, 0, 3); },
    wallFall() { noise(1.0, 0.35, 400, 60, 0, 0.7); for (let i = 0; i < 5; i++) tone(90 - i * 8, 0.18, 'sine', 0.15, 0.1 + i * 0.12); },
    build() { for (let i = 0; i < 3; i++) { noise(0.07, 0.25, 900, 400, i * 0.14, 4); tone(200, 0.06, 'square', 0.04, i * 0.14); } tone(392, 0.25, 'triangle', 0.06, 0.45); },
    cityFall() { S.boom(); noise(1.6, 0.25, 260, 50, 0.2, 0.6); [440, 370, 311].forEach((f, i) => tone(f, 0.5, 'triangle', 0.05, 0.5 + i * 0.3)); },
    alarm() { for (let i = 0; i < 3; i++) { tone(660, 0.18, 'square', 0.04, i * 0.4, 880); tone(880, 0.18, 'square', 0.04, i * 0.4 + 0.2, 660); } },
    hurt() { tone(300, 0.2, 'sawtooth', 0.06, 0, 120); noise(0.15, 0.2, 2600, 1200, 0, 4); },
    repair() { [523, 659, 784].forEach((f, i) => tone(f, 0.14, 'triangle', 0.05, i * 0.08)); },
    spawn() { noise(0.6, 0.2, 200, 900, 0, 1.5); S.chitter(); },
    spit() { noise(0.25, 0.2, 800, 2400, 0, 3); tone(400, 0.2, 'sine', 0.06, 0, 900); },
    roar() { tone(70, 1.4, 'sawtooth', 0.12, 0, 45); tone(105, 1.3, 'sawtooth', 0.08, 0.05, 60); noise(1.4, 0.3, 300, 120, 0, 0.8); noise(1.0, 0.15, 1400, 400, 0.1, 1.2); },
    flare() { tone(55, 1.6, 'sawtooth', 0.08, 0, 110); tone(82, 1.6, 'triangle', 0.08, 0.1, 165); noise(1.6, 0.18, 120, 900, 0, 0.7); },
    level() { [523, 659, 784, 1047].forEach((f, i) => { tone(f, 0.22, 'triangle', 0.07, i * 0.09); tone(f * 1.5, 0.22, 'sine', 0.03, i * 0.09); }); },
    evolve() { tone(140, 0.9, 'sawtooth', 0.06, 0, 70); for (let i = 0; i < 8; i++) noise(0.05, 0.12, 2400, 1800, 0.2 + i * 0.06, 6); },
    dive() { tone(400, 1.2, 'sawtooth', 0.06, 0, 60); noise(1.2, 0.3, 2400, 200, 0, 0.8); setTimeout(() => S.splash(), 600); },
    rise() { tone(80, 1.0, 'sawtooth', 0.07, 0, 500); noise(1.0, 0.3, 200, 2400, 0, 0.8); setTimeout(() => S.splash(), 700); },
    // the hive cavern's sting: a low swell and a dissonant brass hit
    sting() { tone(49, 2.2, 'sawtooth', 0.09, 0, 46); tone(73.4, 2.0, 'sawtooth', 0.06, 0.05); tone(77.8, 2.0, 'sawtooth', 0.05, 0.1); [196, 233, 277].forEach((f, i) => tone(f, 1.2, 'sawtooth', 0.04, 0.4 + i * 0.02)); noise(2.0, 0.15, 90, 400, 0, 0.6); },
    heartbeat() { tone(60, 0.18, 'sine', 0.3, 0, 40); tone(55, 0.2, 'sine', 0.25, 0.22, 38); },
    mother() { S.roar(); tone(40, 2, 'square', 0.04, 0.2, 30); },
    win() { [392, 523, 659, 784, 1047].forEach((f, i) => { tone(f, 0.35, 'sawtooth', 0.05, i * 0.14); tone(f / 2, 0.35, 'triangle', 0.05, i * 0.14); }); setTimeout(() => [523, 659, 784, 1047].forEach((f) => tone(f, 1.2, 'triangle', 0.05)), 900); },
    lose() { [330, 311, 294, 262].forEach((f, i) => tone(f, 0.6, 'sawtooth', 0.05, i * 0.45, f * 0.9)); }
  };
  root.BLSound = S;
})(typeof window !== 'undefined' ? window : globalThis);
