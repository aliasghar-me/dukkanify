import { Injectable, Logger } from "@nestjs/common";
import { EventEmitter } from "node:events";

/** What changed. The client decides whether to reload; the server sends no data. */
export type StoreEventKind = "store_updated" | "store_status_changed";

export interface StoreEvent {
  kind: StoreEventKind;
  storeId: string;
  /**
   * The store's `updatedAt` after the write, as an ISO-8601 string.
   *
   * This is what lets a client tell someone else's change from the echo of its
   * own: the writer already holds this exact value as its concurrency token, so
   * an event matching it is news the client already has. Without it, every save
   * would raise a "changed elsewhere" banner in the tab that did the saving.
   */
  updatedAt: string;
}

/**
 * In-process pub/sub for store changes.
 *
 * ## What this is
 *
 * Every write path publishes here; `GET /store/:id/events` subscribes and
 * forwards over SSE. A second open tab therefore learns that the store moved
 * without polling, and can reload rather than discovering the change when its
 * own save is refused with a 409.
 *
 * ## What this is not
 *
 * A `node:events` emitter is bound to one process. With two API instances
 * behind a load balancer, a tab connected to instance A will not see a write
 * that landed on instance B. The fix is a shared bus — Redis pub/sub, the same
 * dependency the rate limiter and metrics want — and the shape here is chosen
 * so that swap is a change of transport behind this class, not a change to
 * anything that calls it.
 *
 * Stating that plainly is deliberate: a realtime feature that silently works
 * only at one replica is worse than no realtime feature, because nobody thinks
 * to check it.
 *
 * The payload carries no store data. A subscriber is authorised at connection
 * time, but ownership can change and a long-lived stream should not be a way to
 * keep receiving content after it does — so an event is a notification to go and
 * re-fetch through the normal, re-authorised path.
 */
@Injectable()
export class StoreEventsService {
  private readonly logger = new Logger(StoreEventsService.name);
  private readonly emitter = new EventEmitter();

  constructor() {
    // One listener per open tab per store. The default cap of 10 would print a
    // spurious leak warning for a merchant with a few tabs open.
    this.emitter.setMaxListeners(0);
  }

  publish(event: StoreEvent): void {
    this.emitter.emit(event.storeId, event);
  }

  /**
   * Subscribe to one store's events. Returns the unsubscribe function; the
   * caller must invoke it when the connection closes, or the listener — and the
   * closure holding the HTTP response — is retained for the life of the process.
   */
  subscribe(storeId: string, listener: (event: StoreEvent) => void): () => void {
    this.emitter.on(storeId, listener);
    return () => {
      this.emitter.off(storeId, listener);
    };
  }

  /** Diagnostic only: how many streams are attached right now. */
  subscriberCount(storeId: string): number {
    return this.emitter.listenerCount(storeId);
  }

  logSubscription(storeId: string): void {
    this.logger.debug(
      `SSE subscriber attached to ${storeId} (${this.subscriberCount(storeId)} total)`,
    );
  }
}
