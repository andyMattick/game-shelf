/* The world map: a showpiece screen.
 * Art direction: the hand-tinted travel map in a 1930s explorer's atlas, laid on the detective's desk. Engraved
 * sea with ripple lines along every coast, parchment land with inked coastlines, faded blue rivers, dashed borders,
 * a graticule, italic sea names, a compass rose, wax-seal pins for the flights and a brass star for "you are here".
 * What would make it cheap: flat green blobs, neon glow, default fonts, labels on top of each other.
 * Coastlines: Natural Earth 1:50m (public domain). The map frames the part of the world in play and glides to each
 * new frame; words and pins stay the same size on screen at any zoom. */
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { GEO } from '../data/geo';
import { PLACE_LABELS } from '../data/labels';
import { TC } from '../ui/engine';
import type { State } from '../ui/engine';
import { Globe, ZoomIn } from '../ui/icons';

const W = 1000, H = 500;
const xy = (lng: number, lat: number) => ({ x: ((lng + 180) / 360) * W, y: ((90 - lat) / 180) * H });
const cxy = (id: string) => { const c = TC.cityById(id); return xy(c.lng, c.lat); };
type Box = { x: number; y: number; w: number; h: number };
export const RIVAL_COLORS = ['#3f8fbf', '#c4402f', '#3f9e70', '#9b59b6'];

/** the frame around some cities: padded, at least ~35 degrees wide, the shape of the box on screen */
function frameFor(ids: string[], aspect: number, world: boolean, pxW = 400): Box {
  if (world || !ids.length) {
    const h = W / aspect;
    return h <= 430 ? { x: 0, y: 250 - h / 2 - 15, w: W, h } : { x: 500 - (430 * aspect) / 2, y: 20, w: 430 * aspect, h: 430 };
  }
  const ps = ids.map(cxy);
  let x0 = Math.min(...ps.map(p => p.x)), x1 = Math.max(...ps.map(p => p.x)), y0 = Math.min(...ps.map(p => p.y)), y1 = Math.max(...ps.map(p => p.y));
  const padX = Math.max(26, (x1 - x0) * 0.22), padY = Math.max(22, (y1 - y0) * 0.28);
  x0 -= padX; x1 += padX; y0 -= padY * 1.25; y1 += padY;
  let w = Math.max(x1 - x0, (y1 - y0) * aspect, 95);
  // room for the name tags at the edges (about 75 screen pixels each side)
  w = w * (1 + 150 / Math.max(240, pxW));
  let h = w / aspect;
  if (h > 470) { h = 470; w = h * aspect; }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return { x: cx - w / 2, y: Math.min(Math.max(-10, cy - h / 2), H + 10 - h), w, h };
}

