#!/usr/bin/env node
// node pipeline/checks/export-golden.mjs <game-src-dir> [N=3] [--out <dir>] [--force]
//
// Writes N golden replays for a game whose engine passes the unity check (a): each is a whole all-bot game as
//   { format, game, seed, steps, over, initial, actions: [{ p, a }], checkpoints: [{ step, hash }], final, finalHash }
// plus draft JSON schemas inferred from every state and action seen (state.schema.json, action.schema.json) and a
// manifest.json, and content.json when the api offers content() (the game's data tables). A Unity port (Jint or C#) passes when, for every golden file, it loads `initial`, applies `actions` in
// order and gets `final` (hash: FNV-1a 32 of the sorted-key JSON, see lib.mjs `hash` and `canon`). The checkpoint
// hashes every 50 actions say where a port first goes wrong.
// Default output: pipeline/golden/<folder>/ (move it into the game as unity/golden/ when the game ships its api.js).
import fs from 'node:fs';
import path from 'node:path';
import { PIPELINE, findApi, bareEngine, canon, hash, playBots, replay, firstDiff } from './lib.mjs';
import { checkUnity } from './run-all.mjs';

const args = process.argv.slice(2), flag = f => args.includes(f);
const outIx = args.indexOf('--out'), outArg = outIx >= 0 ? args[outIx + 1] : null;
const pos = args.filter((a, i) => !a.startsWith('--') && !(outIx >= 0 && i === outIx + 1));
if (!pos[0]) { console.error('usage: node export-golden.mjs <game-src-dir> [N=3] [--out <dir>] [--force]'); process.exit(2); }
const dir = path.resolve(pos[0]), N = +pos[1] || 3, game = path.basename(dir);
const out = path.resolve(outArg || path.join(PIPELINE, 'golden', game));

const u = checkUnity(dir, { quick: true });
if (u.status === 'FAIL' && !flag('--force')) {
  console.error(`${game}: the unity check fails, so there is nothing trustworthy to export:\n  ${u.notes.filter(n => n.startsWith('✗')).join('\n  ')}`);
  process.exit(1);
}
const api = findApi(dir);

// ---------- schema inference ----------
// A JSON Schema (draft 2020-12) that every sample satisfies. Objects with many id-like keys become maps.
const MAP_KEYS = 24;
function infer(s, v) {
  const t = v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;
  s = s || { types: new Set(), n: 0 };
  s.types.add(t); s.n++;
  if (t === 'object') {
    const keys = Object.keys(v), idLike = keys.length >= MAP_KEYS || (keys.length > 3 && keys.every(k => /^\d+$/.test(k)));
    if (idLike || s.map) {
      s.map = true; s.vals = s.vals || null;
      for (const k of keys) s.vals = infer(s.vals, v[k]);
      if (s.props) { for (const k in s.props) s.vals = mergeS(s.vals, s.props[k]); delete s.props; }
    } else {
      s.props = s.props || {}; s.seen = s.seen || {}; s.objN = (s.objN || 0) + 1;
      for (const k of keys) { s.props[k] = infer(s.props[k], v[k]); s.seen[k] = (s.seen[k] || 0) + 1; }
    }
  } else if (t === 'array') {
    for (const x of v) s.items = infer(s.items, x);
  } else if (t === 'string') {
    s.strs = s.strs || new Set(); if (s.strs.size <= 12) s.strs.add(v);
  }
  return s;
}
function mergeS(a, b) {
  if (!a) return b; if (!b) return a;
  for (const t of b.types) a.types.add(t); a.n += b.n;
  if (b.props) { a.props = a.props || {}; a.seen = a.seen || {}; a.objN = (a.objN || 0) + (b.objN || 0); for (const k in b.props) { a.props[k] = mergeS(a.props[k], b.props[k]); a.seen[k] = (a.seen[k] || 0) + b.seen[k]; } }
  if (b.vals) a.vals = mergeS(a.vals, b.vals);
  if (b.items) a.items = mergeS(a.items, b.items);
  if (b.strs) { a.strs = a.strs || new Set(); for (const x of b.strs) if (a.strs.size <= 12) a.strs.add(x); }
  if (b.map) a.map = true;
  return a;
}
function emit(s) {
  if (!s) return {};
  const types = [...s.types].filter(t => !(t === 'integer' && s.types.has('number')));
  const o = { type: types.length === 1 ? types[0] : types };
  if (s.types.has('object')) {
    if (s.map) { o.additionalProperties = emit(s.vals); }
    else if (s.props) {
      o.properties = {}; for (const k of Object.keys(s.props)) o.properties[k] = emit(s.props[k]);
      const req = Object.keys(s.props).filter(k => s.seen[k] === s.objN); if (req.length) o.required = req;
    }
  }
  if (s.types.has('array') && s.items) o.items = emit(s.items);
  if (s.strs && s.strs.size <= 12 && s.types.size === 1 && [...s.strs].every(x => /^[A-Za-z][\w-]{0,23}$/.test(x))) o.enum = [...s.strs];
  return o;
}

