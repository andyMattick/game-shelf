// The flight: a boarding pass, a plane over the clouds, the case clock ticking, then the stamp on landing:
// "Trail found" or "No trail: flying back". About 3 seconds; Skip ends it at once.
import React, { useEffect, useRef, useState } from 'react';
import { TC } from '../ui/engine';
import { PlaneScene } from '../art/Scenes';
import { FastForward, Plane } from '../ui/icons';
import { sounds } from '../services/soundEffects';

export interface FlightInfo { from: string; to: string; h: number; ok: boolean; usedBefore: number; total: number; name: string }

export const TravelCinematicModal: React.FC<{ f: FlightInfo | null; fast?: boolean; onDone: () => void }> = ({ f, fast, onDone }) => {
  const [t, setT] = useState(0);
  const done = useRef(false);
  useEffect(() => {
    if (!f) return;
    done.current = false; setT(0);
    sounds.play('flight');
    const dur = fast ? 1200 : 3000, start = performance.now(); let raf = 0, stamped = false;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / dur); setT(k);
      if (k > 0.72 && !stamped) { stamped = true; sounds.play(f.ok ? 'stamp' : 'loss'); }
      if (k < 1) raf = requestAnimationFrame(step); else setTimeout(() => { if (!done.current) { done.current = true; onDone(); } }, fast ? 300 : 1100);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [f?.from, f?.to, f?.usedBefore]);
  if (!f) return null;
  const from = TC.cityById(f.from), to = TC.cityById(f.to);
  const flown = Math.round(Math.min(1, t / 0.72) * (f.ok ? f.h : f.h / 2));
  const back = !f.ok && t > 0.72 ? f.h / 2 : 0;
  const clock = TC.clock(f.usedBefore + flown + back);
  const left = f.total - f.usedBefore - flown - back;
  const skip = () => { if (!done.current) { done.current = true; onDone(); } };
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 scrim animate-fade-in" role="dialog" aria-modal="true" aria-label={`Flying to ${to.name}`}>
      <div className="panel rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl relative">
        <PlaneScene t={t} className="w-full h-32 sm:h-40 block" />
        <button type="button" className="btn btn-ghost absolute top-2 right-2 bg-ink-950/70" onClick={skip}>Skip<FastForward className="w-4 h-4" /></button>
        <div className="p-4 space-y-3">
          <div className="paper rounded-xl p-3 flex items-center justify-between gap-2" style={{ boxShadow: 'none' }}>
            <div className="min-w-0"><span className="label">From</span><div className="font-display text-2xl leading-none truncate">{from.flag} {from.name}</div></div>
            <div className="flex-1 flex flex-col items-center px-1 text-paper-700">
              <span className="text-[13px]">{f.name}</span>
              <div className="relative w-full h-6"><div className="absolute top-3 inset-x-0 border-t-2 border-dashed border-paper-500" />
                <Plane className="w-5 h-5 absolute top-0.5 text-wax-500" style={{ left: `calc(${Math.min(1, t / 0.72) * 85}% )`, transform: 'rotate(45deg)' }} /></div>
              <span className="text-[13px]">{f.ok ? f.h : f.h / 2} h</span>
            </div>
            <div className="min-w-0 text-right"><span className="label">To</span><div className="font-display text-2xl leading-none truncate">{to.flag} {to.name}</div></div>
          </div>
          <div className="flex items-center justify-between text-[15px]">
            <span className="text-ink-300">Case clock</span>
            <span className="font-semibold text-paper-50">{clock.text}</span>
            <span className="font-bold text-brass-300">{Math.max(0, left)} h left</span>
          </div>
          <div className="h-14 flex items-center justify-center">
            {t > 0.72 && (f.ok
              ? <span className="stamp text-moss-400 animate-stamp text-xl">Trail found in {to.name}</span>
              : <span className="stamp text-wax-400 animate-stamp text-xl">No trail: flying back</span>)}
          </div>
        </div>
      </div>
    </div>
  );
};
