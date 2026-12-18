// Frame Job: the screens. React 19, bundled by esbuild into ui.js (React included; no CDN).
// The rules are engine.js (FJ), the bots bots.js (FJBots), the explanations help.js (FJHelp): plain scripts loaded first.
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Board, HOME, Cam } from './board';
import { ArtPic } from './artpics';
import { HallArt } from './hall';
import { sounds, unlockSound } from './sound';
import { confetti } from './confetti';
import * as I from './icons';

declare const FJ: any, FJBots: any, FJHelp: any, GameNet: any, GameSave: any;
const D = FJ.D, R = FJ.R;
type Side = 'thief' | 'det';
type Mode = 'bots' | 'pass' | 'online';
const sideOfPid = (pid: number): Side => (pid === 0 ? 'thief' : 'det');
const store = {
  get(k: string, d: any) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k: string, v: any) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage off */ } }
};
const inShelf = /\/games\//.test(location.pathname);
const PREFIX = (window as any).GAME_CONFIG?.prefix || 'fj';
function profile() { const p = store.get('arcade:profile', null); return p && p.name ? p : { name: '', pet: '' }; }
function cid() { try { return GameNet.clientId(false); } catch (e) { return 'me'; } }
const rid = () => Math.random().toString(36).slice(2, 10);

// ---------------------------------------------------------------- the app
type Game = { mode: Mode; human: Side | 'both'; names: { thief: string; det: string }; real: any };
type Beat = { text?: string; side?: string; dur: number; run?: () => void; sound?: () => void };

