import { computed, ErrorHandler, inject } from '@angular/core';

import { catchError, defer, EMPTY, of, pipe, switchMap, tap, timer } from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod, type RxMethod } from '@ngrx/signals/rxjs-interop';

import { CONTRACT_MISMATCH, describeDataError, NO_RESPONSE } from '../../../core/errors';
import type { ParseResult } from '../api/tag.schema';
import { TelemetryApi } from '../api/telemetry.api';
import { TELEMETRY_STREAM } from '../api/telemetry.token';
import type { TagChanges, TagValue } from '../model/tag';
import { receiveChanges, receiveSnapshot, startSync, type SyncStep, type TelemetrySync } from './telemetry-sync';

type Synced = Extract<TelemetrySync, { phase: 'synced' }>;

type TelemetryState =
    | Synced
    | (Extract<TelemetrySync, { phase: 'buffering' }> & {
          readonly previous: Synced | null;
          readonly error: string | null;
      });

function lastSnapshot(state: TelemetryState): Synced | null {
    return state.phase === 'synced' ? state : state.previous;
}

/** `connecting`: not asked for yet, the link comes first. `failed`: nothing more comes until the next connection. */
type SnapshotRequest = 'connecting' | 'loading' | 'loaded' | 'failed';

const RESYNC_DELAY_MS = 5_000;

export const TelemetryStore = signalStore(
    { providedIn: 'root' },
    withState<{ _telemetry: TelemetryState; _rejected: readonly string[]; _snapshot: SnapshotRequest }>(() => ({
        _telemetry: { ...startSync(), previous: null, error: null },
        /** Why messages of this connection were refused by the schema, each reason once. */
        _rejected: [],
        _snapshot: 'connecting',
    })),
    withProps(() => ({
        _stream: inject(TELEMETRY_STREAM),
        _api: inject(TelemetryApi),
        _errors: inject(ErrorHandler),
    })),
    withComputed(({ _telemetry, _rejected, _snapshot, _stream }) => {
        const snapshot = computed(() => lastSnapshot(_telemetry()));
        const isLive = computed(
            () => _telemetry().phase === 'synced' && _stream.liveness() === 'live' && _rejected().length === 0,
        );
        const error = computed(() => {
            const current = _telemetry();

            if (_rejected().length > 0) return CONTRACT_MISMATCH;
            if (current.phase === 'buffering' && current.error !== null) return current.error;

            return _stream.liveness() === 'interrupted' && snapshot() === null ? NO_RESPONSE : null;
        });

        return {
            error,
            hasData: computed(() => snapshot() !== null),
            isLoading: computed(
                () =>
                    (_snapshot() === 'connecting' || _snapshot() === 'loading') && _stream.liveness() !== 'interrupted',
            ),
            isLive,
            isStale: computed(() => snapshot() !== null && !isLive()),
            sequence: computed(() => snapshot()?.sequence ?? null),
            tags: computed((): readonly TagValue[] => {
                const current = snapshot();

                return current === null ? [] : [...current.tags.values()].sort((a, b) => a.name.localeCompare(b.name));
            }),
        };
    }),
    withMethods((store) => {
        const requestSnapshot: RxMethod<number> = rxMethod(
            pipe(
                switchMap((delayMs) => (delayMs === 0 ? of(delayMs) : timer(delayMs))),
                tap(() => {
                    patchState(store, { _snapshot: 'loading' });
                }),
                switchMap(() =>
                    defer(() => store._api.getSnapshot()).pipe(
                        catchError((error: unknown) => {
                            const current = store._telemetry();
                            patchState(store, { _snapshot: 'failed' });

                            if (current.phase === 'buffering') {
                                patchState(store, {
                                    _telemetry: { ...current, error: describeDataError(error, 'tags') },
                                });
                            }

                            return EMPTY;
                        }),
                        tap((snapshot) => {
                            patchState(store, { _snapshot: 'loaded' });
                            apply(receiveSnapshot(store._telemetry(), snapshot));
                        }),
                    ),
                ),
            ),
        );

        function apply(step: SyncStep, snapshotDelayMs = 0): void {
            const current = store._telemetry();

            if (step.state === current) return;
            const next: TelemetryState =
                step.state.phase === 'synced'
                    ? step.state
                    : {
                          ...step.state,
                          previous: lastSnapshot(current),
                          error: current.phase === 'buffering' && !step.requestSnapshot ? current.error : null,
                      };
            patchState(store, { _telemetry: next });
            if (step.requestSnapshot) requestSnapshot(snapshotDelayMs);
        }

        /**
         * Server and page disagree on the contract. Never silent: the reason goes to the ErrorHandler, the screens say
         * so until the next connection. It does not throw: that would end the stream and leave old values on screen as
         * live ones. Other tags still come with a snapshot, after a pause, since the next message may fail as well.
         */
        function reject(reason: string): void {
            if (!store._rejected().includes(reason)) {
                patchState(store, { _rejected: [...store._rejected(), reason] });
                store._errors.handleError(new Error(`A telemetry message does not match the contract: ${reason}`));
            }
            if (store._snapshot() === 'connecting') patchState(store, { _snapshot: 'failed' }); // no subscription
            if (store._telemetry().phase === 'synced') {
                apply({ state: startSync(), requestSnapshot: true }, RESYNC_DELAY_MS);
            }
        }

        return {
            _connected: rxMethod<unknown>(
                tap(() => {
                    patchState(store, { _rejected: [] });
                    apply({ state: startSync(), requestSnapshot: true });
                }),
            ),
            _received: rxMethod<ParseResult<TagChanges>>(
                tap((message) => {
                    if (!message.ok) reject(message.error);
                    else if (store._snapshot() !== 'failed') apply(receiveChanges(store._telemetry(), message.value));
                }),
            ),
        };
    }),
    withHooks({
        onInit(store) {
            store._connected(store._stream.connected);
            store._received(store._stream.messages);
        },
    }),
);

export type TelemetryStore = InstanceType<typeof TelemetryStore>;
