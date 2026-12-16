import { computed, inject } from '@angular/core';

import { defer, pipe, retry, switchMap, tap, timer } from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod, type RxMethod } from '@ngrx/signals/rxjs-interop';

import { describeDataError, NO_RESPONSE } from '../../../core/errors';
import type { ParseResult } from '../api/hub-messages';
import { TelemetryApi } from '../api/telemetry-api';
import { TELEMETRY_STREAM } from '../api/telemetry-stream';
import type { TagValue } from '../model/tag';
import type { TagDelta } from '../model/tag-messages';
import { receiveDeltas, receiveSnapshot, startSync, type SyncStep, type TelemetrySync } from './telemetry-sync';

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

const SNAPSHOT_RETRY_MS = 5_000;

/** One subscription for all screens. Only a synchronized snapshot on an open channel is live (ADR-0006, ADR-0028). */
export const TagStore = signalStore(
    { providedIn: 'root' },
    withState<{ _telemetry: TelemetryState }>(() => ({
        _telemetry: { ...startSync(), previous: null, error: null },
    })),
    withProps(() => ({
        _stream: inject(TELEMETRY_STREAM),
        _api: inject(TelemetryApi),
    })),
    withComputed(({ _telemetry, _stream }) => {
        const snapshot = computed(() => lastSnapshot(_telemetry()));
        const error = computed(() => {
            const current = _telemetry();

            if (current.phase === 'buffering' && current.error !== null) return current.error;

            return _stream.liveness() === 'interrupted' && snapshot() === null ? NO_RESPONSE : null;
        });

        return {
            error,
            hasData: computed(() => snapshot() !== null),
            isLoading: computed(() => snapshot() === null && error() === null),
            isLive: computed(() => _telemetry().phase === 'synced' && _stream.liveness() === 'live'),
            sequence: computed(() => snapshot()?.sequence ?? null),
            tags: computed((): readonly TagValue[] => {
                const current = snapshot();

                return current === null ? [] : [...current.tags.values()].sort((a, b) => a.name.localeCompare(b.name));
            }),
        };
    }),
    withMethods((store) => {
        const requestSnapshot: RxMethod<void> = rxMethod(
            pipe(
                switchMap(() =>
                    defer(() => store._api.getSnapshot()).pipe(
                        retry({
                            delay: (error: unknown) => {
                                const current = store._telemetry();

                                if (current.phase === 'buffering') {
                                    patchState(store, {
                                        _telemetry: { ...current, error: describeDataError(error, 'tags') },
                                    });
                                }

                                return timer(SNAPSHOT_RETRY_MS);
                            },
                        }),
                        tap((snapshot) => {
                            apply(receiveSnapshot(store._telemetry(), snapshot));
                        }),
                    ),
                ),
            ),
        );

        function apply(step: SyncStep): void {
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
            if (step.requestSnapshot) requestSnapshot();
        }

        function restart(): void {
            apply({ state: startSync(), requestSnapshot: true });
        }

        return {
            _connected: rxMethod<unknown>(tap(restart)),
            _received: rxMethod<ParseResult<TagDelta>>(
                tap((change) => {
                    if (change.ok) apply(receiveDeltas(store._telemetry(), [change.value]));
                    else restart();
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

export type TagStore = InstanceType<typeof TagStore>;
