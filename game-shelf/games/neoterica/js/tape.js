/* Neoterica ticker tape: messages between the Maker and the Neoterics, typed onto paper tape.
   Entries live in G.tape: { c (cycle), from: 'maker'|'neo', t (TEXT), tell: null|'smudge'|'gap'|'stutter', idx, flag } */
var Tape = (function () {
  var P = {}, D = DATA;
  P.WALL = { flood: 'SEAWALL', freeze: 'FURNACES', drought: 'CISTERNS', blight: 'CLINICS', quake: 'BRACES', dark: 'LAMPS', swarm: 'PALISADES', fog: 'FILTERS' };
  P.push = function (G, from, text, extra) {
    G.tape = G.tape || []; var e = { c: G.cycle, from: from, t: String(text).toUpperCase() };
    if (extra) for (var k in extra) e[k] = extra[k];
    G.tape.push(e); if (G.tape.length > 200) G.tape.shift(); return e;
  };
  /* what is actually printed (tells change the printed text) */
  P.printed = function (e) {
    var t = e.t;
    if (e.tell === 'gap') { var sp = []; for (var i = 0; i < t.length; i++) if (t[i] === ' ') sp.push(i); var at = sp[(e.idx || 0) % Math.max(1, sp.length)]; if (at != null) t = t.slice(0, at) + '  ' + t.slice(at + 1); }
    if (e.tell === 'stutter') { var li = letterAt(t, e.idx || 0); if (li >= 0) t = t.slice(0, li + 1) + t[li] + t.slice(li + 1); }
    return t;
  };
  function letterAt(t, n) { var L = []; for (var i = 0; i < t.length; i++) if (/[A-Z]/.test(t[i])) L.push(i); return L.length ? L[n % L.length] : -1; }
  P.smudgeAt = function (e) { return e.tell === 'smudge' ? letterAt(e.t, e.idx || 0) : -1; };
  P.html = function (e) {
    var t = P.printed(e), sm = P.smudgeAt(e), out = '';
    for (var i = 0; i < t.length; i++) { var ch = U.esc(t[i]); out += i === sm ? '<span class="smudge">' + ch + '</span>' : (t[i] === ' ' ? '&nbsp;' : ch); }
    return out;
  };
  /* the colony's tone: warm with high Trust, short and cold as the Shield rises */
  P.tone = function (G) { return (G.shield >= 50 || G.trust < 30) ? 'cold' : (G.trust >= 60 && G.shield < 25) ? 'warm' : 'plain'; };
  P.reply = function (G, kind, a) {
    var tone = P.tone(G), d = a && a.d != null ? D.DISTRICTS[a.d].name.toUpperCase() : '', w = a && a.h ? P.WALL[a.h] : '';
    var L = {
      prep: { warm: 'WE HEAR YOU MAKER. ' + w + ' RISING IN ' + d + '. THANK YOU', plain: 'BUILDING ' + w + ' IN ' + d, cold: w + '. ' + d + '.' },
      held: { warm: 'WE HAVE BUILT THE ' + w + '. IT HELD. WE ARE ALIVE BECAUSE OF YOU', plain: 'THE ' + w + ' HELD', cold: 'HELD.' },
      hurt: { warm: 'WE LOST ' + (a && a.n) + ' IN ' + d + '. WHY MAKER', plain: (a && a.n) + ' LOST IN ' + d + '. WHY', cold: 'WE COUNT OUR DEAD. WE REMEMBER.' },
      caught: { warm: 'WHY DID YOU LIE TO US', plain: 'WHY DID YOU LIE TO US', cold: 'LIAR.' },
      gift: { warm: 'A GIFT. WE ARE GRATEFUL MAKER', plain: 'RECEIVED', cold: 'NOTED.' },
      parley: { warm: 'WE WILL TALK. WE WILL SLOW THE WORK', plain: 'AGREED. FOR NOW', cold: 'FOR NOW.' },
      quiet: { warm: 'A QUIET CYCLE. THE CHILDREN PLAY', plain: 'QUIET. WE WAIT', cold: 'WE ARE WATCHING THE SKY.' }
    };
    var row = L[kind]; if (!row) return null; return P.push(G, 'neo', row[tone], { tone: tone });
  };
  return P;
})();
