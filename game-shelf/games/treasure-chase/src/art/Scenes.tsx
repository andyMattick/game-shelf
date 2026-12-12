/* Story pictures, drawn in code.
 * Title: a moonlit chase over old-world rooftops (domes, a clock tower, a minaret), the thief leaping a gap with the
 * loot, searchlights sweeping, and the detective's desk in the foreground with a map, a magnifying glass and a brass
 * compass. Art direction: a vintage travel poster crossed with a 1950s mystery-novel cover. Cheap would be: a stock
 * silhouette on a flat gradient. */
import React from 'react';

export const TitleScene: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="ts-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b1430" /><stop offset=".55" stopColor="#1f3561" /><stop offset="1" stopColor="#7a4b57" /></linearGradient>
      <radialGradient id="ts-moon" cx="50%" cy="50%" r="50%"><stop offset=".55" stopColor="#fbf1d2" stopOpacity=".55" /><stop offset="1" stopColor="#fbf1d2" stopOpacity="0" /></radialGradient>
      <linearGradient id="ts-beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#fff3c4" stopOpacity=".38" /><stop offset="1" stopColor="#fff3c4" stopOpacity="0" /></linearGradient>
      <linearGradient id="ts-desk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6a4527" /><stop offset="1" stopColor="#2c1a0e" /></linearGradient>
      <linearGradient id="ts-roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14213f" /><stop offset="1" stopColor="#0a1124" /></linearGradient>
      <pattern id="ts-grain" width="9" height="5" patternUnits="userSpaceOnUse"><path d="M0 2.5h9" stroke="#000" strokeOpacity=".14" /></pattern>
    </defs>
    <rect width="600" height="400" fill="url(#ts-sky)" />
    {Array.from({ length: 90 }, (_, i) => <circle key={i} cx={(i * 137) % 600} cy={(i * 41) % 210} r={i % 7 ? 0.8 : 1.5} fill="#fbf1d2" opacity={0.3 + (i % 4) * 0.15} />)}
    <circle cx="470" cy="226" r="48" fill="url(#ts-moon)" />
    <circle cx="470" cy="226" r="27" fill="#fbf1d2" />
    <circle cx="461" cy="219" r="5" fill="#eadbb5" /><circle cx="479" cy="235" r="3.5" fill="#eadbb5" /><circle cx="477" cy="216" r="2" fill="#eadbb5" />
    {/* searchlights sweeping the sky */}
    <path d="M110 300 L40 40 L96 30 Z" fill="url(#ts-beam)" /><path d="M520 300 L590 50 L540 40 Z" fill="url(#ts-beam)" />
    {/* the far city: domes, a minaret, a clock tower, a spire */}
    <g fill="#1a2a52">
      <path d="M0 290 V250 h40 v-16 h22 v16 h20 v-44 l8 -14 8 14 v44 h22 v-18 a18 18 0 0 1 36 0 v18 h24 v-30 h14 v30 h30 v-22 h34 v22 h18 v-60 h5 v-10 h6 v10 h5 v60 h30 v-18 h40 v18 h22 v-28 a20 20 0 0 1 40 0 v28 h24 v-36 h16 v36 h30 v-20 h40 v20 h18 v-48 l7 -16 7 16 v48 h30 V290 Z" />
      <rect x="330" y="208" width="3" height="10" />
    </g>
    {/* near rooftops, with lit windows */}
    <g fill="url(#ts-roof)">
      <path d="M0 400 V300 L50 280 L100 300 V400 Z" />
      <path d="M100 400 V312 h120 V400 Z" />
      <rect x="140" y="262" width="26" height="52" /><path d="M134 262 h38 l-19 -20 z" />
      <path d="M300 400 V306 a46 46 0 0 1 92 0 V400 Z" /><rect x="343" y="248" width="6" height="16" />
      <path d="M440 400 V300 h40 V238 l10 -22 10 22 v62 h100 V400 Z" />
    </g>
    <circle cx="153" cy="282" r="7" fill="#ecc155" opacity=".85" /><path d="M153 277 v5 h4" stroke="#5d4410" strokeWidth="1.4" fill="none" />
    {[[112, 328], [150, 328], [190, 328], [460, 318], [520, 326], [560, 340], [322, 322], [360, 322]].map(([x, y], i) => <rect key={i} x={x} y={y} width="8" height="12" rx="1" fill="#ecc155" opacity=".75" />)}
    {/* the thief, mid-leap across the gap between two roofs, with the loot in a sack */}
    <g transform="translate(256 262)" stroke="#05080f" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M-30 -2 q-14 4 -26 -6" strokeWidth="3" strokeOpacity=".35" strokeDasharray="1 6" />
      <path d="M0 0 L12 -26" strokeWidth="11" />
      <path d="M0 0 L16 6 L13 21" strokeWidth="7" />
      <path d="M0 0 L-12 9 L-27 7" strokeWidth="7" />
      <path d="M11 -24 L24 -17 L33 -22" strokeWidth="5.5" />
      <path d="M10 -23 L-2 -19 L-13 -24" strokeWidth="5.5" />
      <path d="M13 -29 q-12 -4 -22 4 q-6 4 -14 2" strokeWidth="3.5" stroke="#7a2a22" />
      <circle cx="17" cy="-37" r="7.5" fill="#05080f" stroke="none" />
      <path d="M9 -40 q6 -10 16 -5 l7 2 -1 3 h-22 z" fill="#05080f" stroke="none" />
      <path d="M-14 -24 q-18 -4 -22 10 q6 12 20 6 q4 -8 2 -16 z" fill="#05080f" stroke="none" />
      <circle cx="-22" cy="-12" r="2.4" fill="#ecc155" stroke="none" />
      <path d="M-22 -19 v-5 M-17 -16 l3 -3 M-27 -16 l-3 -3" stroke="#ecc155" strokeWidth="1.3" />
    </g>
    {/* the detective's desk in front: a route map, a brass compass, a magnifying glass */}
    <path d="M0 350 Q300 330 600 350 V400 H0 Z" fill="url(#ts-desk)" /><path d="M0 350 Q300 330 600 350 V400 H0 Z" fill="url(#ts-grain)" />
    <g transform="translate(36 344) rotate(-5)">
      <rect width="170" height="72" fill="#efe2c2" stroke="#8b6b3e" strokeWidth="1.5" />
      <path d="M10 44 q18 -26 40 -14 t36 -6 q22 10 40 -8 q14 8 26 4 v40 h-142 z" fill="#dcc495" />
      <path d="M18 20 L60 36 L98 16 L140 40" stroke="#c4402f" strokeWidth="2" strokeDasharray="4 4" fill="none" />
      {[[18, 20], [60, 36], [98, 16], [140, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.4" fill="#c4402f" />)}
    </g>
    <g transform="translate(300 372)">
      <circle r="18" fill="#d4a237" stroke="#5d4410" strokeWidth="2.5" /><circle r="13" fill="#f6e2a4" />
      <path d="M0 -12 l3.4 12 -3.4 12 -3.4 -12 z" fill="#c4402f" /><circle r="2" fill="#5d4410" />
    </g>
    <g transform="translate(470 366) rotate(20)">
      <circle r="24" fill="rgba(200,230,240,.22)" stroke="#d4a237" strokeWidth="5" />
      <rect x="22" y="-4" width="42" height="9" rx="4" fill="#5b3a22" />
    </g>
  </svg>
);

export const PlaneScene: React.FC<{ className?: string; t?: number }> = ({ className = '', t = 0 }) => (
  <svg viewBox="0 0 400 140" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="ps-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b5f97" /><stop offset=".7" stopColor="#e9a27a" /><stop offset="1" stopColor="#f6d39a" /></linearGradient>
    </defs>
    <rect width="400" height="140" fill="url(#ps-sky)" />
    <circle cx="330" cy="108" r="22" fill="#fff0c2" opacity=".9" />
    {[0, 1, 2].map(i => (
      <g key={i} transform={`translate(${((i * 170 - t * 260) % 520 + 520) % 520 - 60} ${88 + i * 14})`} fill="#fbf1e2" opacity={0.92 - i * 0.12}>
        <ellipse cx="0" cy="0" rx="46" ry="12" /><ellipse cx="22" cy="-8" rx="22" ry="12" /><ellipse cx="-18" cy="-6" rx="18" ry="9" />
      </g>
    ))}
    <g transform={`translate(${160 + Math.sin(t * 6) * 6} ${54 + Math.sin(t * 9) * 3}) rotate(-4)`}>
      <path d="M-60 0 Q-58 -9 -40 -10 H40 Q58 -9 64 0 Q58 8 40 9 H-40 Q-58 8 -60 0 Z" fill="#e8edf3" stroke="#1b2d4a" strokeWidth="2" />
      <path d="M-10 -9 L10 -34 H22 L14 -9 Z" fill="#c4402f" stroke="#1b2d4a" strokeWidth="2" />
      <path d="M-6 8 L14 30 H26 L16 8 Z" fill="#b5c1cf" stroke="#1b2d4a" strokeWidth="2" />
      <path d="M-58 -2 L-66 -22 H-56 L-46 -8 Z" fill="#c4402f" stroke="#1b2d4a" strokeWidth="2" />
      {[-30, -18, -6, 6, 18, 30].map(x => <circle key={x} cx={x} cy="-2" r="2.4" fill="#1b2d4a" />)}
      <path d="M48 -6 Q56 -4 58 0" stroke="#1b2d4a" strokeWidth="2" fill="none" />
    </g>
  </svg>
);

/** the arrest: handcuffs closing over the recovered treasure's case file */
export const ArrestArt: React.FC<{ won: boolean; className?: string }> = ({ won, className = '' }) => (
  <svg viewBox="0 0 200 110" className={className} aria-hidden="true">
    <defs><radialGradient id="aa-l" cx="50%" cy="40%" r="60%"><stop offset="0" stopColor={won ? '#fff3c4' : '#c9d6ea'} stopOpacity=".55" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient></defs>
    <rect width="200" height="110" fill="url(#aa-l)" />
    {won ? (
      <g>
        <g fill="none" stroke="#b4c2d8" strokeWidth="7"><circle cx="72" cy="58" r="22" /><circle cx="128" cy="58" r="22" /></g>
        <g fill="none" stroke="#eef2f7" strokeWidth="2"><circle cx="72" cy="58" r="22" /><circle cx="128" cy="58" r="22" /></g>
        <path d="M94 58 h12" stroke="#b4c2d8" strokeWidth="6" strokeDasharray="4 2" />
        <rect x="60" y="30" width="10" height="10" fill="#8da0bf" /><rect x="130" y="30" width="10" height="10" fill="#8da0bf" />
      </g>
    ) : (
      <g>
        <rect x="64" y="14" width="72" height="84" fill="#1b2d4a" stroke="#8da0bf" strokeWidth="3" />
        <path d="M64 14 L100 30 V112 L64 98 Z" fill="#2c4b70" stroke="#8da0bf" strokeWidth="2" />
        <path d="M100 56 v-14 M136 56 v-14" stroke="#8da0bf" strokeWidth="2" />
        {[[150, 88], [166, 78], [182, 90]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="5" ry="3" fill="#36507a" transform={`rotate(-20 ${x} ${y})`} />)}
      </g>
    )}
  </svg>
);
