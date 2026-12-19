// Loads the game's engine files (no page needed) into a fresh sandbox and returns it.
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILES = ['data', 'core', 'loop', 'threats', 'crew', 'deaths', 'events', 'goals', 'settle', 'map', 'layers', 'api'];
module.exports = function load() {
  const dir = path.join(__dirname, '..', 'src');
  let code = '';
  for (const f of FILES) { const p = path.join(dir, f + '.js'); if (fs.existsSync(p)) code += fs.readFileSync(p, 'utf8') + '\n;\n'; }
  code += '\n;globalThis.__DR = { get S() { return S; }, set S(v) { S = v; }, G, GOALS, ENDINGS, EVENTS, rollRun, startRun, choose, disabled, serialize, restore, hub, api: typeof DRAPI !== "undefined" ? DRAPI : null };';
  const ctx = { console, Math, JSON };
  vm.createContext(ctx);
  vm.runInContext(code, ctx, { filename: 'dead-reckoning.js' });
  return ctx.__DR;
};
