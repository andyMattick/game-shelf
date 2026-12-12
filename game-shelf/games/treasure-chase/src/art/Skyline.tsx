/* City skylines, drawn in code: each city gets its own row of landmark silhouettes (domes and minarets for Cairo,
 * the Colosseum and a dome for Rome, a pagoda and a torii gate for Kyoto...) under a sky that follows the case
 * clock: dawn, day, dusk or night with stars. Like the paper cut-out scenery in an old travel poster. */
import React from 'react';

type Draw = (x: number, g: number, s: number) => string; // x: left edge, g: ground line, s: scale; returns a path
const W = 400, G = 112; // the scene is 400 x 120; ground at 112

const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const dome = (cx: number, base: number, r: number) => `M${cx - r} ${base}a${r} ${r * 1.05} 0 0 1 ${2 * r} 0z`;
const P: Record<string, { w: number; d: Draw }> = {
  pyramid: { w: 60, d: (x, g, s) => `M${x} ${g}L${x + 30 * s} ${g - 34 * s}L${x + 60 * s} ${g}z` },
  minaret: { w: 10, d: (x, g, s) => rect(x + 3 * s, g - 50 * s, 4 * s, 50 * s) + rect(x + 1.5 * s, g - 36 * s, 7 * s, 2.5 * s) + `M${x + 3 * s} ${g - 50 * s}l${2 * s} ${-8 * s}l${2 * s} ${8 * s}z` },
  dome: { w: 36, d: (x, g, s) => rect(x + 4 * s, g - 18 * s, 28 * s, 18 * s) + dome(x + 18 * s, g - 18 * s, 12 * s) + rect(x + 17.3 * s, g - 37 * s, 1.4 * s, 6 * s) },
  domeBig: { w: 56, d: (x, g, s) => rect(x, g - 16 * s, 56 * s, 16 * s) + dome(x + 13 * s, g - 16 * s, 8 * s) + dome(x + 43 * s, g - 16 * s, 8 * s) + rect(x + 12 * s, g - 26 * s, 32 * s, 10 * s) + dome(x + 28 * s, g - 26 * s, 15 * s) },
  palm: { w: 22, d: (x, g, s) => `M${x + 10 * s} ${g}q${2 * s} ${-14 * s} ${1 * s} ${-28 * s}h${1.6 * s}q${1 * s} ${14 * s} ${-1 * s} ${28 * s}z` + `M${x + 11 * s} ${g - 28 * s}q${-8 * s} ${-2 * s} ${-11 * s} ${4 * s}q${5 * s} ${-6 * s} ${11 * s} ${-4 * s}zM${x + 11 * s} ${g - 28 * s}q${8 * s} ${-2 * s} ${11 * s} ${4 * s}q${-5 * s} ${-6 * s} ${-11 * s} ${-4 * s}zM${x + 11 * s} ${g - 28 * s}q${-5 * s} ${-7 * s} ${-10 * s} ${-6 * s}q${6 * s} ${-2 * s} ${10 * s} ${6 * s}zM${x + 11 * s} ${g - 28 * s}q${5 * s} ${-7 * s} ${10 * s} ${-6 * s}q${-6 * s} ${-2 * s} ${-10 * s} ${6 * s}z` },
  temple: { w: 52, d: (x, g, s) => { let d = rect(x, g - 6 * s, 52 * s, 6 * s) + rect(x + 2 * s, g - 30 * s, 48 * s, 4 * s) + `M${x} ${g - 30 * s}L${x + 26 * s} ${g - 40 * s}L${x + 52 * s} ${g - 30 * s}z`; for (let i = 0; i < 7; i++) d += rect(x + (4 + i * 7) * s, g - 26 * s, 3.2 * s, 20 * s); return d; } },
  acropolis: { w: 90, d: (x, g, s) => `M${x} ${g}C${x + 10 * s} ${g - 22 * s} ${x + 20 * s} ${g - 26 * s} ${x + 30 * s} ${g - 26 * s}H${x + 66 * s}C${x + 76 * s} ${g - 26 * s} ${x + 84 * s} ${g - 18 * s} ${x + 90 * s} ${g}z` + P.temple.d(x + 22 * s, g - 26 * s, s * 0.9) },
  colosseum: { w: 64, d: (x, g, s) => { let d = `M${x} ${g}V${g - 30 * s}Q${x + 32 * s} ${g - 38 * s} ${x + 64 * s} ${g - 26 * s}V${g}z`; return d; } },
  spire: { w: 14, d: (x, g, s) => rect(x + 3 * s, g - 30 * s, 8 * s, 30 * s) + `M${x + 3 * s} ${g - 30 * s}L${x + 7 * s} ${g - 52 * s}L${x + 11 * s} ${g - 30 * s}z` },
  pine: { w: 26, d: (x, g, s) => rect(x + 12 * s, g - 20 * s, 2 * s, 20 * s) + `M${x} ${g - 20 * s}q${13 * s} ${-14 * s} ${26 * s} 0z` },
  pagoda: { w: 34, d: (x, g, s) => { let d = ''; for (let i = 0; i < 5; i++) { const y = g - i * 12 * s, w = (30 - i * 4) * s, cx = x + 17 * s; d += rect(cx - w / 2 + 3 * s, y - 9 * s, w - 6 * s, 9 * s) + `M${cx - w / 2 - 2 * s} ${y - 8 * s}Q${cx} ${y - 14 * s} ${cx + w / 2 + 2 * s} ${y - 8 * s}z`; } return d + rect(x + 16.3 * s, g - 70 * s, 1.4 * s, 12 * s); } },
  torii: { w: 34, d: (x, g, s) => rect(x + 6 * s, g - 30 * s, 3 * s, 30 * s) + rect(x + 25 * s, g - 30 * s, 3 * s, 30 * s) + rect(x + 3 * s, g - 25 * s, 28 * s, 2.5 * s) + `M${x} ${g - 33 * s}Q${x + 17 * s} ${g - 29 * s} ${x + 34 * s} ${g - 33 * s}v${-3 * s}Q${x + 17 * s} ${g - 32 * s} ${x} ${g - 36 * s}z` },
  hill: { w: 90, d: (x, g, s) => `M${x} ${g}Q${x + 45 * s} ${g - 40 * s} ${x + 90 * s} ${g}z` },
  mountain: { w: 110, d: (x, g, s) => `M${x} ${g}L${x + 40 * s} ${g - 56 * s}L${x + 55 * s} ${g - 44 * s}L${x + 70 * s} ${g - 62 * s}L${x + 110 * s} ${g}z` },
  table: { w: 150, d: (x, g, s) => `M${x} ${g}L${x + 25 * s} ${g - 48 * s}H${x + 120 * s}L${x + 150 * s} ${g}z` },
  church: { w: 40, d: (x, g, s) => rect(x, g - 22 * s, 40 * s, 22 * s) + rect(x + 2 * s, g - 40 * s, 9 * s, 18 * s) + rect(x + 29 * s, g - 40 * s, 9 * s, 18 * s) + dome(x + 6.5 * s, g - 40 * s, 4.5 * s) + dome(x + 33.5 * s, g - 40 * s, 4.5 * s) + `M${x + 11 * s} ${g - 22 * s}L${x + 20 * s} ${g - 32 * s}L${x + 29 * s} ${g - 22 * s}z` },
  stepPyramid: { w: 56, d: (x, g, s) => { let d = ''; for (let i = 0; i < 5; i++) d += rect(x + i * 5 * s, g - (i + 1) * 7 * s, (56 - i * 10) * s, 7 * s); return d + rect(x + 22 * s, g - 42 * s, 12 * s, 7 * s); } },
  volcano: { w: 120, d: (x, g, s) => `M${x} ${g}L${x + 50 * s} ${g - 50 * s}H${x + 64 * s}L${x + 120 * s} ${g}z` },
  block: { w: 24, d: (x, g, s) => rect(x, g - 26 * s, 24 * s, 26 * s) },
  blockLow: { w: 34, d: (x, g, s) => rect(x, g - 14 * s, 34 * s, 14 * s) },
  tower: { w: 16, d: (x, g, s) => rect(x + 2 * s, g - 46 * s, 12 * s, 46 * s) + rect(x, g - 50 * s, 16 * s, 5 * s) },
  clocktower: { w: 16, d: (x, g, s) => rect(x + 2 * s, g - 58 * s, 12 * s, 58 * s) + rect(x, g - 62 * s, 16 * s, 5 * s) + `M${x} ${g - 62 * s}L${x + 8 * s} ${g - 78 * s}L${x + 16 * s} ${g - 62 * s}z` },
  castle: { w: 60, d: (x, g, s) => { let d = rect(x, g - 30 * s, 60 * s, 30 * s) + rect(x - 2 * s, g - 44 * s, 14 * s, 44 * s) + rect(x + 48 * s, g - 44 * s, 14 * s, 44 * s); for (let i = 0; i < 7; i++) d += rect(x + 2 * s + i * 8 * s, g - 34 * s, 4 * s, 4 * s); for (const t of [-2, 48]) for (let i = 0; i < 3; i++) d += rect(x + (t + i * 5) * s, g - 48 * s, 3.5 * s, 4 * s); return d; } },
  castleRock: { w: 110, d: (x, g, s) => `M${x} ${g}L${x + 12 * s} ${g - 30 * s}L${x + 30 * s} ${g - 40 * s}H${x + 85 * s}L${x + 110 * s} ${g}z` + P.castle.d(x + 32 * s, g - 40 * s, s * 0.8) },
  wheel: { w: 40, d: (x, g, s) => `M${x + 20 * s} ${g - 46 * s}m${-18 * s} 0a${18 * s} ${18 * s} 0 1 0 ${36 * s} 0a${18 * s} ${18 * s} 0 1 0 ${-36 * s} 0zm${3 * s} 0a${15 * s} ${15 * s} 0 1 1 ${30 * s} 0a${15 * s} ${15 * s} 0 1 1 ${-30 * s} 0z` + `M${x + 19 * s} ${g - 46 * s}L${x + 8 * s} ${g}h${3 * s}L${x + 20 * s} ${g - 40 * s}L${x + 29 * s} ${g}h${3 * s}L${x + 21 * s} ${g - 46 * s}z` },
  eiffel: { w: 40, d: (x, g, s) => `M${x} ${g}Q${x + 14 * s} ${g - 20 * s} ${x + 17 * s} ${g - 60 * s}L${x + 19.4 * s} ${g - 92 * s}h${1.2 * s}L${x + 23 * s} ${g - 60 * s}Q${x + 26 * s} ${g - 20 * s} ${x + 40 * s} ${g}h${-8 * s}Q${x + 20 * s} ${g - 18 * s} ${x + 8 * s} ${g}z` + rect(x + 6 * s, g - 22 * s, 28 * s, 2.5 * s) + rect(x + 13 * s, g - 52 * s, 14 * s, 2 * s) },
  gothic: { w: 44, d: (x, g, s) => rect(x, g - 26 * s, 44 * s, 26 * s) + rect(x + 2 * s, g - 46 * s, 12 * s, 20 * s) + rect(x + 30 * s, g - 46 * s, 12 * s, 20 * s) + `M${x + 14 * s} ${g - 26 * s}L${x + 22 * s} ${g - 36 * s}L${x + 30 * s} ${g - 26 * s}z` },
  gothicSpire: { w: 30, d: (x, g, s) => rect(x, g - 24 * s, 30 * s, 24 * s) + rect(x + 9 * s, g - 50 * s, 12 * s, 26 * s) + `M${x + 9 * s} ${g - 50 * s}L${x + 15 * s} ${g - 84 * s}L${x + 21 * s} ${g - 50 * s}z` },
  campanile: { w: 14, d: (x, g, s) => rect(x + 2 * s, g - 64 * s, 10 * s, 64 * s) + `M${x + 2 * s} ${g - 64 * s}L${x + 7 * s} ${g - 80 * s}L${x + 12 * s} ${g - 64 * s}z` },
  bridge: { w: 80, d: (x, g, s) => `M${x} ${g - 12 * s}Q${x + 40 * s} ${g - 26 * s} ${x + 80 * s} ${g - 12 * s}V${g - 8 * s}Q${x + 60 * s} ${g - 14 * s} ${x + 55 * s} ${g}H${x + 25 * s}Q${x + 20 * s} ${g - 14 * s} ${x} ${g - 8 * s}z` },
  palace: { w: 90, d: (x, g, s) => { let d = rect(x, g - 22 * s, 90 * s, 22 * s) + rect(x + 35 * s, g - 32 * s, 20 * s, 10 * s) + `M${x + 33 * s} ${g - 32 * s}L${x + 45 * s} ${g - 40 * s}L${x + 57 * s} ${g - 32 * s}z`; return d; } },
  fort: { w: 70, d: (x, g, s) => { let d = `M${x} ${g}L${x + 6 * s} ${g - 22 * s}H${x + 64 * s}L${x + 70 * s} ${g}z`; for (let i = 0; i < 8; i++) d += rect(x + 7 * s + i * 7.5 * s, g - 26 * s, 4 * s, 4 * s); return d + rect(x + 28 * s, g - 34 * s, 14 * s, 12 * s); } },
  minaretTall: { w: 14, d: (x, g, s) => `M${x + 2 * s} ${g}L${x + 4 * s} ${g - 70 * s}h${6 * s}L${x + 12 * s} ${g}z` + rect(x, g - 50 * s, 14 * s, 2.5 * s) + rect(x + 1 * s, g - 30 * s, 12 * s, 2.5 * s) },
  wall: { w: 90, d: (x, g, s) => { let d = rect(x, g - 16 * s, 90 * s, 16 * s); for (let i = 0; i < 11; i++) d += rect(x + i * 8.2 * s, g - 20 * s, 4.5 * s, 4 * s); return d; } },
  gateTower: { w: 50, d: (x, g, s) => rect(x, g - 24 * s, 50 * s, 24 * s) + rect(x + 6 * s, g - 34 * s, 38 * s, 10 * s) + `M${x - 4 * s} ${g - 34 * s}Q${x + 25 * s} ${g - 46 * s} ${x + 54 * s} ${g - 34 * s}z` + `M${x + 2 * s} ${g - 24 * s}Q${x + 25 * s} ${g - 32 * s} ${x + 48 * s} ${g - 24 * s}z` },
  mudMosque: { w: 70, d: (x, g, s) => { let d = rect(x, g - 18 * s, 70 * s, 18 * s) + `M${x + 20 * s} ${g - 18 * s}L${x + 24 * s} ${g - 46 * s}h${12 * s}L${x + 40 * s} ${g - 18 * s}z`; for (let i = 0; i < 4; i++) d += rect(x + (22 + i * 4.2) * s, g - 50 * s, 1.4 * s, 6 * s); for (let i = 0; i < 8; i++) d += rect(x + (3 + i * 9) * s, g - 21 * s, 2 * s, 4 * s); return d; } },
  minaretSquare: { w: 18, d: (x, g, s) => rect(x + 2 * s, g - 66 * s, 14 * s, 66 * s) + rect(x + 5 * s, g - 76 * s, 8 * s, 10 * s) + rect(x + 8.3 * s, g - 84 * s, 1.4 * s, 8 * s) },
  angkor: { w: 110, d: (x, g, s) => { let d = rect(x, g - 14 * s, 110 * s, 14 * s); const t = (cx: number, h: number, w: number) => `M${cx - w} ${g - 14 * s}Q${cx - w * 0.8} ${g - h * 0.6} ${cx} ${g - h}Q${cx + w * 0.8} ${g - h * 0.6} ${cx + w} ${g - 14 * s}z`; return d + t(x + 18 * s, 44 * s, 9 * s) + t(x + 36 * s, 54 * s, 10 * s) + t(x + 55 * s, 70 * s, 12 * s) + t(x + 74 * s, 54 * s, 10 * s) + t(x + 92 * s, 44 * s, 9 * s); } },
  prang: { w: 34, d: (x, g, s) => `M${x} ${g}Q${x + 8 * s} ${g - 30 * s} ${x + 15 * s} ${g - 70 * s}L${x + 17 * s} ${g - 86 * s}L${x + 19 * s} ${g - 70 * s}Q${x + 26 * s} ${g - 30 * s} ${x + 34 * s} ${g}z` },
  stupa: { w: 36, d: (x, g, s) => rect(x + 2 * s, g - 10 * s, 32 * s, 10 * s) + dome(x + 18 * s, g - 10 * s, 14 * s) + `M${x + 14 * s} ${g - 24 * s}L${x + 18 * s} ${g - 56 * s}L${x + 22 * s} ${g - 24 * s}z` },
  onion: { w: 30, d: (x, g, s) => rect(x + 3 * s, g - 34 * s, 24 * s, 34 * s) + `M${x + 6 * s} ${g - 34 * s}C${x - 2 * s} ${g - 44 * s} ${x + 12 * s} ${g - 50 * s} ${x + 15 * s} ${g - 60 * s}C${x + 18 * s} ${g - 50 * s} ${x + 32 * s} ${g - 44 * s} ${x + 24 * s} ${g - 34 * s}z` + rect(x + 14.3 * s, g - 68 * s, 1.4 * s, 8 * s) },
  needle: { w: 14, d: (x, g, s) => rect(x + 2 * s, g - 34 * s, 10 * s, 34 * s) + `M${x + 4 * s} ${g - 34 * s}L${x + 7 * s} ${g - 92 * s}L${x + 10 * s} ${g - 34 * s}z` },
  domeGold: { w: 48, d: (x, g, s) => `M${x + 4 * s} ${g}V${g - 20 * s}L${x + 12 * s} ${g - 26 * s}H${x + 36 * s}L${x + 44 * s} ${g - 20 * s}V${g}z` + rect(x + 15 * s, g - 32 * s, 18 * s, 6 * s) + dome(x + 24 * s, g - 32 * s, 11 * s) },
  hallgrims: { w: 50, d: (x, g, s) => { let d = ''; for (let i = 0; i < 5; i++) { const h = 20 + i * 12; d += rect(x + i * 4.5 * s, g - h * s, 4.5 * s, h * s) + rect(x + (45 - i * 4.5) * s, g - h * s, 4.5 * s, h * s); } return d + `M${x + 22.5 * s} ${g - 74 * s}L${x + 25 * s} ${g - 90 * s}L${x + 27.5 * s} ${g - 74 * s}z` + rect(x + 22.5 * s, g - 74 * s, 5 * s, 74 * s); } },
  shikhara: { w: 34, d: (x, g, s) => `M${x} ${g}V${g - 16 * s}Q${x + 4 * s} ${g - 48 * s} ${x + 17 * s} ${g - 62 * s}Q${x + 30 * s} ${g - 48 * s} ${x + 34 * s} ${g - 16 * s}V${g}z` + rect(x + 16.3 * s, g - 70 * s, 1.4 * s, 8 * s) },
  ghat: { w: 90, d: (x, g, s) => { let d = ''; for (let i = 0; i < 4; i++) d += rect(x + i * 6 * s, g - (i + 1) * 5 * s, (90 - i * 12) * s, 5 * s); return d + rect(x + 30 * s, g - 34 * s, 20 * s, 14 * s) + dome(x + 40 * s, g - 34 * s, 8 * s); } },
  canyon: { w: 140, d: (x, g, s) => `M${x} ${g}V${g - 78 * s}L${x + 12 * s} ${g - 86 * s}L${x + 40 * s} ${g - 80 * s}V${g}zM${x + 100 * s} ${g}V${g - 82 * s}L${x + 128 * s} ${g - 90 * s}L${x + 140 * s} ${g - 80 * s}V${g}z` },
  treasury: { w: 56, d: (x, g, s) => { let d = rect(x, g - 30 * s, 56 * s, 30 * s) + `M${x} ${g - 30 * s}L${x + 28 * s} ${g - 38 * s}L${x + 56 * s} ${g - 30 * s}z` + rect(x + 6 * s, g - 58 * s, 44 * s, 18 * s) + rect(x + 22 * s, g - 64 * s, 12 * s, 6 * s); return d; } },
  gateColumns: { w: 70, d: (x, g, s) => { let d = rect(x, g - 40 * s, 70 * s, 7 * s); for (let i = 0; i < 6; i++) d += rect(x + (3 + i * 12.4) * s, g - 33 * s, 4 * s, 33 * s); return d + rect(x + 27 * s, g - 50 * s, 16 * s, 10 * s); } },
  tvTower: { w: 18, d: (x, g, s) => rect(x + 7.5 * s, g - 70 * s, 3 * s, 70 * s) + `M${x + 9 * s} ${g - 70 * s}m${-8 * s} 0a${8 * s} ${8 * s} 0 1 0 ${16 * s} 0a${8 * s} ${8 * s} 0 1 0 ${-16 * s} 0z` + rect(x + 8.4 * s, g - 96 * s, 1.2 * s, 20 * s) },
  hanok: { w: 60, d: (x, g, s) => rect(x + 6 * s, g - 22 * s, 48 * s, 22 * s) + `M${x - 4 * s} ${g - 22 * s}Q${x + 2 * s} ${g - 26 * s} ${x + 12 * s} ${g - 34 * s}H${x + 48 * s}Q${x + 58 * s} ${g - 26 * s} ${x + 64 * s} ${g - 22 * s}z` },
  dhow: { w: 40, d: (x, g, s) => `M${x} ${g - 6 * s}Q${x + 20 * s} ${g + 2 * s} ${x + 40 * s} ${g - 8 * s}L${x + 34 * s} ${g - 4 * s}H${x + 6 * s}z` + `M${x + 18 * s} ${g - 6 * s}L${x + 20 * s} ${g - 40 * s}L${x + 36 * s} ${g - 10 * s}z` },
  boat: { w: 30, d: (x, g, s) => `M${x} ${g - 6 * s}Q${x + 15 * s} ${g + 1 * s} ${x + 30 * s} ${g - 6 * s}L${x + 26 * s} ${g - 3 * s}H${x + 4 * s}z` },
  gondola: { w: 34, d: (x, g, s) => `M${x} ${g - 10 * s}Q${x + 6 * s} ${g - 3 * s} ${x + 17 * s} ${g - 3 * s}Q${x + 28 * s} ${g - 3 * s} ${x + 34 * s} ${g - 12 * s}L${x + 30 * s} ${g - 6 * s}Q${x + 17 * s} ${g - 1 * s} ${x + 4 * s} ${g - 6 * s}z` + rect(x + 22 * s, g - 22 * s, 1.2 * s, 18 * s) },
  templeHeaven: { w: 44, d: (x, g, s) => { let d = rect(x, g - 8 * s, 44 * s, 8 * s); for (let i = 0; i < 3; i++) { const y = g - 8 * s - i * 13 * s, w = (40 - i * 9) * s; d += rect(x + 22 * s - w / 2 + 3 * s, y - 8 * s, w - 6 * s, 8 * s) + `M${x + 22 * s - w / 2 - 1 * s} ${y - 7 * s}Q${x + 22 * s} ${y - 15 * s} ${x + 22 * s + w / 2 + 1 * s} ${y - 7 * s}z`; } return d + rect(x + 21.3 * s, g - 56 * s, 1.4 * s, 8 * s); } }
};

