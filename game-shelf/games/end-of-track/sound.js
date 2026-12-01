/* End of Track: synthesized sound (Web Audio, no files): spike hammers and rail clang, black powder, the camp's
 * coins at payday, a steam whistle, wind for blizzards, the war cry of a raid answered by a bugle, and the golden
 * spike's bell. */
(function (root) {
  'use strict';
  let ac = null, on = true, master = null;
  try { on = localStorage.getItem('et:sound') !== 'off'; } catch (e) { /* storage blocked */ }
  function ctx() { if (!ac) { try { ac = new (root.AudioContext || root.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.45; master.connect(ac.destination); } catch (e) { return null; } } if (ac.state === 'suspended') ac.resume(); return ac; }
  function unlock() {
    try { if (root.navigator && navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS */ }
    const a = ctx(); if (!a) return; if (a.state !== 'running') { try { a.resume(); } catch (e) { /* ignore */ } }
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
  const clang = (f, w) => { tone(f, 0.5, 'triangle', 0.09, w); tone(f * 2.76, 0.3, 'sine', 0.04, w); noise(0.05, 0.12, 3000, 2000, w, 2); };
  const S = {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('et:sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ } return on; },
    unlock,
    click() { tone(800, 0.05, 'triangle', 0.05); },
    bad() { tone(180, 0.25, 'sawtooth', 0.05, 0, 110); },
    turn() { tone(392, 0.4, 'sine', 0.06, 0, 380); tone(587, 0.45, 'sine', 0.05, 0.05, 560); }, // a steam whistle, two notes
    rail() { clang(880, 0); clang(880, 0.22); clang(1046, 0.44); },
    dig() { noise(0.18, 0.12, 400, 180, 0, 1.2); noise(0.14, 0.08, 500, 200, 0.22, 1.2); },
    blast() { tone(70, 0.7, 'sine', 0.3, 0, 30); noise(0.8, 0.3, 700, 60, 0, 0.8); },
    stake() { tone(1200, 0.06, 'square', 0.03); tone(900, 0.08, 'square', 0.03, 0.08); },
    build() { for (let i = 0; i < 4; i++) noise(0.06, 0.12, 1800, 900, i * 0.12, 3); },
    coins() { for (let i = 0; i < 5; i++) tone(1800 + Math.random() * 900, 0.12, 'triangle', 0.04, i * 0.06); },
    season() { tone(330, 0.5, 'sine', 0.05); tone(440, 0.6, 'sine', 0.04, 0.12); },
    wind() { noise(1.6, 0.12, 300, 900, 0, 0.6, 'lowpass'); noise(1.2, 0.08, 600, 250, 0.4, 0.8); },
    raid() { noise(0.9, 0.12, 900, 400, 0, 1); tone(520, 0.25, 'square', 0.04, 0.5); tone(660, 0.35, 'square', 0.04, 0.7); },
    alarm() { tone(660, 0.18, 'square', 0.04); tone(520, 0.24, 'square', 0.04, 0.2); },
    spike() { for (let i = 0; i < 3; i++) clang(660, i * 0.5); tone(523, 1.2, 'sine', 0.08, 1.6); tone(659, 1.2, 'sine', 0.07, 1.7); tone(784, 1.5, 'sine', 0.07, 1.8); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.08, i * 0.15)); },
    lose() { [392, 330, 262].forEach((f, i) => tone(f, 0.6, 'sine', 0.07, i * 0.22)); },
    card() { noise(0.08, 0.1, 2400, 1200, 0, 2); tone(660, 0.08, 'triangle', 0.04, 0.02); }
  };
  root.ETSound = S;
})(typeof window !== 'undefined' ? window : globalThis);
