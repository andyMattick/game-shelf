/* Silent Deep: synthesized sounds (Web Audio, no files). Sonar pings, hull creaks, the screw, alien hums and plasma
 * salvos, explosions, the squid's clicks and the serpent's groan. SDSound.play(name) is what the renderer calls. */
(function (root) {
  'use strict';
  let ac = null, on = true, master = null, verb = null;
  try { on = localStorage.getItem('sd:sound') !== 'off'; } catch (e) { /* storage blocked */ }
  function ctx() {
    if (!ac) {
      try {
        ac = new (root.AudioContext || root.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
        // a little underwater echo
        verb = ac.createDelay(1.0); verb.delayTime.value = 0.23; const fb = ac.createGain(); fb.gain.value = 0.32; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
        verb.connect(lp); lp.connect(fb); fb.connect(verb); lp.connect(master);
      } catch (e) { return null; }
    }
    if (ac.state === 'suspended') ac.resume(); return ac;
  }
  function unlock() {
    try { if (root.navigator && navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS */ }
    const a = ctx(); if (!a) return;
    if (a.state !== 'running') { try { a.resume(); } catch (e) { /* ignore */ } }
    try { const b = a.createBuffer(1, 1, 22050), s = a.createBufferSource(); s.buffer = b; s.connect(a.destination); s.start(0); } catch (e) { /* ignore */ }
  }
  if (root.document) ['touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, function f() { unlock(); if (ac && ac.state === 'running') document.removeEventListener(ev, f, true); }, true));
  function out(node, wet) { node.connect(master); if (wet && verb) { const g = ac.createGain(); g.gain.value = wet; node.connect(g); g.connect(verb); } }
  function tone(freq, dur, type, vol, when, slide, wet) {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + (when || 0);
    const o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); out(g, wet); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, f0, f1, when, q, type, wet) {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + (when || 0);
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = q || 3; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1 || f0, t + dur);
    const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); out(g, wet); s.start(t);
  }
  const FX = {
    ping() { tone(1480, 1.5, 'sine', 0.24, 0, 1420, 0.6); tone(2960, 0.4, 'sine', 0.03, 0, 2900); },
    blip() { tone(880 + Math.random() * 300, 0.18, 'sine', 0.07, 0, null, 0.3); },
    tick() { tone(1800, 0.05, 'square', 0.04); tone(1200, 0.06, 'square', 0.03, 0.06); },
    hum() { tone(70, 1.0, 'sawtooth', 0.035, 0, 74); tone(140, 0.9, 'sine', 0.04, 0.05, 150); tone(523, 0.5, 'sine', 0.015, 0.2, 560); },
    glide() { tone(220, 0.8, 'sine', 0.03, 0, 330); noise(0.8, 0.04, 600, 300, 0, 1.5); },
    screw() { for (let i = 0; i < 6; i++) noise(0.14, 0.09, 180, 120, i * 0.12, 4); tone(48, 0.9, 'sawtooth', 0.05, 0, 55); },
    creak() { tone(90 + Math.random() * 40, 0.7, 'sawtooth', 0.04, 0, 70 + Math.random() * 30, 0.3); noise(0.5, 0.05, 300, 200, 0.1, 8); },
    salvo() { tone(900, 0.5, 'sawtooth', 0.06, 0, 120); noise(0.5, 0.15, 3000, 600, 0, 1.2); tone(1600, 0.3, 'sine', 0.05, 0, 400); },
    drop() { noise(0.4, 0.15, 400, 200, 0, 2); tone(300, 0.4, 'sine', 0.06, 0.1, 120, 0.4); },
    boom() { noise(1.4, 0.7, 160, 32, 0, 0.8, 'lowpass', 0.5); tone(52, 1.0, 'sine', 0.35, 0, 28); },
    splash() { noise(0.7, 0.35, 1800, 400, 0, 1, 'bandpass', 0.3); },
    clang() { tone(320, 1.0, 'square', 0.08, 0, 290, 0.5); tone(483, 0.8, 'triangle', 0.08, 0, 470, 0.5); noise(0.3, 0.3, 900, 300, 0, 2); },
    sink() { noise(2.4, 0.4, 600, 60, 0, 1, 'lowpass', 0.5); for (let i = 0; i < 4; i++) FX.creak(); },
    fizz() { noise(0.4, 0.15, 4000, 1500, 0, 1); },
    alarm() { tone(660, 0.18, 'square', 0.06); tone(520, 0.18, 'square', 0.06, 0.2); },
    flare() { noise(0.6, 0.2, 5000, 2000, 0, 0.7); tone(2000, 0.5, 'sine', 0.05, 0, 3000); },
    zap() { for (let i = 0; i < 5; i++) noise(0.06, 0.2, 2500 + Math.random() * 2000, 1500, i * 0.05, 1.5); tone(120, 0.4, 'sawtooth', 0.06, 0, 60); },
    squid() { for (let i = 0; i < 7; i++) noise(0.03, 0.18, 2200 + Math.random() * 800, 1800, i * 0.07 + Math.random() * 0.03, 8); tone(180, 0.6, 'sawtooth', 0.04, 0.2, 110, 0.5); },
    groan() { tone(62, 1.6, 'sawtooth', 0.09, 0, 45, 0.6); tone(93, 1.4, 'sine', 0.06, 0.1, 70, 0.6); },
    win() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, 'triangle', 0.12, i * 0.11, null, 0.2)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, 'triangle', 0.1, i * 0.16, null, 0.3)); },
    ready() { tone(660, 0.12, 'triangle', 0.1); tone(990, 0.16, 'triangle', 0.1, 0.1); },
    bad() { tone(180, 0.25, 'square', 0.06); },
    sel() { tone(1200, 0.06, 'sine', 0.06); }
  };
  const S = {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('sd:sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ } return on; },
    unlock,
    play(k) { const f = FX[k]; if (f) try { f(); } catch (e) { /* no audio */ } }
  };
  for (const k in FX) S[k] = () => S.play(k);
  root.SDSound = S;
})(typeof window !== 'undefined' ? window : globalThis);
