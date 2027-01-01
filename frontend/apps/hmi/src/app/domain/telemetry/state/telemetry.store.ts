import { computed, ErrorHandler, inject } from '@angular/core';

import { pipe, Subject, switchMap, takeUntil, tap } from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod, type RxMethod } from '@ngrx/signals/rxjs-interop';

import { staleUnlessConnected, type ParseResult } from '../../../core/channels';
import { CONTRACT_MISMATCH, describeDataError } from '../../../core/errors';
import { Loadable } from '../../../core/loadable';
import { injectRetrySchedule } from '../../../core/retry';
import { TELEMETRY_STREAM } from '../api/telemetry-stream';
import { TelemetryApi } from '../api/telemetry.api';
import type { KnownTags, TagChanges } from '../model/tag';
import { TelemetrySync, type SyncStep } from './telemetry-sync';

type Synced = Extract<TelemetrySync, { phase: 'synced' }>;
type Buffering = Extract<TelemetrySync, { phase: 'buffering' }>;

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

function received(state: TelemetryState): Loadable<KnownTags> {
    const last = lastSynced(state);
    const error = errorOf(state);
    const known = last === null ? Loadable.loading : Loadable.result(last);

    if (error !== null) return Loadable.afterFailure(known, error);

    return state.phase === 'synced' ? known : Loadable.toStale(known);
}

export const TelemetryStore = signalStore(
    withState<{ _telemetry: TelemetryState; _rejected: readonly string[] }>({
        _telemetry: { phase: 'connecting', last: null },
        _rejected: [],
    }),
    withProps(() => ({
        _stream: inject(TELEMETRY_STREAM),
        _api: inject(TelemetryApi),
        _errors: inject(ErrorHandler),
    })),
    withComputed(({ _telemetry, _rejected, _stream }) => ({
        data: computed((): Loadable<KnownTags> => {
            const known = received(_telemetry());

            return _rejected().length > 0
                ? Loadable.afterFailure(known, CONTRACT_MISMATCH)
                : staleUnlessConnected(known, _stream.state());
        }),
    })),
    withMethods((store) => {
        const retries = injectRetrySchedule()(() => {
            if (store._stream.state() === 'connected') startOver(errorOf(store._telemetry()));
        });

        const overflow = new Subject<void>();
        const requestSnapshot: RxMethod<void> = rxMethod(
            pipe(
                switchMap(() =>
                    retries
                        .request(
                            () => store._api.getSnapshot(),
                            (error) => {
                                fail(describeDataError(error, 'tags'));
                            },
                        )
                        .pipe(
                            takeUntil(overflow),
                            tap((snapshot) => {
                                // While messages keep failing the contract, a snapshot that worked is not a recovery.
                                if (store._rejected().length === 0) retries.recovered();
                                follow((state) => TelemetrySync.receiveSnapshot(state, snapshot));
                            }),
                        ),
                ),
            ),
        );

        function startOver(error: string | null): void {
            patchState(store, {
                _telemetry: { ...TelemetrySync.start(), last: lastSynced(store._telemetry()), error },
            });
            requestSnapshot();
        }

        function fail(error: string): void {
            patchState(store, { _telemetry: { phase: 'failed', last: lastSynced(store._telemetry()), error } });
        }

        function follow(advance: (state: TelemetrySync) => SyncStep): void {
            const current = store._telemetry();

            if (current.phase === 'connecting' || current.phase === 'failed') return;
            const { state, snapshot } = advance(current);

            if (snapshot === 'retry') {
                // LIVE-4: the in-flight snapshot may predate discarded changes.
                overflow.next();
                fail('Too many telemetry changes arrived while loading. Retrying automatically.');
                retries.failed();

                return;
            }

            if (snapshot === 'now') startOver(null);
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

            if (phase === 'connecting') fail(CONTRACT_MISMATCH);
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
                    if (message.ok) follow((state) => TelemetrySync.receiveChanges(state, message.value));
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
