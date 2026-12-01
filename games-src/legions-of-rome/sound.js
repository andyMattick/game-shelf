/* Legions of Rome: synthesized sound effects (no audio files): horns, drums, clashing steel, coins. */
(function (root) {
  'use strict';
  let ac = null, on = true, master = null;
  try { on = localStorage.getItem('lr:sound') !== 'off'; } catch (e) { /* storage blocked */ }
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
    toggle() { on = !on; try { localStorage.setItem('lr:sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ } return on; },
    unlock,
    // a brass call: the cornu
    horn() { [[196, 0], [247, 0.18], [294, 0.36], [392, 0.54]].forEach(([f, w]) => { tone(f, 0.32, 'sawtooth', 0.07, w); tone(f * 2, 0.32, 'triangle', 0.03, w); }); },
    fanfare() { [[262, 0], [330, 0.14], [392, 0.28], [523, 0.42], [392, 0.62], [523, 0.76]].forEach(([f, w]) => { tone(f, 0.3, 'sawtooth', 0.06, w); tone(f * 1.5, 0.3, 'triangle', 0.03, w); }); },
    march() { for (let i = 0; i < 4; i++) { noise(0.09, 0.22, 140, 80, i * 0.18, 1.5); tone(70, 0.1, 'sine', 0.15, i * 0.18); } },
    clash() { noise(0.18, 0.3, 3200, 1800, 0, 6); tone(1900, 0.12, 'square', 0.04, 0.01, 900); noise(0.12, 0.2, 2600, 1400, 0.16, 6); },
    coins() { for (let i = 0; i < 6; i++) tone(1600 + (i % 3) * 300, 0.08, 'triangle', 0.08, i * 0.06); },
    build() { for (let i = 0; i < 3; i++) { noise(0.06, 0.25, 900, 400, i * 0.13, 4); tone(220, 0.05, 'square', 0.04, i * 0.13); } },
    flag() { noise(0.25, 0.12, 600, 1500, 0, 1.2); tone(523, 0.18, 'triangle', 0.08, 0.1); },
    chain() { for (let i = 0; i < 5; i++) tone(900 + Math.random() * 600, 0.05, 'square', 0.03, i * 0.05); },
    oars() { for (let i = 0; i < 3; i++) noise(0.25, 0.14, 500, 200, i * 0.28, 1); },
    thunder() { noise(1.2, 0.35, 120, 40, 0, 0.8); },
    dice() { for (let i = 0; i < 4; i++) noise(0.04, 0.2, 2200, 1600, i * 0.05, 5); },
    turn() { tone(392, 0.2, 'triangle', 0.08); tone(523, 0.3, 'triangle', 0.08, 0.16); },
    click() { tone(880, 0.05, 'triangle', 0.06); },
    bad() { tone(200, 0.2, 'sawtooth', 0.05, 0, 120); },
    win() { this.fanfare(); setTimeout(() => this.fanfare(), 900); },
    // the battle arena: hooves, a volley, a catapult, the clang of a blocked blow, men falling and a cheering army
    charge() { for (let i = 0; i < 10; i++) { noise(0.07, 0.24, 180, 90, i * 0.085 + (i % 2) * 0.03, 1.4); tone(60, 0.08, 'sine', 0.12, i * 0.085); } tone(330, 0.4, 'sawtooth', 0.05, 0, 440); },
    volley() { for (let i = 0; i < 6; i++) noise(0.32, 0.08, 1800, 500, i * 0.05, 2.5); },
    thump() { tone(90, 0.25, 'sine', 0.3, 0, 40); noise(0.2, 0.25, 400, 120, 0, 1); noise(0.6, 0.12, 900, 200, 0.12, 0.8); },
    impact() { noise(0.12, 0.3, 700, 200, 0, 2); tone(140, 0.15, 'triangle', 0.12, 0, 70); },
    block() { tone(2200, 0.09, 'square', 0.04, 0, 1400); noise(0.08, 0.18, 3600, 2400, 0, 7); tone(1700, 0.08, 'square', 0.03, 0.07, 1200); },
    fall() { for (let i = 0; i < 3; i++) { noise(0.14, 0.22, 260, 90, i * 0.09, 1.2); tone(80 - i * 8, 0.12, 'sine', 0.12, i * 0.09); } },
    cheer() { noise(1.3, 0.16, 700, 1100, 0, 0.6); noise(1.1, 0.1, 1500, 900, 0.1, 0.8); [[392, 0.1], [523, 0.35], [659, 0.6]].forEach(([f, w]) => tone(f, 0.35, 'sawtooth', 0.035, w)); }
  };
  root.LRSound = S;
})(typeof window !== 'undefined' ? window : globalThis);
