/* Neoterica: the ❓ help buttons. One table of plain-words help, keyed by card or panel type.
   Help.q(key) gives the ❓ markup; tapping it opens a short popup: what each piece of info means, and why it matters.
   Words follow docs/glossary.md (one word, one meaning). Add an entry here for every new card or panel type. */
var Help = (function () {
  var H = {};
  H.TEXT = {
    crisis: ['Crisis card', [
      '<b>They build:</b> the defense they make if you warn them (like 🧱 Levees). The right defense saves lives.',
      '<b>They invent:</b> the kind of blueprint this crisis leads to. Buyers pay more for some kinds.',
      '<b>Costs:</b> the machine fee you pay to run it (Mild to Brutal).',
      '<b>🔧 Level:</b> the machine’s level. Upgrade the machine in the 🧪 Lab to unlock Harsh and Brutal.']],
    forecast: ['📘 Forecast', [
      'Shows what will probably happen if you send this crisis: what it costs, how many may die, and the chance of an invention.',
      'Warning them (📣) means fewer deaths and a planned invention. Silence or a lie (🤫) is riskier but can spark a bigger invention.',
      '🤝 Trust goes up when you tell the truth and down when they suffer by surprise.']],
    plan: ['Planning a crisis', [
      '<b>Where:</b> the district it hits. 👥 is how many live there, 🧱 how ready their defenses are.',
      '<b>How harsh:</b> stronger crises kill more but teach more. <b>Hits in:</b> more cycles give them more time to prepare.',
      '<b>What you tell them:</b> the truth, a lie, or nothing. It changes 🤝 Trust and their secret 🛡️ Shield.']],
    supply: ['📦 Supply drop', [
      'Pay to drop food and tools into one district.',
      'It raises 🤝 Trust and helps them grow. Use it to make up for a hard cycle.']],
    tray: ['📜 Out-tray', [
      'Blueprints are the plans for inventions the Neoterics made. They slide out of the hatch.',
      '<b>💰 Sell</b> for cash now. <b>🧪 Keep</b> it as a lab perk. <b>🤲 Give back</b> to raise 🤝 Trust and 🧠 Know-how.',
      'Tier = how advanced it is. Higher tiers sell for more. Blueprints go stale, so do not wait too long.']],
    blueprint: ['Blueprint', [
      '<b>★ Tier and kind:</b> how advanced it is and which kind (like ⚙️ Machines). Higher tier = more cash.',
      '<b>🟢🟡🔴 Risk:</b> how badly a buyer could misuse it. Misuse can make the news and raise 👀.',
      '<b>💡 Sell / Hold:</b> advice on whether now is a good time to sell.']],
    market: ['📋 Market Board', [
      'Prices for each kind of blueprint (at Tier 2). They change with the seasons and the news.',
      '<b>📈 📉 News</b> shows why a price went up or down.',
      'Sell when a price is high. Selling lots of one kind makes that kind cheaper for a while.']],
    buyers: ['🧑‍💼 Buyers', [
      'The people in town who might buy your blueprints, and the kinds they want.',
      '<b>🙂 Good / 😐 Business / 😈 Shady:</b> what they do with inventions. Shady buyers pay more but misuse them.',
      '<b>🤍 bar:</b> how much they like you. Fair deals raise it; pushing too hard lowers it.']],
    haggle: ['🤝 Selling', [
      'Pick a buyer, then slide the price. The higher you ask, the lower the chance they say yes.',
      'If they walk out, you can try another buyer. “Take their offer” is always safe.']],
    watching: ['👀 Watching meters', [
      'Six agencies watch your lab. Each meter goes from 0 to 100.',
      'Meters rise when your lab draws attention (glows, leaks, shady sales). Paperwork and quiet cycles cool them.',
      'At 100 an agency acts against you: fines, raids, or blocked sales.']],
    tech: ['🌳 Lab tech tree', [
      'Spend 📓 Lab notes and cash to research. You earn notes by watching crises.',
      'Each branch has three tiers; a tier needs the one before it.',
      'Research unlocks new crisis machines and better tools (like a bigger 🔍 spy lens).']],
    machines: ['🛠️ Your machines', [
      'Each bench machine runs one kind of crisis card.',
      '<b>Level:</b> upgrade to unlock Harsh and Brutal. <b>🔧 Broken:</b> pay to repair it, or its card cannot be played.']],
    compass: ['🧭 Fate Compass', [
      'The endings your game is drifting toward, and how close each one is.',
      '❔ means an ending you have not found yet. Read the riddle for a clue.',
      'Early on it is foggy. Research and better seers make it clearer.']],
    stats: ['Top bar', [
      '<b>💰</b> your cash. <b>👥</b> how many Neoterics. <b>🤝</b> Trust: how much they like you.',
      '<b>🧠</b> Know-how: how clever they are. <b>🛡️</b> their secret Shield: at 100% they seal you out.',
      '<b>🧾</b> the lab bill due this cycle. <b>👀</b> how closely the agencies watch you.']],
    report: ['Cycle report', [
      '<b>What just happened</b> sums up the cycle in a few lines. The numbers below show how each meter changed.',
      'You can reply on the 📠 tape. Kind words raise 🤝 Trust a little.']],
    endings: ['📕 Endings Book', [
      'Every ending you have found, kept across all your games.',
      'Locked endings show a riddle. Play a different way to find them.']],
    tape: ['📠 Tape log', [
      'Every message on the ticker tape, newest first.',
      'Compare what was said with what really happened, to spot lies.']],
    jobs: ['Assign your people', [
      'Drag your people to jobs. Each job grows a different thing.',
      '<b>Defenses</b> protect against the next crisis. <b>Shield (secret)</b> helps you seal out the Maker, but if the Maker sees it, Suspicion rises.']],
    tankdef: ['Defenses', [
      'Pick which crisis your defenses get ready for, and where.',
      'Guess right and fewer people die. The Maker’s tape may tell the truth, or lie.']],
    makertape: ['📠 The Maker’s tape', [
      'What the Maker tells you about the next crisis. It might be true, or a lie.',
      'Look for odd tapes: smudges, wide gaps, stutters. Your seers 🔮 can help.']],
    fake: ['🎭 Fake blueprint', [
      'Hand the Maker a fake invention to keep it happy while you work on the Shield.',
      'If it is caught, Suspicion jumps.']],
    hidden: ['🙈 Hidden inventions', [
      'Inventions you kept for yourselves instead of handing over.',
      'They make you stronger, but the Maker may notice they are missing.']],
    seers: ['🔮 Seers', [
      'Your seers guess what the Maker will really do.',
      'Better seers guess more often and more correctly.']],
    makerwatch: ['👁️ The Maker', [
      'How often the Maker looks into the tank, and what it is like.',
      'Shield work that is seen raises Suspicion. Work when it is not looking.']],
    words: ['Game words', [
      '<b>Neoterics:</b> the tiny people in your tank. <b>Cycle:</b> one turn; each cycle is a whole generation (Gen) for them.',
      '<b>🧠 Know-how:</b> how clever they are. <b>Blueprint:</b> the plans of an invention they made; you can sell it. <b>Tier:</b> how advanced a blueprint is (1 to 4).',
      '<b>Mild / Harsh / Brutal:</b> how strong a crisis is. <b>Defenses:</b> what they build to stay safe (levees, lamps, braces...).',
      '<b>🛡️ Shield:</b> their secret wall to seal you out. <b>Radicals:</b> angry Neoterics who push the Shield. <b>Lab bills (upkeep):</b> what your lab costs each cycle.']],
    category: ['Invention kinds', [
      'Every blueprint is one kind: 💧 Water, ♨️ Heat, 🌾 Farming, 💊 Medicine, 🔩 Building, ⚡ Power, ⚙️ Machines, ⚗️ Chemicals or ⚖️ People skills.',
      'Each crisis teaches one kind. Tap a kind’s ❓ on the Market Board to see which crises lead to it and what keeping one does.']],
    neotree: ['🐜 Their own tree', [
      'Things the Neoterics learn by themselves as 🧠 Know-how grows.',
      'Higher Know-how also means better inventions, and a faster Shield.']]
  };
  H.q = function (key) {
    return '<span class="qhelp" role="button" tabindex="0" data-help="' + key + '" aria-label="What is this?">❓</span>';
  };
  var pop = null;
  H.close = function () { if (pop) { pop.remove(); pop = null; } };
  /* one entry per invention kind, built from the game data so it always matches */
  H.catText = function (c) {
    var D = window.DATA, C = D && D.CATS[c]; if (!C) return null;
    var from = [];
    Object.keys(D.CRISES).forEach(function (k) { if (D.CRISES[k].cat === c) from.push(D.CRISES[k].icon + ' ' + D.CRISES[k].name); });
    if (D.OPTS) Object.keys(D.OPTS).forEach(function (k) { var O = D.OPTS[k]; if (O.teach === c && from.indexOf(O.icon + ' ' + O.name) < 0) from.push(O.icon + ' ' + O.name); });
    return [C.icon + ' ' + C.name, [
      '<b>What it is:</b> one kind of blueprint (' + (D.CAT_USE && D.CAT_USE[c] ? D.CAT_USE[c] : C.name.toLowerCase()) + ').',
      '<b>Comes from:</b> ' + (from.length ? from.slice(0, 5).join(', ') : 'special events') + '.',
      '<b>Inventions like:</b> ' + C.items.slice(0, 3).join(', ') + '.',
      '<b>Keep one as a lab perk:</b> ' + C.perk + '.']];
  };
  H.open = function (key) {
    var e = key.indexOf('cat:') === 0 ? H.catText(key.slice(4)) : H.TEXT[key]; if (!e) return;
    H.close();
    pop = document.createElement('div'); pop.id = 'helppop'; pop.setAttribute('role', 'dialog');
    pop.innerHTML = '<div class="hp-in"><button class="hp-x" aria-label="Close">✕</button><h3>❓ ' + e[0] + '</h3>' + e[1].map(function (l) { return '<p>' + l + '</p>'; }).join('') + '</div>';
    document.body.appendChild(pop);
    pop.querySelector('.hp-x').onclick = function (ev) { ev.stopPropagation(); H.close(); };
    pop.addEventListener('pointerdown', function (ev) { if (ev.target === pop) { ev.stopPropagation(); H.close(); } });
    try { if (window.SFX && SFX.click) SFX.click(); } catch (er) {}
  };
  /* capture phase, so the card under the ❓ never gets the tap (no accidental card picks or blueprint drags) */
  function hit(ev) { var t = ev.target && ev.target.closest ? ev.target.closest('[data-help]') : null; return t; }
  ['pointerdown', 'mousedown', 'touchstart'].forEach(function (n) {
    document.addEventListener(n, function (ev) { if (hit(ev)) { ev.stopPropagation(); } }, true);
  });
  document.addEventListener('click', function (ev) { var t = hit(ev); if (t) { ev.stopPropagation(); ev.preventDefault(); H.open(t.getAttribute('data-help')); } }, true);
  document.addEventListener('keydown', function (ev) {
    if (pop && ev.key === 'Escape') { ev.stopPropagation(); ev.preventDefault(); H.close(); return; }
    var t = document.activeElement; if (t && t.getAttribute && t.getAttribute('data-help') && (ev.key === 'Enter' || ev.key === ' ')) { ev.stopPropagation(); ev.preventDefault(); H.open(t.getAttribute('data-help')); }
  }, true);
  return H;
})();
