/* The Great Treasure Chase: the game screens around the rules engine (engine.js).
 * Every move goes through TC.apply, the state is saved after every move (save.js), bots act in watchable beats
 * (what they picked, where they are going, then the move, about a second each, with Skip and a Fast bots setting),
 * and only one message shows at a time, in the line under the map. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TC } from './ui/engine';
import type { State, Action } from './ui/engine';
import { sounds } from './services/soundEffects';
import { loadCareer, saveCareer, recordCase, avoidList } from './ui/career';
import { GameSave, saveGame, loadGame, saveInfo, postResult, profileName, setProfileName, onShelf } from './ui/shelf';
import { advice, cityName, intents, fmtHours } from './ui/text';
import { Header } from './components/Header';
import { WorldMap, RIVAL_COLORS } from './components/WorldMap';
import { InvestigationHub } from './components/InvestigationHub';
import { TravelDepartures, FlightConfirm } from './components/TravelDepartures';
import { WarrantTerminal } from './components/WarrantTerminal';
import { FieldResearchTerminal } from './components/FieldResearchTerminal';
import { CaseBriefingModal } from './components/CaseBriefingModal';
import { TravelCinematicModal, FlightInfo } from './components/TravelCinematicModal';
import { ArrestSceneModal } from './components/ArrestSceneModal';
import { CareerModal } from './components/CareerModal';
import { TitleScreen, Setup } from './components/TitleScreen';
import { HelpSheet } from './components/HelpSheet';
import { Tour } from './components/Tour';
import { Sheet } from './components/Sheet';
import { Search, Plane, Stamp, BookOpen, Lightbulb, FastForward, Play, HelpCircle, Award, FileText, Volume2, VolumeX, Home, X, ArrowLeft, Footprints, Users } from './ui/icons';

type Tab = 'witnesses' | 'fly' | 'warrant' | 'notes';
const RIVALS = ['Inspector Lark', 'Inspector Moreau', 'Inspector Quill', 'Inspector Ostrova'];
const ls = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } } };
const T = (fast: boolean, ms: number) => (fast ? Math.round(ms * 0.35) : ms);

type Msg = { text: string; tone?: 'go' | 'warn' | 'info' | 'bot'; key: number };
type BotBeat = { text: string; highlight?: { from: string; to: string; color: string } | null; flight?: { p: number; from: string; to: string; t: number; color: string; ok: boolean } | null };

export default function App() {
  const [career, setCareer] = useState(loadCareer);
  const [screen, setScreen] = useState<'title' | 'game'>('title');
  const [st, setSt] = useState<State | null>(null);
  const stRef = useRef<State | null>(null); stRef.current = st;
  const [tab, setTabRaw] = useState<Tab>('witnesses');
  const tabRef = useRef(tab); tabRef.current = tab;
  const [sheet, setSheet] = useState<null | 'briefing' | 'menu' | 'help' | 'career' | 'result' | 'end'>(null);
  const [started, setStarted] = useState(false);
  const [ask, setAsk] = useState<string | null>(null);
  const [cine, setCine] = useState<FlightInfo | null>(null);
  const [curtain, setCurtain] = useState<number | null>(null);
  const pendingCurtain = useRef<number | null>(null);
  const pendingResult = useRef(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [bot, setBot] = useState<BotBeat | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const [muted, setMuted] = useState(sounds.getMuted());
  const [fast, setFast] = useState(() => ls.get('tc:fastbots') === '1');
  const [hints, setHints] = useState(() => ls.get('tc:advice') !== 'off');
  const [tour, setTour] = useState<number | null>(null);
  const [acted, setActed] = useState(false);
  const [query, setQuery] = useState('');
  const [spent, setSpent] = useState<{ h: number; key: number } | null>(null); // the "−2 h" mark on the clock after a hint
  const [justAsked, setJustAsked] = useState<number | null>(null);
  const [lastViewer, setLastViewer] = useState(0);
  const [infoCard, setInfoCard] = useState<number | null>(null);
  const screenRef = useRef(screen); screenRef.current = screen;
  const scrollRef = useRef<HTMLDivElement>(null);

  const setTab = useCallback((t: Tab) => { setTabRaw(t); scrollRef.current && (scrollRef.current.scrollTop = 0); }, []);
  const say = useCallback((text: string, tone: Msg['tone'] = 'info') => setMsgs(m => [...m.slice(-3), { text, tone, key: Date.now() + Math.random() }]), []);
  // one message at a time: each stays about 2.6 s, then the next
  useEffect(() => { if (!msgs.length || bot) return; const t = setTimeout(() => setMsgs(m => m.slice(1)), 2600); return () => clearTimeout(t); }, [msgs, !!bot]);

  /* whose screen is it? solo and vs-bot: the one person; pass-and-play: whoever's turn it is */
  const viewer = useMemo(() => {
    if (!st) return 0;
    if (st.mode === 'pass') { const p = st.players[st.turn]; return p && !p.bot && !st.over ? st.turn : st.over && st.winner >= 0 && !st.players[st.winner].bot ? st.winner : lastViewer; }
    const h = st.players.findIndex(p => !p.bot); return h < 0 ? 0 : h;
  }, [st, lastViewer]);
  useEffect(() => { if (st && st.mode === 'pass' && !st.players[st.turn].bot && !st.over) setLastViewer(st.turn); }, [st?.turn]);
  const v = useMemo(() => (st ? TC.view(st, viewer) : null), [st, viewer]);
  const myTurn = !!st && !st.over && st.turn === viewer && !st.players[viewer].bot && curtain === null && !cine && !bot;

  /* ---------- the end of a case ---------- */
  const finishCase = useCallback((s: State) => {
    postResult(s);
    if (GameSave) GameSave.clearLocal();
    if (s.mode !== 'pass') {
      const seat = s.players.findIndex(p => !p.bot);
      if (seat >= 0) setCareer(c => { const n = recordCase(c, s, seat); saveCareer(n); return n; });
    }
    setTimeout(() => setSheet('result'), 700);
  }, []);

  /* ---------- a move ---------- */
  const act = useCallback((a: Action) => {
    const cur = stRef.current; if (!cur) return;
    const pid = cur.turn;
    let s2: State;
    try { s2 = TC.apply(cur, pid, a); } catch (e: any) { say(e.message, 'warn'); return; }
    setSt(s2);
    saveGame(s2, tabRef.current);
    const me = cur.players[pid];
    for (const f of s2.fx) {
      if (f.k === 'interview') { sounds.play('clue'); setJustAsked(f.site); setActed(true); say(`−2 hours: you questioned the ${cur.legs[me.at].sites[f.site].role.toLowerCase()}.`, 'info'); }
      if (f.k === 'fly') setCine({ from: f.from, to: f.to, h: f.h, ok: f.ok, usedBefore: cur.total - me.hours, total: cur.total, name: me.name });
      if (f.k === 'hint') { setSpent({ h: f.h, key: Date.now() }); say(`−${fmtHours(f.h)} for hint ${f.n} of this case. The next hint costs ${fmtHours(f.n + 1)}.`, 'info'); }
      if (f.k === 'warrant') say(f.suspect ? `Warrant made out for ${TC.suspectById(f.suspect)?.name}.` : 'Warrant torn up.', 'go');
      if (f.k === 'raid') sounds.play('alarm');
      if (f.k === 'timeout') say(`${me.name} ran out of time.`, 'warn');
    }
    const flew = s2.fx.some(f => f.k === 'fly');
    if (s2.over) { if (flew) pendingResult.current = true; else finishCase(s2); return; }
    if (s2.mode === 'pass' && s2.turn !== pid && !s2.players[s2.turn].bot) { if (flew) pendingCurtain.current = s2.turn; else setCurtain(s2.turn); }
  }, [finishCase, say]);

  const onCineDone = useCallback(() => {
    const f = cine; setCine(null);
    const s = stRef.current;
    if (f && s) say(f.ok ? `Landed in ${cityName(f.to)}. The trail is warm!` : `No sign of the thief in ${cityName(f.to)}. You flew back.`, f.ok ? 'go' : 'warn');
    if (f && f.ok) setTab('witnesses');
    if (pendingResult.current && s) { pendingResult.current = false; finishCase(s); }
    if (pendingCurtain.current !== null) { setCurtain(pendingCurtain.current); pendingCurtain.current = null; }
  }, [cine, finishCase, say, setTab]);

  /* ---------- bot detectives: pick, target, move, result ---------- */
  const botTimers = useRef<number[]>([]);
  const botBusy = useRef(false);
  const [botTick, setBotTick] = useState(0); // a bot can act twice in a row (a warrant is free), so its effect needs a nudge
  const botSkip = useRef<null | (() => void)>(null);
  const botGen = useRef(0);
  const clearBot = () => { botGen.current++; botTimers.current.forEach(t => clearTimeout(t)); botTimers.current = []; };
  // a beat's time starts once it is on screen (two frames later), so a slow phone still shows each beat in full
  const afterPaint = (fn: () => void, ms: number) => { const g = botGen.current; requestAnimationFrame(() => requestAnimationFrame(() => { if (g === botGen.current) botTimers.current.push(window.setTimeout(fn, ms)); })); };
  useEffect(() => {
    if (!st || st.over || screen !== 'game' || paused || cine || curtain !== null || sheet === 'result' || sheet === 'briefing' || botBusy.current) return;
    const pid = st.turn, p = st.players[pid];
    if (!p.bot) return;
    botBusy.current = true;
    const a = TC.botAction(st, pid), color = RIVAL_COLORS[pid % 4];
    const leg = st.legs[p.at];
    const pick = a.t === 'hint' ? `${p.name} is stuck on a clue and opens a hint (${fmtHours(TC.hintCost(p))})...`
      : a.t === 'interview' ? `${p.name} is questioning the ${leg.sites[a.site].role.toLowerCase()} in ${cityName(p.city)}...`
      : a.t === 'fly' ? `${p.name} is flying to ${cityName(a.to)}...`
      : a.t === 'warrant' ? `${p.name} is making out a warrant...` : `${p.name} is raiding the hideout in ${cityName(p.city)}!`;
    let applied: State | null = null, committed = false;
    const commit = (s: State) => { if (committed) return; committed = true; setSt(s); saveGame(s, tabRef.current); };
    const finish = () => {
      clearBot(); botSkip.current = null;
      if (!applied) applied = TC.apply(st, pid, a);
      commit(applied);
      setBot(null); botBusy.current = false; setBotTick(n => n + 1);
      if (applied.over) finishCase(applied);
    };
    botSkip.current = finish;
    setBot({ text: pick, highlight: a.t === 'fly' ? { from: p.city, to: a.to, color } : null });
    if (a.t === 'raid') sounds.play('alarm');
    afterPaint(() => {
      if (pausedRef.current) return;
      applied = TC.apply(st, pid, a);
      const f = applied.fx.find(x => x.k === 'fly') as any;
      const result = a.t === 'hint' ? `${p.name} paid ${fmtHours(TC.hintCost(p))} for a hint.`
        : a.t === 'interview' ? `${p.name} questioned a witness (2 hours).`
        : f ? (f.ok ? `${p.name} found the trail in ${cityName(f.to)}.` : `${p.name} found nothing in ${cityName(f.to)} and flew back.`)
        : a.t === 'warrant' ? `${p.name} made out a warrant.` : (applied.players[pid].status === 'won' ? `${p.name} arrested the thief!` : `${p.name}'s raid failed: the thief slipped away from them.`);
      if (f) {
        // the plane flies the route (there and back for a wrong city), then the result
        const dur = T(fast, 1500), start = performance.now(), gen = botGen.current; let frame = 0;
        const step = (now: number) => {
          if (pausedRef.current || gen !== botGen.current) return; // paused or skipped
          // at least 10 frames, so even a slow phone shows the plane on its way
          const t = Math.min(1, (now - start) / dur, ++frame / 10);
          setBot({ text: `${p.name} is flying to ${cityName(f.to)}...`, flight: { p: pid, from: f.from, to: f.to, t, color, ok: f.ok } });
          if (t < 1) requestAnimationFrame(step);
          else { commit(applied!); setBot({ text: result }); afterPaint(finish, T(fast, 1000)); }
        };
        requestAnimationFrame(step);
      } else {
        commit(applied);
        setBot({ text: result });
        afterPaint(finish, T(fast, 1000));
      }
    }, T(fast, 1100));
    return undefined;
  }, [st, screen, paused, cine, curtain, sheet, fast, finishCase, botTick]);
  // pausing stops a bot's turn cleanly; it starts again from the top when play resumes
  useEffect(() => { if (paused && botBusy.current) { clearBot(); botBusy.current = false; botSkip.current = null; setBot(null); setBotTick(n => n + 1); } }, [paused]);

  /* ---------- saving ---------- */
  useEffect(() => {
    if (!GameSave) return;
    const a = GameSave.autosave(() => (screenRef.current === 'game' && stRef.current && !stRef.current.over ? { v: 1, st: stRef.current, tab: tabRef.current } : null), (p: any) => saveInfo(p.st));
    return () => a && a.stop();
  }, []);
  const resume = useCallback((payload: any) => {
    if (!payload || !payload.st) return;
    const s: State = payload.st;
    setSt(s); setTabRaw(payload.tab || 'witnesses'); setScreen('game'); setStarted(true); setSheet(null); setCine(null); setBot(null); setPaused(false);
    if (s.mode === 'pass' && !s.players[s.turn].bot) setCurtain(s.turn);
    say('Welcome back! Your case is just as you left it.', 'go');
  }, [say]);
  useEffect(() => { if (GameSave && GameSave.wantsResume()) { const p = loadGame(); if (p) resume(p); } }, []);

  /* ---------- a new case ---------- */
  const startCase = useCallback((s: Setup) => {
    if (loadGame() && !window.confirm('You have a saved case on this device. A new case replaces it. Start a new one?')) return;
    // a fresh seed for every case (crypto where there is one, mixed with the clock); the rules take it from here
    const seed = ((typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.random() * 2 ** 32) ^ Date.now()) | 0;
    const players = s.mode === 'pass' ? s.names.map(n => ({ name: n })) : s.mode === 'bot' ? [{ name: s.names[0] }, { name: RIVALS[Math.abs(seed) % RIVALS.length], bot: true }] : [{ name: s.names[0] }];
    if (s.mode !== 'pass') setProfileName(s.names[0]);
    const c = loadCareer();
    const n = TC.newGame({ seed, difficulty: s.difficulty, mode: s.mode, players, caseNumber: c.casesSolved + c.casesFailed + 1, avoid: avoidList(c) });
    setSt(n); setScreen('game'); setTabRaw('witnesses'); setSheet('briefing'); setStarted(false); setCurtain(null); setCine(null); setBot(null); setQuery(''); setPaused(false);
    setLastViewer(n.mode === 'pass' ? n.turn : 0);
    saveGame(n, 'witnesses');
  }, []);
  const lastSetup = useRef<Setup | null>(null);
  const start = (s: Setup) => { lastSetup.current = s; startCase(s); };
  const nextCase = () => {
    const s = stRef.current; setSheet(null);
    if (!s) return setScreen('title');
    startCase(lastSetup.current || { difficulty: s.difficulty, mode: s.mode, names: s.players.filter(p => !p.bot).map(p => p.name) });
  };
  const closeBriefing = () => {
    setSheet(null);
    if (!started) {
      setStarted(true); sounds.play('beep');
      const s = stRef.current;
      if (s && s.mode === 'pass') setCurtain(s.turn);
      else if (ls.get('tc:tour') !== 'done') { setTour(0); setActed(false); }
    }
  };
  const endTour = () => { setTour(null); ls.set('tc:tour', 'done'); };

  const pause = () => {
    if (!GameSave || !st) return;
    setPaused(true); saveGame(st, tab); GameSave.flush();
    GameSave.pauseSheet({
      title: 'Paused', text: `Case ${st.caseNumber}: ${TC.artifactById(st.artifact)?.name}. ${st.players[viewer].hours} hours left.`,
      resume: () => setPaused(false),
      quit: () => { setPaused(false); setScreen('title'); setSheet(null); },
      quitLabel: 'Save and quit'
    });
  };
  const toTitle = () => { if (st && !st.over) saveGame(st, tab); setSheet(null); setScreen('title'); setTour(null); };

  // test hook (read-only): the browser tests use it to check what is on screen against the rules
  useEffect(() => { (window as any).__tc = { get st() { return stRef.current; }, get screen() { return screenRef.current; } }; }, []);

  /* ---------- screens ---------- */
  if (screen === 'title' || !st || !v) return (
    <>
      <TitleScreen name={profileName()} muted={muted} hasSave={!!loadGame()} onStart={start} onResume={resume} onHelp={() => setSheet('help')} onCareer={() => setSheet('career')} onMute={() => setMuted(sounds.toggleMute())} />
      <HelpSheet open={sheet === 'help'} onClose={() => setSheet(null)} />
      <CareerModal career={career} open={sheet === 'career'} onClose={() => setSheet(null)} />
    </>
  );

  const ad = advice(v, viewer);
  const race = st.players.length > 1;
  const msg = msgs[0];
  // one message at a time: a bot's beat first (it is happening now), then the queued notes, then the 💡 advice
  const line = bot ? { text: bot.text, tone: 'bot' as const } : msg ? { text: msg.text, tone: msg.tone } : hints ? ad : null;
  const TABS: [Tab, string, React.FC<{ className?: string }>][] = [['witnesses', 'Witnesses', Search], ['fly', 'Fly', Plane], ['warrant', 'Warrant', Stamp], ['notes', 'Notes', BookOpen]];
  const tabButton = (bottom: boolean) => TABS.map(([k, label, Icon]) => {
    const on = tab === k, me = v.players[viewer];
    const badge = k === 'notes' ? me.notes.length : k === 'warrant' && me.warrant ? '✓' : 0;
    return (
      <button key={k} type="button" role="tab" aria-selected={on} data-tour={`tab-${k}`} onClick={() => { sounds.play('click'); setTab(k); }}
        className={bottom ? `tabbtn flex-1 relative ${on ? 'text-brass-300' : 'text-ink-300'}` : `btn flex-1 relative ${on ? 'btn-brass' : 'btn-ghost border-0'}`}>
        <Icon className="w-5 h-5" />{label}
        {!!badge && <span className={`absolute ${bottom ? 'top-1 right-[calc(50%-24px)]' : 'top-1 right-2'} min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold flex items-center justify-center ${k === 'warrant' ? 'bg-moss-400 text-ink-950' : 'bg-brass-400 text-ink-950'}`}>{badge}</span>}
        {bottom && on && <span className="absolute top-0 inset-x-4 h-[3px] rounded-b bg-brass-400" />}
      </button>
    );
  });

  return (
    <div className="h-[100dvh] flex flex-col overflow-hidden">
      <Header st={v} me={viewer} spent={spent} onMenu={() => setSheet('menu')} onPause={pause} onWarrant={() => setTab('warrant')} />
      {race && (
        <div className="flex gap-1.5 px-2 py-1.5 bg-ink-900 border-b border-ink-700 overflow-x-auto" aria-label="Detectives in the race">
          {st.players.map((p, i) => (
            <button key={i} type="button" onClick={() => setInfoCard(infoCard === i ? null : i)}
              className={`chip shrink-0 min-h-[44px] border ${st.turn === i && !st.over ? 'border-brass-400 bg-ink-800' : 'border-ink-700 bg-ink-850'} ${p.status !== 'play' ? 'opacity-60' : ''}`}>
              <span className="w-3 h-3 rounded-full" style={{ background: RIVAL_COLORS[i % 4] }} />
              <span className="text-paper-50">{p.name}{p.bot ? '' : i === viewer && st.mode !== 'pass' ? ' (you)' : ''}</span>
              <span className="text-ink-300 font-normal"><span className="hidden sm:inline">{cityName(p.city)}, </span>{p.hours} h</span>
              {st.turn === i && !st.over && <Play className="w-3.5 h-3.5 text-brass-300" />}
            </button>
          ))}
        </div>
      )}
      {race && infoCard !== null && st.players[infoCard] && (
        <div className="px-3 py-2 bg-ink-850 border-b border-ink-700 text-[15px] text-ink-200 flex items-center justify-between gap-2 animate-fade-in" role="status">
          <span><b className="text-paper-50">{st.players[infoCard].name}</b>: stop {st.players[infoCard].at + 1} of {st.legs.length}, {(n => `${n} wrong flight${n === 1 ? '' : 's'}`)(st.players[infoCard].flights.filter(f => !f.ok).length)}. {intents(st, infoCard)}.</span>
          <button type="button" className="btn btn-ghost btn-icon border-0" onClick={() => setInfoCard(null)} aria-label="Close"><X className="w-4 h-4" /></button>
        </div>
      )}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row land:flex-row">
        <div className="relative shrink-0 h-[34dvh] min-h-[180px] lg:h-auto lg:flex-[1.3] land:h-auto land:flex-[1.05] flex" data-tour="map">
          <WorldMap st={v} me={viewer} className="flex-1" highlight={bot?.highlight || null} flight={bot?.flight || null}
            onPick={id => { if (!myTurn) return; sounds.play('click'); setTab('fly'); setAsk(id); }} />
        </div>
        <div className="flex-1 min-h-0 flex flex-col lg:max-w-[44rem] land:max-w-none lg:border-l land:border-l border-ink-700 bg-ink-950/40">
          {line && (
            <button type="button" data-tour="advice" aria-live="polite" onClick={() => { if (bot && botSkip.current) botSkip.current(); else if (msg) setMsgs(m => m.slice(1)); else if ((line as any).tab) setTab((line as any).tab); }}
              className={`flex items-start gap-2 text-left px-3 py-2 min-h-[48px] border-b text-[15px] leading-snug ${line.tone === 'warn' ? 'bg-wax-900/80 border-wax-600 text-wax-300' : line.tone === 'go' ? 'bg-moss-900/80 border-moss-700 text-moss-300' : line.tone === 'bot' ? 'bg-sea-700/30 border-sea-700 text-sea-300' : 'bg-ink-850 border-ink-700 text-paper-100'}`}>
              {line.tone === 'bot' ? <Users className="w-5 h-5 shrink-0 mt-0.5" /> : <Lightbulb className="w-5 h-5 shrink-0 mt-0.5 text-brass-300" />}
              <span className="flex-1"><span className="sr-only">💡 </span>{line.text}</span>
              {bot && <span className="btn btn-ghost text-sm min-h-[44px] py-1 shrink-0 -my-1"><FastForward className="w-4 h-4" />Skip</span>}
            </button>
          )}
          <div className="hidden lg:flex land:flex gap-1 p-1.5 border-b border-ink-700" role="tablist">{tabButton(false)}</div>
          <main ref={scrollRef} className="flex-1 overflow-y-auto p-3 land:p-2">
            {tab === 'witnesses' && <InvestigationHub st={v} me={viewer} myTurn={myTurn} justAsked={justAsked} onInterview={s => act({ t: 'interview', site: s })} onHint={(clue, tier) => act({ t: 'hint', clue, tier })}
              onRaid={() => act({ t: 'raid' })} onAtlas={q => { setQuery(q); setTab('notes'); }} onWarrantTab={() => setTab('warrant')} />}
            {tab === 'fly' && <TravelDepartures st={v} me={viewer} myTurn={myTurn} onAsk={id => setAsk(id)} onWitnesses={() => setTab('witnesses')} />}
            {tab === 'warrant' && <WarrantTerminal key={v.players[viewer].notes.length} st={v} me={viewer} onWarrant={id => act({ t: 'warrant', suspect: id })} />}
            {tab === 'notes' && <FieldResearchTerminal st={v} me={viewer} query={query} onQuery={setQuery} />}
          </main>
          <nav className="flex lg:hidden land:hidden border-t border-ink-700 bg-ink-900" role="tablist" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>{tabButton(true)}</nav>
        </div>
      </div>

      <FlightConfirm st={v} me={viewer} city={ask} onNo={() => setAsk(null)} onYes={() => { const id = ask!; setAsk(null); sounds.play('flight'); act({ t: 'fly', to: id }); }} />
      <TravelCinematicModal f={cine} fast={fast} onDone={onCineDone} />
      <CaseBriefingModal st={st} open={sheet === 'briefing'} started={started} onClose={closeBriefing} />
      <ArrestSceneModal st={st} me={viewer} open={sheet === 'result'} rank={career.rankTitle} onNext={nextCase} onTitle={() => { setSheet(null); setScreen('title'); }} onCareer={() => setSheet('career')} />
      <CareerModal career={career} open={sheet === 'career'} onClose={() => setSheet(st.over ? 'result' : null)} />
      <HelpSheet open={sheet === 'help'} onClose={() => setSheet(null)} onTour={() => { setSheet(null); setTour(0); setActed(v.players[viewer].visits.length >= 2); }} />
      <Sheet open={sheet === 'menu'} onClose={() => setSheet(null)} title="Menu">
        <div className="grid gap-2">
          <button type="button" className="btn btn-brass" onClick={() => setSheet(null)}><Play className="w-4 h-4" />Back to the case</button>
          <button type="button" className="btn btn-ghost" onClick={() => setSheet('help')}><HelpCircle className="w-4 h-4" />How to play</button>
          <button type="button" className="btn btn-ghost" onClick={() => { setSheet(null); setTour(0); setActed(v.players[viewer].visits.length >= 2); }}><Footprints className="w-4 h-4" />Show me around (the tour)</button>
          <button type="button" className="btn btn-ghost" onClick={() => setSheet('briefing')}><FileText className="w-4 h-4" />Case file</button>
          <button type="button" className="btn btn-ghost" onClick={() => setSheet('career')}><Award className="w-4 h-4" />Service record</button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-ghost" aria-pressed={!muted} onClick={() => setMuted(sounds.toggleMute())}>{muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}{muted ? 'Sound off' : 'Sound on'}</button>
            <button type="button" className="btn btn-ghost" aria-pressed={hints} onClick={() => { const n = !hints; setHints(n); ls.set('tc:advice', n ? 'on' : 'off'); }}><Lightbulb className="w-4 h-4" />{hints ? '💡 line on' : '💡 line off'}</button>
          </div>
          {race && <button type="button" className="btn btn-ghost" aria-pressed={fast} onClick={() => { const n = !fast; setFast(n); ls.set('tc:fastbots', n ? '1' : '0'); }}><FastForward className="w-4 h-4" />Fast bots: {fast ? 'on' : 'off'}</button>}
          <button type="button" className="btn btn-ghost" onClick={toTitle}><Home className="w-4 h-4" />Save and quit</button>
          <button type="button" className="btn btn-ghost text-wax-300" onClick={() => setSheet('end')}><X className="w-4 h-4" />End this case</button>
          {onShelf && <a className="btn btn-ghost" href="../../index.html" onClick={() => st && !st.over && saveGame(st, tab)}><ArrowLeft className="w-4 h-4" />Back to the Game Shelf</a>}
        </div>
      </Sheet>
      <Sheet open={sheet === 'end'} onClose={() => setSheet('menu')} title="End this case?">
        <p className="text-[15px] text-ink-200">The saved case will be thrown away and the thief gets away. You can start a new case from the main menu.</p>
        <div className="flex gap-2 mt-3">
          <button type="button" className="btn btn-ghost flex-1" onClick={() => setSheet('menu')}>Keep playing</button>
          <button type="button" className="btn btn-wax flex-1" onClick={() => { if (GameSave) GameSave.clearLocal(); setSheet(null); setScreen('title'); setSt(null); }}>End it</button>
        </div>
      </Sheet>
      {curtain !== null && st.players[curtain] && !st.over && (
        <div className="fixed inset-0 z-[80] bg-ink-950 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Pass the device">
          <div className="paper rounded-2xl p-5 max-w-sm w-full text-center space-y-3 animate-pop">
            <span className="w-4 h-4 rounded-full inline-block" style={{ background: RIVAL_COLORS[curtain % 4] }} />
            <h2 className="font-display text-3xl">Pass to {st.players[curtain].name}</h2>
            <p className="text-[15px] text-paper-700">Your notes stay secret: only {st.players[curtain].name} should look now. {st.players[curtain].name} is in {cityName(st.players[curtain].city)} with {st.players[curtain].hours} hours left.</p>
            <button type="button" className="btn btn-wax w-full text-lg" autoFocus onClick={() => { setCurtain(null); setLastViewer(curtain); setTabRaw('witnesses'); }}>I'm {st.players[curtain].name}: show my case</button>
          </div>
        </div>
      )}
      {tour !== null && <Tour step={tour} acted={acted} onStep={n => setTour(Math.max(0, n))} onEnd={endTour} setTab={t => setTab(t)} />}
    </div>
  );
}
