import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import {
  type SyncStep,
  type TagValue,
  type TelemetrySync,
  receiveDeltas,
  receiveSnapshot,
  startSync,
} from '@scadalab/domain/telemetry';
import type { Subscription } from 'rxjs';
import { TelemetryApi } from './api/telemetry-api';
import { TELEMETRY_STREAM } from './telemetry-stream';

/** What the screens can show: waiting for the first snapshot, tags are here, or the server could not be reached. */
export type TagsState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly sequence: number; readonly tags: readonly TagValue[] }
  | { readonly status: 'error'; readonly message: string };

const SNAPSHOT_RETRY_MS = 5_000;

/**
 * The one place that holds tag values for the whole application (CLAUDE.md, rule 5: one subscription per tag).
 * Live: snapshot + sequence + deltas over the pure sync in @scadalab/domain/telemetry (ADR-0006). Starts when first
 * injected and runs for the life of the app.
 *
 * While it resynchronises (after a reconnect or a lost change) the screens keep the last tags: missing data is never
 * replaced by nothing (CLAUDE.md, rule 2); `liveness` says how fresh they are.
 *
 * Design: functional core, imperative shell — the sync rules are pure functions; this class only feeds them messages
 * and does what they ask (request a snapshot). Command–query separation: `state` and `tags` only read.
 */
@Injectable({ providedIn: 'root' })
export class TagStore {
  private readonly api = inject(TelemetryApi);
  private readonly stream = inject(TELEMETRY_STREAM);

  private sync: TelemetrySync = startSync();
  private snapshotRequest: Subscription | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  /** The last synchronised tags; kept while a resync runs. */
  private readonly shown = signal<{ readonly sequence: number; readonly tags: ReadonlyMap<string, TagValue> } | null>(
    null,
  );
  private readonly failure = signal<string | null>(null);

  /** Whether the tags are live: the screen says so when they are not (rule 2: the last values stay). */
  public readonly liveness = this.stream.liveness;

  public readonly state = computed<TagsState>(() => {
    const shown = this.shown();
    if (shown !== null) {
      return { status: 'ready', sequence: shown.sequence, tags: [...shown.tags.values()] };
    }
    const failure = this.failure();
    return failure === null ? { status: 'loading' } : { status: 'error', message: failure };
  });

  /** The tags sorted by name; empty until the first snapshot arrives. */
  public readonly tags = computed(() => {
    const state = this.state();
    return state.status === 'ready' ? [...state.tags].sort((a, b) => a.name.localeCompare(b.name)) : [];
  });

  public constructor() {
    const subscriptions = [
      this.stream.connected.subscribe(() => {
        this.apply({ state: startSync(), requestSnapshot: true });
      }),
      this.stream.messages.subscribe((change) => {
        // A message that does not match the contract: we cannot know what it changed, so start over.
        this.apply(
          change.ok ? receiveDeltas(this.sync, [change.value]) : { state: startSync(), requestSnapshot: true },
        );
      }),
    ];
    inject(DestroyRef).onDestroy(() => {
      subscriptions.forEach((subscription) => {
        subscription.unsubscribe();
      });
      this.snapshotRequest?.unsubscribe();
      clearTimeout(this.retryTimer);
    });
  }

  private apply(step: SyncStep): void {
    this.sync = step.state;
    if (step.state.phase === 'synced') {
      this.shown.set({ sequence: step.state.sequence, tags: step.state.tags });
      this.failure.set(null);
    }
    if (step.requestSnapshot) {
      this.requestSnapshot();
    }
  }

  /** One request at a time: a newer request replaces an older one, whose answer would be stale. */
  private requestSnapshot(): void {
    this.snapshotRequest?.unsubscribe();
    clearTimeout(this.retryTimer);
    this.snapshotRequest = this.api.getSnapshot().subscribe({
      next: (snapshot) => {
        this.apply(receiveSnapshot(this.sync, snapshot));
      },
      error: (error: unknown) => {
        // A failure is a state, not an exception: the screen says what happened, and the store tries again.
        this.failure.set(describe(error));
        this.retryTimer = setTimeout(() => {
          if (this.sync.phase === 'buffering') {
            this.requestSnapshot();
          }
        }, SNAPSHOT_RETRY_MS);
      },
    });
  }
}

const NO_ANSWER = new Set([0, 502, 503, 504]);

function describe(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    // 0: no answer at all; 502–504: a proxy in front (the dev server, later the web server) could not reach the SCADA.
    return NO_ANSWER.has(error.status)
      ? 'The SCADA server does not answer.'
      : `The SCADA server answered with HTTP ${String(error.status)}.`;
  }
  return 'The tags could not be loaded.';
}
