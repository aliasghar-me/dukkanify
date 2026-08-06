import type { GenerationEvent, StoreDefinition } from "@dukkanify/core";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/** Shared fetch that sends the session cookie to the API. */
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export const authUrl = `${API}/auth/google`;

export function getMe(): Promise<AuthUser> {
  return api<AuthUser>("/auth/me");
}

export interface StoreSummary {
  id: string;
  name: string;
  slug: string;
  status: string;
  updatedAt: string;
}

export function listStores(): Promise<StoreSummary[]> {
  return api<StoreSummary[]>("/store");
}

export function saveStore(body: {
  storeId?: string;
  label: string;
  store: StoreDefinition;
}) {
  return api("/store", { method: "POST", body: JSON.stringify(body) });
}

/**
 * Stream generation events (SSE). We render section-by-section progress in the
 * builder while the model works, then hand the final validated store to the
 * renderer. onEvent is called for each milestone.
 */
export async function generateStoreStream(
  input: { prompt: string; locale: "en-AE" | "ar-AE"; currency: "AED" },
  onEvent: (e: GenerationEvent) => void,
): Promise<void> {
  const res = await fetch(`${API}/ai/generate/stream`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.body) throw new Error("No stream body");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";
    for (const chunk of chunks) {
      const line = chunk.replace(/^data:\s*/, "").trim();
      if (line) onEvent(JSON.parse(line) as GenerationEvent);
    }
  }
}
