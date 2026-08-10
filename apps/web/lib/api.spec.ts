import { describe, it, expect, vi, afterEach } from "vitest";
import { ApiError, getMe, listStores, saveStore } from "./api";

/** Reply with a given status and JSON body, as the API would. */
function respondWith(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return vi.fn(async () =>
    Object.assign(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json", ...headers },
      }),
    ),
  );
}

function stubFetch(implementation: typeof fetch) {
  vi.stubGlobal("fetch", implementation);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("api client — error contract", () => {
  it("turns a network failure into an ApiError, never a raw TypeError", async () => {
    stubFetch(
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }) as unknown as typeof fetch,
    );

    const error = await getMe().catch((e: unknown) => e);

    // A raw `TypeError: Failed to fetch` reaching a component is both an
    // unhandled rejection and a message no user can act on.
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("network_error");
    expect((error as ApiError).message).toMatch(/check your connection/i);
  });

  it("reports a network failure as retryable", async () => {
    stubFetch(
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }) as unknown as typeof fetch,
    );

    const error = (await getMe().catch((e: unknown) => e)) as ApiError;
    expect(error.isRetryable).toBe(true);
  });

  it("carries the server's machine-readable code and request id", async () => {
    stubFetch(
      respondWith(404, {
        error: { code: "not_found", message: "Store not found", requestId: "req-7" },
      }) as unknown as typeof fetch,
    );

    const error = (await listStores().catch((e: unknown) => e)) as ApiError;

    expect(error.status).toBe(404);
    expect(error.code).toBe("not_found");
    // Worth surfacing so a user can quote it in a bug report.
    expect(error.requestId).toBe("req-7");
  });

  it("falls back to the x-request-id header when the envelope omits it", async () => {
    stubFetch(
      respondWith(
        500,
        { error: { code: "internal_error" } },
        {
          "x-request-id": "req-from-header",
        },
      ) as unknown as typeof fetch,
    );

    const error = (await listStores().catch((e: unknown) => e)) as ApiError;
    expect(error.requestId).toBe("req-from-header");
  });

  it("prefers a human sentence over the server's wording for known codes", async () => {
    stubFetch(
      respondWith(429, {
        error: { code: "upstream_rate_limited", message: "429 Too Many Requests" },
      }) as unknown as typeof fetch,
    );

    const error = (await listStores().catch((e: unknown) => e)) as ApiError;

    // The vendor's limit is not the merchant's fault; "you're too fast" would
    // send them away to wait out a limit that was never theirs.
    expect(error.message).toMatch(/AI service is busy/i);
  });

  it("survives an error response that is not JSON at all", async () => {
    // A proxy or load balancer returning an HTML error page.
    stubFetch(
      vi.fn(
        async () => new Response("<html>502 Bad Gateway</html>", { status: 502 }),
      ) as unknown as typeof fetch,
    );

    const error = (await listStores().catch((e: unknown) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    // And the HTML never reaches the user as a "message".
    expect(error.message).not.toMatch(/</);
  });

  it("classifies a stale write as a conflict rather than something to retry", async () => {
    stubFetch(
      respondWith(409, {
        error: { code: "conflict", message: "This store was changed somewhere else" },
      }) as unknown as typeof fetch,
    );

    const error = (await saveStore({
      label: "Edit",
      store: {} as never,
    }).catch((e: unknown) => e)) as ApiError;

    expect(error.isConflict).toBe(true);
    // Repeating the identical request would fail identically, so the UI must
    // offer a choice, not a retry button.
    expect(error.isRetryable).toBe(false);
  });

  it("treats a 401 as the signed-out state, not a failure", async () => {
    stubFetch(
      respondWith(401, { error: { code: "unauthenticated" } }) as unknown as typeof fetch,
    );

    const error = (await getMe().catch((e: unknown) => e)) as ApiError;
    expect(error.isUnauthenticated).toBe(true);
  });

  it("surfaces which field was wrong, not just that something was", async () => {
    // The bug this exists for: a merchant pasted an 1869-character brief into
    // the builder, the API answered 400 with
    //   message: "Validation failed"
    //   details: [{ message: "Keep your description under 1000 characters" }]
    // and the client showed the top-level wording. "Validation failed" tells a
    // user that something is wrong and nothing about what, so the click looked
    // like it had simply done nothing. The sentence that could have fixed it in
    // one edit was in the envelope the whole time and was parsed away.
    stubFetch(
      respondWith(400, {
        error: {
          code: "validation_failed",
          message: "Validation failed",
          requestId: "req-9",
          details: [
            {
              code: "too_big",
              maximum: 1000,
              message: "Keep your description under 1000 characters",
              path: ["prompt"],
            },
          ],
        },
      }) as unknown as typeof fetch,
    );

    const error = (await listStores().catch((e: unknown) => e)) as ApiError;

    expect(error.status).toBe(400);
    expect(error.code).toBe("validation_failed");
    expect(error.message).toMatch(/under 1000 characters/i);
    expect(error.message).not.toBe("Validation failed");
    // Still not something to retry unchanged — the same body fails the same way.
    expect(error.isRetryable).toBe(false);
  });

  it("keeps the generic wording when a validation error carries no details", async () => {
    stubFetch(
      respondWith(400, {
        error: { code: "validation_failed", message: "Validation failed" },
      }) as unknown as typeof fetch,
    );

    const error = (await listStores().catch((e: unknown) => e)) as ApiError;
    expect(error.message).toBe("Validation failed");
  });

  it("ignores a details entry that carries no usable sentence", async () => {
    // `details` is shaped by whatever threw. An entry without a string message
    // must not blank the error — an empty message is worse than a vague one.
    stubFetch(
      respondWith(400, {
        error: {
          code: "validation_failed",
          message: "Validation failed",
          details: [{ code: "custom", path: ["prompt"] }],
        },
      }) as unknown as typeof fetch,
    );

    const error = (await listStores().catch((e: unknown) => e)) as ApiError;
    expect(error.message).toBe("Validation failed");
  });
});

describe("api client — requests", () => {
  it("sends credentials so the session cookie reaches the API", async () => {
    const fetchMock = respondWith(200, { id: "u1", email: "a@b.c", name: "Abdullah" });
    stubFetch(fetchMock as unknown as typeof fetch);

    await getMe();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/auth/me"),
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("passes the pagination cursor through, encoded", async () => {
    const fetchMock = respondWith(200, { items: [], nextCursor: null });
    stubFetch(fetchMock as unknown as typeof fetch);

    await listStores("cursor/with+specials");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("cursor=cursor%2Fwith%2Bspecials"),
      expect.anything(),
    );
  });
});
