/* Outlaw Trail — synthesized sound (Web Audio, no files): guns, dynamite, alarm bell, coins, doors, hooves, ambience. */
(function (root) {
  'use strict';
  let ac = null, on = true, master = null, amb = null;
  try { on = localStorage.getItem('ot:sound') !== 'off'; } catch (e) { /* storage blocked */ }
  function ctx() { if (!ac) { try { ac = new (root.AudioContext || root.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); } catch (e) { return null; } } if (ac.state === 'suspended') ac.resume(); return ac; }
  function unlock() { try { if (root.navigator && navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* ignore */ } const a = ctx(); if (a && a.state !== 'running') { try { a.resume(); } catch (e) { /* ignore */ } } }
  if (root.document) ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, unlock, { capture: true, once: true }));
  function tone(f, dur, type, vol, when, slide) {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + (when || 0);
    const o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, f0, f1, when, q, type) {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + (when || 0);
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = q || 1.5; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1 || f0, t + dur);
    const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  let lastShot = 0;
  const S = {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('ot:sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ } if (!on) S.ambient(null); return on; },
    unlock,
    click() { tone(1200, 0.04, 'triangle', 0.06); },
    select() { tone(660, 0.05, 'triangle', 0.07); tone(990, 0.05, 'triangle', 0.05, 0.04); },
    order() { noise(0.05, 0.15, 1800, 900, 0, 2); },
    shot(rifle) { const a = ctx(); if (!a) return; if (a.currentTime - lastShot < 0.03) return; lastShot = a.currentTime; noise(rifle ? 0.35 : 0.22, rifle ? 0.9 : 0.7, rifle ? 1400 : 2200, 200, 0, 0.8); tone(rifle ? 90 : 140, 0.12, 'sine', 0.3, 0, 40); },
    ricochet() { tone(2400, 0.25, 'sine', 0.05, 0.02, 900); },
    hit() { noise(0.1, 0.4, 500, 200, 0, 1); tone(180, 0.12, 'sawtooth', 0.06, 0, 90); },
    boom() { noise(1.4, 1.0, 400, 30, 0, 0.6, 'lowpass'); tone(50, 0.9, 'sine', 0.5, 0, 25); },
    fuse() { for (let i = 0; i < 10; i++) noise(0.04, 0.12, 5000, 3000, i * 0.12, 3); },
    bell() { for (let i = 0; i < 6; i++) { tone(1320, 0.5, 'triangle', 0.12, i * 0.22); tone(1985, 0.4, 'sine', 0.05, i * 0.22); } },
    coins() { for (let i = 0; i < 4; i++) tone(2000 + i * 300, 0.08, 'triangle', 0.06, i * 0.05); },
    kick() { noise(0.25, 0.8, 300, 80, 0, 0.8, 'lowpass'); tone(70, 0.2, 'sine', 0.3); },
    lock() { tone(3200, 0.03, 'square', 0.04); tone(2600, 0.03, 'square', 0.04, 0.08); tone(3600, 0.05, 'square', 0.05, 0.3); },
    thud() { noise(0.12, 0.5, 250, 90, 0, 1, 'lowpass'); },
    whistle() { tone(1500, 0.15, 'sine', 0.08, 0, 2200); tone(2200, 0.2, 'sine', 0.08, 0.16, 1400); },
    hooves(n) { for (let i = 0; i < (n || 4); i++) { noise(0.05, 0.25, 600, 200, i * 0.11, 1); noise(0.05, 0.2, 500, 180, i * 0.11 + 0.05, 1); } },
    neigh() { tone(700, 0.5, 'sawtooth', 0.04, 0, 400); tone(900, 0.3, 'sawtooth', 0.03, 0.1, 500); },
    shout() { tone(300, 0.2, 'sawtooth', 0.04, 0, 450); },
    paper() { noise(0.3, 0.3, 3000, 1500, 0, 0.6); },
    cash() { tone(1800, 0.06, 'square', 0.04); tone(2400, 0.2, 'triangle', 0.08, 0.06); },
    win() { [392, 494, 587, 784].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, i * 0.18)); },
    lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.6, 'triangle', 0.1, i * 0.25)); },
    // a quiet bed of sound for the menus: wind on the map, crickets at the hideout, a piano in town
    ambient(kind) {
      if (amb) { clearInterval(amb); amb = null; }
      if (!kind || !on) return;
      const a = ctx(); if (!a) return;
      const scale = [262, 294, 330, 392, 440, 523, 587];
      const play = () => {
        if (!on || document.hidden) return;
        if (kind === 'wind') noise(2.5, 0.05, 300 + Math.random() * 300, 200, 0, 0.5);
        if (kind === 'crickets') for (let i = 0; i < 3; i++) tone(4200 + Math.random() * 300, 0.03, 'sine', 0.02, i * 0.07);
        if (kind === 'piano') { const f = scale[Math.floor(Math.random() * scale.length)]; tone(f, 0.6, 'triangle', 0.05); if (Math.random() < 0.5) tone(f * 1.5, 0.5, 'triangle', 0.03, 0.15); }
      };
      play(); amb = setInterval(play, kind === 'wind' ? 2200 : kind === 'crickets' ? 900 : 420);
    }
  };
  root.OTSound = S;
})(typeof window !== 'undefined' ? window : globalThis);
