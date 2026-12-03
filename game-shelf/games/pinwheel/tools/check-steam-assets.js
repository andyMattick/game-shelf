#!/usr/bin/env node
/* Validates the Steam store/library art in steam/assets/ against Valve's required pixel sizes
 * (no dependencies: reads PNG/JPEG headers directly).
 * Usage:  node tools/check-steam-assets.js [folder]      (default: steam/assets)
 * Put files in the folder with these names:  see REQUIRED below. Screenshots go in <folder>/screenshots/.
 * Sizes were checked against Steamworks "Graphical Assets" docs on 2026-10-27 — re-verify before submitting:
 *   https://partner.steamgames.com/doc/store/assets
 */
'use strict';
const fs = require('fs'), path = require('path');

const REQUIRED = [
  { file: 'header_capsule',  w: 920,  h: 430,  note: 'Header capsule (store page header). Game logo + art only.' },
  { file: 'small_capsule',   w: 462,  h: 174,  note: 'Small capsule (search, lists).' },
  { file: 'main_capsule',    w: 1232, h: 706,  note: 'Main capsule (featured carousel).' },
  { file: 'vertical_capsule',w: 748,  h: 896,  note: 'Vertical capsule.' },
  { file: 'library_capsule', w: 600,  h: 900,  note: 'Library capsule (grid view).' },
  { file: 'library_header',  w: 920,  h: 430,  note: 'Library header capsule.' },
  { file: 'library_hero',    w: 3840, h: 1240, note: 'Library hero: art only, NO text. Keep key content in centered 860x380.' },
  { file: 'library_logo',    wOrH: [1280, 720], ext: ['.png'], note: 'Library logo: transparent PNG, 1280 wide and/or 720 tall.' },
];
const OPTIONAL = [
  { file: 'page_background', w: 1438, h: 810, note: 'Optional page background.' },
  { file: 'event_cover',     w: 800,  h: 450, note: 'Event cover (needed once you post events/announcements).' },
  { file: 'app_icon',        w: 184,  h: 184, ext: ['.jpg', '.jpeg'], note: 'App/community icon (.jpg).' },
];

function size(buf) {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), type: 'png' };
  if (buf[0] === 0xff && buf[1] === 0xd8) { // JPEG: walk markers to the SOF
    let i = 2;
    while (i < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7), type: 'jpg' };
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}
function find(dir, base, exts) {
  for (const e of exts || ['.png', '.jpg', '.jpeg']) { const p = path.join(dir, base + e); if (fs.existsSync(p)) return p; }
  return null;
}

const dir = path.resolve(process.argv[2] || path.join(__dirname, '..', 'steam', 'assets'));
let bad = 0, warn = 0;
const out = (ok, msg) => console.log((ok === true ? '  PASS ' : ok === false ? '  FAIL ' : '  WARN ') + msg);
console.log('Checking', dir, '\n');
for (const r of REQUIRED.concat(OPTIONAL)) {
  const required = REQUIRED.includes(r);
  const p = find(dir, r.file, r.ext);
  if (!p) { required ? (bad++, out(false, r.file + ': MISSING  (' + r.note + ')')) : out(null, r.file + ': not provided (optional)'); continue; }
  const s = size(fs.readFileSync(p));
  if (!s) { bad++; out(false, path.basename(p) + ': not a readable PNG/JPEG'); continue; }
  const ok = r.wOrH ? (s.w === r.wOrH[0] || s.h === r.wOrH[1]) : (s.w === r.w && s.h === r.h);
  if (!ok) { required ? bad++ : warn++; out(false, `${path.basename(p)}: is ${s.w}x${s.h}, needs ${r.wOrH ? '1280 wide and/or 720 tall' : r.w + 'x' + r.h}`); }
  else out(true, `${path.basename(p)}: ${s.w}x${s.h}`);
}
// screenshots
const sd = path.join(dir, 'screenshots'); let shots = 0;
if (fs.existsSync(sd)) for (const f of fs.readdirSync(sd).sort()) {
  if (!/\.(png|jpe?g)$/i.test(f)) continue; const s = size(fs.readFileSync(path.join(sd, f))); shots++;
  if (!s) { bad++; out(false, 'screenshots/' + f + ': unreadable'); }
  else if (s.w * 9 !== s.h * 16) { bad++; out(false, `screenshots/${f}: ${s.w}x${s.h} is not 16:9`); }
  else if (s.w < 1920) { warn++; out(null, `screenshots/${f}: ${s.w}x${s.h} (1920x1080 recommended)`); }
  else out(true, `screenshots/${f}: ${s.w}x${s.h}`);
}
if (shots < 5) { bad++; out(false, `screenshots: found ${shots}, Steam needs at least 5 (real gameplay, no mockups)`); }
console.log(`\n${bad ? 'NOT READY' : 'READY'}: ${bad} problem(s), ${warn} warning(s).`);
console.log('Also required but not checkable here: trailer, short + long description, tags, system requirements, content survey, AI-disclosure answers.');
process.exit(bad ? 1 : 0);