function App() {
  const [screen, setScreen] = useState<'title' | 'game'>('title');
  const [shown, setShown] = useState<any>(null);
  const [anim, setAnim] = useState<{ dets?: number[]; thief?: number | null; path?: number[]; flash?: any; camView?: Set<number> | null; active?: number | null }>({});
  const [news, setNews] = useState<string>('');
  const [paused, setPaused] = useState(false);
  const [curtain, setCurtain] = useState<Side | null>(null);
  const [view, setView] = useState<Side | null>(null); // pass-and-play: the side that is looking now
  const [modal, setModal] = useState<null | { k: string; [x: string]: any }>(null);
  const [cam, setCam] = useState<Cam>(HOME);
  const [busy, setBusy] = useState(false);
  const [dartPick, setDartPick] = useState(false);
  const [card, setCard] = useState<null | { i: number }>(null);
  const [hint, setHint] = useState<number | null>(null);
  const [advOpen, setAdvOpen] = useState(false);
  const [tour, setTour] = useState<null | { side: Side; step: number }>(null);
  const [opts, setOpts] = useState(() => store.get('fj:opts', { fast: false, sound: true, advice: true }));
  const [room, setRoom] = useState<any>(null);
  const [doc, setDoc] = useState<any>(null);
  const [, force] = useState(0);
  const C = useRef<any>({ game: null as Game | null, queue: [] as any[], playing: false, lastPub: 0, lastSec: 0, skip: false, timer: 0, posted: false, seen: {} as any, mySeat: null as Side | null });
  useEffect(() => { store.set('fj:opts', opts); sounds.muted = !opts.sound; }, [opts]);
  // the kit's safety net: also save every 10 s while the page is open, and the moment it is hidden (saveLocal after
  // every move is the main save; this catches anything between)
  useEffect(() => {
    if (typeof GameSave.autosave !== 'function') return;
    const auto = GameSave.autosave(() => { const g = C.current.game as Game | null; return g && g.mode !== 'online' && g.real && !g.real.over ? { v: 1, mode: g.mode, human: g.human, names: g.names, game: g.real } : null; },
      (p: any) => ({ label: p.mode === 'bots' ? `You're the ${p.human === 'thief' ? 'thief' : 'detectives'}` : 'One device', detail: `vs ${p.mode === 'bots' ? 'bots' : 'a friend'}, round ${p.game.round} of ${p.game.opt.rounds}` }));
    return () => auto && auto.stop();
  }, []);

  const game: Game | null = C.current.game;
  const mode: Mode | null = game ? game.mode : null;
  // which side this screen shows
  const viewSide: Side | null = !game ? null : game.mode === 'bots' ? (game.human as Side) : game.mode === 'online' ? C.current.mySeat : view;
  const isPausedNow = () => !!C.current.paused || !!(C.current.game?.mode === 'online' && C.current.doc?.paused);

  // ---------- applying actions ----------
  const holdsSecret = (g: Game | null) => !!g && (g.mode !== 'online' || C.current.holder);
  function seatIsBot(g: Game, side: Side) {
    if (g.mode === 'bots') return g.human !== side;
    if (g.mode === 'pass') return false;
    const d = C.current.doc; const s = d && d.seats && d.seats.find((x: any) => x.side === side); return !s || !!s.bot;
  }
  function act(pid: number, a: any) {
    const g = C.current.game as Game; if (!g || isPausedNow()) return false;
    if (g.mode === 'online') { onlineAct(pid, a); return true; }
    const err = FJ.check(g.real, pid, a);
    if (err) { say(err); return false; }
    g.real = FJ.apply(g.real, pid, a);
    if (tour && FJHelp.TOUR[tour.side][tour.step]?.wait === 'act' && pid !== 0 === (tour.side === 'det')) setTour(null);
    pushState(g.real); saveLocal();
    return true;
  }
  function saveLocal() {
    const g = C.current.game as Game; if (!g || g.mode === 'online') return;
    if (g.real.over) { GameSave.clearLocal(); return; }
    const t = g.real;
    GameSave.saveLocal({ v: 1, mode: g.mode, human: g.human, names: g.names, game: t }, { label: g.mode === 'bots' ? `You're the ${g.human === 'thief' ? 'thief' : 'detectives'}` : 'One device', detail: `vs ${g.mode === 'bots' ? 'bots' : 'a friend'}, round ${t.round} of ${t.opt.rounds}` });
  }
  const say = (t: string) => { setNews(t); };

  // ---------- the beat player: every change is shown step by step ----------
  function pushState(st: any) { C.current.queue.push(st); if (!C.current.playing) playNext(); }
  function beatsFor(prev: any, st: any, side: Side | null): Beat[] {
    const out: Beat[] = [], fast = opts.fast, F = (ms: number) => (C.current.skip ? 0 : fast ? ms * 0.45 : ms);
    const pub = st.fx.filter((e: any) => e.q > C.current.lastPub);
    const sec = side === 'thief' && st.secret ? st.secret.fx.filter((e: any) => e.q > C.current.lastSec) : [];
    const all = pub.map((e: any) => ({ e, s: false })).concat(sec.map((e: any) => ({ e, s: true }))).sort((a: any, b: any) => a.e.v - b.e.v || (a.s ? 1 : 0) - (b.s ? 1 : 0));
    let dets = (prev || st).dets.map((d: any) => d.y * 12 + d.x);
    const g = C.current.game as Game;
    for (const { e } of all) {
      const nm = (k: number) => D.DETECTIVES[k].name;
      switch (e.k) {
        case 'roll': out.push({ text: `${nm(e.d)} rolls… ${e.n} and ${FJ.FACE_NAME[e.face]}.`, dur: F(1000), sound: () => sounds.playDiceRoll(), run: () => setModal(m => (m && m.k !== 'dice' ? m : { k: 'dice', n: e.n, face: e.face, d: e.d })) }); out.push({ dur: 0, run: () => setModal(m => (m && m.k === 'dice' ? null : m)) }); break;
        case 'dmove': {
          const path = e.path.slice(), k = e.d, mine = g.mode !== 'bots' ? false : g.human === 'det';
          out.push({ text: `${nm(k)} heads ${FJHelp.where(path[path.length - 1]).replace('in the', 'into the').replace('into the hallways', 'down the hallway')}.`, dur: F(mine ? 250 : 800), run: () => setAnim(a => ({ ...a, active: k, path })) });
          for (let s = 1; s < path.length; s++) { const at = path[s]; out.push({ dur: F(mine ? 150 : 240), sound: () => sounds.playFootstep(false), run: () => { dets = dets.slice(); dets[k] = at; const dd = dets; setAnim(a => ({ ...a, dets: dd })); } }); }
          out.push({ dur: 0, run: () => setAnim(a => ({ ...a, path: [] })) });
          break;
        }
        case 'tmove': {
          const path = e.path.slice();
          if (path.length === 1) { out.push({ dur: 0, run: () => setAnim(a => ({ ...a, thief: path[0] })) }); break; }
          const watch = g.mode !== 'bots' || g.human === 'det' ? 300 : 120;
          out.push({ dur: F(watch), run: () => setAnim(a => ({ ...a, path })) });
          for (let s = 1; s < path.length; s++) { const at = path[s]; out.push({ dur: F(170), sound: () => sounds.playFootstep(true), run: () => setAnim(a => ({ ...a, thief: at })) }); }
          out.push({ dur: 0, run: () => setAnim(a => ({ ...a, path: [] })) });
          break;
        }
        case 'camask': out.push({ text: `Checking camera ${e.n + 1}…`, dur: F(700), sound: () => sounds.playCameraServo(), run: () => setAnim(a => ({ ...a, camView: camViewSet(st, e.n) })) }); break;
        case 'res': {
          const flash = e.kind === 'sniff' ? { i: e.i, kind: e.near ? 'sniffyes' : 'sniff' } : e.kind === 'uv' ? { i: e.i, kind: 'uv' } : e.caught ? { i: e.i, kind: 'caught' } : null;
          out.push({ text: e.text, dur: F(e.kind === 'land' && !e.caught ? 0 : 1300), sound: () => (e.kind === 'sniff' ? sounds.playDogBark() : e.kind === 'uv' ? sounds.playUVScanner() : e.caught ? sounds.playCaptured() : null), run: () => setAnim(a => ({ ...a, flash, camView: e.kind === 'cam' && e.n !== undefined ? camViewSet(st, e.n) : a.camView })) });
          out.push({ dur: 0, run: () => setAnim(a => ({ ...a, flash: null, camView: null })) });
          break;
        }
        case 'spot': out.push({ text: e.by >= 0 ? `${nm(e.by)} spotted the thief!` : `Camera ${-e.by} spotted the thief!`, dur: F(1400), sound: () => sounds.playAlarm(), run: () => setAnim(a => ({ ...a, flash: { i: e.i, kind: 'spot' } })) }); out.push({ dur: 0, run: () => setAnim(a => ({ ...a, flash: null, camView: null })) }); break;
        case 'cut': out.push({ text: `Alarm! Someone is cutting ${D.CATALOG[st.art[e.a].c].title} out of its frame.`, dur: F(1300), sound: () => sounds.playAlarm(), run: () => setAnim(a => ({ ...a, flash: { i: e.i, kind: 'spot' } })) }); out.push({ dur: 0, run: () => setAnim(a => ({ ...a, flash: null })) }); break;
        case 'qcut': out.push({ text: `You start cutting ${D.CATALOG[st.art[e.a].c].title} out, quietly. It comes free next turn.`, dur: F(1100), run: () => setAnim(a => ({ ...a, flash: { i: e.i, kind: 'steal' } })) }); out.push({ dur: 0, run: () => setAnim(a => ({ ...a, flash: null })) }); break;
        case 'steal': out.push({ text: `Alarm! ${D.CATALOG[st.art[e.a].c].title} is gone, and the thief has already slipped away from the frame.`, dur: F(1300), sound: () => sounds.playPaintingStolen(), run: () => setAnim(a => ({ ...a, flash: { i: e.i, kind: 'steal' } })) }); out.push({ dur: 0, run: () => setAnim(a => ({ ...a, flash: null })) }); break;
        case 'smoke': out.push({ text: 'A smoke bomb! That square is hidden for 3 turns.', dur: F(1000), sound: () => sounds.playSmokeBomb() }); break;
        case 'power': out.push({ text: 'The lights go out! Cameras and sensors are off for 3 turns.', dur: F(1200), sound: () => sounds.playWireCut() }); break;
        case 'dart': out.push({ text: `Thwip! ${nm(e.d)} is hit by a sleep dart.`, dur: F(1200), sound: () => { sounds.playDart(); setTimeout(() => sounds.playSnore(), 350); }, run: () => setAnim(a => ({ ...a, active: e.d })) }); break;
        case 'sprint': out.push({ text: 'Running footsteps echo through the halls…', dur: F(800), sound: () => sounds.playFootstep(true) }); break;
        case 'abandon': out.push({ text: 'The thief walked away from a half-cut piece.', dur: F(900) }); break;
        case 'skip': out.push({ text: `${nm(e.d)} is snoring and misses this turn.`, dur: F(1100), sound: () => sounds.playSnore() }); break;
        case 'enter': out.push({ text: 'The thief is inside! Nobody saw where.', dur: F(900) }); break;
        case 'snip': out.push({ text: `You snipped camera ${e.n + 1}.`, dur: F(700), sound: () => sounds.playWireCut() }); break;
        case 'pick': out.push({ text: 'Click. The lock is open.', dur: F(700), sound: () => sounds.playWireCut() }); break;
        case 'peek': out.push({ text: `This ${D.EXITS[e.e].win ? 'window' : 'door'} is ${e.locked ? 'locked' : 'unlocked'}.`, dur: F(700) }); break;
        case 'escape': out.push({ text: 'The thief slips out into the night!', dur: F(1200), sound: () => sounds.playVictory() }); break;
        case 'turn': out.push({ text: e.side === 'det' ? `${D.DETECTIVES[e.d].short} steps up.` : side === 'thief' ? 'Your move. Nobody can see you.' : 'The thief is sneaking somewhere…', dur: F(e.side === 'det' ? 500 : 300), run: () => setAnim(a => ({ ...a, active: e.side === 'det' ? e.d : null })) }); break;
      }
    }
    return out;
  }
  function camViewSet(st: any, n: number) { const s = new Set<number>(); for (const i of FJ.WALK) if (FJ.man([i % 12, (i / 12) | 0], [FJ.CAM_I[n] % 12, (FJ.CAM_I[n] / 12) | 0]) <= R.camRange && FJ.los(st, FJ.CAM_I[n], i)) s.add(i); return s; }
  function playNext() {
    const c = C.current, st = c.queue.shift();
    if (!st) { c.playing = false; setBusy(false); c.skip = c.skip && !humanTurn(); afterBeats(); return; }
    c.playing = true; setBusy(true);
    const side = currentViewSide();
    const beats = beatsFor(c.prevShown, st, side);
    c.lastPub = st.fx.length ? st.fx[st.fx.length - 1].q : c.lastPub;
    if (side === 'thief' && st.secret && st.secret.fx.length) c.lastSec = st.secret.fx[st.secret.fx.length - 1].q;
    let k = 0;
    const step = () => {
      if (k >= beats.length) { c.prevShown = st; setShown(st); setAnim({}); setTimeout(playNext, 0); return; }
      const b = beats[k++];
      try { b.run && b.run(); if (b.text) setNews(b.text); if (b.sound && !c.skip) b.sound(); } catch (e) { console.error(e); }
      c.timer = window.setTimeout(step, c.skip ? 0 : b.dur);
    };
    // the stable parts (art, smoke, counters) show at once; pawns follow the beats
    setShown((old: any) => ({ ...st, __pawnsFrom: old }));
    step();
  }
  const currentViewSide = (): Side | null => { const g = C.current.game as Game; if (!g) return null; return g.mode === 'bots' ? (g.human as Side) : g.mode === 'online' ? C.current.mySeat : C.current.view; };
  function humanTurn() {
    const g = C.current.game as Game; if (!g || !g.real || g.real.over) return false;
    const pid = FJ.actor(g.real); if (g.real.ask) return false;
    const side = sideOfPid(pid); return !seatIsBot(g, side) && (g.mode !== 'online' || C.current.mySeat === side);
  }

  // ---------- after the beats: the curtain, the bots, the end ----------
  function afterBeats() {
    const g = C.current.game as Game; if (!g) return;
    const st = g.real;
    if (st.over) { finish(); return; }
    if (g.mode === 'pass' && !st.ask) {
      const want = sideOfPid(FJ.actor(st));
      if (C.current.view !== want) { setCurtain(want); return; }
    }
    schedule();
  }
  function schedule() {
    const c = C.current, g = c.game as Game; clearTimeout(c.botT);
    if (!g || c.playing || isPausedNow() || g.real.over) return;
    const st = g.real;
    if (st.ask) { // the thief's device answers the detectives' question at once
      if (holdsSecret(g)) c.botT = window.setTimeout(() => { if (C.current.game === g && !isPausedNow()) act(0, { t: 'answer' }); }, opts.fast || c.skip ? 60 : 250);
      return;
    }
    const pid = FJ.actor(st), side = sideOfPid(pid);
    if (!seatIsBot(g, side)) return;
    if (g.mode === 'online' && !(c.doc && c.doc.host === c.me)) return; // the host runs the bots
    if (side === 'thief' && !holdsSecret(g) && st.phase !== 'enter') return;
    c.botT = window.setTimeout(() => {
      const gg = C.current.game as Game; if (gg !== g) return;
      const s2 = gg.real;
      if (s2 !== st || isPausedNow()) return schedule();
      const a = FJBots.botAction(s2, pid);
      act(pid, a);
    }, c.skip ? 30 : opts.fast ? 300 : 650);
  }
  useEffect(() => { if (!busy) schedule(); }, [busy, paused, doc]);

  function finish() {
    const g = C.current.game as Game, st = g.real;
    if (g.mode !== 'online') GameSave.clearLocal(); else if (C.current.room) GameSave.forgetRoom(C.current.room.code);
    const winSide: Side = st.over.win === 'thief' ? 'thief' : 'det';
    const humanWon = g.mode === 'bots' ? g.human === winSide : g.mode === 'online' ? C.current.mySeat === winSide : true;
    if (humanWon) confetti();
    if (st.over.win === 'thief') sounds.playVictory(); else sounds.playCaptured();
    postResult();
    setModal({ k: 'over' });
  }
  function postResult() {
    const c = C.current, g = c.game as Game, st = g.real; if (c.posted) return; c.posted = true;
    const me = cid(), prof = profile(), win = st.over.win;
    const players: any[] = [];
    const add = (side: Side, name: string, bot: boolean, local: boolean, pcid: string) => players.push({ name, cid: pcid, bot, local, place: win === side ? 1 : 2, won: win === side, score: side === 'thief' ? st.th.bag.length : (win === 'det' ? 1 : 0) });
    if (g.mode === 'bots') { add('thief', g.human === 'thief' ? prof.name || 'You' : 'Thief bot', g.human !== 'thief', g.human === 'thief', g.human === 'thief' ? me : 'bot-thief'); add('det', g.human === 'det' ? prof.name || 'You' : 'Detective bots', g.human !== 'det', g.human === 'det', g.human === 'det' ? me : 'bot-det'); }
    else if (g.mode === 'pass') { add('thief', g.names.thief || 'Thief', false, true, me + ':t'); add('det', g.names.det || 'Detectives', false, true, me + ':d'); }
    else for (const s of (c.doc?.seats || [])) add(s.side, s.name, !!s.bot, s.cid === me, s.cid || 'bot-' + s.side);
    const detail = { type: 'arcade:result', v: 1, game: 'frame-job', matchId: `${g.mode === 'online' && c.room ? c.room.code : 'local'}-${st.bs}`, mode: g.mode, rounds: st.round, players };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }

  // ---------- starting games ----------
  function begin(g: Game, resume = false) {
    const c = C.current; clearTimeout(c.botT); clearTimeout(c.timer);
    c.game = g; c.queue = []; c.playing = false; c.posted = false; c.skip = false; c.prevShown = null;
    c.lastPub = resume ? (g.real.fx.length ? g.real.fx[g.real.fx.length - 1].q : 0) : 0;
    c.lastSec = resume && g.real.secret && g.real.secret.fx.length ? g.real.secret.fx[g.real.secret.fx.length - 1].q : 0;
    const first: Side = sideOfPid(Math.max(0, FJ.actor(g.real)));
    c.view = null; c.paused = false; setView(null); setCurtain(null); setModal(null); setPaused(false); setCam(HOME); setAnim({}); setCard(null);
    c.prevShown = g.real; setShown(g.real); setScreen('game'); setNews(resume ? 'Welcome back. The game goes on where you left it.' : 'The museum is closed for the night…');
    const side = g.mode === 'bots' ? (g.human as Side) : g.mode === 'online' ? c.mySeat : null;
    if (side && !store.get('fj:tour:' + side, false)) setTimeout(() => setTour({ side, step: 0 }), 600);
    if (g.mode === 'pass') setCurtain(first);
    if (!resume && g.mode !== 'online') saveLocal();
    setTimeout(() => schedule(), 50);
    force(x => x + 1);
  }
  function newLocal(m: Mode, human: Side | 'both', names?: any) {
    if (GameSave.loadLocal() && !confirm('You have a saved game on this device. A new one replaces it.')) return;
    const seed = (Math.random() * 1e9) | 0;
    begin({ mode: m, human, names: names || { thief: 'Thief', det: 'Detectives' }, real: FJ.newGame(seed) });
  }
  function resumeLocal(p: any) {
    if (!p || !p.game) return;
    begin({ mode: p.mode, human: p.human, names: p.names || { thief: 'Thief', det: 'Detectives' }, real: p.game }, true);
  }

  // ---------- online rooms (net.js); the thief's secret stays on his device ----------
  const secKey = (code: string) => 'fj:sec:' + code;
  function loadSecret(code: string, g: any) {
    const v = store.get(secKey(code), null); if (!v || !g || v.gid !== C.current.doc?.gid) return null;
    const ok = (v.list || []).filter((x: any) => x.v <= g.v).sort((a: any, b: any) => b.v - a.v)[0];
    return ok ? ok.secret : null;
  }
  function saveSecret(code: string, gid: string, v: number, secret: any) {
    const old = store.get(secKey(code), null), list = old && old.gid === gid ? old.list : [];
    store.set(secKey(code), { gid, list: [{ v, secret }].concat(list.filter((x: any) => x.v !== v)).slice(0, 6) });
  }
  function dropSecret(code: string, v: number) { const old = store.get(secKey(code), null); if (old) store.set(secKey(code), { gid: old.gid, list: old.list.filter((x: any) => x.v !== v) }); }
  function onDoc(d: any) {
    const c = C.current; c.doc = d; setDoc(d);
    if (!d) return;
    const me = c.me, mine = (d.seats || []).find((s: any) => s.cid === me && !s.bot);
    c.mySeat = mine ? mine.side : null;
    const thiefSeat = (d.seats || []).find((s: any) => s.side === 'thief');
    c.holder = !!(thiefSeat && ((!thiefSeat.bot && thiefSeat.cid === me) || (thiefSeat.bot && d.host === me)));
    if (d.paused) { if (!GameSave.isPausedOpen()) GameSave.pauseSheet({ title: d.paused.cid === me ? 'You paused the game' : `Paused by ${d.paused.by}`, text: 'Nobody can move until someone taps Resume.', resume: () => { C.current.room && C.current.room.edit((x: any) => { x.paused = null; }); }, quit: () => leaveRoom(false), quitLabel: 'Leave for now' }); }
    else if (GameSave.isPausedOpen() && c.onlinePaused) GameSave.closePause();
    c.onlinePaused = !!d.paused;
    if (d.status === 'play' && d.game) {
      if (!c.game || c.game.mode !== 'online' || c.gid !== d.gid) {
        c.gid = d.gid; c.game = { mode: 'online', human: c.mySeat || 'det', names: { thief: '', det: '' }, real: null };
        c.game.real = merge(d); begin(c.game, false); c.lastPub = 0;
      } else {
        const g = merge(d); if (g.v !== c.game.real.v || !!g.ask !== !!c.game.real.ask || !!g.secret !== !!c.game.real.secret) { c.game.real = g; pushState(g); }
      }
      if (!d.game.over) GameSave.rememberRoom(c.room.code, { label: `${c.mySeat === 'thief' ? 'You\'re the thief' : 'You\'re the detectives'}`, detail: `round ${d.game.round} of ${d.game.opt.rounds}` });
      schedule();
    }
    force(x => x + 1);
  }
  function merge(d: any) { const s = C.current.holder ? loadSecret(C.current.room.code, d.game) : null; const g = JSON.parse(JSON.stringify(d.game)); g.secret = s; return g; }
  async function onlineAct(pid: number, a: any) {
    const c = C.current, r = c.room; if (!r) return;
    let newSec: any = null, newV = 0;
    const ok = await r.edit((d: any) => {
      if (d.paused || !d.game || d.gid !== c.gid) return false;
      const full = JSON.parse(JSON.stringify(d.game)); full.secret = c.holder ? loadSecret(r.code, d.game) : null;
      if (FJ.check(full, pid, a)) return false;
      if (pid === 0 && a.t === 'enter' && !c.holder) return false;
      const n = FJ.apply(full, pid, a);
      newSec = n.secret; newV = n.v;
      if (newSec && c.holder) saveSecret(r.code, c.gid, newV, newSec); // before the room tells this screen about the write
      d.game = FJ.strip(n);
    });
    if (!ok && newSec && c.holder) dropSecret(r.code, newV);
    if (ok) { c.room.refresh(); onDoc(c.room.doc); }
  }
  function openRoom(code: string, create: { side: Side } | null) {
    const c = C.current, adapter = GameNet.detect();
    c.me = GameNet.clientId(adapter.kind === 'local');
    if (c.room) c.room.stop();
    const r = GameNet.Room(adapter, code, (d: any) => onDoc(d));
    c.room = r; setRoom(r);
    const prof = profile(), name = prof.name || 'Player';
    r.edit((d: any) => {
      d.seats = d.seats || [];
      if (d.seats.some((s: any) => s.cid === c.me && !s.bot)) return undefined; // already seated (rejoining)
      if (create && !d.seats.length) { d.host = c.me; d.seats = [{ side: create.side, cid: c.me, name, bot: false }, { side: create.side === 'thief' ? 'det' : 'thief', cid: null, name: 'Open seat', bot: false, open: true }]; return undefined; }
      const open = d.seats.find((s: any) => s.open);
      if (open && d.status === 'lobby') { open.cid = c.me; open.name = name; open.open = false; open.bot = false; return undefined; }
      return false;
    }).then(() => r.start(1500));
  }
  function leaveRoom(forGood: boolean) {
    const c = C.current; GameSave.closePause();
    if (c.room) { if (forGood) GameSave.forgetRoom(c.room.code); c.room.stop(); }
    c.room = null; setRoom(null); c.doc = null; setDoc(null); c.game = null; setScreen('title');
  }

  // ---------- pause and menu ----------
  function pause() {
    const g = C.current.game as Game; if (!g) return;
    if (g.mode === 'online') { C.current.room.edit((d: any) => { d.paused = { by: profile().name || 'Someone', cid: C.current.me, at: Date.now() }; }); return; }
    clearTimeout(C.current.botT); C.current.paused = true; setPaused(true); saveLocal(); GameSave.flush();
    GameSave.pauseSheet({ title: 'Paused', text: 'Your game is saved. The bots wait for you.', resume: () => { C.current.paused = false; setPaused(false); }, quit: () => { C.current.game = null; C.current.paused = false; clearTimeout(C.current.botT); setPaused(false); setScreen('title'); } });
  }
  function endGame() {
    const g = C.current.game as Game; if (!g) return;
    if (g.mode === 'online') { if (confirm('Leave this game for good?')) leaveRoom(true); return; }
    if (!confirm('End this game? The save is thrown away.')) return;
    GameSave.clearLocal(); C.current.game = null; setModal(null); setScreen('title');
  }

  // read-only window for the browser tests (they still play through the real buttons)
  (window as any).__fj = { real: () => C.current.game?.real, busy: () => C.current.playing, mode: () => C.current.game?.mode, side: () => currentViewSide(), doc: () => C.current.doc };
  // ---------- what the board shows ----------
  const st = shown;
  const g = game;
  let board: any = null;
  if (st && g) {
    const side = viewSide;
    const real = g.real;
    const showThief = side === 'thief' && st.secret;
    const pid = real ? FJ.actor(real) : -1;
    const canAct = !busy && !isPausedNow() && !!real && !real.over && !real.ask && !curtain && !modalBlocks(modal) && side === sideOfPid(pid) && !seatIsBot(g, sideOfPid(pid));
    const moves = new Set<number>();
    if (canAct && pid === 0 && real.phase === 'thief' && real.secret) for (const i of FJ.reach(real, real.secret.pos, FJ.thiefLeft(real), 'thief')) moves.add(i);
    if (canAct && pid > 0 && real.dt && real.dt.roll && real.dt.left > 0) for (const i of FJ.reach(real, real.dets[pid - 1].y * 12 + real.dets[pid - 1].x, real.dt.left, 'det')) moves.add(i);
    const danger = new Map<number, number>();
    if (side === 'thief' && st.phase !== 'enter') { const it = FJHelp.intents(FJ.strip(st)); if (it) for (const q of it.squares) danger.set(q.i, q.p); }
    const detsAt = anim.dets || st.dets.map((d: any) => d.y * 12 + d.x);
    board = { side, showThief, canAct, pid, moves, danger, detsAt };
  }
  function modalBlocks(m: any) { return !!m && m.k !== 'dice'; }

  function tapSquare(i: number) {
    const gg = C.current.game as Game; if (!gg || !board) return;
    const real = gg.real; setHint(null);
    if (dartPick) { setDartPick(false); }
    if (board.canAct && real.phase === 'enter' && FJ.EXIT_AT[i] !== undefined) { act(0, { t: 'enter', exit: FJ.EXIT_AT[i], salt: (Math.random() * 1e9) | 0 }); return; }
    if (board.canAct && board.moves.has(i)) { setCard(null); act(board.pid, { t: 'move', to: i }); return; }
    const k = board.detsAt.indexOf(i);
    if (dartPick && k >= 0) { act(0, { t: 'dart', d: k }); return; }
    showCard(i);
  }
  // the tap (or hover) card for any square: what is there, who can reach it, what the clues say
  function showCard(i: number | null) { setCard(i === null ? null : { i }); }
  function tapArt(k: number) { const a = shown.art[k]; if (board?.canAct && board.moves.has(a.i)) { act(board.pid, { t: 'move', to: a.i }); return; } setModal({ k: 'art', a: k }); }

  // ---------- title screen ----------
  const titleEl = <Title visible={screen === 'title'} onBots={(s: Side) => newLocal('bots', s)} onPass={(names: any) => newLocal('pass', 'both', names)}
    onCreate={(s: Side) => openRoom(GameNet.newCode(), { side: s })} onJoin={(code: string) => openRoom(code, null)} room={room} doc={doc} me={C.current.me}
    onStartRoom={() => room.edit((d: any) => { if (d.host !== C.current.me) return false; d.seats.forEach((s: any) => { if (s.open) { s.open = false; s.bot = true; s.name = s.side === 'thief' ? 'Thief bot' : 'Detective bots'; s.cid = null; } }); d.status = 'play'; d.open = false; d.gid = rid(); d.game = FJ.newGame((Math.random() * 1e9) | 0); d.paused = null; })}
    onLeave={() => leaveRoom(true)} onHow={() => setModal({ k: 'how' })} onResume={resumeLocal} onRejoin={(code: string) => openRoom(code, null)} />;

  return (
    <>
      {titleEl}
      {screen === 'game' && st && g && board && (
        <GameScreen {...{ st, g, board, anim, news, busy, opts, setOpts, cam, setCam, card, setCard, hint, setHint, advOpen, setAdvOpen, dartPick, setDartPick, tour, setTour, modal, setModal }}
          act={act} pause={pause} endGame={endGame} tapSquare={tapSquare} hoverSquare={(i: number | null) => { if (matchMedia('(hover: hover)').matches) showCard(i); }} tapArt={tapArt} skip={() => { C.current.skip = true; clearTimeout(C.current.timer); if (C.current.playing) playNext(); }}
          quit={() => { const gg = C.current.game as Game; if (gg.mode === 'online') leaveRoom(false); else { saveLocal(); GameSave.flush(); C.current.game = null; setScreen('title'); } }}
          again={(swap: boolean) => { const gg = C.current.game as Game; setModal(null); if (gg.mode === 'online') { leaveRoom(true); return; } const h = gg.mode === 'bots' ? (swap ? (gg.human === 'thief' ? 'det' : 'thief') : gg.human) : 'both'; begin({ ...gg, human: h as any, real: FJ.newGame((Math.random() * 1e9) | 0) }); }}
          toTitle={() => { const gg = C.current.game as Game; setModal(null); if (gg?.mode === 'online') leaveRoom(true); else { C.current.game = null; setScreen('title'); } }}
          seatIsBot={(s: Side) => seatIsBot(g, s)} />
      )}
      {curtain && g && <Curtain side={curtain} st={g.real} names={g.names} seen={C.current.seen} onGo={() => { C.current.view = curtain; C.current.seen[curtain] = g.real.log.length; setView(curtain); setCurtain(null); if (!store.get('fj:tour:' + curtain, false)) setTour({ side: curtain, step: 0 }); setTimeout(() => schedule(), 30); }} />}
      {modal && modal.k === 'how' && <HowTo onClose={() => setModal(null)} onTour={screen === 'game' && viewSide ? () => { setModal(null); setTour({ side: viewSide, step: 0 }); } : null} />}
    </>
  );
}

