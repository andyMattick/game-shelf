// The museum board in real 3D (CSS 3D transforms): walls stand up, pieces stand upright facing you, and you can
// rotate, tilt and zoom (drag, pinch, wheel or the camera buttons). The browser hit-tests taps through the 3D
// transform, so a tap lands on the right square from every angle.
import React, { useEffect, useRef, useState } from 'react';
import { ArtPic } from './artpics';
import { ICam, IBolt, IRotL, IRotR, IPlus, IMinus, ITilt, ITarget } from './icons';

const T = 50, H = 24; // square size and wall height in board pixels (the board is 600 x 600, scaled to fit)
declare const FJ: any;

export type Cam = { rot: number; tilt: number; zoom: number };
export const HOME: Cam = { rot: 0, tilt: 40, zoom: 1 };

export type BoardProps = {
  st: any; side: 'thief' | 'det' | null; thiefAt: number | null; dets: number[];
  moves: Set<number>; danger: Map<number, number>; cloud: Set<number> | null; path: number[]; pathColor?: string;
  flash: { i: number; kind: string } | null; camView: Set<number> | null; activeDet: number | null; enterMode: boolean;
  onTap: (i: number) => void; onHover?: (i: number | null) => void; onArt: (k: number) => void; cam: Cam; setCam: (c: Cam) => void; hint?: number | null;
};

const floorColor = (room: string, x: number, y: number) => {
  if (room === 'hall') return (x + y) % 2 ? '#d9d4c7' : '#c9c3b4';
  if (room === 'outside') return '#2a2724';
  return '';
};

