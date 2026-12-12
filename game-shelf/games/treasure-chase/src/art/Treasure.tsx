/* The stolen treasure, drawn in code by kind (relic, manuscript, jewel, weapon, sculpture, instrument, regalia):
 * gold and ink on a museum plinth, like a plate from an old museum catalogue. */
import React from 'react';

const GOLD = { a: '#f6d77e', b: '#d4a237', c: '#8a6416' };
function Art({ kind }: { kind: string }) {
  switch (kind) {
    case 'Manuscript':
      return <g>
        <path d="M18 70 Q34 62 50 68 Q66 62 82 70 V28 Q66 20 50 26 Q34 20 18 28 Z" fill="#f4ead3" stroke="#5b4428" strokeWidth="2" />
        <path d="M50 26 V68" stroke="#5b4428" strokeWidth="1.5" />
        {[34, 40, 46, 52, 58].map(y => <g key={y}><path d={`M24 ${y} q10 -3 20 0`} stroke="#6b5133" strokeWidth="1.2" fill="none" /><path d={`M56 ${y} q10 -3 20 0`} stroke="#6b5133" strokeWidth="1.2" fill="none" /></g>)}
        <rect x="24" y="30" width="7" height="7" fill="#c4402f" rx="1" />
      </g>;
    case 'Jewel':
      return <g>
        <path d="M30 38 L40 26 H60 L70 38 L50 74 Z" fill="#cfe7f2" stroke="#2c4b63" strokeWidth="2" />
        <path d="M30 38 H70 M40 26 L46 38 L50 74 L54 38 L60 26 M46 38 L50 26 L54 38" fill="none" stroke="#2c4b63" strokeWidth="1.2" />
        <path d="M33 37 L41 28 L45 37 Z" fill="#fff" opacity=".7" />
        {[[22, 24], [78, 30], [74, 64]].map(([x, y], i) => <path key={i} d={`M${x} ${y - 5} l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6z`} fill={GOLD.a} />)}
      </g>;
    case 'Weapon':
      return <g transform="rotate(-35 50 50)">
        <path d="M48 12 L52 12 L54 62 L46 62 Z" fill="#cdd3da" stroke="#3d4650" strokeWidth="1.6" />
        <path d="M50 12 V62" stroke="#ffffff" strokeOpacity=".6" strokeWidth="1" />
        <rect x="36" y="62" width="28" height="5" rx="2" fill={GOLD.b} stroke={GOLD.c} strokeWidth="1.4" />
        <rect x="47" y="67" width="6" height="16" fill="#5b3a22" stroke="#2d2116" strokeWidth="1.2" />
        <circle cx="50" cy="86" r="4.5" fill={GOLD.b} stroke={GOLD.c} strokeWidth="1.4" />
        <circle cx="50" cy="64.5" r="2" fill="#3f8fbf" />
      </g>;
    case 'Sculpture':
      return <g>
        <path d="M30 76 Q28 40 50 22 Q72 40 70 76 Z" fill={GOLD.b} stroke={GOLD.c} strokeWidth="2" />
        <path d="M38 46 q6 -4 10 0 M52 46 q6 -4 10 0" stroke={GOLD.c} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M50 48 V58 M44 64 q6 4 12 0" stroke={GOLD.c} strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M38 30 Q50 18 62 30" fill="none" stroke={GOLD.a} strokeWidth="2" />
        <path d="M34 60 Q32 44 40 34" fill="none" stroke={GOLD.a} strokeOpacity=".7" strokeWidth="2" />
      </g>;
    case 'Scientific':
      return <g>
        <circle cx="50" cy="48" r="26" fill={GOLD.b} stroke={GOLD.c} strokeWidth="2" />
        <circle cx="50" cy="48" r="19" fill="#f6e2a4" stroke={GOLD.c} strokeWidth="1.4" />
        {Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12; return <line key={i} x1={50 + Math.cos(a) * 22} y1={48 + Math.sin(a) * 22} x2={50 + Math.cos(a) * 25} y2={48 + Math.sin(a) * 25} stroke={GOLD.c} strokeWidth="1" />; })}
        <path d="M32 40 Q50 30 68 40 M33 56 Q50 66 67 56" fill="none" stroke={GOLD.c} strokeWidth="1.2" />
        <path d="M50 48 L64 36" stroke="#5b4428" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="50" cy="48" r="2.6" fill="#5b4428" />
        <circle cx="50" cy="18" r="5" fill="none" stroke={GOLD.c} strokeWidth="2.4" />
      </g>;
    case 'Regalia':
      return <g>
        <path d="M24 66 L20 30 L36 46 L50 24 L64 46 L80 30 L76 66 Z" fill={GOLD.b} stroke={GOLD.c} strokeWidth="2" />
        <rect x="24" y="64" width="52" height="10" rx="2" fill={GOLD.a} stroke={GOLD.c} strokeWidth="1.6" />
        {[20, 50, 80].map((x, i) => <circle key={i} cx={x} cy={i === 1 ? 23 : 29} r="3.4" fill="#f4ead3" stroke={GOLD.c} />)}
        <circle cx="50" cy="69" r="3" fill="#c4402f" /><circle cx="36" cy="69" r="2.4" fill="#3f8fbf" /><circle cx="64" cy="69" r="2.4" fill="#3f9e70" />
      </g>;
    case 'Helmet':
      return <g>
        <path d="M24 58 Q22 22 50 18 Q78 22 76 58 Z" fill="#8a8f96" stroke="#3d4650" strokeWidth="2" />
        <path d="M50 18 V58" stroke={GOLD.b} strokeWidth="4" />
        <path d="M30 40 H70" stroke={GOLD.b} strokeWidth="3" />
        <path d="M34 44 Q40 42 46 46 V62 Q40 66 34 62 Z M66 44 Q60 42 54 46 V62 Q60 66 66 62 Z" fill="#6b7178" stroke="#3d4650" strokeWidth="1.5" />
        <path d="M44 48 Q50 44 56 48 L54 70 Q50 74 46 70 Z" fill="#9aa0a8" stroke="#3d4650" strokeWidth="1.5" />
        <path d="M24 58 Q22 74 32 80 L34 62 Z M76 58 Q78 74 68 80 L66 62 Z" fill="#7a8088" stroke="#3d4650" strokeWidth="1.5" />
        <path d="M40 44 h4 M56 44 h4" stroke={GOLD.a} strokeWidth="2" />
      </g>;
    case 'Bell':
      return <g>
        <path d="M50 14 Q34 16 32 42 Q30 62 22 72 H78 Q70 62 68 42 Q66 16 50 14 Z" fill="#b5803a" stroke="#5d4410" strokeWidth="2" />
        <path d="M40 22 Q36 40 36 60" stroke="#f6d77e" strokeOpacity=".6" strokeWidth="3" fill="none" />
        <rect x="20" y="70" width="60" height="6" rx="2" fill="#8a6416" stroke="#5d4410" strokeWidth="1.5" />
        <circle cx="50" cy="82" r="5" fill="#8a6416" stroke="#5d4410" strokeWidth="1.5" />
        <path d="M44 14 Q50 4 56 14" fill="none" stroke="#5d4410" strokeWidth="3" />
        {[30, 38, 46].map(y => <path key={y} d={`M${33 + (y - 30) * 0.1} ${y + 20} H${67 - (y - 30) * 0.1}`} stroke="#f6d77e" strokeOpacity=".35" strokeWidth="1.2" />)}
      </g>;
    case 'Cup':
      return <g>
        <path d="M28 20 H72 Q74 54 56 64 V74 H44 V64 Q26 54 28 20 Z" fill="#6cc296" fillOpacity=".75" stroke="#1f5a3f" strokeWidth="2" />
        <path d="M30 22 Q40 52 50 60" fill="none" stroke="#e2685a" strokeWidth="5" strokeOpacity=".7" />
        <path d="M36 30 q6 6 2 14 M60 28 q-6 8 0 16" fill="none" stroke="#1f5a3f" strokeWidth="1.6" />
        <ellipse cx="50" cy="20" rx="22" ry="4" fill="#a6dcbf" stroke="#1f5a3f" strokeWidth="1.5" />
        <path d="M36 76 H64 L60 82 H40 Z" fill={GOLD.b} stroke={GOLD.c} strokeWidth="1.5" />
      </g>;
    case 'Jar':
      return <g>
        <path d="M40 18 H60 V26 Q74 34 72 56 Q70 78 50 80 Q30 78 28 56 Q26 34 40 26 Z" fill="#c07a4a" stroke="#5b3a22" strokeWidth="2" />
        <rect x="38" y="14" width="24" height="6" rx="2" fill="#3b2a1c" />
        <path d="M34 44 Q50 50 66 44" stroke="#5b3a22" strokeWidth="1.5" fill="none" />
        <path d="M44 30 V68" stroke="#e09a62" strokeOpacity=".5" strokeWidth="3" />
      </g>;
    case 'Panel':
      return <g>
        <rect x="22" y="14" width="56" height="70" rx="3" fill={GOLD.b} stroke={GOLD.c} strokeWidth="2" />
        <rect x="28" y="20" width="44" height="58" rx="2" fill="#e08a2e" stroke="#8a4a12" strokeWidth="1.5" />
        <path d="M28 40 Q40 30 50 40 T72 40 M28 58 Q40 48 50 58 T72 58" fill="none" stroke="#f6d77e" strokeOpacity=".7" strokeWidth="2" />
        <circle cx="50" cy="49" r="7" fill="#f2b04e" stroke="#8a4a12" />
        {[[22, 14], [78, 14], [22, 84], [78, 84]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill={GOLD.a} stroke={GOLD.c} />)}
      </g>;
    case 'Cloth':
      return <g>
        <path d="M18 34 Q50 24 82 34 V72 Q50 62 18 72 Z" fill="#efe2c2" stroke="#8b6b3e" strokeWidth="2" />
        <path d="M18 46 Q50 36 82 46 M18 58 Q50 48 82 58" fill="none" stroke="#c9b48a" strokeWidth="1.5" />
        <path d="M46 36 q4 10 0 26" fill="none" stroke="#a8875a" strokeOpacity=".7" strokeWidth="3" />
      </g>;
    case 'Eye':
      return <g>
        <path d="M14 50 Q50 18 86 50 Q50 82 14 50 Z" fill="#f4f1ea" stroke="#5b5650" strokeWidth="2.5" />
        <circle cx="50" cy="50" r="15" fill="#a23a2a" stroke="#5b2018" strokeWidth="2" />
        <circle cx="45" cy="45" r="4" fill="#fff" fillOpacity=".6" />
      </g>;
    case 'Cylinder':
      return <g transform="rotate(-8 50 50)">
        <ellipse cx="22" cy="50" rx="8" ry="18" fill="#d9b88a" stroke="#6b5133" strokeWidth="2" />
        <path d="M22 32 H76 Q86 50 76 68 H22" fill="#e6caa0" stroke="#6b5133" strokeWidth="2" />
        {[38, 44, 50, 56, 62].map(y => <path key={y} d={`M28 ${y} h46`} stroke="#6b5133" strokeOpacity=".55" strokeWidth="1.3" strokeDasharray="2 1.5" />)}
      </g>;
    default: // Relic: an inscribed stone or tablet
      return <g>
        <path d="M28 80 L26 30 Q26 18 50 16 Q74 18 74 30 L72 80 Z" fill="#6e6a66" stroke="#2f2c29" strokeWidth="2" />
        {[30, 38, 46, 54, 62, 70].map((y, i) => <path key={y} d={`M33 ${y} h${i % 2 ? 30 : 34}`} stroke="#d7d1c6" strokeOpacity=".65" strokeWidth="1.6" strokeDasharray={i < 2 ? '2 2' : i < 4 ? '4 1.5' : '1 1.5'} />)}
        <path d="M66 24 L72 42" stroke="#2f2c29" strokeWidth="1.2" />
      </g>;
  }
}

export const Treasure: React.FC<{ kind: string; className?: string; stamp?: string }> = ({ kind, className = '', stamp }) => (
  <svg viewBox="0 0 100 110" className={className} role="img" aria-label={`The stolen ${kind.toLowerCase()}`}>
    <defs>
      <radialGradient id="tglow" cx="50%" cy="45%" r="55%"><stop offset="0%" stopColor="#fff7dc" /><stop offset="100%" stopColor="#fff7dc" stopOpacity="0" /></radialGradient>
    </defs>
    <circle cx="50" cy="48" r="46" fill="url(#tglow)" />
    {/* museum plinth */}
    <path d="M16 92 H84 L80 104 H20 Z" fill="#3b2a1c" /><rect x="22" y="86" width="56" height="7" fill="#5b4428" />
    <Art kind={kind} />
    {stamp && <g transform="rotate(-12 50 50)"><rect x="14" y="40" width="72" height="22" rx="3" fill="none" stroke="#c4402f" strokeWidth="3" /><text x="50" y="57" textAnchor="middle" fontSize="15" fill="#c4402f" fontFamily="'DM Serif Display', serif">{stamp}</text></g>}
  </svg>
);
