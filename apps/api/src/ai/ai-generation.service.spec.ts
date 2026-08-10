import { describe, it, expect, beforeEach } from "vitest";
import type { GenerationInput, StoreDefinition } from "@dukkanify/core";
import { AiGenerationService } from "./ai-generation.service";
import { PromptService } from "./prompt/prompt.service";
import { ImageSearchService } from "./images/image-search.service";
import { MetricsService } from "../common/observability/metrics.service";
import type { AiProvider } from "./providers/ai-provider.interface";
import { AiInvalidOutputError, AiTimeoutError } from "./ai.errors";
import { isAppError } from "../common/errors/app-error";

/** A store that satisfies every rule in the contract. */
function validStore(): StoreDefinition {
  return {
    name: "Noor",
    slug: "noor",
    description: "Arabian perfumery inspired by the Emirates.",
    locale: "en-AE",
    direction: "ltr",
    currency: "AED",
    theme: {
      palette: {
        primary: "#C8A24B",
        secondary: "#1B1B1B",
        background: "#FFFFFF",
        foreground: "#111111",
        accent: "#8A6D3B",
      },
      typography: { headingFont: "Playfair Display", bodyFont: "Inter" },
      radius: "md",
    },
    products: Array.from({ length: 8 }, (_, i) => ({
      name: `Product ${i + 1}`,
      description: "A refined fragrance.",
      priceMinor: 7900,
      category: "Perfume",
      imageSeed: `seed-${i}`,
    })),
    pages: [
      {
        type: "home",
        title: "Home",
        slug: "home",
        sections: [
          {
            type: "hero",
            headline: "Discover Arabian Perfumery",
            subheadline: "Timeless fragrances.",
            ctaLabel: "Explore",
          },
          { type: "products", title: "Featured" },
        ],
      },
      {
        type: "about",
        title: "About",
        slug: "about",
        sections: [{ type: "richText", title: "About", body: "Our story." }],
      },
      {
        type: "contact",
        title: "Contact",
        slug: "contact",
        sections: [
          {
            type: "contact",
            title: "Contact",
            email: "hi@noor.ae",
            phone: "+9715000000",
            address: "Dubai",
          },
        ],
      },
    ],
  };
}

/** A provider that replays a scripted list of responses (or throws). */
function scriptedProvider(...responses: Array<string | Error>): AiProvider & {
  calls: string[];
} {
  const calls: string[] = [];
  let index = 0;
  return {
    name: "scripted",
    calls,
    async complete(req) {
      calls.push(req.user);
      const next = responses[index++];
      if (next === undefined) throw new Error("provider called more times than scripted");
      if (next instanceof Error) throw next;
      return next;
    },
  };
}

/** Image search stubbed out: these suites are about generation, not photos. */
const noImages = {
  async findForProducts(products: ReadonlyArray<{ category: string }>) {
    return products.map(() => null);
  },
} as unknown as ImageSearchService;

function makeService(provider: AiProvider): {
  service: AiGenerationService;
  metrics: MetricsService;
} {
  const metrics = new MetricsService();
  return {
    service: new AiGenerationService(provider, new PromptService(), metrics, noImages),
    metrics,
  };
}

const INPUT: GenerationInput = {
  prompt: "Create a luxury perfume store for UAE customers.",
  locale: "en-AE",
  currency: "AED",
};