export function Board(p: BoardProps) {
  const D = FJ.D, st = p.st, wrap = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(0.6);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(), rail = innerHeight <= 460 ? 48 : 0; setFit(Math.max(0.2, Math.min((r.width - rail) / 630, r.height / 545))); });
    ro.observe(el); return () => ro.disconnect();
  }, []);
  // dragging rotates and tilts; two fingers or the wheel zoom; a short tap is a tap
  const drag = useRef<{ x: number; y: number; cam: Cam; moved: boolean; pts: Map<number, [number, number]>; d0: number } | null>(null);
  const suppress = useRef(false);
  const onDown = (e: React.PointerEvent) => {
    const d = drag.current || { x: e.clientX, y: e.clientY, cam: p.cam, moved: false, pts: new Map(), d0: 0 };
    d.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (d.pts.size === 2) { const [a, b] = [...d.pts.values()]; d.d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); d.cam = p.cam; }
    drag.current = d; suppress.current = false;
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || !d.pts.has(e.pointerId)) return;
    d.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (d.pts.size >= 2) { const [a, b] = [...d.pts.values()]; const dd = Math.hypot(a[0] - b[0], a[1] - b[1]); p.setCam({ ...d.cam, zoom: clampZ(d.cam.zoom * dd / Math.max(20, d.d0)) }); d.moved = true; suppress.current = true; return; }
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 10) return;
    d.moved = true; suppress.current = true;
    p.setCam({ ...d.cam, rot: d.cam.rot - dx * 0.35, tilt: Math.max(0, Math.min(62, d.cam.tilt + dy * 0.25)) });
  };
  const onUp = (e: React.PointerEvent) => { const d = drag.current; if (!d) return; d.pts.delete(e.pointerId); if (!d.pts.size) { drag.current = null; setTimeout(() => { suppress.current = false; }, 0); } };
  const clampZ = (z: number) => Math.max(0.7, Math.min(2.6, z));
  const tap = (i: number) => { if (suppress.current) return; p.onTap(i); };

  const tiles: React.ReactNode[] = [], walls: React.ReactNode[] = [], props: React.ReactNode[] = [];
  const N = 12;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, room = FJ.ROOM[i], isExit = FJ.EXIT_AT[i] !== undefined, perim = room === 'outside';
    const R = D.ROOMS[room];
    const bg = R ? R.floor : floorColor(room, x, y);
    const cls = ['sq'];
    if (p.moves.has(i)) cls.push('sq-move');
    if (p.path.includes(i)) cls.push('sq-path');
    if (p.camView && p.camView.has(i)) cls.push('sq-cam');
    const dz = p.danger.get(i), inCloud = p.cloud && p.cloud.has(i);
    tiles.push(
      <div key={i} className={cls.join(' ')} data-i={i} style={{ left: x * T, top: y * T, background: perim && !isExit ? '#1c1a1d' : bg }} onClick={() => tap(i)} onMouseEnter={() => p.onHover && !drag.current && p.onHover(i)}>
        {R && room !== 'power' && <div className="carpet" style={{ borderColor: R.hex + '55' }} />}
        {room === 'power' && <div className="hazard" />}
        {inCloud && <div className="cloud" />}
        {dz ? <div className="danger" style={{ opacity: dz * dz * 0.55 }} /> : null}
        {p.hint === i && <div className="hint-ring" />}
        {p.moves.has(i) && <div className="dot" />}
      </div>
    );
    // walls on the east and south edge of each square, and the outer ring
    const edge = (j: number, vertical: boolean) => {
      const a = FJ.ROOM[i], b = FJ.ROOM[j];
      if (FJ.open(i, j)) return;
      if (a === 'outside' && b === 'outside') return;
      const outer = a === 'outside' || b === 'outside';
      const key = i + '-' + j, k = outer ? 'wall outer' : 'wall';
      if (vertical) walls.push(<div key={key} className={k + ' wv'} style={{ left: (x + 1) * T, top: y * T, width: H * (outer ? 1.4 : 1), height: T }} />);
      else walls.push(<div key={key} className={k + ' wh'} style={{ left: x * T, top: (y + 1) * T, width: T, height: H * (outer ? 1.4 : 1) }} />);
    };
    if (x < N - 1) edge(i, i + 1, true);
    if (y < N - 1) edge(i, i + N, false);
  }
  // doors, windows and the eight ways out
  D.EXITS.forEach((e: any, k: number) => {
    const ex = st.exits[k], i = e.y * N + e.x;
    const known = p.side === 'thief' && st.secret ? st.secret.known[k] : null;
    const state = ex.sealed ? 'sealed' : known === true ? 'locked' : known === false ? 'open' : 'unknown';
    tiles.push(<div key={'x' + k} data-i={i} className={`exit ${e.win ? 'win' : 'door'} ex-${state} ${p.enterMode ? 'ex-pick' : ''}`} style={{ left: e.x * T, top: e.y * T }} onClick={() => tap(i)}>
      <span>{ex.sealed ? '🔒' : known === true ? '🔒' : known === false ? '✓' : p.enterMode ? '◆' : '?'}</span></div>);
  });
  D.DOORS.forEach((d: any, k: number) => {
    const [ax, ay] = d.a, [bx, by] = d.b;
    const vertical = ay === by;
    const cx = (Math.max(ax, bx)) * T, cy = (Math.max(ay, by)) * T;
    tiles.push(<div key={'d' + k} className="arch" style={vertical ? { left: cx - 4, top: ay * T + 4, width: 8, height: T - 8 } : { left: ax * T + 4, top: cy - 4, width: T - 8, height: 8 }} />);
  });
  // prints, smoke, last seen
  st.prints.forEach((pr: any, k: number) => props.push(<Flat key={'p' + k} i={pr.i}><div className="print" title={`Footprint, round ${pr.r}`}>👣<b>{pr.r}</b></div></Flat>));
  if (st.th.seen && p.side === 'det') props.push(<Flat key="seen" i={st.th.seen.i}><div className="seen">seen<br />round {st.th.seen.r}</div></Flat>);
  // standing things: art, cameras, the fuse box, detectives, the thief, smoke
  st.art.forEach((a: any, k: number) => {
    const c = D.CATALOG[a.c];
    props.push(<Bb key={'a' + k} i={a.i} cam={p.cam}><button className={`artpiece st-${a.st}`} onClick={() => p.onArt(k)} aria-label={c.title}>
      {a.st === 'gone' ? <div className="empty-frame" /> : <ArtPic c={c} className="w-full h-full" />}
      {a.st === 'cut' && <div className="cut-tag">{a.hid ? 'cutting' : 'alarm!'}</div>}
    </button></Bb>);
  });
  st.cams.forEach((c: any, n: number) => {
    const mine = p.side === 'thief' && st.secret && st.secret.cut.includes(n);
    const dead = c.known === 'cut' || mine;
    props.push(<Bb key={'c' + n} i={c.i} cam={p.cam} small><div className={`camera ${dead ? 'dead' : st.power ? 'off' : ''}`}><ICam className="w-4 h-4" /><b>{n + 1}</b></div></Bb>);
  });
  props.push(<Bb key="fuse" i={FJ.POWER_I} cam={p.cam} small><div className={`fuse ${st.power ? 'off' : ''}`}><IBolt className="w-4 h-4" /></div></Bb>);
  p.dets.forEach((i, k) => {
    const d = st.dets[k], info = D.DETECTIVES[k];
    props.push(<Bb key={'det' + k} i={i} cam={p.cam} anim><div className={`pawn det ${p.activeDet === k ? 'active' : ''} ${d.sleep ? 'asleep' : ''}`} style={{ ['--c' as any]: info.color }}>
      <div className="head">{info.short[0]}</div><div className="body" />{d.sleep ? <div className="zzz">z z</div> : null}</div></Bb>);
  });
  if (p.thiefAt !== null) props.push(<Bb key="thief" i={p.thiefAt} cam={p.cam} anim><div className="pawn thief"><div className="head" /><div className="body" /></div></Bb>);
  st.smoke.forEach((s: any, k: number) => props.push(<Bb key={'s' + k} i={s.i} cam={p.cam}><div className="smoke-puff" /></Bb>));
  if (p.flash) props.push(<Flat key={'f' + p.flash.i + p.flash.kind} i={p.flash.i}><div className={`flash flash-${p.flash.kind}`} /></Flat>);

  const z = fit * p.cam.zoom;
  return (
    <div className="stage" ref={wrap} onMouseLeave={() => p.onHover && p.onHover(null)} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      onWheel={e => p.setCam({ ...p.cam, zoom: clampZ(p.cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9)) })}>
      <div className="board" style={{ transform: `translate(-50%,-50%) scale(${z}) rotateX(${p.cam.tilt}deg) rotateZ(${p.cam.rot}deg)`, ['--rz' as any]: `${-p.cam.rot}deg`, ['--rx' as any]: `${-p.cam.tilt}deg` }}>
        <div className="base" />
        {tiles}{walls}{props}
        <div className="compass" style={{ left: 300 - 10, top: -34 }}>N</div>
      </div>
      <div className="camrail" onPointerDown={e => e.stopPropagation()}>
        <button aria-label="Turn left" onClick={() => p.setCam({ ...p.cam, rot: p.cam.rot + 45 })}><IRotL /></button>
        <button aria-label="Turn right" onClick={() => p.setCam({ ...p.cam, rot: p.cam.rot - 45 })}><IRotR /></button>
        <button aria-label="Tilt" onClick={() => p.setCam({ ...p.cam, tilt: p.cam.tilt > 20 ? 0 : HOME.tilt })}><ITilt /></button>
        <button aria-label="Zoom in" onClick={() => p.setCam({ ...p.cam, zoom: clampZ(p.cam.zoom * 1.25) })}><IPlus /></button>
        <button aria-label="Zoom out" onClick={() => p.setCam({ ...p.cam, zoom: clampZ(p.cam.zoom / 1.25) })}><IMinus /></button>
        <button aria-label="Reset the view" onClick={() => p.setCam(HOME)}><ITarget /></button>
      </div>
    </div>
  );
}
const pos = (i: number) => ({ x: (i % 12) * T + T / 2, y: Math.floor(i / 12) * T + T / 2 });
function Flat({ i, children }: { i: number; children: React.ReactNode }) { const { x, y } = pos(i); return <div className="flat" style={{ left: x - T / 2, top: y - T / 2 }}>{children}</div>; }
function Bb({ i, children, small, anim }: { i: number; children: React.ReactNode; cam: Cam; small?: boolean; anim?: boolean }) {
  const { x, y } = pos(i);
  return <div className={`bb ${small ? 'bb-s' : ''} ${anim ? 'bb-anim' : ''}`} style={{ transform: `translate3d(${x}px, ${y}px, 1px) rotateZ(var(--rz)) rotateX(var(--rx))` }}>{children}</div>;
}