// ---------------------------------------------------------------- the title screen
function Title(p: any) {
  const [tab, setTab] = useState<'bots' | 'pass' | 'online'>('bots');
  const [name, setName] = useState(() => profile().name || '');
  const [code, setCode] = useState('');
  const [names, setNames] = useState({ thief: '', det: '' });
  const contRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (contRef.current) { const cont = GameSave.mountContinue(contRef.current, { local: (s: any) => p.onResume(s.payload), room: (c: string) => { setTab('online'); p.onRejoin(c); } }); (window as any).__fjCont = cont; } if (GameSave.wantsResume()) { const s = GameSave.loadLocal(); if (s) p.onResume(s.payload); } }, []);
  useEffect(() => { if (p.visible && (window as any).__fjCont) (window as any).__fjCont.render(); }, [p.visible]);
  const saveName = (v: string) => { setName(v); const pr = profile(); store.set('arcade:profile', { ...pr, name: v.slice(0, 20) }); };
  const d = p.doc, inRoom = !!p.room;
  return (
    <div className="title" style={{ display: p.visible ? '' : 'none' }}>
      <HallArt className="title-bg" />
      <div className="title-inner">
        {inShelf && <a className="backlink" href="../../index.html">← Game Shelf</a>}
        <header className="title-head">
          <h1>Frame Job</h1>
          <p>A museum heist of hidden moves. One player is an invisible art thief; the others are the detectives on the night shift.</p>
          <p className="by">A game by Andy Mattick</p>
        </header>
        <div className="panel-card" ref={contRef}></div>
        <div className="panel-card">
          <label className="field"><span>Name</span><input value={name} onChange={e => saveName(e.target.value)} placeholder="Your name" maxLength={20} /></label>
          <div className="tabs" role="tablist">
            {(['bots', 'pass', 'online'] as const).map(t => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t === 'bots' ? 'Vs bots' : t === 'pass' ? 'One device' : 'Online'}</button>)}
          </div>
          {tab === 'bots' && <div className="choose">
            <button className="side-card thief" onClick={() => p.onBots('thief')}><b>Play the thief</b><small>Sneak in unseen, take 3 pieces, get out before dawn.</small></button>
            <button className="side-card det" onClick={() => p.onBots('det')}><b>Play the detectives</b><small>Three detectives, cameras and a dog. Find the thief you can't see.</small></button>
          </div>}
          {tab === 'pass' && <div className="choose col">
            <p className="note">Two players share this device. A curtain hides the thief's moves while the detectives play.</p>
            <label className="field"><span>Thief</span><input value={names.thief} onChange={e => setNames({ ...names, thief: e.target.value })} placeholder="Thief's name" maxLength={20} /></label>
            <label className="field"><span>Detectives</span><input value={names.det} onChange={e => setNames({ ...names, det: e.target.value })} placeholder="Detectives' name" maxLength={20} /></label>
            <button className="btn go big" onClick={() => p.onPass({ thief: names.thief.trim(), det: names.det.trim() })}>Start on this device</button>
          </div>}
          <div style={{ display: tab === 'online' ? '' : 'none' }}>
            <div id="onlineStart" style={{ display: inRoom ? 'none' : '' }}>
              <p className="note">Make a room and send the code to a friend. You can each be on your own phone.</p>
              <div className="choose">
                <button className="side-card thief" onClick={() => p.onCreate('thief')}><b>New room: I'm the thief</b><small>Your square stays on your device only.</small></button>
                <button className="side-card det" onClick={() => p.onCreate('det')}><b>New room: we're the detectives</b><small>A friend (or a bot) plays the thief.</small></button>
              </div>
              <div className="joinrow"><input id="joinCode" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="Room code" maxLength={8} aria-label="Room code" /><button id="joinRoom" className="btn go" onClick={() => { const v = ((document.getElementById('joinCode') as HTMLInputElement).value || code).trim().toUpperCase(); if (v) p.onJoin(v); }}>Join</button></div>
            </div>
            {inRoom && <div className="lobby">
              <h3>Room <b className="code">{p.room.code}</b></h3>
              {!d ? <p className="note">Connecting…</p> : d.status === 'play' ? <p className="note">The game has started.</p> : <>
                <p className="note">Send this code to a friend. They tap Online, type it and tap Join.</p>
                {(d.seats || []).map((s: any, k: number) => <div key={k} className="seat"><span className={`dot ${s.side}`} /><div><b>{s.side === 'thief' ? 'The thief' : 'The detectives'}</b><small>{s.open ? (d.host === p.me ? 'Waiting for a friend… or start now and a bot plays this side' : 'Open seat') : s.bot ? 'a bot' : s.name + (s.cid === p.me ? ' (you)' : '')}</small></div></div>)}
                {d.host === p.me ? <button className="btn go big" onClick={p.onStartRoom}>Start the game</button> : <p className="note">Waiting for the host to start…</p>}
              </>}
              <button className="btn ghost" onClick={p.onLeave}>Leave the room</button>
            </div>}
          </div>
          <div className="title-foot"><button className="btn ghost" onClick={p.onHow}><I.IBook /> How to play</button></div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the game screen
