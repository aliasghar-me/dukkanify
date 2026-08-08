/**
 * The undo/redo state machine, as pure functions.
 *
 * Separated from the hook so it can be tested without a DOM. That is not a
 * testing convenience dressed up as design: `useHistory` below calls exactly
 * these functions and adds nothing but `useState` and a ref, so a test of this
 * module is a test of the behaviour the builder actually gets — not of a
 * reimplementation written to be testable.
 *
 * The alternative was a jsdom environment so the hook could be rendered. It
 * worked locally on Node 26 and failed on CI's Node 20, because jsdom 30 pulls
 * an undici that needs the newer runtime. Trading it for another DOM shim would
 * have been another dependency whose Node-20 behaviour I could not verify from
 * here; removing the requirement is the fix that cannot regress.
 */

export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

/**
 * How many past states to retain.
 *
 * Each entry is a complete `StoreDefinition` — eight products, three pages,
 * every section — so an uncapped stack is a memory leak measured in megabytes
 * after a few minutes of editing. Fifty steps is far more than anyone reaches
 * for, and the oldest are dropped rather than the newest.
 */
export const MAX_HISTORY = 50;

export function initialHistory<T>(present: T): HistoryState<T> {
  return { past: [], present, future: [] };
}

/**
 * Whether this edit continues the run currently being coalesced.
 *
 * A text input fires `onChange` per keystroke. Pushed naively, typing a
 * 24-character headline records 24 states, so undoing "that one edit" takes 24
 * clicks and the stack fills with near-identical copies of the whole store.
 * Consecutive edits carrying the same key are therefore folded into one entry.
 *
 * An absent key never continues a run: callers that omit it are performing a
 * discrete action, which is always its own undo step.
 */
export function continuesRun(
  activeKey: string | null,
  coalesceKey: string | undefined,
): boolean {
  return coalesceKey !== undefined && activeKey === coalesceKey;
}

export function pushEdit<T>(
  state: HistoryState<T>,
  next: T,
  isContinuation: boolean,
): HistoryState<T> {
  // Same field as the last edit: keep the stack, just move `present`. The entry
  // already on `past` is the state from before the run began, which is exactly
  // what one undo should restore.
  if (isContinuation) return { ...state, present: next, future: [] };

  const past = [...state.past, state.present];
  return {
    past: past.length > MAX_HISTORY ? past.slice(past.length - MAX_HISTORY) : past,
    present: next,
    future: [],
  };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1]!;
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  const next = state.future[0]!;
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
  };
}
