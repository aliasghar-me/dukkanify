import { describe, it, expect } from "vitest";
import {
  MAX_HISTORY,
  continuesRun,
  initialHistory,
  pushEdit,
  redoHistory,
  undoHistory,
} from "./history";

/**
 * Replays a sequence of edits the way `useHistory` does: deciding whether each
 * one continues the current run, then folding it in. This mirrors the hook's
 * body exactly, so the coalescing rule is exercised end to end rather than one
 * function at a time.
 */
function type(entries: Array<[value: string, key?: string]>) {
  let state = initialHistory(entries[0]![0]);
  let runKey: string | null = null;

  for (const [value, key] of entries.slice(1)) {
    const isContinuation = continuesRun(runKey, key);
    runKey = key ?? null;
    state = pushEdit(state, value, isContinuation);
  }
  return state;
}

describe("history — discrete edits", () => {
  it("starts with nowhere to go", () => {
    const state = initialHistory("a");
    expect(state.past).toHaveLength(0);
    expect(state.future).toHaveLength(0);
  });

  it("walks back and forward", () => {
    let state = type([["a"], ["b"], ["c"]]);
    expect(state.present).toBe("c");

    state = undoHistory(state);
    expect(state.present).toBe("b");
    state = undoHistory(state);
    expect(state.present).toBe("a");

    state = redoHistory(state);
    expect(state.present).toBe("b");
  });

  it("does nothing when undoing past the beginning", () => {
    const state = undoHistory(undoHistory(initialHistory("a")));
    expect(state.present).toBe("a");
    expect(state.future).toHaveLength(0);
  });

  it("drops the redo branch once a new edit is made", () => {
    let state = undoHistory(type([["a"], ["b"]]));
    state = pushEdit(state, "c", false);

    // Keeping it would let redo jump to a state that never followed this one.
    expect(state.future).toHaveLength(0);
    expect(state.present).toBe("c");
  });
});

describe("history — coalescing", () => {
  it("collapses a run of edits to one field into a single undo step", () => {
    // What typing "Oud" into one input actually produces.
    const state = undoHistory(
      type([
        ["", "headline"],
        ["O", "headline"],
        ["Ou", "headline"],
        ["Oud", "headline"],
      ]),
    );

    // Not "Ou" — a keystroke-per-entry stack would take three clicks to undo
    // one edit, and would hold three near-identical copies of the whole store.
    expect(state.present).toBe("");
  });

  it("starts a new step when the edited field changes", () => {
    const state = undoHistory(
      type([
        ["start", "headline"],
        ["headline v1", "headline"],
        ["subheadline v1", "subheadline"],
      ]),
    );

    expect(state.present).toBe("headline v1");
  });

  it("treats an absent key as a discrete action", () => {
    const state = undoHistory(type([["a"], ["b"], ["c"]]));
    expect(state.present).toBe("b");
  });

  it("never continues a run when the key is absent, even twice over", () => {
    // Two un-keyed edits in a row must not fold together just because the
    // previous key and the current one are both "nothing".
    expect(continuesRun(null, undefined)).toBe(false);
  });

  it("continues only when the key matches the active one", () => {
    expect(continuesRun("headline", "headline")).toBe(true);
    expect(continuesRun("headline", "subheadline")).toBe(false);
  });

  it("ends the run at an undo, so returning to the same field is a new step", () => {
    // The hook clears its run key on undo; this is that rule's consequence.
    let state = undoHistory(
      type([
        ["a", "headline"],
        ["b", "headline"],
      ]),
    );
    state = pushEdit(state, "c", continuesRun(null, "headline"));

    // Without it, the edit after an undo would fold into the entry that was
    // just restored and quietly overwrite it.
    expect(undoHistory(state).present).toBe("a");
  });
});

describe("history — bounds", () => {
  it("caps the stack so a long editing session cannot grow without bound", () => {
    let state = initialHistory(0);
    for (let i = 1; i <= MAX_HISTORY + 10; i++) {
      state = pushEdit(state, i, false);
    }

    expect(state.past).toHaveLength(MAX_HISTORY);
    // The oldest states were dropped, not the newest.
    expect(state.past[0]).toBe(10);
    expect(state.present).toBe(MAX_HISTORY + 10);
  });

  it("reset starts a fresh timeline", () => {
    const state = initialHistory("loaded from server");

    // Opening another store must not let undo walk into the previous one.
    expect(state.past).toHaveLength(0);
    expect(state.future).toHaveLength(0);
  });
});