/* the sheet itself: drawn once (memo), only the viewBox moves */
const Sheet = memo(function Sheet() {
  const grid: React.ReactNode[] = [];
  for (let lng = -180; lng <= 180; lng += 15) { const x = xy(lng, 0).x; grid.push(<line key={'g' + lng} x1={x} y1={0} x2={x} y2={H} />); }
  for (let lat = -75; lat <= 75; lat += 15) { const y = xy(0, lat).y; grid.push(<line key={'t' + lat} x1={-200} y1={y} x2={W + 200} y2={y} />); }
  return (
    <g>
      <rect x={-400} y={-200} width={W + 800} height={H + 400} fill="url(#tcSea)" />
      <rect x={-400} y={-200} width={W + 800} height={H + 400} fill="url(#tcWaves)" opacity={0.55} />
      <g stroke="#6d8f96" strokeOpacity={0.35} strokeWidth={0.8} vectorEffect="non-scaling-stroke" style={{ vectorEffect: 'non-scaling-stroke' }}>{grid}</g>
      {/* the tropics and the equator */}
      {[23.44, 0, -23.44].map(l => <line key={l} x1={-200} x2={W + 200} y1={xy(0, l).y} y2={xy(0, l).y} stroke="#8b6b3e" strokeOpacity={l ? 0.35 : 0.5} strokeWidth={1.2} strokeDasharray="6 5" style={{ vectorEffect: 'non-scaling-stroke' }} />)}
      {/* ripple lines along every coast, then the land */}
      <path d={GEO.land} fill="none" stroke="#7fa6ac" strokeOpacity={0.55} strokeWidth={9} strokeLinejoin="round" style={{ vectorEffect: 'non-scaling-stroke' }} />
      <path d={GEO.land} fill="none" stroke="#e9efe6" strokeOpacity={0.7} strokeWidth={4.5} strokeLinejoin="round" style={{ vectorEffect: 'non-scaling-stroke' }} />
      <path d={GEO.land} fill="url(#tcLand)" stroke="#5b4428" strokeWidth={1.1} strokeLinejoin="round" style={{ vectorEffect: 'non-scaling-stroke' }} />
      <path d={GEO.borders} fill="none" stroke="#8b6b3e" strokeOpacity={0.55} strokeWidth={0.9} strokeDasharray="3 3" style={{ vectorEffect: 'non-scaling-stroke' }} />
      <path d={GEO.riversMinor} fill="none" stroke="#4f86a8" strokeOpacity={0.55} strokeWidth={0.8} style={{ vectorEffect: 'non-scaling-stroke' }} />
      <path d={GEO.riversMajor} fill="none" stroke="#3f7aa0" strokeOpacity={0.75} strokeWidth={1.3} style={{ vectorEffect: 'non-scaling-stroke' }} />
      <path d={GEO.lakes} fill="#b9d3d0" stroke="#5b4428" strokeOpacity={0.6} strokeWidth={0.8} style={{ vectorEffect: 'non-scaling-stroke' }} />
    </g>
  );
});

export interface WorldMapProps {
  st: State;
  me: number;
  /** a bot's chosen route, shown before it moves */
  highlight?: { from: string; to: string; color?: string } | null;
  /** a plane on its way (t: 0..1) */
  flight?: { p: number; from: string; to: string; t: number; color?: string; ok?: boolean } | null;
  onPick?: (cityId: string) => void;
  className?: string;
  /** no compass rose and no World button (the cover) */
  plain?: boolean;
}

