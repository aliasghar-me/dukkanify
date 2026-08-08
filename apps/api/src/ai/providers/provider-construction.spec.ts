import { describe, it, expect } from "vitest";
import { AnthropicProvider } from "./anthropic.provider";
import { OpenAiProvider } from "./openai.provider";
import { GeminiProvider } from "./gemini.provider";
import { MockProvider } from "./mock.provider";

/**
 * Every provider is constructed at boot, whether or not it is selected.
 *
 * `ai.module.ts` lists all four in `providers`, so Nest instantiates all four
 * and the factory then picks one. That means a vendor SDK that throws on a
 * blank credential does not degrade the unused path — it takes the whole API
 * down on startup, for every endpoint, including the ones that never touch AI.
 *
 * This is not hypothetical: it is precisely why `GoogleStrategy` is registered
 * conditionally (passport-oauth2 throws on a blank clientID), and it is the
 * same shape as the `express` import that only failed from the built output.
 * CI's boot-and-probe step would catch it — this catches it a minute earlier
 * and says which provider.
 */
describe("provider construction with no credentials", () => {
  it.each([
    ["anthropic", () => new AnthropicProvider()],
    ["openai", () => new OpenAiProvider()],
    ["gemini", () => new GeminiProvider()],
    ["mock", () => new MockProvider()],
  ])("constructs %s without throwing", (_name, construct) => {
    // The test env supplies no vendor keys, which is the default install.
    expect(construct).not.toThrow();
  });

  it("reports a stable name for the module factory to key on", () => {
    // The factory looks providers up by name; a mismatch would silently fall
    // back to the mock and serve a canned store from a configured deployment.
    expect(new AnthropicProvider().name).toBe("anthropic");
    expect(new OpenAiProvider().name).toBe("openai");
    expect(new GeminiProvider().name).toBe("gemini");
    expect(new MockProvider().name).toBe("mock");
  });
});
