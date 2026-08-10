import { PROMPT_MAX_LENGTH, PROMPT_MIN_LENGTH } from "@dukkanify/core";

/**
 * The prompt box's view of the contract's length bounds.
 *
 * Extracted from the component for the same reason `history.ts` was: the web
 * suite runs without a DOM by deliberate choice (see `vitest.config.ts`), so
 * logic that lives inside a component is logic no test can reach. The rule that
 * matters here — a prompt over the limit must not be sendable — is exactly the
 * kind that regresses silently, because the failure is a button that looks
 * fine and a request that 400s somewhere else.
 *
 * Bounds come from `@dukkanify/core`, never from literals repeated here. The
 * whole point is that the browser enforces the same numbers the API does.
 */
export interface PromptState {
  /** Length after trimming, because the contract trims before it measures. */
  length: number;
  tooShort: boolean;
  tooLong: boolean;
  /** How many characters must go. Zero when within the limit. */
  overBy: number;
  canGenerate: boolean;
}

export function promptState(raw: string, busy = false): PromptState {
  const length = raw.trim().length;
  const tooShort = length < PROMPT_MIN_LENGTH;
  const tooLong = length > PROMPT_MAX_LENGTH;

  return {
    length,
    tooShort,
    tooLong,
    // Clamped at zero so a caller can render it without checking `tooLong`
    // first, and so no UI can ever show "remove -412 characters".
    overBy: Math.max(0, length - PROMPT_MAX_LENGTH),
    canGenerate: !busy && !tooShort && !tooLong,
  };
}
