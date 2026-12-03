/* Sky Aces: the map key. Andy, Nov 28, 2026: "I need some sort of key of what the pieces are."
 * A sheet that shows every thing the map draws, each with a small picture in the game's own look: the planes (whose,
 * facing, flying or parked, aces, wrecks, picked), the ground (airfields, flak guns, targets, No Man's Land, haze), and
 * the move highlights (lit squares, flak warnings, ATTACK, BOMB, LAND, the route and the facing arrows).
 * It knows which map is showing (the 3D battlefield or the flat map, `flat`) and which side is looking (`side`), so the
 * pictures and words match what that player actually sees. SAKey.html(o) gives the markup; SAKey.paint(el, o) draws. */
(function (root) {
  'use strict';
  const SA = root.SA, RND = root.SARender, TAU = Math.PI * 2;
  const SQ = SA.SQUADRONS, SIDE_FLAG = ['#2f7fd0', '#c8392f'];
  const PX = 64; // each picture is 64 x 64 CSS pixels
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const col = (x) => String.fromCharCode(65 + x);

  // ---------- what goes in the key ----------
  function entries(o) {
    const flat = !!o.flat, side = o.side;
    const you = s => side === s ? ' <em>(you)</em>' : '';
    const nml = col(SA.NML[0]) + ' and ' + col(SA.NML[1]);
    return [
      { h: 'Planes' },
      { id: 'side0', t: SA.SIDES[0].name + you(0), d: `Blue ${SQ[0].name} and green ${SQ[1].name}. Their airfields are in the west corners (column A).` },
      { id: 'side1', t: SA.SIDES[1].name + you(1), d: `Red ${SQ[2].name} and gold ${SQ[3].name}. Their airfields are in the east corners (column ${col(SA.W - 1)}).` },
      { id: 'nose', t: 'Facing', d: 'The nose points the way the plane faces. It can only attack what is in front of it.' },
      flat ? { id: 'air', t: 'Flying', d: 'In the air: a shadow on the ground beside it and a spinning propeller.' }
           : { id: 'air', t: 'Flying', d: 'High in the air, with a ring in its colour on its square and a thin line down to it.' },
      { id: 'parked', t: 'Parked', d: 'On the ground at its airfield. Take off sends it up with 4 cards.' },
      { id: 'ace', t: 'Ace stars', d: 'One star: an Ace (6 cards). Two stars: a Double Ace (8 cards).' },
      { id: 'wreck', t: 'Shot down', d: 'A wreck where a plane went down. It is out of the war.' },
      { id: 'sel', t: 'Picked plane', d: 'A gold dashed ring: the plane you picked, or the one another pilot is about to fly.' },
      { id: 'movable', t: 'Can still fly', d: 'A glowing ring: another of your planes that can fly now. Tap it to pick it.' },
      { h: 'The ground' },
      { id: 'field', t: 'Airfield', d: 'A squadron\'s home: three landing squares and a tent with its colour. Land here for new cards.' },
      { id: 'flakOwn', t: 'Your flak gun', d: 'Small "hit" or "dud": only your side knows which. It fires at enemy planes that fly over.' },
      { id: 'flakEnemy', t: 'Enemy flak gun', d: '"?" until it fires. Each airfield has 4 guns: 2 real, 2 duds.' },
      { id: 'flakShown', t: 'A gun that has fired', d: 'Now everyone knows: HIT is real and shoots planes down, DUD is harmless' + (flat ? '' : ' (its barrel turns grey)') + '.' },
      { id: 'factory', t: 'Factory', d: 'A target. The flag shows whose: blue for ' + SA.SIDES[0].name + ', red for ' + SA.SIDES[1].name + '.' },
      { id: 'bridge', t: 'Bridge', d: 'A target: a bridge over a river, with the same flag.' },
      { id: 'bombed', t: 'Bombed', d: 'A destroyed factory or bridge: rubble and no flag.' },
      { id: 'nml', t: 'No Man\'s Land', d: `The muddy strip with trenches down the middle (columns ${nml}). Cross it, or fight, before you can land.` },
      { id: 'haze', t: flat ? 'Haze' : 'Mist', d: 'Enemy ground none of your planes has flown near yet. Enemy targets hide there until a plane flies next to them.' },
      { h: 'When you move' },
      { id: 'dest', t: 'Lit square', d: 'Tap a die, then a lit square: the plane can end its flight there.' },
      { id: 'risk', t: 'flak?', d: 'The route passes an enemy gun that has not fired yet. It might hit.' },
      { id: 'flak', t: 'FLAK', d: 'The route crosses a gun known to be real. Your plane would be shot down.' },
      { id: 'attack', t: 'ATTACK', d: 'End here facing an enemy plane to start a dogfight.' },
      { id: 'bomb', t: 'BOMB', d: 'End right over a spotted enemy target to bomb it with a Burst card.' },
      { id: 'land', t: 'LAND', d: 'Touch down on your own airfield to get new cards.' },
      { id: 'route', t: 'Route', d: 'A dashed line and a faded plane: the way it will fly and where it ends.' },
      { id: 'arrows', t: 'Facing arrows', d: 'Tap one to pick the way the plane ends up facing. Red: that way attacks. −1 or −2: turning on the spot uses moves.' }
    ];
  }

  function html(o) {
    let s = '', open = false;
    for (const e of entries(o)) {
      if (e.h) { if (open) s += '</div>'; s += `<h3>${esc(e.h)}</h3><div class="keyGrid">`; open = true; continue; }
      s += `<div class="ki"><canvas data-key="${e.id}" width="${PX}" height="${PX}" aria-hidden="true"></canvas><div><b>${e.t}</b><span>${esc(e.d)}</span></div></div>`;
    }
    return s + (open ? '</div>' : '');
  }

  // ---------- the pictures ----------
  const FIELD = '#a7b27c', STRIP = '#b7c590';
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function ground(c, fill) { c.fillStyle = fill || FIELD; c.fillRect(0, 0, PX, PX); c.strokeStyle = 'rgba(60,50,30,.16)'; c.lineWidth = 1; c.strokeRect(0.5, 0.5, PX - 1, PX - 1); }
  function plane(c, color, x, y, ang, k, o) { c.save(); c.translate(x, y); c.rotate(ang); RND.drawPlane(c, color, Object.assign({ scale: k }, o || {})); c.restore(); }
  function shadow(c, x, y, ang, k) { c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha = 0.9; RND.drawShadow(c, { scale: k }); c.restore(); }
  function star(c, x, y, r) { c.fillStyle = '#ffd24a'; c.strokeStyle = '#5a3c00'; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); c.stroke(); }
  function pill(c, text, x, y, bg, fg, fs) { c.font = `800 ${fs || 10}px "Barlow Semi Condensed", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(text).width + 8, h = (fs || 10) + 4; c.fillStyle = bg; rr(c, x - w / 2, y - h / 2, w, h, 4); c.fill(); c.fillStyle = fg; c.fillText(text, x, y + 0.5); }
  // a lit square as the map draws it (the flat map and the 3D tiles use slightly different colours)
  function tile(c, kind, flat) {
    const rgb = flat ? { risk100: '200,40,30', land: '255,255,255', risk: '255,190,80', attack: '255,246,200', plain: '255,246,200' }[kind]
                     : { risk100: '217,51,38', land: '255,255,255', risk: '255,184,77', attack: '255,107,77', plain: '255,242,184' }[kind];
    c.fillStyle = `rgba(${rgb},.3)`; c.strokeStyle = `rgba(${rgb},.95)`; c.lineWidth = 2.5; rr(c, 8, 8, 48, 48, 9); c.fill(); c.stroke();
  }
  function flakPic(c, a, own, sqId) { ground(c, STRIP); c.save(); c.translate(32, 25); RND.drawFlak(c, SQ[sqId].color, a, own); c.restore(); }

  function draw(c, id, o) {
    const flat = !!o.flat, mySide = o.side == null ? 0 : o.side, foe = 1 - mySide;
    const mine = SQ[mySide * 2], theirs = SQ[foe * 2];
    const E = 0, N = -Math.PI / 2;
    switch (id) {
      case 'side0': case 'side1': {
        const s = id === 'side0' ? 0 : 1, a = s === 0 ? 0 : Math.PI;
        ground(c); plane(c, SQ[s * 2].color, 32, 17, a, 0.42); plane(c, SQ[s * 2 + 1].color, 32, 47, a, 0.42); break;
      }
      case 'nose': {
        ground(c); plane(c, mine.color, 24, 32, E, 0.62);
        c.fillStyle = 'rgba(255,246,200,.95)'; c.strokeStyle = '#2a1e0e'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(60, 32); c.lineTo(48, 24); c.lineTo(51, 32); c.lineTo(48, 40); c.closePath(); c.fill(); c.stroke(); break;
      }
      case 'air': {
        ground(c);
        if (flat) { shadow(c, 40, 44, N, 0.6); plane(c, mine.color, 28, 26, N, 0.6, { prop: 1.1 }); }
        else {
          c.strokeStyle = mine.color; c.globalAlpha = 0.85; c.lineWidth = 3.5; c.beginPath(); c.ellipse(32, 52, 13, 5, 0, 0, TAU); c.stroke();
          c.globalAlpha = 0.55; c.lineWidth = 1.5; c.beginPath(); c.moveTo(32, 52); c.lineTo(32, 26); c.stroke(); c.globalAlpha = 1;
          plane(c, mine.color, 32, 22, N, 0.55, { prop: 1.1 });
        }
        break;
      }
      case 'parked': {
        ground(c, STRIP); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(20, 54); c.lineTo(44, 54); c.moveTo(32, 54); c.lineTo(32, 46); c.stroke();
        plane(c, mine.color, 32, 30, mySide === 0 ? E : Math.PI, 0.6); break;
      }
      case 'ace': {
        ground(c); plane(c, mine.color, 32, 38, N, 0.55, { prop: 1.1 }); star(c, 25, 11, 6); star(c, 39, 11, 6); break;
      }
      case 'wreck': {
        ground(c); c.save(); c.translate(32, 32); c.rotate(0.7);
        c.fillStyle = 'rgba(30,25,20,.45)'; c.beginPath(); c.ellipse(0, 0, 22, 14, 0, 0, TAU); c.fill();
        c.fillStyle = '#4a4036'; c.fillRect(-14, -3, 26, 6); c.fillStyle = darken(theirs.color, 0.45); c.fillRect(-4, -14, 9, 26);
        c.restore(); break;
      }
      case 'sel': case 'movable': {
        ground(c); const sel = id === 'sel';
        if (sel) { c.strokeStyle = flat ? '#fff6c8' : '#ffdb59'; c.lineWidth = 3; c.setLineDash([6, 4]); } else { c.strokeStyle = 'rgba(255,246,200,.85)'; c.lineWidth = 3; }
        c.beginPath(); c.arc(32, 32, 27, 0, TAU); c.stroke(); c.setLineDash([]);
        plane(c, mine.color, 32, 32, N, 0.6, { prop: 1.1 }); break;
      }
      case 'field': {
        ground(c); c.fillStyle = STRIP; rr(c, 4, 4, 56, 56, 9); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.setLineDash([5, 4]); rr(c, 7, 7, 50, 50, 7); c.stroke(); c.setLineDash([]);
        c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.beginPath(); c.moveTo(30, 50); c.lineTo(52, 50); c.moveTo(41, 50); c.lineTo(41, 40); c.stroke();
        const hx = 22, hy = 26; c.fillStyle = '#d8ccaa'; c.beginPath(); c.moveTo(hx - 15, hy + 11); c.lineTo(hx, hy - 12); c.lineTo(hx + 15, hy + 11); c.closePath(); c.fill();
        c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.moveTo(hx, hy - 12); c.lineTo(hx + 15, hy + 11); c.lineTo(hx, hy + 11); c.closePath(); c.fill();
        c.fillStyle = mine.color; c.fillRect(hx - 4, hy - 17, 10, 5); break;
      }
      case 'flakOwn': flakPic(c, { shown: false, hit: true }, true, mySide * 2); break;
      case 'flakEnemy': flakPic(c, { shown: false, hit: false }, false, foe * 2); break;
      case 'flakShown': {
        ground(c, STRIP);
        c.save(); c.translate(17, 22); c.scale(0.62, 0.62); RND.drawFlak(c, theirs.color, { shown: true, hit: true }, false); c.restore();
        c.save(); c.translate(47, 42); c.scale(0.62, 0.62); RND.drawFlak(c, theirs.color, { shown: true, hit: false }, false); c.restore(); break;
      }
      case 'factory': case 'bridge': case 'bombed': {
        ground(c); c.save(); c.translate(id === 'bridge' ? 32 : 34, 34); c.scale(0.92, 0.92);
        RND.drawTarget(c, id === 'bridge' ? 'bridge' : 'factory', id === 'bombed', 1, SIDE_FLAG[foe]); c.restore(); break;
      }
      case 'nml': {
        ground(c);
        const g = c.createLinearGradient(8, 0, 56, 0); g.addColorStop(0, 'rgba(120,100,70,0)'); g.addColorStop(0.2, 'rgba(118,96,66,.9)'); g.addColorStop(0.8, 'rgba(118,96,66,.9)'); g.addColorStop(1, 'rgba(120,100,70,0)');
        c.fillStyle = g; c.fillRect(8, 0, 48, PX);
        for (const [x, y, s] of [[28, 12, 5], [38, 30, 7], [26, 46, 4], [36, 56, 5], [31, 22, 3]]) { c.fillStyle = 'rgba(70,55,38,.75)'; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); c.fillStyle = 'rgba(150,130,95,.6)'; c.beginPath(); c.arc(x - s * 0.25, y - s * 0.25, s * 0.55, 0, TAU); c.fill(); }
        for (const tx of [12, 52]) { c.strokeStyle = '#4b3b28'; c.lineWidth = 4; c.beginPath(); c.moveTo(tx, -2); for (let y = 0; y <= PX + 8; y += 10) c.lineTo(tx + ((y / 10) % 2 ? 4 : -4), y); c.stroke(); c.strokeStyle = 'rgba(200,180,140,.45)'; c.lineWidth = 1; c.stroke(); }
        break;
      }
      case 'haze': {
        ground(c); c.fillStyle = '#9bb07a'; c.fillRect(0, 0, 30, PX);
        if (flat) { c.fillStyle = 'rgba(70,64,52,.38)'; c.fillRect(32, 0, 32, PX); c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(36, 4, 24, 24); c.fillRect(36, 36, 24, 24); }
        else { c.fillStyle = 'rgba(92,90,77,.55)'; c.fillRect(32, 0, 32, PX); for (const [x, y, r] of [[42, 12, 9], [55, 26, 8], [44, 40, 10], [56, 54, 7], [38, 58, 6]]) { const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(219,217,204,.75)'); gr.addColorStop(1, 'rgba(219,217,204,0)'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } }
        c.strokeStyle = 'rgba(60,50,30,.3)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(32, 0); c.lineTo(32, PX); c.stroke(); c.setLineDash([]); break;
      }
      case 'dest': ground(c); tile(c, 'plain', flat); break;
      case 'risk': ground(c); tile(c, 'risk', flat); if (flat) { c.font = '800 12px "Barlow Semi Condensed", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#2a1e0e'; c.fillText('flak?', 32, 45); } else pill(c, 'flak?', 32, 45, 'rgba(120,70,10,.85)', '#fff', 11); break;
      case 'flak': ground(c); tile(c, 'risk100', flat); if (flat) { c.font = '800 12px "Barlow Semi Condensed", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('FLAK', 32, 45); } else pill(c, 'FLAK', 32, 45, '#7c1f19', '#fff', 11); break;
      case 'attack': ground(c); tile(c, 'attack', flat); pill(c, 'ATTACK', 32, 20, '#b3261e', '#fff', 11); break;
      case 'bomb': ground(c); tile(c, 'plain', flat); pill(c, 'BOMB', 32, 20, '#e07a1f', '#fff', 11); break;
      case 'land': ground(c, STRIP); tile(c, 'land', flat); pill(c, 'LAND', 32, 45, '#fff', '#2a1e0e', 11); break;
      case 'route': {
        ground(c); c.strokeStyle = 'rgba(255,250,230,.95)'; c.lineWidth = 3; c.setLineDash([6, 5]); c.lineCap = 'round';
        c.beginPath(); c.moveTo(8, 56); c.lineTo(8, 40); c.quadraticCurveTo(8, 28, 22, 28); c.lineTo(40, 28); c.stroke(); c.setLineDash([]);
        c.globalAlpha = 0.6; plane(c, mine.color, 44, 26, E, 0.5, { prop: 1.1 }); c.globalAlpha = 1; break;
      }
      case 'arrows': {
        ground(c);
        const arrow = (x, y, ang, attack, R) => { c.save(); c.translate(x, y); c.fillStyle = attack ? 'rgba(200,57,47,.96)' : 'rgba(255,244,214,.93)'; c.strokeStyle = '#2a1e0e'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.stroke(); c.rotate(ang); const k = R / 22; c.fillStyle = attack ? '#fff' : '#2a1e0e'; c.beginPath(); c.moveTo(13 * k, 0); c.lineTo(-6 * k, -11 * k); c.lineTo(-2 * k, 0); c.lineTo(-6 * k, 11 * k); c.closePath(); c.fill(); c.restore(); };
        arrow(18, 20, N, false, 12); arrow(46, 20, E, true, 12);
        pill(c, 'Side', 46, 40, '#c8392f', '#fff', 10); pill(c, '−1', 18, 40, 'rgba(30,24,14,.88)', '#fff', 10); break;
      }
    }
  }
  function darken(hex, k) { const n = parseInt(hex.slice(1), 16); const f = v => Math.round(v * (1 - k)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }

  function paint(el, o) {
    const dpr = Math.min(root.devicePixelRatio || 1, 3);
    el.querySelectorAll('canvas[data-key]').forEach(cv => {
      cv.width = Math.round(PX * dpr); cv.height = Math.round(PX * dpr); cv.style.width = cv.style.height = PX + 'px';
      const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      try { draw(c, cv.dataset.key, o); } catch (e) { /* a picture that fails to draw leaves its words */ }
    });
  }

  root.SAKey = { entries, html, paint };
})(typeof window !== 'undefined' ? window : globalThis);
