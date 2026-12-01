/* Chasing Jesse James: little synthesized sounds (Web Audio, no files). JJSound, on/off stored under jj:sound. */
(function (root) {
  'use strict';
  let ac = null, on = true; try { on = localStorage.getItem('jj:sound') !== '0'; } catch (e) { /* */ }
  const ctx = () => { if (!ac) { const A = root.AudioContext || root.webkitAudioContext; if (A) ac = new A(); } return ac; };
  function tone(f, d, type, vol, when, slide) { const a = ctx(); if (!a || !on) return; const o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + (when || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + d); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + d + 0.02); }
  function noise(d, vol, when, hp) { const a = ctx(); if (!a || !on) return; const n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 600; s.buffer = b; g.gain.value = vol || 0.2; s.connect(f); f.connect(g); g.connect(a.destination); s.start(a.currentTime + (when || 0)); }
  const S = {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('jj:sound', on ? '1' : '0'); } catch (e) { /* */ } return on; },
    unlock() { const a = ctx(); if (a && a.state === 'suspended') a.resume(); },
    tap() { tone(660, 0.06, 'triangle', 0.08); },
    hoof() { for (let i = 0; i < 4; i++) { noise(0.05, 0.12, i * 0.11 + (i % 2) * 0.03, 1800); tone(180, 0.05, 'sine', 0.06, i * 0.11); } },
    whistle() { tone(740, 0.5, 'square', 0.04); tone(880, 0.5, 'square', 0.03); },
    coach() { for (let i = 0; i < 3; i++) noise(0.08, 0.08, i * 0.16, 900); tone(300, 0.1, 'triangle', 0.05, 0.05); },
    rob() { noise(0.25, 0.35, 0, 300); noise(0.2, 0.25, 0.3, 400); tone(1200, 0.2, 'triangle', 0.06, 0.6); tone(1500, 0.3, 'triangle', 0.06, 0.75); },
    show() { tone(523, 0.3, 'triangle', 0.1); tone(392, 0.5, 'triangle', 0.1, 0.25); },
    turn() { tone(784, 0.12, 'sine', 0.1); tone(1046, 0.2, 'sine', 0.08, 0.1); },
    caught() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.25, 'square', 0.05, i * 0.12)); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, i * 0.13)); },
    lose() { [392, 330, 262].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, i * 0.18)); },
    bad() { tone(160, 0.18, 'sawtooth', 0.05); }
  };
  root.JJSound = S;
})(typeof window !== 'undefined' ? window : globalThis);
