// The bar across the top of a case: menu, where you are, the case clock, and pause.
import React, { useEffect, useState } from 'react';
import { savedListeners } from '../ui/shelf';
import { TC } from '../ui/engine';
import type { State } from '../ui/engine';
import { Menu, Pause, Clock, FileCheck, ShieldAlert } from '../ui/icons';

export const Header: React.FC<{ st: State; me: number; spent?: { h: number; key: number } | null; onMenu: () => void; onPause: () => void; onWarrant: () => void }> = ({ st, me, spent, onMenu, onPause, onWarrant }) => {
  const [mark, setMark] = useState<{ h: number; key: number } | null>(null);
  useEffect(() => { if (!spent) return; setMark(spent); const t = setTimeout(() => setMark(null), 2400); return () => clearTimeout(t); }, [spent?.key]);
  const p = st.players[me], c = TC.cityById(p.city);
  const used = st.total - p.hours, ck = TC.clock(used);
  const pct = Math.max(0, Math.min(100, (p.hours / st.total) * 100));
  const urgent = p.hours <= 12;
  const final = TC.isFinal(st, p);
  const [saved, setSaved] = useState(0);
  useEffect(() => { const f = () => setSaved(Date.now()); savedListeners.add(f); return () => { savedListeners.delete(f); }; }, []);
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(0), 1300); return () => clearTimeout(t); }, [saved]);
  return (
    <header className="flex items-center gap-2 px-2 sm:px-3 py-1.5 bg-ink-900/95 border-b border-ink-700" style={{ paddingTop: 'max(6px, env(safe-area-inset-top))' }}>
      <button type="button" className="btn btn-ghost btn-icon" onClick={onMenu} aria-label="Menu" data-tour="menu"><Menu className="w-5 h-5" /></button>
      <div className="min-w-0 flex-1 leading-tight">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-lg" aria-hidden="true">{c.flag}</span>
          <span className="font-display text-xl text-paper-50 truncate">{c.name}</span>
        </div>
        <div className="text-sm text-ink-300 truncate">{final ? <span className="chip bg-wax-500 text-white text-[13px] py-0 mr-1 animate-pulse-soft">Hideout</span> : null}Stop {p.at + 1} of {st.legs.length} <span className="text-ink-600">|</span> {TC.artifactById(st.artifact)?.name}</div>
      </div>
      <button type="button" onClick={onWarrant} className={`hidden sm:inline-flex btn ${p.warrant ? 'btn-ghost text-moss-300' : 'btn-ghost text-brass-300'}`} aria-label="Warrant">
        {p.warrant ? <FileCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}{p.warrant ? 'Warrant ready' : 'No warrant yet'}
      </button>
      <div className="relative text-right leading-tight" data-tour="clock" aria-label={`${p.hours} hours left. ${ck.text}.`}>
        <div className={`flex items-center justify-end gap-1 font-semibold ${urgent ? 'text-wax-300' : 'text-paper-100'}`}><Clock className="w-4 h-4" />{ck.day.slice(0, 3)} {ck.hour}</div>
        <div className="flex items-center gap-1.5 justify-end">
          {mark && <span key={mark.key} className="chip bg-wax-500 text-white text-[13px] px-1.5 py-0 animate-pop" data-spent role="status">−{mark.h} h</span>}
          <span className={`text-sm font-bold ${urgent ? 'text-wax-300' : 'text-brass-300'}`}>{p.hours} h left</span>
          <span className="w-12 h-2 rounded-full bg-ink-700 overflow-hidden"><span className={`block h-full ${urgent ? 'bg-wax-400' : 'bg-brass-400'}`} style={{ width: `${pct}%`, transition: 'width .6s' }} /></span>
        </div>
      </div>
      <button type="button" className="btn btn-ghost btn-icon relative" onClick={onPause} aria-label="Pause">
        <Pause className="w-5 h-5" />
        {saved > 0 && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 chip bg-moss-500 text-ink-950 text-[11px] px-1.5 py-0 animate-fade-in" role="status">Saved</span>}
      </button>
    </header>
  );
};
