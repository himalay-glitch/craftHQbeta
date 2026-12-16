import { useSyncExternalStore } from "react";

// How the viewer's stories run (Shubham, 30 Nov). Manual: the robots stop at each step and wait for a person, as they
// always have. Auto: the PM takes its own recommended option at each step and carries on, and stops only for what a
// person has to do (merging, a sign-in, a question it can't safely answer). One setting for the viewer, and a story
// can be set the other way. Kept in this browser until the CraftHQ API keeps it on the account.

/** Manual | Auto is hidden for now (Shubham, 16 Dec: "just remove the manual and auto part right now, will call it later
 *  … i will just call 'manual and auto mode'"). Off: no control in the top bar or the account menu, and every story runs
 *  on Manual whatever was saved. Everything else stays as built; set this to true to bring it all back. */
export const MODES_ON = false;

export type Mode = "manual" | "auto";

export interface ModeState {
  mode: Mode;
  /** Epoch ms: when the mode last changed. A story created after Auto came on starts on Auto. */
  since: number;
  /** Stories set the other way from the viewer's setting, by ID. */
  stories: Record<number, Mode>;
}

export const MODE_KEY = "crafthq:mode";
const MANUAL: ModeState = { mode: "manual", since: 0, stories: {} };

const listeners = new Set<() => void>();
let cache: { raw: string | null; state: ModeState } | null = null;

const isMode = (m: unknown): m is Mode => m === "manual" || m === "auto";

function read(): ModeState {
  if (!MODES_ON) return MANUAL;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(MODE_KEY);
  } catch {
    // Blocked storage: Manual, until the page closes.
  }
  if (cache && cache.raw === raw) return cache.state;
  let state = MANUAL;
  try {
    const saved: unknown = raw ? JSON.parse(raw) : null;
    if (saved && typeof saved === "object" && !Array.isArray(saved)) {
      const s = saved as Partial<ModeState>;
      const stories: Record<number, Mode> = {};
      if (s.stories && typeof s.stories === "object") {
        for (const [id, m] of Object.entries(s.stories)) if (isMode(m)) stories[Number(id)] = m;
      }
      state = { mode: isMode(s.mode) ? s.mode : "manual", since: typeof s.since === "number" ? s.since : 0, stories };
    }
  } catch {
    // A broken value: Manual.
  }
  cache = { raw, state };
  return state;
}

/** On <html> while the viewer is on Auto: the page's background takes its colours from it (mode.css). */
export const AUTO_ATTR = "data-auto";

function paint(mode: Mode) {
  document.documentElement.toggleAttribute(AUTO_ATTR, mode === "auto");
}

function write(state: ModeState) {
  const raw = JSON.stringify(state);
  try {
    localStorage.setItem(MODE_KEY, raw);
  } catch {
    // Kept for this page only.
  }
  cache = { raw, state };
  paint(state.mode);
  listeners.forEach((fn) => fn());
}

/** The viewer's setting, for every story that isn't set its own way. */
export function setMode(mode: Mode) {
  const now = read();
  if (now.mode === mode) return;
  write({ ...now, mode, since: Date.now() });
}

/** The last switch made here, for the toast that says what changed and offers Undo (ModeSwitch shows it). */
export interface Switched {
  key: number;
  mode: Mode;
  before: Mode;
}
let switched: Switched | null = null;
const switchedListeners = new Set<() => void>();

/** How many times Auto was picked on this page: each one plays the colours' flow once (ModeSwitch). */
let flows = 0;
let toasts = 0;

/** Switch, from the top bar's control or the account menu's rows. */
export function pickMode(next: Mode) {
  const before = read().mode;
  if (before === next) return;
  if (next === "auto") flows += 1;
  setMode(next);
  toasts += 1;
  switched = { key: toasts, mode: next, before };
  switchedListeners.forEach((fn) => fn());
}

/** Undo, from the toast: back to the mode before, and the toast goes. */
export function undoSwitched() {
  if (!switched) return;
  if (switched.before === "auto") flows += 1;
  setMode(switched.before);
  switched = null;
  switchedListeners.forEach((fn) => fn());
}

/** The toast is gone (timed out or closed). */
export function clearSwitched() {
  if (!switched) return;
  switched = null;
  switchedListeners.forEach((fn) => fn());
}

export const useFlows = () =>
  useSyncExternalStore(
    (fn) => {
      switchedListeners.add(fn);
      return () => switchedListeners.delete(fn);
    },
    () => flows,
    () => 0,
  );

export const useSwitched = () =>
  useSyncExternalStore(
    (fn) => {
      switchedListeners.add(fn);
      return () => switchedListeners.delete(fn);
    },
    () => switched,
    () => null,
  );

/** One story, set its own way; `null` puts it back on the viewer's setting. */
export function setStoryMode(storyId: number, mode: Mode | null) {
  const now = read();
  const stories = { ...now.stories };
  if (mode === null || mode === now.mode) delete stories[storyId];
  else stories[storyId] = mode;
  write({ ...now, stories });
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  // Switched in another tab: this one follows, its background too.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== MODE_KEY) return;
    paint(read().mode);
    fn();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

/** The saved mode. On the server it's Manual; ModeSwitch paints the saved one before the page wakes. */
export const useMode = () => useSyncExternalStore(subscribe, read, () => MANUAL);

/** How one story runs: its own setting if it has one, else the viewer's. */
export function useStoryMode(storyId: number): { auto: boolean; since: number; own: boolean } {
  const state = useMode();
  const own = storyId in state.stories;
  return { auto: (state.stories[storyId] ?? state.mode) === "auto", since: state.since, own };
}
