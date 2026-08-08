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
