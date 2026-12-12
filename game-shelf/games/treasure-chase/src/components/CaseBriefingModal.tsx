// The case file: what was stolen, where the chase starts, and how much time you have.
import React from 'react';
import { TC } from '../ui/engine';
import type { State } from '../ui/engine';
import { Treasure } from '../art/Treasure';
import { Sheet } from './Sheet';
import { theName } from '../ui/text';
import { ArrowRight, Clock, MapPin } from '../ui/icons';

export const CaseBriefingModal: React.FC<{ st: State; open: boolean; started: boolean; onClose: () => void }> = ({ st, open, started, onClose }) => {
  const a = TC.artifactById(st.artifact)!;
  const start = TC.cityById(st.legs[0].city);
  const race = st.players.length > 1;
  return (
    <Sheet open={open} onClose={started ? onClose : undefined} paper wide label="Case file" title={started ? `Case ${st.caseNumber}: the case file` : undefined}>
      <div className="space-y-3 text-paper-900">
        <div className="flex gap-3 items-start">
          <Treasure kind={(a as any).art || a.category} stamp="STOLEN" className="w-28 h-32 sm:w-36 sm:h-40 shrink-0" />
          <div className="min-w-0">
            <span className="label">Case {st.caseNumber} {race ? '(a race)' : ''}</span>
            <h2 className="font-display text-3xl leading-tight">{a.name}</h2>
            <p className="text-sm text-paper-700">{a.era}, {a.estimatedYear}.</p>
            <p className="text-sm text-paper-700"><b>Home:</b> {a.currentHome}</p>
          </div>
        </div>
        <div className="rounded-xl bg-paper-50 border border-paper-300 p-3">
          <span className="label">Telegram from Director Imogen Hale, The Compass Bureau</span>
          <p className="font-type text-[15px] leading-relaxed mt-1">
            Detective: last night a member of the Shadow Antiquarian League stole {theName(a.name)}. The thief has run from {start.name}.
            Question witnesses, follow the clues city by city, and make out a warrant for the right suspect before you raid the hideout.
            {race ? ' Other detectives are on the same trail: whoever makes the arrest first wins.' : ''}
          </p>
        </div>
        <p className="text-[15px]">{a.description}</p>
        <p className="text-[15px] rounded-xl bg-brass-300/30 border border-brass-500/40 p-2.5"><b>Why it matters:</b> {a.historicalSignificance}</p>
        <p className="text-sm text-paper-700"><b>Did you know?</b> {a.mysteryFact}</p>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-paper-50 border border-paper-300 p-2"><span className="label block">Start</span><b className="flex items-center justify-center gap-1"><MapPin className="w-4 h-4 text-wax-500" />{start.name}</b></div>
          <div className="rounded-xl bg-paper-50 border border-paper-300 p-2"><span className="label block">Time</span><b className="flex items-center justify-center gap-1"><Clock className="w-4 h-4" />{st.total} hours</b></div>
          <div className="rounded-xl bg-paper-50 border border-paper-300 p-2"><span className="label block">Trail</span><b>{st.legs.length} cities</b></div>
        </div>
        <button type="button" className="btn btn-wax w-full text-lg" onClick={onClose}>{started ? 'Back to the case' : 'Start the chase'}<ArrowRight className="w-5 h-5" /></button>
      </div>
    </Sheet>
  );
};