/** each city's row, left to right: [primitive, scale, nudge] */
const CITY: Record<string, [string, number, number?][]> = {
  cairo: [['pyramid', 1.1], ['pyramid', 0.8, -22], ['palm', 1], ['minaret', 1], ['domeBig', 0.9], ['minaret', 0.9], ['dome', 0.8], ['palm', 0.9]],
  athens: [['block', 0.8], ['acropolis', 1.3], ['blockLow', 1], ['block', 0.7], ['pine', 0.9]],
  rome: [['pine', 1.1], ['colosseum', 1.1], ['block', 0.9], ['dome', 1.3], ['spire', 0.8], ['pine', 1]],
  istanbul: [['minaret', 1.1], ['domeBig', 1.1], ['minaret', 1.1], ['blockLow', 0.8], ['minaret', 0.9], ['domeBig', 0.8], ['minaret', 0.9]],
  kyoto: [['hill', 1.4, 0], ['pagoda', 1.1, -60], ['pine', 1], ['torii', 1.1], ['hanok', 0.9], ['pine', 0.9]],
  cusco: [['mountain', 1.1], ['church', 1.1, -40], ['blockLow', 1], ['mountain', 0.8]],
  samarkand: [['domeBig', 1.1], ['minaret', 1.1], ['gateTower', 1], ['minaret', 1.1], ['dome', 1], ['palm', 0.8]],
  mexico_city: [['volcano', 1], ['stepPyramid', 1.1, -30], ['church', 1], ['block', 1], ['block', 0.8]],
  baghdad: [['palm', 1], ['dome', 1.1], ['minaret', 1], ['palm', 1.1], ['domeGold', 0.9], ['minaret', 0.9], ['palm', 0.9]],
  london: [['castle', 0.9], ['clocktower', 1.1], ['blockLow', 1], ['dome', 1.2], ['wheel', 1], ['block', 0.9]],
  paris: [['block', 0.9], ['eiffel', 1.1], ['blockLow', 1], ['gothic', 1], ['dome', 1], ['block', 0.8]],
  venice: [['dome', 1], ['campanile', 1.1], ['domeGold', 0.9], ['bridge', 0.9], ['gondola', 1]],
  vienna: [['palace', 1], ['gothicSpire', 1], ['dome', 1.1], ['block', 0.9], ['pine', 1]],
  delhi: [['fort', 1.1], ['minaretTall', 1], ['dome', 1.2], ['palm', 1], ['block', 0.8]],
  xian: [['wall', 1.2], ['gateTower', 1.1, -100], ['pagoda', 1], ['pine', 1]],
  timbuktu: [['palm', 1], ['mudMosque', 1.2], ['blockLow', 1], ['palm', 0.9], ['blockLow', 0.8]],
  edinburgh: [['castleRock', 1.2], ['spire', 1.1], ['block', 1], ['hill', 1]],
  marrakech: [['mountain', 1.1], ['minaretSquare', 1.1, -50], ['palm', 1.1], ['blockLow', 1], ['palm', 0.9]],
  angkor: [['palm', 1.1], ['angkor', 1.2], ['palm', 1], ['palm', 0.8]],
  seville: [['palm', 1], ['minaretSquare', 1.05], ['gothic', 1.1], ['blockLow', 1], ['palm', 0.9]],
  jerusalem: [['wall', 1], ['domeGold', 1.2, -40], ['tower', 0.9], ['pine', 0.9]],
  st_petersburg: [['palace', 1.1], ['needle', 1], ['onion', 1.1], ['dome', 1], ['bridge', 0.8]],
  havana: [['fort', 1], ['palm', 1.1], ['church', 1], ['palm', 0.9], ['blockLow', 1]],
  beijing: [['hill', 1.2], ['templeHeaven', 1.2, -50], ['gateTower', 1], ['pine', 1]],
  prague: [['castle', 0.9], ['gothicSpire', 1], ['bridge', 1], ['gothicSpire', 0.8], ['dome', 0.9]],
  zanzibar: [['palm', 1.1], ['blockLow', 1], ['block', 1], ['palm', 1], ['dhow', 1.1]],
  cartagena: [['fort', 1], ['clocktower', 0.9], ['palm', 1], ['church', 0.9], ['palm', 0.9]],
  addis_ababa: [['mountain', 1.1], ['dome', 1, -50], ['tower', 1], ['block', 1], ['pine', 1]],
  reykjavik: [['mountain', 1], ['hallgrims', 1, -40], ['blockLow', 1], ['block', 0.8]],
  varanasi: [['shikhara', 1.1], ['ghat', 1.1], ['shikhara', 0.9], ['boat', 1]],
  petra: [['canyon', 1.3], ['treasury', 1, -136]],
  berlin: [['gateColumns', 1.1], ['tvTower', 1.1], ['dome', 1.1], ['block', 0.9], ['pine', 0.9]],
  seoul: [['mountain', 1.1], ['hanok', 1, -40], ['tvTower', 0.9], ['block', 1], ['pine', 1]],
  cape_town: [['table', 1.3], ['blockLow', 1, -80], ['palm', 1], ['block', 0.8]],
  bangkok: [['palm', 1], ['prang', 1.1], ['stupa', 1], ['hanok', 0.8], ['palm', 1]]
};

