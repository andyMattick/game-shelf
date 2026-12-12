// The title backdrop and cover art, drawn in code. Art direction (brief 12):
//  - what: a grand neoclassical gallery at night, lit by one spotlight on a gilded frame that is EMPTY (a heist poster);
//  - details: marble floor in perspective, columns, a tall arched window with moonlight panes on the floor, dust in the
//    spotlight cone, a velvet rope on brass posts, a trail of grey footprints leading away from the frame;
//  - cheap would be: flat gradients, an emoji, boxes. Everything here has form, light and shadow.
import React from 'react';

export function HallArt({ className, title = false }: { className?: string; title?: boolean }) {
  const cols = [-1, 1];
  const tiles: React.ReactNode[] = [];
  // marble floor in one-point perspective (vanishing point 200,250)
  for (let row = 0; row < 9; row++) {
    const y0 = 330 + Math.pow(row / 9, 1.7) * 170, y1 = 330 + Math.pow((row + 1) / 9, 1.7) * 170;
    for (let c = -7; c < 7; c++) {
      const xAt = (y: number, k: number) => 200 + (k * 44) * ((y - 250) / 80);
      const p = `M${xAt(y0, c)} ${y0}L${xAt(y0, c + 1)} ${y0}L${xAt(y1, c + 1)} ${y1}L${xAt(y1, c)} ${y1}z`;
      tiles.push(<path key={row + ':' + c} d={p} fill={(row + c) % 2 ? '#2b2a2f' : '#3a3840'} />);
    }
  }
  const steps = [[214, 366], [232, 372], [248, 380], [268, 386], [286, 395], [308, 402], [328, 412], [350, 420]];
  return (
    <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label="A museum hall at night: a spotlight shines on an empty golden frame">
      <defs>
        <linearGradient id="hwall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14131a" /><stop offset=".7" stopColor="#25222b" /><stop offset="1" stopColor="#1a181e" /></linearGradient>
        <radialGradient id="hspot" cx="50%" cy="40%" r="55%"><stop offset="0" stopColor="#ffe9b0" stopOpacity=".55" /><stop offset=".6" stopColor="#ffe0a0" stopOpacity=".12" /><stop offset="1" stopColor="#ffe0a0" stopOpacity="0" /></radialGradient>
        <linearGradient id="hcone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff2c8" stopOpacity=".5" /><stop offset="1" stopColor="#fff2c8" stopOpacity=".04" /></linearGradient>
        <linearGradient id="hgold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6dc8a" /><stop offset=".45" stopColor="#a8782a" /><stop offset=".7" stopColor="#e8c060" /><stop offset="1" stopColor="#7a5418" /></linearGradient>
        <linearGradient id="hcol" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1c1a20" /><stop offset=".45" stopColor="#4a4650" /><stop offset=".6" stopColor="#5a5660" /><stop offset="1" stopColor="#1c1a20" /></linearGradient>
        <linearGradient id="hmoon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9fb8e8" stopOpacity=".35" /><stop offset="1" stopColor="#9fb8e8" stopOpacity="0" /></linearGradient>
        <radialGradient id="hfloor" cx="50%" cy="30%" r="60%"><stop offset="0" stopColor="#ffe3a0" stopOpacity=".35" /><stop offset="1" stopColor="#ffe3a0" stopOpacity="0" /></radialGradient>
        <linearGradient id="hshadow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".7" /></linearGradient>
      </defs>
      <rect width="400" height="500" fill="url(#hwall)" />
      {/* back wall panels and cornice */}
      <rect x="0" y="40" width="400" height="10" fill="#2e2a33" /><rect x="0" y="50" width="400" height="3" fill="#6a5a3a" opacity=".5" />
      {[30, 300].map(x => <rect key={x} x={x} y="110" width="70" height="170" fill="none" stroke="#3a3540" strokeWidth="2" />)}
      {/* the high arched window and its moonlight */}
      <g opacity=".95"><path d="M276 84h40v74h-40z M276 84a20 20 0 0 1 40 0" fill="#22304e" /><circle cx="304" cy="76" r="5" fill="#dfe6f4" opacity=".8" /><path d="M296 64v94M276 104h40M276 130h40" stroke="#14131a" strokeWidth="2.5" />
        <path d="M276 158l-60 172h96l4-172z" fill="url(#hmoon)" /></g>
      {/* floor */}
      <g>{tiles}</g>
      <rect x="0" y="330" width="400" height="170" fill="url(#hfloor)" />
      {/* moonlight panes on the floor */}
      <path d="M232 400l18-28h34l-12 28z M276 400l12-28h28l-6 28z M228 438l20-30h36l-14 30z M274 438l14-30h30l-8 30z" fill="#a8c0f0" opacity=".1" />
      <rect x="0" y="322" width="400" height="10" fill="#141218" /><rect x="0" y="330" width="400" height="3" fill="#4a4250" />
      {/* columns */}
      {cols.map(s => (
        <g key={s} transform={`translate(${s < 0 ? 18 : 328} 0)`}>
          <rect x="0" y="54" width="54" height="16" fill="#3a3640" /><rect x="6" y="70" width="42" height="250" fill="url(#hcol)" />
          {[12, 20, 28, 36].map(x => <path key={x} d={`M${x} 72v246`} stroke="#00000040" strokeWidth="1.5" />)}
          <rect x="0" y="318" width="54" height="14" fill="#3a3640" /><rect x="-4" y="330" width="62" height="8" fill="#2a2730" />
        </g>
      ))}
      {/* the spotlight from above */}
      <path d="M180 0h40l110 330H70z" fill="url(#hcone)" opacity=".55" />
      <ellipse cx="200" cy="200" rx="160" ry="150" fill="url(#hspot)" />
      {Array.from({ length: 26 }, (_, i) => <circle key={i} cx={140 + ((i * 53) % 120)} cy={40 + ((i * 89) % 270)} r={i % 4 ? .9 : 1.5} fill="#fff6d8" opacity={.25 + (i % 3) * .15} />)}
      {/* the empty frame */}
      <g>
        <rect x="128" y="110" width="144" height="176" rx="3" fill="url(#hgold)" />
        <rect x="136" y="118" width="128" height="160" fill="#7a5418" />
        <rect x="140" y="122" width="120" height="152" fill="#2a2420" />
        <radialGradient id="hempty" cx="50%" cy="35%" r="70%"><stop offset="0" stopColor="#5a4c3c" /><stop offset="1" stopColor="#241e1a" /></radialGradient>
        <rect x="140" y="122" width="120" height="152" fill="url(#hempty)" />
        <rect x="150" y="132" width="100" height="132" fill="none" stroke="#7a6650" strokeWidth="1" strokeDasharray="3 3" opacity=".6" />
        <rect x="140" y="122" width="120" height="152" fill="none" stroke="#e8c060" strokeWidth="1.5" opacity=".6" />
        {/* the cut canvas edge left behind */}
        <path d="M142 124l6 4-4 5 5 3-3 6 5 4-4 6 3 5" stroke="#d8c8a0" strokeWidth="1.6" fill="none" opacity=".7" />
        <path d="M258 270l-5-3 4-5-5-4 3-6-5-3" stroke="#d8c8a0" strokeWidth="1.6" fill="none" opacity=".7" />
        {/* hook and wire */}
        <path d="M200 60l-58 50M200 60l58 50" stroke="#8a7a5a" strokeWidth="1.2" /><circle cx="200" cy="60" r="3" fill="#c9a24a" />
        {/* the plaque */}
        <rect x="176" y="296" width="48" height="14" rx="1.5" fill="url(#hgold)" /><path d="M184 303h32" stroke="#5a3a10" strokeWidth="1.2" />
      </g>
      {/* velvet rope on brass posts */}
      <g>
        {[86, 314].map(x => <g key={x}><rect x={x - 3} y="300" width="6" height="58" fill="url(#hgold)" /><ellipse cx={x} cy="358" rx="12" ry="4" fill="#a8782a" /><circle cx={x} cy="298" r="6" fill="url(#hgold)" /></g>)}
        <path d="M90 304q110 46 220 0" stroke="#8a1424" strokeWidth="6" fill="none" /><path d="M90 302q110 46 220 0" stroke="#c43040" strokeWidth="2" fill="none" opacity=".7" />
      </g>
      {/* footprints leading out of the light */}
      {steps.map(([x, y], i) => <g key={i} transform={`translate(${x} ${y + (i % 2 ? 5 : 0)}) scale(${0.45 + (y - 340) / 300}) rotate(${60 + (i % 2 ? 8 : -8)})`} opacity={.6 - i * .05}>
        <ellipse cx="0" cy="0" rx="5" ry="9" fill="#9aa4b4" /><ellipse cx="0" cy="13" rx="4" ry="5" fill="#9aa4b4" />
      </g>)}
      <rect x="0" y="380" width="400" height="120" fill="url(#hshadow)" />
      {title && <g>
        <text x="200" y="440" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontSize="58" fontStyle="italic" fontWeight="700" fill="url(#hgold)" stroke="#2a1a08" strokeWidth="1">Frame Job</text>
        <text x="200" y="470" textAnchor="middle" fontFamily="Georgia, serif" fontSize="15" fill="#e8dcc0" opacity=".9">a museum heist of hidden moves</text>
      </g>}
    </svg>
  );
}
