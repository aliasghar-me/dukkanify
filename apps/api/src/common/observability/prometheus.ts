import type { MetricsSnapshot } from "./metrics.service";

/**
 * Render a snapshot in the Prometheus text exposition format.
 *
 * ## Why this, rather than putting metrics in Redis
 *
 * Rate limiting needs *shared* state — the budget belongs to the user, not to
 * whichever replica answered. Metrics do not: Prometheus scrapes every instance
 * separately and aggregates at query time, so per-process counters are not the
 * bug here, they are the expected input. Pushing them through Redis would add a
 * write on every request to produce a number the scraper can already compute.
 *
 * So the gap that mattered was the *format*, not the storage: until now the
 * numbers were only readable as JSON by a human. This makes them scrapeable.
 *
 * Latencies are exported as a summary with pre-computed quantiles. Those cannot
 * be aggregated across instances (the average of two p95s is not a p95) — a
 * histogram with buckets can be, and is the migration when there is more than
 * one replica to aggregate.
 */
export function renderPrometheus(snapshot: MetricsSnapshot): string {
  const lines: string[] = [];

  for (const [name, value] of Object.entries(snapshot.counters)) {
    const metric = `dukkanify_${name}_total`;
    lines.push(`# HELP ${metric} Total ${name.replace(/_/g, " ")} events.`);
    lines.push(`# TYPE ${metric} counter`);
    lines.push(`${metric} ${value}`);
  }

  for (const [name, stats] of Object.entries(snapshot.latencies)) {
    const metric = `dukkanify_${slug(name)}_duration_ms`;
    lines.push(`# HELP ${metric} Observed duration of ${name} in milliseconds.`);
    lines.push(`# TYPE ${metric} summary`);
    lines.push(`${metric}{quantile="0.5"} ${stats.p50}`);
    lines.push(`${metric}{quantile="0.95"} ${stats.p95}`);
    lines.push(`${metric}_max ${stats.max}`);
    lines.push(`${metric}_count ${stats.count}`);
  }

  lines.push("# HELP dukkanify_uptime_seconds Seconds since this instance started.");
  lines.push("# TYPE dukkanify_uptime_seconds gauge");
  lines.push(`dukkanify_uptime_seconds ${snapshot.uptimeSeconds}`);

  // A trailing newline is part of the format; a scraper rejects a body without it.
  return `${lines.join("\n")}\n`;
}

/** Metric names may only contain `[a-zA-Z0-9_:]`; histogram names are free text. */
function slug(name: string): string {
  return name
    .trim()
    .replace(/[^a-zA-Z0-9_:]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}