/** sky colours for the hour of day (0-23) */
function sky(hour: number) {
  if (hour >= 5 && hour < 8) return { top: '#3b4a7a', mid: '#e8916b', low: '#f6d39a', sun: '#ffd88a', ink: '#2a2440', night: false, sunY: 98 };
  if (hour >= 8 && hour < 17) return { top: '#5b93c7', mid: '#9cc6e0', low: '#e8e2c8', sun: '#fff3c4', ink: '#2c3e57', night: false, sunY: 32 };
  if (hour >= 17 && hour < 20) return { top: '#2d2f5e', mid: '#c8566a', low: '#f2a65a', sun: '#ffcf7a', ink: '#24203a', night: false, sunY: 92 };
  return { top: '#081226', mid: '#14284a', low: '#273e63', sun: '#f4ead3', ink: '#060b16', night: true, sunY: 30 };
}

export const Skyline: React.FC<{ city: string; hour: number; className?: string }> = ({ city, hour, className = '' }) => {
  const row = CITY[city] || [['block', 1], ['dome', 1], ['tower', 1]];
  const c = sky(((hour % 24) + 24) % 24);
  // lay the row out across the scene, centred
  const total = row.reduce((n, [k, s, nudge]) => n + P[k].w * s + (nudge || 0) + 6, 0);
  let x = Math.max(4, (W - total) / 2);
  const shapes = row.map(([k, s, nudge], i) => { const d = P[k].d(x, G, s); x += P[k].w * s + (nudge || 0) + 6; return <path key={i} d={d} />; });
  const stars = c.night ? Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 97) % W} cy={6 + ((i * 53) % 70)} r={i % 5 ? 0.7 : 1.2} fill="#f4ead3" opacity={0.5 + (i % 3) * 0.2} />) : null;
  const windows = c.night ? Array.from({ length: 22 }, (_, i) => <rect key={i} x={20 + ((i * 71) % 360)} y={G - 6 - ((i * 13) % 18)} width={2} height={2.4} fill="#ecc155" opacity={0.8} />) : null;
  return (
    <svg viewBox={`0 0 ${W} 120`} preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`sky-${city}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c.top} /><stop offset="62%" stopColor={c.mid} /><stop offset="100%" stopColor={c.low} />
        </linearGradient>
      </defs>
      <rect width={W} height={120} fill={`url(#sky-${city})`} />
      {stars}
      <circle cx={318} cy={c.sunY} r={c.night ? 10 : 15} fill={c.sun} opacity={0.95} />
      {c.night && <circle cx={323} cy={c.sunY - 4} r={9} fill={c.top} />}
      {/* far hills, then the city */}
      <path d={`M0 ${G}Q60 ${G - 24} 130 ${G - 10}T260 ${G - 14}T400 ${G - 8}V120H0z`} fill={c.ink} opacity={0.35} />
      <g fill={c.ink}>{shapes}</g>
      {windows}
      <rect y={G} width={W} height={8} fill={c.ink} />
    </svg>
  );
};
