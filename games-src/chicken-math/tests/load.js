// Loads the engine, the bots and api.js into a fresh bare sandbox (no window, no require), like a C# host would.
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = function load() {
  const dir = path.join(__dirname, '..');
  const ctx = vm.createContext({ console });
  for (const f of ['engine.js', 'bots.js', 'api.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  return { CM: ctx.CM, Bot: ctx.CMBot, API: ctx.GAME_API };
};
