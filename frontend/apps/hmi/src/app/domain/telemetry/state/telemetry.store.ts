import { computed, ErrorHandler, inject } from '@angular/core';

import { catchError, defer, EMPTY, pipe, switchMap, tap } from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod, type RxMethod } from '@ngrx/signals/rxjs-interop';

import { injectRetrySchedule } from '../../../core/channels';
import { CONTRACT_MISMATCH, describeDataError, isRetryable, NO_RESPONSE } from '../../../core/errors';
import type { ParseResult } from '../api/tag.schema';
import { TelemetryApi } from '../api/telemetry.api';
import { TELEMETRY_STREAM } from '../api/telemetry.token';
import type { TagChanges, TagValue } from '../model/tag';
import { receiveChanges, receiveSnapshot, startSync, type SyncStep, type TelemetrySync } from './telemetry-sync';

type Synced = Extract<TelemetrySync, { phase: 'synced' }>;
type Buffering = Extract<TelemetrySync, { phase: 'buffering' }>;

/**
 * - `connecting`: not subscribed yet, so nothing is asked for.
 * - `buffering`: a snapshot is asked for. `error` is why the attempt before it failed.
 * - `failed`: no snapshot. The next attempt comes after a pause or with the next connection.
 * - `synced`: values follow the changes.
 */
type TelemetryState =
    | { readonly phase: 'connecting'; readonly last: null }
    | (Buffering & { readonly last: Synced | null; readonly error: string | null })
    | { readonly phase: 'failed'; readonly last: Synced | null; readonly error: string }
    | Synced;

function lastSynced(state: TelemetryState): Synced | null {
    return state.phase === 'synced' ? state : state.last;
}

function errorOf(state: TelemetryState): string | null {
    return state.phase === 'buffering' || state.phase === 'failed' ? state.error : null;
}

export const TelemetryStore = signalStore(
    { providedIn: 'root' },
    withState<{ _telemetry: TelemetryState; _rejected: readonly string[] }>({
        _telemetry: { phase: 'connecting', last: null },
        /** Why messages of this connection were refused by the schema, each reason once. */
        _rejected: [],
    }),
    withProps(() => ({
        _stream: inject(TELEMETRY_STREAM),
        _api: inject(TelemetryApi),
        _errors: inject(ErrorHandler),
    })),
    withComputed(({ _telemetry, _rejected, _stream }) => {
        const snapshot = computed(() => lastSynced(_telemetry()));
        const isLive = computed(
            () => _telemetry().phase === 'synced' && _stream.liveness() === 'live' && _rejected().length === 0,
        );
        const error = computed(() => {
            if (_rejected().length > 0) return CONTRACT_MISMATCH;
            const failure = errorOf(_telemetry());

            if (failure !== null) return failure;

            return _stream.liveness() === 'interrupted' && snapshot() === null ? NO_RESPONSE : null;
        });

        return {
            error,
            hasData: computed(() => snapshot() !== null),
            isLoading: computed(() => {
                const { phase } = _telemetry();

                return (
                    (phase === 'connecting' || phase === 'buffering') &&
                    errorOf(_telemetry()) === null &&
                    _stream.liveness() !== 'interrupted'
                );
            }),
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
        const retries = injectRetrySchedule()(() => {
            // Without a link the next connection starts over anyway.
            if (store._stream.liveness() === 'live') startOver(errorOf(store._telemetry()));
        });

        const requestSnapshot: RxMethod<void> = rxMethod(
            pipe(
                switchMap(() =>
                    defer(() => store._api.getSnapshot()).pipe(
                        catchError((error: unknown) => {
                            fail(describeDataError(error, 'tags'));
                            if (isRetryable(error)) retries.failed();

                            return EMPTY;
                        }),
                        tap((snapshot) => {
                            // While messages keep failing the contract, a snapshot that worked is not a recovery.
                            if (store._rejected().length === 0) retries.recovered();
                            follow((state) => receiveSnapshot(state, snapshot));
                        }),
                    ),
                ),
            ),
        );

        function startOver(error: string | null): void {
            patchState(store, { _telemetry: { ...startSync(), last: lastSynced(store._telemetry()), error } });
            requestSnapshot();
        }

        function fail(error: string): void {
            patchState(store, { _telemetry: { phase: 'failed', last: lastSynced(store._telemetry()), error } });
        }

        function follow(advance: (state: TelemetrySync) => SyncStep): void {
            const current = store._telemetry();

            if (current.phase === 'connecting' || current.phase === 'failed') return;
            const { state, requestSnapshot: isGap } = advance(current);

            if (isGap) startOver(null);
            else if (state.phase === 'synced') patchState(store, { _telemetry: state });
            else patchState(store, { _telemetry: { ...state, last: lastSynced(current), error: errorOf(current) } });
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
            const { phase } = store._telemetry();

            if (phase === 'connecting') fail(CONTRACT_MISMATCH); // refused subscription: only a new connection helps
            if (phase === 'synced') {
                fail(CONTRACT_MISMATCH);
                retries.failed();
            }
        }

        return {
            _connected: rxMethod<unknown>(
                tap(() => {
                    patchState(store, { _rejected: [] });
                    retries.recovered();
                    startOver(null);
                }),
            ),
            _received: rxMethod<ParseResult<TagChanges>>(
                tap((message) => {
                    if (message.ok) follow((state) => receiveChanges(state, message.value));
                    else reject(message.error);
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
