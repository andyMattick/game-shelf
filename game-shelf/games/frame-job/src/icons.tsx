// Small inline icons drawn for this game (replaces lucide-react). 24x24, stroke = currentColor.
import React from 'react';
type P = { className?: string; size?: number };
const S = (d: React.ReactNode) => ({ className = 'w-4 h-4', size }: P) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
export const IEye = S(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>);
export const ICam = S(<><path d="M3 7h4l2-3h6l2 3h4v12H3z" /><circle cx="12" cy="13" r="4" /></>);
export const IRadar = S(<><circle cx="12" cy="12" r="2" /><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5" /></>);
export const IDog = S(<><path d="M5 9l-1-5 4 3h6l4-3-1 5" /><path d="M5 9c0 6 3 10 7 10s7-4 7-10" /><circle cx="9.5" cy="12" r=".8" fill="currentColor" /><circle cx="14.5" cy="12" r=".8" fill="currentColor" /><path d="M11 15.5h2l-1 1z" /></>);
export const IFoot = S(<><path d="M7 4c1.7 0 2.5 2 2.5 4.5S8.5 13 7 13s-2.5-2-2.5-4.5S5.3 4 7 4z" /><path d="M5 15.5h4V18a2 2 0 0 1-4 0z" /><path d="M17 8c1.7 0 2.5 2 2.5 4.5S18.5 17 17 17s-2.5-2-2.5-4.5S15.3 8 17 8z" /></>);
export const ILock = S(<><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>);
export const IUnlock = S(<><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 7.5-2" /></>);
export const IScissors = S(<><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12" /></>);
export const IBolt = S(<path d="M13 2L4 14h7l-1 8 9-12h-7z" />);
export const IMoon = S(<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />);
export const ISmoke = S(<><path d="M5 17h13a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1A4 4 0 0 0 5 17z" /></>);
export const IRun = S(<><circle cx="14" cy="4" r="2" /><path d="M10 21l2-6-3-3 2-5 4 3h4M8 9l-3 2M12 15l4 2v4" /></>);
export const IKey = S(<><circle cx="8" cy="14" r="4" /><path d="M11 11l9-9M16 6l3 3M14 8l2 2" /></>);
export const IDoor = S(<><path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17" /><path d="M3 21h18" /><circle cx="15" cy="12" r="1" fill="currentColor" /></>);
export const IArrow = S(<path d="M5 12h14M13 6l6 6-6 6" />);
export const IBook = S(<><path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z" /><path d="M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z" /></>);
export const IImage = S(<><rect x="3" y="4" width="18" height="16" rx="1" /><circle cx="9" cy="10" r="2" /><path d="M21 17l-5-5-9 8" /></>);
export const ISound = S(<><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></>);
export const IMute = S(<><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M17 9l5 5M22 9l-5 5" /></>);
export const IPause = S(<><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></>);
export const IMenu = S(<path d="M4 7h16M4 12h16M4 17h16" />);
export const IX = S(<path d="M6 6l12 12M18 6L6 18" />);
export const IDice = S(<><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9" r="1" fill="currentColor" /><circle cx="15" cy="15" r="1" fill="currentColor" /><circle cx="15" cy="9" r="1" fill="currentColor" /><circle cx="9" cy="15" r="1" fill="currentColor" /></>);
export const ITarget = S(<><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>);
export const IRotL = S(<><path d="M4 12a8 8 0 1 0 2.3-5.7" /><path d="M4 3v4h4" /></>);
export const IRotR = S(<><path d="M20 12a8 8 0 1 1-2.3-5.7" /><path d="M20 3v4h-4" /></>);
export const IPlus = S(<path d="M12 5v14M5 12h14" />);
export const IMinus = S(<path d="M5 12h14" />);
export const ITilt = S(<><path d="M3 17l9-5 9 5-9 5z" /><path d="M12 2v10" /></>);
export const ISkip = S(<><path d="M5 5l9 7-9 7z" /><path d="M18 5v14" /></>);
export const IBulb = S(<><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></>);
