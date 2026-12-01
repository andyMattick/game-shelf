/* Tiny synthesized sound effects (no audio files). */
(function (root) {
  'use strict';
  let ac = null, on = true, master = null;
  try { on = localStorage.getItem('rr:sound') !== 'off'; } catch (e) { /* storage blocked */ }
  function ctx() { if (!ac) { try { ac = new (root.AudioContext || root.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); } catch (e) { return null; } } if (ac.state === 'suspended') ac.resume(); return ac; }
  // iPhone/iPad: sound only starts from a tap, and the silent switch mutes web audio unless the page asks to play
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
  function noise(dur, vol, f0, f1, when) {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + (when || 0);
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 4; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1 || f0, t + dur);
    const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  const S = {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('rr:sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ } return on; },
    unlock,
    step() { noise(0.08, 0.25, 300, 200); noise(0.08, 0.2, 260, 180, 0.16); },
    creak() { noise(0.7, 0.18, 900, 300); tone(140, 0.6, 'sawtooth', 0.04, 0, 90); },
    dice() { for (let i = 0; i < 6; i++) noise(0.05, 0.3, 2000 + Math.random() * 2000, 1500, i * 0.12 + Math.random() * 0.04); },
    stuck() { tone(110, 0.25, 'square', 0.08); tone(90, 0.3, 'square', 0.08, 0.12); },
    found() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, i * 0.08)); },
    cobweb() { noise(0.5, 0.15, 1200, 400); },
    card() { noise(0.12, 0.2, 3000, 1500); },
    key() { tone(1568, 0.15, 'triangle', 0.1); tone(2093, 0.25, 'triangle', 0.08, 0.08); },
    nope() { tone(220, 0.18, 'triangle', 0.12); tone(180, 0.25, 'triangle', 0.1, 0.12); },
    magic() { for (let i = 0; i < 8; i++) tone(600 + i * 120, 0.25, 'sine', 0.05, i * 0.04); },
    gold() { [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.7, 'triangle', 0.13, i * 0.09)); noise(1.2, 0.08, 6000, 8000, 0.3); },
    sad() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.4, 'sine', 0.1, i * 0.18)); },
    drive() { tone(70, 0.5, 'sawtooth', 0.05, 0, 110); noise(0.4, 0.08, 400, 900); },
    boost() { tone(80, 0.6, 'sawtooth', 0.07, 0, 180); noise(0.5, 0.1, 500, 1400); },
    crunch() { noise(0.25, 0.35, 900, 200); tone(60, 0.2, 'square', 0.08); },
    slam() { noise(0.35, 0.45, 600, 120); tone(50, 0.3, 'square', 0.12, 0, 30); },
    shot() { noise(0.12, 0.4, 2500, 600); tone(300, 0.1, 'square', 0.05, 0, 80); },
    drone() { tone(420, 1.0, 'sawtooth', 0.025, 0, 520); tone(430, 1.0, 'sawtooth', 0.025, 0, 540); },
    wrench() { [1200, 1500, 1800].forEach((f, i) => tone(f, 0.08, 'square', 0.04, i * 0.12)); },
    wreck() { noise(0.6, 0.35, 700, 100); tone(90, 0.5, 'sawtooth', 0.06, 0, 40); },
    thunder() { noise(1.4, 0.25, 160, 60); noise(0.3, 0.15, 900, 200); },
    turn() { tone(880, 0.12, 'sine', 0.08); tone(1320, 0.2, 'sine', 0.06, 0.08); }
  };
  root.MMSound = S;
})(typeof window !== 'undefined' ? window : globalThis);