function GameScreen(p: any) {
  const { st, g, board, anim, opts } = p;
  const side: Side | null = board.side;
  const real = g.real;
  const [menu, setMenu] = useState(false);
  const [log, setLog] = useState(() => window.matchMedia('(min-width: 1000px) and (min-height: 640px)').matches);
  const advice = opts.advice && side ? FJHelp.advice(side === 'thief' ? real : FJ.strip(real), side)[0] : null;
  const thiefAt = board.showThief ? (anim.thief !== undefined && anim.thief !== null ? anim.thief : st.secret.pos) : null;
  const cloud = side === 'det' && st.phase !== 'enter' ? new Set<number>(st.cloud) : null;
  const pidNow = board.pid;
  const activeDet = anim.active !== undefined ? anim.active : st.phase === 'det' ? st.di : null;
  const turnText = real.over ? 'Game over' : real.phase === 'enter' ? 'The thief is picking a way in' : real.phase === 'thief' ? (side === 'thief' ? 'Your turn: the thief' : 'The thief is sneaking…') : `${D.DETECTIVES[real.di].name}'s turn`;
  const tourSteps = p.tour ? FJHelp.TOUR[p.tour.side] : null;
  return (
    <div className={`game side-${side || 'none'}`}>
      <div className="topbar">
        {inShelf && <a className="backlink small" href="../../index.html" aria-label="Back to the Game Shelf">←</a>}
        <div className="tt"><b>Frame Job</b><small>Round {st.round} of {st.opt.rounds} · {st.th.bag.length} of 3 taken</small></div>
        <div className="alarm" data-l={st.alarm} title="Alarm level">{st.power ? <><I.IBolt className="w-4 h-4" /> lights out</> : st.alarm === 3 ? 'full alert' : st.alarm === 2 ? 'alert' : 'quiet'}</div>
        <button className="tb" aria-label="The collection" onClick={() => p.setModal({ k: 'gallery' })}><I.IImage /></button>
        <button className="tb" aria-label="Pause" onClick={p.pause}><I.IPause /></button>
        <button className="tb" aria-label="Menu" onClick={() => setMenu(true)}><I.IMenu /></button>
      </div>
      <div className="main">
        <div className="boardwrap" id="board">
          <Board st={st} side={side} thiefAt={thiefAt} dets={board.detsAt} moves={board.moves} danger={board.danger} cloud={cloud}
            path={anim.path || []} flash={anim.flash || null} camView={anim.camView || null} activeDet={activeDet} enterMode={board.canAct && real.phase === 'enter'}
            onTap={p.tapSquare} onHover={p.hoverSquare} onArt={p.tapArt} cam={p.cam} setCam={p.setCam} hint={p.hint} />
          {p.busy && !board.canAct && <button className="skipbtn" onClick={p.skip}><I.ISkip /> Skip</button>}
          {p.card && <SquareCard i={p.card.i} st={real} side={side} onClose={() => p.setCard(null)} />}
        </div>
        <aside className="side">
          <div className="newsline" id="news" aria-live="polite"><span className="txt"><b className="turn">{turnText}.</b> {p.news}</span></div>
          {advice && !real.over && <button className={`advice ${p.advOpen ? 'open' : ''}`} id="advice" onClick={() => { p.setAdvOpen(!p.advOpen); p.setHint(advice.target ?? null); }}><span className="advtext"><span aria-hidden="true">💡</span> {advice.text}</span></button>}
          <div className="panel" id="panel">
            {side === 'thief' && <ThiefPanel st={real} canAct={board.canAct} act={p.act} dartPick={p.dartPick} setDartPick={p.setDartPick} />}
            {side === 'det' && <DetPanel st={real} canAct={board.canAct} act={p.act} />}
            {!side && <p className="note">Waiting…</p>}
          </div>
          <button className="logbtn" onClick={() => setLog(!log)}>{log ? 'Hide the news log' : 'Show the news log'}</button>
          {log && <div className="log">{real.log.slice().reverse().map((l: any, k: number) => <div key={k}><b>R{l.r}</b> {l.text}</div>)}
            {side === 'thief' && real.secret && real.secret.log.slice().reverse().map((l: any, k: number) => <div key={'s' + k} className="secret"><b>R{l.r}</b> {l.text}</div>)}</div>}
        </aside>
      </div>
      {menu && <div className="sheet-bg" onClick={() => setMenu(false)}><div className="sheet" onClick={e => e.stopPropagation()}>
        <h2>Menu</h2>
        <button className="btn" onClick={() => { setMenu(false); p.setModal({ k: 'how' }); }}>How to play</button>
        <button className="btn" onClick={() => { setMenu(false); side && p.setTour({ side, step: 0 }); }}>Replay the tour</button>
        <button className="btn" onClick={() => { setMenu(false); p.setModal({ k: 'gallery' }); }}>The collection</button>
        <label className="toggle"><input type="checkbox" checked={opts.fast} onChange={e => p.setOpts({ ...opts, fast: e.target.checked })} /> Fast bots</label>
        <label className="toggle"><input type="checkbox" checked={opts.sound} onChange={e => p.setOpts({ ...opts, sound: e.target.checked })} /> Sound</label>
        <label className="toggle"><input type="checkbox" checked={opts.advice} onChange={e => p.setOpts({ ...opts, advice: e.target.checked })} /> 💡 advice line</label>
        <button className="btn" onClick={() => { setMenu(false); p.pause(); }}>Pause</button>
        <button className="btn" onClick={() => { setMenu(false); p.quit(); }}>{g.mode === 'online' ? 'Leave for now' : 'Save and quit'}</button>
        <button className="btn warn" onClick={() => { setMenu(false); p.endGame(); }}>{g.mode === 'online' ? 'Leave for good' : 'End this game'}</button>
        {inShelf && <a className="btn ghost" href="../../index.html">Back to the Game Shelf</a>}
        <button className="btn ghost" onClick={() => setMenu(false)}>Close</button>
      </div></div>}
      {p.modal && p.modal.k === 'dice' && <DiceToast m={p.modal} />}
      {p.modal && p.modal.k === 'art' && <ArtCard st={real} k={p.modal.a} onClose={() => p.setModal(null)} />}
      {p.modal && p.modal.k === 'gallery' && <Gallery st={real} onPick={(k: number) => p.setModal({ k: 'art', a: k })} onClose={() => p.setModal(null)} />}
      {p.modal && p.modal.k === 'over' && <GameOver st={real} g={g} side={side} again={p.again} toTitle={p.toTitle} close={() => p.setModal(null)} />}
      {tourSteps && <Coach step={tourSteps[p.tour.step]} n={p.tour.step} of={tourSteps.length}
        back={() => p.setTour({ ...p.tour, step: Math.max(0, p.tour.step - 1) })}
        next={() => { if (p.tour.step + 1 >= tourSteps.length) { store.set('fj:tour:' + p.tour.side, true); p.setTour(null); } else p.setTour({ ...p.tour, step: p.tour.step + 1 }); }}
        skip={() => { store.set('fj:tour:thief', true); store.set('fj:tour:det', true); p.setTour(null); }} />}
    </div>
  );
}

