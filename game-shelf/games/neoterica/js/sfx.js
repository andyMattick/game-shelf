/* Neoterica sound: tiny synthesized blips with WebAudio (no files, no network). */
var SFX = (function () {
  var S = {}, ctx = null, muted = false, vol = 0.5;
  S.unlock = function () { try { if (!ctx) { var A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A(); } if (ctx && ctx.state === 'suspended') ctx.resume(); } catch (e) { ctx = null; } };
  S.setMuted = function (m) { muted = !!m; };
  S.setVol = function (v) { vol = v; };
  function tone(f, d, type, g, slide, delay) {
    if (muted || !ctx) return;
    try {
      var t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), a = ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
      a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime((g || 0.15) * vol, t + 0.015); a.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(a); a.connect(ctx.destination); o.start(t); o.stop(t + d + 0.05);
    } catch (e) { }
  }
  function noise(d, g, lp) {
    if (muted || !ctx) return;
    try {
      var n = Math.floor(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), ch = b.getChannelData(0);
      for (var i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = lp || 800; a.gain.value = (g || 0.2) * vol;
      s.buffer = b; s.connect(f); f.connect(a); a.connect(ctx.destination); s.start();
    } catch (e) { }
  }
  S.tick = function () { tone(880, 0.05, 'square', 0.05); };
  S.click = function () { tone(520, 0.07, 'triangle', 0.1); };
  S.card = function () { tone(330, 0.09, 'triangle', 0.1, 1.6); };
  S.schedule = function () { tone(220, 0.25, 'sawtooth', 0.07, 0.5); tone(440, 0.2, 'sine', 0.08, 1, 0.1); };
  S.warn = function () { tone(660, 0.12, 'sine', 0.12); tone(880, 0.12, 'sine', 0.12, 1, 0.13); tone(990, 0.18, 'sine', 0.1, 1, 0.26); };
  S.build = function () { tone(300 + Math.random() * 200, 0.06, 'square', 0.04); };
  S.cash = function () { tone(988, 0.08, 'square', 0.08); tone(1319, 0.25, 'square', 0.08, 1, 0.08); };
  S.bad = function () { tone(200, 0.35, 'sawtooth', 0.09, 0.5); };
  S.good = function () { [523, 659, 784].forEach(function (f, i) { tone(f, 0.18, 'triangle', 0.1, 1, i * 0.09); }); };
  S.invent = function () { [523, 784, 1047, 1568].forEach(function (f, i) { tone(f, 0.22, 'sine', 0.1, 1, i * 0.08); }); };
  S.leap = function () { [392, 523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.3, 'triangle', 0.1, 1, i * 0.07); }); };
  S.crisis = function (type) {
    if (type === 'flood') { noise(1.2, 0.25, 500); }
    else if (type === 'quake') { noise(1.0, 0.35, 180); tone(60, 0.8, 'sine', 0.2, 0.7); }
    else if (type === 'freeze') { tone(1800, 0.6, 'sine', 0.05, 0.6); noise(0.8, 0.08, 3000); }
    else if (type === 'dark') { tone(110, 0.9, 'sine', 0.12, 0.5); }
    else if (type === 'swarm') { for (var i = 0; i < 6; i++) tone(400 + Math.random() * 300, 0.08, 'sawtooth', 0.03, 1.2, i * 0.07); }
    else if (type === 'fog') { noise(1.2, 0.12, 900); }
    else if (type === 'blight') { tone(180, 0.6, 'triangle', 0.08, 0.8); }
    else { noise(0.7, 0.15, 1500); }
  };
  S.clack = function () { noise(0.025, 0.12, 4000); tone(1400 + Math.random() * 300, 0.02, 'square', 0.025); };
  S.ding = function () { tone(2093, 0.4, 'sine', 0.08); };
  S.seal = function () { [440, 415, 392, 330, 262].forEach(function (f, i) { tone(f, 0.5, 'sawtooth', 0.06, 1, i * 0.22); }); };
  S.caught = function () { tone(150, 0.5, 'square', 0.08, 0.6); tone(120, 0.6, 'square', 0.08, 0.6, 0.2); };
  return S;
})();