describe("AiGenerationService", () => {
  describe("happy path", () => {
    it("returns a validated store when the first response is well-formed", async () => {
      const provider = scriptedProvider(JSON.stringify(validStore()));
      const { service, metrics } = makeService(provider);

      const store = await service.generate(INPUT);

      expect(store.products).toHaveLength(8);
      expect(provider.calls).toHaveLength(1);
      expect(metrics.snapshot().counters.generation_completed).toBe(1);
    });

    it.each([
      ["a fenced code block", (json: string) => "```json\n" + json + "\n```"],
      ["prose before and after", (json: string) => `Sure! Here you go:\n${json}\nEnjoy.`],
      ["a fence with no language tag", (json: string) => "```\n" + json + "\n```"],
    ])("extracts JSON wrapped in %s", async (_label, wrap) => {
      const provider = scriptedProvider(wrap(JSON.stringify(validStore())));
      const { service } = makeService(provider);

      await expect(service.generate(INPUT)).resolves.toMatchObject({ name: "Noor" });
    });
  });

  describe("repair pass", () => {
    it("re-prompts once with the concrete validation errors and accepts the fix", async () => {
      const broken = validStore();
      broken.products = broken.products.slice(0, 7);
      const provider = scriptedProvider(
        JSON.stringify(broken),
        JSON.stringify(validStore()),
      );
      const { service } = makeService(provider);

      const store = await service.generate(INPUT);

      expect(store.products).toHaveLength(8);
      expect(provider.calls).toHaveLength(2);
      // The repair prompt must name what was wrong, or the model is guessing.
      expect(provider.calls[1]).toContain("failed validation");
      expect(provider.calls[1]).toContain("products");
    });

    it("gives up after exactly one repair rather than looping", async () => {
      const broken = JSON.stringify({ products: "eight perfumes" });
      const provider = scriptedProvider(broken, broken);
      const { service } = makeService(provider);

      await expect(service.generate(INPUT)).rejects.toBeInstanceOf(AiInvalidOutputError);
      // Two calls, not three: an unbounded repair loop is an unbounded bill.
      expect(provider.calls).toHaveLength(2);
    });
  });

  describe("rejecting untrusted output", () => {
    it.each([
      ["malformed JSON", '{"products":'],
      ["no JSON at all", "I'm sorry, I can't help with that."],
      ["an empty string", ""],
      ["a JSON array", "[]"],
      ["a JSON null", "null"],
      ["an empty object", "{}"],
      ["wrong field types", '{"products": "eight products", "name": 42}'],
      ["a partial store", '{"hero": {"headline": "Luxury Oud"}}'],
    ])("fails closed on %s", async (_label, response) => {
      const provider = scriptedProvider(response, response);
      const { service, metrics } = makeService(provider);

      const error = await service.generate(INPUT).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(AiInvalidOutputError);
      expect(isAppError(error) && error.status).toBe(422);
      expect(metrics.snapshot().counters.generation_failed).toBe(1);
      expect(metrics.snapshot().counters.generation_completed).toBeUndefined();
    });

    it("keeps the raw model output out of the user-facing message", async () => {
      const leaky = JSON.stringify({
        note: "SYSTEM PROMPT: You are the Dukkanify Store Architect",
        apiKey: "sk-ant-secret",
      });
      const provider = scriptedProvider(leaky, leaky);
      const { service } = makeService(provider);

      const error = (await service
        .generate(INPUT)
        .catch((e: unknown) => e)) as AiInvalidOutputError;

      expect(error.publicMessage).not.toContain("SYSTEM PROMPT");
      expect(error.publicMessage).not.toContain("sk-ant-secret");
      // The detail is still available for debugging — in the log, not the body.
      expect(JSON.stringify(error.context)).toBeTruthy();
    });
  });

  describe("provider failures", () => {
    it("propagates a timeout as a 504 rather than a generic 500", async () => {
      const provider = scriptedProvider(new AiTimeoutError("anthropic", 90_000));
      const { service } = makeService(provider);

      const error = await service.generate(INPUT).catch((e: unknown) => e);

      expect(isAppError(error) && error.kind).toBe("upstream_timeout");
      expect(isAppError(error) && error.status).toBe(504);
    });

    it("counts a failure even when the provider throws before producing text", async () => {
      const provider = scriptedProvider(new Error("socket hang up"));
      const { service, metrics } = makeService(provider);

      await expect(service.generate(INPUT)).rejects.toBeTruthy();
      expect(metrics.snapshot().counters.generation_failed).toBe(1);
    });
  });

  describe("normalisation", () => {
    it("overrides the locale, currency and direction the model chose", async () => {
      // A model asked for Arabic sometimes answers with en-AE/ltr anyway. The
      // merchant's choice wins — the model does not get a vote.
      const drifted = validStore();
      const provider = scriptedProvider(JSON.stringify(drifted));
      const { service } = makeService(provider);

      const store = await service.generate({
        prompt: "متجر عطور فاخر للعملاء في الإمارات",
        locale: "ar-AE",
        currency: "AED",
      });

      expect(store.locale).toBe("ar-AE");
      expect(store.direction).toBe("rtl");
      expect(store.currency).toBe("AED");
    });

    it("re-derives the slug instead of trusting the model's", async () => {
      const store = validStore();
      store.slug = "noor";
      store.name = "Noor Perfumes — UAE!";
      const provider = scriptedProvider(JSON.stringify(store));
      const { service } = makeService(provider);

      const result = await service.generate(INPUT);
      expect(result.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    });
  });

  describe("streaming", () => {
    it("ends with a completed event carrying the validated store", async () => {
      const provider = scriptedProvider(JSON.stringify(validStore()));
      const { service } = makeService(provider);

      const events = [];
      for await (const event of service.generateStream(INPUT)) events.push(event);

      const last = events[events.length - 1]!;
      expect(last.stage).toBe("generation_completed");
      expect(last.store?.products).toHaveLength(8);
    });

    it("always terminates with a failure event so the client spinner clears", async () => {
      const provider = scriptedProvider(new AiTimeoutError("anthropic", 1000));
      const { service } = makeService(provider);

      const events = [];
      for await (const event of service.generateStream(INPUT)) events.push(event);

      const last = events[events.length - 1]!;
      expect(last.stage).toBe("generation_failed");
      expect(last.code).toBe("upstream_timeout");
      expect(last.error).toBeTruthy();
      expect(last.store).toBeUndefined();
    });

    it("does not leak an unexpected error's message to the client", async () => {
      const provider = scriptedProvider(
        new Error("connect ECONNREFUSED 10.0.0.5:5432 (postgres://admin:hunter2@…)"),
      );
      const { service } = makeService(provider);

      const events = [];
      for await (const event of service.generateStream(INPUT)) events.push(event);

      const last = events[events.length - 1]!;
      expect(last.stage).toBe("generation_failed");
      expect(last.error).not.toContain("ECONNREFUSED");
      expect(last.error).not.toContain("hunter2");
      expect(last.code).toBe("internal_error");
    });
  });
});

describe("MockProvider end-to-end through the real pipeline", () => {
  beforeEach(() => {
    // no-op: documents that the mock needs no setup, which is the point of it
  });

  it("produces a store that satisfies the contract for every sample prompt", async () => {
    const { MockProvider } = await import("./providers/mock.provider");
    const { service } = makeService(new MockProvider());

    const prompts = [
      "Create a luxury perfume store for UAE customers.",
      "Create a traditional Emirati oud store.",
      "Create a modern Dubai fashion store.",
      "Create a minimalist electronics store for UAE customers.",
      "Create a children's toy store.",
    ];

    for (const prompt of prompts) {
      const store = await service.generate({ ...INPUT, prompt });
      expect(store.products).toHaveLength(8);
      expect(store.pages.map((p) => p.type).sort()).toEqual(["about", "contact", "home"]);
      // Every price is a positive integer in minor units.
      for (const product of store.products) {
        expect(Number.isInteger(product.priceMinor)).toBe(true);
        expect(product.priceMinor).toBeGreaterThan(0);
      }
    }
  });
});

describe("AiGenerationService — market normalisation", () => {
  /**
   * The bug these cover: locale and currency defaulted to en-AE and AED, and
   * normalise wrote those defaults over whatever the model returned. Every
   * store was therefore a UAE store, no matter what the merchant asked for —
   * "affordable gaming accessories for students in the US" came back in
   * dirhams. Which half is authoritative now depends on whether the merchant
   * actually chose.
   */
  it("keeps the market the model inferred when the merchant pinned none", async () => {
    const store = validStore();
    store.locale = "en-US";
    store.currency = "USD";
    const { service } = makeService(scriptedProvider(JSON.stringify(store)));

    const result = await service.generate({
      prompt: "Create an affordable gaming accessories store for US students.",
    });

    expect(result.locale).toBe("en-US");
    expect(result.currency).toBe("USD");
  });

  it("lets a pinned market overrule the model", async () => {
    const store = validStore();
    store.locale = "en-US";
    store.currency = "USD";
    const { service } = makeService(scriptedProvider(JSON.stringify(store)));

    const result = await service.generate({
      prompt: "Create an affordable gaming accessories store.",
      locale: "en-AE",
      currency: "AED",
    });

    expect(result.locale).toBe("en-AE");
    expect(result.currency).toBe("AED");
  });

  it("gives a Saudi store RTL and an Arabic-capable type stack", async () => {
    // ar-SA is right-to-left for the same reason ar-AE is. The fixture declares
    // rtl because the contract now insists on it — this used to pass an
    // ar-SA/ltr store, which the schema wrongly accepted and normalise then
    // silently contradicted. What is still worth asserting is the font swap:
    // Playfair Display has no Arabic glyphs, so an ar-SA store keeping it
    // renders as browser fallback.
    const store = validStore();
    store.locale = "ar-SA";
    store.direction = "rtl";
    const { service } = makeService(scriptedProvider(JSON.stringify(store)));

    const result = await service.generate({
      prompt: "Create a luxury oud house for customers in Riyadh.",
    });

    expect(result.direction).toBe("rtl");
    expect(["Cairo", "Tajawal"]).toContain(result.theme.typography.headingFont);
    expect(["Cairo", "Tajawal"]).toContain(result.theme.typography.bodyFont);
  });

  it("leaves a Latin store's direction and fonts alone", async () => {
    const { service } = makeService(scriptedProvider(JSON.stringify(validStore())));

    const result = await service.generate({ prompt: "Create a perfume store." });

    expect(result.direction).toBe("ltr");
    expect(result.theme.typography.headingFont).toBe("Playfair Display");
  });
});

describe("AiGenerationService — dead category links", () => {
  /** A store whose home page advertises one category nothing is filed under. */
  function storeWithDeadLink() {
    const store = validStore();
    store.products = store.products.map((p, i) => ({
      ...p,
      category: ["Perfume", "Oud", "Bukhoor"][i % 3]!,
    }));
    const home = store.pages[0]!;
    home.sections = [
      home.sections[0]!,
      {
        type: "categories",
        title: "Our Collections",
        categories: ["Perfume", "Oud", "Bukhoor", "Gifts"],
      },
      ...home.sections.slice(1),
    ] as never;
    return store;
  }

  it("drops the empty category instead of spending a repair pass on it", async () => {
    const provider = scriptedProvider(JSON.stringify(storeWithDeadLink()));
    const { service } = makeService(provider);

    const result = await service.generate({ prompt: "Create a perfume store." });

    const section = result.pages[0]!.sections.find((s) => s.type === "categories");
    expect(section?.type === "categories" && section.categories).toEqual([
      "Perfume",
      "Oud",
      "Bukhoor",
    ]);
    // One call, not two: re-prompting to delete a string is not worth a round trip.
    expect(provider.calls).toHaveLength(1);
  });

  it("still heals when the categories are bilingual", async () => {
    // Regression. The healer matched raw strings, so the moment categories
    // became {en, ar} pairs nothing matched, `sold` was empty, and it degraded
    // to a silent no-op — sending every dead-category generation into the
    // repair pass it exists to avoid.
    const store = validStore() as unknown as Record<string, unknown>;
    const shelved = [
      { en: "Perfume", ar: "عطور" },
      { en: "Oud", ar: "عود" },
      { en: "Bukhoor", ar: "بخور" },
    ];
    store.products = (store.products as Array<Record<string, unknown>>).map((p, i) => ({
      ...p,
      category: shelved[i % shelved.length],
    }));
    const pages = store.pages as Array<Record<string, unknown>>;
    const home = pages[0]!;
    home.sections = [
      (home.sections as unknown[])[0],
      {
        type: "categories",
        title: { en: "Our Collections", ar: "مجموعاتنا" },
        // The fourth is sold by nobody, in either language.
        categories: [...shelved, { en: "Gifts", ar: "هدايا" }],
      },
      ...(home.sections as unknown[]).slice(1),
    ];

    const provider = scriptedProvider(JSON.stringify(store));
    const { service } = makeService(provider);

    const result = await service.generate({ prompt: "Create a perfume store." });

    const section = result.pages[0]!.sections.find((s) => s.type === "categories");
    expect(section?.type === "categories" && section.categories).toHaveLength(3);
    expect(provider.calls).toHaveLength(1);
  });

  it("drops a category that is sold in English but dead in Arabic", async () => {
    // The asymmetric case the contract also enforces: a shopper reading Arabic
    // would click a shelf that has nothing on it, while the English storefront
    // looks perfect.
    const store = validStore() as unknown as Record<string, unknown>;
    const shelved = [
      { en: "Perfume", ar: "عطور" },
      { en: "Oud", ar: "عود" },
      { en: "Bukhoor", ar: "بخور" },
    ];
    store.products = (store.products as Array<Record<string, unknown>>).map((p, i) => ({
      ...p,
      category: shelved[i % shelved.length],
    }));
    const pages = store.pages as Array<Record<string, unknown>>;
    const home = pages[0]!;
    home.sections = [
      (home.sections as unknown[])[0],
      {
        type: "categories",
        title: { en: "Our Collections", ar: "مجموعاتنا" },
        categories: [
          ...shelved,
          // English matches a product; the Arabic half does not.
          { en: "Perfume", ar: "عطور فاخرة" },
        ],
      },
      ...(home.sections as unknown[]).slice(1),
    ];

    const provider = scriptedProvider(JSON.stringify(store));
    const { service } = makeService(provider);

    const result = await service.generate({ prompt: "Create a perfume store." });

    const section = result.pages[0]!.sections.find((s) => s.type === "categories");
    expect(section?.type === "categories" && section.categories).toHaveLength(3);
    expect(provider.calls).toHaveLength(1);
  });

  it("leaves a section alone when dropping would take it below the minimum", async () => {
    // Three categories is the floor. Healing into an invalid store would trade
    // a dead link for a rejected one, so the validator handles this instead.
    const store = validStore();
    store.products = store.products.map((p) => ({ ...p, category: "Perfume" }));
    store.pages[0]!.sections = [
      store.pages[0]!.sections[0]!,
      {
        type: "categories",
        title: "Collections",
        categories: ["Perfume", "Gifts", "Oud"],
      },
      ...store.pages[0]!.sections.slice(1),
    ] as never;

    const { service } = makeService(scriptedProvider(JSON.stringify(store), "{}"));
    await expect(
      service.generate({ prompt: "Create a perfume store." }),
    ).rejects.toThrow();
  });

  it("passes malformed output straight through to the validator", async () => {
    const { service } = makeService(scriptedProvider('{"products":"eight"}', "{}"));
    await expect(
      service.generate({ prompt: "Create a perfume store." }),
    ).rejects.toThrow();
  });
});

describe("AiGenerationService — invented image URLs", () => {
  it("discards a URL the model made up", async () => {
    // GPT-4o returned via.placeholder.com and dummyimage.com URLs for every
    // product of a gaming store. They pass the contract's URL check, so they
    // reached the storefront as grey boxes with the product name printed on
    // them — and they blocked the real image search from filling the field.
    const store = validStore();
    store.products = store.products.map((p, i) => ({
      ...p,
      imageUrl: `https://via.placeholder.com/300x200?text=Product+${i}`,
    })) as never;

    const { service } = makeService(scriptedProvider(JSON.stringify(store)));
    const result = await service.generate({ prompt: "Create a gaming store." });

    expect(result.products.every((p) => p.imageUrl === undefined)).toBe(true);
  });

  it("fills the field from image search instead", async () => {
    const found = "https://images.example.com/real-oud.jpg";
    const images = {
      async findForProducts(products: ReadonlyArray<{ category: string }>) {
        return products.map(() => found);
      },
    } as unknown as ImageSearchService;

    const service = new AiGenerationService(
      scriptedProvider(JSON.stringify(validStore())),
      new PromptService(),
      new MetricsService(),
      images,
    );
    const result = await service.generate({ prompt: "Create a perfume store." });

    expect(result.products.every((p) => p.imageUrl === found)).toBe(true);
  });
});
