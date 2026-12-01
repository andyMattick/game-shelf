/* Last Fleet: synthesised sound (Web Audio, no files): jump drives, scanner pings, dropships, cargo chimes, laser
 * volleys, rifles, explosions, the Swarm's chitter, the infestation card's sting, alarms and fanfares. */
(function (root) {
  'use strict';
  let ac = null, on = true, master = null;
  try { on = localStorage.getItem('lf:sound') !== 'off'; } catch (e) { /* storage blocked */ }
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
  let lastBoom = 0;
  const S = {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('lf:sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ } return on; },
    unlock,
    click() { tone(880, 0.05, 'triangle', 0.08); },
    select() { tone(660, 0.07, 'triangle', 0.1); tone(990, 0.08, 'triangle', 0.08, 0.06); },
    bad() { tone(220, 0.18, 'sawtooth', 0.08); tone(160, 0.22, 'sawtooth', 0.07, 0.1); },
    turn() { tone(523, 0.12, 'triangle', 0.12); tone(784, 0.18, 'triangle', 0.12, 0.1); },
    jump() { tone(90, 0.9, 'sawtooth', 0.08, 0, 900); noise(0.9, 0.12, 300, 3000, 0, 1.5); },
    arrive() { noise(0.4, 0.12, 2500, 200, 0, 1.2); tone(300, 0.3, 'sine', 0.1, 0, 120); },
    scan() { tone(1400, 0.12, 'sine', 0.1); tone(1400, 0.4, 'sine', 0.05, 0.25); },
    drop() { noise(0.6, 0.12, 400, 120, 0, 2, 'lowpass'); tone(180, 0.5, 'sawtooth', 0.05, 0, 90); },
    lift() { noise(0.6, 0.1, 120, 500, 0, 2, 'lowpass'); tone(120, 0.5, 'sawtooth', 0.05, 0, 240); },
    coin() { tone(1320, 0.07, 'square', 0.05); tone(1760, 0.12, 'square', 0.05, 0.06); },
    buy() { tone(784, 0.08, 'triangle', 0.1); tone(1046, 0.12, 'triangle', 0.1, 0.07); },
    build() { noise(0.25, 0.1, 900, 400, 0, 4); noise(0.25, 0.1, 900, 400, 0.18, 4); tone(392, 0.3, 'triangle', 0.1, 0.35); },
    fuel() { noise(0.7, 0.06, 600, 1400, 0, 6); },
    card() { tone(110, 0.6, 'sawtooth', 0.08); tone(116, 0.6, 'sawtooth', 0.08); noise(0.6, 0.08, 3000, 6000, 0.05, 8, 'bandpass'); },
    stir() { for (let i = 0; i < 6; i++) noise(0.08, 0.08, 3500 + Math.random() * 2000, 5000, i * 0.06, 10); },
    alarm() { for (let i = 0; i < 3; i++) tone(880, 0.12, 'square', 0.06, i * 0.22, 660); },
    laser() { for (let i = 0; i < 5; i++) tone(1800 - i * 120, 0.12, 'sawtooth', 0.04, i * 0.07, 300); },
    rifles() { for (let i = 0; i < 8; i++) noise(0.05, 0.12, 2000, 800, i * 0.05 + Math.random() * 0.02, 1.5); },
    boom() { const n = (typeof performance !== 'undefined' ? performance.now() : 0); if (n - lastBoom < 70) return; lastBoom = n; noise(0.7, 0.3, 300, 40, 0, 0.8, 'lowpass'); tone(70, 0.5, 'sine', 0.2, 0, 35); },
    bigboom() { noise(1.6, 0.45, 500, 30, 0, 0.7, 'lowpass'); tone(55, 1.2, 'sine', 0.3, 0, 25); },
    round() { tone(392, 0.1, 'sine', 0.06); },
    win2() { tone(523, 0.12, 'triangle', 0.1); tone(659, 0.12, 'triangle', 0.1, 0.1); tone(784, 0.25, 'triangle', 0.1, 0.2); },
    over() { tone(392, 0.3, 'triangle', 0.1); tone(523, 0.5, 'triangle', 0.1, 0.25); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, i * 0.15)); },
    lose() { [392, 330, 262].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, i * 0.2)); }
  };
  root.LFSound = S;
})(window);
