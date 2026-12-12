// The guided first-case tour: coach cards on the real screen, each pointing at one thing. Starts by itself in your
// first case (localStorage tc:tour), replays from the menu or How to play. One step waits for you to try it.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowLeft, X } from '../ui/icons';

export type TourTab = 'witnesses' | 'fly' | 'warrant' | 'notes';
export const TOUR: { id: string; title: string; target: string; text: string; tab?: TourTab; wait?: 'act' }[] = [
  { id: 'map', title: 'Your map', target: '[data-tour="map"]', text: 'The gold star is where you are. The red pins are the four cities you can fly to next. One of them is where the thief went.' },
  { id: 'ask', title: 'Question a witness', target: '[data-tour="witnesses"]', tab: 'witnesses', text: 'Each witness takes 2 hours and gives a clue about the next city. Try it now: tap Question on any witness.', wait: 'act' },
  { id: 'clue', title: 'Solve the clue', target: '[data-site]', tab: 'witnesses', text: 'Read the clue. Stuck? Tap Hint to learn where to look, then More for the country. Hints cost hours: 1 for the first, then 2, then 3. Tapping a name to read about it in the Atlas is free.' },
  { id: 'clock', title: 'The clock', target: '[data-tour="clock"]', text: 'Everything takes hours. A wrong city costs the flight there and back, so read the clues first.' },
  { id: 'fly', title: 'Fly after the thief', target: '[data-tour="tab-fly"]', text: 'When you know the city, open Fly (or tap its pin on the map) and book the flight.' },
  { id: 'warrant', title: 'The warrant', target: '[data-tour="tab-warrant"]', text: 'Some witnesses describe the thief. Match those words here to find the one suspect who fits.' },
  { id: 'advice', title: 'What next?', target: '[data-tour="advice"]', text: 'This 💡 line always says the best next step. Tap it to go there. Good luck, detective!' }
];

export const Tour: React.FC<{ step: number; acted: boolean; onStep: (n: number) => void; onEnd: () => void; setTab: (t: TourTab) => void }> = ({ step, acted, onStep, onEnd, setTab }) => {
  const s = TOUR[step];
  const [rect, setRect] = useState<DOMRect | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(0);
  useLayoutEffect(() => { const c = cardRef.current; if (c && Math.abs(c.offsetHeight - cardH) > 2) setCardH(c.offsetHeight); });
  useEffect(() => { if (s?.tab) setTab(s.tab); }, [step]);
  useLayoutEffect(() => {
    if (!s) return;
    let el: HTMLElement | null = null, raf = 0;
    const find = () => {
      const all = [...document.querySelectorAll<HTMLElement>(s.target)].filter(e => e.offsetParent !== null || e.getClientRects().length);
      el = all[0] || null;
      if (el) { el.classList.add('tour-target'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); setRect(el.getBoundingClientRect()); }
      else raf = requestAnimationFrame(find);
    };
    find();
    const upd = () => el && setRect(el.getBoundingClientRect());
    const iv = setInterval(upd, 300);
    window.addEventListener('resize', upd);
    return () => { cancelAnimationFrame(raf); clearInterval(iv); window.removeEventListener('resize', upd); el && el.classList.remove('tour-target'); };
  }, [step]);
  useEffect(() => { if (s?.wait === 'act' && acted) onStep(step + 1); }, [acted]);
  if (!s) return null;
  // the card is measured (its words differ in length), kept on the screen, and never put over its target: below or
  // above it on a phone, beside it on a phone held sideways (where the screen is too short for either)
  const vh = window.innerHeight, vw = window.innerWidth, h = cardH || 210;
  const side = vw > vh && vw >= 700 && !!rect;
  const below = !rect || rect.top + rect.height / 2 < vh / 2;
  const fit = (n: number) => Math.max(8, Math.min(vh - h - 8, n));
  const pos: React.CSSProperties = side
    ? { top: fit(rect!.top + rect!.height / 2 - h / 2) }
    : below ? { top: fit((rect ? rect.bottom : 80) + 12) } : { bottom: fit(vh - (rect ? rect.top : vh) + 12) };
  const justify = side ? (rect!.left + rect!.width / 2 > vw / 2 ? 'justify-start' : 'justify-end') : 'justify-center';
  return (
    <div className={`fixed inset-x-0 z-[65] px-3 flex ${justify} pointer-events-none`} style={pos} role="dialog" aria-label={`Tour: ${s.title}`}>
      <div ref={cardRef} className="paper rounded-2xl p-3.5 w-full max-w-sm pointer-events-auto animate-rise" data-tour-card>
        <div className="flex items-start justify-between gap-2">
          <div><span className="label">Tour {step + 1} of {TOUR.length}</span><h3 className="font-display text-2xl leading-tight">{s.title}</h3></div>
          <button type="button" className="btn btn-paper btn-icon" onClick={onEnd} aria-label="Skip tour"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-[15px] mt-1">{s.text}</p>
        <div className="flex items-center justify-between gap-2 mt-3">
          <button type="button" className="btn btn-paper" onClick={() => onStep(step - 1)} disabled={step === 0}><ArrowLeft className="w-4 h-4" />Back</button>
          <button type="button" className="btn btn-paper text-sm" onClick={onEnd}>Skip tour</button>
          {step === TOUR.length - 1
            ? <button type="button" className="btn btn-wax" onClick={onEnd}>Done</button>
            : <button type="button" className="btn btn-wax" onClick={() => onStep(step + 1)}>{s.wait === 'act' ? 'Skip this' : 'Next'}<ArrowRight className="w-4 h-4" /></button>}
        </div>
      </div>
    </div>
  );
};
