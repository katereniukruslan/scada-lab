import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { TagValue } from '@scadalab/domain/telemetry';
import { TelemetryApi } from './api/telemetry-api';

/** What the screens can show: the request is running, tags are here, or the server could not be reached. */
export type TagsState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly sequence: number; readonly tags: readonly TagValue[] }
  | { readonly status: 'error'; readonly message: string };

/**
 * The one place that holds tag values for the whole application (CLAUDE.md, rule 5: one subscription per tag).
 * Stage 0, step 2: the snapshot only (GET /api/v1/tags); the SignalR deltas and their sequence come next (ADR-0006).
 * Design: command–query separation — load() changes the state, `state` and `tags` only read it.
 */
@Injectable({ providedIn: 'root' })
export class TagStore {
  private readonly api = inject(TelemetryApi);
  private readonly current = signal<TagsState>({ status: 'loading' });

  public readonly state = this.current.asReadonly();
  /** The tags sorted by name; empty until the snapshot arrives. */
  public readonly tags = computed(() => {
    const state = this.current();
    return state.status === 'ready' ? [...state.tags].sort((a, b) => a.name.localeCompare(b.name)) : [];
  });

  /** Requests the snapshot again. A failure is a state, not an exception: the screen says what happened. */
  public load(): void {
    this.current.set({ status: 'loading' });
    this.api.getSnapshot().subscribe({
      next: (snapshot) => {
        this.current.set({ status: 'ready', sequence: snapshot.sequence, tags: snapshot.tags });
      },
      error: (error: unknown) => {
        this.current.set({ status: 'error', message: describe(error) });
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