function Btn({ ok, why, onClick, children, cls = '', id }: any) {
  return <button id={id} className={`btn ${cls} ${ok ? '' : 'dim'}`} aria-disabled={!ok} onClick={() => { if (ok) onClick(); else if (why) flashWhy(why); }}>{children}</button>;
}
let whyT = 0;
function flashWhy(text: string) {
  let el = document.getElementById('whynot'); if (!el) { el = document.createElement('div'); el.id = 'whynot'; el.className = 'whynot'; document.body.appendChild(el); }
  el.innerHTML = text; el.classList.add('on'); clearTimeout(whyT); whyT = window.setTimeout(() => el!.classList.remove('on'), 2600);
}
const checklistHTML = (rows: any[]) => rows.map(r => `<div>${r.ok ? '✓' : '✗'} ${r.text}</div>`).join('');

function ThiefPanel({ st, canAct, act, dartPick, setDartPick }: any) {
  const s = st.secret, th = st.th;
  if (!s) return <div className="pp"><h3>You are the thief</h3><p className="note">{st.phase === 'enter' ? 'Tap a glowing door or window on the board to sneak in.' : 'Waiting…'}</p></div>;
  const w = (a: any) => (canAct ? FJ.check(st, 0, a) : 'wait for your turn');
  const left = FJ.thiefLeft(st), ai = FJ.artAt(st, s.pos), onArt = ai >= 0 ? st.art[ai] : null;
  const yourTurn = st.phase === 'thief' && FJ.actor(st) === 0;
  return (
    <div className="pp">
      <div className="pp-head"><div className="bag" aria-label="Pieces taken">{[0, 1, 2].map(k => { const a = th.bag[k]; return <div key={k} className={`slot ${a !== undefined ? 'full' : ''}`}>{a !== undefined ? <ArtPic c={D.CATALOG[st.art[a].c]} className="w-full h-full" /> : <span>{k + 1}</span>}</div>; })}<small>{th.bag.length >= 3 ? 'You have 3: get out!' : `Thief: ${3 - th.bag.length} more to take`}</small></div><span className="pill">{yourTurn ? `${left} step${left === 1 ? '' : 's'} left` : 'detectives moving'}</span></div>
      <div className="actions">
        {onArt && onArt.st === 'cut' && <Btn ok={!w({ t: 'steal' })} why={canAct ? checklistHTML(FJHelp.checklist(st, 0, 'steal')) : w({ t: 'steal' })} onClick={() => act(0, { t: 'steal' })} cls="go big" id="btnTake"><I.IImage /> Take it</Btn>}
        {onArt && onArt.st === 'on' && <Btn ok={!w({ t: 'cut' })} why={w({ t: 'cut' })} onClick={() => act(0, { t: 'cut' })} cls="go" id="btnCut"><I.IScissors /> Cut it out (quiet: the alarm rings after you take it)</Btn>}
        {FJ.EXIT_AT[s.pos] !== undefined && th.bag.length >= R.need && <Btn ok={!w({ t: 'escape' })} why={checklistHTML(FJHelp.checklist(st, 0, 'escape'))} onClick={() => act(0, { t: 'escape' })} cls="go big" id="btnEscape"><I.IDoor /> Escape!</Btn>}
        {FJ.EXIT_AT[s.pos] !== undefined && th.bag.length >= R.need && s.known[FJ.EXIT_AT[s.pos]] === true && <Btn ok={!w({ t: 'pick' })} why={w({ t: 'pick' })} onClick={() => act(0, { t: 'pick' })} id="btnPick"><I.IKey /> Pick the lock ({th.picks})</Btn>}
        {FJ.CAM_I.includes(s.pos) && <Btn ok={!w({ t: 'snip' })} why={w({ t: 'snip' })} onClick={() => act(0, { t: 'snip' })} id="btnSnip"><I.IScissors /> Snip this camera</Btn>}
        {s.pos === FJ.POWER_I && <Btn ok={!w({ t: 'power' })} why={w({ t: 'power' })} onClick={() => act(0, { t: 'power' })} id="btnFuse"><I.IBolt /> Pull the fuse (lights out)</Btn>}
      </div>
      <div className="gadgets" id="gadgets">
        <Btn ok={canAct && th.darts > 0} why={th.darts > 0 ? 'wait for your turn' : 'no sleep darts left'} onClick={() => { setDartPick(!dartPick); }} cls={dartPick ? 'sel' : ''} id="gDart"><I.IMoon /><span>Dart <b>{th.darts}</b></span></Btn>
        <Btn ok={!w({ t: 'smoke' })} why={w({ t: 'smoke' })} onClick={() => act(0, { t: 'smoke' })} id="gSmoke"><I.ISmoke /><span>Smoke <b>{th.smoke}</b></span></Btn>
        <Btn ok={!w({ t: 'sprint' })} why={w({ t: 'sprint' })} onClick={() => act(0, { t: 'sprint' })} id="gSprint"><I.IRun /><span>Sprint <b>{th.sprint}</b></span></Btn>
        <div className="gcount" title="Lockpicks: stand on a locked door or window to use one"><I.IKey /><span>Picks <b>{th.picks}</b></span></div>
        <Btn ok={canAct && !w({ t: 'end' })} why="wait for your turn" onClick={() => act(0, { t: 'end' })} cls="end" id="endBtn">End turn <I.IArrow /></Btn>
      </div>
      {dartPick && <div className="dartpick"><p>Put which detective to sleep? (within {R.dartRange} squares)</p>{st.dets.map((d: any, k: number) => <Btn key={k} ok={!w({ t: 'dart', d: k })} why={w({ t: 'dart', d: k })} onClick={() => { setDartPick(false); act(0, { t: 'dart', d: k }); }}><span className="dot" style={{ background: D.DETECTIVES[k].color }} /> {D.DETECTIVES[k].short}</Btn>)}</div>}
    </div>
  );
}

