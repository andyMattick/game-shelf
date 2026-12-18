// Bundles data/*.json into data.js (a plain script: globalThis.CN_DATA = {...}), so the engine loads with no fetch,
// in a browser, in Node, and inside Unity's JS host. The JSON files are the source of truth: edit them, then run
//   node tools/build-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = fs.readdirSync(path.join(dir, 'data')).filter(f => f.endsWith('.json')).sort();
const out = {};
for (const f of files) out[f.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(path.join(dir, 'data', f), 'utf8'));
fs.writeFileSync(path.join(dir, 'data.js'), '/* Made by tools/build-data.mjs from data/*.json. Do not edit: edit the JSON and rebuild. */\nglobalThis.CN_DATA = ' + JSON.stringify(out) + ';\n');
console.log('data.js:', files.join(', '));
