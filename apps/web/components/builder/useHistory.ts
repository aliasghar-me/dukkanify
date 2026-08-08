import { useCallback, useRef, useState } from "react";

interface HistoryState<T> {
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
const MAX_HISTORY = 50;

/**
 * Undo/redo over immutable snapshots.
 *
 * ## Coalescing
 *
 * A text input fires `onChange` per keystroke. Pushed naively, typing a
 * 24-character headline records 24 states, so undoing "that one edit" takes 24
 * clicks and the stack fills with near-identical copies of the whole store.
 *
 * `set` therefore takes an optional `coalesceKey` identifying *what is being
 * edited* (e.g. `"section:home:0:headline"`). Consecutive calls carrying the
 * same key replace the top of the stack instead of growing it, so one continuous
 * edit to one field is one undo step. Touching a different field, or calling
 * undo/redo/reset, ends the run — the next edit starts a new entry even if it
 * returns to the original field.
 *
 * Callers that omit the key get the old behaviour: one entry per call, which is
 * right for discrete actions.
 */
export function useHistory<T>(initial: T) {
  const [history, setHistory] = useState<HistoryState<T>>({
    past: [],
    present: initial,
    future: [],
  });

  /**
   * The key of the edit currently being coalesced into the top entry. A ref
   * rather than state: changing it must never trigger a render, and `set` needs
   * to read the value written by the immediately preceding call.
   */
  const runKey = useRef<string | null>(null);

  const set = useCallback((next: T, coalesceKey?: string) => {
    const continuesRun = coalesceKey !== undefined && runKey.current === coalesceKey;
    runKey.current = coalesceKey ?? null;

    setHistory((h) => {
      // Same field as the last edit: keep the stack, just move `present`. The
      // entry already on `past` is the state from before the run began, which
      // is exactly what one undo should restore.
      if (continuesRun) return { ...h, present: next, future: [] };

      const past = [...h.past, h.present];
      return {
        past: past.length > MAX_HISTORY ? past.slice(past.length - MAX_HISTORY) : past,
        present: next,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(() => {
    // Ends any run in progress, so a later edit to the same field starts a new
    // entry rather than folding into the one just restored.
    runKey.current = null;
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1]!;
      return {
        past: h.past.slice(0, -1),
        present: previous,
        future: [h.present, ...h.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    runKey.current = null;
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0]!;
      return {
        past: [...h.past, h.present],
        present: next,
        future: h.future.slice(1),
      };
    });
  }, []);

  const reset = useCallback((value: T) => {
    runKey.current = null;
    setHistory({ past: [], present: value, future: [] });
  }, []);

  return {
    state: history.present,
    set,
    undo,
    redo,
    reset,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
}
