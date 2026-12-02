// Shared helpers for the pipeline checks. Plain Node (no packages), so the checks cost nothing to run.
//
// The engine API shim ("api.js"): every game has one, either its own <game>/api.js (the Unity standard, UNITY.md) or,
// until the game ships one, pipeline/adapters/<folder>.api.js. It is a plain script with no require/window/document:
//   /* @load map.js engine.js bots.js */          <- the pure files to load first, in order (relative to the game)
//   globalThis.GAME_API = { id, engine, newGame(seed), actor(st), botAction(st, pid), apply(st, pid, action),
//                           isOver(st), result(st), hidden };
// The checks load the @load files and then api.js into a bare `vm` context: only the JavaScript built-ins and a silent
// console. No window, document, require, module, process, setTimeout or fetch. That is what a C# JavaScript
// interpreter such as Jint gives a script by default, so "loads here" means "loads in Unity".
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const PIPELINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function findApi(gameDir) {
  const own = path.join(gameDir, 'api.js');
  if (fs.existsSync(own)) return { file: own, own: true };
  const shim = path.join(PIPELINE, 'adapters', path.basename(path.resolve(gameDir)) + '.api.js');
  if (fs.existsSync(shim)) return { file: shim, own: false };
  return null;
}

export function loadList(apiFile) {
  const m = /@load\s+([^*]+)\*\//.exec(fs.readFileSync(apiFile, 'utf8'));
  return m ? m[1].trim().split(/\s+/) : [];
}

// The mark that locale-formatted text carries when a context is made with { markLocale: true } (an invisible separator,
// U+2063): text from toLocaleString & co. ends with it, so a check can find locale text that reached the state.
export const LOCALE_MARK = '⁣';

// A fresh bare context with the game's pure files and its api.js loaded. Throws with the file name on failure.
// markLocale: tag the output of toLocaleString / toLocaleDateString / toLocaleTimeString with LOCALE_MARK (only for
// the checks: never for golden exports, whose states must stay as the game makes them).
export function bareEngine(gameDir, apiFile, { markLocale = false } = {}) {
  const ctx = vm.createContext({ console: { log() {}, warn() {}, error() {}, info() {}, debug() {} } });
  // count the calls that make a game non-replayable when they reach the rules
  vm.runInContext(`(function(){ const r = Math.random, d = Date.now; globalThis.__calls = { random: 0, now: 0, locale: 0 };
    Math.random = function(){ __calls.random++; return r(); }; Date.now = function(){ __calls.now++; return d(); }; })();`, ctx);
  if (markLocale) vm.runInContext(`(function(){ const M = ${JSON.stringify(LOCALE_MARK)};
    const wrap = (P, k) => { const f = P[k]; if (typeof f === 'function') P[k] = function(){ __calls.locale++; return f.apply(this, arguments) + M; }; };
    wrap(Number.prototype, 'toLocaleString'); wrap(Array.prototype, 'toLocaleString');
    for (const k of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']) wrap(Date.prototype, k); })();`, ctx);
  for (const f of loadList(apiFile)) {
    const p = path.join(gameDir, f);
    if (!fs.existsSync(p)) throw new Error(`${f}: file not found`);
    try { vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: f, timeout: 20000 }); }
    catch (e) { throw new Error(`${f}: ${e.message}`); }
  }
  try { vm.runInContext(fs.readFileSync(apiFile, 'utf8'), ctx, { filename: path.basename(apiFile), timeout: 20000 }); }
  catch (e) { throw new Error(`${path.basename(apiFile)}: ${e.message}`); }
  return ctx;
}

// Everything that would not survive JSON.stringify/parse unchanged. Returns up to `max` problems as "path: what".
// An object field set to undefined is only "soft" (JSON drops the key, which almost never changes what the rules do),
// and is reported only when soft is true; NaN, Infinity, functions, class instances, cycles, array holes and
// undefined inside arrays are hard problems.
export function jsonProblems(v, max = 5, soft = false) {
  const out = [], seen = new Set();
  (function walk(x, p) {
    if (out.length >= max) return;
    if (x === null || typeof x === 'string' || typeof x === 'boolean') return;
    if (typeof x === 'number') { if (!Number.isFinite(x)) out.push(`${p}: ${x}`); return; }
    if (x === undefined) { if (soft || /\]$/.test(p)) out.push(`${p}: undefined`); return; }
    if (typeof x === 'function' || typeof x === 'symbol' || typeof x === 'bigint') { out.push(`${p}: a ${typeof x}`); return; }
    if (seen.has(x)) { out.push(`${p}: circular reference`); return; }
    seen.add(x);
    if (Array.isArray(x)) {
      for (let i = 0; i < x.length; i++) { if (!(i in x)) { out.push(`${p}[${i}]: array hole`); continue; } walk(x[i], `${p}[${i}]`); }
    } else {
      const proto = Object.getPrototypeOf(x);
      if (proto !== null && proto.constructor && proto.constructor.name !== 'Object') { out.push(`${p}: a ${proto.constructor.name} (not a plain object)`); seen.delete(x); return; }
      for (const k of Object.keys(x)) walk(x[k], `${p}.${k}`);
    }
    seen.delete(x); // the same object in two places is fine for JSON (it just becomes two copies)
  })(v, '$');
  return out;
}

