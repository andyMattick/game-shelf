// The Fly tab: the four cities you can fly to, as tickets, with your clues for this city alongside.
import React from 'react';
import { TC } from '../ui/engine';
import type { State } from '../ui/engine';
import { clueText } from '../ui/text';
import { Plane, Clock, XCircle, ScrollText, AlertCircle } from '../ui/icons';
import { Sheet } from './Sheet';

export const TravelDepartures: React.FC<{ st: State; me: number; myTurn: boolean; onAsk: (city: string) => void; onWitnesses: () => void }> = ({ st, me, myTurn, onAsk, onWitnesses }) => {
  const p = st.players[me], leg = st.legs[p.at];
  const final = TC.isFinal(st, p);
  const notes = p.notes.filter(n => n.leg === p.at);
  if (final) return (
    <div className="panel rounded-2xl p-4 text-[15px] text-ink-200 space-y-2">
      <h2 className="font-display text-2xl text-paper-50">No more flights</h2>
      <p>The thief is hiding right here in {TC.cityById(p.city).name}. Make out a warrant and raid the hideout.</p>
      <button type="button" className="btn btn-brass" onClick={onWitnesses}>Go to the hideout</button>
    </div>
  );
  return (
    <div className="space-y-3">
      <section className="panel rounded-2xl p-3" data-tour="clues">
        <h2 className="font-display text-xl text-paper-50 flex items-center gap-2"><ScrollText className="w-5 h-5 text-brass-300" />Your clues in {TC.cityById(p.city).name}</h2>
        {notes.length ? (
          <ul className="mt-2 space-y-2">
            {notes.map((n, i) => <li key={i} className="paper rounded-xl px-3 py-2 font-type text-[15px] leading-relaxed" style={{ boxShadow: 'none' }}>“{clueText(n.clue, n.city)}”</li>)}
          </ul>
        ) : (
          <p className="mt-1 text-[15px] text-ink-300">No clues yet. <button type="button" className="text-brass-300 underline underline-offset-2 min-h-[44px]" onClick={onWitnesses}>Question a witness first</button>: a guess costs time if it is wrong.</p>
        )}
      </section>
      <div className="flex items-start gap-2 text-sm text-ink-300 px-1">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-brass-300" />
        <span>The right city costs the flight. A wrong one costs the trip there and back, and you learn the thief did not go there.</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
        {leg.options.map(id => {
          const c = TC.cityById(id), h = TC.flightHours(p.city, id), dead = p.dead.includes(id);
          const km = TC.distanceKm(TC.cityById(p.city), c);
          return (
            <article key={id} data-ticket={id} className={`rounded-2xl overflow-hidden border ${dead ? 'border-ink-700 opacity-60' : 'border-paper-300'} flex`}>
              <div className={`${dead ? 'bg-ink-800' : 'paper'} flex-1 p-3 min-w-0`} style={{ boxShadow: 'none', border: 0, borderRadius: 0 }}>
                <div className="flex items-center gap-2">
                  <span className="text-2xl" aria-hidden="true">{c.flag}</span>
                  <div className="min-w-0">
                    <h3 className={`font-display text-2xl leading-none ${dead ? 'text-ink-300 line-through' : ''}`}>{c.name}</h3>
                    <p className={`text-sm ${dead ? 'text-ink-400' : 'text-paper-700'}`}>{c.country}, {c.continent}</p>
                  </div>
                </div>
                <p className={`text-sm mt-1.5 line-clamp-2 ${dead ? 'text-ink-400' : 'text-paper-700'}`}>{c.shortDescription}</p>
                <p className={`text-sm mt-1 ${dead ? 'text-ink-400' : 'text-paper-700'}`}>{km.toLocaleString()} km away</p>
              </div>
              <div className={`w-28 shrink-0 flex flex-col items-center justify-center gap-1.5 p-2 border-l-2 border-dashed ${dead ? 'bg-ink-850 border-ink-700' : 'bg-paper-200 border-paper-500'}`}>
                {dead ? (
                  <><XCircle className="w-6 h-6 text-wax-400" /><span className="text-sm text-center text-ink-300 leading-tight">Not here</span></>
                ) : (
                  <>
                    <span className="flex items-center gap-1 font-bold text-paper-900"><Clock className="w-4 h-4" />{h} h</span>
                    <span className="text-[13px] text-paper-700 text-center leading-tight">wrong: {h * TC.WRONG_FLIGHT_TRIPS} h</span>
                    <button type="button" className="btn btn-wax w-full px-2" disabled={!myTurn} onClick={() => onAsk(id)}><Plane className="w-4 h-4" />Fly</button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

/** "Fly to Rome?": one clear question before the hours are spent, with the clues to check against */
export const FlightConfirm: React.FC<{ st: State; me: number; city: string | null; onYes: () => void; onNo: () => void }> = ({ st, me, city, onYes, onNo }) => {
  if (!city) return null;
  const p = st.players[me], c = TC.cityById(city), h = TC.flightHours(p.city, city);
  const notes = p.notes.filter(n => n.leg === p.at);
  return (
    <Sheet open={!!city} onClose={onNo} title={<span>{c.flag} Fly to {c.name}?</span>} paper label={`Fly to ${c.name}?`}>
      <div className="space-y-3 text-paper-900">
        <p className="text-[15px]">The flight takes <b>{h} hours</b>. If the thief did not go to {c.name}, you fly back and lose <b>{h * TC.WRONG_FLIGHT_TRIPS} hours</b>. You have {p.hours} hours left.</p>
        {notes.length > 0 && (
          <div><span className="label">Check your clues</span>
            <ul className="mt-1 space-y-1.5">{notes.map((n, i) => <li key={i} className="font-type text-[15px] leading-relaxed border-l-4 border-paper-500 pl-2">“{clueText(n.clue, n.city)}”</li>)}</ul>
          </div>
        )}
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn btn-paper flex-1" onClick={onNo}>Not yet</button>
          <button type="button" className="btn btn-wax flex-1" onClick={onYes} autoFocus><Plane className="w-5 h-5" />Fly now</button>
        </div>
      </div>
    </Sheet>
  );
};
