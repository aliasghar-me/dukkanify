import { Injectable } from "@nestjs/common";

/**
 * A deliberately tiny in-process metrics registry.
 *
 * The point is not to replace Prometheus — it is to prove the system is
 * *instrumented*: every generation, save and auth outcome increments a named
 * counter, and latencies are recorded so p50/p95 are answerable rather than
 * guessed. Swapping this for a real client is a one-file change because nothing
 * else imports a vendor SDK.
 *
 * In-process counters are per-instance and reset on restart, which is fine for
 * a single node and explicitly wrong at horizontal scale — see docs/architecture.md
 * for the Prometheus/OpenTelemetry migration this shape is designed for.
 */

export type CounterName =
  | "generation_started"
  | "generation_completed"
  | "generation_failed"
  | "section_regeneration_started"
  | "section_regeneration_completed"
  | "section_regeneration_failed"
  | "store_created"
  | "store_saved"
  | "store_published"
  | "authentication_success"
  | "authentication_failure"
  | "rate_limit_exceeded"
  | "database_error";

export interface MetricsSnapshot {
  counters: Record<string, number>;
  latencies: Record<string, { count: number; p50: number; p95: number; max: number }>;
  uptimeSeconds: number;
}

/** Bounded so a long-running process can't grow this without limit. */
const MAX_SAMPLES = 1000;

@Injectable()
export class MetricsService {
  private readonly counters = new Map<string, number>();
  private readonly latencies = new Map<string, number[]>();
  private readonly startedAt = Date.now();

  increment(name: CounterName, by = 1): void {
    this.counters.set(name, (this.counters.get(name) ?? 0) + by);
  }

  /** Records a duration in milliseconds under a named histogram. */
  observe(name: string, durationMs: number): void {
    const samples = this.latencies.get(name) ?? [];
    samples.push(durationMs);
    if (samples.length > MAX_SAMPLES) samples.shift();
    this.latencies.set(name, samples);
  }

  snapshot(): MetricsSnapshot {
    const latencies: MetricsSnapshot["latencies"] = {};
    for (const [name, samples] of this.latencies) {
      const sorted = [...samples].sort((a, b) => a - b);
      latencies[name] = {
        count: sorted.length,
        p50: percentile(sorted, 0.5),
        p95: percentile(sorted, 0.95),
        max: sorted[sorted.length - 1] ?? 0,
      };
    }
    return {
      counters: Object.fromEntries(this.counters),
      latencies,
      uptimeSeconds: Math.round((Date.now() - this.startedAt) / 1000),
    };
  }
}

function percentile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.floor(q * sorted.length));
  return Math.round(sorted[index] ?? 0);
}
