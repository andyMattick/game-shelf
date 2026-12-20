// Loads the pure engine into a bare vm context (no window, no DOM) for the Node tests and sims:
//   const { API, CX } = require('./tools/load.cjs')();
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = function load() {
  const dir = path.resolve(__dirname, '..');
  const api = fs.readFileSync(path.join(dir, 'api.js'), 'utf8');
  const files = /@load\s+([^*]+)\*\//.exec(api)[1].trim().split(/\s+/);
  const ctx = vm.createContext({ console });
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  vm.runInContext(api, ctx, { filename: 'api.js' });
  return { API: ctx.GAME_API, CX: ctx.CX, D: ctx.CX_DATA, ctx };
};
