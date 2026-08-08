import { describe, expect, it, vi } from "vitest";
import { FallbackProvider } from "./fallback.provider";
import type { AiCompletionRequest, AiProvider } from "./ai-provider.interface";
import {
  AiInvalidOutputError,
  AiProviderUnavailableError,
  AiRateLimitedError,
} from "../ai.errors";

const REQUEST: AiCompletionRequest = { system: "s", user: "u", json: true };

function provider(name: string, behaviour: () => Promise<string>): AiProvider {
  return { name, complete: vi.fn(behaviour) };
}

const ok = (name: string, text = `${name}-response`) =>
  provider(name, () => Promise.resolve(text));

const down = (name: string) =>
  provider(name, () => Promise.reject(new AiProviderUnavailableError(name, "down")));

describe("FallbackProvider", () => {
  it("uses the primary and never touches the fallback when it succeeds", async () => {
    const primary = ok("primary");
    const fallback = ok("fallback");

    const result = await new FallbackProvider([primary, fallback]).complete(REQUEST);

    expect(result).toBe("primary-response");
    // The point of a fallback is that it costs nothing on the happy path.
    expect(fallback.complete).not.toHaveBeenCalled();
  });

  it("falls back when the primary is unavailable", async () => {
    const fallback = ok("fallback");

    const result = await new FallbackProvider([down("primary"), fallback]).complete(
      REQUEST,
    );

    expect(result).toBe("fallback-response");
    expect(fallback.complete).toHaveBeenCalledWith(REQUEST);
  });

  it("falls back when the primary is rate-limited", async () => {
    const primary = provider("primary", () =>
      Promise.reject(new AiRateLimitedError("primary", 30)),
    );

    await expect(
      new FallbackProvider([primary, ok("fallback")]).complete(REQUEST),
    ).resolves.toBe("fallback-response");
  });

  it("walks the whole chain in order", async () => {
    const last = ok("third");

    const result = await new FallbackProvider([
      down("first"),
      down("second"),
      last,
    ]).complete(REQUEST);

    expect(result).toBe("third-response");
  });

  it("rethrows the last error when every provider is down", async () => {
    const chain = new FallbackProvider([down("first"), down("second")]);

    // The surfaced error is a domain error with a safe public message, not a
    // generic wrapper that loses what actually happened.
    await expect(chain.complete(REQUEST)).rejects.toBeInstanceOf(
      AiProviderUnavailableError,
    );
  });

  it("does NOT fail over when a provider answers with unusable content", async () => {
    // Content failures are the pipeline's problem — it has its own repair pass.
    // Failing over here would multiply one prompt into a bill at every vendor.
    const primary = provider("primary", () =>
      Promise.reject(new AiInvalidOutputError("bad json", 2)),
    );
    const fallback = ok("fallback");

    await expect(
      new FallbackProvider([primary, fallback]).complete(REQUEST),
    ).rejects.toBeInstanceOf(AiInvalidOutputError);
    expect(fallback.complete).not.toHaveBeenCalled();
  });

  it("reports a vendor limit as the vendor's, not the caller's", () => {
    // Sharing `rate_limited` with the request throttler tells a merchant on
    // their first generation of the day that they are going too fast.
    expect(new AiRateLimitedError("anthropic", 30).kind).toBe("upstream_rate_limited");
    expect(new AiRateLimitedError("anthropic", 30).status).toBe(429);
  });

  it("refuses to be constructed empty", () => {
    expect(() => new FallbackProvider([])).toThrow(/at least one provider/);
  });

  it("names itself after the chain, for logs", () => {
    expect(new FallbackProvider([ok("anthropic"), ok("openai")]).name).toBe(
      "anthropic→openai",
    );
  });
});
