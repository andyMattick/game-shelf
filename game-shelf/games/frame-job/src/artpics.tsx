// Every artwork is drawn in code from its 'look' (data.js): a composition and a palette. No photographs.
// These are tasteful impressions in the spirit of each piece, framed like a museum label, not copies.
import React from 'react';

function rng(seed: string) { let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }

function canvasArt(id: string, look: string[]): React.ReactNode {
  const [kind, a = '#555', b = '#888', c = '#ccc', d = '#222'] = look, r = rng(id);
  const bg = (col: string) => <rect x="0" y="0" width="100" height="125" fill={col} />;
  switch (kind) {
    case 'portrait': return <>{bg(a)}<rect x="0" y="80" width="100" height="45" fill={b} opacity=".55" /><path d="M22 125c2-26 14-38 28-38s26 12 28 38z" fill={d} /><ellipse cx="50" cy="58" rx="15" ry="19" fill={c} /><path d="M33 56c0-16 8-24 17-24s17 8 17 24c-4-9-10-12-17-12s-13 3-17 12z" fill={d} opacity=".9" /><circle cx="44" cy="58" r="1.3" fill={d} /><circle cx="56" cy="58" r="1.3" fill={d} /><path d="M45 68q5 2.4 10 0" stroke={d} strokeWidth="1.2" fill="none" /></>;
    case 'night': return <>{bg(a)}{Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${-10 + i * 6} ${30 + i * 9}q25 -14 50 0t50 0t50 0`} stroke={b} strokeWidth="4" fill="none" opacity=".8" />)}{Array.from({ length: 9 }, (_, i) => <circle key={i} cx={10 + r() * 80} cy={8 + r() * 45} r={3 + r() * 4} fill={c} opacity=".9" />)}<circle cx="84" cy="16" r="8" fill={c} /><path d="M12 125c4-40 8-70 12-90 4 20 8 50 12 90z" fill={d} /><path d="M0 110q30-12 60-4t40 0v19H0z" fill={d} opacity=".85" /></>;
    case 'sunset': return <>{bg(b)}{Array.from({ length: 5 }, (_, i) => <path key={i} d={`M0 ${10 + i * 9}q50 ${i % 2 ? 8 : -8} 100 0`} stroke={a} strokeWidth="5" fill="none" />)}<path d="M0 55q40 10 60 40t40 30H0z" fill={c} /><path d="M0 70l100-30v10L0 80z" fill={d} opacity=".7" /><ellipse cx="38" cy="98" rx="10" ry="13" fill="#e8d8b0" /><circle cx="35" cy="96" r="1.5" fill={d} /><circle cx="41" cy="96" r="1.5" fill={d} /><ellipse cx="38" cy="104" rx="2" ry="3" fill={d} /><path d="M30 125v-14h16v14z" fill={d} /></>;
    case 'sea': return <>{bg(a)}<circle cx="70" cy="30" r="9" fill={d} opacity=".5" /><path d="M0 70q20-45 55-40q-18 6-14 22q10-12 22-6q-12 4-10 18q16-16 47-2v63H0z" fill={b} /><path d="M0 85q30-20 60 0t40 0v40H0z" fill={c} opacity=".8" />{Array.from({ length: 7 }, (_, i) => <circle key={i} cx={30 + i * 6} cy={32 + (i % 2) * 4} r="2.4" fill={d} />)}<path d="M15 105q10-4 20 0" stroke={d} strokeWidth="3" fill="none" /></>;
    case 'gold': return <>{bg(c)}<path d="M50 10c20 0 28 30 28 60s-10 50-28 55c-18-5-28-25-28-55s8-60 28-60z" fill={a} />{Array.from({ length: 22 }, (_, i) => <rect key={i} x={30 + r() * 38} y={30 + r() * 80} width="4" height="7" fill={i % 3 ? b : d} />)}<circle cx="50" cy="26" r="7" fill="#e8c8a8" /><path d="M0 115h100v10H0z" fill={d} />{Array.from({ length: 10 }, (_, i) => <circle key={i} cx={5 + i * 10} cy="118" r="3" fill={i % 2 ? '#d84a6a' : '#e8e0c8'} />)}</>;
    case 'figures': return <>{bg(a)}<rect x="0" y="85" width="100" height="40" fill={b} />{Array.from({ length: 6 }, (_, i) => <g key={i}><path d={`M${8 + i * 15} 125v-28q6-6 12 0v28z`} fill={i === 2 ? c : d} /><circle cx={14 + i * 15} cy={88 - (i % 2) * 3} r="5" fill={i === 2 ? c : '#b8986a'} /></g>)}<path d="M0 0h100v40q-50 15-100 0z" fill={d} opacity=".7" /><circle cx="50" cy="70" r="16" fill={c} opacity=".25" /></>;
    case 'interior': return <>{bg(a)}<rect x="8" y="10" width="34" height="50" fill={b} /><rect x="60" y="14" width="30" height="40" fill={c} opacity=".7" /><rect x="0" y="80" width="100" height="45" fill={b} opacity=".7" /><path d="M20 125v-34q8-8 16 0v34z" fill={d} /><circle cx="28" cy="84" r="6" fill={c} /><path d="M62 125v-30q7-7 14 0v30z" fill={d} /><circle cx="69" cy="88" r="5" fill={c} /><rect x="44" y="66" width="12" height="8" fill={c} /></>;
    case 'landscape': return <>{bg(a)}{Array.from({ length: 4 }, (_, i) => <ellipse key={i} cx={15 + i * 25} cy={25 + (i % 2) * 8} rx="16" ry="7" fill={b} opacity=".85" />)}<path d="M0 70q30-18 55-6t45-6v67H0z" fill={c} /><path d="M0 92q50-12 100 6v27H0z" fill={d} opacity=".6" /><path d="M58 60c8-16 22-16 30 0z" fill={c} opacity=".8" /><rect x="30" y="88" width="20" height="8" fill={d} /></>;
    case 'pond': return <>{bg(a)}{Array.from({ length: 14 }, (_, i) => <ellipse key={i} cx={r() * 100} cy={r() * 125} rx={6 + r() * 8} ry={2 + r() * 2} fill={b} opacity=".6" />)}{Array.from({ length: 10 }, (_, i) => <g key={i}><ellipse cx={8 + r() * 84} cy={10 + r() * 105} rx="7" ry="3" fill={d} /><circle cx={8 + r() * 84} cy={10 + r() * 105} r="2" fill={c} /></g>)}</>;
    case 'still': return <>{bg(d)}<rect x="0" y="88" width="100" height="37" fill={b} opacity=".6" /><path d="M38 90l-4-30h32l-4 30z" fill={b} />{Array.from({ length: 7 }, (_, i) => { const x = 22 + r() * 56, y = 18 + r() * 40; return <g key={i}><circle cx={x} cy={y} r="9" fill={a} />{Array.from({ length: 8 }, (_, j) => <ellipse key={j} cx={x + 9 * Math.cos(j * .8)} cy={y + 9 * Math.sin(j * .8)} rx="3.5" ry="2" fill={c} transform={`rotate(${j * 46} ${x + 9 * Math.cos(j * .8)} ${y + 9 * Math.sin(j * .8)})`} />)}<circle cx={x} cy={y} r="4" fill={d} opacity=".7" /></g>; })}</>;
    case 'fresco': return <>{bg(a)}<rect x="0" y="0" width="100" height="125" fill={b} opacity=".25" /><path d="M5 85q15-12 38-8l8 4" stroke="#c89a7a" strokeWidth="6" fill="none" /><path d="M95 60q-18 0-38 14l-6 6" stroke="#c89a7a" strokeWidth="6" fill="none" /><path d="M60 30c25-12 38 10 40 30-12-4-26 0-40-6z" fill={d} opacity=".7" /><circle cx="49" cy="80" r="1.6" fill="#7a4a3a" /><circle cx="52" cy="80" r="1.6" fill="#7a4a3a" /></>;
    case 'arches': return <>{bg(a)}{[0, 1, 2].map(i => <path key={i} d={`M${10 + i * 8} 125V${45 + i * 8}a${40 - i * 8} ${40 - i * 8} 0 0 1 ${80 - i * 16} 0V125`} fill="none" stroke={b} strokeWidth="4" />)}<rect x="0" y="100" width="100" height="25" fill={b} opacity=".6" />{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${6 + i * 8} 110v-12q3-3 6 0v12z`} fill={i % 3 === 0 ? d : i % 3 === 1 ? c : '#6a5a4a'} />)}</>;
    case 'dots': return <>{bg(d)}{Array.from({ length: 420 }, (_, i) => { const y = r() * 125; return <circle key={i} cx={r() * 100} cy={y} r="1.3" fill={y < 40 ? c : y < 75 ? (r() < .5 ? a : b) : (r() < .6 ? a : '#2a4a2a')} />; })}<path d="M55 125v-40q5-6 10 0v40z" fill="#1c1c1c" /><circle cx="60" cy="80" r="5" fill="#1c1c1c" /><path d="M45 72a15 8 0 0 1 30 0" fill="#1c1c1c" /></>;
    case 'fog': return <>{bg(a)}<path d="M0 60q25-10 50 0t50-6v71H0z" fill={b} opacity=".7" /><path d="M0 75q30-8 60 2t40-4" stroke={d} strokeWidth="12" fill="none" opacity=".25" /><path d="M30 125l10-40h20l10 40z" fill={d} /><path d="M44 125V70q6-8 12 0v55z" fill={d} /><circle cx="50" cy="62" r="5" fill={d} /></>;
    case 'abstract': return <>{bg(a)}<circle cx="30" cy="30" r="16" fill={d} /><circle cx="30" cy="30" r="9" fill={c} /><path d="M20 100L80 40M30 110L90 60" stroke={b} strokeWidth="2" />{Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${50 + i * 7} 75l10 -10`} stroke={i % 2 ? c : d} strokeWidth="3" />)}<rect x="60" y="85" width="22" height="22" fill={d} transform="rotate(15 71 96)" /><path d="M10 60l25 10-20 15z" fill={c} /><circle cx="78" cy="22" r="6" fill="none" stroke={d} strokeWidth="2" /></>;
    case 'grid': return <>{bg(a)}{[12, 34, 58, 82, 104].map((y, i) => <rect key={'h' + i} x="0" y={y} width="100" height="4" fill={b} />)}{[10, 30, 52, 76, 92].map((x, i) => <rect key={'v' + i} x={x} y="0" width="4" height="125" fill={b} />)}{Array.from({ length: 50 }, (_, i) => <rect key={i} x={r() * 96} y={[12, 34, 58, 82, 104][i % 5]} width="4" height="4" fill={i % 3 ? c : d} />)}<rect x="40" y="64" width="12" height="12" fill={d} /><rect x="14" y="88" width="10" height="10" fill={c} /></>;
    case 'garden': return <>{bg(b)}<path d="M0 40q50-15 100 0v85H0z" fill={a} />{Array.from({ length: 30 }, (_, i) => <circle key={i} cx={r() * 100} cy={45 + r() * 75} r={1.5 + r() * 3} fill={i % 3 === 0 ? c : i % 3 === 1 ? '#f0e0d0' : d} />)}{[20, 50, 80].map(x => <path key={x} d={`M${x - 5} 40l5-20 5 20z`} fill={c} />)}</>;
    case 'tower': return <>{bg(a)}<path d="M0 105q50-8 100 0v20H0z" fill={d} opacity=".5" />{[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={20 + i * 4} y={95 - i * 13} width={60 - i * 8} height="13" fill={i % 2 ? b : c} stroke={d} strokeWidth=".8" />)}{[0, 1, 2, 3, 4, 5].map(i => Array.from({ length: 4 }, (_, j) => <rect key={i + '-' + j} x={24 + i * 4 + j * (52 - i * 8) / 4} y={99 - i * 13} width="3" height="5" fill={d} />))}</>;
    case 'sketch': return <>{bg(a)}<path d="M38 120c-4-30 0-60 8-90 3-8 9-8 10 0l2 40 2-40c1-8 7-8 10 0 8 30 12 60 8 90z" fill={b} stroke={d} strokeWidth="1" />{Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${42 + i * 2} ${40 + (i % 3) * 20}l3 12`} stroke={c} strokeWidth=".8" />)}</>;
    case 'tapestry': return <>{bg(a)}<rect x="5" y="5" width="90" height="115" fill="none" stroke={b} strokeWidth="4" />{Array.from({ length: 40 }, (_, i) => <circle key={i} cx={10 + r() * 80} cy={10 + r() * 105} r="1.8" fill={i % 2 ? b : c} />)}<path d="M28 95q2-20 22-24 14-2 20 8l-3 18h-8l1-10-14 2-3 10z" fill={c} /><path d="M66 70l10-16" stroke={c} strokeWidth="2" /><circle cx="50" cy="55" r="9" fill="none" stroke={b} strokeWidth="2" /></>;
    case 'frieze': return <>{bg(a)}<rect x="0" y="0" width="100" height="14" fill={b} opacity=".4" /><rect x="0" y="111" width="100" height="14" fill={b} opacity=".4" />{Array.from({ length: 5 }, (_, i) => <g key={i}><path d={`M${4 + i * 20} 80q6-14 16-10l2 10z`} fill={i % 2 ? b : c} /><circle cx={14 + i * 20} cy="62" r="3" fill={c} /><path d={`M${12 + i * 20} 66v10`} stroke={b} strokeWidth="2" /></g>)}<path d="M0 90q50 8 100 0" stroke={b} strokeWidth="2" fill="none" /></>;
    default: return bg(a);
  }
}
// sculptures and relics: lit on a plinth in front of a dark wall
function objectArt(id: string, look: string[]): React.ReactNode {
  const [kind, a = '#ddd', b = '#888'] = look;
  const shade = '#00000040';
  let body: React.ReactNode;
  switch (kind) {
    case 'statue': body = <><circle cx="50" cy="24" r="7" fill={a} /><path d="M41 34h18l3 26-4 4 2 28h-6l-4-24-4 24h-6l2-28-4-4z" fill={a} /><path d="M50 34v58" stroke={shade} strokeWidth="2" /></>; break;
    case 'thinker': body = <><path d="M30 92q0-30 18-40l12-2q8 4 8 14l-6 10 8 18z" fill={a} /><circle cx="56" cy="40" r="7" fill={a} /><path d="M48 52l8 8" stroke="#00000060" strokeWidth="3" /></>; break;
    case 'winged': body = <><path d="M44 30h12l6 62H38z" fill={a} /><path d="M50 36q-30-12-36 18 16-8 36-6zM50 36q30-12 36 18-16-8-36-6z" fill={a} opacity=".9" /></>; break;
    case 'group': body = <><circle cx="40" cy="30" r="7" fill={a} /><circle cx="60" cy="34" r="6" fill={a} /><path d="M30 92q-2-40 10-54h22q10 20 8 54z" fill={a} /><path d="M38 60q12 8 26-2" stroke={shade} strokeWidth="2" fill="none" /></>; break;
    case 'spire': body = <path d="M50 10q8 40 4 80h-8q-4-40 4-80z" fill={a} />; break;
    case 'kneel': body = <><circle cx="50" cy="30" r="7" fill={a} /><path d="M40 38h20l4 28-4 6 8 20H34l6-20-4-6z" fill={a} /><rect x="44" y="21" width="12" height="4" fill="#00000050" /></>; break;
    case 'torch': body = <><path d="M42 30h16l6 62H36z" fill={a} /><circle cx="50" cy="24" r="7" fill={a} /><path d="M58 30l8-16" stroke={a} strokeWidth="4" /><circle cx="67" cy="11" r="4" fill="#e8c45a" /></>; break;
    case 'cross': body = <><path d="M12 30h76v8H12z" fill={a} /><circle cx="50" cy="22" r="7" fill={a} /><path d="M44 30h12l4 62H40z" fill={a} /></>; break;
    case 'mask': body = <><path d="M28 30q22-20 44 0v30q-6 26-22 30-16-4-22-30z" fill={a} />{[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M28 ${34 + i * 5}h44`} stroke={b} strokeWidth="1.6" opacity={i < 3 ? 1 : 0} />)}<rect x="40" y="52" width="6" height="3" fill={b} /><rect x="54" y="52" width="6" height="3" fill={b} /><path d="M47 84h6v8h-6z" fill={b} /></>; break;
    case 'stele': body = <><path d="M32 92V24q18-14 36 0v68z" fill={a} />{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M36 ${32 + i * 5}h28`} stroke="#ffffff30" strokeWidth="1" strokeDasharray="2 1.5" />)}</>; break;
    case 'bust': body = <><path d="M30 92q0-20 20-22 20 2 20 22z" fill={b} /><path d="M42 72l2-18h12l2 18z" fill={a} /><circle cx="50" cy="46" r="9" fill={a} /><path d="M40 42q10-22 22-6l-2-14q-10-6-20 4z" fill={b} /></>; break;
    case 'tiles': body = <>{Array.from({ length: 30 }, (_, i) => <rect key={i} x={20 + (i % 6) * 10} y={22 + ((i / 6) | 0) * 14} width="9" height="13" fill={a} stroke="#00000040" />)}<path d="M28 60h44l-6-8h-8l-4 4-6-6-6 6z" fill={b} /></>; break;
    case 'helmet': body = <><path d="M30 60q0-34 20-34t20 34v18H30z" fill={a} /><path d="M38 52h10v10H38zM52 52h10v10H52z" fill="#00000070" /><path d="M50 26v52" stroke="#d8b060" strokeWidth="2" /></>; break;
    case 'vase': body = <><path d="M40 20h20l-3 8q16 10 14 34-2 26-21 30-19-4-21-30-2-24 14-34z" fill={a} /><path d="M34 52q16 10 32 0M36 66h28" stroke={b} strokeWidth="3" fill="none" /></>; break;
    case 'cylinder': body = <><ellipse cx="50" cy="60" rx="26" ry="14" fill={a} />{Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${30 + i * 5} 52v16`} stroke="#00000030" />)}</>; break;
    case 'gears': body = <><circle cx="44" cy="56" r="20" fill={a} stroke="#00000050" strokeWidth="3" strokeDasharray="3 2" /><circle cx="62" cy="40" r="10" fill={a} stroke="#00000050" strokeWidth="2" strokeDasharray="2 2" /><circle cx="44" cy="56" r="6" fill="#00000030" /></>; break;
    case 'disc': body = <><circle cx="50" cy="56" r="34" fill={a} /><circle cx="50" cy="56" r="24" fill="none" stroke="#00000040" strokeWidth="3" /><circle cx="50" cy="56" r="9" fill="#00000030" />{Array.from({ length: 16 }, (_, i) => <path key={i} d={`M${50 + 26 * Math.cos(i * .39)} ${56 + 26 * Math.sin(i * .39)}L${50 + 33 * Math.cos(i * .39)} ${56 + 33 * Math.sin(i * .39)}`} stroke="#00000040" strokeWidth="2" />)}</>; break;
    case 'egg': body = <><ellipse cx="50" cy="52" rx="20" ry="27" fill={a} /><path d="M32 46q18 8 36 0M31 58q19 8 38 0" stroke={b} strokeWidth="2.4" fill="none" /><path d="M44 80h12l4 12H40z" fill={b} /></>; break;
    case 'stool': body = <><path d="M24 40q26 14 52 0v8q-26 12-52 0z" fill={a} /><path d="M36 52h28l6 40H30z" fill={a} opacity=".9" /><path d="M42 58h16v30H42z" fill="#00000030" /></>; break;
    case 'bell': body = <><path d="M30 82q4-50 20-54 16 4 20 54z" fill={a} /><path d="M26 82h48v6H26z" fill={a} /><path d="M50 28v-8" stroke={a} strokeWidth="5" /><path d="M48 40l2 40" stroke="#00000060" strokeWidth="1.4" /></>; break;
    default: body = <circle cx="50" cy="50" r="20" fill={a} />;
  }
  return <>
    <rect x="0" y="0" width="100" height="125" fill="#17161a" />
    <path d="M50 0L5 125h90z" fill="url(#spot)" opacity=".55" />
    <g>{body}</g>
    <path d="M28 92h44l4 33H24z" fill="#3a3632" /><path d="M24 92h52v4H24z" fill="#5a544c" />
    <rect x="38" y="104" width="24" height="7" fill="#c9a24a" rx="1" />
  </>;
}
export function ArtPic({ c, className, frame = true }: { c: { id: string; type: string; look: string[] }; className?: string; frame?: boolean }) {
  const isCanvas = c.type === 'painting' || c.type === 'tapestry';
  const uid = 'a' + c.id;
  return (
    <svg viewBox={frame ? '-9 -9 118 143' : '0 0 100 125'} className={className} role="img" aria-label="artwork">
      <defs>
        <radialGradient id="spot" cx="50%" cy="0%" r="100%"><stop offset="0" stopColor="#fff4d0" /><stop offset="1" stopColor="#fff4d0" stopOpacity="0" /></radialGradient>
        <linearGradient id={uid + 'f'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0d27a" /><stop offset=".5" stopColor="#a87a2a" /><stop offset="1" stopColor="#e2b85a" /></linearGradient>
        <clipPath id={uid + 'c'}><rect x="0" y="0" width="100" height="125" /></clipPath>
      </defs>
      {frame && <><rect x="-9" y="-9" width="118" height="143" rx="2" fill={`url(#${uid}f)`} /><rect x="-4" y="-4" width="108" height="133" fill="none" stroke="#5a3a10" strokeWidth="1.5" opacity=".6" /></>}
      <g clipPath={`url(#${uid}c)`}>{isCanvas ? canvasArt(c.id, c.look) : objectArt(c.id, c.look)}</g>
      {isCanvas && <rect x="0" y="0" width="100" height="125" fill="url(#spot)" opacity=".12" />}
    </svg>
  );
}
