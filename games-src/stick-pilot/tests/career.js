// node tests/career.js [game folder] [chance of landing]: whole careers on paper. Every flight ends by the real rules (finish()), landed or crashed by
// chance; the player buys the first plane they can. How many flights to the first bought plane, and what is left after a company dies?
const { chromium } = require('playwright'), path = require('path'), DIR = path.resolve(process.argv[2] || path.join(__dirname, '..')), ONLY = +process.argv[3];
(async () => {
  const b = await chromium.launch(); let bad = 0;
  await Promise.all((ONLY ? [ONLY] : [.5, .68]).map(async LAND => {
    const p = await b.newPage(); p.on('pageerror', e => { bad++; console.log('FAIL ' + e.message); }); await p.goto('file://' + DIR + '/index.html');
    const r = await p.evaluate(LAND => {
      const G = StickPilot, first = [], co = [], died = [], N = 60, MAX = 60, $ = i => document.getElementById(i); let kept = 0, lostAll = 0;
      for (let c = 0; c < N; c++) {
        localStorage.removeItem('sp:hangar'); localStorage.setItem('sp:license', 3); G.state = {};  if (G.freshHangar) G.freshHangar(); G.state = { exam: 3, flights: 0, fares: 0, level: 1, cash: 1100 }; G.hangar(); let got = 0, last = 0;
        for (let i = 1; i <= MAX && !got; i++) {
          let g = 0; while (g++ < 8 && G.state.insp && !document.querySelector('[data-tab=jobs]') && $('b1')) $('b1').click();
          G.state.insp = 9; G.state.check = null; if (!document.querySelector('[data-tab=shop]')) G.hangar();
          document.querySelector('[data-tab=shop]').click(); const buy = [...document.querySelectorAll('[data-plane]')].filter(e => !e.disabled && +e.dataset.plane)[0]; if (buy) { buy.click(); got = i; break; }
          const j = (G.state.jobs || [])[0]; if (!j) { G.hangar(); continue; }
          G.begin({ from: G.state.at, to: j.to, wx: G.weather('breezy', G.state.at, j.to), job: j }); const f = G.flight, fl = G.state.flights;
          if (Math.random() < LAND) f.over = { kind: 'landed', strip: j.to }; else { const dead = Math.random() < .6; f.over = { kind: 'crash', cause: 'met a hill', dead, pd: dead && Math.random() < .6 }; }
          G.finish(); if ($('jar') && G.state.cash > 500) $('jar').click(); // a player who saves, but keeps enough to fly on
          if (/bank took/i.test($('panel').textContent)) { co.push(i - last); last = i; }
        }
        first.push(got || 999);
      }
      const q = (a, k) => a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length * k)] : null; return { mid: q(first, .5), fast: q(first, .25), slow: q(first, .75), never: first.filter(v => v === 999).length, N, company: q(co, .5), closed: co.length };
    }, LAND);
    console.log(`lands ${LAND * 100}%: first bought plane after ${r.mid} flights (a quarter by ${r.fast}, three quarters by ${r.slow}; ${r.never} of ${r.N} never in 60). ${r.closed} companies closed, half of them within ${r.company} flights.`);
    if (!process.argv[2] && r.never > r.N * .1) { bad++; console.log('FAIL more than 1 in 10 never own a plane'); }
  }));
  await b.close(); process.exit(bad ? 1 : 0);
})();