function DetPanel({ st, canAct, act }: any) {
  const k = st.di, d = st.dets[k], dt = st.dt, pid = k + 1;
  const w = (a: any) => (canAct ? FJ.check(st, pid, a) : 'wait for your turn');
  const myTurn = st.phase === 'det';
  const adj = st.exits.filter((e: any) => !e.sealed && FJ.man([d.x, d.y], [e.i % 12, (e.i / 12) | 0]) <= 1);
  const [camPick, setCamPick] = useState(false);
  return (
    <div className="pp">
      <div className="roster" id="roster">{D.DETECTIVES.map((x: any, j: number) => <div key={j} className={`chip ${myTurn && j === k ? 'on' : ''} ${!myTurn && j === st.di ? 'next' : ''}`}><span className="dot" style={{ background: x.color }} />{x.short}{st.dets[j].sleep ? ' 💤' : ''}{!myTurn && j === st.di ? <small>next</small> : null}</div>)}</div>
      {!myTurn ? <p className="note">{st.phase === 'enter' ? 'The thief is choosing a way in. Nobody will see which.' : 'The thief is sneaking around. Watch the news for clues.'}</p>
        : d.sleep ? <Btn ok={canAct} why="wait" onClick={() => act(pid, { t: 'skip' })} cls="go big" id="btnSkipTurn"><I.IMoon /> {D.DETECTIVES[k].short} is asleep: skip turn</Btn>
        : !dt.roll ? <Btn ok={canAct} why="wait for your turn" onClick={() => act(pid, { t: 'roll' })} cls="go big" id="btnRoll"><I.IDice /> Roll for {D.DETECTIVES[k].short}</Btn>
        : <>
          <div className="dice"><div className="die">{dt.roll}</div><div className={`die face ${dt.face}`}>{dt.face === 'eyes' ? <I.IEye className="w-6 h-6" /> : dt.face === 'cam' ? <I.ICam className="w-6 h-6" /> : <I.IRadar className="w-6 h-6" />}<small>{FJ.FACE_NAME[dt.face]}</small></div><div className="steps">{dt.left > 0 ? <>Walk up to <b>{dt.left}</b>: tap a bright square</> : 'Walking done'}</div></div>
          <div className="actions">
            {dt.face === 'eyes' && <Btn ok={!w({ t: 'eyes' })} why={w({ t: 'eyes' })} onClick={() => act(pid, { t: 'eyes' })} cls="go" id="btnEyes"><I.IEye /> Eyes: look down the halls</Btn>}
            {dt.face === 'motion' && <Btn ok={!w({ t: 'motion' })} why={w({ t: 'motion' })} onClick={() => act(pid, { t: 'motion' })} cls="go" id="btnMotion"><I.IRadar /> Motion: which room?</Btn>}
            {dt.face === 'cam' && <Btn ok={!dt.used.face && canAct} why={w({ t: 'cam', n: 0 })} onClick={() => setCamPick(!camPick)} cls="go" id="btnCam"><I.ICam /> Check a camera</Btn>}
            {camPick && dt.face === 'cam' && !dt.used.face && <div className="campick">{st.cams.map((c: any, n: number) => <Btn key={n} ok={!w({ t: 'cam', n })} why={w({ t: 'cam', n })} onClick={() => { setCamPick(false); act(pid, { t: 'cam', n }); }}>{n + 1}{c.known === 'cut' ? ' ✗' : ''}</Btn>)}</div>}

            {adj.map((e: any) => <Btn key={e.k} id={'btnSeal' + e.k} ok={!w({ t: 'seal', e: e.k })} why={checklistHTML(FJHelp.checklist(st, pid, 'seal'))} onClick={() => act(pid, { t: 'seal', e: e.k })}><I.ILock /> Padlock the {D.EXITS[e.k].name} ({st.seals} left)</Btn>)}
          </div>
          <div className="row3">
            <Btn ok={!w({ t: 'sniff' })} why={w({ t: 'sniff' })} onClick={() => act(pid, { t: 'sniff' })} id="btnSniff"><I.IDog /> Dog</Btn>
            <Btn ok={!w({ t: 'uv' })} why={w({ t: 'uv' })} onClick={() => act(pid, { t: 'uv' })} id="btnUV"><I.IFoot /> UV lamp</Btn>
            <Btn ok={canAct} why="wait for your turn" onClick={() => act(pid, { t: 'end' })} cls="end" id="endBtn">End turn <I.IArrow /></Btn>
          </div>
          <p className="tiny">Using the action die, the dog or the lamp ends your walk.</p>
        </>}
    </div>
  );
}