export const WorldMap: React.FC<WorldMapProps> = ({ st, me, highlight, flight, onPick, className = '', plain = false }) => {
  const p = st.players[me];
  const leg = st.legs[p.at];
  const final = TC.isFinal(st, p);
  const options = final ? [] : leg.options;
  const [world, setWorld] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 390, h: 260 });
  useEffect(() => {
    const el = boxRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: Math.max(200, el.clientWidth), h: Math.max(150, el.clientHeight) }));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const aspect = size.w / size.h;
  const reachedIds = [st.legs[0].city, ...p.flights.filter(f => f.ok).map(f => f.to)];
  const focus = useMemo(() => {
    // where you are and where you can fly; at the hideout, the whole trail you followed
    const ids = final ? reachedIds.slice() : [p.city, ...options];
    if (highlight) ids.push(highlight.from, highlight.to);
    if (flight) ids.push(flight.from, flight.to);
    return ids;
  }, [p.city, options.join(), highlight?.to, flight?.to, final]);
  const target = useMemo(() => frameFor(focus, aspect, world, size.w), [focus.join(), aspect, world, size.w]);
  // glide to the new frame
  const [view, setView] = useState<Box>(target);
  const viewRef = useRef(view); viewRef.current = view;
  useEffect(() => {
    const from = viewRef.current, start = performance.now(); let raf = 0;
    if (Math.abs(from.x - target.x) + Math.abs(from.w - target.w) + Math.abs(from.y - target.y) < 0.5) { setView(target); return; }
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 750), e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      setView({ x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, w: from.w + (target.w - from.w) * e, h: from.h + (target.h - from.h) * e });
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  const k = view.w / size.w; // map units per screen pixel
  const cur = cxy(p.city);
  const arc = (a: { x: number; y: number }, b: { x: number; y: number }, bend = 0.22) => {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, d = Math.hypot(b.x - a.x, b.y - a.y);
    return { d: `M ${a.x} ${a.y} Q ${mx} ${my - Math.max(d * bend, 10 * k)} ${b.x} ${b.y}`, c: { x: mx, y: my - Math.max(d * bend, 10 * k) } };
  };
  const onArc = (a: { x: number; y: number }, b: { x: number; y: number }, t: number) => {
    const { c } = arc(a, b), u = 1 - t;
    const x = u * u * a.x + 2 * u * t * c.x + t * t * b.x, y = u * u * a.y + 2 * u * t * c.y + t * t * b.y;
    const dx = 2 * u * (c.x - a.x) + 2 * t * (b.x - c.x), dy = 2 * u * (c.y - a.y) + 2 * t * (b.y - c.y);
    return { x, y, ang: (Math.atan2(dy, dx) * 180) / Math.PI };
  };

  /* name tags: each goes above, below, right or left of its pin, wherever it covers no other tag or pin */
  type R = { x: number; y: number; w: number; h: number };
  const hit = (a: R, b: R) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const pinRects: R[] = [cur, ...options.map(cxy)].map(q => ({ x: q.x - 11 * k, y: q.y - 11 * k, w: 22 * k, h: 22 * k }));
  // the compass rose (top right) and the World button (bottom right) sit over the map: keep names out from under them
  const cw = (size.w >= 640 ? 72 : 56) * k, bw = 104 * k, bh = 52 * k;
  const placed: R[] = plain ? [] : [{ x: view.x + view.w - cw, y: view.y, w: cw, h: cw }, { x: view.x + view.w - bw, y: view.y + view.h - bh, w: bw, h: bh }];
  const tag = (q: { x: number; y: number }, text: string, size: number, gap: number) => {
    const fs = size * k, w = text.length * fs * 0.56 + 16 * k, h = fs * 1.55;
    const tries = [[q.x, q.y - gap], [q.x, q.y + gap + h * 0.72], [q.x + w / 2 + 14 * k, q.y + fs * 0.35], [q.x - w / 2 - 14 * k, q.y + fs * 0.35],
      [q.x + w / 2 + 10 * k, q.y - gap], [q.x - w / 2 - 10 * k, q.y - gap], [q.x + w / 2 + 10 * k, q.y + gap + h * 0.72], [q.x - w / 2 - 10 * k, q.y + gap + h * 0.72],
      [q.x, q.y - gap - h * 1.05], [q.x, q.y + gap + h * 1.8], [q.x + w * 0.6 + 16 * k, q.y - gap - h], [q.x - w * 0.6 - 16 * k, q.y + gap + h * 1.6]];
    const rect = ([tx, ty]: number[]) => ({ x: tx - w / 2, y: ty - fs * 1.08, w, h });
    const inside = (r: R) => r.x > view.x + 2 * k && r.x + r.w < view.x + view.w - 2 * k && r.y > view.y + 2 * k && r.y + r.h < view.y + view.h - 2 * k;
    // the first place that is clear and inside the frame; if none is, the place that covers the least
    const area = (a: R, b: R) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const cost = (t: number[]) => { const r = rect(t); return [...placed, ...pinRects].reduce((n, o) => n + area(o, r), 0) + (inside(r) ? 0 : r.w * r.h * 0.6); };
    const ok = tries.find(t => { const r = rect(t); return inside(r) && !placed.some(o => hit(o, r)) && !pinRects.some(o => hit(o, r)); })
      || tries.slice().sort((a, b) => cost(a) - cost(b))[0];
    placed.push(rect(ok));
    return { x: ok[0], y: ok[1], w, fs };
  };
  const here = tag(cur, `★ ${TC.cityById(p.city).name}`, 16, 17 * k);
  const tags = Object.fromEntries(options.map(id => [id, tag(cxy(id), `${TC.cityById(id).name}`, 15, 15 * k)]));
  const Label = ({ t, text, fg, bg, stroke }: { t: { x: number; y: number; w: number; fs: number }; text: string; fg: string; bg: string; stroke: string }) => (
    <g className="pointer-events-none select-none">
      <rect x={t.x - t.w / 2} y={t.y - t.fs * 1.08} width={t.w} height={t.fs * 1.55} rx={t.fs * 0.35} fill={bg} stroke={stroke} strokeWidth={1.2 * k} />
      <text x={t.x} y={t.y} textAnchor="middle" fill={fg} fontSize={t.fs} fontFamily="Outfit, system-ui, sans-serif" fontWeight={700}>{text}</text>
    </g>
  );

  // my trail: the cities reached, in order
  const reached = [st.legs[0].city, ...p.flights.filter(f => f.ok).map(f => f.to)];
  const inView = (q: { x: number; y: number }, m = 30) => q.x > view.x - m * k && q.x < view.x + view.w + m * k && q.y > view.y - m * k && q.y < view.y + view.h + m * k;

  return (
    <div ref={boxRef} className={`relative overflow-hidden select-none ${className}`} style={{ background: '#c9dcd6' }}>
      <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" className="block w-full h-full" role="img"
        aria-label={`Map around ${TC.cityById(p.city).name}${options.length ? '. Flights: ' + options.map(o => TC.cityById(o).name).join(', ') : ''}`}>
        <defs>
          <radialGradient id="tcSea" cx="50%" cy="45%" r="75%">
            <stop offset="0%" stopColor="#d5e4dc" />
            <stop offset="100%" stopColor="#a9c4c0" />
          </radialGradient>
          <pattern id="tcWaves" width={8 * k} height={5 * k} patternUnits="userSpaceOnUse">
            <path d={`M0 ${2.5 * k} q ${2 * k} ${-1.4 * k} ${4 * k} 0 t ${4 * k} 0`} fill="none" stroke="#6f9aa0" strokeWidth={0.6 * k} strokeOpacity={0.55} />
          </pattern>
          <linearGradient id="tcLand" x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0%" stopColor="#f3e7c9" />
            <stop offset="55%" stopColor="#ead9b0" />
            <stop offset="100%" stopColor="#dcc495" />
          </linearGradient>
          <radialGradient id="tcVignette" cx="50%" cy="50%" r="72%">
            <stop offset="65%" stopColor="#3b2a14" stopOpacity="0" />
            <stop offset="100%" stopColor="#3b2a14" stopOpacity="0.28" />
          </radialGradient>
        </defs>
        <Sheet />

        {/* sea and land names */}
        {PLACE_LABELS.map((l, i) => {
          const q = xy(l.lng, l.lat); if (!inView(q, 0)) return null;
          const caps = l.text === l.text.toUpperCase();
          if (!caps && k > 0.55) return null; // small seas only when zoomed in
          const fs = (l.kind === 'land' ? 15 : caps ? 13.5 : 12.5) * k, tw = l.text.length * fs * (l.kind === 'land' ? 0.78 : 0.56);
          const r = { x: q.x - tw / 2, y: q.y - fs, w: tw, h: fs * 1.25 };
          if (placed.some(o => hit(o, r)) || pinRects.some(o => hit(o, r))) return null;
          return <text key={'pl' + i} x={q.x} y={q.y} textAnchor="middle" fontSize={fs} fontFamily="'DM Serif Display', Georgia, serif"
            fontStyle={l.kind === 'sea' ? 'italic' : 'normal'} letterSpacing={l.kind === 'land' ? 4 * k : 0.6 * k}
            fill={l.kind === 'sea' ? '#3d6b78' : '#7a5a32'} fillOpacity={l.kind === 'sea' ? 0.85 : 0.6} className="pointer-events-none">{l.text}</text>;
        })}

        {/* every destination on the board, as a small inked dot */}
        {TC.CITIES.map(c => { const q = xy(c.lng, c.lat); return inView(q) ? <circle key={c.id} cx={q.x} cy={q.y} r={2.6 * k} fill="#5b4428" fillOpacity={0.55} /> : null; })}

        {/* the trail so far: an inked dashed line with a dot at every stop */}
        {reached.slice(1).map((id, i) => (
          <path key={'tr' + i} d={arc(cxy(reached[i]), cxy(id), 0.18).d} fill="none" stroke="#1f5a3f" strokeWidth={2.6 * k} strokeDasharray={`${7 * k} ${5 * k}`} strokeLinecap="round" />
        ))}
        {reached.filter(id => id !== p.city).map(id => { const q = cxy(id); return <circle key={'v' + id} cx={q.x} cy={q.y} r={5 * k} fill="#3f9e70" stroke="#0f2a1e" strokeWidth={1.6 * k} />; })}

        {/* wrong cities already tried: crossed out */}
        {p.dead.filter(id => options.includes(id)).map(id => { const q = cxy(id), s = 6 * k; return (
          <g key={'x' + id} stroke="#a2321f" strokeWidth={2.4 * k} strokeLinecap="round"><line x1={q.x - s} y1={q.y - s} x2={q.x + s} y2={q.y + s} /><line x1={q.x + s} y1={q.y - s} x2={q.x - s} y2={q.y + s} /></g>); })}

        {/* where you can fly: routes, then red wax pins with names */}
        {options.filter(id => !p.dead.includes(id)).map(id => (
          <path key={'fl' + id} d={arc(cur, cxy(id)).d} fill="none" stroke="#a2321f" strokeOpacity={0.55} strokeWidth={2 * k} strokeDasharray={`${2 * k} ${5 * k}`} strokeLinecap="round" />
        ))}
        {highlight && (
          <path d={arc(cxy(highlight.from), cxy(highlight.to)).d} fill="none" stroke={highlight.color || '#c4402f'} strokeWidth={3.4 * k} strokeDasharray={`${9 * k} ${6 * k}`} strokeLinecap="round" className="dash-move" />
        )}
        {options.map(id => {
          const q = cxy(id), dead = p.dead.includes(id), t = tags[id];
          return (
            <g key={'o' + id} data-city={id} className={onPick && !dead ? 'cursor-pointer' : ''} onClick={() => !dead && onPick && onPick(id)}>
              <circle cx={q.x} cy={q.y} r={22 * k} fill="transparent" />
              {!dead && <circle cx={q.x} cy={q.y} r={9 * k} fill="#c4402f" opacity={0.35} className="ring-pulse" />}
              <circle cx={q.x} cy={q.y} r={7.5 * k} fill={dead ? '#9a8a74' : '#c4402f'} stroke="#3f150f" strokeWidth={1.6 * k} />
              <circle cx={q.x - 2 * k} cy={q.y - 2 * k} r={2.2 * k} fill="#fff" fillOpacity={dead ? 0.3 : 0.6} />
              <Label t={t} text={TC.cityById(id).name} fg={dead ? '#6b5133' : '#3f150f'} bg={dead ? 'rgba(234,217,181,.85)' : 'rgba(251,246,234,.95)'} stroke={dead ? '#a8875a' : '#a2321f'} />
            </g>
          );
        })}

        {/* rival detectives (race mode): coloured pawns */}
        {st.players.map((r, i) => {
          if (i === me || (flight && i === flight.p)) return null;
          const q = cxy(r.city), off = (i - (st.players.length - 1) / 2) * 13 * k, col = RIVAL_COLORS[i % 4];
          return (
            <g key={'r' + i} transform={`translate(${q.x + off + 13 * k}, ${q.y + 14 * k})`} className="pointer-events-none">
              <path d={`M0 ${-11 * k} a ${5 * k} ${5 * k} 0 1 1 0.01 0 M ${-7 * k} ${7 * k} q 0 ${-9 * k} ${7 * k} ${-9 * k} q ${7 * k} 0 ${7 * k} ${9 * k} z`} fill={col} stroke="#0c1524" strokeWidth={1.4 * k} />
              <text y={5 * k} textAnchor="middle" fontSize={7.5 * k} fontWeight={800} fill="#fff" fontFamily="Outfit, sans-serif">{r.name.slice(0, 1).toUpperCase()}</text>
            </g>
          );
        })}

        {/* you are here: a brass compass star */}
        <g className="pointer-events-none">
          <circle cx={cur.x} cy={cur.y} r={13 * k} fill="#d4a237" opacity={0.35} className="ring-pulse" />
          <path transform={`translate(${cur.x} ${cur.y}) scale(${k})`} d="M0-13 3.2-3.2 13 0 3.2 3.2 0 13-3.2 3.2-13 0-3.2-3.2Z" fill="#ecc155" stroke="#5d4410" strokeWidth={1.4} />
          <circle cx={cur.x} cy={cur.y} r={3 * k} fill="#5d4410" />
          <Label t={here} text={`★ ${TC.cityById(p.city).name}`} fg="#fbf6ea" bg="rgba(17,29,49,.92)" stroke="#d4a237" />
        </g>

        {/* a plane on its way */}
        {flight && (() => {
          const a = cxy(flight.from), b = cxy(flight.to), t = Math.min(1, Math.max(0, flight.t));
          // a wrong city: there and back
          const q = flight.ok === false ? (t < 0.5 ? onArc(a, b, t * 2) : { ...onArc(a, b, 2 - t * 2), ang: onArc(a, b, 2 - t * 2).ang + 180 }) : onArc(a, b, t);
          return (
            <g>
              <path d={arc(a, b).d} fill="none" stroke={flight.color || '#5d4410'} strokeWidth={2.6 * k} strokeDasharray={`${8 * k} ${5 * k}`} strokeOpacity={0.8} />
              <g transform={`translate(${q.x} ${q.y}) rotate(${q.ang}) scale(${k})`}>
                <path d="M14 0 L4 -2 L-4 -12 L-7 -12 L-2 -2 L-9 -2 L-12 -6 L-14 -6 L-12 0 L-14 6 L-12 6 L-9 2 L-2 2 L-7 12 L-4 12 L4 2 Z" fill={flight.color || '#111d31'} stroke="#fbf6ea" strokeWidth={1.4} />
              </g>
            </g>
          );
        })()}
        <rect x={view.x - 5} y={view.y - 5} width={view.w + 10} height={view.h + 10} fill="url(#tcVignette)" className="pointer-events-none" />
      </svg>

      {/* compass rose */}
      {!plain && <svg viewBox="-50 -50 100 100" className="absolute top-2 right-2 w-12 h-12 sm:w-16 sm:h-16 pointer-events-none opacity-90" aria-hidden="true">
        <circle r="34" fill="rgba(251,246,234,.75)" stroke="#5b4428" strokeWidth="1.5" />
        <circle r="29" fill="none" stroke="#5b4428" strokeWidth="0.8" strokeDasharray="2 3" />
        <path d="M0-44 6-6 0 0-6-6Z" fill="#a2321f" /><path d="M0-44 6-6 0 0Z" fill="#c4402f" />
        <path d="M0 44 6 6 0 0-6 6Z" fill="#5b4428" /><path d="M44 0 6 6 0 0 6-6Z" fill="#5b4428" /><path d="M-44 0-6 6 0 0-6-6Z" fill="#5b4428" />
        <circle r="3.5" fill="#d4a237" stroke="#5b4428" />
        <text y="-35" textAnchor="middle" fontSize="11" fontFamily="'DM Serif Display', serif" fill="#3f150f" dy="-3">N</text>
      </svg>}
      {/* frame: a double inked rule like a printed map */}
      <div className="absolute inset-0 pointer-events-none" style={{ boxShadow: 'inset 0 0 0 2px #5b4428, inset 0 0 0 5px rgba(244,234,211,.85), inset 0 0 0 6px #5b4428' }} />
      {!plain && <button type="button" onClick={() => setWorld(w => !w)}
        className="btn btn-paper absolute bottom-2 right-2 text-sm px-3 shadow-md" aria-pressed={world}>
        {world ? <><ZoomIn className="w-4 h-4" /> Zoom in</> : <><Globe className="w-4 h-4" /> World</>}
      </button>}
    </div>
  );
};
