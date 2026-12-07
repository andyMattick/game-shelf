/* Patriots’ Road (was Rebels & Redcoats): tiny synthesized sound effects (no audio files). */
(function (root) {
  'use strict';
  let ac = null, on = true, master = null;
  try { on = localStorage.getItem('rc:sound') !== 'off'; } catch (e) { /* storage blocked */ }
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
    toggle() { on = !on; try { localStorage.setItem('rc:sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ } return on; },
    unlock,
    step() { noise(0.06, 0.18, 700, 400, 0, 2); noise(0.06, 0.15, 700, 400, 0.12, 2); },
    pick() { tone(880, 0.06, 'triangle', 0.08); },
    drum() { for (let i = 0; i < 4; i++) { noise(0.06, 0.35, 1800, 600, i * 0.11, 3); } tone(90, 0.2, 'sine', 0.15, 0.44); },
    volley() { for (let i = 0; i < 7; i++) noise(0.22, 0.32, 1400, 200, i * 0.035 + Math.random() * 0.03, 1.4); },
    clash() { noise(0.08, 0.5, 3200, 1800, 0, 4); tone(1200, 0.25, 'square', 0.05, 0, 600); noise(0.3, 0.3, 900, 300, 0.1, 1.5); },
    hit() { noise(0.35, 0.4, 600, 150, 0, 1.5); tone(110, 0.3, 'sine', 0.2, 0, 60); },
    boom() { noise(1.1, 0.7, 180, 40, 0, 0.9); tone(55, 0.8, 'sine', 0.3, 0, 28); },
    turn() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.22, 'square', 0.04, i * 0.12)); },
    bad() { tone(200, 0.18, 'square', 0.06); },
    win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, i * 0.1)); }
  };
  root.RCSound = S;
})(typeof window !== 'undefined' ? window : globalThis);