function SquareCard({ i, st, side, onClose }: any) {
  const room = FJ.ROOM[i], x = i % 12, y = (i / 12) | 0;
  const lines: string[] = [];
  const ai = FJ.artAt(st, i), ci = FJ.CAM_I.indexOf(i), ei = FJ.EXIT_AT[i];
  lines.push(room === 'hall' ? 'A hallway' : room === 'outside' ? (ei !== undefined ? D.EXITS[ei].name : 'The outer wall') : `${D.ROOMS[room].name} (${D.ROOMS[room].sub})`);
  if (ai >= 0) { const a = st.art[ai]; lines.push(`${D.CATALOG[a.c].title}: ${a.st === 'on' ? 'on display (detectives can\'t stop here)' : a.st === 'cut' ? 'being cut out right now!' : 'gone'}`); }
  if (ci >= 0) lines.push(`Camera ${ci + 1}: sees ${R.camRange} squares along straight lines${st.cams[ci].known === 'cut' ? ' (its wires are cut)' : ''}`);
  if (i === FJ.POWER_I) lines.push('The fuse box: the thief can pull it to turn off cameras and sensors for 3 turns');
  if (side === 'det' && st.cloud.includes(i)) lines.push('The thief could be here.');
  if (side === 'thief' && st.phase !== 'enter') {
    const it = FJHelp.intents(FJ.strip(st)), q = it && it.squares.find((s: any) => s.i === i);
    lines.push(q ? `${D.DETECTIVES[it.k].short} moves next and could land here with a ${7 - Math.round(q.p * 6)} or more.` : it && it.asleep ? it.text : `${D.DETECTIVES[st.di].short} moves next and can't land here.`);
    if (FJ.seenByDets(st, i).length) lines.push('A detective can see this square.');
  }
  return <div className="sqcard" role="dialog" onClick={onClose}>{lines.map((l, k) => k ? <div key={k}>{l}</div> : <b key={k}>{l}</b>)}<small>Tap to close</small></div>;
}
function DiceToast({ m }: any) { return <div className="dicetoast"><span className="dot" style={{ background: D.DETECTIVES[m.d].color }} /><div className="die">{m.n}</div><div className="die face">{m.face === 'eyes' ? <I.IEye className="w-6 h-6" /> : m.face === 'cam' ? <I.ICam className="w-6 h-6" /> : <I.IRadar className="w-6 h-6" />}</div></div>; }

