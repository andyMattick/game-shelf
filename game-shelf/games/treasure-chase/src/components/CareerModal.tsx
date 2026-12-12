// The service record: rank, badges, recovered treasures, and the log of past cases on this device.
import React, { useState } from 'react';
import type { Career } from '../ui/career';
import { RANKS } from '../ui/career';
import { Sheet } from './Sheet';
import { Trophy, CheckCircle2, XCircle, ChevronDown, ChevronUp } from '../ui/icons';

const OUT: Record<string, string> = { solved: 'Arrested', escaped_time: 'Out of time', escaped_no_warrant: 'No warrant', escaped_wrong_warrant: 'Wrong suspect' };

export const CareerModal: React.FC<{ career: Career; open: boolean; onClose: () => void }> = ({ career, open, onClose }) => {
  const [openId, setOpenId] = useState<string | null>(null);
  const total = career.casesSolved + career.casesFailed;
  const next = RANKS.find(r => r.at > career.casesSolved);
  return (
    <Sheet open={open} onClose={onClose} title="Service record" wide>
      <div className="space-y-4 text-ink-200">
        <div className="paper rounded-2xl p-3 flex items-center gap-3">
          <svg viewBox="0 0 60 60" className="w-16 h-16 shrink-0" aria-hidden="true"><path d="M30 4 L52 12 V30 Q52 48 30 56 Q8 48 8 30 V12 Z" fill="#d4a237" stroke="#5d4410" strokeWidth="2" /><path d="M30 14 l4 10 h10 l-8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 h10 z" fill="#fbf6ea" stroke="#5d4410" /></svg>
          <div className="text-paper-900">
            <span className="label">Rank {career.rankLevel} of {RANKS.length}</span>
            <h3 className="font-display text-2xl leading-tight">{career.rankTitle}</h3>
            <p className="text-sm text-paper-700">{next ? `${next.at - career.casesSolved} more arrest${next.at - career.casesSolved === 1 ? '' : 's'} to ${next.title}` : 'The highest rank in the Bureau.'}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          {[['Arrests', career.casesSolved], ['Cases', total], ['Score', career.totalScore.toLocaleString()], ['Solved', total ? `${Math.round((career.casesSolved / total) * 100)}%` : '-']].map(([k, v]) => (
            <div key={k} className="panel rounded-xl p-2"><div className="label">{k}</div><div className="font-display text-2xl text-paper-50">{v}</div></div>
          ))}
        </div>
        <div><h3 className="font-display text-xl text-paper-50 mb-1">Badges</h3>
          <div className="flex flex-wrap gap-1.5">{career.badges.map(b => <span key={b} className="chip bg-brass-500/15 text-brass-300 border border-brass-600/50"><Trophy className="w-4 h-4" />{b}</span>)}</div>
        </div>
        <div><h3 className="font-display text-xl text-paper-50 mb-1">Treasures brought home ({career.artifactsRecovered.length})</h3>
          {career.artifactsRecovered.length ? <ul className="grid sm:grid-cols-2 gap-1">{career.artifactsRecovered.map(a => <li key={a} className="text-[15px] flex gap-2"><CheckCircle2 className="w-4 h-4 mt-1 text-moss-400 shrink-0" />{a}</li>)}</ul>
            : <p className="text-[15px] text-ink-300">None yet. Solve a case to bring a treasure home.</p>}
        </div>
        <div><h3 className="font-display text-xl text-paper-50 mb-1">Case log</h3>
          {!career.missionHistory.length && <p className="text-[15px] text-ink-300">Your finished cases will be listed here.</p>}
          <ul className="space-y-1.5">
            {career.missionHistory.slice(0, 25).map(m => {
              const won = m.outcome === 'solved', o = openId === m.id;
              return (
                <li key={m.id} className={`rounded-xl border ${won ? 'border-moss-500/50' : 'border-wax-500/40'} bg-ink-900`}>
                  <button type="button" className="w-full flex items-center gap-2 px-3 py-2 min-h-[48px] text-left" onClick={() => setOpenId(o ? null : m.id)} aria-expanded={o}>
                    {won ? <CheckCircle2 className="w-5 h-5 text-moss-400 shrink-0" /> : <XCircle className="w-5 h-5 text-wax-300 shrink-0" />}
                    <span className="flex-1 min-w-0"><span className="block font-semibold text-paper-50 truncate">{m.artifactName}</span><span className="block text-sm text-ink-300">Case {m.caseNumber}, {m.difficulty}: {OUT[m.outcome]}{m.completedAt ? `, ${m.completedAt}` : ''}</span></span>
                    {won && <span className="text-brass-300 font-semibold">+{m.score.toLocaleString()}</span>}
                    {o ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {o && <div className="px-3 pb-3 text-[15px] space-y-1">
                    <p>Route: {m.citiesVisited.join(' → ')}</p>
                    <p>Thief: {m.culpritName}, “{m.culpritAlias}”. {m.cluesCount} clues, {m.hoursRemaining} of {m.totalTimeAllowed} hours left.</p>
                  </div>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Sheet>
  );
};
