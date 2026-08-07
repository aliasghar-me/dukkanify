import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { ThrottlerException } from "@nestjs/throttler";
import type { ArgumentsHost } from "@nestjs/common";
import { AllExceptionsFilter } from "./all-exceptions.filter";
import { AppError } from "./app-error";

interface Captured {
  status: number;
  body: {
    error: { code: string; message: string; details?: unknown; requestId?: string };
  };
}

/** Minimal ArgumentsHost double capturing what the filter would have sent. */
function hostFor(options: { headersSent?: boolean } = {}) {
  const captured: Partial<Captured> = {};
  const res = {
    headersSent: options.headersSent ?? false,
    status: vi.fn(function (this: unknown, code: number) {
      captured.status = code;
      return res;
    }),
    json: vi.fn((body: Captured["body"]) => {
      captured.body = body;
      return res;
    }),
    end: vi.fn(),
  };
  const req = {
    method: "POST",
    originalUrl: "/store",
    requestId: "req-123",
  };
  const host = {
    switchToHttp: () => ({ getResponse: () => res, getRequest: () => req }),
  } as unknown as ArgumentsHost;

  return { host, res, captured: captured as Captured };
}

let filter: AllExceptionsFilter;

beforeEach(() => {
  filter = new AllExceptionsFilter();
});

describe("AllExceptionsFilter — status mapping", () => {
  it.each([
    ["validation_failed", 400],
    ["unauthenticated", 401],
    ["forbidden", 403],
    ["not_found", 404],
    ["conflict", 409],
    ["rate_limited", 429],
    ["ai_invalid_output", 422],
    ["upstream_unavailable", 503],
    ["upstream_timeout", 504],
  ] as const)("maps the %s domain error to %i", (kind, status) => {
    const { host, captured } = hostFor();

    filter.catch(new AppError(kind, "Something specific happened"), host);

    expect(captured.status).toBe(status);
    expect(captured.body.error.code).toBe(kind);
    expect(captured.body.error.message).toBe("Something specific happened");
  });

  it.each([
    [() => new BadRequestException("bad"), 400, "validation_failed"],
    [() => new UnauthorizedException(), 401, "unauthenticated"],
    [() => new ForbiddenException(), 403, "forbidden"],
    [() => new NotFoundException(), 404, "not_found"],
    [() => new ThrottlerException(), 429, "rate_limited"],
  ])("normalises Nest's own exceptions (%#)", (make, status, code) => {
    const { host, captured } = hostFor();
    filter.catch(make(), host);
    expect(captured.status).toBe(status);
    expect(captured.body.error.code).toBe(code);
  });

  it("attaches the correlation id so a user report maps to a log line", () => {
    const { host, captured } = hostFor();
    filter.catch(new AppError("not_found", "Store not found"), host);
    expect(captured.body.error.requestId).toBe("req-123");
  });
});

describe("AllExceptionsFilter — leak prevention", () => {
  it("never returns an unexpected error's message or stack", () => {
    const { host, captured } = hostFor();

    filter.catch(
      new Error("connect ECONNREFUSED postgres://admin:hunter2@10.0.0.5:5432"),
      host,
    );

    expect(captured.status).toBe(500);
    expect(captured.body.error.code).toBe("internal_error");
    const serialised = JSON.stringify(captured.body);
    expect(serialised).not.toContain("hunter2");
    expect(serialised).not.toContain("ECONNREFUSED");
    expect(serialised).not.toContain("stack");
  });

  it("does not serialise a domain error's log context", () => {
    const { host, captured } = hostFor();

    filter.catch(
      new AppError("not_found", "Store not found", {
        context: { storeId: "secret-id", ownerId: "other-user" },
      }),
      host,
    );

    const serialised = JSON.stringify(captured.body);
    expect(serialised).not.toContain("secret-id");
    expect(serialised).not.toContain("other-user");
  });

  it("handles a thrown non-Error without crashing the filter", () => {
    const { host, captured } = hostFor();
    filter.catch("just a string", host);
    expect(captured.status).toBe(500);
    expect(captured.body.error.code).toBe("internal_error");
  });

  it("ends the response instead of writing JSON once SSE headers are flushed", () => {
    const { host, res } = hostFor({ headersSent: true });

    filter.catch(new AppError("upstream_timeout", "Too slow"), host);

    // Writing a JSON body mid-stream would corrupt the event stream.
    expect(res.json).not.toHaveBeenCalled();
    expect(res.end).toHaveBeenCalled();
  });
});

describe("AllExceptionsFilter — validation details", () => {
  it("passes field-level issues through on a 400 so a form can highlight them", () => {
    const { host, captured } = hostFor();

    filter.catch(
      new BadRequestException({
        message: "Validation failed",
        errors: [{ path: ["prompt"], message: "Too short" }],
      }),
      host,
    );

    expect(captured.status).toBe(400);
    expect(captured.body.error.details).toEqual([
      { path: ["prompt"], message: "Too short" },
    ]);
  });

  it("omits details on non-400 responses", () => {
    const { host, captured } = hostFor();
    filter.catch(new NotFoundException(), host);
    expect(captured.body.error.details).toBeUndefined();
  });
});
