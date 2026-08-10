import { describe, expect, it } from "vitest";
import { PROMPT_MAX_LENGTH, PROMPT_MIN_LENGTH } from "@dukkanify/core";
import { promptState } from "./promptLimits";

/**
 * The regression this file exists for: a merchant pasted a 1,869-character
 * brief, the Generate button looked enabled, and the API refused it. The client
 * was enforcing only the lower bound of a contract with two.
 */
describe("promptState — the prompt box agrees with the contract", () => {
  it("refuses a prompt one character over the limit", () => {
    // The exact boundary the API was measured to reject in production.
    const state = promptState("a".repeat(PROMPT_MAX_LENGTH + 1));

    expect(state.tooLong).toBe(true);
    expect(state.canGenerate).toBe(false);
    expect(state.overBy).toBe(1);
  });

  it("accepts a prompt exactly on the limit", () => {
    // The API returns 201 at exactly the maximum, so the button must not be
    // one character stricter than the server — that would make a valid brief
    // unsendable and look like the same bug from the other side.
    const state = promptState("a".repeat(PROMPT_MAX_LENGTH));

    expect(state.tooLong).toBe(false);
    expect(state.canGenerate).toBe(true);
    expect(state.overBy).toBe(0);
  });

  it("reports how much has to go, for the error message", () => {
    // The real reported brief.
    const state = promptState("a".repeat(1869));

    expect(state.overBy).toBe(1869 - PROMPT_MAX_LENGTH);
    expect(state.canGenerate).toBe(false);
  });

  it("never reports a negative overage", () => {
    // Rendered without a guard, so a negative would print "remove -900
    // characters" on a perfectly valid prompt.
    expect(promptState("a".repeat(100)).overBy).toBe(0);
    expect(promptState("").overBy).toBe(0);
  });

  it("still enforces the lower bound", () => {
    const state = promptState("a".repeat(PROMPT_MIN_LENGTH - 1));

    expect(state.tooShort).toBe(true);
    expect(state.canGenerate).toBe(false);
  });

  it("measures after trimming, exactly as the contract does", () => {
    // Whitespace-only is empty to the API, not a valid prompt of spaces.
    expect(promptState("        ").tooShort).toBe(true);
    // And padding must not push a valid prompt over the limit.
    const padded = `  ${"a".repeat(PROMPT_MAX_LENGTH)}  `;
    expect(promptState(padded).tooLong).toBe(false);
    expect(promptState(padded).canGenerate).toBe(true);
  });

  it("blocks generation while a generation is already running", () => {
    expect(promptState("a valid enough description", true).canGenerate).toBe(false);
  });
});
