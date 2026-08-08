import { useCallback, useRef, useState } from "react";
import {
  continuesRun,
  initialHistory,
  pushEdit,
  redoHistory,
  undoHistory,
  type HistoryState,
} from "./history";

/**
 * Undo/redo over immutable snapshots.
 *
 * All of the state transitions live in `history.ts` as pure functions; this
 * hook is the React binding and nothing more. The one piece of state it owns
 * outright is the coalescing key — see below.
 *
 * ## Coalescing
 *
 * `set` takes an optional `coalesceKey` identifying *what is being edited*
 * (e.g. `"section:home:0:headline"`). Consecutive calls carrying the same key
 * replace the top of the stack instead of growing it, so one continuous edit to
 * one field is one undo step. Touching a different field, or calling
 * undo/redo/reset, ends the run — the next edit starts a new entry even if it
 * returns to the original field.
 */
export function useHistory<T>(initial: T) {
  const [history, setHistory] = useState<HistoryState<T>>(() => initialHistory(initial));

  /**
   * The key of the edit currently being coalesced into the top entry. A ref
   * rather than state: changing it must never trigger a render, and `set` needs
   * to read the value written by the immediately preceding call.
   */
  const runKey = useRef<string | null>(null);

  const set = useCallback((next: T, coalesceKey?: string) => {
    const isContinuation = continuesRun(runKey.current, coalesceKey);
    runKey.current = coalesceKey ?? null;
    setHistory((h) => pushEdit(h, next, isContinuation));
  }, []);

  const undo = useCallback(() => {
    // Ends any run in progress, so a later edit to the same field starts a new
    // entry rather than folding into the one just restored.
    runKey.current = null;
    setHistory(undoHistory);
  }, []);

  const redo = useCallback(() => {
    runKey.current = null;
    setHistory(redoHistory);
  }, []);

  const reset = useCallback((value: T) => {
    runKey.current = null;
    setHistory(initialHistory(value));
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