// Strings in a state that carry LOCALE_MARK (text made by toLocaleString in a markLocale context). Up to max, "path: text".
export function localeProblems(v, max = 3) {
  const out = [];
  (function walk(x, p) {
    if (out.length >= max || x == null) return;
    if (typeof x === 'string') { if (x.includes(LOCALE_MARK)) out.push(`${p}: ${JSON.stringify(x.replace(/⁣/g, '').slice(0, 60))}`); return; }
    if (typeof x !== 'object') return;
    if (Array.isArray(x)) x.forEach((y, i) => walk(y, `${p}[${i}]`)); else for (const k of Object.keys(x)) walk(x[k], `${p}.${k}`);
  })(v, '$');
  return out;
}

// The fields of a state that hold the game's own random generator (the dice still to come). A bot must not read them.
export const RNG_FIELDS = ['seed', 'rng', 'rs'];

// JSON with sorted keys, so two states compare equal whatever order their keys were added in.
export function canon(v) {
  return JSON.stringify(v, function (k, x) {
    if (x && typeof x === 'object' && !Array.isArray(x)) { const o = {}; for (const key of Object.keys(x).sort()) o[key] = x[key]; return o; }
    return x;
  });
}

// The first place two JSON values differ, as a path (for "the replay went wrong here").
export function firstDiff(a, b, p = '$') {
  if (a === b) return null;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return `${p}: ${short(a)} vs ${short(b)}`;
  if (Array.isArray(a) !== Array.isArray(b)) return `${p}: array vs object`;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) { const d = firstDiff(a[k], b[k], Array.isArray(a) ? `${p}[${k}]` : `${p}.${k}`); if (d) return d; }
  return null;
}
const short = x => { const s = JSON.stringify(x); return s === undefined ? String(x) : s.length > 60 ? s.slice(0, 57) + '...' : s; };

export function hash(str) { // FNV-1a 32 bit, hex: tiny, dependency-free, and easy to write again in C#
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

// Plays one all-bot game inside ctx. Returns { st, log, steps, over, mid, ms }.
// The actions are copied before apply, so an engine that changes the action object can't spoil the log.
// pureEvery: every so many actions, check that botAction did not change the state it was given.
export function playBots(ctx, seed, { init = null, maxSteps = 1500, maxMs = 25000, midAt = null, sampleEvery = 0, onSample, pureEvery = 0 } = {}) {
  const api = ctx.GAME_API, t0 = Date.now(), log = [];
  let st = init ? JSON.parse(init) : api.newGame(seed), mid = null;
  const first = JSON.stringify(st);
  while (!api.isOver(st) && log.length < maxSteps && Date.now() - t0 < maxMs) {
    const pid = api.actor(st), before = pureEvery && log.length % pureEvery === 0 ? canon(st) : null, a = api.botAction(st, pid);
    if (a == null) throw new Error(`bot returned no action at step ${log.length}`);
    if (before !== null && canon(st) !== before) throw new Error(`botAction changed the state it was given at action ${log.length} (${firstDiff(JSON.parse(before), JSON.parse(canon(st)))}): a bot must only read the state; give it a copy or use a separate generator`);
    const copy = JSON.parse(JSON.stringify(a));
    log.push({ p: pid === undefined ? null : pid, a: copy });
    st = api.apply(st, pid, JSON.parse(JSON.stringify(a)));
    if (midAt != null && log.length === midAt) mid = JSON.stringify(st);
    if (sampleEvery && log.length % sampleEvery === 0 && onSample) onSample(st, log.length);
  }
  return { st, init: first, log, steps: log.length, over: !!api.isOver(st), mid, ms: Date.now() - t0 };
}

// Replays an action log from a state given as JSON text (the initial state, or a mid-game save).
export function replay(ctx, stateJson, log, fromStep = 0) {
  const api = ctx.GAME_API;
  let st = JSON.parse(stateJson);
  for (let i = fromStep; i < log.length; i++) st = api.apply(st, log[i].p, JSON.parse(JSON.stringify(log[i].a)));
  return st;
}

// ---------- file helpers for the text checks ----------
const SKIP_DIRS = new Set(['node_modules', 'shots', '.git', 'supabase', 'tools']);
export function listFiles(dir, exts = ['.js', '.html', '.md'], rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = path.join(rel, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) out.push(...listFiles(dir, exts, r)); }
    else if (exts.includes(path.extname(e.name))) out.push(r);
  }
  return out;
}
export const read = (dir, f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return ''; } };
export function grepFiles(dir, re, files) { return (files || listFiles(dir, ['.js', '.html'])).filter(f => !/^tests\//.test(f) && re.test(read(dir, f))); }
export function scriptsOf(dir) { return [...read(dir, 'index.html').matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m => m[1].split('?')[0]); }
