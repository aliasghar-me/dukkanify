import { describe, it, expect } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useHistory } from "./useHistory";

describe("useHistory", () => {
  it("starts with nowhere to go", () => {
    const { result } = renderHook(() => useHistory("a"));

    expect(result.current.state).toBe("a");
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
  });

  it("walks back and forward through discrete edits", () => {
    const { result } = renderHook(() => useHistory("a"));

    act(() => result.current.set("b"));
    act(() => result.current.set("c"));
    expect(result.current.state).toBe("c");

    act(() => result.current.undo());
    expect(result.current.state).toBe("b");
    act(() => result.current.undo());
    expect(result.current.state).toBe("a");
    expect(result.current.canUndo).toBe(false);

    act(() => result.current.redo());
    expect(result.current.state).toBe("b");
  });

  it("does nothing when undoing past the beginning", () => {
    const { result } = renderHook(() => useHistory("a"));

    act(() => result.current.undo());
    act(() => result.current.undo());

    expect(result.current.state).toBe("a");
    expect(result.current.canRedo).toBe(false);
  });

  it("drops the redo branch once a new edit is made", () => {
    const { result } = renderHook(() => useHistory("a"));

    act(() => result.current.set("b"));
    act(() => result.current.undo());
    act(() => result.current.set("c"));

    // Keeping it would let redo jump to a state that never followed this one.
    expect(result.current.canRedo).toBe(false);
    expect(result.current.state).toBe("c");
  });

  it("collapses a run of edits to one field into a single undo step", () => {
    const { result } = renderHook(() => useHistory(""));

    // What typing "Oud" into one input actually produces.
    act(() => result.current.set("O", "headline"));
    act(() => result.current.set("Ou", "headline"));
    act(() => result.current.set("Oud", "headline"));

    act(() => result.current.undo());

    // Not "Ou" — a keystroke-per-entry stack would take three clicks to undo
    // one edit, and would hold three near-identical copies of the whole store.
    expect(result.current.state).toBe("");
  });

  it("starts a new step when the edited field changes", () => {
    const { result } = renderHook(() => useHistory("start"));

    act(() => result.current.set("headline v1", "headline"));
    act(() => result.current.set("subheadline v1", "subheadline"));

    act(() => result.current.undo());
    expect(result.current.state).toBe("headline v1");
  });

  it("ends the run at an undo, so returning to the same field is a new step", () => {
    const { result } = renderHook(() => useHistory("a"));

    act(() => result.current.set("b", "headline"));
    act(() => result.current.undo());
    act(() => result.current.set("c", "headline"));

    // Without this, the edit after an undo would fold into the entry that was
    // just restored and quietly overwrite it.
    act(() => result.current.undo());
    expect(result.current.state).toBe("a");
  });

  it("keeps discrete edits separate when no key is given", () => {
    const { result } = renderHook(() => useHistory("a"));

    act(() => result.current.set("b"));
    act(() => result.current.set("c"));

    act(() => result.current.undo());
    expect(result.current.state).toBe("b");
  });

  it("caps the stack so long editing sessions cannot grow without bound", () => {
    const { result } = renderHook(() => useHistory(0));

    // Each entry is a whole StoreDefinition in the real app, so an uncapped
    // stack is a leak measured in megabytes.
    for (let i = 1; i <= 60; i++) {
      act(() => result.current.set(i));
    }

    let undos = 0;
    while (result.current.canUndo) {
      act(() => result.current.undo());
      undos++;
      if (undos > 100) break; // guard against a runaway loop failing the suite slowly
    }

    expect(undos).toBe(50);
    // The oldest states were dropped, not the newest.
    expect(result.current.state).toBe(10);
  });

  it("reset starts a fresh timeline", () => {
    const { result } = renderHook(() => useHistory("a"));

    act(() => result.current.set("b"));
    act(() => result.current.reset("loaded from server"));

    // Opening another store must not let undo walk into the previous one.
    expect(result.current.state).toBe("loaded from server");
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
  });
});
