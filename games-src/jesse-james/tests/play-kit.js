// What the vs-bots browser tests and the picture-makers share: today's game is reached the way a player reaches it
// (Gang v Gang, rival gangs; setup offers only the chase's length, the map help and the side: both gangs or the posse).
//   launch(chromium)        a browser that can draw the 3D board without a graphics card
//   url(gl)                 the page: the flat map (quick) unless gl or GL=1 asks for the 3D board
//   start(p, o)             a new chase from the start screen with real clicks: o.side 'j' (both gangs) or 'l' (the
//                           posse), o.short, o.speed (JJ_TEST_SPEED), o.fast (Fast bots), o.store (localStorage first)
//   seat(p, setup)          a seating setup doesn't offer (a bot rival gang, a bot partner), through the test hook
//   myTurn(p, ms)           waits for my move with the board quiet; a paper or card that came up is closed with its own
//                           button, never the curtain. False at once if the chase is over, or if it never came.
//   moveMine(p)             the bot's choice for whoever's move it is, through the game's own commit
//   shooter(p, prefix)      shot(name): a picture in SHOTS=<dir>, and only there; without SHOTS nothing is written
const path = require('path'), fs = require('fs');
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const launch = chromium => chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });
const url = gl => require('./serve.js').url + (gl || process.env.GL ? '' : '?flat=1');
const SHOTS = process.env.SHOTS || null;
// the 3D board without a graphics card draws a few frames a second, and the board's clock goes by frames: the same
// things are waited for, with a higher ceiling
const SLOW = SHOTS || process.env.GL ? 5 : 1;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const shooter = (p, prefix) => async (name, opts) => { if (!SHOTS) return false; await p.screenshot(Object.assign({ path: path.join(SHOTS, `${prefix}${name}.jpg`), type: 'jpeg', quality: 80 }, opts || {})); return true; };
async function start(p, o) {
  o = o || {};
  const sp = o.speed || 1, press = sel => (o.touch ? p.tap(sel) : p.click(sel));
  await p.addInitScript(v => { window.JJ_TEST_SPEED = v; }, sp);
  await p.goto(o.url || url(o.gl)); await p.evaluate(s => { localStorage.clear(); for (const k in s) localStorage.setItem(k, typeof s[k] === 'string' ? s[k] : JSON.stringify(s[k])); }, Object.assign(o.fast ? { 'jj:fast': 'true' } : {}, o.store || {})); await p.reload();
  await p.waitForSelector('#startBots', { state: 'visible' });
  if (o.title) await o.title();
  if (o.short) await press('#lenPick [data-l=short]');
  if (o.side === 'l') await press('#sidePick [data-s=l]');
  await press('#startBots');
  await p.waitForFunction(() => window.__jj && __jj.S.game && __jj.R, null, { timeout: 30000 * SLOW });
}
const seat = (p, setup) => p.evaluate(s => window.__jj.startLocal(s), setup);
const myTurn = (p, ms) => p.waitForFunction(() => { const g = __jj.S.game; if (!g) return false; if (g.phase === 'over') return 'over'; document.querySelectorAll('#overlayRoot .overlay:not(.curtain) [data-close]').forEach(b => b.click()); return g.phase === 'play' && __jj.canAct() && !__jj.S.acting && !__jj.R.busy() && !document.querySelector('#overlayRoot .overlay'); }, null, { timeout: (ms || 60000) * SLOW, polling: 100 }).then(h => h.jsonValue()).then(v => v === true).catch(() => false);
const moveMine = p => p.evaluate(() => { const g = __jj.S.game, G = window.JJG; return __jj.commit(g.turn, g.turn === 0 ? G.botAction(__jj.full(), 0) : G.botAction(G.strip(g), g.turn)); });
// The chase plays itself (bot's choice at my moves) until a wanted screen is reached, and stands
// still there (my moves held, the board's clock frozen) while the picture is taken.
//   auto(p, skip)           the page plays my moves from now on; skip: the others' beats are skipped too
//   hunt(p, wants, ms)      wants: [{ name, when }]; when is a function run in the page, true at the wanted moment.
//                           Calls want.then(p) at each one reached, then plays on. Returns the names never reached
//                           (the chase ended first, or ms passed).
//   beat(kind)              a `when`: the board is playing a step of this kind (pick, route, move, rob, show, log…)
const auto = (p, skip) => p.evaluate(sk => { window.__skip = !!sk; window.__hold = false; if (window.__auto) return; window.__auto = setInterval(() => { const S = __jj.S, g = S.game, G = window.JJG; if (!g || g.phase !== 'play' || window.__hold) return; if (__jj.R.busy()) { if (window.__skip) __jj.R.skip(true); return; }
  document.querySelectorAll('#overlayRoot .overlay:not(.curtain) [data-close]').forEach(b => b.click());
  if (S.acting || !__jj.canAct() || document.querySelector('#overlayRoot .overlay')) return;
  if (g.turn === 0) { const F = __jj.full(); if (F) __jj.commit(0, G.botAction(F, 0)); } else __jj.commit(g.turn, G.botAction(G.strip(g), g.turn)); }, 40); }, skip);
const release = p => p.evaluate(() => { window.__hold = false; __jj.R.freeze(false); });
const beat = kind => new Function(`return window.__jj.R._debug.step().kind === '${kind}'`);
const mine = cond => new Function(`const J = window.__jj, g = J.S.game; return g.phase === 'play' && J.canAct() && !J.S.acting && !J.R.busy() && !document.querySelector('#overlayRoot .overlay') && (${cond || 'true'})`);
async function hunt(p, wants, ms) {
  const left = wants.slice(), t0 = Date.now();
  while (left.length) {
    const r = await p.waitForFunction(srcs => { if (window.__jj.S.game.phase === 'over' && !window.__jj.R.busy()) return 'over'; for (let i = 0; i < srcs.length; i++) if (new Function('return (' + srcs[i] + ')()')()) { window.__hold = true; window.__jj.R.freeze(true); return String(i); } return false; }, left.map(w => w.when.toString()), { timeout: Math.max(1000, (ms || 120000) * SLOW - (Date.now() - t0)), polling: 15 }).then(h => h.jsonValue()).catch(() => 'late');
    if (r === 'over' || r === 'late') break;
    const w = left.splice(+r, 1)[0]; if (w.then) await w.then(p); await release(p);
  }
  await release(p);
  return left.map(w => w.name);
}
module.exports = { SLOW, auto, release, beat, mine, hunt,  ARGS, launch, url, start, seat, myTurn, moveMine, shooter, SHOTS };