function ArtCard({ st, k, onClose }: any) {
  const a = st.art[k], c = D.CATALOG[a.c];
  return <div className="modal-bg" onClick={onClose}><div className="modal art" onClick={e => e.stopPropagation()}>
    <button className="x" aria-label="Close" onClick={onClose}><I.IX /></button>
    <div className="artbig"><ArtPic c={c} className="w-full h-full" /></div>
    <div className="artinfo">
      <span className="kicker">{D.ROOMS[a.room].name} · {a.st === 'on' ? 'on display' : a.st === 'cut' ? 'being cut out!' : 'stolen'}</span>
      <h2>{c.title}</h2>
      <p className="who">{c.by}, {c.year}</p>
      <p className="med">{c.medium}</p>
      <p><b>Where it really is:</b> {c.where}</p>
      <p className="fact">{c.fact}</p>
      <p className="tiny">The picture is our own drawing in the spirit of the piece, not a photograph.</p>
    </div>
  </div></div>;
}
function Gallery({ st, onPick, onClose }: any) {
  return <div className="modal-bg" onClick={onClose}><div className="modal gallery" onClick={e => e.stopPropagation()}>
    <button className="x" aria-label="Close" onClick={onClose}><I.IX /></button>
    <h2>Tonight's collection</h2><p className="note">Nine pieces hang in the six galleries. Tap one to read about it.</p>
    <div className="ggrid">{st.art.map((a: any, k: number) => { const c = D.CATALOG[a.c]; return <button key={k} className={`gitem st-${a.st}`} onClick={() => onPick(k)}><ArtPic c={c} className="w-full" /><b>{c.title}</b><small>{c.by}</small><small className="where">{D.ROOMS[a.room].name}{a.st === 'gone' ? ' · stolen' : a.st === 'cut' ? ' · alarm!' : ''}</small></button>; })}</div>
  </div></div>;
}
function Curtain({ side, st, names, seen, onGo }: any) {
  const since = st.log.slice(seen[side] || 0).filter((l: any) => l.who === 'all').slice(-6);
  return <div className="curtain"><div className="ccard">
    <HallArt className="cbg" />
    <h2>Pass the device to {side === 'thief' ? (names.thief ? names.thief + ', the thief' : 'the thief') : (names.det ? names.det + ', the detectives' : 'the detectives')}</h2>
    <p>{side === 'thief' ? 'Detectives: look away. The thief\'s square is secret.' : 'The thief\'s square stays hidden from here on.'}</p>
    {since.length > 0 && <div className="since"><b>While you were away</b>{since.map((l: any, k: number) => <div key={k}>{l.text}</div>)}</div>}
    <button className="btn go big" onClick={onGo}>{side === 'thief' ? 'I\'m the thief: show me' : 'We\'re the detectives: show us'}</button>
  </div></div>;
}
function GameOver({ st, g, side, again, toTitle, close }: any) {
  const o = st.over, thiefWon = o.win === 'thief';
  const why = o.why === 'escaped' ? `The thief escaped through the ${D.EXITS[o.e].name} with ${st.th.bag.length} pieces.` : o.why === 'caught' ? `${D.DETECTIVES[o.by].name} caught the thief in round ${o.r}.` : o.why === 'dawn' ? 'Dawn came and the doors opened for the day. The thief ran out of time.' : 'Too few pieces were left for the thief.';
  const tp = FJBots.THIEF_P[st.pers.thief], dp = FJBots.DET_P[st.pers.dets];
  return <div className="modal-bg"><div className="modal over">
    <h2>{thiefWon ? 'The thief got away!' : 'The museum is safe!'}</h2>
    <p>{why}</p>
    {st.th.bag.length > 0 && <div className="loot">{st.th.bag.map((a: number) => <div key={a}><ArtPic c={D.CATALOG[st.art[a].c]} className="w-full" /><small>{D.CATALOG[st.art[a].c].title}</small></div>)}</div>}
    {g.mode === 'bots' && <p className="tiny">The bots were: {g.human === 'thief' ? `the ${dp.name} (${dp.note})` : `a ${tp.name} (${tp.note})`}.</p>}
    <div className="btns">
      {g.mode !== 'online' && <button className="btn go" onClick={() => again(false)}>Play again</button>}
      {g.mode === 'bots' && <button className="btn" onClick={() => again(true)}>Switch sides</button>}
      <button className="btn" onClick={close}>Look at the board</button>
      <button className="btn ghost" onClick={toTitle}>Title screen</button>
    </div>
  </div></div>;
}
function Coach({ step, n, of, back, next, skip }: any) {
  const [pos, setPos] = useState<any>({});
  useEffect(() => {
    document.querySelectorAll('.coach-target').forEach(e => e.classList.remove('coach-target'));
    const el = document.querySelector(step.target) as HTMLElement | null;
    if (el) { el.classList.add('coach-target'); const r = el.getBoundingClientRect(); const top = r.top + r.height / 2 > innerHeight / 2; setPos(top && r.top > 200 ? { top: Math.max(8, r.top - 190) } : { bottom: 8 }); }
    return () => { el && el.classList.remove('coach-target'); };
  }, [step]);
  return <div className="coach" id="coach" style={pos} role="dialog" aria-label="Tour">
    <small>{n + 1} of {of}</small><h3>{step.title}</h3><p>{step.text}</p>
    <div className="btns">{n > 0 && <button className="btn ghost" onClick={back}>Back</button>}<button className="btn ghost" onClick={skip}>Skip tour</button>{step.wait !== 'act' ? <button className="btn go" onClick={next}>{n + 1 >= of ? 'Done' : 'Next'}</button> : <button className="btn go" onClick={next}>Done</button>}</div>
  </div>;
}
function HowTo({ onClose, onTour }: any) {
  return <div className="modal-bg" onClick={onClose}><div className="modal how" onClick={e => e.stopPropagation()}>
    <button className="x" aria-label="Close" onClick={onClose}><I.IX /></button>
    <h2>How to play</h2>
    <p>One player is a thief nobody can see. The other side is three detectives on the night shift. The museum has six galleries, nine pieces of art, six cameras and eight ways out.</p>
    <h3>The thief wins by…</h3><p>taking 3 pieces and walking out through an unlocked door or window before dawn (the end of round {R.rounds}).</p>
    <h3>The detectives win by…</h3><p>stepping onto the thief's square, or holding him off until dawn.</p>
    <h3>Each round</h3>
    <ul><li><b>The thief</b> walks up to {R.thiefMoves} squares, in secret. Standing on a piece, he can <b>cut it out</b>, quietly: it ends his walk, and anyone who sees him there sees the rope down. On his next turn he can <b>take it</b> (lifting it out costs 1 step) and walk away; the display alarm rings when his turn ends, so everyone learns which frame is empty, not where he went.</li>
      <li>If the thief ends his turn where a detective can see him (down a straight hallway, or anywhere in the same gallery), he is <b>spotted</b> and a grey marker shows where.</li>
      <li><b>One detective</b> then takes a turn (Hale, then Brass, then Fenn, and round again): roll the two dice, walk up to the number, then use the action die: <b>Eyes</b> (can any detective see him?), <b>Camera</b> (pick one; it sees {R.camRange} squares in straight lines) or <b>Motion</b> (which room is he in?). Plus one tool: <b>Biscuit the dog</b> (is he within {R.sniffRange} squares?) or the <b>UV lamp</b> (his footprints within {R.uvRange} squares). Using the die or a tool ends your walk.</li></ul>
    <h3>Gadgets</h3><ul><li><b>Sleep dart</b> ({R.start.darts}): a detective within {R.dartRange} squares sleeps for {R.sleep} turns (can't see, misses a turn).</li><li><b>Smoke bomb</b> ({R.start.smoke}): nobody sees into or through that square for {R.smokeTurns} turns.</li><li><b>Sprint</b> ({R.start.sprint}): 2 extra steps this turn.</li><li><b>Lockpick</b> ({R.start.picks}): opens a locked way out. Three of the eight are locked; you find out by standing on one.</li><li>The thief can <b>snip a camera</b> by standing on it (the detectives find out when they check it) and <b>pull the fuse</b> in the Power Room (lights out: no cameras or sensors for {R.powerTurns} turns, but everyone knows where he was).</li></ul>
    <h3>Padlocks</h3><p>A detective next to a door or window can padlock it for good ({R.seals} padlocks a game).</p>
    <h3>The red haze</h3><p>On the detectives' board, red squares are everywhere the thief could be, worked out from every clue so far. On the thief's board, red squares are where the next detective could land.</p>
    <h3>The pieces</h3><p>Tap any piece, or the picture button at the top, to read about it: who made it, when, and where it really hangs.</p>
    {onTour && <button className="btn go" onClick={onTour}>Replay the tour</button>}
  </div></div>;
}

// ---------------------------------------------------------------- boot
unlockSound();
GameSave.whoMoves = (d: any) => {
  if (!d || !d.game || d.game.over || d.status !== 'play') return [];
  const seats = d.seats || [], g = d.game;
  if (g.ask) { const t = seats.find((s: any) => s.side === 'thief'); return t && !t.bot && t.cid ? [t.cid] : []; }
  const side = g.phase === 'det' ? 'det' : 'thief', s = seats.find((x: any) => x.side === side);
  return s && !s.bot && s.cid ? [s.cid] : [];
};
const rootEl = document.getElementById('root')!;
flushSync(() => createRoot(rootEl).render(<App />));
