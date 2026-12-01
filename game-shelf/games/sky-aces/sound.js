/* Sky Aces: tiny synthesized sound effects (no audio files). */
(function (root) {
  'use strict';
  let ac = null, on = true, master = null;
  try { on = localStorage.getItem('sa:sound') !== 'off'; } catch (e) { /* storage blocked */ }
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
    toggle() { on = !on; try { localStorage.setItem('sa:sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ } return on; },
    unlock,
    engine() { tone(70, 0.9, 'sawtooth', 0.05, 0, 95); tone(140, 0.9, 'square', 0.015, 0, 190); },
    guns() { for (let i = 0; i < 9; i++) noise(0.05, 0.3, 1800, 900, i * 0.06, 2); },
    flak() { noise(0.5, 0.45, 220, 60, 0, 1.2); },
    boom() { noise(1.0, 0.6, 160, 40, 0, 0.9); tone(60, 0.6, 'sine', 0.25, 0, 30); },
    whoosh() { noise(0.7, 0.25, 500, 2400, 0, 1.5); },
    alarm() { tone(660, 0.12, 'square', 0.06); tone(880, 0.14, 'square', 0.06, 0.13); },
    dive() { tone(900, 1.3, 'sawtooth', 0.04, 0, 140); },
    ping() { tone(1400, 0.2, 'triangle', 0.1); tone(1900, 0.2, 'triangle', 0.08, 0.06); },
    dice() { for (let i = 0; i < 5; i++) noise(0.05, 0.3, 2200 + Math.random() * 1500, 1500, i * 0.11 + Math.random() * 0.04); },
    card() { noise(0.12, 0.22, 3000, 1500); },
    turn() { [392, 523, 659].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, i * 0.09)); },
    win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, i * 0.1)); }
  };
  root.SASound = S;
})(typeof window !== 'undefined' ? window : globalThis);
