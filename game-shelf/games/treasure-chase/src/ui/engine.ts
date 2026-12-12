// The rules engine at run time: engine.js (built from src/engine) is loaded by index.html before app.js and sets the
// global TreasureChase, so the browser, the pipeline checks and a Unity port all run the very same file.
import type * as E from '../engine/index';
export type { State, Action, Player, Note, Fx, Diff, Mode, TraitKey, Leg, Site, Status } from '../engine/index';
export const TC = (globalThis as any).TreasureChase as typeof E;