// ---------- play, verify, write ----------
fs.mkdirSync(out, { recursive: true });
let stateS = null; const actS = {}, kinds = new Set();
// effect and event kinds the renderer must show (a starting point for the asset list)
const noteKinds = st => { for (const k of ['fx', 'fxq', 'events', 'ev']) { const a = st && st[k]; const arr = Array.isArray(a) ? a : a && Array.isArray(a.ev) ? a.ev : a && Array.isArray(a.list) ? a.list : null; if (arr) for (const e of arr) if (e && typeof e.kind === 'string') kinds.add(e.kind); else if (e && typeof e.k === 'string') kinds.add(e.k); else if (e && typeof e.t === 'string') kinds.add(e.t); } };
const files = [];
for (let i = 0; i < N; i++) {
  const seed = 1000 + i * 7919;
  const ctx = bareEngine(dir, api.file), cps = [];
  const g = playBots(ctx, seed, { maxSteps: 20000, maxMs: 90000, sampleEvery: 1, onSample: (st, n) => { noteKinds(st); if (n % 25) return; stateS = infer(stateS, JSON.parse(JSON.stringify(st))); cps.push({ step: n, hash: hash(canon(st)) }); } });
  stateS = infer(stateS, JSON.parse(g.init)); stateS = infer(stateS, JSON.parse(JSON.stringify(g.st)));
  for (const { a } of g.log) { const k = a && typeof a.t === 'string' ? a.t : '(no t)'; actS[k] = infer(actS[k], a); }
  // prove it before writing: a fresh context replays it exactly
  const r = replay(bareEngine(dir, api.file), g.init, g.log), d = firstDiff(JSON.parse(canon(g.st)), JSON.parse(canon(r)));
  if (d) { console.error(`${game} seed ${seed}: replay mismatch (${d}); not written`); process.exitCode = 1; continue; }
  const finalJson = canon(g.st);
  const rec = { format: 'golden-replay/1', game: ctx.GAME_API.id || game, engine: ctx.GAME_API.engine, api: api.own ? 'api.js' : `pipeline/adapters/${path.basename(api.file)}`,
    seed, steps: g.steps, over: g.over, result: typeof ctx.GAME_API.result === 'function' ? ctx.GAME_API.result(g.st) : null,
    initial: JSON.parse(g.init), actions: g.log, checkpoints: cps.filter(c => c.step % 50 === 0), final: JSON.parse(finalJson), finalHash: hash(finalJson) };
  const f = `golden-${seed}.json`;
  fs.writeFileSync(path.join(out, f), JSON.stringify(rec));
  files.push({ file: f, seed, steps: g.steps, over: g.over, finalHash: rec.finalHash, kb: Math.round(fs.statSync(path.join(out, f)).size / 1024) });
  console.log(`${game}: ${f} (${g.steps} actions, ${g.over ? 'game over' : 'capped'}, ${files[files.length - 1].kb} KB, final ${rec.finalHash})`);
}
const stateSchema = Object.assign({ $schema: 'https://json-schema.org/draft/2020-12/schema', title: `${game} state (draft, inferred from ${N} all-bot games: review and tighten by hand)` }, emit(stateS));
const actionSchema = { $schema: 'https://json-schema.org/draft/2020-12/schema', title: `${game} actions (draft, inferred; one entry per action type "t")`,
  oneOf: Object.keys(actS).sort().map(k => emit(actS[k])) };
fs.writeFileSync(path.join(out, 'state.schema.json'), JSON.stringify(stateSchema, null, 1));
fs.writeFileSync(path.join(out, 'action.schema.json'), JSON.stringify(actionSchema, null, 1));
// the game's data tables (units, cards, map, terrain, personas) when its api.js offers content(): Unity loads these
let content = null;
try { const c = bareEngine(dir, api.file); if (typeof c.GAME_API.content === 'function') { content = c.GAME_API.content(); fs.writeFileSync(path.join(out, 'content.json'), JSON.stringify(content, null, 1)); } }
catch (e) { console.error(`${game}: content() threw: ${e.message}`); }
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ game, made: new Date().toISOString().slice(0, 10), api: api.own ? 'api.js' : `pipeline/adapters/${path.basename(api.file)}`, load: fs.readFileSync(api.file, 'utf8').match(/@load\s+([^*]+)\*\//)[1].trim().split(/\s+/), hash: 'FNV-1a 32-bit over sorted-key JSON (pipeline/checks/lib.mjs canon + hash)', actionTypes: Object.keys(actS).sort(), effectKinds: [...kinds].sort(), content: content ? Object.keys(content) : null, files }, null, 1));
console.log(`${game}: wrote ${files.length} golden replays, state.schema.json, action.schema.json, manifest.json to ${path.relative(process.cwd(), out) || out}`);
