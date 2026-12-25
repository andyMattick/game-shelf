/* Iron Fronts — tiny synthesized sound effects (no audio files). */
(function (root) {
  'use strict';
  let ac = null, on = true, master = null;
  try { on = localStorage.getItem('if:sound') !== 'off'; } catch (e) { /* storage blocked */ }
  function ctx() { if (!ac) { try { ac = new (root.AudioContext || root.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.45; master.connect(ac.destination); } catch (e) { return null; } } if (ac.state === 'suspended') ac.resume(); return ac; }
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
  function noise(dur, vol, f0, f1, when, q) {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + (when || 0);
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q || 3; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1 || f0, t + dur);
    const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  const S = {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('if:sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ } return on; },
    unlock,
    pick() { tone(880, 0.06, 'triangle', 0.08); },
    place() { noise(0.05, 0.3, 1400, 700, 0, 2); tone(220, 0.07, 'triangle', 0.1); },
    engine() { noise(0.5, 0.18, 220, 120, 0, 1.2); tone(70, 0.45, 'sawtooth', 0.04, 0, 90); },
    boat() { noise(0.6, 0.16, 500, 200, 0, 0.8); tone(90, 0.5, 'triangle', 0.05); },
    rotor() { for (let i = 0; i < 6; i++) noise(0.05, 0.22, 300, 160, i * 0.08, 1.5); },
    alarm() { tone(660, 0.18, 'square', 0.05); tone(520, 0.18, 'square', 0.05, 0.2); },
    guns() { for (let i = 0; i < 5; i++) noise(0.05, 0.35, 2400, 900, i * 0.07 + Math.random() * 0.03, 2); },
    boom() { noise(1.0, 0.65, 180, 40, 0, 0.9); tone(55, 0.7, 'sine', 0.28, 0, 28); },
    plane() { noise(0.9, 0.14, 380, 260, 0, 0.9); tone(110, 0.8, 'sawtooth', 0.03, 0, 140); },
    splash() { noise(0.5, 0.3, 900, 300, 0, 0.7); },
    coins() { [988, 1318].forEach((f, i) => tone(f, 0.12, 'triangle', 0.06, i * 0.07)); },
    bombs() { for (let i = 0; i < 4; i++) noise(0.4, 0.4, 160, 50, i * 0.16, 0.9); },
    aa() { for (let i = 0; i < 6; i++) noise(0.04, 0.3, 1800, 1200, i * 0.09, 2); },
    build() { tone(330, 0.12, 'triangle', 0.08); tone(495, 0.12, 'triangle', 0.08, 0.1); tone(660, 0.2, 'triangle', 0.09, 0.2); },
    drop() { tone(900, 0.4, 'sine', 0.05, 0, 300); },
    capture() { [392, 494, 587].forEach((f, i) => tone(f, 0.22, 'square', 0.04, i * 0.08)); },
    flag() { tone(520, 0.1, 'triangle', 0.07); },
    cheer() { noise(0.7, 0.12, 1200, 1600, 0, 0.6); },
    tick() { tone(1500 + Math.random() * 400, 0.025, 'square', 0.025); },
    chime() { [1046, 1568, 2093].forEach((f, i) => tone(f, 0.35, 'sine', 0.07, i * 0.06)); },
    static() { noise(0.35, 0.18, 4000, 2500, 0, 1); tone(180, 0.2, 'square', 0.03); },
    dice() { for (let i = 0; i < 4; i++) noise(0.03, 0.3, 3000, 2000, i * 0.05, 3); },
    turn() { [392, 523, 659].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, i * 0.09)); },
    bad() { tone(200, 0.18, 'square', 0.06); tone(150, 0.25, 'square', 0.05, 0.15); },
    win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, i * 0.1)); },
    lose() { [440, 392, 330, 262].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, i * 0.18)); }
  };
  root.IFSound = S;
})(typeof window !== 'undefined' ? window : globalThis);
