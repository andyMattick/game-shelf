/* Chicken Math: the county fair's tips and its games.
 *   Tips: each class's likely entry broken into the parts of its show score (breed, hearts, show stock, quirks,
 *   lessons, the grooming kit), the judge's die and the fair game beside it, what would raise it ("+1: a visit
 *   with her"), and the rivals' likely entries from what anyone can see (breed, show stock, past fair results; never
 *   their hearts or style). After the judging, each of your placings says why in numbers.
 *   Games (fair day, in Summer; 10 to 20 seconds, tap or mouse; each worth 0 to CM.FAIRG_MAX points for one class's
 *   entry): Guess the rooster (his weight from a picture and hints that come as the clock runs), Egg hunt for the
 *   broody hen (find the eggs tucked around the fair pen; a miss costs a second), Chicken hide and seek (she hides
 *   behind one of 12 bales and crates; each empty spot clucks how near she is). Skip forfeits the points. The
 *   rival farms play too, by style (their points come with the morning: CM's botFairGames).
 * Like chores.js, a game only reads the state and sends one action when it ends ({ t: 'fairgame', g, pts | skip }). */
var CMFair = (function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const UI = () => window.CM_UI;
  const st = () => UI().S.st;
  const me = () => st().farms[0];
  const snd = (k, x) => { if (window.CMSound) window.CMSound.play(k, x); };
  const now = () => (window.performance ? performance.now() : Date.now());
  const her = b => (b && b.s === 'r' ? 'him' : 'her'), she = b => (b && b.s === 'r' ? 'he' : 'she');
  const ORD = ['1st', '2nd', '3rd', '4th', '5th'];
  const ICON = { breed: '🐔', hearts: '❤️', stock: '★', showoff: '✨', kit: '🧴', strut: '🎓' };

  // ---------- tips ----------
  // what anyone can see of a rival's bird: its breed, show stock, and the show score it had at an earlier fair
  function lastShown(s, F, b) {
    for (let i = s.fairs.length - 1; i >= 0; i--) for (const cl of s.fairs[i].classes) { const r = cl.rows.find(x => x.f === F.id && x.id === b.id); if (r) return r.show; }
    return null;
  }
  function seenScore(s, F, b) { const last = lastShown(s, F, b); return last != null ? { v: last, how: 'last fair' } : { v: CM.BREED[b.b].show + (b.gs || 0) + CM.COMFORT, how: `breed ${CM.BREED[b.b].show}${b.gs ? ` + ★${b.gs}` : ''} + ~${CM.COMFORT}❤️` }; }
  function rivalEntry(s, F, c) {
    let best = null;
    for (const b of F.birds) if (CM.fairClass(b) === c) { const e = seenScore(s, F, b); if (!best || e.v > best.e.v || (e.v === best.e.v && b.id < best.b.id)) best = { b, e }; }
    return best;
  }
  // "+N: ..." lines, most useful first
  function raiseLines(s, F, b, c) {
    const out = [], left = CM.PETS - F.pets, per = CM.has(b, 'timid') ? 2 : 1, fairNow = CM.isFair(s.t), pre = s.t % 4 <= 1;
    if (b.c < CM.HEARTS) out.push(!pre ? `+${CM.HEARTS - b.c} ❤️ visits with ${her(b)} in Spring and Summer (above ${CM.COMFORT}, hearts fade without them)` : left > 0 ? `+${Math.min(CM.HEARTS - b.c, per * left)} ❤️ time with ${her(b)}: ${left} visit${left > 1 ? 's' : ''} left this season${per > 1 ? ' (shy: 2 hearts a visit)' : ''}` : `+1 ❤️ a visit with ${her(b)} ${fairNow ? 'before next year\'s fair' : 'next season'}`);
    if (!b.gk) { const S = s.market && s.market.stall; out.push(S && S.k === 'groom' && !F.tripped ? `+1 🧴 grooming kit at today's market stall ($${CM.STALL_P.groom})` : `+1 🧴 grooming kit, when its stall comes (Spring or Summer)`); }
    if (fairNow) { const g = CM.FAIRG_KEYS.find(k => CM.FAIR_GAMES[k].cls === c), v = F.fg && F.fg[g]; if (v == null) out.push(`+0–${CM.FAIRG_MAX} 🎪 ${CM.FAIR_GAMES[g].n.toLowerCase()}, on fair day`); }
    if (CM.BREED[b.b].show < 3) out.push(`+${3 - CM.BREED[b.b].show} 🐔 a Silkie or Orpington starts ${3 - CM.BREED[b.b].show} higher than a ${CM.BREED[b.b].n}`);
    if (b.s === 'r' && !CM.has(b, 'strut')) out.push('+1 🎓 Show strut, a lesson for cockerels at chick school');
    if (b.s === 'h' && !CM.has(b, 'manners')) out.push('+0–2 🎓 Show manners (chick school): a die of 1 or 2 counts as 3');
    if (!b.gs) out.push('+1 ★ chicks of a ribbon winner are show stock');
    return pre ? out.slice(0, 4) : out.slice(0, 3);
  }
  function partsHtml(b) {
    const P = CM.showParts(b), tot = P.reduce((x, p) => x + p.v, 0);
    return `<div class="parts">${P.map(p => `<span class="pt" data-part="${p.k}" data-v="${p.v}" title="${esc(p.n)}">${ICON[p.k] || ''} ${esc(p.k === 'breed' ? p.n : p.k === 'hearts' ? '' : p.n)} <b>${p.v}</b></span>`).join('<i>+</i>')}<i>=</i><b class="tot" data-total="${tot}">${tot}</b>`
      + `<span class="die" title="the judge's die">+ 🎲 ${CM.has(b, 'manners') ? '3–6' : '1–6'}</span></div>`;
  }
  // a likely entry for each class, its parts, what would raise it, and the rivals beside it
  function tipsHtml(opt) {
    opt = opt || {};
    const s = st(), F = me(), ent = CM.entriesOf(F);
    let h = '';
    for (const c in CM.CLASSES) {
      const b = ent[c];
      if (!b) { if (!opt.compact) h += `<section class="card tipsnone"><h3>${esc(CM.CLASSES[c].n)}</h3><p class="hint">Nobody to show: ${esc(CM.CLASSES[c].d.toLowerCase())}.</p></section>`; continue; }
      const mine = CM.showScore(b), g = CM.FAIRG_KEYS.find(k => CM.FAIR_GAMES[k].cls === c), gv = F.fg && F.fg[g];
      const fgl = !CM.isFair(s.t) ? '' : gv == null ? `<span class="fgp" title="${esc(CM.FAIR_GAMES[g].n)}">+ 🎪 0–${CM.FAIRG_MAX}</span>` : `<span class="fgp done">+ 🎪 ${gv > 0 ? gv : 0}${gv === -1 ? ' (skipped)' : ''}</span>`;
      const riv = s.farms.filter(G => G.id !== F.id).map(G => {
        const r = rivalEntry(s, G, c); if (!r) return `<div class="rv"><span>${esc(G.name)}</span><small>nobody to show</small></div>`;
        const d = mine - r.e.v, word = d >= 3 ? 'you lead' : d <= -3 ? 'they lead' : 'close: the die decides';
        return `<div class="rv ${d >= 3 ? 'ahead' : d <= -3 ? 'behind' : 'even'}">${Draw.portrait(r.b, 30)}<span><b>${esc(r.b.nm)}</b> <small>${esc(G.name)} · ${esc(CM.BREED[r.b.b].n)}</small></span><span class="est" title="${esc(r.e.how)}">≈ ${r.e.v} <small>${esc(r.e.how)}</small></span><em>${word}</em></div>`;
      }).join('');
      if (opt.compact) { h += `<div class="tips compact" data-c="${c}" data-id="${b.id}">${Draw.portrait(b, 34)}<span class="tn"><b>${esc(b.nm)}</b> <small>${esc(CM.CLASSES[c].n)}</small></span>${partsHtml(b)}</div>`; continue; }
      h += `<section class="card tips" data-c="${c}" data-id="${b.id}"><div class="tiphead">${Draw.portrait(b, 44)}<span><b>${esc(b.nm)}</b> <small>${esc(CM.CLASSES[c].n)} · ${esc(CM.BREED[b.b].n)}</small></span></div>${partsHtml(b).replace('</div>', fgl + '</div>')}
        <h4>To raise it</h4><ul class="raise">${raiseLines(s, F, b, c).map(l => `<li>${esc(l)}</li>`).join('')}</ul>
        <h4>Rivals' likely entries <small>from what you can see</small></h4><div class="rivals">${riv}</div>${(opt.pick && opt.pick[c]) || ''}</section>`;
    }
    return h;
  }
  // after the judging: why a placing, in numbers
  function placingWhy(fr, cl, r) {
    const rows = cl.rows, i = rows.indexOf(r), S = st();
    const nm = row => `${S.farms[row.f].name}'s ${row.nm}`;
    const sum = `${r.show} + roll ${r.eff}${r.eff !== r.roll ? ` (a ${r.roll}, steadied)` : ''}${r.mini ? ` + ${r.mini} game${r.mini > 1 ? 's' : ''}` : ''} = ${r.score}`;
    const vs = i > 0 ? `; ${nm(rows[i - 1])} had ${rows[i - 1].score}` : rows[1] ? `; next, ${nm(rows[1])} had ${rows[1].score}` : '; nobody else entered';
    // a tie on the total: the better show score goes first, then the farm that comes first in the list
    const tied = rows.find(x => x !== r && x.score === r.score), ahead = tied && rows.indexOf(tied) > i;
    const tie = !tied ? '' : ` A tie on ${r.score} goes to the better show score: ${r.nm} ${r.show}, ${tied.nm} ${tied.show}${r.show === tied.show ? `; level there too, so ${ahead ? r.nm : tied.nm} went first by the order of the farms` : ''}.`;
    return `${r.nm} placed ${ORD[i] || i + 1 + 'th'} of ${rows.length}: ${sum}${vs}.${tie}`;
  }
  // the judge's sheet: the game's points, a line of their own
  function miniLine(r) {
    if (r.mini == null || !r.mg || !CM.FAIR_GAMES[r.mg]) return '';
    const G = CM.FAIR_GAMES[r.mg];
    return `<small class="minib">${r.skip ? `${G.icon} ${esc(G.w)} skipped: +0` : `${G.icon} +${r.mini} from ${esc(G.w)}`}</small>`;
  }
  // the Fair tab's games card
  function gamesHtml() {
    const s = st(), F = me(), ent = CM.entriesOf(F), mine = UI().myTurn();
    return `<section class="card fairgames"><h3>🎪 Fair-day games <small>up to +${CM.FAIRG_MAX} each for one entry</small></h3>${CM.FAIRG_KEYS.map(g => {
      const G = CM.FAIR_GAMES[g], b = ent[G.cls], v = F.fg && F.fg[g], why = CM.check(s, 0, { t: 'fairgame', g, pts: 0 });
      return `<div class="fgrow"><span class="fgi">${G.icon}</span><span class="fgt"><b>${esc(G.n)}</b><small>${b ? `for ${esc(b.nm)} (${esc(CM.CLASSES[G.cls].n.toLowerCase())})` : `no ${esc(CM.CLASSES[G.cls].n.toLowerCase().replace('best ', ''))} entered: points won't count`}</small></span>${v != null ? `<b class="fgdone">${v === -1 ? 'skipped' : `+${v} ✓`}</b>` : `<button class="btn small go" data-a="fgPlay" data-g="${g}" type="button" ${mine && !why ? '' : 'disabled'}>Play</button>`}</div>`;
    }).join('')}<p class="hint">Short games, 10 to 20 seconds. They add a little; the bird and the judge's die still decide. Skip one and its points are lost.</p></section>`;
  }

  // ---------- the games ----------
  let G = null;
  function root() {
    let el = $('fairgame');
    if (!el) { el = document.createElement('div'); el.id = 'fairgame'; el.hidden = true; document.body.appendChild(el); el.addEventListener('click', onClick); }
    return el;
  }
  function stop() { if (G && G.timer) clearInterval(G.timer); }
  function close() { stop(); G = null; const el = root(); el.hidden = true; el.innerHTML = ''; el.className = ''; if (UI() && UI().S) UI().render(); }
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // a rooster's usual weight in pounds by breed (the guessing game's answer starts here)
  const LB = { red: 7.5, barred: 9, silkie: 3, leghorn: 6, eeg: 5.5, marans: 8, orpington: 10, sexlink: 8, redsilkie: 5, barredsilkie: 5.5, olive: 6.5, mix: 6.5 };
  const sample = (br, sex) => ({ b: br, s: sex, lk: { col: 0, comb: 1, mark: 0 }, c: 3, q: [], rb: [] });
  function play(g) {
    if (!CM.FAIR_GAMES[g] || CM.check(st(), 0, { t: 'fairgame', g, pts: 0 })) return;
    if (UI().closeSheet) UI().closeSheet();
    stop();
    const ent = CM.entriesOf(me()), D = CM.FAIR_GAMES[g];
    G = { g, D, b: ent[D.cls] || null, phase: 'intro', t0: 0, result: null };
    if (g === 'guess') {
      const r = ent.rooster || sample(pick(['barred', 'orpington', 'red', 'silkie', 'marans']), 'r'), base = LB[r.b] || 7;
      const lb = Math.max(2, Math.round((base + R(-1.5, 1.5)) * 2) / 2), ref = pick([4, 5, 6, 8, 9, 10].filter(x => Math.abs(x - lb) >= 1));
      const lo = Math.max(1.5, lb - pick([0.5, 1, 1.5])), hi = lo + 2;
      G.r = r; G.lb = lb; G.ref = ref; G.v = 7; G.hints = [`${CM.BREED[r.b].n} roosters usually weigh ${Math.max(2, base - 1.5)} to ${base + 1.5} lb.`, `${she(r) === 'he' ? 'He' : 'She'}'s ${lb > ref ? 'heavier' : 'lighter'} than the ${ref} lb sack of feed beside ${her(r)}.`, `The judge, lifting ${her(r)}: “between ${lo} and ${hi} lb.”`];
      G.ms = 20000;
    } else if (g === 'hunt') {
      // the pen: 6 eggs tucked by bales, buckets and tufts; feathers and pebbles to fool you
      const spots = shuffle([[10, 70], [26, 84], [44, 74], [62, 86], [80, 72], [90, 88], [18, 46], [36, 56], [56, 50], [74, 44], [88, 56], [8, 88], [50, 90], [30, 30], [66, 30]]);
      G.eggs = spots.slice(0, 6).map(([x, y]) => ({ x: x + R(-3, 3), y: y + R(-3, 3), col: pick(['white', 'brown', 'cream', 'blue']), found: false, tuck: Math.random() < 0.6 }));
      G.decoys = spots.slice(6, 11).map(([x, y]) => ({ x, y, k: pick(['feather', 'pebble', 'feather']) }));
      G.ms = 15000; G.lost = 0; G.misses = 0;
    } else {
      G.who = ent.young || sample(pick(['barred', 'red', 'silkie', 'eeg']), 'h');
      G.at = Math.floor(Math.random() * 12); G.tried = []; G.ms = 20000; G.clue = '';
      G.props = shuffle(['bale', 'bale', 'bale', 'crate', 'crate', 'bucket', 'sack', 'cart', 'bale', 'crate', 'tarp', 'barrel']);
    }
    const el = root(); el.hidden = false; el.className = 'fg-' + g;
    draw();
  }
  function start() {
    if (!G || G.phase !== 'intro') return;
    G.phase = 'play'; G.t0 = now(); snd('fgstart');
    G.timer = setInterval(tick, 100);
    draw();
  }
  const elapsed = () => now() - G.t0 + (G.lost || 0);
  function tick() {
    if (!G || G.phase !== 'play') return;
    const t = elapsed(), bar = document.querySelector('#fairgame .mgbar i');
    if (bar) bar.style.width = Math.max(0, 100 - 100 * t / G.ms) + '%';
    if (G.g === 'guess') { const n = t < 4000 ? 1 : t < 9000 ? 2 : 3; if (n !== G.shown) { G.shown = n; draw(); } }
    if (G.g === 'seek' && t > 9000 && !G.peek) { G.peek = true; draw(); }
    if (t >= G.ms) finish();
  }
  function rivalsLine() {
    const s = st(), out = s.farms.filter(F => F.id !== 0).map(F => { const v = F.fg && F.fg[G.g]; return v == null ? null : `${F.name} +${Math.max(0, v)}`; }).filter(Boolean);
    return out.length ? `Rivals at ${G.D.w}: ${out.join(' · ')}` : 'The rival farms play on fair day too.';
  }
  function finish() {
    if (!G || G.phase !== 'play') return;
    stop(); G.phase = 'done';
    let pts = 0, head = '', lines = [];
    if (G.g === 'guess') {
      const err = Math.abs(G.v - G.lb); pts = err <= 0.5 ? 2 : err <= 1.5 ? 1 : 0;
      head = `${G.r.nm || 'He'} weighs ${G.lb} lb: you said ${G.v}`;
      lines.push(err === 0 ? 'Spot on! ⭐' : `Off by ${err} lb. Within ½ lb: +2; within 1½ lb: +1.`);
    } else if (G.g === 'hunt') {
      const n = G.eggs.filter(e => e.found).length; pts = n >= 5 ? 2 : n >= 3 ? 1 : 0;
      head = `${n} of ${G.eggs.length} eggs for the broody hen`;
      lines.push(n === G.eggs.length ? 'Every egg! ⭐' : '5 or more eggs: +2; 3 or more: +1.' + (G.misses ? ` ${G.misses} miss${G.misses > 1 ? 'es' : ''} cost a second each.` : ''));
    } else {
      const n = G.tried.length, found = G.tried.indexOf(G.at) >= 0; pts = found ? (n <= 2 ? 2 : n <= 4 ? 1 : 0) : 0;
      head = found ? `Found ${G.who.nm || her(G.who)} in ${n} tap${n > 1 ? 's' : ''}` : `${G.who.nm || 'The bird'} stayed hidden`;
      lines.push(found ? (n <= 2 ? `Straight to ${her(G.who)}! ⭐` : 'In 2 taps: +2; in 4: +1. Listen to the clucks: nearer is louder.') : 'Listen to the clucks: nearer is louder.');
    }
    pts = Math.min(CM.FAIRG_MAX, pts);
    const ok = UI().act({ t: 'fairgame', g: G.g, pts }, true);
    snd('fgdone', { good: pts >= 2 });
    lines.unshift(G.b ? `+${pts} for ${G.b.nm} (${CM.CLASSES[G.D.cls].n.toLowerCase()}) in the ring tonight.` : `+${pts}, but you have no ${CM.CLASSES[G.D.cls].n.toLowerCase().replace('best ', '')} entered.`);
    lines.push(rivalsLine());
    G.result = card(ok ? head : 'Not recorded', ok ? lines : ['It is not your turn.'], pts);
    draw();
  }
  function skip() {
    if (!G || G.phase === 'done') return;
    stop();
    const ok = UI().act({ t: 'fairgame', g: G.g, skip: true }, true);
    G.phase = 'done'; snd('fgmiss');
    G.result = card(ok ? `${G.D.n}: skipped` : 'Not recorded', ok ? [`No points for ${G.b ? G.b.nm : 'that entry'} from ${G.D.w} this fair.`, rivalsLine()] : ['It is not your turn.'], 0);
    draw();
  }
  function card(head, lines, pts) {
    const next = CM.FAIRG_KEYS.find(k => k !== G.g && !(me().fg && me().fg[k] != null));
    return `<div class="scorecard"><div class="fgpts p${pts}">+${pts}</div><h3>${esc(head)}</h3>${lines.filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}</div>
      <div class="row">${next ? `<button class="btn" data-a="fgNext" data-g="${next}" type="button">Next: ${esc(CM.FAIR_GAMES[next].n)}</button>` : ''}<button class="btn go" data-a="mgClose" type="button">Done</button></div>`;
  }
  // ---------- drawing ----------
  function introHtml() {
    const D = G.D, b = G.b;
    const how = { guess: `<li>Set his weight with the slider (or − and +), then <b>Weigh him!</b></li><li>Hints come as the clock runs: wait for more, but don't run out of time.</li><li>Within ½ lb: <b>+2</b>. Within 1½ lb: <b>+1</b>.</li>`,
      hunt: `<li>The broody hen lost ${6} eggs around the fair pen. <b>Tap each egg</b> you spot: some peek out from the straw.</li><li>Feathers and pebbles aren't eggs. A miss costs a second.</li><li>5 or more in 15 seconds: <b>+2</b>. 3 or more: <b>+1</b>.</li>`,
      seek: `<li>${esc((G.who && G.who.nm) || 'A pullet')} hides behind one of 12 bales and crates. <b>Tap one to look.</b></li><li>An empty spot tells you how near ${she(G.who)} is: a loud cluck is next door.</li><li>Found in 2 taps: <b>+2</b>. In 4: <b>+1</b>.</li>` }[G.g];
    return `<div class="mghint"><p>${esc(D.d)} ${b ? `The points go to <b>${esc(b.nm)}</b> (${esc(CM.CLASSES[D.cls].n.toLowerCase())}).` : `<b>You have no ${esc(CM.CLASSES[D.cls].n.toLowerCase().replace('best ', ''))} entered</b>: the points won't count.`}</p><ul>${how}</ul></div>
      <div class="row"><button class="btn go" data-a="fgStart" type="button">Start</button><button class="btn small" data-a="fgSkip" type="button">Skip (no points)</button></div>`;
  }
  function guessHtml() {
    const r = G.r, scale = Math.max(0.7, Math.min(1.5, 0.55 + G.lb / 12)), n = G.shown || 1;
    return `<div class="guess"><div class="scalepic"><svg viewBox="-60 -62 120 72" width="100%" height="150" aria-hidden="true"><rect x="-60" y="-62" width="120" height="72" fill="#f6ecd2"/><path d="M-44 2 h56 M-16 2 v6 M-24 8 h16" stroke="#6b5a40" stroke-width="2.5" fill="none"/><rect x="-46" y="-1" width="62" height="4" rx="2" fill="#8a6a3a"/>${Draw.lookBird(r, -14, -1, 0.8 * scale)}<g transform="translate(36 3)"><rect x="-12" y="-24" width="24" height="24" rx="4" fill="#d8c08a" stroke="#8a6a3a"/><text x="0" y="-13" text-anchor="middle" font-size="6" font-weight="800" fill="#5b4630">FEED</text><text x="0" y="-5" text-anchor="middle" font-size="7" font-weight="800" fill="#5b4630">${G.ref} lb</text></g></svg></div>
      <ol class="hints">${G.hints.slice(0, n).map(x => `<li>${esc(x)}</li>`).join('')}${n < 3 ? '<li class="more">another hint soon…</li>' : ''}</ol>
      <div class="guessrow"><button class="btn" data-a="fgDown" type="button" aria-label="Half a pound less">−</button><input type="range" min="1.5" max="13" step="0.5" value="${G.v}" data-fg="guess" aria-label="Your guess in pounds"><button class="btn" data-a="fgUp" type="button" aria-label="Half a pound more">+</button><b class="lbv">${G.v} lb</b></div>
      <div class="row"><button class="btn go" data-a="fgGuess" type="button">⚖️ Weigh him!</button><button class="btn small" data-a="fgSkip" type="button">Skip (no points)</button></div></div>`;
  }
  const EGGC = { white: '#fbfaf5', brown: '#d9a066', cream: '#f2e2bd', blue: '#a9d4dd' };
  function huntHtml() {
    const n = G.eggs.filter(e => e.found).length;
    const props = '<rect x="0" y="0" width="100" height="100" fill="#cfe0a0"/><path d="M0 12 h100" stroke="#8a6a3a" stroke-width="2"/>' + [8, 28, 48, 68, 88].map(x => `<rect x="${x}" y="2" width="2" height="12" fill="#8a6a3a"/>`).join('')
      + '<rect x="3" y="20" width="22" height="14" rx="2" fill="#e3c463" stroke="#a88a35" stroke-width=".6"/><path d="M5 24 h18 M5 29 h18" stroke="#c9a845" stroke-width=".6"/>'
      + '<rect x="74" y="22" width="20" height="13" rx="2" fill="#e3c463" stroke="#a88a35" stroke-width=".6"/><path d="M76 26 h16 M76 31 h16" stroke="#c9a845" stroke-width=".6"/>'
      + '<path d="M40 22 l3 12 h8 l3 -12 z" fill="#9fb3bf" stroke="#6b7c88" stroke-width=".6"/><rect x="58" y="60" width="14" height="10" fill="#b07a45" stroke="#7a5230" stroke-width=".6"/>'
      + G.decoys.map(d => d.k === 'feather' ? `<path d="M${d.x - 3} ${d.y + 1} q3 -5 7 -2 q-3 1 -7 2" fill="#fff" stroke="#ccc" stroke-width=".3"/>` : `<ellipse cx="${d.x}" cy="${d.y}" rx="1.8" ry="1.3" fill="#eee" stroke="#bbb" stroke-width=".3"/>`).join('');
    const tufts = G.eggs.filter(e => e.tuck && !e.found).map(e => `<path d="M${e.x - 4} ${e.y + 2} l1.5 -4 l1 3 l1.5 -5 l1 4 l1.5 -4 l1 5 z" fill="#8fb85a"/>`).join('');
    const eggs = G.eggs.map((e, i) => `<button class="hegg${e.found ? ' found' : ''}" data-a="hunt" data-i="${i}" data-egg="1" type="button" style="left:${e.x}%;top:${e.y}%" aria-label="${e.found ? 'found egg' : 'something in the straw'}" ${e.found ? 'disabled' : ''}><svg viewBox="0 0 16 20" width="${e.found ? 18 : 12}" height="${e.found ? 22 : 15}" aria-hidden="true"><ellipse cx="8" cy="11" rx="6.5" ry="8" fill="${EGGC[e.col]}" stroke="#b89462"/></svg></button>`).join('');
    return `<div class="mgbar" aria-hidden="true"><i></i></div><div class="pen" data-a="huntMiss"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${props}</svg>${eggs}<svg class="tufts" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${tufts}</svg>${G.flash ? `<span class="miss" style="left:${G.flash.x}%;top:${G.flash.y}%">−1s</span>` : ''}</div>
      <div class="trays"><span>🪺 Eggs found <b>${n} of ${G.eggs.length}</b></span>${G.misses ? `<span>Misses <b>${G.misses}</b></span>` : ''}</div><div class="row"><button class="btn small" data-a="fgSkip" type="button">Skip (no points)</button></div>`;
  }
  const PROP = { bale: '🌾', crate: '📦', bucket: '🪣', sack: '🛍️', cart: '🛒', tarp: '⛺', barrel: '🛢️' };
  function seekHtml() {
    const done = G.phase === 'done';
    return `<div class="mgbar" aria-hidden="true"><i></i></div><p class="clue">${G.clue ? esc(G.clue) : `Where is ${esc(G.who.nm || she(G.who))}? Tap a bale or crate.`}</p><div class="hide">${G.props.map((p, i) => {
      const tried = G.tried.indexOf(i) >= 0, found = tried && i === G.at;
      return `<button class="spot${tried ? ' tried' : ''}${found ? ' found' : ''}${G.peek && i === G.at && !found ? ' peek' : ''}" data-a="seek" data-i="${i}" type="button" ${tried || done ? 'disabled' : ''} aria-label="${p}">${found ? Draw.portrait(G.who, 54) : `<span class="prop">${PROP[p]}</span>`}${tried && !found ? `<small>${esc(G.near[i] || '')}</small>` : ''}${G.peek && i === G.at && !found ? '<i class="tail"></i>' : ''}</button>`;
    }).join('')}</div><div class="row"><button class="btn small" data-a="fgSkip" type="button">Skip (no points)</button></div>`;
  }
  function draw() {
    if (!G) return;
    const el = root();
    let h = `<div class="mgcard${G.drawn ? '' : ' rise'}" role="dialog" aria-label="${esc(G.D.n)}"><div class="mghead"><h2>${G.D.icon} ${esc(G.D.n)}</h2><button class="iconbtn" data-a="mgClose" type="button" aria-label="Close">✕</button></div>`;
    if (G.phase === 'intro') h += introHtml();
    else if (G.phase === 'play') h += G.g === 'guess' ? `<div class="mgbar" aria-hidden="true"><i></i></div>${guessHtml()}` : G.g === 'hunt' ? huntHtml() : seekHtml();
    else h += G.result;
    el.innerHTML = h + '</div>'; G.drawn = true;
    const bar = el.querySelector('.mgbar i'); if (bar && G.phase === 'play') bar.style.width = Math.max(0, 100 - 100 * elapsed() / G.ms) + '%';
    const rng = el.querySelector('input[data-fg="guess"]'); if (rng) rng.oninput = () => { G.v = +rng.value; const v = el.querySelector('.lbv'); if (v) v.textContent = G.v + ' lb'; };
  }
  function seekAt(i) {
    if (!G || G.g !== 'seek' || G.phase !== 'play' || G.over || G.tried.indexOf(i) >= 0) return;
    G.tried.push(i); G.near = G.near || {};
    if (i === G.at) { G.over = true; snd('fgfind'); snd('cluck'); G.clue = `There ${she(G.who)} is!`; draw(); setTimeout(finish, 500); return; }
    const d = Math.abs(i % 4 - G.at % 4) + Math.abs(Math.floor(i / 4) - Math.floor(G.at / 4));
    G.near[i] = d <= 1 ? 'CLUCK!' : d === 2 ? 'cluck' : 'faint…';
    G.clue = d <= 1 ? `A loud CLUCK! ${she(G.who) === 'he' ? 'He' : 'She'}'s right next door.` : d === 2 ? 'A cluck, not far off.' : 'A faint cluck, far away.';
    snd('fgmiss'); snd('cluck', { soft: d > 1, vol: d <= 1 ? 0.26 : d === 2 ? 0.14 : 0.06 });
    if (G.tried.length >= 8) { G.over = true; G.clue = 'Out of looks.'; draw(); setTimeout(finish, 400); return; }
    draw();
  }
  function huntAt(i) {
    if (!G || G.g !== 'hunt' || G.phase !== 'play' || G.over) return;
    const e = G.eggs[i]; if (!e || e.found) return;
    e.found = true; snd('fgfind');
    if (G.eggs.every(x => x.found)) { G.over = true; draw(); setTimeout(finish, 300); return; }
    draw();
  }
  function huntMiss(ev) {
    if (!G || G.g !== 'hunt' || G.phase !== 'play') return;
    const pen = ev.target.closest('.pen'); if (!pen) return;
    const r = pen.getBoundingClientRect();
    G.misses++; G.lost += 1000; snd('fgmiss');
    G.flash = { x: Math.round((ev.clientX - r.left) / r.width * 100), y: Math.round((ev.clientY - r.top) / r.height * 100) };
    draw(); setTimeout(() => { if (G && G.flash) { G.flash = null; if (G.phase === 'play') draw(); } }, 500);
  }
  function nudge(d) { if (!G || G.g !== 'guess') return; G.v = Math.max(1.5, Math.min(13, G.v + d)); draw(); }
  function onClick(e) {
    const t = e.target.closest('[data-a]'); if (!t || t.disabled || !G) return;
    e.stopPropagation();
    switch (t.dataset.a) {
      case 'fgStart': start(); break;
      case 'fgSkip': skip(); break;
      case 'fgGuess': if (G.phase === 'play') finish(); break;
      case 'fgUp': nudge(0.5); break;
      case 'fgDown': nudge(-0.5); break;
      case 'hunt': huntAt(+t.dataset.i); break;
      case 'huntMiss': huntMiss(e); break;
      case 'seek': seekAt(+t.dataset.i); break;
      case 'fgNext': { const g = t.dataset.g; stop(); G = null; play(g); break; }
      // closing mid-game counts what you have so far (no second go); before it starts, nothing is spent
      case 'mgClose': if (G.phase === 'play') { finish(); close(); } else close(); break;
    }
  }
  return { tipsHtml, placingWhy, miniLine, gamesHtml, play, close, open: () => !!G };
})();
