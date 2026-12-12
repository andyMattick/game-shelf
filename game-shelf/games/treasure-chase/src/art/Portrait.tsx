/* Suspect portraits, drawn in code from each suspect's traits (hair colour, the accessory, the mark), like the
 * ink-and-wash sketches in an old police gazette. Original art: no likeness of any real or franchise character. */
import React from 'react';
import type { Suspect } from '../types/game';

const HAIR: Record<string, string> = { 'Jet Black': '#1b1b22', 'Silver Gray': '#b9bec6', 'Auburn Red': '#9c3a1e', 'Platinum Blonde': '#efe0a8', 'Chestnut Brown': '#6a3f22' };
const SKIN = ['#f1c9a5', '#d9a77e', '#b97f55', '#8d5a3b', '#e8b996', '#c58e63'];

export const Portrait: React.FC<{ s: Suspect; size?: number; className?: string; faded?: boolean }> = ({ s, size = 64, className = '', faded }) => {
  const hair = HAIR[s.hair] || '#333';
  let h = 0; for (const ch of s.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const skin = SKIN[h % SKIN.length];
  const woman = s.gender === 'Female';
  const coat = s.accessory === 'Leather Coat' ? '#3a2a1c' : s.accentColor;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role="img" aria-label={`Sketch of ${s.name}`} style={faded ? { filter: 'grayscale(1)', opacity: 0.55 } : undefined}>
      <defs>
        <radialGradient id={`bg-${s.id}`} cx="50%" cy="35%" r="70%"><stop offset="0%" stopColor="#fbf6ea" /><stop offset="100%" stopColor="#dcc495" /></radialGradient>
      </defs>
      <rect width="100" height="100" rx="12" fill={`url(#bg-${s.id})`} />
      {/* height chart lines behind, like a police photo */}
      {[30, 45, 60, 75].map(y => <line key={y} x1="4" x2="96" y1={y} y2={y} stroke="#a8875a" strokeOpacity=".35" strokeWidth=".8" />)}
      {/* shoulders and coat */}
      <path d={`M12 100 Q16 72 50 68 Q84 72 88 100 Z`} fill={coat} stroke="#2d2116" strokeWidth="1.5" />
      <path d="M40 70 L50 86 L60 70" fill="#f4ead3" stroke="#2d2116" strokeWidth="1.2" />
      {s.accessory === 'Silk Ascot' && <path d="M44 74 Q50 80 56 74 L53 88 Q50 92 47 88 Z" fill="#c4402f" stroke="#2d2116" strokeWidth="1" />}
      {s.accessory === 'Pearl Brooch' && <circle cx="66" cy="80" r="3.5" fill="#fff" stroke="#8d7f6a" strokeWidth="1" />}
      {s.accessory === 'Silver Pocket Watch' && <path d="M60 86 q8 -6 14 2" fill="none" stroke="#c0c6cf" strokeWidth="1.6" />}
      {s.accessory === 'Black Cane' && <><line x1="84" y1="58" x2="78" y2="100" stroke="#111" strokeWidth="3" /><circle cx="84.5" cy="57" r="3" fill="#d4a237" /></>}
      {s.accessory === 'Gold Signet Ring' && <><circle cx="24" cy="90" r="5" fill={skin} stroke="#2d2116" /><circle cx="24" cy="87.5" r="2" fill="#d4a237" stroke="#5d4410" strokeWidth=".6" /></>}
      {/* neck and face */}
      <rect x="44" y="56" width="12" height="14" fill={skin} stroke="#2d2116" strokeWidth="1" />
      {woman && <path d="M26 46 Q22 74 34 76 L38 50 Z M74 46 Q78 74 66 76 L62 50 Z" fill={hair} stroke="#2d2116" strokeWidth="1" />}
      <ellipse cx="50" cy="42" rx="16" ry="19" fill={skin} stroke="#2d2116" strokeWidth="1.5" />
      {/* hair */}
      {woman
        ? <path d="M33 42 Q32 20 50 20 Q69 20 67 42 Q62 30 50 29 Q38 30 33 42 Z" fill={hair} stroke="#2d2116" strokeWidth="1.2" />
        : <path d="M34 38 Q33 22 50 21 Q67 22 66 38 Q60 29 50 30 Q40 29 34 38 Z" fill={hair} stroke="#2d2116" strokeWidth="1.2" />}
      {/* eyes, brows, mouth */}
      <ellipse cx="43.5" cy="42" rx="1.8" ry="2" fill="#2d2116" /><ellipse cx="56.5" cy="42" rx="1.8" ry="2" fill="#2d2116" />
      <path d="M39.5 37.5 q4 -2.5 8 0 M52.5 37.5 q4 -2.5 8 0" fill="none" stroke={s.hair === 'Platinum Blonde' || s.hair === 'Silver Gray' ? '#7c7466' : hair} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M50 44 q-1.5 5 0 6" fill="none" stroke="#2d2116" strokeWidth="1" strokeOpacity=".6" />
      <path d={woman ? 'M45 53 q5 3 10 0' : 'M45.5 53 q4.5 1.5 9 0'} fill="none" stroke="#7a3328" strokeWidth="1.6" strokeLinecap="round" />
      {/* the mark */}
      {s.mark === 'Eyebrow Scar' && <path d="M58 34.5 l-3 6" stroke="#9c3a1e" strokeWidth="1.4" strokeLinecap="round" />}
      {s.mark === 'Silver Earring' && <circle cx="34" cy="48" r="2.2" fill="none" stroke="#c0c6cf" strokeWidth="1.6" />}
      {s.mark === 'Snake Tattoo' && <path d="M44 64 q3 -3 6 0 t6 0" fill="none" stroke="#1f5a3f" strokeWidth="1.6" strokeLinecap="round" />}
      {s.mark === 'Clockwork Cuff' && <><circle cx="76" cy="92" r="5" fill="#d4a237" stroke="#5d4410" /><circle cx="76" cy="92" r="2" fill="none" stroke="#5d4410" /></>}
      {s.mark === 'Lavender Scent' && <g fill="#9b7fd1">{[0, 1, 2].map(i => <circle key={i} cx={78 + i * 3} cy={22 - i * 4} r="1.8" />)}</g>}
      {s.mark === 'Brass Compass' && <><circle cx="24" cy="80" r="5" fill="#ecc155" stroke="#5d4410" /><path d="M24 76.5 l1.2 3.5 -1.2 3.5 -1.2 -3.5 Z" fill="#a2321f" /></>}
      {s.accessory === 'Brass Monocle' && <><circle cx="56.5" cy="42" r="5" fill="rgba(255,255,255,.25)" stroke="#d4a237" strokeWidth="1.6" /><path d="M61 45 q4 10 -2 18" fill="none" stroke="#d4a237" strokeWidth=".8" /></>}
      <rect x="1" y="1" width="98" height="98" rx="11" fill="none" stroke="#6b5133" strokeWidth="2" />
    </svg>
  );
};
